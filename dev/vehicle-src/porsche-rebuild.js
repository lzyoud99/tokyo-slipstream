/* ============================================================================
 * 2026-11 rebuild: measured section lofting, "over the hill" style.
 * Each body is lofted from cross-sections whose control points are read from
 * z-tables measured on the reference photos and published dimensions. Every
 * station evaluates the same ordered control points, so feature lines keep one
 * ring index along the car, and faces take their colour from their segment.
 * Clean colour-blocked panels, crisp graphic lights/openings and chunky,
 * readable wheels carry the stylised look; proportions come first.
 * ========================================================================== */
function crc(p0,p1,p2,p3,t){
 // Centripetal Catmull-Rom: no loops or overshoot between unevenly spaced points.
 const d=(a,b)=>Math.max(1e-4,Math.sqrt(Math.hypot(b[0]-a[0],b[1]-a[1]))),t1=d(p0,p1),t2=t1+d(p1,p2),t3=t2+d(p2,p3),tt=mix(t1,t2,t);
 const L=(a,b,ta,tb)=>a.map((v,i)=>((tb-tt)*v+(tt-ta)*b[i])/(tb-ta));
 const A1=L(p0,p1,0,t1),A2=L(p1,p2,t1,t2),A3=L(p2,p3,t2,t3);return L(L(A1,A2,0,t2),L(A2,A3,t1,t3),t1,t2);
}
function linearChain(points,counts){const out=[];for(let i=0;i<points.length-1;i++){const c=counts[i];for(let j=0;j<c;j++)out.push(points[i].map((v,k)=>mix(v,points[i+1][k],j/c)));}out.push(points[points.length-1].slice());return out;}
function chain(points,counts){
 const out=[],n=points.length;
 for(let i=0;i<n-1;i++){const p1=points[i],p2=points[i+1],p0=i?points[i-1]:p1.map((v,k)=>2*v-p2[k]),p3=i<n-2?points[i+2]:p2.map((v,k)=>2*v-p1[k]),c=counts[i];
  for(let j=0;j<c;j++)out.push(crc(p0,p1,p2,p3,j/c));}
 out.push(points[n-1].slice());return out;
}
const lookup=t=>typeof t==='function'?t:z=>curvedProfile(t,z);
function newell(v,ids){const n=[0,0,0];for(let j=0;j<ids.length;j++){const a=v[ids[j]],b=v[ids[(j+1)%ids.length]];n[0]+=(a[1]-b[1])*(a[2]+b[2]);n[1]+=(a[2]-b[2])*(a[0]+b[0]);n[2]+=(a[0]-b[0])*(a[1]+b[1]);}return norm(n);}
function orientSolid(part){
 let volume=0;for(const f of part.faces)for(let j=1;j<f.i.length-1;j++)volume+=dot(part.v[f.i[0]],cross(part.v[f.i[j]],part.v[f.i[j+1]]))/6;
 if(volume<0)for(const f of part.faces)f.i.reverse();
 for(const f of part.faces)f.normal=newell(part.v,f.i);
}
// Section spec -> z => {pts,tags}. Control points, right half, bottom centre to top centre:
// floor, well floor, well top, sill, max width, upper side, crest, inner shoulder,
// glass base / hood, roof edge / hood, roof mid, roof centre.
function sectionFn(S,detail){
 const W=lookup(S.W),yb=lookup(S.yb),ys=lookup(S.ys),yw=lookup(S.yw),yc=lookup(S.yc),xc=lookup(S.xc),x6=lookup(S.x6),y6=lookup(S.y6),x7=lookup(S.x7),y7=lookup(S.y7),x8=lookup(S.x8),d8=lookup(S.d8),yTop=lookup(S.yTop);
 const q=detail===0?.3:detail===1?.55:1,counts=(S.counts||[5,4,4,4,3,6,4,4]).map(n=>Math.max(1,Math.round(n*q)));
 const tags=['under','well','well',...Array(counts.reduce((a,b)=>a+b,0)).fill('paint')],half=S.l/2;
 return z=>{
  const w=W(z),top=yTop(z),floor=yb(z),sill=ys(z);let arch=-Infinity,wall=w*.62;
  for(const a of S.arches){const dz=z-a.z;if(Math.abs(dz)<a.r){const y=S.archShape==='hex'?a.y+a.r*.97*Math.min(1,(a.r-Math.abs(dz))/(a.r*.42)):a.y+Math.sqrt(a.r*a.r-dz*dz);if(y>arch){arch=y;wall=a.wall;}}}
  const inArch=arch>sill+.004,c2=[w*.955,inArch?arch:sill],c1=inArch?[wall,arch]:[w*.80,floor+.003],c1a=inArch?[wall,floor]:[w*.80,floor];
  const c3=[w,yw(z)],c5=[Math.min(xc(z),w*.995),yc(z)],c4=[mix(w,c5[0],.22),mix(c3[1],c5[1],.6)];
  for(const [a,b]of [[c2,c3],[c3,c4],[c4,c5]])b[1]=Math.max(b[1],a[1]+.012);
  const c6=[Math.min(x6(z),c5[0]-.006),y6(z)],c7=[Math.min(x7(z),c6[0]-.006),y7(z)],c8=[Math.min(x8(z),c7[0]-.006),top-d8(z)],c9=[c8[0]*.52,top-d8(z)*.22],c10=[0,top];
  let pts=[[0,floor],c1a,c1,...(S.angular?linearChain([c2,c3,c4,c5,c6,c7,c8,c9,c10],counts):chain([c2,c3,c4,c5,c6,c7,c8,c9,c10],counts))];
  // Ends roll over in a short radius, so no flat cut-off cap shows.
  const re=z<0?(S.endRoundRear||S.endRound||.05):(S.endRound||.05),e=Math.abs(z)-(half-re);
  if(e>0&&!(S.flatFront&&z>0)){const t=Math.min(1,e/re),k=Math.max(.14,Math.sqrt(1-t*t)),mid=mix(floor,top,.46);pts=pts.map(([x,y])=>[x*k,mid+(y-mid)*mix(1,k,.9)]);}
  return {pts,tags};
 };
}
function stations(S,detail){
 const n=detail===0?22:detail===1?36:80,half=S.l/2,zs=[];
 for(let i=0;i<=n;i++){const s=i/n;zs.push(-half+S.l*(s-.5*Math.sin(2*PI*s)/(2*PI)));}
 for(const sign of [-1,1]){const re=sign<0?(S.endRoundRear||S.endRound||.05):(S.endRound||.05);for(const a of [.25,.5,.7,.85,.95])zs.push(sign*(half-re*(1-Math.cos(a*PI/2))));}
 for(const a of S.arches)for(const d of [-1,1]){zs.push(a.z+d*a.r*.995,a.z+d*a.r*1.012);if(detail>0)for(let j=1;j<6;j++)zs.push(a.z+d*a.r*Math.sin(j/6*PI/2));}
 return [...new Set(zs.map(z=>Math.round(clamp(z,-half,half)*1e5)/1e5))].sort((a,b)=>a-b);
}
const BODY_TAGS={under:['trim','#11161a'],well:['trim','#0b0f12'],cap:['paint']};
function skinBody(m,S,detail,proxy=false){
 const section=sectionFn(S,detail),zs=stations(S,proxy?Math.max(0,detail-1):detail),rings=zs.map(z=>({z,...section(z)}));
 const h=rings[0].pts.length,N=2*(h-1),v=[],faces=[],tags=[];
 for(const r of rings)for(let k=0;k<N;k++){const p=k<h?r.pts[k]:[-r.pts[N-k][0],r.pts[N-k][1]];v.push([p[0],p[1],r.z]);}
 for(let i=0;i<rings.length-1;i++)for(let k=0;k<N;k++){const a=i*N+k,b=i*N+(k+1)%N;faces.push([a,b,b+N,a+N]);tags.push(rings[i].tags[k<h-1?k:N-k-1]);}
 faces.push(Array.from({length:N},(_,k)=>N-1-k));tags.push('cap');faces.push(Array.from({length:N},(_,k)=>(rings.length-1)*N+k));tags.push('cap');
 const part={v,faces:faces.map((ids,j)=>{const [mat,color]=BODY_TAGS[tags[j]]||['paint'];return {i:ids,normal:[0,1,0],material:mat,color};}),closed:true,material:'paint',component:'body',crease:S.crease};
 orientSolid(part);part.faces=part.faces.filter(f=>Math.hypot(...f.normal)>.5);if(proxy)return part;m.parts.push(part);
 m.section=section;
 m.decalSkin=part;return part;
}
// Body queries for placing 3D parts exactly on the lofted skin.
function sideX(section,z,y){const p=section(z).pts;let best=0;for(let j=3;j<p.length-1;j++){const a=p[j],b=p[j+1];if((a[1]-y)*(b[1]-y)<=0&&a[1]!==b[1]){const x=mix(a[0],b[0],(y-a[1])/(b[1]-a[1]));best=Math.max(best,x);}}return best;}
function topY(section,z,x){x=Math.abs(x);const p=section(z).pts;let best=-Infinity;for(let j=3;j<p.length-1;j++){const a=p[j],b=p[j+1];if((a[0]-x)*(b[0]-x)<=0&&a[0]!==b[0])best=Math.max(best,mix(a[1],b[1],(x-a[0])/(b[0]-a[0])));}return best;}
// Revolve a closed (dx, r) profile around the x axis at a wheel centre.
function revolve(m,cx,cy,cz,profile,n,mat,color,colorOf){
 const k=profile.length,v=[],faces=[];
 for(let i=0;i<n;i++){const a=i/n*PI*2;for(const [dx,r]of profile)v.push([cx+dx,cy+Math.cos(a)*r,cz+Math.sin(a)*r]);}
 for(let i=0;i<n;i++)for(let j=0;j<k;j++)faces.push([i*k+j,((i+1)%n)*k+j,((i+1)%n)*k+(j+1)%k,i*k+(j+1)%k]);
 const part={v,faces:faces.map((ids,q)=>({i:ids,normal:[1,0,0],material:mat,color:colorOf?colorOf(q%k):color})),closed:true,material:mat};orientSolid(part);m.parts.push(part);return part;
}
// Tapered prism between two quads (8 vertices: near quad then far quad, same winding).
function prism8(m,pts,mat,color,faceColor){const part={v:pts,faces:[[0,1,2,3],[7,6,5,4],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]].map(i=>({i,normal:[0,1,0],material:mat,color})),closed:true,material:mat};orientSolid(part);if(faceColor)faceColor(part);m.parts.push(part);return part;}
function wheelSet(m,o,detail){
 // o: {side,x,z,R,width,rim,spokes,twin,spoke,face,barrel,caliper,disc,caliperA,dish,hub}
 const first=m.parts.length,n=detail===0?8:detail===1?14:28,s=o.side,w=o.width,R=o.R,rim=o.rim,hs=R-rim,X=o.x;
 // Tyre: rounded shoulders, a slight sidewall bulge and three tread grooves.
 const tread=[];const g=detail>1&&!o.slick?[-.22,0,.22]:[];let xs=[-.36,-.29,...g.flatMap(c=>[c-.03,c-.018,c+.018,c+.03]),.29,.36];
 for(const x of xs){const groove=g.some(c=>Math.abs(x-c)<.025);tread.push([x*w,groove?R-.011:R]);}
 const prof=[[-.44*w,rim+.004],[-.5*w,rim+.32*hs],[-.505*w,rim+.62*hs],[-.47*w,R-.13*hs],[-.42*w,R-.03],...tread,[.42*w,R-.03],[.47*w,R-.13*hs],[.505*w,rim+.62*hs],[.5*w,rim+.32*hs],[.44*w,rim+.004],[.30*w,rim-.006],[-.30*w,rim-.006]].map(([dx,r])=>[s*dx,r]);
 const sideIdx=new Set([0,1,2,3,prof.length-6,prof.length-5,prof.length-4,prof.length-3]);
 revolve(m,X,R,o.z,prof,n,'rubber',undefined,j=>sideIdx.has(j)?'#262c31':'#1a1f23');m.parts[m.parts.length-1].tire={center:[X,R,o.z],radius:R,width:w,rimRadius:rim};
 const out=X+s*w*.5,face=out-s*.012;
 // Barrel, polished outer lip and dark inner well.
 revolve(m,X,R,o.z,[[s*.40*w,rim-.002],[s*.40*w,rim*.90],[-s*.38*w,rim*.90],[-s*.38*w,rim-.002]].map(([dx,r])=>[dx,r]),n,'wheel',o.barrel);
 revolve(m,face,R,o.z,[[s*.012,rim+.016],[s*.012,rim-.006],[-s*.010,rim-.012],[-s*.016,rim+.010]],n,'metal',o.lip||'#c9ced2');
 // Brake disc and caliper behind the spokes.
 const dX=X+s*w*.14;revolve(m,dX,R,o.z,[[s*.014,o.disc],[s*.014,o.disc*.42],[-s*.014,o.disc*.42],[-s*.014,o.disc]],n,'brake','#5d656c');
 revolve(m,dX+s*.0145,R,o.z,[[s*.002,o.disc*.98],[s*.002,o.disc*.62],[-s*.001,o.disc*.62],[-s*.001,o.disc*.98]],n,'brake','#7b848b');
 {const a0=o.caliperA-.42,a1=o.caliperA+.42,cs=detail===0?3:7,ri=o.disc*.72,ro=o.disc*1.06,x0=dX-s*.03,x1=dX+s*.045,v=[],faces=[];
  for(let j=0;j<=cs;j++){const a=mix(a0,a1,j/cs);for(const [xx,r]of [[x0,ri],[x1,ri],[x1,ro],[x0,ro]])v.push([xx,R+Math.cos(a)*r,o.z+Math.sin(a)*r]);}
  for(let j=0;j<cs;j++)for(let k=0;k<4;k++)faces.push([j*4+k,j*4+(k+1)%4,(j+1)*4+(k+1)%4,(j+1)*4+k]);faces.push([3,2,1,0],[cs*4,cs*4+1,cs*4+2,cs*4+3]);
  const p={v,faces:faces.map(i=>({i,normal:[1,0,0],material:'paint',color:o.caliper})),closed:true,material:'paint'};orientSolid(p);m.parts.push(p);}
 // Spokes: dished from a recessed hub to the lip, machined faces over darker sides.
 const hubX=face-s*o.dish,hr=o.hub,arms=o.twin?o.spokes*2:o.spokes,tipR=rim*.97;
 for(let j=0;j<arms;j++){
  const base=o.twin?Math.floor(j/2)/o.spokes*PI*2+(j%2?1:-1)*o.twinGap:j/o.spokes*PI*2,tip=base+(o.twin?(j%2?1:-1)*o.twinSpread:0),hw0=o.spokeW[0],hw1=o.spokeW[1],dep=o.spokeD;
  const P=(x,r,a,off)=>[x,R+Math.cos(a)*r-Math.sin(a)*off,o.z+Math.sin(a)*r+Math.cos(a)*off];
  const near=[P(hubX,hr,base,-hw0),P(hubX,hr,base,hw0),P(hubX-s*dep,hr,base,hw0),P(hubX-s*dep,hr,base,-hw0)],far=[P(face,tipR,tip,-hw1),P(face,tipR,tip,hw1),P(face-s*dep*.8,tipR,tip,hw1),P(face-s*dep*.8,tipR,tip,-hw1)];
  prism8(m,[...near,...far],'wheel',o.spoke,p=>{for(const f of p.faces)if(f.normal[0]*s>.55)f.color=o.face;});
 }
 revolve(m,hubX,R,o.z,[[s*.004,hr*1.15],[-s*.03,hr*1.15],[-s*.03,0.001],[s*.004,0.001]],Math.max(8,n/2),'wheel',o.spoke);
 revolve(m,hubX+s*.012,R,o.z,[[s*.016,hr*.62],[-s*.01,hr*.62],[-s*.01,0.001],[s*.016,0.001]],6,'metal','#3b4248');
 revolve(m,hubX+s*.03,R,o.z,[[s*.002,hr*.30],[-s*.002,hr*.30],[-s*.002,0.001],[s*.002,0.001]],12,'metal',o.cap||'#c3a347');
 for(const p of m.parts.slice(first))p.component='wheel';
}
// Rounded rectangle / ellipse helpers for 2D graphics (u,v) in metres.
function roundRect(cx,cy,w,h,r,steps=4){const pts=[];r=Math.min(r,w/2,h/2);for(const [x,y,a0]of [[cx+w/2-r,cy+h/2-r,0],[cx-w/2+r,cy+h/2-r,PI/2],[cx-w/2+r,cy-h/2+r,PI],[cx+w/2-r,cy-h/2+r,PI*1.5]])for(let j=0;j<=steps;j++){const a=a0+j/steps*PI/2;pts.push([x+Math.cos(a)*r,y+Math.sin(a)*r]);}return pts;}
function ellipse(cx,cy,rx,ry,n=28,rot=0){const pts=[];for(let j=0;j<n;j++){const a=j/n*PI*2,x=Math.cos(a)*rx,y=Math.sin(a)*ry;pts.push([cx+x*Math.cos(rot)-y*Math.sin(rot),cy+x*Math.sin(rot)+y*Math.cos(rot)]);}return pts;}
function inset(poly,d){ // shrink a convex-ish polygon towards its centroid by d metres
 const c=poly.reduce((s,p)=>[s[0]+p[0],s[1]+p[1]],[0,0]).map(v=>v/poly.length);return poly.map(([x,y])=>{const dx=x-c[0],dy=y-c[1],l=Math.hypot(dx,dy)||1;return [x-dx/l*d,y-dy/l*d];});}
// Graphic decals clipped onto the skin: side (z,y) at x=side, top (x,z), front/rear (x,y).
const decal={
 side:(m,s,pts,mat,color,off=.0015)=>surfacePatch(m,pts.map(([z,y])=>[s*3,y,z]),mat,color,0,off),
 top:(m,pts,mat,color,off=.0015)=>surfacePatch(m,pts.map(([x,z])=>[x,3,z]),mat,color,1,off),
 front:(m,pts,mat,color,off=.0015)=>surfacePatch(m,pts.map(([x,y])=>[x,y,9]),mat,color,2,off),
 rear:(m,pts,mat,color,off=.0015)=>surfacePatch(m,pts.map(([x,y])=>[x,y,-9]),mat,color,2,off)
};
const mirrorX=pts=>pts.map(([x,y])=>[-x,y]).reverse();

// A lamp unit conforming to the lofted skin: bezel, domed lens, inner ring, LED points.
function surfaceFrame(sec,x,z){const e=.01,y=topY(sec,z,x),dx=(topY(sec,z,x+e)-topY(sec,z,x-e))/(2*e),dz=(topY(sec,z+e,x)-topY(sec,z-e,x))/(2*e);return {p:[x,y,z],n:norm([-dx,1,-dz])};}
function domeLamp(m,sec,o,detail){
 // o: {x,z,rx,rz,rot,dome,bezel,lens,ring,leds:[[u,v,r]],led}
 const first=m.parts.length,rings=detail===0?3:5,seg=detail===0?14:28,{n}=surfaceFrame(sec,o.x,o.z),cr=Math.cos(o.rot||0),sr=Math.sin(o.rot||0);
 const at=(u,v,lift)=>{const x=o.x+u*cr-v*sr,z=o.z+u*sr+v*cr,base=topY(sec,z,x);return [x+n[0]*lift,base+n[1]*lift,z+n[2]*lift];};
 const ell=(k,a)=>[Math.cos(a)*o.rx*k,Math.sin(a)*o.rz*k];
 // Bezel: a closed ring band sitting proud of the wing (omitted for distant traffic).
 if(detail>0){const v=[],faces=[];for(const [k,l]of [[1.10,-.006],[1.10,.010],[.97,.016],[.97,-.006]])for(let j=0;j<seg;j++){const [u,w]=ell(k,j/seg*PI*2);v.push(at(u,w,l));}
  for(let r=0;r<4;r++)for(let j=0;j<seg;j++)faces.push([r*seg+j,r*seg+(j+1)%seg,((r+1)%4)*seg+(j+1)%seg,((r+1)%4)*seg+j]);
  const p={v,faces:faces.map(i=>({i,material:'metal',color:o.bezel})),closed:true,material:'metal'};orientSolid(p);m.parts.push(p);}
 // Lens dome.
 {const v=[at(0,0,.012+o.dome)],faces=[];for(let r=1;r<=rings;r++){const k=r/rings*.985;for(let j=0;j<seg;j++){const [u,w]=ell(k,j/seg*PI*2);v.push(at(u,w,.012+o.dome*(1-k*k)));}}
  const ring0=v.length;for(let j=0;j<seg;j++){const [u,w]=ell(.985,j/seg*PI*2);v.push(at(u,w,-.008));}
  for(let j=0;j<seg;j++)faces.push([0,1+j,1+(j+1)%seg]);for(let r=0;r<rings-1;r++)for(let j=0;j<seg;j++){const a=1+r*seg+j,b=1+r*seg+(j+1)%seg;faces.push([a,a+seg,b+seg,b]);}
  for(let j=0;j<seg;j++){const a=1+(rings-1)*seg+j,b=1+(rings-1)*seg+(j+1)%seg;faces.push([a,ring0+j,ring0+(j+1)%seg,b]);}faces.push(Array.from({length:seg},(_,j)=>ring0+seg-1-j));
  const p={v,faces:faces.map(i=>({i,material:'glass',color:o.lens})),closed:true,material:'glass'};orientSolid(p);m.parts.push(p);}
 const onDome=(u,w,extra)=>{const k=Math.min(1,Math.hypot(u/o.rx,w/o.rz));return at(u,w,.012+o.dome*(1-k*k)+extra);};
 // Inner DRL ring and the LED projector points.
 const rs=detail===0?10:24;for(let j=0;j<rs;j++){const a0=j/rs*PI*2,a1=(j+1)/rs*PI*2,[u0,w0]=ell(.80,a0),[u1,w1]=ell(.80,a1);beam(m,onDome(u0,w0,.002),onDome(u1,w1,.002),.007,o.ringMat||'metal',o.ring);}
 for(const [u,w,r]of o.leds){const c=onDome(u,w,.004);ovalSolid(m,c,[r,r*.55,r*1.15],'head');m.parts[m.parts.length-1].faces.forEach(f=>f.color=o.led);}
 for(const p of m.parts.slice(first))p.component='lamp';
}
// Door mirror: lofted teardrop housing on a stalk, glass facing rearwards.
function doorMirror(m,s,base,o){
 const first=m.parts.length,[bx,by,bz]=base,cx=bx+s*o.reach,rings=[];
 if(o.detail===0){box(m,cx,by+o.lift,bz,o.w,o.h,.09,'paint',o.color);return;}
 for(const [dz,k]of [[.075,.18],[.065,.55],[.045,.85],[.015,1],[-.025,1],[-.045,.97]]){const r=[];for(let j=0;j<12;j++){const a=j/12*PI*2;r.push([cx+s*Math.cos(a)*o.w*.5*k*(Math.cos(a)*s>0?1:.9),by+o.lift+Math.sin(a)*o.h*.5*k*(Math.sin(a)>0?1:.8),bz+dz]);}rings.push(r);}
 loft(m,rings,'paint');if(o.color)for(const f of m.parts[m.parts.length-1].faces)f.color=o.color;
 const g=[];for(let j=0;j<20;j++){const a=j/20*PI*2;g.push([cx+Math.cos(a)*o.w*.42,by+o.lift+Math.sin(a)*o.h*.38,bz-.0465]);}patch(m,s>0?g:g.slice().reverse(),'glass');m.parts[m.parts.length-1].faces[0].color='#2a3b47';
 beam(m,[bx,by,bz+.01],[cx-s*o.w*.25,by+o.lift-.01,bz+.0],.016,'trim',o.stalk);
 for(const p of m.parts.slice(first))p.component='mirror';
}
// Shorten everything behind the rear arch by a uniform z squash, then re-centre the
// car (the game expects meshes centred along z). Applied after decals are mounted,
// so graphics, lamps and the wing move with the skin.
function shortenRear(m,zc,f,shift){
 const seen=new Set();
 for(const p of m.parts){for(const v of p.v){if(seen.has(v))continue;seen.add(v);if(v[2]<zc)v[2]=zc+(v[2]-zc)*f;v[2]+=shift;}
  for(const fc of p.faces)if(fc.i.length>=3){const n=newell(p.v,fc.i);if(Math.hypot(...n)>.5)fc.normal=n;}}
 for(const e of m.exhausts||[]){if(e[2]<zc)e[2]=zc+(e[2]-zc)*f;e[2]+=shift;}
 if(m.bounds){m.bounds.min[2]=Math.min(...m.parts.flatMap(p=>p.v.map(v=>v[2])));m.bounds.max[2]=Math.max(...m.parts.flatMap(p=>p.v.map(v=>v[2])));}
}
/* ---------------------------- 992 Turbo S ----------------------------------
 * 4535 x 1900 x 1303 mm, wheelbase 2450, tracks 1583/1600, 255/35 R20 + 315/30 R21.
 * Side photo: front overhang 0.85 m, rear overhang 1.235 m (the engine sits
 * behind the rear axle). Roof peak just behind the B-pillar line.            */
const TURBO_S={
 l:4.535,endRound:.055,endRoundRear:.10,
 arches:[{z:1.4175,y:.343,r:.392,wall:.60},{z:-1.0325,y:.361,r:.408,wall:.60}],
 W:[[-2.2675,.68],[-2.22,.785],[-2.12,.875],[-1.95,.925],[-1.65,.948],[-1.30,.952],[-1.03,.950],[-.72,.938],[-.42,.912],[-.10,.893],[.25,.885],[.62,.890],[.95,.906],[1.20,.920],[1.42,.928],[1.65,.918],[1.85,.888],[2.02,.825],[2.12,.74],[2.20,.60],[2.2675,.44]],
 yb:[[-2.2675,.27],[-2.18,.225],[-2.05,.19],[-1.9,.17],[-1.5,.16],[1.85,.16],[2.08,.15],[2.2675,.15]],
 ys:[[-2.2675,.34],[-2.15,.28],[-1.95,.24],[-1.65,.215],[-1.3,.205],[1.85,.20],[2.08,.18],[2.2675,.17]],
 yw:[[-2.2675,.55],[-2.15,.60],[-2.0,.64],[-1.6,.665],[-1.03,.64],[-.6,.58],[-.2,.52],[.5,.49],[1.0,.51],[1.42,.52],[1.9,.49],[2.2675,.42]],
 yc:[[-2.2675,.75],[-2.20,.805],[-2.10,.84],[-2.0,.862],[-1.75,.886],[-1.40,.905],[-1.03,.912],[-.70,.905],[-.35,.895],[0,.89],[.40,.888],[.75,.886],[.92,.872],[1.10,.828],[1.30,.788],[1.45,.783],[1.62,.79],[1.76,.795],[1.88,.768],[2.0,.715],[2.1,.655],[2.2675,.57]],
 xc:[[-2.2675,.58],[-2.1,.70],[-1.8,.765],[-1.4,.795],[-1.03,.805],[-.6,.83],[-.3,.85],[0,.855],[.6,.855],[.9,.835],[1.1,.79],[1.42,.765],[1.75,.735],[2.0,.665],[2.15,.585],[2.2675,.48]],
 x6:[[-2.2675,.45],[-2.0,.60],[-1.6,.665],[-1.2,.705],[-.9,.76],[-.5,.80],[.6,.81],[.88,.775],[1.0,.63],[1.3,.535],[1.8,.495],[2.1,.445],[2.2675,.36]],
 y6:[[-2.2675,.77],[-2.15,.85],[-2.0,.868],[-1.6,.905],[-1.2,.935],[-.9,.918],[-.5,.902],[.6,.897],[.88,.884],[1.0,.815],[1.3,.765],[1.6,.748],[1.9,.71],[2.1,.645],[2.2675,.575]],
 x7:[[-2.2675,.32],[-2.0,.47],[-1.6,.555],[-1.25,.635],[-1.0,.705],[-.6,.765],[.5,.77],[.80,.735],[.92,.65],[1.05,.34],[1.4,.33],[2.0,.31],[2.2675,.25]],
 y7:[[-2.2675,.785],[-2.15,.86],[-2.0,.878],[-1.6,.925],[-1.25,.975],[-1.0,.955],[-.6,.918],[.5,.906],[.80,.897],[.92,.887],[1.05,.82],[1.4,.732],[1.7,.686],[2.0,.638],[2.15,.61],[2.2675,.575]],
 x8:[[-2.2675,.22],[-2.0,.36],[-1.6,.46],[-1.25,.505],[-1.0,.52],[-.7,.53],[-.3,.54],[.1,.545],[.30,.555],[.60,.615],[.88,.672],[.95,.50],[1.1,.20],[2.2675,.17]],
 d8:[[-2.2675,.012],[-1.9,.02],[-1.4,.035],[-1.0,.045],[.85,.045],[.95,.01],[1.1,.004],[2.2675,.004]],
 yTop:[[-2.2675,.80],[-2.20,.842],[-2.10,.866],[-1.95,.886],[-1.80,.903],[-1.62,.937],[-1.343,1.03],[-1.066,1.122],[-.733,1.232],[-.511,1.284],[-.234,1.303],[-.068,1.303],[.098,1.296],[.292,1.255],[.50,1.15],[.70,1.035],[.902,.893],[1.0,.832],[1.2,.775],[1.42,.735],[1.7,.69],[1.95,.646],[2.1,.615],[2.2675,.58]]
};
function buildTurboS(paint,detail){
 const S=TURBO_S,L=S.l,half=L/2,m={id:'porsche',variantId:'porsche',name:C.porsche.name,l:L,w:1.90,h:1.303,paint,cabin:'porsche',parts:[]};
 const body=skinBody(m,S,detail),sec=m.section,glass='#1d3140',frame='#12171b',dark='#0c1013',chrome='#b9c0c5';
 // --- Greenhouse: windscreen, side glass, quarter glass, B-pillar, rear window.
 decal.top(m,[[-.71,.885],[-.45,.95],[0,.985],[.45,.95],[.71,.885],[.66,.80],[.575,.40],[.555,.30],[-.555,.30],[-.575,.40],[-.66,.80]],'trim',frame,.0012);
 decal.top(m,[[-.66,.875],[.66,.875],[.62,.79],[.545,.42],[.525,.325],[-.525,.325],[-.545,.42],[-.62,.79]],'glass',glass,.0022);
 for(const s of [-1,1]){
  decal.side(m,s,[[.76,.893],[.52,1.065],[.31,1.212],[.10,1.248],[-.25,1.255],[-.56,1.214],[-.82,1.150],[-1.03,1.082],[-.87,.985],[-.62,.946],[-.30,.924],[.25,.912]],'trim',frame,.0012);
  decal.side(m,s,[[.70,.912],[.50,1.058],[.31,1.190],[.12,1.226],[-.24,1.231],[-.255,.932],[.25,.925]],'glass',glass,.0022);
  decal.side(m,s,[[-.31,1.229],[-.55,1.196],[-.80,1.136],[-.975,1.080],[-.84,.997],[-.60,.958],[-.31,.937]],'glass',glass,.0022);
  // Door, front-wing and bumper shut lines; sill blade; flush handle; Turbo side intake.
  decal.side(m,s,[[.86,.895],[.875,.70],[.87,.40],[.85,.215]],'seam',undefined,.001);
  surfaceLine(m,[[s*3,.895,.865],[s*3,.70,.878],[s*3,.40,.872],[s*3,.22,.852]],.006,'seam','#3d464d',0,.001);
  surfaceLine(m,[[s*3,.905,-.33],[s*3,.70,-.40],[s*3,.45,-.40],[s*3,.27,-.33],[s*3,.22,-.20]],.006,'seam','#3d464d',0,.001);
  surfaceLine(m,[[s*3,.235,-.20],[s*3,.228,.85]],.006,'seam','#3d464d',0,.001);
  decal.side(m,s,[[1.04,.205],[-.62,.205],[-.62,.245],[1.04,.245]],'trim','#1b2126',.001);
  decal.side(m,s,[[-.07,.706],[-.27,.706],[-.27,.726],[-.07,.726]],'seam','#3a434a',.0012);
  decal.side(m,s,[[-.56,.858],[-.70,.86],[-.79,.835],[-.72,.66],[-.63,.585],[-.565,.60],[-.53,.66]],'trim',frame,.0012);
  decal.side(m,s,[[-.585,.835],[-.69,.838],[-.75,.818],[-.69,.67],[-.63,.615],[-.585,.628],[-.56,.67]],'grille',dark,.0018);
  // Front and rear wing side markers / reflectors.
  decal.side(m,s,[[2.06,.52],[1.96,.52],[1.96,.545],[2.06,.545]],'head','#e9b347',.0015);
 }
 // --- Mirrors: teardrop housings on door stalks.
 for(const s of [-1,1])doorMirror(m,s,[s*sideX(sec,.50,.935),.935,.50],{reach:.13,w:.19,h:.105,lift:.05,stalk:frame});
 // --- Front: domed oval headlights on the wing fronts with four LED points.
 for(const s of [-1,1])domeLamp(m,sec,{x:s*.68,z:1.885,rx:.132,rz:.205,rot:s*.09,dome:.042,bezel:'#9aa4ab',lens:'#2c4250',ring:'#cfe2ee',led:'#f1f8ff',leds:[[-.045,-.06,.022],[.045,-.06,.022],[-.045,.06,.022],[.045,.06,.022]]},detail);
 // Front bumper: three intakes with active-flap bars, centre plate and dark lip.
 decal.front(m,roundRect(0,.255,.62,.155,.035),'grille',dark,.0015);
 decal.front(m,[[-.21,.39],[.21,.39],[.21,.49],[-.21,.49]],'plate','#e2e3dc',.0016);
 for(const s of [-1,1]){
  decal.front(m,roundRect(s*.58,.285,.44,.225,.045),'trim',frame,.0012);
  decal.front(m,roundRect(s*.58,.285,.40,.19,.035),'grille',dark,.0018);
  for(const y of [.245,.32])decal.front(m,[[s*.39,y-.012],[s*.77,y-.012],[s*.77,y+.012],[s*.39,y+.012]],'trim','#2d363d',.0024);
  decal.front(m,roundRect(s*.82,.515,.07,.03,.012),'head','#f4f1e3',.0016);
 }
 decal.front(m,[[-.86,.135],[.86,.135],[.80,.175],[-.80,.175]],'trim',frame,.001);
 surfaceLine(m,[[-.75,1,2.08],[-.45,1,2.16],[0,1,2.185],[.45,1,2.16],[.75,1,2.08]],.006,'seam','#3d464d',1,.001);
 for(const s of [-1,1])surfaceLine(m,[[s*.50,1,1.0],[s*.475,1,1.5],[s*.45,1,2.06]],.006,'seam','#3d464d',1,.001);
 decal.top(m,roundRect(0,2.10,.034,.042,.008),'metal','#c7a447',.0015);
 // --- Rear: louvred engine lid, third brake light, light bar, bumper and exhausts.
 decal.top(m,roundRect(0,-1.86,.98,.20,.02),'trim',frame,.0012);
 for(let j=0;j<9;j++){const z=-1.94+j*.019;decal.top(m,[[-.46,z],[.46,z],[.46,z+.009],[-.46,z+.009]],'grille','#2b343b',.0022);}
 decal.top(m,[[-.58,-1.64],[.58,-1.64],[.565,-1.2],[.53,-.95],[.38,-.91],[-.38,-.91],[-.53,-.95],[-.565,-1.2]],'trim',frame,.0012);
 decal.top(m,[[-.545,-1.615],[.545,-1.615],[.535,-1.2],[.505,-.97],[.37,-.935],[-.37,-.935],[-.505,-.97],[-.535,-1.2]],'glass',glass,.0022);
 decal.top(m,[[-.16,-1.70],[.16,-1.70],[.16,-1.715],[-.16,-1.715]],'tail',undefined,.0025);
 // Active rear spoiler, deployed to its road position: a thick blade on two struts.
 {const st=m.parts.length,y0=topY(sec,-2.10,0);
  for(const s of [-1,1])panel(m,[[s*.34,y0-.03,-2.19],[s*.34,y0-.03,-2.04],[s*.34,y0+.06,-2.07],[s*.34,y0+.06,-2.17]],.045,'trim',frame);
  const blade=[];for(const [z,y,w]of [[-2.245,y0+.050,.60],[-2.235,y0+.085,.635],[-2.16,y0+.105,.645],[-2.06,y0+.088,.635],[-2.03,y0+.062,.60]])blade.push([[-w,y-.042,z],[-w,y,z],[w,y,z],[w,y-.042,z]]);
  const p={v:blade.flat(),faces:[],closed:true,material:'paint'};for(let i=0;i<blade.length-1;i++)for(let k=0;k<4;k++)p.faces.push({i:[i*4+k,i*4+(k+1)%4,(i+1)*4+(k+1)%4,(i+1)*4+k],material:'paint'});p.faces.push({i:[0,1,2,3],material:'paint'},{i:[16,17,18,19],material:'paint'});orientSolid(p);m.parts.push(p);
  box(m,0,y0+.04,-2.25,.34,.014,.006,'tail');for(const q of m.parts.slice(st))q.component='rearWing';}
 const bar=[],steps=detail===0?8:28;for(let j=0;j<=steps;j++){const x=mix(-.86,.86,j/steps),y=.765-.012*Math.pow(x/.86,2);bar.push([x,y]);}
 decal.rear(m,[...bar.map(([x,y])=>[x,y+.026]),...bar.slice().reverse().map(([x,y])=>[x,y-.026])],'trim',frame,.0015);
 decal.rear(m,[...bar.map(([x,y])=>[x,y+.011]),...bar.slice().reverse().map(([x,y])=>[x,y-.011])],'tail',undefined,.003);
 decal.rear(m,[[-.22,.47],[.22,.47],[.22,.585],[-.22,.585]],'plate','#e2e3dc',.0016);
 decal.rear(m,[[-.93,.18],[.93,.18],[.90,.35],[.62,.37],[-.62,.37],[-.90,.35]],'trim',frame,.0012);
 decal.rear(m,[[-.58,.20],[.58,.20],[.56,.33],[-.56,.33]],'grille',dark,.002);
 for(const s of [-1,1]){
  decal.rear(m,roundRect(s*.80,.29,.13,.16,.025),'grille',dark,.002);
  decal.rear(m,[[s*.66,.385],[s*.88,.39],[s*.88,.405],[s*.66,.40]],'tail','#a52734',.0022);
  for(const x of [.36,.48]){const cx=s*x;(m.exhausts||(m.exhausts=[])).push([cx,.26,-2.29,.045]);
   const v=[];for(const [z,k]of [[-2.12,1],[-2.285,1],[-2.285,.78],[-2.12,.78]])for(const [dx,dy]of roundRect(0,0,.10,.07,.025,3))v.push([cx+dx*k,.26+dy*k,z]);
   const nn=v.length/4,faces=[];for(let r=0;r<4;r++)for(let j=0;j<nn;j++)faces.push([r*nn+j,r*nn+(j+1)%nn,((r+1)%4)*nn+(j+1)%nn,((r+1)%4)*nn+j]);
   const p={v,faces:faces.map(i=>({i,material:'metal',color:'#aab3b9'})),closed:true,material:'metal'};orientSolid(p);m.parts.push(p);
   box(m,cx,.235,-2.24,.075,.05,.01,'grille',dark);}
 }
 // --- Wheels: 5 twin-spoke centre-lock, yellow ceramic calipers.
 const wheel={spokes:5,twin:true,twinGap:.10,twinSpread:.06,spokeW:[.016,.011],spokeD:.034,dish:.045,hub:.068,barrel:'#22282e',spoke:'#2c3238',face:'#c3c8cc',caliper:'#e3c21f',cap:'#c3a347'};
 for(const s of [-1,1]){
  wheelSet(m,{...wheel,side:s,x:s*.7915,z:1.4175,R:.343,width:.255,rim:.254,disc:.205,caliperA:-PI/2-.25},detail);
  wheelSet(m,{...wheel,side:s,x:s*.79,z:-1.0325,R:.361,width:.315,rim:.2667,disc:.19,caliperA:PI/2+.25},detail);
 }
 mountSurfaces(m,[m.decalSkin]);delete m.decalSkin;m.bounds={min:[-1.02,0,-half-.03],max:[1.02,1.303,half+.01]};
 // User preference (2026-11-05): a shorter tail. Measured rear overhang 1.235 m -> 1.085 m.
 shortenRear(m,-1.0325-.42,(1.085-.42)/(1.235-.42),-.075);m.l=L-.15;return m;
}

/* ------------------------- 911 GT3 R Rennsport ------------------------------
 * GT3 R basis: 4619 x 2050 mm, wheelbase 2507 mm (official GT3 R figures; the
 * Rennsport body is treated as the same footprint). From the supplied top view:
 * front overhang ~0.80 m, rear ~1.31 m, near-constant 2.05 m width from the
 * front arches to the rear haunches, a much rounder nose, and a wing that
 * overhangs the tail. Keeps the user's decisions: the earlier 911 body/roof,
 * a rounded LOW front bumper and the revised wing. Lettering (2026-11-05):
 * plain block wordmarks, race numbers and generic stickers, as the user asked;
 * no crest or sponsor logo artwork is reproduced.                             */

// Block lettering for liveries, built from the stroke glyphs (LETTERS) as square-capped
// quads in a local text plane: a = reading direction, b = letter up, centred on 0.
// Rounded race-number digits: smooth centrelines (arcs sampled every ~15°) stroked like the letters.
// Glyph box x 0..0.85, y 0..1; ax = x-units per y-unit so arcs stay round on the car.
function roundDigit(ch,ax,i){
 const arc=(cx,cy,r,a0,a1)=>{const n=Math.max(2,Math.ceil(Math.abs(a1-a0)/(Math.PI/12))),o=[];for(let k=0;k<=n;k++){const a=a0+(a1-a0)*k/n;o.push([cx+Math.cos(a)*r*ax,cy+Math.sin(a)*r]);}return o;};
 const x0=i*ax,x1=.85-i*ax,y0=i,y1=1-i,P=Math.PI;
 if(ch==='9'){const r=.2,yb=.40;// bowl: a rounded rectangle; tail: right side down, round corner, base to the left
  const bowl=[...arc(x1-r*ax,y1-r,r,0,P/2),...arc(x0+r*ax,y1-r,r,P/2,P),...arc(x0+r*ax,yb+r,r,P,1.5*P),...arc(x1-r*ax,yb+r,r,1.5*P,2*P)];bowl.push(bowl[0]);
  return [bowl,[[x1,y1-r],...arc(x1-r*ax,y0+r,r,0,-P/2),[x0+.04,y0]]];}
 if(ch==='1'){const sx=.85*.62;return [[[sx-.30*ax,y1-.21],[sx,y1],[sx,y0]]];}
 return null;
}
// Block race-number digits as convex quads: seven bars plus a flagged 1.
function blockDigit(ch,X0,Wd,B,T,M,t){
 const R=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],X1=X0+Wd;
 const seg={a:R(X0,T-t,X1,T),g:R(X0,M-t/2,X1,M+t/2),d:R(X0,B,X1,B+t),f:R(X0,M,X0+t,T),b:R(X1-t,M,X1,T),e:R(X0,B,X0+t,M),c:R(X1-t,B,X1,M)};
 if(ch==='1'){const sx=X0+Wd*.62,fl=Wd*.36;return [R(sx-t/2,B,sx+t/2,T),[[sx-t/2,T],[sx-t/2,T-t*1.15],[sx-t/2-fl,T-t*1.15-fl*.55],[sx-t/2-fl,T-fl*.55]]];}
 const map={0:'abcdef',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abfgcd'}[ch];
 return map?[...map].map(k=>seg[k]):[];
}
function textQuads(text,h,o={}){
 const wide=o.wide??1,weight=o.weight??.15,gw=h*.62*wide,adv=gw+h*(o.gap??.32),t=h*weight,quads=[];
 const total=text.length*adv-(adv-gw),x0=-total/2;
 if(o.block){/* race numbers: solid block digits from bars (no chained stroke caps), grown evenly for a keyline */
  const g=h*(o.grow||0);
  for(let j=0;j<text.length;j++){const X0=x0+j*adv,Wd=gw,B=-h/2,T=h/2,M=0,bars=blockDigit(text[j],X0,Wd,B,T,M,t);
   for(const q of bars){const cx=q.reduce((s,p)=>s+p[0],0)/q.length,cy=q.reduce((s,p)=>s+p[1],0)/q.length;
    quads.push(q.map(([x,y])=>[x+Math.sign(x-cx)*g,y+Math.sign(y-cy)*g]));}}
  return quads;}
 const ax=.85/(.62*wide),ri=o.inset??weight*.5;
 if(o.round){/* rounded digits: flat ends, round joints (a disc at every inner vertex) so corners and arcs stay smooth */
  for(let j=0;j<text.length;j++){const paths=roundDigit(text[j],ax,ri)||LETTERS[text[j]]||[];
   const P=p=>[x0+j*adv+p[0]/.85*gw,(p[1]-.5)*h];
   for(const path of paths){const closed=Math.hypot(path[0][0]-path[path.length-1][0],path[0][1]-path[path.length-1][1])<1e-6;
    for(let k=1;k<path.length;k++){const a=P(path[k-1]),b=P(path[k]),l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-9)continue;const n=[-(b[1]-a[1])/l*t/2,(b[0]-a[0])/l*t/2];
     quads.push([[a[0]+n[0],a[1]+n[1]],[b[0]+n[0],b[1]+n[1]],[b[0]-n[0],b[1]-n[1]],[a[0]-n[0],a[1]-n[1]]]);}
    for(let k=closed?0:1;k<path.length-(closed?1:1);k++){const c=P(path[k]),disc=[];for(let q=0;q<12;q++){const an=q/12*Math.PI*2;disc.push([c[0]+Math.cos(an)*t/2,c[1]+Math.sin(an)*t/2]);}quads.push(disc);}}}
  return quads;}
 for(let j=0;j<text.length;j++)for(const path of LETTERS[text[j]]||[])for(let k=1;k<path.length;k++){
  const a=[x0+j*adv+path[k-1][0]/.85*gw,(path[k-1][1]-.5)*h],b=[x0+j*adv+path[k][0]/.85*gw,(path[k][1]-.5)*h],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-9)continue;
  const d=[(b[0]-a[0])/l*t/2,(b[1]-a[1])/l*t/2],n=[-d[1],d[0]],A=[a[0]-d[0],a[1]-d[1]],B=[b[0]+d[0],b[1]+d[1]];
  quads.push([[A[0]+n[0],A[1]+n[1]],[B[0]+n[0],B[1]+n[1]],[B[0]-n[0],B[1]-n[1]],[A[0]-n[0],A[1]-n[1]]]);}
 return quads;
}
const livery={
 side:(m,s,text,zc,yc,h,col,off,o)=>{for(const q of textQuads(text,h,o))decal.side(m,s,q.map(([a,b])=>[zc+s*a,yc+b]),'accent',col,off);},
 top:(m,text,xc,zc,h,col,ra,ua,off,o)=>{for(const q of textQuads(text,h,o))decal.top(m,q.map(([a,b])=>[xc+a*ra[0]+b*ua[0],zc+a*ra[1]+b*ua[1]]),'accent',col,off);},
 rear:(m,text,xc,yc,h,col,off,o)=>{for(const q of textQuads(text,h,o))decal.rear(m,q.map(([a,b])=>[xc+a,yc+b]),'accent',col,off);},
 free:(m,text,h,place,col,o)=>{for(const q of textQuads(text,h,o)){patch(m,q.map(place),'trim');m.parts[m.parts.length-1].faces[0].color=col;}}
};
function remapSpec(base,pairs,over){
 const map=z=>{for(let i=1;i<pairs.length;i++)if(z<=pairs[i][0]||i===pairs.length-1){const [a,A]=pairs[i-1],[b,B]=pairs[i];return A+(B-A)*(z-a)/(b-a);}};
 const out={...base,...over,map};for(const k of ['yw','yc','xc','x6','y6','x7','y7','x8','d8','yTop'])if(!(k in over)){const f=lookup(base[k]);out[k]=z=>f(map(z));}return out;
}
const RENNSPORT=(()=>{
 const pairs=[[-2.31,-2.2675],[-.997,-1.0325],[1.51,1.4175],[2.31,2.2675]];
 const W=[[-2.31,.80],[-2.24,.90],[-2.11,.97],[-1.88,1.0],[-1.31,1.025],[-.73,1.008],[-.16,.985],[.42,.988],[.99,1.018],[1.33,1.025],[1.56,1.0],[1.85,.958],[2.02,.90],[2.17,.78],[2.25,.64],[2.31,.42]];
 const S=remapSpec(TURBO_S,pairs,{l:4.62,endRound:.07,endRoundRear:.09,W,
  arches:[{z:1.51,y:.34,r:.392,wall:.66},{z:-.997,y:.355,r:.405,wall:.66}],
  yb:[[-2.31,.20],[-2.15,.14],[-1.9,.10],[1.9,.10],[2.1,.095],[2.31,.11]],
  ys:[[-2.31,.30],[-2.15,.22],[-1.9,.14],[1.9,.13],[2.1,.12],[2.31,.13]]});
 const T=TURBO_S,map=S.map,low=z=>clamp((z-1.85)/.46,0,1),drop=z=>.055*low(z)*low(z);
 const Wt=lookup(T.W),Wr=lookup(W),xcT=lookup(T.xc),x6T=lookup(T.x6),ycT=lookup(T.yc),y6T=lookup(T.y6),y7T=lookup(T.y7),yTopT=lookup(T.yTop),ywT=lookup(T.yw);
 Object.assign(S,{
  xc:z=>xcT(map(z))+(Wr(z)-Wt(map(z)))*.85,x6:z=>x6T(map(z))+(Wr(z)-Wt(map(z)))*.45,
  yc:z=>ycT(map(z))*.985-drop(z),y6:z=>y6T(map(z))*.985-drop(z),y7:z=>y7T(map(z))*.985-drop(z),yTop:z=>yTopT(map(z))*.982-drop(z),
  yw:z=>ywT(map(z))-.03*low(z)
 });
 return S;
})();
function buildRennsport(ed,detail){
 const S=RENNSPORT,L=S.l,half=L/2,zF=1.51,zR=-.997,m={id:'porsche',variantId:'rennsport',name:'Porsche 911 GT3 R Rennsport',l:L,w:2.05,h:1.30,paint:ed.base,edition:ed,cabin:'rennsport',parts:[]};
 const body=skinBody(m,S,detail),sec=m.section,map=S.map;
 const red=ed.accent,blue=ed.second,sky='#3d8ad0',carbon='#1c2025',dark='#0b0e11',glass='#18232d';
 const Z=z=>{ // Turbo S z -> Rennsport z (inverse of the station remap)
  const pairs=[[-2.2675,-2.31],[-1.0325,-.997],[1.4175,1.51],[2.2675,2.31]];for(let i=1;i<pairs.length;i++)if(z<=pairs[i][0]||i===pairs.length-1){const [a,A]=pairs[i-1],[b,B]=pairs[i];return A+(B-A)*(z-a)/(b-a);}};
 const zz=pts=>pts.map(([z,y])=>[Z(z),y*.985]);
 // --- Greenhouse.
 decal.top(m,[[-.71,Z(.885)],[-.45,Z(.95)],[0,Z(.985)],[.45,Z(.95)],[.71,Z(.885)],[.66,Z(.80)],[.575,Z(.40)],[.555,Z(.30)],[-.555,Z(.30)],[-.575,Z(.40)],[-.66,Z(.80)]],'trim',carbon,.0012);
 decal.top(m,[[-.66,Z(.875)],[.66,Z(.875)],[.62,Z(.79)],[.545,Z(.42)],[.525,Z(.325)],[-.525,Z(.325)],[-.545,Z(.42)],[-.62,Z(.79)]],'glass',glass,.0022);
 for(const s of [-1,1]){
  decal.side(m,s,zz([[.76,.893],[.52,1.065],[.31,1.212],[.10,1.248],[-.25,1.255],[-.56,1.214],[-.82,1.150],[-1.03,1.082],[-.87,.985],[-.62,.946],[-.30,.924],[.25,.912]]),'trim',carbon,.0012);
  decal.side(m,s,zz([[.70,.912],[.50,1.058],[.31,1.190],[.12,1.226],[-.24,1.231],[-.255,.932],[.25,.925]]),'glass',glass,.0022);
  decal.side(m,s,zz([[-.31,1.229],[-.55,1.196],[-.80,1.136],[-.975,1.080],[-.84,.997],[-.60,.958],[-.31,.937]]),'glass',glass,.0022);
 }
 // Carbon roof with escape hatch and pull tabs; dark engine window behind it.
 decal.top(m,[[-.50,Z(.30)],[.50,Z(.30)],[.51,Z(-.70)],[.46,Z(-1.0)],[-.46,Z(-1.0)],[-.51,Z(-.70)]],'accent',carbon,.0016);
 surfaceLine(m,[[-.34,3,-.62],[.34,3,-.62],[.34,3,.10],[-.34,3,.10],[-.34,3,-.62]],.006,'seam','#3a4148',1,.0024);
 for(const x of [-.40,.40])decal.top(m,ellipse(x,-.26,.018,.018,14),'accent','#d82637',.0026);
 decal.top(m,[[-.52,Z(-1.0)],[.52,Z(-1.0)],[.50,Z(-1.68)],[-.50,Z(-1.68)]],'accent',carbon,.0016);
 decal.top(m,[[-.40,Z(-1.04)],[.40,Z(-1.04)],[.39,Z(-1.60)],[-.39,Z(-1.60)]],'glass','#141c2a',.0024);
 // --- Hood: red U around a carbon centre with two cooling exits.
 const hoodOuter=[[-.20,2.27],[-.50,2.18],[-.66,2.0],[-.70,1.62],[-.66,1.18],[.66,1.18],[.70,1.62],[.66,2.0],[.50,2.18],[.20,2.27]];
 decal.top(m,hoodOuter,'accent',red,.0014);
 decal.top(m,[[-.38,Z(.86)],[.38,Z(.86)],[.42,1.62],[.40,1.96],[.30,2.07],[-.30,2.07],[-.40,1.96],[-.42,1.62]],'accent',carbon,.0022);
 for(const s of [-1,1]){decal.top(m,roundRect(s*.17,1.55,.18,.30,.04),'grille',dark,.003);for(let j=0;j<5;j++)decal.top(m,[[s*.09,1.43+j*.06],[s*.25,1.43+j*.06],[s*.25,1.45+j*.06],[s*.09,1.45+j*.06]],'trim','#2c333a',.0036);}
 // Blue / sky-blue / red ribbons from the nose corners along the roof edges to the haunches.
 for(const s of [-1,1]){
  const rib=(inner,outer,col,off)=>decal.top(m,[...inner.map(([x,z])=>[s*x,z]),...outer.slice().reverse().map(([x,z])=>[s*x,z])],'accent',col,off);
  const path=k=>[[.76+k,2.10],[.73+k,1.85],[.70+k,1.30],[.66+k,Z(.80)],[.56+k,Z(.30)],[.55+k,Z(-.30)],[.53+k,Z(-.80)],[.56+k,Z(-1.15)],[.66+k,Z(-1.40)],[.80+k,Z(-1.62)]];
  rib(path(.0),path(.075),blue,.0016);rib(path(.075),path(.10),sky,.0018);rib(path(-.07),path(0),red,.0017);
  // Fender-top louvres behind each headlight.
  for(let j=0;j<4;j++){const z=1.62+j*.055;decal.top(m,[[s*.60,z],[s*.86,z+.03],[s*.86,z+.055],[s*.60,z+.025]],'grille',dark,.0026);}
 }
 // --- Sides: red door panel, blue/sky stripes, black skirts, rear-quarter duct, racing mirrors.
 for(const s of [-1,1]){
  decal.side(m,s,[[1.03,.25],[1.03,.84],[.80,.90],[-.32,.905],[-.08,.25]],'accent',red,.0014);
  decal.side(m,s,[[-.08,.25],[-.32,.905],[-.47,.925],[-.24,.25]],'accent',blue,.0016);
  decal.side(m,s,[[-.24,.25],[-.47,.925],[-.57,.94],[-.36,.25]],'accent',sky,.0017);
  decal.side(m,s,[[1.34,.62],[1.06,.84],[1.03,.80],[1.25,.60]],'accent',blue,.0016);
  decal.side(m,s,[[1.10,.08],[-.60,.08],[-.60,.27],[1.10,.27]],'trim',carbon,.0020);
  decal.side(m,s,[[-.50,.82],[-.62,.84],[-.70,.80],[-.64,.42],[-.54,.36],[-.48,.42]],'grille',dark,.0022);
  surfaceLine(m,[[s*3,.90,1.03],[s*3,.30,1.03]],.006,'seam','#3a4148',0,.0024);
  surfaceLine(m,[[s*3,.92,-.30],[s*3,.35,-.33]],.006,'seam','#3a4148',0,.0024);
  doorMirror(m,s,[s*sideX(sec,.62,.93),.93,.62],{reach:.14,w:.17,h:.08,lift:.06,stalk:carbon,color:carbon});
 }
 // --- Headlights: blue LED clusters in oval lenses.
 for(const s of [-1,1])domeLamp(m,sec,{x:s*.70,z:2.0,rx:.118,rz:.165,rot:s*.12,dome:.036,bezel:'#2a3036',lens:'#1b2a6b',ring:'#6f8cff',ringMat:'head',led:'#c4d2ff',leds:[[-.04,-.05,.02],[.04,-.05,.02],[-.04,.05,.02],[.04,.05,.02]]},detail);
 // --- Front: low rounded bumper, carbon splitter, canards and intakes.
 decal.front(m,[[-.98,.10],[.98,.10],[.92,.26],[.55,.30],[0,.28],[-.55,.30],[-.92,.26]],'trim',carbon,.0014);
 decal.front(m,roundRect(0,.20,.86,.11,.04),'grille',dark,.0024);
 for(const s of [-1,1])decal.front(m,roundRect(s*.68,.22,.30,.10,.035),'grille',dark,.0024);
 {const st=m.parts.length,y=.065,pts=[];for(let j=0;j<=16;j++){const a=-PI/2+j/16*PI;pts.push([Math.sin(a)*1.0,half-.40+Math.cos(a)*.48]);}
  const v=[...pts.map(([x,z])=>[x,y,z]),...pts.map(([x,z])=>[x,y+.022,z])],n=pts.length,faces=[];for(let j=0;j<n-1;j++)faces.push([j,j+1,n+j+1,n+j]);faces.push([n-1,0,n,2*n-1]);faces.push(Array.from({length:n},(_,j)=>n-1-j),Array.from({length:n},(_,j)=>n+j));
  const p={v,faces:faces.map(i=>({i,material:'trim',color:carbon})),closed:true,material:'trim'};orientSolid(p);m.parts.push(p);
  for(const s of [-1,1])for(const [y0,dz]of [[.30,0],[.40,-.05]]){const x=s*.93,z=half-.30+dz;panel(m,[[x,y0,z+.12],[x+s*.08,y0+.01,z+.05],[x+s*.07,y0+.025,z-.08],[x,y0+.03,z-.06]],.014,'trim');m.parts[m.parts.length-1].faces.forEach(f=>f.color=carbon);}
  for(const q of m.parts.slice(st))q.component='splitter';}
 // --- Rear: light bar, diffuser strakes, centre exhausts and the swan-neck wing.
 const bar=[],steps=detail===0?8:24;for(let j=0;j<=steps;j++){const x=mix(-.80,.80,j/steps);bar.push([x,.735-.012*Math.pow(x/.8,2)]);}
 decal.rear(m,[...bar.map(([x,y])=>[x,y+.02]),...bar.slice().reverse().map(([x,y])=>[x,y-.02])],'trim',carbon,.0015);
 decal.rear(m,[...bar.map(([x,y])=>[x,y+.009]),...bar.slice().reverse().map(([x,y])=>[x,y-.009])],'tail',undefined,.003);
 decal.rear(m,[[-.95,.14],[.95,.14],[.92,.40],[.60,.44],[-.60,.44],[-.92,.40]],'trim',carbon,.0014);
 for(const s of [-1,1])decal.rear(m,roundRect(s*.74,.34,.26,.16,.03),'grille',dark,.0024);
 {const st=m.parts.length;box(m,0,.07,-half+.19,1.70,.05,.40,'trim',carbon);for(const x of [-.66,-.33,0,.33,.66])panel(m,[[x,.09,-half+.34],[x,.09,-half-.02],[x,.27,-half-.02],[x,.12,-half+.34]],.018,'trim');
  for(const x of [-.09,.09]){const z0=-half+.06;(m.exhausts||(m.exhausts=[])).push([x,.30,z0-.13,.045]);revolve(m,0,0,0,[[.0,.052],[.0,.040],[-.12,.040],[-.12,.052]],detail===0?10:20,'metal','#8f979d');const pp=m.parts[m.parts.length-1];for(const v of pp.v){const X=v[0];v[0]=x+v[2];v[2]=z0+X;v[1]=.30+v[1];}orientSolid(pp);}
  for(const q of m.parts.slice(st))if(q.material==='trim')q.faces.forEach(f=>f.color??=carbon);}
 {const st=m.parts.length,deckY=topY(sec,-1.95,.30);
  for(const s of [-1,1]){
   // Swan-neck supports rise from the engine cover and hook over the main plane.
   const d0=topY(sec,-2.0,.32),d1=topY(sec,-2.14,.32);
   panel(m,[[s*.32,d0-.02,-1.98],[s*.32,d1-.02,-2.14],[s*.32,1.17,-2.29],[s*.32,1.27,-2.35],[s*.32,1.295,-2.31],[s*.32,1.29,-2.22],[s*.32,1.17,-2.17],[s*.32,d0+.06,-2.03]],.024,'trim');m.parts[m.parts.length-1].faces.forEach(f=>f.color=carbon);
   // Red end plates with a curved leading edge.
   const ep=[[-2.50,1.19],[-2.50,1.335],[-2.45,1.35],[-2.25,1.325],[-2.13,1.25],[-2.11,1.15],[-2.22,1.12],[-2.42,1.14]].map(([z,y])=>[s*1.0,y,z]);panel(m,ep,.022,'accent');m.parts[m.parts.length-1].faces.forEach(f=>f.color=red);
  }
  const plane=(pts,col)=>{const r=pts.map(([z,y,t])=>[[-.99,y-t,z],[-.99,y,z],[.99,y,z],[.99,y-t,z]]),p={v:r.flat(),faces:[],closed:true,material:'trim'};for(let i=0;i<r.length-1;i++)for(let k=0;k<4;k++)p.faces.push({i:[i*4+k,i*4+(k+1)%4,(i+1)*4+(k+1)%4,(i+1)*4+k],material:'trim',color:col});const e=(r.length-1)*4;p.faces.push({i:[0,1,2,3],material:'trim',color:col},{i:[e,e+1,e+2,e+3],material:'trim',color:col});orientSolid(p);m.parts.push(p);};
  plane([[-2.46,1.235,.016],[-2.42,1.262,.036],[-2.33,1.272,.040],[-2.24,1.258,.028],[-2.19,1.238,.012]],carbon);
  plane([[-2.50,1.318,.010],[-2.48,1.333,.018],[-2.43,1.328,.016],[-2.40,1.305,.008]],carbon);
  for(const q of m.parts.slice(st))q.component='rearWing';
  m.wingReview={width:2.0,top:1.35,bladeChord:.30,roofHeight:1.28,basis:'Top/3-quarter photo scaling; no manufacturer wing dimension supplied'};}
 // --- Wheels: black centre-lock 10-spoke rims on slicks.
 const wheel={spokes:10,twin:false,spokeW:[.014,.010],spokeD:.03,dish:.035,hub:.06,barrel:'#191c20',spoke:'#24282d',face:'#3a4047',caliper:'#3a4047',lip:'#4a5157',cap:'#d82637'};
 for(const s of [-1,1]){
  wheelSet(m,{...wheel,side:s,x:s*.845,z:zF,R:.34,width:.30,rim:.2286,disc:.19,caliperA:-PI/2-.25,slick:true},detail);
  wheelSet(m,{...wheel,side:s,x:s*.86,z:zR,R:.355,width:.32,rim:.2286,disc:.18,caliperA:PI/2+.25,slick:true},detail);
 }

 // --- Lettering and stickers (plain block type; no crest or sponsor artwork). The 'clean' edition
 // (v110 PlayCanvas player car) keeps only the blue door underline: no writing at all.
 if(ed.clean){const blue2=blue;for(const s of [-1,1])decal.side(m,s,[[.95,.285],[-.05,.285],[-.05,.30],[.95,.30]],'accent',blue2,.0030);}
 else{
 // --- Lettering and stickers (plain block type; no crest or sponsor artwork).
 const white='#f4f4ef',ink='#1b2027',navy='#163f80';
 for(const s of [-1,1]){
  // Race number on the red door panel: dark keyline under white figures.
  livery.side(m,s,'911',.36,.60,.30,ink,.0032,{wide:1.05,weight:.27,round:true,inset:.095});
  livery.side(m,s,'911',.36,.60,.30,white,.0040,{wide:1.05,weight:.19,round:true,inset:.095});
  // Lower-door wordmark on a blue underline, and model sticker on the front wing.
  decal.side(m,s,[[.95,.285],[-.05,.285],[-.05,.30],[.95,.30]],'accent',blue,.0030);
  livery.side(m,s,'PORSCHE',.45,.345,.062,white,.0036,{wide:1.45,weight:.16,gap:.42});
  decal.side(m,s,roundRect(1.40,.69,.26,.075,.012).map(([z,y])=>[z,y]),'accent',white,.0030);
  if(detail>0)livery.side(m,s,'GT3 R',1.40,.69,.042,navy,.0038,{wide:1.2,weight:.18});
  // Rear-quarter script and a row of small contingency stickers behind the front arch.
  if(detail>0)livery.side(m,s,'RENNSPORT',-1.86,.50,.05,ink,.0032,{wide:1.1,weight:.16});
  if(detail>0)for(const [z,y,w,c]of [[1.02,.47,.13,white],[1.02,.40,.13,ink],[1.02,.33,.13,'#e6c229']]){decal.side(m,s,roundRect(z,y,w,.05,.006),'accent',c,.0030);decal.side(m,s,[[z-w*.38,y-.007],[z+w*.38,y-.007],[z+w*.38,y+.007],[z-w*.38,y+.007]],'accent',c===ink?white:ink,.0036);}
  // Door-pillar driver name strip.
  decal.side(m,s,roundRect(-.20,.985,.30,.045,.008),'accent',white,.0030);
 }
 // Windscreen sun strip with the wordmark, read from the front.
 {const z0=Z(.30),z1=Z(.42);decal.top(m,[[-.53,z0],[.53,z0],[.545,z1],[-.545,z1]],'accent',ink,.0030);
  livery.top(m,'PORSCHE',0,(z0+z1)/2,.075,white,[-1,0],[0,-1],.0038,{wide:1.6,weight:.15,gap:.42});}
 // Nose: small white roundel number board on the red hood band.
 decal.top(m,ellipse(0,2.17,.065,.05,20),'accent',white,.0030);livery.top(m,'911',0,2.17,.045,ink,[-1,0],[0,-1],.0038,{weight:.2,round:true,inset:.1});
 // Rear: wordmark under the light bar and a tow-point arrow.
 if(detail>0)livery.rear(m,'PORSCHE',0,.665,.042,ink,.0032,{wide:1.7,weight:.15,gap:.45});
 decal.rear(m,[[.62,.52],[.70,.52],[.70,.50],[.74,.535],[.70,.57],[.70,.55],[.62,.55]],'accent','#e6c229',.0030);
 // Wing: big wordmark across the main plane (read from behind) and script on the end plates.
 {const prof=[[-2.46,1.235],[-2.42,1.262],[-2.33,1.272],[-2.24,1.258],[-2.19,1.238]],wy=z=>profileAt(prof,z)+.004;
  livery.free(m,'PORSCHE',.12,([a,b])=>{const z=-2.325+b;return [a,wy(z),z];},white,{wide:1.75,weight:.15,gap:.45});
  if(detail>0)for(const s of [-1,1])livery.free(m,'RENNSPORT',.04,([a,b])=>[s*1.013,1.30+b,-2.30-s*a*(-1)*1],white,{wide:1.1,weight:.16});}
 }
 // Tyre sidewall markings: two white arcs per tyre.
 if(detail>0)for(const [z,R,rim,w,x0]of [[zF,.34,.2286,.30,.845],[zR,.355,.2286,.32,.86]])for(const s of [-1,1]){const x=s*(x0+w*.508),r0=rim+(R-rim)*.42,r1=rim+(R-rim)*.56;
  for(const c of [0,PI]){const pts=[];const n=detail===0?6:14;for(let j=0;j<=n;j++){const a=c-.55+j/n*1.1;pts.push([x,R+Math.cos(a)*r1,z+Math.sin(a)*r1]);}for(let j=n;j>=0;j--){const a=c-.55+j/n*1.1;pts.push([x,R+Math.cos(a)*r0,z+Math.sin(a)*r0]);}patch(m,pts,'trim');const p=m.parts[m.parts.length-1];p.faces[0].color='#e9ebe8';p.component='wheel';}}
 mountSurfaces(m,[body]);delete m.decalSkin;m.bounds={min:[-1.08,0,-half-.20],max:[1.08,1.36,half+.10]};
 // Layered race rear: tall diffuser strakes, corner vent cut-outs, raised light-bar
 // housing, rain light, tow strap and a louvred deck between the wing stands.
 {const st=m.parts.length;
  for(const s of [-1,1]){decal.rear(m,[[s*.62,.46],[s*.95,.48],[s*.95,.62],[s*.66,.60]],'grille','#07090b',.0030);for(let j=0;j<3;j++)decal.rear(m,[[s*.64,.49+j*.04],[s*.94,.51+j*.04],[s*.94,.52+j*.04],[s*.64,.50+j*.04]],'trim','#2a3036',.0036);}
  const y0=.735;box(m,0,y0-.035,-half-.012,1.66,.07,.03,'trim',carbon);
  for(let j=0;j<=12;j++){const x=-.78+j*.13;box(m,x,y0,-half-.03,.10,.018,.012,'tail');}
  box(m,0,.50,-half-.02,.10,.07,.02,'tail','#9d2531');box(m,0,.20,-half-.06,.06,.08,.04,'trim','#d82637');
  for(const x of [-.70,-.46,-.23,0,.23,.46,.70])panel(m,[[x,.06,-half+.46],[x,.06,-half-.10],[x,.34,-half-.10],[x,.30,-half+.05],[x,.10,-half+.46]],.018,'trim');
  box(m,0,.065,-half+.12,1.80,.025,.42,'trim',carbon);
  for(let j=0;j<7;j++){const z=-half+.55+j*.06;decal.top(m,[[-.30,z],[.30,z],[.30,z+.025],[-.30,z+.025]],'grille','#0b0e11',.0032);}
  for(const q of m.parts.slice(st))if(q.material==='trim'&&q.closed)q.faces.forEach(f=>f.color??=carbon);}
 mountSurfaces(m,[body]);
 // User preference (2026-11-05): a shorter tail. Rear overhang 1.31 m -> 1.14 m.
 shortenRear(m,zR-.42,(1.14-.42)/(1.31-.42),-.085);m.l=L-.17;return m;
}
