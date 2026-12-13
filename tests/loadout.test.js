import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCanvas} from '@napi-rs/canvas';
import * as T from 'three';
import {Field} from '../game/field.js';
import {focus,move} from '../game/map.js';
import {validPacket} from '../game/protocol.js';
import {current} from '../game/kit-state.js';
import {doorHits,doorLeaf,sweep} from '../game/hinges.js';
import {gearHull,take} from '../game/house.js';
import {distance} from '../game/rules.js';
import {prompt,belt,journal} from '../ui/panels.js';
import {unpackKit} from '../ui/kit.js';
import {drawKit} from '../ui/kit-world.js';
import {lcd} from '../ui/actors.js';
import {makeSurface} from '../ui/surface.js';

const team=[{id:'a',name:'Маяк'},{id:'b',name:'Дозор'}];
const setup=(map=0,n=2)=>{
  const f=new Field({map,seed:241,team:team.slice(0,n),arrival:true});
  f.g.nextEvent=f.g.nextAction=f.g.nextHunt=1e6;
  return f;
};
const advance=(f,n=1)=>{for(let i=0;i<n;i++)f.step(1/30)};
function stand(f,p,x,z,yaw=0,pitch=0){
  Object.assign(p,{x,z,yaw,pitch});f.setInput(p.id,{yaw,pitch});
}
function aim(f,p,q){
  stand(f,p,p.x,p.z,Math.atan2(q.x-p.x,p.z-q.z),Math.atan2(q.y-1.616,distance(p,q)));
}
function rack(f,p,tool){
  const r=f.l.arrival.racks[tool];stand(f,p,r.x-1.18,r.z);aim(f,p,r);
  const q=focus(f.l,f.s,p);
  assert.equal(q.kind,'kit');assert.equal(q.tool,tool);
  f.action(p.id,'use',q.id);
  return f.s.kit[q.id];
}
function ledger(s){
  const ids=s.players.flatMap(p=>p.slots.filter(n=>n!==null));
  assert.equal(ids.length,new Set(ids).size);
  for(const [i,q]of s.kit.entries()){
    assert.equal(q.id,i);
    assert.equal(q.place==='slot',ids.includes(i));
    if(q.place==='slot')assert.ok(s.players.find(p=>p.id===q.owner)?.slots.includes(i));
    else assert.equal(q.owner,null);
  }
  for(const p of s.players){
    assert.equal(p.slots.length,3);assert.equal(p.tool,current(s,p)?.tool??-1);
    assert.ok(p.slots.filter(n=>n!==null).length+Number(p.carry!==null)<=3);
  }
}
test('production loadout starts empty; finite racks, 3 slots, no fourth prop or invented selection',()=>{
  for(let map=0;map<3;map++){
    const f=setup(map),{s,l}=f,[a,b]=s.players;
    assert.equal(s.kit.length,15);assert.equal(setup(map,1).s.kit.length,10);
    for(const p of s.players){
      assert.equal(l.arrival.zone(p),'van');assert.equal(p.tool,-1);assert.equal(p.on,false);
      assert.deepEqual(p.slots,[null,null,null]);
    }
    assert.equal((belt(a.slot,[-1,-1,-1]).match(/<svg/g)||[]).length,3);
    for(const tab of [1,2,3])assert.ok(!journal(l,s,a,{},tab,null,true,{}).includes('undefined'));
    const emf=rack(f,a,1);rack(f,a,0);rack(f,a,3);ledger(s);
    const full=[...a.slots];
    const another=rack(f,a,9);assert.equal(another.place,'rack');
    take(f,a,s.loose[0]);assert.equal(a.carry,null);
    assert.deepEqual(a.slots,full);assert.equal(a.tool,3);
    assert.ok(!validPacket({kind:'action',act:'select',value:3}));
    assert.ok(validPacket({kind:'action',act:'drop'}));
    assert.ok(!validPacket({kind:'action',act:'drop',value:emf.id}));
    f.action(a.id,'select',8);assert.equal(a.tool,3);
    f.action(a.id,'select',0);assert.equal(a.tool,1);
    const second=rack(f,b,1);assert.notEqual(emf.id,second.id);
    const before=[...b.slots];f.action(b.id,'use',emf.id);
    assert.deepEqual(b.slots,before,'stale id must not drop a held instrument');
    assert.equal(s.kit.filter(q=>q.tool===1&&q.place==='rack').length,0);
    ledger(s);
  }
});

test('dropped EMF samples its own signal, not the owner; remote HUD + LCD, radius, decay and wall occlusion',()=>{
  const f=setup(),{s,l}=f,[a,b]=s.players;
  const q=rack(f,a,1),far=rack(f,b,1);
  const r=l.entry;
  stand(f,a,r.x,r.z+.65,0,-.81);f.action(a.id,'trigger');assert.ok(a.on);
  f.action(a.id,'drop');assert.equal(q.place,'air');assert.equal(q.owner,null);
  stand(f,b,l.rooms[0].x,l.rooms[0].z,0,-.82);f.action(b.id,'trigger');f.action(b.id,'use');
  advance(f,110);
  assert.equal(q.place,'floor');assert.equal(far.place,'floor');assert.ok(q.on&&far.on);
  stand(f,a,far.x,far.z+.8);stand(f,b,q.x,q.z+.78);aim(f,b,q);
  assert.ok(distance(q,a)>4&&distance(q,far)>4);
  const source={x:q.x+.11,z:q.z,print:false,strength:5,end:s.time+.45,fades:s.time+1};
  s.signals.push(source);advance(f);
  assert.equal(q.meter,5);assert.equal(far.meter,1);
  assert.equal(a.meter,1);assert.ok(!a.seen.includes('e')&&b.seen.includes('e'));
  assert.ok(s.done.includes('emf'));
  assert.ok(s.events.some(e=>e.kind==='emf'&&e.x===q.x&&e.z===q.z&&e.detail==='5'));
  const client=JSON.parse(JSON.stringify(s)),partner=client.players[1];
  assert.match(prompt(focus(l,client,partner),client,partner),/5 \/ 5/);
  globalThis.document={createElement:()=>createCanvas(384,220)};
  try{
    unpackKit(readFileSync(new URL('../art/field-kit.bin',import.meta.url)));
    const v={scene:new T.Scene(),fieldKit:[],mat:makeSurface(null),tex:new T.Texture()};
    const meter=(model,item)=>lcd(model,String(item.meter),'EMF');
    drawKit(v,client,partner,1/30,meter);
    const ledCount=()=>v.fieldKit[q.id].model.userData.display.leds.filter(e=>e.material.color.getHex()===e.userData.color).length;
    assert.equal(ledCount(),5);assert.ok(v.fieldKit[q.id].pivot.visible);
    source.strength=3;advance(f);assert.equal(q.meter,3);
    drawKit(v,JSON.parse(JSON.stringify(s)),partner,1/30,meter);assert.equal(ledCount(),3);
    advance(f,16);assert.equal(q.meter,1);assert.equal(far.meter,1);
    drawKit(v,JSON.parse(JSON.stringify(s)),partner,1/30,meter);assert.equal(ledCount(),1);
  }finally{delete globalThis.document}
  // A second source 1.6 m away, on the opposite side of a closed door.
  const gate=l.doors.find(g=>!g.exterior&&!g.arch&&g.alongX);
  Object.assign(q,{x:gate.x,z:gate.z-.8});s.open[gate.id]=false;
  s.signals.push({x:gate.x,z:gate.z+.8,strength:4,end:s.time+2,fades:s.time+2});advance(f);
  assert.equal(q.meter,1);s.open[gate.id]=true;advance(f);assert.equal(q.meter,4);
  stand(f,b,q.x,q.z-.9);aim(f,b,q);f.action(b.id,'use',q.id);
  assert.equal(current(s,b),q);assert.ok(b.on&&b.meter===4);assert.equal(q.owner,b.id);
  assert.equal(a.slots.filter(n=>n!==null).length,0);ledger(s);
});

test('E placement and recovery for every device; aliases, writing, photos and team charges do not duplicate',()=>{
  for(let tool=0;tool<10;tool++){
    const f=setup(tool%3),{s,l}=f,[a,b]=s.players,q=rack(f,a,tool),r=l.entry;
    stand(f,a,r.x,r.z+.6,0,-.86);
    if(tool===4||tool>=8)f.action(a.id,'trigger');
    if(tool===4)assert.equal(a.film,4);
    const charges=structuredClone(s.charges);f.action(a.id,'use');
    assert.equal(q.place,'floor','tool '+tool);assert.equal(q.owner,null);
    assert.equal(a.tool,-1);assert.equal(q.air,undefined);
    assert.ok(q.y>=gearHull[tool].h);
    const alias=({5:'dots',6:'book',7:'ward'})[tool];
    if(alias)assert.equal(s.items[alias].kitId,q.id);
    stand(f,b,q.x,q.z+.87);aim(f,b,q);
    if(tool===6){
      s.items.book.written=true;f.action(b.id,'use',q.id);
      assert.ok(b.seen.includes('w'));assert.ok(s.items.book);
    }
    f.action(b.id,'use',q.id);assert.equal(b.tool,tool);
    if(alias)assert.ok(!s.items[alias]);
    if(tool===4)assert.equal(b.film,4);
    assert.deepEqual(s.charges,charges);assert.equal(q.owner,b.id);
    assert.equal(q.place,'slot');ledger(s);
    if(tool===6){f.action(b.id,'use');assert.ok(s.items.book.written)}
  }
});

test('death, permanent leave and temporary loss of focus never clone or destroy gear',()=>{
  for(const cause of ['death','disconnect']){
    const f=setup(),{s,l}=f,[p]=s.players;
    const q=rack(f,p,1);rack(f,p,4);rack(f,p,5);
    stand(f,p,l.entry.x,l.entry.z);f.action(p.id,'select',0);f.action(p.id,'trigger');
    const items=[...p.slots];p.disconnect=true;f.cancel(p.id);advance(f,2);
    assert.deepEqual(p.slots,items);assert.equal(q.owner,p.id);assert.ok(q.on);
    p.disconnect=false;
    if(cause==='death'){f.contact.start();s.phase='hunt';f.contact.catch(p)}
    else f.disconnect(p.id);
    advance(f,100);assert.ok(p.dead);
    assert.deepEqual(p.slots,[null,null,null]);
    assert.ok(items.every(n=>s.kit[n].place==='floor'&&s.kit[n].lastOwner===p.id));
    assert.ok(q.on);ledger(s);
  }
});

test('both axes, every entrance: hold while moving, release at any angle, respect geometry and locks',()=>{
  let gates=0;
  for(let map=0;map<3;map++){
    const f=setup(map),{s,l}=f,[a,b]=s.players;
    const entry=l.entrance;
    assert.equal(l.doors.at(-1),entry);assert.ok(!l.entry.links.includes(-1));
    for(const g of l.doors.filter(v=>!v.arch)){
      gates++;s.open[g.id]=false;
      const dx=g.alongX?0:1,dz=g.alongX?1:0,dir=g.exterior?1:-1;
      const start={x:g.x+dx*dir*1.34,z:g.z+dz*dir*1.34};
      const finish={x:g.x-dx*dir*1.33,z:g.z-dz*dir*1.33};
      stand(f,a,start.x,start.z);stand(f,b,l.spawn.x,l.spawn.z);
      const target={...doorLeaf(g,0,0,.91),y:1.12};aim(f,a,target);
      assert.equal(focus(l,s,a)?.id,g.id);
      f.action(a.id,'grip');assert.equal(a.handle?.kind,'door','grip '+map+':'+g.id);
      f.setInput(a.id,{z:1,yaw:a.yaw+.04,pitch:a.pitch,pull:.417});
      for(let k=0;k<4;k++)f.walk(a,1/30);
      assert.ok(distance(a,start)>.16);assert.ok(a.handle);f.action(a.id,'cancel');
      assert.equal(a.handle,null);assert.equal(s.open[g.id],.417);
      for(const j of [0,1]){
        const hinge=doorLeaf(g,j,0,0),tip=doorLeaf(g,j,.417),middle=doorLeaf(g,j,.417,.5);
        assert.deepEqual(doorLeaf(g,j,.417,0),hinge);
        assert.ok(Math.abs(distance(hinge,tip)-.892)<1e-8);
        assert.ok(doorHits(g,.417,middle,.035));assert.ok(!l.free(middle,.1,s.open));
        const vx=tip.z-hinge.z,vz=hinge.x-tip.x;
        assert.equal(l.clear({x:middle.x+vx*.22,z:middle.z+vz*.22},
          {x:middle.x-vx*.22,z:middle.z-vz*.22},s.open,s),false);
      }
      const gate={...g,kind:'door'};
      assert.equal(sweep(s,a,gate,0,1),1);
      assert.ok(l.clear(start,finish,s.open,s));
      for(let k=0;k<60;k++)move(l,a,-dx*dir*.036,-dz*dir*.036,s.open,s);
      assert.ok(distance(a,finish)<.42,'walk through '+g.id);
      stand(f,a,start.x,start.z);stand(f,b,g.x,g.z);
      const held=sweep(s,a,gate,0,0);assert.ok(held>0&&held<1);
      assert.ok(!doorHits(g,held,b,.22));stand(f,b,l.spawn.x,l.spawn.z);
      assert.equal(sweep(s,a,gate,0,0),0);
      assert.equal(l.clear(start,finish,s.open,s),false);
      if(g.exterior){
        s.phase='hunt';aim(f,a,target);f.action(a.id,'grip');f.action(a.id,'use');
        assert.equal(a.handle,null);assert.equal(s.open[g.id],false);s.phase='field';
      }
    }
  }
  assert.ok(gates>25);
});

test('G hurl uses the swept collision solver on both sides of a hinged portal',()=>{
  for(const tool of [0,1,2,3,4,5,6,7,8,9])for(const side of [-1,1])for(const gap of [.294,1.4]){
    const f=setup(),{l,s}=f,[p]=s.players;
    const q=rack(f,p,tool),g=l.entrance;
    stand(f,p,g.x,g.z+side*gap,side===1?0:Math.PI,.15);f.action(p.id,'drop');
    assert.equal(q.place,'air');assert.equal(q.owner,null);
    for(let i=0;i<96;i++){
      advance(f);
      assert.ok((q.z-g.z)*side>.05);
      assert.ok(!doorHits(g,false,q,q.bound-.001));
      assert.ok([q.x,q.y,q.z,q.turn,q.heading].every(Number.isFinite));
    }
    assert.equal(q.place,'floor','settled tool '+tool);assert.equal(f.flight.size,0);
    assert.ok(!q.deployed);ledger(s);
  }
});
