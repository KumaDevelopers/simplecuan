import test from 'node:test';
import assert from 'node:assert/strict';
import {outlookBook} from '../server/outlook-book.mjs';
import {quarters} from '../lib/market-outlook.mjs';
const jan=1798736400,apr=Date.parse('2027-04-01T00:00:00+07:00')/1000;
test('roll at WIB midnight',()=>{
 assert.equal(quarters(jan-1)[0].label,'Q4 2026');
 assert.equal(quarters(jan)[0].label,'Q1 2027');
 assert.equal(quarters(apr-1)[0].label,'Q1 2027');
 assert.equal(quarters(apr)[0].label,'Q2 2027');
});
test('stale and fresh feeds keep current levels and archive on rollover once',()=>{
 const book=outlookBook(undefined,[],jan);
 assert.equal(book.length,12);
 assert.ok(book.every(t=>t.delayed&&t.history.length===1&&t.market!=='NZDUSD'));
 const gold=book[0];
 assert.equal(gold.quarters[0].target,3453.25);
 const fresh={market:'XAUUSD',at:apr-1,quarters:quarters(apr-1,5).map((q,i)=>({...q,target:3000+i}))};
 const revised=outlookBook(book,[fresh],apr-1);
 assert.equal(revised[0].quarters[0].target,3453.25);
 const rolled=outlookBook(revised,[],apr);
 assert.equal(rolled[0].quarters[0].target,3001);
 assert.equal(rolled[0].history[0].quarters[0].target,3453.25);
 assert.equal(outlookBook(rolled,[],apr+10)[0].history.length,2);
});
