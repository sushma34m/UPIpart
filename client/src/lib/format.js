export function money(rupees, withDecimals = true) {
  const value = Number(rupees || 0);
  return (
    '₹' +
    value.toLocaleString('en-IN', {
      minimumFractionDigits: withDecimals ? 2 : 0,
      maximumFractionDigits: withDecimals ? 2 : 0,
    })
  );
}

export function moneyShort(rupees) {
  const value = Number(rupees || 0);
  if (value >= 10000000) return '₹' + (value / 10000000).toFixed(2) + ' Cr';
  if (value >= 100000) return '₹' + (value / 100000).toFixed(2) + ' L';
  if (value >= 1000) return '₹' + (value / 1000).toFixed(1) + 'K';
  return money(value, false);
}

const sameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export function dayLabel(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  const yesterday = new Date(Date.now() - 86400000);
  if (sameDay(date, today)) return 'Today';
  if (sameDay(date, yesterday)) return 'Yesterday';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function timeLabel(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
}

export function dayTime(iso) {
  return `${dayLabel(iso)}, ${timeLabel(iso)}`;
}

export function fullTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function initialsOf(name = '') {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function groupByDay(transactions) {
  const groups = [];
  for (const txn of transactions) {
    const label = dayLabel(txn.timestamp);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(txn);
    else groups.push({ label, items: [txn] });
  }
  return groups;
}
