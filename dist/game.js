'use strict';
(() => {
const $ = id => document.getElementById(id);
const canvas = $('road'), ctx = canvas.getContext('2d', {alpha:false});
const shell = $('gameShell'), keys = new Set();
const clamp = (n,a,b)=>Math.max(a,Math.min(b,n)), lerp=(a,b,t)=>a+(b-a)*t;
const rand=(a,b)=>a+Math.random()*(b-a), lanes=[-.75,-.25,.25,.75];
// One world metre is 120 units: lane and body dimensions share the speed/distance scale.
const UNITS_PER_METRE=120;
const EXIT_SPLIT_LEAD=90000,EXIT_SPLIT_RAMP=.075,EXIT_MERGE_CLEARANCE=220000,EXIT_BRANCH_DISTANCE=180000,EXIT_LOOP_DISTANCE=180000,EXIT_LOOP_START=.42,EXIT_LOOP_END=.69,EXIT_LANE_INNER=.31,EXIT_LANE_OUTER_START=.82,EXIT_LANE_OUTER_END=.64;
const DRIVING={motionScale:UNITS_PER_METRE/3.6,trafficMax:142};
const TRAFFIC_FAR=150000,RENDER_FAR=130000;
// Base engine power: Porsche Newsroom 2020 Turbo S premiere; Ford 2020 Mustang technical specifications.
const CARS={
 porsche:{name:'Porsche 911 Turbo S',caption:'PORSCHE 911',trim:'TURBO S / 992',length:544,mass:1640,power:478000,drag:.68,traction:10.65,brake:12,stockTop:330,idle:850,redline:7200,cylinders:6,sound:0,width:.29,short:'911',gears:[67,110,158,207,260,318,390,475]},
 mustang:{name:'Cammed Mustang GT500',caption:'MUSTANG GT500',trim:'CAMMED / SUPERCHARGED V8',length:580,mass:1900,power:567000,drag:.79,traction:8.6,brake:11.4,stockTop:310,idle:950,redline:7500,cylinders:8,sound:1,width:.29,short:'GT500',gears:[74,116,164,213,268,330,430]},
 roadster:{name:'Tesla Roadster Rocket',caption:'TESLA ROADSTER',trim:'ROCKET / THRUST / FAN GRIP',length:570,width:.30,mass:1850,power:1100000,drag:.53,traction:17.5,brake:13,stockTop:430,idle:0,redline:18000,cylinders:0,sound:5,electric:true,short:'ROCKET',gears:[650]},
 ninja:{name:'Kawasaki Ninja H2',caption:'KAWASAKI NINJA H2',trim:'SUPERCHARGED / INLINE FOUR',length:250,width:.116,mass:318,power:179000,drag:.34,traction:10.8,brake:11.5,stockTop:330,idle:1400,redline:14000,cylinders:4,sound:4,bike:true,short:'H2',gears:[132,177,220,261,306,370]},
 corvette:{name:'C8 Corvette Stingray',caption:'CORVETTE C8',trim:'STINGRAY Z51 / MID-ENGINE V8',length:556,width:.30,mass:1530,power:369000,drag:.65,traction:10.1,brake:12.1,stockTop:312,idle:800,redline:6500,cylinders:8,sound:2,short:'C8',gears:[71,112,158,205,256,311,375,442]},
 amg:{name:'Mercedes-AMG GT 63',caption:'MERCEDES-AMG GT',trim:'GT 63 / BITURBO V8 / AWD',length:567,width:.298,mass:1960,power:430000,drag:.68,traction:9.4,brake:12,stockTop:315,idle:800,redline:7200,cylinders:8,sound:3,short:'AMG',gears:[62,97,137,177,220,264,308,355,415]},
 // Combined hybrid output and high-revving V12; mass/drag and gearing are gameplay tuning.
 gtr:{name:'Nissan GT-R Nismo',caption:'NISSAN GT-R',trim:'NISMO / TWIN-TURBO V6 / AWD',length:565,width:.30,mass:1800,power:441000,drag:.72,traction:11.2,brake:12.3,stockTop:315,idle:800,redline:7100,cylinders:6,sound:0,short:'GT-R',gears:[62,103,149,196,250,315],mesh:true},
 supra:{name:'Toyota GR Supra',caption:'TOYOTA SUPRA',trim:'GR / INLINE SIX TURBO / RWD',length:526,width:.29,mass:1620,power:285000,drag:.62,traction:9.0,brake:11.6,stockTop:263,idle:750,redline:7000,cylinders:6,sound:0,short:'SUPRA',gears:[55,88,124,160,196,230,263,300],mesh:true},
 civic:{name:'Honda Civic Type R',caption:'CIVIC TYPE R',trim:'FL5 / 2.0 VTEC TURBO / FWD',length:551,width:.29,mass:1500,power:235000,drag:.66,traction:8.0,brake:11.8,stockTop:275,idle:850,redline:7000,cylinders:4,sound:4,short:'TYPE R',gears:[58,94,135,176,222,275],mesh:true},
 rs6:{name:'Audi RS 6 Avant',caption:'AUDI RS 6',trim:'PERFORMANCE / V8 WAGON / AWD',length:599,width:.305,mass:2180,power:463000,drag:.80,traction:10.6,brake:11.9,stockTop:305,idle:750,redline:6800,cylinders:8,sound:3,short:'RS 6',gears:[55,92,132,170,210,250,290,330],mesh:true},
 g63:{name:'Mercedes-AMG G 63',caption:'AMG G 63',trim:'BITURBO V8 / 4MATIC / SUV',length:584,width:.31,mass:2640,power:430000,drag:1.30,traction:8.0,brake:9.6,stockTop:220,idle:700,redline:6500,cylinders:8,sound:2,short:'G 63',gears:[45,72,100,128,152,174,195,212,225],mesh:true},
 raptor:{name:'Ford F-150 Raptor R',caption:'F-150 RAPTOR R',trim:'SUPERCHARGED V8 / OFF-ROAD PICKUP',length:708,width:.32,mass:2960,power:537000,drag:1.45,traction:7.4,brake:9.0,stockTop:180,idle:700,redline:6500,cylinders:8,sound:1,short:'RAPTOR',gears:[40,62,85,105,123,140,155,168,180,195],mesh:true},
 chiron:{name:'Bugatti Chiron Super Sport',caption:'BUGATTI CHIRON',trim:'SUPER SPORT / QUAD-TURBO W16',length:545,width:.31,mass:2070,power:1176000,drag:.74,traction:13.5,brake:13.5,stockTop:440,idle:950,redline:6900,cylinders:12,sound:6,short:'CHIRON',gears:[110,165,225,285,345,400,450],mesh:true},
 miata:{name:'Mazda MX-5 Miata',caption:'MAZDA MX-5',trim:'ND / 2.0 SKYACTIV / RWD',length:470,width:.27,mass:1140,power:135000,drag:.55,traction:8.3,brake:11.0,stockTop:220,idle:800,redline:7500,cylinders:4,sound:4,short:'MX-5',gears:[50,84,120,155,190,225],mesh:true},
 panigale:{name:'Ducati Panigale V4 R',caption:'DUCATI PANIGALE',trim:'V4 R / DESMOSEDICI STRADALE',length:255,width:.112,mass:290,power:177000,drag:.36,traction:10.9,brake:11.8,stockTop:320,idle:1300,redline:16000,cylinders:4,sound:4,bike:true,style:'sport',short:'V4 R',gears:[120,165,210,252,290,335],mesh:true},
 fatboy:{name:'Harley-Davidson Fat Boy',caption:'HARLEY FAT BOY',trim:'MILWAUKEE-EIGHT 114 / CRUISER',length:288,width:.13,mass:410,power:70000,drag:.62,traction:6.5,brake:8.2,stockTop:180,idle:900,redline:5500,cylinders:8,sound:1,bike:true,style:'cruiser',short:'FAT BOY',gears:[55,85,112,138,162,185],mesh:true},
 vespa:{name:'Vespa GTS 310',caption:'VESPA GTS',trim:'SUPER SPORT 310 / SCOOTER',length:234,width:.11,mass:245,power:18000,drag:.45,traction:4.5,brake:7.5,stockTop:129,idle:1600,redline:8500,cylinders:4,sound:4,bike:true,style:'scooter',short:'VESPA',gears:[135],mesh:true},
 revuelto:{name:'Lamborghini Revuelto',caption:'LAMBORGHINI REVUELTO',trim:'V12 HYBRID / AWD',length:594,width:.305,mass:1870,power:747000,drag:.67,traction:12.1,brake:12.8,stockTop:355,idle:900,redline:9500,cylinders:12,sound:6,short:'REVUELTO',gears:[79,126,179,231,281,335,394,465]}
};
// A compact highway network: the three garage starts connect to additional roads at marked exits.
const ROUTES={
 tokyo:{selectable:true,title:'Wangan Horizon run',badge:'湾岸線',code:'B',region:'JAPAN / TOKYO EXPRESSWAY',blurb:'Your car. Endless highway.<br>Find your line through the Tokyo night.',zone:'TOKYO',timeZone:'Asia/Tokyo',landscape:'tokyo',roadSeed:1201,turnMin:650,turnMax:1100,bendMin:50000,bendMax:82000,connections:[{label:'K1 YOKOHANE / HANEDA',to:'k1',side:1},{label:'C1 INNER CIRCULAR',to:'c1',side:-1},{label:'K1 YOKOHANE / YOKOHAMA',to:'k1',side:-1}]},
 'i95-miami':{selectable:true,title:'I-95 / Miami',badge:'MIAMI',code:'95',region:'FLORIDA / MIAMI',blurb:'South Florida after dark.<br>Take I-95 through the Miami skyline and its maze of interchanges.',zone:'MIAMI',timeZone:'America/New_York',landscape:'miami',roadSeed:9501,turnMin:700,turnMax:1250,bendMin:30000,bendMax:55000,connections:[{label:'I-595 WEST / I-75',to:'i595',side:1},{label:"FLORIDA'S TURNPIKE NORTH",to:'turnpike',side:-1},{label:'SR 826 / PALMETTO NORTH',to:'palmetto',side:1}]},
 'i95-west-palm':{selectable:true,title:'I-95 / West Palm Beach',badge:'WEST PALM',code:'95',region:'FLORIDA / PALM BEACH COUNTY',blurb:'Palm Beach County to the horizon.<br>Follow I-95 past the coast.',zone:'WEST PALM BEACH',timeZone:'America/New_York',landscape:'west-palm',roadSeed:9542,turnMin:500,turnMax:1000,bendMin:42000,bendMax:76000,connections:[{label:"FLORIDA'S TURNPIKE SOUTH",to:'turnpike',side:1},{label:'SR 710 WEST',to:'turnpike',side:-1},{label:'I-95 SOUTH / MIAMI',to:'i95-miami',side:1}]},
 i595:{title:'I-595 WEST / EVERGLADES',badge:'I-595',code:'W',region:'FLORIDA / BROWARD COUNTY',blurb:'Across the western edge of Broward County.',zone:'FORT LAUDERDALE',timeZone:'America/New_York',landscape:'everglades',roadSeed:5951,turnMin:750,turnMax:1400,bendMin:37000,bendMax:65000,connections:[{label:'I-75 NORTH / ALLIGATOR ALLEY',to:'i75',side:1},{label:'I-95 EAST / FORT LAUDERDALE',to:'i95-miami',side:-1}]},
 i75:{title:'I-75 / ALLIGATOR ALLEY',badge:'I-75',code:'W',region:'FLORIDA / EVERGLADES',blurb:'Open sky, long bridges, and the Everglades.',zone:'EVERGLADES',timeZone:'America/New_York',landscape:'everglades',roadSeed:7501,turnMin:700,turnMax:1350,bendMin:39000,bendMax:70000,connections:[{label:'I-595 EAST / FORT LAUDERDALE',to:'i595',side:-1},{label:'FLORIDA CITY / TURNPIKE',to:'turnpike',side:1}]},
 turnpike:{title:"FLORIDA'S TURNPIKE",badge:'FL TPKE',code:'FL',region:'FLORIDA / TURNPIKE',blurb:'The inland line between Miami and Palm Beach.',zone:'SOUTH FLORIDA',timeZone:'America/New_York',landscape:'west-palm',roadSeed:2701,turnMin:650,turnMax:1250,bendMin:36000,bendMax:65000,connections:[{label:'I-95 NORTH / WEST PALM BEACH',to:'i95-west-palm',side:1},{label:'I-95 SOUTH / MIAMI',to:'i95-miami',side:-1},{label:'I-595 WEST / I-75',to:'i595',side:1}]},
 palmetto:{title:'SR 826 / PALMETTO EXPRESSWAY',badge:'SR 826',code:'N',region:'FLORIDA / MIAMI-DADE',blurb:'A fast loop through northwest Miami-Dade.',zone:'MIAMI',timeZone:'America/New_York',landscape:'miami',roadSeed:8261,turnMin:850,turnMax:1500,bendMin:30000,bendMax:60000,connections:[{label:'SR 836 EAST / AIRPORT',to:'i95-miami',side:-1},{label:'FLORIDA TURNPIKE NORTH',to:'turnpike',side:1}]},
 k1:{title:'K1 YOKOHANE LINE',badge:'K1',code:'K1',region:'JAPAN / YOKOHANE ROUTE',blurb:'Leave the bay and follow the Yokohane line.',zone:'TOKYO',timeZone:'Asia/Tokyo',landscape:'tokyo',roadSeed:1001,turnMin:1000,turnMax:1800,bendMin:48000,bendMax:82000,connections:[{label:'WANGAN LINE / HANEDA',to:'tokyo',side:-1},{label:'C1 INNER CIRCULAR',to:'c1',side:1}]},
 c1:{title:'C1 INNER CIRCULAR',badge:'C1',code:'C1',region:'JAPAN / SHUTO EXPRESSWAY',blurb:'A tight loop beneath the Tokyo towers.',zone:'TOKYO',timeZone:'Asia/Tokyo',landscape:'tokyo',roadSeed:1002,turnMin:1250,turnMax:2100,bendMin:36000,bendMax:68000,connections:[{label:'WANGAN LINE / BAYSHORE',to:'tokyo',side:1},{label:'K1 YOKOHANE / HANEDA',to:'k1',side:-1}]}
};
let selectedRoute='tokyo',activeRoute='tokyo';
try{const savedRoute=localStorage.getItem('tokyo-slipstream-route');if(ROUTES[savedRoute]?.selectable)selectedRoute=savedRoute;}catch{}
activeRoute=selectedRoute;
const VEHICLE={playerWidth:.29,trafficWidth:.29,playerLength:544,roadHalf:800,playerRear:180};
const playerFront=()=>VEHICLE.playerRear+VEHICLE.playerLength;
let model='porsche',cameraX=-.25,throttle=0,engineRPM=850,gearIndex=0,shiftTime=0,throttleHeld=false,kickdownArmed=false,kickdownPull=false,bikePitch=0,roadSegments=[],roadSeed=1,roadRandom=null,roadPlan=null,exitEvents=[],nextExitWorld=0,exitIndex=0,exitTransition=null,exitSteeringIntent=-1;
const currentCar=()=>CARS[model];
const WEATHERS={night:{label:'Clear night',icon:'☾',temperature:'23°C',grip:1,wet:0,fog:0,day:false,snow:0},day:{label:'Clear day',icon:'☀',temperature:'26°C',grip:1,wet:0,fog:0,day:true,snow:0},rain:{label:'Rain',icon:'☂',temperature:'18°C',grip:.78,wet:.65,fog:.10,day:false,snow:0},storm:{label:'Storm',icon:'ϟ',temperature:'16°C',grip:.64,wet:1,fog:.26,day:false,snow:0},fog:{label:'Dense fog',icon:'≋',temperature:'12°C',grip:.88,wet:.12,fog:.83,day:false,snow:0},snow:{label:'Snow',icon:'❄',temperature:'−2°C',grip:.50,wet:.18,fog:.34,day:false,snow:1}};
let weather='night',aeroMode='grip',rocketAltitude=0,liftJets=false,turnJets=0,roadsterRoll=0,rocketStrafe=0,attachment='',roofBonusClock=0,roofBonusTotal=0,steeringSensitivity=1,weatherClock=0;
const atmosphere=()=>WEATHERS[weather];
const isRoadster=()=>model==='roadster';
const isBike=()=>!!currentCar().bike;
function inTunnel(z=0){if(onSpeedway())return false;if(routeSettings().landscape!=='tokyo')return false;const station=((world+z)%240000+240000)%240000;return station>80000&&station<135000;}

const paints={silver:['#c8d3d2','#849797','#455a61'],lime:['#c4ef6a','#799c3e','#3e5c2a'],blue:['#75a7c6','#40758e','#254958'],red:['#dc655a','#a13e3d','#5f2b31'],yellow:['#ffe476','#e9b72c','#986516'],purple:['#c09aef','#864ac7','#442568'],black:['#3b4650','#121a22','#05090f']};
let W=1400,H=750,DPR=1,mode='lobby',speed=0,playerX=-.25,steering=0,world=0,elapsed=0,simTime=0,boost=100,score=0,distance=0,passes=0,combo=1,comboLife=0,bestCombo=1;
let traffic=[],spawnClock=0,particles=[],topSpeed=320,speedPct=100,trafficDensity=25,camera='normal',driveSide='left',paint='silver',helmetPaint='lime',shake=0,impact=0,helpWasPlaying=false,ended=false,crashScene=null;
let loopCameraCache=null,loopCameraCacheWorld=NaN,loopCameraCacheExit=null;
let best=0,volumeOn=false,soundChosen=false,audio=null,engine=null,engineGain=null,masterGain=null,filter=null,lastAudio=0,noticeTime=0,noticeText='',boosting=false;
try{best=Number(localStorage.getItem('tokyo-slipstream-best')||0);paint=localStorage.getItem('tokyo-slipstream-paint')||'silver';if(!paints[paint])paint='silver';helmetPaint=localStorage.getItem('tokyo-slipstream-helmet')||'lime';if(!paints[helmetPaint])helmetPaint='lime';}catch{}
try{const m=localStorage.getItem('tokyo-slipstream-model');if(CARS[m])model=m;}catch{}
try{const saved=JSON.parse(localStorage.getItem('tokyo-slipstream-tuning')||'{}');if(saved.geometryVersion===2){if(Number.isFinite(saved.speedPct))speedPct=clamp(Math.round(saved.speedPct/5)*5,50,150);if(Number.isFinite(saved.trafficDensity))trafficDensity=clamp(Math.round(saved.trafficDensity),0,100);}if(Number.isFinite(saved.steeringSensitivity))steeringSensitivity=clamp(saved.steeringSensitivity,.5,3);if(CAMERA_VIEWS.includes(saved.camera))camera=saved.camera;if(['left','right'].includes(saved.driveSide))driveSide=saved.driveSide;}catch{}
try{const w=localStorage.getItem('tokyo-slipstream-weather');if(WEATHERS[w])weather=w;const a=localStorage.getItem('tokyo-slipstream-aero');if(['road','grip','drag'].includes(a))aeroMode=a;}catch{}
const CAMERA_VIEWS=['normal','far','low','hood','cockpit','bird'];
const CHASE_CAMS={police:{dist:1900,height:420,horizon:.26},normal:{dist:700,height:300,horizon:.30},far:{dist:1500,height:660,horizon:.24},low:{dist:430,height:118,horizon:.40}};
function chaseCam(){if(mode==='lobby')return CHASE_CAMS.normal;if(camera==='normal'&&typeof gameMode!=='undefined'&&gameMode==='police')return CHASE_CAMS.police;return CHASE_CAMS[camera]||CHASE_CAMS.normal;}
function activeView(){return mode==='lobby'?'normal':camera==='hood'?'cockpit':camera==='far'||camera==='low'?'normal':camera;}
function saveTuning(){try{localStorage.setItem('tokyo-slipstream-tuning',JSON.stringify({topSpeed,speedPct,trafficDensity,camera,driveSide,steeringSensitivity,geometryVersion:2}));}catch{}}
function routeSettings(){return ROUTES[activeRoute]||ROUTES.tokyo;}
function syncRouteUI(){const r=routeSettings();$('routeBadgeName').textContent=r.badge;$('routeBadgeCode').textContent=r.code;$('routeRegion').textContent=r.region;$('routeTitle').textContent=r.title;$('routeBlurb').innerHTML=r.blurb;$('zoneLabel').textContent=r.zone;$('routeSelect').value=selectedRoute;$('routeSelect').disabled=mode!=='lobby';if(typeof trackActive!=='undefined'&&onSpeedway()){const t=TRACKS[selectedTrack];$('routeBadgeName').textContent='OVAL';$('routeBadgeCode').textContent='NS';$('routeRegion').textContent='STOCK CAR SERIES / '+t.laps+' LAPS';$('routeTitle').textContent=t.name;}}
function selectRoute(id){if(!ROUTES[id]?.selectable||mode!=='lobby')return;selectedRoute=id;activeRoute=id;try{localStorage.setItem('tokyo-slipstream-route',id);}catch{}resetRoad(Math.floor(Math.random()*0x7fffffff));buildSky();syncTuning();}
function takeHighwayExit(exit){if(exitTransition||!ROUTES[exit.destination])return;if(gameMode==='police'&&heat>0){const bonus=heat*3000;score+=bonus;bustTimer=0;setTimeout(()=>announce('THEY FOLLOWED YOU OFF',`+${bonus.toLocaleString()} / STILL WANTED`,2.5),3200);}exitTransition={...exit,startX:playerX,distance:exit.loop?EXIT_LOOP_DISTANCE:EXIT_BRANCH_DISTANCE};loopCameraCacheWorld=NaN;traffic=[];spawnClock=Infinity;particles=[];announce(exit.loop?'TAKE THE LOOP RAMP':'EXIT RAMP',exit.label+' / FOLLOW THE RAMP',3);}
function finishHighwayExit(){if(!exitTransition)return;const destination=ROUTES[exitTransition.destination];if(!destination){exitTransition=null;return;}const mergeSide=exitTransition.side;activeRoute=exitTransition.destination;exitTransition=null;playerX=mergeSide*.75;cameraX=playerX;steering=0;traffic=[];spawnClock=5;particles=[];resetRoad((Math.floor(Math.random()*0x7fffffff)^destination.roadSeed)>>>0);buildSky();syncRouteUI();announce('RAMP MERGED',destination.title+' / '+(mergeSide>0?'RIGHT':'LEFT')+' LANE',2.4);}
function syncMenu(){if(shell.dataset.mode!==mode){shell.dataset.mode=mode;$('garageSettings').hidden=mode!=='lobby'&&mode!=='paused';$('rocketControls').hidden=!isRoadster()||mode!=='playing';}garageSettings.classList.toggle('pause-menu',mode==='paused');}
function syncModeUI(){const ms=$('modeSelect'),ts=$('trackSelect');if(!ms)return;ms.value=gameMode;$('trackSetting').hidden=gameMode!=='track';
 ts.innerHTML=Object.entries(TRACKS).map(([id,t])=>{let b=null;try{b=JSON.parse(localStorage.getItem('tokyo-slipstream-oval:'+id)||'null');}catch{}return `<option value="${id}">${t.name} · ${t.laps} laps × ${(t.lap/1609.34).toFixed(2)} mi${b?' · best '+fmtTime(b.time):''}</option>`;}).join('');ts.value=selectedTrack;
 $('startBtn').firstChild.textContent=gameMode==='track'?'START RACE ':gameMode==='police'?'START CHASE ':'LET’S DRIVE ';}
function syncTuning(){
 syncMenu();
 syncRouteUI();
 topSpeed=Math.round(currentCar().stockTop*speedPct/100);
 syncModeUI();
 VEHICLE.playerLength=currentCar().length;VEHICLE.playerWidth=currentCar().width;
 $('weatherSelect').value=weather;$('aeroSelect').value=aeroMode;$('roadsterOptions').hidden=!isRoadster();$('driveSideSetting').hidden=isBike();$('rocketControls').hidden=!isRoadster()||mode!=='playing';$('helmetCustomization').hidden=!isBike();
 $('vehicleFeature').textContent=currentCar().trim;$('vehicleStats').innerHTML=vehicleStatsHTML();$('weatherIcon').textContent=atmosphere().icon;$('weatherLabel').textContent=atmosphere().label.toUpperCase();$('weatherTemp').textContent=atmosphere().temperature;
 $('boostName').textContent=isRoadster()?'THRUST':currentCar().electric?'POWER':'OVERBOOST';
 $('rideName').textContent=currentCar().name;$('captionModel').textContent=currentCar().caption;$('captionTrim').textContent=currentCar().trim;
 document.querySelectorAll('[data-model]').forEach(b=>{b.classList.toggle('selected',b.dataset.model===model);b.setAttribute('aria-pressed',String(b.dataset.model===model));});
 $('speedSlider').value=String(speedPct);$('speedSlider').style.setProperty('--range-fill',(speedPct-50)+'%');$('speedSlider').setAttribute('aria-valuetext',speedPct+' percent, '+topSpeed+' kilometers per hour');$('speedSettingValue').innerHTML=speedPct+'% <small>· '+topSpeed+' KM/H</small>';
 $('trafficSlider').value=String(trafficDensity);$('trafficSlider').style.setProperty('--range-fill',trafficDensity+'%');const label=trafficDensity===0?'EMPTY':trafficDensity<31?'LIGHT':trafficDensity<71?'FLOW':'HEAVY';$('trafficSlider').setAttribute('aria-valuetext',trafficDensity+' percent, '+label.toLowerCase());$('trafficSettingValue').textContent=trafficDensity+'% · '+label;
 $('steeringSlider').value=String(steeringSensitivity);$('steeringSlider').style.setProperty('--range-fill',((steeringSensitivity-.5)/2.5*100)+'%');$('steeringSlider').setAttribute('aria-valuetext',steeringSensitivity<.85?'low sensitivity':steeringSensitivity>2.2?'high sensitivity':'medium sensitivity');$('steeringSettingValue').textContent=steeringSensitivity<.85?'LOW':steeringSensitivity>2.2?'HIGH':'MEDIUM';
 document.querySelectorAll('[data-camera]').forEach(b=>{b.classList.toggle('selected',b.dataset.camera===camera);b.setAttribute('aria-pressed',String(b.dataset.camera===camera));});shell.dataset.view=activeView();
 document.querySelectorAll('[data-helmet]').forEach(b=>{b.classList.toggle('selected',b.dataset.helmet===helmetPaint);b.setAttribute('aria-pressed',String(b.dataset.helmet===helmetPaint));});
 document.querySelectorAll('[data-drive-side]').forEach(b=>{b.classList.toggle('selected',b.dataset.driveSide===driveSide);b.setAttribute('aria-pressed',String(b.dataset.driveSide===driveSide));});shell.dataset.driveSide=driveSide;
}
function setCamera(value){if(!CAMERA_VIEWS.includes(value))return;camera=value;syncTuning();saveTuning();if(mode==='playing'){keys.clear();shell.focus({preventScroll:true});}}
$('best').textContent=String(best).padStart(6,'0');
document.querySelectorAll('.swatch').forEach(b=>{b.classList.toggle('selected',b.dataset.color===paint);b.setAttribute('aria-pressed',String(b.dataset.color===paint));});
function resize(){const r=canvas.getBoundingClientRect();if(r.width<2||r.height<2)return;W=r.width;H=r.height;DPR=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);ctx.setTransform(DPR,0,0,DPR,0,0);buildSky();}
let skyCanvas=null;
function rng(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
function buildSky(){
 skyCanvas=document.createElement('canvas');skyCanvas.width=Math.ceil(W*DPR);skyCanvas.height=Math.ceil(H*DPR);const c=skyCanvas.getContext('2d');c.scale(DPR,DPR);
 if(onSpeedway()){buildSpeedwaySky(c);return;}
 const landscape=routeSettings().landscape,florida=landscape!=='tokyo';let g=c.createLinearGradient(0,0,0,H*.7);g.addColorStop(0,atmosphere().day?(florida?'#4b9bc5':'#397da8'):(florida?'#08182b':'#081423'));g.addColorStop(.5,atmosphere().day?(florida?'#98cbd5':'#8dc4d4'):(florida?'#182b42':'#152934'));g.addColorStop(.78,atmosphere().day?(florida?'#e0d7b5':'#c4d4d3'):(florida?'#514c56':'#385454'));g.addColorStop(1,atmosphere().day?(florida?'#c0c6b5':'#a5bbc2'):(florida?'#273947':'#1c343c'));c.fillStyle=g;c.fillRect(0,0,W,H);
 const r=rng(113);for(let i=0;i<(atmosphere().day?0:100);i++){const x=r()*W,y=r()*H*.32;c.fillStyle=`rgba(198,223,225,${r()*.35})`;c.fillRect(x,y,1,1);}
 const moonX=W*.80,moonY=H*.15;c.shadowColor='#b5d6c5';c.shadowBlur=25;c.fillStyle=atmosphere().day?'#f8e5af':'#c8d9c2';c.beginPath();c.arc(moonX,moonY,12,0,Math.PI*2);c.fill();c.shadowBlur=0;if(!atmosphere().day){c.fillStyle='#112431';c.beginPath();c.arc(moonX-5,moonY-3,11,0,Math.PI*2);c.fill();}
  // Route skylines share the same horizon but use different heights and silhouettes.
 for(let layer=0;layer<3;layer++){
  let x=-40;const base=H*(florida ? .355+layer*.012 : .385+layer*.025);while(x<W+50){let bw=(18+r()*40)*(1+layer*.3),bh=(14+r()*75)*(1+layer*.4);if(florida){const center=x>W*.38&&x<W*.68;bh*=landscape==='miami'?(center?1.8:.72):landscape==='west-palm' ? .78 : .34;}else if(x>W*.40&&x<W*.70)bh*=.55;
   c.fillStyle=(atmosphere().day?(florida?['#819ca1','#719197','#69848d']:['#748d9a','#607a89','#4e6979']):(florida?['#24364a','#203347','#192b3d']:['#1c303c','#182b35','#142632']))[layer];c.fillRect(x,base-bh,bw,bh+60);c.fillStyle=florida?'#43565b':'#223d43';c.fillRect(x+2,base-bh,bw-4,2);
   for(let wy=base-bh+7;wy<base-3;wy+=6)for(let wx=x+5;wx<x+bw-4;wx+=6){if(r()>.62){c.fillStyle=r()>.5?'#80967b70':'#71a5a454';c.fillRect(wx,wy,2,2);}}
   if(r()>.77){c.fillStyle='#ec687177';c.fillRect(x+bw*.5,base-bh-3,2,2);}x+=bw+2+r()*12;
  }
 }
  if(!florida){
   // Tokyo Tower silhouette and warm illuminated spine.
   const tx=W*.30,ty=H*.389,th=H*.18;c.strokeStyle='#b9764b';c.lineWidth=1.4;c.beginPath();c.moveTo(tx-13,ty);c.lineTo(tx,ty-th);c.lineTo(tx+13,ty);c.moveTo(tx-8,ty-th*.34);c.lineTo(tx+8,ty-th*.34);c.moveTo(tx-6,ty-th*.55);c.lineTo(tx+6,ty-th*.55);c.stroke();c.fillStyle='#e3a06c';c.fillRect(tx-4,ty-th*.61,8,2);c.fillRect(tx-6,ty-th*.39,12,2);c.fillStyle='#f18d71';c.fillRect(tx-1,ty-th-4,2,3);
   // Distant harbor cranes.
   c.strokeStyle='#30434a';c.lineWidth=2;for(let i=0;i<5;i++){let x=W*(.7+i*.065);c.beginPath();c.moveTo(x,H*.43);c.lineTo(x,H*.30);c.lineTo(x+45,H*.30);c.moveTo(x-15,H*.32);c.lineTo(x+45,H*.32);c.lineTo(x,H*.28);c.stroke();}
  }else{
   // A recognizable downtown cluster, bay causeway, and port lights sit directly on Miami's horizon.
   if(landscape==='miami'){
    const base=H*.365,towers=[[-.175,.070,.16],[-.148,.043,.22],[-.121,.052,.27],[-.087,.041,.20],[-.060,.055,.30],[-.022,.038,.24],[.008,.060,.33],[.052,.044,.25],[.082,.053,.29],[.121,.043,.19],[.151,.061,.26],[.192,.074,.17]];
    const towerColors=atmosphere().day?['#586e79','#687b82','#405866']:['#132735','#183247','#102332'];
    towers.forEach(([offset,width,height],i)=>{const x=W*(.5+offset),w=W*width,h=H*height,y=base-h;c.fillStyle=towerColors[i%towerColors.length];c.fillRect(x,y,w,h+H*.04);c.fillStyle=atmosphere().day?'#9fb0a9':'#4e6b78';c.fillRect(x,y,w,Math.max(2,H*.002));
     if(i%3===1){c.fillRect(x+w*.36,y-H*.025,w*.28,H*.025);c.fillRect(x+w*.46,y-H*.05,w*.08,H*.025);}
     for(let row=0;row<Math.floor(h/(H*.022));row++){const yy=y+H*.014+row*H*.022;if(yy>base-H*.008)break;c.fillStyle=atmosphere().day?'#e5c98b99':(row+i)%4===0?'#e9c98b9b':'#78aeb567';for(let col=0;col<Math.floor(w/(W*.014));col++)c.fillRect(x+W*.008+col*W*.014,yy,W*.006,H*.005);}
     if(i===6||i===8){c.strokeStyle=atmosphere().day?'#788c8b':'#38545d';c.lineWidth=Math.max(1,W*.0012);c.beginPath();c.moveTo(x+w*.5,y);c.lineTo(x+w*.5,y-H*.055);c.stroke();}
    });
    c.strokeStyle=atmosphere().day?'#758684':'#405762';c.lineWidth=Math.max(1,H*.004);c.beginPath();c.moveTo(0,H*.386);c.quadraticCurveTo(W*.34,H*.375,W*.53,H*.387);c.quadraticCurveTo(W*.76,H*.397,W,H*.38);c.stroke();
    c.strokeStyle=atmosphere().day?'#718785':'#344e59';c.lineWidth=Math.max(1,H*.002);for(const x of [W*.22,W*.34,W*.77,W*.88]){c.beginPath();c.moveTo(x,H*.383);c.lineTo(x,H*.343);c.lineTo(x+W*.015,H*.383);c.stroke();}
    for(let i=0;i<18;i++){const x=W*(.05+i*.053),y=H*(.35+(i%4)*.011);c.fillStyle=i%3?'#f5c875':'#ef826a';c.fillRect(x,y,Math.max(1,W*.002),Math.max(1,H*.003));}
   }
   // Palm silhouettes meet the South Florida horizon; Miami keeps a taller downtown cluster.
   c.strokeStyle=atmosphere().day?'#405c58':'#101f2b';c.lineWidth=2;
   const palmCount=landscape==='miami'?13:7;for(let i=0;i<palmCount;i++){const x=W*(.035+i*(.93/(palmCount-1))),base=H*(.39+(i%2)*.012),height=H*(landscape==='miami' ? .115 : landscape==='west-palm' ? .075 : .055);c.beginPath();c.moveTo(x,base);c.quadraticCurveTo(x-5,base-height*.55,x,base-height);c.stroke();for(let f=0;f<6;f++){const angle=-Math.PI*.92+f*Math.PI*.22,tipX=x+Math.cos(angle)*height*.34,tipY=base-height+Math.sin(angle)*height*.23;c.beginPath();c.moveTo(x,base-height);c.quadraticCurveTo(x+Math.cos(angle)*height*.16,base-height+Math.sin(angle)*height*.10,tipX,tipY);c.stroke();}}
   if(landscape==='miami'){c.fillStyle=atmosphere().day?'#e7c58a':'#f2a66c';c.globalAlpha=atmosphere().day?.20:.16;c.fillRect(W*.38,H*.36,W*.25,H*.05);c.globalAlpha=1;}
  }
 const haze=c.createLinearGradient(0,H*.28,0,H*.53);haze.addColorStop(0,'#3f656000');haze.addColorStop(.6,'#69877c20');haze.addColorStop(1,'#101f2900');c.fillStyle=haze;c.fillRect(0,H*.28,W,H*.25);
}
// Generate runs of same-direction bends with varied straight intervals; keep turn radii gentle enough to steer at speed.
function randRoad(r,a,b){return a+(b-a)*r();}
function randRoadInt(r,a,b){return Math.floor(randRoad(r,a,b+1));}
function resetRoad(seed=Math.floor(Math.random()*0x7fffffff)){
 roadSeed=seed>>>0;roadRandom=rng(roadSeed);roadFrameWorld=NaN;roadSegments=[{start:world-100000,end:world+18000,x0:0,x1:0,bend:false}];
 roadPlan={phase:'straight',remaining:randRoadInt(roadRandom,1,2),direction:roadRandom()<.5?-1:1,turns:0};
 extendRoad(world+400000);resetExitEvents();
}
function extendRoad(until){
 const settings=ROUTES[activeRoute]||ROUTES.tokyo;
 while(roadSegments.at(-1).end<until){
  const last=roadSegments.at(-1),plan=roadPlan,bend=plan.phase==='bend';
  const length=bend?randRoad(roadRandom,settings.bendMin,settings.bendMax):randRoad(roadRandom,settings.landscape==='tokyo'?18000:36000,settings.landscape==='tokyo'?56000:90000);
  const distance=bend?randRoad(roadRandom,settings.turnMin,settings.turnMax):0;
  roadSegments.push({start:last.end,end:last.end+length,x0:last.x1,x1:last.x1+plan.direction*distance,bend,direction:plan.direction});
  if(bend){if(--plan.remaining<=0){plan.phase='straight';plan.remaining=randRoadInt(roadRandom,1,3);}}
  else if(--plan.remaining<=0){plan.phase='bend';plan.remaining=randRoadInt(roadRandom,2,4);if(roadRandom()<.72)plan.direction*=-1;}
 }
}
function resetExitEvents(){exitEvents=[];exitIndex=0;exitSteeringIntent=-1;nextExitWorld=world+EXIT_MERGE_CLEARANCE;ensureExitEvents(world+RENDER_FAR+EXIT_MERGE_CLEARANCE);}
function ensureExitEvents(until){
 const settings=ROUTES[activeRoute]||ROUTES.tokyo,links=settings.connections||[];
 if(!links.length)return;
 while(nextExitWorld<until){
  const r=rng((roadSeed+exitIndex*104729+0x5f3759df)>>>0),link=links[exitIndex%links.length];
  exitEvents.push({world:nextExitWorld,side:link.side,label:link.label,destination:link.to,index:exitIndex,loop:exitIndex%3===1});
  const spacing=activeRoute==='i95-miami'?[120000,175000]:[160000,240000];
  nextExitWorld+=randRoad(r,spacing[0],spacing[1]);exitIndex++;
 }
}
function roadAt(position){extendRoad(position+RENDER_FAR);let lo=0,hi=roadSegments.length-1;while(lo<hi){const mid=(lo+hi)>>>1;if(position>=roadSegments[mid].end)lo=mid+1;else hi=mid;}const seg=roadSegments[lo],u=clamp((position-seg.start)/(seg.end-seg.start),0,1),ease=u*u*u*(10+u*(-15+6*u)),derivative=30*u*u*(u-1)*(u-1)/(seg.end-seg.start);return {x:lerp(seg.x0,seg.x1,ease),slope:(seg.x1-seg.x0)*derivative,bend:seg.bend};}
let roadFrameWorld=NaN,roadBase=null;
function curve(z){if(onSpeedway())return speedwayCurve(z);if(world!==roadFrameWorld){roadFrameWorld=world;roadBase=roadAt(world+playerFront());}const base=roadBase,point=roadAt(world+z);return (point.x-base.x-base.slope*(z-playerFront()))/VEHICLE.roadHalf;}
// Keep overhead car sizes stable; its actual road motion is never divided by the camera zoom.
function birdMetrics(){const ahead=Math.max(2200,(topSpeed-110)*1.6*4.5),scale=Math.min(H*.78/ahead,W*.72/(VEHICLE.roadHalf*2));return {scale,halfWidth:VEHICLE.roadHalf*scale,ahead,playerY:H*.80};}
function cockpitMetrics(){if(camera==='hood'&&mode!=='lobby')return {eyeZ:VEHICLE.playerRear+VEHICLE.playerLength*(isBike()?.62:.90),eyeHeight:(isBike()?150:96)+rocketAltitude*UNITS_PER_METRE,eyeX:cameraX,focal:Math.min(W*.90,H*1.8),horizon:H*(.30+(isBike()?bikePitch*.40:0))};return {eyeZ:VEHICLE.playerRear+VEHICLE.playerLength*.60,eyeHeight:(isBike()?138+Math.sin(bikePitch)*65:132)+rocketAltitude*UNITS_PER_METRE,eyeX:cameraX+(isBike()?0:(driveSide==='left'?-1:1)*VEHICLE.playerWidth*.24),focal:Math.min(W*.90,H*1.8),horizon:H*(.30+(isBike()?bikePitch*.40:0))};}
function activeLoopCamera(){
 if(loopCameraCacheWorld===world&&loopCameraCacheExit===exitTransition)return loopCameraCache;
 loopCameraCacheWorld=world;loopCameraCacheExit=exitTransition;loopCameraCache=null;
 if(!exitTransition?.loop)return null;
 const span=EXIT_SPLIT_LEAD+exitTransition.distance,t=clamp((world+playerFront()-(exitTransition.world-EXIT_SPLIT_LEAD))/span,0,1),e=exitTransition;
 const a=exitRampPoint(e,clamp(t-.001,0,1)),b=exitRampPoint(e,clamp(t+.001,0,1)),dx=(b.x-a.x)*VEHICLE.roadHalf,dz=b.z-a.z;
 let yaw=Math.atan2(dx,dz);
 // Hold the approach straight; the camera starts turning as the loop itself begins.
 if(t<EXIT_LOOP_START)yaw*=clamp((t-(EXIT_LOOP_START-.025))/.025,0,1);
 loopCameraCache={x:exitRampLateral(e,t),longitudinal:exitRampLongitudinal(e,t),yaw,c:Math.cos(yaw),s:Math.sin(yaw)};return loopCameraCache;
}
function projection(z,lateral=0){
 const view=activeView();
 const loop=activeLoopCamera();
 if(loop&&view!=='bird'&&view!=='cockpit'){
  const dx=(curve(z)+lateral-loop.x)*VEHICLE.roadHalf,dz=z-180-loop.longitudinal,c=loop.c,s=loop.s,side=dx*c-dz*s,depth=dx*s+dz*c;
  if(depth<80)return {x:W*.5,y:H*3,s:0,w:0,depth,side};
  const focal=Math.min(W*.80,H*1.40),scale=focal/Math.max(40,depth+700),w=VEHICLE.roadHalf*scale;
  return {x:W*.5+side*scale,y:H*.30+(300+rocketAltitude*UNITS_PER_METRE*.78)*scale,s:w/(W*.66),w,depth,side};
 }
 if(view==='bird'){const b=birdMetrics();return {x:W*.5+(curve(z)-curve(playerFront()))*b.halfWidth-cameraX*b.halfWidth+lateral*b.halfWidth,y:b.playerY-(z-(180+VEHICLE.playerLength*.5))*b.scale,s:b.scale,w:b.halfWidth};}
 if(view==='cockpit'){const c=cockpitMetrics(),scale=c.focal/Math.max(30,z-c.eyeZ),w=VEHICLE.roadHalf*scale;return {x:W*.5+((curve(z)-curve(c.eyeZ))*VEHICLE.roadHalf-c.eyeX*VEHICLE.roadHalf+lateral*VEHICLE.roadHalf)*scale,y:c.horizon+c.eyeHeight*scale,s:w/(W*.66),w};}
 if(mode==='lobby'){const scale=520/(z+520);return {x:W*.60+lateral*W*.66*scale,y:H*.365+H*.735*scale,s:scale,w:W*.66*scale};}
 const cam=chaseCam(),focal=Math.min(W*.80,H*1.40),scale=focal/Math.max(40,z+cam.dist),w=VEHICLE.roadHalf*scale;
 return {x:W*.5+(curve(z)-curve(180)-cameraX+lateral)*w,y:H*cam.horizon+(cam.height+rocketAltitude*UNITS_PER_METRE*.78)*scale,s:w/(W*.66),w};
}
function loopPlayerProjection(){const focal=Math.min(W*.80,H*1.40),scale=focal/700,w=VEHICLE.roadHalf*scale;return {x:W*.5,y:H*.30+(300+rocketAltitude*UNITS_PER_METRE*.78)*scale,s:w/(W*.66),w};}
function poly(points,fill,stroke){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}}
function line(x1,y1,x2,y2,color,width=1){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
function roundRect(x,y,w,h,r,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function roadStrip(z1,z2,l1,l2,color){
 // One curved ribbon avoids the antialiasing seams between adjacent road tiles.
 const samples=Math.max(1,Math.ceil((z2-z1)/350)),left=[],right=[];
 for(let i=0;i<=samples;i++){const z=lerp(z1,z2,i/samples),a=projection(z,l1),b=projection(z,l2);left.push([a.x,a.y]);right.push([b.x,b.y]);}
 poly([...left,...right.reverse()],color);
}
function roadDashes(position=world,far=RENDER_FAR){
 const repeat=2400,length=960,spans=[];
 for(let start=Math.floor(position/repeat)*repeat;start<position+far;start+=repeat){const z1=Math.max(0,start-position),z2=Math.min(far,start+length-position);if(z2>z1)spans.push([z1,z2]);}
 return spans;
}
function roadNear(){return activeView()==='cockpit'?cockpitMetrics().eyeZ+30:mode==='lobby'?0:100-chaseCam().dist;}
function roadPoint(z,lateral,height=0){const loop=activeLoopCamera();if(loop){const dx=(lateral-loop.x)*VEHICLE.roadHalf,dz=z-180,c=loop.c,s=loop.s,side=dx*c-dz*s,depth=dx*s+dz*c;if(depth<80)return [W*.5,H*3];const focal=Math.min(W*.80,H*1.40),scale=focal/(depth+700);return [W*.5+side*scale,H*.30+(300+rocketAltitude*UNITS_PER_METRE*.78-height)*scale];}const p=projection(z,lateral);return [p.x,p.y-height*p.w/VEHICLE.roadHalf];}
function groundRibbon(near,far,l1,h1,l2,h2,color){
 const count=Math.max(1,Math.ceil((far-near)/350)),a=[],b=[];
 for(let i=0;i<=count;i++){const z=lerp(near,far,i/count);a.push(roadPoint(z,l1,h1));b.push(roadPoint(z,l2,h2));}
 poly([...a,...b.reverse()],color);
}
function drawFooting(z,lateral,width=.09,depth=110){
 const a=z-depth*.5,b=z+depth*.5,lo=lateral-width*.5,hi=lateral+width*.5;
 poly([roadPoint(a,lo),roadPoint(b,lo),roadPoint(b,hi),roadPoint(a,hi)],'#0b202955');
 poly([roadPoint(a,lo,16),roadPoint(b,lo,16),roadPoint(b,hi,16),roadPoint(a,hi,16)],atmosphere().day?'#949b90':'#62756e');
 poly([roadPoint(a,lo),roadPoint(a,hi),roadPoint(a,hi,16),roadPoint(a,lo,16)],'#314943');
}
function drawRoad(){
 const near=roadNear(),day=atmosphere().day;
 // A full ground plane meets the same horizon as the road, with no exposed ribbon edge.
 const horizon=activeLoopCamera()?H*.30:projection(RENDER_FAR).y,ground=ctx.createLinearGradient(0,horizon,0,H);
 ground.addColorStop(0,day?'#53645b':'#213b3c');ground.addColorStop(1,day?'#34483d':'#132a2b');ctx.fillStyle=ground;ctx.fillRect(0,horizon,W,H-horizon);
 for(const side of [-1,1]){
  roadStrip(near,RENDER_FAR,side<0?-3.1:1.72,side<0?-1.72:3.1,day?'#4c6050':'#1b3632');
  roadStrip(near,RENDER_FAR,side<0?-1.72:1.10,side<0?-1.10:1.72,day?'#747b72':'#3c4d4c');
  roadStrip(near,RENDER_FAR,side<0?-1.48:1.44,side<0?-1.44:1.48,day?'#545f58':'#253c3c');
 }
 // Road, shoulders and solid lines are continuous surfaces.
 roadStrip(near,RENDER_FAR,-1.28,1.28,'#172a30');
 const asphalt=ctx.createLinearGradient(0,H*.365,0,H);asphalt.addColorStop(0,atmosphere().day?'#53616a':atmosphere().wet>.4?'#182c36':'#1f2d36');asphalt.addColorStop(1,atmosphere().day?'#67747b':atmosphere().wet>.4?'#263e49':'#29363e');
 roadStrip(near,RENDER_FAR,-1.07,1.07,asphalt);
  const edgePaint=routeSettings().landscape==='tokyo'?'#a2aa8a88':'#d7ca7b';roadStrip(near,RENDER_FAR,-1.015,-.995,edgePaint);roadStrip(near,RENDER_FAR,.995,1.015,edgePaint);
 roadStrip(near,RENDER_FAR,-1.12,-1.075,'#61716d');roadStrip(near,RENDER_FAR,1.075,1.12,'#65716b');
 roadStrip(near,RENDER_FAR,-1.12,-1.11,'#a7b1a0');roadStrip(near,RENDER_FAR,1.11,1.12,'#b1b9a0');
 // Dash endpoints move with the world instead of snapping to road tiles.
 for(const [z1,z2] of roadDashes(world+near,RENDER_FAR-near)){for(let lane=-.5;lane<=.5;lane+=.5)roadStrip(z1+near,z2+near,lane-.008,lane+.008,'#abb9ad99');}
 roadStrip(near,RENDER_FAR,-1.077,-1.06,'#ded9a272');roadStrip(near,RENDER_FAR,1.06,1.077,'#ded9a272');
 roadStrip(near,RENDER_FAR,-.82,-.80,'#70868709');roadStrip(near,RENDER_FAR,.19,.21,'#c3d4b30b');roadStrip(near,RENDER_FAR,.72,.77,'#b8786907');
 // Raised curbs give the road a solid edge without an exposed floating deck.
 for(const side of [-1,1]){
  groundRibbon(near,RENDER_FAR,side*1.12,0,side*1.12,40,day?'#646e67':'#405553');
  groundRibbon(near,RENDER_FAR,side*1.12,40,side*1.17,40,day?'#a2aaa0':'#87978a');
 }
 // Bridge expansion joints and barrier posts.
  for(let i=0;i<36;i++){let z=i*900-(world%900);if(z<0)continue;let a=projection(z),b=projection(z+15);line(a.x-a.w,a.y,a.x+a.w,a.y,'#101e2855',Math.max(.5,a.s*3));for(let side of [-1,1]){if(exitOpenAt(z,side))continue;let x=a.x+side*a.w*1.12;line(x,a.y,x,a.y-46*a.s,'#293b40',Math.max(1,6*a.s));line(x+side*3*a.s,a.y-46*a.s,x+side*3*a.s,a.y-51*a.s,'#b7c5b577',Math.max(1,2*a.s));}}
 // Headlight pool ahead of the player.
 const loop=activeLoopCamera(),p=loop?loopPlayerProjection():projection(180),px=loop?p.x:p.x+playerX*p.w;const light=ctx.createRadialGradient(px,p.y-50,0,px,p.y-50,W*.32);light.addColorStop(0,'#d5e6d211');light.addColorStop(.7,'#a7cece06');light.addColorStop(1,'#a7cece00');ctx.fillStyle=light;ctx.beginPath();ctx.ellipse(px,p.y-45,W*.29,H*.25,0,0,Math.PI*2);ctx.fill();
}
function drawOverpass(z,seed){
 const p=projection(z),s=p.s,deckY=p.y-570*s,half=p.w*1.58,slab=Math.max(4,38*s),shade=seed%2?'#49545a':'#596064';
 // A raised cross-highway deck, with its columns outside the travel lanes.
 poly([[p.x-half,deckY-slab],[p.x+half,deckY-slab],[p.x+half,p.y-520*s],[p.x-half,p.y-520*s]],'#252f34');
 poly([[p.x-half,deckY-slab],[p.x+half,deckY-slab],[p.x+half,p.y-520*s],[p.x-half,p.y-520*s]],shade);
 line(p.x-half,deckY-slab,p.x+half,deckY-slab,'#a8b0a9',Math.max(1,3*s));
 for(const side of [-1,1]){const x=p.x+side*p.w*1.36;line(x,p.y,x,deckY-slab,'#414e52',Math.max(2,13*s));line(x-side*8*s,deckY-slab,x+side*8*s,deckY-slab,'#84908d',Math.max(2,5*s));}
 // Short connector arcs suggest the layered ramps of a South Florida interchange.
 for(const side of [-1,1]){const outer=p.x+side*half*.88,inner=p.x+side*p.w*1.20;ctx.strokeStyle='#66706d';ctx.lineWidth=Math.max(2,18*s);ctx.beginPath();ctx.moveTo(inner,p.y-260*s);ctx.bezierCurveTo(inner+side*45*s,deckY+70*s,outer-side*30*s,deckY+20*s,outer,deckY-slab);ctx.stroke();}
}
function drawLamp(z,side){drawFooting(z,side*1.23);const p=projection(z,side*1.23),s=p.s,x=p.x,y=p.y,hh=480*s;ctx.lineWidth=Math.max(1,8*s);ctx.strokeStyle='#30434a';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-hh);ctx.quadraticCurveTo(x,y-hh-22*s,x-side*85*s,y-hh-22*s);ctx.stroke();line(x,y-hh,x,y,'#78908a66',Math.max(1,1.8*s));roundRect(x-10*s,y-14*s,20*s,14*s,2*s,'#536862');const lx=x-side*85*s,ly=y-hh-22*s;ctx.shadowColor='#d0e8b4';ctx.shadowBlur=14*s;roundRect(lx-14*s,ly-2*s,28*s,4*s,2*s,'#ebf2c8');ctx.shadowBlur=0;
 const glow=ctx.createRadialGradient(lx,ly,0,lx,ly,70*s);glow.addColorStop(0,'#e6f8c027');glow.addColorStop(1,'#e6f8c000');ctx.fillStyle=glow;ctx.fillRect(lx-70*s,ly-70*s,140*s,140*s);
}
function drawSign(z){const pole=1.31;drawFooting(z,-pole,.12,130);drawFooting(z,pole,.12,130);const p=projection(z),s=p.s,y=p.y-440*s,x=p.x-p.w*.91,w=p.w*1.82,h=95*s,left=p.x-p.w*pole,right=p.x+p.w*pole;
 // Gantry columns and their foundations sit beyond the curbs on both verges.
 line(left,p.y,left,y-22*s,'#556b69',9*s);line(right,p.y,right,y-22*s,'#506966',9*s);line(left-3*s,y-20*s,right+3*s,y-20*s,'#78908a',7*s);
 for(let i=0;i<10;i++){const a=lerp(left,right,i/10),b=lerp(left,right,(i+1)/10);line(a,y-30*s,b,y-10*s,'#71827b',2*s);line(a,y-10*s,b,y-30*s,'#71827b',2*s);}
 roundRect(x,y,w*.57,h,3*s,'#236052');roundRect(x+w*.59,y,w*.41,h,3*s,'#20574b');ctx.strokeStyle='#91b7a480';ctx.lineWidth=2*s;ctx.strokeRect(x+4*s,y+4*s,w*.57-8*s,h-8*s);ctx.strokeRect(x+w*.59+4*s,y+4*s,w*.41-8*s,h-8*s);
  if(s>.08){ctx.textAlign='center';if(routeSettings().landscape!=='tokyo'){const exit=upcomingExit(world+z),r=routeSettings();ctx.fillStyle='#d5e5c9';ctx.font=`700 ${22*s}px Arial`;ctx.fillText(r.title.toUpperCase(),x+w*.285,y+33*s);ctx.font=`${13*s}px Arial`;ctx.fillText(r.region,x+w*.285,y+56*s);ctx.font=`700 ${25*s}px Arial`;ctx.fillText('↑   '+r.code+'   ↑',x+w*.285,y+83*s);ctx.font=`700 ${18*s}px Arial`;ctx.fillText('NEXT EXIT',x+w*.795,y+32*s);ctx.font=`${12*s}px Arial`;ctx.fillText(exit?.label||'CONTINUE',x+w*.795,y+55*s);ctx.font=`700 ${22*s}px Arial`;ctx.fillText(exit?'EXIT AHEAD':'I-95',x+w*.795,y+82*s);}else{ctx.fillStyle='#d5e5c9';ctx.font=`600 ${24*s}px sans-serif`;ctx.fillText('横浜　羽田空港',x+w*.285,y+34*s);ctx.font=`${13*s}px Arial`;ctx.fillText('Yokohama    Haneda Airport',x+w*.285,y+56*s);ctx.font=`${27*s}px Arial`;ctx.fillText('↑     B     ↑',x+w*.285,y+83*s);ctx.font=`600 ${23*s}px sans-serif`;ctx.fillText('芝浦　銀座',x+w*.795,y+34*s);ctx.font=`${13*s}px Arial`;ctx.fillText('Shibaura   Ginza',x+w*.795,y+56*s);ctx.font=`${26*s}px Arial`;ctx.fillText('↗  1',x+w*.795,y+83*s);}ctx.textAlign='left';}
 // Two overhead sign lamps.
 for(let n of [.25,.75]){let gx=x+w*n;line(gx,y-10*s,gx,y-2*s,'#c9d8c2',3*s);ctx.fillStyle='#d6e5c72a';ctx.fillRect(gx-22*s,y,44*s,h*.7);}
}
function upcomingExit(after=world+playerFront()){ensureExitEvents(after+RENDER_FAR);return exitEvents.find(e=>e.world>=after);}
function exitWindow(at=world+playerFront()){ensureExitEvents(at+RENDER_FAR);return exitEvents.find(e=>at>=e.world-EXIT_SPLIT_LEAD&&at<=e.world+7000);}
function exitOpenAt(z,side){const at=world+z;ensureExitEvents(at+1000);return exitEvents.some(e=>{const clearance=e.loop?40000:0;return e.side===side&&at>=e.world-EXIT_SPLIT_LEAD-clearance&&at<=e.world+(e.loop?EXIT_LOOP_DISTANCE:EXIT_BRANCH_DISTANCE)+clearance;});}
function exitRampPoint(e,t){
 const span=EXIT_SPLIT_LEAD+(e.loop?EXIT_LOOP_DISTANCE:EXIT_BRANCH_DISTANCE),ease=u=>u*u*(3-2*u),approach=ease(clamp(t/EXIT_SPLIT_RAMP,0,1)),extensionEnd=e.loop?EXIT_LOOP_START:.42,extension=ease(clamp((t-EXIT_SPLIT_RAMP)/(extensionEnd-EXIT_SPLIT_RAMP),0,1)),entry=1.20,out=5.5,side=e.side;
 const approachX=.78+(entry-.78)*approach+(out-entry)*extension;
 if(!e.loop){const merge=ease(clamp((t-.72)/.28,0,1));return {z:span*t,x:side*(approachX-(out-.75)*merge)};}
 const radius=span*(EXIT_LOOP_END-EXIT_LOOP_START)/(Math.PI*1.5),loopStartZ=span*EXIT_LOOP_START,theta=clamp((t-EXIT_LOOP_START)/(EXIT_LOOP_END-EXIT_LOOP_START),0,1)*Math.PI*1.5,loopEndZ=loopStartZ-radius,loopEndX=out+radius/VEHICLE.roadHalf;
 if(t<EXIT_LOOP_START)return {z:span*t,x:side*approachX};
 if(t<=EXIT_LOOP_END)return {z:loopStartZ+radius*Math.sin(theta),x:side*(out+radius*(1-Math.cos(theta))/VEHICLE.roadHalf)};
 // A tangent-matched long connector leaves the 270-degree arc and joins the next highway.
 const u=clamp((t-EXIT_LOOP_END)/(1-EXIT_LOOP_END),0,1),p0={x:loopEndX,z:loopEndZ},p1={x:loopEndX-radius*.42/VEHICLE.roadHalf,z:loopEndZ},p3={x:.75,z:span},p2={x:.75,z:span-span*.25},v=1-u;
 return {z:v*v*v*p0.z+3*v*v*u*p1.z+3*v*u*u*p2.z+u*u*u*p3.z,x:side*(v*v*v*p0.x+3*v*v*u*p1.x+3*v*u*u*p2.x+u*u*u*p3.x)};
}
function exitRampLongitudinal(e,t){const span=EXIT_SPLIT_LEAD+(e.loop?EXIT_LOOP_DISTANCE:EXIT_BRANCH_DISTANCE);return exitRampPoint(e,t).z-span*t;}
function exitRampLateral(e,t){return exitRampPoint(e,t).x;}
function drawExitRamps(near=roadNear(),far=RENDER_FAR){
 ensureExitEvents(world+far+EXIT_MERGE_CLEARANCE);
 for(const e of exitEvents){const length=EXIT_SPLIT_LEAD+(e.loop?EXIT_LOOP_DISTANCE:EXIT_BRANCH_DISTANCE),margin=e.loop?40000:2500,start=e.world-world-EXIT_SPLIT_LEAD,end=start+length;if(end<near-margin||start>far+margin)continue;
  const a=Math.max(near-margin,start),b=Math.min(far+margin,end);if(b<=a)continue;const center=[],steps=Math.max(24,Math.ceil((b-a)/320)),cameraT=clamp((world+playerFront()-(e.world-EXIT_SPLIT_LEAD))/length,0,1),cameraOffset=exitRampLongitudinal(e,cameraT);
  const inner=[],outer=[];for(let i=0;i<=steps;i++){const baseZ=lerp(a,b,i/steps),t=clamp((baseZ-start)/length,0,1),z=baseZ+exitRampLongitudinal(e,t)-cameraOffset,mid=exitRampLateral(e,t),split=t/EXIT_SPLIT_RAMP,splitEase=split*split*(3-2*split),outerWidth=lerp(EXIT_LANE_OUTER_START,EXIT_LANE_OUTER_END,clamp(splitEase,0,1));inner.push({z,x:mid-e.side*EXIT_LANE_INNER});outer.push({z,x:mid+e.side*outerWidth});center.push({z,mid,t,outerWidth});}
  poly([...inner.map(p=>roadPoint(p.z,p.x)),...outer.slice().reverse().map(p=>roadPoint(p.z,p.x))],atmosphere().wet>.4?'#253a43':'#303c42');
  // Expansion joints cross the ramp perpendicular to its changing direction.
  for(let i=2;i<center.length-2;i++){const p=center[i];if(p.t<.015||p.t>.985||Math.floor((p.z-start)/2400)%2!==0)continue;const prev=center[i-2],next=center[i+2],dx=(next.mid-prev.mid)*VEHICLE.roadHalf,dz=next.z-prev.z,normal=Math.hypot(dx,dz)||1,half=(p.outerWidth+EXIT_LANE_INNER)*VEHICLE.roadHalf*.5;line(...roadPoint(p.z+dx*half/normal,p.mid-dz*half/(normal*VEHICLE.roadHalf)),...roadPoint(p.z-dx*half/normal,p.mid+dz*half/(normal*VEHICLE.roadHalf)),'#101e2855',Math.max(.5,projection(p.z).s*3));}
  // The split begins at the rightmost travel lane, then a striped gore opens between the highway and ramp.
  for(const p of center){if(p.t>.015&&p.t<.24&&Math.floor((p.z-start)/1300)%3===0){const edge=p.mid-e.side*EXIT_LANE_INNER,main=e.side*.94;line(...roadPoint(p.z,main),...roadPoint(p.z,edge),'#e2e2c5a8',Math.max(1,projection(p.z).s*2));}}
  // Fixed-height barriers follow the exit lane through its curve.
  for(const [edge,from,color] of [[outer,0,'#697775'],[inner,EXIT_SPLIT_RAMP,'#566663']]){for(let i=1;i<edge.length;i++){if(center[i].t<from)continue;const p=edge[i-1],q=edge[i],h1=34,h2=34;
    poly([roadPoint(p.z,p.x),roadPoint(q.z,q.x),roadPoint(q.z,q.x,h2),roadPoint(p.z,p.x,h1)],color);
    line(...roadPoint(p.z,p.x,h1),...roadPoint(q.z,q.x,h2),'#c0c8b5a8',Math.max(1,projection(p.z).s*2));
  }}
  // Dashed lane marker follows the same curved centerline as the ramp.
  for(let i=1;i<center.length;i++){const p=center[i-1],q=center[i];if(Math.floor((p.z-start)/1800)%2===0)line(...roadPoint(p.z,p.mid),...roadPoint(q.z,q.mid),'#e2e6d6d9',Math.max(1,projection(p.z).s*3));}
 }
}
function drawExitSign(e,z,distanceMeters){
 const lateral=e.side*2.15,p=projection(z,lateral),s=p.s,base=roadPoint(z,lateral),x=base[0],y=base[1],h=106*s,w=300*s,boardX=e.side>0?x+10*s:x-w-10*s;
 drawFooting(z,lateral,.14,150);line(x,y,x,y-h,'#34484b',Math.max(1,5*s));roundRect(boardX,y-h,w,h,3*s,'#17634d');ctx.strokeStyle='#a7c6a566';ctx.lineWidth=Math.max(.5,1.5*s);ctx.strokeRect(boardX+3*s,y-h+3*s,w-6*s,h-6*s);
 if(s>.075){ctx.textAlign='center';ctx.fillStyle='#e1eccf';ctx.font=`700 ${Math.max(7,18*s)}px Arial`;ctx.fillText('EXIT '+distanceMeters+' M',boardX+w*.5,y-h+h*.34);ctx.font=`600 ${Math.max(6,13*s)}px Arial`;ctx.fillText(e.label,boardX+w*.5,y-h+h*.63);ctx.font=`700 ${Math.max(7,18*s)}px Arial`;ctx.fillText(e.side>0?'↗':'↖',boardX+w*.5,y-h+h*.89);ctx.textAlign='left';}
}
function drawBuilding(z,side,seed){const p=projection(z,side*(1.45+seed*.1)),s=p.s,x=p.x,w=210*s,h=(360+seed*75)*s,y=p.y;
  drawFooting(z,side*(1.45+seed*.1)+side*w/p.w*.5,w/p.w*1.12,220);
  if(routeSettings().landscape!=='tokyo'){
   const left=side<0?x-w:x,colors=routeSettings().landscape==='miami'?['#9b8974','#d5b994','#52636a']:['#858b82','#c9c5a9','#4f6569'];ctx.fillStyle=colors[0];ctx.fillRect(left,y-h,w,h);ctx.fillStyle=colors[1];ctx.fillRect(left,y-h,w,Math.max(2,6*s));
   for(let row=0;row<7;row++){const wy=y-h+18*s+row*39*s;if(wy>y-10*s)break;ctx.fillStyle=row%2?'#9ed0d064':'#f2d89a66';for(let col=0;col<4;col++){const wx=left+18*s+col*43*s;if(wx+w*.06<left+w)ctx.fillRect(wx,wy,19*s,10*s);}}
   if(seed%2===0){line(left,y-h*.77,left+w,y-h*.77,'#e8d0a488',Math.max(1,3*s));line(left,y-h*.28,left+w,y-h*.28,'#52636b88',Math.max(1,2*s));}
   if(routeSettings().landscape==='miami'&&seed%3===0&&s>.10){const signX=side<0?left+w*.38:left+w*.10,signY=y-h*.60,neon=seed%2?'#ff77bc':'#55eee4';ctx.save();ctx.fillStyle='#10212e';ctx.fillRect(signX,signY,72*s,24*s);ctx.shadowColor=neon;ctx.shadowBlur=13*s;ctx.fillStyle=neon;ctx.font=`700 ${Math.max(6,14*s)}px Arial`;ctx.textAlign='center';ctx.fillText(seed%2?'OCEAN DR':'MIAMI',signX+36*s,signY+17*s);ctx.restore();ctx.textAlign='left';}
   return;
  }
  ctx.fillStyle='#142631';ctx.fillRect(side<0?x-w:x,y-h,w,h);ctx.fillStyle='#1c343d';ctx.fillRect(side<0?x-w:x,y-h,w,5*s);
 const r=rng(seed*231+15);for(let row=0;row<12;row++)for(let col=0;col<6;col++){if(r()>.44){ctx.fillStyle=r()>.6?'#a0b99a42':'#699ba442';ctx.fillRect((side<0?x-w:x)+20*s+col*29*s,y-h+25*s+row*27*s,11*s,7*s);}}
 if(seed%3===0&&s>.1){let sx=side<0?x-w*.35:x+w*.20;roundRect(sx,y-h*.8,44*s,180*s,2*s,'#1d4750');ctx.shadowBlur=8*s;ctx.shadowColor='#6fd7cf';ctx.fillStyle='#8ed6c8';ctx.font=`${22*s}px sans-serif`;ctx.textAlign='center';for(let [i,c] of [...'湾岸夜景'].entries())ctx.fillText(c,sx+22*s,y-h*.8+34*s+i*38*s);ctx.textAlign='left';ctx.shadowBlur=0;}
}
function drawMiamiHouse(z,side,seed){
 const lateral=side*(1.38+(seed%3)*.09),p=projection(z,lateral),s=p.s,x=p.x,y=p.y,w=2000*s,h=(1080+(seed%4)*45)*s,left=side<0?x-w:x;
 drawFooting(z,lateral,.72,280);ctx.fillStyle=['#d5b994','#bb9b7b','#ded0ae','#9eaf9c'][seed%4];ctx.fillRect(left,y-h,w,h);ctx.fillStyle=['#8e5a50','#354c54','#a46c58','#4d6461'][seed%4];poly([[left-18*s,y-h],[left+w*.5,y-h-100*s],[left+w+18*s,y-h],[left+w,y-h+20*s],[left,y-h+20*s]],ctx.fillStyle);
 ctx.fillStyle='#526e78';for(let row=0;row<2;row++)for(let col=0;col<3;col++)ctx.fillRect(left+w*(.105+col*.285),y-h+row*370*s+110*s,w*.17,190*s);
 ctx.fillStyle='#d7d7bd';for(let row=0;row<2;row++)for(let col=0;col<3;col++)ctx.fillRect(left+w*(.115+col*.285),y-h+row*370*s+125*s,w*.15,155*s);
 ctx.fillStyle='#574339';ctx.fillRect(left+w*.43,y-h+555*s,w*.17,525*s);ctx.fillStyle='#263f42';ctx.fillRect(left+w*.045,y-310*s,w*.31,310*s);ctx.fillStyle='#344c49';ctx.fillRect(left+w*.075,y-275*s,w*.25,235*s);
 for(let i=0;i<4;i++){ctx.fillStyle=i%2?'#416349':'#526b4d';ctx.beginPath();ctx.arc(left+(i*76+36)*s,y+6*s,28*s,0,Math.PI*2);ctx.fill();}
 if(seed%2===0){ctx.save();ctx.fillStyle='#f0bd7a';ctx.globalAlpha=atmosphere().day?.55:.95;ctx.shadowColor='#f0bd7a';ctx.shadowBlur=18*s;ctx.fillRect(left+w*.46,y-h+285*s,Math.max(4,16*s),18*s);ctx.restore();}
}
function drawMiamiSkyscraper(z,side,seed){
 const lateral=side*(1.72+(seed%3)*.12),p=projection(z,lateral),s=p.s,x=p.x,y=p.y,w=(1600+(seed%3)*130)*s,h=(7000+(seed%4)*350)*s,left=side<0?x-w:x;
 drawFooting(z,lateral,.42,210);const facade=['#273b4d','#344653','#53636a','#294352'][seed%4],edge=atmosphere().day?'#a5b3a7':'#8dbac0';ctx.fillStyle=facade;ctx.fillRect(left,y-h,w,h);poly([[left,y-h],[left+w*.5,y-h-90*s],[left+w,y-h],[left+w,y-h+12*s],[left,y-h+12*s]],'#52636a');ctx.fillStyle='#435761';ctx.fillRect(left+w*.10,y-h,w*.80,Math.max(2,10*s));
 for(let row=0;row<24;row++){const wy=y-h+42*s+row*78*s;if(wy>y-30*s)break;for(let col=0;col<7;col++){const wx=left+w*(.08+col*.125);ctx.fillStyle=(row+col+seed)%4===0?'#ffd68b':'#72bfd0';ctx.globalAlpha=atmosphere().day?.68:.76;ctx.fillRect(wx,wy,w*.085,42*s);}}
 ctx.globalAlpha=1;ctx.fillStyle='#26363e';ctx.fillRect(left+w*.35,y-h-62*s,w*.30,62*s);ctx.fillStyle=edge;ctx.fillRect(left+w*.47,y-h-104*s,w*.06,42*s);
 if(seed%2===0){const neon=seed%4===0?'#ff66b8':'#50ede1',sx=side<0?left+w*.50:left+w*.12,sy=y-h*.60;ctx.save();ctx.fillStyle='#101d28';ctx.fillRect(sx,sy,150*s,58*s);ctx.shadowColor=neon;ctx.shadowBlur=19*s;ctx.fillStyle=neon;ctx.font=`800 ${Math.max(7,36*s)}px Arial`;ctx.textAlign='center';ctx.fillText(seed%4===0?'MIAMI':'OCEAN',sx+75*s,sy+41*s);ctx.restore();ctx.textAlign='left';}
}
function drawPalm(z,side,seed){
 const lateral=side*(1.48+(seed%4)*.09),p=projection(z,lateral),s=p.s,x=p.x,y=p.y,h=(1350+(seed%5)*70)*s;
 drawFooting(z,lateral,.18,170);ctx.strokeStyle=routeSettings().landscape==='miami'?'#3a3b32':'#343e35';ctx.lineWidth=Math.max(1,11*s);ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+side*18*s,y-h*.47,x-side*9*s,y-h);ctx.stroke();
 const crownX=x-side*9*s,crownY=y-h;ctx.strokeStyle='#35483c';ctx.lineWidth=Math.max(1,6*s);
 for(let i=0;i<9;i++){const a=-Math.PI*.94+i*Math.PI*1.88/8,len=(190+(i%3)*30)*s,tipX=crownX+Math.cos(a)*len,tipY=crownY+Math.sin(a)*len*.48+9*s;ctx.beginPath();ctx.moveTo(crownX,crownY);ctx.quadraticCurveTo(crownX+Math.cos(a)*len*.42,crownY+Math.sin(a)*len*.3+12*s,tipX,tipY);ctx.stroke();for(let j=1;j<=5;j++){const t=j/6,fx=lerp(crownX,tipX,t),fy=lerp(crownY,tipY,t);line(fx,fy,fx+Math.sign(Math.cos(a))*26*s,fy+9*s,'#506448',Math.max(1,5*s));}}
}
function drawPorsche(x,y,w,color,steer=0,brake=false,isPlayer=false){
 const body=paints[color]||paints.silver;ctx.save();ctx.translate(x,y);ctx.rotate(steer*.025);const u=w/240;ctx.scale(u,u);
 // Tire shadows and red reflections on the asphalt.
 ctx.fillStyle='#0006';ctx.beginPath();ctx.ellipse(0,3,140,17,0,0,Math.PI*2);ctx.fill();const red=ctx.createLinearGradient(0,0,0,75);red.addColorStop(0,brake?'#fa524d40':'#ef494b24');red.addColorStop(1,'#dc3c4500');poly([[-100,0],[100,0],[135,75],[-135,75]],red);
 roundRect(-115,-55,30,62,9,'#080e14');roundRect(85,-55,30,62,9,'#080e14');
 // 911 roof, sloping rear glass, wide hips and rear bumper.
 const b=ctx.createLinearGradient(0,-140,0,2);b.addColorStop(0,body[0]);b.addColorStop(.25,body[1]);b.addColorStop(.52,body[0]);b.addColorStop(.7,body[1]);b.addColorStop(1,body[2]);
 poly([[-107,-5],[-118,-27],[-114,-67],[-91,-87],[-73,-124],[-53,-139],[53,-139],[73,-124],[91,-87],[114,-67],[118,-27],[107,-5]],b);
 ctx.strokeStyle='#dfeddd66';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-111,-66);ctx.bezierCurveTo(-80,-84,-84,-132,-53,-135);ctx.lineTo(53,-135);ctx.bezierCurveTo(84,-132,80,-84,111,-66);ctx.stroke();
 const glass=ctx.createLinearGradient(0,-131,0,-83);glass.addColorStop(0,'#172c38');glass.addColorStop(.8,'#0a1926');glass.addColorStop(1,'#30464b');poly([[-67,-126],[-51,-133],[51,-133],[67,-126],[83,-85],[-83,-85]],glass,'#6f8d8c88');
 line(-65,-120,64,-120,'#a9c7b82a',2);line(-75,-96,76,-96,'#bfd4be18',1);
 // Louvred engine deck and continuous rear light strip.
 poly([[-81,-82],[81,-82],[94,-65],[-94,-65]],'#536a6c');for(let i=-75;i<78;i+=6)line(i,-80,i+3,-67,'#14252b',2);line(-87,-65,87,-65,'#d7e7d566',1);
 poly([[-117,-61],[-95,-68],[95,-68],[117,-61],[113,-49],[-113,-49]],'#263437');
 ctx.shadowColor='#ff383b';ctx.shadowBlur=brake?22:10;ctx.strokeStyle=brake?'#ff8170':'#f54d50';ctx.lineWidth=brake?5:3;ctx.beginPath();ctx.moveTo(-109,-57);ctx.lineTo(-89,-59);ctx.lineTo(89,-59);ctx.lineTo(109,-57);ctx.stroke();ctx.shadowBlur=0;
 line(-105,-54,-85,-54,'#ffb199',1);line(85,-54,105,-54,'#ffb199',1);
 // Mirrors, lettering, plate and diffuser.
 roundRect(-111,-93,19,7,3,body[1]);roundRect(92,-93,19,7,3,body[1]);
 ctx.textAlign='center';ctx.font='6px Arial';ctx.fillStyle='#dde4d9';ctx.fillText('P O R S C H E',0,-44);ctx.font='italic 7px Georgia';ctx.fillStyle='#102329';ctx.fillText('911 turbo S',0,-32);
 roundRect(-29,-26,58,17,2,'#d3d7bf');ctx.fillStyle='#354f40';ctx.font='4px sans-serif';ctx.fillText('品川 330',0,-20);ctx.font='7px Arial';ctx.fillText('9 11',0,-12);
 poly([[-108,-23],[-43,-21],[-34,-6],[34,-6],[43,-21],[108,-23],[101,-5],[-101,-5]],'#17242c');
 for(let side of [-1,1]){roundRect(side<0?-97:69,-20,29,10,4,'#78928b');roundRect(side<0?-94:72,-18,23,6,3,'#07131b');}
 line(-104,-2,104,-2,'#7e989044',1);if(isPlayer&&boosting){for(let side of [-1,1]){ctx.shadowColor='#89dafa';ctx.shadowBlur=20;poly([[side*82-10,-11],[side*82+10,-11],[side*82+rand(-5,5),rand(10,25)]],'#94dafa');ctx.shadowBlur=0;}}
 ctx.restore();
}
function drawMustang(x,y,w,color,steer=0,brake=false,isPlayer=false){
 const body=paints[color]||paints.silver;ctx.save();ctx.translate(x,y);ctx.rotate(steer*.025);ctx.scale(w/240,w/240);
 ctx.fillStyle='#0007';ctx.beginPath();ctx.ellipse(0,7,143,20,0,0,Math.PI*2);ctx.fill();roundRect(-119,-57,29,66,7,'#050a0e');roundRect(90,-57,29,66,7,'#050a0e');
 const b=ctx.createLinearGradient(0,-151,0,0);b.addColorStop(0,body[0]);b.addColorStop(.35,body[1]);b.addColorStop(.58,body[0]);b.addColorStop(1,body[2]);
 poly([[-115,-4],[-121,-44],[-116,-79],[-94,-98],[-72,-143],[-52,-150],[52,-150],[72,-143],[94,-98],[116,-79],[121,-44],[115,-4]],b);
 poly([[-68,-140],[-48,-146],[48,-146],[68,-140],[87,-96],[-87,-96]],'#102734','#80948e66');line(-72,-132,72,-132,'#8baca166',2);
 for(const side of [-1,1]){poly([[side*11,-148],[side*29,-148],[side*37,-91],[side*13,-91]],'#0a1821');poly([[side*12,-91],[side*38,-91],[side*38,-65],[side*12,-65]],'#0a1821');}
 roundRect(-112,-63,224,38,3,'#09151d');
 for(const side of [-1,1])for(let i=0;i<3;i++){const lx=side*(58+i*18);ctx.shadowColor='#ff4141';ctx.shadowBlur=brake?18:7;poly([[lx-5,-60],[lx+5,-60],[lx+5,-34],[lx-5,-34]],brake?'#ff9f86':'#f75d61');ctx.shadowBlur=0;}
 // Broad wing, angular rear valance, twin stripes and quad exhaust distinguish the GT500.
 line(-92,-78,-92,-67,'#182a33',5);line(92,-78,92,-67,'#182a33',5);roundRect(-132,-84,264,9,3,'#07121a');line(-126,-83,126,-83,'#6b858e',1);
 roundRect(-28,-26,56,15,2,'#c3d0b3');ctx.fillStyle='#244331';ctx.font='6px Arial';ctx.textAlign='center';ctx.fillText('GT 500',0,-16);ctx.textAlign='left';
 poly([[-114,-26],[-40,-24],[-30,-7],[30,-7],[40,-24],[114,-26],[108,2],[-108,2]],'#0c1b24');for(const side of [-1,1])for(let n=0;n<2;n++){roundRect(side*(81+n*17)-6,-18,13,12,5,'#79918d');roundRect(side*(81+n*17)-4,-16,9,8,4,'#02090f');}
 if(isPlayer&&boosting){for(const side of [-1,1]){ctx.shadowColor='#d4b8fc';ctx.shadowBlur=16;poly([[side*89-9,-5],[side*89+9,-5],[side*89+rand(-4,4),rand(10,26)]],'#bba7eb');ctx.shadowBlur=0;}}
 ctx.restore();
}
function drawFleetRear(x,y,w,color,steer=0,brake=false,isPlayer=false){
 const c=paints[color]||paints.silver;ctx.save();ctx.translate(x,y);ctx.scale(w/(isBike()?100:240),w/(isBike()?100:240));
 if(isBike()){
  ctx.fillStyle='#0008';ctx.beginPath();ctx.ellipse(0,3,45,10,0,0,Math.PI*2);ctx.fill();
  ctx.rotate(bikeLean(steer));window.NinjaPoses.draw(ctx,c,bikePitch,brake,isPlayer?paints[helmetPaint]:null);ctx.restore();return;
 }
 if(isRoadster()){ctx.translate(0,-70);ctx.rotate(roadsterRoll);ctx.translate(0,70);}
 if(rocketAltitude<.2){ctx.fillStyle='#0007';ctx.beginPath();ctx.ellipse(0,5,137,16,0,0,Math.PI*2);ctx.fill();}
 roundRect(-116,-52,27,59,7,'#060c12');roundRect(89,-52,27,59,7,'#060c12');
 const body=ctx.createLinearGradient(0,-145,0,0);body.addColorStop(0,c[0]);body.addColorStop(.32,c[1]);body.addColorStop(.58,c[0]);body.addColorStop(1,c[2]);
 if(model==='revuelto'){
  poly([[-115,-2],[-126,-35],[-119,-81],[-88,-98],[-63,-129],[-39,-140],[39,-140],[63,-129],[88,-98],[119,-81],[126,-35],[115,-2]],body);
  poly([[-60,-129],[-38,-137],[38,-137],[60,-129],[74,-106],[-74,-106]],'#102430','#8cacc177');
  poly([[-78,-103],[78,-103],[94,-78],[-94,-78]],'#08151d');for(let i=0;i<6;i++){line(-58+i*9,-99,-66+i*10,-82,'#83929a77',2);line(58-i*9,-99,66-i*10,-82,'#83929a77',2);}line(0,-101,0,-80,c[0],3);
  poly([[-119,-76],[-70,-83],[-49,-69],[49,-69],[70,-83],[119,-76],[113,-35],[-113,-35]],'#08121b');
  for(const side of [-1,1]){ctx.shadowColor='#ff484d';ctx.shadowBlur=brake?20:8;const lamp=brake?'#ffb194':'#f56b64';line(side*54,-59,side*83,-59,lamp,4);line(side*83,-59,side*107,-75,lamp,4);line(side*83,-59,side*108,-44,lamp,4);ctx.shadowBlur=0;
   const ex=side*22;poly([[ex-11,-71],[ex+7,-71],[ex+13,-62],[ex+7,-52],[ex-11,-52],[ex-16,-62]],'#8a9b9d');poly([[ex-8,-68],[ex+5,-68],[ex+9,-62],[ex+5,-55],[ex-8,-55],[ex-12,-62]],'#01080d');
   poly([[side*52,-34],[side*110,-35],[side*101,-13],[side*38,-13]],'#030d14');line(side*55,-29,side*101,-28,'#61747e55',1);
   if(boosting){ctx.globalAlpha=.85;poly([[ex-7,-56],[ex+7,-56],[ex+rand(-5,5),rand(-30,-17)]],'#b8a0f6');ctx.globalAlpha=1;}
  }
  roundRect(-25,-39,50,14,2,'#c7d2bc');poly([[-108,-12],[-34,-18],[-21,-2],[21,-2],[34,-18],[108,-12],[99,5],[-99,5]],'#030d15');for(let i=-2;i<=2;i++)line(i*22,-15,i*25,5,'#445861',3);
  const lift=clamp((speed-100)/130,0,1);line(-87,-88,-87,-88-lift*10,'#182b35',3);line(87,-88,87,-88-lift*10,'#182b35',3);line(-105,-90-lift*10,105,-90-lift*10,'#0c1820',6);
 }else if(model==='amg'){
  ctx.fillStyle=body;ctx.beginPath();ctx.moveTo(-111,-3);ctx.bezierCurveTo(-125,-35,-120,-77,-86,-96);ctx.bezierCurveTo(-70,-140,-52,-146,0,-146);ctx.bezierCurveTo(52,-146,70,-140,86,-96);ctx.bezierCurveTo(120,-77,125,-35,111,-3);ctx.closePath();ctx.fill();
  poly([[-65,-133],[-48,-140],[48,-140],[65,-133],[83,-94],[-83,-94]],'#0d2330','#728e8c66');line(-87,-90,87,-90,'#a8beb380',1);
  for(const side of [-1,1]){ctx.shadowColor='#f45353';ctx.shadowBlur=brake?17:7;roundRect(side<0?-111:54,-62,57,10,5,brake?'#ff9e83':'#eb6065');ctx.shadowBlur=0;line(side<0?-108:58,-59,side<0?-60:107,-59,'#ffd5b188',1);for(let n=0;n<2;n++){roundRect(side*(80+n*18)-7,-18,15,10,3,'#637780');roundRect(side*(80+n*18)-5,-16,11,6,2,'#020a10');}}
  roundRect(-29,-38,58,16,3,'#bdcbb1');line(-95,-7,95,-7,'#829c9666',1);
  const lift=clamp((speed-75)/100,0,1);line(-88,-84,-88,-84-lift*10,'#182a33',4);line(88,-84,88,-84-lift*10,'#182a33',4);line(-102,-86-lift*10,102,-86-lift*10,'#0b1821',6);
 }else if(model==='corvette'){
  poly([[-113,-2],[-124,-45],[-117,-84],[-86,-100],[-63,-137],[-46,-144],[46,-144],[63,-137],[86,-100],[117,-84],[124,-45],[113,-2]],body);
  poly([[-60,-135],[-44,-141],[44,-141],[60,-135],[79,-99],[-79,-99]],'#142a36');for(let i=-5;i<=5;i++)line(i*11,-94,i*12,-77,'#08151e',5);line(-96,-70,96,-70,'#8ca79b99',1);
  roundRect(-115,-64,230,36,2,'#0b1720');for(const side of [-1,1]){ctx.shadowColor='#fa5752';ctx.shadowBlur=brake?18:6;poly([[side*52,-59],[side*107,-61],[side*97,-48],[side*62,-43],[side*52,-48]],brake?'#ffad8a':'#f36e67');line(side*66,-52,side*101,-54,'#ffe0bb77',2);ctx.shadowBlur=0;for(const n of [0,1]){roundRect(side*(79+n*18)-7,-19,15,10,4,'#6c8587');roundRect(side*(79+n*18)-5,-17,11,6,3,'#040c12');}}
  roundRect(-28,-42,56,16,2,'#c4cdb3');poly([[-115,-25],[-34,-23],[-25,-6],[25,-6],[34,-23],[115,-25],[107,-1],[-107,-1]],'#0a1822');line(-122,-84,122,-84,'#0b151d',7);
 }else{
  poly([[-115,-1],[-124,-39],[-112,-83],[-83,-102],[-61,-137],[-39,-146],[39,-146],[61,-137],[83,-102],[112,-83],[124,-39],[115,-1]],body);
  poly([[-58,-135],[-39,-142],[39,-142],[58,-135],[77,-101],[-77,-101]],'#5c665a','#a4aa8a55');line(-102,-86,102,-86,'#87a4a180',1);
  poly([[-120,-69],[-99,-76],[99,-76],[120,-69],[113,-38],[-113,-38]],'#091620');ctx.shadowColor='#fa5064';ctx.shadowBlur=brake?21:10;line(-111,-65,111,-65,brake?'#ffa391':'#ee5c6e',brake?5:3);ctx.shadowBlur=0;
  roundRect(-29,-34,58,15,2,'#bdcbb0');poly([[-115,-30],[-49,-25],[-36,-6],[36,-6],[49,-25],[115,-30],[104,2],[-104,2]],'#051019');
  const wing=clamp((speed-100)/150,0,1);line(-110,-87-wing*12,110,-87-wing*12,'#091720',7);for(const side of [-1,1]){for(const n of [0,1]){const xx=side*(73+n*23);roundRect(xx-8,-51,16,14,6,'#4f6974');roundRect(xx-5,-48,10,8,4,'#020a10');if(boosting){ctx.globalAlpha=.6;poly([[xx-6,-39],[xx+6,-39],[xx+12,-5+rand(2,22)],[xx-12,-5+rand(2,22)]],'#d6eeef');ctx.globalAlpha=1;}}}
  if(liftJets){for(const side of [-1,1]){ctx.globalAlpha=.35;poly([[side*94,-6],[side*112,-6],[side*129,rand(20,50)],[side*78,rand(20,50)]],'#d8f2f0');ctx.globalAlpha=1;}}
  if(turnJets){const side=-turnJets;poly([[side*115,-38],[side*115,-23],[side*rand(142,170),-30]],'#d8f2f099');}
 }
 ctx.restore();
}
function drawFleetTop(x,y,w){
 const c=paints[paint],b=birdMetrics(),length=VEHICLE.playerLength*b.scale;ctx.save();ctx.translate(x,y);ctx.rotate(isBike()?steering*.16:0);
 if(isRoadster()&&rocketAltitude){ctx.fillStyle='#0007';ctx.beginPath();ctx.ellipse(rocketAltitude*2,rocketAltitude*4,w*.6,length*.48,0,0,Math.PI*2);ctx.fill();const lift=1+rocketAltitude*.035;ctx.scale(lift,lift);ctx.rotate(roadsterRoll);}
 if(isBike()){if(bikePitch>.01){ctx.fillStyle='#0006';ctx.beginPath();ctx.ellipse(0,0,w*.58,length*.48,0,0,Math.PI*2);ctx.fill();ctx.translate(0,length*.35);ctx.scale(1,Math.cos(bikePitch));ctx.translate(0,-length*.35);}roundRect(-w*.16,-length*.48,w*.32,length*.96,w*.14,'#030c12');poly([[-w*.38,-length*.31],[0,-length*.48],[w*.38,-length*.31],[w*.48,length*.1],[0,length*.38],[-w*.48,length*.1]],c[1]);line(-w*.33,-length*.16,-w*.31,length*.15,'#9ad970',2);line(w*.33,-length*.16,w*.31,length*.15,'#9ad970',2);roundRect(-w*.34,-length*.04,w*.68,length*.35,w*.2,'#10222d');ctx.fillStyle='#4c6874';ctx.beginPath();ctx.arc(0,-length*.06,w*.31,0,Math.PI*2);ctx.fill();line(-w*.2,length*.35,w*.2,length*.35,'#f77969',2);ctx.restore();return;}
 if(model==='revuelto'){
  const g=ctx.createLinearGradient(-w*.5,0,w*.5,0);g.addColorStop(0,c[2]);g.addColorStop(.28,c[0]);g.addColorStop(.6,c[1]);g.addColorStop(1,c[2]);
  poly([[-w*.22,-length*.50],[w*.22,-length*.50],[w*.45,-length*.33],[w*.48,length*.02],[w*.51,length*.35],[w*.37,length*.5],[-w*.37,length*.5],[-w*.51,length*.35],[-w*.48,length*.02],[-w*.45,-length*.33]],g);
  poly([[-w*.29,-length*.15],[0,-length*.23],[w*.29,-length*.15],[w*.23,length*.02],[-w*.23,length*.02]],'#10232f');roundRect(-w*.22,length*.01,w*.44,length*.14,2,c[1]);poly([[-w*.23,length*.15],[w*.23,length*.15],[w*.35,length*.35],[-w*.35,length*.35]],'#08141d');
  for(let i=0;i<6;i++){line(-w*.17,length*(.18+i*.025),-w*.04,length*(.19+i*.025),'#9b9b8c',1);line(w*.17,length*(.18+i*.025),w*.04,length*(.19+i*.025),'#9b9b8c',1);}
  for(const side of [-1,1]){poly([[side*w*.37,-length*.12],[side*w*.47,-length*.04],[side*w*.42,length*.21],[side*w*.29,length*.13]],'#06131d');for(const yy of [-.38,.43]){const x=side*w*.31,y=length*yy;line(x,y,x+side*w*.12,y+length*.025,yy<0?'#eff3df':'#fb736b',2);line(x,y,x+side*w*.06,y-length*.04,yy<0?'#eff3df':'#fb736b',2);}roundRect(side*w*.09-w*.035,length*.40,w*.07,length*.035,1,'#b3c0b9');}
  line(-w*.46,length*.32,w*.46,length*.32,'#07131c',3);ctx.restore();return;
 }
 const g=ctx.createLinearGradient(-w*.5,0,w*.5,0);g.addColorStop(0,c[2]);g.addColorStop(.2,c[0]);g.addColorStop(.8,c[1]);g.addColorStop(1,c[2]);
 poly([[-w*.28,-length*.5],[w*.28,-length*.5],[w*.46,-length*.36],[w*.50,length*.34],[w*.36,length*.5],[-w*.36,length*.5],[-w*.50,length*.34],[-w*.46,-length*.36]],g);
 poly([[-w*.34,-length*.15],[w*.34,-length*.15],[w*.27,length*.07],[-w*.27,length*.07]],isRoadster()?'#626751':'#102936');roundRect(-w*.27,length*.07,w*.54,length*.19,2,c[1]);poly([[-w*.27,length*.26],[w*.27,length*.26],[w*.35,length*.38],[-w*.35,length*.38]],'#142b36');
 if(model==='corvette'){for(let i=0;i<6;i++)line(-w*.30,length*(.25+i*.025),w*.30,length*(.25+i*.025),'#05141e',1);for(const side of [-1,1])line(side*w*.20,length*.44,side*w*.43,length*.42,'#f9796b',2);}
 else line(-w*.41,length*.44,w*.41,length*.44,'#fa6a74',Math.max(1,w*.035));
 line(-w*.35,-length*.41,-w*.18,-length*.44,'#e8efd9',2);line(w*.18,-length*.44,w*.35,-length*.41,'#e8efd9',2);
 if(isRoadster()){line(-w*.55,length*.37,w*.55,length*.37,'#061420',3);if(boosting){for(const side of [-1,1])poly([[side*w*.30-w*.08,length*.47],[side*w*.30+w*.08,length*.47],[side*w*.30,length*.8]],'#ccece5aa');}if(liftJets){for(const side of [-1,1])roundRect(side*w*.43-w*.05,-length*.12,w*.1,length*.27,2,'#d8f2f099');}if(turnJets){const side=-turnJets;poly([[side*w*.48,-length*.1],[side*w*.48,length*.1],[side*w*.95,0]],'#d8f2f0aa');}}
 ctx.restore();
}
// The cabin geometry is drawn in the game, so the live road and mirrors remain visible.
const cabinX=n=>W*(driveSide==='left'?n:1-n);
function cabinPoly(points,fill,stroke){poly(points.map(([x,y])=>[cabinX(x),H*y]),fill,stroke);}
function cabinPanel(x,y,w,h,r,fill){roundRect(Math.min(cabinX(x),cabinX(x+w)),H*y,W*w,H*h,r,fill);}
function cabinText(text,x,y,size,color='#d8e4e5',align='left'){
 ctx.fillStyle=color;ctx.font=`${size>=16?600:400} ${Math.max(5,size)}px "Barlow Condensed",Arial`;ctx.textAlign=align;ctx.fillText(String(text),x,y);ctx.textAlign='left';
}
function cabinCarbon(x,y,w,h){
 ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.fillStyle='#111a21';ctx.fillRect(x,y,w,h);
 const step=Math.max(5,H*.012);for(let i=-h;i<w;i+=step)line(x+i,y,x+i+h,y+h,'#72838a19',step*.42);for(let i=0;i<w+h;i+=step)line(x+i,y,x+i-h,y+h,'#01070b40',step*.34);ctx.restore();
}
function cabinVent(x,y,r,turbine=false){
 ctx.save();ctx.translate(x,y);const edge=ctx.createLinearGradient(-r,-r,r,r);edge.addColorStop(0,'#c9d0cc');edge.addColorStop(.25,'#59666e');edge.addColorStop(.58,'#d7dcda');edge.addColorStop(1,'#39434b');ctx.fillStyle=edge;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#030a10';ctx.beginPath();ctx.arc(0,0,r*.83,0,Math.PI*2);ctx.fill();
 if(turbine){for(let i=0;i<5;i++){ctx.save();ctx.rotate(i*Math.PI*2/5);poly([[-r*.12,0],[-r*.25,-r*.68],[r*.1,-r*.77],[r*.13,-r*.15]],'#849297');ctx.restore();}ctx.fillStyle='#b6c2c2';ctx.beginPath();ctx.arc(0,0,r*.18,0,Math.PI*2);ctx.fill();}
 else for(let i=-2;i<=2;i++)line(-r*.68,r*i*.23,r*.68,r*i*.23,'#5e727b',Math.max(1,r*.06));ctx.restore();
}
function cabinFrame(kind){
 const red=kind==='corvette',tesla=kind==='roadster';
 // A-pillars separate the exterior side mirrors from the windshield.
 cabinPoly([[0,0],[1,0],[.96,.035],[.04,.035]],'#0b1117');
 cabinPoly([[.015,0],[.082,0],[.26,.53],[.213,.59]],tesla?'#30373e':'#232b31');
 cabinPoly([[.985,0],[.918,0],[.79,.53],[.842,.59]],tesla?'#30373e':'#232b31');
 line(W*.08,H*.025,W*.253,H*.53,'#7b858855',2);line(W*.92,H*.025,W*.795,H*.53,'#7b858855',2);
 cabinPoly([[0,.55],[.20,.51],[.25,.57],[.17,.81],[0,.91]],'#0b151d');cabinPoly([[1,.55],[.85,.51],[.80,.57],[.88,.84],[1,.94]],'#0b151d');
 cabinPoly([[.28,.545],[.38,.513],[.68,.513],[.79,.55]],paints[paint][2]);
 const g=ctx.createLinearGradient(0,H*.53,0,H);g.addColorStop(0,tesla?'#697178':'#4b5158');g.addColorStop(.09,tesla?'#2f363d':'#232c34');g.addColorStop(.4,'#10181f');g.addColorStop(1,'#050b11');
 ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,H*.64);ctx.bezierCurveTo(W*.22,H*.55,W*.30,H*.535,W*.5,H*.55);ctx.bezierCurveTo(W*.72,H*.53,W*.84,H*.56,W,H*.64);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#a5afb04d';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(W*.03,H*.64);ctx.bezierCurveTo(W*.27,H*.53,W*.74,H*.53,W*.97,H*.64);ctx.stroke();
 cabinPoly([[0,.72],[.20,.64],[.22,.73],[.11,.96],[0,1]],red?'#9d342a':'#17212b');cabinPoly([[1,.72],[.86,.65],[.83,.74],[.92,1],[1,1]],red?'#9d342a':'#17212b');
 for(const side of [0,1]){const s=side?1:-1,x=side?W:0;line(x,H*.83,x-s*W*.18,H*.71,tesla?'#a8444b':'#9faeae66',2);line(x,H*.86,x-s*W*.16,H*.75,'#03090e',H*.022);}
}
function cabinMirrors(){
 const c=cockpitLayout();line(W*.22,H*.56,W*.14,H*.49,'#15212b',5);line(W*.82,H*.55,W*.87,H*.49,'#15212b',5);
 drawMirror('left',W*.008,H*.355,c.mirrorW,H*.15);drawMirror('right',W*.834,H*.355,c.mirrorW,H*.15);
 const rearX=W*(driveSide==='left'?.57:.23);line(rearX+W*.10,0,rearX+W*.10,H*.026,'#111a21',6);drawMirror('rear',rearX,H*.022,W*.20,H*.12);
}
function cabinMap(x,y,w,h,accent='#7abbd1'){
 roundRect(x-4,y-4,w+8,h+8,5,'#02070c');roundRect(x,y,w,h,2,'#111f2d');
 ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
 for(let i=0;i<6;i++){line(x+w*(i*.22-.1),y,x+w*(i*.22+.15),y+h,'#2a3b4b',1);line(x,y+h*(i*.22),x+w,y+h*(i*.22-.25),'#2a3b4b',1);}
 const road=[[x+w*.34,y+h],[x+w*.40,y+h*.70],[x+w*.61,y+h*.46],[x+w*.55,y+h*.13]];ctx.strokeStyle=accent;ctx.lineWidth=Math.max(2,h*.025);ctx.beginPath();road.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.stroke();poly([[x+w*.4,y+h*.65],[x+w*.35,y+h*.79],[x+w*.47,y+h*.76]],'#eef5ed');ctx.restore();
 cabinText('湾岸 / WANGAN',x+w*.07,y+h*.15,h*.09,'#b9cbd2');cabinText('↑  YOKOHAMA',x+w*.07,y+h*.94,h*.075,'#d3e1e4');
}
function referenceWheel(kind){
 const x=cabinX(.385),y=H*.87,r=Math.min(H*.205,W*.215),square=kind==='corvette'||kind==='revuelto';
 ctx.save();ctx.translate(x,y);ctx.rotate(steering*.52);
 // Paddles sit behind the rim and move with the wheel.
 roundRect(-r*.86,-r*.47,r*.18,r*.72,4,'#76858a');roundRect(r*.68,-r*.47,r*.18,r*.72,4,'#76858a');cabinText('−',-r*.77,-r*.32,r*.15,'#111a21','center');cabinText('+',r*.77,-r*.32,r*.15,'#111a21','center');
 const rim=()=>{ctx.beginPath();if(square){ctx.moveTo(-r*.67,-r*.77);ctx.bezierCurveTo(-r*.99,-r*.61,-r*1.04,r*.47,-r*.69,r*.77);ctx.quadraticCurveTo(0,r*.98,r*.69,r*.77);ctx.bezierCurveTo(r*1.04,r*.47,r*.99,-r*.61,r*.67,-r*.77);ctx.quadraticCurveTo(0,-r*.99,-r*.67,-r*.77);}else{ctx.moveTo(-r*.72,r*.78);ctx.bezierCurveTo(-r*1.15,r*.45,-r*1.23,-r*.56,-r*.64,-r*.84);ctx.bezierCurveTo(-r*.25,-r*1.11,r*.25,-r*1.11,r*.64,-r*.84);ctx.bezierCurveTo(r*1.23,-r*.56,r*1.15,r*.45,r*.72,r*.78);ctx.quadraticCurveTo(0,r*.95,-r*.72,r*.78);}ctx.closePath();};
 ctx.strokeStyle='#010509';ctx.lineWidth=r*.23;rim();ctx.stroke();ctx.strokeStyle='#323c44';ctx.lineWidth=r*.15;rim();ctx.stroke();ctx.strokeStyle='#75828688';ctx.lineWidth=r*.015;rim();ctx.stroke();
 for(let i=0;i<35;i++){const a=Math.PI+i/34*Math.PI;line(Math.cos(a)*r*.91,Math.sin(a)*r*.91,Math.cos(a)*r*.94,Math.sin(a)*r*.94,'#a3acaf66',.8);}
 for(const side of [-1,1]){poly([[side*r*.22,-r*.12],[side*r*.84,-r*.21],[side*r*.86,r*.19],[side*r*.25,r*.22]],'#8b999d');poly([[side*r*.32,-r*.08],[side*r*.79,-r*.13],[side*r*.79,r*.12],[side*r*.34,r*.12]],'#1b2833');for(let i=0;i<3;i++)roundRect(side<0?-r*.72+i*r*.11:r*.41+i*r*.11,-r*.04,r*.07,r*.045,1,'#98a8aa');}
 poly([[-r*.17,r*.19],[r*.17,r*.19],[r*.22,r*.83],[-r*.22,r*.83]],'#89979b');poly([[-r*.09,r*.28],[r*.09,r*.28],[r*.1,r*.72],[-r*.1,r*.72]],'#121b25');
 ctx.fillStyle='#24303a';ctx.beginPath();ctx.ellipse(0,0,r*.36,r*.33,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#b2bec066';ctx.lineWidth=1;ctx.stroke();
 if(kind==='amg'){ctx.strokeStyle='#c2cccd';ctx.lineWidth=r*.022;ctx.beginPath();ctx.arc(0,0,r*.13,0,Math.PI*2);ctx.stroke();for(let i=0;i<3;i++){const a=-Math.PI/2+i*Math.PI*2/3;line(0,0,Math.cos(a)*r*.125,Math.sin(a)*r*.125,'#c2cccd',r*.02);}}
 else if(kind==='revuelto'){poly([[-r*.13,-r*.16],[r*.13,-r*.16],[r*.15,r*.04],[0,r*.18],[-r*.15,r*.04]],'#c3b170');poly([[-r*.10,-r*.12],[r*.10,-r*.12],[r*.11,r*.03],[0,r*.13],[-r*.11,r*.03]],'#102019');cabinText('V12',0,r*.025,r*.09,'#d4be7a','center');for(const side of [-1,1]){ctx.fillStyle=side<0?'#b44136':'#a3c9c0';ctx.beginPath();ctx.arc(side*r*.58,r*.08,r*.055,0,Math.PI*2);ctx.fill();}}
 else if(kind==='corvette'){poly([[-r*.13,-r*.09],[0,r*.10],[r*.13,-r*.09],[r*.1,r*.03],[0,r*.17],[-r*.1,r*.03]],'#bdc9cc');line(0,r*.1,r*.11,-r*.06,'#bc4c49',r*.025);}
 else {ctx.strokeStyle='#c4d2d2';ctx.lineWidth=r*.035;ctx.beginPath();ctx.moveTo(-r*.04,-r*.15);ctx.bezierCurveTo(r*.14,-r*.14,-r*.14,r*.07,r*.03,r*.12);ctx.bezierCurveTo(r*.17,r*.16,r*.12,-r*.02,r*.02,-r*.04);ctx.stroke();roundRect(-r*.045,-r*1.08,r*.09,r*.16,1,'#d8d4bc');}
 // Gloved hands anchor the driver's eye position without covering the instruments.
 for(const side of [-1,1]){ctx.save();ctx.translate(side*r*.91,r*.1);ctx.rotate(side*.18);roundRect(-r*.10,-r*.21,r*.22,r*.43,r*.09,'#263843');line(-r*.07,-r*.12,r*.07,-r*.12,'#91a4ac77',r*.022);poly([[-r*.1,r*.15],[r*.11,r*.15],[r*.17,r*.80],[-r*.17,r*.80]],'#111d27');ctx.restore();}ctx.restore();
}
function digitalCluster(x,y,w,h,kind){
 roundRect(x-7,y-9,w+14,h+18,Math.min(16,h*.2),'#1e2a32');roundRect(x-3,y-4,w+6,h+8,Math.min(12,h*.15),'#02080d');roundRect(x,y,w,h,6,'#09141f');
 if(kind==='mustang'){
  for(let i=0;i<40;i++){const lit=i/40<engineRPM/currentCar().redline;ctx.fillStyle=lit?(i>33?'#ed674c':'#9cdae6'):'#243542';ctx.fillRect(x+w*(.06+i*.022),y+h*.12,w*.014,h*(i>33?.17:.12));}
  for(let i=0;i<8;i++)cabinText(i+1,x+w*(.07+i*.12),y+h*.42,h*.12,'#b1c7cf','center');
  cabinText(gearIndex+1,x+w*.17,y+h*.84,h*.44,'#d7eff4','center');cabinText(Math.round(speed),x+w*.82,y+h*.83,h*.48,'#eff4ec','center');cabinText('GEAR',x+w*.17,y+h*.96,h*.085,'#92a7b8','center');cabinText('KM/H',x+w*.82,y+h*.96,h*.085,'#92a7b8','center');
  cabinText('TRACK',x+w*.5,y+h*.64,h*.12,'#d8e6e9','center');cabinText(Math.round(boost)+'%  BOOST',x+w*.5,y+h*.86,h*.10,'#7bbcc9','center');
 }else{
  const r=h*.58;gauge(x+w*.5,y+h*.5,r,engineRPM/1000,currentCar().redline/1000,'RPM','×1000');
  cabinText(Math.round(speed),x+w*.5,y+h*.70,h*.37,'#e7f2ee','center');cabinText('KM/H',x+w*.5,y+h*.89,h*.09,'#a5b9c3','center');
  cabinText('GEAR',x+w*.13,y+h*.31,h*.1,'#9db2bd','center');cabinText(gearIndex+1,x+w*.13,y+h*.73,h*.40,'#dbe3ee','center');
  cabinText('OIL  90°',x+w*.78,y+h*.32,h*.10,'#a3bec7');cabinText('Z51',x+w*.78,y+h*.60,h*.16,'#e69c88');cabinText('SPORT',x+w*.78,y+h*.86,h*.10,'#a3bec7');
 }
}
function drawReferenceCockpit(){
 cabinFrame(model);const cx=cabinX(.385),cw=Math.min(W*.285,H*.60),ch=Math.min(H*.12,cw*.28),cy=H*.605;
 if(model==='mustang'){
  const bx=Math.min(cabinX(.22),cabinX(.94));cabinCarbon(bx,H*.62,W*.72,H*.17);line(cabinX(.23),H*.795,cabinX(.96),H*.795,'#95b1b577',2);
  digitalCluster(cx-cw*.5,cy-ch*.5,cw,ch,'mustang');
  const vr=Math.min(W*.031,H*.049);for(const x of [.58,.78])cabinVent(cabinX(x),H*.66,vr);for(const [i,x] of [.645,.715].entries())gauge(cabinX(x),H*.66,vr*.70,i?boost:90,100,i?'PSI':'OIL',i?'BOOST':'°C');
  const sw=W*.185,sh=H*.12,sx=cabinX(.682)-sw*.5,sy=H*.746;cabinMap(sx,sy,sw,sh,'#609fcf');
  cabinPoly([[.574,.877],[.788,.877],[.81,1],[.56,1]],'#17232d');for(let i=0;i<7;i++){const x=cabinX(.594+i*.029);roundRect(x-W*.009,H*.893,W*.018,H*.025,2,'#b3bcb9');line(x,H*.895,x,H*.921,'#23363f',1);}
  cabinText('GT500',cabinX(.88),H*.70,H*.024,'#8d9fa5','center');cabinText('SUPERCHARGED',cabinX(.88),H*.735,H*.010,'#667e89','center');
 }else if(model==='amg'){
  cabinPoly([[.23,.66],[.95,.64],[.97,.77],[.23,.76]],'#5b676e');cabinPoly([[.23,.68],[.95,.66],[.96,.745],[.23,.745]],'#18232b');
  const gr=Math.min(H*.064,cw*.16);roundRect(cx-cw*.52,cy-ch*.875,cw*1.04,ch*1.75,Math.min(16,ch*.22),'#18232b');roundRect(cx-cw*.49,cy-ch*.69,cw*.98,ch*1.38,Math.min(13,ch*.18),'#02090f');
  gauge(cx-cw*.29,cy,gr,engineRPM/1000,currentCar().redline/1000,'RPM','×1000');gauge(cx+cw*.29,cy,gr,speed,topSpeed,'KM/H','KM/H');
  cabinText(Math.round(speed),cx,cy+ch*.13,ch*.425,'#e6f1f0','center');cabinText('D'+(gearIndex+1),cx,cy-ch*.21,ch*.15,'#70b7c9','center');cabinText('SPORT +',cx,cy+ch*.41,ch*.10,'#b2c4cd','center');
  const sw=W*.195,sx=cabinX(.705)-sw*.5;cabinMap(sx,H*.555,sw,H*.13,'#85c5d8');
  for(const x of [.618,.706,.794])cabinVent(cabinX(x),H*.747,Math.min(W*.032,H*.049),true);
  cabinVent(cabinX(.17),H*.67,Math.min(W*.033,H*.052),true);cabinVent(cabinX(.92),H*.68,Math.min(W*.033,H*.052),true);
  cabinPoly([[.605,.81],[.805,.81],[.84,1],[.55,1]],'#111c25');for(let row=0;row<3;row++)for(let col=0;col<5;col++){const x=cabinX(.63+col*.033);roundRect(x-W*.012,H*(.84+row*.036),W*.024,H*.015,2,'#5f737b');}
  line(cabinX(.60),H*.81,cabinX(.55),H,'#c1cbcc88',2);line(cabinX(.81),H*.81,cabinX(.84),H,'#c1cbcc88',2);
 }else{
  // C8: the driver screen, red leather and tall passenger-side climate spine wrap around the seat.
  cabinPoly([[.53,.60],[.72,.58],[.93,.67],[.95,1],[.51,1]],'#9b3d30');cabinPoly([[.57,.64],[.70,.62],[.84,.71],[.87,1],[.55,1]],'#bf5740');
  line(cabinX(.57),H*.63,cabinX(.70),H*.61,'#e8a48388',1);line(cabinX(.74),H*.64,cabinX(.91),H*.91,'#efb59588',1);
  digitalCluster(cx-cw*.5,cy-ch*.5,cw,ch,'corvette');
  const sw=W*.18,sx=cabinX(.655)-sw*.5;cabinMap(sx,H*.602,sw,H*.165,'#65b9ef');
  cabinPoly([[.755,.62],[.78,.625],[.905,1],[.87,1]],'#101920');line(cabinX(.756),H*.625,cabinX(.873),H,'#b7bec180',2);
  for(let i=0;i<16;i++){const t=i/16,x=cabinX(lerp(.767,.887,t)),y=H*lerp(.657,.985,t);line(x-W*.007,y,x+W*.007,y,'#a6b6bc',Math.max(1,H*.003));if(i===4||i===9)roundRect(x-2,y-2,4,3,1,i===4?'#d46754':'#71adc8');}
  cabinPoly([[.57,.79],[.71,.79],[.75,1],[.54,1]],'#15222b');for(let i=0;i<4;i++){const x=cabinX(.588+i*.031);roundRect(x-W*.009,H*.82,W*.018,H*.042,2,i===0?'#b0b8b7':'#52666f');}cabinText('P  R  N  D',cabinX(.641),H*.894,H*.016,'#c3d0d2','center');
  cabinPanel(.11,.63,.10,.045,3,'#040b10');for(let i=0;i<4;i++)line(cabinX(.12),H*(.636+i*.009),cabinX(.20),H*(.636+i*.009),'#73868e',1);
 }
 referenceWheel(model);cabinMirrors();
}
function drawRevueltoCockpit(){
 cabinFrame('revuelto');const accent='#c0dd82',cx=cabinX(.385),cw=Math.min(W*.29,H*.62),ch=Math.min(H*.14,cw*.32),cy=H*.605;
 cabinPoly([[.22,.63],[.59,.61],[.69,.68],[.95,.64],[.96,.79],[.62,.82],[.53,.74],[.22,.77]],'#1a252c');
 cabinPoly([[.23,.66],[.53,.66],[.63,.77],[.93,.71],[.95,.76],[.62,.83],[.52,.73],[.23,.73]],'#5a646a');
 const bx=Math.min(cabinX(.22),cabinX(.95));cabinCarbon(bx,H*.68,W*.73,H*.095);line(cabinX(.22),H*.777,cabinX(.51),H*.777,accent+'aa',2);line(cabinX(.69),H*.786,cabinX(.95),H*.739,accent+'aa',2);
 // Hexagonal instrument housing with a live tachometer, gear and hybrid assist readout.
 const hood=[[cx-cw*.55,cy-ch*.60],[cx-cw*.46,cy-ch*.80],[cx+cw*.46,cy-ch*.80],[cx+cw*.55,cy-ch*.60],[cx+cw*.52,cy+ch*.62],[cx-cw*.52,cy+ch*.62]];poly(hood,'#2d3a43','#6a7c85');roundRect(cx-cw*.49,cy-ch*.58,cw*.98,ch*1.05,5,'#06111c');
 for(let i=0;i<38;i++){ctx.fillStyle=i/38<engineRPM/currentCar().redline?(i>32?'#ec7857':accent):'#22333e';ctx.fillRect(cx-cw*.44+i*cw*.023,cy-ch*.43,cw*.014,ch*.10);}for(let i=1;i<=9;i++)cabinText(i,cx-cw*.46+i*cw*.093,cy-ch*.17,ch*.10,'#a4b5bc','center');
 cabinText(gearIndex+1,cx-cw*.32,cy+ch*.25,ch*.38,'#b8dbe1','center');cabinText(Math.round(speed),cx,cy+ch*.26,ch*.50,'#f1f3e8','center');cabinText('KM/H',cx,cy+ch*.42,ch*.075,'#94aeb9','center');cabinText('CORSA',cx+cw*.27,cy+ch*.09,ch*.12,accent,'center');cabinText('HYBRID AWD',cx+cw*.27,cy+ch*.32,ch*.075,'#94aeb9','center');
 // The center spine carries the portrait display and flip-up red starter cover.
 cabinPoly([[.57,.66],[.70,.66],[.75,1],[.52,1]],'#25313a');line(cabinX(.57),H*.67,cabinX(.52),H,'#8c9b9d',2);line(cabinX(.70),H*.67,cabinX(.75),H,'#8c9b9d',2);
 const sw=W*.108,sh=Math.min(H*.22,sw*1.5),sx=cabinX(.637)-sw*.5,sy=H*.715;cabinMap(sx,sy,sw,sh,'#bece7a');
 cabinPanel(.595,.949,.086,.034,2,'#030a10');cabinPanel(.62,.948,.034,.019,2,'#bd4b3e');cabinText('START',cabinX(.637),H*.977,Math.min(H*.01,W*.016),'#b8c4c6','center');
 for(const n of [.567,.708,.17,.93]){const x=cabinX(n),y=H*(n===.17||n===.93?.666:.655),rw=Math.min(W*.034,H*.055),rh=H*.024;poly([[x-rw,y],[x-rw*.65,y-rh],[x+rw*.65,y-rh],[x+rw,y],[x+rw*.65,y+rh],[x-rw*.65,y+rh]],'#8b989a');poly([[x-rw*.82,y],[x-rw*.55,y-rh*.70],[x+rw*.55,y-rh*.70],[x+rw*.82,y],[x+rw*.55,y+rh*.70],[x-rw*.55,y+rh*.70]],'#051018');line(x-rw*.64,y,x+rw*.64,y,'#6e838b',2);}
 const pw=W*.19,px=cabinX(.837)-pw*.5,py=H*.642,ph=Math.min(H*.065,pw*.25);roundRect(px-3,py-3,pw+6,ph+6,4,'#02080d');roundRect(px,py,pw,ph,2,'#0b1925');cabinText(Math.round(speed)+' KM/H',px+pw*.07,py+ph*.70,ph*.38,'#dce8e7');cabinText('V12  /  '+Math.round(engineRPM)+' RPM',px+pw*.51,py+ph*.70,ph*.19,accent);
 referenceWheel('revuelto');cabinMirrors();
}
function drawTeslaCockpit(){
 cabinFrame('roadster');
 // A low, continuous vent and alloy crossbar follow the supplied minimalist cabin.
 cabinPanel(.235,.635,.61,.038,2,'#020a11');for(let i=0;i<4;i++)line(cabinX(.25),H*(.642+i*.006),cabinX(.83),H*(.642+i*.006),'#52626b',1);
 line(cabinX(.23),H*.697,cabinX(.86),H*.697,'#a3acb0',H*.007);line(cabinX(.23),H*.715,cabinX(.86),H*.715,'#af394b77',H*.004);
 cabinPoly([[.55,.75],[.70,.75],[.73,1],[.53,1]],'#080f17');line(cabinX(.55),H*.76,cabinX(.53),H,'#83929655',1);
 const sw=W*.215,sh=H*.245,sx=cabinX(.667)-sw*.5,sy=H*.60;
 roundRect(sx-5,sy-5,sw+10,sh+10,5,'#03070d');roundRect(sx,sy,sw,sh,2,'#0a141f');
 cabinText(Math.round(speed),sx+sw*.19,sy+sh*.28,sh*.23,'#e5edf0','center');cabinText('KM/H    D',sx+sw*.19,sy+sh*.39,sh*.065,'#91a7b6','center');
 cabinText('ROCKET',sx+sw*.07,sy+sh*.55,sh*.08,'#b4c7d3');cabinText(aeroMode==='grip'?'FAN GRIP':aeroMode==='drag'?'LOW DRAG':'ROAD MODE',sx+sw*.07,sy+sh*.70,sh*.065,'#83b5c0');cabinText('ALT  '+rocketAltitude.toFixed(1)+' M',sx+sw*.07,sy+sh*.85,sh*.062,'#aebec7');
 const ax=sx+sw*.70,ay=sy+sh*.43;poly([[ax-sw*.12,ay+sh*.13],[ax-sw*.16,ay-sh*.02],[ax-sw*.09,ay-sh*.11],[ax+sw*.09,ay-sh*.11],[ax+sw*.16,ay-sh*.02],[ax+sw*.12,ay+sh*.13]],'#7e8b95');poly([[ax-sw*.08,ay-sh*.09],[ax+sw*.08,ay-sh*.09],[ax+sw*.11,ay],[ax-sw*.11,ay]],'#243446');line(ax-sw*.12,ay+sh*.07,ax+sw*.12,ay+sh*.07,'#c43c4d',2);
 cabinText(attachment?attachment.toUpperCase():'THRUST  '+Math.round(boost)+'%',sx+sw*.52,sy+sh*.72,sh*.065,'#d8c4c9');cabinText('SPACE LIFT   T AERO',sx+sw*.52,sy+sh*.90,sh*.055,'#7d98a9');
 const x=cabinX(.385),y=H*.825,r=Math.min(H*.205,W*.19);ctx.save();ctx.translate(x,y);ctx.rotate(steering*.45);
 // Open-top squared yoke, metallic frame, and broad central airbag.
 for(const side of [-1,1]){ctx.strokeStyle='#a8b2b5';ctx.lineWidth=r*.13;ctx.beginPath();ctx.moveTo(side*r*.33,-r*.24);ctx.lineTo(side*r*.90,-r*.30);ctx.quadraticCurveTo(side*r*1.03,r*.02,side*r*.87,r*.46);ctx.lineTo(side*r*.36,r*.49);ctx.stroke();ctx.strokeStyle='#131e29';ctx.lineWidth=r*.22;ctx.beginPath();ctx.moveTo(side*r*.9,-r*.27);ctx.quadraticCurveTo(side*r*1.02,r*.05,side*r*.87,r*.44);ctx.stroke();line(side*r*.3,r*.08,side*r*.84,r*.06,'#263542',r*.17);roundRect(side<0?-r*.80:r*.55,-r*.14,r*.25,r*.09,3,'#657782');}
 poly([[-r*.38,-r*.29],[r*.38,-r*.29],[r*.43,r*.25],[r*.24,r*.51],[-r*.24,r*.51],[-r*.43,r*.25]],'#28333e');line(-r*.15,r*.30,r*.15,r*.30,'#5f6b76',1);ctx.restore();cabinMirrors();
}
function bikeLean(input=steering){return input*.42*clamp(speed/65,0,1);}
function bikeMirror(side,x,y,w,h){
 const outer=side==='left'?-1:1,joinX=side==='left'?W*.29:W*.71;line(joinX,H*.73,x+w*.5,y+h*.88,'#7e8c91',Math.max(2,H*.005));line(joinX,H*.73,x+w*.5,y+h*.88,'#1b2a33',Math.max(1,H*.002));
 const shape=[[x+w*.05,y+h*.18],[x+w*.72,y],[x+w*.98,y+h*.30],[x+w*.86,y+h*.86],[x+w*.32,y+h],[x,y+h*.67]];
 ctx.save();ctx.beginPath();shape.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();ctx.clip();drawMirror(side,x,y,w,h);ctx.restore();poly(shape,'#ffffff00','#71858e');
 if(traffic.some(t=>(outer<0?t.x<playerX-.12:t.x>playerX+.12)&&Math.abs(t.x-playerX)<.85&&t.z<playerFront()+100&&t.z+(t.length||440)>-40)){ctx.fillStyle='#f4bd59';ctx.beginPath();ctx.arc(x+w*(outer<0?.76:.24),y+h*.25,3,0,Math.PI*2);ctx.fill();}
}
function drawBikeCockpit(){
 const bank=bikeLean()*.28,x=W*.5,y=H*(.80-bikePitch*.04);ctx.save();ctx.translate(x,y);ctx.rotate(bank);
 // Angular smoked windscreen, instrument binnacle and the H2's fork top bridge.
 ctx.fillStyle='#7ca8bd0b';ctx.strokeStyle='#a0b8c169';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-W*.29,H*.02);ctx.bezierCurveTo(-W*.28,-H*.31,-W*.13,-H*.40,0,-H*.39);ctx.bezierCurveTo(W*.13,-H*.40,W*.28,-H*.31,W*.29,H*.02);ctx.lineTo(W*.20,H*.09);ctx.lineTo(-W*.20,H*.09);ctx.closePath();ctx.fill();ctx.stroke();
 poly([[-W*.20,H*.22],[-W*.16,-H*.03],[-W*.085,-H*.10],[W*.085,-H*.10],[W*.16,-H*.03],[W*.20,H*.22]],paints[paint][2]);
 const tank=ctx.createLinearGradient(-W*.15,0,W*.15,H*.2);tank.addColorStop(0,paints[paint][2]);tank.addColorStop(.39,paints[paint][0]);tank.addColorStop(.52,paints[paint][1]);tank.addColorStop(.85,paints[paint][2]);poly([[-W*.17,H*.22],[-W*.14,H*.03],[-W*.075,-H*.065],[W*.075,-H*.065],[W*.14,H*.03],[W*.17,H*.22]],tank);
 line(-W*.14,H*.06,-W*.10,H*.20,paints[paint][0]+'aa',2);line(W*.14,H*.06,W*.10,H*.20,paints[paint][0]+'aa',2);
 const cap=Math.min(W*.038,H*.053);ctx.fillStyle='#9ba8aa';ctx.beginPath();ctx.ellipse(0,H*.145,cap,cap*.76,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#263640';ctx.beginPath();ctx.ellipse(0,H*.145,cap*.71,cap*.55,0,0,Math.PI*2);ctx.fill();roundRect(-cap*.3,H*.145-cap*.4,cap*.6,cap*.8,2,'#bec9c5');
 poly([[-W*.12,-H*.17],[-W*.13,-H*.25],[-W*.075,-H*.30],[W*.075,-H*.30],[W*.13,-H*.25],[W*.12,-H*.17]],'#121d25','#7b8d98');
 poly([[-W*.105,-H*.18],[-W*.11,-H*.24],[-W*.068,-H*.28],[W*.068,-H*.28],[W*.11,-H*.24],[W*.105,-H*.18]],'#060e16');
 const tw=W*.19;for(let i=0;i<28;i++){ctx.fillStyle=i/28<engineRPM/currentCar().redline?(i>23?'#ee7263':'#a8e2c4'):'#263d45';ctx.fillRect(-tw*.5+i*tw/28,-H*.256,tw/40,H*.009);}
 cabinText(Math.round(speed),0,-H*.201,H*.045,'#d6e7df','center');cabinText('KM/H',W*.064,-H*.207,H*.011,'#8daba9','center');cabinText(gearIndex+1,-W*.073,-H*.20,H*.027,'#9ce1c4','center');
 poly([[-W*.13,-H*.10],[-W*.084,-H*.15],[W*.084,-H*.15],[W*.13,-H*.10],[W*.084,-H*.04],[0,-H*.025],[-W*.084,-H*.04]],'#75838a','#b1c0c1');
 for(const side of [-1,1]){const fx=side*W*.087,fy=-H*.093,r=Math.min(W*.022,H*.032);ctx.fillStyle='#bfc9c6';ctx.beginPath();ctx.arc(fx,fy,r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#4a6474';ctx.beginPath();ctx.arc(fx,fy,r*.62,0,Math.PI*2);ctx.fill();line(fx-r*.40,fy,fx+r*.4,fy,'#b3d1d9',1);
  line(side*W*.105,-H*.075,side*W*.29,H*.028,'#526977',H*.024);line(side*W*.24,H*.00,side*W*.34,H*.068,'#03090d',H*.040);line(side*W*.23,-H*.016,side*W*.34,H*.046,'#a4b9b8',H*.006);roundRect(side<0?-W*.25:W*.19,-H*.018,W*.06,H*.044,3,'#1f303b');roundRect(side<0?-W*.245:W*.212,-H*.006,W*.018,H*.012,1,side<0?'#728584':'#c25146');
  ctx.save();ctx.translate(side*W*.285,H*.038);ctx.rotate(side*.35);roundRect(-W*.029,-H*.025,W*.058,H*.07,8,'#1a2a34');line(-W*.017,-H*.003,W*.017,-H*.003,'#88a4ab',2);poly([[-W*.026,H*.038],[W*.026,H*.038],[W*.049,H*.20],[-W*.04,H*.20]],'#0b1721');ctx.restore();
 }
 ctx.fillStyle='#131e28';ctx.beginPath();ctx.arc(0,-H*.088,H*.019,0,Math.PI*2);ctx.fill();line(0,-H*.093,W*.012,-H*.115,'#9daead',2);ctx.restore();
 bikeMirror('left',W*.035,H*.42,W*.175,H*.12);bikeMirror('right',W*.79,H*.42,W*.175,H*.12);
}

function drawTrafficRear(t,x,y,w){
 if(t.type==='sport'){drawPorsche(x,y,w,t.color,0,t.braking,false);return;}
 ctx.save();ctx.translate(x,y);ctx.scale(w/110,w/110);const tall=t.type==='van'||t.type==='truck',top=t.type==='truck'?-128:tall?-105:-68;
 ctx.fillStyle='#0006';ctx.beginPath();ctx.ellipse(0,3,65,9,0,0,Math.PI*2);ctx.fill();roundRect(-52,-25,15,29,3,'#080f16');roundRect(37,-25,15,29,3,'#080f16');
 const palette={white:['#b6c5bf','#6f8988'],dark:['#4e6c77','#263e4e'],red:['#a74e55','#5e2d3e'],taxi:['#b9ad68','#6f6e49']},colors=palette[t.color]||palette.white;
 let b=ctx.createLinearGradient(0,top,0,0);b.addColorStop(0,colors[0]);b.addColorStop(.5,colors[1]);b.addColorStop(1,'#243b45');
 if(t.type==='truck'){roundRect(-53,top,106,-top-10,3,b);ctx.strokeStyle='#41595c';ctx.lineWidth=1;for(let yy=top+7;yy<-14;yy+=8)line(-50,yy,50,yy,'#314b4e66',1);line(0,top+3,0,-17,'#657f78',1);line(-44,top+5,-44,-14,'#788e84',1);line(44,top+5,44,-14,'#788e84',1);}
 else {poly([[-51,-6],[-56,-40],[-44,top+15],[-32,top],[32,top],[44,top+15],[56,-40],[51,-6]],b);poly([[-31,top+7],[31,top+7],[41,tall?-48:-38],[-41,tall?-48:-38]],'#102837');line(-28,top+9,30,top+9,'#7e9d9944',1);}
 ctx.shadowColor='#ed4a51';ctx.shadowBlur=t.braking?13:5;roundRect(-49,-28,15,6,2,t.braking?'#ff8a72':'#e56664');roundRect(34,-28,15,6,2,t.braking?'#ff8a72':'#e56664');ctx.shadowBlur=0;
 if(t.signal&&Math.sin(simTime*10)>0)roundRect(t.targetX>t.x?43:-50,-35,7,5,1,'#ffd772');
 roundRect(-15,-21,30,10,1,'#c1ccaa');line(-44,-8,44,-8,'#718c8166',2);if(t.color==='taxi')roundRect(-9,top-6,18,6,2,'#c1dbab');ctx.restore();
}
function drawTrafficRearMesh(t,centerX=t.x){
 const h=145,half=VEHICLE.trafficWidth*.5,z=t.z,palette={white:['#b6c5bf','#6f8988'],dark:['#4e6c77','#263e4e'],red:['#a74e55','#5e2d3e'],taxi:['#b9ad68','#6f6e49'],silver:['#c8d2c7','#82938c'],blue:['#7fa5b7','#42667b']},c=palette[t.color]||palette.white;
 const P=(offset,height)=>{const p=projection(z,centerX+offset);return [p.x,p.y-height*p.w/VEHICLE.roadHalf];};
 const rounded=(points,fill,stroke)=>{const n=points.length,cut=.13;ctx.beginPath();const last=points[n-1];ctx.moveTo(last[0]+(points[0][0]-last[0])*cut,last[1]+(points[0][1]-last[1])*cut);for(let i=0;i<n;i++){const a=points[(i+n-1)%n],p=points[i],b=points[(i+1)%n];ctx.lineTo(p[0]+(a[0]-p[0])*cut,p[1]+(a[1]-p[1])*cut);ctx.quadraticCurveTo(p[0],p[1],p[0]+(b[0]-p[0])*cut,p[1]+(b[1]-p[1])*cut);}ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=Math.max(.7,projection(z).w/1600);ctx.stroke();}};
 const body=[P(-half*.88,12),P(half*.88,12),P(half*.96,h*.27),P(half*.82,h*.43),P(half*.68,h*.51),P(half*.62,h*.91),P(-half*.62,h*.91),P(-half*.68,h*.51),P(-half*.82,h*.43),P(-half*.96,h*.27)];rounded(body,c[1],'#17272d');
 const glass=[P(-half*.55,h*.62),P(half*.55,h*.62),P(half*.48,h*.82),P(half*.39,h*.86),P(-half*.39,h*.86),P(-half*.48,h*.82)];rounded(glass,'#102837','#6e858788');
 const scale=projection(z).w/VEHICLE.roadHalf,r=Math.max(1,half*scale*.12);for(const side of [-1,1]){const p=P(side*half*.72,h*.30);ctx.fillStyle=t.braking?'#ff8a72':'#e56664';ctx.beginPath();ctx.ellipse(p[0],p[1],r*1.5,r*.82,0,0,Math.PI*2);ctx.fill();}
 poly([P(-half*.20,h*.18),P(half*.20,h*.18),P(half*.20,h*.27),P(-half*.20,h*.27)],'#c1ccaa');const left=P(-half*.68,h*.12),right=P(half*.68,h*.12);line(left[0],left[1],right[0],right[1],'#24383d',Math.max(1,scale*8));
 if(t.color==='taxi'){const roof=P(0,h*.94);roundRect(roof[0]-r,roof[1]-r*.5,r*2,r,2,'#c1dbab');}
}
// Vehicles are true low-poly 3D meshes: every part is a closed convex solid, so hidden faces are
// culled, parts are layered back-to-front, and anything behind the camera is clipped away.
const TRAFFIC_COLORS={white:'#b6c5bf',dark:'#4e6c77',red:'#a74e55',taxi:'#c4b264',silver:'#c8d2c7',blue:'#7fa5b7'};
const TRAFFIC_LIGHT=(()=>{const v=[-.35,1,-.55],m=Math.hypot(...v);return v.map(n=>n/m);})();
const shadeCache=new Map();
function shadeHex(hex,k){
 const key=hex+k.toFixed(2);let out=shadeCache.get(key);if(out)return out;
 const n=parseInt(hex.slice(1,7),16),f=v=>Math.round(clamp(v*k,0,255));
 out=`rgb(${f(n>>16&255)},${f(n>>8&255)},${f(n&255)})`;if(shadeCache.size>4000)shadeCache.clear();shadeCache.set(key,out);return out;
}
function trafficCameraDepth(z,lateral){
 const view=activeView(),loop=activeLoopCamera();
 if(loop&&view!=='bird'&&view!=='cockpit'){const dx=(curve(z)+lateral-loop.x)*VEHICLE.roadHalf,dz=z-180-loop.longitudinal;return dx*loop.s+dz*loop.c;}
 if(view==='cockpit')return z-cockpitMetrics().eyeZ;
 if(mode==='lobby')return z+520;
 return z+chaseCam().dist;
}
function trafficNearDepth(){const view=activeView();if(activeLoopCamera()&&view!=='bird'&&view!=='cockpit')return 95;return view==='cockpit'?36:46;}
// A general convex block: bottom edge from a0 to a1 with half-widths w0/w1, top edge from ta0 to ta1 with half-widths tw0/tw1.
function block(o){
 const {a0,a1,w0,w1=w0,b0=0,b1=b0,ta0=a0,ta1=a1,tw0=w0,tw1=tw0,t0,t1=t0}=o;
 const v=[[a0,-w0,b0],[a1,-w1,b1],[a1,w1,b1],[a0,w0,b0],[ta0,-tw0,t0],[ta1,-tw1,t1],[ta1,tw1,t1],[ta0,tw0,t0]];
 return {v,faces:[{i:[0,1,2,3],n:'bottom'},{i:[4,5,6,7],n:'top'},{i:[0,3,7,4],n:'rear'},{i:[1,2,6,5],n:'front'},{i:[0,1,5,4],n:'left'},{i:[3,2,6,7],n:'right'}]};
}
function hexa(bottom,top){const [a0,a1,s0,s1,h0]=bottom,[b0,b1,t0,t1,h1]=top;const p=block({a0,a1,w0:1,b0:h0,ta0:b0,ta1:b1,tw0:1,t0:h1});p.v=[[a0,s0,h0],[a1,s0,h0],[a1,s1,h0],[a0,s1,h0],[b0,t0,h1],[b1,t0,h1],[b1,t1,h1],[b0,t1,h1]];return p;}
// A wheel: an octagonal prism whose axle runs across the vehicle.
function wheel(ac,s0,s1,r,hc=r){
 const ring=[];for(let k=0;k<8;k++){const ang=(k+.5)/8*Math.PI*2;ring.push([ac+Math.cos(ang)*r,hc+Math.sin(ang)*r]);}
 const v=[...ring.map(([a,h])=>[a,s0,h]),...ring.map(([a,h])=>[a,s1,h])],faces=[{i:[0,1,2,3,4,5,6,7],n:'left'},{i:[8,9,10,11,12,13,14,15],n:'right'}];
 for(let k=0;k<8;k++)faces.push({i:[k,(k+1)%8,8+(k+1)%8,8+k],n:'tread'});
 return {v,faces};
}
function orientSolid(part){
 const c=[0,0,0];part.v.forEach(p=>{c[0]+=p[0];c[1]+=p[1];c[2]+=p[2];});c.forEach((_,k)=>c[k]/=part.v.length);
 const q=p=>[p[1]*VEHICLE.roadHalf,p[2],p[0]],qc=q(c);
 for(const f of part.faces){
  f.orig=f.i.slice();const pts=f.i.map(i=>part.v[i]),fc=[0,0,0];pts.forEach(p=>{fc[0]+=p[0]/pts.length;fc[1]+=p[1]/pts.length;fc[2]+=p[2]/pts.length;});
  // Newell's method gives a stable normal even for slightly non-planar faces.
  let nn=[0,0,0];for(let k=0;k<pts.length;k++){const A=q(pts[k]),B=q(pts[(k+1)%pts.length]);nn[0]+=(A[1]-B[1])*(A[2]+B[2]);nn[1]+=(A[2]-B[2])*(A[0]+B[0]);nn[2]+=(A[0]-B[0])*(A[1]+B[1]);}
  const out=q(fc).map((x,k)=>x-qc[k]);
  if(nn[0]*out[0]+nn[1]*out[1]+nn[2]*out[2]<0){f.i=f.i.slice().reverse();nn=nn.map(x=>-x);}
  const m=Math.hypot(...nn)||1;f.normal=nn.map(x=>x/m);
 }
 return part;
}
const MESH_CACHE=new Map();
function cachedMesh(key,build){let m=MESH_CACHE.get(key);if(!m){m=build();MESH_CACHE.set(key,m);if(MESH_CACHE.size>200)MESH_CACHE.delete(MESH_CACHE.keys().next().value);}return m;}
// A parametric road car: trunk, cabin section and hood blocks, a glasshouse, bumpers, mirrors and wheels.
function carMesh(o){
 const parts=[],add=(solid,p)=>parts.push(Object.assign(orientSolid(solid),p));
 const {L,hw,h,color,clear=20,wheelR=30,wheels=[.17,.80],belt=h*.52,deck=belt,nose=belt*.78,cab=[.20,.74],roof=[.32,.60],cabW=.88,roofW=.68,tire=.30,flare=1}=o;
 for(const ac of wheels)for(const side of [-1,1]){const outer=side*hw*(.995*flare),inner=side*hw*(1-tire);add(wheel(L*ac,Math.min(inner,outer),Math.max(inner,outer),wheelR),{layer:0,color:'#11191e',kind:'wheel'});}
 const ca0=L*cab[0],ca1=L*cab[1];
 if(o.bed){
  // Pickup: open bed behind the cab, cab block, long hood.
  add(block({a0:0,a1:ca0,w0:hw*.98,b0:clear+10,t0:deck,ta0:L*.01}),{layer:1,color,kind:'bed'});
 }else add(block({a0:0,a1:ca0,w0:hw*.97,b0:clear+6,t0:deck,ta0:L*.025,tw0:hw*.93}),{layer:1,color,kind:'trunk'});
 add(block({a0:ca0,a1:ca1,w0:hw*.98,b0:clear,t0:o.bed?deck:belt,t1:belt,tw0:hw*.95}),{layer:1,color,kind:'mid'});
 add(block({a0:ca1,a1:L,w0:hw*.97,w1:hw*.90,b0:clear,b1:clear+10,t0:belt,t1:nose,ta1:L*.985,tw0:hw*.95,tw1:hw*.86}),{layer:1,color,kind:'hood'});
 if(flare>1)for(const ac of wheels)for(const side of [-1,1])add(block({a0:L*ac-wheelR*1.35,a1:L*ac+wheelR*1.35,w0:hw*.05,b0:wheelR*1.15,t0:wheelR*1.75,ta0:L*ac-wheelR*1.1,ta1:L*ac+wheelR*1.1}),{layer:1.2,color:'#1c262c',kind:'flare',offset:side*hw*.97});
 add(block({a0:-5,a1:L*.035,w0:hw*.99,b0:clear-4,t0:clear+26}),{layer:1,color:o.bumper||'#1a252c',kind:'rearBumper'});
 add(block({a0:L*.965,a1:L+5,w0:hw*.95,b0:clear-4,t0:clear+24}),{layer:1,color:o.bumper||'#1a252c',kind:'frontBumper'});
 const r0=L*roof[0],r1=L*roof[1];
 add(block({a0:ca0+L*.01,a1:ca1,w0:hw*cabW,b0:belt-1,b1:o.bed?deck-1:belt-1,ta0:r0,ta1:r1,tw0:hw*roofW,t0:h}),{layer:2,color,kind:o.bed?'cab':'cabin',glassRear:!o.bed});
 if(o.bed)add(block({a0:L*.015,a1:ca0-4,w0:hw*.84,b0:deck-14,t0:deck-13}),{layer:1.6,color:'#0d161b',kind:'bedFloor'});
 for(const side of [-1,1])add(block({a0:ca1-L*.03,a1:ca1-L*.005,w0:hw*.10,b0:belt+4,t0:belt+20}),{layer:3,color,kind:'mirror',offset:side*hw*1.03});
 if(o.wing)for(const side of [-1,1])add(block({a0:L*.03,a1:L*.06,w0:hw*.03,b0:deck-1,t0:deck+o.wing*.75}),{layer:2.5,color:'#11191e',kind:'post',offset:side*hw*.55});
 if(o.wing)add(block({a0:-2,a1:L*.075,w0:hw*.95,b0:deck+o.wing*.75,t0:deck+o.wing,ta0:-4}),{layer:3,color:'#141d23',kind:'wing'});
 if(o.lip)add(block({a0:0,a1:L*.05,w0:hw*.90,b0:deck,t0:deck+o.lip,ta0:-3,ta1:L*.03}),{layer:2.4,color,kind:'lip'});
 if(o.rails)for(const side of [-1,1])add(block({a0:r0+6,a1:r1-6,w0:hw*.035,b0:h,t0:h+9}),{layer:3,color:'#1a252c',kind:'rail',offset:side*hw*roofW*.85});
 if(o.lightBar)add(block({a0:r1-L*.06,a1:r1-L*.02,w0:hw*.62,b0:h,t0:h+14}),{layer:3,color:'#141d23',kind:'lightBar'});
 add(block({a0:r1-L*.06,a1:r1-L*.015,w0:hw*.04,b0:h-1,t0:h+9,ta0:r1-L*.03}),{layer:3,color:'#141c21',kind:'fin'});
 if(o.bulge||o.wing||o.stock||o.bed)add(block({a0:ca1+L*.03,a1:L*.93,w0:hw*.30,b0:belt-2,b1:nose-2,t0:belt+6,t1:nose+3,tw0:hw*.24}),{layer:1.3,color,kind:'bulge'});
 if(o.sign)add(block({a0:L*.40,a1:L*.50,w0:hw*.16,b0:h,ta0:L*.41,ta1:L*.49,tw0:hw*.14,t0:h+22}),{layer:3,color:'#dfe9c6',kind:'sign'});
 for(const p of parts)if(p.offset){for(const v of p.v)v[1]+=p.offset;}
 return {parts,L,h,hw,style:o,wheelSpots:wheels.map(ac=>({a:L*ac,r:wheelR}))};
}
function trafficModel(t){
 const L=t.length||560,hw=VEHICLE.trafficWidth*.5,type=t.type,color=TRAFFIC_COLORS[t.color]||TRAFFIC_COLORS.white;
 return cachedMesh(`t:${type}:${t.color}:${L}:${t.paint||''}:${t.number||''}`,()=>{
  if(type==='truck'){
   const h=270,cab=L*.21,parts=[],add=(solid,o)=>parts.push(Object.assign(orientSolid(solid),o));
   for(const ac of [L*.10,L*.24,L*.86])for(const side of [-1,1])add(wheel(ac,Math.min(side*hw*.70,side*hw*.99),Math.max(side*hw*.70,side*hw*.99),33),{layer:0,color:'#11191e',kind:'wheel'});
   add(block({a0:0,a1:L,w0:hw*.6,b0:22,t0:46}),{layer:1,color:'#1b272d',kind:'chassis'});
   add(block({a0:L*.02,a1:L-cab-L*.02,w0:hw*1.02,b0:52,t0:h}),{layer:2,color:t.color==='dark'?'#4e6c77':'#c4ccc4',kind:'box'});
   add(block({a0:L-cab,a1:L,w0:hw*.94,b0:40,ta1:L-cab*.18,tw0:hw*.90,t0:h*.74}),{layer:2,color,kind:'truckCab'});
   add(block({a0:L-cab+6,a1:L-cab+30,w0:hw*.86,b0:h*.74,t0:h*.86,ta1:L-cab+24}),{layer:2,color,kind:'deflector'});
   for(const side of [-1,1])add(block({a0:L-cab*.30,a1:L-cab*.24,w0:hw*.03,b0:h*.40,t0:h*.62}),{layer:3,color:'#141d23',kind:'mirror',offset:side*hw*1.0});
   for(const p of parts)if(p.offset)for(const v of p.v)v[1]+=p.offset;
   return {parts,h,L,hw};
  }
  if(type==='van'){
   const h=221,parts=[],add=(solid,o)=>parts.push(Object.assign(orientSolid(solid),o));
   for(const ac of [L*.17,L*.80])for(const side of [-1,1])add(wheel(ac,Math.min(side*hw*.70,side*hw*.99),Math.max(side*hw*.70,side*hw*.99),30),{layer:0,color:'#11191e',kind:'wheel'});
   add(block({a0:0,a1:L,w0:hw*.98,b0:26,t0:h*.46,ta0:L*.01,ta1:L*.97,tw0:hw*.97}),{layer:1,color,kind:'vanBody'});
   add(block({a0:L*.01,a1:L*.97,w0:hw*.97,b0:h*.46,ta0:L*.02,ta1:L*.72,tw0:hw*.88,t0:h}),{layer:2,color,kind:'vanTop'});
   add(block({a0:-5,a1:L*.03,w0:hw*.99,b0:20,t0:46}),{layer:1,color:'#1a252c',kind:'rearBumper'});
   add(block({a0:L*.97,a1:L+5,w0:hw*.97,b0:20,t0:46}),{layer:1,color:'#1a252c',kind:'frontBumper'});
   for(const side of [-1,1])add(block({a0:L*.70,a1:L*.73,w0:hw*.09,b0:h*.46,t0:h*.58}),{layer:3,color,kind:'mirror',offset:side*hw*1.02});
   for(const p of parts)if(p.offset)for(const v of p.v)v[1]+=p.offset;
   return {parts,h,L,hw,wheelSpots:[{a:L*.17,r:30},{a:L*.80,r:30}]};
  }
  if(type==='stock')return carMesh({L,hw,h:132,color:t.paint,clear:12,wheelR:28,belt:70,deck:68,nose:52,cab:[.30,.72],roof:[.40,.62],cabW:.84,roofW:.62,lip:16,stock:true,number:t.number,lights:'stock'});
  if(type==='police'){const m=carMesh({L,hw,h:150,color:'#e9eef0',clear:20,wheelR:29,belt:74,deck:72,nose:62,cab:[.22,.74],roof:[.33,.61],lightBar:true,police:true,lights:'bar'});for(const p of m.parts)if(['trunk','hood','rearBumper','frontBumper'].includes(p.kind))p.color='#1b2228';return m;}
  if(type==='sport')return carMesh({L,hw,h:124,color,clear:16,wheelR:27,belt:62,deck:60,nose:46,cab:[.24,.70],roof:[.38,.56],cabW:.86,roofW:.62,lip:7});
  return carMesh({L,hw,h:146,color,clear:20,wheelR:28,belt:74,deck:72,nose:62,cab:[.20,.75],roof:[.32,.60],sign:t.color==='taxi'});
 });
}
// Player vehicles that are drawn as meshes. Each has its own silhouette and proportions.
const PLAYER_SHAPES={
 gtr:{h:166,clear:18,wheelR:32,belt:84,deck:82,nose:64,cab:[.27,.74],roof:[.40,.62],cabW:.88,roofW:.66,wing:30,lights:'quad'},
 supra:{h:156,clear:16,wheelR:31,belt:76,deck:78,nose:54,cab:[.26,.68],roof:[.38,.58],cabW:.86,roofW:.62,lip:9,lights:'slim'},
 civic:{h:176,clear:16,wheelR:30,belt:86,deck:86,nose:66,cab:[.12,.70],roof:[.18,.60],cabW:.90,roofW:.72,wing:26,lights:'boomerang'},
 rs6:{h:178,clear:18,wheelR:33,belt:88,deck:90,nose:70,cab:[.05,.72],roof:[.06,.60],cabW:.90,roofW:.74,rails:true,flare:1.03,lights:'bar'},
 g63:{h:238,clear:32,wheelR:40,belt:132,deck:132,nose:124,cab:[.05,.70],roof:[.06,.67],cabW:.92,roofW:.88,flare:1.06,spareRear:true,lights:'round'},
 raptor:{h:238,clear:42,wheelR:46,wheels:[.15,.80],belt:130,deck:124,nose:122,cab:[.38,.70],roof:[.41,.66],cabW:.92,roofW:.84,bed:true,flare:1.07,lightBar:true,tire:.34,lights:'c'},
 chiron:{h:140,clear:14,wheelR:30,belt:66,deck:64,nose:46,cab:[.30,.70],roof:[.40,.58],cabW:.82,roofW:.56,lip:10,lights:'bar'},
 miata:{h:142,clear:16,wheelR:27,belt:72,deck:72,nose:56,cab:[.30,.58],roof:[.36,.53],cabW:.84,roofW:.64,lights:'slim'}
};
function playerMesh(id){
 const car=CARS[id],c=paints[paint]||paints.silver,shape=PLAYER_SHAPES[id];
 return cachedMesh(`p:${id}:${paint}:${helmetPaint}`,()=>car.bike?bikeMesh(id,c):carMesh({L:car.length,hw:car.width*.5,color:c[0],...shape}));
}
// Motorbikes with riders: wheels, frame, tank, seat, fairing and a crouched or upright rider.
function bikeMesh(id,c){
 const car=CARS[id],L=car.length,hw=car.width*.5,parts=[],add=(solid,o)=>parts.push(Object.assign(orientSolid(solid),o)),style=car.style||'sport',paintC=c[0],helmet=(paints[helmetPaint]||paints.lime)[0],suit='#33434d';
 const R=style==='scooter'?24:style==='cruiser'?34:36,tw=hw*(style==='cruiser'?.42:.30);
 add(wheel(R+4,-tw,tw,R),{layer:0,color:'#0d1418',kind:'wheel'});add(wheel(L-R-4,-tw*.85,tw*.85,R),{layer:0,color:'#0d1418',kind:'wheel'});
 if(style==='scooter'){
  add(block({a0:L*.08,a1:L*.62,w0:hw*.55,b0:R*.6,t0:R*1.9,ta0:L*.04,tw0:hw*.62}),{layer:1,color:paintC,kind:'scootBody'});
  add(block({a0:L*.62,a1:L*.80,w0:hw*.60,b0:R*.9,t0:150,ta0:L*.64,ta1:L*.74,tw0:hw*.48}),{layer:1,color:paintC,kind:'legShield'});
  add(block({a0:L*.70,a1:L*.76,w0:hw*.08,b0:R,t0:158}),{layer:1.2,color:'#11191e',kind:'stem'});
  add(block({a0:L*.70,a1:L*.78,w0:hw*.75,b0:150,t0:162}),{layer:3,color:'#11191e',kind:'bars'});
  add(block({a0:L*.12,a1:L*.52,w0:hw*.50,b0:R*1.9,t0:R*1.9+12}),{layer:1.5,color:'#141c21',kind:'seat'});
  add(block({a0:L*.84,a1:L*.98,w0:hw*.45,b0:R*1.4,t0:R*2.3,ta0:L*.82,ta1:L*.95}),{layer:1,color:paintC,kind:'fender'});
 }else if(style==='cruiser'){
  add(block({a0:L*.28,a1:L*.62,w0:hw*.62,b0:18,t0:84}),{layer:1,color:'#59666b',kind:'engine'});
  add(block({a0:L*.50,a1:L*.76,w0:hw*.46,b0:96,t0:122,ta0:L*.52,ta1:L*.72,tw0:hw*.40}),{layer:1.5,color:paintC,kind:'tank'});
  add(block({a0:L*.20,a1:L*.52,w0:hw*.52,b0:72,t0:88,ta0:L*.22}),{layer:1.5,color:'#141c21',kind:'seat'});
  add(block({a0:-4,a1:L*.22,w0:hw*.50,b0:R*1.3,t0:R*2.1,ta0:L*.02}),{layer:1.2,color:paintC,kind:'fender'});
  for(const side of [-1,1])add(block({a0:-8,a1:L*.44,w0:hw*.08,b0:24,t0:38,b1:30,t1:44}),{layer:1.3,color:'#c6d0cf',kind:'pipe',offset:side*hw*.62});
  add(block({a0:L*.76,a1:L*.84,w0:hw*.06,b0:R,t0:150,ta0:L*.70,ta1:L*.77}),{layer:1.2,color:'#9aa6a8',kind:'fork'});
  add(block({a0:L*.66,a1:L*.72,w0:hw*1.05,b0:146,t0:156}),{layer:3,color:'#c6d0cf',kind:'bars'});
  add(block({a0:L*.82,a1:L*.88,w0:hw*.24,b0:112,t0:136}),{layer:1.4,color:'#c6d0cf',kind:'headlamp'});
 }else{
  add(block({a0:L*.30,a1:L*.66,w0:hw*.50,b0:24,t0:78}),{layer:1,color:'#283238',kind:'engine'});
  add(block({a0:L*.52,a1:L*.80,w0:hw*.62,b0:46,t0:124,ta0:L*.56,ta1:L*.74,tw0:hw*.52}),{layer:1.5,color:paintC,kind:'fairing'});
  add(block({a0:L*.70,a1:L*.92,w0:hw*.52,b0:60,b1:76,t0:150,t1:120,ta0:L*.68,ta1:L*.80,tw0:hw*.34}),{layer:1.6,color:paintC,kind:'nose'});
  add(block({a0:L*.44,a1:L*.66,w0:hw*.46,b0:96,t0:128,ta0:L*.46,ta1:L*.62,tw0:hw*.38}),{layer:1.7,color:shadeHex(paintC,.8).replace(/rgb\((\d+),(\d+),(\d+)\)/,(m,r,g,b)=>'#'+[r,g,b].map(n=>(+n).toString(16).padStart(2,'0')).join('')),kind:'tank'});
  add(block({a0:L*.06,a1:L*.46,w0:hw*.36,b0:78,b1:92,t0:118,t1:104,ta0:L*.02,ta1:L*.42,tw0:hw*.20}),{layer:1.5,color:paintC,kind:'tail'});
  add(block({a0:L*.10,a1:L*.36,w0:hw*.40,b0:30,t0:54,ta0:L*.14}),{layer:1.2,color:'#9aa6a8',kind:'swingarm'});
  add(block({a0:L*.10,a1:L*.22,w0:hw*.16,b0:60,t0:82}),{layer:1.3,color:'#30393e',kind:'exhaust',offset:hw*.30});
 }
 // Rider: legs, torso, arms and helmet. Sport riders tuck in, cruiser riders sit up.
 const seatA=style==='scooter'?L*.34:style==='cruiser'?L*.36:L*.40,seatH=style==='scooter'?R*1.9+12:style==='cruiser'?88:108;
 const lean=style==='sport'?1.05:style==='scooter'?.10:.22,torso=style==='sport'?66:style==='cruiser'?64:66,shoulderA=seatA+torso*Math.sin(lean),shoulderH=seatH+torso*Math.cos(lean);
 for(const side of [-1,1]){
  add(block({a0:seatA-10,a1:seatA+44,w0:hw*.18,b0:seatH-26,t0:seatH+4,ta0:seatA-6}),{layer:2,farLayer:.8,color:suit,kind:'thigh',offset:side*hw*.58});
  add(block({a0:seatA+(style==='cruiser'?60:16),a1:seatA+(style==='cruiser'?78:34),w0:hw*.15,b0:style==='scooter'?R*1.9:40,t0:seatH-18}),{layer:2,farLayer:.8,color:'#11191e',kind:'shin',offset:side*hw*.60});
 }
 add(block({a0:seatA-24,a1:seatA+22,w0:hw*.62,b0:seatH-4,ta0:shoulderA-22,ta1:shoulderA+14,tw0:hw*.82,t0:shoulderH}),{layer:3,color:suit,kind:'torso'});
 const barA=style==='scooter'?L*.74:style==='cruiser'?L*.69:L*.70,barH=style==='scooter'?156:style==='cruiser'?150:118;
 for(const side of [-1,1])add(block({a0:shoulderA-6,a1:barA,w0:hw*.14,b0:shoulderH-24,b1:barH-6,t0:shoulderH-4,t1:barH+6}),{layer:3.2,farLayer:2.9,color:suit,kind:'arm',offset:side*hw*.74});
 const hA=shoulderA+(style==='sport'?20:8),hH=shoulderH+(style==='sport'?2:12);
 add(block({a0:hA-22,a1:hA+22,w0:hw*.42,b0:hH,t0:hH+36,ta0:hA-16,ta1:hA+16,tw0:hw*.34}),{layer:4,color:helmet,kind:'helmet'});
 for(const p of parts)if(p.offset)for(const v of p.v)v[1]+=p.offset;
 return {parts,L,h:hH+36,hw,bike:true,style:{lights:style}};
}
// Draws a mesh at road position (rear z, lateral x) with optional yaw, roll, pitch and scale.
function drawMeshVehicle(mesh,o){
 const {parts,L}=mesh,RH=VEHICLE.roadHalf,{z:rear,x:lat,yaw=0,roll=0,pitch=0,scale=1,lift=0}=o,centerZ=rear+L*scale*.5,near=trafficNearDepth();
 const yc=Math.cos(yaw),ys=Math.sin(yaw),rc=Math.cos(roll),rs=Math.sin(roll),pc=Math.cos(pitch),ps=Math.sin(pitch);
 const local=(a,s,h)=>{let A=a,S=s*RH,Hh=h;if(pitch){const na=A*pc-Hh*ps,nh=A*ps+Hh*pc;A=na;Hh=nh;}if(roll){const ns=S*rc+Hh*rs,nh=-S*rs+Hh*rc;S=ns;Hh=nh;}return [A*scale,S*scale,Hh*scale+lift];};
 const place=(a,s,h)=>{const [A,S,Hh]=local(a,s,h),along=A-L*scale*.5;return [centerZ+along*yc-S*ys,lat+(S*yc+along*ys)/RH,Hh];};
 const depthOf=p=>{const [z,x]=place(...p);return trafficCameraDepth(z,x);};
 const screen=p=>{const [z,x,h]=place(...p),pr=projection(z,x);return [pr.x,pr.y-h*pr.w/RH];};
 const clipFace=pts=>{const out=[],d=pts.map(p=>depthOf(p)-near);for(let k=0;k<pts.length;k++){const p=pts[k],q=pts[(k+1)%pts.length],dp=d[k],dq=d[(k+1)%pts.length];if(dp>=0)out.push(p);if((dp>=0)!==(dq>=0)){const u=dp/(dp-dq);out.push([p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u,p[2]+(q[2]-p[2])*u]);}}return out;};
 const edge=Math.max(.5,Math.min(1.6,projection(Math.max(rear,1)).w/700*scale));
 if(!o.noShadow){const w=mesh.hw*(mesh.bike?.85:1.12),sh=clipFace([[-L*.02,-w,0],[L*1.02,-w,0],[L*1.02,w,0],[-L*.02,w,0]]).map(p=>{const [z,x]=place(p[0],p[1],0),pr=projection(z,x);return [pr.x,pr.y];});if(sh.length>2)poly(sh,'#03080c66');}
 // Which side of the vehicle the camera sees decides whether side-mounted parts sit in front of or behind the body.
 const sideVisible=s=>{const q=[[0,s,0],[L,s,0],[L,s,mesh.h],[0,s,mesh.h]];if(s>0)q.reverse();if(q.some(p=>depthOf(p)<near))return false;const sp=q.map(screen);let a=0;for(let k=0;k<4;k++){const P=sp[k],Q=sp[(k+1)%4];a+=P[0]*Q[1]-Q[0]*P[1];}return a>0;};
 let camSide=sideVisible(mesh.hw)?1:sideVisible(-mesh.hw)?-1:0;
 // Close to the camera the side test can be clipped away; then the car's screen position tells us which side we see.
 if(!camSide&&depthOf([0,0,0])<near*4){const c=screen([L*.75,0,0]),e=screen([L*.75,mesh.hw,0]);const dx=W*.5-c[0];if(Math.abs(dx)>Math.abs(e[0]-c[0])*.5)camSide=Math.sign(dx);}
 o.camSide=camSide;
 const layerOf=p=>p.offset&&camSide&&Math.sign(p.offset)!==camSide?(p.farLayer!=null?p.farLayer:.6):p.layer;
 const ordered=parts.map(p=>{let d=0;for(const v of p.v)d+=depthOf(v);return {p,d:d/p.v.length,l:layerOf(p)};}).sort((A,B)=>A.l-B.l||B.d-A.d);
 for(const {p:part} of ordered){
  for(const f of part.faces){
   const pts=clipFace(f.i.map(i=>part.v[i]));if(pts.length<3)continue;
   const sp=pts.map(screen);let area=0;for(let k=0;k<sp.length;k++){const a=sp[k],b=sp[(k+1)%sp.length];area+=a[0]*b[1]-b[0]*a[1];}
   if(area<=.01)continue;
   const n=f.normal,light=n[0]*TRAFFIC_LIGHT[0]+n[1]*TRAFFIC_LIGHT[1]+n[2]*TRAFFIC_LIGHT[2],k=part.kind==='wheel'?(f.n==='tread'?.85:1.1):.60+.50*Math.max(0,light)+(n[1]>.6?.06:0);
   ctx.beginPath();sp.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle=shadeHex(part.color,k);ctx.fill();
   ctx.strokeStyle=part.kind==='wheel'?'#05090c':'#0a151b77';ctx.lineWidth=edge*.9;ctx.lineJoin='round';ctx.stroke();
   decorateFace(o,mesh,part,f,p=>depthOf(p)<near?null:screen(p),edge);
  }
 }
}
function drawTrafficCar(t){
 const yaw=clamp(((t.targetX!=null?t.targetX:t.x)-t.x)*.55,-.12,.12);
 drawMeshVehicle(trafficModel(t),{z:t.z,x:t.x,yaw,spin:Math.min(9,t.speed/40),braking:t.braking,signal:t.signal&&Math.sin(simTime*10)>0?Math.sign((t.targetX!=null?t.targetX:t.x)-t.x):0,traffic:t});
}
// Glass, lights, plates, grilles, rims and panel lines are painted onto whichever faces face the camera.
function decorateFace(o,mesh,part,face,S,edge){
 const {L,h}=mesh,glass='#102837',rim='#6e858799',k=part.kind,n=face.n,v=part.v,fi=face.orig.map(i=>v[i]),style=mesh.style||{};
 const quad=(pts,fill,stroke,glow)=>{const sp=pts.map(S);if(sp.some(p=>!p))return;if(glow){ctx.shadowColor=glow;ctx.shadowBlur=glow==='#ff6b5c'?14:6;}poly(sp,fill);ctx.shadowBlur=0;if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=edge*.8;ctx.stroke();}};
 const lerp3=(p,q,u)=>[p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u,p[2]+(q[2]-p[2])*u];
 const inset=(u0,u1,w0,w1)=>{const [p0,p1,p2,p3]=fi;const at=(u,w)=>lerp3(lerp3(p0,p1,u),lerp3(p3,p2,u),w);return [at(u0,w0),at(u1,w0),at(u1,w1),at(u0,w1)];};
 const brake=o.braking?'#ff8a72':'#d9544f',tail=o.braking?'#ff6b5c':null,lamp=(u0,u1,w0,w1)=>quad(inset(u0,u1,w0,w1),brake,null,tail),head=(u0,u1,w0,w1)=>quad(inset(u0,u1,w0,w1),'#e6efd4',null,'#e6efd4');
 const sig=o.signal||0,amber=(u0,u1,w0,w1)=>quad(inset(u0,u1,w0,w1),'#ffd772',null,'#ffd772');
 if(k==='wheel'&&(n==='left'||n==='right')){
  const c=[0,0,0];fi.forEach(p=>{c[0]+=p[0]/fi.length;c[1]+=p[1]/fi.length;c[2]+=p[2]/fi.length;});
  const ax=fi[0].map((x,i)=>x-c[i]),ay=fi[2].map((x,i)=>x-c[i]),at=(ang,r)=>{const a=ang-Math.PI/8;return [c[0]+(ax[0]*Math.cos(a)+ay[0]*Math.sin(a))*r,c[1]+(ax[1]*Math.cos(a)+ay[1]*Math.sin(a))*r,c[2]+(ax[2]*Math.cos(a)+ay[2]*Math.sin(a))*r];};
  quad(fi.map(p=>lerp3(c,p,.70)),'#a9b4b7','#2b353a');quad(fi.map(p=>lerp3(c,p,.62)),'#1d2529');
  const spin=(o.spin||0)*simTime;for(let j=0;j<5;j++){const a=spin+j*Math.PI*2/5;quad([at(a-.16,.18),at(a+.16,.18),at(a+.09,.62),at(a-.09,.62)],'#9aa6aa');}
  quad(fi.map(p=>lerp3(c,p,.20)),'#c3ccce','#2b3439');return;
 }
 if(k==='cabin'||k==='cab'){
  if(n==='rear'&&part.glassRear!==false){quad(inset(.10,.90,.10,.86),glass,rim);quad(inset(.36,.64,.88,.95),o.braking?'#ff8a72':'#a8333a',null,o.braking?'#ff6b5c':null);}
  else if(n==='rear')quad(inset(.16,.84,.30,.80),glass,rim);
  else if(n==='front')quad(inset(.08,.92,.06,.88),glass,rim);
  if((n==='left'||n==='right'))quad(inset(.05,.95,.04,.08),'#c9d3d488');
  if(n==='left'||n==='right'){if(k==='cab'||style.bed)quad(inset(.12,.88,.10,.82),glass,rim);else{quad(inset(.06,.48,.10,.84),glass,rim);quad(inset(.53,.92,.10,.84),glass,rim);}}
 }
 if(k==='vanTop'){if(n==='rear')quad(inset(.12,.88,.30,.85),glass,rim);else if(n==='front')quad(inset(.10,.90,.12,.88),glass,rim);else if(n==='left'||n==='right'){quad(inset(.05,.30,.30,.80),glass,rim);quad(inset(.36,.62,.30,.80),glass,rim);quad(inset(.68,.94,.30,.80),glass,rim);}}
 if(k==='vanBody'&&n==='rear'){quad(inset(.38,.62,.18,.60),'#c8d2b4','#24383d');lamp(.03,.16,.55,.95);lamp(.84,.97,.55,.95);if(sig)amber(...(sig<0?[.03,.16,.30,.52]:[.84,.97,.30,.52]));quad(inset(.497,.503,.05,.98),'#0a151b88');}
 if(k==='vanBody'&&(n==='left'||n==='right'))quad(inset(.40,.402,.10,.96),'#0a151b77');
 if(k==='truckCab'){if(n==='front'){quad(inset(.10,.90,.45,.92),glass,rim);head(.06,.24,.10,.22);head(.76,.94,.10,.22);for(let i=0;i<5;i++)quad(inset(.30,.70,.12+i*.05,.14+i*.05),'#0b151b');}else if(n==='left'||n==='right')quad(inset(.30,.85,.48,.88),glass,rim);}
 if(k==='box'&&n==='rear'){for(const u of [.25,.5,.75])quad(inset(u-.006,u+.006,.05,.95),'#3d555a');quad(inset(.02,.98,.94,.97),'#9aa7a2');lamp(.02,.10,.03,.10);lamp(.90,.98,.03,.10);if(sig)amber(...(sig<0?[.02,.10,.11,.15]:[.90,.98,.11,.15]));}
 if(k==='box'&&(n==='left'||n==='right'))for(let i=1;i<6;i++)quad(inset(i/6-.004,i/6+.004,.05,.95),'#2a3e4466');
 if(k==='chassis'&&n==='rear')quad(inset(.30,.70,.15,.85),'#c1ccaa');
 if(k==='trunk'&&n==='rear'){
  const L2=style.lights;
  if(L2==='bar'){lamp(.04,.96,.62,.80);}
  else if(L2==='quad'){for(const u of [.06,.20,.68,.82])lamp(u,u+.12,.50,.82);}
  else if(L2==='slim'){lamp(.04,.30,.66,.82);lamp(.70,.96,.66,.82);lamp(.30,.70,.72,.76);}
  else if(L2==='boomerang'){lamp(.04,.24,.40,.82);lamp(.76,.96,.40,.82);lamp(.04,.34,.70,.82);lamp(.66,.96,.70,.82);}
  else if(L2==='round'){lamp(.05,.18,.30,.80);lamp(.82,.95,.30,.80);}
  else {lamp(.04,.30,.45,.80);lamp(.70,.96,.45,.80);}
  if(sig)amber(...(sig<0?[.04,.14,.24,.42]:[.86,.96,.24,.42]));
  quad(inset(.36,.64,.12,.44),'#c8d2b4','#24383d');
  if(style.spareRear){const c=inset(.30,.70,.40,.98);quad(c,'#11191e','#05090c');quad(inset(.38,.62,.52,.86),'#59666b');}
 }
 if(k==='bed'){if(n==='rear'){lamp(.02,.10,.25,.85);lamp(.90,.98,.25,.85);if(sig)amber(...(sig<0?[.02,.10,.05,.22]:[.90,.98,.05,.22]));quad(inset(.30,.70,.35,.80),'#2a353b');quad(inset(.40,.60,.48,.66),'#c8d2b4');}
  if(n==='top')quad(inset(.04,.96,.06,.94),'#0d161b');}
 if(k==='rearBumper'&&n==='rear'){quad(inset(.12,.88,.10,.30),'#0b1216');if(!style.bed){for(const u of style.lip>8||style.wing?[.14,.22,.78,.86]:[.16,.84]){quad(inset(u-.035,u+.035,.18,.62),'#7b8588','#2b3439');quad(inset(u-.022,u+.022,.26,.54),'#05090b');}}if(style.lip>8)for(const u of [.3,.45,.55,.7])quad(inset(u-.01,u+.01,.05,.6),'#0b1216');}
 if(k==='hood'&&n==='front'){
  const g=style.lights;quad(inset(.30,.70,.12,.62),'#0b1419');for(let i=1;i<4;i++)quad(inset(.31,.69,.12+i*.13,.14+i*.13),'#2a363c');
  quad(inset(.04,.96,.86,.92),'#eef6e088',null,'#e6efd4');
  if(g==='round'){head(.06,.20,.35,.85);head(.80,.94,.35,.85);}else if(g==='c'){head(.04,.26,.55,.85);head(.74,.96,.55,.85);quad(inset(.30,.70,.66,.80),'#d8a64a');}else{head(.04,.26,.45,.80);head(.74,.96,.45,.80);}
 }
 if(k==='hood'&&n==='top'&&mesh.style&&mesh.style.wing)quad(inset(.25,.75,.30,.36),'#0b141988');
 if(mesh.wheelSpots&&(n==='left'||n==='right')&&['trunk','mid','hood','bed','vanBody'].includes(k)){
  const s=fi[0][1]>0?mesh.hw*1.0:-mesh.hw*1.0,amin=Math.min(...fi.map(p=>p[0])),amax=Math.max(...fi.map(p=>p[0]));
  for(const w of mesh.wheelSpots){if(w.a+w.r<amin||w.a-w.r>amax)continue;const ring=(r,hc=w.r)=>{const pts=[];for(let j=0;j<12;j++){const ang=(j+.5)/12*Math.PI*2;pts.push([w.a+Math.cos(ang)*r,s,Math.max(0,hc+Math.sin(ang)*r)]);}return pts;};
   quad(ring(w.r*1.16,w.r*1.04),'#070d11');quad(ring(w.r),'#151d22','#05090c');quad(ring(w.r*.64),'#7f8c90','#2b353a');quad(ring(w.r*.22),'#2b3439');}
 }
 if(k==='mid'&&(n==='left'||n==='right')){quad(inset(.48,.485,.12,.94),'#0a151b77');quad(inset(.05,.95,.50,.53),'#ffffff14');quad(inset(0,1,0,.14),'#0d151a');const ri=n==='right';quad(inset(ri?.20:.70,ri?.28:.78,.74,.80),'#d9e2e099');quad(inset(ri?.62:.26,ri?.70:.34,.74,.80),'#d9e2e099');}
 if(k==='trunk'&&n==='right')quad(inset(.40,.58,.62,.84),'#0b141988','#ffffff22');
 if(k==='hood'&&(n==='left'||n==='right')&&(style.wing||style.lip))for(let i=0;i<3;i++)quad(inset(.12+i*.07,.16+i*.07,.35,.80),'#0a1216');
 if(k==='frontBumper'&&n==='front')quad(inset(.20,.80,.15,.55),'#0b1216');
 if(k==='lightBar'&&style.police){const on=Math.floor(simTime*8)%2;for(let i=0;i<6;i++){const red=i<3,lit=red?on:!on;quad(inset(.05+i*.155,.15+i*.155,.2,.8),lit?(red?'#ff4a55':'#4a8dff'):(red?'#5a2228':'#22345a'),null,lit?(red?'#ff4a55':'#4a8dff'):null);}}
 else if(k==='lightBar'&&(n==='front'||n==='top'))for(let i=0;i<6;i++)quad(inset(.05+i*.155,.15+i*.155,.25,.75),'#f0f2d8');
 if(k==='mid'&&style.police&&(n==='left'||n==='right')){const c=S([(fi[0][0]+fi[1][0])/2,fi[0][1],(fi[0][2]+fi[3][2])/2]);if(c){ctx.fillStyle='#14202a';ctx.font=`800 ${Math.max(4,edge*9)}px "Barlow Condensed",Arial`;ctx.textAlign='center';ctx.fillText('POLICE',c[0],c[1]+edge*3);ctx.textAlign='left';}}
 if(style.stock){const num=String(style.number);
  if(k==='mid'&&(n==='left'||n==='right')){quad(inset(.20,.80,.25,.95),'#f4f6f2');const c=S([(fi[0][0]+fi[1][0])/2,fi[0][1],(fi[0][2]+fi[3][2])*.5+8]);if(c){ctx.fillStyle='#11161a';ctx.font=`900 italic ${Math.max(5,edge*20)}px "Barlow Condensed",Arial`;ctx.textAlign='center';ctx.fillText(num,c[0],c[1]+edge*7);ctx.textAlign='left';}}
  if(k==='cabin'&&n==='top'){const c=S([(fi[0][0]+fi[2][0])/2,0,fi[0][2]]);if(c){ctx.fillStyle='#f4f6f2';ctx.font=`900 italic ${Math.max(5,edge*18)}px "Barlow Condensed",Arial`;ctx.textAlign='center';ctx.fillText(num,c[0],c[1]+edge*6);ctx.textAlign='left';}}
  if(k==='hood'&&n==='top')quad(inset(.05,.95,.40,.60),'#f4f6f2');
  if(k==='trunk'&&n==='top')quad(inset(.05,.95,.40,.60),'#f4f6f2');
 }
 if(k==='camSign'&&n==='rear'){quad(inset(.02,.98,.08,.92),'#e8c84a','#5a4a12');const c=S([fi[0][0],0,(fi[0][2]+fi[3][2])/2]);if(c){ctx.fillStyle='#2a230c';ctx.font=`800 ${Math.max(4,edge*12)}px "Barlow Condensed",Arial`;ctx.textAlign='center';ctx.fillText('SPEED CAMERA',c[0],c[1]+edge*4);ctx.textAlign='left';}}
 if(k==='camBox'&&n==='rear'){quad(inset(.2,.8,.25,.75),'#0a1115','#5d7a82');if(o.flash>0)quad(inset(.25,.75,.30,.70),'#ffffff',null,'#ffffff');else quad(inset(.40,.60,.80,.92),'#ff4a55');}
 if(k==='finishBar'&&n==='rear'){for(let i=0;i<20;i++)for(let j=0;j<2;j++)if((i+j)%2)quad(inset(i/20,(i+1)/20,j/2,(j+1)/2),'#11181c');const c=S([fi[0][0],0,fi[3][2]+40]);if(c){ctx.fillStyle='#d4fa65';ctx.font=`800 ${Math.max(5,edge*16)}px "Barlow Condensed",Arial`;ctx.textAlign='center';ctx.fillText('FINISH',c[0],c[1]);ctx.textAlign='left';}}
 if(k==='sign'&&(n==='rear'||n==='front')){const sp=S([(v[0][0]+v[4][0])/2,0,h+11]);if(sp){ctx.fillStyle='#2a3a22';ctx.font=`600 ${Math.max(3,edge*7)}px Arial`;ctx.textAlign='center';ctx.fillText('TAXI',sp[0],sp[1]+edge*2.5);ctx.textAlign='left';}}
 // Motorbike details.
 if(k==='tail'&&n==='rear'){lamp(.20,.80,.30,.75);quad(inset(.25,.75,-.6,-.1),'#c8d2b4');}
 if(k==='seat'&&n==='rear'&&style.lights==='scooter')lamp(.25,.75,-1.4,-.6);
 if(k==='scootBody'&&n==='rear'){lamp(.25,.75,.55,.85);quad(inset(.30,.70,.15,.45),'#c8d2b4');}
 if(k==='fender'&&n==='rear'&&style.lights==='cruiser'){lamp(.35,.65,.40,.80);quad(inset(.30,.70,.05,.35),'#c8d2b4');}
 if((k==='nose'||k==='legShield'||k==='headlamp')&&n==='front')head(.20,.80,.25,.60);
 if(k==='nose'&&n==='top')quad(inset(.10,.90,.55,.98),'#16303d','#5d7a8288');
 if(k==='torso'&&(n==='top'||n==='rear'))quad(inset(.42,.58,.05,.95),'#d4fa6544');
 if(k==='helmet'){if(n==='front')quad(inset(.12,.88,.30,.75),'#0c1a22','#5d7a8288');if(n==='rear')quad(inset(.25,.75,.45,.62),'#ffffff22');}
}
// Garage readout: estimated 0-100 time and 100-0 braking distance from the same physics the game uses.
function vehicleEstimates(c=currentCar()){
 const top=Math.round(c.stockTop*speedPct/100),tune=Math.max(1,Math.pow(top/c.stockTop,3));let v=0,t=0;const dt=.005;
 while(v<100/3.6&&t<40){const p=c.power*(c.electric?.95:.89)*tune,drive=Math.min(c.traction,p/(c.mass*Math.max(c.electric?5:12,v))),drag=.5*1.225*c.drag*v*v,roll=c.mass*9.81*.012;v+=(drive-(drag+roll)/c.mass)*dt;t+=dt;}
 const gearsUsed=c.electric?0:c.gears.filter(g=>g<100).length;t+=c.electric?-.2:gearsUsed*.2+.1;
 return {top,accel:t,brake:Math.pow(100/3.6,2)/(2*c.brake)*.98};
}
function vehicleStatsHTML(){
 const e=vehicleEstimates(),all=Object.values(CARS).map(c=>vehicleEstimates(c)),bar=(v,min,max)=>`<i style="--fill:${Math.round(clamp((v-min)/(max-min),0.06,1)*100)}%"></i>`;
 const tops=all.map(a=>a.top),accs=all.map(a=>a.accel),brks=all.map(a=>a.brake);
 return `<span><b>${e.top}</b> KM/H TOP${bar(e.top,Math.min(...tops)*.9,Math.max(...tops))}</span><span><b>${e.accel.toFixed(1)}</b> S 0–100${bar(-e.accel,-Math.max(...accs),-Math.min(...accs)*.9)}</span><span><b>${Math.round(e.brake)}</b> M 100–0${bar(-e.brake,-Math.max(...brks),-Math.min(...brks)*.9)}</span>`;
}
// Hood camera: the road from just above the bonnet (or the tank on a bike).
function drawHoodCam(){
 const c=paints[paint]||paints.silver;
 if(isBike()){
  const g=ctx.createLinearGradient(0,H*.80,0,H);g.addColorStop(0,c[0]);g.addColorStop(1,c[2]);
  ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(W*.36,H);ctx.bezierCurveTo(W*.38,H*.86,W*.44,H*.80,W*.5,H*.80);ctx.bezierCurveTo(W*.56,H*.80,W*.62,H*.86,W*.64,H);ctx.closePath();ctx.fill();
  roundRect(W*.455,H*.835,W*.09,H*.06,4,'#08131a');ctx.fillStyle='#d4fa65';ctx.font=`600 ${Math.max(10,H*.03)}px "Barlow Condensed",Arial`;ctx.textAlign='center';ctx.fillText(Math.round(speed),W*.5,H*.878);ctx.textAlign='left';
  line(W*.30,H*.84,W*.42,H*.86,'#11191e',Math.max(4,H*.012));line(W*.70,H*.84,W*.58,H*.86,'#11191e',Math.max(4,H*.012));return;
 }
 const g=ctx.createLinearGradient(0,H*.84,0,H);g.addColorStop(0,c[0]);g.addColorStop(.35,c[1]);g.addColorStop(1,c[2]);
 ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-10,H);ctx.lineTo(-10,H*.95);ctx.bezierCurveTo(W*.18,H*.88,W*.34,H*.855,W*.5,H*.85);ctx.bezierCurveTo(W*.66,H*.855,W*.82,H*.88,W+10,H*.95);ctx.lineTo(W+10,H);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#ffffff40';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(W*.08,H*.93);ctx.bezierCurveTo(W*.25,H*.875,W*.75,H*.875,W*.92,H*.93);ctx.stroke();
 for(const side of [-1,1]){ctx.strokeStyle='#0000002a';ctx.beginPath();ctx.moveTo(W*(.5+side*.13),H*.86);ctx.lineTo(W*(.5+side*.20),H);ctx.stroke();}
}
// ---------- Game modes: free roam, police chase, race tracks with ghosts ----------
const GAME_MODES={free:'FREE ROAM',police:'POLICE CHASE',track:'RACE TRACK'};
// NASCAR-style ovals: two straights joined by two banked left-hand turns, raced against a pack of stock cars.
const TRACKS={
 short:{name:'Thunder Valley Short Track',straight:150,turn:250,laps:6,field:7},
 mile:{name:'Carolina Motor Speedway',straight:600,turn:600,laps:3,field:9},
 superspeedway:{name:'Sunshine Superspeedway',straight:1150,turn:850,laps:2,field:11}
};
for(const t of Object.values(TRACKS)){t.lap=2*t.straight+2*t.turn;t.km=t.lap*t.laps/1000;}
const CAM_SPACING=300000,CAM_FIRST=150000,POLICE_LIMIT=130,COP_LENGTH=560;
let gameMode='free',selectedTrack='mile',modeResult=null,trackActive=false,racePosition=1,raceLap=1;
let nextCamWorld=CAM_FIRST,camFlash=0,camFlashText='',heat=0,heatCool=0,bustTimer=0,sirenClock=0,copSpawnClock=0;
let countdown=0,trackTime=0,trackFinishWorld=0,trackStartWorld=0,ghost=null,ghostRec=[],ghostRecClock=0,trackDone=false,trackBaseDensity=null;
try{const m=localStorage.getItem('tokyo-slipstream-mode');if(GAME_MODES[m])gameMode=m;const t=localStorage.getItem('tokyo-slipstream-track');if(TRACKS[t])selectedTrack=t;}catch{}
const mph=kmh=>Math.round(kmh*.621371);
function fmtTime(s){if(!isFinite(s))return '--:--.--';const m=Math.floor(s/60),r=s-m*60;return String(m).padStart(2,'0')+':'+r.toFixed(2).padStart(5,'0');}
function ghostKey(){return 'tokyo-slipstream-oval:'+selectedTrack;}
function loadGhost(){try{const g=JSON.parse(localStorage.getItem(ghostKey())||'null');return g&&Array.isArray(g.s)?g:null;}catch{return null;}}
function camBestKey(){return 'tokyo-slipstream-cam:'+model;}
function camBest(){try{return Number(localStorage.getItem(camBestKey())||0);}catch{return 0;}}
function modeHud(){let el=$('modeHud');if(!el){el=document.createElement('div');el.id='modeHud';el.className='mode-hud';shell.appendChild(el);}return el;}
// Called from start(): set up the chosen mode on top of a normal run.
function startModeRun(){
 nextCamWorld=world+CAM_FIRST;camFlash=0;heat=0;heatCool=0;bustTimer=0;copSpawnClock=0;trackDone=false;modeResult=null;ghostRec=[];ghostRecClock=0;countdown=0;trackTime=0;
 traffic=traffic.filter(t=>!t.police);
 if(gameMode==='track'){
  const tr=TRACKS[selectedTrack];exitEvents=[];nextExitWorld=Infinity;trackActive=true;
  if(trackBaseDensity===null)trackBaseDensity=trafficDensity;trafficDensity=0;traffic=[];
  trackStartWorld=world;trackFinishWorld=world+playerFront()+tr.km*1000*UNITS_PER_METRE;ghost=loadGhost();countdown=3.6;speed=0;raceLap=1;racePosition=tr.field+1;
  spawnRacers(tr);playerX=-.25;cameraX=playerX;buildSky();speedwayFrame=NaN;syncRouteUI();
  announce('3','GET READY / '+tr.name.toUpperCase(),1);
 }else if(gameMode==='police'){chaseTime=0;camHeat=0;heat=1;copSpawnClock=0;announce('THEY’RE ON YOU','SURVIVE AS LONG AS YOU CAN / CAMERAS ADD HEAT',3);}
 modeHud().hidden=gameMode==='free';updateModeHud();
}
function clearModeRun(){const was=trackActive;trackActive=false;traffic=traffic.filter(t=>!t.racer);if(was){buildSky();syncRouteUI();}traffic=traffic.filter(t=>!t.police);heat=0;countdown=0;if(trackBaseDensity!==null){trafficDensity=trackBaseDensity;trackBaseDensity=null;}const el=$('modeHud');if(el)el.hidden=true;}
// Runs before physics: holds the car on the grid during the countdown.
function modeUpdateBefore(dt){
 if(gameMode!=='track'||countdown<=0)return false;
 const before=Math.ceil(countdown-.6);countdown-=dt;const after=Math.ceil(countdown-.6);
 if(after!==before){if(after>0){announce(String(after),TRACKS[selectedTrack].name.toUpperCase(),1);tone(520,.18,.06,'square');}else{announce('GO!','',1);tone(1040,.35,.07,'square');}}
 speed=0;steering=0;engineRPM=lerp(engineRPM,throttlePressed()?currentCar().redline*.75:currentCar().idle,Math.min(1,dt*6));
 updateModeHud();updateAudio();updateHud();return true;
}
// Runs after the car has moved: cameras, police heat, lap timing and ghost recording.
function modeUpdateAfter(dt,travel){
 camFlash=Math.max(0,camFlash-dt);
 if(gameMode!=='track'&&world+playerFront()>=nextCamWorld){
  nextCamWorld+=CAM_SPACING;const kmh=Math.round(speed);camFlash=.45;const record=kmh>camBest();
  if(record)try{localStorage.setItem(camBestKey(),String(kmh));}catch{}
  const pts=Math.round(Math.max(0,kmh-120)*12);score+=pts;tone(1800,.08,.05,'square');
  if(gameMode==='police'&&kmh>POLICE_LIMIT){camHeat=Math.min(4,camHeat+1);heat=chaseLevel();announce(`SPEED CAM · ${mph(kmh)} MPH`,`WANTED ${'★'.repeat(heat)} / +${pts.toLocaleString()}`,2.2);}
  else announce(`SPEED CAM · ${mph(kmh)} MPH`,record?`NEW RECORD FOR THIS RIDE / +${pts.toLocaleString()}`:`BEST ${mph(camBest())} MPH / +${pts.toLocaleString()}`,2);
 }
 if(gameMode==='police')updatePolice(dt);
 if(gameMode==='track'&&!trackDone){
  trackTime+=dt;ghostRecClock-=dt;if(ghostRecClock<=0){ghostRecClock=.1;ghostRec.push([+trackTime.toFixed(2),Math.round(world-trackStartWorld),+playerX.toFixed(3)]);}
  const tr=TRACKS[selectedTrack],lapNow=Math.min(tr.laps,Math.floor((world-trackStartWorld)/(tr.lap*UNITS_PER_METRE))+1);
  if(lapNow!==raceLap){raceLap=lapNow;announce(lapNow===tr.laps?'FINAL LAP':'LAP '+lapNow+' / '+tr.laps,'P'+racePosition+' OF '+(tr.field+1),1.8);tone(880,.15,.05,'square');}
  racePosition=1+traffic.filter(t=>t.racer&&t.z+t.length>playerFront()).length;
  if(world+playerFront()>=trackFinishWorld){finishTrack();return true;}
 }
 updateModeHud();return false;
}
// Chase mode: the police are on you from the first second. Every 20 s another cruiser joins, and they all get faster.
let chaseTime=0,camHeat=0;
function chaseLevel(){return Math.min(5,1+Math.floor(chaseTime/30)+camHeat);}
function copTopSpeed(){return Math.min(topSpeed*1.1,topSpeed*(.68+.40*Math.min(1,chaseTime/150))+camHeat*10);}
function updatePolice(dt){
 chaseTime+=dt;const before=heat;heat=chaseLevel();if(heat>before&&chaseTime>1)announce('WANTED '+'★'.repeat(heat),heat>=5?'EVERY UNIT IN THE CITY':'MORE UNITS INCOMING / THEY ARE FASTER NOW',2);
 const cops=traffic.filter(t=>t.police),wanted=Math.min(7,1+Math.floor(chaseTime/20));
 score+=speed*dt*.07*heat*.5+dt*heat*20;
 // Cops left far behind drop out and a fresh unit is radioed in closer.
 traffic=traffic.filter(t=>!t.police||t.z>-9000);
 copSpawnClock-=dt;
 if(cops.length<wanted&&copSpawnClock<=0){copSpawnClock=chaseTime<2?0:3;const lane=lanes[Math.floor(Math.random()*4)],z=chaseTime<2?-3600:-1300-Math.random()*1200;
  traffic.push({z:z-COP_LENGTH,x:lane,targetX:lane,lane:lanes.indexOf(lane),type:'police',police:true,color:'police',length:COP_LENGTH,speed:chaseTime<2?40:Math.max(speed*.97,60),cruiseSpeed:speed,passed:true,signal:false,changeIn:999,braking:false,swerve:Math.random()*Math.PI*2});
  if(chaseTime>2)announce(`UNIT ${cops.length+1} ON YOUR TAIL`,`${Math.round(mph(copTopSpeed()))} MPH CRUISERS`,1.3);}
 // Pulled over: busted if a cop sits on your bumper, or if you stop with one close by.
 let pressers=0,stopped=false;for(const c of cops){const gap=180-(c.z+c.length),side=Math.abs(c.x-playerX);if(gap<180&&gap>-c.length&&side<.32)pressers++;if(speed<25&&Math.abs(c.z-180)<1600)stopped=true;}
 // One cop on your bumper only busts you if you're slow; two boxing you in, or stopping, always does.
 const pressing=stopped||pressers>=2||(pressers===1&&speed<topSpeed*.6);
 bustTimer=pressing&&chaseTime>8?bustTimer+dt:Math.max(0,bustTimer-dt*.6);
 if(bustTimer>1.8){modeResult={title:'BUSTED.',desc:`You lasted ${fmtTime(chaseTime)} with ${cops.length} cruiser${cops.length===1?'':'s'} on you at ${'★'.repeat(heat)}. Keep moving and use the traffic.`};finish(false);return;}
 if(cops.length){sirenClock-=dt;if(sirenClock<=0){sirenClock=.45;tone(Math.floor(simTime*2.2)%2?960:720,.4,.025,'triangle');}}
}
// Cops chase at a speed that rises with heat; fast cars can escape, slow ones get caught.
function updateCop(t,dt,travel){
 const copTop=copTopSpeed(),behind=t.z+t.length<180,ahead=t.z>playerFront()+400;
 const target=behind?Math.min(copTop,speed+45):ahead?Math.max(0,speed-40):Math.min(copTop,speed+8);
 let goal=target;const tail=180-(t.z+t.length);if(tail>-40&&tail<320&&Math.abs(t.x-playerX)<.35)goal=Math.min(goal,speed+(tail-60)*.4);
 t.speed=lerp(t.speed,Math.max(0,goal),Math.min(1,dt*2.2));t.braking=t.speed>goal+5;
 const dz=180-(t.z+t.length);if(dz<5000){const aim=playerX+Math.sin(simTime*1.3+(t.swerve||0))*(dz>600?.18:0),dir=Math.sign(aim-t.x);t.x+=dir*Math.min(Math.abs(aim-t.x),dt*(.45+heat*.06));t.targetX=playerX;}
 t.x=clamp(t.x,-.9,.9);t.nextZ=t.z+t.speed*DRIVING.motionScale*dt-travel;
}
function finishTrack(){
 trackDone=true;const best=ghost?ghost.time:Infinity,improved=trackTime<best;
 if(improved){try{localStorage.setItem(ghostKey(),JSON.stringify({time:+trackTime.toFixed(2),model,paint,s:ghostRec}));}catch{}}
 const delta=trackTime-best;
 const place=racePosition===1?'WINNER':'P'+racePosition;
 modeResult={title:place+' · '+fmtTime(trackTime),desc:(racePosition===1?'Checkered flag! ':'Finished P'+racePosition+' of '+(TRACKS[selectedTrack].field+1)+'. ')+(improved?(isFinite(best)?`New best by ${Math.abs(delta).toFixed(2)} s. Your ghost has been saved. Race it again.`:'First time set. Your ghost will race you next time.'):`${delta.toFixed(2)} s behind your ghost (${fmtTime(best)}). Go again.`)};
 finish(false);
}
function ghostState(){
 if(!ghost||gameMode!=='track')return null;const s=ghost.s;if(!s.length)return null;
 let i=0;while(i<s.length-1&&s[i+1][0]<trackTime)i++;const a=s[i],b=s[Math.min(i+1,s.length-1)],u=b[0]>a[0]?clamp((trackTime-a[0])/(b[0]-a[0]),0,1):0;
 return {d:lerp(a[1],b[1],u),x:lerp(a[2],b[2],u),done:trackTime>s[s.length-1][0]};
}
function updateModeHud(){
 const el=$('modeHud');if(!el||gameMode==='free'||!['playing','paused'].includes(mode)){if(el)el.hidden=true;return;}el.hidden=false;
 if(gameMode==='police'){
  const stars=[1,2,3,4,5].map(n=>`<i class="${n<=heat?'on':''}">★</i>`).join('');
  el.innerHTML=`<span class="mh-label">WANTED</span><span class="mh-stars">${stars}</span><span class="mh-time">${fmtTime(chaseTime)}</span><span class="mh-sub">${traffic.filter(t=>t.police).length} CRUISERS · ${mph(copTopSpeed())} MPH · NEXT UNIT ${Math.ceil(20-chaseTime%20)}s</span>${bustTimer>.2?`<span class="mh-bust" style="--b:${Math.min(1,bustTimer/1.8)*100}%">PULLING YOU OVER</span>`:''}`;
 }else{
  const tr=TRACKS[selectedTrack],g=ghostState();
  let delta='';if(g&&!g.done){const gap=(g.d-(world-trackStartWorld))/UNITS_PER_METRE,secs=gap/Math.max(10,speed/3.6);delta=`<span class="mh-delta ${secs>0?'behind':'ahead'}">${secs>0?'+':'−'}${Math.abs(secs).toFixed(2)}</span>`;}
  el.innerHTML=`<span class="mh-label">${tr.name.toUpperCase()}</span><span class="mh-race"><b>P${racePosition}</b><small>/${tr.field+1}</small><span>LAP <b>${raceLap}</b><small>/${tr.laps}</small></span></span><span class="mh-time">${fmtTime(trackTime)}</span>${delta}<span class="mh-sub">BEST ${ghost?fmtTime(ghost.time):'--:--.--'}</span>`;
 }
}
// ---- Roadside objects for the modes: camera gantries, finish arch, ghost car ----
function gantryMesh(kind){
 return cachedMesh('gantry:'+kind,()=>{const parts=[],add=(s,o)=>parts.push(Object.assign(orientSolid(s),o)),post=kind==='finish'?'#d9dfd6':'#4b5c62';
  for(const side of [-1,1])add(block({a0:0,a1:30,w0:.03,b0:0,t0:560}),{layer:1,color:post,kind:'post',offset:side*1.27});
  add(block({a0:0,a1:30,w0:1.32,b0:520,t0:575}),{layer:2,color:post,kind:kind==='finish'?'finishBar':'bar'});
  if(kind==='cam'){for(const s of [-.75,-.25,.25,.75])add(block({a0:-30,a1:0,w0:.035,b0:470,t0:520}),{layer:3,color:'#141c21',kind:'camBox',offset:s});add(block({a0:-2,a1:0,w0:.30,b0:530,t0:570}),{layer:3,color:'#e8c84a',kind:'camSign'});}
  for(const p of parts)if(p.offset)for(const v of p.v)v[1]+=p.offset;
  return {parts,L:30,h:575,hw:1.32};});
}
function ghostMesh(id){
 const car=CARS[id]||CARS.porsche,col=['#9fd8ff','#5aa6d6','#2c5d7d'];
 return cachedMesh('ghost:'+id,()=>car.bike?bikeMesh(id,col):carMesh({L:car.length,hw:car.width*.5,color:col[0],...(PLAYER_SHAPES[id]||{h:140,clear:16,wheelR:30,belt:70,deck:68,nose:50,cab:[.28,.70],roof:[.40,.58],cabW:.84,roofW:.60,lip:8,lights:'bar'})}));
}
function pushModeObjects(objects,near){
 if(mode==='lobby')return;
 if(gameMode!=='track'){const z=nextCamWorld-world;if(z>near&&z<RENDER_FAR)objects.push({z,draw:()=>drawMeshVehicle(gantryMesh('cam'),{z,x:0,noShadow:true,flash:camFlash})});}
 if(gameMode==='track'&&trackActive){const lapU=TRACKS[selectedTrack].lap*UNITS_PER_METRE,lineBase=trackStartWorld+playerFront();for(let k=0;k<=TRACKS[selectedTrack].laps;k++){const z=lineBase+k*lapU-world;if(z>near&&z<RENDER_FAR)objects.push({z,draw:()=>drawMeshVehicle(gantryMesh('finish'),{z,x:0,noShadow:true})});}
  const g=ghostState();if(g&&!g.done&&ghost.model&&trackActive){const z=g.d-(world-trackStartWorld)+180;if(z>(activeView()==='cockpit'?cockpitMetrics().eyeZ+60:-600)&&z<RENDER_FAR&&activeView()!=='bird')objects.push({z,draw:()=>{ctx.save();ctx.globalAlpha=.42;drawMeshVehicle(ghostMesh(ghost.model),{z,x:g.x,noShadow:true,scale:CARS[ghost.model]?.bike?1.3:1});ctx.restore();}});}}
}
function drawModeOverlay(){
 if(camFlash>0){ctx.fillStyle=`rgba(255,255,255,${camFlash*.9})`;ctx.fillRect(0,0,W,H);}
 if(gameMode==='police'&&traffic.some(t=>t.police&&Math.abs(t.z-180)<5000)){const on=Math.floor(simTime*6)%2,g=ctx.createLinearGradient(0,0,W,0);g.addColorStop(0,on?'rgba(255,60,70,.16)':'rgba(0,0,0,0)');g.addColorStop(.5,'rgba(0,0,0,0)');g.addColorStop(1,on?'rgba(0,0,0,0)':'rgba(60,120,255,.16)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);}
}
// ---------- NASCAR-style oval: geometry, banking, grandstands and the stock-car field ----------
let speedwayFrame=NaN,speedwayTable=null;
const SPEEDWAY_STEP=400,SPEEDWAY_BACK=-6000;
function onSpeedway(){return trackActive&&gameMode==='track'&&mode!=='lobby';}
// Heading (radians, left-positive) at track distance s in metres; turns ease in and out like real spiral entries.
function speedwayHeading(sUnits){
 const tr=TRACKS[selectedTrack],s=sUnits/UNITS_PER_METRE,L=tr.lap,lap=Math.floor(s/L),u=s-lap*L,S=tr.straight,T=tr.turn,ease=p=>p*p*(3-2*p);
 let k=2*lap,p=0;
 if(u<S/2){}else if(u<S/2+T){p=ease((u-S/2)/T);}else if(u<S/2+T+S){k+=1;}else if(u<S/2+2*T+S){k+=1;p=ease((u-(S/2+T+S))/T);}else k+=2;
 return Math.PI*(k+p);
}
function speedwayCurvature(sUnits){const d=200;return (speedwayHeading(sUnits+d)-speedwayHeading(sUnits-d))/(2*d);}
// Lateral offset of the road ahead relative to the player's own heading, cached once per frame.
function speedwayCurve(z){
 if(world!==speedwayFrame||!speedwayTable){
  speedwayFrame=world;const base=world+playerFront()-trackStartWorld,h0=speedwayHeading(base),n=Math.ceil((RENDER_FAR+2000-SPEEDWAY_BACK)/SPEEDWAY_STEP),tab=new Float32Array(n+1);
  const i0=Math.round((playerFront()-SPEEDWAY_BACK)/SPEEDWAY_STEP);
  for(let i=i0+1;i<=n;i++){const zz=SPEEDWAY_BACK+(i-.5)*SPEEDWAY_STEP,dh=clamp(speedwayHeading(world+zz-trackStartWorld)-h0,-1.15,1.15);tab[i]=tab[i-1]-Math.sin(dh)*SPEEDWAY_STEP;}
  for(let i=i0-1;i>=0;i--){const zz=SPEEDWAY_BACK+(i+.5)*SPEEDWAY_STEP,dh=clamp(speedwayHeading(world+zz-trackStartWorld)-h0,-1.15,1.15);tab[i]=tab[i+1]+Math.sin(dh)*SPEEDWAY_STEP;}
  const off=tab[i0];for(let i=0;i<=n;i++)tab[i]-=off;speedwayTable=tab;
 }
 const f=(z-SPEEDWAY_BACK)/SPEEDWAY_STEP,i=clamp(Math.floor(f),0,speedwayTable.length-2),u=clamp(f-i,0,1);
 return lerp(speedwayTable[i],speedwayTable[i+1],u)/VEHICLE.roadHalf;
}
function speedwayBank(){const c=speedwayCurvature(world+playerFront()-trackStartWorld),tr=TRACKS[selectedTrack];return clamp(c*tr.turn*UNITS_PER_METRE/Math.PI*.10,0,.12);}
// Grandstands, catch fence, SAFER wall, apron and infield, drawn far-to-near in chunks so they layer correctly.
function drawSpeedwayScenery(){
 const near=roadNear(),far=RENDER_FAR,chunks=8,day=atmosphere().day;
 const crowd=day?['#8a6a5a','#5d6f86','#9a8b5e','#6f5872','#7e8f7a']:['#43344a','#2e3d55','#4d4434','#3c2e44','#34463e'];
 for(let c=chunks-1;c>=0;c--){
  const z0=near+(far-near)*c/chunks,z1=near+(far-near)*(c+1)/chunks;
  groundRibbon(z0,z1,-9,0,-1.42,0,day?'#3f6a45':'#17301f');
  groundRibbon(z0,z1,-1.42,0,-1.04,0,day?'#6b7377':'#2c3539');
  groundRibbon(z0,z1,-1.04,0,-1.0,0,day?'#d8d0a8':'#a59e78');
  groundRibbon(z0,z1,-1.70,0,-1.70,52,day?'#c9cec8':'#7d8580');
  groundRibbon(z0,z1,3.9,1180,9,1180,day?'#27313a':'#0a1218');
  groundRibbon(z0,z1,1.55,110,3.9,1000,crowd[0]);
  for(let r=0;r<10;r++){const f0=r/10,f1=f0+.045,l0=lerp(1.55,3.9,f0),l1=lerp(1.55,3.9,f1),h0=lerp(110,1000,f0),h1=lerp(110,1000,f1);groundRibbon(z0,z1,l0,h0,l1,h1,crowd[(r%4)+1]);}
  groundRibbon(z0,z1,3.9,1000,3.6,1180,day?'#5b6770':'#1b252c');
  groundRibbon(z0,z1,1.14,72,1.14,430,'rgba(170,186,190,.13)');
  groundRibbon(z0,z1,1.14,424,1.14,432,day?'#9aa7aa':'#55636a');
  groundRibbon(z0,z1,1.10,0,1.10,72,day?'#e4e7e1':'#a9b0ac');
  groundRibbon(z0,z1,1.10,30,1.10,44,'#2f5fa8');
 }
 // Light towers along the outside of the track.
 const spacing=9000;for(let d=Math.ceil((world+near)/spacing)*spacing;d<world+far;d+=spacing){const z=d-world;const a=roadPoint(z,4.2,0),b=roadPoint(z,4.2,1700);line(a[0],a[1],b[0],b[1],'#3b4850',Math.max(1,(b[1]>a[1]?1:Math.abs(a[1]-b[1]))/90));const s=Math.abs(a[1]-b[1])/1700;ctx.shadowColor='#fff6d8';ctx.shadowBlur=18;roundRect(b[0]-60*s,b[1]-30*s,120*s,34*s,2,'#fff4cf');ctx.shadowBlur=0;}
}
function buildSpeedwaySky(c){
 const day=atmosphere().day,g=c.createLinearGradient(0,0,0,H*.7);g.addColorStop(0,day?'#3d86b8':'#05101c');g.addColorStop(.6,day?'#9cc7d6':'#16263a');g.addColorStop(1,day?'#d9d3b2':'#3c4152');c.fillStyle=g;c.fillRect(0,0,W,H);
 if(!day){const r=rng(77);for(let i=0;i<80;i++){c.fillStyle=`rgba(220,230,240,${r()*.4})`;c.fillRect(r()*W,r()*H*.3,1,1);}
  const glow=c.createRadialGradient(W*.5,H*.32,10,W*.5,H*.32,W*.6);glow.addColorStop(0,'rgba(255,236,190,.28)');glow.addColorStop(1,'rgba(255,236,190,0)');c.fillStyle=glow;c.fillRect(0,0,W,H);}
 const r=rng(5);for(let i=0;i<14;i++){const x=r()*W,w=40+r()*120,h=H*(.03+r()*.05);c.fillStyle=day?'#6f8a8e':'#18242c';c.fillRect(x,H*.30-h,w,h+2);}
}
const RACER_COLORS=['#e8443a','#2f6fe0','#f3c21b','#18a25a','#f07a1a','#8b3fd6','#e9eef0','#14181c','#2bb7c9','#d43a8a','#9bc53d'];
function spawnRacers(tr){
 traffic=traffic.filter(t=>!t.racer);const top=topSpeed,r=rng(tr.lap*7+tr.laps),acc=100/Math.max(1.5,vehicleEstimates().accel);
 for(let i=0;i<tr.field;i++){
  const row=Math.floor(i/2)+1,lane=i%2?2:1,z=420+row*1150+(i%2?300:0);
  const skill=.84+r()*.14,target=Math.max(60,top*skill);
  traffic.push({z,x:lanes[lane],targetX:lanes[lane],lane,type:'stock',racer:true,paint:RACER_COLORS[i%RACER_COLORS.length],number:[3,24,48,9,11,88,20,5,17,99,42][i],color:'white',length:560,speed:0,cruiseSpeed:target,passed:true,signal:false,changeIn:2+r()*4,braking:false,accel:acc*(.9+r()*.25),prevSpeed:0});
 }
}
// ---------- Soundtrack: a synthesized high-tempo techno loop that intensifies with speed ----------
const MUSIC_BPM=148;
let musicOn=true,musicGain=null,musicDelay=null,musicNoise=null,musicNext=0,musicStep=0,musicBar=0;
try{musicOn=localStorage.getItem('tokyo-slipstream-music')!=='off';}catch{}
function musicInit(){
 if(musicGain||!audio||!masterGain)return;
 musicGain=audio.createGain();musicGain.gain.value=0;musicGain.connect(masterGain);
 musicDelay=audio.createDelay(1);musicDelay.delayTime.value=60/MUSIC_BPM*.75;const fb=audio.createGain();fb.gain.value=.38;const wet=audio.createGain();wet.gain.value=.35;
 musicDelay.connect(fb);fb.connect(musicDelay);musicDelay.connect(wet);wet.connect(musicGain);
 const len=audio.sampleRate;musicNoise=audio.createBuffer(1,len,audio.sampleRate);const d=musicNoise.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
 musicNext=audio.currentTime+.1;musicStep=0;musicBar=0;
}
function mEnv(g,t,peak,decay){g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+.003);g.gain.exponentialRampToValueAtTime(0.0001,t+decay);}
function mKick(t){const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.setValueAtTime(160,t);o.frequency.exponentialRampToValueAtTime(42,t+.11);mEnv(g,t,.95,.32);o.connect(g);g.connect(musicGain);o.start(t);o.stop(t+.35);}
function mNoise(t,type,freq,peak,decay,q=1){const s=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();s.buffer=musicNoise;f.type=type;f.frequency.value=freq;f.Q.value=q;mEnv(g,t,peak,decay);s.connect(f);f.connect(g);g.connect(musicGain);s.start(t,Math.random()*.5);s.stop(t+decay+.02);}
function mBass(t,freq,cut,accent){const o=audio.createOscillator(),f=audio.createBiquadFilter(),g=audio.createGain();o.type='sawtooth';o.frequency.value=freq;f.type='lowpass';f.Q.value=9;f.frequency.setValueAtTime(cut*(accent?2.4:1.4),t);f.frequency.exponentialRampToValueAtTime(Math.max(80,cut*.45),t+.14);mEnv(g,t,accent?.30:.22,.16);o.connect(f);f.connect(g);g.connect(musicGain);o.start(t);o.stop(t+.2);}
function mLead(t,freq,level){const o=audio.createOscillator(),f=audio.createBiquadFilter(),g=audio.createGain();o.type='square';o.frequency.value=freq;f.type='lowpass';f.frequency.value=2600;mEnv(g,t,level,.11);o.connect(f);f.connect(g);g.connect(musicGain);g.connect(musicDelay);o.start(t);o.stop(t+.14);}
const MUSIC_ROOTS=[55,55,43.65,49],MUSIC_CHORDS=[[440,523.25,659.25,880],[440,523.25,659.25,880],[349.23,440,523.25,698.46],[392,493.88,587.33,783.99]];
const MUSIC_BASS=[0,0,12,0,0,7,0,12,0,0,12,0,0,10,0,12];
function updateMusic(){
 if(!audio||!masterGain)return;musicInit();if(!musicGain)return;
 const playing=mode==='playing'||mode==='paused',level=!musicOn||!volumeOn?0:mode==='playing'?.42:mode==='lobby'?.26:mode==='paused'?.14:0;
 musicGain.gain.setTargetAtTime(level,audio.currentTime,.25);
 if(level<=0){musicNext=Math.max(musicNext,audio.currentTime+.05);return;}
 const sixteenth=60/MUSIC_BPM/4,intensity=clamp((mode==='playing'?speed:60)/260,0,1)+(heat>0||onSpeedway()?.25:0);
 if(musicNext<audio.currentTime-.2)musicNext=audio.currentTime+.05;
 while(musicNext<audio.currentTime+.12){
  const t=musicNext,s=musicStep%16,chord=musicBar%4,breakdown=musicBar%16>=14;
  if(s%4===0&&!breakdown)mKick(t);
  if(s%4===2)mNoise(t,'highpass',7500,.16,.14);
  if(s%2===1||breakdown)mNoise(t,'highpass',9500,.05,.035);
  if((s===4||s===12)&&musicBar%8>=1)mNoise(t,'bandpass',1600,.28,.13,1.4);
  if(s%4!==0&&!breakdown)mBass(t,MUSIC_ROOTS[chord]*Math.pow(2,MUSIC_BASS[s]/12),260+intensity*900,s%4===2);
  if(intensity>.45&&musicBar%8>=2){const notes=MUSIC_CHORDS[chord],n=notes[[0,1,2,3,2,1,3,2][s%8]]*(s>=8&&musicBar%2?2:1);mLead(t,n,.035+.04*Math.min(1,intensity));}
  if(s===15&&musicBar%4===3)mNoise(t,'bandpass',3000,.2,.25,.7);
  musicNext+=sixteenth;musicStep++;if(musicStep%16===0)musicBar++;
 }
}
function toggleMusic(){musicOn=!musicOn;try{localStorage.setItem('tokyo-slipstream-music',musicOn?'on':'off');}catch{}const b=$('musicBtn');if(b){b.classList.toggle('muted',!musicOn);b.setAttribute('aria-pressed',String(musicOn));b.title=musicOn?'Music on (N)':'Music off (N)';}if(musicOn&&!volumeOn)toggleSound();announce(musicOn?'MUSIC ON':'MUSIC OFF',musicOn?'148 BPM / PRESS N TO TOGGLE':'',1.2);}
function mirrorCamera(side){const sign=side==='left'?-1:side==='right'?1:0;return {side,eyeX:playerX+sign*VEHICLE.playerWidth*.55,eyeZ:VEHICLE.playerRear+VEHICLE.playerLength*.65,height:112,yaw:sign*.34,focal:.72,horizon:.22};}
function mirrorProjection(side,xNorm,z,height=0){
 const c=mirrorCamera(side),d=c.eyeZ-z,rx=(xNorm-c.eyeX+curve(z)-curve(c.eyeZ))*VEHICLE.roadHalf,cs=Math.cos(c.yaw),sn=Math.sin(c.yaw),depth=d*cs+rx*sn,lateral=rx*cs-d*sn;
 return {x:.5+lateral/Math.max(70,depth)*c.focal,y:c.horizon+(c.height-height)/Math.max(70,depth)*c.focal,depth,scale:c.focal/Math.max(70,depth)};
}
function mirrorVehicles(side){
 const c=mirrorCamera(side);return traffic.filter(t=>{if(t.z>c.eyeZ-80||t.z+(t.length||440)<c.eyeZ-6000)return false;const z=Math.min(t.z+(t.length||440),c.eyeZ-100),p=mirrorProjection(side,t.x,z),hw=VEHICLE.trafficWidth*VEHICLE.roadHalf*p.scale*.5;return p.depth>40&&p.x+hw>0&&p.x-hw<1;});
}
function frontCar(t,x,y,w){
 ctx.save();ctx.translate(x,y);ctx.scale(w/100,w/100);
 const color=t.color==='red'?'#97525a':t.color==='dark'?'#4f6e7a':t.color==='taxi'?'#a79e65':'#b9cbc4';
 const tall=t.type==='truck'||t.type==='van';roundRect(-46,tall?-83:-49,92,tall?85:51,8,color);
 poly([[-31,tall?-76:-44],[31,tall?-76:-44],[40,-23],[-40,-23]],'#152e3a');
 roundRect(-44,-17,19,5,2,'#e5f5d9');roundRect(25,-17,19,5,2,'#e5f5d9');line(-23,-14,23,-14,'#20363b',3);roundRect(-13,-8,26,7,1,'#c8d0b4');ctx.restore();
}
function drawMirror(side,x,y,w,h){
 const cars=mirrorVehicles(side),blind=side!=='rear'&&traffic.some(t=>(side==='left'?t.x<playerX-.12:t.x>playerX+.12)&&Math.abs(t.x-playerX)<.85&&t.z<playerFront()+100&&t.z+(t.length||440)>180-220);
 // Exterior mirrors have painted housings; all glass uses its own rear-facing camera.
 roundRect(x-6,y-5,w+12,h+11,side==='rear'?7:14,side==='rear'?'#071117':paints[paint][1]);roundRect(x-3,y-3,w+6,h+6,7,'#071117');ctx.save();ctx.beginPath();ctx.roundRect(x,y,w,h,5);ctx.clip();
 const g=ctx.createLinearGradient(0,y,0,y+h);g.addColorStop(0,'#284552');g.addColorStop(.36,'#344b51');g.addColorStop(1,'#1b2e36');ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
 const center=x+w*.5,c=mirrorCamera(side),point=(xn,z,hh=0)=>{const p=mirrorProjection(side,xn,z,hh);return [x+p.x*w,y+h*c.horizon+(p.y-c.horizon)*w];};
 const ribbon=(z1,z2,l1,l2,color)=>{const a=[],b=[],n=Math.ceil((z2-z1)/120);for(let i=0;i<=n;i++){const z=lerp(z1,z2,i/n);a.push(point(l1,z));b.push(point(l2,z));}poly([...a,...b.reverse()],color);};
 ribbon(c.eyeZ-6000,c.eyeZ-90,-1.35,1.35,'#183039');ribbon(c.eyeZ-6000,c.eyeZ-90,-1.05,1.05,'#2e3e44');
 ribbon(c.eyeZ-6000,c.eyeZ-90,-1.13,-1.08,'#849b8b');ribbon(c.eyeZ-6000,c.eyeZ-90,1.08,1.13,'#849b8b');
 for(const [a,b] of roadDashes(world+c.eyeZ-6000,5910))for(const lane of [-.5,0,.5])ribbon(c.eyeZ-6000+a,c.eyeZ-6000+b,lane-.008,lane+.008,'#bbc8b08a');
 // Barriers and lights occupy their actual side of the road, including the shoulder.
 for(let d=160;d<6000;d+=420){const z=c.eyeZ-d;for(const edge of [-1.16,1.16]){const a=point(edge,z),b=point(edge,z,65);line(a[0],a[1],b[0],b[1],'#90aaa177',1);}}
 cars.sort((a,b)=>a.z-b.z).forEach(t=>{const z=Math.min(t.z+(t.length||440),c.eyeZ-100),p=mirrorProjection(side,t.x,z),px=x+p.x*w,py=y+h*c.horizon+(p.y-c.horizon)*w,cw=VEHICLE.trafficWidth*VEHICLE.roadHalf*p.scale*w;frontCar(t,px,py,cw);});
 // The edge of our own 911 gives the side mirrors a fixed spatial reference.
 if(side!=='rear'&&!isBike()){const bx=side==='left'?x+w*.86:x;poly([[bx,y+h*.55],[bx+w*.14,y+h*.45],[bx+w*.19,y+h],[bx-w*.05,y+h]],paints[paint][2]);}
 ctx.fillStyle='#d0e5cf9a';ctx.font=`${Math.max(5,Math.min(7,w*.035))}px Arial`;ctx.textAlign='center';ctx.fillText(side==='rear'?'REAR VIEW':side==='left'?'L':'R',center,y+h-5);ctx.textAlign='left';ctx.restore();
 ctx.strokeStyle=blind?'#f5c577':'#78918488';ctx.lineWidth=blind?2:1;ctx.beginPath();ctx.roundRect(x-1,y-1,w+2,h+2,6);ctx.stroke();
 if(blind){ctx.fillStyle='#f4c06a';ctx.beginPath();ctx.arc(side==='left'?x+9:x+w-9,y+10,3,0,Math.PI*2);ctx.fill();}
}
function cockpitLayout(){
 const mobile=W<700,driver=driveSide==='left'?.39:.61;
 return {mobile,wheelX:W*driver,wheelY:H*.79,wheelR:Math.min(H*.27,W*.23),clusterX:W*driver,clusterY:H*.52,gaugeR:Math.min(H*.073,W*.045),consoleX:W*(driveSide==='left'?.74:.26),mirrorY:H*.36,mirrorW:W*.158,mirrorH:H*.17,pillarFoot:.265};
}
function gauge(x,y,r,value,max,label,unit,major=0){
 ctx.save();ctx.translate(x,y);ctx.shadowColor='#000';ctx.shadowBlur=8;ctx.fillStyle='#061016';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#506167';ctx.lineWidth=1.5;ctx.stroke();ctx.strokeStyle='#a6b2a5';ctx.lineWidth=1;
 for(let i=0;i<=20;i++){const a=Math.PI*.76+i/20*Math.PI*1.48,outer=r*.87,inner=r*(i%5===0?.68:.78);line(Math.cos(a)*inner,Math.sin(a)*inner,Math.cos(a)*outer,Math.sin(a)*outer,i>17?'#ba6359':'#a3b3ad',i%5===0?1.2:.6);}
 const a=Math.PI*.76+clamp(value/max,0,1)*Math.PI*1.48;line(-Math.cos(a)*r*.12,-Math.sin(a)*r*.12,Math.cos(a)*r*.68,Math.sin(a)*r*.68,'#ee765b',1.6);
 ctx.fillStyle='#bdcfc4';ctx.textAlign='center';ctx.font=`${Math.max(5,r*.17)}px Arial`;ctx.fillText(label,0,-r*.31);
 if(major){ctx.fillStyle='#e4e8d8';ctx.font=`600 ${r*.50}px "Barlow Condensed",Arial`;ctx.fillText(Math.round(value),0,r*.30);ctx.font=`${Math.max(5,r*.15)}px Arial`;ctx.fillStyle='#8da798';ctx.fillText(unit,0,r*.53);}else{ctx.font=`${Math.max(5,r*.22)}px Arial`;ctx.fillText(unit,0,r*.35);}
 ctx.textAlign='left';ctx.restore();
}
function drawCockpit(){
 if(isBike()){drawBikeCockpit();return;}if(isRoadster()){drawTeslaCockpit();return;}if(model==='revuelto'){drawRevueltoCockpit();return;}if(['mustang','corvette','amg'].includes(model)){drawReferenceCockpit();return;}
 const c=cockpitLayout(),body=paints[paint],cx=c.clusterX,cy=c.clusterY,gr=c.gaugeR;
 // Windshield, A-pillars, and door tops form one cabin, based on the reference.
 poly([[0,0],[W,0],[W*.95,H*.035],[W*.08,H*.035]],'#101820');
 poly([[W*.018,0],[W*.085,0],[W*.28,H*.55],[W*.215,H*.59]],'#1d2b32');
 poly([[W*.96,0],[W*.915,0],[W*.79,H*.54],[W*.85,H*.58]],'#1b2a31');
 line(W*.083,H*.025,W*.276,H*.543,'#69747a',2);line(W*.917,H*.025,W*.793,H*.532,'#65757c',2);
 poly([[0,H*.56],[W*.21,H*.50],[W*.285,H*.56],[W*.16,H*.88],[0,H*.96]],'#0a151d');
 poly([[W,H*.56],[W*.85,H*.50],[W*.79,H*.56],[W*.88,H*.90],[W,H]],'#0a151d');
 // The slim painted bonnet is beyond the windshield, separate from the dashboard.
 poly([[W*.28,H*.505],[W*.40,H*.48],[W*.69,H*.48],[W*.79,H*.52]],body[2]);line(W*.40,H*.484,W*.68,H*.484,body[0]+'88',1);
 const dash=ctx.createLinearGradient(0,H*.49,0,H);dash.addColorStop(0,'#40505b');dash.addColorStop(.08,'#1d303d');dash.addColorStop(.36,'#111f2b');dash.addColorStop(1,'#060f17');
 ctx.fillStyle=dash;ctx.beginPath();ctx.moveTo(0,H*.61);ctx.bezierCurveTo(W*.20,H*.51,W*.34,H*.50,W*.50,H*.52);ctx.bezierCurveTo(W*.70,H*.49,W*.87,H*.52,W,H*.60);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#7d8d9266';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(0,H*.62);ctx.bezierCurveTo(W*.22,H*.52,W*.76,H*.52,W,H*.61);ctx.stroke();
 // A raised, sculpted binnacle embeds all five gauges in the actual dashboard.
 const hood=ctx.createLinearGradient(0,cy-gr*1.7,0,cy+gr*1.4);hood.addColorStop(0,'#53616a');hood.addColorStop(.16,'#283b48');hood.addColorStop(.32,'#08131b');hood.addColorStop(1,'#0c1d28');
 ctx.fillStyle=hood;ctx.beginPath();ctx.moveTo(cx-gr*4.8,cy+gr*1.3);ctx.bezierCurveTo(cx-gr*4.6,cy-gr*1.25,cx-gr*2.6,cy-gr*1.65,cx,cy-gr*1.67);ctx.bezierCurveTo(cx+gr*2.6,cy-gr*1.65,cx+gr*4.6,cy-gr*1.25,cx+gr*4.8,cy+gr*1.3);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#71808799';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(cx-gr*4.8,cy+gr*1.25);ctx.bezierCurveTo(cx-gr*4.4,cy-gr*2.45,cx+gr*4.4,cy-gr*2.45,cx+gr*4.8,cy+gr*1.25);ctx.stroke();
 const rev=engineRPM/1000;
 for(const side of [-1,1])for(const n of [1,2])gauge(cx+side*gr*n*1.64,cy+gr*.13*(n-1),gr*(n===1?.83:.70),side<0?(n===1?90:70):(n===1?boost:75),100,side<0?(n===1?'OIL':'TEMP'):(n===1?'BOOST':'FUEL'),side<0?'°C':'',0);
 gauge(cx,cy,gr,rev,currentCar().redline/1000,'RPM','×1000');roundRect(cx-gr*.63,cy+gr*.10,gr*1.26,gr*.49,2,'#14232d');ctx.textAlign='center';ctx.fillStyle='#f0f4e8';ctx.font=`600 ${Math.max(11,gr*.50)}px "Barlow Condensed",Arial`;ctx.fillText(Math.round(speed),cx,cy+gr*.51);ctx.fillStyle='#9cb4ad';ctx.font=`${Math.max(5,gr*.17)}px Arial`;ctx.fillText('KM/H',cx,cy+gr*.78);ctx.textAlign='left';
 // Passenger screen, silver trim, physical vents and a sloped center console.
 const sw=Math.min(W*.23,255),sx=c.consoleX-sw*.5,sy=H*.59,sh=H*.185;
 roundRect(sx-7,sy-7,sw+14,sh+14,5,'#020a10');roundRect(sx,sy,sw,sh,3,'#16303b');
 ctx.fillStyle='#91b3b0';ctx.font=`${Math.max(6,H*.015)}px Arial`;ctx.fillText('DRIVE  /  NIGHT RUN',sx+sw*.07,sy+sh*.19);ctx.fillStyle='#dcf0c1';ctx.font=`600 ${Math.max(10,H*.026)}px Arial`;ctx.fillText('↑ YOKOHAMA',sx+sw*.07,sy+sh*.45);ctx.fillStyle='#9fb5b2';ctx.font=`${Math.max(6,H*.015)}px Arial`;ctx.fillText('WANGAN EXPRESSWAY',sx+sw*.07,sy+sh*.65);ctx.fillText('GEAR '+$('gear').textContent+'    BOOST '+Math.round(boost)+'%',sx+sw*.07,sy+sh*.86);
 const centerX=driveSide==='left'?W*.63:W*.37;poly([[centerX-W*.075,H*.80],[centerX+W*.075,H*.80],[centerX+W*.12,H],[centerX-W*.07,H]],'#0a1722');line(centerX-W*.074,H*.80,centerX-W*.07,H,'#74898a88',2);line(centerX+W*.075,H*.80,centerX+W*.12,H,'#74898a88',2);
 for(let j=0;j<3;j++)for(let i=0;i<4;i++)roundRect(centerX-W*.045+i*W*.029,H*(.83+j*.037),W*.018,H*.015,2,j===0&&i===0?'#b96c5877':'#2f4650');roundRect(centerX-W*.012,H*.91,W*.027,H*.06,4,'#55656a');roundRect(centerX-W*.008,H*.915,W*.020,H*.035,4,'#c1c8c3');
 for(const vx of [W*.09,W*.91]){roundRect(vx-W*.040,H*.625,W*.080,H*.055,3,'#020a11');for(let i=1;i<6;i++)line(vx-W*.035,H*(.627+i*.008),vx+W*.035,H*(.627+i*.008),'#66797c',1);}
 line(W*.05,H*.79,W*.95,H*.79,'#b1c2bd44',2);line(W*.05,H*.80,W*.95,H*.80,'#060e15',3);
 // Larger leather wheel is in front of the gauge housing, not a separate floating dial.
 const r=c.wheelR;ctx.save();ctx.translate(c.wheelX,c.wheelY);ctx.rotate(steering*.55);ctx.strokeStyle='#02070b';ctx.lineWidth=r*.22;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#627575';ctx.lineWidth=r*.025;ctx.beginPath();ctx.arc(0,0,r-r*.09,Math.PI*.98,Math.PI*2.02);ctx.stroke();
 for(let i=0;i<24;i++){const a=Math.PI+i/23*Math.PI;line(Math.cos(a)*r*.91,Math.sin(a)*r*.91,Math.cos(a)*r*.96,Math.sin(a)*r*.96,'#a0a89b66',.8);}
 for(const a of [Math.PI*.08,Math.PI*.92,Math.PI*.5]){line(Math.cos(a)*r*.22,Math.sin(a)*r*.22,Math.cos(a)*r*.91,Math.sin(a)*r*.91,'#50646b',r*.15);line(Math.cos(a)*r*.28,Math.sin(a)*r*.28,Math.cos(a)*r*.84,Math.sin(a)*r*.84,'#10232f',r*.10);}
 ctx.fillStyle='#182935';ctx.beginPath();ctx.ellipse(0,0,r*.37,r*.32,0,0,Math.PI*2);ctx.fill();line(-r*.10,r*.09,r*.10,r*.09,'#536770',r*.012);ctx.restore();
 // Exterior housings sit beyond the side glass; the rear-view mirror hangs above the dash.
 line(W*.22,H*.56,W*.14,H*.50,'#1c2c35',6);line(W*.82,H*.55,W*.87,H*.50,'#1c2c35',6);
 drawMirror('left',W*.008,c.mirrorY,c.mirrorW,c.mirrorH);drawMirror('right',W*.834,c.mirrorY,c.mirrorW,c.mirrorH);
 const rearX=W*(driveSide==='left'?.55:.25);line(rearX+W*.10,0,rearX+W*.10,H*.025,'#0b151d',5);drawMirror('rear',rearX,H*.018,W*.20,H*.13);
}
function topCar(t,x,y,w,isPlayer=false){
 if(isPlayer&&['roadster','ninja','corvette','amg','revuelto'].includes(model)){drawFleetTop(x,y,w);return;}
 const color=isPlayer?paints[paint]:t.color==='silver'||t.color==='blue'?paints[t.color]:t.color==='red'?paints.red:t.color==='dark'?['#638495','#3e6070','#223c49']:['#bdc9bd','#829b92','#445f60'];
 const length=(isPlayer?VEHICLE.playerLength:t.length||544)*birdMetrics().scale;ctx.save();ctx.translate(x,y);ctx.rotate(isPlayer?steering*.07:0);ctx.fillStyle='#0006';ctx.fillRect(-w*.58,-length*.43,w*1.16,length*.95);
 roundRect(-w*.54,-length*.32,w*.13,length*.26,2,'#061219');roundRect(w*.41,-length*.32,w*.13,length*.26,2,'#061219');roundRect(-w*.54,length*.14,w*.13,length*.25,2,'#061219');roundRect(w*.41,length*.14,w*.13,length*.25,2,'#061219');
 const g=ctx.createLinearGradient(-w*.5,0,w*.5,0);g.addColorStop(0,color[2]);g.addColorStop(.2,color[0]);g.addColorStop(.8,color[1]);g.addColorStop(1,color[2]);roundRect(-w*.48,-length*.5,w*.96,length,w*.18,g);
 if(t.type==='truck'){roundRect(-w*.44,-length*.17,w*.88,length*.63,2,'#9cafaa');for(let k=0;k<6;k++)line(-w*.40,length*(-.1+k*.095),w*.40,length*(-.1+k*.095),'#5e77736b',1);roundRect(-w*.34,-length*.40,w*.68,length*.14,2,'#122c36');}
 else {poly([[-w*.33,-length*.19],[w*.33,-length*.19],[w*.37,-length*.02],[-w*.37,-length*.02]],'#102b37');roundRect(-w*.30,0,w*.60,length*.23,w*.08,color[1]);poly([[-w*.30,length*.25],[w*.30,length*.25],[w*.36,length*.37],[-w*.36,length*.37]],'#173440');for(let k=0;k<5;k++)line(-w*.28,length*(.39+k*.015),w*.28,length*(.39+k*.015),'#1a303a',.8);}
 line(-w*.33,-length*.42,-w*.19,-length*.44,'#e7edcf',Math.max(1,w*.06));line(w*.19,-length*.44,w*.33,-length*.42,'#e7edcf',Math.max(1,w*.06));line(-w*.37,length*.43,w*.37,length*.43,t.braking?'#ff9d78':'#f06b65',Math.max(1,w*.035));
 if(isPlayer&&boosting){ctx.shadowColor='#80d3ee';ctx.shadowBlur=8;poly([[-w*.25,length*.50],[-w*.10,length*.50],[-w*.17,length*.50+rand(6,15)]],'#8cd9f0');poly([[w*.10,length*.50],[w*.25,length*.50],[w*.17,length*.50+rand(6,15)]],'#8cd9f0');ctx.shadowBlur=0;}
 if(isPlayer&&model==='mustang'){for(const side of [-1,1]){ctx.fillStyle='#0b1720';ctx.fillRect(side*w*.10-w*.045,-length*.44,w*.09,length*.86);for(let n=0;n<3;n++)roundRect(side*w*(.23+n*.07)-w*.018,length*.42,w*.036,length*.045,1,'#fb7064');}roundRect(-w*.60,length*.42,w*1.2,length*.04,2,'#061118');} if(t.signal&&Math.sin(simTime*10)>0)roundRect(t.targetX>t.x?w*.33:-w*.46,length*.35,w*.11,w*.08,1,'#f1c675');ctx.restore();
}
function drawBirdScene(){
 const b=birdMetrics(),florida=routeSettings().landscape!=='tokyo';ctx.fillStyle=florida?'#10201e':'#09171e';ctx.fillRect(0,0,W,H);
 const water=ctx.createLinearGradient(W*.78,0,W,0);water.addColorStop(0,florida?'#28565c':'#12323a');water.addColorStop(1,florida?'#0e3548':'#081c2a');ctx.fillStyle=water;ctx.fillRect(W*.81,0,W*.19,H);line(W*.815,0,W*.815,H,florida?'#81b7a244':'#628e8844',2);
 // A coherent overhead waterfront, with rooftops scaled to the same world grid.
 const first=Math.floor((world-4000)/1400),last=Math.ceil((world+14000)/1400);
 for(let i=first;i<=last;i++){const z=i*1400-world,p=projection(z);if(p.y<-100||p.y>H+100)continue;const r=rng(i+70000);for(let side of [-1,1])for(let col=0;col<4;col++){
  const bw=(550+r()*300)*b.scale,bh=(650+r()*300)*b.scale,x=p.x+side*(b.halfWidth*1.55+col*(950*b.scale+14))-(side<0?bw:0),y=p.y-bh*.5;if(x<0||x>W*.81)continue;
  roundRect(x+4,y+5,bw,bh,2,'#020e15');roundRect(x,y,bw,bh,2,florida?'#455d5a':'#20333c');line(x+2,y+2,x+bw-2,y+2,florida?'#b2bc9277':'#57777877',1);roundRect(x+bw*.20,y+bh*.22,bw*.26,bh*.4,1,'#344a50');
  ctx.fillStyle='#9fb98466';for(let k=0;k<4;k++)ctx.fillRect(x+3+k*bw*.23,y+bh-3,Math.max(1,bw*.035),1);if(col===0&&i%5===0){ctx.fillStyle=florida?'#d4d28caa':'#8bd8ce99';ctx.font=`${Math.max(6,bw*.20)}px sans-serif`;ctx.textAlign='center';ctx.fillText(florida?routeSettings().badge:'湾岸',x+bw*.5,y+bh*.6);ctx.textAlign='left';}
 }}
 roadStrip(-4000,12000,-1.35,1.35,'#020b12');roadStrip(-4000,12000,-1.22,1.22,'#4a6264');roadStrip(-4000,12000,-1.12,1.12,'#182b35');roadStrip(-4000,12000,-1.04,1.04,'#2a3d46');
 for(let side of [-1,1]){roadStrip(-4000,12000,side<0?-1.13:1.10,side<0?-1.10:1.13,'#adbd9d');roadStrip(-4000,12000,side<0?-1.01:.99,side<0?-.99:1.01,'#b8c8ac88');}
 drawExitRamps(-4000,12000);
 drawSurfaceEffects();
 for(const [a,c] of roadDashes(world-4000,16000)){for(let lane=-.5;lane<=.5;lane+=.5)roadStrip(a-4000,c-4000,lane-.008,lane+.008,'#c0cec08c');}
 for(let i=first;i<=last;i++){const p=projection(i*1400-world);if(p.y<0||p.y>H)continue;for(let side of [-1,1]){const x=p.x+side*p.w*1.18;ctx.fillStyle='#c6e6ad0c';ctx.beginPath();ctx.ellipse(x,p.y,b.halfWidth*.45,65*b.scale,0,0,Math.PI*2);ctx.fill();roundRect(x-1,p.y-2,2,4,1,'#e0ebc4');}}
 drawBirdTunnels();
 traffic.filter(t=>{const p=projection(t.z+(t.length||440)*.5,t.x);return p.y>-80&&p.y<H+80;}).sort((a,c)=>a.z-c.z).forEach(t=>{const p=projection(t.z+(t.length||440)*.5,t.x);topCar(t,p.x,p.y,p.w*VEHICLE.trafficWidth);});
 const loop=activeLoopCamera(),p=loop?loopPlayerProjection():projection(180+VEHICLE.playerLength*.5),px=loop?p.x:p.x+playerX*p.w;ctx.shadowColor='#c7ecb3';ctx.shadowBlur=10;roundRect(px-p.w*VEHICLE.playerWidth*.6,p.y-VEHICLE.playerLength*b.scale*.55,p.w*VEHICLE.playerWidth*1.2,VEHICLE.playerLength*b.scale*1.1,3,'#cce9b33b');ctx.shadowBlur=0;
 topCar({type:'sport',braking:brakePressed()},px,p.y,p.w*VEHICLE.playerWidth,true);
 ctx.fillStyle='#d3e6ba';ctx.font='7px Arial';ctx.textAlign='center';ctx.fillText(currentCar().short,px,p.y+VEHICLE.playerLength*b.scale*.5+12);ctx.textAlign='left';
}
function draw(){
 if(!skyCanvas||skyCanvas.width<1||skyCanvas.height<1)return;
 if(crashScene&&['crashing','crashed'].includes(mode)){ctx.setTransform(DPR,0,0,DPR,0,0);ctx.save();crashScene.render(ctx,W,H);ctx.restore();return;}
 ctx.setTransform(DPR,0,0,DPR,0,0);ctx.save();if(shake>0)ctx.translate(rand(-shake,shake),rand(-shake*.5,shake*.5));
 const view=activeView();if(view==='bird'){drawBirdScene();drawWeather(false);if(impact>0){ctx.fillStyle=`rgba(233,85,52,${impact*.13})`;ctx.fillRect(0,0,W,H);}ctx.restore();return;}
 ctx.save();if(onSpeedway()&&view!=='bird'){const bank=speedwayBank();ctx.fillStyle='#07131c';ctx.fillRect(0,0,W,H);ctx.translate(W*.5,H*.62);ctx.rotate(bank);ctx.scale(1.06,1.06);ctx.translate(-W*.5,-H*.62);}if(view==='cockpit'&&isRoadster()&&Math.abs(roadsterRoll)>.01){ctx.translate(W*.5,H*.45);ctx.rotate(-roadsterRoll);ctx.translate(-W*.5,-H*.45);ctx.fillStyle='#142631';ctx.fillRect(-W,-H,W*3,H*3);}
 if(view==='cockpit'&&isBike()){ctx.translate(W*.5,H*.5);ctx.rotate(-steering*.10);ctx.translate(-W*.5,-H*.5);}
 const skyPan=onSpeedway()?(((speedwayHeading(world+playerFront()-trackStartWorld)*W*.8)%W)+W)%W-W-cameraX*W*.025:-roadAt(world+playerFront()).slope*W*.55-cameraX*W*.025;const skyDrop=activeView()==='normal'&&!activeLoopCamera()?(chaseCam().horizon-.30)*H:0;if(skyDrop>0)for(const shift of [-W,0,W])ctx.drawImage(skyCanvas,0,0,skyCanvas.width,2,skyPan+shift,0,W,skyDrop+1);for(const shift of [-W,0,W])ctx.drawImage(skyCanvas,skyPan+shift,skyDrop,W,H);
 drawRoad();if(onSpeedway())drawSpeedwayScenery();else{drawExitRamps();drawSurfaceEffects();drawTunnelFloors();}
 const near=view==='cockpit'?cockpitMetrics().eyeZ+100:80;
  const objects=[];const speedway=onSpeedway();if(!speedway)drawTunnels(objects);if(!speedway&&routeSettings().landscape==='miami'){for(let i=0;i<5;i++){const z=12000+i*26000-(world%26000);if(z>near+100&&z<RENDER_FAR&&!exitOpenAt(z,-1)&&!exitOpenAt(z,1))objects.push({z,draw:()=>drawOverpass(z,i+Math.floor(world/26000))});}}for(const e of exitEvents){for(const [distanceMeters,offset] of [[1000,120000],[500,60000],[300,36000],[100,12000]]){const z=e.world-world-offset;if(z>near+40&&z<RENDER_FAR)objects.push({z,draw:()=>drawExitSign(e,z,distanceMeters)});}}for(let i=0;i<36;i++){let z=i*4800+180-(world%4800);if(z>near&&!inTunnel(z)){for(const side of [-1,1])if(!exitOpenAt(z,side))objects.push({z,draw:()=>drawLamp(z,side)});}}
  const miamiBlocks=routeSettings().landscape==='miami',streetSpacing=miamiBlocks?3600:7200,streetCount=miamiBlocks?56:28;for(let i=0;i<(speedway?0:streetCount);i++){let z=i*streetSpacing+100-(world%streetSpacing);if(z>near&&!inTunnel()&&!inTunnel(z)){let n=i+Math.floor(world/streetSpacing),florida=routeSettings().landscape!=='tokyo';for(const side of [-1,1])if(!exitOpenAt(z,side))objects.push({z,draw:()=>{const streetSeed=n+(side>0?4:0);if(routeSettings().landscape==='miami'){const block=((streetSeed%10)+10)%10;if(block===0||block===5)drawMiamiHouse(z,side,streetSeed);else if(block===2||block===7)drawMiamiSkyscraper(z,side,streetSeed);else if(block===3||block===8)drawBuilding(z,side,streetSeed%9+1);else drawPalm(z,side,streetSeed);}else if(florida&&n%3!==0)drawPalm(z,side,streetSeed);else drawBuilding(z,side,streetSeed%9+1);}});}}
  let signZ=18000-(world%24000);if(!speedway&&signZ>near+60&&!exitOpenAt(signZ,-1)&&!exitOpenAt(signZ,1))objects.push({z:signZ,draw:()=>drawSign(signZ)});
 traffic.forEach(t=>{if(t.z>(view==='cockpit'?cockpitMetrics().eyeZ+30:mode!=='lobby'&&chaseCam().dist!==700&&!activeLoopCamera()?-(t.length||560)-chaseCam().dist+200:60)&&t.z<RENDER_FAR)objects.push({z:t.z,draw:()=>drawTrafficCar(t)});});pushModeObjects(objects,near);
 const playerZ=mode==='lobby'?1600:180;objects.sort((a,b)=>b.z-a.z);let playerDrawn=view==='cockpit';for(const ob of objects){if(ob.z<playerZ&&!playerDrawn){drawPlayer();playerDrawn=true;}ob.draw();}if(!playerDrawn)drawPlayer();
 // Fine speed trails stay at the edges, keeping traffic readable.
 if(speed>220){const alpha=clamp((speed-220)/200,0,1);ctx.globalAlpha=alpha*.24;for(let i=0;i<14;i++){let sy=(simTime*speed*1.4+i*71)%(H*.5)+H*.43;let s=(sy-H*.365)/(H*.735),right=i%2;let x=right?W*.57+W*.62*s:W*.57-W*.62*s;line(x,sy,x+(right?24:-24)*s,sy+35*s,'#a1cad0',1);}ctx.globalAlpha=1;}
 drawWeather(false);drawModeOverlay();ctx.restore();
 if(view==='cockpit'){if(camera==='hood')drawHoodCam();else{drawCockpit();drawWindshield();}}

 for(let p of particles){ctx.globalAlpha=Math.max(0,p.life);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size);}ctx.globalAlpha=1;
 if(impact>0){ctx.fillStyle=`rgba(233,85,52,${impact*.13})`;ctx.fillRect(0,0,W,H);}ctx.restore();
}
function playerPose(){const loop=activeLoopCamera(),z=mode==='lobby'?1600:180,p=loop?loopPlayerProjection():projection(z),garageScale=mode==='lobby'?2:1;return {x:loop?p.x:p.x+playerX*p.w,y:p.y-rocketAltitude*UNITS_PER_METRE*p.w/VEHICLE.roadHalf+Math.sin(simTime*(speed>0?19:2))*Math.min(1.4,speed/120),w:p.w*VEHICLE.playerWidth*garageScale};}
function drawPlayer(){const p=playerPose();if(currentCar().mesh&&!activeLoopCamera()){const lobby=mode==='lobby';drawMeshVehicle(playerMesh(model),{z:lobby?1600:180,x:playerX,spin:Math.min(9,speed/40),yaw:isBike()?steering*.04:steering*.07,roll:isBike()?bikeLean(steering):0,pitch:isBike()?bikePitch:0,scale:(lobby?2.5:1)*(isBike()?1.3:1),braking:brakePressed(),lift:Math.sin(simTime*(speed>0?19:2))*Math.min(1.4,speed/120)*-1});if(lobby){$('carCaption').style.left=(p.x+p.w*.5+12)+'px';$('carCaption').style.top=(p.y-p.w*.25)+'px';}return;}if(isRoadster()&&rocketAltitude>.1){const ground=projection(mode==='lobby'?1600:180);ctx.fillStyle='#0006';ctx.beginPath();ctx.ellipse(ground.x+playerX*ground.w,ground.y,p.w*.58,p.w*.10,0,0,Math.PI*2);ctx.fill();}(model==='mustang'?drawMustang:model==='porsche'?drawPorsche:drawFleetRear)(p.x,p.y,p.w,paint,steering,brakePressed(),true);if(mode==='lobby'){$('carCaption').style.left=(p.x+p.w*.5+12)+'px';$('carCaption').style.top=(p.y-p.w*.25)+'px';}}
function makeTraffic(z,lane){const types=['sedan','sedan','van','sport','truck','sedan'];let type=types[Math.floor(Math.random()*types.length)],cruiseSpeed=rand(108,142),length=type==='truck'?1050:type==='van'?650:type==='sport'?544:560;return {z,x:lanes[lane],targetX:lanes[lane],lane,type,length,color:type==='sport'?['silver','blue','red'][Math.floor(Math.random()*3)]:['white','dark','white','red','taxi'][Math.floor(Math.random()*5)],speed:cruiseSpeed,cruiseSpeed,passed:false,signal:false,changeIn:rand(.8,4.5),braking:false,brakeTimer:0};}
function trafficHeadway(){return lerp(20000,3500,trafficDensity/100);}
function canPlaceTraffic(t){
 if(traffic.some(o=>(o.lane===t.lane||o.targetLane===t.lane)&&t.z<o.z+o.length+500&&t.z+t.length+500>o.z))return false;
 // Avoid a solid wall, without arranging vehicles into synchronized rows.
 const occupied=new Set(traffic.filter(o=>Math.abs(o.z-t.z)<1000).map(o=>o.lane));return occupied.size<3||occupied.has(t.lane);
}
function addIndividualTraffic(z,lane){if(!trafficDensity)return false;const t=makeTraffic(z,lane);if(!canPlaceTraffic(t))return false;traffic.push(t);return true;}
function seedTraffic(lobby=false){
 traffic=[];if(!trafficDensity)return;
 const headway=trafficHeadway(),far=lobby?18000:TRAFFIC_FAR;
 const candidates=[];for(let lane=0;lane<4;lane++){let z=(lobby?1100:-24000)+rand(0,headway);while(z<far){if(lobby||Math.abs(z-playerFront())>2400||lane!==1)candidates.push({z,lane});z+=1600+headway*rand(.4,1.55);}}
 candidates.sort((a,b)=>a.z-b.z).forEach(t=>addIndividualTraffic(t.z,t.lane));
}
function flightControlsActive(){return isRoadster()&&(rocketAltitude>0||!!attachment||keys.has('Space'));}
function throttlePressed(){return keys.has('KeyW')||keys.has('ArrowUp');}
function brakePressed(){return keys.has('KeyS')||(!isRoadster()&&keys.has('Space'))||keys.has('ArrowDown');}
function updateRocket(dt){
 if(!isRoadster()){rocketAltitude=0;roadsterRoll=0;rocketStrafe=0;liftJets=false;turnJets=0;attachment='';return;}
 const wasAirborne=rocketAltitude>0,arrows=flightControlsActive(),liftRequested=keys.has('Space');
 const rolling=(keys.has('KeyE')||(arrows&&keys.has('ArrowRight'))?1:0)-(keys.has('KeyQ')||(arrows&&keys.has('ArrowLeft'))?1:0);
 const steeringJet=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0);
 const turnRequested=attachment==='roof'?0:(rocketAltitude>.1||liftRequested)&&(rolling||steeringJet);
 liftJets=liftRequested&&boost>0;turnJets=boost>0?turnRequested:0;
 if(turnJets)roadsterRoll+=rolling*dt*2.4;
 const angle=Math.atan2(Math.sin(roadsterRoll),Math.cos(roadsterRoll));
 if(attachment==='roof'&&(!inTunnel()||liftJets)){attachment='';roofBonusClock=0;if(roofBonusTotal){announce('ROOFTOP RUN COMPLETE','SECRET BONUS +'+roofBonusTotal.toLocaleString(),1.8);roofBonusTotal=0;}}
 if(attachment&&attachment!=='roof'&&(aeroMode!=='grip'||!inTunnel()||turnJets||liftJets))attachment='';
 if(!attachment&&!liftJets&&aeroMode==='grip'&&inTunnel()&&rocketAltitude>1.6){
  if(Math.abs(Math.abs(angle)-Math.PI)<.22&&rocketAltitude>4.5)attachment='ceiling';
  else if(Math.abs(Math.abs(angle)-Math.PI*.5)<.22&&Math.abs(playerX)>.88)attachment='wall';
  else if(rocketAltitude>5.9&&Math.abs(angle)<.55)attachment='roof';
 }
 if(attachment==='ceiling'){rocketAltitude=5.25;roadsterRoll=angle<0?-Math.PI:Math.PI;}
 else if(attachment==='wall'){rocketAltitude=2.8;playerX=Math.sign(playerX)*.97;}
 else if(attachment==='roof'){rocketAltitude=6.5;roadsterRoll=lerp(roadsterRoll,0,Math.min(1,dt*5));roofBonusClock+=dt;if(roofBonusClock>=1.5){const bonus=500;score+=bonus;roofBonusTotal+=bonus;roofBonusClock-=1.5;announce('SECRET ROOFTOP LINE','+'+bonus+' POINTS',1.2);tone(880,.18,.08);}}
 else{
  if(attachment!=='roof')roofBonusClock=0;
  rocketAltitude=clamp(rocketAltitude+(liftJets?3:-2.8)*dt,0,12);if(inTunnel()&&rocketAltitude>6.5){rocketAltitude=6.5;if(!liftJets&&aeroMode==='grip'&&Math.abs(angle)<.55){attachment='roof';roofBonusClock=0;roofBonusTotal=0;announce('SECRET ROOFTOP ROUTE','HOLD THE LINE FOR BONUS POINTS',2);}}
  if(rocketAltitude===0){roadsterRoll=lerp(roadsterRoll,Math.round(roadsterRoll/(Math.PI*2))*Math.PI*2,Math.min(1,dt*6));if(wasAirborne)playerX=clamp(playerX,-.9,.9);turnJets=0;}
 }
 // Only firing jets consume the shared tank. Coasting and falling are free.
 const fuelRate=(boosting?33:0)+(liftJets?14:0)+(turnJets?7:0);
 const forwardRequested=throttlePressed()&&!brakePressed()&&(keys.has('ShiftLeft')||keys.has('ShiftRight'));
 if(fuelRate)boost=Math.max(0,boost-fuelRate*dt);
 else if(!liftRequested&&!turnRequested&&!forwardRequested)boost=Math.min(100,boost+9*dt);
 // Powered banking pushes sideways; after release, lateral momentum fades naturally.
 if(attachment||rocketAltitude<=.1){rocketStrafe=0;return;}
 const bankPush=liftJets||turnJets?Math.sin(roadsterRoll)*.95:0;
 rocketStrafe=lerp(rocketStrafe,bankPush,1-Math.exp(-dt*4.8));
 playerX+=rocketStrafe*dt;
}
// Tunnel sections share the road's projection and world stations, including on bends.
const TUNNEL_PROFILE=[[-1.17,0],[-1.17,480],[-1.04,650],[-.74,760],[.74,760],[1.04,650],[1.17,480],[1.17,0]];
function tunnelPoint(z,lateral,height){const p=projection(z);return [p.x+p.w*lateral,p.y-height*p.w/VEHICLE.roadHalf];}
function tunnelRibbon(near,far,l1,h1,l2,h2,color){
 const count=Math.max(1,Math.ceil((far-near)/180)),a=[],b=[];
 for(let i=0;i<=count;i++){const z=lerp(near,far,i/count);a.push(tunnelPoint(z,l1,h1));b.push(tunnelPoint(z,l2,h2));}
 poly([...a,...b.reverse()],color);
}
function tunnelSpans(near,far){
 if(routeSettings().landscape!=='tokyo')return [];
 const spans=[],first=Math.floor((world+near)/240000),last=Math.floor((world+far)/240000);
 for(let n=first;n<=last;n++){const entrance=n*240000+80000-world,exit=n*240000+135000-world,a=Math.max(near,entrance),b=Math.min(far,exit);if(b>a)spans.push({near:a,far:b,entrance,exit});}
 return spans;
}
function tunnelNear(){return roadNear();}
function drawTunnelFloors(){
 // Ground is one continuous pass before any cars or their contact shadows.
 for(const span of tunnelSpans(tunnelNear(),RENDER_FAR)){
  const {near,far}=span;
  tunnelRibbon(near,far,-1.17,0,1.17,0,'#303a3d');
  for(const lane of [-.5,0,.5]){
   for(const [start,end] of roadDashes(world+near,far-near)){
    const a=near+start,b=near+end;
    tunnelRibbon(a,b,lane-.008,0,lane+.008,0,'#c6c6ad');
   }
  }
  for(const side of [-1,1]){
   tunnelRibbon(near,far,side*.995,0,side*1.015,0,'#c8c6a7');
   tunnelRibbon(near,far,side*1.07,0,side*1.17,0,'#182e33');
   for(let z=Math.floor((world+near-440)/2400)*2400-world;z<far;z+=2400){
    const a=Math.max(near,z),b=Math.min(far,z+440);
    if(b>a)tunnelRibbon(a,b,side*.35,0,side*.90,0,'#ffe0a909');
   }
  }
 }
}
function drawTunnelSection(near,far){
 // Only raised geometry belongs in the depth-sorted vehicle pass.
 const colors=['#738582','#536565','#394b50','#202f36','#34484d','#5d706e','#87938a'];
 for(let i=0;i<TUNNEL_PROFILE.length-1;i++){const a=TUNNEL_PROFILE[i],b=TUNNEL_PROFILE[i+1];tunnelRibbon(near,far,a[0],a[1],b[0],b[1],colors[i]);}
 for(const side of [-1,1]){
  tunnelRibbon(near,far,side*1.17,0,side*1.17,105,'#243d40');
  tunnelRibbon(near,far,side*1.17,108,side*1.17,126,'#c0bd94');
  tunnelRibbon(near,far,side*1.17,137,side*1.17,145,'#345759');
  tunnelRibbon(near,far,side*1.17,298,side*1.17,301,'#485e5b');
  tunnelRibbon(near,far,side*1.17,443,side*1.17,446,'#485e5b');
  tunnelRibbon(near,far,side*.70,752,side*.73,752,'#0e2029');
 }
 // Concrete joints/ribs and fixtures are fixed in the world, so they flow past smoothly.
 for(let z=Math.ceil((world+near)/2400)*2400-world;z<far;z+=2400){
  const scale=projection(z).w/VEHICLE.roadHalf;
  for(let i=0;i<TUNNEL_PROFILE.length-1;i++){const a=tunnelPoint(z,...TUNNEL_PROFILE[i]),b=tunnelPoint(z,...TUNNEL_PROFILE[i+1]);line(...a,...b,'#1b303d66',Math.max(.4,9*scale));}
  // The tunnel crown doubles as a hidden driveable rooftop route.
  const roofEnd=Math.min(far,z+480);for(const lane of [-.36,.36])tunnelRibbon(z,roofEnd,lane-.012,752,lane+.012,752,'#c5d9b988');
  if(scale>.16){const marker=tunnelPoint(z+.03,-.02,754),r=Math.max(3,15*scale);ctx.save();ctx.shadowColor='#d6fa68';ctx.shadowBlur=8*scale;ctx.fillStyle='#d6fa68';ctx.beginPath();ctx.arc(marker[0],marker[1],r,0,Math.PI*2);ctx.fill();ctx.restore();}
  for(const side of [-1,1]){
   const end=Math.min(far,z+170);
   tunnelRibbon(z,end,side*.66,746,side*.76,746,'#f5dfaa');
   tunnelRibbon(z,end,side*.62,743,side*.80,743,'#fff0bc33');
   const a=tunnelPoint(z,side*1.165,175),b=tunnelPoint(z,side*1.165,205);line(...a,...b,'#f0ca7d',Math.max(1,14*scale));
  }
 }
}
function drawTunnelPortal(z){
 const outer=TUNNEL_PROFILE.map(([x,h])=>[x+Math.sign(x)*.12,h+65]);
 for(let i=0;i<TUNNEL_PROFILE.length-1;i++)poly([tunnelPoint(z,...TUNNEL_PROFILE[i]),tunnelPoint(z,...TUNNEL_PROFILE[i+1]),tunnelPoint(z,...outer[i+1]),tunnelPoint(z,...outer[i])],i===3?'#53646b':'#7d8a88');
 for(const side of [-1,1]){const a=tunnelPoint(z,side*1.18,30),b=tunnelPoint(z,side*1.18,420);line(...a,...b,'#d4c398',Math.max(1,projection(z).w*.012));}
}
function drawTunnels(objects){
 const near=tunnelNear();
 for(const span of tunnelSpans(near,RENDER_FAR)){
  // Keep the sample grid anchored to the world rather than the moving camera.
  let a=span.near;
  while(a<span.far){const b=Math.min(span.far,(Math.floor((world+a)/600)+1)*600-world),start=a,end=b;
   if(b<=a)break;objects.push({z:(a+b)*.5,draw:()=>drawTunnelSection(start,end+.5)});a=b;
  }
  for(const z of [span.entrance,span.exit])if(z>near&&z<RENDER_FAR)objects.push({z:z-.1,draw:()=>drawTunnelPortal(z)});
 }
}
function drawBirdTunnels(){
 // Open-roof cutaway keeps cars visible in the overhead camera.
 for(const span of tunnelSpans(-4000,12000)){
  for(const side of [-1,1]){roadStrip(span.near,span.far,side<0?-1.28:1.10,side<0?-1.10:1.28,'#83908b');roadStrip(span.near,span.far,side<0?-1.12:1.08,side<0?-1.08:1.12,'#e4cca0');}
  for(let z=Math.ceil((world+span.near)/2400)*2400-world;z<span.far;z+=2400){const p=projection(z);for(const side of [-1,1])roundRect(p.x+side*p.w*1.16-2,p.y-3,4,6,1,'#f5dfaa');}
 }
}
function drawSurfaceEffects(){
 const a=atmosphere();if(a.wet>.25){for(let i=0;i<12;i++){const z=600+i*1300-(world%1300),p=projection(Math.max(600,z));for(const side of [-1,1]){const x=p.x+side*p.w*.85;line(x,p.y-2,x+side*p.w*.025,p.y+Math.max(2,p.w*.11),'#c9dfab18',Math.max(1,p.w*.02));}}}
 if(a.snow){roadStrip(0,RENDER_FAR,-1.07,-.91,'#d8e4e1aa');roadStrip(0,RENDER_FAR,.91,1.07,'#d8e4e1aa');for(const lane of [-.75,-.25,.25,.75])roadStrip(0,RENDER_FAR,lane-.08,lane+.08,'#d1d9d217');}
}
function drawWeather(){
 const a=atmosphere();if(a.fog){const fog=ctx.createLinearGradient(0,H*.18,0,H);fog.addColorStop(0,`rgba(129,157,163,${a.fog*.7})`);fog.addColorStop(.37,`rgba(129,157,163,${a.fog*.72})`);fog.addColorStop(1,'rgba(129,157,163,0)');ctx.fillStyle=fog;ctx.fillRect(0,0,W,H);}
 const count=a.snow?90:Math.round(a.wet*170);ctx.save();ctx.strokeStyle='#b9d5df88';ctx.fillStyle='#f1f5f0bd';ctx.lineWidth=1;
 for(let i=0;i<count;i++){const raw=Math.sin(i*73.19+7)*43758.5453,seed=raw-Math.floor(raw),yr=Math.sin(i*89.77+11)*12875.357,ySeed=yr-Math.floor(yr),x=((seed*W+weatherClock*(a.snow?14:36)+Math.sin(i+weatherClock)*12)%(W+40))-20,y=((ySeed*H+weatherClock*(a.snow?52:540+speed*.4))%(H+60))-30;if(a.snow){ctx.beginPath();ctx.arc(x,y,1+seed*2,0,Math.PI*2);ctx.fill();}else line(x,y,x-3-a.wet*3,y+9+speed*.035,'#bdd9e185',a.wet>.9?1.2:.8);}
 if(weather==='storm'&&Math.sin(weatherClock*1.1)>.999){ctx.fillStyle='#d0e1e533';ctx.fillRect(0,0,W,H);}ctx.restore();
}
function drawWindshield(){
 const a=atmosphere();if(a.wet<.3)return;ctx.save();ctx.beginPath();ctx.moveTo(W*.09,H*.03);ctx.lineTo(W*.91,H*.03);ctx.lineTo(W*.79,H*.51);ctx.lineTo(W*.28,H*.51);ctx.closePath();ctx.clip();
 for(let i=0;i<23;i++){const x=W*(.1+((i*53)%83)/100),y=H*(.05+((i*37+Math.floor(weatherClock*12))%43)/100);line(x,y,x+1,y+3,'#a6cbd580',1);}
 if(!isBike()){const sweep=Math.sin(weatherClock*(weather==='storm'?5.2:3.6))*.69;for(const side of [-1,1]){const x=W*(side<0?.40:.65),y=H*.53,len=H*.33;line(x,y,x+Math.sin(sweep+side*.4)*len,y-Math.cos(sweep+side*.4)*len,'#07141c',3);}}ctx.restore();
}

function resetDriveEffects(){throttleHeld=false;kickdownArmed=false;kickdownPull=false;bikePitch=0;}
function gearTops(){const c=currentCar(),stretch=Math.pow(Math.max(1,topSpeed/c.stockTop),.45);return c.gears.map(v=>v*stretch);}
const SHIFT_UP=.80, KICKDOWN_LIMIT=.985;
function drivePhysics(dt){
 const c=currentCar(),brake=brakePressed(),gas=throttlePressed();
 const boostRequested=gas&&!brake&&(keys.has('ShiftLeft')||keys.has('ShiftRight'));
 throttle=lerp(throttle,gas&&!brake?1:0,Math.min(1,dt*14));boosting=boostRequested&&boost>0;
 if(!isRoadster()){if(boosting)boost=Math.max(0,boost-26*dt);else if(!boostRequested)boost=Math.min(100,boost+12*dt);}
 shiftTime=Math.max(0,shiftTime-dt);const tops=gearTops();let kicked=false;
 if(!gas){kickdownArmed=true;kickdownPull=false;}
 if(gas&&!brake&&!throttleHeld&&kickdownArmed){
  // Kickdown chooses the lowest gear whose redline can cover the current speed.
  const lowest=tops.findIndex(limit=>speed<=limit*KICKDOWN_LIMIT),target=lowest<0?tops.length-1:lowest;
  if(!c.electric&&target<gearIndex){gearIndex=target;shiftTime=.10;kicked=true;kickdownPull=true;}
  kickdownArmed=false;
 }
 throttleHeld=gas;
 const limit=tops[gearIndex];
 if(!kicked&&speed>limit*(kickdownPull?.99:SHIFT_UP)&&gearIndex<tops.length-1&&shiftTime===0){gearIndex++;shiftTime=.09;kickdownPull=false;}else if(!kicked&&gearIndex>0&&speed<tops[gearIndex-1]*.45&&shiftTime===0){gearIndex--;shiftTime=.12;}
 // Higher gears lose torque at low RPM; kickdown puts the engine back in its power band.
 const powerBand=c.electric||gearIndex===0?1:.35+.65*clamp((speed/tops[gearIndex]-.15)/.60,0,1);
 const pitchTarget=isBike()&&boosting&&!brake?.62*clamp(speed/25,0,1):0;
 bikePitch=isBike()?lerp(bikePitch,pitchTarget,1-Math.exp(-dt*(pitchTarget>bikePitch?5:7))):0;
 const before=speed/3.6,tune=Math.max(1,Math.pow(topSpeed/c.stockTop,3)),power=c.power*(c.electric?.95:.89)*tune*powerBand*(boosting&&!c.electric?1.20:1),drag=.5*1.225*c.drag*(isRoadster()?(aeroMode==='drag'?.62:aeroMode==='grip'?1.15:1):1)*before*before,rolling=before>.01?c.mass*9.81*.012:0;
 // Boost adds usable wheel force even when the normal engine is grip-limited.
 const ceiling=topSpeed*(boosting?1.15:1),limiter=clamp((ceiling-speed)/3,0,1),boostForce=boosting?(isRoadster()?35:5.5*Math.max(.5,atmosphere().grip)):0;
 const drive=gas&&!brake&&shiftTime===0?(Math.min(c.traction*(isRoadster()&&aeroMode==='grip'?1.28:1)*Math.max(isRoadster()&&aeroMode==='grip'?.9:0,atmosphere().grip),power/(c.mass*Math.max(c.electric?5:12,before)))+boostForce)*throttle*limiter:0;
 const decel=brake?c.brake*atmosphere().grip:(!gas&&before>0?(c.electric?1.6:.35)+before*.004:0);
 // Let excess speed bleed off through drag after release instead of snapping to the base cap.
 speed=clamp((before+(drive-(drag+rolling)/c.mass-decel)*dt)*3.6,0,Math.max(ceiling,before*3.6));
 const targetRPM=c.electric?speed/650*c.redline:Math.max(c.idle,gas&&speed<12?1800+throttle*700:speed/tops[gearIndex]*c.redline);engineRPM=lerp(engineRPM,clamp(targetRPM,c.idle,c.redline),Math.min(1,dt*18));
 return (before+speed/3.6)*.5*UNITS_PER_METRE*dt;
}
function announce(title,sub='',seconds=1.5){$('announcement').innerHTML=title+(sub?`<small>${sub}</small>`:'');$('announcement').classList.add('show');noticeTime=seconds;noticeText=title;}
function updateGarageRev(dt){
 const c=currentCar(),gas=$('helpModal').hidden&&(keys.has('KeyW')||keys.has('ArrowUp'));
 throttle=lerp(throttle,gas?1:0,1-Math.exp(-dt*(gas?12:9)));
 const ceiling=c.redline*(c.electric?.65:.985),flutter=gas&&engineRPM>ceiling*.97&&!c.electric?Math.sin(simTime*Math.PI*24)*c.redline*.014:0;
 engineRPM=lerp(engineRPM,c.idle+throttle*(ceiling-c.idle)+flutter,1-Math.exp(-dt*(gas?7:4.5)));
 engineRPM=clamp(engineRPM,c.idle,c.redline);
 $('garageRpm').textContent=Math.round(engineRPM/10)*10+' RPM';$('garageRevHud').style.setProperty('--rev-fill',(engineRPM/c.redline*100)+'%');$('garageRevHud').dataset.active=String(gas);
}
function wakeGarageAudio(){if(!soundChosen&&!volumeOn)toggleSound();else if(volumeOn)initAudio();}
function update(dt){
 simTime+=dt;weatherClock+=dt;if(noticeTime>0){noticeTime-=dt;if(noticeTime<=0)$('announcement').classList.remove('show');}
 if(crashScene&&['crashing','crashed'].includes(mode)){crashScene.update(dt);if(mode==='crashing'&&crashScene.done)finish(true);return;}
 if(mode==='lobby'){world+=20*dt;updateGarageRev(dt);traffic.forEach(t=>{t.z-=20*dt;if(t.z<250)t.z=rand(2500,12000);});updateAudio();return;}
 if(mode!=='playing'){shake=Math.max(0,shake-dt*30);return;}
 if(modeUpdateBefore(dt))return;
 elapsed+=dt;shake=Math.max(0,shake-dt*22);impact=Math.max(0,impact-dt*2);
 const frameX=playerX,frameSpeed=speed,frameAltitude=rocketAltitude,frameScore=score,framePasses=passes,frameCombo=combo,frameBestCombo=bestCombo;
  const travel=drivePhysics(dt);updateRocket(dt);let collision=null;
  const flight=flightControlsActive(),input=(keys.has('KeyD')||(!flight&&keys.has('ArrowRight'))?1:0)-(keys.has('KeyA')||(!flight&&keys.has('ArrowLeft'))?1:0);
  const steerPower=Math.pow(steeringSensitivity,1.3);steering=lerp(steering,input,Math.min(1,dt*(4+8*atmosphere().grip)*steerPower));playerX+=steering*dt*steerPower*(isRoadster()&&rocketAltitude>.1&&!turnJets&&attachment!=='roof'?0:1)*(isBike()?1.35:1)*(.38+Math.min(speed,240)/240*.52)*clamp(speed/30,0,1)*Math.max(.6,atmosphere().grip);cameraX=lerp(cameraX,playerX,1-Math.exp(-dt*8));
  const roadProgress=world+travel+playerFront(),nearExit=exitWindow(roadProgress),exitSide=nearExit?.side||0,exitDistance=nearExit?.loop?EXIT_LOOP_DISTANCE:EXIT_BRANCH_DISTANCE,exitSpan=EXIT_SPLIT_LEAD+exitDistance,exitSplitProgress=nearExit?clamp((roadProgress-(nearExit.world-EXIT_SPLIT_LEAD))/exitSpan,0,1):1;
  if(nearExit&&input*exitSide>0&&playerX*exitSide>.48)exitSteeringIntent=nearExit.index;
  else if(nearExit&&input*exitSide<0&&playerX*exitSide<1.2)exitSteeringIntent=-1;
  const exitCenter=nearExit?exitRampLateral(nearExit,exitSplitProgress)*exitSide:0,splitEase=clamp(exitSplitProgress/EXIT_SPLIT_RAMP,0,1),exitOuterWidth=lerp(EXIT_LANE_OUTER_START,EXIT_LANE_OUTER_END,splitEase*splitEase*(3-2*splitEase)),exitInner=exitCenter-EXIT_LANE_INNER+VEHICLE.playerWidth*.5,exitOuter=exitCenter+exitOuterWidth-VEHICLE.playerWidth*.5,insideExit=(x)=>x>exitInner&&x<exitOuter,canTakeExit=!exitTransition&&!!nearExit&&exitSteeringIntent===nearExit.index&&exitSplitProgress>=EXIT_SPLIT_RAMP&&rocketAltitude<1.3&&(insideExit(frameX*exitSide)||insideExit(playerX*exitSide));
  if(exitTransition){const span=exitTransition.distance+EXIT_SPLIT_LEAD,t=clamp((roadProgress-(exitTransition.world-EXIT_SPLIT_LEAD))/span,0,1),target=exitRampLateral(exitTransition,t),rawX=playerX;playerX=lerp(rawX,target,Math.min(1,dt*12));cameraX=lerp(cameraX,playerX,1-Math.exp(-dt*12));
   const side=exitTransition.side,center=target*side,margin=VEHICLE.playerWidth*.5,split=t/EXIT_SPLIT_RAMP,splitEase=split*split*(3-2*split),outerWidth=lerp(EXIT_LANE_OUTER_START,EXIT_LANE_OUTER_END,clamp(splitEase,0,1)),inner=center-EXIT_LANE_INNER+margin,outer=center+outerWidth-margin,before=frameX*side,after=rawX*side;
   let wall=null;if(t>=EXIT_SPLIT_RAMP&&before>=inner&&after<inner)wall={edge:inner};else if(before<=outer&&after>outer)wall={edge:outer};
   if(wall&&!collision)collision={fraction:clamp((wall.edge-before)/(after-before),0,1),barrier:side};
  }
 const lateralVelocity=(playerX-frameX)*VEHICLE.roadHalf/UNITS_PER_METRE/dt;
  const exitApproachOpen=!!nearExit&&exitSplitProgress<EXIT_SPLIT_RAMP&&playerX*exitSide>.48;let exitWallHit=null;if(!exitTransition&&nearExit&&rocketAltitude<1.3){const before=frameX*exitSide,after=playerX*exitSide;if(exitSplitProgress<EXIT_SPLIT_RAMP&&before<=exitOuter&&after>exitOuter)exitWallHit={edge:exitOuter};else if(exitSplitProgress>=EXIT_SPLIT_RAMP&&before<exitInner&&after>=exitInner&&!canTakeExit)exitWallHit={edge:exitInner};else if(exitSplitProgress>=EXIT_SPLIT_RAMP&&before<=exitOuter&&after>exitOuter&&!canTakeExit)exitWallHit={edge:exitOuter};if(exitWallHit&&!collision)collision={fraction:clamp((exitWallHit.edge-before)/(after-before),0,1),barrier:exitSide};}
  const rampSideOpen=!!exitTransition||exitApproachOpen,barrierLimit=rampSideOpen?(nearExit?.loop||exitTransition?.loop?42:7.2):.94;
  if(!canTakeExit&&rocketAltitude<=1.3&&Math.abs(playerX)>barrierLimit&&Math.abs(lateralVelocity)>3.5&&speed>110){const limit=Math.sign(playerX)*barrierLimit;const f=clamp((limit-frameX)/(playerX-frameX),0,1);collision={fraction:f,barrier:Math.sign(playerX)};}
 if(collision){/* Preserve the sweep until the first barrier contact is resolved. */}
  else if(rocketAltitude>1.3){playerX=clamp(playerX,-1.6,1.6);}else if(Math.abs(playerX)>.94&&!rampSideOpen){playerX=clamp(playerX,-1.01,1.01);speed=Math.max(0,speed-70*dt);shake=1.7;if(Math.random()>.7){const p=projection(180);particles.push({x:p.x+Math.sign(playerX)*p.w*.98,y:p.y-12,vx:rand(-50,50),vy:rand(20,140),life:.55,size:rand(1,3),color:'#f7ca78'});}}else if(rampSideOpen)playerX=clamp(playerX,-barrierLimit,barrierLimit);
 world+=travel;distance+=travel/UNITS_PER_METRE/1000;score+=speed*dt*.07;
 if(modeUpdateAfter(dt,travel))return;
 if(exitTransition&&world+playerFront()>=exitTransition.world+exitTransition.distance)finishHighwayExit();
 comboLife-=dt;if(comboLife<=0){combo=1;comboLife=0;$('combo').hidden=true;}
 const wave=.8+Math.sin(elapsed*.11)*.25+Math.sin(elapsed*.27)*.15;
 if(!exitTransition)spawnClock-=dt;if(!exitTransition&&trafficDensity>0&&spawnClock<=0){const closing=Math.max(400,Math.abs(speed-124)*DRIVING.motionScale);spawnClock=trafficHeadway()/closing/wave*rand(.35,.75);let lane=Math.floor(Math.random()*4);if(speed<50&&Math.abs(lanes[lane]-playerX)<.3)lane=(lane+1)%4;
 const forward=speed>=124,ahead=traffic.filter(t=>(t.lane===lane||t.targetLane===lane)&&(forward?t.z>playerFront():t.z<180)),last=ahead.length?(forward?Math.max(...ahead.map(t=>t.z)):Math.min(...ahead.map(t=>t.z))):0;
 const z=forward?Math.max(playerFront()+closing*4,last+1600+trafficHeadway()*rand(.4,1.5)):Math.min(-closing*4,last-1600-trafficHeadway()*rand(.4,1.5));if(Math.abs(z)<TRAFFIC_FAR)addIndividualTraffic(z,lane);}
 for(let t of traffic){
  const oldZ=t.z,oldX=t.x;t.frameZ=oldZ;t.frameX=oldX;t.changeIn-=dt;
  if(t.police){updateCop(t,dt,travel);continue;}
  const closing=Math.max(600,Math.abs(speed-t.speed)*DRIVING.motionScale),changeDistance=playerFront()+closing*3.1;const approachingBehind=t.z+(t.length||560)<180-closing*2.9&&t.z> -closing*8&&t.speed>speed+10;
  if(t.changeIn<0&&!t.signal&&((t.z>changeDistance&&t.z<Math.min(TRAFFIC_FAR-1500,changeDistance+closing*5))||approachingBehind)){
   const targets=[t.lane-1,t.lane+1].filter(n=>n>=0&&n<4).sort(()=>Math.random()-.5);let changed=false;
   for(const target of targets){if(Math.abs(lanes[target]-playerX)<.32&&t.z<playerFront()+closing*3&&t.z+(t.length||560)>180-closing*3)continue;if(traffic.some(o=>o!==t&&(o.lane===target||o.targetLane===target)&&t.z<o.z+(o.length||440)+500+Math.max(0,o.speed-t.speed)*DRIVING.motionScale*2.8&&t.z+(t.length||440)+500+Math.max(0,t.speed-o.speed)*DRIVING.motionScale*2.8>o.z))continue;
    t.targetLane=target;t.targetX=lanes[target];t.signal=true;t.signalTime=.9;t.changeProgress=0;t.changeStartX=t.x;changed=true;break;}
   t.changeIn=changed?rand(5,10):rand(.7,2);
  }
  if(t.signal){t.signalTime-=dt;if(t.signalTime<0){t.changeProgress=Math.min(1,(t.changeProgress||0)+dt/1.6);const p=t.changeProgress;t.x=lerp(t.changeStartX,t.targetX,p*p*(3-2*p));if(p>=1){t.lane=t.targetLane;t.x=t.targetX;t.signal=false;t.targetLane=null;}}}
  let leader=traffic.filter(o=>o!==t&&(Math.abs(o.x-t.x)<.29||o.lane===t.targetLane||o.targetLane===t.lane||(t.targetLane!=null&&o.targetLane===t.targetLane))&&o.z>t.z).sort((a,b)=>a.z-b.z)[0];if(t.z<180-(t.length||560)&&Math.abs(t.x-playerX)<.31&&(!leader||leader.z>180))leader={z:180,speed};const gap=leader?leader.z-t.z-(t.length||560):Infinity,safeGap=380+(leader?Math.max(0,t.speed-leader.speed)*DRIVING.motionScale*1.5:0);t.braking=gap<safeGap;t.speed=lerp(t.speed,t.braking?Math.max(0,Math.min(t.cruiseSpeed,leader.speed-8)):t.cruiseSpeed,Math.min(1,dt*(t.braking?3:t.racer?.75:.25)));
  if(t.racer){if(!t.braking&&t.prevSpeed!=null)t.speed=Math.min(t.speed,t.prevSpeed+t.accel*Math.max(.12,1-t.prevSpeed/(t.cruiseSpeed*1.04))*dt);t.prevSpeed=t.speed;}
  t.nextZ=t.z+t.speed*DRIVING.motionScale*dt-travel;
  // Sweep both axes and retain the earliest contact within this simulation frame.
  const hitWidth=(VEHICLE.playerWidth+VEHICLE.trafficWidth)*.48,bodyLength=t.length||440;
  const fraction=collisionFraction(oldZ,t.nextZ,oldX,t.x,frameX,playerX,bodyLength,hitWidth);
  if(fraction!==null&&lerp(frameAltitude,rocketAltitude,fraction)<(t.type==='truck'?3.8:t.type==='van'?2.3:1.65)&&(!collision||fraction<collision.fraction))collision={fraction,t};
  if(!t.passed&&oldZ+bodyLength>=180&&t.nextZ+bodyLength<180){t.passed=true;passes++;const gap=Math.abs(t.x-playerX);if(gap<(VEHICLE.playerWidth+VEHICLE.trafficWidth)*.5+.12&&speed>135){combo=comboLife>0?Math.min(12,combo+1):2;comboLife=5;bestCombo=Math.max(bestCombo,combo);let pts=Math.round((speed*.7+100)*combo);score+=pts;announce(gap<.29?'THREAD THE NEEDLE':'CLOSE CALL',`+${pts.toLocaleString()}  /  KEEP IT GOING`);$('combo').hidden=false;tone(660+combo*55,.12,.06);}else{score+=Math.round(speed*.25);}}
 }
 // Commit longitudinal positions together, so following never mixes two simulation instants.
 for(const t of traffic){if(t.nextZ!=null){const f=collision?collision.fraction:1;t.z=lerp(t.frameZ,t.nextZ,f);t.x=lerp(t.frameX,t.x,f);delete t.nextZ;delete t.frameZ;delete t.frameX;}}
  if(collision){const f=collision.fraction;world-=travel*(1-f);distance-=travel*(1-f)/UNITS_PER_METRE/1000;playerX=lerp(frameX,playerX,f);speed=lerp(frameSpeed,speed,f);rocketAltitude=lerp(frameAltitude,rocketAltitude,f);score=frameScore+speed*dt*f*.07;passes=framePasses;combo=frameCombo;bestCombo=frameBestCombo;crash(collision.t,collision.barrier,lateralVelocity);return;}
  if(canTakeExit)takeHighwayExit(nearExit);
 traffic=traffic.filter(t=>t.racer||(t.z>-TRAFFIC_FAR&&t.z<TRAFFIC_FAR+1000));
 particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt*2;});particles=particles.filter(p=>p.life>0);
 updateAudio();updateHud();
}
function updateHud(){
 syncMenu();$('brakeKey').textContent=isRoadster()?'S':'SPACE';
 $('speed').textContent=String(Math.round(speed)).padStart(3,'0');$('gear').textContent=currentCar().electric?'D':String(gearIndex+1);$('score').textContent=String(Math.floor(score)).padStart(6,'0');$('distance').textContent=distance.toFixed(2)+' KM';$('passes').textContent=passes+' PASSES';$('boostFill').style.width=boost+'%';$('boostPercent').textContent=Math.round(boost)+'%';$('boostStatus').textContent=isBike()&&bikePitch>.12?'BOOST WHEELIE / RELEASE TO SETTLE':isRoadster()?(attachment?'FAN GRIP / '+attachment.toUpperCase():liftJets||turnJets||rocketAltitude>0?(liftJets?'LIFT JETS':turnJets?'TURN JETS':boosting?'COLD-GAS THRUST':'DESCENDING / JETS OFF')+' / '+rocketAltitude.toFixed(1)+' M':boosting?'COLD-GAS THRUST':'SPACE ↑ / RELEASE ↓ / ← → BANK / SHIFT THRUST'):boosting?'FULL SEND / HOLD YOUR LINE':boost<1?'EMPTY / RELEASE BOOST TO REFILL':boost<99?'RECHARGING / STAY IN THE FLOW':'READY WHEN YOU ARE';$('comboMult').textContent='×'+combo;$('comboLabel').textContent=combo>=6?'IN THE ZONE':'CLOSE CALL';$('comboTimer').style.width=(comboLife/5*100)+'%';shell.classList.toggle('boosting',boosting);const revs=engineRPM/currentCar().redline;document.querySelectorAll('#revBar i').forEach((e,i)=>e.classList.toggle('lit',speed>0&&i<revs*20));
}
function start(){
  resetDriveEffects();activeRoute=selectedRoute;crashScene=null;shell.classList.remove('crash-camera');canvas.setAttribute('aria-label','Highway with your car and traffic');$('crashShot').hidden=true;$('helpBtn').disabled=false;mode='playing';ended=false;speed=0;throttle=0;rocketAltitude=0;liftJets=false;turnJets=0;roadsterRoll=0;rocketStrafe=0;attachment='';engineRPM=currentCar().idle;gearIndex=0;shiftTime=0;playerX=-.25;cameraX=playerX;world=0;resetRoad();steering=0;elapsed=0;distance=0;score=0;passes=0;combo=1;comboLife=0;bestCombo=1;boost=100;boosting=false;shake=0;impact=0;spawnClock=1;particles=[];keys.clear();seedTraffic();
 shell.classList.add('playing');$('lobby').hidden=true;$('carCaption').hidden=true;$('session').hidden=false;$('pauseBtn').hidden=false;$('pauseModal').hidden=true;$('crashModal').hidden=true;$('helpModal').hidden=true;$('combo').hidden=true;
 setSettingsLocked(true);syncTuning();announce('OWN THE HORIZON',isRoadster()?'W GAS / SPACE ↑ / RELEASE ↓ / ← → BANK':'HOLD W / ↑ OR GAS TO ACCELERATE.',3);startModeRun();updateHud();if(volumeOn)initAudio();shell.focus({preventScroll:true});
}
function saveBest(){const isBest=Math.floor(score)>best;if(isBest){best=Math.floor(score);try{localStorage.setItem('tokyo-slipstream-best',String(best));}catch{}$('best').textContent=String(best).padStart(6,'0');}return isBest;}
function finish(crashed){
 if(ended)return;ended=true;$('crashShot').hidden=true;$('helpBtn').disabled=false;mode='crashed';syncMenu();boosting=false;liftJets=false;turnJets=0;keys.clear();shell.classList.remove('boosting');$('pauseBtn').hidden=true;$('announcement').classList.remove('show');$('combo').hidden=true;
 $('resultTitle').textContent=crashed?'THAT WAS CLOSE.':'NICE NIGHT OUT.';$('resultDesc').textContent=crashed?'A little too close. Find your line and go again.':'The highway is always here for one more run.';$('finalScore').textContent=Math.floor(score).toLocaleString();$('finalDistance').innerHTML=distance.toFixed(2)+' <em>KM</em>';$('finalCombo').textContent='×'+bestCombo;if(!modeResult&&crashed&&gameMode==='track')modeResult={title:'DNF.',desc:`Crashed at ${fmtTime(trackTime)}. The ghost keeps your best clean run.`};if(modeResult){$('resultTitle').textContent=modeResult.title;$('resultDesc').textContent=modeResult.desc;modeResult=null;}{const mh=$('modeHud');if(mh)mh.hidden=true;}$('newBest').hidden=!saveBest();$('crashModal').hidden=false;silenceEngine();setSettingsLocked(false);
 setTimeout(()=>$('retryBtn').focus({preventScroll:true}),100);
}
// Continuous slab intersection: return the first shared overlap on longitudinal/lateral axes.
function collisionFraction(oldZ,nextZ,oldX,nextX,oldPlayerX,nextPlayerX,length,width){
 let entry=0,exit=1;
 for(const [start,end,lo,hi] of [[oldZ,nextZ,180-length,180+VEHICLE.playerLength],[oldX-oldPlayerX,nextX-nextPlayerX,-width,width]]){
  const d=end-start;if(Math.abs(d)<1e-9){if(start<lo||start>hi)return null;continue;}
  const a=(lo-start)/d,b=(hi-start)/d;entry=Math.max(entry,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));if(entry>exit)return null;
 }
 return entry<=1&&exit>=0?clamp(entry,0,1):null;
}
function crash(hit=null,barrier=0,lateral=0){
 if(mode!=='playing')return;
 crashScene=new window.CrashScene({world,x:playerX,speed,lateral,altitude:rocketAltitude,car:currentCar(),model,paint:paints[paint],helmet:paints[helmetPaint],traffic,hit,barrier,roadAt,tunnelAt:position=>{if(routeSettings().landscape!=='tokyo')return false;const station=((position%240000)+240000)%240000;return station>80000&&station<135000;},day:atmosphere().day,wet:atmosphere().wet,grip:atmosphere().grip});
 shell.classList.add('crash-camera');canvas.setAttribute('aria-label','Slow-motion drone camera orbiting the collision');mode='crashing';syncMenu();keys.clear();boosting=false;liftJets=false;turnJets=0;throttle=0;particles=[];shake=0;impact=0;
 shell.classList.remove('boosting');$('pauseBtn').hidden=true;$('combo').hidden=true;$('announcement').classList.remove('show');$('crashModal').hidden=true;$('crashShot').hidden=false;$('helpBtn').disabled=true;
 silenceEngine();tone(48,.65,.18,'sawtooth');tone(180,.20,.06,'triangle');updateHud();shell.focus({preventScroll:true});
}
function garage(){clearModeRun();resetDriveEffects();exitTransition=null;activeRoute=selectedRoute;resetRoad();buildSky();crashScene=null;shell.classList.remove('crash-camera');canvas.setAttribute('aria-label','Highway with your car and traffic');$('crashShot').hidden=true;$('helpBtn').disabled=false;mode='lobby';speed=0;throttle=0;rocketAltitude=0;liftJets=false;turnJets=0;roadsterRoll=0;rocketStrafe=0;attachment='';engineRPM=currentCar().idle;playerX=-.25;cameraX=playerX;steering=0;boost=100;boosting=false;keys.clear();shell.classList.remove('playing','boosting');$('lobby').hidden=false;$('carCaption').hidden=false;$('session').hidden=true;$('pauseBtn').hidden=true;$('pauseModal').hidden=true;$('crashModal').hidden=true;$('combo').hidden=true;$('announcement').classList.remove('show');setSettingsLocked(false);syncTuning();updateHud();seedTraffic(true);silenceEngine();$('startBtn').focus({preventScroll:true});}
function pause(){if(mode==='playing'){throttleHeld=false;kickdownArmed=true;mode='paused';keys.clear();boosting=false;liftJets=false;turnJets=0;setSettingsLocked(true);updateHud();$('pauseModal').hidden=false;silenceEngine();$('resumeBtn').focus({preventScroll:true});}else if(mode==='paused'&&$('helpModal').hidden){resume();}}
function resume(){mode='playing';setSettingsLocked(true);syncMenu();keys.clear();$('pauseModal').hidden=true;if(volumeOn)initAudio();shell.focus({preventScroll:true});}
function setSettingsLocked(locked){document.querySelectorAll('[data-model]').forEach(b=>b.disabled=locked);document.querySelectorAll('.swatch').forEach(b=>{b.disabled=locked;});}
function openHelp(){keys.clear();boosting=false;liftJets=false;turnJets=0;helpWasPlaying=mode==='playing';if(helpWasPlaying){mode='paused';keys.clear();silenceEngine();}$('helpModal').hidden=false;syncMenu();$('gotIt').focus({preventScroll:true});}
function closeHelp(){$('helpModal').hidden=true;if(helpWasPlaying){mode='playing';helpWasPlaying=false;}else if(mode==='paused')$('resumeBtn').focus({preventScroll:true});else $('startBtn').focus({preventScroll:true});syncMenu();}
let audioLoading=null;
function initAudio(){
 if(!volumeOn)return;
 try{
  if(!audio){audio=new(window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});engineGain=audio.createGain();engineGain.gain.value=0;
   const high=audio.createBiquadFilter();high.type='highpass';high.frequency.value=32;
   filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1800;filter.Q.value=.6;
   const body=audio.createBiquadFilter();body.type='peaking';body.frequency.value=145;body.Q.value=.7;body.gain.value=4;
   const compressor=audio.createDynamicsCompressor();compressor.threshold.value=-15;compressor.knee.value=18;compressor.ratio.value=3;compressor.attack.value=.005;compressor.release.value=.15;
   high.connect(body);body.connect(filter);filter.connect(engineGain);engineGain.connect(compressor);masterGain=audio.createGain();masterGain.gain.value=volumeOn?1:0;compressor.connect(masterGain);masterGain.connect(audio.destination);
   audioLoading=audio.audioWorklet.addModule('engine-audio.js').then(()=>{engine=new AudioWorkletNode(audio,'slipstream-engine',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]});engine.connect(high);updateAudio();}).catch(()=>{volumeOn=false;$('soundBtn').setAttribute('aria-label','Engine audio unavailable');});
  }
  if(audio.state==='suspended')audio.resume();updateAudio();
 }catch{volumeOn=false;}
}
function updateAudio(){updateMusic();
 if(!volumeOn||!audio||!engine)return;const t=audio.currentTime;
 engine.parameters.get('rpm').setTargetAtTime(engineRPM,t,.035);engine.parameters.get('load').setTargetAtTime(throttle,t,.045);engine.parameters.get('speed').setTargetAtTime(speed,t,.06);engine.parameters.get('model').setValueAtTime(currentCar().sound,t);engine.parameters.get('shift').setValueAtTime(shiftTime>0?1:0,t);
 engine.parameters.get('rain').setValueAtTime(atmosphere().wet,t);engine.parameters.get('thrust').setValueAtTime(isRoadster()&&(boosting||liftJets||turnJets)?1:0,t);filter.frequency.setTargetAtTime(isBike()?4200+throttle*5000:1100+throttle*3000+engineRPM*.12,t,.08);engineGain.gain.setTargetAtTime(mode==='playing'?.65:mode==='lobby'?.45:0,t,.06);
}
function silenceEngine(){if(audio&&engineGain)engineGain.gain.setTargetAtTime(0,audio.currentTime,.06);}
function tone(freq,duration,gain=.04,type='sine'){if(!volumeOn||!audio)return;const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,audio.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(30,freq*.6),audio.currentTime+duration);g.gain.setValueAtTime(gain,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(g);g.connect(masterGain||audio.destination);o.start();o.stop(audio.currentTime+duration);}
function syncSoundButtons(){
 const label=volumeOn?'Turn sound off':'Turn sound on',icon=volumeOn?'<path d="M11 5 6 9H3v6h3l5 4zM15 8c2 2 2 6 0 8m3-11c4 4 4 10 0 14"/>':'<path d="M11 5 6 9H3v6h3l5 4zM16 9l5 6m0-6-5 6"/>';
 for(const id of ['soundBtn','gameSoundBtn']){$(id).classList.toggle('on',volumeOn);$(id).setAttribute('aria-label',label);$(id).setAttribute('aria-pressed',String(volumeOn));}
 $('soundIcon').innerHTML=icon;$('gameSoundIcon').innerHTML=icon;
}
function toggleSound(){soundChosen=true;volumeOn=!volumeOn;syncSoundButtons();if(masterGain&&audio){const g=masterGain.gain;g.cancelScheduledValues(audio.currentTime);g.setValueAtTime(g.value,audio.currentTime);g.linearRampToValueAtTime(volumeOn?1:0,audio.currentTime+.015);}if(volumeOn)initAudio();else silenceEngine();}
shell.tabIndex=-1;$('skipCrash').onclick=()=>{if(mode==='crashing')finish(true);};$('startBtn').onclick=start;$('retryBtn').onclick=start;$('garageBtn').onclick=garage;$('garageFullscreenBtn').onclick=garage;$('pauseBtn').onclick=pause;$('resumeBtn').onclick=resume;$('exitBtn').onclick=()=>{$('pauseModal').hidden=true;finish(false);};$('helpBtn').onclick=openHelp;$('gotIt').onclick=closeHelp;$('closeHelp').onclick=closeHelp;$('soundBtn').onclick=toggleSound;$('gameSoundBtn').onclick=toggleSound;$('driveTab').onclick=()=>{if(!$('helpModal').hidden)closeHelp();};
const garageSettings=$('garageSettings'),garagePlaceholder=document.createComment('garage settings position');garageSettings.before(garagePlaceholder);
document.addEventListener('fullscreenchange',()=>{if(document.fullscreenElement===shell){shell.append(garageSettings);shell.classList.add('has-fullscreen-garage');}else{garagePlaceholder.after(garageSettings);shell.classList.remove('has-fullscreen-garage');}});
$('gameFullscreenBtn').onclick=$('fullscreenBtn').onclick=async()=>{try{if(!document.fullscreenElement)await shell.requestFullscreen();else await document.exitFullscreen();}catch{announce('FULLSCREEN UNAVAILABLE','YOUR BROWSER MAY RESTRICT FULLSCREEN');}};
$('speedSlider').addEventListener('input',()=>{speedPct=clamp(Number($('speedSlider').value),50,150);syncTuning();saveTuning();});
$('routeSelect').addEventListener('change',()=>selectRoute($('routeSelect').value));
$('modeSelect').addEventListener('change',()=>{gameMode=$('modeSelect').value;try{localStorage.setItem('tokyo-slipstream-mode',gameMode);}catch{}syncTuning();});
$('trackSelect').addEventListener('change',()=>{selectedTrack=$('trackSelect').value;try{localStorage.setItem('tokyo-slipstream-track',selectedTrack);}catch{}syncTuning();});
function setTrafficDensity(value){const before=trafficDensity;trafficDensity=clamp(value,0,100);if(trafficDensity===0)traffic=[];else if(mode==='lobby')seedTraffic(true);else if(trafficDensity<before){const keep=Math.max(1,Math.round(trafficDensity*.18+1));const far=traffic.filter(t=>t.z>2100).sort((a,b)=>a.z-b.z);const remove=new Set(far.slice(Math.max(0,keep-traffic.filter(t=>t.z>=180&&t.z<=2100).length)));traffic=traffic.filter(t=>!remove.has(t));}spawnClock=Math.min(spawnClock,.2);syncTuning();saveTuning();}
 $('trafficSlider').addEventListener('input',()=>setTrafficDensity(Number($('trafficSlider').value)));
$('steeringSlider').addEventListener('input',()=>{steeringSensitivity=clamp(Number($('steeringSlider').value),.5,3);syncTuning();saveTuning();});
document.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>{if(['playing','paused','crashing'].includes(mode))return;model=b.dataset.model;resetDriveEffects();rocketAltitude=0;liftJets=false;turnJets=0;roadsterRoll=0;rocketStrafe=0;attachment='';engineRPM=currentCar().idle;gearIndex=0;try{localStorage.setItem('tokyo-slipstream-model',model);}catch{}syncTuning();});
document.querySelectorAll('[data-camera]').forEach(b=>b.onclick=()=>setCamera(b.dataset.camera));
document.querySelectorAll('[data-drive-side]').forEach(b=>b.onclick=()=>{driveSide=b.dataset.driveSide;syncTuning();saveTuning();if(mode==='playing')shell.focus({preventScroll:true});});
if($('musicBtn')){$('musicBtn').onclick=toggleMusic;$('musicBtn').classList.toggle('muted',!musicOn);}
$('easySetup').onclick=()=>{speedPct=100;syncTuning();saveTuning();setTrafficDensity(25);if(mode==='playing')shell.focus({preventScroll:true});};
document.querySelectorAll('.swatch').forEach(b=>b.onclick=()=>{if(['playing','paused','crashing'].includes(mode))return;paint=b.dataset.color;document.querySelectorAll('.swatch').forEach(e=>{e.classList.toggle('selected',e===b);e.setAttribute('aria-pressed',String(e===b));});try{localStorage.setItem('tokyo-slipstream-paint',paint);}catch{}});
document.querySelectorAll('[data-helmet]').forEach(b=>b.onclick=()=>{if(['playing','paused','crashing'].includes(mode))return;helmetPaint=b.dataset.helmet;document.querySelectorAll('[data-helmet]').forEach(e=>{e.classList.toggle('selected',e===b);e.setAttribute('aria-pressed',String(e===b));});try{localStorage.setItem('tokyo-slipstream-helmet',helmetPaint);}catch{}});
document.querySelectorAll('[data-key]').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);if(mode==='playing'||(mode==='lobby'&&b.dataset.key==='KeyW'&&$('helpModal').hidden)){keys.add(b.dataset.key);if(mode==='lobby')wakeGarageAudio();}});const clear=e=>{e.preventDefault();keys.delete(b.dataset.key);};b.addEventListener('pointerup',clear);b.addEventListener('pointercancel',clear);b.addEventListener('lostpointercapture',()=>keys.delete(b.dataset.key));});
 $('weatherSelect').addEventListener('change',()=>{weather=$('weatherSelect').value;try{localStorage.setItem('tokyo-slipstream-weather',weather);}catch{}buildSky();syncTuning();});
$('aeroSelect').addEventListener('change',()=>{aeroMode=$('aeroSelect').value;try{localStorage.setItem('tokyo-slipstream-aero',aeroMode);}catch{}syncTuning();});
const gameKeys=['KeyQ','KeyE','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','ShiftLeft','ShiftRight','KeyW','KeyA','KeyS','KeyD'];
window.addEventListener('keydown',e=>{
 if(e.code==='Escape'&&document.fullscreenElement){e.preventDefault();document.exitFullscreen();return;}
 if(e.code==='KeyM'){e.preventDefault();if(!e.repeat)toggleSound();return;}
 const form=e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement;if(form&&e.code!=='Escape'){if(e.target.type==='range'&&mode==='playing'&&['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','Space','KeyC','KeyP'].includes(e.code))shell.focus({preventScroll:true});else return;}
 if(gameKeys.includes(e.code)&&mode==='playing'){e.preventDefault();keys.add(e.code);}
 if(mode==='lobby'&&$('helpModal').hidden&&['KeyW','ArrowUp'].includes(e.code)){e.preventDefault();keys.add(e.code);if(!e.repeat)wakeGarageAudio();}
 if(e.repeat)return;
 if(mode==='crashing'){if(['Enter','Escape','KeyP'].includes(e.code)){e.preventDefault();finish(true);}return;}
 if(e.code==='KeyT'&&isRoadster()){e.preventDefault();aeroMode=['road','grip','drag'][(['road','grip','drag'].indexOf(aeroMode)+1)%3];syncTuning();}
 if(e.code==='KeyP'||e.code==='Escape'){e.preventDefault();if(!$('helpModal').hidden)closeHelp();else pause();}
 if(e.code==='KeyN'){e.preventDefault();toggleMusic();}
 if(e.code==='KeyC'){e.preventDefault();setCamera(CAMERA_VIEWS[(CAMERA_VIEWS.indexOf(camera)+1)%CAMERA_VIEWS.length]);}
 if(e.code==='Enter'&&!['BUTTON','A'].includes(e.target.tagName)){if(mode==='lobby'||mode==='crashed')start();else if(mode==='paused'&&$('helpModal').hidden)resume();}
});window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();if(mode==='playing')pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();if(mode==='playing')pause();}});
// Keep keyboard focus inside dialogs and let every action work with Enter.
document.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const modal=[...document.querySelectorAll('.modal-shade')].find(x=>!x.hidden);if(!modal)return;const items=[...modal.querySelectorAll('button:not(:disabled)')];if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus();}});
function updateClock(){try{$('tokyoTime').textContent=new Intl.DateTimeFormat('en-GB',{timeZone:routeSettings().timeZone,hour:'2-digit',minute:'2-digit'}).format(new Date());}catch{}}
new ResizeObserver(resize).observe(canvas);resize();resetRoad();syncTuning();seedTraffic(true);updateClock();setInterval(updateClock,60000);
let last=performance.now(),simulationLag=0;function frame(now){simulationLag+=clamp((now-last)/1000,0,.2);last=now;while(simulationLag>=1/60){update(1/60);simulationLag-=1/60;}draw();requestAnimationFrame(frame);}requestAnimationFrame(frame);
})();
