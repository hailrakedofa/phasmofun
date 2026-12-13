"""PhasmoFun loadout and hinged-entry E2E. Requires Playwright, Pillow and Chrome.
Run after npm run build: python -B tests/chrome-loadout.py [--chrome PATH] [--shots DIR].
Two fresh browser contexts, production entry point and WebSocket packets observed
read-only. No debug commands, teleports, state edits or user profiles.
"""
# Automated pointer lock can steal the cursor even in headless Chromium.
# This gate precedes Playwright imports, profile creation and QA server startup.
import os, sys
if (sys.platform != 'linux' or os.environ.get('PF_ISOLATED_QA') != '1'
        or any(os.environ.get(k) for k in ('DISPLAY','WAYLAND_DISPLAY','WSL_DISTRO_NAME','WSL_INTEROP'))):
    raise SystemExit('Only a dedicated, display-free Linux QA VM with PF_ISOLATED_QA=1 is supported. On a personal desktop use npm run check.')
from PIL import Image, ImageStat, ImageChops
import io, tempfile
import argparse, math, os, re, secrets, shutil, subprocess, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ap=argparse.ArgumentParser()
ap.add_argument('--chrome',default=os.environ.get('CHROME_BIN') or shutil.which('google-chrome') or shutil.which('chromium'))
ap.add_argument('--shots',type=Path)
args=ap.parse_args()
scratch=tempfile.TemporaryDirectory(prefix='field-loadout-')
root=args.shots or Path(scratch.name)
root.mkdir(exist_ok=True,parents=True)
work=Path(__file__).resolve().parent.parent
browser_path=args.chrome
assert browser_path, 'Pass --chrome /path/to/chromium'
assert (work/'dist'/'v7'/'main.js').is_file(),'Build first: npm run build'

nonce=secrets.token_hex(12)
boot="""import {launch} from './server.js';
const run=await launch(0,{host:'127.0.0.1'});
console.log(process.argv[1]+':'+run.port);
process.stdin.resume();
process.stdin.once('end',async()=>{await run.close();process.exit(0)});
"""
child=subprocess.Popen(['node','--input-type=module','-e',boot,nonce],cwd=str(work),stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
try:
    line=child.stdout.readline().strip()
    assert re.fullmatch(nonce+r':[0-9]+',line),line
    url='http://127.0.0.1:'+line.split(':')[1]+'/'
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,executable_path=str(browser_path),args=['--mute-audio','--disable-background-networking','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        print('Chrome',browser.version,'1440x900; local QA only')
        try:
            failures=[];resources={};messages=[]
            def newpage():
                p=browser.new_page(locale='ru-RU',viewport={'width':1440,'height':900},device_scale_factor=1)
                p.set_default_timeout(60000)
                p.route('**/*',lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
                p.on('response',lambda resp: resources.update({resp.url[len(url):]:resp.status}))
                p.on('requestfailed',lambda req:failures.append(('request',req.url[len(url):],req.failure)))
                p.on('pageerror',lambda err:failures.append(('js',str(err)[:280])))
                p.on('console',lambda msg:messages.append((msg.type,msg.text[:380])) if msg.type in ('error','warning') else None)
                return p
            def act(name,page):return page.locator('[data-act="'+name+'"]:visible').first
            def snap(name,c):
                frame(c).save(root/(name+'.png'))
            def diagnose(c):
                c.keyboard.press('F8')
                report=c.locator('#renderStatus')
                expect(report).to_be_visible()
                value=report.inner_text();print(value)
                c.keyboard.press('F8')
                return value
            for part in ['loadout']:
                print('Testing',part)
                p=newpage()
                import json, math
                states=[None,None]; ids=[None,None]; sent=[None,None]
                def observe(client,i):
                    def incoming(raw):
                        d=json.loads(raw)
                        if d['kind'] in ('start','state'):states[i]=d['state']
                        elif d['kind']=='ticket':ids[i]=d['id']
                    def outgoing(raw):
                        d=json.loads(raw)
                        if d['kind']=='input':sent[i]=d
                    def hook(ws):
                        ws.on('framereceived',incoming);ws.on('framesent',outgoing)
                    client.on('websocket',hook)
                def player(i=0,at=0):
                    return next(q for q in states[at]['players'] if q['id']==ids[i])
                def until(test,timeout=15):
                    end=time.monotonic()+timeout
                    while time.monotonic()<end:
                        a.wait_for_timeout(40)
                        if test():return
                    raise AssertionError((test.__code__.co_firstlineno, failures, messages, player(), a.locator('#prompt').inner_text()))
                def aim(i,yaw,pitch):
                    c=(a,b)[i]
                    pos=mousepos[i]
                    for _ in range(6):
                        yd=(yaw-sent[i]['yaw']+math.pi)%(2*math.pi)-math.pi
                        pd=pitch-sent[i]['pitch']
                        if abs(yd)<.003 and abs(pd)<.003:return
                        pos[0]+=round(yd/.0026);pos[1]-=round(pd/.0026)
                        old=sent[i]
                        c.mouse.move(*pos)
                        # Wait for a different input packet, not just a fixed GPU budget.
                        expire=time.monotonic()+3.8
                        while time.monotonic()<expire and sent[i]['yaw']==old['yaw'] and sent[i]['pitch']==old['pitch']:
                            c.wait_for_timeout(45)
                    raise AssertionError((yaw,pitch,sent[i]))
                a,b=p,newpage()
                observe(a,0);observe(b,1);mousepos=[]
                a.goto(url,wait_until='domcontentloaded')
                act('network',a).click()
                a.locator('#nick').fill('Маяк')
                act('make',a).click()
                invitation=a.locator('#inviteLink').input_value()
                assert re.fullmatch(re.escape(url)+r'#room=[0-9A-F]{16}',invitation)
                b.goto(invitation,wait_until='domcontentloaded')
                b.locator('#nick').fill('Гость')
                act('join',b).click();expect(a.locator('#panel')).to_contain_text('Гость')
                act('launch',a).click()
                for client in (a,b):
                    expect(client.locator('#captureMouse')).to_be_visible(timeout=30000)
                    bounds=client.locator('#captureMouse').bounding_box()
                    mousepos.append([bounds[k]+bounds[v]/2 for k,v in [('x','width'),('y','height')]])
                    client.locator('#captureMouse').click()
                    client.wait_for_function("document.pointerLockElement!==null")
                until(lambda:all(sent) and all(states))
                def view(i,x,z,y=1.25):
                    p=player(i)
                    aim(i,math.atan2(x-p['x'],p['z']-z),math.atan2(y-1.616,math.hypot(x-p['x'],z-p['z'])))
                def walk(i,x,z,tol=.17):
                    client=(a,b)[i]
                    for k in range(12):
                        q=player(i);d=math.hypot(q['x']-x,q['z']-z)
                        if d<tol:return
                        aim(i,math.atan2(x-q['x'],q['z']-z),-.14)
                        slow=d<.9
                        if slow:client.keyboard.down('c')
                        client.keyboard.down('w')
                        start=time.monotonic()
                        speed=.94 if slow else 1.6
                        while time.monotonic()-start<d*.88/speed+.25:
                            client.wait_for_timeout(35)
                            u=player(i)
                            if (x-u['x'])*(x-q['x'])+(z-u['z'])*(z-q['z'])<d*(.105 if slow else .22):break
                        client.keyboard.up('w')
                        if slow:client.keyboard.up('c')
                        client.wait_for_timeout(330)
                    raise AssertionError(('walk',i,x,z,player(i)))
                def pull(i,n,keep=False):
                    c=(a,b)[i];c.mouse.down()
                    until(lambda:player(i)['handle'] is not None)
                    y=round(n*(1.16 if abs(n)==1 else 1)/.0048)
                    mousepos[i][1]+=y
                    c.mouse.move(*mousepos[i],steps=4)
                    c.wait_for_timeout(310)
                    h=player(i)['handle'];assert h,h
                    if not keep:
                        c.mouse.up()
                        until(lambda:not player(i,0)['handle'] and not player(i,1)['handle'])
                    return h
                def clickctl(i,control):
                    el=(a,b)[i].locator(control).first
                    el.wait_for(state='visible',timeout=18000)
                    bb=el.bounding_box()
                    mousepos[i]=[bb['x']+bb['width']/2,bb['y']+bb['height']/2];el.click()
                def restore(i):
                    c=(a,b)[i]
                    c.wait_for_timeout(450)
                    if not c.evaluate("!!document.pointerLockElement"):clickctl(i,'#captureMouse')
                    c.wait_for_function('!!document.pointerLockElement')
                    c.wait_for_timeout(290)
                def reload(i):
                    c=(a,b)[i]
                    old=ids[i];c.reload(wait_until='domcontentloaded')
                    clickctl(i,'[data-act="resume"]')
                    restore(i)
                    assert ids[i]==old
                def joint(i,n):
                    return all(player(i,j)['tool']==n and player(i,j)['carry'] is None for j in (0,1))
                def see(i,j,head=1.35):
                    q=player(j);view(i,q['x'],q['z'],head)
                def frame(c):
                    return Image.open(io.BytesIO(c.screenshot(timeout=60000))).convert('RGB')
                assert all(player(i)['tool']==-1 and player(i)['slots']==[None]*3 for i in (0,1))
                assert len(states[0]['kit'])==15
                racks={q['tool']:q for q in states[0]['kit'] if q['place']=='rack'}
                walk(0,6.36,26.81)
                for i,tool in enumerate((1,2,3)):
                    rack=racks[tool]
                    view(0,rack['x'],rack['z'],rack['y'])
                    expect(a.locator('#prompt')).to_contain_text('Взять')
                    if not i:snap('PF-Rack',a)
                    a.keyboard.press('e')
                    until(lambda:joint(0,tool))
                    assert sum(k is not None for k in player()['slots'])==i+1
                # The selection key is a belt index, not an arbitrary tool number.
                saved=player()['slots'][:]
                a.keyboard.press('8');a.wait_for_timeout(200)
                assert joint(0,3)
                view(0,racks[8]['x'],racks[8]['z'],racks[8]['y'])
                expect(a.locator('#prompt')).to_contain_text('3 / 3')
                a.keyboard.press('e');a.wait_for_timeout(420)
                assert player()['slots']==saved and joint(0,3)
                a.keyboard.press('1')
                until(lambda:joint(0,1))
                aim(0,0,-.35)
                a.keyboard.press('Space')
                until(lambda:all(player(0,j)['on'] for j in (0,1)))
                k=saved[0]
                a.keyboard.press('g')
                until(lambda:all(st['kit'][k]['place']=='floor' for st in states))
                assert all(st['kit'][k]['on'] and st['kit'][k]['owner'] is None for st in states)
                assert player()['slots']==[None,saved[1],saved[2]]
                floor=states[0]['kit'][k]
                print('floor EMF',floor,flush=True)
                walk(1,floor['x'],floor['z']+1.05)
                view(1,floor['x'],floor['z'],floor['y'])
                expect(b.locator('#prompt')).to_contain_text('ЭМП')
                snap('PF-Ground-Guest',b)
                b.keyboard.press('e')
                until(lambda:joint(1,1) and player(1)['on'])
                assert player(1)['slots'][0]==k
                assert all(st['kit'][k]['owner']==ids[1] for st in states)
                aim(1,0,-.86);b.keyboard.press('e')
                until(lambda:all(st['kit'][k]['place']=='floor' for st in states))
                floor=states[1]['kit'][k]
                assert floor['on'] and not floor.get('air')
                view(1,floor['x'],floor['z'],floor['y'])
                b.keyboard.press('e')
                until(lambda:joint(1,1))
                reload(1)
                until(lambda:joint(1,1) and player(1)['on'])
                assert player(1)['slots'][0]==k and player(0)['slots'][1:]==saved[1:]
                print('slots, toss, transfer, E placement, reload OK',flush=True)
                walk(0,6.37,17.60)
                view(0,6.52,16,1.14)
                expect(a.locator('#prompt')).to_contain_text('дверь')
                a.mouse.down();until(lambda:player()['handle'] is not None)
                begin=player()['z']
                a.keyboard.down('w')
                mousepos[0][1]+=92
                a.mouse.move(*mousepos[0],steps=4)
                until(lambda:player()['moving'] and player()['handle'] and player()['handle']['value']>.32)
                a.keyboard.up('w');a.mouse.up()
                until(lambda:all(not player(0,j)['handle'] for j in (0,1)))
                angle=states[0]['open'][-1]
                assert .35<angle<.55 and begin-player()['z']>.02,(angle,begin,player())
                until(lambda:states[1]['open'][-1]==angle)
                a.wait_for_timeout(400)
                assert states[0]['open'][-1]==angle
                snap('PF-Hinged-Entry',a)
                print('walk + free angle',angle,'travel',begin-player()['z'],flush=True)
                view(0,6.75,15.51,1.18)
                a.mouse.down();until(lambda:player()['handle'] is not None)
                a.keyboard.press('j')
                until(lambda:all(not player(0,j)['handle'] for j in (0,1)))
                a.mouse.up();a.keyboard.press('j');restore(0)
                view(0,6.75,15.51,1.18)
                a.keyboard.press('e')
                until(lambda:all(st['open'][-1]==1 for st in states))
                walk(0,6.40,14.08)
                assert player()['z']<15.0
                print('journal cancels grip, full entry OK',flush=True)
                assert not failures,failures[:3]
                errors=[m for m in messages if m[0]=='error' or ('shader' in m[1].lower() and 'compile' in m[1].lower())]
                assert not errors,errors[:3]
                print('Other browser warnings:',messages[:3])
                a.context.close();b.context.close()
                print('PASS',part)
        finally:
            browser.close()
finally:
    child.stdin.close()
    try:child.wait(timeout=5)
    except subprocess.TimeoutExpired:
        child.terminate()
        child.wait(timeout=5)
    scratch.cleanup()
