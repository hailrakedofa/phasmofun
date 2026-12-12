import * as T from 'three';
import {gearBank} from './kit.js';
import {archive} from './records.js';

// Only inspect opaque scene meshes. LCDs, signs, particles and the CSS HUD can all remain
// visible even when the material shared by the room and the instrument failed to link.
export function coverage(rgba){
  let n=0;
  for(let i=0;i<rgba.length;i+=4)if(Math.max(rgba[i],rgba[i+1],rgba[i+2])>5)n++;
  return n/(rgba.length/4);
}
const names={menu:'Архив',world:'Сцена',hands:'Прибор'};
const tones=[0x815638,0xbdb29b,0xa39879,0x847e72,0x815940,0x94a5a3,0x9b998b,0x817570,0x8f8b7f,0x57463a,0x73594b,0x4d483e,0x654a35,0x858681,0x4d5852];
const models=[0x544d3d,0x67695c,0xb7b297,0x545759,0x645342,0x716856,0x80796a,0x664e39,0x8b6f53,0x506249,0x6b756f,0x7d817b,0x725b46,0x605449,0x464b4c,0x474b4c,0x75593e];

// Built-in material deliberately uses no custom shader code, UVs, atlases or depth sampler.
// Use the original per-vertex tints, plus neutral colours for the photographic surfaces.
export function dressFallback(root,original,replacement){
  const color=new T.Color();
  root.traverse(obj=>{
    if(!obj.isMesh||obj.material!==original)return;
    const g=obj.geometry,{tone,style}=g.attributes;
    if(!g.attributes.color){
      const colors=new Float32Array(tone.count*3);
      for(let i=0;i<tone.count;i++){
        const id=Math.round(style.getX(i));
        const base=id>=35?models[id-35]||0x8c8473:id>=31?0x59717c:id>=16?tones[id-16]:0xffffff;
        color.setHex(base);
        const factor=id===1?.76:id===6?.84:1;
        colors[i*3]=color.r*Math.pow(tone.getX(i),2.15)*factor;
        colors[i*3+1]=color.g*Math.pow(tone.getY(i),2.15)*factor;
        colors[i*3+2]=color.b*Math.pow(tone.getZ(i),2.15)*factor;
      }
      g.setAttribute('color',new T.BufferAttribute(colors,3));
    }
    obj.material=replacement;
  });
}
function fillLight(root,kind){
  const ambient=new T.HemisphereLight(0xc5d7e2,0x8c8076,kind==='world'?.57:1.64);
  const spot=new T.SpotLight(0xfff1de,15,15,.56,.65,1.4);
  const lamp=new T.PointLight(0xffd398,12,5.1,1.75);
  const signal=new T.PointLight(0x649b82,0,2.85,1.5);
  root.add(ambient,spot,spot.target,lamp,signal);
  if(kind!=='world'){
    spot.intensity=0;
    lamp.position.set(-.2,kind==='menu'?1.54:.44,kind==='menu'?.58:.13);
    lamp.intensity=kind==='menu'?4:.7;
  }
  return {ambient,spot,lamp,signal};
}
export class RenderCheck{
  constructor(view){
    this.v=view;this.gl=view.gl;this.checked=new Set();this.stats={};this.reason='';
    this.manual=false;this.open=false;this.safe=false;this.noDepth=false;this.failed='';
    this.surface=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    this.gl.debug.checkShaderErrors=true;
    this.gl.debug.onShaderError=(ctx,program,vs,fs)=>{
      const msg=[ctx.getShaderInfoLog(vs),ctx.getShaderInfoLog(fs),ctx.getProgramInfoLog(program)].filter(Boolean).join(' ');
      console.error('PhasmoFun · WebGL 2:',msg);
      this.failed='GLSL: '+(msg||'ошибка программы').slice(0,128);
    };
    if(archive.issue)this.fallback(archive.issue);
    else if(globalThis.location?.hash==='#safe')this.fallback('Ручной режим');
  }
  enable(root,kind){
    if(!root)return;
    dressFallback(root,kind==='hands'?this.v.handMat:this.v.mat,this.surface);
    if(!root.userData.fill)root.userData.fill=fillLight(root,kind);
  }
  fallback(reason){
    if(this.safe)return;
    this.safe=true;this.reason=reason;this.failed='';this.noDepth=true;
    this.v.mat.uniforms.shadowIndex.value=-100;
    this.v.mat.uniforms.occluders.value=null;
    this.enable(this.v.title,'menu');this.enable(this.v.arms,'hands');this.enable(this.v.scene,'world');
    console.warn('PhasmoFun · резервный материал:',reason);this.show();
  }
  loaded(){
    this.checked.delete('world');delete this.stats.world;
    this.checked.delete('hands');delete this.stats.hands;
    if(this.safe)this.enable(this.v.scene,'world');
  }
  disableDepth(reason){
    this.noDepth=true;this.reason=reason;this.failed='';
    const u=this.v.mat.uniforms;u.shadowIndex.value=-100;u.occluders.value=null;
    console.warn('PhasmoFun · динамические тени отключены:',reason);this.show();
  }
  // Called only on entry, once per camera. Reading back every frame would stall the GPU.
  inspect(kind,scene,camera){
    if(this.failed&&!this.safe)this.fallback(this.failed);
    if(this.safe||this.checked.has(kind))return;
    this.checked.add(kind);
    const gl=this.gl,ctx=gl.getContext(),target=new T.WebGLRenderTarget(96,60);
    const old=gl.getRenderTarget(),mask=camera.layers.mask,clear=gl.getClearColor(new T.Color()),alpha=gl.getClearAlpha();
    const objects=[],pixels=new Uint8Array(96*60*4);
    const material=kind==='hands'?this.v.handMat:this.v.mat;
    let problem='';
    try{
      scene.traverseVisible(obj=>{
        if(obj.isMesh&&obj.material===material){objects.push([obj,obj.layers.mask]);obj.layers.enable(29)}
      });
      camera.layers.set(29);
      gl.setRenderTarget(target);gl.setClearColor(0,1);gl.clear();gl.render(scene,camera);
      gl.readRenderTargetPixels(target,0,0,96,60,pixels);
      const fraction=coverage(pixels);
      this.stats[kind]=Math.round(fraction*100);
      const error=ctx.getError();
      if(this.failed)problem=this.failed;
      else if(error!==ctx.NO_ERROR)problem='WebGL 0x'+error.toString(16);
      else if(fraction<(kind==='hands'?.001:.075))problem=names[kind]+': нет видимых поверхностей';
    }catch(err){problem=String(err?.message||err).slice(0,130)}
    finally{
      camera.layers.mask=mask;for(const [obj,oldMask] of objects)obj.layers.mask=oldMask;
      gl.setRenderTarget(old);gl.setClearColor(clear,alpha);target.dispose();
    }
    if(problem&&!ctx.isContextLost()){
      if(kind==='world'&&!this.failed&&this.v.mat.uniforms.shadowIndex.value>=0){
        this.disableDepth(problem);this.checked.delete(kind);return this.inspect(kind,scene,camera);
      }
      this.fallback(problem);
    }
    this.show();
  }
  lights(camera){
    if(!this.safe)return;
    const {ambient,spot,lamp,signal}=this.v.scene.userData.fill;
    const u=this.v.mat.uniforms;
    ambient.intensity=(u.night.value?1.26:.63)*u.lens.value;
    ambient.color.setHex(u.night.value?0xb7e3cb:0xc5d7e2);
    spot.position.copy(camera.position);
    spot.target.position.copy(camera.position).add(u.direction.value);
    spot.intensity=(u.uvLight.value?14:u.torch.value*23)*u.lens.value;
    spot.color.setHex(u.uvLight.value?0xab81ff:0xfff2dc);
    const r=this.v.l.roomAt(camera.position),l=u.lamps.value[r];
    lamp.intensity=0;
    if(l){
      lamp.position.set(l.x,2.45,l.y);lamp.color.setHex(l.w?0xc8e5f0:0xffcf90);
      lamp.intensity=15*l.z*u.lens.value;
    }
    const laser=u.laser.value.x<90;
    signal.position.copy(laser?u.laser.value:u.flame.value);signal.position.y=.34;
    signal.color.setHex(laser?0x59d79b:0xff9e52);signal.intensity=laser?1.58:.9;
  }
  show(){
    const el=document.getElementById('renderStatus');if(!el)return;
    el.hidden=!this.open&&!this.safe&&!this.noDepth;
    const mode=this.safe?'Резервный свет':this.noDepth?'Без динамических теней':'Основной шейдер';
    const stats=Object.entries(this.stats).map(([k,v])=>names[k]+' '+v+'%').join(' · ');
    el.textContent=this.open?['WebGL 2 · PF-GL2-02 · '+mode,'Атлас: '+(archive.diffuse?.image?.width||0)+' · Модели: '+archive.meshes.size+' · Комплект: '+(gearBank.models[0]?.length||'резерв'),
      stats&&'Проверка пикселей: '+stats,this.reason,'F8: скрыть · Shift+F8: резервный свет'].filter(Boolean).join('\n'):mode+' · F8';
  }
}