import sys,time,pathlib
from playwright.sync_api import sync_playwright
dist=pathlib.Path(sys.argv[1]).resolve();out=sys.argv[2];routes=sys.argv[3].split(',')
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1400,'height':860})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto((dist/'index.html').as_uri());time.sleep(2)
    print(pg.evaluate("[...document.getElementById('routeSelect').options].map(o=>o.value)"))
    for r in routes:
        pg.evaluate(f"const s=document.getElementById('routeSelect');s.value='{r}';s.dispatchEvent(new Event('change'))");time.sleep(1)
        pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter');time.sleep(1);pg.keyboard.down('ArrowUp');time.sleep(2.5);pg.screenshot(path=f'{out}-{r}.png');pg.keyboard.up('ArrowUp')
        pg.keyboard.press('Escape');time.sleep(.4);pg.evaluate("document.getElementById('exitBtn').click()");time.sleep(1.5)
    print('errors',errs[:4]);b.close()
