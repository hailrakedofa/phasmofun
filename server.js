import {createServer} from 'node:http';
import {readFile,access} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {WebSocketServer} from 'ws';
import {Field} from './game/field.js';
import {protocol,validPacket,graceSeconds} from './game/protocol.js';

const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',
  woff2:'font/woff2',svg:'image/svg+xml',jpg:'image/jpeg',bin:'application/octet-stream',txt:'text/plain; charset=utf-8'};
const assets=new Set(['index.html','main.js','style.css','wave.svg','surfaces.jpg','relief.jpg','records.bin','folio.jpg','field-kit.bin','three-LICENSE.txt','ws-LICENSE.txt','ORIGIN.txt']);
for(const [family,weight] of [['oswald',600],['manrope',500],['ibm-plex-mono',500],['caveat',600],['neucha',400]]){
  for(const alphabet of ['latin','cyrillic'])assets.add(family+'-'+alphabet+'-'+weight+'-normal.woff2');
  assets.add(family+'-LICENSE.txt');
}
const send=(socket,v)=>{
  if(socket?.readyState!==1)return;
  if(socket.bufferedAmount>400000)return socket.terminate();
  socket.send(typeof v==='string'?v:JSON.stringify(v));
};
const roomCode=()=>randomBytes(8).toString('hex').toUpperCase();
const nameOf=x=>typeof x==='string'?x.replace(/[^\p{L}\p{N} ._-]/gu,'').trim().slice(0,16)||'Оператор':'Оператор';
export function publicOrigin(raw){
  if(!raw)return '';
  const url=new URL(raw);
  if(url.protocol!=='https:'||url.origin!==raw.replace(/\/$/,'')||url.pathname!=='/'||url.search||url.hash||url.username||url.password)
    throw new Error('PUBLIC_ORIGIN должен быть точным HTTPS origin без пути, ключей и масок.');
  if(url.hostname.includes('*'))throw new Error('Нужен точный хост');
  return url.origin;
}
export function configuration(env={}){
  const host=env.HOST||'127.0.0.1',origin=publicOrigin(env.PUBLIC_ORIGIN||env.RENDER_EXTERNAL_URL);
  const port=Number(env.PHASMO_PORT||env.PORT||47839);
  if(!Number.isInteger(port)||port<0||port>65535)throw new Error('Неверный PORT');
  if(!['127.0.0.1','0.0.0.0'].includes(host)||host==='0.0.0.0'&&!origin)throw new Error('Внешнему хосту нужен HTTPS origin.');
  return {host,port,origin};
}

export async function launch(port=47839,{host='127.0.0.1',origin='',graceMs=1000*graceSeconds}={}){
  ({host,port,origin}=configuration({HOST:host,PORT:String(port),PUBLIC_ORIGIN:origin}));
  const rooms=new Map(),now=()=>performance.now(),dist=new URL('./dist/v'+protocol+'/',import.meta.url);
  await access(new URL('main.js',dist));
  const expected=req=>{
    const authority=req.headers.host;
    if(origin)return origin==='https://'+authority?origin:null;
    return ['127.0.0.1','localhost'].some(h=>authority===h+':'+http.address().port)?'http://'+authority:null;
  };
  const http=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    const fail=()=>{res.writeHead(404);res.end()};
    if(!['GET','HEAD'].includes(req.method))return fail();
    if(req.url==='/healthz'){
      res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});res.end('ok\n');return;
    }
    const site=expected(req);
    if(!site||!req.url.startsWith('/'))return fail();
    const file=req.url.split('?')[0].slice(1)||'index.html';
    if(!assets.has(file))return fail();
    try{
      const data=await readFile(new URL(file,dist));
      res.writeHead(200,{'Content-Type':types[file.split('.').pop()],'Content-Length':data.byteLength,
        'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' "+site.replace(/^http/,'ws')+"; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"});
      res.end(req.method==='HEAD'?null:data);
    }catch{fail()}
  });
  const hub=new WebSocketServer({noServer:true,maxPayload:1536,perMessageDeflate:false});
  let upgrades=0;
  http.on('upgrade',(req,socket,head)=>{
    const site=expected(req);
    if(req.url!=='/air'||!site||req.headers.origin!==site||req.method!=='GET'||hub.clients.size>=96||++upgrades>42)
      return socket.destroy();
    hub.handleUpgrade(req,socket,head,c=>hub.emit('connection',c,req));
  });
  function broadcast(r,packet){
    const payload=JSON.stringify(packet);
    for(const slot of r.slots)send(slot.conn,payload);
  }
  const hostOf=r=>r.slots.find(slot=>slot.conn);
  function roster(r){
    broadcast(r,{kind:'lobby',code:r.code,map:r.map,mode:r.mode,host:hostOf(r)?.id,
      team:r.slots.map(({id,name,conn})=>({id,name,online:!!conn}))});
  }
  function publish(r){
    broadcast(r,{kind:'state',state:r.game.s});
    if(r.game.s.phase==='end'&&!r.finished)r.finished=now();
  }
  function remove(r,slot){
    r.slots=r.slots.filter(v=>v!==slot);
    if(!r.slots.length){rooms.delete(r.code);return}
    if(!r.game)roster(r);
    else{r.game.disconnect(slot.id);publish(r)}
  }
  function detach(c,leave=false){
    const r=c.room,slot=c.slot;
    c.room=c.slot=null;
    if(!r||slot?.conn!==c)return;
    slot.conn=null;
    if(leave||r.finished)return remove(r,slot);
    slot.until=now()+graceMs;
    if(!r.game){roster(r);return}
    const p=r.game.s.players.find(a=>a.id===slot.id);
    p.disconnect=true;r.game.cancel(p.id);
    r.game.setInput(p.id,{yaw:p.yaw,pitch:p.pitch});
    publish(r);
  }
  function admit(c,r,slot){
    // Refreshes can beat the previous tab's close. The opaque ticket replaces that socket, not the player.
    const old=slot.conn;
    if(old){old.room=old.slot=null;old.close(4001,'Replaced')}
    c.slot=slot;c.room=r;slot.conn=c;slot.until=0;
    send(c,{kind:'ticket',code:r.code,id:slot.id,key:slot.key});
    if(!r.game){roster(r);return}
    const p=r.game.s.players.find(a=>a.id===slot.id);
    r.game.cancel(p.id);
    p.disconnect=false;
    send(c,{kind:'start',state:r.game.s,resumed:true});
  }
  hub.on('connection',c=>{
    c.uid=randomBytes(8).toString('hex');c.lastInput=0;c.connected=now();
    c.quota=90;c.actions=18;c.attempts=6;c.alive=true;
    send(c,{kind:'hello',id:c.uid,protocol});
    c.on('error',()=>c.terminate());c.on('close',()=>detach(c));c.on('pong',()=>c.alive=true);
    c.on('message',(raw,binary)=>{
      if(c.readyState!==1)return;
      if(binary||--c.quota<0)return c.close(1008,'Packet limit');
      let p;try{p=JSON.parse(raw.toString())}catch{return c.close(1008,'Bad JSON')}
      if(!validPacket(p))return c.close(1008,'Invalid packet');
      const fail=message=>send(c,{kind:'error',message});
      if(!c.room){
        if(--c.attempts<0)return c.close(1008,'Join limit');
        let r;
        if(p.kind==='make'){
          if(rooms.size>=16)return fail('Слишком много открытых групп. Повторите позже.');
          let code=roomCode();while(rooms.has(code))code=roomCode();
          r={code,map:p.map??0,mode:p.mode??0,slots:[],created:now()};
          rooms.set(code,r);
        }else if(p.kind==='join'){
          r=rooms.get(p.code);
          if(!r||r.game||r.slots.length>=4)return fail('Группа не найдена, заполнена или уже в деле.');
        }else if(p.kind==='resume'){
          r=rooms.get(p.code);
          const slot=r?.slots.find(a=>a.key===p.key);
          if(!slot||!slot.conn&&slot.until<now())return fail('Сеанс завершён. Если сервер перезапустился, создайте новую группу.');
          return admit(c,r,slot);
        }else return;
        const slot={id:c.uid,name:nameOf(p.name),key:randomBytes(24).toString('hex')};
        r.slots.push(slot);admit(c,r,slot);return;
      }
      const r=c.room,id=c.slot.id;
      if(p.kind==='leave'){detach(c,true);return}
      if(!r.game&&p.kind==='start'&&c.slot===hostOf(r)){
        const team=r.slots.map(({id,name})=>({id,name}));
        r.game=new Field({map:r.map,mode:r.mode,team,arrival:true});
        r.lastFrame=now();r.remainder=0;r.nextUpdate=r.lastFrame;
        for(const a of r.game.s.players)a.disconnect=!r.slots.find(v=>v.id===a.id).conn;
        broadcast(r,{kind:'start',state:r.game.s});return;
      }
      if(!r.game||r.finished)return;
      if(p.kind==='input'){r.game.setInput(id,p);c.lastInput=now()}
      if(p.kind==='action'){
        if(p.act==='cancel'||--c.actions>=0)r.game.action(id,p.act,p.value);
        else if(p.act==='toss')r.game.cancel(id);
      }
    });
  });
  let frame=0;
  const ticker=setInterval(()=>{
    const t=now();frame++;
    if(frame%30===0){
      upgrades=0;
      for(const c of hub.clients){
        c.quota=90;c.actions=18;
        if(!c.room&&t-c.connected>18000)c.terminate();
        if(frame%600===0){
          if(!c.alive){c.terminate();continue}
          c.alive=false;if(c.readyState===1)c.ping();
        }
      }
    }
    for(const r of rooms.values()){
      for(const slot of r.slots)if(!slot.conn&&slot.until<t)remove(r,slot);
      if(!r.slots.length)continue;
      if((!r.game&&t-r.created>1800000)||(r.finished&&t-r.finished>120000)){
        rooms.delete(r.code);
        for(const slot of r.slots){const c=slot.conn;if(c){c.room=c.slot=null;c.close(4002,'Expired')}}
        continue;
      }
      if(!r.game||r.finished)continue;
      if(!hostOf(r)){r.lastFrame=t;continue}
      for(const {conn,id} of r.slots)if(!conn||t-conn.lastInput>500){
        r.game.cancel(id);const a=r.game.inputs[id];if(a){a.x=0;a.z=0;a.run=false}
      }
      // setInterval is only a wake-up signal. On a busy machine a nominal
      // 33 ms callback can be >45 ms; hazards and recovery still use full seconds.
      const elapsed=Math.min(300,Math.max(0,t-r.lastFrame));r.lastFrame=t;
      r.remainder+=elapsed*.03;
      while(r.remainder>=1&&r.game.s.phase!=='end'){r.game.step(1/30);r.remainder--}
      if(t>=r.nextUpdate||r.game.s.phase==='end'){
        publish(r);r.nextUpdate=Math.max(t,r.nextUpdate+1000/15);
      }
    }
  },1000/30);
  try{await new Promise((resolve,reject)=>{http.once('error',reject);http.listen(port,host,resolve)})}
  catch(e){clearInterval(ticker);throw e}
  return {port:http.address().port,close:async()=>{
    clearInterval(ticker);for(const c of hub.clients)c.terminate();hub.close();
    await new Promise(resolve=>http.close(resolve));
  }};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const config=configuration(process.env);
    if(!process.argv.includes('--serve'))await (await import('./build.js')).compile();
    const running=await launch(config.port,config);
    console.log('Мёртвый эфир  /  '+(config.origin||'http://127.0.0.1:'+running.port)+'/  ·  Ctrl+C для остановки');
    process.once('SIGTERM',()=>running.close());
  }catch(err){
    console.error(err.code==='EADDRINUSE'?'Порт занят. В PowerShell: $env:PHASMO_PORT="47840"; npm.cmd start':err);
    process.exitCode=1;
  }
}
