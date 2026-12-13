"""Render each sound with a real Web Audio graph in a silent OfflineAudioContext.
No microphone, recorded samples, browser profiles, external URLs, or speaker output.
Run from the project root: python -B tests/chrome-audio.py [--chrome PATH].
"""
# Automated pointer lock can steal the cursor even in headless Chromium.
# This gate precedes Playwright imports, profile creation and QA server startup.
import os, sys
if (sys.platform != 'linux' or os.environ.get('PF_ISOLATED_QA') != '1'
        or any(os.environ.get(k) for k in ('DISPLAY','WAYLAND_DISPLAY','WSL_DISTRO_NAME','WSL_INTEROP'))):
    raise SystemExit('Only a dedicated, display-free Linux QA VM with PF_ISOLATED_QA=1 is supported. On a personal desktop use npm run check.')
import argparse,json,os,shutil,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser()
ap.add_argument('--chrome',default=os.getenv('CHROME_BIN') or shutil.which('google-chrome') or shutil.which('chromium'))
args=ap.parse_args()
chrome=args.chrome
assert chrome, 'Pass --chrome /path/to/chromium on a dedicated Linux VM'
root=Path(__file__).resolve().parent.parent
source="""import {AudioDesk} from './ui/audio.js';
import {soundPath} from './game/acoustics.js';
import {Field} from './game/field.js';
window.renderCues=async()=>{
 const f=new Field({seed:87}),origin={x:8,z:12.8},emitter={x:10.32,z:12.8},stats={};
 const dry={gain:1,pan:0,cut:14000,wet:.14};
 async function record(key,make,vol=.56){
   const desk=new AudioDesk({volume:vol});desk.start();
   make(desk);
   const audio=await desk.ctx.startRendering();
   const left=audio.getChannelData(0),right=audio.getChannelData(1);
   let l=0,r=0,peak=0,tail=0,hf=0;
   for(let i=0;i<left.length;i++){
     const x=left[i],y=right[i];l+=x*x;r+=y*y;
     peak=Math.max(peak,Math.abs(x),Math.abs(y));
     if(i>0)hf+=(x-left[i-1])**2+(y-right[i-1])**2;
     if(i>left.length-2500)tail=Math.max(tail,Math.abs(x),Math.abs(y));
   }
   stats[key]={rms:Math.sqrt((l+r)/(2*left.length)),peak,tail,bright:Math.sqrt(hf/(l+r||1)),left:l,right:r};
 }
 const tap=(desk,floor,kind='foot',path=dry)=>desk.step({kind,floor,detail:'walk',take:4,side:1},path);
 for(const floor of ['wood','concrete','rug','tile','vinyl']){
   for(const kind of ['foot','step'])await record(kind+'-'+floor,d=>tap(d,floor,kind));
 }
 for(const [key,opened,yaw] of [['right',true,0],['left',true,Math.PI],['closed',false,0]]){
   f.s.open[10]=opened;
   await record(key,d=>tap(d,'wood','foot',soundPath(f.l,f.s,origin,emitter,yaw)));
 }
 await record('mute',d=>tap(d,'tile'),0);
 await record('quarter',d=>tap(d,'tile'),.14);
 await record('voice',d=>d.throat({id:72,detail:2},dry));
 await record('choir',d=>d.throat({id:48,detail:6},dry));
 await record('loss',d=>d.lost());
 await record('crowd',d=>{for(let i=0;i<36;i++)tap(d,'concrete')},1);
 return stats;
};"""
build="""import {build} from 'esbuild';let input='';for await(const c of process.stdin)input+=c;
const r=await build({stdin:{contents:input,loader:'js',resolveDir:process.cwd()},
  write:false,bundle:true,format:'iife',minify:true,define:{AudioContext:'window.SilentTest'}});
process.stdout.write(r.outputFiles[0].contents);"""
script=subprocess.check_output(['node','--input-type=module','-e',build],input=source.encode('utf8'),cwd=root).decode('utf8')
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=chrome,args=['--mute-audio','--disable-background-networking'])
    try:
        page=browser.new_page();page.route('**/*',lambda r:r.abort())
        page.evaluate("window.SilentTest=class extends OfflineAudioContext {constructor(){super(2,144000,48000)}};void 0")
        page.add_script_tag(content=script)
        stats=page.evaluate('renderCues()')
        for k,v in stats.items():
            print(k,*[f'{v[a]:.6f}'for a in ['rms','peak','tail','bright']])
        assert stats['mute']['peak']==0
        assert stats['right']['right']>5*stats['right']['left']
        assert stats['left']['left']>5*stats['left']['right']
        assert stats['closed']['rms']<stats['right']['rms']*.65
        assert stats['closed']['bright']<stats['right']['bright']
        assert stats['quarter']['rms']<stats['foot-tile']['rms']*.31
        for k,v in stats.items():
            assert (v['rms']>.0001 or k=='mute') and v['peak']<.997 and v['tail']<1e-5,k
        for family in ['foot','step']:
            assert len(set(round(v['bright'],4)for k,v in stats.items()if k.startswith(family)))==5
        assert stats['voice']['bright']!=stats['choir']['bright']
        print('PASS',len(stats),'Web Audio graphs',browser.version)
    finally:browser.close()
