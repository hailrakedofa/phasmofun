import {MouseLook} from './capture.js';
import {Relay,session,onlineBuild} from './link.js';
import {normalizeCode,inviteCode,roomRE,inviteURL} from '../game/protocol.js';
import {canDrag,dragAxis} from '../game/hinges.js';
import {cargo} from '../game/house.js';
import {prepareArt} from './records.js';
import {View} from './view.js';
import {AudioDesk} from './audio.js';
import {Field,powered} from '../game/field.js';
import {level,focus,maps} from '../game/map.js';
import {difficulty,gear,byId,clamp} from '../game/rules.js';
import * as ui from './panels.js';

const el=id=>document.getElementById(id),screen=el('screen'),canvas=el('scene'),panel=el('panel'),hud=el('hud');
const {dialog,btn,esc}=ui;
const read=(key,dflt)=>{try{const src=JSON.parse(localStorage.getItem('air.'+key));return {...dflt,...src}}catch{return dflt}};
const save=(key,data)=>{try{localStorage.setItem('air.'+key,JSON.stringify(data))}catch{}};
const cfg=read('settings',{sensitivity:1,volume:.56,brightness:1.08,soft:matchMedia('(prefers-reduced-motion: reduce)').matches,
  touch:matchMedia('(pointer:coarse)').matches,fov:72,fps:false,render:'auto',tutorial:true});
const initial={history:[],xp:0,count:0,wins:0,deaths:0,perfect:0};
let profile=read('history',initial);
const sound=new AudioDesk(cfg);
let view,screenName='home',layer='',back='',map=0,mode=0,uid='solo',solo=null,s=null,l=null;
let choice=null,marks={},recorded=0,tab=0,network=null,roster=null,username='Оператор';
let yaw=0,pitch=0,keys={},stick={x:0,z:0},touchRun=false,touchCrouch=false;
let acc=0,previous=0,menuFrame=0,lastSend=0,lastHud=0,lastScene=0,finished=false,slotTimer=0;
const remote=location.protocol==='https:';
const blankNotes=()=>({pins:[],note:'',zoom:1,room:null,filter:false});
let notebook=blankNotes(),draftCode='',lastMap=0;
let cache={},gesture=null,lossStart=null,lastLoss=false,watchId=null,quiet=false;
const cut=el('lastSignal'),witness=el('witness');
function clearWitness(){
  cut.hidden=witness.hidden=true;
  watchId=lossStart=null;lastLoss=quiet=false;
}
function track(){
  return s?.players.filter(a=>!a.left&&!a.dead)||[];
}
function tune(step=0){
  const live=track();if(!live.length)return;
  const selected=live.findIndex(q=>q.id===watchId);
  const i=(Math.max(0,selected)+step+live.length)%live.length;
  const q=live[i];watchId=q.id;
  const place=l.rooms[l.roomAt(q)]?.name||(l.arrival?.zone(q)==='van'?'Фургон':'Двор');
  el('witnessName').textContent=q.name+' · '+place+(q.disconnect?' · Нет сигнала':'');
  for(const c of witness.querySelectorAll('button[data-act^="watchP"],button[data-act="watchNext"]'))c.disabled=live.length<2;
  return q;
}
function witnessMode(){
  resetKeys();mouse.suspend();conceal();hud.hidden=el('touch').hidden=true;
  witness.hidden=false;screenName='watch';tune();
  if(sound.ctx?.state==='suspended')quiet=true;
  witness.querySelector('[data-act="watchSound"]').textContent=quiet?'Вернуть звук':'Без звука';
  sound.volume(!quiet);
}
function cutToEnd(p){
  if(!p.loss||lastLoss)return false;
  if(lossStart===null){
    const age=Math.max(0,s.time-p.loss.at);
    if(age>2.75){lastLoss=true;return false}
    lossStart=performance.now()-age*1000;
    resetKeys();mouse.suspend();conceal();
    screenName='lost';hud.hidden=witness.hidden=el('touch').hidden=true;
    cut.hidden=false;cut.style.setProperty('--black','0');cut.style.setProperty('--text','0');
    sound.volume(true);if(age<.5)sound.lost();
  }
  return true;
}
function finalFrame(now,dt){
  const age=clamp((now-lossStart)*.001,.001,2.75);
  cut.style.setProperty('--black',String(clamp((age-.26)*.82,0,1)));
  cut.style.setProperty('--text',String(clamp((age-1.18)*2.4,0,1)));
  const p=me();
  if(age<1.71)view.render(s,p,yaw,pitch,dt,!!network,age);
  if(age>=2.75){
    lastLoss=true;lossStart=null;cut.hidden=true;evaluate();
  }
}
function leaveWitness(){
  showLayer('watchExit',dialog('Отключить канал?','<p>Остальные продолжат выезд. Для общего отчёта оставайтесь на связи.</p>',
    btn('watchBack','Наблюдать','main')+btn('home','Выйти без отчёта','important'),false,'',false));
}
const me=()=>s?.players.find(p=>p.id===uid);
const playing=()=>screenName==='play'&&!layer&&!!s&&!me()?.left&&!me()?.dead;
function paint(target,text){
  if(cache[target]!==text){cache[target]=text;el(target).innerHTML=text}
}
function resetKeys(){
  // An overlay or a failed connection must never release a charged throw into the world.
  if(gesture){
    gesture=null;
    if(network)send({kind:'action',act:'cancel'});else solo?.cancel(uid);
  }
  keys={};stick={x:0,z:0};touchRun=false;touchCrouch=false;
  el('pad').firstElementChild.style.transform='';
  for(const b of document.querySelectorAll('#touch .hold'))b.classList.remove('hold');
}
const mouse=new MouseLook({doc:document,canvas,enabled:()=>playing()&&!cfg.touch,
  look,trigger:startGesture,release:endGesture,dragging:()=>gesture?.kind==='grip',lost:pause});
function startGesture(){
  if(gesture||!playing())return;
  const p={...me(),yaw,pitch},q=focus(l,s,p);
  if(p.carry!=null&&p.hidden===null)gesture={kind:'wind'};
  else if(canDrag(q)&&p.carry==null)gesture={kind:'grip',axis:dragAxis(l,s,q,p),pull:0};
  action(gesture?.kind||'trigger');
}
function endGesture(){
  if(!gesture)return;
  // Deliver the last unsent pull before letting go. UI cancellation uses resetKeys instead.
  action(gesture.kind==='wind'?'toss':'cancel');
  gesture=null;
}
function renderMenu(){
  screen.innerHTML=ui.home(map,mode,profile,!onlineBuild);
}
function showLayer(name,markup,keep=false){
  const scroll=keep?panel.querySelector('.inner')?.scrollTop:0;
  layer=name;resetKeys();mouse.suspend();panel.hidden=false;el('touch').hidden=true;
  panel.innerHTML=markup;screen.inert=true;
  if(keep)panel.querySelector('.inner').scrollTop=scroll||0;
  else panel.querySelector('button:not(.close),input')?.focus({preventScroll:true});
  if(s&&!network)sound.volume(false);
}
function conceal(){
  layer='';panel.hidden=true;panel.innerHTML='';screen.inert=false;
}
function closeNet(){
  if(network){const c=network;network=null;c.close()}
  roster=null;
}
function toMenu(){
  clearWitness();closeNet();draftCode='';resetKeys();mouse.suspend();conceal();
  solo=s=l=null;uid='solo';screenName='home';finished=false;
  hud.hidden=true;el('touch').hidden=true;screen.hidden=false;view?.disposeField();
  sound.volume(false);profile=read('history',initial);renderMenu();
}
function showError(message){
  showLayer('error',dialog('Нет соединения','<p role="alert">'+esc(message)+'</p>',btn('home','В меню','main'),false,'',false));
}
function run(askLock=true){
  screenName='play';conceal();screen.hidden=true;hud.hidden=false;el('touch').hidden=!cfg.touch;
  document.body.classList.toggle('touch',cfg.touch);
  previous=performance.now();acc=0;
  sound.start();sound.volume(true);
  mouse.enter(askLock);
}
function bind(field){
  clearWitness();s=field;mode=s.mode;map=s.map;l=solo?.l||level(s.map,true);screenName='ready';
  notebook=blankNotes();choice=null;marks={};recorded=0;tab=0;cache={};yaw=me().yaw;pitch=me().pitch;finished=false;
  sound.reset();lastHud=0;slotTimer=0;mouse.preferDrag=false;
  view.load(l);screen.hidden=true;hud.hidden=true;
  view.render(s,me(),yaw,pitch,.016);
}
function prepare(){
  closeNet();uid='solo';solo=new Field({map,mode,arrival:true});bind(solo.s);
  showLayer('briefing',ui.briefing(l,mode,s.goals));
}
function pause(){
  if(!playing())return;
  showLayer('pause',dialog(network?'Время идёт':'Пауза',`<div class="pause-line">${l.map.name} <span>${ui.time(s.time)}</span></div><div class="stack">
    ${btn('resume','Продолжить','main')}${btn('journal','Полевой журнал')}${btn('guide','Как играть')}
    ${btn('settings','Настройки')}${btn('abandon','Оставить дело','important')}</div>`,
    '<small>'+(network?'Пока вы здесь, остальные продолжают расследование.':'Расследование приостановлено.')+'</small>',false,'',true));
}
function openJournal(index=0,keep=false){
  if(!s)return;
  const changing=layer==='journal'&&tab!==index,active=keep&&document.activeElement?.dataset?.act;
  const side=keep?panel.querySelector('.plan-notes')?.scrollTop:0;
  const pos=panel.querySelector('.file-tabs')?.scrollLeft||0;
  notebook.soft=cfg.soft;
  tab=index;showLayer('journal',ui.journal(l,s,me(),marks,index,choice,!!network,notebook),keep);
  if(changing)panel.querySelector('.folio').classList.add('turn');
  const strip=panel.querySelector('.file-tabs');strip.scrollLeft=pos;
  if(!keep){
    const selected=strip.querySelector('[aria-pressed="true"]');
    selected.focus({preventScroll:true});selected.scrollIntoView?.({inline:'nearest',block:'nearest'});
  }
  if(active)Array.from(panel.querySelectorAll('[data-act]')).find(a=>a.dataset.act===active)?.focus({preventScroll:true});
  if(side&&panel.querySelector('.plan-notes'))panel.querySelector('.plan-notes').scrollTop=side;
  network?.annotate(marks,notebook);
}
function returnFromSub(){
  if(back==='pause'&&s){conceal();pause();return}
  if(s)run();else conceal();
}
function dismiss(){
  if(layer==='watchExit'){witnessMode();return}
  if(['error','report','lobby','waiting','fatal','reconnect'].includes(layer))return;
  if(layer==='briefing'){toMenu();return}
  if(layer==='network'){closeNet();conceal();return}
  if(['guide','settings','abandon'].includes(layer)){returnFromSub();return}
  if(s)run();else conceal();
}
function exitDialog(){
  const who=byId(choice)?.name;
  showLayer('exit',dialog('Покинуть объект?',`<p>Версия: <strong class="amber">${who||'не выбрана'}</strong>.</p>
    <p>${who?'После выезда изменить версию уже нельзя.':'Без версии опознание не засчитается. Запишите её в журнал.'}</p>
    <p class="note">${network?'Итог придёт, когда закончит вся группа.':''}</p>`,
    btn('journal','Открыть журнал')+btn('depart','Подтвердить выезд',who?'main':'')));
}
function evaluate(){
  if(!s||finished)return;
  const fresh=recorded<s.marks.length;
  while(recorded<s.marks.length)marks[s.marks[recorded++]]=1;
  if(fresh&&layer==='journal'&&(tab===0||tab===5))openJournal(tab,true);
  const p=me();
  if(p.dead&&cutToEnd(p))return;
  if(s.phase==='end'){
    clearWitness();
    finished=true;closeNet();screenName='end';sound.volume(false);hud.hidden=true;
    const data=s.reports[uid];
    profile=read('history',initial);profile.xp+=data.xp;profile.count++;
    if(p.dead)profile.deaths++;else if(data.right)profile.wins++;
    if(!p.dead&&data.perfect)profile.perfect++;
    profile.history.unshift({name:l.map.name,result:(p.dead?'Потеря':data.right?'Успех':'Ошибка')+' · '+byId(data.actual).name});
    profile.history=profile.history.slice(0,8);save('history',profile);
    showLayer('report',ui.report(l,s,p));return;
  }
  if(p.dead&&track().length){
    if(screenName!=='watch')witnessMode();
    return;
  }
  if((p.left||p.dead)&&layer!=='waiting'){
    hud.hidden=true;showLayer('waiting',dialog(p.dead?'Связь потеряна':'Вы покинули объект','<p>Другие операторы ещё внутри. Отчёт появится, когда дело закончится.</p>',btn('home','Уйти без отчёта'),false,'',false));
  }
}
function send(packet){if(network?.readyState===1)network.send(JSON.stringify(packet))}
function form(error=''){showLayer('network',ui.lobbyForm(username,error,draftCode,remote))}
function startNetwork(kind,previous=null){
  if(!onlineBuild||!view)return;
  if(!previous){
    username=el('nick').value.trim().slice(0,16)||'Оператор';
    draftCode=normalizeCode(el('roomCode').value);
    if(kind==='join'&&!roomRE.test(draftCode)){form('Нужен код из 16 знаков в окне ведущего.');return}
    sound.start();sound.volume(false);
  }
  closeNet();solo=null;
  showLayer('network',dialog('Игра в группе','<p>Соединение с радиоцентром…</p>'));
  const ws=network=new Relay(location.origin,packet=>{
    if(ws!==network)return;
    if(packet.kind==='ticket'){
      uid=packet.id;
      if(inviteCode(location.hash))history.replaceState(null,'',location.pathname);
    }
    if(packet.kind==='error'){closeNet();form(packet.message)}
    if(packet.kind==='lobby'){
      roster=packet;showLayer('lobby',ui.lobby(packet,uid,inviteURL(location.origin,packet.code),remote));
    }
    if(packet.kind==='start'){
      const memo=ws.ticket.memo;
      bind(packet.state);
      if(packet.resumed){
        const p=me();choice=p.choice;yaw=p.yaw;pitch=p.pitch;
        if(memo){marks={...memo.marks};notebook.pins=Array.isArray(memo.pins)?memo.pins.filter(i=>Number.isInteger(i)&&l.rooms[i]):[];notebook.note=String(memo.note||'').slice(0,600)}
      }
      run(false);evaluate();
      if(previous&&playing())pause();
      previous=null;
    }
    if(packet.kind==='state'&&s){
      s=packet.state;evaluate();
      if(layer==='journal'&&performance.now()-lastMap>280){
        lastMap=performance.now();
        if(tab===1){
          const svg=el('livePlan'),active=document.activeElement;
          const focused=svg?.contains(active)&&active?.dataset?.act;
          if(svg)svg.innerHTML=ui.mapSvg(l,s,me(),notebook);
          if(focused)Array.from(svg.querySelectorAll('[data-act]')).find(a=>a.dataset.act===focused)?.focus({preventScroll:true});
          if(el('mapStatus'))el('mapStatus').innerHTML=ui.mapStatus(l,s);
        }
        if(tab===3&&document.activeElement!==el('fieldNote')&&Math.floor(s.time)!==notebook.lastSecond){
          notebook.lastSecond=Math.floor(s.time);openJournal(3,true);
        }
      }
    }
  },seconds=>{
    showLayer('reconnect',dialog('Восстанавливаем связь','<p>Место в группе сохраняется до '+seconds+' с. Остальные продолжают выезд.</p>',btn('home','Покинуть'),false,'',false));
  },message=>{if(ws===network){network=null;showError(message)}});
  ws.connect(kind==='make'?{kind,name:username,map,mode}:{kind,name:username,code:draftCode},previous);
}
async function copyInvitation(){
  const url=el('inviteLink'),notice=el('copyResult');
  if(!url||!notice)return;
  try{await navigator.clipboard.writeText(url.value);notice.textContent='Ссылка скопирована'}
  catch{url.focus();url.select();notice.textContent='Ссылка выделена · Ctrl+C'}
}
function currentInput(){
  return {yaw,pitch,...(gesture?.kind==='grip'?{pull:gesture.pull}:{}),x:+!!keys.KeyD-+!!keys.KeyA+stick.x,z:+!!keys.KeyW-+!!keys.KeyS+stick.z,
    run:!!(keys.ShiftLeft||keys.ShiftRight||touchRun),crouch:!!(keys.KeyC||keys.ControlLeft||touchCrouch)};
}
function action(act,value){
  if(!s||finished||me()?.dead||me()?.left)return;
  const p=me();
  if(act==='use'){
    const q=focus(l,s,{...p,yaw,pitch});
    if(q?.kind==='exit'&&s.phase==='field')return exitDialog();
    if(q?.kind==='kit')value=q.id;
  }
  if(act==='select'||act==='drop'||act==='use')slotTimer=s.time+2.5;
  if(network){
    send({kind:'input',...currentInput()});send({kind:'action',act,value});
  }else{
    solo.setInput(uid,currentInput());p.yaw=yaw;p.pitch=pitch;
    solo.action(uid,act,value);evaluate();
  }
}
function click(key){
  const [act,arg,value]=key.split(':'),index=Number(arg);
  switch(act){
    case 'home':case 'leave':toMenu();break;
    case 'watchSound':quiet=!quiet;sound.start();sound.volume(!quiet);
      witness.querySelector('[data-act="watchSound"]').textContent=quiet?'Вернуть звук':'Без звука';break;
    case 'watchPrev':tune(-1);break;
    case 'watchNext':tune(1);break;
    case 'watchExit':leaveWitness();break;
    case 'watchBack':witnessMode();break;
    case 'close':dismiss();break;
    case 'start':case 'retry':prepare();break;
    case 'enter':case 'resume':run();break;
    case 'network':form();break;
    case 'copy':copyInvitation();break;
    case 'join':case 'make':startNetwork(act);break;
    case 'launch':send({kind:'start'});break;
    case 'maps':showLayer('maps',ui.mapPicker(map));break;
    case 'modes':showLayer('modes',ui.modePicker(mode));break;
    case 'map':map=index;renderMenu();conceal();break;
    case 'mode':mode=index;renderMenu();conceal();break;
    case 'stats':showLayer('stats',ui.stats(profile));break;
    case 'settings':case 'guide':back=layer;showLayer(act,act==='guide'?ui.guide():ui.settings(cfg));break;
    case 'journal':openJournal();break;
    case 'tab':openJournal(index);break;
    case 'turn':openJournal(ui.flip(tab,index));break;
    case 'trace':notebook.clue=arg;marks[arg]=Number(value);openJournal(0,true);break;
    case 'file':notebook.file=index;openJournal(5,tab===5&&innerWidth>720);break;
    case 'filter':notebook.filter=!notebook.filter;openJournal(tab,true);break;
    case 'locate':notebook.room=null;notebook.zoom=Math.max(1.5,notebook.zoom);openJournal(1,true);break;
    case 'room':notebook.room=index;openJournal(1,true);break;
    case 'labels':case 'furniture':notebook[act]=notebook[act]===false;openJournal(1,true);break;
    case 'pin':{
      const pins=notebook.pins;
      if(pins.includes(index))pins.splice(pins.indexOf(index),1);else pins.push(index);
      openJournal(1,true);break;
    }
    case 'zoom':notebook.zoom=arg==='reset'?1:clamp(notebook.zoom+(arg==='in'?.5:-.5),1,2.5);openJournal(1,true);break;
    case 'call':case 'candle':action(act);run();break;
    case 'tool':action('select',index);run();break;
    case 'mark':notebook.clue=arg;marks[arg]=marks[arg]===1?-1:marks[arg]===-1?0:1;openJournal(0,true);break;
    case 'resetMarks':marks=Object.fromEntries(s.marks.map(k=>[k,1]));openJournal(0,true);break;
    case 'guess':choice=choice===index?null:index;notebook.file=index;action('guess',choice);openJournal(tab,true);break;
    case 'abandon':back='pause';showLayer('abandon',dialog('Оставить дело?','<p>Текущий выезд завершится без записи в архив.</p>',btn('close','Назад')+btn('home','Оставить','important')));break;
    case 'depart':
      if(s.phase!=='field'){run();return}
      action('exit');if(network&&layer==='exit')run();break;
  }
}
document.addEventListener('click',e=>{
  const item=e.target.closest('[data-act]');if(item&&!item.disabled)click(item.dataset.act);
});
panel.addEventListener('input',e=>{
  if(e.target.id==='fieldNote'){notebook.note=e.target.value;network?.annotate(marks,notebook);return}
  const a=e.target,key=a.dataset.opt;if(!key)return;
  cfg[key]=a.type==='checkbox'?a.checked:a.type==='range'?Number(a.value):a.value;
  if(a.type==='range')a.nextElementSibling.textContent=a.value;
  if(key==='volume'){sound.start();sound.volume(true);sound.sound(413,328,.16,.12);if(!network||!s)setTimeout(()=>{if(!playing())sound.volume(false)},220)}
  if(key==='render')view.resize();
  save('settings',cfg);
});
function look(dx,dy){
  if(!playing())return;
  if(gesture?.kind==='grip'){
    gesture.pull=clamp(gesture.pull+(dx*gesture.axis+dy)*.0048*cfg.sensitivity,-1,1);
    // Keep a free horizontal look while walking with a handle. Vertical travel
    // is reserved for the latch so the crosshair does not dive into the floor.
    yaw=(yaw+dx*.00175*cfg.sensitivity)%(Math.PI*2);
    return;
  }
  yaw=(yaw+dx*.0026*cfg.sensitivity)%(Math.PI*2);
  pitch=clamp(pitch-dy*.0026*cfg.sensitivity,-1.25,1.3);
}
function cycle(delta){
  if(!delta)return;
  const p=me();
  for(let k=1;k<=3;k++){
    const i=(p.slot+delta*k+3)%3;
    if(p.slots[i]!==null){action('select',i);return}
  }
  action('select',(p.slot+delta+3)%3);
}
document.addEventListener('keydown',e=>{
  const k=e.code;
  if(k==='F8'&&view?.check){
    e.preventDefault();if(e.repeat)return;
    if(e.shiftKey)view.check.fallback('Ручной режим');
    view.check.open=e.shiftKey||!view.check.open;view.check.show();return;
  }
  if(e.repeat&&['Escape','KeyJ','Tab','KeyM','KeyP'].includes(k))return;
  if(screenName==='watch'&&!layer&&['Escape','ArrowRight','ArrowLeft'].includes(k)){
    e.preventDefault();if(k==='Escape')leaveWitness();else tune(k==='ArrowLeft'?-1:1);return;
  }
  if(k==='Escape'){
    e.preventDefault();if(layer)dismiss();else if(playing())pause();return;
  }
  if(layer==='network'&&k==='Enter'&&e.target.id==='roomCode'){e.preventDefault();startNetwork('join');return}
  if(layer==='journal'&&e.target.id==='fieldNote')return;
  if(layer==='journal'&&['ArrowLeft','ArrowRight','PageUp','PageDown'].includes(k)){
    e.preventDefault();if(!e.repeat)openJournal(ui.flip(tab,['ArrowLeft','PageUp'].includes(k)?-1:1));return;
  }
  if(layer==='journal'&&e.target.tagName?.toLowerCase()==='rect'&&(k==='Enter'||k==='Space')){
    e.preventDefault();if(!e.repeat)click(e.target.dataset.act);return;
  }
  if(layer==='journal'&&k==='Tab'){
    const controls=panel.querySelectorAll('button:not([disabled]),textarea,[tabindex="0"]');
    const first=controls[0],last=controls[controls.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
    return;
  }
  if(layer==='journal'&&['KeyJ','KeyM'].includes(k)){
    e.preventDefault();if(k==='KeyJ'||tab===1)run();else openJournal(1);return;
  }
  if(!playing())return;
  if(e.metaKey||e.altKey||e.ctrlKey&&k!=='ControlLeft')return;
  if(!cfg.touch&&k==='KeyV'&&!e.repeat&&mouse.mode==='manual'){resetKeys();mouse.acquire();return}
  if(mouse.waiting&&!['KeyJ','KeyM','KeyP'].includes(k)){
    if(k==='Tab'){
      e.preventDefault();
      const target=document.activeElement===mouse.request||mouse.request.hidden?mouse.alternative:mouse.request;
      target.focus({preventScroll:true});
    }
    return;
  }
  if(['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault();
  keys[k]=true;if(e.repeat)return;
  if(/^Digit[123]$/.test(k))action('select',Number(k.slice(5))-1);
  const command={KeyF:'flash',KeyE:'use',KeyR:me().carry===null?'swing':'lower',KeyQ:'call',KeyG:'drop',KeyB:'candle',KeyX:'off',Space:'trigger'}[k];
  if(command)action(command);
  if(k==='KeyJ'||k==='Tab'||k==='KeyM')openJournal(k==='KeyJ'?0:k==='KeyM'?1:2);
  if(k==='KeyP')pause();
});
document.addEventListener('keyup',e=>{keys[e.code]=false});
canvas.addEventListener('wheel',e=>{if(playing()&&!mouse.waiting&&!gesture)cycle(Math.sign(e.deltaY))},{passive:true});
window.addEventListener('blur',()=>{resetKeys();if(playing())pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing())pause()});
el('touch').addEventListener('pointerdown',e=>{
  if(!playing())return;
  const btn=e.target.closest('[data-touch]');if(!btn)return;
  const cmd=btn.dataset.touch;
  if(cmd==='pause')pause();else if(cmd==='journal')openJournal();
  else if(cmd==='run'){touchRun=!touchRun;btn.classList.toggle('hold',touchRun)}
  else if(cmd==='crouch'){touchCrouch=!touchCrouch;btn.classList.toggle('hold',touchCrouch)}
  else if(cmd==='context')action(me().carry!=null||me().tool>=0?'drop':'swing');
  else if(cmd==='trigger'&&(me().carry!=null||canDrag(focus(l,s,{...me(),yaw,pitch})))){
    if(gesture)return;
    const id=e.pointerId;
    let x=e.clientX,y=e.clientY;
    btn.setPointerCapture(id);startGesture();
    const drag=ev=>{
      if(ev.pointerId!==id||gesture?.kind!=='grip')return;
      look((ev.clientX-x)*1.81,(ev.clientY-y)*1.81);x=ev.clientX;y=ev.clientY;
    };
    const finish=ev=>{
      if(ev.pointerId!==id)return;
      btn.removeEventListener('pointermove',drag);
      for(const type of ['pointerup','pointercancel','lostpointercapture'])btn.removeEventListener(type,finish);
      if(ev.type==='pointerup')endGesture();
      else if(gesture){gesture=null;action('cancel')}
    };
    btn.addEventListener('pointermove',drag);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])btn.addEventListener(type,finish);
  }
  else if(cmd==='next'||cmd==='prev')cycle(cmd==='next'?1:-1);else action(cmd);
});
const pad=el('pad'),right=el('look');
let touchPoint=null,padId=null;
function movePad(e){
  const r=pad.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.38),z=-(e.clientY-r.top-r.height/2)/(r.height*.38);
  const length=Math.max(1,Math.hypot(x,z));stick={x:x/length,z:z/length};
  pad.firstElementChild.style.transform='translate('+stick.x*35+'px,'+(-stick.z*35)+'px)';
}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);padId=e.pointerId;movePad(e)};
pad.onpointermove=e=>{if(e.pointerId===padId)movePad(e)};
pad.onlostpointercapture=()=>{padId=null;stick={x:0,z:0};pad.firstElementChild.style.transform=''};
right.onpointerdown=e=>{right.setPointerCapture(e.pointerId);touchPoint=e};
right.onpointermove=e=>{if(touchPoint?.pointerId===e.pointerId){look((e.clientX-touchPoint.clientX)*1.75,(e.clientY-touchPoint.clientY)*1.75);touchPoint=e}};
right.onlostpointercapture=()=>touchPoint=null;

function hudFrame(p){
  const r=l.roomAt(p),t=s.time,df=difficulty[s.mode],q=focus(l,s,{...p,yaw,pitch});
  const holding=p.carry===null?null:s.loose[p.carry];
  if(cfg.touch){
    const ctx=el('contextAction');ctx.hidden=!holding&&p.tool<0&&q?.kind!=='closet';
    ctx.textContent=holding||p.tool>=0?'Бросить':'Шкаф';el('touchTrigger').textContent=holding?'Замах':canDrag(q)?'Тянуть':'Прибор';
  }
  const danger=s.phase==='hunt'||s.phase==='grace';
  const lamp=p.light?'Налобный свет вкл.':'Налобный свет выкл.';
  const zone=l.arrival?.zone(p),area=zone==='van'?'Фургон':zone==='yard'?'Двор':l.rooms[r]?.name??'Вход';
  const locationId=zone==='van'?-2:zone?-1:r,setup=s.entryAt+df.setup;
  const outside=zone==='van'?'Пункт сбора':l.map.weather;
  paint('location','<strong>'+area+'</strong><span>'+lamp+' · '+(zone?outside:s.power?'Есть питание':'Нет питания')+'</span>');
  paint('clock','<b class="record">REC</b> '+ui.time(t)+' &nbsp; Улики: '+s.marks.length+
    (cfg.fps?' · '+Math.round(view.fps)+' FPS':'')+(cfg.touch||!cfg.tutorial||t>18?'':'<br><span>J Журнал &nbsp; M План &nbsp; Esc Меню</span>'));
  paint('phase',danger&&!cfg.tutorial?'':s.phase==='grace'?'ЗАМКИ ЗАКРЫТЫ  ·  '+Math.ceil(s.phaseUntil-t):s.phase==='hunt'?
    (s.figure?.stunned?'ПОТЕРЯЛ СЛЕД':'ОХОТА  ·  '+Math.ceil(s.phaseUntil-t)+' С'):s.entryAt===null?'Сборы':t<setup?'Подготовка  '+ui.time(Math.ceil(setup-t)):cfg.tutorial&&t<setup+7?'Подготовка окончена':'');
  el('phase').classList.toggle('urgent',danger&&cfg.tutorial);
  el('aim').classList.toggle('ready',!!q);el('slats').hidden=true;
  el('lens').classList.toggle('active',p.tool===4&&p.on);
  el('flash').className=cfg.soft?'':p.shot>t?'exposed':danger&&cfg.tutorial?'danger':'';
  el('prompt').classList.toggle('below',!!p.handle||['tap','loose','cupboard','drawer'].includes(q?.kind));
  const groundTarget=q?.kind==='book'||q?.kind==='key';
  paint('prompt',groundTarget&&pitch>-.21&&s.players.length>1?'':ui.prompt(q,s,p));
  paint('notice',p.notice?.until>t?esc(p.notice.msg):'');
  const c=Math.ceil(p.calm),en=Math.round(p.energy*100/3);
  paint('vitals','<div class="spread"><span>'+(p.cursed?'Проклятие':p.strained?'Темнота · Рассудок':'Рассудок')+'</span>'+c+'%</div>'+
    '<div class="track"><i style="width:'+c+'%;background:'+(c>50?'var(--mint)':'var(--red)')+'"></i></div>'+
    '<span>'+(p.tired?'Одышка':'Выносливость')+'</span><div class="track run"><i style="width:'+en+'%"></i></div>');
  if(holding){
    el('belt').classList.remove('open');
    paint('readout','<b>'+cargo[holding.type].name+'</b> '+(p.wind!=null?'Замах · '+Math.min(100,Math.round((s.time-p.wind)*100/.87))+'% · отпустите ЛКМ':cfg.touch?'В руке':'G · Бросить &nbsp; E · Поставить'));
    paint('hints',danger&&cfg.tutorial?'X — отключить приборы · Разорвите видимость':'');
    return;
  }
  paint('belt',ui.belt(p.slot,p.slots.map(id=>s.kit[id]?.tool??-1)));
  el('belt').classList.toggle('open',(slotTimer>t||cfg.tutorial&&t<4)&&!danger&&p.hidden===null);
  if(p.tool<0){
    const count=p.slots.filter(n=>n!==null).length;
    paint('readout','<b><i>'+(p.slot+1)+'</i>Пусто</b><span class="value">'+count+' / 3</span> '+(count?'1–3 · Выбрать':'E · Взять'));
    paint('hints',cfg.tutorial||p.hidden!==null||mouse.mode==='manual'?ui.hint(l,s,p,choice,mouse.mode==='manual'):'');
    return;
  }
  let extra='';
  if(!p.on&&p.tool<=4)extra='Выкл.';
  else extra=[p.temp===null||p.measured!==locationId?'Замер…':p.temp.toFixed(1)+' °C',
    p.meter+' / 5','',p.radio>t?p.reading:'87,6',p.film+' кадр.',s.items.dots?'На полу':'',s.items.book?'На полу':'',s.charges.ward,s.charges.sage,s.charges.salt][p.tool];
  const live=p.tool===0&&p.on;
  const mode=live?'Автозамер':p.tool<=2?p.on?'Выключить':'Включить':gear[p.tool][1];
  paint('readout','<b><i>'+(p.slot+1)+'</i>'+gear[p.tool][0]+'</b><span class="value">'+esc(extra)+'</span> '+(cfg.touch||live?'':'ЛКМ · ')+mode);
  paint('hints',cfg.tutorial||p.hidden!==null||mouse.mode==='manual'?ui.hint(l,s,p,choice,mouse.mode==='manual'):slotTimer>t?gear[p.tool][2]:'');
}
function frame(now){
  const elapsed=Math.min(.35,Math.max(.001,(now-previous)/1000)),dt=Math.min(.1,elapsed);previous=now;
  if(screenName==='home'){
    // A covered menu is a frozen background, not a second 3D scene.
    if(!layer&&!document.hidden&&now-menuFrame>42){view.menu(now*.001,map);menuFrame=now}
  }else if(screenName==='lost'&&s){
    finalFrame(now,dt);
  }else if(screenName==='watch'&&s){
    const q=tune();
    if(q){view.render(s,q,q.yaw,q.pitch,dt,true);if(!quiet)sound.frame(s,q,q.yaw,l)}
  }else if(screenName==='play'&&s&&!finished){
    const p=me();
    if(playing()&&!mouse.waiting){
      const speed=dt*1.92*cfg.sensitivity;
      yaw+=(+!!keys.ArrowRight-+!!keys.ArrowLeft)*speed;
      pitch=clamp(pitch+(+!!keys.ArrowUp-+!!keys.ArrowDown)*speed,-1.25,1.3);
    }
    if(network&&now-lastSend>42&&!p.left&&!p.dead){send({kind:'input',...currentInput()});lastSend=now}
    if(solo&&playing()){
      // Explicit overlays pause solo. Reacquiring the pointer on an otherwise live screen must not stop the clock.
      solo.setInput(uid,mouse.waiting?{yaw,pitch}:currentInput());acc+=elapsed;
      while(acc>=1/60){solo.step(1/60);acc-=1/60}
      evaluate();
    }
    if(screenName==='play'&&!finished&&(playing()||network||layer==='settings')){
      // Keep the simulation, input, clocks and sound live in a group, but
      // spend few frames on a scene obscured by the journal or recovery card.
      const obscured=network&&(layer||mouse.waiting);
      if(!obscured||now-lastScene>=205||s.phase!=='field'){
        view.render(s,p,yaw,pitch,dt,!!network);lastScene=now;
      }
      if(now-lastHud>=50){hudFrame(p);lastHud=now}
      if(!p.dead&&!p.left)sound.frame(s,p,yaw,l);
    }
  }
  requestAnimationFrame(frame);
}
function fatal(error){
  console.error(error);
  const detail=error?.message||String(error);
  showLayer('fatal',dialog('Не удалось открыть сцену','<p>Проверьте, что в браузере доступен WebGL 2 и включено аппаратное ускорение. Затем обновите вкладку.</p><p class="mono">'+esc(detail.slice(0,210))+'</p>', '',false,'',false));
}
try{
  // A guest can type while the atlas and models arrive. Joining is enabled
  // only after the renderer is ready so a fast host cannot beat initialization.
  const invite=onlineBuild?inviteCode(location.hash):'';
  if(invite){
    draftCode=invite;form();
    for(const b of panel.querySelectorAll('button'))b.disabled=true;
    const note=panel.querySelector('[role="alert"]');
    if(note)note.textContent='Загружаем снаряжение…';
  }
  await prepareArt(cfg.render==='low'||(cfg.render==='auto'&&navigator.deviceMemory&&navigator.deviceMemory<=4));
  view=new View(canvas,cfg);renderMenu();requestAnimationFrame(frame);
  if(onlineBuild){
    const previous=session();
    if(invite&&layer==='network'){
      for(const b of panel.querySelectorAll('button'))b.disabled=false;
      const note=panel.querySelector('[role="alert"]');
      if(note)note.textContent='';
    }else if(!invite&&previous)startNetwork('resume',previous);
    window.addEventListener('hashchange',()=>{
      const invite=inviteCode(location.hash);
      if(invite&&screenName==='home'&&!network){draftCode=invite;form()}
    });
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fatal(new Error('Контекст WebGL потерян.'))});
}catch(e){fatal(e)}
