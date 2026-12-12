// Small synthetic audio engine. There are no fetched samples or microphone requests.
export class AudioDesk{
  constructor(options){this.opt=options;this.last=0;this.heart=0;this.emf=0}
  start(){
    if(this.ctx){this.ctx.resume().catch(()=>{});return}
    if(!window.AudioContext)return;
    const c=this.ctx=new AudioContext();
    this.main=c.createGain();this.main.gain.value=0;this.main.connect(c.destination);
    const buf=this.noise=c.createBuffer(1,c.sampleRate*3,c.sampleRate);
    const d=buf.getChannelData(0);let v=0;
    for(let j=0;j<d.length;j++){v=.67*v+(Math.random()-.5)*.67;d[j]=v}
    this.water=this.bed(1470,0);this.pan=c.createStereoPanner();
    this.water.disconnect();this.water.connect(this.pan).connect(this.main);
    this.wind=this.bed(260,.077);this.hiss=this.bed(2030,.028);
    this.low=this.drone(42,.051);this.odd=this.drone(63.1,.024);
    this.volume(true);
  }
  volume(full){if(this.ctx)this.main.gain.setTargetAtTime(full?this.opt.volume*.68:0,this.ctx.currentTime,.056)}
  bed(hz,level){
    const c=this.ctx,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
    s.buffer=this.noise;s.loop=true;f.type='bandpass';f.frequency.value=hz;
    g.gain.value=level;s.connect(f).connect(g).connect(this.main);s.start();return g;
  }
  drone(freq,level){
    const c=this.ctx,s=c.createOscillator(),g=c.createGain();s.frequency.value=freq;g.gain.value=level;
    s.connect(g).connect(this.main);s.start();return g;
  }
  sound(freq,end,seconds,level,pan=0,delay=0,kind='sine'){
    if(!this.ctx||this.opt.volume===0)return;
    const c=this.ctx,t=c.currentTime+delay,g=c.createGain(),p=c.createStereoPanner();
    p.pan.value=pan;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(Math.max(.001,level),t+.009);
    g.gain.exponentialRampToValueAtTime(.0001,t+seconds);
    g.connect(p).connect(this.main);
    let s,curve;
    if(kind==='noise'){
      s=c.createBufferSource();s.buffer=this.noise;s.loop=true;
      const f=c.createBiquadFilter();f.type='bandpass';f.Q.value=1.68;
      s.connect(f).connect(g);curve=f.frequency;
    }else{s=c.createOscillator();s.type=kind;curve=s.frequency;s.connect(g)}
    curve.setValueAtTime(freq,t);curve.exponentialRampToValueAtTime(end,t+seconds);
    s.start(t);s.stop(t+seconds+.02);
  }
  frame(s,p,yaw,l){
    if(!this.ctx)return;
    const t=s.time,c=this.ctx,hunt=s.phase==='hunt'||s.phase==='grace';
    let strength=0,balance=0;
    for(const f of l.house.fixtures){
      if(f.kind!=='tap'||!s.fittings[f.id])continue;
      const dx=f.x-p.x,dz=f.z-p.z,d=Math.hypot(dx,dz);
      const flow=(l.clear(p,f,s.open)?.21:.044)/(1+d*d*.28);
      if(flow>strength){strength=flow;balance=(dx*Math.cos(yaw)+dz*Math.sin(yaw))/(d+.25)}
    }
    this.water.gain.setTargetAtTime(strength*(.94+.06*Math.sin(12*t)),c.currentTime,.094);
    this.pan.pan.setTargetAtTime(balance,c.currentTime,.09);
    this.hiss.gain.setTargetAtTime((s.map===0?.049:s.map===1?.027:.013)*(p.hidden===null?1:.21),c.currentTime,.4);
    this.wind.gain.setTargetAtTime(.098+Math.sin(t*.44)*.036,c.currentTime,.14);
    this.odd.gain.setTargetAtTime(hunt?.114:.024,c.currentTime,.22);
    if((hunt||p.tired||p.calm<42)&&t>this.heart){
      this.heart=t+(hunt?.55:.93);
      this.sound(89,42,.24,.31);this.sound(79,39,.23,.17,0,.158);
    }
    if(p.tool===1&&p.on&&p.meter>=2&&t>this.emf){
      this.emf=t+.86-p.meter*.139;this.sound(480+p.meter*108,920,.096,.085);
    }
    for(const e of s.events){
      if(e.id<=this.last)continue;this.last=e.id;
      if(t-e.t>1.5)continue;
      const x=e.x-p.x,z=e.z-p.z,d=Math.hypot(x,z);
      const pan=Math.max(-.92,Math.min(.92,(x*Math.cos(yaw)+z*Math.sin(yaw))/(d+.4)));
      const amp=1/(1+.062*d*d);
      const play=(a,b,dur,gain,delay=0,kind='sine')=>this.sound(a,b,dur,gain*amp,pan,delay,kind);
      const hiss=(a,b,dur,gain,delay=0)=>play(a,b,dur,gain,delay,'noise');
      switch(e.kind){
        case 'step':case 'foot':{
          const f=e.kind==='foot',v=f?(e.detail==='soft'?.085:.55):e.detail==='soft'?.05:e.detail==='run'?.27:.16;
          play(f?117:142,46,.18,v);hiss(f?300:840,102,.28,v*.91);break;
        }
        case 'impact':{
          const freq=e.detail==='metal'?733:e.detail==='bottle'?1724:1067;
          play(freq,freq*.98,.37,.24);play(freq*1.414,freq*1.402,.27,.11,.013);
          hiss(470,123,.17,.42);break;
        }
        case 'take':hiss(1190,481,.12,.13);play(247,172,.086,.062);break;
        case 'hurl':hiss(911,173,.27,.263);break;
        case 'tapOn':case 'tapOff':hiss(3100,1466,.16,.221);play(790,489,.22,.089);play(660,552,.146,.083,.18);break;
        case 'drawer':case 'hinge':hiss(540,222,.47,.36);play(276,407,.36,.083,.04,'triangle');play(107,48,.22,.21,.27);break;
        case 'switch':case 'drop':case 'salt':hiss(2600,820,.154,.23);play(271,124,.076,.06);break;
        case 'door':hiss(821,144,.653,.37);play(476,156,.59,.091,.06,'triangle');play(118,37,.27,.32,.29);break;
        case 'breaker':hiss(1259,200,.274,.65);play(203,54,.622,.45);break;
        case 'glass':for(let j=0;j<5;j++)play(825+j*141,764+j*141,.82,.21,j*.049);break;
        case 'knock':for(let j=0;j<3;j++){play(188,61,.34,.86,j*.24);hiss(481,131,.247,.94,j*.24)}break;
        case 'beep':play(790,790,.097,.12);break;
        case 'proof':play(508,508,.42,.081);play(762,762,.63,.116,.145);break;
        case 'radio':hiss(1600,600,1.4,.51);play(1744,1406,.301,.044);break;
        case 'answer':for(let i=0;i<5;i++){hiss(441+i*163,907-i*111,1.046,.58,i*.117);play(216+i*9,80,.41,.11,i*.097,'triangle')}break;
        case 'camera':hiss(3912,481,.16,.37);hiss(1441,500,.167,.33,.101);break;
        case 'wind':case 'sage':case 'burn':case 'write':hiss(641,2980,1.89,.39);break;
        case 'call':play(379,180,.651,.16);hiss(931,696,1.1,.28);break;
        case 'fear':case 'appear':hiss(1900,128,2.17,.83);play(179,40,2.56,.63);play(267,64,2.56,.27);break;
        case 'alarm':this.sound(103,32,3.18,.45);this.sound(932,144,2.78,.28,0,0,'noise');break;
        case 'caught':hiss(1101,58,2,.92);play(492,41,1.42,.45,0,'triangle');break;
        case 'release':this.sound(209,165,1,.16);this.sound(288,234,1.11,.13,0,.196);break;
      }
    }
  }
}
