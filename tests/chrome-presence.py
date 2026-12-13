"""Local-only browser regression: solo selects contract seed 214 by fixing Date.now at
creation. Co-op uses an in-process fixture to select initial location, type + cue in
a private ephemeral server. No game client changes, control endpoints or public ports.
Web Audio analyser connects ONLY to this test context's own game output, before system mute.
Requires Python Playwright, a Chrome install, and npm run build.
"""
# Automated pointer lock can steal the cursor even in headless Chromium.
# This gate precedes Playwright imports, profile creation and QA server startup.
import os, sys
if (sys.platform != 'linux' or os.environ.get('PF_ISOLATED_QA') != '1'
        or any(os.environ.get(k) for k in ('DISPLAY','WAYLAND_DISPLAY','WSL_DISTRO_NAME','WSL_INTEROP'))):
    raise SystemExit('Only a dedicated, display-free Linux QA VM with PF_ISOLATED_QA=1 is supported. On a personal desktop use npm run check.')
import json
import tempfile
import argparse, os, re, secrets, shutil, subprocess, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ap=argparse.ArgumentParser()
ap.add_argument('--chrome',default=os.environ.get('CHROME_BIN') or shutil.which('google-chrome') or shutil.which('chromium'))
ap.add_argument('--shots',type=Path)
ap.add_argument('--part',choices=['solo','duo','all'],default='all')
args=ap.parse_args()
scratch=tempfile.TemporaryDirectory(prefix='field-gear-')
root=args.shots or Path(scratch.name)
root.mkdir(exist_ok=True,parents=True)
work=Path(__file__).resolve().parent.parent
browser_path=args.chrome
assert browser_path, 'Pass --chrome /path/to/chromium on a dedicated Linux VM'
assert (work/'dist'/'v7'/'main.js').is_file(),'Build first: npm run build'

nonce=secrets.token_hex(12)

boot="""import {launch} from './server.js';
import {Field} from './game/field.js';
import {byId,randFrom} from './game/rules.js';
const step=Field.prototype.step;
Field.prototype.step=function(dt){
 const {s,g,contact:c}=this,p=s.players[0];
 if(!this.fixture){
    // Deterministic presentation fixture only. The ordinary script and
    // ordinary-ws.mjs exercise the full van route without any changes.
    Object.assign(p,{x:6.29,z:14.25});
    Object.assign(s.players[1],{x:6.4,z:24.69});
    this.enterSite();
    this.fixture=1;this.type=byId(11);this.traces=[...this.type.set];
    c.rhythm=randFrom(510);c.rand=randFrom(312);this.rand=randFrom(612);
    g.nextRoam=g.nextEvent=g.nextAction=g.nextHunt=5000;s.shape=1;
    Object.assign(g,{x:p.x+.49,z:p.z-3.16,yaw:Math.PI+.166,path:[]});
 }
 if(this.fixture===1&&!p.light){
    if(!c.startEvent('still'))throw Error('event unavailable');
    c.event.form=0;c.event.until=s.time+4;this.fixture=2;
 }
 if(this.fixture===2&&p.light){
    if(c.event)c.finishEvent();
    if(!c.startEvent('air'))throw Error('event unavailable');
    // Type 11 deliberately replaces air with a crossing.
    if(c.event.k!=='cross')throw Error('wrong variant');
    c.event.form=2;c.event.until=s.time+3.2;this.fixture=3;
 }
 if(this.fixture===3&&!p.light){
    if(c.event)c.finishEvent();
    Object.assign(g,{x:p.x-.24,z:p.z-7.03,yaw:Math.PI-.038,nextHunt:0,nextRoam:5000});
    c.faint=0;c.rhythm=randFrom(862);
    if(!this.beginHunt())throw Error('hunt unavailable');
    this.fixture=4;
 }
 step.call(this,dt);
};
const run=await launch(0,{host:'127.0.0.1'});
console.log(process.argv[1]+':'+run.port);
process.stdin.resume();
process.stdin.once('end',async()=>{await run.close();process.exit(0)});
"""
probe="""(()=>{
const wire=AudioNode.prototype.connect;
window.levels=[];
AudioNode.prototype.connect=function(to,...rest){
 const result=wire.call(this,to,...rest);
 if(to===this.context.destination){
   const meter=this.context.createAnalyser();meter.fftSize=2048;wire.call(this,meter);
   const sample=new Float32Array(meter.fftSize);
   setInterval(()=>{
     meter.getFloatTimeDomainData(sample);
     let power=0,peak=0;
     for(const x of sample){power+=x*x;peak=Math.max(peak,Math.abs(x))}
     levels.push([Math.sqrt(power/sample.length),peak]);
   },44);
 }
 return result;
}
})()"""
child=subprocess.Popen(['node','--input-type=module','-e',boot,nonce],cwd=str(work),stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
try:
    line=child.stdout.readline().strip()
    assert re.fullmatch(nonce+r':[0-9]+',line),line
    url='http://127.0.0.1:'+line.split(':')[1]+'/'
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,executable_path=str(browser_path),args=['--mute-audio','--disable-background-networking'])
        print('Chrome',browser.version,'1440x900; local QA only')
        try:
            failures=[];resources={};messages=[]
            def newpage():
                p=browser.new_page(locale='ru-RU',viewport={'width':1440,'height':900},device_scale_factor=1)
                p.set_default_timeout(30000)
                p.route('**/*',lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
                p.on('response',lambda resp: resources.update({resp.url[len(url):]:resp.status}))
                p.on('requestfailed',lambda req:failures.append(('request',req.url[len(url):],req.failure)))
                p.on('pageerror',lambda err:failures.append(('js',str(err)[:280])))
                p.on('console',lambda msg:messages.append((msg.type,msg.text[:380])) if msg.type in ('error','warning') else None)
                p.add_init_script(probe)
                return p
            def act(name,page):return page.locator('[data-act="'+name+'"]:visible').first

            def shot(p,key):
                if args.shots:p.screenshot(path=str(root/(key+'.png')),timeout=15000)
            def top(p,count=0):
                return p.evaluate('(n)=>levels.slice(-n).reduce((v,r)=>[Math.max(v[0],r[0]),Math.max(v[1],r[1])],[0,0])',count)
            def clock(p):
                return p.locator('#phase').inner_text()
            def inspect(p):
                p.keyboard.press('F8')
                report=p.locator('#renderStatus').inner_text()
                p.keyboard.press('F8')
                assert 'Основной шейдер' in report and 'Комплект: 20' in report,report
            if args.part in ('solo','all'):
                p=newpage();p.goto(url,wait_until='domcontentloaded')
                act('modes',p).click();act('mode:2',p).click()
                p.evaluate('window.saveClock=Date.now;Date.now=()=>214')
                act('start',p).click()
                p.evaluate('Date.now=saveClock')
                act('enter',p).click()
                p.wait_for_function('!!document.pointerLockElement')
                p.keyboard.down('w')
                try:expect(p.locator('#prompt')).to_contain_text('Открыть дверь',timeout=31000)
                finally:p.keyboard.up('w')
                p.keyboard.press('e');p.keyboard.down('w')
                try:expect(p.locator('#location')).to_contain_text('Прихожая',timeout=11000)
                finally:p.keyboard.up('w')
                p.keyboard.press('q');inspect(p);p.wait_for_timeout(670)
                print('Solo',clock(p),'entry RMS/peak',top(p))
                assert top(p)[0]>.002
                expect(p.locator('#phase')).to_contain_text('ЗАМКИ',timeout=42000)
                shot(p,'Solo-Grace')
                expect(p.locator('#phase')).to_contain_text('ОХОТА',timeout=11000)
                p.wait_for_timeout(890);shot(p,'Solo-Approach')
                expect(p.locator('#lastSignal')).to_be_visible(timeout=23000)
                assert not p.evaluate('!!document.pointerLockElement')
                p.wait_for_timeout(310);shot(p,'Solo-Contact')
                expect(act('retry',p)).to_be_visible(timeout=10000)
                expect(p.locator('#panel')).to_contain_text('Контакт')
                expect(p.locator('#panel')).to_contain_text('Голод')
                p.wait_for_timeout(680);shot(p,'Solo-Report')
                print('Solo mix RMS/peak before mute',top(p),'tail',top(p,5))
                assert .006<top(p)[0] and top(p)[1]<.995 and top(p,5)[0]<.00005
                act('retry',p).click();act('enter',p).click()
                expect(p.locator('#location')).to_contain_text('Фургон')
                p.context.close();print('PASS solo hunt, loss, report and retry')
            if args.part in ('duo','all'):
                a,b=newpage(),newpage()
                ids=[None,None];snap=[None,None];states=[{},{}];events=[{},{}]
                def observe(p,i):
                    def incoming(raw):
                        packet=json.loads(raw)
                        if packet['kind']=='ticket':ids[i]=packet['id']
                        if packet['kind'] not in ('state','start'):return
                        s=snap[i]=packet['state']
                        if s['phase']!='end':
                            assert 'type' not in s and 'chase' not in s and s['reports'] is None
                        states[i][s['time']]=[s['phase'],s['figure']]
                        for e in s['events']:events[i][e['id']]=e
                    p.on('websocket',lambda ws:ws.on('framereceived',incoming))
                observe(a,0);observe(b,1)
                def wait(pred,limit=9):
                    until=time.monotonic()+limit
                    while time.monotonic()<until:
                        a.wait_for_timeout(38)
                        if pred():return
                    raise AssertionError(('wait expired',[(s['phase'],s['time'])if s else None for s in snap]))
                a.goto(url,wait_until='domcontentloaded')
                act('network',a).click();a.locator('#nick').fill('Маяк');act('make',a).click()
                invitation=a.locator('#inviteLink').input_value()
                assert re.fullmatch(re.escape(url)+r'#room=[0-9A-F]{16}',invitation)
                b.goto(invitation,wait_until='domcontentloaded')
                b.locator('#nick').fill('Гость');act('join',b).click()
                expect(a.locator('#panel')).to_contain_text('Гость')
                act('launch',a).click()
                for client in (a,b):
                    client.locator('#captureMouse').click(timeout=34000)
                    client.wait_for_function('!!document.pointerLockElement')
                    inspect(client)
                for key,kind,shotname in [('f','still','Event-Still'),('f','cross','Event-Cross')]:
                    a.keyboard.press(key)
                    wait(lambda:all(s and s['presence'] and s['presence']['mode']==kind for s in snap))
                    a.wait_for_timeout(530);shot(a,shotname);shot(b,shotname+'-Partner')
                    assert all(s['phase']=='field' and not s['players'][0]['dead'] for s in snap)
                a.keyboard.press('f');wait(lambda:all(s['phase']=='grace'for s in snap))
                assert all(s['figure'] is None for s in snap)
                at=snap[0]['phaseUntil']
                wait(lambda:all(s['phase']=='hunt' and s['figure'] and s['figure']['visible'] for s in snap),12)
                a.wait_for_timeout(1020);shot(b,'Duo-Hunt')
                wait(lambda:all(s['players'][0]['dead'] for s in snap),12)
                expect(a.locator('#lastSignal')).to_be_visible();shot(a,'Duo-Contact')
                expect(a.locator('#witness')).to_be_visible(timeout=7500)
                expect(a.locator('#witnessName')).to_contain_text('Гость')
                assert all(not s['players'][1]['dead'] for s in snap)
                assert snap[0]['players'][0]['loss']==snap[1]['players'][0]['loss']
                assert not a.evaluate('!!document.pointerLockElement')
                shot(a,'Duo-Witness')
                common=sorted(set(states[0])&set(states[1]))
                same=[t for t in common if states[0][t][0]=='hunt']
                assert len(same)>20 and all(states[0][t]==states[1][t] for t in same)
                visible=sum(bool(states[0][t][1]['visible']) for t in same)
                assert visible>0 and visible<len(same)
                for stream in events:
                    assert len([e for e in stream.values() if e['kind']=='caught'])==1
                    steps=[e for e in stream.values()if e['kind']=='foot' and e['t']>=at-5.99]
                    assert len(steps)>2 and all(e['t']>=at-.00001 for e in steps)
                print('Co-op matching snapshots',len(same),'lit',visible,'step times',[round(e['t']-at,3) for e in steps])
                print('Peak mix before mute',top(a),top(b));assert top(a)[1]<.995 and top(b)[1]<.995
                act('watchSound',a).click();a.wait_for_timeout(860)
                assert top(a,6)[0]<.00005,top(a,6)
                act('watchSound',a).click();a.wait_for_timeout(720)
                assert top(a,6)[0]>.001,top(a,6)
                a.keyboard.press('Escape');act('watchBack',a).click()
                old=ids[0];a.reload(wait_until='domcontentloaded')
                expect(a.locator('#witness')).to_be_visible(timeout=30000);assert old==ids[0]
                assert not a.locator('#lastSignal').is_visible()
                assert snap[0]['players'][0]['dead'] and not snap[0]['players'][0].get('disconnect')
                expect(a.locator('#witnessName')).to_contain_text('Гость')
                b.keyboard.down('ArrowLeft')
                wait(lambda:-1.65<snap[1]['players'][1]['yaw']<-1.34,7)
                b.keyboard.up('ArrowLeft');b.wait_for_timeout(230)
                b.keyboard.press('e');act('depart',b).click(timeout=6600)
                for client in (a,b):expect(act('retry',client)).to_be_visible()
                assert snap[0]['reports']==snap[1]['reports']
                a.context.close();b.context.close()
                print('PASS duo cues, hunt, contact, spectator, mute, resume, common report')
            assert not failures,failures[:3]
            assert not messages,messages[:3]
            print('PASS: no JS, GL or network errors')
        finally:
            browser.close()
finally:
    child.stdin.close()
    try:child.wait(timeout=5)
    except subprocess.TimeoutExpired:
        child.terminate()
        child.wait(timeout=5)
    scratch.cleanup()
