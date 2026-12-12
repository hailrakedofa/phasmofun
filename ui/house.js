import {kitMesh,fitKit,levelOfDetail} from './kit.js';
import * as T from 'three';
import {Batch} from './surface.js';
import {held} from './actors.js';
import {maxArc,extension} from '../game/hinges.js';
import {cargo,hull} from '../game/house.js';

const nickel=0xb7ac93,brass=0xb39860,wood=0x8a684a,iron=0x767970,walnut=0x473429;
export const types=Object.keys(cargo);
export function portable(type,mat){
  const kit=kitMesh(10+types.indexOf(type),mat);if(kit)return kit;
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
    const g=held(-1,mat);if(fitKit(g,10+types.indexOf(type),mat))return g;
    const m=portable(type,mat);
    m.position.set(.003,type==='thermos'?0:.013,-.015);
    m.rotation.y=.117;g.add(m);return g;
  });
}
function leaves(f,m){
  const closet=f.kind==='wardrobe',w=f.w*.476,h=closet?2.31:.688;
  return [-1,1].map(side=>{
    const b=new Batch();b.push(-side*w*.5,closet?1.246:.484,.015);
    const woodColor=closet?0x916c4c:0x758579;
    if(closet){
      // Separate planks rather than a solid slab behind fake vents. The narrow gaps admit
      // real light when looking out; AI still checks the angular leaf and the closed latch.
      for(const sign of [-1,1]){
        b.box(sign*(w*.5-.038),0,0,.073,h,.066,woodColor,1)
          .box(sign*(w*.5-.078),0,.021,.012,h-.146,.036,walnut,1)
          .box(0,sign*(h*.5-.062),0,w-.125,.125,.066,woodColor,1)
          .box(0,sign*(h*.5-.125),.023,w-.141,.014,.024,walnut,1);
      }
      for(let i=-11;i<=11;i++){
        const c=[0x906D4C,0x856345,0x986F4F,0x7B5843][(i+11+f.id+(side+1))%4];
        const vent=i===4||i===-2;
        b.box(0,i*.089,0,w-.142,vent?.057:.081,vent?.024:.034,c,1,0,[-.365,0,0])
          .box(0,i*.089-(vent?.023:.036),.017,w-.149,.006,.014,0x664d37,1,0,[-.365,0,0]);
      }
      const handle=-side*(w*.5-.04);
      for(const sign of [-1,1]){
        b.box(handle,-.079,sign*.034,.049,.255,.012,0x705335,11)
          .cyl(handle,-.079,sign*.082,.012,.193,brass,11)
          .cyl(handle,-.079,sign*.082,.0125,.119,0x805e41,11);
        for(const dir of [-1,1]){
          const y=-.079+dir*.093;
          b.rod([handle,y,sign*.034],[handle,y,sign*.084],.011,brass,11)
            .cyl(handle,y+.019*dir,sign*.041,.005,.005,0xb49a73,11,0,[Math.PI/2,0,0]);
        }
      }
      for(let j=0;j<6;j++){
        const x=-side*(w*.5-.013-.009*(j%3)),y=.287-.026*j;
        b.rod([x,y,-.034],[x+side*.01,y+.017,-.034],.00125,0xac9064,1);
      }
    }else{
      b.box(0,0,0,w-.009,h,.046,woodColor,1)
        .box(0,0,.028,w-.118,h-.186,.018,0x657568,1)
        .ball(-side*(w*.5-.114),.058,.062,.035,.035,.035,brass);
      for(const sign of [-1,1])b.box(sign*(w*.5-.055),0,.025,.013,h-.112,.022,0x555c4c,1)
        .box(0,sign*(h*.5-.061),.027,w-.108,.012,.02,0x98987a,1);
    }
    for(const sign of [-1,1]){
      const x=side*(w*.5-.012),y=sign*h*.387;
      b.cyl(x,y,.032,.012,.114,brass,11)
        .box(x-side*.021,y,.036,.049,.078,.007,0x856745,11);
      for(const s of [-1,1])b.cyl(x-side*.031,y+s*.022,.04,.005,.005,nickel,11,0,[Math.PI/2,0,0]);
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
    const water=new T.Mesh(new T.CylinderGeometry(.009,.014,.292,12),new T.MeshBasicMaterial({color:0xc4d7d8,opacity:.58,transparent:true,depthWrite:false}));
    water.position.set(0,.927,-.01);
    const splash=new T.Mesh(new T.RingGeometry(.061,.076,26),new T.MeshBasicMaterial({color:0xb3d1cb,opacity:.47,transparent:true,depthWrite:false,side:T.DoubleSide}));
    splash.rotation.x=-Math.PI/2;splash.position.set(0,.794,-.01);
    const spray=new T.Group();
    for(let j=0;j<7;j++){
      const drop=new T.Mesh(new T.SphereGeometry(.004+j%2*.002,6,4),water.material);
      spray.add(drop);
    }
    root.add(handle,water,splash,spray);
  }else root.add(...leaves(f,mat));
  return root;
}
export function buildHouse(l,scene,mat,tex){
  const fixtures=l.house.fixtures.map(f=>fitting(f,mat));
  const goods=l.house.goods.map(q=>portable(q.type,mat));
  const shadows=tex?goods.map(()=>{
    const v=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:tex,transparent:true,color:0x040608,depthWrite:false}));
    v.rotation.x=-Math.PI/2;return v;
  }):[];
  scene.add(...fixtures,...goods,...shadows);return {fixtures,goods,shadows};
}
export function animateHouse(v,s,p,dt){
  const {l,house}=v,blend=v.reset||v.settings.soft?1:1-Math.exp(-dt*13);
  for(const f of l.house.fixtures){
    const root=house.fixtures[f.id],on=s.fittings[f.id],parts=root.children;
    const a=root.userData.open=(root.userData.open||0)*(1-blend)+(+on)*blend;
    if(f.kind==='tap'){
      const [handle,stream,splash,spray]=parts;
      spray.visible=on;
      if(on)for(let j=0;j<spray.children.length;j++){
        const u=(s.time*3.7+j*.143)%1;
        spray.children[j].position.set(u*.13*Math.cos(j*2.41),.793+.19*u*(1-u),-.01+u*.12*Math.sin(j*2.41));
      }
      handle.rotation.y=a*1.24;stream.visible=splash.visible=on;
      stream.scale.x=1+.12*Math.sin(s.time*21);
      const phase=(s.time*2.1)%1;
      splash.scale.setScalar(.44+phase*1.27);splash.material.opacity=.53*(1-phase);
    }else{
      const u=s.angles[f.id],factor=p.handle?.id===f.id&&p.handle.kind===f.kind?1:blend;
      if(f.kind==='drawer')parts[0].position.z+=(u[0]*extension-parts[0].position.z)*factor;
      else for(let i=0;i<2;i++)parts[i].rotation.y+=((i?1:-1)*maxArc*u[i]-parts[i].rotation.y)*factor;
    }
  }
  for(const q of s.loose){
    const m=house.goods[q.id],shadow=house.shadows?.[q.id];
    const far=(q.x-p.x)**2+(q.z-p.z)**2>18;
    if(shadow){
      shadow.visible=!q.owner&&!far;
      if(shadow.visible){
        const r=hull(q.type,q.turn),lift=q.air?Math.max(0,q.y-r.h-.015):0;
        const size=(.19+2.6*r.r)*(1+lift);
        shadow.position.set(q.x,q.air?.019:Math.max(.018,q.y-r.h+.004),q.z);
        shadow.scale.set(size,size*.88,1);shadow.material.opacity=.933/(1+4.5*lift);
      }
    }
    if(q.owner){
      // The remote player's wrist owns the visible mesh; never render a second floating copy.
      m.visible=false;m.userData.lerp=false;m.userData.flight=false;
    }else{
      m.visible=true;
      if(q.air)m.userData.flight=s.time+.19;
      const k=m.userData.lerp&&s.time<m.userData.flight?1-Math.exp(-dt*29):1;
      if(k<1)m.position.lerp(q,k);
      else m.position.set(q.x,q.y,q.z);
      m.rotation.order='YXZ';m.rotation.x+=(q.turn-m.rotation.x)*k;
      m.rotation.y+=((q.heading??q.id*.51)-m.rotation.y)*k;
      m.rotation.z+=((q.roll||0)-m.rotation.z)*k;
      m.userData.lerp=true;if(m.userData.kind!==undefined)levelOfDetail(m,far);
    }
  }
}
