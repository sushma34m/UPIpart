import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import { Server as SocketServer } from 'socket.io';

import { db, initStore, persist, resetStore, DATA_FILE } from './db.js';
import { toPaise, inr } from './money.js';
import {
  ApiError,
  bus,
  findUser,
  ensureUser,
  publicUser,
  publicTxn,
  publicRequest,
  executePayment,
  createRequest,
  approveRequest,
  declineRequest,
  notify,
  maskAccount,
} from './core.js';
import {
  runScenario,
  scenarioStatus,
  setTraffic,
  stats,
  SCENARIOS,
  topUpForDemo,
} from './demo.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4000);

initStore();

const app = express();
const server = http.createServer(app);
const io = new SocketServer(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

const origins = (process.env.ALLOWED_ORIGINS || '*')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
app.use(
  cors({
    origin: origins.includes('*') ? true : origins,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);
app.use(express.json({ limit: '1mb' }));

// ---------------------------------------------------------------------------
// Server-Sent Events
// ---------------------------------------------------------------------------
const sseClients = new Set();

function sse(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

setInterval(() => {
  for (const res of sseClients) {
    try {
      res.write(': keep-alive\n\n');
    } catch {
      sseClients.delete(res);
    }
  }
}, 20000).unref();

// ---------------------------------------------------------------------------
// Webhooks
// ---------------------------------------------------------------------------
async function postWebhooks(txn) {
  const hooks = db().webhooks || [];
  if (hooks.length === 0) return;
  await Promise.all(
    hooks.map(async (hook) => {
      try {
        await fetch(hook.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ event: 'transaction', data: txn }),
          signal: AbortSignal.timeout(4000),
        });
        hook.lastStatus = 'ok';
        hook.lastSentAt = new Date().toISOString();
      } catch (err) {
        hook.lastStatus = 'error: ' + err.message;
        hook.lastSentAt = new Date().toISOString();
      }
    }),
  );
  persist();
}

// ---------------------------------------------------------------------------
// Bus -> realtime channels
// ---------------------------------------------------------------------------
bus.on('transaction', (txn) => {
  io.emit('transaction', txn);
  io.to('upi:' + txn.toUpi).emit('money:received', txn);
  sse('transaction', txn);
  postWebhooks(txn);
});

bus.on('notification', (n) => {
  io.to('upi:' + n.upi).emit('notification', n);
});

bus.on('request:new', (r) => {
  io.emit('request:new', r);
});

bus.on('request:update', (r) => {
  io.emit('request:update', r);
});

bus.on('fraud:alert', (payload) => {
  io.emit('fraud:alert', payload);
});

bus.on('interbank:alert', (payload) => {
  io.to('upi:' + payload.toUpi).emit('interbank:alert', payload);
  io.emit('interbank:alert', payload);
});

io.on('connection', (socket) => {
  socket.on('join', (upi) => {
    if (typeof upi === 'string' && upi.includes('@')) socket.join('upi:' + upi.toLowerCase());
    socket.join('upi:' + String(upi || '').toLowerCase());
  });
  socket.emit('hello', { message: 'PayDemo realtime connected', time: new Date().toISOString() });
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const route = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function requireUser(upi) {
  const user = findUser(upi);
  if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'No account found for ' + (upi || 'that UPI ID'));
  return user;
}

function checkPin(user, pin) {
  if (user.pinLocked) {
    throw new ApiError(423, 'PIN_LOCKED', 'Account locked after 3 wrong PIN attempts. Reset demo data to unlock.');
  }
  if (String(pin || '') !== String(user.pin)) {
    user.pinAttempts = (user.pinAttempts || 0) + 1;
    if (user.pinAttempts >= 3) user.pinLocked = true;
    persist();
    const left = Math.max(0, 3 - user.pinAttempts);
    throw new ApiError(
      401,
      'WRONG_PIN',
      user.pinLocked
        ? 'Account locked after 3 wrong PIN attempts'
        : `Incorrect UPI PIN. ${left} attempt${left === 1 ? '' : 's'} left.`,
    );
  }
  user.pinAttempts = 0;
  persist();
}

const filterTxns = (query) => {
  let list = db().transactions.slice();
  const { user, from, to, since, until, status, direction, limit, offset } = query;
  if (user) {
    const key = String(user).toLowerCase();
    list = list.filter((t) => t.fromUpi.toLowerCase() === key || t.toUpi.toLowerCase() === key);
  }
  if (from) {
    const key = String(from).toLowerCase();
    list = list.filter((t) => t.fromUpi.toLowerCase() === key);
  }
  if (to) {
    const key = String(to).toLowerCase();
    list = list.filter((t) => t.toUpi.toLowerCase() === key);
  }
  if (since) {
    const ts = new Date(since).getTime();
    if (Number.isFinite(ts)) list = list.filter((t) => new Date(t.timestamp).getTime() >= ts);
  }
  if (until) {
    const ts = new Date(until).getTime();
    if (Number.isFinite(ts)) list = list.filter((t) => new Date(t.timestamp).getTime() <= ts);
  }
  if (status) list = list.filter((t) => t.status === String(status).toUpperCase());
  if (direction && user) {
    const key = String(user).toLowerCase();
    list =
      direction === 'sent'
        ? list.filter((t) => t.fromUpi.toLowerCase() === key)
        : list.filter((t) => t.toUpi.toLowerCase() === key);
  }
  list.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  const total = list.length;
  const off = Math.max(0, Number(offset) || 0);
  const lim = Math.min(1000, Math.max(1, Number(limit) || 200));
  return { total, transactions: list.slice(off, off + lim) };
};

const CSV_COLUMNS = [
  'txnId',
  'utr',
  'timestamp',
  'amount',
  'currency',
  'note',
  'fromUpi',
  'fromName',
  'fromAccountNo',
  'fromBank',
  'toUpi',
  'toName',
  'toAccountNo',
  'toBank',
  'status',
  'channel',
  'deviceId',
  'ipAddress',
  'balanceAfterSender',
  'balanceAfterReceiver',
];

const csvCell = (value) => {
  const s = String(value ?? '');
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

// ---------------------------------------------------------------------------
// Health + users
// ---------------------------------------------------------------------------
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'PayDemo API',
    time: new Date().toISOString(),
    users: db().users.length,
    transactions: db().transactions.length,
    webhooks: db().webhooks.length,
    sseClients: sseClients.size,
  });
});

app.get('/api/users', (req, res) => {
  res.json({ ok: true, users: db().users.map(publicUser) });
});

app.post('/api/login', (req, res) => {
  const { upi, pin } = req.body || {};
  if (!upi) throw new ApiError(400, 'MISSING_UPI', 'Enter your UPI ID to continue');
  const user = requireUser(upi);
  // The login form sends the PIN; older integrations may omit it.
  if (pin !== undefined && pin !== null && String(pin) !== '') checkPin(user, pin);
  res.json({ ok: true, user: publicUser(user), token: 'demo-token-' + user.id });
});

app.get('/api/users/:upi', (req, res) => {
  // A new UPI ID gets its own demo account, so money can be sent to it.
  const known = findUser(req.params.upi);
  const user = ensureUser(req.params.upi);
  res.json({
    ok: true,
    user: {
      ...publicUser(user),
      verified: true,
      newAccount: !known,
      accountMasked: maskAccount(user.accountNo),
    },
  });
});

// ---------------------------------------------------------------------------
// Balance
// ---------------------------------------------------------------------------
app.get('/api/balance/:upi', (req, res) => {
  const user = requireUser(req.params.upi);
  checkPin(user, req.query.pin);
  if (user.blocked) throw new ApiError(403, 'ACCOUNT_BLOCKED', 'Account blocked by bank');
  res.json({
    ok: true,
    upi: user.upi,
    balance: user.balance / 100,
    balancePaise: user.balance,
    currency: 'INR',
    updatedAt: new Date().toISOString(),
  });
});

app.post('/api/balance', (req, res) => {
  const { upi, pin } = req.body || {};
  const user = requireUser(upi);
  checkPin(user, pin);
  res.json({ ok: true, upi: user.upi, balance: user.balance / 100, balancePaise: user.balance });
});

// ---------------------------------------------------------------------------
// Pay
// ---------------------------------------------------------------------------
app.post('/api/pay', (req, res) => {
  const { fromUpi, toUpi, amount, note, pin } = req.body || {};
  let amountPaise;
  try {
    amountPaise = toPaise(amount);
  } catch (err) {
    throw new ApiError(400, 'INVALID_AMOUNT', err.message);
  }
  const txn = executePayment({
    fromUpi,
    toUpi,
    amountPaise,
    note: typeof note === 'string' ? note.slice(0, 140) : '',
    pin,
    source: 'app',
  });
  const sender = requireUser(fromUpi);
  res.json({
    ok: true,
    transaction: publicTxn(txn),
    balance: sender.balance / 100,
    message: `Paid ${inr(amountPaise)} to ${txn.toName}`,
  });
});

// ---------------------------------------------------------------------------
// Collect requests
// ---------------------------------------------------------------------------
app.get('/api/requests', (req, res) => {
  const { upi, status } = req.query;
  let list = db().requests.slice();
  if (upi) {
    const key = String(upi).toLowerCase();
    list = list.filter((r) => r.fromUpi.toLowerCase() === key || r.toUpi.toLowerCase() === key);
  }
  if (status) list = list.filter((r) => r.status === String(status).toUpperCase());
  res.json({ ok: true, requests: list.map(publicRequest) });
});

app.post('/api/request', (req, res) => {
  const { fromUpi, toUpi, amount, note } = req.body || {};
  let amountPaise;
  try {
    amountPaise = toPaise(amount);
  } catch (err) {
    throw new ApiError(400, 'INVALID_AMOUNT', err.message);
  }
  const r = createRequest({
    fromUpi,
    toUpi,
    amountPaise,
    note: typeof note === 'string' ? note.slice(0, 140) : '',
  });
  res.status(201).json({ ok: true, request: publicRequest(r) });
});

app.post('/api/request/:id/approve', (req, res) => {
  const result = approveRequest(req.params.id, (req.body || {}).pin);
  res.json({ ok: true, ...result, message: 'Request approved and paid' });
});

app.post('/api/request/:id/decline', (req, res) => {
  const result = declineRequest(req.params.id);
  res.json({ ok: true, request: result, message: 'Request declined' });
});

// ---------------------------------------------------------------------------
// Transactions + export
// ---------------------------------------------------------------------------
app.get('/api/transactions', (req, res) => {
  const { total, transactions } = filterTxns(req.query);
  res.json({ ok: true, total, count: transactions.length, transactions: transactions.map(publicTxn) });
});

app.get('/api/transactions/export', (req, res) => {
  const format = String(req.query.format || 'json').toLowerCase();
  const { transactions } = filterTxns({ ...req.query, limit: 5000, offset: 0 });
  const list = transactions.map(publicTxn);
  if (format === 'csv') {
    const lines = [CSV_COLUMNS.join(',')];
    for (const t of list) lines.push(CSV_COLUMNS.map((c) => csvCell(t[c])).join(','));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="paydemo-transactions.csv"');
    return res.send(lines.join('\n'));
  }
  res.setHeader('Content-Disposition', 'inline; filename="paydemo-transactions.json"');
  return res.json({
    ok: true,
    exportedAt: new Date().toISOString(),
    currency: 'INR',
    count: list.length,
    transactions: list,
  });
});

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------
app.get('/api/notifications', (req, res) => {
  const { upi, unreadOnly } = req.query;
  let list = db().notifications.slice();
  if (upi) {
    const key = String(upi).toLowerCase();
    list = list.filter((n) => n.upi.toLowerCase() === key);
  }
  if (String(unreadOnly) === 'true') list = list.filter((n) => !n.read);
  res.json({ ok: true, notifications: list.slice(0, 100), unread: list.filter((n) => !n.read).length });
});

app.post('/api/notifications/read', (req, res) => {
  const { upi, id } = req.body || {};
  const list = db().notifications.filter((n) => n.upi.toLowerCase() === String(upi || '').toLowerCase());
  let count = 0;
  for (const n of list) {
    if (!id || n.id === id) {
      if (!n.read) count += 1;
      n.read = true;
    }
  }
  persist();
  res.json({ ok: true, marked: count });
});

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------
app.post('/api/pin', (req, res) => {
  const { upi, oldPin, newPin } = req.body || {};
  const user = requireUser(upi);
  if (!/^\d{4}$/.test(String(newPin || ''))) {
    throw new ApiError(400, 'INVALID_PIN', 'The new PIN must be 4 digits');
  }
  checkPin(user, oldPin);
  if (String(newPin) === String(oldPin)) {
    throw new ApiError(400, 'SAME_PIN', 'The new PIN must be different from the old PIN');
  }
  user.pin = String(newPin);
  persist();
  notify(user.upi, { type: 'security', title: 'UPI PIN changed', body: 'Your 4-digit UPI PIN was updated.' });
  res.json({ ok: true, message: 'UPI PIN updated' });
});

// ---------------------------------------------------------------------------
// Fund Trail Investigator integration
// ---------------------------------------------------------------------------
app.get('/api/stream', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'Access-Control-Allow-Origin': '*',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 3000\n\n');
  res.write(
    `event: hello\ndata: ${JSON.stringify({
      message: 'PayDemo stream connected',
      time: new Date().toISOString(),
      transactions: db().transactions.length,
    })}\n\n`,
  );
  sseClients.add(res);
  req.on('close', () => {
    sseClients.delete(res);
  });
});

app.get('/api/webhook', (req, res) => {
  res.json({ ok: true, webhooks: (db().webhooks || []).map((w) => ({ ...w })) });
});

app.post('/api/webhook/register', (req, res) => {
  const { url } = req.body || {};
  let parsed;
  try {
    parsed = new URL(String(url));
  } catch {
    throw new ApiError(400, 'INVALID_URL', 'Enter a valid http(s) webhook URL');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new ApiError(400, 'INVALID_URL', 'Webhook URL must start with http:// or https://');
  }
  const hooks = db().webhooks;
  if (!hooks.some((h) => h.url === parsed.toString())) {
    hooks.push({ url: parsed.toString(), createdAt: new Date().toISOString(), lastStatus: 'pending' });
  }
  persist();
  res.status(201).json({ ok: true, webhooks: hooks, message: 'Webhook registered' });
});

app.delete('/api/webhook', (req, res) => {
  const url = String(req.query.url || '');
  db().webhooks = db().webhooks.filter((h) => h.url !== url);
  persist();
  res.json({ ok: true, webhooks: db().webhooks });
});

app.post('/api/fraud/alert', (req, res) => {
  const { upi, reason, riskScore, action } = req.body || {};
  if (!upi) throw new ApiError(400, 'MISSING_UPI', 'upi is required');
  if (!['FREEZE', 'FLAG'].includes(action)) {
    throw new ApiError(400, 'INVALID_ACTION', 'action must be FREEZE or FLAG');
  }
  const user = requireUser(upi);
  const score = Math.max(0, Math.min(100, Number(riskScore) || 0));
  user.flagged = true;
  user.riskScore = score;
  if (action === 'FREEZE') user.blocked = true;
  persist();

  const alert = {
    upi: user.upi,
    name: user.name,
    bank: user.bank,
    reason: reason || 'Suspicious activity detected',
    riskScore: score,
    action,
    blocked: Boolean(user.blocked),
    at: new Date().toISOString(),
  };
  db().fraudAlerts = [alert, ...(db().fraudAlerts || [])].slice(0, 100);

  notify(user.upi, {
    type: 'fraud',
    title: action === 'FREEZE' ? 'Account frozen by bank' : 'Account flagged for review',
    body: reason || 'Suspicious activity detected',
    meta: { riskScore: score, action },
  });
  bus.emit('fraud:alert', alert);

  // Inter-bank alert: tell every receiver that got money from this account at
  // another bank.
  const seen = new Set();
  const prior = db()
    .transactions.filter(
      (t) => t.fromUpi.toLowerCase() === user.upi.toLowerCase() && t.toBank !== user.bank && t.status === 'SUCCESS',
    )
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  const warned = [];
  for (const txn of prior) {
    if (seen.has(txn.toUpi) || warned.length >= 25) continue;
    seen.add(txn.toUpi);
    const payload = {
      toUpi: txn.toUpi,
      toName: txn.toName,
      toBank: txn.toBank,
      fromUpi: txn.fromUpi,
      fromName: txn.fromName,
      fromBank: user.bank,
      amount: txn.amountPaise / 100,
      amountText: inr(txn.amountPaise),
      txnId: txn.txnId,
      reason: reason || 'Suspicious activity detected',
      riskScore: score,
      message: `⚠ Alert from ${user.bank}: ${inr(txn.amountPaise)} received from a flagged account. Please review.`,
      at: new Date().toISOString(),
    };
    notify(txn.toUpi, {
      type: 'interbank',
      title: `⚠ Alert from ${user.bank}`,
      body: `${inr(txn.amountPaise)} received from a flagged account. Please review.`,
      meta: { txnId: txn.txnId, fromUpi: txn.fromUpi, riskScore: score },
    });
    bus.emit('interbank:alert', payload);
    warned.push(payload);
  }

  res.json({
    ok: true,
    alert,
    notifiedReceivers: warned.length,
    interbankAlerts: warned,
    message:
      action === 'FREEZE'
        ? `${user.name} is frozen. ${warned.length} inter-bank alert(s) sent.`
        : `${user.name} is flagged. ${warned.length} inter-bank alert(s) sent.`,
  });
});

// ---------------------------------------------------------------------------
// Demo control panel
// ---------------------------------------------------------------------------
app.get('/api/demo/status', (req, res) => {
  res.json({ ok: true, ...scenarioStatus(), stats: stats() });
});

app.post('/api/demo/scenario', (req, res) => {
  const name = (req.body || {}).scenario || (req.body || {}).name;
  if (!SCENARIOS[name]) {
    throw new ApiError(400, 'UNKNOWN_SCENARIO', 'Unknown scenario: ' + name);
  }
  const result = runScenario(name);
  res.json({ ok: true, ...result, message: 'Scenario started: ' + result.label });
});

app.post('/api/demo/traffic', (req, res) => {
  const enabled = Boolean((req.body || {}).enabled);
  const result = setTraffic(enabled);
  res.json({ ok: true, ...result, message: 'Normal traffic ' + (enabled ? 'on' : 'off') });
});

app.post('/api/demo/topup', (req, res) => {
  const { upi, rupees } = req.body || {};
  const amount = Math.max(1, Math.min(100000, Number(rupees) || 50000));
  const balance = topUpForDemo(upi, amount);
  res.json({ ok: true, upi, balance: balance / 100 });
});

app.get('/api/stats', (req, res) => {
  res.json({ ok: true, ...stats() });
});

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------
app.post('/api/admin/reset', (req, res) => {
  setTraffic(false);
  resetStore();
  io.emit('reset', { at: new Date().toISOString() });
  sse('reset', { at: new Date().toISOString() });
  res.json({ ok: true, message: 'Demo data reset to seed', transactions: db().transactions.length });
});

app.post('/api/admin/block/:upi', (req, res) => {
  const user = requireUser(req.params.upi);
  const body = req.body || {};
  const blocked = body.blocked === undefined ? true : Boolean(body.blocked);
  user.blocked = blocked;
  if (blocked) user.flagged = true;
  persist();
  notify(user.upi, {
    type: 'fraud',
    title: blocked ? 'Account blocked by bank' : 'Account unblocked',
    body: body.reason || (blocked ? 'Your account is frozen until the bank review ends.' : 'Your account is active again.'),
  });
  const payload = { upi: user.upi, name: user.name, bank: user.bank, blocked, reason: body.reason || 'Manual bank action' };
  bus.emit('fraud:alert', { ...payload, action: blocked ? 'FREEZE' : 'FLAG', riskScore: user.riskScore || 0 });
  res.json({ ok: true, user: publicUser(user) });
});

// ---------------------------------------------------------------------------
// Static client (optional single-service deploy)
// ---------------------------------------------------------------------------
const dist = path.resolve(here, '../../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((req, res) => {
  res.status(404).json({ ok: false, error: { code: 'NOT_FOUND', message: 'Route not found' } });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof ApiError) {
    return res.status(err.status).json({
      ok: false,
      error: { code: err.code, message: err.message, ...err.extra },
    });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ ok: false, error: { code: 'BAD_JSON', message: 'Invalid JSON body' } });
  }
  console.error('[api] unexpected error:', err);
  return res.status(500).json({
    ok: false,
    error: { code: 'SERVER_ERROR', message: 'Something went wrong on the server' },
  });
});

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) out.push(net.address);
    }
  }
  return out;
}

server.listen(PORT, '0.0.0.0', () => {
  const lan = lanAddresses();
  console.log('');
  console.log('  PayDemo API + realtime server');
  console.log('  ------------------------------------------------');
  console.log(`  Local API : http://localhost:${PORT}/api/health`);
  console.log(`  SSE stream: http://localhost:${PORT}/api/stream`);
  for (const ip of lan) {
    console.log(`  Phone API : http://${ip}:${PORT}/api (frontend: http://${ip}:5173)`);
  }
  console.log(`  Data file : ${DATA_FILE}`);
  console.log('  ------------------------------------------------');
  console.log('');
});
