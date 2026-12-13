import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import * as T from 'three';
import {level,focus,maps} from '../game/map.js';
import {Field} from '../game/field.js';
import {unpack,archive} from '../ui/records.js';
import {Batch,makeSurface} from '../ui/surface.js';
import {furniture} from '../ui/props.js';
import {bakeFloor,buildWorld,glowTexture} from '../ui/world.js';
import {held,lcd,revenant,partner} from '../ui/actors.js';
import {View} from '../ui/view.js';
import {home,belt,journal,settings} from '../ui/panels.js';

const path=file=>new URL('../art/'+file,import.meta.url);
const bytes=readFileSync(path('records.bin')),bank=unpack(bytes);
globalThis.document={createElement(name){assert.equal(name,'canvas');return createCanvas(16,16)}};

test('local photo atlas, normals and packed indexed meshes decode without network',async()=>{
  assert.equal(bank.size,15);
  let count=0;
  for(const [name,record] of bank){
    assert.ok(record.extent.every(x=>x>0&&Number.isFinite(x)));
    const b=new Batch();assert.ok(b.asset(name,0,0,0,...record.extent));
    const mesh=b.mesh(makeSurface(null));mesh.geometry.computeBoundingBox();
    const box=mesh.geometry.boundingBox;
    assert.ok(Math.abs(box.min.y)<.006,name);
    for(const a of Object.values(mesh.geometry.attributes))assert.ok(a.array.every(Number.isFinite),name);
    assert.ok(mesh.geometry.index.count>3);
    count+=mesh.geometry.index.count/3;
  }
  assert.ok(count>25000&&count<160000);
  assert.throws(()=>unpack(bytes.subarray(0,bytes.length-2)));
  for(const src of ['surfaces.jpg','relief.jpg']){
    const img=await loadImage(readFileSync(path(src)));assert.equal(img.width,4096);assert.equal(img.height,4096);
  }
});

test('dressed maps keep every door, switch, exit and hiding place reachable',()=>{
  const mat=makeSurface(null);let closets=0;
  for(let map=0;map<3;map++){
    const f=new Field({map,seed:68}),{s,l}=f,p=s.players[0];
    const bounds=JSON.stringify([l.solids,l.interact,l.doors]);
    const scene=buildWorld(l,mat,glowTexture()),shadow=bakeFloor(l);
    assert.equal(shadow.image.data.length,512*512*4);assert.equal(scene.lights.length,l.rooms.length);
    const triangleCount=node=>{let n=0;node.traverse(x=>{if(x.geometry?.index)n+=x.geometry.index.count/3});return n};
    const tris=triangleCount(scene.group);
    console.log(maps[map].name+': static scene '+tris+' triangles, '+l.props.length+' props');
    assert.ok(tris>100000&&tris<550000);
    assert.equal(bounds,JSON.stringify([l.solids,l.interact,l.doors]));
    for(const prop of l.props){
      const g=furniture(prop,mat,l.map.year).geometry;g.computeBoundingBox();const b=g.boundingBox;
      const extra=Math.max(prop.x0-b.min.x,b.max.x-prop.x1,prop.z0-b.min.z,b.max.z-prop.z1);
      assert.ok(extra<.21,prop.kind+': protrudes by '+extra+' m');
    }
    for(const door of l.doors){
      assert.ok(l.free(door,.23,s.open.map(()=>true)),'blocked portal');
      if(!door.arch){
        const open=s.open.map(()=>true);open[door.id]=false;
        assert.ok(!l.free(door,.23,open),'closed door collision');
      }
    }
    s.key=null;
    for(const item of l.interact.filter(i=>i.kind==='closet'||i.kind==='light'||i.kind==='exit')){
      const north=item.kind!=='exit';
      p.x=item.x;p.z=item.z+(north?.72:-.72);p.yaw=north?0:Math.PI;f.setInput(p.id,{yaw:p.yaw});
      assert.ok(l.free(p,.23,s.open),'occupied approach '+item.kind);
      assert.equal(focus(l,s,p)?.kind,item.kind);
      if(item.kind==='closet'){
        f.action(p.id,'use');assert.equal(p.hidden,null);
        f.setInput(p.id,{z:1,yaw:0});for(let j=0;j<44;j++)f.walk(p,1/60);
        assert.ok(p.z<item.z-.3);f.setInput(p.id,{yaw:Math.PI});
        f.action(p.id,'use');assert.equal(p.hidden,item.id);f.action(p.id,'use');assert.equal(p.hidden,null);closets++;
      }
    }
  }
  assert.equal(closets,17);
});

test('all displays, EMF thresholds and radio messages update; soft motion and cue states survive reload',()=>{
  const mat=makeSurface(null),tex=glowTexture();
  const tools=Array.from({length:10},(_,i)=>held(i,mat));
  const values=['-4.5','5','','РЯДОМ','3 REC'];
  for(const [i,v] of values.entries()){
    if(!v)continue;
    const d=tools[i].userData.display;
    lcd(tools[i],v,'FIELD');assert.equal(d.prev,v+'FIELD');
    assert.ok(d.tex.image.width>=320);
    if(i===1)assert.ok(d.leds.every(k=>k.material.color.getHex()===k.userData.color));
    const before=d.tex.version;
    lcd(tools[i],v,'FIELD');assert.equal(before,d.tex.version);
    lcd(tools[i],'OFF','FIELD');assert.ok(d.tex.version>before);
    if(i===1)assert.ok(d.leds.every(k=>k.material.color.getHex()===0x333832));
  }
  const actors=[partner(mat),...[0,1,2].map(i=>revenant(mat,tex,i))];
  for(const model of [...tools,...actors])model.traverse(node=>{
    if(!node.geometry)return;
    assert.ok(node.geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(node.geometry.attributes.normal.array.every(Number.isFinite));
  });
  // Component harness: real scene graph, no browser or graphics context.
  const view=Object.create(View.prototype);
  Object.assign(view,{tex,mat,handMat:makeSurface(null),tools,arms:new T.Scene(),camera:new T.PerspectiveCamera(72,1.6,.036,39),
    handCam:new T.PerspectiveCamera(60,1.6,.012,3),prints:[new T.MeshBasicMaterial(),new T.MeshBasicMaterial()],
    settings:{fov:72,soft:true,brightness:1.08,render:'low'},gl:{clear(){},clearDepth(){},render(){}},frames:0,frameTime:0});
  view.arms.add(...tools);
  for(let map=0;map<3;map++){
    const f=new Field({map,seed:68}),{s,l}=f,p=s.players[0],r=l.entry;
    view.load(l);p.x=r.switch.x;p.z=r.switch.z+1;p.tool=2;
    s.signals.push({id:r.id,print:true,fades:20,extra:true});
    s.figure={visible:false,x:r.x,z:r.z};s.players.push({...p,id:'ally',name:'Группа'});
    view.render(s,p,0,0,.016,true);
    assert.ok(view.palms[r.id].visible);assert.equal(view.body.visible,false,'reduced motion cannot expose an invisible hunter');
    s.figure.visible=true;view.render(s,p,0,0,.016,true);assert.ok(view.body.visible);assert.ok(view.partners.get('ally').visible);
    assert.equal(mat.uniforms.shadowIndex.value,-100);
    p.tool=4;s.orb={x:r.x,y:1.3,z:r.z};s.grid={x:r.x,z:r.z,optics:true};
    s.items.book={x:r.x,z:r.z,written:true};s.items.candle={x:r.x,z:r.z,lit:true};
    view.render(s,p,0,0,.016,true);
    assert.ok(view.orb.visible&&view.grid.visible&&view.ink.visible&&view.candleFire.visible);
    p.on=false;view.render(s,p,0,0,.016,true);assert.equal(view.orb.visible,false);assert.equal(view.grid.visible,false);
    assert.equal(view.tools[4].userData.display.prev,'OFFNIGHT');
  }
  view.disposeField();assert.equal(view.scene,null);
});

test('field UI keeps all 10 hotkeys, accessible options, 30 suspects and 7 evidence toggles',()=>{
  const f=new Field({map:0,seed:68}),s=f.s,p=s.players[0];
  const shell=home(0,0,{count:7,xp:320});
  for(const action of ['start','maps','modes','network','settings','stats','guide'])assert.ok(shell.includes('data-act="'+action+'"'));
  assert.equal((belt(2).match(/<svg/g)||[]).length,10);
  const panel=journal(f.l,s,p,{f:1},0,2,false);
  assert.equal((panel.match(/data-act="guess:/g)||[]).length,30);
  assert.equal((panel.match(/data-act="mark:/g)||[]).length,7);
  assert.ok(panel.includes('aria-pressed="true"'));
  const options=settings({volume:.5,brightness:1.08,fov:72,sensitivity:1,render:'auto'});
  for(const id of ['volume','brightness','fov','sensitivity','soft','render','tutorial','fps','touch'])assert.ok(options.includes('data-opt="'+id+'"'));
});
