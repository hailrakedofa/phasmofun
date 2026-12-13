import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {mapSvg} from '../ui/plan.js';
import {Field} from '../game/field.js';
import {focus,route} from '../game/map.js';
import {distance} from '../game/rules.js';
import {doorHits,doorCuts} from '../game/hinges.js';
import {emitStep,surface,soundPath} from '../game/acoustics.js';
import {AudioDesk} from '../ui/audio.js';

const team=[{id:'alpha',name:'Вереск'},{id:'bravo',name:'Лес'}];
function simulation(options={}){
  const f=new Field({arrival:true,seed:707,...options});
  const {l,s}=f,[a,b]=s.players;
  function tick(n=1){
    for(let i=0;i<n;i++)f.step(1/30);
  }
  // All coordinates of the walking scenarios below are goals, not writes.
  function walk(p,x,z){
    for(let k=0;k<565;k++){
      const gap=Math.hypot(x-p.x,z-p.z);
      if(gap<.069){f.setInput(p.id,{});tick();return}
      f.setInput(p.id,{z:Math.min(1,gap*4),yaw:Math.atan2(x-p.x,p.z-z)});tick();
    }
    assert.fail('Route blocked '+p.x+','+p.z+' to '+x+','+z);
  }
  function aim(p,q,y=q.y??1.15){
    f.setInput(p.id,{yaw:Math.atan2(q.x-p.x,p.z-q.z),pitch:Math.atan2(y-1.616,distance(p,q))});tick();
    return focus(l,s,p);
  }
  function acquire(p,tool){
    const rack=l.arrival.racks[tool];
    walk(p,l.entry.x,rack.z);
    const hit=aim(p,rack);
    assert.equal(hit?.kind,'kit');assert.equal(hit.tool,tool);
    f.action(p.id,'use',hit.id);
    assert.equal(p.tool,tool);return s.kit[hit.id];
  }
  function enter(p){
    const g=l.entrance;
    walk(p,g.x,g.z+1.58);
    assert.equal(aim(p,g)?.kind,'door');f.action(p.id,'use');assert.equal(+s.open[g.id],1);
    walk(p,g.x,g.z-1.55);
    assert.equal(l.roomAt(p),l.entry.id);assert.ok(s.entryAt>0);
  }
  return {f,l,s,a,b,tick,walk,aim,acquire,enter};
}

test('browser QA fails closed before Playwright, profile or server creation on a desktop',()=>{
  const tests=new URL('./',import.meta.url);
  const scripts=readdirSync(tests).filter(s=>/^chrome-.*\.py$/.test(s));
  assert.ok(scripts.length>=6);
  for(const name of scripts){
    const body=readFileSync(new URL(name,tests),'utf8');
    const guard=body.indexOf("sys.platform != 'linux'");
    const stop=body.indexOf("raise SystemExit(",guard);
    assert.ok(guard>0&&stop>guard);
    const checks=body.slice(guard,stop);
    for(const tag of ['PF_ISOLATED_QA','DISPLAY','WAYLAND_DISPLAY','WSL_INTEROP'])assert.ok(checks.includes(tag));
    assert.ok(stop<body.indexOf('from playwright.'));
    assert.ok(!body.slice(0,stop).includes('subprocess.'));
    assert.ok(!body.includes('ProgramFiles'));
  }
});

test('zoom follows the operator in the van on every site; selecting a room can still recenter inside',()=>{
  for(let map=0;map<3;map++){
    const {l,s,a}=simulation({map});
    const box=(room=null)=>mapSvg(l,s,a,{zoom:2.5,room}).match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    const [x,y,w,h]=box(),px=a.x*24+76.8,pz=a.z*24+76.8;
    assert.ok(px>x&&px<x+w&&pz>y&&pz<y+h);
    assert.ok(box(0)[1]<y);
  }
});

test('3 sites: the grace clock, sanity and threats begin inside, not on a shelf or in the yard',()=>{
  for(let map=0;map<3;map++){
    const {f,l,s,a,b,tick,walk,enter}=simulation({map,team,mode:2});
    const initial=f.df.calm;
    tick(31*30);
    assert.equal(s.entryAt,null);assert.equal(a.calm,initial);
    assert.equal(surface(l,b),'vinyl');assert.equal(a.tool,-1);
    walk(a,l.entry.x,l.entrance.z+2.5);tick(121*30);
    assert.equal(l.arrival.zone(a),'yard');assert.equal(surface(l,a),'concrete');
    assert.equal(s.entryAt,null);assert.equal(s.hunts,0);
    assert.equal(a.calm,initial);assert.equal(b.calm,initial);assert.equal(s.presence,null);
    assert.equal(f.beginHunt(),false);
    enter(a);
    const at=s.entryAt;
    assert.ok(at>150);assert.equal(f.g.nextHunt,at+f.df.setup);
    assert.equal(f.exposed.length,1);assert.ok(a.calm<initial);assert.equal(b.calm,initial);
    walk(a,l.entry.x,l.entrance.z+2.4);
    const after=a.calm;tick(31*30);
    assert.equal(s.entryAt,at);assert.equal(a.calm,after);assert.equal(s.hunts,0);
    assert.equal(f.exposed.length,0);
  }
});

test('real thermal unit: van, stow, cold street, E placement, handover and entry without stale digits or false proof',()=>{
  for(let map=0;map<3;map++){
    const {f,l,s,a,b,tick,walk,aim,acquire,enter}=simulation({map,team});
    const q=acquire(a,0);f.action(a.id,'trigger');
    const values=new Set();
    for(let k=0;k<190;k++){tick();assert.equal(a.sample,q.sample);if(q.temp!==null)values.add(q.temp)}
    assert.ok(values.size>=3);assert.ok(a.temp>15);assert.equal(a.measured,-2);
    f.action(a.id,'select',2);assert.equal(a.tool,-1);assert.equal(q.temp,null);assert.ok(q.on);
    walk(a,l.entry.x,l.entrance.z+5.1);f.action(a.id,'select',0);
    tick(42);assert.equal(a.temp,null);tick(5);assert.equal(a.measured,-1);
    assert.ok(a.temp<11&&a.temp>0);
    f.setInput(a.id,{yaw:0,pitch:-.94});f.action(a.id,'use');tick();
    assert.equal(q.place,'floor');assert.equal(a.tool,-1);
    const previous=q.sample;tick(35);assert.ok(q.sample>previous);
    walk(b,q.x,q.z+1.06);
    assert.equal(aim(b,q)?.id,q.id);
    f.action(b.id,'use',q.id);assert.equal(q.owner,b.id);assert.equal(b.on,true);
    enter(b);tick(60);
    assert.equal(q.measured,l.entry.id);assert.ok(q.temp>10);assert.equal(q.temp,b.temp);
    assert.deepEqual(s.marks,[]);
    f.action(b.id,'off');tick(80);assert.equal(q.temp,null);assert.equal(q.on,false);
    assert.ok(!f.probes.has(q));
  }
});

test('normal production route from empty van through a natural hunt to loss, including foot plants and no early damage',()=>{
  for(const party of [undefined,team]){
    const {f,l,s,a,b,tick,walk,acquire,enter}=simulation({team:party,seed:39977});
    const q=acquire(a,0);f.action(a.id,'trigger');enter(a);
    walk(a,l.entry.x,l.entry.z-6.3);
    const g=l.entrance;
    let lock=0,hunt=0,feet=0,last=0,lit=0,dark=0;
    while(s.time<600&&!a.dead){
      tick();
      if(s.phase==='grace'){
        if(!lock)lock=s.time;
        assert.ok(!a.dead);assert.equal(s.figure,null);
      }
      if(s.phase==='hunt'){
        if(!hunt)hunt=s.time;
        assert.ok(!s.open[g.id]);
        const body=s.figure;
        assert.ok(Number.isFinite(body.plant)&&Math.abs(body.plant)<=1);
        if(body.visible){lit++;assert.ok(body.rim>=.52&&body.rim<=1)}
        else{dark++;assert.equal(body.rim,0)}
      }
      for(const e of s.events)if(e.id>last){
        last=e.id;
        if(e.kind!=='foot'||s.phase!=='hunt')continue;
        assert.equal(e.side,s.figure.plant);feet++;
      }
    }
    assert.ok(lock>=s.entryAt+f.df.setup);assert.ok(hunt>=lock+f.df.grace-.04);
    assert.ok(a.dead&&a.loss&&a.loss.at>=hunt);assert.ok(lit&&dark&&feet);
    assert.equal(q.place,'floor');assert.equal(q.owner,null);
    assert.equal(s.events.filter(e=>e.kind==='caught').length,1);
    if(b){
      assert.equal(s.phase,'field');assert.equal(b.calm,f.df.calm);assert.ok(!b.dead);
      walk(b,l.entry.x,l.exit.z+.29);f.action(b.id,'exit');
    }
    assert.equal(s.phase,'end');assert.equal(s.reports[a.id].actual,f.type.id);
  }
});

test('a moving partner cannot reroll blink windows or the foot rhythm of a hunter',()=>{
  function track(withPartnerSteps){
    const {f,s,b}=simulation({team});
    // Controlled comparison: identical actor trajectory, only the secondary
    // mix changes. The clock and the two random streams must stay independent.
    s.phase='grace';s.phaseUntil=0;f.contact.start();
    const data=[];
    for(let i=0;i<1000;i++){
      s.time=i/30;
      if(withPartnerSteps&&i%11===0)emitStep(f,b);
      const v=f.contact.veil;
      data.push([v.tick(s.time),v.rim(s.time),f.contact.stepRand()]);
    }
    return data;
  }
  assert.deepEqual(track(false),track(true));
});

test('forced leaf can slide a floor meter aside, never through a player or the next wall; jammed passage has a bypass',()=>{
  for(let map=0;map<3;map++){
    const {f,s,l}=simulation({map});
    const d=l.doors.find(g=>!g.arch&&!g.exterior),q=s.kit.find(q=>q.tool===1);
    s.phase='hunt';s.open[d.id]=false;
    Object.assign(q,{x:d.x+(d.alongX?.31:.35),z:d.z+(d.alongX?.35:.31),y:.062,place:'floor',on:true});
    const first={...q};
    for(let i=0;i<90;i++){
      s.time+=1/30;
      const old={...q};f.contact.steerDoor(d,1,1/30,true);
      assert.ok(distance(old,q)<.09);
      assert.ok(!doorHits(d,s.open[d.id],q,q.bound-.0001));
      assert.ok(l.free(q,q.bound-.0001,s.open));
    }
    assert.equal(+s.open[d.id],1);assert.ok(q.on&&q.place==='floor');
    assert.ok(distance(first,q)>.4);assert.ok(s.events.some(e=>e.kind==='scrape'));
    if(map===0){
      const a=l.rooms[d.a],b=l.rooms[d.b],detour=route(l,a,b,d.id);
      assert.ok(detour.length>1);
      let prev=a;
      for(const p of detour){assert.ok(!doorCuts(d,0,prev,p));prev=p}
    }
  }
});

test('powered floor EMF is positional, rate limited, occluded, and completely muted by the master',()=>{
  const {s,l,a}=simulation();
  const g=l.entrance,q=s.kit.find(q=>q.tool===1);
  Object.assign(a,{x:g.x,z:g.z+.68});
  Object.assign(q,{place:'floor',on:true,meter:5,x:g.x,z:g.z-.67,y:.06});
  const closed=soundPath(l,s,a,q,0,13);s.open[g.id]=1;
  const direct=soundPath(l,s,a,q,0,13);assert.ok(direct.gain>closed.gain*2);
  assert.ok(direct.cut>closed.cut);
  // Inspect control envelopes, never create an audio output device.
  const desk=new AudioDesk({volume:.4}),heard=[];
  Object.assign(desk,{ctx:{currentTime:1},enabled:true});
  for(const k of ['static','ether','wind','low','hiss','distant','water','odd'])desk[k]=()=>{};
  desk.channel=info=>({play:(freq)=>heard.push([info.gain,freq])});
  const pump=()=>{desk.ctx.currentTime+=.05;s.time+=.05;desk.frame(s,a,0,l)};
  pump();pump();pump();assert.equal(heard.length,1);pump();pump();assert.equal(heard.length,2);
  assert.equal(heard[0][1],1020);assert.equal(heard[0][0],direct.gain);
  desk.opt.volume=0;
  for(let j=0;j<15;j++)pump();
  assert.equal(heard.length,2);
});
