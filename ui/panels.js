import {mapSvg,mapPage} from './plan.js';
import {cargo} from '../game/house.js';
export {mapSvg,mapStatus} from './plan.js';
import {clues,gear,archive,byId,assignments,difficulty,fits} from '../game/rules.js';
import {level,maps,size} from '../game/map.js';
import {lit,powered} from '../game/field.js';
export const esc=text=>String(text).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[k]);
export const two=n=>String(Math.floor(n)).padStart(2,'0');
export const time=t=>two(t/60)+':'+two(t%60);
const glyphs={
  arrow:'M4 12h16m-6-6 6 6-6 6',right:'m9 5 7 7-7 7',
  map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
  meter:'M3 18v-3m5 3v-6m5 6V9m5 9V5',
  book:'M12 6q-5-4-10-2v15q5-2 10 2 5-4 10-2V4q-5-2-10 2v15',
  prefs:'M3 6h6m4 0h8M3 18h11m4 0h3M3 12h2m4 0h12M9 4h4v4H9zM5 10h4v4H5zM14 16h4v4h-4z',
  people:'M4 21v-3a6 6 0 0112 0v3M10 11a4 4 0 110-8 4 4 0 010 8M16 4a4 4 0 010 7m2 3q4 2 3 7',
  wave:'M1 12h3l2-6 3 13 3-16 3 17 3-13 2 5h3'
};
export const icon=k=>'<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="'+glyphs[k]+'"/></svg>';
export const btn=(a,text,cl='')=>'<button type="button" data-act="'+a+'" class="btn '+cl+'">'+text+'</button>';
export function dialog(title,content,foot='',wide=false,tabs='',close=true){
  return '<section class="dialog '+(wide?'wide':'')+'" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><div class="top"><h2>'+title+'</h2>'+
    (close?'<button data-act="close" class="close" aria-label="Закрыть">ESC ×</button>':'')+'</div>'+tabs+'<div class="inner">'+content+'</div>'+
    (foot?'<div class="bottom">'+foot+'</div>':'')+'</section>';
}
export function home(map,mode,prof,soloOnly=false){
  const m=maps[map],d=difficulty[mode],rank=1+Math.floor(prof.xp/500);
  return `<section class="shell">
    <header class="bar">
      <div class="brand"><img src="./wave.svg" alt="">Полевой радиоархив</div>
      <div class="row"><span class="thin">Ранг ${two(rank)} · ${prof.xp} XP</span><button data-act="settings" aria-label="Настройки">${icon('prefs')} <span class="settingsText">Настройки</span></button></div>
    </header>
    <div class="title">
      <div class="title-block">
        <h1>Мёртвый <span>эфир</span></h1>
      </div>
      <div class="route">
        <div class="case-id">Заявка № ${String(prof.count+1).padStart(3,'0')}<span></span>${m.time}</div>
        <button class="pick" data-act="maps"><span class="label">Объект</span><b>${m.name}</b>${icon('right')}</button>
        <button class="pick" data-act="modes"><span class="label">Сложность</span><b>${d.name} <span class="thin mono">×${d.mult}</span></b>${icon('right')}</button>
        <p>${m.lore}</p>
      </div>
      <div class="btns">${btn('start','Начать дело '+icon('arrow'),'main')}${soloOnly?'':btn('network',icon('people')+' Группа')}</div>
    </div>
    <footer class="foot"><div class="row"><button data-act="guide">${icon('book')} Как играть</button><button data-act="stats">Архив дел</button></div>
    <span class="stamp">${m.place} &nbsp; / &nbsp; ${m.weather} &nbsp; / &nbsp; ${m.year}</span></footer>
  </section>`;
}
// Line icons share silhouettes with the physical equipment; the numbered shortcuts never move.
const instruments=[
  'M10 4a2 2 0 014 0v9a4 4 0 11-4 0zM12 8v9M17 6h3m-3 4h2',
  'M5 4h14v16H5zM8 7v2m4-2v2m4-2v2M8 14h8m-8 3h5',
  'M8 2h8l1 4-2 4v11H9V10L7 6zM8 6h8M9 10h6m-4 4h2',
  'M6 9h12v13H6zM9 3v6m6-2v2M9 12h6m-6 4h1m2 0h1m2 0h1m-7 3h4',
  'M3 6h12v13H3zM15 11l6-4v11l-6-4M6 10h5',
  'M3 11h18v8H3zM8 11V8a4 4 0 018 0v3M7 15h1m4 0h5',
  'M12 6q-5-3-10-2v15q5-1 10 2 5-3 10-2V4q-5-1-10 2v15',
  'M12 2l9 6-3 11H6L3 8zM12 2v18M3 8l15 11M6 19L21 8',
  'M8 6l4 14 4-14-4 2zM8 13h8M10 4L8 2m6 2 2-2',
  'M8 5h8l1 4v12H7V9zM8 9h8M9 2h6m-5 12h4m-4 3h4'
];
export const belt=(selected,slots=gear.map((_,i)=>i))=>slots.map((tool,i)=>{
  const name=gear[tool]?.[0]||'Свободно',d=instruments[tool]||'M6 12h12';
  return '<span title="'+name+'" class="'+(selected===i?'sel':'')+'"><svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="'+d+'"/></svg>'+(i+1)%10+'</span>';
}).join('');
export function mapPicker(map){
  return dialog('Выберите объект',maps.map((m,i)=>`<button class="choice ${map===i?'selected':''}" data-act="map:${i}" aria-pressed="${map===i}"><span class="map-icon">${mapSvg(level(i))}</span>
    <span><h3>${m.name}</h3><p>${m.place}</p><small>${m.weather} · ${m.names.length} комнат · ${m.year}</small></span></button>`).join(''));
}
export function modePicker(mode){
  return dialog('Условия дела',difficulty.map((d,i)=>`<button class="choice ${mode===i?'selected':''}" data-act="mode:${i}" aria-pressed="${mode===i}">
    <span class="mult">×${d.mult}</span><span><h3>${d.name}</h3><p>${d.desc}</p><small>Улик: ${d.limit} · Подготовка: ${d.setup} с · Фора: ${d.grace} с</small></span></button>`).join(''));
}
export function settings(opt){
  const sliders=[['volume','Громкость',0,1,.05],['brightness','Яркость',.65,1.7,.01],['sensitivity','Чувствительность',.25,2.5,.05],['fov','Угол обзора',55,92,1]];
  const toggles=[['soft','Меньше вспышек и тряски'],['fps','Показывать FPS'],['tutorial','Полевые подсказки'],['touch','Экранное управление']];
  const row=(label,el)=>'<label class="control"><span>'+label+'</span>'+el+'</label>';
  return dialog('Настройки','<div class="eyebrow">Звук и камера</div>'+sliders.map(([key,name,min,max,step])=>row(name,`<div><input aria-label="${name}" data-opt="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${opt[key]}"><output>${opt[key]}</output></div>`)).join('')+
   row('Графика',`<select aria-label="Графика" data-opt="render">${[['auto','Авто'],['high','Высокое'],['low','Экономное']].map(([v,n])=>'<option value="'+v+'" '+(opt.render===v?'selected':'')+'>'+n+'</option>').join('')}</select>`)+
   '<div class="eyebrow group-heading">Комфорт</div>'+toggles.map(([key,name])=>row(name,'<input type="checkbox" data-opt="'+key+'" '+(opt[key]?'checked':'')+'>')).join(''),
   '<small>Экономный режим: без динамических теней. Качество текстур изменится после обновления вкладки.</small>'+btn('close','Готово','main'));
}
const basics=`<h3>Вернитесь с версией</h3>
<p>Найдите источник помех, подтвердите улики и выберите сущность в журнале. Чтобы закончить дело, вернитесь к пульту выезда в фургоне и нажмите E.</p>
<div class="divider"></div><h3>Первая проверка</h3>
<p>Выберите до трёх предметов на стойке в фургоне. Наведите прицел и нажмите E. Налобный фонарь (F) уже на вас и не занимает слот. Начните с термометра, измерителя ЭМП и планшета.</p>
<p>ЛКМ включает термометр. Первый результат через 1,5 с, затем автоматические отсчёты дважды в секунду. В холодной комнате оставьте планшет на E и вернитесь за сеткой. Включённый ЭМП можно бросить на G: он продолжит реагировать там, где упал. УФ-след ищите на выключателе.</p>
<div class="divider"></div><h3>Явление или охота?</h3>
<p>Шёпот, движение двери и помехи ещё не означают погоню. При обычном явлении можно потерять рассудок, но не жизнь. Если защёлкнулся выход, бегите сразу: сначала слышно присутствие, потом шаги. За стеной звук глуше.</p>
<p>Бегите за угол, нажмите X, чтобы полностью погасить электронику, и откройте шкаф. Зайдите внутрь и закройте обе дверцы. Не оставляйте щель. Если вас заметили на входе или услышали внутри, дверцы могут открыть. Не бегите к выходу до отбоя. Всевидящий находит даже в укрытии: медленно обводите его вокруг комнат.</p>
<p>Если вас настигли, камера переключится на живых операторов. Стрелки меняют канал; дождитесь выезда группы для общего отчёта.</p>
<p>Свет в комнате сохраняет рассудок. В долгой темноте он убывает быстрее, особенно с включёнными приборами. Щиток, укрытия и опасная архивная лента отмечены на плане. Печать предотвращает охоту поблизости, полынь сбивает погоню, соль помогает узнать путь.</p>`;
const controls=[['W A S D','Движение'],['Мышь / стрелки','Осмотр. Без захвата мыши зажмите правую кнопку и тяните.'],['V','Повторить захват после игры с ПКМ. При отказе браузера нажмите «Вернуть обзор мышью».'],['Shift / C','Бег / присесть'],['E / R','E — взять предмет или взаимодействовать. Наведите на свободную поверхность и нажмите E, чтобы поставить. R — опустить вещь или открыть шкаф.'],['ЛКМ на ручке','Удерживайте и тяните вниз, чтобы открыть, вверх, чтобы закрыть. Можно идти, не отпуская ручку. Створки шкафа независимы. Зайдите в шкаф и закройте обе изнутри.'],['ЛКМ с вещью','Удерживайте для замаха, отпустите для броска. Пробел — обычный бросок. Шум слышат и другие.'],['F / X','Налобный свет / погасить всю электронику в руках и на поясе'],['1–3 / колесо','Выбрать слот / сменить предмет'],['ЛКМ / пробел','Использовать или включить прибор'],['G','Бросить предмет в руке. Работающие приборы не выключаются.'],['B','Поставить свечу (3 на группу) · свет сокращает потерю рассудка вдвое'],['Q','Позвать сущность за 4 единицы рассудка'],['J / M / Tab','Журнал / план / снаряжение'],['Esc / P','Пауза. В группе время идёт дальше.']];
const keyGuide=()=>controls.map(([k,txt])=>'<div class="check"><kbd>'+k+'</kbd><span>'+txt+'</span></div>').join('');
export function guide(){
  return dialog('Памятка оператора','<div class="board"><div>'+basics+'</div><div><h3>Управление</h3>'+keyGuide()+'<p class="note">На сенсорном экране двигайте обзор справа, ходите кругом слева. Настройки позволяют включить экранные кнопки вручную.</p></div></div>',
    '<small>Микрофон не нужен. Для направления звука лучше наушники.</small>'+btn('close','Понятно','main'),true);
}
export function lobbyForm(name,error='',code='',remote=false){
  const invited=!!code;
  return dialog(invited?'Приглашение в группу':'Игра в группе',`<p>${remote?'До четырёх участников. Поделитесь ссылкой на группу до старта дела.':'Сейчас сервер работает на этом компьютере. Для игры с другом через интернет откройте размещённую HTTPS-версию у обоих игроков.'}</p>
    <div class="divider"></div><label class="stack">Позывной<input id="nick" type="text" value="${esc(name)}" maxlength="16" autocomplete="off"></label>
    <div class="divider"></div><label for="roomCode" class="eyebrow">Код группы</label>
    <div class="btns"><input id="roomCode" type="text" value="${esc(code)}" placeholder="XXXX-XXXX-XXXX-XXXX" maxlength="22" autocomplete="off">${btn('join','Войти',invited?'main':'')}</div>
    <p class="note error" role="alert">${esc(error)}</p>`,
    '<small>Объект и сложность выбирает ведущий в меню.</small>'+btn('make','Создать группу',invited?'':'main'));
}
export function lobby(r,uid,invite='',remote=false){
  return dialog('Сбор группы',`<div class="eyebrow">${maps[r.map].name} · ${difficulty[r.mode].name} · ${r.team.length} / 4</div>
    <div class="invite-code">${r.code.match(/.{1,4}/g).join(' ')}</div>
    <label class="stack">${remote?'Приватная ссылка-приглашение':'Локальная ссылка · только этот компьютер'}<input id="inviteLink" type="text" readonly value="${esc(invite)}"></label>
    <div class="btns">${btn('copy','Копировать ссылку')}<small id="copyResult" role="status"></small></div>
    <p class="note">${remote?'Участник со ссылкой сможет войти до начала выезда. Передайте её только друзьям.':'Откройте ссылку в другом окне. Через интернет адрес 127.0.0.1 не откроется.'}</p>
    <div class="divider"></div>
    ${r.team.map(a=>'<div class="check">'+icon('people')+esc(a.name)+(a.id===uid?' · вы':'')+(a.id===r.host?' · ведущий':'')+(a.online===false?' · нет связи':'')+'</div>').join('')}
    <p class="note">Улики и цели общие. Версия и выезд у каждого свои. В группе паузы нет.</p>`,
    btn('leave','Покинуть')+(r.host===uid?btn('launch','Начать дело','main'):'<small>Ждём ведущего</small>'),false,'',false);
}
export function briefing(l,mode,goals){
  const m=l.map,d=difficulty[mode];
  return dialog('Дело № 0'+(maps.indexOf(m)+1)+'  /  '+m.name,`<div class="board"><div>${mapSvg(l,{open:l.doors.map(a=>a.arch),power:false,players:[],items:{},ritual:true})}
    <small>У — шкаф · Щ — щиток · Л — лента · К — кран</small></div>
    <div><p class="eyebrow">${m.time} · ${m.weather} · ${d.name}</p><div class="divider"></div>
    <h3>Найдите источник</h3><p>Возьмите до трёх приборов со стойки в фургоне (E). Начните с термометра. В самой холодной комнате ищите улики, отметьте версию в журнале J и вернитесь к пульту выезда.</p>
    <div class="divider"></div><h3>Дополнительные цели</h3>${goals.map(k=>'<div class="check">○ '+assignments[k][0]+'</div>').join('')}</div></div>`,
    '<small>WASD — идти · E — действие · X — погасить приборы · Esc — пауза</small>'+btn('enter','Войти '+icon('arrow'),'main'),true,'',false);
}
export const pages=[[0,'Улики'],[5,'Сущности'],[1,'Карта'],[3,'Дело'],[2,'Приборы'],[4,'Клавиши']];
export function flip(tab,dir){
  const page=pages.findIndex(v=>v[0]===tab);
  return pages[(page+dir+pages.length)%pages.length][0];
}
const stamp=(n)=>String(n).padStart(2,'0');
const numbers=new Map(archive.map((a,i)=>[a.id,stamp(i+1)]));
const alphabet=[...archive].sort((a,b)=>a.name.localeCompare(b.name,'ru'));
function fitNote(t,marks,limit){
  if(!t)return '';
  if(fits(t,marks,limit))return 'Совпадает с отметками';
  for(const [k,v] of Object.entries(marks)){
    if(v===1&&!t.set.includes(k)&&!(t.id===20&&k==='o'))return 'Не оставляет: '+clues[k][0];
    if(v===-1&&((limit===3&&t.set.includes(k))||t.must===k||t.id===20&&k==='o'))return 'Ожидается: '+clues[k][0];
  }
  return 'Не совпадает с набором улик';
}
function evidence(s,marks,chosen,pool,opt){
  const df=difficulty[s.mode],selected=byId(chosen),note=clues[opt.clue||'f'];
  const rows=Object.entries(clues).map(([key,[label,desc]])=>{
    const mark=marks[key]||0,registered=s.marks.includes(key);
    const choices=[[1,'✓','Получена'],[-1,'×','Исключена'],[0,'?','Неизвестна']];
    return `<div class="trace-line ${mark===1?'positive':mark===-1?'negative':''}">
      <button class="trace-name" data-act="mark:${key}" title="${esc(desc)}" aria-label="${label}. ${choices.find(i=>i[0]===mark)[2]}. Сменить отметку"><span class="checkmark" aria-hidden="true">${mark===1?'✓':mark===-1?'×':''}</span><span>${label}</span>${registered?'<i>факт</i>':''}</button>
      ${choices.map(([v,text,name])=>'<button class="trace-toggle" data-act="trace:'+key+':'+v+'" aria-pressed="'+(v===mark)+'" aria-label="'+label+' · '+name+'" title="'+name+'">'+text+'</button>').join('')}
    </div>`;
  }).join('');
  return `<div class="spread-pages">
    <section>
      <div class="folio-kicker">Лист наблюдений <span>Факты: ${s.marks.length}</span></div>
      <header class="page-head"><h3>Улики</h3><button data-act="resetMarks">Вернуть факты</button></header>
      <div class="trace-list">${rows}</div>
      <p class="folio-note">✓ Есть &nbsp; × Исключена &nbsp; ? Не проверена</p>
      <p class="trace-tip"><b>${note[0]}.</b> ${note[1]}</p>
      <p class="folio-note">Обычно улик: ${df.limit}. ${df.limit===2?'Одна скрыта. ':''}У Подголоска бывает лишний огонёк.</p>
    </section>
    <section>
      <div class="folio-kicker">Сводка по делу <span>${df.name}</span></div>
      <header class="page-head"><h3>Сущности <small aria-live="polite">${pool.length} / ${archive.length}</small></h3><button data-act="filter" aria-pressed="${!!opt.filter}">${opt.filter?'Все имена':'Только возможные'}</button></header>
      ${!pool.length?'<p class="conflict">Нет совпадений. Проверьте исключения или верните подтверждённые факты.</p>':''}
      <div class="names-grid">${alphabet.filter(t=>!opt.filter||pool.includes(t)).map(t=>`<button data-act="guess:${t.id}" aria-pressed="${chosen===t.id}" class="${pool.includes(t)?'':'ruled-out'}" title="Записать версию: ${t.name}"><i>${numbers.get(t.id)}</i><span>${t.name}</span></button>`).join('')}</div>
      <div class="hypothesis">
        ${selected?`<div><b>${selected.name}</b><p class="${pool.includes(selected)?'':'conflict'}">${fitNote(selected,marks,df.limit)}</p></div><button data-act="file:${selected.id}">Досье ↗</button>`:
          '<p>Обведите имя, чтобы записать версию.</p><button data-act="tab:5">Досье ↗</button>'}
      </div>
    </section>
  </div>`;
}
function dossier(s,marks,chosen,pool,opt){
  const entries=opt.filter&&pool.length?alphabet.filter(t=>pool.includes(t)):alphabet;
  const t=entries.find(v=>v.id===(opt.file??chosen))||entries[0],n=entries.indexOf(t);
  const adjacent=dir=>entries[(n+dir+entries.length)%entries.length].id;
  return `<div class="spread-pages profiles">
    <section class="directory">
      <div class="folio-kicker">Реестр явлений · А — Я</div>
      <header class="page-head"><h3>Сущности</h3><button data-act="filter" aria-pressed="${!!opt.filter}">${opt.filter?'Все имена':'Только возможные'}</button></header>
      <div class="names-grid">${entries.map(a=>`<button data-act="file:${a.id}" aria-pressed="${t.id===a.id}" class="${pool.includes(a)?'':'ruled-out'}"><i>${numbers.get(a.id)}</i><span>${a.name}</span></button>`).join('')}</div>
      ${pool.length?'':'<p class="conflict">Нет совпадений. Показан полный архив.</p>'}
    </section>
    <article class="file-page">
      <div class="folio-kicker">Полевой радиоархив <span>Досье № ${numbers.get(t.id)}</span></div>
      <header class="page-head"><h3>${t.name}</h3><div><button data-act="file:${adjacent(-1)}" aria-label="Предыдущее досье">←</button><button data-act="file:${adjacent(1)}" aria-label="Следующее досье">→</button></div></header>
      <p class="file-note">${t.note}</p>
      <h4>Признаки и инструменты</h4>
      ${[...t.set+(t.id===20?'o':'')].map(k=>`<p class="file-proof"><i>${marks[k]===1?'✓':marks[k]===-1?'×':'?'}</i><span><b>${clues[k][0]}</b>${k===t.must?' · обязательная':t.id===20&&k==='o'?' · дополнительная':''}<small>${clues[k][1]}</small></span></p>`).join('')}
      <div class="hypothesis"><p class="${pool.includes(t)?'':'conflict'}">${fitNote(t,marks,difficulty[s.mode].limit)}</p><button data-act="guess:${t.id}" aria-pressed="${chosen===t.id}">${chosen===t.id?'✓ Выбрана · снять':'Записать версию'}</button></div>
    </article>
  </div>`;
}
export function casePage(l,s,p,chosen,opt){
  const df=difficulty[s.mode];
  return `<div class="spread-pages">
    <section><div class="folio-kicker">Выезд · ${df.name} ×${df.mult}</div><header class="page-head"><h3>${l.map.name}</h3><b>${time(s.time)}</b></header>
      <p>${l.map.lore}</p>
      <h4>Цели</h4>
      ${[...s.goals,'key'].map(k=>'<div class="case-line '+(s.done.includes(k)?'done':'')+'"><span>'+(s.done.includes(k)?'✓':'○')+' '+assignments[k][0]+'</span><b>+'+(k==='key'&&l.map.medium?35:assignments[k][1])+'</b></div>').join('')}
      <p class="folio-note">Ищите золотистый ключ на полу. Полный отчёт требует правильной версии, всех улик, заданий и ключа.</p>
      <div class="hypothesis"><p>Версия: <b>${byId(chosen)?.name||'не выбрана'}</b></p><button data-act="tab:0">Сверить ↗</button></div>
    </section>
    <section><div class="folio-kicker">Группа · Охот: ${s.hunts}</div><header class="page-head"><h3>Операторы</h3><button data-act="tab:1">Карта ↗</button></header>
      ${s.players.map((a,i)=>'<div class="case-line"><span>'+(i+1)+'. '+esc(a.name)+(a.id===p.id?' · вы':'')+'</span><b>'+(a.left?'Вышел':a.dead?'Потерян':a.disconnect?'Нет связи':Math.ceil(a.calm)+'% · '+(l.rooms[l.roomAt(a)]?.name??(l.arrival?.zone(a)==='van'?'Фургон':'Двор')))+'</b></div>').join('')}
      <p class="folio-note">Свечи: ${s.charges.candle} · Соль: ${s.charges.salt} · Полынь: ${s.charges.sage}</p>
      <label for="fieldNote"><h4>Мои записи</h4></label>
      <textarea id="fieldNote" maxlength="600" rows="5" placeholder="Время стука, реакция на соль, показания…">${esc(opt.note||'')}</textarea>
      <p class="folio-note">Только для этого выезда. Записи не отправляются группе.</p>
    </section>
  </div>`;
}
export function journal(l,s,p,marks,tab,chosen,net,opt={}){
  const pool=archive.filter(t=>fits(t,marks,difficulty[s.mode].limit)),i=pages.findIndex(v=>v[0]===tab);
  let body='';
  if(tab===0)body=evidence(s,marks,chosen,pool,opt);
  if(tab===1)body=mapPage(l,s,p,opt);
  if(tab===2){
    const slots=p.slots||[],used=slots.filter(n=>n!==null).length;
    body='<div class="page-head"><h3>Снаряжение · '+used+' / 3</h3><div><button data-act="candle">Свеча · B · '+s.charges.candle+'</button><button data-act="call">Позвать · Q · −4</button></div></div>'+
      '<p class="folio-note">E — взять со стойки или установить на свободной поверхности. G — бросить. 1–3 — выбрать слот.</p><div class="equipment">'+
      gear.map(([title,action,desc],j)=>{
        const n=slots.findIndex(id=>s.kit?.[id]?.tool===j),items=s.kit?.filter(q=>q.tool===j)||[];
        const where=items.some(q=>q.place==='rack')?'Стойка':items.some(q=>q.place==='slot')?'У напарника':'На объекте';
        const key=n<0?'disabled':'data-act="tool:'+n+'"';
        return '<button class="'+(p.tool===j?'selected':'')+'" '+key+' aria-pressed="'+(p.tool===j)+'"><kbd>'+(n<0?where:n+1)+
          '</kbd> <svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="'+instruments[j]+'"/></svg> '+title+'<p>'+desc+'</p></button>';
      }).join('')+'</div>';
  }
  if(tab===3)body=casePage(l,s,p,chosen,opt);
  if(tab===4)body='<div class="page-head"><h3>Управление</h3></div><div class="keys-list">'+keyGuide()+'</div>';
  if(tab===5)body=dossier(s,marks,chosen,pool,opt);
  return `<section class="dialog folio ${opt.soft?'soft':''}" role="dialog" aria-modal="true" aria-label="Полевой журнал">
    <nav class="file-tabs" aria-label="Разделы журнала">${pages.map(([id,name])=>'<button aria-pressed="'+(id===tab)+'" data-act="tab:'+id+'">'+name+'</button>').join('')}<button class="close" data-act="close" aria-label="Закрыть журнал">Esc ×</button></nav>
    <div class="inner leaf-${tab}">${body}</div>
    ${[0,3,5].includes(tab)?'<div aria-hidden="true" class="stitch"></div>':''}
    <footer class="folio-foot"><div><button data-act="turn:-1" aria-label="Предыдущий раздел">←</button><span>${stamp(i+1)} / 06</span><button data-act="turn:1" aria-label="Следующий раздел">→</button></div>
      <span class="clock-flag">${net?'Время идёт':'Пауза'}</span>
      <span class="verdict" aria-live="polite">Версия: <b>${byId(chosen)?.name||'—'}</b></span>
      <button data-act="resume" aria-label="Вернуться к игре">К игре</button>
    </footer>
  </section>`;
}
export function report(l,s,p){
  const r=s.reports[p.id],a=byId(r.actual),name=byId(p.choice)?.name||'Без версии';
  const result=p.dead?'Связь потеряна':r.perfect?'Полный отчёт':r.right?'Версия подтверждена':'Источник не опознан';
  return dialog(result,`<p class="eyebrow">${l.map.name} · ${time(s.time)} · Охот: ${s.hunts}</p><div class="divider"></div>
    ${p.loss?'<p class="note">Контакт · '+time(p.loss.at)+' · '+l.rooms[l.roomAt(p)].name+'. '+
      (({view:'Вас заметили. Уйдите за угол и смените направление.',live:'Сигнал прибора выдал позицию. Перед укрытием нажмите X.',voice:'Голос или радио выдали позицию. В погоне соблюдайте тишину.',stride:'Были слышны шаги. Перейдите на шаг в приседе.'})[p.loss.why]||'Дистанция стала слишком мала. Закройте путь и смените направление.')+'</p>':''}
    <div class="card"><h3>${a.name} · ${l.rooms[r.home].name}</h3><p>${a.note}</p>
    <small>${r.traces.map(k=>(s.marks.includes(k)?'✓ ':'○ ')+clues[k][0]).join(' · ')}</small></div>
    <p class="note">Ваша версия: ${name}. ${p.dead?'Награда за выезд потеряна.':''}</p><div class="divider"></div>
    <div class="ledger"><span>Опознание</span><b>${r.main}</b><span>Дополнительные цели</span><b>${r.extra}</b><span>Премия за дело</span><b>${r.bonus}</b>
    <span>Множитель</span><b>×${difficulty[s.mode].mult}</b><span>Ключ архива</span><b>${r.key}</b></div>
    <div class="divider"></div><div class="spread"><span>Зачислено</span><b class="totals">${r.xp} XP</b></div>`,
    btn('home','В архив')+btn('retry','Новое дело соло','main'),false,'',false);
}
export function stats(prof){
  const row=(name,n)=>'<span>'+name+'</span><b>'+n+'</b>';
  return dialog('Архив дел','<div class="ledger">'+row('Ранг',1+Math.floor(prof.xp/500))+row('Опыт',prof.xp+' XP')+row('Завершено',prof.count)+row('Верных опознаний с выездом',prof.wins)+row('Потеряно операторов',prof.deaths)+row('Полных отчётов',prof.perfect)+'</div><div class="divider"></div>'+
    (prof.history.length?prof.history.map(v=>'<div class="check">'+esc(v.name)+'<span class="mono">'+esc(v.result)+'</span></div>').join(''):'<p>Здесь появятся результаты ваших экспедиций.</p>')+
    '<p class="note">До следующего ранга: '+(500-prof.xp%500)+' XP. Прогресс хранится в этом браузере.</p>');
}
export function prompt(q,s,p){
  const h=p?.handle;
  if(h){
    const percent=h.kind==='drawer';
    return '<kbd>ЛКМ</kbd> '+(h.blocked?'Упор':percent?'Ход':h.kind==='door'?'Дверь':h.part?'Правая':'Левая')+' · '+
      Math.round(h.value*(percent?100:89))+(percent?'%':'°')+' · ↓ открыть ↑ закрыть';
  }
  if(!q)return p?.carry!=null||p?.tool>=0&&p?.slots?'<kbd>E</kbd> Поставить · <kbd>G</kbd> Бросить':'';
  if(q.kind==='kit'){
    const item=s.kit[q.id],title=gear[item.tool][0];
    const value=item.tool===1&&item.on?' · '+item.meter+' / 5':item.tool===0&&item.on&&item.temp!=null?' · '+item.temp.toFixed(1)+' °C':'';
    if(item.tool===6&&item.deployed&&s.items.book?.written&&!p.seen.includes('w'))return '<kbd>E</kbd> Прочитать планшет';
    if(p.slots.every(n=>n!==null))return title+value+' · 3 / 3 · <kbd>G</kbd> Бросить';
    return '<kbd>E</kbd> Взять · '+title+value;
  }
  if(q.kind==='loose')return p.slots?.every(n=>n!==null)?'3 / 3 · <kbd>G</kbd> Бросить':'<kbd>E</kbd> Взять · '+cargo[q.type].name;
  if(q.kind==='closet'){
    const f=s.wardrobes?.[q.id];
    const open=s.angles?.[f]?.some(n=>n>.03);
    return '<kbd>E</kbd> '+(q.inside?(open?'Закрыть изнутри':'Открыть и выйти'):(open?'Закрыть шкаф':'Открыть шкаф'))+
      (p?.carry!=null?'':' · <kbd>ЛКМ</kbd> тянуть створку');
  }
  if(['drawer','tap','cupboard'].includes(q.kind)){
    const state=s.fittings[q.id],what=q.kind==='drawer'?'ящик':q.kind==='tap'?'кран':'тумбу';
    return '<kbd>E</kbd> '+(state?'Закрыть ':'Открыть ')+what+
      (q.kind==='tap'||p?.carry!=null?'':' · <kbd>ЛКМ</kbd> тянуть');
  }
  if(q.kind==='door'&&q.exterior&&s.phase!=='field')return 'Вход заперт до конца охоты';
  const words={door:+s.open[q.id]>=.56?'Закрыть дверь':'Открыть дверь',light:s.lights[q.id]?'Погасить свет':'Включить свет',
    box:s.power?'Обесточить щиток':'Подать питание',closet:'Спрятаться',out:'Покинуть укрытие',key:'Забрать ключ архива',book:'Прочитать планшет',ritual:s.ritual?'Прослушать ленту · −24 рассудка':'Лента пуста',exit:s.phase==='field'?'Выезд и отчёт':'Выход заперт'};
  return '<kbd>E</kbd> '+words[q.kind]+(q.kind==='door'&&p?.carry==null?' · <kbd>ЛКМ</kbd> тянуть':'');
}
export function hint(l,s,p,chosen,freeLook){
  const zone=l.arrival?.zone(p);
  if(zone==='van')return chosen!==null?'Слева у выхода из фургона · E на пульте — закончить дело':p.slots?.every(n=>n===null)?'Справа на стойке · наведите на прибор и нажмите E':p.tool===0&&!p.on?'ЛКМ — включить термометр · WASD — выйти к дому':'1–3 — сменить прибор · E — поставить · G — бросить';
  if(zone==='yard')return s.phase!=='field'?'Вход заперт. Дождитесь отбоя у фургона.':chosen!==null?'Пульт выезда внутри фургона':'Наведите на створку · E — открыть или зажмите ЛКМ и потяните';
  if(p.inside!=null&&p.hidden===null)return 'Вы внутри · обе створки должны быть закрыты';
  if(p.hidden!==null)return powered(p)?'Вас слышно. X — погасить приборы':'Не двигайтесь до отбоя';
  if(s.phase==='grace'||s.phase==='hunt')return 'X — отключить приборы · Спрячьтесь в шкафу или разорвите видимость';
  if(freeLook)return 'ПКМ и движение — обзор · V — вернуть захват мыши';
  if(chosen!==null)return 'Вернитесь к пульту выезда в фургоне';
  if(s.marks.length>=difficulty[s.mode].limit)return 'J — выберите версию в журнале';
  if(p.eventSeen>s.time)return 'Явление · выход открыт. Отойдите, чтобы не потерять рассудок.';
  if(p.tool===0&&!p.on)return 'ЛКМ или пробел — включить термометр';
  if(p.tool===0&&p.temp!==null&&p.measured===l.roomAt(p)&&p.temp<6)return 'Холодно. Поставьте сетку и планшет, затем осмотрите комнату через оптику.';
  if(p.tool===0&&p.visited.length>1&&s.marks.length===0)return 'Сравните температуры в комнатах. Ищите показания ниже 6 °C.';
  if(!s.power&&s.time<40)return 'Щиток: '+l.rooms[l.map.box].name+' · M — план';
  if(s.time-(s.entryAt||0)<85)return gear[p.tool]?.[2]||'1–3 — слоты · E — взаимодействовать';
  return 'J — журнал · M — план · Tab — снаряжение';
}
