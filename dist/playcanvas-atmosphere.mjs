import * as pc from './vendor/playcanvas-2.24.1.min.mjs';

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

export function buildAtmosphere(app, attach, Geometry) {
  const sky = new Geometry();
  sky.box(0, -240, 0, 480, 480, 480, '#ffffff');
  const skySurface = surfaceShader('Bayshore sunset', [
    'varying vec3 world;',
    'uniform vec3 view_position;',
    'float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }',
    'float noise(vec2 p) {',
    '  vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);',
    '  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);',
    '}',
    'void main() {',
    '  vec3 d=normalize(world-view_position);',
    '  float h=max(d.y,0.0);',
    '  vec3 gradient=mix(vec3(.98,.62,.44),vec3(.43,.25,.44),smoothstep(0.0,.42,h));',
    '  gradient=mix(gradient,vec3(.14,.14,.29),smoothstep(.36,.87,h));',
    '  vec3 sun=normalize(vec3(.79,.085,-.62));',
    '  float toward=dot(d,sun);',
    '  gradient=mix(gradient,vec3(1.0,.76,.49),pow(max(toward,0.0),18.0)*.75);',
    '  gradient=mix(gradient,vec3(1.0,.91,.67),smoothstep(.9990,.9993,toward));',
    '  vec2 p=d.xz/(.24+h)*vec2(5.0,7.8);',
    '  float n=noise(p)*.74+noise(p*2.3+14.0)*.19+noise(p*4.8)*.07;',
    '  float clouds=smoothstep(.54,.60,n)*smoothstep(.028,.13,h)*(1.0-smoothstep(.56,.91,h));',
    '  vec3 cloudColor=mix(vec3(.93,.59,.46),vec3(.49,.31,.48),smoothstep(.45,.76,n));',
    '  gl_FragColor=vec4(mix(gradient,cloudColor,clouds*.88),1.0);',
    '}'
  ].join('\n'));
  skySurface.cull = pc.CULLFACE_FRONT;
  skySurface.depthWrite = false;
  const skyEntity = attach(app, 'Sunset sky', [[sky.mesh(app.graphicsDevice), skySurface]]);
  skyEntity.render.meshInstances[0].cull = false;
  // Keep the sky draw behind all geometry and within the camera's far plane.
  skyEntity.render.meshInstances[0].drawOrder = -1000;
  const skyLayer = new pc.Layer({ name: 'Bayshore sky', opaqueSortMode: pc.SORTMODE_MANUAL });
  app.scene.layers.insertOpaque(skyLayer, 0);
  skyEntity.render.layers = [skyLayer.id];
  return { sky: skyEntity, layer: skyLayer };
}

export function waterMaterial() {
  const water = surfaceShader('Biscayne Bay water', [
    'varying vec3 world;',
    'uniform vec3 view_position;',
    'uniform float phase;',
    'void main() {',
    '  vec2 p=world.xz;',
    '  vec3 d=normalize(world-view_position);',
    '  float distanceToEye=length(world-view_position);',
    '  float waveA=sin(p.x*.38+p.y*1.27+phase*.68);',
    '  float waveB=sin(p.x*1.72-p.y*.36-phase*.91);',
    '  float waveC=sin(p.x*.17-p.y*.71+phase*.41);',
    '  float ripple=(waveA*.4+waveB*.27+waveC*.33)*(1.0-smoothstep(35.0,235.0,distanceToEye));',
    '  float dusk=pow(1.0-abs(d.y),4.5);',
    '  vec3 base=mix(vec3(.20,.24,.34),vec3(.65,.37,.45),dusk);',
    '  float sun=pow(max(dot(d,normalize(vec3(.79,-.085,-.62))),0.0),14.0);',
    '  base=mix(base,vec3(.96,.64,.43),sun*(.18+ripple*.1));',
    '  base+=ripple*vec3(.09,.075,.076);',
    '  gl_FragColor=vec4(mix(base,vec3(.86,.55,.50),smoothstep(145.0,580.0,distanceToEye)),1.0);',
    '}'
  ].join('\n'));
  water.setParameter('phase', 0);
  return water;
}

export function asphaltMaterial() {
  return surfaceShader('Bayshore asphalt', [
    'varying vec3 world;',
    'uniform vec3 view_position;',
    'float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }',
    'void main() {',
    '  vec2 p=world.xz;',
    '  float dist=length(world-view_position);',
    '  vec2 g=p*38.0;',
    '  vec2 i=floor(g), f=fract(g); f=f*f*(3.0-2.0*f);',
    '  float grain=(mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y)-.5)*.055;',
    '  grain*=1.0-smoothstep(.26,1.25,max(length(dFdx(g)),length(dFdy(g))));',
    '  float wear=(sin(p.x*3.5)*sin(p.y*.067)*.008+sin(p.x*.13+p.y*.19)*.008);',
    '  vec3 color=mix(vec3(.14,.117,.185),vec3(.32,.218,.30),smoothstep(1.0,65.0,dist));',
    '  color+=vec3(grain+wear);',
    '  color=mix(color,vec3(.49,.32,.38),smoothstep(58.0,265.0,dist)*.43);',
    '  gl_FragColor=vec4(color,1.0);',
    '}'
  ].join('\n'));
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
      'void main() { gl_FragColor=vec4(.055,.033,.063,(1.0-smoothstep(.38,1.0,length(offset)))*.68); }'
    ].join('\n')
  });
}
