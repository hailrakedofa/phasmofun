import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import WebSocket from 'ws';
import {launch} from '../server.js';
import {distance} from '../game/rules.js';
import {level} from '../game/map.js';

test('real startup script on a free loopback port: bundle, fonts, markup and file boundaries',async t=>{
  const child=spawn(process.execPath,['server.js'],{cwd:fileURLToPath(new URL('..',import.meta.url)),
    windowsHide:true,env:{...process.env,HOST:'127.0.0.1',PHASMO_PORT:'0',PUBLIC_ORIGIN:'',RENDER_EXTERNAL_URL:''},stdio:['ignore','pipe','pipe']});
  t.after(()=>{if(child.exitCode===null)child.kill()});
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('server startup timed out')),18000);
    let logs='';
    child.on('error',reject);child.on('exit',code=>{clearTimeout(timer);if(code)reject(new Error(logs))});
    child.stderr.on('data',b=>logs+=b);child.stdout.on('data',b=>{
      logs+=b;const match=logs.match(/http:\/\/127\.0\.0\.1:\d+\//);
      if(match){clearTimeout(timer);resolve(match[0])}
    });
  });
  const res=await fetch(url);assert.equal(res.status,200);
  const body=await res.text();assert.match(body,/Мёртвый эфир/);assert.match(body,/main\.js/);
  const css=await (await fetch(url+'style.css')).text();
  const links=Array.from(css.matchAll(/url\(([^)]+)\)/g),a=>a[1]);
  for(const asset of ['main.js','wave.svg',...links]){
    const result=await fetch(url+asset);assert.equal(result.status,200,asset);
    assert.ok((await result.arrayBuffer()).byteLength>80);
  }
  for(const [name,type] of [['field-kit.bin','application/octet-stream'],['records.bin','application/octet-stream'],['surfaces.jpg','image/jpeg'],['relief.jpg','image/jpeg']]){
    const art=await fetch(url+name);assert.equal(art.status,200);assert.equal(art.headers.get('content-type'),type);
    assert.ok((await art.arrayBuffer()).byteLength>100000);
  }
  for(const denied of ['art/field-kit.bin','tools/build-kit.py','tests/chrome-gear.py','art/records.bin','tools/bake-art.mjs','server.js','package.json','game/field.js','..%2Fpackage.json']){
    assert.equal((await fetch(url+denied)).status,404);
  }
});

import {Client} from './wire.mjs';
test('two independent WS clients share a live investigation with host-only start, movement, gear, votes and extraction',async t=>{
  const server=await launch(0),origin='http://127.0.0.1:'+server.port;
  const a=new Client(origin),b=new Client(origin);
  t.after(async()=>{a.socket.terminate();b.socket.terminate();await server.close()});
  const A=(await a.packet('hello')).id,B=(await b.packet('hello')).id;
  a.send({kind:'make',name:'Клён',map:1,mode:0});const room=await a.packet('lobby');
  b.send({kind:'join',name:'Тис',code:room.code});
  const group=await b.packet('lobby');assert.equal(group.host,A);assert.equal(group.team.length,2);
  b.send({kind:'start'});await new Promise(resolve=>setTimeout(resolve,105));
  assert.equal(b.queue.some(p=>p.kind==='start'),false);
  a.send({kind:'start'});
  const sa=(await a.packet('start')).state,sb=(await b.packet('start')).state;
  assert.deepEqual(sa,sb);assert.equal(sa.players.length,2);assert.equal(sa.map,1);
  assert.equal(sa.reports,null);assert.ok(!('type' in sa));assert.ok(!('home' in sa));
  const l=level(1,true),point=sb.players[1],rack=l.arrival.racks[5];
  for(const p of sa.players)assert.equal(l.arrival.zone(p),'van');
  assert.equal(sa.kit.length,15);assert.equal(sa.entryAt,null);
  await b.walk(l.entry.x,rack.z);
  const moving=await a.snapshot(s=>s.players[1].z<point.z-.24);
  assert.ok(distance(moving.players[1],point)<.67);
  const id=await b.pickup(5);
  const held=await a.snapshot(s=>s.players[1].tool===5);
  assert.equal(held.players[1].slots[0],id);
  b.input(0,-.83);b.act('use');
  const placed=await a.snapshot(s=>s.items.dots);
  assert.equal(placed.items.dots.kitId,id);assert.equal(placed.kit[id].place,'floor');
  assert.equal(placed.players[1].tool,-1);
  assert.deepEqual((await b.snapshot(s=>s.items.dots)).items.dots,placed.items.dots);
  a.act('exit');await a.frame();assert.equal(a.avatar.left,false,'spawn is not the departure panel');
  await a.checkout(l);await b.checkout(l);
  a.act('guess',0);b.act('guess',1);a.act('exit');
  const flag=await b.snapshot(s=>s.players[0].left);assert.equal(flag.phase,'field');
  b.act('exit');
  const endA=await a.snapshot(s=>s.phase==='end'),endB=await b.snapshot(s=>s.phase==='end');
  assert.deepEqual(endA.reports,endB.reports);assert.equal(endA.reports[A].actual,endA.reports[B].actual);
  assert.equal(endA.players[0].choice,0);assert.equal(endA.players[1].choice,1);
});
test('host migration in staging and disconnect during a run do not stall results',async t=>{
  const server=await launch(0,{graceMs:350}),origin='http://127.0.0.1:'+server.port;
  const a=new Client(origin),b=new Client(origin);
  t.after(async()=>{a.socket.terminate();b.socket.terminate();await server.close()});
  await a.packet('hello');const B=(await b.packet('hello')).id;
  a.send({kind:'make',name:'Пост'});const room=await a.packet('lobby');
  b.send({kind:'join',name:'Лес',code:room.code});await b.packet('lobby');
  a.send({kind:'leave'});const changed=await b.packet('lobby');assert.equal(changed.host,B);
  a.send({kind:'join',name:'Пост',code:room.code});await b.packet('lobby');
  b.send({kind:'start'});await b.packet('start');
  await b.checkout(level(b.state.map,true));
  a.socket.close();await once(a.socket,'close');
  await b.snapshot(s=>s.players[1].disconnect);b.act('exit');
  assert.equal((await b.snapshot(s=>s.phase==='end')).players[1].dead,true);
});
test('unrelated browser origins cannot join local sessions',async t=>{
  const server=await launch(0);t.after(()=>server.close());
  const ws=new WebSocket('ws://127.0.0.1:'+server.port+'/air',{origin:'https://example.invalid'});
  await once(ws,'error');assert.notEqual(ws.readyState,1);
});

test('real co-op: both see pickup, impact, drawer, sink, doors and water persist after rejoining',async t=>{
  const server=await launch(0),origin='http://127.0.0.1:'+server.port;
  const a=new Client(origin),b=new Client(origin);let reload;
  t.after(async()=>{a.socket.terminate();b.socket.terminate();reload?.socket.terminate();await server.close()});
  const A=(await a.packet('hello')).id;
  await b.packet('hello');
  a.send({kind:'make',name:'Кедр',map:0,mode:0});
  const ticket=await a.packet('ticket'),room=await a.packet('lobby');
  b.send({kind:'join',name:'Друг',code:room.code});const bt=await b.packet('ticket');
  assert.notEqual(ticket.key,bt.key);
  const group=await b.packet('lobby');
  assert.ok(!JSON.stringify(group).includes(ticket.key));
  a.send({kind:'start'});
  let state=(await a.packet('start')).state;
  assert.deepEqual(state,(await b.packet('start')).state);
  const l=level(0,true),{goods,fixtures}=l.house;
  await a.enter(l);state=a.state;assert.ok(state.entryAt>0);
  const atDoor=await b.snapshot(s=>s.time>=state.time);
  assert.equal(+atDoor.open[l.entrance.id],1);
  const who=()=>state.players.find(x=>x.id===A);
  const input=(yaw,pitch=0,z=0)=>a.send({kind:'input',x:0,z,run:z>0,yaw,pitch});
  async function update(check=()=>true){
    const previous=Math.max(state.time,a.state.time);
    state=await a.snapshot(v=>v.time>previous&&check(v));return state;
  }
  async function walk(x,z){
    for(let k=0;k<85;k++){
      const p=who(),d=Math.hypot(x-p.x,z-p.z);
      if(d<.175){input(0);await update();return}
      input(Math.atan2(x-p.x,p.z-z),0,Math.min(1,d*2.4));await update();
    }
    assert.fail('Could not walk from '+who().x+','+who().z+' to '+x+','+z);
  }
  async function use(q,pitch,ok){
    const p=who();input(Math.atan2(q.x-p.x,p.z-q.z),pitch);
    a.act('use');await update(ok);return b.snapshot(r=>r.time>=state.time&&ok(r));
  }
  const mug=goods.find(q=>q.type==='mug'&&l.roomAt(q)===l.entry.id);
  const drawer=fixtures.find(f=>f.kind==='drawer'&&f.room===l.entry.id);
  await walk(mug.x,mug.z+1.17);
  const held=await use(mug,-.53,r=>r.players[0].carry===mug.id);
  assert.equal(held.loose[mug.id].owner,A);
  input(Math.PI*.5,-.06);a.act('drop');
  const thrown=await update(r=>r.loose[mug.id].air);
  await b.snapshot(r=>r.time>=thrown.time&&r.loose[mug.id].air);
  const landing=await update(r=>!r.loose[mug.id].air);
  assert.ok(landing.events.some(e=>e.kind==='impact'));
  const peerLanding=await b.snapshot(r=>r.time>=landing.time);
  assert.deepEqual(peerLanding.loose[mug.id],landing.loose[mug.id]);
  assert.ok(distance(mug,landing.loose[mug.id])>1);
  await use(drawer,-.72,r=>r.fittings[drawer.id]);
  await walk(6.4,11.34);await walk(6.4,6.4);await walk(8.42,6.4);
  const door=l.doors.find(d=>d.a===4&&d.b===5);
  if(+state.open[door.id]<.56)await use(door,0,r=>r.open[door.id]>.85);
  // Walk past the free end of the open panel before turning to the sink.
  await walk(11.25,6.4);await walk(11.25,5.14);await walk(10.58,5.14);
  const tap=fixtures.find(f=>f.kind==='tap'),cabinet=fixtures.find(f=>f.kind==='cupboard');
  await use(cabinet,-.8,r=>r.fittings[cabinet.id]);
  await use(tap,-.31,r=>r.fittings[tap.id]);
  a.act('guess',7);
  const checkpoint=await update(r=>r.players[0].choice===7);
  a.socket.terminate();
  await b.snapshot(r=>r.players[0].disconnect);
  reload=new Client(origin);await reload.packet('hello');
  reload.send({kind:'resume',code:room.code,key:ticket.key});
  assert.equal((await reload.packet('ticket')).id,A);
  const resumed=await reload.packet('start');
  assert.equal(resumed.resumed,true);assert.equal(resumed.state.players.length,2);
  assert.deepEqual(resumed.state.fittings,checkpoint.fittings);
  assert.deepEqual(resumed.state.angles,checkpoint.angles);
  assert.deepEqual(resumed.state.loose,checkpoint.loose);
  assert.equal(resumed.state.players[0].choice,7);
  assert.equal(resumed.state.players[0].dead,false);
  const online=await b.snapshot(r=>r.time>resumed.state.time&&!r.players[0].disconnect);
  assert.deepEqual(online.fittings,checkpoint.fittings);
  assert.ok(!JSON.stringify(online).includes(ticket.key));
  reload.act('use');
  await b.snapshot(r=>r.time>online.time&&!r.fittings[tap.id]);
});
