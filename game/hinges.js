// One source of geometry for the server, collision solver, scene and floor plan.
// Each portal is a pair of linked timber leaves. Cabinet leaves can be grabbed
// separately. Only drawers translate. Distances and collision tests are in metres.
import {clamp,distance} from './rules.js';

export const maxArc=1.553, jamb=.892, extension=.326;
export const paired=f=>f.kind==='wardrobe'||f.kind==='cupboard';
export const alive=p=>!p.dead&&!p.left;
export function leaf(f,j,u,t=1){
  const width=f.w*.476,side=j?1:-1,rad=maxArc*u;
  return {x:f.x+side*f.dir*width*(1-t*Math.cos(rad)),z:f.z+f.dir*width*t*Math.sin(rad)};
}
export const swingSign=g=>g.exterior?-1:1;
// Hinges are inset from the stone opening to the inner edge of its timber casing.
// Coordinates match Three's Y rotation: local +X runs towards -Z on lateral walls.
export function doorLeaf(g,j,u,t=1){
  const c=maxArc*(+u||0),a=(j?1:-1)*jamb*(1-t*Math.cos(c)),b=swingSign(g)*jamb*t*Math.sin(c);
  return {x:g.x+(g.alongX?a:b),z:g.z+(g.alongX?b:-a)};
}
const thickness=.073;
export function doorHits(g,u,p,r){
  if(g.arch||Math.abs(p.x-g.x)>jamb+r+thickness||Math.abs(p.z-g.z)>jamb+r+thickness)return false;
  if(!u)return segmentDistSq(p,doorLeaf(g,0,0,0),doorLeaf(g,1,0,0))<(r+thickness)**2;
  for(let j=0;j<2;j++)if(segmentDistSq(p,doorLeaf(g,j,u,0),doorLeaf(g,j,u))<(r+thickness)**2)return true;
  return false;
}
export function doorCuts(g,u,a,b){
  if(g.arch||Math.min(a.x,b.x)>g.x+1||Math.max(a.x,b.x)<g.x-1||
     Math.min(a.z,b.z)>g.z+1||Math.max(a.z,b.z)<g.z-1)return false;
  for(let j=0;j<2;j++){
    const l=doorLeaf(g,j,u,0),r=doorLeaf(g,j,u);
    if(crosses(a,b,l,r)||segmentDistSq(l,a,b)<thickness**2||segmentDistSq(r,a,b)<thickness**2||
      segmentDistSq(a,l,r)<thickness**2||segmentDistSq(b,l,r)<thickness**2)return true;
  }
  return false;
}
// Test actual leaves, not the now vacant centre of the doorway. A narrow
// margin around a handle allows grabbing an edge-on panel while walking.
export function doorTarget(l,s,p,g){
  if(g.arch||distance(g,p)>3.26)return null;
  const dx=Math.sin(p.yaw),dz=-Math.cos(p.yaw),eye=p.crouch?1.084:1.616;
  const ray={x:p.x+2.22*dx,z:p.z+2.22*dz},u=s.open[g.id];
  let best=null;
  for(let j=0;j<2;j++){
    const a=doorLeaf(g,j,u,0),b=doorLeaf(g,j,u);
    const ax=b.x-a.x,az=b.z-a.z,cross=ax*dz-az*dx;
    let t=Math.abs(cross)<.00001?1:clamp(((p.x-a.x)*dz-(p.z-a.z)*dx)/cross,0,1);
    const h=doorLeaf(g,j,u,.88);
    if((t===0||t===1)&&segmentDistSq(h,p,ray)<.17**2)t=.88;
    const target=doorLeaf(g,j,u,t),x=target.x-p.x,z=target.z-p.z;
    const forward=x*dx+z*dz,off=Math.abs(x*dz-z*dx),y=eye+forward*Math.tan(p.pitch||0);
    if(forward<.02||off>(u>0&&u<.56?.335:.176)||distance(target,p)>2.18||y<.16||y>2.36)continue;
    if(!l.clear(p,target,s.open,s,-1,g.id))continue;
    const score=off*4+forward*.19+Math.abs(1.14-y)*.2;
    if(!best||score<best.score)best={...g,kind:'door',part:j,radius:2.18,score};
  }
  return best;
}
export const overlaps=(q,r,b)=>!!b&&q.x+r>b.x0&&q.x-r<b.x1&&q.z+r>b.z0&&q.z-r<b.z1;
export function segmentDistSq(p,a,b){
  const x=b.x-a.x,z=b.z-a.z,t=clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1),0,1);
  return (p.x-a.x-t*x)**2+(p.z-a.z-t*z)**2;
}
function touches(f,j,u,p,r){
  if(f.kind==='door')return doorHits(f,u,p,r);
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
  if(f.kind==='door'){
    const approach=f.alongX?Math.cos(p.yaw): -Math.sin(p.yaw);
    return (q.part?1:-1)*(Math.sign(approach)||1)*swingSign(f);
  }
  if(f.kind==='drawer')return 0;
  return (pickLeaf(f,s,p)?1:-1)*(inside(f,p)?-1:1);
}
function at(s,f,j){return f.kind==='door'?+s.open[f.id]:s.angles[f.id][j]}
function locked(s,p,f,j=-1){
  return s.players.some(a=>a!==p&&a.handle?.kind===f.kind&&a.handle.id===f.id&&(j===-1||a.handle.part===j));
}
function blocked(s,p,f,j,t,intrusion){
  if(!intrusion&&f.kind==='wardrobe'&&t>.03&&s.players.some(a=>a!==p&&alive(a)&&a.hidden===f.room))return true;
  if(s.players.some(a=>alive(a)&&touches(f,j,t,a,.22)))return true;
  const shadow=s.phase==='hunt'?s.figure:s.phase==='grace'?s.presence:null;
  if(shadow&&touches(f,j,t,shadow,.173))return true;
  const y=f.kind==='drawer'?.81:f.kind==='cupboard'?.85:2.49;
  return s.loose.some(q=>!q.owner&&q.y<y+.14&&touches(f,j,t,q,q.bound||.067))||
    s.kit?.some(q=>(q.place==='air'||q.place==='floor')&&q.y<y+.17&&touches(f,j,t,q,q.bound||.1));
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
  if(f.exterior&&s.phase!=='field')return field.tell(p,'Вход заперт до конца охоты',1.4);
  if(locked(s,p,f))return field.tell(p,'Ручка занята напарником',1.3);
  const goal=+(f.kind==='door'?+s.open[f.id]<.56:!s.angles[f.id].some(u=>u>.03));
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
  if(!f||f.kind==='tap'||(f.kind!=='door'&&distance(f,p)>f.radius+.01))return;
  if(f.exterior&&s.phase!=='field')return field.tell(p,'Вход заперт до конца охоты',1.4);
  const part=f.kind==='door'?q.part??0:pickLeaf(f,s,p);
  if(locked(s,p,f,f.kind==='door'?-1:part))return field.tell(p,'Эту ручку держит напарник',1);
  const start=at(s,f,part);
  p.handle={id:f.id,kind:f.kind,part,start,value:start};
}
export function adjust(field,p,pull){
  const h=p.handle;if(!h)return;
  const {s,l}=field;
  const f=hardware(l,s,h.kind==='wardrobe'?{kind:'closet',id:l.house.fixtures[h.id].room}:h);
  const near=f?.kind==='door'?doorLeaf(f,h.part,h.value,.77):f;
  if(!f||!alive(p)||p.disconnect||distance(near,p)>f.radius+.24||
    f.exterior&&s.phase!=='field'||!l.clear(p,near,s.open,s,f.kind==='wardrobe'?f.id:-1,f.kind==='door'?f.id:-1)){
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
