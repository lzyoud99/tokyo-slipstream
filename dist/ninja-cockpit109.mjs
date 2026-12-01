/* Claude: the Ninja H2 rider's view from v109 (game.js drawNinjaCockpit), ported verbatim as a 2D overlay drawn over
 * the 3D road: traced from a rider-POV photo (1280 x 720), anchored bottom-centre at an even scale. v110.79 keeps that layout and
 * adds shading and detail: lit edges, a numbered tach, cables, bolts, finger seams on the gloves and a tank highlight. Smoked double-
 * bubble screen, the dark inner fairing and frame, the round tach (sweep and needle from the revs) and the LCD
 * (gear, speed), reservoirs and key, the top clamp with the green fork caps and steering damper, clip-on bars,
 * gloved hands, the painted tank with its knee-pad dots, and the mirrors on their stalks (a sunset rear view).
 * Used by playcanvas-bikecockpit.mjs in the cockpit view; the 3D bike is hidden under it. */
import { palette } from './playcanvas-atmosphere.mjs';
const rgb = (c, k = 1) => `rgb(${c.map(v => Math.round(Math.max(0, Math.min(1, v * k)) * 255)).join(',')})`;
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };
export function ninjaCockpit109(canvasEl) {
  const cv = document.createElement('canvas'); cv.id = 'ninjaCockpit'; cv.setAttribute('aria-hidden', 'true');
  // v110.48 (QA): inside the game frame, above the 3D view and below the HUD and touch controls (as a page-level fixed
  // canvas it sat over the speed readout on phones)
  const host = canvasEl.closest('.game');
  Object.assign(cv.style, { position: host ? 'absolute' : 'fixed', pointerEvents: 'none', zIndex: host ? 2 : 1, display: 'none' });
  (host || document.body).appendChild(cv);
  const ctx = cv.getContext('2d');
  let shown = false, W = 0, H = 0, lastDraw = 0;
  const fit = (bottomCut = 0) => {
    const r = canvasEl.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), bar = document.querySelector('footer.driving');
    // sit on the 3D viewport's bottom edge, or on the top of the control bar when that covers it (v109 had none)
    const barTop = bar && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect().top : Infinity;
    const h = Math.max(120, Math.min(r.height * (1 - bottomCut), barTop - r.top));
    const o = host ? host.getBoundingClientRect() : { left: 0, top: 0 };
    Object.assign(cv.style, { left: (r.left - o.left - (host ? host.clientLeft : 0)) + 'px', top: (r.top - o.top - (host ? host.clientTop : 0)) + 'px', width: r.width + 'px', height: h + 'px' });
    const w2 = Math.round(r.width * dpr), h2 = Math.round(h * dpr);
    if (cv.width !== w2 || cv.height !== h2) { cv.width = w2; cv.height = h2; }
    W = w2; H = h2;
  };
  const line = (x1, y1, x2, y2, col, w) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  const cabinText = (t, x, y, size, col, align = 'left') => { ctx.fillStyle = col; ctx.font = `700 ${Math.max(6, size)}px Barlow, Arial, sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(t, x, y); };
  function drawMirror(side, x, y, w, h) {
    // the rear view (painted, in the current weather's colours since v110.79): sky over the road behind, lane lines converging, a car's lights far back
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, rgb(palette.skyZenith)); g.addColorStop(.45, rgb(palette.skyHorizon)); g.addColorStop(.52, rgb(palette.fog)); g.addColorStop(.53, rgb(palette.asphaltFar)); g.addColorStop(1, rgb(palette.asphaltNear));
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    const hx = side === 'left' ? x + w * .62 : x + w * .38, hy = y + h * .53;
    ctx.fillStyle = '#d9cfe0aa'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + s * w * .9, y + h); ctx.lineTo(hx + s * w * .8, y + h); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#ffe9b0'; ctx.fillRect(hx - w * .05, hy + h * .05, w * .025, h * .04); ctx.fillRect(hx + w * .025, hy + h * .05, w * .025, h * .04);
  }
  function draw({ rpmFrac = 0, gear = 1, kmh = 0, paint = '#c4ef6a', pitch = 0 }) {
    ctx.clearRect(0, 0, W, H);
    const c = [paint, shade(paint, .35), shade(paint, -.45)];
    const bank = 0, lift = -pitch * .38 * H + H * .08, sc = Math.min(W / 1280, H / 720), P = (x, y) => [W * .5 + (x - 640) * sc, H - (720 - y) * sc], Q = pts => pts.map(([x, y]) => P(x, y)), k = sc;
    const shape = (pts, fill, stroke, lw) => { const q = Q(pts); ctx.beginPath(); q.forEach(([a, b], i) => i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = (lw || 2) * k; ctx.stroke(); } };
    const circ = (x, y, r, fill) => { const [a, b] = P(x, y); ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(a, b, r * k, 0, Math.PI * 2); ctx.fill(); };
    ctx.save(); ctx.translate(W * .5, H + lift); ctx.rotate(bank); ctx.translate(-W * .5, -H);
    // v110.79: a shape filled from light (top) to dark (bottom), and a thin highlight line
    const lit = (pts, top, low, stroke, lw) => { const ys = Q(pts).map(q => q[1]), g = ctx.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys)); g.addColorStop(0, top); g.addColorStop(1, low); shape(pts, g, stroke, lw); };
    const curve = (pts, col, w) => { const q = Q(pts); ctx.strokeStyle = col; ctx.lineWidth = w * k; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(...q[0]); for (let i = 1; i + 1 < q.length; i++) ctx.quadraticCurveTo(...q[i], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2); ctx.lineTo(...q[q.length - 1]); ctx.stroke(); };
    const bolt = (x, y, r) => { circ(x, y, r, '#0a0c0e'); circ(x, y, r * .75, '#7f888f'); circ(x - r * .15, y - r * .15, r * .35, '#c3cad0'); };
    // windscreen (smoked, double bubble) behind everything
    shape([[452,305],[470,262],[525,215],[600,188],[672,181],[750,190],[815,215],[870,258],[905,305]],'#1a1f2599','#0c0f12',2);
    shape([[452,305],[480,270],[540,250],[600,244],[640,262],[700,262],[745,244],[810,250],[870,272],[905,305]],'#0d1013aa');
    // inner fairing + frame: one continuous dark mass from the screen base to the tank
    shape([[386,418],[446,300],[540,282],[670,276],[800,282],[908,300],[978,428],[1020,560],[1060,1200],[280,1200],[330,560]],'#0e1013');
    shape([[386,418],[446,300],[470,302],[430,410]],'#1b1f24');shape([[978,428],[908,300],[885,302],[930,420]],'#1b1f24');
    curve([[470,262],[525,215],[600,188],[672,181],[750,190],[815,215],[870,258]], '#dfe9f04d', 2.5);   // light along the screen's top edge
    for (const [x, y] of [[466,300],[560,284],[790,284],[892,300]]) bolt(x, y, 4.5);
    curve([[446,300],[418,356],[386,418]], '#4d565e', 2); curve([[908,300],[944,360],[978,428]], '#4d565e', 2);
    // instrument binnacle, round tach, LCD
    shape([[575,318],[620,302],[700,300],[780,318],[790,405],[700,425],[600,422],[570,395]],'#07090b');
    circ(648,368,64,'#59626a');circ(648,368,61,'#1a1d21');circ(648,368,54,'#0b0d10');
    {const [cx,cy]=P(648,368),r=54*k;for(let i=0;i<=12;i++){const a=Math.PI*.8+i/12*Math.PI*1.4;line(cx+Math.cos(a)*r*.74,cy+Math.sin(a)*r*.74,cx+Math.cos(a)*r*.9,cy+Math.sin(a)*r*.9,i>=10?'#ff3b30':'#e9583f',2*k);}
     for(let i=2;i<=12;i+=2){const a=Math.PI*.8+i/12*Math.PI*1.4;cabinText(String(i),cx+Math.cos(a)*r*.58,cy+Math.sin(a)*r*.58+3*k,8*k,i>=10?'#ff6a5f':'#c9d2d8','center');}
     const na=Math.PI*.8+Math.min(1,rpmFrac)*Math.PI*1.4;line(cx,cy,cx+Math.cos(na)*r*.82,cy+Math.sin(na)*r*.82,'#ff2a1f',3*k);circ(648,368,6,'#30353a');}
    shape([[672,340],[770,340],[770,396],[672,396]],'#05070a','#2b3036',2);shape([[678,346],[764,346],[764,390],[678,390]],'#1d2b33');
    {const [a,b]=P(690,384);cabinText(String(gear),a,b,22*k,'#b8f5c8','center');const [d,e]=P(738,380);cabinText(String(Math.round(kmh)),d,e,20*k,'#e8eef0','center');}
    curve([[586,330],[640,309],[700,306],[768,322]], '#56606866', 2);
    // cables and hoses, under the clamp
    curve([[455,470],[500,430],[560,420],[600,440]], '#050607', 7); curve([[455,468],[500,428],[560,418],[600,438]], '#3a4249', 1.5);
    curve([[906,474],[866,432],[810,422],[770,440]], '#050607', 7); curve([[906,472],[866,430],[810,420],[770,438]], '#3a4249', 1.5);
    // fluid reservoirs on the dash, ignition key
    for(const [x,y] of [[512,388],[838,392]]){shape([[x-20,y-14],[x+20,y-14],[x+18,y+26],[x-18,y+26]],'#15181b','#2a2f34',1.5);circ(x,y-14,20,'#2b3035');circ(x,y-14,12,'#4a5056');}
    shape([[700,420],[730,420],[734,452],[696,452]],'#111316');circ(715,436,16,'#1b1e22');shape([[709,416],[721,416],[721,438],[709,438]],'#3a3f45');
    // top triple clamp with green fork caps and the steering damper
    lit([[480,452],[560,432],[800,432],[878,458],[868,522],[790,548],[560,548],[492,512]],'#3b4147','#181b1e','#4a5158',2);
    for (const [x, y] of [[500,458],[500,506],[858,464],[852,514]]) bolt(x, y, 5);
    shape([[600,452],[760,452],[740,470],[620,470]],'#2b2f34');circ(675,470,8,'#5b6168');circ(675,494,12,'#c9ced3');circ(675,494,6,'#30353a');
    for(const [x,y,r] of [[532,474,34],[826,487,38]]){circ(x,y,r+4,'#121417');circ(x,y,r,'#22b05c');circ(x,y,r*.62,'#1a8d48');circ(x-r*.36,y-r*.12,r*.16,'#cfd4d8');circ(x+r*.3,y-r*.25,r*.16,'#cfd4d8');circ(x+r*.05,y+r*.32,r*.16,'#cfd4d8');}
    shape([[500,512],[600,508],[790,516],[790,536],[600,532],[500,532]],'#16181b','#2c3035',1.5);shape([[520,516],[600,514],[600,528],[520,528]],'#c7ccd1');shape([[600,512],[640,512],[640,532],[600,532]],'#0a0b0d');
    // clip-on bars (seated in the fork legs below the clamp), switchgear, levers
    lit([[470,470],[495,488],[300,575],[275,555]],'#343a40','#0b0d0f');lit([[880,470],[858,488],[1015,580],[1040,560]],'#343a40','#0b0d0f');
    shape([[430,450],[478,452],[488,500],[440,512],[420,488]],'#1b1e22','#2c3136',1.5);shape([[882,452],[930,456],[946,498],[900,512],[878,490]],'#1b1e22','#2c3136',1.5);
    shape([[440,452],[455,446],[485,505],[470,512]],'#8f949a');shape([[905,455],[920,452],[905,510],[890,505]],'#8f949a');
    // gloved hands on the grips, forearms to the corners
    shape([[-500,820],[-500,700],[150,600],[240,590],[290,640],[250,690],[200,760],[-500,820]],'#3a4450');
    shape([[230,540],[300,515],[390,520],[420,560],[400,620],[330,650],[260,655],[220,615]],'#121315','#202226',1.5);
    shape([[150,600],[240,575],[255,620],[200,650],[140,640]],'#0d0e10');line(...P(250,560),...P(380,555),'#e9eaeb',3*k);
    shape([[1780,820],[1780,700],[1150,610],[1060,600],[1010,640],[1060,690],[1110,760],[1780,820]],'#3a4450');
    shape([[900,530],[990,515],[1080,540],[1120,600],[1080,650],[1000,650],[935,610],[910,570]],'#121315','#202226',1.5);line(...P(990,545),...P(1100,580),'#e9eaeb',3*k);
    // glove seams, knuckle guards and cuffs
    for (const [x, y] of [[268,530],[302,524],[336,523],[370,526]]) { curve([[x, y + 4], [x - 3, y + 24], [x - 10, y + 52]], '#343a40', 2); circ(x + 12, y + 14, 9, '#22272c'); circ(x + 10, y + 11, 4, '#4a525a'); }
    for (const [x, y] of [[950,530],[984,526],[1018,530],[1050,538]]) { curve([[x, y + 4], [x + 3, y + 24], [x + 10, y + 52]], '#343a40', 2); circ(x - 4, y + 14, 9, '#22272c'); circ(x - 6, y + 11, 4, '#4a525a'); }
    curve([[226,584],[236,618],[262,646]], '#59636c', 2.5); curve([[1112,596],[1098,626],[1076,646]], '#59636c', 2.5);
    // tank with knee-pad texture and fuel cap
    const [t0]=P(380,0),[t1]=P(980,0),tg=ctx.createLinearGradient(t0,0,t1,0);tg.addColorStop(0,c[2]);tg.addColorStop(.42,c[0]);tg.addColorStop(.58,c[1]);tg.addColorStop(1,c[2]);
    shape([[330,1200],[400,612],[520,586],[840,586],[960,612],[1030,1200]],tg);shape([[560,600],[800,600],[830,1200],[530,1200]],'#0b0c0e99');
    {const [cx,cy]=P(680,665);ctx.fillStyle='#ffffff10';for(let yy=0;yy<6;yy++)for(let xx=0;xx<10;xx++){ctx.beginPath();ctx.arc(cx-118*k+xx*26*k,cy-40*k+yy*18*k,3*k,0,Math.PI*2);ctx.fill();}}
    curve([[424,625],[470,606],[530,598]], '#ffffff59', 4); curve([[830,598],[890,606],[936,625]], '#ffffff38', 3);
    circ(680,628,27,'#15181b'); circ(680,628,24,'#59636b'); circ(680,628,17,'#22272b');
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; bolt(680 + Math.cos(a) * 20.5, 628 + Math.sin(a) * 20.5, 2.4); }
    ctx.restore();
    // mirrors: angular housings on stalks off the fairing
    for(const [side,body,glass,stalk] of [['left',[[252,322],[292,300],[398,302],[426,330],[404,368],[330,380],[268,366]],[[262,324],[296,307],[392,309],[414,332],[396,362],[332,372],[275,360]],[[420,332],[452,322]]],['right',[[960,330],[984,303],[1086,300],[1132,322],[1116,366],[1044,386],[984,370]],[[970,332],[990,309],[1082,307],[1122,325],[1108,360],[1044,378],[990,364]],[[930,322],[962,332]]]]){
      ctx.save();ctx.translate(W*.5,H+lift);ctx.rotate(bank);ctx.translate(-W*.5,-H);
      line(...P(...stalk[0]),...P(...stalk[1]),'#0e1013',12*k);shape(body,'#0b0c0e','#1f2327',2);
      const g=Q(glass);ctx.save();ctx.beginPath();g.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();ctx.clip();
      const xs=g.map(p=>p[0]),ys=g.map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys);drawMirror(side,x0,y0,Math.max(...xs)-x0,Math.max(...ys)-y0);ctx.fillStyle='#8fb4d822';ctx.fill();ctx.restore();ctx.restore();}
  }
  return {
    canvas: cv,
    show(on) { shown = on; cv.style.display = on ? 'block' : 'none'; },
    update(st, bottomCut = 0) {
      if (!shown) return;
      const now = performance.now(); if (now - lastDraw < 30) return; lastDraw = now;   // ~30 fps is plenty for the needle
      fit(bottomCut); draw(st);
    }
  };
}
