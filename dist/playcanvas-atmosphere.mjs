import * as pc from './vendor/playcanvas-2.24.1.min.mjs';

/* Weather and time of day (v110.38: v109's selector, live). The v109 list, the same storage key as the legacy game
 * (tokyo-slipstream-weather), so both remember one choice: Sunset (default), Clear night, Clear day, Rain, Storm,
 * Dense fog, Snow. Each is a lighting palette (sun, sky, clouds, fog, bay, road) plus v109's grip / wet / fog / snow
 * figures. The sky and water shaders read the palette from uniforms and the lights, fog, road tint and cameras are
 * registered here, so setWeather() changes everything in place without a reload. ?time=day still opens on Clear day.
 * sun: direction toward the sun (world space, +Y up). Colours are sRGB triples. */
export const PALETTES = {
  day: {
    sun: [.62, .70, .36], sunColor: [1, .96, .9], sunIntensity: 1.22, sunDisc: 1, sunSize: .99935, horizonGlow: .2,
    ambient: [.36, .40, .47], fog: [.72, .82, .92], fogStart: 190, fogEnd: 980, clear: [.62, .76, .92],
    skyZenith: [.20, .42, .78], skyHorizon: [.70, .82, .93], sunGlow: [1, .95, .82],
    cloudLit: [1, 1, 1], cloudShade: [.55, .62, .74], cloudCover: .58,
    waterDeep: [.06, .42, .56], waterShallow: [.20, .70, .74], waterSky: [.66, .84, .94], glitter: [1, .98, .92],
    asphaltNear: [.21, .23, .29], asphaltFar: [.36, .39, .46]
  },
  // the v109 look: golden-hour Bayshore, low warm sun over the bay, lilac sky, peach haze, a lit violet road
  sunset: {
    sun: [-.5, .062, .86], sunColor: [1, .78, .62], sunIntensity: 1.3, sunDisc: 1, sunSize: .99875, horizonGlow: 1, light: [-.5, .4, .86],
    ambient: [.45, .35, .47], fog: [.88, .6, .55], fogStart: 140, fogEnd: 640, clear: [.88, .6, .55],
    skyZenith: [.29, .21, .43], skyHorizon: [1, .66, .46], sunGlow: [1, .8, .52],
    cloudLit: [1, .75, .6], cloudShade: [.56, .37, .52], cloudCover: .5,
    waterDeep: [.28, .21, .38], waterShallow: [.52, .35, .48], waterSky: [.96, .63, .55], glitter: [1, .83, .56],
    asphaltNear: [.35, .27, .39], asphaltFar: [.56, .4, .48]
  },
  // moonlit: navy sky with stars, a cool dim moon, dark bay with a silver path
  night: {
    sun: [-.45, .3, .75], sunColor: [.62, .7, .95], sunIntensity: .42, stars: 1, sunDisc: .9, sunSize: .99955, horizonGlow: .15,
    ambient: [.2, .21, .33], fog: [.09, .1, .19], fogStart: 90, fogEnd: 560, clear: [.09, .1, .19],
    skyZenith: [.02, .03, .1], skyHorizon: [.14, .15, .3], sunGlow: [.55, .6, .85],
    cloudLit: [.3, .32, .46], cloudShade: [.08, .09, .16], cloudCover: .42,
    waterDeep: [.02, .04, .1], waterShallow: [.05, .08, .16], waterSky: [.16, .18, .32], glitter: [.8, .86, 1],
    asphaltNear: [.17, .17, .23], asphaltFar: [.22, .22, .3]
  },
  // overcast and wet: flat grey light, low cloud, darker road
  rain: {
    sun: [.3, .8, .25], sunColor: [.78, .82, .9], sunIntensity: .55,
    ambient: [.44, .47, .54], fog: [.5, .54, .6], fogStart: 50, fogEnd: 380, clear: [.5, .54, .6],
    skyZenith: [.34, .38, .45], skyHorizon: [.58, .61, .66], sunGlow: [.7, .72, .76],
    cloudLit: [.66, .68, .72], cloudShade: [.36, .39, .45], cloudCover: .9,
    waterDeep: [.16, .22, .28], waterShallow: [.28, .34, .38], waterSky: [.55, .6, .66], glitter: [.6, .62, .66],
    asphaltNear: [.17, .18, .21], asphaltFar: [.38, .41, .46]
  },
  storm: {
    sun: [.3, .8, .25], sunColor: [.62, .67, .78], sunIntensity: .36,
    ambient: [.28, .3, .38], fog: [.26, .29, .35], fogStart: 30, fogEnd: 250, clear: [.26, .29, .35],
    skyZenith: [.14, .16, .22], skyHorizon: [.32, .35, .41], sunGlow: [.45, .48, .55],
    cloudLit: [.42, .44, .5], cloudShade: [.14, .16, .21], cloudCover: 1,
    waterDeep: [.08, .11, .15], waterShallow: [.15, .19, .23], waterSky: [.3, .33, .39], glitter: [.4, .42, .46],
    asphaltNear: [.12, .13, .16], asphaltFar: [.26, .28, .33]
  },
  fog: {
    sun: [.5, .6, .3], sunColor: [.92, .92, .94], sunIntensity: .62,
    ambient: [.56, .58, .61], fog: [.75, .77, .79], fogStart: 6, fogEnd: 125, clear: [.75, .77, .79],
    skyZenith: [.64, .67, .71], skyHorizon: [.75, .77, .79], sunGlow: [.85, .86, .88],
    cloudLit: [.86, .87, .89], cloudShade: [.64, .66, .7], cloudCover: .95,
    waterDeep: [.36, .42, .46], waterShallow: [.48, .52, .55], waterSky: [.75, .77, .79], glitter: [.8, .8, .8],
    asphaltNear: [.25, .26, .29], asphaltFar: [.45, .47, .5]
  },
  snow: {
    sun: [.45, .55, .35], sunColor: [.93, .95, 1], sunIntensity: .8,
    ambient: [.6, .63, .7], fog: [.82, .85, .9], fogStart: 25, fogEnd: 300, clear: [.82, .85, .9],
    skyZenith: [.55, .6, .7], skyHorizon: [.85, .87, .92], sunGlow: [.95, .96, 1],
    cloudLit: [.95, .96, .98], cloudShade: [.66, .69, .76], cloudCover: .95,
    waterDeep: [.2, .27, .34], waterShallow: [.32, .38, .44], waterSky: [.78, .82, .88], glitter: [.9, .92, .96],
    asphaltNear: [.44, .45, .49], asphaltFar: [.7, .72, .77]
  }
};
// v109's WEATHERS (game.js): label, icon, temperature, grip, wet, fog, snow
export const WEATHERS = {
  sunset: { label: 'Sunset', icon: '☀', temperature: '28°C', grip: 1, wet: 0, fog: 0, snow: 0 },
  night: { label: 'Clear night', icon: '☾', temperature: '23°C', grip: 1, wet: 0, fog: 0, snow: 0 },
  day: { label: 'Clear day', icon: '☀', temperature: '26°C', grip: 1, wet: 0, fog: 0, snow: 0 },
  rain: { label: 'Rain', icon: '☂', temperature: '18°C', grip: .78, wet: .65, fog: .10, snow: 0 },
  storm: { label: 'Storm', icon: 'ϟ', temperature: '16°C', grip: .64, wet: 1, fog: .26, snow: 0 },
  fog: { label: 'Dense fog', icon: '≋', temperature: '12°C', grip: .88, wet: .12, fog: .83, snow: 0 },
  snow: { label: 'Snow', icon: '❄', temperature: '−2°C', grip: .50, wet: .18, fog: .34, snow: 1 }
};
const KEY = 'tokyo-slipstream-weather';
export let weather = (() => {
  try { const q = new URLSearchParams(location.search).get('time'); if (q && WEATHERS[q]) return q; const w = localStorage.getItem(KEY); if (WEATHERS[w]) return w; } catch {}
  return 'sunset';
})();
export const timeOfDay = weather;                       // (older imports)
export const palette = { ...PALETTES[weather] };       // mutated in place by setWeather
const unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
let sunDir = unit(palette.sun), lightDir = unit(palette.light || palette.sun);   // light: the shading direction (a disc on the horizon would cast endless shadows)

const reg = { app: null, sky: [], water: [], asphalt: [], lights: [], cameras: [], listeners: [] };
const toLin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, toSrgb = c => c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055;
const ASPHALT_BASE = 200 / 255;                        // the aggregate texture is painted light grey and tinted per weather
const asphaltTint = rgb => rgb.map(c => toSrgb(Math.min(1.6, toLin(c) / toLin(ASPHALT_BASE))));
function skyUniforms(m) {
  const P = palette;
  for (const [k, v] of [['uSkyZenith', P.skyZenith], ['uSkyHorizon', P.skyHorizon], ['uSunGlow', P.sunGlow], ['uCloudLit', P.cloudLit], ['uCloudShade', P.cloudShade], ['uFog', P.fog], ['uSun', sunDir]]) m.setParameter(k, v);
  m.setParameter('uCover', P.cloudCover); m.setParameter('uStars', P.stars || 0);
  m.setParameter('uSunDisc', P.sunDisc || 0); m.setParameter('uSunSize', P.sunSize || .99935); m.setParameter('uHorizonGlow', P.horizonGlow || 0);
}
function waterUniforms(m) {
  const P = palette;
  for (const [k, v] of [['uWaterDeep', P.waterDeep], ['uWaterShallow', P.waterShallow], ['uWaterSky', P.waterSky], ['uGlitter', P.glitter], ['uFog', P.fog], ['uSun', sunDir]]) m.setParameter(k, v);
  m.setParameter('uFogRange', [P.fogStart, P.fogEnd]);
}
function lightUniforms(light) {
  const from = new pc.Vec3(0, -1, 0), to = new pc.Vec3(-lightDir[0], -lightDir[1], -lightDir[2]);
  const axis = new pc.Vec3().cross(from, to);
  const angle = Math.acos(Math.max(-1, Math.min(1, from.dot(to)))) * 180 / Math.PI;
  const q = new pc.Quat();
  if (axis.length() < 1e-6) q.setFromEulerAngles(0, 0, 0); else q.setFromAxisAngle(axis.normalize(), angle);
  light.setRotation(q);
  light.light.color = new pc.Color(...palette.sunColor);
  light.light.intensity = palette.sunIntensity;
}
function sceneUniforms(app) {
  app.scene.ambientLight = new pc.Color(...palette.ambient);
  app.scene.fog.color = new pc.Color(...palette.fog);
  app.scene.fog.start = palette.fogStart;
  app.scene.fog.end = palette.fogEnd;
}

/* Switch weather / time of day live (and remember it, shared with the legacy game). */
export function setWeather(key) {
  if (!WEATHERS[key]) return;
  weather = key;
  try { localStorage.setItem(KEY, key); } catch {}
  for (const k of Object.keys(palette)) delete palette[k];
  Object.assign(palette, PALETTES[key]); sunDir = unit(palette.sun); lightDir = unit(palette.light || palette.sun);
  reg.sky.forEach(skyUniforms); reg.water.forEach(waterUniforms); reg.lights.forEach(lightUniforms);
  if (reg.app) sceneUniforms(reg.app);
  for (const m of reg.asphalt) { m.diffuse = new pc.Color(...asphaltTint(palette.asphaltNear)); m.update(); }
  for (const c of reg.cameras) c.clearColor = new pc.Color(...palette.clear);
  for (const f of reg.listeners) f(key, WEATHERS[key], palette);
}
export const onWeather = f => { reg.listeners.push(f); f(weather, WEATHERS[weather], palette); };
export const trackCamera = cameraComponent => { reg.cameras.push(cameraComponent); cameraComponent.clearColor = new pc.Color(...palette.clear); };

/* Point a directional light so it shines from the palette's sun direction (and follow later weather changes). */
export function aimSun(light) {
  reg.lights.push(light); lightUniforms(light);
  // Cascaded sun shadows: cars, trees and buildings onto the road within ~110 m of the camera.
  Object.assign(light.light, { castShadows: true, shadowDistance: 110, numCascades: 3, cascadeDistribution: .55,
    shadowResolution: 2048, shadowBias: .25, normalOffsetBias: .06, shadowType: pc.SHADOW_PCF3_32F });
}

// World-space surface effects keep their position when the camera turns.
function surfaceShader(name, fragmentGLSL) {
  return new pc.ShaderMaterial({
    uniqueName: name,
    attributes: { aPosition: pc.SEMANTIC_POSITION },
    vertexGLSL: [
      'attribute vec3 aPosition;',
      'uniform mat4 matrix_model;',
      'uniform mat4 matrix_viewProjection;',
      'varying vec3 world;',
      'void main() {',
      '  vec4 p = matrix_model * vec4(aPosition, 1.0);',
      '  world = p.xyz;',
      '  gl_Position = matrix_viewProjection * p;',
      '}'
    ].join('\n'),
    fragmentGLSL
  });
}

const NOISE = [
  'float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }',
  'float noise(vec2 p) {',
  '  vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);',
  '  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);',
  '}',
  'float fbm(vec2 p) { float s=0.0, a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+vec2(17.3,9.1); a*=.5; } return s; }'
];

export function buildAtmosphere(app, attach, Geometry) {
  reg.app = app;
  const sky = new Geometry();
  sky.box(0, -240, 0, 480, 480, 480, '#ffffff');
  /* Clouds: a layer of fbm cumulus on a plane above the bay. Density sampled again one step toward the
   * sun gives self-shadowing (lit tops and rims, grey bases); thicker cores are darker underneath. Night adds stars. */
  const skySurface = surfaceShader('Bayshore sky (weather uniforms)', [
    'varying vec3 world;',
    'uniform vec3 view_position;',
    'uniform float phase;',
    'uniform vec3 uSkyZenith, uSkyHorizon, uSunGlow, uCloudLit, uCloudShade, uFog, uSun;',
    'uniform float uCover, uStars, uSunDisc, uSunSize, uHorizonGlow;',
    ...NOISE,
    // crisp, defined edges (narrow smoothstep) like the legacy cartoon clouds
    'float cloud(vec2 p) { float n=fbm(p)*.8+noise(p*3.1)*.2; return smoothstep(1.0-uCover, 1.045-uCover, n); }',
    'void main() {',
    '  vec3 d=normalize(world-view_position);',
    '  float h=max(d.y,0.0);',
    '  vec3 sun=normalize(uSun);',
    '  vec3 sky=mix(uSkyHorizon,uSkyZenith,pow(smoothstep(0.0,.75,h),.62));',
    '  float toward=max(dot(d,sun),0.0);',
    '  sky+=uSunGlow*(pow(toward,8.0)*.22+pow(toward,64.0)*.35);',

    '  if(uStars>0.0){ vec2 sp=d.xz/(h+.08)*90.0; float st=step(.9965,hash(floor(sp)))*(.35+.65*hash(floor(sp)+7.0)); sky+=vec3(st)*uStars*smoothstep(.06,.35,h)*.8; }',
    '  // project onto the cloud deck; flatter angles see the deck stretched toward the horizon',
    '  vec2 p=d.xz/(h+.065)*.85+vec2(phase*.004,phase*.0016);',
    '  float high=smoothstep(.52,.86,fbm(vec2(p.x*.55+p.y*.2,p.y*2.6-p.x*.5)+11.0))*smoothstep(.1,.4,h);',   // v110.69: thin streaks above the main clouds
    '  sky=mix(sky,uCloudLit,high*.28);',
    '  float c=max(cloud(p),cloud(p*2.3+vec2(9.0,4.0))*.9);',   // big decks plus a second layer of small puffs
    '  float lit=cloud(p+sun.xz*.11);',
    '  float core=smoothstep(.35,1.0,fbm(p*1.7+3.0))*c;',
    '  float shade=clamp(.70+(c-lit)*2.6-core*.45,0.0,1.0);',
    '  vec3 cloudColor=mix(uCloudShade,uCloudLit,shade);',
    '  cloudColor+=uSunGlow*pow(toward,6.0)*.25*(1.0-c);',
    '  float fade=smoothstep(.0,.09,h);',
    '  vec3 color=mix(sky,cloudColor,c*fade*.95);',
    '  // horizon haze matches the fog colour so distant scenery dissolves into it',
    '  color=mix(color,uFog,(1.0-smoothstep(0.0,.12,h))*.85);',
    '  // the sun over the horizon (v109): a warm band along the skyline towards it, a wide glow, then the disc itself',
    '  vec2 hz=normalize(d.xz+1e-5), sz=normalize(sun.xz+1e-5); float az=max(dot(hz,sz),0.0);',
    '  float band=exp(-max(d.y,0.0)*14.0)*(pow(az,2.0)*.75+pow(az,24.0)*.9)*uHorizonGlow;',
    '  color=mix(color,uSunGlow*vec3(1.0,.86,.7),clamp(band*.55,0.0,.8));',
    '  color+=uSunGlow*pow(toward,90.0)*.55*uSunDisc;',
    '  float disc=smoothstep(uSunSize-.00018,uSunSize+.00006,toward)*smoothstep(-.004,.003,d.y)*uSunDisc;',
    '  vec3 sunCol=mix(vec3(1.0,.97,.86),vec3(1.0,.9,.62),uHorizonGlow);',
    '  color=mix(color,sunCol*(1.0+.15*smoothstep(uSunSize,1.0,toward)),disc);',
    '  if(d.y<-.004) color=uFog;',
    '  gl_FragColor=vec4(color,1.0);',
    '}'
  ].join('\n'));
  skySurface.setParameter('phase', 0);
  skyUniforms(skySurface); reg.sky.push(skySurface);
  skySurface.cull = pc.CULLFACE_FRONT;
  skySurface.depthWrite = false;
  const skyEntity = attach(app, 'Sky', [[sky.mesh(app.graphicsDevice), skySurface]]);
  skyEntity.render.meshInstances[0].cull = false;
  // Keep the sky draw behind all geometry and within the camera's far plane.
  skyEntity.render.meshInstances[0].drawOrder = -1000;
  const skyLayer = new pc.Layer({ name: 'Bayshore sky', opaqueSortMode: pc.SORTMODE_MANUAL });
  app.scene.layers.insertOpaque(skyLayer, 0);
  skyEntity.render.layers = [skyLayer.id];
  sceneUniforms(app);
  return { sky: skyEntity, layer: skyLayer, material: skySurface, palette, clearColor: new pc.Color(...palette.clear) };
}

/* Biscayne Bay: layered ripples (three directional wave trains plus fine noise), sky reflection by
 * Fresnel, sun glitter, darker deep water and lighter shallows near the sea wall (world.x ~ coast). */
export function waterMaterial() {
  // Vertex colour red = shallowness (1 at the sea wall); see playcanvas-world.mjs water strips.
  const water = new pc.ShaderMaterial({
    uniqueName: 'Biscayne Bay water (weather uniforms)',
    attributes: { aPosition: pc.SEMANTIC_POSITION, aColor: pc.SEMANTIC_COLOR },
    vertexGLSL: [
      'attribute vec3 aPosition; attribute vec4 aColor;',
      'uniform mat4 matrix_model; uniform mat4 matrix_viewProjection;',
      'varying vec3 world; varying float shallow;',
      'void main() { vec4 p=matrix_model*vec4(aPosition,1.0); world=p.xyz; shallow=aColor.r; gl_Position=matrix_viewProjection*p; }'
    ].join('\n'),
    fragmentGLSL: [
      'varying vec3 world; varying float shallow;',
      'uniform vec3 view_position;',
      'uniform float phase;',
      'uniform vec3 uWaterDeep, uWaterShallow, uWaterSky, uGlitter, uFog, uSun;',
      'uniform vec2 uFogRange;',
      ...NOISE,
      'void main() {',
      '  vec2 p=world.xz;',
      '  vec3 toEye=view_position-world; float dist=length(toEye); vec3 v=toEye/dist;',
      '  float t=phase;',
      '  vec2 g=vec2(.0);',
      '  g+=vec2(.38,1.27)*cos(p.x*.38+p.y*1.27+t*.9)*.35;',
      '  g+=vec2(1.72,-.36)*cos(p.x*1.72-p.y*.36-t*1.3)*.16;',
      '  g+=vec2(-.71,.17)*cos(-p.x*.71+p.y*.17+t*.55)*.45;',
      '  g+=(vec2(noise(p*.9+t*.3),noise(p*.9+7.0-t*.3))-.5)*.9;',
      '  g+=vec2(2.9,2.1)*cos(p.x*2.9+p.y*2.1+t*1.9)*.07*(1.0-smoothstep(8.0,70.0,dist));',   // v110.69: fine ripples close by
      '  float near=1.0-smoothstep(25.0,320.0,dist);',
      '  vec3 n=normalize(vec3(-g.x*.22*near,1.0,-g.y*.22*near));',
      '  float fres=.04+.96*pow(1.0-max(dot(n,v),0.0),5.0);',
      '  float shore=clamp(shallow,0.0,1.0);',
      '  vec3 body=mix(uWaterDeep,uWaterShallow,shore*.8);',
      '  body*=.9+.2*noise(p*.035);',
      '  vec3 color=mix(body,uWaterSky,fres*.85);',
      '  vec3 sun=normalize(uSun);',
      '  float spec=pow(max(dot(reflect(-v,n),sun),0.0),180.0);',
      '  color+=uGlitter*spec*2.4;',
      '  color+=vec3(.05)*smoothstep(.55,.9,noise(p*1.6+t*.6))*near;',
      '  color*=1.0-.07*smoothstep(.45,.8,noise(vec2(p.x*.012+p.y*.004,p.y*.05)+t*.01));',   // v110.69: darker bands where the wind ruffles the bay
      '  color+=vec3(.12)*smoothstep(.93,1.0,shore)*(.5+.5*sin(p.x*3.0+p.y*.7+t*2.0));   // lapping foam at the wall',
      '  gl_FragColor=vec4(mix(color,uFog,smoothstep(uFogRange.x,uFogRange.y,dist)*.9),1.0);',
      '}'
    ].join('\n')
  });
  water.setParameter('phase', 0);
  waterUniforms(water); reg.water.push(water);
  return water;
}

/* Asphalt: a lit standard material (so it takes sun shadows) with a tiled, mipmapped aggregate texture
 * painted once on a canvas (fine stones, binder tone variation, faint tyre-polished patches) in light grey,
 * tinted to each weather's road colour through the diffuse colour. */
let asphaltTexture = null;
export function asphaltMaterial(device) {
  if (!asphaltTexture) {
    const size = 512, c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d'), base = Math.round(ASPHALT_BASE * 255);
    g.fillStyle = `rgb(${base},${base},${base})`;
    g.fillRect(0, 0, size, size);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 26; i++) {           // broad binder variation (tileable: wrap the blobs)
      const x = rnd() * size, y = rnd() * size, r = 40 + rnd() * 110, k = (rnd() - .5) * 18;
      for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
        const grd = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        grd.addColorStop(0, `rgba(${k > 0 ? '255,255,255' : '0,0,0'},${Math.abs(k) / 255})`);
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grd; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
    }
    for (let i = 0; i < 26000; i++) {        // aggregate stones
      const v = rnd(), l = v < .5 ? 0 : 255, a = .05 + rnd() * .16, s2 = rnd() < .9 ? 1 : 2;
      g.fillStyle = `rgba(${l},${l},${l},${a})`;
      g.fillRect(Math.floor(rnd() * size), Math.floor(rnd() * size), s2, s2);
    }
    asphaltTexture = new pc.Texture(device, { name: 'Asphalt', format: pc.PIXELFORMAT_RGBA8, mipmaps: true,
      minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, anisotropy: 8,
      addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT });
    asphaltTexture.setSource(c);
  }
  const m = new pc.StandardMaterial();
  m.diffuseMap = asphaltTexture;
  m.diffuse = new pc.Color(...asphaltTint(palette.asphaltNear));
  m.gloss = .3;
  m.specular.set(.06, .06, .065);
  m.useSkybox = false;
  m.update();
  reg.asphalt.push(m);
  return m;
}

export function contactMaterial() {
  return new pc.ShaderMaterial({
    uniqueName: 'Bayshore soft contact',
    attributes: { aPosition: pc.SEMANTIC_POSITION },
    vertexGLSL: [
      'attribute vec3 aPosition;',
      'uniform mat4 matrix_model; uniform mat4 matrix_viewProjection;',
      'varying vec2 offset;',
      'void main() { offset=aPosition.xz; gl_Position=matrix_viewProjection*matrix_model*vec4(aPosition,1.0); }'
    ].join('\n'),
    fragmentGLSL: [
      'varying vec2 offset;',
      'void main() { gl_FragColor=vec4(.04,.045,.05,(1.0-smoothstep(.38,1.0,length(offset)))*.62); }'
    ].join('\n')
  });
}
