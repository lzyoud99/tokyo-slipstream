
/* ---------------------------------------------------------------------------
 * Fleet generator: turns side-photo measurements into section tables.
 * P (photo px, any orientation): tipF/tipR/axF/axR x, ground y, roofY,
 *   top:[[x,y]...] centreline silhouette, belt:[[x,y]...] glass base line,
 *   shoulder:[[x,y]...] wing/shoulder crest, ws/roofF/roofR/rw x of windscreen
 *   base, roof front, roof rear and rear-glass base.
 * D (metres): L, H, wb, Wf, Wr (max half widths front/rear), waist, roof
 *   (roof half width), aBase, cBase, beltIn, crestIn, hood (hood edge
 *   fraction), floor, sill, noseBottom, tailBottom, yw, fr/rr (plan corner
 *   lengths), tipF/tipR plan fractions, wheels:[{R,width,rim,x}] f/r, archGap.
 * Lengths: official wheelbase; overall length ~4% under official (the
 * user's preferred compact proportion) split front/rear as in the photo.
 * ------------------------------------------------------------------------- */
function fleetSpec(P,D){
 const ohF=Math.abs(P.axF-P.tipF),ohR=Math.abs(P.tipR-P.axR),oh=D.L-D.wb,fOH=oh*ohF/(ohF+ohR),rOH=oh-fOH,half=D.L/2,zF=half-fOH,zR=zF-D.wb;
 const zx=x=>{const s=Math.sign(P.tipR-P.tipF),t=(x-P.tipF)*s;const a=0,b=Math.abs(P.axF-P.tipF),c=Math.abs(P.axR-P.tipF),d=Math.abs(P.tipR-P.tipF);
  if(t<=b)return half-(t/b)*fOH;if(t<=c)return zF-(t-b)/(c-b)*D.wb;return zR-(t-c)/(d-c)*rOH;};
 const sv=D.H/(P.ground-P.roofY),yy=y=>(P.ground-y)*sv,pts=a=>a.map(([x,y])=>[zx(x),yy(y)]).sort((p,q)=>p[0]-q[0]);
 const top=pts(P.top),belt=pts(P.belt),shoulder=pts(P.shoulder),ws=zx(P.ws),rw=zx(P.rw),roofF=zx(P.roofF),roofR=zx(P.roofR),prof=curvedProfile;
 const yTopT=z=>prof(top,z),beltT=z=>prof(belt,z),shT=z=>prof(shoulder,z);
 const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
 const cb=D.cabBlend??.14,cab=z=>smooth((ws+cb-z)/cb)*smooth((z-rw+cb)/cb); // 1 inside the glasshouse
 const plan=z=>{const fr=D.fr,rr=D.rr;let k=1;if(z>half-fr){const t=(z-(half-fr))/fr;k=mix(1,D.tipF,Math.pow(t,D.pf||2.2));}else if(z<-half+rr){const t=((-half+rr)-z)/rr;k=mix(1,D.tipR,Math.pow(t,D.pr||2.2));}
  const base=mix(D.Wr,D.Wf,smooth((z-zR)/(zF-zR)));const waist=1-D.waist*Math.exp(-Math.pow((z-(zF+zR)/2)/((zF-zR)*.28),2));return base*waist*k;};
 const roofHalf=z=>{const pts=[[rw,D.cBase],[roofR,D.roof-.01],[(roofF+roofR)/2,D.roof],[roofF,D.roof+.01],[ws,D.aBase]].sort((a,b)=>a[0]-b[0]);return curvedProfile(pts,clamp(z,rw,ws));};
 const S={l:D.L,flatFront:!!D.flatFront,angular:!!D.angular,crease:D.angular?.94:undefined,archShape:D.archShape,endRound:D.endRound||.05,endRoundRear:D.endRoundRear||.06,zF,zR,
  arches:[{z:zF,y:D.wheels[0].R,r:D.wheels[0].R+(D.archGap||.045),wall:D.wall||.6},{z:zR,y:D.wheels[1].R,r:D.wheels[1].R+(D.archGap||.045),wall:D.wall||.6}],
  W:plan,
  yb:z=>z>half-.35?mix(D.floor,D.noseBottom,smooth((z-(half-.35))/.35)):z<-half+.35?mix(D.floor,D.tailBottom,smooth(((-half+.35)-z)/.35)):D.floor,
  ys:z=>z>half-.35?mix(D.sill,D.noseBottom+.06,smooth((z-(half-.35))/.35)):z<-half+.35?mix(D.sill,D.tailBottom+.07,smooth(((-half+.35)-z)/.35)):D.sill,
  yw:z=>typeof D.yw==='number'?D.yw:curvedProfile(D.yw,z),
  yc:z=>shT(z),
  xc:z=>plan(z)-mix(D.crestInH??.10,D.crestIn,cab(z)),
  x6:z=>mix(plan(z)*(D.hood??.62),plan(z)-D.crestIn-.025,cab(z)),
  y6:z=>mix(mix(shT(z),yTopT(z),.45),shT(z)+.012,cab(z)),
  x7:z=>mix(plan(z)*(D.hood??.62)*.6,plan(z)-D.beltIn,cab(z)),
  y7:z=>mix(yTopT(z)-.006,Math.max(beltT(z),shT(z)+.018),cab(z)),
  x8:z=>mix(.18,roofHalf(z),cab(z)),
  d8:z=>mix(.004,D.roofDrop??.05,cab(z)),
  yTop:yTopT,counts:D.counts};
 S.map={zx,yy,ws,rw,roofF,roofR,zF,zR,half};return S;
}
// Shared builder for generated bodies: skin, glass from the DLO, wheels and a details callback.
function buildGenerated(o,paint,ed,detail){
 const S=o.spec,L=S.l,half=L/2,m={id:o.id,variantId:o.variantId||o.id,name:o.name,l:L,w:o.w,h:o.h,paint:o.paint||paint,edition:ed,cabin:o.cabin,parts:[]};
 const body=skinBody(m,S,detail),sec=m.section;
 const ctx={m,S,sec,half,zF:S.zF,zR:S.zR,detail,glass:'#18242e',frame:'#101418',dark:'#07090b',carbon:'#1b1f24',ed};
 if(o.dlo)for(const s of [-1,1]){decal.side(m,s,o.dlo.frame,'trim',ctx.frame,.0012);for(const g of o.dlo.glass)decal.side(m,s,g,'glass',ctx.glass,.0022);}
 if(o.windscreen){decal.top(m,o.windscreen.frame,'trim',ctx.frame,.0012);decal.top(m,o.windscreen.glass,'glass',ctx.glass,.0022);}
 if(o.rearGlass){decal.top(m,o.rearGlass.frame,'trim',ctx.frame,.0012);decal.top(m,o.rearGlass.glass,'glass',ctx.glass,.0022);}
 o.details&&o.details(ctx);
 for(const s of [-1,1])for(const [i,z]of [[0,S.zF],[1,S.zR]]){const w=o.wheels[i];wheelSet(m,{...o.wheelStyle,...w,side:s,x:s*w.x,z},detail);}
 if(o.endFacing)m.endFacing=o.endFacing;mountSurfaces(m,[body]);delete m.endFacing;delete m.decalSkin;m.bounds={min:[-o.w/2-.1,0,-half-.25],max:[o.w/2+.1,o.h+.15,half+.15]};return m;
}
// Glass derived from the generated glasshouse: DLO from photo px, screens from the spec.
function autoGlass(S,P,D){
 const M=S.map,px=a=>a.map(([x,y])=>[M.zx(x),M.yy(y)]),r=D.roof,a=D.aBase,c=D.cBase;
 return {dlo:P.dlo?{frame:px(P.dlo),glass:P.glass.map(px)}:null,
  windscreen:{frame:[[-a,M.ws+.02],[0,M.ws+.06],[a,M.ws+.02],[r+.012,M.roofF-.01],[-r-.012,M.roofF-.01]],glass:[[-a+.04,M.ws+.01],[a-.04,M.ws+.01],[r-.02,M.roofF+.005],[-r+.02,M.roofF+.005]]},
  rearGlass:D.noRearGlass?null:{frame:[[-r+.01,M.roofR+.01],[r-.01,M.roofR+.01],[c,M.rw+.02],[-c,M.rw+.02]],glass:[[-r+.04,M.roofR-.01],[r-.04,M.roofR-.01],[c-.035,M.rw+.05],[-c+.035,M.rw+.05]]}};
}
const sidePx=(S,pts)=>pts.map(([x,y])=>[S.map.zx(x),S.map.yy(y)]);
// Metre-based profile (distance d from the front tip, height h) for cars measured from
// dimensions rather than a photo; converted to the photo-px form fleetSpec expects.
function fleetSpecM(PM,D){
 const k=1000,X=d=>d*k,Y=h=>k*3-h*k,conv=a=>a.map(([d,h])=>[X(d),Y(h)]);
 const P={tipF:0,tipR:X(D.L),axF:X(PM.fOH),axR:X(PM.fOH+D.wb),ground:k*3,roofY:Y(D.H),top:conv(PM.top),belt:conv(PM.belt),shoulder:conv(PM.shoulder),ws:X(PM.ws),roofF:X(PM.roofF),roofR:X(PM.roofR),rw:X(PM.rw),
  dlo:PM.dlo?conv(PM.dlo):null,glass:(PM.glass||[]).map(conv)};
 const S=fleetSpec(P,D);S.P=P;S.map.zm=d=>S.map.zx(d*k);return S;
}
const pairF=(m,poly,mat,col,off)=>{for(const s of [-1,1])decal.front(m,poly.map(([x,y])=>[s*x,y]),mat,col,off);};
const pairR=(m,poly,mat,col,off)=>{for(const s of [-1,1])decal.rear(m,poly.map(([x,y])=>[s*x,y]),mat,col,off);};
const sides=(m,poly,mat,col,off)=>{for(const s of [-1,1])decal.side(m,s,poly,mat,col,off);};
function stdBody(c,o){
 const {m,sec,frame,carbon}=c;
 for(const s of [-1,1]){
  for(const z of o.cuts||[])surfaceLine(m,[[s*3,o.cutTop??.9,z],[s*3,.55,z+.03],[s*3,(o.sillTop??.24),z-.02]],.006,'seam','#2c343b',0,.001);
  if(o.handle)decal.side(m,s,[[o.handle[0],o.handle[1]],[o.handle[0]-.18,o.handle[1]],[o.handle[0]-.18,o.handle[1]+.018],[o.handle[0],o.handle[1]+.018]],'metal','#8b949b',.0014);
  if(o.sill)decal.side(m,s,[[o.sill[0],o.sill[2]],[o.sill[1],o.sill[2]],[o.sill[1],o.sill[3]],[o.sill[0],o.sill[3]]],'trim',o.sillCol||carbon,.0012);
  if(o.mirror){const z=o.mirror[0],y=c.S.y7(z)-.03,x=Math.max(sideX(sec,z,y),c.S.x7(z)+.03);doorMirror(m,s,[s*x,y,z],{reach:o.mirror[2]||.12,w:o.mirror[3]||.19,h:o.mirror[4]||.10,lift:.05,stalk:frame,color:o.mirrorCol,detail:c.detail});}
 }
}
// Open cockpit: dark tub seen from above, seats, a raked windscreen in a frame.
function openCockpit(c,o){
 const {m,sec,frame}=c,st=m.parts.length,y=z=>topY(sec,z,0);
 decal.top(m,roundRect(0,(o.z0+o.z1)/2,o.x*2,o.z0-o.z1,.10,4),'trim','#15181c',.002);
 for(const s of o.seats||[-1,1]){const x=s*o.seatX,zb=o.z1+.12,yb=o.floorY;box(m,x,yb+.02,zb+.20,.44,.14,.42,'trim','#1f2328');box(m,x,yb+.12,zb+.02,.42,.46,.10,'trim','#1f2328');box(m,x,yb+.58,zb,.22,.12,.08,'trim','#1f2328');}
 if(o.wheel)box(m,-o.seatX,o.floorY+.30,o.z0-.25,.32,.28,.04,'trim','#111417');
 const yb=y(o.screen.z)-.01,zt=o.screen.z-o.screen.h/Math.tan(o.screen.rake),yt=yb+o.screen.h,hw=o.screen.w,hwt=hw-.06;
 patch(m,[[-hw,yb,o.screen.z],[hw,yb,o.screen.z],[hwt,yt,zt],[-hwt,yt,zt]],'glass');m.parts[m.parts.length-1].faces[0].color='#2a4050';
 patch(m,[[-hwt,yt,zt],[hwt,yt,zt],[hw,yb,o.screen.z],[-hw,yb,o.screen.z]],'glass');m.parts[m.parts.length-1].faces[0].color='#2a4050';
 for(const s of [-1,1])beam(m,[s*hw,yb,o.screen.z],[s*hwt,yt,zt],.022,'trim',o.frameCol||frame);beam(m,[-hwt,yt,zt],[hwt,yt,zt],.022,'trim',o.frameCol||frame);
 if(o.hoops)for(const s of [-1,1]){const x=s*o.seatX,z=o.z1+.02;beam(m,[x-.18,y(z),z],[x-.14,y(z)+.32,z],.03,'metal','#8f979d');beam(m,[x+.18,y(z),z],[x+.14,y(z)+.32,z],.03,'metal','#8f979d');beam(m,[x-.14,y(z)+.32,z],[x+.14,y(z)+.32,z],.03,'metal','#8f979d');}
 if(o.tonneau)box(m,0,y(o.tonneau)+.05,o.tonneau,o.x*1.8,.10,.18,'trim','#202428');
}

// Photo-pixel measurements -> metre profile. Horizontal mapping is piecewise between
// the measured tips and axles so the target overhangs/wheelbase are exact.
function pxPM(c,L){
 const s=Math.sign(c.axR-c.axF),a=Math.abs(c.axF-c.x0),b=Math.abs(c.axR-c.x0),e=Math.abs(c.x1-c.x0);
 const d=x=>{const t=(x-c.x0)*s;return t<=a?t/a*c.fOH:t<=b?c.fOH+(t-a)/(b-a)*c.wb:c.fOH+c.wb+(t-b)/(e-b)*c.rOH;};
 const h=y=>(c.ground-y)*c.kv,P=a=>a.map(([x,y])=>[d(x),h(y)]),srt=a=>{const r=P(a).sort((p,q)=>p[0]-q[0]);for(let i=1;i<r.length;i++)if(r[i][0]<=r[i-1][0]+1e-4)r[i][0]=r[i-1][0]+1e-3;return r;};
 return {fOH:c.fOH,top:srt(L.top),belt:srt(L.belt),shoulder:srt(L.shoulder),ws:d(L.ws),roofF:d(L.roofF),roofR:d(L.roofR),rw:d(L.rw),dlo:L.dlo?P(L.dlo):null,glass:(L.glass||[]).map(P),d,h};
}
// Airfoil wing: inverted section, gurney flap, shaped end plates and swan-neck or post mounts.
function wing2(m,o){
 const st=m.parts.length,c=o.chord,t=o.thick??.045,sp=o.span,zl=o.z,y0=o.y,col=o.col;
 const sec=[[0,0],[.06,.018],[.3,.028],[.7,.034],[1,.05],[1,.032],[.7,-.002],[.3,-.03],[.06,-.025]].map(([u,v])=>[zl-u*c,y0+v/.06*t]);
 const v=[...sec.map(([z,y])=>[-sp,y,z]),...sec.map(([z,y])=>[sp,y,z])],n=sec.length,f=[];
 for(let j=0;j<n;j++){const k=(j+1)%n;f.push([j,k,n+k,n+j]);}f.push(Array.from({length:n},(_,j)=>n-1-j),Array.from({length:n},(_,j)=>n+j));
 const p={v,faces:f.map(i=>({i,material:'trim',color:col})),closed:true,material:'trim'};orientSolid(p);m.parts.push(p);
 box(m,0,y0+t*.83+.012,zl-c+.004,sp*2,.024,.008,'trim',o.gurney||col);
 if(o.plates)for(const s of [-1,1]){const P=o.plates,x=s*(sp+.008),pts=[[zl+.04,y0-P.below],[zl+.06,y0+P.above*.6],[zl-.02,y0+P.above],[zl-c-.03,y0+P.above],[zl-c-.05,y0-P.below*.4],[zl-c*.4,y0-P.below]];panel(m,pts.map(([z,y])=>[x,y,z]),.012,'trim');m.parts[m.parts.length-1].faces.forEach(q=>q.color=P.col||col);}
 for(const x of o.mounts||[]){const zb=o.mountZ??(zl-c*.5),yb=o.base(x,zb)-.02,mc=o.mountCol||col;
  if(o.swan){const yt=y0+t*.9;panel(m,[[zb+.07,yb],[zb-.05,yb],[zl-c-.02,yt+.05],[zl-c*.45,yt+.10],[zl-c*.25,yt+.06],[zl-c*.25,yt],[zl-c*.55,yt+.02],[zb+.02,yb+.10]].map(([z,y])=>[x,y,z]),.02,'trim');}
  else panel(m,[[zb+.06,yb],[zb-.06,yb],[zl-c*.62,y0-t*.4],[zl-c*.2,y0-t*.4]].map(([z,y])=>[x,y,z]),.02,'trim');
  m.parts[m.parts.length-1].faces.forEach(q=>q.color=mc);}
 for(const q of m.parts.slice(st))q.component='rearWing';
}
// Recessed opening: a dark back plate with body-colour lips that stand proud so the
// opening reads as a real cavity (front grille, lamp buckets).
function recessFront(m,sec,half,o){
 const st=m.parts.length,{x0,x1,y0,y1,depth,lip}=o,zf=z=>z;
 // back plate
 box(m,(x0+x1)/2,y0,o.z-depth,x1-x0,y1-y0,.01,'grille',o.back||'#07090b');
 // lips: top brow, bottom sill and the two cheeks, each a solid pushed forward of the plate
 const L=lip??.035,cz=o.z-depth/2,col=o.col;
 box(m,(x0+x1)/2,y1,cz,x1-x0+2*L,L,depth,'paint',col);box(m,(x0+x1)/2,y0-L,cz,x1-x0+2*L,L,depth,'paint',col);
 for(const x of [x0-L/2,x1+L/2])box(m,x,y0-L,cz,L,y1-y0+2*L,depth,'paint',col);
 for(const p of m.parts.slice(st))p.component='recess';
}
