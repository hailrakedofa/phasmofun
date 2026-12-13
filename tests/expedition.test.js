import test from 'node:test';
import assert from 'node:assert/strict';
import {Field} from '../game/field.js';
import {level,focus,move} from '../game/map.js';
import {archive,difficulty,fits,distance} from '../game/rules.js';
import {doorCuts,doorHits} from '../game/hinges.js';
import {cargo,hull,inSwing} from '../game/house.js';
import {journal,mapSvg,flip,pages} from '../ui/panels.js';
import {buildHouse,animateHouse,handObjects,types} from '../ui/house.js';
import {makeSurface} from '../ui/surface.js';
import * as T from 'three';
import {parseHTML} from 'linkedom';

// Some items are behind the sweep of a door. Close just that panel before
// testing a straight approach, and assert that an open leaf really occludes it.
function clearApproach(l,s,p,q){
  for(const d of l.doors){
    if(!s.open[d.id]||!doorCuts(d,s.open[d.id],p,q)&&!doorHits(d,s.open[d.id],p,.22))continue;
    if(doorCuts(d,s.open[d.id],p,q))assert.equal(l.clear(p,q,s.open,s),false);
    s.open[d.id]=false;
  }
  assert.ok(l.free(p,.22,s.open));
}
function aim(p,q){
  p.yaw=Math.atan2(q.x-p.x,p.z-q.z);
  p.pitch=Math.atan2(q.y-(p.crouch?1.084:1.616),distance(p,q));
}
test('every portable on each map can be targeted, held, thrown, recovered and stowed',()=>{
  const seen=new Set();
  for(let map=0;map<3;map++){
    const mapData=level(map);
    for(const item of mapData.house.goods){
      const f=new Field({map,seed:380}),{s,l}=f,p=s.players[0],q=s.loose[item.id];
      const room=l.rooms[l.roomAt(q)],dir=q.z>room.z?-1:1;
      Object.assign(p,{x:q.x,z:q.z+dir*1.28});
      clearApproach(l,s,p,q);assert.ok(l.free(p,.22,s.open),q.type+' approach in '+room.name);
      aim(p,q);assert.equal(focus(l,s,p)?.id,q.id,'target '+q.type+' in '+room.name);
      f.action(p.id,'use');assert.equal(p.carry,q.id);
      assert.equal(q.owner,p.id);assert.equal(p.on,false);
      p.pitch=.14;f.action(p.id,'trigger');
      assert.equal(p.carry,null);assert.equal(q.air,true);assert.equal(p.on,true);
      for(let j=0;j<95;j++)f.step(1/30);
      assert.ok(!q.air);assert.ok(l.roomAt(q)!==undefined);assert.equal(q.owner,null);
      assert.ok(q.y>=hull(q.type,q.turn).h);
      assert.ok(!l.walls.some(w=>q.x>w.x0&&q.x<w.x1&&q.z>w.z0&&q.z<w.z1));
      assert.ok(s.events.some(e=>e.kind==='impact'));
      assert.deepEqual(s.marks,[]);
      assert.ok((q.z-room.z)*dir>-3.2,'outer wall or closed furniture stopped throw');
      seen.add(q.type);
    }
  }
  assert.deepEqual([...seen].sort(),Object.keys(cargo).sort());
});
test('server owns contested object; dropped item is recoverable and electronics stay off after X',()=>{
  const f=new Field({map:0,team:[{id:'one',name:'1'},{id:'two',name:'2'}]}),{l,s}=f;
  const q=s.loose.find(a=>l.roomAt(a)===l.entry.id&&a.type==='mug');
  for(const p of s.players){
    Object.assign(p,{x:q.x,z:q.z+1.47});aim(p,q);f.action(p.id,'use');
  }
  assert.equal(q.owner,'one');assert.equal(s.players[1].carry,null);
  f.action('one','off');f.action('one','lower');
  for(let i=0;i<100;i++)f.step(1/60);
  assert.equal(q.owner,null);assert.equal(s.players[0].on,false);assert.ok(!q.air);
  const p=s.players[1];p.crouch=true;aim(p,q);
  assert.equal(focus(l,s,p)?.kind,'loose');
  f.action(p.id,'use');assert.equal(q.owner,p.id);
  f.disconnect(p.id);assert.equal(q.owner,null);assert.equal(p.carry,null);
});
test('each real fitting has distinct focus, animated mesh, collision and closing action; hiding never exposes a partner',()=>{
  let count=0;
  const mat=makeSurface(null),hands=handObjects(mat);
  assert.equal(hands.length,types.length);
  for(const h of hands)h.traverse(o=>{if(o.geometry)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))});
  for(let map=0;map<3;map++){
    const f=new Field({map,seed:259}),{s,l}=f,p=s.players[0];
    const house=buildHouse(l,new T.Scene(),mat),v={l,house,settings:{soft:true}};
    for(const a of l.house.fixtures){
      const closet=a.kind==='wardrobe',act=closet?'swing':'use';
      Object.assign(p,{x:a.x,z:a.z+a.dir*1.13,hidden:null});clearApproach(l,s,p,a);aim(p,a);
      assert.equal(focus(l,s,p)?.kind,closet?'closet':a.kind,'map '+map+' '+a.kind);
      f.action(p.id,act);assert.ok(s.fittings[a.id]);animateHouse(v,s,p,.1);
      const group=house.fixtures[a.id];
      if(a.kind==='tap'){
        assert.ok(group.children[1].visible&&group.children[2].visible);
        assert.equal(s.events.at(-1).kind,'tapOn');
      }else if(a.kind==='drawer'){
        assert.ok(group.children[0].position.z>.3);
        const testPoint={x:a.x,z:a.z+a.dir*.63};
        move(l,testPoint,0,-a.dir*.15,s.open,s);
        assert.ok(!inSwing(a,testPoint,.22));
      }else assert.ok(Math.abs(group.children[0].rotation.y)>1.4);
      if(closet){
        assert.equal(p.hidden,null);
        for(let t=0;t<56;t++)move(l,p,0,-a.dir*.027,s.open,s);
        assert.ok((p.z-a.z)*a.dir<-.3,'physically entered open wardrobe');
        f.action(p.id,'use');assert.equal(p.hidden,a.room);assert.ok(!s.fittings[a.id]);
        f.action(p.id,'use');assert.equal(p.hidden,null);
      }else{f.action(p.id,act);assert.equal(s.fittings[a.id],false)}
      animateHouse(v,s,p,.1);
      if(a.kind==='tap')assert.ok(!group.children[1].visible);
      count++;
    }
  }
  assert.ok(count>26);console.log('Checked movable fixtures:',count);
});
test('journal DOM: all profiles match the actual solver, map markers scale and no secret identity is rendered',()=>{
  const {document}=parseHTML('<html><body></body></html>');
  assert.deepEqual(pages.map(([tab])=>flip(flip(tab,1),-1)),pages.map(([tab])=>tab));
  for(let map=0;map<3;map++){
    const a=new Field({map,mode:map,seed:780}),{s,l}=a,p=s.players[0],marks={e:1,r:-1};
    const markup=(tab,opt={})=>journal(l,s,p,marks,tab,null,false,opt);
    document.body.innerHTML=markup(0);
    assert.equal(document.querySelectorAll('.trace-toggle').length,21);
    assert.equal(document.querySelectorAll('.names-grid button:not(.ruled-out)').length,archive.filter(a=>fits(a,marks,difficulty[map].limit)).length);
    for(const type of archive){
      document.body.innerHTML=markup(5,{file:type.id});
      assert.equal(document.querySelector('.file-page h3').textContent,type.name);
      assert.ok(document.querySelector('.file-note').textContent.includes(type.note));
    }
    for(const n of [1,1.5,2.5]){
      const opt={pins:[0],zoom:n,room:l.entry.id};
      document.body.innerHTML=mapSvg(l,s,p,opt);
      assert.equal(document.querySelectorAll('[data-act^="room:"]').length,l.rooms.length);
      const box=document.querySelector('svg').getAttribute('viewBox').split(' ').map(Number);
      assert.ok(box.every(Number.isFinite));assert.ok(Math.abs(box[2]*n-(l.map.grid[0].length*153.6+14))<.01);
      assert.match(document.body.textContent,/ВЫХОД/);
      assert.equal(document.querySelectorAll('text').filter(t=>t.textContent==='У').length,l.map.hide.length);
    }
    document.body.innerHTML=markup(3,{note:'</textarea><img src=x>'});
    assert.ok(!document.querySelector('img'));
    const before=markup(0);a.type=archive[(a.type.id+3)%archive.length];assert.equal(markup(0),before);
  }
});
