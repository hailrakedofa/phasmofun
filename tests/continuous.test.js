import assert from 'node:assert/strict';
import test from 'node:test';
import {Field,lit} from '../game/field.js';
import {archive,distance} from '../game/rules.js';
import {take,release} from '../game/house.js';
import {shelter} from '../game/hinges.js';
import {readProbe,resetProbe} from '../game/thermal.js';

const run=(f,secs,hz=30)=>{for(let j=0;j<Math.round(secs*hz);j++)f.step(1/hz)};
const put=(p,b)=>Object.assign(p,{x:b.x,z:b.z});
const solo=f=>f.s.players[0];
const temp=f=>solo(f).temp;
const command=(f,k,v)=>f.action(solo(f).id,k,v);
const all=(f,secs,hz=30)=>{
  const a=new Map();
  for(let i=0;i<Math.round(secs*hz);i++){
    f.step(1/hz);const p=solo(f);
    if(p.temp!==null)a.set(p.sample,p.temp);
  }
  return a;
};
function isolated(opts={}){
  const f=new Field({type:0,mode:0,seed:735,home:4,...opts});
  f.g.nextEvent=f.g.nextAction=f.g.nextRoam=1e6;
  return f;
}
test('live hardware: 1.5 s power-on, stable 2 Hz cadence at 5, 30 and 60 FPS, one chirp',()=>{
  const traces=[];
  for(const hz of [5,30,60]){
    const f=isolated(),p=solo(f);run(f,1.2,hz);assert.equal(p.temp,null);
    const frames=all(f,7.8,hz);traces.push([...frames.entries()]);
    assert.deepEqual([...frames.keys()],Array.from({length:16},(_,j)=>1.5+.5*j));
    assert.ok(new Set(frames.values()).size>=5);
    assert.equal(f.s.events.filter(e=>e.kind==='beep').length,1);
    const a=[...frames.values()];
    for(let j=1;j<a.length;j++)assert.ok(Math.abs(a[j]-a[j-1])<=.61);
  }
  const reference=traces[0];
  for(const track of traces)for(let j=0;j<reference.length;j++)
    assert.ok(Math.abs(reference[j][1]-track[j][1])<=.11);
});
test('same live probe moves warm -> cold -> warm by walking, with no trigger or old room on display',()=>{
  const f=isolated(),p=solo(f);
  run(f,2);assert.ok(p.temp>10&&p.measured===7);
  for(const [z,id] of [[1,4],[-1,7]]){
    f.setInput(p.id,{z});
    for(let j=0;j<165&&f.l.roomAt(p)!==id;j++)f.step(1/30);
    assert.equal(f.l.roomAt(p),id);
    assert.equal(p.measured,null);assert.equal(p.temp,null);
    run(f,1.58);f.setInput(p.id,{});
    assert.equal(p.measured,id);
    assert.ok(id===4?p.temp<6:p.temp>11);
  }
  assert.equal(f.s.marks.includes('f'),false);
  assert.equal(f.s.events.filter(e=>e.kind==='beep').length,1);
});
test('proof needs an allowed, settled, physically negative reading; no stale proof in a different room',()=>{
  for(const allowed of [false,true]){
    const f=isolated({type:13}),p=solo(f);
    if(!allowed)f.traces=f.traces.filter(k=>k!=='f');
    put(p,f.l.rooms[4]);f.temperatures[4]=-4;run(f,1.44);
    assert.ok(!f.s.marks.includes('f'));
    run(f,3);assert.equal(temp(f)<0,allowed);
    assert.equal(f.s.marks.includes('f'),allowed);
    assert.equal(f.s.events.filter(e=>e.kind==='proof').length,+allowed);
    put(p,f.l.spawn);f.step(1/30);
    assert.equal(temp(f),null);assert.equal(p.measured,null);
    run(f,.8);assert.ok(p.temp>0&&p.measured===7);
  }
});
test('power off, manual check, switch and stow cancel stale samples; the probe restarts by itself',()=>{
  const f=isolated(),p=solo(f);run(f,2);
  command(f,'trigger');assert.ok(p.temp>0);
  run(f,.6);assert.ok(p.sample>=2.5);
  command(f,'off');assert.equal(temp(f),null);
  run(f,2);assert.equal(p.sample,0);assert.equal(f.probes.size,0);
  command(f,'trigger');run(f,1.6);assert.ok(temp(f)>0);
  command(f,'select',1);run(f,.6);assert.equal(p.temp,null);assert.equal(p.measured,null);
  command(f,'select',0);run(f,1.6);assert.ok(p.temp>0);
  take(f,p,f.s.loose[0]);run(f,2);assert.equal(p.temp,null);
  assert.equal(p.on,false);release(f,p);run(f,1.6);assert.ok(p.temp>0);
  f.disconnect(p.id);assert.equal(p.sample,0);assert.ok(!f.probes.size);
});
test('samples are local per owner, can be read on the floor without free evidence and do not reroll the hunt',()=>{
  const f=isolated({type:13,team:[{id:'a'},{id:'b'}]}),[a,b]=f.s.players;
  const same=isolated({type:13,team:[{id:'a'},{id:'b'}]});
  put(b,f.l.rooms[4]);f.temperatures[4]=-5;
  const loose={...f.l.rooms[4],tool:0,on:true};
  for(let j=0;j<120;j++){f.s.time+=1/30;readProbe(f,loose,4,1/30,null)}
  assert.ok(loose.temp<0);assert.deepEqual(f.s.marks,[]);
  resetProbe(f,loose);run(f,3);
  assert.ok(a.temp>10&&b.temp<0);
  assert.equal(f.s.marks[0],'f');assert.deepEqual(a.seen,[]);assert.deepEqual(b.seen,['f']);
  assert.equal(f.rand(),same.rand());
});
test('lit entry stays safe from passive drain; uninterrupted darkness ramps up and light discharges it',()=>{
  const f=isolated(),p=solo(f);run(f,70);assert.equal(p.calm,100);
  f.setInput(p.id,{z:1});run(f,5.1);f.setInput(p.id,{});
  assert.equal(f.l.roomAt(p),4);run(f,12);assert.equal(p.strained,false);
  run(f,50);assert.ok(p.strained);const c=p.calm;
  run(f,8);assert.ok(c-p.calm>1.75&&c-p.calm<1.9);
  f.s.lights[4]=true;assert.ok(lit(f.s,4));const litAt=p.calm;
  run(f,25);assert.equal(p.calm,litAt);assert.equal(f.night.get(p),0);
});
test('ordinary unmodified preparation -> pressure -> active pursuit -> definite loss, no bypass of initial safety',()=>{
  for(const [mode,limit] of [[0,345],[1,203],[2,130]]){
    const f=new Field({mode,seed:83361,type:0}),p=solo(f);f.setInput(p.id,{z:1});
    let lock=0;
    for(let n=0;n<limit*30&&!p.dead;n++){
      if(n===153)f.setInput(p.id,{});
      f.step(1/30);
      if(f.s.phase==='grace'&&!lock){
        lock=f.s.time;assert.ok(lock>=f.df.setup);assert.ok(p.calm<=50);
      }
      if(f.s.phase==='grace')assert.ok(!p.dead);
    }
    assert.ok(p.dead&&lock);assert.ok(p.loss.at>=lock+f.df.grace-1e-8);
    assert.equal(f.s.phase,'end');assert.equal(f.s.reports[p.id].total,0);
    assert.equal(f.s.events.filter(e=>e.kind==='caught').length,1);
  }
});
test('all 30 profiles can make real contact, even with stuttering frames; no hit in grace or repeated after end',()=>{
  for(const t of archive){
    const f=isolated({type:t.id}),p=solo(f),{g,s}=f;g.nextHunt=0;
    put(g,f.l.rooms[4]);g.yaw=Math.PI;put(p,{x:6.4,z:10.15});
    assert.ok(f.beginHunt(),t.name);run(f,5.8,5);assert.ok(!p.dead&&!p.loss);
    for(let j=0;j<60&&!p.dead;j++)f.step([.07,.25,.193,.05][j%4]);
    assert.ok(p.dead,t.name);assert.ok(p.loss.at>=6-1e-8&&p.loss.at<15);
    assert.ok(distance(p,g)<1.5);assert.equal(s.phase,'end');
    assert.equal(p.temp,null);assert.equal(p.sample,0);
    run(f,5,5);assert.equal(s.events.filter(e=>e.kind==='caught').length,1);
  }
});
test('a hairline between cabinet leaves is not a hit corridor; open leaves permit a real contact',()=>{
  const f=isolated(),p=solo(f),{g,l,s,contact:c}=f,h=l.house.closets[0];
  s.phase='hunt';s.time=50;
  put(p,{x:h.x,z:h.z-.3});put(g,{x:h.x,z:h.z+.41});
  s.angles[h.id]=[.08,.08];shelter(f,p);
  assert.equal(p.hidden,null);assert.equal(c.touch(p),false);
  assert.equal(c.near.has(p.id),false);
  s.angles[h.id]=[1,1];assert.equal(c.touch(p),true);
});
test('a quiet closed hideout remains safe in the same hunt that finds a live probe; salt and smoke remain independent',()=>{
  for(const powered of [false,true]){
    const f=isolated(),p=solo(f),{g,l,s}=f,h=l.house.closets[0];
    put(p,{x:h.x,z:h.z-.37});put(g,{x:h.x,z:h.z+2});shelter(f,p);
    if(!powered)command(f,'off');
    g.nextHunt=0;assert.equal(f.beginHunt(),true);
    run(f,26,5);assert.equal(p.dead,powered);
    if(!powered){assert.equal(s.phase,'field');assert.ok(s.done.includes('escape'))}
  }
});
