import test from 'node:test';
import assert from 'node:assert/strict';
import {level,maps} from '../game/map.js';
import {arrival} from '../game/arrival.js';

for(const [map,info] of maps.entries()){
  test(info.name+' / deployment has a passable centerline, four starts and ten accessible sockets',()=>{
    const l=level(map,true),a=l.arrival??arrival(l.entry);
    const rel=(x,z)=>({x:a.threshold.x+x,z:a.threshold.z+z});
    assert.equal(a.spawns.length,4);
    assert.equal(a.zone(rel(0,-.01)),null);
    assert.equal(a.zone(rel(0,.01)),'yard');
    assert.equal(a.zone(rel(0,7.92)),'yard');
    assert.equal(a.zone(rel(0,8.08)),'van');
    assert.equal(a.zone(rel(2.1,8.08)),'yard');
    for(const p of a.spawns){
      assert.equal(a.zone(p),'van');
      assert(a.free(p,.22));
      for(const q of a.spawns)if(q!==p)assert(Math.hypot(q.x-p.x,q.z-p.z)>.45);
    }
    assert.equal(a.racks.length,10);
    assert.deepEqual(a.racks.map(q=>q.tool),Array.from({length:10},(_,k)=>k));
    const targets=new Set();
    for(const q of [...a.racks,a.checkout]){
      const at={x:a.threshold.x,z:q.z};
      assert(a.free(at,.22)&&a.clear(at,q));
      assert(Math.abs(at.x-q.x)<q.radius);
      assert(a.zone(q)==='van');
      targets.add([q.x,q.y,q.z].join(','));
    }
    assert.equal(targets.size,11);
    for(let k=0;k<280;k++){
      const z=k*.05;
      for(const x of [-.65,0,.65])assert(a.free(rel(x,z),.22),'blocked aisle '+x+','+z);
    }
    assert(a.clear(rel(0,-1),rel(0,13.95)));
    assert(!a.clear(rel(0,9),rel(2.71,9)));
    assert(!a.clear(rel(2.55,-.777),rel(2.55,.8)));
    for(const s of [-1,1]){
      assert(!a.free(rel(.82*s,10),.22));
      assert(!a.free(rel(1.76*s,1.29),.22));
      assert(!a.free(rel(3.31*s,6.2),.22));
      assert(a.free(rel(2.485*s,10.7),.22));
      assert(!a.free(rel(2.485*s,11.34),.22));
      assert(!a.free(rel(0,14.38),.22));
    }
  });
}

import {readFileSync} from 'node:fs';
import {createCanvas} from '@napi-rs/canvas';
import * as T from 'three';
import {unpack} from '../ui/records.js';
import {unpackKit} from '../ui/kit.js';
import {makeSurface} from '../ui/surface.js';
import {buildArrival} from '../ui/arrival.js';
import {glowTexture} from '../ui/world.js';
import {dressFallback} from '../ui/render-check.js';
import {Field} from '../game/field.js';
import {View} from '../ui/view.js';
import {held} from '../ui/actors.js';

test('scene uses the ten actual field-kit meshes, live inventory, weather, safe light and indoor culling',()=>{
  const previous=globalThis.document;
  globalThis.document={createElement(k){assert.equal(k,'canvas');return createCanvas(8,8)}};
  try{
    unpack(readFileSync(new URL('../art/records.bin',import.meta.url)));
    unpackKit(readFileSync(new URL('../art/field-kit.bin',import.meta.url)));
    const scene=new T.Scene(),mat=makeSurface(null),l=level(0,true);
    l.arrival??=arrival(l.entry);
    l.entrance??={id:0};
    const a=l.arrival,stage=buildArrival(l,scene,mat,glowTexture());
    const me={...a.spawn,name:'Оператор'},door=l.entrance.id;
    const s={time:1,players:[me],kit:a.racks.map(q=>({tool:q.tool,place:'rack'})),open:[],angles:[],goals:['emf','sight','ward'],done:[]};
    stage.update(s,me,.016);scene.updateMatrixWorld(true);
    assert.equal(mat.uniforms.station.value.z,1);
    let n=0;
    scene.traverse(o=>{
      if(!o.geometry)return;
      for(const k of Object.values(o.geometry.attributes))assert(k.array.every(Number.isFinite));
      if(o.geometry.index)n+=o.geometry.index.count/3;
    });
    assert(n>50000&&n<225000,'mobile lab + exterior: '+n+' triangles');
    for(const q of a.racks){
      const m=scene.getObjectByName('kit-'+q.tool);
      assert(m&&m.visible);
      const center=new T.Box3().setFromObject(m).getCenter(new T.Vector3());
      assert(center.distanceTo(new T.Vector3(q.x,q.y,q.z))<.055,'rack targeting '+q.tool);
    }
    for(const i of [0,2,7])s.kit[i].place='slot';
    s.time=2;s.done.push('emf');
    stage.update(s,me,.016,{render:'low'});
    for(const q of a.racks)assert.equal(scene.getObjectByName('kit-'+q.tool).visible,s.kit[q.tool].place==='rack');
    const safe=new T.MeshLambertMaterial({vertexColors:true});
    dressFallback(scene,mat,safe);scene.userData.fill={};
    stage.update(s,me,.016,{render:'high'});
    scene.traverse(o=>{if(o.material===safe)assert(o.geometry.attributes.color)});
    s.open[door]=false;s.angles[door]=0;
    stage.update(s,l.entry,.016);
    assert.equal(stage.group.visible,false);assert.equal(mat.uniforms.station.value.z,0);
    s.open[door]=.013;stage.update(s,l.entry,.016);
    assert(stage.group.visible);
    s.open[door]=false;stage.update(s,l.entry,.016);
    assert(stage.group.visible,'wait for rendered door to finish closing');
    for(let i=0;i<30;i++)stage.update(s,l.entry,.016);
    assert.equal(stage.group.visible,false);
  }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous}
});

test('full View.load/render graph, four players, three sites: cull only the hidden half, lamps, signed portals and hands remain valid',()=>{
  const previous=globalThis.document;
  globalThis.document={createElement(k){assert.equal(k,'canvas');return createCanvas(8,8)}};
  try{
    unpack(readFileSync(new URL('../art/records.bin',import.meta.url)));
    unpackKit(readFileSync(new URL('../art/field-kit.bin',import.meta.url)));
    const mat=makeSurface(null),handMat=makeSurface(null);
    // Only the GPU submission is replaced. This is a real scene traversal and
    // frustum workload estimate, not a browser, screenshot or FPS measurement.
    let count=0;
    const gl={
      clear(){},clearDepth(){},
      render(scene,camera){
        scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
        const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
        scene.traverseVisible(o=>{
          if(!o.geometry)return;
          assert.ok(o.matrixWorld.elements.every(Number.isFinite));
          if(o.layers.test(camera.layers)&&(!o.frustumCulled||frustum.intersectsObject(o)))count++;
        });
      }
    };
    const view=Object.assign(Object.create(View.prototype),{
      settings:{render:'low',brightness:1.08,fov:72,soft:false},gl,
      mat,handMat,tex:glowTexture(),arms:new T.Scene(),prints:[new T.MeshBasicMaterial(),new T.MeshBasicMaterial()],
      camera:new T.PerspectiveCamera(72,1.6,.036,39),handCam:new T.PerspectiveCamera(60,1.6,.012,3),
      quality:1,frames:0,frameTime:0,fps:0,tools:Array.from({length:10},(_,i)=>held(i,handMat)),reach:held(-2,handMat)
    });
    view.arms.add(...view.tools,view.reach);
    const team=Array.from({length:4},(_,i)=>({id:'p'+i,name:'Гость '+i}));
    for(let map=0;map<3;map++){
      const f=new Field({team,arrival:true,map,seed:151}),{l,s}=f,p=s.players[0],g=l.entrance;
      view.load(l);
      const render=()=>{count=0;view.render(s,p,p.yaw,p.pitch,1/30,true);return count};
      const closed=render();
      assert.ok(!view.world.interior.visible&&view.arrival.group.visible);
      const entry=view.world.leaves.filter(d=>d.g.exterior);
      assert.equal(entry.length,2);
      for(const d of entry)assert.equal(d.mesh.parent,view.world.group);
      assert.equal(view.partners.size,3);assert.ok(closed>15);
      s.open[g.id]=.04;const open=render();
      assert.ok(view.world.interior.visible&&open>closed);
      console.log(l.map.name,'frustum candidates in van (closed, ajar):',closed,open);
      s.open[g.id]=1;render();
      const rack=l.arrival.racks[0];
      Object.assign(p,{x:g.x,z:rack.z,yaw:Math.PI/2,pitch:-.03});
      f.action(p.id,'use',0);f.action(p.id,'trigger');
      for(let k=0;k<70;k++)f.step(1/30);
      render();assert.equal(p.tool,0);assert.ok(p.temp>14&&view.tools[0].visible);
      Object.assign(p,{x:g.x,z:g.z-2.2,yaw:Math.PI});
      s.open[g.id]=0;
      for(let k=0;k<30;k++)render();
      assert.ok(view.world.interior.visible&&!view.arrival.group.visible);
      f.action(p.id,'drop');f.step(1/30);render();
      assert.ok(view.fieldKit[0].pivot.visible);assert.equal(p.tool,-1);
      for(let k=0;k<5;k++){
        const visible=k%2===0;
        s.figure={visible,shape:k%3,x:g.x,z:g.z-1,yaw:.36,plant:k/4,rim:.79,gait:k/4};
        render();assert.equal(view.body.visible,visible);
      }
    }
    view.disposeField();
  }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous}
});
