'use strict';
// Supercar art: hand-drawn rear (chase) and top (bird's-eye) views for the expanded garage,
// in the same style as the original 911 / GT500 / C8 / AMG / Revuelto artwork.
// Cars are drawn at 1 unit = width/240 with the rear axle line at y = 0; bikes at width/100.
(() => {
let c=null;
const poly=(pts,fill,stroke,lw=1)=>{c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke();}};
const rr=(x,y,w,h,r,fill,stroke)=>{c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}};
const ln=(x1,y1,x2,y2,col,w=1)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();};
const ell=(x,y,rx,ry,fill,stroke,lw=1)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke();}};
const vgrad=(y0,y1,stops)=>{const g=c.createLinearGradient(0,y0,0,y1);stops.forEach(([o,col])=>g.addColorStop(o,col));return g;};
const hgrad=(x0,x1,stops)=>{const g=c.createLinearGradient(x0,0,x1,0);stops.forEach(([o,col])=>g.addColorStop(o,col));return g;};
const glow=(col,blur,fn)=>{c.shadowColor=col;c.shadowBlur=blur;fn();c.shadowBlur=0;};
const curve=(pts,fill,stroke)=>{c.beginPath();c.moveTo(...pts[0]);let i=1;for(;i+2<pts.length;i+=3)c.bezierCurveTo(...pts[i],...pts[i+1],...pts[i+2]);for(;i<pts.length;i++)c.lineTo(...pts[i]);c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}};
const CARBON='#11161b',CARBON2='#1b232a',GLASS=['#1a2f3b','#0a1722','#2d4449'];
function bodyGrad(p,y0,y1){return vgrad(y0,y1,[[0,p[0]],[.28,p[1]],[.55,p[0]],[.78,p[1]],[1,p[2]]]);}
function glassGrad(y0,y1){return vgrad(y0,y1,[[0,GLASS[0]],[.8,GLASS[1]],[1,GLASS[2]]]);}
function ground(o,rx=140){ell(0,3,rx,17,'#0007');const red=vgrad(0,75,[[0,o.brake?'#fa524d48':'#ef494b22'],[1,'#dc3c4500']]);poly([[-100,0],[100,0],[135,75],[-135,75]],red);}
function tires(x,w,h,r=9){rr(-x-w/2,-h+7,w,h,r,'#070d12');rr(x-w/2,-h+7,w,h,r,'#070d12');ln(-x-w/2+3,-h+16,-x-w/2+3,-4,'#2a343b',1.4);ln(x+w/2-3,-h+16,x+w/2-3,-4,'#2a343b',1.4);}
function lamp(fn,o,col='#f04f55'){glow('#ff3a3e',o.brake?22:9,()=>fn(o.brake?'#ff9a86':col));}
function tip(x,y,rx,ry,metal='#8a9699'){ell(x,y,rx,ry,metal);ell(x,y,rx*.72,ry*.68,'#04090c');}
function flame(x,y,o,col='#94dafa'){if(!o.boost)return;glow(col,18,()=>poly([[x-8,y],[x+8,y],[x+(Math.random()*10-5),y+14+Math.random()*16]],col));}
function plate(y=-34){rr(-27,y,54,15,2,'#d3d7bf');}
// ---------------- Cars (rear view) ----------------
const REAR={
 chiron(p,o){
  const two=o.paint==='silver'?['#4479dc','#1f4fa8','#0d2350']:p,dark=['#1a2436','#0d1524','#060b14'];
  ground(o,146);tires(104,34,64,10);
  // Upper body in paint, lower body and the signature C-line in dark blue carbon.
  poly([[-116,-4],[-127,-40],[-122,-72],[-101,-86],[-70,-110],[-44,-119],[44,-119],[70,-110],[101,-86],[122,-72],[127,-40],[116,-4]],bodyGrad(two,-120,-2));
  for(const s of [-1,1]){curve([[s*127,-40],[s*124,-58],[s*112,-80],[s*96,-84],[s*104,-70],[s*112,-52],[s*114,-36]],dark[1]);}
  poly([[-112,-60],[112,-60],[118,-36],[110,-6],[-110,-6],[-118,-36]],vgrad(-60,-6,[[0,dark[0]],[1,dark[2]]]));
  // Narrow cabin with the central spine and engine-cover glass.
  poly([[-46,-116],[-30,-123],[30,-123],[46,-116],[60,-92],[-60,-92]],glassGrad(-123,-92),'#6f8d8c66');ln(0,-124,0,-90,two[1],4);
  poly([[-70,-90],[70,-90],[84,-76],[-84,-76]],'#0d1a24');for(let i=-62;i<=62;i+=8)ln(i,-88,i*1.1,-78,'#1f2f38',2);
  // Active rear wing: flat at low speed, raised at speed, air-brake when braking.
  const lift=o.brake&&o.speed>80?1:Math.min(1,Math.max(0,(o.speed-150)/90)),wy=-88-lift*22,tilt=o.brake&&o.speed>80?16:4;
  if(lift>0){ln(-40,-88,-40,wy,CARBON,4);ln(40,-88,40,wy,CARBON,4);}
  poly([[-98,wy],[98,wy],[100,wy+4],[-100,wy+4]],CARBON2);if(lift>0)poly([[-98,wy],[98,wy],[94,wy-tilt],[-94,wy-tilt]],o.brake&&o.speed>80?dark[1]:CARBON);
  // One continuous light line across the whole tail.
  lamp(col=>{c.strokeStyle=col;c.lineWidth=o.brake?4:2.5;c.beginPath();c.moveTo(-114,-62);c.bezierCurveTo(-70,-66,70,-66,114,-62);c.stroke();},o);
  for(let i=-108;i<=108;i+=6)ln(i,-60,i,-57,'#ff6b6b33',1);
  // Rear grille, big centre exhaust and a deep diffuser.
  poly([[-102,-54],[102,-54],[96,-34],[-96,-34]],'#0a1018');for(let y=-52;y<-36;y+=4)for(let x=-96+((y/4)&1)*4;x<96;x+=8)ell(x,y,2,1.2,'#1c2833');
  rr(-36,-36,72,20,8,'#2d3a40');rr(-32,-33,64,14,6,'#05090c');for(const x of [-21,-7,7,21])tip(x,-26,5.5,4.5,'#5d6a6e');flame(-14,-20,o);flame(14,-20,o);
  poly([[-114,-18],[-40,-14],[-38,-2],[38,-2],[40,-14],[114,-18],[106,0],[-106,0]],'#060b10');for(const x of [-84,-62,62,84])ln(x,-17,x*1.04,-1,'#1f2b33',3);
  plate(-52);
 },
 jesko(p,o){
  ground(o,146);tires(106,36,62,10);
  // Long, low tail with partly covered rear wheels.
  poly([[-118,-4],[-127,-34],[-121,-66],[-98,-82],[-60,-104],[-36,-110],[36,-110],[60,-104],[98,-82],[121,-66],[127,-34],[118,-4]],bodyGrad(p,-112,-2));
  for(const s of [-1,1])poly([[s*127,-34],[s*121,-60],[s*104,-62],[s*108,-30],[s*112,-6],[s*118,-4]],vgrad(-62,-4,[[0,p[1]],[1,p[2]]]));
  poly([[-40,-106],[-26,-112],[26,-112],[40,-106],[52,-88],[-52,-88]],glassGrad(-112,-88),'#6f8d8c55');
  
  poly([[-74,-86],[74,-86],[90,-72],[-90,-72]],CARBON);for(let i=-70;i<=70;i+=10)ln(i,-85,i*1.15,-73,'#25303a',1.5);
  // Thin angular light blades and the centre-mounted exhaust.
  lamp(col=>{for(const s of [-1,1])poly([[s*112,-66],[s*62,-70],[s*58,-66],[s*108,-60]],col);},o);
  for(const s of [-1,1])lamp(col=>ell(s*86,-55,6,4,col),o);
  rr(-24,-70,48,18,7,'#9aa6aa');rr(-20,-67,40,12,5,'#04090c');flame(-8,-58,o,'#b3e6ff');flame(8,-58,o,'#b3e6ff');
  poly([[-112,-50],[112,-50],[106,-30],[-106,-30]],'#0b1117');
  poly([[-116,-28],[-36,-24],[-30,-2],[30,-2],[36,-24],[116,-28],[106,0],[-106,0]],'#05090d');for(const x of [-90,-70,-50,50,70,90])ln(x,-27,x*1.05,-1,'#1c2730',3);
  plate(-46);
 },
 zonda(p,o){
  ground(o,140);tires(100,32,62,10);
  poly([[-112,-4],[-122,-36],[-118,-70],[-96,-86],[-72,-112],[-42,-121],[42,-121],[72,-112],[96,-86],[118,-70],[122,-36],[112,-4]],bodyGrad(p,-122,-2));
  // Roof snorkel and cabin.
  poly([[-46,-117],[-30,-124],[30,-124],[46,-117],[58,-94],[-58,-94]],glassGrad(-124,-94),'#6f8d8c66');rr(-12,-136,24,14,4,p[1]);rr(-8,-133,16,6,2,'#05090c');
  // Louvred engine cover and the fixed rear wing on a central pylon.
  poly([[-74,-92],[74,-92],[88,-78],[-88,-78]],p[2]);for(let i=-66;i<=66;i+=9)ln(i,-90,i*1.12,-80,'#0b141a',2.5);
  ln(0,-80,0,-100,CARBON,5);poly([[-92,-100],[92,-100],[96,-95],[-96,-95]],CARBON);poly([[-92,-100],[92,-100],[88,-106],[-88,-106]],CARBON2);
  // Two pairs of round tail lights.
  for(const s of [-1,1])for(const x of [76,100]){ell(s*x,-60,11,10,'#1c0d10');lamp(col=>ell(s*x,-60,8,7.5,col),o);ell(s*x,-60,3.5,3.2,'#ffc2b0aa');}
  poly([[-58,-70],[58,-70],[54,-50],[-54,-50]],p[1]);
  // The iconic quad exhaust: four round pipes in a circular housing.
  ell(0,-34,24,22,'#3b464b');ell(0,-34,20,18,'#0b1217');for(const [x,y] of [[-8,-42],[8,-42],[-8,-26],[8,-26]])tip(x,y,6.5,6,'#b0babb');
  flame(-8,-18,o,'#ffb37a');flame(8,-18,o,'#ffb37a');
  poly([[-110,-20],[-30,-14],[-24,-2],[24,-2],[30,-14],[110,-20],[102,0],[-102,0]],'#070c11');
  rr(-90,-28,36,12,2,'#d3d7bf');
 },
 gtr(p,o){
  ground(o,142);tires(100,32,64,9);
  poly([[-112,-4],[-120,-34],[-118,-80],[-100,-92],[-76,-124],[-50,-136],[50,-136],[76,-124],[100,-92],[118,-80],[120,-34],[112,-4]],bodyGrad(p,-138,-2));
  poly([[-60,-130],[-44,-134],[44,-134],[60,-130],[76,-96],[-76,-96]],glassGrad(-134,-96),'#6f8d8c66');ln(-72,-100,72,-100,'#ffffff22',1);
  // Carbon wing on two uprights.
  for(const x of [-52,52])poly([[x-3,-92],[x+3,-92],[x+4,-110],[x-4,-110]],CARBON);
  poly([[-104,-110],[104,-110],[108,-104],[-108,-104]],CARBON2);poly([[-104,-110],[104,-110],[100,-116],[-100,-116]],CARBON);
  poly([[-112,-90],[112,-90],[116,-70],[-116,-70]],p[1]);
  // Four round tail lights with dark centres.
  for(const s of [-1,1])for(const x of [74,100]){ell(s*x,-78,12,11,'#140b0d');lamp(col=>{c.strokeStyle=col;c.lineWidth=o.brake?5:4;c.beginPath();c.ellipse(s*x,-78,8,7.5,0,0,Math.PI*2);c.stroke();},o);}
  poly([[-114,-68],[114,-68],[110,-40],[-110,-40]],vgrad(-68,-40,[[0,p[1]],[1,p[2]]]));plate(-60);
  // Red lip, carbon diffuser and quad titanium tips.
  poly([[-112,-38],[112,-38],[108,-20],[-108,-20]],CARBON);ln(-110,-37,110,-37,'#e2343c',2.5);
  for(const s of [-1,1])for(const x of [58,82]){tip(s*x,-28,8,6.5,'#7fa0b4');flame(s*x,-22,o);}
  poly([[-108,-20],[-40,-17],[-34,-2],[34,-2],[40,-17],[108,-20],[100,0],[-100,0]],'#05090d');for(const x of [-24,-8,8,24])ln(x,-16,x,-2,'#1e2830',2.5);
 },
 supra(p,o){
  ground(o,138);tires(98,31,60,9);
  // Double-bubble roof and wide hips.
  poly([[-112,-4],[-122,-36],[-120,-70],[-100,-84],[-74,-112],[-50,-124],[-24,-128],[0,-122],[24,-128],[50,-124],[74,-112],[100,-84],[120,-70],[122,-36],[112,-4]],bodyGrad(p,-130,-2));
  poly([[-56,-118],[-24,-124],[0,-118],[24,-124],[56,-118],[72,-90],[-72,-90]],glassGrad(-124,-90),'#6f8d8c66');
  // Ducktail lip.
  poly([[-84,-88],[84,-88],[96,-80],[-96,-80]],p[1]);poly([[-84,-88],[84,-88],[80,-94],[-80,-94]],p[0]);
  // Slim wrap-around lights with an inner vertical element.
  lamp(col=>{for(const s of [-1,1]){poly([[s*118,-74],[s*70,-76],[s*68,-70],[s*116,-66]],col);poly([[s*112,-70],[s*104,-70],[s*104,-52],[s*112,-54]],col);}},o);
  poly([[-114,-64],[114,-64],[110,-36],[-110,-36]],vgrad(-64,-36,[[0,p[1]],[1,p[2]]]));plate(-58);
  poly([[-110,-34],[110,-34],[106,-14],[-106,-14]],'#0a1117');
  lamp(col=>rr(-6,-30,12,10,2,col),o,'#c43a40');
  for(const s of [-1,1]){tip(s*66,-22,9,8,'#9aa6aa');flame(s*66,-16,o);}
  poly([[-106,-14],[106,-14],[98,0],[-98,0]],'#05090d');
 },
 civic(p,o){
  ground(o,138);tires(96,30,60,9);
  // Hatchback: tall tail with an upright rear window.
  poly([[-110,-4],[-118,-40],[-116,-84],[-104,-100],[-86,-138],[-60,-150],[60,-150],[86,-138],[104,-100],[116,-84],[118,-40],[110,-4]],bodyGrad(p,-152,-2));
  poly([[-66,-142],[66,-142],[80,-106],[-80,-106]],glassGrad(-142,-106),'#6f8d8c66');poly([[-72,-150],[72,-150],[76,-142],[-76,-142]],CARBON);
  // Tall wing on uprights.
  for(const x of [-46,46])poly([[x-4,-96],[x+4,-96],[x+3,-122],[x-3,-122]],CARBON);
  poly([[-108,-122],[108,-122],[112,-116],[-112,-116]],CARBON2);poly([[-108,-122],[108,-122],[104,-128],[-104,-128]],CARBON);
  // Boomerang lights.
  lamp(col=>{for(const s of [-1,1])poly([[s*116,-96],[s*76,-100],[s*74,-94],[s*104,-90],[s*108,-70],[s*116,-68]],col);},o);
  poly([[-112,-86],[112,-86],[114,-50],[-114,-50]],vgrad(-86,-50,[[0,p[1]],[1,p[2]]]));rr(-8,-82,16,8,2,'#d7262c');plate(-66);
  // Triple centre exhaust in a carbon diffuser with vortex fins.
  poly([[-112,-48],[112,-48],[108,-18],[-108,-18]],CARBON);ln(-110,-47,110,-47,'#d7262c',1.5);
  tip(-24,-30,11,9,'#a7b0b2');tip(24,-30,11,9,'#a7b0b2');tip(0,-30,6,5,'#a7b0b2');flame(-24,-22,o);flame(24,-22,o);
  poly([[-108,-18],[108,-18],[100,0],[-100,0]],'#05090d');for(const x of [-92,-78,-64,64,78,92])ln(x,-17,x,-2,'#1d2830',2.5);
 },
 rsq8(p,o){
  ground(o,146);tires(104,34,62,10);
  // Long-roof wagon with blistered fenders.
  poly([[-118,-4],[-128,-38],[-126,-76],[-110,-88],[-96,-142],[-70,-152],[70,-152],[96,-142],[110,-88],[126,-76],[128,-38],[118,-4]],bodyGrad(p,-154,-2));
  for(const s of [-1,1])poly([[s*128,-38],[s*126,-74],[s*112,-74],[s*114,-36],[s*118,-6]],vgrad(-74,-6,[[0,p[0]],[1,p[2]]]),'#ffffff18');
  poly([[-82,-144],[82,-144],[96,-104],[-96,-104]],glassGrad(-144,-104),'#6f8d8c66');poly([[-86,-152],[86,-152],[90,-144],[-90,-144]],CARBON);
  // Full-width light bar.
  poly([[-112,-98],[112,-98],[114,-84],[-114,-84]],'#1b0d10');lamp(col=>{ln(-108,-91,108,-91,col,o.brake?4:2.5);for(const s of [-1,1])poly([[s*112,-97],[s*80,-97],[s*80,-86],[s*112,-86]],col);},o);
  poly([[-114,-82],[114,-82],[114,-48],[-114,-48]],vgrad(-82,-48,[[0,p[1]],[1,p[2]]]));plate(-74);
  poly([[-116,-46],[116,-46],[110,-14],[-110,-14]],'#0b1117');
  // Two big oval exhausts.
  for(const s of [-1,1]){ell(s*76,-28,20,9,'#a9b2b4');ell(s*76,-28,16,6.5,'#04090c');flame(s*76,-20,o);}
  poly([[-110,-14],[110,-14],[102,0],[-102,0]],'#05090d');
 },
 g63(p,o){
  ground(o,140);tires(98,34,70,8);
  // Upright, slab-sided box with a narrower glasshouse.
  poly([[-114,-4],[-116,-128],[-108,-132],[-100,-206],[100,-206],[108,-132],[116,-128],[114,-4]],vgrad(-206,-4,[[0,p[0]],[.35,p[1]],[.6,p[0]],[1,p[2]]]));
  rr(-104,-210,208,6,2,p[2]);poly([[-90,-198],[90,-198],[96,-140],[-96,-140]],glassGrad(-198,-140),'#6f8d8c66');
  ln(-112,-128,112,-128,'#ffffff22',1.5);ln(-104,-134,-104,-20,'#00000033',1.5);
  // Exposed hinges and the spare wheel on the tailgate.
  for(const y of [-120,-40])rr(-110,y,8,14,2,'#2a3439');
  ell(0,-88,44,44,'#0b1116');ell(0,-88,40,40,'#1a2328');ell(0,-88,30,30,'#2d383d');ell(0,-88,10,10,'#9aa6aa');for(let i=0;i<8;i++){const a=i*Math.PI/4;ln(Math.cos(a)*30,-88+Math.sin(a)*30,Math.cos(a)*40,-88+Math.sin(a)*40,'#050a0d',3);}
  // Vertical square lights at the lower corners.
  for(const s of [-1,1]){rr(s*104-9,-78,18,30,2,'#1b0d10');lamp(col=>rr(s*104-7,-76,14,14,2,col),o);rr(s*104-7,-60,14,10,2,'#ffb93a');}
  rr(-112,-36,224,24,3,'#141b20');plate(-34+0);
  // Side-exit exhaust tips peeking out ahead of the rear wheels.
  for(const s of [-1,1]){tip(s*120,-16,6,5,'#b6c0c2');flame(s*120,-10,o);}
 },
 raptor(p,o){
  ground(o,152);tires(108,42,84,9);for(const s of [-1,1])for(let y=-72;y<0;y+=8)ln(s*108-18,y,s*108+18,y+3,'#151d22',2);
  // Cab rear window above the bed.
  poly([[-84,-206],[84,-206],[92,-156],[-92,-156]],vgrad(-206,-156,[[0,p[0]],[1,p[1]]]));poly([[-70,-200],[70,-200],[76,-164],[-76,-164]],glassGrad(-200,-164),'#6f8d8c66');
  rr(-44,-212,88,8,2,CARBON);for(const x of [-28,0,28])glow('#ffb43a',10,()=>rr(x-6,-211,12,5,1,'#ffb43a'));
  // Bed sides and the tailgate with pressed ribs.
  poly([[-120,-156],[120,-156],[122,-60],[-122,-60]],vgrad(-156,-60,[[0,p[0]],[.4,p[1]],[1,p[2]]]));
  for(let y=-134;y<-80;y+=11)ln(-74,y,74,y,'#00000022',2);rr(-14,-148,28,6,2,'#20292e');
  // C-clamp tail lights.
  for(const s of [-1,1]){rr(s*112-8,-148,16,80,4,'#1b0d10');lamp(col=>{poly([[s*118,-144],[s*106,-144],[s*106,-136],[s*112,-136],[s*112,-80],[s*106,-80],[s*106,-72],[s*118,-72]],col);},o);}
  // Fender flares, steel bumper with a step, and twin exhausts.
  for(const s of [-1,1])poly([[s*122,-88],[s*136,-80],[s*138,-30],[s*124,-34]],'#151c21');
  rr(-124,-58,248,30,4,'#2c3439');rr(-24,-52,48,10,2,'#11171b');plate(-46+16);
  for(const s of [-1,1]){tip(s*60,-20,9,8,'#9aa6aa');flame(s*60,-14,o);}
 },
 miata(p,o){
  ground(o,128);tires(92,28,56,9);
  // Small rounded roadster, top down, with roll hoops and headrests.
  poly([[-104,-4],[-112,-36],[-108,-66],[-92,-78],[-60,-86],[60,-86],[92,-78],[108,-66],[112,-36],[104,-4]],bodyGrad(p,-88,-2));
  poly([[-64,-86],[64,-86],[58,-92],[-58,-92]],'#0b1419');
  for(const s of [-1,1]){poly([[s*44,-90],[s*44,-112],[s*30,-118],[s*18,-112],[s*18,-90]],'#22292e');ell(s*31,-104,10,9,'#11171b');}
  poly([[-56,-128],[56,-128],[62,-92],[-62,-92]],'#9fc0c933');ln(-56,-128,56,-128,'#3a4449',2.5);
  // Round tail lights.
  for(const s of [-1,1]){ell(s*82,-60,15,11,'#1b0d10');lamp(col=>ell(s*82,-60,11,8,col),o);ell(s*82,-60,4,3,'#ffd0c0aa');}
  poly([[-108,-46],[108,-46],[104,-20],[-104,-20]],vgrad(-46,-20,[[0,p[1]],[1,p[2]]]));plate(-44);
  for(const s of [-1,1]){tip(s*62,-14,7,6,'#9aa6aa');flame(s*62,-8,o);}
  poly([[-100,-12],[100,-12],[94,0],[-94,0]],'#05090d');
 }
};
// ---------------- Bikes (rear view) ----------------
function rider(o,lean,shoulderY,hunch,leather,helmet,arms=46){
 const back=vgrad(shoulderY,shoulderY+70,[[0,leather[0]],[1,leather[2]]]);
 curve([[-arms+6,shoulderY+10],[-arms,shoulderY-6],[-20,shoulderY-hunch],[0,shoulderY-hunch],[20,shoulderY-hunch],[arms,shoulderY-6],[arms-6,shoulderY+10],[arms-14,shoulderY+50],[22,shoulderY+70],[0,shoulderY+70],[-22,shoulderY+70],[-arms+14,shoulderY+50]],back);
 for(const s of [-1,1]){poly([[s*16,shoulderY+60],[s*(arms-6),shoulderY+66],[s*(arms+2),shoulderY+92],[s*(arms-8),shoulderY+108],[s*14,shoulderY+84]],leather[1]);rr(s*(arms-6)-6,shoulderY+100,12,16,3,'#11171b');}
 ln(-14,shoulderY+4,-10,shoulderY+60,leather[1],3);ln(14,shoulderY+4,10,shoulderY+60,leather[1],3);
 ell(0,shoulderY-hunch-14,17,18,vgrad(shoulderY-hunch-32,shoulderY-hunch+4,[[0,helmet[0]],[1,helmet[2]]]));ell(-5,shoulderY-hunch-20,6,4,'#ffffff44');
}
const BIKE={
 panigale(p,o){
  ell(0,2,40,7,'#0008');
  // Fat rear tyre, single-sided swingarm and the high, pointed tail.
  rr(-17,-62,34,64,13,'#070d12');ln(-14,-50,-14,-6,'#2a343b',1.5);
  poly([[-30,-40],[-22,-44],[-18,-20],[-26,-16]],'#a9b2b4');
  poly([[-30,-74],[30,-74],[22,-100],[0,-128],[-22,-100]],vgrad(-128,-74,[[0,p[0]],[1,p[1]]]));
  lamp(col=>poly([[-18,-104],[18,-104],[12,-96],[-12,-96]],col),o);rr(-14,-80,28,8,2,'#d3d7bf');
  poly([[-38,-70],[38,-70],[46,-40],[30,-34],[-30,-34],[-46,-40]],p[1]);poly([[-10,-36],[10,-36],[12,-24],[-12,-24]],'#141b20');
  for(const s of [-1,1])tip(s*14,-30,5,4,'#4e585c');flame(-14,-26,o,'#ffb37a');flame(14,-26,o,'#ffb37a');
  rider(o,0,-118,8,['#c82e33','#7c1a1f','#4a1013'],o.helmet,44);
  for(const s of [-1,1])rr(s*44-6,-112,12,8,3,'#11171b');
 },
 fatboy(p,o){
  ell(0,2,48,8,'#0008');
  // Massive rear tyre under a deep valanced fender.
  rr(-24,-60,48,62,16,'#070d12');for(let y=-52;y<-4;y+=6)ln(-22,y,22,y,'#141b20',1.5);
  curve([[-34,-36],[-36,-70],[-20,-96],[0,-96],[20,-96],[36,-70],[34,-36],[22,-40],[-22,-40]],vgrad(-96,-36,[[0,p[0]],[.5,p[1]],[1,p[2]]]));
  lamp(col=>ell(0,-80,7,6,col),o);rr(-14,-66,28,12,2,'#d3d7bf');for(const s of [-1,1])glow('#ffb43a',8,()=>ell(s*28,-70,4,4,'#ffb43a'));
  // Twin chrome shotgun pipes on the right.
  rr(30,-34,20,9,4,'#d7dfe1');rr(34,-20,22,9,4,'#c6d0d2');ell(52,-29,4,4,'#2a3439');ell(56,-15,4,4,'#2a3439');flame(52,-24,o,'#ffb37a');
  rr(-40,-110,80,16,6,'#2b1d16');
  rider(o,0,-150,-4,['#2b2f33','#15191c','#0b0e10'],o.helmet,50);
  ln(-70,-170,-48,-158,'#d7dfe1',4);ln(70,-170,48,-158,'#d7dfe1',4);
 },
 vespa(p,o){
  ell(0,2,36,6,'#0008');
  rr(-10,-40,20,42,8,'#070d12');
  // Rounded monocoque tail with the round lamp and a small rack.
  curve([[-40,-34],[-46,-72],[-30,-104],[0,-106],[30,-104],[46,-72],[40,-34],[20,-26],[-20,-26]],vgrad(-106,-26,[[0,p[0]],[.5,p[1]],[1,p[2]]]));
  ell(0,-78,9,8,'#2d1418');lamp(col=>ell(0,-78,6.5,6,col),o);rr(-13,-62,26,11,2,'#d3d7bf');
  rr(-26,-110,52,5,2,'#b0babb');for(const x of [-20,0,20])ln(x,-110,x,-104,'#b0babb',2);
  for(const s of [-1,1])glow('#ffb43a',8,()=>ell(s*34,-58,4,3,'#ffb43a'));
  rider(o,0,-160,-10,['#3b4a63','#26324a','#141c2c'],o.helmet,42);
 }
};
// ---------------- Top views (bird's-eye) ----------------
const TOP={
 chiron:{nose:.22,tail:.40,cab:[-.12,.12],wing:true,spine:true,cline:true},jesko:{nose:.18,tail:.44,cab:[-.10,.10]},zonda:{nose:.24,tail:.40,cab:[-.14,.10],wing:true,snorkel:true},
 gtr:{nose:.30,tail:.44,cab:[-.12,.18],wing:true},supra:{nose:.26,tail:.42,cab:[-.08,.16]},civic:{nose:.34,tail:.48,cab:[-.14,.28],wing:true},rsq8:{nose:.32,tail:.48,cab:[-.14,.38],rails:true},
 g63:{nose:.46,tail:.48,cab:[-.18,.40],spare:true,box:true},raptor:{nose:.44,tail:.48,cab:[-.20,.14],bed:true,box:true},miata:{nose:.30,tail:.40,cab:[-.02,.14],open:true}
};
function drawTop(ctx,id,p,w,length){
 const t=TOP[id];if(!t)return false;c=ctx;const L=length,hw=w*.5,two=id==='chiron'&&p===null;
 const g=hgrad(-hw,hw,[[0,p[2]],[.2,p[0]],[.8,p[1]],[1,p[2]]]),round=t.box?.06:.2;
 poly([[-hw*(1-t.nose),-L*.5],[hw*(1-t.nose),-L*.5],[hw,-L*(.5-round)],[hw,L*(.5-round)],[hw*(1-t.tail*.5),L*.5],[-hw*(1-t.tail*.5),L*.5],[-hw,L*(.5-round)],[-hw,-L*(.5-round)]],g);
 if(t.cline)for(const s of [-1,1])curve([[s*hw*.98,-L*.05],[s*hw*.7,-L*.12],[s*hw*.6,L*.12],[s*hw*.98,L*.10],[s*hw*.86,L*.04],[s*hw*.86,-L*.02],[s*hw*.98,-L*.05]],'#0d1524');
 if(t.bed){rr(-hw*.86,L*.17,hw*1.72,L*.31,2,'#141b20');}
 poly([[-hw*.70,L*t.cab[0]],[hw*.70,L*t.cab[0]],[hw*.62,L*t.cab[1]],[-hw*.62,L*t.cab[1]]],t.open?'#22292e':'#102936');
 if(!t.open)rr(-hw*.56,L*(t.cab[0]+.04),hw*1.12,L*(t.cab[1]-t.cab[0]-.08),2,p[1]);
 if(t.spine)ln(0,-L*.2,0,L*.42,p[1],2);if(t.snorkel)rr(-hw*.14,L*.02,hw*.28,L*.12,2,p[2]);
 if(t.rails)for(const s of [-1,1])ln(s*hw*.6,L*t.cab[0],s*hw*.6,L*t.cab[1],'#0b1216',2);
 if(t.spare)ell(0,L*.46,hw*.42,L*.05,'#0b1116');
 if(t.wing)rr(-hw*.96,L*.38,hw*1.92,L*.06,2,CARBON);if(t.fins)for(const s of [-1,1])rr(s*hw*.2-1.5,L*.18,3,L*.26,1,p[0]);
 ln(-hw*.7,-L*.47,-hw*.35,-L*.49,'#e8efd9',2);ln(hw*.35,-L*.49,hw*.7,-L*.47,'#e8efd9',2);ln(-hw*.8,L*.47,hw*.8,L*.47,'#fa6a74',Math.max(1,w*.03));
 return true;
}
window.SupercarArt={
 has:id=>!!(REAR[id]||BIKE[id]),isBike:id=>!!BIKE[id],
 // o: {paint, brake, boost, speed, lean, pitch, helmet}
 drawRear(ctx,id,p,x,y,w,o){
  c=ctx;ctx.save();ctx.translate(x,y);
  if(BIKE[id]){ctx.scale(w/100*1.3,w/100*1.3);if(o.pitch>.01){ctx.translate(0,-o.pitch*30);}ctx.rotate(o.lean||0);BIKE[id](p,o);}
  else{ctx.scale(w/240,w/240);ctx.rotate((o.steer||0)*.025);REAR[id](p,o);}
  ctx.restore();
 },
 drawTop
};
})();
