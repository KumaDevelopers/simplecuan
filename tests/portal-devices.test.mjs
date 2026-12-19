import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deviceLabel,approximateLocation} from '../lib/member-device.mjs';
import {todayHighImpactNews,wibInputTime} from '../lib/high-impact-news.mjs';
import {economicCalendar} from '../lib/public-market.mjs';

test('today multi-currency high-impact exact-time filter uses Jakarta day not UTC',()=>{
 const now=Date.parse('2026-12-13T16:50:00Z');
 const row=(id,time,overrides={})=>({id,title:id,currency:'USD',importance:3,timePrecision:'exact',scheduledAt:Date.parse(time)/1000,...overrides});
 const events=[row('before','2026-12-12T16:59:59Z'),row('start','2026-12-12T17:00:00Z'),row('last','2026-12-13T16:59:59Z'),row('next','2026-12-13T17:00:00Z'),row('medium','2026-12-13T12:00:00Z',{importance:2}),row('EUR','2026-12-13T12:00:00Z',{currency:'EUR'}),row('tentative','2026-12-13T12:00:00Z',{timePrecision:'tentative'})];
 assert.deepEqual(todayHighImpactNews({provider:'biquote',events},now).map(e=>e.id),['start','EUR','last']);
 assert.deepEqual(todayHighImpactNews({provider:'biquote',events},now+600000).map(e=>e.id),['next']);
 assert.deepEqual(todayHighImpactNews({provider:'BLS',events},now),[]);
 assert.equal(wibInputTime(events[1].scheduledAt),'2026-12-13T00:00');
});
test('calendar API integration normalizes real provider field names and deduplicates',async()=>{
 const now=Date.parse('2026-12-13T12:00:00Z');
 const feed=await economicCalendar(async()=>Response.json([{id:'cpi',currency:'USD',importance:'high',name:'CPI',time:'2026-12-13T13:30:00Z',timeMode:'exact'}]),now);
 assert.deepEqual(todayHighImpactNews(feed,now).map(e=>[e.title,wibInputTime(e.scheduledAt)]),[['CPI','2026-12-13T20:30']]);
});
test('device labels distinguish browser and platform; unknown agent is explicit',()=>{
 assert.equal(deviceLabel('Mozilla/5.0 (Windows NT 10.0) AppleWebKit Chrome/130.0 Safari/537.36 Edg/130.0'),'Komputer · Windows · Edge');
 assert.equal(deviceLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) AppleWebKit Version/18.0 Mobile Safari/604.1'),'Ponsel · iOS · Safari');
 assert.equal(deviceLabel('Mozilla/5.0 (Linux; Android 14; SM-X) AppleWebKit Chrome/130.0 Safari/537.36'),'Tablet · Android · Chrome');
 assert.equal(deviceLabel(''),'Perangkat tidak diketahui');
});
test('location metadata is coarse, decodes city and excludes coordinates or IP',()=>{
 const headers=new Headers({'x-vercel-ip-city':'Kota%20Depok','x-vercel-ip-country-region':'JB','x-vercel-ip-country':'ID','x-vercel-ip-latitude':'-6.4','x-vercel-forwarded-for':'192.0.2.1'});
 assert.equal(approximateLocation(headers),'Kota Depok, JB, ID');
 assert.equal(approximateLocation(new Headers()),'Tidak tersedia');
});
