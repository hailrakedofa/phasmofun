import {distance} from './rules.js';

// Positions are shared by the authoritative simulation, scene meshes and journal plan.
// The origin of a portable object is its centre. h is half its resting height.
export const cargo={
  mug:{name:'Кружка',r:.067,h:.067,bounce:.28,impact:'porcelain'},
  flask:{name:'Стеклянный флакон',r:.052,h:.114,bounce:.23,impact:'bottle'},
  tin:{name:'Банка чая',r:.068,h:.074,bounce:.34,impact:'metal'},
  thermos:{name:'Термос',r:.066,h:.151,bounce:.3,impact:'metal'}
};
export const mountHeight={desk:.843,table:.843,sink:.89,chest:.962,bench:.5,chair:.58,bed:.69,rack:2.02,
  sofa:.91,plant:1.14,shelf:2.24,closet:2.53,fridge:2,crates:.94};
export function housePlan(l){
  const fixtures=[],goods=[];
  for(const b of l.props){
    const room=l.rooms[b.id],dir=b.z>room.z?-1:1;
    const add=(kind,y,dz=0,dx=0)=>fixtures.push({kind,id:fixtures.length,room:b.id,x:b.x+dx*dir,y,z:b.z+dz*dir,
      dir,w:b.w,d:b.d,radius:kind==='tap'?1.97:1.72});
    const item=(type,dx,dz)=>goods.push({id:goods.length,type,x:b.x+dir*dx,y:mountHeight[b.kind]+cargo[type].h+.002,z:b.z+dir*dz});
    switch(b.kind){
      case 'desk':item('mug',b.w*.32,.203);add('drawer',.683,b.d/2);break;
      case 'bench':item('thermos',.385,.056);break;
      case 'table':item('mug',-.47,.361);item('flask',.47,.361);break;
      case 'chest':item('tin',-.51,.143);break;
      case 'sink':add('tap',1.14,.01);add('cupboard',.52,b.d/2);item('flask',-.563,.104);break;
      case 'closet':add('wardrobe',1.14,b.d/2);break;
    }
  }
  return {fixtures,goods};
}
export function setupHouse(l,s){
  s.fittings=l.house.fixtures.map(()=>false);
  s.wardrobes=Object.fromEntries(l.house.fixtures.filter(f=>f.kind==='wardrobe').map(f=>[f.room,f.id]));
  s.loose=l.house.goods.map(q=>({...q,turn:0,owner:null}));
}
const overlaps=(q,r,b)=>q.x+r>b.x0&&q.x-r<b.x1&&q.z+r>b.z0&&q.z-r<b.z1;
export function inSwing(f,p,r){
  if(f.kind==='tap')return false;
  const x=Math.abs(f.x-p.x),z=(p.z-f.z)*f.dir;
  return z>-r&&(f.kind==='drawer'?x<.346+r&&z<.354+r:
    Math.abs(x-f.w*.463)<r+.065&&z<f.w*.465+r);
}
export function walkClear(l,s,p,r){
  return !l.house.fixtures.some(f=>s.fittings[f.id]&&inSwing(f,p,r));
}
export function useFixture(field,p,f){
  const {s}=field,active=s.fittings[f.id];
  if(f.kind==='wardrobe'&&s.players.some(a=>!a.left&&!a.dead&&a.hidden===f.room))
    return field.tell(p,'Занято. Не выдавайте напарника.',1.7);
  if(!active&&s.players.some(a=>!a.left&&!a.dead&&inSwing(f,a,.21)))
    return field.tell(p,'Нужно немного отойти от дверцы',1.5);
  s.fittings[f.id]=!active;
  field.event(f.kind==='tap'?active?'tapOff':'tapOn':f.kind==='drawer'?'drawer':'hinge',f,active?'close':'open');
  if(s.phase==='field')field.usedProps.add(f.kind+':'+f.id);
}
// Resolve close targets in 3D. Looking at the spout must not open the cupboard underneath.
export function houseTarget(l,s,p){
  const eye=p.crouch?1.084:1.616,sy=Math.sin(p.yaw),cy=Math.cos(p.yaw),pitch=p.pitch||0;
  let selected=null,best=Infinity;
  function test(q,reach,kind){
    const dx=q.x-p.x,dz=q.z-p.z,dy=q.y-eye;
    const horiz=Math.hypot(dx,dz),dist=Math.hypot(horiz,dy);
    if(dist>reach||!l.clear(p,q,s.open))return;
    const forward=(dx*sy-dz*cy)*Math.cos(pitch)+dy*Math.sin(pitch);
    if(forward<=0)return;
    const off=Math.hypot(dx*cy+dz*sy,(dx*sy-dz*cy)*Math.sin(pitch)-dy*Math.cos(pitch));
    const radius=kind==='loose'?.115+dist*.091:kind==='tap'?.203+dist*.085:kind==='drawer'?.247+dist*.06:.322+dist*.074;
    if(off>radius)return;
    const rank=off/radius+dist*.082+(kind==='loose'?-.22:0);
    if(rank<best){best=rank;selected={...q,kind}}
  }
  for(const q of l.house.fixtures){
    if(q.kind==='wardrobe'||(p.z-q.z)*q.dir<.13)continue;
    const target=q.kind==='drawer'&&s.fittings[q.id]?{...q,z:q.z+.326*q.dir}:q;
    test(target,q.radius,q.kind);
  }
  if(p.carry===null)for(const q of s.loose)if(!q.owner&&!q.air)test(q,2.25,'loose');
  return selected;
}
export function take(field,p,q){
  const a=field.s.loose[q.id];
  if(!a||a.owner||a.air||p.carry!==null)return;
  p.carry=a.id;a.owner=p.id;
  p.stowed=p.on;p.on=false;p.sample=0;p.meter=1;
  field.event('take',a);
  if(field.s.phase==='field')field.usedProps.add('object:'+a.id);
  field.tell(p,cargo[a.type].name+' в руке',1.15);
}
export function release(field,p,toss=false){
  const q=field.s.loose[p.carry];
  if(!q||q.owner!==p.id)return;
  const x=Math.sin(p.yaw),z=-Math.cos(p.yaw),pitch=p.pitch||0;
  p.carry=null;p.on=!!p.stowed;p.stowed=false;
  // Start at the eye rather than spawning beyond a nearby wall. Substeps carry it through the hand.
  Object.assign(q,{x:p.x,z:p.z,y:(p.crouch?1.084:1.616)-.166,owner:null,turn:0,air:true});
  const speed=toss?6.15*Math.cos(pitch):1.05;
  field.flight.set(q.id,{x:x*speed,z:z*speed,y:toss?6.15*Math.sin(pitch)+1.31:-.24,spin:toss?8.7:1.7});
  field.event(toss?'hurl':'take',q);
}
function blocked(l,s,p,r,foot){
  if(l.roomAt(p)===undefined||l.walls.some(b=>overlaps(p,r,b)))return true;
  if(l.doors.some(d=>overlaps(p,r,d)&&(!s.open[d.id]||foot>2.28)))return true;
  if(l.props.some(b=>foot<mountHeight[b.kind]-.004&&overlaps(p,r,b)))return true;
  return l.house.fixtures.some(f=>s.fittings[f.id]&&foot<(f.kind==='wardrobe'?2.47:.86)&&inSwing(f,p,r));
}
function ground(l,s,p,r){
  let y=.018;
  for(const b of l.props)if(overlaps(p,r,b))y=Math.max(y,mountHeight[b.kind]);
  for(const f of l.house.fixtures)if(s.fittings[f.id]&&inSwing(f,p,r))y=Math.max(y,f.kind==='wardrobe'?2.48:.86);
  return y;
}
export function tickHouse(field,dt){
  if(!field.flight.size)return;
  const {l,s}=field;
  for(const [id,v] of field.flight){
    const q=s.loose[id],{r,h,bounce,impact}=cargo[q.type];
    const steps=Math.max(1,Math.ceil(dt*Math.hypot(v.x,v.y,v.z)/.034)),step=dt/steps;
    let force=0;
    for(let k=0;k<steps;k++){
      v.y-=9.81*step;
      for(const axis of ['x','z']){
        const old=q[axis];q[axis]+=v[axis]*step;
        if(blocked(l,s,q,r,q.y-h)){q[axis]=old;force=Math.max(force,Math.abs(v[axis]));v[axis]*=-bounce}
      }
      const base=ground(l,s,q,r)+h;
      q.y+=v.y*step;q.turn+=v.spin*step;
      if(q.y>3.04-h){q.y=3.04-h;v.y=-Math.abs(v.y)*.35}
      if(q.y>base)continue;
      force=Math.max(force,-v.y);q.y=base;
      v.y=Math.abs(v.y)*bounce;v.x*=.61;v.z*=.61;v.spin*=.55;
      if(v.y<.28&&Math.hypot(v.x,v.z)<.41){
        field.flight.delete(id);delete q.air;q.turn=0;break;
      }
    }
    if(force>1.4&&!(v.quiet>s.time)){
      field.event('impact',q,impact);v.quiet=s.time+.12;
      if(s.phase==='hunt'&&field.g.stunned<=s.time&&!field.g.chase&&distance(field.g,q)<6)
        field.g.noise={x:q.x,z:q.z,until:s.time+1.8};
    }
  }
}
