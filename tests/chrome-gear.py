"""Optional Playwright E2E, two fresh Chromium contexts and an ephemeral loopback server.
npm run build; python -B tests/chrome-gear.py [--chrome PATH] [--shots FOLDER] [--part gear|cargo|doors]
Requires playwright and Pillow. The WebSocket observer only reads the two test clients' own
messages. All movement, interaction and camera angles are real page input (no debug commands).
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
ap.add_argument('--part',choices=['gear','cargo','doors','all'],default='all')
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
        browser=pw.chromium.launch(headless=True,executable_path=str(browser_path),args=['--mute-audio','--disable-background-networking'])
        print('Chrome',browser.version,'1440x900; local QA only')
        try:
            failures=[];resources={};messages=[]
            def newpage():
                p=browser.new_page(locale='ru-RU',viewport={'width':1440,'height':900},device_scale_factor=1)
                p.set_default_timeout(22000)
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
            for part in (['gear','cargo','doors'] if args.part=='all' else [args.part]):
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
                def until(test,timeout=6):
                    end=time.monotonic()+timeout
                    while time.monotonic()<end:
                        a.wait_for_timeout(40)
                        if test():return
                    raise AssertionError(str(test))
                def aim(i,yaw,pitch):
                    c=(a,b)[i]
                    pos=mousepos[i]
                    for _ in range(4):
                        yd=(yaw-sent[i]['yaw']+math.pi)%(2*math.pi)-math.pi
                        pd=pitch-sent[i]['pitch']
                        if abs(yd)<.003 and abs(pd)<.003:return
                        pos[0]+=round(yd/.0026);pos[1]-=round(pd/.0026)
                        c.mouse.move(*pos)
                        c.wait_for_timeout(220)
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
                    return Image.open(io.BytesIO(c.screenshot(timeout=18000))).convert('RGB')
                def pair(k):
                    a.wait_for_timeout(480)
                    one=frame(a);other=frame(b)
                    if k in (0,4,10):
                        one.save(root/('PF-Local-'+str(k)+'.png'));other.save(root/('PF-Witness-'+str(k)+'.png'))
                    def crop(im,roi):
                        w,h=im.size
                        x,y,x1,y1=roi
                        return im.crop((int(x*w),int(y*h),int(x1*w),int(y1*h)))
                    hand=crop(one,(.62,.387,1,1))
                    remote=crop(other,(.328,.273,.57,.659))
                    assert ImageStat.Stat(hand.convert('L')).stddev[0]>9
                    assert ImageStat.Stat(remote.convert('L')).stddev[0]>9
                    bank[k]=[hand.resize((256,256)),remote.resize((256,256))]
                def sheet(name,begin,end):
                    out=Image.new('RGB',(4*260,((end-begin+1)//2)*260),(12,14,14))
                    for i in range(begin,end):
                        for col,img in enumerate(bank[i]):out.paste(img,(((i-begin)%2*2+col)*260,(i-begin)//2*260))
                    out.save(root/(name+'.png'))
                bank={}
                def front():
                    walk(0,6.4,17.57);view(0,6.48,16,1.14)
                    a.keyboard.press('e');until(lambda:states[1]['open'][-1]==1)
                    walk(0,6.4,13.15);walk(1,6.4,14.52)
                if part!='gear':front()
                if part=='gear':
                    for k in range(10):
                        rack=next(q for q in states[0]['kit'] if q['tool']==k and q['place']=='rack')
                        walk(0,6.4,rack['z']);walk(1,6.4,rack['z']+1.47)
                        view(0,rack['x'],rack['z'],rack['y'])
                        a.keyboard.press('e');until(lambda:joint(0,k))
                        see(0,1,1.53);see(1,0)
                        pair(k)
                        if k>=8:continue
                        prev=player()['pose'];aim(0,0,-.34)
                        if k<5:
                            a.keyboard.press('Space')
                            until(lambda:player(0,1)['pose']!=prev and player(0,1)['pose']['k']=='use')
                        a.keyboard.press('g')
                        until(lambda:joint(0,-1))
                        print('1P / observer / powered or carried',k)
                    front()
                    for i,k in enumerate((8,9)):
                        a.keyboard.press(str(i+1));until(lambda:joint(0,k))
                        aim(0,0,-.3);a.keyboard.press('Space')
                        until(lambda:player(0,1)['pose']['k']=='use')
                        a.wait_for_timeout(910)
                    sheet('PF-Kit-1',0,6);sheet('PF-Kit-2',6,10)
                    assert resources.get('field-kit.bin')==200
                    diag=diagnose(b);assert 'Комплект: 20' in diag and 'Основной' in diag
                    # A constant remote placeholder must not satisfy a change of instruments.
                    for i,j in ((0,3),(0,4),(2,7),(3,5),(6,8)):
                        diff=ImageChops.difference(bank[i][1],bank[j][1])
                        mean=ImageStat.Stat(diff.convert('L')).mean[0]
                        assert mean>1.05,(i,j,mean)
                    a.keyboard.down('c');until(lambda:player(0,1)['crouch'])
                    b.wait_for_timeout(440);snap('PF-Crouch',b)
                    a.keyboard.up('c')
                    until(lambda:not player(0,1)['crouch'])
                    # View the same investigator from beyond the low LOD crossover.
                    walk(0,6.39,8.24);see(0,1);see(1,0)
                    b.wait_for_timeout(330);snap('PF-Distance',b)
                elif part=='cargo':
                    def collect(oid,k,charge):
                        q=states[0]['loose'][oid]
                        view(0,q['x'],q['z'],q['y'])
                        a.wait_for_timeout(320)
                        print('pickup',q['type'],a.locator('#prompt').inner_text())
                        a.keyboard.press('e')
                        until(lambda:all(player(0,j)['carry']==oid for j in (0,1)))
                        see(0,1,1.54);see(1,0)
                        pair(k)
                        if k==10:
                            # Keep the mug during a pause and during re-entry. Never throw on a journal release.
                            a.mouse.down();until(lambda:player(0,1)['wind'] is not None)
                            a.keyboard.press('Escape')
                            until(lambda:player(0,1)['wind'] is None)
                            a.mouse.up()
                            clickctl(0,'[data-act="resume"]');restore(0)
                            assert player()['carry']==oid
                            reload(0)
                            assert player(0,1)['carry']==player()['carry']==oid
                        x0,z0=player()['x'],player()['z']
                        aim(0,math.atan2(6.4-x0,z0-12.6),-.09)
                        a.mouse.down();until(lambda:player(0,1)['wind'] is not None)
                        a.wait_for_timeout(charge)
                        a.mouse.up()
                        until(lambda:states[1]['loose'][oid].get('air') and player(0,1)['pose']['k']=='throw')
                        until(lambda:all(not ss['loose'][oid].get('air') for ss in states))
                        one=states[0]['loose'][oid]
                        two=states[1]['loose'][oid]
                        assert one==two and not one['owner']
                        assert math.hypot(one['x']-x0,one['z']-z0)>.28
                        assert any(e['kind']=='impact' for e in states[1]['events'])
                        print('landing',one['type'],[round(one[v],3)for v in ('x','y','z','heading','turn')])
                    walk(0,4.74,11.84);walk(1,6.26,12.42)
                    collect(11,10,340)
                    view(0,4.26,10.82,.68)
                    h=pull(0,.51);assert h['kind']=='drawer' and .48<h['value']<.54,h
                    h=pull(0,-1);assert h['value']==0,h
                    walk(0,4.14,14.17);walk(1,5.61,13.66)
                    collect(12,13,610)
                    walk(0,6.42,12.8);walk(1,6.13,12.73)
                    walk(0,12.57,12.8);walk(1,12.62,12.72)
                    walk(0,15.16,13.91);walk(1,13.56,13.58)
                    collect(14,12,140)
                    walk(0,12.74,12.61);walk(1,12.74,12.6)
                    walk(0,12.75,10.85)
                    view(0,12.8,9.6,1.32)
                    if not states[0]['open'][9]:
                        a.keyboard.press('e')
                        until(lambda:states[1]['open'][9])
                    walk(0,12.72,6.73);walk(1,12.8,6.72)
                    walk(0,14.42,6.74)
                    collect(10,11,450)
                    sheet('PF-Carry',10,14)
                    walk(0,11.98,6.39);walk(0,11.37,5.08);walk(0,10.59,5.14)
                    view(0,10.49,4.25,.51)
                    h=pull(0,.49);assert h['kind']=='cupboard' and .47<h['value']<.52,h
                    view(0,10.55,3.83,1.14)
                    a.keyboard.press('e')
                    until(lambda:states[1]['fittings'][5])
                    snap('PF-Sink',a)
                    a.keyboard.press('e')
                    until(lambda:not states[1]['fittings'][5])
                    print('drawer, cupboard and tap OK')
                else:
                    walk(0,6.4,12.78)
                    walk(0,8.45,12.79)
                    view(0,10.3,13.68,1.16)
                    h=pull(0,-.46)
                    assert h['kind']=='door' and .50<h['value']<.56,h
                    until(lambda:states[1]['open'][10]==h['value'])
                    view(0,10.18,13.19,1.16)
                    h=pull(0,1);assert h['value']==1,h
                    walk(0,10.85,12.78)
                    walk(0,15.13,12.78)
                    walk(0,15.15,11.86)
                    view(0,14.94,10.72,1.19)
                    print('wardrobe',a.locator('#prompt').inner_text(),player()['x'],player()['z'])
                    h=pull(0,.42)
                    assert h['id']==11 and h['part']==0 and .4<h['value']<.45,h
                    first=states[0]['angles'][11]
                    until(lambda:states[1]['angles'][11]==first)
                    snap('PF-Wardrobe',a)
                    h=pull(0,.26,True)
                    a.keyboard.press('j')
                    until(lambda:player()['handle'] is None)
                    a.mouse.up();act('trace:e:1',a).click()
                    a.keyboard.press('j');restore(0)
                    view(0,14.9,10.72,1.19)
                    h=pull(0,1)
                    print('first open',h)
                    view(0,15.39,10.72,1.19)
                    h=pull(0,1)
                    print('second open',h)
                    assert states[0]['angles'][11]==[1,1],states[0]['angles'][11]
                    walk(0,15.15,10.22,.12)
                    assert player()['inside']==11,player()
                    view(0,14.7,11.17,1.2)
                    h=pull(0,-1)
                    print('from inside',h)
                    view(0,15.56,11.17,1.21)
                    h=pull(0,-1)
                    print('closed',h)
                    until(lambda:player()['hidden']==8 and player(0,1)['hidden']==8)
                    a.keyboard.press('x')
                    aim(0,math.pi,-.13)
                    snap('PF-Hide',a)
                    a.keyboard.press('e')
                    until(lambda:player()['hidden']==None and states[1]['angles'][11]==[1,1])
                    walk(0,15.15,11.94)
                    assert player()['inside'] is None
                    view(0,15.7,10.82,1.21)
                    h=pull(0,-.57,True)
                    saved=states[0]['angles'][11]
                    reload(0)
                    until(lambda:player(0,1)['handle'] is None)
                    assert states[0]['angles'][11]==states[1]['angles'][11]==saved
                    print('post-reload',saved)
                assert not failures,failures[:3]
                assert not messages,messages[:3]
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
