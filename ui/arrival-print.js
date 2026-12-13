import * as T from 'three';
import {assignments,gear,randFrom} from '../game/rules.js';

// Flat printed details share one atlas and one draw, not a material per serial
// number. Coordinates are in metres, relative to the doorway.
const P=Math.PI,mid='#d5ceaf',ink='#172328';
const rect=(c,k,x,y,w,h)=>{c.fillStyle=k;c.fillRect(x,y,w,h)};
const type=(c,str,x,y,h,max,k=ink,f='Board,Arial,sans-serif',align='left')=>{
  c.fillStyle=k;c.font='600 '+h+'px '+f;c.textAlign=align;c.textBaseline='middle';
  c.fillText(str,x,y,max);
};
function sheet(n,h=n){
  const canvas=document.createElement('canvas');canvas.width=n;canvas.height=h;
  const c=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const xy=[],uv=[],idx=[],rgb=[],cells=new Map(),dir=new T.Vector3(),e=new T.Euler();
  function tile(key,x,y,w,d,draw){
    cells.set(key,[x,y,w,d]);if(!draw)return;
    c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,d);c.clip();draw(c,w,d);c.restore();
  }
  function put(key,x,y,z,w,d,angle=0,rx=0,gain=1,rz=0){
    const [a,b,u,v]=cells.get(key),base=xy.length/3;
    e.set(rx,angle,rz,'YXZ');
    for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]]){
      dir.set((i-.5)*w,(j-.5)*d,0).applyEuler(e);
      xy.push(x+dir.x,y+dir.y,z+dir.z);rgb.push(gain,gain,gain);
      uv.push((a+2+i*(u-4))/n,1-(b+2+(1-j)*(v-4))/h);
    }
    idx.push(base,base+1,base+2,base,base+2,base+3);
  }
  function mesh(){
    const geo=new T.BufferGeometry();
    for(const [key,array,size] of [['position',xy,3],['color',rgb,3],['uv',uv,2]])
      geo.setAttribute(key,new T.Float32BufferAttribute(array,size));
    geo.setIndex(idx);
    return new T.Mesh(geo,new T.MeshBasicMaterial({map,vertexColors:true}));
  }
  return {tile,put,c,map,mesh};
}
export function printing(l){
  const a=sheet(2048),rng=randFrom(64275);
  function scuff(c,w,h,intensity=.1){
    for(let i=0;i<w*h*.015;i++){
      c.globalAlpha=rng()*intensity;
      rect(c,i%6?'#070c0d':'#dceefa',rng()*w,rng()*h,1+rng()**4*14,1+rng()*2);
    }
    c.globalAlpha=1;
  }
  function border(c,w,h,k){
    c.strokeStyle=k;c.lineWidth=3;c.strokeRect(9,9,w-18,h-18);
    for(const x of [20,w-20]){
      rect(c,'#070c0df1',x-3,h/2-3,6,6);rect(c,'#d5d8ca78',x-3,h/2-2,6,2);
    }
  }
  for(let i=0;i<10;i++)a.tile(i,i%2*512,Math.floor(i/2)*104,512,104,(c,w,h)=>{
    const id=(i<5?'А':'Б')+'0'+(i%5+1);
    rect(c,'#dedac9',0,0,w,h);
    rect(c,i<5?'#294646':'#693d2a',0,0,119,h);
    type(c,id,64,52,45,75,'#ede2c8','monospace','center');
    type(c,gear[i][0].toUpperCase(),134,51,48,342);
    scuff(c,w,h,.15);
  });
  a.tile('limit',0,526,1024,128,(c,w,h)=>{
    rect(c,'#e5bb64',0,0,w,h);rect(c,ink,4,4,w-8,h-8);
    type(c,'СНАРЯЖЕНИЕ',34,66,68,341,'#e5bb64');
    type(c,'до 3 предметов',406,64,52,331,'#e3e3d1');
    for(let i=0;i<3;i++){
      rect(c,'#e5bb64',762+i*79,28,66,72);
      type(c,''+(i+1),795+i*79,63,46,55,ink,'monospace','center');
    }
    scuff(c,w,h);
  });
  a.tile('return',0,660,512,200,(c,w,h)=>{
    rect(c,'#3a201b',0,0,w,h);border(c,w,h,'#df9564');
    type(c,'ОТЪЕЗД',254,72,79,389,'#f2bd7e','Board,Arial','center');
    type(c,'ЗАВЕРШИТЬ ВЫЕЗД',254,153,37,411,'#ebdbc1','Arial','center');
    scuff(c,w,h);
  });
  a.tile('reg',512,660,512,200,(c,w,h)=>{
    rect(c,'#d0ccb5',0,0,w,h);border(c,w,h,ink);
    type(c,'СЕКТОР 04',255,103,108,432,ink,'Board,Arial','center');scuff(c,w,h,.29);
  });
  a.tile('point',0,866,1024,168,(c,w,h)=>{
    rect(c,'#273e42',0,0,w,h);border(c,w,h,'#ccceb8');
    type(c,l.map.name.toUpperCase(),w/2,80,114,884,'#e5e2c9','Board,Arial','center');
    scuff(c,w,h,.35);
  });
  a.tile('mark',0,1040,1024,272,(c,w,h)=>{
    rect(c,'#1e3034',0,0,w,h);
    for(let i=0;i<19;i++){
      const t=(.25+.75*Math.sin(i*P/18))*Math.abs(Math.sin(.93*i));
      rect(c,'#dca264',43+i*12,131-90*t,5,7+180*t);
    }
    type(c,'ПОЛЕВАЯ СВЯЗЬ',313,104,88,661,'#ddd5be');
    type(c,'ЛАБОРАТОРИЯ   /   04',316,201,43,637,'#d1a668','monospace');scuff(c,w,h,.33);
  });
  a.tile('stripe',0,1318,1024,64,(c,w,h)=>{
    rect(c,'#202626',0,0,w,h);
    for(let i=0;i<9;i++){c.save();c.translate(i*128,-3);c.rotate(.68);rect(c,'#e6ac48',-23,-68,50,178);c.restore()}
    scuff(c,w,h,.46);
  });
  a.tile('service',0,1392,512,252,(c,w,h)=>{
    rect(c,'#b8bcab',0,0,w,h);border(c,w,h,'#514839');
    type(c,'БОРТОВОЕ ПИТАНИЕ',35,59,35,428);
    type(c,'24 В   /   РЕЗЕРВ',35,114,38,423,ink,'monospace');
    for(let i=0;i<82;i++)rect(c,ink,35+i*5.17,159,1+rng()*3,54);scuff(c,w,h);
  });
  a.tile('memo',512,1392,512,640,(c,w,h)=>{
    rect(c,'#d8c8a3',0,0,w,h);rect(c,'#a59778',21,0,2,h);
    for(let y=95;y<h;y+=50)rect(c,'#8099a670',0,y,w,2);
    type(c,'Ночная смена',40,62,54,430,'#4d3c2b','Ink,Arial');
    ['Сверить часы,','проверить связь.','','После выезда','поставить приборы','на зарядку.','','   — В. Б.'].forEach((str,i)=>type(c,str,43,141+i*51,43,428,'#303d52','Hand,Ink,Arial'));
    scuff(c,w,h,.17);
  });
  a.tile('vent',0,1654,504,378,(c,w,h)=>{
    rect(c,'#465354',0,0,w,h);
    for(let i=0;i<w;i+=14)for(let j=0;j<h;j+=10)rect(c,ink,i+(j%20?7:0),j,8,5);
    scuff(c,w,h,.26);
  });
  // Slotted steel with a shadow under each shelf; the instruments stay separate.
  a.tile('steel',1032,0,1008,652,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h);
    for(const [f,k]of [[0,'#435154'],[.18,'#808883'],[.65,'#667676'],[1,'#293635']])grad.addColorStop(f,k);
    rect(c,grad,0,0,w,h);
    for(let i=16;i<w;i+=36)for(let j=34;j<h;j+=38){
      rect(c,'#dad7bd62',i,j+2,6,16);rect(c,'#17201fd6',i,j,6,16);
    }
    scuff(c,w,h,.31);
  });
  a.tile('rubber',1032,660,1008,1008,(c,w,h)=>{
    rect(c,'#363e43',0,0,w,h);
    for(let j=0;j<=42;j++)for(let i=0;i<=21;i++){
      c.save();c.translate(i*48+(j%2?24:0),j*24);c.rotate(j%2?.65:-.65);
      rect(c,'#1e282d',-12,-2,24,7);rect(c,'#647077',-12,-2,24,2);c.restore();
    }
    scuff(c,w,h,.36);
  });
  a.tile('stock',1032,1676,1008,352,(c,w,h)=>{
    rect(c,'#222d2f',0,0,w,h);
    type(c,'КОМПЛЕКТ   04 / Б',49,98,84,914,'#e3d6b7');
    type(c,'ХРАНИТЬ В СУХОМ МЕСТЕ',49,208,52,915,'#cab589','monospace');
    for(let i=0;i<3;i++)rect(c,'#bd703f',51+i*305,275,270,9);scuff(c,w,h,.4);
  });
  return a;
}

// The screens show this contract, not a baked mock map. Never reveal hidden
// evidence, ghost coordinates or an unobserved attack through the monitor.
export function monitors(l){
  const a=sheet(1024,512),c=a.c;
  a.tile('plan',0,0,512,512);a.tile('board',512,0,512,512);
  let last=-1;
  const width=Math.max(...l.rooms.map(r=>r.x))+6.4,depth=Math.max(...l.rooms.map(r=>r.z))+6.4;
  const scale=Math.min(436/width,351/depth),tile=6.4*scale;
  const x=q=>256+(q-(width-6.4)*.5)*scale,y=q=>253+(q-(depth-6.4)*.5)*scale;
  const base=document.createElement('canvas');base.width=base.height=512;
  const ctx=base.getContext('2d');
  rect(ctx,'#0d1b1f',0,0,512,512);
  for(let i=0;i<512;i+=16){
    rect(ctx,'#42626131',0,i,512,1);rect(ctx,'#42626131',i,0,1,512);
  }
  type(ctx,l.map.name.toUpperCase(),20,32,30,397,'#b6d6cd');
  type(ctx,'01',482,35,29,60,'#ebba6b','monospace','right');
  for(const r of l.rooms){
    const tx=x(r.x),ty=y(r.z);
    rect(ctx,r.id===l.entry.id?'#334d47':'#1a383e',tx-tile/2,ty-tile/2,tile,tile);
    type(ctx,r.name,tx,ty,16,tile-13,'#afd4cd','Arial','center');
  }
  for(const wall of l.walls){
    rect(ctx,'#a1c8c7',x(wall.x-wall.w/2),y(wall.z-wall.d/2),Math.max(3,wall.w*scale),Math.max(3,wall.d*scale));
  }
  type(ctx,'ВХОД',x(l.entry.x),456,18,76,'#e1b666','monospace','center');
  type(ctx,'СЕТЬ  04  /  ГРУППА',15,489,17,336,'#629c9f','monospace');
  function update(s){
    const t=Math.floor(s.time*3);
    if(last===t)return;last=t;
    c.drawImage(base,0,0);
    for(const gate of l.doors)if(!gate.arch&&!s.open[gate.id]){
      const w=gate.alongX?gate.w*scale:3,h=gate.alongX?3:gate.d*scale;
      rect(c,'#b88152',x(gate.x)-w/2,y(gate.z)-h/2,w,h);
    }
    rect(c,'#131d1e',512,0,512,512);rect(c,'#203638',513,1,511,57);
    type(c,'ЗАДАНИЯ',539,32,31,248,'#cee6d7');
    const sec=Math.max(0,Math.floor(s.time)),two=n=>String(n).padStart(2,'0');
    type(c,two(Math.floor(sec/60))+':'+two(sec%60),1000,33,34,160,'#ecb96d','monospace','right');
    for(const [i,id]of (s.goals||[]).slice(0,3).entries()){
      const ty=93+i*50,done=s.done?.includes(id);
      c.strokeStyle=done?'#88db9a':'#758d89';c.lineWidth=3;c.strokeRect(538,ty-11,20,20);
      if(done)rect(c,'#90dd9b',542,ty-7,12,12);
      type(c,assignments[id]?.[0]||'Задание',577,ty,24,416,done?'#77d69a':'#becfbd','Arial');
    }
    rect(c,'#3d574f',535,231,465,2);
    type(c,'СОСТАВ ГРУППЫ',538,265,23,413,'#769d97','monospace');
    s.players.slice(0,4).forEach((p,i)=>{
      const idle=p.left||p.disconnect||p.dead,clr=idle?'#977b72':['#e3b864','#69d6dd','#ec9378','#b1cf90'][i];
      if(!idle&&p.z<l.arrival.threshold.z){
        c.beginPath();c.arc(x(p.x),y(p.z),9,0,P*2);c.fillStyle=clr;c.fill();
        type(c,String(i+1),x(p.x),y(p.z),14,14,ink,'monospace','center');
      }
      const ty=309+i*40;
      type(c,'0'+(i+1),539,ty,22,60,clr,'monospace');
      type(c,p.name,590,ty,23,209,'#bdcdc2','Arial');
      const loc=l.arrival.zone(p);
      type(c,idle?p.dead?'Нет сигнала':'Вне сети':loc==='van'?'Фургон':loc==='yard'?'Улица':l.rooms[l.roomAt(p)]?.name||'У входа',998,ty,22,186,clr,'Arial','right');
    });
    type(c,l.map.weather.toUpperCase()+'  /  '+l.map.time,540,487,18,411,'#6a9792','monospace');
    for(let j=0;j<512;j+=4)rect(c,'#020b1251',0,j,1024,1);
    a.map.needsUpdate=true;
  }
  return {...a,update};
}
