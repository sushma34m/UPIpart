import { EventEmitter } from 'node:events';
import { db, persist } from './db.js';
import { makeTxn, rid } from './txn.js';
import { inr } from './money.js';

export class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

// One process-wide bus. index.js listens and pushes to Socket.io, SSE and
// registered webhooks.
export const bus = new EventEmitter();
bus.setMaxListeners(100);

export const maskAccount = (accountNo) => '•••• ' + String(accountNo).slice(-4);

export function publicUser(u) {
  return {
    id: u.id,
    name: u.name,
    phone: u.phone,
    upi: u.upi,
    bank: u.bank,
    bankKey: u.bankKey,
    ifsc: u.ifsc,
    accountNo: u.accountNo,
    accountMasked: maskAccount(u.accountNo),
    initials: u.initials,
    color: u.color,
    blocked: Boolean(u.blocked),
    flagged: Boolean(u.flagged),
    riskScore: u.riskScore || 0,
    isMule: Boolean(u.isMule),
    muleType: u.muleType || null,
    createdAt: u.createdAt,
  };
}

export function publicTxn(t) {
  return {
    txnId: t.txnId,
    utr: t.utr,
    timestamp: t.timestamp,
    amount: t.amountPaise / 100,
    amountPaise: t.amountPaise,
    currency: 'INR',
    note: t.note,
    fromUpi: t.fromUpi,
    fromName: t.fromName,
    fromAccountNo: t.fromAccountNo,
    fromBank: t.fromBank,
    toUpi: t.toUpi,
    toName: t.toName,
    toAccountNo: t.toAccountNo,
    toBank: t.toBank,
    status: t.status,
    channel: t.channel,
    deviceId: t.deviceId,
    ipAddress: t.ipAddress,
    balanceAfterSender: t.balanceAfterSenderPaise / 100,
    balanceAfterReceiver: t.balanceAfterReceiverPaise / 100,
    source: t.source || 'app',
  };
}

export function publicRequest(r) {
  return {
    id: r.id,
    fromUpi: r.fromUpi,
    fromName: r.fromName,
    toUpi: r.toUpi,
    toName: r.toName,
    amount: r.amountPaise / 100,
    amountPaise: r.amountPaise,
    note: r.note,
    status: r.status,
    createdAt: r.createdAt,
    respondedAt: r.respondedAt,
  };
}

export function findUser(upi) {
  const key = String(upi || '').trim().toLowerCase();
  if (!key) return undefined;
  return db().users.find((u) => u.upi.toLowerCase() === key);
}

export function byId(id) {
  return db().users.find((u) => u.id === id);
}

export function notify(upi, { type = 'info', title, body = '', meta = null }) {
  const d = db();
  const item = {
    id: 'NTF' + Date.now().toString(36).toUpperCase() + rid(4),
    upi,
    type,
    title,
    body,
    meta,
    read: false,
    createdAt: new Date().toISOString(),
  };
  d.notifications.unshift(item);
  if (d.notifications.length > 500) d.notifications.length = 500;
  persist();
  bus.emit('notification', item);
  return item;
}

/**
 * The single money movement path. Used by the API, the demo panel and the
 * automated traffic generator, so every transaction follows the same rules.
 * Money is always integer paise.
 */
export function executePayment({
  fromUpi,
  toUpi,
  amountPaise,
  note = '',
  pin,
  skipPin = false,
  source = 'app',
  timestamp,
}) {
  const d = db();
  const from = findUser(fromUpi);
  const to = findUser(toUpi);

  if (!from) throw new ApiError(404, 'USER_NOT_FOUND', 'Sender UPI ID was not found');
  if (!to) throw new ApiError(404, 'USER_NOT_FOUND', 'Receiver UPI ID was not found');
  if (from.upi === to.upi) throw new ApiError(400, 'SELF_PAYMENT', 'You cannot send money to yourself');

  const amount = Number(amountPaise);
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new ApiError(400, 'INVALID_AMOUNT', 'Enter a valid amount');
  }
  if (amount < 100) throw new ApiError(400, 'INVALID_AMOUNT', 'Minimum payment is ₹1');
  if (amount > 10000000) {
    throw new ApiError(400, 'LIMIT_EXCEEDED', 'Maximum ₹1,00,000 per payment');
  }

  const record = (status) => {
    const txn = makeTxn({
      from,
      to,
      amountPaise: amount,
      note,
      status,
      timestamp: timestamp || new Date().toISOString(),
      source,
    });
    d.transactions.push(txn);
    if (d.transactions.length > 5000) d.transactions.splice(0, d.transactions.length - 5000);
    persist();
    bus.emit('transaction', publicTxn(txn));
    return txn;
  };

  if (from.pinLocked) {
    record('FAILED');
    throw new ApiError(423, 'PIN_LOCKED', 'Too many wrong PIN attempts. Account locked by bank.');
  }
  if (from.blocked) {
    record('FAILED');
    throw new ApiError(403, 'ACCOUNT_BLOCKED', 'Account blocked by bank');
  }
  if (to.blocked) {
    record('FAILED');
    throw new ApiError(403, 'RECEIVER_BLOCKED', 'Receiver account is blocked by bank');
  }

  if (!skipPin) {
    if (String(pin || '') !== String(from.pin)) {
      from.pinAttempts = (from.pinAttempts || 0) + 1;
      if (from.pinAttempts >= 3) {
        from.pinLocked = true;
        notify(from.upi, {
          type: 'security',
          title: 'Account locked',
          body: 'Three wrong UPI PIN attempts. Your account is locked by the bank.',
        });
      }
      persist();
      const left = Math.max(0, 3 - from.pinAttempts);
      throw new ApiError(
        401,
        'WRONG_PIN',
        from.pinLocked
          ? 'Account locked after 3 wrong PIN attempts'
          : `Incorrect UPI PIN. ${left} attempt${left === 1 ? '' : 's'} left.`,
      );
    }
    from.pinAttempts = 0;
  }

  if (from.balance < amount) {
    record('FAILED');
    throw new ApiError(402, 'INSUFFICIENT_BALANCE', 'Insufficient balance in your account');
  }

  // Atomic in a single-threaded event loop: check and mutate with no await.
  from.balance -= amount;
  to.balance += amount;
  const txn = record('SUCCESS');

  notify(to.upi, {
    type: 'credit',
    title: `Received ${inr(amount)}`,
    body: `From ${from.name}${note ? ' • ' + note : ''}`,
    meta: { txnId: txn.txnId },
  });

  return txn;
}

export function createRequest({ fromUpi, toUpi, amountPaise, note = '' }) {
  const requester = findUser(fromUpi);
  const payer = findUser(toUpi);
  if (!requester) throw new ApiError(404, 'USER_NOT_FOUND', 'Requester UPI ID was not found');
  if (!payer) throw new ApiError(404, 'USER_NOT_FOUND', 'Payer UPI ID was not found');
  if (requester.upi === payer.upi) {
    throw new ApiError(400, 'SELF_REQUEST', 'Choose another person to request money from');
  }
  const amount = Number(amountPaise);
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new ApiError(400, 'INVALID_AMOUNT', 'Enter a valid amount');
  }
  if (amount < 100) throw new ApiError(400, 'INVALID_AMOUNT', 'Minimum request is ₹1');
  if (amount > 10000000) {
    throw new ApiError(400, 'LIMIT_EXCEEDED', 'Maximum ₹1,00,000 per request');
  }

  const d = db();
  const req = {
    id: 'REQ' + Date.now().toString(36).toUpperCase() + rid(4),
    fromUpi: requester.upi,
    fromName: requester.name,
    toUpi: payer.upi,
    toName: payer.name,
    amountPaise: amount,
    note: note || '',
    status: 'PENDING',
    createdAt: new Date().toISOString(),
    respondedAt: null,
  };
  d.requests.unshift(req);
  if (d.requests.length > 300) d.requests.length = 300;
  persist();

  notify(payer.upi, {
    type: 'request',
    title: `${requester.name} requested ${inr(amount)}`,
    body: note || 'Approve or decline this request',
    meta: { requestId: req.id },
  });
  bus.emit('request:new', publicRequest(req));
  return req;
}

export function approveRequest(id, pin) {
  const d = db();
  const req = d.requests.find((r) => r.id === id);
  if (!req) throw new ApiError(404, 'REQUEST_NOT_FOUND', 'This request no longer exists');
  if (req.status !== 'PENDING') {
    throw new ApiError(409, 'REQUEST_CLOSED', `This request is already ${req.status.toLowerCase()}`);
  }

  const txn = executePayment({
    fromUpi: req.toUpi,
    toUpi: req.fromUpi,
    amountPaise: req.amountPaise,
    note: req.note || 'Request payment',
    pin,
    source: 'request',
  });

  req.status = 'APPROVED';
  req.respondedAt = new Date().toISOString();
  persist();
  notify(req.fromUpi, {
    type: 'info',
    title: `Request approved by ${req.toName}`,
    body: `${inr(req.amountPaise)} received`,
    meta: { txnId: txn.txnId, requestId: req.id },
  });
  bus.emit('request:update', publicRequest(req));
  return { request: publicRequest(req), transaction: publicTxn(txn) };
}

export function declineRequest(id) {
  const d = db();
  const req = d.requests.find((r) => r.id === id);
  if (!req) throw new ApiError(404, 'REQUEST_NOT_FOUND', 'This request no longer exists');
  if (req.status !== 'PENDING') {
    throw new ApiError(409, 'REQUEST_CLOSED', `This request is already ${req.status.toLowerCase()}`);
  }
  req.status = 'DECLINED';
  req.respondedAt = new Date().toISOString();
  persist();
  notify(req.fromUpi, {
    type: 'info',
    title: `${req.toName} declined your request`,
    body: `${inr(req.amountPaise)} request was declined`,
    meta: { requestId: req.id },
  });
  bus.emit('request:update', publicRequest(req));
  return publicRequest(req);
}
