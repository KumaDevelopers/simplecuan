import {createHash} from 'node:crypto';
import {isIP} from 'node:net';

// Use only an address supplied by the hosting platform. Never accept IP data from login JSON.
export function memberDeviceKey(device,headers,vercel=!!process.env.VERCEL) {
  const raw=vercel?(headers.get('x-vercel-forwarded-for')||headers.get('x-real-ip'))?.split(',')[0]?.trim():'';
  const family=raw?isIP(raw):0;
  const ip=family===6?new URL('https://['+raw+']/').hostname:family===4?raw:'unavailable';
  return createHash('sha256').update(JSON.stringify(['member-device-v2',device,ip])).digest('hex');
}
