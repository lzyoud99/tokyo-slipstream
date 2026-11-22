// The original v109 soundtrack and synthesizer, with a game-independent volume and playlist interface.
export function buildSoundtrack(audio, masterGain, onTrack) {
  let musicStyle='calm', musicHeavy=null, musicGain=null, musicDelay=null, musicNoise=null, musicVerb=null;
  let musicNext=0, musicStep=0, musicBar=0, musicTrack=0, musicFade=1, musicQueue=[], musicRegion='';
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
   {name:'Slipstream',artist:'Slipstream',style:'techno',heavy:true,region:'any',bpm:148,swing:0,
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
   musicNext=audio.currentTime+.1;musicStep=0;musicBar=0;pickMusicTrack();
  }
  function mHeavyOut(node){node.connect(musicHeavy||musicGain);}
  function m808(t,freq,dur,peak=.5,glideTo=0){const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.setValueAtTime(freq*2.2,t);o.frequency.exponentialRampToValueAtTime(freq,t+.035);if(glideTo)o.frequency.exponentialRampToValueAtTime(glideTo,t+dur*.9);
   g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+.006);g.gain.setValueAtTime(peak,t+dur*.6);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);mHeavyOut(g);o.start(t);o.stop(t+dur+.05);}
  function mTom(t,freq,peak=.5){const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.setValueAtTime(freq*1.9,t);o.frequency.exponentialRampToValueAtTime(freq,t+.14);mEnv(g,t,peak,.32);o.connect(g);mHeavyOut(g);if(musicVerb)g.connect(musicVerb);o.start(t);o.stop(t+.4);mNoise(t,'bandpass',freq*3,.06,.08,1.5);}
  function mHeavyKick(t,lvl=.95){const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.setValueAtTime(190,t);o.frequency.exponentialRampToValueAtTime(42,t+.10);mEnv(g,t,lvl,.26,.002);o.connect(g);mHeavyOut(g);o.start(t);o.stop(t+.32);mNoise(t,'highpass',3000,.08,.012);}
  function mReese(t,freq,dur,cut){const f=audio.createBiquadFilter(),g=audio.createGain();f.type='lowpass';f.frequency.value=cut;f.Q.value=3;for(const d of [-14,14]){const o=audio.createOscillator();o.type='sawtooth';o.frequency.value=freq;o.detune.value=d;o.connect(f);o.start(t);o.stop(t+dur+.03);}mEnv(g,t,.22,dur,.004);f.connect(g);mHeavyOut(g);}
  function pickMusicTrack(){
   const region='florida';if(!musicQueue.length||region!==musicRegion){musicRegion=region;musicQueue=SONGS.map((t,i)=>i).filter(i=>(SONGS[i].region===region||SONGS[i].region==='any')&&!!SONGS[i].heavy===(musicStyle==='heavy'));for(let i=musicQueue.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[musicQueue[i],musicQueue[j]]=[musicQueue[j],musicQueue[i]];}const pref=musicStyle==='heavy'?-1:musicQueue.findIndex(i=>SONGS[i].region===region);if(pref>0)[musicQueue[0],musicQueue[pref]]=[musicQueue[pref],musicQueue[0]];}
   musicTrack=musicQueue.shift();musicStep=0;musicBar=0;musicFade=1;if(musicDelay)musicDelay.delayTime.setValueAtTime(60/SONGS[musicTrack].bpm*.75,audio.currentTime);onTrack(SONGS[musicTrack]);
  }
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
  function update(level, speed) {
   if(level > 0 && !musicGain) musicInit();
   if(!musicGain) return;
   musicFade=Math.min(1,musicFade+.02);musicGain.gain.setTargetAtTime(level*musicFade,audio.currentTime,.25);
   if(level<=0){musicNext=Math.max(musicNext,audio.currentTime+.05);return;}
   const tr=SONGS[musicTrack],sixteenth=60/tr.bpm/4,intensity=Math.max(0,Math.min(1,speed/260));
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
  return {
    update,
    next() { if (musicGain) pickMusicTrack(); },
    setStyle(style) {
      if (style === musicStyle) return;
      musicStyle = style;
      musicQueue = [];
      if (musicGain) pickMusicTrack();
    }
  };
}
