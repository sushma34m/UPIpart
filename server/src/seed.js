import { makeTxn, rid } from './txn.js';

// ---------------------------------------------------------------------------
// Deterministic pseudo random generator so the demo always starts the same way
// ---------------------------------------------------------------------------
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const BANKS = {
  canara: { name: 'Canara Bank', ifsc: 'CNRB0001234' },
  sbi: { name: 'State Bank', ifsc: 'SBIN0005678' },
  hdfc: { name: 'HDFC Bank', ifsc: 'HDFC0009012' },
  icici: { name: 'ICICI Bank', ifsc: 'ICIC0003456' },
};

const COLORS = ['#1a73e8', '#0f9d58', '#f4b400', '#ea4335', '#7b1fa2', '#00838f', '#e65100', '#3949ab'];

// name, phone, upi handle, bank key, account number, device tag
const PEOPLE = [
  ['Ravi Kumar', '98765 43210', 'ravi', 'canara', '50100234567890', '4f2a1c'],
  ['Anita Sharma', '98123 45678', 'anita', 'sbi', '30897654123401', '9b7d2e'],
  ['Priya Nair', '99887 76655', 'priya', 'hdfc', '50100456789012', '1c3e8a'],
  ['Arjun Mehta', '90011 22334', 'arjun', 'icici', '028701234567', '7d5b9f'],
  ['Sunita Rao', '94400 55667', 'sunita', 'canara', '50100778899001', '2a6c4d'],
  ['Vikram Singh', '93110 99887', 'vikram', 'sbi', '30988776655443', '8e1f7b'],
  ['Neha Gupta', '97777 12345', 'neha', 'hdfc', '50100998877665', '3b9a2c'],
  ['Karan Patel', '96660 44332', 'karan', 'icici', '028709988776', '5f4d1e'],
  ['Meera Joshi', '98200 33445', 'meera', 'canara', '50100334455667', '6a8b3d'],
  ['Rahul Verma', '91234 56789', 'rahul', 'sbi', '30667788990011', '0d7c5a'],
  ['Ishita Bose', '98300 11223', 'ishita', 'hdfc', '50100556677889', '4e2b9a'],
  ['Farhan Khan', '97000 66554', 'farhan', 'icici', '028705544332', '9c1d6f'],
];

// The three "mule" accounts used by the fraud demo.
const MULES = [
  {
    name: 'QuickCash Traders',
    phone: '90909 09090',
    handle: 'quickcash',
    bank: 'canara',
    accountNo: '50100909090901',
    device: 'aa11bb',
    muleType: 'fan-out',
    note: 'Rapid fan-out hub: receives a lump sum, splits it to many accounts.',
    createdDaysAgo: 9,
  },
  {
    name: 'Nova Enterprises',
    phone: '90909 08080',
    handle: 'nova',
    bank: 'sbi',
    accountNo: '30909080808090',
    device: 'bb22cc',
    muleType: 'layering',
    note: 'Pass-through account: money in, money out within minutes.',
    createdDaysAgo: 6,
  },
  {
    name: 'Alpha Recruit',
    phone: '90909 07070',
    handle: 'alpha',
    bank: 'hdfc',
    accountNo: '50100707070707',
    device: 'cc33dd',
    muleType: 'new-account',
    note: 'Newly opened account that starts receiving large amounts.',
    createdDaysAgo: 1,
  },
];

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
const initialsOf = (name) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

export function buildSeed() {
  const rand = rng(20260211);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];

  const users = [];
  const makeUser = (p, i, mule) => {
    const bank = BANKS[p.bank || p.bankKey];
    return {
      id: 'USR' + String(i + 1).padStart(3, '0'),
      name: p.name,
      phone: p.phone,
      upi: `${p.handle}@${p.bank || p.bankKey}`,
      bank: bank.name,
      bankKey: p.bank || p.bankKey,
      ifsc: bank.ifsc,
      accountNo: p.accountNo,
      pin: '1234',
      pinAttempts: 0,
      pinLocked: false,
      blocked: false,
      flagged: false,
      riskScore: 0,
      initials: initialsOf(p.name),
      color: COLORS[i % COLORS.length],
      balance: 0,
      deviceId: 'DEV-' + (mule ? 'AND' : 'AND') + '-' + (p.device || '000000'),
      ipAddress: `49.36.${120 + i}.${20 + i * 3}`,
      createdAt: mule ? daysAgo(p.createdDaysAgo) : daysAgo(30 + i * 41),
      isMule: Boolean(mule),
      muleType: mule ? p.muleType : null,
      muleNote: mule ? p.note : null,
    };
  };

  PEOPLE.forEach((p, i) => {
    const user = makeUser(
      { name: p[0], phone: p[1], handle: p[2], bank: p[3], accountNo: p[4], device: p[5] },
      i,
      false,
    );
    user.balance = 1800000 + Math.floor(rand() * 2800000); // ₹18,000 - ₹46,000
    users.push(user);
  });
  MULES.forEach((m, i) => {
    const user = makeUser(m, PEOPLE.length + i, true);
    user.balance = m.muleType === 'new-account' ? 150000 : 900000;
    users.push(user);
  });

  const byHandle = (h) => users.find((u) => u.upi.startsWith(h + '@'));
  const transactions = [];

  const transfer = (from, to, amountPaise, note, timestamp, status = 'SUCCESS') => {
    if (from === to) return null;
    if (status === 'SUCCESS') {
      if (from.balance < amountPaise) from.balance += amountPaise - from.balance + 200000;
      from.balance -= amountPaise;
      to.balance += amountPaise;
    }
    const txn = makeTxn({ from, to, amountPaise, note, timestamp, status, source: 'seed' });
    transactions.push(txn);
    return txn;
  };

  // ~40 everyday transactions over the last 12 days.
  const notes = [
    'Chai and snacks',
    'Split the bill',
    'Rent share',
    'Grocery',
    'Movie tickets',
    'Cab fare',
    'Recharge',
    'Dinner',
    'Books',
    'Gift',
    'Fuel',
    'Monthly mess',
  ];
  const normal = users.filter((u) => !u.isMule);
  const slots = 40;
  for (let i = 0; i < slots; i += 1) {
    const from = pick(normal);
    let to = pick(normal);
    while (to.upi === from.upi) to = pick(normal);
    const amount = 5000 + Math.floor(rand() * 245000); // ₹50 - ₹2,500
    const ts = new Date(Date.now() - (12 - i * 0.29) * 86400000).toISOString();
    transfer(from, to, amount, pick(notes), ts);
  }

  // One failed and one pending historical payment for variety in the detail view.
  const a = byHandle('ravi');
  const b = byHandle('arjun');
  transactions.push(
    makeTxn({
      from: a,
      to: b,
      amountPaise: 950000,
      note: 'Phone repair',
      status: 'FAILED',
      timestamp: daysAgo(4.2),
      source: 'seed',
    }),
  );
  transactions.push(
    makeTxn({
      from: b,
      to: a,
      amountPaise: 120000,
      note: 'Lunch',
      status: 'PENDING',
      timestamp: new Date(Date.now() - 3600000).toISOString(),
      source: 'seed',
    }),
  );

  // --- Fraud pattern history -------------------------------------------------
  const hub = byHandle('quickcash');
  const nova = byHandle('nova');
  const alpha = byHandle('alpha');
  const pool = normal.slice(0, 8);

  // Fan-out: rahul pays the hub, the hub splits to 8 accounts.
  transfer(byHandle('rahul'), hub, 5000000, 'Bulk collection', daysAgo(3.1));
  pool.forEach((u, i) => {
    transfer(hub, u, 625000, 'Vendor payout', daysAgo(3.05 - i * 0.004));
  });

  // Layering: A -> B -> C -> D -> E
  transfer(byHandle('vikram'), nova, 3000000, 'Consulting fee', daysAgo(2.4));
  transfer(nova, byHandle('neha'), 2400000, 'Service charge', daysAgo(2.39));
  transfer(byHandle('neha'), byHandle('farhan'), 1900000, 'Reimbursement', daysAgo(2.38));
  transfer(byHandle('farhan'), byHandle('priya'), 1500000, 'Refund', daysAgo(2.37));

  // Sudden large credit to the brand new account
  transfer(byHandle('ishita'), alpha, 3000000, 'Advance payment', daysAgo(0.6));

  // Circular transfers
  transfer(byHandle('sunita'), byHandle('meera'), 1500000, 'Loan', daysAgo(1.8));
  transfer(byHandle('meera'), byHandle('karan'), 1400000, 'Loan repayment', daysAgo(1.79));
  transfer(byHandle('karan'), byHandle('sunita'), 1300000, 'Settlement', daysAgo(1.78));

  // Structuring: transfers just under ₹10,000
  [950000, 980000, 920000, 970000, 940000].forEach((amount, i) => {
    transfer(byHandle('anita'), byHandle(['ravi', 'priya', 'arjun', 'sunita', 'neha'][i]), amount, 'Cash deposit', daysAgo(1.2 - i * 0.01));
  });

  // Keep every account inside the requested ₹5,000 - ₹50,000 range.
  users.forEach((u) => {
    if (u.isMule) return;
    if (u.balance < 500000) u.balance = 500000 + Math.floor(rand() * 400000);
    if (u.balance > 5000000) u.balance = 4200000 + Math.floor(rand() * 700000);
  });
  hub.balance = 185000;
  nova.balance = 220000;
  alpha.balance = 2650000;

  transactions.sort((x, y) => new Date(x.timestamp) - new Date(y.timestamp));

  const notifications = [
    {
      id: 'NTF' + rid(6),
      upi: 'ravi@canara',
      type: 'info',
      title: 'Welcome to PayDemo',
      body: 'This is a simulation. No real money moves here.',
      meta: null,
      read: false,
      createdAt: new Date(Date.now() - 7200000).toISOString(),
    },
    {
      id: 'NTF' + rid(6),
      upi: 'ravi@canara',
      type: 'request',
      title: 'Anita Sharma requested ₹750.00',
      body: 'Dinner split',
      meta: null,
      read: false,
      createdAt: new Date(Date.now() - 3600000).toISOString(),
    },
  ];

  const requests = [
    {
      id: 'REQ' + rid(6),
      fromUpi: 'anita@sbi',
      fromName: 'Anita Sharma',
      toUpi: 'ravi@canara',
      toName: 'Ravi Kumar',
      amountPaise: 75000,
      note: 'Dinner split',
      status: 'PENDING',
      createdAt: new Date(Date.now() - 3600000).toISOString(),
      respondedAt: null,
    },
  ];

  return {
    users,
    transactions,
    requests,
    notifications,
    webhooks: [],
    createdAt: new Date().toISOString(),
    seededAt: new Date().toISOString(),
  };
}
