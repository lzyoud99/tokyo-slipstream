/* ------------------------------ Shelby GT500 (S550) ---------------------------
 * Wheelbase 2720 mm, height 1356 mm, width ~1950 mm; 305/30 R20 + 315/30 R20.
 * Overhangs from the supplied side photo, scaled by wheelbase and tyre size:
 * front 0.86 m, rear 1.00 m (4.58 m overall; Ford's quoted 4.82 m is longer).
 * Long flat hood, tall blunt nose, narrow glasshouse over wide shoulders and
 * a true fastback. Stripes contrast with the paint.                          */
const GT500={
 l:4.58,endRound:.05,endRoundRear:.07,flatFront:true,flatRear:true,
 arches:[{z:1.432,y:.345,r:.392,wall:.62},{z:-1.287,y:.349,r:.398,wall:.62}],
 W:[[-2.29,.905],[-2.24,.94],[-2.14,.96],[-1.95,.962],[-1.6,.975],[-1.29,.976],[-.95,.962],[-.5,.94],[0,.932],[.5,.935],[.95,.945],[1.43,.956],[1.8,.95],[2.02,.94],[2.16,.93],[2.24,.905],[2.29,.865]],
 yb:[[-2.29,.19],[-2.15,.15],[-1.95,.12],[1.95,.12],[2.15,.13],[2.29,.16]],
 ys:[[-2.29,.26],[-2.1,.20],[-1.9,.15],[1.95,.145],[2.15,.17],[2.29,.20]],
 yw:[[-2.29,.62],[-2.0,.64],[-1.29,.62],[-.6,.55],[.3,.52],[1.43,.53],[2.0,.52],[2.29,.48]],
 yc:[[-2.29,.845],[-2.2,.885],[-2,.902],[-1.7,.91],[-1.3,.918],[-1,.92],[-.6,.922],[0,.92],[.6,.915],[.95,.905],[1.3,.885],[1.6,.862],[1.95,.83],[2.2,.79],[2.29,.745]],
 xc:[[-2.29,.80],[-2.15,.86],[-1.9,.86],[-1.29,.895],[-.7,.885],[0,.875],[.7,.875],[1.2,.865],[1.6,.85],[1.95,.81],[2.2,.79],[2.29,.74]],
 x6:[[-2.29,.74],[-2,.70],[-1.6,.76],[-1.25,.76],[-.95,.80],[-.4,.835],[.6,.84],[.85,.80],[1,.66],[1.4,.62],[2,.58],[2.29,.62]],
 y6:[[-2.29,.86],[-2,.935],[-1.6,.975],[-1.25,1.0],[-.95,.97],[-.4,.935],[.6,.928],[.85,.925],[1,.91],[1.4,.905],[1.95,.845],[2.2,.80],[2.29,.755]],
 x7:[[-2.29,.58],[-2,.52],[-1.68,.58],[-1.3,.64],[-1,.70],[-.5,.745],[.5,.745],[.75,.72],[.85,.62],[1,.40],[1.6,.38],[2.29,.44]],
 y7:[[-2.29,.875],[-2,.97],[-1.68,1.02],[-1.3,1.06],[-1,1.01],[-.5,.955],[.5,.93],[.75,.935],[.85,.938],[1,.93],[1.4,.935],[1.95,.865],[2.2,.81],[2.29,.76]],
 x8:[[-2.29,.24],[-2,.38],[-1.68,.44],[-1.3,.48],[-1,.50],[-.6,.525],[0,.535],[.3,.55],[.6,.60],[.8,.65],[.88,.45],[1,.24],[2.29,.24]],
 d8:[[-2.29,.012],[-1.9,.02],[-1.5,.04],[-1,.055],[.75,.055],[.86,.012],[1,.012],[2.29,.012]],
 yTop:[[-2.29,.885],[-2.178,.988],[-2.013,1.047],[-1.683,1.083],[-1.485,1.135],[-1.221,1.209],[-.891,1.297],[-.561,1.349],[-.231,1.356],[-.033,1.341],[.198,1.29],[.495,1.113],[.792,.943],[.957,.95],[1.287,.965],[1.617,.94],[1.947,.89],[2.211,.83],[2.29,.765]]
};
const GT500_WIDE={...GT500,W:GT500.W.map(([z,w])=>[z,w+.045*Math.max(Math.exp(-Math.pow((z-1.432)/.55,2)),Math.exp(-Math.pow((z+1.287)/.6,2)))+.012]),
 xc:GT500.xc.map(([z,x])=>[z,x+.03*Math.max(Math.exp(-Math.pow((z-1.432)/.55,2)),Math.exp(-Math.pow((z+1.287)/.6,2)))])};
// Rear wing: blade on two uprights, optional gurney and end plates.
function rearWing(m,o){
 const st=m.parts.length,{span,z0,z1,y,t,col,plate}=o;
 for(const x of o.posts)panel(m,[[x,o.base(x,z0+.06)-.01,z0+.06],[x,o.base(x,z1-.02)-.01,z1-.02],[x,y-.01,z1-.04],[x,y-.01,z0+.03]],.02,'trim');
 for(const p of m.parts.slice(st))p.faces.forEach(f=>f.color=o.postCol||col);
 const sec=[[z0,y-t*.3,t*.3],[z0+(z1-z0)*.15,y+t*.25,t*.9],[z0+(z1-z0)*.55,y+t*.35,t],[z1,y+t*.55,t*.35]],r=sec.map(([z,yy,th])=>[[-span,yy-th,z],[-span,yy,z],[span,yy,z],[span,yy-th,z]]),p={v:r.flat(),faces:[],closed:true,material:'trim'};
 for(let i=0;i<r.length-1;i++)for(let k=0;k<4;k++)p.faces.push({i:[i*4+k,i*4+(k+1)%4,(i+1)*4+(k+1)%4,(i+1)*4+k],material:'trim',color:col});const e=(r.length-1)*4;p.faces.push({i:[0,1,2,3],material:'trim',color:col},{i:[e,e+1,e+2,e+3],material:'trim',color:col});orientSolid(p);m.parts.push(p);
 if(plate)for(const s of [-1,1]){panel(m,[[s*(span+.008),y-.06,z0-.02],[s*(span+.008),y+.06,z0-.01],[s*(span+.008),y+.08,z1+.02],[s*(span+.008),y-.04,z1+.02]],.012,'trim');m.parts[m.parts.length-1].faces.forEach(f=>f.color=plate);}
 for(const q of m.parts.slice(st))q.component='rearWing';
}
function exhaustTip(m,x,y,z,r,len,detail,col='#a7afb5'){(m.exhausts||(m.exhausts=[])).push([x,y,z-.02,r]);revolve(m,0,0,0,[[0,r],[0,r*.78],[-len,r*.78],[-len,r]],detail===0?10:18,'metal',col);const p=m.parts[m.parts.length-1];for(const v of p.v){const X=v[0];v[0]=x+v[2];v[2]=z+X;v[1]=y+v[1];}orientSolid(p);box(m,x,y-r*.6,z-len*.4,r*1.2,r*1.2,.01,'grille','#06080a');}
const luminance=hex=>{const n=parseInt(hex.slice(1,7),16);return (.299*(n>>16&255)+.587*(n>>8&255)+.114*(n&255))/255;};
function buildGT500(paint,ed,detail){
 const wide=!!ed,S=wide?GT500_WIDE:GT500,L=S.l,half=L/2,zF=1.432,zR=-1.287;
 const m={id:'mustang',variantId:wide?'gt500_carbon':'mustang',name:wide?'Shelby GT500 Carbon Widebody':C.mustang.name,l:L,w:wide?2.04:1.95,h:1.356,paint:wide?ed.base:paint,edition:ed,cabin:'mustang',parts:[]};
 const body=skinBody(m,S,detail),sec=m.section,base=m.paint;
 // --- Sculpted fascias. The S550 nose is a forward-leaning shark face: the hood
 // edge overhangs a deep trapezoid grille, body-colour fangs split it from the
 // corner intakes, and the lamps sit in slim angular slots. The tail tucks under
 // the deck lip into a recessed lamp band, with an open diffuser below.
 const ax=x=>Math.min(Math.abs(x),.80);
 const fGrille=[[-.44,.70],[.44,.70],[.555,.56],[.36,.20],[-.36,.20],[-.555,.56]],fIntake=[[.44,.20],[.86,.20],[.88,.30],[.87,.47],[.59,.47]],fLamp=[[.62,.595],[.80,.605],[.83,.64],[.78,.70],[.565,.718],[.548,.69]];// grille is a hexagon; lamps sit out on the corners
 const rPanel=[[-.86,.60],[.86,.60],[.80,.84],[-.80,.84]],rDiff=[[-.74,.16],[.74,.16],[.92,.32],[.96,.40],[-.96,.40],[-.92,.32]];// black lower valance: runs to the bottom edge and out to the corners
 const st=detail===0?.08:detail===1?.025:.02,polyRecess=(x,y,p,d)=>polyRecessE(x,y,p,d,st);
 // Convex nose: in plan the face rounds back like an arc toward the corners, and in profile
 // it bulges forward at mid-height and rolls back toward the hood lip and the splitter.
 // The openings are cut deep into it.
 const bodyDepth=(X,y)=>{const t=clamp((X-.28)/.72,0,1),v=clamp((y-.44)/.34,-1,1);return .42*(1-Math.sqrt(1-t*t))+.07*v*v;};
 // Headlamp floor is a flat plane (like a real lens) set behind the curved corner, so it
 // stays flat at any mesh resolution: least-squares plane through the outline's depths,
 // pushed back until it clears the body by at least 4 cm everywhere inside the lamp.
 const lampPlane=(()=>{const pts=fLamp.map(([x,y])=>[x,y,bodyDepth(x,y)]),n=pts.length;let sx=0,sy=0,sz=0,sxx=0,syy=0,sxy=0,sxz=0,syz=0;
  for(const [x,y,z] of pts){sx+=x;sy+=y;sz+=z;sxx+=x*x;syy+=y*y;sxy+=x*y;sxz+=x*z;syz+=y*z;}
  const mx=sx/n,my=sy/n,mz=sz/n,cxx=sxx/n-mx*mx,cyy=syy/n-my*my,cxy=sxy/n-mx*my,cxz=sxz/n-mx*mz,cyz=syz/n-my*mz,det=cxx*cyy-cxy*cxy||1e-9,a=(cxz*cyy-cyz*cxy)/det,b=(cyz*cxx-cxz*cxy)/det;
  let off=-Infinity;for(let i=0;i<=20;i++)for(let j=0;j<=20;j++){const x=mix(.54,.90,i/20),y=mix(.58,.76,j/20);if(polyRecessE(x,y,fLamp,1,1e-6)>.5)off=Math.max(off,bodyDepth(x,y)-(mz+a*(x-mx)+b*(y-my)));}
  return (x,y)=>mz+a*(x-mx)+b*(y-my)+off+.04;})();
 const frontDepth=(x,y,onCap=true)=>{const X=Math.abs(x),bd=bodyDepth(X,y);if(!onCap)return bd;
   const w=polyRecess(X,y,fLamp,1),lamp=bd+(Math.max(bd,lampPlane(X,y))-bd)*w;
   return Math.max(lamp,bd+Math.max(polyRecess(x,y,fGrille,.16),polyRecess(X,y,fIntake,.13)));};
 const rearDepth=(x,y)=>.15*Math.pow(clamp((Math.abs(x)-.56)/.36,0,1),1.8)+.03*clamp((.86-y)/.06,0,1)
   +Math.max(polyRecess(x,y,rPanel,.075),polyRecess(x,y,rDiff,.10));
 const mx=p=>p.map(([x,y])=>[-x,y]);sculptFascias(body,L,frontDepth,rearDepth,detail,{step:st,blend:.6,snap:[fGrille,fIntake,mx(fIntake),fLamp,mx(fLamp)]});
 // The lower rear valance is black body surface (not a decal), so it wraps the rounded corners cleanly.
 for(const f of body.faces){let y=0,z=0;for(const i of f.i){y+=body.v[i][1];z+=body.v[i][2];}y/=f.i.length;z/=f.i.length;if(y<.40&&z<-1.70&&f.material!=='trim'){f.color='#0b0e11';f.material='trim';}}
 const nose=fasciaSampler(body,1),tail=fasciaSampler(body,-1);body.crease=detail>1?.86:.72;// coarser in-game grids need more smoothing
 const glass='#18242e',frame='#101418',dark='#07090b',carbon='#1b1f24',chrome='#c5ccd1';
 const stripe=wide?'#14181d':luminance(base)>.62?'#1d2228':'#eef0ef';
 // --- Greenhouse.
 decal.top(m,[[-.70,.80],[-.4,.86],[0,.88],[.4,.86],[.70,.80],[.66,.70],[.58,.30],[.55,.18],[-.55,.18],[-.58,.30],[-.66,.70]],'trim',frame,.003);
 decal.top(m,[[-.65,.79],[.65,.79],[.62,.70],[.545,.31],[.515,.21],[-.515,.21],[-.545,.31],[-.62,.70]],'glass',glass,.005);
 for(const s of [-1,1]){
  decal.side(m,s,[[.70,.905],[.47,1.06],[.20,1.205],[-.30,1.245],[-.70,1.228],[-.98,1.14],[-1.20,1.025],[-1.10,.985],[-.50,.94],[.20,.915]],'trim',frame,.003);
  decal.side(m,s,[[.64,.925],[.45,1.055],[.20,1.185],[-.27,1.222],[-.33,.952],[.20,.932]],'glass',glass,.005);
  decal.side(m,s,[[-.37,1.222],[-.70,1.208],[-.95,1.13],[-1.12,1.03],[-1.03,1.0],[-.60,.965],[-.37,.955]],'glass',glass,.005);
  // Shut lines, handle, sculpted side character line and the wing vent.
  surfaceLine(m,[[s*3,.92,.86],[s*3,.60,.90],[s*3,.30,.88],[s*3,.15,.84]],.006,'seam','#2c343b',0,.001);
  surfaceLine(m,[[s*3,.95,-.48],[s*3,.65,-.55],[s*3,.30,-.52],[s*3,.15,-.45]],.006,'seam','#2c343b',0,.001);
  surfaceLine(m,[[s*3,.16,-.45],[s*3,.15,.84]],.006,'seam','#2c343b',0,.001);
  decal.side(m,s,[[-.22,.80],[-.40,.80],[-.40,.818],[-.22,.818]],'metal','#8b949b',.0014);
  surfaceLine(m,[[s*3,.68,1.10],[s*3,.70,.40],[s*3,.72,-.30],[s*3,.76,-.85]],.010,'seam',undefined,0,.001);
  decal.side(m,s,[[.98,.70],[.88,.68],[.86,.50],[.95,.48],[1.0,.56]],'grille',dark,.0016);
  decal.side(m,s,[[-2.12,.60],[-2.22,.60],[-2.22,.625],[-2.12,.625]],'tail','#a82230',.0016);
  // Rocker: black skirt with twin contrast stripes.
  decal.side(m,s,[[1.0,.10],[-.86,.10],[-.86,.20],[1.0,.20]],'trim',wide?carbon:'#15191d',.0012);
  if(!wide)for(const y of [.235,.27])decal.side(m,s,[[1.0,y-.009],[-.86,y-.009],[-.86,y+.009],[1.0,y+.009]],'accent',stripe,.0016);
  doorMirror(m,s,[s*sideX(sec,.62,.93),.93,.62],{reach:.12,w:.20,h:.10,lift:.05,stalk:frame,color:wide?carbon:undefined});
 }
 // --- Stripes over hood, roof and deck (two wide bands with a body-colour gap).
 for(const s of [-1,1]){const a=.045,b=.27,zs=[[2.27,0],[1.95,0],[.80,0]];
  decal.top(m,[[s*a,2.235],[s*b,2.235],[s*b,.80],[s*a,.80]],'accent',stripe,.0015);
  decal.front(m,[[s*a,.705],[s*b,.705],[s*b,.80],[s*a,.80]],'accent',stripe,.0018);// stripe continues down the nose to the grille
  decal.top(m,[[s*a,.15],[s*b*.92,.15],[s*b*.92,-.92],[s*a,-.92]],'accent',stripe,.0028);
  decal.top(m,[[s*a,-1.66],[s*b,-1.66],[s*b,-2.21],[s*a,-2.21]],'accent',stripe,.0015);
  decal.rear(m,[[s*a,.88],[s*b,.88],[s*b,.98],[s*a,.98]],'accent',stripe,.0015);
 }
 // --- Hood: central heat extractor with blades, two side vents, power-dome lines.
 decal.top(m,roundRect(0,1.62,.62,.52,.05),'grille',dark,.0034);
 for(let j=0;j<9;j++){const z=1.40+j*.052;decal.top(m,[[-.29,z],[.29,z],[.29,z+.018],[-.29,z+.018]],'trim','#2a3138',.0042);}
 for(const s of [-1,1]){decal.top(m,[[s*.42,1.50],[s*.62,1.42],[s*.64,1.56],[s*.44,1.62]],'grille',dark,.0024);surfaceLine(m,[[s*.38,3,1.0],[s*.40,3,2.0]],.006,'seam','#2c343b',1,.0012);}
 // --- Front. Decals clip onto the sculpted skin, so these land on the recess floors.
 // One big S550 GT500 grille: chamfered top corners under the hood lip, sides
 // flaring out toward the base, fine honeycomb mesh, a dark cross-bar and the cobra.
 decal.front(m,inset(fGrille,-.016),'trim','#0b0e11',.0012);
 decal.front(m,inset(fGrille,.008),'grille',dark,.0016);
 const gw=y=>(y>.56?.44+(.70-y)/.14*.115:.555-(.56-y)/.36*.195)-.016,gt=x=>Math.abs(x)<.425?.686:.686-(Math.abs(x)-.425)*1.22,gb=x=>Math.abs(x)<.345?.215:.215+(Math.abs(x)-.345)*1.85;
 for(let j=0;j<16;j++){const y=.22+j*.03,w=gw(y+.004);decal.front(m,[[-w,y],[w,y],[w,y+.004],[-w,y+.004]],'trim','#15191d',.0022);}
 for(let j=-17;j<=17;j++){const x=j*.03;decal.front(m,[[x-.002,gb(x)],[x+.002,gb(x)],[x+.002,gt(x)],[x-.002,gt(x)]],'trim','#15191d',.0022);}
 decal.front(m,[[-.465,.395],[.465,.395],[.48,.43],[-.48,.43]],'trim','#22282e',.0030);
 decal.front(m,[[.20,.405],[.30,.405],[.30,.42],[.20,.42]],'metal','#8d969d',.0036);
 decal.front(m,[[-.026,.50],[.026,.50],[.036,.57],[.014,.60],[-.014,.60],[-.036,.57]],'metal',chrome,.0038);
 // Body-colour lower lip carrying the stripes.
 for(const s of [-1,1])decal.front(m,[[s*.045,.14],[s*.27,.14],[s*.27,.172],[s*.045,.172]],'accent',stripe,.0016);
 for(const s of [-1,1]){
  const S2=p=>p.map(([x,y])=>[s*x,y]);
  // Corner intakes with a mesh and an amber marker strip along the top edge.
  decal.front(m,S2(inset(fIntake,-.014)),'trim','#0b0e11',.0012);
  decal.front(m,S2(inset(fIntake,.01)),'grille',dark,.0018);
  const vin=y=>.44+(y-.20)*.5417+.016;
  decal.front(m,S2([[vin(.375),.375],[.87,.375],[.87,.39],[vin(.39),.39]]),'trim','#22282e',.0030);
  for(let j=0;j<5;j++){const y=.225+j*.028;decal.front(m,S2([[vin(y)+.01,y],[.86,y],[.86,y+.004],[vin(y)+.01,y+.004]]),'trim','#15191d',.0024);}
  decal.front(m,S2([[vin(.405)+.012,.405],[.85,.405],[.85,.45],[vin(.45)+.012,.45]]),'head','#e8a43a',.0030);
  // Headlamp: big swept lens, projector, and the three slanted LED bars.
  decal.front(m,S2(inset(fLamp,.008)),'glass','#1f2c37',.0020);
  decal.front(m,S2(ellipse(.748,.655,.042,.035,20)),'metal','#aeb8c0',.0030);
  decal.front(m,S2(ellipse(.748,.655,.027,.022,16)),'glass','#3a4c5a',.0034);
  for(let j=0;j<3;j++){const x=.618+j*.042;decal.front(m,S2([[x,.612],[x+.026,.613],[x+.006,.70],[x-.02,.699]]),'head','#f2f8ff',.0036);}
 }
 // Splitter: carbon blade proud of the bumper, with a kicked-up leading edge and end fences.
 // Full-width carbon lip: a thick blade under the whole nose with its front edge showing,
 // and end plates turning up into the corner openings.
 {const zs=nose(0,.17),w=wide?.95:.92,zc=Math.min(zs,nose(.8,.17));
  prism8(m,[[-w,.085,zs-.22],[w,.085,zs-.22],[w,.13,zs-.22],[-w,.13,zs-.22],[-w*.86,.085,zs+.06],[w*.86,.085,zs+.06],[w*.86,.125,zs+.07],[-w*.86,.125,zs+.07]],'trim',carbon);
  for(const s of [-1,1]){const xo=s*w,xi=s*(w-.03);prism8(m,[[xi,.125,zc-.18],[xo,.125,zc-.18],[xo,.30,zc-.20],[xi,.30,zc-.20],[xi,.125,zc-.02],[xo,.125,zc-.02],[xo,.20,zc-.06],[xi,.20,zc-.06]],'trim',carbon);}}
 // --- Rear. Recessed gloss-black lamp band under the deck lip, angular tri-bar lamps,
 // body-colour bumper with the plate, and an open diffuser with fins and quad tips.
 decal.rear(m,inset(rPanel,-.014),'trim','#0b0e11',.0012);decal.rear(m,inset(rDiff,-.014),'trim','#0b0e11',.0012);
 decal.rear(m,inset(rPanel,.008),'trim','#0d1115',.0016);
 for(const s of [-1,1]){
  const S2=p=>p.map(([x,y])=>[s*x,y]);
  // Three lamp segments per side, each a low-poly crescent: a constant-width strip whose
  // top and bottom bend inward, so the outer edge follows the inner edge's angles.
  // Mirrored in place so the ends bend toward the centre of the car.
  const cres=(xi,y0,y1,w,c,a)=>[[xi+c,y0],[xi,y0+c],[xi,y1-c],[xi+c,y1],[xi+c+w,y1-a],[xi+w,y1-c-a*.5],[xi+w,y0+c+a*.5],[xi+c+w,y0+a]].map(([x,y])=>[2*xi+w+c-x,y]).reverse();
  decal.rear(m,S2([[.50,.605],[.85,.605],[.79,.835],[.50,.835]]),'trim','#1a0a0d',.0022);
  for(let j=0;j<3;j++){const xi=.74-j*.10,y0=j?.615:.625,y1=j?.825:.815;
   decal.rear(m,S2(cres(xi,y0,y1,.062,.024,.018)),'tail','#b3121c',.0032);
   decal.rear(m,S2(cres(xi+.011,y0+.013,y1-.013,.04,.022,.014)),'tail','#ff6a5c',.0036);
   decal.rear(m,S2(cres(xi+.02,y0+.03,y1-.03,.022,.02,.01)),'tail','#ffb39e',.0040);}
  decal.rear(m,S2([[.84,.54],[.89,.54],[.89,.56],[.84,.56]]),'tail','#a82230',.0024);
 }
 decal.rear(m,[[-1.0,.10],[1.0,.10],[1.0,.40],[-1.0,.40]],'trim','#0b0e11',.0014);
 decal.rear(m,inset(rDiff,.012),'trim',carbon,.0018);
 decal.rear(m,roundRect(0,.49,.42,.115,.02),'plate','#d9dacd',.0022);
 livery.rear(m,'GT 500',0,.49,.05,'#2a2f35',.0032,{wide:1.1,weight:.16});
 {const zd=tail(0,.32);for(const x of [-.40,-.20,0,.20,.40])prism8(m,[[x-.007,.195,zd+.005],[x+.007,.195,zd+.005],[x+.007,.40,zd+.005],[x-.007,.40,zd+.005],[x-.007,.195,zd-.07],[x+.007,.195,zd-.07],[x+.007,.36,zd-.07],[x-.007,.36,zd-.07]],'trim','#15191d');
  // Quad tips root in the diffuser floor and stand just proud of the bumper.
  for(const s of [-1,1])for(const x of [.56,.68])exhaustTip(m,s*x,.32,tail(s*x,.32)+.01,.05,.105,detail);}
 // Deck-lid lip: a short wedge kicked up along the trailing edge.
 {const z0=-half+.005,z1=-half+.10;const ty=(x,z)=>topY(sec,z,x)-.004;
  prism8(m,[[-.72,ty(.72,z0),z0],[.72,ty(.72,z0),z0],[.72,ty(.72,z0)+.035,z0],[-.72,ty(.72,z0)+.035,z0],[-.72,ty(.72,z1),z1],[.72,ty(.72,z1),z1],[.72,ty(.72,z1)+.004,z1],[-.72,ty(.72,z1)+.004,z1]],'paint',base);}
 rearWing(m,{span:wide?.84:.78,z0:-2.22,z1:-1.90,y:1.14,t:.035,col:wide?carbon:'#16191d',posts:[-.40,.40],base:(x,z)=>topY(sec,z,x),plate:wide?carbon:'#16191d'});
 // --- (Widebody) carbon flares.
 if(wide)for(const s of [-1,1])for(const [z,r]of [[zF,.42],[zR,.43]]){const pts=[];for(let j=0;j<=14;j++){const a=-PI/2+j/14*PI;pts.push([z+Math.sin(a)*r,.345+Math.cos(a)*r]);}const inner=pts.map(([zz,y])=>[z+(zz-z)*.93,.345+(y-.345)*.93]).reverse();decal.side(m,s,[...pts,...inner],'trim',carbon,.0018);}
 // --- Wheels: five split-spoke forged black rims, red Brembo calipers.
 const wheel={spokes:5,twin:true,twinGap:.13,twinSpread:-.04,spokeW:[.016,.012],spokeD:.036,dish:.05,hub:.07,barrel:'#15181b',spoke:'#17191c',face:'#2b3036',caliper:'#c21f2c',cap:'#2b3036',lip:'#2b3036'};
 const tw=wide?.02:0;for(const s of [-1,1]){
  wheelSet(m,{...wheel,side:s,x:s*(.80+tw),z:zF,R:.345,width:.305,rim:.254,disc:.205,caliperA:-PI/2-.3},detail);
  wheelSet(m,{...wheel,side:s,x:s*(.815+tw),z:zR,R:.349,width:.315,rim:.254,disc:.19,caliperA:PI/2+.3},detail);}
 mountSurfaces(m,[body]);delete m.decalSkin;m.bounds={min:[-1.1,0,-half-.05],max:[1.1,1.36,half+.05]};return m;
}

// Helpers used by buildGT500 (live next to roundedRecess in dist/vehicle-models.js).
// Sharp-edged recess under a convex polygon (any winding): full depth inside, a short
// wall of width `edge` at the boundary.
function polyRecessE(x,y,poly,depth,edge=.02){
 const c=poly.reduce((s,p)=>[s[0]+p[0]/poly.length,s[1]+p[1]/poly.length],[0,0]);let d=-Infinity;
 for(let j=0;j<poly.length;j++){const a=poly[j],b=poly[(j+1)%poly.length];let nx=b[1]-a[1],ny=a[0]-b[0];const l=Math.hypot(nx,ny)||1;nx/=l;ny/=l;if((c[0]-a[0])*nx+(c[1]-a[1])*ny>0){nx=-nx;ny=-ny;}d=Math.max(d,(x-a[0])*nx+(y-a[1])*ny);}
 return depth*clamp(-d/edge,0,1);
}
// Parallel inward offset of a convex polygon (any winding) by d.
function offsetPoly(poly,d){const n=poly.length,c=poly.reduce((s,p)=>[s[0]+p[0]/n,s[1]+p[1]/n],[0,0]),L=[];
 for(let j=0;j<n;j++){const a=poly[j],b=poly[(j+1)%n];let nx=b[1]-a[1],ny=a[0]-b[0];const l=Math.hypot(nx,ny)||1;nx/=l;ny/=l;if((c[0]-a[0])*nx+(c[1]-a[1])*ny<0){nx=-nx;ny=-ny;}L.push([a[0]+nx*d,a[1]+ny*d,b[0]-a[0],b[1]-a[1]]);}
 return L.map((A,j)=>{const B=L[(j+n-1)%n],den=A[2]*B[3]-A[3]*B[2];if(Math.abs(den)<1e-12)return [A[0],A[1]];const t=((B[0]-A[0])*B[3]-(B[1]-A[1])*B[2])/den;return [A[0]+A[2]*t,A[1]+A[3]*t];});}
