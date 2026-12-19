import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRates, annual, forecast, yuan} from '../src/app/billing.ts';
const date='2026-01-01';
const rows=Object.entries({USD:0.125,JPY:20,KRW:200,EUR:0.1,HKD:1.1}).map(([quote,rate])=>({base:'CNY',quote,rate,date}));
test('one snapshot drives balances, run rate and cross-year forecast',()=>{
 const {rates}=parseRates(rows);
 const p={currency:'JPY',price:1200,cycle:'yearly',nextBillingDate:'2026-12-31'};
 assert.equal(yuan(p,rates),60);
 assert.equal(annual({...p,currency:'USD',cycle:'monthly'},rates),115200);
 assert.equal(yuan({...p,currency:'KRW'},rates),6);
 assert.equal(yuan({...p,currency:'CNY'},rates),1200);
 const start=Date.parse('2026-12-01');
 assert.deepEqual(forecast([p],start,start,Date.parse('2027-06-01'),rates).map(e=>e.amount),[60]);
});
test('reject mixed, incomplete or invalid feeds',()=>{
 for(const patch of [{rate:0},{rate:'2'},{base:'EUR'},{date:'2026-01-02'}])
   assert.throws(()=>parseRates([...rows.slice(0,-1),{...rows.at(-1),...patch}]));
 assert.throws(()=>parseRates(rows.slice(1)));
});
