// Loopback protocol driver. Production inputs only: no direct Field access.
import WebSocket from 'ws';
import assert from 'node:assert/strict';
export class Client{
  constructor(url){
    this.socket=new WebSocket(url.replace('http','ws')+'/air',{origin:url});
    this.queue=[];this.socket.on('message',raw=>{
      const p=JSON.parse(raw);
      if(p.kind==='state'||p.kind==='start')this.state=p.state;
      if(p.kind==='hello'||p.kind==='ticket')this.id=p.id;
      this.queue.push(p);if(this.queue.length>600)this.queue.shift();
    });
  }
  get avatar(){return this.state.players.find(p=>p.id===this.id)}
  input(yaw,pitch=0,z=0,run=false){this.send({kind:'input',x:0,z,yaw,pitch,run})}
  aim(q,y=q.y??1.18){
    const a=this.avatar;
    this.input(Math.atan2(q.x-a.x,a.z-q.z),Math.atan2(y-1.616,Math.hypot(q.x-a.x,q.z-a.z)));
  }
  frame(fn=()=>true){
    const t=this.state.time;
    return this.snapshot(s=>s.time>t&&fn(s));
  }
  async walk(x,z,margin=.12){
    for(let k=0;k<132;k++){
      const a=this.avatar,d=Math.hypot(x-a.x,z-a.z);
      if(d<margin){
        this.input(0);await this.frame();return;
      }
      this.input(Math.atan2(x-a.x,a.z-z),0,Math.min(1,d*2.9),d>1.3);await this.frame();
    }
    assert.fail('Walk blocked from '+this.avatar.x+','+this.avatar.z+' to '+x+','+z);
  }
  async pickup(tool){
    const q=this.state.kit.find(q=>q.tool===tool&&q.place==='rack');
    assert.ok(q);this.aim(q);this.act('use',q.id);
    await this.frame(s=>s.kit[q.id].owner===this.id);
    assert.equal(this.avatar.tool,tool);
    return q.id;
  }
  async enter(l){
    const g=l.entrance;
    await this.walk(g.x,g.z+1.49);
    this.aim(g);this.act('use');
    await this.frame(s=>s.open[g.id]>.89);
    await this.walk(g.x,g.z-1.22);
    assert.ok(this.state.entryAt>0);
  }
  async checkout(l){await this.walk(l.entrance.x,l.exit.z+.38);this.aim(l.exit)}
  send(data){this.socket.send(JSON.stringify(data))}
  act(act,value){this.send({kind:'action',act,value})}
  async next(test){
    const until=Date.now()+5000;
    while(Date.now()<until){
      const i=this.queue.findIndex(test);if(i>=0)return this.queue.splice(i,1)[0];
      await new Promise(r=>setTimeout(r,12));
    }
    throw new Error('Server packet missing; saw '+this.queue.map(x=>x.kind).slice(-5).join(', '));
  }
  packet(kind){return this.next(x=>x.kind===kind)}
  async snapshot(fn){return (await this.next(p=>p.kind==='state'&&fn(p.state))).state}
}
