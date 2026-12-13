import * as T from 'three';
import {Batch} from './surface.js';
import {halo} from './world.js';
import {held} from './actors.js';
import {kitMesh,levelOfDetail} from './kit.js';
import {printing,monitors} from './arrival-print.js';
import {yard} from './arrival-yard.js';

const P=Math.PI,H=P/2,iron=0x798787,steel=0xb8b7a9,panel=0x596565,black=0x252e31,
      ivory=0xe2dbbe,tape=0xffb951,brown=0x976c44;
const bulb=0xc5e7eb;
function cable(b,path,r=.009,c=black){
  for(let i=1;i<path.length;i++)b.rod(path[i-1],path[i],r,c);
}
function drawers(b,w,rows,top=.70,base=.085){
  // Front faces +X on the communications side, -X on the equipment side.
  const h=(top-base)/rows;
  b.box(0,(top+base)*.5,0,w,top-base,.34,black,11);
  for(let i=0;i<rows;i++){
    const y=base+h*(i+.5);
    b.box(0,y,.18,w-.016,h-.014,.025,i%2?panel:0x4b5959,11)
      .box(0,y+.023,.196,w*.335,.065,.009,black)
      .box(0,y+.038,.205,w*.315,.027,.028,iron,11)
      .box(w*.35,y,.196,w*.157,.052,.011,steel,11)
      .box(w*.35,y,.202,w*.138,.037,.004,ivory,4)
      .box(w*.35,y,.205,w*.10,.006,.002,black);
  }
}
function caseBox(b,x,y,z,w,h,d,angle=0,col=panel){
  b.push(x,y,z,angle)
    .box(0,h*.47,0,w,h*.84,d,col,11)
    .box(0,h*.73,0,w+.016,.033,d+.013,black)
    .box(0,h*.89,0,w+.017,h*.19,d+.014,col,11)
    .box(0,h*.59,d/2,.196,.061,.038,black)
    .box(0,h*.593,d/2+.026,.111,.026,.027,iron,11);
  for(const i of [-1,1]){
    b.box(w*.397*i,h*.68,d/2+.02,.05,.105,.036,iron,11)
     .box(w*.397*i,h*.67,d/2+.041,.034,.057,.012,black);
    for(const s of [-1,1])b.box(w*.438*i,h*.517,s*d*.465,.037,h,d*.102,black);
  }
  b.pop();
}
function shell(b,a,root,tex){
  // Insulated load body. The roll-up shutter is parked in the overhead tracks.
  b.box(0,-.077,11.29,3.03,.154,6.58,0x303a3b,11)
   .box(0,2.423,11.29,3.065,.157,6.58,iron,11)
   .box(0,1.189,14.495,2.943,2.40,.15,panel,11);
  for(let j=0;j<4;j++){
    const z=8.82+j*1.596;
    a.put('rubber',0,.005,z,1.597,1.598,0,-H,j%2?.79:.83);
    b.box(0,.007,z-.794,1.632,.012,.017,black);
  }
  for(const s of [-1,1]){
    b.box(s*1.448,1.177,11.295,.157,2.387,6.59,0xa7b4ab,11)
     .box(s*1.349,.165,11.271,.054,.328,6.543,black,11)
     .box(s*1.207,2.292,11.307,.337,.137,6.45,0x55676c,11,0,[0,0,s*.51])
     .box(s*1.038,2.281,11.308,.056,.071,6.411,steel,11)
     .box(s*1.323,2.167,11.3,.079,.086,6.49,panel,11)
     .box(s*.824,.009,11.282,.057,.016,6.43,0xa1a097,11)
     .box(s*.864,.009,11.282,.018,.014,6.43,tape,11,.11);
    for(let j=0;j<6;j++){
      const z=8.124+1.21*j;
      b.box(s*1.344,1.17,z,.065,2.306,.062,panel,11)
       .box(s*.824,.018,z,.018,.006,.087,black);
    }
    b.cyl(s*.933,2.294,11.3,.021,6.44,tape,11,0,[H,0,0]);
    for(let j=0;j<11;j++)b.box(s*.933,2.297,8.261+j*.581,.07,.099,.029,black,11);
    b.box(s*1.312,1.17,8.043,.096,2.329,.087,black,11)
     .box(s*1.314,1.17,8.101,.046,2.30,.037,steel,11);
  }
  for(let j=0;j<7;j++)b.box(0,2.296,8.125+j*1.014,2.583,.106,.085,panel,11);
  for(const z of [9.07,11.2,13.33]){
    b.box(0,2.279,z,.364,.112,1.562,black,11)
     .box(0,2.218,z,.267,.047,1.464,0xc0c8be,11);
    for(const i of [-1,1]){
      b.cyl(i*.064,2.193,z,.023,1.356,bulb,0,1.54,[H,0,0])
       .box(0,2.195,z+i*.693,.273,.049,.046,iron,11);
    }
    for(let j=-2;j<=2;j++)b.box(0,2.167,z+j*.298,.274,.009,.008,iron,11);
    const light=halo(tex,0,2.126,z,0xadd8f4,.83,.111);light.scale.set(.746,.34,1);root.add(light);
  }
  // Rear bulkhead, grille, emergency kit and cable clips.
  b.push(0,0,14.402,P);
  for(const s of [-1,1]){
    b.box(s*.55,1.146,0,1.064,2.288,.038,0x788582,11)
     .box(s*.55,.644,.036,.869,.875,.035,panel,11)
     .box(s*.127,1.007,.063,.064,.291,.082,steel,11)
     .box(s*1.101,1.17,.024,.084,2.319,.095,black,11)
     .box(s*.542,1.58,.058,.92,.622,.067,black)
     .box(s*.542,1.58,.093,.868,.564,.021,0x18262a,15);
    for(let j=0;j<9;j++)b.box(s*.542,1.34+.06*j,.119,.872,.017,.044,0x667676,11,0,[.43,0,0]);
    b.box(s*.551,2.044,.048,.787,.148,.065,iron,11);
    for(let j=0;j<11;j++)b.box(s*.551+(j-5)*.058,2.044,.085,.022,.093,.014,black);
  }
  b.pop();
  a.put('mark',0,2.048,14.281,1.112,.243,P,0,.8);
  a.put('service',-.55,.71,14.341,.372,.185,P,0,.79);
}
function rack(b,a){
  // One common cabinet, two banks of five. Each card, peg and retaining block
  // stays fixed even when the corresponding tool moves out into the world.
  b.push(1.346,0,10.92,-H);
  b.box(0,1.309,0,4.092,1.337,.057,black,11)
    .box(0,1.991,.105,4.135,.228,.271,0x445156,11)
    .box(0,2.125,.169,4.161,.039,.395,steel,11);
  for(let i=0;i<6;i++){
    const x=-2+i*.8;
    b.box(x,1.303,.086,.044,1.242,.17,iron,11)
     .box(x,1.293,.196,.026,1.225,.065,steel,11);
    for(const h of [.825,1.15,1.423,1.777])b.box(x,h,.235,.013,.025,.011,black);
  }
  for(const y of [.742,1.282,1.836]){
    b.box(0,y,.179,4.086,.042,.394,0x798483,11)
     .box(0,y,.358,4.101,.101,.027,0x425153,11);
    if(y>.8)b.box(0,y-.032,.301,3.981,.016,.033,0xd5ecdc,0,1.05);
    for(let j=0;j<5;j++)b.box(.8*(j-2),y+.029,.189,.736,.021,.279,black,15);
  }
  for(let i=0;i<10;i++){
    const x=-1.6+i%5*.8,y=i<5?1.58:1.04,base=y-.261;
    const w=[.174,.178,.146,.184,.248,.275,.499,.25,.136,.158][i];
    const pad=[.09,.111,.095,.048,.142,.137,.048,.10,.073,.129][i];
    b.box(x,base+pad*.5,.205,w,pad,.187,0x364342,11)
     .box(x,base+pad,.206,w+.009,.021,.202,black,15);
    if(i===2||i===7)b.box(x,base+.112,.088,.041,.228,.104,iron,11).box(x,base+.185,.128,.137,.028,.074,black);
    for(const s of [-1,1]){
      b.box(x+s*w*.51,base+pad-.002,.213,.014,.066,.114,iron,11);
      b.box(x+s*.325,base-.034,.374,.012,.012,.009,steel);
    }
    a.put('steel',1.313,y-.023,x+10.92,.784,.506,-H,0,i<5?.85:.729);
    a.put(i,.961,base-.038,x+10.92,.498,.077,-H,0,i<5?.846:.712);
  }
  b.pop();
  a.put('limit',1.1,2.001,10.978,1.66,.188,-H);
  for(const i of [-1,1]){
    a.put('stripe',1.1,2.002,10.978+i*1.47,.958,.079,-H,0,.8);
    a.put('vent',1.297,1.48,10.982+i*2.364,.436,.312,-H,0,.878);
  }
  for(let i=0;i<5;i++){
    const z=9.32+i*.8;
    b.push(1.178,0,z,-H);drawers(b,.777,2);b.pop();
  }
  for(const z of [8.531,13.39,14.014]){
    b.push(1.178,0,z,-H);drawers(b,.559,4,1.13);
    b.box(0,1.159,.021,.579,.049,.402,steel,11)
     .box(0,1.63,.04,.557,.882,.187,panel,11)
     .box(0,1.644,.124,.461,.741,.041,iron,11);
    for(let j=0;j<5;j++)b.box(0,1.829+.028*j,.147,.33,.014,.016,black);
    b.box(-.183,1.54,.159,.046,.173,.061,black,11).pop();
  }
  a.put('service',1.198,1.499,8.535,.357,.173,-H,0,.68);
}
function inventory(group,l,mat){
  return l.arrival.racks.map(q=>{
    const i=q.tool,model=kitMesh(i,mat),m=model||held(i,mat,true);
    const tilt=[.07,.08,.42,.047,.11,.54,.99,1.12,-.127,.09][i];
    if(i===8&&m.userData.moving)m.userData.moving.visible=false;
    m.rotation.set(tilt,q.yaw+(i===4?.37:0),i===2?.14:0,'YXZ');
    const bounds=new T.Box3().setFromObject(m),ctr=bounds.getCenter(new T.Vector3());
    if(model){
      const height=bounds.max.y-bounds.min.y;
      const limit=i===6?.351:i===7?.308:i===3?.417:.36;
      const factor=Math.min(i<5?1.18:1.13,limit/height);
      m.scale.setScalar(factor);ctr.multiplyScalar(factor);
    }
    const {x,z}=l.arrival.threshold;
    m.position.set(q.x-x-ctr.x,q.y-ctr.y,q.z-z-ctr.z);
    group.add(m);
    return {m,q,model};
  });
}
function consoleBay(b,a,lcd,root,tex){
  // Close-out station immediately to the left of the open roller door.
  b.push(-1.342,0,8.52,H)
    .box(0,1.313,0,.592,1.223,.119,black,11)
    .box(0,1.347,.087,.552,1.085,.096,iron,11)
    .box(0,1.384,.139,.432,.415,.062,black)
    .box(0,1.383,.175,.372,.361,.026,0xc77a33,11)
    .cyl(0,1.39,.209,.125,.086,black,11,0,[H,0,0])
    .cyl(0,1.39,.252,.097,.056,0x982819,11,0,[H,0,0])
    .cyl(0,1.39,.286,.084,.02,0xe13b1c,0,.59,[H,0,0])
    .box(0,1.113,.147,.379,.064,.042,black,11);
  for(let i=0;i<4;i++){
    b.box((i-1.5)*.086,1.113,.173,.061,.028,.033,i===0?0x85eca0:0x333937,0,i===0?.57:0);
  }
  for(let i=0;i<5;i++)b.box(0,.928+i*.024,.145,.383,.012,.021,black);
  for(const i of [-1,1])b.cyl(i*.133,.436,0,.023,.834,iron,11)
    .rod([i*.235,1.207,.117],[i*.235,1.555,.117],.024,steel,11);
  b.pop();
  a.put('return',-1.201,1.738,8.52,.489,.192,H);
  a.put('stripe',-1.201,1.622,8.52,.433,.032,H);
  root.add(halo(tex,-1.027,1.39,8.52,0xfa5028,.436,.26));
  // Wall-mounted comms desk and radio log. Screen planes share one live atlas.
  for(let j=0;j<4;j++){
    b.push(-1.174,0,9.308+j*.78,H);drawers(b,.759,j===2?4:2,.843);b.pop();
  }
  b.box(-1.164,.882,10.483,.451,.079,3.168,0x936b4c,1)
   .box(-.945,.878,10.483,.026,.069,3.18,iron,11)
   .box(-1.188,1.958,10.378,.383,.065,3.034,panel,11);
  for(const i of [-1,1]){
    const z=10.172+i*.525;
    b.push(-1.215,0,z,H)
      .box(0,1.449,-.069,.141,.78,.132,black,11)
      .box(0,1.507,.009,1.024,.802,.145,black,11)
      .box(0,1.512,.087,.959,.716,.022,0x101719)
      .box(.372,1.132,.092,.031,.009,.012,0x9ee5b4,0,1);
    for(let k=0;k<4;k++)b.box(.229+k*.033,1.132,.097,.021,.012,.011,iron,11);
    for(let j=0;j<2;j++)cable(b,[[j*.03,1.258,-.052],[.112,1.041,-.044],[.231+.064*j,.916,-.085],[.317,.905,-.148]],.011);
    b.pop();lcd.put(i===1?'board':'plan',-1.109,1.516,z,.921,.694,H);
  }
  b.push(-1.104,.947,10.23,H,.117)
    .box(0,0,0,.604,.047,.207,black,11);
  for(let i=0;i<5;i++)for(let j=0;j<16;j++)b.box((j-7.5)*.035,.031,(i-2)*.033,.028,.016,.024,j>13?iron:panel,11);
  b.pop();
  if(!b.asset('receiver',-1.16,.921,11.593,.609,.307,.322,H)){
    b.box(-1.16,1.071,11.593,.322,.307,.609,black,11);
  }
  b.asset('reel',-1.169,.924,9.213,.286,.213,.162,H);
  for(let i=0;i<5;i++)b.box(-1.053,.924+i*.003,11.116,.216,.003,.239,i%2?ivory:0xc9c09d,12,0,[0,i*.078,0]);
  b.rod([-1.104,.951,11.149],[-1.019,.951,11.061],.007,0x323b4a,11);
  // Fuse bank and shielded task light. Brackets sit outside the clear aisle.
  b.push(-1.327,0,11.585,H)
    .box(0,1.592,0,.657,.624,.088,panel,11)
    .box(0,1.649,.053,.534,.29,.034,black,11)
    .box(0,1.942,.182,.55,.078,.334,0x3d4946,11)
    .box(0,1.899,.233,.462,.012,.156,0xfad59c,0,1.01);
  for(let i=0;i<6;i++){
    const x=(i-2.5)*.084;
    b.box(x,1.647,.078,.062,.187,.071,steel,11)
      .box(x,1.613+(i%3?.062:0),.123,.054,.052,.066,i===1?0x993727:black,11)
      .box(x,1.409,.061,.038,.024,.022,i<4?0x66c0ae:0xa95c22,0,.59);
  }
  b.pop();
  b.push(-1.312,0,12.872,H)
    .box(0,1.473,0,1.414,1.046,.085,brown,1)
    .box(0,1.472,.049,1.365,.994,.036,0xad9067,4);
  for(let i=0;i<6;i++){
    const x=i%3*.392-.398,y=i<3?1.703:1.282;
    b.push(x,y,.078+i*.005,0,0,.148*Math.sin(i*3.86));
    if(i!==4)b.box(0,0,0,.338,.39,.007,0xd3c6aa,4)
      .box(0,.025,.006,.318,.277,.006,0xddd7bf,31+i%4);
    b.cyl(0,.166,.022,.013,.024,i%2?0x242829:0x9c3326,11,0,[H,0,0]).pop();
  }
  b.pop();
  a.put('memo',-1.209,1.292,12.873,.307,.398,H,0,.97,-.038);
  b.rod([-1.272,2.113,12.429],[-1.024,2.113,12.429],.021,iron,11)
   .rod([-1.024,2.113,12.429],[-.997,1.986,12.429],.024,iron,11)
   .use('cap',-.997,1.95,12.429,.114,.119,.114,0x285456,11)
   .ball(-.997,1.886,12.429,.052,.043,.052,0xffd59e,0,.99);
  root.add(halo(tex,-.953,1.886,12.429,0xffb15d,.726,.28));
  for(let i=0;i<2;i++){
    caseBox(b,-1.16,.04+i*.306,12.54,.711,.293,.376,H,0x786a49);
    caseBox(b,-1.16,.04+i*.362,13.612,1.12,.352,.371,H);
  }
  a.put('stock',-.928,.557,13.611,.378,.139,H,0,.8);
  b.box(-1.214,1.471,13.983,.227,1.26,.573,0x424f52,11)
   .box(-1.075,1.471,13.983,.071,1.185,.524,iron,11);
  a.put('vent',-1.037,1.769,13.982,.441,.336,H);
}
export function buildArrival(l,scene,mat,tex){
  const root=new T.Group(),cargo=new T.Group();
  root.name='Ночная смена / участок';cargo.name='Лаборатория 04';
  const origin=l.arrival.threshold,profile=l.map.year===1984?1:l.map.year===1971?2:3;
  root.position.set(origin.x,0,origin.z);root.add(cargo);
  scene.add(root);
  const a=printing(l),lcd=monitors(l),b=new Batch();
  shell(b,a,cargo,tex);rack(b,a);consoleBay(b,a,lcd,cargo,tex);
  cargo.add(b.mesh(mat),lcd.mesh());
  const devices=inventory(cargo,l,mat);
  const exterior=yard(l,root,mat,tex,a,profile);
  root.add(a.mesh());
  const point=new T.PointLight(0xc1e2f2,5.6,6.3,1.37),porch=new T.PointLight(0xfbc997,7.2,5.7,1.64);
  point.position.set(0,2.04,11.181);porch.position.set(0,2.493,.871);
  point.visible=porch.visible=false;root.add(point,porch);
  const station=mat.uniforms?.station?.value;
  station?.set(origin.x,origin.z,profile);
  let shutFor=Infinity;
  function update(s,p,dt,cfg={}){
    const z=p.z-origin.z,id=l.entrance?.id;
    // The shell cannot be seen through a closed opaque front door. Do not
    // render, animate or upload either display during investigations indoors.
    // s.open contains the normalized door angle, including partial openings.
    // Keep the backdrop until the client-side hinge interpolation has settled.
    shutFor=id!=null&&!s.open[id]?shutFor+Math.min(.08,dt):0;
    const inside=z<-.42&&shutFor>.37;
    root.visible=!inside;
    if(station)station.z=inside?0:profile;
    if(inside)return;
    point.visible=porch.visible=!!scene.userData.fill;
    const low=cfg.render==='low';
    exterior.update(s.time,p,low,cfg.soft);
    const display=z>6.55&&Math.abs(p.x-origin.x)<2.23;
    if(display)lcd.update(s);
    for(const {m,q,model}of devices){
      m.visible=!s.kit||s.kit.some(o=>o.tool===q.tool&&o.place==='rack');
      if(m.visible&&model&&!scene.userData.fill)levelOfDetail(m,low||(q.x-p.x)**2+(q.z-p.z)**2>10.89);
    }
  }
  return {update,group:root};
}
