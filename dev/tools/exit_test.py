# Takes the first highway exit on a route and checks the car stays on the ramp lane centre and joins the new road at 0.75.
# Usage: python3 exit_test.py <dist> <out-prefix> <route> [exit-index]
import sys,time,pathlib,json
from playwright.sync_api import sync_playwright
dist=pathlib.Path(sys.argv[1]).resolve();out=sys.argv[2];route=sys.argv[3];which=int(sys.argv[4]) if len(sys.argv)>4 else 0
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1280,'height':800})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto((dist/'index.html').as_uri());time.sleep(1.5)
    pg.evaluate(f"localStorage.setItem('tokyo-slipstream-route','{route}')");pg.reload();time.sleep(1.5)
    pg.evaluate("const s=document.getElementById('trafficSlider');s.value='0';s.dispatchEvent(new Event('input'))")
    pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter');time.sleep(1);pg.keyboard.down('ArrowUp');time.sleep(1)
    X=pg.evaluate("__slipExit()");ev=[e for e in X['ev'] if not e['turn']][which];print('route',X['route'],'exit',ev)
    side='KeyD' if ev['side']>0 else 'KeyA'
    time.sleep(3);pg.keyboard.down(side);pg.evaluate(f"__slipWarp({ev['world']-ev['lead']+.08*ev['span']-724},{ev['side']*1.3})");time.sleep(.15);pg.keyboard.up(side)
    print('after tap',pg.evaluate("[__slipExit().playerX,!!__slipExit().et,__slipDebug().mode]"),flush=True)
    pg.evaluate("window.__E=[];(function f(){const x=__slipExit();if(x.et)__E.push([x.et.t,x.playerX,x.et.tgt]);else __E.push([null,x.playerX,null,x.route]);if(__E.length<4000)requestAnimationFrame(f)})()")
    shots=[.1,.86,.9,.93,.96,.985];k=0;t0=time.time();released=False;done=False
    while time.time()-t0<60:
        x=pg.evaluate("__slipExit()")
        if x['et'] and not released: released=True
        if x['et'] and x['et']['t']>.7 and not globals().get('slowed'):
            pg.keyboard.up('ArrowUp');pg.keyboard.down('Space')
            while pg.evaluate('__slipDebug().speed')>110: time.sleep(.05)
            pg.keyboard.up('Space');pg.keyboard.down('ArrowUp');pg.keyboard.up('ArrowUp');globals()['slowed']=True;continue
        if x['et'] and k<len(shots) and x['et']['t']>=shots[k]: pg.screenshot(path=f'{out}-{k}.png');k+=1
        if released and not x['et']: time.sleep(.6);pg.screenshot(path=f'{out}-after.png');print('merged onto',x['route'],'playerX',round(x['playerX'],3));done=True;break
        time.sleep(.05)
        if int(time.time()-t0)%5==0: print('t',pg.evaluate('__slipDebug().mode'),x['et'] and round(x['et']['t'],3),round(x['playerX'],3),x['intent'],round(x['world']),flush=True)
    E=pg.evaluate("__E");b.close()
d=[abs(a[1]-a[2]) for a in E if a[0] is not None and a[0]>.1]
print('frames on ramp',len(d),'max off-centre (road-halves)',round(max(d),4) if d else None,'shots',k,'done',done)
pre=[a for a in E if a[0] is not None];post=[a for a in E if a[0] is None and len(a)>3]
if pre and post: print('last ramp x',round(pre[-1][1],3),'first road x',round(post[-1][1] if False else post[0][1],3))
print('ramp tail',[(round(a[0],3),round(a[1],3),round(a[2],3)) for a in pre[-6:]]);print('road head',[round(a[1],3) for a in post[:25]]);print('errors',errs[:3])
