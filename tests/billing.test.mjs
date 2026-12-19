import test from 'node:test';
import assert from 'node:assert/strict';
import { todayIndex, daysUntil, progress, renewed, label, validDate } from '../src/app/billing.ts';

const monthly = { nextBillingDate: '2026-01-31', cycle: 'monthly', price: 21 };
test('distinguish past, today, upcoming and later', () => {
  assert.deepEqual([-242,-1,0,1,3,4].map(label), ['待核对','待核对','今日扣费','即将扣费','即将扣费','']);
});
test('local midnight and DST use calendar days', () => {
  assert.equal(daysUntil('2026-03-09', todayIndex(new Date(2026,2,7,23,59))), 2);
  assert.equal(daysUntil('2026-11-02', todayIndex(new Date(2026,10,1,0,1))), 1);
});
test('short months retain original billing day without mutating inputs', () => {
  const feb = renewed(monthly, Date.parse('2026-01-31'));
  assert.equal(feb.nextBillingDate, '2026-02-28');
  const mar = renewed(feb, Date.parse('2026-02-28'));
  assert.equal(mar.nextBillingDate, '2026-03-31');
  assert.equal(mar.price, 21);
  assert.equal(monthly.nextBillingDate, '2026-01-31');
});
test('catch up past several cycles including a payment today', () => {
  assert.equal(renewed(monthly, Date.parse('2026-12-19')).nextBillingDate, '2026-12-31');
  assert.equal(renewed(monthly, Date.parse('2026-12-31')).nextBillingDate, '2027-01-31');
});
test('annual leap day restored', () => {
  const bill = renewed({cycle:'yearly',nextBillingDate:'2024-02-29'}, Date.parse('2024-02-29'));
  assert.equal(bill.nextBillingDate,'2025-02-28');
  assert.equal(renewed(bill, Date.parse('2027-02-28')).nextBillingDate,'2028-02-29');
});
test('progress clamps and handles March after February', () => {
  const bill = {...monthly, nextBillingDate:'2026-03-31'};
  assert.equal(progress(bill, Date.parse('2026-02-27')),0);
  assert.equal(progress(bill, Date.parse('2026-03-01')),100/31);
  assert.equal(progress(bill, Date.parse('2026-04-01')),100);
});
test('reject impossible dates', () => {
  assert.equal(validDate('2026-02-29'),false);
  assert.equal(validDate('2028-02-29'),true);
});
