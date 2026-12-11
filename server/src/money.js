// Money helpers. All money is stored and added as integer paise so that
// 0.1 + 0.2 style float errors can never happen.

export function toPaise(value) {
  if (value === null || value === undefined || value === '') {
    throw new Error('Amount is required');
  }
  const raw = String(value).trim().replace(/[₹,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) throw new Error('Enter a valid amount');
  const [whole, frac = ''] = raw.split('.');
  const paise = Number(whole) * 100 + Number((frac + '00').slice(0, 2));
  if (!Number.isSafeInteger(paise)) throw new Error('Amount is too large');
  return paise;
}

export const toRupees = (paise) => Math.round(paise) / 100;

export function inr(paise) {
  return (
    '₹' +
    (paise / 100).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}
