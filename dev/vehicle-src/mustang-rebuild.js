
/* ------------------------------ Shelby GT500 (S550) ---------------------------
 * Wheelbase 2720 mm, height 1356 mm, width ~1950 mm; 305/30 R20 + 315/30 R20.
 * Overhangs from the supplied side photo, scaled by wheelbase and tyre size:
 * front 0.86 m, rear 1.00 m (4.58 m overall; Ford's quoted 4.82 m is longer).
 * Long flat hood, tall blunt nose, narrow glasshouse over wide shoulders and
 * a true fastback. Stripes contrast with the paint.                          */
const GT500={
 l:4.58,endRound:.05,endRoundRear:.07,
 arches:[{z:1.432,y:.345,r:.392,wall:.62},{z:-1.287,y:.349,r:.398,wall:.62}],
 W:[[-2.29,.74],[-2.24,.84],[-2.14,.92],[-1.95,.962],[-1.60,.975],[-1.29,.976],[-.95,.962],[-.50,.94],[0,.932],[.50,.935],[.95,.945],[1.43,.956],[1.80,.95],[2.02,.94],[2.16,.915],[2.24,.875],[2.29,.80]],
 yb:[[-2.29,.22],[-2.15,.17],[-1.95,.12],[1.95,.12],[2.15,.13],[2.29,.16]],
 ys:[[-2.29,.30],[-2.10,.22],[-1.90,.15],[1.95,.145],[2.15,.17],[2.29,.20]],
 yw:[[-2.29,.62],[-2.0,.64],[-1.29,.62],[-.6,.55],[.3,.52],[1.43,.53],[2.0,.52],[2.29,.48]],
 yc:[[-2.29,.845],[-2.2,.885],[-2.0,.902],[-1.7,.91],[-1.3,.918],[-1.0,.92],[-.6,.922],[0,.92],[.6,.915],[.95,.905],[1.3,.885],[1.6,.862],[1.95,.81],[2.2,.715],[2.29,.64]],
 xc:[[-2.29,.62],[-2.15,.78],[-1.9,.86],[-1.29,.895],[-.7,.885],[0,.875],[.7,.875],[1.2,.865],[1.6,.85],[1.95,.81],[2.2,.72],[2.29,.58]],
 x6:[[-2.29,.50],[-2.0,.70],[-1.6,.76],[-1.25,.76],[-.95,.80],[-.4,.835],[.6,.84],[.85,.80],[1.0,.66],[1.4,.62],[2.0,.58],[2.29,.46]],
 y6:[[-2.29,.86],[-2.0,.935],[-1.6,.975],[-1.25,1.0],[-.95,.97],[-.4,.935],[.6,.928],[.85,.925],[1.0,.905],[1.4,.89],[1.95,.825],[2.2,.725],[2.29,.645]],
 x7:[[-2.29,.36],[-2.0,.52],[-1.68,.58],[-1.3,.64],[-1.0,.70],[-.5,.745],[.5,.745],[.75,.72],[.85,.62],[1.0,.40],[1.6,.38],[2.29,.30]],
 y7:[[-2.29,.875],[-2.0,.97],[-1.68,1.02],[-1.3,1.06],[-1.0,1.01],[-.5,.955],[.5,.93],[.75,.935],[.85,.938],[1.0,.925],[1.4,.905],[1.95,.82],[2.2,.725],[2.29,.64]],
 x8:[[-2.29,.24],[-2.0,.38],[-1.68,.44],[-1.3,.48],[-1.0,.50],[-.6,.525],[0,.535],[.3,.55],[.6,.60],[.80,.65],[.88,.45],[1.0,.18],[2.29,.16]],
 d8:[[-2.29,.012],[-1.9,.02],[-1.5,.04],[-1.0,.055],[.75,.055],[.86,.012],[1.0,.004],[2.29,.004]],
 yTop:[[-2.29,.885],[-2.178,.988],[-2.013,1.047],[-1.683,1.083],[-1.485,1.135],[-1.221,1.209],[-.891,1.297],[-.561,1.349],[-.231,1.356],[-.033,1.341],[.198,1.29],[.495,1.113],[.792,.943],[.957,.936],[1.287,.914],[1.617,.877],[1.947,.803],[2.211,.708],[2.29,.64]]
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
 const glass='#18242e',frame='#101418',dark='#07090b',carbon='#1b1f24',chrome='#c5ccd1';
 const stripe=wide?'#14181d':luminance(base)>.62?'#1d2228':'#eef0ef';
 // --- Greenhouse.
 decal.top(m,[[-.70,.80],[-.4,.86],[0,.88],[.4,.86],[.70,.80],[.66,.70],[.58,.30],[.55,.18],[-.55,.18],[-.58,.30],[-.66,.70]],'trim',frame,.0012);
 decal.top(m,[[-.65,.79],[.65,.79],[.62,.70],[.545,.31],[.515,.21],[-.515,.21],[-.545,.31],[-.62,.70]],'glass',glass,.0022);
 for(const s of [-1,1]){
  decal.side(m,s,[[.70,.905],[.47,1.06],[.20,1.205],[-.30,1.245],[-.70,1.228],[-.98,1.14],[-1.20,1.025],[-1.10,.985],[-.50,.94],[.20,.915]],'trim',frame,.0012);
  decal.side(m,s,[[.64,.925],[.45,1.055],[.20,1.185],[-.27,1.222],[-.33,.952],[.20,.932]],'glass',glass,.0022);
  decal.side(m,s,[[-.37,1.222],[-.70,1.208],[-.95,1.13],[-1.12,1.03],[-1.03,1.0],[-.60,.965],[-.37,.955]],'glass',glass,.0022);
  // Shut lines, handle, sculpted side character line and the wing vent.
  surfaceLine(m,[[s*3,.92,.86],[s*3,.60,.90],[s*3,.30,.88],[s*3,.15,.84]],.006,'seam','#2c343b',0,.001);
  surfaceLine(m,[[s*3,.95,-.48],[s*3,.65,-.55],[s*3,.30,-.52],[s*3,.15,-.45]],.006,'seam','#2c343b',0,.001);
  surfaceLine(m,[[s*3,.16,-.45],[s*3,.15,.84]],.006,'seam','#2c343b',0,.001);
  decal.side(m,s,[[-.22,.80],[-.40,.80],[-.40,.818],[-.22,.818]],'metal','#8b949b',.0014);
  surfaceLine(m,[[s*3,.68,1.10],[s*3,.70,.40],[s*3,.72,-.30],[s*3,.76,-.85]],.010,'seam',undefined,0,.001);
  decal.side(m,s,[[.98,.70],[.88,.68],[.86,.50],[.95,.48],[1.0,.56]],'grille',dark,.0016);
  decal.side(m,s,[[2.18,.50],[2.08,.50],[2.08,.53],[2.18,.53]],'head','#e8a43a',.0016);
  decal.side(m,s,[[-2.12,.60],[-2.22,.60],[-2.22,.625],[-2.12,.625]],'tail','#a82230',.0016);
  // Rocker: black skirt with twin contrast stripes.
  decal.side(m,s,[[1.0,.10],[-.86,.10],[-.86,.20],[1.0,.20]],'trim',wide?carbon:'#15191d',.0012);
  if(!wide)for(const y of [.235,.27])decal.side(m,s,[[1.0,y-.009],[-.86,y-.009],[-.86,y+.009],[1.0,y+.009]],'accent',stripe,.0016);
  doorMirror(m,s,[s*sideX(sec,.62,.93),.93,.62],{reach:.12,w:.20,h:.10,lift:.05,stalk:frame,color:wide?carbon:undefined});
 }
 // --- Stripes over hood, roof and deck (two wide bands with a body-colour gap).
 for(const s of [-1,1]){const a=.045,b=.27,zs=[[2.27,0],[1.95,0],[.80,0]];
  decal.top(m,[[s*a,2.29],[s*b,2.29],[s*b,.80],[s*a,.80]],'accent',stripe,.0015);
  decal.top(m,[[s*a,.15],[s*b*.92,.15],[s*b*.92,-.92],[s*a,-.92]],'accent',stripe,.0028);
  decal.top(m,[[s*a,-1.66],[s*b,-1.66],[s*b,-2.21],[s*a,-2.21]],'accent',stripe,.0015);
  decal.rear(m,[[s*a,.88],[s*b,.88],[s*b,.98],[s*a,.98]],'accent',stripe,.0015);
 }
 // --- Hood: central heat extractor with blades, two side vents, power-dome lines.
 decal.top(m,roundRect(0,1.62,.62,.52,.05),'grille',dark,.0034);
 for(let j=0;j<9;j++){const z=1.40+j*.052;decal.top(m,[[-.29,z],[.29,z],[.29,z+.018],[-.29,z+.018]],'trim','#2a3138',.0042);}
 for(const s of [-1,1]){decal.top(m,[[s*.42,1.50],[s*.62,1.42],[s*.64,1.56],[s*.44,1.62]],'grille',dark,.0024);surfaceLine(m,[[s*.38,3,1.0],[s*.40,3,2.0]],.006,'seam','#2c343b',1,.0012);}
 // --- Front (bold, game-readable): big trapezoid grille, wide headlights with tri-bar DRLs, large intakes.
 decal.front(m,[[-.60,.36],[.60,.36],[.54,.67],[-.54,.67]],'trim',frame,.0012);
 decal.front(m,[[-.56,.39],[.56,.39],[.51,.645],[-.51,.645]],'grille',dark,.0018);
 for(let j=0;j<7;j++){const y=.42+j*.032;decal.front(m,[[-.53+j*.004,y],[.53-j*.004,y],[.53-j*.004,y+.009],[-.53+j*.004,y+.009]],'trim','#262d34',.0026);}
 decal.front(m,[[-.70,.13],[.70,.13],[.62,.335],[-.62,.335]],'grille',dark,.0016);
 decal.front(m,[[-.92,.10],[.92,.10],[.90,.16],[-.90,.16]],'trim',carbon,.0014);
 decal.front(m,[[-.21,.21],[.21,.21],[.21,.305],[-.21,.305]],'plate','#e2e3dc',.0024);
 livery.front=livery.front||((m,text,xc,yc,h,col,off,o)=>{for(const q of textQuads(text,h,o))decal.front(m,q.map(([a,b])=>[xc-a,yc+b]),'accent',col,off);});
 livery.front(m,'GT 500',0,.257,.045,'#2a2f35',.0034,{wide:1.1,weight:.16});
 for(const s of [-1,1]){
  decal.front(m,[[s*.52,.545],[s*.92,.58],[s*.88,.715],[s*.55,.69]],'trim',frame,.0016);
  decal.front(m,[[s*.56,.57],[s*.89,.598],[s*.86,.70],[s*.58,.678]],'glass','#2a3a47',.0024);
  decal.front(m,roundRect(s*.80,.635,.11,.075,.03),'metal','#aeb8c0',.003);
  for(let j=0;j<3;j++){const x=s*(.60+j*.055);decal.front(m,[[x-.016,.585],[x+.016,.588],[x+.016,.675],[x-.016,.672]],'head','#f2f8ff',.0034);}
  decal.front(m,[[s*.66,.14],[s*.92,.17],[s*.92,.40],[s*.70,.42]],'trim',frame,.0014);
  decal.front(m,[[s*.69,.17],[s*.89,.19],[s*.89,.38],[s*.72,.395]],'grille',dark,.0020);
  decal.front(m,[[s*.70,.405],[s*.88,.39],[s*.88,.41],[s*.70,.425]],'head','#e8a43a',.0026);
 }
 // --- Rear (bold): full-width gloss tail panel, tall tri-bar lamps, deep diffuser, big quad tips.
 decal.rear(m,[[-.90,.60],[.90,.60],[.86,.86],[-.86,.86]],'trim','#0f1317',.0016);
 for(const s of [-1,1])for(let j=0;j<3;j++){const x=s*(.50+j*.115);decal.rear(m,[[x-.035,.645],[x+.035,.645],[x+.035,.815],[x-.035,.815]],'tail',undefined,.0030);decal.rear(m,[[x-.035,.645],[x+.035,.645],[x+.035,.66],[x-.035,.66]],'tail','#ff6b6b',.0036);}
 decal.rear(m,[[-.95,.17],[.95,.17],[.93,.47],[.32,.47],[.25,.40],[-.25,.40],[-.32,.47],[-.93,.47]],'trim',carbon,.0014);
 decal.rear(m,roundRect(0,.47,.42,.115,.02),'plate','#d9dacd',.0022);
 livery.rear(m,'GT 500',0,.47,.05,'#2a2f35',.0032,{wide:1.1,weight:.16});
 for(const s of [-1,1]){decal.rear(m,[[s*.86,.52],[s*.94,.52],[s*.94,.545],[s*.86,.545]],'tail','#a82230',.0024);for(const x of [.58,.74])exhaustTip(m,s*x,.29,-half+.035,.062,.11,detail);}
 rearWing(m,{span:wide?.84:.78,z0:-2.22,z1:-1.90,y:1.14,t:.035,col:wide?carbon:'#16191d',posts:[-.40,.40],base:(x,z)=>topY(sec,z,x),plate:wide?carbon:'#16191d'});
 // --- Front splitter and (widebody) carbon skirts / flares.
 box(m,0,.10,half-.15,1.46,.02,.20,'trim',carbon);
 if(wide)for(const s of [-1,1])for(const [z,r]of [[zF,.42],[zR,.43]]){const pts=[];for(let j=0;j<=14;j++){const a=-PI/2+j/14*PI;pts.push([z+Math.sin(a)*r,.345+Math.cos(a)*r]);}const inner=pts.map(([zz,y])=>[z+(zz-z)*.93,.345+(y-.345)*.93]).reverse();decal.side(m,s,[...pts,...inner],'trim',carbon,.0018);}
 // --- Wheels: five split-spoke forged black rims, red Brembo calipers.
 const wheel={spokes:5,twin:true,twinGap:.13,twinSpread:-.04,spokeW:[.016,.012],spokeD:.036,dish:.05,hub:.07,barrel:'#15181b',spoke:'#17191c',face:'#2b3036',caliper:'#c21f2c',cap:'#2b3036',lip:'#2b3036'};
 const tw=wide?.02:0;for(const s of [-1,1]){
  wheelSet(m,{...wheel,side:s,x:s*(.80+tw),z:zF,R:.345,width:.305,rim:.254,disc:.205,caliperA:-PI/2-.3},detail);
  wheelSet(m,{...wheel,side:s,x:s*(.815+tw),z:zR,R:.349,width:.315,rim:.254,disc:.19,caliperA:PI/2+.3},detail);}
 mountSurfaces(m,[body]);delete m.decalSkin;m.bounds={min:[-1.1,0,-half-.05],max:[1.1,1.36,half+.05]};return m;
}
