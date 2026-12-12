import {protocol,socketURL,roomRE,ticketRE,graceSeconds} from '../game/protocol.js';

const storageKey='air.expedition.v3';
export const onlineBuild=typeof __SOLO_BUILD__==='undefined'||!__SOLO_BUILD__;
export function session(){
  try{
    const item=JSON.parse(sessionStorage.getItem(storageKey));
    if(item&&roomRE.test(item.code)&&ticketRE.test(item.key))return item;
  }catch{}
  return null;
}
export function saveSession(value){
  try{
    if(value)sessionStorage.setItem(storageKey,JSON.stringify(value));
    else sessionStorage.removeItem(storageKey);
  }catch{}
}
export class Relay{
  constructor(origin,onPacket,retry,error,Socket=WebSocket){
    this.url=socketURL(origin);this.receive=onPacket;this.retry=retry;this.error=error;
    this.Socket=Socket;this.ticket=null;this.stopped=false;
  }
  get readyState(){return this.ws?.readyState}
  send(raw){if(this.ws?.readyState===1)this.ws.send(raw)}
  connect(request,previous=null){
    if(this.stopped)return;
    if(previous)this.ticket=previous;
    const ws=this.ws=new this.Socket(this.url);
    const timeout=setTimeout(()=>ws.close(),10500);
    ws.onmessage=e=>{
      if(this.ws!==ws||this.stopped)return;
      const p=JSON.parse(e.data);
      if(p.kind==='hello'){
        if(p.protocol!==protocol)return this.fail('Версии игры и сервера отличаются. Обновите вкладку. Для локальной группы перезапустите сервер.');
        this.send(JSON.stringify(this.ticket?{kind:'resume',code:this.ticket.code,key:this.ticket.key}:request));
      }else if(p.kind==='ticket'){
        clearTimeout(timeout);this.since=0;this.attempt=0;
        this.ticket={...this.ticket,code:p.code,key:p.key,id:p.id};
        saveSession(this.ticket);
      }else if(p.kind==='error'&&this.ticket)return this.fail(p.message);
      this.receive(p);
    };
    ws.onclose=e=>{
      clearTimeout(timeout);
      if(this.ws!==ws||this.stopped)return;
      if(e.code===4001)return this.fail('Выезд открыт в другой вкладке.');
      if(e.code===4002)return this.fail('Срок действия группы истёк.');
      if(e.code===1008)return this.fail('Слишком много команд или неверный формат связи.');
      if(!this.ticket)return this.fail('Нет связи с игровым сервером. Обновите страницу и повторите подключение.');
      this.since ||= Date.now();
      const remaining=graceSeconds-Math.floor((Date.now()-this.since)/1000);
      if(remaining<=0)return this.fail('Время повторного входа истекло. Создайте новую группу.');
      this.retry(remaining);
      this.timer=setTimeout(()=>this.connect(),Math.min(4000,440*2**(this.attempt||0)));
      this.attempt=(this.attempt||0)+1;
    };
  }
  annotate(marks,opt){
    if(!this.ticket)return;
    this.ticket.memo={marks,pins:opt.pins,note:opt.note};saveSession(this.ticket);
  }
  fail(message){this.close(false);this.error(message)}
  close(leave=true){
    if(this.stopped)return;
    if(leave&&this.ws?.readyState===1)this.send(JSON.stringify({kind:'leave'}));
    this.stopped=true;clearTimeout(this.timer);this.ws?.close();
    this.ticket=null;saveSession(null);
  }
}
