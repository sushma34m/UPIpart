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

// ---------------------------------------------------------------------------
// Accounts for UPI IDs that are not in the demo data yet.
// Typing a new UPI ID on the Pay screen opens a small demo account for it, so
// the money can be sent at once.
// ---------------------------------------------------------------------------
const UPI_PATTERN = /^[a-z0-9][a-z0-9._-]*@[a-z0-9][a-z0-9.-]*$/i;
const NEW_COLORS = ['#1a73e8', '#0f9d58', '#f4b400', '#ea4335', '#7b1fa2', '#00838f', '#e65100', '#3949ab'];
const BANK_NAMES = {
  canara: 'Canara Bank',
  sbi: 'State Bank',
  hdfc: 'HDFC Bank',
  icici: 'ICICI Bank',
  ybl: 'PhonePe Bank',
  okaxis: 'Axis Bank',
  okhdfcbank: 'HDFC Bank',
  okicici: 'ICICI Bank',
  oksbi: 'State Bank',
  paytm: 'Paytm Payments Bank',
};

export function isValidUpi(upi) {
  return UPI_PATTERN.test(String(upi || '').trim());
}

function nameFromUpi(upi) {
  const handle = String(upi).split('@')[0];
  const words = handle
    .replace(/[._-]+/g, ' ')
    .replace(/([a-z])([0-9])/gi, '$1 $2')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  return words.join(' ').slice(0, 40) || 'PayDemo User';
}

function initialsOf(name) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('') || 'PD';
}

const digits = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');

/** Create a demo account for a new UPI ID and store it. */
export function createUserForUpi(upi) {
  const clean = String(upi || '').trim().toLowerCase();
  if (!isValidUpi(clean)) {
    throw new ApiError(400, 'INVALID_UPI', 'Enter a valid UPI ID, like name@bank');
  }
  const existing = findUser(clean);
  if (existing) return existing;

  const d = db();
  const handle = clean.split('@')[0];
  const domain = clean.split('@')[1];
  const name = nameFromUpi(clean);
  const nextId =
    d.users.reduce((max, u) => {
      const n = Number(String(u.id).replace(/\D/g, ''));
      return Number.isFinite(n) && n > max ? n : max;
    }, 0) + 1;

  const user = {
    id: 'USR' + String(nextId).padStart(3, '0'),
    name,
    phone: '',
    upi: clean,
    bank: BANK_NAMES[domain] || domain.charAt(0).toUpperCase() + domain.slice(1),
    bankKey: domain,
    ifsc: 'DEMO0' + digits(6),
    accountNo: digits(14),
    pin: '1234',
    pinAttempts: 0,
    pinLocked: false,
    blocked: false,
    flagged: false,
    riskScore: 0,
    initials: initialsOf(name),
    color: NEW_COLORS[d.users.length % NEW_COLORS.length],
    balance: 0,
    deviceId: 'DEV-AND-' + digits(6),
    ipAddress: `49.36.${120 + (nextId % 100)}.${20 + (nextId % 50)}`,
    createdAt: new Date().toISOString(),
    isMule: false,
    muleType: null,
    muleNote: null,
    createdByPayment: true,
  };
  d.users.push(user);
  persist();
  return user;
}

/** Return the account for a UPI ID, or open a new demo account for it. */
export function ensureUser(upi) {
  return findUser(upi) || createUserForUpi(upi);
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
  let to = findUser(toUpi);

  if (!from) throw new ApiError(404, 'USER_NOT_FOUND', 'Sender UPI ID was not found');
  // A UPI ID that is not in the demo data yet gets a new account on payment.
  if (!to && !isValidUpi(toUpi)) {
    throw new ApiError(400, 'INVALID_UPI', 'Enter a valid UPI ID, like name@bank');
  }
  if (to && from.upi === to.upi) {
    throw new ApiError(400, 'SELF_PAYMENT', 'You cannot send money to yourself');
  }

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
  if (to && to.blocked) {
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

  // Open the receiver account only after the payer is verified, so a wrong
  // PIN does not create accounts.
  if (!to) to = createUserForUpi(toUpi);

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
