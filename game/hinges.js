// One source of geometry for the server, collision solver, scene and floor plan.
// Fractions are normalised. Room doors travel in a wall pocket, drawers on rails,
// paired cabinet doors around their own vertical hinges, never around the centre.
import {clamp,distance} from './rules.js';

export const maxArc=1.553, slideLength=2.021, extension=.326;
export const paired=f=>f.kind==='wardrobe'||f.kind==='cupboard';
export const alive=p=>!p.dead&&!p.left;
export function leaf(f,j,u,t=1){
  const width=f.w*.476,side=j?1:-1,rad=maxArc*u;
  return {x:f.x+side*f.dir*width*(1-t*Math.cos(rad)),z:f.z+f.dir*width*t*Math.sin(rad)};
}
export function panel(g,u){
  if(u===true||g.arch||u>=1)return null;
  if(!u)return g;
  const d=slideLength*u;
  if(g.alongX)return g.x0+d>=g.x1?null:{...g,x0:g.x0+d};
  return g.z0+d>=g.z1?null:{...g,z0:g.z0+d};
}
export const overlaps=(q,r,b)=>!!b&&q.x+r>b.x0&&q.x-r<b.x1&&q.z+r>b.z0&&q.z-r<b.z1;
export function segmentDistSq(p,a,b){
  const x=b.x-a.x,z=b.z-a.z,t=clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1),0,1);
  return (p.x-a.x-t*x)**2+(p.z-a.z-t*z)**2;
}
function touches(f,j,u,p,r){
  if(f.kind==='door')return overlaps(p,r,panel(f,u));
  if(f.kind==='drawer'){
    const dz=(p.z-f.z)*f.dir;
    return dz>-r&&dz<extension*u+r+.03&&Math.abs(f.x-p.x)<.346+r;
  }
  return segmentDistSq(p,leaf(f,j,u,0),leaf(f,j,u))<(r+.041)**2;
}
export function inSwing(f,p,r,angles=[1,1]){
  if(f.kind==='tap'||Math.abs(p.x-f.x)>f.w*.51+r+.08||Math.abs(p.z-f.z)>f.w*.51+r+.08)return false;
  return touches(f,0,angles[0],p,r)||paired(f)&&touches(f,1,angles[1],p,r);
}
export function crosses(a,b,c,d){
  const x=b.x-a.x,z=b.z-a.z,v=d.x-c.x,w=d.z-c.z;
  const det=x*w-z*v;if(Math.abs(det)<1e-8)return false;
  const u=((c.x-a.x)*w-(c.z-a.z)*v)/det,t=((c.x-a.x)*z-(c.z-a.z)*x)/det;
  return u>.0001&&u<.9999&&t>=-.002&&t<=1.002;
}
export function blinds(house,s,a,b,ignore=-1){
  for(const f of house.closets){
    if(f.id===ignore||Math.min(a.x,b.x)>f.x+.63||Math.max(a.x,b.x)<f.x-.63||
       Math.min(a.z,b.z)>f.z+.66||Math.max(a.z,b.z)<f.z-f.d)continue;
    const L=leaf(f,0,0,0),R=leaf(f,1,0,0),back=f.z-f.dir*f.d;
    const L0={x:L.x,z:back},R0={x:R.x,z:back},u=s.angles[f.id];
    if(crosses(a,b,L,L0)||crosses(a,b,R,R0)||crosses(a,b,L0,R0)||
        crosses(a,b,L,leaf(f,0,u[0]))||crosses(a,b,R,leaf(f,1,u[1])))return true;
  }
  return false;
}
export function inside(f,p){
  const dz=(p.z-f.z)*f.dir;
  return Math.abs(p.x-f.x)<f.w/2-.056&&dz<-.184&&dz>-f.d;
}
export function shelter(field,p){
  const f=field.l.house.closets.find(a=>inside(a,p));
  const hidden=f&&field.s.angles[f.id].every(u=>u<.031)?f.room:null;
  if(p.hidden!==hidden&&hidden!==null)
    field.tell(p,p.light||p.on?'Укрытие · X — погасить приборы':'Дверцы закрыты · E — открыть',1.8);
  p.inside=f?.id??null;p.hidden=hidden;
}
export const sliding=f=>f.kind==='door'||f.kind==='drawer';
export const canDrag=q=>!!q&&['door','closet','cupboard','drawer'].includes(q.kind);
// Pick the leaf under the actual ray. At very oblique angles use the closest visible edge.
// The gap between open leaves can still be selected on a keyboard or from inside.
export function pickLeaf(f,s,p){
  if(!paired(f))return 0;
  const dir={x:p.x+2.8*Math.sin(p.yaw),z:p.z-2.8*Math.cos(p.yaw)},parts=s.angles[f.id];
  let best=1e6,chosen=0;
  for(let j=0;j<2;j++){
    const a=leaf(f,j,parts[j],0),b=leaf(f,j,parts[j]);
    const score=crosses(p,dir,a,b)?distance(p,b)*.01:
      .1+Math.min(segmentDistSq(a,p,dir),segmentDistSq(b,p,dir))+.018*distance(p,b);
    if(score<best){best=score;chosen=j}
  }
  return chosen;
}
export function hardware(l,s,q){
  if(!canDrag(q))return null;
  if(q.kind==='door')return {...l.doors[q.id],kind:'door',radius:2.18};
  return l.house.fixtures[q.kind==='closet'?s.wardrobes[q.id]:q.id];
}
export function dragAxis(l,s,q,p){
  const f=hardware(l,s,q);if(!f)return 0;
  if(f.kind==='door')return Math.sign(f.alongX?Math.cos(p.yaw):Math.sin(p.yaw))||1;
  if(f.kind==='drawer')return 0;
  return (pickLeaf(f,s,p)?1:-1)*(inside(f,p)?-1:1);
}
function at(s,f,j){return f.kind==='door'?+s.open[f.id]:s.angles[f.id][j]}
function locked(s,p,f,j=-1){
  return s.players.some(a=>a!==p&&a.handle?.kind===f.kind&&a.handle.id===f.id&&(j===-1||a.handle.part===j));
}
function blocked(s,p,f,j,t,intrusion){
  if(!intrusion&&f.kind==='wardrobe'&&t>.03&&s.players.some(a=>a!==p&&alive(a)&&a.hidden===f.room))return true;
  if(s.players.some(a=>alive(a)&&touches(f,j,t,a,.219)))return true;
  const shadow=s.phase==='hunt'?s.figure:s.phase==='grace'?s.presence:null;
  if(shadow&&touches(f,j,t,shadow,.173))return true;
  const y=f.kind==='drawer'?.81:f.kind==='cupboard'?.85:2.49;
  return s.loose.some(q=>!q.owner&&q.y<y+.14&&touches(f,j,t,q,q.bound||.067));
}
export function sweep(s,p,f,j,goal,intrusion=false){
  const a=at(s,f,j),end=clamp(goal,0,1);
  if(Math.abs(a-end)<1e-6)return a;
  // Continuous mouse input can jump directly between the two end stops. Never tunnel
  // through a player even when the final panel would be clear of their capsule.
  const count=Math.ceil(Math.abs(end-a)*(f.kind==='door'?95:paired(f)?64:18));
  let t=a;
  for(let k=1;k<=count;k++){
    const v=k===count?end:a+(end-a)*k/count;
    if(blocked(s,p,f,j,v,intrusion))break;
    t=v;
  }
  if(f.kind==='door')s.open[f.id]=t===1?true:t===0?false:t;
  else{
    const parts=s.angles[f.id];parts[j]=t;
    s.fittings[f.id]=parts.some(u=>u>.001);
  }
  return t;
}
function notify(field,p,f,opening){
  field.event(f.kind==='door'?'door':f.kind==='drawer'?'drawer':'hinge',f,opening?'open':'close');
  if(field.s.phase==='field')field.usedProps.add(f.kind+':'+f.id);
  else if(f.kind!=='wardrobe')field.contact.distraction(f,4);
  p.pose={k:'pull',t:field.s.time};
}
export function quick(field,p,f){
  const {s}=field;
  if(locked(s,p,f))return field.tell(p,'Ручка занята напарником',1.3);
  const goal=+(f.kind==='door'?+s.open[f.id]<.5:!s.angles[f.id].some(u=>u>.03));
  const saved=f.kind==='door'?s.open[f.id]:s.angles[f.id].slice();
  for(let j=0;j<(paired(f)?2:1);j++){
    if(sweep(s,p,f,j,goal)!==goal){
      if(f.kind==='door')s.open[f.id]=saved;
      else {s.angles[f.id]=saved;s.fittings[f.id]=saved.some(n=>n>.001)}
      return field.tell(p,'Ручка заблокирована · освободите проход',1.7);
    }
  }
  notify(field,p,f,goal);shelter(field,p);
}
export function begin(field,p,q){
  if(p.handle||p.wind!=null||p.carry!=null)return;
  const {s,l}=field,f=hardware(l,s,q);
  if(!f||f.kind==='tap'||distance(f,p)>f.radius+.01)return;
  const part=pickLeaf(f,s,p);
  if(locked(s,p,f,part))return field.tell(p,'Эту ручку держит напарник',1);
  const start=at(s,f,part);
  p.handle={id:f.id,kind:f.kind,part,start,value:start};
}
export function adjust(field,p,pull){
  const h=p.handle;if(!h)return;
  const {s,l}=field;
  const f=hardware(l,s,h.kind==='wardrobe'?{kind:'closet',id:l.house.fixtures[h.id].room}:h);
  if(!f||!alive(p)||p.disconnect||distance(f,p)>f.radius+.24){
    p.handle=null;return;
  }
  const target=clamp(h.start+pull,0,1);
  h.goal=target;
  const value=sweep(s,p,f,h.part,target);
  if(!h.sound&&Math.abs(h.start-value)>.023){notify(field,p,f,value>h.start);h.sound=true}
  h.value=value;h.blocked=Math.abs(value-target)>.005;shelter(field,p);
}
export function stopGesture(p){
  if(!p)return;
  p.handle=null;p.wind=null;
}
