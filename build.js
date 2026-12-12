import {protocol} from './game/protocol.js';
import {setTimeout as wait} from 'node:timers/promises';
import {mkdir,copyFile,rename,unlink,readFile} from 'node:fs/promises';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {build} from 'esbuild';
async function publish(staged,destination){
  // Windows can briefly keep a file open for reads during startup. Never delete a live file
  // to make room. If the previous version is identical, leave its handle and timestamp alone.
  const old=await readFile(destination).catch(error=>{if(error.code!=='ENOENT')throw error});
  if(old?.equals(await readFile(staged))){await unlink(staged);return}
  for(let i=0;;i++)try{
    await rename(staged,destination);return;
  }catch(error){
    if(i>=9||!['EPERM','EACCES','EBUSY'].includes(error.code))throw error;
    await wait(Math.min(160,12*2**i));
  }
}
export async function compile(solo=false){
  const dir=fileURLToPath(new URL('.',import.meta.url));
  // Keep a still-running older server on its own assets until the operator restarts it.
  const target=solo?'dist-solo':'dist/v'+protocol;
  await mkdir(dir+target,{recursive:true});
  // Startup and a concurrent health/QA reader must never observe a truncated module.
  const copy=async (from,to)=>{
    const tmp=to+'.'+process.pid+'.tmp';
    await copyFile(from,tmp);await publish(tmp,to);
  };
  const staged=target+'/main.'+process.pid+'.tmp.js';
  await build({absWorkingDir:dir,bundle:true,format:'esm',target:'es2022',entryPoints:['ui/main.js'],minify:true,
    define:{__SOLO_BUILD__:String(solo)},outfile:staged,legalComments:'eof'});
  for(const file of ['index.html','style.css','wave.svg'])await copy(dir+'ui/'+file,dir+target+'/'+file);
  for(const file of ['surfaces.jpg','relief.jpg','records.bin','folio.jpg','field-kit.bin'])await copy(dir+'art/'+file,dir+target+'/'+file);
  for(const [family,weight] of [['oswald',600],['manrope',500],['ibm-plex-mono',500],['caveat',600],['neucha',400]]){
    for(const alphabet of ['latin','cyrillic']){
      const name=family+'-'+alphabet+'-'+weight+'-normal.woff2';
      await copy(dir+'node_modules/@fontsource/'+family+'/files/'+name,dir+target+'/'+name);
    }
    await copy(dir+'node_modules/@fontsource/'+family+'/LICENSE',dir+target+'/'+family+'-LICENSE.txt');
  }
  await copy(dir+'node_modules/three/LICENSE',dir+target+'/three-LICENSE.txt');
  await copy(dir+'node_modules/ws/LICENSE',dir+target+'/ws-LICENSE.txt');
  await copy(dir+'art/ORIGIN.md',dir+target+'/ORIGIN.txt');
  await publish(dir+staged,dir+target+'/main.js');
  console.log('Сборка готова: '+target+'/');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await compile(process.argv.includes('--solo'));
