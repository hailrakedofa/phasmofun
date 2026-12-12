import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createCanvas} from '@napi-rs/canvas';
import {Field} from '../game/field.js';
import {cargo,hull,take,release,walkClear} from '../game/house.js';
import {leaf,sweep,segmentDistSq,maxArc,extension,inside} from '../game/hinges.js';
import {distance} from '../game/rules.js';
import {focus,move} from '../game/map.js';
import {validPacket} from '../game/protocol.js';
import {held,partner} from '../ui/actors.js';
import {buildHouse,animateHouse,handObjects,types} from '../ui/house.js';
import {gearBank,unpackKit,motion,movePart} from '../ui/kit.js';
import {dressPartner,heldIndex} from '../ui/view.js';
import {makeSurface} from '../ui/surface.js';
import {mapSvg} from '../ui/plan.js';

const team=[{id:'A',name:'А'},{id:'B',name:'Б'}];
const step=(f,n,hz=60)=>{for(let k=0;k<n;k++)f.step(1/hz)};
const near=(actual,expected,eps=1e-6)=>assert.ok(Math.abs(actual-expected)<eps,actual+' / '+expected);
const aim=(p,f,dx=0)=>Object.assign(p,{yaw:Math.atan2(f.x+dx-p.x,p.z-f.z),
  pitch:Math.atan2(f.y-1.616,Math.hypot(f.x+dx-p.x,f.z-p.z))});
const input=(f,p,pull)=>f.setInput(p.id,{yaw:p.yaw,pitch:p.pitch,pull});

test('PFK1: Blender catalogue, all twenty models x two LODs decode; every mover has finite indexed data',()=>{
  const raw=readFileSync(new URL('../art/field-kit.bin',import.meta.url));
  const [hi,lo]=unpackKit(raw);
  assert.equal(hi.length,20);assert.equal(lo.length,20);
  assert.throws(()=>unpackKit(raw.subarray(0,-1)));
  assert.equal(gearBank.models[0],hi,'malformed replacement cannot drop valid geometry');
  let budget=0;
  for(let j=0;j<hi.length;j++){
    const count=a=>a[j].reduce((n,g)=>n+g.index.count/3,0);
    assert.ok(count(hi)>1100&&count(hi)<10000);
    assert.ok(count(lo)<count(hi)*.51);
    budget+=count(hi);
    for(const a of [hi,lo])for(const g of a[j]){
      assert.ok(g.userData.catalog);assert.ok(g.boundingSphere.radius<.5);
      for(const attr of Object.values(g.attributes))assert.equal(attr.array.every(Number.isFinite),true);
      assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
      assert.equal(g.attributes.tone.normalized,true);
    }
  }
  console.log('Close LOD triangles across catalogue:',budget,'bytes:',raw.length);
});

test('ten tools + four carryables share grip identity in first and third person; only selected mesh is visible',()=>{
  globalThis.document={createElement:()=>createCanvas(384,220)};
  const mat=makeSurface(null),rig=partner(mat),f=new Field({team,seed:171}),s=f.s,p=s.players[0];
  const hands=[...Array.from({length:10},(_,i)=>held(i,mat)),...handObjects(mat)];
  assert.equal(hands.length,14);
  for(let i=0;i<14;i++){
    if(i<10)f.action('A','select',i);
    else take(f,p,s.loose.find(q=>q.type===types[i-10]));
    assert.equal(heldIndex(s,p),i);
    const model=dressPartner(rig,mat,s,p),kit=hands[i].userData.kit;
    assert.equal(kit.userData.kind,i);
    assert.equal(kit.children[0].geometry,model.userData.kit.children[0].geometry);
    assert.equal(rig.userData.grip.children.filter(c=>c.visible).length,1);
    const low=dressPartner(rig,mat,s,p,true);
    assert.equal(low.userData.kit.children[0].geometry,gearBank.models[1][i][0]);
    assert.equal(kit.children[0].geometry,gearBank.models[0][i][0]);
    if(i<10){
      step(f,22);f.action('A','trigger');
      const pose=motion(p,s.time+.14);
      assert.equal(p.pose.k,'use');assert.ok(pose.use>.25);
      movePart(hands[i],pose,p,s.time+.14);
      assert.ok(kit.userData.moving);
      assert.ok(kit.userData.moving.visible&&[...kit.userData.moving.position.toArray(),
        ...kit.userData.moving.rotation.toArray().slice(0,3)].some(n=>Math.abs(n)>.0001)||i===8);
      assert.ok(Math.abs(motion(p,s.time+.15,true).pitch)<Math.abs(motion(p,s.time+.15).pitch));
    }else{
      f.action('A','wind');step(f,35);
      assert.ok(motion(p,s.time).advance>.08);f.action('A','toss');
      assert.ok(motion(p,s.time+.1).empty);assert.ok(!motion(p,s.time+.35).empty);
      assert.equal(p.carry,null);step(f,135);
    }
  }
  assert.equal(rig.userData.cache.size,14);
  delete globalThis.document;
});

test('independent analog leaves, real obstruction and sightlines, walk in and close behind on every map',()=>{
  let count=0;
  for(let map=0;map<3;map++){
    const f=new Field({team,map,seed:12}),{s,l}=f,[p,b]=s.players;
    const house=buildHouse(l,new T.Scene(),makeSurface(null));
    const v={l,house,settings:{soft:true}};
    for(const a of l.house.closets){
      Object.assign(p,{x:a.x,z:a.z+1.25});aim(p,a,-.22);
      input(f,p);f.action(p.id,'grip');assert.equal(p.handle.part,0);
      input(f,p,.3941);f.action(p.id,'cancel');
      near(s.angles[a.id][0],.3941);near(s.angles[a.id][1],0);
      const physical=leaf(a,0,.3941,.68);
      assert.ok(!walkClear(l,s,physical,.1));
      animateHouse(v,s,p,.033);
      const mesh=house.fixtures[a.id].children[0];
      near(-mesh.rotation.y,.3941*maxArc);
      const end=mesh.localToWorld(new T.Vector3(a.w*.476,0,0)),tip=leaf(a,0,.3941);
      near(end.x,tip.x);near(end.z,tip.z);
      const nearDoor={x:a.x,z:a.z-.44};
      assert.ok(!l.clear(nearDoor,{x:a.x+.61,z:a.z+.71},s.open,s));
      assert.match(mapSvg(l,s,p),/#376156/);
      f.action('A','use');assert.deepEqual(s.angles[a.id],[0,0]);
      for(let k=0;k<70;k++)move(l,p,0,-.034,s.open,s);
      assert.ok(p.z>a.z+.23,'closed door blocks walk');
      p.z=a.z+1.25;
      f.action('A','use');assert.deepEqual(s.angles[a.id],[1,1]);
      assert.ok(l.clear(p,nearDoor,s.open,s));
      f.setInput('A',{z:1,yaw:0});step(f,65);
      assert.ok(inside(a,p));assert.equal(p.hidden,null);
      f.setInput('A',{yaw:Math.PI});f.action('A','use');
      assert.equal(p.hidden,a.room);assert.ok(!l.clear(p,{x:a.x,z:a.z+1},s.open,s));
      Object.assign(b,{x:a.x,z:a.z+1.23});aim(b,a,.14);input(f,b);
      f.action('B','use');assert.deepEqual(s.angles[a.id],[0,0]);
      f.action('B','grip');input(f,b,.8);f.cancel('B');
      assert.ok(s.angles[a.id].every(x=>x<=.03),'cannot reveal hidden colleague');
      f.action('A','use');assert.equal(p.hidden,null);
      f.setInput('A',{yaw:Math.PI,z:1});step(f,62);
      assert.equal(p.inside,null);assert.ok(p.z>a.z+.8);
      count++;
    }
  }
  assert.equal(count,17);
});

test('no leaf sweep through players, no competing grips, no drag past reach; rail and drawer follow server geometry',()=>{
  const f=new Field({team,map:0,seed:302}),{s,l}=f,[p,b]=s.players;
  const closet=l.house.closets[0],j=0;
  Object.assign(p,{x:closet.x,z:closet.z+1.3});aim(p,closet,-.19);
  Object.assign(b,leaf(closet,j,.5,.93));input(f,p);
  f.action('A','grip');input(f,p,1);
  assert.ok(p.handle.blocked&&p.handle.value>0&&p.handle.value<.5);
  const start=leaf(closet,j,0,0),end=leaf(closet,j,p.handle.value);
  assert.ok(segmentDistSq(b,start,end)>.258**2);
  Object.assign(b,{x:p.x,z:p.z+.2});aim(b,closet,-.39);input(f,b);
  f.action('B','grip');assert.equal(b.handle,null);
  f.cancel('A');f.action('B','grip');assert.ok(b.handle);
  b.z+=1;input(f,b,.9);assert.equal(b.handle,null);
  const drawer=l.house.fixtures.find(a=>a.room===7&&a.kind==='drawer');
  Object.assign(p,{x:drawer.x,z:drawer.z+1.1});aim(p,drawer);input(f,p);
  assert.equal(focus(l,s,p).kind,'drawer');f.action('A','grip');input(f,p,.61);f.action('A','cancel');
  near(s.angles[drawer.id][0],.61);
  assert.ok(!walkClear(l,s,{x:p.x,z:drawer.z+extension*.61},.1));
  const d=l.doors.find(g=>!g.arch&&!g.alongX),g={...d,kind:'door'};
  s.open[g.id]=true;
  Object.assign(p,{x:g.x,z:g.z-.21});
  const q=sweep(s,b,g,0,0);assert.ok(q>0&&q<1);
  assert.ok(l.free(p,.219,s.open));assert.ok(!l.free({x:g.x,z:g.z+.65},.18,s.open));
  p.x-=1;assert.equal(sweep(s,b,g,0,0),0);
});

test('mass, charge and angular inertia affect the flight; no clipping or drift after landing',()=>{
  const far={};
  for(const type of Object.keys(cargo)){
    let last=0;
    for(const charge of [0,.48,1]){
      const f=new Field({seed:10}),s=f.s,p=s.players[0],q=s.loose.find(a=>a.type===type);
      take(f,p,q);f.action(p.id,'wind');step(f,Math.round(52*charge));
      f.action(p.id,'toss');assert.ok(q.air&&f.flight.get(q.id).spin>0);
      let impacts=0;
      for(let j=0;j<120;j++){
        f.step(1/30);
        assert.ok(q.y>=hull(type,q.turn).h&&Number.isFinite(q.heading));
        assert.ok(!f.l.walls.some(w=>q.x>w.x0&&q.x<w.x1&&q.z>w.z0&&q.z<w.z1));
        if(s.events.some(e=>e.kind==='impact'))impacts++;
      }
      assert.ok(impacts&&q.air===undefined);assert.equal(f.flight.size,0);
      const d=distance(p,q);assert.ok(d>last+.7);last=d;
      const pose=structuredClone(q);step(f,80);assert.deepEqual(q,pose);
    }
    far[type]=last;
  }
  assert.ok(far.thermos<far.tin&&far.flask>far.thermos);
});

test('swept hurls cannot pass through a moving leaf; airborne cargo is not recatchable, cancellation is safe',()=>{
  const f=new Field({seed:153}),{s,l}=f,p=s.players[0],q=s.loose.find(a=>a.type==='thermos');
  const a=l.house.closets[0];Object.assign(p,{x:a.x-.36,z:a.z+1.21});
  take(f,p,q);f.action(p.id,'wind');step(f,6);
  f.action(p.id,'cancel');f.action(p.id,'toss');assert.equal(q.owner,p.id);assert.equal(p.wind,null);
  sweep(s,p,a,0,.26);release(f,p,true,1);step(f,1);take(f,p,q);assert.equal(p.carry,null);
  for(let j=0;j<32;j++){f.step(.05);assert.ok(q.z>a.z,'never behind the leaf')}
  assert.ok(s.events.some(e=>e.kind==='impact'&&e.detail==='metal'));
  for(const pull of [NaN,Infinity,1.001,'1',null])assert.ok(!validPacket({kind:'input',yaw:0,x:0,z:0,pull}));
  assert.ok(validPacket({kind:'input',yaw:.2,x:0,z:0,pull:-.473}));
  for(const act of ['grip','cancel','wind','toss']){
    assert.ok(validPacket({kind:'action',act}));
    assert.ok(!validPacket({kind:'action',act,value:{id:1}}));
  }
});
