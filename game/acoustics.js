// Shared, deterministic model of the acoustic evidence. Distances are game metres.
// Sight, the pursuer's perception and the mix heard by the player are deliberately separate.
import {distance,clamp} from './rules.js';
import {route} from './map.js';
import {inside} from './hinges.js';

export const stepInterval=(speed,random)=>1/Math.max(.4,speed)-.1+.05*random();
export const stride=p=>p.crouch?.68:p.run?.4:.55;
export function footRadius(p,listener){
  const i=p.crouch?0:p.run?2:1;
  return (listener===28?[10,15,30]:[2.5,5,7.5])[i];
}
export function surface(l,p){
  const r=l.rooms[l.roomAt(p)];if(!r)return l.arrival?.zone(p)==='van'?'vinyl':'concrete';
  if('FC'.includes(r.type))return 'tile';
  if(l.map.year===1971)return 'concrete';
  if(l.map.year===1963)return 'vinyl';
  if('BHL'.includes(r.type)&&Math.abs(p.x-r.x-.097)<1.05&&Math.abs(p.z-r.z-.044)<1.51)return 'rug';
  return 'wood';
}
const loudness={
  wood:[.10,.30,.4,.5],rug:[.1,.1,.3,.3],tile:[.19,.27,.53,.41],
  concrete:[.4,.3,1,.7],vinyl:[.075,.085,.15,.2]
};
export function footGain(floor,actor,mode){
  return loudness[floor][actor==='foot'?(mode==='fast'?3:2):(mode==='run'?1:0)]*(mode==='soft'?.46:1);
}
// Server-picked alternations keep nearby listeners in time. Nothing here changes
// the hunt RNG or transmits a private behaviour index.
export function emitStep(field,p,ghost=false,speed=1.7){
  const m=field.contact,mode=ghost?(speed>2?'fast':'walk'):p.crouch?'soft':p.run?'run':'walk';
  const id=ghost?'track':p.id;
  let foot=m.feet.get(id);
  if(!foot){foot={left:false,take:0};m.feet.set(id,foot)}
  foot.left=!foot.left;foot.take=(foot.take+1+Math.floor((ghost?m.soleRand:m.playerRand)()*7))%8;
  const step=field.event(ghost?'foot':'step',p,mode);
  step.floor=surface(field.l,p);step.side=foot.left?-1:1;step.take=foot.take;
  if(ghost){
    step.range=field.behavior===15&&field.s.phase==='hunt'?12:20;
    if(field.s.phase==='field'&&!m.event)step.distant=true;
    if(m.ink>field.s.time&&field.l.free(p,.055,field.s.open)){
      const x=p.x+Math.cos(p.yaw)*step.side*.123,z=p.z+Math.sin(p.yaw)*step.side*.123;
      if(field.l.free({x,z},.035,field.s.open)){
        const tracks=field.s.tracks;
        tracks.push({x,z,a:p.yaw,side:step.side,until:field.s.time+10+5*m.rhythm()});
        if(tracks.length>10)tracks.shift();
      }
    }
  }
}
export function pathLength(l,a,b){
  if(distance(a,b)<.08)return distance(a,b);
  let p=a,sum=0;
  const steps=route(l,a,b);
  if(!steps.length)return Infinity;
  for(const q of steps){sum+=distance(p,q);p=q}
  return distance(p,b)<.43?sum+distance(p,b):Infinity;
}
export function withinEar(l,s,a,b,range){
  if(!range||distance(a,b)>range)return false;
  return l.clear(a,b,s.open,s)||pathLength(l,a,b)<=range*1.5;
}
// A sparse graph of the actual portals. Keep the apparent direction of the first
// audible opening and progressively lose high frequencies through each panel.
function around(l,s,a,b){
  const from=l.roomAt(a),to=l.roomAt(b);
  if(from===to||from==null||to==null)return null;
  const queue=[{room:from,p:a,len:0,loss:0,first:null}],cost=[];
  cost[from]=0;
  while(queue.length){
    queue.sort((a,b)=>(a.len+3*a.loss)-(b.len+3*b.loss));
    const q=queue.shift();if(q.room===to)return {...q,len:q.len+distance(q.p,b)};
    for(const v of l.doors){
      if(v.exterior)continue;
      const room=v.a===q.room?v.b:v.b===q.room?v.a:-1;if(room<0)continue;
      const len=q.len+distance(q.p,v),loss=q.loss+.23+.86*(1-(+s.open[v.id]));
      if(cost[room]<=len+3*loss)continue;
      cost[room]=len+3*loss;
      queue.push({room,p:v,len,loss,first:q.first||v});
    }
  }
  return null;
}
export function soundPath(l,s,a,b,yaw,max=20){
  const d=distance(a,b);
  if(d>=max)return {gain:0,cut:250,pan:0,wet:0};
  const direct=l.clear(a,b,s.open,s);
  const detour=!direct&&around(l,s,a,b);
  const shell=(!direct&&l.house.closets.some(f=>inside(f,a)!==inside(f,b)))?.9:0;
  const threshold=l.entrance&&!!l.arrival.zone(a)!==!!l.arrival.zone(b)?
    .31+1.36*(1-(+s.open[l.entrance.id])):0;
  const depth=direct?0:(detour?.loss??.58)+shell+threshold;
  const len=d+Math.max(0,(detour?.len??d)-d)*.55;
  const point=detour?.first||b;
  const x=point.x-a.x,z=point.z-a.z;
  const side=(x*Math.cos(yaw)+z*Math.sin(yaw))/(Math.hypot(x,z)+.26);
  const back=(z*Math.cos(yaw)-x*Math.sin(yaw))/(Math.hypot(x,z)+.26);
  const tail=clamp((max-len)/(max*.37),0,1);
  const gain=tail*Math.exp(-.73*depth)/(1+.124*Math.max(0,len-1)**1.41);
  return {gain,pan:clamp(side,-.93,.93),cut:clamp(13500*Math.exp(-1.83*depth)*(1-.38*Math.max(0,back))/(1+.098*len),330,14800),
    wet:clamp(.09+.012*len+.065*depth,.04,.34)};
}
