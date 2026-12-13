// Ground displays and lamps consume the same server object as a held reader.
// The rack and the active tablet / seal / projector have their own renderers.
import * as T from 'three';
import {fitKit,levelOfDetail} from './kit.js';
import {held} from './actors.js';
import {dressFallback} from './render-check.js';
import {gearHull} from '../game/house.js';

function create(view,q){
  const {mat,scene,tex,check}=view;
  let model=new T.Group();
  if(!fitKit(model,q.tool,mat))model=held(q.tool,mat,true);
  const kit=model.userData.kit;
  if(kit){kit.rotation.set(0,0,0);kit.position.set(0,0,0);kit.scale.setScalar(1)}
  const pivot=new T.Group(),flat=[0,1,2,3,8,9].includes(q.tool);
  // Match the base orientation used for the swept body, LCD visible from above.
  model.rotation.x=flat?-Math.PI/2:0;
  const bounds=new T.Box3().setFromObject(model);
  const centre=bounds.getCenter(new T.Vector3());model.position.sub(centre);
  model.traverse(m=>{if(m.material===mat)m.layers.enable(2)});
  if(check?.safe)dressFallback(model,mat,check.surface);
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    color:0x100d09,map:tex,transparent:true,opacity:.9,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;
  const status=q.tool===1||q.tool===2?new T.Sprite(new T.SpriteMaterial({
    map:tex,transparent:true,depthWrite:false,blending:T.AdditiveBlending})):null;
  if(status){status.position.set(0,.057,-.034);status.scale.setScalar(.23);pivot.add(status)}
  pivot.name='equipment-'+q.id;pivot.add(model);scene.add(pivot,shadow);
  return {model,shadow,pivot,status};
}
export function drawKit(view,s,p,dt,meter){
  if(!s.kit)return;
  const entries=view.fieldKit;
  for(const q of s.kit){
    const show=q.place==='air'||q.place==='floor'&&(!q.deployed||q.tool===7&&!s.charges.ward);
    let entry=entries[q.id];
    if(!show){
      if(entry){entry.pivot.visible=entry.shadow.visible=false;entry.lerp=false}
      continue;
    }
    if(!entry)entry=entries[q.id]=create(view,q);
    const {pivot,model,status,shadow}=entry;
    pivot.visible=true;
    if(q.place==='air')entry.landed=s.time+.14;
    const blend=entry.lerp&&s.time<entry.landed?1-Math.exp(-dt*34):1;
    if(blend===1)pivot.position.set(q.x,q.y,q.z);else pivot.position.lerp(q,blend);
    pivot.rotation.order='YXZ';
    const angle=q.turn-pivot.rotation.x;
    pivot.rotation.x+=Math.atan2(Math.sin(angle),Math.cos(angle))*blend;
    pivot.rotation.y+=(q.heading-pivot.rotation.y)*blend;
    entry.lerp=true;
    const far=(q.x-p.x)**2+(q.z-p.z)**2>18;
    levelOfDetail(model.userData.kit,far);meter(model,q,q.tool,s.time);
    if(status){
      status.visible=q.on;status.material.color.setHex(q.tool===2?0x7954f0:
        q.meter===5?0xff291c:q.meter>=3?0xffb531:0x7dffb3);
      status.material.opacity=q.tool===2?.33:q.meter>1?.37+.11*Math.sin(s.time*18):.07;
    }
    shadow.visible=!far&&q.place==='floor';
    if(shadow.visible){
      shadow.position.set(q.x,q.y-gearHull[q.tool].h+.003,q.z);
      shadow.scale.set(q.bound*3.35,q.bound*3.35,1);
    }
  }
}
