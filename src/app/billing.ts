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

export const fallback = { CNY:1, USD:7.2, EUR:7.8, JPY:0.048, KRW:0.005, HKD:0.92 };
export type Currency = keyof typeof fallback;
export type Rates = typeof fallback;
export const currencies = Object.keys(fallback) as Currency[];
export const endpoint = 'https://api.frankfurter.dev/v2/rates?base=CNY&quotes=USD,EUR,JPY,KRW,HKD&providers=ECB';

// The feed quotes foreign units per yuan. Internally use yuan per unit.
export function parseRates(data: unknown) {
  if (!Array.isArray(data)) throw Error('Invalid response');
  const rates = {...fallback};
  const date = data[0]?.date;
  if (typeof date !== 'string' || !validDate(date) || Date.parse(date)>Date.now()+DAY) throw Error('Invalid date');
  for (const currency of currencies) {
    if (currency==='CNY') continue;
    const row = data.find(r=>r?.quote===currency && r.base==='CNY' && r.date===date);
    if (!Number.isFinite(row?.rate) || row.rate<=0 || !Number.isFinite(1/row.rate)) throw Error('Incomplete rates');
    rates[currency]=1/row.rate;
  }
  return {date,rates};
}

export type Plan = Bill & {
  price: number;
  currency: Currency;
  status?: 'active' | 'paused' | 'cancelled';
};
export function active(plan: Plan) {
  return !plan.status || plan.status === 'active';
}
export function yuan(plan: Pick<Plan,'price'|'currency'>, rates: Rates = fallback) {
  return Math.round(plan.price * rates[plan.currency] * 100) / 100;
}
export function annual(plan: Plan, rates: Rates = fallback) {
  return active(plan) ? yuan(plan,rates) * (plan.cycle === 'monthly' ? 12 : 1) : 0;
}

// Half-open interval, starting no earlier than the recorded next charge.
// Overdue plans are excluded until explicitly reconciled.
export function forecast<T extends Plan>(plans: T[], today: number, from: number, until: number, rates: Rates = fallback) {
  const start = Math.max(today, from);
  const events: {day: number; plan: T; amount: number}[] = [];
  for (const plan of plans) {
    const first = Date.parse(plan.nextBillingDate);
    if (!active(plan) || first < today || first >= until) continue;
    let day = first;
    for (let n = 1; day < until; n++) {
      if (day >= start) events.push({day, plan, amount: yuan(plan,rates)});
      day = shift(plan, n);
    }
  }
  return events.sort((a,b) => a.day - b.day);
}
