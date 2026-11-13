"""Render preview.html views to PNG with headless Chromium. Usage:
python3 -I shot.py OUT.png "query-string" [width height]"""
import sys, pathlib, time
from playwright.sync_api import sync_playwright
out, query = sys.argv[1], sys.argv[2]
here = pathlib.Path(__file__).resolve().parent
url = (here / 'preview.html').as_uri() + '?' + query
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'])
    pg = b.new_page(viewport={'width': 800, 'height': 600})
    logs = []
    pg.on('console', lambda m: logs.append(m.text))
    pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    pg.goto(url)
    for _ in range(600):
        t = pg.title()
        if t.startswith('done') or any(l.startswith('PAGEERROR') for l in logs):
            break
        time.sleep(0.1)
    print(pg.title())
    for l in logs:
        print(l)
    el = pg.query_selector('canvas')
    el.screenshot(path=out, omit_background=True)
    b.close()
