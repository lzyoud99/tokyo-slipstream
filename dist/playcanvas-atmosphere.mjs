import * as pc from './vendor/playcanvas-2.24.1.min.mjs';

/* Lighting presets. Since v110.37 the v109 golden hour (sunset) is the default; ?time=day brings back the clear day.
 * sun: direction toward the sun (world space, +Y up). All colours linear-ish sRGB triples. */
export const PALETTES = {
  day: {
    sun: [.62, .70, .36], sunColor: [1, .96, .9], sunIntensity: 1.22,
    ambient: [.36, .40, .47], fog: [.72, .82, .92], fogStart: 190, fogEnd: 980, clear: [.62, .76, .92],
    skyZenith: [.20, .42, .78], skyHorizon: [.70, .82, .93], sunGlow: [1, .95, .82],
    cloudLit: [1, 1, 1], cloudShade: [.55, .62, .74], cloudCover: .58,
    waterDeep: [.06, .42, .56], waterShallow: [.20, .70, .74], waterSky: [.66, .84, .94], glitter: [1, .98, .92],
    asphaltNear: [.21, .23, .29], asphaltFar: [.36, .39, .46]
  },
  /* v110.37: the v109 look (its "perfection"): golden-hour Bayshore, low warm sun over the bay, lilac sky deepening
   * overhead, peach haze at the horizon, a lit violet road rather than near-black, soft purple shadows. */
  sunset: {
    sun: [.79, .12, -.62], sunColor: [1, .8, .66], sunIntensity: 1.36,
    ambient: [.45, .35, .47], fog: [.88, .6, .55], fogStart: 140, fogEnd: 640, clear: [.88, .6, .55],
    skyZenith: [.29, .21, .43], skyHorizon: [1, .66, .46], sunGlow: [1, .8, .52],
    cloudLit: [1, .75, .6], cloudShade: [.56, .37, .52], cloudCover: .5,
    waterDeep: [.28, .21, .38], waterShallow: [.52, .35, .48], waterSky: [.96, .63, .55], glitter: [1, .83, .56],
    asphaltNear: [.35, .27, .39], asphaltFar: [.56, .4, .48]
  }
};
export const timeOfDay = (() => {
  try { return new URLSearchParams(location.search).get('time') === 'day' ? 'day' : 'sunset'; } catch { return 'sunset'; }
})();
export const palette = PALETTES[timeOfDay];
const v3 = a => `vec3(${a.map(x => x.toFixed(4)).join(',')})`;
const sunDir = (() => { const [x, y, z] = palette.sun, l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; })();

/* Point a directional light so it shines from the palette's sun direction. */
export function aimSun(light) {
  const from = new pc.Vec3(0, -1, 0), to = new pc.Vec3(-sunDir[0], -sunDir[1], -sunDir[2]);
  const axis = new pc.Vec3().cross(from, to);
  const angle = Math.acos(Math.max(-1, Math.min(1, from.dot(to)))) * 180 / Math.PI;
  const q = new pc.Quat();
  if (axis.length() < 1e-6) q.setFromEulerAngles(0, 0, 0); else q.setFromAxisAngle(axis.normalize(), angle);
  light.setRotation(q);
  light.light.color = new pc.Color(...palette.sunColor);
  light.light.intensity = palette.sunIntensity;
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
  const P = palette;
  const sky = new Geometry();
  sky.box(0, -240, 0, 480, 480, 480, '#ffffff');
  /* Clouds: a layer of fbm cumulus on a plane above the bay. Density sampled again one step toward the
   * sun gives self-shadowing (lit tops and rims, grey bases); thicker cores are darker underneath. */
  const skySurface = surfaceShader('Bayshore sky ' + timeOfDay, [
    'varying vec3 world;',
    'uniform vec3 view_position;',
    'uniform float phase;',
    ...NOISE,
    // crisp, defined edges (narrow smoothstep) like the legacy cartoon clouds
    'float cloud(vec2 p) { float n=fbm(p)*.8+noise(p*3.1)*.2; return smoothstep(' + (1 - P.cloudCover).toFixed(3) + ', ' + (1.045 - P.cloudCover).toFixed(3) + ', n); }',
    'void main() {',
    '  vec3 d=normalize(world-view_position);',
    '  float h=max(d.y,0.0);',
    '  vec3 sun=normalize(' + v3(sunDir) + ');',
    '  vec3 sky=mix(' + v3(P.skyHorizon) + ',' + v3(P.skyZenith) + ',pow(smoothstep(0.0,.75,h),.62));',
    '  float toward=max(dot(d,sun),0.0);',
    '  sky+=' + v3(P.sunGlow) + '*(pow(toward,8.0)*.22+pow(toward,64.0)*.35);',
    '  sky=mix(sky,vec3(1.0,.98,.92),smoothstep(.99935,.99965,toward));',
    '  // project onto the cloud deck; flatter angles see the deck stretched toward the horizon',
    '  vec2 p=d.xz/(h+.065)*.85+vec2(phase*.004,phase*.0016);',
    '  float c=max(cloud(p),cloud(p*2.3+vec2(9.0,4.0))*.9);',   // big decks plus a second layer of small puffs
    '  float lit=cloud(p+sun.xz*.11);',
    '  float core=smoothstep(.35,1.0,fbm(p*1.7+3.0))*c;',
    '  float shade=clamp(.70+(c-lit)*2.6-core*.45,0.0,1.0);',
    '  vec3 cloudColor=mix(' + v3(P.cloudShade) + ',' + v3(P.cloudLit) + ',shade);',
    '  cloudColor+=' + v3(P.sunGlow) + '*pow(toward,6.0)*.25*(1.0-c);',
    '  float fade=smoothstep(.0,.09,h);',
    '  vec3 color=mix(sky,cloudColor,c*fade*.95);',
    '  // horizon haze matches the fog colour so distant scenery dissolves into it',
    '  color=mix(color,' + v3(P.fog) + ',(1.0-smoothstep(0.0,.12,h))*.85);',
    '  if(d.y<0.0) color=' + v3(P.fog) + ';',
    '  gl_FragColor=vec4(color,1.0);',
    '}'
  ].join('\n'));
  skySurface.setParameter('phase', 0);
  skySurface.cull = pc.CULLFACE_FRONT;
  skySurface.depthWrite = false;
  const skyEntity = attach(app, 'Sky', [[sky.mesh(app.graphicsDevice), skySurface]]);
  skyEntity.render.meshInstances[0].cull = false;
  // Keep the sky draw behind all geometry and within the camera's far plane.
  skyEntity.render.meshInstances[0].drawOrder = -1000;
  const skyLayer = new pc.Layer({ name: 'Bayshore sky', opaqueSortMode: pc.SORTMODE_MANUAL });
  app.scene.layers.insertOpaque(skyLayer, 0);
  skyEntity.render.layers = [skyLayer.id];
  app.scene.ambientLight = new pc.Color(...P.ambient);
  app.scene.fog.color = new pc.Color(...P.fog);
  app.scene.fog.start = P.fogStart;
  app.scene.fog.end = P.fogEnd;
  return { sky: skyEntity, layer: skyLayer, material: skySurface, palette: P, clearColor: new pc.Color(...P.clear) };
}

/* Biscayne Bay: layered ripples (three directional wave trains plus fine noise), sky reflection by
 * Fresnel, sun glitter, darker deep water and lighter shallows near the sea wall (world.x ~ coast). */
export function waterMaterial() {
  const P = palette;
  // Vertex colour red = shallowness (1 at the sea wall); see playcanvas-world.mjs water strips.
  const water = new pc.ShaderMaterial({
    uniqueName: 'Biscayne Bay water ' + timeOfDay,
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
      '  float near=1.0-smoothstep(25.0,320.0,dist);',
      '  vec3 n=normalize(vec3(-g.x*.22*near,1.0,-g.y*.22*near));',
      '  float fres=.04+.96*pow(1.0-max(dot(n,v),0.0),5.0);',
      '  float shore=clamp(shallow,0.0,1.0);',
      '  vec3 body=mix(' + v3(P.waterDeep) + ',' + v3(P.waterShallow) + ',shore*.8);',
      '  body*=.9+.2*noise(p*.035);',
      '  vec3 color=mix(body,' + v3(P.waterSky) + ',fres*.85);',
      '  vec3 sun=normalize(' + v3(sunDir) + ');',
      '  float spec=pow(max(dot(reflect(-v,n),sun),0.0),180.0);',
      '  color+=' + v3(P.glitter) + '*spec*2.4;',
      '  color+=vec3(.05)*smoothstep(.55,.9,noise(p*1.6+t*.6))*near;',
      '  color+=vec3(.12)*smoothstep(.93,1.0,shore)*(.5+.5*sin(p.x*3.0+p.y*.7+t*2.0));   // lapping foam at the wall',
      '  gl_FragColor=vec4(mix(color,' + v3(P.fog) + ',smoothstep(' + P.fogStart.toFixed(1) + ',' + P.fogEnd.toFixed(1) + ',dist)*.9),1.0);',
      '}'
    ].join('\n')
  });
  water.setParameter('phase', 0);
  return water;
}

/* Asphalt: a lit standard material (so it takes sun shadows) with a tiled, mipmapped aggregate texture
 * painted once on a canvas: fine stones, binder tone variation and faint tyre-polished patches. */
export function asphaltMaterial(device) {
  const P = palette, size = 512, c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), rgb = P.asphaltNear.map(v => Math.round(v * 255));
  g.fillStyle = `rgb(${rgb})`;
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
  const tex = new pc.Texture(device, { name: 'Asphalt', format: pc.PIXELFORMAT_RGBA8, mipmaps: true,
    minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, anisotropy: 8,
    addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT });
  tex.setSource(c);
  const m = new pc.StandardMaterial();
  m.diffuseMap = tex;
  m.gloss = .3;
  m.specular.set(.06, .06, .065);
  m.useSkybox = false;
  m.update();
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
