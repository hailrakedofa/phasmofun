import test from 'node:test';
import assert from 'node:assert/strict';
import {Field} from '../game/field.js';
import {archive,distance,pace} from '../game/rules.js';

test('complete 30-entry signal matrix and newly added individual speeds',()=>{
  assert.equal(archive.length,30);
  assert.deepEqual(archive.map(x=>x.id),[...Array(31).keys()].filter(i=>i!==24));
  assert.equal(pace(26,{dist:9.99,moving:true}),2.25);
  assert.equal(pace(26,{dist:10,moving:true}),1.7);
  assert.equal(pace(25,{mood:1}),1.7*1.15);
  assert.equal(pace(25,{mood:2}),1.7*.8);
  assert.equal(pace(27,{rapid:true}),1.7*1.15);
  assert.equal(pace(28,{seen:true,heard:true}),1.7);
  assert.equal(pace(28,{seen:false,heard:true}),1.7*1.3);
  assert.equal(pace(30,{objects:16}),1.4);assert.equal(pace(30,{objects:26}),.4);
});
test('fire damage gate uses strict <4m, third snuff requests a hunt; incense cancels that request',()=>{
  for(const blocked of [false,true]){
    const f=new Field({type:16,seed:13,home:0});f.g.nextHunt=0;
    const q=f.s.items.candle={x:f.g.x+3.99,z:f.g.z,lit:true,until:100};
    assert.equal(f.beginHunt(),false);assert.equal(q.lit,false);assert.equal(f.g.candles,1);
    q.lit=true;f.blow();q.lit=true;if(blocked)f.g.blocked=50;f.blow();
    assert.equal(f.g.candles,blocked?0:3);f.s.time=4.25;f.step(1/30);
    assert.equal(f.s.phase,blocked?'field':'grace');
  }
  const f=new Field({type:16,seed:13,home:0});f.g.nextHunt=0;
  const q=f.s.items.candle={x:4,z:0,lit:true,until:100};
  assert.equal(distance(q,f.g),4);assert.equal(f.beginHunt(),true);
});
test('shy presence waits for separation, insulators scatter, linked signals and salt reaction',()=>{
  const f=new Field({type:8,seed:51,home:0});f.g.nextHunt=0;
  const p=f.s.players[0];p.x=p.z=0;assert.equal(f.beginHunt(),false);
  p.x=6.4;assert.equal(f.beginHunt(),true);
  const a=new Field({type:3,seed:51});a.rand=()=>.1;a.disturb();assert.equal(a.s.flying.length,4);
  const b=new Field({type:17,seed:51});b.rand=()=>.1;b.disturb();assert.equal(b.s.signals.length,2);
  const c=new Field({type:25,seed:51,home:0});c.s.items.salt.push({x:0,z:0});c.step(.01);
  assert.equal(c.g.mood,1);assert.ok(c.s.items.salt[0].crushed);
  c.s.time=22;c.step(.01);assert.equal(c.g.mood,2);
});
test('stress every identity and map for a complete six-minute real-time simulation with different difficulty settings',()=>{
  let hunts=0;
  for(const t of archive){
    const f=new Field({map:t.id%3,mode:2,seed:97+t.id,type:t.id});
    const p=f.s.players[0];p.calm=23;
    for(let i=0;i<10800&&f.s.phase!=='end';i++){
      if(i%180===0)f.action(p.id,'select',i%7);
      if(i%196===0)f.action(p.id,'trigger');
      f.step(1/30);
      if(i%120===0){
        assert.ok(Number.isFinite(f.g.x)&&Number.isFinite(f.g.z));
        assert.ok(f.l.roomAt(f.g)!==undefined);
        assert.ok(p.energy>=0&&p.energy<=3&&p.calm>=0&&p.calm<=100);
        assert.ok(f.s.marks.every(k=>f.traces.includes(k)));
      }
    }
    hunts+=f.s.hunts;
  }
  assert.ok(hunts>=30);
});
