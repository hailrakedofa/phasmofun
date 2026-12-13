"""Opt-in UI regression. Uses a separate headless browser, fresh profiles and a disposable loopback server.
Run npm run build first, then python -B tests/chrome-camera.py [--chrome PATH] [--shots DIRECTORY].
Requires Python 3 and Playwright. No secrets or saved profiles. Only the two denial tests impose
a restriction (one intentional failure after Escape; native browser sandbox without pointer lock).
"""
# Automated pointer lock can steal the cursor even in headless Chromium.
# This gate precedes Playwright imports, profile creation and QA server startup.
import os, sys
if (sys.platform != 'linux' or os.environ.get('PF_ISOLATED_QA') != '1'
        or any(os.environ.get(k) for k in ('DISPLAY','WAYLAND_DISPLAY','WSL_DISTRO_NAME','WSL_INTEROP'))):
    raise SystemExit('Only a dedicated, display-free Linux QA VM with PF_ISOLATED_QA=1 is supported. On a personal desktop use npm run check.')
import argparse, math, os, re, secrets, shutil, subprocess, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ap=argparse.ArgumentParser()
ap.add_argument('--chrome',default=os.environ.get('CHROME_BIN') or shutil.which('google-chrome') or shutil.which('chromium'))
ap.add_argument('--shots',type=Path)
ap.add_argument('--denial-only',action='store_true')
args=ap.parse_args()
if args.shots:args.shots.mkdir(exist_ok=True,parents=True)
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
                p.set_default_timeout(11000)
                p.route('**/*',lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
                p.on('response',lambda resp: resources.update({resp.url[len(url):]:resp.status}))
                p.on('requestfailed',lambda req:failures.append(('request',req.url[len(url):],req.failure)))
                p.on('pageerror',lambda err:failures.append(('js',str(err)[:280])))
                p.on('console',lambda msg:messages.append((msg.type,msg.text[:380])) if msg.type in ('error','warning') else None)
                return p
            def act(p,key):return p.locator('[data-act="'+key+'"]:visible').first
            def shot(p,name):
                if not args.shots:return
                p.evaluate('document.fonts.ready')
                p.screenshot(path=str(args.shots/(name+'.png')),timeout=16000)
            def prepare(p):
                p.add_init_script("""(()=>{
                    const log={turn:0,changes:[],errors:0};
                    document.addEventListener('pointerlockchange',()=>log.changes.push(!!document.pointerLockElement));
                    document.addEventListener('pointerlockerror',()=>log.errors++);
                    document.addEventListener('mousemove',e=>{
                      if(e.isTrusted && (document.pointerLockElement||e.buttons&2)) log.turn+=e.movementX;
                    });
                    window.mouseAudit=log;
                })()""")
            def start(p):
                p.goto(url,wait_until='domcontentloaded')
                act(p,'start').wait_for(timeout=30000)
                act(p,'start').click()
                act(p,'enter').click()
                expect(p.locator('#location')).to_contain_text('Фургон',timeout=16000)
            def wait_for_lock(p,want):
                until=time.monotonic()+3
                while time.monotonic()<until:
                    if p.evaluate('document.pointerLockElement?.id==="scene"')==want:return
                    p.wait_for_timeout(20)
                raise AssertionError((want,p.evaluate('mouseAudit'),p.locator('body').inner_text()[:480]))
            def lock(p):
                # Chrome can throttle repeated locks during stress runs. Honour the visible choice.
                end=time.monotonic()+7
                while p.locator('#capture[data-state="waiting"]').is_visible() and time.monotonic()<end:
                    p.wait_for_timeout(550)
                    if p.locator('#capture[data-state="waiting"]').is_visible():
                        p.locator('#captureMouse').click()
                        p.wait_for_timeout(90)
                wait_for_lock(p,True)
                expect(p.locator('#capture')).to_be_hidden()
                expect(p.locator('#panel')).to_be_hidden()
                assert p.evaluate('document.activeElement.id')=='scene'
            def unlock(p):
                wait_for_lock(p,False)
            def angle(p):
                arrow=p.locator('#livePlan path[transform*="rotate("]').last
                tr=arrow.get_attribute('transform')
                return float(re.search(r'rotate\(([^)]+)',tr)[1])
            count=0
            def turn(p,label,coop=False,drag=False):
                global count
                count+=1
                if not drag:lock(p)
                else:unlock(p)
                before=p.evaluate('mouseAudit.turn')
                if drag:p.mouse.down(button='right')
                p.mouse.move(552+count%3*67,386,steps=3)
                p.mouse.move(662+count%3*67,411,steps=3)
                if drag:p.mouse.up(button='right')
                p.wait_for_timeout(360 if coop else 145)
                dx=p.evaluate('mouseAudit.turn')
                assert dx!=before,('no real movement',label)
                p.keyboard.press('m')
                expect(p.locator('#livePlan')).to_be_visible()
                end=time.monotonic()+3
                while True:
                    # This is the player's actual heading on the game map, not a mock or a JS variable.
                    actual=angle(p)
                    # Spawn yaw is aligned to the double door, different for guests.
                    bias=math.atan2(-.32,13.26) if coop and p is b else math.atan2(.29,12.36)
                    expected=math.degrees(bias+dx*.0026)
                    err=abs((actual-expected+180)%360-180)
                    if err<.01 or not coop or time.monotonic()>=end:break
                    p.wait_for_timeout(95)
                print(label,'dx',dx-before,'yaw',round(actual,2),'error',round(err,3))
                assert err<.01,(label,actual,expected)
                p.keyboard.press('m')
                if not drag:lock(p)
            def no_use(p):
                expect(p.locator('#readout')).to_contain_text('Пусто')
                # An accidental released click now triggers the empty-hand message.
                assert '0 / 3' in p.locator('#readout').inner_text()
                assert 'В руке ничего нет' not in p.locator('#notice').inner_text()
            def pair(p,delay=0):
                p.keyboard.press('Escape')
                expect(act(p,'resume')).to_be_visible()
                unlock(p)
                if delay:p.wait_for_timeout(delay)
                p.keyboard.press('Escape')
            def denial():
                p=newpage();prepare(p)
                # Deterministic stand-in for a browser refusing the second request. Every successful
                # acquisition and all movement still use native Chrome, including the recovery click.
                p.add_init_script("""(()=>{
                  const native=HTMLCanvasElement.prototype.requestPointerLock;
                  let n=0;
                  HTMLCanvasElement.prototype.requestPointerLock=function(...args){
                    if(++n===2){
                      document.dispatchEvent(new Event('pointerlockerror'));
                      return Promise.reject(new DOMException('Test refusal on Esc','NotAllowedError'));
                    }
                    return native.apply(this,args);
                  };
                })()""")
                try:
                    start(p)
                    wait_for_lock(p,True)
                    pair(p)
                    p.wait_for_timeout(190)
                    print('Denied second Esc:',p.evaluate('mouseAudit'))
                    prompt=p.locator('#capture')
                    print('Recovery visible:',prompt.is_visible())
                    visible=prompt.is_visible()
                    shot(p,'Camera-Recovery')
                    p.mouse.click(144,221)
                    p.wait_for_timeout(200)
                    print('Recovery click:',p.evaluate('mouseAudit'),p.locator('#readout').inner_text().replace('\n',' '))
                    no_use(p)
                    assert visible,'No clear way to recapture after a refusal'
                    lock(p)
                    turn(p,'Denied Esc -> one consumed click')
                    assert p.evaluate('mouseAudit.changes.slice(0,3)')==[True,False,True]
                finally:p.close()
            denial()
            if not args.denial_only:
                p=newpage();prepare(p);start(p);lock(p)
                p.keyboard.press('F8')
                expect(p.locator('#renderStatus')).to_contain_text('PF-GL2-02')
                print('F8',p.locator('#renderStatus').inner_text().replace('\n',' · '))
                p.keyboard.press('F8')
                shot(p,'Camera-Entry')
                pair(p);turn(p,'Esc -> Esc')
                pair(p,5800);turn(p,'Esc -> read for 5.8 s -> Esc')
                for i,close in enumerate(['j','Escape','close','resume','j','Escape']):
                    p.keyboard.press('j');unlock(p)
                    act(p,'trace:e:1').click();act(p,'trace:r:-1').click()
                    if i==0:shot(p,'Journal-Notes')
                    act(p,'trace:e:0').click()
                    p.locator('.names-grid button:not(.ruled-out)').first.click()
                    p.locator('.hypothesis button').first.click()
                    expect(p.locator('.file-note')).to_be_visible()
                    if i==0:shot(p,'Journal-File')
                    if i%2:
                        p.keyboard.press('ArrowRight')
                        act(p,'zoom:in').click()
                        p.locator('.room-nav [data-act^="pin:"]').click()
                        if i==1:shot(p,'Journal-Map')
                    if close in ['close','resume']:act(p,close).click()
                    else:p.keyboard.press(close)
                    lock(p)
                    no_use(p)
                    turn(p,'Notes -> file/map -> '+close)
                p.keyboard.press('j')
                act(p,'tab:3').click()
                p.locator('#fieldNote').fill('Проверить чердак')
                p.keyboard.press('j')
                expect(p.locator('#fieldNote')).to_have_value('Проверить чердакj')
                p.keyboard.press('Escape');turn(p,'Editing -> Esc')
                p.keyboard.press('p');act(p,'settings').click();p.keyboard.press('Escape')
                act(p,'resume').click();turn(p,'Pause -> settings -> pause -> click')
                p.evaluate('document.exitPointerLock()')
                expect(act(p,'resume')).to_be_visible()
                p.keyboard.press('Escape');turn(p,'Native lock loss -> Esc')
                p.evaluate("window.dispatchEvent(new Event('blur'))")
                expect(act(p,'resume')).to_be_visible()
                act(p,'resume').click();turn(p,'Simulated blur -> resume')
                for i in range(5):
                    p.keyboard.press('j');p.keyboard.press('j')
                    p.wait_for_timeout(120);lock(p)
                turn(p,'Rapid J x10');no_use(p)
                print('Solo changes',p.evaluate('mouseAudit.changes.length'))
                p.close()
                a,b=newpage(),newpage()
                for client in (a,b):prepare(client)
                a.goto(url,wait_until='domcontentloaded')
                act(a,'network').click()
                a.locator('#nick').fill('Маяк')
                act(a,'make').click()
                invitation=a.locator('#inviteLink').input_value()
                assert re.fullmatch(re.escape(url)+r'#room=[0-9A-F]{16}',invitation)
                b.goto(invitation,wait_until='domcontentloaded')
                b.locator('#nick').fill('Гость')
                act(b,'join').click();expect(a.locator('#panel')).to_contain_text('Гость')
                act(a,'launch').click()
                for client in (a,b):
                    expect(client.locator('#captureMouse')).to_be_visible()
                    client.locator('#captureMouse').click()
                    lock(client)
                    pair(client)
                    turn(client,'Co-op Esc pair',True)
                    client.keyboard.press('j');act(client,'trace:e:1').click()
                    act(client,'tab:1').click();expect(client.locator('#mapStatus')).to_contain_text('Гость')
                    act(client,'resume').click()
                    turn(client,'Co-op journal',True);no_use(client)
                b.reload(wait_until='domcontentloaded')
                act(b,'resume').click();lock(b)
                b.keyboard.press('j')
                expect(act(b,'trace:e:1')).to_have_attribute('aria-pressed','true')
                b.keyboard.press('j');lock(b);no_use(b)
                print('Reload after co-op journal OK')
                a.close();b.close()
                assert all(resources.get(k)==200 for k in ('','main.js','style.css','surfaces.jpg','relief.jpg','records.bin','wave.svg'))
                assert not failures,failures[:5]
                assert not [m for m in messages if m[0]=='error' and 'pointer lock' not in m[1].lower()],messages[:5]
                print('Normal pages, errors:',failures,'console:',messages[:4])
                # A real native refusal, only on this local, more restricted copy of the document.
                c=newpage();prepare(c)
                def restricted(route):
                    response=route.fetch()
                    csp=response.headers['content-security-policy']+'; sandbox allow-scripts allow-same-origin'
                    route.fulfill(response=response,headers={**response.headers,'content-security-policy':csp})
                c.route(url,restricted)
                start(c)
                expect(c.locator('#dragMouse')).to_be_visible()
                assert c.evaluate('mouseAudit.errors')>=1
                c.locator('#dragMouse').click()
                turn(c,'Native denial -> drag',drag=True)
                c.keyboard.press('v')
                expect(c.locator('#dragMouse')).to_be_visible()
                c.locator('#dragMouse').click()
                turn(c,'Repeated native denial -> drag',drag=True)
                assert c.evaluate('mouseAudit.errors')>=2
                assert not failures,failures[:5]
                assert not [m for m in messages if m[0]=='error' and 'pointer lock' not in m[1].lower()],messages[:5]
                c.close()
            print('PASS, real motion checks:',count)
        finally:
            browser.close()
finally:
    child.stdin.close()
    try:child.wait(timeout=5)
    except subprocess.TimeoutExpired:
        child.terminate()
        child.wait(timeout=5)
