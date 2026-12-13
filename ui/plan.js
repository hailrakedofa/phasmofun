import {leaf,doorLeaf} from '../game/hinges.js';
import {size} from '../game/map.js';
import {lit} from '../game/field.js';
import {clamp} from '../game/rules.js';

const unit=24,box=size*unit,coord=x=>+(x*unit+box/2).toFixed(2);
const rect=(x,y,w,h,fill,stroke='none',width=1)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>';
const line=(x,y,dx,dy,color,width=1)=>'<path d="M'+x+' '+y+'l'+dx+' '+dy+'" stroke="'+color+'" stroke-width="'+width+'"/>';
const word=(x,y,msg,fill='#163338',size=13)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" font-family="Body, Arial, sans-serif" font-size="'+size+'" fill="'+fill+'">'+msg+'</text>';
const badge=(x,y,msg,ink='#20594f')=>'<circle cx="'+x+'" cy="'+y+'" r="10" fill="'+ink+'" stroke="#efeada" stroke-width="1.4"/>'+word(x,y+4,msg,'#fff9e7',12);
const paint=(b,a='#d5d2bc',edge='#858e7e',w=.92)=>rect(coord(b.x0),coord(b.z0),b.w*unit,b.d*unit,a,edge,w);

function furniture(b){
  const x=coord(b.x),y=coord(b.z),w=b.w*unit,h=b.d*unit,c='#778778';
  let out='';
  if(b.kind==='plant')return '<circle cx="'+x+'" cy="'+y+'" r="'+(Math.min(w,h)*.4)+'" fill="#a9b59d" stroke="'+c+'"/>';
  out+=paint(b,b.kind==='closet'?'#9eb5a7':'#d0cfbd');
  if(b.kind==='bed'){
    const sign=Math.round(b.z/size)*size>b.z?-1:1;
    out+=rect(x-w*.37,y+sign*h*.3-3,w*.74,6,'#f1ebd8',c);
    out+=line(x-w*.5,y+sign*h*.13,w,0,c);
  }
  if(b.kind==='chair'||b.kind==='sofa')out+=rect(x-w*.36,y-h*.409,w*.73,h*.82,'#ddd9c8',c);
  if(b.kind==='sink')out+=rect(x-8,y-5,16,10,'#bdcac1',c);
  if(['shelf','closet','rack','chest'].includes(b.kind)){
    if(w>h)out+=line(x,y-h*.5,0,h,c);else out+=line(x-w*.5,y,w,0,c);
  }
  return out;
}
export function mapSvg(l,s=null,p=null,opt={}){
  const compact=!s,interactive=!!p,W=l.map.grid[0].length*box,H=l.map.grid.length*box+(!compact&&l.arrival?unit*14.82:0);
  const current=p?l.roomAt(p):-1,room=l.rooms[opt.room]||l.rooms[current]||p||l.entry;
  const z=clamp(opt.zoom||1,1,2.5),width=(W+14)/z,height=(H+14)/z;
  const tx=clamp(coord(room.x)-width/2,-7,W+7-width),ty=clamp(coord(room.z)-height/2,-7,H+7-height);
  const edge=compact?'#d9d8bd':'#2b4140';
  let out='<svg class="floor-chart" role="'+(interactive?'group':'img')+'" aria-label="План объекта · этаж 1" viewBox="'+[tx,ty,width,height].join(' ')+'">';
  for(const r of l.rooms){
    const x=coord(r.x),y=coord(r.z);
    const color=compact?r.id===l.entry.id?'#bd9560':'#344640':current===r.id?'#f3d2a4':lit(s,r.id)?'#eee7c9':p?.visited.includes(r.id)?'#d4dfd0':'#e1dfd1';
    out+=rect(x-box/2,y-box/2,box,box,color);
    if(!compact&&opt.furniture!==false)for(const b of l.props)if(b.id===r.id)out+=furniture(b);
    if(interactive&&opt.room===r.id)out+=rect(x-box/2+6,y-box/2+6,box-12,box-12,'none','#9e4e2c',2.5);
  }
  if(!compact&&l.arrival){
    const a=l.arrival.threshold,x=coord(a.x),y=coord(a.z);
    out+=rect(x-3.44*unit,y,6.88*unit,11.5*unit,'#cacaba',edge,1.2);
    out+=rect(x-1.42*unit,y+unit*8,2.84*unit,6.48*unit,'#e2dfc4',edge,2.1);
    out+=line(x-.92*unit,y+unit*8,1.84*unit,0,'#e2dfc4',3.2);
    for(const slot of l.arrival.racks){
      const stocked=s.kit?.some(q=>q.place==='rack'&&q.tool===slot.tool);
      out+=rect(coord(slot.x)-7+(slot.tool<5?5:0),coord(slot.z)-7,4,14,stocked?'#20665c':'#c2bfae');
    }
    out+=word(x,y+unit*4.4,'ДВОР','#45564f',12)+word(x,y+unit*14.06,'ФУРГОН','#45564f',10);
  }
  for(const w of l.walls)out+=paint(w,edge,edge,compact?3:1);
  for(const d of l.doors){
    const x=coord(d.x),y=coord(d.z),n=(d.alongX?d.w:d.d)*unit;
    if(d.arch)continue;
    const u=s?+s.open[d.id]:.72;
    for(let i=0;i<2;i++){
      const a=doorLeaf(d,i,u,0),b=doorLeaf(d,i,u);
      out+=line(coord(a.x),coord(a.z),(b.x-a.x)*unit,(b.z-a.z)*unit,compact?edge:u<.29?'#a6482e':'#34735d',3.6);
    }
    for(const sign of [-1,1]){
      const v=sign*n/2;
      out+=d.alongX?line(x+v,y-6,0,12,edge,2.1):line(x-6,y+v,12,0,edge,2.1);
    }
  }
  if(compact)return out+'</svg>';
  for(const r of l.rooms){
    const x=coord(r.x),y=coord(r.z);
    if(opt.labels!==false){
      const labels=r.name.length>14?r.name.split(' '):[r.name];
      for(let i=0;i<labels.length;i++){
        const font=labels[i].length>13?12.5:14;
        out+=word(x,y-7+(i-labels.length+1)*14,labels[i],'#1e3534',font);
      }
    }
    if(opt.pins?.includes(r.id))out+=badge(x-20,y+24,'!','#a34228');
    out+=rect(coord(r.switch.x)-3.5,coord(r.switch.z)+2,7,4,lit(s,r.id)?'#aa5a26':'#4c6860');
    if(interactive)out+='<rect role="button" tabindex="0" data-act="room:'+r.id+'" aria-label="'+r.name+'" x="'+(x-box/2+2)+'" y="'+(y-box/2+2)+'" width="'+(box-4)+'" height="'+(box-4)+'" fill="none" pointer-events="all"/>';
  }
  if(opt.furniture!==false&&s.angles)for(const f of l.house.closets)for(let j=0;j<2;j++){
    const a=leaf(f,j,0,0),b=leaf(f,j,s.angles[f.id][j]);
    out+=line(coord(a.x),coord(a.z),(b.x-a.x)*unit,(b.z-a.z)*unit,'#376156',2);
  }
  let marks='';
  for(const a of l.interact){
    const x=coord(a.x),y=coord(a.z);
    if(a.kind==='closet')marks+=badge(x,y-9,'У');
    if(a.kind==='box')marks+=badge(x,y-9,'Щ','#884824');
    if(a.kind==='ritual'&&s.ritual)marks+=badge(x,y+9,'Л','#594565');
  }
  for(const f of l.house.fixtures)if(f.kind==='tap')marks+=badge(coord(f.x),coord(f.z),s.fittings?.[f.id]?'≈':'К','#2b6278');
  const ex=coord(l.exit.x),ey=coord(l.exit.z);
  marks+=rect(ex-24,ey-9,48,16,'#20594f')+word(ex,ey+3,l.arrival?'ВЫЕЗД':'ВЫХОД','#f7f2df',10);
  for(const [key,symbol]of Object.entries({book:'П',dots:'С',ward:'З',candle:'О'})){
    const q=s.items[key];if(!q||key==='ward'&&!s.charges?.ward||key==='candle'&&!q.lit)continue;
    marks+=badge(coord(q.x),coord(q.z),symbol,'#775b29');
  }
  for(const q of s.kit||[])if(q.place==='floor'&&!q.deployed)
    marks+=badge(coord(q.x),coord(q.z),['Т','Э','УФ','Р','Н','С','П','З','Пл','Сл'][q.tool],q.on?'#3d6c52':'#746c57');
  for(const a of s.players){
    if(a.dead||a.left||a.id===p?.id)continue;
    marks+=badge(coord(a.x),coord(a.z),s.players.indexOf(a)+1,'#275379');
  }
  if(p){
    marks+='<path transform="translate('+coord(p.x)+' '+coord(p.z)+') rotate('+(p.yaw*180/Math.PI)+')" d="M0 -15 L10 9 0 4 -10 9Z" fill="#b34023" stroke="#fff9ea" stroke-width="2.5"/>';
  }
  return out+'<g pointer-events="none">'+marks+'</g></svg>';
}
export function mapPage(l,s,p,opt){
  const here=opt.room==null&&l.arrival?.zone(p);
  const current=l.roomAt(p)??l.entry.id,r=l.rooms[opt.room]||l.rooms[current],pinned=opt.pins?.includes(r.id);
  const marked=opt.pins||[],zoom=opt.zoom||1;
  const button=(key,txt,extra='')=>'<button data-act="'+key+'" '+extra+'>'+txt+'</button>';
  const tags=[['У','Укрытие'],['Щ','Щиток'],['Л','Лента'],['К','Кран'],['≈','Вода идёт'],['!','Метка'],
    ['Т','Термометр'],['Э','ЭМП'],['П','Планшет'],['С','Сетка'],['З','Печать'],['О','Свеча']];
  return `<div class="plan-spread">
    <div class="chart-wrap">
      <div class="plan-toolbar"><b>Этаж 1 / 1 · ↑ С</b><div>${button('zoom:out','−','aria-label="Уменьшить" '+(zoom===1?'disabled':''))}${button('zoom:reset',Math.round(zoom*100)+'%','aria-label="Весь этаж"')}${button('zoom:in','+','aria-label="Увеличить" '+(zoom>=2.5?'disabled':''))}</div></div>
      <div id="livePlan">${mapSvg(l,s,p,opt)}</div>
      <div class="plan-toolbar"><span class="scale-bar">Комната 6,4 × 6,4 м</span><div>${button('labels',opt.labels===false?'Названия +':'Названия −')}${button('furniture',opt.furniture===false?'Мебель +':'Мебель −')}</div></div>
    </div>
    <aside class="plan-notes">
      <div class="folio-kicker">${l.map.name} · ${l.rooms.length} комн.</div>
      <h3>${here==='van'?'Фургон':here?'Двор':r.name}</h3>
      <div class="room-nav">${button('locate','Моя позиция')}${button('pin:'+r.id,pinned?'Убрать метку':here?'Пометить вход':'Поставить метку')}</div>
      <p>${(here?[l.entry.id]:r.links).map(i=>button('room:'+i,'↗ '+l.rooms[i].name)).join(' ')}</p>
      ${here?'<p class="folio-note">На стойке отмечены доступные приборы. Слева в фургоне находится пульт выезда.</p>':''}
      <p class="folio-note">Выберите комнату на плане. Масштаб меняется вокруг неё. Метки видны только вам.</p>
      ${marked.length?'<div class="pinlist">'+marked.map(i=>button('room:'+i,'! '+l.rooms[i].name)).join('')+'</div>':''}
      <h4>Обозначения</h4>
      <div class="map-key">${tags.map(([code,txt])=>'<span><i>'+code+'</i>'+txt+'</span>').join('')}</div>
      <p class="folio-note"><b class="red-ink">▲</b> Вы · цифры — группа. Красная полоса — дверь закрыта. Светлая комната — свет включён.</p>
      <div id="mapStatus">${mapStatus(l,s)}</div>
    </aside>
  </div>`;
}
export function mapStatus(l,s){
  return '<div class="folio-kicker">'+(s.power?'Сеть включена':'Нет питания')+' · Цепи '+s.lights.filter(Boolean).length+' / '+(l.map.medium?8:9)+'</div>'+
    s.players.map((a,i)=>'<p>'+(i+1)+' · '+a.name.replace(/[^\p{L}\p{N} ._-]/gu,'')+' · '+(a.left?'Вышел':a.dead?'Потерян':a.disconnect?'Нет связи':l.rooms[l.roomAt(a)]?.name??(l.arrival?.zone(a)==='van'?'Фургон':'Двор'))+'</p>').join('');
}
