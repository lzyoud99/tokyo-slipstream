import sys,time,pathlib
from playwright.sync_api import sync_playwright
dist=pathlib.Path(sys.argv[1]).resolve();out=sys.argv[2];model=sys.argv[3] if len(sys.argv)>3 else 'porsche'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1400,'height':860})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto((dist/'index.html').as_uri());time.sleep(2)
    pg.evaluate(f"document.querySelector('[data-model={model}]').click()")
    pg.evaluate("const s=document.getElementById('trafficSlider');s.value='100';s.dispatchEvent(new Event('input'))")
    pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter');time.sleep(1);pg.keyboard.down('ArrowUp');pg.keyboard.down('Shift')
    t0=time.time();n=0
    while time.time()-t0<25:
        time.sleep(.25)
        if pg.evaluate("__slipDebug().mode")=='crashing':
            time.sleep(.8);pg.screenshot(path=f'{out}-1.png');time.sleep(2.5);pg.screenshot(path=f'{out}-2.png');n=1;break
    print('crashed',n,'errors',errs[:5]);b.close()
