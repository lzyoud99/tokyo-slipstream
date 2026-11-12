import sys,time,pathlib
from playwright.sync_api import sync_playwright
dist=pathlib.Path(sys.argv[1]).resolve();out=sys.argv[2]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1400,'height':860})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto((dist/'index.html').as_uri());time.sleep(2)
    pg.evaluate("document.querySelector('[data-gfx=\"0\"]').click()")
    print(pg.evaluate("__slipDebug()"))
    pg.evaluate("document.querySelector('[data-gfx=\"auto\"]').click()")
    pg.evaluate("const s=document.getElementById('steeringSlider');s.value='4.5';s.dispatchEvent(new Event('input'))")
    print(pg.evaluate("[__slipDebug().steeringSensitivity,document.getElementById('steeringSettingValue').textContent]"))
    pg.screenshot(path=out+'-garage.png')
    pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter');time.sleep(1.2);pg.keyboard.down('ArrowUp');time.sleep(1.5)
    x0=pg.evaluate("__slipDebug().playerX");pg.keyboard.down('KeyD');xs=[]
    for i in range(6):time.sleep(.1);xs.append(round(pg.evaluate("__slipDebug().playerX")-x0,3))
    pg.keyboard.up('KeyD');print('steer ramp dx',xs)
    pg.screenshot(path=out+'-drive.png');print('errors',errs[:5]);b.close()
