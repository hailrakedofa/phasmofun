// The field clock, not the renderer, owns the rhythm. A shuffled zero-sum
// envelope gives measured mean windows without shipping any original animation tables.
import {clamp} from './rules.js';
export function cadence(id){
  const window=id===11?.37308:id===22?.25231:.187;
  const period=id===2?1.546:id===11||id===22?.455:.599;
  return {window,period};
}
function deviations(rand,n){
  const a=[];
  for(let i=0;i<n/2;i++){
    const k=.18+.82*rand();
    a.push(k,-k);
  }
  for(let i=a.length-1;i;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a;
}
export class Veil{
  constructor(id,time,shape,rand){
    this.shape=shape;this.base=shape;
    this.next=time;this.entered=time;this.fade=time;this.rand=rand;
    this.count=0;this.open=false;this.palette(id);
  }
  palette(id){
    this.id=id;
    this.tone=cadence(id);
  }
  tick(time){
    while(time+1e-9>=this.next){
      const k=this.count%12;
      if(!k){this.spans=deviations(this.rand,12);this.periods=deviations(this.rand,12)}
      this.count++;
      const {period,window}=this.tone;
      const duration=window+this.spans[k]*(this.id===11?.13:this.id===22?.044:.104);
      const interval=period+this.periods[k]*(this.id===2?.458:period>.5?.303:.15);
      this.shape=this.id===19&&[12,27,39,54,62,80,105,120].includes(this.count)?
        (this.base+1+Number(this.rand()<.5))%3:this.base;
      // Overlapping appearances must not schedule a stale off-frame between them.
      if(this.fade<=this.next)this.entered=this.next;
      this.fade=Math.max(this.fade,this.next+duration);this.next+=interval;
    }
    this.open=time<this.fade;return this.open;
  }
  // Do not broadcast future off/on times or the private pattern. The visible
  // interval is untouched; this only feathers the reflected light at its edges.
  rim(time){
    if(!this.open)return 0;
    const x=clamp(Math.min((time-this.entered)/.036,(this.fade-time)/.051),0,1);
    return Math.round(100*(.52+.48*x*x*(3-2*x)))/100;
  }
}
export function appearance(id,rand){
  if(id===8&&rand()<.5)return 1;
  if(id===11&&rand()<.5)return 0;
  return Math.floor(rand()*3);
}
// A lamp's amplitude is limited; low-motion mode never unmasks an invisible model.
export function ripple(presence,point,time,soft){
  if(!presence||soft||!presence.radius)return 1;
  const r=Math.hypot(point.x-presence.x,point.z-presence.z);
  const amount=clamp((presence.radius-r)*.51,0,1);
  const t=time-presence.at;
  const grain=.52+.31*Math.sin(t*12.93+.67*Math.sin(t*3.2))+.17*Math.cos(t*9.31);
  return 1-amount*(presence.mode==='surge'?.39:.235)*grain;
}
