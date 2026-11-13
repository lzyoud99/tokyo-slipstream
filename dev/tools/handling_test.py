import sys,time,pathlib
from playwright.sync_api import sync_playwright
dist=pathlib.Path(sys.argv[1]).resolve()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader']);pg=b.new_page(viewport={'width':1280,'height':760})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto((dist/'index.html').as_uri());time.sleep(2)
    pg.evaluate("const s=document.getElementById('trafficSlider');s.value='0';s.dispatchEvent(new Event('input'))")
    pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter');time.sleep(1);pg.keyboard.down('ArrowUp');time.sleep(3.5)
    D=lambda:pg.evaluate("__slipDebug()")
    d=D();x0=d['playerX'];print('speed',round(d['speed']))
    pg.keyboard.down('KeyD');tr=[]
    for i in range(8):
        time.sleep(.1);d=D();tr.append((round(d['playerX']-x0,3),round(d['carHeading'],3)))
        if i==3:pg.screenshot(path='turn.png')
    pg.keyboard.up('KeyD')
    for i in range(8):time.sleep(.1);d=D();tr.append((round(d['playerX']-x0,3),round(d['carHeading'],3)))
    print('dx,heading over 1.6 s (press 0.8 s, release):');print(tr)
    pg.keyboard.up('ArrowUp');pg.keyboard.down('Space');time.sleep(.5);pg.screenshot(path='brake.png');pg.keyboard.up('Space')
    print('errors',errs[:3]);b.close()
