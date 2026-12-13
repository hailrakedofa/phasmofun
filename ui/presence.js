import * as T from 'three';
import {clamp,distance} from '../game/rules.js';
import {halo} from './world.js';

// One contact shadow, six wisps and ten pooled prints. No per-frame mesh allocation.
function sole(){
  const c=document.createElement('canvas');c.width=96;c.height=188;
  const a=c.getContext('2d');a.fillStyle='#9fdcef';
  for(const [x,y,w,h] of [[42,133,23,32],[55,94,17,35],[46,61,32,32],
    [23,25,9,13],[40,20,7,11],[55,22,6,9],[67,28,5,8],[78,37,4,7]]){
    a.beginPath();a.ellipse(x,y,w,h,0,0,Math.PI*2);a.fill();
  }
  for(let i=1;i<540;i++)a.clearRect((i*409)%93,(i*i*23)%187,1+i%4,2);
  return new T.CanvasTexture(c);
}
export function setupPresence(v){
  const sc=v.scene;
  v.skin=[null,new T.MeshBasicMaterial({color:0x100f11}),
    new T.MeshBasicMaterial({color:0x8ba6a8,transparent:true,opacity:.23,depthWrite:false})];
  v.sleeve=new T.Mesh(new T.PlaneGeometry(1.38,1.13),new T.MeshBasicMaterial({
    map:v.tex,color:0x000202,transparent:true,opacity:.91,depthWrite:false}));
  v.sleeve.rotation.x=-Math.PI/2;sc.add(v.sleeve);
  v.gasp=Array.from({length:6},()=>halo(v.tex,0,0,0,0xc6d5d4,1,.13));sc.add(...v.gasp);
  const ink=sole();
  v.trail=Array.from({length:10},()=>{
    const n=new T.Mesh(new T.PlaneGeometry(.132,.227),new T.MeshBasicMaterial({map:ink,transparent:true,depthWrite:false}));
    n.rotation.order='YXZ';n.rotation.x=-Math.PI/2;sc.add(n);return n;
  });
}
export function present(v,s,p,u,dt,soft,loss){
  const t=s.time,figure=s.figure,hunting=s.phase==='hunt',m=s.presence;
  const q=loss?{...p.loss,form:0,yaw:Math.atan2(p.x-p.loss.x,p.loss.z-p.z),visible:true,still:true}:figure;
  const g=v.body=v.models[q?.shape??s.shape];
  for(const n of v.models)n.visible=n===g&&!!q?.visible;
  v.sleeve.visible=g.visible;
  if(q){
    const family=q.form||0;
    if(g.userData.family!==family||g.userData.recovery!==!!v.check?.safe){
      const mat=v.skin[family]||(v.check?.safe?v.check.surface:v.mat);
      g.traverse(node=>{if(node.isMesh){node.material=mat;node.layers[family===2?'disable':'enable'](2)}});
      g.userData.family=family;g.userData.recovery=!!v.check?.safe;
    }
    const next=q.still||soft?0:q.plant??Math.sin((q.gait||0)*3.79);
    // Keep the swing in phase across invisible frames and 15 Hz snapshots,
    // including the first planted foot after a stationary opening.
    const old=v.lastGhost?.mesh===g?v.lastGhost.weight:next;
    const walk=soft||loss?0:old+(next-old)*(1-Math.exp(-dt*33));
    const restless=soft?0:Math.tanh(5*Math.sin(t*1.37+.33*Math.cos(t*2.24)));
    const gait=!!q.stunned,reach=loss?clamp(loss/.49,0,1):
      q.stunned?0:hunting||m?.mode==='approach'?clamp((2.45-distance(p,q))*.61,0,1):0;
    const lean=m?.mode==='choir'?-.21:0;
    const angle=Math.PI-(q.yaw||0);
    const aim=loss?Math.atan2(p.x-q.x,p.z-q.z):angle;
    const warp=!v.lastGhost||distance(v.lastGhost,q)>1.3||g!==v.lastGhost.mesh;
    const amt=warp||loss?1:1-Math.exp(-dt*24);
    g.position.x+=(q.x-g.position.x)*amt;g.position.z+=(q.z-g.position.z)*amt;
    const planted=Math.abs(walk);
    g.position.y=.009+(q.still?0:(1-planted)*.023)+(gait?.014:0);
    const diff=aim-g.rotation.y;
    g.rotation.order='YXZ';
    g.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*(warp||loss?1:1-Math.exp(-dt*10));
    g.rotation.x=gait?.241:.027+.047*reach;
    g.rotation.z=gait?.177:.035*walk;
    g.userData.head.rotation.set((gait?.56:hunting?.054:.183)+walk*.062+lean-.093*reach,
      .16*restless,-.17-.111*restless);
    const syllable=soft?.15:Math.pow(.5+.5*Math.sin(t*8.4+Math.cos(t*3.2)),2);
    g.userData.lip.position.y=-(m?.mode==='choir'?.0044:.0018)*syllable;
    for(const arm of g.userData.arms){
      const sign=arm.userData.side;
      arm.rotation.set(-1.44*reach*(sign>0?.86:1)+sign*walk*.29+.14*restless,
        -.18*sign*reach,sign*(.018+.053*reach));
    }
    for(const leg of g.userData.legs){
      const flex=leg.userData.side*walk;
      leg.rotation.x=-flex*(flex<0?.402:.347);
      leg.rotation.z=.025*flex;
    }
    v.lastGhost={mesh:g,x:q.x,z:q.z,weight:walk};
    v.sleeve.position.set(g.position.x,.022,g.position.z);
    u.ether.value.set(q.x,1.3,q.z);
    u.pulse.value=g.visible?(family===1?.18:.74)*(soft?.81:q.rim??1):0;
  }else v.lastGhost=null;
  const fog=m?.mode==='air'?m:s.mist;
  for(let i=0;i<v.gasp.length;i++){
    const a=v.gasp[i];a.visible=!!fog;
    if(!a.visible)continue;
    const moving=m===fog,life=moving?1:clamp(1-(t-fog.at)/1.4,0,1);
    const h=(i*.351+t*.54)%1,x=moving?.41:.18;
    a.position.set(fog.x+x*Math.sin(7*i+t),1.25+.47*h+.064*Math.cos(i+t),fog.z+x*Math.cos(3*i+t));
    a.scale.setScalar((.41+.57*h)*(moving?1.3:1));a.material.opacity=(moving?.196:.116)*life*Math.sin(h*3.14);
  }
  for(let i=0;i<v.trail.length;i++){
    const a=v.trail[i],e=s.tracks[i];
    a.visible=!!e&&u.uvLight.value>0&&distance(p,e)<3.08&&v.l.clear(p,e,s.open,s);
    if(!a.visible)continue;
    a.position.set(e.x,.023,e.z);a.scale.x=e.side;a.rotation.y=-e.a;
    a.material.opacity=.79*clamp((e.until-t)/1.5,0,1);
  }
}
