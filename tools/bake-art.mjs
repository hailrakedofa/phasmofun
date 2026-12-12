// Optional offline asset builder. Never run by 'npm start' or at runtime.
// Poly Haven CC0 assets: https://polyhaven.com/license
// Only known texture maps and indexed binary mesh attributes are decoded. No scripts or archives.
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import {MeshoptSimplifier as simplify} from 'meshoptimizer';
import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
const surfaces=['old_wooden_floor_02','decrepit_wallpaper','old_linoleum_flooring_01','painted_worn_brick','wood_table_worn','blue_plaster_weathered','worn_cracked_plaster','dirty_tiles','rough_linen','brown_leather','rusty_painted_metal','dirty_carpet','dark_paneled_wood','concrete_floor_worn_001','green_metal_rust'];
const models={
  receiver:['vintage_radio_transceiver',8600],reel:['portable_cassette_player',4500],
  clock:['alarm_clock_01',3200],rolling:['wheelchair_01',6500],chair:['Rockingchair_01',2700],
  lounge:['mid_century_lounge_chair',1600],bed:['old_bed_frame',4600],dresser:['vintage_wooden_drawer_01',2600],
  plant:['potted_plant_02',3600],pendant:['hanging_industrial_lamp',2200],seat:['painted_wooden_chair_01',950],
  telephone:['vintage_telephone_wall_clock',3200],camcorder:['vintage_video_camera',5500],
  lantern:['vintage_flashlight',3800],chest:['wooden_crate_01',2200]
};
await mkdir('art',{recursive:true});await mkdir('tools/.source',{recursive:true});
const ledger=[],seen=new Set(),headers={'User-Agent':'DeadAir-LocalMaterials/1.2'};
const hash=buf=>createHash('md5').update(buf).digest('hex');
async function get(url,digest=null){
  const u=new URL(url);
  if(!['api.polyhaven.com','dl.polyhaven.org'].includes(u.hostname)||u.protocol!=='https:')throw Error('Invalid origin '+u.hostname);
  const path='tools/.source/'+hash(url);
  let bytes=await readFile(path).catch(()=>null);
  if(bytes&&(!digest||hash(bytes)===digest))return bytes;
  for(let i=0;i<3;i++){
    try{
      const res=await fetch(url,{headers,signal:AbortSignal.timeout(24000)});
      if(!res.ok)throw Error('HTTP '+res.status);
      const body=Buffer.from(await res.arrayBuffer());
      if(body.length>13000000||digest&&hash(body)!==digest)throw Error('Invalid size or digest');
      await writeFile(path,body);return body;
    }catch(e){if(i===2)throw Error(url+' : '+e.message)}
  }
}
async function files(id){
  if(!seen.has(id)){
    seen.add(id);ledger.push(id);
  }
  return JSON.parse(await get('https://api.polyhaven.com/files/'+id));
}
const payload=(({url,md5,size})=>{if(size>13000000)throw Error('Asset too large');return get(url,md5)});
const sheet=createCanvas(4096,4096),detail=createCanvas(4096,4096);
const sample=createCanvas(1024,1024),sc=sample.getContext('2d');
const col=sheet.getContext('2d'),norm=detail.getContext('2d');
norm.fillStyle='rgb(128,128,196)';norm.fillRect(0,0,4096,4096);
function slot(n){
  if(n<24)return [(n-16)%4*1024,Math.floor((n-16)/4)*1024,1024];
  return [(n-24)%8*512,2048+Math.floor((n-24)/8)*512,512];
}
async function tile(n,diff,normal,arm){
  const [x,y,w]=slot(n);
  if(!diff||n>=56)throw Error('Missing material or invalid slot '+n);
  const maps=await Promise.all([diff,normal,arm].map(async m=>m?loadImage(await payload(m)):null));
  const arrays=maps.map(m=>{
    if(!m)return null;
    sc.clearRect(0,0,w,w);sc.drawImage(m,0,0,w,w);
    return sc.getImageData(0,0,w,w);
  });
  const [rgb,nn,ar]=arrays,out=nn||sc.createImageData(w,w);
  for(let i=0;i<w*w*4;i+=4){
    const ao=ar?.data[i]??255;
    for(let j=0;j<3;j++)rgb.data[i+j]*=.35+.65*ao/255;
    if(!nn)out.data[i]=out.data[i+1]=128;
    out.data[i+2]=ar?.data[i+1]??176;out.data[i+3]=255;
  }
  col.putImageData(rgb,x,y);norm.putImageData(out,x,y);
}
async function environment(){
  const obj=await files('dark_autumn_forest'),buf=await payload(obj.hdri['2k'].hdr);
  const h=new HDRLoader().setDataType(T.FloatType).parse(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
  const high=[];
  for(let i=0;i<h.data.length;i+=48)high.push(h.data[i+1]);high.sort((a,b)=>a-b);
  const gain=.64/Math.max(.00001,high[Math.floor(high.length*.76)]);
  for(let i=0;i<4;i++){
    const [x,y,w]=slot(31+i),a=sc.createImageData(w,w);
    for(let row=0;row<w;row++)for(let j=0;j<w;j++){
      const offset=(Math.round(h.height*(.265+.49*row/w))*h.width+(j+512*i)%h.width)*4;
      const v=(h.data[offset]*.27+h.data[offset+1]*.6+h.data[offset+2]*.13)*gain;
      const exposed=Math.pow(v/(1+v),.87);
      const q=(row*w+j)*4;
      a.data[q]=exposed*194;a.data[q+1]=exposed*217;a.data[q+2]=exposed*232;a.data[q+3]=255;
    }
    col.putImageData(a,x,y);
  }
}
const parts=[],chunks=[],materials=new Map();let cursor=0,texIndex=35;
const cut=(n,s)=>Math.max(-32767,Math.min(32767,Math.round(n*s)));
function record(key,list){
  const bb=new T.Box3(),v=new T.Vector3();
  for(const {geo} of list){geo.computeBoundingBox();bb.union(geo.boundingBox)}
  const origin=bb.getCenter(new T.Vector3());origin.y=bb.min.y;
  const extent=bb.getSize(new T.Vector3()),s=32760/Math.max(...extent.toArray());
  const entry={key,extent:extent.toArray(),scale:s,parts:[]};parts.push(entry);
  let count=0;
  for(const {geo,slot} of list){
    const attr=geo.attributes,ind=geo.index.array;
    const frac=models[key][1]/list.reduce((a,b)=>a+b.geo.index.array.length/3,0);
    let idx=Uint32Array.from(ind);
    if(frac<.99&&ind.length>60){
      const target=Math.max(12,Math.round(frac*ind.length/3)*3);
      [idx]=simplify.simplify(idx,attr.position.array,3,target,.028);
    }
    const [remap,n]=simplify.compactMesh(idx);
    if(n>=65536)throw Error('Oversized geometry');
    const raw=Buffer.alloc(n*14);
    for(let i=0;i<remap.length;i++){
      const k=remap[i];if(k>=n)continue;
      const a=k*14;
      v.fromBufferAttribute(attr.position,i).sub(origin);
      raw.writeInt16LE(cut(v.x,s),a);raw.writeInt16LE(cut(v.y,s),a+2);raw.writeInt16LE(cut(v.z,s),a+4);
      v.fromBufferAttribute(attr.normal,i).normalize();
      raw.writeInt8(Math.round(v.x*127),a+6);raw.writeInt8(Math.round(v.y*127),a+7);raw.writeInt8(Math.round(v.z*127),a+8);
      raw.writeInt16LE(cut(attr.uv.getX(i),8192),a+10);
      raw.writeInt16LE(cut(attr.uv.getY(i),8192),a+12);
    }
    const data=Buffer.from(Uint16Array.from(idx).buffer);
    entry.parts.push({slot,at:cursor,n,indices:idx.length});chunks.push(raw,data);
    cursor+=raw.length+data.length;count+=idx.length/3;geo.dispose();
  }
  console.log('Model',key,'triangles',count,'dimensions',entry.extent.map(x=>x.toFixed(3)));
}
async function model(key,id){
  const src=(await files(id)).gltf['1k'].gltf,meta=JSON.parse(await payload(src));
  const buffers=await Promise.all(meta.buffers.map(b=>payload(src.include[b.uri])));
  const slotByMat=[];
  for(const m of meta.materials){
    const source=t=>t?src.include[meta.images[meta.textures[t.index].source].uri]:null;
    const base=m.pbrMetallicRoughness||{};
    const albedo=source(base.baseColorTexture);
    if(!albedo){slotByMat.push(0);continue}
    if(materials.has(albedo.md5)){slotByMat.push(materials.get(albedo.md5));continue}
    const n=texIndex++;materials.set(albedo.md5,n);slotByMat.push(n);await tile(n,albedo,source(m.normalTexture),source(base.metallicRoughnessTexture));
  }
  function attr(index){
    const a=meta.accessors[index],v=meta.bufferViews[a.bufferView],b=buffers[v.buffer];
    const type={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}[a.componentType];
    const item={VEC2:2,VEC3:3,SCALAR:1}[a.type];
    if(!item||!type||v.byteStride&&v.byteStride!==item*type.BYTES_PER_ELEMENT)throw Error('Unsupported accessor');
    return new T.BufferAttribute(new type(b.buffer,b.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*item).slice(),item);
  }
  const list=[];
  const walk=(idx,parent=new T.Matrix4())=>{
    const node=meta.nodes[idx];
    const local=node.matrix?new T.Matrix4().fromArray(node.matrix):new T.Matrix4().compose(
      new T.Vector3(...(node.translation||[0,0,0])),new T.Quaternion(...(node.rotation||[0,0,0,1])),new T.Vector3(...(node.scale||[1,1,1])));
    const transform=parent.clone().multiply(local);
    for(const p of meta.meshes[node.mesh]?.primitives||[]){
      if(p.mode!==undefined&&p.mode!==4)continue;
      const g=new T.BufferGeometry();g.setAttribute('position',attr(p.attributes.POSITION));
      g.setAttribute('normal',attr(p.attributes.NORMAL));g.setAttribute('uv',attr(p.attributes.TEXCOORD_0));g.setIndex(attr(p.indices));
      g.applyMatrix4(transform);list.push({geo:g,slot:slotByMat[p.material]||0});
    }
    for(const k of node.children||[])walk(k,transform);
  };
  for(const idx of meta.scenes[meta.scene||0].nodes)walk(idx);record(key,list);
}
await simplify.ready;
for(let i=0;i<surfaces.length;i++){
  const id=surfaces[i],a=await files(id);console.log('Surface',16+i,id);
  await tile(16+i,a.Diffuse['1k'].jpg,a.nor_gl?.['1k'].jpg,a.arm?.['1k'].jpg);
}
await environment();
for(const [name,[id]] of Object.entries(models))await model(name,id);
const header=Buffer.from(JSON.stringify(parts)),size=Buffer.alloc(4);size.writeUInt32LE(header.length);
await writeFile('art/records.bin',Buffer.concat([size,header,...chunks]));
await writeFile('art/surfaces.jpg',sheet.toBuffer('image/jpeg',89));
await writeFile('art/relief.jpg',detail.toBuffer('image/jpeg',91));
await writeFile('art/ORIGIN.md','# Визуальные ресурсы\n\nСвободные материалы, HDR-окружение и модели: [Poly Haven](https://polyhaven.com/license), CC0 1.0. Используется только локальная обработанная копия материалов. Обработка: tools/bake-art.mjs. Собственные сцены, шейдеры, оборудование и интерфейс находятся в ui/.\n\n'+ledger.map(id=>'- ['+id+'](https://polyhaven.com/a/'+id+')').join('\n')+'\n');
console.log('Done. Slots:',texIndex,'Geometry bytes:',cursor);
