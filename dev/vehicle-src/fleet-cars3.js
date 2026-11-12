/* ===================== Revision batch 3 (2026-11-05 night) ========================= */
const wheelZ=m=>{const zs=m.parts.filter(p=>p.component==='wheel').map(p=>p.v.reduce((a,v)=>a+v[2],0)/p.v.length);return [Math.max(...zs),Math.min(...zs)];};
const bodyOf=m=>m.parts.find(p=>p.component==='body');
/* ------------------------------ Koenigsegg Jesko Attack (edition) ------------------
 * Jesko body with the Attack's downforce kit: deep carbon splitter with canards and the
 * tall swan-neck wing with upswept end plates (top ~1.30 m), from the side and rear photos. */
FLEET.jesko_attack=(paint,ed,detail)=>{
 const E=ed||editions.jesko,m=FLEET.jesko(E.base,E,detail);m.variantId='jesko_attack';m.name='Koenigsegg Jesko Attack';m.cabin='jesko';m.edition=E;
 const half=m.l/2,sec=m.section,[zF,zR]=wheelZ(m),cf='#1c1f24';
 m.parts=m.parts.filter(p=>p.component!=='rearWing');
 const st=m.parts.length;
 box(m,0,.075,half-.20,1.70,.025,.24,'trim',cf);
 for(const s of [-1,1]){for(const [y,dz,w]of [[.24,0,.14],[.33,-.05,.11]])panel(m,[[s*.86,y,half-.18+dz],[s*(.86+w),y+.01,half-.26+dz],[s*(.86+w-.01),y+.03,half-.38+dz],[s*.86,y+.03,half-.34+dz]],.012,'trim'),m.parts[m.parts.length-1].faces.forEach(f=>f.color=cf);
  panel(m,[[s*.98,.10,half-.40],[s*.98,.10,zF+.10],[s*.98,.22,zF+.10],[s*.98,.18,half-.40]],.012,'trim');m.parts[m.parts.length-1].faces.forEach(f=>f.color=cf);}
 for(const q of m.parts.slice(st))q.component='splitter';
 wing2(m,{span:1.0,chord:.40,z:zR-.02,y:1.20,thick:.05,col:cf,gurney:E.base,plates:{above:.14,below:.05,col:cf},mounts:[-.30,.30],swan:true,mountZ:zR+.15,mountCol:cf,base:(x,z)=>topY(sec,z,x)});
 m.h=1.34;m.bounds={min:[-1.12,0,-half-.2],max:[1.12,1.36,half+.25]};return m;};
/* ------------------------------ Corvette C8.R (edition) ----------------------------
 * C8 body widened to 2.05 m with the GTLM kit: splitter, dive planes, swan-neck wing,
 * yellow with a grey centre stripe, grey/black lower body, red mirrors, white number
 * boards. No sponsor or brand marks.                                                  */
FLEET.c8r=(paint,ed,detail)=>{
 const E=ed||editions.corvette,m=FLEET.corvette(E.base,null,detail);m.variantId='c8r';m.name='Chevrolet Corvette C8.R';m.cabin='c8r';m.edition=E;
 const half=m.l/2,sec=m.section,body=bodyOf(m),[zF,zR]=wheelZ(m),grey='#7c858c',cf='#1c1f24',red='#c3202b';
 m.parts=m.parts.filter(p=>p.component!=='rearWing');
 for(const f of body.faces){if(f.material!=='paint')continue;const y=f.i.reduce((a,i)=>a+body.v[i][1],0)/f.i.length;if(y<.30)f.color='#2a2e33';}
 for(const p of m.parts)if(p.component==='mirror')for(const f of p.faces)if(f.material==='paint')f.color=red;
 for(const s of [-1,1]){
  decal.side(m,s,[[zF-.42,.30],[zR+.42,.30],[zR+.55,.44],[zF-.60,.40]],'accent',grey,.0024);
  decal.side(m,s,[[zF-.50,.62],[zF-.95,.46],[zF-1.30,.34],[zF-1.20,.32],[zF-.85,.42]],'accent',cf,.0028);
  decal.side(m,s,roundRect(zF-1.20,.66,.40,.30,.02),'accent','#f4f4ef',.0030);
  livery.side(m,s,'3',zF-1.20,.66,.22,'#15181b',.0036,{weight:.22});
  decal.side(m,s,[[zR+.62,.58],[zR+.40,.70],[zR+.38,.66],[zR+.60,.54]],'accent',cf,.0028);
 }
 decal.top(m,[[-.18,half-.08],[.18,half-.08],[.18,-half+.30],[-.18,-half+.30]],'accent',grey,.0020);
 decal.top(m,[[-.012,half-.08],[.012,half-.08],[.012,-half+.30],[-.012,-half+.30]],'accent',E.base,.0030);
 decal.top(m,roundRect(0,zF+.35,.30,.24,.03),'accent','#f4f4ef',.0034);livery.top(m,'3',0,zF+.35,.16,'#15181b',[-1,0],[0,-1],.004,{weight:.22});
 const st=m.parts.length;
 box(m,0,.07,half-.18,1.70,.025,.26,'trim',cf);
 for(const s of [-1,1])for(const [y,dz]of [[.26,0],[.36,-.06]])panel(m,[[s*.84,y,half-.15+dz],[s*.98,y+.01,half-.24+dz],[s*.97,y+.03,half-.36+dz],[s*.84,y+.03,half-.32+dz]],.012,'trim'),m.parts[m.parts.length-1].faces.forEach(f=>f.color=cf);
 for(const x of [-.6,-.3,0,.3,.6])panel(m,[[x,.08,-half+.40],[x,.08,-half-.12],[x,.36,-half-.12],[x,.12,-half+.40]],.016,'trim');
 for(const q of m.parts.slice(st))q.faces.forEach(f=>f.color??=cf);
 wing2(m,{span:.92,chord:.32,z:-half+.30,y:1.22,thick:.04,col:cf,gurney:red,plates:{above:.08,below:.10,col:red},mounts:[-.28,.28],swan:true,mountZ:-half+.40,mountCol:cf,base:(x,z)=>topY(sec,z,x)});
 mountSurfaces(m,[body]);
 const k=2.05/1.934;for(const p of m.parts){const seen=new Set();for(const v of p.v){if(seen.has(v))continue;seen.add(v);v[0]*=k;}for(const f of p.faces)if(f.i.length>=3){const n=newell(p.v,f.i);if(Math.hypot(...n)>.5)f.normal=n;}}
 m.w=2.05;m.h=1.26;m.bounds={min:[-1.12,0,-half-.25],max:[1.12,1.28,half+.2]};return m;};
/* ------------------------------ Skyline GT-R R34 edition livery ---------------------
 * Keeps the earlier (preferred) body. Livery from the photos: a field of blue slashes,
 * top leaning rearward, bounded below by the sill and above by a line rising from mid
 * door to the belt at the rear quarter; a light-blue leading edge on each slash; twin
 * blue stripes over hood, roof, boot and down the front bumper.                        */
function clipPoly(poly,clip){let out=poly;for(let i=0;i<clip.length;i++){const a=clip[i],b=clip[(i+1)%clip.length],inside=p=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>=0,inp=out;out=[];
  for(let j=0;j<inp.length;j++){const p=inp[j],q=inp[(j+1)%inp.length],ip=inside(p),iq=inside(q);if(ip)out.push(p);if(ip!==iq){const d1=(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]),d2=(b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]),t=d1/(d1-d2);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}}if(out.length<3)return [];}return out;}
{const base=FLEET.r34;
 FLEET.r34=(paint,ed,detail)=>{const m=base(paint,ed,detail);if(!ed||m.__liv)return m;m.__liv=true;
  const half=m.l/2,[zF,zR]=wheelZ(m),blue='#1f4fbf',lt='#69a3ea',st=m.parts.length;
  for(const s of [-1,1]){
   // region (z,y), counter-clockwise when seen with z to the right
   const zf=zF+.30,zr=-half+.08,reg=[[zr,.20],[zf,.20],[zf,.40],[zF-.55,.56],[zR+.25,.86],[zr,.88]].map(([z,y])=>[-z,y]).reverse();
   for(let k=0;k<22;k++){const z=zf-k*.24,w=.17,lean=.48,q=[[z,.18],[z-w,.18],[z-w-lean,.92],[z-lean,.92]].map(([a,b])=>[-a,b]);
    const c=clipPoly(q,reg);if(c.length)decal.side(m,s,c.map(([a,b])=>[-a,b]),'accent',blue,.0026);
    const e=clipPoly([[z,.18],[z-.035,.18],[z-.035-lean,.92],[z-lean,.92]].map(([a,b])=>[-a,b]),reg);if(e.length)decal.side(m,s,e.map(([a,b])=>[-a,b]),'accent',lt,.0032);}
   decal.side(m,s,[[half-.05,.30],[zF+.40,.30],[zF+.45,.42],[half-.05,.42]],'accent',blue,.0026);
  }
  // Stripes skip the glass: find the windscreen and rear-window spans from the glass decals.
  const gl=[];for(const p of m.parts)if(p.material==='glass'&&p.mountAxis===1&&p.v.length){const zs=p.v.map(v=>v[2]);gl.push([Math.min(...zs)-.03,Math.max(...zs)+.03]);}
  const runs=[[-half+.03,half-.03]];for(const [g0,g1]of gl)for(let r=runs.length-1;r>=0;r--){const [a0,a1]=runs[r];if(g1<=a0||g0>=a1)continue;runs.splice(r,1,...[[a0,g0],[g1,a1]].filter(([u,v])=>v-u>.05));}
  for(const s of [-1,1]){const a=.045,b=.30;for(const [z0,z1]of runs)decal.top(m,[[s*a,z1],[s*b,z1],[s*b,z0],[s*a,z0]],'accent',blue,.0034);
   decal.front(m,[[s*a,.14],[s*b,.14],[s*b,.56],[s*a,.56]],'accent',blue,.0050);decal.rear(m,[[s*a,.62],[s*b,.62],[s*b,.98],[s*a,.98]],'accent',blue,.0034);
   decal.rear(m,[[s*.70,.20],[s*.86,.20],[s*.80,.40],[s*.64,.40]],'accent',blue,.0034);}
  mountSurfaces(m,[bodyOf(m)]);return m;};
}
/* ------------------------------ Ford Raptor fronts (R and gen 1) -------------------- */
function raptorFront(c,gen){
 const bc=(m,x,y,z,w,h,l,mat,col)=>box(m,x,y-h/2,z,w,h,l,mat,col);
 const {m,sec,half,zF}=c,blk='#14171a',amber='#e8a43a',zf=half,st=m.parts.length;
 if(gen==='R'){
  bc(m,0,1.165,zf+.005,1.94,.47,.03,'trim',blk);bc(m,0,1.165,zf+.022,1.40,.40,.01,'grille','#07090b');
  for(const s of [-1,1])for(const [y,h,dy]of [[1.32,.035,-.02],[1.165,.10,0],[1.01,.035,.02]]){const v=[[s*.02,y-h/2,zf+.025],[s*.70,y-h/2+dy,zf+.025],[s*.70,y+h/2+dy,zf+.025],[s*.02,y+h/2,zf+.025],[s*.02,y-h/2,zf+.05],[s*.70,y-h/2+dy,zf+.05],[s*.70,y+h/2+dy,zf+.05],[s*.02,y+h/2,zf+.05]];prism8(m,v,'trim','#2b3137');}
  for(const y of [1.245,1.085])for(let k=-5;k<=5;k++)bc(m,k*.125,y,zf+.035,.022,.07,.02,'trim','#2b3137');
  for(const x of [-.26,0,.26])bc(m,x,1.375,zf+.04,.13,.028,.012,'head',amber);
  for(const s of [-1,1]){bc(m,s*.87,1.165,zf+.03,.30,.40,.02,'glass','#1b2731');
   for(const y of [1.25,1.08]){bc(m,s*.86,y,zf+.045,.10,.09,.01,'metal','#9aa3aa');bc(m,s*.86,y,zf+.051,.065,.06,.006,'head','#f2f8ff');}
   bc(m,s*1.005,1.15,zf+.047,.03,.38,.012,'head','#f2f8ff');bc(m,s*.80,1.355,zf+.047,.42,.026,.012,'head',amber);}
  bc(m,0,.83,zf+.04,1.96,.22,.16,'trim',blk);for(const s of [-1,1]){bc(m,s*.92,.84,zf+.125,.16,.06,.01,'head','#e6e6e6');bc(m,s*.60,.84,zf+.125,.20,.10,.01,'grille','#0b0d10');}
  bc(m,0,.62,zf+.10,1.48,.22,.18,'metal','#a9b0b6');bc(m,0,.61,zf+.192,.56,.11,.01,'grille','#0b0d10');for(const s of [-1,1])bc(m,s*.52,.64,zf+.192,.26,.13,.01,'trim',blk);
  bc(m,0,.49,zf+.05,1.30,.05,.22,'metal','#7f878d');for(const s of [-1,1])bc(m,s*.45,.52,zf+.16,.06,.05,.04,'metal','#c3202b');
 }else{
  bc(m,0,1.18,zf+.01,1.30,.40,.03,'trim',blk);bc(m,0,1.18,zf+.027,1.22,.33,.01,'grille','#07090b');
  for(let r=0;r<5;r++)for(let k=0;k<12;k++){const x=-.56+k*.102+(r%2)*.05,y=1.05+r*.065;if(Math.abs(x)<.58)bc(m,x,y,zf+.032,.06,.02,.012,'trim','#262c32');}
  bc(m,0,1.18,zf+.04,1.24,.085,.02,'trim','#22272c');
  for(const s of [-1,1]){decal.front(m,[[s*.66,1.02],[s*1.0,1.04],[s*1.03,1.30],[s*.66,1.33]],'trim',blk,.0016);decal.front(m,[[s*.69,1.05],[s*.98,1.06],[s*1.0,1.28],[s*.69,1.30]],'glass','#1b2731',.0024);
   decal.front(m,ellipse(s*.84,1.20,.07,.07,20),'metal','#9aa3aa',.003);decal.front(m,ellipse(s*.84,1.20,.05,.05,18),'head','#f2f8ff',.0036);decal.front(m,[[s*.70,1.06],[s*.97,1.07],[s*.97,1.11],[s*.70,1.10]],'head',amber,.0034);}
  bc(m,0,.84,zf+.05,1.96,.30,.16,'trim','#2b3036');for(const s of [-1,1]){bc(m,s*.86,.84,zf+.132,.22,.13,.01,'grille','#0b0d10');bc(m,s*.42,.90,zf+.14,.30,.10,.02,'trim',blk);}
  bc(m,0,.80,zf+.132,.56,.12,.01,'grille','#0b0d10');
  bc(m,0,.62,zf+.07,1.24,.18,.15,'metal','#a9b0b6');for(const s of [-1,1])bc(m,s*.34,.62,zf+.147,.13,.08,.01,'grille','#0b0d10');
 }
 if(gen!=='R')for(const p of m.parts.slice(st)){const seen=new Set();for(const v of p.v){if(seen.has(v))continue;seen.add(v);v[1]-=.08;}}
 // Seat every fascia part on the actual nose: its back face goes to the skin at its x,y.
 const body=bodyOf(m);let face;try{face=fasciaSampler(body,1);}catch(e){face=null;}
 for(const p of m.parts.slice(st)){p.component='frontFascia';if(!face||p.mountAxis!==undefined)continue;const xs=p.v.map(v=>v[0]),ys=p.v.map(v=>v[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
  let zs;try{zs=face(clamp(cx,-.9,.9),clamp(cy,.5,1.4));}catch(e){zs=null;}if(zs===null)continue;const dz=Math.min(0,zs-zf),seen=new Set();for(const v of p.v){if(seen.has(v))continue;seen.add(v);v[2]+=dz;}}
}
function raptorHood(c,gen,ws){
 const {m,sec,zF}=c,z0=zF+.45,z1=ws+.08,zc=(z0+z1)/2,len=z0-z1;
 if(gen==='R'){decal.top(m,roundRect(0,zc,1.02,len+.06,.10),'metal','#b8bec3',.0018);decal.top(m,roundRect(0,zc,.94,len,.08),'trim','#23272b',.0026);
  const zv=z1+.22,yv=topY(sec,zv,0);box(m,0,yv-.02,zv,.72,.10,.34,'trim','#1b1e22');for(const x of [-.22,0,.22])box(m,x,yv+.08,zv,.03,.03,.30,'trim','#2b3036');box(m,0,yv+.03,zv+.172,.66,.05,.01,'grille','#07090b');}
 else{decal.top(m,roundRect(0,z1+.18,1.30,.28,.04),'trim','#23272b',.0022);for(const s of [-1,1])decal.top(m,roundRect(s*.45,z1+.20,.30,.12,.02),'grille','#07090b',.0032);}
}
function makeRaptor(o){
 const S=fleetSpecM(o.PM,o.D),G=glassM(S,o.D),Z=S.map.zm;
 return (paint,ed,detail)=>buildGenerated({endFacing:.35,id:'raptor',variantId:o.variant,name:o.name,cabin:'raptor',w:2.20,h:o.D.H,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:o.R,width:.32,rim:.216,x:.92,disc:.18,caliperA:-PI/2-.3},{R:o.R,width:.32,rim:.216,x:.92,disc:.17,caliperA:PI/2+.3}],wheelStyle:{...W5,twin:false,spokes:6,spoke:'#15181b',face:o.gen==='R'?'#24282d':'#3a4047',caliper:'#3a4047',lip:'#24282d',barrel:'#15181b'},
  details:c=>{const {m,sec,half,zF,zR}=c,blk='#14171a',amber='#e8a43a',[ce,be]=o.bed;
   stdBody(c,{cuts:o.cuts.map(Z),cutTop:o.D.H-.10,sillTop:.66,handle:[Z(o.handle),1.40],mirror:[Z(o.mirror),1.60,.18,.26,.20],mirrorCol:blk});
   for(const s of [-1,1])for(const z of [zF,zR]){const v=[],n=12,r0=o.R+.13,r1=o.R+.23;for(const [r,x]of [[r1,s*1.0],[r1,s*1.10],[r0,s*1.10],[r0,s*1.0]])for(let j=0;j<=n;j++){const a=-PI/2+j/n*PI;v.push([x,o.R+Math.cos(a)*r,z+Math.sin(a)*r]);}
    const f=[];for(let k=0;k<4;k++)for(let j=0;j<n;j++){const a=k*(n+1)+j,b=((k+1)%4)*(n+1)+j;f.push([a,a+1,b+1,b]);}f.push([0,n+1,2*(n+1),3*(n+1)],[n,4*(n+1)-1,3*(n+1)-1,2*(n+1)-1]);const p={v,faces:f.map(i=>({i,material:'trim',color:blk})),closed:true,material:'trim'};orientSolid(p);m.parts.push(p);}
   sides(m,[[zF-.62,1.30],[zF-.78,1.26],[zF-.80,1.08],[zF-.66,1.12]],'grille',blk,.002);
   for(const s of [-1,1])box(m,s*1.02,.58,Z(o.step),.14,.045,1.55,'trim',blk);
   /* bed cover and rails kept inside the body's rounded shoulder: at x=1.0 the flat decals cut through the side panel */
   decal.top(m,roundRect(0,(Z(ce)+Z(be))/2,1.66,Z(ce)-Z(be),.04),'trim','#1a1d21',.002);
   for(const s of [-1,1])decal.top(m,[[s*.84,Z(ce-.02)],[s*.95,Z(ce-.02)],[s*.95,Z(be+.05)],[s*.84,Z(be+.05)]],'trim',blk,.0024);
   raptorHood(c,o.gen,Z(o.ws));raptorFront(c,o.gen);
   if(o.gen==='R')for(let j=-2;j<=2;j++)box(m,j*.16,topY(sec,Z(o.roofF),0)+.012,Z(o.roofF),.06,.02,.03,'head',amber);
   for(const s of [-1,1])decal.rear(m,roundRect(s*.96,1.30,.10,.42,.02),'tail',undefined,.0026);
   box(m,0,.72,-half-.03,1.92,.28,.10,'trim',o.gen==='R'?blk:'#2b3036');decal.rear(m,[[-.22,.92],[.22,.92],[.22,1.03],[-.22,1.03]],'plate','#e2e3dc',.0016);
   for(const s of [-1,1])exhaustTip(m,s*.62,.56,-half-.02,.055,.06,detail);
  }},paint,ed,detail);
}
FLEET.raptor=makeRaptor({gen:'R',variant:'raptor',name:C.raptor.name,R:.47,bed:[3.80,5.70],cuts:[1.82,2.78],handle:2.55,mirror:1.92,step:2.70,ws:1.72,roofF:2.30,
 D:{flatFront:true,endRoundRear:.015,L:5.80,H:2.03,wb:3.686,Wf:1.04,Wr:1.0,waist:0,roof:.74,aBase:.84,cBase:.78,beltIn:.13,crestIn:.05,crestInH:.06,hood:.74,floor:.45,sill:.60,noseBottom:.55,tailBottom:.62,yw:1.20,fr:.20,rr:.06,tipF:.92,tipR:.97,wheels:[{R:.47},{R:.47}],archGap:.09,roofDrop:.03,noRearGlass:true,cabBlend:.05},
 PM:{fOH:.95,top:[[0,1.40],[.02,1.44],[.2,1.46],[.7,1.48],[1.3,1.51],[1.72,1.53],[2.0,1.80],[2.25,1.99],[2.6,2.03],[3.55,2.03],[3.68,2.0],[3.72,1.80],[3.74,1.60],[3.78,1.58],[5.72,1.58],[5.80,1.52]],
  belt:[[1.72,1.54],[3.70,1.56]],shoulder:[[0,1.38],[.2,1.43],[1.0,1.47],[1.72,1.52],[3.7,1.55],[5.8,1.57]],ws:1.72,roofF:2.25,roofR:3.55,rw:3.72,
  dlo:[[1.82,1.56],[2.12,1.88],[2.30,1.96],[3.55,1.96],[3.62,1.56]],glass:[[[1.90,1.58],[2.15,1.88],[2.32,1.93],[2.75,1.93],[2.75,1.58]],[[2.85,1.93],[3.52,1.93],[3.55,1.58],[2.85,1.58]]]}});
{
 const PM=pxPM({x0:15,axF:130,axR:640,x1:775,ground:268,kv:1.99/250,fOH:.83,wb:3.67,rOH:.97},{
  top:[[15,170],[16,104],[26,98],[80,92],[150,86],[215,82],[225,72],[262,42],[300,20],[400,17],[505,18],[515,40],[520,80],[540,80],[770,78],[775,100],[775,170]],
  belt:[[220,84],[518,84]],shoulder:[[18,110],[80,94],[220,86],[518,86],[770,82]],ws:220,roofF:300,roofR:505,rw:515,
  dlo:[[230,84],[268,45],[300,24],[505,24],[510,84]],glass:[[[248,82],[285,45],[305,30],[385,30],[385,82]],[[398,30],[500,30],[502,82],[398,82]]]});
 const d=PM.d;
 FLEET.raptor_g1=makeRaptor({gen:'G1',variant:'raptor',name:'Ford F-150 SVT Raptor',R:.435,bed:[d(525),d(770)],cuts:[d(232),d(392)],handle:d(360),mirror:d(240),step:d(390),ws:d(220),roofF:d(320),
  D:{flatFront:true,endRoundRear:.015,L:5.47,H:1.99,wb:3.67,Wf:1.04,Wr:1.0,waist:0,roof:.74,aBase:.84,cBase:.78,beltIn:.13,crestIn:.05,crestInH:.06,hood:.74,floor:.42,sill:.56,noseBottom:.52,tailBottom:.60,yw:1.15,fr:.20,rr:.06,tipF:.90,tipR:.97,wheels:[{R:.435},{R:.435}],archGap:.09,roofDrop:.03,noRearGlass:true,cabBlend:.05},PM});
}
/* ------------------------------ Miata twin-turbo LS bay (photos) ------------------------
 * Hood off. Turbos sit where the pop-up lamps were, facing forward with lit halo rings;
 * stainless dump tubes stand up behind them, red BOVs and couplers, a black intake
 * plenum with a polished elbow running forward to the intercooler, black corner plates
 * and the row of vent holes across the nose.                                            */
lsDetail=function(m,detail){const half=m.l/2,zc=half-.82,n=detail===0?10:20,st=m.parts.length;
 const cyl=(x,y,z,r,len,mat,col,axis='z')=>{revolve(m,0,0,0,[[0,r],[-len,r],[-len,.0001],[0,.0001]],n,mat,col);const p=m.parts[m.parts.length-1];for(const v of p.v){const X=v[0];if(axis==='z'){v[0]=x+v[2];v[2]=z+X*-1;v[1]=y+v[1];}else{v[0]=x+v[2];v[2]=z+v[1];v[1]=y-X;}}orientSolid(p);};
 box(m,0,.66,half-1.20,1.10,.12,.03,'metal','#c4cacf');
 box(m,0,.46,half-.40,.92,.18,.06,'metal','#c9cfd3');for(let j=0;j<5;j++)box(m,0,.39+j*.035,half-.37,.90,.008,.01,'metal','#8f979d');
 box(m,0,.46,zc,.42,.24,.52,'metal','#2e3338');box(m,0,.68,zc,.30,.20,.46,'trim','#15181b');box(m,0,.80,zc+.05,.24,.06,.26,'trim','#1e2226');
 beam(m,[0,.68,zc+.26],[0,.60,half-.46],.07,'metal','#d0d5d8');beam(m,[0,.60,half-.46],[0,.50,half-.43],.065,'metal','#d0d5d8');
 for(const s of [-1,1])box(m,s*.09,.57,half-.47,.07,.09,.09,'paint','#b41f26');
 for(const s of [-1,1]){const tx=s*.50,ty=.60,tz=half-.40;
  cyl(tx,ty,tz,.12,.14,'metal','#a9b0b6');cyl(tx,ty,tz+.002,.085,.01,'head','#f4f8ff');cyl(tx,ty,tz+.004,.065,.012,'grille','#07090b');
  box(m,tx,ty,tz-.22,.22,.22,.16,'trim','#2f2b27');
  beam(m,[s*.40,ty,tz-.08],[s*.12,.58,half-.46],.045,'metal','#c9cfd3');
  cyl(s*.30,.72,half-.62,.045,.06,'paint','#b41f26','y');
  for(const [x,z,r,h]of [[.40,half-.70,.05,.40],[.28,half-.86,.04,.32]])beam(m,[s*x,.55,z],[s*x,.55+h,z-.02],r,'metal','#c2ad8f');
  beam(m,[s*.24,.62,zc+.20],[s*.40,.60,tz-.22],.04,'metal','#7b8288');
  decal.top(m,[[s*.38,half-.22],[s*.80,half-.36],[s*.80,half-.58],[s*.40,half-.48]],'trim','#101316',.0034);}
 for(let k=-4;k<=4;k++)decal.front(m,ellipse(k*.085,.30,.026,.022,10),'grille','#0b0d10',.0034);
 const dy=topY(m.section,half-.75,0)-.58;for(const p of m.parts.slice(st)){if(p.mountAxis!==undefined)continue;const seen=new Set();for(const v of p.v){if(seen.has(v))continue;seen.add(v);v[1]+=dy;}}
 for(const p of m.parts.slice(st))p.component='engine';
};

/* ------------------------------ Miata extra detail ---------------------------------- */
function miataMore(m,detail){const half=m.l/2,sec=m.section,[zF,zR]=wheelZ(m),st=m.parts.length,dk='#15181b';
 for(const s of [-1,1]){
  decal.side(m,s,roundRect(zF+.42,.50,.10,.035,.01),'head','#e8a43a',.0024);decal.side(m,s,roundRect(zR-.42,.55,.10,.035,.01),'tail','#b82a32',.0024);
  decal.side(m,s,roundRect(zF-1.05,.66,.14,.022,.008),'metal','#8b949b',.0024);
  surfaceLine(m,[[s*3,.70,zF-.42],[s*3,.30,zF-.44]],.005,'seam','#2c343b',0,.0012);surfaceLine(m,[[s*3,.70,zF-1.30],[s*3,.30,zF-1.28]],.005,'seam','#2c343b',0,.0012);
  decal.side(m,s,[[zF-.40,.17],[zR+.40,.17],[zR+.40,.20],[zF-.40,.20]],'trim',dk,.0016);}
 decal.side(m,1,ellipse(zR-.10,.68,.05,.05,14),'seam','#3a4148',.0024);
 // trunk and hood shut lines, third brake light, folded top, tail lamp segments, plate recess
 surfaceLine(m,[[-.62,3,zR-.05],[-.64,3,-half+.20],[.64,3,-half+.20],[.62,3,zR-.05],[-.62,3,zR-.05]],.005,'seam','#2c343b',1,.0014);
 box(m,0,topY(sec,-half+.18,0)+.012,-half+.18,.28,.02,.03,'tail');
 const zt=zR+.62,yt=topY(sec,zt,0);box(m,0,yt+.07,zt,1.12,.12,.32,'trim','#1c2024');box(m,0,yt+.14,zt-.02,1.0,.03,.24,'trim','#262b30');
 for(const s of [-1,1]){decal.rear(m,[[s*.33,.635],[s*.47,.632],[s*.47,.698],[s*.34,.70]],'head','#e8a43a',.0040);decal.rear(m,[[s*.62,.623],[s*.78,.617],[s*.77,.688],[s*.62,.692]],'head','#e6e8ea',.0040);}
 decal.rear(m,[[-.24,.42],[.24,.42],[.24,.57],[-.24,.57]],'trim',dk,.0010);
 // front: under-grille lip, small corner vents
 decal.front(m,[[-.70,.17],[.70,.17],[.66,.21],[-.66,.21]],'trim',dk,.0020);for(const s of [-1,1])decal.front(m,roundRect(s*.55,.27,.14,.05,.02),'grille',dk,.0024);
 if(detail>0)for(const s of [-1,1])beam(m,[s*.52,topY(sec,half-.92,.52)+.01,half-.92],[s*.48,topY(sec,half-.95,.48)+.02,half-.95],.004,'metal','#59626a');
}
{const mb=FLEET.miata;FLEET.miata=(paint,ed,detail,c)=>{const m=mb(paint,ed,detail,c);if(!m.__more){m.__more=true;miataMore(m,detail);mountSurfaces(m,[bodyOf(m)]);}return m;};}
