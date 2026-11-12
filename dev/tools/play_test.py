import sys,time,pathlib
from playwright.sync_api import sync_playwright
dist=pathlib.Path(sys.argv[1]).resolve();out=sys.argv[2]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1280,'height':800})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto((dist/'index.html').as_uri());time.sleep(2)
    pg.evaluate("const s=document.getElementById('trafficSlider');s.value='90';s.dispatchEvent(new Event('input'))")
    pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter');time.sleep(1);pg.keyboard.down('ArrowUp');time.sleep(1.5)
    for k in range(4):
        pg.keyboard.press('KeyC');time.sleep(.9);pg.screenshot(path=f'{out}-cam{k}.png')
    pg.keyboard.up('ArrowUp');pg.keyboard.press('Escape');time.sleep(.3);pg.evaluate("document.getElementById('exitBtn').click()");time.sleep(1)
    pg.goto((dist/'index.html').as_uri());time.sleep(2)
    pg.evaluate("document.querySelector('[data-model=ninja]').click()")
    pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter');time.sleep(1);pg.keyboard.down('ArrowUp');time.sleep(1.5)
    pg.keyboard.press('KeyC');time.sleep(.6)
    while pg.evaluate("__slipDebug().mode")=='playing' and 'cockpit' not in pg.evaluate("document.body.className+document.querySelector('.game').className"):
        break
    pg.keyboard.down('KeyQ');time.sleep(.8);pg.screenshot(path=f'{out}-bike-lookleft.png');pg.keyboard.up('KeyQ')
    pg.keyboard.down('Shift');time.sleep(1.2);pg.screenshot(path=f'{out}-bike-wheelie.png');pg.keyboard.up('Shift')
    print('errors',errs[:5]);b.close()
