/* v109 engine sound, copied verbatim from the legacy game (dist/game.js): the AudioWorklet engine
 * (ENGINE_WORKLET_SRC: combustion pulses, two exhaust banks, resonant pipes, supercharger, turbo, motor),
 * the per-car ENGINES profiles, the CARS table (gears, idle, redline, sound model) and the legacy signal
 * chain (high-pass 32 Hz, 145 Hz body peak, throttle low-pass, compressor). Only the glue is new:
 * the v109 gearbox/rpm logic (drivePhysics) is run from the v110 speed so the engine revs and shifts
 * exactly as it did in v109, and updateAudio's parameter writes are reproduced. */

// ---- verbatim from game.js ----
const ENGINE_WORKLET_SRC=`/* Combustion pulses, two exhaust banks and resonant pipes, rendered on the audio thread. */
const cf0w=cf=>Math.max(.4,Math.min(1.3,cf.whistle||1));
class SlipstreamEngine extends AudioWorkletProcessor {
 static get parameterDescriptors(){return [{name:'rpm',defaultValue:850,minValue:0,maxValue:22000,automationRate:'k-rate'},{name:'load',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},{name:'speed',defaultValue:0,minValue:0,maxValue:750,automationRate:'k-rate'},{name:'model',defaultValue:0,minValue:0,maxValue:6,automationRate:'k-rate'},{name:'shift',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},{name:'thrust',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},{name:'rain',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},{name:'turbine',defaultValue:0,minValue:0,maxValue:2,automationRate:'k-rate'},{name:'deep',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},{name:'boost',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'}];}
 constructor(){super();this.bEnv=0;this.phase=0;this.crank=0;this.cam=0;this.event=0;this.pulse=[0,0];this.body=[0,0];this.pipes=[new Float32Array(4096),new Float32Array(4096)];this.cursor=0;this.noise=1234567;this.air=0;this.last=[0,0];this.motorPhase=0;this.spool=0;this.tph=[0,0,0,0];this.tlp=0;this.tbp=0;this.sub=[0,0];this.sub2=[0,0];
  // Per-car engine profile from the game: firing pattern, pipes, tone and forced induction.
  this.cfg=null;this.cyc=0;this.ev=0;this.scPh=0;this.tSpool=0;this.bo=0;this.lastLoad=0;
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
      const red=cf0.red||7000,thr=red*.28,flow=Math.max(0,load-.08)*Math.min(1,Math.max(0,(rpm-thr)/(red*.42))),tgt=Math.min(1,flow*1.15+(p.boost?.[0]||0)*load*.4);
      this.tSpool+=(tgt-this.tSpool)*(tgt>this.tSpool?.35+2.6*flow:.75)/sr;
      this.tDrift=(this.tDrift||0)+((this.random()-.5)*.6-(this.tDrift||0))*.6/sr;
      if(this.lastLoad>.6&&load<.2&&this.tSpool>.4&&!(this.boT<.25)){this.bo=Math.max(this.bo,this.tSpool);this.boT=0;}this.boT=(this.boT??9)+1/sr;if(this.boT>1.4)this.bo=0;}this.lastLoad=load;}const wind=this.air*(Math.min(.20,Math.pow(speed/300,1.7)*.035)+(p.rain?.[0]||0)*.045);const thrust=this.air*(p.thrust?.[0]||0)*.17;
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
       Turbo: moving noise resonance under load, short hiss and optional flutter on lift. */
    let fi=0;if(cf){
     if(cf.sc){const rev=Math.min(1,rpm/(cf.red||7000)),lv=cf.sc*(.25+load*.75)*(.35+.65*rev)*1.05;/* pulley-locked to rpm (scRatio), kept in the background */this.scAir=(this.scAir||0)+.25*(noise-(this.scAir||0));fi+=(Math.sin(this.scPh*6.283)+.42*Math.sin(this.scPh*12.566+.6)+.6*((noise-this.scAir)*.5))*lv;}
     if(cf.turbo&&bank===0){
      /* v110.84 turbo, redone: (1) the spool whistle: a narrow, nearly tonal band plus a faint pure tone that climbs from
         about 1.8 to 6.5 kHz with shaft speed; (2) the whoosh: an airy rush while the turbo is spooling up (how fast it is
         gaining, not how fast it turns); (3) the blow-off on lift: a sharp "pssh" that opens high and falls to a breathy
         low hiss over about half a second, with a short low chuff as the valve opens. */
      const sp=this.tSpool*this.tSpool,wh=cf0w(cf),svf=(st,fc,damp,x)=>{const g=Math.min(.95,2*Math.sin(Math.PI*fc/sr));st[0]+=g*st[1];const hp=x-st[0]-damp*st[1];st[1]+=g*hp;return st[1];};
      this.tsW??=[0,0];this.tsR??=[0,0];this.tsB??=[0,0];this.tsC??=[0,0];
      const rate=(this.tSpool-(this.tPrev??this.tSpool))*sr;this.tPrev=this.tSpool;this.tRise=(this.tRise||0)+(Math.max(0,rate)-(this.tRise||0))*12/sr;
      const fw=(1800+this.tSpool*4700*(1+(this.tDrift||0)*.04))*wh;this.twPh=((this.twPh||0)+fw/sr)%1;
      const whistle=(svf(this.tsW,fw,.05,noise)*.05+Math.sin(this.twPh*6.283)*.016)*sp*(.3+.7*load);
      const rush=svf(this.tsR,(650+this.tSpool*1100)*wh,.9,noise)*Math.min(1,this.tRise*.9)*.16;
      let blow=0;if(this.bo>0){const t=this.boT,env=Math.exp(-t*5.5)*(1-Math.exp(-t*260)),fb=(950+3700*Math.exp(-t*6.5))*wh;
       blow=svf(this.tsB,fb,.55,noise)*env*this.bo*.42+svf(this.tsC,260*wh,.7,noise)*Math.exp(-t*30)*(1-Math.exp(-t*400))*this.bo*.22;}
      this.tFi=(whistle+rush+blow)*cf.turbo;
     }
     if(cf.turbo){fi+=this.tFi||0;
      if(cf.flutter&&this.bo>.05){this.flPh=((this.flPh||0)+(17+this.bo*10)/sr)%1;fi+=(this.flPh<.35?noise:0)*this.bo*Math.exp(-(this.boT||0)*4)*.11*cf.flutter;}}}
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
 vespa:{n:1,offs:[0],banks:[0],pipes:[180,300],lp:.38,tone:.8,rasp:.3,red:8500},
 f1:{n:6,offs:EV(6),banks:ALT(6),pipes:[120,210],lp:.46,tone:.92,rasp:.22,turbo:.4,red:13000}                   // v110.84: 1.6 V6 turbo hybrid, high revving                                // 310 cc single
};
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
 f1:{name:'Formula One car',caption:'FORMULA ONE',trim:'1.6 V6 TURBO HYBRID',length:560,mass:798,power:740000,drag:.9,traction:17.5,brake:16,stockTop:345,idle:4000,redline:13000,cylinders:6,sound:0,width:.2,short:'F1',gears:[95,135,170,205,240,275,310,345]},
 jesko:{name:'Koenigsegg Jesko Absolut',caption:'KOENIGSEGG JESKO',trim:'ABSOLUT / 5.0 TWIN-TURBO V8 / 1,600 HP (E85)',length:552,width:.31,mass:1470,power:1193000,drag:.52,traction:12.5,brake:13.2,stockTop:531,idle:900,redline:8500,cylinders:8,sound:2,short:'JESKO',gears:[92,138,186,238,292,348,405,465,531],art:true},
 zonda:{name:'Pagani Zonda F',caption:'PAGANI ZONDA F',trim:'7.3 AMG V12 / 602 HP / 6-SPEED',length:532,width:.31,mass:1330,power:443000,drag:.74,traction:8.4,brake:12.8,stockTop:345,idle:900,redline:7500,cylinders:12,sound:6,short:'ZONDA',gears:[90,140,190,245,295,345],art:true},
 revuelto:{name:'Lamborghini Revuelto',caption:'LAMBORGHINI REVUELTO',trim:'V12 HYBRID / AWD',length:594,width:.305,mass:1870,power:747000,drag:.67,traction:12.1,brake:12.8,stockTop:355,idle:900,redline:9500,cylinders:12,sound:6,short:'REVUELTO',gears:[79,126,179,231,281,335,394,465]}
};
CARS.hellcat={...CARS.mustang,name:'Dodge Challenger SRT Hellcat',caption:'CHALLENGER HELLCAT',trim:'SRT / SUPERCHARGED HEMI V8',mass:2010,power:527000,stockTop:320,short:'HELLCAT',art:true};
CARS.batmobile={...CARS.mustang,name:'Batmobile · The Batman (2022)',caption:'BATMOBILE',trim:'GOTHAM / REAR ENGINE',mass:2000,stockTop:320,short:'BATMOBILE',art:true};
CARS.bronco={...CARS.raptor,name:"Penelope's Bronco",caption:'PENELOPE',trim:'BRONCO WILDTRAK / TWIN-TURBO V6 / 4X4',length:481,width:.31,mass:2400,power:640000,traction:9.6,brake:10.5,stockTop:215,short:'BRONCO',cylinders:6,art:false,gears:[45,70,95,120,145,165,185,200,215,230]};
// ---- end verbatim ----

export { CARS, ENGINES };
let engineWorkletUrl=null;function ENGINE_WORKLET_URL(){if(!engineWorkletUrl)engineWorkletUrl=URL.createObjectURL(new Blob([ENGINE_WORKLET_SRC],{type:'application/javascript'}));return engineWorkletUrl;}
const lerp=(a,b,t)=>a+(b-a)*t, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const SHIFT_UP=.80, KICKDOWN_LIMIT=.985;   // game.js

/* engineProfile() from game.js, for a given car and edition. */
export function engineProfile(model,special){const se=special;if(model==='porsche'&&se)return ENGINES.rennsport;if(model==='hellcat'&&se)return ENGINES.toretto;if(model==='raptor'&&se)return ENGINES.raptorTrax;if(model==='miata'&&se)return ENGINES.miataLS;if(model==='corvette'&&se)return ENGINES.c8r;if(model==='batmobile'&&se)return ENGINES.bat89;return ENGINES[model]||null;}

/* drawPhysics()'s gearbox from game.js (gear choice, kickdown, shift cut, engineRPM), run from the v110
 * road speed. Shared by the engine sound and the v109 cluster painters. */
export function makeGearbox(model) {
  const c=CARS[model]||CARS.porsche;
  const g={engineRPM:c.idle,gearIndex:0,shiftTime:0,throttle:0,car:c};
  let throttleHeld=false, kickdownArmed=false, kickdownPull=false, last=0;
  g.update=(kmh, gas, brake, dt)=>{
    dt=Math.min(.1,Math.max(0,dt));const speed=Math.abs(kmh);
    g.throttle=lerp(g.throttle,gas&&!brake?1:0,Math.min(1,dt*14));
    g.shiftTime=Math.max(0,g.shiftTime-dt);const tops=c.gears;let kicked=false;
    if(!gas){kickdownArmed=true;kickdownPull=false;}
    if(gas&&!brake&&!throttleHeld&&kickdownArmed){
     const lowest=tops.findIndex(limit=>speed<=limit*KICKDOWN_LIMIT),target=lowest<0?tops.length-1:lowest;
     if(!c.electric&&target<g.gearIndex){g.gearIndex=target;g.shiftTime=.10;kicked=true;kickdownPull=true;}
     kickdownArmed=false;
    }
    throttleHeld=gas;
    const limit=tops[g.gearIndex];
    if(!kicked&&speed>limit*(kickdownPull?.99:SHIFT_UP)&&g.gearIndex<tops.length-1&&g.shiftTime===0){g.gearIndex++;g.shiftTime=.09;kickdownPull=false;}else if(!kicked&&g.gearIndex>0&&speed<tops[g.gearIndex-1]*.45&&g.shiftTime===0){g.gearIndex--;g.shiftTime=.12;}
    const targetRPM=c.electric?speed/650*c.redline:Math.max(c.idle,gas&&speed<12?1800+g.throttle*700:speed/tops[g.gearIndex]*c.redline);g.engineRPM=lerp(g.engineRPM,clamp(targetRPM,c.idle,c.redline),Math.min(1,dt*18));
  };
  return g;
}

/* The legacy engine on an existing AudioContext; output joins `destination`. */
export function buildEngine109(audio, destination, model, special) {
  const c=CARS[model]||CARS.porsche, profile=engineProfile(model,special);
  let engine=null, sent=undefined; const gb=makeGearbox(model);
  // game.js initAudio(): the signal chain
  const engineGain=audio.createGain();engineGain.gain.value=0;
  const high=audio.createBiquadFilter();high.type='highpass';high.frequency.value=32;
  const filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1800;filter.Q.value=.6;
  const body=audio.createBiquadFilter();body.type='peaking';body.frequency.value=145;body.Q.value=.7;body.gain.value=4;
  const compressor=audio.createDynamicsCompressor();compressor.threshold.value=-15;compressor.knee.value=18;compressor.ratio.value=3;compressor.attack.value=.005;compressor.release.value=.15;
  high.connect(body);body.connect(filter);filter.connect(engineGain);engineGain.connect(compressor);compressor.connect(destination);
  function fallbackEngine(){
   const o1=audio.createOscillator(),o2=audio.createOscillator(),g=audio.createGain();o1.type='sawtooth';o2.type='square';g.gain.value=.08;o1.connect(g);o2.connect(g);o1.start();o2.start();
   const noop={setTargetAtTime(){},setValueAtTime(){}};
   const rpm={setTargetAtTime(v,t,c){const f=Math.max(25,v/60*3);o1.frequency.setTargetAtTime(f,t,c);o2.frequency.setTargetAtTime(f*.502,t,c);},setValueAtTime(){}};
   const load={setTargetAtTime(v,t,c){g.gain.setTargetAtTime(.05+v*.09,t,c);},setValueAtTime(){}};
   return {connect(n){g.connect(n);},parameters:{get:k=>k==='rpm'?rpm:k==='load'?load:noop}};
  }
  async function startEngine() {
    if (audio.audioWorklet) {
      try {
        try {
          await audio.audioWorklet.addModule('data:application/javascript;base64,' + btoa(ENGINE_WORKLET_SRC));
        } catch {
          if (audio.state === 'closed') return;
          await audio.audioWorklet.addModule(ENGINE_WORKLET_URL());
        }
        if (audio.state === 'closed') return;
        engine = new AudioWorkletNode(audio, 'slipstream-engine', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
      } catch {
        // A browser can block worklets while still allowing the oscillator fallback.
      }
    }
    if (audio.state === 'closed') return;
    engine ??= fallbackEngine();
    engine.connect(high);
  }
  startEngine().catch(error => { if (audio.state !== 'closed') console.warn('Could not initialize engine audio', error); });
  /* Per frame: kmh = road speed, gas/brake as pressed, dt seconds, playing = driving (not paused).
   * The gear and rpm logic is drivePhysics() from game.js, minus its speed integration (v110's physics
   * owns the speed). */
  function update(kmh, gas, brake, dt, playing, fx = {}) {
    gb.update(kmh,gas,brake,dt);const speed=Math.abs(kmh),engineRPM=gb.engineRPM,throttle=gb.throttle,shiftTime=gb.shiftTime;
    // updateAudio() from game.js
    if(!engine)return;const t=audio.currentTime;
    if(profile!==sent){sent=profile;engine.port?.postMessage(profile);}
    engine.parameters.get('rpm').setTargetAtTime(engineRPM,t,.035);engine.parameters.get('load').setTargetAtTime(throttle,t,.045);engine.parameters.get('speed').setTargetAtTime(speed,t,.06);engine.parameters.get('model').setValueAtTime(c.sound,t);engine.parameters.get('shift').setValueAtTime(shiftTime>0?1:0,t);
    engine.parameters.get('rain').setValueAtTime(0,t);{const tp=engine.parameters.get('turbine'),bp=engine.parameters.get('boost');if(tp)tp.setValueAtTime(model==='batmobile'?(special?1:1.8):0,t);const dpp=engine.parameters.get('deep');if(dpp)dpp.setValueAtTime((model==='batmobile'&&!special)||(model==='raptor'&&special)?1:0,t);if(bp)bp.setValueAtTime(fx.boost?1:0,t);}engine.parameters.get('thrust').setValueAtTime(fx.thrust?1:0,t);filter.frequency.setTargetAtTime(c.bike?4200+throttle*5000:1100+throttle*3000+engineRPM*.12,t,.08);engineGain.gain.setTargetAtTime(playing?.65:.45,t,.06);
  }
  return { update, gearbox: gb, get rpm(){return gb.engineRPM;}, get gear(){return gb.gearIndex+1;}, get rev(){return gb.engineRPM/(c.redline||7000);}, get electric(){return !!c.electric;} };
}
