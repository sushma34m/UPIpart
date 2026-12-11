// Builders for transaction records. Every record follows the integration
// contract used by Fund Trail Investigator.

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function rid(len = 4) {
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return out;
}

export function makeTxn({
  from,
  to,
  amountPaise,
  note = '',
  status = 'SUCCESS',
  timestamp = new Date().toISOString(),
  source = 'app',
  deviceId,
  ipAddress,
}) {
  const now = Date.now();
  return {
    txnId: 'TXN' + now.toString(36).toUpperCase() + rid(4),
    utr: String(now).slice(-6) + String(Math.floor(Math.random() * 1e6)).padStart(6, '0'),
    timestamp,
    amountPaise,
    currency: 'INR',
    note: note || '',
    fromUpi: from.upi,
    fromName: from.name,
    fromAccountNo: from.accountNo,
    fromBank: from.bank,
    toUpi: to.upi,
    toName: to.name,
    toAccountNo: to.accountNo,
    toBank: to.bank,
    status,
    channel: 'UPI',
    deviceId: deviceId || from.deviceId || 'DEV-DEMO0001',
    ipAddress: ipAddress || from.ipAddress || '49.36.180.10',
    balanceAfterSenderPaise: from.balance,
    balanceAfterReceiverPaise: to.balance,
    source,
    createdAt: new Date().toISOString(),
  };
}
