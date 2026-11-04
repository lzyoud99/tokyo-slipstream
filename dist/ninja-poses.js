'use strict';
(() => {
const MAX_PITCH=.62,STEPS=24,cache=new Map();let paintKey='';
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
// Every animation pose rotates the complete chassis about the same rear axle.
function posePoint([x,y,z],pitch){const c=Math.cos(pitch),s=Math.sin(pitch),r=.29;return [x,r+(y-r)*c+z*s,z*c-(y-r)*s];}
function bake(colors,index,brake,helmet=['#c4ef6a','#799c3e','#3e5c2a']){
 const angle=index/STEPS*MAX_PITCH,canvas=document.createElement('canvas');canvas.width=640;canvas.height=896;const ctx=canvas.getContext('2d');ctx.scale(2,2);const faces=[];
 // Chase view stays directly behind the bike at every pitch; no baked-in yaw.
 const eye=[0,3.2,-9.6],forward=unit(sub([0,.8,.6],eye)),right=unit(cross([0,1,0],forward)),up=cross(forward,right);
 const raw=p=>{const d=sub(p,eye),depth=dot(d,forward);return {x:dot(d,right)*1400/depth,y:-dot(d,up)*1400/depth,depth};},origin=raw([0,0,0]);
 const project=p=>{const q=raw(p);return {x:160+q.x-origin.x,y:410+q.y-origin.y,depth:q.depth};};
 const face=(points,color)=>{const pp=points.map(project);faces.push({points:pp,color,depth:pp.reduce((n,p)=>n+p.depth,0)/pp.length});};
 const localFace=(points,color)=>face(points.map(p=>posePoint(p,angle)),color);
 const box=(center,w,h,l,c,pitched=true)=>{
  const [x,y,z]=center,v=[];for(const dy of [-h/2,h/2])for(const dz of [-l/2,l/2])for(const dx of [-w/2,w/2]){const p=[x+dx,y+dy,z+dz];v.push(pitched?posePoint(p,angle):p);}
  for(const [ids,color] of [[[0,1,5,4],c[2]],[[2,6,7,3],c[1]],[[0,4,6,2],c[1]],[[1,3,7,5],c[2]],[[4,5,7,6],c[0]]])face(ids.map(i=>v[i]),color);
 };
 const tube=(a,b,r,color,pitched=true)=>{
  if(pitched){a=posePoint(a,angle);b=posePoint(b,angle);}const direction=unit(sub(b,a)),axis=unit(cross(direction,Math.abs(direction[1])>.9?[1,0,0]:[0,1,0])),other=cross(direction,axis),rings=[a,b].map(p=>Array.from({length:8},(_,i)=>p.map((v,k)=>v+r*(axis[k]*Math.cos(i*Math.PI/4)+other[k]*Math.sin(i*Math.PI/4)))));
  for(let i=0;i<8;i++)face([rings[0][i],rings[0][(i+1)%8],rings[1][(i+1)%8],rings[1][i]],color);face(rings[1],color);
 };
 const ellipsoid=(center,radii,c,pitched=true)=>{
  const rings=[];for(let j=0;j<=8;j++){const phi=j/8*Math.PI;const ring=[];for(let i=0;i<16;i++){const theta=i/16*Math.PI*2,p=[center[0]+radii[0]*Math.sin(phi)*Math.cos(theta),center[1]+radii[1]*Math.cos(phi),center[2]+radii[2]*Math.sin(phi)*Math.sin(theta)];ring.push(pitched?posePoint(p,angle):p);}rings.push(ring);}
  for(let j=0;j<8;j++)for(let i=0;i<16;i++)face([rings[j][i],rings[j][(i+1)%16],rings[j+1][(i+1)%16],rings[j+1][i]],c[j<3?0:i<8?1:2]);
 };
 const wheel=z=>{
  const n=20,r=.29,width=z===0?.18:.14;
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2;localFace([[-width/2,.29+Math.cos(a)*r,z+Math.sin(a)*r],[width/2,.29+Math.cos(a)*r,z+Math.sin(a)*r],[width/2,.29+Math.cos(b)*r,z+Math.sin(b)*r],[-width/2,.29+Math.cos(b)*r,z+Math.sin(b)*r]],i%3?'#101a20':'#26343a');}
  for(const side of [-1,1]){const x=side*(width/2+.002),ring=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2;ring.push([x,.29+Math.cos(a)*r*.76,z+Math.sin(a)*r*.76]);}localFace(ring,'#526b70');const inner=ring.map(p=>[p[0]+side*.001,.29+(p[1]-.29)*.81,z+(p[2]-z)*.81]);localFace(inner,'#15262c');for(let i=0;i<5;i++){const a=i/5*Math.PI*2;tube([x+side*.003,.29,z],[x+side*.003,.29+Math.cos(a)*r*.62,z+Math.sin(a)*r*.62],.012,'#a7bdba');}}
 };
 const dark=['#33454e','#1b2e37','#10212b'],suit=['#344751','#1a2c36','#10202a'];
 wheel(0);wheel(1.43);
 // Twin swingarms, trellis, exposed engine and the two front fork legs all share the pose.
 for(const side of [-1,1]){tube([side*.13,.29,0],[side*.16,.52,.59],.045,'#536a6c');tube([side*.16,.52,.59],[side*.19,.86,.83],.032,'#8cc951');tube([side*.19,.86,.83],[side*.20,.75,.18],.028,'#6ea64d');tube([side*.10,.29,1.43],[side*.10,1.02,1.08],.026,'#a6b8ac');tube([side*.10,.68,1.25],[side*.10,1.02,1.08],.038,'#536b72');}
 box([0,.52,.61],.37,.38,.43,dark);ellipsoid([0,.88,.62],[.235,.17,.31],colors);
 box([0,.78,.22],.35,.10,.44,['#39484e','#14242d','#0c1921']);
 // Angular H2 tail and connected full-length fairing panels.
 localFace([[-.21,.79,-.25],[.21,.79,-.25],[.26,.85,.25],[-.26,.85,.25]],colors[0]);
 for(const side of [-1,1]){
  localFace([[side*.21,.79,-.25],[side*.26,.85,.25],[side*.23,.66,.27],[side*.14,.69,-.23]],colors[1]);
  localFace([[side*.25,.94,.95],[side*.32,.91,1.15],[side*.26,.44,1.24],[side*.19,.48,.65]],colors[1]);
  localFace([[side*.25,.94,.95],[side*.17,1.02,1.16],[side*.32,.91,1.15]],colors[0]);
  tube([side*.265,.86,1.00],[side*.245,.55,.79],.014,'#a4dd6c');
 }
 localFace([[-.17,1.02,1.16],[.17,1.02,1.16],[.32,.91,1.15],[0,.85,1.39],[-.32,.91,1.15]],colors[0]);
 localFace([[-.18,1.00,1.11],[.18,1.00,1.11],[.15,1.17,.94],[-.15,1.17,.94]],'#4b6876');
 box([0,.77,-.256],.30,.052,.012,brake?['#ffb39b','#ff8b81','#ff706e']:['#ff8e83','#ef5e6c','#a73d4c']);
 box([0,.67,-.22],.16,.10,.02,['#d4dbc3','#b3c3af','#657c73']);
 tube([.24,.44,.13],[.29,.46,.52],.073,'#697e83');tube([.24,.44,.12],[.25,.44,.14],.057,'#0b1922');
 // The rider shifts weight back; hands and feet remain connected to the controls.
 const pelvis=posePoint([0,.91,.25],angle),shoulder=[pelvis[0],pelvis[1]+.43,pelvis[2]+.15-angle*.25],head=[shoulder[0],shoulder[1]+.25,shoulder[2]-.025];
 ellipsoid(pelvis,[.21,.15,.18],suit,false);ellipsoid([0,(pelvis[1]+shoulder[1])/2,(pelvis[2]+shoulder[2])/2],[.24,.30,.17],suit,false);
 ellipsoid(head,[.19,.22,.205],helmet,false);
 const visor=head.map((v,i)=>v+(i===1?.005:i===2?.17:0));box(visor,.31,.09,.055,['#b0c5c5','#4d737f','#223d4d'],false);
 for(const side of [-1,1]){
  const hand=posePoint([side*.30,1.04,1.03],angle),arm=[side*.20,shoulder[1]-.04,shoulder[2]],elbow=[side*.31,(arm[1]+hand[1])/2-.10,(arm[2]+hand[2])/2-.04],hip=[side*.13,pelvis[1],pelvis[2]],knee=posePoint([side*.30,.62,.66],angle),foot=posePoint([side*.23,.39,.47],angle);
  tube(arm,elbow,.072,'#172c36',false);tube(elbow,hand,.060,'#203944',false);ellipsoid(hand,[.065,.055,.075],dark,false);
  tube(hip,knee,.085,'#1b303b',false);tube(knee,foot,.069,'#132630',false);box(foot,.11,.10,.23,dark,false);
  tube([0,1.03,1.05],[side*.32,1.04,1.03],.024,'#899c9e');
 }
 faces.sort((a,b)=>b.depth-a.depth);for(const f of faces){ctx.beginPath();f.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=f.color;ctx.fill();}
 return canvas;
}
window.NinjaPoses={posePoint,frameCount:STEPS+1,draw(ctx,colors,pitch,brake,helmet=null){const key=colors.join('|')+'|'+(helmet||[]).join('|');if(paintKey!==key){cache.clear();paintKey=key;}const index=Math.round(Math.max(0,Math.min(MAX_PITCH,pitch))/MAX_PITCH*STEPS),id=index+':'+!!brake;let image=cache.get(id);if(!image){image=bake(colors,index,brake,helmet||['#c4ef6a','#799c3e','#3e5c2a']);cache.set(id,image);}ctx.drawImage(image,-160,-410,320,448);}};
})();
