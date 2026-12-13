// Optional realtime integration check, typically 2–5 minutes. Do not include
// in the quick suite or replace with time travel, a fixed seed or a hit command.
import assert from 'node:assert/strict';
import {launch} from '../server.js';
import {level} from '../game/map.js';
import {Client} from './wire.mjs';

const r=await launch(0,{host:'127.0.0.1'}),url='http://127.0.0.1:'+r.port;
const a=new Client(url),b=new Client(url),l=level(0,true);
let restored;
try{
  await a.packet('hello');await b.packet('hello');
  a.send({kind:'make',name:'Маяк',map:0,mode:0});
  const ticket=await a.packet('ticket'),room=await a.packet('lobby');
  b.send({kind:'join',name:'Гость',code:room.code});await b.packet('lobby');
  const epoch=performance.now();
  const log=(name,data)=>console.log(((performance.now()-epoch)/1000).toFixed(2),'real',a.state.time.toFixed(2),'game',name,JSON.stringify(data));
  a.send({kind:'start'});await a.packet('start');await b.packet('start');
  assert.ok([a,b].every(c=>l.arrival.zone(c.avatar)==='van'&&c.avatar.tool===-1));
  const rack=l.arrival.racks[0];
  await a.walk(l.entry.x,rack.z);const probe=await a.pickup(0);
  a.act('trigger');const stamps=[];
  for(let i=0;i<6;i++){
    const stamp=a.avatar.sample;
    const s=await a.frame(q=>q.players[0].sample>stamp);
    const twin=await b.snapshot(q=>q.time===s.time);
    assert.deepEqual(twin.kit[probe],s.kit[probe]);
    assert.equal(s.players[0].temp,s.kit[probe].temp);
    stamps.push(s.players[0].temp);
  }
  assert.ok(new Set(stamps).size>1);
  log('Probe in van, both peers:',stamps);
  await b.checkout(l);await a.walk(l.entry.x,l.entrance.z+4.8);
  await a.frame(s=>s.players[0].measured===-1);
  assert.ok(a.avatar.temp<13);log('Yard',a.avatar.temp);
  await a.enter(l);
  await a.walk(l.entry.x,l.entry.z-6.3);
  await a.frame(s=>s.players[0].measured===4);
  log('Inside, light off overhead', [a.avatar.temp,a.state.entryAt,l.roomAt(a.avatar),a.state.lights[4]]);
  assert.equal(l.roomAt(a.avatar),4);assert.ok(!a.state.lights[4]);
  let last='field',steps=0,lit=0,unlit=0,lastStep=0;
  while(!a.avatar.dead&&performance.now()-epoch<600000){
    const s=await a.frame();
    for(const e of s.events)if(e.id>lastStep){
      if(e.kind==='foot'&&s.phase==='hunt')steps++;
      lastStep=e.id;
    }
    if(s.phase==='hunt'&&s.figure)(s.figure.visible?lit++:unlit++);
    if(s.phase!==last){last=s.phase;log(last, [s.hunts,Math.round(a.avatar.calm),s.open.at(-1)])}
  }
  assert.ok(a.avatar.dead&&a.avatar.loss,'No legal fatal contact in ten minutes');
  log('Contact',[a.avatar.loss,{steps,lit,unlit}]);
  const after=await b.snapshot(s=>s.players[0].dead);
  assert.deepEqual(a.avatar.loss,after.players[0].loss);
  assert.ok(!b.avatar.dead&&b.avatar.calm===100&&after.kit[probe].place==='floor');
  a.socket.terminate();await b.snapshot(s=>s.players[0].disconnect);
  restored=new Client(url);await restored.packet('hello');
  restored.send({kind:'resume',key:ticket.key,code:room.code});
  const back=await restored.packet('start');
  assert.ok(back.resumed&&restored.avatar.dead&&restored.id===ticket.id);
  await b.frame(s=>s.phase==='field');b.act('guess',7);b.act('exit');
  const final=await b.snapshot(s=>s.phase==='end');
  const other=await restored.snapshot(s=>s.phase==='end');
  assert.deepEqual(final.reports,other.reports);
  log('Observer resumed; partner extracted',final.reports[ticket.id]);
}finally{
  a.socket.terminate();b.socket.terminate();restored?.socket.terminate();await r.close();
}
