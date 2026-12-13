import {byId,difficulty} from './rules.js';
import {maps} from './map.js';

export const protocol=7, graceSeconds=60;
export const roomRE=/^[0-9A-F]{16}$/;
export const ticketRE=/^[0-9a-f]{48}$/;
export const normalizeCode=raw=>String(raw||'').trim().replace(/[\s-]/g,'').toUpperCase();
export function inviteURL(origin,code){
  if(!roomRE.test(code))throw new Error('Неверный код');
  // Only the room key travels with an invite. No session credentials, tracking parameters or state.
  return new URL('/#room='+code,new URL(origin).origin).href;
}
export function inviteCode(hash){
  const code=normalizeCode(new URLSearchParams(hash.slice(1)).get('room'));
  return roomRE.test(code)?code:'';
}
export function socketURL(origin){
  const url=new URL('/air',new URL(origin).origin);
  url.protocol=url.protocol==='https:'?'wss:':'ws:';
  return url.href;
}
const plainActs=new Set(['exit','trigger','drop','flash','off','call','candle','lower','swing','grip','cancel','wind','toss']);
const optional=(v,test)=>v===undefined||test(v);
const finite=x=>Number.isFinite(x)&&Math.abs(x)<=1e5;
export function validPacket(p){
  if(!p||typeof p!=='object'||Array.isArray(p)||typeof p.kind!=='string')return false;
  const only=(...keys)=>Object.keys(p).every(k=>k==='kind'||keys.includes(k));
  const nick=optional(p.name,v=>typeof v==='string'&&v.length<=48);
  switch(p.kind){
    case 'make':return only('name','map','mode')&&nick&&optional(p.map,v=>Number.isInteger(v)&&!!maps[v])&&optional(p.mode,v=>Number.isInteger(v)&&!!difficulty[v]);
    case 'join':return only('name','code')&&nick&&typeof p.code==='string'&&roomRE.test(p.code);
    case 'resume':return only('code','key')&&typeof p.key==='string'&&ticketRE.test(p.key)&&typeof p.code==='string'&&roomRE.test(p.code);
    case 'leave':case 'start':return only();
    case 'input':return only('x','z','yaw','pitch','run','crouch','pull')&&optional(p.pull,v=>finite(v)&&Math.abs(v)<=1)&&finite(p.x)&&finite(p.z)&&finite(p.yaw)
      &&optional(p.pitch,finite)&&optional(p.run,v=>typeof v==='boolean')&&optional(p.crouch,v=>typeof v==='boolean');
    case 'action':return only('act','value')&&(plainActs.has(p.act)?p.value===undefined:
      p.act==='guess'?p.value===null||!!byId(p.value):
      p.act==='use'?optional(p.value,v=>Number.isInteger(v)&&v>=0&&v<15):
      p.act==='select'&&Number.isInteger(p.value)&&p.value>=0&&p.value<3);
    default:return false;
  }
}
