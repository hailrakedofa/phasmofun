import {dropAll} from './kit-state.js';
import {resetProbe} from './thermal.js';
import {randFrom,pick,pace,clamp,distance} from './rules.js';
import {route,facing} from './map.js';
import {stopGesture,shelter,sweep,inside,inSwing} from './hinges.js';
import {release,nudgeFloor} from './house.js';
import {Veil,appearance} from './veil.js';
import {emitStep,stepInterval,footRadius,withinEar,pathLength} from './acoustics.js';

// The instance is private to a Field. Only sound cues, actual poses and visible
// effects are published, never the pursuit state machine, target or identity.
const point=({x,z})=>({x,z});
const centre=(f,d=.32)=>({x:f.x,z:f.z+f.dir*d});
const device=p=>p.light||(p.on&&p.tool<=4);
const forms=['still','cross','approach','choir','surge','air','knuckle','drift'];
const embodied=k=>['still','cross','approach','choir'].includes(k);
const angular=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
const solidProps=new Set(['fridge','rack','shelf','crates']);
function cut(a,b,box,pad=0){
  const dx=(b.x-a.x)||1e-9,dz=(b.z-a.z)||1e-9;
  const x=(box.x0-pad-a.x)/dx,x1=(box.x1+pad-a.x)/dx;
  const z=(box.z0-pad-a.z)/dz,z1=(box.z1+pad-a.z)/dz;
  return Math.max(0,Math.min(x,x1),Math.min(z,z1))<Math.min(1,Math.max(x,x1),Math.max(z,z1));
}
function sight(l,s,g,p,contact=false){
  if(p.hidden!=null||!l.clear(g,p,s.open,s))return false;
  if(contact){
    // A ray through a hairline at the lip of a cabinet is not bodily contact.
    // At least one side of a palm-width corridor must also be free.
    const k=.082/Math.max(.082,distance(g,p)),x=(p.z-g.z)*k,z=(g.x-p.x)*k;
    const pass=sign=>l.clear({x:g.x+x*sign,z:g.z+z*sign},{x:p.x+x*sign,z:p.z+z*sign},s.open,s);
    if(!pass(-1)&&!pass(1))return false;
  }
  return !l.props.some(b=>b.kind!=='closet'&&(contact||solidProps.has(b.kind)||p.crouch&&['desk','chest','table','sofa'].includes(b.kind))&&cut(g,p,b));
}
function look(l,s,g,p,range){
  const d=distance(g,p);
  return d<=range&&(d<1.87||facing(g,p)>.07)&&sight(l,s,g,p);
}
function clean(l,s,q,opened=true){
  return l.free(q,.22,opened?s.open:null)&&!l.house.closets.some(f=>inside(f,q)||inSwing(f,q,.19,s.angles[f.id]));
}
function closestSafe(l,s,origin){
  if(clean(l,s,origin))return point(origin);
  for(const radius of [.21,.39,.64,.9,1.2])for(let i=0;i<12;i++){
    const q={x:origin.x+radius*Math.sin(i*Math.PI/6),z:origin.z+radius*Math.cos(i*Math.PI/6)};
    if(clean(l,s,q)&&l.roomAt(q)===l.roomAt(origin)&&l.clear(q,origin,s.open,s))return q;
  }
  return null;
}
function roomTarget(l,s,r,rand){
  for(let i=0;i<7;i++){
    const v={x:r.x+(rand()-.5)*3.1,z:r.z+(rand()-.5)*3.1};
    if(clean(l,s,v))return v;
  }
  return point(r);
}
export class Encounter {
  constructor(field,seed){
    this.f=field;this.rhythm=randFrom(seed^0x47a391);this.rand=randFrom(seed^0x35641ac);
    // A teammate's footsteps cannot reroll the next blink or stride length.
    this.veilRand=randFrom(seed^0x4b717);this.stepRand=randFrom(seed^0x40a105);
    this.soleRand=randFrom(seed^0x92334);this.playerRand=randFrom(seed^0x7542);
    this.feet=new Map();this.near=new Map();this.step=0;this.nextSigh=0;this.ink=0;
    this.event=null;this.lastEvent='';this.mode='idle';this.prevRoom=-1;
    this.lastVoice=-1;this.door=null;this.opening=null;this.faint=0;this.poke=0;
    this.sense=0;this.pathTo=null;this.lastHit=0;this.currentVoice=0;
    this.gait=0;this.still=true;this.patrol=new Map();
  }
  resetRoute(){
    const {g}=this.f;g.path=[];g.destination=null;g.repath=0;g.nextRoam=0;g.shut=null;
  }
  erase(){
    const {g}=this.f;
    g.chase=g.noise=null;g.until=0;this.opening=null;this.near.clear();this.resetRoute();
  }
  voice(q,style){
    const {s}=this.f;
    // Pick a new breath pattern at the beginning of a new event, not every frame.
    let k=this.lastVoice<0?Math.floor(this.rhythm()*6):(1+this.lastVoice+Math.floor(this.rhythm()*5))%6;
    if(style==='choir')k=6;
    this.lastVoice=this.currentVoice=k;this.nextSigh=s.time+.75+this.rhythm()*.52;
    this.f.event('throat',q,k);
  }
  schedule(){
    const {g,s,behavior:id}=this.f;
    const density=id===23?clamp(2-.15*g.age,.5,2):id===11?1.46:id===8?.76:id===27&&this.rapid()?1.22:1;
    g.nextEvent=s.time+10+(9+this.rand()*14)/density;
  }
  rapid(){return Math.floor(this.f.s.time/30)%2===0}
  startEvent(request){
    const f=this.f,{s,l,g,behavior:id}=f,t=s.time;
    if(this.event||s.phase!=='field'||!f.exposed.length)return false;
    const near=f.exposed.filter(p=>p.hidden==null&&distance(g,p)<9&&sight(l,s,g,p)).sort((a,b)=>distance(a,g)-distance(b,g));
    const preferred=near.find(p=>p.id===g.prey);
    const p=id===4&&preferred?preferred:near[0];
    const pool=forms.filter(k=>k!==this.lastEvent&&(id!==11||k!=='air'));
    if(id===4)pool.push('choir','choir');
    if(id===6)pool.push('surge','surge');
    if(id===15)pool.push('knuckle','air');
    if(id===11)pool.push('approach','cross');
    if(id===8&&near.length)pool.push('air','knuckle');
    let k=request||pick(pool,this.rand);
    if(!p&&!request){
      // Distant activity remains local to the source. A route toward an operator
      // gives an investigator waiting at the entrance an encounter, not a teleporting hunter.
      const other=f.exposed.find(a=>a.id===g.prey&&id===4)||f.exposed.slice().sort((a,b)=>distance(a,g)-distance(b,g))[0];
      if(id!==14&&id!==8&&other&&other.hidden==null&&(!this.sought||t-this.sought>44)){
        this.sought=t;this.visit=point(other);this.visitUntil=t+10;this.resetRoute();
      }
      k=pick(['surge','knuckle','drift'],this.rand);
    }
    if(id===11&&k==='air')k='cross';
    if(t>=this.visitUntil)this.visit=null;
    const spot=closestSafe(l,s,g);
    if(!spot){g.nextEvent=t+2;return false}
    this.erase();this.lastEvent=k;
    const duration=({still:4.9,approach:6.4,cross:4.6,choir:6.7,air:4.2,surge:2.18,knuckle:2.85,drift:4.8})[k];
    const r=l.rooms[l.roomAt(spot)],form=appearance(id,this.rand);
    const e=this.event={...spot,k,at:t,until:t+duration*(.84+.28*this.rand()),target:p?.id,form,room:r.id,extra:t+.49,pass:0};
    f.manifest=embodied(k)?e.until:0;
    g.nextAction=Math.max(g.nextAction,e.until+.9);this.nextSigh=e.until;
    if(k==='surge'||k==='knuckle'){
      const box=l.doors.find(d=>!d.exterior&&!d.arch&&(d.a===r.id||d.b===r.id)&&distance(g,d)<3.8);
      e.source=k==='knuckle'&&box?point(box):point(r.switch);
      f.event(k,e.source);if(k==='knuckle'&&box)this.door={d:box,goal:s.open[box.id]?.16:.48,until:t+1.2};
    }else if(k==='drift'){
      e.to=roomTarget(l,s,r,this.rand);f.event('rustle',e);
    }else if(k==='air'){f.event('draft',e)}
    else{
      if(p)g.yaw=angular(g,p);
      if(k==='cross'){
        const dx=Math.cos(g.yaw),dz=Math.sin(g.yaw);
        for(const side of [1,-1]){
          const dest={x:g.x+dx*side*2.46,z:g.z+dz*side*2.46};
          if(clean(l,s,dest)&&r.id===l.roomAt(dest)&&l.clear(g,dest,s.open,s)){e.to=dest;break}
        }
        e.to??=point(r);
      }
      this.voice(g,k);
      if(k==='choir'||k==='approach'||id===6)s.lights[r.id]=false;
      f.event('appear',g);
    }
    this.schedule();return true;
  }
  finishEvent(contact=null){
    const f=this.f,{s,g,behavior:id}=f;
    const e=this.event;if(!e)return;
    if(contact){
      const loss=id===11?20:id===4&&e.k==='choir'&&contact.id===g.prey?15:10;
      contact.calm=Math.max(0,contact.calm-loss);
      f.event('exhale',contact);
    }else if(embodied(e.k)||e.k==='air')f.event('vanish',e.k==='air'?e:g);
    this.event=null;f.manifest=0;s.figure=null;s.presence=null;
    this.nextSigh=0;this.resetRoute();this.faint=s.time+2.35;
  }
  eventStep(dt){
    const f=this.f,{l,s,g,behavior:id}=f,e=this.event,t=s.time;
    const target=f.exposed.find(a=>a.id===e.target);
    const kind=e.k;
    if(t>=e.until)return this.finishEvent();
    if(embodied(kind)){
      const to=kind==='approach'&&target&&target.hidden===null?target:e.to;
      if(to&&distance(g,to)>.08&&sight(l,s,g,to))this.move(to,dt,kind==='approach'?1.38:.99);
      else if(target)g.yaw=angular(g,target);
      const touched=f.exposed.find(p=>distance(g,p)<.83&&sight(l,s,g,p,true));
      if(touched&&t-e.at>.17){f.objective('sight');return this.finishEvent(touched)}
    }else if(kind==='air'){
      if(target&&sight(l,s,e,target)){
        const d=distance(e,target),a=Math.min(1,dt*2.44/Math.max(.02,d));
        e.x+=(target.x-e.x)*a;e.z+=(target.z-e.z)*a;
        if(d<.61)return this.finishEvent(target);
      }
    }else if(kind==='drift'){
      this.move(e.to,dt,.95);
      if(t>e.extra){e.extra=t+1.29;f.event('rustle',g)}
    }else if(kind==='surge'&&t>e.extra&&!e.pass){
      e.pass++;
      s.lights[e.room]=false;f.event('short',e.source);
    }
    if(id===11&&kind==='cross'&&t-e.at>2.3&&!e.pass){e.pass++;f.event('rustle',g)}
  }
  // Visits have their own destination and cannot force an event in another room.
  peaceful(dt){
    const f=this.f,{l,s,g,behavior:id}=f,t=s.time;
    if(this.event){this.eventStep(dt);return}
    if(this.reply&&this.reply.at<t){
      const {room}=this.reply;this.reply=null;
      if(s.lights[room]&&l.roomAt(g)===room){
        s.lights[room]=false;f.event('switch',l.rooms[room].switch);
      }
    }
    if(this.visit&&this.visitUntil>t&&!f.outside(this.visit)){
      this.move(this.visit,dt,id===1?1.49:1.12);
      if(distance(g,this.visit)<1.74){this.visit=null;g.nextEvent=Math.min(g.nextEvent,t+.17);this.resetRoute()}
    }else{
      this.visit=null;
      this.roam(dt);
    }
    if(t>=g.nextAction){
      f.disturb();
      const crowd=f.living.filter(p=>l.roomAt(p)===l.roomAt(g));
      if(id===5&&s.power&&this.rand()<.19&&t>=this.poke){
        const affected=f.exposed.filter(p=>crowd.includes(p)||distance(p,g)<3);
        if(affected.length){
          for(const a of affected)a.calm=clamp(a.calm-25,0,100);
          const box=l.interact.find(a=>a.kind==='box');
          s.signals.push({...point(box),id:box.id,strength:2,print:false,end:t+16,fades:t+16});
          f.event('short',box);this.poke=t+35;
        }
      }
      if(id===3&&this.rand()<.66)this.shake();
      if(id===4&&this.rand()<.47){
        const solo=f.exposed.find(p=>p.id===g.prey&&p.inside==null);
        if(solo){this.visit=point(solo);this.visitUntil=t+9;this.resetRoute()}
      }
      if(id===1&&t>this.poke&&this.rand()<.25){
        const other=f.exposed.find(p=>p.inside==null&&distance(p,g)>6);
        if(other){
          const dest=roomTarget(l,s,l.rooms[l.roomAt(other)],this.rand);
          if(distance(other,dest)>1.65&&clean(l,s,dest)){
            Object.assign(g,dest);this.resetRoute();this.visit=null;
            f.event('draft',g);this.poke=t+44;this.faint=t+3;
            s.signals.push({...point(g),id:l.roomAt(g),strength:2,print:false,end:t+16,fades:t+16});
          }
        }
      }
      if(id===10&&this.rand()<.48){
        const d=l.doors.find(d=>!d.exterior&&distance(g,d)<3.4&&!d.arch&&+s.open[d.id]>.36);
        if(d){this.door={d,goal:0,until:t+1.2};for(const p of crowd)p.calm=Math.max(0,p.calm-9)}
      }
      const rate=id===23?clamp(2-.15*g.age,.5,2):id===8&&crowd.length?.61:id===11&&crowd.length?1.62:id===27&&this.rapid()?1.4:1;
      g.nextAction=t+(6+f.rand()*6)/rate;
    }
    if(t>=g.nextEvent)this.startEvent();
  }
  shake(){
    const f=this.f,{s,g,l}=f;
    for(const q of s.loose.filter(a=>!a.owner&&!a.air&&distance(a,g)<4.4&&l.clear(a,g,s.open,s)).slice(0,4)){
      const dir=Math.atan2(g.x-q.x,g.z-q.z)+this.rand()-.5;
      q.air=true;
      f.flight.set(q.id,{x:Math.sin(dir)*1.95,z:Math.cos(dir)*1.95,y:1.71,spin:4+3*this.rand(),twist:1.4,toss:true});
      f.event('hurl',q);
    }
  }
  start(){
    const f=this.f,{s,g,behavior:id}=f;
    this.erase();this.visit=this.event=this.door=null;
    this.mode='grace';g.nextEar=s.phaseUntil;g.line=1;g.v=1.7;g.stunned=0;
    this.patrol.clear();this.prevRoom=-1;this.checkAt=this.waiting=0;
    this.jam=this.bypass=this.pathTo=this.resist=this.lastCue=null;
    this.plant=0;this.pursuitAt=s.time;this.step=s.phaseUntil;this.waitDoor=0;this.gait=0;
    this.lastHit=0;this.nextCheck=0;this.nextSigh=s.time+1;this.still=true;
    this.second=id===17&&!!this.nextVoice;this.nextVoice=null;this.veil=new Veil(id,s.phaseUntil,s.shape,this.veilRand);
    this.voice(g,'hunt');f.event('lock',f.l.entrance??f.l.exit);
    for(const p of f.living)if(p.handle?.kind==='door'&&p.handle.id===f.l.entrance?.id)stopGesture(p);
    s.figure=null;s.grid=null;s.presence=null;
  }
  finish(){
    this.erase();this.door=null;this.mode='idle';this.nextSigh=0;
    this.f.s.presence=this.f.s.figure=null;
  }
  legalOrigin(){
    const {s,g,l}=this.f;
    if(this.event||s.time<this.faint)return null;
    this.nextVoice=null;
    // The secondary track is eligible only after a real linked disturbance.
    if(this.f.behavior===17&&this.echo?.until>s.time&&this.rand()<.5){
      const q=closestSafe(l,s,this.echo);
      if(q&&this.f.living.every(a=>distance(a,q)>1.35)){
        this.nextVoice=true;return q;
      }
    }
    return closestSafe(l,s,g);
  }
  distraction(q,range){
    const {g,s,l,behavior:id}=this.f;
    if(s.phase!=='hunt'||g.chase||s.time<g.stunned)return;
    if(!withinEar(l,s,g,q,id===12?Math.min(2,range):range))return;
    g.noise={...point(q),until:s.time+2.16};
  }
  smear(seconds){
    const {s,g}=this.f;
    if(g.stunned>s.time+seconds)return;
    g.stunned=s.time+seconds;
    this.erase();this.lastCue=null;g.nextEar=g.stunned;this.mode='lost';
  }
  steerDoor(dd,goal,dt,fast=false){
    const {s}=this.f;
    if(s.players.some(q=>q.handle?.kind==='door'&&q.handle.id===dd.id))return false;
    const prior=+s.open[dd.id],now=prior+clamp(goal-prior,-dt*(fast?2.25:1.29),dt*(fast?2.25:1.29));
    const panel={...dd,kind:'door'};
    let value=sweep(s,null,panel,0,now);
    if(Math.abs(now-value)>.001&&s.phase!=='field'){
      const push=value+clamp(now-value,-.04,.04);
      if(nudgeFloor(this.f,dd,push)){
        value=sweep(s,null,panel,0,now);
        if(s.time>=(this.slideAt||0)){
          this.slideAt=s.time+.45;this.f.event('scrape',dd);
        }
      }
    }
    if(value!==prior&&s.time>=(this.waitDoor||0)){
      this.waitDoor=s.time+.94;this.f.event('door',dd,goal>prior?'open':'close');
    }
    return Math.abs(value-goal)<.001;
  }
  portals(dt){
    const entry=this.f.l.entrance,state=this.f.s;
    if(entry&&state.phase!=='field'&&+state.open[entry.id]>0)this.steerDoor(entry,0,dt,true);
    if(!this.door)return;
    const {s,g,behavior:id}=this.f,{d,until,goal}=this.door;
    if(until<=s.time||distance(g,d)<.72||this.steerDoor(d,goal,dt,id===10))this.door=null;
  }
  move(q,dt,speed){
    const f=this.f,{l,g,s,behavior:id}=f,t=s.time;
    if(q&&(!g.destination||distance(q,g.destination)>.95||g.repath<=t&&(!g.path.length||distance(q,g.destination)>.17))){
      const avoid=this.bypass?.until>t?this.bypass.id:-1;
      g.destination=point(q);g.path=route(l,g,q,avoid);g.repath=t+(g.path.length?.18:.63);
    }
    while(g.path.length&&distance(g,g.path[0])<.018)g.path.shift();
    const p=g.path[0];if(!p)return;
    const dx=p.x-g.x,dz=p.z-g.z,d=Math.hypot(dx,dz),k=Math.min(1,dt*speed/d);
    g.yaw=Math.atan2(dx,-dz);
    const next={x:g.x+dx*k,z:g.z+dz*k};
    for(const b of l.doors)if(!b.arch&&!b.exterior&&distance(b,g)<2.45){
      if(+s.open[b.id]<1&&cut(g,p,b,.214)){
        // Do not displace an investigator. A held rail resists briefly; an active
        // hunt may take the handle, but still cannot sweep it through a body.
        const holder=f.living.find(a=>a.handle?.kind==='door'&&a.handle.id===b.id);
        if(holder&&s.phase==='hunt'){
          if(this.resist?.id!==b.id)this.resist={id:b.id,until:t+.42};
          if(t>=this.resist.until)stopGesture(holder);
        }
        const before=+s.open[b.id];
        this.steerDoor(b,1,dt,id===10);
        const after=+s.open[b.id],stopped=after===before;
        // If a body or a fixed obstacle jams the door, use a different real
        // passage where one exists. Do not wait forever for an arbitrary angle:
        // a stationary panel can already have enough clearance to pass.
        if(!stopped||after>=.83)this.jam=null;
        else if(this.jam?.id!==b.id)this.jam={id:b.id,until:t+.44};
        else if(t>=this.jam.until&&g.destination){
          this.jam.until=t+1.4;
          const path=route(l,g,g.destination,b.id);
          if(path.length){
            this.bypass={id:b.id,until:t+3.25};g.path=path;return;
          }
        }
        if(after<(stopped?.54:.83)&&distance(b,g)<1.59&&distance(b,next)<distance(b,g))return;
      }
      if(id===10&&s.phase==='hunt'&&distance(g,b)<.42)g.shut=b;
    }
    if(f.outside(next)||!l.free(next,.183,s.open)||l.house.closets.some(h=>inside(h,next)||inSwing(h,next,.17,s.angles[h.id]))){
      if(!this.waiting)this.waiting=t;
      if(t-this.waiting>1.11){this.resetRoute();this.waiting=0}
      return;
    }
    this.waiting=0;
    g.x=next.x;g.z=next.z;
    if(k===1)g.path.shift();
    if(g.shut&&distance(g,g.shut)>1.17){
      this.door={d:g.shut,goal:0,until:t+1.44};g.shut=null;
    }
    const traveled=d*k;
    if(traveled<.1*dt)return;
    this.still=false;this.gait+=traveled;
    if(this.step<=t){
      this.plant=t;
      if(s.phase==='hunt'||this.event||this.stepRand()<.28)emitStep(f,g,true,speed);
      this.step=t+stepInterval(speed,this.stepRand);
    }
  }
  roam(dt){
    const f=this.f,{l,s,g,behavior:id}=f,t=s.time;
    const hunt=s.phase==='hunt';let q=null;
    if(t>=g.nextRoam||!g.path.length&&hunt){
      const base=l.rooms[f.home],current=l.rooms[l.roomAt(g)];
      let room=base;
      if(hunt){
        // Explore first, then revisit less recent passages. Reaching a dead end
        // is not an excuse to bounce between the same two doors all hunt.
        this.patrol.set(current.id,t);
        const candidates=current.links.map(key=>({
          key,when:(this.patrol.get(key)??-40)+(key===this.prevRoom?9:0)+this.rand()*2.4
        })).sort((a,b)=>a.when-b.when);
        room=l.rooms[candidates[0]?.key??current.id];
        this.prevRoom=current.id;
      }else if(id!==14&&this.rand()<.21)room=l.rooms[pick(base.links,this.rand)];
      q=roomTarget(l,s,room,this.rand);
      g.nextRoam=t+(hunt?Math.max(5.3,distance(g,q)/Math.max(.6,g.v)+1.4):7+this.rand()*6);
    }
    this.move(q,dt,hunt?g.v:.94);
  }
  mark(p,kind){
    const f=this.f,{s,g}=f;
    // Store a point, not the player. Going round a corner is actually effective.
    g.chase={...point(p),id:p.id,kind,closet:p.inside??null};
    g.until=s.time+(kind==='view'||kind==='sense'?6.2:4.6);
    if(kind==='view')this.lastView=s.time;
    const cue=kind==='sound'?(p.voice>s.time+8||p.tool===3&&p.radio>s.time+1.5?'voice':
      device(p)&&distance(g,p)<=7.5?'live':'stride'):kind;
    // Remember *how* a pursuit began, not just what was on at the final frame.
    if(!this.lastCue||this.lastCue.id!==p.id)this.lastCue={id:p.id,at:s.time,cue};
  }
  listen(players){
    const f=this.f,{g,l,s,behavior:id}=f,t=s.time;
    for(const p of players){
      const steps=p.moving||p.paceUntil>t?footRadius(p,id):0;
      const electronic=device(p)?7.5:0;
      const voice=p.voice>t+8||p.tool===3&&p.radio>t+1.5?9:0;
      const range=Math.min(id===12?2:Infinity,Math.max(steps,electronic,voice));
      if(withinEar(l,s,g,p,range))return p;
    }
    return null;
  }
  approachWardrobe(fixture,dt){
    const field=this.f,{l,g,s}=field,t=s.time,r=s.angles[fixture.id];
    const doorstep=centre(fixture,.87),anchor=centre(fixture,.23);
    if(r.every(u=>u>.86)){this.move(anchor,dt,g.v);return}
    this.move(doorstep,dt,g.v);
    if(distance(g,doorstep)>.37||!l.clear(g,doorstep,s.open,s))return;
    g.yaw=angular(g,fixture);this.mode='inspect';
    if(this.opening?.id!==fixture.id){
      this.opening={id:fixture.id,t};field.event('scratch',fixture);
    }
    if(t-this.opening.t<.58)return;
    for(const a of field.living)if(a.handle?.kind==='wardrobe'&&a.handle.id===fixture.id)stopGesture(a);
    for(let j=0;j<2;j++){
      const prior=r[j],goal=Math.min(1,prior+dt*1.3);
      if(j&&t-this.opening.t<.71)continue;
      const value=sweep(s,null,fixture,j,goal,true);
      if(value>prior&&!this.opening.creak){field.event('hinge',fixture,'open');this.opening.creak=true}
    }
    for(const p of field.living)if(p.inside===fixture.id)shelter(field,p);
  }
  touch(p){
    const {g,l,s}=this.f,t=s.time,d=distance(g,p);
    if(d>=1.5||p.dead||p.left||this.f.outside(p)||s.phase!=='hunt'||t<g.stunned||!sight(l,s,g,p,true)){
      this.near.delete(p.id);return false;
    }
    if(d<1.1)return true;
    if(!this.near.has(p.id))this.near.set(p.id,t);
    return t>this.near.get(p.id)+1+1e-9;
  }
  catch(p){
    const f=this.f,{g,s,behavior:id}=f;
    if(p.dead||p.left||s.phase!=='hunt')return;
    stopGesture(p);release(f,p);p.hidden=p.inside=null;
    const lead=this.lastCue?.id===p.id?this.lastCue:null;
    const why=lead&&['view','voice','live','stride'].includes(lead.cue)?lead.cue:'close';
    p.loss={at:s.time,x:g.x,z:g.z,shape:this.veil.shape,why,seconds:Math.max(0,Math.round((s.time-(lead?.at??s.time))*10)/10)};
    dropAll(f,p);resetProbe(f,p);this.lastCue=null;
    p.dead=true;p.on=p.light=p.moving=p.run=false;p.pose=null;p.meter=1;p.voice=0;
    f.event('caught',p,p.id);
    this.erase();this.lastHit=s.time;
    if(!f.living.length){f.checkEnd();return}
    if(s.mode!==2||id===4){f.endHunt();return}
    s.phaseUntil+=6;this.mode='recover';
  }
  hunt(dt){
    const f=this.f,{s,l,g,behavior:id}=f,t=s.time;
    if(s.phase==='grace'&&t+1e-9>=s.phaseUntil){
      s.phase='hunt';s.phaseUntil+=f.df.hunt;this.mode='search';g.nextEar=t;
    }
    if(s.phase==='hunt'&&t+1e-9>=s.phaseUntil){f.endHunt();return}
    if(s.phase!=='hunt')return;
    if(this.lastHit&&t-this.lastHit<1.65)return;
    const live=f.exposed;
    if(!live.length){if(f.living.length)f.endHunt();else f.checkEnd();return}
    const single=live.find(q=>q.id===g.prey)||live[0];
    const players=id===4?[single]:live.sort((a,b)=>distance(a,g)-distance(b,g));
    if(t<g.stunned){
      this.mode='lost';g.v=.84;g.line=clamp(g.line-.01*dt,1,1.65);this.roam(dt);return;
    }
    // Check a clear contact already made by the investigator's step before
    // the hunter can turn, move away, or change a door angle on this tick.
    for(const p of players)if(this.touch(p)){this.catch(p);return}
    const target=players.find(a=>look(l,s,g,a,id===28?5:13));
    let signal=null;
    if(!target&&t>=g.nextEar){g.nextEar=t+.48;signal=this.listen(players)}
    if(id===22)this.mark(players[0],'sense');
    else if(target)this.mark(target,'view');
    else if(signal)this.mark(signal,'sound');
    else if(g.chase&&(!players.some(p=>p.id===g.chase.id)||distance(g,g.chase)<.19||
      t>g.until&&!(id===7&&g.chase.kind==='view'&&t-g.until<5))){
      g.chase=null;this.lastCue=null;this.opening=null;this.resetRoute();
      this.checkAt=t+.28+this.rand()*.7;
      this.probe=g.yaw+(this.rand()<.5?-1:1)*1.53;
    }
    const closest=id===22?players[0]:(target||players[0]);
    let dist=distance(g,closest);
    if(id===22){
      if(!this.pathTo||this.pathTo.until<t||distance(closest,this.pathTo)>.39){
        const length=pathLength(l,g,closest);
        this.pathTo={...point(closest),until:t+.12,delta:Number.isFinite(length)?Math.max(0,length-dist):0};
      }
      dist+=this.pathTo.delta;
    }
    const tech=players.some(a=>device(a)&&distance(a,g)<6)||s.items.dots&&!f.outside(s.items.dots)&&distance(s.items.dots,g)<6||s.kit?.some(q=>q.place==='floor'&&q.on&&!f.outside(q)&&distance(g,q)<6);
    g.line=clamp(g.line+dt*(target?(id===29?.075:.05):g.chase?0:-.01),1,1.65);
    const avg=live.reduce((n,p)=>n+p.calm,0)/live.length;
    const args={temp:f.temperatures[l.roomAt(g)],dist,seen:!!target,heard:!!g.chase,
      line:g.line,power:s.power,nearTech:tech,moving:closest.moving,age:g.age,prev:g.v,dt,
      mood:g.mood,rapid:this.rapid(),objects:g.count,calm:avg,second:this.second};
    g.v=pace(id,args);
    if(g.chase){
      const c=g.chase;this.mode=target?'pursue':signal||id===22?'track':'memory';
      if(c.closet!=null)this.approachWardrobe(l.house.fixtures[c.closet],dt);
      else this.move(c,dt,g.v);
    }else if(g.noise?.until>t){
      this.mode='investigate';this.move(g.noise,dt,g.v);
    }else if(this.checkAt>t){
      this.mode='check';const a=this.probe-g.yaw;
      g.yaw+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*5);
    }else{
      if(this.mode==='lost')this.resetRoute();
      this.mode='search';this.roam(dt);
    }
    for(const p of players)if(this.touch(p)){this.catch(p);return}
  }
  publish(){
    const f=this.f,{s,l,g,behavior:id}=f,t=s.time,e=this.event;
    const hunting=s.phase==='hunt',grace=s.phase==='grace';
    if(!e&&!hunting&&!grace){s.presence=s.figure=null;return}
    const body=hunting||e&&embodied(e.k);
    const source=e?.source||(e?.k==='air'?e:g);
    const audible=hunting||grace||body;
    if(audible&&t>=this.nextSigh&&t>=g.stunned){
      f.event('throat',source,this.currentVoice);
      this.nextSigh=t+(e?.k==='choir'?1.09:1.28)+this.rhythm()*1.11;
    }
    if(hunting&&id===13&&!s.power&&t>(this.breathAt||0)){
      this.breathAt=t+1.12+this.rhythm()*.64;
      s.mist={x:g.x+.25*Math.sin(g.yaw),z:g.z-.25*Math.cos(g.yaw),at:t};
    }
    s.presence={...point(source),mode:e?e.k:'static',at:e?.at??this.pursuitAt,
      radius:e&&['knuckle','drift','air'].includes(e.k)?0:hunting||grace?id===18?13:9:6};
    if(body){
      const visible=!hunting||this.veil.tick(t);
      // Authoritative foot plant, not a second local metronome. Under packet
      // loss both clients interpolate towards the same next planted side.
      const side=this.feet.get('track')?.left?-1:1;
      const part=clamp((t-this.plant)/Math.max(.01,this.step-this.plant),0,1);
      const weight=this.still||!this.plant?0:side*Math.cos(Math.PI*part);
      s.figure={...point(g),yaw:g.yaw,visible,stunned:t<g.stunned,
        plant:+weight.toFixed(3),rim:hunting?this.veil.rim(t):1,
        form:hunting?0:e.form,shape:hunting?this.veil.shape:s.shape,
        gait:+this.gait.toFixed(3),still:this.still};
    }else s.figure=null;
  }
}
