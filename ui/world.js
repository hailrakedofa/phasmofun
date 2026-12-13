import * as T from 'three';
import {Batch} from './surface.js';
import {jamb,doorLeaf} from '../game/hinges.js';
import {furniture,windowUnit,radio,lamp} from './props.js';
import {height,size,half,opening} from '../game/map.js';
import {randFrom} from '../game/rules.js';

// R: contact shadows. G: blue-hour window spill. B: angular shadows for low quality.
// A: spill from shaded bankers’ lamps. Computed once; modulated by each room circuit.
// One small level-specific texture is sampled instead of casting a shadow ray
// for every piece of furniture in every fragment.
export function bakeFloor(l){
  const n=512,pixels=new Uint8Array(n*n*4),scale=n/(size*4);
  function fill(x,z,w,d,extent,channel){
    const maxX=Math.min(n,Math.ceil((x+half+w/2+extent)*scale));
    const maxZ=Math.min(n,Math.ceil((z+half+d/2+extent)*scale));
    for(let j=Math.max(0,Math.floor((z+half-d/2-extent)*scale));j<maxZ;j++)
      for(let i=Math.max(0,Math.floor((x+half-w/2-extent)*scale));i<maxX;i++){
        const a=Math.max(0,Math.abs((i+.5)/scale-half-x)-w*.5);
        const b=Math.max(0,Math.abs((j+.5)/scale-half-z)-d*.5);
        const weight=Math.max(0,1-Math.sqrt(a*a+b*b)/extent);
        const index=(j*n+i)*4+channel;
        pixels[index]=Math.max(pixels[index],Math.round(255*weight*weight));
      }
  }
  for(const p of l.props){
    const porous=['chair','table','desk','bench','sofa','bed','plant'].includes(p.kind);
    const size=porous?.57:.9;
    fill(p.x,p.z,p.w*size,p.d*size,porous?.625:.426,0);
    const room=l.rooms[p.id],height=({rack:2,bed:.67,closet:2.45,shelf:2.17,plant:.54,fridge:2,chair:.7,bench:.45})[p.kind]||.82;
    const reach=Math.min(1.65,2.45/(2.45-height));
    for(let k=1;k<=9;k++){
      const factor=1+(reach-1)*k/9;
      fill(room.x+(p.x-room.x)*factor,room.z+(p.z-room.z)*factor,p.w*factor*.94,p.d*factor*.94,.19+k*.016,2);
    }
  }
  for(const r of l.rooms)for(const [x,z] of r.outer){
    if(r.id===l.entry.id&&z===1)continue;
    fill(r.x+x*3,r.z+z*3,x?.23:1.8,z?.23:1.8,3.4,1);
  }
  for(const p of l.props)if(p.kind==='desk'&&p.id%2){
    const flip=(p.z+3.2)%6.4-3.2>0?-1:1;
    fill(p.x+flip*p.w*.277,p.z-flip*.113,.077,.099,1.66,3);
  }
  const map=new T.DataTexture(pixels,n,n,T.RGBAFormat);
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;return map;
}
const brass=0xc8a671,iron=0x454a4b,wood=0x835738,dark=0x42291c;
export function label(str,bg='#262c2b',fg='#e7ddc4',ratio=4){
  const c=document.createElement('canvas');c.width=512;c.height=Math.round(c.width/ratio);
  const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);
  ctx.strokeStyle=fg;ctx.lineWidth=2;ctx.strokeRect(9,9,c.width-18,c.height-18);
  ctx.fillStyle=fg;ctx.textBaseline='middle';ctx.textAlign='center';
  ctx.font='bold '+Math.round(c.height*.52)+'px Arial,sans-serif';
  ctx.fillText(str,256,c.height*.535,451);
  const scratch=randFrom(str.length*127+17);
  for(let i=0;i<630;i++){
    ctx.fillStyle=i%5?'#1919143c':'#ddd4b836';
    ctx.fillRect(scratch()*512,scratch()*c.height,1+scratch()*3,scratch()*2);
  }
  for(let sx of [23,489])for(let sy of [23,c.height-23]){
    ctx.fillStyle='#998c72';ctx.beginPath();ctx.arc(sx,sy,4.1,0,7);ctx.fill();
    ctx.fillStyle='#36362c';ctx.fillRect(sx-3,sy-.8,6,1.6);
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(1,1/ratio),new T.MeshBasicMaterial({map}));
}
export function glowTexture(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.18,'rgba(255,255,255,.57)');
  g.addColorStop(.52,'rgba(255,255,255,.14)');g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);return new T.CanvasTexture(c);
}
export function halo(tex,x,y,z,color,scale,opacity=.5){
  const m=new T.SpriteMaterial({map:tex,color,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
  const v=new T.Sprite(m);v.scale.setScalar(scale);v.position.set(x,y,z);return v;
}
function shadow(tex,p){
  const mesh=new T.Mesh(new T.PlaneGeometry(p.w*2.22,p.d*2.32),
    new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.79,color:0x020405,depthWrite:false}));
  mesh.rotation.x=-Math.PI/2;mesh.position.set(p.x,.018,p.z);return mesh;
}
function trim(b,w,dx,dz,x,z,tint){
  const horizontal=!!dz;
  const pos=(y,h,d,c,mat=1)=>b.box(x,y,z,horizontal?w:d,h,horizontal?d:w,c,mat);
  pos(1.56,3.12,.15,tint[0],tint[1]);
  const old=tint[1]===3,clinic=tint[1]===21;
  if(old){
    pos(.444,.886,.17,tint[2],28);pos(.872,.044,.199,0x674530);pos(.914,.025,.213,0x815940);
    pos(.051,.102,.203,0x3e342d);
    pos(3.034,.142,.209,0x775f46);pos(2.953,.021,.194,0x523c2c);
  }else{
    pos(.558,1.116,.168,tint[2],clinic?21:19);
    pos(.064,.128,.201,0x50544e,11);
    pos(1.108,.059,.188,clinic?0x566860:0x6d6459,11);
    pos(3.027,.127,.223,0x66635e,11);
    if(clinic){
      pos(.802,.094,.237,0x837967,1);pos(.832,.01,.255,0x978a74,11);
    }
  }
}
function door(b,sx,year=1984){
  const w=jamb*2;
  const old=year===1984,clinic=year===1963,wide=w*.5,col=old?0x926c4d:clinic?0x9eab9d:0x78847c;
  b.box(-sx*w*.25,1.182,0,w*.5-.006,2.364,.072,0x332f28,1);
  for(const side of [-1,1]){
    b.push(-sx*w*.25,0,side*.041,side===1?0:Math.PI);
    b.box(0,1.181,0,w*.49,2.336,.034,col,old?1:11);
    for(const y of [.593,1.742]){
      const width=w*.367,height=y>1?1.039:.877;
      if(y>1&&!old){
        b.box(0,y,.021,width*.748,height*.864,.033,0x242e2d,11)
          .box(0,y,.046,width*.661,height*.778,.018,0x435253,15,.19);
        for(let j=-1;j<=1;j++)b.box(j*width*.177,y,.06,.014,height*.804,.016,col,11);
      }else{
        b.box(0,y,.019,width,height,.032,0x3b332b,1)
          .box(0,y,.039,width-.025,height-.029,.033,col,old?1:11)
          .box(0,y,.061,width-.104,height-.116,.018,old?0x745139:0x6b756f,old?1:11);
        for(const i of [-1,1]){
          b.box(i*(width*.5-.038),y,.069,.028,height-.047,.019,col,1);
          b.box(0,y+i*(height*.5-.038),.07,width-.036,.028,.021,col,1);
        }
      }
    }
    const a=-sx*side;
    b.box(a*(w*.251-.071),1.086,.072,.064,.247,.019,0x856d4d,11)
      .cyl(a*(w*.251-.071),1.139,.113,.024,.078,0xb6a283,11,0,[Math.PI/2,0,0])
      .rod([a*(w*.251-.071),1.139,.144],[a*(w*.251-.191),1.121,.144],.014,0x99805c,11);
    for(let y of [.292,1.121,2.139])b.cyl(-a*(wide*.5-.034),y,.063,.019,.114,iron,11);
    if(!old)b.box(0,.132,.079,w*.461,.214,.018,0x8a877b,11);
    b.pop();
  }
}
function powerBox(b){
  b.box(0,1.458,0,.81,1.08,.205,iron,11).box(0,1.458,.125,.72,.957,.065,0x8a9079,11);
  for(let i=0;i<5;i++)b.box((i-2)*.114,1.71,.19,.075,.186,.054,0x30332d,11)
    .box((i-2)*.114,1.733,.231,.054,.058,.071,0xc3b180,11);
  b.box(0,1.293,.206,.42,.284,.084,0x242322).box(0,1.291,.293,.33,.084,.115,0xa23922,11);
  for(let i=-1;i<=1;i++)b.cyl(i*.16,2.53,0,.021,1.18,iron,11);
}
export function buildWorld(l,mat,tex){
  const group=new T.Group(),interior=new T.Group(),b=new Batch(),fixtures=[],leaves=[],lights=[],signs=[];
  const rng=randFrom(l.map.year);
  const year=l.map.year,clinic=year===1963,hub=year===1971;
  const palette=year===1984?[0xede4d4,3,0xd4bfae]:hub?[0xcacac2,7,0x828e88]:[0xe6e4d7,21,0x759293];
  for(const wall of l.walls)trim(b,Math.max(wall.w,wall.d),wall.dx,wall.dz,wall.x,wall.z,palette);
  const rim=l.entrance?new Batch():null,shell=b;
  for(const g of l.doors){
    const b=g.exterior?rim:shell;
    const ang=g.alongX?0:Math.PI/2;
    b.push(g.x,0,g.z,ang).box(0,2.76,0,opening,.72,.16,palette[0],palette[1])
      .box(0,2.421,0,opening+.234,.148,.261,wood,1)
      .box(0,2.513,0,opening+.292,.041,.269,brass,1)
      .box(0,.009,0,opening,.018,.224,0x815c3c,11);
    for(const i of [-1,1])b.box(i*(opening*.5+.013),1.19,0,.135,2.38,.258,wood,1)
      .box(i*(opening*.5-.024),1.19,0,.033,2.373,.275,brass,1);
    b.pop();
    if(!g.arch){
      // The origins sit at the hinge pins, not at the centre of the opening.
      for(let j=0;j<2;j++){
        const panel=new Batch(),side=j?1:-1,pivot=doorLeaf(g,j,0,0);
        door(panel,side,year);
        for(const y of [.292,1.121,2.139]){
          panel.cyl(0,y,0,.024,.17,brass,11);
          for(const sign of [-1,1])panel.box(-side*.044,y,sign*.061,.078,.092,.009,iron,11)
            .cyl(-side*.059,y,sign*.07,.005,.016,brass,11,0,[Math.PI/2,0,0]);
        }
        const mesh=panel.mesh(mat);mesh.rotation.y=ang;mesh.position.set(pivot.x,0,pivot.z);
        (g.exterior?group:interior).add(mesh);leaves.push({mesh,g,ang,side});
      }
    }
    if(g.exterior)continue;
    for(const side of [-1,1]){
      const r=l.rooms[side===1?(g.alongX?g.a:g.b):(g.alongX?g.b:g.a)];
      const sign=label(r.name.toUpperCase(),'#242927','#d0caba',4.78);sign.scale.setScalar(1.139);sign.rotation.y=ang+(side===1?0:Math.PI);
      sign.position.set(g.x+(g.alongX?0:side*.109),2.686,g.z+(g.alongX?side*.109:0));interior.add(sign);signs.push(sign);
    }
  }
  for(const r of l.rooms){
    const x=r.x,z=r.z,industrial=clinic||hub||'FCRS'.includes(r.type);
    const floor='FC'.includes(r.type)?23:clinic?18:hub?29:16;
    b.push(x,0,z).box(0,-.04,0,size,.08,size,clinic?0x859f9b:0xe6dfcf,floor)
      .box(0,height+.061,0,size,.122,size,0xccd1c7,22);
    if(!industrial&&'BHL'.includes(r.type)){
      b.push(.097,0,.044,rng()*.113-.044);
      b.box(0,.005,0,2.18,.011,3.11,0x7c7364,27);
      b.box(0,.011,0,2.06,.003,3.01,0xa78a70,27);
      b.box(0,.013,0,1.94,.003,2.91,0x66534a,27);b.pop();
    }
    if(!clinic)for(const dx of [-2.28,2.28])b.box(dx,3.02,0,.146,.152,size,hub?0x828782:0x69523d,hub?11:1);
    if(hub||clinic){
      for(const dx of [-2.615,-2.716,-2.827]){
        b.cyl(dx,2.882,0,.029,size,0x73766a,11,0,[Math.PI/2,0,0]);
        for(const dz of [-2.71,-1.32,1.32,2.71])b.cyl(dx,2.882,dz,.041,.063,iron,11,0,[Math.PI/2,0,0]);
      }
      b.rod([-2.67,2.91,-3.064],[1.26,2.91,-3.064],.018,0xa4a79e,11)
        .rod([1.26,2.91,-3.064],[1.26,1.445,-3.064],.018,0xb1ab99,11);
      for(const dx of [-2.727,1.26])b.box(dx,2.91,-3.063,.128,.129,.071,iron,11);
    }
    if(industrial){
      for(const x of [-.315,.315])b.cyl(x,2.893,0,.013,.442,iron,11);
      b.box(0,2.67,0,1.428,.129,.384,0x979c8c,11);
      for(let i=0;i<5;i++)b.box((i-2)*.292,2.561,0,.009,.013,.314,0x575c56,11);
    }else if(!b.asset('pendant',0,2.526,0,.473,.609,.473)){
      b.cyl(0,2.948,0,.022,.446,iron,11).cyl(0,3.078,0,.145,.079,brass,11);
      b.use('cap',0,2.671,0,.399,.246,.399,0xaf8d5e,11);
      b.cyl(0,2.549,0,.418,.033,brass,11);
    }
    const bulb=new T.Mesh(industrial?new T.CylinderGeometry(.025,.025,1.272,14):new T.SphereGeometry(.088,16,12),new T.MeshBasicMaterial());
    if(industrial){
      bulb.rotation.z=Math.PI/2;
      for(const dz of [-.086,.086]){
        const tube=new T.Mesh(bulb.geometry,bulb.material);tube.position.z=dz;bulb.add(tube);
      }
      for(const dx of [-.643,.643])b.box(dx,2.598,0,.047,.066,.308,0x575b54,11);
    }
    bulb.position.set(x,industrial?2.591:2.572,z);interior.add(bulb);
    const bloom=halo(tex,x,2.41,z,industrial?0xb3e8ed:0xffb166,2.5);interior.add(bloom);
    lights.push({bulb,bloom,industrial});
    b.box(1.26,1.366,-3.084,.213,.291,.062,0x534f43,11);
    for(const h of [1.266,1.473]){
      b.cyl(1.26,h,-3.028,.008,.016,0x6c6659,11,0,[Math.PI/2,0,0]);
      b.box(1.26,h,-3.018,.011,.002,.003,0x241e16);
    }
    b.box(1.26,1.366,-3.066,.182,.268,.064,0xdad2bc,11).box(1.26,1.367,-3.022,.109,.15,.042,0x342e25)
      .box(1.26,1.373,-2.984,.071,.092,.06,0xd7cfb8,11,0,[-.26,0,0]);
    const led=halo(tex,x+1.26,1.526,z-2.99,0x93ffbc,.149,.87);interior.add(led);fixtures.push(led);
    if(r.id===l.map.box){
      b.push(-1.31,0,3.009,Math.PI);powerBox(b);b.pop();
      const sign=label('ЩИТОК','#543420','#ffda8e');sign.scale.setScalar(.75);sign.position.set(x-1.31,2.191,z+2.947);
      sign.rotation.y=Math.PI;interior.add(sign);
    }
    if(r.id===l.map.seal){
      b.push(-1.4,1.161,-2.917).box(0,-.039,0,.98,.074,.417,wood,1);
      radio(b,0,0,.008,.78);
      b.asset('reel',.317,0,.039,.197,.144,.053,-.368);
      b.rod([-.417,-.067,-.114],[-.417,-.275,-.194],.017,iron,11);
      b.rod([.417,-.067,-.114],[.417,-.275,-.194],.017,iron,11);
      b.pop();
    }
    for(const [dx,dz] of r.outer){
      const angle=Math.atan2(-dx,-dz);
      if(r.id===l.map.entry&&dz===1)continue;
      if((r.id===l.map.seal&&dz===-1)||(r.id===l.map.box&&dz===1))continue;
      windowUnit(b,dx*3.094,1.841,dz*3.094,angle,r.id+3+dx+dz*2,year);
      b.push(dx*2.98,0,dz*2.98,angle);
      for(let i=-6;i<=6;i++)b.box(i*.117,.464,.017,.086,.626,.177,0x888277,11);
      b.box(0,.742,.016,1.62,.063,.14,iron,11).box(0,.217,.016,1.62,.063,.14,iron,11).pop();
    }
    if((r.id+year)%3===0){
      b.push(-3.075,1.717,1.964,Math.PI/2,0,.019*Math.sin(r.id));
      b.box(0,0,0,.83,.661,.061,wood,1)
        .box(0,0,.039,.76,.593,.037,0xac966c,11)
        .box(0,0,.063,.69,.516,.021,0xf2dcc2,31+r.id%4);b.pop();
    }else if(r.type==='H'||r.id===l.map.entry){
      b.push(-3.001,1.355,1.711,Math.PI/2);b.asset('telephone',0,0,0,.343,.501,.19);b.pop();
    }
    if(hub||clinic||r.id===l.map.entry){
      const papers=clinic?5:hub?3:1;
      b.push(3.078,1.765,1.925,-Math.PI/2);
      b.box(0,0,0,.966,.824,.047,0x887054,1);
      for(let k=0;k<papers;k++){
        const px=(k%3-1)*.252,py=k<3?.182:-.138;
        b.box(px,py,.037+k*.003,.248,.348,.005,0xdbcfae,k%2?14:12,0,[0,0,rng()*.103-.051]);
        b.ball(px,py+.148,.064,.011,.011,.011,0x7a492f);
      }
      b.pop();
    }
    if('ARFPS'.includes(r.type)||r.id===l.map.entry){
      const n=clinic?10:hub?6:3;
      for(let k=0;k<n;k++){
        const ax=(r.id%2?-1:1)*(.92+rng()*1.026),az=1.534-rng()*.766;
        b.box(ax,.008+.001*k,az,.205,.002,.296,k%3?0xc6bca6:0xaa9f82,k%2?12:14,0,[0,rng()*2,0]);
      }
    }
    // Traces of the building's use stay on the wall surface, clear of the walkable floor plan.
    if(r.id===l.map.entry||r.type==='H'){
      const raised=r.id===l.map.entry&&!hub;
      if(raised){
        b.push(-2.073,0,-3.085);
        b.box(0,1.912,.024,1.099,.788,.051,0x56472f,1)
          .box(0,1.912,.064,1.024,.718,.043,0x95775c,1);
        for(let j=0;j<5;j++){
          const sx=(j%3-1)*.292,sy=2.031-Math.floor(j/3)*.249;
          const paper=clinic?j%2?12:14:j%2?14:31+j%4;
          b.push(sx,sy,.097+j*.004,0,0,(rng()-.5)*.235);
          b.box(0,0,0,.271,.342,.006,0xcabfa6,4)
            .box(0,0,.004,.243,.305,.004,0xeee1ca,paper)
            .ball(0,.141,.017,.009,.009,.009,j%2?0x9d3f2a:0x292b26);
          b.pop();
        }
        b.pop();
      }
      if(hub){
        for(let j=0;j<4;j++){
          const line=t=>[-2.653+1.407*t,2.589+j*.041-.191*Math.sin(t*Math.PI),-3.026+.034*Math.sin(t*5+j)];
          for(let i=0;i<10;i++)b.rod(line(i/10),line((i+1)/10),.009,j===2?0x634935:0x272a29,11);
        }
        b.box(-1.248,2.663,-3.027,.157,.247,.104,0x7b776b,11);
      }
    }
    for(let j=0;j<(clinic?16:9);j++){
      const sx=1.158+rng()*1.731,sz=-3.06+rng()*.679;
      const w=.017+rng()*.093;
      b.box(sx,.004+rng()*.004,sz,w,.006,w*(.27+rng()*.57),j%2?0x91836d:0x685d4b,4,0,[.032,rng()*6.28,.024]);
    }
    if(r.id===l.map.entry){
      b.box(0,.013,2.31,1.833,.021,.993,0xd4c7aa,8);
    }
    b.pop();
  }
  interior.add(b.mesh(mat));
  for(const prop of l.props){interior.add(furniture(prop,mat,year));interior.add(shadow(tex,prop))}
  // The moving front leaves and their own casing remain in view when the
  // opaque portal occludes the entire interior, including all light blooms.
  group.add(interior);if(rim)group.add(rim.mesh(mat));
  return {group,interior,fixtures,leaves,lights,signs};
}
// A dedicated, interactive title shot. No separate downloaded background.
export function studio(mat,tex){
  const g=new T.Group(),b=new Batch();
  b.box(0,1.48,-1.56,12,4.54,.24,0x969d8f,3,0,null,3);
  b.box(0,.59,-1.404,12,1.18,.081,0x573c2c,1).box(0,1.18,-1.367,12,.088,.106,0x976444,1);
  b.box(0,.722,0,8,.132,2.66,0xf0dfd5,20,0,null,2);
  b.asset('camcorder',1.411,.791,.217,.153,.252,.331,-1.08);
  b.asset('clock',-.636,.796,.342,.208,.266,.109,Math.PI+.216);
  b.asset('reel',1.092,.797,.621,.244,.171,.057,-.359);
  for(let i=0;i<22;i++){
    const path=n=>[.754+n*.026,.802+.005*Math.sin(n*.4),.125+.456*Math.sin(n*.164)];
    b.rod(path(i),path(i+1),.009,0x242021);
  }
  windowUnit(b,1.69,1.946,-1.397);
  b.box(0,.328,1.216,7,.681,.157,0x3f2f21,1);
  b.push(.543,.793,.049,-.112);radio(b,0,0,0,1.71);b.pop();
  lamp(b,-.342,.795,-.254);
  for(let i=0;i<6;i++){
    b.push(-1.247,.798+i*.067,.191,.051*i);
    b.box(0,.032,0,.665,.058,.426,0xcac2a8,4)
      .box(0,.063,0,.686,.008,.45,i%2?0x594838:0x4e5a54,6)
      .box(0,.029,.218,.677,.062,.014,i%2?0x584738:0x353e39,6)
      .box(0,.032,.226,.173,.031,.002,0xbeb499,4);
    for(const side of [-1,1])b.box(side*.264,.032,.226,.008,.057,.002,brass,11);
    b.pop();
  }
  b.push(-.144,.804,.776,.083);
  for(const x of [-.223,.223])b.box(x,0,0,.442,.014,.531,0xe3d1ad,14);
  b.rod([.246,.018,.222],[.362,.022,-.094],.008,0x4c3e34)
    .rod([.246,.018,.222],[.238,.018,.245],.004,brass,11);b.pop();
  for(let i=0;i<3;i++)b.push(.704+i*.091,.802+.008*i,.846,.123+i*.47)
    .box(0,0,0,.236,.006,.239,0xe6dac4,4)
    .box(0,.004,-.012,.208,.004,.19,0xc7b69c,31+i).pop();
  for(let j=0;j<3;j++)b.push(1.419,.818+j*.07,.614,j*.239).box(0,0,0,.48,.064,.319,0x4e5955,11)
    .box(0,.036,0,.327,.024,.199,0xe8dbc3,12).pop();
  b.push(-.66,2,-1.32).box(0,0,0,1.89,1.375,.065,0x976454,1);
  for(let i=0;i<9;i++){
    const x=i%3*.48-.5,y=Math.floor(i/3)*.37-.352;
    b.box(x,y,.051,i%3===1?.422:.351,i%3===1?.319:.361,.021,0xf9e0cd,[12,33,14,32,14,31,14,12,34][i],0,[0,0,.23*Math.sin(i*4)]);
    b.ball(x,y+.161,.084,.021,.021,.022,0xba3f23);
  }
  for(const [a,c] of [[0,4],[1,5],[3,4],[4,7],[7,5],[7,8]]){
    const pin=j=>[j%3*.48-.5,Math.floor(j/3)*.37-.191,.082];
    b.rod(pin(a),pin(c),.004,0x912c21);
  }
  b.pop();g.add(b.mesh(mat));g.add(halo(tex,-.328,1.266,-.09,0xffb146,1.547,.64));
  g.add(halo(tex,.531,1.379,.31,0xe9b657,1.209,.187));
  return g;
}
