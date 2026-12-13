import {resetProbe} from './thermal.js';
import {inSwing,inside,overlaps,doorHits,doorLeaf,quick,stopGesture,extension} from './hinges.js';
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
// Resting dimensions of the actual PFK1 catalogue, in world coordinates. A broad
// face, not an invisible ball, settles on the floor; LCD instruments lie face up.
export const gearHull=[
  [.155,.047,.38],[.14,.047,.29],[.157,.052,.25],[.2,.051,.34],[.15,.07,.73],
  [.145,.076,.62],[.278,.033,.54],[.175,.025,.27],[.158,.047,.09],[.114,.054,.23]
].map(([r,h,mass],i)=>({r,h,mass,bounce:i===6||i===8?.095:.219,grip:.77,roll:.43,impact:i===3||i===4?'metal':'tin'}));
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
  if(p.slots?.every(n=>n!==null))return field.tell(p,'Все три места заняты · G — освободить руку',1.5);
  p.pose={k:'grab',t:field.s.time};p.carry=a.id;a.owner=p.id;
  p.stowed=p.on;p.on=false;resetProbe(field,p);p.meter=1;
  field.event('take',a);
  if(field.s.phase==='field')field.usedProps.add('object:'+a.id);
  field.tell(p,cargo[a.type].name+' в руке',1.15);
}
// A tilted cylindrical hull: height follows both end caps. A conservative circular projection
// in XZ makes side impacts deterministic even for fast, rotating or nearly horizontal flasks.
export function hull(type,turn){
  const {r,h}=typeof type==='number'?gearHull[type]:cargo[type],a=Math.abs(Math.cos(turn)),b=Math.abs(Math.sin(turn));
  return {r:Math.max(r,r*a+h*b),h:h*a+r*b};
}
function frame(p,r,b){
  return Math.abs(p.x-b.x)>b.w*.5-r-.066||p.z<b.z0+r+.071;
}
function blocked(l,s,p,r,foot,head){
  if(l.roomAt(p)===undefined&&!l.arrival?.free(p,r)||l.walls.some(b=>overlaps(p,r,b)))return true;
  for(const g of l.doors){
    if((head>2.28&&overlaps(p,r,g))||doorHits(g,s.open[g.id],p,r))return true;
  }
  for(const b of l.props){
    if(!overlaps(p,r,b)||foot>=mountHeight[b.kind]-.004)continue;
    if(b.kind!=='closet'||frame(p,r,b)||head>1.93||foot<.141)return true;
  }
  return l.house.fixtures.some(f=>foot<(f.kind==='wardrobe'?2.47:.86)&&inSwing(f,p,r,s.angles[f.id]));
}
// A forceful sweep in a hunt can slide small, settled gear along the floor.
// No teleporting through the leaf, lifting it onto a desk, or pushing a person.
// The same item id, power state and any active kit alias move together.
export function nudgeFloor(field,door,next){
  const {l,s}=field;
  let moved=false;
  const all=s.kit?[...s.loose,...s.kit]:s.loose;
  const free=q=>!q.owner&&!q.air&&q.y<.38&&(q.tool==null||q.place==='floor');
  for(const q of all){
    if(!free(q)||!doorHits(door,next,q,q.bound))continue;
    const side=door.alongX?q.x>door.x:q.z<door.z;
    const a=doorLeaf(door,+side,next,0),b=doorLeaf(door,+side,next);
    const x=b.x-a.x,z=b.z-a.z;
    const u=Math.max(0,Math.min(1,((q.x-a.x)*x+(q.z-a.z)*z)/(x*x+z*z)));
    const angle=Math.atan2(q.z-a.z-z*u,q.x-a.x-x*u);
    const r=q.bound;
    push:for(const d of [.027,.057,.087])for(const off of [0,.42,-.42,.79,-.79]){
      const to={x:q.x+d*Math.cos(angle+off),z:q.z+d*Math.sin(angle+off)};
      if(doorHits(door,next,to,r)||blocked(l,s,to,r,.015,.38)||field.outside(q)!==field.outside(to))continue;
      if(s.players.some(p=>!p.dead&&!p.left&&distance(p,to)<r+.22)||
         all.some(p=>p!==q&&free(p)&&distance(p,to)<r+p.bound))continue;
      Object.assign(q,to);
      if(q.deployed)for(const item of [s.items.book,s.items.dots,s.items.ward])
        if(item?.kitId===q.id)Object.assign(item,to);
      moved=true;break push;
    }
  }
  return moved;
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
// Resolve a real landing point on the aimed horizontal surface. The approach
// must stay on this side of every closed panel; a surface behind a wall is not
// a valid fallback. A small radial search also distributes items on death.
export function landing(field,p,a,scatter=0){
  const {l,s}=field,yaw=p.yaw||0,eye=p.crouch?1.084:1.616;
  const reach=Math.min(1.38,Math.max(.42,eye/Math.tan(Math.max(.01,-(p.pitch||0)))));
  function candidate(d,angle){
    const x=p.x+Math.sin(angle)*d,z=p.z-Math.cos(angle)*d,test={x,z,y:eye};
    if(!l.clear(p,test,s.open,s))return;
    const base=ground(l,s,test,a.r),y=base+a.h;
    if(base>eye+.05||blocked(l,s,test,a.r,base,base+2*a.h))return;
    if(s.kit?.some(q=>q.place==='floor'&&Math.abs(q.y-y)<.25&&distance(q,test)<q.bound+a.r+.014))return;
    if(s.loose.some(q=>!q.owner&&Math.abs(q.y-y)<.22&&distance(q,test)<q.bound+a.r))return;
    const abut=l.props.find(b=>overlaps(test,a.r,b)&&b.kind!=='closet');
    if(abut&&!['table','bench','desk','chest','crates','bed','chair','sofa'].includes(abut.kind))return;
    if(abut&&(x<abut.x0+a.r*.54||x>abut.x1-a.r*.54||z<abut.z0+a.r*.54||z>abut.z1-a.r*.54))return;
    // A low item cannot be placed through high furniture even on the same wall.
    for(let n=.12;n<d-.035;n+=.12){
      const q={x:p.x+Math.sin(angle)*n,z:p.z-Math.cos(angle)*n};
      const h=eye+(base-eye)*n/d;
      if(blocked(l,s,q,.028,h,h+.05))return;
    }
    return {x,z,y};
  }
  const offsets=scatter?[scatter*.68,-scatter*.68,1.6,-1.6,2.8,0]:[0,.22,-.22,.45,-.45];
  for(const delta of offsets)for(let d=reach;d>.286;d-=.088){
    const hit=candidate(d,yaw+delta);if(hit)return hit;
  }
  return null;
}
export function placeLoose(field,p){
  const q=field.s.loose[p.carry];
  if(!q||q.owner!==p.id)return;
  const a=cargo[q.type],spot=landing(field,p,a);
  if(!spot)return field.tell(p,'Здесь не поставить · освободите место',1.4);
  Object.assign(q,spot,{turn:0,heading:-p.yaw,bound:a.r,owner:null});
  p.carry=null;p.on=!!p.stowed;p.stowed=false;p.pose={k:'equip',t:field.s.time};stopGesture(p);
  field.event('drop',q);
}
export function release(field,p,toss=false,charge=.56){
  const {s,l}=field,q=s.loose[p.carry];
  if(!q||q.owner!==p.id)return;
  p.carry=null;p.on=!!p.stowed;p.stowed=false;
  p.pose={k:toss?'throw':'equip',t:s.time};stopGesture(p);
  launch(field,p,q,toss,charge);
}
export function launch(field,p,q,toss=true,charge=.56){
  const {l,s}=field,kit=q.tool!=null;
  const x=Math.sin(p.yaw),z=-Math.cos(p.yaw),pitch=p.pitch||0;
  const a=kit?gearHull[q.tool]:cargo[q.type],lift=toss?.79+.69*charge:-.21;
  const speed=toss?(3.25+5.24*charge)*Math.pow(.31/a.mass,.205):.84;
  const planar=toss?speed*Math.cos(pitch):speed;
  Object.assign(q,{x:p.x,z:p.z,y:(p.crouch?1.084:1.616)-.165,owner:null,
    turn:0,heading:-p.yaw,air:true,bound:a.r});
  // A flat, open ledger is wider than the operator capsule. Against a jamb,
  // retract it a few cm towards free space before applying the hand impulse.
  if(kit&&blocked(l,s,q,a.r,q.y-a.h,q.y+a.h)){
    retreat:for(const d of [.04,.071,.105,.15,.24,.35,.47])for(let i=0;i<16;i++){
      const angle=p.yaw+i*Math.PI/8;
      const test={x:p.x-Math.sin(angle)*d,z:p.z+Math.cos(angle)*d};
      if(blocked(l,s,test,a.r,q.y-a.h,q.y+a.h)||!l.clear(p,test,s.open,s))continue;
      q.x=test.x;q.z=test.z;break retreat;
    }
  }
  const fromX=q.x,fromZ=q.z;
  // Sweep from the eye to the actual hand. Never spawn on the far side of a wall or a leaf.
  for(let k=1;k<=9;k++){
    const test={x:fromX+(x*.29-z*.109)*k/9,z:fromZ+(z*.29+x*.109)*k/9};
    if(blocked(l,s,test,a.r,q.y-a.h,q.y+a.h))break;
    q.x=test.x;q.z=test.z;
  }
  const spin=toss?(3.4+8.3*charge)*Math.pow(.31/a.mass,.28):.32;
  field.flight.set(kit?-1-q.id:q.id,{x:x*planar+(p.vx||0)*.51,z:z*planar+(p.vz||0)*.51,
    y:lift+(toss?speed*Math.sin(pitch):0),spin,twist:spin*(q.id%2?.31:-.41),toss});
  field.event(toss?'hurl':'take',q);
}
function settle(l,s,q,v){
  // Flat bases can stand, tall bodies tip onto their side. Ease into a stable supported
  // orientation instead of snapping every throw upright or letting it jitter indefinitely.
  const kit=q.tool!=null,a=kit?gearHull[q.tool]:cargo[q.type],tilt=!!(!kit&&v.toss&&(a.h>a.r*1.37||Math.abs(Math.sin(q.turn))>.61));
  const unit=Math.PI/2,dir=Math.sin(q.turn)<0?-1:1;
  const base=tilt?dir*unit:0;
  const rest=base+Math.round((q.turn-base)/(2*Math.PI))*2*Math.PI;
  const shape=hull(q.tool??q.type,rest);
  const y=ground(l,s,q,shape.r)+shape.h;
  if(!blocked(l,s,q,shape.r,y-shape.h,y+shape.h)&&y<q.y+.22){
    q.turn=rest;q.bound=shape.r;q.y=y;
  }else{
    q.turn=Math.round(q.turn/(2*Math.PI))*2*Math.PI;
    q.bound=a.r;q.y=ground(l,s,q,a.r)+a.h;
  }
  delete q.air;
  if(kit){q.place='floor';q.turn=0}
}
export function tickHouse(field,dt){
  if(!field.flight.size)return;
  const {l,s}=field;
  for(const [id,v] of field.flight){
    const q=id<0?s.kit[-1-id]:s.loose[id],a=id<0?gearHull[q.tool]:cargo[q.type];
    const steps=Math.max(1,Math.ceil(dt*120),Math.ceil(dt*(Math.hypot(v.x,v.y,v.z)+2)/.025)),step=dt/steps;
    let force=0;
    for(let k=0;k<steps;k++){
      v.y-=9.81*step;
      const turn=q.turn+v.spin*step,shape=hull(q.tool??q.type,turn);
      let {r,h}=shape;
      // Prevent a long end cap rotating through the wall while its centre is stationary.
      if(r>q.bound&&blocked(l,s,q,r,q.y-h,q.y+h)){
        v.spin*=-.39;({r,h}=hull(q.tool??q.type,q.turn));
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
      field.contact?.distraction(q,6);
    }
  }
}
