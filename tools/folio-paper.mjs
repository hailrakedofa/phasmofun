// Original deterministic scan-like paper stock. Run node tools/folio-paper.mjs to rebake it locally.
import {createCanvas} from '@napi-rs/canvas';
import {writeFile} from 'node:fs/promises';
const w=1680,h=1060,canvas=createCanvas(w,h),ctx=canvas.getContext('2d');
let seed=19840527;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
const noise=new Float32Array(512*512);
for(let j=0;j<noise.length;j++)noise[j]=random()-.5;
const at=(x,y)=>noise[(x&511)+(y&511)*512],fade=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t;
function fb(x,y){
  const u=Math.floor(x),v=Math.floor(y),tx=fade(x-u),ty=fade(y-v);
  return mix(mix(at(u,v),at(u+1,v),tx),mix(at(u,v+1),at(u+1,v+1),tx),ty);
}
const frame=ctx.createImageData(w,h);
for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++){
  const side=Math.min(x,w-x),edge=Math.min(side,y,h-y);
  const stain=fb(x/74,y/81)+.67*fb(x/36,y/28)+.27*fb(x/12,y/13);
  const age=(edge<110?1-edge/110:0)**2;
  const grain=(random()-.5)*14+fb(x/4,y/3)*5+fb(x/23,y/1.1)*4.2;
  const color=grain+stain*11+11*fb(x/223,y/178);
  const patina=age*(21+stain*22)+Math.max(0,.09+stain*.4)*22+Math.max(0,1-edge/7)*32;
  frame.data[i++]=239+color-patina*.62;
  frame.data[i++]=226+color-patina*.89;
  frame.data[i++]=198+color-patina*1.24;
  frame.data[i++]=255;
}
ctx.putImageData(frame,0,0);
for(let j=0;j<12500;j++){
  const x=random()*w,y=random()*h;
  ctx.strokeStyle=random()>.4?'#865a3233':'#fffffa44';ctx.lineWidth=random()*.62+.18;
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(random()-.5)*13,y+(random()-.5)*7);ctx.stroke();
}
for(let j=0;j<820;j++){
  const x=random()*w,y=random()*h,side=Math.min(x,y,w-x,h-y);
  if(side>150&&random()>.22)continue;
  for(let n=0;n<6;n++){
    const r=random()**3*3+.28;
    ctx.fillStyle='rgba(106,58,27,'+(random()*.16+.032)+')';
    ctx.beginPath();ctx.arc(x+(random()-.5)*32,y+(random()-.5)*24,r,0,Math.PI*2);ctx.fill();
  }
}
// An uneven water ring and broken edge marks, not a high-contrast overlay over text.
for(const [x,y,r] of [[w-74,h-120,136],[32,84,83]]){
  for(let j=0;j<62;j++){
    const a=random()*Math.PI*2;
    ctx.beginPath();ctx.ellipse(x,y,r+random()*7,r*.93+random()*8,.58,a,a+random()*1.75);
    ctx.lineWidth=random()*3;ctx.strokeStyle='rgba(120,74,32,'+random()*.041+')';ctx.stroke();
  }
}
await writeFile(new URL('../art/folio.jpg',import.meta.url),canvas.toBuffer('image/jpeg',85));
