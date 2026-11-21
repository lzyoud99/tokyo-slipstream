# Endless I-95: the concrete divider after the Coconut Grove exit gore is solid from both sides, the exit still
# returns to the district, and the through lanes still continue. Needs dist/ served locally:
#   cd dist && python3 -m http.server 8765    then    python3 tools/grove/highway-divider-test.py [url]
import time,json,sys
from playwright.sync_api import sync_playwright
# Endless I-95, first period: the Coconut Grove exit (gore at z 1100, divider z 1140..1310 at x -8.30..-7.80).
CASES=[
 # name, x, z, heading, speed m/s, steer, expectation
 ('through lane -> divider (QA replay: x -3.6, z 1204, h -1.2, 12 m/s)', -3.6, 1204, -1.2, 12, 0, 'stays_right'),
 ('through lane -> divider at 30 m/s, shallow angle', -5.4, 1160, -.45, 30, 0, 'stays_right'),
 ('through lane -> divider at 60 m/s, steep angle', -3.6, 1230, -1.3, 60, 0, 'stays_right'),
 ('exit lane -> divider (from the other side)', -11.8, 1204, 1.2, 12, 0, 'stays_left'),
 ('exit lane -> divider at 30 m/s', -11.8, 1170, .5, 30, 0, 'stays_left'),
]
with sync_playwright() as p:
  b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  pg=b.new_page(viewport={'width':480,'height':270}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
  pg.goto(sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/grove.html', wait_until='commit', timeout=300000); pg.wait_for_function("()=>globalThis.__groveDebug&&!document.getElementById('start').disabled",timeout=300000)
  pg.click('#skipOut'); time.sleep(2)
  pg.evaluate("__groveDebug.enterHighway()"); time.sleep(2)
  # outline extremes in x (half length 2.3, half width ~1, from the player's own dimensions)
  st=lambda: pg.evaluate("(()=>{const d=__groveDebug,s=d.state,p=d.player,L=p.length/2,B=p.width,ex=Math.abs(Math.sin(s.heading))*L+Math.abs(Math.cos(s.heading))*B;return {place:s.place,x:+s.x.toFixed(2),z:+s.z.toFixed(1),v:+(s.speed*3.6).toFixed(0),surface:s.surface,minX:+(s.x-ex).toFixed(2),maxX:+(s.x+ex).toFixed(2)}})()")
  ok_all=True
  for name,x,z,h,v,steer,exp in CASES:
    pg.evaluate(f"(()=>{{const d=__groveDebug;d.teleport({x},{z},{h},{v});d.setAuto({{steer:{steer},gas:.25}})}})()")
    mins=[];maxs=[];xs=[]; t0=time.time(); z0=z
    while time.time()-t0<70:
      time.sleep(.4); s=st(); mins.append(s['minX']); maxs.append(s['maxX']); xs.append(s['x'])
      if s['z']>1300 or (len(xs)>8 and abs(s['v'])<2): break
    if exp=='stays_right':   # outline never past the divider's far face; it did reach the near face
      ok = min(mins) > -8.3 and min(xs) > -7.8 and min(mins) < -7.3 and s['place']=='highway'
    else:
      ok = max(maxs) < -7.8 and max(xs) < -8.3 and max(maxs) > -8.8 and s['place']=='highway'
    ok_all &= ok
    print(('OK  ' if ok else 'FAIL'), name.ljust(62), 'outline x', min(mins), '..', max(maxs), '· end', s)
  # normal exit: drive the exit lane from the gore to the ramp end -> back in Coconut Grove
  pg.evaluate("(()=>{const d=__groveDebug;d.teleport(-11.8,1110,0,22);d.setAuto({steer:0,gas:.35})})()")
  t0=time.time(); place='highway'
  while time.time()-t0<400:
    time.sleep(.5); s=st(); place=s['place']
    if place!='highway': break
  ok = place=='roam'; ok_all &= ok
  print(('OK  ' if ok else 'FAIL'), 'exit lane driven normally -> back in Coconut Grove'.ljust(62), s)
  # through lanes past the exit stay on the highway
  pg.evaluate("__groveDebug.enterHighway()"); time.sleep(2)
  pg.evaluate("(()=>{const d=__groveDebug;d.teleport(-5.4,1110,0,22);d.setAuto({steer:0,gas:.35})})()")
  t0=time.time()
  while time.time()-t0<400:
    time.sleep(.5); s=st()
    if s['z']>1340 or s['place']!='highway': break
  ok = s['place']=='highway' and s['z']>1310; ok_all &= ok
  print(('OK  ' if ok else 'FAIL'), 'rightmost through lane past the exit stays on I-95'.ljust(62), s)
  pg.evaluate("__groveDebug.setAuto(null)")
  print('page errors', errs[:3]); print('ALL OK' if ok_all else 'SOME FAILED')
  b.close()
  sys.exit(0 if ok_all else 1)
