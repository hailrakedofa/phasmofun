import {buildHouse,animateHouse,handObjects,types} from './house.js';
import * as T from 'three';
import {atlas} from './atlas.js';
import {RenderCheck,dressFallback} from './render-check.js';
import {makeSurface,Batch} from './surface.js';
import {buildWorld,studio,glowTexture,halo,label,bakeFloor} from './world.js';
import {device,held,lcd,revenant,partner} from './actors.js';
import {randFrom,clamp} from '../game/rules.js';
import {lit} from '../game/field.js';

const dummy=999;
function handprint(extra){
  const c=document.createElement('canvas');c.width=256;c.height=256;const v=c.getContext('2d');
  v.fillStyle='#b8eeff';v.beginPath();v.ellipse(130,163,53,68,.16,0,7);v.fill();
  for(let i=0;i<(extra?6:5);i++){
    v.save();v.translate(131,159);v.rotate(i===0?-1.12:-.69+i*(extra?.35:.39));
    v.beginPath();v.ellipse(0,-83,11,36+(i%3)*6,0,0,7);v.fill();v.restore();
  }
  const r=randFrom(86);
  for(let i=0;i<4000;i++)v.clearRect(r()*256,r()*256,r()*3+1,r()*5+1);
  const tex=new T.CanvasTexture(c);
  return new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
}
function dispose(obj,keep){
  if(!obj)return;
  obj.traverse(o=>{
    if(!o.isSprite)o.geometry?.dispose();
    if(o.material&&!keep.includes(o.material)){
      if(o.material.map&&!keep.includes(o.material.map))o.material.map.dispose();
      o.material.dispose();
    }
  });
}
function dust(r=4){
  const random=randFrom(1900),geometry=new T.BufferGeometry(),xyz=[];
  for(let i=0;i<275;i++)xyz.push((random()-.5)*2*r,(random()-.5)*5,(random()-.5)*2*r);
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  return new T.Points(geometry,new T.PointsMaterial({size:.005,color:0xc9d5ca,transparent:true,opacity:.24,depthWrite:false}));
}
export class View {
  constructor(canvas,settings){
    this.settings=settings;
    this.gl=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    this.gl.autoClear=false;this.gl.setClearColor(0x101619);
    const sheet=atlas();
    this.tex=glowTexture();this.mat=makeSurface(sheet);this.handMat=makeSurface(sheet);this.handMat.uniforms.hands.value=1;
    // One local shadow frustum, below the current room's fitting. No 12-light cube maps.
    this.shadowCamera=new T.PerspectiveCamera(130,1,.076,6.2);
    this.shadowCamera.rotation.x=-Math.PI/2;
    this.shadowCamera.layers.set(2);
    this.shadowRT=new T.WebGLRenderTarget(1024,1024,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
    this.shadowRT.depthTexture=new T.DepthTexture(1024,1024,T.UnsignedIntType);
    this.depthOnly=new T.MeshDepthMaterial({side:T.DoubleSide,colorWrite:false});
    this.title=new T.Scene();this.title.add(studio(this.mat,this.tex));this.air=dust(2);this.title.add(this.air);
    this.camera=new T.PerspectiveCamera(65,1,.036,39);this.camera.rotation.order='YXZ';
    this.handCam=new T.PerspectiveCamera(60,1,.012,3);
    this.arms=new T.Scene();this.tools=[...Array.from({length:10},(_,i)=>held(i,this.handMat)),...handObjects(this.handMat)];
    for(const t of this.tools)this.arms.add(t);
    this.prints=[handprint(false),handprint(true)];
    this.quality=1;this.frames=0;this.frameTime=0;this.fps=0;this.resize();
    this.check=new RenderCheck(this);
    window.addEventListener('resize',()=>this.resize());
  }
  resize(){
    const s=this.settings,cap=s.render==='high'?1.5:s.render==='low'?.68:this.quality;
    this.gl.setPixelRatio(Math.min(devicePixelRatio,cap,2000/Math.max(innerWidth,innerHeight)));
    this.gl.setSize(innerWidth,innerHeight,false);
    for(const c of [this.camera,this.handCam]){c.aspect=innerWidth/innerHeight;c.updateProjectionMatrix()}
  }
  disposeField(){
    if(this.scene)dispose(this.scene,[this.mat,this.tex,this.check?.surface,...this.prints]);
    this.floorMap?.dispose();this.floorMap=null;
    this.scene=null;this.world=null;this.currentMap=null;this.grips=null;
  }
  load(l){
    this.disposeField();this.l=l;
    this.world=buildWorld(l,this.mat,this.tex);this.floorMap=bakeFloor(l);
    const sc=this.scene=new T.Scene();sc.add(this.world.group);
    this.house=buildHouse(l,sc,this.mat);
    this.motes=dust();sc.add(this.motes);this.models=[0,1,2].map(i=>revenant(this.mat,this.tex,i));sc.add(...this.models);
    this.fly=Array.from({length:5},()=>{
      const b=new Batch().cyl(0,0,0,.064,.142,0xe3dac5,11).cyl(0,.035,0,.082,.027,0x808c80,11)
        .cyl(0,-.035,0,.082,.027,0x808c80,11);
      const m=b.mesh(this.mat);sc.add(m);return m;
    });
    const gridmat=new T.MeshBasicMaterial({color:0x65ffba,wireframe:true,transparent:true,opacity:.38,depthWrite:false});
    this.grid=revenant(gridmat,this.tex);sc.add(this.grid);
    this.devices={dots:device(5,this.mat),book:device(6,this.mat),ward:device(7,this.mat),key:device(10,this.mat),candle:device(11,this.mat)};
    this.candleHalo=halo(this.tex,0,.335,0,0xffac4e,1.27,.55);
    this.candleFire=new T.Mesh(new T.SphereGeometry(.023,8,6),new T.MeshBasicMaterial({color:0xffca61}));
    this.candleFire.position.y=.334;this.candleFire.scale.y=1.93;this.devices.candle.add(this.candleHalo,this.candleFire);
    const ink=new Batch().box(0,.062,0,.384,.004,.258,0xceb999,14);
    const scribbles=randFrom(314);
    for(let j=0;j<13;j++){
      const point=i=>[-.134+i*.026,.066,.052*Math.sin(i*.55+j*.35)+.097*(scribbles()-.5)];
      let start=point(0);
      for(let k=1;k<11;k++){const end=point(k);ink.rod(start,end,.0016,0x281a17);start=end}
    }
    this.ink=ink.mesh(this.mat);
    this.devices.book.add(this.ink);
    const gleam=halo(this.tex,.04,.149,0,0xffc261,.781,.66);this.devices.key.add(gleam);
    for(const m of Object.values(this.devices))sc.add(m);
    this.salt=Array.from({length:3},()=>device(9,this.mat));for(const m of this.salt)sc.add(m);
    this.orb=halo(this.tex,0,0,0,0xaaffdc,.35,1);this.orbCore=halo(this.tex,0,0,0,0xf8ffff,.149,1);
    sc.add(this.orb,this.orbCore);
    this.palms=l.rooms.map(r=>{
      const mesh=new T.Mesh(new T.PlaneGeometry(.425,.49),this.prints[0]);
      mesh.position.set(r.switch.x,1.685,r.switch.z+.062);
      mesh.rotation.z=.27;sc.add(mesh);return mesh;
    });
    this.smoke=Array.from({length:9},()=>halo(this.tex,0,0,0,0xbcc9bb,1,.16));
    for(const f of this.smoke)sc.add(f);
    this.partners=new Map();this.grips=null;this.viewpoint=null;this.currentMap=l.map.name;this.reset=true;
    sc.traverse(obj=>{if(obj.isMesh&&obj.material===this.mat)obj.layers.enable(2)});
    this.shadowStamp=null;this.check?.loaded();
  }
  captureShadow(s,p){
    const u=this.mat.uniforms;
    if(!this.shadowRT||this.check?.noDepth||this.settings.render==='low'||(this.settings.render==='auto'&&this.quality<.78))return;
    const room=this.l.rooms.find(r=>Math.abs(r.x-p.x)<3.2&&Math.abs(r.z-p.z)<3.2);
    if(!room||!lit(s,room.id))return;
    const cam=this.shadowCamera;
    cam.position.set(room.x,2.452,room.z);cam.updateMatrixWorld();
    u.lightMatrix.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    u.occluders.value=this.shadowRT.depthTexture;
    u.shadowIndex.value=room.id;
    const key=room.id+':'+s.fittings.join('')+':'+s.open.join('')+':'+Number(!!s.figure)+':'+s.flying.length+':'+Object.values(this.devices).map(m=>m.visible?m.position.toArray().join(':'):'-').join('|');
    if(this.shadowStamp===key&&!s.figure&&!s.flying.length&&s.players.length===1&&s.time-this.shadowAt<.23)return;
    this.shadowStamp=key;this.shadowAt=s.time;
    this.scene.overrideMaterial=this.depthOnly;
    try{
      this.gl.setRenderTarget(this.shadowRT);
      this.gl.clear();this.gl.render(this.scene,cam);
      if(this.check&&!this.depthChecked){
        const ctx=this.gl.getContext(),err=ctx.getError();
        this.depthChecked=true;
        if(err!==ctx.NO_ERROR||this.check.failed)this.check.disableDepth(this.check.failed||'Тени WebGL 0x'+err.toString(16));
      }
    }catch(err){
      if(!this.check)throw err;
      this.check.disableDepth(String(err?.message||err).slice(0,130));
    }finally{
      this.gl.setRenderTarget(null);this.scene.overrideMaterial=null;
    }
  }
  empty(){
    const u=this.mat.uniforms;
    for(const lamp of u.lamps.value)lamp.set(dummy,dummy,0,0);
    u.shadowIndex.value=-100;u.studio.value=u.baked.value=0;u.flame.value.set(dummy,0,dummy);
    u.uvLight.value=u.night.value=u.pulse.value=0;u.torch.value=0;u.laser.value.set(dummy,0,dummy);
    u.grade.value.set(1,1,1);u.lens.value=this.settings.brightness;
  }
  menu(now,map=0){
    this.empty();const u=this.mat.uniforms;
    const shift=this.settings.soft?0:Math.sin(now*.21)*.04;
    u.studio.value=1;u.lamps.value[0].set(-.188,.26,.95,map===1?.46:0);
    u.grade.value.set(1.05,1.042,1.01);u.lens.value=1.04;
    const cam=this.camera;cam.position.set(.866+shift,1.406+shift*.33,2.901);
    cam.fov=cam.aspect<.92?55:37;cam.updateProjectionMatrix();cam.lookAt(cam.aspect<.92?.431:-.245,1.312+shift*.19,.034);
    this.air.position.set(.3,.86+shift,.87);this.air.rotation.y=now*.016;
    this.check?.inspect('menu',this.title,cam);
    this.gl.clear();this.gl.render(this.title,cam);
  }
  render(s,p,yaw,pitch,dt,network=false){
    const l=this.l,cam=this.camera,cfg=this.settings,t=s.time,soft=cfg.soft,world=this.world;
    this.empty();const u=this.mat.uniforms;
    u.baked.value=1;u.shadowMapLocal.value=this.floorMap;
    const hunt=s.phase==='hunt'||s.phase==='grace',flicker=hunt&&!soft?(.84+.16*Math.sin(t*14)):1;
    const eye=p.crouch?1.084:1.616;
    const walk=!soft&&p.moving?Math.sin(p.distance*7)*.027:0;
    if(!this.viewpoint)this.viewpoint=new T.Vector3(p.x,eye,p.z);
    this.viewpoint.lerp(new T.Vector3(p.x,eye,p.z),1-Math.exp(-dt*(network?23:48)));
    cam.position.copy(this.viewpoint);cam.position.y+=walk;
    cam.rotation.set(pitch,-yaw,soft?0:walk*.2,'YXZ');
    const night=p.tool===4&&p.on;
    cam.fov=night?58:cfg.fov;cam.updateProjectionMatrix();
    cam.getWorldDirection(u.direction.value);
    u.torch.value=p.light?flicker:0;u.night.value=night?1:0;u.uvLight.value=p.tool===2&&p.on?1:0;
    u.clock.value=t;u.lens.value=cfg.brightness;
    this.handMat.uniforms.lens.value=cfg.brightness;this.handMat.uniforms.torch.value=u.torch.value;
    if(hunt)u.grade.value.set(1.084,.91,.89);else if(s.map===1)u.grade.value.set(.88,.98,1.08);
    for(const r of l.rooms){
      const i=r.id,fixture=world.lights[i],on=lit(s,i);
      const b=on?flicker:0;
      u.lamps.value[i].set(r.x,r.z,b,fixture.industrial?1:0);
      fixture.bulb.material.color.setHex(on?(fixture.industrial?0xbce7ee:0xffe7bc):0x474b49);
      fixture.bloom.visible=on;fixture.bloom.material.opacity=(fixture.industrial?.29:.355)*b;
      world.fixtures[i].material.color.setHex(s.power?0x9bd3b0:0xe85e36);
      const print=this.palms[i],sig=s.signals.findLast(q=>q.id===i&&q.print&&q.fades>t);
      print.visible=!!(u.uvLight.value&&sig&&Math.hypot(r.switch.x-p.x,r.switch.z-p.z)<3.65);
      if(print.visible)print.material=this.prints[+sig.extra];
    }
    // Enamel nameplates pick up only a little reflected light. Keep exits readable.
    const delta=new T.Vector3(),base=lit(s,l.roomAt(cam.position))?.75:.407;
    for(const sign of world.signs){
      const len=delta.copy(sign.position).sub(cam.position).length();
      const spill=u.torch.value*Math.max(0,delta.normalize().dot(u.direction.value))**14/(1+len*len*.038);
      sign.material.color.setScalar(Math.min(.83,base*base+spill*.48+(night?.2:0)));
    }
    for(const {mesh,g}of world.slides){
      const slide=s.open[g.id]?2.021:0,k=this.reset?1:1-Math.exp(-dt*10);
      mesh.position.x+=(g.x+(g.alongX?slide:0)-mesh.position.x)*k;
      mesh.position.z+=(g.z+(g.alongX?0:slide)-mesh.position.z)*k;
    }
    animateHouse(this,s,p,dt);
    this.reset=false;
    for(const [name,m]of Object.entries(this.devices)){
      const q=name==='key'?s.key:s.items[name];m.visible=!!q&&(name!=='ward'||s.charges.ward>0);
      if(m.visible)m.position.set(q.x,.021,q.z);
    }
    this.candleHalo.visible=this.candleFire.visible=!!s.items.candle?.lit;
    if(this.candleFire.visible){
      u.flame.value.copy(this.devices.candle.position);u.flame.value.y+=.34;
      this.candleHalo.material.opacity=soft?.43:.44+.056*Math.sin(11*t);
    }
    this.fly.forEach((m,i)=>{
      const q=s.flying[i];m.visible=!!q&&t>q.at;
      if(!m.visible)return;
      const f=Math.min(1,(t-q.at)/.76);
      m.position.set(q.x+q.dx*f,.102+1.33*(1-f)+2.83*f*(1-f),q.z+q.dz*f);
      m.rotation.set(4.7*f,2.6*f,f*6.1);
    });
    this.ink.visible=!!s.items.book?.written;
    if(s.items.dots)u.laser.value.copy(this.devices.dots.position);
    this.salt.forEach((mesh,i)=>{
      const q=s.items.salt[i];mesh.visible=!!q;
      if(q){mesh.position.set(q.x,.022,q.z);mesh.scale.set(q.crushed?1.48:1,q.crushed?.33:1,1)}
    });
    this.smoke.forEach((mesh,i)=>{
      const a=s.smoke;mesh.visible=!!a&&a.until>t;
      if(mesh.visible){
        const h=(t*.44+.289*i)%1;
        mesh.position.set(a.x+.38*Math.cos(i*32+t),.15+h*1.95,a.z+.33*Math.sin(.9*t+i*2));
        mesh.material.opacity=.16*(1-h);mesh.scale.setScalar(.71+h);
      }
    });
    this.body=this.models[s.shape];for(const m of this.models)m.visible=m===this.body&&!!s.figure&&(s.figure.visible||soft);
    if(s.figure){
      const q=s.figure;
      const step=soft?0:Math.sin(t*(hunt?9:2.6)),turn=soft?0:Math.tanh(7*Math.sin(t*1.73));
      this.body.position.set(q.x,.013+.016*Math.abs(step),q.z);
      this.body.rotation.set(q.stunned?.314:.055,Math.atan2(p.x-q.x,p.z-q.z)+step*.055,q.stunned?.264:.039*step);
      this.body.userData.head.rotation.set((hunt?.026:.269)+step*.079,.184*turn,-.203-.146*turn);
      u.ether.value.set(q.x,1.3,q.z);u.pulse.value=this.body.visible?1:.14;
    }
    this.orb.visible=this.orbCore.visible=!!s.orb&&night;
    if(this.orb.visible)for(const orb of [this.orb,this.orbCore])orb.position.set(s.orb.x,s.orb.y,s.orb.z);
    this.grid.visible=!!s.grid&&(!s.grid.optics||night);
    if(this.grid.visible){this.grid.position.set(s.grid.x+.31*Math.sin(t*4),.08,s.grid.z);this.grid.rotation.y=t}
    for(const mate of s.players){
      if(mate.id===p.id)continue;
      let item=this.partners.get(mate.id);
      if(!item){
        item=partner(this.mat);item.traverse(o=>{if(o.material===this.mat)o.layers.enable(2)});
        const name=label(mate.name);name.position.y=1.974;name.scale.setScalar(.72);item.add(name);item.userData.sign=name;
        if(this.check?.safe)dressFallback(item,this.mat,this.check.surface);
        item.position.set(mate.x,0,mate.z);this.partners.set(mate.id,item);this.scene.add(item);
      }
      item.visible=!mate.dead&&!mate.left&&mate.hidden===null;
      item.position.lerp(new T.Vector3(mate.x,0,mate.z),1-Math.exp(-dt*18));
      item.rotation.y=Math.PI-mate.yaw;
      const stride=mate.moving&&!soft?Math.sin(mate.distance*4.6)*(mate.run?.47:.29):0;
      item.userData.left.rotation.x=stride;item.userData.right.rotation.x=-stride;
      item.scale.y=mate.crouch?.716:1;item.userData.led.visible=mate.light;
      item.userData.sign.lookAt(cam.position);
    }
    this.motes.position.set(p.x,1.45,p.z);this.motes.rotation.y=t*.018;
    this.captureShadow(s,p);
    this.check?.inspect('world',this.scene,cam);this.check?.lights(cam);
    this.gl.clear();this.gl.render(this.scene,cam);
    if(p.hidden===null&&!p.dead&&!p.left){
      const index=p.carry===null?p.tool:10+types.indexOf(s.loose[p.carry].type),model=this.tools[index];
      for(let i=0;i<this.tools.length;i++)this.tools[i].visible=i===index;
      if(this.grips!==index){this.grips=index;this.equip=soft?0:.11}
      this.equip*=Math.exp(-dt*13);
      const wide=Math.min(1.47,cam.aspect);
      model.position.set(.189*wide,-.175-walk*.32-this.equip,-.525);
      if(cam.aspect<.9)model.position.set(.094,-.209-this.equip,-.589);
      model.rotation.set(-.184+walk,-.332,-.029);
      const readings=[p.sample>t?'…':p.temp===null?'--.-':p.temp.toFixed(1),String(p.meter),null,
        p.radio>t?p.reading:'87.6',String(p.film)+' REC'];
      lcd(model,p.on?readings[index]:'OFF',['TEMP   °C','EMF   /5','','FM  MHz','NIGHT'][index]);
      if(index===0&&this.equip<.021)this.check?.inspect('hands',this.arms,this.handCam);
      this.gl.clearDepth();this.gl.render(this.arms,this.handCam);
    }
    this.frameTime+=dt;this.frames++;
    if(this.frameTime>1.45){
      this.fps=this.frames/this.frameTime;this.frames=0;this.frameTime=0;
      if(cfg.render==='auto'&&this.fps<42&&this.quality>.62){this.quality=Math.max(.61,this.quality-.12);this.resize()}
      if(cfg.render==='auto'&&this.fps>57&&this.quality<1){this.quality=Math.min(1,this.quality+.05);this.resize()}
    }
  }
}
