import test from 'node:test';
import assert from 'node:assert/strict';
import {WebGLProgram} from 'three/src/renderers/webgl/WebGLProgram.js';
import * as T from 'three';
import {Batch,makeSurface} from '../ui/surface.js';
import {RenderCheck,coverage} from '../ui/render-check.js';
import {archive} from '../ui/records.js';

// Exercise the installed Three.js GLSL ES prefix, not a replacement desktop GLSL 330 header.
// This static regression check complements the actual render-target readback in every browser.
test('real Three.js GLSL ES 300 sources contain no reserved identifiers in program declarations',()=>{
  const mat=makeSurface(null),source={};
  const gl={VERTEX_SHADER:'vs',FRAGMENT_SHADER:'fs',createProgram:()=>({}),createShader:key=>key,
    shaderSource:(key,value)=>source[key]=value,compileShader(){},attachShader(){},linkProgram(){}};
  const parameters={vertexShader:mat.vertexShader,fragmentShader:mat.fragmentShader,defines:{},
    envMapCubeUVHeight:null,precision:'highp',shaderType:'ShaderMaterial',shaderName:'',
    doubleSided:true,outputColorSpace:T.SRGBColorSpace,toneMapping:T.NoToneMapping,opaque:true,rendererExtensionParallelShaderCompile:false};
  new WebGLProgram({getContext:()=>gl},'surface',parameters,{});
  const reserved=/\b(?:bool|float|int|u?int|[ibu]?vec[234]|mat[234]|void)\s+(?:patch|flat|smooth|sample|input|output|common|partition|active|filter|resource|half|fixed|external|class|cast|static|subroutine|namespace|precision|attribute|varying)\b/;
  assert.match('vec2 patch=fract(st);',reserved);
  for(const code of [source.vs,source.fs]){
    assert.match(code,/^#version 300 es/);
    assert.doesNotMatch(code.replace(/\/\/[^\n]*/g,''),reserved);
  }
  assert.match(source.fs,/vec2 stainUV=/);
  assert.match(source.fs,/textureGrad\(scan/);
  assert.match(source.fs,/#define gl_FragColor pc_fragColor/);
});
const fixture=()=>{
  const status={};globalThis.document={getElementById:()=>status};
  const v={title:new T.Scene(),scene:new T.Scene(),arms:new T.Scene(),mat:makeSurface(null),handMat:makeSurface(null),l:{roomAt:()=>0}};
  const add=(root,mat)=>{const mesh=new Batch().box(0,0,-3,2,2,1,0x998e77,16).mesh(mat);root.add(mesh);return mesh};
  const wall=add(v.scene,v.mat),grip=add(v.arms,v.handMat),lcd=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial());
  v.arms.add(lcd);add(v.title,v.mat);
  const camera=new T.PerspectiveCamera(72,1.6,.036,39);
  const fakeContext={getError:()=>0,NO_ERROR:0,isContextLost:()=>false};
  let draws=0,lastTarget=null;
  v.gl={debug:{},getContext:()=>fakeContext,getClearColor:c=>c.set(0),getClearAlpha:()=>1,
    getRenderTarget:()=>lastTarget,setRenderTarget:t=>{lastTarget=t},setClearColor(){},clear(){},
    render(scene,cam){
      draws++;assert.equal(cam.layers.test(lcd.layers),false);
      if(scene===v.scene)assert.ok(cam.layers.test(wall.layers));
    },
    readRenderTargetPixels(rt,x,y,w,h,pixels){pixels.fill(95)}
  };
  const guard=new RenderCheck(v);
  return {guard,v,camera,wall,grip,lcd,status,draws:()=>draws};
};
test('runtime guard probes only the opaque world and instrument once; black alpha is not geometry',()=>{
  assert.equal(coverage(new Uint8Array([0,0,0,255,0,0,0,255])),0);
  const f=fixture(),{guard,v,camera,lcd}=f;
  guard.inspect('world',v.scene,camera);guard.inspect('world',v.scene,camera);
  guard.inspect('hands',v.arms,camera);
  assert.equal(f.draws(),2);assert.equal(guard.safe,false);
  assert.equal(camera.layers.mask,1);assert.equal(lcd.layers.mask,1);assert.equal(v.gl.getRenderTarget(),null);
  assert.equal(guard.stats.world,100);assert.equal(guard.stats.hands,100);
});
test('failed shader, missing atlas, and black frame all recover via built-in lit geometry',()=>{
  for(const failure of ['compile','atlas','empty']){
    archive.issue=failure==='atlas'?'нет атласа':null;
    const {guard,v,camera,wall,grip,lcd,status}=fixture();
    archive.issue=null;
    if(failure==='compile'){
      v.gl.debug.onShaderError({getShaderInfoLog:()=>null,getProgramInfoLog:()=> 'Fragment shader is not compiled.'});
    }
    if(failure==='empty')v.gl.readRenderTargetPixels=()=>{};
    guard.inspect('world',v.scene,camera);
    assert.equal(guard.safe,true);assert.ok(wall.material.isMeshLambertMaterial&&grip.material.isMeshLambertMaterial);
    assert.ok(wall.geometry.attributes.color.array.every(Number.isFinite));assert.ok(lcd.material.isMeshBasicMaterial);
    guard.lights(camera);assert.ok(v.scene.userData.fill.spot.intensity>0);
    v.mat.uniforms.torch.value=0;guard.lights(camera);assert.equal(v.scene.userData.fill.spot.intensity,0);
    assert.match(status.textContent,/Резервный свет/);
  }
});
test('invalid shadow turn retries actual scene without depth before switching materials',()=>{
  const f=fixture(),{guard,v,camera}=f;
  v.mat.uniforms.shadowIndex.value=3;v.mat.uniforms.occluders.value=new T.DepthTexture(8,8);
  v.gl.readRenderTargetPixels=(rt,x,y,w,h,pixels)=>{if(!v.mat.uniforms.occluders.value)pixels.fill(64)};
  guard.inspect('world',v.scene,camera);
  assert.equal(f.draws(),2);assert.equal(guard.noDepth,true);assert.equal(guard.safe,false);
  assert.equal(v.mat.uniforms.shadowIndex.value,-100);assert.equal(v.mat.uniforms.occluders.value,null);
});