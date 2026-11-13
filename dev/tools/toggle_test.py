import sys,pathlib,time
from playwright.sync_api import sync_playwright
d=pathlib.Path(sys.argv[1]).resolve()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1280,'height':720});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto((d/'index.html').as_uri());time.sleep(3)
    pg.evaluate("__dbg.set('miata')")
    r=[pg.evaluate("__dbg.mesh().popups||'down'")]
    pg.keyboard.press('KeyL');r.append(pg.evaluate("__dbg.mesh().popups||'down'"))
    pg.keyboard.press('KeyL');r.append(pg.evaluate("__dbg.mesh().popups||'down'"))
    vis=pg.evaluate("!document.querySelector('.special-swatch').hidden")
    pg.evaluate("document.querySelector('.special-swatch').click()");time.sleep(.3)
    sp=[pg.evaluate("__dbg.ed()"),pg.evaluate("__dbg.mesh().name"),pg.evaluate("document.querySelector('.special-swatch').classList.contains('selected')")]
    pg.evaluate("document.querySelector('.swatch[data-color=red]').click()");time.sleep(.3)
    st=[pg.evaluate("__dbg.ed()"),pg.evaluate("__dbg.mesh().name")]
    pg.evaluate("__dbg.set('roadster')");hid=pg.evaluate("document.querySelector('.special-swatch').hidden")
    pg.evaluate("__dbg.set('porsche')");pg.evaluate("document.querySelector('.special-swatch').click()");time.sleep(.5)
    pg.screenshot(path=sys.argv[2])
    print('popups',r,'specialVisible',vis,'special',sp,'standard',st,'hiddenForRoadster',hid,'errors',errs[:3]);b.close()
