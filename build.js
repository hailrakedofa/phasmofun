import {mkdir,copyFile} from 'node:fs/promises';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {build} from 'esbuild';
export async function compile(solo=false){
  const dir=fileURLToPath(new URL('.',import.meta.url));
  const target=solo?'dist-solo':'dist';
  await mkdir(dir+target,{recursive:true});
  await build({absWorkingDir:dir,bundle:true,format:'esm',target:'es2022',entryPoints:['ui/main.js'],minify:true,
    define:{__SOLO_BUILD__:String(solo)},outfile:target+'/main.js',legalComments:'eof'});
  for(const file of ['index.html','style.css','wave.svg'])await copyFile(dir+'ui/'+file,dir+target+'/'+file);
  for(const file of ['surfaces.jpg','relief.jpg','records.bin'])await copyFile(dir+'art/'+file,dir+target+'/'+file);
  for(const [family,weight] of [['oswald',600],['manrope',500],['ibm-plex-mono',500]]){
    for(const alphabet of ['latin','cyrillic']){
      const name=family+'-'+alphabet+'-'+weight+'-normal.woff2';
      await copyFile(dir+'node_modules/@fontsource/'+family+'/files/'+name,dir+target+'/'+name);
    }
    await copyFile(dir+'node_modules/@fontsource/'+family+'/LICENSE',dir+target+'/'+family+'-LICENSE.txt');
  }
  await copyFile(dir+'node_modules/three/LICENSE',dir+target+'/three-LICENSE.txt');
  await copyFile(dir+'node_modules/ws/LICENSE',dir+target+'/ws-LICENSE.txt');
  await copyFile(dir+'art/ORIGIN.md',dir+target+'/ORIGIN.txt');
  console.log('Сборка готова: '+target+'/');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await compile(process.argv.includes('--solo'));
