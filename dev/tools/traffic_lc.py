import sys,time,pathlib
from playwright.sync_api import sync_playwright
dist=pathlib.Path(sys.argv[1]).resolve()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader']);pg=b.new_page(viewport={'width':1280,'height':760})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto((dist/'index.html').as_uri());time.sleep(2)
    pg.evaluate("const s=document.getElementById('trafficSlider');s.value='70';s.dispatchEvent(new Event('input'))")
    pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter');time.sleep(1);pg.keyboard.down('ArrowUp')
    for i in range(14):
        time.sleep(.7);pg.screenshot(path=f'lc{i}.png')
    print('errors',errs[:3],pg.evaluate("__slipDebug().mode"));b.close()
