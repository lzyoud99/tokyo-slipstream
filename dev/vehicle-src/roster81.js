/* ------------------------------ Road cars (v110.81) -------------------
 * C6 Z06, G35 coupe, DeLorean, Beetle and a striped Camaro, drawn for this game with the same body builder as the Supra
 * and the R34. Profiles are [distance from the nose, height] in metres. The sizes are from memory and have not been
 * checked against a source or a photo (docs/VEHICLE-SHAPE-CHECK.md). There are no badges or film markings. Names and
 * designs are not cleared for a public or paid release. */
{
 const car=(id,cfg)=>{
  const {name,D,PM,w,wheels,style,cabin,draw}=cfg,S=fleetSpecM(PM,D),G=glassM(S,D);
  C[id]={name,l:D.L,w,h:D.H,ax:[PM.fOH/D.L,(PM.fOH+D.wb)/D.L],roof:[.3,.45,.65,.8],belt:.66,nose:.5,tail:.65,cabin};
  FLEET[id]=(paint,ed,detail)=>buildGenerated({id,name,cabin,w,h:D.H,spec:S,paint,...G,...cfg.glassOver,wheels,wheelStyle:style,details:draw},paint,ed,detail);
 };
 const round=(c,x,y,r,face,mat,col)=>{const {m,frame}=c;for(const s of [-1,1]){decal[face](m,ellipse(s*x,y,r+.014,r+.014,24),'trim',frame,.0016);decal[face](m,ellipse(s*x,y,r,r,24),mat,col,.0028);}};
 const plate=(c,y,half=.22)=>decal.rear(c.m,[[-half,y],[half,y],[half,y+.12],[-half,y+.12]],'plate','#e2e3dc',.0018);
 const wheelPair=(Rf,wf,Rr,wr,x,xr=x,rim=.2413)=>[{R:Rf,width:wf,rim,x,disc:.18,caliperA:-PI/2-.3},{R:Rr,width:wr,rim,x:xr,disc:.17,caliperA:PI/2+.3}];

 car('c6z06',{name:'Corvette C6 Z06 (cammed)',w:1.928,cabin:'corvette',
  D:{L:4.46,H:1.244,wb:2.685,Wf:.945,Wr:.964,waist:.05,roof:.52,aBase:.72,cBase:.56,beltIn:.20,crestIn:.09,hood:.60,floor:.12,sill:.15,noseBottom:.13,tailBottom:.25,yw:.52,fr:.52,rr:.30,tipF:.60,tipR:.84,wheels:[{R:.33},{R:.345}],archGap:.04},
  PM:{fOH:.88,top:[[0,.46],[.05,.56],[.3,.68],[.88,.79],[1.45,.88],[1.62,.91],[1.95,1.09],[2.25,1.21],[2.55,1.244],[2.85,1.225],[3.2,1.15],[3.6,1.05],[3.95,.99],[4.3,.97],[4.46,.86]],
   belt:[[1.62,.91],[2.4,.93],[3.2,.97],[3.75,1.0]],shoulder:[[0,.48],[.3,.66],[.88,.81],[1.6,.86],[2.4,.86],[3.2,.90],[3.6,.94],[4.2,.95],[4.46,.86]],ws:1.62,roofF:2.28,roofR:2.80,rw:3.75,
   dlo:[[1.72,.93],[2.02,1.09],[2.3,1.19],[2.75,1.195],[3.05,1.12],[3.2,1.0],[2.5,.95]],glass:[[[1.80,.945],[2.05,1.08],[2.32,1.165],[2.70,1.17],[2.74,.965]],[[2.81,1.165],[3.0,1.115],[3.12,1.01],[2.83,.975]]]},
  wheels:wheelPair(.33,.275,.345,.325,.81,.805),style:{...W10,spokes:5,twin:true,twinGap:.10,twinSpread:.05,spoke:'#24282d',face:'#8d959c',caliper:'#c3202b'},
  draw:c=>{const {m,sec,half,zF,zR,dark,frame,carbon,detail}=c;
   stdBody(c,{cuts:[zF-.62,zR+.66],handle:[zR+1.0,.80],mirror:[zF-.62,.90,.13,.18,.09],sill:[zF-.42,zR+.42,.12,.19]});
   // the long vent behind each front wheel, and the small duct ahead of each rear one
   sides(m,[[zF-.40,.66],[zF-.66,.62],[zF-.60,.36],[zF-.42,.34]],'grille',dark,.0018);sides(m,[[zR+.52,.56],[zR+.44,.60],[zR+.43,.42],[zR+.50,.40]],'grille',dark,.0018);
   pairF(m,[[.52,.545],[.86,.60],[.84,.68],[.60,.64]],'trim',frame,.0016);pairF(m,[[.55,.555],[.83,.605],[.81,.665],[.61,.63]],'glass','#2a3a47',.0024);pairF(m,ellipse(.64,.60,.026,.026,16),'head','#f2f8ff',.0032);pairF(m,ellipse(.74,.618,.026,.026,16),'head','#f2f8ff',.0032);
   decal.front(m,[[-.52,.20],[.52,.20],[.58,.40],[-.58,.40]],'grille',dark,.002);for(const y of [.26,.32])decal.front(m,[[-.54,y],[.54,y],[.54,y+.01],[-.54,y+.01]],'trim','#2a3036',.0028);
   pairF(m,[[.66,.20],[.84,.22],[.82,.34],[.68,.34]],'grille',dark,.002);decal.front(m,[[-.84,.11],[.84,.11],[.82,.15],[-.82,.15]],'trim',carbon,.0016);
   // the raised hood over the big cam's intake, with a dark slot at its front edge
   const zh=zF-.32;decal.top(m,[[-.30,zh+.42],[.30,zh+.42],[.38,zh-.28],[-.38,zh-.28]],'paint',undefined,.006);decal.top(m,[[-.26,zh+.40],[.26,zh+.40],[.26,zh+.35],[-.26,zh+.35]],'grille',dark,.0085);
   for(const x of [.46,.71])round(c,x,.80,.068,'rear','tail');
   decal.rear(m,[[-.88,.19],[.88,.19],[.84,.42],[-.84,.42]],'trim',carbon,.0014);plate(c,.52);
   for(const x of [-.21,-.07,.07,.21])exhaustTip(m,x,.34,-half+.01,.052,.10,detail);
   rearWing(m,{span:.74,z0:-half+.02,z1:-half+.15,y:1.005,t:.018,col:carbon,posts:[-.5,0,.5],base:(x,z)=>topY(sec,z,x),plate:carbon});
  }});

 car('g35',{name:'Infiniti G35 Coupe',w:1.816,cabin:'gtr',
  D:{L:4.628,H:1.392,wb:2.85,Wf:.895,Wr:.908,waist:.03,roof:.54,aBase:.70,cBase:.56,beltIn:.17,crestIn:.07,hood:.64,floor:.14,sill:.17,noseBottom:.16,tailBottom:.27,yw:.55,fr:.45,rr:.36,tipF:.66,tipR:.78,wheels:[{R:.33},{R:.335}],archGap:.04},
  PM:{fOH:.83,top:[[0,.52],[.05,.63],[.3,.75],[.83,.85],[1.3,.92],[1.45,.95],[1.85,1.20],[2.2,1.355],[2.6,1.392],[3.0,1.365],[3.4,1.26],[3.8,1.12],[4.1,1.06],[4.5,1.04],[4.628,.92]],
   belt:[[1.45,.95],[2.4,.97],[3.3,1.01],[3.95,1.06]],shoulder:[[0,.54],[.3,.73],[.83,.84],[1.5,.88],[2.6,.90],[3.4,.94],[4.1,.98],[4.5,.97],[4.628,.90]],ws:1.45,roofF:2.2,roofR:3.05,rw:3.95,
   dlo:[[1.56,.97],[1.93,1.19],[2.24,1.325],[3.0,1.315],[3.45,1.19],[3.62,1.05],[2.6,.995]],glass:[[[1.65,.985],[1.97,1.18],[2.27,1.295],[2.82,1.295],[2.86,1.01]],[[2.94,1.29],[3.38,1.17],[3.50,1.055],[2.96,1.02]]]},
  wheels:wheelPair(.33,.235,.335,.255,.755),style:{...W5,twin:false,spokes:5,spoke:'#8d949a',face:'#d3d8dc',caliper:'#b9a24a'},
  draw:c=>{const {m,half,zF,zR,dark,frame,carbon,detail}=c;
   stdBody(c,{cuts:[zF-.52,zR+.66],handle:[zR+1.02,.86],mirror:[zF-.50,.96,.13,.19,.10],sill:[zF-.40,zR+.40,.14,.21]});
   pairF(m,[[.44,.62],[.82,.60],[.80,.76],[.56,.74]],'trim',frame,.0016);pairF(m,[[.47,.63],[.79,.615],[.77,.745],[.57,.725]],'glass','#2a3a47',.0024);pairF(m,ellipse(.58,.68,.034,.034,18),'head','#f2f8ff',.0032);pairF(m,ellipse(.69,.685,.034,.034,18),'head','#f2f8ff',.0032);
   decal.front(m,[[-.31,.60],[.31,.60],[.37,.72],[-.37,.72]],'metal','#aeb6bc',.0016);decal.front(m,[[-.285,.612],[.285,.612],[.34,.708],[-.34,.708]],'grille',dark,.0026);for(const y of [.636,.664])decal.front(m,[[-.30,y],[.30,y],[.30,y+.008],[-.30,y+.008]],'metal','#7d868d',.0034);
   decal.front(m,[[-.48,.24],[.48,.24],[.52,.42],[-.52,.42]],'grille',dark,.002);round(c,.68,.34,.045,'front','head','#eef4fa');
   decal.front(m,[[-.82,.14],[.82,.14],[.80,.18],[-.80,.18]],'trim',carbon,.0016);
   pairR(m,[[.46,.74],[.80,.73],[.79,.93],[.58,.92]],'trim',frame,.0016);pairR(m,[[.49,.75],[.78,.742],[.77,.915],[.60,.908]],'tail',undefined,.0026);for(const y of [.79,.85])pairR(m,ellipse(.69,y,.022,.022,14),'tail','#ff8a8a',.0034);
   decal.rear(m,[[-.82,.22],[.82,.22],[.80,.36],[-.80,.36]],'trim',carbon,.0014);plate(c,.60);
   for(const x of [-.52,.52])exhaustTip(m,x,.30,-half+.01,.052,.11,detail);
  }});

 car('delorean',{name:'DeLorean DMC-12',w:1.857,cabin:'custom',glassOver:{},
  D:{L:4.267,H:1.14,wb:2.413,Wf:.905,Wr:.9285,waist:0,angular:true,roof:.55,aBase:.72,cBase:.60,beltIn:.18,crestIn:.05,hood:.74,floor:.14,sill:.18,noseBottom:.18,tailBottom:.28,yw:.56,fr:.18,rr:.14,tipF:.90,tipR:.94,wheels:[{R:.305},{R:.325}],archGap:.04},
  PM:{fOH:.93,top:[[0,.50],[.04,.60],[.5,.69],[1.2,.79],[1.35,.81],[1.8,1.00],[2.1,1.11],[2.35,1.14],[2.7,1.125],[3.1,1.06],[3.6,.97],[4.2,.88],[4.267,.80]],
   belt:[[1.35,.81],[2.3,.83],[3.1,.86],[3.75,.92]],shoulder:[[0,.52],[.5,.68],[1.2,.765],[2.3,.80],[3.1,.83],[3.75,.86],[4.2,.86],[4.267,.80]],ws:1.35,roofF:2.1,roofR:2.7,rw:3.75,
   dlo:[[1.46,.83],[1.86,.985],[2.14,1.075],[2.62,1.075],[2.95,.90],[2.4,.85]],glass:[[[1.55,.84],[1.88,.97],[2.16,1.05],[2.56,1.05],[2.80,.905],[2.4,.862]]]},
  wheels:wheelPair(.305,.195,.325,.235,.775,.785,.19),style:{...W10,spokes:10,spoke:'#8b9298',face:'#c6ccd1',lip:'#aab1b7',caliper:'#4a5157'},
  draw:c=>{const {m,sec,S,half,zF,zR,dark,frame,detail}=c,zm=S.map.zm;
   // doors that hinge at the roof: their joints run up and over it
   stdBody(c,{cuts:[zF-.52,zR+.78],cutTop:1.10,mirror:[zF-.50,.82,.12,.17,.10],sill:[half-.06,-half+.06,.30,.345],sillCol:'#23282d'});
   for(const s of [-1,1])surfaceLine(m,[[s*.10,3,zm(2.12)],[s*.10,3,zm(2.40)],[s*.10,3,zm(2.68)]],.006,'seam','#2c343b',1,.001);
   sides(m,[[zm(2.84),.885],[zm(3.06),.89],[zm(3.06),.955],[zm(2.95),.965]],'grille',dark,.0018);
   decal.front(m,[[-.84,.455],[.84,.455],[.84,.575],[-.84,.575]],'trim',frame,.0014);for(const x of [.50,.71]){pairF(m,[[x-.09,.470],[x+.09,.470],[x+.09,.560],[x-.09,.560]],'head','#f2f8ff',.0028);}
   decal.front(m,[[-.37,.47],[.37,.47],[.37,.56],[-.37,.56]],'grille',dark,.0024);for(const y of [.49,.515,.54])decal.front(m,[[-.36,y],[.36,y],[.36,y+.006],[-.36,y+.006]],'trim','#3b434a',.0032);
   decal.front(m,[[-.86,.23],[.86,.23],[.86,.40],[-.86,.40]],'trim','#2b3136',.0014);
   // black slats over the engine, following the sloping back
   for(let k=0;k<(detail>0?7:3);k++){const d=2.95+k*(detail>0?.12:.28),z=zm(d);box(m,0,topY(sec,z,0)+.004,z,.98,.022,.075,'trim','#1b1f23');}
   // six square segments a side between black bars
   decal.rear(m,[[-.84,.60],[.84,.60],[.84,.79],[-.84,.79]],'trim',frame,.0014);
   for(const s of [-1,1])for(let i=0;i<3;i++)for(let j=0;j<2;j++){const x=s*(.42+i*.14),y=.615+j*.085;decal.rear(m,[[x-.062,y],[x+.062,y],[x+.062,y+.075],[x-.062,y+.075]],'tail',i===0&&j===0?'#f0ead8':i===2?'#ee8a2e':undefined,.0028);}
   decal.rear(m,[[-.86,.30],[.86,.30],[.86,.46],[-.86,.46]],'trim','#2b3136',.0014);plate(c,.635,.17);
   for(const x of [-.50,.50])exhaustTip(m,x,.27,-half+.02,.034,.09,detail);
  }});

 car('beetle',{name:'Volkswagen Beetle',w:1.54,cabin:'miata',
  D:{L:4.07,H:1.50,wb:2.40,Wf:.755,Wr:.77,waist:.02,roof:.46,aBase:.55,cBase:.50,beltIn:.16,crestIn:.10,crestInH:.16,hood:.56,floor:.19,sill:.24,noseBottom:.28,tailBottom:.30,yw:.50,fr:.75,rr:.80,tipF:.52,tipR:.50,wheels:[{R:.325},{R:.325}],archGap:.055},
  PM:{fOH:.78,top:[[0,.46],[.06,.60],[.25,.78],[.6,.92],[1.0,1.00],[1.2,1.03],[1.4,1.25],[1.6,1.42],[1.9,1.495],[2.2,1.50],[2.6,1.45],[3.0,1.31],[3.4,1.07],[3.75,.81],[3.98,.59],[4.07,.45]],
   belt:[[1.2,1.00],[2.2,1.01],[3.1,1.00]],shoulder:[[0,.46],[.3,.68],[.78,.80],[1.3,.86],[2.4,.88],[3.1,.84],[3.5,.74],[3.8,.62],[4.07,.45]],ws:1.2,roofF:1.62,roofR:2.60,rw:3.15,cabBlend:.2,
   dlo:[[1.30,1.04],[1.48,1.26],[1.66,1.40],[2.55,1.385],[2.92,1.22],[2.98,1.04]],glass:[[[1.39,1.06],[1.53,1.25],[1.69,1.365],[2.20,1.365],[2.20,1.06]],[[2.28,1.365],[2.52,1.355],[2.83,1.205],[2.87,1.06],[2.28,1.06]]]},
  wheels:wheelPair(.325,.165,.325,.165,.655,.655,.19),style:{...W10,spokes:8,spoke:'#c3c8cc',face:'#eceff1',lip:'#d8dde1',cap:'#d8dde1',caliper:'#4a5157'},
  draw:c=>{const {m,half,zF,zR,dark,frame,detail}=c,chrome='#c9ced3';
   stdBody(c,{cuts:[zF-.46,zR+.62],handle:[zR+.92,.92],mirror:[zF-.46,1.02,.11,.12,.10],mirrorCol:chrome});
   // running boards between the wheels, and a bright strip along each side
   for(const s of [-1,1])box(m,s*.72,.225,(zF+zR)/2,.12,.035,Math.abs(zF-zR)-.86,'trim','#1d2125');
   sides(m,[[zF-.44,.800],[zR+.44,.800],[zR+.44,.812],[zF-.44,.812]],'metal',chrome,.0018);
   for(const s of [-1,1]){decal.front(m,ellipse(s*.50,.66,.105,.115,28),'metal',chrome,.0016);decal.front(m,ellipse(s*.50,.66,.088,.098,28),'head','#f2f8ff',.0028);}
   pairF(m,ellipse(.50,.505,.034,.026,16),'tail','#f0a23a',.0028);
   // curved-look bumpers on brackets, and small round-cornered tail lamps
   box(m,0,.42,half+.035,1.26,.075,.05,'metal',chrome);box(m,0,.42,-half-.035,1.26,.075,.05,'metal',chrome);
   for(const s of [-1,1]){box(m,s*.34,.425,half-.01,.05,.05,.10,'metal','#8f979d');box(m,s*.34,.425,-half+.01,.05,.05,.10,'metal','#8f979d');}
   pairR(m,roundRect(.50,.60,.10,.17,.045),'metal',chrome,.0016);pairR(m,roundRect(.50,.60,.078,.148,.036),'tail',undefined,.0028);
   // air slots below the rear window
   if(detail>0)for(let k=0;k<5;k++)for(const s of [-1,1])decal.rear(m,[[s*(.06+k*.045)-.008,.90],[s*(.06+k*.045)+.008,.90],[s*(.06+k*.045)+.008,.985],[s*(.06+k*.045)-.008,.985]],'grille',dark,.0022);
   decal.rear(m,[[-.17,.55],[.17,.55],[.17,.66],[-.17,.66]],'plate','#e2e3dc',.0018);
   for(const x of [-.23,.23])exhaustTip(m,x,.30,-half+.02,.024,.13,detail,chrome);void frame;
  }});

 car('camaro',{name:'Chevrolet Camaro (Bumblebee stripes)',w:1.918,cabin:'mustang',
  D:{L:4.836,H:1.377,wb:2.852,Wf:.945,Wr:.959,waist:.05,roof:.55,aBase:.72,cBase:.60,beltIn:.17,crestIn:.06,hood:.70,floor:.14,sill:.18,noseBottom:.15,tailBottom:.28,yw:.56,fr:.34,rr:.26,tipF:.80,tipR:.86,wheels:[{R:.355},{R:.36}],archGap:.045},
  PM:{fOH:.95,top:[[0,.58],[.04,.74],[.3,.84],[.95,.92],[1.5,.97],[1.7,.99],[2.05,1.20],[2.35,1.34],[2.7,1.377],[3.1,1.355],[3.5,1.25],[3.9,1.12],[4.2,1.08],[4.7,1.07],[4.836,.95]],
   belt:[[1.7,.99],[2.6,1.01],[3.4,1.05],[3.98,1.09]],shoulder:[[0,.60],[.3,.82],[.95,.90],[1.7,.93],[2.6,.94],[3.2,.98],[3.7,1.02],[4.4,1.02],[4.836,.94]],ws:1.7,roofF:2.38,roofR:3.15,rw:3.98,
   dlo:[[1.82,1.02],[2.15,1.205],[2.43,1.305],[3.10,1.30],[3.48,1.17],[3.50,1.08],[2.6,1.035]],glass:[[[1.91,1.035],[2.18,1.19],[2.45,1.28],[2.95,1.28],[2.98,1.06]],[[3.06,1.275],[3.40,1.16],[3.41,1.09],[3.07,1.07]]]},
  wheels:wheelPair(.355,.255,.36,.285,.80,.80,.254),style:{...W5,spoke:'#1b1e22',face:'#2e3339',caliper:'#d8a51e'},
  draw:c=>{const {m,sec,S,half,zF,zR,dark,frame,carbon,detail}=c,black='#101316',zm=S.map.zm;
   stdBody(c,{cuts:[zF-.62,zR+.68],handle:[zR+1.04,.90],mirror:[zF-.60,1.0,.13,.20,.11],sill:[zF-.44,zR+.44,.14,.22]});
   // two broad stripes over the hood, roof and tail
   for(const s of [-1,1])for(const [a,b] of [[.30,1.60],[2.46,3.08],[4.06,4.74]]){const n=detail>0?6:2;for(let k=0;k<n;k++){const z0=zm(a+(b-a)*k/n),z1=zm(a+(b-a)*(k+1)/n);decal.top(m,[[s*.10,z0],[s*.36,z0],[s*.36,z1],[s*.10,z1]],'accent',black,.002);}}
   decal.front(m,[[-.84,.60],[.84,.60],[.80,.77],[-.80,.77]],'trim',black,.0014);decal.front(m,[[-.52,.615],[.52,.615],[.50,.755],[-.50,.755]],'grille',dark,.0022);
   if(detail>0)for(const y of [.65,.69,.73])decal.front(m,[[-.50,y],[.50,y],[.50,y+.007],[-.50,y+.007]],'trim','#31373d',.003);
   for(const s of [-1,1]){decal.front(m,ellipse(s*.66,.685,.074,.066,24),'metal','#aab2b8',.0022);decal.front(m,ellipse(s*.66,.685,.054,.048,24),'head','#f2f8ff',.0034);}
   decal.front(m,[[-.58,.26],[.58,.26],[.62,.46],[-.62,.46]],'grille',dark,.002);pairF(m,[[.69,.28],[.85,.30],[.84,.44],[.70,.43]],'grille',dark,.002);decal.front(m,[[-.88,.14],[.88,.14],[.86,.19],[-.86,.19]],'trim',carbon,.0016);
   // three cut lines ahead of each rear wheel
   if(detail>0)for(let k=0;k<3;k++)sides(m,[[zR+.58+k*.06,.90],[zR+.60+k*.06,.90],[zR+.56+k*.06,.74],[zR+.54+k*.06,.74]],'grille',dark,.0018);
   decal.rear(m,[[-.84,.76],[.84,.76],[.82,.95],[-.82,.95]],'trim',black,.0014);for(const s of [-1,1])for(const x of [.47,.69]){decal.rear(m,roundRect(s*x,.855,.185,.115,.035),'tail',undefined,.0026);decal.rear(m,roundRect(s*x,.855,.10,.045,.018),'tail','#ff8a8a',.0034);}
   decal.rear(m,[[-.86,.24],[.86,.24],[.83,.46],[-.83,.46]],'trim',carbon,.0014);plate(c,.56);
   for(const x of [-.56,.56])exhaustTip(m,x,.32,-half+.01,.058,.11,detail);
   rearWing(m,{span:.78,z0:-half+.03,z1:-half+.20,y:1.125,t:.022,col:black,posts:[-.6,.6],base:(x,z)=>topY(sec,z,x),plate:black});
  }});
}
