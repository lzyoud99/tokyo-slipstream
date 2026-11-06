/* ------------------------------ Everyday traffic -----------------------------
 * Generic, unbranded road cars at real-world dimensions, built with the same
 * lofted generator as the player fleet so shapes are smooth and closed.
 * Sedan 4.85 m, hatchback 4.28 m, SUV 4.65 m, minivan 5.15 m, pickup 5.89 m,
 * kei car 3.40 m, city bus 12.0 m. Box trucks keep the cargo builder.        */
{
 const TRIM='#1c2126',LAMP='#f2f8ff';
 const plain={spokes:5,twin:false,spokeW:[.03,.024],spokeD:.02,dish:.02,hub:.07,barrel:'#1a1d20',spoke:'#9aa1a6',face:'#7f878d',caliper:'#3a3f44',cap:'#5b6268',lip:'#a7aeb3',caliperA:-Math.PI/2-.3};
 const reg=(id,name,L,w,h,fOH,wb)=>{C[id]={name,l:L,w,h,ax:[fOH/L,(fOH+wb)/L],roof:[.2,.35,.6,.75],belt:.6,nose:.6,tail:.8,cabin:'civic'};};
 // Front/rear lamp + grille set shared by the loft-built cars; y values are fractions of the fascia height band.
 const lamps=(c,o)=>{const {m,half}=c;
  pairF(m,[[o.hx0,o.hy],[o.hx1,o.hy-.02],[o.hx1-.02,o.hy+o.hh],[o.hx0+.02,o.hy+o.hh]],'trim',TRIM,.0016);
  pairF(m,[[o.hx0+.02,o.hy+.01],[o.hx1-.02,o.hy-.01],[o.hx1-.035,o.hy+o.hh-.012],[o.hx0+.03,o.hy+o.hh-.01]],'head',LAMP,.0028);
  decal.front(m,[[-o.gx,o.gy],[o.gx,o.gy],[o.gx*.94,o.gy+o.gh],[-o.gx*.94,o.gy+o.gh]],'grille','#0b0e11',.0018);
  decal.front(m,[[-.16,o.py],[.16,o.py],[.16,o.py+.11],[-.16,o.py+.11]],'plate','#e2e3dc',.0024);
  pairR(m,[[o.tx0,o.ty],[o.tx1,o.ty],[o.tx1-.02,o.ty+o.th],[o.tx0,o.ty+o.th]],'tail',undefined,.0028);
  decal.rear(m,[[-.18,o.ry],[.18,o.ry],[.18,o.ry+.12],[-.18,o.ry+.12]],'plate','#e2e3dc',.0018);
  if(o.bumperR)decal.rear(m,[[-o.bumperR,.24],[o.bumperR,.24],[o.bumperR*.97,o.bumperRh],[-o.bumperR*.97,o.bumperRh]],'trim',TRIM,.0014);};
 const everyday=(id,D,PM,o)=>{reg(id,o.name,D.L,o.w,D.H,PM.fOH,D.wb);const S=fleetSpecM(PM,D),G=glassM(S,D);
  FLEET[id]=(paint,ed,detail)=>buildGenerated({id,name:o.name,cabin:'civic',w:o.w,h:D.H,spec:S,paint,...G,
   wheels:[{R:D.wheels[0].R,width:o.tw,rim:o.rim,x:o.tx,disc:.15},{R:D.wheels[1].R,width:o.tw,rim:o.rim,x:o.tx,disc:.15}],wheelStyle:{...plain,...o.wheel},
   details:c=>{stdBody(c,{cuts:o.cuts(c),handle:o.handle&&o.handle(c),mirror:o.mirror(c),sill:null});lamps(c,o.lamps);o.extra&&o.extra(c);}},paint,null,detail);};

 everyday('ev_sedan',
  {L:4.85,H:1.45,wb:2.83,Wf:.905,Wr:.91,waist:.015,roof:.60,aBase:.70,cBase:.62,beltIn:.17,crestIn:.08,hood:.62,floor:.15,sill:.19,noseBottom:.17,tailBottom:.30,yw:.60,fr:.55,rr:.35,tipF:.64,tipR:.82,wheels:[{R:.335},{R:.335}],archGap:.05},
  {fOH:.95,top:[[0,.60],[.05,.71],[.4,.80],[.9,.88],[1.30,.92],[1.6,1.12],[1.95,1.36],[2.3,1.45],[2.9,1.45],[3.3,1.38],[3.65,1.17],[3.88,1.03],[4.3,1.01],[4.72,.98],[4.85,.80]],
   belt:[[1.32,.93],[2.4,.97],[3.5,1.00],[3.9,1.02]],shoulder:[[0,.62],[.4,.80],[1.2,.88],[2.4,.92],[3.6,.96],[4.4,.98],[4.85,.80]],ws:1.32,roofF:2.15,roofR:3.05,rw:3.88,
   dlo:[[1.40,.95],[1.76,1.18],[2.06,1.36],[3.0,1.37],[3.40,1.22],[3.74,1.03],[3.0,1.0],[2.2,.97]],glass:[[[1.47,.97],[1.80,1.18],[2.09,1.33],[2.62,1.34],[2.62,.99]],[[2.70,1.34],[3.0,1.33],[3.36,1.21],[3.64,1.04],[2.70,1.0]]]},
  {name:'Sedan',w:1.84,tw:.225,rim:.216,tx:.79,wheel:{},cuts:c=>[c.zF-.45,c.zR+.72,.05],handle:c=>[.45,.90],mirror:c=>[c.zF-.42,.96,.11,.17,.09],
   lamps:{hx0:.45,hx1:.86,hy:.66,hh:.08,gx:.40,gy:.42,gh:.16,py:.25,tx0:.40,tx1:.88,ty:.84,th:.09,ry:.55,bumperR:.88,bumperRh:.40}});

 everyday('ev_hatch',
  {L:4.28,H:1.47,wb:2.64,Wf:.895,Wr:.90,waist:.015,roof:.60,aBase:.70,cBase:.64,beltIn:.17,crestIn:.08,hood:.62,floor:.14,sill:.19,noseBottom:.17,tailBottom:.34,yw:.60,fr:.52,rr:.18,tipF:.64,tipR:.90,wheels:[{R:.32},{R:.32}],archGap:.05},
  {fOH:.88,top:[[0,.60],[.05,.70],[.35,.79],[.8,.88],[.98,.91],[1.3,1.12],[1.65,1.37],[2.0,1.47],[2.9,1.46],[3.4,1.43],[3.72,1.33],[3.98,1.08],[4.16,1.02],[4.26,.95],[4.28,.80]],
   belt:[[1.0,.93],[2.2,.98],[3.4,1.03],[3.95,1.05]],shoulder:[[0,.62],[.35,.79],[1.0,.88],[2.2,.92],[3.4,.97],[4.1,1.0],[4.28,.80]],ws:1.0,roofF:1.95,roofR:3.45,rw:3.98,
   dlo:[[1.06,.95],[1.42,1.18],[1.78,1.38],[3.3,1.38],[3.62,1.30],[3.80,1.08],[3.2,1.04],[2.2,.98]],glass:[[[1.13,.97],[1.46,1.18],[1.80,1.35],[2.35,1.36],[2.35,.99]],[[2.43,1.36],[3.28,1.35],[3.58,1.28],[3.72,1.08],[2.43,1.0]]]},
  {name:'Hatchback',w:1.80,tw:.215,rim:.203,tx:.78,wheel:{},cuts:c=>[c.zF-.42,c.zR+.70,.10],handle:c=>[.40,.92],mirror:c=>[c.zF-.40,.97,.11,.16,.09],
   lamps:{hx0:.42,hx1:.85,hy:.67,hh:.08,gx:.38,gy:.40,gh:.18,py:.24,tx0:.52,tx1:.88,ty:.92,th:.12,ry:.58,bumperR:.86,bumperRh:.44}});

 everyday('ev_suv',
  {L:4.65,H:1.70,wb:2.69,Wf:.925,Wr:.93,waist:.012,roof:.66,aBase:.74,cBase:.66,beltIn:.15,crestIn:.07,hood:.66,floor:.25,sill:.31,noseBottom:.28,tailBottom:.42,yw:.72,fr:.55,rr:.22,tipF:.70,tipR:.90,wheels:[{R:.37},{R:.37}],archGap:.06},
  {fOH:.95,top:[[0,.80],[.05,.92],[.4,1.02],[.9,1.08],[1.18,1.10],[1.5,1.36],[1.85,1.61],[2.2,1.70],[3.6,1.68],[4.15,1.63],[4.42,1.48],[4.52,1.14],[4.62,1.06],[4.65,.90]],
   belt:[[1.20,1.12],[2.4,1.16],[3.6,1.19],[4.42,1.20]],shoulder:[[0,.82],[.4,1.02],[1.2,1.08],[2.4,1.12],[3.6,1.15],[4.4,1.16],[4.65,.90]],ws:1.20,roofF:2.10,roofR:4.10,rw:4.50,
   dlo:[[1.28,1.14],[1.62,1.40],[1.95,1.60],[3.95,1.60],[4.25,1.45],[4.30,1.22],[3.4,1.20],[2.2,1.17]],glass:[[[1.35,1.16],[1.66,1.40],[1.98,1.57],[2.55,1.58],[2.55,1.19]],[[2.63,1.58],[3.50,1.58],[3.50,1.21],[2.63,1.19]],[[3.58,1.58],[3.95,1.57],[4.20,1.44],[4.22,1.23],[3.58,1.21]]]},
  {name:'SUV',w:1.86,tw:.235,rim:.229,tx:.80,wheel:{},cuts:c=>[c.zF-.48,c.zR+.78,0],handle:c=>[.30,1.10],mirror:c=>[c.zF-.45,1.15,.12,.19,.11],
   lamps:{hx0:.46,hx1:.88,hy:.86,hh:.09,gx:.46,gy:.52,gh:.24,py:.36,tx0:.48,tx1:.90,ty:1.10,th:.12,ry:.68,bumperR:.90,bumperRh:.52},
   extra:c=>{const {m,sec}=c;for(const s of [-1,1])beam(m,[s*.50,topY(sec,.55,s*.5)+.02,.55],[s*.50,topY(sec,-1.15,s*.5)+.02,-1.15],.02,'trim','#2a2f34');
    decal.side(m,-1,[[c.zF+.5,.36],[c.zR-.5,.36],[c.zR-.5,.46],[c.zF+.5,.46]],'trim',TRIM,.0012);decal.side(m,1,[[c.zF+.5,.36],[c.zR-.5,.36],[c.zR-.5,.46],[c.zF+.5,.46]],'trim',TRIM,.0012);}});

 everyday('ev_minivan',
  {L:5.15,H:1.78,wb:3.09,Wf:.975,Wr:.985,waist:.01,roof:.74,aBase:.80,cBase:.76,beltIn:.13,crestIn:.06,hood:.68,floor:.18,sill:.24,noseBottom:.22,tailBottom:.36,yw:.66,fr:.55,rr:.16,tipF:.70,tipR:.93,wheels:[{R:.36},{R:.36}],archGap:.06},
  {fOH:1.0,top:[[0,.74],[.05,.86],[.4,.97],[.85,1.04],[.95,1.06],[1.3,1.40],[1.72,1.72],[2.1,1.78],[4.6,1.77],[4.92,1.71],[5.05,1.38],[5.10,1.08],[5.15,.86]],
   belt:[[.98,1.08],[2.4,1.10],[3.8,1.12],[4.95,1.14]],shoulder:[[0,.76],[.4,.97],[1.0,1.04],[2.4,1.07],[3.8,1.09],[4.9,1.10],[5.15,.86]],ws:.98,roofF:1.95,roofR:4.78,rw:5.05,
   dlo:[[1.05,1.10],[1.45,1.46],[1.85,1.66],[4.75,1.66],[4.94,1.48],[4.96,1.16],[3.8,1.14],[2.2,1.12]],glass:[[[1.12,1.12],[1.48,1.45],[1.88,1.63],[2.45,1.63],[2.45,1.14]],[[2.53,1.63],[3.75,1.63],[3.75,1.15],[2.53,1.14]],[[3.83,1.63],[4.72,1.63],[4.88,1.46],[4.89,1.17],[3.83,1.15]]]},
  {name:'Minivan',w:1.99,tw:.235,rim:.229,tx:.86,wheel:{},cuts:c=>[c.zF-.45,.18,-.95],handle:c=>[.15,1.08],mirror:c=>[c.zF-.40,1.12,.12,.19,.11],
   lamps:{hx0:.48,hx1:.92,hy:.84,hh:.10,gx:.48,gy:.48,gh:.22,py:.32,tx0:.70,tx1:.95,ty:1.05,th:.42,ry:.70,bumperR:.95,bumperRh:.48},
   extra:c=>{const {m}=c;for(const s of [-1,1])decal.side(m,s,[[-.05,1.62],[-1.0,1.62],[-1.0,1.65],[-.05,1.65]],'trim','#3a4046',.0016);}});

 everyday('ev_kei',
  {L:3.40,H:1.70,wb:2.46,Wf:.735,Wr:.735,waist:.0,roof:.62,aBase:.66,cBase:.64,beltIn:.11,crestIn:.05,hood:.70,floor:.15,sill:.20,noseBottom:.20,tailBottom:.30,yw:.55,fr:.30,rr:.10,tipF:.78,tipR:.95,wheels:[{R:.29},{R:.29}],archGap:.05},
  {fOH:.52,top:[[0,.70],[.04,.82],[.25,.90],[.45,.95],[.75,1.40],[1.05,1.66],[1.30,1.70],[3.20,1.69],[3.36,1.60],[3.39,1.05],[3.40,.80]],
   belt:[[.48,.98],[1.6,1.0],[2.6,1.02],[3.3,1.04]],shoulder:[[0,.72],[.3,.92],[1.0,.98],[2.0,1.0],[3.0,1.02],[3.4,.80]],ws:.48,roofF:1.20,roofR:3.24,rw:3.38,
   dlo:[[.56,1.0],[.85,1.38],[1.12,1.60],[3.18,1.60],[3.28,1.40],[3.28,1.06],[2.4,1.04],[1.4,1.02]],glass:[[[.63,1.02],[.88,1.38],[1.15,1.57],[1.75,1.57],[1.75,1.03]],[[1.83,1.57],[3.14,1.57],[3.22,1.40],[3.22,1.07],[1.83,1.04]]]},
  {name:'Kei car',w:1.475,tw:.165,rim:.165,tx:.64,wheel:{spokes:4},cuts:c=>[c.zF-.25,c.zR+.62,-.05],handle:c=>[-.05,1.02],mirror:c=>[c.zF-.24,1.06,.10,.14,.09],
   lamps:{hx0:.36,hx1:.68,hy:.70,hh:.12,gx:.30,gy:.46,gh:.14,py:.26,tx0:.50,tx1:.64,ty:.86,th:.30,ry:.52,bumperR:.68,bumperRh:.38}});

 // Pickup: lower body + cab + open bed, lofted as rounded boxes (5.89 x 2.03 x 1.96 m, wb 3.68).
 reg('ev_pickup','Pickup',5.89,2.03,1.96,1.0,3.68);
 FLEET.ev_pickup=(paint,ed,detail)=>{const L=5.89,w=2.03,H=1.96,hw=w/2,half=L/2,zF=half-1.0,zR=zF-3.68,m={id:'ev_pickup',variantId:'ev_pickup',name:'Pickup',l:L,w,h:H,paint,parts:[]};
  const N=detail===0?10:22,low=[];
  for(let j=0;j<=N;j++){const u=j/N,z=half-u*L,nose=Math.max(0,1-(half-z)/.35),k=1-.10*nose*nose,top=z>zF-.9?mix(1.30,1.22,Math.min(1,(z-(zF-.9))/(half-(zF-.9)))**2):1.33,bot=z>half-.3||z<-half+.2?.48:.42;
   const ww=hw*k;low.push([[-ww*.96,bot,z],[-ww,bot+.12,z],[-ww,top-.10,z],[-ww*.95,top,z],[ww*.95,top,z],[ww,top-.10,z],[ww,bot+.12,z],[ww*.96,bot,z]]);}
  loft(m,low);m.parts.at(-1).component='shell';
  const cab=[],c0=zF-.72,c1=zF-2.62;
  for(let j=0;j<=8;j++){const u=j/8,z=mix(c0,c1,u),fr=Math.min(1,u/.35),top=mix(1.36,H,Math.sqrt(fr)),ww=hw*mix(.93,.88,fr),rw=hw*mix(.86,.74,fr);
   cab.push([[-ww,1.30,z],[-ww*.99,1.42,z],[-rw,top-.04,z],[-rw*.94,top,z],[rw*.94,top,z],[rw,top-.04,z],[ww*.99,1.42,z],[ww,1.30,z]]);}
  loft(m,cab);m.parts.at(-1).component='shell';
  const quad=(pts,mat,col)=>{patch(m,pts,mat);const f=m.parts.at(-1).faces[0];if(col)f.color=col;return f;};
  // glass: windscreen, side windows, rear window
  const zw0=c0-.06,zw1=c0-(c1-c0)*-.30;
  {const zAt=y=>{const t=(y-1.36)/(H-1.36);return c0+(c1-c0)*.35*t*t;},rows=[1.50,1.62,1.74,1.84,1.90];
  for(let i=0;i<rows.length-1;i++){const y0=rows[i],y1=rows[i+1],x0=hw*mix(.80,.70,(y0-1.36)/.6),x1=hw*mix(.80,.70,(y1-1.36)/.6),z0=zAt(y0)+.012,z1=zAt(y1)+.012;
   for(const rev of [0,1]){const g=[[-x0,y0,z0],[x0,y0,z0],[x1,y1,z1],[-x1,y1,z1]];quad(rev?g.reverse():g,'glass','#1a2630');}}}
  for(const s of [-1,1]){const x=s*hw*.905;const pts=[[x,1.46,c0-.25],[x*.92,1.88,c0-.66],[x*.92,1.88,c1+.12],[x,1.46,c1+.06]];quad(s>0?pts:pts.slice().reverse(),'glass','#1a2630');
   const b=[[x*1.004,1.46,zF-1.66],[x*1.004,1.88,zF-1.66],[x*1.004,1.88,zF-1.70],[x*1.004,1.46,zF-1.70]];quad(s>0?b:b.slice().reverse(),'trim','#14181c');}
  quad([[-hw*.66,1.48,c1-.003],[hw*.66,1.48,c1-.003],[hw*.60,1.86,c1-.003],[-hw*.60,1.86,c1-.003]],'glass','#1a2630');
  // open bed: liner floor and inner walls in dark, rails on top
  const bz0=c1-.06,bz1=-half+.08,bi=hw*.90;
  quad([[-bi,1.335,bz1],[bi,1.335,bz1],[bi,1.335,bz0],[-bi,1.335,bz0]],'trim','#15181b');
  // fascia: grille, headlamps, bumper; rear: tail lamps, tailgate seam, plate
  quad([[-hw*.55,.72,half+.004],[hw*.55,.72,half+.004],[hw*.55,1.12,half+.004],[-hw*.55,1.12,half+.004]].reverse(),'grille','#0c0f12');
  for(const s of [-1,1]){box(m,s*hw*.72,.98,half-.02,hw*.30,.15,.06,'head','#f2f8ff');
   const t=[[s*hw*.97,.88,-half-.004],[s*hw*.97,1.24,-half-.004],[s*hw*.80,1.24,-half-.004],[s*hw*.80,.88,-half-.004]];quad(s>0?t.slice().reverse():t,'tail');}
  box(m,0,.42,half-.06,w*.98,.22,.16,'trim','#2a2f34');box(m,0,.42,-half+.06,w*.98,.20,.14,'trim','#2a2f34');
  quad([[-.18,.66,-half-.005],[.18,.66,-half-.005],[.18,.78,-half-.005],[-.18,.78,-half-.005]].reverse(),'plate','#e2e3dc');
  quad([[-.16,.50,half+.09],[.16,.50,half+.09],[.16,.61,half+.09],[-.16,.61,half+.09]],'plate','#e2e3dc');
  for(const s of [-1,1]){for(const z of [zF,zR]){const pts=[];for(let k=0;k<=10;k++){const a=Math.PI*k/10;pts.push([s*hw*1.004,.42+Math.sin(a)*.54,z+Math.cos(a)*.56]);}pts.push([s*hw*1.004,.42,z-.56]);pts.push([s*hw*1.004,.42,z+.56]);quad(s>0?pts:pts.slice().reverse(),'trim','#0b0d0f');
    wheelSet(m,{...plain,R:.42,width:.275,rim:.254,disc:.18,x:s*(hw-.12),side:s,z},detail);}
   doorMirror(m,s,[s*hw*.96,1.50,c0-.30],{reach:.14,w:.22,h:.15,lift:.04,stalk:TRIM,detail});}
  m.bounds={min:[-hw-.2,0,-half-.1],max:[hw+.2,H+.1,half+.12]};m.exhausts=[[.55,.36,-half+.1,.045]];return m;};
 // City bus: rounded-box loft, window band, doors, wheels at real track.
 reg('ev_bus','City bus',12.0,2.55,3.15,2.7,6.0);
 FLEET.ev_bus=(paint,ed,detail)=>{const L=12.0,w=2.55,h=3.15,hw=w/2,half=L/2,m={id:'ev_bus',variantId:'ev_bus',name:'City bus',l:L,w,h,paint,parts:[]};
  const rings=[],N=detail===0?8:14;
  for(let j=0;j<=N;j++){const u=j/N,z=(u-.5)*L,endF=Math.min(1,(half-z)/.25),endR=Math.min(1,(z+half)/.25),k=Math.min(endF,endR),ww=hw*(.93+.07*Math.sqrt(Math.max(0,k))),top=h-.08*(1-Math.sqrt(Math.max(0,k)));
   rings.push([[-ww*.97,.32,z],[-ww,.50,z],[-ww,top-.32,z],[-ww*.93,top-.06,z],[-ww*.78,top,z],[ww*.78,top,z],[ww*.93,top-.06,z],[ww,top-.32,z],[ww,.50,z],[ww*.97,.32,z]]);}
  loft(m,rings);const shell=m.parts[m.parts.length-1];shell.component='shell';
  const sideBand=(s,z0,z1,y0,y1,mat,col)=>{patch(m,[[s*hw*1.003,y0,z0],[s*hw*1.003,y0,z1],[s*hw*1.003,y1,z1],[s*hw*1.003,y1,z0]].map(p=>s<0?p:p),mat);const f=m.parts[m.parts.length-1].faces[0];if(col)f.color=col;if(s>0)f.i.reverse();};
  for(const s of [-1,1]){sideBand(s,-half+.5,half-.4,1.35,2.65,'glass','#1d2a33');for(let j=0;j<9;j++){const z=-half+.5+j*1.25;sideBand(s,z-.03,z+.03,1.35,2.65,'trim',TRIM);}
   sideBand(s,-half+.3,half-.3,.40,.55,'trim','#2a3036');}
  // door (kerb side) and destination sign
  for(const z of [half-1.6,-.6])sideBand(-1,z-.6,z+.6,.40,2.70,'glass','#202d36');
  patch(m,[[-hw*.9,1.0,half+.002],[hw*.9,1.0,half+.002],[hw*.86,2.70,half+.002],[-hw*.86,2.70,half+.002]],'glass');m.parts.at(-1).faces[0].color='#1a2630';
  patch(m,[[-hw*.75,2.76,half+.004],[hw*.75,2.76,half+.004],[hw*.75,2.98,half+.004],[-hw*.75,2.98,half+.004]],'tail');m.parts.at(-1).faces[0].color='#ff9a2a';
  for(const s of [-1,1]){patch(m,[[s*hw*.88,.62,half+.004],[s*hw*.62,.62,half+.004],[s*hw*.62,.78,half+.004],[s*hw*.88,.78,half+.004]],'head');m.parts.at(-1).faces[0].color=LAMP;if(s<0)m.parts.at(-1).faces[0].i.reverse();
   patch(m,[[s*hw*.90,.70,-half-.004],[s*hw*.90,1.10,-half-.004],[s*hw*.72,1.10,-half-.004],[s*hw*.72,.70,-half-.004]],'tail');if(s<0)m.parts.at(-1).faces[0].i.reverse();}
  patch(m,[[-hw*.8,1.5,-half-.003],[-hw*.8,2.6,-half-.003],[hw*.8,2.6,-half-.003],[hw*.8,1.5,-half-.003]],'glass');m.parts.at(-1).faces[0].color='#1a2630';
  box(m,0,.12,0,w*.86,.22,L*.94,'trim','#15181b');
  for(const s of [-1,1])for(const z of [half-2.7,half-8.7]){const pts=[];for(let k=0;k<=10;k++){const a=Math.PI*k/10;pts.push([s*hw*1.004,.5+Math.sin(a)*.62,z+Math.cos(a)*.66]);}pts.push([s*hw*1.004,.32,z-.66]);pts.push([s*hw*1.004,.32,z+.66]);patch(m,s>0?pts:pts.slice().reverse(),'trim');m.parts.at(-1).faces[0].color='#0b0d0f';}
  for(const s of [-1,1])for(const z of [half-2.7,half-8.7])wheelSet(m,{...plain,R:.50,width:.30,rim:.28,disc:.2,x:s*(hw-.15),side:s,z},detail);
  m.bounds={min:[-hw-.1,0,-half-.1],max:[hw+.1,h+.1,half+.1]};m.exhausts=[];return m;};
}

/* ------------------------------ Blocky traffic -------------------------------
 * Low-poly (~150-300 triangle) traffic in the original blocky style, at real
 * dimensions. Drawn on the 2D canvas (no WebGL round trip), so dense traffic
 * stays cheap. m.blocky skips the LOD system.                               */
{
 const DARK='#14181c',GLASS='#1c2833',LAMP='#f2f8ff';
 const T={
  sedan:{name:'Sedan',L:4.85,W:1.84,H:1.45,body:.95,cab:[1.35,3.85],sl:[.70,.55],R:.33,ax:[.95,2.83]},
  hatch:{name:'Hatchback',L:4.28,W:1.80,H:1.47,body:.95,cab:[1.0,4.08],sl:[.62,.28],R:.32,ax:[.88,2.64]},
  suv:{name:'SUV',L:4.65,W:1.86,H:1.70,body:1.12,cab:[1.2,4.5],sl:[.48,.25],R:.37,ax:[.95,2.69]},
  van:{name:'Minivan',L:5.15,W:1.99,H:1.78,body:1.08,cab:[1.0,5.02],sl:[.70,.14],R:.36,ax:[1.0,3.09]},
  kei:{name:'Kei car',L:3.40,W:1.475,H:1.70,body:1.0,cab:[.5,3.36],sl:[.42,.05],R:.29,ax:[.52,2.46]},
  pickup:{name:'Pickup',L:5.89,W:2.03,H:1.96,body:1.30,cab:[1.75,3.62],sl:[.45,.04],R:.42,ax:[1.0,3.68],bed:true},
  sport:{name:'Sports car',L:4.40,W:1.90,H:1.25,body:.82,cab:[1.55,3.80],sl:[.75,.95],R:.34,ax:[1.0,2.55]},
  bus:{name:'City bus',L:12.0,W:2.55,H:3.15,R:.50,ax:[2.7,6.0],bus:true},
  truck:{name:'Box truck',L:8.75,W:2.25,H:3.3,R:.48,ax:[1.3,5.2],truck:true}};
 const ring=(hw,y0,y1,z)=>[[-hw*.97,y0,z],[-hw,y0+.10,z],[-hw,y1-.07,z],[-hw*.93,y1,z],[hw*.93,y1,z],[hw,y1-.07,z],[hw,y0+.10,z],[hw*.97,y0,z]];
 const quad=(m,pts,mat,col)=>{patch(m,pts,mat,col);};
 const wheel=(m,x,z,R,w)=>{const n=8,v=[],s=Math.sign(x);for(const X of [x-w/2,x+w/2])for(let k=0;k<n;k++){const a=k/n*Math.PI*2;v.push([X,R+Math.sin(a)*R,z+Math.cos(a)*R]);}
  const f=[Array.from({length:n},(_,k)=>k).reverse(),Array.from({length:n},(_,k)=>n+k)];for(let k=0;k<n;k++)f.push([k,(k+1)%n,n+(k+1)%n,n+k]);solid(m,v,f,'trim',DARK);
  const hub=[];for(let k=0;k<n;k++){const a=k/n*Math.PI*2;hub.push([x+s*(w/2+.004),R+Math.sin(a)*R*.55,z+Math.cos(a)*R*.55]);}patch(m,s>0?hub:hub.reverse(),'trim','#8b9298');};
 function blocky(type,paint){const t=T[type],L=t.L,hw=t.W/2,half=L/2,m={id:'blk_'+type,variantId:'blk_'+type,name:t.name,l:L,w:t.W,h:t.H,paint,parts:[],blocky:true};
  const zf=d=>half-d;
  if(t.bus){loft(m,[ring(hw*.97,.32,t.H-.06,half),ring(hw,.30,t.H,half-.2),ring(hw,.30,t.H,-half+.2),ring(hw*.97,.32,t.H-.06,-half)]);
   for(const s of [-1,1]){const x=s*hw*1.004,g=[[x,1.35,half-.5],[x,1.35,-half+.4],[x,2.65,-half+.4],[x,2.65,half-.5]];quad(m,s>0?g:g.reverse(),'glass',GLASS);}
   quad(m,[[-hw*.9,1.0,half+.003],[hw*.9,1.0,half+.003],[hw*.86,2.7,half+.003],[-hw*.86,2.7,half+.003]],'glass',GLASS);
   quad(m,[[-hw*.75,2.76,half+.004],[hw*.75,2.76,half+.004],[hw*.75,2.98,half+.004],[-hw*.75,2.98,half+.004]],'tail','#ff9a2a');}
  else if(t.truck){loft(m,[ring(hw*.95,.45,2.35,half),ring(hw,.42,2.6,half-.25),ring(hw,.42,2.6,half-2.1),ring(hw,.42,2.6,half-2.15)]);
   quad(m,[[-hw*.86,1.55,half+.003],[hw*.86,1.55,half+.003],[hw*.84,2.25,half-.02],[-hw*.84,2.25,half-.02]],'glass',GLASS);
   for(const s of [-1,1]){const x=s*hw*1.004,g=[[x,1.6,half-.4],[x,1.6,half-1.2],[x,2.35,half-1.2],[x,2.35,half-.6]];quad(m,s>0?g:g.reverse(),'glass',GLASS);}
   box(m,0,.55,half-2.25-(L-2.35)/2,t.W*1.02,t.H-.55,L-2.35,'paint','#e4e2dc');box(m,0,.3,0,t.W*.8,.25,L*.95,'trim',DARK);}
  else{const top=[[0,t.body-.14],[.25,t.body-.02],[L-.15,t.body],[L,t.body-.08]];
   loft(m,[ring(hw*.94,.22,t.body-.14,half),ring(hw,.20,t.body-.02,half-.3),ring(hw,.20,t.body,-half+.18),ring(hw*.95,.24,t.body-.08,-half)]);
   const [c0,c1]=t.cab,[s0,s1]=t.sl,bw=hw*.92,rw=hw*.78,yb=t.body-.005;
   const cr=(z,y,w)=>[[-w,yb,z],[-w*.97,y,z],[w*.97,y,z],[w,yb,z]];
   loft(m,[cr(zf(c0),yb+.03,bw),cr(zf(c0+s0),t.H,rw),cr(zf(c1-s1),t.H,rw),cr(zf(c1),yb+.03,bw)],'glass');
   m.parts.at(-1).faces.forEach(f=>f.color=GLASS);
   quad(m,[[-rw*.96,t.H+.004,zf(c0+s0)],[rw*.96,t.H+.004,zf(c0+s0)],[rw*.96,t.H+.004,zf(c1-s1)],[-rw*.96,t.H+.004,zf(c1-s1)]],'paint');
   if(t.bed)quad(m,[[-hw*.88,t.body+.006,zf(c1+.08)],[hw*.88,t.body+.006,zf(c1+.08)],[hw*.88,t.body+.006,-half+.12],[-hw*.88,t.body+.006,-half+.12]],'trim',DARK);
   const fy=t.body-.14,ry=t.body-.08;
   for(const s of [-1,1]){const h=[[s*hw*.88,fy-.17,half+.003],[s*hw*.52,fy-.17,half+.003],[s*hw*.52,fy-.04,half+.003],[s*hw*.88,fy-.04,half+.003]];quad(m,s>0?h:h.reverse(),'head',LAMP);
    const r=[[s*hw*.90,ry-.20,-half-.003],[s*hw*.90,ry-.05,-half-.003],[s*hw*.55,ry-.05,-half-.003],[s*hw*.55,ry-.20,-half-.003]];quad(m,s>0?r:r.reverse(),'tail');}
   quad(m,[[-hw*.45,.30,half+.003],[hw*.45,.30,half+.003],[hw*.45,fy-.22,half+.003],[-hw*.45,fy-.22,half+.003]].reverse(),'grille',DARK);}
  if(t.bus||t.truck)for(const s of [-1,1]){const h=[[s*hw*.88,.62,half+.004],[s*hw*.62,.62,half+.004],[s*hw*.62,.80,half+.004],[s*hw*.88,.80,half+.004]];quad(m,s>0?h:h.reverse(),'head',LAMP);
   const r=[[s*hw*.92,.70,-half-.004],[s*hw*.92,1.15,-half-.004],[s*hw*.74,1.15,-half-.004],[s*hw*.74,.70,-half-.004]];quad(m,s>0?r:r.reverse(),'tail');}
  for(const s of [-1,1])for(const d of t.ax)wheel(m,s*(hw-.10),zf(d),t.R,t.bus||t.truck?.30:.22);
  m.bounds={min:[-hw-.1,0,-half-.05],max:[hw+.1,t.H+.05,half+.05]};m.exhausts=[[hw*.5,.3,-half,.04]];return m;}
 for(const k of Object.keys(T)){const t=T[k];C['blk_'+k]={name:t.name,l:t.L,w:t.W,h:t.H,ax:[t.ax[0]/t.L,(t.ax[0]+t.ax[1])/t.L],roof:[.2,.35,.6,.75],belt:.6,nose:.6,tail:.8,cabin:'civic'};FLEET['blk_'+k]=(paint)=>blocky(k,paint);}
}
