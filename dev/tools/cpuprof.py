import sys,time,pathlib,collections
from playwright.sync_api import sync_playwright
dist=pathlib.Path(sys.argv[1]).resolve();route=sys.argv[2];traffic=sys.argv[3];model=sys.argv[4] if len(sys.argv)>4 else 'porsche'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1280,'height':720})
    pg.goto((dist/'index.html').as_uri());time.sleep(2)
    pg.evaluate(f"document.querySelector('[data-model={model}]').click()")
    pg.evaluate(f"const s=document.getElementById('routeSelect');s.value='{route}';s.dispatchEvent(new Event('change'))")
    pg.evaluate(f"const s=document.getElementById('trafficSlider');s.value='{traffic}';s.dispatchEvent(new Event('input'))")
    gfx=sys.argv[5] if len(sys.argv)>5 else 'auto'
    pg.evaluate(f"document.querySelector('[data-gfx=\"{gfx}\"]').click()")
    pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter');time.sleep(1);pg.keyboard.down('ArrowUp');time.sleep(2)
    cdp=pg.context.new_cdp_session(pg);cdp.send('Profiler.enable');cdp.send('Profiler.setSamplingInterval',{'interval':200});cdp.send('Profiler.start')
    f0=pg.evaluate("performance.now()");n0=pg.evaluate("new Promise(r=>{let n=0;const t=performance.now();function f(){n++;if(performance.now()-t<4000)requestAnimationFrame(f);else r(n)}requestAnimationFrame(f)})")
    prof=cdp.send('Profiler.stop')['profile']
    nodes={n['id']:n for n in prof['nodes']};self=collections.Counter()
    dt=prof['timeDeltas'];
    for s,d in zip(prof['samples'],dt):
        n=nodes[s];cf=n['callFrame'];self[(cf['functionName'] or '(anon)')+':'+str(cf['lineNumber'])+':'+cf['url'].split('/')[-1]]+=d
    parent={}
    for n in prof['nodes']:
        for c in n.get('children',[]):parent[c]=n['id']
    callers=collections.Counter()
    for s_,d in zip(prof['samples'],dt):
        n=nodes[s_]
        if n['callFrame']['functionName'] in ('drawImage','(program)'):
            q=nodes.get(parent.get(s_));cf=q['callFrame'] if q else {'functionName':'root','lineNumber':0}
            callers[n['callFrame']['functionName']+' <- '+(cf['functionName'] or 'anon')+':'+str(cf['lineNumber'])]+=d
    tot=sum(self.values())
    for k,v in callers.most_common(8):print(f'   {v/tot*100:5.1f}%  {k}')
    print('fps',n0/4)
    for k,v in self.most_common(22):print(f'{v/tot*100:5.1f}%  {k}')
    b.close()
