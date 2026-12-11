import { db, persist } from './db.js';
import { findUser, executePayment, byId, publicTxn } from './core.js';

const DELAY = () => Number(process.env.DEMO_DELAY_MS || 1500);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const SCENARIOS = {
  'fan-out': {
    label: 'Rapid fan-out',
    description: 'One account splits ₹50,000 to 8 accounts.',
    icon: 'fan',
  },
  layering: {
    label: 'Layering chain',
    description: 'A → B → C → D → E, money moves on within minutes.',
    icon: 'layers',
  },
  circular: {
    label: 'Circular transfers',
    description: 'A → B → C → A, money comes back to the start.',
    icon: 'cycle',
  },
  structuring: {
    label: 'Structuring',
    description: 'Many small transfers just under ₹10,000.',
    icon: 'split',
  },
  'sudden-large': {
    label: 'Sudden large transfer',
    description: 'A brand new account receives a large amount.',
    icon: 'alert',
  },
};

const state = {
  running: null,
  traffic: false,
  timer: null,
  log: [],
};
let chain = Promise.resolve();

function log(message) {
  const entry = { id: Date.now() + Math.random(), message, at: new Date().toISOString() };
  state.log.unshift(entry);
  if (state.log.length > 30) state.log.length = 30;
}

function ensureFunds(upi, paise) {
  const user = findUser(upi);
  if (!user) throw new Error('Demo account ' + upi + ' is missing');
  if (user.balance < paise) {
    user.balance = paise + 25000; // top up the demo actor so the scenario cannot fail
    persist();
  }
  return user;
}

function send(fromUpi, toUpi, rupees, note) {
  const amountPaise = Math.round(rupees * 100);
  return executePayment({
    fromUpi,
    toUpi,
    amountPaise,
    note,
    skipPin: true,
    source: 'demo',
  });
}

async function step(fn, label) {
  await sleep(DELAY() + Math.random() * 400);
  try {
    await fn();
    log(label);
  } catch (err) {
    log(label + ' skipped: ' + err.message);
  }
}

async function runFanOut() {
  const hub = findUser('quickcash@canara');
  const targets = db()
    .users.filter((u) => !u.isMule && u.upi !== hub.upi)
    .slice(0, 8);
  ensureFunds(hub.upi, 5050000);
  log('Fan-out started from ' + hub.name);
  for (const target of targets) {
    await step(
      () => send(hub.upi, target.upi, 6250, 'Vendor payout'),
      `₹6,250 to ${target.name}`,
    );
  }
}

async function runLayering() {
  const hops = [
    ['vikram@sbi', 'nova@sbi', 30000, 'Consulting fee'],
    ['nova@sbi', 'neha@hdfc', 24000, 'Service charge'],
    ['neha@hdfc', 'farhan@icici', 19000, 'Reimbursement'],
    ['farhan@icici', 'priya@hdfc', 15000, 'Refund'],
    ['priya@hdfc', 'arjun@icici', 12000, 'Final settlement'],
  ];
  for (const [from, to, amount, note] of hops) {
    ensureFunds(from, Math.round(amount * 100));
    await step(() => send(from, to, amount, note), `₹${amount.toLocaleString('en-IN')} ${from} → ${to}`);
  }
}

async function runCircular() {
  const legs = [
    ['ravi@canara', 'anita@sbi', 20000, 'Loan'],
    ['anita@sbi', 'priya@hdfc', 18000, 'Loan repayment'],
    ['priya@hdfc', 'ravi@canara', 16000, 'Settlement'],
  ];
  for (const [from, to, amount, note] of legs) {
    ensureFunds(from, Math.round(amount * 100));
    await step(() => send(from, to, amount, note), `₹${amount.toLocaleString('en-IN')} ${from} → ${to}`);
  }
}

async function runStructuring() {
  const targets = ['ravi@canara', 'sunita@canara', 'meera@canara', 'neha@hdfc', 'arjun@icici', 'karan@icici'];
  const amounts = [9500, 9800, 9200, 9700, 9400, 9600];
  ensureFunds('anita@sbi', amounts.reduce((sum, value) => sum + value * 100, 0));
  for (let i = 0; i < amounts.length; i += 1) {
    await step(
      () => send('anita@sbi', targets[i], amounts[i], 'Cash deposit'),
      `₹${amounts[i].toLocaleString('en-IN')} to ${targets[i]}`,
    );
  }
}

async function runSuddenLarge() {
  ensureFunds('ishita@hdfc', 4500000);
  await step(
    () => send('ishita@hdfc', 'alpha@hdfc', 45000, 'Advance payment'),
    '₹45,000 to the new account',
  );
  await step(
    () => send('alpha@hdfc', 'nova@sbi', 40000, 'Stock purchase'),
    '₹40,000 passed on',
  );
}

const RUNNERS = {
  'fan-out': runFanOut,
  layering: runLayering,
  circular: runCircular,
  structuring: runStructuring,
  'sudden-large': runSuddenLarge,
};

export function scenarioStatus() {
  return {
    running: state.running,
    traffic: state.traffic,
    log: state.log,
    scenarios: Object.entries(SCENARIOS).map(([key, value]) => ({ key, ...value })),
  };
}

export function runScenario(name) {
  const runner = RUNNERS[name];
  if (!runner) throw new Error('Unknown scenario: ' + name);
  if (state.running) throw new Error('A scenario is already running');
  state.running = name;
  log('Scenario queued: ' + SCENARIOS[name].label);
  chain = chain.then(async () => {
    try {
      await runner();
      log('Scenario finished: ' + SCENARIOS[name].label);
    } catch (err) {
      log('Scenario error: ' + err.message);
    } finally {
      state.running = null;
    }
  });
  return { scenario: name, label: SCENARIOS[name].label };
}

// ---------------------------------------------------------------------------
// Normal traffic generator
// ---------------------------------------------------------------------------
const NOTES = ['Chai', 'Groceries', 'Cab', 'Recharge', 'Snacks', 'Rent share', 'Movie', 'Coffee'];
const rand = (n) => Math.floor(Math.random() * n);

function randomPayment() {
  const people = db().users.filter((u) => !u.isMule && !u.blocked);
  if (people.length < 2) return;
  const from = people[rand(people.length)];
  let to = people[rand(people.length)];
  let guard = 0;
  while (to.upi === from.upi && guard < 20) {
    to = people[rand(people.length)];
    guard += 1;
  }
  if (to.upi === from.upi) return;
  const amountPaise = (50 + rand(1950)) * 100;
  if (from.balance < amountPaise) return;
  try {
    executePayment({
      fromUpi: from.upi,
      toUpi: to.upi,
      amountPaise,
      note: NOTES[rand(NOTES.length)],
      skipPin: true,
      source: 'auto',
    });
  } catch {
    // A blocked or locked account is fine, just skip this tick.
  }
}

function tick() {
  if (!state.traffic) return;
  randomPayment();
  state.timer = setTimeout(tick, 3000 + rand(2000));
}

export function setTraffic(enabled) {
  state.traffic = Boolean(enabled);
  if (state.timer) {
    clearTimeout(state.timer);
    state.timer = null;
  }
  if (state.traffic) {
    randomPayment();
    state.timer = setTimeout(tick, 3000 + rand(2000));
    log('Normal traffic started');
  } else {
    log('Normal traffic stopped');
  }
  return { traffic: state.traffic };
}

export function trafficOn() {
  return state.traffic;
}

export function stats() {
  const d = db();
  const success = d.transactions.filter((t) => t.status === 'SUCCESS');
  const volumePaise = success.reduce((sum, t) => sum + t.amountPaise, 0);
  return {
    totalTransactions: d.transactions.length,
    successTransactions: success.length,
    failedTransactions: d.transactions.filter((t) => t.status === 'FAILED').length,
    totalVolume: volumePaise / 100,
    totalVolumePaise: volumePaise,
    users: d.users.length,
    blocked: d.users.filter((u) => u.blocked).length,
    flagged: d.users.filter((u) => u.flagged).length,
    pendingRequests: d.requests.filter((r) => r.status === 'PENDING').length,
    traffic: state.traffic,
    running: state.running,
    recent: d.transactions.slice(-12).reverse().map(publicTxn),
  };
}

export function topUpForDemo(upi, rupees) {
  const user = findUser(upi);
  if (!user) throw new Error('User not found');
  ensureFunds(user.upi, Math.round(rupees * 100));
  return user.balance;
}

export { byId };
