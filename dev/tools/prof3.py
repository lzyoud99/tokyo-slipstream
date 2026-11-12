import sys,pathlib,time,json
from playwright.sync_api import sync_playwright
d=pathlib.Path(sys.argv[1]).resolve()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1280,'height':720})
    pg.add_init_script("""window.__p={draw:0,calls:0,tris:0,frames:0};
    Object.defineProperty(window,'VehicleModels',{configurable:true,set(v){const d=v.draw;v.draw=function(ctx,m,...a){const t=performance.now();d.call(this,ctx,m,...a);m=v.lodFor(m,a[0]);__p.draw+=performance.now()-t;__p.calls++;let n=0;for(const q of m.parts)for(const f of q.faces)n+=f.i.length-2;__p.tris+=n;const k=m.name+'|d'+(m.__lod&&m.__lod.detail);__p.by=__p.by||{};__p.by[k]=(__p.by[k]||0)+n;};Object.defineProperty(window,'VehicleModels',{value:v,writable:true,configurable:true});},get(){return undefined}});
    (function f(){__p.frames++;requestAnimationFrame(f)})();""")
    pg.goto((d/'index.html').as_uri());time.sleep(4)
    pg.wait_for_function("!document.getElementById('startBtn').classList.contains('loading')",timeout=30000);pg.keyboard.press('Enter');time.sleep(2);pg.keyboard.down('ArrowUp');time.sleep(3)
    pg.evaluate("Object.assign(__p,{draw:0,calls:0,tris:0,frames:0})");time.sleep(6)
    r=pg.evaluate("__p");by=r.pop('by',{});print(sorted(by.items(),key=lambda x:-x[1])[:12]);print(json.dumps({k:round(v,1) for k,v in r.items()}),'per frame: draw ms',round(r['draw']/max(1,r['frames']),1),'calls',round(r['calls']/max(1,r['frames']),1),'tris',round(r['tris']/max(1,r['frames'])))
    b.close()
