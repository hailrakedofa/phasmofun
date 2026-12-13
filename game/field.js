import {readProbe,resetProbe,verifyReading} from './thermal.js';
import {Encounter} from './encounter.js';
import {emitStep,stride} from './acoustics.js';
import {begin,adjust,quick,stopGesture,shelter} from './hinges.js';
import {setupHouse,tickHouse,useFixture,take,release,placeLoose} from './house.js';
import {setupKit,current,selectSlot,quietKit,takeKit,dropKit,dropAll,tickKit,syncKit} from './kit-state.js';
import {archive,byId,difficulty,pick,randFrom,distance,clamp,sample,stamina,clues,pay} from './rules.js';
import {level,move,place,facing,focus} from './map.js';

const at=p=>({x:p.x,z:p.z});
const operative=p=>!p.left&&!p.dead;
export const powered=p=>p.light||(p.tool<=4&&p.on);
export const lit=(s,id)=>s.power&&!!s.lights[id];
export const watched=(l,s,p,q,reach=7,cone=.58)=>q&&distance(p,q)<reach&&(distance(p,q)<.72||facing(p,q)>cone)&&l.clear(p,q,s.open,s);

export function newInvestigator(id,name,spawn,diff){
  return {id,name,...at(spawn),yaw:0,pitch:0,energy:3,wait:0,tired:false,calm:diff.calm,light:true,on:true,tool:0,carry:null,stowed:false,handle:null,inside:null,wind:null,pose:null,
    run:false,moving:false,crouch:false,distance:0,hidden:null,dead:false,left:false,choice:null,
    film:5,temp:null,meter:1,sample:0,radio:0,voice:0,shot:0,reading:'',cool:0,cursed:false,notice:null,seen:[],visited:[]};
}
export class Field {
  constructor({map=0,mode=0,arrival=false,seed=Date.now(),type,home,team=[{id:'solo',name:'Оператор'}]}={}){
    this.rand=randFrom(seed);
    this.probes=new Map();this.calibration=(seed%4093)/651.4;
    this.night=new Map();this.failedRolls=0;
    this.l=level(map,arrival);this.df=difficulty[mode];
    const l=this.l, df=this.df;
    this.type=type===undefined?pick(archive,this.rand):byId(type);
    this.traces=sample(this.type,df.limit,this.rand);
    const eligible=l.rooms.filter(r=>r.id!==l.entry.id);
    this.home=home??pick(eligible,this.rand).id;
    const base=l.rooms[this.home];
    this.g={...at(base),line:1,v:1,yaw:0,destination:null,path:[],nextRoam:4,nextAction:4,nextEvent:17,
      nextHunt:df.setup,blocked:0,stunned:0,nextEar:0,chase:null,until:0,repath:0,age:0,ageTime:0,copy:7,
      nextCopy:30,nextStep:0,prey:pick(team,this.rand).id,mood:0,nextMood:0,candles:0,count:0,shut:null};
    this.temperatures=l.rooms.map(r=>r.id===this.home?2.7:13+this.rand()*4);
    const keyRoom=pick(eligible.filter(r=>r.id!==this.home),this.rand);
    const goals=['emf',pick(['image','sight'],this.rand),pick(this.type.id===1?['escape','sage','ward']:['salt','escape','sage','ward'],this.rand)];
    this.usedProps=new Set();
    this.s={map,mode,time:0,entryAt:arrival?null:0,phase:'field',phaseUntil:0,power:mode===0,lights:l.rooms.map(r=>r.id===l.entry.id),
      open:l.doors.map(d=>!d.exterior&&(d.arch||d.a===l.entry.id||d.b===l.entry.id||this.rand()<.32)),key:{kind:'key',radius:1.6,x:keyRoom.x-.75,z:keyRoom.z+.68},
      players:team.map((p,i)=>newInvestigator(p.id,p.name,{x:l.spawn.x+(i%2)*.63,z:l.spawn.z-Math.floor(i/2)*.66},df)),
      charges:{ward:2,sage:2,salt:3,candle:3},flying:[],shape:seed%3,items:{salt:[]},marks:[],goals,done:[],signals:[],events:[],eventId:0,ritual:true,
      presence:null,tracks:[],mist:null,figure:null,grid:null,orb:null,reports:null,hunts:0,disturbance:0,sealTime:0};
    this.flight=new Map();setupHouse(l,this.s);
    if(l.arrival){
      this.s.players.forEach((p,i)=>{
        Object.assign(p,l.arrival.spawns[i]);
        // The aisle points at the middle of the entrance, including for guests.
        p.yaw=Math.atan2(l.entry.x-p.x,p.z-l.entrance.z);
      });
      setupKit(l,this.s);
    }
    this.inputs={};this.teamSize=team.length;this.nextGrid=0;this.nextSweep=0;this.nextPage=0;this.manifest=0;
    this.contact=new Encounter(this,seed);this.mimic();this.setOptics();
  }
  mimic(){
    if(this.type.id===20){
      this.g.copy=pick(archive.filter(a=>a.id!==20&&a.id!==this.g.copy),this.rand).id;
      this.g.mood=0;this.g.candles=0;this.g.age=this.g.ageTime=0;
    }
  }
  get behavior(){return this.type.id===20?this.g.copy:this.type.id}
  get living(){return this.s.players.filter(operative)}
  outside(p){return !!this.l.arrival?.zone(p)}
  get exposed(){return this.living.filter(p=>!this.outside(p))}
  enterSite(){
    const {s,g}=this;
    if(s.entryAt!==null)return;
    s.entryAt=s.time;this.nextSweep=s.time+this.df.setup;
    for(const k of ['nextHunt','nextRoam','nextEvent','nextAction','nextCopy'])g[k]+=s.time;
    this.announce('Вы на объекте · началась подготовка');
  }
  event(kind,p,detail=''){
    const s=this.s;
    s.events.push({id:++s.eventId,t:s.time,kind,detail,...at(p)});
    if(s.events.length>24)s.events.shift();
    return s.events.at(-1);
  }
  tell(p,msg,duration=3){
    p.notice={msg,until:this.s.time+duration};
  }
  announce(msg){for(const p of this.living)this.tell(p,msg)}
  objective(key){if(!this.s.done.includes(key))this.s.done.push(key)}
  record(p,key){
    if(!p.seen.includes(key))p.seen.push(key);
    if(this.s.marks.includes(key))return;
    this.s.marks.push(key);this.announce('Зафиксировано: '+clues[key][0]+'  ·  J — журнал');
    this.event('proof',p,key);
  }
  cancel(id){stopGesture(this.s.players.find(a=>a.id===id))}
  setInput(id,input={}){
    const n=v=>Number.isFinite(v)?clamp(v,-1,1):0;
    this.inputs[id]={x:n(input.x),z:n(input.z),run:!!input.run,crouch:!!input.crouch,
      yaw:Number.isFinite(input.yaw)?input.yaw%(Math.PI*2):0,pitch:clamp(Number(input.pitch)||0,-1.25,1.3)};
    if(Number.isFinite(input.pull)){
      const p=this.s.players.find(a=>a.id===id);
      if(p?.handle&&this.s.phase!=='end')adjust(this,p,clamp(input.pull,-1,1));
    }
  }
  action(id,act,value){
    const s=this.s,p=s.players.find(a=>a.id===id);
    if(!p||!operative(p)||s.phase==='end')return;
    const input=this.inputs[id];if(input){p.yaw=input.yaw;p.pitch=input.pitch}
    if(act==='cancel'){stopGesture(p);return}
    if(act==='grip'){begin(this,p,focus(this.l,s,p));return}
    if(act==='wind'){
      if(!p.handle&&p.carry!=null&&p.wind==null&&p.hidden===null)p.wind=s.time;
      return;
    }
    if(act==='toss'){
      if(p.wind!=null&&p.carry!=null&&p.hidden===null){
        release(this,p,true,clamp((s.time-p.wind)/.87,0,1));p.cool=s.time+.3;
      }
      stopGesture(p);return;
    }
    if(p.handle||p.wind!=null)return;
    if(act==='guess'&&(value===null||byId(value))){p.choice=value;return}
    if(act==='exit'){
      if(s.phase!=='field')return this.tell(p,'Во время охоты выход заперт');
      if(p.hidden!==null||distance(p,this.l.exit)>this.l.exit.radius||this.l.arrival&&this.l.arrival.zone(p)!=='van')return this.tell(p,this.l.arrival?'Подойдите к пульту выезда в фургоне':'Подойдите к входной двери');
      release(this,p);dropAll(this,p);resetProbe(this,p);p.left=true;this.event('door',p);this.checkEnd();return;
    }
    if(act==='select'&&s.kit)return selectSlot(this,p,value);
    if(act==='select'&&Number.isInteger(value)&&value>=0&&value<10){
      release(this,p);if(p.tool!==value){p.pose={k:'equip',t:s.time};p.tool=value;p.on=value<=4;resetProbe(this,p);p.meter=1;p.reading='';this.event('switch',p)}
      return;
    }
    if(act==='flash'){p.light=!p.light;this.event('switch',p);return}
    if(act==='off'){if(s.kit)quietKit(this,p);p.stowed=false;p.on=false;p.light=false;resetProbe(this,p);p.meter=1;this.tell(p,'Электроника выключена',1.5);return}
    if(act==='lower'&&p.carry!==null){release(this,p);return}
    if(act==='drop'){
      if(p.hidden!==null)return;
      if(p.carry!==null){release(this,p,true,.56);p.cool=s.time+.3}
      else if(s.kit)dropKit(this,p,true);
      return;
    }
    if(act==='swing'){
      const hit=focus(this.l,s,p);
      if(hit?.kind==='closet')useFixture(this,p,this.l.house.fixtures.find(f=>f.kind==='wardrobe'&&f.room===hit.id));
      return;
    }
    if(act==='use'){this.interact(p,value);return}
    if(act==='trigger'&&p.carry!==null){release(this,p,true);p.cool=s.time+.3;return}
    if(p.hidden!==null)return;
    if(this.outside(p)&&['call','candle'].includes(act))return this.tell(p,'Сначала войдите на объект',1.3);
    if(act==='candle'&&p.cool<=s.time){
      if(!s.charges.candle)return this.tell(p,'Воск закончился');
      if(s.items.candle?.lit)return this.tell(p,'Огонь уже горит. Второй пока не нужен.');
      const q=s.items.candle={...place(this.l,s,p),lit:true,until:s.time+90};
      s.charges.candle--;p.cool=s.time+.45;this.event('drop',q);
      this.tell(p,'Свеча горит. Вблизи рассудок убывает вдвое медленнее.');return;
    }
    if(act==='call'&&p.voice<=s.time){
      p.voice=s.time+10;this.event('call',p);p.calm=Math.max(0,p.calm-4);
      if(s.phase==='field'&&distance(p,this.g)<9){
        this.g.nextAction=Math.min(this.g.nextAction,s.time+1.4);
        this.g.nextEvent=Math.min(this.g.nextEvent,s.time+4);
      }
      this.tell(p,'«Кто здесь?»  ·  −4 рассудка',2);return;
    }
    if(act==='trigger'&&p.cool<=s.time){
      if(s.kit&&!current(s,p))return this.tell(p,'В руке ничего нет · выберите предмет',1.1);
      if(this.outside(p)&&[8,9].includes(p.tool))return this.tell(p,'Используйте внутри здания',1.3);
      if(s.kit&&p.tool>=5&&p.tool<=7)return dropKit(this,p);
      p.cool=s.time+.32;p.pose={k:'use',t:s.time};this.tool(p);if(s.kit)syncKit(s,p);
    }
  }
  interact(p,target){
    const s=this.s,q=focus(this.l,s,p);
    if(s.kit&&target!==undefined&&(q?.kind!=='kit'||q.id!==target))
      return this.tell(p,'Предмет уже забрали или он вне досягаемости',1.1);
    if(q?.kind==='kit')return takeKit(this,p,q);
    if(!q&&s.kit){
      if(p.carry!==null)return placeLoose(this,p);
      if(current(s,p))return dropKit(this,p);
    }
    if(!q&&p.carry!==null)return release(this,p);
    if(!q)return this.tell(p,'Подойдите ближе и посмотрите на предмет',1.3);
    if(s.phase==='hunt'&&['drawer','door','cupboard','tap','box'].includes(q.kind))this.contact.distraction(q,4);
    if(s.phase==='field'&&['light','door','box','book','key','ritual'].includes(q.kind))this.usedProps.add(q.kind+':'+q.id);
    switch(q.kind){
      case 'loose':take(this,p,q);break;
      case 'tap':case 'drawer':case 'cupboard':useFixture(this,p,q);break;
      case 'door':quick(this,p,q);break;
      case 'light':{
        s.lights[q.id]=!s.lights[q.id];this.event('switch',q);
        if(s.phase==='field'&&this.behavior===6&&s.lights[q.id]&&this.l.roomAt(this.g)===q.id&&this.contact.rand()<.43)
          this.contact.reply={room:q.id,at:s.time+.38};
        if(s.lights.filter(Boolean).length>=(this.l.map.medium?9:10)){
          s.power=false;s.lights.fill(false);this.event('breaker',q);this.announce('Перегрузка. Щиток: '+this.l.rooms[this.l.map.box].name);
        }else if(!s.power)this.tell(p,'Нет питания. Щиток: '+this.l.rooms[this.l.map.box].name);
        break;
      }
      case 'box':s.power=!s.power;this.event('breaker',q);this.announce(s.power?'Питание восстановлено':'Питание отключено');break;
      case 'closet':
        useFixture(this,p,this.l.house.fixtures[s.wardrobes[q.id]]);break;
      case 'key':s.key=null;this.objective('key');this.event('proof',q);this.announce('Ключ архива найден');break;
      case 'ritual':
        if(!s.ritual||s.phase!=='field')return this.tell(p,'Магнитная лента пуста');
        s.ritual=false;p.calm=clamp(p.calm-24,0,100);
        this.event('answer',q);this.announce('Плёнка: «'+this.l.rooms[this.home].name+'».  −24 рассудка');
        this.g.nextEvent=s.time+3;this.g.nextAction=s.time+.4;break;
      case 'book':
        if(q.written){this.record(p,'w');this.tell(p,'«НЕ ОТВЕЧАЙ ЕМУ»  ·  Письмо в журнале')}
        else this.tell(p,'Пока пусто. Дайте планшету полежать.');break;
      case 'exit':this.tell(p,'Отметьте версию в журнале и подтвердите выезд.');break;
    }
  }
  tool(p){
    const s=this.s,g=this.g,l=this.l,t=s.time,item=s.items,room=l.roomAt(p);
    if(s.kit&&p.tool>=0&&p.tool<=2&&p.on){
      p.on=false;resetProbe(this,p);p.meter=1;this.event('switch',p);return;
    }
    if(p.tool<=4)p.on=true;
    const lower=()=>{
      const spot=place(l,s,p);
      if(p.pose)p.pose.placed=true;
      return {...spot,placed:t,hand:{x:p.x+.35*Math.sin(p.yaw)+.12*Math.cos(p.yaw),
        y:p.crouch?.91:1.25,z:p.z-.35*Math.cos(p.yaw)+.12*Math.sin(p.yaw),yaw:p.yaw}};
    };
    switch(p.tool){
      case 0:verifyReading(this,p);this.event('switch',p);break;
      case 1:case 2:this.event('switch',p);this.tell(p,p.tool===1?'Измерение непрерывно. Ищите недавний стук.':'Ищите ладонь на выключателе или следы после соли.',2);break;
      case 3:{
        if(p.radio>t)return;
        p.radio=t+2.5;p.reading='ШУМ';this.event('radio',p);
        if(this.outside(p))return this.tell(p,'На улице только шум',1.25);
        if(lit(s,room))return this.tell(p,'Слишком светло. Выключите потолочный свет.');
        if(s.phase==='field'&&this.traces.includes('r')&&distance(p,g)<4&&l.clear(p,g,s.open,s)&&this.rand()<.7){
          p.reading=this.behavior===22&&distance(p,g)<1&&this.rand()<1/3?'ДЫХАНИЕ':pick(['РЯДОМ','СЛЫШУ','УХОДИ'],this.rand);
          this.event('answer',g);this.record(p,'r');if(this.behavior===21)p.cursed=true;
        }else this.tell(p,'Только шум. Смените позицию или повторите.',2);break;
      }
      case 4:{
        if(!p.film)return this.tell(p,'Плёнка кончилась. Ночное зрение доступно.');
        p.film--;p.shot=t+.28;this.event('camera',p);
        if(s.figure&&s.figure.visible&&watched(l,s,p,s.figure,9,.73)){
          this.objective('image');this.tell(p,'Явление на плёнке');
          if(this.behavior===2&&s.phase==='field')this.contact.finishEvent()
        }else this.tell(p,'Кадр без явления  ·  осталось '+p.film,1.5);
        break;
      }
      case 5:item.dots={...lower(),set:t};this.nextGrid=t+3;this.event('drop',item.dots);this.tell(p,'Сетка установлена. Наблюдайте с расстояния.');break;
      case 6:
        item.book={...lower(),kind:'book',radius:1.72,written:item.book?.written||false};
        this.nextPage=t+5;this.event('drop',item.book);this.tell(p,'Планшет оставлен. E — прочесть рядом.');break;
      case 7:
        if(!s.charges.ward)return this.tell(p,'Печать выгорела');
        item.ward=lower();this.event('drop',item.ward);this.tell(p,'Печать на месте  ·  зарядов '+s.charges.ward);break;
      case 8:
        if(!s.charges.sage)return this.tell(p,'Полынь закончилась');
        s.charges.sage--;if(p.pose)p.pose.lit=true;this.event('sage',p);s.smoke={...at(p),until:t+6};
        this.tell(p,'Полынь тлеет  ·  осталось '+s.charges.sage);
        this.sage();break;
      case 9:
        if(!s.charges.salt)return this.tell(p,'Соль закончилась');
        s.charges.salt--;item.salt.push({...place(l,s,p),crushed:false,placed:t});this.event('drop',p);this.tell(p,'Соль рассыпана  ·  осталось '+s.charges.salt);break;
    }
  }
  sage(){
    const {s,g}=this,t=s.time,id=this.behavior;
    if(!s.smoke||s.smoke.used||s.smoke.until<=t||distance(s.smoke,g)>4)return;
    s.smoke.used=true;this.objective('sage');
    if(g.blocked<=t)g.blocked=t+(id===0?180:id===9?60:90);
    if(s.phase!=='field'){
      this.contact.smear(id===21?7:id===25?[5,4,6][g.mood]:5);
      this.announce('Он потерял след. Уходите.');
    }
  }
  walk(p,dt){
    const i=this.inputs[p.id]||{},l=this.l,s=this.s;
    p.yaw=i.yaw??p.yaw;p.pitch=i.pitch??p.pitch;
    let x=i.x||0,z=i.z||0;
    const mag=Math.hypot(x,z);if(mag>1){x/=mag;z/=mag}
    p.crouch=!!i.crouch;
    const before=at(p),canMove=p.hidden===null&&mag>.01;
    stamina(p,canMove&&i.run&&!p.crouch,dt);
    if(canMove){
      const a=Math.sin(p.yaw),b=Math.cos(p.yaw),v=(p.crouch?.94:p.run?3:1.6)*dt;
      const dz=(x*a-z*b)*v;
      const locked=l.entrance&&s.phase!=='field'&&(p.z<l.entrance.z)!==(p.z+dz<l.entrance.z);
      move(l,p,(x*b+z*a)*v,locked?0:dz,s.open,s);
    }
    if(p.handle)adjust(this,p,(p.handle.goal??p.handle.start)-p.handle.start);
    shelter(this,p);
    const diff=distance(before,p);p.moving=diff>.0001;
    if(dt>0){p.vx=(p.x-before.x)/dt;p.vz=(p.z-before.z)/dt}
    if(p.moving){
      p.beat=(p.beat??.68)+dt/stride(p);
      if(p.beat>=1){p.beat%=1;emitStep(this,p);p.paceUntil=s.time+.37}
    }else p.beat=.68;
    p.distance+=diff;
    const room=l.roomAt(p);
    if(this.outside(p)){
      p.strained=false;p.meter=1;
      this.night.set(p,Math.max(0,(this.night.get(p)||0)-dt*3));
      readProbe(this,p,room,dt);return;
    }
    this.enterSite();
    if(!p.visited.includes(room))p.visited.push(room);
    const dark=!lit(s,room);
    // A long unbroken dark watch is taxing. Real ceiling lights stop the loss
    // and let the eye adapt back; a torch alone is not a safe room.
    const exposure=clamp((this.night.get(p)||0)+(dark?dt:-dt*3),0,58);
    this.night.set(p,exposure);p.strained=dark&&exposure>=22;
    if(dark){
      const base=(l.map.medium?.08:.12)*(this.teamSize===1?.5:1);
      const strain=clamp((exposure-18)/40,0,1)*(.12+(powered(p)?.05:0));
      const candle=s.items.candle,fire=candle?.lit&&distance(candle,p)<3&&l.clear(candle,p,s.open,s);
      p.calm=clamp(p.calm-dt*(base+strain)*this.df.drain*(p.cursed?2:1)*(fire?.5:1),0,100);
    }
    readProbe(this,p,room,dt);
  }
  observe(p){
    const s=this.s,l=this.l,t=s.time;
    if(p.hidden!==null||this.outside(p))return;
    if(p.tool===1&&p.on){
      const prev=p.meter;
      p.meter=Math.max(1,...s.signals.filter(v=>v.end>t&&distance(p,v)<4&&l.clear(p,v,s.open,s)).map(v=>v.strength));
      if(p.meter>1){
        if(prev!==p.meter)this.event('emf',p,String(p.meter));
        this.objective('emf');if(p.meter===5)this.record(p,'e');
      }
    }
    if(p.tool===2&&p.on&&s.signals.some(a=>a.print&&a.fades>t&&watched(l,s,p,a,3.4,.86)))this.record(p,'u');
    if(p.tool===2&&p.on&&s.tracks.some(mark=>watched(l,s,p,mark,2.9,.82)&&p.pitch<-.14))this.record(p,'u');
    if(p.tool===4&&p.on&&s.orb&&watched(l,s,p,s.orb,7,.72))this.record(p,'o');
    if(s.grid&&(!s.grid.optics||p.tool===4&&p.on)&&watched(l,s,p,s.grid,7,.57))this.record(p,'d');
    if(s.figure&&s.figure.visible&&watched(l,s,p,s.figure,8,.44)){
      if(s.phase==='field'){this.objective('sight');p.eventSeen=t+1.7}
      if(!p.fright||p.fright<=t){
        p.fright=t+9;
        if(s.phase==='hunt')p.calm=Math.max(0,p.calm-(this.behavior===2?7:3));
        this.event('fear',p,p.id);
      }
    }
  }
  blow(){
    const {s,g}=this,q=s.items.candle;
    if(!q?.lit)return;
    q.lit=false;this.event('wind',q);
    if(this.behavior===16){
      g.candles++;
      if(g.candles===3&&(g.blocked>s.time||s.phase!=='field'))g.candles=0;
    }
  }
  disturb(source=null){
    const s=this.s,t=s.time,l=this.l,room=source||l.rooms[l.roomAt(this.g)],q=room.switch;
    if(this.behavior===8&&this.living.some(p=>l.roomAt(p)===room.id)&&this.rand()<.65)return;
    if(!source&&s.items.candle?.lit&&distance(s.items.candle,this.g)<5&&(this.behavior===16||this.rand()<.23))this.blow();
    const strength=this.traces.includes('e')&&this.rand()<1/3?5:(this.rand()<.4?3:2);
    const print=this.traces.includes('u')&&(this.behavior!==19||this.rand()<.75);
    const extra=print&&this.behavior===19&&this.rand()<1/6;
    s.signals=s.signals.filter(a=>a.id!==room.id||a.end>t||!print);
    s.signals.push({...at(q),id:room.id,strength,print,extra,end:t+16,fades:t+(print?120:16)});
    if(this.behavior===6||this.rand()<.36)s.lights[room.id]=false;
    this.event(this.rand()<.5?'knock':'glass',q);
    s.disturbance=t+1.4;s.touched=room.id;
    const count=this.behavior===3&&this.rand()<.5?4:1;
    for(let i=0;i<count;i++){
      // Ceramic insulators knock loose from the terminal strip with a short parabolic arc.
      const angle=(i-1.5)*.42;
      s.flying.push({x:q.x,z:q.z+.08,dx:-.92+Math.sin(angle)*1.8,dz:1.79+Math.cos(angle)*.81,at:t+i*.08});
    }
    if(this.behavior===17&&!source&&this.rand()<.5){
      const other=l.rooms[pick(room.links,this.rand)];
      this.contact.echo={...at(other),until:t+20};this.disturb(other);
    }
  }
  setOptics(){
    const {s,g,l}=this,t=s.time,r=l.rooms[this.home];
    if(this.traces.includes('o'))s.orb={x:r.x+Math.cos(t*.81)*.91,z:r.z+Math.sin(t*.68)*1.05,y:1.52+.33*Math.sin(t*1.7)};
    if(s.grid&&s.grid.until<=t)s.grid=null;
    const {dots,book,salt}=s.items;
    if(s.phase==='field'&&!this.contact.event){
      if(dots&&!this.outside(dots)&&t>this.nextGrid&&distance(g,dots)<2.5&&this.traces.includes('d')&&l.clear(g,dots,s.open,s)){
        s.grid={...at(g),until:t+3.25,optics:this.type.id===14};this.nextGrid=t+9;
      }
      if(book&&!this.outside(book)&&!book.written&&t>this.nextPage&&distance(g,book)<4&&l.clear(g,book,s.open,s)){
        this.nextPage=t+6;
        if(this.traces.includes('w')&&this.rand()<.67){book.written=true;this.event('write',book)}
      }
    }
    for(const trap of salt)if(!trap.crushed&&distance(trap,g)<.68&&this.behavior!==1&&!(this.behavior===25&&g.mood===1)){
      trap.crushed=true;if(this.traces.includes('u'))this.contact.ink=t+6;this.objective('salt');this.event('salt',trap);
      if(this.behavior===25){g.mood=1;g.nextMood=t+19}
    }
  }
  pressure(){
    const s=this.s,id=this.behavior,g=this.g;
    const local=this.l.roomAt(g);
    const speaking=this.exposed.some(p=>p.voice>s.time+8&&distance(g,p)<2.5);
    const electric=this.exposed.some(p=>powered(p)&&distance(g,p)<6)||s.items.dots&&!this.outside(s.items.dots)&&distance(g,s.items.dots)<6||s.kit?.some(q=>q.on&&q.place==='floor'&&!this.outside(q)&&distance(g,q)<6);
    const threshold=id===8?35:id===9?70:id===23?clamp(75-6*g.age,15,75):id===6?lit(s,local)?40:60:
      id===12&&speaking?80:id===18&&electric?65:id===16?60:id===22?40:50;
    const active=this.exposed;
    const target=active.find(p=>p.id===g.prey);
    const calm=id===4&&target?target.calm:active.reduce((n,p)=>n+p.calm,0)/Math.max(1,active.length);
    return {calm,threshold};
  }
  beginHunt(){
    const {s,g}=this,t=s.time,id=this.behavior;
    if(t<g.blocked||t<g.nextHunt||s.phase!=='field')return false;
    const start=this.contact.legalOrigin();
    if(!start||!this.exposed.length||s.entryAt===null)return false;
    if(id===8&&this.living.some(p=>this.l.roomAt(p)===this.l.roomAt(start)))return false;
    if(id===16&&s.items.candle?.lit&&distance(start,s.items.candle)<4){this.blow();g.nextHunt=t+4;return false}
    const wardRange=id===9?6:id===25?[4,2,5][g.mood]:4;
    if(s.items.ward&&!this.outside(s.items.ward)&&s.charges.ward>0&&distance(start,s.items.ward)<=wardRange){
      s.charges.ward--;g.nextHunt=t+(id===9?20:25);s.sealTime=t+5;
      if(id===25&&g.mood===0){g.mood=1;g.nextMood=t+28}
      this.event('burn',s.items.ward);this.objective('ward');this.announce('Печать сорвала охоту. Зарядов: '+s.charges.ward);return false;
    }
    Object.assign(g,start);g.count=this.usedProps.size;this.usedProps.clear();
    s.phase='grace';s.phaseUntil=t+this.df.grace;s.hunts++;
    this.manifest=0;this.contact.start();
    if(id===4&&!this.exposed.some(p=>p.id===g.prey))g.prey=this.exposed[0]?.id;
    return true;
  }
  endHunt(){
    const {s,g}=this;s.phase='field';s.phaseUntil=0;
    this.failedRolls=0;g.nextHunt=s.time+(this.behavior===9?20:25);g.nextRoam=0;g.nextEvent=s.time+15;
    this.contact.finish();g.line=1;g.stunned=0;
    if(this.living.length)this.objective('escape');
    this.event('release',g);this.announce('Замки открыты. Охота закончилась.');
  }
  hunt(dt){this.contact.hunt(dt)}
  disconnect(id){
    const p=this.s.players.find(a=>a.id===id);
    if(p&&operative(p)){stopGesture(p);release(this,p);dropAll(this,p);resetProbe(this,p);p.dead=true;p.disconnect=true;this.checkEnd()}
  }
  checkEnd(){
    if(this.living.length||this.s.phase==='end')return;
    const s=this.s,df=this.df;
    s.phase='end';s.presence=s.figure=null;s.reports={};
    for(const p of s.players){
      const right=p.choice===this.type.id;
      s.reports[p.id]={actual:this.type.id,home:this.home,traces:this.traces,right,
        ...pay({right,alive:!p.dead,goals:s.goals,done:s.done,medium:this.l.map.medium,mult:df.mult,
          all:this.traces.every(k=>s.marks.includes(k)),foundKey:!s.key})};
    }
  }
  step(dt){
    if(this.s.phase==='end'||!Number.isFinite(dt)||dt<=0)return;
    // Keep physical checks at 30 Hz or better even after a long render frame.
    const n=Math.ceil(dt*30-1e-9);
    if(n>1){for(let j=0;j<n&&this.s.phase!=='end';j++)this.step(dt/n);return}
    const {s,l,g}=this;
    s.time+=dt;const t=s.time;
    if(t>=g.nextCopy&&s.phase==='field'&&!this.contact.event){this.mimic();g.nextCopy=t+30}
    const id=this.behavior;
    for(const p of this.living)this.walk(p,dt);
    tickHouse(this,dt);
    if(s.entryAt===null){tickKit(this,dt);return}
    this.temperatures.forEach((v,i)=>{
      const cold=i===this.home,rate=cold?(v>8?-.1:-.033):s.power?.025:v>10?-.1:0;
      this.temperatures[i]=clamp(v+dt*rate,cold&&this.traces.includes('f')?-10:1,20);
    });
    if(id===23&&s.phase==='field'&&this.exposed.some(p=>distance(g,p)<5)){
      g.ageTime+=dt;if(g.ageTime>32){g.age=Math.min(9,g.age+1);g.ageTime=0}
    }
    s.flying=s.flying.filter(q=>t-q.at<10);
    if(s.items.candle?.lit&&s.items.candle.until<t)s.items.candle.lit=false;
    if(g.mood&&t>=g.nextMood){g.mood=g.mood===1?2:0;g.nextMood=t+22}
    this.sage();
    this.contact.still=true;
    this.contact.portals(dt);
    if(s.phase==='field'){
      this.contact.peaceful(dt);
      if(!this.contact.event&&t>g.nextHunt&&t>g.blocked&&t>this.nextSweep&&this.exposed.length){
        this.nextSweep=t+4;
        const {calm,threshold}=this.pressure();
        if(id===16&&g.candles>=3){g.candles=0;this.beginHunt()}
        else if(calm>threshold)this.failedRolls=0;
        else if(this.rand()<.58+.21*this.failedRolls){
          if(this.beginHunt())this.failedRolls=0;
        }else this.failedRolls++;
      }
    }else this.hunt(dt);
    if(s.phase==='end')return;
    s.signals=s.signals.filter(q=>q.fades>t);s.tracks=s.tracks.filter(q=>q.until>t);
    if(s.mist&&s.mist.at+1.4<t)s.mist=null;
    this.setOptics();this.contact.publish();
    for(const p of this.living)this.observe(p);
    tickKit(this,dt);
  }
}
