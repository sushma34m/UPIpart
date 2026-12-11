// End-to-end smoke test for the PayDemo API. Run with the server on :4000.
import http from 'node:http';

const BASE = 'http://localhost:4000';
let pass = 0;
let fail = 0;

function check(name, condition, detail = '') {
  if (condition) {
    pass += 1;
    console.log('  PASS  ' + name);
  } else {
    fail += 1;
    console.log('  FAIL  ' + name + (detail ? ' :: ' + detail : ''));
  }
}

async function call(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

const webhookHits = [];
const hookServer = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (chunk) => {
    raw += chunk;
  });
  req.on('end', () => {
    try {
      webhookHits.push(JSON.parse(raw));
    } catch {
      webhookHits.push({ bad: true });
    }
    res.writeHead(200).end('ok');
  });
});

async function sseTest() {
  const controller = new AbortController();
  const res = await fetch(BASE + '/api/stream', { signal: controller.signal });
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const seen = { hello: false, txn: null };

  const readUntilTxn = (async () => {
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline && !seen.txn) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      if (buffer.includes('event: hello')) seen.hello = true;
      const match = buffer.match(/event: transaction\ndata: (.+)\n\n/);
      if (match) {
        seen.txn = JSON.parse(match[1]);
        break;
      }
    }
  })();

  await new Promise((resolve) => setTimeout(resolve, 300));
  await call('/api/pay', {
    method: 'POST',
    body: { fromUpi: 'ravi@canara', toUpi: 'anita@sbi', amount: '10', note: 'SSE test', pin: '1234' },
  });
  await readUntilTxn;
  controller.abort();
  return seen;
}

async function main() {
  await new Promise((resolve) => hookServer.listen(4999, resolve));

  console.log('\n1. Health and users');
  const health = await call('/api/health');
  check('health ok', health.status === 200 && health.data.ok === true);
  const users = await call('/api/users');
  check('15 seeded accounts', users.data.users.length === 15, String(users.data.users.length));
  check('no PIN leaks in user list', users.data.users.every((u) => u.pin === undefined));
  check('3 mule accounts', users.data.users.filter((u) => u.isMule).length === 3);
  check('4 banks', new Set(users.data.users.map((u) => u.bank)).size === 4);

  console.log('\n2. Login and verification');
  const login = await call('/api/login', { method: 'POST', body: { upi: 'ravi@canara' } });
  check('login works', login.status === 200 && login.data.user.name === 'Ravi Kumar');
  const verify = await call('/api/users/anita@sbi');
  check('name verification', verify.status === 200 && verify.data.user.verified === true);
  const fresh = await call('/api/users/nobody@nowhere');
  check(
    'new UPI ID -> new account',
    fresh.status === 200 && fresh.data.user.newAccount === true && fresh.data.user.name === 'Nobody',
    JSON.stringify(fresh.data),
  );
  const badUpi = await call('/api/users/not-a-upi');
  check('invalid UPI -> 400', badUpi.status === 400 && badUpi.data.error.code === 'INVALID_UPI');

  console.log('\n3. Balance');
  const badPin = await call('/api/balance/ravi@canara?pin=0000');
  check('balance needs the PIN', badPin.status === 401 && badPin.data.error.code === 'WRONG_PIN');
  const balance = await call('/api/balance/ravi@canara?pin=1234');
  check('balance with PIN', balance.status === 200 && balance.data.balance > 0);

  console.log('\n4. Payments');
  const before = balance.data.balance;
  const pay = await call('/api/pay', {
    method: 'POST',
    body: { fromUpi: 'ravi@canara', toUpi: 'anita@sbi', amount: '250.50', note: 'Smoke test', pin: '1234' },
  });
  check('payment succeeds', pay.status === 200 && pay.data.transaction.status === 'SUCCESS');
  check('amount in rupees', pay.data.transaction.amount === 250.5);
  check('sender debited', Math.abs(before - pay.data.balance - 250.5) < 0.001, `${before} -> ${pay.data.balance}`);
  const shape = pay.data.transaction;
  const required = ['txnId', 'utr', 'timestamp', 'amount', 'currency', 'note', 'fromUpi', 'fromName', 'fromAccountNo', 'fromBank', 'toUpi', 'toName', 'toAccountNo', 'toBank', 'status', 'channel', 'deviceId', 'ipAddress', 'balanceAfterSender', 'balanceAfterReceiver'];
  check('contract shape complete', required.every((key) => shape[key] !== undefined), required.filter((k) => shape[k] === undefined).join(','));

  const toNew = await call('/api/pay', {
    method: 'POST',
    body: { fromUpi: 'ravi@canara', toUpi: 'newpayee@upi', amount: '75', note: 'New UPI ID', pin: '1234' },
  });
  check(
    'payment to a new UPI ID creates the account',
    toNew.status === 200 && toNew.data.transaction.status === 'SUCCESS',
    JSON.stringify(toNew.data),
  );
  check('new account named from the UPI ID', toNew.data.transaction?.toName === 'Newpayee');

  const self = await call('/api/pay', {
    method: 'POST',
    body: { fromUpi: 'ravi@canara', toUpi: 'ravi@canara', amount: '10', pin: '1234' },
  });
  check('self payment blocked', self.status === 400 && self.data.error.code === 'SELF_PAYMENT');

  const tooMuch = await call('/api/pay', {
    method: 'POST',
    body: { fromUpi: 'ravi@canara', toUpi: 'anita@sbi', amount: '90000', pin: '1234' },
  });
  check('insufficient balance rejected', tooMuch.status === 402 && tooMuch.data.error.code === 'INSUFFICIENT_BALANCE');

  const badAmount = await call('/api/pay', {
    method: 'POST',
    body: { fromUpi: 'ravi@canara', toUpi: 'anita@sbi', amount: 'abc', pin: '1234' },
  });
  check('bad amount rejected', badAmount.status === 400);

  console.log('\n5. PIN attempts and lock');
  for (let i = 1; i <= 2; i += 1) {
    const wrong = await call('/api/pay', {
      method: 'POST',
      body: { fromUpi: 'arjun@icici', toUpi: 'anita@sbi', amount: '10', pin: '0000' },
    });
    check(`wrong PIN attempt ${i} rejected`, wrong.status === 401 && wrong.data.error.code === 'WRONG_PIN');
  }
  const third = await call('/api/pay', {
    method: 'POST',
    body: { fromUpi: 'arjun@icici', toUpi: 'anita@sbi', amount: '10', pin: '0000' },
  });
  check('3rd wrong PIN locks the account', third.status === 401 && /locked/i.test(third.data.error.message));
  const locked = await call('/api/pay', {
    method: 'POST',
    body: { fromUpi: 'arjun@icici', toUpi: 'anita@sbi', amount: '10', pin: '1234' },
  });
  check('locked account cannot pay', locked.status === 423);

  console.log('\n6. Requests');
  const req = await call('/api/request', {
    method: 'POST',
    body: { fromUpi: 'anita@sbi', toUpi: 'vikram@sbi', amount: '320', note: 'Cab share' },
  });
  check('request created', req.status === 201 && req.data.request.status === 'PENDING');
  const approve = await call(`/api/request/${req.data.request.id}/approve`, {
    method: 'POST',
    body: { pin: '1234' },
  });
  check('request approved and paid', approve.status === 200 && approve.data.transaction.status === 'SUCCESS');
  const declineReq = await call('/api/request', {
    method: 'POST',
    body: { fromUpi: 'anita@sbi', toUpi: 'vikram@sbi', amount: '50' },
  });
  const decline = await call(`/api/request/${declineReq.data.request.id}/decline`, { method: 'POST', body: {} });
  check('request declined', decline.status === 200 && decline.data.request.status === 'DECLINED');

  console.log('\n7. Fraud alert + inter-bank alert');
  const fraud = await call('/api/fraud/alert', {
    method: 'POST',
    body: { upi: 'quickcash@canara', reason: 'Rapid fan-out pattern', riskScore: 92, action: 'FREEZE' },
  });
  check('fraud alert accepted', fraud.status === 200 && fraud.data.alert.blocked === true);
  check('inter-bank receivers warned', fraud.data.notifiedReceivers > 0, String(fraud.data.notifiedReceivers));
  const blocked = await call('/api/pay', {
    method: 'POST',
    body: { fromUpi: 'quickcash@canara', toUpi: 'anita@sbi', amount: '10', pin: '1234' },
  });
  check('blocked account fails with bank message', blocked.data.error.code === 'ACCOUNT_BLOCKED' && /blocked by bank/i.test(blocked.data.error.message));
  const notifications = await call('/api/notifications?upi=anita@sbi');
  check('interbank notification stored', notifications.data.notifications.some((n) => n.type === 'interbank'));

  console.log('\n8. Export and stream');
  const csv = await fetch(BASE + '/api/transactions/export?format=csv');
  const csvText = await csv.text();
  check('CSV export has the header', csvText.startsWith('txnId,utr,timestamp,amount'));
  const json = await call('/api/transactions/export?format=json');
  check('JSON export has transactions', json.data.count > 0 && Array.isArray(json.data.transactions));
  const filtered = await call('/api/transactions?user=ravi@canara&direction=sent&limit=5');
  check('transaction filters work', filtered.data.transactions.every((t) => t.fromUpi === 'ravi@canara'));

  const seen = await sseTest();
  check('SSE hello event', seen.hello);
  check('SSE pushed a transaction', Boolean(seen.txn && seen.txn.amount === 10), JSON.stringify(seen.txn && seen.txn.txnId));

  console.log('\n9. Webhooks');
  const hook = await call('/api/webhook/register', { method: 'POST', body: { url: 'http://localhost:4999/hook' } });
  check('webhook registered', hook.status === 201);
  await call('/api/pay', {
    method: 'POST',
    body: { fromUpi: 'ravi@canara', toUpi: 'anita@sbi', amount: '5', note: 'Hook test', pin: '1234' },
  });
  await new Promise((resolve) => setTimeout(resolve, 700));
  check('webhook received the transaction', webhookHits.some((h) => h.data && h.data.amount === 5));

  console.log('\n10. Demo panel');
  const status = await call('/api/demo/status');
  check('demo status has 5 scenarios', status.data.scenarios.length === 5);
  const run = await call('/api/demo/scenario', { method: 'POST', body: { scenario: 'structuring' } });
  check('scenario starts', run.status === 200);
  const traffic = await call('/api/demo/traffic', { method: 'POST', body: { enabled: true } });
  check('traffic toggles on', traffic.data.traffic === true);
  await new Promise((resolve) => setTimeout(resolve, 5000));
  const stats = await call('/api/stats');
  check('stats update', stats.data.totalTransactions > 50, String(stats.data.totalTransactions));
  await call('/api/demo/traffic', { method: 'POST', body: { enabled: false } });

  console.log('\n11. Admin');
  const block = await call('/api/admin/block/farhan@icici', {
    method: 'POST',
    body: { blocked: true, reason: 'Manual test freeze' },
  });
  check('admin can freeze an account', block.data.user.blocked === true);
  const reset = await call('/api/admin/reset', { method: 'POST', body: {} });
  check('reset restores seed', reset.status === 200 && reset.data.transactions > 40);
  const afterReset = await call('/api/users');
  check('reset unlocks accounts', afterReset.data.users.find((u) => u.upi === 'arjun@icici').blocked === false);

  await new Promise((resolve) => hookServer.close(resolve));

  console.log(`\n===== ${pass} passed, ${fail} failed =====`);
  if (fail > 0) process.exit(1);
}

main().catch(async (err) => {
  console.error('SMOKE CRASH', err);
  process.exit(1);
});
