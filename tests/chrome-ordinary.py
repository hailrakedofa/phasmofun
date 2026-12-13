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
ap.add_argument('--part',choices=['solo','duo','all'],default='solo')
ap.add_argument('--wait',type=int,default=1300)
args=ap.parse_args()
scratch=tempfile.TemporaryDirectory(prefix='field-gear-')
root=args.shots or Path(scratch.name)
root.mkdir(exist_ok=True,parents=True)
work=Path(__file__).resolve().parent.parent
browser_path=args.chrome
assert browser_path, 'Pass --chrome /path/to/chromium on a dedicated Linux VM'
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
        print('Chrome',browser.version,'locally isolated; same-origin only')
        try:
            failures=[];resources={};messages=[]
            def newpage():
                p=browser.new_page(locale='ru-RU',viewport={'width':1440,'height':900} if args.part=='solo' else {'width':1184,'height':740},device_scale_factor=1)
                p.set_default_timeout(72000)
                p.route('**/*',lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
                p.on('response',lambda resp: resources.update({resp.url[len(url):]:resp.status}))
                p.on('requestfailed',lambda req:failures.append(('request',req.url[len(url):],req.failure)))
                p.on('pageerror',lambda err:failures.append(('js',str(err)[:280])))
                p.on('console',lambda msg:messages.append((msg.type,msg.text[:380])) if msg.type in ('error','warning') else None)
                # Observe the actual offscreen LCD texture writes in this game only;
                # never feed numbers to a meter or change any simulation state.
                p.add_init_script("""(()=>{
                  const draw=CanvasRenderingContext2D.prototype.fillText,labels=new WeakMap();
                  window.valuesDrawn=[];
                  CanvasRenderingContext2D.prototype.fillText=function(v,x,y,...r){
                    if(x===18&&y===41)labels.set(this,String(v));
                    if(x===192&&y===154&&labels.get(this)?.startsWith('TEMP'))valuesDrawn.push(v);
                    return draw.call(this,v,x,y,...r)
                  };
                })()""")
                return p
            def act(name,page):return page.locator('[data-act="'+name+'"]:visible').first

            def shot(p,key):
                if args.shots:p.screenshot(path=str(root/(key+'.png')),timeout=15000)
            def clear(p):return p.evaluate("!!document.pointerLockElement")
            def sample(p):
                return p.evaluate("""()=>Object.fromEntries(['clock','location','phase','readout','vitals','notice','lastSignal','panel'].map(k=>{let q=document.getElementById(k);return [k,q.getClientRects().length?q.innerText.slice(0,180):'']}))""")
            def elapsed(d):
                m=re.search(r'(\d+):(\d+)',d['clock']);return int(m[1])*60+int(m[2]) if m else -1
            def line(d):
                return ' '.join(' / '.join(v.strip().splitlines()) for v in d.values() if v).replace('\xa0',' ')
            def reading(p):
                m=re.search(r'(-?\d+\.\d) °C',sample(p)['readout'])
                return float(m[1]) if m else None
            def samples(p,n):
                values=[]
                for j in range(n):
                    p.wait_for_timeout(257)
                    q=reading(p)
                    if q is not None and (not values or q!=values[-1]):values.append(q)
                return values
            def walkto(p,room,key,hold=1830):
                p.keyboard.down(key)
                try:
                    expect(p.locator('#location')).to_contain_text(room,timeout=13500)
                    p.wait_for_timeout(hold)
                finally:p.keyboard.up(key)
            import math
            def activate(p,el):
                box=el.bounding_box()
                p.cursor_xy=[box['x']+box['width']/2,box['y']+box['height']/2]
                el.click()
            def map_pose(p):
                p.keyboard.press('m')
                tr=p.locator('#livePlan path[transform*="rotate("]').last.get_attribute('transform')
                x,z,angle=map(float,re.findall(r'-?[0-9]+(?:\.[0-9]+)?',tr))
                p.keyboard.press('m')
                p.wait_for_timeout(360)
                if not clear(p):activate(p,p.locator('#captureMouse'))
                p.wait_for_function('!!document.pointerLockElement')
                return ((x-76.8)/24,(z-76.8)/24,math.radians(angle))
            def face(p,x,z):
                for _ in range(5):
                    px,pz,yaw=map_pose(p)
                    dy=(math.atan2(x-px,pz-z)-yaw+math.pi)%(2*math.pi)-math.pi
                    if abs(dy)<.018:return
                    p.cursor_xy[0]+=round(dy/.0026)
                    p.mouse.move(*p.cursor_xy)
                    p.wait_for_timeout(280)
                raise AssertionError(('Aim failed',map_pose(p)))
            def solo():
                p=newpage()
                p.goto(url,wait_until='domcontentloaded')
                act('start',p).click()
                expect(p.locator('#panel')).to_contain_text('Стажёр')
                activate(p,act('enter',p))
                p.wait_for_function('!!document.pointerLockElement')
                origin=time.monotonic()
                expect(p.locator('#location')).to_contain_text('Фургон')
                expect(p.locator('#readout')).to_contain_text('0 / 3')
                shot(p,'00-Van')
                # Ordinary controls. The position is read back from the displayed map,
                # never from the Field or a hidden console.
                for _ in range(5):
                    x,z,_=map_pose(p)
                    if abs(z-25.32)<.2:break
                    key='w' if z>25.32 else 's'
                    p.keyboard.down(key);p.wait_for_timeout(min(1930,round(abs(z-25.32)*595)));p.keyboard.up(key)
                    p.wait_for_timeout(180)
                face(p,7.54,25.32)
                expect(p.locator('#prompt')).to_contain_text('Термометр')
                p.keyboard.press('e');p.keyboard.press('Space')
                expect(p.locator('#readout')).to_contain_text('Автозамер')
                print('ENTRY',line(sample(p)),flush=True)
                values=samples(p,21)
                print('PROBE',values,flush=True)
                assert len(values)>2,values
                shot(p,'01-Entry')
                face(p,6.4,16)
                p.keyboard.down('w')
                try:expect(p.locator('#prompt')).to_contain_text('Открыть дверь',timeout=28500)
                finally:p.keyboard.up('w')
                p.keyboard.press('e')
                walkto(p,'Гостиная','w')
                values=samples(p,20)
                print('ROOM',line(sample(p)),values,flush=True)
                assert len(values)>2
                drawn=p.evaluate('valuesDrawn')
                assert all(str(v) in drawn for v in values),[drawn,values]
                shot(p,'02-Salon')
                print('Ordinary new case, untouched seed/clock. No calls, no ritual, no movement after walking into the dark room.')
                last=-30;phase='';first=True;events=[];hunts=0
                while time.monotonic()-origin<args.wait:
                    d=sample(p);t=elapsed(d);k=d['phase'].split(' ')[0]
                    if d['lastSignal'] or d['panel']:
                        print('END',round(time.monotonic()-origin,2),line(d),flush=True)
                        assert d['lastSignal'],d
                        assert not clear(p)
                        shot(p,'05-Contact');p.wait_for_timeout(1410)
                        shot(p,'06-Loss')
                        expect(act('retry',p)).to_be_visible(timeout=10500)
                        report=p.locator('#panel').inner_text()
                        assert 'Контакт' in report
                        print('REPORT',report[:720],flush=True)
                        p.wait_for_timeout(670);shot(p,'07-Report')
                        act('retry',p).click();act('enter',p).click()
                        expect(p.locator('#location')).to_contain_text('Фургон')
                        print('PASS ordinary death, report, retry')
                        break
                    if t-last>=22 or k!=phase:
                        print('T+',round(time.monotonic()-origin,2),line(d),flush=True)
                        if k=='ЗАМКИ':
                            hunts+=1;shot(p,'03-Grace-'+str(hunts))
                        if k=='ОХОТА':
                            shot(p,'04-Hunt-'+str(hunts))
                        last=t;phase=k
                    p.wait_for_timeout(112 if k in ('ЗАМКИ','ОХОТА') else 410)
                else:raise AssertionError('No loss within limit: '+str(args.wait))
                p.context.close()
            if args.part in ('solo','all'):solo()
            if args.part in ('duo','all'):
                # Normal lobby, two independent profiles. Observe the real server packets;
                # drive every change by a button / keyboard / mouse, never by a socket write.
                p=newpage()
                history=[{},{}]
                changes=[]
                import json, math
                states=[None,None]; ids=[None,None]; sent=[None,None]
                def observe(client,i):
                    def incoming(raw):
                        d=json.loads(raw)
                        if d['kind'] in ('start','state'):
                            s=states[i]=d['state']
                            if not s['reports']:assert not ('type' in s or 'home' in s or 'chase' in s)
                            if i==0 and (not changes or changes[-1][0]!=s['phase']):
                                changes.append([s['phase'],round(s['time'],2)])
                            if s['players']:
                                q=s['players'][0]
                                if q['temp'] is not None:
                                    history[i][q['sample']]=(q['temp'],q['measured'])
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
                try:b.locator('#nick').fill('Гость')
                except Exception:
                    print('B failed to load invite',failures,messages,b.locator('body').inner_text()[:320]);shot(b,'Failed-Invite');raise
                act('join',b).click();expect(a.locator('#panel')).to_contain_text('Гость')
                act('launch',a).click();started=time.monotonic()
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
                def take(i,tool):
                    client=(a,b)[i]
                    rack=next(q for q in states[i]['kit'] if q['tool']==tool and q['place']=='rack')
                    walk(i,6.4,rack['z']);view(i,rack['x'],rack['z'],rack['y'])
                    client.keyboard.press('e');until(lambda:joint(i,tool))
                take(0,0);a.keyboard.press('Space')
                until(lambda:len(set(history[0])&set(history[1]))>=5,13)
                print('Entry, matching samples',len(set(history[0])&set(history[1])))
                take(0,1);take(1,1);a.keyboard.press('1');until(lambda:joint(0,0))
                a.keyboard.press('x');until(lambda:all(not player(0,j)['on'] and player(0,j)['temp'] is None for j in [0,1]))
                a.wait_for_timeout(1750)
                assert 'Выкл.' in a.locator('#readout').inner_text()
                a.keyboard.press('Space')
                until(lambda:all(player(0,j)['temp'] is not None for j in [0,1]))
                a.keyboard.press('2');until(lambda:joint(0,1))
                assert player()['temp'] is None
                a.keyboard.press('1');until(lambda:joint(0,0) and player()['temp'] is not None)
                walk(0,6.4,17.53);view(0,6.46,16.0,1.26)
                a.keyboard.press('e');until(lambda:states[1]['open'][-1]==1)
                walk(0,6.4,12.27);walk(1,6.4,13.98);see(0,1);see(1,0)
                count=b.evaluate('valuesDrawn.length')
                b.wait_for_timeout(4700)
                drawn=b.evaluate('(start)=>valuesDrawn.slice(start)',count)
                print('A thermometer visible updates on B, whose own tool is EMF:',drawn)
                assert len(set(drawn))>=2,drawn
                shot(a,'Duo-01-Entry');shot(b,'Duo-02-Partner')
                before=player()['sample']
                reload(0)
                until(lambda:player()['sample']>before and joint(0,0))
                print('Owner resumed:',player()['sample'],'previous',before)
                # The tape is an ordinary interactable. It tells the operator which room is cold.
                walk(0,6.4,6.4);walk(0,6.4,.17);walk(0,5.1,-1.95)
                view(0,5,-3,1.31)
                assert 'ленту' in a.locator('#prompt').inner_text(),sample(a)
                a.keyboard.press('e');until(lambda:not states[0]['ritual'])
                place=re.search(r'«(.*?)»',player()['notice']['msg'])[1]
                rooms=['Спальня','Библиотека','Радиорубка','Столовая','Гостиная','Кухня','Кладовая','Прихожая','Детская']
                target=rooms.index(place)
                print('Room named by tape:',place,'at',states[0]['time'])
                paths={0:[1,0],1:[1],2:[1,2],3:[1,4,3],4:[1,4],5:[1,4,5],6:[1,4,3,6],8:[1,4,7,8]}
                def xy(n):return (n%3*6.4,n//3*6.4)
                def traverse(sequence):
                    for last,n in zip(sequence,sequence[1:]):
                        x,z=xy(last);u,v=xy(n)
                        if (last,n) not in [(1,4),(3,4),(4,3),(4,1),(7,4),(4,7)]:
                            x1,z1=x+.32*(u-x),z+.32*(v-z)
                            walk(0,x1,z1);view(0,(x+u)/2,(z+v)/2,1.48)
                            msg=a.locator('#prompt').inner_text()
                            # A fully open hinged panel is off the centre ray.
                            if 'Открыть' in msg:a.keyboard.press('e');a.wait_for_timeout(460)
                        walk(0,u,v)
                walk(0,6.4,0)
                traverse(paths[target])
                vals=samples(a,14)
                assert vals and vals[-1]<6,vals
                print('Cold, no trigger:',vals,flush=True)
                shot(a,'Duo-03-Cold')
                # Exit via the room route. No power toggles, no fresh trigger.
                back={0:[0,1,4,7],1:[1,4,7],2:[2,1,4,7],3:[3,4,7],4:[4,7],5:[5,4,7],6:[6,3,4,7],8:[8,7]}
                traverse(back[target])
                vals=samples(a,16)
                assert vals and vals[-1]>9,vals
                print('Warm, no trigger:',vals,flush=True)
                shot(a,'Duo-04-Warm')
                common=set(history[0])&set(history[1])
                assert len(common)>25 and all(history[0][t]==history[1][t] for t in common)
                print('Shared sample timestamps with identical temperature and room:',len(common))
                # A partner may continue alone after the first loss. Keep both in the dark
                # with active electronics; the server picks the victim without any test overrides.
                walk(0,6.4,6.8)
                walk(1,6.69,7.16)
                aim(0,math.pi,-.08);aim(1,math.pi,-.08)
                last=0
                while time.monotonic()-started<args.wait:
                    a.wait_for_timeout(130)
                    if any(q['dead'] for q in states[0]['players']):break
                    if len(changes)>last:
                        print('WIRE',changes[-1],round(time.monotonic()-started,2),'wall',flush=True)
                        if changes[-1][0]=='grace':shot(a,'Duo-05-Grace')
                        last=len(changes)
                until(lambda:all(any(q['dead'] for q in s['players']) for s in states))
                i=int(not player(0)['dead']);j=1-i
                assert bool(player(i).get('loss')) and not player(j)['dead']
                assert player(i,0)['loss']==player(i,1)['loss']
                victim,survivor=(a,b)[i],(a,b)[j]
                print('Loss',i,player(i)['loss'],'phase log',changes,'wall',round(time.monotonic()-started,3),flush=True)
                expect(victim.locator('#lastSignal')).to_be_visible()
                shot(victim,'Duo-06-Contact');shot(survivor,'Duo-07-Survivor')
                expect(victim.locator('#witness')).to_be_visible(timeout=8500)
                old=ids[i];victim.reload(wait_until='domcontentloaded')
                expect(victim.locator('#witness')).to_be_visible(timeout=30000)
                assert old==ids[i] and not victim.locator('#lastSignal').is_visible()
                assert player(i)['dead'] and not player(i).get('disconnect')
                shot(victim,'Duo-08-Reconnected')
                walk(j,6.42,14.48)
                if not states[j]['open'][-1]:
                    view(j,6.4,16);survivor.keyboard.press('e')
                    until(lambda:states[j]['open'][-1]==1)
                walk(j,6.4,24.89);view(j,5.23,24.52,1.39)
                survivor.keyboard.press('e');act('depart',survivor).click()
                for client in (a,b):expect(act('retry',client)).to_be_visible()
                assert states[0]['reports']==states[1]['reports']
                victim.wait_for_timeout(680);shot(victim,'Duo-09-Report')
                print('PASS ordinary duo thermometry, loss, witness resume and common report')
                a.context.close();b.context.close()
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
