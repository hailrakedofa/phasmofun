import {inSwing,inside,overlaps,panel,quick,stopGesture,extension} from './hinges.js';
export {inSwing} from './hinges.js';
import {distance} from './rules.js';

// Positions are shared by the authoritative simulation, scene meshes and journal plan.
// The origin of a portable object is its centre. h is half its resting height.
export const cargo={
  mug:{name:'Кружка',r:.061,h:.067,mass:.31,bounce:.24,grip:.69,roll:.48,impact:'porcelain'},
  flask:{name:'Стеклянный флакон',r:.05,h:.114,mass:.21,bounce:.22,grip:.51,roll:.71,impact:'bottle'},
  tin:{name:'Банка чая',r:.066,h:.074,mass:.16,bounce:.37,grip:.39,roll:.77,impact:'metal'},
  thermos:{name:'Термос',r:.063,h:.151,mass:.62,bounce:.29,grip:.58,roll:.56,impact:'metal'}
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
  return {fixtures,goods,closets:fixtures.filter(f=>f.kind==='wardrobe')};
}
export function setupHouse(l,s){
  s.fittings=l.house.fixtures.map(()=>false);
  s.angles=l.house.fixtures.map(f=>f.kind==='tap'?[]:f.kind==='drawer'?[0]:[0,0]);
  s.wardrobes=Object.fromEntries(l.house.fixtures.filter(f=>f.kind==='wardrobe').map(f=>[f.room,f.id]));
  s.loose=l.house.goods.map(q=>({...q,turn:0,heading:q.id*.51,bound:cargo[q.type].r,owner:null}));
}
export function walkClear(l,s,p,r){
  return !l.house.fixtures.some(f=>inSwing(f,p,r,s.angles[f.id]))&&
    !l.house.closets.some(f=>inside(f,p)&&s.players.some(a=>a.id!==p.id&&!a.dead&&!a.left&&a.inside===f.id));
}
export function useFixture(field,p,f){
  if(f.kind!=='tap')return quick(field,p,f);
  const {s}=field,active=s.fittings[f.id];
  s.fittings[f.id]=!active;p.pose={k:'pull',t:s.time};
  field.event(active?'tapOff':'tapOn',f,active?'close':'open');
  if(s.phase==='field')field.usedProps.add(f.kind+':'+f.id);
}
// Resolve close targets in 3D. Looking at the spout must not open the cupboard underneath.
export function houseTarget(l,s,p){
  const eye=p.crouch?1.084:1.616,sy=Math.sin(p.yaw),cy=Math.cos(p.yaw),pitch=p.pitch||0;
  let selected=null,best=Infinity;
  function test(q,reach,kind){
    const dx=q.x-p.x,dz=q.z-p.z,dy=q.y-eye;
    const horiz=Math.hypot(dx,dz),dist=Math.hypot(horiz,dy);
    if(dist>reach||!l.clear(p,q,s.open,s))return;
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
    const target=q.kind==='drawer'&&s.fittings[q.id]?{...q,z:q.z+extension*s.angles[q.id][0]*q.dir}:q;
    test(target,q.radius,q.kind);
  }
  if(p.carry===null)for(const q of s.loose)if(!q.owner&&!q.air)test(q,2.25,'loose');
  return selected;
}
export function take(field,p,q){
  const a=field.s.loose[q.id];
  if(!a||a.owner||a.air||p.carry!==null)return;
  p.pose={k:'grab',t:field.s.time};p.carry=a.id;a.owner=p.id;
  p.stowed=p.on;p.on=false;p.sample=0;p.meter=1;
  field.event('take',a);
  if(field.s.phase==='field')field.usedProps.add('object:'+a.id);
  field.tell(p,cargo[a.type].name+' в руке',1.15);
}
// A tilted cylindrical hull: height follows both end caps. A conservative circular projection
// in XZ makes side impacts deterministic even for fast, rotating or nearly horizontal flasks.
export function hull(type,turn){
  const {r,h}=cargo[type],a=Math.abs(Math.cos(turn)),b=Math.abs(Math.sin(turn));
  return {r:Math.max(r,r*a+h*b),h:h*a+r*b};
}
function frame(p,r,b){
  return Math.abs(p.x-b.x)>b.w*.5-r-.066||p.z<b.z0+r+.071;
}
function blocked(l,s,p,r,foot,head){
  if(l.roomAt(p)===undefined||l.walls.some(b=>overlaps(p,r,b)))return true;
  for(const g of l.doors){
    if(!overlaps(p,r,g))continue;
    if(head>2.28||overlaps(p,r,panel(g,s.open[g.id])))return true;
  }
  for(const b of l.props){
    if(!overlaps(p,r,b)||foot>=mountHeight[b.kind]-.004)continue;
    if(b.kind!=='closet'||frame(p,r,b)||head>1.93||foot<.141)return true;
  }
  return l.house.fixtures.some(f=>foot<(f.kind==='wardrobe'?2.47:.86)&&inSwing(f,p,r,s.angles[f.id]));
}
function ground(l,s,p,r){
  let y=.015;
  for(const b of l.props)if(overlaps(p,r,b)){
    const shelf=b.kind==='closet'&&!frame(p,r,b)&&p.y<1.94;
    y=Math.max(y,shelf?.146:mountHeight[b.kind]);
  }
  for(const f of l.house.fixtures)if(inSwing(f,p,r,s.angles[f.id]))y=Math.max(y,f.kind==='wardrobe'?2.48:.86);
  return y;
}
export function release(field,p,toss=false,charge=.56){
  const {s,l}=field,q=s.loose[p.carry];
  if(!q||q.owner!==p.id)return;
  const x=Math.sin(p.yaw),z=-Math.cos(p.yaw),pitch=p.pitch||0;
  const a=cargo[q.type],lift=toss?.79+.69*charge:-.21;
  const speed=toss?(3.25+5.24*charge)*Math.pow(.31/a.mass,.205):.84;
  const planar=toss?speed*Math.cos(pitch):speed;
  p.carry=null;p.on=!!p.stowed;p.stowed=false;
  p.pose={k:toss?'throw':'equip',t:s.time};stopGesture(p);
  Object.assign(q,{x:p.x,z:p.z,y:(p.crouch?1.084:1.616)-.165,owner:null,
    turn:0,heading:-p.yaw,air:true,bound:a.r});
  // Sweep from the eye to the actual hand. Never spawn on the far side of a wall or a leaf.
  for(let k=1;k<=9;k++){
    const test={x:p.x+(x*.29-z*.109)*k/9,z:p.z+(z*.29+x*.109)*k/9};
    if(blocked(l,s,test,a.r,q.y-a.h,q.y+a.h))break;
    q.x=test.x;q.z=test.z;
  }
  const spin=toss?(3.4+8.3*charge)*Math.pow(.31/a.mass,.28):.32;
  field.flight.set(q.id,{x:x*planar+(p.vx||0)*.51,z:z*planar+(p.vz||0)*.51,
    y:lift+(toss?speed*Math.sin(pitch):0),spin,twist:spin*(q.id%2?.31:-.41),toss});
  field.event(toss?'hurl':'take',q);
}
function settle(l,s,q,v){
  // Flat bases can stand, tall bodies tip onto their side. Ease into a stable supported
  // orientation instead of snapping every throw upright or letting it jitter indefinitely.
  const a=cargo[q.type],tilt=!!(v.toss&&(a.h>a.r*1.37||Math.abs(Math.sin(q.turn))>.61));
  const unit=Math.PI/2,dir=Math.sin(q.turn)<0?-1:1;
  const base=tilt?dir*unit:0;
  const rest=base+Math.round((q.turn-base)/(2*Math.PI))*2*Math.PI;
  const shape=hull(q.type,rest);
  const y=ground(l,s,q,shape.r)+shape.h;
  if(!blocked(l,s,q,shape.r,y-shape.h,y+shape.h)&&y<q.y+.22){
    q.turn=rest;q.bound=shape.r;q.y=y;
  }else{
    q.turn=Math.round(q.turn/(2*Math.PI))*2*Math.PI;
    q.bound=a.r;q.y=ground(l,s,q,a.r)+a.h;
  }
  delete q.air;
}
export function tickHouse(field,dt){
  if(!field.flight.size)return;
  const {l,s}=field;
  for(const [id,v] of field.flight){
    const q=s.loose[id],a=cargo[q.type];
    const steps=Math.max(1,Math.ceil(dt*120),Math.ceil(dt*(Math.hypot(v.x,v.y,v.z)+2)/.025)),step=dt/steps;
    let force=0;
    for(let k=0;k<steps;k++){
      v.y-=9.81*step;
      const turn=q.turn+v.spin*step,shape=hull(q.type,turn);
      let {r,h}=shape;
      // Prevent a long end cap rotating through the wall while its centre is stationary.
      if(r>q.bound&&blocked(l,s,q,r,q.y-h,q.y+h)){
        v.spin*=-.39;({r,h}=hull(q.type,q.turn));
      }else q.turn=turn;
      q.bound=r;q.heading+=v.twist*step;
      for(const axis of ['x','z']){
        const old=q[axis];q[axis]+=v[axis]*step;
        if(!blocked(l,s,q,r,q.y-h,q.y+h))continue;
        q[axis]=old;force=Math.max(force,Math.abs(v[axis]));
        v[axis]*=-a.bounce;v.twist*=.71;v.spin*=-.68;
      }
      const base=ground(l,s,q,r)+h;
      q.y+=v.y*step;
      if(q.y>3.04-h){q.y=3.04-h;v.y=-Math.abs(v.y)*.35}
      if(q.y>base)continue;
      const impact=Math.max(0,-v.y);
      force=Math.max(force,impact);q.y=base;
      const friction=impact>.55?1-a.grip*.63:Math.exp(-step*(2.5+6*a.grip));
      v.x*=friction;v.z*=friction;v.twist*=friction;
      v.spin*=impact>.55?a.roll:Math.exp(-step*5.2);
      v.y=impact>.49?impact*a.bounce:0;
      if(v.y<.25&&Math.hypot(v.x,v.z)<.25&&Math.abs(v.spin)<1.2){
        settle(l,s,q,v);field.flight.delete(id);break;
      }
    }
    if(force>1.4&&!(v.quiet>s.time)){
      field.event('impact',q,a.impact);v.quiet=s.time+.12;
      if(s.phase==='hunt'&&field.g.stunned<=s.time&&!field.g.chase&&distance(field.g,q)<6)
        field.g.noise={x:q.x,z:q.z,until:s.time+1.8};
    }
  }
}
