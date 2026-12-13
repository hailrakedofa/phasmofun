import test from 'node:test';
import assert from 'node:assert/strict';
import {Field} from '../game/field.js';
import {distance,pace,archive,randFrom} from '../game/rules.js';
import {cadence,Veil,appearance,ripple} from '../game/veil.js';
import {soundPath,surface,footGain,stepInterval,stride,withinEar,footRadius} from '../game/acoustics.js';
import {shelter} from '../game/hinges.js';
import {validPacket} from '../game/protocol.js';
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
const team=[{id:'a',name:'Наблюдатель'},{id:'b',name:'Напарник'}];
const put=(p,x,z,yaw=0)=>Object.assign(p,{x,z,yaw});
function setup(type=0,mode=0,duo=false,map=0){
  const f=new Field({type,home:0,seed:713,mode,team:duo?team:team.slice(0,1),map});
  const {s,g,l,contact:c}=f,[a,b]=s.players;
  put(g,6.4,12.8,Math.PI);g.nextHunt=0;g.nextRoam=g.nextAction=g.nextEvent=1e4;
  if(a)put(a,6.4,14.65);
  return {f,s,g,c,l,a,b};
}
function advance(f,seconds){for(let i=0;i<Math.round(seconds*60);i++)f.step(1/60)}
function active(o){
  assert.equal(o.f.beginHunt(),true);o.s.phaseUntil=o.s.time+.001;o.f.step(1/60);
}
test('irregular server rhythm: four families, deterministic over 120 starts, no frame clock dependency',()=>{
  for(const id of [7,2,11,22]){
    const a=new Veil(id,2,1,randFrom(992)),b=new Veil(id,2,1,randFrom(992));
    const pulses=new Set();let sum=0,last=2;
    for(let i=0;i<120;i++){
      const at=a.next;
      assert.ok(a.tick(at));assert.ok(b.tick(at));
      assert.equal(a.next,b.next);assert.equal(a.fade,b.fade);
      sum+=a.next-last;pulses.add((a.next-last).toFixed(3));last=a.next;
    }
    near(sum/120,cadence(id).period);assert.ok(pulses.size>40);
    const a30=new Veil(id,0,1,randFrom(3)),a60=new Veil(id,0,1,randFrom(3));
    let count=0;
    for(let i=0;i<3600;i++){
      const lit=a60.tick(i/60);if(lit)count++;
      if(i%2===0)assert.equal(lit,a30.tick(i/60));
    }
    const fraction=count/3600;
    if(id===11)assert.ok(fraction>.67);
    if(id===2)assert.ok(fraction<.16);
    if(id===22)assert.ok(fraction>.5&&fraction<.62);
    if(id===7)assert.ok(fraction>.25&&fraction<.39);
  }
  const veil=new Veil(19,0,1,randFrom(77)),shifts=[];
  for(let i=1;i<=120;i++){veil.tick(veil.next);if(veil.shape!==1)shifts.push(i)}
  assert.deepEqual(shifts,[12,27,39,54,62,80,105,120]);
  for(const id of [8,11]){
    const r=randFrom(238),total=Array.from({length:3000},()=>appearance(id,r));
    near(total.filter(k=>k===(id===8?1:0)).length/3000,2/3,.04);
  }
});
test('field clock: still grace, no impact, no early footfalls; equipment and lamps share local range',()=>{
  const o=setup(18),{f,s,g,a}=o;
  assert.ok(f.beginHunt());advance(f,5.94);
  assert.equal(s.phase,'grace');assert.equal(a.dead,false);assert.equal(s.figure,null);near(g.z,12.8);
  assert.ok(!s.events.some(e=>e.kind==='foot'));
  assert.equal(ripple(s.presence,a,5.91,true),1);assert.ok(ripple(s.presence,a,5.91,false)<1);
  assert.equal(ripple(s.presence,{x:23,z:12.8},5.91,false),1);
  f.action(a.id,'exit');assert.equal(a.left,false);
  advance(f,.15);assert.equal(s.phase,'hunt');assert.ok(s.events.some(e=>e.kind==='foot'));
  assert.equal(g.v,2.5);
  f.endHunt();assert.equal(s.figure,null);assert.equal(s.presence,null);
  assert.equal(f.beginHunt(),false);
});
test('eight manifestations are nonlethal, interruptible, mutually exclusive and expire',()=>{
  for(const kind of ['still','cross','approach','choir','surge','air','knuckle','drift']){
    const {f,s,g,a,c}=setup(0);
    assert.ok(c.startEvent(kind));
    assert.equal(c.startEvent('choir'),false);assert.equal(f.beginHunt(),false);
    advance(f,.14);assert.equal(s.presence.mode,kind);
    assert.equal(!!s.figure,['still','cross','choir','approach'].includes(kind));
    if(kind==='approach'||kind==='air')advance(f,1.3);
    else advance(f,8);
    assert.equal(a.dead,false);assert.equal(c.event,null);assert.equal(s.presence,null);assert.equal(s.hunts,0);
    if(kind==='approach'||kind==='air'){
      assert.ok(s.events.some(e=>e.kind==='exhale'));
      assert.equal(s.events.filter(e=>e.kind==='exhale').length,1);near(a.calm,90,.2);
    }
    assert.ok(Number.isFinite(g.x));
  }
  const {f,c,s,a}=setup(2);c.startEvent('still');advance(f,.06);
  f.action(a.id,'select',4);f.action(a.id,'trigger');
  assert.equal(s.figure,null);assert.equal(c.event,null);assert.ok(s.done.includes('image'));
  const oni=setup(11);oni.c.startEvent('air');assert.notEqual(oni.c.event.k,'air');
});
test('a blocked origin cannot consume a ward; a calm visit cannot become a hunt on contact',()=>{
  const {f,g,s,c}=setup();put(g,-100,-100);
  s.items.ward={x:-100,z:-100};assert.equal(f.beginHunt(),false);assert.equal(s.charges.ward,2);
  put(g,6.4,14.03);assert.ok(c.startEvent('approach'));advance(f,.29);
  assert.equal(c.event,null);assert.equal(f.beginHunt(),false);
  advance(f,2.6);assert.ok(f.beginHunt());
});
test('strict inner radius, continuous middle band, reset on occlusion, smoke or separation',()=>{
  const o=setup(),{f,s,g,a,c}=o;
  s.phase='hunt';s.time=25;
  put(g,0,0);put(a,1.1,0);assert.equal(c.touch(a),false);
  s.time=26;assert.equal(c.touch(a),false);s.time+=.002;assert.equal(c.touch(a),true);
  a.x=1.5;assert.equal(c.touch(a),false);a.x=1.3;assert.equal(c.touch(a),false);
  s.time+=.98;c.smear(5);s.time+=2;assert.equal(c.touch(a),false);
  s.time+=3.1;assert.equal(c.touch(a),false);a.x=1.099;assert.equal(c.touch(a),true);
  s.phase='grace';assert.equal(c.touch(a),false);s.phase='field';assert.equal(c.touch(a),false);
});
test('walls, door edges and cabinet slits are physical; no hits through a rail or a closed leaf',()=>{
  const {s,g,a,c,l}=setup();
  s.phase='hunt';s.time=20;
  put(g,3,1.87);put(a,3.4,1.87);assert.equal(c.touch(a),false);
  const rail=l.doors[10];
  put(g,rail.x-.36,rail.z+.32);put(a,rail.x+.36,rail.z+.32);
  s.open[10]=.21;assert.equal(c.touch(a),false);s.open[10]=.96;assert.equal(c.touch(a),true);
  const h=l.house.closets[0];put(a,h.x,h.z-.29);put(g,h.x,h.z+.34);
  assert.equal(c.touch(a),false);s.angles[h.id]=[1,1];assert.equal(c.touch(a),true);
  s.angles[h.id]=[.086,.086];put(g,h.x+.53,h.z+.19);
  assert.equal(c.touch(a),false);
});
test('active equipment causes a physical inspection; an investigator alone in a quiet closet survives',()=>{
  for(const on of [true,false]){
    const {s,f,g,a,l}=setup();const h=l.house.closets[0];
    put(a,h.x,h.z-.37);put(g,h.x,h.z+2.2);shelter(f,a);a.on=a.light=on;
    assert.ok(f.beginHunt());advance(f,6.7);assert.ok(!a.dead);assert.equal(a.hidden,0);
    if(on){
      advance(f,3);
      assert.ok(s.angles[h.id].some(n=>n>.1));assert.equal(a.dead,true);
      assert.ok(s.events.some(e=>e.kind==='scratch'));assert.ok(s.events.some(e=>e.kind==='hinge'));
    }else{
      advance(f,19.2);assert.ok(!a.dead);assert.equal(a.hidden,0);
    }
  }
});
test('sound has a path bound; the extended listener and voice-sensitive type use different gates',()=>{
  const {l,s,g,a}=setup();put(g,0,0);put(a,5.1,0);
  assert.equal(withinEar(l,s,g,a,5),false);
  for(const [crouch,run,regular,distant] of [[true,false,2.5,10],[false,false,5,15],[false,true,7.5,30]]){
    Object.assign(a,{crouch,run});assert.equal(footRadius(a,0),regular);assert.equal(footRadius(a,28),distant);
  }
  const h=setup(12);put(h.a,6.4,15.12);
  assert.equal(h.c.listen([h.a]),null);put(h.a,6.4,14.62);assert.equal(h.c.listen([h.a]),h.a);
  h.f.action(h.a.id,'call');assert.equal(h.f.pressure().threshold,80);
  const f=setup(28);put(f.a,6.4,6.3);f.a.moving=true;f.a.on=f.a.light=false;
  assert.equal(f.c.listen([f.a]),f.a);
  const blocked=setup();put(blocked.g,3.0,2.64);put(blocked.a,3.4,2.64);
  assert.ok(!withinEar(blocked.l,blocked.s,blocked.g,blocked.a,2.5));
});
test('target behind a corner leaves a frozen waypoint, then a check and a search; no remote steering',()=>{
  const o=setup(7),{s,f,g,c,a}=o;
  put(a,6.4,9);g.yaw=0;active(o);assert.equal(c.mode,'pursue');near(g.v,3);
  put(a,1.61,8.83);a.light=a.on=false;advance(f,.3);assert.equal(c.mode,'memory');
  assert.equal(g.chase.x,6.4);assert.equal(g.chase.z,9);near(g.v,3);
  advance(f,1.21);assert.equal(c.mode,'check');assert.ok(g.v<3);
  advance(f,1.14);assert.equal(c.mode,'search');
  f.action(a.id,'select',8);s.smoke={x:g.x,z:g.z,until:s.time+6};f.sage();
  assert.equal(g.chase,null);assert.equal(c.mode,'lost');
});
test('cooperative contact is single-shot, target-limited, eligible for observation, and ends with the team',()=>{
  const o=setup(4,0,true),{s,f,g,c,a,b}=o;
  g.prey=b.id;put(a,g.x,g.z+.36);put(b,g.x,g.z+.62);active(o);
  assert.equal(a.dead,false);assert.ok(b.dead&&b.loss);assert.equal(s.phase,'field');
  assert.equal(s.events.filter(e=>e.kind==='caught').length,1);assert.equal(s.reports,null);
  f.action(b.id,'guess',2);assert.equal(b.choice,null);
  advance(f,3);assert.equal(s.events.filter(e=>e.kind==='caught').length,1);
  put(a,f.l.exit.x,f.l.exit.z-.62);f.action(a.id,'exit');assert.equal(s.phase,'end');
  assert.equal(s.reports.b.total,0);assert.ok(s.reports.a);
  assert.equal(s.players.length,2);
  const hard=setup(0,2,true);put(hard.a,6.4,13.41);put(hard.b,6.4,13.56);
  active(hard);assert.ok(hard.a.dead&&!hard.b.dead);assert.equal(hard.s.phase,'hunt');
  assert.ok(hard.s.phaseUntil>35);advance(hard.f,1.38);assert.equal(hard.b.dead,false);
  advance(hard.f,.61);assert.equal(hard.b.dead,true);assert.equal(hard.s.phase,'end');
});
test('surface selection, quiet radius, cadence by gait, stereo direction and occlusion',()=>{
  const {l,g,a,s}=setup(15);
  assert.equal(surface(l,{x:6.4,z:6.4}),'rug');assert.equal(surface(l,{x:6.4,z:12.8}),'wood');
  assert.equal(surface(l,{x:12.8,z:6.4}),'tile');assert.ok(footGain('rug','foot','fast')<footGain('wood','foot','fast'));
  near(stride(a),.55);a.run=true;near(stride(a),.4);
  for(const speed of [.4,1.7,2.5,3]){
    const r=randFrom(86);let avg=0;
    for(let i=0;i<1000;i++){const n=stepInterval(speed,r);assert.ok(n>=1/speed-.1&&n<=1/speed-.05);avg+=n}
    near(avg/1000,1/speed-.075,.001);
  }
  put(g,8,12.8);put(a,10.32,12.8);
  const open=soundPath(l,s,g,a,0);assert.ok(open.pan>.7);
  assert.ok(soundPath(l,s,g,a,Math.PI).pan<-.7);
  s.open[10]=false;const blocked=soundPath(l,s,g,a,0);
  assert.ok(blocked.gain<open.gain*.58&&blocked.cut<open.cut*.36);
  assert.equal(soundPath(l,s,g,{x:21,z:12.8},0,12).gain,0);
  const quiet=setup(15);quiet.f.beginHunt();advance(quiet.f,6.12);
  assert.equal(quiet.s.events.find(e=>e.kind==='foot').range,12);
});
test('all identities: protected state, correct phase boundaries, no repeat contact, no identity before the report',()=>{
  for(const t of archive){
    const o=setup(t.id,1),{s,f,g,a}=o;
    put(a,6.4,7.22);a.calm=20;
    if(t.id===8)put(a,6.4,6.4);
    if(t.id===20){g.nextCopy=0;g.copy=2}
    assert.equal(f.beginHunt(),true);
    for(let n=0;n<260&&s.phase!=='end';n++){
      f.step(1/30);if(s.phase==='end')break;
      assert.equal(s.reports,null);
      assert.equal(Object.hasOwn(s,'type'),false);
      assert.equal(Object.hasOwn(s,'home'),false);
      assert.equal(Object.hasOwn(s,'chase'),false);
      if(t.id===20)assert.equal(g.copy,2);
      if(s.phase==='grace')assert.equal(s.figure,null);
      if(s.figure)assert.equal(s.figure.visible,f.contact.veil.open);
    }
    assert.ok(s.events.filter(e=>e.kind==='caught').length<=1);
    assert.equal(validPacket({kind:'action',act:'forceHunt'}),false);
  }
  near(pace(21,{calm:50}),1.5);near(pace(21,{calm:0}),2.25);
  near(pace(17,{second:true}),1.87);near(pace(17),1.53);
});

test('paired activity has an eligible secondary origin; a ward covers the chosen point, not the other room',()=>{
  const {f,s,g,c,l}=setup(17);
  c.echo={x:0,z:0,until:30};c.rand=()=>.11;
  s.items.ward={x:0,z:0};
  assert.equal(f.beginHunt(),false);assert.equal(s.charges.ward,1);
  near(g.x,6.4);near(g.z,12.8);
  s.items.ward=null;s.time=26;
  assert.ok(f.beginHunt());assert.equal(l.roomAt(g),0);assert.equal(c.second,true);
  assert.equal(f.home,0);
});
test('hearing a fall is not seeing a person; a wall and a closed cupboard stay physical',()=>{
  const o=setup(12),{s,f,g,c,l,a}=o;
  active(o);c.erase();
  put(g,3,2.64);put(a,3.4,2.64);
  c.distraction(a,6);assert.equal(g.noise,null);
  put(g,0,0);put(a,1,0);c.distraction(a,6);
  assert.ok(g.noise);assert.equal(g.chase,null);
  c.smear(5);assert.equal(g.noise,null);
  c.distraction(a,6);assert.equal(g.noise,null);
  const h=l.house.closets[0];put(a,h.x,h.z-.33);put(g,h.x,h.z+.42);
  s.angles[h.id]=[1,1];shelter(f,a);assert.equal(a.hidden,null);
  c.near.set(a.id,s.time-4);s.angles[h.id]=[0,0];shelter(f,a);
  assert.ok(!c.touch(a));assert.equal(c.near.has(a.id),false);
});
test('changing activity never rewrites facts; short-roam profiles decline distant visits',()=>{
  const {f,g,c}=setup(20);
  const facts=f.traces.join(''),seen=new Set();
  for(let k=0;k<400;k++){
    const old=g.copy;f.mimic();
    assert.notEqual(g.copy,old);assert.notEqual(g.copy,20);
    seen.add(g.copy);assert.equal(f.traces.join(''),facts);
  }
  assert.equal(seen.size,29);
  for(const id of [8,14]){
    const o=setup(id);put(o.g,0,0);o.c.startEvent();assert.ok(!o.c.visit);
  }
  assert.equal(c.event,null);
});
test('only an eligible trace leaves a finite UV trail after salt; a moving ghost cannot retrigger a crushed pile',()=>{
  for(const type of [2,1,7]){
    const {f,s,g,c}=setup(type);
    s.items.salt.push({x:g.x,z:g.z,crushed:false});
    f.setOptics();assert.equal(s.items.salt[0].crushed,type!==1);
    c.startEvent('cross');advance(f,.17);
    assert.equal(s.tracks.length>0,type===2);
    assert.equal(s.events.filter(e=>e.kind==='salt').length,type===1?0:1);
    c.finishEvent();s.time=20;f.step(1/30);assert.equal(s.tracks.length,0);
  }
});
