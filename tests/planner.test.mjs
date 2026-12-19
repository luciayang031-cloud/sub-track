import test from 'node:test';
import assert from 'node:assert/strict';
import { annual, forecast } from '../src/app/billing.ts';
const d = Date.parse;
const today = d('2026-12-29');
const monthly = { price: 10, currency:'USD', cycle:'monthly', nextBillingDate:'2026-12-31' };
const yearly = {...monthly, currency:'CNY', cycle:'yearly', price:720};
test('same-day full payments differ from monthly average',()=>{
  assert.equal((annual(monthly)+annual(yearly))/12,132);
  assert.deepEqual(forecast([monthly,yearly],today,today,d('2027-01-01')).map(e=>e.amount),[72,720]);
});
test('archived and paused excluded, overdue retained in run rate only',()=>{
  for (const status of ['paused','cancelled']) {
    const plan = {...monthly,status};
    assert.equal(annual(plan),0);
    assert.deepEqual(forecast([plan],today,today,d('2027-03-01')),[]);
  }
  assert.deepEqual(forecast([monthly],d('2027-01-01'),today,d('2027-03-01')),[]);
});
test('month-end recurrence and annual leap day',()=>{
  assert.deepEqual(forecast([monthly,yearly],today,d('2027-02-01'),d('2027-04-01')).map(e=>e.day),[d('2027-02-28'),d('2027-03-31')]);
  const feb = {...yearly,nextBillingDate:'2027-02-28',anchorDay:29};
  assert.equal(forecast([feb],today,d('2028-02-01'),d('2028-03-01'))[0].day,d('2028-02-29'));
});
test('rolling seven days includes today but not day eight, across years',()=>{
 const bills = ['2026-12-29','2027-01-04','2027-01-05'].map(nextBillingDate=>({...monthly,nextBillingDate}));
 assert.equal(forecast(bills,today,today,today+7*86400000).length,2);
});
