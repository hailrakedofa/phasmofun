import {clamp} from './rules.js';

// A powered thermistor sees the room's temperature, not the identity of the ghost.
// Keep the sensor (including its calibration) out of the published game state and
// never consume the encounter/evidence RNG for a display update.
export const warmup=1.5, period=.5;
const key=(f,p)=>p.slots?f.s.kit?.[p.slots[p.slot]]||p:p;
export function resetProbe(f,p){
  f.probes.delete(key(f,p));
  p.sample=0;p.temp=p.measured=null;
}
export function readProbe(f,p,room,dt,owner=p){
  if(p.tool!==0||!p.on||p.dead||p.left||p.carry!=null){
    if(f.probes.has(key(f,p)))resetProbe(f,p);
    return;
  }
  const t=f.s.time,zone=f.l.arrival?.zone(p);
  if(zone)room=zone==='van'?-2:-1;
  const at=zone?f.l.arrival.threshold:f.l.rooms[room];
  const base=zone==='van'?15.2:zone?[8.3,1.2,6][f.s.map]:f.temperatures[room];
  if(!at||!Number.isFinite(base)){resetProbe(f,p);return}
  const phase=f.calibration+room*1.94;
  // Non-negative error within 0..2 °C, spatially and temporally correlated.
  // Local draught, probe position and heating cycle vary at different rates.
  const delta=.93+.45*Math.sin(1.27*t+phase+.64*(p.x-at.x))
    +.28*Math.sin(.71*t-.53*(p.z-at.z)+2.71*phase)+.15*Math.cos(.18*t+phase);
  const air=base+clamp(delta,0,2);
  const sensor=key(f,p);let q=f.probes.get(sensor);
  if(!q){
    q={room,level:air,next:t-dt+warmup,since:t-dt,chirp:true};
    f.probes.set(sensor,q);
  }else if(q.room!==room){
    // Keep thermal inertia but invalidate the previous room *immediately*.
    // A stale negative must not incriminate the corridor behind the door.
    q.room=room;q.since=t-dt;q.next=Math.max(q.next,q.since+period);
    p.measured=p.temp=null;p.sample=0;
  }
  if(q.next<t-period)q.next=t;
  q.level+=(air-q.level)*(1-Math.exp(-dt/.49));
  if(t+1e-8<q.next)return;
  q.next+=period;
  // A reading outside the current room's physical range is still settling.
  const cold=room===f.home&&f.traces.includes('f')&&base<0;
  if(q.level<0&&(!cold||t-q.since+1e-8<warmup))return;
  const value=+q.level.toFixed(1);
  p.temp=value===0?0:value;p.measured=room;p.sample=+t.toFixed(3);
  if(q.chirp){f.event('beep',p);q.chirp=false}
  if(cold&&value<0&&owner)f.record(owner,'f');
}
// One soft confirmation for an explicit check; never blank or restart the probe.
export function verifyReading(f,p){
  const q=f.probes.get(key(f,p));
  if(q)q.chirp=true;
  if(p.temp!=null&&p.measured===f.l.roomAt(p))
    f.tell(p,'Контрольный замер · '+f.l.rooms[p.measured].name+' · '+p.temp.toFixed(1)+' °C',1.35);
}
