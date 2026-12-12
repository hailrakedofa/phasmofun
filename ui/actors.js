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
export function held(i,mat){
  const g=new T.Group(),b=new Batch(),leds=[];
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
  c.fillText(value,192,154,345);
  for(let j=0;j<30;j++)c.fillRect(18+j*12,185,3,j%5===0?17:8);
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
  // Lower legs behind the torn, asymmetric skirt.
  for(const s of [-1,1]){
    const x=s*.091,z=s*.087;
    b.rod([x,.532,z],[x+s*.026,.087,z+.026],.039,0x4b4740,6);
    b.use('smooth',x+s*.022,.061,z+.061,.052,.044,.103,0x46423c,6,0,[.12,s*.157,0]);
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
    const joint=[s*.276-.029,1.081+s*.062,.041+s*.12];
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
  }
  // Sunken face, mostly obscured behind hair; no luminous eyes or mask.
  const skull=[[-.018,.021,.021,0,.091],[.009,.052,.063,0,.064],[.055,.081,.089,0,.042],
    [.106,.092,.107,0,.027],[.151,.098,.105,0,.023],[.192,.094,.087,.004,.017],
    [.238,.067,.067,.009,.007],[.254,.021,.028,.011,.001]];
  h.fabric(48,30,(u,v)=>{
    const a=u*arc,[y,w,d,x,z]=sample(skull,v),x0=Math.sin(a)*w;
    const pit=Math.exp(-((Math.abs(x0)-.041)**2/.00046+(y-.109)**2/.00039));
    const nose=Math.exp(-(x0**2/.000147+(y-.078)**2/.00111));
    return [x+x0,y+.007*Math.sin(a),z+d*Math.cos(a)+Math.max(0,Math.cos(a))*(nose*.024-pit*.021)];
  },skin,6);
  for(const s of [-1,1])h.use('smooth',s*.037,.101,.119,.019,.011,.009,0x151715,6,0,[.12,s*.182,s*.123]);
  h.use('smooth',0,.028,.132,.014,.032,.008,0x231d19,6);
  h.use('smooth',.001,.231,.022,.093,.051,.099,hair,6);
  h.fabric(64,21,(u,v)=>{
    const a=u*arc,w=.109-.062*Math.pow(v,7),length=.34+.086*Math.sin(a*3);
    const edge=Math.max(0,Math.cos(a))**16;
    return [Math.sin(a)*(w+.009*Math.cos(21*a))-.028*(1-v),.277-(1-v)*(length-.198*edge),
      .027+Math.cos(a)*(w+.033+.014*(1-v))];
  },hair,6);
  for(let i=0;i<57;i++){
    const sign=i%2?1:-1,a=sign*(.21+r()*2.84),length=.179+r()*.398;
    const x=Math.sin(a)*.099,z=Math.cos(a)*.135;
    h.fabric(2,7,(u,v)=>{
      const f=1-v;
      return [x+sign*f*(.054+.012*Math.cos(16*f+a))+(u-.5)*.024*(1-.67*f)-f*.017,
        .206-f*length,.041+z+f*(.022+.022*Math.sin(a*8+f*3))];
    },i%5?hair:0x302921,6);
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
    for(let i=0;i<6;i++){
      const z=.188+.003*i;
      b.rod([-.16,1.24-i*.082,z-.049],[.061,1.132-i*.071,z-.031],.007,0x282827,6)
        .rod([.061,1.132-i*.071,z-.031],[.153,1.137-i*.068,z-.087],.006,0x2b2929,6);
    }
  }
  const head=h.mesh(mat);head.position.set(-.031,1.492,.092);head.rotation.x=.279;
  g.add(b.mesh(mat),head);g.userData.head=head;
  g.scale.y=[1.024,1.109,.983][shape];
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
  b.cyl(0,1.524,.052,.121,.103,trim,6)
    .use('smooth',0,1.606,.054,.104,.132,.111,0x805c44,6)
    .use('smooth',0,1.682,.031,.124,.11,.128,0x363932,6)
    .cyl(0,1.674,.042,.127,.051,0x44483e,6,0,[-.096,0,0])
    .use('smooth',0,1.566,.118,.112,.073,.094,0x363932,6)
    .round(0,1.626,.153,.181,.052,.044,0x202425,11)
    .round(0,1.624,.173,.148,.036,.018,0x4c5a57,11)
    .round(0,1.22,-.164,.348,.459,.194,0x655743,6)
    .round(0,1.151,-.264,.302,.228,.056,0x4f4a3c,6)
    .box(0,1.184,.183,.009,.594,.008,0xb59b73,11)
    .round(-.102,1.293,.195,.083,.137,.036,0x272e2e,11)
    .cyl(-.124,1.404,.192,.005,.136,0x232725);
  for(const s of [-1,1]){
    b.rod([s*.11,1.466,-.154],[s*.14,1.461,.159],.025,trim,6)
      .rod([s*.14,1.461,.159],[s*.112,1.021,.144],.021,trim,6)
      .box(s*.103,1.18,-.294,.043,.384,.024,trim,6)
      .box(s*.103,1.242,-.302,.047,.037,.026,0x8e836e,11);
    b.rod([s*.19,1.398,.009],[s*.293,1.125,.093],.08,canvas,6)
      .ball(s*.296,1.125,.093,.078,.078,.078,canvas,6)
      .rod([s*.293,1.125,.093],[s*.154,1.221,.304],.064,canvas,6)
      .rod([s*.185,1.214,.276],[s*.133,1.225,.331],.045,trim,6);
    const leg=new Batch();
    leg.rod([0,.017,0],[s*.011,-.401,.017],.092,trim,6)
      .rod([s*.011,-.388,.017],[s*.016,-.724,-.021],.078,trim,6)
      .round(0,-.295,.075,.136,.156,.047,0x3e413a,6)
      .cyl(0,-.753,-.017,.081,.204,0x292a25,11)
      .round(0,-.827,.045,.146,.116,.237,0x25251f,11)
      .round(0,-.869,.048,.147,.038,.241,0x161a19,11);
    const foot=leg.mesh(mat);foot.position.set(.104*s,.893,0);g.userData[s===1?'right':'left']=foot;g.add(foot);
  }
  b.cyl(.118,1.245,.353,.039,.169,0x2a2f2d,11,0,[Math.PI/2,0,0]);
  g.add(b.mesh(mat));
  const led=new T.Mesh(new T.CircleGeometry(.032,16),new T.MeshBasicMaterial({color:0xe7e1c4}));
  led.position.set(.118,1.245,.439);g.userData.led=led;g.add(led);
  return g;
}