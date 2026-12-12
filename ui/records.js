import * as T from 'three';
import {unpackKit} from './kit.js';

// Authored, offline asset bank. Compact indexed positions/UV/normals; one material across all props.
export const archive={meshes:new Map(),diffuse:null,normal:null,issue:null};
export function unpack(binary){
  const data=new DataView(binary.buffer,binary.byteOffset,binary.byteLength);
  const start=data.getUint32(0,true)+4;
  const catalog=JSON.parse(new TextDecoder().decode(binary.subarray(4,start)));
  const meshes=new Map();
  for(const {key,extent,scale,parts} of catalog){
    const surfaces=[];
    for(const {slot,at,n,indices} of parts){
      if(at<0||n>65535||indices%3||start+at+14*n+2*indices>binary.length)throw Error('Повреждена модель '+key);
      const position=new Float32Array(n*3),normal=new Float32Array(n*3),uv=new Float32Array(n*2);
      let p=start+at;
      for(let i=0;i<n;i++,p+=14){
        for(let j=0;j<3;j++){
          position[i*3+j]=data.getInt16(p+j*2,true)/scale;
          normal[i*3+j]=data.getInt8(p+6+j)/127;
        }
        uv[i*2]=data.getInt16(p+10,true)/8192;
        uv[i*2+1]=1-data.getInt16(p+12,true)/8192;
      }
      const index=new Uint16Array(indices);
      for(let i=0;i<indices;i++,p+=2){
        const value=data.getUint16(p,true);
        if(value>=n)throw Error('Неверный индекс '+key);
        index[i]=value;
      }
      surfaces.push({position,normal,uv,index,slot});
    }
    meshes.set(key,{extent,surfaces});
  }
  archive.meshes=meshes;return meshes;
}
export async function prepareArt(economy=false){
  const loader=new T.TextureLoader();
  async function resource(url){
    const t=await loader.loadAsync(url);
    if(t.image.width!==4096||t.image.height!==4096)throw Error('Неверный размер '+url);
    if(economy){
      const c=document.createElement('canvas');c.width=c.height=2048;
      c.getContext('2d').drawImage(t.image,0,0,2048,2048);t.image=c;
    }
    t.anisotropy=economy?1:4;t.needsUpdate=true;return t;
  }
  async function geometry(){
    const response=await fetch('./records.bin');
    if(!response.ok)throw Error('HTTP '+response.status);
    unpack(new Uint8Array(await response.arrayBuffer()));
  }
  async function equipment(){
    const response=await fetch('./field-kit.bin');
    if(!response.ok)throw Error('HTTP '+response.status);
    unpackKit(new Uint8Array(await response.arrayBuffer()),economy);
  }
  const result=await Promise.allSettled([resource('./surfaces.jpg'),resource('./relief.jpg'),geometry(),equipment()]);
  // Keep the procedural devices if the optional higher fidelity bank could not be read.
  if(result[3].status==='rejected')console.warn('Резервные модели приборов',result[3].reason);
  const missing=result.slice(0,3).flatMap((item,i)=>item.status==='rejected'?[['surfaces.jpg','relief.jpg','records.bin'][i]]:[]);
  archive.issue=missing.length?'Нет ресурса: '+missing.join(', '):null;
  archive.diffuse=result[0].value||null;archive.normal=result[1].value||null;
}