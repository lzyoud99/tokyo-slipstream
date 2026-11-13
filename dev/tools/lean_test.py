import sys,time,pathlib
from playwright.sync_api import sync_playwright
dist=pathlib.Path(sys.argv[1]).resolve()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader']);pg=b.new_page(viewport={'width':1280,'height':760})
    pg.goto((dist/'index.html').as_uri());time.sleep(2)
    pg.evaluate("const s=document.getElementById('trafficSlider');s.value='0';s.dispatchEvent(new Event('input'))")
    for m in ['porsche','ninja']:
        pg.evaluate(f"document.querySelector('[data-model={m}]').click()");time.sleep(.3)
        pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter');time.sleep(1);pg.keyboard.down('ArrowUp');time.sleep(3)
        pg.evaluate("__slipWarp(__slipDebug().world)")
        pg.keyboard.down('KeyD');time.sleep(.35)
        pg.screenshot(path=f'lean-{m}.png',clip={'x':380,'y':360,'width':520,'height':330})
        print(m,pg.evaluate("[__slipDebug().yawRate,__slipDebug().carHeading]"))
        pg.keyboard.up('KeyD');pg.keyboard.up('ArrowUp');pg.keyboard.press('Escape');time.sleep(.3);pg.evaluate("document.getElementById('exitBtn').click()");time.sleep(1);pg.goto((dist/'index.html').as_uri());time.sleep(2)
        pg.evaluate("const s=document.getElementById('trafficSlider');s.value='0';s.dispatchEvent(new Event('input'))")
    b.close()
