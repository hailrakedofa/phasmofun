import * as T from 'three';
import {Batch} from './surface.js';
import {halo} from './world.js';
import {randFrom} from '../game/rules.js';
const P=Math.PI,H=P/2,black=0x222c31,iron=0x6d7979,steel=0xb1b4af,
      red=0x922b1e,tape=0xeaad46,amber=0xf6c587,wood=0x795539;
function body(b,a,root,tex){
  const ivory=0xd5d5be,blue=0x2f4b51;
  // Runner channels, steel nonslip loading plate and retractable rear shutter.
  b.box(0,-.063,7.746,2.861,.128,.594,iron,11)
    .box(0,.009,7.548,2.809,.019,.161,black,11)
    .box(0,2.348,8.041,3.115,.364,.18,ivory,11)
    .box(0,2.209,8.13,2.603,.097,.266,black,11)
    .box(0,2.346,7.945,1.044,.21,.021,blue,11);
  for(let i=0;i<7;i++)b.box(0,.013,7.653+i*.058,2.634,.024,.026,steel,11);
  a.put('stripe',0,.024,7.54,2.797,.145,0,-H,.62);
  a.put('reg',0,2.351,7.928,.594,.181,P,0,.59);
  for(const s of [-1,1]){
    b.box(s*1.433,1.157,7.998,.256,2.334,.148,steel,11)
     .box(s*1.434,1.047,7.917,.208,1.969,.035,blue,11)
     .box(s*1.312,1.054,7.915,.036,1.959,.032,tape,11,.11)
     .box(s*1.435,.464,7.892,.178,.443,.045,black,11)
     .box(s*1.435,.38,7.863,.142,.208,.044,red,0,.65)
     .box(s*1.435,.591,7.863,.142,.127,.044,0xdb7233,0,.34)
     .box(s*.942,2.33,7.937,.475,.111,.084,black,11)
     .box(s*.942,2.331,7.891,.391,.071,.036,0xc2e7f8,0,1.25);
    for(let i=0;i<3;i++)b.box(s*1.438,.315+i*.069,7.838,.144,.009,.011,0x58342a);
    b.rod([s*1.424,1.037,7.86],[s*1.424,1.521,7.86],.026,steel,11);
    for(const y of [1.047,1.517])b.box(s*1.424,y,7.896,.066,.072,.124,black,11);
    root.add(halo(tex,s*1.434,.412,7.799,0xee4728,.581,.288),halo(tex,s*.94,2.338,7.827,0xadd4ef,1.039,.233));
    // Double-skin body with riveted straps and actual wheels, not a door in a wall.
    b.box(s*1.529,1.181,11.296,.041,2.335,6.571,ivory,11)
     .box(s*1.551,1.462,11.296,.028,.602,6.419,blue,11)
     .box(s*1.558,1.108,11.296,.036,.049,6.389,tape,11)
     .box(s*1.553,.222,11.296,.035,.346,6.53,black,11)
     .box(s*1.552,2.391,11.296,.044,.117,6.585,steel,11);
    for(const z of [8.165,8.52,11.35,13.467,14.412]){
      b.box(s*1.575,1.25,z,.037,2.267,.061,iron,11);
      for(let j=0;j<8;j++)b.box(s*1.6,.264+j*.276,z,.016,.018,.018,steel,11);
    }
    a.put('mark',s*1.571,1.464,9.939,2.071,.54,s*H,0,.53);
    a.put('stripe',s*1.583,.312,12.659,2.179,.127,s*H,0,.41);
    for(const z of [9.816,16.038]){
      const x=z<12?1.546:1.212;
      b.use('fine',s*x,.412,z,.457,.206,.457,black,15,0,[0,0,H])
       .use('fine',s*(x+.096),.412,z,.312,.065,.312,iron,11,0,[0,0,H])
       .cyl(s*(x+.135),.412,z,.183,.064,black,11,0,[0,0,H])
       .cyl(s*(x+.163),.412,z,.123,.048,steel,11,0,[0,0,H]);
      for(let k=0;k<8;k++)b.box(s*(x+.165),.412+.21*Math.sin(k*P*.25),z+.21*Math.cos(k*P*.25),.016,.052,.047,black,11);
      for(let j=-5;j<=5;j++)b.box(s*(x+.033),.412+.489*Math.cos(j*.278),z+.489*Math.sin(j*.278),.191,.044,.165,iron,11,0,[j*.278,0,0]);
    }
    b.box(s*1.088,1.667,15.63,.128,.858,1.39,black,11)
     .box(s*1.151,1.696,15.678,.034,.731,1.238,0x283a43,15)
     .box(s*1.212,1.231,15.174,.052,.061,.214,iron,11)
     .box(s*1.625,1.622,16.186,.092,.449,.249,black,11)
     .rod([s*1.201,1.479,16.006],[s*1.623,1.432,16.152],.021,steel,11);
  }
  b.box(0,.751,15.698,2.372,1.141,2.01,ivory,11)
   .box(0,2.124,15.648,2.387,.159,1.738,ivory,11)
   .box(0,1.712,16.45,2.274,.894,.104,0x1f3439,15,0,[-.261,0,0])
   .box(0,.54,16.958,2.375,.801,.798,blue,11)
   .box(0,.239,17.359,2.491,.226,.167,black,11)
   .cyl(-.74,2.919,14.278,.017,1.46,iron,11);
  for(let i=0;i<4;i++)b.box(-.74,2.597+i*.22,14.278,.74-i*.108,.024,.026,steel,11);
}
function facade(l,b,a,root,tex,profile){
  const cabin=profile===1,snow=profile===2,hotel=profile===3;
  const timber=cabin?wood:snow?iron:0x768c85;
  const {x:X,z:Z}=l.arrival.threshold;
  const front=l.rooms.filter(r=>Math.abs(r.z+3.2-Z)<.01);
  const left=Math.min(...front.map(r=>r.x-X))-3.2,right=Math.max(...front.map(r=>r.x-X))+3.2;
  const W=right-left,m=(right+left)/2,top=hotel?6.475:3.36;
  const wall=(x,w,h=top,y=h*.5)=>{
    // Nothing crosses the door opening (1.94 x 2.38).
    b.box(x,y,.152,w,h,.076,cabin?0xa47f59:snow?0xa7aca2:0xb0b3a1,cabin?1:snow?19:21);
    if(cabin){
      for(let j=0;j<Math.floor(h/.185);j++)b.box(x,y-h*.5+.094+j*.185,.204,w,.179,.044,0x886344,1,0,[-.071,0,0]);
    }else if(h===top){
      b.box(x,.435,.203,w,.805,.044,snow?0x677066:0x4a6b63,snow?11:23)
       .box(x,.863,.226,w,.075,.061,0x818576,11);
    }
  };
  wall((left-1.075)/2,-left-1.075);wall((right+1.075)/2,right-1.075);
  wall(0,2.15,top-2.513,(2.513+top)*.5);
  for(const i of [-1,1]){
    b.box(i*1.024,1.179,.19,.154,2.38,.134,timber,cabin?1:11)
     .box(i*1.132,1.183,.231,.049,2.402,.115,0x947c5d,11)
     .box(i*1.76,1.301,1.29,.152,2.611,.153,timber,cabin?1:11)
     .box(i*1.76,.174,1.29,.225,.343,.228,iron,11)
     .rod([i*1.76,2.155,1.29],[i*1.346,2.604,1.29],.046,timber,cabin?1:11);
    b.box(i*1.76,2.557,.798,.192,.144,1.516,timber,cabin?1:11);
    for(const x of [i<0?left+.12:right-.12,i*2.867]){
      b.cyl(x,top*.5,.307,.062,top,iron,11);
      for(let j=0;j<3;j++)b.cyl(x,.39+j*1.183,.307,.077,.05,steel,11);
    }
  }
  b.box(0,2.434,.201,2.351,.175,.178,timber,cabin?1:11)
    .box(0,2.811,.806,4.104,.177,1.803,0x4d5452,11,0,[.114,0,0])
    .box(0,2.635,1.663,4.081,.262,.129,0x50463a,cabin?1:11)
    .box(0,2.637,.813,.468,.098,.218,black,11)
    .box(0,2.575,.813,.382,.046,.164,0xffbe69,0,1.19)
    .box(0,.014,.195,1.944,.025,.311,iron,11)
    .box(0,.011,.727,1.497,.024,.661,0x9a7b54,8)
    .box(-1.389,1.595,.233,.338,.477,.114,0x564939,11)
    .box(-1.391,1.595,.297,.311,.447,.025,0x998467,11)
    .box(-1.391,1.635,.317,.265,.338,.018,0xcdc3a8,12,0,[0,0,.047])
    .box(1.389,1.384,.269,.165,.332,.121,0x363d40,11)
    .box(1.389,1.392,.339,.113,.281,.042,steel,11)
    .cyl(1.389,1.366,.368,.027,.033,iron,11,0,[H,0,0])
    .box(1.389,1.454,.365,.065,.014,.01,0xcdaf83,0,.45)
    .box(0,.009,1.243,3.319,.015,.059,0x978365,11)
    .box(m,top+.035,-2.17,W+.64,.204,5.462,0x42494b,11)
    .box(m,top-.125,.518,W+.58,.197,.155,timber,cabin?1:11);
  a.put('point',0,2.643,1.731,1.576,.236,0,0,.837);
  root.add(halo(tex,0,2.505,.845,0xffb571,1.343,.394));
  for(const i of [-1,1]){
    b.box(i*1.76,.251,1.29,.189,.058,.176,0x76604b,11)
      .box(i*1.76,2.353,1.29,.199,.057,.195,iron,11)
      .box(i*1.754,2.489,1.376,.126,.196,.023,0x785c3a,11);
    for(const y of [.186,2.421,2.539])b.cyl(i*1.756,y,1.397,.012,.022,steel,11,0,[H,0,0]);
  }
  for(const r of front){
    const x=r.x-X;
    if(cabin){
      const h=1.71;
      for(let j=0;j<10;j++)b.box(x,3.421+j*.163,.13,6.44-j*.612,.184,.192,0x735035,1);
      for(const i of [-1,1])b.box(x+i*1.631,top+h*.5,-2.947,3.938,.17,6.984,0x44494a,11,0,[0,0,-i*.475]);
    }
    const window=(cx,cy,w)=>{
      b.push(cx,cy,.253);
      b.box(0,0,0,w+.195,1.691,.133,black,11)
        .box(0,0,.075,w,1.493,.049,0x2c4145,15,.07)
        .box(0,-.849,.091,w+.364,.083,.319,steel,11);
      for(const i of [-1,1]){
        b.box(i*w*.5,0,.119,.103,1.661,.097,timber,cabin?1:11)
         .box(0,i*.766,.116,w+.033,.108,.097,timber,cabin?1:11);
        if(cabin)b.box(i*(w*.5+.27),0,.084,.388,1.562,.091,0x4d493e,28);
      }
      b.box(0,.19,.138,w,.043,.064,timber,11).box(0,0,.132,.057,1.47,.069,timber,11);
      if(snow||hotel)for(let j=-3;j<=3;j++)b.box(j*w*.125,0,.187,.018,1.55,.024,iron,11);
      if(snow)b.box(0,-.796,.132,w+.261,.067,.224,0xc4cdd2,0);
      b.pop();
    };
    if(r.id!==l.entry.id)window(x,1.754,cabin?1.737:2.195);
    if(hotel){window(x-1.447,4.833,1.357);window(x+1.447,4.833,1.357)}
  }
  if(snow){
    // Lattice radio tower, insulators and an aviation lamp.
    b.box(m,top+.206,.191,W+.44,.11,.644,0xb9c2c4);
    const x=4.2;
    for(const s of [-1,1])b.rod([x+s*1.312,top,-1.12],[x+s*.117,11.03,-1.12],.058,iron,11);
    for(let i=0;i<10;i++){
      const at=(n,v)=>[x+v*(1.312-n*.1195),top+n*.767,-1.12];
      b.rod(at(i,-1),at(i+1,1),.018,iron,11).rod(at(i,1),at(i+1,-1),.018,iron,11);
      if(i%2===0)b.rod(at(i,1),at(i,-1),.028,steel,11);
    }
    b.cyl(x,11.565,-1.119,.038,1.13,iron,11).cyl(x,12.161,-1.119,.103,.179,red,0,1.31);
    root.add(halo(tex,x,12.16,-.931,0xe34725,1.56,.62));
  }else if(cabin)b.box(-2.713,4.43,-1.288,.666,1.713,.571,0x8d6e58,19)
    .box(-2.713,5.332,-1.288,.742,.167,.694,0x797572,11);
  else b.box(m,3.296,.283,W,.222,.349,0x8d8877,11);
}

function sidewalk(b,root,tex,profile,rng){
  const snow=profile===2,lodge=profile===1;
  b.box(0,-.24,9.52,49,.241,25,0x53605a,29)
   .box(0,-.167,13.76,48,.204,12,0x575e64,29)
   .box(0,-.065,5.78,7.04,.114,11.556,snow?0x8d9a9f:0x727875,29)
   .box(0,-.087,11.653,3.18,.138,7.655,0x575d5d,29);
  for(let j=0;j<7;j++){
    const z=.597+j*1.046;
    for(const s of [-1,1]){
      b.box(s*.72,-.022,z,1.425,.044,1.034,snow?0xd7dbd5:0x9aa09d,29)
       .box(s*1.536,-.014,z,.193,.052,1.029,0x798282,11);
      if(j%2===0)b.box(s*1.539,.014,z,.078,.012,.246,0xc9b98e,11,.22);
    }
  }
  b.box(0,-.017,7.382,3.035,.034,.185,iron,11);
  for(let j=-12;j<=12;j++)b.box(j*.096,.005,7.387,.041,.012,.119,black,15);
  for(const s of [-1,1]){
    const x=s*3.538;
    b.box(x,.076,5.769,.223,.217,11.544,0x777b73,29);
    for(const y of [.302,.91])b.box(x,y,5.79,.081,.073,11.531,lodge?wood:iron,lodge?1:11);
    for(let k=0;k<=10;k++){
      const z=.14+1.135*k;
      b.box(x,.575,z,.144,1.166,.147,lodge?wood:iron,lodge?1:11)
       .box(x,1.165,z,.182,.083,.184,snow?0xcbd8df:iron,11);
      if(k%3===1){
        b.box(x,1.276,z,.108,.199,.111,0xffce94,0,.959)
         .box(x,1.373,z,.174,.059,.174,black,11);
        for(const dx of [-1,1])for(const dz of [-1,1])
          b.box(x+dx*.061,1.27,z+dz*.061,.009,.19,.009,black);
        root.add(halo(tex,x-s*.09,1.285,z,0xffbb70,.983,.32));
      }
    }
    for(let i=0;i<49;i++){
      const h=lodge?.765+rng()*.334:.682;
      b.box(x,.211+h*.5,.17+i*.234,lodge?.042:.029,h,lodge?.136:.026,lodge?0x66503e:iron,lodge?1:11,0,[lodge?(rng()-.5)*.088:0,0,0]);
    }
    for(let i=0;i<2;i++){
      b.box(s*(1.714+i*1.61),.491,11.56,.094,1.055,.096,iron,11)
       .box(s*2.529,.63+i*.176,11.561,1.883,.155,.081,i?0xab522d:0xddd9cc,11);
    }
    for(let j=0;j<15;j++)b.box(s*(4.251+j*1.65),-.055,12.87,.816,.014,.13,0xa6aeaa,11);
    for(let j=0;j<5;j++){
      const z=1.413+j*2.567;
      const offset=4.16+rng()*2.43;
      b.ball(s*offset,-.21,z,.48+rng()*1.216,.24+rng()*.294,.926+rng(),snow?0xd3dde0:0x53634e,snow?0:19);
      if(snow)b.ball(s*3.693,-.172,z,.419,.551,.778+rng(),0xdfe1e1);
    }
  }
  // Telephone wires with real sag, offset insulators and a sodium lamp.
  for(const x of [-5.92,7.76]){
    b.cyl(x,3.157,5.443,.107,6.57,lodge?wood:iron,lodge?1:11)
      .box(x,5.997,5.445,.166,.125,1.336,iron,11);
    for(let j=-1;j<=1;j++)b.cyl(x,6.156,5.447+j*.523,.054,.236,steel,11);
    for(let j=0;j<3;j++)b.cyl(x,.427+j*.204,5.443,.12,.094,j%2?black:tape,11);
  }
  for(let j=-1;j<=1;j++){
    const p=t=>[-5.92+13.68*t,6.221-4*t*(1-t)*(.726+j*.096),5.445+j*.524];
    for(let i=0;i<16;i++)b.rod(p(i/16),p((i+1)/16),.012,black);
  }
  b.rod([-5.92,4.03,5.445],[-4.455,4.79,5.445],.043,steel,11)
    .rod([-5.92,4.774,5.445],[-4.437,4.774,5.445],.021,iron,11)
    .use('cap',-4.451,4.63,5.445,.282,.211,.286,iron,11)
    .ball(-4.451,4.545,5.445,.196,.079,.191,amber,0,1.17);
  root.add(halo(tex,-4.45,4.503,5.45,0xffa24c,4.8,.162),halo(tex,-4.45,4.506,5.45,0xffc975,1.65,.531));
  // Street-side industrial outbuildings, occasional lit windows behind the trees.
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const x=s*(10+j*3.613),z=8.21+j*1.086,h=2.76+(j%2)*1.953;
      b.box(x,h*.5,z,3.486,h,4.432,0x6a7273,lodge?1:19)
       .box(x,h+.077,z,3.731,.178,4.725,black,11);
      for(let i=-1;i<=1;i++){
        b.box(x-s*1.759,1.556,z+i*1.326,.089,1.153,.895,black)
         .box(x-s*1.816,1.582,z+i*1.326,.038,.982,.76,i===j?0xe9a656:0x24363d,15,i===j?.246:0);
      }
    }
  }
}
function grass(root,rng,snow){
  // Each blade is two tapered, curved triangles in a single static buffer.
  const pos=[],rgb=[],idx=[];
  for(let j=0;j<1180;j++){
    const side=rng()<.5?-1:1;
    const x=(3.582+Math.pow(rng(),1.45)*4.86)*side,z=.403+rng()*6.944;
    const h=.121+rng()**3*.549;
    for(let k=0;k<4;k++){
      const px=x+rng()*.117,py=snow?.022:-.088,pz=z+rng()*.111;
      const v=pos.length/3,r=rng()*.56+.489,drift=h*(rng()-.54)*.69;
      const w=.013+rng()*.024,len=r*h;
      pos.push(px-w,py,pz,px+w,py,pz,px+drift*.36,py+len*.664,pz+.024,px+drift,py+len,pz+.046);
      const deep=snow?.032:.006;
      for(const gain of [.23,.27,.72,1.13])rgb.push(gain*(deep+.015*r),gain*(deep+.027*r),gain*(deep+.015*r));
      idx.push(v,v+1,v+2,v+2,v+1,v+3);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);
  const m=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));
  root.add(m);return m;
}


// Nearby trees use tapered rings and forked branches. Far silhouettes are kept
// behind the verge, so a player at the railing never steps through a billboard.
function thicket(b,rng,profile){
  const ice=profile===2;
  const add=(a,u,t)=>[a[0]+u[0]*t,a[1]+u[1]*t,a[2]+u[2]*t];
  function limb(a,end,r,r2,sides=5){
    const n=new T.Vector3(end[0]-a[0],end[1]-a[1],end[2]-a[2]).normalize();
    const u=new T.Vector3(.235,.833,.292).cross(n).normalize(),v=n.clone().cross(u);
    const base=b.pos.length/3;
    for(let i=0;i<sides;i++){
      const angle=P*2*i/sides,t=u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle));
      const c=.199+rng()*.126;
      for(const [pt,rad]of [[a,r],[end,r2]]){
        b.pos.push(pt[0]+rad*t.x,pt[1]+rad*t.y,pt[2]+rad*t.z);
        b.norm.push(t.x,t.y,t.z);b.tint.push(c,c*.917,c*.773);
        b.uv.push(i/sides,pt[1]*.92);b.style.push(1,0,1);
      }
      const i0=base+i*2,i1=base+(i+1)%sides*2;
      b.idx.push(i0,i1,i0+1,i1,i1+1,i0+1);
    }
  }
  // Angled offshoots catch the amber pool under the street light.
  for(const [x,z,h]of [[-6.77,2.04,7.84],[5.255,3.51,8.28],[6.72,7.53,6.76],[-7.34,7.44,8.9],[-9.44,4.28,6.45]]){
    let p=[x,-.154,z];
    for(let k=0;k<9;k++){
      const q=add(p,[rng()*.28-.136,h/9,rng()*.24-.112],1);
      limb(p,q,.131-k*.013,.117-k*.013,8);
      if(k>=2)for(let j=0;j<(k%2===1?2:1);j++){
        const angle=k*2.64+j*3.25+x;
        let o=add(p,[q[0]-p[0],q[1]-p[1],q[2]-p[2]],rng());
        const len=(1.39+rng()*.82)*(1.12-k*.085);
        for(let i=0;i<3;i++){
          const u=angle+(rng()-.5)*.364;
          const out=add(o,[Math.cos(u),.3+rng()*.75,Math.sin(u)],len*.41);
          limb(o,out,.042-i*.012,.027-i*.012);
          if(ice&&i===0)limb(add(o,[0,1,0],.036),add(out,[0,1,0],.024),.021,.012,4);
          for(const s of [-1,1]){
            const side=u+s*(.43+rng());
            const tip=add(out,[Math.cos(side),.17+rng()*.9,Math.sin(side)],len*(.157+rng()*.249));
            limb(out,tip,.011,.0035,3);
            const stub=add(tip,[Math.cos(side-.37),.46+rng(),Math.sin(side-.37)],.18+rng()*.266);
            limb(tip,stub,.004,.001,3);
          }
          o=out;
        }
      }
      p=q;
    }
    for(let i=0;i<7;i++)limb([x,.214,z],[x+Math.cos(i)*.464,-.151,z+Math.sin(i)*.428],.058,.021);
  }
  // Wet leaf litter, gathered at the edge instead of a uniform scatter.
  for(let i=0;i<182;i++){
    const s=rng()<.5?-1:1,x=s*(.321+rng()**.34*2.87),z=.5+rng()*6.77;
    const len=.031+.096*rng(),angle=rng()*P,h=Math.abs(x)<1.638?.008:-.001;
    b.box(x,h,z,len,.0017,len*.338,ice?0xb2b8b7:i%3?0x776041:0x483f32,4,0,[.06,angle,.033]);
  }
}

function weather(root,rng,profile,tex){
  const winter=profile===2,mist=profile===3;
  const c=document.createElement('canvas');c.width=2048;c.height=1024;
  const g=c.getContext('2d');g.scale(2,2);const grad=g.createLinearGradient(0,0,0,410);
  grad.addColorStop(0,mist?'#28333a':'#0b121f');
  grad.addColorStop(.58,mist?'#364149':winter?'#1c2b3c':'#172435');
  grad.addColorStop(1,mist?'#46555b':winter?'#334554':'#263543');
  g.fillStyle=grad;g.fillRect(0,0,1024,512);
  for(let i=0;i<148;i++){
    const x=rng()*1024,y=100+rng()*266,r=10+rng()*94;
    const fog=g.createRadialGradient(x,y,0,x,y,r);
    fog.addColorStop(0,i%4?'#130f1c26':'#95afb81c');fog.addColorStop(1,'#30415b00');
    g.fillStyle=fog;g.fillRect(x-r,y-r,r*2,r*2);
  }
  // Hazy silhouette band, drawn into the sky itself so there is no hard horizon.
  g.strokeStyle=mist?'#26333a67':'#101f2db8';
  for(let i=0;i<291;i++){
    const x=1024*rng(),h=13+rng()*57;
    g.beginPath();g.moveTo(x,395-h);g.lineTo(x,414);g.lineWidth=2;
    for(let j=0;j<19;j++){
      const y=397-h+h*j/19,w=(.32+rng()*.25)*j;
      g.moveTo(x-w,y+6);g.lineTo(x,y);g.lineTo(x+w,y+6);
    }g.stroke();
  }
  const skyMap=new T.CanvasTexture(c);skyMap.colorSpace=T.SRGBColorSpace;
  const sky=new T.Mesh(new T.SphereGeometry(28.5,42,18,0,P*2,0,2.067),
    new T.MeshBasicMaterial({map:skyMap,side:T.BackSide,depthWrite:false}));
  sky.renderOrder=-2;sky.position.set(0,0,7.44);root.add(sky);
  const pos=[],uv=[],colors=[],ix=[],sheet=document.createElement('canvas');
  sheet.width=1536;sheet.height=768;
  const ctx=sheet.getContext('2d');
  // Three original botanical cutouts. Older growth forks and breaks asymmetrically.
  for(let f=0;f<3;f++){
    ctx.save();ctx.translate(512*f,0);ctx.beginPath();ctx.rect(0,0,512,768);ctx.clip();
    const stroke=(x,y,x2,y2,w)=>{
      ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();
    };
    ctx.strokeStyle='#9ba8b5';ctx.lineCap='round';
    for(let j=0;j<(f===2?18:23);j++)stroke(256,769-j*31,254,736-j*31,18-j*.656);
    if(f===2){
      function branch(x,y,r,theta,h){
        const a=theta+(rng()-.5)*.372,x1=x+r*Math.sin(a),y1=y-r*Math.cos(a);
        if(x1<7||x1>505||y1<14)return;
        stroke(x,y,x1,y1,.86+h**2*.213);
        if(h>0){
          branch(x1,y1,r*(.655+rng()*.17),a-.17-rng()*.26,h-1);
          branch(x1,y1,r*(.625+rng()*.24),a+.14+rng()*.21,h-1);
          if(h%2===1)branch(x1,y1,r*.58,a,h-1);
        }
      }
      for(let j=0;j<14;j++)branch(256,587-j*25,91+rng()*55,(j%2?-.68:.68)*rng(),5);
    }else{
      for(let j=0;j<174;j++){
        const y=66+j*2.956,w=(.072+rng()*.188)*(y-29),s=j%2?-1:1;
        const end=y+w*(.28+rng()*.413);
        const tint=Math.floor(94+rng()*148);ctx.strokeStyle='rgb('+tint+','+Math.round(tint*1.034)+','+Math.round(tint*1.052)+')';
        stroke(256,y,256+s*w,end,1+rng()*2.4);
        for(let i=0;i<32;i++){
          const t=rng(),x=256+s*w*t,b=y+t*(end-y);
          stroke(x,b,x+s*(rng()*.22+.068)*w,b+(.04+rng()*.28)*w,.48+rng()*3.1);
        }
      }
    }
    ctx.restore();
  }
  for(let i=0;i<56;i++){
    const kind=(i%6===0||winter&&i%4===0)?2:i%2,h=4.36+rng()**1.63*10.74,w=h*(kind===2?.744:.696);
    let x=(i%2?1:-1)*(9.73+rng()*13.29),z=1.46+rng()*9.38;
    if(i>30){z=17.541+rng()*7;x=(rng()-.5)*38}
    const theta=Math.atan2(-x,6-z)+(rng()-.5)*1.04;
    const base=pos.length/3,dx=w*Math.cos(theta)*.5,dz=-w*Math.sin(theta)*.5;
    const gain=(mist?.014:.0063)+Math.min(.021,(Math.abs(x)+z)*.000692)*(i%3?.62:1.1);
    for(const [j,v]of [[-1,0],[1,0],[1,1],[-1,1]]){
      pos.push(x+j*dx,-.25+v*h,z+j*dz);uv.push((kind+.5+.495*j)/3,v);
      colors.push(gain*.66,gain*1.16,gain*1.43);
    }
    ix.push(base,base+1,base+2,base,base+2,base+3);
  }
  const geom=new T.BufferGeometry(),canopy=new T.CanvasTexture(sheet);
  canopy.colorSpace=T.SRGBColorSpace;
  for(const [k,b,n]of [['position',pos,3],['color',colors,3],['uv',uv,2]])geom.setAttribute(k,new T.Float32BufferAttribute(b,n));
  geom.setIndex(ix);
  root.add(new T.Mesh(geom,new T.MeshBasicMaterial({map:canopy,side:T.DoubleSide,alphaTest:.34,vertexColors:true})));
  const count=mist?168:winter?990:897;
  const seed=Array.from({length:count},()=>[rng()*16-8,rng()*6.112,rng()*10.11+1.82,rng()]);
  const rain=new T.BufferGeometry(),stride=winter||mist?3:6;
  const v=new T.BufferAttribute(new Float32Array(stride*count),3);v.setUsage(T.DynamicDrawUsage);rain.setAttribute('position',v);
  const opts={transparent:true,depthWrite:false,color:winter?0xd7ebf9:0x91a5b7,opacity:winter?.74:mist?.237:.147};
  const veil=stride===3?new T.Points(rain,new T.PointsMaterial({...opts,map:tex,size:mist?.076:.069})):
    new T.LineSegments(rain,new T.LineBasicMaterial(opts));
  veil.frustumCulled=false;root.add(veil);
  return (t,low,soft)=>{
    veil.visible=!soft;
    if(!veil.visible)return;
    const n=low?Math.floor(count*.46):count;
    for(let i=0;i<n;i++){
      const [x,h,z,q]=seed[i],phase=(h+t*(.74+q*.39)*(winter?1.59:mist?.21:8.45))%6.112;
      const px=x+(winter||mist?.616*Math.sin(t+q*573+phase):phase*.113);
      const zz=z>7.18&&Math.abs(px)<1.91?z-5.371:z;
      const y=6.12-phase;
      v.setXYZ(i*stride/3,px,y,zz);
      if(stride===6)v.setXYZ(i*2+1,px-.011,y+.064+q*.092,zz);
    }
    rain.setDrawRange(0,n*stride/3);v.needsUpdate=true;
  };
}
export function yard(l,root,mat,tex,a,profile){
  const rng=randFrom(l.map.year*113),b=new Batch();
  body(b,a,root,tex);facade(l,b,a,root,tex,profile);sidewalk(b,root,tex,profile,rng);
  thicket(b,randFrom(321+profile),profile);
  const land=b.mesh(mat);land.name='Подъезд / '+l.map.name;root.add(land);
  const verge=grass(root,rng,profile===2),updateSky=weather(root,rng,profile,tex);
  return {update(t,p,low,soft){verge.visible=!low;updateSky(t,low,soft)}};
}
