"""Load the real game, show the garage for both Porsche variants, then drive briefly.
python3 -I game_test.py DIST_DIR OUT_PREFIX"""
import sys, pathlib, time
from playwright.sync_api import sync_playwright
dist, out = pathlib.Path(sys.argv[1]).resolve(), sys.argv[2]
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
    errors = []
    for edition in ['standard', 'special']:
        ctx = b.new_context(viewport={'width': 1280, 'height': 720})
        ctx.add_init_script(f"try{{localStorage.setItem('tokyo-slipstream-editions',JSON.stringify({{porsche:'{edition}'}}))}}catch(e){{}}")
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: errors.append('PAGEERROR ' + str(e)))
        pg.on('console', lambda m: errors.append(m.type + ' ' + m.text) if m.type in ('error', 'warning') else None)
        pg.goto((dist / 'index.html').as_uri())
        time.sleep(4)
        pg.screenshot(path=f'{out}-{edition}-garage.png')
        t = time.time(); pg.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
        try:
            pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter')
        except Exception as e:
            errors.append('start ' + str(e)[:120])
        time.sleep(3)
        pg.keyboard.down('ArrowUp'); time.sleep(6)
        pg.screenshot(path=f'{out}-{edition}-drive.png')
        fps = pg.evaluate("""()=>new Promise(r=>{let n=0;const t0=performance.now();function f(){n++;if(performance.now()-t0<3000)requestAnimationFrame(f);else r(n/3)}requestAnimationFrame(f)})""")
        pg.keyboard.up('ArrowUp')
        print(edition, 'fps≈', round(fps, 1))
        ctx.close()
    b.close()
    for e in errors[:20]:
        print(e)
