import test from 'node:test';
import assert from 'node:assert/strict';
import {memberDeviceKey} from '../server/member-device-key.mjs';
const key=(device,ip)=>memberDeviceKey(device,new Headers({'x-vercel-forwarded-for':ip}),true);
test('count unique device / IP pairs; preserve identity across tab refresh and IPv6 notation',()=>{
 assert.equal(key('a','192.0.2.1'),key('a','192.0.2.1'));
 assert.notEqual(key('a','192.0.2.1'),key('b','192.0.2.1'));
 assert.notEqual(key('a','192.0.2.1'),key('a','192.0.2.2'));
 assert.equal(key('a','2001:db8::1'),key('a','2001:db8:0:0:0:0:0:1'));
 assert.match(key('a','192.0.2.1'),/^[0-9a-f]{64}$/);
});
test('ignore spoofable IP headers on other hosting',()=>{
 assert.equal(memberDeviceKey('a',new Headers({'x-vercel-forwarded-for':'192.0.2.1'}),false),memberDeviceKey('a',new Headers(),false));
});
