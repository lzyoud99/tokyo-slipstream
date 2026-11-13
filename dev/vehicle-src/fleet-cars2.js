/* ===================== Revision batch 2 (2026-11-05 evening) ======================
 * Photo-measured C8 and Revuelto (smooth silhouettes; facets only across sections),
 * AMG/RS Q8 cowls, richer rears, G 63 / Raptor proportions, Challenger recesses,
 * Batmobile redo, Miata pop-up variant.                                              */
const NEUTRAL='#9da3a8';
/* ------------------------------ Corvette C8 Stingray (photo) ------------------- */
{
 const PM=pxPM({x0:15,axF:152,axR:639,x1:770,ground:278,kv:1.234/223,fOH:.86,wb:2.722,rOH:.82},{
  top:[[15,195],[22,181],[40,171],[70,161],[100,152],[140,143],[180,134],[210,128],[245,122],[275,99],[310,77],[350,63],[400,56],[440,56],[480,62],[520,71],[560,78],[600,84],[640,90],[690,94],[740,96],[760,112],[766,150],[770,190]],
  shoulder:[[18,186],[60,165],[100,152],[160,136],[205,116],[240,126],[300,130],[400,126],[480,120],[560,108],[640,101],[710,99],[755,108],[768,150]],
  belt:[[250,126],[400,121],[470,108],[500,96]],ws:245,roofF:355,roofR:470,rw:520,
  dlo:[[255,123],[290,96],[330,74],[380,62],[440,61],[480,70],[505,92],[475,110],[400,121],[300,125]],
  glass:[[[265,121],[295,96],[335,76],[380,66],[420,65],[422,119]],[[432,66],[470,73],[494,92],[470,107],[432,115]]]});
 const D={angular:true,counts:[2,2,2,2,2,3,2,2],L:4.402,H:1.234,wb:2.722,Wf:.93,Wr:.967,waist:.06,roof:.50,aBase:.70,cBase:.50,beltIn:.22,crestIn:.08,crestInH:.06,hood:.60,floor:.10,sill:.13,noseBottom:.10,tailBottom:.22,yw:.50,fr:.48,rr:.30,tipF:.42,tipR:.84,pf:2.0,wheels:[{R:.3225},{R:.3455}],archGap:.035,roofDrop:.04,cabBlend:.08};
 const S=fleetSpecM(PM,D),G=glassM(S,D);G.rearGlass=null;const mz=PM.d,my=PM.h,Z=x=>S.map.zm(mz(x)),sp=pts=>pts.map(([x,y])=>[Z(x),my(y)]);
 FLEET.corvette=(paint,ed,detail)=>buildGenerated({id:'corvette',name:C.corvette.name,cabin:'corvette',w:1.934,h:1.234,spec:S,paint,...G,
  wheels:[{R:.3225,width:.245,rim:.2413,x:.80,disc:.19,caliperA:-PI/2-.3},{R:.3455,width:.305,rim:.254,x:.82,disc:.19,caliperA:PI/2+.3}],wheelStyle:{...W5,spoke:'#1b1e22',face:'#2c3137',caliper:'#c3202b',lip:'#2c3137'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c;
   stdBody(c,{cuts:[Z(250)],mirror:[Z(268)+0,.84,.13,.18,.09],sill:[zF-.40,zR+.42,.10,.15]});
   // Side: the big scallop intake behind the door with its blade, and the lower crease.
   sides(m,sp([[455,140],[500,150],[520,172],[540,200],[520,198],[470,160],[425,145]]),'grille',dark,.003);
   sides(m,sp([[425,138],[455,137],[470,152],[440,152]]),'trim',carbon,.0034);
   sides(m,sp([[330,212],[520,182],[540,190],[350,216]]),'trim',carbon,.003);
   surfaceLine(m,sp([[110,150],[300,150],[440,138]]).map(([z,y])=>[3,y,z]),.006,'seam','#2a3238',0,.0012);
   for(const s of [-1,1])surfaceLine(m,sp([[110,150],[300,150],[440,138]]).map(([z,y])=>[-3,y,z]),.006,'seam','#2a3238',0,.0012);
   // Hood: the nose vent and the twin creases running back to the A-pillars.
   decal.top(m,[[-.26,half-.28],[.26,half-.28],[.20,half-.42],[-.20,half-.42]],'grille',dark,.0022);
   for(const s of [-1,1])surfaceLine(m,[[s*.10,3,half-.12],[s*.30,3,zF+.10],[s*.52,3,zF-.55]],.007,'seam','#2a3238',1,.0014);
   // Front: angular lamps with eyebrow DRLs, corner intakes with fins, lower grille.
   pairF(m,[[.40,.50],[.70,.53],[.88,.60],[.86,.65],[.62,.60],[.44,.55]],'trim',frame,.0018);
   pairF(m,[[.45,.52],[.69,.545],[.85,.605],[.84,.63],[.63,.585],[.47,.545]],'glass','#253541',.0026);
   pairF(m,[[.47,.545],[.63,.585],[.84,.63],[.84,.642],[.62,.598],[.46,.556]],'head','#f2f8ff',.0034);
   pairF(m,[[.42,.16],[.84,.20],[.90,.44],[.68,.42],[.52,.30]],'trim',frame,.0016);pairF(m,[[.46,.18],[.82,.215],[.87,.42],[.69,.40],[.54,.29]],'grille',dark,.0022);
   for(let j=0;j<3;j++)pairF(m,[[.58+j*.09,.21],[.60+j*.09,.21],[.66+j*.08,.40],[.64+j*.08,.40]],'trim','#2b3239',.003);
   decal.front(m,[[-.38,.12],[.38,.12],[.30,.30],[0,.34],[-.30,.30]],'grille',dark,.0018);
   box(m,0,.07,half-.12,1.30,.02,.16,'trim',carbon);
   // Rear: twin angular lamps, black band, quad square tips at the corners, ducktail.
   decal.rear(m,[[-.92,.62],[.92,.62],[.90,.80],[-.90,.80]],'trim','#0f1317',.0016);
   for(const s of [-1,1]){pairR(m,[[.50,.70],[.92,.68],[.90,.78],[.56,.77]],'trim',frame,.0020);
    for(const [a,b]of [[.53,.66],[.70,.88]])decal.rear(m,[[s*a,.705],[s*b,.70],[s*(b-.02),.765],[s*(a+.02),.765]].map(p=>p),'tail',undefined,.003);
    decal.rear(m,[[s*.53,.725],[s*.88,.72],[s*.88,.73],[s*.53,.735]],'tail','#ff8a8a',.0036);
    decal.rear(m,[[s*.80,.40],[s*.95,.42],[s*.95,.58],[s*.85,.56]],'grille',dark,.0024);}
   decal.rear(m,[[-.95,.12],[.95,.12],[.92,.40],[-.92,.40]],'trim',carbon,.0014);decal.rear(m,[[-.21,.46],[.21,.46],[.21,.57],[-.21,.57]],'plate','#e2e3dc',.0016);
   for(const s of [-1,1])for(const x of [.58,.72]){decal.rear(m,roundRect(s*x,.27,.11,.10,.012),'metal','#a7afb5',.0026);decal.rear(m,roundRect(s*x,.27,.085,.075,.01),'grille','#06080a',.0032);}
   for(const x of [-.5,-.25,0,.25,.5])panel(m,[[x,.10,-half+.32],[x,.10,-half+.02],[x,.26,-half+.02],[x,.13,-half+.32]],.016,'trim');
   {const z0=-half+.04,y=topY(sec,z0+.10,0);for(const s of [-1,1])panel(m,[[s*.86,y-.01,z0+.22],[s*.86,y-.01,z0-.01],[s*.84,y+.07,z0-.02],[s*.84,y+.03,z0+.20]],.02,'paint');
    const lip=[];for(const [z,dy]of [[z0+.20,-.005],[z0+.08,.04],[z0-.02,.075]])lip.push([[-.86,y+dy-.03,z],[-.86,y+dy,z],[.86,y+dy,z],[.86,y+dy-.03,z]]);loft(m,lip,'paint');}
   // Engine glass with dark louvres.
   decal.top(m,[[-.42,Z(520)],[.42,Z(520)],[.40,Z(700)],[-.40,Z(700)]],'glass','#1a2630',.0018);
   for(let j=0;j<6;j++){const z=Z(540)-j*.15;decal.top(m,[[-.30,z],[.30,z],[.30,z-.04],[-.30,z-.04]],'metal','#38414a',.0026);}
  }},paint,ed,detail);
}
/* ------------------------------ Lamborghini Revuelto (photo) ------------------- */
{
 const PM=pxPM({x0:48,axF:196,axR:641,x1:773,ground:258,kv:1.16/186,fOH:.93,wb:2.779,rOH:.83},{
  top:[[48,190],[55,176],[70,166],[100,154],[150,142],[200,130],[230,123],[255,119],[285,100],[320,86],[360,77],[400,72],[450,73],[480,76],[520,80],[560,86],[620,92],[690,100],[740,108],[760,120],[770,150],[773,185]],
  shoulder:[[50,185],[100,153],[180,134],[250,129],[400,126],[500,119],[600,116],[700,112],[755,120],[770,150]],
  belt:[[250,125],[400,118],[520,112]],ws:252,roofF:360,roofR:470,rw:520,
  dlo:[[255,122],[290,100],[340,82],[400,77],[460,78],[500,90],[525,110],[470,116],[400,118],[300,122]],
  glass:[[[262,120],[293,101],[340,85],[400,80],[455,81],[490,92],[505,110],[400,116],[300,120]]]});
 const D={angular:true,archShape:'hex',counts:[2,2,2,2,2,3,2,2],L:4.539,H:1.16,wb:2.779,Wf:.98,Wr:1.016,waist:.07,roof:.47,aBase:.72,cBase:.48,beltIn:.25,crestIn:.07,crestInH:.06,hood:.55,floor:.10,sill:.13,noseBottom:.10,tailBottom:.20,yw:.50,fr:.60,rr:.30,tipF:.45,tipR:.80,pf:1.6,wheels:[{R:.347},{R:.374}],archGap:.035,roofDrop:.035,cabBlend:.08};
 const S=fleetSpecM(PM,D),G=glassM(S,D);G.rearGlass=null;const mz=PM.d,my=PM.h,Z=x=>S.map.zm(mz(x)),sp=pts=>pts.map(([x,y])=>[Z(x),my(y)]);
 FLEET.revuelto=(paint,ed,detail)=>buildGenerated({id:'revuelto',name:C.revuelto.name,cabin:'lambo',w:2.033,h:1.16,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:.347,width:.265,rim:.254,x:.85,disc:.21,caliperA:-PI/2-.3},{R:.374,width:.345,rim:.2667,x:.84,disc:.20,caliperA:PI/2+.3}],wheelStyle:{...W5,face:'#2a2e33',spoke:'#1b1e22',caliper:ed?ed.accent:'#c9cdd1',lip:'#2a2e33'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c;
   stdBody(c,{cuts:[Z(258)],mirror:[Z(285),.84,.14,.17,.09],sill:[zF-.42,zR+.45,.09,.15]});
   // Side: big dark intake behind the door with its fin, and the sharp lower 'Y' crease.
   sides(m,sp([[440,148],[520,140],[530,175],[505,198],[470,190]]),'grille',dark,.003);
   sides(m,sp([[440,148],[470,190],[460,192],[428,152]]),'trim',carbon,.0034);
   sides(m,sp([[300,225],[620,215],[610,228],[310,232]]),'trim',carbon,.003);
   for(const s of [-1,1]){surfaceLine(m,sp([[250,170],[300,222]]).map(([z,y])=>[s*3,y,z]),.007,'seam','#2a3238',0,.0012);surfaceLine(m,sp([[300,172],[430,162],[530,140]]).map(([z,y])=>[s*3,y,z]),.007,'seam','#2a3238',0,.0012);}
   if(ed){sides(m,[[half-.3,.36],[zR+.2,.46],[zR+.2,.52],[half-.3,.42]],'accent',ed.accent,.0024);sides(m,[[half-.3,.31],[zR+.2,.40],[zR+.2,.43],[half-.3,.34]],'accent',ed.second,.0024);decal.top(m,[[-.05,half],[.05,half],[.05,zR],[-.05,zR]],'accent',ed.accent,.0016);}
   // Hood: central hexagonal recess and twin creases.
   decal.top(m,[[-.18,half-.20],[.18,half-.20],[.24,half-.45],[.14,half-.70],[-.14,half-.70],[-.24,half-.45]],'trim',frame,.0018);
   for(const s of [-1,1])surfaceLine(m,[[s*.20,3,half-.15],[s*.34,3,zF],[s*.48,3,zF-.6]],.007,'seam','#2a3238',1,.0014);
   // Front: Y-signature lamps, hexagonal corner intakes, centre splitter blade.
   pairF(m,[[.44,.47],[.94,.43],[.94,.55],[.50,.58]],'trim',frame,.0018);pairF(m,[[.48,.48],[.92,.445],[.92,.535],[.53,.565]],'glass','#1d2833',.0024);
   pairF(m,[[.50,.545],[.92,.515],[.92,.53],[.50,.56]],'head','#f2f8ff',.0034);
   pairF(m,[[.66,.53],[.74,.44],[.77,.445],[.69,.535]],'head','#f2f8ff',.0034);
   pairF(m,[[.40,.12],[.62,.12],[.96,.18],[.96,.40],[.66,.42],[.46,.30]],'trim',frame,.0016);pairF(m,[[.44,.14],[.62,.14],[.93,.195],[.93,.38],[.67,.40],[.49,.29]],'grille',dark,.0022);
   for(const y of [.22,.30])pairF(m,[[.50,y],[.92,y+.02],[.92,y+.035],[.50,y+.015]],'trim','#2b3239',.003);
   decal.front(m,[[-.34,.10],[.34,.10],[.22,.26],[-.22,.26]],'grille',dark,.0018);
   box(m,0,.07,half-.14,1.4,.02,.16,'trim',carbon);
   // Rear: Y lamps, twin hexagonal exhausts high in the centre, exposed V12, huge diffuser.
   pairR(m,[[.46,.66],[.98,.62],[.98,.78],[.46,.80]],'trim','#0f1317',.0014);
   pairR(m,[[.50,.735],[.97,.70],[.97,.718],[.50,.752]],'tail',undefined,.003);pairR(m,[[.66,.735],[.76,.64],[.785,.648],[.69,.745]],'tail',undefined,.003);
   for(const s of [-1,1]){const cx=s*.15,hx=[[.12,0],[.06,.07],[-.06,.07],[-.12,0],[-.06,-.07],[.06,-.07]];decal.rear(m,hx.map(([x,y])=>[cx+x*1.15,.66+y*1.15]),'metal','#a7afb5',.0026);decal.rear(m,hx.map(([x,y])=>[cx+x*.85,.66+y*.85]),'grille','#06080a',.0034);}
   decal.rear(m,[[-1.0,.10],[1.0,.10],[.95,.50],[.30,.52],[-.30,.52],[-.95,.50]],'trim',carbon,.0014);
   for(const x of [-.60,-.36,-.12,.12,.36,.60])panel(m,[[x,.10,-half+.36],[x,.10,-half-.02],[x,.28,-half-.02],[x,.13,-half+.36]],.014,'trim');
   decal.rear(m,[[-.22,.40],[.22,.40],[.22,.50],[-.22,.50]],'plate','#e2e3dc',.0040);
   const ze=zR+.45,ye=topY(sec,ze,0);decal.top(m,[[-.46,zR+1.0],[.46,zR+1.0],[.44,-half+.35],[-.44,-half+.35]],'trim','#0b0d10',.0026);
   for(const s of [-1,1]){box(m,s*.16,ye-.10,ze,.18,.10,.80,'metal','#5d656c');for(let j=0;j<6;j++)box(m,s*.16,ye-.01,ze+.32-j*.13,.10,.02,.05,'metal','#b0b8be');}
   box(m,0,ye-.06,ze,.10,.06,.80,'paint');
   {const y=topY(sec,-half+.18,0);const lip=[];for(const [z,dy]of [[-half+.30,0],[-half+.15,.04],[-half+.03,.07]])lip.push([[-.70,y+dy-.025,z],[-.70,y+dy,z],[.70,y+dy,z],[.70,y+dy-.025,z]]);loft(m,lip,'paint');}
  }},paint,ed,detail);
}
/* ------------------------------ Mercedes-AMG G 63 (photo) -----------------------
 * Faces right in the photo. Taller painted lower body, shorter greenhouse, body-colour
 * flares, longer front overhang than rear.                                          */
{
 const PM=pxPM({x0:737,axF:597,axR:165,x1:48,ground:340,kv:1.966/290,fOH:.92,wb:2.89,rOH:.78},{
  top:[[737,290],[737,240],[730,195],[718,166],[700,160],[650,156],[580,153],[520,151],[487,150],[476,110],[463,70],[455,54],[440,50],[300,50],[150,50],[88,52],[70,62],[56,100],[50,150],[48,250],[50,285]],
  belt:[[487,151],[88,150]],shoulder:[[733,192],[705,166],[600,160],[487,156],[200,154],[60,152]],
  ws:487,roofF:457,roofR:88,rw:70,
  dlo:[[482,150],[458,62],[442,56],[88,56],[83,150]],
  glass:[[[472,147],[451,68],[346,68],[346,147]],[[336,147],[336,68],[216,68],[216,147]],[[206,147],[206,68],[92,68],[92,147]]]});
 const D={L:4.59,H:1.966,wb:2.89,Wf:.96,Wr:.96,waist:0,roof:.70,aBase:.76,cBase:.74,beltIn:.18,crestIn:.035,crestInH:.03,hood:.74,floor:.32,sill:.36,noseBottom:.36,tailBottom:.42,yw:.95,fr:.10,rr:.08,tipF:.93,tipR:.95,wheels:[{R:.397},{R:.397}],archGap:.10,endRound:.03,endRoundRear:.03,roofDrop:.02,noRearGlass:true,cabBlend:.04};
 const S=fleetSpecM(PM,D),G=glassM(S,D);const Z=x=>S.map.zm(PM.d(x)),my=PM.h;
 FLEET.g63=(paint,ed,detail)=>buildGenerated({endFacing:.35,id:'g63',name:C.g63.name,cabin:'g63',w:1.984,h:1.966,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:.397,width:.295,rim:.2794,x:.84,disc:.22,caliperA:-PI/2-.3},{R:.397,width:.295,rim:.2794,x:.84,disc:.21,caliperA:PI/2+.3}],wheelStyle:{...W10,spokes:5,twin:true,twinGap:.10,twinSpread:.04,spoke:ed?ed.wheel:'#9aa3aa',face:ed?'#d8b25a':'#c9cfd3',caliper:'#c3202b'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c,acc=ed?ed.accent:'#20242a';
   stdBody(c,{cuts:[Z(486),Z(340),Z(210)],cutTop:1.86,sillTop:.50,handle:[Z(395),1.13],mirror:[Z(470),1.30,.13,.20,.14],mirrorCol:ed?acc:undefined});
   // Body-colour flares, the shoulder crease, belt trim strips and the side step.
   // Bolt-on flares in body colour carry the lower body out over the wheels.
   for(const s of [-1,1])for(const z of [zF,zR]){const v=[],n=12;for(const [r,x]of [[.58,s*.94],[.58,s*1.02],[.50,s*1.02],[.50,s*.94]])for(let j=0;j<=n;j++){const a=-PI/2+j/n*PI;v.push([x,.397+Math.cos(a)*r,z+Math.sin(a)*r*1.05]);}
    const f=[];for(let k=0;k<4;k++)for(let j=0;j<n;j++){const a=k*(n+1)+j,b=((k+1)%4)*(n+1)+j;f.push([a,a+1,b+1,b]);}f.push([0,n+1,2*(n+1),3*(n+1)],[n,4*(n+1)-1,3*(n+1)-1,2*(n+1)-1]);const p={v,faces:f.map(i=>({i,material:'paint'})),closed:true,material:'paint'};orientSolid(p);m.parts.push(p);}
   for(const s of [-1,1])box(m,s*.985,.62,(zF+zR)/2,.06,.16,(zF-zR)-1.10,'paint');
   for(const s of [-1,1]){surfaceLine(m,[[s*3,my(188),half-.12],[s*3,my(188),-half+.06]],.008,'trim','#1b1f23',0,.0016);box(m,s*.94,.42,(zF+zR)/2,.16,.035,1.55,'trim',carbon);for(const dz of [-.05,.05])box(m,s*.96,.47,zR+.62+dz,.06,.06,.05,'metal','#a7afb5');}
   for(const s of [-1,1]){box(m,s*.70,my(168)+.02,half-.42,.13,.06,.16,'paint');box(m,s*.70,my(168)+.02,half-.335,.11,.035,.01,'head','#e8a43a');}
   // Front: round lamps with DRL rings, slatted grille, bumper.
   for(const s of [-1,1]){decal.front(m,ellipse(s*.70,1.0,.13,.13,28),'metal','#9aa4ab',.0016);decal.front(m,ellipse(s*.70,1.0,.115,.115,28),'glass','#2a3a47',.0024);decal.front(m,ellipse(s*.70,1.0,.10,.10,28),'head','#f2f8ff',.0028);decal.front(m,ellipse(s*.70,1.0,.08,.08,24),'glass','#3a4a57',.0034);decal.front(m,roundRect(s*.70,.84,.16,.04,.015),'head','#e8a43a',.0024);}
   decal.front(m,[[-.48,.86],[.48,.86],[.48,1.14],[-.48,1.14]],'grille',dark,.0018);for(let j=0;j<15;j++){const x=-.44+j*.063;decal.front(m,[[x-.008,.88],[x+.008,.88],[x+.008,1.12],[x-.008,1.12]],'metal','#b8c0c6',.0026);}
   decal.front(m,ellipse(0,1.0,.06,.06,20),'metal','#cfd5d9',.0034);
   decal.front(m,[[-.98,.36],[.98,.36],[.98,.76],[-.98,.76]],'trim',acc,.0014);pairF(m,roundRect(.66,.56,.34,.24,.03),'grille',dark,.0022);decal.front(m,[[-.21,.52],[.21,.52],[.21,.62],[-.21,.62]],'plate','#e2e3dc',.0024);
   decal.rear(m,[[-.70,1.30],[.70,1.30],[.70,1.84],[-.70,1.84]],'trim',frame,.0012);decal.rear(m,[[-.66,1.33],[.66,1.33],[.66,1.81],[-.66,1.81]],'glass',c.glass,.0022);
   pairR(m,roundRect(.86,1.10,.12,.32,.02),'tail',undefined,.0026);decal.rear(m,[[-.98,.40],[.98,.40],[.98,.70],[-.98,.70]],'trim',acc,.0014);
   {const z0=-half;revolve(m,0,0,0,[[0,.37],[-.01,.38],[-.20,.38],[-.21,.37],[-.21,.26],[0,.26]],detail===0?12:28,'rubber','#1d2125');let p=m.parts[m.parts.length-1];for(const v of p.v){const X=v[0];v[0]=v[2];v[2]=z0+X;v[1]=1.16+v[1];}orientSolid(p);
    revolve(m,0,0,0,[[0,.26],[-.02,.27],[-.20,.27],[-.21,.0001],[-.02,.0001]],detail===0?10:24,'paint',undefined);p=m.parts[m.parts.length-1];for(const v of p.v){const X=v[0];v[0]=v[2];v[2]=z0+X;v[1]=1.16+v[1];}orientSolid(p);}
  }},paint,ed,detail);
}
/* ------------------------------ Ford F-150 Raptor R --------------------------------
 * 5.80 x 2.20 x 2.03 m, wb 3.686, 37-inch tyres. Tall flat hood with black vent,
 * FORD-letter grille, C-clamp lamps, black bolt-on flares, steel bumper, bed graphic. */
{
 const D={endRound:.015,endRoundRear:.015,L:5.80,H:2.03,wb:3.686,Wf:1.04,Wr:1.0,waist:0,roof:.74,aBase:.84,cBase:.78,beltIn:.13,crestIn:.05,crestInH:.06,hood:.74,floor:.45,sill:.60,noseBottom:.55,tailBottom:.62,yw:1.20,fr:.20,rr:.06,tipF:.90,tipR:.97,wheels:[{R:.47},{R:.47}],archGap:.09,roofDrop:.03,noRearGlass:true,cabBlend:.05};
 const PM={fOH:.95,top:[[0,1.40],[.02,1.42],[.06,1.40],[.2,1.43],[.7,1.46],[1.3,1.50],[1.72,1.53],[2.0,1.80],[2.25,1.99],[2.6,2.03],[3.55,2.03],[3.68,2.0],[3.72,1.80],[3.74,1.60],[3.78,1.58],[5.72,1.58],[5.80,1.52]],
  belt:[[1.72,1.54],[3.70,1.56]],shoulder:[[0,1.30],[.2,1.41],[1.0,1.47],[1.72,1.52],[3.7,1.55],[5.8,1.57]],ws:1.72,roofF:2.25,roofR:3.55,rw:3.72,
  dlo:[[1.82,1.56],[2.12,1.88],[2.30,1.96],[3.55,1.96],[3.62,1.56]],glass:[[[1.90,1.58],[2.15,1.88],[2.32,1.93],[2.75,1.93],[2.75,1.58]],[[2.85,1.93],[3.52,1.93],[3.55,1.58],[2.85,1.58]]]};
 const S=fleetSpecM(PM,D),G=glassM(S,D),Z=S.map.zm;
 FLEET.raptor=(paint,ed,detail)=>buildGenerated({endFacing:.35,id:'raptor',name:C.raptor.name,cabin:'raptor',w:2.20,h:2.03,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:.47,width:.32,rim:.216,x:.92,disc:.18,caliperA:-PI/2-.3},{R:.47,width:.32,rim:.216,x:.92,disc:.17,caliperA:PI/2+.3}],wheelStyle:{...W5,twin:false,spokes:6,spoke:'#15181b',face:'#24282d',caliper:'#3a4047',lip:'#24282d',barrel:'#15181b'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c,blk='#14171a',amber='#e8a43a';
   stdBody(c,{cuts:[Z(1.82),Z(2.78)],cutTop:1.92,sillTop:.66,handle:[Z(2.55),1.42],mirror:[Z(1.92),1.62,.18,.26,.20],mirrorCol:blk});
   // Bolt-on black flares as real volumes, with the fender vent behind the front wheel.
   for(const s of [-1,1])for(const z of [zF,zR]){const v=[],n=12;for(const [r,x]of [[.70,s*1.0],[.70,s*1.10],[.60,s*1.10],[.60,s*1.0]])for(let j=0;j<=n;j++){const a=-PI/2+j/n*PI;v.push([x,.47+Math.cos(a)*r,z+Math.sin(a)*r]);}
    const f=[];for(let k=0;k<4;k++)for(let j=0;j<n;j++){const a=k*(n+1)+j,b=((k+1)%4)*(n+1)+j;f.push([a,a+1,b+1,b]);}f.push([0,n+1,2*(n+1),3*(n+1)],[n,4*(n+1)-1,3*(n+1)-1,2*(n+1)-1]);const p={v,faces:f.map(i=>({i,material:'trim',color:blk})),closed:true,material:'trim'};orientSolid(p);m.parts.push(p);}
   sides(m,[[zF-.62,1.30],[zF-.78,1.26],[zF-.80,1.08],[zF-.66,1.12]],'grille',blk,.002);
   for(const s of [-1,1])box(m,s*1.02,.58,Z(2.70),.14,.045,1.55,'trim',blk);
   // Bed with black rails and the bedside graphic.
   decal.top(m,roundRect(0,(Z(3.80)+Z(5.70))/2,1.72,Z(3.80)-Z(5.70),.04),'trim','#1a1d21',.002);
   for(const s of [-1,1]){decal.top(m,[[s*.86,Z(3.78)],[s*1.0,Z(3.78)],[s*1.0,Z(5.75)],[s*.86,Z(5.75)]],'trim',blk,.0024);
    
}
   // Hood: tall power dome and black heat-extractor vents; amber clearance lamps.
   decal.top(m,roundRect(0,zF-.05,.90,.95,.06),'trim',blk,.002);for(let j=0;j<7;j++)decal.top(m,[[-.38,zF+.30-j*.10],[.38,zF+.30-j*.10],[.38,zF+.27-j*.10],[-.38,zF+.27-j*.10]],'grille','#08090b',.003);
   for(let j=-2;j<=2;j++)box(m,j*.16,topY(sec,Z(2.30),0)+.012,Z(2.30),.06,.02,.03,'head',amber);
   // Front: full-width black grille with FORD lettering, C-clamp lamps, steel bumper.
   // One full-width black grille housing; the C-clamp LED lamps sit inside its ends.
   decal.front(m,[[-1.04,.88],[1.04,.88],[1.04,1.40],[-1.04,1.40]],'trim',blk,.0016);
   decal.front(m,[[-.70,.92],[.70,.92],[.70,1.34],[-.70,1.34]],'grille','#08090b',.0022);
   for(let r=0;r<6;r++)for(let k=0;k<11;k++){const x=-.63+k*.126+(r%2)*.063,y=.955+r*.068;if(Math.abs(x)<.66)decal.front(m,[[x-.05,y],[x,y+.026],[x+.05,y],[x,y-.026]],'trim','#24292e',.003);}
   box(m,0,1.13,half+.004,1.40,.035,.03,'trim',blk);
   for(const s of [-1,1]){decal.front(m,[[s*.74,.94],[s*1.0,.94],[s*1.0,1.32],[s*.74,1.32]],'glass','#1b2731',.0024);
    for(const [x0,y0,x1,y1]of [[.74,1.28,1.0,1.31],[.74,.94,1.0,.97],[.74,.94,.77,1.31]])decal.front(m,[[s*x0,y0],[s*x1,y0],[s*x1,y1],[s*x0,y1]].map(([x,y])=>[x,y]),'head','#f2f8ff',.0032);
    decal.front(m,roundRect(s*.88,1.12,.14,.12,.03),'metal','#59626a',.003);decal.front(m,roundRect(s*.88,1.12,.10,.09,.025),'head','#f2f8ff',.0036);
    decal.front(m,[[s*.80,1.335],[s*1.0,1.335],[s*1.0,1.35],[s*.80,1.35]],'head',amber,.0034);}
   box(m,0,.68,half+.04,2.06,.34,.16,'trim',blk);for(const s of [-1,1]){box(m,s*.60,.60,half+.13,.12,.10,.04,'metal','#c3202b');box(m,s*.86,.72,half+.125,.14,.06,.01,'head','#f2f8ff');}
   box(m,0,.50,half-.10,.90,.06,.30,'metal','#5d656c');
   // Rear: tall lamps, black bumper, tailgate wordmark.
   for(const s of [-1,1])decal.rear(m,roundRect(s*.96,1.30,.10,.42,.02),'tail',undefined,.0026);
   box(m,0,.72,-half-.05,2.04,.28,.12,'trim',blk);decal.rear(m,[[-.22,.92],[.22,.92],[.22,1.03],[-.22,1.03]],'plate','#e2e3dc',.0016);
   for(const s of [-1,1])exhaustTip(m,s*.62,.56,-half-.02,.055,.10,detail);
  }},paint,ed,detail);
}
/* ------------------------------ Rear-detail overrides ----------------------------
 * Supra, Civic, Chiron, Jesko and Zonda keep their bodies; their builders are wrapped
 * so the old flat rear graphics are replaced by layered 3D rears from the photos.   */
function withRear(id,strip,add){const base=FLEET[id];FLEET[id]=(paint,ed,detail,c)=>{const m=base(paint,ed,detail,c);if(m.__rearDone)return m;const half=m.l/2;
 // remove old rear-wing parts and rear decals behind the tail, then add the new rear
 m.parts=m.parts.filter(p=>!(p.component==='rearWing')&&!(strip&&strip(p,half)));
 const sec=m.section||null;add({m,half,detail,ed,sec,dark:'#07090b',frame:'#101418',carbon:'#1b1f24'});mountSurfaces(m,m.parts.filter(p=>p.component==='body'));m.__rearDone=true;return m;};}
const rearDecal=(p,half)=>p.mountAxis===2&&p.v.length&&p.v.every(v=>v[2]<0);
const rearExhaust=(p,half)=>p.material==='metal'&&p.closed&&p.v.length&&p.v.every(v=>v[2]<-half+.25&&v[1]<.5);
// GR Supra A90 Final Edition: thin lamps with bright inner bars, ducktail, corner vents,
// central fog lamp, wide twin tips, swan-neck carbon wing with end plates.
withRear('supra',(p,h)=>rearDecal(p,h)||rearExhaust(p,h),({m,half,detail,dark,frame,carbon})=>{
 const sec=m.section,yt=topY(sec,-half+.20,0);
 pairR(m,[[.40,.80],[.66,.79],[.90,.75],[.88,.84],[.64,.86],[.42,.865]],'trim',frame,.0016);
 pairR(m,[[.43,.81],[.66,.80],[.87,.765],[.86,.83],[.64,.85],[.44,.855]],'tail',undefined,.0028);
 pairR(m,[[.48,.83],[.66,.825],[.84,.795],[.84,.808],[.66,.838],[.48,.843]],'tail','#ffb0b0',.0036);
 pairR(m,[[.78,.36],[.92,.38],[.92,.62],[.82,.60]],'grille',dark,.0024);pairR(m,[[.70,.40],[.78,.40],[.80,.44],[.70,.44]],'tail','#a82230',.003);
 decal.rear(m,[[-.92,.14],[.92,.14],[.90,.42],[.58,.46],[-.58,.46],[-.90,.42]],'trim',carbon,.0014);
 decal.rear(m,[[-.07,.30],[.07,.30],[.04,.40],[-.04,.40]],'tail','#d0d6da',.003);
 decal.rear(m,[[-.21,.50],[.21,.50],[.21,.61],[-.21,.61]],'plate','#e2e3dc',.0016);
 for(const s of [-1,1])exhaustTip(m,s*.40,.28,-half+.03,.07,.06,detail);
 for(const x of [-.5,-.25,0,.25,.5])panel(m,[[x,.12,-half+.30],[x,.12,-half+.01],[x,.24,-half+.01],[x,.14,-half+.30]],.014,'trim');
 {const lip=[];for(const [z,dy]of [[-half+.22,0],[-half+.10,.035],[-half+.02,.06]])lip.push([[-.78,yt+dy-.025,z],[-.78,yt+dy,z],[.78,yt+dy,z],[.78,yt+dy-.025,z]]);loft(m,lip,'paint');}
 wing2(m,{span:.80,chord:.30,z:-half+.36,y:yt+.24,thick:.05,col:carbon,plates:{above:.07,below:.07},mounts:[-.40,.40],swan:true,mountZ:-half+.30,base:(x,z)=>topY(sec,z,x)});
});
// Civic Type R (FL5): wide connected lamps, corner reflector slits, triple centre exhaust,
// wing on aluminium stays from the hatch.
withRear('civic',(p,h)=>rearDecal(p,h)||rearExhaust(p,h),({m,half,detail,dark,frame,carbon})=>{
 const sec=m.section,yh=topY(sec,-half+.06,0);
 decal.rear(m,[[-.92,.96],[.92,.96],[.90,1.04],[-.90,1.04]],'trim',frame,.0016);
 pairR(m,[[.44,.97],[.90,.965],[.89,1.03],[.46,1.03]],'tail',undefined,.0028);pairR(m,[[.50,.995],[.86,.99],[.86,1.0],[.50,1.005]],'tail','#ffb0b0',.0036);
 decal.rear(m,[[-.42,.995],[.42,.995],[.42,1.005],[-.42,1.005]],'tail','#a82230',.003);
 pairR(m,[[.80,.40],[.86,.40],[.88,.62],[.82,.62]],'tail','#a82230',.0026);
 decal.rear(m,[[-.70,.18],[.70,.18],[.62,.44],[-.62,.44]],'trim',carbon,.0014);
 for(const x of [-.5,-.3,.3,.5])panel(m,[[x,.18,-half+.30],[x,.18,-half+.01],[x,.34,-half+.01],[x,.20,-half+.30]],.014,'trim');
 decal.rear(m,[[-.20,.74],[.20,.74],[.20,.85],[-.20,.85]],'plate','#e2e3dc',.0016);
 for(const [x,r]of [[-.15,.048],[0,.062],[.15,.048]])exhaustTip(m,x,.32,-half+.04,r,.06,detail);
 wing2(m,{span:.86,chord:.24,z:-half+.30,y:1.20,thick:.035,col:'#15181b',plates:{above:.05,below:.09},mounts:[-.42,.42],mountZ:-half+.18,mountCol:'#9aa3aa',base:(x,z)=>topY(sec,z,x)});
});
// Chiron Super Sport: longtail with full-width light C-bar, two roof intakes split by
// the spine, giant diffuser and four exhausts.
withRear('chiron',(p,h)=>rearDecal(p,h)||rearExhaust(p,h),({m,half,detail,dark,frame,carbon})=>{
 const sec=m.section;
 decal.rear(m,[[-1.0,.56],[1.0,.56],[.98,.82],[-.98,.82]],'trim','#0e1114',.0016);
 decal.rear(m,[[-.96,.70],[.96,.70],[.95,.725],[-.95,.725]],'tail',undefined,.0030);
 pairR(m,[[.95,.70],[.98,.66],[.98,.76],[.95,.725]],'tail',undefined,.003);
 decal.rear(m,[[-.30,.60],[.30,.60],[.30,.66],[-.30,.66]],'metal','#8f979d',.0026);
 decal.rear(m,[[-1.02,.10],[1.02,.10],[.98,.54],[-.98,.54]],'trim',carbon,.0014);
 for(const x of [-.8,-.55,-.3,0,.3,.55,.8])panel(m,[[x,.10,-half+.40],[x,.10,-half-.05],[x,.44,-half-.05],[x,.14,-half+.40]],.014,'trim');
 for(const s of [-1,1])for(const x of [.16,.30]){exhaustTip(m,s*x,.30,-half+.02,.06,.06,detail,'#c9ced2');}
 const zi=-half+1.05;for(const s of [-1,1]){decal.top(m,roundRect(s*.26,zi,.42,.70,.12),'trim','#0d1013',.0024);for(let j=0;j<4;j++)decal.top(m,[[s*.10,zi+.25-j*.16],[s*.42,zi+.25-j*.16],[s*.42,zi+.22-j*.16],[s*.10,zi+.22-j*.16]],'metal','#3a434b',.0032);}
 const y=topY(sec,-half+.30,0);wing2(m,{span:.86,chord:.34,z:-half+.48,y:y+.01,thick:.02,col:'#16191d',plates:null,mounts:[]});
});
// Jesko Absolut: black lower rear with mesh, thin red lamp slashes at the top corners,
// centre exhaust housing and dovetail haunches.
withRear('jesko',(p,h)=>rearDecal(p,h)||(p.material==='metal'&&p.closed&&p.v.every(v=>v[2]<-h+.25)),({m,half,detail,dark,frame,carbon})=>{
 decal.rear(m,[[-1.0,.10],[1.0,.10],[.98,.62],[.70,.70],[-.70,.70],[-.98,.62]],'trim','#101316',.0014);
 decal.rear(m,[[-.62,.30],[.62,.30],[.58,.56],[-.58,.56]],'grille','#06080a',.0022);
 for(let j=0;j<5;j++)decal.rear(m,[[-.58,.33+j*.05],[.58,.33+j*.05],[.58,.34+j*.05],[-.58,.34+j*.05]],'trim','#22272c',.003);
 pairR(m,[[.62,.80],[.98,.74],[.98,.77],[.66,.83]],'tail',undefined,.003);pairR(m,[[.90,.74],[.98,.70],[.99,.74]],'tail',undefined,.003);
 decal.rear(m,roundRect(0,.64,.32,.12,.05),'metal','#a7afb5',.003);decal.rear(m,roundRect(0,.64,.26,.08,.035),'grille','#06080a',.0036);
 decal.rear(m,[[-.20,.18],[.20,.18],[.20,.28],[-.20,.28]],'plate','#e2e3dc',.003);
 for(const x of [-.75,-.5,-.25,.25,.5,.75])panel(m,[[x,.10,-half+.36],[x,.10,-half-.04],[x,.30,-half-.04],[x,.13,-half+.36]],.014,'trim');
});
// Zonda F: rectangular mesh panel, quad exhaust cluster, stacked round lamps, wing.
withRear('zonda',(p,h)=>rearDecal(p,h)||rearExhaust(p,h)||(p.material==='metal'&&p.closed&&p.v.every(v=>v[2]<-h+.2)),({m,half,detail,ed,dark,frame,carbon})=>{
 const sec=m.section,acc=ed?ed.accent:carbon;
 decal.rear(m,[[-.62,.34],[.62,.34],[.62,.76],[-.62,.76]],'trim',frame,.0014);decal.rear(m,[[-.59,.37],[.59,.37],[.59,.73],[-.59,.73]],'grille','#0b0d10',.0020);
 for(let j=0;j<8;j++)decal.rear(m,[[-.58,.39+j*.043],[.58,.39+j*.043],[.58,.395+j*.043],[-.58,.395+j*.043]],'trim','#2a3036',.0026);
 decal.rear(m,ellipse(0,.55,.16,.16,28),'metal','#9aa3aa',.003);
 for(const [dx,dy]of [[-.065,.065],[.065,.065],[-.065,-.065],[.065,-.065]])exhaustTip(m,dx,.55+dy,-half+.03,.052,.10,detail);
 for(const s of [-1,1]){for(const [y,col,inner]of [[.70,'#a82230','#3a1418'],[.52,'#d9dde0','#9aa3aa']]){decal.rear(m,ellipse(s*.78,y,.075,.075,22),'trim',frame,.0016);decal.rear(m,ellipse(s*.78,y,.062,.062,22),y>.6?'tail':'head',col,.0026);decal.rear(m,ellipse(s*.78,y,.03,.03,16),'trim',inner,.0032);}
  decal.rear(m,ellipse(s*.90,.40,.03,.03,14),'tail','#e8a43a',.0026);}
 decal.rear(m,[[-1.0,.10],[1.0,.10],[.96,.32],[-.96,.32]],'trim',carbon,.0014);
 for(const x of [-.6,-.3,0,.3,.6])panel(m,[[x,.10,-half+.32],[x,.10,-half-.03],[x,.30,-half-.03],[x,.12,-half+.32]],.014,'trim');
 wing2(m,{span:.86,chord:.28,z:-half+.30,y:1.02,thick:.035,col:acc,plates:{above:.06,below:.06,col:acc},mounts:[-.30,.30],mountZ:-half+.30,base:(x,z)=>topY(sec,z,x)});
});
/* ------------------------------ Batmobile (The Batman, 2022) - redo ----------------
 * Muscle-car body built from hard armour planes: long hood with a raised spine, wide
 * haunches over huge rear tyres, short set-back cab, exposed bumper cage, the V8 sunk
 * into the rear deck and a detailed afterburner nozzle.                            */
{
 const D={angular:true,counts:[1,1,1,2,1,2,1,1],L:5.05,H:1.30,wb:3.05,Wf:.97,Wr:1.12,waist:.03,roof:.50,aBase:.66,cBase:.56,beltIn:.26,crestIn:.07,crestInH:.07,hood:.62,floor:.17,sill:.21,noseBottom:.20,tailBottom:.30,yw:.66,fr:.30,rr:.30,tipF:.80,tipR:.86,pf:1.4,wheels:[{R:.38},{R:.44}],archGap:.06,roofDrop:.035,noRearGlass:true,cabBlend:.05};
 const PM={fOH:1.02,top:[[0,.66],[.04,.80],[.3,.88],[.9,.93],[1.6,.97],[2.05,1.0],[2.25,1.14],[2.48,1.26],[2.62,1.30],[2.98,1.29],[3.18,1.18],[3.32,1.04],[3.5,1.0],[4.1,.99],[4.7,.97],[5.0,.90],[5.05,.80]],
  belt:[[2.05,1.0],[3.3,1.05]],shoulder:[[0,.70],[.3,.86],[1.0,.93],[2.0,.96],[3.3,1.02],[3.8,1.06],[4.4,1.06],[5.0,.92]],ws:2.05,roofF:2.55,roofR:3.05,rw:3.32,
  dlo:[[2.15,1.12],[2.40,1.23],[2.98,1.23],[3.15,1.12]],glass:[[[2.20,1.13],[2.42,1.21],[2.95,1.21],[3.10,1.13]]]};
 const S=fleetSpecM(PM,D),G=glassM(S,D);G.rearGlass=null;const Z=S.map.zm;
 FLEET.batmobile=(paint,ed,detail)=>buildGenerated({id:'batmobile',name:C.batmobile.name,cabin:'batmobile',w:2.24,h:1.30,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:.38,width:.30,rim:.2286,x:.86,disc:.18,caliperA:-PI/2-.3},{R:.44,width:.44,rim:.2286,x:.93,disc:.18,caliperA:PI/2+.3}],wheelStyle:{...W5,twin:false,spokes:6,spoke:'#15181b',face:'#24282d',caliper:'#3a4047',lip:'#24282d',barrel:'#15181b'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c,steel='#3a4148',st2='#2a3036',y=z=>topY(sec,z,0);
   stdBody(c,{cuts:[Z(2.10),Z(3.20)],sill:[zF-.45,zR+.55,.17,.30],sillCol:steel});
   // Armour seams and rivets along the flanks; a raised hood spine and blisters.
   for(const s of [-1,1]){for(const h of [.48,.78])surfaceLine(m,[[s*3,h,half-.15],[s*3,h+.04,-half+.2]],.010,'seam','#0d1013',0,.0014);
    if(detail>1)for(let j=0;j<16;j++)decal.side(m,s,ellipse(half-.4-j*.27,.62,.012,.012,8),'metal','#59626a',.0024);}
   {const z0=half-.25,z1=Z(2.0);panel(m,[[0,y(z0)-.03,z0],[0,y(z1)-.03,z1],[0,y(z1)+.07,z1+.05],[0,y(z0)+.03,z0-.05]],.18,'paint');}
   for(const s of [-1,1])decal.top(m,[[s*.30,half-.6],[s*.52,half-.6],[s*.52,Z(1.9)],[s*.30,Z(1.9)]],'trim',st2,.0024);
   // Front: exposed ram cage of crossed bars in front of a dark grille, slit lamps.
   decal.front(m,[[-.80,.40],[.80,.40],[.80,.74],[-.80,.74]],'grille',dark,.0018);
   for(const s of [-1,1])decal.front(m,[[s*.62,.74],[s*.94,.72],[s*.94,.745],[s*.62,.765]],'head','#f4e6c8',.003);
   {const zc=half+.10;box(m,0,.30,zc,1.90,.08,.10,'metal',steel);box(m,0,.62,zc,1.80,.06,.08,'metal',steel);
    for(const s of [-1,1]){beam(m,[s*.90,.30,zc],[s*.90,.66,zc],.035,'metal',steel);beam(m,[s*.88,.30,zc],[s*.30,.64,zc],.025,'metal',st2);beam(m,[s*.30,.30,zc],[s*.88,.64,zc],.025,'metal',st2);beam(m,[s*.90,.32,zc],[s*.95,.32,half-.45],.03,'metal',steel);}
    beam(m,[0,.30,zc],[0,.64,zc],.03,'metal',steel);}
   // Rear: an open bay in a tube frame. The rear deck and tail are open, showing a huge V8 that spans
   // about three quarters of the width (two cylinder banks, ribbed valve covers, central intake, headers),
   // with the massive afterburner jet below it at the centre.
   const hd=detail>0,zA=Z(3.38),zB=Z(5.02),ze=Z(4.18),ye=y(ze)-.2,tube='#2b3137';
   decal.top(m,roundRect(0,(zA+zB)/2,1.86,zA-zB,.04),'trim','#07080a',.0026);                          // open bay (dark)
   decal.rear(m,[[-1.02,.30],[1.02,.30],[1.0,.98],[-1.0,.98]],'grille','#07080a',.0016);              // open tail
   for(const s of [-1,1]){const x=s*.92;
    beam(m,[x,y(zA)+.03,zA],[x,y(zB)+.04,zB],.04,'metal',tube);                                     // top rails
    beam(m,[x,y(zB)+.04,zB],[x*.98,.32,zB+.02],.04,'metal',tube);                                    // rear posts
    beam(m,[x,y(zA)+.03,zA],[x*.98,.34,zB+.25],.03,'metal',tube);                                    // diagonal braces
    if(hd)for(let k=0;k<3;k++){const zz=mix(zA,zB,.2+k*.3);decal.side(m,s,ellipse(zz,y(zz)-.06,.016,.016,8),'metal','#59626a',.0024);}}
   for(const zz of [zA,mix(zA,zB,.5),zB])beam(m,[-.92,y(zz)+.04,zz],[.92,y(zz)+.04,zz],.035,'metal',tube); // cross members
   beam(m,[-.98,.32,zB+.02],[.98,.32,zB+.02],.045,'metal',tube);beam(m,[-.98,.62,zB+.02],[.98,.62,zB+.02],.03,'metal',tube); // tail frame bars
   // V8: block across ~1.6 m, banks angled out, ribbed covers, central plenum with twin throttle bodies.
   const eW=1.62,eL=1.15;box(m,0,ye-.30,ze,eW*.55,.34,eL,'metal','#3f464d');                       // block / sump
   for(const s of [-1,1]){const v=[[s*.16,ye-.04,ze+eL/2],[s*.81,ye+.06,ze+eL/2],[s*.81,ye+.06,ze-eL/2],[s*.16,ye-.04,ze-eL/2],[s*.12,ye+.16,ze+eL/2],[s*.74,ye+.27,ze+eL/2],[s*.74,ye+.27,ze-eL/2],[s*.12,ye+.16,ze-eL/2]];
    prism8(m,s>0?v:[v[1],v[0],v[3],v[2],v[5],v[4],v[7],v[6]],'metal','#5c646b');                    // cylinder bank heads
    const n=hd?8:4;for(let k=0;k<n;k++){const zz=ze+eL*.42-k*eL*.84/(n-1);beam(m,[s*.18,ye+.20,zz],[s*.70,ye+.31,zz],.014,'metal','#9aa2a8');} // valve cover ribs
    for(let k=0;k<4;k++){const zz=ze+eL*.36-k*eL*.24;path(m,[[s*.80,ye+.04,zz],[s*.90,ye-.04,zz-.10],[s*.88,ye-.16,zz-.40],[s*.60,ye-.24,-half+.25]],.03,hd?8:5,'metal','#7a6f62');}} // headers
   box(m,0,ye+.10,ze,.26,.20,eL*.86,'metal','#2a3036');box(m,0,ye+.30,ze,.30,.04,eL*.80,'metal','#6c747b'); // intake plenum
   for(const zz of [ze+.18,ze-.18]){box(m,0,ye+.40,zz,.20,.12,.20,'metal','#8f979d');panel(m,[[-.08,ye+.47,zz+.101],[.08,ye+.47,zz+.101],[.08,ye+.36,zz+.101],[-.08,ye+.36,zz+.101]],.006,'grille');} // throttle bodies
   // Afterburner jet: large shroud, inner cone, 16 petals, glowing core.
   {const zt=-half+.04,yc=.55,n=detail===0?12:28,R=.31;
    revolve(m,0,0,0,[[.12,R],[0,R*.9],[-.42,R*.82],[-.56,R*.72],[-.56,R*.88]],n,'metal','#2c3238');let p=m.parts[m.parts.length-1];for(const v of p.v){const X=v[0];v[0]=v[2];v[2]=zt+X*-1;v[1]=yc+v[1];}orientSolid(p);
    revolve(m,0,0,0,[[0,R*.78],[-.03,R*.78],[-.40,R*.55],[-.40,R*.5],[0,R*.7]],n,'metal','#6d757c');p=m.parts[m.parts.length-1];for(const v of p.v){const X=v[0];v[0]=v[2];v[2]=zt+X*-1;v[1]=yc+v[1];}orientSolid(p);
    for(let k=0;k<16;k++){const a=k/16*PI*2;beam(m,[Math.cos(a)*R*.86,yc+Math.sin(a)*R*.86,zt-.04],[Math.cos(a)*R*.70,yc+Math.sin(a)*R*.70,zt-.52],.016,'metal','#4c545c');}
    revolve(m,0,0,0,[[0,R*.48],[-.18,.0001],[0,.0001]],n,'metal','#1a1d20');p=m.parts[m.parts.length-1];for(const v of p.v){const X=v[0];v[0]=v[2];v[2]=zt-.10+X*-1;v[1]=yc+v[1];}orientSolid(p);
    decal.rear(m,ellipse(0,yc,R*.62,R*.62,24),'tail','#ff6a2a',.004);
    for(const s of [-1,1])beam(m,[s*.92,.34,zB+.02],[s*R*.9,yc,zt+.02],.03,'metal',tube);}          // jet mounts to the frame
   pairR(m,[[.62,.88],[.98,.86],[.98,.90],[.62,.92]],'tail',undefined,.0028);                        // slim tail lamps on the frame
  }},paint,ed,detail);
}
/* ------------------------------ Miata: pop-up variant + LS detail -----------------
 * VehicleModels.get('miata_lights', ...) returns the same car with the pop-up lamps
 * raised; the game can toggle between 'miata' and 'miata_lights' at runtime.       */
C.miata_lights={...C.miata,name:C.miata.name+' (lights up)'};editions.miata_lights=editions.miata;
{const base=FLEET.miata;
 FLEET.miata=(paint,ed,detail,c)=>{const m=base(paint,ed,detail,c);if(ed&&!m.__ls){m.__ls=true;lsDetail(m,detail);}return m;};
 FLEET.miata_lights=(paint,ed,detail,c)=>{const m=FLEET.miata(paint,ed,detail,c);m.id='miata';m.variantId='miata';m.popups='up';
  const sec=m.section,zF=m.parts.find(p=>p.component==='body')?0:0,half=m.l/2;
  for(const s of [-1,1]){const zc=half-.62,x=s*.56,yb=topY(sec,zc,.56);
   const v=[[x-.15,yb-.01,zc+.10],[x+.15,yb-.01,zc+.10],[x+.15,yb-.01,zc-.08],[x-.15,yb-.01,zc-.08],[x-.15,yb+.20,zc+.07],[x+.15,yb+.20,zc+.07],[x+.15,yb+.20,zc-.05],[x-.15,yb+.20,zc-.05]];prism8(m,[v[0],v[1],v[2],v[3],v[4],v[5],v[6],v[7]],'paint',undefined);
   box(m,x,yb+.10,zc+.073,.27,.18,.008,'trim','#15191c');
   revolve(m,0,0,0,[[0,.082],[0,.070],[-.012,.070],[-.012,.082]],detail===0?10:20,'metal','#9aa4ab');let p=m.parts[m.parts.length-1];for(const v of p.v){const X=v[0];v[0]=x+v[2];v[2]=zc+.088+X;v[1]=yb+.10+v[1];}orientSolid(p);
   revolve(m,0,0,0,[[0,.070],[.008,.045],[.010,.0001],[-.004,.0001],[-.004,.070]],detail===0?10:20,'head','#f2f8ff');p=m.parts[m.parts.length-1];for(const v of p.v){const X=v[0];v[0]=x+v[2];v[2]=zc+.082+X;v[1]=yb+.10+v[1];}orientSolid(p);}
  return m;};
}
var lsDetail=function(m,detail){const half=m.l/2,sec=m.section,zc=half-.82,yb=.40;
 // engine bay walls, radiator, intercooler, LS V8 with coil packs, twin turbos and plumbing
 box(m,0,.30,half-.34,1.0,.26,.04,'metal','#2a3036');box(m,0,.24,half-.26,1.0,.14,.05,'grille','#3a4148');
 box(m,0,yb+.12,zc,.44,.26,.62,'metal','#7d858b');
 for(const s of [-1,1]){box(m,s*.21,yb+.30,zc,.15,.08,.60,'paint','#b41f26');for(let j=0;j<4;j++)box(m,s*.21,yb+.355,zc+.22-j*.15,.07,.04,.05,'trim','#15181b');
  beam(m,[s*.28,yb+.20,zc+.24],[s*.40,yb+.18,zc+.10],.025,'metal','#c4cacf');beam(m,[s*.28,yb+.20,zc-.20],[s*.40,yb+.18,zc+.04],.025,'metal','#c4cacf');
  const t=[s*.44,yb+.24,zc+.14];revolve(m,0,0,0,[[.06,.0001],[.06,.085],[-.06,.085],[-.06,.0001]],detail===0?8:18,'metal','#c4cacf');let p=m.parts[m.parts.length-1];for(const v of p.v){v[0]+=t[0];v[1]+=t[1];v[2]+=t[2];}orientSolid(p);
  revolve(m,0,0,0,[[.03,.0001],[.03,.05],[-.03,.05],[-.03,.0001]],detail===0?8:14,'metal','#9da5aa');p=m.parts[m.parts.length-1];for(const v of p.v){v[0]+=t[0];v[1]+=t[1]+.08;v[2]+=t[2]+.04;}orientSolid(p);
  beam(m,[s*.44,yb+.33,zc+.20],[s*.30,yb+.42,half-.34],.04,'metal','#b8bec3');beam(m,[s*.44,yb+.18,zc+.06],[s*.44,yb+.04,zc-.30],.035,'metal','#7b8288');}
 box(m,0,yb+.42,zc+.05,.30,.10,.26,'metal','#b8bec3');box(m,0,yb+.48,zc+.20,.16,.06,.12,'metal','#3a4148');
 beam(m,[-.52,yb+.42,half-.95],[.52,yb+.42,half-.95],.02,'metal','#d0d5d8');
}
/* ------------------------------ 1970 Dodge Charger (Toretto special) --------------
 * Photo-measured: wb 2.97 m, built 5.10 m. Long flat hood, flying-buttress fastback,
 * full-width black grille with hidden lamps, chrome bumpers, twin long tail lamps,
 * chrome supercharger and scoop through the hood, five-spoke chrome wheels.        */
{
 const PM=pxPM({x0:35,axF:170,axR:585,x1:762,ground:210,kv:1.33/185,fOH:.93,wb:2.97,rOH:1.20},{
  top:[[35,160],[36,120],[40,90],[100,83],[200,78],[285,74],[300,66],[330,42],[355,30],[420,25],[500,27],[540,36],[580,52],[620,68],[660,79],[700,82],[745,87],[760,100],[762,150]],
  belt:[[295,82],[420,82],[530,82],[660,80]],shoulder:[[37,96],[100,90],[200,88],[300,86],[450,88],[620,85],[700,86],[760,96]],
  ws:290,roofF:352,roofR:520,rw:660,
  dlo:[[298,80],[345,34],[440,29],[520,52],[532,80]],glass:[[[318,78],[350,38],[430,34],[430,78]],[[440,34],[515,55],[524,78],[440,78]]]});
 const D={L:5.10,H:1.33,wb:2.97,Wf:.935,Wr:.945,waist:0,roof:.58,aBase:.72,cBase:.64,beltIn:.17,crestIn:.05,crestInH:.04,hood:.72,floor:.17,sill:.21,noseBottom:.22,tailBottom:.26,yw:.66,fr:.18,rr:.22,tipF:.90,tipR:.90,wheels:[{R:.345},{R:.36}],archGap:.05,flatFront:true,endRoundRear:.04,cabBlend:.08};
 const S=fleetSpecM(PM,D),G=glassM(S,D),Z=x=>S.map.zm(PM.d(x)),my=PM.h;
 FLEET.charger=(paint,ed,detail)=>buildGenerated({endFacing:.35,id:'hellcat',variantId:'charger',name:'Dodge Charger — Toretto Special',cabin:'charger',w:1.95,h:1.33,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:.345,width:.235,rim:.2032,x:.78,disc:.16,caliperA:-PI/2-.3},{R:.36,width:.31,rim:.2032,x:.78,disc:.15,caliperA:PI/2+.3}],wheelStyle:{...W5,twin:false,spokes:5,spokeW:[.03,.022],spoke:'#c9cfd3',face:'#e6eaec',barrel:'#a8b0b6',lip:'#e6eaec',caliper:'#3a4047',cap:'#e6eaec'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame}=c,chrome='#cfd5d9';
   stdBody(c,{cuts:[Z(292),Z(455)],cutTop:1.0,sillTop:.30,handle:[Z(440),.92],mirror:[Z(305),.96,.12,.15,.08]});
   // Chrome drip rails, rocker trim and the door scallops.
   for(const s of [-1,1]){surfaceLine(m,[[298,80],[345,34],[440,29],[520,52],[532,80]].map(([x,y])=>[s*3,my(y)+.012,Z(x)]),.012,'metal',chrome,0,.002);
    decal.side(m,s,[[Z(140),.23],[Z(620),.23],[Z(620),.25],[Z(140),.25]],'metal',chrome,.0016);
    decal.side(m,s,[[Z(300),.62],[Z(420),.55],[Z(440),.40],[Z(300),.46]],'trim','#0c0e10',.0018);
    decal.side(m,s,[[Z(55),.72],[Z(75),.72],[Z(75),.74],[Z(55),.74]],'tail','#e8a43a',.0018);decal.side(m,s,[[Z(720),.72],[Z(745),.72],[Z(745),.74],[Z(720),.74]],'tail',undefined,.0018);}
   // Front: full-width black grille with a chrome surround and fine bars, chrome bumper.
   decal.front(m,[[-.92,.56],[.92,.56],[.92,.90],[-.92,.90]],'metal',chrome,.0016);decal.front(m,[[-.89,.58],[.89,.58],[.89,.88],[-.89,.88]],'grille','#08090b',.0022);
   for(let j=0;j<8;j++)decal.front(m,[[-.88,.61+j*.035],[.88,.61+j*.035],[.88,.618+j*.035],[-.88,.618+j*.035]],'trim','#1e2328',.003);
   box(m,0,.48,half-.01,1.88,.10,.08,'metal',chrome);for(const s of [-1,1])decal.front(m,roundRect(s*.70,.37,.20,.05,.01),'tail','#e8a43a',.0024);
   decal.front(m,[[-.20,.30],[.20,.30],[.20,.40],[-.20,.40]],'plate','#e2e3dc',.0024);
   // Rear: two long tail lamps in a black panel, chrome bumper, twin exhausts.
   decal.rear(m,[[-.90,.62],[.90,.62],[.90,.80],[-.90,.80]],'trim','#0e1114',.0016);
   for(const s of [-1,1]){decal.rear(m,[[s*.06,.66],[s*.86,.66],[s*.86,.76],[s*.06,.76]],'tail',undefined,.0026);decal.rear(m,[[s*.20,.70],[s*.72,.70],[s*.72,.72],[s*.20,.72]],'tail','#ff8a8a',.0032);}
   box(m,0,.50,-half-.03,1.90,.10,.09,'metal',chrome);decal.rear(m,[[-.20,.36],[.20,.36],[.20,.46],[-.20,.46]],'plate','#e2e3dc',.0024);
   for(const s of [-1,1])exhaustTip(m,s*.55,.30,-half-.02,.045,.08,detail,chrome);
   // Hood: Roots blower through the hood. Dark intake manifold with bolts, chrome case with rotor-housing
   // bulges and cooling ribs, twin bug-catcher injector hats with throttle linkage, belt drive with
   // blower, idler and crank pulleys at the front, braided fuel lines down the sides.
   const zb=Z(215),yh=topY(sec,zb,0),hd=detail>0;decal.top(m,roundRect(0,zb,.46,.66,.04),'trim','#08090b',.003);
   box(m,0,yh+.02,zb,.44,.06,.62,'trim','#2a2e33');                                                    // intake manifold
   if(hd)for(const s of [-1,1])for(let j=0;j<6;j++)box(m,s*.20,yh+.055,zb-.26+j*.104,.025,.012,.025,'metal','#c9cfd3'); // manifold bolts
   box(m,0,yh+.13,zb,.30,.17,.56,'metal',chrome);                                                      // blower case
   for(const s of [-1,1])tubeN(m,[s*.135,yh+.14,zb-.28],[s*.135,yh+.14,zb+.28],.075,hd?14:8,'metal',chrome); // rotor housings
   for(let j=0;j<7;j++)box(m,0,yh+.225,zb+.24-j*.08,.33,.022,.028,'metal','#9aa3a8');                 // cooling ribs
   box(m,0,yh+.24,zb-.02,.26,.025,.40,'metal','#b8c0c6');                                              // top plate
   for(const s of [-1,1]){const x=s*.075;box(m,x,yh+.32,zb-.03,.13,.13,.20,'metal','#c8ced2');        // injector hats
    panel(m,[[x-.062,yh+.385,zb+.075],[x+.062,yh+.385,zb+.075],[x+.062,yh+.27,zb+.075],[x-.062,yh+.27,zb+.075]],.01,'grille'); // dark mouths
    box(m,x,yh+.39,zb-.03,.135,.012,.205,'metal',chrome);}
   if(hd)beam(m,[-.14,yh+.36,zb-.07],[.14,yh+.36,zb-.07],.008,'metal','#7f878c');                     // throttle linkage
   const pz=zb+.33;
   for(const [y,r] of [[yh+.13,.085],[yh+.02,.05],[yh-.10,.07]]){revolve(m,0,0,0,[[0,r],[-.03,r],[-.03,.0001],[0,.0001]],detail===0?8:16,'metal','#9aa3a8');const p=m.parts[m.parts.length-1];for(const v of p.v){const X=v[0];v[0]=v[2];v[2]=pz+X*-1;v[1]=y+v[1];}orientSolid(p);} // blower, idler, crank pulleys
   box(m,0,yh+.015,pz+.012,.05,.25,.018,'trim','#15181b');                                            // drive belt
   if(hd)for(const s of [-1,1])path(m,[[s*.10,yh+.30,zb-.12],[s*.21,yh+.20,zb-.16],[s*.23,yh+.06,zb-.22],[s*.23,yh-.02,zb-.30]],.012,6,'metal','#5a6066'); // fuel lines
  }},paint,ed,detail);
}
/* ------------------------------ Pagani Zonda Roadster (special) ------------------
 * Zonda F body with the roof removed: windscreen frame, two roll hoops with
 * fairings, airbox behind the seats, carbon lower body, wing.                      */
{
 const D={L:4.265,H:1.05,wb:2.73,Wf:.99,Wr:1.027,waist:.07,roof:.44,aBase:.72,cBase:.42,beltIn:.28,crestIn:.07,hood:.55,floor:.11,sill:.14,noseBottom:.12,tailBottom:.22,yw:.55,fr:.45,rr:.40,tipF:.55,tipR:.78,wheels:[{R:.33},{R:.355}],archGap:.04,roofDrop:.035};
 const PM={fOH:.70,top:[[0,.40],[.04,.48],[.2,.56],[.5,.64],[.75,.70],[1.0,.76],[1.15,.80],[1.25,.82],[1.6,.84],[2.4,.86],[2.85,.92],[3.2,.97],[3.6,.94],[4.0,.92],[4.265,.82]],
  belt:[[1.20,.81],[1.9,.83],[2.6,.90],[2.85,.96]],shoulder:[[0,.42],[.3,.58],[.7,.68],[1.3,.78],[2.3,.80],[3.0,.92],[3.6,.94],[4.265,.82]],ws:1.20,roofF:1.5,roofR:2.4,rw:2.85};
 const S=fleetSpecM(PM,D),Z=S.map.zm;
 FLEET.zonda_roadster=(paint,ed,detail)=>buildGenerated({id:'zonda',variantId:'zonda_roadster',name:'Pagani Zonda Roadster Special',cabin:'zonda_roadster',w:2.055,h:1.10,spec:S,paint:ed?ed.base:paint,
  wheels:[{R:.33,width:.255,rim:.2413,x:.87,disc:.20,caliperA:-PI/2-.3},{R:.355,width:.335,rim:.254,x:.86,disc:.20,caliperA:PI/2+.3}],wheelStyle:{...W10,spokes:7,twin:false,spoke:'#2a2230',face:ed?ed.second:'#a9b0b6',caliper:ed?ed.second:'#c3202b',lip:'#2a2230'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c,acc=ed?ed.accent:carbon,hi=ed?ed.second:'#c3202b';
   stdBody(c,{sill:[zF-.40,zR+.40,.10,.24],sillCol:acc});
   openCockpit(c,{z0:Z(1.30),z1:Z(2.35),x:.62,seatX:.33,floorY:.24,wheel:true,screen:{z:Z(1.22),h:.30,rake:.62,w:.66},frameCol:acc});
   for(const s of [-1,1])doorMirror(m,s,[s*sideX(sec,Z(1.35),.80),.80,Z(1.35)],{reach:.14,w:.15,h:.08,lift:.07,stalk:acc,color:acc});
   // Roll hoops with fairings that run back into the engine cover; central airbox.
   for(const s of [-1,1]){const x=s*.33,z0=Z(2.42),y0=topY(sec,z0,.33);const v=[[x-.20,y0-.02,z0+.02],[x+.20,y0-.02,z0+.02],[x+.20,y0-.02,Z(3.1)],[x-.20,y0-.02,Z(3.1)],[x-.14,y0+.36,z0],[x+.14,y0+.36,z0],[x+.08,y0+.06,Z(3.0)],[x-.08,y0+.06,Z(3.0)]];prism8(m,v,'paint',undefined);box(m,x,y0+.33,z0+.012,.24,.06,.02,'trim',acc);}
   {const z0=Z(2.45),y0=topY(sec,z0,0);prism8(m,[[-.10,y0-.02,z0],[.10,y0-.02,z0],[.12,y0-.02,Z(3.2)],[-.12,y0-.02,Z(3.2)],[-.08,y0+.20,z0],[.08,y0+.20,z0],[.10,y0+.03,Z(3.1)],[-.10,y0+.03,Z(3.1)]],'paint',undefined);box(m,0,y0+.12,z0+.005,.13,.12,.01,'grille',dark);}
   sides(m,[[zR+.90,.78],[zR+.44,.80],[zR+.46,.46],[zR+.80,.52]],'grille',dark,.0018);
   sides(m,[[half-.1,.30],[-half+.2,.36],[-half+.2,.38],[half-.1,.32]],'accent',hi,.0022);
   decal.top(m,[[-.02,half-.05],[.02,half-.05],[.02,Z(1.2)],[-.02,Z(1.2)]],'accent',hi,.0024);
   for(const s of [-1,1]){for(const [dx,dy]of [[0,0],[.10,-.01],[.06,.07]]){decal.front(m,ellipse(s*(.66+dx),.52+dy,.045,.045,18),'metal','#9aa4ab',.0018);decal.front(m,ellipse(s*(.66+dx),.52+dy,.032,.032,16),'head','#f2f8ff',.0028);}}
   decal.front(m,[[-.36,.14],[.36,.14],[.30,.32],[-.30,.32]],'grille',dark,.0016);pairF(m,[[.42,.14],[.94,.16],[.90,.38],[.50,.34]],'grille',dark,.0018);
   box(m,0,.08,half-.12,1.5,.02,.15,'trim',carbon);
   decal.rear(m,[[-.62,.34],[.62,.34],[.62,.76],[-.62,.76]],'trim',frame,.0014);decal.rear(m,[[-.59,.37],[.59,.37],[.59,.73],[-.59,.73]],'grille','#0b0d10',.0020);
   decal.rear(m,ellipse(0,.55,.16,.16,28),'metal','#9aa3aa',.003);for(const [dx,dy]of [[-.065,.065],[.065,.065],[-.065,-.065],[.065,-.065]])exhaustTip(m,dx,.55+dy,-half+.03,.052,.06,detail);
   for(const s of [-1,1])for(const [y,col]of [[.70,'#a82230'],[.52,'#d9dde0']]){decal.rear(m,ellipse(s*.78,y,.075,.075,22),'trim',frame,.0016);decal.rear(m,ellipse(s*.78,y,.062,.062,22),y>.6?'tail':'head',col,.0026);}
   decal.rear(m,[[-1.0,.10],[1.0,.10],[.96,.32],[-.96,.32]],'trim',carbon,.0014);
   wing2(m,{span:.86,chord:.28,z:-half+.30,y:1.02,thick:.035,col:carbon,plates:{above:.06,below:.06,col:carbon},mounts:[-.30,.30],mountZ:-half+.30,base:(x,z)=>topY(sec,z,x)});
  }},paint,ed,detail);
}
/* ------------------------------ Ford RaptorTrax (special) --------------------------
 * Raptor body raised on four triangular track units, roof light bar, bed cage,
 * green-to-graphite livery with an original slash graphic (no brand logos).        */
{
 const LIFT=.34;
 FLEET.raptortrax=(paint,ed,detail,c)=>{
  const m=FLEET.raptor_g1('#3c4a2e',null,detail);m.variantId='raptortrax';m.name='Ford RaptorTrax';m.edition=ed;m.cabin='raptortrax';m.paint='#3c4a2e';
  const tires=m.parts.filter(p=>p.component==='wheel');const zc=tires.map(p=>p.v.reduce((a,v)=>a+v[2],0)/p.v.length);const zFw=Math.max(...zc),zRw=Math.min(...zc);
  m.parts=m.parts.filter(p=>p.component!=='wheel');
  for(const p of m.parts){for(const v of p.v)v[1]+=LIFT;}
  for(const e of m.exhausts||[])e[1]+=LIFT;/* boost flames follow the lifted tailpipes */
  const half=m.l/2,zs=[zFw,zRw];
  // Livery: graphite rear half, green front, angled slash graphic on the doors.
  const body=m.parts.find(p=>p.component==='body');
  for(const f of body.faces){const cz=f.i.reduce((s,i)=>s+body.v[i][2],0)/f.i.length;if(f.material==='paint'&&cz<-.2)f.color='#2f3439';}
  for(const s of [-1,1]){decal.side(m,s,[[.9,1.0+LIFT],[.5,1.45+LIFT],[.35,1.45+LIFT],[.75,1.0+LIFT]],'accent','#b8e04a',.003);decal.side(m,s,[[.62,1.0+LIFT],[.22,1.45+LIFT],[.10,1.45+LIFT],[.50,1.0+LIFT]],'accent','#b8e04a',.003);decal.side(m,s,[[.34,1.0+LIFT],[-.06,1.45+LIFT],[-.16,1.45+LIFT],[.24,1.0+LIFT]],'accent','#b8e04a',.003);}
  mountSurfaces(m,[body]);
  // Track units at the four corners (blue frames, black belts).
  for(const z of zs)for(const s of [-1,1]){const st=m.parts.length;trackUnit(m,s*.92,z,detail);for(const p of m.parts.slice(st))p.component='wheel';}
  // Roof light bar on a rack sitting on the roof, and a tubular cage standing on the bed rails.
  const sec=m.section,ty=(z,x)=>topY(sec,z,x)+LIFT;let roofY=0,cabRear=0;for(let z=half;z>-half;z-=.02){const y=ty(z,0);if(y>roofY){roofY=y;}}
  for(let z=0;z>-half;z-=.02)if(ty(z,0)<roofY-.30){cabRear=z;break;}
  const zr0=cabRear+.95,zr1=cabRear+.25;
  for(const s of [-1,1])for(const z of [zr0,zr1])box(m,s*.60,ty(z,.6)-.01,z,.05,.05,.05,'trim','#15181b');
  box(m,0,roofY+.03,(zr0+zr1)/2,1.3,.035,zr0-zr1+.05,'trim','#15181b');box(m,0,roofY+.06,zr0+.02,1.2,.08,.06,'trim','#15181b');for(let j=0;j<10;j++)box(m,-.54+j*.12,roofY+.075,zr0+.052,.08,.05,.01,'head','#f2f8ff');
  const zb0=cabRear-.10,zb1=-half+.30,rail=z=>ty(z,.85)-.01,tall=.50;
  for(const s of [-1,1]){const x=s*.82;beam(m,[x,rail(zb0),zb0],[x*.92,rail(zb0)+tall,zb0+.05],.035,'metal','#15181b');beam(m,[x*.92,rail(zb0)+tall,zb0+.05],[x*.86,rail(zb1)+.28,zb1],.035,'metal','#15181b');beam(m,[x,rail(zb1),zb1],[x*.86,rail(zb1)+.28,zb1],.03,'metal','#15181b');}
  beam(m,[-.75,rail(zb0)+tall,zb0+.05],[.75,rail(zb0)+tall,zb0+.05],.035,'metal','#15181b');beam(m,[-.70,rail(zb1)+.28,zb1],[.70,rail(zb1)+.28,zb1],.035,'metal','#15181b');
  m.h=2.15+.37;m.bounds={min:[-1.25,0,-half-.6],max:[1.25,m.h,half+.6]};return m;};
}
/* ------------------------------ Bugatti Divo (special edition, red carbon) -------
 * Photo-measured side; built 4.46 m, wb 2.711. Upper body red carbon, lower body
 * black carbon, bright red accents where the launch car has blue. Horseshoe grille,
 * mesh intakes, hook LEDs, roof spine and NACA duct, the C-line, the 3D lamp-fin
 * array, four centre exhausts and the full-width fixed wing.                       */
Object.assign(editions.chiron,{name:'Red Carbon',base:'#6a1620',accent:'#16181c',second:'#d3283a',wheel:'#1b1d21'});
{
 const PM=pxPM({x0:40,axF:167,axR:645,x1:778,ground:205,kv:1.212/185,fOH:.875,wb:2.711,rOH:.874},{
  top:[[40,182],[42,132],[55,110],[90,95],[150,84],[220,76],[280,64],[330,47],[380,31],[430,23],[480,21],[530,24],[580,31],[630,40],[680,50],[725,62],[760,78],[775,105],[778,185]],
  shoulder:[[42,128],[90,100],[180,90],[300,94],[450,92],[600,82],[700,80],[770,96]],
  belt:[[305,106],[420,110],[500,104],[560,80]],ws:300,roofF:400,roofR:560,rw:640,
  dlo:[[302,106],[340,70],[400,38],[480,30],[528,44],[505,78],[470,108]],glass:[[[322,103],[360,66],[420,40],[484,38],[490,104]]]});
 const D={L:4.46,H:1.212,wb:2.711,Wf:.99,Wr:1.009,waist:.06,roof:.47,aBase:.72,cBase:.48,beltIn:.25,crestIn:.08,crestInH:.06,hood:.55,floor:.10,sill:.13,noseBottom:.10,tailBottom:.22,yw:.55,fr:.55,rr:.35,tipF:.50,tipR:.80,wheels:[{R:.345},{R:.356}],archGap:.04,roofDrop:.05,cabBlend:.16,endRound:.09,endRoundRear:.08};
 const S=fleetSpecM(PM,D),G=glassM(S,D);G.rearGlass=null;const Z=x=>S.map.zm(PM.d(x)),my=PM.h,sp=pts=>pts.map(([x,y])=>[Z(x),my(y)]);
 FLEET.divo=(paint,ed,detail)=>{
  const E=ed||editions.chiron,red=E.second,blk=E.accent;
  const m=buildGenerated({id:'chiron',variantId:'divo',name:'Bugatti Divo',cabin:'divo',w:2.018,h:1.212,spec:S,paint:E.base,...G,
   wheels:[{R:.345,width:.285,rim:.254,x:.86,disc:.21,caliperA:-PI/2-.3},{R:.356,width:.355,rim:.2667,x:.84,disc:.20,caliperA:PI/2+.3}],wheelStyle:{...W10,spokes:10,spoke:'#22252a',face:'#b9c0c6',barrel:'#1b1d21',caliper:'#1b1d21',lip:red},
   details:c=>{const {m,sec,half,zF,zR,dark,frame}=c;
    // Two-tone: everything below the waist crease is black carbon.
    const body=m.parts[0],waist=z=>z>0?mix(.52,.46,clamp(z/half,0,1)):mix(.52,.62,clamp(-z/half,0,1));
    for(const f of body.faces){if(f.material!=='paint')continue;const ctr=f.i.reduce((a,i)=>add(a,body.v[i]),[0,0,0]).map(v=>v/f.i.length);if(ctr[1]<waist(ctr[2]))f.color=blk;}
    stdBody(c,{mirror:[Z(330),.88,.13,.16,.08],mirrorCol:blk});
    // The C-line: a dark sweep from the rear window down behind the door, with the side intake.
    sides(m,sp([[530,44],[560,60],[575,100],[560,150],[520,190],[480,200],[470,195],[520,150],[535,100],[520,62]]),'trim',blk,.0024);
    sides(m,sp([[540,110],[570,105],[575,150],[555,185],[530,180]]),'grille',dark,.0030);
    // Red sill blades and the front-wheel vent strakes.
    sides(m,sp([[230,175],[480,168],[600,140],[610,150],[490,182],[240,185]]),'accent',red,.0030);
    for(let j=0;j<3;j++)sides(m,sp([[150+j*14,92],[170+j*14,92],[166+j*14,100],[146+j*14,100]]),'grille',dark,.0030);
    // Roof spine with the red centre line, NACA duct and hood vents.
    {const z0=Z(320),z1=Z(700);panel(m,[[0,topY(sec,z0,0)-.01,z0],[0,topY(sec,z1,0)-.01,z1],[0,topY(sec,z1,0)+.05,Z(680)],[0,topY(sec,Z(420),0)+.035,Z(420)]],.025,'paint');m.parts[m.parts.length-1].faces.forEach(f=>f.color=blk);}
    for(const [a,b]of [[half-.05,Z(305)],[Z(570),-half+.3]])decal.top(m,[[-.012,a],[.012,a],[.012,b],[-.012,b]],'accent',red,.0034);
    decal.top(m,[[-.10,Z(560)],[.10,Z(560)],[.06,Z(470)],[-.06,Z(470)]],'grille',dark,.0030);
    for(const s of [-1,1]){decal.top(m,[[s*.16,zF+.55],[s*.42,zF+.40],[s*.40,zF+.30],[s*.16,zF+.44]],'grille',dark,.0026);surfaceLine(m,[[s*.10,3,half-.10],[s*.42,3,zF+.20],[s*.55,3,zF-.50]],.007,'seam','#2a2025',1,.0014);}
    // Front: horseshoe grille, mesh side intakes, hook LEDs, red lip.
    decal.front(m,[[-.24,.14],[.24,.14],[.28,.36],[.21,.52],[0,.57],[-.21,.52],[-.28,.36]],'metal','#a9b0b6',.0016);
    decal.front(m,[[-.21,.17],[.21,.17],[.25,.36],[.18,.50],[0,.545],[-.18,.50],[-.25,.36]],'grille','#0a0b0d',.0024);
    for(let r=0;r<6;r++)for(let k=0;k<7;k++){const x=-.18+k*.06+(r%2)*.03,y=.20+r*.055;if(Math.abs(x)<.21&&y<.50)decal.front(m,ellipse(x,y,.018,.018,6),'trim','#22262b',.0030);}
    decal.front(m,ellipse(0,.44,.06,.032,16),'tail','#c3202b',.0034);
    for(const s of [-1,1]){decal.front(m,[[s*.32,.14],[s*.92,.17],[s*.92,.42],[s*.60,.44],[s*.34,.36]],'trim',blk,.0016);decal.front(m,[[s*.35,.17],[s*.89,.19],[s*.89,.40],[s*.60,.42],[s*.37,.35]],'grille','#0a0b0d',.0024);
     for(let r=0;r<4;r++)for(let k=0;k<8;k++){const x=s*(.40+k*.065+(r%2)*.03),y=.21+r*.05;if(Math.abs(x)<.87)decal.front(m,ellipse(x,y,.018,.018,6),'trim','#22262b',.0030);}
     decal.front(m,[[s*.62,.58],[s*.90,.62],[s*.92,.74],[s*.88,.74],[s*.86,.645],[s*.62,.605]],'head','#f2f8ff',.0030);
     decal.front(m,[[s*.66,.52],[s*.84,.54],[s*.84,.56],[s*.66,.54]],'head','#f2f8ff',.0030);}
    decal.front(m,[[-.96,.08],[.96,.08],[.94,.14],[-.94,.14]],'accent',red,.0020);
    box(m,0,.07,half-.16,1.70,.02,.20,'trim',blk);
    // Rear: lamp-fin array, centre plate, red accents, diffuser with four exhausts, wing.
    decal.rear(m,[[-1.0,.58],[1.0,.58],[.98,.84],[-.98,.84]],'trim','#0e0f12',.0016);
    for(const s of [-1,1])for(let r=0;r<3;r++)for(let k=0;k<9;k++){const x=s*(.40+k*.065),y=.66+r*.05,w=.05-Math.abs(r-1)*.01;decal.rear(m,[[x-w/2,y],[x+w/2,y],[x+w/2,y+.025],[x-w/2,y+.025]],'tail',undefined,.0030);}
    decal.rear(m,[[-.30,.64],[.30,.64],[.30,.78],[-.30,.78]],'trim','#22262b',.0026);
    for(const s of [-1,1])decal.rear(m,[[s*.62,.46],[s*.98,.52],[s*.98,.56],[s*.60,.52]],'accent',red,.0026);
    decal.rear(m,[[-1.02,.10],[1.02,.10],[.98,.46],[.40,.48],[-.40,.48],[-.98,.46]],'trim',blk,.0014);
    for(const x of [-.75,-.5,-.28,.28,.5,.75])panel(m,[[x,.10,-half+.40],[x,.10,-half-.06],[x,.42,-half-.06],[x,.14,-half+.40]],.016,'trim');
    decal.rear(m,roundRect(0,.30,.52,.12,.02),'metal','#a9b0b6',.0026);for(const x of [-.18,-.06,.06,.18])decal.rear(m,roundRect(x,.30,.10,.08,.015),'grille','#06080a',.0034);
    const yw=topY(sec,-half+.35,0)+.12;wing2(m,{span:1.0,chord:.36,z:-half+.48,y:yw,thick:.04,col:blk,gurney:red,plates:{above:.04,below:.10,col:blk},mounts:[-.22,.22],swan:true,mountZ:-half+.55,mountCol:blk,base:(x,z)=>topY(sec,z,x)});
   }},E.base,E,detail);
  return m;};
}
