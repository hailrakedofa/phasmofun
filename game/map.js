import {blinds,doorHits,doorCuts,doorTarget,inside} from './hinges.js';
import {arrival} from './arrival.js';
import {gearTarget} from './kit-state.js';
import {housePlan,houseTarget,walkClear} from './house.js';
import {clamp,distance} from './rules.js';
export const size=6.4, half=3.2, height=3.12, opening=1.94;
export const maps=[
  {
    name:'Дача «Ольха»',place:'Коса у старой переправы',time:'23:17',year:1984,weather:'Ливень',medium:false,
    lore:'Громкоговоритель на кухне называет по имени тех, кто ещё не вошёл в дом.',
    grid:['BLR','DHC','SWB'], // Rows run north to south. A dash means open air.
    paths:['0-1','1-2','0-3','1=4','2-5','3=4','4-5','3-6','4=7','5-8','7-8'],
    entry:7,box:6,seal:1,hide:[0,2,5,6,8],names:['Спальня','Библиотека','Радиорубка','Столовая','Гостиная','Кухня','Кладовая','Прихожая','Детская']
  },
  {
    name:'Узел № 6',place:'Путевой радиоцентр',time:'01:42',year:1971,weather:'Метелица',medium:true,
    lore:'В эфир вернулся закрытый перегон. Микрофон дежурного отключили двенадцать лет назад.',
    grid:['S-RB','RHHF','ALDC'],
    paths:['0-3','1-2','1=5','2-6','3-4','4=5','5-6','3=7','4-8','5=9','6-10','7-8','8-9','9-10'],
    entry:7,box:2,seal:6,hide:[0,1,3,6,8,10],names:['Мастерская','Передатчик','Комната отдыха','Коммутатор','Западный зал','Восточный зал','Лаборатория','Проходная','Читальный зал','Столовая','Мойка']
  },
  {
    name:'Пансион «Сосны»',place:'За северным водохранилищем',time:'03:08',year:1963,weather:'Глухой туман',medium:true,
    lore:'Все карточки заполнены одним почерком. На ленте с вечерней перекличкой слышен лишний голос.',
    grid:['LCB','BHR','-HF','DSP'],
    paths:['0-1','1-2','0-3','1=4','2-5','3-4','4-5','4=6','5-7','6-7','6-9','7=10','8-9','9-10'],
    entry:10,box:0,seal:3,hide:[0,2,3,5,8,9],names:['Архив','Аптечная','Палата № 3','Палата № 2','Галерея','Ординаторская','Вестибюль','Процедурная','Буфет','Гардероб','Регистратура']
  }
];
// Width/depth and footprint are shared by cameras, collisions and path planning.
const kits={
  B:[['bed',-2.1,-1.9,1.5,2.18],['desk',-2.3,2.33,1.25,.68],['chest',2.16,2.42,1.47,.65]],
  L:[['shelf',-2.22,-2.84,1.56,.53],['shelf',-2.82,-1.84,.58,1.45],['desk',-2.2,2,1.56,.84],['chair',2,1.97,.8,.86]],
  R:[['rack',-2.44,-2.42,1.12,1.15],['desk',-2.14,1.95,1.64,.84],['rack',2.33,2.58,1.13,.96]],
  F:[['sink',-2.27,-2.62,1.63,.85],['bed',-2.13,1.97,1.4,2.04],['rack',2.23,2.34,1.13,1.04]],
  A:[['rack',-2.43,-2.39,1.12,1.15],['rack',-1.3,-2.39,1.1,1.15],['bench',-2.2,2.51,1.6,.62],['crates',2.11,2.06,1.56,1.54]],
  P:[['bed',2.08,1.95,1.45,2.12],['shelf',-2.83,-1.93,.56,1.62],['table',-1.95,2.05,1.54,1.42]],
  W:[['desk',-2.14,-2.35,1.56,.74],['bench',-2.19,2.54,1.64,.62],['plant',2.24,2.1,.77,.77]],
  D:[['table',-1.98,-1.92,1.67,1.72],['chair',-2.1,1.76,.8,.88],['chest',2.33,2.4,1.43,.65]],
  C:[['sink',-2.25,-2.58,1.64,.87],['fridge',-2.55,2.42,.96,1],['table',1.98,1.92,1.42,1.54]],
  H:[['sofa',-2.41,-1.92,1.03,2.09],['plant',2.31,-2.42,.8,.8],['chair',-2.16,2.25,.8,.88],['chest',2.16,2.6,1.35,.68]],
  S:[['crates',-2.11,-2.06,1.57,1.57],['shelf',-2.85,1.96,.5,1.65],['crates',2.12,2.08,1.56,1.54]]
};
export const region=(x,z,w,d)=>({x,z,w,d,x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});
export function level(index=0,exterior=false){
  const map=maps[index],rooms=[],walls=[],doors=[],solids=[],interact=[],props=[],dictionary={};
  map.grid.forEach((row,z)=>[...row].forEach((type,x)=>{
    if(type==='-')return;
    const id=rooms.length;
    dictionary[x+','+z]=id;
    rooms.push({x:x*size,z:z*size,id,type,name:map.names[id],links:[],outer:[]});
  }));
  const entry=rooms[map.entry],outside=exterior?arrival(entry):null;
  let entrance=null;
  for(const r of rooms){
    const {x,z,id}=r;
    for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]){
      const across=dictionary[(Math.round(x/size)+dx)+','+(Math.round(z/size)+dz)];
      const outer=across===undefined,alongX=!dx;
      if(outer)r.outer.push([dx,dz]);
      if(!outer&&across<id)continue;
      const link=map.paths.find(p=>p===id+'-'+across||p===id+'='+across);
      const cx=x+half*dx,cz=z+half*dz;
      const piece=(offset,span)=>{
        const box=region(cx+offset*(alongX?1:0),cz+offset*(alongX?0:1),alongX?span:.15,alongX?.15:span);
        walls.push({...box,alongX,outer,dx,dz,id});solids.push(box);
      };
      if(outside&&outer&&r===entry&&dz===1){
        const span=(size-opening)/2;
        piece(half-span/2,span+.01);piece(-half+span/2,span+.01);
        entrance={...region(cx,cz,opening,.14),alongX:true,a:id,b:-1,arch:false,exterior:true};
        continue;
      }
      if(!link){piece(0,size+.15);continue}
      r.links.push(across);rooms[across].links.push(id);
      const span=(size-opening)/2;
      piece(half-span/2,span+.01);piece(-half+span/2,span+.01);
      const gate={...region(cx,cz,alongX?opening:.14,alongX?.14:opening),alongX,a:id,b:across,arch:link.includes('='),id:doors.length};
      doors.push(gate);
      if(!gate.arch)interact.push({...gate,kind:'door',radius:2.18});
    }
    for(const [kind,dx,dz,w,d] of kits[r.type]){
      const box=region(x+dx,z+dz,w,d);
      props.push({...box,kind,id});solids.push(box);
    }
    if(map.hide.includes(id)){
      const box=region(x+2.35,z-2.54,1.22,.92);
      props.push({...box,kind:'closet',id});
      // Only the carcass is permanent: the opening and both hinged leaves are simulated.
      solids.push(region(box.x,box.z-.425,box.w,.07));
      for(const side of [-1,1])solids.push(region(box.x+side*.577,box.z,.066,box.d));
      interact.push({kind:'closet',id,x:x+2.35,z:z-2.08,radius:1.75});
    }else if(r.type!=='H'){
      const box=region(x+2.35,z-2.52,1.07,.97);
      props.push({...box,kind:'plant',id});solids.push(box);
    }
    r.switch={kind:'light',id,x:x+1.26,z:z-3.065,radius:1.9};
    interact.push(r.switch);
    if(map.box===id)interact.push({kind:'box',id,x:x-1.31,z:z+3,radius:1.85});
    if(map.seal===id)interact.push({kind:'ritual',id,x:x-1.4,z:z-3,radius:1.9});
  }
  if(entrance){
    entrance.id=doors.length;doors.push(entrance);
    interact.push({...entrance,kind:'door',radius:2.18});
  }
  const exit=outside?.checkout??{kind:'exit',id:entry.id,x:entry.x,z:entry.z+2.98,radius:2.12};
  interact.push(exit);
  const roomAt=(p)=>dictionary[Math.round(p.x/size)+','+Math.round(p.z/size)];
  const zones=rooms.map(r=>solids.filter(s=>Math.abs(r.x-s.x)<=half+s.w/2+.5&&Math.abs(r.z-s.z)<=half+s.d/2+.5));
  const free=(p,r=.23,opened=null)=>{
    const zone=zones[roomAt(p)];
    const ground=zone?!zone.some(b=>hits(p,r,b)):outside?.free(p,r);
    return !!ground&&(!opened||!doors.some((b,i)=>doorHits(b,opened[i],p,r)));
  };
  const clear=(p,q,opened=null,state=null,ignore=-1,skipDoor=-1)=>{
    if(outside&&!outside.clear(p,q))return false;
    if(state&&blinds(house,state,p,q,ignore))return false;
    if(opened&&doors.some((b,i)=>i!==skipDoor&&doorCuts(b,opened[i],p,q)))return false;
    return !walls.some(w=>cuts(p,q,w));
  };
  const house=housePlan({props,rooms});
  return {house,map,rooms,walls,doors,solids,props,interact,roomAt,free,clear,exit,entry,entrance,arrival:outside,
    spawn:outside?.spawn??{x:entry.x,z:entry.z+1.85}};
}
function hits(p,r,b){return p.x>b.x0-r&&p.x<b.x1+r&&p.z>b.z0-r&&p.z<b.z1+r}
function cuts(a,b,w){
  const dx=b.x-a.x||1e-10,dz=b.z-a.z||1e-10;
  const x0=(w.x0-a.x)/dx,x1=(w.x1-a.x)/dx,z0=(w.z0-a.z)/dz,z1=(w.z1-a.z)/dz;
  return Math.max(0,Math.min(x0,x1),Math.min(z0,z1)) < Math.min(1,Math.max(x0,x1),Math.max(z0,z1));
}
export function move(level,p,dx,dz,opened=null,state=null){
  const can=q=>level.free(q,.22,opened)&&(!state||walkClear(level,state,{...q,id:p.id},.22));
  if(can({x:p.x+dx,z:p.z}))p.x+=dx;
  if(can({x:p.x,z:p.z+dz}))p.z+=dz;
}
// A* over a 32 cm lattice, followed by a collision-tested line-of-sight shortcut.
// Routing can plan through a doorway; opening the actual leaves is a separate action.
export function route(l,p,q,avoidDoor=-1){
  if(!q||distance(p,q)<.08)return [];
  const cell=.32,point=(x,z)=>({x:x*cell,z:z*cell});
  // A door may be opened, but both leaves remain obstacles at the stops.
  // Plan against their final geometry, including swept diagonal shortcuts.
  const allOpen=l.doors.map(g=>g.id!==avoidDoor&&!g.exterior);
  // Keep waypoints clear of the sweep when approaching a handle from the
  // pull side. A corner-cutting route must not put the actor inside its arc.
  const valid=p=>l.free(p,.235,allOpen)&&!l.doors.some(g=>{
    if(g.arch)return false;
    const forward=(g.alongX?p.z-g.z:p.x-g.x)*(g.exterior?-1:1);
    const lateral=Math.abs(g.alongX?p.x-g.x:p.z-g.z);
    return forward>0&&forward<1.22&&lateral>.24&&lateral<1.21;
  });
  function safe(a,b){
    const steps=Math.ceil(distance(a,b)/.15);
    for(let n=1;n<=steps;n++)if(!valid({x:a.x+(b.x-a.x)*n/steps,z:a.z+(b.z-a.z)*n/steps}))return false;
    return true;
  }
  if(safe(p,q))return [{x:q.x,z:q.z}];
  const nearest=a=>{
    let x=Math.round(a.x/cell),z=Math.round(a.z/cell),best=null,d=Infinity;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const b=point(x+i,z+j),gap=distance(a,b);
      if(gap<d&&valid(b)){d=gap;best={x:x+i,z:z+j}}
    }return best;
  };
  const start=nearest(p),end=nearest(q);if(!start||!end)return [];
  const key=(x,z)=>x*256+z;
  const todo=[{...start,g:0,f:0}],cost=new Map([[key(start.x,start.z),0]]);
  while(todo.length){
    let k=0;
    for(let n=1;n<todo.length;n++)if(todo[n].f<todo[k].f)k=n;
    const a=todo[k];todo[k]=todo[todo.length-1];todo.pop();
    if(a.x===end.x&&a.z===end.z){
      const raw=[];for(let b=a;b;b=b.parent)raw.unshift(point(b.x,b.z));
      if(valid(q))raw.push({x:q.x,z:q.z});
      const simple=[];let anchor=p;
      for(let i=1;i<raw.length;i++)if(!safe(anchor,raw[i])){anchor=raw[i-1];simple.push(anchor)}
      simple.push(raw.at(-1));return simple;
    }
    if(a.g>cost.get(key(a.x,a.z)))continue;
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
      const x=a.x+dx,z=a.z+dz,g=a.g+(dx*dz?Math.SQRT2:1),index=key(x,z);
      if(g>=(cost.get(index)??Infinity)||!valid(point(x,z)))continue;
      if(dx*dz&&(!valid(point(x,a.z))||!valid(point(a.x,z))))continue;
      cost.set(index,g);
      todo.push({x,z,g,f:g+Math.hypot(x-end.x,z-end.z),parent:a});
    }
  }
  return [];
}
export function facing(p,q){
  const d=distance(p,q)||.001;
  return ((q.x-p.x)*Math.sin(p.yaw)-(q.z-p.z)*Math.cos(p.yaw))/d;
}
export function focus(l,s,p){
  const refuge=l.house.closets.find(a=>inside(a,p));
  if(refuge)return {kind:'closet',id:refuge.room,inside:true};
  if(p.dead||p.left)return null;
  const device=gearTarget(l,s,p);
  if(device)return device;
  let best=null,score=Infinity;
  for(const x of [...l.interact,s.key,s.kit?null:s.items.book].filter(Boolean)){
    if(x.kind==='door'){
      const q=doorTarget(l,s,p,x);
      if(q&&q.score<score){best=q;score=q.score}
      continue;
    }
    const d=distance(p,x),angle=facing(p,x);
    if(d>x.radius||d>.72&&angle<.28)continue;
    if(s.kit&&x.kind==='exit'&&(angle<.78||Math.abs((p.pitch||0)-Math.atan2(x.y-(p.crouch?1.084:1.616),d))>.5||!l.clear(p,x,s.open,s)))continue;
    if(s.kit&&x.kind!=='key'&&x.kind!=='exit'&&x.kind!=='closet'&&((p.pitch||0)<-.68||angle<.49))continue;
    if(x.kind==='closet'&&(p.z-x.z<-.02||Math.abs(p.x-x.x)>.85&&d<1.1))continue;
    if(!['door','exit'].includes(x.kind)&&!l.clear(p,x,s.open,s,x.kind==='closet'?s.wardrobes[x.id]:-1))continue;
    const priority=d-angle*.68;
    if(priority<score){best=x;score=priority}
  }
  if(best&&['closet','key','book'].includes(best.kind)&&score<.25)return best;
  return (s.loose&&houseTarget(l,s,p))||best;
}
export function place(l,s,p,reach=.86){
  for(let i=reach;i>0;i-=.12){
    const q={x:p.x+Math.sin(p.yaw)*i,z:p.z-Math.cos(p.yaw)*i};
    if(l.free(q,.18,s.open)&&walkClear(l,s,q,.16)&&l.clear(p,q,s.open,s)&&l.roomAt(q)===l.roomAt(p))return q;
  }
  return {x:p.x,z:p.z};
}
