import sys,time,pathlib
from playwright.sync_api import sync_playwright
dist=pathlib.Path(sys.argv[1]).resolve();out=sys.argv[2]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1400,'height':860})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto((dist/'index.html').as_uri());time.sleep(2)
    pg.evaluate("const s=document.getElementById('trafficSlider');s.value='70';s.dispatchEvent(new Event('input'))")
    pg.screenshot(path=out+'-lobby.png')
    pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter');time.sleep(1.2);pg.keyboard.down('ArrowUp');time.sleep(2.5)
    pg.screenshot(path=out+'-drive1.png');time.sleep(1.5);pg.screenshot(path=out+'-drive2.png')
    print('errors',errs[:5]);b.close()
