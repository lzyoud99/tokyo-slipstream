'use strict';
(() => {
const $ = id => document.getElementById(id);
const canvas = $('road');let ctx = canvas.getContext('2d', {alpha:false});// let: the mirrors briefly point it at their own small buffers
const shell = $('gameShell'), keys = new Set();
const analogTouchKeys = new Set();
const clamp = (n,a,b)=>Math.max(a,Math.min(b,n)), lerp=(a,b,t)=>a+(b-a)*t;
const rand=(a,b)=>a+Math.random()*(b-a), lanes=[-.75,-.25,.25,.75];
// One world metre is 120 units: lane and body dimensions share the speed/distance scale.
const UNITS_PER_METRE=120;
const ROAD_BARRIER={inner:1.12,outer:1.17,height:46};
const EXIT_SPLIT_LEAD=40000,EXIT_SPLIT_RAMP=.075,EXIT_MERGE_CLEARANCE=220000,EXIT_BRANCH_DISTANCE=70000,EXIT_LOOP_DISTANCE=180000,EXIT_LOOP_START=.42,EXIT_LOOP_END=.69,EXIT_LANE_INNER=.31,EXIT_LANE_OUTER_START=.34,EXIT_LANE_OUTER_END=.64;
const DRIVING={motionScale:UNITS_PER_METRE/3.6,trafficMax:142};
const TRAFFIC_FAR=150000;let RENDER_FAR=130000;/* shortened in the high chase view (see draw) */
// Base engine power: Porsche Newsroom 2020 Turbo S premiere; Ford 2020 Mustang technical specifications.
const CARS={
 porsche:{name:'Porsche 911 Turbo S',caption:'PORSCHE 911',trim:'TURBO S / 992',length:544,mass:1640,power:478000,drag:.68,traction:10.65,brake:12,stockTop:330,idle:850,redline:7200,cylinders:6,sound:0,width:.29,short:'911',gears:[67,110,158,207,260,318,390,475]},
 mustang:{name:'Cammed Mustang GT500',caption:'MUSTANG GT500',trim:'CAMMED / SUPERCHARGED V8',length:580,mass:1900,power:567000,drag:.79,traction:8.6,brake:11.4,stockTop:310,idle:950,redline:7500,cylinders:8,sound:1,width:.29,short:'GT500',gears:[74,116,164,213,268,330,430]},
 roadster:{name:'Tesla Roadster Rocket',caption:'TESLA ROADSTER',trim:'ROCKET / THRUST / FAN GRIP',length:570,width:.30,mass:1850,power:1100000,drag:.53,traction:17.5,brake:13,stockTop:430,idle:0,redline:18000,cylinders:0,sound:5,electric:true,short:'ROCKET',gears:[650]},
 ninja:{name:'Kawasaki Ninja H2',caption:'KAWASAKI NINJA H2',trim:'SUPERCHARGED / INLINE FOUR',length:250,width:.116,mass:318,power:179000,drag:.34,traction:10.8,brake:11.5,stockTop:330,idle:1400,redline:14000,cylinders:4,sound:4,bike:true,short:'H2',gears:[132,177,220,261,306,370]},
 corvette:{name:'C8 Corvette Stingray',caption:'CORVETTE C8',trim:'STINGRAY Z51 / MID-ENGINE V8',length:556,width:.30,mass:1530,power:369000,drag:.65,traction:10.1,brake:12.1,stockTop:312,idle:800,redline:6500,cylinders:8,sound:2,short:'C8',gears:[71,112,158,205,256,311,375,442]},
 amg:{name:'Mercedes-AMG GT 63 PRO',caption:'MERCEDES-AMG GT',trim:'GT 63 PRO / BITURBO V8 / AWD',length:567,width:.298,mass:1960,power:430000,drag:.68,traction:9.4,brake:12,stockTop:315,idle:800,redline:7200,cylinders:8,sound:3,short:'AMG',gears:[62,97,137,177,220,264,308,355,415]},
 // Combined hybrid output and high-revving V12; mass/drag and gearing are gameplay tuning.
 gtr:{name:'Nissan GT-R Nismo',caption:'NISSAN GT-R',trim:'NISMO / TWIN-TURBO V6 / AWD',length:565,width:.30,mass:1800,power:441000,drag:.72,traction:11.2,brake:12.3,stockTop:315,idle:800,redline:7100,cylinders:6,sound:0,short:'GT-R',gears:[62,103,149,196,250,315],art:true},
 supra:{name:'Toyota GR Supra',caption:'TOYOTA SUPRA',trim:'GR / INLINE SIX TURBO / RWD',length:526,width:.29,mass:1620,power:285000,drag:.62,traction:9.0,brake:11.6,stockTop:263,idle:750,redline:7000,cylinders:6,sound:0,short:'SUPRA',gears:[55,88,124,160,196,230,263,300],art:true},
 civic:{name:'Honda Civic Type R',caption:'CIVIC TYPE R',trim:'FL5 / 2.0 VTEC TURBO / FWD',length:551,width:.29,mass:1500,power:235000,drag:.66,traction:8.0,brake:11.8,stockTop:275,idle:850,redline:7000,cylinders:4,sound:4,short:'TYPE R',gears:[58,94,135,176,222,275],art:true},
 rsq8:{name:'Audi RS Q8',caption:'AUDI RS Q8',trim:'PERFORMANCE / V8 SUV / AWD',length:599,width:.305,mass:2180,power:463000,drag:.80,traction:10.6,brake:11.9,stockTop:305,idle:750,redline:6800,cylinders:8,sound:3,short:'RS Q8',gears:[55,92,132,170,210,250,290,330],art:true},
 g63:{name:'Mercedes-AMG G 63',caption:'AMG G 63',trim:'BITURBO V8 / 4MATIC / SUV',length:584,width:.31,mass:2640,power:430000,drag:1.30,traction:8.0,brake:9.6,stockTop:220,idle:700,redline:6500,cylinders:8,sound:2,short:'G 63',gears:[45,72,100,128,152,174,195,212,225],art:true},
 raptor:{name:'Ford F-150 Raptor R',caption:'F-150 RAPTOR R',trim:'SUPERCHARGED V8 / OFF-ROAD PICKUP',length:660,width:.32,mass:2960,power:537000,drag:1.45,traction:7.4,brake:9.0,stockTop:180,idle:700,redline:6500,cylinders:8,sound:1,short:'RAPTOR',gears:[40,62,85,105,123,140,155,168,180,195],art:true},
 chiron:{name:'Bugatti Chiron Super Sport',caption:'BUGATTI CHIRON',trim:'SUPER SPORT / QUAD-TURBO W16',length:545,width:.31,mass:2070,power:1176000,drag:.74,traction:13.5,brake:13.5,stockTop:440,idle:950,redline:6900,cylinders:12,sound:6,short:'CHIRON',gears:[110,165,225,285,345,400,450],art:true},
 miata:{name:'Mazda MX-5 Miata',caption:'MAZDA MX-5',trim:'NA / POP-UP HEADLIGHTS / RWD',length:470,width:.27,mass:1140,power:135000,drag:.55,traction:8.3,brake:11.0,stockTop:220,idle:800,redline:7500,cylinders:4,sound:4,short:'MX-5',gears:[50,84,120,155,190,225],art:true},
 panigale:{name:'Ducati Panigale V4 R',caption:'DUCATI PANIGALE',trim:'V4 R / DESMOSEDICI STRADALE',length:255,width:.112,mass:290,power:177000,drag:.36,traction:10.9,brake:11.8,stockTop:320,idle:1300,redline:16000,cylinders:4,sound:4,bike:true,style:'sport',short:'V4 R',gears:[120,165,210,252,290,335],art:true},
 fatboy:{name:'Harley-Davidson Fat Boy',caption:'HARLEY FAT BOY',trim:'MILWAUKEE-EIGHT 114 / CRUISER',length:288,width:.13,mass:410,power:70000,drag:.62,traction:6.5,brake:8.2,stockTop:180,idle:900,redline:5500,cylinders:8,sound:1,bike:true,style:'cruiser',short:'FAT BOY',gears:[55,85,112,138,162,185],art:true},
 vespa:{name:'Vespa GTS 310',caption:'VESPA GTS',trim:'SUPER SPORT 310 / SCOOTER',length:234,width:.11,mass:245,power:18000,drag:.45,traction:4.5,brake:7.5,stockTop:129,idle:1600,redline:8500,cylinders:4,sound:4,bike:true,style:'scooter',short:'VESPA',gears:[135],art:true},
 jesko:{name:'Koenigsegg Jesko Absolut',caption:'KOENIGSEGG JESKO',trim:'ABSOLUT / 5.0 TWIN-TURBO V8 / 1,600 HP (E85)',length:552,width:.31,mass:1470,power:1193000,drag:.52,traction:12.5,brake:13.2,stockTop:531,idle:900,redline:8500,cylinders:8,sound:2,short:'JESKO',gears:[92,138,186,238,292,348,405,465,531],art:true},
 zonda:{name:'Pagani Zonda F',caption:'PAGANI ZONDA F',trim:'7.3 AMG V12 / 602 HP / 6-SPEED',length:532,width:.31,mass:1330,power:443000,drag:.74,traction:8.4,brake:12.8,stockTop:345,idle:900,redline:7500,cylinders:12,sound:6,short:'ZONDA',gears:[90,140,190,245,295,345],art:true},
 revuelto:{name:'Lamborghini Revuelto',caption:'LAMBORGHINI REVUELTO',trim:'V12 HYBRID / AWD',length:594,width:.305,mass:1870,power:747000,drag:.67,traction:12.1,brake:12.8,stockTop:355,idle:900,redline:9500,cylinders:12,sound:6,short:'REVUELTO',gears:[79,126,179,231,281,335,394,465]}
};
// Reference geometry controls both visible dimensions and collision boundaries.
CARS.hellcat={...CARS.mustang,name:'Dodge Challenger SRT Hellcat',caption:'CHALLENGER HELLCAT',trim:'SRT / SUPERCHARGED HEMI V8',mass:2010,power:527000,stockTop:320,short:'HELLCAT',art:true};
CARS.batmobile={...CARS.mustang,name:'Batmobile · The Batman (2022)',caption:'BATMOBILE',trim:'GOTHAM / REAR ENGINE',mass:2000,stockTop:320,short:'BATMOBILE',art:true};
for(const [id,shape] of Object.entries(VehicleModels.configs)){if(CARS[id]){CARS[id].length=shape.l*120;CARS[id].width=shape.w*120/800;}}

// A compact highway network: the three garage starts connect to additional roads at marked exits.
const ROUTES={
 tokyo:{selectable:true,title:'Wangan Horizon run',badge:'湾岸線',code:'B',region:'JAPAN / TOKYO EXPRESSWAY',blurb:'Your car. Endless highway.<br>Find your line through the Tokyo roads.',zone:'TOKYO',timeZone:'Asia/Tokyo',landscape:'tokyo',roadSeed:1201,turnMin:650,turnMax:1100,bendMin:50000,bendMax:82000,connections:[{label:'K1 YOKOHANE / HANEDA',to:'k1',side:1},{label:'C1 INNER CIRCULAR',to:'c1',side:-1},{label:'SHIBUYA / SURFACE STREETS',to:'shibuya',side:1}]},
 'i95-miami':{selectable:true,title:'I-95 / Miami',badge:'MIAMI',code:'95',region:'FLORIDA / MIAMI',blurb:'South Florida from the streets.<br>Take I-95 through the Miami skyline and its maze of interchanges.',zone:'MIAMI',timeZone:'America/New_York',landscape:'miami',roadSeed:9501,turnMin:700,turnMax:1250,bendMin:30000,bendMax:55000,connections:[{label:'I-595 WEST / I-75',to:'i595',side:1},{label:'BRICKELL AVE / DOWNTOWN',to:'brickell',side:-1},{label:'S BAYSHORE DR / COCONUT GROVE',to:'bayshore',side:1},{label:"FLORIDA'S TURNPIKE NORTH",to:'turnpike',side:-1},{label:'SR 826 / PALMETTO NORTH',to:'palmetto',side:1}]},
 'i95-west-palm':{selectable:true,title:'I-95 / West Palm Beach',badge:'WEST PALM',code:'95',region:'FLORIDA / PALM BEACH COUNTY',blurb:'Palm Beach County to the horizon.<br>Follow I-95 past the coast.',zone:'WEST PALM BEACH',timeZone:'America/New_York',landscape:'west-palm',roadSeed:9542,turnMin:500,turnMax:1000,bendMin:42000,bendMax:76000,connections:[{label:"FLORIDA'S TURNPIKE SOUTH",to:'turnpike',side:1},{label:'SR 710 WEST / I-75',to:'i75',side:-1},{label:'I-95 SOUTH / MIAMI',to:'i95-miami',side:1}]},
 i595:{title:'I-595 WEST / EVERGLADES',badge:'I-595',code:'W',region:'FLORIDA / BROWARD COUNTY',blurb:'Across the western edge of Broward County.',zone:'FORT LAUDERDALE',timeZone:'America/New_York',landscape:'everglades',roadSeed:5951,turnMin:750,turnMax:1400,bendMin:37000,bendMax:65000,connections:[{label:'I-75 NORTH / ALLIGATOR ALLEY',to:'i75',side:1},{label:'I-95 EAST / FORT LAUDERDALE',to:'i95-miami',side:-1}]},
 i75:{title:'I-75 / ALLIGATOR ALLEY',badge:'I-75',code:'W',region:'FLORIDA / EVERGLADES',blurb:'Open sky, long bridges, and the Everglades.',zone:'EVERGLADES',timeZone:'America/New_York',landscape:'everglades',roadSeed:7501,turnMin:700,turnMax:1350,bendMin:39000,bendMax:70000,connections:[{label:'I-595 EAST / FORT LAUDERDALE',to:'i595',side:-1},{label:'FLORIDA CITY / TURNPIKE',to:'turnpike',side:1}]},
 turnpike:{title:"FLORIDA'S TURNPIKE",badge:'FL TPKE',code:'FL',region:'FLORIDA / TURNPIKE',blurb:'The inland line between Miami and Palm Beach.',zone:'SOUTH FLORIDA',timeZone:'America/New_York',landscape:'west-palm',roadSeed:2701,turnMin:650,turnMax:1250,bendMin:36000,bendMax:65000,connections:[{label:'I-95 NORTH / WEST PALM BEACH',to:'i95-west-palm',side:1},{label:'I-95 SOUTH / MIAMI',to:'i95-miami',side:-1},{label:'I-595 WEST / I-75',to:'i595',side:1}]},
 palmetto:{title:'SR 826 / PALMETTO EXPRESSWAY',badge:'SR 826',code:'N',region:'FLORIDA / MIAMI-DADE',blurb:'A fast loop through northwest Miami-Dade.',zone:'MIAMI',timeZone:'America/New_York',landscape:'miami',roadSeed:8261,turnMin:850,turnMax:1500,bendMin:30000,bendMax:60000,connections:[{label:'SR 836 EAST / AIRPORT',to:'i95-miami',side:-1},{label:'FLORIDA TURNPIKE NORTH',to:'turnpike',side:1}]},
 k1:{title:'K1 YOKOHANE LINE',badge:'K1',code:'K1',region:'JAPAN / YOKOHANE ROUTE',blurb:'Leave the bay and follow the Yokohane line.',zone:'TOKYO',timeZone:'Asia/Tokyo',landscape:'tokyo',roadSeed:1001,turnMin:1000,turnMax:1800,bendMin:48000,bendMax:82000,connections:[{label:'WANGAN LINE / HANEDA',to:'tokyo',side:-1},{label:'C1 INNER CIRCULAR',to:'c1',side:1}]},
shibuya:{selectable:true,title:'SHIBUYA / SURFACE STREETS',badge:'渋谷',code:'S',region:'JAPAN / TOKYO STREETS',blurb:'Down the ramp into the neon.<br>Shibuya avenues under the towers.',zone:'TOKYO',timeZone:'Asia/Tokyo',landscape:'tokyo',street:true,roadSeed:1301,turnMin:1500,turnMax:2300,bendMin:26000,bendMax:34000,connections:[{label:'SHUTO 3 / C1 INNER CIRCULAR',to:'c1',side:1},{label:'WANGAN LINE / BAYSHORE',to:'tokyo',side:-1}]},
 bayshore:{selectable:true,title:'SOUTH BAYSHORE DRIVE',badge:'BAYSHORE',code:'BAY',region:'FLORIDA / COCONUT GROVE TO BRICKELL',blurb:'Up Biscayne Bay from Coconut Grove.<br>A shaded boulevard of banyans, palms and bayfront condos to Brickell.',zone:'MIAMI',timeZone:'America/New_York',landscape:'miami',street:true,scene:'bayshore',roadSeed:3071,turnMin:1500,turnMax:2300,bendMin:26000,bendMax:34000,connections:[]},
 brickell:{selectable:true,title:'BRICKELL / DOWNTOWN STREETS',badge:'BRICKELL',code:'MIA',region:'FLORIDA / MIAMI STREETS',blurb:'Off the interstate and into Miami.<br>Brickell Avenue between the towers.',zone:'MIAMI',timeZone:'America/New_York',landscape:'miami',street:true,roadSeed:3051,turnMin:1500,turnMax:2300,bendMin:26000,bendMax:34000,connections:[{label:'I-95 NORTH / FORT LAUDERDALE',to:'i95-miami',side:1},{label:'S BAYSHORE DR / COCONUT GROVE',to:'bayshore',side:1},{label:'SR 836 WEST / AIRPORT',to:'palmetto',side:-1}]},
 c1:{title:'C1 INNER CIRCULAR',city:true,badge:'C1',code:'C1',region:'JAPAN / SHUTO EXPRESSWAY',blurb:'A tight loop beneath the Tokyo towers.',zone:'TOKYO',timeZone:'Asia/Tokyo',landscape:'tokyo',roadSeed:1002,turnMin:1250,turnMax:2100,bendMin:36000,bendMax:68000,connections:[{label:'WANGAN LINE / BAYSHORE',to:'tokyo',side:1},{label:'SHIBUYA EXIT / STREETS',to:'shibuya',side:-1},{label:'K1 YOKOHANE / HANEDA',to:'k1',side:-1}]}
};
let selectedRoute='tokyo',activeRoute='tokyo';
try{const savedRoute=localStorage.getItem('tokyo-slipstream-route');if(ROUTES[savedRoute]?.selectable)selectedRoute=savedRoute;}catch{}
activeRoute=selectedRoute;
const VEHICLE={playerWidth:.29,trafficWidth:.29,playerLength:544,roadHalf:800,playerRear:180};
const playerFront=()=>VEHICLE.playerRear+VEHICLE.playerLength;
let model='porsche',cameraX=-.25,throttle=0,engineRPM=850,gearIndex=0,shiftTime=0,throttleHeld=false,kickdownArmed=false,kickdownPull=false,bikePitch=0,roadSegments=[],roadSeed=1,roadRandom=null,roadPlan=null,exitEvents=[],nextExitWorld=0,exitIndex=0,exitTransition=null,exitSteeringIntent=-1;
const currentCar=()=>{const c=CARS[model];if(!specialEdition())return c;const m=VehicleModels.get(model,paints[paint]?.[0],true);return {...c,name:m.name,caption:m.name,trim:m.edition.name,length:m.l*120,width:m.w*120/800};};
let vehicleEditions={};try{vehicleEditions=JSON.parse(localStorage.getItem('tokyo-slipstream-editions')||'{}');if(!vehicleEditions||typeof vehicleEditions!=='object')vehicleEditions={};}catch{}
const specialEdition=(id=model)=>vehicleEditions[id]==='special'&&!!VehicleModels.editions[id];
function syncSwatches(){const sp=specialEdition(),ed=VehicleModels.editions[model];document.querySelectorAll('.swatch').forEach(e=>{const on=e.dataset.color==='special'?sp:!sp&&e.dataset.color===paint;e.classList.toggle('selected',on);e.setAttribute('aria-pressed',String(on));if(e.dataset.color==='special'){e.hidden=!ed;e.title=ed?'Special: '+ed.name:'';e.setAttribute('aria-label',ed?'Special edition: '+ed.name:'Special edition');}});}
function syncEdition(){syncSwatches();const choice=$('vehicleEdition'),ed=VehicleModels.editions[model];choice.innerHTML='<option value="standard">Standard paint</option>'+(ed?'<option value="special">'+ed.name+'</option>':'');choice.value=specialEdition()?'special':'standard';choice.disabled=!ed;}
$('vehicleEdition').addEventListener('change',e=>{vehicleEditions[model]=e.target.value;try{localStorage.setItem('tokyo-slipstream-editions',JSON.stringify(vehicleEditions));}catch{}syncTuning();});

// Display units: everything is simulated in km/h; only readouts convert.
let units='kmh',lookYaw=0,lookDrag=0;try{if(localStorage.getItem('tokyo-slipstream-units')==='mph')units='mph';}catch{}
function toU(kmh){return units==='mph'?kmh*.621371:kmh;}
function dispSpeed(){return Math.round(toU(speed));}
function SPU(){return units==='mph'?'MPH':'KM/H';}
function dispDist(km){return units==='mph'?(km*.621371).toFixed(2)+' MI':km.toFixed(2)+' KM';}
function setUnits(u){units=u==='mph'?'mph':'kmh';try{localStorage.setItem('tokyo-slipstream-units',units);}catch{}syncTuning();updateHud();}
const WEATHERS={sunset:{label:'Sunset',icon:'☀',temperature:'28°C',grip:1,wet:0,fog:0,day:true,snow:0,sunset:true},night:{label:'Clear night',icon:'☾',temperature:'23°C',grip:1,wet:0,fog:0,day:false,snow:0},day:{label:'Clear day',icon:'☀',temperature:'26°C',grip:1,wet:0,fog:0,day:true,snow:0},rain:{label:'Rain',icon:'☂',temperature:'18°C',grip:.78,wet:.65,fog:.10,day:false,snow:0},storm:{label:'Storm',icon:'ϟ',temperature:'16°C',grip:.64,wet:1,fog:.26,day:false,snow:0},fog:{label:'Dense fog',icon:'≋',temperature:'12°C',grip:.88,wet:.12,fog:.83,day:false,snow:0},snow:{label:'Snow',icon:'❄',temperature:'−2°C',grip:.50,wet:.18,fog:.34,day:false,snow:1}};
/* Developer-mode switches (session only): acceleration multiplier, no-clip, autosteer. */
const devOpt={accel:1,noclip:false,autosteer:false,roadlock:false,hide:{trees:false,buildings:false,ground:false,traffic:false,sky:false,blur:false}};let autoLane=null,autoBrake=false,autoGas=true,autoBoost=false;
let weather='sunset',aeroMode='grip',rocketAltitude=0,liftJets=false,turnJets=0,roadsterRoll=0,rocketStrafe=0,attachment='',roofBonusClock=0,roofBonusTotal=0,steeringSensitivity=10,brakeForce=1,renderDist=1,easySteer=false,steerRamp=-3,steerHold=0,gfxSetting='auto',weatherClock=0;
const atmosphere=()=>WEATHERS[weather];
const isRoadster=()=>model==='roadster';
const isBike=()=>!!currentCar().bike;
function inTunnel(z=0){if(onSpeedway())return false;if(routeSettings().landscape!=='tokyo')return false;const station=((world+z)%720000+720000)%720000;return station>560000&&station<615000;}

const paints={silver:['#c8d3d2','#849797','#455a61'],lime:['#c4ef6a','#799c3e','#3e5c2a'],blue:['#75a7c6','#40758e','#254958'],red:['#dc655a','#a13e3d','#5f2b31'],yellow:['#ffe476','#e9b72c','#986516'],purple:['#c09aef','#864ac7','#442568'],black:['#0d0e10','#070809','#020304'],navy:['#2c4a7a','#1b2f52','#0d1830']};
let W=1400,H=750,DPR=1,mode='lobby',speed=0,playerX=-.25,steering=0,world=0,elapsed=0,simTime=0,boost=100,score=0,distance=0,passes=0,combo=1,comboLife=0,bestCombo=1;
let traffic=[],spawnClock=0,particles=[],topSpeed=320,speedPct=100,trafficDensity=25,camera='normal',driveSide='left',paint='silver',helmetPaint='lime',shake=0,impact=0,helpWasPlaying=false,ended=false,crashScene=null;
let loopCameraCache=null,loopCameraCacheWorld=NaN,loopCameraCacheExit=null;
let best=0,volumeOn=false,soundChosen=false,audio=null,engine=null,engineGain=null,masterGain=null,filter=null,lastAudio=0,noticeTime=0,noticeText='',boosting=false;
try{best=Number(localStorage.getItem('tokyo-slipstream-best')||0);paint=localStorage.getItem('tokyo-slipstream-paint')||'silver';if(!paints[paint])paint='silver';helmetPaint=localStorage.getItem('tokyo-slipstream-helmet')||'lime';if(!paints[helmetPaint])helmetPaint='lime';}catch{}
// Secret: the Batmobile stays hidden until "bat" is typed three times in a row, on every page load (never saved).
let batUnlocked=false;try{localStorage.removeItem('tokyo-slipstream-bat');}catch{}
try{let m=localStorage.getItem('tokyo-slipstream-model');if(m==='rs6')m='rsq8';if(m==='batmobile'&&!batUnlocked)m='porsche';/* bikes still being built for v110 are hidden */if(['panigale','fatboy','vespa'].includes(m))m='porsche';if(CARS[m])model=m;}catch{}
try{const saved=JSON.parse(localStorage.getItem('tokyo-slipstream-tuning')||'{}');if(saved.geometryVersion===2){if(Number.isFinite(saved.speedPct))speedPct=clamp(Math.round(saved.speedPct/5)*5,50,150);if(Number.isFinite(saved.trafficDensity))trafficDensity=clamp(Math.round(saved.trafficDensity),0,100);}if(Number.isFinite(saved.steeringSensitivity))steeringSensitivity=clamp(saved.steeringSensitivity,1,100);if(typeof saved.easySteer==='boolean')easySteer=saved.easySteer;if(Number.isFinite(saved.renderDist))renderDist=clamp(saved.renderDist,.4,1.5);if(Number.isFinite(saved.steerRamp))steerRamp=clamp(saved.steerRamp,-9,1);if(Number.isFinite(saved.brakeForce))brakeForce=clamp(saved.brakeForce,.4,2.5);if(['auto','0','1','2'].includes(String(saved.gfx)))gfxSetting=String(saved.gfx);if(CAMERA_VIEWS.includes(saved.camera))camera=saved.camera;if(['left','right'].includes(saved.driveSide))driveSide=saved.driveSide;}catch{}
try{const w=localStorage.getItem('tokyo-slipstream-weather');if(WEATHERS[w])weather=w;const a=localStorage.getItem('tokyo-slipstream-aero');if(['road','grip','drag'].includes(a))aeroMode=a;}catch{}
const CAMERA_VIEWS=['normal','far','low','cockpit','bird'];
const CHASE_CAMS={police:{dist:1900,height:420,horizon:.26},normal:{dist:700,height:300,horizon:.30},far:{dist:1500,height:660,horizon:.24},low:{dist:430,height:118,horizon:.40}};
function chaseCam(){if(mode==='lobby')return CHASE_CAMS.normal;if(camera==='normal'&&typeof gameMode!=='undefined'&&gameMode==='police')return CHASE_CAMS.police;return CHASE_CAMS[camera]||CHASE_CAMS.normal;}
function activeView(){return mode==='lobby'?'normal':camera==='hood'?'cockpit':camera==='far'||camera==='low'?'normal':camera;}
function saveTuning(){try{localStorage.setItem('tokyo-slipstream-tuning',JSON.stringify({topSpeed,speedPct,trafficDensity,camera,driveSide,steeringSensitivity,steerRamp,brakeForce,renderDist,easySteer,gfx:gfxSetting,geometryVersion:2}));}catch{}}
function routeSettings(){return ROUTES[activeRoute]||ROUTES.tokyo;}
function syncRouteUI(){const r=routeSettings();$('routeBadgeName').textContent=r.badge;$('routeBadgeCode').textContent=r.code;$('routeRegion').textContent=r.region;$('routeTitle').textContent=r.title;$('routeBlurb').innerHTML=r.blurb;$('zoneLabel').textContent=r.zone;$('routeSelect').value=selectedRoute;$('routeSelect').disabled=mode!=='lobby';if(typeof trackActive!=='undefined'&&onSpeedway()){const t=TRACKS[selectedTrack];$('routeBadgeName').textContent='OVAL';$('routeBadgeCode').textContent='NS';$('routeRegion').textContent='STOCK CAR SERIES / '+t.laps+' LAPS';$('routeTitle').textContent=t.name;}}
function selectRoute(id){if(!ROUTES[id]?.selectable||mode!=='lobby')return;selectedRoute=id;activeRoute=id;try{localStorage.setItem('tokyo-slipstream-route',id);}catch{}resetRoad(Math.floor(Math.random()*0x7fffffff));buildSky();syncTuning();}
function takeHighwayExit(exit){if(exitTransition||!ROUTES[exit.destination])return;if(gameMode==='police'&&heat>0){const bonus=heat*3000;score+=bonus;bustTimer=0;setTimeout(()=>announce('THEY FOLLOWED YOU OFF',`+${bonus.toLocaleString()} / STILL WANTED`,2.5),3200);}exitTransition={...exit,startX:playerX,distance:exitDist(exit)};loopCameraCacheWorld=NaN;traffic=[];spawnClock=Infinity;particles=[];announce(exit.turn?'TURN '+(exit.side>0?'RIGHT':'LEFT'):exit.loop?'TAKE THE LOOP RAMP':'EXIT RAMP',exit.label+(exit.turn?'':' / FOLLOW THE RAMP'),3);}
function finishHighwayExit(){if(!exitTransition)return;const destination=ROUTES[exitTransition.destination];if(!destination){exitTransition=null;return;}const mergeSide=exitTransition.side;activeRoute=exitTransition.destination;exitTransition=null;playerX=mergeSide*.75;cameraX=playerX;steering=0;carHeading=0;yawRate=0;roadAnglePrev=null;/* join the new road pointing straight down its lane */traffic=[];spawnClock=5;particles=[];resetRoad((Math.floor(Math.random()*0x7fffffff)^destination.roadSeed)>>>0);buildSky();syncRouteUI();announce(destination.street?'NOW ON':'RAMP MERGED',destination.title+' / '+(mergeSide>0?'RIGHT':'LEFT')+' LANE',2.4);}
function syncMenu(){if(shell.dataset.mode!==mode){shell.dataset.mode=mode;$('garageSettings').hidden=mode!=='lobby'&&mode!=='paused';$('rocketControls').hidden=!isRoadster()||mode!=='playing';}garageSettings.classList.toggle('pause-menu',mode==='paused');}
function syncModeUI(){const ms=$('modeSelect'),ts=$('trackSelect');if(!ms)return;ms.value=gameMode;$('trackSetting').hidden=gameMode!=='track';
 ts.innerHTML=Object.entries(TRACKS).map(([id,t])=>{let b=null;try{b=JSON.parse(localStorage.getItem('tokyo-slipstream-oval:'+id)||'null');}catch{}return `<option value="${id}">${t.name} · ${t.laps} laps × ${(t.lap/1609.34).toFixed(2)} mi${b?' · best '+fmtTime(b.time):''}</option>`;}).join('');ts.value=selectedTrack;
 $('startBtn').firstChild.textContent=gameMode==='track'?'START RACE ':gameMode==='police'?'START CHASE ':'LET’S DRIVE ';}
function syncTuning(){try{document.documentElement.classList.toggle('loc-miami',routeSettings().landscape!=='tokyo');}catch{}
 syncEdition();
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
 $('speedSlider').value=String(speedPct);$('speedSlider').style.setProperty('--range-fill',(speedPct-50)+'%');$('speedSlider').setAttribute('aria-valuetext',Math.round(speedPct)+' percent, '+Math.round(toU(topSpeed))+' '+SPU());$('speedSettingValue').innerHTML=Math.round(speedPct)+'% <small>· '+Math.round(toU(topSpeed))+' '+SPU()+'</small>';document.querySelectorAll('[data-units]').forEach(b=>{b.classList.toggle('selected',b.dataset.units===units);b.setAttribute('aria-pressed',String(b.dataset.units===units));});
 $('trafficSlider').value=String(trafficDensity);$('trafficWarn')?.classList.toggle('show',trafficDensity>=75);$('trafficSlider').style.setProperty('--range-fill',trafficDensity+'%');const label=trafficDensity===0?'EMPTY':trafficDensity<31?'LIGHT':trafficDensity<71?'FLOW':'HEAVY';$('trafficSlider').setAttribute('aria-valuetext',trafficDensity+' percent, '+label.toLowerCase());$('trafficSettingValue').textContent=trafficDensity+'% · '+label;
 {const s=sFromSens(steeringSensitivity);$('steeringSlider').value=String(s);$('steeringSlider').style.setProperty('--range-fill',((s+1)/2*100)+'%');}$('brakeSlider').value=String(brakeForce);$('brakeSlider').style.setProperty('--range-fill',((brakeForce-.4)/2.1*100)+'%');$('brakeSettingValue').textContent=Math.round(brakeForce*100)+'% · '+(brakeForce<.8?'SOFT':brakeForce>1.6?'RACE':'STOCK');document.querySelectorAll('[data-easy-steer]').forEach(b=>{const on=(b.dataset.easySteer==='1')===easySteer;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on));});$('renderDistSlider').value=String(renderDist);$('renderDistSlider').style.setProperty('--range-fill',((renderDist-.4)/1.1*100)+'%');$('renderDistValue').textContent=Math.round(renderDist*100)+'% · '+(renderDist<.85?'NEAR':renderDist>1.15?'FAR':'STOCK');{const s=sFromRamp(steerRamp);$('steerRampSlider').value=String(s);$('steerRampSlider').style.setProperty('--range-fill',((s+1)/2*100)+'%');$('steerRampValue').textContent=(d=>(d<1?d.toFixed(2):d.toFixed(1)).replace(/\.?0+$/,''))(Math.pow(10,-s))+'× · '+(s<-.6?'EXTREME':s<-.15?'SNAPPIER':s<.15?'DEFAULT':s<.6?'SMOOTH':'GRADUAL');}document.querySelectorAll('[data-gfx]').forEach(b=>{const on=b.dataset.gfx===gfxSetting;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on));});{const d=steeringSensitivity/10;$('steeringSlider').setAttribute('aria-valuetext',d<.6?'low sensitivity':d>1.7?'high sensitivity':'medium sensitivity');$('steeringSettingValue').textContent=(d<1?d.toFixed(2):d.toFixed(1)).replace(/\.?0+$/,'')+'× · '+(d<.3?'VERY LOW':d<.75?'LOW':d<1.35?'DEFAULT':d<3.5?'HIGH':'EXTREME');}
 document.querySelectorAll('[data-camera]').forEach(b=>{b.classList.toggle('selected',b.dataset.camera===camera);b.setAttribute('aria-pressed',String(b.dataset.camera===camera));});shell.dataset.view=activeView();
 document.querySelectorAll('[data-helmet]').forEach(b=>{b.classList.toggle('selected',b.dataset.helmet===helmetPaint);b.setAttribute('aria-pressed',String(b.dataset.helmet===helmetPaint));});
 document.querySelectorAll('[data-drive-side]').forEach(b=>{b.classList.toggle('selected',b.dataset.driveSide===driveSide);b.setAttribute('aria-pressed',String(b.dataset.driveSide===driveSide));});shell.dataset.driveSide=driveSide;
}
function setCamera(value){if(!CAMERA_VIEWS.includes(value))return;camera=value;if(value==='cockpit'&&mode==='playing')announce('FIRST PERSON',matchMedia('(pointer:coarse)').matches?'HOLD ◀ ▶ OR SWIPE THE VIEW TO LOOK AROUND':'HOLD Q / E TO LOOK LEFT / RIGHT',1.8);syncTuning();saveTuning();if(mode==='playing'){keys.clear();analogTouchKeys.clear();shell.focus({preventScroll:true});}}
$('best').textContent=String(best).padStart(6,'0');
document.querySelectorAll('.swatch').forEach(b=>{b.classList.toggle('selected',b.dataset.color===paint);b.setAttribute('aria-pressed',String(b.dataset.color===paint));});
function resize(){const r=canvas.getBoundingClientRect();if(r.width<2||r.height<2)return;W=r.width;H=r.height;{const fs=!!document.fullscreenElement;if(!fs)windowedH=H;document.documentElement.style.setProperty('--ui-scale',fs?String(Math.max(1,Math.min(2.4,H/(windowedH||610)))):'1');}DPR=Math.min(window.devicePixelRatio||1,[1,1.5,2][typeof gfxQ==='number'?gfxQ:2]);canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);ctx.setTransform(DPR,0,0,DPR,0,0);buildSky();}
let skyCanvas=null;
function rng(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
// ---------- Painted anime art direction: one light source, painted skies, two-tone shapes ----------
const JAPAN_LOOP=720000,MIAMI_LOOP=600000;
// Graphics quality adapts to the machine: 2 full detail, 1 lighter, 0 lightest.
let gfxQ=2,tunnelLayer='out',windowedH=0;
/* Steering sliders are log/two-sided scales centred on the owner's preferred feel:
   sensitivity: slider s in [-1,1] shows 10^s x, internally 10*10^s (old scale 1..100, old 10x = middle);
   ramp-up: s in [-1,1], middle = old minimum (-3); left extends to -9 (snappier), right to +1 (gradual). */
const sensFromS=s=>10*Math.pow(10,s),sFromSens=v=>clamp(Math.log10(v/10),-1,1);
const rampFromS=s=>s>=0?-3+4*s:-3+6*s,sFromRamp=r=>clamp(r>=-3?(r+3)/4:(r+3)/6,-1,1);
function applyGraphics(){if(gfxSetting!=='auto')gfxQ=+gfxSetting;if(window.VehicleModels)VehicleModels.lodScale=[.6,.8,1][gfxQ];resize();}
function sceneAt(at){
 if(onSpeedway())return 'speedway';const land=routeSettings().landscape,md=(v,L)=>((v%L)+L)%L;
 /* Every route changes scenery as you go. Bayshore runs Coconut Grove village, then the condo stretch,
    then open bayfront park. Shibuya: towers, a sakura park, a low-rise shopping street. Brickell: towers,
    the Miami River crossing, low-rise Brickell Village. */
 if(routeSettings().scene==='bayshore'){const s=md(at,380000);return s<100000?'grove':s<260000?'bayshore':'bayfront';}
 if(routeSettings().scene)return routeSettings().scene;
 if(routeSettings().street){const s=md(at,330000);if(land==='tokyo')return s<150000?'city':s<215000?'jpark':'jshop';return s<160000?'city':s<200000?'river':'village';}if(routeSettings().city&&((at%300000)+300000)%300000<200000)return 'city';
 if(land==='tokyo'){const s=((at%JAPAN_LOOP)+JAPAN_LOOP)%JAPAN_LOOP;return s<250000?'canal':s<480000?'fuji':'bay';}
 // I-95 Miami is urban (towers, sound walls, a causeway); I-95 West Palm is open and suburban
 // (retention lakes, golf course, royal-palm suburb). Neither runs along the beach.
 if(land==='miami'){const s=((at%MIAMI_LOOP)+MIAMI_LOOP)%MIAMI_LOOP;return s<200000?'downtown':s<340000?'soundwall':s<430000?'causeway':'downtown';}
 if(land==='west-palm'){const s=((at%MIAMI_LOOP)+MIAMI_LOOP)%MIAMI_LOOP;return s<170000?'lakes':s<320000?'golf':'palms';}
 {const s=md(at,520000);return s<200000?'glades':s<320000?'gcanal':s<410000?'glades':'hammock';}
}
const sceneNow=()=>sceneAt(world+(mode==='lobby'?1600:900));
let skyScene='',prevSky=null,skyFade=1;
function skyPalette(){
 const a=atmosphere(),land=routeSettings().landscape;
 if(a.sunset)return {stops:['#24205e','#5a3388','#b8457f','#ff7d6b','#ffb878','#ffe2a6'],hor:'#ffcf96',sun:'#fff1c4',glow:'#ffb36b',cloudTop:'#7e4b8f',cloudLit:'#ff9d7a',cloudRim:'#ffe0b0',lit:'#ffc49a',shade:'#6a4a7e',far:['#b07aa0','#8e5d8e','#6d4a7a'],water:['#ffc28f','#c66f95','#4a3c86'],window:'#ffd48a'};
 if(a.day&&!a.wet&&!a.fog)return {stops:['#2f6fd0','#4f8fe0','#86b8ee','#bcd9f4','#e6eef4','#f6efe2'],hor:'#eef2f0',sun:'#fffbe8',glow:'#fff3c8',cloudTop:'#ffffff',cloudLit:'#f4f6fb',cloudRim:'#ffffff',cloudShade:'#a8bcd8',lit:'#f6f2ea',shade:'#8ea2bf',far:['#9fb7d0','#7f9ab8','#64809f'],water:['#bfe6ef','#3bb0c8','#1b7ea8'],window:'#5a7a96'};
 if(a.wet||a.fog||a.snow)return {stops:['#3a4658','#4c5a6c','#64707e','#7c8792','#919aa2','#a2a9ae'],hor:'#a9aeb2',sun:'#d8dde0',glow:'#c8ced2',cloudTop:'#6a7482',cloudLit:'#8a94a0',cloudRim:'#a4adb6',cloudShade:'#4c5664',lit:'#9aa3ac',shade:'#56606c',far:['#7c8690','#68727e','#56606c'],water:['#8f9aa4','#5d6d7a','#3c4c5a'],window:'#f0d090'};
 return {stops:['#070b24','#0f1640','#1d2258','#33306a','#5a3f72','#7a4c74'],hor:'#8a5a7a',sun:'#f2f0e6',glow:'#9fb4ff',cloudTop:'#1a2048',cloudLit:'#3a3a72',cloudRim:'#7f88c8',cloudShade:'#141a3a',lit:'#3a3f6e',shade:'#1a1d3e',far:['#3b3466','#2c2a56','#222248'],water:['#6a4a7a','#262a5a','#0e1430'],window:'#ffcf7a'};
}
function paintCloud(c,x,y,w,pal,seed,sunX){
 const r=rng(seed),blobs=[];const n=7+Math.floor(r()*6);
 for(let i=0;i<n;i++){const u=i/(n-1),bx=x+(u-.5)*w*(.85+r()*.2),by=y-Math.sin(u*Math.PI)*w*(.10+r()*.08)-r()*w*.04,br=w*(.08+Math.sin(u*Math.PI)*.10+r()*.04);blobs.push([bx,by,br]);}
 const base=Math.max(...blobs.map(b=>b[1]+b[2]*.55));
 c.save();c.beginPath();c.rect(x-w,y-w,w*2,base-(y-w));c.clip();
 const toward=Math.sign(sunX-x)||1;
 c.fillStyle=pal.cloudShade||pal.cloudTop;c.beginPath();for(const [bx,by,br] of blobs){c.moveTo(bx+br,by);c.arc(bx,by,br,0,Math.PI*2);}c.fill();
 c.fillStyle=pal.cloudLit;c.beginPath();for(const [bx,by,br] of blobs){c.moveTo(bx+toward*br*.12+br*.86,by-br*.1);c.arc(bx+toward*br*.12,by-br*.12,br*.86,0,Math.PI*2);}c.fill();
 if(atmosphere().sunset||!atmosphere().day){// light from below at sunset / moonlit rims
  c.fillStyle=pal.cloudRim;c.globalAlpha=.85;c.beginPath();for(const [bx,by,br] of blobs){c.moveTo(bx+br*.7,by+br*.45);c.ellipse(bx,by+br*.45,br*.7,br*.22,0,0,Math.PI*2);}c.fill();c.globalAlpha=1;}
 else{c.fillStyle=pal.cloudRim;c.beginPath();for(const [bx,by,br] of blobs){c.moveTo(bx+toward*br*.25+br*.45,by-br*.42);c.arc(bx+toward*br*.25,by-br*.42,br*.45,0,Math.PI*2);}c.fill();}
 c.restore();
 c.fillStyle=pal.cloudShade||pal.cloudTop;c.globalAlpha=.55;c.fillRect(x-w*.5,base-1,w,2);c.globalAlpha=1;
}
function paintFuji(c,pal,cx,half,peak,base){
 const top=half*.06,shoulder=base-(base-peak)*.52;
 const body=(side)=>{c.beginPath();c.moveTo(cx,peak);c.lineTo(cx+side*top,peak);c.bezierCurveTo(cx+side*half*.22,peak+(base-peak)*.45,cx+side*half*.45,base-(base-peak)*.06,cx+side*half,base);c.lineTo(cx,base);c.closePath();};
 const sunLeft=false,a=atmosphere();
 const litBody=a.sunset?'#8c5f9a':a.day?'#6f8fbf':'#2d3466',shadeBody=a.sunset?'#5d3f78':a.day?'#4f6e9e':'#1c2050';
 c.fillStyle=shadeBody;body(-1);c.fill();c.fillStyle=litBody;body(1);c.fill();
 const capY=peak+(base-peak)*.34;
 const cap=(side,col)=>{c.fillStyle=col;c.beginPath();c.moveTo(cx,peak);c.lineTo(cx+side*top,peak);const pts=7;for(let i=0;i<=pts;i++){const u=i/pts,xx=cx+side*lerp(top,half*.2,u),yy=lerp(peak,capY,u)+(i%2?(base-peak)*.07:0)*(u>.3?1:0);c.lineTo(xx,yy);}c.lineTo(cx,capY+(base-peak)*.06);c.closePath();c.fill();};
 cap(-1,a.sunset?'#c99ac4':a.day?'#d6e4f6':'#8a94c8');cap(1,a.sunset?'#ffd9cf':a.day?'#ffffff':'#c4ccec');
 // Snow gullies.
 c.strokeStyle=a.sunset?'#a77aa8':a.day?'#b9cce6':'#6a74a8';c.lineWidth=Math.max(1,half*.006);for(let i=-3;i<=3;i++){if(!i)continue;c.beginPath();c.moveTo(cx+i*top*.5,peak+2);c.lineTo(cx+i*half*.07,capY+(base-peak)*.05);c.stroke();}
 const fade=c.createLinearGradient(0,shoulder,0,base);fade.addColorStop(0,pal.hor+'00');fade.addColorStop(1,pal.hor+'cc');c.fillStyle=fade;c.beginPath();c.moveTo(cx-half,base);c.lineTo(cx+half,base);c.lineTo(cx+half*.6,shoulder);c.lineTo(cx-half*.6,shoulder);c.fill();
}
function paintHills(c,pal,base,amp,seed,col){c.fillStyle=col;c.beginPath();c.moveTo(0,base+H*.1);const r=rng(seed);let y=base-amp*r();for(let x=0;x<=W+20;x+=W/24){y=lerp(y,base-amp*(.3+r()*.7),.5);c.lineTo(x,y);}c.lineTo(W,base+H*.1);c.closePath();c.fill();}
function paintTower(c,pal,x,w,h,base,seed,style){
 const a=atmosphere(),y=base-h,litW=w*.62;
 c.fillStyle=pal.shade;c.fillRect(x,y,w,h+H*.05);c.fillStyle=pal.lit;c.fillRect(x,y,litW,h+H*.05);
 if(style==='deco'){c.fillStyle=pal.lit;c.fillRect(x+w*.3,y-h*.08,w*.4,h*.08);c.fillStyle=pal.shade;c.fillRect(x+w*.3+w*.4*.62,y-h*.08,w*.4*.38,h*.08);c.beginPath();c.arc(x+w*.5,y-h*.08,w*.12,Math.PI,0);c.fill();}
 const r=rng(seed);const cols=Math.max(2,Math.floor(w/7)),rows=Math.floor(h/8);
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const on=a.day&&!a.sunset?r()<.5:r()<(a.sunset?.35:.45);if(!on)continue;c.fillStyle=a.day&&!a.sunset?pal.window+'88':pal.window;c.globalAlpha=a.day&&!a.sunset?.5:.85;c.fillRect(x+3+i*(w-6)/cols,y+5+j*8,Math.max(1,(w-6)/cols*.55),3);}
 c.globalAlpha=1;
 if(style==='deco'&&r()<.6){c.fillStyle=a.day?'#7fc6d8':'#ff86c8';c.fillRect(x,y+h*.18,litW,2);}
}
/* Sky canvases come from a small reused pool (a new full-resolution canvas per rebuild could exceed
   Safari's canvas-memory cap, after which new canvases silently stay blank: the grey home-screen sky).
   The soft painted sky is built at up to 1.5x, and a blank result is retried at 1x. */
const skyPool=[];let skyRes=1.5;
function skyBuffer(){let c=skyPool.find(k=>k!==skyCanvas&&k!==prevSky);if(!c){c=document.createElement('canvas');skyPool.push(c);}return c;}
function buildSky(){const pt0=performance.now();try{buildSkyChecked();}finally{const ms=performance.now()-pt0;if(ms>4){const L=globalThis.__slipPerf||(globalThis.__slipPerf=[]);L.push([Math.round(performance.now()),'sky '+skyScene,Math.round(ms)]);}}}
let skyChecked=false;
function buildSkyChecked(){if(skyChecked){buildSkyInto(skyBuffer());return;}/* the blank check reads a pixel back (a GPU stall), so only on the first build */for(let attempt=0;attempt<2;attempt++){skyChecked=true;buildSkyInto(skyBuffer());try{const px=skyCanvas.getContext('2d').getImageData(1,1,1,1).data;if(px[3]>0)return;}catch{return;}skyCanvas.width=skyCanvas.height=0;skyRes=1;}}
function buildSkyInto(target){const SD=Math.min(DPR,skyRes);
 skyCanvas=target;skyCanvas.width=Math.ceil(W*SD);skyCanvas.height=Math.ceil(H*SD);const c=skyCanvas.getContext('2d');c.setTransform(SD,0,0,SD,0,0);
 if(onSpeedway()){buildSpeedwaySky(c);skyScene='speedway';return;}
 const a=atmosphere(),pal=skyPalette(),land=routeSettings().landscape,scene=sceneNow(),japan=land==='tokyo',horizon=H*.395;skyScene=scene;
 let g=c.createLinearGradient(0,0,0,horizon+H*.02);pal.stops.forEach((col,i)=>g.addColorStop(i/(pal.stops.length-1),col));c.fillStyle=g;c.fillRect(0,0,W,H);
 // Stars and moon at night; a big glowing sun with rays otherwise.
 const r=rng(331);
 const sunX=W*(a.sunset?(japan?.70:.62):a.day?.80:.78),sunY=a.sunset?H*.315:a.day?H*.10:H*.13;
 if(!a.day&&!a.wet&&!a.fog){for(let i=0;i<220;i++){const x=r()*W,y=r()*H*.34,s=r();c.fillStyle=`rgba(230,236,255,${.25+s*.6})`;c.fillRect(x,y,s>.93?2:1,s>.93?2:1);}
  const mg=c.createRadialGradient(sunX,sunY,0,sunX,sunY,H*.12);mg.addColorStop(0,'#c8d4ff55');mg.addColorStop(1,'#c8d4ff00');c.fillStyle=mg;c.fillRect(0,0,W,H*.4);c.fillStyle=pal.sun;c.beginPath();c.arc(sunX,sunY,H*.022,0,Math.PI*2);c.fill();c.fillStyle='#cfd6e844';c.beginPath();c.arc(sunX-H*.006,sunY-H*.004,H*.007,0,Math.PI*2);c.fill();}
 else if(!a.wet&&!a.fog){
  const R=a.sunset?H*.07:H*.045,halo=c.createRadialGradient(sunX,sunY,R*.4,sunX,sunY,R*(a.sunset?9:6));halo.addColorStop(0,pal.glow+'ee');halo.addColorStop(.25,pal.glow+'55');halo.addColorStop(1,pal.glow+'00');c.fillStyle=halo;c.fillRect(0,0,W,H*.6);
  c.save();c.globalAlpha=a.sunset?.18:.10;c.fillStyle=pal.sun;for(let i=0;i<14;i++){const an=i/14*Math.PI*2+.2,sp=.05+(i%3)*.02;c.beginPath();c.moveTo(sunX,sunY);c.lineTo(sunX+Math.cos(an-sp)*W,sunY+Math.sin(an-sp)*W);c.lineTo(sunX+Math.cos(an+sp)*W,sunY+Math.sin(an+sp)*W);c.closePath();c.fill();}c.restore();
  c.fillStyle=pal.sun;c.beginPath();c.arc(sunX,sunY,R,0,Math.PI*2);c.fill();
 }
 // High wisps, then big painted cumulus banks.
 c.save();c.globalAlpha=.35;c.strokeStyle=pal.cloudRim;c.lineCap='round';for(let i=0;i<10;i++){const x=r()*W,y=H*(.05+r()*.14),w=W*(.08+r()*.16);c.lineWidth=1+r()*2;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+w*.5,y-H*.01,x+w,y+H*.004);c.stroke();}c.restore();
 const banks=a.wet||a.fog?9:a.sunset?7:6;for(let i=0;i<banks;i++){const x=W*(.05+i/(banks-1)*.9)+(r()-.5)*W*.08,y=H*(.12+r()*.16),w=W*(.12+r()*.12);paintCloud(c,x,y,w,pal,700+i*31+(japan?0:5),sunX);}
 // Distant land: hills, Mount Fuji in Japan, skylines that suit the scene.
 if(japan){
  if(scene==='fuji')paintFuji(c,pal,W*.42,W*.46,H*.11,horizon+H*.01);else paintFuji(c,pal,W*.2,W*.3,H*.16,horizon+H*.005);
  paintHills(c,pal,horizon,H*.035,11,pal.far[0]);paintHills(c,pal,horizon+H*.008,H*.022,12,pal.far[1]);paintJpSkyline(c,pal,horizon,scene);
  if(scene!=='fuji'){const rr=rng(scene==='bay'?51:52);let x=0;while(x<W){const w=12+rr()*26,h=(scene==='bay'?18:8)+rr()*(scene==='bay'?70:26);if(!(scene==='canal'&&x>W*.08&&x<W*.32))paintTower(c,pal,x,w,h,horizon+H*.012,x|0,'');x+=w+1+rr()*6;}
   if(scene==='bay'){const tx=W*.34,ty=horizon,th=H*.17;c.strokeStyle=a.day&&!a.sunset?'#e0503a':'#ff7a4a';c.lineWidth=2;c.beginPath();c.moveTo(tx-12,ty);c.lineTo(tx,ty-th);c.lineTo(tx+12,ty);c.moveTo(tx-8,ty-th*.35);c.lineTo(tx+8,ty-th*.35);c.moveTo(tx-5,ty-th*.6);c.lineTo(tx+5,ty-th*.6);c.stroke();}}
 }else{
  paintHills(c,pal,horizon+H*.006,H*.008,21,pal.far[2]);
  const rr=rng(scene==='downtown'?61:62);
  /* West Palm routes: the Palm Beach Gardens mid-rise cluster sits in the distance on the left */
  if(land==='west-palm'){const rg=rng(71);let x=W*.06;while(x<W*.24){const w=W*(.012+rg()*.018),h=H*(.025+rg()*.05)*(1-Math.abs(x-W*.15)/(W*.12)*.5);paintTower(c,pal,x,w,h,horizon+H*.008,x|0,'');x+=w+W*.003;}}
  if(['downtown','palms','city','bayshore','grove','bayfront','river','village'].includes(scene)){const big=true;let x=W*(big?.12:.35);while(x<W*(big?.9:.7)){const w=W*(.025+rr()*.03),h=H*(big?.08+rr()*.24:.04+rr()*.08);paintTower(c,pal,x,w,h,horizon+H*.01,x|0,'');x+=w+W*.004;}}
  if(scene==='beach'){let x=W*.42;while(x<W*1.02){const w=W*(.03+rr()*.035),h=H*(.05+rr()*.12)*(1-(x-W*.42)/W*.9);paintTower(c,pal,x,w,h,horizon+H*.008,x|0,'deco');x+=w+W*.003;}}
  if(scene==='causeway'){let x=W*.15;while(x<W*.45){const w=W*(.012+rr()*.015),h=H*(.02+rr()*.06);paintTower(c,pal,x,w,h,horizon+H*.004,x|0,'');x+=w+W*.002;}}
  // Palm silhouettes on the far shore (none behind Brickell, which has no trees).
  if(activeRoute!=='brickell'){c.strokeStyle=pal.far[2];c.lineWidth=1.5;for(let i=0;i<22;i++){const x=rr()*W,base=horizon+H*.008,h=H*(.025+rr()*.03);c.beginPath();c.moveTo(x,base);c.quadraticCurveTo(x+3,base-h*.6,x+1,base-h);for(let f=0;f<5;f++){const an=-Math.PI+f/4*Math.PI;c.moveTo(x+1,base-h);c.quadraticCurveTo(x+1+Math.cos(an)*h*.25,base-h-h*.08,x+1+Math.cos(an)*h*.4,base-h+h*.12);}c.stroke();}}
 }
 // Horizon glow ties sky and ground together.
 const hz=c.createLinearGradient(0,horizon-H*.08,0,horizon+H*.04);hz.addColorStop(0,pal.hor+'00');hz.addColorStop(.7,pal.hor+'88');hz.addColorStop(1,pal.hor+'00');c.fillStyle=hz;c.fillRect(0,horizon-H*.08,W,H*.12);
}
// Water: deep painted gradient plus a mirrored, rippled copy of the sky.
// Water: deep painted gradient, a rippled mirror of the sky that grows stronger toward the
// horizon (Fresnel), perspective wave lines drifting toward the viewer, and a glittering
// sun path when the sun is out.
const wHash=n=>{const x=Math.sin(n*12.9898)*43758.5453;return x-Math.floor(x);};
/* Ribbon fill that stays on the GPU's fast path. A straight ribbon is one convex shape. On a bend it is a
   long curved (non-convex) polygon, and Chrome on Macs rasterises those (and clips to them) far more slowly,
   which is what dropped the frame rate in turns. Curved ribbons are drawn as a run of convex quads instead;
   runs that are still straight are merged into one quad. Each piece's far edge reaches ~0.6 px into the
   next piece so no hairline seams show between them. */
const ribTurn=(a,b,c)=>{const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-b[0],vy=c[1]-b[1],l=Math.hypot(ux,uy)*Math.hypot(vx,vy);return l<1e-9?0:(ux*vy-uy*vx)/l;};
function ribbonStraight(L,R){for(let k=1;k<L.length-1;k++)if(Math.abs(ribTurn(L[k-1],L[k],L[k+1]))>2e-4||Math.abs(ribTurn(R[k-1],R[k],R[k+1]))>2e-4)return false;return true;}
function fillRibbon(L,R,fill){if(L.length<2)return;if(L.length<3||ribbonStraight(L,R)){poly([...L,...R.slice().reverse()],fill);return;}
 ctx.fillStyle=fill;const n=L.length,ext=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);return l<1e-6?b:[b[0]+dx/l*.6,b[1]+dy/l*.6];};
 let i=0;while(i<n-1){let j=i+1;while(j<n-1&&Math.abs(ribTurn(L[j-1],L[j],L[j+1]))<=2e-4&&Math.abs(ribTurn(R[j-1],R[j],R[j+1]))<=2e-4)j++;
  const lj=j<n-1?ext(L[i],L[j]):L[j],rj=j<n-1?ext(R[i],R[j]):R[j];ctx.beginPath();ctx.moveTo(L[i][0],L[i][1]);ctx.lineTo(lj[0],lj[1]);ctx.lineTo(rj[0],rj[1]);ctx.lineTo(R[i][0],R[i][1]);ctx.closePath();ctx.fill();i=j;}}
function pointInPoly(P,x,y){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
function paintWaterStrip(z1,z2,l1,l2,{reflect=true}={}){
 const pal=skyPalette(),a=atmosphere(),top=projection(RENDER_FAR).y,g=ctx.createLinearGradient(0,top,0,H);g.addColorStop(0,pal.water[0]);g.addColorStop(.08,pal.water[1]);g.addColorStop(1,pal.water[2]);
 const left=[],right=[];for(const z of stripZs(z1,z2)){const a=projection(z,l1),b=projection(z,l2);left.push([a.x,a.y]);right.push([b.x,b.y]);}
 const straight=ribbonStraight(left,right);fillRibbon(left,right,g);ctx.save();ctx.globalAlpha=.28;fillRibbon(left,right,pal.water[2]);ctx.restore();const shape=[...left,...right.slice().reverse()];
 if(!(reflect&&skyCanvas&&gfxQ>=1))return;
 /* clip only while straight (convex); on bends the crests already sit on the water and the glitter is tested against the shape */
 const hy=top,span=Math.max(1,H-hy);ctx.save();if(straight){ctx.beginPath();shape.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.clip();}
 // Waves anchored to the world (they stay put when you change lanes): rows of short crest
 // lines laid on the water surface, darker troughs under lit crests, bobbing gently.
 const wet=a.wet||a.fog,crest=a.day&&!a.sunset?'255,255,255':'255,232,214',lo=Math.max(l1,Math.min(l2,1.8)),hi=Math.min(l2,lo+14),step=gfxQ>1?420:640;
 ctx.fillStyle=`rgba(${crest},${wet?.05:.14})`;const cp=new Path2D(),tp=new Path2D();
 for(let z=Math.ceil((z1+world%step)/step)*step-world%step;z<z2;z+=step){const k=Math.floor((z+world)/step),n=gfxQ>1?9:6;
  for(let j=0;j<n;j++){const h=wHash(k*13.7+j*3.1),lat=lerp(lo,hi,(j+h)/n),zz=z+h*step*.6,P=projection(zz,lat);if(P.s<=0||P.y<hy)continue;const len=P.w*(.10+wHash(k+j*7)*.12),th=Math.max(.8,P.w*.006),bob=Math.sin(simTime*1.8+k*.9+j)*th*.6;
   tp.rect(P.x-len/2,P.y+th+bob,len,th*1.2);cp.rect(P.x-len*.4,P.y+bob,len*.8,th);}}
 ctx.fillStyle=`rgba(6,14,26,${wet?.10:.16})`;ctx.fill(tp);ctx.fillStyle=`rgba(${crest},${wet?.05:.16})`;ctx.fill(cp);
 // Sun glitter: flickering sparkles in a column below the sun, wider toward the viewer.
 if(!a.wet&&!a.fog&&(a.day||a.sunset)){const land=routeSettings().landscape,sunX=W*(a.sunset?(land==='tokyo'?.70:.62):.80),n=gfxQ>1?90:50;ctx.globalCompositeOperation='lighter';
  for(let k=0;k<n;k++){const t=Math.pow(wHash(k*3.1),1.5),y=hy+span*t*.9,spread=W*(.02+t*.22),x=sunX+(wHash(k*7.7)-.5)*2*spread*wHash(k*1.9+.3),fl=.5+.5*Math.sin(simTime*(5+wHash(k)*6)+k*1.7);
   if(fl<.35)continue;const w=(2+t*16)*(.5+wHash(k*5.3)),hgt=Math.max(1,t*2.6);if(!straight&&!(pointInPoly(shape,x-w/2,y)&&pointInPoly(shape,x+w/2,y)))continue;ctx.fillStyle=a.sunset?`rgba(255,196,140,${.30*fl})`:`rgba(255,250,235,${.32*fl})`;ctx.fillRect(x-w/2,y,w,hgt);}
  ctx.globalCompositeOperation='source-over';}
 ctx.restore();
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
 if(!Number.isFinite(until))return;let guardN=0;/* never spin forever on a bad target */
 while(roadSegments.at(-1).end<until&&guardN++<5000){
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
 if(!Number.isFinite(until)||!Number.isFinite(nextExitWorld))return;let guardN=0;
 while(nextExitWorld<until&&guardN++<500){
  const r=rng((roadSeed+exitIndex*104729+0x5f3759df)>>>0),link=links[exitIndex%links.length];
  exitEvents.push({world:nextExitWorld,side:link.side,label:link.label,destination:link.to,index:exitIndex,loop:false,turn:!!settings.street});
  const spacing=activeRoute==='i95-miami'?[120000,175000]:[160000,240000];
  nextExitWorld+=randRoad(r,spacing[0],spacing[1]);exitIndex++;
 }
}
function roadAt(position){extendRoad(position+RENDER_FAR);let lo=0,hi=roadSegments.length-1;while(lo<hi){const mid=(lo+hi)>>>1;if(position>=roadSegments[mid].end)lo=mid+1;else hi=mid;}const seg=roadSegments[lo],u=clamp((position-seg.start)/(seg.end-seg.start),0,1),ease=u*u*u*(10+u*(-15+6*u)),derivative=30*u*u*(u-1)*(u-1)/(seg.end-seg.start);return {x:lerp(seg.x0,seg.x1,ease),slope:(seg.x1-seg.x0)*derivative,bend:seg.bend};}
let roadFrameWorld=NaN,roadBase=null;
/* per-frame memo: the same z values are projected many times a frame */
const curveMemo=new Map();
function curve(z){if(onSpeedway())return speedwayCurve(z);if(world!==roadFrameWorld){roadFrameWorld=world;roadBase=roadAt(world+playerFront());curveMemo.clear();}{const m=curveMemo.get(z);if(m!==undefined)return m;}if(curveMemo.size>30000)curveMemo.clear();const r=curveRaw(z);curveMemo.set(z,r);return r;}
function curveRaw(z){const base=roadBase,point=roadAt(world+z);return (point.x-base.x-base.slope*(z-playerFront()))/VEHICLE.roadHalf;}
// Keep overhead car sizes stable; its actual road motion is never divided by the camera zoom.
function birdMetrics(){const ahead=Math.max(2200,(topSpeed-110)*1.6*4.5),scale=Math.min(H*.78/ahead,W*.72/(VEHICLE.roadHalf*2));return {scale,halfWidth:VEHICLE.roadHalf*scale,ahead,playerY:H*.80};}
// First person turns and rolls with the vehicle: the world is drawn rotated, the cockpit stays fixed.
/* The view follows heading (partially: eyes keep tracking the road) and roll through a ~0.25 s
   smoothing filter updated per physics step, so snappy steering settings don't jerk the camera. */
let viewYawS=0,viewRollS=0;
function viewYaw(){return lookYaw+(activeView()==='cockpit'&&mode==='playing'?viewYawS:0);}
function viewRoll(){if(activeView()!=='cockpit'||mode!=='playing')return 0;return viewRollS;}
/* computed once per frame: it used to be rebuilt on every projection in first person */
let ckmFrame=-1,ckmCache=null,frameNo=0;
function cockpitMetrics(){if(ckmFrame===frameNo&&ckmCache)return ckmCache;ckmFrame=frameNo;return ckmCache=cockpitMetricsRaw();}
function cockpitMetricsRaw(){if(camera==='hood'&&mode!=='lobby')return {eyeZ:VEHICLE.playerRear+VEHICLE.playerLength*(isBike()?.62:.90),eyeHeight:(isBike()?150:96)+rocketAltitude*UNITS_PER_METRE,eyeX:cameraX,focal:Math.min(W*.90,H*1.8),horizon:H*.30};return {eyeZ:VEHICLE.playerRear+VEHICLE.playerLength*.60,eyeHeight:(isBike()?168+Math.sin(bikePitch)*180:132)+rocketAltitude*UNITS_PER_METRE,eyeX:cameraX+(isBike()?0:(driveSide==='left'?-1:1)*VEHICLE.playerWidth*.24),focal:Math.min(W*.90,H*1.8),horizon:H*.30};}
function activeLoopCamera(){
 if(loopCameraCacheWorld===world&&loopCameraCacheExit===exitTransition)return loopCameraCache;
 loopCameraCacheWorld=world;loopCameraCacheExit=exitTransition;loopCameraCache=null;
 if(!exitTransition?.loop&&!exitTransition?.turn)return null;
 const e=exitTransition,span=exitSpan(e),t=clamp((world+playerFront()-(e.world-exitLead(e)))/span,0,1),LS=loopStartOf(e);
 const a=exitRampPoint(e,clamp(t-.001,0,1)),b=exitRampPoint(e,clamp(t+.001,0,1)),dx=(b.x-a.x)*VEHICLE.roadHalf,dz=b.z-a.z;
 let yaw=Math.atan2(dx,dz);
 // Hold the approach straight; the camera starts turning as the loop itself begins.
 if(t<LS)yaw*=clamp((t-(LS-.025))/.025,0,1);
 loopCameraCache={x:exitRampLateral(e,t),longitudinal:exitRampLongitudinal(e,t),yaw,c:Math.cos(yaw),s:Math.sin(yaw)};return loopCameraCache;
}
/* projHook: while a mirror is drawn, projection/depth answer for that mirror's camera, so traffic in the mirrors
   uses the same renderers (and models) as the main view. Mirror images flip face winding: mirrorFlip. */
let projHook=null,mirrorFlip=1;
function projection(z,lateral=0){if(projHook)return projHook(z,lateral);
 const view=activeView();
 const loop=activeLoopCamera();
 if(loop&&view!=='bird'&&view!=='cockpit'){
  const dx=(curve(z)+lateral-loop.x)*VEHICLE.roadHalf,dz=z-180-loop.longitudinal,c=loop.c,s=loop.s,side=dx*c-dz*s,depth=dx*s+dz*c;
  /* the camera sits 700 behind the car, so clip against the camera, not the car */if(depth+700<80)return {x:W*.5,y:H*3,s:0,w:0,depth:depth+700,side};
  const focal=Math.min(W*.80,H*1.40),scale=focal/Math.max(40,depth+700),w=VEHICLE.roadHalf*scale;
  return {x:W*.5+side*scale,y:H*.30+(300+rocketAltitude*UNITS_PER_METRE*.78)*scale,s:w/(W*.66),w,depth:depth+700,side};
 }
 if(view==='bird'){const b=birdMetrics();return {x:W*.5+(curve(z)-curve(playerFront()))*b.halfWidth-cameraX*b.halfWidth+lateral*b.halfWidth,y:b.playerY-(z-(180+VEHICLE.playerLength*.5))*b.scale,s:b.scale,w:b.halfWidth};}
 if(view==='cockpit'){const c=cockpitMetrics(),X=(curve(z)-curve(c.eyeZ))*VEHICLE.roadHalf-c.eyeX*VEHICLE.roadHalf+lateral*VEHICLE.roadHalf,Zd=z-c.eyeZ,vy=viewYaw(),cy=Math.cos(vy),sy=Math.sin(vy),Xr=X*cy-Zd*sy,depth=X*sy+Zd*cy,scale=c.focal/Math.max(30,depth),w=VEHICLE.roadHalf*scale;return {x:W*.5+Xr*scale,y:c.horizon+c.eyeHeight*scale,s:w/(W*.66),w,depth};}
 if(mode==='lobby'){const scale=520/(z+520);return {x:W*.60+lateral*W*.66*scale,y:H*.365+H*.735*scale,s:scale,w:W*.66*scale};}
 const cam=chaseCam(),focal=Math.min(W*.80,H*1.40),scale=focal/Math.max(40,z+cam.dist),w=VEHICLE.roadHalf*scale;
 return {x:W*.5+(curve(z)-curve(180)-cameraX+lateral)*w,y:H*cam.horizon+(cam.height+rocketAltitude*UNITS_PER_METRE*.78)*scale,s:w/(W*.66),w};
}
function loopPlayerProjection(){const focal=Math.min(W*.80,H*1.40),scale=focal/700,w=VEHICLE.roadHalf*scale;return {x:W*.5,y:H*.30+(300+rocketAltitude*UNITS_PER_METRE*.78)*scale,s:w/(W*.66),w};}
function poly(points,fill,stroke){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}}
function line(x1,y1,x2,y2,color,width=1){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
function roundRect(x,y,w,h,r,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
/* Sample depths for ribbons: 3.5 m apart up close, then growing 7% per step with distance (the old fixed
   3.5 m spacing put ~370 points per edge out to the horizon, most of them less than a pixel apart). Every
   strip samples the same absolute depths, so neighbouring strips share edges exactly (no seams). On bends
   the ribbons are curved, non-convex paths that the browser triangulates every frame, so ~6x fewer points
   matters most there. Cached per frame. */
let stripZFrame=-1;const stripZCache=new Map();
function stripZs(z1,z2){if(stripZFrame!==frameNo){stripZFrame=frameNo;stripZCache.clear();}const key=z1+'|'+z2;let out=stripZCache.get(key);if(out)return out;
 out=[z1];let z=z1;while(z<z2){z=Math.max(z+350,z*1.07);if(z>=z2-80){out.push(z2);break;}out.push(z);}stripZCache.set(key,out);return out;}
function roadStrip(z1,z2,l1,l2,color){
 // One curved ribbon avoids the antialiasing seams between adjacent road tiles.
 const zs=stripZs(z1,z2),left=[],right=[];
 for(const z of zs){const a=projection(z,l1),b=projection(z,l2);left.push([a.x,a.y]);right.push([b.x,b.y]);}
 fillRibbon(left,right,color);
}
function roadDashes(position=world,far=RENDER_FAR){
 const repeat=2400,length=960,spans=[];
 for(let start=Math.floor(position/repeat)*repeat;start<position+far;start+=repeat){const z1=Math.max(0,start-position),z2=Math.min(far,start+length-position);if(z2>z1)spans.push([z1,z2]);}
 return spans;
}
function roadNear(){return activeView()==='cockpit'?cockpitMetrics().eyeZ+30:mode==='lobby'?0:100-chaseCam().dist;}
function roadPoint(z,lateral,height=0){const loop=activeLoopCamera();if(loop){const dx=(lateral-loop.x)*VEHICLE.roadHalf,dz=z-180,c=loop.c,s=loop.s,side=dx*c-dz*s,depth=dx*s+dz*c;if(depth+700<80)return [W*.5,H*3];const focal=Math.min(W*.80,H*1.40),scale=focal/(depth+700);return [W*.5+side*scale,H*.30+(300+rocketAltitude*UNITS_PER_METRE*.78-height)*scale];}const p=projection(z,lateral);return [p.x,p.y-height*p.w/VEHICLE.roadHalf];}
function groundRibbon(near,far,l1,h1,l2,h2,color){
 const a=[],b=[];
 for(const z of stripZs(near,far)){a.push(roadPoint(z,l1,h1));b.push(roadPoint(z,l2,h2));}
 fillRibbon(a,b,color);
}
function drawFooting(z,lateral,width=.09,depth=110){
 const a=z-depth*.5,b=z+depth*.5,lo=lateral-width*.5,hi=lateral+width*.5;
 poly([roadPoint(a,lo),roadPoint(b,lo),roadPoint(b,hi),roadPoint(a,hi)],'#0b202955');
 poly([roadPoint(a,lo,16),roadPoint(b,lo,16),roadPoint(b,hi,16),roadPoint(a,hi,16)],atmosphere().day?'#949b90':'#62756e');
 poly([roadPoint(a,lo),roadPoint(a,hi),roadPoint(a,hi,16),roadPoint(a,lo,16)],'#314943');
}
// The road's asphalt gradient (screen-space), shared by exit ramps so they read as the same road.
function asphaltFill(){const A=atmosphere(),wet=A.wet>.3,g=ctx.createLinearGradient(0,projection(RENDER_FAR).y,0,H);
 if(A.sunset){g.addColorStop(0,'#7a5a7e');g.addColorStop(.25,'#4a3f62');g.addColorStop(1,'#25243a');}
 else if(A.day&&!wet){g.addColorStop(0,'#8e98ac');g.addColorStop(.25,'#5a6274');g.addColorStop(1,'#353b4a');}
 else{g.addColorStop(0,'#3a3658');g.addColorStop(.25,'#25243e');g.addColorStop(1,'#15172a');}return g;}
// Where the main road's wall and kerb give way to an exit on one side: from the start of the
// split to the nose (where the ramp has fully separated), or around a street corner.
function exitNoseT(e){if(e.noseT!=null)return e.noseT;let t=0;while(t<1&&exitRampLateral(e,t)*e.side-EXIT_LANE_INNER<1.17)t+=.004;return e.noseT=Math.min(1,t);}
function exitWallGaps(side,near,far){const gaps=[];for(const e of exitEvents){if(e.side!==side)continue;const s=e.world-world-exitLead(e);
  if(e.turn){const tz=e.world-world;gaps.push([tz-300,tz+TURN_ARC/(Math.PI/2)+900]);}else{gaps.push([s,s+exitSpan(e)*exitNoseT(e)]);gaps.push([s+exitSpan(e)*exitMergeT(e),s+exitSpan(e)*exitOuterEndT(e)]);}}
 const out=[];let z=near;for(const [a,b] of gaps.sort((A,B)=>A[0]-B[0])){if(b<=z||a>=far)continue;if(a>z)out.push([z,Math.min(a,far)]);z=Math.max(z,b);}if(z<far)out.push([z,far]);return out;}
function drawRoad(){
 const near=roadNear(),day=atmosphere().day;
 // A full ground plane meets the same horizon as the road, with no exposed ribbon edge.
 const horizon=activeLoopCamera()?H*.30:projection(RENDER_FAR).y,ground=ctx.createLinearGradient(0,horizon,0,H);
 ground.addColorStop(0,day?'#53645b':'#213b3c');ground.addColorStop(1,day?'#34483d':'#132a2b');ctx.fillStyle=ground;ctx.fillRect(0,horizon,W,H-horizon);
 if(!devOpt.hide.ground)drawGrass(near);
 for(const side of [-1,1]){
  roadStrip(near,RENDER_FAR,side<0?-1.72:1.10,side<0?-1.10:1.72,day?'#747b72':'#3c4d4c');
  roadStrip(near,RENDER_FAR,side<0?-1.48:1.44,side<0?-1.44:1.48,day?'#545f58':'#253c3c');
 }
 if(!devOpt.hide.ground)drawSceneGround(near);
 // Road: deep blue-violet asphalt that picks up the sky colour as it recedes.
 const A=atmosphere(),pal=skyPalette(),wet=A.wet>.3,japan=routeSettings().landscape==='tokyo';
 roadStrip(near,RENDER_FAR,-1.2,1.2,A.day?'#2c3140':'#14162a');
 const asphalt=asphaltFill();
 roadStrip(near,RENDER_FAR,-1.07,1.07,asphalt);
 // Sky sheen: a soft reflection band in the distance, much stronger on wet roads.
 {const top=projection(RENDER_FAR).y,sh=ctx.createLinearGradient(0,top,0,top+H*(wet?.45:.22));sh.addColorStop(0,pal.hor+(wet?'aa':'66'));sh.addColorStop(1,pal.hor+'00');ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=wet?.8:.55;roadStrip(Math.max(near,8000),RENDER_FAR,-1.07,1.07,sh);ctx.restore();}
 // Worn tyre tracks in every lane.
 for(const c of [-.75,-.25,.25,.75])for(const o of [-.11,.11])roadStrip(near,RENDER_FAR,c+o-.035,c+o+.035,'#00000016');
 // Crisp markings: solid edges, dashed lanes, and cat's-eye reflectors.
 const paint=A.day?'#f4f1e8':'#e8e4f0',edgeL=japan?paint:'#f2c94c';
 roadStrip(near,RENDER_FAR,-1.02,-.992,edgeL);roadStrip(near,RENDER_FAR,.992,1.02,paint);
 for(const [z1,z2] of roadDashes(world+near,RENDER_FAR-near)){for(let lane=-.5;lane<=.5;lane+=.5)roadStrip(z1+near,z2+near,lane-.012,lane+.012,paint);}
 {const glow=!A.day||A.sunset;ctx.save();/* glow drawn as a cheap halo, not shadowBlur */for(let z=Math.ceil((world+near)/2400)*2400+1680-world;z<Math.min(RENDER_FAR,60000);z+=2400){for(const lane of [-.5,0,.5]){const p=projection(z,lane);if(p.s<=0)continue;const r=Math.max(.8,p.w*.008);if(glow){ctx.fillStyle='rgba(255,210,122,.28)';ctx.fillRect(p.x-r*2.2,p.y-r*1.4,r*4.4,r*2.8);}ctx.fillStyle=glow?'#ffe2a0':'#ffffff';ctx.fillRect(p.x-r,p.y-r*.5,r*2,r);}for(const sd of [-1,1]){const p=projection(z,sd*1.04);if(p.s<=0)continue;const r=Math.max(.8,p.w*.009);ctx.fillStyle=sd<0?'#ffb04a':'#ff5a4a';ctx.fillRect(p.x-r,p.y-r*.5,r*2,r);}}ctx.restore();}
 // Low concrete barriers with a red-and-white kerb at their foot.
 for(const side of [-1,1]){
  const spans=exitWallGaps(side,near,RENDER_FAR);
  for(const [z1,z2] of spans){groundRibbon(z1,z2,side*1.12,0,side*1.12,46,A.sunset?'#8a6e86':A.day?'#c9ccd2':'#34344e');groundRibbon(z1,z2,side*1.12,46,side*1.17,46,A.sunset?'#ffd0b0':A.day?'#eef0f2':'#5a5a7a');}
  const inSpan=z=>spans.some(([a,b])=>z>=a&&z<b);
  const step=900;for(let w0=Math.floor((world+near)/step)*step;w0<world+Math.min(RENDER_FAR,70000);w0+=step){const z1=Math.max(near,w0-world),z2=w0+step-world;if(z2<=z1||!inSpan((z1+z2)/2))continue;roadStrip(z1,z2,side<0?-1.075:1.03,side<0?-1.03:1.075,(Math.floor(w0/step)&1)?'#e8433a':'#f4f1e8');}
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
function drawLamp(z,side){drawFooting(z,side*1.23);const p=projection(z,side*1.23),s=p.s,x=p.x,y=p.y,hh=480*s;ctx.lineWidth=Math.max(1,8*s);ctx.strokeStyle='#30434a';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-hh);ctx.quadraticCurveTo(x,y-hh-22*s,x-side*85*s,y-hh-22*s);ctx.stroke();line(x,y-hh,x,y,'#78908a66',Math.max(1,1.8*s));roundRect(x-10*s,y-14*s,20*s,14*s,2*s,'#536862');const lx=x-side*85*s,ly=y-hh-22*s;roundRect(lx-24*s,ly-9*s,48*s,18*s,9*s,'rgba(208,232,180,.22)');roundRect(lx-14*s,ly-2*s,28*s,4*s,2*s,'#ebf2c8');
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
// Per-exit geometry. Highway exits are ramps (or loops); street exits are a 90-degree turn
// at a cross street into the new road's right lane.
const TURN_LEAD=26000,TURN_ARC=7500,TURN_STRAIGHT=7000,TURN_DISTANCE=TURN_ARC+TURN_STRAIGHT,TURN_START=TURN_LEAD/(TURN_LEAD+TURN_DISTANCE),TURN_END=(TURN_LEAD+TURN_ARC)/(TURN_LEAD+TURN_DISTANCE);
const exitLead=e=>e.turn?TURN_LEAD:EXIT_SPLIT_LEAD,exitDist=e=>e.turn?TURN_DISTANCE:e.loop?EXIT_LOOP_DISTANCE:EXIT_BRANCH_DISTANCE,exitSpan=e=>exitLead(e)+exitDist(e),loopStartOf=e=>e.turn?TURN_START:EXIT_LOOP_START,loopEndOf=e=>e.turn?TURN_END:EXIT_LOOP_END;
function exitWindow(at=world+playerFront()){ensureExitEvents(at+RENDER_FAR);return exitEvents.find(e=>at>=e.world-exitLead(e)&&at<=e.world+7000);}
function exitOpenAt(z,side){const at=world+z;ensureExitEvents(at+1000);return exitEvents.some(e=>{if(e.side!==side)return false;if(e.turn){const tz=e.world;return at>=tz-500&&at<=tz+TURN_ARC/(Math.PI/2)+1400;}const clearance=e.loop?40000:0;return at>=e.world-exitLead(e)-clearance&&at<=e.world+exitDist(e)+clearance;});/* a street turn only opens a cross-street gap */}
function exitRampPoint(e,t){
 const span=exitSpan(e),ease=u=>u*u*(3-2*u),approach=ease(clamp(t/EXIT_SPLIT_RAMP,0,1)),extensionEnd=e.loop?EXIT_LOOP_START:.42,extension=ease(clamp((t-EXIT_SPLIT_RAMP)/(extensionEnd-EXIT_SPLIT_RAMP),0,1)),entry=1.20,out=5.5,side=e.side;
 const approachX=.78+(entry-.78)*approach+(out-entry)*extension;
 if(e.turn){// right lane -> short slip to the kerb -> quarter circle -> straight along the new road
  const ts=TURN_START,te=TURN_END,x0=.78+(1.12-.78)*ease(clamp(t/ts,0,1)),z0=span*ts,R=span*(te-ts)/(Math.PI/2);
  if(t<ts)return {z:span*t,x:side*x0};const th=clamp((t-ts)/(te-ts),0,1)*Math.PI/2;
  if(t<=te)return {z:z0+R*Math.sin(th),x:side*(x0+R*(1-Math.cos(th))/VEHICLE.roadHalf)};
  return {z:z0+R,x:side*(x0+(R+(t-te)*span)/VEHICLE.roadHalf)};}
 if(!e.loop){const merge=ease(clamp((t-.72)/.28,0,1));return {z:span*t,x:side*(approachX-(out-.75)*merge)};}
 const radius=span*(EXIT_LOOP_END-EXIT_LOOP_START)/(Math.PI*1.5),loopStartZ=span*EXIT_LOOP_START,theta=clamp((t-EXIT_LOOP_START)/(EXIT_LOOP_END-EXIT_LOOP_START),0,1)*Math.PI*1.5,loopEndZ=loopStartZ-radius,loopEndX=out+radius/VEHICLE.roadHalf;
 if(t<EXIT_LOOP_START)return {z:span*t,x:side*approachX};
 if(t<=EXIT_LOOP_END)return {z:loopStartZ+radius*Math.sin(theta),x:side*(out+radius*(1-Math.cos(theta))/VEHICLE.roadHalf)};
 // A tangent-matched long connector leaves the 270-degree arc and joins the next highway.
 const u=clamp((t-EXIT_LOOP_END)/(1-EXIT_LOOP_END),0,1),p0={x:loopEndX,z:loopEndZ},p1={x:loopEndX-radius*.42/VEHICLE.roadHalf,z:loopEndZ},p3={x:.75,z:span},p2={x:.75,z:span-span*.25},v=1-u;
 return {z:v*v*v*p0.z+3*v*v*u*p1.z+3*v*u*u*p2.z+u*u*u*p3.z,x:side*(v*v*v*p0.x+3*v*v*u*p1.x+3*v*u*u*p2.x+u*u*u*p3.x)};
}
function exitRampLongitudinal(e,t){const span=exitSpan(e);return exitRampPoint(e,t).z-span*t;}
function exitRampLateral(e,t){return exitRampPoint(e,t).x;}
/* The ramp lane's edges either side of its centreline. Wide on the ramp; over the merge it narrows to
   exactly one lane of the road it joins, so it lands on that road's outside lane (centre 0.75). */
function exitMergeEase(e,t){if(e.turn)return 0;const m0=e.loop?.845:.72,u=clamp((t-m0)/(1-m0),0,1);return u*u*(3-2*u);}
function exitLaneWidths(e,t){if(e.turn)return {inner:EXIT_LANE_INNER,outer:.70};const sp=clamp(t/EXIT_SPLIT_RAMP,0,1),ow=lerp(EXIT_LANE_OUTER_START,EXIT_LANE_OUTER_END,sp*sp*(3-2*sp)),m=exitMergeEase(e,t);return {inner:lerp(EXIT_LANE_INNER,.25,m),outer:lerp(ow,.25,m)};}
/* Where the ramp rejoins: from here on its inside edge is on the road, so its inside wall stops here. */
function exitMergeT(e){if(e.mergeT!=null)return e.mergeT;if(e.turn)return e.mergeT=1;let t=1;while(t>.5&&Math.abs(exitRampLateral(e,t))-exitLaneWidths(e,t).inner<1.17)t-=.002;return e.mergeT=t;}
function exitOuterEndT(e){if(e.outerEndT!=null)return e.outerEndT;let t=1;while(t>.5&&Math.abs(exitRampLateral(e,t))+exitLaneWidths(e,t).outer<1.07)t-=.002;return e.outerEndT=t;}
function drawExitRamps(near=roadNear(),far=RENDER_FAR){
 ensureExitEvents(world+far+EXIT_MERGE_CLEARANCE);
 for(const e of exitEvents){const length=exitSpan(e),margin=e.loop||e.turn?40000:2500,start=e.world-world-exitLead(e),end=start+length;if(end<near-margin||start>far+margin)continue;
  const a=Math.max(near-margin,start),b=Math.min(far+margin,end);if(b<=a)continue;const center=[],steps=Math.max(24,Math.ceil((b-a)/320)),cameraT=clamp((world+playerFront()-(e.world-exitLead(e)))/length,0,1),cameraOffset=exitRampLongitudinal(e,cameraT);
  const inner=[],outer=[];for(let i=0;i<=steps;i++){const baseZ=lerp(a,b,i/steps),t=clamp((baseZ-start)/length,0,1),z=baseZ+exitRampLongitudinal(e,t)-cameraOffset,mid=exitRampLateral(e,t),lw=exitLaneWidths(e,t),outerWidth=lw.outer;inner.push({z,x:mid-e.side*lw.inner});outer.push({z,x:mid+e.side*outerWidth});center.push({z,mid,t,outerWidth,innerWidth:lw.inner});}
  if(e.turn){// a city corner: width follows the centreline normal so the cross street keeps its width once it points sideways
   const RH=VEHICLE.roadHalf,L=[],Rr=[],K1=[],K2=[];for(let i=0;i<center.length;i++){const a=center[Math.max(0,i-1)],b=center[Math.min(center.length-1,i+1)],dz=b.z-a.z,dx=(b.mid-a.mid)*RH,n=Math.hypot(dz,dx)||1,nz=-dx/n,nx=dz/n,p=center[i],wi=EXIT_LANE_INNER*RH,wo=.70*RH,s=e.side;
    L.push([p.z-s*nz*wi,p.mid-s*nx*wi/RH]);Rr.push([p.z+s*nz*wo,p.mid+s*nx*wo/RH]);K1.push([p.z-s*nz*(wi+60),p.mid-s*nx*(wi+60)/RH]);K2.push([p.z+s*nz*(wo+60),p.mid+s*nx*(wo+60)/RH]);}
   const A=atmosphere();poly([...K1.map(q=>roadPoint(q[0],q[1])),...K2.slice().reverse().map(q=>roadPoint(q[0],q[1]))],A.day?'#c9c4b8':'#4a4a5e');
   poly([...L.map(q=>roadPoint(q[0],q[1])),...Rr.slice().reverse().map(q=>roadPoint(q[0],q[1]))],asphaltFill());
   for(let i=1;i<center.length;i++){const p=center[i-1],q=center[i];if(Math.floor(i/3)%2===0)line(...roadPoint(p.z,p.mid),...roadPoint(q.z,q.mid),'#e2e6d6d9',Math.max(1,projection(Math.max(p.z,1)).s*3));}
   continue;}
  // Same asphalt as the main road; the ramp surface only fills beyond the road edge, so the
  // rightmost lane simply peels away from the carriageway.
  const A=atmosphere(),sd=e.side,noseT=exitNoseT(e),mergeT=exitMergeT(e),outerEndT=exitOuterEndT(e),edgeX=p=>sd*Math.max(p.x*sd,1.06),paintCol=A.day?'#f4f1e8':'#e8e4f0';
  poly([...inner.map(p=>roadPoint(p.z,edgeX(p))),...outer.slice().reverse().map(p=>roadPoint(p.z,sd*Math.max(p.x*sd,1.0)))],asphaltFill());
  // Expansion joints cross the ramp perpendicular to its changing direction.
  for(let i=2;i<center.length-2;i++){const p=center[i];if(p.t<noseT||p.t>mergeT||Math.floor((p.z-start)/2400)%2!==0)continue;const prev=center[i-2],next=center[i+2],dx=(next.mid-prev.mid)*VEHICLE.roadHalf,dz=next.z-prev.z,normal=Math.hypot(dx,dz)||1,half=(p.outerWidth+p.innerWidth)*VEHICLE.roadHalf*.5;line(...roadPoint(p.z+dx*half/normal,p.mid-dz*half/(normal*VEHICLE.roadHalf)),...roadPoint(p.z-dx*half/normal,p.mid+dz*half/(normal*VEHICLE.roadHalf)),'#101e2855',Math.max(.5,projection(p.z).s*3));}
  // Painted gore: chevron stripes between the carriageway edge and the ramp until the nose.
  for(const p of center){const ie=inner[center.indexOf(p)].x*sd;if(p.t>.01&&p.t<noseT&&ie>1.02&&Math.floor((p.z-start)/900)%2===0)line(...roadPoint(p.z,sd*1.0),...roadPoint(p.z+500,sd*Math.min(ie,1.12)),paintCol,Math.max(1,projection(Math.max(p.z,1)).s*3));}
  // Solid edge lines on both sides of the ramp.
  for(let i=1;i<center.length;i++){const w=Math.max(1,projection(Math.max(center[i].z,1)).s*3);const po=outer[i-1],qo=outer[i];line(...roadPoint(po.z,po.x-sd*.025),...roadPoint(qo.z,qo.x-sd*.025),paintCol,w);
   if(center[i].t>=noseT&&center[i].t<=mergeT){const pi=inner[i-1],qi=inner[i];line(...roadPoint(pi.z,pi.x+sd*.025),...roadPoint(qi.z,qi.x+sd*.025),paintCol,w);}}
  // Walls: the outer wall carries straight on from the main road's wall; the dividing wall
  // starts at the nose. Same height and colours as the main barrier.
  const wallC=A.sunset?'#8a6e86':A.day?'#c9ccd2':'#34344e',capC=A.sunset?'#ffd0b0':A.day?'#eef0f2':'#5a5a7a';
  for(const [edge,from,to,lean] of [[outer,0,outerEndT,1],[inner,noseT,mergeT,-1]]){const face=[],top=[],cap=[];for(let i=0;i<edge.length;i++){if(center[i].t<from||center[i].t>to)continue;const q=edge[i];face.push(roadPoint(q.z,q.x,0));top.push(roadPoint(q.z,q.x,46));cap.push(roadPoint(q.z,q.x+sd*lean*.05,46));}
   if(face.length>1){poly([...face,...top.slice().reverse()],wallC);poly([...top,...cap.slice().reverse()],capC);}}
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
function drawPalm(z,side,seed,lateralOverride){
 const lateral=lateralOverride!=null?lateralOverride:side*(1.48+(seed%4)*.09),p=projection(z,lateral),s=p.s;if(s<=.004)return;const x=p.x,y=p.y,h=(880+(seed%7)*70)*s;
 const a=atmosphere(),sil=a.sunset,night=!a.day;
 if(s<.007){const tx=x+(((seed>>3)%9)-4)*28*s,ty=y-h,c=sil?'#2b1d36':night?'#1f3d30':'#3a8040';line(x,y,tx,ty,sil?'#3a2638':night?'#3a4038':'#8a7458',Math.max(1,12*s));ctx.strokeStyle=c;ctx.lineWidth=Math.max(1,30*s);ctx.beginPath();for(let f=0;f<6;f++){const an=-Math.PI+f/5*Math.PI;ctx.moveTo(tx,ty);ctx.quadraticCurveTo(tx+Math.cos(an)*150*s,ty-60*s,tx+Math.cos(an)*280*s,ty+Math.abs(Math.sin(an))*-40*s+90*s);}ctx.stroke();return;}
 const bark=sil?['#3a2638','#24172a']:night?['#3a4038','#20261f']:['#9c8463','#6b5640'],leaf=sil?['#1d1426','#2b1d36','#3a2846']:night?['#16291f','#1f3d30','#2c5340']:['#22592a','#2f7a36','#4f9d45'];
 if(!night&&s>.01){ctx.fillStyle=sil?'#2a103044':'#1a2a1440';ctx.beginPath();ctx.ellipse(x+side*40*s,y+4*s,190*s,26*s,0,0,Math.PI*2);ctx.fill();}
 /* 3D palm: curved trunk and fronds radiating in world space; back fronds darker, front ones lit */
 palm3D(z,lateral,seed,{H:880+(seed%7)*70,leanX:(((seed>>3)%9)-4)*28-side*24,leanZ:(((seed>>6)%5)-2)*30,w0:17,w1:9,seg:4,trunk:[bark[0],bark[1]],fronds:[7,8,10][gfxQ],len:400,up:.28,droop:.48,width:30,leaf,nuts:sil?'#1d1224':night?'#1a221c':'#6a4a26'});
}

// ---------- Scenery: sunsets, beaches, Mount Fuji, sakura ----------
const TREE_ROWS=[{spacing:1300,offset:0,back:false,far:RENDER_FAR,thin:70000},{spacing:2100,offset:650,back:true,far:75000,thin:40000}];
function drawSunsetSky(c,florida){
 const sx=W*(florida?.64:.70),sy=H*.335,sr=H*.075;
 const halo=c.createRadialGradient(sx,sy,sr*.5,sx,sy,sr*7);halo.addColorStop(0,'#ffe9a8cc');halo.addColorStop(.25,'#ffb0605a');halo.addColorStop(1,'#ff7a4c00');c.fillStyle=halo;c.fillRect(0,0,W,H*.6);
 const disc=c.createLinearGradient(0,sy-sr,0,sy+sr);disc.addColorStop(0,'#fff3b8');disc.addColorStop(.55,'#ffc15a');disc.addColorStop(1,'#ff6a4a');c.fillStyle=disc;c.beginPath();c.arc(sx,sy,sr,0,Math.PI*2);c.fill();
 // Retro horizontal cut-outs through the lower half of the sun.
 for(let i=0;i<5;i++){const yy=sy+sr*(.12+i*.19),hh=sr*(.04+i*.025);c.fillStyle='#ff7a4c';c.globalAlpha=.85;c.fillRect(sx-sr,yy,sr*2,hh);}c.globalAlpha=1;
 const r=rng(77);for(let i=0;i<9;i++){const cx=r()*W,cy=H*(.07+r()*.22),cw=W*(.10+r()*.18),ch=H*(.008+r()*.014);const cg=c.createLinearGradient(0,cy-ch,0,cy+ch);cg.addColorStop(0,cy<H*.15?'#b0508a':'#ff9ab0');cg.addColorStop(1,cy<H*.15?'#6a2c74':'#ff7a5c');c.fillStyle=cg;c.globalAlpha=.75;c.beginPath();c.ellipse(cx,cy,cw*.5,ch,0,0,Math.PI*2);c.fill();c.beginPath();c.ellipse(cx+cw*.18,cy-ch*.6,cw*.28,ch*.8,0,0,Math.PI*2);c.fill();}
 c.globalAlpha=1;
}
function drawFuji(c,sunset){
 const a=atmosphere(),day=a.day&&!sunset,cx=W*.16,base=H*.40,peak=H*.15,half=W*.30,top=W*.022;
 const body=sunset?['#6a3f78','#4a2c60']:day?['#6f8ea8','#4f6f8a']:['#22394d','#162a3b'];
 const g=c.createLinearGradient(0,peak,0,base);g.addColorStop(0,body[0]);g.addColorStop(1,body[1]);c.fillStyle=g;
 c.beginPath();c.moveTo(cx-half,base);c.quadraticCurveTo(cx-half*.45,base-(base-peak)*.55,cx-top,peak);c.lineTo(cx+top,peak);c.quadraticCurveTo(cx+half*.45,base-(base-peak)*.55,cx+half,base);c.closePath();c.fill();
 // Snow cap with ragged gullies.
 const capY=peak+(base-peak)*.30,cap=sunset?'#ffc7d6':day?'#f4f8fb':'#b9cad6';c.fillStyle=cap;c.beginPath();c.moveTo(cx-top,peak);c.lineTo(cx+top,peak);
 const pts=9;for(let i=0;i<=pts;i++){const u=i/pts,xx=lerp(cx+half*.30,cx-half*.30,u),yy=capY+(i%2?-(base-peak)*.07:(base-peak)*.03)+Math.sin(i*1.7)*(base-peak)*.02;c.lineTo(xx,yy);}c.closePath();c.fill();
 c.fillStyle=sunset?'#ffffff40':'#ffffff22';c.beginPath();c.moveTo(cx+top,peak);c.lineTo(cx+half*.30,capY);c.lineTo(cx+half*.12,capY-(base-peak)*.05);c.closePath();c.fill();
}
// Contiguous runs of each scene between near and far, so every surface is drawn once per run.
function sceneSpans(near,far,step=1500){const out=[];let cur=null;for(let z=Math.floor((world+near)/step)*step-world;z<far;z+=step){const s=sceneAt(world+z),a=Math.max(near,z),b=Math.min(far,z+step);if(b<=a)continue;if(cur&&cur.scene===s)cur.z2=b;else{cur={scene:s,z1:a,z2:b};out.push(cur);}}return out;}
function drawSceneGround(near){
 const a=atmosphere(),pal=skyPalette();
 for(const {scene,z1,z2} of sceneSpans(near,RENDER_FAR)){
  if(scene==='beach'){
   const sand=a.sunset?'#f2c7a0':a.day?'#f3e6c8':'#77708a',wet=a.sunset?'#d59a8a':a.day?'#d8c9a8':'#5a5470',dune=a.sunset?'#9a8a5a':a.day?'#9fb06a':'#2c3a34';
   paintWaterStrip(z1,z2,2.15,80);
   roadStrip(z1,z2,1.2,1.5,dune);roadStrip(z1,z2,1.5,1.95,sand);roadStrip(z1,z2,1.95,2.12,wet);
   const foam=Math.sin(simTime*1.3)*.03;roadStrip(z1,z2,2.1+foam,2.19+foam,a.day||a.sunset?'#ffffffdd':'#c8d0e6aa');
   for(const [lat,al] of [[2.7,'88'],[3.6,'55'],[5.4,'33']]){const wob=Math.sin(simTime*.9+lat)*.12;roadStrip(z1,z2,lat+wob,lat+wob+.05,(a.day||a.sunset?'#ffffff':'#c8d0e6')+al);}
  }else if(scene==='lakes'){
   // Retention lake with a grassy bank on the left, open lawn on the right.
   const grass=a.sunset?'#6f8a5a':a.day?'#7aa65a':'#24382c',bank=a.sunset?'#8a9a6a':a.day?'#9bbd72':'#2c4434';
   roadStrip(z1,z2,-1.9,-1.2,grass);roadStrip(z1,z2,-2.15,-1.9,bank);paintWaterStrip(z1,z2,-14,-2.15);roadStrip(z1,z2,1.2,6,grass);
  }else if(scene==='golf'){
   // Golf course on the right: striped fairway, rough and sand bunkers; lawn on the left.
   const g1=a.sunset?'#7a9a5a':a.day?'#8fc062':'#2a4430',g2=a.sunset?'#6c8a50':a.day?'#7aad55':'#23392a',rough=a.sunset?'#5e7a4c':a.day?'#62904a':'#1e3224',sand=a.sunset?'#e8c9a0':a.day?'#efe2c0':'#6a6478';
   roadStrip(z1,z2,1.2,1.8,rough);for(let i=0;i<30;i++){const z=i*1800-(world%1800);if(z+1800<z1||z>z2)continue;roadStrip(Math.max(z,z1),Math.min(z+1800,z2),1.8,6,(Math.floor((z+world)/1800)&1)?g1:g2);}
   for(let i=0;i<6;i++){const z=i*9000-(world%9000)+2500;if(z<z1||z>z2)continue;roadStrip(z,z+900,2.3,2.9,sand);roadStrip(z+4200,z+4900,3.4,3.9,sand);}
   roadStrip(z1,z2,-6,-1.2,rough);
  }else if(scene==='soundwall'){
   const grass=a.sunset?'#6f8a5a':a.day?'#7aa65a':'#24382c';for(const s of [-1,1])roadStrip(z1,z2,s<0?-1.5:1.2,s<0?-1.2:1.5,grass);
  }else if(scene==='causeway'){
   paintWaterStrip(z1,z2,1.3,80);paintWaterStrip(z1,z2,-80,-1.3);
   for(const s of [-1,1])roadStrip(z1,z2,s<0?-1.3:1.2,s<0?-1.2:1.3,a.day?'#c9c4b8':'#4a4a5e');
  }else if(scene==='canal'){
   const stone=a.sunset?'#a07a86':a.day?'#a8a49a':'#3a3a52',stoneDark=a.sunset?'#6e4e66':a.day?'#77736c':'#24243a',path=a.sunset?'#c9a08e':a.day?'#d4ccb8':'#4a4660';
   roadStrip(z1,z2,-1.5,-1.2,path);roadStrip(z1,z2,-1.56,-1.5,stone);roadStrip(z1,z2,-1.66,-1.56,stoneDark);
   paintWaterStrip(z1,z2,-2.75,-1.66);
   roadStrip(z1,z2,-2.85,-2.75,stoneDark);roadStrip(z1,z2,-3.0,-2.85,stone);roadStrip(z1,z2,-3.4,-3.0,path);
   if(!a.day||a.sunset){ctx.save();ctx.globalAlpha=.55;for(let i=0;i<40;i++){const zz=lerp(z1,z2,((i*.37)%1)),p=projection(zz,-2.2+Math.sin(i)*.4);if(p.s<=0)continue;const w=p.w*.03,h=p.w*.25;const g=ctx.createLinearGradient(0,p.y,0,p.y+h);g.addColorStop(0,'#ffb35acc');g.addColorStop(1,'#ffb35a00');ctx.fillStyle=g;ctx.fillRect(p.x-w/2,p.y,w,h);}ctx.restore();}
  }else if(scene==='fuji'){
   paintWaterStrip(z1,z2,1.9,80);roadStrip(z1,z2,1.75,1.92,a.day?'#7d8a5a':'#2a3a30');
  }else if(scene==='bayshore'||scene==='grove'||scene==='bayfront'){
   // Inland (left): tree-lined sidewalk and lawns in front of the condos. Bay side (right): unchanged.
   const grass=a.sunset?'#5e7a52':a.day?'#6fa34f':'#1f3426',path=a.sunset?'#c9a99a':a.day?'#d9d6cc':'#45445a',curb=a.day?'#bdb8ac':'#3c3b4e',plaza=a.sunset?'#b99c92':a.day?'#c9c2b2':'#3a3a4e';
   {const bg=a.sunset?'#6f8a5a':a.day?'#7fa45e':'#24382c',bp=a.sunset?'#d9b49a':a.day?'#e2d9c4':'#4c4a5e',wall=a.day?'#d8d2c2':'#55546a';roadStrip(z1,z2,1.18,1.32,bp);roadStrip(z1,z2,1.32,1.72,bg);roadStrip(z1,z2,1.72,1.80,wall);paintWaterStrip(z1,z2,1.80,80);
    for(let i=0;i<8;i++){const z=i*11000-(world%11000)+3000;if(z<z1||z>z2)continue;roadStrip(z,z+260,1.80,2.9,a.day?'#a08a6c':'#4a4050');for(const k of [0,1,2])roadStrip(z+700+k*520,z+760+k*520,1.80,2.5,a.day?'#a08a6c':'#4a4050');}}
   roadStrip(z1,z2,-1.18,-1.12,curb);roadStrip(z1,z2,-1.34,-1.18,path);if(scene==='grove'){roadStrip(z1,z2,-1.44,-1.34,path);}else{roadStrip(z1,z2,-2.25,-1.34,grass);roadStrip(z1,z2,-6,-2.25,scene==='bayfront'?grass:plaza);}/* grove: shopfronts on the sidewalk; bayfront: open park lawn */
   if(scene!=='grove')for(let i=0;i<6;i++){const z=i*14000-(world%14000)+5000;if(z<z1||z>z2)continue;roadStrip(z,z+420,-2.25,scene==='bayfront'?-6:-1.34,path);}
   // Dappled shade from the canopy, scattered across the outer lanes.
   if(a.day||a.sunset){ctx.save();ctx.fillStyle=a.sunset?'rgba(30,8,40,.16)':'rgba(16,26,14,.15)';ctx.beginPath();
    for(let i=0;i<40;i++){const z=i*700-(world%700),k=i+Math.floor(world/700);if(z<z1||z>z2||z<200)continue;const sd=-1;
     for(let j=0;j<3;j++){const lat=sd*(.62+bHash(k*3+j)*.5),pr=projection(z+bHash(k*7+j)*500,lat);if(pr.s<=0)continue;const rw=pr.w*(.04+bHash(k*5+j)*.07),rh=rw*Math.min(.28,.08+pr.s*.5);ctx.moveTo(pr.x+rw,pr.y);ctx.ellipse(pr.x,pr.y,rw,rh,0,0,Math.PI*2);}}
    ctx.fill();ctx.restore();}
  }else if(scene==='jpark'){
   // Park stretch on the Shibuya streets: lawns behind the sidewalks with a gravel path.
   const grass=a.sunset?'#6f8a5a':a.day?'#79a85c':'#22382c',gravel=a.sunset?'#c9a99a':a.day?'#d8cfbe':'#46445a';
   for(const sd of [-1,1]){roadStrip(z1,z2,sd<0?-7:1.44,sd<0?-1.44:7,grass);roadStrip(z1,z2,sd<0?-2.6:2.3,sd<0?-2.3:2.6,gravel);}
  }else if(scene==='river'){
   // Brickell Avenue bridge over the Miami River: low parapets, water both sides.
   const par=a.day?'#c9c4b8':'#4a4a5e';for(const sd of [-1,1]){roadStrip(z1,z2,sd<0?-1.5:1.38,sd<0?-1.38:1.5,par);}
   paintWaterStrip(z1,z2,1.5,80);paintWaterStrip(z1,z2,-80,-1.5);
  }else if(scene==='gcanal'){
   // Everglades canal alongside the highway on the left, sawgrass banks.
   const bank=a.sunset?'#8a8a5a':a.day?'#9aa86a':'#2a3a2c';roadStrip(z1,z2,-1.75,-1.3,bank);paintWaterStrip(z1,z2,-3.6,-1.75);roadStrip(z1,z2,-3.9,-3.6,bank);
  }else if(scene==='hammock'){
   const g=a.sunset?'#4e6a44':a.day?'#557f43':'#18291e';for(const sd of [-1,1])roadStrip(z1,z2,sd<0?-8:1.3,sd<0?-1.3:8,g);
  }else if(scene==='bay'){
   paintWaterStrip(z1,z2,3.2,80);roadStrip(z1,z2,3.0,3.2,a.day?'#b9b6aa':'#3e3e54');
  }
 }
}
function beachAt(at){return sceneAt(at)==='beach';}
// A ceiling of blossom: clumps arching from the canal bank over the road.
function drawArch(z,seed){
 const p0=projection(z),k=p0.w/VEHICLE.roadHalf;if(p0.s<=0)return;const a=atmosphere(),far=p0.s<.03;
 const pal=a.sunset?['#c4547f','#f08cb0','#ffc4d8']:!a.day?['#6e2f4a','#a9507a','#d47fa2']:['#d98aa8','#f6bcd2','#fff0f6'];
 const r=rng(seed),pts=[];const N=far?5:13;
 for(let i=0;i<N;i++){const u=i/(N-1),lat=lerp(-3.0,1.75,u)+(r()-.5)*.25,ht=760+330*Math.sin(u*Math.PI)+(r()-.5)*160;const [x,y]=roadPoint(z+(r()-.5)*500,lat,ht);if(r()<.18)continue;pts.push([x,y,(150+r()*120)*k]);}
 ctx.fillStyle=pal[0];ctx.beginPath();for(const [x,y,R] of pts){ctx.moveTo(x+R,y+R*.2);ctx.arc(x,y+R*.2,R,0,Math.PI*2);}ctx.fill();
 ctx.fillStyle=pal[1];ctx.beginPath();for(const [x,y,R] of pts){ctx.moveTo(x+R*.8,y);ctx.arc(x,y,R*.8,0,Math.PI*2);}ctx.fill();
 if(!far){ctx.fillStyle=pal[2];ctx.globalAlpha=.6;ctx.beginPath();for(const [x,y,R] of pts)for(const [ox,oy,kk] of [[-.35,-.3,.16],[.1,-.45,.12],[.3,-.1,.1],[-.1,0,.09]]){ctx.moveTo(x+R*ox+R*kk,y+R*oy);ctx.arc(x+R*ox,y+R*oy,R*kk,0,Math.PI*2);}ctx.fill();ctx.globalAlpha=1;}
}
// Railing posts with a sagging string of paper lanterns along the canal.
function drawLanternRail(z,next){
 const a=atmosphere(),glow=!a.day||a.sunset,pA=roadPoint(z,-1.53,0),tA=roadPoint(z,-1.53,150),tB=roadPoint(next,-1.53,150),p=projection(z);if(p.s<=0)return;
 line(pA[0],pA[1],tA[0],tA[1],a.day?'#6b5a4a':'#2a2030',Math.max(1,10*p.s));line(tA[0],tA[1],tB[0],tB[1],a.day?'#8a7a6a':'#3a2a3a',Math.max(1,4*p.s));
 const L=[];for(let i=1;i<6;i++){const u=i/6,x=lerp(tA[0],tB[0],u),y=lerp(tA[1],tB[1],u)+Math.sin(u*Math.PI)*28*p.s*2;L.push([x,y]);}
 const r=Math.max(1.2,18*p.s);if(glow){ctx.fillStyle='rgba(255,179,71,.25)';ctx.beginPath();for(const [x,y] of L){ctx.moveTo(x+r*1.7,y+r);ctx.ellipse(x,y+r,r*1.7,r*1.9,0,0,Math.PI*2);}ctx.fill();}ctx.fillStyle=glow?'#ffb04a':'#f0dcc0';ctx.beginPath();for(const [x,y] of L){ctx.moveTo(x+r*.8,y+r);ctx.ellipse(x,y+r,r*.8,r,0,0,Math.PI*2);}ctx.fill();
}
function drawBeachHut(z,seed){const p=projection(z,1.75),s=p.s;if(s<=0)return;const x=p.x,y=p.y,w=150*s,h=140*s,a=atmosphere();roundRect(x-w/2,y-h,w,h,3*s,a.day?'#f7f4ee':'#b8b0c8');roundRect(x+w*.1,y-h,w*.4,h,2*s,a.day?'#dcd6cc':'#8a82a0');roundRect(x-w*.55,y-h-12*s,w*1.1,14*s,3*s,['#ff6f6f','#4fc3d6','#ffd23a'][seed%3]);}
function drawDuneFence(z){const p=projection(z,1.48),q=projection(z+650,1.48);if(p.s<=0)return;const h=70*p.s;line(p.x,p.y,p.x,p.y-h,'#9a7a54',Math.max(1,7*p.s));ctx.strokeStyle='#d8c49a';ctx.lineWidth=Math.max(1,3*p.s);ctx.beginPath();ctx.moveTo(p.x,p.y-h*.8);ctx.quadraticCurveTo((p.x+q.x)/2,(p.y+q.y)/2-h*.4,q.x,q.y-70*q.s*.8);ctx.stroke();}
function drawSeaGrape(z,seed,lat){const p=projection(z,lat),s=p.s;if(s<=.005)return;const a=atmosphere(),cols=a.sunset?['#3a3a3a','#6a6a3a','#c09a5a']:a.day?['#2f6a32','#4a8a3c','#7fb05a']:['#16301f','#22402a','#2f5034'],r=rng(seed);
 for(let k=0;k<3;k++){ctx.fillStyle=cols[k];ctx.beginPath();for(let i=0;i<7;i++){const x=p.x+(r()-.5)*260*s,y=p.y-(40+r()*90)*s-k*12*s,R=(50+r()*30)*s*(1-k*.25);ctx.moveTo(x+R,y);ctx.arc(x-k*6*s,y,R,0,Math.PI*2);}ctx.fill();}}
// Sailboats at real size, 15 ft (4.6 m) dinghies to 200 ft (61 m) superyachts, drawn in
// perspective with the hull lying along the shore. Most are small; big ones sit further out.
function boatSize(seed){const r=wHash(seed*1.37+.5);return 4.6*Math.pow(13.3,r*r*r);}
function drawSailboat(z,lat,seed){
 const Lm=boatSize(seed),U=UNITS_PER_METRE,L=Lm*U,a=atmosphere(),big=Lm>25,lat2=lat+Math.sign(lat||1)*(big?4+(Lm/61)*12:0);
 const mid=projection(z,lat2);if(mid.s<=.002||mid.depth<0)return;const zb=z+L/2,zs=z-L/2,fb=U*Math.max(.35,Lm*.075),dir=seed%2?1:-1,Z=t=>z+dir*t*L/2;
 const P=(t,h,o=0)=>roadPoint(Z(t),lat2+o,h),hullC=a.day?(big&&seed%3===0?'#1d2a3a':'#f4f4f0'):a.sunset?'#e8d4cc':'#8a86a8',sailC=a.sunset?'#ffd6b0':a.day?'#ffffff':'#c8c4e0',sailS=a.sunset?'#e8b48e':a.day?'#dfe3e6':'#a8a4c4';
 // Hull: raked bow, square transom, waterline stripe.
 poly([P(-1,fb),P(1.08,fb*1.1),P(.92,0),P(-.96,0)],hullC);poly([P(-.96,fb*.18),P(.94,fb*.18),P(.92,0),P(-.96,0)],a.day?'#1b3a5a':'#4a4866');
 if(mid.s<.006)return poly([P(.15,fb),P(.15,Lm*1.25*U),P(-.75,fb)],sailC);
 // Deck house (bigger on yachts) and a dark band of windows.
 const ch=fb*(big?1.1:.6);poly([P(-.45,fb),P(.35,fb),P(.25,fb+ch),P(-.4,fb+ch)],hullC);if(Lm>9)poly([P(-.38,fb+ch*.35),P(.27,fb+ch*.35),P(.25,fb+ch*.7),P(-.36,fb+ch*.7)],'#14202c');
 // Rig: mast about 1.2-1.4x hull length (lower on superyachts), mainsail, jib; two masts over 40 m.
 const masts=Lm>40?[.35,-.25]:[.2],mh=U*Lm*(big?1.05:1.35);
 for(const m of masts){const top=mh*(m===masts[0]?1:.8);const M0=P(m,fb+ch),M1=P(m,top);line(M0[0],M0[1],M1[0],M1[1],a.day?'#c8ccd0':'#6a6688',Math.max(1,mid.w*.0025*Math.sqrt(Lm)));
  poly([P(m-.02,top*.97),P(m-.02,fb+ch+U*.8),P(m-.6,fb+ch+U*.8)],sailC);poly([P(m-.02,top*.97),P(m-.3,fb+ch+U*.8),P(m-.6,fb+ch+U*.8)],sailS);}
 poly([P(masts[0]+.01,mh*.9),P(1.05,fb*1.1),P(masts[0]+.03,fb+ch)],sailC);
}
function drawBeachProp(z,seed){
 const k=((seed%9)+9)%9;
 if(k===2){drawLifeguard(z,seed);return;}
 if(k===4||k===7){drawUmbrella(z,seed,1.55+(seed%3)*.08);drawUmbrella(z+900,seed+3,1.78);return;}
 drawPalm(z,1,seed,1.36+(seed%3)*.1);
}
function drawUmbrella(z,seed,lateral){
 const p=projection(z,lateral),s=p.s;if(s<=0)return;const x=p.x,y=p.y,h=260*s,r=170*s,cols=[['#ff4f6d','#fff3e0'],['#2ec4d6','#ffffff'],['#ffd23a','#ff7a1a'],['#7ae07a','#ffffff']][((seed%4)+4)%4];
 line(x,y,x,y-h,'#e8e0d0',Math.max(1,6*s));
 for(let i=0;i<6;i++){const a0=Math.PI+i*Math.PI/6,a1=a0+Math.PI/6;ctx.fillStyle=cols[i%2];ctx.beginPath();ctx.moveTo(x,y-h-40*s);ctx.lineTo(x+Math.cos(a0)*r,y-h+Math.sin(a0)*-r*.0+18*s);ctx.lineTo(x+Math.cos(a1)*r,y-h+18*s);ctx.closePath();ctx.fill();}
 roundRect(x-r*.85,y-40*s,r*.8,30*s,6*s,'#f4f4ee');roundRect(x+r*.08,y-40*s,r*.8,30*s,6*s,cols[0]);
}
function drawLifeguard(z,seed){
 const p=projection(z,1.72),s=p.s;if(s<=0)return;const x=p.x,y=p.y,w=230*s,h=210*s,legH=190*s,a=atmosphere(),pastel=seed%2,body=pastel?['#7fd8d0','#4fb8b0']:['#ffffff','#d8d8d8'],stripe='#e8443a';
 for(const dx of [-.38,.38])line(x+dx*w,y,x+dx*w*.8,y-legH,a.day?'#e6e0d4':'#8a86a0',Math.max(1,8*s));
 poly([[x-w*.7,y-legH*.45],[x+w*.2,y-legH*.45],[x+w*.6,y],[x-w*.1,y]],a.day?'#e8dcc4':'#7a7490');
 roundRect(x-w*.5,y-legH-h,w,h,10*s,body[0]);ctx.fillStyle=body[1];ctx.fillRect(x+w*.12,y-legH-h,w*.38,h);
 if(!pastel){ctx.fillStyle=stripe;for(let i=0;i<4;i++)ctx.fillRect(x-w*.5,y-legH-h+h*(.18+i*.22),w,h*.09);}
 ctx.fillStyle='#22324a';ctx.fillRect(x-w*.3,y-legH-h*.8,w*.6,h*.32);
 poly([[x-w*.62,y-legH-h],[x,y-legH-h-80*s],[x+w*.62,y-legH-h]],pastel?'#ff8fb0':stripe);
 if(s>.1){line(x+w*.45,y-legH-h,x+w*.45,y-legH-h-150*s,'#ddd',Math.max(1,3*s));poly([[x+w*.45,y-legH-h-150*s],[x+w*.45+60*s,y-legH-h-135*s],[x+w*.45,y-legH-h-120*s]],'#ffcc33');}
}
// ---------- City blocks: real-scale buildings beside the road (120 units = 1 m, 3.3 m storeys) ----------
const BLOCK=1320;// ~11 m lots: narrow street-front buildings
function pushBuildings(objects,near){
 for(let i=0;i<64;i++){const z=i*BLOCK-(world%BLOCK);if(z<near-BLOCK||z>RENDER_FAR*.8)continue;const n=i+Math.floor(world/BLOCK);const sc=sceneAt(world+z);if(inTunnel(z)||(!['city','bayshore','grove','village','jshop','bayfront'].includes(sc)&&!(sc==='downtown'&&n%2===0)&&!(sc==='palms'&&n%3===0)))continue;/* palms = downtown West Palm: sparser towers */
  /* low-rise sections: Coconut Grove shopfronts (inland side only), Brickell Village and the Shibuya shopping street */
  if(sc==='grove'||sc==='village'||sc==='jshop'){for(const side of sc==='grove'?[-1]:[-1,1]){if(exitOpenAt(z,side)||exitOpenAt(z+BLOCK,side))continue;const seed=(Math.imul(n,2654435761)^(side>0?0x51ed:0)^0x3c1)>>>0;if(seed%9===0)continue;
    const len=BLOCK-40-((seed>>5)%3)*40,kind=sc==='jshop'?'shop':'deco',st=sc==='jshop'?2+seed%2:0;/* sorted by the far end of the lot, so street trees and cars beside it draw in front */objects.push({z:Math.max(z+len,near+1),draw:()=>drawBuilding(z,len,side,seed,false,kind,st)});}continue;}
  /* bayfront park: condo towers stand well back behind the lawn, so the inland side is never empty */
  if(sc==='bayfront'){if(n%3===0&&!exitOpenAt(z,-1)){const seed=(Math.imul(n,2654435761)^0x7a3)>>>0,len=BLOCK*1.6;objects.push({z:Math.max(z+len,near+1),draw:()=>drawBuilding(z,len,-1,seed,true,null,0,2.4)});}continue;}
  if(sc==='bayshore'){for(const side of [-1]){const hs=(Math.imul(n,40503)^(side>0?77:5))>>>0;if(hs%5!==0&&!exitOpenAt(z,side))objects.push({z:Math.max(z,near+1),draw:()=>drawHedge(Math.max(z,near+1),z+BLOCK-120,side*1.36,85,hs)});}
   // Condo towers set back behind the trees on the inland side, every few lots.
   if(n%2===0&&!exitOpenAt(z,-1)){const seed=(Math.imul(n,2654435761)^0x51ed)>>>0;if(seed%6!==0){const len=BLOCK*1.7;objects.push({z:Math.max(z+len,near+1),draw:()=>drawBuilding(z,len,-1,seed,true)});}}continue;}
  for(const side of [-1,1]){if(exitOpenAt(z,side)||exitOpenAt(z+BLOCK,side))continue;const seed=(Math.imul(n,2654435761)^(side>0?0x51ed:0))>>>0;if(seed%11===0)continue;
   const len=BLOCK-40-((seed>>5)%3)*40;objects.push({z:Math.max(z,near+1),draw:()=>drawBuilding(z,len,side,seed)});}}
}
function drawBuilding(z0,len,side,seed,bay=false,kindOv=null,storeysOv=0,setback=0){
 const tokyo=routeSettings().landscape==='tokyo',a=atmosphere(),night=!a.day,glow=night||a.sunset,street=routeSettings().street,r=rng(seed);
 const near=activeView()==='cockpit'?cockpitMetrics().eyeZ+60:Math.min(60,roadNear()+240);if(z0+len<near)return;const zA=Math.max(z0,near),zB=z0+len;
 const kind=kindOv||(bay?(seed%4===1?'office':'condo'):tokyo?['glass','tile','shop','pencil','dept'][seed%5]:['condo','office','condo','office','condo'][seed%5]);// Miami streets: balcony condos and stepped office towers
 const storeys=storeysOv||(bay?14+seed%13:tokyo?{glass:12+seed%10,tile:7+seed%6,shop:4+seed%3,pencil:6+seed%5,dept:6+seed%3}[kind]:{condo:16+seed%22,deco:3+seed%3,office:8+seed%8}[kind]);
 const hU=storeys*3.3*UNITS_PER_METRE,inner=bay?side*(2.35+setback+((seed>>7)%3)*.2):side*((street?1.42:1.62)+((seed>>7)%3)*.035),depthW=side*(1.6+((seed>>9)%3)*.3),outer=inner+depthW;
 const A=projection(zA,inner),B=projection(zB,inner),C=projection(zA,outer);if(A.w<=0||B.w<=0)return;
 const h=p=>hU*p.w/800,px=Math.abs(A.x-B.x)+Math.abs(A.y-B.y),detail=px>[14,11,8][gfxQ]&&(/* full 3D from further out (was 18 px on every level) so towers don't pop into detail */gfxQ>0||bay||!!kindOv||(!tokyo&&(kind==='condo'||kind==='office'))),tint=night?.40:a.sunset?.80:1;
 const shade=(c,k=1)=>{const n=parseInt(c.slice(1),16),f=v=>Math.round(Math.min(255,v*tint*k)).toString(16).padStart(2,'0');return '#'+f(n>>16&255)+f(n>>8&255)+f(n&255);};
 const pal=tokyo?{glass:['#7f97a8','#61798a'],tile:[['#d8d0c2','#c9c3bb','#b8b2aa'][seed%3],'#9c968e'],shop:[['#d9cfc0','#8e8a90','#c7b9a6'][seed%3],'#7d7872'],pencil:[['#cfc6bb','#a9a39e','#e0d8cc','#8a8f96'][seed%4],'#77736f'],dept:['#e9e5dd','#b7b2aa']}[kind]
  :{condo:bay?[['#f4f2ec','#eef1f2','#f1ece2'][seed%3],'#c9cfd2']:['#eef1f2','#c9d2d6'],deco:[['#f4d9df','#d9eee8','#f6ecd0','#e2dcf2'][seed%4],'#bfb4b0'],office:['#9fb6c4','#7b909c']}[kind];
 const P=(u,v)=>{const x=lerp(A.x,B.x,u),yb=lerp(A.y,B.y,u),hh=lerp(h(A),h(B),u);return [x,yb-hh*v];};
 const Q=(u0,v0,u1,v1,c)=>poly([P(u0,v0),P(u1,v0),P(u1,v1),P(u0,v1)],c);
 const fl=v=>v*3.3/(storeys*3.3),F=k=>k/storeys;// floor k -> v
 // Window glass reflects the sky: panes are gathered into one clipped path, filled with a
 // sky-to-street gradient over a tint, then a diagonal sun glint slides across as you pass.
 const panes=[],pane=(u0,v0,u1,v1)=>panes.push([P(u0,v0),P(u1,v0),P(u1,v1),P(u0,v1)]);
 const glassPanes=tintCol=>{if(!panes.length)return;ctx.save();ctx.beginPath();for(const q of panes){ctx.moveTo(q[0][0],q[0][1]);for(let i=1;i<4;i++)ctx.lineTo(q[i][0],q[i][1]);ctx.closePath();}
  ctx.fillStyle=night?'#1c2636':shade(tintCol);ctx.fill();ctx.clip();
  // Screen-space reflection: what a pane mirrors depends on where it sits in view, so the
  // upper windows catch bright sky and the street-level ones the horizon glow.
  const sp=skyPalette(),st=sp.stops,yb=Math.max(A.y,B.y),gr=ctx.createLinearGradient(0,0,0,Math.max(yb,H*.5));
  gr.addColorStop(0,st[Math.min(1,st.length-1)]);gr.addColorStop(.45,st[Math.min(2,st.length-1)]);gr.addColorStop(.75,sp.hor);gr.addColorStop(1,shade('#6a7682'));
  const x0=Math.min(A.x,B.x)-2,xw=Math.abs(B.x-A.x)+4;ctx.globalAlpha=night?.20:a.sunset?.55:.48;ctx.fillStyle=gr;ctx.fillRect(x0,0,xw,Math.max(yb,H*.5));
  if(!a.wet&&!a.fog&&!night){ctx.globalCompositeOperation='lighter';const sl=.28,col=a.sunset?(sp.sun||'#ffd2a0'):'#fff8ec';
   for(let j=0;j<2;j++){const c=((A.x/W)*.9+seed*.618+j*.55)%1.4-.2,w=.07+((seed>>(3+j))%3)*.03;ctx.globalAlpha=(a.sunset?.30:.22)*(j?.6:1);
    poly([P(c,0),P(c+w,0),P(c+w+sl,1),P(c+sl,1)],col);ctx.globalAlpha*=.5;poly([P(c+w+.03,0),P(c+w+.055,0),P(c+w+.055+sl,1),P(c+w+.03+sl,1)],'#ffffff');}}
  ctx.restore();panes.length=0;};
 // Miami office towers (as on South Bayshore / Brickell): a wider podium stepped toward the
 // street, the tower set back above it, punched square windows with shadowed reveals, a teal
 // glass stripe running up the facade, and a lighter crown. All fills are batched per colour.
 if(detail&&!tokyo&&!bay&&kind==='office'){
  const RP=(z,l,y)=>roadPoint(z,l,y),FH=3.3*UNITS_PER_METRE,pf=3+seed%3,step=side*.16,iP=inner-step,endVis=zA<=z0+1,wallC=shade(['#efe9df','#e9ecea','#f2ece6'][seed%3]),wallS=shade(['#d6cfc4','#cfd4d2','#dad2ca'][seed%3]),rev=shade('#a9a49c'),teal=shade('#2f8c95');
  const gl=new Path2D(),rv=new Path2D(),gb=[Infinity,Infinity,-Infinity,-Infinity],add=(path,pts)=>{path.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)path.lineTo(pts[i][0],pts[i][1]);path.closePath();if(path===gl)for(const q of pts){if(q[0]<gb[0])gb[0]=q[0];if(q[1]<gb[1])gb[1]=q[1];if(q[0]>gb[2])gb[2]=q[0];if(q[1]>gb[3])gb[3]=q[1];}};
  const litP=new Path2D();let anyLit=false;
  // Podium (stepped out toward the street) and its roof terrace.
  if(endVis)poly([RP(zA,iP,0),RP(zA,outer,0),RP(zA,outer,pf*FH),RP(zA,iP,pf*FH)],wallS);
  poly([RP(zA,iP,0),RP(zB,iP,0),RP(zB,iP,pf*FH),RP(zA,iP,pf*FH)],wallC);
  {const T=[RP(zA,iP,pf*FH),RP(zB,iP,pf*FH),RP(zB,inner,pf*FH),RP(zA,inner,pf*FH)];poly(T,shade('#cfc8bc'));}
  // Tower above.
  if(endVis)poly([RP(zA,inner,pf*FH),RP(zA,outer,pf*FH),RP(zA,outer,hU),RP(zA,inner,hU)],wallS);
  poly([RP(zA,inner,pf*FH),RP(zB,inner,pf*FH),RP(zB,inner,hU),RP(zA,inner,hU)],wallC);
  // Ground floor lobby glass.
  add(gl,[RP(zA+60,iP,20),RP(zB-60,iP,20),RP(zB-60,iP,FH*.9),RP(zA+60,iP,FH*.9)]);
  // Punched windows: columns ~1.7 m, a darker reveal on one side gives the recess depth.
  const cols=Math.max(3,Math.round((zB-zA)/205)),stripe=[.42,.56],win=(lat,zz0,zz1,y0,y1)=>{const on=night&&r()<.42;add(on?litP:gl,[RP(zz0,lat,y0),RP(zz1,lat,y0),RP(zz1,lat,y1),RP(zz0,lat,y1)]);if(on)anyLit=true;if(gfxQ>0)add(rv,[RP(zz0,lat,y1),RP(zz1,lat,y1),RP(zz1,lat,y1-24),RP(zz0,lat,y1-24)]);};
  for(let k=1;k<storeys;k++){const lat=k<pf?iP:inner,y0=k*FH+FH*.22,y1=k*FH+FH*.80;
   for(let j=0;j<cols;j++){const u0=(j+.2)/cols,u1=(j+.8)/cols;if(k>=pf&&u1>stripe[0]&&u0<stripe[1])continue;win(lat,lerp(zA,zB,u0),lerp(zA,zB,u1),y0,y1);}
   if(endVis){const ec=3;for(let j=0;j<ec;j++){const l0=lerp(k<pf?iP:inner,outer,(j+.22)/ec),l1=lerp(k<pf?iP:inner,outer,(j+.78)/ec),on=night&&r()<.42;add(on?litP:gl,[RP(zA,l0,y0),RP(zA,l1,y0),RP(zA,l1,y1),RP(zA,l0,y1)]);if(on)anyLit=true;}}}
  // Teal curtain-wall stripe up the tower.
  add(gl,[RP(lerp(zA,zB,stripe[0]),inner,pf*FH),RP(lerp(zA,zB,stripe[1]),inner,pf*FH),RP(lerp(zA,zB,stripe[1]),inner,hU),RP(lerp(zA,zB,stripe[0]),inner,hU)]);
  ctx.fillStyle=rev;ctx.fill(rv);
  const sp=skyPalette(),st=sp.stops;ctx.save();ctx.fillStyle=night?'#1c2636':teal;ctx.fill(gl);ctx.clip(gl);
  const gr=ctx.createLinearGradient(0,0,0,H*.8);gr.addColorStop(0,st[Math.min(1,st.length-1)]);gr.addColorStop(.4,st[Math.min(2,st.length-1)]);gr.addColorStop(.7,sp.hor);gr.addColorStop(1,shade('#5c6a74'));ctx.globalAlpha=night?.18:a.sunset?.5:.44;ctx.fillStyle=gr;if(px>25)ctx.fillRect(gb[0]-2,gb[1]-2,gb[2]-gb[0]+4,gb[3]-gb[1]+4);/* only the panes' own area (was the whole screen per tower) */
  if(gfxQ>0&&px>25&&!a.wet&&!a.fog&&!night){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=a.sunset?.26:.18;const c=((RP(zA,inner,0)[0]/W)*.9+seed*.618)%1.4-.2,Z=u=>lerp(zA,zB,u);poly([RP(Z(c),inner,0),RP(Z(c+.1),inner,0),RP(Z(c+.4),inner,hU),RP(Z(c+.3),inner,hU)],a.sunset?(sp.sun||'#ffd2a0'):'#fff8ec');}
  ctx.restore();if(anyLit){ctx.fillStyle='#ffd98e';ctx.fill(litP);}
  // Crown: a lighter band and parapet.
  poly([RP(zA,inner,hU-FH*.5),RP(zB,inner,hU-FH*.5),RP(zB,inner,hU+FH*.3),RP(zA,inner,hU+FH*.3)],shade('#f7f5f0'));
  return;
 }
 // Real-depth towers (Bayshore condos, Miami condos): projecting balcony slabs that wrap the
 // near corner, glass railings, recessed floor-to-ceiling windows with mullions. Each slab
 // shows its underside above eye level and its top below, decided per slab from the camera.
 if(detail&&(bay||(!tokyo&&kind==='condo'))){
  const RP=(z,l,y)=>roadPoint(z,l,y),FH=3.3*UNITS_PER_METRE,glassTower=kind==='office',podium=bay?1:2,d=glassTower?.035:bay?.24:.13,dz=d*VEHICLE.roadHalf,Lb=inner-side*d,endVis=zA<=z0+1,zF=endVis?zA-dz:zA,tS=34,rH=126;
  const wall=shade(pal[0]),wall2=shade(pal[1]),edge=shade('#f7f7f4'),edge2=shade('#dfe2e2'),under=shade('#c4c9cb'),top=shade('#e9ebea');
  const area=pts=>{let s=0;for(let k=0;k<pts.length;k++){const P1=pts[k],P2=pts[(k+1)%pts.length];s+=P1[0]*P2[1]-P2[0]*P1[1];}return s;};
  const plan=endVis?[[zB,inner],[zB,Lb],[zF,Lb],[zF,outer],[zA,outer],[zA,inner]]:[[zB,inner],[zB,Lb],[zA,Lb],[zA,inner]],at=y=>plan.map(([z,l])=>RP(z,l,y)),s0=Math.sign(area(at(0)));
  // Walls.
  if(endVis)poly([RP(zA,inner,0),RP(zA,outer,0),RP(zA,outer,hU),RP(zA,inner,hU)],wall2);
  poly([RP(zA,inner,0),RP(zB,inner,0),RP(zB,inner,hU),RP(zA,inner,hU)],wall);
  if(!bay){Q(0,0,1,F(1.82),night?'#3a3226':'#2f3a43');if(glow)Q(.04,F(.12),.96,F(1.6),night?'#ffcf88':'#e9b980');Q(0,F(1.82),1,F(1.96),shade(['#2a8f8a','#c84d78','#e08a3c'][seed%3]));}
  // Window glass (one reflective path) and lit windows at night.
  const glassP=[],lit=[],e0=dz*.35;
  for(let k=bay?0:podium;k<storeys;k++){const y0=k*FH+tS,y1=(k+1)*FH-12,on=night&&r()<.45;
   const f=[RP(zA+e0,inner,y0),RP(zB-e0,inner,y0),RP(zB-e0,inner,y1),RP(zA+e0,inner,y1)];(on?lit:glassP).push(f);
   if(endVis){const q=[RP(zA,inner+side*.04,y0),RP(zA,outer-side*.06,y0),RP(zA,outer-side*.06,y1),RP(zA,inner+side*.04,y1)];(night&&r()<.45?lit:glassP).push(q);}}
  const sp=skyPalette(),st=sp.stops;
  if(glassP.length){ctx.save();ctx.beginPath();for(const q of glassP){ctx.moveTo(q[0][0],q[0][1]);for(let i=1;i<4;i++)ctx.lineTo(q[i][0],q[i][1]);ctx.closePath();}ctx.fillStyle=night?'#1c2636':shade(glassTower?'#4f8f99':'#45606c');ctx.fill();ctx.clip();
   const gr=ctx.createLinearGradient(0,0,0,H*.8);gr.addColorStop(0,st[Math.min(1,st.length-1)]);gr.addColorStop(.4,st[Math.min(2,st.length-1)]);gr.addColorStop(.7,sp.hor);gr.addColorStop(1,shade('#6a7682'));ctx.globalAlpha=night?.18:a.sunset?.5:.46;ctx.fillStyle=gr;if(px>25){let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(const q of glassP)for(const v of q){if(v[0]<x0)x0=v[0];if(v[1]<y0)y0=v[1];if(v[0]>x1)x1=v[0];if(v[1]>y1)y1=v[1];}ctx.fillRect(x0-2,y0-2,x1-x0+4,y1-y0+4);}/* only the panes' own area (was the whole screen per tower) */
   if(gfxQ>0&&px>25&&!a.wet&&!a.fog&&!night){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=a.sunset?.28:.2;const c=((RP(zA,inner,0)[0]/W)*.9+seed*.618)%1.4-.2,w=.1,sl=.3,Z=u=>lerp(zA,zB,u);poly([RP(Z(c),inner,0),RP(Z(c+w),inner,0),RP(Z(c+w+sl),inner,hU),RP(Z(c+sl),inner,hU)],a.sunset?(sp.sun||'#ffd2a0'):'#fff8ec');}
   ctx.restore();}
  if(lit.length){ctx.fillStyle='#ffd98e';ctx.beginPath();for(const q of lit){ctx.moveTo(q[0][0],q[0][1]);for(let i=1;i<4;i++)ctx.lineTo(q[i][0],q[i][1]);ctx.closePath();}ctx.fill();}/* batched */
  // Mullions.
  if(gfxQ>0){const nM=Math.max(2,Math.round((zB-zA)/200)),mp=new Path2D();for(let j=1;j<nM;j++){const z=lerp(zA,zB,j/nM),P1=RP(z,inner,(bay?0:podium)*FH),P2=RP(z,inner,hU);mp.moveTo(P1[0],P1[1]);mp.lineTo(P2[0],P2[1]);}ctx.strokeStyle=wall;ctx.lineWidth=Math.max(.6,projection(zA,inner).w*.004);ctx.stroke(mp);}
  // Balcony slabs (top floor = roof parapet) and their glass railings.
  // Batched: every slab colour goes into one path and is filled once per tower.
  const rails=[],pU=new Path2D(),pT=new Path2D(),pE=new Path2D(),pE2=new Path2D(),addP=(path,pts)=>{path.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)path.lineTo(pts[i][0],pts[i][1]);path.closePath();};
  for(let k=podium;k<=storeys;k++){const y=k*FH,roof=k===storeys;
   const U=at(y);if(Math.sign(area(U))!==s0)addP(pU,U);const T=at(y+tS);if(Math.sign(area(T))===s0)addP(pT,T);
   addP(pE,[RP(zF,Lb,y),RP(zB,Lb,y),RP(zB,Lb,y+tS),RP(zF,Lb,y+tS)]);
   if(endVis)addP(pE2,[RP(zF,Lb,y),RP(zF,outer,y),RP(zF,outer,y+tS),RP(zF,Lb,y+tS)]);
   if(gfxQ>0&&!glassTower&&!roof){rails.push([RP(zF,Lb,y+tS),RP(zB,Lb,y+tS),RP(zB,Lb,y+tS+rH),RP(zF,Lb,y+tS+rH)]);if(endVis)rails.push([RP(zF,Lb,y+tS),RP(zF,outer,y+tS),RP(zF,outer,y+tS+rH),RP(zF,Lb,y+tS+rH)]);}}
  ctx.fillStyle=under;ctx.fill(pU);ctx.fillStyle=top;ctx.fill(pT);ctx.fillStyle=edge;ctx.fill(pE);ctx.fillStyle=edge2;ctx.fill(pE2);
  if(rails.length){ctx.save();ctx.globalAlpha=night?.22:.38;ctx.beginPath();for(const q of rails){ctx.moveTo(q[0][0],q[0][1]);for(let i=1;i<4;i++)ctx.lineTo(q[i][0],q[i][1]);ctx.closePath();}ctx.fillStyle=night?'#2a3a48':shade('#bfe0e6');ctx.fill();ctx.globalAlpha=1;
   const lw=Math.max(.6,projection(zA,Lb).w*.003);ctx.strokeStyle=edge;ctx.lineWidth=lw;ctx.beginPath();for(const q of rails){ctx.moveTo(q[3][0],q[3][1]);ctx.lineTo(q[2][0],q[2][1]);}ctx.stroke();ctx.restore();}
  // Curved roof crown on some Bayshore towers.
  if(bay&&seed%3===0){const N=14,band=[],Z=u=>lerp(zA,zB,u);for(let i=0;i<=N;i++){const u=i/N;band.push(RP(Z(u),Lb,hU+FH*1.7*Math.sin(u*Math.PI)));}for(let i=N;i>=0;i--){const u=i/N;band.push(RP(Z(u),Lb,hU+FH*1.35*Math.sin(u*Math.PI)));}poly(band,edge);
   for(const u of [.2,.4,.6,.8]){const P1=RP(Z(u),Lb,hU),P2=RP(Z(u),Lb,hU+FH*1.4*Math.sin(u*Math.PI));line(P1[0],P1[1],P2[0],P2[1],edge2,Math.max(.8,projection(Z(u),Lb).w*.005));}}
  return;
 }
 poly([[A.x,A.y],[C.x,C.y],[C.x,C.y-h(C)],[A.x,A.y-h(A)]],shade(pal[1]));
 poly([[A.x,A.y],[B.x,B.y],[B.x,B.y-h(B)],[A.x,A.y-h(A)]],shade(pal[0]));
 // shopfront, awning
 if(bay){if(night||!detail)Q(0,0,1,F(1),night?'#3a3226':shade('#7f98a3'));else{pane(0,0,1,F(1));glassPanes('#7f98a3');}if(glow)Q(.06,F(.1),.94,F(.85),night?'#ffd9a0':'#e8c49c');}else{Q(0,0,1,F(.82),night?'#3a3226':'#2f3a43');if(glow)Q(.04,F(.12),.96,F(.70),night?'#ffcf88':'#e9b980');}if(!bay)Q(0,F(.82),1,F(.96),shade(tokyo?['#7a2f35','#2f4a6e','#3b5e45','#6e5a2c'][seed%4]:['#2a8f8a','#c84d78','#e08a3c'][seed%3]));
 if(detail){
  if(kind==='glass'||kind==='office'||kind==='condo'){for(let k=1;k<storeys;k++){if(night&&r()<.5)Q(0,F(k+.15),1,F(k+.85),'#ffd98e');else pane(0,F(k+.15),1,F(k+.85));if(kind==='condo')Q(0,F(k+.08),1,F(k+.15),shade('#ffffff'));}glassPanes(kind==='condo'?'#8fc1d0':'#6f8ea3');
   if(bay&&kind==='condo'){for(let k=1;k<storeys;k++){Q(0,F(k),1,F(k+.14),shade(pal[0]));pane(0,F(k+.14),1,F(k+.42));}glassPanes('#a9cfd6');for(let k=1;k<storeys;k++)Q(0,F(k+.42),1,F(k+.45),shade('#e8eef0'));}
   for(let j=1;j<4;j++)Q(j/4-.006,F(1),j/4+.006,1,shade(pal[1]));}
  else if(kind==='pencil'){for(let k=1;k<storeys;k++){const sign=tokyo&&k%2===1&&k<storeys-1;if(sign)Q(.08,F(k+.2),.92,F(k+.8),['#ff4f8b','#ffd24f','#4fe3ff','#9b6bff','#ff7b3a'][(seed+k)%5]);else if(night&&r()<.6)Q(.08,F(k+.2),.92,F(k+.8),'#ffd27a');else pane(.08,F(k+.2),.92,F(k+.8));}glassPanes('#26303c');}
  else if(kind==='dept'){if(night||glow)Q(.12,F(2.3),.88,F(storeys-.8),'#1d1f2c');else{pane(.12,F(2.3),.88,F(storeys-.8));glassPanes('#3c4250');}if(glow){ctx.save();ctx.globalAlpha=.85;Q(.15,F(2.6),.85,F(storeys-1.1),['#ff5fa2','#5fd3ff','#ffce5f'][seed%3]);ctx.restore();}for(let k=1;k<2;k++)Q(0,F(k+.2),1,F(k+.8),night?'#ffd98e':'#506270');}
  else if(kind==='shop'){Q(.06,F(1.4),.94,F(storeys-.4),shade(['#fffbf0','#ffe9a8','#e8f3ff'][seed%3]));for(let k=0;k<4;k++)Q(.12,F(1.8+k*.5),.12+.12*(k+2),F(2.05+k*.5),['#d43c5a','#2a5fae','#1d8a62','#d07a1c'][(seed+k)%4]);}
  else{for(let k=1;k<storeys;k++)for(let j=0;j<4;j++){if(night&&r()<.45)Q(j/4+.05,F(k+.25),j/4+.2,F(k+.8),'#ffd27a');else pane(j/4+.05,F(k+.25),j/4+.2,F(k+.8));}glassPanes('#5d6f7d');}
  if(kind==='deco'){ctx.save();if(glow){ctx.shadowBlur=12;ctx.shadowColor='#ff5fa2';}Q(0,F(1.02),1,F(1.1),glow?['#ff5fa2','#3fe0d0','#ffb35f'][seed%3]:shade('#ffffff'));Q(0,1-F(.25),1,1,glow?['#3fe0d0','#ff5fa2','#ffb35f'][seed%3]:shade('#ffffff'));ctx.restore();}
 }
 // Far away: a flat 2D facade with the same floor rhythm (window bands, balcony lines, lit
 // windows at night) instead of a plain block, so detail fades in rather than popping.
 if(!detail&&px>2){const fh=Math.abs(h(A))/storeys,every=fh<1.4?2:1,gp=new Path2D(),sp=new Path2D(),lp=new Path2D(),add=(path,q)=>{path.moveTo(q[0][0],q[0][1]);for(let i=1;i<4;i++)path.lineTo(q[i][0],q[i][1]);path.closePath();};
  const condoLike=kind==='condo'||bay,glassy=kind==='glass'||kind==='office'||condoLike||kind==='pencil'||kind==='tile';
  if(glassy){for(let k=bay?0:1;k<storeys;k+=every){const q=[P(0,F(k+.18)),P(1,F(k+.18)),P(1,F(k+.82)),P(0,F(k+.82))];if(night&&r()<.4)add(lp,q);else add(gp,q);if(condoLike)add(sp,[P(0,F(k)),P(1,F(k)),P(1,F(k+.12)),P(0,F(k+.12))]);}
   ctx.fillStyle=night?'#1c2636':shade(kind==='office'?'#4f8f99':condoLike?'#7fa6b2':'#5d6f7d');ctx.fill(gp);if(condoLike){ctx.fillStyle=shade('#f4f4f0');ctx.fill(sp);}if(night){ctx.fillStyle='#ffd98e';ctx.fill(lp);}}}
 // vertical sign projecting toward the street (Tokyo), seen face-on
 if(tokyo&&detail&&kind!=='glass'&&seed%3!==2){const zS=zA+len*.15,o0=projection(zS,inner),o1=projection(zS,inner-side*.17);if(o0.w>0&&o1.w>0){const v0=F(1.3),v1=Math.min(.96,v0+F(Math.min(5,storeys-2)));const hh=p=>hU*p.w/800;
  const c=['#ff4f8b','#4fe3ff','#ffd24f','#9b6bff','#ff7b3a'][seed%5],pts=[[o0.x,o0.y-hh(o0)*v0],[o1.x,o1.y-hh(o1)*v0],[o1.x,o1.y-hh(o1)*v1],[o0.x,o0.y-hh(o0)*v1]];
  ctx.save();if(glow){ctx.shadowBlur=16;ctx.shadowColor=c;}poly(pts,glow?c:shade(c,.8));ctx.restore();
  const gl=glow?'#fff8':'#fff6';for(let k=0;k<4;k++){const t0=v0+(v1-v0)*(.1+k*.22),t1=t0+(v1-v0)*.13,yy=(p,t)=>p.y-hh(p)*t,xa=lerp(o0.x,o1.x,.25),xb=lerp(o0.x,o1.x,.75);poly([[xa,yy(o0,t0)],[xb,yy(o1,t0)],[xb,yy(o1,t1)],[xa,yy(o0,t1)]],gl);}}}
 if(bay&&detail&&seed%3===0){const N=14,band=[];for(let i=0;i<=N;i++){const u=i/N;band.push(P(u,1+F(1.6)*Math.sin(u*Math.PI)));}for(let i=N;i>=0;i--){const u=i/N;band.push(P(u,1+F(1.25)*Math.sin(u*Math.PI)));}poly(band,shade(pal[0]));for(const u of [.2,.4,.6,.8])Q(u-.008,1,u+.008,1+F(1.3)*Math.sin(u*Math.PI),shade(pal[1]));}
 // rooftop billboard
 if(!bay&&detail&&seed%4===1&&storeys<12){const b0=1.0,b1=1+F(2.2);Q(.1,b0,.9,b1,glow?['#ff5fa2','#4fe3ff','#ffd24f'][seed%3]:shade(['#f1efe8','#ffd9a8','#cfe8ff'][seed%3]));Q(.18,b0+(b1-b0)*.35,.7,b0+(b1-b0)*.55,'#2a2f38aa');}
}
function drawCrosswalks(){for(let i=0;i<10;i++){const z=i*9000-(world%9000)+4000;if(z<200||z>RENDER_FAR*.6)continue;for(let l=-.94;l<.95;l+=.16)roadStrip(z,z+300,l,l+.08,'#e9e4d6cc');roadStrip(z-260,z-200,-1,1,'#e9e4d6aa');}}
// ---------- 3D trees ----------
// Trees are built in world space: trunk, limbs, canopy clumps and palm fronds have real 3D offsets
// (sideways, along the road and up) and each point is projected like the road, so they show depth
// and parallax as you pass. Canopies are drawn in three batched passes (shade, mid, lit), palms as
// filled fronds (back ones darker, front ones lit), which is cheaper than the old 2D leaflet detail.
function P3(z,lat,dx,dz,hy){const pr=projection(z+dz,lat+dx/VEHICLE.roadHalf);return [pr.x,pr.y-hy*pr.s,pr.s];}
/* Low-poly ball (icosahedron) used for every canopy clump: real 3D faces. Each clump is turned to the angle
   it is seen from, only the faces towards the camera are drawn, and each face is lit by the fixed sun direction,
   so the lit and shadowed sides change as you drive past. */
const ICO=(()=>{const t=(1+Math.sqrt(5))/2,V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(v=>{const n=Math.hypot(...v);return v.map(x=>x/n);});
 const F=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
 return {V,F,N:F.map(f=>{const c=[0,1,2].map(k=>(V[f[0]][k]+V[f[1]][k]+V[f[2]][k])/3),n=Math.hypot(...c);return c.map(x=>x/n);})};})();
const TREE_SUN=(()=>{const v=[-.5,.78,-.38],n=Math.hypot(...v);return v.map(x=>x/n);})();
function canopy3D(z,lat,seed,o){
 /* Rounded sphere clusters placed in 3D (they parallax as you pass), never over the road, drawn in two depth
    layers: the far clumps in shadow tones, the near ones overlapping with a dark underside, lit body and highlight.
    The clump count is fixed per graphics level (not by distance), so nothing pops in as a tree approaches. */
 const rr=rng(seed*97+5),pts=[],sideSign=Math.sign(lat)||1,RH=VEHICLE.roadHalf;
 for(let i=0;i<o.count;i++){const th=rr()*Math.PI*2,d=Math.sqrt(rr()),size=o.R*(.30+rr()*.18)*(o.grow||1);let dx=o.cx+Math.cos(th)*d*o.R;const dz=o.cz+Math.sin(th)*d*o.R,hy=o.H+(rr()-.35)*o.R*o.flat;
  {const L=(lat+dx/RH)*sideSign,min=1.10+size/RH;if(L<min)dx=(min*sideSign-lat)*RH;}
  const [px,py,ps]=P3(z,lat,dx,dz,hy);if(ps<=0)continue;pts.push([px,py,size*ps,dz]);}
 pts.sort((a,b)=>b[3]-a[3]);
 const half=Math.ceil(pts.length/2),back=pts.slice(0,half),front=pts.slice(half),circ=(list,ox,oy,k)=>{ctx.beginPath();for(const [px,py,cr] of list){const X=px+cr*ox,Y=py+cr*oy,R=cr*k;ctx.moveTo(X+R,Y);ctx.arc(X,Y,R,0,Math.PI*2);}ctx.fill();};
 ctx.fillStyle=o.cols.shade;circ(back,0,.1,1);ctx.globalAlpha=.45;ctx.fillStyle=o.cols.mid;circ(back,-.1,-.12,.72);ctx.globalAlpha=1;
 ctx.fillStyle=o.cols.shade;circ(front,.04,.2,1);ctx.fillStyle=o.cols.mid;circ(front,-.08,-.06,.86);
 ctx.fillStyle=o.cols.hi;ctx.globalAlpha=.8;circ(front,-.28,-.34,.34);ctx.globalAlpha=1;
 return pts;}
function trunk3D(z,lat,dxTop,dzTop,H,w0,w1,col,colLit,seg=5){
 const L=[],R=[];for(let i=0;i<=seg;i++){const u=i/seg,bend=u*u,[px,py,ps]=P3(z,lat,dxTop*bend,dzTop*bend,H*u);if(ps<=0)return;const w=(w0+(w1-w0)*u)*ps;L.push([px-w,py]);R.push([px+w,py]);}
 poly([...L,...R.slice().reverse()],col);if(colLit)poly([...L,...R.map((p,i)=>[(p[0]+L[i][0])/2,p[1]]).reverse()],colLit);}
function palm3D(z,lat,seed,o){
 const [bx,by,bs]=P3(z,lat,0,0,0);if(bs<=0)return;
 const lx=o.leanX,lz=o.leanZ;trunk3D(z,lat,lx,lz,o.H,o.w0,o.w1,o.trunk[1],o.trunk[0],o.seg||6);
 if(o.shaft){const [a1,b1,s1]=P3(z,lat,lx,lz,o.H*.86),[a2,b2]=P3(z,lat,lx,lz,o.H);const w=o.w1*1.1*s1;poly([[a1-w,b1],[a1+w,b1],[a2+w*.8,b2],[a2-w*.8,b2]],o.shaft);}
 const cr=[lx,lz,o.H],F=o.fronds,fr=[];
 for(let f=0;f<F;f++){const phi=f/F*Math.PI*2+(((seed>>(f%9))&3)-1.5)*.08,len=o.len*(.85+((seed+f*7)%5)*.07),cdx=Math.cos(phi),cdz=Math.sin(phi);
  const up=o.up*len,dr=o.droop*len,mid=[cr[0]+cdx*len*.5,cr[1]+cdz*len*.5,cr[2]+up],tip=[cr[0]+cdx*len,cr[1]+cdz*len,cr[2]-dr];
  const A=P3(z,lat,cr[0],cr[1],cr[2]),M=P3(z,lat,mid[0],mid[1],mid[2]),T=P3(z,lat,tip[0],tip[1],tip[2]);if(A[2]<=0||M[2]<=0||T[2]<=0)continue;fr.push({A,M,T,depth:cdz,w:o.width*M[2]});}
 fr.sort((a,b)=>b.depth-a.depth);
 for(const q of fr){const back=q.depth>.25,col=back?o.leaf[0]:q.depth>-.4?o.leaf[1]:o.leaf[2];
  const dx=q.T[0]-q.A[0],dy=q.T[1]-q.A[1],n=Math.hypot(dx,dy)||1,nx=-dy/n*q.w,ny=dx/n*q.w;
  ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(q.A[0],q.A[1]);ctx.quadraticCurveTo(q.M[0]+nx,q.M[1]+ny,q.T[0],q.T[1]);ctx.quadraticCurveTo(q.M[0]-nx,q.M[1]-ny,q.A[0],q.A[1]);ctx.fill();
  if(bs>.05&&!back){ctx.strokeStyle=o.leaf[0];ctx.lineWidth=Math.max(.6,q.w*.12);ctx.beginPath();ctx.moveTo(q.A[0],q.A[1]);ctx.quadraticCurveTo(q.M[0],q.M[1],q.T[0],q.T[1]);ctx.stroke();}}
 if(o.nuts&&bs>.04){const [cx2,cy2,cs]=P3(z,lat,lx,lz,o.H-14);ctx.fillStyle=o.nuts;for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(cx2+(i-1)*12*cs,cy2+(i%2)*6*cs,8*cs,0,Math.PI*2);ctx.fill();}}}
function drawSakura(z,side,seed,lateralOverride){
 const lateral=lateralOverride!=null?lateralOverride:side*(1.50+(seed%4)*.11),p=projection(z,lateral),s=p.s;if(s<=.004)return;const x=p.x,y=p.y,a=atmosphere(),night=!a.day,h=(400+(seed%5)*45)*s,R=(310+(seed%4)*35)*s;
 if(s<.006){const cx=x,cy=y-h-R*.25,c=a.sunset?'#e57fa6':night?'#9a4a6e':'#f2a8c4';line(x,y,cx,y-h,a.sunset?'#2e1a24':night?'#1c1216':'#3e2b24',Math.max(1,20*s));ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(cx,cy,R,R*.62,0,0,Math.PI*2);ctx.fill();return;}
 const pal=a.sunset?{shade:'#c4547f',mid:'#f08cb0',hi:'#ffc4d8',spark:'#fff0f4',bark:'#2e1a24',ground:'#ff9ec033'}:night?{shade:'#6e2f4a',mid:'#a9507a',hi:'#d47fa2',spark:'#f0b8cc',bark:'#1c1216',ground:'#a9507a22'}:{shade:'#d77ea0',mid:'#f4abc7',hi:'#ffd8e6',spark:'#ffffff',bark:'#3e2b24',ground:'#f6b7cc44'};
 ctx.fillStyle=pal.ground;ctx.beginPath();ctx.ellipse(x,y+6*s,R*1.05,R*.12,0,0,Math.PI*2);ctx.fill();
 /* 3D: trunk, limbs and canopy clumps placed in world space (see canopy3D) */
 const hU=400+(seed%5)*45,RU=310+(seed%4)*35,lx=(((seed>>2)%7)-3)*22,lz=(((seed>>5)%5)-2)*24,cx=x+lx*s,cy=y-h-R*.25;
 trunk3D(z,lateral,lx,lz,hU,17,10,pal.bark,null,4);
 if(s>.03){ctx.strokeStyle=pal.bark;ctx.lineCap='round';ctx.lineWidth=Math.max(1,11*s);ctx.beginPath();const [tx,ty]=P3(z,lateral,lx,lz,hU);for(const [ox,oz,up] of [[-.55,.1,.35],[.5,-.2,.4],[.05,.5,.55]]){const [ex,ey]=P3(z,lateral,lx+ox*RU,lz+oz*RU,hU+up*RU);ctx.moveTo(tx,ty);ctx.lineTo(ex,ey);}ctx.stroke();ctx.lineCap='butt';}
 canopy3D(z,lateral,seed,{cx:lx,cz:lz,H:hU+RU*.3,R:RU*.92,flat:.7,count:[5,7,9][gfxQ],grow:1.05,cols:pal});
 if(s>.06&&gfxQ>1){const rr=rng(seed*13+1);ctx.fillStyle=pal.spark;for(let i=0;i<10;i++){const ang=rr()*Math.PI*2,d=Math.sqrt(rr()),px=cx+Math.cos(ang)*d*R*1.05,py=cy+Math.sin(ang)*d*R*.6;ctx.fillRect(px,py,Math.max(1,3*s),Math.max(1,3*s));}}
 if(night&&s>.04&&seed%3===0){const lx=cx+side*R*.15,ly=y-h*.72;roundRect(lx-30*s,ly-14*s,60*s,70*s,28*s,'rgba(255,179,71,.25)');roundRect(lx-15*s,ly,30*s,42*s,13*s,'#ff7a3a');line(lx,ly-22*s,lx,ly,'#2a1a14',Math.max(1,2*s));}
}
// ---------- South Bayshore Drive: shade-tree canopy, date palms, hedges ----------
const bHash=n=>{const x=Math.sin(n*12.9898+78.233)*43758.5453;return x-Math.floor(x);};
function bayPalette(){const a=atmosphere();return a.sunset?{shade:'#1f2e2c',mid:'#33573c',hi:'#6f8a4c',spark:'#d9a560',bark:['#5a4448','#352630'],ground:'#1a102830',hedge:['#2c4434','#4c6a44']}
 :!a.day?{shade:'#0f1c14',mid:'#18301f',hi:'#26452c',spark:'#36583a',bark:['#2c2c26','#1c1d18'],ground:'#00000020',hedge:['#13241a','#1d3324']}
 :{shade:'#2b5025',mid:'#4a8634',hi:'#80b547',spark:'#bcdc72',bark:['#7a7262','#544e43'],ground:'#1a2a1440',hedge:['#3b7430','#5a9a40']};}
// Broadleaf shade tree (ficus / mahogany): short forked trunk, wide clumped canopy leaning over the road.
function drawShadeTree(z,side,seed,lat){
 const p=projection(z,lat),s=p.s;if(s<=.004)return;const x=p.x,y=p.y,pal=bayPalette(),a=atmosphere();
 const h=(400+(seed%5)*45)*s,R=(470+(seed%4)*60)*s,cx=x-side*R*.22,cy=y-h-R*.32;
 if(s<.006){line(x,y,cx,y-h,pal.bark[1],Math.max(1,24*s));ctx.fillStyle=pal.mid;ctx.beginPath();ctx.ellipse(cx,cy,R,R*.6,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=pal.shade;ctx.beginPath();ctx.ellipse(cx,cy+R*.22,R*.92,R*.32,0,0,Math.PI*2);ctx.fill();return;}
 if(a.day||a.sunset){ctx.fillStyle=pal.ground;ctx.beginPath();ctx.ellipse(cx,y+6*s,R*1.1,R*.14,0,0,Math.PI*2);ctx.fill();}
 /* 3D: forked trunk and a wide, flat canopy of clumps in world space */
 const hU=400+(seed%5)*45,RU=470+(seed%4)*60,lx=side*RU*.12,lz=(((seed>>4)%5)-2)*30;/* leans away from the road */
 trunk3D(z,lat,lx*.4,lz*.4,hU*.62,20,15,pal.bark[1],pal.bark[0],3);
 if(s>.02){ctx.strokeStyle=pal.bark[1];ctx.lineCap='round';ctx.lineWidth=Math.max(1,18*s);ctx.beginPath();const [fx,fy]=P3(z,lat,lx*.4,lz*.4,hU*.62);for(const [ox,oz] of [[-.5,.15],[.45,-.1],[0,.5]]){const [ex,ey]=P3(z,lat,lx+ox*RU*.6,lz+oz*RU*.6,hU+RU*.1);ctx.moveTo(fx,fy);ctx.lineTo(ex,ey);}ctx.stroke();ctx.lineCap='butt';}
 canopy3D(z,lat,seed*3+1,{cx:lx,cz:lz,H:hU+RU*.3,R:RU*.9,flat:.55,count:[7,10,13][gfxQ],grow:1.12,cols:pal});
}

// Canary Island date palm: thick straight trunk with a diamond leaf-base pattern and a dense round crown.
function drawDatePalm(z,side,seed,lat){
 const p=projection(z,lat),s=p.s;if(s<=.004)return;const x=p.x,y=p.y,pal=bayPalette(),a=atmosphere(),h=(520+(seed%5)*60)*s,tx=x,ty=y-h;
 const leaf=a.sunset?['#2c2a36','#45453a','#6c6648']:!a.day?['#13241a','#1e3424','#2b4630']:['#3f6e2c','#6a9a3e','#9cbf5a'],w=Math.max(1.4,30*s);
 if(a.day||a.sunset){ctx.fillStyle=pal.ground;ctx.beginPath();ctx.ellipse(x,y+5*s,240*s,30*s,0,0,Math.PI*2);ctx.fill();}
 palm3D(z,lat,seed,{H:520+(seed%5)*60,leanX:0,leanZ:0,w0:30,w1:27,seg:2,trunk:[pal.bark[0],pal.bark[1]],fronds:[10,12,14][gfxQ],len:330,up:.12,droop:.55,width:22,leaf:[leaf[0],leaf[1],leaf[2]]});
 if(a.day&&s>.03){const [tx2,ty2]=P3(z,lat,0,0,520+(seed%5)*60);ctx.fillStyle='#d98a2e';for(const dx of [-40,35,-5])ctx.fillRect(tx2+dx*s,ty2+30*s,Math.max(1,16*s),Math.max(1,26*s));}
}

// Trimmed hedge along the sidewalk: road-facing side plus the lit top, sampled along the road's curve.
function drawHedge(z0,z1,lat,hU,seed){
 const pal=bayPalette(),side=Math.sign(lat),n=Math.max(1,Math.ceil((z1-z0)/700)),front=[],top=[],back=[];
 for(let i=0;i<=n;i++){const z=lerp(z0,z1,i/n);if(projection(z,lat).s<=.003)return;front.push(roadPoint(z,lat,0));top.push(roadPoint(z,lat,hU));back.push(roadPoint(z,lat+side*.05,hU));}
 poly([...front,...top.slice().reverse()],pal.hedge[0]);poly([...top,...back.slice().reverse()],pal.hedge[1]);const base=front.map(([x,y],i)=>[x,lerp(y,top[i][1],.18)]);poly([...front,...base.slice().reverse()],pal.shade);
 if(gfxQ>1&&atmosphere().day){const pr=projection(lerp(z0,z1,.5),lat);if(pr.s>.03){ctx.fillStyle='#ffffff14';for(let i=0;i<n;i++){const A=top[i];ctx.fillRect(A[0],A[1],Math.max(1,(front[i+1][0]-A[0])*.6),Math.max(1,(front[i][1]-A[1])*.25));}}}
}
// ---------- I-95 scenery ----------
// Concrete sound wall (about 4.5 m) with panel joints and a lighter cap; palms show above it.
function drawSoundWall(z0,z1,side){const lat=side*1.5,hU=540,a=atmosphere(),c=a.sunset?'#b49a9a':a.day?'#cfcac0':'#4c4a5c',c2=a.sunset?'#9c8288':a.day?'#b8b2a6':'#3c3a4c';
 const P=(z,h)=>roadPoint(z,lat,h);if(projection(Math.max(z0,1),lat).s<=0)return;poly([P(z0,0),P(z1,0),P(z1,hU),P(z0,hU)],c);poly([P(z0,hU),P(z1,hU),P(z1,hU+24),P(z0,hU+24)],c2);
 for(const f of [.25,.5,.75]){const z=lerp(z0,z1,f),A=P(z,0),B=P(z,hU);line(A[0],A[1],B[0],B[1],c2,Math.max(1,projection(Math.max(z,1),lat).s*6));}}
// Royal palm: tall smooth grey trunk with a green crownshaft and a tidy crown.
function drawRoyalPalm(z,side,seed,lat){const p=projection(z,lat),s=p.s;if(s<=.004)return;const a=atmosphere(),x=p.x,y=p.y,h=(980+(seed%5)*90)*s,w=Math.max(1.2,24*s),trunk=a.sunset?'#a89a9a':a.day?'#c9c6bc':'#4a4a52',shaft=a.sunset?'#5a7a4a':a.day?'#6aa04a':'#22402a',leaf=a.sunset?['#3a3a30','#5a5a3a']:a.day?['#2f7a36','#4f9d45']:['#16301f','#22402a'];
 palm3D(z,lat,seed,{H:980+(seed%5)*90,leanX:(((seed>>3)%5)-2)*10,leanZ:(((seed>>5)%5)-2)*10,w0:24,w1:16,seg:3,trunk:[trunk,a.sunset?'#8a7e80':a.day?'#a9a69c':'#3a3a42'],shaft,fronds:10,len:400,up:.32,droop:.38,width:26,leaf:[leaf[0],leaf[1],leaf[1]]});}

// Lake fountain: a white spray plume and ripple ring.
function drawFountain(z,lat,seed){const p=projection(z,lat),s=p.s;if(s<=.004)return;const a=atmosphere(),x=p.x,y=p.y,hh=(260+Math.sin(simTime*3+seed)*20)*s,col=a.day||a.sunset?'rgba(255,255,255,.85)':'rgba(200,210,230,.6)';
 ctx.fillStyle=a.day?'rgba(255,255,255,.35)':'rgba(200,210,230,.25)';ctx.beginPath();ctx.ellipse(x,y,90*s,14*s,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(x-30*s,y);ctx.quadraticCurveTo(x-8*s,y-hh*.6,x,y-hh);ctx.quadraticCurveTo(x+8*s,y-hh*.6,x+30*s,y);ctx.closePath();ctx.fill();}
// Low Mediterranean-revival house behind a garden wall: white stucco, terracotta roof.
function drawStuccoHouse(z,lat,seed){const p=projection(z,lat),s=p.s;if(s<=.004)return;const a=atmosphere(),x=p.x,y=p.y,w=(560+(seed%3)*80)*s,h=(300+(seed%2)*160)*s,wall=a.sunset?'#f0d8c8':a.day?'#f6f1e6':'#8a8498',roof=a.sunset?'#c0603e':a.day?'#c8643a':'#5a3a40',win=a.day?'#3a4a58':'#ffd98e';
 roundRect(x-w/2,y-h,w,h,2*s,wall);poly([[x-w*.58,y-h],[x,y-h-130*s],[x+w*.58,y-h]],roof);for(const f of [-.28,0,.28])roundRect(x+f*w-28*s,y-h*.62,56*s,60*s,3*s,win);roundRect(x-w*.62,y-60*s,w*1.24,60*s,2*s,wall);}
function drawToro(z,side,lateral){
 const p=projection(z,lateral),s=p.s;if(s<=.01)return;const x=p.x,y=p.y,st=atmosphere().sunset?['#8a7686','#5e4c5c']:atmosphere().day?['#a7a69c','#76766c']:['#4a4e4c','#2e3230'];
 roundRect(x-40*s,y-30*s,80*s,30*s,3*s,st[1]);roundRect(x-14*s,y-150*s,28*s,122*s,3*s,st[0]);roundRect(x-48*s,y-175*s,96*s,28*s,4*s,st[1]);
 roundRect(x-32*s,y-235*s,64*s,62*s,4*s,st[0]);ctx.save();ctx.fillStyle=atmosphere().day?'#2a2a26':'#ffb45c';if(!atmosphere().day){ctx.shadowColor='#ffb45c';ctx.shadowBlur=16*s;}ctx.fillRect(x-16*s,y-222*s,32*s,34*s);ctx.restore();
 poly([[x-70*s,y-232*s],[x+70*s,y-232*s],[x+30*s,y-275*s],[x-30*s,y-275*s]],st[1]);roundRect(x-8*s,y-292*s,16*s,20*s,6*s,st[0]);
}
// Japanese architecture for the Tokyo routes, drawn as frontal facades like the other roadside sprites.
function jpPalette(){const a=atmosphere(),day=a.day&&!a.sunset,ss=a.sunset;return {
 tile:day?'#3b3e47':ss?'#3a2f44':'#16171e',tileHi:day?'#6a6e7a':ss?'#7a5a72':'#2c2e38',
 ver:day?'#c23b2c':ss?'#a8343a':'#4a1c20',wood:day?'#5b3b27':ss?'#4c2e2c':'#24170f',woodHi:day?'#7a5236':ss?'#6a4038':'#33221a',
 plaster:day?'#ede6d4':ss?'#e8c9b4':'#5c566a',stone:day?'#a8a294':ss?'#8c7a84':'#3a3a3e',glow:a.day?null:'#ffbe6a',dark:a.day?'#1c1612':'#ffcf88',noren:day?'#24346a':ss?'#2c2a5a':'#141a34'};}
// A tiled roof whose eave curves up at both tips: bottom edge at yb, ridge height rh above it.
function jpRoof(x,yb,rw,topw,rh,lift,col,hi){ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(x-rw/2,yb-lift);ctx.quadraticCurveTo(x-rw*.36,yb+lift*.15,x-rw*.2,yb);ctx.lineTo(x+rw*.2,yb);ctx.quadraticCurveTo(x+rw*.36,yb+lift*.15,x+rw/2,yb-lift);
 ctx.quadraticCurveTo(x+topw*.75,yb-rh*.45,x+topw/2,yb-rh);ctx.lineTo(x-topw/2,yb-rh);ctx.quadraticCurveTo(x-topw*.75,yb-rh*.45,x-rw/2,yb-lift);ctx.closePath();ctx.fill();
 if(rw>18){ctx.strokeStyle=hi;ctx.lineWidth=Math.max(1,rh*.08);ctx.beginPath();ctx.moveTo(x-rw/2,yb-lift);ctx.quadraticCurveTo(x-rw*.36,yb+lift*.15,x-rw*.2,yb);ctx.lineTo(x+rw*.2,yb);ctx.quadraticCurveTo(x+rw*.36,yb+lift*.15,x+rw/2,yb-lift);ctx.stroke();}}
// Five-storey pagoda (about 32 m): stone plinth, five shrinking storeys with deep curved eaves, bronze spire.
function drawPagoda(z,lat,seed){const p=projection(z,lat),s=p.s;if(s<=.002)return;const P=jpPalette(),x=p.x;let y=p.y;const body=seed%2?P.ver:P.wood;
 roundRect(x-520*s,y-110*s,1040*s,110*s,3*s,P.stone);y-=110*s;
 for(let i=0;i<5;i++){const k=1-i*.085,bw=560*k*s,bh=(i?250:330)*s,rw=bw*2.05,rh=150*s,lift=70*s*k;
  roundRect(x-bw/2,y-bh,bw,bh,0,body);
  if(bw>14){ctx.fillStyle=P.plaster;ctx.fillRect(x-bw/2,y-bh*.92,bw,bh*.16);for(const f of [-.33,0,.33]){ctx.fillStyle=P.glow&&i===0?P.glow:P.dark;ctx.fillRect(x+f*bw-bw*.09,y-bh*.62,bw*.18,bh*.5);}}
  y-=bh;jpRoof(x,y+rh*.25,rw,bw*.82,rh,lift,P.tile,P.tileHi);y-=rh*.75;}
 line(x,y,x,y-640*s,'#7a6a4a',Math.max(1,22*s));for(let r=1;r<=9;r++){const yy=y-r*56*s;line(x-38*s,yy,x+38*s,yy,'#8c7a52',Math.max(1,10*s));}
 ctx.fillStyle='#c9a24a';ctx.beginPath();ctx.arc(x,y-660*s,Math.max(1,26*s),0,Math.PI*2);ctx.fill();}
// Temple hall: stone podium, vermilion columns, white upper walls, a huge hip-and-gable roof with ridge horns.
function drawTemple(z,lat,seed){const p=projection(z,lat),s=p.s;if(s<=.002)return;const P=jpPalette(),x=p.x,y=p.y,w=1700*s,base=140*s,col=420*s;
 roundRect(x-w*.58,y-base,w*1.16,base,2*s,P.stone);roundRect(x-w*.12,y-base*.5,w*.24,base*.5,0,P.stone);
 const yt=y-base-col;ctx.fillStyle=P.plaster;ctx.fillRect(x-w/2,yt,w,col);
 if(w>40){ctx.fillStyle=P.glow||P.dark;ctx.fillRect(x-w*.3,yt+col*.3,w*.6,col*.7);ctx.fillStyle=P.wood;for(let i=0;i<=12;i++)ctx.fillRect(x-w*.3+i*w*.05-1,yt+col*.3,Math.max(1,w*.006),col*.7);}
 for(let i=0;i<7;i++){const cx=x-w/2+i*w/6;ctx.fillStyle=P.ver;ctx.fillRect(cx-w*.016,yt,w*.032,col);}
 ctx.fillStyle=P.ver;ctx.fillRect(x-w*.52,yt-34*s,w*1.04,34*s);
 jpRoof(x,yt-20*s,w*1.5,w*.95,320*s,110*s,P.tile,P.tileHi);
 const ry=yt-340*s;poly([[x-w*.3,ry],[x+w*.3,ry],[x+w*.2,ry-230*s],[x-w*.2,ry-230*s]],P.tile);
 poly([[x-w*.13,ry],[x+w*.13,ry],[x,ry-200*s]],P.wood);ctx.fillStyle=P.tileHi;ctx.fillRect(x-w*.24,ry-250*s,w*.48,28*s);
 for(const sd of [-1,1])poly([[x+sd*w*.24,ry-222*s],[x+sd*w*.30,ry-300*s],[x+sd*w*.21,ry-250*s]],P.tile);}
// Kyoto-style machiya townhouse: lattice ground floor, low upper storey with slatted windows, tiled eaves.
function drawMachiya(z,lat,seed){const p=projection(z,lat),s=p.s;if(s<=.003)return;const P=jpPalette(),x=p.x,y=p.y,w=(720+(seed%3)*60)*s,g=300*s,u=230*s;
 ctx.fillStyle=P.wood;ctx.fillRect(x-w/2,y-g,w,g);
 const lit=P.glow&&seed%3!==1;if(w>30){ctx.fillStyle=lit?P.glow:P.dark;ctx.fillRect(x-w*.44,y-g*.86,w*.62,g*.78);ctx.fillStyle=P.woodHi;const n=Math.min(22,Math.floor(w/4));for(let i=0;i<=n;i++)ctx.fillRect(x-w*.44+i*w*.62/n-.5,y-g*.86,Math.max(1,w*.008),g*.78);
  ctx.fillStyle=P.noren;ctx.fillRect(x+w*.24,y-g*.86,w*.18,g*.34);ctx.fillStyle=P.plaster;ctx.fillRect(x+w*.32,y-g*.86,Math.max(1,w*.008),g*.34);}
 jpRoof(x,y-g+12*s,w*1.08,w*.98,70*s,10*s,P.tile,P.tileHi);
 const yu=y-g-58*s;ctx.fillStyle=P.plaster;ctx.fillRect(x-w/2,yu-u,w,u);
 if(w>30){ctx.fillStyle=lit?P.glow:P.dark;ctx.fillRect(x-w*.3,yu-u*.75,w*.6,u*.5);ctx.fillStyle=P.plaster;const n=Math.min(16,Math.floor(w/6));for(let i=0;i<=n;i++)ctx.fillRect(x-w*.3+i*w*.6/n-.5,yu-u*.75,Math.max(1,w*.012),u*.5);}
 jpRoof(x,yu-u+14*s,w*1.14,w*1.02,90*s,12*s,P.tile,P.tileHi);
 if(P.glow&&seed%2===0&&w>30){ctx.fillStyle='#ff5a3a';ctx.beginPath();ctx.ellipse(x+w*.46,y-g*.95,9*s,13*s,0,0,Math.PI*2);ctx.fill();}}
// Roadside Japanese buildings on the Tokyo routes. Own pass (not tied to the tree rows) so Low graphics shows them too.
function pushJapanArch(objects,near){if(routeSettings().landscape!=='tokyo'||routeSettings().street)return;const step=2100,far=Math.min(RENDER_FAR,gfxQ<1?60000:90000);
 for(let w0=Math.floor((world+near)/step)*step;w0<world+far;w0+=step){const z=w0-world+700;if(z<=near||z>far||inTunnel(z))continue;const n=Math.round(w0/step),sc=sceneAt(w0),seed=(Math.imul(n,2654435761)>>>0);
  if(sc==='canal'){/* machiya terrace across the canal and behind the right-hand sakura, broken by the odd pagoda */
   if(n%9<6&&!exitOpenAt(z,-1))objects.push({z:z+1,draw:()=>drawMachiya(z,-4.25,seed)});
   if(n%31===7&&!exitOpenAt(z,1))objects.push({z:z+2,draw:()=>drawPagoda(z,4.6,seed)});else if(n%7<4&&!exitOpenAt(z,1))objects.push({z:z+1,draw:()=>drawMachiya(z,3.1+(n%2)*.15,seed>>>3)});}
  else if(sc==='fuji'){/* temple precincts on the open land below Fuji */
   /* the sea is on the right here, so everything stands on the left-hand land */
   const k=n%14;if(exitOpenAt(z,-1)){}else if(k===2)objects.push({z:z+2,draw:()=>drawTemple(z,-3.9,seed)});else if(k===6)objects.push({z:z+2,draw:()=>drawPagoda(z,-4.8,seed)});else if(k===10)objects.push({z:z+2,draw:()=>drawTemple(z,-5.4,seed+1)});else if(k>=11&&!exitOpenAt(z,-1))objects.push({z:z+1,draw:()=>drawMachiya(z,-2.9,seed)});}
  else if(sc==='bay'&&n%23===11&&!exitOpenAt(z,-1))objects.push({z:z+2,draw:()=>drawPagoda(z,-5.2,seed)});}}
// Distant Japanese silhouettes on the sky canvas: a castle keep under Fuji, pagodas over the canal town.
function paintJpSkyline(c,pal,horizon,scene){const roof=pal.far[2],wall=pal.far[0];
 const mound=(x,top,w)=>{c.fillStyle=pal.far[1];c.beginPath();c.moveTo(x-w,horizon+H*.06);c.quadraticCurveTo(x-w*.45,top,x,top);c.quadraticCurveTo(x+w*.45,top,x+w,horizon+H*.06);c.closePath();c.fill();};
 const flare=(x,yb,w,h)=>{c.fillStyle=roof;c.beginPath();c.moveTo(x-w/2,yb-h*.18);c.quadraticCurveTo(x-w*.3,yb+h*.05,x-w*.15,yb);c.lineTo(x+w*.15,yb);c.quadraticCurveTo(x+w*.3,yb+h*.05,x+w/2,yb-h*.18);c.lineTo(x+w*.28,yb-h);c.lineTo(x-w*.28,yb-h);c.closePath();c.fill();};
 const pagoda=(x,base,sc)=>{let y=base;for(let i=0;i<5;i++){const k=1-i*.09,bw=7*sc*k;c.fillStyle=wall;c.fillRect(x-bw/2,y-5*sc,bw,5*sc);y-=5*sc;flare(x,y+1.2*sc,bw*2.1,3*sc);y-=2.2*sc;}c.fillStyle=roof;c.fillRect(x-.6,y-9*sc,1.2,9*sc);};
 if(scene==='fuji'){const x=W*.16,b=horizon-H*.045;mound(x,b+H*.004,W*.09);const u=H*.006;c.fillStyle=pal.far[1];c.beginPath();c.moveTo(x-9*u,b);c.lineTo(x-7*u,b-3*u);c.lineTo(x+7*u,b-3*u);c.lineTo(x+9*u,b);c.closePath();c.fill();
  let y=b-3*u;[[11,3.2],[8.5,2.8],[6,2.5]].forEach(([w,h])=>{c.fillStyle=wall;c.fillRect(x-w*u*.42,y-h*u,w*u*.84,h*u);y-=h*u;flare(x,y+.8*u,w*u*1.25,1.6*u);y-=1.2*u;});c.fillStyle=roof;c.fillRect(x-u*.2,y-1.4*u,u*.4,1.4*u);
  mound(W*.29,horizon-H*.03,W*.05);pagoda(W*.29,horizon-H*.028,H*.0042);}
 else if(scene==='canal'){mound(W*.62,horizon-H*.04,W*.06);pagoda(W*.62,horizon-H*.038,H*.0048);mound(W*.93,horizon-H*.03,W*.05);pagoda(W*.93,horizon-H*.028,H*.0036);}
 else if(scene==='bay'){mound(W*.06,horizon-H*.03,W*.05);pagoda(W*.06,horizon-H*.028,H*.0034);}}
function drawTorii(z,side,seed){
 const lateral=side*1.62,p=projection(z,lateral),s=p.s;if(s<=0)return;const x=p.x,y=p.y,w=520*s,h=620*s,red=atmosphere().day&&!atmosphere().sunset?'#d8342c':'#c22a2a';
 drawFooting(z,lateral,.3,160);
 for(const dx of [-.36,.36])roundRect(x+dx*w-14*s,y-h,28*s,h,4*s,red);
 roundRect(x-w*.46,y-h*.72,w*.92,26*s,3*s,red);
 poly([[x-w*.6,y-h-20*s],[x+w*.6,y-h-20*s],[x+w*.52,y-h+22*s],[x-w*.52,y-h+22*s]],'#1c1414');
 poly([[x-w*.56,y-h+16*s],[x+w*.56,y-h+16*s],[x+w*.5,y-h+42*s],[x-w*.5,y-h+42*s]],red);
}
function drawGrass(near){
 const a=atmosphere(),land=routeSettings().landscape,florida=land!=='tokyo';
 const cols=a.day?(florida?['#5f8a43','#6a9449']:['#5a7f44','#64894b']):(florida?['#1d3828','#21402d']:['#1c3527','#203b2b']);
 const step=2600,start=Math.floor((world+near)/step)*step;
 for(let w0=start;w0<world+RENDER_FAR;w0+=step){const z1=Math.max(near,w0-world),z2=Math.min(RENDER_FAR,w0+step-world);if(z2<=z1)continue;const c=cols[Math.floor(w0/step)&1];roadStrip(z1,z2,-40,-1.2,c);roadStrip(z1,z2,1.2,40,c);}
 // Darker worn edge and a soft drainage line beside the shoulders.
 for(const side of [-1,1]){roadStrip(near,RENDER_FAR,side<0?-1.6:1.2,side<0?-1.2:1.6,a.day?'#55623f55':'#0d1d1655');}
}
function drawHaze(){
 const a=atmosphere(),top=projection(RENDER_FAR).y,bottom=projection(42000).y;if(!(bottom>top))return;
 const col=a.sunset?'255,150,120':a.day?(a.fog?'200,210,214':'196,222,232'):a.fog?'120,140,146':'40,62,78';
 const g=ctx.createLinearGradient(0,top-H*.05,0,bottom);g.addColorStop(0,`rgba(${col},0)`);g.addColorStop(.25,`rgba(${col},${a.sunset?.40:a.day?.26:.30})`);g.addColorStop(1,`rgba(${col},0)`);
 ctx.fillStyle=g;ctx.fillRect(-W,top-H*.05,W*3,bottom-top+H*.05);
}
function sunsetGrade(){
 if(activeView()!=='bird'){const v=ctx.createRadialGradient(W*.5,H*.55,Math.min(W,H)*.35,W*.5,H*.55,Math.max(W,H)*.75);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(4,6,14,.38)');ctx.fillStyle=v;ctx.fillRect(0,0,W,H);}
 if(!atmosphere().sunset||activeView()==='bird')return;
 ctx.save();ctx.globalCompositeOperation='soft-light';const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#ff8a5a');g.addColorStop(.45,'#ff9e5e');g.addColorStop(1,'#7a3a9a');ctx.fillStyle=g;ctx.globalAlpha=.55;ctx.fillRect(0,0,W,H);ctx.restore();
}
function drawPetals(){
 if(routeSettings().landscape!=='tokyo'||onSpeedway()||inTunnel()||atmosphere().wet>.3||atmosphere().snow)return;
 ctx.save();const n=34;for(let i=0;i<n;i++){const raw=Math.sin(i*51.7+3)*9137.13,sd=raw-Math.floor(raw),x=((sd*W*1.3+weatherClock*(30+sd*40)+speed*weatherClock*.15)%(W+60))-30,y=((Math.sin(i*12.9)*.5+.5)*H+weatherClock*(28+sd*30))%(H+40)-20,rot=weatherClock*(1+sd*2)+i;
  ctx.translate(x,y);ctx.rotate(rot);ctx.fillStyle=i%3?'#ffc3d8dd':'#ff9fc0dd';ctx.beginPath();ctx.ellipse(0,0,4+sd*3,2+sd*1.5,0,0,Math.PI*2);ctx.fill();ctx.setTransform(1,0,0,1,0,0);ctx.setTransform(DPR,0,0,DPR,0,0);}
 ctx.restore();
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
  ctx.rotate(isPlayer?bikeLean():steer*.3);window.NinjaPoses.draw(ctx,c,bikePitch,brake,isPlayer?paints[helmetPaint]:null);ctx.restore();return;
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
 const c=paints[paint],b=birdMetrics(),length=VEHICLE.playerLength*b.scale;ctx.save();ctx.translate(x,y);ctx.rotate(mode==='lobby'?0:(isBike()?carHeading:visYaw));
 if(isRoadster()&&rocketAltitude){ctx.fillStyle='#0007';ctx.beginPath();ctx.ellipse(rocketAltitude*2,rocketAltitude*4,w*.6,length*.48,0,0,Math.PI*2);ctx.fill();const lift=1+rocketAltitude*.035;ctx.scale(lift,lift);ctx.rotate(roadsterRoll);}
 if(isBike()){if(bikePitch>.01){ctx.fillStyle='#0006';ctx.beginPath();ctx.ellipse(0,0,w*.58,length*.48,0,0,Math.PI*2);ctx.fill();ctx.translate(0,length*.35);ctx.scale(1,Math.cos(bikePitch));ctx.translate(0,-length*.35);}roundRect(-w*.16,-length*.48,w*.32,length*.96,w*.14,'#030c12');poly([[-w*.38,-length*.31],[0,-length*.48],[w*.38,-length*.31],[w*.48,length*.1],[0,length*.38],[-w*.48,length*.1]],c[1]);line(-w*.33,-length*.16,-w*.31,length*.15,'#9ad970',2);line(w*.33,-length*.16,w*.31,length*.15,'#9ad970',2);roundRect(-w*.34,-length*.04,w*.68,length*.35,w*.2,'#10222d');ctx.fillStyle='#4c6874';ctx.beginPath();ctx.arc(0,-length*.06,w*.31,0,Math.PI*2);ctx.fill();line(-w*.2,length*.35,w*.2,length*.35,'#f77969',2);ctx.restore();return;}
 if(!isBike()&&window.SupercarArt&&SupercarArt.drawTop(ctx,model,c,w,length)){ctx.restore();return;}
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
 ctx.save();ctx.translate(x,y);ctx.rotate(clamp(frontWheelAngle*14,-2.6,2.6));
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
  cabinText(gearIndex+1,x+w*.17,y+h*.84,h*.44,'#d7eff4','center');cabinText(dispSpeed(),x+w*.82,y+h*.83,h*.48,'#eff4ec','center');cabinText('GEAR',x+w*.17,y+h*.96,h*.085,'#92a7b8','center');cabinText(SPU(),x+w*.82,y+h*.96,h*.085,'#92a7b8','center');
  cabinText('TRACK',x+w*.5,y+h*.64,h*.12,'#d8e6e9','center');cabinText(Math.round(boost)+'%  BOOST',x+w*.5,y+h*.86,h*.10,'#7bbcc9','center');
 }else{
  const r=h*.58;gauge(x+w*.5,y+h*.5,r,engineRPM/1000,currentCar().redline/1000,'RPM','×1000');
  cabinText(dispSpeed(),x+w*.5,y+h*.70,h*.37,'#e7f2ee','center');cabinText(SPU(),x+w*.5,y+h*.89,h*.09,'#a5b9c3','center');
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
  gauge(cx-cw*.29,cy,gr,engineRPM/1000,currentCar().redline/1000,'RPM','×1000');gauge(cx+cw*.29,cy,gr,toU(speed),toU(topSpeed),SPU(),SPU());
  cabinText(dispSpeed(),cx,cy+ch*.13,ch*.425,'#e6f1f0','center');cabinText('D'+(gearIndex+1),cx,cy-ch*.21,ch*.15,'#70b7c9','center');cabinText('SPORT +',cx,cy+ch*.41,ch*.10,'#b2c4cd','center');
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
 cabinText(gearIndex+1,cx-cw*.32,cy+ch*.25,ch*.38,'#b8dbe1','center');cabinText(dispSpeed(),cx,cy+ch*.26,ch*.50,'#f1f3e8','center');cabinText(SPU(),cx,cy+ch*.42,ch*.075,'#94aeb9','center');cabinText('CORSA',cx+cw*.27,cy+ch*.09,ch*.12,accent,'center');cabinText('HYBRID AWD',cx+cw*.27,cy+ch*.32,ch*.075,'#94aeb9','center');
 // The center spine carries the portrait display and flip-up red starter cover.
 cabinPoly([[.57,.66],[.70,.66],[.75,1],[.52,1]],'#25313a');line(cabinX(.57),H*.67,cabinX(.52),H,'#8c9b9d',2);line(cabinX(.70),H*.67,cabinX(.75),H,'#8c9b9d',2);
 const sw=W*.108,sh=Math.min(H*.22,sw*1.5),sx=cabinX(.637)-sw*.5,sy=H*.715;cabinMap(sx,sy,sw,sh,'#bece7a');
 cabinPanel(.595,.949,.086,.034,2,'#030a10');cabinPanel(.62,.948,.034,.019,2,'#bd4b3e');cabinText('START',cabinX(.637),H*.977,Math.min(H*.01,W*.016),'#b8c4c6','center');
 for(const n of [.567,.708,.17,.93]){const x=cabinX(n),y=H*(n===.17||n===.93?.666:.655),rw=Math.min(W*.034,H*.055),rh=H*.024;poly([[x-rw,y],[x-rw*.65,y-rh],[x+rw*.65,y-rh],[x+rw,y],[x+rw*.65,y+rh],[x-rw*.65,y+rh]],'#8b989a');poly([[x-rw*.82,y],[x-rw*.55,y-rh*.70],[x+rw*.55,y-rh*.70],[x+rw*.82,y],[x+rw*.55,y+rh*.70],[x-rw*.55,y+rh*.70]],'#051018');line(x-rw*.64,y,x+rw*.64,y,'#6e838b',2);}
 const pw=W*.19,px=cabinX(.837)-pw*.5,py=H*.642,ph=Math.min(H*.065,pw*.25);roundRect(px-3,py-3,pw+6,ph+6,4,'#02080d');roundRect(px,py,pw,ph,2,'#0b1925');cabinText(dispSpeed()+' '+SPU(),px+pw*.07,py+ph*.70,ph*.38,'#dce8e7');cabinText('V12  /  '+Math.round(engineRPM)+' RPM',px+pw*.51,py+ph*.70,ph*.19,accent);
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
 cabinText(dispSpeed(),sx+sw*.19,sy+sh*.28,sh*.23,'#e5edf0','center');cabinText('KM/H    D',sx+sw*.19,sy+sh*.39,sh*.065,'#91a7b6','center');
 cabinText('ROCKET',sx+sw*.07,sy+sh*.55,sh*.08,'#b4c7d3');cabinText(aeroMode==='grip'?'FAN GRIP':aeroMode==='drag'?'LOW DRAG':'ROAD MODE',sx+sw*.07,sy+sh*.70,sh*.065,'#83b5c0');cabinText('ALT  '+rocketAltitude.toFixed(1)+' M',sx+sw*.07,sy+sh*.85,sh*.062,'#aebec7');
 const ax=sx+sw*.70,ay=sy+sh*.43;poly([[ax-sw*.12,ay+sh*.13],[ax-sw*.16,ay-sh*.02],[ax-sw*.09,ay-sh*.11],[ax+sw*.09,ay-sh*.11],[ax+sw*.16,ay-sh*.02],[ax+sw*.12,ay+sh*.13]],'#7e8b95');poly([[ax-sw*.08,ay-sh*.09],[ax+sw*.08,ay-sh*.09],[ax+sw*.11,ay],[ax-sw*.11,ay]],'#243446');line(ax-sw*.12,ay+sh*.07,ax+sw*.12,ay+sh*.07,'#c43c4d',2);
 cabinText(attachment?attachment.toUpperCase():'THRUST  '+Math.round(boost)+'%',sx+sw*.52,sy+sh*.72,sh*.065,'#d8c4c9');cabinText('SPACE LIFT   T AERO',sx+sw*.52,sy+sh*.90,sh*.055,'#7d98a9');
 const x=cabinX(.385),y=H*.825,r=Math.min(H*.205,W*.19);ctx.save();ctx.translate(x,y);ctx.rotate(clamp(frontWheelAngle*14,-2.6,2.6));
 // Open-top squared yoke, metallic frame, and broad central airbag.
 for(const side of [-1,1]){ctx.strokeStyle='#a8b2b5';ctx.lineWidth=r*.13;ctx.beginPath();ctx.moveTo(side*r*.33,-r*.24);ctx.lineTo(side*r*.90,-r*.30);ctx.quadraticCurveTo(side*r*1.03,r*.02,side*r*.87,r*.46);ctx.lineTo(side*r*.36,r*.49);ctx.stroke();ctx.strokeStyle='#131e29';ctx.lineWidth=r*.22;ctx.beginPath();ctx.moveTo(side*r*.9,-r*.27);ctx.quadraticCurveTo(side*r*1.02,r*.05,side*r*.87,r*.44);ctx.stroke();line(side*r*.3,r*.08,side*r*.84,r*.06,'#263542',r*.17);roundRect(side<0?-r*.80:r*.55,-r*.14,r*.25,r*.09,3,'#657782');}
 poly([[-r*.38,-r*.29],[r*.38,-r*.29],[r*.43,r*.25],[r*.24,r*.51],[-r*.24,r*.51],[-r*.43,r*.25]],'#28333e');line(-r*.15,r*.30,r*.15,r*.30,'#5f6b76',1);ctx.restore();cabinMirrors();
}
let bikeLeanAngle=0,bikeLeanVel=0,bikeLeanTarget=0;
function bikeLean(){return bikeLeanAngle;}// tan(lean) = lateral acceleration / g, set in handling()
function bikeMirror(side,x,y,w,h){
 const outer=side==='left'?-1:1,joinX=side==='left'?W*.29:W*.71,joinY=model==='ninja'?H*.5:H*.73;line(joinX,joinY,x+w*.5,y+h*.88,'#7e8c91',Math.max(2,H*.005));line(joinX,joinY,x+w*.5,y+h*.88,'#1b2a33',Math.max(1,H*.002));
 const shape=[[x+w*.05,y+h*.18],[x+w*.72,y],[x+w*.98,y+h*.30],[x+w*.86,y+h*.86],[x+w*.32,y+h],[x,y+h*.67]];
 ctx.save();ctx.beginPath();shape.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();ctx.clip();drawMirror(side,x,y,w,h);ctx.restore();poly(shape,'#ffffff00','#71858e');
 if(traffic.some(t=>(outer<0?t.x<playerX-.12:t.x>playerX+.12)&&Math.abs(t.x-playerX)<.85&&t.z<playerFront()+100&&t.z+(t.length||440)>-40)){ctx.fillStyle='#f4bd59';ctx.beginPath();ctx.arc(x+w*(outer<0?.76:.24),y+h*.25,3,0,Math.PI*2);ctx.fill();}
}
// Ninja H2 rider's view, from the reference POV photos: smoked double-bubble screen, round tach + LCD,
// fluid reservoirs, black top clamp with green fork caps and the steering damper, clip-ons, angular mirrors, tank.
function drawNinjaCockpit(){
 // Traced from the rider-POV photo (1280x720). Everything sits on one dark inner-fairing/frame mass.
 const bank=0,lift=-bikePitch*.38*H+H*.08,c=paints[paint]||paints.silver,sc=Math.min(W/1280,H/720)*1.0,P=(x,y)=>[W*.5+(x-640)*sc,H-(720-y)*sc],Q=pts=>pts.map(([x,y])=>P(x,y)),k=sc;// even scale, anchored bottom-centre
 const shape=(pts,fill,stroke,lw)=>{const q=Q(pts);ctx.beginPath();q.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=(lw||2)*k;ctx.stroke();}};
 const circ=(x,y,r,fill)=>{const [a,b]=P(x,y);ctx.fillStyle=fill;ctx.beginPath();ctx.arc(a,b,r*k,0,Math.PI*2);ctx.fill();};
 ctx.save();ctx.translate(W*.5,H+lift);ctx.rotate(bank);ctx.translate(-W*.5,-H);
 // windscreen (smoked, double bubble) behind everything
 shape([[452,305],[470,262],[525,215],[600,188],[672,181],[750,190],[815,215],[870,258],[905,305]],'#1a1f2599','#0c0f12',2);
 shape([[452,305],[480,270],[540,250],[600,244],[640,262],[700,262],[745,244],[810,250],[870,272],[905,305]],'#0d1013aa');
 // inner fairing + frame: one continuous dark mass from the screen base to the tank
 shape([[386,418],[446,300],[540,282],[670,276],[800,282],[908,300],[978,428],[1020,560],[1060,1200],[280,1200],[330,560]],'#0e1013');
 shape([[386,418],[446,300],[470,302],[430,410]],'#1b1f24');shape([[978,428],[908,300],[885,302],[930,420]],'#1b1f24');// fairing edges catching light
 // instrument binnacle, round tach, LCD
 shape([[575,318],[620,302],[700,300],[780,318],[790,405],[700,425],[600,422],[570,395]],'#07090b');
 circ(648,368,62,'#1a1d21');circ(648,368,54,'#0b0d10');
 {const [cx,cy]=P(648,368),r=54*k;for(let i=0;i<=12;i++){const a=Math.PI*.8+i/12*Math.PI*1.4;line(cx+Math.cos(a)*r*.74,cy+Math.sin(a)*r*.74,cx+Math.cos(a)*r*.9,cy+Math.sin(a)*r*.9,i>=10?'#ff3b30':'#e9583f',2*k);}
  const na=Math.PI*.8+Math.min(1,engineRPM/currentCar().redline)*Math.PI*1.4;line(cx,cy,cx+Math.cos(na)*r*.82,cy+Math.sin(na)*r*.82,'#ff2a1f',3*k);circ(648,368,6,'#30353a');}
 shape([[672,340],[770,340],[770,396],[672,396]],'#05070a','#2b3036',2);shape([[678,346],[764,346],[764,390],[678,390]],'#1d2b33');
 {const [a,b]=P(690,384);cabinText(String(gearIndex+1),a,b,22*k,'#b8f5c8','center');const [d,e]=P(738,380);cabinText(String(dispSpeed()),d,e,20*k,'#e8eef0','center');}
 // fluid reservoirs on the dash, ignition key
 for(const [x,y] of [[512,388],[838,392]]){shape([[x-20,y-14],[x+20,y-14],[x+18,y+26],[x-18,y+26]],'#15181b','#2a2f34',1.5);circ(x,y-14,20,'#2b3035');circ(x,y-14,12,'#4a5056');}
 shape([[700,420],[730,420],[734,452],[696,452]],'#111316');circ(715,436,16,'#1b1e22');shape([[709,416],[721,416],[721,438],[709,438]],'#3a3f45');
 // top triple clamp with green fork caps and the steering damper
 shape([[480,452],[560,432],[800,432],[878,458],[868,522],[790,548],[560,548],[492,512]],'#202327','#33383e',2);
 shape([[600,452],[760,452],[740,470],[620,470]],'#2b2f34');circ(675,470,8,'#5b6168');circ(675,494,12,'#c9ced3');circ(675,494,6,'#30353a');
 for(const [x,y,r] of [[532,474,34],[826,487,38]]){circ(x,y,r+4,'#121417');circ(x,y,r,'#22b05c');circ(x,y,r*.62,'#1a8d48');circ(x-r*.36,y-r*.12,r*.16,'#cfd4d8');circ(x+r*.3,y-r*.25,r*.16,'#cfd4d8');circ(x+r*.05,y+r*.32,r*.16,'#cfd4d8');}
 shape([[500,512],[600,508],[790,516],[790,536],[600,532],[500,532]],'#16181b','#2c3035',1.5);shape([[520,516],[600,514],[600,528],[520,528]],'#c7ccd1');shape([[600,512],[640,512],[640,532],[600,532]],'#0a0b0d');
 // clip-on bars (seated in the fork legs below the clamp), switchgear, levers
 shape([[470,470],[495,488],[300,575],[275,555]],'#121417');shape([[880,470],[858,488],[1015,580],[1040,560]],'#121417');
 shape([[430,450],[478,452],[488,500],[440,512],[420,488]],'#1b1e22','#2c3136',1.5);shape([[882,452],[930,456],[946,498],[900,512],[878,490]],'#1b1e22','#2c3136',1.5);
 shape([[440,452],[455,446],[485,505],[470,512]],'#8f949a');shape([[905,455],[920,452],[905,510],[890,505]],'#8f949a');
 // gloved hands on the grips, forearms to the corners
 shape([[-500,820],[-500,700],[150,600],[240,590],[290,640],[250,690],[200,760],[-500,820]],'#3a4450');
 shape([[230,540],[300,515],[390,520],[420,560],[400,620],[330,650],[260,655],[220,615]],'#121315','#202226',1.5);
 shape([[150,600],[240,575],[255,620],[200,650],[140,640]],'#0d0e10');line(...P(250,560),...P(380,555),'#e9eaeb',3*k);
 shape([[1780,820],[1780,700],[1150,610],[1060,600],[1010,640],[1060,690],[1110,760],[1780,820]],'#3a4450');
 shape([[900,530],[990,515],[1080,540],[1120,600],[1080,650],[1000,650],[935,610],[910,570]],'#121315','#202226',1.5);line(...P(990,545),...P(1100,580),'#e9eaeb',3*k);
 // tank with knee-pad texture and fuel cap
 const [t0]=P(380,0),[t1]=P(980,0),tg=ctx.createLinearGradient(t0,0,t1,0);tg.addColorStop(0,c[2]);tg.addColorStop(.42,c[0]);tg.addColorStop(.58,c[1]);tg.addColorStop(1,c[2]);
 shape([[330,1200],[400,612],[520,586],[840,586],[960,612],[1030,1200]],tg);shape([[560,600],[800,600],[830,1200],[530,1200]],'#0b0c0e99');
 {const [a,b]=P(680,600),[cx,cy]=P(680,665);ctx.fillStyle='#ffffff10';for(let yy=0;yy<6;yy++)for(let xx=0;xx<10;xx++){ctx.beginPath();ctx.arc(cx-118*k+xx*26*k,cy-40*k+yy*18*k,3*k,0,Math.PI*2);ctx.fill();}}
 ctx.restore();
 // mirrors: angular housings on stalks off the fairing, glass shows the live rear view
 for(const [side,body,glass,stalk] of [['left',[[252,322],[292,300],[398,302],[426,330],[404,368],[330,380],[268,366]],[[262,324],[296,307],[392,309],[414,332],[396,362],[332,372],[275,360]],[[420,332],[452,322]]],['right',[[960,330],[984,303],[1086,300],[1132,322],[1116,366],[1044,386],[984,370]],[[970,332],[990,309],[1082,307],[1122,325],[1108,360],[1044,378],[990,364]],[[930,322],[962,332]]]]){
  ctx.save();ctx.translate(W*.5,H+lift);ctx.rotate(bank);ctx.translate(-W*.5,-H);
  line(...P(...stalk[0]),...P(...stalk[1]),'#0e1013',12*k);shape(body,'#0b0c0e','#1f2327',2);
  const g=Q(glass);ctx.save();ctx.beginPath();g.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();ctx.clip();
  const xs=g.map(p=>p[0]),ys=g.map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys);drawMirror(side,x0,y0,Math.max(...xs)-x0,Math.max(...ys)-y0);ctx.fillStyle='#8fb4d822';ctx.fill();ctx.restore();ctx.restore();}
}
function drawBikeCockpit(){if(model==='ninja'){drawNinjaCockpit();return;}
 const bank=0,x=W*.5,y=H*(.86-bikePitch*.38);ctx.save();ctx.translate(x,y);ctx.rotate(bank);
 // Angular smoked windscreen, instrument binnacle and the H2's fork top bridge.
 ctx.fillStyle='#7ca8bd0b';ctx.strokeStyle='#a0b8c169';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-W*.29,H*.02);ctx.bezierCurveTo(-W*.28,-H*.31,-W*.13,-H*.40,0,-H*.39);ctx.bezierCurveTo(W*.13,-H*.40,W*.28,-H*.31,W*.29,H*.02);ctx.lineTo(W*.20,H*.09);ctx.lineTo(-W*.20,H*.09);ctx.closePath();ctx.fill();ctx.stroke();
 poly([[-W*.20,H*.22],[-W*.16,-H*.03],[-W*.085,-H*.10],[W*.085,-H*.10],[W*.16,-H*.03],[W*.20,H*.22]],paints[paint][2]);
 const tank=ctx.createLinearGradient(-W*.15,0,W*.15,H*.2);tank.addColorStop(0,paints[paint][2]);tank.addColorStop(.39,paints[paint][0]);tank.addColorStop(.52,paints[paint][1]);tank.addColorStop(.85,paints[paint][2]);poly([[-W*.17,H*.22],[-W*.14,H*.03],[-W*.075,-H*.065],[W*.075,-H*.065],[W*.14,H*.03],[W*.17,H*.22]],tank);
 line(-W*.14,H*.06,-W*.10,H*.20,paints[paint][0]+'aa',2);line(W*.14,H*.06,W*.10,H*.20,paints[paint][0]+'aa',2);
 const cap=Math.min(W*.038,H*.053);ctx.fillStyle='#9ba8aa';ctx.beginPath();ctx.ellipse(0,H*.145,cap,cap*.76,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#263640';ctx.beginPath();ctx.ellipse(0,H*.145,cap*.71,cap*.55,0,0,Math.PI*2);ctx.fill();roundRect(-cap*.3,H*.145-cap*.4,cap*.6,cap*.8,2,'#bec9c5');
 poly([[-W*.12,-H*.17],[-W*.13,-H*.25],[-W*.075,-H*.30],[W*.075,-H*.30],[W*.13,-H*.25],[W*.12,-H*.17]],'#121d25','#7b8d98');
 poly([[-W*.105,-H*.18],[-W*.11,-H*.24],[-W*.068,-H*.28],[W*.068,-H*.28],[W*.11,-H*.24],[W*.105,-H*.18]],'#060e16');
 const tw=W*.19;for(let i=0;i<28;i++){ctx.fillStyle=i/28<engineRPM/currentCar().redline?(i>23?'#ee7263':'#a8e2c4'):'#263d45';ctx.fillRect(-tw*.5+i*tw/28,-H*.256,tw/40,H*.009);}
 cabinText(dispSpeed(),0,-H*.201,H*.045,'#d6e7df','center');cabinText(SPU(),W*.064,-H*.207,H*.011,'#8daba9','center');cabinText(gearIndex+1,-W*.073,-H*.20,H*.027,'#9ce1c4','center');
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
const TRAFFIC_COLORS={pearl:'#e6e4dc',graphite:'#3d4248',gunmetal:'#5d666e',navy:'#2c3e5e',sky:'#8fb6d6',teal:'#3f8a8a',forest:'#2f5a44',olive:'#7a7a52',maroon:'#6e2b33',crimson:'#b8323c',orange:'#d9773a',mustard:'#c9a23c',sand:'#cdbb98',brown:'#6b5040',plum:'#5d4561',mint:'#9cc9b4',black:'#121417',green:'#47604f',beige:'#b9ab90',white:'#b6c5bf',dark:'#4e6c77',red:'#a74e55',taxi:'#c4b264',silver:'#c8d2c7',blue:'#7fa5b7',torch:'#ee2f28',velocity:'#ffc61a',rapid:'#1e8be6',amplify:'#ff7414',arctic:'#f4f7f9',verde:'#86e01e',arancio:'#ff8a00',giallo:'#ffd400',viola:'#a043ea',bugblue:'#1f4fd6',bugred:'#d0142e',bugblack:'#202329',gtsblue:'#3aa0ff',gtsgreen:'#3fd18a'};
// Rare supercars in traffic: the pricier the car, the rarer it is (chance per spawned vehicle).
const EXOTIC_TRAFFIC=[{type:'bugatti',chance:.003,colors:['bugblue'],length:560,speed:[150,190]},{type:'lambo',chance:.008,colors:['verde'],length:580,speed:[140,180]},{type:'gt911',chance:.015,colors:['gtsblue'],length:540,speed:[130,170]},{type:'vette',chance:.022,colors:['torch'],length:560,speed:[125,165]}];
/* Exotic traffic uses the current player models (low detail), 92% of the player car's size; built ahead of time in the garage. */
const EXOTIC_MODEL={bugatti:'chiron',lambo:'revuelto',gt911:'porsche',vette:'corvette'},EXOTIC_SCALE=.92;
function exoticMesh(t){const id=t&&EXOTIC_MODEL[t.type];if(!id||!window.VehicleModels)return null;const m=VehicleModels.get(id,TRAFFIC_COLORS[t.color]||'#c8d2c7',false,1);if(m)m.proxyBelow=20;return m;}/* medium detail from far out, so nothing pops in up close */
let exoticWarmed=false;
function pickExotic(){const coast=routeSettings().landscape==='miami'||routeSettings().landscape==='west-palm',boost=coast?1.5:1;let roll=Math.random();for(const e of EXOTIC_TRAFFIC){const c=e.chance*boost;if(roll<c)return e;roll-=c;}return null;}
const TRAFFIC_LIGHT=(()=>{const v=[-.35,1,-.55],m=Math.hypot(...v);return v.map(n=>n/m);})();
// Clear-coat look for traffic, on the existing flat faces: sky sheen on top panels, a
// horizon reflection band on the sides and a faint sheen on the back. It reuses the face
// path just filled, so it costs one extra fill per painted face.
const MATTE_PARTS=new Set(['wheel','chassis','bedFloor','post','rail','lightBar','sign','exhaust','pipe','engine','fork','swingarm','seat','helmet','torso','thigh','shin','arm','stem','bars']);
const TG_V=(()=>{const v=[0,.35,-1],m=Math.hypot(...v);return v.map(x=>x/m);})(),TG_L=(()=>{const v=[-.45,.85,-.4],m=Math.hypot(...v);return v.map(x=>x/m);})();
// The same clear coat as the main cars, evaluated once per flat face: Fresnel-weighted
// reflection of sky / horizon / road along the mirrored view ray, a horizon band across
// side panels, and a sun highlight.
function trafficGloss(n,sp){
 const d=n[0]*TG_V[0]+n[1]*TG_V[1]+n[2]*TG_V[2],R=[2*d*n[0]-TG_V[0],2*d*n[1]-TG_V[1],2*d*n[2]-TG_V[2]],ndv=Math.max(0,-(-d)),fres=Math.pow(1-Math.min(1,Math.abs(d)),5),F=.07+.93*fres;
 const a=atmosphere(),pal=skyPalette(),night=!a.day,up=R[1];
 const env=up>.03?(up>.4?(pal.stops[1]||'#9fb8d8'):pal.hor):'#1c2228',k=(night?.35:1)*(up>.03?.55:.35)*Math.min(1,F*1.6);
 ctx.globalAlpha=k;ctx.fillStyle=env;ctx.fill();ctx.globalAlpha=1;
 if(Math.abs(n[0])>.55){let y0=Infinity,y1=-Infinity;for(const p of sp){if(p[1]<y0)y0=p[1];if(p[1]>y1)y1=p[1];}if(y1-y0>=3){
  const gr=ctx.createLinearGradient(0,y0,0,y1);gr.addColorStop(0,`rgba(225,232,240,${night?.08:.26})`);gr.addColorStop(.42,`rgba(225,232,240,${night?.03:.10})`);gr.addColorStop(.47,'rgba(8,12,16,.14)');gr.addColorStop(1,'rgba(8,12,16,0)');ctx.fillStyle=gr;ctx.fill();}}
 const rl=R[0]*TG_L[0]+R[1]*TG_L[1]+R[2]*TG_L[2];if(!night&&rl>.9){ctx.globalAlpha=Math.min(.35,(rl-.9)*3.5);ctx.fillStyle='#ffffff';ctx.fill();ctx.globalAlpha=1;}
}
// Traffic windows mirror the sky: a sky-to-dark gradient over the glass plus one diagonal
// glint (no glint at night or in rain/fog).
function glassReflect(sp){let y0=Infinity,y1=-Infinity,x0=Infinity,x1=-Infinity;for(const p of sp){if(p[1]<y0)y0=p[1];if(p[1]>y1)y1=p[1];if(p[0]<x0)x0=p[0];if(p[0]>x1)x1=p[0];}if(y1-y0<2||x1-x0<2)return;
 const a=atmosphere(),pal=skyPalette(),st=pal.stops;ctx.save();ctx.beginPath();sp.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.clip();
 const gr=ctx.createLinearGradient(0,y0,0,y1);gr.addColorStop(0,st[Math.min(1,st.length-1)]);gr.addColorStop(.55,pal.hor);gr.addColorStop(.6,'#1a2430');gr.addColorStop(1,'#0c141c');
 ctx.globalAlpha=!a.day?.14:a.sunset?.38:.34;ctx.fillStyle=gr;ctx.fillRect(x0,y0,x1-x0,y1-y0);
 if(a.day&&!a.wet&&!a.fog&&x1-x0>6){const w=x1-x0,c=x0+w*.58;ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.20;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.moveTo(c,y0);ctx.lineTo(c+w*.16,y0);ctx.lineTo(c+w*.02,y1);ctx.lineTo(c-w*.14,y1);ctx.closePath();ctx.fill();}
 ctx.restore();}
const shadeCache=new Map();
function shadeHex(hex,k){
 const key=hex+k.toFixed(2);let out=shadeCache.get(key);if(out)return out;
 const n=parseInt(hex.slice(1,7),16),f=v=>Math.round(clamp(v*k,0,255));
 out=`rgb(${f(n>>16&255)},${f(n>>8&255)},${f(n&255)})`;if(shadeCache.size>4000)shadeCache.clear();shadeCache.set(key,out);return out;
}
function trafficCameraDepth(z,lateral){if(projHook)return projHook(z,lateral).depth;
 const view=activeView(),loop=activeLoopCamera();
 if(loop&&view!=='bird'&&view!=='cockpit'){const dx=(curve(z)+lateral-loop.x)*VEHICLE.roadHalf,dz=z-180-loop.longitudinal;return dx*loop.s+dz*loop.c+700;}
 if(view==='cockpit')return projection(z,lateral).depth;
 if(mode==='lobby')return z+520;
 return z+chaseCam().dist;
}
function trafficNearDepth(){if(projHook)return 40;const view=activeView();if(activeLoopCamera()&&view!=='bird'&&view!=='cockpit')return 95;return view==='cockpit'?36:46;}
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
const trafficLods=new WeakMap();
/* the far (LOD) version is built the moment the full mesh is, so it is ready before the car is ever drawn */
function trafficModel(t){const m=trafficModelFull(t);if(!m.bike&&!trafficLods.has(m)){trafficLods.set(m,buildTrafficLod(m));if(!t.police&&typeof queueImpostor==='function')queueImpostor(m);}return m;}
function trafficModelFull(t){
 const L=t.length||560,hw=VEHICLE.trafficWidth*.5,type=t.type,color=TRAFFIC_COLORS[t.color]||TRAFFIC_COLORS.white;
 return cachedMesh(`t:${type}:${t.color}:${L}:${t.paint||''}:${t.number||''}:${t.lights||''}`,()=>{
  if(type==='truck'){
   const hw=.169,h=396,cab=L*.21,parts=[],add=(solid,o)=>parts.push(Object.assign(orientSolid(solid),o));
   for(const ac of [L*.12,L*.24,L*.85])for(const side of [-1,1])add(wheel(ac,Math.min(side*hw*.70,side*hw*.99),Math.max(side*hw*.70,side*hw*.99),56),{layer:0,color:'#11191e',kind:'wheel'});
   add(block({a0:0,a1:L,w0:hw*.6,b0:22,t0:46}),{layer:1,color:'#1b272d',kind:'chassis'});
   add(block({a0:L*.02,a1:L-cab-L*.02,w0:hw*1.02,b0:52,t0:h}),{layer:2,color:t.color==='dark'?'#4e6c77':'#c4ccc4',kind:'box'});
   add(block({a0:L-cab,a1:L,w0:hw*.94,b0:40,ta1:L-cab*.18,tw0:hw*.90,t0:h*.74}),{layer:2,color,kind:'truckCab'});
   add(block({a0:L-cab+6,a1:L-cab+30,w0:hw*.86,b0:h*.74,t0:h*.86,ta1:L-cab+24}),{layer:2,color,kind:'deflector'});
   for(const side of [-1,1])add(block({a0:L-cab*.30,a1:L-cab*.24,w0:hw*.03,b0:h*.40,t0:h*.62}),{layer:3,color:'#141d23',kind:'mirror',offset:side*hw*1.0});
   for(const p of parts)if(p.offset)for(const v of p.v)v[1]+=p.offset;
   return {parts,h,L,hw};
  }
  if(type==='van'){
   const hw=.149,h=214,parts=[],add=(solid,o)=>parts.push(Object.assign(orientSolid(solid),o));
   for(const ac of [L*.205,L*.805])for(const side of [-1,1])add(wheel(ac,Math.min(side*hw*.70,side*hw*.99),Math.max(side*hw*.70,side*hw*.99),43),{layer:0,color:'#11191e',kind:'wheel'});
   add(block({a0:0,a1:L,w0:hw*.98,b0:26,t0:h*.46,ta0:L*.01,ta1:L*.97,tw0:hw*.97}),{layer:1,color,kind:'vanBody'});
   add(block({a0:L*.01,a1:L*.97,w0:hw*.97,b0:h*.46,ta0:L*.02,ta1:L*.72,tw0:hw*.88,t0:h}),{layer:2,color,kind:'vanTop'});
   add(block({a0:-5,a1:L*.03,w0:hw*.99,b0:20,t0:46}),{layer:1,color:'#1a252c',kind:'rearBumper'});
   add(block({a0:L*.97,a1:L+5,w0:hw*.97,b0:20,t0:46}),{layer:1,color:'#1a252c',kind:'frontBumper'});
   for(const side of [-1,1])add(block({a0:L*.70,a1:L*.73,w0:hw*.09,b0:h*.46,t0:h*.58}),{layer:3,color,kind:'mirror',offset:side*hw*1.02});
   for(const p of parts)if(p.offset)for(const v of p.v)v[1]+=p.offset;
   return {parts,h,L,hw,wheelSpots:[{a:L*.205,r:43},{a:L*.805,r:43}]};
  }
  if(type==='bus'){
   const hw=.191,h=372,parts=[],add=(solid,o)=>parts.push(Object.assign(orientSolid(solid),o));
   for(const ac of [L*.275,L*.775])for(const side of [-1,1])add(wheel(ac,Math.min(side*hw*.70,side*hw*.99),Math.max(side*hw*.70,side*hw*.99),60),{layer:0,color:'#11191e',kind:'wheel'});
   add(block({a0:0,a1:L,w0:hw*1.0,b0:34,t0:h*.36}),{layer:1,color,kind:'vanBody'});
   add(block({a0:0,a1:L,w0:hw*1.0,b0:h*.36,ta0:0,ta1:L*.995,tw0:hw*.98,t0:h}),{layer:2,color,kind:'vanTop'});
   add(block({a0:-5,a1:L*.01,w0:hw*.99,b0:28,t0:58}),{layer:1,color:'#1a252c',kind:'rearBumper'});
   add(block({a0:L*.99,a1:L+5,w0:hw*.97,b0:28,t0:58}),{layer:1,color:'#1a252c',kind:'frontBumper'});
   for(const side of [-1,1])add(block({a0:L*.95,a1:L*.97,w0:hw*.08,b0:h*.55,t0:h*.75}),{layer:3,color:'#141d23',kind:'mirror',offset:side*hw*1.04});
   for(const p of parts)if(p.offset)for(const v of p.v)v[1]+=p.offset;
   return {parts,h,L,hw,wheelSpots:[{a:L*.275,r:60},{a:L*.775,r:60}]};
  }
  if(type==='pickup')return carMesh({L,hw:0.1522,h:235,color,clear:34,wheelR:50,wheels:[.205,.83],belt:156,deck:156,nose:150,cab:[.36,.70],roof:[.40,.65],cabW:.92,roofW:.84,bed:true,flare:1.04,tire:.32,lights:'bar'});
  if(type==='hatch')return carMesh({L,hw:0.1350,h:176,color,clear:17,wheelR:38,wheels:[.18,.795],belt:116,deck:120,nose:92,cab:[.06,.72],roof:[.10,.58],cabW:.9,roofW:.74,lights:t.lights||'boomerang'});
  if(type==='suv')return carMesh({L,hw:0.1395,h:204,color,clear:24,wheelR:44,wheels:[.215,.795],belt:136,deck:138,nose:116,cab:[.05,.74],roof:[.08,.63],cabW:.92,roofW:.84,rails:true,flare:1.02,lights:t.lights||'bar'});
  if(type==='kei')return carMesh({L,hw:0.1106,h:204,color,clear:18,wheelR:35,wheels:[.125,.845],belt:118,deck:120,nose:100,cab:[.03,.86],roof:[.05,.81],cabW:.94,roofW:.9,lights:'round'});
  if(type==='stock')return carMesh({L,hw:0.1462,h:150,color:t.paint,clear:12,wheelR:40,belt:70,deck:68,nose:52,cab:[.30,.72],roof:[.40,.62],cabW:.84,roofW:.62,lip:16,stock:true,number:t.number,lights:'stock'});
  if(type==='police'){const m=carMesh({L,hw:0.1440,h:180,color:'#e9eef0',clear:20,wheelR:40,wheels:[.21,.79],belt:116,deck:118,nose:94,cab:[.22,.74],roof:[.33,.61],lightBar:true,police:true,lights:'bar'});for(const p of m.parts)if(['trunk','hood','rearBumper','frontBumper'].includes(p.kind))p.color='#1b2228';return m;}
  if(type==='sport')return carMesh({L,hw:0.1425,h:150,color,clear:15,wheelR:41,wheels:[.21,.79],belt:100,deck:98,nose:70,cab:[.24,.70],roof:[.38,.56],cabW:.86,roofW:.62,lip:7});
  if(type==='vette')return carMesh({L,hw:0.1447,h:148,color,clear:13,wheelR:41,wheels:[.25,.83],belt:96,deck:104,nose:66,cab:[.36,.68],roof:[.44,.60],cabW:.82,roofW:.56,lip:9,lights:'slim',flare:1.02});
  if(type==='gt911')return carMesh({L,hw:0.1425,h:156,color,clear:14,wheelR:41,wheels:[.25,.80],belt:100,deck:98,nose:72,cab:[.22,.66],roof:[.34,.52],cabW:.84,roofW:.62,wing:24,lip:6,lights:'round'});
  if(type==='lambo')return carMesh({L,hw:0.1522,h:137,color,clear:11,wheelR:43,wheels:[.23,.82],belt:90,deck:92,nose:56,cab:[.32,.70],roof:[.44,.60],cabW:.80,roofW:.52,lip:11,wing:18,lights:'bar',flare:1.04});
  if(type==='bugatti'){const m=carMesh({L,hw:0.1530,...PLAYER_SHAPES.chiron,h:145,wheelR:43,wheels:[.23,.81],belt:96,deck:94,nose:64,color});const dark=t.color==='bugblack'?'#5a6068':'#16191f';for(const p of m.parts)if(['hood','frontBumper','mid','cabin'].includes(p.kind))p.color=dark;return m;}
  return carMesh({L,hw:0.1380,h:174,color,clear:18,wheelR:40,wheels:[.22,.80],belt:116,deck:118,nose:92,cab:[.21,.73],roof:[.33,.59],sign:t.color==='taxi',lights:t.lights});
 });
}
// Player vehicles that are drawn as meshes. Each has its own silhouette and proportions.
const PLAYER_SHAPES={
 gtr:{h:166,clear:18,wheelR:32,belt:84,deck:82,nose:64,cab:[.27,.74],roof:[.40,.62],cabW:.88,roofW:.66,wing:30,lights:'quad'},
 supra:{h:156,clear:16,wheelR:31,belt:76,deck:78,nose:54,cab:[.26,.68],roof:[.38,.58],cabW:.86,roofW:.62,lip:9,lights:'slim'},
 civic:{h:176,clear:16,wheelR:30,belt:86,deck:86,nose:66,cab:[.12,.70],roof:[.18,.60],cabW:.90,roofW:.72,wing:26,lights:'boomerang'},
 rsq8:{h:178,clear:18,wheelR:33,belt:88,deck:90,nose:70,cab:[.05,.72],roof:[.06,.60],cabW:.90,roofW:.74,rails:true,flare:1.03,lights:'bar'},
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

const unifiedCache=new Map();
function legacyUnified(mesh,key){
 if(unifiedCache.has(key))return unifiedCache.get(key);
 const m={id:key,name:key,l:mesh.L/120,w:mesh.hw*1600/120,h:mesh.h/120,paint:'#87969d',parts:mesh.parts.map(p=>({closed:true,material:p.kind,v:p.v.map(v=>[v[1]*800/120,v[2]/120,(v[0]-mesh.L*.5)/120]),faces:p.faces.map(f=>({i:f.i.slice(),normal:f.normal,color:p.color,material:p.kind==='wheel'?'rubber':p.kind==='nose'&&f.n==='front'?'head':'paint'}))}))};
 m.blocky=true;m.bounds={min:[-m.w/2,0,-m.l/2],max:[m.w/2,m.h,m.l/2]};unifiedCache.set(key,m);return m;
}
let popupLights=false;
// Rebuilt bikes come from VehicleModels and get their rider merged in (helmet colour from the helmet picker).
const riderCache=new Map();
function bikeWithRider(bike,detail){const helmet=(paints[helmetPaint]||paints.lime)[0],key=bike.id+':'+bike.paint+':'+helmet+':'+detail;if(riderCache.has(key))return riderCache.get(key);
 const rider=VehicleModels.get('rider',helmet,false,detail);const m={...bike,parts:[...bike.parts,...(rider?rider.parts:[])],_faces:null,_gpuData:null,_vbo:null,_triangles:null,__lod:null,bike:true};
 /* bounds must include the rider, or the GPU path crops the drawing area at the bike's height */
 if(bike.bounds){const mn=bike.bounds.min.slice(),mx=bike.bounds.max.slice();for(const p of (rider?rider.parts:[]))for(const v of p.v)for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],v[k]);mx[k]=Math.max(mx[k],v[k]);}m.bounds={min:mn,max:mx};}
 if(riderCache.size>12)riderCache.clear();riderCache.set(key,m);return m;}
function unifiedPlayerMesh(){if(isBike()){const b=VehicleModels.get(model,(paints[paint]||paints.silver)[0],specialEdition(),mode==='lobby'?2:gfxQ>0?2:1);if(b)return bikeWithRider(b,mode==='lobby'?2:gfxQ>0?2:1);}
 return VehicleModels.get(model==='miata'&&popupLights?'miata_lights':model,(paints[paint]||paints.silver)[0],specialEdition(),2)||legacyUnified(playerMesh(model),'player:'+model+':'+paint+':'+helmetPaint);}
function trafficBodyWidth(t){const m=unifiedTrafficMesh(t);return m.w*120/800*(t.length||560)/(m.l*120);}
// In play the player's car uses medium detail (low on Low graphics); full detail is for the garage.
/* While driving, the player's car uses the low-detail mesh on every graphics level (the garage keeps full detail).
   High used the medium mesh: 16k-87k triangles instead of 7.6k-23k, most of them under a pixel at chase-view size,
   and it was the measurable difference between High and Medium on bends (owner: High lags on bends, Medium perfect). */
function playerPlayMesh(mesh){const L=mesh.__lod;if(!L||mesh.bike)return mesh;const d=(L.special&&L.id==='porsche')?1:0;return d<L.detail?VehicleModels.get(L.id,L.paint,L.special,d)||mesh:mesh;}
function unifiedTrafficMesh(t){
 // Blocky low-poly traffic, drawn on the 2D canvas; exotics use the real player models.
 {const em=exoticMesh(t);if(em)return em;}

 return legacyUnified(trafficModel(t),'traffic:'+t.type+':'+t.color+':'+(t.length||560)+':'+(t.number||'')+':'+(t.paint||''));
}
function drawUnifiedVehicle(mesh,o){
 const length=o.length||mesh.l*120,scale=o.scale||1,ratio=length/(mesh.l*120),yaw=o.yaw||0,roll=o.roll||0,pitch=o.pitch||0,cy=Math.cos(yaw),sy=Math.sin(yaw),cr=Math.cos(roll),sr=Math.sin(roll),cp=Math.cos(pitch),sp=Math.sin(pitch);
 const local=p=>{let [x,y,z]=p.map(v=>v*120*ratio*scale);if(pitch){const pivot=-length*scale*.36;const zz=z-pivot,yy=y-36;z=pivot+zz*cp-yy*sp;y=36+zz*sp+yy*cp;}if(roll){const xx=x*cr-y*sr;y=x*sr+y*cr;x=xx;}return [o.x+(x*cy+z*sy)/800,o.z+length*scale*.5+z*cy-x*sy,y+(o.lift||0)];};
 const project=p=>{const [x,z,y]=local(p),d=trafficCameraDepth(z,x);if(d<trafficNearDepth())return null;const pr=projection(z,x);return [pr.x,pr.y-y*pr.w/800];};
 {const gf=projection(o.z+length*.98,o.x),gr=projection(o.z+length*.02,o.x),cx=(gf.x+gr.x)/2,cyy=(gf.y+gr.y)/2,ry=Math.max(1.5,Math.abs(gr.y-gf.y)*.46),rx=mesh.w*60*(gf.w+gr.w)/1600*scale*.92;ctx.fillStyle='#050a1255';ctx.beginPath();ctx.ellipse(cx,cyy,rx,ry,0,0,Math.PI*2);ctx.fill();}
 const normalTransform=n=>{let [x,y,z]=n;const py=y*cp+z*sp,pz=z*cp-y*sp,rx=x*cr-py*sr,ry=x*sr+py*cr;return [rx*cy+pz*sy,ry,pz*cy-rx*sy];};
 /* jets under the car (lift jets pointing down) are drawn first so the body hides them; only the flame tips below it show */
 const under=o.jets?o.jets.filter(j=>j.dir[1]<0):[],over=o.jets?o.jets.filter(j=>!(j.dir[1]<0)):[];if(under.length)drawJets(under,project);
 VehicleModels.draw(ctx,mesh,project,p=>{const [x,z]=local(p);return trafficCameraDepth(z,x);},{width:W,height:H,brake:o.brake,normalTransform,fullDetail:o.fullDetail,steer:o.steer||0,wheelBlur:clamp(((o.wheelKmh||0)-6)/12,0,1),ratio:mode==="lobby"?1.25:[.85,1,1][gfxQ]});
 if(over.length)drawJets(over,project);
}

// Rocket exhaust: additive tapered flames from nozzle points in vehicle space (metres).
function drawJets(jets,project){
 ctx.save();ctx.globalCompositeOperation='lighter';const STY={flame:[[1.7,'40,90,255',.30],[1.1,'70,150,255',.65],[.5,'210,235,255',.95]],air:[[1.9,'235,242,248',.22],[1.2,'245,250,255',.40],[.6,'255,255,255',.55]]};
 for(const j of jets){const len=j.len*(.8+Math.random()*.4),b=j.at,t=[b[0]+j.dir[0]*len,b[1]+j.dir[1]*len,b[2]+j.dir[2]*len],P=project(b),T=project(t);if(!P||!T)continue;
  const side=project([b[0]+(Math.abs(j.dir[0])>.5?0:j.r),b[1]+(Math.abs(j.dir[0])>.5?j.r:0),b[2]]);if(!side)continue;
  const r=Math.max(2,Math.hypot(side[0]-P[0],side[1]-P[1])),dx=T[0]-P[0],dy=T[1]-P[1],L=Math.hypot(dx,dy)||1,nx=-dy/L*r,ny=dx/L*r;
  for(const [k,col,a]of STY[j.style||'flame']){
   const g=ctx.createLinearGradient(P[0],P[1],T[0],T[1]);g.addColorStop(0,`rgba(${col},${a})`);g.addColorStop(1,`rgba(${col},0)`);ctx.fillStyle=g;
   ctx.beginPath();ctx.moveTo(P[0]+nx*k,P[1]+ny*k);ctx.lineTo(P[0]-nx*k,P[1]-ny*k);ctx.lineTo(T[0]-nx*k*.15,T[1]-ny*k*.15);ctx.lineTo(T[0]+nx*k*.15,T[1]+ny*k*.15);ctx.closePath();ctx.fill();}
  if(j.style!=='air'){const glow=ctx.createRadialGradient(P[0],P[1],0,P[0],P[1],r*3.2);glow.addColorStop(0,'rgba(150,200,255,.8)');glow.addColorStop(1,'rgba(40,90,255,0)');ctx.fillStyle=glow;ctx.beginPath();ctx.arc(P[0],P[1],r*3.2,0,Math.PI*2);ctx.fill();}}
 ctx.restore();
}
// Boost flames from each car's recorded exhaust outlets.
function exhaustFlames(mesh){if(!(boosting&&speed>20)||!mesh.exhausts)return null;return mesh.exhausts.map(([x,y,z,r])=>({at:[x,y,z],dir:[0,0,-1],len:.55+Math.min(.5,speed/700),r:r*.9}));}
function roadsterJets(mesh){const half=mesh.l/2,j=[];
 if(boosting)for(const x of [-.36,-.12,.12,.36])j.push({at:[x,.30,-half-.02],dir:[0,0,-1],len:1.8,r:.075,style:'air'});
 if(liftJets||rocketAltitude>.2)for(const s of [-1,1])for(const z of [half*.55,-half*.55])j.push({at:[s*.72,.14,z],dir:[0,-1,0],len:.8+rocketAltitude*.02,r:.08,style:'air'});
 if(turnJets||Math.abs(roadsterRoll)>.05){const s=turnJets?-Math.sign(turnJets):Math.sign(roadsterRoll);for(const z of [half*.45,-half*.35])j.push({at:[s*1.0,.55,z],dir:[s,0,0],len:.6,r:.06,style:'air'});}
 return j;}
// Draws a mesh at road position (rear z, lateral x) with optional yaw, roll, pitch and scale.
// Solid body parts of traffic cars that can hide add-on parts behind them; margin in world units (~10 cm)
const TRAFFIC_OCCLUDERS=new Set(['trunk','mid','hood','bed','cabin','cab','rearBumper','frontBumper','vanBody','vanTop','box','truckCab','chassis']),TRAFFIC_OCCLUDE_MARGIN=12;
function drawMeshVehicle(mesh,o){
 let {parts}=mesh;const L=mesh.L;
 if(o.steer&&Math.abs(o.steer)>.005){const cs=Math.cos(o.steer),sn=Math.sin(o.steer),RHs=VEHICLE.roadHalf;parts=parts.map(p=>{if(p.kind!=='wheel')return p;let ca=0,cs0=0;for(const v of p.v){ca+=v[0];cs0+=v[1];}ca/=p.v.length;cs0/=p.v.length;if(ca<L*.5)return p;
  return {...p,v:p.v.map(v=>{const da=v[0]-ca,ds=(v[1]-cs0)*RHs;return [ca+da*cs-ds*sn,cs0+(da*sn+ds*cs)/RHs,v[2]];})};});}
 const RH=VEHICLE.roadHalf,{z:rear,x:lat,yaw=0,roll=0,pitch=0,scale=1,lift=0}=o,centerZ=rear+L*scale*.5,near=trafficNearDepth();
 const yc=Math.cos(yaw),ys=Math.sin(yaw),rc=Math.cos(roll),rs=Math.sin(roll),pc=Math.cos(pitch),ps=Math.sin(pitch);
 const local=(a,s,h)=>{let A=a,S=s*RH,Hh=h;if(pitch){const na=A*pc-Hh*ps,nh=A*ps+Hh*pc;A=na;Hh=nh;}if(roll){const ns=S*rc+Hh*rs,nh=-S*rs+Hh*rc;S=ns;Hh=nh;}return [A*scale,S*scale,Hh*scale+lift];};
 const place=(a,s,h)=>{const [A,S,Hh]=local(a,s,h),along=A-L*scale*.5;return [centerZ+along*yc-S*ys,lat+(S*yc+along*ys)/RH,Hh];};
 const depthOf=p=>{const [z,x]=place(...p);return trafficCameraDepth(z,x);};
 const screen=p=>{const [z,x,h]=place(...p),pr=projection(z,x);return [pr.x,pr.y-h*pr.w/RH];};
 const clipFace=pts=>{const out=[],d=pts.map(p=>depthOf(p)-near);for(let k=0;k<pts.length;k++){const p=pts[k],q=pts[(k+1)%pts.length],dp=d[k],dq=d[(k+1)%pts.length];if(dp>=0)out.push(p);if((dp>=0)!==(dq>=0)){const u=dp/(dp-dq);out.push([p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u,p[2]+(q[2]-p[2])*u]);}}return out;};
 const edge=Math.max(.5,Math.min(1.6,projection(Math.max(rear,1)).w/700*scale));
 if(!o.noShadow){const w=mesh.hw*(mesh.bike?.85:1.12),sh=clipFace([[-L*.02,-w,0],[L*1.02,-w,0],[L*1.02,w,0],[-L*.02,w,0]]).map(p=>{const [z,x]=place(p[0],p[1],0),pr=projection(z,x);return [pr.x,pr.y];});if(sh.length>2)poly(sh,'#03080c66');}
 // Which side of the vehicle the camera sees decides whether side-mounted parts sit in front of or behind the body.
 const sideVisible=s=>{const q=[[0,s,0],[L,s,0],[L,s,mesh.h],[0,s,mesh.h]];if(s>0)q.reverse();if(q.some(p=>depthOf(p)<near))return false;const sp=q.map(screen);let a=0;for(let k=0;k<4;k++){const P=sp[k],Q=sp[(k+1)%4];a+=P[0]*Q[1]-Q[0]*P[1];}return a*mirrorFlip>0;};
 let camSide=sideVisible(mesh.hw)?1:sideVisible(-mesh.hw)?-1:0;
 // Close to the camera the side test can be clipped away; then the car's screen position tells us which side we see.
 if(!camSide){const c=screen([L*.75,0,0]),e=screen([L*.75,mesh.hw,0]);const dx=W*.5-c[0];if(Math.abs(dx)>Math.abs(e[0]-c[0])*.5)camSide=Math.sign(dx);}
 o.camSide=camSide;
 let layerOf=p=>p.offset&&camSide&&Math.sign(p.offset)!==camSide?(p.farLayer!=null?p.farLayer:.6):p.layer,faceLayer=null;
 // Cars (not bikes): add-on parts (mirrors, wheel-arch flares, roof rails, antenna, wings, light bars) used
 // fixed layers, so they were painted over the body even when the body stands between them and the camera
 // (antenna through the side windows from low views, arch flares through the rear corners from behind).
 // Now each add-on face is tested against the body faces that face the camera: if any of its corners lies
 // behind a body face at that screen point, it is painted before the body (the body covers the hidden part,
 // anything sticking out stays visible); otherwise it is painted after the whole body.
 if(!mesh.bike){
  const occ=[],vs=new Map(),vInfo=v=>{let r=vs.get(v);if(!r){const d=depthOf(v);r=d<near?null:[...screen(v),d];vs.set(v,r);}return r;};
  for(const part of parts){if(!TRAFFIC_OCCLUDERS.has(part.kind))continue;
   for(const f of part.faces){const q=f.i.map(i=>vInfo(part.v[i]));if(q.some(x=>!x))continue;
    let area=0,x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(let k=0;k<q.length;k++){const a=q[k],b=q[(k+1)%q.length];area+=a[0]*b[1]-b[0]*a[1];if(a[0]<x0)x0=a[0];if(a[0]>x1)x1=a[0];if(a[1]<y0)y0=a[1];if(a[1]>y1)y1=a[1];}
    if(area*mirrorFlip<=.01)continue;
    // 1/depth is linear across a flat face on screen: fit it through the three corners spanning the most area
    let best=0,A=q[0],B=q[1],C=q[2];for(let k=1;k<q.length-1;k++)for(let m=k+1;m<q.length;m++){const t=Math.abs((q[k][0]-q[0][0])*(q[m][1]-q[0][1])-(q[m][0]-q[0][0])*(q[k][1]-q[0][1]));if(t>best){best=t;B=q[k];C=q[m];}}
    const det=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]);let pa=0,pb=0,pc;
    if(Math.abs(det)>1e-6){const ia=1/A[2],ib=1/B[2],ic=1/C[2];pa=((ib-ia)*(C[1]-A[1])-(ic-ia)*(B[1]-A[1]))/det;pb=((ic-ia)*(B[0]-A[0])-(ib-ia)*(C[0]-A[0]))/det;pc=ia-pa*A[0]-pb*A[1];}else pc=q.reduce((s,x)=>s+1/x[2],0)/q.length;
    occ.push({q,x0,x1,y0,y1,pa,pb,pc});}}
  const hidden=v=>{const r=vInfo(v);if(!r)return false;const [x,y,d]=r;
   for(const o of occ){if(x<o.x0||x>o.x1||y<o.y0||y>o.y1)continue;let inside=false;const q=o.q;for(let k=0,j=q.length-1;k<q.length;j=k++){if((q[k][1]>y)!==(q[j][1]>y)&&x<(q[j][0]-q[k][0])*(y-q[k][1])/(q[j][1]-q[k][1])+q[k][0])inside=!inside;}
    if(!inside)continue;const inv=o.pa*x+o.pb*y+o.pc;if(inv>0&&d>1/inv+TRAFFIC_OCCLUDE_MARGIN*scale)return true;}return false;};
  const fl=new Map();
  for(const part of parts){if(TRAFFIC_OCCLUDERS.has(part.kind)||part.kind==='wheel'||part.kind==='bedFloor')continue;
   const h=part.v.map(hidden);for(const f of part.faces)fl.set(f,f.i.some(i=>h[i])?.6:3+part.layer*.01);}
  faceLayer=(part,f)=>fl.has(f)?fl.get(f):layerOf(part);
 }
 // Painter's order per face (not per part) within each layer: whole-part sorting let large
 // parts (cabin, hood, bed) and small ones overlap wrongly, showing far-side pieces through the car.
 const items=[];for(const part of parts){const l0=layerOf(part);for(const f of part.faces){let d=0;for(const i of f.i)d+=depthOf(part.v[i]);items.push({part,f,l:faceLayer?faceLayer(part,f):l0,d:d/f.i.length});}}
 items.sort((A,B)=>A.l-B.l||B.d-A.d);
 for(const {part,f} of items){
  {
   const pts=clipFace(f.i.map(i=>part.v[i]));if(pts.length<3)continue;
   const sp=pts.map(screen);let area=0;for(let k=0;k<sp.length;k++){const a=sp[k],b=sp[(k+1)%sp.length];area+=a[0]*b[1]-b[0]*a[1];}
   if(area*mirrorFlip<=.01)continue;
   const n=f.normal,light=n[0]*TRAFFIC_LIGHT[0]+n[1]*TRAFFIC_LIGHT[1]+n[2]*TRAFFIC_LIGHT[2],k=part.kind==='wheel'?(f.n==='tread'?.85:1.1):.60+.50*Math.max(0,light)+(n[1]>.6?.06:0);
   ctx.beginPath();sp.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();
   // Painted panels get smooth light falloff across the face (like the main cars' smooth
   // shading) instead of one flat colour; the clear coat goes on top.
   const glossy=!MATTE_PARTS.has(part.kind);let fill=shadeHex(part.color,k);
   if(glossy){let y0=Infinity,y1=-Infinity;for(const q of sp){if(q[1]<y0)y0=q[1];if(q[1]>y1)y1=q[1];}if(y1-y0>4){const gr=ctx.createLinearGradient(0,y0,0,y1);gr.addColorStop(0,shadeHex(part.color,k*(n[1]>.55?1.04:1.16)));gr.addColorStop(1,shadeHex(part.color,k*(n[1]>.55?.94:.78)));fill=gr;}}
   ctx.fillStyle=fill;ctx.fill();if(glossy)trafficGloss(n,sp);
   ctx.strokeStyle=part.kind==='wheel'?'#05090c':'#0a151b77';ctx.lineWidth=edge*.9;ctx.lineJoin='round';ctx.stroke();
   decorateFace(o,mesh,part,f,p=>depthOf(p)<near?null:screen(p),edge);
  }
 }
}
// Traffic stays drawn until its FRONT is 10 m behind the player's rear bumper (long buses included).
const TRAFFIC_KEEP_BEHIND=VEHICLE.playerRear-10*UNITS_PER_METRE;
// The chase camera sits behind the car; a vehicle passing through that spot is skipped for those frames.
function cameraInside(t,view){if(view==='cockpit'||view==='bird'||activeLoopCamera())return false;const cz=VEHICLE.playerRear-chaseCam().dist;return t.z<cz+60&&t.z+(t.length||560)>cz-60&&Math.abs(t.x-cameraX)<trafficBodyWidth(t)*.5+.06;}
// Traffic handling: same heading model as the player, driven calmly. A car steers toward its
// target lane, travels where it points, then straightens; bodies roll and pitch with the load.
function trafficSteer(t,dt){const RHm=VEHICLE.roadHalf/UNITS_PER_METRE,v=Math.max(1,t.speed/3.6),heavy=t.type==='bus'||t.type==='truck'||t.type==='van';
 const changing=t.signal&&t.signalTime<0&&t.targetX!=null,home=t.lane!=null&&lanes[t.lane]!=null?lanes[t.lane]:t.x,goal=changing?t.targetX:home;
 const e=(goal-t.x)*RHm,vyMax=heavy?1.3:1.8,vy=clamp(e*.9,-vyMax,vyMax),hd=Math.asin(clamp(vy/v,-.35,.35));
 const aMax=heavy?2.2:3.2,rMax=aMax/v,h0=t.h||0,r=clamp((hd-h0)*4,-rMax,rMax);t.h=h0+r*dt;t.yawRate=lerp(t.yawRate||0,r,1-Math.exp(-dt*8));
 t.x+=v*Math.sin(t.h)*dt/RHm;
 const latAcc=v*t.yawRate,lonAcc=(v-(t.prevV??v))/Math.max(dt,1e-3);t.prevV=v;
 // drawMeshVehicle: positive roll lowers the right side, positive pitch lifts the nose
 t.roll=lerp(t.roll||0,clamp(-latAcc*(heavy?.012:.008),-.06,.06),1-Math.exp(-dt*5));
 t.pitch=lerp(t.pitch||0,clamp(lonAcc*(heavy?.004:.003),-.035,.03),1-Math.exp(-dt*5));
 if(changing&&Math.abs(e)<.06&&Math.abs(t.h)<.012){t.h=0;return true;}
 if(!changing&&Math.abs(e)<.02&&Math.abs(t.h)<.01){t.x=home;t.h=0;}return false;}
/* ---------- Distant ordinary traffic: a cheaper closed 3D level of detail ----------
   The full traffic renderer paints every face with a gradient, a gloss pass and an outline, then
   decorates it (glass with sky reflections, lamps with glows, plates, grilles, spinning rims). Below
   about 28 px of screen width none of that reads, but it cost about half the frame on the owner's Mac.
   The far version keeps each class's own closed solids (so silhouette, length and height match exactly),
   turns each 10-face wheel into a box, drops parts too small to see (mirrors, roof rails, wing posts,
   light bars), and draws visible faces flat: each vertex projected once, back faces culled, no gradients,
   gloss or outlines. Gloss and window glass are baked into the face colours (per sky palette) and the
   tail lamps stay on the rear face, bright when braking, so the switch is hard to spot. The far mesh is
   built together with the full mesh (same cache), so nothing is built while driving into a bend. */
const TRAFFIC_LOD_PX=28,TRAFFIC_LOD_OUT=33;// switch to the far version below 28 px wide, back above 33 px (no flicker at the edge)
const LOD_DROP=new Set(['mirror','post','rail','lightBar','bedFloor','deflector','exhaust','pipe','headlamp','flare']);
const LOD_GLASS=new Set(['cabin','cab','vanTop','truckCab']);
function lodRGB(c){if(c[0]==='#'){const n=parseInt(c.slice(1,7),16);return [n>>16&255,n>>8&255,n&255];}const m=c.match(/[\d.]+/g);return m?m.slice(0,3).map(Number):[128,128,128];}
function lodMix(a,b,t){const A=lodRGB(a),B=lodRGB(b);return `rgb(${A.map((v,i)=>Math.round(v+(B[i]-v)*t)).join(',')})`;}
function buildTrafficLod(mesh){
 const parts=[];
 for(const p of mesh.parts){if(LOD_DROP.has(p.kind))continue;
  let q=p;
  if(p.kind==='wheel'){/* octagonal wheel -> its bounding box, slightly narrowed so the outline stays round-ish */
   const mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];for(const v of p.v)for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],v[k]);mx[k]=Math.max(mx[k],v[k]);}
   const ca=(mn[0]+mx[0])/2,ra=(mx[0]-mn[0])*.44;q=orientSolid(hexa([ca-ra,ca+ra,mn[1],mx[1],mn[2]],[ca-ra,ca+ra,mn[1],mx[1],mx[2]]));q.kind='wheel';q.color=p.color;q.layer=p.layer;}
  const faces=q.faces.map(f=>{const n=f.normal,light=n[0]*TRAFFIC_LIGHT[0]+n[1]*TRAFFIC_LIGHT[1]+n[2]*TRAFFIC_LIGHT[2],k=q.kind==='wheel'?(f.n==='tread'?.85:1.1):.60+.50*Math.max(0,light)+(n[1]>.6?.06:0);
   /* rear-face decals in the same places the full renderer puts them: tail lamps and the plate */
   let lamps=null,plates=null,marks=null;const fi=f.orig.map(i=>q.v[i]);
   if(f.n==='rear'){const st=(mesh.style||{}).lights,K=q.kind;
    const TL={bar:[[.04,.96,.62,.80]],quad:[.06,.20,.68,.82].map(u=>[u,u+.12,.50,.82]),slim:[[.04,.30,.66,.82],[.70,.96,.66,.82],[.30,.70,.72,.76]],boomerang:[[.04,.24,.40,.82],[.76,.96,.40,.82],[.04,.34,.70,.82],[.66,.96,.70,.82]],round:[[.05,.18,.30,.80],[.82,.95,.30,.80]]};
    const L=K==='trunk'?(TL[st]||[[.04,.30,.45,.80],[.70,.96,.45,.80]]):K==='bed'?[[.02,.11,.25,.85],[.89,.98,.25,.85]]:K==='vanBody'?[[.03,.16,.55,.95],[.84,.97,.55,.95]]:K==='box'?[[.02,.12,.03,.12],[.88,.98,.03,.12]]:null;
    const P=K==='trunk'?[[.36,.64,.12,.44]]:K==='bed'?[[.40,.60,.48,.66]]:K==='vanBody'?[[.38,.62,.18,.60]]:K==='chassis'?[[.36,.64,.15,.85]]:null;
    const l3=(a,b,u)=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u],at=(u,w)=>l3(l3(fi[0],fi[1],u),l3(fi[3],fi[2],u),w),Q=([u0,u1,w0,w1])=>[at(u0,w0),at(u1,w0),at(u1,w1),at(u0,w1)];
    if(L)lamps=L.map(Q);if(P)plates=P.map(Q);if(K==='cabin'&&q.glassRear!==false)lamps=[Q([.36,.64,.88,.95])];
    /* truck doors: three seams and the top trim; van and bus: centre seam */
    if(K==='box')marks=[...[.25,.5,.75].map(u=>[Q([u-.006,u+.006,.05,.95]),'#3d555a']),[Q([.02,.98,.94,.97]),'#9aa7a2']];else if(K==='vanBody')marks=[[Q([.497,.503,.05,.98]),'#0a151b88']];}
   /* how much of each face is window glass in the full renderer (vans and buses have a band of windows, cars a full glasshouse) */
   const side=f.n==='left'||f.n==='right',K=q.kind,l3=(a,b,u)=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u],at=(u,w)=>l3(l3(fi[0],fi[1],u),l3(fi[3],fi[2],u),w),Q=([u0,u1,w0,w1])=>[at(u0,w0),at(u1,w0),at(u1,w1),at(u0,w1)];
   const G=K==='cabin'?(f.n==='rear'&&q.glassRear!==false?[[.10,.90,.10,.86]]:f.n==='rear'?[[.16,.84,.30,.80]]:f.n==='front'?[[.08,.92,.06,.88]]:side?[[.06,.48,.10,.84],[.53,.92,.10,.84]]:null)
    :K==='cab'?(f.n==='rear'?[[.16,.84,.30,.80]]:f.n==='front'?[[.08,.92,.06,.88]]:side?[[.12,.88,.10,.82]]:null)
    :K==='vanTop'?(f.n==='rear'?[[.12,.88,.30,.85]]:f.n==='front'?[[.10,.90,.12,.88]]:side?[[.05,.94,.30,.80]]:null)
    :K==='truckCab'?(f.n==='front'?[[.10,.90,.45,.92]]:side?[[.30,.85,.48,.88]]:null):null;
   return {i:f.i,n:f.n,normal:n,k,matte:MATTE_PARTS.has(q.kind),lamps,plates,marks,glass:G?G.map(Q):null};});
  parts.push({v:q.v,faces,color:q.color,layer:q.layer,kind:q.kind});}
 return {parts,palKey:'',L:mesh.L,hw:mesh.hw,h:mesh.h};
}
/* face colours depend on the sky (gloss and window reflections), so they are baked per palette */
function lodColours(lod){const a=atmosphere(),pal=skyPalette(),key=pal.hor+(a.day?1:0)+(a.sunset?1:0);if(lod.palKey===key)return;lod.palKey=key;const night=!a.day;
 for(const p of lod.parts)for(const f of p.faces){let c=shadeHex(p.color,f.k);
  /* the same gloss the full renderer lays over each panel (sky or dark-road reflection), plus the light
     highlight band its sides get, averaged over the face */
  if(!f.matte){const n=f.normal,d=n[0]*TG_V[0]+n[1]*TG_V[1]+n[2]*TG_V[2],R1=2*d*n[1]-TG_V[1],F=.07+.93*Math.pow(1-Math.min(1,Math.abs(d)),5),env=R1>.03?(R1>.4?(pal.stops[1]||'#9fb8d8'):pal.hor):'#1c2228',al=(night?.35:1)*(R1>.03?.55:.35)*Math.min(1,F*1.6);c=lodMix(c,env,al);
   if(Math.abs(n[0])>.55)c=lodMix(c,'#e1e8f0',night?.04:.10);}
  /* windows: dark tinted glass with a faint sky reflection, covering most of the cabin face */
  f.fill=c;}
 lod.glassFill=lodMix('#102837',pal.stops[1]||pal.hor,night?.08:.26);}
function trafficLod(mesh){let l=trafficLods.get(mesh);if(!l){l=buildTrafficLod(mesh);trafficLods.set(mesh,l);}return l;}
function drawTrafficLod(mesh,o){
 const lod=trafficLod(mesh);lodColours(lod);
 const RH=VEHICLE.roadHalf,L=mesh.L,{z:rear,x:lat,yaw=0,roll=0,pitch=0}=o,centerZ=rear+L*.5,near=trafficNearDepth();
 const yc=Math.cos(yaw),ys=Math.sin(yaw),rc=Math.cos(roll),rs=Math.sin(roll),pc=Math.cos(pitch),ps=Math.sin(pitch);
 const place=(a,s,h)=>{let A=a,S=s*RH,Hh=h;if(pitch){const na=A*pc-Hh*ps,nh=A*ps+Hh*pc;A=na;Hh=nh;}if(roll){const ns=S*rc+Hh*rs,nh=-S*rs+Hh*rc;S=ns;Hh=nh;}const along=A-L*.5;return [centerZ+along*yc-S*ys,lat+(S*yc+along*ys)/RH,Hh];};
 const proj=v=>{const [z,x,h]=place(v[0],v[1],v[2]),pr=projection(z,x);return [pr.x,pr.y-h*pr.w/RH,trafficCameraDepth(z,x)];};
 // every vertex projected once; if any is behind the near plane the full renderer (which clips) is used instead
 const sv=[];for(const p of lod.parts){const a=p.v.map(proj);for(const q of a)if(!(q[2]>near))return false;sv.push(a);}
 {const w=mesh.hw*1.12,c=[[-L*.02,-w,0],[L*1.02,-w,0],[L*1.02,w,0],[-L*.02,w,0]].map(v=>{const [z,x]=place(v[0],v[1],0),pr=projection(z,x);return [pr.x,pr.y];});poly(c,'#03080c66');}
 paintLod(ctx,lod,sv,proj,o.braking);
 return true;
}
/* Paints the far-version faces (already projected: sv per part, proj for decals) into any 2D context:
   the live canvas, or a cached impostor sheet. */
function polyOn(c,pts,fill,stroke){c.beginPath();for(let k=0;k<pts.length;k++)k?c.lineTo(pts[k][0],pts[k][1]):c.moveTo(pts[k][0],pts[k][1]);c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}}
function paintLod(c,lod,sv,proj,brake){
 const items=[];
 lod.parts.forEach((p,pi)=>{const S=sv[pi];for(const f of p.faces){let area=0,d=0;const n=f.i.length;for(let k=0;k<n;k++){const A=S[f.i[k]],B=S[f.i[(k+1)%n]];area+=A[0]*B[1]-B[0]*A[1];d+=A[2];}if(area*mirrorFlip<=.01)continue;items.push({p,pi,f,l:p.layer,d:d/n});}});
 items.sort((A,B)=>A.l-B.l||B.d-A.d);
 for(const {pi,f} of items){const S=sv[pi];c.beginPath();for(let k=0;k<f.i.length;k++){const q=S[f.i[k]];k?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]);}c.closePath();c.fillStyle=f.fill;c.fill();
  if(f.glass)for(const quad of f.glass)polyOn(c,quad.map(v=>proj(v)),lod.glassFill);
  if(f.marks)for(const [quad,col] of f.marks)polyOn(c,quad.map(v=>proj(v)),col);
  if(f.plates)for(const quad of f.plates)polyOn(c,quad.map(v=>proj(v)),'#c8d2b4');
  /* lamps exactly as the full renderer draws them: a wide soft glow while braking, then the lens */
  if(f.lamps)for(const quad of f.lamps){const sp=quad.map(v=>proj(v));if(brake){c.globalAlpha=.32;c.lineJoin='round';c.lineWidth=9;polyOn(c,sp,null,'#ff6b5c');c.globalAlpha=1;}polyOn(c,sp,brake?'#ff8a72':'#d9544f');}}
}
/* ---------- Farthest ordinary traffic: cached low-resolution views (impostors) ----------
   A car only a dozen or so pixels wide still cost a projection of every vertex, a sort and ~20 path fills a
   frame. The farthest cars are now drawn from a small sheet of pre-rendered views per traffic model.
   Far away the screen image of a car is an affine map of its own length, width and height axes: width and
   height always map to screen x and y at the same scale (they come straight from the road projection), so a
   view is fixed by where the length axis points relative to them (kx sideways, ky upward, per width unit).
   Measured on every route, cars under 24 px have |kx| up to ~0.17 (bends, outer lanes) and ky between -0.003
   and -0.03 (seen almost straight from behind). Each sheet holds 7 kx x 3 ky views (mirrored for the other
   bend direction), rendered from the same far-version faces as the live car, so the silhouette, visible side
   and length match: the worst length error from the kx step is under 1 px for a truck. Brake lights are drawn
   live on top. Sheets render in a background queue a slice per frame (more while in the menus), starting the
   moment a model is built; until its sheet is ready a car is simply drawn live, so nothing ever hitches. */
const IMP_IN=24,IMP_OUT=18;// approaching: cached view until 24 px wide, then live 3D; receding: live until below 18 px
const IMP_KX=[0,.03,.06,.09,.12,.15,.18],IMP_KY=[-.005,-.012,-.025],IMP_MAX_SHEETS=220;
const impSheets=new Map(),impQueue=[];let impPalKey='';
function impPal(){const a=atmosphere(),pal=skyPalette();return pal.hor+(a.day?1:0)+(a.sunset?1:0);}
function queueImpostor(mesh){if(impSheets.has(mesh))return;impSheets.set(mesh,{mesh,lod:trafficLod(mesh),ready:false,next:0,lastUse:frameNo});impQueue.push(mesh);
 if(impSheets.size>IMP_MAX_SHEETS)for(const [m,S] of impSheets){if(S.lastUse<frameNo-600&&S.ready){if(S.bmp&&S.bmp.close)S.bmp.close();impSheets.delete(m);}if(impSheets.size<=IMP_MAX_SHEETS)break;}}
function impStep(S){const lod=S.lod,mesh=S.mesh,RH=VEHICLE.roadHalf,nx=IMP_KX.length;
 if(!S.canvas){lodColours(lod);S.pal=impPal();
  const wr=Math.max(14,Math.round(20*Math.min(2,DPR)))/(2*mesh.hw),r=wr/RH,L=mesh.L,w=mesh.hw*1.12;S.wr=wr;
  const pts=[];for(const p of lod.parts)for(const v of p.v)pts.push(v);pts.push([-L*.02,-w,0],[L*1.02,-w,0],[L*1.02,w,0],[-L*.02,w,0]);
  S.views=[];let cw=0,ch=0;
  for(const ky of IMP_KY)for(const kx of IMP_KX){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const v of pts){const x=v[0]*kx*r+v[1]*wr,y=v[0]*ky*r-v[2]*r;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}S.views.push({kx,ky,ox:3-x0,oy:3-y0});cw=Math.max(cw,x1-x0+6);ch=Math.max(ch,y1-y0+6);}
  S.cw=Math.ceil(cw);S.ch=Math.ceil(ch);S.canvas=document.createElement('canvas');S.canvas.width=S.cw*nx;S.canvas.height=S.ch*IMP_KY.length;S.ctx=S.canvas.getContext('2d');return;}
 const i=S.next,V=S.views[i],cx=(i%nx)*S.cw,cy=Math.floor(i/nx)*S.ch,r=S.wr/RH,c=S.ctx,L=mesh.L,w=mesh.hw*1.12;
 const P=v=>[cx+V.ox+v[0]*V.kx*r+v[1]*S.wr,cy+V.oy+v[0]*V.ky*r-v[2]*r,v[0]];
 c.save();c.beginPath();c.rect(cx,cy,S.cw,S.ch);c.clip();
 polyOn(c,[[-L*.02,-w,0],[L*1.02,-w,0],[L*1.02,w,0],[-L*.02,w,0]].map(P),'#03080c66');
 paintLod(c,S.lod,S.lod.parts.map(p=>p.v.map(P)),P,false);c.restore();
 if(++S.next>=S.views.length){S.ready=true;if(window.createImageBitmap)createImageBitmap(S.canvas).then(b=>{S.bmp=b;}).catch(()=>{});}}
/* background warm-up: a time slice each frame (bigger in the menus, so the cache is warm before driving) */
function impWarm(budget){if(!impQueue.length)return;const t0=performance.now();
 const pk=impPal();if(pk!==impPalKey){impPalKey=pk;for(const S of impSheets.values())if(S.pal&&S.pal!==pk){S.canvas=null;S.ready=false;S.next=0;S.bmp=null;if(!impQueue.includes(S.mesh))impQueue.push(S.mesh);}}
 while(impQueue.length&&performance.now()-t0<budget){const S=impSheets.get(impQueue[0]);if(!S||S.ready){impQueue.shift();continue;}impStep(S);}}
function drawTrafficImpostor(t,mesh,yaw){
 const S=impSheets.get(mesh);if(!S){queueImpostor(mesh);return false;}if(!S.ready||S.pal!==impPal())return false;S.lastUse=frameNo;
 const RH=VEHICLE.roadHalf,L=mesh.L,P0=projection(t.z,t.x);if(!(P0.w>0))return false;
 const P1=projection(t.z+L*Math.cos(yaw),t.x+L*Math.sin(yaw)/RH),ws=P0.w,ax=(P1.x-P0.x)/L,ay=(P1.y-P0.y)/L,kx=ax*RH/ws,ky=ay*RH/ws,akx=Math.abs(kx);
 if(akx>IMP_KX[IMP_KX.length-1]+.03||ky>-.0015||ky<IMP_KY[IMP_KY.length-1]-.02)return false;// outside the cached views: draw live
 let ix=0,iy=0;for(let k=1;k<IMP_KX.length;k++)if(Math.abs(IMP_KX[k]-akx)<Math.abs(IMP_KX[ix]-akx))ix=k;for(let k=1;k<IMP_KY.length;k++)if(Math.abs(IMP_KY[k]-ky)<Math.abs(IMP_KY[iy]-ky))iy=k;
 const V=S.views[iy*IMP_KX.length+ix],sc=ws/S.wr,src=S.bmp||S.canvas,sx=ix*S.cw,sy=iy*S.ch,dy=P0.y-V.oy*sc;
 if(kx>=0)ctx.drawImage(src,sx,sy,S.cw,S.ch,P0.x-V.ox*sc,dy,S.cw*sc,S.ch*sc);
 else{ctx.save();ctx.translate(P0.x,0);ctx.scale(-1,1);ctx.drawImage(src,sx,sy,S.cw,S.ch,-V.ox*sc,dy,S.cw*sc,S.ch*sc);ctx.restore();}
 /* brake lights live, at their real positions (rear faces only carry lamps) */
 if(t.braking){const A=v=>[P0.x+v[0]*ax+v[1]*ws,P0.y+v[0]*ay-v[2]*ws/RH];for(const p of S.lod.parts)for(const f of p.faces)if(f.lamps)for(const q of f.lamps){const sp=q.map(A);ctx.globalAlpha=.32;ctx.lineJoin='round';ctx.lineWidth=9;poly(sp,null,'#ff6b5c');ctx.globalAlpha=1;poly(sp,'#ff8a72');}}
 return true;
}
function drawTrafficCar(t,mirror=false){
 // Original textured traffic renderer: glass, lamps, plates, grilles, spinning rims and turn signals.
 const yaw=t.h||0;
 const tsteer=clamp((t.yawRate||0)*2.4,-.32,.32);/* traffic front wheels turn with the lane change */
 {const em=exoticMesh(t);if(em){drawUnifiedVehicle(em,{z:t.z,x:t.x,length:t.length,yaw,roll:t.roll||0,pitch:t.pitch||0,brake:t.braking,wheelKmh:t.speed,steer:tsteer});return;}}
 const mesh=trafficModel(t);
 /* far ordinary traffic: the cheap closed version, chosen by the car's projected width at its nearer end */
 if(mirror){const pr=projection(Math.max(t.z,1),t.x);if(!mesh.bike&&2*mesh.hw*pr.w<TRAFFIC_LOD_PX&&drawTrafficLod(mesh,{z:t.z,x:t.x,yaw,roll:t.roll||0,pitch:t.pitch||0,braking:t.braking}))return;}
 else if(!mesh.bike&&!t.police&&activeView()!=='bird'){const pr=projection(Math.max(t.z,1),t.x),px=2*mesh.hw*pr.w;t._lod=t._lod?px<TRAFFIC_LOD_OUT:px<TRAFFIC_LOD_PX;
  t._imp=t._imp?px<IMP_IN:px<IMP_OUT;if(t._imp&&drawTrafficImpostor(t,mesh,yaw))return;
  if(t._lod&&drawTrafficLod(mesh,{z:t.z,x:t.x,yaw,roll:t.roll||0,pitch:t.pitch||0,braking:t.braking}))return;}
 drawMeshVehicle(mesh,{z:t.z,x:t.x,yaw,roll:t.roll||0,pitch:t.pitch||0,spin:Math.min(9,t.speed/40),wheelKmh:t.speed,steer:tsteer,braking:t.braking,signal:t.signal&&Math.sin(simTime*10)>0?Math.sign((t.targetX!=null?t.targetX:t.x)-t.x):0,traffic:t});
}

// Glass, lights, plates, grilles, rims and panel lines are painted onto whichever faces face the camera.
function decorateFace(o,mesh,part,face,S,edge){
 const {L,h}=mesh,glass='#102837',rim='#6e858799',k=part.kind,n=face.n,v=part.v,fi=face.orig.map(i=>v[i]),style=mesh.style||{};
 const quad=(pts,fill,stroke,glow)=>{const sp=pts.map(S);if(sp.some(p=>!p))return;if(glow){ctx.save();ctx.globalAlpha=.32;ctx.lineJoin='round';ctx.lineWidth=glow==='#ff6b5c'?9:4;ctx.strokeStyle=glow;poly(sp,null,glow);ctx.restore();}poly(sp,fill);if(fill===glass)glassReflect(sp);if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=edge*.8;ctx.stroke();}};
 const lerp3=(p,q,u)=>[p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u,p[2]+(q[2]-p[2])*u];
 const inset=(u0,u1,w0,w1)=>{const [p0,p1,p2,p3]=fi;const at=(u,w)=>lerp3(lerp3(p0,p1,u),lerp3(p3,p2,u),w);return [at(u0,w0),at(u1,w0),at(u1,w1),at(u0,w1)];};
 const brake=o.braking?'#ff8a72':'#d9544f',tail=o.braking?'#ff6b5c':null,lamp=(u0,u1,w0,w1)=>quad(inset(u0,u1,w0,w1),brake,null,tail),head=(u0,u1,w0,w1)=>quad(inset(u0,u1,w0,w1),'#e6efd4',null,'#e6efd4');
 const sig=o.signal||0,amber=(u0,u1,w0,w1)=>quad(inset(u0,u1,w0,w1),'#ffd772',null,'#ffd772');
 if(k==='wheel'&&(n==='left'||n==='right')){
  const c=[0,0,0];fi.forEach(p=>{c[0]+=p[0]/fi.length;c[1]+=p[1]/fi.length;c[2]+=p[2]/fi.length;});
  const ax=fi[0].map((x,i)=>x-c[i]),ay=fi[2].map((x,i)=>x-c[i]),at=(ang,r)=>{const a=ang-Math.PI/8;return [c[0]+(ax[0]*Math.cos(a)+ay[0]*Math.sin(a))*r,c[1]+(ax[1]*Math.cos(a)+ay[1]*Math.sin(a))*r,c[2]+(ax[2]*Math.cos(a)+ay[2]*Math.sin(a))*r];};
  quad(fi.map(p=>lerp3(c,p,.70)),'#a9b4b7','#2b353a');quad(fi.map(p=>lerp3(c,p,.62)),'#1d2529');
  /* Wheels at road speed spin far too fast to see spokes (over 15 turns a second at 100 km/h): the spokes
     smear into a soft disc. Below ~15 km/h the spokes show, turning at the real rate for the car's speed. */
  const kmh=o.wheelKmh??((o.spin||0)*40),blur=clamp((kmh-6)/12,0,1);
  if(blur<1){const spin=-simTime*kmh/3.6/.33;ctx.save();ctx.globalAlpha=1-blur;for(let j=0;j<5;j++){const a=spin+j*Math.PI*2/5;quad([at(a-.16,.18),at(a+.16,.18),at(a+.09,.62),at(a-.09,.62)],'#9aa6aa');}ctx.restore();}
  if(blur>0){ctx.save();ctx.globalAlpha=blur;quad(fi.map(p=>lerp3(c,p,.60)),'#4a555a');quad(fi.map(p=>lerp3(c,p,.46)),'#7d888c');quad(fi.map(p=>lerp3(c,p,.30)),'#5f6a6e');ctx.restore();}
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
 const target=units==='mph'?96.56:100;
 while(v<target/3.6&&t<40){const p=c.power*(c.electric?.95:.89)*tune,drive=Math.min(c.traction,p/(c.mass*Math.max(c.electric?5:12,v))),drag=.5*1.225*c.drag*v*v,roll=c.mass*9.81*.012;v+=(drive-(drag+roll)/c.mass)*dt;t+=dt;}
 const gearsUsed=c.electric?0:c.gears.filter(g=>g<target).length;t+=c.electric?-.2:gearsUsed*.2+.1;
 return {top,accel:t,brake:Math.pow(target/3.6,2)/(2*c.brake)*.98*(units==='mph'?3.281:1)};
}
function vehicleStatsHTML(){
 const e=vehicleEstimates(),all=Object.values(CARS).map(c=>vehicleEstimates(c)),bar=(v,min,max)=>`<i style="--fill:${Math.round(clamp((v-min)/(max-min),0.06,1)*100)}%"></i>`;
 const tops=all.map(a=>a.top),accs=all.map(a=>a.accel),brks=all.map(a=>a.brake);
 return `<span><b>${Math.round(toU(e.top))}</b> ${SPU()} TOP${bar(e.top,Math.min(...tops)*.9,Math.max(...tops))}</span><span><b>${e.accel.toFixed(1)}</b> S ${units==='mph'?'0–60':'0–100'}${bar(-e.accel,-Math.max(...accs),-Math.min(...accs)*.9)}</span><span><b>${Math.round(e.brake)}</b> ${units==='mph'?'FT 60–0':'M 100–0'}${bar(-e.brake,-Math.max(...brks),-Math.min(...brks)*.9)}</span>`;
}
// Hood camera: the road from just above the bonnet (or the tank on a bike).
function drawHoodCam(){
 const c=paints[paint]||paints.silver;
 if(isBike()){
  const g=ctx.createLinearGradient(0,H*.80,0,H);g.addColorStop(0,c[0]);g.addColorStop(1,c[2]);
  ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(W*.36,H);ctx.bezierCurveTo(W*.38,H*.86,W*.44,H*.80,W*.5,H*.80);ctx.bezierCurveTo(W*.56,H*.80,W*.62,H*.86,W*.64,H);ctx.closePath();ctx.fill();
  roundRect(W*.455,H*.835,W*.09,H*.06,4,'#08131a');ctx.fillStyle='#d4fa65';ctx.font=`600 ${Math.max(10,H*.03)}px "Barlow Condensed",Arial`;ctx.textAlign='center';ctx.fillText(dispSpeed(),W*.5,H*.878);ctx.textAlign='left';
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
  if(gameMode==='police'&&kmh>POLICE_LIMIT){camHeat=Math.min(4,camHeat+1);heat=chaseLevel();announce(`SPEED CAM · ${Math.round(toU(kmh))} ${SPU()}`,`WANTED ${'★'.repeat(heat)} / +${pts.toLocaleString()}`,2.2);}
  else announce(`SPEED CAM · ${Math.round(toU(kmh))} ${SPU()}`,record?`NEW RECORD FOR THIS RIDE / +${pts.toLocaleString()}`:`BEST ${Math.round(toU(camBest()))} ${SPU()} / +${pts.toLocaleString()}`,2);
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
  if(chaseTime>2)announce(`UNIT ${cops.length+1} ON YOUR TAIL`,`${Math.round(toU(copTopSpeed()))} ${SPU()} CRUISERS`,1.3);}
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
 t.speed=lerp(t.speed,Math.max(0,goal),Math.min(1,dt*2.2));(t.speed>goal+5?(t.braking=true,t.brakeTimer=.7):((t.brakeTimer=(t.brakeTimer||0)-dt)<=0&&t.speed<goal+1&&(t.braking=false)));
 /* Cops treat traffic as solid: they queue behind a car in their path, only move sideways into a free gap,
    and ease apart if something cuts into them. Before, they slid straight through other cars. */
 const others=traffic.filter(o=>o!==t&&!o.police),W2=.30,olen=o=>o.length||440,lapZ=(o,pad)=>o.z<t.z+t.length+pad&&o.z+olen(o)+pad>t.z;
 for(const o of others){const gap=o.z-(t.z+t.length);if(Math.abs(o.x-t.x)<W2&&gap>-40&&gap<900){t.speed=Math.min(t.speed,Math.max(0,o.speed+(gap-120)*.05));if(gap<160)t.braking=true;}}
 const dz=180-(t.z+t.length);if(dz<5000){const aim=playerX+Math.sin(simTime*1.3+(t.swerve||0))*(dz>600?.18:0),dir=Math.sign(aim-t.x),nx=t.x+dir*Math.min(Math.abs(aim-t.x),dt*(.45+heat*.06));
  if(!others.some(o=>lapZ(o,90)&&Math.abs(o.x-nx)<W2&&Math.abs(o.x-nx)<=Math.abs(o.x-t.x)))t.x=nx;t.targetX=playerX;}
 for(const o of others){if(lapZ(o,0)&&Math.abs(o.x-t.x)<W2){const away=Math.sign(t.x-o.x)||1;t.x+=away*Math.min(W2-Math.abs(o.x-t.x),dt*.9);}}
 t.x=clamp(t.x,-.9,.9);t.nextZ=t.z+t.speed*DRIVING.motionScale*dt-travel;
 for(const o of others){const oz=o.nextZ??o.z;if(Math.abs(o.x-t.x)<W2&&t.nextZ+t.length>oz-20&&t.z+t.length<=o.z+10)t.nextZ=Math.min(t.nextZ,oz-t.length-20);}/* never drive into the back of a car */
 /* Cops are solid against the player too (they used to pass straight through): one behind stops on the bumper,
    one ahead blocks and slows the player, one alongside is kept a body-width apart. */
 {const hw=(VEHICLE.playerWidth+trafficBodyWidth(t))*.48,PL=VEHICLE.playerLength,len=t.length,lap=Math.abs(t.x-playerX)<hw;
  if(lap&&rocketAltitude<1&&!devOpt.noclip){
   if(t.z+len<=180+40&&t.nextZ+len>180-8)t.nextZ=180-len-8;                                   // on the rear bumper
   else if(t.z>=180+PL-40&&t.nextZ<180+PL+8){t.nextZ=180+PL+8;speed=Math.min(speed,Math.max(t.speed,15));} // blocking ahead
   else if(t.nextZ<180+PL&&t.nextZ+len>180){const sg=Math.sign(t.x-playerX)||1,nx=playerX+sg*(hw+.005);     // alongside
    if(Math.abs(nx)<=.9)t.x=nx;else{t.x=clamp(nx,-.9,.9);playerX=t.x-sg*(hw+.005);}
    contactClock=.5;t.touched=true;if(scrapeClock<=0){shake=Math.max(shake,2.5);try{tone(170,.1,.05,'sawtooth');}catch{}scrapeClock=.25;}}}}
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
  el.innerHTML=`<span class="mh-label">WANTED</span><span class="mh-stars">${stars}</span><span class="mh-time">${fmtTime(chaseTime)}</span><span class="mh-sub">${traffic.filter(t=>t.police).length} CRUISERS · ${Math.round(toU(copTopSpeed()))} ${SPU()} · NEXT UNIT ${Math.ceil(20-chaseTime%20)}s</span>${bustTimer>.2?`<span class="mh-bust" style="--b:${Math.min(1,bustTimer/1.8)*100}%">PULLING YOU OVER</span>`:''}`;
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
  const g=ghostState();if(g&&!g.done&&ghost.model&&trackActive){const z=g.d-(world-trackStartWorld)+180;if(z>(activeView()==='cockpit'?cockpitMetrics().eyeZ+60:-600)&&z<RENDER_FAR&&activeView()!=='bird')objects.push({z,draw:()=>{const m=VehicleModels.get(ghost.model,'#5aa0ff',false,1);ctx.save();ctx.globalAlpha=.45;if(m)drawUnifiedVehicle(m,{z,x:g.x,length:CARS[ghost.model]?.length||m.l*120});else{const pr=projection(z,g.x);drawAnyRear(ghost.model,pr.x,pr.y,pr.w*(CARS[ghost.model]?.width||.29),'blue');}ctx.restore();}});}}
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
// ---------- Soundtrack: a playlist of synthesized tracks, picked to suit the highway ----------
const MUSIC_BPM=148;
let musicStyle='calm',musicHeavy=null,musicOn=true,musicGain=null,musicDelay=null,musicNoise=null,musicVerb=null,musicNext=0,musicStep=0,musicBar=0,musicTrack=0,musicFade=1,musicQueue=[],musicRegion='';
try{musicOn=localStorage.getItem('tokyo-slipstream-music')!=='off';musicStyle=localStorage.getItem('tokyo-slipstream-music-style')==='heavy'?'heavy':'calm';}catch{}
const NOTE=n=>440*Math.pow(2,(n-69)/12);
// Chords are MIDI note lists, one per bar; bass gives the root. Patterns are 16 steps per bar.
const SONGS=[
 {name:'Sakura Drive',artist:'Shibuya Weekend',style:'citypop',region:'japan',bpm:112,swing:0,
  chords:[[53,57,60,64],[52,55,59,62],[50,53,57,60],[48,52,55,59],[46,50,53,57],[45,48,52,55],[50,53,57,60],[43,47,50,53]],
  kick:'x.......x.x.....',snare:'....x.......x...',hat:'x.x.x.x.x.x.x.x.',bass:'x..x..x.x..x.x..',keys:'..x...x...x...x.',
  lead:[72,76,79,81,79,76,74,72,74,76,72,69,67,69,72,76],leadEvery:2,pad:.05,keysType:'ep'},
 {name:'Wangan Midnight',artist:'Neon Ronin',style:'synthwave',region:'japan',bpm:100,swing:0,
  chords:[[57,60,64],[53,57,60],[48,52,55],[55,59,62]],
  kick:'x.......x.......',snare:'....x.......x...',hat:'..x...x...x...x.',bass:'x.x.x.x.x.x.x.x.',keys:'',
  arp:[0,1,2,1],lead:[69,72,76,74,72,69,67,64,65,69,72,74,76,72,71,67],leadEvery:4,pad:.09,gated:true},
 {name:'Ocean Drive',artist:'Biscayne',style:'house',region:'florida',bpm:122,swing:0,
  chords:[[57,60,64,67],[50,54,57,60],[55,59,62,66],[52,55,59,62]],
  kick:'x...x...x...x...',snare:'....x.......x...',hat:'..x...x...x...x.',bass:'..x...x...x...x.',keys:'x..x..x...x..x..',
  lead:null,pad:.04,keysType:'piano',clap:true},
 {name:'Golden Hour',artist:'Coral Gables',style:'chillwave',region:'florida',bpm:88,swing:0,
  chords:[[48,52,55,59],[45,48,52,55],[41,45,48,52],[43,47,50,53]],
  kick:'x......x..x.....',snare:'....x.......x...',hat:'x.x.x.x.x.x.x.x.',bass:'x.....x...x.....',keys:'',
  arp:[0,2,1,3],lead:[76,74,72,71,72,67,69,71],leadEvery:4,pad:.11,washed:true},
 {name:'Rain on Meguro',artist:'Lo-Fi Kissa',style:'lofi',region:'any',bpm:78,swing:.2,
  chords:[[50,53,57,60,64],[55,59,62,65],[48,52,55,59,62],[57,60,64,67]],
  kick:'x.......x.x.....',snare:'....x.......x...',hat:'x.xxx.x.x.xxx.x.',bass:'x.......x.....x.',keys:'x.......x.......',
  lead:null,pad:.03,keysType:'ep',crackle:true},
 /* Heavy set (original compositions): fast drums, big distorted bass. */
 {name:'Black Ice Stomp',artist:'Ronin Sound System',style:'stomp',heavy:true,region:'any',bpm:132,swing:0,
  chords:[[45,48,52],[45,48,52],[43,46,50],[41,44,48]],
  kick:'x.x.x.x.x.x.x.x.',snare:'....x.......x...',clap:true,hat:'..x...x...x...x.',tom:'x..x..x...x..x.x',sub:'x.......x...x...',subLen:6,stab:'x.........x.....',lead:null,pad:0},
 {name:'Pressure Point',artist:'Kaneda Kid',style:'trap',heavy:true,region:'any',bpm:140,swing:0,
  chords:[[50,53,57],[50,53,57],[46,50,53],[48,51,55]],
  kick:'x.....x...x.....',snare:'........x.......',clap:true,hat:'xxxxxxxxxxxxxxxx',roll:true,sub:'x.....x...x...x.',subLen:5,glide:true,bell:[74,77,74,72,69,72,74,65],lead:null,pad:0},
 {name:'Redline Riot',artist:'Iron Lotus',style:'riot',heavy:true,region:'any',bpm:150,swing:0,
  chords:[[52,55,59],[52,55,59],[48,52,55],[50,53,57]],
  kick:'x..x..x...x..x..',snare:'....x.......x..x',hat:'x.x.x.x.x.x.x.x.',tom:'..............xx',reese:'x.xx.x.xx.x.x.xx',stab:'x.......x.......',lead:null,pad:0},
 {name:'Slipstream',artist:'Tokyo Slipstream',style:'techno',heavy:true,region:'any',bpm:148,swing:0,
  chords:[[57,60,64,69],[57,60,64,69],[53,57,60,65],[55,59,62,67]],
  kick:'x...x...x...x...',snare:'....x.......x...',hat:'..x...x...x...x.',bass:'.xxx.xxx.xxx.xxx',keys:'',
  arp:[0,1,2,3,2,1,3,2],lead:null,pad:0,acid:true}
];
function musicInit(){
 if(musicGain||!audio||!masterGain)return;
 musicGain=audio.createGain();musicGain.gain.value=0;musicGain.connect(masterGain);
 musicDelay=audio.createDelay(1);musicDelay.delayTime.value=.3;const fb=audio.createGain();fb.gain.value=.35;const wet=audio.createGain();wet.gain.value=.3;
 musicDelay.connect(fb);fb.connect(musicDelay);musicDelay.connect(wet);wet.connect(musicGain);
 // Small synthetic reverb from a decaying noise impulse.
 const len=audio.sampleRate;musicNoise=audio.createBuffer(1,len,audio.sampleRate);const d=musicNoise.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
 const ir=audio.createBuffer(2,audio.sampleRate*2.2,audio.sampleRate);for(let c=0;c<2;c++){const x=ir.getChannelData(c);for(let i=0;i<x.length;i++)x[i]=(Math.random()*2-1)*Math.pow(1-i/x.length,2.6);}
 musicVerb=audio.createConvolver();musicVerb.buffer=ir;const vg=audio.createGain();vg.gain.value=.32;musicVerb.connect(vg);vg.connect(musicGain);
 /* heavy bus: soft-clip distortion that gives the heavy set its weight */
 musicHeavy=audio.createGain();musicHeavy.gain.value=.7;const ws=audio.createWaveShaper(),curve=new Float32Array(2048);for(let i=0;i<2048;i++){const x=i/1023.5-1;curve[i]=Math.tanh(x*3.2)/Math.tanh(3.2);}ws.curve=curve;ws.oversample='2x';const hl=audio.createBiquadFilter();hl.type='lowpass';hl.frequency.value=6500;musicHeavy.connect(ws);ws.connect(hl);hl.connect(musicGain);
 musicNext=audio.currentTime+.1;musicStep=0;musicBar=0;pickMusicTrack(true);
}
function mHeavyOut(node){node.connect(musicHeavy||musicGain);}
function m808(t,freq,dur,peak=.5,glideTo=0){const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.setValueAtTime(freq*2.2,t);o.frequency.exponentialRampToValueAtTime(freq,t+.035);if(glideTo)o.frequency.exponentialRampToValueAtTime(glideTo,t+dur*.9);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+.006);g.gain.setValueAtTime(peak,t+dur*.6);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);mHeavyOut(g);o.start(t);o.stop(t+dur+.05);}
function mTom(t,freq,peak=.5){const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.setValueAtTime(freq*1.9,t);o.frequency.exponentialRampToValueAtTime(freq,t+.14);mEnv(g,t,peak,.32);o.connect(g);mHeavyOut(g);if(musicVerb)g.connect(musicVerb);o.start(t);o.stop(t+.4);mNoise(t,'bandpass',freq*3,.06,.08,1.5);}
function mHeavyKick(t,lvl=.95){const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.setValueAtTime(190,t);o.frequency.exponentialRampToValueAtTime(42,t+.10);mEnv(g,t,lvl,.26,.002);o.connect(g);mHeavyOut(g);o.start(t);o.stop(t+.32);mNoise(t,'highpass',3000,.08,.012);}
function mReese(t,freq,dur,cut){const f=audio.createBiquadFilter(),g=audio.createGain();f.type='lowpass';f.frequency.value=cut;f.Q.value=3;for(const d of [-14,14]){const o=audio.createOscillator();o.type='sawtooth';o.frequency.value=freq;o.detune.value=d;o.connect(f);o.start(t);o.stop(t+dur+.03);}mEnv(g,t,.22,dur,.004);f.connect(g);mHeavyOut(g);}
function musicRegionNow(){const l=routeSettings().landscape;return l==='tokyo'?'japan':'florida';}
function pickMusicTrack(first){
 const region=musicRegionNow();if(!musicQueue.length||region!==musicRegion){musicRegion=region;musicQueue=SONGS.map((t,i)=>i).filter(i=>(SONGS[i].region===region||SONGS[i].region==='any')&&!!SONGS[i].heavy===(musicStyle==='heavy'));for(let i=musicQueue.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[musicQueue[i],musicQueue[j]]=[musicQueue[j],musicQueue[i]];}const pref=musicStyle==='heavy'?-1:musicQueue.findIndex(i=>SONGS[i].region===region);if(pref>0)[musicQueue[0],musicQueue[pref]]=[musicQueue[pref],musicQueue[0]];}
 musicTrack=musicQueue.shift();musicStep=0;musicBar=0;musicFade=1;if(musicDelay)musicDelay.delayTime.setValueAtTime(60/SONGS[musicTrack].bpm*.75,audio.currentTime);showNowPlaying();
}
function setMusicStyle(v){musicStyle=v==='heavy'?'heavy':'calm';try{localStorage.setItem('tokyo-slipstream-music-style',musicStyle);}catch{}
 document.querySelectorAll('[data-music-style]').forEach(b=>{const on=b.dataset.musicStyle===musicStyle;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on));});
 if(audio&&musicGain){musicQueue=[];musicFade=0;pickMusicTrack();}try{updateMenuSummaries();}catch{}}
document.querySelectorAll('[data-music-style]').forEach(b=>b.addEventListener('click',()=>setMusicStyle(b.dataset.musicStyle)));setTimeout(()=>setMusicStyle(musicStyle));
function skipMusicTrack(){if(!audio){return;}musicFade=0;pickMusicTrack();}
function showNowPlaying(){const t=SONGS[musicTrack];const el=$('nowPlaying');if(el){el.innerHTML=`<i>♪</i><span><b>${t.name}</b><small>${t.artist}</small></span>`;el.classList.add('show');clearTimeout(showNowPlaying.timer);showNowPlaying.timer=setTimeout(()=>el.classList.remove('show'),4200);}}
function mEnv(g,t,peak,decay,attack=.003){g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,peak),t+attack);g.gain.exponentialRampToValueAtTime(0.0001,t+attack+decay);}
function mOut(node,{delay=0,verb=0}={}){node.connect(musicGain);if(delay)node.connect(musicDelay);if(verb&&musicVerb)node.connect(musicVerb);}
function mKick(t,lvl=.9){const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(45,t+.12);mEnv(g,t,lvl,.3);o.connect(g);mOut(g);o.start(t);o.stop(t+.36);}
function mNoise(t,type,freq,peak,decay,q=1,verb=0){const s=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();s.buffer=musicNoise;f.type=type;f.frequency.value=freq;f.Q.value=q;mEnv(g,t,peak,decay);s.connect(f);f.connect(g);mOut(g,{verb});s.start(t,Math.random()*.5);s.stop(t+decay+.05);}
function mSnare(t,tr){mNoise(t,'bandpass',tr.gated?1800:2200,tr.gated?.34:.26,tr.gated?.22:.14,1.1,tr.gated?1:.4);const o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.setValueAtTime(220,t);o.frequency.exponentialRampToValueAtTime(140,t+.06);mEnv(g,t,.18,.09);o.connect(g);mOut(g);o.start(t);o.stop(t+.12);}
function mTone(t,freq,{type='sawtooth',peak=.1,decay=.2,attack=.004,cut=2400,q=1,delay=0,verb=0,detune=0,sweep=0}={}){
 const f=audio.createBiquadFilter(),g=audio.createGain();f.type='lowpass';f.Q.value=q;f.frequency.setValueAtTime(cut*(sweep?2.2:1),t);if(sweep)f.frequency.exponentialRampToValueAtTime(Math.max(90,cut*.4),t+attack+decay);
 const os=[];for(const dt of detune?[-detune,detune]:[0]){const o=audio.createOscillator();o.type=type;o.frequency.value=freq;o.detune.value=dt;o.connect(f);o.start(t);o.stop(t+attack+decay+.05);os.push(o);}
 mEnv(g,t,peak/(detune?1.5:1),decay,attack);f.connect(g);mOut(g,{delay,verb});
}
function mEP(t,freq,peak,decay){const o=audio.createOscillator(),m=audio.createOscillator(),mg=audio.createGain(),g=audio.createGain();o.type='sine';o.frequency.value=freq;m.type='sine';m.frequency.value=freq*2;mg.gain.setValueAtTime(freq*1.4,t);mg.gain.exponentialRampToValueAtTime(freq*.05,t+decay*.6);m.connect(mg);mg.connect(o.frequency);mEnv(g,t,peak,decay,.006);o.connect(g);mOut(g,{verb:1});o.start(t);m.start(t);o.stop(t+decay+.05);m.stop(t+decay+.05);}
function updateMusic(){
 if(!audio||!masterGain)return;musicInit();if(!musicGain)return;
 const level=(!musicOn||!volumeOn?0:mode==='playing'?.62:mode==='lobby'?.45:mode==='paused'?.2:0)*vol.music;
 musicFade=Math.min(1,musicFade+.02);musicGain.gain.setTargetAtTime(level*musicFade,audio.currentTime,.25);
 if(level<=0){musicNext=Math.max(musicNext,audio.currentTime+.05);return;}
 if(musicRegionNow()!==musicRegion&&musicStep%16===0){musicQueue=[];pickMusicTrack();}
 const tr=SONGS[musicTrack],sixteenth=60/tr.bpm/4,intensity=clamp((mode==='playing'?speed:60)/260,0,1);
 if(musicNext<audio.currentTime-.2)musicNext=audio.currentTime+.05;
 while(musicNext<audio.currentTime+.12){
  const s=musicStep%16,bar=musicBar,chord=tr.chords[bar%tr.chords.length],root=chord[0],intro=bar<1,t=musicNext+(s%2?sixteenth*tr.swing:0),hit=p=>p&&p[s]==='x';
  if(hit(tr.kick)&&!intro){if(tr.heavy&&tr.style!=='techno')mHeavyKick(t,.9+intensity*.1);else mKick(t,tr.style==='lofi'?.55:.85);}
  if(hit(tr.snare)&&!intro){if(tr.clap)mNoise(t,'bandpass',1400,.3,.12,.9,.6);else mSnare(t,tr);}
  if(hit(tr.hat)){mNoise(t,'highpass',tr.style==='lofi'?6000:8500,tr.style==='house'&&s%4===2?.14:tr.roll?(s%4===0?.07:.04):.06,tr.style==='house'&&s%4===2?.12:.03);
   if(tr.roll&&bar%2===1&&s>=12){for(let r=1;r<3;r++)mNoise(t+sixteenth*r/3,'highpass',9000,.035,.02);}}
  if(tr.tom&&hit(tr.tom)&&!intro)mTom(t,NOTE(root-12+[0,7,3,10][s%4]),.45);
  if(tr.sub&&hit(tr.sub)&&!intro){const nx=tr.chords[(bar+1)%tr.chords.length][0];m808(t,NOTE(root-24),sixteenth*tr.subLen,.55,tr.glide&&s>=12?NOTE(nx-24):0);}
  if(tr.reese&&hit(tr.reese)&&!intro)mReese(t,NOTE(root-24),sixteenth*.9,260+intensity*900);
  if(tr.stab&&hit(tr.stab)&&!intro&&bar%2===0)for(const n of chord)mTone(t,NOTE(n+12),{type:'square',peak:.035,decay:.16,cut:1800,delay:1,verb:1});
  if(tr.bell&&s%4===0&&bar%4>=2&&!intro){const n=tr.bell[((bar%2)*4+s/4)%tr.bell.length];mEP(t,NOTE(n),.04,.5);}
  if(hit(tr.bass)&&!intro){const n=root-12+(tr.style==='citypop'&&s%4===3?12:0);mTone(t,NOTE(n),{type:tr.style==='house'||tr.style==='lofi'?'triangle':'sawtooth',peak:tr.style==='lofi'?.22:.18,decay:tr.style==='synthwave'?.12:.2,cut:tr.acid?300+intensity*1600:420,q:tr.acid?12:4,sweep:tr.acid||tr.style==='citypop'});}
  if(tr.keys&&hit(tr.keys)){for(const n of chord.slice(1))tr.keysType==='piano'?mTone(t,NOTE(n+12),{type:'triangle',peak:.05,decay:.25,cut:3200,verb:1}):mEP(t,NOTE(n+12),.035,tr.style==='lofi'?1.2:.45);}
  if(tr.pad&&s===0)for(const n of chord)mTone(t,NOTE(n+12),{type:'sawtooth',peak:tr.pad,attack:tr.washed?.6:.3,decay:60/tr.bpm*4,cut:tr.washed?1200:1700,detune:9,verb:1});
  if(tr.arp&&s%2===0&&!intro){const n=chord[tr.arp[(s/2)%tr.arp.length]%chord.length]+24;mTone(t,NOTE(n),{type:tr.acid?'square':'triangle',peak:.045,decay:.14,cut:tr.acid?1200+intensity*2400:2600,delay:1});}
  if(tr.lead&&bar%8>=4&&s%tr.leadEvery===0){const idx=((bar%4)*16+s)/tr.leadEvery|0,n=tr.lead[idx%tr.lead.length];if((idx*7+bar)%5!==0)mTone(t,NOTE(n+(tr.style==='synthwave'?0:12)),{type:tr.style==='citypop'?'square':'sawtooth',peak:.05,decay:sixteenth*tr.leadEvery*.9,cut:3000,delay:1,verb:1,detune:tr.style==='synthwave'?6:0});}
  if(tr.crackle&&Math.random()<.4)mNoise(t,'highpass',3000,.02+Math.random()*.03,.01);
  if(s===15&&bar%4===3)mNoise(t,'bandpass',3000,.15,.3,.7,1);
  musicNext+=sixteenth;musicStep++;if(musicStep%16===0){musicBar++;if(musicBar>=56){musicFade=0;pickMusicTrack();}}
 }
}
function toggleMusic(){musicOn=!musicOn;try{localStorage.setItem('tokyo-slipstream-music',musicOn?'on':'off');}catch{}const b=$('musicBtn');if(b){b.classList.toggle('muted',!musicOn);b.setAttribute('aria-pressed',String(musicOn));b.title=musicOn?'Music on (N)':'Music off (N)';}if(musicOn&&!volumeOn)toggleSound();if(musicOn&&audio)showNowPlaying();else announce('MUSIC OFF','',1.2);}
function mirrorCamera(side){const sign=side==='left'?-1:side==='right'?1:0;return {side,eyeX:playerX+sign*VEHICLE.playerWidth*.55,eyeZ:VEHICLE.playerRear+VEHICLE.playerLength*.65,height:112,yaw:sign*.34,focal:.72,horizon:.22};}
function mirrorProjection(side,xNorm,z,height=0){
 const c=mirrorCamera(side),d=c.eyeZ-z,rx=(xNorm-c.eyeX+curve(z)-curve(c.eyeZ))*VEHICLE.roadHalf,cs=Math.cos(c.yaw),sn=Math.sin(c.yaw),depth=d*cs+rx*sn,lateral=rx*cs-d*sn;
 return {x:.5+lateral/Math.max(70,depth)*c.focal,y:c.horizon+(c.height-height)/Math.max(70,depth)*c.focal,depth,scale:c.focal/Math.max(70,depth)};
}
function mirrorVehicles(side){
 const c=mirrorCamera(side);return traffic.filter(t=>{if(t.z>c.eyeZ-80||t.z+(t.length||440)<c.eyeZ-6000)return false;const z=Math.min(t.z+(t.length||440),c.eyeZ-100),p=mirrorProjection(side,t.x,z),hw=trafficBodyWidth(t)*VEHICLE.roadHalf*p.scale*.5;return p.depth>40&&p.x+hw>0&&p.x-hw<1;});
}
function frontCar(t,x,y,w){
 ctx.save();ctx.translate(x,y);ctx.scale(w/100,w/100);
 const color=t.exotic?TRAFFIC_COLORS[t.color]:t.color==='red'?'#97525a':t.color==='dark'?'#4f6e7a':t.color==='taxi'?'#a79e65':'#b9cbc4';
 const tall=t.type==='truck'||t.type==='van';roundRect(-46,tall?-83:-49,92,tall?85:51,8,color);
 poly([[-31,tall?-76:-44],[31,tall?-76:-44],[40,-23],[-40,-23]],'#152e3a');
 roundRect(-44,-17,19,5,2,'#e5f5d9');roundRect(25,-17,19,5,2,'#e5f5d9');line(-23,-14,23,-14,'#20363b',3);roundRect(-13,-8,26,7,1,'#c8d0b4');ctx.restore();
}
// What the mirrors show: a scaled-down version of the real surroundings behind the car. The game's own sky
// image (mirrored), the route's ground, asphalt, markings and walls in the current light, street lamps (lit at
// night), the roadside trees or buildings of the scene you are driving through, and the traffic, all in
// distance order, with the same haze as the main view.
const MIRROR_FAR=6000;
function mirrorEnv(side,x,y,w,h,c,point){
 const A=atmosphere(),pal=skyPalette(),hy=y+h*c.horizon,night=!A.day&&!A.sunset,land=routeSettings().landscape;
 ctx.fillStyle=pal.stops[0];ctx.fillRect(x,y,w,hy-y+1);
 if(skyCanvas&&skyCanvas.width>1&&!devOpt.hide.sky){const hz=clamp(projection(RENDER_FAR).y/H,.15,.9),dh=w*H*hz/(W*.5);ctx.save();ctx.translate(x+w,0);ctx.scale(-1,1);ctx.drawImage(skyCanvas,skyCanvas.width*.25,0,skyCanvas.width*.5,skyCanvas.height*hz,0,hy-dh,w,dh+1);ctx.restore();}
 const gr=ctx.createLinearGradient(0,hy,0,y+h);gr.addColorStop(0,A.day?'#53645b':'#213b3c');gr.addColorStop(1,A.day?'#34483d':'#132a2b');ctx.fillStyle=gr;ctx.fillRect(x,hy,w,y+h-hy);
 const z0=c.eyeZ-MIRROR_FAR,z1=c.eyeZ-90;
 const ribbon=(za,zb,l1,l2,color,h1=0,h2=0)=>{const a=[],b=[],n=Math.max(1,Math.ceil((zb-za)/400));for(let i=0;i<=n;i++){const z=lerp(za,zb,i/n);a.push(point(l1,z,h1));b.push(point(l2,z,h2));}poly([...a,...b.reverse()],color);};
 const asphalt=A.sunset?'#4a3f62':A.day&&A.wet<=.3?'#5a6274':'#25243e',markPaint=A.day?'#f4f1e8':'#e8e4f0';
 ribbon(z0,z1,-1.72,1.72,A.day?'#747b72':'#3c4d4c');ribbon(z0,z1,-1.2,1.2,A.day?'#2c3140':'#14162a');ribbon(z0,z1,-1.07,1.07,asphalt);
 ribbon(z0,z1,-1.02,-.992,land==='tokyo'?markPaint:'#f2c94c');ribbon(z0,z1,.992,1.02,markPaint);
 for(const [da,db] of roadDashes(world+z0,MIRROR_FAR-90))for(const lane of [-.5,0,.5])ribbon(z0+da,z0+db,lane-.012,lane+.012,markPaint);
 const wallCol=A.sunset?'#8a6e86':A.day?'#c9ccd2':'#34344e',wallTop=A.sunset?'#ffd0b0':A.day?'#eef0f2':'#5a5a7a';
 const items=[];
 if(!inTunnel())for(const sd of [-1,1]){items.push({z:z0,draw:()=>{ribbon(z0,z1,sd*1.12,sd*1.12,wallCol,0,46);ribbon(z0,z1,sd*1.12,sd*1.17,wallTop,46,46);}});}
 // street lamps every 48 m, their arms reaching over the road; lit at night and dusk
 for(let z=Math.floor((c.eyeZ-360+(world%4800))/4800)*4800+180-(world%4800);z>z0;z-=4800)for(const sd of [-1,1])items.push({z,draw:()=>{const b=point(sd*1.23,z),t=point(sd*1.23,z,480),arm=point(sd*1.0,z,500),k=mirrorProjection(side,0,z).scale*w;line(b[0],b[1],t[0],t[1],'#30434a',Math.max(1,8*k));line(t[0],t[1],arm[0],arm[1],'#30434a',Math.max(1,6*k));
  if(night||A.sunset){const r=Math.max(2,70*k),g=ctx.createRadialGradient(arm[0],arm[1],0,arm[0],arm[1],r);g.addColorStop(0,'#fff4c8cc');g.addColorStop(.25,'#ffe6a033');g.addColorStop(1,'#ffe6a000');ctx.fillStyle=g;ctx.fillRect(arm[0]-r,arm[1]-r,r*2,r*2);}else roundRect(arm[0]-12*k,arm[1]-2*k,24*k,4*k,2*k,'#ebf2c8');}});
 // roadside scenery of the scene behind you, at half the main view's density
 const sp=2600;
 if(!inTunnel())for(let z=Math.floor((c.eyeZ-400+(world%sp))/sp)*sp-(world%sp);z>z0;z-=sp){const n=Math.round((world+z)/sp),sc=sceneAt(world+z);if(sc==='causeway'||sc==='speedway')continue;
  for(const sd of [-1,1]){const seed=(Math.imul(n,2654435761)^(sd>0?0x9e37:0))>>>0;
   const tree=land==='tokyo'?(sc==='jpark'||sc==='canal'||sc==='fuji'?'sakura':null):(sc==='bayshore'||sc==='grove'||sc==='bayfront'?(seed%2?'shade':'palm'):sc==='glades'||sc==='hammock'||sc==='gcanal'?'shade':sc==='city'||sc==='downtown'||sc==='village'||sc==='river'?null:sc==='soundwall'?null:'palm');
   if(tree)items.push({z,draw:()=>tree==='sakura'?drawSakura(z,sd,seed):tree==='shade'?drawShadeTree(z,sd,seed,sd*1.5):drawPalm(z,sd,seed)});
   else if(sc!=='soundwall'&&sc!=='lakes'&&sc!=='golf')items.push({z:z-1100,draw:()=>mirrorBlock(point,z-1100,z,sd,seed,pal,night)});}}
 items.sort((a,b)=>a.z-b.z);
 projHook=(z,lat)=>{const a=mirrorProjection(side,lat,z,0);return {x:x+a.x*w,y:hy+(a.y-c.horizon)*w,w:VEHICLE.roadHalf*a.scale*w,s:a.scale*w,depth:a.depth};};mirrorFlip=-1;
 try{for(const it of items)it.draw();}finally{projHook=null;mirrorFlip=1;}
}
// The surroundings are painted into a small buffer per mirror at ~85% of screen resolution and refreshed every
// other frame (mirrors alternate); the traffic is drawn on top at full resolution every frame.
const mirrorBufs={};
function mirrorScene(side,x,y,w,h,c,point,cars,key){
 const k=.85*Math.min(DPR,2),pw=Math.max(8,Math.round(w*k)),ph=Math.max(8,Math.round(h*k));let m=mirrorBufs[key];
 if(!m){const cv=document.createElement('canvas');m=mirrorBufs[key]={cv,c:cv.getContext('2d',{alpha:false}),f:-9,x:0,y:0,n:Object.keys(mirrorBufs).length};}
 const moved=m.cv.width!==pw||m.cv.height!==ph||Math.abs(m.x-x)>.5||Math.abs(m.y-y)>.5,due=frameNo!==m.f&&((frameNo+m.n)%2===0||Math.abs(frameNo-m.f)>2);
 if(moved||due){if(m.cv.width!==pw)m.cv.width=pw;if(m.cv.height!==ph)m.cv.height=ph;m.x=x;m.y=y;m.f=frameNo;
  const main=ctx;ctx=m.c;try{ctx.setTransform(pw/w,0,0,ph/h,-x*pw/w,-y*ph/h);mirrorEnv(side,x,y,w,h,c,point);}finally{ctx=main;}}
 {const q=ctx.imageSmoothingQuality;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(m.cv,x,y,w,h);ctx.imageSmoothingQuality=q;}
 const A=atmosphere(),pal=skyPalette(),hy=y+h*c.horizon;
 cars.sort((a,b)=>a.z-b.z).forEach(t=>{projHook=(z,lat)=>{const a=mirrorProjection(side,lat,z,0);return {x:x+a.x*w,y:hy+(a.y-c.horizon)*w,w:VEHICLE.roadHalf*a.scale*w,s:a.scale*w,depth:a.depth};};mirrorFlip=-1;
  try{drawTrafficCar(t,true);}finally{projHook=null;mirrorFlip=1;}});
 // distance haze in the sky's horizon colour, as in the main view; a little darker glass
 const hz=ctx.createLinearGradient(0,hy-h*.12,0,hy+h*.2);hz.addColorStop(0,pal.hor+'00');hz.addColorStop(.45,pal.hor+(A.fog?'99':'44'));hz.addColorStop(1,pal.hor+'00');ctx.fillStyle=hz;ctx.fillRect(x,hy-h*.12,w,h*.32);
 ctx.fillStyle='rgba(6,12,18,.10)';ctx.fillRect(x,y,w,h);
}
// A low-detail building face for the mirrors: facade and, after dark, a grid of lit windows.
function mirrorBlock(point,za,zb,sd,seed,pal,night){
 const lat=sd*(1.9+(seed%3)*.15),hgt=700+(seed%6)*260,cols=pal.far,col=cols[seed%cols.length];
 const q=[point(lat,za),point(lat,zb),point(lat,zb,hgt),point(lat,za,hgt)];poly(q,col);
 if(night){ctx.fillStyle=pal.window;const rows=Math.min(6,Math.round(hgt/180));for(let r=1;r<rows;r++)for(let k=1;k<5;k++){if(((seed>>(r+k))&3)===0)continue;const zz=lerp(za,zb,k/5),p=point(lat,zz,r*hgt/rows),p2=point(lat,zz+90,r*hgt/rows+50);const ww=Math.abs(p2[0]-p[0]),hh=Math.abs(p2[1]-p[1]);if(ww>.6)ctx.fillRect(Math.min(p[0],p2[0]),Math.min(p[1],p2[1]),ww,Math.max(.8,hh));}}
}
function drawMirror(side,x,y,w,h,digital=false){
 const cars=mirrorVehicles(side),blind=side!=='rear'&&traffic.some(t=>(side==='left'?t.x<playerX-.12:t.x>playerX+.12)&&Math.abs(t.x-playerX)<.85&&t.z<playerFront()+100&&t.z+(t.length||440)>180-220);
 // Exterior mirrors have painted housings; all glass uses its own rear-facing camera.
 roundRect(x-6,y-5,w+12,h+11,side==='rear'||digital?7:14,side==='rear'||digital?'#071117':paints[paint][1]);roundRect(x-3,y-3,w+6,h+6,7,'#071117');ctx.save();ctx.beginPath();ctx.roundRect(x,y,w,h,5);ctx.clip();
 const center=x+w*.5,c=mirrorCamera(side),point=(xn,z,hh=0)=>{const p=mirrorProjection(side,xn,z,hh);return [x+p.x*w,y+h*c.horizon+(p.y-c.horizon)*w];};
 mirrorScene(side,x,y,w,h,c,point,cars,side+(digital?'d':''));
 // The edge of our own 911 gives the side mirrors a fixed spatial reference.
 if(side!=='rear'&&!isBike()&&!digital){const bx=side==='left'?x+w*.86:x;poly([[bx,y+h*.55],[bx+w*.14,y+h*.45],[bx+w*.19,y+h],[bx-w*.05,y+h]],paints[paint][2]);}
 ctx.fillStyle='#d0e5cf9a';ctx.font=`${Math.max(5,Math.min(7,w*.035))}px Arial`;ctx.textAlign='center';ctx.fillText(side==='rear'?'REAR VIEW':side==='left'?'L':'R',center,y+h-5);ctx.textAlign='left';ctx.restore();
 ctx.strokeStyle=blind?'#f5c577':'#78918488';ctx.lineWidth=blind?2:1;ctx.beginPath();ctx.roundRect(x-1,y-1,w+2,h+2,6);ctx.stroke();
 if(blind){ctx.fillStyle='#f4c06a';ctx.beginPath();ctx.arc(side==='left'?x+9:x+w-9,y+10,3,0,Math.PI*2);ctx.fill();}
}
function cockpitLayout(){
 const hand=COCKPITS[cockpitIdentity()]?.rightHandDrive?'right':driveSide,mobile=W<700,driver=hand==='left'?.39:.61;
 return {hand,mobile,wheelX:W*driver,wheelY:H*.79,wheelR:Math.min(H*.27,W*.23),clusterX:W*driver,clusterY:H*.52,gaugeR:Math.min(H*.073,W*.045),consoleX:W*(hand==='left'?.74:.26),mirrorY:H*.36,mirrorW:W*.158,mirrorH:H*.17,pillarFoot:.265};
}
function gauge(x,y,r,value,max,label,unit,major=0){
 ctx.save();ctx.translate(x,y);ctx.shadowColor='#000';ctx.shadowBlur=8;ctx.fillStyle='#061016';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#506167';ctx.lineWidth=1.5;ctx.stroke();ctx.strokeStyle='#a6b2a5';ctx.lineWidth=1;
 for(let i=0;i<=20;i++){const a=Math.PI*.76+i/20*Math.PI*1.48,outer=r*.87,inner=r*(i%5===0?.68:.78);line(Math.cos(a)*inner,Math.sin(a)*inner,Math.cos(a)*outer,Math.sin(a)*outer,i>17?'#ba6359':'#a3b3ad',i%5===0?1.2:.6);}
 const a=Math.PI*.76+clamp(value/max,0,1)*Math.PI*1.48;line(-Math.cos(a)*r*.12,-Math.sin(a)*r*.12,Math.cos(a)*r*.68,Math.sin(a)*r*.68,'#ee765b',1.6);
 ctx.fillStyle='#bdcfc4';ctx.textAlign='center';ctx.font=`${Math.max(5,r*.17)}px Arial`;ctx.fillText(label,0,-r*.31);
 if(major){ctx.fillStyle='#e4e8d8';ctx.font=`600 ${r*.50}px "Barlow Condensed",Arial`;ctx.fillText(Math.round(value),0,r*.30);ctx.font=`${Math.max(5,r*.15)}px Arial`;ctx.fillStyle='#8da798';ctx.fillText(unit,0,r*.53);}else{ctx.font=`${Math.max(5,r*.22)}px Arial`;ctx.fillText(unit,0,r*.35);}
 ctx.textAlign='left';ctx.restore();
}
// Custom interiors for the expanded garage: leather, trim and accent lighting that match each car.
const INTERIORS={
 chiron:{dash:['#3d5585','#22345c','#141f3a','#070c18'],hood:['#5f78a8','#283e6a','#0b1428','#121d36'],pillar:'#1d2c4a',door:'#101a30',trim:'#d3dbe0',accent:'#5aa2ff',screen:'#11284d',console:'#c9d3d8',wheel:'#0d1830',spoke:'#c9d3d8',hub:'#1b2c50',stitch:'#9ec4ffaa',seat:'#24427a',seatTrim:'#d3dbe0'},
 jesko:{dash:['#45484d','#222428','#121315','#060707'],hood:['#55585e','#26282c','#0b0c0d','#151618'],pillar:'#1a1b1e',door:'#0e0f11',trim:'#ff7a1a',accent:'#ff7a1a',screen:'#1b1d21',console:'#18191b',wheel:'#0a0b0c',spoke:'#3a3d42',hub:'#1c1e21',stitch:'#ff7a1acc',seat:'#1b1c1f',seatTrim:'#ff7a1a'},
 zonda:{dash:['#9a6a42','#6a4225','#3f2614','#1c100a'],hood:['#a8774c','#6a4225','#25150a','#3a2212'],pillar:'#4a2e1a',door:'#3a2212',trim:'#dfe5e8',accent:'#e2343c',screen:'#1b1511',console:'#cfd6d8',wheel:'#2a1a10',spoke:'#cfd6d8',hub:'#3a2414',stitch:'#f2d3a8cc',seat:'#a86e42',seatTrim:'#f2d3a8'},
 gtr:{dash:['#41464c','#1f2327','#131619','#060809'],hood:['#4d535a','#23272c','#0a0c0e','#14171a'],pillar:'#1b1e22',door:'#101215',trim:'#e2343c',accent:'#e2343c',screen:'#16191d',console:'#15181b',wheel:'#0b0d0f',spoke:'#40464c',hub:'#1d2125',stitch:'#e2343ccc',seat:'#24282d',seatTrim:'#e2343c'},
 supra:{dash:['#6b2a2f','#441a1e','#270c0f','#100506'],hood:['#7a3a3f','#4a1c20','#160608','#2a0e11'],pillar:'#2a1416',door:'#1f0b0d',trim:'#c2ccd0',accent:'#ff4a4a',screen:'#1d1214',console:'#1d1012',wheel:'#140809',spoke:'#c2ccd0',hub:'#2a1013',stitch:'#ffb0b0aa',seat:'#8a2128',seatTrim:'#c2ccd0'},
 civic:{dash:['#363c42','#1c2024','#111417','#060708'],hood:['#454b52','#21252a','#0a0b0d','#14171a'],pillar:'#191c20',door:'#0f1114',trim:'#d7262c',accent:'#ff3b42',screen:'#16191d',console:'#141619',wheel:'#0a0b0d',spoke:'#d7262c',hub:'#1b1e22',stitch:'#ff5a5fcc',seat:'#c11f27',seatTrim:'#1b1e22'},
 rsq8:{dash:['#454a50','#272b2f','#16191c','#08090a'],hood:['#555a60','#2a2e33','#0d0f11','#181b1e'],pillar:'#1f2226',door:'#131518',trim:'#a9b2b7',accent:'#e23b3b',screen:'#14181c',console:'#1a1d20',wheel:'#0d0f11',spoke:'#a9b2b7',hub:'#202428',stitch:'#e23b3bcc',seat:'#2c3034',seatTrim:'#e23b3b'},
 g63:{dash:['#7a4e2d','#52321b','#2e1a0d','#140b05'],hood:['#8a5c38','#55341c','#1e1007','#331d0e'],pillar:'#3a2312',door:'#2a180b',trim:'#d6b073',accent:'#ffb43a',screen:'#1a130d',console:'#1f140b',wheel:'#24160c',spoke:'#d6b073',hub:'#3a2414',stitch:'#f0d6a8cc',seat:'#8a5530',seatTrim:'#f0d6a8'},
 raptor:{dash:['#3b4146','#202428','#131619','#060809'],hood:['#4a5056','#24282c','#0b0d0f','#15181b'],pillar:'#1c1f22',door:'#121416',trim:'#ff7a1a',accent:'#ff8a2a',screen:'#171a1d',console:'#15181a',wheel:'#0c0e10',spoke:'#ff7a1a',hub:'#1e2124',stitch:'#ff7a1acc',seat:'#272b2f',seatTrim:'#ff7a1a'},
 miata:{dash:['#33373b','#1b1e21','#111315','#060708'],hood:['#43474c','#202326','#0b0c0d','#151719'],pillar:'#1a1c1f',door:'#7a1820',trim:'#c9d1d5',accent:'#ff4652',screen:'#151719',console:'#141618',wheel:'#0a0b0c',spoke:'#c9d1d5',hub:'#1b1d20',stitch:'#ff9aa0aa',seat:'#a3202b',seatTrim:'#c9d1d5'}
};
// ---------- Per-car cockpit layouts: each new car gets its own cluster, centre stack, console and wheel ----------
const rpmRatio=()=>clamp(engineRPM/currentCar().redline,0,1);
function cpGlass(x,y,w,h,r=6,tint='#071018'){roundRect(x-3,y-3,w+6,h+6,r+2,'#010406');const g=ctx.createLinearGradient(0,y,0,y+h);g.addColorStop(0,tint);g.addColorStop(1,'#03070a');roundRect(x,y,w,h,r,g);ctx.fillStyle='#ffffff07';ctx.beginPath();ctx.moveTo(x+w*.55,y);ctx.lineTo(x+w,y);ctx.lineTo(x+w,y+h*.45);ctx.closePath();ctx.fill();}
function cpText(t,x,y,size,col,align='center',weight=700,font='"Barlow Condensed",Arial'){ctx.font=`${weight} ${Math.max(5,size)}px ${font}`;ctx.fillStyle=col;ctx.textAlign=align;ctx.fillText(t,x,y);ctx.textAlign='left';}
function cpArc(x,y,r,a0,a1,col,w,glow){ctx.strokeStyle=col;ctx.lineWidth=w;if(glow){ctx.shadowColor=col;ctx.shadowBlur=glow;}ctx.beginPath();ctx.arc(x,y,r,a0,a1);ctx.stroke();ctx.shadowBlur=0;}
function cpRing(x,y,r,w,light='#e6ecee',dark='#6c777c'){const g=ctx.createLinearGradient(x-r,y-r,x+r,y+r);g.addColorStop(0,light);g.addColorStop(.5,dark);g.addColorStop(1,light);ctx.strokeStyle=g;ctx.lineWidth=w;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();}
// A digital sweep: track, filled arc up to the value, red zone and a centre readout.
function cpSweep(x,y,r,ratio,col,w,{start=Math.PI*.75,span=Math.PI*1.5,red=.86}={}){cpArc(x,y,r,start,start+span,'#1b262c',w);cpArc(x,y,r,start+span*red,start+span,'#5a1a1f',w);cpArc(x,y,r,start,start+span*Math.max(.001,ratio),ratio>red?'#ff4a4a':col,w,10);}
// Analogue dial with a custom face colour, numerals and a needle.
function cpDial(x,y,r,value,max,{face='#05090c',ink='#cfd8d4',needle='#ff5a3c',ticks=10,labels=null,label='',start=Math.PI*.75,span=Math.PI*1.5,bezel=null}={}){
 if(bezel)cpRing(x,y,r*1.08,r*.12,...bezel);ctx.fillStyle=face;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
 for(let i=0;i<=ticks*2;i++){const a=start+i/(ticks*2)*span,o=r*.9,ii=r*(i%2?.82:.74);line(x+Math.cos(a)*ii,y+Math.sin(a)*ii,x+Math.cos(a)*o,y+Math.sin(a)*o,ink,i%2?.7:1.4);}
 if(labels)labels.forEach((t,i)=>{const a=start+i/(labels.length-1)*span;cpText(t,x+Math.cos(a)*r*.6,y+Math.sin(a)*r*.6+r*.07,r*.16,ink,'center',600);});
 const a=start+clamp(value/max,0,1)*span;ctx.shadowColor=needle;ctx.shadowBlur=6;line(x-Math.cos(a)*r*.12,y-Math.sin(a)*r*.12,x+Math.cos(a)*r*.86,y+Math.sin(a)*r*.86,needle,Math.max(1.4,r*.035));ctx.shadowBlur=0;
 ctx.fillStyle='#1b2226';ctx.beginPath();ctx.arc(x,y,r*.09,0,Math.PI*2);ctx.fill();if(label)cpText(label,x,y+r*.42,r*.13,ink,'center',600);
}
function cpVentRound(x,y,r,ring=['#e6ecee','#6c777c']){ctx.fillStyle='#04080b';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();for(let i=0;i<6;i++){const a=i/6*Math.PI*2+simTime*.0;line(x,y,x+Math.cos(a)*r*.85,y+Math.sin(a)*r*.85,'#3a4449',r*.12);}cpRing(x,y,r,r*.18,...ring);ctx.fillStyle='#8a969a';ctx.beginPath();ctx.arc(x,y,r*.22,0,Math.PI*2);ctx.fill();}
function cpKnob(x,y,r,top='#d6dde0',side='#7a868b'){ctx.fillStyle=side;ctx.beginPath();ctx.arc(x,y+r*.18,r,0,Math.PI*2);ctx.fill();const g=ctx.createRadialGradient(x-r*.3,y-r*.3,r*.1,x,y,r);g.addColorStop(0,'#ffffff');g.addColorStop(.4,top);g.addColorStop(1,side);ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
function cpToggle(x,y,s,on){roundRect(x-s*.5,y-s*.2,s,s*1.3,s*.15,'#1b2226');line(x,y+s*.5,x,y+s*.5+(on?-s*1.1:s*.2),'#dfe5e8',s*.28);ctx.fillStyle='#f3f6f7';ctx.beginPath();ctx.arc(x,y+s*.5+(on?-s*1.1:s*.2),s*.22,0,Math.PI*2);ctx.fill();}
function cpShifter(x,y,s,{knob='#c9d1d5',wood=false,boot='#14191c',pattern=true}={}){
 ctx.fillStyle=boot;ctx.beginPath();ctx.ellipse(x,y+s*.9,s*.9,s*.38,0,0,Math.PI*2);ctx.fill();line(x,y+s*.9,x,y,'#8e999d',s*.18);
 const g=ctx.createRadialGradient(x-s*.2,y-s*.25,s*.05,x,y,s*.5);g.addColorStop(0,wood?'#d9a066':'#ffffff');g.addColorStop(.5,wood?'#8a5226':knob);g.addColorStop(1,wood?'#4a2810':'#5b666b');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,s*.45,0,Math.PI*2);ctx.fill();
 if(pattern&&!wood){ctx.strokeStyle='#1b2226';ctx.lineWidth=1;const p=s*.18;ctx.beginPath();ctx.moveTo(x-p,y-p);ctx.lineTo(x-p,y+p);ctx.moveTo(x,y-p);ctx.lineTo(x,y+p);ctx.moveTo(x+p,y-p);ctx.lineTo(x+p,y+p);ctx.moveTo(x-p,y);ctx.lineTo(x+p,y);ctx.stroke();}
}
function cpPaddles(r,col){for(const s of [-1,1]){roundRect(s*r*1.0-(s<0?r*.22:0),-r*.32,r*.22,r*.36,r*.06,col);}}
const centreX=()=>driveSide==='left'?W*.63:W*.37;
// Steering wheels: rim shape, spokes and the details on them differ per car.
function cpWheel(c,IN,style){
 const r=c.wheelR*(style==='small'?.86:style==='big'?1.06:1);ctx.save();ctx.translate(c.wheelX,c.wheelY);ctx.rotate(clamp(frontWheelAngle*14,-2.6,2.6));
 if(['flat','jesko','dshape','big'].includes(style))cpPaddles(r,style==='big'?'#ff7a1a':IN.trim);
 const flat=style!=='small'&&style!=='wood'&&style!=='classic';
 ctx.strokeStyle=IN.wheel;ctx.lineWidth=r*(style==='small'?.17:.22);ctx.beginPath();if(flat){ctx.arc(0,0,r,Math.PI/2+.46,Math.PI/2-.46+Math.PI*2);ctx.closePath();}else ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
 if(style==='wood'){ctx.strokeStyle='#7a4420';ctx.lineWidth=r*.2;for(const [a0,a1] of [[Math.PI*1.05,Math.PI*1.45],[Math.PI*1.55,Math.PI*1.95]]){ctx.beginPath();ctx.arc(0,0,r,a0,a1);ctx.stroke();}ctx.strokeStyle='#b07040';ctx.lineWidth=r*.05;ctx.beginPath();ctx.arc(0,0,r*1.02,Math.PI*1.08,Math.PI*1.92);ctx.stroke();}
 else for(let i=0;i<24;i++){const a=Math.PI+i/23*Math.PI;line(Math.cos(a)*r*.91,Math.sin(a)*r*.91,Math.cos(a)*r*.96,Math.sin(a)*r*.96,IN.stitch,1);}
 const spokes=style==='jesko'?[0,Math.PI]:style==='wood'||style==='small'?[Math.PI*.12,Math.PI*.88,Math.PI*.5]:[Math.PI*.08,Math.PI*.92,Math.PI*.5];
 for(const a of spokes){line(Math.cos(a)*r*.22,Math.sin(a)*r*.22,Math.cos(a)*r*.91,Math.sin(a)*r*.91,style==='wood'?'#c9d1d5':IN.spoke,r*(style==='jesko'?.24:.14));if(style==='wood')for(let k=1;k<4;k++){ctx.fillStyle='#2a3236';ctx.beginPath();ctx.arc(Math.cos(a)*r*(.3+k*.15),Math.sin(a)*r*(.3+k*.15),r*.03,0,Math.PI*2);ctx.fill();}}
 if(style==='jesko'){for(const s of [-1,1]){const x=s*r*.55;cpGlass(x-r*.17,-r*.09,r*.34,r*.18,3,'#0d1420');cpText(s<0?'AUDIO':'DRIVE',x,r*.02,r*.07,IN.accent);}
  // SmartCluster: a 5-inch screen fixed to the column that turns with the wheel.
  cpGlass(-r*.36,-r*.78,r*.72,r*.36,5,'#0b1218');cpSweep(0,-r*.47,r*.2,rpmRatio(),IN.accent,r*.035,{start:Math.PI,span:Math.PI});cpText(dispSpeed(),0,-r*.5,r*.15,'#f4f6f2');cpText(SPU()+' · '+$('gear').textContent,0,-r*.44,r*.055,'#9aa3a8');}
 ctx.fillStyle=IN.hub;ctx.beginPath();ctx.ellipse(0,0,r*.34,r*.29,0,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle=style==='wood'?'#e8eef0':IN.accent;ctx.lineWidth=r*.06;ctx.beginPath();ctx.arc(0,0,r,-Math.PI*.54,-Math.PI*.46);ctx.stroke();
 if(style==='dshape')cpText('●',0,r*.06,r*.12,IN.accent);
 ctx.restore();
}
const COCKPIT_LAYOUTS={
 // Bugatti Chiron: central analogue speedometer to 500 km/h flanked by two TFTs; no centre screen, just the
 // aluminium C-spine with four illuminated climate dials.
 chiron(c,IN){
  const cx=c.clusterX,cy=c.clusterY,gr=c.gaugeR;
  ctx.fillStyle=IN.hood[2];ctx.beginPath();ctx.ellipse(cx,cy+gr*.1,gr*3.4,gr*1.55,0,Math.PI,0);ctx.fill();ctx.strokeStyle=IN.trim;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(cx,cy+gr*.1,gr*3.4,gr*1.55,0,Math.PI,0);ctx.stroke();
  for(const s of [-1,1]){cpGlass(cx+s*gr*2.05-gr*.85,cy-gr*.75,gr*1.7,gr*1.2,6,'#0a1528');}
  cpSweep(cx-gr*2.05,cy-gr*.05,gr*.42,rpmRatio(),IN.accent,gr*.08);cpText($('gear').textContent,cx-gr*2.05,cy+gr*.07,gr*.36,'#f2f6ff');cpText('RPM',cx-gr*2.05,cy+gr*.42,gr*.13,'#8fa8d6');
  const pw=Math.round(throttle*1578*Math.min(1,speed/150+.2));cpText(pw,cx+gr*2.05,cy+gr*.02,gr*.36,'#f2f6ff');cpText('HP',cx+gr*2.05,cy+gr*.22,gr*.13,'#8fa8d6');cpRR(cx+gr*1.45,cy+gr*.32,gr*1.2,gr*.08,'#1b2b4a');cpRR(cx+gr*1.45,cy+gr*.32,gr*1.2*Math.min(1,pw/1578),gr*.08,IN.accent);
  const max=units==='mph'?300:500;cpDial(cx,cy,gr*1.12,toU(speed),max,{face:'#0a1220',ink:'#e8eef8',needle:'#5aa2ff',ticks:10,labels:units==='mph'?['0','60','120','180','240','300']:['0','100','200','300','400','500'],label:SPU(),bezel:['#ffffff','#7d8a92']});
  // The C-spine: a polished aluminium band splitting the cabin, lit along its length.
  const sx=centreX();poly([[sx-W*.018,H*.53],[sx+W*.018,H*.53],[sx+W*.03,H],[sx-W*.03,H]],vgradCP(H*.53,H,IN.trim,'#6c777c'));ctx.shadowColor=IN.accent;ctx.shadowBlur=12;line(sx,H*.54,sx,H,IN.accent,1.6);ctx.shadowBlur=0;
  for(let i=0;i<4;i++){const y=H*(.62+i*.085),k=W*.016;cpKnob(sx,y,k);ctx.fillStyle='#0a1220';ctx.beginPath();ctx.arc(sx,y,k*.55,0,Math.PI*2);ctx.fill();cpText(['21°','A','||','21°'][i],sx,y+k*.22,k*.6,IN.accent);}
  for(const vx of [W*.09,W*.91])cpVentRound(vx,H*.65,W*.028);
 },
 // Koenigsegg Jesko: minimal carbon dash; cluster lives on the wheel, a 9" SmartCenter screen and an analogue G-meter.
 jesko(c,IN){
  const sx=centreX();cpGlass(sx-W*.07,H*.58,W*.14,H*.16,8,'#0d1218');
  cpText('SMARTCENTER',sx,H*.605,H*.016,IN.accent);for(let i=0;i<3;i++){roundRect(sx-W*.06+i*W*.042,H*.62,W*.036,H*.05,4,'#151b22');}
  cpText('E85 · '+Math.round(throttle*1600)+' HP',sx,H*.71,H*.022,'#e8ecee');
  // Analogue G-meter on the dash top.
  const gx=sx,gy=H*.53,gR=W*.022;cpRing(gx,gy,gR,gR*.15,'#ffd1a8','#ff7a1a');ctx.fillStyle='#0b0c0e';ctx.beginPath();ctx.arc(gx,gy,gR*.9,0,Math.PI*2);ctx.fill();line(gx-gR*.8,gy,gx+gR*.8,gy,'#33363b',1);line(gx,gy-gR*.8,gx,gy+gR*.8,'#33363b',1);ctx.fillStyle=IN.accent;ctx.beginPath();ctx.arc(gx+clamp(steering*.6,-1,1)*gR*.6,gy-clamp(throttle-(brakePressed()?1:0),-1,1)*gR*.5,gR*.15,0,Math.PI*2);ctx.fill();
  poly([[sx-W*.06,H*.80],[sx+W*.06,H*.80],[sx+W*.09,H],[sx-W*.06,H]],'#121315');for(let i=0;i<10;i++)line(sx-W*.05+i*W*.012,H*.82,sx-W*.045+i*W*.014,H,'#1d1f22',2);
  roundRect(sx-W*.025,H*.86,W*.05,H*.06,4,'#2a2d31');cpText('LST',sx,H*.9,H*.02,IN.accent);
  for(const vx of [W*.09,W*.91]){roundRect(vx-W*.045,H*.63,W*.09,H*.035,10,'#060708');line(vx-W*.04,H*.648,vx+W*.04,H*.648,IN.accent,1);}
 },
 // Pagani Zonda F: oval aluminium binnacle full of machined round gauges, pod vents on stalks, aircraft toggles.
 zonda(c,IN){
  const cx=c.clusterX,cy=c.clusterY,gr=c.gaugeR;
  ctx.fillStyle=vgradCP(cy-gr*1.6,cy+gr*1.2,'#e3e8ea','#7d888d');ctx.beginPath();ctx.ellipse(cx,cy,gr*3.3,gr*1.45,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#120b07';ctx.beginPath();ctx.ellipse(cx,cy,gr*3.1,gr*1.28,0,0,Math.PI*2);ctx.fill();
  const cream={face:'#efe7d4',ink:'#2a2018',needle:'#c4161c',bezel:['#ffffff','#8a969a']};
  cpDial(cx-gr*1.15,cy,gr*.92,engineRPM/1000,8,{...cream,labels:['0','2','4','6','8'],label:'RPM ×1000'});
  cpDial(cx+gr*1.15,cy,gr*.92,toU(speed),units==='mph'?240:380,{...cream,labels:units==='mph'?['0','60','120','180','240']:['0','100','200','300','380'],label:SPU()});
  for(const [dx,dy,lab,v] of [[-2.55,-.55,'OIL',.6],[-2.55,.6,'H2O',.5],[2.55,-.55,'FUEL',.8],[2.55,.6,'VOLT',.55]])cpDial(cx+gr*dx,cy+gr*dy,gr*.42,v,1,{...cream,ticks:4,label:lab});
  const sx=centreX();poly([[sx-W*.06,H*.56],[sx+W*.06,H*.56],[sx+W*.075,H*.80],[sx-W*.075,H*.80]],vgradCP(H*.56,H*.8,'#e8edef','#8a959a'));
  for(let i=0;i<6;i++)cpToggle(sx-W*.05+i*W*.02,H*.6,W*.011,i%2===0);
  for(let i=0;i<3;i++)cpKnob(sx-W*.035+i*W*.035,H*.71,W*.012);
  for(const vx of [W*.10,W*.90,sx-W*.09,sx+W*.09]){line(vx,H*.62,vx,H*.66,'#11161b',4);cpVentRound(vx,H*.6,W*.02,['#ffffff','#7d888d']);}
  poly([[sx-W*.06,H*.80],[sx+W*.06,H*.80],[sx+W*.09,H],[sx-W*.06,H]],IN.console);cpShifter(sx,H*.86,W*.03,{wood:true,boot:'#1c120b'});
 },
 // Nissan GT-R: twin big dials with the tacho in the middle, multi-function display of boost/oil/G on the centre stack.
 gtr(c,IN){
  const cx=c.clusterX,cy=c.clusterY,gr=c.gaugeR;
  ctx.fillStyle=IN.hood[1];ctx.beginPath();ctx.ellipse(cx,cy+gr*.15,gr*2.9,gr*1.5,0,Math.PI,0);ctx.fill();cpArc(cx,cy+gr*.15,gr*2.9,Math.PI,0,IN.accent,1.4);
  cpDial(cx-gr*.05,cy,gr*1.12,engineRPM/1000,8,{face:'#08090b',ink:'#f0f0f0',needle:'#ff3b3b',labels:['0','1','2','3','4','5','6','7','8'],ticks:16,label:'×1000',bezel:['#4a4f55','#16191c']});cpText($('gear').textContent,cx-gr*.05,cy+gr*.12,gr*.42,IN.accent);
  cpDial(cx+gr*1.95,cy+gr*.2,gr*.78,toU(speed),units==='mph'?220:340,{face:'#08090b',ink:'#d8dadc',needle:'#ff3b3b',ticks:8,label:SPU()});
  cpDial(cx-gr*1.95,cy+gr*.2,gr*.6,boost,100,{face:'#08090b',ink:'#d8dadc',needle:'#ff3b3b',ticks:5,label:'BOOST'});
  const sx=centreX();cpGlass(sx-W*.07,H*.56,W*.14,H*.12,4,'#0c0f12');
  for(let i=0;i<4;i++){const x=sx-W*.052+i*W*.035,v=[boost/100,.62,.48,rpmRatio()][i];roundRect(x-W*.012,H*.585,W*.024,H*.07,2,'#14181b');roundRect(x-W*.012,H*.585+H*.07*(1-v),W*.024,H*.07*v,2,i===3&&v>.86?'#ff3b3b':IN.accent);cpText(['BST','OIL','H2O','RPM'][i],x,H*.672,H*.014,'#9aa3a8');}
  for(let i=0;i<3;i++)roundRect(sx-W*.05+i*W*.036,H*.70,W*.028,H*.025,3,'#1d2125');
  poly([[sx-W*.06,H*.80],[sx+W*.06,H*.80],[sx+W*.09,H],[sx-W*.06,H]],IN.console);roundRect(sx-W*.012,H*.85,W*.024,H*.08,5,'#2a2f34');line(sx,H*.85,sx,H*.93,IN.accent,1);
  for(const vx of [W*.09,W*.91]){roundRect(vx-W*.04,H*.625,W*.08,H*.05,3,'#050607');for(let i=1;i<5;i++)line(vx-W*.035,H*(.63+i*.009),vx+W*.035,H*(.63+i*.009),'#3a3f44',1);}
 },
 // Toyota GR Supra: digital cluster with a big round tacho on the right, a floating tablet on the dash, rotary controller.
 supra(c,IN){
  const cx=c.clusterX,cy=c.clusterY,gr=c.gaugeR;
  cpGlass(cx-gr*2.9,cy-gr*1.05,gr*5.8,gr*2.1,10,'#0d0809');
  cpSweep(cx+gr*1.4,cy,gr*.9,rpmRatio(),'#ff6a4a',gr*.12,{start:Math.PI*.6,span:Math.PI*1.6});cpText(dispSpeed(),cx+gr*1.4,cy+gr*.12,gr*.62,'#ffffff');cpText(SPU()+'   '+$('gear').textContent,cx+gr*1.4,cy+gr*.45,gr*.16,'#ffb0a0');
  cpText('SPORT',cx-gr*1.4,cy-gr*.5,gr*.22,IN.accent,'center',800);for(let i=0;i<4;i++)roundRect(cx-gr*2.4,cy-gr*.25+i*gr*.28,gr*1.9,gr*.08,2,i===0?IN.accent:'#2a1416');
  const sx=centreX();cpGlass(sx-W*.065,H*.48,W*.13,H*.085,5,'#0f1316');cpText('↑ YOKOHAMA',sx,H*.535,H*.022,'#e9eef0');line(sx,H*.565,sx,H*.585,'#1a1d20',5);
  for(const vx of [sx-W*.04,sx+W*.04]){roundRect(vx-W*.028,H*.6,W*.056,H*.04,3,'#0a0b0c');}
  for(let i=0;i<5;i++)roundRect(sx-W*.055+i*W*.024,H*.665,W*.018,H*.022,2,'#2a1416');
  poly([[sx-W*.06,H*.80],[sx+W*.06,H*.80],[sx+W*.09,H],[sx-W*.06,H]],IN.console);cpKnob(sx-W*.02,H*.88,W*.016,'#c2ccd0','#6b767b');roundRect(sx+W*.012,H*.84,W*.022,H*.07,5,'#1a0d0f');line(sx+W*.023,H*.845,sx+W*.023,H*.905,IN.accent,1.2);
 },
 // Honda Civic Type R: full-width digital cluster with a bar tach across the top, honeycomb dash band, metal shift knob.
 civic(c,IN){
  const cx=c.clusterX,cy=c.clusterY,gr=c.gaugeR;
  cpGlass(cx-gr*2.7,cy-gr*1.1,gr*5.4,gr*2.15,8,'#0b0d10');
  const segs=28,r=rpmRatio();for(let i=0;i<segs;i++){const u=i/segs,x=cx-gr*2.45+u*gr*4.9,hgt=gr*(.18+u*.32),on=u<r;roundRect(x,cy-gr*.75-hgt,gr*.13,hgt,1,on?(u>.85?'#ff2d2d':u>.65?'#ffb43a':'#ffffff'):'#1e2328');}
  cpText(dispSpeed(),cx,cy+gr*.32,gr*.8,'#ffffff');cpText(SPU(),cx,cy+gr*.58,gr*.15,'#9aa3a8');cpText($('gear').textContent,cx+gr*1.9,cy+gr*.3,gr*.6,IN.accent);
  // Honeycomb mesh band across the whole dash.
  for(let x=W*.05;x<W*.95;x+=W*.012)for(let k=0;k<3;k++){const y=H*(.635+k*.012)+((x/(W*.012))%2?H*.006:0);ctx.strokeStyle='#2f353b';ctx.lineWidth=1;ctx.beginPath();for(let j=0;j<6;j++){const a=j/6*Math.PI*2;ctx.lineTo(x+Math.cos(a)*W*.005,y+Math.sin(a)*W*.005);}ctx.closePath();ctx.stroke();}
  const sx=centreX();cpGlass(sx-W*.055,H*.535,W*.11,H*.08,5,'#0e1114');cpText('+R',sx,H*.585,H*.03,IN.accent,'center',800);
  poly([[sx-W*.06,H*.80],[sx+W*.06,H*.80],[sx+W*.09,H],[sx-W*.06,H]],IN.console);cpShifter(sx,H*.86,W*.032,{knob:'#d8dee1'});
 },
 // Audi RS 6: wide virtual cockpit with round dials at each end, two stacked black-glass touchscreens.
 rsq8(c,IN){
  const cx=c.clusterX,cy=c.clusterY,gr=c.gaugeR;
  cpGlass(cx-gr*3.1,cy-gr*1.05,gr*6.2,gr*2.1,6,'#0a0c0e');
  cpSweep(cx-gr*2.0,cy,gr*.85,toU(speed)/(units==='mph'?200:320),'#ffffff',gr*.07);cpText(dispSpeed(),cx-gr*2.0,cy+gr*.12,gr*.48,'#ffffff');cpText(SPU(),cx-gr*2.0,cy+gr*.42,gr*.14,'#9aa3a8');
  cpSweep(cx+gr*2.0,cy,gr*.85,rpmRatio(),IN.accent,gr*.07);cpText($('gear').textContent,cx+gr*2.0,cy+gr*.12,gr*.48,'#ffffff');cpText('×1000 RPM',cx+gr*2.0,cy+gr*.42,gr*.12,'#9aa3a8');
  ctx.fillStyle='#16222a';roundRect(cx-gr*.95,cy-gr*.8,gr*1.9,gr*1.6,4,'#16222a');for(let i=0;i<5;i++)line(cx-gr*.9+i*gr*.4,cy-gr*.8,cx-gr*.5+i*gr*.3,cy+gr*.8,'#27404c',1);line(cx,cy+gr*.7,cx,cy-gr*.6,'#ffffffaa',3);
  const sx=centreX();cpGlass(sx-W*.06,H*.53,W*.12,H*.09,4,'#0b0d0f');cpGlass(sx-W*.055,H*.645,W*.11,H*.07,4,'#0b0d0f');for(let i=0;i<4;i++)roundRect(sx-W*.045+i*W*.025,H*.665,W*.018,H*.03,2,'#1b2126');
  poly([[sx-W*.06,H*.80],[sx+W*.06,H*.80],[sx+W*.09,H],[sx-W*.06,H]],IN.console);roundRect(sx-W*.01,H*.85,W*.02,H*.05,4,'#30353a');
  for(const vx of [W*.09,W*.91]){roundRect(vx-W*.05,H*.635,W*.10,H*.03,2,'#060708');line(vx-W*.05,H*.65,vx+W*.05,H*.65,IN.trim,1);}
 },
 // Mercedes-AMG G 63: one glass panel holding two 12.3" screens, round headlight-shaped vents, three diff-lock buttons, grab handle.
 g63(c,IN){
  const cx=c.clusterX,cy=c.clusterY,gr=c.gaugeR,sx=centreX(),left=Math.min(cx-gr*2.6,sx-W*.12),right=Math.max(cx+gr*2.6,sx+W*.12);
  cpGlass(left,cy-gr*1.05,right-left,gr*2.1,6,'#06090c');line(cx+gr*2.6,cy-gr,cx+gr*2.6,cy+gr,'#1a1f23',1);
  cpDial(cx-gr*1.3,cy,gr*.85,toU(speed),units==='mph'?160:260,{face:'#05080a',ink:'#e8ecee',needle:IN.accent,ticks:8,label:SPU()});cpDial(cx+gr*1.3,cy,gr*.85,engineRPM/1000,7,{face:'#05080a',ink:'#e8ecee',needle:IN.accent,ticks:7,label:'×1000'});
  cpText(dispSpeed(),cx,cy+gr*.1,gr*.42,'#ffffff');cpText($('gear').textContent,cx,cy+gr*.42,gr*.2,IN.accent);
  const mx=(cx+gr*2.6+right)/2;cpText('OFFROAD',mx,cy-gr*.55,gr*.18,IN.accent);ctx.save();ctx.translate(mx,cy+gr*.1);ctx.rotate(steering*.12);roundRect(-gr*.5,-gr*.3,gr*1,gr*.5,6,'#9aa6aa');roundRect(-gr*.38,gr*.2,gr*.2,gr*.15,2,'#2a3236');roundRect(gr*.18,gr*.2,gr*.2,gr*.15,2,'#2a3236');ctx.restore();
  for(const vx of [sx-W*.045,sx+W*.045])cpVentRound(vx,H*.66,W*.024,['#f6e2b8','#a8844a']);for(const vx of [W*.09,W*.91])cpVentRound(vx,H*.64,W*.026,['#f6e2b8','#a8844a']);
  for(let i=0;i<3;i++){roundRect(sx-W*.03+i*W*.02-W*.008,H*.72,W*.016,H*.03,3,'#d6b073');cpText(String(i+1),sx-W*.03+i*W*.02,H*.743,H*.016,'#2a180b');}
  // Leather grab handle on the passenger side of the dash.
  const hx=driveSide==='left'?W*.82:W*.18;ctx.strokeStyle=IN.seat;ctx.lineWidth=H*.02;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(hx-W*.06,H*.6);ctx.quadraticCurveTo(hx,H*.53,hx+W*.06,H*.6);ctx.stroke();ctx.strokeStyle=IN.stitch;ctx.lineWidth=1;ctx.setLineDash([3,3]);ctx.stroke();ctx.setLineDash([]);ctx.lineCap='butt';
  poly([[sx-W*.06,H*.80],[sx+W*.06,H*.80],[sx+W*.09,H],[sx-W*.06,H]],IN.console);roundRect(sx-W*.012,H*.85,W*.024,H*.05,4,'#3a2414');
 },
 // Ford Raptor R: 12.4" digital cluster with an off-road inclinometer, 12" portrait touchscreen, big rotary gear dial.
 raptor(c,IN){
  const cx=c.clusterX,cy=c.clusterY,gr=c.gaugeR;
  cpGlass(cx-gr*2.8,cy-gr*1.05,gr*5.6,gr*2.1,6,'#0a0c0e');
  for(let i=0;i<20;i++){const a=Math.PI*1.1+i/19*Math.PI*.8,on=i/19<rpmRatio();line(cx-gr*1.6+Math.cos(a)*gr*.75,cy+gr*.45+Math.sin(a)*gr*.75,cx-gr*1.6+Math.cos(a)*gr*.95,cy+gr*.45+Math.sin(a)*gr*.95,on?IN.accent:'#2a2f34',3);}
  cpText(dispSpeed(),cx,cy+gr*.2,gr*.7,'#ffffff');cpText(SPU()+' · BAJA',cx,cy+gr*.5,gr*.15,IN.accent);
  ctx.save();ctx.translate(cx+gr*1.7,cy);ctx.rotate(steering*.2);roundRect(-gr*.5,-gr*.25,gr,gr*.4,5,'#c9d1d5');roundRect(-gr*.42,gr*.15,gr*.24,gr*.2,3,'#1b1f22');roundRect(gr*.18,gr*.15,gr*.24,gr*.2,3,'#1b1f22');ctx.restore();cpText('ROLL '+Math.round(steering*12)+'°',cx+gr*1.7,cy+gr*.7,gr*.14,'#9aa3a8');
  const sx=centreX();cpGlass(sx-W*.045,H*.52,W*.09,H*.2,6,'#0c1013');for(let i=0;i<4;i++)roundRect(sx-W*.035,H*(.55+i*.04),W*.07,H*.028,3,i===0?IN.accent:'#1b2025');
  poly([[sx-W*.06,H*.80],[sx+W*.06,H*.80],[sx+W*.09,H],[sx-W*.06,H]],IN.console);cpKnob(sx,H*.87,W*.026,'#d0d6d9','#5b666b');cpText($('gear').textContent,sx,H*.878,H*.026,'#14181b');
  for(const vx of [W*.09,W*.91]){roundRect(vx-W*.045,H*.62,W*.09,H*.06,4,'#060708');for(let i=0;i<4;i++)line(vx-W*.04+i*W*.026,H*.625,vx-W*.04+i*W*.026,H*.675,IN.accent,1);}
 },
 // Mazda MX-5: three round analogue gauges in chrome rings, small floating screen, body-coloured door tops, short shifter.
 miata(c,IN){
  const cx=c.clusterX,cy=c.clusterY,gr=c.gaugeR,body=paints[paint];
  for(const s of [-1,1])poly(s<0?[[0,H*.56],[W*.21,H*.50],[W*.24,H*.53],[0,H*.60]]:[[W,H*.56],[W*.85,H*.50],[W*.82,H*.53],[W,H*.60]],body[1]);
  ctx.fillStyle=IN.hood[1];ctx.beginPath();ctx.ellipse(cx,cy,gr*2.6,gr*1.3,0,Math.PI,0);ctx.fill();
  cpDial(cx,cy,gr*.98,engineRPM/1000,8,{face:'#08090a',ink:'#f2f2f2',needle:'#ff3b3b',labels:['0','1','2','3','4','5','6','7','8'],ticks:16,label:'×1000',bezel:['#ffffff','#7d888d']});
  cpDial(cx-gr*1.75,cy+gr*.12,gr*.72,toU(speed),units==='mph'?160:260,{face:'#08090a',ink:'#f2f2f2',needle:'#ff3b3b',ticks:8,label:SPU(),bezel:['#ffffff','#7d888d']});
  cpGlass(cx+gr*1.1,cy-gr*.55,gr*1.3,gr*1.2,30,'#0a0b0c');cpText($('gear').textContent,cx+gr*1.75,cy+gr*.2,gr*.5,IN.accent);
  const sx=centreX();cpGlass(sx-W*.045,H*.47,W*.09,H*.065,5,'#0b0c0d');
  for(const vx of [sx-W*.035,sx+W*.035])cpVentRound(vx,H*.61,W*.017);
  for(let i=0;i<3;i++)cpKnob(sx-W*.03+i*W*.03,H*.69,W*.01);
  poly([[sx-W*.05,H*.80],[sx+W*.05,H*.80],[sx+W*.08,H],[sx-W*.05,H]],IN.console);cpShifter(sx,H*.87,W*.026,{knob:'#2a2d30',pattern:true});
 }
};
const WHEEL_STYLE={chiron:'classic',jesko:'jesko',zonda:'wood',gtr:'dshape',supra:'flat',civic:'flat',rsq8:'flat',g63:'flat',raptor:'big',miata:'small'};
function vgradCP(y0,y1,a,b){const g=ctx.createLinearGradient(0,y0,0,y1);g.addColorStop(0,a);g.addColorStop(1,b);return g;}
function cpRR(x,y,w,h,fill){roundRect(x,y,w,h,Math.min(3,h/2),fill);}

// ---------- Bespoke cockpits: every car in the expanded garage has its own cluster, centre stack, wheel and shifter ----------
const ck={
 txt(t,x,y,size,col,align='center',weight=600){ctx.fillStyle=col;ctx.font=`${weight} ${Math.max(5,size)}px "Barlow Condensed",Arial`;ctx.textAlign=align;ctx.fillText(t,x,y);ctx.textAlign='left';},
 screen(x,y,w,h,r,bg,border='#02070b'){roundRect(x-3,y-3,w+6,h+6,r+2,border);roundRect(x,y,w,h,r,bg);const g=ctx.createLinearGradient(0,y,0,y+h);g.addColorStop(0,'#ffffff12');g.addColorStop(.4,'#ffffff00');ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();},
 arc(x,y,r,a0,a1,col,w){ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();ctx.arc(x,y,r,a0,a1);ctx.stroke();},
 // Analog dial: chrome or painted bezel, coloured face, ticks, redline, needle and an optional digital readout.
 dial(x,y,r,o){
  const a0=o.start??Math.PI*.75,a1=o.end??Math.PI*2.25,frac=clamp(o.val/o.max,0,1);
  ctx.fillStyle=o.bezel||'#a9b4b8';ctx.beginPath();ctx.arc(x,y,r*1.08,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=o.face||'#070d12';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  if(o.red)ck.arc(x,y,r*.84,a0+(a1-a0)*o.red,a1,o.redCol||'#e2343c',r*.08);
  const n=o.ticks||10;for(let i=0;i<=n*2;i++){const a=a0+(a1-a0)*i/(n*2),big=i%2===0,r0=r*(big?.70:.78);line(x+Math.cos(a)*r0,y+Math.sin(a)*r0,x+Math.cos(a)*r*.9,y+Math.sin(a)*r*.9,o.tick||'#c9d3d4',big?Math.max(1,r*.035):Math.max(.6,r*.018));
   if(big&&o.nums&&i%(o.numStep||2)===0)ck.txt(String(Math.round(o.max*i/(n*2)/(o.numDiv||1))),x+Math.cos(a)*r*.56,y+Math.sin(a)*r*.56+r*.06,r*.16,o.tick||'#c9d3d4');}
  const a=a0+(a1-a0)*frac;ctx.shadowColor=o.needle||'#ff5a3c';ctx.shadowBlur=6;line(x-Math.cos(a)*r*.12,y-Math.sin(a)*r*.12,x+Math.cos(a)*r*.86,y+Math.sin(a)*r*.86,o.needle||'#ff5a3c',Math.max(1.4,r*.045));ctx.shadowBlur=0;
  ctx.fillStyle=o.hub||'#1a2227';ctx.beginPath();ctx.arc(x,y,r*.12,0,Math.PI*2);ctx.fill();
  if(o.label)ck.txt(o.label,x,y-r*.30,r*.14,o.labelCol||'#9fb4ad');if(o.digital)ck.txt(o.digital,x,y+r*.42,r*.30,o.digitalCol||'#f1f4ea','center',700);if(o.unit)ck.txt(o.unit,x,y+r*.62,r*.12,'#8da798');
 },
 revBar(x,y,w,h,frac,seg,cols){for(let i=0;i<seg;i++){const on=i/seg<frac;roundRect(x+i*w/seg,y,w/seg-1.5,h,1,on?(i>seg*.85?cols[2]:i>seg*.6?cols[1]:cols[0]):'#1b252b');}},
 rpm(){return engineRPM/currentCar().redline;},spd(){return dispSpeed();},gear(){return $('gear').textContent;}
};
// Shared shell: windshield frame, A-pillars, door tops, bonnet and the dash moulding in the car's leather.
function cockpitShell(c,IN,S){
 const body=paints[paint];
 poly([[0,0],[W,0],[W*.95,H*.035],[W*.08,H*.035]],'#0c1218');
 poly([[W*.018,0],[W*.085,0],[W*.28,H*.55],[W*.215,H*.59]],IN.pillar);poly([[W*.96,0],[W*.915,0],[W*.79,H*.54],[W*.85,H*.58]],IN.pillar);
 line(W*.083,H*.025,W*.276,H*.543,IN.trim+'88',1.5);line(W*.917,H*.025,W*.793,H*.532,IN.trim+'88',1.5);
 const doorTop=S.paintedDoors?body[1]:IN.door;poly([[0,H*.56],[W*.21,H*.50],[W*.285,H*.56],[W*.16,H*.88],[0,H*.96]],doorTop);poly([[W,H*.56],[W*.85,H*.50],[W*.79,H*.56],[W*.88,H*.90],[W,H]],doorTop);
 poly([[W*.28,H*.505],[W*.40,H*.48],[W*.69,H*.48],[W*.79,H*.52]],body[2]);line(W*.40,H*.484,W*.68,H*.484,body[0]+'88',1);
 const dash=ctx.createLinearGradient(0,H*.49,0,H);dash.addColorStop(0,IN.dash[0]);dash.addColorStop(.08,IN.dash[1]);dash.addColorStop(.36,IN.dash[2]);dash.addColorStop(1,IN.dash[3]);
 const top=S.dashTop||.52;ctx.fillStyle=dash;ctx.beginPath();ctx.moveTo(0,H*(top+.09));ctx.bezierCurveTo(W*.20,H*(top-.01),W*.34,H*(top-.02),W*.50,H*top);ctx.bezierCurveTo(W*.70,H*(top-.03),W*.87,H*top,W,H*(top+.08));ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.fill();
 ctx.strokeStyle=IN.trim;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,H*(top+.10));ctx.bezierCurveTo(W*.22,H*top,W*.76,H*top,W,H*(top+.09));ctx.stroke();
 if(S.stitchDash){ctx.strokeStyle=IN.stitch;ctx.lineWidth=1;ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(0,H*(top+.12));ctx.bezierCurveTo(W*.22,H*(top+.02),W*.76,H*(top+.02),W,H*(top+.11));ctx.stroke();ctx.setLineDash([]);}
}
function cockpitVents(style,IN){
 for(const vx of [W*.09,W*.91]){
  if(style==='round'||style==='turbine'){const r=H*.034;ctx.fillStyle=IN.trim;ctx.beginPath();ctx.arc(vx,H*.655,r*1.18,0,Math.PI*2);ctx.fill();ctx.fillStyle='#04080b';ctx.beginPath();ctx.arc(vx,H*.655,r,0,Math.PI*2);ctx.fill();for(let i=0;i<(style==='turbine'?10:6);i++){const a=i/(style==='turbine'?10:6)*Math.PI*2+simTime*.0;line(vx,H*.655,vx+Math.cos(a)*r*.92,H*.655+Math.sin(a)*r*.92,IN.trim+'aa',style==='turbine'?1.6:1);}ctx.fillStyle=IN.trim;ctx.beginPath();ctx.arc(vx,H*.655,r*.22,0,Math.PI*2);ctx.fill();}
  else if(style==='slim'){roundRect(vx-W*.05,H*.64,W*.10,H*.022,4,'#020a11');line(vx-W*.048,H*.651,vx+W*.048,H*.651,IN.accent,1.2);}
  else{roundRect(vx-W*.040,H*.625,W*.080,H*.055,3,'#020a11');for(let i=1;i<6;i++)line(vx-W*.035,H*(.627+i*.008),vx+W*.035,H*(.627+i*.008),IN.trim+'99',1);}
 }
}
function cockpitWheel(c,IN,style){
 const r=c.wheelR;ctx.save();ctx.translate(c.wheelX,c.wheelY);ctx.rotate(clamp(frontWheelAngle*14,-2.6,2.6));
 if(style==='race'){
  // Reference race wheels have an open centre, shaped grips and discrete switch pods.
  const points=[[-.91,-.62],[-.60,-.75],[-.42,-.38],[.42,-.38],[.60,-.75],[.91,-.62],[.97,.35],[.67,.70],[-.67,.70],[-.97,.35]].map(p=>p.map(v=>v*r));
  poly(points,'#10161a','#7c8387');
  for(const side of [-1,1]){line(side*r*.81,-r*.42,side*r*.83,r*.30,'#202b31',r*.17);line(side*r*.96,-r*.49,side*r*.96,r*.27,'#a8b2b6',r*.035);}
  for(const [x,y,col] of [[-.57,-.43,'#33c1d9'],[-.40,-.20,'#78d98c'],[-.62,.03,'#ef9c32'],[-.57,.31,'#d8d8e2'],[.57,-.43,'#f79f3c'],[.40,-.20,'#6fdab1'],[.62,.03,'#e6d93e'],[.57,.31,'#559fe2']]){ctx.fillStyle=col;ctx.beginPath();ctx.arc(x*r,y*r,r*.056,0,Math.PI*2);ctx.fill();}
  for(const [x,col] of [[-.23,'#e45a42'],[.23,'#69b987']]){ctx.fillStyle='#070d11';ctx.beginPath();ctx.arc(x*r,r*.05,r*.12,0,Math.PI*2);ctx.fill();ctx.strokeStyle=col;ctx.lineWidth=r*.025;ctx.stroke();line(x*r,r*.03,x*r+r*.035,-r*.03,'#bfc5c5',r*.025);}
  ck.txt('TC',-r*.23,r*.25,r*.065,'#e6e6df');ck.txt('ABS',r*.23,r*.25,r*.065,'#e6e6df');ck.txt(currentCar().name.includes('Porsche')?'PORSCHE':'CORVETTE',0,r*.45,r*.08,IN.trim);ctx.restore();return;
 }
 const rimCol=IN.wheel,flat=style==='flat'||style==='jesko';
 ctx.strokeStyle=style==='wood'?'#864725':rimCol;ctx.lineWidth=r*(style==='wood'?.10:.21);ctx.beginPath();
 if(style==='jesko'){ctx.moveTo(-r*.92,-r*.34);ctx.quadraticCurveTo(-r,-r*.9,0,-r*.94);ctx.quadraticCurveTo(r,-r*.9,r*.92,-r*.34);ctx.lineTo(r*.86,r*.5);ctx.lineTo(-r*.86,r*.5);ctx.closePath();}
 else if(flat){ctx.arc(0,0,r,Math.PI*.30,Math.PI*.70,true);ctx.closePath();}
 else ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
 for(let i=0;i<24;i++){const a=Math.PI+i/23*Math.PI;line(Math.cos(a)*r*.91,Math.sin(a)*r*.91,Math.cos(a)*r*.96,Math.sin(a)*r*.96,IN.stitch,1);}
 ctx.strokeStyle=IN.accent;ctx.lineWidth=r*.07;ctx.beginPath();ctx.arc(0,0,r,-Math.PI*.54,-Math.PI*.46);ctx.stroke();
 if(style==='jesko'){
  // Jesko: the instrument screen is mounted on the wheel and turns with it.
  for(const s of [-1,1])roundRect(s<0?-r*.86:r*.30,-r*.10,r*.56,r*.20,r*.06,rimCol);
  ck.screen(-r*.42,-r*.30,r*.84,r*.46,r*.05,'#07090b','#000');ck.revBar(-r*.38,-r*.26,r*.76,r*.05,ck.rpm(),16,['#9df07a','#ffd23a','#ff4a3a']);
  ck.txt(String(ck.spd()),0,r*.02,r*.22,'#f4f4ee','center',800);ck.txt(SPU(),0,r*.10,r*.06,'#ff7a1a');ck.txt(ck.gear(),-r*.30,r*.04,r*.15,'#ff7a1a','center',800);ck.txt(Math.round(engineRPM)+'',r*.30,r*.04,r*.08,'#c9cbd0');
  for(const s of [-1,1])ck.screen(s*r*.62-r*.12,-r*.06,r*.24,r*.12,r*.03,'#14171a','#000');
 }else{
  const spokes=style==='two'?[0,Math.PI]:style==='four'?[Math.PI*.12,Math.PI*.88,Math.PI*.38,Math.PI*.62]:[Math.PI*.08,Math.PI*.92,Math.PI*.5];
  for(const a of spokes){line(Math.cos(a)*r*.22,Math.sin(a)*r*.22,Math.cos(a)*r*.90,Math.sin(a)*r*.90,IN.spoke,r*.14);if(style==='wood'||style==='drilled'){for(const k of [.43,.61,.78]){ctx.fillStyle='#11191d';ctx.beginPath();ctx.arc(Math.cos(a)*r*k,Math.sin(a)*r*k,r*.035,0,Math.PI*2);ctx.fill();}}else line(Math.cos(a)*r*.28,Math.sin(a)*r*.28,Math.cos(a)*r*.84,Math.sin(a)*r*.84,rimCol,r*.08);}
  ctx.fillStyle=IN.hub;ctx.beginPath();if(style==='two'){ctx.arc(0,0,r*.30,0,Math.PI*2);}else ctx.ellipse(0,0,r*.36,r*.30,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle=IN.trim;ctx.lineWidth=1.5;ctx.stroke();
  if(style==='flat')line(-r*.18,r*.86,r*.18,r*.86,IN.trim,r*.05);
  if(style!=='wood'&&style!=='drilled')for(const s of [-1,1])roundRect(s*r*.72-r*.07,-r*.08,r*.14,r*.24,r*.03,'#a9b4b8');// paddles
 }
 ctx.restore();
}
function cockpitShifter(c,IN,style){
 const cxs=c.hand==='left'?W*.63:W*.37;poly([[cxs-W*.075,H*.80],[cxs+W*.075,H*.80],[cxs+W*.12,H],[cxs-W*.07,H]],IN.console);line(cxs-W*.074,H*.80,cxs-W*.07,H,IN.trim,2.5);line(cxs+W*.075,H*.80,cxs+W*.12,H,IN.trim,2.5);
 // H-pattern: the lever sits in the slot for the current gear (1 front-left, 2 back-left, 3 front-middle...),
 // passing through neutral during a shift.
 const nG=(currentCar().gears||[1,2,3,4,5,6]).length,cols=Math.max(2,Math.ceil(nG/2)),gw=W*.022,gx=k=>cxs+(k-(cols-1)/2)*gw,shifting=shiftTime>0,gi=gearIndex,col=Math.floor(gi/2),row=gi%2;
 const knobX=shifting?cxs:gx(col),knobY=shifting?H*.89:row?H*.928:H*.852;
 if(style==='gated'){roundRect(cxs-gw*cols/2-W*.008,H*.84,gw*cols+W*.016,H*.10,4,'#c9d0d2');for(let i=0;i<cols;i++){roundRect(gx(i)-W*.005,H*.85,W*.01,H*.08,2,'#11171a');}line(gx(0),H*.89,gx(cols-1),H*.89,'#11171a',H*.008);
  /* the lever rises straight out of its slot in the gate */ ctx.fillStyle='#05080a';ctx.beginPath();ctx.ellipse(knobX,knobY,W*.007,H*.006,0,0,Math.PI*2);ctx.fill();line(knobX,knobY,knobX,knobY-H*.06,'#d8dfe1',W*.006);ctx.fillStyle='#d8dfe1';ctx.beginPath();ctx.arc(knobX,knobY-H*.065,W*.012,0,Math.PI*2);ctx.fill();ctx.fillStyle='rgba(255,255,255,.55)';ctx.beginPath();ctx.arc(knobX-W*.004,knobY-H*.07,W*.004,0,Math.PI*2);ctx.fill();}
 else if(style==='ball'||style==='wood'){const px=cxs,py=H*.905,bx=cxs+(knobX-cxs)*1.4,by=H*.835+(knobY-H*.89)*.9;
  /* leather boot around the pivot; the lever leans from it towards the selected gear */ ctx.fillStyle='#14181b';ctx.beginPath();ctx.ellipse(px,py,W*.03,H*.022,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#1d2225';ctx.beginPath();ctx.moveTo(px-W*.026,py);ctx.quadraticCurveTo(px+(bx-px)*.25-W*.012,py-H*.02,px+(bx-px)*.45-W*.005,py+(by-py)*.45);ctx.lineTo(px+(bx-px)*.45+W*.005,py+(by-py)*.45);ctx.quadraticCurveTo(px+(bx-px)*.25+W*.012,py-H*.02,px+W*.026,py);ctx.closePath();ctx.fill();
  line(px+(bx-px)*.4,py+(by-py)*.4,bx,by,'#9aa3a7',W*.006);ctx.fillStyle=style==='wood'?'#94582f':'#d8dfe1';ctx.beginPath();ctx.arc(bx,by,W*.016,0,Math.PI*2);ctx.fill();ctx.fillStyle='rgba(255,255,255,.45)';ctx.beginPath();ctx.arc(bx-W*.005,by-H*.008,W*.005,0,Math.PI*2);ctx.fill();}
 else if(style==='rotary'){ctx.fillStyle='#2a3236';ctx.beginPath();ctx.arc(cxs,H*.87,W*.024,0,Math.PI*2);ctx.fill();ctx.strokeStyle=IN.accent;ctx.lineWidth=2;ctx.stroke();ck.txt('P R N D S',cxs,H*.92,H*.013,'#c9d0d2');}
 else if(style==='toggles'){for(let i=0;i<5;i++){const x=cxs-W*.044+i*W*.022;roundRect(x-W*.007,H*.85,W*.014,H*.03,2,'#0b1013');line(x,H*.865,x,H*.845,'#d8dfe1',2.5);}}
 else{roundRect(cxs-W*.012,H*.86,W*.027,H*.06,4,'#2a3236');roundRect(cxs-W*.008,H*.865,W*.020,H*.035,4,IN.trim);}
}
// Per-car cluster and centre stack layouts, modelled on each real cockpit's arrangement.
const COCKPITS={
 chiron:{wheel:'two',vents:'round',shifter:'rotary',stitchDash:true,
  cluster(c,IN){const x=c.clusterX,y=c.clusterY,gr=c.gaugeR;
   // One large analog speedometer flanked by two slim digital screens.
   roundRect(x-gr*3.4,y-gr*1.45,gr*6.8,gr*2.7,gr*1.2,'#0c1528');
   ck.screen(x-gr*3.1,y-gr*.75,gr*1.6,gr*1.3,6,'#0b1830');ck.txt('POWER',x-gr*2.3,y-gr*.42,gr*.2,'#7fa8ff');ck.arc(x-gr*2.3,y+gr*.18,gr*.5,Math.PI,Math.PI*(1+ck.rpm()),IN.accent,gr*.12);ck.txt(String(Math.round(1600*throttle*ck.rpm())),x-gr*2.3,y+gr*.30,gr*.28,'#eef3ff','center',700);
   ck.screen(x+gr*1.5,y-gr*.75,gr*1.6,gr*1.3,6,'#0b1830');ck.txt(ck.gear(),x+gr*2.3,y+gr*.10,gr*.6,'#eef3ff','center',800);ck.txt('GEAR',x+gr*2.3,y-gr*.42,gr*.2,'#7fa8ff');
   ck.dial(x,y,gr*1.25,{val:toU(speed),max:units==='mph'?300:500,bezel:'#cfd8dd',face:'#060b16',tick:'#d8e4ff',needle:'#ff5a3c',ticks:10,nums:true,numStep:2,label:SPU(),digital:String(ck.spd()),hub:'#c9d3d8'});},
  center(c,IN){const x=c.consoleX;
   // The aluminium spine sweeps down the console with four round instruments set into it.
   ctx.fillStyle=IN.console;ctx.beginPath();ctx.moveTo(x-W*.025,H*.56);ctx.quadraticCurveTo(x-W*.05,H*.80,x-W*.02,H);ctx.lineTo(x+W*.02,H);ctx.quadraticCurveTo(x+W*.05,H*.80,x+W*.025,H*.56);ctx.closePath();ctx.fill();
   ctx.shadowColor=IN.accent;ctx.shadowBlur=12;line(x-W*.027,H*.56,x-W*.022,H,IN.accent,1.4);line(x+W*.027,H*.56,x+W*.022,H,IN.accent,1.4);ctx.shadowBlur=0;
   [['°C','21'],['FAN','3'],['kW',String(Math.round(1176*throttle))],['°C','21']].forEach(([l,v],i)=>{const yy=H*(.61+i*.075),r=H*.028;ctx.fillStyle='#e3e9ec';ctx.beginPath();ctx.arc(x,yy,r*1.2,0,Math.PI*2);ctx.fill();ctx.fillStyle='#09111f';ctx.beginPath();ctx.arc(x,yy,r,0,Math.PI*2);ctx.fill();ck.txt(v,x,yy+r*.25,r*.75,'#e9f1ff','center',700);ck.txt(l,x,yy+r*.7,r*.35,'#7fa8ff');});}},
 jesko:{wheel:'jesko',vents:'slim',shifter:'paddle',dashTop:.55,
  cluster(c,IN){/* no binnacle: the screen lives on the wheel */ line(c.clusterX-c.gaugeR*3,c.clusterY+c.gaugeR*.6,c.clusterX+c.gaugeR*3,c.clusterY+c.gaugeR*.6,'#25282c',3);},
  center(c,IN){const x=c.consoleX,w=W*.085,h=H*.20;
   // A portrait touchscreen floats on the carbon console.
   ck.screen(x-w/2,H*.60,w,h,8,'#0c0e10');ck.txt('KOENIGSEGG',x,H*.63,H*.016,'#ff7a1a');for(let i=0;i<3;i++){roundRect(x-w*.4,H*(.65+i*.045),w*.8,H*.035,4,'#1a1d20');ck.txt(['DRIVE MODE · TRACK','AERO · LOW DRAG','E85 · 1600 HP'][i],x,H*(.673+i*.045),H*.012,'#d8dbe0');}
   ck.revBar(x-w*.4,H*.785,w*.8,H*.008,throttle,10,['#ff7a1a','#ff7a1a','#ff7a1a']);}},
 zonda:{wheel:'three',vents:'round',shifter:'gated',stitchDash:true,
  cluster(c,IN){const x=c.clusterX,y=c.clusterY,gr=c.gaugeR;
   // An oval leather pod with chrome-ringed ivory dials: big tach in the middle, speedometer right, small dials left.
   ctx.fillStyle=IN.hood[1];ctx.beginPath();ctx.ellipse(x,y,gr*3.4,gr*1.55,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle=IN.trim;ctx.lineWidth=2;ctx.stroke();
   ck.dial(x-gr*2.15,y+gr*.15,gr*.62,{val:boost,max:100,bezel:'#e2e8ea',face:'#efe6cf',tick:'#2a2018',needle:'#c4202a',ticks:4,label:'OIL',labelCol:'#5a4632',hub:'#2a2018'});
   ck.dial(x+gr*2.05,y+gr*.05,gr*.9,{val:toU(speed),max:units==='mph'?220:360,bezel:'#e2e8ea',face:'#efe6cf',tick:'#2a2018',needle:'#c4202a',ticks:6,nums:true,numStep:2,label:SPU(),labelCol:'#5a4632',hub:'#2a2018'});
   ck.dial(x,y,gr*1.2,{val:engineRPM/1000,max:8,red:.8,bezel:'#e2e8ea',face:'#efe6cf',tick:'#2a2018',needle:'#c4202a',ticks:8,nums:true,numStep:2,label:'RPM ×1000',labelCol:'#5a4632',digital:ck.gear(),digitalCol:'#2a2018',hub:'#2a2018'});},
  center(c,IN){const x=c.consoleX;
   // A row of small aircraft-style gauges above a bank of toggle switches.
   roundRect(x-W*.09,H*.60,W*.18,H*.16,10,IN.dash[1]);[['V',14],['OIL',90],['H2O',88],['FUEL',75]].forEach(([l,v],i)=>{const xx=x-W*.066+i*W*.044;ck.dial(xx,H*.65,H*.027,{val:v,max:i===0?16:120,bezel:'#e2e8ea',face:'#efe6cf',tick:'#2a2018',needle:'#c4202a',ticks:3,hub:'#2a2018'});ck.txt(l,xx,H*.695,H*.011,'#f2d3a8');});
   for(let i=0;i<6;i++){const xx=x-W*.065+i*W*.026;roundRect(xx-W*.006,H*.715,W*.012,H*.025,2,'#1a1410');line(xx,H*.727,xx+W*.004,H*.71,'#e2e8ea',2.5);}}},
 gtr:{wheel:'flat',vents:'rect',shifter:'paddle',
  cluster(c,IN){const x=c.clusterX,y=c.clusterY,gr=c.gaugeR;
   // Big centre tachometer with a digital gear window, speedometer to the right, a small display on the left.
   ctx.fillStyle=IN.hood[1];ctx.beginPath();ctx.moveTo(x-gr*3.3,y+gr*1.2);ctx.bezierCurveTo(x-gr*3.2,y-gr*1.4,x+gr*3.2,y-gr*1.4,x+gr*3.3,y+gr*1.2);ctx.closePath();ctx.fill();
   ck.dial(x+gr*1.95,y+gr*.15,gr*.9,{val:toU(speed),max:units==='mph'?220:340,bezel:'#3a3f44',face:'#0a0c0e',tick:'#e8ecef',needle:'#e2343c',ticks:6,nums:true,numStep:2,label:SPU(),hub:'#2a2e33'});
   ck.screen(x-gr*2.85,y-gr*.55,gr*1.5,gr*1.1,5,'#0d1013');ck.txt('BOOST',x-gr*2.1,y-gr*.25,gr*.18,'#e2343c');ck.revBar(x-gr*2.75,y,gr*1.3,gr*.18,boost/100,10,['#e8ecef','#e8ecef','#e2343c']);ck.txt(Math.round(boost)+'%',x-gr*2.1,y+gr*.42,gr*.26,'#e8ecef','center',700);
   ck.dial(x,y,gr*1.2,{val:engineRPM/1000,max:9,red:7/9,bezel:'#3a3f44',face:'#0a0c0e',tick:'#e8ecef',needle:'#e2343c',ticks:9,nums:true,label:'×1000',digital:ck.gear(),digitalCol:'#e2343c',hub:'#2a2e33'});},
  center(c,IN){const x=c.consoleX,w=W*.15,h=H*.11;
   // Multi-function display with live bar graphs, above the climate panel.
   ck.screen(x-w/2,H*.585,w,h,5,'#0b0e11');[['THROTTLE',throttle],['BOOST',boost/100],['G-LAT',Math.abs(steering)]].forEach(([l,v],i)=>{const yy=H*(.605+i*.03);ck.txt(l,x-w*.42,yy+H*.008,H*.011,'#9aa3a8','left');roundRect(x-w*.05,yy,w*.47,H*.012,2,'#1d2227');roundRect(x-w*.05,yy,w*.47*clamp(v,0,1),H*.012,2,'#e2343c');});
   roundRect(x-w*.45,H*.72,w*.9,H*.05,4,'#14171a');for(let i=0;i<3;i++){ctx.fillStyle='#2d3238';ctx.beginPath();ctx.arc(x-w*.3+i*w*.3,H*.745,H*.016,0,Math.PI*2);ctx.fill();}}},
 supra:{wheel:'three',vents:'slim',shifter:'auto',
  cluster(c,IN){const x=c.clusterX,y=c.clusterY,gr=c.gaugeR;
   // Fully digital: a big tachometer arc on the right with the speed inside, info panel to the left.
   ck.screen(x-gr*3.3,y-gr*1.2,gr*6.6,gr*2.3,gr*.6,'#090b0e');
   const tx=x+gr*1.4,ty=y+gr*.15,tr=gr*1.05;ck.arc(tx,ty,tr,Math.PI*.8,Math.PI*2.2,'#22272c',gr*.18);ck.arc(tx,ty,tr,Math.PI*.8,Math.PI*(.8+1.4*ck.rpm()),ck.rpm()>.86?'#ff4a4a':'#e8ecef',gr*.18);
   ck.txt(String(ck.spd()),tx,ty+gr*.12,gr*.62,'#f4f6f2','center',800);ck.txt(SPU(),tx,ty+gr*.38,gr*.16,'#9aa3a8');ck.txt(ck.gear(),tx,ty-gr*.42,gr*.32,'#ff4a4a','center',800);
   ck.txt('SPORT',x-gr*1.9,y-gr*.55,gr*.22,'#ff4a4a','center',700);ck.txt('OIL 104°',x-gr*1.9,y-gr*.1,gr*.2,'#c2ccd0');ck.txt('BOOST',x-gr*1.9,y+gr*.3,gr*.18,'#9aa3a8');ck.revBar(x-gr*2.7,y+gr*.42,gr*1.6,gr*.1,boost/100,12,['#c2ccd0','#c2ccd0','#ff4a4a']);},
  center(c,IN){const x=c.consoleX,w=W*.14,h=H*.09;
   // Free-standing infotainment screen on top of the dash.
   ck.screen(x-w/2,H*.47,w,h,4,'#0d1013');ck.txt('GR SUPRA · TRACK',x,H*.50,H*.012,'#ff4a4a');ck.txt('♪ 148 BPM',x,H*.535,H*.016,'#e8ecef');
   roundRect(x-W*.06,H*.66,W*.12,H*.05,4,IN.dash[2]);for(let i=0;i<4;i++)roundRect(x-W*.05+i*W*.026,H*.67,W*.02,H*.03,3,'#2b1214');}},
 civic:{wheel:'three',vents:'rect',shifter:'ball',
  cluster(c,IN){const x=c.clusterX,y=c.clusterY,gr=c.gaugeR;
   // "+R" digital cluster: shift-light bar across the top, big digital speed, G-meter and boost.
   ck.screen(x-gr*3.3,y-gr*1.25,gr*6.6,gr*2.35,gr*.3,'#080a0c');
   ck.revBar(x-gr*3.0,y-gr*1.05,gr*6,gr*.22,ck.rpm(),24,['#e8ecef','#ffd23a','#ff2a33']);
   ck.txt(String(ck.spd()),x,y+gr*.35,gr*.95,'#f4f6f2','center',800);ck.txt(SPU(),x,y+gr*.62,gr*.18,'#ff3b42');ck.txt(ck.gear(),x+gr*1.35,y+gr*.25,gr*.6,'#ff3b42','center',800);
   const gx=x-gr*2.1,gy=y+gr*.1;ctx.strokeStyle='#3a3f44';ctx.lineWidth=1;ctx.beginPath();ctx.arc(gx,gy,gr*.55,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(gx,gy,gr*.28,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#ff3b42';ctx.beginPath();ctx.arc(gx+steering*gr*.4,gy-throttle*gr*.25,gr*.08,0,Math.PI*2);ctx.fill();ck.txt('G',gx,gy+gr*.78,gr*.16,'#9aa3a8');
   ck.txt('BOOST',x+gr*2.4,y-gr*.3,gr*.17,'#9aa3a8');ck.arc(x+gr*2.4,y+gr*.2,gr*.42,Math.PI,Math.PI*(1+boost/100),'#ff3b42',gr*.1);},
  center(c,IN){const x=c.consoleX,w=W*.13,h=H*.085;
   // Honeycomb vent strip across the dash and a floating 9-inch screen.
   for(let i=0;i<34;i++){const hx=W*.30+i*W*.0145;ctx.strokeStyle='#3a4046';ctx.lineWidth=1;ctx.beginPath();for(let k=0;k<6;k++){const a=k*Math.PI/3;ctx.lineTo(hx+Math.cos(a)*W*.006,H*.575+Math.sin(a)*W*.006);}ctx.closePath();ctx.stroke();}
   ck.screen(x-w/2,H*.47,w,h,4,'#0c0e10');ck.txt('+R MODE',x,H*.50,H*.016,'#ff3b42','center',800);ck.txt('LAP 1:42.8',x,H*.535,H*.013,'#e8ecef');}},
 rsq8:{wheel:'flat',vents:'slim',shifter:'auto',
  cluster(c,IN){const x=c.clusterX,y=c.clusterY,gr=c.gaugeR;
   // Virtual cockpit: one wide screen with small dials at the edges and a map in the middle.
   ck.screen(x-gr*3.5,y-gr*1.15,gr*7,gr*2.2,4,'#07090b');
   const mg=ctx.createLinearGradient(0,y-gr,0,y+gr);mg.addColorStop(0,'#0f1a14');mg.addColorStop(1,'#16241b');ctx.fillStyle=mg;ctx.fillRect(x-gr*1.5,y-gr*1.05,gr*3,gr*2);
   ctx.strokeStyle='#2c3a31';ctx.lineWidth=1;for(let i=-3;i<=3;i++){ctx.beginPath();ctx.moveTo(x-gr*1.5,y+i*gr*.3);ctx.lineTo(x+gr*1.5,y+i*gr*.3+gr*.2);ctx.stroke();}
   ctx.strokeStyle='#4aa3ff';ctx.lineWidth=gr*.08;ctx.beginPath();ctx.moveTo(x,y+gr*.95);ctx.quadraticCurveTo(x+gr*.2,y,x-gr*.4,y-gr*.9);ctx.stroke();poly([[x-gr*.1,y+gr*.7],[x,y+gr*.45],[x+gr*.1,y+gr*.7]],'#f2f4f2');
   for(const [s,v,max,l] of [[-1,toU(speed),units==='mph'?200:320,SPU()],[1,engineRPM/1000,8,'RPM']]){const dx=x+s*gr*2.45;ck.arc(dx,y+gr*.05,gr*.75,Math.PI*.75,Math.PI*2.25,'#1f2428',gr*.07);ck.arc(dx,y+gr*.05,gr*.75,Math.PI*.75,Math.PI*(.75+1.5*clamp(v/max,0,1)),'#e23b3b',gr*.07);ck.txt(s<0?String(ck.spd()):ck.gear(),dx,y+gr*.18,gr*.42,'#f2f4f2','center',800);ck.txt(l,dx,y+gr*.45,gr*.14,'#9aa3a8');}},
  center(c,IN){const x=c.consoleX,w=W*.15;
   // Two stacked touchscreens in a black glass surround.
   ck.screen(x-w/2,H*.585,w,H*.085,3,'#0a0c0e');ck.txt('NAVIGATION · ROUTE GUIDANCE',x,H*.615,H*.011,'#c9d0d4');ck.txt('↑ 2.4 KM',x,H*.645,H*.018,'#f2f4f2','center',700);
   ck.screen(x-w*.45,H*.69,w*.9,H*.06,3,'#0a0c0e');for(let i=0;i<5;i++)roundRect(x-w*.4+i*w*.17,H*.70,w*.12,H*.04,3,'#1b1f23');}},
 g63:{wheel:'three',vents:'turbine',shifter:'toggles',dashTop:.55,
  cluster(c,IN){const x=c.clusterX,y=c.clusterY,gr=c.gaugeR;
   // One long glass panel: digital round dials for the driver, infotainment continuing to the right.
   const right=c.consoleX+W*.09;ck.screen(x-gr*3.2,y-gr*1.0,right-(x-gr*3.2),gr*2.0,6,'#08090b','#000');
   for(const [s,v,max,l,d] of [[-1,toU(speed),units==='mph'?160:260,SPU(),String(ck.spd())],[1,engineRPM/1000,7,'×1000',ck.gear()]]){const dx=x+s*gr*1.55;ck.dial(dx,y,gr*.85,{val:v,max,bezel:'#2a2c30',face:'#0c0d10',tick:'#d6b073',needle:'#ffb43a',ticks:6,nums:true,numStep:2,label:l,labelCol:'#d6b073',digital:d,hub:'#3a2a1a'});}
   ck.txt('G 63 · OFFROAD+',c.consoleX,y-gr*.4,gr*.24,'#d6b073','center',700);ck.txt('ALT 214 M · ↗ 4°',c.consoleX,y,gr*.2,'#e8e2d6');ck.txt('♪ 148 BPM',c.consoleX,y+gr*.4,gr*.2,'#9a8f7d');},
  center(c,IN){const x=c.consoleX;
   // Three turbine vents in a row, the three diff-lock buttons and the passenger grab handle.
   for(let i=-1;i<=1;i++){const vx=x+i*W*.045,r=H*.026;ctx.fillStyle=IN.trim;ctx.beginPath();ctx.arc(vx,H*.66,r*1.2,0,Math.PI*2);ctx.fill();ctx.fillStyle='#050402';ctx.beginPath();ctx.arc(vx,H*.66,r,0,Math.PI*2);ctx.fill();for(let k=0;k<10;k++){const a=k/10*Math.PI*2;line(vx,H*.66,vx+Math.cos(a)*r*.9,H*.66+Math.sin(a)*r*.9,IN.trim,1.4);}}
   for(let i=0;i<3;i++){roundRect(x-W*.036+i*W*.026,H*.715,W*.02,H*.028,3,'#1a120a');ck.txt(String(i+1),x-W*.026+i*W*.026,H*.734,H*.014,'#ffb43a','center',700);}
   const gx=driveSide==='left'?W*.86:W*.14;ctx.strokeStyle='#2a1a0e';ctx.lineWidth=H*.02;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(gx-W*.05,H*.60);ctx.quadraticCurveTo(gx,H*.55,gx+W*.05,H*.60);ctx.stroke();ctx.lineCap='butt';}},
 raptor:{wheel:'four',vents:'rect',shifter:'rotary',
  cluster(c,IN){const x=c.clusterX,y=c.clusterY,gr=c.gaugeR;
   // 12.4-inch digital cluster with Code Orange arcs and a terrain-mode readout.
   ck.screen(x-gr*3.3,y-gr*1.15,gr*6.6,gr*2.2,gr*.25,'#090b0d');
   for(const [s,v,max] of [[-1,toU(speed),units==='mph'?140:220],[1,engineRPM/1000,7]]){const dx=x+s*gr*1.9;ck.arc(dx,y+gr*.1,gr*.85,Math.PI*.8,Math.PI*2.2,'#22272b',gr*.12);ck.arc(dx,y+gr*.1,gr*.85,Math.PI*.8,Math.PI*(.8+1.4*clamp(v/max,0,1)),'#ff7a1a',gr*.12);ck.txt(s<0?String(ck.spd()):ck.gear(),dx,y+gr*.25,gr*.5,'#f2f2ee','center',800);ck.txt(s<0?SPU():'GEAR',dx,y+gr*.5,gr*.15,'#9aa3a8');}
   ck.txt('BAJA',x,y-gr*.3,gr*.34,'#ff7a1a','center',800);ck.txt('4A · REAR LOCK',x,y+gr*.05,gr*.17,'#c9cbd0');poly([[x-gr*.3,y+gr*.6],[x,y+gr*.3],[x+gr*.3,y+gr*.6]],'#ff7a1a');},
  center(c,IN){const x=c.consoleX,w=W*.17,h=H*.13;
   // Big landscape touchscreen with a trail map.
   ck.screen(x-w/2,H*.575,w,h,6,'#0b0e10');ctx.fillStyle='#1b2a1e';ctx.fillRect(x-w*.46,H*.59,w*.6,h*.82);ctx.strokeStyle='#ff7a1a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-w*.4,H*.69);ctx.bezierCurveTo(x-w*.3,H*.61,x-w*.1,H*.68,x-w*.05,H*.6);ctx.stroke();
   ck.txt('TRAIL',x+w*.3,H*.61,H*.014,'#ff7a1a','center',700);ck.txt('PITCH 3°',x+w*.3,H*.64,H*.012,'#c9cbd0');ck.txt('ROLL 1°',x+w*.3,H*.665,H*.012,'#c9cbd0');}},
 miata:{wheel:'three',vents:'round',shifter:'gated',paintedDoors:true,
  cluster(c,IN){const x=c.clusterX,y=c.clusterY,gr=c.gaugeR;
   // Classic three-pod binnacle: big centre tach, speedometer left, small digital display right.
   ctx.fillStyle=IN.hood[1];ctx.beginPath();ctx.moveTo(x-gr*2.9,y+gr*1.0);ctx.bezierCurveTo(x-gr*2.8,y-gr*1.5,x+gr*2.8,y-gr*1.5,x+gr*2.9,y+gr*1.0);ctx.closePath();ctx.fill();
   ck.dial(x-gr*1.85,y+gr*.2,gr*.78,{val:toU(speed),max:units==='mph'?160:260,bezel:'#2a2e32',face:'#050608',tick:'#e8ecef',needle:'#ff4652',ticks:6,nums:true,numStep:2,label:SPU(),hub:'#1a1d20'});
   ck.dial(x,y,gr*1.15,{val:engineRPM/1000,max:8,red:7.5/8,bezel:'#2a2e32',face:'#050608',tick:'#e8ecef',needle:'#ff4652',ticks:8,nums:true,label:'×1000',digital:ck.gear(),digitalCol:'#ff4652',hub:'#1a1d20'});
   ck.screen(x+gr*1.25,y-gr*.45,gr*1.2,gr*1.2,gr*.6,'#050608');ck.txt('FUEL',x+gr*1.85,y-gr*.05,gr*.16,'#9aa3a8');ck.revBar(x+gr*1.4,y+gr*.1,gr*.9,gr*.1,.75,8,['#e8ecef','#e8ecef','#e8ecef']);ck.txt('90°C',x+gr*1.85,y+gr*.45,gr*.2,'#e8ecef');},
  center(c,IN){const x=c.consoleX,w=W*.11,h=H*.075;
   ck.screen(x-w/2,H*.475,w,h,4,'#0b0c0e');ck.txt('MX-5 · TOP DOWN',x,H*.505,H*.012,'#ff4652');ck.txt('♪ 148 BPM',x,H*.535,H*.014,'#e8ecef');
   for(let i=0;i<3;i++){ctx.fillStyle='#2a2e32';ctx.beginPath();ctx.arc(x-W*.04+i*W*.04,H*.68,H*.022,0,Math.PI*2);ctx.fill();ctx.strokeStyle=IN.trim;ctx.lineWidth=1.5;ctx.stroke();}}}
};

INTERIORS.chiron={...INTERIORS.chiron,dash:['#c78a50','#925d32','#633a1d','#21130b'],door:'#965d32',pillar:'#85562e',seat:'#b87d45',seatTrim:'#e6b17b',console:'#cad0d2',accent:'#e3b179'};
INTERIORS.zonda={...INTERIORS.zonda,dash:['#792b26','#431918','#271314','#130c0e'],door:'#4c1617',seat:'#9e302c',seatTrim:'#cb7a61'};
INTERIORS.hellcat={...INTERIORS.gtr,dash:['#3b3a39','#292828','#19191a','#0d0e10'],door:'#60432b',seat:'#a16e41',seatTrim:'#c69b6b',trim:'#c7cacc',accent:'#bd2b33'};
INTERIORS.batmobile={...INTERIORS.gtr,dash:['#333b39','#252c2a','#151a19','#0a0f10'],seat:'#373832',accent:'#c69342',console:'#303732',trim:'#8a928b'};
COCKPITS.hellcat={wheel:'three',vents:'rect',shifter:'auto',cluster(c,IN){const gr=c.gaugeR,x=c.clusterX,y=c.clusterY;for(const side of [-1,1])ck.dial(x+side*gr*1.65,y,gr*1.1,{val:side<0?engineRPM/1000:toU(speed),max:side<0?8:340,face:'#101419',tick:'#e2e7e8',needle:'#de454b',ticks:8,nums:true,label:side<0?'RPM':SPU()});ck.screen(x-gr*.5,y-gr*.8,gr,gr*1.6,3,'#17232a');ck.txt(ck.gear(),x,y+gr*.2,gr*.7,'#efefea');},center(c,IN){const w=W*.16;ck.screen(c.consoleX-w/2,H*.59,w,H*.15,8,'#111b24');ck.txt('SRT · PERFORMANCE',c.consoleX,H*.63,H*.016,'#d64142');ck.txt('BOOST '+Math.round(boost)+'%',c.consoleX,H*.68,H*.02,'#e3e6e6');for(let i=0;i<3;i++)cabinVent(c.consoleX+(i-1)*W*.045,H*.81,H*.018);}};
COCKPITS.batmobile={wheel:'three',vents:'rect',shifter:'gated',dashTop:.59,cluster(c,IN){for(let i=0;i<3;i++)ck.dial(c.clusterX+(i-1)*c.gaugeR*1.85,c.clusterY,c.gaugeR*.85,{val:i===1?engineRPM/1000:i===0?toU(speed):boost,max:i===1?8:i===0?340:100,face:'#c9cfba',tick:'#1e302a',needle:'#bf4038',ticks:6,label:i===1?'RPM':i===0?SPU():'BOOST'});},center(c,IN){for(let j=0;j<2;j++)for(let i=0;i<5;i++){const x=c.consoleX+(i-2)*W*.027,y=H*(.65+j*.10);roundRect(x-W*.01,y,W*.02,H*.06,2,'#202820');line(x,y+H*.05,x+W*.003,y+H*.015,'#a6b2a7',3);ck.txt(['FUEL','IGN','FAN','PUMP','LIGHT'][i],x,y-H*.01,H*.009,'#b7bea8');}for(const side of [-1,1])line(W*(side<0?.15:.85),H*.05,W*(side<0?.26:.74),H*.95,'#4e5a55',H*.018);}};
INTERIORS.miata={...INTERIORS.miata,door:'#191b1e',seat:'#181b1e',seatTrim:'#505358',accent:'#b48b61',stitch:'#9d8064aa'};
INTERIORS.supra={...INTERIORS.supra,dash:['#373c41','#21262a','#111619','#080b0e'],door:'#191b1e',pillar:'#171a1d',wheel:'#141719'};
INTERIORS.jesko={...INTERIORS.jesko,trim:'#d2d5d4',accent:'#b3bcc0',stitch:'#cdd0d0aa',seatTrim:'#c9cdce'};
INTERIORS.g63={...INTERIORS.g63,dash:['#414447','#272b2e','#171a1d','#0b0e11'],door:'#15191c',pillar:'#1c2023',trim:'#bcc5c8',accent:'#b7c3c8',wheel:'#111719',spoke:'#b1bcc2',hub:'#1c252a',stitch:'#8b969aaa',seat:'#1a2024',seatTrim:'#879197'};
COCKPITS.miata={wheel:'wood',vents:'round',shifter:'wood',cluster(c,IN){const x=c.clusterX,y=c.clusterY,r=c.gaugeR;
 roundRect(x-r*3.3,y-r*1.3,r*6.6,r*2.6,r*.7,'#111416');
 for(const [dx,rr,value,max,label]of [[-1.32,1,engineRPM/1000,9,'RPM ×1000'],[1.10,1,toU(speed),units==='mph'?140:220,SPU()],[-2.65,.42,75,100,'OIL'],[2.5,.42,70,100,'TEMP']])ck.dial(x+r*dx,y,r*rr,{val:value,max,face:'#101417',tick:'#deded6',needle:'#dedbd2',bezel:'#262a2d',ticks:8,nums:true,label});
 },center(c,IN){const x=c.consoleX;for(const side of [-1,1])cabinVent(x+side*W*.031,H*.62,H*.026);roundRect(x-W*.06,H*.68,W*.12,H*.105,3,'#111518');roundRect(x-W*.049,H*.695,W*.098,H*.022,2,'#35402d');ck.txt('FM  98.6',x,H*.713,H*.012,'#d1b778');for(let j=0;j<3;j++)cabinVent(x+(j-1)*W*.035,H*.76,H*.014);}};
COCKPITS.g63={...COCKPITS.g63,center(c,IN){const x=c.consoleX;
 for(const side of [-1,1]){const vx=x+side*W*.070,r=H*.026;ctx.fillStyle=IN.trim;ctx.beginPath();ctx.arc(vx,H*.66,r*1.2,0,Math.PI*2);ctx.fill();ctx.fillStyle='#080d10';ctx.beginPath();ctx.arc(vx,H*.66,r,0,Math.PI*2);ctx.fill();for(let k=0;k<10;k++){const a=k/10*Math.PI*2;line(vx,H*.66,vx+Math.cos(a)*r*.9,H*.66+Math.sin(a)*r*.9,IN.trim,1.3);}}
 for(let i=-1;i<=1;i++){roundRect(x+i*W*.022-W*.009,H*.645,W*.018,H*.033,2,'#262f35');ck.txt(String(i+2),x+i*W*.022,H*.668,H*.012,'#e2e7e7');}
 const gx=c.hand==='left'?W*.89:W*.11;line(gx-W*.04,H*.60,gx+W*.04,H*.60,'#959fa4',H*.014);for(const s of [-1,1])line(gx+s*W*.04,H*.60,gx+s*W*.04,H*.64,'#59676e',H*.012);
 }};

// Edition cabins follow their own references instead of inheriting the base car's dashboard.
function cockpitIdentity(){return specialEdition()?VehicleModels.get(model,paints[paint]?.[0],true).variantId:model;}
const raceInterior={...INTERIORS.gtr,dash:['#30383e','#1d252a','#11171c','#080d10'],pillar:'#293338',door:'#171d21',trim:'#bac3c7',accent:'#3299bc',console:'#20282e',wheel:'#141a1f',spoke:'#262e33',seat:'#151a1d',seatTrim:'#565d62',stitch:'#858f96aa'};
INTERIORS.rennsport={...raceInterior,accent:'#348fe9'};
INTERIORS.c8r={...raceInterior,accent:'#d8ce28'};
INTERIORS.r34={...INTERIORS.gtr,door:'#245574',seat:'#33759b',seatTrim:'#90979e',accent:'#5989ba',console:'#252c33',trim:'#bbc0c6'};
INTERIORS.divo={...INTERIORS.chiron,dash:['#29484f','#172e35','#101d23','#090f13'],pillar:'#075466',door:'#142a33',trim:'#bbc7cb',accent:'#2bcce0',console:'#a6b2b8',wheel:'#0c879e',hub:'#24788b',seat:'#192a31',seatTrim:'#27b9d1',stitch:'#5dcedfbb'};
INTERIORS.zonda_roadster={...INTERIORS.zonda};
INTERIORS.charger={...raceInterior,door:'#8b969d',trim:'#afb7bb',accent:'#d2943d',console:'#272c2e',wheel:'#111719'};
INTERIORS.bat89={...INTERIORS.batmobile,door:'#151a1d',trim:'#a3adb1',accent:'#d89c3f',console:'#283034',wheel:'#111619',seat:'#141b1f'};
INTERIORS.raptortrax={...INTERIORS.raptor,trim:'#8095a5',accent:'#3681a6'};
function raceCockpit(name,accent){return {wheel:'race',vents:'rect',shifter:'toggles',race:true,dashTop:.55,
 cluster(c,IN){const x=c.clusterX,y=c.clusterY,r=c.gaugeR;ck.screen(x-r*2.8,y-r*1.4,r*5.6,r*2.8,3,'#07151d');ck.revBar(x-r*2.6,y-r*1.28,r*5.2,r*.14,ck.rpm(),18,['#5ee49b','#efc24e','#ed5454']);ck.txt(ck.gear(),x,y+r*.53,r*1.5,'#eff5f6');ck.txt(name,x,y-r*.83,r*.24,accent);for(const side of [-1,1])for(let i=0;i<3;i++){const xx=x+side*r*1.8,yy=y-r*.37+i*r*.54;ck.txt((side<0?['WATER','OIL','FUEL']:['RPM','KM/H','LAP'])[i],xx,yy,r*.13,'#87a4b2');ck.txt((side<0?['88°C','5.0 BAR','63 L']:[String(Math.round(engineRPM)),String(ck.spd()),'00:00'])[i],xx,yy+r*.24,r*.23,'#dfecef');}},
 center(c,IN){const x=c.consoleX;ck.screen(x-W*.055,H*.53,W*.11,H*.09,2,'#18252d');ck.txt('REAR CAMERA',x,H*.58,H*.012,'#aec2c9');for(let j=0;j<3;j++)for(let i=0;i<3;i++){const xx=x+(i-1)*W*.028,yy=H*(.68+j*.05);roundRect(xx-W*.011,yy,W*.022,H*.035,3,'#252d34');ctx.fillStyle=[accent,'#c7494d','#bdc9cb'][i];ctx.beginPath();ctx.arc(xx,yy+H*.017,H*.006,0,Math.PI*2);ctx.fill();}line(x-W*.07,H*.64,x+W*.07,H*.64,IN.trim,2);}
 };}
COCKPITS.rennsport=raceCockpit('PORSCHE · 911 GT3 R','#4d9af3');
COCKPITS.rennsport.digitalMirrors=true;
COCKPITS.c8r=raceCockpit('CORVETTE RACING · C8.R','#dad02c');
COCKPITS.r34={wheel:'drilled',vents:'rect',shifter:'ball',rightHandDrive:true,
 cluster(c,IN){const x=c.clusterX,y=c.clusterY,r=c.gaugeR;roundRect(x-r*3.15,y-r*1.4,r*6.3,r*2.8,r*.8,'#11191e');for(const [side,val,max,label]of [[-1,toU(speed),320,SPU()],[1,engineRPM/1000,10,'×1000']])ck.dial(x+side*r*1.35,y,r*1.1,{val,max,label,face:'#101b21',tick:'#eeeeeb',needle:'#df393c',bezel:'#36434b',ticks:10,nums:true});ck.txt('GT-R',x,y+r*.8,r*.25,'#aebfc9');},
 center(c,IN){const x=c.consoleX;ck.screen(x-W*.05,H*.52,W*.10,H*.075,2,'#0c1720');ck.txt('GT-R',x,H*.56,H*.021,'#e5e8e9');for(let i=-1;i<=1;i++)ck.dial(x+i*W*.035,H*.65,H*.022,{val:[75,60,44][i+1],max:100,face:'#e1e3d9',tick:'#1c2e38',needle:'#bb353d',ticks:6,label:['BOOST','OIL','TEMP'][i+1]});roundRect(x-W*.054,H*.70,W*.108,H*.09,2,'#181e23');for(let j=0;j<4;j++)line(x-W*.048,H*(.716+j*.014),x+W*.048,H*(.716+j*.014),'#62727c',1);}
};
COCKPITS.divo={...COCKPITS.chiron,wheel:'flat'};
COCKPITS.zonda_roadster={...COCKPITS.zonda,roadster:true};
COCKPITS.charger={wheel:'drilled',vents:'rect',shifter:'ball',race:true,
 cluster(c,IN){const x=c.clusterX,y=c.clusterY,r=c.gaugeR;roundRect(x-r*3.7,y-r*1.35,r*7.4,r*2.6,2,'#171c20');for(const [dx,rr,val,max,label]of [[-1.55,1,toU(speed),260,SPU()],[.8,1,engineRPM/1000,9,'RPM'],[2.75,.45,70,100,'OIL']])ck.dial(x+dx*r,y,r*rr,{val,max,label,face:'#101518',tick:'#d7dbd6',needle:'#d07637',bezel:'#737c7f',ticks:8,nums:true});},
 center(c,IN){const x=c.consoleX;poly([[x-W*.055,H*.58],[x+W*.06,H*.58],[x+W*.073,H*.74],[x-W*.05,H*.74]],'#8a959a');for(let i=-1;i<=1;i++)ck.dial(x+i*W*.027,H*.63,H*.02,{val:60,max:100,face:'#182126',tick:'#d4dfde',bezel:'#aab3b8',ticks:6});for(let i=0;i<3;i++){roundRect(x+(i-1)*W*.025-W*.008,H*.69,W*.016,H*.019,2,'#d76a32');}}
};
COCKPITS.bat89={wheel:'drilled',vents:'rect',shifter:'ball',dashTop:.55,
 cluster(c,IN){const x=c.clusterX,y=c.clusterY,r=c.gaugeR;for(const [dx,rr,val,max,label]of [[-1.5,1,toU(speed),300,SPU()],[.9,1,engineRPM/1000,10,'RPM'],[2.65,.5,70,100,'BOOST']])ck.dial(x+dx*r,y,r*rr,{val,max,label,face:'#0c141a',tick:'#dfe7df',needle:'#d56842',bezel:'#a5b0b4',ticks:8,nums:true});},
 center(c,IN){const x=c.consoleX;for(let j=0;j<2;j++)for(let i=-1;i<=1;i++)ck.dial(x+i*W*.044,H*(.55+j*.095),H*.032,{val:55+j*15,max:100,face:'#131b20',tick:'#d8ded6',needle:'#d77642',bezel:'#b6c0c0',ticks:6});for(let j=0;j<3;j++)for(let i=-2;i<=2;i++){const xx=x+i*W*.023,yy=H*(.77+j*.035);roundRect(xx-W*.008,yy,W*.016,H*.023,2,'#10171b');line(xx,yy+H*.02,xx+W*.003,yy+H*.005,'#b3c0c4',2);}}
};
COCKPITS.raptortrax={...COCKPITS.raptor,wheel:'four',cluster(c,IN){const x=c.clusterX,y=c.clusterY,r=c.gaugeR;for(const side of [-1,1])ck.dial(x+side*r*1.5,y,r*1.15,{val:side<0?toU(speed):engineRPM/1000,max:side<0?240:8,face:'#152029',tick:'#d7e0dc',needle:'#72add0',bezel:'#596c78',ticks:8,nums:true});ck.screen(x-r*.45,y-r*.6,r*.9,r*1.3,2,'#143447');ck.txt('4L',x,y,r*.3,'#b8dbe7');}};
function drawCustomCockpit(IN){
 const c=cockpitLayout(),S=COCKPITS[cockpitIdentity()]||COCKPITS[model]||COCKPITS.gtr;
 cockpitShell(c,IN,S);cockpitVents(S.vents,IN);
 ctx.shadowColor=IN.accent;ctx.shadowBlur=10;line(W*.06,H*.775,W*.94,H*.775,IN.accent,1.4);ctx.shadowBlur=0;line(W*.05,H*.79,W*.95,H*.79,IN.trim,2.5);
 // Keep the road clear: centre screens sit down in the dash and the cluster tucks in behind the wheel rim.
 ctx.save();ctx.translate(0,H*.075);S.center(c,IN);ctx.restore();cockpitShifter(c,IN,S.shifter);S.cluster({...c,clusterY:c.wheelY-c.wheelR*.56,gaugeR:c.gaugeR*.92},IN);
 for(const s of [-1,1]){const bx=s<0?W*.02:W*.98;ctx.fillStyle=IN.seat;ctx.beginPath();ctx.moveTo(bx,H);ctx.quadraticCurveTo(bx+s*-W*.02,H*.86,bx+s*-W*.06,H*.84);ctx.lineTo(bx+s*-W*.09,H);ctx.closePath();ctx.fill();ctx.strokeStyle=IN.seatTrim;ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.beginPath();ctx.moveTo(bx+s*-W*.015,H*.98);ctx.quadraticCurveTo(bx+s*-W*.03,H*.88,bx+s*-W*.058,H*.86);ctx.stroke();ctx.setLineDash([]);}
 cockpitWheel(c,IN,S.wheel);
 if(S.race){for(const side of [-1,1]){line(W*(side<0?.06:.94),H*.03,W*(side<0?.20:.80),H*.91,'#242d32',H*.018);line(W*(side<0?.06:.94),H*.03,W*(side<0?.20:.80),H*.91,'#6c777b',H*.007);}line(W*.07,H*.045,W*.93,H*.045,'#5d6b72',H*.012);}
 line(W*.22,H*.56,W*.14,H*.50,IN.pillar,6);line(W*.82,H*.55,W*.87,H*.50,IN.pillar,6);
 if(S.digitalMirrors){drawMirror('left',W*.035,H*.57,W*.13,H*.105,true);drawMirror('right',W*.83,H*.57,W*.13,H*.105,true);drawMirror('rear',c.consoleX-W*.055,H*.605,W*.11,H*.09,true);}
 else{drawMirror('left',W*.008,c.mirrorY,c.mirrorW,c.mirrorH);drawMirror('right',W*.834,c.mirrorY,c.mirrorW,c.mirrorH);const rearX=W*(c.hand==='left'?.55:.25);line(rearX+W*.10,0,rearX+W*.10,H*.025,'#0b151d',5);drawMirror('rear',rearX,H*.018,W*.20,H*.13);}
}
// Looking sideways reveals the door card and the side glass beyond the dashboard edge.
function drawSideDoors(){
 const IN=INTERIORS[cockpitIdentity()]||INTERIORS[model]||{door:'#0a151d',trim:'#7d8d9266',accent:'#71808799',seat:'#182935',seatTrim:'#3a4a52',pillar:'#1d2b32'};
 for(const s of [-1,1]){if(s*lookYaw<=0)continue;
  const x0=s<0?-W*1.1:W*2.1,edge=s<0?0:W;/* the right door used to span W..W (zero width), so you could see straight out of the car */
  poly([[x0,H*.58],[edge,H*.56],[edge+(s<0?-W*.06:W*.06),H],[x0,H]],IN.door);
  line(x0,H*.62,edge,H*.60,IN.trim,3);ctx.shadowColor=IN.accent;ctx.shadowBlur=10;line(x0,H*.66,edge-(s<0?W*.02:-W*.02),H*.645,IN.accent,1.6);ctx.shadowBlur=0;
  roundRect(Math.min(edge,edge+s*W*.16)+(s<0?-W*.16:0)+(s<0?0:W*.0),H*.70,W*.12,H*.05,6,IN.seat);
  poly([[x0,0],[edge,0],[edge,H*.06],[x0,H*.08]],IN.pillar);
  line(edge+(s<0?-W*.35:W*.35),H*.06,edge+(s<0?-W*.42:W*.42),H*.58,IN.pillar,14);
 }
}
function drawCockpit(){
 const interior=INTERIORS[cockpitIdentity()]||INTERIORS[model];if(interior&&!isBike()){drawCustomCockpit(interior);return;}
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
 gauge(cx,cy,gr,rev,currentCar().redline/1000,'RPM','×1000');roundRect(cx-gr*.63,cy+gr*.10,gr*1.26,gr*.49,2,'#14232d');ctx.textAlign='center';ctx.fillStyle='#f0f4e8';ctx.font=`600 ${Math.max(11,gr*.50)}px "Barlow Condensed",Arial`;ctx.fillText(dispSpeed(),cx,cy+gr*.51);ctx.fillStyle='#9cb4ad';ctx.font=`${Math.max(5,gr*.17)}px Arial`;ctx.fillText(SPU(),cx,cy+gr*.78);ctx.textAlign='left';
 // Passenger screen, silver trim, physical vents and a sloped center console.
 const sw=Math.min(W*.23,255),sx=c.consoleX-sw*.5,sy=H*.59,sh=H*.185;
 roundRect(sx-7,sy-7,sw+14,sh+14,5,'#020a10');roundRect(sx,sy,sw,sh,3,'#16303b');
 ctx.fillStyle='#91b3b0';ctx.font=`${Math.max(6,H*.015)}px Arial`;ctx.fillText('DRIVE  /  NIGHT RUN',sx+sw*.07,sy+sh*.19);ctx.fillStyle='#dcf0c1';ctx.font=`600 ${Math.max(10,H*.026)}px Arial`;ctx.fillText('↑ YOKOHAMA',sx+sw*.07,sy+sh*.45);ctx.fillStyle='#9fb5b2';ctx.font=`${Math.max(6,H*.015)}px Arial`;ctx.fillText('WANGAN EXPRESSWAY',sx+sw*.07,sy+sh*.65);ctx.fillText('GEAR '+$('gear').textContent+'    BOOST '+Math.round(boost)+'%',sx+sw*.07,sy+sh*.86);
 const centerX=driveSide==='left'?W*.63:W*.37;poly([[centerX-W*.075,H*.80],[centerX+W*.075,H*.80],[centerX+W*.12,H],[centerX-W*.07,H]],'#0a1722');line(centerX-W*.074,H*.80,centerX-W*.07,H,'#74898a88',2);line(centerX+W*.075,H*.80,centerX+W*.12,H,'#74898a88',2);
 for(let j=0;j<3;j++)for(let i=0;i<4;i++)roundRect(centerX-W*.045+i*W*.029,H*(.83+j*.037),W*.018,H*.015,2,j===0&&i===0?'#b96c5877':'#2f4650');roundRect(centerX-W*.012,H*.91,W*.027,H*.06,4,'#55656a');roundRect(centerX-W*.008,H*.915,W*.020,H*.035,4,'#c1c8c3');
 for(const vx of [W*.09,W*.91]){roundRect(vx-W*.040,H*.625,W*.080,H*.055,3,'#020a11');for(let i=1;i<6;i++)line(vx-W*.035,H*(.627+i*.008),vx+W*.035,H*(.627+i*.008),'#66797c',1);}
 line(W*.05,H*.79,W*.95,H*.79,'#b1c2bd44',2);line(W*.05,H*.80,W*.95,H*.80,'#060e15',3);
 // Larger leather wheel is in front of the gauge housing, not a separate floating dial.
 const r=c.wheelR;ctx.save();ctx.translate(c.wheelX,c.wheelY);ctx.rotate(clamp(frontWheelAngle*14,-2.6,2.6));ctx.strokeStyle='#02070b';ctx.lineWidth=r*.22;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#627575';ctx.lineWidth=r*.025;ctx.beginPath();ctx.arc(0,0,r-r*.09,Math.PI*.98,Math.PI*2.02);ctx.stroke();
 for(let i=0;i<24;i++){const a=Math.PI+i/23*Math.PI;line(Math.cos(a)*r*.91,Math.sin(a)*r*.91,Math.cos(a)*r*.96,Math.sin(a)*r*.96,'#a0a89b66',.8);}
 for(const a of [Math.PI*.08,Math.PI*.92,Math.PI*.5]){line(Math.cos(a)*r*.22,Math.sin(a)*r*.22,Math.cos(a)*r*.91,Math.sin(a)*r*.91,'#50646b',r*.15);line(Math.cos(a)*r*.28,Math.sin(a)*r*.28,Math.cos(a)*r*.84,Math.sin(a)*r*.84,'#10232f',r*.10);}
 ctx.fillStyle='#182935';ctx.beginPath();ctx.ellipse(0,0,r*.37,r*.32,0,0,Math.PI*2);ctx.fill();line(-r*.10,r*.09,r*.10,r*.09,'#536770',r*.012);ctx.restore();
 // Exterior housings sit beyond the side glass; the rear-view mirror hangs above the dash.
 line(W*.22,H*.56,W*.14,H*.50,'#1c2c35',6);line(W*.82,H*.55,W*.87,H*.50,'#1c2c35',6);
 drawMirror('left',W*.008,c.mirrorY,c.mirrorW,c.mirrorH);drawMirror('right',W*.834,c.mirrorY,c.mirrorW,c.mirrorH);
 const rearX=W*(driveSide==='left'?.55:.25);line(rearX+W*.10,0,rearX+W*.10,H*.025,'#0b151d',5);drawMirror('rear',rearX,H*.018,W*.20,H*.13);
}
function topCar(t,x,y,w,isPlayer=false){
 const mesh=isPlayer?unifiedPlayerMesh():unifiedTrafficMesh(t),length=isPlayer?currentCar().length:t.length||560,center=(isPlayer?180:t.z)+length*.5,scale=length/mesh.l;
 /* The player's body turns with its real heading (none in Easy steering). Depth is nearly flat so the fast
    GPU path can fit this overhead view (a full height range made every overhead draw fall back to the CPU). */
 const yaw=isPlayer&&mode!=='lobby'?(isBike()?carHeading:visYaw):0,cy=Math.cos(yaw),sy=Math.sin(yaw);
 VehicleModels.draw(ctx,mesh,p=>{const X=p[0]*cy+p[2]*sy,Z=p[2]*cy-p[0]*sy,pr=projection(center+Z*scale,t.x??playerX);return [pr.x+X*scale*pr.w/800,pr.y-p[1]*scale*pr.w/800*.25];},p=>1000-p[1]*scale*.01,{width:W,height:H,brake:isPlayer?brakePressed():t.braking});return;
}
function drawBirdScene(){
 const b=birdMetrics(),florida=routeSettings().landscape!=='tokyo';ctx.fillStyle=florida?'#10201e':'#09171e';ctx.fillRect(0,0,W,H);
 const water=ctx.createLinearGradient(W*.78,0,W,0);water.addColorStop(0,florida?'#28565c':'#12323a');water.addColorStop(1,florida?'#0e3548':'#081c2a');ctx.fillStyle=water;ctx.fillRect(W*.81,0,W*.19,H);line(W*.815,0,W*.815,H,florida?'#81b7a244':'#628e8844',2);
 // Overhead: grass verges lined with palm or cherry-blossom crowns instead of buildings.
 const a=atmosphere();ctx.fillStyle=a.day?(florida?'#4f7a3a':'#4b7040'):(florida?'#163024':'#132c22');ctx.fillRect(0,0,W*.81,H);
 const first=Math.floor((world-4000)/700),last=Math.ceil((world+14000)/700);
 for(let i=first;i<=last;i++){const z=i*700-world,p=projection(z);if(p.y<-120||p.y>H+120)continue;const r=rng(i+70000);for(let side of [-1,1])for(let col=0;col<3;col++){
  if(r()<.25)continue;const x=p.x+side*(b.halfWidth*(1.45+col*.55)+r()*20),y=p.y+(r()-.5)*30,R=(170+r()*90)*b.scale;if(x<-R||x>W*.81+R)continue;
  ctx.fillStyle='#0008';ctx.beginPath();ctx.ellipse(x+R*.25,y+R*.3,R,R*.85,0,0,Math.PI*2);ctx.fill();
  if(florida){ctx.strokeStyle=a.day?'#3f8f3e':'#24503a';ctx.lineWidth=Math.max(2,R*.28);ctx.beginPath();for(let f=0;f<8;f++){const an=f/8*Math.PI*2+i;ctx.moveTo(x,y);ctx.quadraticCurveTo(x+Math.cos(an+.3)*R*.6,y+Math.sin(an+.3)*R*.6,x+Math.cos(an)*R,y+Math.sin(an)*R);}ctx.stroke();ctx.fillStyle=a.day?'#7a5a32':'#3a3020';ctx.beginPath();ctx.arc(x,y,R*.14,0,Math.PI*2);ctx.fill();}
  else{for(const [ox,oy,k,c] of [[0,0,1,a.day?'#d77ea0':'#7e3a58'],[-.2,-.2,.62,a.day?'#f4abc7':'#a9507a'],[.15,-.25,.35,a.day?'#ffd8e6':'#d47fa2']]){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x+ox*R,y+oy*R,R*k,0,Math.PI*2);ctx.fill();}}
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
// Crash replay: the normal renderer and models, with crash-physics bodies mapped back onto the road.
let crashView=null;
function crashToRoad(cs,x,z){return {z:z*120+cs.origin-world,x:(x-cs.road(z,0))*120/800};}
function pushCrashObjects(objects){const cs=crashScene;
 for(const b of cs.bodies){if(!b.mesh)continue;const len=b.l*120,r=crashToRoad(cs,b.x,b.z),oz=r.z-len*.5;if(oz>RENDER_FAR||oz<-len-chaseCam().dist-260)continue;
  const fall=b.player&&isBike()?(()=>{const a0=Math.abs(crashLean),t=Math.min(1,cs.age/.55);return -crashFallSide*(a0+(1.48-a0)*t*t);})():null;
  objects.push({z:oz,draw:()=>b.player||!b.source||b.source.exotic?drawUnifiedVehicle(b.mesh,{z:oz,x:r.x,length:len,yaw:b.yaw,roll:fall??b.roll,pitch:b.pitch,lift:(b.y+(b.rest||0))*120,brake:true}):drawMeshVehicle(trafficModel(b.source),{z:oz,x:r.x,yaw:b.yaw,roll:b.roll,pitch:b.pitch,lift:(b.y+(b.rest||0))*120,braking:true,spin:0})});}
 objects.push({z:-1e9,draw:()=>{for(const p of cs.bits){const r=crashToRoad(cs,p.x,p.z),pr=projection(r.z,r.x);if(pr.s<=0)continue;const y=pr.y-p.y*120*pr.w/800,sz=Math.min(p.spark?4:9,Math.max(1,p.size*.55*120*pr.w/800));if(r.z<120)continue;ctx.fillStyle=p.color;ctx.globalAlpha=Math.min(1,p.life*2);ctx.fillRect(pr.x-sz/2,y-sz/2,sz,sz*(p.spark?.6:1));}ctx.globalAlpha=1;
  // dust above damaged bodies
  for(const b of cs.bodies.filter(b=>b.hit))for(let i=0;i<4;i++){const r=crashToRoad(cs,b.x,b.z-b.l*.2-i*.35),pr=projection(r.z,r.x);if(pr.s<=0)continue;const R=pr.w/800*120*(.4+i*.15);ctx.fillStyle=`rgba(150,158,156,${.10*(1-i/5)})`;ctx.beginPath();ctx.arc(pr.x,pr.y-(1+i*.4)*120*pr.w/800,R,0,Math.PI*2);ctx.fill();}}});}
function crashOverlay(){const cs=crashScene;if(cs.age<.32){ctx.fillStyle=`rgba(255,218,184,${.14*(1-cs.age/.32)})`;ctx.fillRect(0,0,W,H);}
 const bar=Math.min(H*.045,25);ctx.fillStyle='#061119';ctx.fillRect(0,0,W,bar);ctx.fillRect(0,H-bar,W,bar);
 ctx.fillStyle='#f3e8d8';ctx.font=`600 ${Math.max(10,Math.min(14,W*.012))}px Arial`;ctx.textAlign='left';ctx.fillText('IMPACT  /  REPLAY',W*.035,H*.12);ctx.fillStyle='#c9bfb0';ctx.font=`${Math.max(9,Math.min(11,W*.01))}px Arial`;ctx.fillText(cs.rate.toFixed(2)+'× SLOW MOTION  ·  '+Math.round(cs.o?.speed??speed)+' KM/H AT IMPACT',W*.035,H*.12+20);}
function draw(){frameNo++;RENDER_FAR=Math.round((mode==='playing'&&camera==='far'?112000:130000)*renderDist);
 // Crash replay in the game world: the normal renderer follows the wreck, driven by the crash physics.
 if(crashScene&&['crashing','crashed'].includes(mode)){const cs=crashScene,saved={world,cameraX,camera,playerX,rocketAltitude};
  world=cs.o.world+cs.focus.z*120;const lat=(cs.focus.x-cs.road(cs.focus.z,0))*120/800;crashView=crashView||{x:lat};crashView.x=lerp(crashView.x,lat,.08);cameraX=crashView.x;playerX=crashView.x;camera=camera==='bird'?'bird':'normal';rocketAltitude=0;
  try{drawScene(true);}finally{world=saved.world;cameraX=saved.cameraX;camera=saved.camera;playerX=saved.playerX;rocketAltitude=saved.rocketAltitude;}
  ctx.setTransform(DPR,0,0,DPR,0,0);crashOverlay();return;}
 crashView=null;drawScene(false);}
function drawScene(crashing){
 if(!skyCanvas||skyCanvas.width<1||skyCanvas.height<1)return;
 if(!onSpeedway()&&sceneNow()!==skyScene&&!crashScene){prevSky=skyCanvas;buildSky();skyFade=0;}
 ctx.setTransform(DPR,0,0,DPR,0,0);ctx.save();if(shake>0)ctx.translate(rand(-shake,shake),rand(-shake*.5,shake*.5));
 {const r=viewRoll();ctx.save();if(r){ctx.translate(W*.5,H*.62);ctx.rotate(r);ctx.scale(1.12,1.12);ctx.translate(-W*.5,-H*.62);}}// world rolls with the vehicle
 const view=activeView();if(view==='bird'){drawBirdScene();drawWeather(false);if(impact>0){ctx.fillStyle=`rgba(233,85,52,${impact*.13})`;ctx.fillRect(0,0,W,H);}ctx.restore();return;}
 ctx.save();if(onSpeedway()&&view!=='bird'){const bank=speedwayBank();ctx.fillStyle='#07131c';ctx.fillRect(0,0,W,H);ctx.translate(W*.5,H*.62);ctx.rotate(bank);ctx.scale(1.06,1.06);ctx.translate(-W*.5,-H*.62);}if(view==='cockpit'&&isRoadster()&&Math.abs(roadsterRoll)>.01){ctx.translate(W*.5,H*.45);ctx.rotate(-roadsterRoll);ctx.translate(-W*.5,-H*.45);ctx.fillStyle='#142631';ctx.fillRect(-W,-H,W*3,H*3);}
 const skyPan=onSpeedway()?(((speedwayHeading(world+playerFront()-trackStartWorld)*W*.8)%W)+W)%W-W-cameraX*W*.025:-roadAt(world+playerFront()).slope*W*.55-cameraX*W*.025;const lookPan=activeView()==='cockpit'?-viewYaw()*W*.9:0;const skyDrop=activeView()==='normal'&&!activeLoopCamera()?(chaseCam().horizon-.30)*H:0;if(skyDrop>0)for(const shift of [-2*W,-W,0,W,2*W])ctx.drawImage(skyCanvas,0,0,skyCanvas.width,2,skyPan+lookPan+shift,0,W,skyDrop+1);if(devOpt.hide.sky){ctx.fillStyle='#262a48';ctx.fillRect(0,0,W,H);}else for(const shift of [-2*W,-W,0,W,2*W])ctx.drawImage(skyCanvas,skyPan+lookPan+shift,skyDrop,W,H);if(prevSky&&skyFade<1){ctx.globalAlpha=1-skyFade;for(const shift of [-2*W,-W,0,W,2*W])ctx.drawImage(prevSky,skyPan+lookPan+shift,skyDrop,W,H);ctx.globalAlpha=1;skyFade=Math.min(1,skyFade+.012);}
 perfMark('sky');drawRoad();if(onSpeedway())drawSpeedwayScenery();else{drawExitRamps();drawSurfaceEffects();drawTunnelFloors();if(routeSettings().street)drawCrosswalks();}
 perfMark('road');const near=view==='cockpit'?cockpitMetrics().eyeZ+100:Math.min(80,roadNear()+260)// follows the chase camera: the high cam sits ~12 m back;
  const objects=[];const speedway=onSpeedway();if(!speedway)drawTunnels(objects);if(!speedway&&routeSettings().landscape==='miami'&&routeSettings().scene!=='bayshore'){for(let i=0;i<5;i++){const z=12000+i*26000-(world%26000);if(z>near+100&&z<RENDER_FAR&&!exitOpenAt(z,-1)&&!exitOpenAt(z,1))objects.push({z,draw:()=>drawOverpass(z,i+Math.floor(world/26000))});}}for(const e of exitEvents){for(const distanceMeters of [1000,500,300,100]){const z=e.world-world-exitLead(e)-distanceMeters*UNITS_PER_METRE;/* distances count to where the exit lane starts, so every sign stands before the split */if(z>near+40&&z<RENDER_FAR)objects.push({z,draw:()=>drawExitSign(e,z,distanceMeters)});}}for(let i=0;i<36;i++){let z=i*4800+180-(world%4800);if(z>near&&!inTunnel(z)){for(const side of [-1,1])if(!exitOpenAt(z,side))objects.push({z,draw:()=>drawLamp(z,side)});}}
  const land=routeSettings().landscape,florida=land!=='tokyo';
  if(!speedway&&!inTunnel()&&!devOpt.hide.trees)for(const row of TREE_ROWS){if(row.back&&gfxQ<2)continue;const count=Math.ceil(row.far/row.spacing)+1;for(let i=0;i<count;i++){const z=i*row.spacing+row.offset-(world%row.spacing);if(z<=near||z>row.far||inTunnel(z))continue;const n=i+Math.floor(world/row.spacing);if(z>row.thin*(gfxQ<1?.55:1)*(routeSettings().landscape==='tokyo'?.75:1)&&n%2)continue;const scene=sceneAt(world+z);
   // Scene props that are not trees.
   if(!row.back&&scene==='canal'){objects.push({z,draw:()=>drawLanternRail(z,z+row.spacing)});}
   if(!row.back&&scene==='beach'&&n%2===0)objects.push({z:z+300,draw:()=>drawDuneFence(z+300)});
   if(row.back&&scene==='causeway'&&n%5===0)objects.push({z,draw:()=>drawSailboat(z,(n%2?1:-1)*(3+(n%7)*.9),n)});
   if(row.back&&scene==='fuji'&&n%9===0)objects.push({z,draw:()=>drawTorii(z,1,n)});
   for(const side of [-1,1]){if(exitOpenAt(z,side))continue;const seed=(Math.imul(n,2654435761)^(side>0?0x9e37:0)^(row.back?0x5bd1:0))>>>0;
    if(scene==='causeway')continue;
    if(scene==='soundwall'){if(row.back){if(n%2===0)objects.push({z:z+2,draw:()=>drawPalm(z,side,seed,side*(1.95+(seed%3)*.12))});continue;}objects.push({z,draw:()=>drawSoundWall(z,z+row.spacing,side)});continue;}
    if(scene==='lakes'){if(side<0){if(!row.back&&seed%3===0)objects.push({z,draw:()=>drawRoyalPalm(z,-1,seed,-1.72)});if(row.back&&n%5===0)objects.push({z,draw:()=>drawFountain(z,-4.2-(n%3),n)});continue;}if(!row.back&&seed%2===0)objects.push({z,draw:()=>drawRoyalPalm(z,1,seed,1.5)});continue;}
    if(scene==='golf'){if(side>0){if(row.back&&seed%3===0)objects.push({z,draw:()=>drawPalm(z,1,seed,2.6+(seed%5)*.4)});continue;}if(row.back)continue;if(seed%2===0)objects.push({z,draw:()=>drawRoyalPalm(z,-1,seed,-1.55)});continue;}
    if(scene==='bayshore'){
     // Bay side keeps its palms and sailboats. Inland: mostly broadleaf shade trees with
     // coconut palms and bushy date palms mixed in, plus a second row in front of the condos.
     if(row.back){if(side>0){if(n%7===0)objects.push({z,draw:()=>drawSailboat(z,2.8+(n%9)*1.1,n)});else if(n%13===4)objects.push({z,draw:()=>drawSailboat(z,6+(n%5)*1.6,n+17)});}else if(seed%3!==0)objects.push({z,draw:()=>drawShadeTree(z,-1,seed,-1.95-(seed%4)*.08)});continue;}
     if(side>0){objects.push({z,draw:()=>drawPalm(z,side,seed,1.55)});continue;}
     const k=seed%6,lat=side*(1.48+(seed%4)*.05);objects.push({z,draw:()=>k<3?drawShadeTree(z,side,seed,lat):k<5?drawPalm(z,side,seed,lat):drawDatePalm(z,side,seed,lat+side*.1)});continue;}
    if(scene==='grove'){/* Coconut Grove: banyan-style shade trees along the shopfronts, marina boats on the bay */
     if(side>0){if(row.back){if(n%3===0)objects.push({z,draw:()=>drawSailboat(z,2.6+(n%7)*.9,n)});continue;}objects.push({z,draw:()=>drawPalm(z,side,seed,1.55)});continue;}
     if(!row.back&&seed%3!==0)objects.push({z,draw:()=>drawShadeTree(z,-1,seed,-1.30)});continue;}
    if(scene==='bayfront'){/* open park: palms and shade trees scattered over the lawn, a fountain now and then */
     if(side>0){if(row.back){if(n%7===0)objects.push({z,draw:()=>drawSailboat(z,2.8+(n%9)*1.1,n)});continue;}objects.push({z,draw:()=>drawPalm(z,side,seed,1.55)});continue;}
     if(row.back){if(n%11===5)objects.push({z,draw:()=>drawFountain(z,-3.6,n)});else{objects.push({z,draw:()=>(seed%3?drawShadeTree:drawPalm)(z,-1,seed,-2.4-(seed%7)*.35)});if(seed%2)objects.push({z:z+300,draw:()=>drawShadeTree(z+300,-1,seed>>>3,-3.9-(seed%5)*.3)});}continue;}
     objects.push({z,draw:()=>seed%3?drawPalm(z,-1,seed,-1.5):drawDatePalm(z,-1,seed,-1.6)});continue;}
    if(scene==='jpark'){/* sakura both sides, stone lanterns, the odd torii */
     if(!row.back&&seed%11===3){objects.push({z,draw:()=>drawToro(z,side,side*1.5)});continue;}if(!row.back&&n%17===8&&side<0){objects.push({z,draw:()=>drawTorii(z,side,seed)});continue;}
     objects.push({z,draw:()=>drawSakura(z,side,seed,side*(row.back?2.4+(seed%5)*.25:1.62))});continue;}
    if(scene==='river'){if(row.back&&n%4===(side>0?1:3))objects.push({z,draw:()=>drawSailboat(z,side*(2.4+(n%5)*.8),n+(side>0?0:9))});continue;}
    if(scene==='village'||scene==='jshop')continue;
    if(scene==='gcanal'&&side<0)continue;
    if(scene==='hammock'){objects.push({z,draw:()=>seed%3===0?drawPalm(z,side,seed,side*(row.back?2.0+(seed%9)*.11:1.42)):drawShadeTree(z,side,seed,side*(row.back?2.1+(seed%7)*.15:1.5))});continue;}
    if(scene==='city'){if(activeRoute!=='brickell'&&!row.back&&florida&&seed%2===0)objects.push({z,draw:()=>drawPalm(z,side,seed,side*1.30)});continue;}
    if(scene==='glades'&&seed%3===0)continue;
    if(scene==='fuji'&&(side>0||seed%3!==0))continue;
    if(scene==='bay'&&side>0&&row.back)continue;
    if(scene==='beach'&&side>0){if(row.back)continue;objects.push({z,draw:()=>{const k=seed%7;if(k===1)drawLifeguard(z,seed);else if(k===3)drawBeachHut(z,seed);else if(k===5){drawUmbrella(z,seed,1.68);drawUmbrella(z+600,seed+1,1.85);}else{drawSeaGrape(z,seed,1.32);if(seed%2)drawPalm(z,1,seed,1.42);}}});continue;}
    const lat=scene==='canal'&&side<0?(row.back?-3.6-(seed%5)*.15:-3.1):side*(row.back?2.0+(seed%9)*.11:1.42+(seed%5)*.06);
    objects.push({z,draw:()=>{if(florida){if(!row.back&&seed%4===0)drawSeaGrape(z,seed,lat*1.05);drawPalm(z,side,seed,lat);return;}const k=seed%17;if(!row.back&&k===3&&scene==='bay'){drawTorii(z,side,seed);return;}if(!row.back&&k===9){drawToro(z,side,lat);return;}drawSakura(z,side,seed,lat);}});}}}
  if(!speedway&&!devOpt.hide.buildings){pushBuildings(objects,near);pushJapanArch(objects,near);}
  let signZ=18000-(world%24000);if(!speedway&&routeSettings().scene!=='bayshore'&&signZ>near+60&&!exitOpenAt(signZ,-1)&&!exitOpenAt(signZ,1))objects.push({z:signZ,draw:()=>drawSign(signZ)});
if(crashing)pushCrashObjects(objects);else traffic.forEach(t=>{if(devOpt.hide.traffic)return;if((mode==='lobby'?t.z>60:t.z+(t.length||560)>TRAFFIC_KEEP_BEHIND&&!cameraInside(t,view))&&t.z<RENDER_FAR)objects.push({z:t.z,car:true,draw:()=>drawTrafficCar(t)});});pushModeObjects(objects,near);if(!speedway&&view!=='bird')objects.push({z:42000,draw:drawHaze});
 const playerZ=mode==='lobby'?LOBBY_Z:180;perfMark('build');objects.sort((a,b)=>b.z-a.z);let playerDrawn=view==='cockpit'||crashing;for(const ob of objects){if(ob.z<playerZ&&!playerDrawn){perfMark('scenery');drawPlayer();perfMark('cars');playerDrawn=true;}if(ob.car){perfMark('scenery');ob.draw();perfMark('cars');}else ob.draw();}if(!playerDrawn){perfMark('scenery');drawPlayer();perfMark('cars');}perfMark('scenery');
 // Fine speed trails stay at the edges, keeping traffic readable.
 if(speed>220){const alpha=clamp((speed-220)/200,0,1);ctx.globalAlpha=alpha*.24;for(let i=0;i<14;i++){let sy=(simTime*speed*1.4+i*71)%(H*.5)+H*.43;let s=(sy-H*.365)/(H*.735),right=i%2;let x=right?W*.57+W*.62*s:W*.57-W*.62*s;line(x,sy,x+(right?24:-24)*s,sy+35*s,'#a1cad0',1);}ctx.globalAlpha=1;}
 sunsetGrade();drawWeather(false);drawModeOverlay();ctx.restore();
 ctx.restore();// end of world roll
 if(view==='cockpit'){if(camera==='hood')drawHoodCam();else{ctx.save();ctx.translate(-lookYaw*W*.95,0);drawCockpit();drawWindshield();if(lookYaw&&!isBike())drawSideDoors();ctx.restore();}}

 for(let p of particles){ctx.globalAlpha=Math.max(0,p.life);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size);}ctx.globalAlpha=1;
 if(impact>0){ctx.fillStyle=`rgba(233,85,52,${impact*.13})`;ctx.fillRect(0,0,W,H);}ctx.restore();
}
const LOBBY_Z=700;
function playerPose(){const loop=activeLoopCamera(),z=mode==='lobby'?LOBBY_Z:180,p=loop?loopPlayerProjection():projection(z),garageScale=1;return {x:loop?p.x:p.x+playerX*p.w,y:p.y-rocketAltitude*UNITS_PER_METRE*p.w/VEHICLE.roadHalf+Math.sin(simTime*(speed>0?11:2))*Math.min(.35,speed/400),w:p.w*VEHICLE.playerWidth*garageScale};}
// Draws any vehicle's rear artwork; original models read the global model, so it is swapped briefly.
function drawAnyRear(id,x,y,w,paintKey,steer=0,brake=false,isPlayer=false){
 if(window.SupercarArt&&SupercarArt.has(id)){SupercarArt.drawRear(ctx,id,paints[paintKey]||paints.silver,x,y,w,{paint:paintKey,brake,boost:isPlayer&&boosting,speed:isPlayer?speed:200,steer,lean:CARS[id]?.bike?bikeLean(steer):0,pitch:isPlayer?bikePitch:0,helmet:paints[helmetPaint]||paints.lime});return;}
 const saved=model;model=id;try{(id==='mustang'?drawMustang:id==='porsche'?drawPorsche:drawFleetRear)(x,y,w,paintKey,steer,brake,isPlayer);}finally{model=saved;}
}
// Warm-up: while in the garage, build and upload every mesh the selected car will use in play
// (both in-game detail levels, belt phases for tracked vehicles), one step per idle slot, so a
// run never starts with a 1-2 s build + upload stall.
let warmKey='',warmQueue=[];
function scheduleWarm(){const base=unifiedPlayerMesh(),L=base&&base.__lod;if(!L)return;const key=L.id+':'+L.paint+':'+L.special;if(key===warmKey)return;warmKey=key;
/* player builds go first, but never drop jobs already queued (the traffic exotics) */
 warmQueue=[1,0].map(d=>()=>{const m=VehicleModels.get(L.id,L.paint,L.special,d);VehicleModels.warm(m);if(m&&m.treads)for(let k=1;k<8;k++)warmQueue.push(()=>VehicleModels.warm(VehicleModels.trackVariant(m,k)));}).concat(warmQueue);
 if(!exoticWarmed){exoticWarmed=true;for(const e of EXOTIC_TRAFFIC)for(const c of e.colors)warmQueue.push(()=>{const m=exoticMesh({type:e.type,color:c});VehicleModels.warm(m);if(m&&VehicleModels.warmProxy)VehicleModels.warmProxy(m);});}pumpWarm();}
function pumpWarm(){if(!warmQueue.length)return;const run=()=>{const job=warmQueue.shift();if(job)job();if(warmQueue.length)pumpWarm();};(mode==='lobby'?setTimeout(run,0):window.requestIdleCallback?requestIdleCallback(run,{timeout:600}):setTimeout(run,60));}/* back to back in the garage, idle-time only while driving */
function drawPlayer(){if(mode==='lobby')scheduleWarm();
 const lp=mode==='lobby'?null:activeLoopCamera(),mesh=unifiedPlayerMesh(),scale=1,hl=lp?mesh.l*60:0;
 /* On a turning ramp the car is drawn around its centre, so put that centre half a length ahead along its heading. */
 const z=mode==='lobby'?LOBBY_Z:180+(lp?lp.longitudinal+Math.cos(lp.yaw)*hl-hl:0);
 /* On a highway ramp the body follows the ramp's curve (its tangent), not straight ahead. */
 let rampYaw=0;if(!lp&&exitTransition&&mode!=='lobby'){const e=exitTransition,sp=exitSpan(e),t=clamp((world+playerFront()-(e.world-exitLead(e)))/sp,0,1),a=exitRampPoint(e,Math.max(0,t-.003)),b=exitRampPoint(e,Math.min(1,t+.003));rampYaw=Math.atan2((b.x-a.x)*VEHICLE.roadHalf,(b.z-a.z)||1);}
 /* Tracked vehicles: pick the belt phase from distance travelled (shown at most 3.5 m/s so it never strobes). */
 const shown=mode==='lobby'?mesh:playerPlayMesh(mesh),drawn=shown&&shown.treads?VehicleModels.trackVariant(shown,Math.floor(treadDist/.01)):shown;
 drawUnifiedVehicle(drawn,{wheelKmh:mode==='lobby'?0:speed,z,x:lp?lp.x+Math.sin(lp.yaw)*hl/VEHICLE.roadHalf:playerX,scale,fullDetail:true,yaw:mode==="lobby"?0:lp?lp.yaw:exitTransition?rampYaw:isBike()?carHeading:visYaw,steer:mode==='lobby'||lp||isBike()?0:frontWheelAngle,roll:isBike()?-bikeLean(steering):isRoadster()&&rocketAltitude>.1?-roadsterRoll/* drawn roll positive = left, while a positive roadsterRoll is a roll (and strafe) to the right */:mode==='lobby'?0:bodyRoll,pitch:isBike()?bikePitch:mode==='lobby'?0:bodyPitch+wheelieAngle,lift:rocketAltitude*120,brake:brakePressed(),jets:mode==='lobby'?null:isRoadster()?roadsterJets(mesh):isBike()?null:exhaustFlames(mesh)});
 if(mode==='lobby'){const p=playerPose();$('carCaption').style.left=(p.x+p.w*.5+12)+'px';$('carCaption').style.top=(p.y-p.w*.25)+'px';}
}

function makeTraffic(z,lane){const ex=pickExotic();if(ex){const cruiseSpeed=rand(ex.speed[0],ex.speed[1]);return {z,x:lanes[lane],targetX:lanes[lane],lane,type:ex.type,exotic:true,length:Math.round((CARS[EXOTIC_MODEL[ex.type]]?.length||ex.length)*EXOTIC_SCALE),color:ex.colors[Math.floor(Math.random()*ex.colors.length)],speed:cruiseSpeed,cruiseSpeed,passed:false,signal:false,changeIn:rand(.8,4.5),braking:false,brakeTimer:0,lights:'slim'};}const types=['sedan','sedan','sedan','hatch','hatch','suv','suv','van','pickup','pickup','sport','truck','kei','bus'];let type=types[Math.floor(Math.random()*types.length)];if(type==='kei'&&routeSettings().landscape!=='tokyo')type='hatch';const heavy=type==='truck'||type==='bus';let cruiseSpeed=routeSettings().street?(heavy?rand(45,60):rand(55,78)):heavy?rand(92,112):rand(108,142),length=trafficLength(type);return {z,x:lanes[lane],targetX:lanes[lane],lane,type,length,color:type==='sport'?['silver','blue','red'][Math.floor(Math.random()*3)]:type==='bus'?['white','taxi','blue'][Math.floor(Math.random()*3)]:TRAFFIC_EVERYDAY[Math.floor(Math.random()*TRAFFIC_EVERYDAY.length)],speed:cruiseSpeed,cruiseSpeed,passed:false,signal:false,changeIn:rand(.8,4.5),braking:false,brakeTimer:0,lights:['default','slim','bar','quad','round','boomerang'][Math.floor(Math.random()*6)]};}
const TRAFFIC_MODEL={sedan:'blk_sedan',hatch:'blk_hatch',suv:'blk_suv',kei:'blk_kei',van:'blk_van',pickup:'blk_pickup',bus:'blk_bus',sport:'blk_sport',truck:'blk_truck'};
// Real-world colour mix: lots of white, black, grey and silver, with a spread of colours.
const TRAFFIC_EVERYDAY=['white','white','pearl','black','black','graphite','gunmetal','silver','silver','dark','navy','blue','sky','teal','red','crimson','maroon','forest','green','olive','beige','sand','brown','orange','mustard','plum','mint'];
function trafficLength(type){const c=window.VehicleModels&&VehicleModels.configs[TRAFFIC_MODEL[type]];return c?Math.round(c.l*120):560;}
function trafficHeadway(){return lerp(20000,3500,trafficDensity/100);}
function canPlaceTraffic(t){
 if(traffic.some(o=>(o.lane===t.lane||o.targetLane===t.lane)&&t.z<o.z+o.length+500&&t.z+t.length+500>o.z))return false;
 // Avoid a solid wall, without arranging vehicles into synchronized rows.
 const occupied=new Set(traffic.filter(o=>Math.abs(o.z-t.z)<1000).map(o=>o.lane));return occupied.size<3||occupied.has(t.lane);
}
function addIndividualTraffic(z,lane){if(!trafficDensity)return false;const t=makeTraffic(z,lane);if(!canPlaceTraffic(t))return false;traffic.push(t);return true;}
// The garage car sits in its own lane; showroom traffic keeps to the others.
function lobbyLane(){let best=0;lanes.forEach((x,i)=>{if(Math.abs(x-playerX)<Math.abs(lanes[best]-playerX))best=i;});return best;}
function seedTraffic(lobby=false){
 traffic=[];if(!trafficDensity)return;
 const headway=trafficHeadway(),far=lobby?18000:TRAFFIC_FAR;
 const candidates=[];for(let lane=0;lane<4;lane++){let z=(lobby?1100:-24000)+rand(0,headway);while(z<far){if(lobby?lane!==lobbyLane():Math.abs(z-playerFront())>2400||lane!==1)candidates.push({z,lane});z+=1600+headway*rand(.4,1.55);}}
 candidates.sort((a,b)=>a.z-b.z).forEach(t=>addIndividualTraffic(t.z,t.lane));
}
function flightControlsActive(){return isRoadster()&&(rocketAltitude>0||!!attachment||keys.has('Space'));}
function wasdPressed(code,analog){return keys.has(code)&&(!analog.replacesWasd||analogTouchKeys.has(code));}
function sampleAnalog(now){
 const previous=SlipstreamAnalog.current();
 const current=SlipstreamAnalog.sample(now);
 if(previous.replacesWasd&&!current.replacesWasd){
  for(const code of ['KeyW','KeyA','KeyS','KeyD'])if(!analogTouchKeys.has(code))keys.delete(code);
 }
}
function throttleInput(){
 const analog=SlipstreamAnalog.current(),playing=mode==='playing';
 if(keys.has('ArrowUp')||wasdPressed('KeyW',playing?analog:{})||(devOpt.autosteer&&autoGas&&playing))return 1;
 return playing?analog.gas:0;
}
function brakeInput(){
 const analog=SlipstreamAnalog.current(),playing=mode==='playing';
 if(keys.has('ArrowDown')||(!isRoadster()&&keys.has('Space'))||wasdPressed('KeyS',playing?analog:{})||(devOpt.autosteer&&autoBrake&&playing))return 1;
 return playing?analog.brake:0;
}
function throttlePressed(){return throttleInput()>0;}
function brakePressed(){return brakeInput()>0;}
function updateRocket(dt){
 if(!inTunnel())tunnelLayer=rocketAltitude>=5.9?'above':'out';else if(tunnelLayer==='out')tunnelLayer='inside';
 if(!isRoadster()){rocketAltitude=0;roadsterRoll=0;rocketStrafe=0;liftJets=false;turnJets=0;attachment='';return;}
 const wasAirborne=rocketAltitude>0,arrows=flightControlsActive(),liftRequested=keys.has('Space');
 const rolling=(keys.has('KeyE')||(arrows&&keys.has('ArrowRight'))?1:0)-(keys.has('KeyQ')||(arrows&&keys.has('ArrowLeft'))?1:0);
 const pad=SlipstreamAnalog.current(),steeringJet=(Number(wasdPressed('KeyD',pad))-Number(wasdPressed('KeyA',pad)))||pad.steering;
 const turnRequested=attachment==='roof'?0:(rocketAltitude>.1||liftRequested)&&(rolling||steeringJet);
 liftJets=liftRequested&&boost>0;turnJets=boost>0?turnRequested:0;
 if(turnJets)roadsterRoll+=rolling*dt*2.4;
 const angle=Math.atan2(Math.sin(roadsterRoll),Math.cos(roadsterRoll));
 if(attachment==='roof'&&(!inTunnel()||liftJets)){attachment='';if(inTunnel())tunnelLayer='above';roofBonusClock=0;if(roofBonusTotal){announce('ROOFTOP RUN COMPLETE','SECRET BONUS +'+roofBonusTotal.toLocaleString(),1.8);roofBonusTotal=0;}}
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
  rocketAltitude=clamp(rocketAltitude+(liftJets?3:-2.8)*dt,0,12);if(inTunnel()){if(tunnelLayer==='above'){if(rocketAltitude<=6.5){rocketAltitude=6.5;if(!liftJets&&Math.abs(angle)<.55){attachment='roof';roofBonusClock=0;roofBonusTotal=0;announce('SECRET ROOFTOP ROUTE','HOLD THE LINE FOR BONUS POINTS',2);}}}
   else{const cap=Math.abs(angle)>Math.PI/2?5.25:4.1;if(rocketAltitude>cap){if(rocketAltitude>cap+.05)shake=Math.max(shake,3);rocketAltitude=cap;}}}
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
 const spans=[],first=Math.floor((world+near)/720000),last=Math.floor((world+far)/720000);
 for(let n=first;n<=last;n++){const entrance=n*720000+560000-world,exit=n*720000+615000-world,a=Math.max(near,entrance),b=Math.min(far,exit);if(b>a)spans.push({near:a,far:b,entrance,exit});}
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

let roadAnglePrev=null,visYaw=0,treadDist=0,frontWheelAngle=0,wheelHeadPrev=null;
function resetDriveEffects(){viewYawS=0;viewRollS=0;roadAnglePrev=null;visYaw=0;frontWheelAngle=0;wheelHeadPrev=null;bikeLeanAngle=0;bikeLeanVel=0;bikeLeanTarget=0;easyLatVel=0;wheelieAngle=0;wheelieVel=0;carHeading=0;steerAngle=0;yawRate=0;bodyRoll=0;bodyPitch=0;lastSpeed=0;throttleHeld=false;kickdownArmed=false;kickdownPull=false;bikePitch=0;}
function gearTops(){const c=currentCar(),stretch=Math.pow(Math.max(1,topSpeed/c.stockTop),.45);return c.gears.map(v=>v*stretch);}
const SHIFT_UP=.80, KICKDOWN_LIMIT=.985;
function drivePhysics(dt){
 const c=currentCar(),brake=brakeInput(),gas=throttleInput(),fullGas=gas>=.92;
 const boostRequested=gas&&!brake&&(keys.has('ShiftLeft')||keys.has('ShiftRight')||(devOpt.autosteer&&autoBoost&&mode==='playing'));
 throttle=lerp(throttle,gas*(1-brake),Math.min(1,dt*14));boosting=boostRequested&&boost>0;
 if(!isRoadster()){if(boosting)boost=Math.max(0,boost-26*dt);else if(!boostRequested)boost=Math.min(100,boost+12*dt);}
 shiftTime=Math.max(0,shiftTime-dt);const tops=gearTops();let kicked=false;
 if(gas<.10){kickdownArmed=true;kickdownPull=false;}
 if(fullGas&&!brake&&!throttleHeld&&kickdownArmed){
  // Kickdown chooses the lowest gear whose redline can cover the current speed.
  const lowest=tops.findIndex(limit=>speed<=limit*KICKDOWN_LIMIT),target=lowest<0?tops.length-1:lowest;
  if(!c.electric&&target<gearIndex){gearIndex=target;shiftTime=.10;kicked=true;kickdownPull=true;}
  kickdownArmed=false;
 }
 throttleHeld=fullGas;
 const limit=tops[gearIndex];
 if(!kicked&&speed>limit*(kickdownPull?.99:SHIFT_UP)&&gearIndex<tops.length-1&&shiftTime===0){gearIndex++;shiftTime=.09;kickdownPull=false;}else if(!kicked&&gearIndex>0&&speed<tops[gearIndex-1]*.45&&shiftTime===0){gearIndex--;shiftTime=.12;}
 // Higher gears lose torque at low RPM; kickdown puts the engine back in its power band.
 const powerBand=c.electric||gearIndex===0?1:.35+.65*clamp((speed/tops[gearIndex]-.15)/.60,0,1);
 const pitchTarget=isBike()&&boosting&&!brake?.62*clamp(speed/25,0,1):0;
 bikePitch=isBike()?lerp(bikePitch,pitchTarget,1-Math.exp(-dt*(pitchTarget>bikePitch?5:7))):0;
 const before=speed/3.6,tune=Math.max(1,Math.pow(topSpeed/c.stockTop,3)),power=c.power*(c.electric?.95:.89)*tune*powerBand*(boosting&&!c.electric?1.20:1),drag=.5*1.225*c.drag*(isRoadster()?(aeroMode==='drag'?.62:aeroMode==='grip'?1.15:1):1)*before*before,rolling=before>.01?c.mass*9.81*.012:0;
 // Boost adds usable wheel force even when the normal engine is grip-limited.
 const ceiling=topSpeed*(boosting?1.15:1),limiter=clamp((ceiling-speed)/3,0,1),boostForce=boosting?(isRoadster()?35:5.5*Math.max(.5,atmosphere().grip)):0;
 const drive=gas&&brake<1&&shiftTime===0?(Math.min(c.traction*(isRoadster()&&aeroMode==='grip'?1.28:1)*Math.max(isRoadster()&&aeroMode==='grip'?.9:0,atmosphere().grip),power/(c.mass*Math.max(c.electric?5:12,before)))+boostForce)*throttle*limiter*devOpt.accel:0;
 const decel=brake?brake*c.brake*brakeForce*atmosphere().grip:(!gas&&before>0?(c.electric?1.6:.35)+before*.004:0);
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
function update(dt){scrapeClock-=dt;contactClock-=dt;
 simTime+=dt;weatherClock+=dt;if(noticeTime>0){noticeTime-=dt;if(noticeTime<=0)$('announcement').classList.remove('show');}
 if(['crashing','crashed'].includes(mode)&&rocketAltitude>0){/* a crashed Roadster drops to the ground in the normal view too (e.g. after skipping the replay) */crashDropV+=9.81*dt;rocketAltitude=Math.max(0,rocketAltitude-crashDropV*dt);liftJets=false;turnJets=0;}else crashDropV=0;
  if(crashScene&&['crashing','crashed'].includes(mode)){crashScene.update(dt);if(mode==='crashing'&&crashScene.done)finish(true);return;}
 if(mode==='lobby'){world+=20*dt;updateGarageRev(dt);traffic.forEach(t=>{t.z-=20*dt;if(t.z<250)t.z=rand(2500,12000);});updateAudio();return;}
 {const look=activeView()==='cockpit'&&mode==='playing'?clamp(((isRoadster()&&rocketAltitude>.1)?0:(keys.has('KeyE')?1:0)-(keys.has('KeyQ')?1:0))+lookDrag,-1,1)/* Q/E look (J/K kept free for manual mode); an airborne Roadster uses Q/E to roll instead */:0;lookYaw=lerp(lookYaw,look*.85,1-Math.exp(-dt*7));if(Math.abs(lookYaw)<.001)lookYaw=0;}
 if(mode!=='playing'){shake=Math.max(0,shake-dt*30);return;}
 if(modeUpdateBefore(dt))return;
 elapsed+=dt;shake=Math.max(0,shake-dt*22);impact=Math.max(0,impact-dt*2);
 const frameX=playerX,frameSpeed=speed,frameAltitude=rocketAltitude,frameScore=score,framePasses=passes,frameCombo=combo,frameBestCombo=bestCombo;frameXForSoft=frameX;
  const travel=drivePhysics(dt);updateRocket(dt);let collision=null;
  const flight=flightControlsActive(),analog=SlipstreamAnalog.current();
  const left=wasdPressed('KeyA',analog)||(!flight&&keys.has('ArrowLeft'));
  const right=wasdPressed('KeyD',analog)||(!flight&&keys.has('ArrowRight'));
  const usingAnalog=analog.connected&&!left&&!right;
  const manual=usingAnalog?analog.steering:Number(right)-Number(left);
  const auto=devOpt.autosteer&&!flight&&!manual&&!exitTransition,input=auto?autoSteerCmd(dt):manual;
  if(input){steerHold=Math.sign(steerHold)===Math.sign(input)?steerHold+Math.sign(input)*dt:Math.sign(input)*dt;}else steerHold=0;const rampT=Math.max(0,steerRamp)*.9,ramp=auto||usingAnalog||rampT<.02?1:.35+.65*Math.min(1,Math.abs(steerHold)/rampT);const steerPower=Math.pow(steeringSensitivity,1.3);handling(dt,input*ramp,steerPower);cameraX=lerp(cameraX,playerX,1-Math.exp(-dt*8));
  const roadProgress=world+travel+playerFront(),nearExit=exitWindow(roadProgress),exitSide=nearExit?.side||0,exitSplitProgress=nearExit?clamp((roadProgress-(nearExit.world-exitLead(nearExit)))/exitSpan(nearExit),0,1):1;
  if(nearExit&&input*exitSide>0&&playerX*exitSide>.48)exitSteeringIntent=nearExit.index;
  else if(nearExit&&input*exitSide<0&&playerX*exitSide<1.2)exitSteeringIntent=-1;
  if(auto)exitSteeringIntent=-1;
  const exitCenter=nearExit?exitRampLateral(nearExit,exitSplitProgress)*exitSide:0,splitEase=clamp(exitSplitProgress/EXIT_SPLIT_RAMP,0,1),exitOuterWidth=lerp(EXIT_LANE_OUTER_START,EXIT_LANE_OUTER_END,splitEase*splitEase*(3-2*splitEase)),exitInner=exitCenter-EXIT_LANE_INNER+VEHICLE.playerWidth*.5,exitOuter=exitCenter+exitOuterWidth-VEHICLE.playerWidth*.5,insideExit=(x)=>x>exitInner-.03&&x<exitOuter+.03,/* tolerant: a car held against the ramp's outer wall still takes the exit */canTakeExit=!exitTransition&&!!nearExit&&exitSteeringIntent===nearExit.index&&exitSplitProgress>=EXIT_SPLIT_RAMP&&rocketAltitude<1.3&&(insideExit(frameX*exitSide)||insideExit(playerX*exitSide));
  if(exitTransition){const span=exitSpan(exitTransition),t=clamp((roadProgress-(exitTransition.world-exitLead(exitTransition)))/span,0,1),mid=exitRampLateral(exitTransition,t),eSide=exitTransition.side,tc=clamp(t-VEHICLE.playerLength*.5/span,0,1),lwC=exitLaneWidths(exitTransition,tc),target=exitRampLateral(exitTransition,tc)+eSide*(lwC.outer-lwC.inner)*.5,rawX=playerX;/* the car's centre, not its nose, sits on the middle of the lane */
   /* steer onto the middle of the ramp lane, easing in over ~0.8 s instead of snapping */exitTransition.ease=Math.min(1,(exitTransition.ease||0)+dt/.8);playerX=exitTransition.ease>=1?target:lerp(rawX,target,Math.min(1,dt*(1.2+8*exitTransition.ease*exitTransition.ease)));/* once eased in, locked to the lane centre so it never drifts off-centre on the curves */carHeading*=Math.exp(-dt*6);cameraX=lerp(cameraX,playerX,1-Math.exp(-dt*12));
   const side=exitTransition.side,center=mid*side,margin=VEHICLE.playerWidth*.5,lwT=exitLaneWidths(exitTransition,t),inner=center-lwT.inner+margin,outer=center+lwT.outer-margin,before=frameX*side,after=rawX*side;
   let wall=null;if(t>=EXIT_SPLIT_RAMP&&before>=inner&&after<inner)wall={edge:inner};else if(before<=outer&&after>outer)wall={edge:outer};
   if(wall&&!collision){const lv=(rawX-frameX)*VEHICLE.roadHalf/UNITS_PER_METRE/dt;if(Math.abs(lv)>WALL_CRASH_LATERAL&&!devOpt.noclip)collision={fraction:clamp((wall.edge-before)/(after-before),0,1),barrier:side};else{playerX=(wall.edge+(after>wall.edge?-.01:.01))*side;wallScrape(lv,side);}}
  }
 const lateralVelocity=(playerX-frameX)*VEHICLE.roadHalf/UNITS_PER_METRE/dt;
 treadDist+=Math.min(speed/3.6,3.5)*dt;
 /* The drawn body points along its actual velocity (sideways vs forward speed), lightly smoothed. */
 if(!exitTransition&&!easySteer)visYaw=lerp(visYaw,Math.atan2(lateralVelocity,Math.max(3,speed/3.6)),1-Math.exp(-dt*9));else visYaw=0;
 {const k=1-Math.exp(-dt*4);viewYawS=lerp(viewYawS,carHeading*.3,k);viewRollS=lerp(viewRollS,isBike()?-bikeLean()*.6:-bodyRoll*.6,k);/* bike first person tilts only with the (spring-smoothed) lean; the old extra tilt from raw steering snapped */}
 /* Front-wheel angle from the actual motion: the turn rate of the velocity direction (including
    the road's own curve) gives delta = atan(wheelbase * turn rate / speed), the angle a real car
    needs for that path. At walking pace, where that is ill-defined, fall back to the steering input. */
 {const vv=speed/3.6,hv=visYaw+Math.atan(roadAt(world+playerFront()).slope),rate=wheelHeadPrev==null||Math.abs(hv-wheelHeadPrev)>.3?0:(hv-wheelHeadPrev)/dt;wheelHeadPrev=hv;
  /* the physical angle is under a degree at speed (looks frozen), so the steering input adds a readable ~12 degrees at full lock */
  const kin=Math.atan(2.6*rate/Math.max(vv,1)),vis=(easySteer?clamp(easyLatVel/5,-1,1):steering)*.21,target=easySteer?vis:vv<2?steerAngle:lerp(steerAngle,kin+vis,clamp((vv-2)/4,0,1));frontWheelAngle=lerp(frontWheelAngle,clamp(target,-.6,.6),1-Math.exp(-dt*14));}
  const exitApproachOpen=!!nearExit&&exitSplitProgress<EXIT_SPLIT_RAMP&&playerX*exitSide>.48;let exitWallHit=null;if(!exitTransition&&nearExit&&rocketAltitude<1.3){const before=frameX*exitSide,after=playerX*exitSide;if(exitSplitProgress<EXIT_SPLIT_RAMP&&before<=exitOuter&&after>exitOuter)exitWallHit={edge:exitOuter};else if(exitSplitProgress>=EXIT_SPLIT_RAMP&&before<exitInner&&after>=exitInner&&!canTakeExit)exitWallHit={edge:exitInner};else if(exitSplitProgress>=EXIT_SPLIT_RAMP&&before<=exitOuter&&after>exitOuter&&!canTakeExit)exitWallHit={edge:exitOuter};if(exitWallHit&&!collision){if(Math.abs(lateralVelocity)>WALL_CRASH_LATERAL)collision={fraction:clamp((exitWallHit.edge-before)/(after-before),0,1),barrier:exitSide};else{playerX=(exitWallHit.edge+(after>exitWallHit.edge?-.01:.01))*exitSide;wallScrape(lateralVelocity,exitSide);}}}
  const rampSideOpen=!!exitTransition||exitApproachOpen,barrierLimit=rampSideOpen?(nearExit?.loop||exitTransition?.loop||nearExit?.turn||exitTransition?.turn?42:7.2):ROAD_BARRIER.inner-VEHICLE.playerWidth*.5;
  if(!canTakeExit&&!devOpt.noclip&&rocketAltitude<=1.3&&Math.abs(playerX)>barrierLimit&&Math.abs(lateralVelocity)>WALL_CRASH_LATERAL&&speed>110){const limit=Math.sign(playerX)*barrierLimit;const f=clamp((limit-frameX)/(playerX-frameX),0,1);collision={fraction:f,barrier:Math.sign(playerX)};}
 if(collision){/* Preserve the sweep until the first barrier contact is resolved. */}
  else if(rocketAltitude>1.3){playerX=clamp(playerX,-1.6,1.6);}else if(Math.abs(playerX)>barrierLimit&&!rampSideOpen){playerX=clamp(playerX,-barrierLimit,barrierLimit);wallScrape(lateralVelocity,Math.sign(playerX));speed=Math.max(0,speed-70*dt);shake=1.7;if(Math.random()<.3*dt*60){const p=projection(180);particles.push({x:p.x+Math.sign(playerX)*p.w*ROAD_BARRIER.inner,y:p.y-12,vx:rand(-50,50),vy:rand(20,140),life:.55,size:rand(1,3),color:'#f7ca78'});}}else if(rampSideOpen)playerX=clamp(playerX,-barrierLimit,barrierLimit);
 world+=travel;distance+=travel/UNITS_PER_METRE/1000;score+=speed*dt*.07;
 if(modeUpdateAfter(dt,travel))return;
 if(exitTransition&&world+playerFront()>=exitTransition.world+exitTransition.distance)finishHighwayExit();
 comboLife-=dt;if(comboLife<=0){combo=1;comboLife=0;$('combo').hidden=true;}
 const wave=.8+Math.sin(elapsed*.11)*.25+Math.sin(elapsed*.27)*.15;
 if(!exitTransition)spawnClock-=dt;if(!exitTransition&&trafficDensity>0&&spawnClock<=0){const closing=Math.max(400,Math.abs(speed-124)*DRIVING.motionScale);spawnClock=trafficHeadway()/closing/wave*rand(.35,.75)/(1+.75*clamp((speed-130)/170,0,1));/* keeps the traffic as dense at full speed as at cruising speed */let lane=Math.floor(Math.random()*4);if(speed<50&&Math.abs(lanes[lane]-playerX)<.3)lane=(lane+1)%4;
 const forward=speed>=124,ahead=traffic.filter(t=>(t.lane===lane||t.targetLane===lane)&&(forward?t.z>playerFront():t.z<180)),last=ahead.length?(forward?Math.max(...ahead.map(t=>t.z)):Math.min(...ahead.map(t=>t.z))):0;
 /* ahead: new cars appear near the far edge of the view at every speed (they used to appear ~4 s of closing
    distance ahead, ~23k units at 300 km/h, so the far road emptied out the faster you drove) */
 const z=forward?Math.max(Math.max(playerFront()+closing*4,RENDER_FAR*.9),last+1600+trafficHeadway()*rand(.4,1.5)):Math.min(-closing*4,last-1600-trafficHeadway()*rand(.4,1.5));if(Math.abs(z)<TRAFFIC_FAR)addIndividualTraffic(z,lane);}
 for(let t of traffic){
  const oldZ=t.z,oldX=t.x;t.frameZ=oldZ;t.frameX=oldX;t.changeIn-=dt;
  if(t.police){updateCop(t,dt,travel);continue;}
  if(t.knocked){/* shoved aside by the RaptorTrax: slides out, tips over, slows to a stop; no further contact */
   t.x+=t.knockVx*dt;t.knockVx*=Math.exp(-dt*1.6);if(Math.abs(t.x)>.95){t.x=Math.sign(t.x)*.95;t.knockVx=0;}
   t.roll=(t.roll||0)+t.knockSpin*dt;t.knockSpin*=Math.exp(-dt*1.2);if(Math.abs(t.knockSpin)<.4)t.roll=lerp(t.roll,Math.round(t.roll/Math.PI)*Math.PI,1-Math.exp(-dt*3));
   t.speed=Math.max(0,t.speed-60*dt);t.braking=true;t.nextZ=t.z+t.speed*DRIVING.motionScale*dt-travel;continue;}
  const closing=Math.max(600,Math.abs(speed-t.speed)*DRIVING.motionScale),changeDistance=playerFront()+closing*3.1;const approachingBehind=t.z+(t.length||560)<180-closing*2.9&&t.z> -closing*8&&t.speed>speed+10;
  if(t.changeIn<0&&!t.signal&&((t.z>changeDistance&&t.z<Math.min(TRAFFIC_FAR-1500,changeDistance+closing*5))||approachingBehind)){
   const targets=[t.lane-1,t.lane+1].filter(n=>n>=0&&n<4).sort(()=>Math.random()-.5);let changed=false;
   for(const target of targets){if(Math.abs(lanes[target]-playerX)<.32&&t.z<playerFront()+closing*3&&t.z+(t.length||560)>180-closing*3)continue;if(traffic.some(o=>o!==t&&(o.lane===target||o.targetLane===target)&&t.z<o.z+(o.length||440)+500+Math.max(0,o.speed-t.speed)*DRIVING.motionScale*2.8&&t.z+(t.length||440)+500+Math.max(0,t.speed-o.speed)*DRIVING.motionScale*2.8>o.z))continue;
    t.targetLane=target;t.targetX=lanes[target];t.signal=true;t.signalTime=.9;t.changeProgress=0;t.changeStartX=t.x;changed=true;break;}
   t.changeIn=changed?rand(5,10):rand(.7,2);
  }
  if(t.signal)t.signalTime-=dt;if(trafficSteer(t,dt)){t.lane=t.targetLane;t.x=t.targetX;t.signal=false;t.targetLane=null;}
  let leader=traffic.filter(o=>o!==t&&(Math.abs(o.x-t.x)<.29||o.lane===t.targetLane||o.targetLane===t.lane||(t.targetLane!=null&&o.targetLane===t.targetLane))&&o.z>t.z).sort((a,b)=>a.z-b.z)[0];if(t.z<180-(t.length||560)&&Math.abs(t.x-playerX)<.31&&(!leader||leader.z>180))leader={z:180,speed};const gap=leader?leader.z-t.z-(t.length||560):Infinity,safeGap=380+(leader?Math.max(0,t.speed-leader.speed)*DRIVING.motionScale*1.5:0);/* hysteresis + minimum on-time so brake lights don't flicker as the gap hovers at the threshold */if(gap<safeGap){t.braking=true;t.brakeTimer=.7;}else{t.brakeTimer=(t.brakeTimer||0)-dt;if(gap>safeGap*1.3&&t.brakeTimer<=0)t.braking=false;}t.speed=lerp(t.speed,t.braking?Math.max(0,Math.min(t.cruiseSpeed,leader?leader.speed-8:t.cruiseSpeed)):t.cruiseSpeed/* the brake hold can outlive the leader (it changed lanes or despawned): this read used to throw and freeze the game */,Math.min(1,dt*(t.braking?3:t.racer?.75:.25)));
  if(t.racer){if(!t.braking&&t.prevSpeed!=null)t.speed=Math.min(t.speed,t.prevSpeed+t.accel*Math.max(.12,1-t.prevSpeed/(t.cruiseSpeed*1.04))*dt);t.prevSpeed=t.speed;}
  t.nextZ=t.z+t.speed*DRIVING.motionScale*dt-travel;
  // Sweep both axes and retain the earliest contact within this simulation frame.
  const hitWidth=(VEHICLE.playerWidth+trafficBodyWidth(t))*.48,bodyLength=t.length||440;
  const fraction=collisionFraction(oldZ,t.nextZ,oldX,t.x,frameX,playerX,bodyLength,hitWidth);
  if(fraction!==null&&lerp(frameAltitude,rocketAltitude,fraction)<unifiedTrafficMesh(t).h*1.25+.05&&(!collision||fraction<collision.fraction))collision={fraction,t,oldZ,oldX,bodyLength,hitWidth};
  if(!t.passed&&oldZ+bodyLength>=180&&t.nextZ+bodyLength<180){t.passed=true;passes++;const gap=Math.abs(t.x-playerX);if(contactClock>0||t.touched){combo=0;}else if(gap<(VEHICLE.playerWidth+trafficBodyWidth(t))*.5+.12&&speed>135){combo=comboLife>0?Math.min(12,combo+1):2;comboLife=5;bestCombo=Math.max(bestCombo,combo);let pts=Math.round((speed*.7+100)*combo);score+=pts;announce(gap<.29?'THREAD THE NEEDLE':'CLOSE CALL',`+${pts.toLocaleString()}  /  KEEP IT GOING`);$('combo').hidden=false;tone(660+combo*55,.12,.06);}else{score+=Math.round(speed*.25);}}
 }
 // Light taps, corner clips and gentle side swipes cost speed but don't end the run.
 if(devOpt.noclip)collision=null;
 if(collision&&collision.t&&!collision.barrier&&softTrafficHit(collision,dt))collision=null;
 // Commit longitudinal positions together, so following never mixes two simulation instants.
 for(const t of traffic){if(t.nextZ!=null){const f=collision?collision.fraction:1;t.z=lerp(t.frameZ,t.nextZ,f);t.x=lerp(t.frameX,t.x,f);delete t.nextZ;delete t.frameZ;delete t.frameX;}}
  if(collision){const f=collision.fraction;world-=travel*(1-f);distance-=travel*(1-f)/UNITS_PER_METRE/1000;playerX=lerp(frameX,playerX,f);speed=lerp(frameSpeed,speed,f);rocketAltitude=lerp(frameAltitude,rocketAltitude,f);score=frameScore+speed*dt*f*.07;passes=framePasses;combo=frameCombo;bestCombo=frameBestCombo;crash(collision.t,collision.barrier,lateralVelocity);return;}
  if(canTakeExit)takeHighwayExit(nearExit);
 traffic=traffic.filter(t=>t.racer||(t.z>-40000&&t.z<TRAFFIC_FAR+1000));/* passed cars are dropped 40k units back (was 150k: dozens piled up behind at speed, all still simulated) */
 particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt*2;});particles=particles.filter(p=>p.life>0);
 updateAudio();updateHud();
}
function updateHud(){
 syncMenu();$('brakeKey').textContent=isRoadster()?'S':'SPACE';
 $('speed').textContent=String(dispSpeed()).padStart(3,'0');if($('speedUnit'))$('speedUnit').textContent=SPU();$('gear').textContent=currentCar().electric?'D':String(gearIndex+1);$('score').textContent=String(Math.floor(score)).padStart(6,'0');$('distance').textContent=dispDist(distance);$('passes').textContent=passes+' PASSES';$('boostFill').style.width=boost+'%';$('boostPercent').textContent=Math.round(boost)+'%';$('boostStatus').textContent=isBike()&&bikePitch>.12?'BOOST WHEELIE / RELEASE TO SETTLE':isRoadster()?(attachment?'FAN GRIP / '+attachment.toUpperCase():liftJets||turnJets||rocketAltitude>0?(liftJets?'LIFT JETS':turnJets?'TURN JETS':boosting?'COLD-GAS THRUST':'DESCENDING / JETS OFF')+' / '+rocketAltitude.toFixed(1)+' M':boosting?'COLD-GAS THRUST':'SPACE ↑ / RELEASE ↓ / ← → BANK / SHIFT THRUST'):boosting?'FULL SEND / HOLD YOUR LINE':boost<1?'EMPTY / RELEASE BOOST TO REFILL':boost<99?'RECHARGING / STAY IN THE FLOW':'READY WHEN YOU ARE';$('comboMult').textContent='×'+combo;$('comboLabel').textContent=combo>=6?'IN THE ZONE':'CLOSE CALL';$('comboTimer').style.width=(comboLife/5*100)+'%';shell.classList.toggle('boosting',boosting);const revs=engineRPM/currentCar().redline;document.querySelectorAll('#revBar i').forEach((e,i)=>e.classList.toggle('lit',speed>0&&i<revs*20));
}
/* Loading gate: right after the page loads the game is still building car models (player and exotic traffic,
   100-500 ms each) and the cached views of distant traffic. Starting a run before that finished made the first
   seconds of driving lag, so the Drive button shows a loading bar and only starts once the work is done
   (or after 12 s at most, so it can never get stuck). */
let loadPeak=0,loadShown=-1;const loadT0=performance.now();
function loadRemaining(){let n=warmQueue.length;if(typeof impQueue!=='undefined')for(const m of impQueue){const S=impSheets.get(m);if(S&&!S.ready)n+=((S.views?S.views.length:21)+1-(S.next||0))/22;}return n;}
function loadReady(){const t=performance.now()-loadT0;return (warmKey!==''&&t>400&&loadRemaining()<.01)||t>12000;}/* warmKey is set once the garage has queued its builds */
function updateLoadUI(){const btn=$('startBtn');if(!btn)return;const rem=loadRemaining();loadPeak=Math.max(loadPeak,rem);
 const ready=loadReady(),pct=ready?100:Math.max(0,Math.min(99,Math.floor((1-rem/Math.max(1,loadPeak))*100)));if(pct===loadShown&&(ready||btn.firstChild.textContent.startsWith('LOADING')))return;loadShown=pct;
 btn.classList.toggle('loading',!ready);btn.setAttribute('aria-busy',String(!ready));btn.style.setProperty('--load',pct+'%');
 btn.firstChild.textContent=ready?(gameMode==='track'?'START RACE ':gameMode==='police'?'START CHASE ':'LET’S DRIVE '):`LOADING ${pct}% `;}
function start(){
 if(mode==='lobby'&&!loadReady())return;// still loading: the button shows the progress
  resetDriveEffects();activeRoute=selectedRoute;crashScene=null;shell.classList.remove('crash-camera');canvas.setAttribute('aria-label','Highway with your car and traffic');$('crashShot').hidden=true;$('helpBtn').disabled=false;mode='playing';ended=false;speed=0;throttle=0;rocketAltitude=0;liftJets=false;turnJets=0;roadsterRoll=0;rocketStrafe=0;attachment='';engineRPM=currentCar().idle;gearIndex=0;shiftTime=0;playerX=-.25;cameraX=playerX;world=0;resetRoad();steering=0;elapsed=0;distance=0;score=0;passes=0;combo=1;comboLife=0;bestCombo=1;boost=100;boosting=false;shake=0;impact=0;spawnClock=1;particles=[];keys.clear();analogTouchKeys.clear();seedTraffic();
 shell.classList.add('playing');$('lobby').hidden=true;$('carCaption').hidden=true;$('session').hidden=false;$('pauseBtn').hidden=false;$('pauseModal').hidden=true;$('crashModal').hidden=true;$('helpModal').hidden=true;$('combo').hidden=true;
 setSettingsLocked(true);syncTuning();announce('OWN THE HORIZON',isRoadster()?'W GAS / SPACE ↑ / RELEASE ↓ / ← → BANK':'HOLD W / ↑ OR GAS TO ACCELERATE.',3);startModeRun();updateHud();if(volumeOn)initAudio();shell.focus({preventScroll:true});
}
function saveBest(){const isBest=Math.floor(score)>best;if(isBest){best=Math.floor(score);try{localStorage.setItem('tokyo-slipstream-best',String(best));}catch{}$('best').textContent=String(best).padStart(6,'0');}return isBest;}
function finish(crashed){
 if(ended)return;ended=true;$('crashShot').hidden=true;$('helpBtn').disabled=false;mode='crashed';syncMenu();boosting=false;liftJets=false;turnJets=0;keys.clear();analogTouchKeys.clear();shell.classList.remove('boosting');$('pauseBtn').hidden=true;$('announcement').classList.remove('show');$('combo').hidden=true;
 $('resultTitle').textContent=crashed?'THAT WAS CLOSE.':'NICE DRIVE OUT.';$('resultDesc').textContent=crashed?'A little too close. Find your line and go again.':'The highway is always here for one more run.';$('finalScore').textContent=Math.floor(score).toLocaleString();{const d=dispDist(distance).split(' ');$('finalDistance').innerHTML=d[0]+' <em>'+d[1]+'</em>';}$('finalCombo').textContent='×'+bestCombo;if(!modeResult&&crashed&&gameMode==='track')modeResult={title:'DNF.',desc:`Crashed at ${fmtTime(trackTime)}. The ghost keeps your best clean run.`};if(modeResult){$('resultTitle').textContent=modeResult.title;$('resultDesc').textContent=modeResult.desc;modeResult=null;}{const mh=$('modeHud');if(mh)mh.hidden=true;}$('newBest').hidden=!saveBest();$('crashModal').hidden=false;silenceEngine();setSettingsLocked(false);
 setTimeout(()=>$('retryBtn').focus({preventScroll:true}),100);
}
// Continuous slab intersection: return the first shared overlap on longitudinal/lateral axes.
/* A contact counts as light when it is a slow bump (closing under ~20 km/h), a corner clip (only the
   outer edges overlap, closing under ~20 m/s) or a side swipe at a gentle sideways speed (under ~7 m/s).
   The cars are separated every frame they touch and the player loses speed. */
function softTrafficHit(c,dt){const t=c.t,f=c.fraction,len=c.bodyLength,hw=c.hitWidth,PL=VEHICLE.playerLength;
 /* RaptorTrax plows through traffic: whatever it hits is shoved aside and tipped over, at a small cost in speed */
 if(model==='raptor'&&specialEdition()&&!t.police){const xr=t.x-playerX,sd=Math.abs(xr)>.02?Math.sign(xr):(Math.random()<.5?-1:1),hard=Math.min(1,Math.abs(speed-t.speed)/120);
  t.knocked=true;t.knockVx=sd*(1.4+hard*1.6);t.knockSpin=sd*(2.5+hard*7);t.signal=false;t.changeIn=999;if(t.z>180)t.z=t.nextZ=Math.max(t.nextZ,180+PL*.6);t.speed=Math.max(t.speed,speed*.7);
  speed*=.94;shake=Math.max(shake,5+hard*5);impact=Math.max(impact,.5);combo=0;plowSound(hard);
  const p=projection(180+PL);for(let i=0;i<14;i++)particles.push({x:p.x+(t.x-playerX)*p.w*.5,y:p.y-30,vx:rand(-160,160),vy:rand(-40,180),life:.6,size:rand(1.5,4),color:Math.random()<.5?'#c8ced2':'#ffd27a'});return true;}
 const zAt=lerp(c.oldZ,t.nextZ,f),xRel=lerp(c.oldX,t.x,f)-lerp(frameXForSoft,playerX,f);
 const sideBySide=c.oldZ<180+PL&&c.oldZ+len>180;/* already alongside at the start of the step: the contact came sideways */
 const closing=Math.abs(speed-t.speed)/3.6;/* m/s, from the two speeds */
 const latClosing=Math.abs(((t.x-c.oldX)-(playerX-frameXForSoft))/Math.max(dt,1e-4))*VEHICLE.roadHalf/UNITS_PER_METRE;
 const cornerClip=Math.abs(xRel)>hw*.6;
 /* Non-lethal hits behave like the walls: you're pushed back and lose speed, the run goes on.
    Rear-end bumps under 45 km/h of closing speed, corner clips under 90 km/h, side swipes under 9 m/s sideways. */
 const light=sideBySide?latClosing<9:(closing<12.5||(cornerClip&&closing<25));
 if(!light)return false;
 const side=Math.sign(xRel)||1,hard=clamp(sideBySide?latClosing/9:closing/(cornerClip?25:12.5),0,1);
 if(sideBySide||cornerClip){playerX=t.x-side*(hw+.03);cameraX=lerp(cameraX,playerX,.5);speed*=1-Math.min(.3,.06+hard*.22);}
 if(!sideBySide){const ck=closing*3.6;
  if(zAt>180){/* you ran into the car ahead: you bounce back below its speed, it is shoved on, so the gap opens */t.z=t.nextZ=180+PL+6;t.speed=Math.max(t.speed,t.speed+ck*.25);speed=Math.max(0,Math.min(speed,t.speed-ck*.35-4));}
  else{/* a car ran into you: you're pushed forward, it backs off */t.z=t.nextZ=180-len-6;speed=Math.max(speed,t.speed*.85);t.speed=Math.max(0,Math.min(t.speed,speed-ck*.3-4));}}
 t.x=clamp(t.x+side*.03,-.95,.95);carHeading=0;yawRate=0;easyLatVel=0;
 shake=Math.max(shake,3+hard*5);impact=Math.max(impact,.25+hard*.35);combo=0;contactClock=.5;t.touched=true;if(scrapeClock<=0){try{if(typeof plowSound==='function')plowSound(.25+hard*.6);else tone(180,.1,.05,'sawtooth');}catch{}scrapeClock=.25;}return true;}
let frameXForSoft=0;
function collisionFraction(oldZ,nextZ,oldX,nextX,oldPlayerX,nextPlayerX,length,width){
 let entry=0,exit=1;
 for(const [start,end,lo,hi] of [[oldZ,nextZ,180-length,180+VEHICLE.playerLength],[oldX-oldPlayerX,nextX-nextPlayerX,-width,width]]){
  const d=end-start;if(Math.abs(d)<1e-9){if(start<lo||start>hi)return null;continue;}
  const a=(lo-start)/d,b=(hi-start)/d;entry=Math.max(entry,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));if(entry>exit)return null;
 }
 return entry<=1&&exit>=0?clamp(entry,0,1):null;
}
// ---------- Handling: heading-based (bicycle model) with a tyre grip limit ----------
// Steering turns the front wheels; the car yaws from its speed and wheelbase, and its
// sideways motion comes from where it points, so lane changes are arcs with momentum.
let wheelieAngle=0,wheelieVel=0,easyLatVel=0,carHeading=0,steerAngle=0,yawRate=0,bodyRoll=0,bodyPitch=0,lastSpeed=0;
/* Dev autosteer: drives by itself (steering, throttle, boost and brakes; held A/D, W or S still win).
   Lanes: it keeps whichever lane gives the most time before reaching the next car, cutting one or two
   lanes across as soon as the gap beside is clear. Steering: lateral speed is proportional to the
   distance from the lane centre (capped), turned into a target heading relative to the road, so it
   settles on the lane without overshooting, follows bends, and never steers toward a near wall. */
function autoSteerCmd(dt){
 const PF=playerFront(),ms=DRIVING.motionScale,cur=lanes.reduce((b,l,i)=>Math.abs(l-playerX)<Math.abs(lanes[b]-playerX)?i:b,0);
 const inLane=(t,i)=>Math.abs(t.x-lanes[i])<.31||(t.targetLane!=null&&t.targetLane===i)||(t.targetX!=null&&Math.abs(t.targetX-lanes[i])<.2);/* cars changing lanes count in both */
 const ttc=i=>{let best=9;for(const t of traffic){if(!inLane(t,i))continue;const gap=t.z-PF;if(gap<-60)continue;const close=Math.max(.5,speed-t.speed)*ms;best=Math.min(best,gap<=0?0:gap/close);}return best;};
 /* a lane is free to cut into if no car in it will be alongside during the time it takes to cross (about 0.7 s a lane) */
 const beside=(i,tc=.8)=>traffic.some(t=>inLane(t,i)&&t.z<PF+120+Math.max(0,speed-t.speed)*ms*tc&&t.z+(t.length||560)>180-120-Math.max(0,t.speed-speed)*ms*tc*.6);
 if(autoLane==null||Math.abs(lanes[autoLane]-playerX)>.62)autoLane=cur;
 /* abort a cut if a car moved alongside in the target lane before we got there */
 if(autoLane!==cur&&Math.abs(lanes[autoLane]-playerX)>.22&&beside(autoLane))autoLane=cur;
 /* Lanes are scored by room: metres to spare beyond what it takes to slow to the car ahead. A lane change
    is always tried before braking: any free lane with more room wins, and while committed to a cut into
    a lane with room, it keeps the throttle and only brakes if the car in the lane it is leaving is about to be hit. */
 const dec=clamp(currentCar().brake*brakeForce*atmosphere().grip*.75,4,14),vm=speed/3.6;
 const room=i=>{let m=1e9;for(const t of traffic){if(!inLane(t,i))continue;const gap=(t.z-PF)/UNITS_PER_METRE;if(gap<-1)continue;const rel=(speed-t.speed)/3.6;m=Math.min(m,rel<=0?gap-4:gap-(rel*rel/(2*dec)+rel*.35+3));}return m;};
 const score=i=>Math.min(room(i),260);
 const here=score(autoLane);
 if(here<240){let pick=autoLane,pv=here;for(const d of [-1,1,-2,2]){const j=autoLane+d,mid=autoLane+Math.sign(d);if(j<0||j>3||beside(j,Math.abs(d)>1?1.4:.8)||(Math.abs(d)>1&&beside(mid,.9)))continue;const v=score(j)-(Math.abs(d)>1?12:0);if(v>pv+(pv<0?0:6)){pick=j;pv=v;}}autoLane=pick;}
 const committed=autoLane!==cur&&room(autoLane)>0,leaving=ttc(cur);
 if(committed){autoBrake=leaving<.4&&Math.abs(lanes[cur]-playerX)<.22;autoGas=!autoBrake&&leaving>.9;}
 else{const slack=Math.min(room(autoLane),room(cur));autoBrake=slack<0||Math.min(ttc(autoLane),leaving)<.6;autoGas=!autoBrake&&slack>vm*.3+4;}
 autoBoost=ttc(autoLane)>4&&boost>15&&Math.abs(lanes[autoLane]-playerX)<.15;
 const v=Math.max(3,speed/3.6),errM=(lanes[autoLane]-playerX)*VEHICLE.roadHalf/UNITS_PER_METRE;
 let vLat=clamp(errM*2.4,-7.5,7.5);
 if(Math.abs(playerX)>.84)vLat=Math.sign(playerX)*Math.min(Math.sign(playerX)*vLat,-2.5);// wall guard
 if(easySteer)return clamp(vLat/5,-1,1);
 const want=Math.asin(clamp(vLat/v,-.45,.45)),aMax=9.81*1.05,maxYaw=Math.max(.05,Math.min(aMax/v,v/2.6*Math.tan(.45)));
 return clamp(((want-carHeading)*4.5-yawRate*.35)/maxYaw,-1,1);}
function handling(dt,cmd,steerPower){
 const v=Math.max(0,speed/3.6),c=currentCar(),bike=isBike(),wb=bike?1.45:2.6;
 const flying=isRoadster()&&rocketAltitude>.1&&!turnJets&&attachment!=='roof';
 // speed-sensitive lock: generous at parking speed, small at highway speed
 const s0=Math.max(0,-steerRamp),snap=Math.min(1,s0)+Math.max(0,s0-1)*.6;// below 'instant'; past the old Razor end (-1) each step adds 60%
/* Wheel angle is capped at 1.2 rad: past 90 degrees tan() flips sign and the car would steer the wrong way at low speed. */
 const lock=Math.min(1.2,lerp(.45,.055,clamp(v/75,0,1))*Math.sqrt(steeringSensitivity)*(bike?1.25:1)*(1+.35*snap));
 steerAngle=lerp(steerAngle,cmd*lock,1-Math.exp(-dt*(5+4*steerPower)*(1+3*snap)));
 steering=clamp(steerAngle/Math.max(.001,lock),-1,1);
 const mu=1.05*clamp(c.traction/10.65,.75,1.3)*Math.max(.45,atmosphere().grip)*(isRoadster()&&aeroMode==='grip'?1.25:1)*(1+.9*snap),aMax=9.81*mu;// snappy settings trade realism for grip
 if(easySteer&&!flying){
  /* Easy steering (arcade): left/right slides the car sideways at a steady rate and bends steer
     themselves, like the original 2D handling. Heading is only used to point the body. */
  /* Pure 2D: the car moves straight sideways at a fixed rate while a key is held and stops dead on release.
     No momentum, no body rotation, no roll or lean, wheels stay straight. */
  const latMax=(3.4+2.0*clamp(v/60,0,1))*Math.pow(steeringSensitivity/10,.35);
  easyLatVel=cmd*latMax*clamp(v/4,0,1);
  playerX+=easyLatVel*dt*UNITS_PER_METRE/VEHICLE.roadHalf;
  carHeading=0;yawRate=0;steerAngle=0;steering=0;roadAnglePrev=null;
 }else{
 easyLatVel=0;
 let r=flying?0:v/wb*Math.tan(steerAngle);r=clamp(r,-aMax/Math.max(v,4),aMax/Math.max(v,4));
  yawRate=lerp(yawRate,r,1-Math.exp(-dt*9*(1+2*snap)));
  carHeading+=yawRate*dt;
  // Bends: the road turns under the car. Its heading is kept relative to the world, so the
  // heading relative to the road changes by the road's own turn; without steering you run wide.
  if(!onSpeedway()&&!flying&&!activeLoopCamera()){const ra=Math.atan(roadAt(world+playerFront()).slope);if(roadAnglePrev!=null&&Math.abs(ra-roadAnglePrev)<.2&&!devOpt.roadlock)carHeading-=ra-roadAnglePrev;/* dev road lock: the car stays aligned with the road through bends */roadAnglePrev=ra;}
  // straight-line assist: hands-off, the car settles back parallel to the road
  // Hands-off assist toward the road direction is weak (like self-aligning tyres on a
  // straight), so bends still have to be steered through.
  if(!cmd||flying)carHeading-=carHeading*Math.min(1,dt*(flying?6:.7));
  carHeading=clamp(carHeading,-.7,.7);
  const lateral=v*Math.sin(carHeading)*clamp(v/6,0,1);
  playerX+=lateral*dt*UNITS_PER_METRE/VEHICLE.roadHalf;
 }
 // body motion: roll from cornering load, pitch from braking/acceleration
 const latAcc=v*yawRate,lonAcc=(v-lastSpeed)/Math.max(dt,1e-3);lastSpeed=v;
 bodyRoll=lerp(bodyRoll,bike||easySteer?0:clamp(latAcc*.0065,-.075,.075),1-Math.exp(-dt*6));
 {const raw=Math.atan2(latAcc,9.81),dz=Math.sign(raw)*Math.max(0,Math.abs(raw)-.03);// small corrections stay upright
 if(bike&&!easySteer){/* the target is low-passed, then the lean follows it on a critically damped spring (no snaps, no overshoot) */
  const tgt=clamp((raw-.03*Math.tanh(raw/.03))*.5,-.42,.42);bikeLeanTarget=lerp(bikeLeanTarget,tgt,1-Math.exp(-dt*6));
  const w=5.5,n=Math.max(1,Math.ceil(dt/.01)),h=dt/n;for(let i=0;i<n;i++){bikeLeanVel+=(w*w*(bikeLeanTarget-bikeLeanAngle)-2*w*bikeLeanVel)*h;bikeLeanAngle+=bikeLeanVel*h;}}
 else{bikeLeanAngle=0;bikeLeanVel=0;bikeLeanTarget=0;}}// gentler, capped near 24 degrees// body rolls away from the turn
 bodyPitch=lerp(bodyPitch,bike?0:clamp(lonAcc*.0028,-.05,.05),1-Math.exp(-dt*5));
 /* Toretto Charger: hard launches lift the front wheels (up to ~11 degrees about the rear axle), fading out with speed. */
 {const tor=model==='hellcat'&&specialEdition()&&!bike,tgt=tor&&throttlePressed()&&lonAcc>2.5&&v<42?clamp((lonAcc-2.5)*.05,0,.2)*(1-v/42):0;
  wheelieVel+=(28*(tgt-wheelieAngle)-2*Math.sqrt(28)*wheelieVel)*dt;wheelieAngle=clamp(wheelieAngle+wheelieVel*dt,0,.2);if(!tor){wheelieAngle=0;wheelieVel=0;}}// +pitch = nose up: squat on throttle, dive on brakes
}
// Brushing a wall scrapes off speed; only a hard sideways slam ends the run.
const WALL_CRASH_LATERAL=20;/* m/s sideways: only a real slam ends the run (was 14) */let scrapeClock=0,contactClock=0;/* >0 while touching a wall or another vehicle (and briefly after): passes then score nothing */
function wallScrape(lateral,side){const hit=Math.abs(lateral);contactClock=.5;/* no bounce: the car straightens along the wall and just loses speed */carHeading=0;yawRate=0;easyLatVel=0;if(scrapeClock<=0){speed=Math.max(0,speed*(1-Math.min(.35,.06+hit*.02)));shake=Math.max(shake,2+hit*.2);combo=0;try{tone(140,.12,.05,'sawtooth');}catch{}}scrapeClock=.25;
 const p=projection(180);for(let i=0;i<4;i++)particles.push({x:p.x+side*p.w*ROAD_BARRIER.inner,y:p.y-12,vx:rand(-80,80)-side*60,vy:rand(20,160),life:.5,size:rand(1,3),color:Math.random()<.5?'#ffd27a':'#f7ca78'});}
// A bike can't stay upright after an impact: it keeps its lean and falls onto that side.
let crashLean=0,crashFallSide=1,crashDropV=0;
function crash(hit=null,barrier=0,lateral=0){crashLean=bikeLeanAngle;crashFallSide=Math.sign(bikeLeanAngle)||Math.sign(lateral)||(barrier?-barrier:1);
 if(mode!=='playing')return;
 crashScene=new window.CrashScene({widthFor:trafficBodyWidth,meshFor:t=>t.player?playerPlayMesh(unifiedPlayerMesh()):unifiedTrafficMesh(t)/* replay uses the same light mesh as driving, not the garage's full-detail one (up to 157k triangles) */,environment:{scene:sceneNow(),landscape:routeSettings().landscape,palette:skyPalette()},world,x:playerX,speed,lateral,altitude:rocketAltitude,car:currentCar(),model,paint:paints[paint],helmet:paints[helmetPaint],traffic,hit,barrier,roadAt,barrierProfile:{inner:ROAD_BARRIER.inner*VEHICLE.roadHalf/UNITS_PER_METRE,outer:ROAD_BARRIER.outer*VEHICLE.roadHalf/UNITS_PER_METRE,height:ROAD_BARRIER.height/UNITS_PER_METRE},tunnelProfile:TUNNEL_PROFILE.map(([x,y])=>[x*VEHICLE.roadHalf/UNITS_PER_METRE,y/UNITS_PER_METRE]),tunnelAt:position=>{if(routeSettings().landscape!=='tokyo')return false;const station=((position%720000)+720000)%720000;return station>560000&&station<615000;},day:atmosphere().day,wet:atmosphere().wet,grip:atmosphere().grip});
 shell.classList.add('crash-camera');canvas.setAttribute('aria-label','Slow-motion replay of the collision');mode='crashing';syncMenu();keys.clear();analogTouchKeys.clear();boosting=false;liftJets=false;turnJets=0;throttle=0;particles=[];shake=0;impact=0;
 shell.classList.remove('boosting');$('pauseBtn').hidden=true;$('combo').hidden=true;$('announcement').classList.remove('show');$('crashModal').hidden=true;$('crashShot').hidden=false;$('helpBtn').disabled=true;
 silenceEngine();tone(48,.65,.18,'sawtooth');tone(180,.20,.06,'triangle');updateHud();shell.focus({preventScroll:true});
}
function garage(){clearModeRun();resetDriveEffects();exitTransition=null;activeRoute=selectedRoute;resetRoad();buildSky();crashScene=null;shell.classList.remove('crash-camera');canvas.setAttribute('aria-label','Highway with your car and traffic');$('crashShot').hidden=true;$('helpBtn').disabled=false;mode='lobby';speed=0;throttle=0;rocketAltitude=0;liftJets=false;turnJets=0;roadsterRoll=0;rocketStrafe=0;attachment='';engineRPM=currentCar().idle;playerX=-.25;cameraX=playerX;steering=0;boost=100;boosting=false;keys.clear();analogTouchKeys.clear();shell.classList.remove('playing','boosting');$('lobby').hidden=false;$('carCaption').hidden=false;$('session').hidden=true;$('pauseBtn').hidden=true;$('pauseModal').hidden=true;$('crashModal').hidden=true;$('combo').hidden=true;$('announcement').classList.remove('show');setSettingsLocked(false);syncTuning();updateHud();seedTraffic(true);silenceEngine();$('startBtn').focus({preventScroll:true});}
function pause(){if(mode==='playing'){throttleHeld=false;kickdownArmed=true;mode='paused';keys.clear();analogTouchKeys.clear();boosting=false;liftJets=false;turnJets=0;setSettingsLocked(true);updateHud();$('pauseModal').hidden=false;silenceEngine();$('resumeBtn').focus({preventScroll:true});}else if(mode==='paused'&&$('helpModal').hidden){resume();}}
function resume(){mode='playing';setSettingsLocked(true);syncMenu();keys.clear();analogTouchKeys.clear();$('pauseModal').hidden=true;if(volumeOn)initAudio();shell.focus({preventScroll:true});}
function setSettingsLocked(locked){document.querySelectorAll('[data-model]').forEach(b=>b.disabled=locked);document.querySelectorAll('.swatch').forEach(b=>{b.disabled=locked;});}
function openHelp(){keys.clear();analogTouchKeys.clear();boosting=false;liftJets=false;turnJets=0;helpWasPlaying=mode==='playing';if(helpWasPlaying){mode='paused';keys.clear();analogTouchKeys.clear();silenceEngine();}$('helpModal').hidden=false;syncMenu();$('gotIt').focus({preventScroll:true});}
function closeHelp(){$('helpModal').hidden=true;if(helpWasPlaying){mode='playing';helpWasPlaying=false;}else if(mode==='paused')$('resumeBtn').focus({preventScroll:true});else $('startBtn').focus({preventScroll:true});syncMenu();}
// The engine synth is bundled into this page (as a Blob) so sound works when opened from disk, Live Share or any host.
const ENGINE_WORKLET_SRC=`/* Combustion pulses, two exhaust banks and resonant pipes, rendered on the audio thread. */
class SlipstreamEngine extends AudioWorkletProcessor {
 static get parameterDescriptors(){return [{name:'rpm',defaultValue:850,minValue:0,maxValue:22000,automationRate:'k-rate'},{name:'load',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},{name:'speed',defaultValue:0,minValue:0,maxValue:750,automationRate:'k-rate'},{name:'model',defaultValue:0,minValue:0,maxValue:6,automationRate:'k-rate'},{name:'shift',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},{name:'thrust',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},{name:'rain',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},{name:'turbine',defaultValue:0,minValue:0,maxValue:2,automationRate:'k-rate'},{name:'deep',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},{name:'boost',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'}];}
 constructor(){super();this.bEnv=0;this.phase=0;this.crank=0;this.cam=0;this.event=0;this.pulse=[0,0];this.body=[0,0];this.pipes=[new Float32Array(4096),new Float32Array(4096)];this.cursor=0;this.noise=1234567;this.air=0;this.last=[0,0];this.motorPhase=0;this.spool=0;this.tph=[0,0,0,0];this.tlp=0;this.tbp=0;this.sub=[0,0];this.sub2=[0,0];
  // Per-car engine profile from the game: firing pattern, pipes, tone and forced induction.
  this.cfg=null;this.cyc=0;this.ev=0;this.scPh=0;this.tSpool=0;this.tPh=0;this.bo=0;this.lastLoad=0;
  this.port.onmessage=e=>{this.cfg=e.data||null;this.ev=0;};}
 random(){this.noise=(Math.imul(this.noise,1664525)+1013904223)|0;return (this.noise>>>0)/2147483648-1;}
 process(inputs,outputs,p){const out=outputs[0];if(!out?.length)return true;const kind=Math.round(p.model[0]),v8=kind>=1&&kind<=3,v12=kind===6,cyl=v12?12:kind===4?4:v8?8:6,load=p.load[0],speed=p.speed[0],cut=p.shift[0]>.5,rpm=p.rpm[0],idle=Math.max(0,1-(rpm-900)/1300)*(1-load),sr=sampleRate;
  const pulseDecay=Math.exp(-1/(sr*(v12?.0007+load*.00045:.0018+load*.0012))),bodyDecay=Math.exp(-1/(sr*(v12?.006:.010)));
  for(let i=0;i<out[0].length;i++){
   this.cam=(this.cam+(v8?6.3:4.7)/sr)%1;const lope=kind===1?idle*(Math.sin(this.cam*6.283)*.085+Math.sin(this.cam*12.566)*.035):idle*Math.sin(this.cam*6.283)*.012;
   const cf=this.cfg&&kind!==5?this.cfg:null,rev=rpm*(1+(cf?cf.lope||0:1)*lope)*(cf?cf.pitch||1:1);this.motorPhase=(this.motorPhase+(130+rpm*.09+load*55)/sr)%1;this.crank=(this.crank+rev/60/sr)%1;
   if(cf){// four-stroke cycle (720 deg): fire each cylinder at its offset, into its bank
    this.cyc+=rev/120/sr;if(this.cyc>=1){this.cyc-=1;this.ev=0;}
    while(this.ev<cf.n&&this.cyc>=cf.offs[this.ev]){const b=cf.banks[this.ev],st=(cut?.14:1)*(.55+load*.6)*(1+(this.random())*.08)*(cf.amp?cf.amp[this.ev%cf.amp.length]:1);this.pulse[b]+=st;this.body[b]+=st*.35;this.ev++;}
   }else this.phase+=kind===5?0:rev/120*cyl/sr;
   if(!cf&&this.phase>=1){this.phase-=1;const index=this.event++%cyl,bank=v8?[0,1,1,0,1,0,0,1][index]:index%2,strength=(cut?.14:1)*(.58+load*.58)*(v8?([1,.72,.94,.82,.68,1,.86,.76][index]+lope*1.5):1);this.pulse[bank]+=strength;this.body[bank]+=strength*.35;}
   const noise=this.random();this.air+=.09*(noise-this.air);
   if(this.cfg){const cf0=this.cfg;if(cf0.sc)this.scPh=(this.scPh+rpm/60*(cf0.scRatio||9)/sr)%1;if(cf0.turbo){/* Turbo shaft speed follows exhaust flow (load x revs above the boost threshold), not the revs:
      no boost below ~28% of redline, light cruising keeps it slow even at high rpm, it spools faster the
      more exhaust there is (lag), coasts down on its own inertia when you lift, and the wastegate holds it
      at full speed so the whistle stops rising with the revs once on boost. A slow random drift keeps the
      pitch from tracking the tach exactly. */
      const red=cf0.red||7000,thr=red*.28,flow=Math.max(0,load-.08)*Math.min(1,Math.max(0,(rpm-thr)/(red*.42))),tgt=Math.min(1,flow*1.15);
      this.tSpool+=(tgt-this.tSpool)*(tgt>this.tSpool?.35+2.6*flow:.75)/sr;
      this.tDrift=(this.tDrift||0)+((this.random()-.5)*.6-(this.tDrift||0))*.6/sr;
      this.tPh=(this.tPh+(1400+this.tSpool*2600*(1+this.tDrift*.05))*(cf0.whistle||1)/sr)%1;/* whistle: per-car pitch scale (lower = more of a whir) *//* whistle tops out at 4.5 kHz (was 6 kHz): piercing above that */if(this.lastLoad>.6&&load<.2&&this.tSpool>.4)this.bo=Math.max(this.bo,this.tSpool);this.bo*=1-2.8/sr;}this.lastLoad=load;}const wind=this.air*(Math.min(.20,Math.pow(speed/300,1.7)*.035)+(p.rain?.[0]||0)*.045);const thrust=this.air*(p.thrust?.[0]||0)*.17;
   const whine=Math.sin(this.crank*6.283*(kind===4?12:v8?9:14))*load*(kind===4?.030:kind===1?.018:kind===3?.012:.007)*Math.min(1,rpm/3000);
   for(let ch=0;ch<out.length;ch++){
    const bank=ch%2;this.pulse[bank]*=pulseDecay;this.body[bank]*=bodyDecay;
    const raw=this.pulse[bank]*(.35+noise*.20)+this.body[bank]*.25+Math.sin(this.crank*6.283*(v12?6:v8?4:3)+bank*.30)*(.045+load*.025);
    const pipe=this.pipes[bank],d1=(this.cursor-(cf?cf.pipes[0]:v12?137:kind===2?310:kind===3?285:kind===4?103:v8?263:191)+4096)&4095,d2=(this.cursor-(cf?cf.pipes[1]:v12?229:kind===2?480:kind===3?410:kind===4?187:v8?421:337)+4096)&4095;
    const resonance=pipe[d1]*.32+pipe[d2]*.15;pipe[this.cursor]=Math.tanh(raw+resonance)*.88;
    this.last[bank]+=(cf?cf.lp:.23)*((raw+resonance)-this.last[bank]);
    const scream=v12?(Math.sin(this.crank*6.283*12+bank*.16)*.035+Math.sin(this.crank*6.283*18)*.016)*load*Math.min(1,rpm/8500):0;
    /* Forced induction is mixed in after the exhaust saturation (below) so it stays clearly audible.
       Supercharger: whine locked to rpm (fundamental + 2nd harmonic + a little airy whirr), louder under load.
       Turbo: whistle rising with spool, breathy spool air, blow-off hiss on lift, optional flutter chatter. */
    let fi=0;if(cf){
     if(cf.sc){const rev=Math.min(1,rpm/(cf.red||7000)),lv=cf.sc*(.25+load*.75)*(.35+.65*rev)*1.05;/* pulley-locked to rpm (scRatio), kept in the background */this.scAir=(this.scAir||0)+.25*(noise-(this.scAir||0));fi+=(Math.sin(this.scPh*6.283)+.42*Math.sin(this.scPh*12.566+.6)+.6*((noise-this.scAir)*.5))*lv;}
     if(cf.turbo){const sp=this.tSpool*this.tSpool;this.tAir=(this.tAir||0)+.35*(noise-(this.tAir||0));fi+=Math.sin(this.tPh*6.283)*cf.turbo*.03*sp+(noise-this.tAir)*cf.turbo*.02*sp*load+noise*this.bo*.085*cf.turbo;/* subtle: you have to listen for it */
      if(cf.flutter&&this.bo>.05){this.flPh=((this.flPh||0)+(17+this.bo*10)/sr)%1;fi+=(this.flPh<.35?noise:0)*this.bo*.11*cf.flutter;}}}
    const exhaust=this.last[bank]*(cf?cf.tone:v12?1.02:kind===3?.85:kind===4?.80:v8?1.12:.96)+(cf?0:whine)+noise*load*(cf?.004+.02*(cf.rasp||0):.007)+(cf?0:scream);
    const electric=(Math.sin(this.motorPhase*6.283+bank*.2)*.035+Math.sin(this.motorPhase*12.77)*.012)*load*Math.min(1,rpm/1800);
    out[ch][i]=(kind===5?electric:Math.tanh(exhaust*1.7)*.62)+Math.tanh(fi*1.4)*.75+wind*(bank?.94:1)+thrust;
    // 'deep': a big-displacement sub-bass layer, two one-pole low-passes (~90 Hz) of the exhaust.
    const dp=p.deep?.[0]||0;if(dp>0){const k=.0085;this.sub[ch]+=k*(exhaust-this.sub[ch]);this.sub2[ch]+=k*(this.sub[ch]-this.sub2[ch]);out[ch][i]=out[ch][i]*(1-.35*dp)+Math.tanh(this.sub2[ch]*4.5)*.85*dp;}
   }
   // Jet turbine (Batmobile): the spool lags the throttle like a real turbine. Tones are a
   // shaft whine with two slightly detuned partners (slow beating gives the eerie edge),
   // a compressor scream an octave and a fifth above, band-passed intake hiss and a low roar.
   const tb=p.turbine?.[0]||0;if(tb>0){
    const target=.18+.62*load+.2*(p.boost?.[0]||0);this.spool+=(target-this.spool)*(target>this.spool?.45:.25)/sr;
    const sp=this.spool,f=650+sp*sp*3900,fr=[f,f*1.0065,f*.9942,f*3.01];
    for(let k=0;k<4;k++)this.tph[k]=(this.tph[k]+fr[k]/sr)%1;
    const whine=(Math.sin(this.tph[0]*6.283)*.5+Math.sin(this.tph[1]*6.283)*.32+Math.sin(this.tph[2]*6.283)*.28)*(.025+.06*sp)+Math.sin(this.tph[3]*6.283)*.018*sp*sp;
    this.tlp+=.18*(noise-this.tlp);const hiss=(noise-this.tlp)*(.012+.05*sp*sp);this.tbp+=.02*(this.tlp-this.tbp);const roar=this.tbp*(.10+.30*sp);
    /* the turbine is only heard while boost is held: fades in over ~0.12 s, out over ~0.35 s; the spool keeps tracking underneath so the pitch is right when it comes in */
    const bst=p.boost?.[0]||0;this.bEnv+=(bst-this.bEnv)*(bst>this.bEnv?8:3)/sr;const jet=(whine*2.6+hiss*1.8+roar)*tb*this.bEnv;for(let ch=0;ch<out.length;ch++){out[ch][i]+=jet*(ch?1:.96);if(tb>1&&this.bEnv>1e-4){const x=out[ch][i];out[ch][i]=x+(Math.tanh(x*1.05)*.97-x)*this.bEnv;}}}
   this.cursor=(this.cursor+1)&4095;
  }return true;
 }
}
registerProcessor('slipstream-engine',SlipstreamEngine);
`;
let engineWorkletUrl=null;function ENGINE_WORKLET_URL(){if(!engineWorkletUrl)engineWorkletUrl=URL.createObjectURL(new Blob([ENGINE_WORKLET_SRC],{type:'application/javascript'}));return engineWorkletUrl;}
// Backup engine for browsers without AudioWorklet: two detuned oscillators that follow the revs.
function fallbackEngine(){
 const o1=audio.createOscillator(),o2=audio.createOscillator(),g=audio.createGain();o1.type='sawtooth';o2.type='square';g.gain.value=.08;o1.connect(g);o2.connect(g);o1.start();o2.start();
 const noop={setTargetAtTime(){},setValueAtTime(){}};
 const rpm={setTargetAtTime(v,t,c){const f=Math.max(25,v/60*3);o1.frequency.setTargetAtTime(f,t,c);o2.frequency.setTargetAtTime(f*.502,t,c);},setValueAtTime(){}};
 const load={setTargetAtTime(v,t,c){g.gain.setTargetAtTime(.05+v*.09,t,c);},setValueAtTime(){}};
 return {connect(n){g.connect(n);},parameters:{get:k=>k==='rpm'?rpm:k==='load'?load:noop}};
}
// Browsers keep audio paused until the player interacts; wake it on every tap or key press.
['pointerdown','keydown','touchend'].forEach(ev=>addEventListener(ev,()=>{if(volumeOn){if(!audio)initAudio();else if(audio.state!=='running')audio.resume().catch(()=>{});}},{capture:true}));
/* Engine profiles: each car's real layout drives the worklet. n cylinders fire once per
   720 deg at offs (fractions of the cycle) into exhaust bank banks[i]; pipes are resonator
   delays in samples, lp darkness (lower = deeper), tone level, rasp, sc = supercharger whine
   (scRatio lobes x pulley), turbo = whistle + blow-off, pitch scales the firing rate. */
const EV=n=>Array.from({length:n},(_,i)=>i/n),ALT=n=>Array.from({length:n},(_,i)=>i%2),CROSS=[0,1,1,0,1,0,0,1];
const ENGINES={
 porsche:{n:6,offs:EV(6),banks:ALT(6),pipes:[190,330],lp:.30,tone:.95,rasp:.15,turbo:.85,red:7200},              // 992 Turbo S: flat-six, twin turbo
 rennsport:{n:6,offs:EV(6),banks:ALT(6),pipes:[150,262],lp:.46,tone:1.05,rasp:.4,red:9000},                    // 911 RSR-style NA flat-six howl
 mustang:{n:8,offs:EV(8),banks:CROSS,pipes:[263,421],lp:.20,tone:1.12,rasp:.25,sc:.036,scRatio:9,red:7500,lope:1}, // GT500: supercharged cross-plane V8
 corvette:{n:8,offs:EV(8),banks:CROSS,pipes:[245,400],lp:.23,tone:1.08,rasp:.2,red:6600,lope:1},                // LT2 NA cross-plane V8
 c8r:{n:8,offs:EV(8),banks:ALT(8),pipes:[170,290],lp:.42,tone:1.02,rasp:.35,red:8500},                          // C8.R flat-plane race V8
 amg:{n:8,offs:EV(8),banks:CROSS,pipes:[285,455],lp:.19,tone:.95,rasp:.2,turbo:.85,red:7000,lope:.6},          // 4.0 twin-turbo V8 (hot vee)
 revuelto:{n:12,offs:EV(12),banks:ALT(12),pipes:[137,229],lp:.50,tone:1.0,rasp:.25,red:9500},                    // 6.5 NA V12
 gtr:{n:6,offs:EV(6),banks:ALT(6),pipes:[210,352],lp:.32,tone:.92,rasp:.15,turbo:.95,red:7100},                 // VR38DETT twin-turbo V6
 supra:{n:6,offs:EV(6),banks:[0,0,0,1,1,1],pipes:[230,236],lp:.35,tone:.92,rasp:.12,turbo:.8,red:7000},       // B58 turbo inline-six
 civic:{n:4,offs:EV(4),banks:ALT(4),pipes:[191,337],lp:.36,tone:.80,rasp:.15,turbo:.6,red:7000},                // K20C1 turbo inline-four
 rsq8:{n:8,offs:EV(8),banks:CROSS,pipes:[300,480],lp:.17,tone:.86,rasp:.12,turbo:.8,red:6800,lope:.5},
 g63:{n:8,offs:EV(8),banks:CROSS,pipes:[250,410],lp:.22,tone:1.15,rasp:.4,turbo:.7,red:6500,lope:.7},            // side-pipe crackle
  raptorTrax:{n:8,offs:EV(8),banks:CROSS,pipes:[370,580],lp:.14,tone:1.05,rasp:.38,red:6000,lope:1.4,pitch:.82}, // RaptorTrax: big supercharged V8, low and lumpy
 raptor:{n:8,offs:EV(8),banks:CROSS,pipes:[310,490],lp:.19,tone:1.1,rasp:.25,sc:.034,scRatio:9,red:7000,lope:1},  // Raptor R: supercharged 5.2 V8
 chiron:{n:16,offs:EV(16),banks:ALT(16),pipes:[160,282],lp:.26,tone:.9,rasp:.15,turbo:1.25,red:6700},              // W16 quad turbo
 jesko:{n:8,offs:EV(8),banks:ALT(8),pipes:[180,300],lp:.40,tone:1.0,rasp:.3,turbo:.38,whistle:.45,red:8500},                  // flat-plane twin-turbo V8
 zonda:{n:12,offs:EV(12),banks:ALT(12),pipes:[120,210],lp:.55,tone:1.1,rasp:.35,red:8000},                     // AMG 7.3 NA V12 scream
 miata:{n:4,offs:EV(4),banks:ALT(4),pipes:[200,352],lp:.33,tone:.78,rasp:.12,red:7500},                         // Skyactiv-G NA inline-four
 hellcat:{n:8,offs:EV(8),banks:CROSS,pipes:[280,460],lp:.19,tone:1.15,rasp:.3,sc:.05,scRatio:9,red:6500,lope:1}, // 2.4 L supercharger scream
 toretto:{n:8,offs:EV(8),banks:CROSS,pipes:[300,490],lp:.17,tone:1.2,rasp:.35,sc:.07,scRatio:4.2,red:6500,lope:1.8,pitch:.9}, // '70 Charger: 426 Hemi under a Roots blower (lower whine, big lope)
 miataLS:{n:8,offs:EV(8),banks:CROSS,pipes:[255,420],lp:.21,tone:1.05,rasp:.25,turbo:1.1,flutter:1,red:6800,lope:.6}, // LS V8 swap with big twin turbos
 batmobile:{n:8,offs:EV(8),banks:CROSS,pipes:[330,520],lp:.13,tone:1.25,rasp:.3,red:6500,lope:1.3,pitch:.68},   // The Batman: giant V8
 bat89:{n:8,offs:EV(8),banks:CROSS,pipes:[300,480],lp:.2,tone:.55,red:6000},                                    // engine under the turbine
 ninja:{n:4,offs:EV(4),banks:ALT(4),pipes:[110,182],lp:.50,tone:.9,rasp:.3,sc:.03,scRatio:9.5,red:14000},       // H2: supercharged inline-four
 panigale:{n:4,offs:[0,90/720,290/720,380/720],banks:[0,0,1,1],pipes:[120,200],lp:.46,tone:1.0,rasp:.35,red:16000}, // Desmosedici V4 'Big Bang' twin-pulse
 fatboy:{n:2,offs:[0,315/720],banks:[0,1],pipes:[360,560],lp:.16,tone:1.3,rasp:.25,red:5500,amp:[1.15,1]},     // 45-degree V-twin potato-potato
 vespa:{n:1,offs:[0],banks:[0],pipes:[180,300],lp:.38,tone:.8,rasp:.3,red:8500}                                // 310 cc single
};
function engineProfile(){const se=specialEdition();if(model==='porsche'&&se)return ENGINES.rennsport;if(model==='hellcat'&&se)return ENGINES.toretto;if(model==='raptor'&&se)return ENGINES.raptorTrax;if(model==='miata'&&se)return ENGINES.miataLS;if(model==='corvette'&&se)return ENGINES.c8r;if(model==='batmobile'&&se)return ENGINES.bat89;return ENGINES[model]||null;}
let engineProfileSent=null;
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
   audioLoading=(audio.audioWorklet?audio.audioWorklet.addModule('data:application/javascript;base64,'+btoa(ENGINE_WORKLET_SRC)).catch(()=>audio.audioWorklet.addModule(ENGINE_WORKLET_URL())):Promise.reject()).then(()=>{engine=new AudioWorkletNode(audio,'slipstream-engine',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]});engineProfileSent=undefined;engine.connect(high);updateAudio();}).catch(()=>{engine=fallbackEngine();engine.connect(high);updateAudio();});
  }
  if(audio.state==='suspended')audio.resume();updateAudio();
 }catch{volumeOn=false;}
}
function updateAudio(){updateMusic();
 if(!volumeOn||!audio||!engine)return;const t=audio.currentTime;
 {const pf=engineProfile();if(pf!==engineProfileSent){engineProfileSent=pf;engine.port.postMessage(pf);}}engine.parameters.get('rpm').setTargetAtTime(engineRPM,t,.035);/* the 2022 Batmobile's giant V8 fires slower and deeper */engine.parameters.get('load').setTargetAtTime(throttle,t,.045);engine.parameters.get('speed').setTargetAtTime(speed,t,.06);engine.parameters.get('model').setValueAtTime(currentCar().sound,t);engine.parameters.get('shift').setValueAtTime(shiftTime>0?1:0,t);
 engine.parameters.get('rain').setValueAtTime(atmosphere().wet,t);{const tp=engine.parameters.get('turbine'),bp=engine.parameters.get('boost');if(tp)tp.setValueAtTime(model==='batmobile'?(specialEdition()?1:1.8):0,t);const dpp=engine.parameters.get('deep');if(dpp)dpp.setValueAtTime((model==='batmobile'&&!specialEdition())||(model==='raptor'&&specialEdition())?1:0,t);if(bp)bp.setValueAtTime(boosting?1:0,t);}engine.parameters.get('thrust').setValueAtTime(isRoadster()&&(boosting||liftJets||turnJets)?1:0,t);filter.frequency.setTargetAtTime(isBike()?4200+throttle*5000:1100+throttle*3000+engineRPM*.12,t,.08);engineGain.gain.setTargetAtTime((mode==='playing'?.65:mode==='lobby'?.45:0)*vol.engine,t,.06);
}
function silenceEngine(){if(audio&&engineGain)engineGain.gain.setTargetAtTime(0,audio.currentTime,.06);}
/* Plow impact: a deep body thud, a burst of crunching metal (filtered noise) and a short metallic clang;
   louder and longer the harder the hit. */
/* Volume sliders (Settings): engine, effects, music; 0..1, saved. */
const vol={engine:1,fx:1,music:1};try{const v=JSON.parse(localStorage.getItem('tokyo-slipstream-volume')||'{}');for(const k of ['engine','fx','music'])if(Number.isFinite(v[k]))vol[k]=clamp(v[k],0,1);}catch{}
function syncVolumeUI(){for(const [k,id] of [['engine','volEngine'],['fx','volFx'],['music','volMusic']]){const el=$(id);if(!el)continue;el.value=String(Math.round(vol[k]*100));el.style.setProperty('--range-fill',(vol[k]*100)+'%');const o=$(id+'Value');if(o)o.textContent=vol[k]<=0?'OFF':Math.round(vol[k]*100)+'%';}}
for(const [k,id] of [['engine','volEngine'],['fx','volFx'],['music','volMusic']]){const el=$(id);if(el)el.addEventListener('input',()=>{vol[k]=clamp(Number(el.value)/100,0,1);try{localStorage.setItem('tokyo-slipstream-volume',JSON.stringify(vol));}catch{}syncVolumeUI();try{updateAudio();}catch{}});}
syncVolumeUI();
let crunchNoise=null;
function plowSound(hard=.5){if(!volumeOn||!audio)return;try{const t=audio.currentTime,out=audio.createGain();out.gain.value=(.55+.45*hard)*vol.fx;out.connect(masterGain||audio.destination);
 if(!crunchNoise){crunchNoise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);const d=crunchNoise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(Math.random()<.08?1:.45);}
 const env=(g,peak,dec,att=.004)=>{g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+att);g.gain.exponentialRampToValueAtTime(.0001,t+att+dec);};
 {const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.setValueAtTime(110,t);o.frequency.exponentialRampToValueAtTime(38,t+.25);env(g,.9,.32);o.connect(g);g.connect(out);o.start(t);o.stop(t+.4);}
 for(const [f,q,pk,dec] of [[700,.8,.7,.28+.25*hard],[2600,1.2,.35,.18+.2*hard]]){const n=audio.createBufferSource(),bp=audio.createBiquadFilter(),g=audio.createGain();n.buffer=crunchNoise;bp.type='bandpass';bp.frequency.value=f;bp.Q.value=q;env(g,pk,dec,.002);n.connect(bp);bp.connect(g);g.connect(out);n.start(t,Math.random()*.5);n.stop(t+dec+.05);}
 for(const f of [430,617,893]){const o=audio.createOscillator(),g=audio.createGain();o.type='square';o.frequency.value=f*(1+Math.random()*.03);env(g,.05,.12+.1*hard,.001);const lp=audio.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2400;o.connect(lp);lp.connect(g);g.connect(out);o.start(t);o.stop(t+.3);}
}catch{}}
function tone(freq,duration,gain=.04,type='sine'){if(!volumeOn||!audio||vol.fx<=0)return;gain*=vol.fx;const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,audio.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(30,freq*.6),audio.currentTime+duration);g.gain.setValueAtTime(gain,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(g);g.connect(masterGain||audio.destination);o.start();o.stop(audio.currentTime+duration);}
function syncSoundButtons(){
 const label=volumeOn?'Turn sound off':'Turn sound on',icon=volumeOn?'<path d="M11 5 6 9H3v6h3l5 4zM15 8c2 2 2 6 0 8m3-11c4 4 4 10 0 14"/>':'<path d="M11 5 6 9H3v6h3l5 4zM16 9l5 6m0-6-5 6"/>';
 for(const id of ['soundBtn','gameSoundBtn']){$(id).classList.toggle('on',volumeOn);$(id).setAttribute('aria-label',label);$(id).setAttribute('aria-pressed',String(volumeOn));}
 $('soundIcon').innerHTML=icon;$('gameSoundIcon').innerHTML=icon;
}
function toggleSound(){soundChosen=true;volumeOn=!volumeOn;syncSoundButtons();if(masterGain&&audio){const g=masterGain.gain;g.cancelScheduledValues(audio.currentTime);g.setValueAtTime(g.value,audio.currentTime);g.linearRampToValueAtTime(volumeOn?1:0,audio.currentTime+.015);}if(volumeOn)initAudio();else silenceEngine();}
shell.tabIndex=-1;$('skipCrash').onclick=()=>{if(mode==='crashing')finish(true);};$('startBtn').onclick=start;$('retryBtn').onclick=start;$('garageBtn').onclick=garage;$('garageFullscreenBtn').onclick=garage;$('pauseBtn').onclick=pause;$('resumeBtn').onclick=resume;$('exitBtn').onclick=()=>{$('pauseModal').hidden=true;finish(false);};$('helpBtn').onclick=openHelp;$('gotIt').onclick=closeHelp;$('closeHelp').onclick=closeHelp;$('soundBtn').onclick=toggleSound;$('skipTrackBtn').onclick=()=>{if(!volumeOn)toggleSound();if(!musicOn)toggleMusic();skipMusicTrack();};$('nowPlaying').onclick=skipMusicTrack;addEventListener('keydown',e=>{if(e.code==='BracketRight')skipMusicTrack();});$('gameSoundBtn').onclick=toggleSound;$('driveTab').onclick=()=>{if(!$('helpModal').hidden)closeHelp();};
const garageSettings=$('garageSettings'),garagePlaceholder=document.createComment('garage settings position');garageSettings.before(garagePlaceholder);
document.addEventListener('fullscreenchange',()=>{if(document.fullscreenElement===shell){shell.append(garageSettings);shell.classList.add('has-fullscreen-garage');}else{garagePlaceholder.after(garageSettings);shell.classList.remove('has-fullscreen-garage');}});
$('gameFullscreenBtn').onclick=$('fullscreenBtn').onclick=async()=>{try{if(!document.fullscreenElement)await shell.requestFullscreen();else await document.exitFullscreen();}catch{announce('FULLSCREEN UNAVAILABLE','YOUR BROWSER MAY RESTRICT FULLSCREEN');}};
$('speedSlider').addEventListener('input',()=>{speedPct=clamp(Number($('speedSlider').value),50,150);syncTuning();saveTuning();});
$('routeSelect').addEventListener('change',()=>selectRoute($('routeSelect').value));
$('modeSelect').addEventListener('change',()=>{gameMode=$('modeSelect').value;try{localStorage.setItem('tokyo-slipstream-mode',gameMode);}catch{}syncTuning();});
$('trackSelect').addEventListener('change',()=>{selectedTrack=$('trackSelect').value;try{localStorage.setItem('tokyo-slipstream-track',selectedTrack);}catch{}syncTuning();});
function setTrafficDensity(value){const before=trafficDensity;trafficDensity=clamp(value,0,100);if(trafficDensity===0)traffic=[];else if(mode==='lobby')seedTraffic(true);else if(trafficDensity<before){const keep=Math.max(1,Math.round(trafficDensity*.18+1));const far=traffic.filter(t=>t.z>2100).sort((a,b)=>a.z-b.z);const remove=new Set(far.slice(Math.max(0,keep-traffic.filter(t=>t.z>=180&&t.z<=2100).length)));traffic=traffic.filter(t=>!remove.has(t));}spawnClock=Math.min(spawnClock,.2);syncTuning();saveTuning();}
 $('trafficSlider').addEventListener('input',()=>setTrafficDensity(Number($('trafficSlider').value)));
$('steeringSlider').addEventListener('input',()=>{steeringSensitivity=sensFromS(clamp(Number($('steeringSlider').value),-1,1));syncTuning();saveTuning();});$('brakeSlider').addEventListener('input',()=>{brakeForce=clamp(Number($('brakeSlider').value),.4,2.5);syncTuning();saveTuning();});document.querySelectorAll('[data-easy-steer]').forEach(b=>b.addEventListener('click',()=>{easySteer=b.dataset.easySteer==='1';easyLatVel=0;syncTuning();saveTuning();}));$('renderDistSlider').addEventListener('input',()=>{renderDist=clamp(Number($('renderDistSlider').value),.4,1.5);syncTuning();saveTuning();});$('steerRampSlider').addEventListener('input',()=>{steerRamp=rampFromS(clamp(Number($('steerRampSlider').value),-1,1));syncTuning();saveTuning();});document.querySelectorAll('[data-gfx]').forEach(b=>b.onclick=()=>{gfxSetting=b.dataset.gfx;applyGraphics();syncTuning();saveTuning();});
(()=>{const btn=document.querySelector('[data-model="batmobile"]');if(btn)btn.hidden=!batUnlocked;let buf='';
 addEventListener('keydown',e=>{if(batUnlocked||e.target instanceof HTMLInputElement||e.key.length!==1)return;buf=(buf+e.key.toLowerCase()).slice(-9);if(buf==='batbatbat'){batUnlocked=true;if(btn)btn.hidden=false;announce('BATMOBILE UNLOCKED','',2);}});})();
/* Developer mode: type "dev" five times for the password prompt. Only a SHA-256 hash of the
   password is stored. Unlocks per page load: custom values for every setting and the score.
   Dev values are not saved; a reload returns to the saved settings. */
(()=>{
 const DEV_HASH='531d0717cf3012e092c4c6258004f677cae3fa5b80483dd849f33bf94d581d49';
 function sha256Fallback(str){const K=[],H=[];let n=2,c=0;const fr=x=>(x-Math.floor(x))*4294967296|0;while(c<64){let p=true;for(let f=2;f*f<=n;f++)if(n%f===0){p=false;break;}if(p){if(c<8)H[c]=fr(Math.pow(n,1/2));K[c++]=fr(Math.pow(n,1/3));}n++;}
  const b=new TextEncoder().encode(str),l=b.length,m=new Uint8Array(((l+9+63)>>6)<<6);m.set(b);m[l]=128;const dv=new DataView(m.buffer);dv.setUint32(m.length-4,l*8);dv.setUint32(m.length-8,Math.floor(l*8/4294967296));
  const r=(x,k)=>x>>>k|x<<(32-k),w=new Array(64);for(let o=0;o<m.length;o+=64){for(let i=0;i<16;i++)w[i]=dv.getUint32(o+i*4);for(let i=16;i<64;i++){const a=w[i-15],d=w[i-2];w[i]=(w[i-16]+(r(a,7)^r(a,18)^a>>>3)+w[i-7]+(r(d,17)^r(d,19)^d>>>10))|0;}
   let [A,B,C,D,E,F,G,Hh]=H;for(let i=0;i<64;i++){const t1=(Hh+(r(E,6)^r(E,11)^r(E,25))+((E&F)^(~E&G))+K[i]+w[i])|0,t2=((r(A,2)^r(A,13)^r(A,22))+((A&B)^(A&C)^(B&C)))|0;Hh=G;G=F;F=E;E=(D+t1)|0;D=C;C=B;B=A;A=(t1+t2)|0;}
   H[0]=(H[0]+A)|0;H[1]=(H[1]+B)|0;H[2]=(H[2]+C)|0;H[3]=(H[3]+D)|0;H[4]=(H[4]+E)|0;H[5]=(H[5]+F)|0;H[6]=(H[6]+G)|0;H[7]=(H[7]+Hh)|0;}
  return H.map(x=>(x>>>0).toString(16).padStart(8,'0')).join('');}
 async function sha256(str){try{if(crypto?.subtle){const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(str));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,'0')).join('');}}catch{}return sha256Fallback(str);}
 let devUnlocked=false,buf='';const css='position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;background:#05061099;font:13px/1.4 var(--font,system-ui),system-ui,sans-serif;color:#ebe6dc';
 const box=(title)=>{const ov=document.createElement('div');ov.style.cssText=css;ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label',title);
  const p=document.createElement('div');p.style.cssText='background:#0c0f20;border:1px solid #3d4892;border-radius:6px;padding:20px 22px;width:min(440px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;box-shadow:0 20px 60px #000a';
  p.innerHTML=`<div style="font:800 italic 16px var(--display,system-ui);letter-spacing:1.6px;color:#ff9d6c;margin-bottom:12px">${title}</div>`;ov.appendChild(p);
  /* typing here must not drive the car or trigger shortcuts */ov.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')ov.remove();});ov.addEventListener('keyup',e=>e.stopPropagation());ov.addEventListener('click',e=>{if(e.target===ov)ov.remove();});
  document.body.appendChild(ov);return p;};
 const inputCss='width:100%;box-sizing:border-box;background:#141934;color:#fff;border:1px solid #373f70;border-radius:3px;padding:8px;font:600 13px ui-monospace,monospace';
 const btnCss='background:#ff9d6c;color:#120c08;border:0;border-radius:3px;padding:9px 14px;font:800 11px var(--font,system-ui);letter-spacing:1.4px;cursor:pointer';
 function passwordPrompt(){if(['playing'].includes(mode))try{pause();}catch{}
  const p=box('DEVELOPER MODE');p.insertAdjacentHTML('beforeend',`<label style="display:block;font-size:10px;letter-spacing:1.5px;color:#858dbf;margin-bottom:6px">PASSWORD</label><input type="password" autocomplete="off" style="${inputCss}"><div class="dev-msg" style="min-height:18px;margin:8px 0;color:#ff6b6b;font-size:11px"></div><button style="${btnCss}">UNLOCK</button>`);
  const inp=p.querySelector('input'),msg=p.querySelector('.dev-msg'),go=async()=>{const ok=(await sha256(inp.value))===DEV_HASH;if(!ok){msg.textContent='Wrong password.';inp.select();return;}devUnlocked=true;perfOn=true;p.parentNode.remove();announce('DEVELOPER MODE','',1.6);devPanel();};
  p.querySelector('button').onclick=go;inp.addEventListener('keydown',e=>{if(e.key==='Enter')go();});setTimeout(()=>inp.focus(),0);}
 function devPanel(){if(['playing'].includes(mode))try{pause();}catch{}
  const c=currentCar(),fields=[
   ['score','Score (this run)',()=>Math.floor(score),v=>{score=v;}],
   ['best','Personal best',()=>best,v=>{best=Math.max(0,Math.floor(v));try{localStorage.setItem('tokyo-slipstream-best',String(best));}catch{}$('best').textContent=String(best).padStart(6,'0');}],
   ['topkmh',`Top speed, km/h (stock ${c.stockTop})`,()=>topSpeed,v=>{speedPct=Math.max(1,v)/c.stockTop*100;}],
   ['speed','Current speed, km/h (in a run)',()=>Math.round(speed),v=>{speed=Math.max(0,v);}],
   ['traffic','Traffic density, % (0–100)',()=>trafficDensity,v=>setTrafficDensity(v)],
   ['sens','Steering sensitivity, × (1 = default)',()=>+(steeringSensitivity/10).toFixed(3),v=>{steeringSensitivity=Math.max(.01,v)*10;}],
   ['ramp','Steering ramp-up (−3 = default, lower = snappier)',()=>steerRamp,v=>{steerRamp=v;}],
   ['brake','Brake force, × (1 = stock)',()=>brakeForce,v=>{brakeForce=Math.max(0,v);}],
   ['dist','Render distance, × (1 = stock)',()=>renderDist,v=>{renderDist=clamp(v,.1,4);}],
   ['boost','Boost meter, % (in a run)',()=>Math.round(boost),v=>{boost=clamp(v,0,100);}]];
  const p=box('DEVELOPER MODE');p.insertAdjacentHTML('beforeend','<div style="font-size:11px;color:#858dbf;margin:-4px 0 12px">Custom values for this session. Reloading the page returns to your saved settings (the personal best is kept).</div>');
  for(const [id,label,get] of fields)p.insertAdjacentHTML('beforeend',`<label style="display:block;margin-bottom:10px"><span style="display:block;font-size:10px;letter-spacing:1.2px;color:#858dbf;margin-bottom:4px">${label.toUpperCase()}</span><input data-dev="${id}" type="number" step="any" value="${get()}" style="${inputCss}"></label>`);
  const hb=k=>`<button data-devhide="${k}" style="${btnCss};padding:7px 9px;font-size:9px;letter-spacing:1px;${devOpt.hide[k]?'':'background:#222849;color:#ebe6dc'}">${devOpt.hide[k]?'HIDDEN: ':''}${k.toUpperCase()}</button>`;
  const tg=(k,l)=>`<button data-devtoggle="${k}" style="${btnCss};flex:1;padding:9px 6px;letter-spacing:1px;${devOpt[k]?'':'background:#222849;color:#ebe6dc'}">${l}: ${devOpt[k]?'ON':'OFF'}</button>`;
  p.insertAdjacentHTML('beforeend',`<label style="display:block;width:260px;max-width:100%;margin-bottom:12px"><span style="display:flex;justify-content:space-between;font-size:10px;letter-spacing:1.2px;color:#858dbf;margin-bottom:4px"><span>ACCELERATION, × (1 = STOCK)</span><b class="dev-accel-v" style="color:#ff9d6c;margin-left:auto">${devOpt.accel.toFixed(2)}×</b></span><input class="dev-accel" type="range" min="0.1" max="5" step="0.05" value="${devOpt.accel}" style="width:100%;accent-color:#ff9d6c"></label><div style="display:flex;gap:10px;margin-bottom:12px">${tg('noclip','NO-CLIP')}${tg('autosteer','AUTOSTEER')}${tg('roadlock','ROAD LOCK')}</div><div style="font-size:10px;color:#6a72a8;margin:-4px 0 12px;line-height:1.5">Road lock keeps the car pointed along the road through bends. Autosteer drives by itself (steering, throttle, boost, brakes); A/D, W and S still take over.</div><div style="font-size:10px;letter-spacing:1.2px;color:#858dbf;margin:0 0 6px">HIDE A LAYER (FIND WHAT LAGS: DRIVE A TURN, HIDE ONE, WATCH THE FPS)</div><div class="dev-hide" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">${Object.keys(devOpt.hide).map(hb).join('')}</div>`);
  {const r=p.querySelector('.dev-accel'),o=p.querySelector('.dev-accel-v');r.addEventListener('input',()=>{devOpt.accel=clamp(Number(r.value),.1,5);o.textContent=devOpt.accel.toFixed(2)+'×';});}
  p.addEventListener('click',e=>{const h=e.target.closest('[data-devhide]');if(h){const k=h.dataset.devhide;devOpt.hide[k]=!devOpt.hide[k];h.outerHTML=hb(k);return;}});
  p.addEventListener('click',e=>{const b=e.target.closest('[data-devtoggle]');if(!b)return;const k=b.dataset.devtoggle,l={noclip:'NO-CLIP',autosteer:'AUTOSTEER',roadlock:'ROAD LOCK'}[k];devOpt[k]=!devOpt[k];if(k==='autosteer'){autoLane=null;autoGas=true;autoBrake=false;autoBoost=false;}b.outerHTML=tg(k,l);announce(`${l} ${devOpt[k]?'ON':'OFF'}`,'',1);});
  p.insertAdjacentHTML('beforeend',`<div style="display:flex;gap:10px;margin-top:6px"><button class="dev-apply" style="${btnCss}">APPLY</button><button class="dev-close" style="${btnCss};background:#222849;color:#ebe6dc">CLOSE</button></div><div style="font-size:10px;color:#6a72a8;margin-top:10px">Type "dev" five times again to reopen.</div>`);
  const apply=()=>{for(const [id,,get,set] of fields){const el=p.querySelector(`[data-dev="${id}"]`),v=Number(el.value);if(el.value.trim()===''||!Number.isFinite(v)||v===get())continue;set(v);}syncTuning();try{updateMenuSummaries();updateHud();}catch{}announce('DEV VALUES APPLIED','',1.2);};
  p.querySelector('.dev-apply').onclick=apply;p.querySelector('.dev-close').onclick=()=>p.parentNode.remove();p.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT')apply();});}
 addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.key.length!==1)return;buf=(buf+e.key.toLowerCase()).slice(-15);if(buf==='devdevdevdevdev'){buf='';devUnlocked?devPanel():passwordPrompt();}});
})();
document.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>{if(['playing','paused','crashing'].includes(mode))return;model=b.dataset.model;resetDriveEffects();rocketAltitude=0;liftJets=false;turnJets=0;roadsterRoll=0;rocketStrafe=0;attachment='';engineRPM=currentCar().idle;gearIndex=0;try{localStorage.setItem('tokyo-slipstream-model',model);}catch{}syncTuning();});
document.querySelectorAll('[data-camera]').forEach(b=>b.onclick=()=>setCamera(b.dataset.camera));
document.querySelectorAll('[data-drive-side]').forEach(b=>b.onclick=()=>{driveSide=b.dataset.driveSide;syncTuning();saveTuning();if(mode==='playing')shell.focus({preventScroll:true});});
if($('musicBtn')){$('musicBtn').onclick=toggleMusic;$('musicBtn').classList.toggle('muted',!musicOn);}
document.querySelectorAll('[data-units]').forEach(b=>b.onclick=()=>setUnits(b.dataset.units));
$('easySetup').onclick=()=>{/* back to stock: everything in Tuning */speedPct=100;steeringSensitivity=10;steerRamp=-3;brakeForce=1;syncTuning();saveTuning();if(mode==='playing')shell.focus({preventScroll:true});};
document.querySelectorAll('.swatch').forEach(b=>b.onclick=()=>{if(['playing','paused','crashing'].includes(mode))return;
 // "Special" swatch selects the vehicle's special edition; any colour swatch returns to standard paint.
 if(b.dataset.color==='special'){if(!VehicleModels.editions[model])return;vehicleEditions[model]='special';}
 else{paint=b.dataset.color;vehicleEditions[model]='standard';try{localStorage.setItem('tokyo-slipstream-paint',paint);}catch{}}
 try{localStorage.setItem('tokyo-slipstream-editions',JSON.stringify(vehicleEditions));}catch{}syncSwatches();syncTuning();});
document.querySelectorAll('[data-helmet]').forEach(b=>b.onclick=()=>{if(['playing','paused','crashing'].includes(mode))return;helmetPaint=b.dataset.helmet;document.querySelectorAll('[data-helmet]').forEach(e=>{e.classList.toggle('selected',e===b);e.setAttribute('aria-pressed',String(e===b));});try{localStorage.setItem('tokyo-slipstream-helmet',helmetPaint);}catch{}});
// Phones: drag across the upper part of the view in first person to look around; it springs back on release.
{let dragId=null,dragX=0;
 canvas.addEventListener('pointerdown',e=>{if(mode!=='playing'||activeView()!=='cockpit')return;const r=canvas.getBoundingClientRect();if(e.clientY-r.top>r.height*.62)return;dragId=e.pointerId;dragX=e.clientX;canvas.setPointerCapture(e.pointerId);e.preventDefault();});
 canvas.addEventListener('pointermove',e=>{if(e.pointerId!==dragId)return;const r=canvas.getBoundingClientRect();lookDrag=clamp((e.clientX-dragX)/(r.width*.35),-1,1);e.preventDefault();});
 const end=e=>{if(e.pointerId!==dragId)return;dragId=null;lookDrag=0;};canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',()=>{dragId=null;lookDrag=0;});}
document.querySelectorAll('[data-key]').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);if(mode==='playing'||(mode==='lobby'&&b.dataset.key==='KeyW'&&$('helpModal').hidden)){keys.add(b.dataset.key);analogTouchKeys.add(b.dataset.key);if(mode==='lobby')wakeGarageAudio();}});const clear=e=>{e.preventDefault();keys.delete(b.dataset.key);analogTouchKeys.delete(b.dataset.key);};b.addEventListener('pointerup',clear);b.addEventListener('pointercancel',clear);b.addEventListener('lostpointercapture',()=>{keys.delete(b.dataset.key);analogTouchKeys.delete(b.dataset.key);});});
 $('weatherSelect').addEventListener('change',()=>{weather=$('weatherSelect').value;try{localStorage.setItem('tokyo-slipstream-weather',weather);}catch{}buildSky();syncTuning();});
$('aeroSelect').addEventListener('change',()=>{aeroMode=$('aeroSelect').value;try{localStorage.setItem('tokyo-slipstream-aero',aeroMode);}catch{}syncTuning();});
const gameKeys=['KeyJ','KeyK','KeyQ','KeyE','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','ShiftLeft','ShiftRight','KeyW','KeyA','KeyS','KeyD'];
window.addEventListener('keydown',e=>{
 if(e.code==='Escape'&&document.fullscreenElement){e.preventDefault();document.exitFullscreen();return;}
 if(e.code==='KeyM'){e.preventDefault();if(!e.repeat)toggleSound();return;}
 if(e.code==='KeyL'&&model==='miata'&&!(e.target instanceof HTMLInputElement)){e.preventDefault();if(!e.repeat)popupLights=!popupLights;return;}
 const form=e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement;if(form&&e.code!=='Escape'){if(e.target.type==='range'&&mode==='playing'&&['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','Space','KeyC','KeyP'].includes(e.code))shell.focus({preventScroll:true});else return;}
 if(gameKeys.includes(e.code)&&mode==='playing'){e.preventDefault();keys.add(e.code);}
 if(mode==='lobby'&&$('helpModal').hidden&&['KeyW','ArrowUp'].includes(e.code)){e.preventDefault();keys.add(e.code);if(!e.repeat)wakeGarageAudio();}
 if(e.repeat)return;
 if(mode==='crashing'){if(['Enter','Escape','KeyP'].includes(e.code)){e.preventDefault();finish(true);}return;}
 if(e.code==='KeyT'&&isRoadster()){e.preventDefault();aeroMode=['road','grip','drag'][(['road','grip','drag'].indexOf(aeroMode)+1)%3];syncTuning();}
 if(e.code==='KeyP'||e.code==='Escape'){e.preventDefault();if(!$('helpModal').hidden)closeHelp();else pause();}
 if(e.code==='KeyN'){e.preventDefault();toggleMusic();}
 if(e.code==='KeyF'){e.preventDefault();setFps(!fpsOn);}
 if(e.code==='KeyU'){e.preventDefault();setUnits(units==='mph'?'kmh':'mph');announce(units==='mph'?'MILES PER HOUR':'KILOMETRES PER HOUR','PRESS U TO SWITCH',1.2);}
 if(e.code==='KeyC'){e.preventDefault();setCamera(CAMERA_VIEWS[(CAMERA_VIEWS.indexOf(camera)+1)%CAMERA_VIEWS.length]);}
 if(e.code==='Enter'&&!['BUTTON','A'].includes(e.target.tagName)){if(mode==='lobby'||mode==='crashed')start();else if(mode==='paused'&&$('helpModal').hidden)resume();}
});window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();analogTouchKeys.clear();if(mode==='playing')pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();analogTouchKeys.clear();if(mode==='playing')pause();}});
// Keep keyboard focus inside dialogs and let every action work with Enter.
document.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const modal=[...document.querySelectorAll('.modal-shade')].find(x=>!x.hidden);if(!modal)return;const items=[...modal.querySelectorAll('button:not(:disabled)')];if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus();}});
function updateClock(){try{$('tokyoTime').textContent=new Intl.DateTimeFormat('en-GB',{timeZone:routeSettings().timeZone,hour:'2-digit',minute:'2-digit'}).format(new Date());}catch{}}
new ResizeObserver(resize).observe(canvas);document.addEventListener('fullscreenchange',()=>requestAnimationFrame(resize));applyGraphics();window.__slipWarp=(d,x,v)=>{world=d;if(x!=null){playerX=x;cameraX=x;carHeading=0;}if(v!=null)speed=v;};window.__slipSpawn=(z,x,v,type)=>{const t=makeTraffic(z,1);t.x=t.targetX=x;t.speed=t.cruiseSpeed=v;t.changeIn=99;if(type){const e=EXOTIC_TRAFFIC.find(e=>e.type===type);t.type=type;t.exotic=true;t.color=e.colors[0];t.length=Math.round((CARS[EXOTIC_MODEL[type]]?.length||e.length)*EXOTIC_SCALE);}traffic.push(t);return traffic.length;};window.__slipTrafficN=()=>traffic.length;window.__slipTraffic=()=>traffic.map(t=>({z:t.z,x:t.x,len:t.length||440,w:trafficBodyWidth(t),police:!!t.police,knocked:!!t.knocked,roll:t.roll||0}));window.__slipCrash=()=>crash(null,1,8);window.__slipExit=()=>({ev:exitEvents.map(e=>({world:e.world,side:e.side,dest:e.destination,idx:e.index,loop:!!e.loop,turn:!!e.turn,lead:exitLead(e),span:exitSpan(e)})),et:exitTransition?(()=>{const e=exitTransition,sp=exitSpan(e),t=clamp((world+playerFront()-(e.world-exitLead(e)))/sp,0,1),tc=clamp(t-VEHICLE.playerLength*.5/sp,0,1),lw=exitLaneWidths(e,tc);return {side:e.side,loop:!!e.loop,turn:!!e.turn,t,tgt:exitRampLateral(e,tc)+e.side*(lw.outer-lw.inner)*.5};})():null,playerX,world,route:activeRoute,intent:exitSteeringIntent});window.__slipDebug=()=>({mbTurn,autoLane,autoGas,autoBrake,roadsterRoll,rocketStrafe,crashBodies:crashScene?crashScene.bodies.map(b=>[+b.roll.toFixed(2),+b.pitch.toFixed(2),+(b.rest||0).toFixed(2),+b.y.toFixed(2)]):null,wheelie:wheelieAngle,work:frameWorkMs,slope:roadAt(world+playerFront()).slope,bikePitch,lean:bikeLeanAngle,roll:viewRollS,steering,boost,boosting,carHeading,yawRate,steerAngle,tunnelLayer,attachment,rocketAltitude,world,gfxQ,DPR,playerX,speed,steeringSensitivity,mode,lod:window.VehicleModels&&VehicleModels.lodScale});resetRoad();syncTuning();seedTraffic(true);updateClock();setInterval(updateClock,60000);
/* Frame-rate readout (F key): fps, average and worst frame time, graphics level. */
let fpsOn=false;try{fpsOn=localStorage.getItem('tokyo-slipstream-fps')==='1'}catch{}
const fpsBox=document.createElement('div');fpsBox.id='fpsBox';fpsBox.hidden=!fpsOn;fpsBox.style.cssText='position:absolute;top:4px;left:34%;z-index:8;font:10px/1.3 ui-monospace,monospace;color:#d8ffe0;background:#0008;padding:2px 7px;border-radius:3px;pointer-events:none;white-space:nowrap;letter-spacing:.3px';($('gameShell')||document.body).appendChild(fpsBox);/* inside the game so it also shows in fullscreen; a slim line on the top edge */
function setFps(on){fpsOn=on;try{localStorage.setItem('tokyo-slipstream-fps',on?'1':'0')}catch{}fpsBox.hidden=!on;document.querySelectorAll('[data-fps]').forEach(b=>{const sel=(b.dataset.fps==='1')===on;b.classList.toggle('selected',sel);b.setAttribute('aria-pressed',String(sel));});}
document.querySelectorAll('[data-fps]').forEach(b=>b.addEventListener('click',()=>setFps(b.dataset.fps==='1')));setFps(fpsOn);
let fpsN=0,fpsSum=0,fpsMax=0,fpsT=performance.now();
/* Dev-only stage timings (shown on the FPS line once developer mode is unlocked): where each frame's
   drawing time goes, so a slowdown on a real machine can be pinned to sky, road/ground, scenery, cars or blur. */
let perfOn=false,perfT=0;const perfAcc={sky:0,road:0,build:0,scenery:0,cars:0,blur:0,hud:0};
function perfMark(k){if(!perfOn)return;const n=performance.now();perfAcc[k]+=n-perfT;perfT=n;}
function fpsTick(now,fdt){if(!fpsOn)return;fpsN++;fpsSum+=fdt;fpsMax=Math.max(fpsMax,fdt);if(now-fpsT>=500){fpsBox.textContent=`${Math.round(fpsN*1000/(now-fpsT))} fps · ${(fpsSum/fpsN).toFixed(1)} ms avg · ${fpsMax.toFixed(0)} ms worst · ${['LOW','MED','HIGH'][gfxQ]}${gfxSetting==='auto'?' auto':''}`+(perfOn?'\n'+Object.entries(perfAcc).map(([k,v])=>k+' '+(v/fpsN).toFixed(1)).join(' · ')+` · dpr ${DPR}`:'');if(perfOn&&fpsBox.style.whiteSpace!=='pre'){fpsBox.style.whiteSpace='pre';fpsBox.style.left='50%';fpsBox.style.transform='translateX(-50%)';}if(perfOn)for(const k in perfAcc)perfAcc[k]=0;fpsN=0;fpsSum=0;fpsMax=0;fpsT=now;}}
let last=performance.now(),simulationLag=0,frameEma=16,slowFrames=0,fastFrames=0,autoDropped=false;function frame(now){const fdt=now-last;frameEma=lerp(frameEma,Math.min(100,fdt),.05);/* Auto quality only steps DOWN while driving (each switch resizes the canvas and rebuilds the sky, a visible hitch).
   Raising it back mid-run made it flip-flop on high-refresh screens: down on a busy bend, up on the next straight,
   down again on the next bend. It now steps up only in the menus/pause, if the last run had plenty of headroom. */
if(mode==='playing'&&gfxSetting==='auto'){if(frameEma>24){if(++slowFrames>120&&gfxQ>0){gfxQ--;slowFrames=0;autoDropped=true;applyGraphics();}}else slowFrames=0;if(frameEma<14)fastFrames++;else fastFrames=Math.max(0,fastFrames-2);}
else if(gfxSetting==='auto'&&mode!=='playing'&&!autoDropped&&fastFrames>1800&&gfxQ<2){gfxQ++;fastFrames=0;applyGraphics();}
if(mode!=='playing'&&mode!=='paused')autoDropped=false;/* Each displayed frame advances physics by exactly the time that passed, in equal steps of at most 1/120 s. Fixed 1/60 s steps left some frames with no step and others with two on high-refresh screens, so fast steering looked like it skipped frames. *//* The next frame is requested first, and a frame that throws is caught: before, any error in
   update() or draw() stopped the loop for good and the game froze until a reload. */requestAnimationFrame(frame);const sdt=clamp(fdt/1000,0,.1),steps=Math.max(1,Math.ceil(sdt*120-1e-6));last=now;
 const workT0=performance.now(); try{sampleAnalog(now);if(sdt>0)for(let i=0;i<steps;i++)update(sdt/steps);}catch(err){logGameError('update',err);}
 physicsWatchdog();
 try{perfT=performance.now();draw();perfMark('hud');motionBlur();perfMark('blur');impWarm(mode==='playing'?1.2:6);if(mode==='lobby')updateLoadUI();}catch(err){logGameError('draw',err);/* drop any unbalanced save()s and transforms the failed draw left behind */try{if(ctx.reset)ctx.reset();else canvas.width=canvas.width;}catch{}}
 frameWorkMs=performance.now()-workT0;try{fpsTick(now,fdt);}catch{}}let frameWorkMs=0;requestAnimationFrame(frame);
/* Physics watchdog: a NaN or infinite value (e.g. a divide by zero) would otherwise stick forever and
   leave the car frozen in place. Restore the last good state and log it. */
let goodState=null;
function physicsWatchdog(){const vals=[world,speed,playerX,cameraX,carHeading,yawRate,steerAngle,bodyRoll,bodyPitch,bikeLeanAngle,easyLatVel,score,boost,distance];
 if(vals.every(Number.isFinite)){goodState=vals;return;}
 logGameError('physics',new Error('non-finite state '+JSON.stringify(vals)));
 if(goodState){[world,speed,playerX,cameraX,carHeading,yawRate,steerAngle,bodyRoll,bodyPitch,bikeLeanAngle,easyLatVel,score,boost,distance]=goodState;}
 else{if(!Number.isFinite(world))world=0;if(!Number.isFinite(speed))speed=0;if(!Number.isFinite(playerX))playerX=0;cameraX=playerX;carHeading=yawRate=steerAngle=bodyRoll=bodyPitch=bikeLeanAngle=easyLatVel=0;}
 bikeLeanVel=0;bikeLeanTarget=bikeLeanAngle;roadAnglePrev=null;}
/* Motion blur: above ~100 km/h the previous frame, zoomed slightly toward the horizon, is blended back in
   through a radial mask, so the screen edges streak while the centre (your car) stays sharp. Skipped on Low. */
let motionBlurOn=true;try{motionBlurOn=localStorage.getItem('tokyo-slipstream-blur')!=='off';}catch{}
const mbPrev=document.createElement('canvas'),mbMask=document.createElement('canvas');let mbValid=false;let mbTurn=0;
function motionBlur(){if(devOpt.hide.blur){mbValid=false;return;}
 const on=motionBlurOn&&gfxQ>0&&mode==='playing'&&activeView()!=='bird'&&!crashScene,k=on?clamp((speed-100)/260,0,1):0,cw=canvas.width,ch=canvas.height;
 if(k<=0){mbValid=false;return;}
 /* On turns the whole scene slides sideways, and the zoomed old frame trailed behind it like a delayed
    copy, which read as lag. The blur now fades out on bends (how much the road ahead curves) and while the car is angled off the road. */
 {const z0=world+playerFront(),bend=Math.abs(roadAt(z0+15000).slope-roadAt(z0).slope);mbTurn=lerp(mbTurn,clamp(bend/.035+Math.abs(carHeading)/.12,0,1),.15);}
 const kk=k*(1-.85*mbTurn);if(kk<=.02){mbValid=false;return;}
 /* worked at half resolution: it is a smear anyway, and costs about a quarter as much */
 const w=Math.max(1,cw>>1),h=Math.max(1,ch>>1);
 if(mbPrev.width!==w||mbPrev.height!==h){mbPrev.width=mbMask.width=w;mbPrev.height=mbMask.height=h;mbValid=false;}
 ctx.save();ctx.setTransform(1,0,0,1,0,0);
 if(mbValid){const m=mbMask.getContext('2d'),cx=w*.5,cy=h*.42,z=1+.035*k;m.globalCompositeOperation='copy';m.setTransform(z,0,0,z,cx*(1-z),cy*(1-z));m.drawImage(mbPrev,0,0);m.setTransform(1,0,0,1,0,0);
  m.globalCompositeOperation='destination-in';const g=m.createRadialGradient(cx,cy*1.25,Math.min(w,h)*.22,cx,cy*1.25,Math.max(w,h)*.62);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,1)');m.fillStyle=g;m.fillRect(0,0,w,h);m.globalCompositeOperation='source-over';
  ctx.globalAlpha=.48*kk;ctx.drawImage(mbMask,0,0,cw,ch);ctx.globalAlpha=1;}
 const pc=mbPrev.getContext('2d');pc.globalCompositeOperation='copy';pc.drawImage(canvas,0,0,w,h);mbValid=true;ctx.restore();}
function setMotionBlur(on){motionBlurOn=on;try{localStorage.setItem('tokyo-slipstream-blur',on?'on':'off');}catch{}document.querySelectorAll('[data-blur]').forEach(b=>{const sel=(b.dataset.blur==='1')===on;b.classList.toggle('selected',sel);b.setAttribute('aria-pressed',String(sel));});}
document.querySelectorAll('[data-blur]').forEach(b=>b.addEventListener('click',()=>setMotionBlur(b.dataset.blur==='1')));setMotionBlur(motionBlurOn);
/* Caught errors are kept (last 20, with stacks) for diagnosis: window.__slipErrors() or the developer panel. */
const gameErrors=[];try{const old=JSON.parse(localStorage.getItem('tokyo-slipstream-errors')||'[]');if(Array.isArray(old))gameErrors.push(...old.slice(-20));}catch{}
function logGameError(where,err){const msg=String(err&&err.message||err),last=gameErrors[gameErrors.length-1];if(last&&last.msg===msg&&last.where===where){last.n=(last.n||1)+1;last.t=Date.now();}else{gameErrors.push({where,msg,stack:String(err&&err.stack||'').slice(0,900),t:Date.now(),n:1,build:document.querySelector('.version-label')?.textContent||'',model,route:activeRoute,camera,mode});if(gameErrors.length>20)gameErrors.shift();console.error('[slipstream]',where,err);}
 try{localStorage.setItem('tokyo-slipstream-errors',JSON.stringify(gameErrors));}catch{}}
window.__slipErrors=()=>gameErrors.slice();addEventListener('error',e=>logGameError('event',e.error||e.message));addEventListener('unhandledrejection',e=>logGameError('promise',e.reason));
// ---------- Expanding menu tabs ----------
const CAMERA_NAMES={normal:'Normal',far:'High chase',low:'Low chase',hood:'Hood',cockpit:'First person',bird:"Bird's-eye"};
function updateMenuSummaries(){
 const set=(id,v)=>{const el=$(id);if(el)el.textContent=v;};
 try{set('garageSummary',currentCar().name);
  set('tuningSummary',`${Math.round(speedPct)}% speed · ${Math.round(brakeForce*100)}% brakes${easySteer?' · easy steering':''}`);
  const opt=$('routeSelect').selectedOptions[0],mo=$('modeSelect').selectedOptions[0];set('settingsSummary',`${opt?opt.textContent:''} · ${atmosphere().label} · ${mo?mo.textContent:''}`);
  set('trafficSummary',`${trafficDensity}% · ${trafficDensity===0?'Empty':trafficDensity<31?'Light':trafficDensity<71?'Flow':'Heavy'} · drive ${driveSide}`);
  set('graphicsSummary',`${CAMERA_NAMES[camera]||camera} · ${gfxSetting==='auto'?'Auto · '+['Low','Med','High'][gfxQ]:['Low','Med','High'][+gfxSetting]} · ${musicStyle==='heavy'?'Heavy':'Calm'} music`);}catch{}
}
/* Garage sub-tabs: Cars / SUVs / Trucks / Bikes filter the vehicle list; opens on the current vehicle's type. */
function showGarageCat(cat){document.querySelectorAll('[data-garage-cat]').forEach(b=>{const on=b.dataset.garageCat===cat;b.classList.toggle('selected',on);b.setAttribute('aria-selected',String(on));});
 document.querySelectorAll('.car-picker [data-model]').forEach(b=>b.classList.toggle('cat-hidden',b.dataset.cat!==cat));}
document.querySelectorAll('[data-garage-cat]').forEach(b=>b.addEventListener('click',()=>showGarageCat(b.dataset.garageCat)));
showGarageCat(document.querySelector(`.car-picker [data-model="${model}"]`)?.dataset.cat||'cars');
document.querySelectorAll('.menu-tab').forEach(tab=>tab.addEventListener('click',()=>{
 const open=tab.getAttribute('aria-expanded')!=='true';
 document.querySelectorAll('.menu-tab').forEach(o=>{o.setAttribute('aria-expanded','false');$(o.dataset.panel).hidden=true;});
 if(open){tab.setAttribute('aria-expanded','true');const panel=$(tab.dataset.panel);panel.hidden=false;requestAnimationFrame(()=>panel.scrollIntoView({block:'nearest',behavior:'smooth'}));}
}));
document.querySelectorAll('#garageSettings input,#garageSettings select,#garageSettings button:not(.menu-tab)').forEach(el=>{el.addEventListener('input',()=>setTimeout(updateMenuSummaries));el.addEventListener('change',()=>setTimeout(updateMenuSummaries));el.addEventListener('click',()=>setTimeout(updateMenuSummaries));});
addEventListener('keyup',()=>setTimeout(updateMenuSummaries));
updateMenuSummaries();
})();
