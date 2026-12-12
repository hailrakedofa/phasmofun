// Hand-drawn, deterministic material atlas. Every sheet is baked locally at startup.
import * as T from 'three';
import {randFrom} from '../game/rules.js';
export function atlas(){
  const rng=randFrom(470),S=512,canvas=document.createElement('canvas');
  canvas.width=canvas.height=4*S;const ctx=canvas.getContext('2d');
  const rect=(color,x=0,y=0,w=S,h=S)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
  const line=(color,width,...xy)=>{
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(xy[0],xy[1]);
    for(let i=2;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1]);ctx.stroke();
  };
  const circle=(color,x,y,r)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill()};
  const gradient=(top,bot)=>{const g=ctx.createLinearGradient(0,0,0,S);g.addColorStop(0,top);g.addColorStop(1,bot);rect(g)};
  const text=(str,x,y,font,color)=>{ctx.fillStyle=color;ctx.font=font;ctx.fillText(str,x,y)};
  const tile=(n,fn)=>{
    ctx.save();ctx.translate((n%4)*S,Math.floor(n/4)*S);ctx.beginPath();ctx.rect(0,0,S,S);ctx.clip();fn();ctx.restore();
  };
  const grain=(color,n=400)=>{
    for(let i=0;i<n;i++){
      const y=rng()*512,offset=rng()*280-40,c=rng()*5-2.5;
      line(color,.45+rng(),offset,y,offset+64,y+c,offset+160,y+c,offset+260,y);
    }
  };
  const flakes=(n=1000)=>{for(let i=0;i<n;i++){
    const x=rng()*S,y=rng()*S;circle('rgba(28,22,15,'+rng()*.17+')',x,y,.3+rng()**4*6);
    if(i%14===0)rect('#2e1d1112',x,y,1+rng()*4,rng()*90);
  }};
  function pines(){
    for(let k=0;k<4;k++)for(let i=0;i<15;i++){
      const x=rng()*560-25,y=385+50*k,h=42+rng()*(140+60*k);
      const c=['#668286','#476468','#32494d','#1a3438'][k];
      rect(c,x,y-h,3,h);
      for(let j=0;j<52;j++){
        const w=j*.83*(rng()*.55+.56),t=y-h+h*j/52;
        line(c,5,x-w,t+20,x,t,x+w,t+21);
      }
    }
  }
  tile(0,()=>rect('#f9f8f5'));
  tile(1,()=>{rect('#b7a087');grain('#4f2a1678',900);grain('#faead031',520);
    for(let n=0;n<8;n++){let x=rng()*S,y=rng()*S;
      for(let i=0;i<5;i++){ctx.beginPath();ctx.ellipse(x,y,6+i*7,1+i*1.3,0,0,7);ctx.strokeStyle='#341f0c47';ctx.stroke()}
    }flakes(125)});
  tile(2,()=>{rect('#594536');for(let i=0;i<8;i++){
    let x0=-(i%3)*90;
    for(let j=0;j<4;j++){
      rect(['#99836b','#ab967d','#95826d','#b6a087','#877057'][Math.floor(rng()*5)],x0+j*258,i*64,255,61);
      rect('#f8ecd32f',x0+j*258,i*64,255,2);
      for(const a of [8,244])for(const b of [9,53])circle('#39251c99',x0+j*258+a,i*64+b,1.5);
    }
  }grain('#2d1d1054',1450);grain('#eed7b434',920);flakes(220)});
  tile(3,()=>{rect('#c4b598');
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
      const x=i*64+32,y=j*64+32;
      for(const side of [-1,1]){
        line('#876c4f59',2,x,y-32,x+side*20,y,x,y+32);
        line('#71594054',2,x,y-11,x+side*6,y+2,x,y+10);
        line('#f0e1c993',1,x,y-23,x+side*13,y,x,y+24);
      }
      circle('#754b3269',x,y,2.7);
    }flakes(1000);
    for(let j=0;j<18;j++){const x=rng()*S,y=rng()*S;line('#3628182e',1.3,x,y,x+3,y+13,x-4,y+26,x+6,y+39)}
  });
  tile(4,()=>{rect('#b5b2a9');flakes(4000);grain('#67452c18',250);
    for(let i=0;i<10;i++){const x=rng()*S,y=rng()*S;line('#3f37322d',1,x,y,x-13,y+5,x-21,y+26,x-45,y+31,x-49,y+47)}
  });
  tile(5,()=>{rect('#514f45');for(let i=0;i<6;i++)for(let j=0;j<6;j++){
    const x=i*85.333,y=j*85.333;rect((i+j)%2?'#a1b2a7':'#c6cec1',x,y,82,82);
    rect('#ffffff80',x,y,82,2);rect('#25221840',x,y+79,82,3);rect('#33332d50',x+80,y,2,82);
    if((i+j)%2===1)line('#455e5780',3,x+41,y+6,x+76,y+41,x+41,y+76,x+6,y+41,x+41,y+6);
  }flakes(940)});
  tile(6,()=>{rect('#918779');for(let i=0;i<512;i+=4){rect('#e8d7c94a',0,i,512,1.5);rect('#201b1650',i,0,1.5,512)}
    for(let i=0;i<512;i+=128){rect('#4a433d38',i,0,8,512);rect('#4a433d38',0,i,512,8)}});
  tile(7,()=>{rect('#48433c');for(let j=0;j<12;j++)for(let i=-1;i<6;i++){
    const x=i*102.4+(j%2)*51,y=j*42.667;
    rect(['#998471','#9b7963','#8a6c57','#a0846c'][Math.floor(rng()*4)],x,y,99,39);rect('#cebfa849',x,y,99,3);
  }flakes(3300)});
  tile(8,()=>{rect('#633c35');
    for(let i=0;i<7;i++){ctx.strokeStyle=['#313936','#bf9f6b','#9c7961'][i%3];ctx.lineWidth=3;ctx.strokeRect(5+5*i,5+5*i,502-10*i,502-10*i)}
    for(let i=0;i<7;i++)for(let j=0;j<7;j++){
      const x=64+i*64,y=64+j*64;
      for(let r=24;r>3;r-=7)line(['#b38e62','#393e37','#a76548'][Math.floor(r/7)%3],5,x-r,y,x,y-r,x+r,y,x,y+r,x-r,y);
    }
    for(let i=0;i<S;i+=3)rect('#f2cba126',i,0,1,S);flakes(930);
  });
  tile(9,()=>{gradient('#274257','#9fb9bf');circle('#d3ddcb',376,129,50);pines();flakes(330);
    for(let i=0;i<150;i++){const x=rng()*512,y=rng()*512;line('#deeffb53',rng()*2,x,y,x-1,y+1+rng()**5*106);circle('#d3e6ef61',x,y,1+rng())}
    const g=ctx.createRadialGradient(245,195,40,248,265,340);g.addColorStop(0,'#9ccad314');g.addColorStop(1,'#071023b0');rect(g);
  });
  tile(10,()=>{gradient('#e1d5b4','#968265');circle('#f5e7b0',178,154,68);pines();
    rect('#b9ac8b',0,440,512,80);for(let i=0;i<130;i++)rect('#4c54584b',rng()*512,441+rng()*72,rng()*170,2);
    rect('#352719',268,295,77,142);rect('#171d1a',260,290,94,8);rect('#272319',276,241,62,52);
    circle('#ffd67a',306,270,10);line('#312419',5,255,237,306,207,354,237,255,237);flakes(1550);
  });
  tile(11,()=>{rect('#9c968b');grain('#f8ead737',950);flakes(1100);for(let i=0;i<6;i++)rect('#31261528',0,i*85,512,3)});
  tile(12,()=>{rect('#d0c5a7');rect('#452d26',27,26,458,460);rect('#d0c5a7',32,31,448,450);
    text('ПАМЯТКА',63,108,'bold 70px Arial','#4a342a');
    text('РАДИОСЛУЖБА',67,153,'bold 34px Arial','#8d412d');
    rect('#5c4f40',62,168,382,4);
    for(let i=0;i<17;i++)rect('#30292096',62,200+i*13,225+rng()*150,4);
    text('06 • 1979',310,461,'bold 25px Arial','#7e3124');flakes(680)});
  tile(13,()=>{rect('#352c28');rect('#b79c67',9,15,494,482);rect('#382b27',17,23,478,466);
    for(let i=0;i<83;i++)rect('#f6d898',40+5.2*i,174,1.55,i%5?29:54);
    text('КВ    1      2      3      4      5',42,148,'bold 31px Arial','#dcca9b');
    rect('#ee7c48',196,148,4,178);text('▾       137,6 кГц',84,398,'bold 40px monospace','#e7c17a')});
  tile(14,()=>{rect('#d9cfaf');for(let i=0;i<31;i++)rect('#69798486',33,35+i*15,461,1);
    rect('#9f5f58a1',58,0,2,512);for(let i=0;i<11;i++){let x=90,y=87+i*26;for(let k=0;k<32;k++){line('#30221bd2',1.8,x,y,x+6,y-rng()*18,x+11,y);x+=11}}flakes(410)});
  tile(15,()=>{rect('#151a1a');for(let i=0;i<26;i++)for(let j=0;j<26;j++){circle('#76716b',10+i*19.7,10+j*19.7,7);circle('#111717',10+i*19.7,9+j*19.7,6)}});
  const pixel=ctx.getImageData(0,0,4*S,4*S),p=pixel.data;
  for(let i=0;i<p.length;i+=4){const v=(rng()-.5)*21;for(let j=0;j<3;j++)p[i+j]+=v}
  ctx.putImageData(pixel,0,0);
  const tex=new T.CanvasTexture(canvas);tex.anisotropy=4;tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;return tex;
}
