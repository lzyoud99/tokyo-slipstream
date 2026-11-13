import sys,time,pathlib
from playwright.sync_api import sync_playwright
dist=pathlib.Path(sys.argv[1]).resolve();mdl=sys.argv[2] if len(sys.argv)>2 else 'ninja'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader']);pg=b.new_page(viewport={'width':1280,'height':760})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto((dist/'index.html').as_uri());time.sleep(2)
    pg.evaluate(f"document.querySelector('[data-model={mdl}]').click()");time.sleep(1)
    pg.screenshot(path=f'bk-garage.png')
    pg.evaluate("const s=document.getElementById('trafficSlider');s.value='20';s.dispatchEvent(new Event('input'))")
    pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter');time.sleep(1);pg.keyboard.down('ArrowUp');time.sleep(2.5)
    pg.screenshot(path='bk-ride.png')
    pg.keyboard.down('KeyD');time.sleep(.4);pg.screenshot(path='bk-lean.png');pg.keyboard.up('KeyD')
    print('errors',errs[:3]);b.close()
