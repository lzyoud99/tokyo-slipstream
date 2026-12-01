/* ------------------------------ Motorcycles ---------------------------------
 * Built from measured side photos. Units: metres; x right, y up, z forward;
 * origin on the ground at the middle of the wheelbase.
 * Kawasaki Ninja H2 (stock): L 2.085, W 0.77 (mirrors), H 1.125, wb 1.455.
 * Side photo scale: 2.347 mm/px, axles at px (182,487) front and (802,480) rear,
 * ground at py 612; z = (492-px)*k, y = (612-py)*k.                           */
const BK=.002347,bz=px=>(492-px)*BK,by=py=>(612-py)*BK;
// superellipse ring, clockwise from lower-left like the car loft rings
function bikeRing(z,yb,yt,hw,o={}){const n=o.n||12,p=o.p||2.6,yc=(yb+yt)/2,hh=(yt-yb)/2,topW=o.topW??.62,botW=o.botW??.7,out=[];
 for(let i=0;i<n;i++){const t=(250-i*360/n)*Math.PI/180,c=Math.cos(t),s=Math.sin(t),ex=Math.sign(c)*Math.pow(Math.abs(c),2/p),ey=Math.sign(s)*Math.pow(Math.abs(s),2/p);
  const k=ey>0?mix(1,topW,ey):mix(1,botW,-ey);out.push([hw*ex*k+(o.dx||0),yc+hh*ey,z]);}return out;}
function angRing(z,yb,yt,hw,o={}){const h=yt-yb,bw=o.bw??.5,tw=o.tw??.35,hm=o.hm??.55,dx=o.dx||0;
 const L=o.flat?[[bw,0],[1,.22],[1,hm],[(1+tw)/2,.9],[tw,1]]:[[bw,0],[.9,.25],[1,hm],[(1+tw)/2,.86],[tw,1]];const pts=[];
 for(const [fx,fy] of L)pts.push([-hw*fx+dx,yb+h*fy,z]);for(const [fx,fy] of L.slice().reverse())pts.push([hw*fx+dx,yb+h*fy,z]);return pts;}
function flowRings(rings,k=4){if(rings.length<3)return rings;const out=[],n=rings.length,P=i=>rings[Math.max(0,Math.min(n-1,i))];
 for(let i=0;i<n-1;i++)for(let s=0;s<k;s++){const t=s/k,t2=t*t,t3=t2*t,a=P(i-1),b=P(i),c=P(i+1),d=P(i+2);
  out.push(b.map((_,j)=>[0,1,2].map(q=>.5*((2*b[j][q])+(-a[j][q]+c[j][q])*t+(2*a[j][q]-5*b[j][q]+4*c[j][q]-d[j][q])*t2+(-a[j][q]+3*b[j][q]-3*c[j][q]+d[j][q])*t3))));}
 out.push(rings[n-1]);return out;}
function hardLoft(m,rings,mat,k=4){loft(m,flowRings(rings,k),mat==='paint'?'__hard':mat);m.parts.at(-1).crease=.9;const p=m.parts.at(-1);if(mat==='paint'){for(const f of p.faces)f.material='paint';p.material='paint';}return p;}
function tubeN(m,a,b,r,n,mat,color){const axis=norm(sub(b,a)),u=norm(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u),pts=[];
 for(const p of [a,b])for(let j=0;j<n;j++){const an=j/n*Math.PI*2;pts.push(p.map((x,k)=>x+r*(u[k]*Math.cos(an)+v[k]*Math.sin(an))));}
 const f=[Array.from({length:n},(_,j)=>n-1-j),Array.from({length:n},(_,j)=>n+j)];for(let j=0;j<n;j++)f.push([j,(j+1)%n,n+(j+1)%n,n+j]);solid(m,pts,f,mat,color);}
function path(m,pts,r,n,mat,color){for(let i=0;i<pts.length-1;i++)tubeN(m,pts[i],pts[i+1],r,n,mat,color);}
function blob(m,c,rx,ry,rz,n,mat,color,squash){const rings=[];const k=Math.max(4,n/2|0);
 for(let i=0;i<=k;i++){const a=-Math.PI/2+Math.PI*i/k,zz=c[2]+Math.sin(a)*rz*(i===0?.999:i===k?.999:1),s=Math.max(.04,Math.cos(a)),ring=[];
  for(let j=0;j<n;j++){const t=(250-j*360/n)*Math.PI/180;ring.push([c[0]+Math.cos(t)*rx*s,c[1]+Math.sin(t)*ry*s*(squash&&Math.sin(t)<0?squash:1),zz]);}rings.push(ring);}
 rings.reverse();loft(m,rings,mat);const p=m.parts.at(-1);if(color)p.faces.forEach(f=>f.color=color);return p;}
function bikeWheel(m,z,R,rim,w,o,detail){const n=detail===0?14:detail===1?22:36,hub=o.hub||'#2a2d31';
 // tyre: revolved rounded section; rim lip; spokes; disc(s)
 const prof=[[-w/2,rim+.012],[-w/2,R-w*.28],[-w*.38,R-w*.07],[-w*.14,R-.003],[w*.14,R-.003],[w*.38,R-w*.07],[w/2,R-w*.28],[w/2,rim+.012]];
 revolve(m,0,R,z,prof,n,'rubber','#141618');
 revolve(m,0,R,z,[[-w*.42,rim+.014],[-w*.42,rim-.012],[w*.42,rim-.012],[w*.42,rim+.014]],n,'trim',o.rim||'#151719');
 if(o.stripe)for(const s of [-1,1])revolve(m,0,R,z,[[s*w*.43,rim-.002],[s*w*.43,rim-.012],[s*w*.435,rim-.012],[s*w*.435,rim-.002]],n,'trim',o.stripe);
 const sp=o.spokes||5;for(let i=0;i<sp;i++){const a=i/sp*Math.PI*2+(o.rot||0);
  for(const tw of o.twin?[-.16,.16]:[0]){const a2=a+tw;tubeN(m,[0,R+Math.sin(a)*.045,z+Math.cos(a)*.045],[0,R+Math.sin(a2)*(rim-.012),z+Math.cos(a2)*(rim-.012)],o.spokeR||.011,6,'trim',o.rim||'#151719');}}
 revolve(m,0,R,z,[[-.05,.0],[-.05,.045],[.05,.045],[.05,0]],12,'metal',hub);
 for(const x of o.discs||[]){revolve(m,x,R,z,[[-.003,.11],[-.003,o.discR||.165],[.003,o.discR||.165],[.003,.11]],n,'metal','#a9adb1');}}
// H2 mirror: swept, angular kite-shaped housing on a short stalk from the fairing
function mirror(m,s,base,tip,detail){tubeN(m,base,tip,.009,6,'trim','#16181b');
 const out=[[0,.012],[.075,.03],[.175,.022],[.195,.0],[.165,-.034],[.03,-.03]],d=.032,v=[];
 for(const zz of [d/2,-d/2])for(const [x,y] of out)v.push([tip[0]+s*x,tip[1]+y,tip[2]+zz-(x*.18)]);const n=out.length;
 const f=[Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>n+n-1-i)];for(let i=0;i<n;i++)f.push([i,(i+1)%n,n+(i+1)%n,n+i]);solid(m,v,f,'trim','#121416');
 const g=out.map(([x,y])=>[tip[0]+s*(x*.92+.008),tip[1]+y*.82,tip[2]-d/2-.002-(x*.18)]);patch(m,s>0?g.slice().reverse():g,'glass','#9fb4c4');
 if(detail>0){const l=[[.10,-.026],[.17,-.022],[.16,-.032],[.09,-.03]].map(([x,y])=>[tip[0]+s*x,tip[1]+y,tip[2]+d/2+.002-(x*.18)]);patch(m,s>0?l:l.slice().reverse(),'head','#ffcf7a');}}

C.ninja={name:'Kawasaki Ninja H2',l:2.085,w:.77,h:1.125,ax:[(1.0425-.7275)/2.085,(1.0425+.7275)/2.085],roof:[.2,.35,.6,.75],belt:.6,nose:.6,tail:.8,cabin:'ninja',bike:true};
FLEET.ninja=(paint,ed,detail)=>{
 const m={id:'ninja',variantId:'ninja',name:C.ninja.name,l:2.085,w:.77,h:1.125,paint,parts:[],bike:true};
 const RN=detail===0?10:detail===1?14:20,BLACK='#111315',DARK='#1d2024',ENG='#2b2e33',CHROME='#c9ccd0',GREEN='#3cc23a',P=paint;
 const zF=bz(182),zR=bz(802),RF=.296,RR=.312;
 // ---- body: front cowl + side fairing
 // pointed beak with a V-ridge on top and hard shoulder lines (narrow top plane, wide flat sides)
 const cowl=[[100,.73,.80,.012,.1],[110,.69,.85,.06,.12],[130,.655,.905,.115,.16],[170,.64,.948,.17,.22],[220,.595,.962,.215,.3],[272,.505,.93,.24,.36],[318,.458,.852,.24,.4],[358,.44,.75,.22,.45]];
 hardLoft(m,cowl.map(([px,yb,yt,hw,tw])=>angRing(bz(px),yb,yt,hw,{tw,bw:.4,hm:.6,flat:true})),'paint',2);/* big flat planes like the real H2 nose */const body=m.parts.at(-1);body.component='body';body.crease=.996;
 // ---- tank
 const tank=[[345,.70,.92,.19],[400,.70,.975,.25],[450,.70,.995,.26],[500,.70,.98,.25],[540,.72,.925,.22],[565,.74,.83,.17]];
 hardLoft(m,tank.map(([px,yb,yt,hw])=>angRing(bz(px),yb,yt,hw*.88,{tw:.74,bw:.82,hm:.55})),'paint');m.parts.at(-1).crease=.97;
 // ---- seat (black) and tail unit
 loft(m,[[555,.73,.80,.14],[590,.72,.835,.16],[640,.72,.84,.16],[690,.73,.855,.15],[705,.75,.86,.12]].map(([px,yb,yt,hw])=>bikeRing(bz(px),yb,yt,hw,{n:RN,topW:.8,botW:.9})),'trim');m.parts.at(-1).faces.forEach(f=>f.color='#17191c');
 hardLoft(m,[[600,.68,.80,.13],[700,.72,.94,.135],[780,.83,.98,.11],[850,.91,1.0,.065],[858,.94,.99,.045]].map(([px,yb,yt,hw])=>angRing(bz(px),yb,yt,hw,{tw:.72,bw:.6,hm:.66})),'paint');const tailPart=m.parts.at(-1);tailPart.crease=.97;
 // solid core: one faceted mass filling the whole void under tank, seat and tail, traced from the side photo
 // (engine block at the front, swingarm-pivot housing, then the tail subframe)
 loft(m,[[330,.30,.74,.15],[370,.16,.73,.17],[430,.13,.72,.175],[500,.13,.72,.175],[545,.19,.73,.165],[585,.33,.74,.15],[650,.44,.76,.12],[720,.62,.82,.09],[800,.79,.905,.06],[858,.90,.955,.04]]
  .map(([px,yb,yt,hw])=>angRing(bz(px),yb,yt,hw,{tw:.8,bw:.75,hm:.5})),'trim');m.parts.at(-1).faces.forEach(f=>f.color=ENG);
 // tail light + plate bracket
 decal.rear(m,[[.055,.945],[-.055,.945],[-.04,.975],[.04,.975]],'tail',undefined,.003);
 path(m,[[0,.90,bz(830)],[0,.85,bz(870)],[0,.79,bz(905)]],.02,6,'trim',BLACK);
 box(m,0,.67,bz(910),.18,.12,.012,'plate','#e2e3dc');box(m,0,.785,bz(908),.06,.03,.03,'trim',BLACK);
 for(const s of [-1,1]){tubeN(m,[0,.845,bz(875)],[s*.11,.845,bz(875)],.008,6,'trim',BLACK);box(m,s*.12,.833,bz(875),.035,.024,.04,'head','#ff8a3a');}
 // belly pan
 hardLoft(m,[[400,.13,.24,.17],[470,.12,.22,.18],[560,.14,.22,.15]].map(([px,yb,yt,hw])=>bikeRing(bz(px),yb,yt,hw,{n:10,topW:.9,botW:.8})),'paint');
 // ---- windscreen (two bent panels) and nose details
 const ws=(t)=>[mix(.15,.10,t),mix(.95,1.127,t),mix(bz(190),bz(286),t)];
 for(const side of [-1,1]){const pts=[];for(const t of [0,1]){const [hw,y,z]=ws(t);pts.push([0,y+.008,z+.01*t],[side*hw,y-.03,z-.02]);}
  const q=[pts[0],pts[1],pts[3],pts[2]];patch(m,side>0?q:q.slice().reverse(),'glass','#5a6e7c');}
 {const hex=(cx,cy,r)=>Array.from({length:6},(_,i)=>{const a=-Math.PI/2+i*Math.PI/3;return [cx+Math.cos(a)*r,cy+Math.sin(a)*r];}).reverse();
  decal.front(m,hex(0,.785,.04),'head','#f4f8ff',.003);for(const s of [-1,1])decal.front(m,hex(s*.045,.715,.017),'head','#e8f0ff',.003);
  for(const s of [-1,1]){const q=[[s*.06,.80],[s*.16,.83],[s*.18,.77],[s*.08,.74]];decal.front(m,s>0?q.slice().reverse():q,'grille','#08090b',.002);}}// headlight, position lamps, ram-air intakes
 // ---- frame: green trellis, both sides
 const head=[0,by(235),bz(300)],piv=[0,by(470),bz(555)];
 for(const s of [-1,1]){const X=s*.19;
  path(m,[[s*.09,head[1],head[2]-.02],[X,by(300),bz(420)],[X,by(330),bz(555)],[X,piv[1],piv[2]]],.016,8,'trim',GREEN);
  path(m,[[s*.09,head[1]-.08,head[2]-.03],[X,by(390),bz(420)],[X,by(470),bz(470)]],.014,8,'trim',GREEN);
  tubeN(m,[X,by(300),bz(420)],[X,by(390),bz(420)],.013,8,'trim',GREEN);tubeN(m,[X,by(300),bz(420)],[X,by(470),bz(470)],.012,8,'trim',GREEN);
  tubeN(m,[X,by(330),bz(555)],[X,by(390),bz(420)],.012,8,'trim',GREEN);tubeN(m,[X,by(330),bz(555)],[X,by(470),bz(470)],.012,8,'trim',GREEN);
  tubeN(m,[X,by(330),bz(555)],[s*.12,by(262),bz(640)],.013,8,'trim',BLACK);}
 for(const zz of [bz(420),bz(555)])tubeN(m,[-.19,by(330),zz],[.19,by(330),zz],.011,6,'trim',GREEN);
 // ---- engine: crankcase, cylinders, covers, supercharger + ram-air duct
 
 for(const s of [-1,1])revolve(m,s*.18,by(470),bz(470),[[-.012,0],[-.012,.085],[.012,.085],[.012,0]],RN,'metal','#3a3e44');
 revolve(m,-.18,by(340),bz(440),[[-.02,0],[-.02,.06],[.02,.06],[.02,0]],RN,'metal','#1b1d20');
 revolve(m,-.202,by(340),bz(440),[[-.002,0],[-.002,.042],[.002,.042],[.002,0]],RN,'metal','#c6cbd0');// impeller face
 path(m,[[-.12,by(300),bz(250)],[-.17,by(325),bz(360)],[-.19,by(340),bz(420)]],.038,10,'trim',BLACK);// ram-air duct, mostly hidden by the fairing
 // ---- exhaust: chrome headers, collector, right-side silencer
 const GOLD=CHROME;for(const x of [-.12,-.04,.04,.12])path(m,[[x,by(420),bz(370)],[x*.9,by(500),bz(345)],[x*.6,by(545),bz(390)],[x*.3,by(550),bz(470)]],.018,8,'metal',GOLD);
 box(m,0,by(560),bz(535),.16,.05,.10,'metal','#b9bdc2');
 path(m,[[.06,by(550),bz(560)],[.14,by(500),bz(640)]],.035,10,'metal',GOLD);
 tubeN(m,[.16,by(500),bz(640)],[.17,by(400),bz(760)],.085,detail===0?8:14,'metal','#aeb3b8');
 revolve(m,0,0,0,[[0,.07],[0,.05],[-.03,.05],[-.03,.07]],detail===0?8:14,'metal','#2c2f33');{const p=m.parts.at(-1);for(const v of p.v){const X=v[0];v[0]=.17+v[2];v[2]=bz(760)+X-.005;v[1]=by(400)+v[1];}}
 (m.exhausts=[]).push([.17,by(400),bz(765),.06]);
 // ---- front: fork, wheel, brakes, fender, clip-ons, mirrors
 const top=[0,by(232),bz(290)];
 /* v110.71: parts that turn with the bars carry steer: 'upper' (legs, clamp, bars) or 'lower' (sliders, calipers, fender, which also move with the wheel) */
 const tag=(from,kind)=>{for(let i=from;i<m.parts.length;i++)m.parts[i].steer=kind;};let at=m.parts.length;
 for(const s of [-1,1]){tubeN(m,[s*.095,RF,zF],[s*.095,RF+.22,zF+.22*(top[2]-zF)/(top[1]-RF)],.031,8,'metal','#b5babf');
  box(m,s*.105,RF-.06,zF+.05,.04,.11,.07,'metal','#8d9196');}// sliders and calipers
 tag(at,'lower');at=m.parts.length;
 for(const s of [-1,1])tubeN(m,[s*.095,RF+.12,zF+.12*(top[2]-zF)/(top[1]-RF)],[s*.095,top[1],top[2]],.026,8,'trim',DARK);
 box(m,0,top[1]-.02,top[2],.26,.03,.10,'metal','#2a2d31');
 for(const s of [-1,1]){path(m,[[s*.12,top[1]-.03,top[2]-.04],[s*.30,top[1]-.07,top[2]-.10]],.015,6,'trim',BLACK);tubeN(m,[s*.27,top[1]-.065,top[2]-.095],[s*.36,top[1]-.075,top[2]-.11],.021,8,'rubber','#121315');}
 tag(at,'upper');
 bikeWheel(m,zF,RF,.216,.12,{spokes:5,twin:true,discs:[-.075,.075],discR:.165,stripe:'#3cc23a'},detail);
 at=m.parts.length;hardLoft(m,[[100,.57,.615,.07],[160,.60,.65,.085],[230,.57,.62,.085]].map(([px,yb,yt,hw])=>angRing(bz(px),yb,yt,hw,{tw:.8,bw:.8})),'trim');m.parts.at(-1).faces.forEach(f=>f.color=BLACK);tag(at,'lower');
 m.fork={axle:[0,RF,zF],top};
 for(const s of [-1,1])mirror(m,s,[s*.17,.93,bz(215)],[s*.25,.955,bz(222)],detail);
 // ---- rear: single-sided swingarm (right), chain (left), wheel
 path(m,[[.10,piv[1],piv[2]],[.13,by(445),bz(650)],[.13,RR+.01,zR]],.04,8,'trim',DARK);
 box(m,.12,RR-.06,zR,.05,.12,.16,'metal','#2b2e33');
 tubeN(m,[-.12,by(468),bz(520)],[-.12,RR+.10,zR],.007,4,'trim','#4a4d52');tubeN(m,[-.12,by(492),bz(520)],[-.12,RR-.10,zR],.007,4,'trim','#4a4d52');
 revolve(m,-.12,RR,zR,[[-.004,.0],[-.004,.115],[.004,.115],[.004,0]],RN,'metal','#a7abb0');
 bikeWheel(m,zR,RR,.216,.20,{spokes:5,twin:true,rot:.3,discs:[-.085],discR:.125,stripe:'#3cc23a'},detail);
 // footpegs + heel plates
 for(const s of [-1,1]){box(m,s*.19,by(460),bz(585),.06,.06,.12,'metal','#c3c7cc');tubeN(m,[s*.18,by(470),bz(590)],[s*.27,by(470),bz(590)],.012,6,'metal','#9fa4a9');}
 for(const sd of [-1,1]){const S=pts=>pts.map(([px,py])=>[bz(px),by(py)]);
  decal.side(m,sd,S([[150,352],[330,352],[352,372],[300,410],[205,382]]),'trim','#0d0f12',.003);// lower vent wedge
  decal.side(m,sd,S([[228,300],[312,296],[322,304],[236,309]]),'trim','#2fae36',.003);// green accent
  decal.side(m,sd,S([[250,388],[300,386],[296,392],[254,393]]),'trim','#2fae36',.003);
  decal.side(m,sd,S([[120,268],[205,284],[188,300],[128,286]]),'trim','#0d0f12',.003);// nose side cut
  decal.side(m,sd,S([[700,214],[812,190],[850,188],[760,232],[704,236]]),'trim','#0d0f12',.003);}// tail side cut
 mountSurfaces(m,[body,tailPart]);
 for(const p of m.parts)if(p.crease==null&&p.faces[0]?.material!=='rubber')p.crease=.9;// smooth across a panel, hard at its edges
 m.bounds={min:[-.40,0,-1.05],max:[.40,1.13,1.05]};m.seat={y:by(262),z:bz(600)};m.bar={y:top[1]-.07,z:top[2]-.10,x:.33};m.peg={y:by(470),z:bz(590),x:.24};
 return m;};

/* Rider: tucked sport pose by default. Dimensions of an average adult in riding gear. */
C.rider={name:'Rider',l:1,w:.6,h:1.6,ax:[.3,.7],roof:[.2,.35,.6,.75],belt:.6,nose:.6,tail:.8,cabin:'civic'};
FLEET.rider=(paint,ed,detail,c)=>{const m={id:'rider',variantId:'rider',name:'Rider',l:1,w:.6,h:1.6,paint,parts:[]};const pose=c&&c.pose||RIDER_POSES.sport;
 const SUIT='#1a1c20',SUIT2='#2b2f36',BOOT='#0e0f11',GLOVE='#141517',n=detail===0?8:12,L=pose;
 const hip=L.hip,sh=L.shoulder,hd=L.head;
 // torso (hips to shoulders), shaped as a loft between three rings
 const mid=[0,(hip[1]+sh[1])/2+.03,(hip[2]+sh[2])/2];
 loft(m,[bikeRing(hip[2]-.06,hip[1]-.10,hip[1]+.12,.18,{n,topW:.9,botW:.85}),bikeRing(mid[2],mid[1]-.12,mid[1]+.12,.19,{n,topW:.85,botW:.9}),bikeRing(sh[2]+.05,sh[1]-.12,sh[1]+.10,.21,{n,topW:.7,botW:.9})],'trim');
 m.parts.at(-1).faces.forEach(f=>f.color=SUIT);
 // hump + stripe
 blob(m,[0,sh[1]+.06,sh[2]-.10],.11,.07,.16,n,'trim',SUIT2);
 // neck + helmet
 tubeN(m,[0,sh[1]+.06,sh[2]+.02],[0,hd[1]-.08,hd[2]-.02],.05,8,'trim',SUIT);
 blob(m,[0,hd[1],hd[2]],.135,.14,.15,n+4,'paint',paint);
 const v=[hd[0],hd[1]-.005,hd[2]+.11];// visor
 loft(m,[bikeRing(v[2]+.035,v[1]-.04,v[1]+.045,.10,{n:8,topW:.7,botW:.8}),bikeRing(v[2]-.02,v[1]-.055,v[1]+.06,.125,{n:8,topW:.7,botW:.8})],'glass');m.parts.at(-1).faces.forEach(f=>f.color='#101820');
 // arms to the bars, legs to the pegs
 for(const s of [-1,1]){const S=[s*.20,sh[1]-.02,sh[2]],E=[s*(L.elbow[0]),L.elbow[1],L.elbow[2]],Hd=[s*L.hand[0],L.hand[1],L.hand[2]];
  tubeN(m,S,E,.058,n,'trim',SUIT);tubeN(m,E,Hd,.048,n,'trim',SUIT);blob(m,E,.06,.06,.06,8,'trim',SUIT);blob(m,Hd,.05,.045,.065,8,'trim',GLOVE);
  const Hp=[s*.13,hip[1],hip[2]],K=[s*L.knee[0],L.knee[1],L.knee[2]],A=[s*L.ankle[0],L.ankle[1],L.ankle[2]];
  tubeN(m,Hp,K,.085,n,'trim',SUIT);tubeN(m,K,A,.06,n,'trim',SUIT);blob(m,K,.075,.075,.075,8,'trim',SUIT2);
  box(m,A[0],A[1]-.06,A[2]+.04,.09,.16,.22,'trim',BOOT);}
 m.bounds={min:[-.45,0,-.6],max:[.45,1.7,.7]};return m;};
// Poses in bike coordinates (metres). sport: tucked on a supersport like the H2.
const RIDER_POSES={
 sport:{hip:[0,.93,bz(615)],shoulder:[0,1.27,bz(470)],head:[0,1.37,bz(400)],elbow:[.27,1.06,bz(395)],hand:[.31,by(232)-.07,bz(290)-.10],knee:[.26,.78,bz(475)],ankle:[.22,.43,bz(590)]}};
