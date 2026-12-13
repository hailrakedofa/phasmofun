// Accelerated, deterministic headless balance check. No timer or RNG manipulation in Chrome.
import {Field} from '../game/field.js';
import {archive,distance} from '../game/rules.js';
const normal=[],stamp=performance.now();
const args=process.argv.slice(2);
const freq=+(args[0]||30),dt=1/freq;
for(const {id} of archive){
  const f=new Field({type:id,mode:0,seed:20553+id*19,arrival:true});
  const {s,l,g,contact:c}=f, p=s.players[0];
  // Normal controls, fixed case identity for a reproducible comparison. Do not
  // overwrite a coordinate, a door, exposure, calm, a timer or a spawn.
  function walk(x,z){
    for(let k=0;k<30*freq;k++){
      const gap=Math.hypot(x-p.x,z-p.z);
      if(gap<Math.max(.1,dt*.94))return f.setInput(p.id,{});
      f.setInput(p.id,{z:Math.min(1,gap*2),yaw:Math.atan2(x-p.x,p.z-z)});f.step(dt);
    }
    throw Error('blocked path '+id+' '+x+' '+z);
  }
  const rack=l.arrival.racks[0],door=l.entrance;
  walk(door.x,rack.z);
  f.setInput(p.id,{yaw:Math.atan2(rack.x-p.x,p.z-rack.z),pitch:-.03});
  f.action(p.id,'use',0);f.action(p.id,'trigger');
  if(!p.on||p.tool!==0)throw Error('pickup failed');
  walk(door.x,door.z+1.54);f.setInput(p.id,{yaw:0});f.action(p.id,'use');
  walk(door.x,l.entry.z-6.3);
  if(l.roomAt(p)!==4||!(s.entryAt>0))throw Error('no real entry');
  let grace=null,hunt=null,caught=null,alerts=0,spotted=0,minimum=100,resist=0,quiet=0,lastCalm=100,calm120,calm240;
  while(s.time<750&&!p.dead){
    f.step(dt);
    if(s.time>=120&&calm120==null)calm120=Math.ceil(p.calm);
    if(s.time>=240&&calm240==null)calm240=Math.ceil(p.calm);
    if(s.phase==='grace'&&!grace)grace=Math.round(s.time);
    if(s.phase==='hunt'){
      if(!hunt)hunt=Math.round(s.time);
      if(c.mode==='pursue')spotted++;
      if(c.still)quiet++;
      minimum=Math.min(minimum,distance(g,p));
    }
    if(lastCalm-p.calm>1)alerts++;
    lastCalm=p.calm;
  }
  if(p.dead)caught=Math.round(s.time);
  normal.push({id,home:f.home,at:l.roomAt(p),calm120,calm240,events:alerts,grace,hunt,caught,attacks:s.hunts,best:minimum===100?null:+minimum.toFixed(1)});
}
console.log('Normal: van → thermometer → entrance → dark salon. No calls, accelerants or protective items. Wall CPU s',((performance.now()-stamp)/1000).toFixed(3),'Hz',freq);
console.table(normal);
for(const t of [120,180,240,300,360,420,600,750]){
  console.log('by',t,'first hunt',normal.filter(r=>r.grace&&r.grace<=t).length,'caught',normal.filter(r=>r.caught&&r.caught<=t).length)
}
