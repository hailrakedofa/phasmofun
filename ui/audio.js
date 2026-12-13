import {clamp,randFrom,distance} from '../game/rules.js';
import {soundPath,footGain} from '../game/acoustics.js';

// No input devices, network samples or downloaded impulse responses. A shared
// two-channel early/reflected room, a warm limiter and the master AFTER the reverb.
const smooth=(param,v,t,lag=.08)=>{param.cancelScheduledValues(t);param.setTargetAtTime(v,t,lag)};
const open={pan:0,cut:14500,gain:1,wet:.13};
const surfaces={
  // heel: start / finish, sole scrape, secondary resonances, decay, reflection
  wood:[171,56,1150,378,606,.31,.17],
  rug:[104,47,466,205,417,.17,.046],
  tile:[221,76,2400,758,1678,.37,.26],
  concrete:[137,54,1580,508,869,.25,.22],
  vinyl:[186,68,1840,622,953,.24,.123]
};
export class AudioDesk{
  constructor(options){
    this.opt=options;this.reset();this.live=0;this.enabled=false;
  }
  reset(){
    this.last=0;this.emf=0;this.floorEMF=new Map();this.heart=0;this.air=0;this.listen=0;
    this.lastStateTime=-1;this.initial=true;this.shimmer=0;
  }
  start(){
    if(this.ctx){this.ctx.resume().catch(()=>{});return}
    if(!window.AudioContext)return;
    const c=this.ctx=new AudioContext(),rng=randFrom(144721);
    this.main=c.createGain();this.main.gain.value=0;this.main.connect(c.destination);
    this.bus=c.createGain();
    const guard=c.createDynamicsCompressor();
    guard.threshold.value=-17;guard.knee.value=12;guard.ratio.value=7;guard.attack.value=.004;guard.release.value=.225;
    this.bus.connect(guard).connect(this.main);
    const ir=c.createBuffer(2,Math.floor(c.sampleRate*.87),c.sampleRate);
    for(let j=0;j<2;j++){
      const d=ir.getChannelData(j);let v=0;
      for(let k=0;k<d.length;k++){
        const z=k/c.sampleRate;if(z<.027)continue;
        v=.62*v+(rng()-.5)*.41;d[k]=v*Math.pow(1-z/.87,3.7)*.079;
      }
      for(const t of [.018,.032,.058,.086,.121])d[Math.floor((t+.0031*rng())*c.sampleRate)]=(.31-t)*(rng()<.5?-1:1);
    }
    this.send=c.createConvolver();this.send.normalize=false;this.send.buffer=ir;this.send.connect(this.bus);
    const buf=this.noise=c.createBuffer(1,c.sampleRate*3,c.sampleRate);
    const d=buf.getChannelData(0);let v=0;
    for(let j=0;j<d.length;j++){v=.53*v+(rng()-.5)*.93;d[j]=v}
    this.water=this.bed(1510);this.wind=this.bed(213);this.hiss=this.bed(2540);
    this.low=this.bed(45.21,true);this.odd=this.bed(66.71,true);
    this.ether=this.bed(407);this.static=this.bed(3800);this.distant=this.bed(88.39,true);
    this.volume(true);
  }
  volume(full){
    this.enabled=full;
    if(this.ctx)smooth(this.main.gain,full?clamp(this.opt.volume,0,1)*.88:0,this.ctx.currentTime,.03);
  }
  bed(hz,tone=false){
    const c=this.ctx,s=tone?c.createOscillator():c.createBufferSource();
    const g=c.createGain(),p=c.createStereoPanner();let curve;
    if(tone){curve=s.frequency;s.connect(g)}
    else{
      const f=c.createBiquadFilter();s.buffer=this.noise;s.loop=true;
      f.type='bandpass';f.Q.value=.87;s.connect(f).connect(g);curve=f.frequency;
    }
    curve.value=hz;g.gain.value=0;g.connect(p).connect(this.bus);s.start();
    return (amp,pan=0,freq=hz,lag=.11)=>{
      smooth(g.gain,amp,c.currentTime,lag);smooth(p.pan,pan,c.currentTime,lag);smooth(curve,freq,c.currentTime,lag);
    };
  }
  // Every envelope has a scheduled stop and a bounded soft tail.
  sound(freq,end,seconds,level,pan=0,delay=0,kind='sine',dest=this.bus,take=0,rise=.009){
    if(!this.ctx||!this.enabled||this.opt.volume<=0||level<.0003||this.live>=116)return;
    const c=this.ctx,t=c.currentTime+delay,g=c.createGain();
    g.gain.setValueAtTime(.00001,t);g.gain.linearRampToValueAtTime(level,t+Math.min(.48*seconds,rise));
    g.gain.exponentialRampToValueAtTime(.00001,t+seconds);
    if(pan!==0){
      const p=c.createStereoPanner();p.pan.value=clamp(pan,-1,1);g.connect(p).connect(dest);
    }else g.connect(dest);
    let s,curve;
    if(kind==='noise'){
      s=c.createBufferSource();s.buffer=this.noise;s.loop=true;
      const f=c.createBiquadFilter();f.type='bandpass';f.Q.value=1.18;
      s.connect(f).connect(g);curve=f.frequency;
    }else{s=c.createOscillator();s.type=kind;curve=s.frequency;s.connect(g)}
    curve.setValueAtTime(freq,t);curve.exponentialRampToValueAtTime(end,t+seconds);
    this.live++;s.onended=()=>{s.disconnect();g.disconnect();this.live--};
    if(kind==='noise')s.start(t,take%2.74);else s.start(t);
    s.stop(t+seconds+.011);
  }
  channel(info,take=0){
    const c=this.ctx,f=c.createBiquadFilter(),p=c.createStereoPanner(),g=c.createGain(),w=c.createGain();
    f.type='lowpass';f.frequency.value=info.cut;f.Q.value=.21;
    p.pan.value=clamp(info.pan,-1,1);g.gain.value=info.gain;w.gain.value=info.wet;
    f.connect(p).connect(g).connect(this.bus);g.connect(w).connect(this.send);
    const play=(a,b,dur,gain,delay=0,kind='sine',rise=.009)=>this.sound(a,b,dur,gain,0,delay,kind,f,take*.37+delay,rise);
    return {play,hiss:(a,b,dur,gain,delay=0,rise)=>play(a,b,dur,gain,delay,'noise',rise)};
  }
  step(e,path){
    const ghost=e.kind==='foot',h=surfaces[e.floor]||surfaces.wood;
    const factor=1+((e.take||0)-3.5)*.021,rate=(ghost?.7:1)*factor;
    const level=footGain(e.floor||'wood',e.kind,e.detail)*(ghost?1.08:1.34);
    const v=Math.pow(level,.76)*(e.distant?.6:1);
    const rapid=e.detail==='fast'||e.detail==='run';
    const {play,hiss}=this.channel({...path,pan:path.pan+.04*(e.side||0),wet:path.wet+h[6]},e.take);
    const toe=(rapid?.064:.093)/rate;
    play(h[0]*rate,h[1]*rate,h[5]/rate,.93*v);
    hiss(h[2]*rate,129,h[5]*1.21/rate,1.34*v,0,.014);
    play(h[3]*rate,h[3]*rate*.945,h[5]*.81/rate,.125*v,.014);
    play(h[0]*rate*.85,h[1]*rate,.17/rate,.44*v,toe);
    hiss(h[2]*rate*1.19,h[4]*rate,.174/rate,.72*v,toe,.017);
    if(e.floor==='wood'&&e.take%3===0)play(287*rate,420*rate,.37,.09*v,toe,'triangle',.052);
    if(e.floor==='tile')play(h[4]*rate,h[4]*rate*.986,.21,.065*v,toe);
    // Cloth displacement and a caught heel, local to the moving foot. These are
    // part of the same filtered bus, not an additional omnipresent scare.
    if(ghost&&!e.distant){
      const drag=rapid?.115:.19;
      hiss(361*factor,1132*factor,drag,.28*v,toe*.47,.035);
      if(e.take%4===1&&e.floor!=='rug')hiss(h[2]*.59,504,.16,.177*v,toe*1.08,.052);
    }
  }
  // Inharmonic double strokes and breath filtered through two moving formants.
  throat(e,path){
    const {play,hiss}=this.channel(path,e.id%7);
    const k=Number(e.detail)||0,base=[77,89,63,119,102,68,151][k];
    const sung=k===6,b=base*(1+.026*Math.sin(e.id)),hold=sung?1.93:1.41;
    const glide=sung?b*(e.id%2?.89:1.12):b*.8;
    hiss(580+k*75,241,hold,.47,0,.22);
    hiss(1830-71*k,589,.77,.24,.32,.16);
    play(b,glide,hold,.124,.136,'triangle',.24);
    play(b*2.021,glide*1.98,hold,.068,.113,'sine',.26);
    play(b*3.03,glide*3.06,hold,.033,.159,'sine',.29);
    if(!sung)for(let j=0;j<4;j++)hiss(211+k*31,379,.123,.27,.51+j*.083,.026);
    else play(b*1.506,glide*1.5,1.2,.068,.48,'sine',.17);
  }
  lost(){
    if(!this.ctx||!this.enabled||this.opt.volume<=0)return;
    for(const bed of [this.ether,this.static,this.low,this.odd,this.distant,this.wind,this.water,this.hiss])bed(0);
    const {play,hiss}=this.channel({...open,wet:.26},8);
    hiss(248,1960,1.84,.8,0,.28);play(172,35,1.51,.48,0,'triangle',.13);
    play(84,36,1.76,.56,.086,'sine',.31);
    hiss(3200,293,.56,.59,.53);play(1282,781,1.94,.038,.59,'sine',.17);
    play(112,49,.32,.27,1.18);play(92,40,.37,.19,1.46);
    hiss(4096,77,.24,.38,2.05);
  }
  frame(s,p,yaw,l){
    if(!this.ctx)return;
    const t=s.time,now=this.ctx.currentTime,hunt=s.phase==='hunt'||s.phase==='grace';
    if(t<this.lastStateTime-.2)this.reset();
    this.lastStateTime=t;
    if(this.opt.volume===0||!this.enabled){this.last=s.eventId;return}
    // Limit graph updates even on uncapped renderers.
    if(now>=this.listen){
      this.listen=now+.035;
      let strength=0,balance=0,hz=1550;
      for(const f of l.house.fixtures){
        if(f.kind!=='tap'||!s.fittings[f.id])continue;
        const a=soundPath(l,s,p,f,yaw,13),flow=a.gain*.22;
        if(flow>strength){strength=flow;balance=a.pan;hz=Math.min(hz,a.cut)}
      }
      this.water(strength*(.94+.06*Math.sin(12*t)),balance,hz);
      const m=s.presence,path=m&&soundPath(l,s,p,m,yaw,12);
      const power=path?.gain||0,inCabinet=p.hidden!==null;
      const zone=l.arrival?.zone(p),truck=zone==='van',yard=zone==='yard';
      const leak=l.entrance&&!zone?clamp(1-distance(p,l.entrance)/5,0,1)*(+s.open[l.entrance.id]):0;
      const rain=(s.map===0?.034:s.map===1?.026:.014)*(inCabinet?.18:truck?.65:yard?2.07:1+.84*leak);
      this.hiss(rain,truck?.38:.15,truck?1525:yard?2851:2410,.24);
      const gust=(.084+Math.sin(t*.44)*.027)*(inCabinet?.42:truck?.46:yard?1.65:1+.57*leak);
      this.wind(gust,Math.sin(t*.16)*.25,219+s.map*36+(yard?151:0),.21);
      this.low(truck?.044:yard?.018:.027+.009*Math.sin(t*.26),0,truck?52:43.1+s.map*2.5,.22);
      this.odd(.015+.036*power,-.13,62+.51*Math.sin(t*.45));
      this.distant(.028*power,path?.pan||0,88.39+Math.sin(t*.957)*.67);
      this.ether(power*(m?.mode==='air'?.21:.104),path?.pan||0,325+147*Math.sin(t*1.3));
      const near=m&&m.radius&&distance(m,p)<m.radius&&(p.light||p.on&&p.tool<=4);
      this.static(near?.04+.055*Math.sin(10.8*t)**2:0,0,3150+442*Math.cos(t*4.5),.044);
      const exert=p.tired||p.run||p.energy<1.4;
      if((hunt&&power>.085||exert||p.calm<42)&&t>this.heart){
        this.heart=t+(exert?.549:.94-.42*power);
        this.sound(89,42,.24,.15+.11*power);this.sound(79,39,.23,.116,0,.158);
      }
      if((exert||hunt&&power>.28)&&t>this.air){
        this.air=t+(exert?1.08:1.86);
        this.sound(638,1382,.643,.18,0,0,'noise',this.bus,.87,.16);
        this.sound(920,381,.68,.23,0,.42,'noise',this.bus,1.25,.12);
      }
      if(p.tool===1&&p.on&&p.meter>=2&&t>this.emf){
        this.emf=t+.86-p.meter*.139;this.sound(480+p.meter*108,920,.096,.085);
      }
      for(const q of s.kit||[]){
        if(q.tool!==1||!q.on||q.place!=='floor'||q.meter<2||t<(this.floorEMF.get(q.id)||0))continue;
        this.floorEMF.set(q.id,t+.86-q.meter*.139);
        const a=soundPath(l,s,p,q,yaw,13);
        if(a.gain>.005)this.channel(a,q.id%7).play(480+q.meter*108,920,.096,.083);
      }
    }
    for(const e of s.events){
      if(e.id<=this.last)continue;
      this.last=e.id;
      if(t-e.t>(this.initial&&t>1?.18:.66))continue;
      const path=soundPath(l,s,p,e,yaw,e.range||20);
      if(path.gain<.005)continue;
      if(e.kind==='step'||e.kind==='foot'){this.step(e,path);continue}
      if(e.kind==='throat'){this.throat(e,path);continue}
      if(e.kind==='fear'&&e.detail!==p.id||e.kind==='caught'&&e.detail===p.id)continue;
      const {play,hiss}=this.channel(path,e.id%7);
      switch(e.kind){
        case 'lock':play(153,53,.416,.63);hiss(2182,441,.34,.75,.064);play(246,92,.54,.63,.237);break;
        case 'short':case 'surge':hiss(4110,712,.467,.5);play(157,93,.42,.21,.135,'triangle');break;
        case 'scrape':hiss(953,176,.27,.24,.013,.048);play(223,78,.14,.069,.089);break;
        case 'scratch':hiss(649,1819,.62,.53,0,.11);play(349,217,.56,.07,.08,'triangle',.13);break;
        case 'exhale':case 'draft':hiss(189,1363,1.35,.72,0,.17);hiss(1466,290,.92,.56,.41,.07);break;
        case 'rustle':hiss(958,230,.91,.48,.02,.137);hiss(749,377,.53,.41,.263,.09);break;
        case 'vanish':hiss(1508,231,.82,.26);break;
        case 'knuckle':for(const i of [0,.17,.71]){play(115,51,.31,.66,i);hiss(736,249,.22,.43,i)}break;
        case 'impact':{
          const freq=e.detail==='metal'?733:e.detail==='bottle'?1724:1067;
          play(freq,freq*.98,.37,.24);play(freq*1.414,freq*1.402,.27,.11,.013);
          hiss(470,123,.17,.42);break;
        }
        case 'take':hiss(1190,481,.12,.13);play(247,172,.086,.062);break;
        case 'hurl':hiss(911,173,.27,.263);break;
        case 'tapOn':case 'tapOff':hiss(3100,1466,.16,.22);play(790,489,.22,.09);play(660,552,.146,.08,.18);break;
        case 'drawer':case 'hinge':hiss(540,222,.47,.36);play(276,407,.36,.083,.04,'triangle');play(107,48,.22,.21,.27);break;
        case 'switch':case 'drop':case 'salt':hiss(2600,820,.154,.23);play(271,124,.076,.06);break;
        case 'door':hiss(821,144,.653,.37);play(476,156,.59,.091,.06,'triangle');play(118,37,.27,.32,.29);break;
        case 'breaker':hiss(1259,200,.274,.65);play(203,54,.622,.45);break;
        case 'glass':for(let j=0;j<5;j++)play(825+j*141,764+j*141,.82,.14,j*.049);break;
        case 'knock':for(let j=0;j<3;j++){play(188,61,.34,.56,j*.24);hiss(481,131,.247,.54,j*.24)}break;
        case 'beep':play(790,790,.097,.12);break;
        case 'proof':play(508,508,.42,.081);play(762,762,.63,.116,.145);break;
        case 'radio':hiss(1600,600,1.4,.51);play(1744,1406,.301,.044);break;
        case 'answer':for(let i=0;i<5;i++){hiss(441+i*163,907-i*111,1.046,.34,i*.117);play(216+i*9,80,.34,.15,i*.096,'triangle')}break;
        case 'camera':hiss(3912,481,.16,.37);hiss(1441,500,.167,.33,.101);break;
        case 'wind':case 'sage':case 'burn':case 'write':hiss(641,2980,1.89,.39);break;
        case 'call':play(379,180,.651,.16);hiss(931,696,1.1,.28);break;
        case 'fear':hiss(970,148,.94,.26,.04,.15);play(155,39,1.06,.27);break;
        case 'appear':hiss(738,178,1.75,.51,.04,.17);play(173,46,1.78,.32,.02,'sine',.11);break;
        case 'caught':hiss(1101,58,1.89,.76);play(492,41,1.42,.34,0,'triangle');break;
        case 'release':play(209,165,1,.16);play(288,234,1.11,.13,.196);break;
      }
    }
    this.initial=false;
  }
}
