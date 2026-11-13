import sys,time,pathlib
from playwright.sync_api import sync_playwright
dist=pathlib.Path(sys.argv[1]).resolve();out=sys.argv[2]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1400,'height':860})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto((dist/'index.html').as_uri());time.sleep(2)
    h=lambda:pg.evaluate("document.querySelector('[data-model=batmobile]').hidden")
    print('bat hidden at start',h())
    pg.keyboard.type('batbat');print('after 2',h())
    pg.keyboard.type('bat');time.sleep(.3);print('after 3',h())
    pg.evaluate('trafficDensity=0');
    for m in ['roadster']:
        pg.evaluate(f"document.querySelector('[data-model={m}]').click()");time.sleep(.5)
        pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter');time.sleep(1.5)
        pg.keyboard.down('ArrowUp');time.sleep(1.0)
        pg.keyboard.down('Shift');time.sleep(.5)
        pg.screenshot(path=f'{out}-{m}-boost.png')
        pg.keyboard.up('Shift');pg.keyboard.up('ArrowUp')
        pg.keyboard.press('Escape');time.sleep(.5)
        pg.evaluate("document.getElementById('exitBtn')&&!document.getElementById('pauseModal').hidden&&document.getElementById('exitBtn').click()");time.sleep(1)
    print('errors',errs[:5])
    b.close()
