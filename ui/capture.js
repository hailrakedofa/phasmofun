// A lock request is an intention, not proof of capture. Only the browser owns the cursor.
// Do not infer success from the promise: older engines can also return undefined.
export class MouseLook {
  constructor({doc,canvas,enabled,look,trigger,release,dragging,lost}){
    this.doc=doc;this.canvas=canvas;this.enabled=enabled;
    this.mode='off';this.serial=0;this.drag=false;this.preferDrag=false;
    this.panel=doc.getElementById('capture');
    this.request=doc.getElementById('captureMouse');
    this.alternative=doc.getElementById('dragMouse');
    this.message=doc.getElementById('captureMessage');
    this.request.addEventListener('click',()=>this.acquire());
    this.alternative.addEventListener('click',()=>this.manual());
    canvas.addEventListener('contextmenu',e=>e.preventDefault());
    canvas.addEventListener('mousedown',e=>{
      if(!this.enabled())return;
      if(e.button===2){
        if(this.waiting)this.manual();
        this.drag=this.mode==='manual';return;
      }
      if(e.button!==0)return;
      if(this.mode==='manual'||this.mode==='locked'&&this.owned)return trigger();
      // The first click always belongs to recovery, never to a camera/tool or a held object.
      e.preventDefault();this.acquire();
    });
    doc.addEventListener('mouseup',e=>{
      if(e.button===2)this.drag=false;
      if(e.button===0&&this.enabled()&&(this.mode==='manual'||this.mode==='locked'&&this.owned))release?.();
    });
    doc.addEventListener('mousemove',e=>{
      if(!this.enabled())return;
      if(this.mode==='locked'&&this.owned||this.mode==='manual'&&(this.drag&&e.buttons&2||dragging?.()&&e.buttons&1))
        look(e.movementX,e.movementY);
    });
    doc.addEventListener('pointerlockerror',()=>this.denied(this.serial));
    doc.addEventListener('pointerlockchange',()=>{
      if(this.owned){
        if(!this.enabled()||this.mode==='off'||this.mode==='manual'){
          // A busy browser can deliver success after the next menu or a manual opt-out.
          this.doc.exitPointerLock?.();return;
        }
        this.confirm();
      }else if(this.mode==='locked'){
        // An intentional unlock marked the mode off *before* exitPointerLock. Only a
        // real departure from locked can pause. Delayed unlocks cannot cancel a new request.
        this.suspend();if(this.enabled())lost();
      }
    });
  }
  get owned(){return this.doc.pointerLockElement===this.canvas}
  get waiting(){return this.mode==='waiting'||this.mode==='requesting'}
  clear(){
    ++this.serial;clearTimeout(this.timeout);this.drag=false;
  }
  suspend(){
    this.clear();this.mode='off';this.panel.hidden=true;
    if(this.owned)this.doc.exitPointerLock?.();
  }
  enter(fromGesture=true){
    if(!this.enabled()){this.suspend();return}
    if(this.preferDrag)return this.manual();
    if(fromGesture)return this.acquire();
    // A server message or a reconnection isn't a user gesture.
    this.prompt('Для обзора мышью нужен один щелчок');
  }
  prompt(text){
    this.clear();this.mode='waiting';this.panel.hidden=false;
    this.panel.dataset.state='waiting';this.message.textContent=text;
    this.request.hidden=!this.canvas.requestPointerLock;
    (this.request.hidden?this.alternative:this.request).focus({preventScroll:true});
  }
  denied(id){
    if(id!==this.serial||this.mode!=='requesting'||this.owned||!this.enabled())return;
    this.prompt('Браузер отпустил мышь. Нажмите, чтобы вернуть обзор.');
  }
  acquire(){
    if(!this.enabled()||this.mode==='requesting')return;
    if(!this.canvas.requestPointerLock)return this.prompt('Браузер не поддерживает захват. Используйте ПКМ или стрелки.');
    if(this.owned){this.confirm();return}
    this.clear();const id=this.serial;
    this.preferDrag=false;this.mode='requesting';this.panel.hidden=false;
    this.panel.dataset.state='requesting';this.message.textContent='Возвращаем управление мышью…';
    this.canvas.focus({preventScroll:true});
    // Watchdog only reveals the same explicit recovery. Never retry outside a user gesture.
    this.timeout=setTimeout(()=>this.denied(id),1200);
    try{this.canvas.requestPointerLock()?.catch?.(()=>this.denied(id))}
    catch{this.denied(id)}
  }
  confirm(){
    if(!this.owned||!this.enabled())return;
    this.clear();this.mode='locked';this.preferDrag=false;this.panel.hidden=true;
    this.canvas.focus({preventScroll:true});
  }
  manual(){
    if(!this.enabled())return;
    this.clear();this.preferDrag=true;this.mode='manual';this.panel.hidden=true;
    if(this.owned)this.doc.exitPointerLock?.();
    this.canvas.focus({preventScroll:true});
  }
}
