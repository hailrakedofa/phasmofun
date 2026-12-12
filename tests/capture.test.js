import test from 'node:test';
import assert from 'node:assert/strict';
import {MouseLook} from '../ui/capture.js';

function fixture(){
  const node=()=>Object.assign(new EventTarget(),{focus(){doc.focus=this},dataset:{}});
  const doc=node(),canvas=node(),panel=node(),request=node(),alt=node(),message=node();
  doc.getElementById=k=>({capture:panel,captureMouse:request,dragMouse:alt,captureMessage:message})[k];
  const fire=(n,type,props={})=>n.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),props));
  const events={use:0,lost:0,dx:0,requests:0},requests=[];
  const enabled={value:true};
  const mouse=new MouseLook({doc,canvas,enabled:()=>enabled.value,look:x=>{events.dx+=x},
    trigger:()=>events.use++,lost:()=>events.lost++});
  canvas.requestPointerLock=()=>{
    events.requests++;
    return new Promise((resolve,reject)=>requests.push({resolve,reject}));
  };
  doc.exitPointerLock=()=>{doc.pointerLockElement=null};
  const change=owned=>{doc.pointerLockElement=owned?canvas:null;fire(doc,'pointerlockchange')};
  const click=()=>fire(canvas,'mousedown',{button:0});
  const move=(x,buttons=0)=>fire(doc,'mousemove',{movementX:x,movementY:2,buttons});
  return {doc,canvas,panel,request,alt,mouse,events,requests,enabled,fire,change,click,move};
}
test('the Esc resume gesture cannot activate a tool; late unlocks do not pause a new acquisition',async()=>{
  const {mouse,events,panel,canvas,doc,requests,change,move,click}=fixture();
  mouse.enter();change(true);
  assert.equal(doc.focus,canvas);
  move(3);mouse.suspend();mouse.enter();change(false);
  assert.equal(events.lost,0);assert.ok(!panel.hidden);
  requests[1].reject(Error('NotAllowedError'));await Promise.resolve();
  move(10);assert.equal(events.dx,3);assert.equal(mouse.mode,'waiting');
  click();assert.equal(events.use,0);assert.equal(events.requests,3);
  requests[2].resolve();await Promise.resolve();
  assert.ok(!panel.hidden,'request resolution alone must not hide recovery');
  change(true);move(11);assert.equal(events.dx,14);assert.ok(panel.hidden);
  click();assert.equal(events.use,1);
  change(false);change(false);assert.equal(events.lost,1);mouse.suspend();
});
test('superseded requests, modal release, stale success and manual drag never steal control',async()=>{
  const {mouse,requests,change,move,events,enabled,doc,canvas,panel,fire,alt}=fixture();
  mouse.enter();mouse.suspend();mouse.enter();change(true);
  requests[0].reject(Error('old'));await Promise.resolve();
  fire(doc,'pointerlockerror');assert.equal(mouse.mode,'locked');
  enabled.value=false;mouse.suspend();change(true);move(48);
  assert.equal(doc.pointerLockElement,null);assert.equal(events.dx,0);
  enabled.value=true;mouse.enter(false);assert.equal(events.requests,2);assert.ok(!panel.hidden);
  fire(alt,'click');move(1);fire(canvas,'mousedown',{button:2});move(-8,2);
  fire(doc,'mouseup',{button:2});move(40);
  assert.equal(events.dx,-8);mouse.acquire();change(true);move(12);
  assert.equal(events.dx,4);assert.equal(events.use,0);mouse.suspend();
});
test('unsupported APIs and synchronous denial provide a keyboard-operable choice',()=>{
  const {mouse,request,alt,doc,canvas,panel}=fixture();
  delete canvas.requestPointerLock;mouse.enter();
  assert.ok(!panel.hidden&&request.hidden);assert.equal(doc.focus,alt);
  canvas.requestPointerLock=()=>{throw Error('blocked')};mouse.enter();
  assert.ok(!panel.hidden&&!request.hidden);assert.equal(doc.focus,request);mouse.suspend();
});
