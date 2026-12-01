/* Claude (Coconut Grove gameplay slice): the activities' world dressing, built once by grove-activities-page.mjs.
 *
 *  Bayshore Precision: the start box and grid line, roadside course signs on posts (start, each section, the braking
 *    boards, the speed trap), orange-and-white pylon pairs at every gate (solid, at their drawn 0.14 m radius), the
 *    red-and-white braking box, the trap line, the chequered finish and the stop box.
 *  Chop Shop: the drop-off bay painted exactly where the sale counts (buyZoneContains, 7.8 x 7.5 m), DROP-OFF on the
 *    floor, chevrons up the apron, a floodlit doorway, a lit COUNTER sign and floor arrow, and a two-sided street sign
 *    on posts at the apron so the entrance reads from both directions of 27th Avenue.
 *  Garage: a street sign at the drive off 27th Avenue, chevrons and GARAGE paint down the drive to the door, lit
 *    bollards at the door, a RAMP sign; inside, a service bay (two-post lift, tool wall, tyre rack, hazard paint, SERVICE
 *    sign) in the showroom's empty left-hand bays.
 *  Hot spots: a blue P sign on a post at each, so the lots read in the world as well as on the map.
 * Everything sits on the ground (terrain + road relief) and nothing floats: signs stand on posts, paint is laid in short
 * pieces that follow the surface. */
import { signFrame } from './grove-fixtures.mjs';
import { liftDetails, pylon as drawPylon } from './grove-roadside.mjs';
const DEG = 180 / Math.PI;

export function buildActivityWorld(ctx, course, chop) {
  const { pc, app, world, terrain, Geometry, attach, material, showroom, GX, GZ } = ctx;
  const device = app.graphicsDevice, root = new pc.Entity('Activities'); world.root.addChild(root);
  const Y = (x, z) => terrain.at(x, z) + (world.relief?.heightAt?.(x, z) || 0);
  const paint = new Geometry(), glow = new Geometry(), solidG = new Geometry();
  const up = [0, 1, 0], N4 = [up, up, up, up];
  const fwd = h => [Math.sin(h), Math.cos(h)], right = h => [-Math.cos(h), Math.sin(h)];   // right of travel
  // a flat quad on the ground (u across, v along a heading), split into 1.5 m pieces that follow the surface
  function decal(mesh, x, z, h, w, d, color, lift = .035) {
    const [fx, fz] = fwd(h), [rx, rz] = right(h), nu = Math.max(1, Math.ceil(w / 1.5)), nv = Math.max(1, Math.ceil(d / 1.5));
    const P = (u, v) => { const px = x + rx * u + fx * v, pz = z + rz * u + fz * v; return [px, Y(px, pz) + lift, pz]; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const u0 = -w / 2 + w * i / nu, u1 = -w / 2 + w * (i + 1) / nu, v0 = -d / 2 + d * j / nv, v1 = -d / 2 + d * (j + 1) / nv;
      mesh.polygon([P(u0, v0), P(u0, v1), P(u1, v1), P(u1, v0)], color, N4);
    }
  }
  // a painted stripe between two points
  function stripe(mesh, a, b, w, color, lift) { const h = Math.atan2(b[0] - a[0], b[1] - a[1]), L = Math.hypot(b[0] - a[0], b[1] - a[1]); decal(mesh, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, h, w, L, color, lift); }
  // an outlined box
  function outline(mesh, x, z, h, w, d, lw, color, lift) {
    const [fx, fz] = fwd(h), [rx, rz] = right(h), C = (u, v) => [x + rx * u + fx * v, z + rz * u + fz * v];
    const c = [C(-w / 2, -d / 2), C(w / 2, -d / 2), C(w / 2, d / 2), C(-w / 2, d / 2)];
    for (let i = 0; i < 4; i++) stripe(mesh, c[i], c[(i + 1) % 4], lw, color, lift);
  }
  // canvas -> texture
  const tex = (c, name) => { const t = new pc.Texture(device, { name, format: pc.PIXELFORMAT_RGBA8, mipmaps: true, anisotropy: 4, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE }); t.setSource(c); return t; };
  function canvas(lines, { w = 512, h = 160, bg = '#101820', fg = '#ffffff', border = '#ffffff', font = 'bold 60px system-ui, sans-serif', sub = 'bold 34px system-ui, sans-serif', clear = false, stripe: band = null } = {}) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    if (!clear) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    if (band) { g.fillStyle = band; g.fillRect(0, 0, w, h * .16); }
    if (border) { g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const L = Array.isArray(lines) ? lines : [lines];
    L.forEach((t, i) => { g.font = i ? sub : font; g.fillText(t, w / 2, L.length === 1 ? h * .54 : h * (i === 0 ? .4 : .4 + .34 * i)); });
    return c;
  }
  const unlit = t => { const m = new pc.StandardMaterial(); m.useLighting = false; m.diffuse.set(0, 0, 0); m.emissiveMap = t; m.emissive.set(.92, .92, .92); m.update(); return m; };
  const decalMat = t => { const m = new pc.StandardMaterial(); m.cull = pc.CULLFACE_NONE; m.diffuseMap = t; m.opacityMap = t; m.opacityMapChannel = 'a'; m.blendType = pc.BLEND_NORMAL; m.depthWrite = false; m.gloss = .1; m.useMetalness = true; m.metalness = 0; m.update(); return m; };
  const posts = new Geometry();
  // a two-sided sign panel on two posts (reads correctly from both sides); solid posts
  const signs = [];
  function sign(x, z, heading, w, h, c, bottom = 1.3, name = 'Activity sign') {
    const g = new Geometry(), a = w / 2, y0 = bottom, y1 = bottom + h;
    const quad = [[-a, y0, 0], [a, y0, 0], [a, y1, 0], [-a, y1, 0]];
    g.polygon(quad, '#ffffff', null, null); g.polygon([...quad].reverse(), '#ffffff', null, null);
    const e = attach(app, name, [[g.mesh(device, [0, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 1]), unlit(tex(c, name))]], root);
    const yb = Y(x, z); e.setPosition(x, yb, z); e.setEulerAngles(0, heading * DEG, 0);
    const cx = Math.cos(heading) * a, cz = -Math.sin(heading) * a;
    for (const s of [-1, 1]) { const px = x + cx * s * .92, pz = z + cz * s * .92; posts.beam([px, Y(px, pz) - .2, pz], [px, yb + y1, pz], .07, '#4a4e52', 6); world.props.add(px, pz, .07, y1 + .1, 'activity sign post'); }
    posts.box(x, yb + y0 - .06, z, w + .08, .1, .08, '#30353a', '#30353a', heading);
    // v110.76: a frame and lamps. The panel stays as it was (only its posts are solid)
    signFrame(posts, (u, v) => [x + Math.cos(heading) * u + Math.sin(heading) * v, z - Math.sin(heading) * u + Math.cos(heading) * v], yb + bottom + h / 2, w, h, { back: false, lamps: w > 2, ground: yb });
    signs.push(e); return e;
  }
  // an orange-and-white pylon (solid at its drawn radius)
  function pylon(x, z, h = 1.15) {
    drawPylon(solidG, x, Y(x, z), z, h); world.props   /* v110.76 */.add(x, z, .14, h + .06, 'course pylon');
  }

  /* ---------------------------------------------------------------- Bayshore Precision */
  if (course) {
    const st = course.start, [sfx, sfz] = fwd(st.heading), [srx, srz] = right(st.heading);
    // start box: white outline, START on the road, grid line at the start gate
    outline(paint, st.x, st.z, st.heading, st.w - .4, st.box[1] * 2, .15, '#f2f2ee', .04);
    const startTex = tex(canvas('START', { w: 512, h: 128, clear: true, border: null, fg: '#f2f2ee', font: 'bold 104px system-ui, sans-serif' }), 'Course START');
    groundText(startTex, st.x - sfx * (st.box[1] - 1.6), st.z - sfz * (st.box[1] - 1.6), st.heading, 4.6, 1.15);
    const line = (g, mesh, colorA, colorB, depth = .6) => { const n = 10, w = g.half * 2 - .2, [rx, rz] = right(g.heading);
      for (let i = 0; i < n; i++) for (let r = 0; r < 2; r++) { const u = -w / 2 + w * (i + .5) / n, [fx, fz] = fwd(g.heading), v = (r - .5) * depth / 2;
        decal(mesh, g.x + rx * u + fx * v, g.z + rz * u + fz * v, g.heading, w / n, depth / 2, (i + r) % 2 ? colorA : colorB, .045); } };
    const gate = id => course.gates.find(g => g.id === id);
    line(gate('start'), paint, '#f2f2ee', '#16181a');
    line(gate('finish'), paint, '#f2f2ee', '#16181a', 1);
    // stop box
    const sp = course.stop; outline(paint, sp.x, sp.z, sp.heading, sp.box[0] * 2, sp.box[1], .18, '#ffd374', .04);
    groundText(tex(canvas('STOP', { w: 512, h: 128, clear: true, border: null, fg: '#ffd374', font: 'bold 104px system-ui, sans-serif' }), 'Course STOP'), sp.x, sp.z, sp.heading, 3.6, .9);
    // braking box: red-and-white kerb stripes along both edges, BRAKE on the road
    const P = course.path, at = s => { let i = 0; while (i < P.S.length - 1 && P.S[i] < s) i++; return i; };
    for (let i = at(course.brakeBox.s0), k = 0; i < at(course.brakeBox.s1); i++, k++) {
      const a = P.pts[i], b = P.pts[i + 1], h = Math.atan2(b[0] - a[0], b[1] - a[1]), [rx, rz] = right(h), w = (P.W[i] || 7) / 2 - .35;
      for (const s of [-1, 1]) stripe(paint, [a[0] + rx * w * s, a[1] + rz * w * s], [b[0] + rx * w * s, b[1] + rz * w * s], .45, k % 2 ? '#f2f2ee' : '#d22a2a', .045);
    }
    { const i = at(course.brakeBox.s0 + 6), a = P.pts[i], b = P.pts[i + 1], h = Math.atan2(b[0] - a[0], b[1] - a[1]);
      groundText(tex(canvas('BRAKE', { w: 512, h: 128, clear: true, border: null, fg: '#ff4a4a', font: 'bold 104px system-ui, sans-serif' }), 'Course BRAKE'), a[0], a[1], h, 4.4, 1.1); }
    // gates: a pylon each side just off the road (apexes tight on the kerb)
    for (const g of course.gates) {
      if (g.kind === 'start' || g.kind === 'finish') { const [rx, rz] = right(g.heading); for (const s of [-1, 1]) pylon(g.x + rx * (g.half + .25) * s, g.z + rz * (g.half + .25) * s, 1.6); continue; }
      const [rx, rz] = right(g.heading);
      for (const s of [-1, 1]) pylon(g.x + rx * (g.half + .2) * s, g.z + rz * (g.half + .2) * s);
      if (g.kind === 'trap') { line(g, paint, '#f2f2ee', '#d22a2a', .35); }
    }
    // roadside signs (right of travel, facing the driver): start, each section, the braking boards, the trap
    const roadside = (x, z, h, half, c, w, hgt, bottom, name) => { const [rx, rz] = right(h); sign(x + rx * (half + 2.2), z + rz * (half + 2.2), h + Math.PI, w, hgt, c, bottom, name); };
    roadside(st.x, st.z, st.heading, st.w / 2, canvas(['BAYSHORE PRECISION', 'Stop in the box · 3-2-1 · go'], { w: 768, h: 200, bg: '#101820', border: '#ffd374', fg: '#ffd374', font: 'bold 64px system-ui, sans-serif', sub: 'bold 38px system-ui, sans-serif' }), 4.2, 1.1, 1.2, 'Course start sign');
    course.sections.forEach((sec, i) => { if (!i) return; const g = course.gates.find(q => q.id === sec.from), [fx, fz] = fwd(g.heading);
      roadside(g.x + fx * 6, g.z + fz * 6, g.heading, g.half, canvas([`${i + 1} · ${sec.name.toUpperCase()}`, sec.test], { w: 640, h: 180, bg: '#101820', border: '#ff6a1a', fg: '#ffffff', font: 'bold 54px system-ui, sans-serif', sub: 'bold 36px system-ui, sans-serif', stripe: '#ff6a1a' }), 3.4, .95, 1.1, 'Course section sign'); });
    { const g = gate('start'); roadside(g.x + Math.sin(g.heading) * 14, g.z + Math.cos(g.heading) * 14, g.heading, g.half, canvas(['1 · LAUNCH & BRAKE', 'braking'], { w: 640, h: 180, border: '#ff6a1a', font: 'bold 54px system-ui, sans-serif', sub: 'bold 36px system-ui, sans-serif', stripe: '#ff6a1a' }), 3.4, .95, 1.1, 'Course section sign'); }
    for (const b of course.boards || []) roadside(b.x, b.z, b.heading, (b.w || 7) / 2, canvas(String(b.d), { w: 256, h: 256, bg: '#f4f4f0', fg: '#d22a2a', border: '#d22a2a', font: 'bold 130px system-ui, sans-serif' }), 1, 1, .7, 'Braking board');
    { const g = gate('trap'), [fx, fz] = fwd(g.heading); roadside(g.x - fx * 3, g.z - fz * 3, g.heading, g.half, canvas(['SPEED TRAP', 'Rookie 70 · Pro 55 · Master 45'], { w: 640, h: 180, bg: '#f4f4f0', fg: '#d22a2a', border: '#d22a2a', font: 'bold 60px system-ui, sans-serif', sub: 'bold 34px system-ui, sans-serif' }), 3.2, .9, 1.2, 'Speed trap sign'); }
    { const g = gate('finish'); roadside(g.x, g.z, g.heading, g.half, canvas(['FINISH', 'then stop in the box'], { w: 512, h: 180, bg: '#16181a', border: '#f2f2ee', fg: '#f2f2ee' }), 2.8, .95, 1.2, 'Course finish sign'); }
  }

  /* ---------------------------------------------------------------- Chop Shop */
  const shop = world.chopShop;
  if (shop) {
    const h = shop.heading, [fx, fz] = fwd(h), [rx, rz] = right(h), at = (u, v) => shop.at ? shop.at(u, v) : [shop.x - rx * u + fx * v, shop.z - rz * u + fz * v];
    // the bay: exactly the sale zone (buyZoneContains(shop, x, z, 7.8, 7.5)), its outline in yellow, DROP-OFF painted
    outline(paint, shop.x, shop.z, h, 7.8, 7.5, .16, '#ffd374', .085);
    groundText(tex(canvas('DROP-OFF', { w: 768, h: 160, clear: true, border: null, fg: '#ffd374', font: 'bold 120px system-ui, sans-serif' }), 'Chop DROP-OFF'), shop.x + fx * 2.2, shop.z + fz * 2.2, h + Math.PI, 5, 1.05, .09);
    // chevrons up the apron toward the door (pointing in)
    const ap = shop.approach, len = Math.hypot(ap[0] - shop.x, ap[1] - shop.z);
    for (let v = 7.5; v < len - 1; v += 2.2) { const c = [shop.x + fx * v, shop.z + fz * v];
      for (const s of [-1, 1]) stripe(paint, [c[0] + rx * s * 1.4 - fx * .8, c[1] + rz * s * 1.4 - fz * .8], [c[0], c[1]], .3, '#ffd374', .075); }
    // floodlit doorway: two lamp heads under the header and pools of light on the bay floor
    for (const s of [-1, 1]) { const p = [shop.x + fx * 5.7 + rx * s * 3.6, shop.z + fz * 5.7 + rz * s * 3.6], y = Y(...p);
      glow.box(p[0], y + 3.0, p[1], .5, .12, .3, '#fff2c4', '#fff2c4', h); }
    // the counter: COUNTER sign on a stand beside it and an arrow on the floor from the bay
    if (shop.counter) {
      const c = shop.counter, toC = Math.atan2(c.x - shop.x, c.z - shop.z), [cfx, cfz] = fwd(toC);
      for (let k = 0; k < 2; k++) { const p = [shop.x + cfx * (2.6 + k * .9), shop.z + cfz * (2.6 + k * .9)], [qx, qz] = right(toC);
        for (const s of [-1, 1]) stripe(paint, [p[0] + qx * s * .5 - cfx * .4, p[1] + qz * s * .5 - cfz * .4], p, .14, '#7bfaba', .09); }
      const sx = c.x - rx * .1 + fx * .2, sz = c.z - rz * .1 + fz * .2;
      const e = attach(app, 'Chop counter sign', [[signQuad(1.3, .42), unlit(tex(canvas(['COUNTER', 'E · sell'], { w: 512, h: 170, bg: '#0d2a1f', fg: '#7bfaba', border: '#7bfaba', font: 'bold 64px system-ui, sans-serif', sub: 'bold 40px system-ui, sans-serif' }), 'Chop counter'))]], root);
      e.setPosition(sx, Y(sx, sz) + 1.75, sz); e.setEulerAngles(0, (h) * DEG, 0);
      posts.beam([sx, Y(sx, sz) + 1.03, sz], [sx, Y(sx, sz) + 1.54, sz], .03, '#4a4e52', 6);
    }
    // the street sign on posts at the apron's edge (two-sided: reads from both directions of the street)
    const sgp = [ap[0] + fx * 1.2 + rx * 5.4, ap[1] + fz * 1.2 + rz * 5.4];
    sign(sgp[0], sgp[1], h + Math.PI / 2, 3.6, 1.15, canvas(['CHOP SHOP', 'DROP-OFF · CASH FOR CARS'], { w: 768, h: 240, bg: '#232b32', border: '#ffd374', fg: '#ffd374', font: 'bold 92px system-ui, sans-serif', sub: 'bold 40px system-ui, sans-serif' }), 1.4, 'Chop Shop street sign');
    void at;
  }

  /* ---------------------------------------------------------------- the garage */
  const G = ctx.design?.garage;
  if (G) {
    const d = G.door, e = G.entry;
    // the drive: from 27th Avenue (east of the door) to the door, along the door's outward heading
    const out = d.heading + Math.PI, [ofx, ofz] = fwd(out), [orx, orz] = right(out);
    const mouth = [d.x + ofx * 50, d.z + ofz * 50];
    let streetAt = 50; for (let v = 8; v <= 60; v += 1) { const p = [d.x + ofx * v, d.z + ofz * v]; if (ctx.raster.at(...p) === ctx.S.ROAD && v > 30) { const n = [d.x + ofx * (v + 6), d.z + ofz * (v + 6)]; if (ctx.raster.at(...n) === ctx.S.ROAD) { streetAt = v; break; } } }
    void mouth;
    // chevrons pointing at the door every 5 m, GARAGE painted near the door, a yellow edge line each side
    for (let v = 6; v < streetAt - 4; v += 5) { const c = [d.x + ofx * v, d.z + ofz * v];
      for (const s of [-1, 1]) stripe(paint, [c[0] + orx * s * 1.3 + ofx * .9, c[1] + orz * s * 1.3 + ofz * .9], c, .26, '#ffd374', .05); }
    for (const s of [-1, 1]) stripe(paint, [d.x + ofx * 2 + orx * s * 3.2, d.z + ofz * 2 + orz * s * 3.2], [d.x + ofx * (streetAt - 3) + orx * s * 3.2, d.z + ofz * (streetAt - 3) + orz * s * 3.2], .12, '#ffd374', .05);
    groundText(tex(canvas('GARAGE', { w: 640, h: 128, clear: true, border: null, fg: '#ffd374', font: 'bold 110px system-ui, sans-serif' }), 'Garage GARAGE'), d.x + ofx * 4.2, d.z + ofz * 4.2, d.heading, 4.6, .95);
    // lit bollards each side of the portal (solid)
    for (const s of [-1, 1]) { const p = [d.x + ofx * 1.4 + orx * s * 4.1, d.z + ofz * 1.4 + orz * s * 4.1], y = Y(...p);
      solidG.beam([p[0], y, p[1]], [p[0], y + .9, p[1]], .13, '#2b2f33', 10); for (const b of [.3, .42]) solidG.beam([p[0], y + b, p[1]], [p[0], y + b + .05, p[1]], .134, '#ffd374', 10); solidG.beam([p[0], y + 1.05, p[1]], [p[0], y + 1.1, p[1]], .134, '#2b2f33', 10); glow.beam([p[0], y + .9, p[1]], [p[0], y + 1.05, p[1]], .135, '#ffd374', 10); world.props.add(p[0], p[1], .13, 1.05, 'garage bollard'); }
    // the street sign at the drive's mouth (two-sided, across the pavement, facing along 27th Avenue)
    const ms = [d.x + ofx * (streetAt - 3) + orx * 5.2, d.z + ofz * (streetAt - 3) + orz * 5.2];
    sign(ms[0], ms[1], out + Math.PI / 2, 3.6, 1.2, canvas(['GARAGE', 'Grove at Grand Bay · residents'], { w: 768, h: 240, bg: '#111418', border: '#ffd374', fg: '#ffd374', font: 'bold 96px system-ui, sans-serif', sub: 'bold 40px system-ui, sans-serif' }), 1.35, 'Garage street sign');
    // RAMP sign at the portal (on a stand beside it)
    // (out in front of the facade, beside the drive's edge line, clear of the neighbouring wall)
    const rp = [d.x + ofx * 3.4 + orx * 4.4, d.z + ofz * 3.4 + orz * 4.4];
    sign(rp[0], rp[1], d.heading, 1.4, .6, canvas(['RAMP ↓', '10 km/h'], { w: 384, h: 170, bg: '#111418', border: '#ffd374', fg: '#ffd374', font: 'bold 62px system-ui, sans-serif', sub: 'bold 38px system-ui, sans-serif' }), 1.2, 'Garage ramp sign');
    void e;
  }
  // the service bay in the showroom (the empty bays on its left wall)
  if (showroom?.root && GX != null) {
    const sb = new Geometry(), sg = new Geometry(), R = 16, x0 = GX - R, cz = GZ;
    sb.polygon([[x0 + .1, .013, cz - 4.2], [x0 + .1, .013, cz + 4.2], [x0 + 6, .013, cz + 4.2], [x0 + 6, .013, cz - 4.2]], '#5a5f63', N4);
    for (let k = 0; k < 14; k++) { const z = cz - 4.2 + k * .6; sb.polygon([[x0 + 6, .016, z], [x0 + 6, .016, z + .3], [x0 + 6.3, .016, z + .6], [x0 + 6.3, .016, z + .3]], k % 2 ? '#1a1a1a' : '#f2c230', N4); }
    // two-post lift: posts, arms, base plates
    for (const s of [-1, 1]) { const z = cz + s * 1.6;
      sb.box(x0 + 3, 0, z, .32, 2.9, .32, '#c43c2c', '#c43c2c', 0); sb.box(x0 + 3, 0, z, .7, .04, .7, '#3a3f44', '#3a3f44', 0);
      for (const a of [-1, 1]) sb.box(x0 + 3 + a * .7, .28, z - s * .55, .12, .08, 1.1, '#9aa0a5', '#9aa0a5', 0); }
    sb.box(x0 + 3, 2.86, cz, .25, .18, 3.5, '#c43c2c', '#c43c2c', 0);
    liftDetails(sb, x0 + 3, cz);   // v110.76
    // tool wall: red cabinets, a pegboard, a tyre rack
    for (let k = 0; k < 4; k++) sb.box(x0 + .35, 0, cz - 3.2 + k * .82, .6, 1, .78, '#b8352a', '#9a2b22', 0);
    sb.box(x0 + .06, 1.25, cz - 1.6, .04, 1.2, 3.4, '#6d6f63', '#6d6f63', 0);
    for (let k = 0; k < 4; k++) sb.beam([x0 + .5, .35 + (k % 2) * .62, cz + 2.4 + Math.floor(k / 2) * .7], [x0 + .78, .35 + (k % 2) * .62, cz + 2.4 + Math.floor(k / 2) * .7], .32, '#1d1f21', 14);
    sg.polygon([[x0 + .07, 2.6, cz - 1.5], [x0 + .07, 2.6, cz + 1.5], [x0 + .07, 3.25, cz + 1.5], [x0 + .07, 3.25, cz - 1.5]], '#ffffff', [[1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0]]);
    attach(app, 'Service bay', [[sb.mesh(device), material(.3)]], showroom.root);
    attach(app, 'Service bay sign', [[sg.mesh(device, [1, 1, 0, 1, 0, 0, 1, 0]), unlit(tex(canvas(['SERVICE BAY', 'repairs · tuning'], { w: 768, h: 170, bg: '#111418', border: '#ffd374', fg: '#ffd374', font: 'bold 78px system-ui, sans-serif', sub: 'bold 40px system-ui, sans-serif' }), 'Service sign'))]], showroom.root);
  }

  /* ---------------------------------------------------------------- hot spots */
  for (const hsp of chop?.hotspots || []) {
    const s0 = hsp.slots?.[0]; if (!s0) continue;
    const [fx, fz] = fwd(s0.heading); const p = [s0.x - fx * 3.4, s0.z - fz * 3.4];
    sign(p[0], p[1], s0.heading, 1.1, 1.1, canvas(['P'], { w: 256, h: 256, bg: '#1d4fa8', fg: '#ffffff', border: '#ffffff', font: 'bold 190px system-ui, sans-serif' }), 1.6, 'Hot spot P sign');
  }

  // ground text quads (textured, alpha)
  function groundText(t, x, z, h, w, d, lift = .05) {
    const [fx, fz] = fwd(h), [rx, rz] = right(h), P = (u, v) => { const px = x + rx * u + fx * v, pz = z + rz * u + fz * v; return [px, Y(px, pz) + lift, pz]; };
    const q = new Geometry(); q.polygon([P(-w / 2, -d / 2), P(w / 2, -d / 2), P(w / 2, d / 2), P(-w / 2, d / 2)], '#ffffff', N4);   // image bottom-left at the driver's near left: reads the right way up driving along h (two-sided material)
    attach(app, 'Activity ground text', [[q.mesh(device, [0, 1, 1, 1, 1, 0, 0, 0]), decalMat(t)]], root); }
  function signQuad(w, h) { const g = new Geometry(), a = w / 2, b = h / 2, quad = [[-a, -b, 0], [a, -b, 0], [a, b, 0], [-a, b, 0]]; g.polygon(quad, '#ffffff', null, null); g.polygon([...quad].reverse(), '#ffffff', null, null); return g.mesh(device, [0, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 1]); }

  const parts = [];
  if (paint.indices.length) parts.push([paint.mesh(device), material(.15)]);
  if (solidG.indices.length) parts.push([solidG.mesh(device), material(.3)]);
  if (posts.indices.length) parts.push([posts.mesh(device), material(.2)]);
  if (glow.indices.length) parts.push([glow.mesh(device), material(0, false)]);
  const main = parts.length ? attach(app, 'Activity paint and props', parts, root) : null;
  if (main) main.render.receiveShadows = true;
  return { root, signs, setVisible(v) { root.enabled = v; } };
}
