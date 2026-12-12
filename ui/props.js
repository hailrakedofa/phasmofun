import {Batch} from './surface.js';
import {randFrom} from '../game/rules.js';

const wood=0x885b40,walnut=0x583829,brass=0xc29b65,iron=0x454a48,black=0x191e1d,linen=0xf0e1c6;
const books=[0x764738,0x526058,0x374552,0x96774e,0x623334,0x867968,0x2c423f];
const legs=(b,w,h,d,c=wood)=>{for(const x of [-w,w])for(const z of [-d,d])b.box(x,h/2,z,.071,h,.071,c,1)};
function stack(b,x,y,z,n=4){
  for(let i=0;i<n;i++)b.push(x,y+i*.066,z,.2*Math.sin(i*7)).box(0,.03,0,.33,.053,.23,0xd3c9ad,4)
    .box(0,.059,0,.34,.009,.245,books[(i+2)%7]).box(0,.028,.122,.341,.064,.012,books[(i+2)%7]).pop();
}
export function radio(b,x,y,z,scale=1){
  if(b.asset('receiver',x,y,z,.746*scale,.559*scale,.452*scale))return;
  b.push(x,y,z);
  const s=scale;
  b.round(0,.29*s,0,.9*s,.57*s,.34*s,0x8a6544,1);
  b.box(0,.29*s,.175*s,.839*s,.502*s,.026*s,0x887968,11);
  b.box(0,.45*s,.194*s,.738*s,.118*s,.018*s,0xffd58c,13,1.28);
  for(let side of [-1,1]){
    b.push(side*.239*s,.243*s,.19*s,0,Math.PI/2)
      .use('fine',0,0,0,.138*s,.025*s,.138*s,black,15).use('fine',0,.016*s,0,.123*s,.019*s,.123*s,0xb8b7a5,11)
      .cyl(0,.039*s,0,.032*s,.026*s,0x262b29).cyl(0,.054*s,0,.012*s,.012*s,brass,11);
    for(let i=0;i<3;i++)b.push(0,0,0,i*2.094).cyl(.073*s,.029*s,0,.035*s,.012*s,0x202422).pop();
    b.pop();
  }
  b.rod([-.239*s,.101*s,.215*s],[.239*s,.101*s,.215*s],.004*s,black);
  for(let i=-3;i<=3;i++)b.box(i*.071*s,.075*s,.214*s,.058*s,.044*s,.055*s,i===3?0xbd462e:0xd0c8b6,11);
  b.cyl(0,.29*s,.212*s,.037*s,.038*s,black,11,0,[Math.PI/2,0,0]);
  b.ball(.324*s,.074*s,.225*s,.014*s,.013*s,.013*s,0xff4216,0,1.6);
  b.rod([-.333*s,.54*s,0],[-.477*s,1.05*s,0],.006*s,0xaaa590,11);b.pop();
}
export function lamp(b,x,y,z,green=true){
  b.push(x,y,z).cyl(0,.026,0,.169,.052,brass,11).cyl(0,.071,0,.064,.068,iron)
    .cyl(0,.284,0,.016,.412,brass,11);
  b.use('smooth',0,.51,0,.26,.112,.145,green?0x315647:0xac8a65,11,-.21);
  b.use('smooth',0,.476,0,.245,.067,.139,0xffdd8e,0,-1.5);
  for(const x of [-.234,.234])b.rod([0,.41,0],[x,.49,0],.01,brass,11);
  b.rod([.18,.47,0],[.18,.245,0],.004,brass);b.ball(.18,.245,0,.012,.018,.012,brass);b.pop();
}
export function windowUnit(b,x,y,z,angle=0,code=0,year=1984){
  b.push(x,y,z,angle);
  const family=year===1984,frame=family?0x9b8369:0xb2b4a3;
  b.box(0,0,.01,1.94,1.819,.042,walnut,1)
    .box(0,0,.045,1.841,1.71,.034,0xe8eff6,31+code%4);
  for(let dx of [-.927,0,.927]){
    b.box(dx,0,.087,.063,1.8,.08,frame,1).box(dx,0,.137,.023,1.8,.023,0x726554,1);
    for(const sign of [-1,1])b.box(dx+sign*.038,0,.093,.013,1.75,.023,0x6a6257,1);
  }
  for(let dy of [-.874,.374,.866]){
    b.box(0,dy,.093,1.897,.054,.08,frame,1).box(0,dy+.027,.121,1.92,.011,.032,0x706551,1);
  }
  b.box(0,-.919,.126,2.12,.085,.28,0xb8ac95,1);
  for(let side of [-1,1]){
    b.box(side*.026,-.192,.14,.034,.113,.021,0x564d37,11);
    b.rod([side*.02,-.18,.14],[side*.072,-.144,.161],.009,brass,11);
  }
  if(family||year===1963&&code%2===0){
    b.rod([-1.22,1.047,.18],[1.22,1.047,.18],.014,iron,11);
    for(const s of [-1,1]){
      const length=family?2.62:2.07;
      const width=.43+.157*Math.cos(code*4.7+s*1.4);
      b.fabric(30,12,(u,v)=>{
        const t=u*26.6+.67*Math.sin(4*v+code)+code;
        return [s*(1.2-u*width*(1.38-.33*v))+.019*Math.sin(6*v+t),1.01-length*(1-v)+.018*Math.cos(t),.19+.066*Math.sin(t)+.027*Math.sin(v*4.4+code)];
      },family?(code%2?0x736155:0x625949):0xb4b6a7,6);
      for(let i=0;i<6;i++)b.rod([s*(1.21-i*width*.2),1.07,.18],[s*(1.21-i*width*.2),.974,.19],.009,iron,11);
    }
  }else if(code%3!==1){
    b.box(0,.945,.186,1.97,.075,.104,0xd1d2bb,11);
    const rows=5+(code%6);
    for(let i=0;i<rows;i++)b.box(.003,.883-i*.054,.179,1.932,.015,.072,0xb4b19b,11,0,[.38,0,.012*i]);
    for(const s of [-1,1])b.cyl(s*.76,.746,.186,.003,1.13,walnut);
  }
  b.pop();
}
function plant(b){
  b.use('cap',0,.27,0,.33,.52,.33,0x9b5f40,4,0,[Math.PI,0,0]).cyl(0,.515,0,.344,.088,0xa96948,4)
    .cyl(0,.562,0,.282,.01,0x38281a);
  for(let i=0;i<13;i++){
    const a=i*2.39,len=.27+.16*Math.cos(i*.44),h=.81+.07*i;
    b.push(0,0,0,a).rod([0,.53,0],[len,h,0],.011,0x454a25);
    b.ball(len,h,0,.236,.037,.115,i%2?0x60724b:0x36553a,6,0,[0,0,i*.14-.28]);b.pop();
  }
}
function rack(b,variant){
  b.box(0,1,0,1.03,2,.87,0x757976,30);
  for(const x of [-.492,.492])b.box(x,1.034,.463,.023,1.91,.025,0x938c7c,11);
  for(let j=0;j<3;j++){
    const x=-.37+.029*j;
    b.rod([x,1.91,.29],[x,2.266,.27],.009,black).rod([x,2.266,.27],[x-.195,2.427,.113],.009,black)
      .rod([x-.195,2.427,.113],[x-.326,2.473,-.409],.009,black);
  }
  for(let i=0;i<5;i++){
    const y=i*.38+.25;
    b.box(0,y,.445,.937,.337,.03,variant%2?0xa2a28f:0x747d79,11);
    for(let q=0;q<10;q++)b.box(-.405+q*.021,y-.127,.465,.012,.039,.007,0x161d1d);
    for(const side of [-1,1])for(const top of [-1,1])b.box(side*.435,y+.123*top,.469,.013,.013,.012,0x35342a,11);
    if(i===2&&variant%2){
      b.box(0,y,.47,.812,.272,.013,0x54564f,15);
      continue;
    }
    b.box(-.159,y,.469,.44,.238,.039,i===4?0xffdda4:0x544e40,i===4?13:15,i===4?-.42:0);
    for(let j=1;j<5;j++)b.cyl(.09+j*.074,y-.07,.49,.031,.06,0x282f2f,11,0,[Math.PI/2,0,0]);
    for(let j=1;j<5;j++)b.ball(.09+j*.074,y+.058,.49,.017,.017,.015,j<3?0xb25632:0x659474,0,j===3?-.8:-.11);
  }
}
export function furniture(prop,mat,year=1984){
  const {x,z,w,d,id,kind}=prop,rng=randFrom(1349+id),b=new Batch();
  b.push(x,0,z);
  const clinic=year===1963,hub=year===1971;
  const variant=id+Math.floor(x*2+z*5+80);
  const facing=(z+3.2)%6.4-3.2>0?Math.PI:0;
  if(kind==='plant'){
    if(clinic){
      if(!b.asset('rolling',0,0,0,w*.89,1.12,d*.976,-.092))plant(b);
    }else if(hub){
      if(!b.asset('chest',0,0,0,w*.913,.436,d*.918))b.box(0,.22,0,w*.93,.44,d*.93,wood,1);
      b.asset('reel',.005,.439,-.086,.355,.227,.131,.066);
      stack(b,-.093,.441,.135,2);
    }else if(!b.asset('plant',0,0,0,w*1.02,1.116,d*1.04,variant*.3))plant(b);
  }
  if(kind==='rack'){b.push(0,0,0,facing);rack(b,variant);b.pop()}
  if(kind==='desk'||kind==='table'){
    b.push(0,0,0,facing);
    legs(b,w*.43,.74,d*.39,walnut);
    b.box(0,.806,0,w,.074,d,0xa87c52,1);
    if(kind==='desk'){
      for(const sign of [-1,1])b.box(sign*(w*.25+.153),.692,0,w*.5-.39,.151,d-.059,wood,1);
      b.box(0,.682,-d*.39,.74,.197,.05,walnut,1);
    }else b.box(0,.7,0,w-.08,.14,d-.08,wood,1);
    if(kind==='desk'){
      if(variant%3===0){
        b.asset('reel',-.272,.845,-.073,.29,.213,.084,.13);
        b.asset('clock',-.467,.845,-.082,.123,.169,.066,Math.PI+.281);
      }else radio(b,-.184,.844,-.088,.82);
      b.box(.161,.847,.114,.228,.004,.309,0xe3d5bc,14,0,[0,.191,0])
        .box(.144,.851,.156,.23,.003,.308,0xd9c8ab,12,0,[0,-.079,0]);
      b.rod([.228,.855,.25],[.189,.859,.059],.006,black);
      if(id%2)lamp(b,w*.277,.844,-.113);else stack(b,.417,.844,-.128,3);
    }else{
      b.box(0,.847,0,.59,.012,d+.008,linen,6);
      for(let i=-1;i<=1;i+=2){
        b.cyl(i*.472,.857,0,.212,.035,linen,4);
        b.cyl(i*.472,.878,0,.173,.007,0xc4b79d);
      }
      b.use('cap',0,1.02,0,.138,.357,.138,0x648580,11).cyl(0,1.22,0,.073,.105,0x49706e);
      for(let i=0;i<6;i++)b.rod([0,1.24,0],[rng()*.4-.2,1.61+.18*rng(),rng()*.3-.15],.005,0x617044);
    }
    b.pop();
  }
  if(kind==='chair'){
    const key=clinic?'rolling':hub?'seat':id%2?'chair':'lounge';
    const narrow=key==='seat';
    if(b.asset(key,0,0,0,narrow?.491:w*.886,narrow?.956:1.075,narrow?.544:d*.948,facing-.088))return b.pop().mesh(mat);
  }
  if(kind==='sofa'){
    if(clinic){
      b.asset('rolling',0,0,-.46,.811,1.075,1.065,Math.PI/2);
      b.asset('seat',.008,0,.629,.46,.924,.547,Math.PI/2-.165);
    }else{
      for(const side of [-1,1]){
        b.asset(hub?'seat':'lounge',0,0,side*.529,hub?.593:.901,1.067,hub?.627:.944,Math.PI/2+side*.062);
      }
    }
    if(b.pos.length)return b.pop().mesh(mat);
  }
  if(kind==='chair'||kind==='sofa'){
    if(kind==='sofa')b.push(0,0,0,Math.PI/2);
    const width=kind==='sofa'?2:.81;
    legs(b,width*.41,.23,.32);
    b.round(0,.317,0,width,.245,.85,0x4a3e33,6).round(0,.715,-.32,width,.762,.229,0x76634e,6,0,[-.095,0,0]);
    for(let i=0;i<Math.round(width*1.3);i++){
      const n=Math.round(width*1.3);
      b.round(((i+.5)/n-.5)*(width-.19),.47,.055,(width-.206)/n,.217,.659,0x978268,6);
    }
    for(const a of [-1,1])b.round(a*(width*.5-.082),.61,.025,.166,.38,.88,0x665342,6);
    for(let j=0;j<5;j++)b.ball((j-2)*width*.136,.816,-.205,.019,.019,.018,0x423931);
    if(kind==='sofa')b.pop();
  }
  if(kind==='bed'){
    b.push(0,0,0,facing);
    if(!b.asset('bed',0,0,0,w,1.208,d))legs(b,w*.461,.49,d*.445);
    // The original scan is an open spring frame. Add rounded end rails and a box spring.
    for(const sign of [-1,1]){
      const z=sign*d*.478,height=sign<0?1.115:.673,shade=clinic?0xa5aca4:0x6e6354;
      b.rod([-w*.454,height,z],[w*.454,height,z],.019,shade,11);
      for(const side of [-1,1]){
        b.rod([side*w*.449,.079,z],[side*w*.449,height,z],.022,shade,11);
        b.ball(side*w*.449,height,z,.026,.026,.026,shade,11);
        b.cyl(side*w*.449,.057,z,.043,.031,0x363330,11,0,[0,0,Math.PI/2]);
      }
      for(let j=-4;j<=4;j++)b.rod([j*w*.089,.422,z],[j*w*.089,height,z],.009,shade,11);
      b.rod([sign*w*.455,.386,-d*.481],[sign*w*.455,.386,d*.481],.025,shade,11);
    }
    b.round(0,.402,0,w*.913,.068,d*.911,0x756857,6)
      .round(0,.516,0,w*.913,.205,d*.911,0xc6bfaa,6);
    for(const s of [-1,1])b.use('smooth',s*w*.223,.667,-d*.307,w*.213,.099,.252,0xcabcaa,6,0,[.16,-.112*s,.035*s]);
    const cloth=clinic?0x9bada7:variant%2?0x766056:0x69706a;
    b.fabric(28,30,(u,v)=>{
      const xx=(u-.5)*2,over=Math.max(0,Math.abs(xx)-.795),edge=over/.205;
      const x=(Math.max(-.795,Math.min(.795,xx))+.038*Math.tanh(over*21)*Math.sign(xx))*w*.571;
      const roll=.023*Math.sin(16*u+v*6)*Math.sin(v*8)+.013*Math.sin(28*v-11*u)+.008*Math.cos(51*u+38*v);
      return [x,.684+roll-edge*(.32+.023*Math.sin(13*v)),d*(.436-v*.657)+.031*Math.cos(9*u)];
    },cloth,6);
    b.fabric(18,4,(u,v)=>[(u-.5)*w*.91,.731+.014*Math.sin(21*u+3*v),-.323+v*.141+.042*Math.cos(12*u)],0xcabdad,6);
    b.pop();
  }
  if(kind==='chest'){
    b.push(0,0,0,facing);
    if(b.asset('dresser',0,0,0,w,.96,d)){
      b.asset('clock',-.301,.961,0,.17,.206,.089,Math.PI+.078);
      stack(b,.21,.966,-.063,variant%3+1);
      if(variant%2)b.asset('lantern',.324,.966,.18,.077,.086,.247,1.51);
      return b.pop().pop().mesh(mat);
    }
    b.pop();
  }
  if(kind==='closet'){
    b.box(0,1.24,-d*.46,w,2.48,.063,walnut,1).box(0,2.48,0,w+.064,.083,d+.079,wood,1)
      .box(0,.074,0,w,.145,d,walnut,1).box(0,1.959,0,w,.043,d-.05,wood,1);
    for(const side of [-1,1])b.box(side*(w/2-.032),1.23,0,.065,2.45,d,wood,1);
    b.rod([-.55,1.82,.008],[.55,1.82,.008],.016,0x675e50,11);
    for(let i=0;i<4;i++){
      const x=(i<2?-.479:.423)+.047*(i%2);
      b.rod([x,1.836,0],[x,1.731,0],.004,brass,11)
        .rod([x,1.731,0],[x,1.63,.198],.01,wood,1).rod([x,1.731,0],[x,1.63,-.198],.01,wood,1)
        .rod([x,1.63,-.198],[x,1.63,.198],.006,wood,1);
    }
    // Rolled coat against one side wall; keep the central eye-height peeking path free.
    b.fabric(14,19,(u,v)=>[-.451+.026*Math.cos(u*31-v*3)+.018*Math.cos(v*18),
      .384+1.293*v+.031*Math.sin(6.28*u),(.505-v*.09)*(u-.5)],clinic?0x7c978d:0x615548,6);
    for(let j=0;j<6;j++){
      const y=.721+j*.126;
      b.rod([-.435,y,.128],[-.417,y,.131],.011,0x605640,11);
    }
    for(let k=0;k<7;k++){
      const y=.908+.064*k;
      b.rod([.546,y,-.3],[.546,y+.054,-.3],.0017,0x2d2419,1);
    }
    stack(b,.233,1.982,.05,3);
  }
  if(kind==='chest'){
    b.push(0,0,0,facing);
    b.box(0,.46,0,w,.92,d,walnut,1).box(0,.932,0,w+.064,.056,d+.079,wood,1);
    for(let i=0;i<3;i++){
      b.box(0,.2+i*.273,d/2,w-.08,.247,.084,wood,1);
      for(const a of [-1,1])b.ball(a*.33,.2+i*.273,d/2+.069,.039,.039,.039,brass,11);
    }
    lamp(b,-.145,.964,0,false);stack(b,.29,.964,0);b.pop();
  }
  if(kind==='shelf'){
    if(d>w)b.push(0,0,0,Math.PI/2);
    const W=Math.max(w,d);
    b.box(0,1.11,-.201,W,2.22,.085,walnut,1);
    for(let i of [-1,1])b.box(i*(W*.5-.044),1.12,0,.077,2.24,.5,wood,1);
    for(let j=0;j<6;j++){
      b.box(0,.114+j*.416,0,W,.056,.52,wood,1);
      if(j===5)continue;
      if(clinic&&j%3===1){
        for(let k=0;k<6;k++){
          const x=-W*.409+.173*k,y=.141+j*.416,h=.149+.127*rng();
          b.cyl(x,y+h*.5,.014,.058,h,k%2?0x88694a:0x505c56,11)
            .cyl(x,y+h,.014,.031,.045,0xc3b798,11)
            .cyl(x,y+h*.48,.014,.059,.085,0xc9bea5,4)
            .box(x,y+h*.47,.074,.061,.043,.005,0xc2b99e,12);
        }
        stack(b,W*.27,.143+j*.416,-.042,3);continue;
      }
      for(let x=-W/2+.117;x<W/2-.108;){
        const thick=.029+rng()*.062,h=.198+rng()*.146,depth=.174+.114*rng();
        const cover=books[Math.floor(rng()*7)],y=.145+j*.416;
        b.push(x,y,.059+rng()*.023,(rng()-.5)*.106,0,(rng()-.5)*.079)
          .box(0,h*.5,0,thick,h,depth,cover,6)
          .box(0,h-.005,-.003,thick-.011,.009,depth-.014,0xbba885,4)
          .box(0,.034,depth*.5+.002,thick*.8,.004,.005,0xb19e72,11)
          .box(0,h-.031,depth*.5+.002,thick*.8,.004,.005,0xb19e72,11);
        if(rng()>.44)b.box(0,h*.6,depth*.5+.003,thick*.66,.064,.005,0xc7b792,12);
        b.pop();
        x+=thick+.017+rng()*.027;
      }
    }
    if(d>w)b.pop();
  }
  if(kind==='crates'){
    if(b.asset('chest',0,0,-.358,w*.929,.51,d*.457,.014)){
      b.asset('chest',-.01,0,.353,w*.92,.51,d*.433,-.039);
      b.asset('chest',-.136,.512,-.127,w*.664,.42,d*.379,-.163);
      return b.pop().mesh(mat);
    }
    for(let i=0;i<6;i++){
      const row=i%4,x=row%2?.37:-.37,z=row>=2?.37:-.37,y=i>3?.887:.302;
      b.push(x,y,z,(rng()-.5)*.088).box(0,0,0,.703,.56,.677,0xc09569,1);
      for(const sign of [-1,1])b.box(sign*.248,0,0,.064,.579,.696,0x856344,1);
      b.box(0,0,.34,.21,.161,.008,linen,12);b.pop();
    }
  }
  if(kind==='sink'){
    for(const side of [-1,1])b.box(side*(w*.5-.028),.411,0,.056,.822,d,0x667265,1);
    b.box(0,.074,0,w,.148,d,0x758678,1).box(0,.41,-d*.467,w,.82,.054,0x4c5e55,1);
    b.cyl(.083,.57,-.09,.042,.35,0x918e79,11).rod([.083,.393,-.09],[.083,.393,-.365],.042,0x918e79,11);
    b.use('cap',-.4,.305,.065,.135,.308,.135,0x6d817f,11).cyl(-.4,.463,.065,.143,.02,0xaca994,11)
      .cyl(-.4,.477,.065,.13,.006,0x1a2426);
    // A real recessed enamel basin, not a painted rectangle. The rim and drain catch
    // specular highlights; the activatable valve stays at its original interaction point.
    for(const sign of [-1,1]){
      b.box(sign*(w/4+.175),.854,0,w*.5-.31,.068,d+.03,0xcfc8b5,11)
        .box(0,.854,sign*(d*.25+.115),.666,.068,d*.5-.196,0xcfc8b5,11);
      b.box(sign*.33,.832,0,.019,.142,.45,0x858983,11)
        .box(0,.832,sign*.221,.661,.142,.018,0x777974,11)
        .box(sign*.343,.889,0,.036,.013,.486,0xbfc2b8,11)
        .box(0,.889,sign*.233,.68,.013,.022,0xbfc2b8,11);
    }
    b.box(0,.76,0,.68,.032,.46,0x656f69,11)
      .cyl(.018,.778,-.009,.067,.008,0x292e2b,11)
      .cyl(.018,.783,-.009,.047,.009,0x858478,11);
    for(let k=0;k<7;k++)b.cyl(.018+.032*Math.sin(k*.898),.789,-.009+.032*Math.cos(k*.898),.005,.003,0x252e2e);
    b.cyl(0,.904,-.291,.049,.031,brass,11).cyl(0,1.016,-.291,.019,.268,0xa79c87,11);
    for(let j=0;j<12;j++){
      const point=k=>[0,1.128+.096*Math.sin(k*.262),-.146-.145*Math.cos(k*.262)];
      b.rod(point(j),point(j+1),.019,0xb4b4a3,11);
    }
    b.cyl(0,1.108,0,.026,.063,0x969c92,11)
      .cyl(0,1.078,0,.027,.012,0x514839,11);
    // Stained grout, occasional mismatched tile and a rag on a short rail.
    b.box(0,1.32,-d*.49,w,.87,.042,0x504a40,1);
    for(let row=0;row<5;row++)for(let col=0;col<9;col++){
      const tile=clinic?0x8aab9b:hub?0x7b8687:0xb4ac89;
      b.box((col-4)*w/9,.978+row*.172,-d*.49+.023,w/9-.004,.167,.014,
        (row*9+col+id)%17===2?0x858877:tile,11);
    }
    b.rod([-.68,1.617,-.34],[-.14,1.617,-.34],.011,brass,11);
    for(const x of [-.68,-.14])b.rod([x,1.617,-.34],[x,1.617,-.418],.017,iron,11);
    b.fabric(19,21,(u,v)=>[-.581+.323*u,.981+v*.648+.014*Math.cos(12*u),
      -.292+.02*Math.sin(29*u+v)+.03*(1-v)],clinic?0x9dbaa7:0x9c8664,6);
    b.round(.536,.921,.152,.21,.064,.132,0x718071,11)
      .round(.54,.961,.151,.161,.041,.093,0xc5b196,4);
    for(let j=0;j<4;j++){
      const x=.473+j*.079,h=.142+.134*rng();
      b.cyl(x,.889+h*.5,-.193,.036,h,j%2?0x68462b:0x7c9590,11)
        .cyl(x,.889+h,-.193,.025,.031,0xbdbaab,11)
        .cyl(x,.859+h*.5,-.193,.037,.064,0xbfb398,4);
    }
    for(let j=0;j<5;j++)b.cyl(.151,.929+j*.012,-.259,.034,.004,0x68503b,11);
    b.cyl(.151,.938,-.259,.035,.1,brass,11).rod([0,.924,-.266],[.151,.924,-.259],.023,brass,11);
  }
  if(kind==='fridge'){
    b.round(0,1,0,w,2,d,0xc7c6af,11);
    b.box(0,1.4,0,w+.012,.035,d+.016,iron).box(-.29,1.102,-d*.51,.046,.467,.038,iron);
    b.box(0,1.742,-d*.51,.31,.203,.02,0xfff9ec,12);
  }
  if(kind==='bench'){
    legs(b,.673,.42,.22);b.box(0,.46,0,w,.075,d,wood,1).box(0,.72,.253,w,.27,.072,wood,1);stack(b,.46,.501,0,3);
  }
  b.pop();return b.mesh(mat);
}
