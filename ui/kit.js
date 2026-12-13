// PFK1: original Blender meshes, two levels of detail, one grip pivot per model.
// Geometry is shared across field items and actors. No runtime model parser or network CDN.
import * as T from 'three';
const sizes=[111,111,94,119,178,200,253,166,55,106,115,97,123,116,224,116,94,102,170,106];
export const gearBank={models:[],economy:false};
export function unpackKit(bytes,economy=false){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(view.getUint32(0)!==0x50464b31)throw Error('Bad field-kit signature');
  const start=8+view.getUint32(4,true);
  if(start>12000||start>bytes.length)throw Error('Bad field-kit header');
  const header=JSON.parse(new TextDecoder().decode(bytes.subarray(8,start)));
  const models=[[],[]];
  for(const [i,low,part,offset,n,m]of header){
    if(!sizes[i]||!models[low]||![0,1].includes(part)||n>65535||m%3||offset<0||start+offset+n*14+m*2>bytes.length)throw Error('Invalid field-kit record');
    const pos=new Float32Array(n*3),norm=new Int8Array(n*3),tone=new Uint8Array(n*3);
    const style=new Float32Array(n*3),uv=new Float32Array(n*2);
    let at=start+offset;
    for(let j=0;j<n;j++,at+=14){
      const k=j*3;
      for(let a=0;a<3;a++){
        pos[k+a]=view.getInt16(at+a*2,true)*.00001;
        norm[k+a]=view.getInt8(at+6+a);tone[k+a]=bytes[at+9+a];
      }
      style[k]=bytes[at+12];style[k+1]=bytes[at+13]*.01;style[k+2]=3;
      uv[j*2]=.5+(Math.abs(norm[k])>99?pos[k+2]:pos[k])*3.4;
      uv[j*2+1]=.5+(Math.abs(norm[k+1])>90?pos[k+2]:pos[k+1])*3.4;
    }
    const idx=new Uint16Array(m);
    for(let j=0;j<m;j++,at+=2){
      idx[j]=view.getUint16(at,true);
      if(idx[j]>=n)throw Error('Field-kit vertex out of range');
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(pos,3));
    geo.setAttribute('normal',new T.BufferAttribute(norm,3,true));
    geo.setAttribute('uv',new T.BufferAttribute(uv,2));
    geo.setAttribute('tone',new T.BufferAttribute(tone,3,true));
    geo.setAttribute('style',new T.BufferAttribute(style,3));
    geo.setIndex(new T.BufferAttribute(idx,1));geo.computeBoundingSphere();
    geo.userData.catalog=true;
    (models[low][i]??=[])[part]=geo;
  }
  for(let i=0;i<sizes.length;i++)for(const lod of models)if(!lod[i]?.[0])throw Error('Missing field-kit model '+i);
  gearBank.models=models;gearBank.economy=!!economy;return models;
}
export function kitMesh(id,mat,{grip=false,far=false}={}){
  const set=gearBank.models[+(far||gearBank.economy)]?.[id];
  if(!set)return null;
  const g=new T.Group();g.name='kit-'+id;
  g.userData.kind=id;
  for(const [k,geo]of set.entries()){
    const m=new T.Mesh(geo,mat);m.name=k?'moving':'shell';g.add(m);
    if(k)g.userData.moving=m;
  }
  if(grip){
    if(id===2)g.rotation.x=-.41;
    if(id===5||id===6||id===7){
      g.rotation.x=.925;g.position.set(-.021,-.039,-.035);g.scale.setScalar(id===6?.57:.75);
    }
    if(id>=10){g.position.set(.003,id===13?0:.013,-.015);g.rotation.y=.11}
  }
  return g;
}
export function levelOfDetail(g,far){
  if(!g||g.userData.far===far)return;
  const lod=gearBank.models[+(far||gearBank.economy)]?.[g.userData.kind];if(!lod)return;
  // The fallback surface bakes per-vertex colours into a private copy.
  // Swapping in the unpainted LOD would turn these props pitch black.
  if(g.children[0].material?.vertexColors&&!lod[0].attributes.color)return;
  g.userData.far=far;
  g.children[0].geometry=lod[0];
  if(g.userData.moving)g.userData.moving.geometry=lod[1];
}
export function gloveFor(i){
  return i===-2?19:i===4?18:i===2||i===8?16:i>=5&&i<=7?17:15;
}
function plate(g,w,h,x,y,z,back=false){
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=220;
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));
  plane.position.set(x,y,z);plane.rotation.y=back?Math.PI:0;g.add(plane);
  return {tex,ctx:canvas.getContext('2d'),prev:'',plane};
}
function insignia(g,i,remote){
  const labels=['ТМ · 04','ПОЛЕ 5','ЛУЧ','РП · 87','ВИДЕО','СЕТКА','ЖУРНАЛ','ПЕЧАТЬ','ТРАВЫ','СОЛЬ','','КАПЛИ','ЧАЙ',''];
  if(!labels[i])return;
  let d;
  if(i===9||i===11||i===12){
    const h=plate(g,i===9?.063:.061,i===9?.061:.043,0,i===9?.021:i===11?-.033:-.006,
      (remote?-1:1)*[.0545,0,.0494,.063][i-9],remote);
    d=h;
  }else if(i===0||i===1||i===3){
    d=remote?plate(g,.067,.027,0,-.009,-.0439, true):plate(g,.067,.009,0,-.068,.0376);
  }
  if(!d)return;
  const c=d.ctx;
  c.fillStyle=i===12?'#e5d195':i>=9?'#d7c49a':'#282c29';c.fillRect(0,0,384,220);
  c.fillStyle=i>=9?'#452d21':'#e4dabc';c.textAlign='center';
  c.font='bold '+(i>=9?'76':'137')+'px monospace';c.fillText(labels[i],192,i>=9?135:156,315);
  if(i>=9){
    c.strokeStyle='#7a422a';c.lineWidth=6;c.strokeRect(13,11,358,198);
    c.font='28px monospace';c.fillText(i===9?'КАМЕННАЯ':i===11?'50 мл':'ЛИСТОВОЙ',192,53);
    c.fillRect(62,159,255,3);c.font='bold 24px monospace';c.fillText('№ 04  •  1984',192,191);
  }
  d.plane.material.color.setScalar(remote?.36:.82);d.tex.needsUpdate=true;
}
export function fitKit(group,i,mat,remote=false){
  const kit=kitMesh(i,mat,{grip:true,far:remote});
  if(!kit)return false;
  group.userData.kit=kit;group.add(kit);
  if(typeof document==='undefined')return true;
  if([0,1,3,4].includes(i)){
    const cam=i===4,w=sizes[i]/1000;
    const d=plate(kit,cam?.144:w*.804,cam?.074:.062,0,cam?.004:.038,.0463);
    d.i=i;d.leds=[];group.userData.display=d;
    if(i===1)for(let k=0;k<5;k++){
      const color=[0x89b79c,0xc1c787,0xd5af6c,0xc67b46,0xd34f32][k];
      const led=new T.Mesh(new T.BoxGeometry(.011,.009,.003),new T.MeshBasicMaterial({color}));
      led.position.set((k-2)*.017,.095,.0442);led.userData.color=color;kit.add(led);d.leds.push(led);
    }
  }
  insignia(kit,i,remote);
  return true;
}
// All pose phases use server time in multiplayer. No per-client item selection or throw impulse.
export function motion(p,time,soft=false){
  const a=p.pose,age=a?Math.max(0,time-a.t):10;
  const arc=dur=>age>=dur?0:Math.sin(Math.PI*age/dur);
  const charge=p.wind==null?0:Math.min(1,(time-p.wind)/.87);
  const use=a?.k==='use'?arc([.45,.32,.43,.57,.33,.61,.64,.7,.87,.84][p.tool]):0;
  const throwing=a?.k==='throw',placing=a?.placed&&[5,6,7].includes(p.tool);
  const hand=a?.k==='grab'||a?.k==='equip'?Math.max(0,1-age/.28)**2:
    throwing&&age>=.25?Math.max(0,1-(age-.25)/.22)**2:0;
  const recoil=a?.k==='throw'?arc(.34):0,interact=p.handle?1:a?.k==='pull'?arc(.31):0;
  const gain=soft?.22:1;
  return {use,empty:throwing&&age<.25||!!placing&&age>.16&&age<.57,recoil,interact,raise:gain*(-.126*hand-.08*interact+.045*charge+.045*recoil+use*(p.tool>=5&&p.tool!==8?-.064:.019)),
    advance:gain*(.132*charge-.113*recoil-(p.tool>=5&&p.tool<8?.117:0)*use),
    pitch:gain*(.49*charge-.58*recoil-(p.tool===9?1.37:p.tool===8?.36:p.tool===4?.1:p.tool>=5?.42:-.095)*use-.29*hand),
    roll:gain*(.21*hand+.11*charge+(p.tool===9?.54:p.tool===8?-.31:.062)*use)};
}
export function movePart(g,pose,p,t){
  const thumb=g?.userData.glove?.userData.moving;
  if(thumb){
    const w=pose.use*(p.tool<=3?1:p.tool===4?.37:0);
    thumb.position.set(w*.008,w*.013,w*.001);thumb.rotation.x=-w*.12;
  }
  const kit=g?.userData.kit,m=kit?.userData.moving;if(!m)return;
  const i=kit.userData.kind,u=pose.use;
  if(i===0||i===1||i===2||i===3)m.position.z=-.0038*u;
  if(i===4)m.position.y=-.0045*u;
  if(i===5)m.rotation.y=t*.8+u*1.72;
  if(i===6)m.rotation.z=.008+u*.56;
  if(i===7)m.rotation.y=u*2.48;
  if(i===8)m.visible=!!(t-p.pose?.t<2.8&&p.pose?.lit);
  if(i===9){m.rotation.y=u*1.37;m.position.y=.008*u}
}
