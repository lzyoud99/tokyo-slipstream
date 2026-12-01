const FLEET={};
/* ------------------------------ Mercedes-AMG GT 63 PRO (C192) -------------- */
{
 const P={tipF:12,tipR:765,axF:155,axR:622,ground:222,roofY:17,
  top:[[12,150],[18,128],[30,115],[60,106],[100,100],[160,93],[220,88],[280,84],[300,81],[340,58],[380,33],[410,22],[450,17],[500,20],[540,28],[580,42],[620,56],[660,66],[700,74],[730,81],[755,92],[765,112]],
  belt:[[300,80],[340,76],[400,72],[500,67],[560,61],[610,54],[660,66]],
  shoulder:[[12,142],[40,113],[100,105],[160,99],[220,93],[300,86],[400,80],[500,76],[600,73],[650,76],[700,80],[740,90],[765,106]],
  ws:300,roofF:392,roofR:545,rw:700,
  dlo:[[318,79],[352,52],[386,30],[440,22],[520,25],[572,36],[612,50],[582,59],[520,65],[400,71],[340,77]],
  glass:[[[346,73],[388,36],[440,28],[505,30],[511,67]],[[521,31],[566,40],[600,51],[574,57],[522,63]]]};
 const D={L:4.54,H:1.354,wb:2.70,Wf:.965,Wr:.992,waist:.03,roof:.53,aBase:.70,cBase:.55,beltIn:.19,crestIn:.10,crestInH:.08,hood:.62,floor:.13,sill:.15,noseBottom:.14,tailBottom:.24,
  yw:[[-2.3,.62],[-1.35,.62],[0,.52],[1.35,.52],[2.3,.45]],fr:.50,rr:.45,tipF:.62,tipR:.72,wheels:[{R:.355},{R:.36}],archGap:.045,cabBlend:.06};
 const S=fleetSpec(P,D),G=autoGlass(S,P,D);
 const AMG_WHEEL={spokes:5,twin:true,twinGap:.11,twinSpread:.05,spokeW:[.015,.011],spokeD:.034,dish:.045,hub:.068,barrel:'#16191c',spoke:'#1d2024',face:'#2f343a',caliper:'#c9c9c9',cap:'#c6ccd1',lip:'#262a2f'};
 FLEET.amg=(paint,ed,detail)=>buildGenerated({id:'amg',name:C.amg.name,cabin:'amg',w:1.984,h:1.354,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:.355,width:.295,rim:.2667,x:.835,disc:.21,caliperA:-PI/2-.3},{R:.36,width:.305,rim:.2667,x:.845,disc:.19,caliperA:PI/2+.3}],wheelStyle:AMG_WHEEL,
  details:c=>{const {m,sec,half,detail,dark,frame,carbon}=c,sp=p=>sidePx(S,p);
   for(const s of [-1,1]){
    // Shut lines, door handle, the diagonal wing vent and the side sill.
    surfaceLine(m,[[s*3,.90,.88],[s*3,.55,.92],[s*3,.25,.86]],.006,'seam','#2c343b',0,.001);
    surfaceLine(m,[[s*3,.95,-.52],[s*3,.55,-.56],[s*3,.22,-.48]],.006,'seam','#2c343b',0,.001);
    decal.side(m,s,[[-.12,.80],[-.32,.80],[-.32,.818],[-.12,.818]],'metal','#8b949b',.0014);
    decal.side(m,s,sp([[242,118],[256,116],[282,172],[276,178]]),'grille',dark,.0034);
    decal.side(m,s,[[.95,.11],[-.92,.11],[-.92,.17],[.95,.17]],'trim',carbon,.0012);
    doorMirror(m,s,[s*sideX(sec,.38,.90),.90,.38],{reach:.12,w:.20,h:.10,lift:.05,stalk:frame});
    if(ed){ // Orange Pulse: lower graphic sweeping back from the nose, ruled with dark lines.
     decal.side(m,s,sp([[12,120],[40,112],[110,104],[300,108],[560,156],[560,205],[12,205]]),'accent',ed.accent,.0016);
     for(let j=0;j<10;j++){const y0=114+j*9,y1=y0+44+j*3;surfaceLine(m,[[s*3,S.map.yy(y0),S.map.zx(60+j*4)],[s*3,S.map.yy(y1),S.map.zx(520+j*4)]],.004,'accent','#2a1a14',0,.0024);}
     decal.top(m,[[-.62,half-.02],[.62,half-.02],[.55,half-.45],[-.55,half-.45]],'accent',ed.accent,.0014);
    }
   }
   // Hood power domes.
   for(const s of [-1,1])surfaceLine(m,[[s*.30,3,.95],[s*.32,3,1.6],[s*.30,3,2.05]],.006,'seam','#2c343b',1,.0012);
   // Front: tall Panamericana grille (wider at the base), star, swept lamps, deep corner intakes.
   decal.front(m,[[-.58,.22],[.58,.22],[.60,.30],[.52,.62],[-.52,.62],[-.60,.30]],'trim',frame,.0012);
   decal.front(m,[[-.54,.25],[.54,.25],[.56,.31],[.49,.595],[-.49,.595],[-.56,.31]],'grille',dark,.0018);
   for(let j=0;j<17;j++){const u=-1+j/8,x0=u*.52,x1=u*.46;decal.front(m,[[x0-.007,.27],[x0+.007,.27],[x1+.007,.585],[x1-.007,.585]],'metal','#b8c0c6',.0026);}
   decal.front(m,ellipse(0,.44,.075,.075,24),'metal','#cfd5d9',.0032);decal.front(m,ellipse(0,.44,.06,.06,24),'grille','#15191c',.0036);
   for(const a of [PI/2,PI/2+2*PI/3,PI/2+4*PI/3])decal.front(m,[[Math.cos(a)*.058,.44+Math.sin(a)*.058],[Math.cos(a+1.4)*.012,.44+Math.sin(a+1.4)*.012],[Math.cos(a-1.4)*.012,.44+Math.sin(a-1.4)*.012]],'metal','#cfd5d9',.004);
   decal.front(m,[[-.94,.09],[.94,.09],[.92,.15],[-.92,.15]],'trim',carbon,.0014);
   for(const s of [-1,1]){
    decal.front(m,[[s*.50,.60],[s*.62,.585],[s*.92,.645],[s*.93,.70],[s*.62,.665],[s*.50,.64]].map(p=>p),'trim',frame,.0016);
    decal.front(m,[[s*.53,.605],[s*.63,.595],[s*.90,.65],[s*.905,.685],[s*.63,.65],[s*.53,.625]],'glass','#2a3a47',.0024);
    decal.front(m,[[s*.53,.62],[s*.63,.645],[s*.905,.68],[s*.905,.69],[s*.63,.657],[s*.53,.632]],'head','#f2f8ff',.0032);
    decal.front(m,[[s*.62,.16],[s*.93,.20],[s*.93,.54],[s*.68,.53],[s*.62,.42]],'trim',frame,.0016);
    decal.front(m,[[s*.65,.185],[s*.905,.215],[s*.905,.515],[s*.70,.505],[s*.65,.41]],'grille',dark,.0022);
    for(const y of [.30,.40])decal.front(m,[[s*.66,y],[s*.90,y+.01],[s*.90,y+.025],[s*.66,y+.015]],'trim','#2b3239',.0030);
   }
   // Rear: slim wrap-round lamps, pop-up spoiler, diffuser with quad trapezoid tips.
   for(const s of [-1,1]){decal.rear(m,[[s*.42,.82],[s*.95,.80],[s*.93,.86],[s*.44,.87]],'trim',frame,.0016);decal.rear(m,[[s*.45,.832],[s*.92,.814],[s*.91,.848],[s*.46,.857]],'tail',undefined,.0028);
    for(const x of [.52,.70])decal.rear(m,roundRect(s*x,.30,.15,.08,.03),'metal','#a7afb5',.0026),decal.rear(m,roundRect(s*x,.30,.12,.055,.02),'grille','#06080a',.0032);}
   decal.rear(m,[[-.95,.18],[.95,.18],[.92,.40],[-.92,.40]],'trim',carbon,.0014);
   decal.rear(m,[[-.22,.48],[.22,.48],[.22,.595],[-.22,.595]],'plate','#e2e3dc',.0016);
   rearWing(m,{span:.62,z0:-half+.02,z1:-half+.22,y:topY(sec,-half+.15,0)+.06,t:.02,col:ed?ed.accent:'#16191d',posts:[-.3,.3],base:(x,z)=>topY(sec,z,x),plate:null});
   box(m,0,.09,half-.16,1.30,.02,.16,'trim',carbon);
  }},paint,ed,detail);
}
// Generic glass from a metre-profile spec.
const glassM=(S,D)=>autoGlass(S,S.P,D);
const W5={spokes:5,twin:true,twinGap:.11,twinSpread:.05,spokeW:[.015,.011],spokeD:.034,dish:.045,hub:.068,barrel:'#16191c',spoke:'#24282d',face:'#c3c8cc',caliper:'#c3202b',cap:'#2b3036',lip:'#c9ced2'};
const W10={spokes:10,twin:false,spokeW:[.013,.010],spokeD:.03,dish:.035,hub:.062,barrel:'#16191c',spoke:'#22262b',face:'#3a4047',caliper:'#3a4047',cap:'#2b3036',lip:'#4a5157'};
/* ------------------------------ Lamborghini Revuelto --------------------------
 * 4947 x 2033 x 1160 mm, wb 2779 (built 4% short: 4.75 m). Cab-forward wedge,
 * Y lamps front and rear, hexagonal centre exhaust, open engine cover.        */
{
 const D={angular:true,archShape:'hex',counts:[2,1,1,1,1,2,1,2],L:4.75,H:1.16,wb:2.779,Wf:.98,Wr:1.016,waist:.08,roof:.48,aBase:.74,cBase:.50,beltIn:.24,crestIn:.08,crestInH:.07,hood:.55,floor:.11,sill:.14,noseBottom:.11,tailBottom:.20,yw:.55,fr:.55,rr:.35,tipF:.50,tipR:.78,wheels:[{R:.347},{R:.374}],archGap:.04,roofDrop:.04};
 const PM={fOH:.95,top:[[0,.40],[.05,.50],[.25,.60],[.55,.68],[.85,.74],[1.10,.80],[1.25,.83],[1.6,1.0],[1.9,1.10],[2.2,1.155],[2.5,1.16],[2.8,1.11],[3.1,1.04],[3.5,1.0],[3.9,.97],[4.3,.95],[4.6,.92],[4.75,.80]],
  belt:[[1.25,.83],[1.6,.83],[2.0,.85],[2.6,.89],[2.95,.95]],shoulder:[[0,.42],[.3,.60],[.95,.72],[1.3,.79],[1.8,.80],[2.6,.83],[3.2,.92],[3.8,.95],[4.4,.93],[4.75,.80]],
  ws:1.25,roofF:1.95,roofR:2.75,rw:3.0,dlo:[[1.32,.84],[1.62,1.0],[1.95,1.11],[2.45,1.13],[2.85,1.04],[2.95,.95],[2.5,.88],[1.9,.85]],glass:[[[1.40,.86],[1.66,1.0],[1.97,1.09],[2.43,1.11],[2.80,1.03],[2.86,.96],[2.4,.90],[1.9,.87]]]};
 const S=fleetSpecM(PM,D),G=glassM(S,D);G.rearGlass=null;
 FLEET.revuelto=(paint,ed,detail)=>buildGenerated({id:'revuelto',name:C.revuelto.name,cabin:'lambo',w:2.033,h:1.16,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:.347,width:.265,rim:.254,x:.85,disc:.21,caliperA:-PI/2-.3},{R:.374,width:.345,rim:.2667,x:.84,disc:.20,caliperA:PI/2+.3}],wheelStyle:{...W5,face:'#30353b',spoke:'#1b1e22',caliper:ed?ed.accent:'#e2a21d'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c,acc=ed?ed.accent:'#e2a21d';
   stdBody(c,{cuts:[1.0],mirror:[1.15,.84,.14,.17,.09],sill:[zF-.42,zR+.45,.10,.16]});
   // Side: the big intake ahead of the rear wheel and the door scoop.
   sides(m,[[zR+.80,.84],[zR+.46,.85],[zR+.48,.56],[zR+.82,.66]],'grille',dark,.004);
   sides(m,[[zR+1.2,.70],[zR+.98,.72],[zR+1.02,.56]],'grille',dark,.004);
   if(ed){sides(m,[[half-.3,.36],[zR+.2,.46],[zR+.2,.52],[half-.3,.42]],'accent',ed.accent,.0024);sides(m,[[half-.3,.31],[zR+.2,.40],[zR+.2,.43],[half-.3,.34]],'accent',ed.second,.0024);decal.top(m,[[-.05,half],[.05,half],[.05,zR],[-.05,zR]],'accent',ed.accent,.0016);}
   // Front: Y lamps, three intakes, splitter.
   pairF(m,[[.46,.47],[.95,.44],[.95,.57],[.46,.60]],'glass','#1d2833',.0016);
   pairF(m,[[.48,.565],[.93,.53],[.93,.548],[.48,.583]],'head','#f2f8ff',.0026);
   pairF(m,[[.60,.555],[.68,.46],[.70,.468],[.625,.562]],'head','#f2f8ff',.0026);
   pairF(m,[[.36,.13],[.96,.15],[.96,.40],[.56,.42],[.40,.30]],'grille',dark,.0016);
   decal.front(m,[[-.30,.13],[.30,.13],[.24,.27],[-.24,.27]],'grille',dark,.0016);
   for(const s of [-1,1])surfaceLine(m,[[s*.25,3,half-.05],[s*.35,3,half-.5],[s*.42,3,zF-.4]],.006,'seam','#2c343b',1,.0012);
   box(m,0,.08,half-.14,1.5,.02,.16,'trim',carbon);
   // Rear: Y tail lamps, hexagonal exhaust, louvred engine cover, giant diffuser.
   pairR(m,[[.50,.74],[.98,.70],[.98,.72],[.50,.762]],'tail',undefined,.0026);
   pairR(m,[[.62,.735],[.72,.62],[.74,.63],[.645,.745]],'tail',undefined,.0026);
   pairR(m,[[.50,.64],[.98,.62],[.98,.77],[.50,.79]],'trim','#0f1317',.0014);
   decal.rear(m,[[-.98,.11],[.98,.11],[.90,.42],[-.90,.42]],'trim',carbon,.0014);
   decal.rear(m,[[-.16,.44],[.16,.44],[.20,.50],[.16,.56],[-.16,.56],[-.20,.50]],'metal','#a7afb5',.0024);decal.rear(m,[[-.12,.46],[.12,.46],[.15,.50],[.12,.54],[-.12,.54],[-.15,.50]],'grille','#06080a',.003);
   decal.top(m,[[-.48,zR+.95],[.48,zR+.95],[.46,-half+.25],[-.46,-half+.25]],'trim','#0f1317',.0016);
   for(let j=0;j<10;j++){const z=zR+.85-j*.085;decal.top(m,[[-.44,z],[.44,z],[.44,z-.03],[-.44,z-.03]],'metal','#3a434b',.0026);}
   rearWing(m,{span:.80,z0:-half+.04,z1:-half+.24,y:topY(sec,-half+.15,0)+.035,t:.018,col:paintOr(ed,'#202429'),posts:[],base:(x,z)=>topY(sec,z,x),plate:null});
  }},paint,ed,detail);
}
function paintOr(ed,c){return ed?ed.accent:c;}
/* ------------------------------ Nissan GT-R Nismo (R35) -----------------------
 * 4690 x 1895 x 1370 mm, wb 2780 (built 4.50 m). Squat 2+2, quad round lamps,
 * carbon Nismo wing, red lip, fender gills.                                     */
{
 const D={L:4.50,H:1.37,wb:2.78,Wf:.93,Wr:.948,waist:.02,roof:.55,aBase:.72,cBase:.56,beltIn:.17,crestIn:.09,hood:.62,floor:.13,sill:.17,noseBottom:.14,tailBottom:.26,yw:.55,fr:.45,rr:.35,tipF:.62,tipR:.80,wheels:[{R:.343},{R:.354}],archGap:.045};
 const PM={fOH:.93,top:[[0,.50],[.05,.62],[.25,.72],[.6,.78],[.95,.82],[1.30,.86],[1.38,.875],[1.6,1.05],[1.9,1.25],[2.2,1.35],[2.5,1.37],[2.8,1.36],[3.1,1.28],[3.4,1.15],[3.65,1.03],[3.9,1.0],[4.2,.98],[4.4,.95],[4.5,.80]],
  belt:[[1.38,.88],[2.0,.90],[3.0,.95],[3.5,1.0]],shoulder:[[0,.52],[.3,.72],[.93,.80],[1.4,.85],[2.5,.88],[3.7,.92],[4.2,.93],[4.5,.80]],ws:1.38,roofF:2.05,roofR:3.0,rw:3.65,
  dlo:[[1.42,.90],[1.75,1.12],[2.05,1.29],[2.55,1.32],[3.0,1.28],[3.35,1.12],[3.45,1.00],[3.1,.96],[2.3,.93]],glass:[[[1.50,.92],[1.80,1.12],[2.08,1.26],[2.75,1.28],[2.78,.95]],[[2.85,1.27],[3.0,1.24],[3.30,1.10],[3.36,1.00],[2.85,.96]]]};
 const S=fleetSpecM(PM,D),G=glassM(S,D);
 FLEET.gtr=(paint,ed,detail)=>buildGenerated({id:'gtr',name:C.gtr.name,cabin:'gtr',w:1.895,h:1.37,spec:S,paint,...G,
  wheels:[{R:.343,width:.255,rim:.254,x:.79,disc:.20,caliperA:-PI/2-.3},{R:.354,width:.285,rim:.254,x:.80,disc:.19,caliperA:PI/2+.3}],wheelStyle:{...W10,spoke:'#1d2024',face:'#3b4148',caliper:'#c6202d'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c;
   stdBody(c,{cuts:[zF-.48,zR+.62],handle:[zR+.95,.84],mirror:[zF-.42,.93,.13,.19,.10],sill:[zF-.42,zR+.42,.12,.19]});
   sides(m,[[zF-.42,.70],[zF-.50,.68],[zF-.55,.48],[zF-.46,.50]],'grille',dark,.0018);
   sides(m,[[half-.15,.16],[zF-.42,.16],[zF-.42,.185],[half-.15,.185]],'accent','#c6202d',.0022);
   pairF(m,[[.50,.60],[.90,.57],[.88,.69],[.56,.71]],'trim',frame,.0016);pairF(m,[[.54,.615],[.87,.59],[.85,.67],[.58,.69]],'glass','#2a3a47',.0024);
   pairF(m,[[.56,.62],[.84,.60],[.84,.613],[.56,.633]],'head','#f2f8ff',.003);pairF(m,[[.62,.64],[.66,.67],[.70,.64],[.74,.67]].map(([x,y])=>[x,y]).concat([[.74,.655],[.70,.625],[.66,.655],[.62,.625]]),'head','#f2f8ff',.0032);
   decal.front(m,[[-.42,.28],[.42,.28],[.50,.58],[-.50,.58]],'trim',frame,.0014);decal.front(m,[[-.39,.30],[.39,.30],[.46,.56],[-.46,.56]],'grille',dark,.002);
   for(let j=0;j<5;j++)decal.front(m,[[-.42,.33+j*.05],[.42,.33+j*.05],[.42,.34+j*.05],[-.42,.34+j*.05]],'metal','#59626a',.0026);
   pairF(m,[[.55,.14],[.92,.16],[.90,.40],[.62,.36]],'grille',dark,.0018);
   decal.front(m,[[-.90,.10],[.90,.10],[.88,.13],[-.88,.13]],'accent','#c6202d',.0018);
   box(m,0,.09,half-.13,1.5,.02,.16,'trim',carbon);
   for(const s of [-1,1])for(const x of [.58,.78]){decal.rear(m,ellipse(s*x,.86,.075,.075,24),'trim',frame,.0016);decal.rear(m,ellipse(s*x,.86,.062,.062,24),'tail',undefined,.0026);decal.rear(m,ellipse(s*x,.86,.028,.028,16),'tail','#ff8a8a',.0032);}
   decal.rear(m,[[-.92,.18],[.92,.18],[.88,.42],[-.88,.42]],'trim',carbon,.0014);decal.rear(m,[[-.22,.52],[.22,.52],[.22,.635],[-.22,.635]],'plate','#e2e3dc',.0016);
   for(const s of [-1,1])for(const x of [.62,.77])exhaustTip(m,s*x,.30,-half+.03,.055,.10,detail,'#8c7f73');
   rearWing(m,{span:.80,z0:-half+.06,z1:-half+.40,y:1.17,t:.03,col:carbon,posts:[-.36,.36],base:(x,z)=>topY(sec,z,x),plate:carbon});
  }},paint,ed,detail);
}
/* ------------------------------ Nissan Skyline GT-R R34 (Bayside edition) ----
 * 4600 x 1785 x 1360 mm, wb 2665 (built 4.42 m). Boxy three-box coupe,
 * four big round tail lamps, trunk wing, Bayside paint with blue stripes.      */
{
 const D={L:4.42,H:1.36,wb:2.665,Wf:.89,Wr:.892,waist:0,roof:.58,aBase:.72,cBase:.62,beltIn:.13,crestIn:.06,hood:.66,floor:.13,sill:.17,noseBottom:.14,tailBottom:.26,yw:.55,fr:.30,rr:.25,tipF:.74,tipR:.86,wheels:[{R:.327},{R:.327}],archGap:.04};
 const PM={fOH:.95,top:[[0,.55],[.05,.66],[.3,.74],[.95,.80],[1.35,.84],[1.42,.86],[1.7,1.05],[1.98,1.30],[2.3,1.36],[2.8,1.35],[3.1,1.28],[3.35,1.10],[3.55,.98],[3.9,.97],[4.3,.95],[4.42,.85]],
  belt:[[1.42,.86],[2.4,.88],[3.3,.92]],shoulder:[[0,.58],[.3,.74],[1.0,.80],[2.4,.85],[3.6,.90],[4.3,.92],[4.42,.85]],ws:1.42,roofF:2.0,roofR:2.95,rw:3.55,
  dlo:[[1.48,.88],[1.80,1.10],[2.02,1.30],[2.9,1.30],[3.25,1.10],[3.35,.94],[2.4,.90]],glass:[[[1.55,.90],[1.85,1.10],[2.05,1.27],[2.55,1.27],[2.55,.92]],[[2.62,1.27],[2.88,1.27],[3.2,1.08],[3.27,.95],[2.62,.93]]]};
 const S=fleetSpecM(PM,D),G=glassM(S,D);
 FLEET.r34=(paint,ed,detail)=>buildGenerated({id:'gtr',variantId:'r34',name:'Nissan Skyline GT-R R34',cabin:'r34',w:1.785,h:1.36,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:.327,width:.245,rim:.2286,x:.74,disc:.17,caliperA:-PI/2-.3},{R:.327,width:.245,rim:.2286,x:.745,disc:.16,caliperA:PI/2+.3}],wheelStyle:{...W5,twin:false,spokes:6,spoke:'#c9cdd1',face:'#e4e7ea',barrel:'#2b3036',caliper:'#c9a227',lip:'#d6dadd'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c,blue=ed?ed.accent:'#174e9b';
   stdBody(c,{cuts:[zF-.45,zR+.60],handle:[zR+.98,.84],mirror:[zF-.40,.92,.12,.17,.09],sill:[zF-.40,zR+.40,.12,.19]});
   // R34 face: wedge lamps with the angled inner edge, slim upper grille, big lower
   // mouth with the brake ducts, hood NACA vent and the front lip.
   pairF(m,[[.42,.58],[.86,.57],[.86,.70],[.50,.70]],'trim',frame,.0016);pairF(m,[[.46,.59],[.84,.585],[.84,.685],[.52,.685]],'glass','#2a3a47',.0024);
   pairF(m,roundRect(.60,.635,.10,.07,.03),'head','#f2f8ff',.003);pairF(m,roundRect(.75,.635,.10,.07,.03),'head','#f2f8ff',.003);
   decal.front(m,[[-.40,.58],[.40,.58],[.38,.67],[-.38,.67]],'grille',dark,.0018);decal.front(m,ellipse(0,.625,.05,.03,16),'metal','#c9cfd3',.0026);
   decal.front(m,[[-.62,.18],[.62,.18],[.66,.48],[-.66,.48]],'trim',frame,.0016);decal.front(m,[[-.58,.20],[.58,.20],[.62,.46],[-.62,.46]],'grille',dark,.0022);
   for(let j=0;j<4;j++)decal.front(m,[[-.58,.25+j*.055],[.58,.25+j*.055],[.58,.26+j*.055],[-.58,.26+j*.055]],'trim','#262c32',.003);
   pairF(m,[[.70,.20],[.86,.22],[.86,.40],[.72,.40]],'grille',dark,.0022);
   decal.front(m,[[-.20,.30],[.20,.30],[.20,.40],[-.20,.40]],'plate','#e2e3dc',.0034);
   decal.front(m,[[-.84,.11],[.84,.11],[.82,.16],[-.82,.16]],'trim',carbon,.0016);
   decal.top(m,[[-.12,zF+.20],[.12,zF+.20],[.08,zF-.12],[-.08,zF-.12]],'grille',dark,.0022);
   for(const s of [-1,1])for(const x of [.52,.72]){decal.rear(m,ellipse(s*x,.80,.088,.088,24),'trim',frame,.0016);decal.rear(m,ellipse(s*x,.80,.075,.075,24),'tail',undefined,.0026);decal.rear(m,ellipse(s*x,.80,.034,.034,16),'tail','#ff8a8a',.0032);}
   decal.rear(m,[[-.22,.50],[.22,.50],[.22,.615],[-.22,.615]],'plate','#e2e3dc',.0016);decal.rear(m,[[-.88,.18],[.88,.18],[.86,.36],[-.86,.36]],'trim',carbon,.0014);
   exhaustTip(m,-.55,.28,-half+.03,.06,.10,detail);
   rearWing(m,{span:.78,z0:-half+.05,z1:-half+.30,y:1.08,t:.025,col:ed?ed.base:'#d9dfe3',postCol:'#20242a',posts:[-.55,.55],base:(x,z)=>topY(sec,z,x),plate:'#20242a'});
  }},paint,ed,detail);
}
/* ------------------------------ Toyota GR Supra A90 Final Edition -------------
 * 4379 x 1854 x 1292 mm, wb 2470 (built 4.20 m). Double-bubble roof, long
 * hood, ducktail, Final Edition swan-neck carbon wing.                          */
{
 const D={L:4.20,H:1.292,wb:2.47,Wf:.91,Wr:.927,waist:.06,roof:.50,aBase:.70,cBase:.52,beltIn:.22,crestIn:.09,hood:.58,floor:.12,sill:.15,noseBottom:.13,tailBottom:.25,yw:.5,fr:.5,rr:.4,tipF:.55,tipR:.72,wheels:[{R:.33},{R:.338}],archGap:.04};
 const PM={fOH:.93,top:[[0,.48],[.05,.60],[.3,.70],[.6,.76],[.93,.80],[1.25,.84],[1.35,.86],[1.6,1.05],[1.85,1.22],[2.15,1.29],[2.45,1.285],[2.75,1.22],[3.0,1.10],[3.3,.98],[3.6,.94],[3.95,.95],[4.1,.93],[4.2,.80]],
  belt:[[1.35,.86],[2.0,.88],[2.8,.92],[3.2,.95]],shoulder:[[0,.50],[.3,.70],[.93,.79],[1.4,.84],[2.2,.85],[2.9,.88],[3.3,.92],[3.9,.94],[4.2,.80]],ws:1.35,roofF:1.9,roofR:2.75,rw:3.3,
  dlo:[[1.42,.87],[1.75,1.08],[2.0,1.23],[2.5,1.24],[2.9,1.12],[3.18,.96],[2.6,.92],[2.0,.89]],glass:[[[1.50,.89],[1.80,1.08],[2.02,1.20],[2.45,1.21],[2.48,.91]],[[2.55,1.20],[2.85,1.10],[3.08,.97],[2.56,.93]]]};
 const S=fleetSpecM(PM,D),G=glassM(S,D);
 FLEET.supra=(paint,ed,detail)=>buildGenerated({id:'supra',name:C.supra.name,cabin:'supra',w:1.865,h:1.292,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:.33,width:.255,rim:.2413,x:.78,disc:.19,caliperA:-PI/2-.3},{R:.338,width:.275,rim:.2413,x:.79,disc:.18,caliperA:PI/2+.3}],wheelStyle:{...W10,spokes:5,twin:true,twinGap:.10,twinSpread:.06,spoke:'#1b1e22',face:'#2e3339',caliper:'#c3202b'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c;
   stdBody(c,{cuts:[zF-.42,zR+.58],handle:[zR+.92,.83],mirror:[zF-.38,.90,.12,.18,.09],sill:[zF-.40,zR+.40,.11,.17]});
   sides(m,[[zR+.70,.62],[zR+.45,.66],[zR+.47,.50]],'grille',dark,.0018);
   if(ed){sides(m,[[half-.2,.30],[.4,.55],[-.6,.30]],'accent',ed.accent,.0022);sides(m,[[.6,.70],[-.2,.82],[-1.2,.60],[-.4,.55]],'accent',ed.second,.0024);sides(m,[[-.8,.40],[-1.6,.70],[-1.9,.45]],'accent',ed.accent,.0022);decal.top(m,[[-.1,half-.1],[.25,half-.1],[.05,.4],[-.25,.4]],'accent',ed.second,.0016);}
   for(const s of [-1,1])decal.top(m,[[s*.18,zF+.15],[s*.40,zF+.10],[s*.40,zF+.20],[s*.20,zF+.24]],'grille',dark,.0018);
   pairF(m,[[.46,.55],[.86,.52],[.84,.61],[.52,.63]],'trim',frame,.0016);pairF(m,[[.50,.56],[.83,.535],[.81,.60],[.54,.62]],'glass','#2a3a47',.0024);
   for(let j=0;j<3;j++)pairF(m,roundRect(.58+j*.08,.575,.05,.03,.01),'head','#f2f8ff',.003);
   decal.front(m,[[-.44,.16],[.44,.16],[.38,.42],[-.38,.42]],'grille',dark,.0016);pairF(m,[[.55,.18],[.84,.20],[.80,.38],[.58,.36]],'grille',dark,.0018);
   decal.front(m,[[-.18,.30],[.18,.30],[.18,.39],[-.18,.39]],'plate','#e2e3dc',.0024);box(m,0,.09,half-.12,1.4,.02,.15,'trim',carbon);
   pairR(m,[[.42,.80],[.90,.78],[.88,.86],[.44,.87]],'trim',frame,.0016);pairR(m,[[.45,.81],[.87,.795],[.86,.845],[.46,.855]],'tail',undefined,.0028);
   decal.rear(m,[[-.90,.18],[.90,.18],[.86,.40],[-.86,.40]],'trim',carbon,.0014);decal.rear(m,[[-.20,.48],[.20,.48],[.20,.59],[-.20,.59]],'plate','#e2e3dc',.0016);
   for(const s of [-1,1])exhaustTip(m,s*.30,.28,-half+.03,.06,.10,detail);
   rearWing(m,{span:.80,z0:-half+.02,z1:-half+.30,y:1.13,t:.03,col:carbon,posts:[-.42,.42],base:(x,z)=>topY(sec,z,x),plate:carbon});
  }},paint,ed,detail);
}
/* ------------------------------ Honda Civic Type R (FL5) ----------------------
 * 4594 x 1890 x 1407 mm, wb 2735 (built 4.41 m). Fastback hatch, hood scoop,
 * triple centre exhaust, wing on tall posts.                                     */
{
 const D={L:4.41,H:1.407,wb:2.735,Wf:.935,Wr:.945,waist:.02,roof:.58,aBase:.72,cBase:.58,beltIn:.17,crestIn:.09,hood:.62,floor:.13,sill:.16,noseBottom:.13,tailBottom:.30,yw:.58,fr:.5,rr:.2,tipF:.58,tipR:.86,wheels:[{R:.321},{R:.321}],archGap:.045};
 const PM={fOH:.98,top:[[0,.55],[.05,.66],[.3,.76],[.7,.84],[1.0,.88],[1.30,.93],[1.38,.95],[1.6,1.12],[1.9,1.32],[2.2,1.40],[2.6,1.407],[3.0,1.38],[3.4,1.28],[3.75,1.12],[3.85,1.06],[4.05,1.02],[4.28,1.0],[4.41,.82]],
  belt:[[1.38,.94],[2.2,.97],[3.2,1.02],[3.8,1.06]],shoulder:[[0,.58],[.3,.76],[1.0,.86],[2.0,.92],[3.0,.96],[3.9,.99],[4.41,.82]],ws:1.38,roofF:2.0,roofR:3.15,rw:3.85,
  dlo:[[1.45,.95],[1.78,1.18],[2.05,1.34],[2.9,1.35],[3.35,1.24],[3.70,1.08],[3.0,1.0],[2.2,.97]],glass:[[[1.52,.97],[1.82,1.18],[2.08,1.31],[2.55,1.32],[2.55,.99]],[[2.62,1.32],[2.95,1.31],[3.3,1.22],[3.58,1.08],[2.62,1.0]]]};
 const S=fleetSpecM(PM,D),G=glassM(S,D);
 FLEET.civic=(paint,ed,detail)=>buildGenerated({id:'civic',name:C.civic.name,cabin:'civic',w:1.89,h:1.407,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:.321,width:.265,rim:.2413,x:.80,disc:.19,caliperA:-PI/2-.3},{R:.321,width:.265,rim:.2413,x:.80,disc:.16,caliperA:PI/2+.3}],wheelStyle:{...W10,spokes:5,twin:true,twinGap:.09,twinSpread:.05,spoke:'#141619',face:'#2a2e33',caliper:'#c3202b'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c,red='#c3202b';
   stdBody(c,{cuts:[zF-.45,zR+.62],handle:[zR+.98,.88],mirror:[zF-.40,.96,.12,.18,.10],sill:[zF-.42,zR+.40,.12,.20]});
   sides(m,[[zF-.42,.20],[zR+.40,.20],[zR+.40,.215],[zF-.42,.215]],'accent',red,.0022);
   if(ed){for(let j=0;j<6;j++){const z0=.9-j*.36;sides(m,[[z0,.30],[z0-.18,.30],[z0-.09,.52]],'accent',j%2?ed.second:ed.accent,.0022);}sides(m,[[half-.2,.50],[-half+.3,.62],[-half+.3,.66],[half-.2,.54]],'accent',ed.accent,.0022);}
   decal.top(m,roundRect(0,zF+.10,.50,.20,.04),'grille',dark,.0018);
   pairF(m,[[.40,.66],[.90,.64],[.88,.73],[.44,.75]],'trim',frame,.0016);pairF(m,[[.44,.672],[.87,.652],[.85,.715],[.47,.735]],'glass','#2a3a47',.0024);pairF(m,[[.46,.68],[.84,.66],[.84,.672],[.46,.692]],'head','#f2f8ff',.003);
   decal.front(m,[[-.40,.62],[.40,.62],[.40,.70],[-.40,.70]],'grille',dark,.0018);
   decal.front(m,[[-.85,.16],[.85,.16],[.78,.46],[-.78,.46]],'grille',dark,.0016);for(let j=0;j<6;j++)decal.front(m,[[-.76,.20+j*.045],[.76,.20+j*.045],[.76,.21+j*.045],[-.76,.21+j*.045]],'trim','#262c33',.0024);
   decal.front(m,[[-.88,.11],[.88,.11],[.86,.15],[-.86,.15]],'accent',red,.0018);
   pairR(m,[[.38,.90],[.92,.88],[.90,.98],[.40,1.0]],'trim',frame,.0016);pairR(m,[[.42,.915],[.89,.895],[.88,.96],[.43,.98]],'tail',undefined,.0028);
   decal.rear(m,[[-.90,.24],[.90,.24],[.86,.48],[-.86,.48]],'trim',carbon,.0014);decal.rear(m,[[-.20,.58],[.20,.58],[.20,.69],[-.20,.69]],'plate','#e2e3dc',.0016);
   for(const x of [-.14,0,.14])exhaustTip(m,x,.32,-half+.03,x?.042:.05,.10,detail);
   rearWing(m,{span:.86,z0:-half+.05,z1:-half+.32,y:1.18,t:.03,col:'#16191d',posts:[-.55,.55],base:(x,z)=>topY(sec,z,x),plate:'#16191d'});
  }},paint,ed,detail);
}
/* ------------------------------ Audi RS Q8 -------------------------------------
 * 5012 x 1998 x 1694 mm, wb 2998 (built 4.81 m). Coupe-SUV roof, octagonal
 * Singleframe, full-width rear light bar, oval tips, roof rails.                */
{
 const PM=pxPM({x0:80,axF:203,axR:611,x1:738,ground:250,kv:1.694/212,fOH:.90,wb:2.998,rOH:.93},{
  top:[[80,205],[82,172],[86,138],[96,126],[140,115],[200,107],[250,100],[283,94],[300,81],[330,63],[360,51],[400,43],[450,38],[500,40],[550,44],[600,50],[640,56],[655,62],[680,80],[700,97],[720,104],[732,125],[737,170],[738,205]],
  belt:[[290,101],[450,103],[600,101],[690,99]],shoulder:[[82,142],[140,119],[200,113],[300,113],[450,113],[600,111],[700,109],[735,122]],
  ws:283,roofF:400,roofR:600,rw:698,dlo:[[300,97],[335,63],[380,47],[450,41],[600,52],[690,92],[690,100],[450,104],[300,104]],
  glass:[[[318,97],[340,66],[380,52],[436,47],[436,101]],[[448,47],[600,55],[675,88],[680,99],[448,101]]]});
 const D={L:4.828,H:1.694,wb:2.998,Wf:.985,Wr:.999,waist:.015,roof:.62,aBase:.76,cBase:.62,beltIn:.17,crestIn:.07,hood:.70,floor:.22,sill:.27,noseBottom:.25,tailBottom:.40,yw:.80,fr:.45,rr:.35,tipF:.70,tipR:.82,wheels:[{R:.396},{R:.396}],archGap:.05,cabBlend:.06};
 const S=fleetSpecM(PM,D),G=glassM(S,D);
 FLEET.rsq8=(paint,ed,detail)=>buildGenerated({id:'rsq8',name:C.rsq8.name,cabin:'audi',w:1.998,h:1.694,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:.396,width:.295,rim:.292,x:.84,disc:.23,caliperA:-PI/2-.3},{R:.396,width:.295,rim:.292,x:.845,disc:.21,caliperA:PI/2+.3}],wheelStyle:{...W10,spokes:5,twin:true,twinGap:.12,twinSpread:.05,spoke:'#1d2024',face:'#40464d',caliper:'#c3202b'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c,acc=ed?ed.accent:'#22262b';
   stdBody(c,{cuts:[zF-.48,zR+.65],handle:[zR+1.05,1.06],mirror:[zF-.42,1.17,.13,.21,.12],mirrorCol:ed?acc:undefined,sill:[zF-.45,zR+.45,.20,.34],sillCol:acc});
   for(const s of [-1,1]){const r=[];for(let j=0;j<=8;j++){const z=mix(.50,-1.05,j/8);r.push([s*.52,topY(sec,z,.52)+.012,z]);}for(let j=0;j<8;j++)beam(m,r[j],r[j+1],.014,'metal','#2b3036');for(const p of [r[0],r[8]])beam(m,p,[p[0],p[1]-.02,p[2]],.016,'trim',frame);}
   decal.front(m,[[-.44,.32],[.44,.32],[.54,.44],[.56,.74],[.48,.84],[-.48,.84],[-.56,.74],[-.54,.44]],'trim',frame,.0014);
   decal.front(m,[[-.41,.35],[.41,.35],[.51,.46],[.53,.73],[.46,.815],[-.46,.815],[-.53,.73],[-.51,.46]],'grille',dark,.002);
   for(let j=0;j<6;j++)for(let k=0;k<9;k++){const x=-.40+k*.10+(j%2)*.05,y=.42+j*.065;if(Math.abs(x)<.46)decal.front(m,[[x,y-.02],[x+.035,y],[x,y+.02],[x-.035,y]],'trim','#262c32',.0028);}
   decal.front(m,[[-.21,.40],[.21,.40],[.21,.50],[-.21,.50]],'plate','#e2e3dc',.0034);
   pairF(m,[[.54,.82],[.94,.84],[.93,.93],[.58,.90]],'trim',frame,.0016);pairF(m,[[.58,.835],[.91,.85],[.90,.915],[.61,.89]],'glass','#2a3a47',.0024);pairF(m,[[.60,.85],[.90,.86],[.90,.873],[.60,.863]],'head','#f2f8ff',.003);
   pairF(m,[[.62,.28],[.95,.30],[.95,.66],[.68,.64]],'trim',frame,.0016);pairF(m,[[.65,.30],[.93,.32],[.93,.63],[.70,.62]],'grille',dark,.0022);
   pairF(m,[[.66,.70],[.92,.71],[.92,.73],[.66,.72]],'head','#f2f8ff',.003);
   decal.front(m,[[-.95,.24],[.95,.24],[.93,.30],[-.93,.30]],'trim',carbon,.0014);
   decal.rear(m,[[-.92,1.06],[.92,1.06],[.90,1.12],[-.90,1.12]],'trim',frame,.0016);decal.rear(m,[[-.89,1.075],[.89,1.075],[.88,1.105],[-.88,1.105]],'tail',undefined,.0028);
   pairR(m,[[.62,1.0],[.94,.99],[.92,1.06],[.62,1.06]],'tail',undefined,.0026);
   decal.rear(m,[[-.95,.36],[.95,.36],[.92,.62],[-.92,.62]],'trim',carbon,.0014);decal.rear(m,[[-.22,.72],[.22,.72],[.22,.835],[-.22,.835]],'plate','#e2e3dc',.0016);
   pairR(m,roundRect(.62,.47,.24,.11,.05),'metal','#a7afb5',.0026);pairR(m,roundRect(.62,.47,.20,.08,.04),'grille','#06080a',.0032);
   rearWing(m,{span:.62,z0:-half+.42,z1:-half+.62,y:topY(sec,-half+.5,0)+.03,t:.016,col:paintOr(ed,'#22262b'),posts:[],base:(x,z)=>topY(sec,z,x),plate:null});
  }},paint,ed,detail);
}
/* ------------------------------ Mercedes-AMG G 63 --------------------------------
 * 4873 x 1984 x 1966 mm (incl. spare), wb 2890 (body built 4.47 m + spare).
 * Slab sides, flat glass, round lamps, wing-top indicators, side pipes, spare.  */
{
 const D={L:4.47,H:1.966,wb:2.89,Wf:.975,Wr:.975,waist:0,roof:.86,aBase:.88,cBase:.88,beltIn:.07,crestIn:.03,crestInH:.03,hood:.70,floor:.30,sill:.33,noseBottom:.32,tailBottom:.40,yw:.80,fr:.12,rr:.10,tipF:.93,tipR:.95,wheels:[{R:.39},{R:.39}],archGap:.07,endRound:.03,endRoundRear:.03,roofDrop:.02,noRearGlass:true};
 const PM={fOH:.78,top:[[0,1.06],[.04,1.12],[.3,1.15],[.78,1.17],[1.25,1.20],[1.40,1.23],[1.56,1.80],[1.66,1.95],[2.2,1.966],[3.6,1.966],[4.30,1.955],[4.42,1.93],[4.47,1.75]],
  belt:[[1.40,1.24],[4.40,1.26]],shoulder:[[0,1.08],[.3,1.15],[1.3,1.20],[4.4,1.24],[4.47,1.20]],ws:1.40,roofF:1.66,roofR:4.30,rw:4.42,
  dlo:[[1.50,1.27],[1.62,1.87],[4.27,1.87],[4.27,1.27]],glass:[[[1.56,1.29],[1.66,1.83],[2.35,1.83],[2.35,1.29]],[[2.45,1.29],[2.45,1.83],[3.40,1.83],[3.40,1.29]],[[3.50,1.29],[3.50,1.83],[4.20,1.83],[4.20,1.29]]]};
 const S=fleetSpecM(PM,D),G=glassM(S,D);
 FLEET.g63=(paint,ed,detail)=>buildGenerated({id:'g63',name:C.g63.name,cabin:'g63',w:1.984,h:1.966,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:.39,width:.275,rim:.254,x:.82,disc:.21,caliperA:-PI/2-.3},{R:.39,width:.275,rim:.254,x:.82,disc:.20,caliperA:PI/2+.3}],wheelStyle:{...W10,spokes:5,twin:true,twinGap:.10,twinSpread:.04,spoke:ed?ed.wheel:'#1d2024',face:ed?'#d8b25a':'#3a4047',caliper:'#c3202b'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c,acc=ed?ed.accent:'#22262b';
   stdBody(c,{cuts:[zF-.62,zR+1.40,zR+.42],cutTop:1.85,sillTop:.45,handle:[zR+1.52,1.16],mirror:[zF-.55,1.30,.12,.20,.14],mirrorCol:ed?acc:undefined});
   // Flared arches, protective strip, running boards and side exits.
   for(const s of [-1,1])for(const z of [zF,zR]){const pts=[],inn=[];for(let j=0;j<=14;j++){const a=-PI/2+j/14*PI;pts.push([z+Math.sin(a)*.50,.39+Math.cos(a)*.50]);inn.push([z+Math.sin(a)*.44,.39+Math.cos(a)*.44]);}decal.side(m,s,[...pts,...inn.reverse()],'trim',acc,.0018);}
   sides(m,[[half-.05,.98],[-half+.05,.98],[-half+.05,1.02],[half-.05,1.02]],'trim',acc,.0016);
   for(const s of [-1,1]){box(m,s*.88,.38,(zF+zR)/2,.14,.03,1.6,'trim',carbon);for(const dz of [-.04,.05])box(m,s*.93,.42,zR+.58+dz,.05,.05,.05,'metal','#a7afb5');}
   for(const s of [-1,1]){box(m,s*.72,1.20,half-.40,.12,.05,.14,'paint');box(m,s*.72,1.20,half-.335,.10,.03,.01,'head','#e8a43a');}
   // Front: big round lamps, Panamericana grille, bumper.
   for(const s of [-1,1]){decal.front(m,ellipse(s*.70,.96,.13,.13,28),'metal','#9aa4ab',.0016);decal.front(m,ellipse(s*.70,.96,.115,.115,28),'glass','#2a3a47',.0024);decal.front(m,ellipse(s*.70,.96,.085,.085,24).map(p=>p),'head','#f2f8ff',.0028);decal.front(m,ellipse(s*.70,.96,.06,.06,20),'glass','#3a4a57',.0034);decal.front(m,roundRect(s*.70,.80,.16,.04,.015),'head','#e8a43a',.0024);}
   decal.front(m,[[-.48,.82],[.48,.82],[.48,1.12],[-.48,1.12]],'grille',dark,.0018);for(let j=0;j<15;j++){const x=-.44+j*.063;decal.front(m,[[x-.008,.84],[x+.008,.84],[x+.008,1.10],[x-.008,1.10]],'metal','#b8c0c6',.0026);}
   decal.front(m,[[-.98,.34],[.98,.34],[.98,.72],[-.98,.72]],'trim',acc,.0014);pairF(m,roundRect(.62,.52,.36,.22,.03),'grille',dark,.0022);decal.front(m,[[-.21,.48],[.21,.48],[.21,.58],[-.21,.58]],'plate','#e2e3dc',.0024);
   // Rear: vertical lamps, door window, bumper and the spare wheel.
   decal.rear(m,[[-.70,1.30],[.70,1.30],[.70,1.84],[-.70,1.84]],'trim',frame,.0012);decal.rear(m,[[-.66,1.33],[.66,1.33],[.66,1.81],[-.66,1.81]],'glass',c.glass,.0022);
   pairR(m,roundRect(.86,1.06,.12,.32,.02),'tail',undefined,.0026);decal.rear(m,[[-.98,.36],[.98,.36],[.98,.66],[-.98,.66]],'trim',acc,.0014);
   {const z0=-half;revolve(m,0,0,0,[[0,.37],[-.01,.38],[-.20,.38],[-.21,.37],[-.21,.26],[0,.26]],detail===0?12:28,'rubber','#1d2125');let p=m.parts[m.parts.length-1];for(const v of p.v){const X=v[0];v[0]=v[1]*0+v[2]+.0;v[2]=z0+X;v[1]=1.12+v[1];}orientSolid(p);
    revolve(m,0,0,0,[[0,.26],[-.02,.27],[-.20,.27],[-.21,.0001],[-.02,.0001]],detail===0?10:24,'paint',undefined);p=m.parts[m.parts.length-1];for(const v of p.v){const X=v[0];v[0]=v[2];v[2]=z0+X;v[1]=1.12+v[1];}orientSolid(p);}
  }},paint,ed,detail);
}
/* ------------------------------ Corvette C8 Stingray -----------------------------
 * 4630 x 1934 x 1234 mm, wb 2722 (built 4.445 m). Keeps the pointed nose; big side
 * intakes, angular lamps, quad square tips at the outer corners.                 */
{
 const D={angular:true,archShape:'hex',counts:[2,1,1,1,1,2,1,2],L:4.445,H:1.234,wb:2.722,Wf:.93,Wr:.967,waist:.07,roof:.50,aBase:.72,cBase:.50,beltIn:.22,crestIn:.08,hood:.58,floor:.11,sill:.14,noseBottom:.11,tailBottom:.24,yw:.55,fr:.80,rr:.30,tipF:.30,tipR:.84,pf:1.35,wheels:[{R:.3225},{R:.3455}],archGap:.04,roofDrop:.04};
 const PM={fOH:.96,top:[[0,.40],[.04,.46],[.2,.56],[.5,.66],[.9,.74],[1.2,.80],[1.40,.84],[1.45,.85],[1.75,1.04],[2.05,1.17],[2.35,1.234],[2.65,1.22],[2.95,1.15],[3.2,1.08],[3.6,1.02],[4.0,.98],[4.3,.96],[4.445,.84]],
  belt:[[1.45,.86],[2.0,.86],[2.6,.90],[2.95,.98]],shoulder:[[0,.42],[.3,.60],[.96,.76],[1.5,.82],[2.4,.84],[3.1,.92],[3.7,.97],[4.3,.96],[4.445,.84]],ws:1.45,roofF:2.1,roofR:2.85,rw:3.0,
  dlo:[[1.52,.87],[1.85,1.07],[2.15,1.19],[2.6,1.19],[2.85,1.10],[2.95,.98],[2.4,.89],[1.9,.88]],glass:[[[1.60,.89],[1.88,1.07],[2.17,1.16],[2.55,1.16],[2.80,1.08],[2.86,.98],[2.4,.91],[1.9,.90]]]};
 const S=fleetSpecM(PM,D),G=glassM(S,D);G.rearGlass=null;
 FLEET.corvette=(paint,ed,detail)=>buildGenerated({id:'corvette',name:C.corvette.name,cabin:'corvette',w:1.934,h:1.234,spec:S,paint,...G,
  wheels:[{R:.3225,width:.245,rim:.2413,x:.80,disc:.19,caliperA:-PI/2-.3},{R:.3455,width:.305,rim:.254,x:.82,disc:.19,caliperA:PI/2+.3}],wheelStyle:{...W5,spoke:'#1b1e22',face:'#c3c8cc',caliper:'#e3c21f'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c;
   stdBody(c,{cuts:[zF-.45],mirror:[zF-.40,.86,.13,.18,.09],sill:[zF-.42,zR+.42,.10,.16]});
   sides(m,[[zR+1.05,.80],[zR+.45,.84],[zR+.42,.48],[zR+.62,.36],[zR+1.10,.62]],'grille',dark,.0018);
   sides(m,[[zR+1.05,.80],[zR+1.20,.82],[zR+1.25,.66],[zR+1.10,.62]],'trim',carbon,.0016);
   decal.top(m,[[-.42,zR+.55],[.42,zR+.55],[.40,-half+.45],[-.40,-half+.45]],'glass','#1a2630',.0018);
   for(let j=0;j<6;j++){const z=zR+.45-j*.12;decal.top(m,[[-.30,z],[.30,z],[.30,z-.035],[-.30,z-.035]],'metal','#3a434b',.0026);}
   pairF(m,[[.40,.50],[.86,.46],[.84,.55],[.46,.58]],'trim',frame,.0016);pairF(m,[[.44,.51],[.83,.475],[.81,.535],[.48,.565]],'glass','#2a3a47',.0024);pairF(m,[[.46,.52],[.80,.49],[.80,.502],[.46,.532]],'head','#f2f8ff',.003);
   decal.front(m,[[-.34,.14],[.34,.14],[.28,.30],[-.28,.30]],'grille',dark,.0016);pairF(m,[[.40,.13],[.88,.16],[.86,.38],[.52,.34]],'grille',dark,.0018);
   box(m,0,.08,half-.14,1.2,.02,.15,'trim',carbon);
   pairR(m,[[.40,.78],[.95,.74],[.92,.86],[.62,.86],[.50,.82]],'trim',frame,.0016);pairR(m,[[.44,.785],[.92,.75],[.90,.83],[.62,.84]],'tail',undefined,.0028);
   decal.rear(m,[[-.95,.16],[.95,.16],[.92,.42],[-.92,.42]],'trim',carbon,.0014);decal.rear(m,[[-.21,.52],[.21,.52],[.21,.63],[-.21,.63]],'plate','#e2e3dc',.0016);
   for(const s of [-1,1])for(const x of [.66,.80]){decal.rear(m,roundRect(s*x,.30,.10,.09,.015),'metal','#a7afb5',.0026);decal.rear(m,roundRect(s*x,.30,.075,.065,.012),'grille','#06080a',.0032);}
   rearWing(m,{span:.78,z0:-half+.03,z1:-half+.20,y:topY(sec,-half+.12,0)+.03,t:.016,col:'#16191d',posts:[],base:(x,z)=>topY(sec,z,x),plate:null});
  }},paint,ed,detail);
}
/* ------------------------------ Bugatti Chiron Super Sport ----------------------
 * 4618 x 2038 x 1212 mm, wb 2711 (built 4.43 m, longtail rear). Horseshoe grille,
 * quad lamps, the C-line, roof spine and full-width rear light bar.              */
{
 const D={L:4.43,H:1.212,wb:2.711,Wf:.98,Wr:1.019,waist:.06,roof:.48,aBase:.74,cBase:.50,beltIn:.24,crestIn:.08,hood:.55,floor:.11,sill:.14,noseBottom:.12,tailBottom:.22,yw:.55,fr:.55,rr:.40,tipF:.50,tipR:.78,wheels:[{R:.34},{R:.356}],archGap:.04,roofDrop:.04};
 const PM={fOH:.75,top:[[0,.40],[.04,.50],[.2,.60],[.5,.70],[.75,.74],[1.0,.78],[1.25,.84],[1.30,.85],[1.6,1.03],[1.9,1.16],[2.2,1.212],[2.5,1.20],[2.8,1.12],[3.05,1.06],[3.4,1.0],[3.8,.95],[4.2,.90],[4.43,.78]],
  belt:[[1.30,.85],[2.0,.86],[2.7,.92],[3.0,.98]],shoulder:[[0,.42],[.3,.62],[.75,.72],[1.4,.80],[2.4,.82],[3.2,.92],[3.8,.94],[4.43,.80]],ws:1.30,roofF:1.95,roofR:2.75,rw:3.05,
  dlo:[[1.38,.87],[1.70,1.06],[2.0,1.17],[2.55,1.17],[2.85,1.06],[2.95,.95],[2.4,.88]],glass:[[[1.45,.89],[1.74,1.06],[2.02,1.14],[2.5,1.14],[2.80,1.05],[2.88,.96],[2.4,.90]]]};
 const S=fleetSpecM(PM,D),G=glassM(S,D);G.rearGlass=null;
 FLEET.chiron=(paint,ed,detail)=>buildGenerated({id:'chiron',name:C.chiron.name,cabin:'bugatti',w:2.038,h:1.212,spec:S,paint,...G,
  wheels:[{R:.34,width:.285,rim:.254,x:.86,disc:.21,caliperA:-PI/2-.3},{R:.356,width:.355,rim:.2667,x:.84,disc:.20,caliperA:PI/2+.3}],wheelStyle:{...W10,spoke:'#22262b',face:'#9aa3aa',caliper:'#1b4f9c'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c,mx=S.map;
   stdBody(c,{mirror:[zF-.50,.86,.12,.16,.08],sill:[zF-.42,zR+.42,.10,.16]});
   // The C-line: a polished band sweeping from the roof down behind the doors and forward along the sill.
   {const outer=[],inner=[];for(let j=0;j<=16;j++){const a=-PI*.05+j/16*PI*1.02,cz=mx.zm(2.95)+.10,cy=.58;outer.push([cz+Math.sin(a)*.62*-1+0*0,cy+Math.cos(a)*.48]);inner.push([cz+Math.sin(a)*.56*-1,cy+Math.cos(a)*.42]);}
    sides(m,[...outer,...inner.reverse()],'metal','#c9ced2',.0022);sides(m,[...outer.slice(3,14),...inner.slice().reverse().slice(3,14).reverse()].length?[[mx.zm(2.95)+.04,.95],[mx.zm(2.95)-.42,.80],[mx.zm(2.95)-.48,.40],[mx.zm(2.95)-.10,.22],[mx.zm(2.95)+.05,.40],[mx.zm(2.95)+.02,.85]]:[],'grille',dark,.0016);}
   decal.front(m,[[-.21,.18],[.21,.18],[.25,.38],[.19,.52],[0,.56],[-.19,.52],[-.25,.38]],'metal','#c9ced2',.0016);decal.front(m,[[-.18,.20],[.18,.20],[.22,.38],[.16,.50],[0,.535],[-.16,.50],[-.22,.38]],'grille',dark,.0024);
   pairF(m,[[.30,.14],[.92,.16],[.90,.44],[.36,.42]],'grille',dark,.0018);
   pairF(m,[[.56,.50],[.92,.47],[.90,.60],[.58,.62]],'glass','#1d2833',.0016);for(let j=0;j<4;j++)pairF(m,roundRect(.62+j*.075,.555-j*.008,.05,.05,.01),'head','#f2f8ff',.0026);
   box(m,0,.08,half-.12,1.6,.02,.16,'trim',carbon);
   // Roof spine and rear: full-width light bar and quad centre exits.
   panel(m,[[0,topY(sec,mx.zm(1.95),0)-.01,mx.zm(1.95)],[0,topY(sec,mx.zm(3.5),0)-.01,mx.zm(3.5)],[0,topY(sec,mx.zm(3.5),0)+.04,mx.zm(3.3)],[0,topY(sec,mx.zm(2.2),0)+.025,mx.zm(2.2)]],.03,'metal');m.parts[m.parts.length-1].faces.forEach(f=>f.color='#c9ced2');
   decal.rear(m,[[-.95,.70],[.95,.70],[.94,.74],[-.94,.74]],'trim',frame,.0016);decal.rear(m,[[-.93,.71],[.93,.71],[.92,.73],[-.92,.73]],'tail',undefined,.0028);
   decal.rear(m,[[-1.0,.12],[1.0,.12],[.92,.48],[-.92,.48]],'trim',carbon,.0014);
   for(const x of [-.18,-.06,.06,.18])exhaustTip(m,x,.40,-half+.02,.045,.08,detail);
   rearWing(m,{span:.85,z0:-half+.04,z1:-half+.30,y:topY(sec,-half+.18,0)+.025,t:.02,col:'#16191d',posts:[],base:(x,z)=>topY(sec,z,x),plate:null});
  }},paint,ed,detail);
}
/* ------------------------------ Koenigsegg Jesko Absolut ------------------------
 * 4610 x 2030 x 1210 mm, wb 2700 (built 4.43 m). Low-drag body: no wing, twin
 * rear fins, teardrop canopy, centre exhaust.                                    */
{
 const D={L:4.43,H:1.21,wb:2.70,Wf:.985,Wr:1.015,waist:.06,roof:.47,aBase:.74,cBase:.48,beltIn:.25,crestIn:.08,hood:.55,floor:.11,sill:.14,noseBottom:.12,tailBottom:.22,yw:.55,fr:.55,rr:.55,tipF:.50,tipR:.60,wheels:[{R:.347},{R:.364}],archGap:.04,roofDrop:.04};
 const PM={fOH:.80,top:[[0,.38],[.04,.48],[.2,.58],[.5,.66],[.8,.72],[1.05,.77],[1.25,.82],[1.28,.83],[1.6,1.02],[1.9,1.16],[2.2,1.21],[2.5,1.19],[2.8,1.12],[3.1,1.05],[3.5,.99],[3.9,.95],[4.2,.92],[4.43,.80]],
  belt:[[1.28,.83],[2.0,.85],[2.7,.92],[3.05,.98]],shoulder:[[0,.40],[.3,.60],[.8,.70],[1.4,.79],[2.4,.82],[3.2,.92],[3.8,.94],[4.43,.80]],ws:1.28,roofF:1.95,roofR:2.7,rw:3.1,
  dlo:[[1.36,.85],[1.70,1.06],[2.0,1.17],[2.5,1.17],[2.85,1.06],[3.0,.96],[2.4,.88]],glass:[[[1.44,.87],[1.74,1.06],[2.02,1.14],[2.48,1.14],[2.80,1.05],[2.92,.96],[2.4,.90]]]};
 const S=fleetSpecM(PM,D),G=glassM(S,D);G.rearGlass=null;
 FLEET.jesko=(paint,ed,detail)=>buildGenerated({id:'jesko',name:C.jesko.name,cabin:'jesko',w:2.03,h:1.21,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:.347,width:.265,rim:.254,x:.87,disc:.21,caliperA:-PI/2-.3},{R:.364,width:.325,rim:.2667,x:.85,disc:.20,caliperA:PI/2+.3}],wheelStyle:{...W10,spokes:5,twin:true,twinGap:.12,twinSpread:.06,spoke:ed?ed.wheel:'#22262b',face:ed?'#d6bf86':'#3a4047',caliper:'#3a4047'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c,mx=S.map,acc=ed?ed.accent:carbon;
   stdBody(c,{mirror:[zF-.48,.85,.13,.16,.08],mirrorCol:acc,sill:[zF-.42,zR+.42,.10,.17],sillCol:acc});
   sides(m,[[zR+.92,.80],[zR+.44,.82],[zR+.46,.46],[zR+.80,.52]],'grille',dark,.0018);
   for(const s of [-1,1]){const ty=z=>{const v=topY(sec,z,.5);return Number.isFinite(v)?v:topY(sec,z,.3);};panel(m,[[3.25,0],[4.36,0],[4.30,.17],[3.95,.15],[3.45,.05]].map(([d,h])=>{const z=mx.zm(d);return [s*.50,ty(z)-.02+h,z];}),.022,'paint');}
   pairF(m,[[.50,.50],[.92,.47],[.90,.56],[.54,.58]],'trim',frame,.0016);pairF(m,[[.54,.51],[.89,.485],[.87,.54],[.57,.565]],'head','#f2f8ff',.0026);
   decal.front(m,[[-.42,.14],[.42,.14],[.36,.40],[-.36,.40]],'grille',dark,.0016);pairF(m,[[.48,.14],[.94,.16],[.92,.40],[.54,.38]],'grille',dark,.0018);
   box(m,0,.08,half-.13,1.6,.02,.16,'trim',carbon);
   decal.rear(m,[[-.94,.74],[.94,.74],[.93,.775],[-.93,.775]],'tail',undefined,.0028);decal.rear(m,[[-1.0,.12],[1.0,.12],[.92,.46],[-.92,.46]],'trim',carbon,.0014);
   exhaustTip(m,0,.64,-half+.03,.07,.08,detail);
  }},paint,ed,detail);
}
/* ------------------------------ Pagani Zonda F --------------------------------
 * 4443 x 2055 x 1141 mm, wb 2730 (built 4.265 m). Bubble canopy, roof airbox,
 * quad round exhaust cluster, round lamps, canards and rear wing.              */
{
 const D={L:4.265,H:1.141,wb:2.73,Wf:.99,Wr:1.027,waist:.07,roof:.44,aBase:.72,cBase:.42,beltIn:.28,crestIn:.07,hood:.55,floor:.11,sill:.14,noseBottom:.12,tailBottom:.22,yw:.55,fr:.45,rr:.40,tipF:.55,tipR:.78,wheels:[{R:.33},{R:.355}],archGap:.04,roofDrop:.035};
 const PM={fOH:.70,top:[[0,.40],[.04,.48],[.2,.56],[.5,.64],[.75,.70],[1.0,.76],[1.15,.80],[1.20,.81],[1.45,.98],[1.75,1.11],[2.05,1.141],[2.35,1.13],[2.6,1.07],[2.85,1.0],[3.2,.97],[3.6,.94],[4.0,.92],[4.265,.82]],
  belt:[[1.20,.81],[1.9,.83],[2.6,.90],[2.85,.96]],shoulder:[[0,.42],[.3,.58],[.7,.68],[1.3,.78],[2.3,.80],[3.0,.92],[3.6,.94],[4.265,.82]],ws:1.20,roofF:1.8,roofR:2.5,rw:2.85,
  dlo:[[1.28,.83],[1.55,.99],[1.85,1.10],[2.35,1.10],[2.65,1.0],[2.78,.92],[2.2,.86]],glass:[[[1.35,.85],[1.58,.99],[1.87,1.07],[2.32,1.07],[2.60,.99],[2.70,.92],[2.2,.88]]]};
 const S=fleetSpecM(PM,D),G=glassM(S,D);G.rearGlass=null;
 FLEET.zonda=(paint,ed,detail)=>buildGenerated({id:'zonda',name:C.zonda.name,cabin:'zonda',w:2.055,h:1.141,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:.33,width:.255,rim:.2413,x:.87,disc:.20,caliperA:-PI/2-.3},{R:.355,width:.335,rim:.254,x:.86,disc:.20,caliperA:PI/2+.3}],wheelStyle:{...W10,spokes:7,twin:false,spoke:ed?ed.wheel:'#a9b0b6',face:'#d5d9dc',caliper:'#c3202b'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c,mx=S.map,acc=ed?ed.accent:carbon;
   stdBody(c,{mirror:[zF-.40,.84,.15,.15,.08],mirrorCol:acc,sill:[zF-.40,zR+.40,.10,.17],sillCol:acc});
   sides(m,[[zR+.90,.78],[zR+.44,.80],[zR+.46,.46],[zR+.80,.52]],'grille',dark,.0018);
   if(ed)sides(m,[[half-.1,.30],[-half+.2,.36],[-half+.2,.40],[half-.1,.34]],'accent',ed.second,.0022);
   // Roof airbox scoop behind the canopy.
   {const z0=mx.zm(2.35),z1=mx.zm(3.1),y0=topY(sec,z0,0);const v=[[-.14,y0-.02,z0],[.14,y0-.02,z0],[.14,y0+.10,z0-.02],[-.14,y0+.10,z0-.02],[-.16,topY(sec,z1,0)-.02,z1],[.16,topY(sec,z1,0)-.02,z1],[.16,topY(sec,z1,0)+.03,z1],[-.16,topY(sec,z1,0)+.03,z1]];prism8(m,v,'paint',undefined);box(m,0,y0+.04,z0-.005,.22,.08,.01,'grille',dark);}
   for(const s of [-1,1]){for(const [dx,dy]of [[0,0],[.10,-.01],[.06,.07]]){decal.front(m,ellipse(s*(.66+dx),.52+dy,.045,.045,18),'metal','#9aa4ab',.0018);decal.front(m,ellipse(s*(.66+dx),.52+dy,.032,.032,16),'head','#f2f8ff',.0028);}}
   decal.front(m,[[-.36,.14],[.36,.14],[.30,.32],[-.30,.32]],'grille',dark,.0016);pairF(m,[[.42,.14],[.94,.16],[.90,.38],[.50,.34]],'grille',dark,.0018);
   for(const s of [-1,1])panel(m,[[s*.88,.30,half-.22],[s*1.0,.31,half-.30],[s*.99,.33,half-.42],[s*.88,.34,half-.38]],.012,'trim'),m.parts[m.parts.length-1].faces.forEach(f=>f.color=carbon);
   box(m,0,.08,half-.12,1.5,.02,.15,'trim',carbon);
   for(const s of [-1,1])for(const x of [.62,.80]){decal.rear(m,ellipse(s*x,.74,.06,.06,20),'trim',frame,.0016);decal.rear(m,ellipse(s*x,.74,.048,.048,20),'tail',undefined,.0026);}
   decal.rear(m,ellipse(0,.58,.20,.20,28),'trim',carbon,.0016);for(const [dx,dy]of [[-.075,.075],[.075,.075],[-.075,-.075],[.075,-.075]])exhaustTip(m,dx,.58+dy,-half+.03,.058,.08,detail);
   decal.rear(m,[[-1.0,.12],[1.0,.12],[.92,.40],[-.92,.40]],'trim',carbon,.0014);
   rearWing(m,{span:.80,z0:-half+.02,z1:-half+.30,y:1.0,t:.025,col:acc,posts:[-.30,.30],base:(x,z)=>topY(sec,z,x),plate:acc});
  }},paint,ed,detail);
}
/* ------------------------------ Mazda MX-5 Miata NA --------------------------
 * 3970 x 1675 mm, wb 2265 (built 3.81 m), roof down. Pop-up lamps closed, small
 * oval mouth, wraparound tail lamps. Twin-turbo LS edition: hood off, V8 + turbos. */
{
 const D={L:3.81,H:1.05,wb:2.265,Wf:.82,Wr:.835,waist:.02,roof:.5,aBase:.7,cBase:.6,beltIn:.12,crestIn:.06,crestInH:.06,hood:.66,floor:.13,sill:.16,noseBottom:.16,tailBottom:.26,yw:.50,fr:.45,rr:.35,tipF:.55,tipR:.75,wheels:[{R:.289},{R:.289}],archGap:.035};
 const PM={fOH:.78,top:[[0,.52],[.04,.58],[.25,.64],[.78,.68],[1.2,.73],[1.38,.76],[1.5,.78],[2.0,.79],[2.6,.79],[2.9,.80],[3.3,.81],[3.6,.80],[3.75,.76],[3.81,.66]],
  belt:[[0,.54],[3.81,.80]],shoulder:[[0,.54],[.3,.64],[.78,.69],[1.4,.76],[2.6,.79],[3.6,.80],[3.81,.68]],ws:1.0,roofF:1.5,roofR:2.0,rw:2.9};
 const S=fleetSpecM(PM,D);
 FLEET.miata=(paint,ed,detail)=>buildGenerated({id:'miata',variantId:'miata',name:ed?'Mazda MX-5 Miata NA Twin-Turbo LS':C.miata.name,cabin:'miata',w:1.675,h:1.05,spec:S,paint:ed?ed.base:paint,
  wheels:[{R:.289,width:ed?.225:.185,rim:ed?.2032:.1778,x:.70,disc:.13,caliperA:-PI/2-.3},{R:.289,width:ed?.245:.185,rim:ed?.2032:.1778,x:.70,disc:.12,caliperA:PI/2+.3}],wheelStyle:{...W10,spokes:ed?6:8,spoke:ed?'#9da5a8':'#bfc6cc',face:ed?'#c9cfd2':'#d8dde0',caliper:ed?'#c3202b':'#5d656c',barrel:'#3a4148'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c,mx=S.map;
   stdBody(c,{cuts:[zF-.40],handle:[zF-.95,.68],sill:[zF-.35,zR+.35,.13,.17]});
   openCockpit(c,{z0:mx.zm(1.62),z1:mx.zm(2.55),x:.56,seatX:.30,floorY:.22,wheel:true,screen:{z:mx.zm(1.45),h:.30,rake:1.0,w:.66},tonneau:mx.zm(2.62)});
   for(const s of [-1,1])doorMirror(m,s,[s*sideX(sec,mx.zm(1.55),.70),.70,mx.zm(1.55)],{reach:.10,w:.15,h:.09,lift:.06,stalk:frame});
   if(!ed)for(const s of [-1,1])surfaceLine(m,[[s*.42,3,zF+.55],[s*.70,3,zF+.55],[s*.72,3,zF+.30],[s*.44,3,zF+.30],[s*.42,3,zF+.55]],.006,'seam','#2c343b',1,.0014);
   decal.front(m,roundRect(0,.30,.50,.12,.05),'grille',dark,.0018);pairF(m,roundRect(.62,.40,.16,.05,.015),'head','#e8a43a',.0018);
   decal.front(m,[[-.18,.38],[.18,.38],[.18,.46],[-.18,.46]],'plate','#e2e3dc',.0024);
   pairR(m,[[.30,.62],[.82,.60],[.80,.70],[.32,.71]],'trim',frame,.0016);pairR(m,[[.33,.63],[.79,.612],[.78,.69],[.34,.70]],'tail',undefined,.0028);pairR(m,[[.33,.63],[.50,.625],[.50,.70],[.34,.70]],'head','#e8a43a',.0034);
   decal.rear(m,[[-.20,.44],[.20,.44],[.20,.55],[-.20,.55]],'plate','#e2e3dc',.0016);exhaustTip(m,.55,.24,-half+.04,.04,.10,detail);
   if(ed)decal.top(m,roundRect(0,zF+.05,1.0,.95,.06),'trim','#101316',.003);
  }},paint,ed,detail);
}
/* ------------------------------ Dodge Challenger SRT Hellcat -------------------
 * 5027 x 1923 x 1460 mm, wb 2950 (built 4.83 m). Slab-sided retro muscle, quad
 * halo lamps, Hellcat hood scoop and extractors, full-width tail lamp.          */
{
 const D={flatFront:true,L:4.83,H:1.46,wb:2.95,Wf:.955,Wr:.962,waist:0,roof:.60,aBase:.74,cBase:.62,beltIn:.14,crestIn:.05,crestInH:.05,hood:.70,floor:.15,sill:.19,noseBottom:.16,tailBottom:.30,yw:.70,fr:.25,rr:.25,tipF:.80,tipR:.88,wheels:[{R:.364},{R:.364}],archGap:.045};
 const PM={fOH:.90,top:[[0,.78],[.03,.88],[.2,.92],[.9,.96],[1.5,1.0],[1.80,1.02],[1.85,1.03],[2.2,1.30],[2.45,1.42],[2.8,1.46],[3.3,1.45],[3.6,1.36],[3.85,1.20],[4.05,1.06],[4.4,1.03],[4.75,1.035],[4.83,1.0]],
  belt:[[1.85,1.03],[3.0,1.04],[3.9,1.06]],shoulder:[[0,.80],[.3,.92],[.9,.96],[2.0,1.0],[3.5,1.02],[4.8,1.02]],ws:1.85,roofF:2.45,roofR:3.45,rw:4.05,
  dlo:[[1.95,1.05],[2.25,1.28],[2.48,1.40],[3.3,1.40],[3.6,1.30],[3.85,1.12],[3.4,1.07]],glass:[[[2.02,1.07],[2.28,1.28],[2.50,1.37],[3.05,1.37],[3.05,1.08]],[[3.12,1.37],[3.3,1.37],[3.55,1.28],[3.75,1.12],[3.12,1.08]]]};
 const S=fleetSpecM(PM,D),G=glassM(S,D);
 FLEET.hellcat=(paint,ed,detail)=>buildGenerated({id:'hellcat',name:C.hellcat.name,cabin:'hellcat',w:1.923,h:1.46,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:.364,width:.275,rim:.254,x:.80,disc:.20,caliperA:-PI/2-.3},{R:.364,width:.305,rim:.254,x:.80,disc:.19,caliperA:PI/2+.3}],wheelStyle:{...W5,twin:false,spokes:5,spoke:ed?'#c6c8ca':'#1b1e22',face:ed?'#e3e5e6':'#2e3339',caliper:'#c3202b'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c;
   stdBody(c,{cuts:[zF-.55],handle:[zF-1.55,.96],mirror:[zF-.95,1.06,.13,.20,.11],sill:[zF-.45,zR+.45,.15,.22]});
   // Hood: centre air-catcher scoop and twin extractors.
   decal.top(m,roundRect(0,zF+.10,.42,.50,.05),'grille',dark,.0024);for(const s of [-1,1])decal.top(m,roundRect(s*.42,zF-.25,.16,.30,.03),'grille',dark,.0024);
   {const z0=zF+.20,y0=topY(sec,z0,0);box(m,0,y0+.03,z0,.30,.07,.12,'paint');box(m,0,y0+.03,z0+.065,.24,.05,.01,'grille',dark);}
   // Front: the square face is carved inward. One wide opening with rounded ends that
   // follow the outer lamps holds the grille and quad halo lamps set back in shadow.
   {const body=m.parts[0],R=.15,cy=.765,H=.30,Wd=1.80,D=.10;
    sculptFascias(body,S.l,(x,y)=>roundedRecess(x,y,0,cy,Wd,H,R,D),()=>0,detail,{rear:false,blend:.012});
    for(let j=0;j<4;j++)decal.front(m,[[-.44,.68+j*.055],[.44,.68+j*.055],[.44,.692+j*.055],[-.44,.692+j*.055]],'trim','#2a3137',.0024);
    decal.front(m,roundRect(0,cy,Wd-.04,H-.04,R-.02,6),'grille','#090b0d',.0016);
    for(const s of [-1,1])for(const x of [.56,.77]){const cx=s*x,zb=half-D;
     for(const [prof,mat,col,dz]of [[[[0,.084],[0,.070],[-.03,.070],[-.03,.084]],'metal','#59626a',.03],[[[0,.070],[-.01,.0001],[.004,.0001],[.004,.070]],'glass','#24323d',.012],[[[0,.068],[0,.056],[-.006,.056],[-.006,.068]],'head','#f2f8ff',.02]]){revolve(m,0,0,0,prof,detail===0?12:24,mat,col);const p=m.parts[m.parts.length-1];for(const v of p.v){const X=v[0];v[0]=cx+v[2];v[2]=zb+dz+X;v[1]=cy+v[1];}orientSolid(p);}}}
   decal.front(m,[[-.70,.20],[.70,.20],[.66,.46],[-.66,.46]],'grille',dark,.0016);decal.front(m,[[-.20,.48],[.20,.48],[.20,.58],[-.20,.58]],'plate','#e2e3dc',.0024);
   // Rear: full-width lamp in a bright surround, ducktail, twin tips.
   decal.rear(m,[[-.92,.78],[.92,.78],[.92,.95],[-.92,.95]],'metal','#9aa3aa',.0016);decal.rear(m,[[-.90,.795],[.90,.795],[.90,.935],[-.90,.935]],'tail',undefined,.0026);
   decal.rear(m,[[-.88,.84],[.88,.84],[.88,.89],[-.88,.89]],'trim','#3a1015',.0032);
   decal.rear(m,[[-.22,.54],[.22,.54],[.22,.655],[-.22,.655]],'plate','#e2e3dc',.0016);decal.rear(m,[[-.94,.24],[.94,.24],[.92,.42],[-.92,.42]],'trim',carbon,.0014);
   for(const s of [-1,1])exhaustTip(m,s*.66,.33,-half+.03,.065,.10,detail);
   rearWing(m,{span:.80,z0:-half+.02,z1:-half+.18,y:topY(sec,-half+.10,0)+.02,t:.014,col:'#16191d',posts:[],base:(x,z)=>topY(sec,z,x),plate:null});
  }},paint,ed,detail);
}
/* ------------------------------ Ford F-150 Raptor R ----------------------------
 * ~5900 x 2200 x 2030 mm, wb 3680, 37-inch tyres (built 5.66 m). SuperCrew cab,
 * 5.5 ft bed, flared arches, grille wordmark, amber clearance lamps, C-clamp DRLs. */
{
 const D={L:5.66,H:2.03,wb:3.68,Wf:1.08,Wr:1.08,waist:0,roof:.76,aBase:.82,cBase:.78,beltIn:.14,crestIn:.05,crestInH:.05,hood:.72,floor:.42,sill:.52,noseBottom:.46,tailBottom:.56,yw:1.05,fr:.25,rr:.06,tipF:.86,tipR:.97,wheels:[{R:.47},{R:.47}],archGap:.075,endRound:.04,endRoundRear:.02,roofDrop:.03,noRearGlass:true};
 const PM={fOH:.95,top:[[0,1.20],[.04,1.30],[.3,1.36],[.95,1.40],[1.5,1.45],[1.80,1.50],[2.1,1.86],[2.25,2.0],[2.6,2.03],[3.4,2.03],[3.55,2.0],[3.60,1.80],[3.64,1.60],[3.70,1.58],[5.5,1.58],[5.66,1.56]],
  belt:[[1.80,1.50],[3.6,1.52]],shoulder:[[0,1.22],[.3,1.36],[.95,1.42],[1.8,1.48],[3.6,1.52],[5.66,1.56]],ws:1.80,roofF:2.25,roofR:3.45,rw:3.62,
  dlo:[[1.88,1.52],[2.15,1.86],[2.30,1.96],[3.45,1.96],[3.52,1.52]],glass:[[[1.95,1.54],[2.18,1.86],[2.32,1.93],[2.70,1.93],[2.70,1.54]],[[2.80,1.93],[3.42,1.93],[3.45,1.54],[2.80,1.54]]]};
 const S=fleetSpecM(PM,D),G=glassM(S,D);
 FLEET.raptor=(paint,ed,detail)=>buildGenerated({id:'raptor',name:C.raptor.name,cabin:'raptor',w:2.20,h:2.03,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:.47,width:.32,rim:.216,x:.88,disc:.18,caliperA:-PI/2-.3},{R:.47,width:.32,rim:.216,x:.88,disc:.17,caliperA:PI/2+.3}],wheelStyle:{...W5,twin:false,spokes:6,spoke:'#1b1e22',face:'#2b3036',caliper:'#3a4047',lip:'#3a4047',barrel:'#1b1e22'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c,mx=S.map,blk='#14171a',amber='#e8a43a';
   stdBody(c,{cuts:[mx.zm(1.90),mx.zm(2.75)],cutTop:1.90,sillTop:.62,handle:[mx.zm(2.55),1.40],mirror:[mx.zm(1.95),1.62,.16,.24,.18],mirrorCol:blk});
   // Black flares, rocker steps and the bed.
   for(const s of [-1,1])for(const z of [zF,zR]){const pts=[],inn=[];for(let j=0;j<=14;j++){const a=-PI/2+j/14*PI;pts.push([z+Math.sin(a)*.66,.47+Math.cos(a)*.66]);inn.push([z+Math.sin(a)*.56,.47+Math.cos(a)*.56]);}decal.side(m,s,[...pts,...inn.reverse()],'trim',blk,.0018);}
   for(const s of [-1,1])box(m,s*1.0,.55,mx.zm(2.65),.14,.04,1.55,'trim',blk);
   decal.top(m,roundRect(0,(mx.zm(3.72)+mx.zm(5.55))/2,1.70,mx.zm(3.72)-mx.zm(5.55),.04),'trim','#1a1d21',.002);
   for(const s of [-1,1])decal.top(m,[[s*.86,mx.zm(3.7)],[s*1.0,mx.zm(3.7)],[s*1.0,mx.zm(5.6)],[s*.86,mx.zm(5.6)]],'trim',blk,.0024);
   decal.rear(m,[[-.92,1.53],[.92,1.53],[.92,1.95],[-.92,1.95]],'trim',frame,.0016);decal.rear(m,[[-.50,1.62],[.50,1.62],[.50,1.90],[-.50,1.90]],'glass',c.glass,.0026);
   for(let j=-2;j<=2;j++)box(m,j*.16,topY(sec,mx.zm(2.32),0)+.015,mx.zm(2.32),.06,.02,.03,'head',amber);
   // Front: tall grille with wordmark, C-clamp lamps, steel bumper and skid plate.
   decal.front(m,[[-.70,.92],[.70,.92],[.70,1.36],[-.70,1.36]],'trim',blk,.0016);for(let j=0;j<4;j++)decal.front(m,[[-.66,.98+j*.09],[.66,.98+j*.09],[.66,1.0+j*.09],[-.66,1.0+j*.09]],'trim','#262b30',.0024);
   livery.front=livery.front||((m,text,xc,yc,h,col,off,o)=>{for(const q of textQuads(text,h,o))decal.front(m,q.map(([a,b])=>[xc-a,yc+b]),'accent',col,off);});
   livery.front(m,'FORD',0,1.15,.13,paint===blk?'#e9ecee':'#e9ecee',.0034,{wide:1.2,weight:.2,gap:.35});
   for(const s of [-1,1]){decal.front(m,[[s*.72,1.0],[s*1.02,1.0],[s*1.02,1.30],[s*.72,1.30]],'glass','#2a3a47',.0018);decal.front(m,[[s*.74,1.26],[s*1.0,1.26],[s*1.0,1.28],[s*.74,1.28]],'head','#f2f8ff',.003);decal.front(m,[[s*.74,1.02],[s*1.0,1.02],[s*1.0,1.04],[s*.74,1.04]],'head','#f2f8ff',.003);decal.front(m,[[s*.74,1.02],[s*.76,1.02],[s*.76,1.28],[s*.74,1.28]],'head','#f2f8ff',.003);}
   for(const x of [-.14,0,.14])decal.front(m,roundRect(x,1.40,.06,.025,.008),'head',amber,.003);
   decal.front(m,[[-1.02,.48],[1.02,.48],[1.02,.88],[-1.02,.88]],'trim',blk,.0014);decal.front(m,[[-.50,.40],[.50,.40],[.42,.52],[-.42,.52]],'metal','#7d858b',.002);
   // Rear: vertical lamps, tailgate wordmark, bumper.
   for(const s of [-1,1])decal.rear(m,roundRect(s*.98,1.30,.10,.42,.02),'tail',undefined,.0026);
   livery.rear(m,'RAPTOR',0,1.32,.10,'#2a2f35',.0032,{wide:1.2,weight:.18,gap:.35});
   decal.rear(m,[[-1.02,.58],[1.02,.58],[1.02,.86],[-1.02,.86]],'trim',blk,.0014);decal.rear(m,[[-.22,.92],[.22,.92],[.22,1.03],[-.22,1.03]],'plate','#e2e3dc',.0016);
   for(const s of [-1,1])exhaustTip(m,s*.55,.58,-half+.02,.05,.10,detail);
  }},paint,ed,detail);
}
/* ------------------------------ Batmobile (The Batman, 2022) -------------------
 * Built 5.04 x 2.12 x 1.38 m. Muscle-car shape with an armoured ram, slit screen,
 * exposed rear-mounted V8 and a central jet nozzle; oversized rear tyres.       */
{
 const D={L:5.04,H:1.38,wb:3.05,Wf:1.0,Wr:1.06,waist:.02,roof:.50,aBase:.66,cBase:.52,beltIn:.24,crestIn:.07,crestInH:.07,hood:.62,floor:.18,sill:.22,noseBottom:.18,tailBottom:.30,yw:.62,fr:.30,rr:.25,tipF:.78,tipR:.86,wheels:[{R:.39},{R:.43}],archGap:.06,roofDrop:.04,noRearGlass:true};
 const PM={fOH:1.02,top:[[0,.70],[.04,.80],[.3,.86],[.9,.90],[1.6,.94],[1.95,.97],[2.1,1.10],[2.3,1.30],[2.6,1.38],[3.0,1.36],[3.25,1.22],[3.35,1.06],[3.6,1.0],[4.2,.98],[4.8,.97],[5.04,.82]],
  belt:[[1.95,.98],[3.3,1.02]],shoulder:[[0,.72],[.3,.86],[1.0,.92],[2.0,.97],[3.3,1.0],[4.4,1.0],[5.04,.84]],ws:1.95,roofF:2.45,roofR:3.15,rw:3.35,
  dlo:[[2.05,1.20],[2.30,1.30],[2.95,1.30],[3.15,1.20]],glass:[[[2.10,1.21],[2.32,1.28],[2.92,1.28],[3.10,1.21]]]};
 const S=fleetSpecM(PM,D),G=glassM(S,D);G.rearGlass=null;
 FLEET.batmobile=(paint,ed,detail)=>buildGenerated({id:'batmobile',name:C.batmobile.name,cabin:'batmobile',w:2.12,h:1.38,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:.39,width:.30,rim:.2286,x:.86,disc:.18,caliperA:-PI/2-.3},{R:.43,width:.42,rim:.2286,x:.86,disc:.18,caliperA:PI/2+.3}],wheelStyle:{...W5,twin:false,spokes:6,spoke:'#15181b',face:'#24282d',caliper:'#3a4047',lip:'#24282d',barrel:'#15181b'},
  details:c=>{const {m,sec,half,zF,zR,dark,frame,carbon}=c,mx=S.map,steel='#3a4148';
   stdBody(c,{cuts:[mx.zm(2.05),mx.zm(3.25)],sill:[zF-.45,zR+.50,.18,.30],sillCol:steel});
   // Armoured ram and grille cage up front.
   box(m,0,.42,half+.06,1.70,.22,.16,'metal',steel);for(const x of [-.6,-.3,0,.3,.6])box(m,x,.42,half+.15,.08,.20,.06,'metal','#2a3036');
   decal.front(m,[[-.70,.62],[.70,.62],[.70,.82],[-.70,.82]],'grille',dark,.0018);for(const s of [-1,1])decal.front(m,[[s*.74,.66],[s*.96,.68],[s*.96,.72],[s*.74,.71]],'head','#f4e6c8',.003);
   // Exposed rear engine: block, rocker covers, stacks and the jet nozzle.
   const ze=mx.zm(4.1),ye=topY(sec,ze,0);decal.top(m,roundRect(0,ze,.95,1.1,.05),'trim','#0c0e10',.003);
   box(m,0,ye+.10,ze,.50,.22,.80,'metal','#4c545c');for(const s of [-1,1]){box(m,s*.22,ye+.24,ze,.10,.08,.72,'metal','#6c747b');for(let j=0;j<4;j++)beam(m,[s*.30,ye+.20,ze+.30-j*.2],[s*.44,ye+.40,ze+.30-j*.2],.025,'metal','#8f979d');}
   box(m,0,ye+.32,ze+.10,.22,.16,.30,'metal','#2a3036');
   revolve(m,0,0,0,[[0,.17],[0,.12],[-.30,.10],[-.30,.14]],detail===0?10:20,'metal','#3d454c');{const p=m.parts[m.parts.length-1];for(const v of p.v){const X=v[0];v[0]=v[2];v[2]=-half+.05+X*-1;v[1]=.58+v[1];}orientSolid(p);}
   decal.rear(m,ellipse(0,.58,.11,.11,20),'tail','#ff6a2a',.003);
   pairR(m,[[.50,.86],[.92,.85],[.92,.89],[.50,.90]],'tail',undefined,.0028);decal.rear(m,[[-1.02,.20],[1.02,.20],[1.0,.42],[-1.0,.42]],'trim',steel,.0014);
  }},paint,ed,detail);
}
/* ------------------------------ Tesla Roadster "Rocket" (v110.65) -------------
 * Flat panels measured from the reference photos (docs/VEHICLE-SHAPE-CHECK.md): a hood that narrows towards the cabin,
 * folded fenders, one sweep of glass from the nose to the tail, black sills that climb to the rear arches, and a flat tail
 * with a full-width light. 4.40 x 1.995 x 1.195 m, wheelbase 2.825 m (unconfirmed). Built from cross-sections
 * of eight points a side (floor, well floor, well top / sill, sill line, side crease, belt, hood edge / roof rail, centre),
 * each in a table against d, the distance from the nose.                          */
{
 const L=4.40,W=1.995,H=1.195,half=L/2,N0=.045,dF=.834+N0,dR=dF+2.825,R=.335,Ra=.368;
 const T=(t,q)=>{const d=q<1+N0?q/(1+N0):q-N0;if(d<=t[0][0])return t[0][1];for(let i=1;i<t.length;i++)if(d<=t[i][0])return mix(t[i-1][1],t[i][1],(d-t[i-1][0])/(t[i][0]-t[i-1][0]));return t[t.length-1][1];};
 const t={
  floor:[[0,.27],[.12,.15],[3.95,.15],[4.4,.40]],
  x2:[[0,.745],[.35,.905],[.834,.965],[1.35,.955],[2.4,.945],[3.659,.988],[4.15,.972],[4.4,.925]], y2:[[0,.285],[.5,.245],[1.2,.235],[2.44,.300],[3.31,.414],[4.4,.455]],
  x3:[[0,.755],[.35,.925],[.834,.986],[1.45,.966],[2.5,.966],[3.659,.9975],[4.15,.985],[4.4,.935]], y3:[[0,.405],[.35,.545],[.834,.752],[1.45,.735],[2.5,.800],[3.659,.815],[4.4,.800]],
  x4:[[0,.715],[.33,.835],[.834,.900],[1.0,.880],[1.47,.880],[2.5,.895],[3.8,.900],[4.4,.865]], y4:[[0,.474],[.33,.640],[.68,.772],[.834,.800],[1.0,.806],[1.47,.800],[2.5,.895],[3.4,.905],[4.4,.912]],
  x5:[[0,.690],[.82,.520],[1.02,.790],[1.3,.742],[1.95,.600],[2.4,.580],[2.75,.565],[3.25,.515],[3.95,.430],[4.4,.430]], y5:[[0,.476],[.4,.620],[.82,.776],[1.02,.818],[1.3,.925],[1.65,1.045],[1.95,1.120],[2.4,1.158],[2.75,1.148],[3.25,1.088],[3.95,.958],[4.4,.915]],
  y6:[[0,.478],[.4,.626],[.82,.785],[1.02,.858],[1.3,.965],[1.65,1.088],[1.86,1.145],[2.07,1.180],[2.42,1.195],[2.75,1.183],[3.25,1.122],[3.6,1.058],[3.95,.975],[4.4,.917]]
 };
 const well=d=>{for(const a of [.834,dR]){const e=Math.abs(d-a);if(e<=Ra+2e-4)return R+Math.sqrt(Math.max(0,Ra*Ra-e*e));}return 0;};
 const at=d=>{
  const fl=T(t.floor,d),w=well(d),y2=Math.max(T(t.y2,d),w?w+.012:0),lip=w||Math.min(fl+.03,y2-.02),p=k=>[T(t['x'+k],d),T(t['y'+k],d)];
  const x2=T(t.x2,d),xi=Math.min(.60,x2-.12);
  return [[xi,fl],[xi+.015,w?Math.max(w,fl+.004):fl+.004],[x2-(w?.004:.03),lip],[x2,y2],p(3),p(4),p(5),[0,T(t.y6,d)]];
 };
 const zOf=d=>half-d;
 // a point part of the way between two neighbouring points of the section, lifted a little off the panel
 const on=(s,d,k,f,off=0)=>{const A=at(d),a=A[k],b=A[k+1],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return [s*(a[0]+dx*f+dy/l*off),a[1]+dy*f-dx/l*off,zOf(d)];};
 // a point on the side (between the sill line and the belt) at a height
 const side=(s,d,y,off)=>{const A=at(d),k=y>A[4][1]?4:3,a=A[k],b=A[k+1];return on(s,d,k,Math.max(0,Math.min(1,(y-a[1])/((b[1]-a[1])||1))),off);};
 function panel(m,rows,mat,color,out){// an open sheet through rows of points, facing away from the car (out: [x,y,z] to face)
  const n=rows[0].length,v=rows.flat(),faces=[];
  for(let r=0;r+1<rows.length;r++)for(let j=0;j+1<n;j++){for(let i of [[r*n+j,r*n+j+1,(r+1)*n+j+1],[r*n+j,(r+1)*n+j+1,(r+1)*n+j]]){let q=cross(sub(v[i[1]],v[i[0]]),sub(v[i[2]],v[i[0]])),l=Math.hypot(...q);if(l<1e-9)continue;q=q.map(x=>x/l);if(dot(q,out)<0){i=i.slice().reverse();q=q.map(x=>-x);}faces.push({i,normal:q,material:mat,color});}}
  const part={v,faces,closed:false,material:mat,crease:.9};m.parts.push(part);return part;
 }
 const rowsOf=(d0,d1,g)=>{const q=[d0];for(let d=Math.ceil((d0+.004)/g)*g;d<d1-.004;d+=g)q.push(d);for(const k of ['x5','y5','y6'])for(const [x]of t[k]){const d=x<1?x*(1+N0):x+N0;if(d>d0+.004&&d<d1-.004)q.push(d);}q.push(d1);return q.sort((a,b)=>a-b);};
 const flat=(m,z,pts,mat,color,dir)=>panel(m,[[0,1],[3,2]].map(r=>r.map(i=>[pts[i][0],pts[i][1],z])),mat,color,[0,0,dir]);
 FLEET.roadster=(paint,ed,detail)=>{
  const m={id:'roadster',variantId:'roadster',name:C.roadster.name,l:L,w:W,h:H,paint,edition:ed,cabin:'tesla',parts:[]},DARK='#0d1013',TRIM='#171b1f',GLASS='#241d1b';
  // ---- body
  const step=detail===0?.3:detail===1?.14:.08,K=detail===0?6:detail===1?10:16,ds=new Set([0,.03,.12,.82,1.02,L-.04,L]);
  for(let d=step;d<L;d+=step)ds.add(+d.toFixed(4));for(const k of Object.keys(t))for(const [d]of t[k])ds.add(+(d<1?d*(1+N0):d+N0).toFixed(5));
  for(const a of [.834,dR]){for(let k=0;k<=K;k++)ds.add(+(a+Math.cos(PI*k/K)*Ra).toFixed(5));ds.add(+(a+Ra+.002).toFixed(5));ds.add(+(a-Ra-.002).toFixed(5));}
  const list=[...ds].filter(d=>d>=0&&d<=L).sort((a,b)=>a-b).filter((d,i,q)=>!i||d-q[i-1]>1e-4),N=15,v=[],faces=[];
  for(const d of list){const A=at(d);for(const [x,y]of A)v.push([x,y,zOf(d)]);for(let k=6;k>=0;k--)v.push([-A[k][0],A[k][1],zOf(d)]);}
  const look=k=>{const j=k<7?k:13-k;return k===14||j===0||j===1?['trim','#0b0f12']:j===2?['trim',TRIM]:['paint',undefined];};
  for(let i=0;i+1<list.length;i++)for(let k=0;k<N;k++){const a=i*N+k,b=i*N+(k+1)%N,[mat,color]=look(k),q=[a,b,b+N,a+N];for(const f of [[q[0],q[1],q[2]],[q[0],q[2],q[3]]])faces.push({i:f,normal:[0,1,0],material:mat,color});}
  faces.push({i:Array.from({length:N},(_,k)=>N-1-k),normal:[0,0,1],material:'paint'},{i:Array.from({length:N},(_,k)=>(list.length-1)*N+k),normal:[0,0,-1],material:'paint'});
  const body={v,faces,closed:true,material:'paint',component:'body',crease:.965};orientSolid(body);body.faces=body.faces.filter(f=>Math.hypot(...f.normal)>.5);m.parts.push(body);
  // ---- glass: the windscreen, the glass roof and rear screen, the side windows
  const G=detail===0?.4:.06,top=(d0,d1,n,inset,off,mat,color)=>panel(m,rowsOf(d0,d1,G).map(d=>{const k=inset/(T(t.x5,d)||1);return [on(1,d,6,k,off),on(1,d,6,.5,off),on(1,d,6,1,off),on(-1,d,6,.5,off),on(-1,d,6,k,off)];}),mat,color,[0,1,.2]);
  const nT=detail===0?4:12;
  top(.86,3.98,detail===0?8:24,.012,.0016,'trim',DARK);top(.90,1.98,nT,.035,.004,'glass',GLASS);top(2.0,2.86,nT,.035,.004,'glass',GLASS);top(2.885,3.93,nT,.035,.004,'glass',GLASS);
  for(const s of [-1,1]){
   // the window narrows to a point at each end
   const lo=d=>d>2.62?mix(.07,.80,Math.min(1,(d-2.62)/.68)):.07,win=(d0,d1,a,b,off,mat,color,n)=>panel(m,rowsOf(d0,d1,G).map(d=>{return [on(s,d,5,Math.min(b,lo(d)+a),off),on(s,d,5,b,off)];}),mat,color,[s,.4,0]);
   const n=detail===0?3:10;
   win(1.07,3.30,0,.93,.0016,'trim',DARK,detail===0?8:24);win(1.16,1.62,.06,.86,.004,'glass',GLASS,n);win(1.66,2.58,.06,.86,.004,'glass',GLASS,n);win(2.62,3.20,.06,.86,.004,'glass',GLASS,n);
   // headlamp: a small triangle on the fold beside the hood; the marker and camera blade behind the front wheel
   panel(m,[[on(s,.13,5,.15,.002),on(s,.13,5,.95,.002)],[on(s,.40,5,.30,.002),on(s,.40,5,.95,.002)]],'trim',DARK,[0,1,.5]);
   panel(m,[[on(s,.20,5,.30,.0045),on(s,.20,5,.86,.0045)],[on(s,.385,5,.38,.0045),on(s,.385,5,.90,.0045)]],'head','#eef6ff',[0,1,.5]);
   panel(m,[[side(s,1.24,.655,.002),side(s,1.24,.700,.002)],[side(s,1.50,.678,.002),side(s,1.50,.705,.002)]],'trim',DARK,[s,0,0]);
   panel(m,[[side(s,1.27,.668,.0045),side(s,1.27,.688,.0045)],[side(s,1.36,.674,.0045),side(s,1.36,.692,.0045)]],'tail','#ff5a1f',[s,0,0]);
   if(detail>0){
    // door: its leaning front edge, its rear edge, and the hood and tail joints
    const joint=(a,b,w=.0035)=>{const k=8,rows=[];for(let i=0;i<=k;i++){const d=mix(a[0],b[0],i/k),y=mix(a[1],b[1],i/k);rows.push([side(s,d-w,y,.0018),side(s,d+w,y,.0018)]);}panel(m,rows,'seam','#2b3138',[s,0,0]);};
    joint([1.40,.80],[1.53,.26]);joint([2.63,.90],[2.45,.32]);joint([4.06,.90],[4.16,.48]);
    panel(m,[.03,.2,.4,.6,.82].map(d=>[on(s,d,6,0,.0018),on(s,d,6,.012,.0018)]),'seam','#2b3138',[0,1,.3]);
   }
   doorMirror(m,s,[s*(T(t.x4,1.5)+.005),T(t.y4,1.5)+.02,zOf(1.5)],{reach:.11,w:.15,h:.075,lift:.045,stalk:DARK,color:DARK,detail});
  }
  if(detail>0)panel(m,[[-1,0,1].map(q=>[q*T(t.x5,.66),mix(T(t.y6,.66),T(t.y5,.66),Math.abs(q))+.002,zOf(.66)]),[-1,0,1].map(q=>[q*T(t.x5,.668),mix(T(t.y6,.668),T(t.y5,.668),Math.abs(q))+.002,zOf(.668)])],'seam','#2b3138',[0,1,.3]);
  // a thin lip under the nose, its corners swept back
  prism8(m,[[-.84,.135,half-.36],[.84,.135,half-.36],[.72,.135,half-.012],[-.72,.135,half-.012],[-.84,.165,half-.36],[.84,.165,half-.36],[.715,.16,half-.02],[-.715,.16,half-.02]],'trim',TRIM);
  for(const s of [-1,1])prism8(m,[[s*.60,.16,half-.16],[s*.70,.16,half-.04],[s*.82,.16,half-.34],[s*.70,.16,half-.36],[s*.60,.27,half-.16],[s*.715,.27,half-.015],[s*.865,.25,half-.34],[s*.70,.27,half-.36]],'trim',TRIM);
  // ---- nose: the light bar across the edge of the hood, a dark panel and the opening below it
  flat(m,half+.002,[[-.70,.292],[.70,.292],[.685,.452],[-.685,.452]],'trim','#1a222b',1);
  flat(m,half+.0045,[[-.60,.300],[.60,.300],[.57,.350],[-.57,.350]],'trim',DARK,1);
  flat(m,half+.0045,[[-.685,.458],[.685,.458],[.685,.470],[-.685,.470]],'head','#f4f8ff',1);
  // ---- tail: the light across a black band, the plate, and a black diffuser with four nozzles
  const B=-half-.002;
  flat(m,B,[[-.855,.805],[.855,.805],[.845,.895],[-.845,.895]],'trim',DARK,-1);
  flat(m,B-.0025,[[-.835,.832],[.835,.832],[.835,.848],[-.835,.848]],'tail',undefined,-1);
  flat(m,B-.0025,[[-.40,.866],[.40,.866],[.40,.878],[-.40,.878]],'tail',undefined,-1);
  flat(m,B,[[-.90,.47],[.90,.47],[.90,.655],[-.90,.655]],'trim',TRIM,-1);
  flat(m,B-.0025,[[-.155,.665],[.155,.665],[.155,.775],[-.155,.775]],'plate','#e2e3dc',-1);
  prism8(m,[[-.78,.17,-half+.34],[.78,.17,-half+.34],[.78,.45,-half+.34],[-.78,.45,-half+.34],[-.66,.22,-half+.02],[.66,.22,-half+.02],[.72,.50,-half+.005],[-.72,.50,-half+.005]],'trim',TRIM);
  if(detail>0)for(const x of [-.45,-.15,.15,.45])box(m,x,.20,-half+.10,.018,.20,.20,'trim',DARK);
  for(const x of [-.33,-.11,.11,.33])exhaustTip(m,x,.535,-half+.004,.042,.05,detail,'#c9ced2');
  // ---- wheels: six flat blades
  const style={...W10,spokes:6,twin:false,spokeW:[.034,.046],spoke:'#14171b',face:'#23282e',lip:'#8d959c',caliper:'#c98a3a'};
  for(const s of [-1,1]){wheelSet(m,{...style,R,width:.255,rim:.262,disc:.20,caliperA:-PI/2-.3,side:s,x:s*(W/2-.15),z:zOf(dF)},detail);wheelSet(m,{...style,R,width:.315,rim:.262,disc:.19,caliperA:PI/2+.3,side:s,x:s*(W/2-.172),z:zOf(dR)},detail);}
  m.bounds={min:[-W/2-.1,0,-half-.25],max:[W/2+.1,H+.15,half+.15]};return m;
 };
}
