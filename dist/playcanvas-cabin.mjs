import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry, attach, material } from './playcanvas-world.mjs';
import { palette } from './playcanvas-atmosphere.mjs';

function texturedPanel(app, root, name, bounds, texture, flip = false) {
  const [left, bottom, width, height, z] = bounds;
  const shape = new Geometry();
  shape.polygon([[left, bottom, z], [left, bottom + height, z],
    [left + width, bottom + height, z], [left + width, bottom, z]], '#ffffff');
  const mesh = shape.mesh(app.graphicsDevice, flip ? [0, 0, 0, 1, 1, 1, 1, 0] : [1, 1, 1, 0, 0, 0, 0, 1]);
  const surface = new pc.ShaderMaterial({
    uniqueName: 'Bayshore cockpit displays',
    attributes: { aPosition: pc.SEMANTIC_POSITION, aUv: pc.SEMANTIC_TEXCOORD0 },
    vertexGLSL: [
      'attribute vec3 aPosition; attribute vec2 aUv;',
      'uniform mat4 matrix_model; uniform mat4 matrix_viewProjection;',
      'varying vec2 uv;',
      'void main() { uv=aUv; gl_Position=matrix_viewProjection*matrix_model*vec4(aPosition,1.0); }'
    ].join('\n'),
    fragmentGLSL: [
      'varying vec2 uv; uniform sampler2D screen;',
      'void main() { gl_FragColor=vec4(texture2D(screen,uv).rgb,1.0); }'
    ].join('\n')
  });
  surface.setParameter('screen', texture);
  return attach(app, name, [[mesh, surface]], root);
}

function dashboardTexture(device, name, paint, width = 512, height = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const tex = new pc.Texture(device, { name, format: pc.PIXELFORMAT_RGBA8 });
  tex.setSource(canvas);
  return tex;
}

function paintGauges(c, w, h) {
  c.fillStyle = '#101821';
  c.fillRect(0, 0, w, h);
  const labels = ['TEMP', 'OIL', 'RPM', 'BOOST', 'FUEL'];
  const centers = [61, 151, 256, 361, 451];
  for (let i = 0; i < centers.length; i++) {
    const x = centers[i], y = 137, r = i === 2 ? 64 : 43;
    c.lineWidth = 3;
    c.strokeStyle = '#819399';
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
    for (let j = 0; j <= 12; j++) {
      const angle = (.76 + j * .124) * Math.PI;
      c.strokeStyle = j > 9 && i === 2 ? '#ff6b65' : '#b5c3c2';
      c.beginPath();
      c.moveTo(x + Math.cos(angle) * (r - 7), y + Math.sin(angle) * (r - 7));
      c.lineTo(x + Math.cos(angle) * (r - (j % 3 ? 12 : 19)), y + Math.sin(angle) * (r - (j % 3 ? 12 : 19)));
      c.stroke();
    }
    c.fillStyle = '#c1cecf';
    c.textAlign = 'center';
    c.font = '16px system-ui';
    c.fillText(labels[i], x, y + 28);
    if (i !== 2) {
      c.strokeStyle = '#df7774';
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + 16, y - 18); c.stroke();
    }
  }
}

function paintNavigation(c, w, h) {
  c.fillStyle = '#122932';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#97aca9';
  c.font = '18px system-ui';
  c.fillText('MIAMI / FLORIDA', 24, 31);
  c.fillStyle = '#f7e6c7';
  c.font = 'bold 28px system-ui';
  c.fillText('South Bayshore Drive', 24, 76);
  c.strokeStyle = '#35545b';
  c.lineWidth = 3;
  for (let y = 105; y < h; y += 25) {
    c.beginPath(); c.moveTo(24, y + 15); c.lineTo(w - 20, y - 10); c.stroke();
  }
  c.strokeStyle = '#ed83aa';
  c.lineWidth = 6;
  c.beginPath(); c.moveTo(95, h); c.lineTo(184, 166); c.lineTo(277, 156); c.lineTo(332, 105); c.stroke();
  c.fillStyle = '#f4f9e9';
  c.beginPath(); c.arc(184, 166, 7, 0, Math.PI * 2); c.fill();
}

function mirrorView(app, root, layer, skyLayer, options) {
  const device = app.graphicsDevice;
  const texture = new pc.Texture(device, {
    name: options.name, width: options.width, height: options.height,
    format: pc.PIXELFORMAT_RGBA8, mipmaps: false,
    minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR,
    addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE
  });
  const target = new pc.RenderTarget({ colorBuffer: texture, depth: true });
  const camera = new pc.Entity(options.name);
  camera.addComponent('camera', {
    renderTarget: target, priority: -1, fov: options.fov, nearClip: .32, farClip: 360,
    layers: [skyLayer.id, pc.LAYERID_WORLD],
    clearColor: new pc.Color(...palette.clear)
  });
  root.addChild(camera);
  camera.setLocalPosition(...options.origin);
  camera.setLocalEulerAngles(0, options.yaw, 0);
  const display = texturedPanel(app, root, options.name + ' glass', options.panel, texture, true);
  display.render.layers = [layer.id];
  return camera;
}

export function buildCabin(app, parent, skyLayer) {
  const device = app.graphicsDevice;
  const layer = new pc.Layer({ name: 'Porsche interior' });
  app.scene.layers.insertOpaque(layer, app.scene.layers.layerList.length);
  const root = new pc.Entity('Porsche cabin');
  parent.addChild(root);
  const geometry = new Geometry();
  geometry.loft([.40, .61, .81, 1.13], [
    [.84, .76, .46, .71], [.84, .80, .49, .80], [.79, .75, .49, .82], [.70, .64, .53, .74]
  ], '#182027', '#29323a');
  geometry.box(0, .637, .405, 1.58, .014, .024, '#757777');
  geometry.ellipsoid(.34, .774, .64, .30, .158, .20, '#23292e', 20, 8);
  geometry.box(.34, .766, .419, .567, .162, .031, '#10181f');
  geometry.box(-.22, .673, .473, .405, .226, .044, '#151a20');
  for (const x of [-.65, -.22, .77]) {
    geometry.box(x, .622, .414, .12, .085, .034, '#10161b');
    for (let i = 0; i < 4; i++) geometry.box(x, .639 + i * .015, .392, .109, .006, .014, '#555f63');
  }
  for (let i = 0; i < 7; i++) {
    geometry.box(-.38 + i * .049, .574, .403, .031, .018, .022, i === 3 ? '#964f4c' : '#505b60');
  }
  for (const side of [-1, 1]) {
    geometry.loft([-.24, .92], [[.031, .028, 1.28, 1.34], [.047, .037, .74, .84]],
      '#1c252c', '#495157', (x, y, z) => [x + side * (.71 + z * .091), y, z]);
    geometry.box(side * .84, .53, .30, .10, .27, 1.6, '#242c33', '#394149');
  }
  geometry.box(0, 1.37, -.23, 1.44, .056, .43, '#20272e');
  geometry.box(-.05, 1.30, .49, .335, .094, .041, '#1b2229');
  for (const side of [-1, 1]) {
    geometry.box(side * .80, .938, .83, .228, .096, .047, '#222a31');
  }

  function interior(name, shape, parent = root) {
    const entity = attach(app, name, [[shape.mesh(device), material(.26)]], parent);
    entity.render.layers = [layer.id];
    return entity;
  }
  interior('Dashboard, trim and pillars', geometry);
  const gauges = dashboardTexture(device, 'Porsche instruments', paintGauges);
  const nav = dashboardTexture(device, 'Bayshore navigation', paintNavigation);
  texturedPanel(app, root, 'Instrument cluster', [.059, .771, .562, .155, .401], gauges).render.layers = [layer.id];
  texturedPanel(app, root, 'Navigation display', [-.41, .691, .38, .175, .446], nav).render.layers = [layer.id];

  const needleShape = new Geometry();
  needleShape.box(0, -.002, 0, .003, .044, .003, '#e45457');
  const needle = interior('Tachometer needle', needleShape);
  needle.setLocalPosition(.34, .842, .398);

  const rim = new Geometry();
  const point = (a, b) => [
    (.161 + .018 * Math.cos(b)) * Math.cos(a),
    (.161 + .018 * Math.cos(b)) * Math.sin(a),
    .018 * Math.sin(b)
  ];
  for (let i = 0; i < 40; i++) {
    const a = i * Math.PI / 20, next = (i + 1) * Math.PI / 20;
    for (let j = 0; j < 8; j++) {
      const b = j * Math.PI / 4, top = (j + 1) * Math.PI / 4;
      rim.polygon([point(a, b), point(next, b), point(next, top), point(a, top)],
        j === 5 ? '#333c42' : '#1d2228');
    }
  }
  for (const side of [-1, 1]) {
    rim.box(side * .092, -.034, -.003, .142, .041, .03, '#414951');
    for (let i = 0; i < 3; i++) rim.box(side * (.069 + .021 * i), -.023, -.022, .012, .013, .01, '#92999a');
  }
  rim.box(0, -.16, 0, .044, .115, .038, '#586064');
  rim.ellipsoid(0, -.027, 0, .065, .047, .036, '#323a40', 16, 5);
  rim.box(0, -.033, -.037, .012, .016, .004, '#a89767');
  const wheel = interior('Three-spoke steering wheel', rim);
  wheel.setLocalPosition(.34, .809, .164);

  mirrorView(app, root, layer, skyLayer, {
    name: 'Rear-view mirror', width: 320, height: 80, fov: 23,
    origin: [0, 1.25, -2.05], yaw: 0, panel: [-.208, 1.307, .316, .078, .464]
  });
  for (const side of [-1, 1]) {
    mirrorView(app, root, layer, skyLayer, {
      name: side > 0 ? 'Driver mirror' : 'Passenger mirror', width: 168, height: 65, fov: 31,
      origin: [side * .98, .96, .32], yaw: side * 14, panel: [side * .80 - .105, .946, .210, .08, .802]
    });
  }
  root.enabled = false;
  return {
    root, layer, eye: new pc.Vec3(.29, 1.123, -.34),
    triangles: (geometry.indices.length + needleShape.indices.length + rim.indices.length) / 3 + 10,
    update(state) {
      wheel.setLocalEulerAngles(0, 0, state.steering * 34);
      needle.setLocalEulerAngles(0, 0, 110 - state.speed * 3.55);
    }
  };
}
