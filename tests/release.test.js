import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {request} from 'node:http';
import {parse} from 'yaml';
import {parseHTML} from 'linkedom';
import {build} from 'esbuild';
import WebSocket from 'ws';
import {launch,configuration,publicOrigin} from '../server.js';
import {inviteURL,inviteCode,socketURL,validPacket,protocol} from '../game/protocol.js';

const file=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const wait=async fn=>{
  const end=Date.now()+6000;
  while(!fn()&&Date.now()<end)await new Promise(r=>setTimeout(r,20));
  assert.ok(fn(),'Condition did not become true: '+String(fn));
};
test('portable Render config, static build contract, private invites and secure origin policy',async()=>{
  const {services}=parse(await file('render.yaml'));
  assert.equal(services.length,1);
  const service=services[0];
  assert.equal(service.plan,'free');assert.equal(service.numInstances,1);assert.equal(service.runtime,'node');
  assert.equal(service.healthCheckPath,'/healthz');assert.equal(service.startCommand,'node server.js --serve');
  assert.match(service.buildCommand,/npm ci --include=dev/);assert.equal(service.autoDeployTrigger,'off');
  assert.equal(configuration().host,'127.0.0.1');
  const env=Object.fromEntries(service.envVars.map(a=>[a.key,a.value]));
  const site='https://co-op.example.invalid';
  const config=configuration({...env,PORT:'10000',RENDER_EXTERNAL_URL:site});
  assert.deepEqual(config,{host:'0.0.0.0',port:10000,origin:site});
  assert.throws(()=>configuration({HOST:'0.0.0.0'}));
  for(const invalid of ['http://example.invalid',site+'/a','https://*.example.invalid',site+'?a=1','https://a:b@example.invalid'])assert.throws(()=>publicOrigin(invalid));
  const id='0123456789ABCDEF';
  const url=inviteURL(site+'/private?a=b#key=not-public',id);
  assert.equal(url,site+'/#room='+id);assert.equal(inviteCode(new URL(url).hash),id);
  assert.equal(inviteCode('#room=not-a-code'),'');
  assert.equal(socketURL(site),'wss://co-op.example.invalid/air');
  assert.equal(socketURL('http://127.0.0.1:10000'),'ws://127.0.0.1:10000/air');
  for(const bad of [null,[],{kind:'start',map:1},{kind:'action',act:'guess',value:24},
    {kind:'input',yaw:Infinity,x:0,z:0},{kind:'action',act:'use',value:15},{kind:'action',act:'select',value:3},
    {kind:'input',x:0,z:0,yaw:0,secret:'x'},{kind:'join',code:id,key:'bad'}])assert.equal(validPacket(bad),false);
  for(const value of [0,14])assert.equal(validPacket({kind:'action',act:'use',value}),true);
  assert.ok((await file('dist/v'+protocol+'/main.js')).includes('PF-GL2-02'));
});
test('real production origin over isolated loopback: exact Host, WSS policy and upgrade, schema rejection and admission limits',async t=>{
  const origin='https://co-op.example.invalid',host=new URL(origin).host;
  const server=await launch(0,{origin});
  t.after(()=>server.close());
  const http=authority=>new Promise((resolve,reject)=>{
    const req=request({host:'127.0.0.1',port:server.port,path:'/',headers:{Host:authority}},res=>{res.resume();resolve(res)});
    req.on('error',reject);req.end();
  });
  const addr='http://127.0.0.1:'+server.port,endpoint=socketURL(addr);
  assert.equal((await fetch(addr+'/healthz')).status,200);
  assert.equal((await http('unknown.invalid')).statusCode,404);
  const good=await http(host);
  assert.equal(good.statusCode,200);assert.match(good.headers['content-security-policy'],/wss:\/\/co-op\.example\.invalid/);
  for(const [h,o] of [[host,origin+'.evil.invalid'],['other.invalid',origin],[host,'http://'+host]]){
    const ws=new WebSocket(endpoint,{headers:{Host:h},origin:o});await once(ws,'error');ws.terminate();
  }
  for(const variant of ['bad','quota','join']){
    const ws=new WebSocket(endpoint,{headers:{Host:host},origin});
    const [greeting]=await once(ws,'message');assert.equal(JSON.parse(greeting).protocol,protocol);
    const ending=once(ws,'close');
    if(variant==='bad')ws.send(JSON.stringify({kind:'action',act:'use',id:'someone else'}));
    else if(variant==='quota'){
      ws.send(JSON.stringify({kind:'make'}));
      for(let i=0;i<210;i++)ws.send(JSON.stringify({kind:'input',x:0,z:0,yaw:0}));
    }else for(let i=0;i<8;i++)ws.send(JSON.stringify({kind:'join',code:'0123456789ABCDEF'}));
    assert.equal((await ending)[0],1008);
  }
});
test('restart loses ephemeral room and rejects previous resume ticket',async()=>{
  async function pair(){
    const server=await launch(0);const base='http://127.0.0.1:'+server.port;
    const ws=new WebSocket(socketURL(base),{origin:base});await once(ws,'message');
    return {ws,server};
  }
  const first=await pair();
  first.ws.send(JSON.stringify({kind:'make'}));
  const {code,key}=JSON.parse((await once(first.ws,'message'))[0]);
  await first.server.close();
  const next=await pair();
  try{
    next.ws.send(JSON.stringify({kind:'resume',code,key}));
    const response=JSON.parse((await once(next.ws,'message'))[0]);
    assert.equal(response.kind,'error');assert.doesNotMatch(JSON.stringify(response),new RegExp(key));
  }finally{await next.server.close()}
});

// Exercise real entry-point listeners, panels and network client. Only the WebGL view and art loader
// are substituted. This is a DOM/WS integration test, not a screenshot or a GPU benchmark.
test('client entry: buttons, page turns, evidence, personal notes, scaled map, copied invites and reconnect',async t=>{
  const server=await launch(0);t.after(()=>server.close());
  const origin='http://127.0.0.1:'+server.port;
  const {window,document}=parseHTML(await file('ui/index.html'));
  const db=new Map(),storage={getItem:k=>db.get(k)||null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
  const sockets=[];t.after(()=>{for(const ws of sockets)ws.terminate()});
  class Socket extends WebSocket {constructor(url){super(url,{origin});sockets.push(this)}}
  Object.assign(globalThis,{window,document,innerWidth:1366,innerHeight:768,localStorage:storage,sessionStorage:storage,
    matchMedia:()=>({matches:false}),requestAnimationFrame:()=>{},WebSocket:Socket,
    location:{origin,protocol:'http:',pathname:'/',hash:''},history:{replaceState(){}}});
  let copied='';
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{clipboard:{writeText:async url=>{copied=url}}}});
  const bundle=await build({entryPoints:['ui/main.js'],bundle:true,write:false,format:'esm',target:'es2022',
    plugins:[{name:'scene-stub',setup(b){
      b.onResolve({filter:/^\.\/(view|records)\.js$/},args=>({path:args.path,namespace:'mock'}));
      b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export async function prepareArt(){} export class View{ load(){} render(){} disposeField(){} resize(){} }'}));
    }}]});
  await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text+'\n//# sourceURL=entry-dom-test.mjs').toString('base64'));
  const find=k=>document.querySelector('[data-act="'+k+'"]');
  const press=k=>{const btn=find(k);assert.ok(btn,'No action '+k);btn.dispatchEvent(new window.Event('click',{bubbles:true}))};
  const key=code=>{const e=new window.Event('keydown',{bubbles:true});e.code=code;document.body.dispatchEvent(e)};
  const panel=document.getElementById('panel');
  press('start');press('enter');key('KeyJ');
  press('trace:f:1');press('trace:r:-1');assert.equal(find('trace:r:-1').getAttribute('aria-pressed'),'true');
  press('trace:r:0');press('guess:13');assert.match(panel.textContent,/Версия: Иней/);
  press('file:13');assert.ok(panel.querySelector('.file-note').textContent.includes('В холоде'));
  press('turn:1');assert.ok(panel.querySelector('#livePlan'));press('room:0');press('pin:0');
  const before=panel.querySelector('svg').getAttribute('viewBox');press('zoom:in');
  assert.notEqual(panel.querySelector('svg').getAttribute('viewBox'),before);
  press('tab:3');
  const note=document.getElementById('fieldNote');note.value='Холодно у двери';note.dispatchEvent(new window.Event('input',{bubbles:true}));
  press('tab:2');press('tab:3');assert.equal(document.getElementById('fieldNote').value,'Холодно у двери');
  press('resume');key('KeyP');press('abandon');press('home');
  press('network');press('make');await wait(()=>find('copy'));press('copy');assert.match(copied,/#room=[0-9A-F]{16}$/);
  const ticket=JSON.parse(db.get('air.expedition.v3'));
  assert.ok(!copied.includes(ticket.key));assert.ok(!copied.includes(ticket.id));
  const peer=new WebSocket(socketURL(origin),{origin});
  await once(peer,'message');peer.send(JSON.stringify({kind:'join',code:ticket.code,name:'Платан'}));
  await wait(()=>panel.textContent.includes('Платан'));press('launch');await wait(()=>panel.hidden);
  key('KeyJ');press('guess:4');press('resume');sockets[0].terminate();
  await wait(()=>sockets.length===2&&panel.hidden);
  assert.equal(JSON.parse(db.get('air.expedition.v3')).id,ticket.id);
  key('KeyJ');assert.ok(panel.textContent.includes('Солистка'));
  press('resume');key('KeyP');press('abandon');press('home');assert.ok(!db.has('air.expedition.v3'));
  peer.terminate();
});
