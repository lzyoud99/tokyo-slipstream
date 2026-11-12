import sys,time,pathlib
from playwright.sync_api import sync_playwright
dist=pathlib.Path(sys.argv[1]).resolve()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader']);pg=b.new_page(viewport={'width':1280,'height':760})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto((dist/'index.html').as_uri());time.sleep(2)
    pg.evaluate("document.querySelector('[data-model=ninja]').click()")
    pg.evaluate("const s=document.getElementById('trafficSlider');s.value='0';s.dispatchEvent(new Event('input'))")
    pg.evaluate("const s=document.getElementById('steerRampSlider');s.value='-1';s.dispatchEvent(new Event('input'))")
    pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter');time.sleep(1);pg.keyboard.down('ArrowUp');pg.keyboard.down('Shift');time.sleep(5)
    pg.keyboard.down('KeyA');t0=time.time();shots=0
    while time.time()-t0<8:
        time.sleep(.15)
        if pg.evaluate("__slipDebug().mode")=='crashing':
            for k in range(3):time.sleep(.7);pg.screenshot(path=f'fall{k}.png');shots+=1
            break
    print('shots',shots,errs[:3]);b.close()
