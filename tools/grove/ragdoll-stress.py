# Ragdoll pool stress test (browser): python3 tools/grove/ragdoll-stress.py [url]
# 40 impacts on all 24 pedestrians (6 outfits, so the 5-body pool is reused and re-dressed), a garage round trip every
# 10 impacts, re-hits of bodies still flying. After every batch: page errors, cached meshes intact (index buffers),
# and the number of bodies on screen.
import time,sys
from playwright.sync_api import sync_playwright
url = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1].startswith('http') else 'http://127.0.0.1:8765/grove.html'
with sync_playwright() as p:
  b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  pg=b.new_page(viewport={'width':640,'height':360}); errs=[]
  pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: errs.append('console: '+m.text) if m.type=='error' else None)
  pg.goto(url); pg.wait_for_function("()=>globalThis.__groveDebug&&!document.getElementById('start').disabled",timeout=300000)
  pg.click('#skipOut'); time.sleep(2)
  check = """(()=>{const d=__groveDebug,ms=d.ragdolls.meshes?d.ragdolls.meshes():[];
    const broken=ms.filter(m=>!m.indexBuffer||!m.indexBuffer[0]||!m.vertexBuffer).length;
    return {cached:ms.length,broken,flying:d.walkers.filter(w=>w.rag).length,outfits:new Set(d.walkers.filter(w=>w.rag).map(w=>w.outfit.join())).size}})()"""
  hits=0; ok=True
  for batch in range(4):
    for k in range(10):
      i=(batch*10+k)*7 % 24
      # put the walker beside the car and strike it (every third one is hit again while still flying)
      pg.evaluate(f"""(()=>{{const d=__groveDebug,w=d.walkers[{i}],s=d.state;w.x=s.x+3+{k%3};w.z=s.z+2;
        d.hitWalker(w,{8+k*2}*Math.sin({k}),{8+k*2}*Math.cos({k}),{k});if({k}%3===0)d.hitWalker(w,6,6,0)}})()""")
      hits+=1; time.sleep(.35)
    time.sleep(2)
    r=pg.evaluate(check); print(f'after {hits} impacts:', r, 'errors so far', len(errs))
    ok = ok and r['broken']==0
    # garage round trip: bodies cleared, then back out
    pg.keyboard.press('g'); time.sleep(2); g=pg.evaluate(check); pg.click('#skipOut'); time.sleep(2)
    print('   garage round trip:', g); ok = ok and g['flying']==0 and g['broken']==0
  time.sleep(3); r=pg.evaluate(check)
  print('final', r, 'page errors', len(errs), errs[:2])
  ok = ok and not errs and r['broken']==0
  print('ALL OK' if ok else 'FAILED'); b.close(); sys.exit(0 if ok else 1)
