// The authoritative equipment ledger. The position of a device is its id in this
// stable array, never the rack label or the transient belt index of its holder.
import {readProbe,resetProbe} from './thermal.js';
import {distance,gear} from './rules.js';
import {gearHull,landing,launch} from './house.js';
import {stopGesture} from './hinges.js';

const deployed={5:'dots',6:'book',7:'ward'};
const blank=()=>({on:false,meter:1,temp:null,sample:0,measured:null,radio:0,reading:'',film:5});
const stateKeys=Object.keys(blank());
export function setupKit(l,s){
  s.kit=[];
  for(const p of s.players)Object.assign(p,blank(),{slots:[null,null,null],slot:0,tool:-1});
  for(const rack of l.arrival.racks){
    const {tool,x,y,z,yaw}=rack,copies=s.players.length>1&&tool<5?2:1;
    for(let i=0;i<copies;i++)s.kit.push({id:s.kit.length,tool,owner:null,lastOwner:null,
      place:'rack',x,y,z,heading:yaw,turn:0,bound:gearHull[tool].r,...blank()});
  }
}
export function current(s,p){
  const q=s.kit?.[p.slots?.[p.slot]];
  return q?.place==='slot'&&q.owner===p.id?q:null;
}
// The in-hand UI and evidence systems read p.*. Save those live properties before
// exchanging hands or dropping a device. Values never migrate between instances.
export function syncKit(s,p){
  const q=current(s,p);if(!q||p.carry!=null)return;
  for(const k of stateKeys)q[k]=p[k];
}
function stow(field,p){
  const s=field.s,q=current(s,p);
  if(!q)return;
  syncKit(s,p);
  // Stowed sensors sleep, but remember the power switch. In particular do
  // not keep an old negative sample when the owner crosses several rooms.
  if(q.tool===0)resetProbe(field,q);
  if(q.tool===1)q.meter=1;
}
function equip(s,p,i){
  p.slot=i;
  const q=current(s,p),values=q||blank();
  p.tool=q?.tool??-1;
  for(const k of stateKeys)p[k]=values[k];
}
export function selectSlot(field,p,i){
  const {s}=field;
  if(!Number.isInteger(i)||i<0||i>2||i===p.slot)return;
  if(p.carry!=null)return field.tell(p,'Сначала E — поставить или G — бросить вещь',1.4);
  stow(field,p);equip(s,p,i);
  p.pose={k:'equip',t:s.time};field.event('switch',p);
}
export function quietKit(field,p){
  const {s}=field;
  for(const n of p.slots){
    const q=s.kit[n];if(!q||q.owner!==p.id)continue;
    q.on=false;q.meter=1;resetProbe(field,q);
  }
}
// Ray to the actual rack label or settled device. A loose horizontal tolerance
// must not let the top row steal the lower row or select through a cabinet.
export function gearTarget(l,s,p){
  if(!s.kit||p.carry!=null)return null;
  const eye=p.crouch?1.084:1.616,sy=Math.sin(p.yaw),cy=Math.cos(p.yaw);
  const sv=Math.sin(p.pitch||0),cv=Math.cos(p.pitch||0);
  let best=null,rank=Infinity;
  for(const q of s.kit){
    const rack=q.place==='rack';
    if(!rack&&q.place!=='floor')continue;
    const dx=q.x-p.x,dz=q.z-p.z,dy=q.y-eye,d=Math.hypot(dx,dy,dz);
    if(d>(rack?l.arrival.racks[q.tool].radius:2.42))continue;
    const planar=dx*sy-dz*cy,along=planar*cv+dy*sv;
    if(along<=0)continue;
    const off=Math.hypot(dx*cy+dz*sy,planar*sv-dy*cv);
    const width=rack?.206+d*.026:Math.max(q.bound,.105)+.046+d*.057;
    if(off>width||!l.clear(p,q,s.open,s))continue;
    const score=off/width+d*.04;
    if(score>=rank)continue;
    rank=score;best={kind:'kit',id:q.id,tool:q.tool,place:q.place,x:q.x,y:q.y,z:q.z};
  }
  return best;
}
export function takeKit(field,p,hit){
  const {s}=field,q=s.kit[hit.id];
  if(!q||q.owner!=null||p.carry!=null||!['rack','floor'].includes(q.place)||gearTarget(field.l,s,p)?.id!==q.id)return;
  const name=deployed[q.tool],item=name?s.items[name]:null;
  if(item?.kitId===q.id&&q.tool===6&&item.written){
    q.written=true;
    if(!p.seen.includes('w')){
      field.record(p,'w');field.tell(p,'«НЕ ОТВЕЧАЙ ЕМУ» · E — забрать планшет',2.4);return;
    }
  }
  const i=p.slots[p.slot]===null?p.slot:p.slots.indexOf(null);
  if(i<0)return field.tell(p,'Все три места заняты · G — бросить предмет',1.6);
  if(q.place==='rack'&&p.slots.some(n=>s.kit[n]?.tool===q.tool))
    return field.tell(p,'Такой прибор уже есть · второй для напарника',1.6);
  if(item?.kitId===q.id){delete s.items[name];if(name==='dots')s.grid=null}
  delete q.deployed;
  stow(field,p);
  p.slots[i]=q.id;q.owner=q.lastOwner=p.id;q.place='slot';
  equip(s,p,i);
  p.pose={k:'grab',t:s.time};field.event('take',q);
  field.tell(p,gear[q.tool][0]+' · '+p.slots.filter(n=>n!==null).length+' из 3',1.25);
}
function detach(s,p,q){
  const i=p.slots.indexOf(q.id);p.slots[i]=null;
  q.owner=null;
  if(i===p.slot)equip(s,p,p.slot);
}
function activate(field,p,q){
  const {s}=field,t=s.time,name=deployed[q.tool];
  if(!name)return;
  q.deployed=true;
  const item=s.items[name]={kitId:q.id,x:q.x,z:q.z,base:q.y-gearHull[q.tool].h,placed:t,
    hand:{x:p.x+.35*Math.sin(p.yaw)+.12*Math.cos(p.yaw),y:p.crouch?.91:1.25,
      z:p.z-.35*Math.cos(p.yaw)+.12*Math.sin(p.yaw),yaw:p.yaw}};
  if(q.tool===5){item.set=t;field.nextGrid=t+3}
  if(q.tool===6){Object.assign(item,{kind:'book',radius:2.42,written:!!q.written});field.nextPage=t+5}
}
// G preserves power but never silently deploys a passive trap. E deliberately
// installs a device; retrieving the same id removes its one active gameplay alias.
export function dropKit(field,p,toss=false){
  const {s}=field,q=current(s,p);
  if(!q||p.carry!=null||p.hidden!==null)return;
  if(!toss&&q.tool===7&&!s.charges.ward)return field.tell(p,'Печать выгорела · G — убрать',1.4);
  const spot=toss?null:landing(field,p,gearHull[q.tool]);
  if(!toss&&!spot)return field.tell(p,'Недостаточно места · отойдите от стены',1.4);
  syncKit(s,p);detach(s,p,q);stopGesture(p);
  p.pose={k:toss?'throw':'equip',t:s.time};p.cool=s.time+.23;
  if(toss){
    q.place='air';launch(field,p,q,true,.42);
  }else{
    Object.assign(q,spot,{place:'floor',turn:0,heading:-p.yaw});
    activate(field,p,q);field.event('drop',q);
    field.tell(p,gear[q.tool][0]+(q.tool<5&&q.on?' · работает':' · на месте'),1.2);
  }
}
// Used on permanent leave, death and expired reconnect only. A transient socket
// loss keeps the inventory in the same player object throughout the grace period.
export function dropAll(field,p){
  const {s}=field;if(!s.kit||!p.slots)return;
  syncKit(s,p);
  let n=0;
  for(const id of [...p.slots]){
    const q=s.kit[id];if(!q||q.owner!==p.id)continue;
    const spot=landing(field,p,gearHull[q.tool],++n);
    detach(s,p,q);
    if(spot)Object.assign(q,spot,{place:'floor',turn:0,heading:-p.yaw});
    else {q.place='air';launch(field,p,q,false,.12)}
  }
  stopGesture(p);
}
export function tickKit(field,dt){
  const {s,l}=field;if(!s.kit)return;
  for(const p of s.players)syncKit(s,p);
  for(const q of s.kit){
    if(q.place!=='floor'&&q.place!=='air')continue;
    if(q.tool===0&&q.on){
      readProbe(field,q,l.roomAt(q),dt,null);
    }
    if(q.tool!==1||!q.on)continue;
    if(field.outside(q)){q.meter=1;continue}
    let value=1;
    for(const pulse of s.signals){
      if(pulse.end>s.time&&pulse.strength>value&&distance(q,pulse)<4&&l.clear(q,pulse,s.open,s))
        value=pulse.strength;
    }
    if(q.meter!==value&&value>1){
      field.event('emf',q,String(value));
      // A chirp can lead a searching entity to the meter, never to its owner.
      field.contact.distraction(q,4);
    }
    q.meter=value;
    if(value<2)continue;
    field.objective('emf');
    if(value===5)for(const observer of field.living)
      if(!observer.disconnect&&observer.hidden===null&&!observer.seen.includes('e')&&
        distance(observer,q)<4&&l.clear(observer,q,s.open,s))field.record(observer,'e');
  }
}
