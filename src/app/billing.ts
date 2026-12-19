// Calendar dates use UTC only as a day index. Today comes from the local clock.
type Bill = { nextBillingDate: string; cycle: 'monthly' | 'yearly'; anchorDay?: number };
const DAY = 86400000;
export function todayIndex(now = new Date()) {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
}
export function validDate(date: string) {
  return /^[1-9]\d{3}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date;
}
export function daysUntil(date: string, today: number) {
  return (Date.parse(date) - today) / DAY;
}
export function label(days: number) {
  if (days < 0) return '待核对';
  if (days === 0) return '今日扣费';
  return days <= 3 ? '即将扣费' : '';
}
function shift(bill: Bill, count: number) {
  const d = new Date(bill.nextBillingDate);
  const m = d.getUTCMonth() + count * (bill.cycle === 'yearly' ? 12 : 1);
  const year = d.getUTCFullYear();
  const last = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
  return Date.UTC(year, m, Math.min(last, bill.anchorDay ?? d.getUTCDate()));
}
export function progress(bill: Bill, today: number) {
  const previous = shift(bill, -1);
  return Math.max(0, Math.min(100, 100 * (today - previous) / (Date.parse(bill.nextBillingDate) - previous)));
}
// Only called explicitly after the user confirms renewal. Catch up in one step.
export function renewed<T extends Bill>(bill: T, today: number) {
  const start = new Date(bill.nextBillingDate);
  const now = new Date(today);
  const years = now.getUTCFullYear() - start.getUTCFullYear();
  const periods = bill.cycle === 'yearly' ? years : years * 12 + now.getUTCMonth() - start.getUTCMonth();
  const n = Math.max(1, periods);
  const next = shift(bill, n);
  const date = new Date(next > today ? next : shift(bill, n + 1)).toISOString().slice(0, 10);
  return { ...bill, anchorDay: bill.anchorDay ?? start.getUTCDate(), nextBillingDate: date };
}
