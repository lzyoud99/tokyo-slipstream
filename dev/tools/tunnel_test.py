import sys,time,pathlib
from playwright.sync_api import sync_playwright
dist=pathlib.Path(sys.argv[1]).resolve();out=sys.argv[2]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1400,'height':860})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto((dist/'index.html').as_uri());time.sleep(2)
    pg.evaluate("document.querySelector('[data-model=roadster]').click()")
    pg.evaluate("const s=document.getElementById('trafficSlider');s.value='0';s.dispatchEvent(new Event('input'))")
    pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter');time.sleep(1)
    D=lambda:pg.evaluate("__slipDebug()")
    # A: inside the tunnel, lift
    pg.evaluate("__slipWarp(570000)");pg.keyboard.down('ArrowUp');time.sleep(1);pg.keyboard.down('Space');time.sleep(3)
    d=D();print('inside+lift',d['tunnelLayer'],round(d['rocketAltitude'],2),d['attachment'],d['mode'])
    pg.screenshot(path=out+'-inside.png');pg.keyboard.up('Space');time.sleep(3)
    # B: climb well before the tunnel, release once over it
    pg.evaluate("__slipWarp(470000)");time.sleep(.3);pg.keyboard.down('Space')
    for i in range(80):
        time.sleep(.1);d=D()
        if d['world']%720000>562000:break
    print('at entry',d['tunnelLayer'],round(d['rocketAltitude'],2))
    pg.keyboard.up('Space')
    for i in range(30):
        time.sleep(.2);d=D()
        if d['attachment']=='roof':break
    print('roof',d['tunnelLayer'],round(d['rocketAltitude'],2),d['attachment'],int(d['world']%720000),d['mode'])
    pg.screenshot(path=out+'-roof.png')
    print('errors',errs[:4]);b.close()
