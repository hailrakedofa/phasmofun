import {fitKit,kitMesh,gloveFor} from './kit.js';
import * as T from 'three';
import {Batch} from './surface.js';
import {randFrom} from '../game/rules.js';

const black=0x242828,brass=0xcda269,rubber=0x373b38,ivory=0xe1d6ad;

function seal(b){
  for(let i=0;i<7;i++)b.push(0,0,0,i*.897598).box(0,.015,.102,.105,.02,.018,brass,11).pop();
  for(let i=0;i<3;i++)b.push(0,0,0,i*1.0472).box(0,.02,0,.18,.016,.014,brass,11).pop();
  b.ball(0,.035,0,.035,.021,.035,0xbc4124,0,.28);
}
export function device(i,mat){
  if(i>=5&&i<=7){const kit=kitMesh(i,mat);if(kit)return kit}
  let b=new Batch();
  if(i===5){
    b.round(0,.054,0,.258,.103,.186,0x3a4a42,11)
      .round(0,.077,0,.263,.035,.19,0x222926,11)
      .box(0,.108,.064,.167,.009,.037,0x79867d,15).cyl(0,.13,0,.055,.07,black)
      .ball(0,.172,0,.033,.019,.033,0x95d4b0,0,1.02);
    for(let j=-2;j<=2;j++)b.box(j*.031,.109,-.062,.017,.019,.021,0xa9d4c5);
  }
  if(i===6){
    for(const sign of [-1,1])b.box(sign*.115,.017,0,.229,.031,.31,0x67412d,1)
      .box(sign*.116,.039,0,.205,.024,.291,0xf7e7c7,4);
    for(const s of [-1,1]){
      for(let j=0;j<18;j++)b.box(s*.111,.0525,-.094+j*.012,.176,.001,.0009,0x92998c);
      b.box(s*.111,.0525,-.113,.173,.001,.002,0xb09a7b);
      for(let j=0;j<7;j++)b.box(s*.013,.054,-.113+.036*j,.019,.011,.007,0x565347,11);
    }
    b.rod([.156,.066,.086],[.185,.066,-.108],.006,black)
      .rod([.156,.066,.086],[.153,.065,.104],.003,0xb19b75,11);
  }
  if(i===7)seal(b);
  if(i===9){
    const rnd=randFrom(34);
    for(let i=0;i<29;i++)b.ball((rnd()-.5)*.4,.016,(rnd()-.5)*.39,.043,.02,.045,0xfffbf4,4,.53);
  }
  if(i===8)b.cyl(0,.015,0,.149,.016,0x14171b);
  if(i===11)b.cyl(0,.021,0,.113,.039,brass,11).cyl(0,.146,0,.054,.241,ivory,4)
    .cyl(0,.283,0,.006,.042,black);
  if(i===10)b.cyl(0,.026,0,.124,.052,brass,11).cyl(0,.064,0,.095,.032,0x946d39,11)
    .rod([.065,.061,0],[.33,.061,0],.021,brass,11).box(.291,.062,.043,.052,.043,.064,brass,11);
  return b.mesh(mat);
}
export function held(i,mat,remote=false){
  const g=new T.Group(),b=new Batch(),leds=[];
  const glove=remote?null:kitMesh(gloveFor(i),mat);
  if(glove&&(i<0||fitKit(g,i,mat))){
    g.userData.glove=glove;g.add(glove);return g;
  }
  if(!remote){
  // Cuffed field gloves. Keep the thumb below the LCD, even at a narrow aspect ratio.
  b.use('cap',.039,-.169,.113,.081,.251,.087,0x333a39,6,0,[-1.04,0,.21])
    .cyl(.026,-.129,.06,.066,.041,0x292b28,6,0,[-1.06,0,.22])
    .use('smooth',.013,-.089,.003,.061,.061,.047,0x33352f,6,0,[.11,0,.21]);
  for(let j=0;j<4;j++){
    const x=(i===2||i===8?.034:.058)-j*.002,y=-.023-j*.019;
    b.use('smooth',x,y,-.012,.017,.011,.032,0x413f37,6,0,[-.164,.23,.03])
      .use('smooth',x-.004,y+.002,.016,.013,.011,.023,0x4e4c42,6,0,[-.08,-.41,-.06]);
    for(let seam=0;seam<2;seam++)b.rod([x+.009,y-.006,.014+seam*.004],[x+.009,y+.007,.015+seam*.004],.0009,0x24261f,6);
  }
  b.use('smooth',-.027,-.075,.042,.02,.044,.016,0x48463d,6,0,[-.227,.36,.61])
    .rod([-.046,-.061,.044],[-.028,-.084,.055],.002,0x847b69,6);
  for(let j=0;j<6;j++)b.rod([-.041+j*.001,-.065-j*.001,.055],[ -.025+j*.001,-.071-j*.001,.059],.0007,j%2?0x5b5b50:0x282b26,6);
  for(let j=0;j<4;j++)b.cyl(.031,-.119-j*.005,.056+j*.008,.065,.005,0x4e5049,6,0,[-1.06,0,.22]);
  }
  if(i>=0&&fitKit(g,i,mat,remote)){g.add(b.mesh(mat));return g}
  let display=null;
  if([0,1,3,4].includes(i)){
    const cam=i===4,w=cam?.178:i===3?.119:.111,h=cam?.114:i===1?.199:.194;
    const cy=cam?.006:.017,dy=cam?.004:.038,screenWidth=cam?.144:w*.804,screenHeight=cam?.074:.062;
    const gasket=i===0?0xb68a47:i===1?0x8b8979:i===3?0x554f3c:0x636c64;
    b.round(0,cy,-.004,w+.009,h+.008,.052,gasket,11)
      .round(0,cy,.011,w,h,.052,0x323634,11)
      .round(0,dy,.038,screenWidth+.011,screenHeight+.012,.011,0x101415)
      .box(0,dy,.044,screenWidth+.003,screenHeight+.003,.004,0x667269);
    for(const j of [-1,1]){
      for(const k of [-1,1]){
        b.cyl(j*(w*.5-.009),cy+k*(h*.5-.009),.038,.0034,.004,0x8c8c7c,11,0,[Math.PI/2,0,0]);
        b.box(j*(w*.5-.009),cy+k*(h*.5-.009),.041,.004,.00085,.001,0x111715,0,0,[0,0,.65]);
      }
      for(let k=0;k<9;k++)b.box(j*(w*.5+.001),cy-.026+k*.006,.014,.007,.003,.028,0x252a29,11);
    }
    if(!cam){
      for(let j=-1;j<=1;j++){
        b.cyl(j*.027,-.015,.039,.009,.006,0x141918,0,0,[Math.PI/2,0,0]);
        b.cyl(j*.027,-.015,.043,.0071,.005,j===-1?0x95503b:0x8e9288,11,0,[Math.PI/2,0,0]);
        b.box(j*.027,-.015,.046,.007,.001,.001,0xc4c6b6);
        if(j===1)b.box(j*.027,-.015,.046,.001,.007,.001,0xc4c6b6);
      }
      b.box(0,-.047,.037,.069,.028,.003,0x575c56,15);
      for(let j=0;j<5;j++)b.box(0,-.036-j*.0056,.039,.067,.0024,.003,0x434644,11);
      b.box(0,.078,.038,.071,.002,.003,gasket,11);
    }
    if(i===0){
      b.cyl(0,.118,0,.029,.029,0x222625,11).cyl(0,.144,0,.013,.036,0x9aa09a,11)
        .cyl(0,.169,0,.016,.031,0x252626,15).cyl(0,.188,0,.014,.008,0x7e7c70,11);
      for(let j=0;j<4;j++)b.cyl(0,.156+j*.006,0,.0167,.002,0x5e6968,11);
    }
    if(i===1){
      b.box(0,.095,.038,.091,.018,.008,0x191d1b);
      for(let k=0;k<5;k++){
        const color=[0x89b79c,0xc1c787,0xd5af6c,0xc67b46,0xd34f32][k];
        const led=new T.Mesh(new T.BoxGeometry(.011,.008,.005),new T.MeshBasicMaterial({color}));
        led.position.set((k-2)*.017,.096,.044);led.userData.color=color;g.add(led);leds.push(led);
      }
    }
    if(i===3){
      b.cyl(-.035,.192,0,.004,.185,black).cyl(-.035,.139,0,.008,.054,black,11)
        .cyl(-.035,.287,0,.005,.009,black).cyl(.029,.12,0,.016,.025,black,15);
      for(let j=0;j<3;j++)b.cyl(.029,.122+j*.005,0,.0165,.0015,0x898a79,11);
      b.box(.029,.134,.009,.002,.002,.012,ivory);
    }
    if(cam){
      b.asset('camcorder',-.013,-.052,-.106,.106,.17,.19,Math.PI);
      b.cyl(-.064,.072,.004,.017,.021,0x535955,11);
      b.cyl(.066,.067,.003,.011,.013,0x874c3b,11);
      b.box(.066,0,.04,.003,.024,.003,ivory);
    }
    const canvas=document.createElement('canvas');canvas.width=384;canvas.height=220;
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
    const plane=new T.Mesh(new T.PlaneGeometry(screenWidth,screenHeight),new T.MeshBasicMaterial({map:tex}));
    plane.position.set(0,dy,.0463);g.add(plane);
    display={tex,ctx:canvas.getContext('2d'),prev:'',i,leds};
  }
  if(i===2){
    b.push(0,-.032,0,0,-.42);
    b.cyl(0,.025,0,.033,.198,0x303634,11)
      .use('cap',0,.117,0,.049,.064,.049,0x424044,11,0,[Math.PI,0,0])
      .cyl(0,.155,0,.051,.042,0x302c32,11)
      .cyl(0,.178,0,.042,.007,0x9772be,0,1.4);
    for(let j=0;j<4;j++)b.cyl(0,.078+j*.01,0,.037,.005,0x5d546b,11);
    b.cyl(0,.024,.032,.012,.007,0x696555,11,0,[Math.PI/2,0,0]);
    b.pop();
  }
  if(i===5||i===6||i===7){
    const model=device(i,mat);model.rotation.x=.89;model.scale.setScalar(i===6?.51:.74);model.position.y=-.022;g.add(model);
  }
  if(i===8){
    const rnd=randFrom(30);
    for(let j=0;j<14;j++)b.rod([(rnd()-.5)*.02,-.134,0],[(rnd()-.5)*.089,.139+rnd()*.045,(rnd()-.5)*.071],.006,j%2?0xbba480:0x6a7756,1);
    for(let j=0;j<6;j++)b.cyl(0,j*.014-.032,0,.032,.004,0x704332,6,0,[.056*Math.sin(7*j),0,.082*Math.cos(11*j)]);
    for(let j=0;j<36;j++){
      const a=j*2.399,y=.046+rnd()*.123;
      b.rod([.019*Math.sin(a),y,.018*Math.cos(a)],[.034*Math.sin(a),y+.035,.034*Math.cos(a)],.003,j%2?0x676444:0x82745b,6);
    }
  }
  if(i===9)b.cyl(0,.015,0,.054,.178,0xddd6c0,4).cyl(0,.114,0,.055,.028,0xaa422c,11)
    .box(0,.029,.052,.074,.088,.009,0xd1aa73,12);
  g.add(b.mesh(mat));g.userData.display=display;return g;
}
export function lcd(g,value,header){
  const d=g?.userData.display;if(!d||d.prev===value+header)return;
  const c=d.ctx;d.prev=value+header;
  const off=value==='OFF',night=d.i===4;
  const bg=c.createLinearGradient(0,0,0,220);
  bg.addColorStop(0,off?'#303836':night?'#18231e':'#798576');
  bg.addColorStop(.13,off?'#38423f':night?'#293a34':'#a9ba9f');
  bg.addColorStop(1,off?'#404644':night?'#162321':'#8eab97');
  c.fillStyle=bg;c.fillRect(0,0,384,220);
  c.fillStyle=off?'#66726d':night?'#cddace':'#1c342b';
  c.font='bold 32px monospace';c.textAlign='left';c.fillText(header,18,41);
  c.fillRect(14,53,356,3);
  c.fillRect(304,19,54,24);c.fillRect(359,25,5,11);
  c.textAlign='center';c.font='bold '+(value.length>6?49:value.length>4?73:96)+'px monospace';
  if(d.i===1&&!off){
    c.fillText(value,86,151,104);
    for(let j=0;j<5;j++){
      c.globalAlpha=j<+value?1:.175;
      c.fillRect(152+j*40,157-(j+1)*16,29,(j+1)*16);
    }
    c.globalAlpha=1;
  }else c.fillText(value,192,154,345);
  if(d.i===3&&!off){
    const f=value==='87.6'?5:value==='ШУМ'?14:21;
    for(let k=0;k<115;k++){
      const h=4+f*Math.abs(Math.sin(k*3.174)*Math.cos(k*.136));
      c.fillRect(20+k*3,183-h*.5,2,h);
    }
  }else if(d.i===4&&!off){
    c.fillStyle='#ba6052';c.beginPath();c.arc(179,29,11,0,Math.PI*2);c.fill();
    c.fillStyle='#aac6b7';
    for(const x of [21,359])for(const y of [71,192]){
      c.fillRect(x,y,3,y===71?21:-21);c.fillRect(x,y,x===21?21:-21,3);
    }
  }else for(let j=0;j<30;j++)c.fillRect(18+j*12,185,3,j%5===0?17:8);
  c.fillStyle='#2c383711';
  for(let y=0;y<220;y+=3)c.fillRect(0,y,384,1);
  for(const [i,led] of d.leds.entries())led.material.color.setHex(+value>i?led.userData.color:0x333832);
  d.tex.needsUpdate=true;
}
// Soft geometry follows a series of anatomical cross-sections, not a stack of primitives.
// Each silhouette has its own crease field, hem and pose, never a different hit box.
export function revenant(mat,tex,shape=0){
  const g=new T.Group(),b=new Batch(),h=new Batch(),r=randFrom(981+shape);
  const cloth=[0x676961,0x473c36,0x35434a][shape],dust=[0x858276,0x58493f,0x545852][shape];
  const hair=[0x161515,0x1b1613,0x101315][shape],skin=[0x716757,0x807366,0x615e56][shape];
  const arc=Math.PI*2;
  const sample=(rows,v)=>{
    const t=v*(rows.length-1),i=Math.min(rows.length-2,Math.floor(t));
    return rows[i].map((x,j)=>x+(rows[i+1][j]-x)*(t-i));
  };
  g.userData.arms=[];g.userData.legs=[];
  const pivot=(batch,x,y,z,sign,keys)=>{
    const m=batch.mesh(mat);
    m.geometry.translate(-x,-y,-z);
    m.position.set(x,y,z);m.userData.side=sign;g.add(m);g.userData[keys].push(m);
  };
  // Lower legs behind the torn, asymmetric skirt.
  for(const s of [-1,1]){
    const b=new Batch(),x=s*.091,z=s*.087;
    b.rod([x,.532,z],[x+s*.026,.087,z+.026],.039,0x4b4740,6);
    b.use('smooth',x+s*.022,.061,z+.061,.052,.044,.103,0x46423c,6,0,[.12,s*.157,0]);
    pivot(b,x,.53,z,s,'legs');
  }
  const body=[
    [.147,.271,.224,-.049,-.034],[.42,.206,.172,-.023,-.028],[.74,.196,.139,0,-.015],
    [.916,.181,.121,.011,-.015],[1.081,.141,.116,.013,-.009],[1.259,.15,.142,0,.021],
    [1.331,.186,.153,-.015,.032],[1.411,.213,.128,-.011,.023],[1.473,.156,.106,-.02,.027],
    [1.512,.063,.069,-.034,.047]
  ];
  const folds=(a,v)=>.013*Math.sin(19*a+2.8*v)+.007*Math.cos(37*a+8*v)+.008*Math.sin(7*a-v*4);
  b.fabric(91,36,(u,v)=>{
    const a=u*arc,[y,w,d,x,z]=sample(body,v),wave=folds(a,v);
    const split=Math.pow(1-v,9)*(.112*Math.sin(11*a)+.146*Math.cos(3*a)+.021*Math.cos(43*a));
    return [x+(w+wave)*Math.sin(a),Math.max(.044,y+split+.022*Math.sin(a)*v),z+(d+wave)*Math.cos(a)];
  },cloth,6,1.52);
  for(let i=0;i<19;i++){
    const a=i*arc/19,len=.185+r()*.45,torn=r()*.152;
    b.fabric(3,8,(u,v)=>{
      const q=a+(u-.42)*(.129+torn)*(.47+v*.65)+.11*(1-v);
      return [-.042+Math.sin(q)*(.288-v*.051),.065+v*len+torn*(1-v)+.067*Math.sin(8*u)*Math.pow(1-v,4),
        -.037+Math.cos(q)*(.233-v*.044)+.018*Math.sin(8*v+q)];
    },i%2?cloth:dust,6);
  }
  b.rod([-.035,1.426,.037],[-.039,1.638,.088],.056,skin,6);
  for(const s of [-1,1]){
    const b=new Batch(),joint=[s*.276-.029,1.081+s*.062,.041+s*.12];
    const hand=[s*.31-.009,.728+s*.076,.183+s*.078];
    const sleeve=[
      [hand[1]+.091,.044,.047,hand[0],hand[2]-.042],
      [joint[1]-.19,.068,.059,(joint[0]+hand[0])*.5,(joint[2]+hand[2])*.5],
      [joint[1],.056,.059,joint[0],joint[2]],
      [1.224,.063,.071,s*.251-.023,.036+s*.072],
      [1.374,.083,.093,s*.202-.022,.017],
      [1.445+s*.023,.059,.076,s*.171-.019,.02],
      [1.458+s*.031,.02,.034,s*.158-.024,.023]
    ];
    b.fabric(26,26,(u,v)=>{
      const a=u*arc,[y,w,d,x,z]=sample(sleeve,v),drip=.016*Math.cos(8*a)*Math.pow(1.-v,8);
      const f=.006*Math.sin(a*8+v*11)+.006*Math.cos(v*49+a*2);
      return [x+(w+f)*Math.sin(a),y+drip,z+(d+f)*Math.cos(a)];
    },dust,6);
    b.rod([hand[0],hand[1]+.135,hand[2]-.041],hand,.027,skin,6);
    b.use('smooth',...hand,.032,.061,.026,skin,6,0,[-.176,s*.37,s*.133]);
    for(let j=0;j<5;j++){
      const x=hand[0]+s*(j-2)*.012,z=hand[2]+(j-2)*.006;
      const y=hand[1]-.029,reach=(j===0?.069:.114-r()*.022);
      const mid=[x+s*(j-2)*.004,y-reach*.61,z+.018];
      b.rod([x,y,z],mid,.0061,skin,6).rod(mid,[x+s*(j-2)*.005-.008,y-reach,z+.042],.0048,0x746558,6);
    }
    pivot(b,s*.17-.019,1.43,.02,s,'arms');
  }
  // Sunken face, mostly obscured behind hair; no luminous eyes or mask.
  const skull=[[-.018,.021,.021,0,.091],[.009,.052,.063,0,.064],[.055,.081,.089,0,.042],
    [.106,.092,.107,0,.027],[.151,.098,.105,0,.023],[.192,.094,.087,.004,.017],
    [.238,.067,.067,.009,.007],[.254,.021,.028,.011,.001]];
  const hollow=(x,y,w,h)=>Math.exp(-(x*x/(w*w)+y*y/(h*h)));
  // One continuous surface for the temples, eyelids, cheek planes and mouth.
  // Detail is concentrated on the front so a close contact does not resolve into
  // spheres glued to the face. The voice moves the lower lip, not the entire head.
  h.fabric(77,59,(u,v)=>{
    const a=u*arc,[y,w,d,x,z]=sample(skull,v),x0=Math.sin(a)*w,b=Math.abs(x0);
    const eye=y-.107-.046*x0,front=Math.max(0,Math.cos(a));
    const sculpt=.023*hollow(x0,y-.079,.011,.035)+.009*hollow(x0,y-.069,.016,.009)
      -.021*hollow(b-.038,eye,.022,.016)+.011*hollow(b-.038,eye-.019,.029,.009)
      +.009*hollow(b-.051,y-.081,.022,.016)-.012*hollow(b-.051,y-.049,.019,.023)
      -.009*hollow(b-.032-.32*(.067-y),y-.053,.004,.019)
      -.024*hollow(x0,y-.034,.022,.018)+.007*hollow(x0,y-.003,.022,.01)
      +.0013*Math.cos(y*636+b*95)*hollow(x0,y-.139,.053,.022);
    return [x+x0,y+.007*Math.sin(a),z+d*Math.cos(a)+front*sculpt];
  },skin,6);
  const rim=shape===2?0x44413a:0x554a40;
  for(const side of [-1,1]){
    const eye=(u,v)=>{
      const x=(u-.5)*.042,k=Math.sin(Math.PI*u)**.72;
      return [side*(.037+x),.108+side*.0022+x*.076+(v-.5)*k*.012,
        .114-x*.36+.003*k];
    };
    h.fabric(16,6,eye,0x171817,6);
    for(const dir of [-1,1]){
      h.fabric(19,5,(u,v)=>{
        const a=eye(u,dir>0?1:0),t=Math.sin(Math.PI*u);
        return [a[0],a[1]+dir*(v*.011*t+.0011),a[2]+Math.sin(v*3.14)*.0042+.006*v];
      },dir>0?rim:0x49453e,6);
    }
    h.fabric(18,4,(u,v)=>{
      const x=(u-.5)*.053;
      return [side*(.037+x),.124+.005*Math.sin(Math.PI*u)+.005*v+x*.09,.133-.38*x-.009*Math.cos(6.28*u)];
    },0x403931,6);
    h.use('smooth',side*.012,.067,.144,.0078,.0063,.0065,skin,6);
    h.use('smooth',side*.009,.063,.147,.0049,.002,.003,0x2a2824,6);
    // A few small irregular side folds running from nose to cheek.
    for(let k=0;k<3;k++)h.fabric(10,2,(u,v)=>{
      const x=.018+k*.004+.019*u;
      return [side*x,.073-.029*u-.006*u*u+.0018*v,.139-.016*u-.002*k+.0016*Math.sin(u*6.28)];
    },k===1?0x554e45:0x62594f,6);
  }
  const lip=(u,v)=>{
    const x=(u-.5)*.047,t=Math.sin(Math.PI*u)**.71;
    return [x,.031+.0013*Math.sin(u*7)+x*.052+(v-.5)*.018*t,.13-.009*(2*u-1)**2+.0014*Math.cos(u*17)];
  };
  h.fabric(24,7,lip,0x211e1b,6);
  const jaw=new Batch();
  for(const dir of [-1,1]){
    (dir>0?h:jaw).fabric(28,7,(u,v)=>{
      const [x,y,z]=lip(u,dir>0?1:0),t=Math.sin(u*Math.PI);
      return [x,y+dir*(.008*v*t+.0011),z+.0041*Math.sin(v*3.14)+.0016*t];
    },dir>0?0x463a34:0x594942,6);
  }
  h.use('smooth',.001,.231,.022,.093,.051,.099,hair,6);
  h.fabric(64,21,(u,v)=>{
    const a=u*arc,w=.109-.062*Math.pow(v,7),length=(shape===2?.232:.34)+.086*Math.sin(a*3);
    const edge=Math.max(0,Math.cos(a))**16;
    return [Math.sin(a)*(w+.009*Math.cos(21*a))-.028*(1-v),.277-(1-v)*(length-.198*edge),
      .027+Math.cos(a)*(w+.033+.014*(1-v))];
  },hair,6);
  for(let i=0;i<(shape===2?24:57);i++){
    const sign=i%2?1:-1,a=sign*(.21+r()*2.84),length=shape===2?.076+r()*.168:.179+r()*.398;
    const x=Math.sin(a)*.099,z=Math.cos(a)*.135;
    h.fabric(2,7,(u,v)=>{
      const f=1-v;
      return [x+sign*f*(.054+.012*Math.cos(16*f+a))+(u-.5)*.024*(1-.67*f)-f*.017,
        .206-f*length,.041+z+f*(.022+.022*Math.sin(a*8+f*3))];
    },i%5?hair:0x302921,6);
  }
  // Finer torn strands cut the edge against the lamp at arm's length.
  for(let k=0;k<98;k++){
    const angle=(k%2?1:-1)*(.27+r()*1.67),w=.0009+r()*.0021,L=.18+r()*(shape===2?.14:.39);
    h.fabric(1,9,(u,v)=>{
      const f=1-v;
      return [Math.sin(angle)*(.118+f*.078)+(u-.5)*w+.012*Math.sin(k+9*f)-.031*f,
        .231-L*f,.046+Math.cos(angle)*(.138+f*.043)+.023*Math.sin(k*.38+f*7.7)];
    },k%5===0?0x3f382f:hair,6);
  }
  if(shape===1){
    h.use('smooth',0,.273,.015,.098,.047,.108,0x55493c,6);
    // Waterlogged veil hanging from a coarse linen hood.
    h.fabric(35,14,(u,v)=>{
      const a=arc*u;
      const w=.138-.09*v**5+.011*Math.cos(13*a+6*v);
      const edge=Math.max(0,Math.cos(a))**8;
      return [w*Math.sin(a)-.031*(1-v),.313-(1-v)*(.516-.406*edge),.014+(w+.032)*Math.cos(a)];
    },0x55493c,6);
  }else if(shape===2){
    // This outline has a short fringe and a broad, folded rain cape. Make the
    // one-flash replacement readable by silhouette, even with no colour.
    b.fabric(56,16,(u,v)=>{
      const a=arc*u,sag=Math.sin(7*a+1.44*v)*.013;
      const width=.11+.243*Math.sqrt(1-v)+sag;
      return [width*Math.sin(a)-.024,1.503-(1-v)*(.472+.10*Math.cos(3*a)+.041*Math.sin(a*11)),
        (.078+width*.48)*Math.cos(a)+.021+sag];
    },0x344046,6);
    for(let i=0;i<6;i++){
      const z=.188+.003*i;
      b.rod([-.16,1.24-i*.082,z-.049],[.061,1.132-i*.071,z-.031],.007,0x282827,6)
        .rod([.061,1.132-i*.071,z-.031],[.153,1.137-i*.068,z-.087],.006,0x2b2929,6);
    }
  }
  const head=h.mesh(mat);g.userData.lip=jaw.mesh(mat);head.add(g.userData.lip);head.position.set(-.031,1.492,.092);head.rotation.x=.279;
  g.add(b.mesh(mat),head);g.userData.head=head;
  g.scale.y=[1.024,1.109,.946][shape];g.scale.x=[.957,1,1.143][shape];
  return g;
}
export function partner(mat){
  const g=new T.Group(),b=new Batch(),canvas=0x606357,trim=0x343b37;
  // High collar, rain hood, knit cap and respirator, shoulder straps and a field receiver.
  const coat=[[.856,.213,.153],[.96,.22,.152],[1.07,.197,.13],[1.15,.184,.144],
    [1.34,.211,.149],[1.403,.232,.142],[1.474,.181,.124],[1.503,.098,.079]];
  b.fabric(37,24,(u,v)=>{
    const t=v*(coat.length-1),j=Math.min(coat.length-2,Math.floor(t)),a=6.283185*u;
    const [y,w,d]=coat[j].map((x,k)=>x+(coat[j+1][k]-x)*(t-j));
    const fold=.006*Math.cos(a*7+v*3)+.004*Math.sin(v*54+a*2);
    return [Math.sin(a)*(w+fold),y,Math.cos(a)*(d+fold)+v*.033];
  },canvas,6);
  const hood=kitMesh(14,mat);g.userData.hood=hood;
  if(hood){hood.position.set(0,1.627,.039);g.add(hood)}
  else b.cyl(0,1.524,.052,.121,.103,trim,6)
    .use('smooth',0,1.606,.054,.104,.132,.111,0x805c44,6)
    .use('smooth',0,1.682,.031,.124,.11,.128,0x363932,6)
    .cyl(0,1.674,.042,.127,.051,0x44483e,6,0,[-.096,0,0])
    .use('smooth',0,1.566,.118,.112,.073,.094,0x363932,6)
    .round(0,1.626,.153,.181,.052,.044,0x202425,11)
    .round(0,1.624,.173,.148,.036,.018,0x4c5a57,11);
  // Webbing, padded collar, breast pockets, belt and fasteners follow the raincoat.
  b.cyl(0,1.494,.017,.142,.096,0x444b43,6)
    .round(0,1.22,-.164,.348,.459,.194,0x655743,6)
    .round(0,1.151,-.264,.302,.228,.056,0x4f4a3c,6)
    .box(0,1.206,.175,.024,.524,.021,0x40473f,6)
    .box(0,1.218,.188,.005,.521,.008,0xa08b69,11)
    .box(.008,1.419,.196,.012,.036,.008,0x858982,11)
    .round(0,1.038,.143,.351,.061,.047,0x343732,6)
    .round(0,1.038,.164,.083,.053,.019,0x7d7057,11)
    .box(0,1.038,.176,.056,.027,.011,0x302f29,11)
    .round(.077,1.274,.182,.1,.128,.036,0x4f5147,6)
    .round(.078,1.313,.195,.108,.053,.02,0x756856,6)
    .cyl(.077,1.301,.206,.008,.005,brass,11,0,[Math.PI/2,0,0])
    .round(-.102,1.293,.195,.083,.137,.036,0x272e2e,11)
    .cyl(-.124,1.404,.192,.005,.136,0x232725);
  for(const s of [-1,1]){
    b.rod([s*.11,1.466,-.154],[s*.14,1.461,.159],.025,trim,6)
      .rod([s*.14,1.461,.159],[s*.115,1.275,.164],.022,trim,6)
      .rod([s*.115,1.275,.164],[s*.103,1.021,.132],.022,trim,6)
      .box(s*.103,1.18,-.294,.043,.384,.024,trim,6)
      .box(s*.103,1.242,-.302,.047,.037,.026,0x8e836e,11);
    // Waterproof seams, buckles, radio lanyard and sewn reflective bands.
    for(const z of [-.17,.17])b.rod([s*.139,1.39,z],[s*.126,1.23,z],.004,0x938873,6);
    b.round(s*.124,1.32,.174,.055,.044,.021,0xb2a47d,11)
      .round(s*.124,1.322,.187,.039,.027,.008,trim,6)
      .rod([s*.116,1.486,.113],[s*.238,1.403,.068],.006,0x978f79,6)
      .rod([s*.154,1.466,-.135],[s*.258,1.408,-.062],.005,0x2f2821,6)
      .round(s*.141,.988,.149,.113,.138,.059,0x655746,6)
      .round(s*.14,1.027,.172,.12,.064,.028,0x544c3f,6)
      .box(s*.141,.998,.184,.024,.07,.012,0x443b30,6)
      .box(s*.144,1.076,.172,.036,.012,.015,0x45453f,6)
      .box(s*.144,1.049,.177,.036,.012,.015,0x353631,6)
      .box(s*.141,1.011,.192,.027,.016,.007,0x967f5d,11);
    for(let k=0;k<5;k++)b.box(s*.144,1.39-k*.024,-.267,.016,.008,.055,0x8e7c62,11);
    for(let j=0;j<3;j++)b.box(s*.113,1.246-j*.015,.187,.065,.007,.006,0x928165,6);
    b.rod([s*.19,1.398,.009],[s*.293,1.125,.093],.08,canvas,6)
      .ball(s*.296,1.125,.093,.078,.078,.078,canvas,6)
      .rod([s*.222,1.306,.04],[s*.227,1.288,.045],.084,0xab9e7e,6);
    for(let j=0;j<5;j++){
      const t=j*.047;
      b.rod([s*(.209+t*.37),1.351-t,.025+t*.29],[s*(.214+t*.37),1.334-t,.028+t*.31],
        .081+(j%2)*.007,canvas,6);
    }
    b.round(s*.288,1.302,.033,.045,.088,.083,0x4c524a,6)
      .box(s*.311,1.306,.033,.005,.034,.067,0xa9875f,6);
    const limb=new Batch();
    limb.rod([0,0,0],[-s*.131,.088,.176],.063,canvas,6)
      .rod([-s*.111,.075,.15],[-s*.151,.098,.21],.055,trim,6)
      .rod([-s*.135,.088,.181],[-s*.142,.093,.19],.056,0x97886b,6)
      .use('smooth',-s*.155,.106,.229,.053,.043,.052,0x3e4038,6);
    if(s===-1){
      for(let k=0;k<4;k++){
        const y=.126-.016*k;
        limb.rod([.133,y,.218],[.115,y,.278],.01,0x4b493e,6)
          .rod([.115,y,.278],[.137,y,.297],.009,0x515044,6);
      }
      limb.rod([.18,.108,.214],[.213,.135,.242],.015,0x4d4b41,6);
    }else{
      for(let k=0;k<4;k++)limb.rod([-.145,.095+k*.014,.235],[-.199,.098+k*.014,.266],.01,0x47463e,6);
    }
    const arm=new T.Group();arm.position.set(s*.293,1.125,.093);arm.add(limb.mesh(mat));g.add(arm);
    if(s===-1){
      const grip=new T.Group();grip.position.set(.165,.168,.263);grip.rotation.y=Math.PI;arm.add(grip);
      Object.assign(g.userData,{arm,grip,cache:new Map()});
    }else g.userData.support=arm;
    // Three pivots per leg. Crouching folds the knees; a compressed parent would
    // also squash the player's equipment, lenses and badge into flat ellipses.
    const thigh=new Batch(),shin=new Batch(),boot=new Batch();
    thigh.rod([0,.019,0],[s*.011,-.39,.004],.094,trim,6)
      .ball(.011*s,-.387,.002,.09,.093,.094,trim,6)
      .round(0,-.327,.076,.137,.153,.046,0x3e413a,6)
      .round(s*.073,-.183,.003,.081,.167,.139,0x4b4b40,6)
      .round(s*.081,-.122,.006,.083,.061,.138,0x363c36,6);
    shin.rod([.008*s,.006,0],[.014*s,-.362,-.009],.076,trim,6);
    for(let j=0;j<4;j++)shin.cyl(0,-.153-j*.035,-.008,.079+j*.002,.018,0x393e39,6,0,[.12+.045*j,0,-.04*j]);
    boot.cyl(0,-.011,-.017,.081,.179,0x292a25,11)
      .round(0,-.075,.045,.146,.116,.237,0x25251f,11)
      .round(0,-.117,.048,.147,.038,.241,0x161a19,11);
    for(let k=0;k<5;k++)boot.box(0,.042-.021*k,.073+k*.004,.088,.006,.012,0x685e4c,6,0,[.21,0,.12*(k%2?1:-1)]);
    const hip=thigh.mesh(mat),knee=shin.mesh(mat),ankle=boot.mesh(mat);
    hip.position.set(.104*s,.893,0);knee.position.y=-.39;ankle.position.y=-.362;
    hip.add(knee);knee.add(ankle);hip.userData={knee,ankle};
    g.userData[s===1?'right':'left']=hip;g.add(hip);
  }
  // The small headlamp is separate from the interchangeable tool in the gloved hand.
  if(!hood)b.cyl(0,1.69,.154,.032,.054,0x222624,11,0,[Math.PI/2,0,0])
    .cyl(0,1.69,.184,.03,.008,0x858476,11,0,[Math.PI/2,0,0])
    .box(0,1.692,.133,.226,.026,.025,0x32372d,6);
  if(!hood)for(let k=0;k<7;k++)b.box(0,1.544+k*.008,.206,.073,.0035,.009,0x1d2423,11);
  for(let k=0;k<4;k++)b.box(-.103,1.249+k*.016,.218,.055,.006,.011,0x161a1a,11);
  b.rod([-.124,1.44,.192],[-.096,1.527,.121],.004,0x1d2221,11);
  g.add(b.mesh(mat));
  const led=new T.Mesh(new T.CircleGeometry(hood?.015:.023,16),new T.MeshBasicMaterial({color:0xe7e1c4}));
  if(hood){led.position.set(0,.059,.16);hood.add(led)}
  else {led.position.set(0,1.69,.189);g.add(led)}
  g.userData.led=led;
  return g;
}