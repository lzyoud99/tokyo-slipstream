/* Combustion pulses, two exhaust banks and resonant pipes, rendered on the audio thread. */
class SlipstreamEngine extends AudioWorkletProcessor {
 static get parameterDescriptors(){return [{name:'rpm',defaultValue:850,minValue:0,maxValue:22000,automationRate:'k-rate'},{name:'load',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},{name:'speed',defaultValue:0,minValue:0,maxValue:750,automationRate:'k-rate'},{name:'model',defaultValue:0,minValue:0,maxValue:6,automationRate:'k-rate'},{name:'shift',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},{name:'thrust',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},{name:'rain',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},{name:'turbine',defaultValue:0,minValue:0,maxValue:2,automationRate:'k-rate'},{name:'deep',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},{name:'boost',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'}];}
 constructor(){super();this.phase=0;this.crank=0;this.cam=0;this.event=0;this.pulse=[0,0];this.body=[0,0];this.pipes=[new Float32Array(4096),new Float32Array(4096)];this.cursor=0;this.noise=1234567;this.air=0;this.last=[0,0];this.motorPhase=0;this.spool=0;this.tph=[0,0,0,0];this.tlp=0;this.tbp=0;this.sub=[0,0];this.sub2=[0,0];}
 random(){this.noise=(Math.imul(this.noise,1664525)+1013904223)|0;return (this.noise>>>0)/2147483648-1;}
 process(inputs,outputs,p){const out=outputs[0];if(!out?.length)return true;const kind=Math.round(p.model[0]),v8=kind>=1&&kind<=3,v12=kind===6,cyl=v12?12:kind===4?4:v8?8:6,load=p.load[0],speed=p.speed[0],cut=p.shift[0]>.5,rpm=p.rpm[0],idle=Math.max(0,1-(rpm-900)/1300)*(1-load),sr=sampleRate;
  const pulseDecay=Math.exp(-1/(sr*(v12?.0007+load*.00045:.0018+load*.0012))),bodyDecay=Math.exp(-1/(sr*(v12?.006:.010)));
  for(let i=0;i<out[0].length;i++){
   this.cam=(this.cam+(v8?6.3:4.7)/sr)%1;const lope=kind===1?idle*(Math.sin(this.cam*6.283)*.085+Math.sin(this.cam*12.566)*.035):idle*Math.sin(this.cam*6.283)*.012;
   const rev=rpm*(1+lope);this.motorPhase=(this.motorPhase+(130+rpm*.09+load*55)/sr)%1;this.crank=(this.crank+rev/60/sr)%1;this.phase+=kind===5?0:rev/120*cyl/sr;
   if(this.phase>=1){this.phase-=1;const index=this.event++%cyl,bank=v8?[0,1,1,0,1,0,0,1][index]:index%2,strength=(cut?.14:1)*(.58+load*.58)*(v8?([1,.72,.94,.82,.68,1,.86,.76][index]+lope*1.5):1);this.pulse[bank]+=strength;this.body[bank]+=strength*.35;}
   const noise=this.random();this.air+=.09*(noise-this.air);const wind=this.air*(Math.min(.20,Math.pow(speed/300,1.7)*.035)+(p.rain?.[0]||0)*.045);const thrust=this.air*(p.thrust?.[0]||0)*.17;
   const whine=Math.sin(this.crank*6.283*(kind===4?12:v8?9:14))*load*(kind===4?.030:kind===1?.018:kind===3?.012:.007)*Math.min(1,rpm/3000);
   for(let ch=0;ch<out.length;ch++){
    const bank=ch%2;this.pulse[bank]*=pulseDecay;this.body[bank]*=bodyDecay;
    const raw=this.pulse[bank]*(.35+noise*.20)+this.body[bank]*.25+Math.sin(this.crank*6.283*(v12?6:v8?4:3)+bank*.30)*(.045+load*.025);
    const pipe=this.pipes[bank],d1=(this.cursor-(v12?137:kind===2?310:kind===3?285:kind===4?103:v8?263:191)+4096)&4095,d2=(this.cursor-(v12?229:kind===2?480:kind===3?410:kind===4?187:v8?421:337)+4096)&4095;
    const resonance=pipe[d1]*.32+pipe[d2]*.15;pipe[this.cursor]=Math.tanh(raw+resonance)*.88;
    this.last[bank]+=.23*((raw+resonance)-this.last[bank]);
    const scream=v12?(Math.sin(this.crank*6.283*12+bank*.16)*.035+Math.sin(this.crank*6.283*18)*.016)*load*Math.min(1,rpm/8500):0;
    const exhaust=this.last[bank]*(v12?1.02:kind===3?.85:kind===4?.80:v8?1.12:.96)+whine+noise*load*.007+scream;
    const electric=(Math.sin(this.motorPhase*6.283+bank*.2)*.035+Math.sin(this.motorPhase*12.77)*.012)*load*Math.min(1,rpm/1800);
    out[ch][i]=(kind===5?electric:Math.tanh(exhaust*1.7)*.62)+wind*(bank?.94:1)+thrust;
    // 'deep': a big-displacement sub-bass layer, two one-pole low-passes (~90 Hz) of the exhaust.
    const dp=p.deep?.[0]||0;if(dp>0){const k=.0118;this.sub[ch]+=k*(exhaust-this.sub[ch]);this.sub2[ch]+=k*(this.sub[ch]-this.sub2[ch]);out[ch][i]+=Math.tanh(this.sub2[ch]*3.2)*.55*dp;}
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
    const jet=(whine+hiss+roar)*tb;for(let ch=0;ch<out.length;ch++){out[ch][i]+=jet*(ch?1:.96);if(tb>1)out[ch][i]=Math.tanh(out[ch][i]*1.05)*.97;}}
   this.cursor=(this.cursor+1)&4095;
  }return true;
 }
}
registerProcessor('slipstream-engine',SlipstreamEngine);
