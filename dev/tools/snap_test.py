import sys,time,pathlib
from playwright.sync_api import sync_playwright
dist=pathlib.Path(sys.argv[1]).resolve()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader']);pg=b.new_page(viewport={'width':900,'height':560})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    for ramp in ['-1','0','0.5']:
        pg.goto((dist/'index.html').as_uri());time.sleep(1.5)
        pg.evaluate("const s=document.getElementById('trafficSlider');s.value='0';s.dispatchEvent(new Event('input'))")
        pg.evaluate(f"const s=document.getElementById('steerRampSlider');s.value='{ramp}';s.dispatchEvent(new Event('input'))")
        lab=pg.evaluate("document.getElementById('steerRampValue').textContent")
        pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter');time.sleep(1);pg.keyboard.down('ArrowUp');time.sleep(3)
        pg.keyboard.down('KeyD');t0=time.time();out=[]
        for i in range(4):time.sleep(.12);d=pg.evaluate("__slipDebug()");out.append(round(d['carHeading'],3))
        pg.keyboard.up('KeyD');pg.keyboard.up('ArrowUp')
        print(ramp,lab,'heading after ~0.12/0.24/0.36/0.48 s:',out,'speed',round(d['speed']))
    print('errors',errs[:3]);b.close()
