import test from 'node:test';
import assert from 'node:assert/strict';
import {Field} from '../game/field.js';
import {level,route,focus,maps} from '../game/map.js';
import {archive,byId,distance,sample,randFrom,fits,pace,stamina,pay} from '../game/rules.js';
import {studio} from '../ui/world.js';
import {makeSurface} from '../ui/surface.js';
import {furniture} from '../ui/props.js';
import {revenant,partner,device} from '../ui/actors.js';
import * as panels from '../ui/panels.js';
import {Texture} from 'three';

const advance=(f,sec)=>{for(let i=0;i<Math.round(sec*60);i++)f.step(1/60)};
const player=f=>f.s.players[0];
const command=(f,act,value)=>f.action(player(f).id,act,value);
const put=(p,q)=>{p.x=q.x;p.z=q.z};
const face=(p,q)=>{p.yaw=Math.atan2(q.x-p.x,p.z-q.z)};
const wait=(f,sec)=>{f.setInput(player(f).id,{yaw:player(f).yaw});advance(f,sec)};
const valid=(x,y,e=.0001)=>assert.ok(Math.abs(x-y)<e,String(x)+' versus '+y);
function guide(f,q){
  const p=player(f),l=f.l;
  const path=route(l,p,q);assert.ok(path.length);
  for(const step of path){
    let frames=0;
    while(distance(p,step)>.05){
      assert.ok(frames++<1500,'stuck on route at '+JSON.stringify([p.x,p.z,step]));
      face(p,step);f.setInput(p.id,{yaw:p.yaw,z:1});
      const target=focus(l,f.s,p);
      if(target?.kind==='door'&&+f.s.open[target.id]<.56)command(f,'use');
      f.step(1/60);
    }
  }
  f.setInput(p.id,{yaw:p.yaw});
}
test('all room centres are accessible via real movement, doors and collision on all maps',()=>{
  maps.forEach((m,map)=>{
    const f=new Field({map,seed:981}),l=f.l;
    f.g.nextHunt=1e8;
    assert.equal(l.rooms.length,m.names.length);
    for(const r of l.rooms){
      guide(f,r);assert.equal(l.roomAt(player(f)),r.id);
      assert.ok(l.free(r,.22));
      for(const step of route(l,l.spawn,r))assert.ok(l.free(step,.22));
    }
    guide(f,l.spawn);assert.equal(player(f).visited.length,l.rooms.length);
  });
});
test('all triads unique; hidden clues respect protected types, decoys and negative marks',()=>{
  assert.equal(new Set(archive.map(t=>[...t.set].sort().join(''))).size,archive.length);
  for(const n of [0,1,2,3])for(const t of archive)for(let seed=1;seed<16;seed++){
    const subset=sample(t,n,randFrom(seed));
    assert.equal(subset.length,n+(t.id===20?1:0));
    if(t.must&&n)assert.ok(subset.includes(t.must));
    const positive=Object.fromEntries(subset.map(k=>[k,1]));
    assert.ok(fits(t,positive,n),t.name+' '+n);
    if(n===3&&t.id===20)assert.equal(archive.filter(v=>fits(v,positive,n)).length,1);
  }
  assert.equal(fits(byId(14),{e:1,u:1},2),false);
  assert.equal(fits(byId(13),{f:-1},2),false);
  assert.equal(fits(byId(20),{o:1,r:1,u:1},2),true);
});
test('stamina, gait, acceleration models and cooling bands',()=>{
  const p={energy:3};for(let i=0;i<180;i++)stamina(p,true,1/60);
  assert.ok(p.tired);valid(p.energy,0);
  for(let i=0;i<120;i++)stamina(p,false,1/60);valid(p.energy,0);
  for(let i=0;i<180;i++)stamina(p,false,1/60);valid(p.energy,3);assert.equal(p.tired,false);
  assert.deepEqual([15,12,9,6,3,.2,0].map(temp=>pace(13,{temp})),[1.4,1.75,2.1,2.3,2.4,2.5,2.7]);
  valid(pace(22,{dist:4}),1.35);valid(pace(22,{dist:8}),3);valid(pace(22,{dist:1}),.4);
  valid(pace(5,{power:true,seen:true,dist:3}),1.7);valid(pace(5,{power:true,seen:true,dist:3.1}),2.5);
  valid(pace(7,{heard:true}),3);valid(pace(7,{prev:2,dt:1.33}),1);
  valid(pace(23,{age:7}),1.525);valid(pace(29),1.53);
});
test('campaign path: enter, find home, place slate, confirm three traces, make identification, return, cash out',()=>{
  const f=new Field({seed:700,type:0,home:4}),p=player(f);
  guide(f,f.l.rooms[4]);command(f,'trigger');wait(f,1.6);assert.ok(p.temp<6);
  command(f,'select',6);command(f,'trigger');
  command(f,'select',3);
  for(let i=0;i<13&&!f.s.marks.includes('r');i++){wait(f,2.6);command(f,'trigger')}
  assert.ok(f.s.marks.includes('r'));
  command(f,'select',1);
  for(let i=0;i<140&&(!f.s.items.book.written||!f.s.marks.includes('e'));i++)wait(f,1);
  assert.ok(f.s.items.book.written);assert.ok(f.s.marks.includes('e'));
  face(p,f.s.items.book);command(f,'use');assert.deepEqual(f.s.marks.sort(),['e','r','w']);
  command(f,'guess',0);command(f,'exit');assert.equal(p.left,false);
  guide(f,f.l.spawn);face(p,f.l.exit);assert.equal(focus(f.l,f.s,p).kind,'exit');
  command(f,'exit');assert.equal(f.s.phase,'end');assert.equal(f.s.reports.solo.right,true);
  assert.ok(f.s.reports.solo.xp>=200);assert.ok(panels.report(f.l,f.s,p).includes('Смотритель'));
  assert.equal(new Field({seed:4}).s.marks.length,0);
});
test('fresh EMF reuses a single roll; UV needs directed observation; a wrong type cannot leave either',()=>{
  const f=new Field({seed:19,type:5,home:0}),p=player(f),r=f.l.rooms[0];
  put(p,r);f.rand=()=>.16;f.disturb();assert.equal(f.s.signals[0].strength,5);
  f.rand=()=>.97;command(f,'select',1);advance(f,.7);assert.equal(p.meter,5);
  command(f,'select',2);p.yaw=Math.PI;advance(f,.25);assert.ok(!f.s.marks.includes('u'));
  face(p,r.switch);advance(f,.25);assert.ok(f.s.marks.includes('u'));
  const other=new Field({seed:19,type:6});other.rand=()=>0;other.disturb();
  assert.equal(other.s.signals[0].print,false);assert.notEqual(other.s.signals[0].strength,5);
});
test('radio blocks lit rooms, actual freezing requires a measured negative; laser optics filter and false orb',()=>{
  const f=new Field({seed:32,type:20,home:4}),p=player(f),r=f.l.rooms[4];
  put(p,r);f.s.lights[4]=true;f.rand=()=>.17;command(f,'select',3);command(f,'trigger');
  assert.equal(f.s.marks.length,0);f.s.lights[4]=false;advance(f,2.6);command(f,'trigger');assert.ok(f.s.marks.includes('r'));
  command(f,'select',4);face(p,f.s.orb);advance(f,.22);assert.ok(f.s.marks.includes('o'));
  f.g.nextHunt=1e8;advance(f,149);command(f,'select',0);command(f,'trigger');advance(f,1.6);
  assert.ok(p.temp<0);assert.ok(f.s.marks.includes('f'));
  const h=new Field({seed:44,type:14,home:0});put(player(h),h.l.rooms[0]);command(h,'select',5);command(h,'trigger');advance(h,3.3);
  assert.ok(h.s.grid);assert.ok(!h.s.marks.includes('d'));command(h,'select',4);advance(h,.3);assert.ok(h.s.marks.includes('d'));
});
test('ward, smoke, independent hunt gates and exact spirit/demon delays',()=>{
  for(const [type,block,pause] of [[0,180,25],[9,60,20],[21,90,25]]){
    const f=new Field({seed:5,type,home:0}),p=player(f);put(p,f.g);f.g.nextHunt=0;
    command(f,'select',7);command(f,'trigger');assert.equal(f.beginHunt(),false);assert.equal(f.s.charges.ward,1);
    valid(f.g.nextHunt,pause);
    f.s.items.ward=null;f.s.time=pause;assert.ok(f.beginHunt());
    command(f,'select',8);command(f,'trigger');valid(f.g.stunned,pause+(type===21?7:5));valid(f.g.blocked,pause+block);
    f.s.time+=3;command(f,'trigger');valid(f.g.blocked,pause+block);
    f.endHunt();valid(f.g.nextHunt,pause+3+pause);
  }
});
test('a silent hideout works; live electronics betray the same hiding place; all-seeing finds both',()=>{
  for(const [type,on,survive] of [[0,false,true],[0,true,false],[22,false,false]]){
    const f=new Field({type,home:0,seed:6}),p=player(f),closet=f.l.interact.find(x=>x.kind==='closet');
    put(p,{x:closet.x,z:closet.z+.76});face(p,closet);command(f,'use');assert.equal(p.hidden,null);
    f.setInput(p.id,{yaw:0,z:1});advance(f,.76);f.setInput(p.id,{yaw:Math.PI});
    command(f,'use');assert.equal(p.hidden,0);
    if(!on)command(f,'off');f.g.nextHunt=0;assert.ok(f.beginHunt());
    advance(f,27);assert.equal(!p.dead,survive);
    if(survive){assert.equal(f.s.phase,'field');assert.ok(f.s.done.includes('escape'))}
    else{assert.equal(f.s.phase,'end');assert.equal(f.s.reports.solo.total,0)}
  }
});
test('switch overload, new evidence journal, wrong exit and reward accounting',()=>{
  const f=new Field({map:1,mode:0,seed:6}),p=player(f);f.s.lights.fill(false);
  for(const r of f.l.rooms.slice(0,9)){
    put(p,{x:r.switch.x,z:r.switch.z+1});face(p,r.switch);
    assert.equal(focus(f.l,f.s,p)?.kind,'light');command(f,'use');
  }
  assert.equal(f.s.power,false);assert.equal(f.s.lights.some(Boolean),false);
  put(p,f.l.spawn);command(f,'guess',f.type.id===0?1:0);command(f,'exit');assert.equal(f.s.reports.solo.right,false);
  const bill=pay({right:true,alive:true,goals:['emf','sage','image'],done:['image','sage','emf'],medium:false,mult:2,all:true,foundKey:true});
  assert.equal(bill.total,(100+80+180+50)*2+25);
});
test('escaped local names; procedures and scene meshes are finite',()=>{
  const m=makeSurface(),tex=new Texture(),f=new Field({seed:3});
  assert.equal(panels.esc('<&>'),'&lt;&amp;&gt;');assert.ok(panels.briefing(f.l,0,f.s.goals).includes('Войти'));
  for(let j=0;j<5;j++)assert.ok(panels.journal(f.l,f.s,player(f),{},j,null,false).includes('Вернуться'));
  const objects=[studio(m,tex),revenant(m,tex),partner(m),...[5,6,7,8,9,10].map(i=>device(i,m))];
  for(const map of [0,1,2])for(const prop of level(map).props)objects.push(furniture(prop,m));
  for(const obj of objects)obj.traverse(a=>{
    if(a.isMesh){assert.ok(a.geometry.getAttribute('position').array.every(Number.isFinite));assert.ok(a.geometry.index.count>0)}
  });
});
