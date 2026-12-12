import * as T from 'three';
import {Batch} from './surface.js';
import {held} from './actors.js';
import {cargo} from '../game/house.js';

const brass=0xb39860,wood=0x8a684a,iron=0x767970,walnut=0x473429;
export const types=Object.keys(cargo);
export function portable(type,mat){
  const b=new Batch();
  if(type==='mug'){
    b.cyl(0,0,0,.057,.124,0xd9d2bc,4).cyl(0,.061,0,.059,.008,0x3a5559,11)
      .cyl(0,.066,0,.052,.001,0x382e24).cyl(0,-.058,0,.052,.014,0xadb2a0,4);
    for(let j=0;j<12;j++){
      const loop=i=>[.049+.039*Math.sin(i*Math.PI/12),.004+.045*Math.cos(i*Math.PI/12),0];
      b.rod(loop(j),loop(j+1),.007,0xc7c2aa);
    }
    for(const y of [-.028,-.021])b.cyl(0,y,0,.0575,.003,0x446464,11);
  }else if(type==='flask'){
    b.cyl(0,-.036,0,.049,.152,0x5e4729,11).use('smooth',0,.033,0,.049,.037,.049,0x654928,11)
      .cyl(0,.078,0,.023,.056,0x725437,11).cyl(0,.101,0,.028,.025,0xa78656,1)
      .cyl(0,-.031,0,.0495,.086,0xbfb089,4).box(0,-.034,.05,.057,.073,.002,0xd9c7a2,12);
    b.rod([-.032,-.103,.038],[-.032,.028,.038],.002,0xc1a276,11);
  }else if(type==='tin'){
    b.cyl(0,0,0,.064,.14,0x47554b,11).cyl(0,.064,0,.066,.018,0xb69d6d,11)
      .cyl(0,-.07,0,.065,.004,brass,11).cyl(0,-.003,0,.0645,.068,0xb7945f,4)
      .box(0,-.004,.064,.073,.054,.003,0xf2d6ae,12);
  }else{
    b.cyl(0,-.026,0,.06,.246,0x614336,11).cyl(0,.119,0,.062,.064,0xb3b3a5,11)
      .cyl(0,.078,0,.062,.021,0x2b2c28,11).cyl(0,-.132,0,.063,.034,iron,11);
    for(let i=0;i<7;i++)b.cyl(0,-.104+i*.016,0,.061,.002,brass,11);
    for(const y of [-.057,.054])b.rod([.059,y,0],[.093,y,0],.008,0x343432);
    b.rod([.093,-.062,0],[.093,.058,0],.009,0x33312d);
  }
  return b.mesh(mat);
}
export function handObjects(mat){
  return types.map(type=>{
    const g=held(-1,mat),m=portable(type,mat);
    m.position.set(.003,type==='thermos'?0:.013,-.015);
    m.rotation.y=.117;g.add(m);return g;
  });
}
function leaves(f,m){
  const closet=f.kind==='wardrobe',w=f.w*.476,h=closet?2.31:.688;
  return [-1,1].map(side=>{
    const b=new Batch();b.push(-side*w*.5,closet?1.246:.484,.015);
    const woodColor=closet?0x916c4c:0x758579;
    b.box(0,0,0,w-.009,h,.046,woodColor,1)
      .box(0,0,.028,w-.118,h-.186,.018,closet?walnut:0x657568,1);
    if(closet){
      for(let i=-10;i<=10;i++)b.box(0,i*.094,.045,w-.13,.078,.043,wood,1,0,[-.32,0,0]);
      b.cyl(-side*(w*.5-.074),-.073,.091,.014,.225,brass,11);
    }else b.ball(-side*(w*.5-.114),.058,.062,.035,.035,.035,brass);
    for(const sign of [-1,1]){
      b.cyl(side*(w*.5-.004),sign*(h*.38),.03,.012,.085,brass,11);
      b.rod([-side*(w*.5-.074),-.073+sign*.084,.032],[-side*(w*.5-.074),-.073+sign*.084,.091],.009,brass,11);
    }
    const mesh=b.pop().mesh(m);mesh.position.x=side*w;return mesh;
  });
}
function fitting(f,mat){
  const root=new T.Group(),b=new Batch();
  root.position.set(f.x,0,f.z);root.rotation.y=f.dir<0?Math.PI:0;
  if(f.kind==='drawer'){
    b.box(0,.688,0,.69,.155,.034,wood,1).box(0,.688,.02,.588,.098,.014,0x6a4931,1)
      .box(0,.615,-.21,.64,.022,.413,0x7a5b3c,1).box(0,.679,-.404,.64,.112,.023,walnut,1);
    for(const s of [-1,1])b.box(s*.316,.679,-.211,.023,.126,.41,wood,1)
      .rod([s*.087,.693,.018],[s*.087,.693,.065],.011,brass,11);
    b.rod([-.087,.693,.064],[.087,.693,.064],.011,brass,11)
      .box(-.059,.642,-.185,.266,.028,.219,0xd3c39e,14,0,[0,.11,0])
      .box(-.026,.659,-.184,.256,.005,.179,0xd7caa9,12,0,[0,-.073,0])
      .rod([.117,.641,-.08],[.224,.641,-.315],.009,0x8a4428,1);
    root.add(b.mesh(mat));
  }else if(f.kind==='tap'){
    const handle=b.box(0,0,0,.135,.022,.023,brass,11).box(0,0,0,.023,.022,.129,brass,11)
      .cyl(0,.012,0,.019,.017,0x457186,11).mesh(mat);
    handle.position.set(.151,.992,-.269);
    const water=new T.Mesh(new T.CylinderGeometry(.009,.015,.197,9),new T.MeshBasicMaterial({color:0xc4d7d8,opacity:.58,transparent:true,depthWrite:false}));
    water.position.set(0,1.003,-.01);
    const splash=new T.Mesh(new T.RingGeometry(.061,.076,26),new T.MeshBasicMaterial({color:0xb3d1cb,opacity:.47,transparent:true,depthWrite:false,side:T.DoubleSide}));
    splash.rotation.x=-Math.PI/2;splash.position.set(0,.917,-.01);
    root.add(handle,water,splash);
  }else root.add(...leaves(f,mat));
  return root;
}
export function buildHouse(l,scene,mat){
  const fixtures=l.house.fixtures.map(f=>fitting(f,mat));
  const goods=l.house.goods.map(q=>portable(q.type,mat));
  scene.add(...fixtures,...goods);return {fixtures,goods};
}
export function animateHouse(v,s,p,dt){
  const {l,house}=v,blend=v.reset||v.settings.soft?1:1-Math.exp(-dt*13);
  for(const f of l.house.fixtures){
    const root=house.fixtures[f.id],on=s.fittings[f.id],parts=root.children;
    const a=root.userData.open=(root.userData.open||0)*(1-blend)+(+on)*blend;
    if(f.kind==='tap'){
      const [handle,stream,splash]=parts;
      handle.rotation.y=a*1.24;stream.visible=splash.visible=on;
      stream.scale.x=1+.12*Math.sin(s.time*21);
      const phase=(s.time*2.1)%1;
      splash.scale.setScalar(.44+phase*1.27);splash.material.opacity=.53*(1-phase);
    }else if(f.kind==='drawer')parts[0].position.z=a*.326;
    else{parts[0].rotation.y=-a*1.518;parts[1].rotation.y=a*1.518}
  }
  for(const q of s.loose){
    const m=house.goods[q.id];
    if(q.owner){
      const buddy=s.players.find(a=>a.id===q.owner);
      m.visible=!!buddy&&buddy!==p&&!buddy.left&&!buddy.dead&&buddy.hidden===null;
      if(m.visible){
        const x=Math.sin(buddy.yaw),z=-Math.cos(buddy.yaw);
        m.position.set(buddy.x+x*.312-z*.211,buddy.crouch?.73:1.052,buddy.z+z*.312+x*.211);
        m.rotation.set(.16,-buddy.yaw,-.07);
      }
      m.userData.lerp=false;
    }else{
      m.visible=true;
      if(m.userData.lerp&&q.air)m.position.lerp(q,1-Math.exp(-dt*29));
      else m.position.set(q.x,q.y,q.z);
      m.userData.lerp=true;m.rotation.set(q.turn,q.id*.51,q.turn*.63);
    }
  }
}
