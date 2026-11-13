'use strict';
(() => {
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n);};
class CrashScene {
 constructor(o){
  this.o=o;this.age=0;this.time=0;this.rate=.18;this.done=false;this.bits=[];this.marks=[];this.faces=[];this.shocks=0;
  this.origin=o.world+180+o.car.length*.5;this.base=o.roadAt(this.origin);this.angle=-.65;
  this.bodies=[this.body({x:o.x,z:180,length:o.car.length,speed:o.speed,type:o.car.bike?'bike':'sport',model:o.model,color:o.paint,mass:o.car.mass,player:true})];
  const nearby=o.traffic.filter(t=>t!==o.hit&&Math.abs(t.z-180)<18000).sort((a,b)=>Math.abs(a.z-180)-Math.abs(b.z-180));
  for(const t of (o.hit?[o.hit,...nearby]:nearby).slice(0,22))this.bodies.push(this.body(t));
  const a=this.bodies[0],b=this.bodies.find(b=>b.source===o.hit);this.focus={x:a.x,z:a.z};
  if(b){a.damage=b.damage=clamp(Math.abs(o.speed-o.hit.speed)/250,.16,.65);this.impact(a,b,true);this.burst((a.x+b.x)*.5,(a.z+b.z)*.5,Math.abs(o.speed-o.hit.speed)/3.6);}
  else{a.damage=clamp(o.speed/400,.2,.7);const side=o.barrier||Math.sign(o.x)||1;this.wall(a,side,true);this.burst(a.x+side*a.w*.5,a.z,o.speed/5);}
  this.focus={x:a.x,z:a.z};
 }
 road(z,lateral=0){const p=this.o.roadAt(this.origin+z*120);return (p.x-this.base.x-this.base.slope*z*120)/120+lateral;}
 body(t){
  const length=(t.length||560)/120,w=(t.player?this.o.car.width:(this.o.widthFor?.(t)||.29))*800/120,z=(t.z+(t.length||560)*.5-this.origin+this.o.world)/120;
  const mass=t.mass||(t.type==='truck'?8500:t.type==='van'?2400:1550),bike=t.type==='bike',mesh=this.o.meshFor?.(t),height=mesh?mesh.h*length/mesh.l:bike?1.1:t.type==='truck'?2.25:t.type==='van'?1.84:1.25;
  const trafficColors={white:['#b6c5bf','#6f8988','#263b42'],dark:['#4e6c77','#263e4e','#142830'],red:['#a74e55','#5e2d3e','#281d27'],taxi:['#b9ad68','#6f6e49','#343729'],silver:['#c8d2c7','#82938c','#31444a'],blue:['#7fa5b7','#42667b','#1b303b']};
  return {mesh,source:t,x:this.road(z,t.x*800/120),z,y:t.player?this.o.altitude:0,/* a car crashing in mid-air falls fast enough to land well inside the slow-motion replay (0.6 s of crash time, about 3 s of slow-motion replay, from any height) */fallBoost:t.player&&this.o.altitude>.3?Math.max(1,2*this.o.altitude/9.81/.6/.6):1,vx:t.player?this.o.lateral:0,vz:t.speed/3.6,vy:0,yaw:0,spin:0,roll:0,pitch:0,rollV:0,pitchV:0,rest:0,w,l:length,h:height,mass,inertia:mass*(w*w+length*length)/12,player:!!t.player,model:t.model||'',bike,helmet:t.player?this.o.helmet:['#455962','#2c414b','#172d38'],color:Array.isArray(t.color)?t.color:(trafficColors[t.color]||trafficColors.white),damage:0,hit:false};
 }
 axes(b){return [[Math.cos(b.yaw),-Math.sin(b.yaw)],[Math.sin(b.yaw),Math.cos(b.yaw)]];}
 contact(a,b){
  const aa=this.axes(a),ba=this.axes(b),d=[b.x-a.x,b.z-a.z];let penetration=Infinity,normal=null;
  for(const n of [...aa,...ba]){const ra=Math.abs(n[0]*aa[0][0]+n[1]*aa[0][1])*a.w*.5+Math.abs(n[0]*aa[1][0]+n[1]*aa[1][1])*a.l*.5,rb=Math.abs(n[0]*ba[0][0]+n[1]*ba[0][1])*b.w*.5+Math.abs(n[0]*ba[1][0]+n[1]*ba[1][1])*b.l*.5,dist=d[0]*n[0]+d[1]*n[1],overlap=ra+rb-Math.abs(dist);if(overlap<-.025)return null;if(overlap<penetration){penetration=overlap;normal=n.map(v=>v*(dist<0?-1:1));}}
  return {normal,penetration:Math.max(0,penetration)};
 }
 impact(a,b,initial=false){
  const c=this.contact(a,b);if(!c&&!initial)return;const n=c?.normal||[0,Math.sign(b.z-a.z)||1],nx=n[0],nz=n[1];
  const px=(a.x+b.x)*.5,pz=(a.z+b.z)*.5,ar=[px-a.x,pz-a.z],br=[px-b.x,pz-b.z];
  const av=[a.vx+a.spin*ar[1],a.vz-a.spin*ar[0]],bv=[b.vx+b.spin*br[1],b.vz-b.spin*br[0]],closing=(bv[0]-av[0])*nx+(bv[1]-av[1])*nz;
  if(closing<0){const at=ar[1]*nx-ar[0]*nz,bt=br[1]*nx-br[0]*nz,j=-(1.06)*closing/(1/a.mass+1/b.mass+at*at/a.inertia+bt*bt/b.inertia);
   a.vx-=j*nx/a.mass;a.vz-=j*nz/a.mass;b.vx+=j*nx/b.mass;b.vz+=j*nz/b.mass;a.spin-=j*at/a.inertia;b.spin+=j*bt/b.inertia;
   /* the impulse in each body's own frame: its sideways part trips the car into a roll (a hard one rolls it over),
      its fore-aft part pitches it; harder hits lift it off the ground */
   for(const [v,sg] of [[a,-1],[b,1]]){v.hit=true;v.damage=Math.max(v.damage,clamp(-closing/110,.12,.65));v.vy=Math.max(v.vy,Math.min(3.5,-closing*.035));
    if(!v.bike){const cy=Math.cos(v.yaw),sy=Math.sin(v.yaw),dv=sg*j/v.mass,lat=dv*(nx*cy-nz*sy),lon=dv*(nx*sy+nz*cy),r=.85+Math.random()*.3;
     v.rollV=clamp(v.rollV-lat*1.5*r-(Math.random()-.5)*Math.abs(lon)*.12,-11,11);v.pitchV=clamp(v.pitchV+lon*.04*r,-1.8,1.8);}else v.pitch=clamp(-closing*.002,-.22,.22);}
   if(!initial&&closing<-7)this.burst(px,pz,-closing*.5);
  }
  if(c&&c.penetration>.005){const push=(c.penetration-.005)*.75,inv=1/a.mass+1/b.mass;a.x-=nx*push/a.mass/inv;a.z-=nz*push/a.mass/inv;b.x+=nx*push/b.mass/inv;b.z+=nz*push/b.mass/inv;}
 }
 wall(b,side,initial=false){
  const half=(Math.abs(Math.cos(b.yaw))*b.w+Math.abs(Math.sin(b.yaw))*b.l)*.5,limit=this.road(b.z,side*(this.o.barrierProfile?.inner??7.4666667))-side*half;
  if(initial||side*(b.x-limit)>0){b.x=limit;const closing=b.vx*side;if(closing>0){b.vx=-b.vx*.22;b.vz*=.91;b.spin+=side*clamp(closing*.25,.3,2.5);if(!b.bike){b.rollV=clamp(b.rollV-side*clamp(closing*.9,.4,10),-11,11);if(closing>8)b.vy=Math.max(b.vy,Math.min(4,closing*.22));}else b.roll=-side*.15;b.hit=true;b.damage=Math.max(b.damage,.2);if(closing>1.5)this.burst(b.x+side*half,b.z,closing*2);}}
 }
 burst(x,z,energy){
  const a=this.bodies[0],amount=Math.round(clamp(energy,12,48));this.shocks++;
  for(let i=0;i<amount;i++){const theta=Math.random()*Math.PI*2,v=2+Math.random()*Math.min(energy*.23,12),spark=i%3!==0;this.bits.push({x,z,y:.45+Math.random()*.6,vx:a.vx*.4+Math.cos(theta)*v,vz:a.vz*.60+Math.sin(theta)*v,vy:1+Math.random()*6,size:spark?.025+Math.random()*.04:.10+Math.random()*.18,life:spark?.35+Math.random()*.65:2.5+Math.random(),spark,color:spark?'#ffd291':i%2?'#172a35':'#9bd2d3',angle:Math.random()*6});}
 }
 update(dt){
  this.age+=dt;this.rate=this.age<5.8?.18:mix(.18,.40,clamp((this.age-5.8)/2.2,0,1));this.done=this.age>=8;
  const total=dt*this.rate,steps=Math.max(1,Math.ceil(total/.005)),h=total/steps;
  if(this.age<12)for(let step=0;step<steps;step++){
   this.time+=h;
   for(const b of this.bodies){
    const grip=this.o.grip;if(b.hit){const v=Math.hypot(b.vx,b.vz),drag=(4.8*grip+.014*v*v)*h,k=Math.max(0,1-drag/Math.max(v,.01));b.vx*=k;b.vz*=k;b.spin*=Math.exp(-h*1.3*grip);if(b.bike){b.roll*=Math.exp(-h*3);b.pitch*=Math.exp(-h*2);}
     if(v>2&&this.marks.length<1200&&this.time-(b.lastMark||-1)>.045){this.marks.push({x:b.x,z:b.z,yaw:b.yaw,w:b.w});b.lastMark=this.time;}
    }
    if(!b.bike){/* roll and pitch: free in the air; on the ground the car keeps rolling while it has the energy,
      then settles on its wheels, side or roof (and on its wheels or roof in pitch) */
     b.roll+=b.rollV*h;b.pitch+=b.pitchV*h;
     if(b.y<=0){const PI=Math.PI,near=(x,step)=>Math.round(x/step)*step;
      if(Math.abs(b.rollV)>3.2){b.rollV*=Math.exp(-h*2.8);}else{const side=Math.abs(Math.abs(((b.roll%PI)+PI)%PI)-PI/2)<.32,tgt=side?near(b.roll-PI/2,PI)+PI/2:near(b.roll,PI);b.rollV+=((tgt-b.roll)*28-b.rollV*7)*h;}
      {const tgt=Math.abs(b.pitch)>2.2?near(b.pitch,PI):0;b.pitchV+=((tgt-b.pitch)*30-b.pitchV*8)*h;}}
     const sr=Math.abs(Math.sin(b.roll)),cr=Math.cos(b.roll),sp=Math.abs(Math.sin(b.pitch)),cp=Math.cos(b.pitch);
     b.rest=Math.max(b.w*.5*sr-Math.min(0,b.h*cr),b.l*.36*sp-Math.min(0,b.h*cp),0);}
    b.x+=b.vx*h;b.z+=b.vz*h;b.yaw+=b.spin*h;b.vy-=9.81*(b.fallBoost||1)*h;b.y+=b.vy*h;
    if(b.y<0){b.y=0;b.vy=Math.abs(b.vy)>.7?-b.vy*.22:0;b.fallBoost=1;}
    this.wall(b,-1);this.wall(b,1);
   }
   for(let i=0;i<this.bodies.length;i++)for(let j=i+1;j<this.bodies.length;j++)if((this.bodies[i].hit||this.bodies[j].hit)&&Math.hypot(this.bodies[i].x-this.bodies[j].x,this.bodies[i].z-this.bodies[j].z)<12)this.impact(this.bodies[i],this.bodies[j]);
   for(const p of this.bits){p.x+=p.vx*h;p.z+=p.vz*h;p.y+=p.vy*h;p.vy-=9.81*h;p.life-=h;if(p.y<.02){p.y=.02;p.vy=Math.abs(p.vy)>.4?-p.vy*.25:0;p.vx*=Math.exp(-h*5);p.vz*=Math.exp(-h*5);}}
   this.bits=this.bits.filter(p=>p.life>0);
  }
  const a=this.bodies[0];this.focus.x=mix(this.focus.x,a.x,1-Math.exp(-dt*8));this.focus.z=mix(this.focus.z,a.z,1-Math.exp(-dt*8));
 }
 project(p){const d=sub(p,this.eye),rawDepth=dot(d,this.forward);if(rawDepth<.3-1e-6)return null;const depth=Math.max(.3,rawDepth);return {x:this.W*.5+dot(d,this.right)*this.focal/depth,y:this.H*.52-dot(d,this.up)*this.focal/depth,depth,scale:this.focal/depth};}
 face(points,color){
  let vertices=points.map(p=>{const d=sub(p,this.eye);return [dot(d,this.right),dot(d,this.up),dot(d,this.forward)];}),clipped=[];
  for(let i=0;i<vertices.length;i++){const a=vertices[i],b=vertices[(i+1)%vertices.length],inside=a[2]>=.3,next=b[2]>=.3;if(inside)clipped.push(a);if(inside!==next){const t=(.3-a[2])/(b[2]-a[2]);clipped.push(a.map((v,j)=>mix(v,b[j],t)));}}
  if(clipped.length<3)return;
  const pp=clipped.map(p=>({x:this.W*.5+p[0]*this.focal/p[2],y:this.H*.52-p[1]*this.focal/p[2],depth:p[2]})),world=clipped.map(p=>this.eye.map((v,k)=>v+this.right[k]*p[0]+this.up[k]*p[1]+this.forward[k]*p[2]));
  this.faces.push({pp,world,color,depth:pp.reduce((v,p)=>v+p.depth,0)/pp.length});
 }
 roadFace(a,b,l1,l2,color,height=0){this.face([[this.road(a,l1),height,a],[this.road(b,l1),height,b],[this.road(b,l2),height,b],[this.road(a,l2),height,a]],color);}
 tunnelSection(a,b){
  const profile=this.o.tunnelProfile;if(!profile)return;
  const outer=profile.map(([x,y])=>[x+Math.sign(x)*.8,y+.54]);
  const ribbon=(p,q,color)=>this.face([[this.road(a,p[0]),p[1],a],[this.road(b,p[0]),p[1],b],[this.road(b,q[0]),q[1],b],[this.road(a,q[0]),q[1],a]],color);
  for(let i=0;i<profile.length-1;i++){ribbon(profile[i],profile[i+1],i===3?'#53646b':'#536565');ribbon(outer[i],outer[i+1],i===3?'#687a7c':'#7b8986');}
  // Front/back rims close the concrete shell, including entrances and exits.
  for(const z of [a,b])for(let i=0;i<profile.length-1;i++){const pts=[profile[i],profile[i+1],outer[i+1],outer[i]].map(([x,y])=>[this.road(z,x),y,z]);this.face(pts,'#7d8a88');}
 }
 // Rotate a rigid body about its centre instead of shearing its panels during an impact.
 bodyTransform(b){
  const pivot=(b.mesh?b.mesh.h*b.l/b.mesh.l:b.h)*.45,cr=Math.cos(b.roll),sr=Math.sin(b.roll),cp=Math.cos(b.pitch),sp=Math.sin(b.pitch),cy=Math.cos(b.yaw),sy=Math.sin(b.yaw);
  const rotate=p=>{const y=p[1]-pivot,rx=p[0]*cr-y*sr,ry=p[0]*sr+y*cr,py=ry*cp+p[2]*sp,pz=p[2]*cp-ry*sp;return [rx*cy+pz*sy,pivot+py,-rx*sy+pz*cy];};
  let lift=0;if(b.mesh&&(b.roll||b.pitch))for(const part of b.mesh.parts)for(const p of part.v)lift=Math.max(lift,-rotate([p[0]*b.w/b.mesh.w,p[1]*b.l/b.mesh.l,p[2]*b.l/b.mesh.l])[1]);
  return p=>{const q=rotate(p);return [b.x+q[0],b.y+q[1]+lift,b.z+q[2]];};
 }
 bodyPoint(b,p){return this.bodyTransform(b)(p);}
 box(point,w,h,l,color,yaw=0){
  const c=Math.cos(yaw),s=Math.sin(yaw),[x,y,z]=point,pts=[];for(const yy of [0,h])for(const zz of [-l*.5,l*.5])for(const xx of [-w*.5,w*.5])pts.push([x+c*xx+s*zz,y+yy,z-s*xx+c*zz]);
  this.face([pts[0],pts[1],pts[3],pts[2]],color[2]);this.face([pts[4],pts[6],pts[7],pts[5]],color[0]);
  this.face([pts[0],pts[4],pts[5],pts[1]],color[2]);this.face([pts[2],pts[3],pts[7],pts[6]],color[1]);this.face([pts[0],pts[2],pts[6],pts[4]],color[2]);this.face([pts[1],pts[5],pts[7],pts[3]],color[1]);
 }
 part(b,x,y,z,w,h,l,color){const c=Math.cos(b.yaw),s=Math.sin(b.yaw);this.box([b.x+c*x+s*z,b.y+y+z*b.pitch,b.z-s*x+c*z],w,h,l,color,b.yaw);}
 bikeWheel(b,z){const x0=b.x,y0=b.y+.31,r=.29,half=.075,ring=['#34434a','#8a9a99','#283941'];for(let i=0;i<20;i++){const a=i/20*Math.PI*2,c=(i+1)/20*Math.PI*2;this.face([[x0-half,y0+Math.cos(a)*r,b.z+z+Math.sin(a)*r],[x0+half,y0+Math.cos(a)*r,b.z+z+Math.sin(a)*r],[x0+half,y0+Math.cos(c)*r,b.z+z+Math.sin(c)*r],[x0-half,y0+Math.cos(c)*r,b.z+z+Math.sin(c)*r]],i%2?'#10191f':'#253239');}for(const side of [-1,1]){const x=x0+side*(half+.006);for(let i=0;i<10;i++){const a=i/10*Math.PI*2;this.face([[x,y0+.025*Math.cos(a),b.z+z+.025*Math.sin(a)],[x,y0+Math.cos(a)*r*.76,b.z+z+Math.sin(a)*r*.76],[x,y0+Math.cos(a+.10)*r*.76,b.z+z+Math.sin(a+.10)*r*.76]],ring[i%3]);}}}
 hull(b,lower,upper,color){
  const c=Math.cos(b.yaw),s=Math.sin(b.yaw),point=p=>[b.x+c*p[0]+s*p[2],b.y+p[1]+p[2]*b.pitch,b.z-s*p[0]+c*p[2]],lo=lower.map(point),hi=upper.map(point);
  this.face(hi,color[0]);for(let i=0;i<lo.length;i++){const j=(i+1)%lo.length;this.face([lo[i],lo[j],hi[j],hi[i]],color[i<4?1:2]);}
 }
 vehicle(b){
  const C=b.color,glass=['#59727b','#18333f','#102431'];
  // Contact shadows stay on the road even when the body bounces above it.
  const c=Math.cos(b.yaw),s=Math.sin(b.yaw),shadow=[];for(let i=0;i<16;i++){const a=i/16*Math.PI*2,x=Math.cos(a)*b.w*.7,z=Math.sin(a)*b.l*.6;shadow.push([b.x+c*x+s*z,.025,b.z-s*x+c*z]);}this.face(shadow,'#07111888');
  if(b.bike){
   const rear=-b.l*.34,front=b.l*.36;this.bikeWheel(b,rear);this.bikeWheel(b,front);
   this.part(b,0,.50,rear*.25,.14,.11,b.l*.54,['#98a7a0','#586c70','#26363d']);
   this.part(b,0,.43,-.02,.32,.30,.48,['#3e4d52','#263840','#13232b']);
   this.part(b,0,.70,-.05,.52,.34,.69,C);
   this.part(b,0,.87,front*.56,.19,.30,.32,['#71878b','#425961','#253943']);
   for(const side of [-1,1]){this.part(b,side*.18,.64,front*.80,.055,.60,.055,['#bac5b8','#829794','#3e555b']);this.part(b,side*.24,.59,rear*.58,.07,.07,.42,['#889695','#53666a','#283940']);}
   this.part(b,0,1.04,front*.63,.31,.08,.12,['#f9f2d4','#d6e2ce','#879f96']);
   this.part(b,0,.99,rear*.86,.26,.10,.06,['#ff6666','#e93d52','#7a293d']);
   // Rider silhouette, gloves, boots, and a color-matched full-face helmet.
   this.part(b,0,1.18,.18,.29,.40,.34,['#344751','#1a2c36','#10202a']);
   this.part(b,0,1.55,.26,.34,.34,.34,b.helmet||['#455962','#2c414b','#172d38']);
   this.part(b,0,1.52,.43,.27,.10,.035,['#b0c5c5','#4d737f','#223d4d']);
   for(const side of [-1,1]){this.part(b,side*.22,1.25,front*.58,.12,.12,.15,['#202f37','#13222b','#0a151d']);this.part(b,side*.17,.43,rear*.48,.13,.12,.24,['#263943','#172831','#0b1820']);}
   return;
  }
  if(b.source.type==='truck'||b.source.type==='van'){
   // Cargo vehicles use closed boxes in the crash camera, with the same pale panels,
   // dark glass, side ribs, and red markers as their road-view models.
   const truck=b.source.type==='truck',cargoLength=b.l*(truck?.76:.88),cargoZ=truck?-b.l*.10:-b.l*.03,cargoH=truck?b.h*.90:b.h*.91;
   for(const x of [-b.w*.43,b.w*.43])for(const z of [-b.l*.32,b.l*.30])this.part(b,x,.10,z,b.w*.22,.50,.68,['#1a242b','#111b23','#080f15']);
   this.box([b.x,b.y+cargoH*.50,b.z+cargoZ],b.w*.94,cargoH,cargoLength,C,b.yaw);
   for(const side of [-1,1]){
    for(const f of [-.34,.03,.35])this.part(b,side*b.w*.475,cargoH*.30,cargoZ+cargoLength*f,b.w*.018,.026,cargoLength*.20,['#dfe5dc','#8a9b96','#33474b']);
    for(const f of [-.34,.03,.35])this.part(b,side*b.w*.475,cargoH*.75,cargoZ+cargoLength*f,b.w*.018,.018,cargoLength*.20,['#e2e7df','#aab8af','#45595a']);
   }
   if(truck){const cabZ=b.l*.35,cabH=b.h*.67;this.box([b.x,b.y+cabH*.5,b.z+cabZ],b.w*.78,cabH,b.l*.24,[C[0],C[1],C[2]],b.yaw);this.part(b,0,cabH*.62,cabZ+b.l*.105,b.w*.56,cabH*.25,.025,['#59727b','#18333f','#102431']);}
   else this.part(b,0,cargoH*.70,b.l*.40,b.w*.58,cargoH*.24,.025,['#59727b','#18333f','#102431']);
   const backZ=cargoZ-cargoLength*.50;this.part(b,0,cargoH*.50,backZ,b.w*.72,cargoH*.72,.028,['#aebbb4','#6f8988','#263b42']);
   for(const x of [-b.w*.28,b.w*.28])this.part(b,x,cargoH*.50,backZ-.018,b.w*.025,cargoH*.67,.018,['#60736f','#45595a','#263b42']);
   for(const x of [-b.w*.37,b.w*.37])this.part(b,x,cargoH*.14,backZ-.02,b.w*.10,.11,.025,['#ec6d69','#9f414a','#4a2733']);
   return;
  }
  const dent=1-b.damage*.35;
  for(const x of [-b.w*.48,b.w*.48])for(const z of [-b.l*.32,b.l*.32])this.part(b,x,.10,z,.24,.49,.68,['#1a242b','#111b23','#080f15']);
  const outline=[[-.38,-.5],[.38,-.5],[.50,-.35],[.50,.32],[.36,.5],[-.36,.5],[-.50,.32],[-.50,-.35]];
  this.hull(b,outline.map(([x,z])=>[x*b.w,.28,z*b.l]),outline.map(([x,z])=>[x*b.w*.95,.81-(z>.3?b.damage*.20:0),z*b.l]),C);
  this.hull(b,[[-.40*b.w,.83,-.31*b.l],[.40*b.w,.83,-.31*b.l],[.44*b.w,.83,-.24*b.l],[.40*b.w,.83,.15*b.l],[.32*b.w,.83,.24*b.l],[-.32*b.w,.83,.24*b.l],[-.40*b.w,.83,.15*b.l],[-.44*b.w,.83,-.24*b.l]],[[-.31*b.w,1.18,-.23*b.l],[.31*b.w,1.18,-.23*b.l],[.35*b.w,1.22,-.15*b.l],[.29*b.w,1.24,.08*b.l],[.22*b.w,1.17,.15*b.l],[-.22*b.w,1.17,.15*b.l],[-.29*b.w,1.24,.08*b.l],[-.35*b.w,1.22,-.15*b.l]],glass);
  this.part(b,0,1.24,-b.l*.04,b.w*.62,.025,b.l*.25,C);
  this.part(b,0,.81,b.l*.34,b.w*.84,.12*dent,b.l*.23,C);
  for(const x of [-b.w*.32,b.w*.32]){this.part(b,x,.56,b.l*.495,b.w*.22,.09,.035,['#eff6df','#d9e3cb','#a9bba5']);this.part(b,x,.57,-b.l*.495,b.w*.25,.08,.035,['#ff9785','#e54d59','#7c2e3d']);}
  if(b.model==='porsche'||b.model==='roadster')this.part(b,0,.61,-b.l*.497,b.w*.90,.045,.03,['#ff8882','#ed5261','#6e2e3b']);
  if(['porsche','mustang','revuelto','roadster'].includes(b.model))this.part(b,0,.97,-b.l*.39,b.w*1.04,.08,.22,['#4e626a','#172d36','#081923']);
  if(b.model==='mustang')for(const x of [-b.w*.10,b.w*.10])this.part(b,x,.92,b.l*.29,b.w*.08,.012,b.l*.35,['#111b25','#111b25','#111b25']);
  if(b.source.type==='truck'||b.source.type==='van')this.part(b,0,.8,-b.l*.1,b.w*.96,b.h-.8,b.l*.68,C);
  if(b.hit){this.part(b,b.w*.25,.84,b.l*.40,b.w*.23,.06,.48,['#0a1720','#0a1720','#0a1720']);}
 }
 surroundings(){
  const env=this.o.environment||{},scene=env.scene||'downtown',day=this.o.day,florida=env.landscape!=='tokyo',pal=env.palette||{};
  if(['beach','causeway','bay','canal'].includes(scene))this.roadFace(this.focus.z-240,this.focus.z+260,florida?12:-160,florida?160:-12,day?'#397f97':'#193a56',-.15);
  const start=Math.floor((this.origin/120+this.focus.z-180)/30),end=start+14;
  for(let n=start;n<=end;n++)for(const side of [-1,1]){
   if((scene==='beach'||scene==='causeway')&&side>0)continue;
   const z=n*30-this.origin/120,seed=((Math.imul(n,2654435761)^(side>0?0x9e37:0))>>>0),x=this.road(z,side*(14+(seed%8)));
   if(scene==='downtown'||scene==='bay'||n%3===0){const h=scene==='downtown'?12+seed%40:4+seed%6,col=day?['#b7b1a1','#8b919c','#727d93']:['#484763','#292d45','#181e35'];this.box([x,0,z],6+seed%4,h,8,col);for(let y=1;y<h;y+=2.2)for(let a=-2;a<3;a+=1.2)this.box([x+a,y,z-side*4.01],.48,.70,.025,day?['#839ba7','#839ba7','#839ba7']:['#d1b172','#d1b172','#d1b172']);}
   else{this.box([x,0,z],.22,florida?6:3.5,.22,florida?['#7b6a4a','#594b39','#3d352b']:['#5a444c','#46333d','#2d2935']);if(florida){for(let k=0;k<7;k++){const a=k/7*Math.PI*2;this.face([[x,6,z],[x+Math.cos(a)*2.4,5.7,z+Math.sin(a)*2.4],[x+Math.cos(a+.3)*3.2,4.6,z+Math.sin(a+.3)*3.2]],day?'#3d745b':'#243c38');}}else{for(const [dx,dz] of [[0,0],[-1,0],[1,.3],[0,1]])this.box([x+dx,3.2,z+dz],1.7,1.3,1.5,day?['#dd91ab','#b86e93','#805373']:['#805379','#60405f','#3a3047']);}}
  }
 }
 flush(ctx){this.faces.sort((a,b)=>b.depth-a.depth);for(const f of this.faces){ctx.beginPath();f.pp.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=f.color;ctx.fill();}this.faces=[];}
 sceneMesh(bodies){
  const parts=[],normal=(v,i)=>norm(cross(sub(v[i[1]],v[i[0]]),sub(v[i[2]],v[i[0]])));
  for(const face of this.faces){
   let color=face.color;
   // Contact marks blend with the actual road before entering the opaque depth pass.
   if(/^#[0-9a-f]{8}$/i.test(color)){const alpha=parseInt(color.slice(7),16)/255,base=this.o.wet?'#253d48':'#303e46';color='#'+[1,3,5].map(i=>Math.round(parseInt(color.slice(i,i+2),16)*alpha+parseInt(base.slice(i,i+2),16)*(1-alpha)).toString(16).padStart(2,'0')).join('');}
   const v=face.world,i=v.map((_,j)=>j);parts.push({v,faces:[{i,normal:normal(v,i),color,material:'environment',unlit:true}],material:'environment',twoSided:true});
  }
  for(const b of bodies){if(!b.mesh)continue;const transform=this.bodyTransform(b),place=p=>transform([p[0]*b.w/b.mesh.w,p[1]*b.l/b.mesh.l,p[2]*b.l/b.mesh.l]);
   for(const part of b.mesh.parts){const v=part.v.map(place);parts.push({...part,v,faces:part.faces.map(f=>({...f,normal:normal(v,f.i),color:VehicleModels.material(b.mesh,f,b.hit)}))});}
  }
  return {id:'crash-world',paint:'#909d9e',parts};
 }
 render(ctx,W,H){
  this.W=W;this.H=H;this.faces=[];const t=this.age,a=this.bodies[0],angle=-.65+Math.min(t,10)*.48,radius=18+Math.min(t,8)*.65,height=10+Math.sin(Math.min(t,8)*.28)*4;
  const inTunnel=this.o.tunnelAt?.(this.origin+this.focus.z*120)&&a.y+(a.mesh?.h||a.h)<5.3;
  if(inTunnel){const z=this.focus.z-Math.cos(angle)*8,lateral=this.focus.x-this.road(this.focus.z)+Math.sin(angle)*3;this.eye=[this.road(z,clamp(lateral,-6.65,6.65)),2.7+Math.min(a.y,1),z];}
  else this.eye=[this.focus.x+Math.sin(angle)*radius,height+Math.min(a.y,3),this.focus.z-Math.cos(angle)*radius];
  this.forward=norm(sub([this.focus.x,.65+a.y*.4,this.focus.z],this.eye));this.right=norm(cross([0,1,0],this.forward));this.up=cross(this.forward,this.right);this.focal=Math.min(W*.90,H*1.4);
  const day=this.o.day,g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,day?'#849b9d':'#112733');g.addColorStop(1,day?'#536455':'#10252a');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  // Surrounding ground and road are generated from the same curve at the collision.
  const start=Math.floor((this.focus.z-220)/6)*6,end=this.focus.z+240;
  ctx.fillStyle=day?'#3b5144':'#17322e';ctx.fillRect(0,0,W,H);
  for(let z=start;z<end;z+=6){
   const tunnel=this.o.tunnelAt?.(this.origin+z*120),{inner:wallInner=7.4666667,outer:wallOuter=7.8,height:wallHeight=.3833333}=this.o.barrierProfile||{};
   if(tunnel)this.tunnelSection(z,z+6);
   this.roadFace(z,z+6,-11.5,11.5,day?'#707b70':'#465653');this.roadFace(z,z+6,-7.15,7.15,this.o.wet?'#253d48':'#303e46',.005);
   for(const side of [-1,1]){
    this.roadFace(z,z+6,side*6.65,side*6.77,'#c2c5ac',.012);this.roadFace(z,z+6,side*wallInner,side*wallOuter,tunnel?'#a5b2a7':'#91a395',wallHeight);
    for(const edge of [wallInner,wallOuter])this.face([[this.road(z,side*edge),0,z],[this.road(z+6,side*edge),0,z+6],[this.road(z+6,side*edge),wallHeight,z+6],[this.road(z,side*edge),wallHeight,z]],tunnel?'#738582':'#4d6663');
    for(const endZ of [z,z+6])this.face([[this.road(endZ,side*wallInner),0,endZ],[this.road(endZ,side*wallOuter),0,endZ],[this.road(endZ,side*wallOuter),wallHeight,endZ],[this.road(endZ,side*wallInner),wallHeight,endZ]],'#627976');
    if(tunnel)this.roadFace(z,z+6,side*7.21,side*7.27,'#e4cf9c',1.05);
   }
   for(const lane of [-3.333,0,3.333]){const station=this.origin/120+z,phase=((station%20)+20)%20;if(phase<8)this.roadFace(z,z+Math.min(6,8-phase),lane-.055,lane+.055,'#c6cbb5',.018);}
  }
  for(let station=Math.floor((this.origin/120+start)/40)*40;station<this.origin/120+end;station+=40){const z=station-this.origin/120;if(Math.abs(z-this.focus.z)>150)continue;for(const side of [-1,1]){const x=this.road(z,side*8.2);this.box([x,0,z],.35,.18,.65,['#84988b','#50665e','#334d45']);this.box([x,.18,z],.09,6.1,.09,['#6d8986','#3a5756','#294341']);this.box([x-side*.6,6.2,z],1.3,.09,.12,['#c9dfb9','#8faba1','#476260']);}}
  this.surroundings();
  for(const m of this.marks){const c=Math.cos(m.yaw),s=Math.sin(m.yaw);for(const side of [-1,1]){const x=m.x+side*m.w*.4*c,z=m.z-side*m.w*.4*s;this.face([[x-.07,.025,z-.35],[x+.07,.025,z-.35],[x+.07,.025,z+.35],[x-.07,.025,z+.35]],'#101b2188');}}
  const ordered=this.bodies.filter(b=>Math.abs(b.z-this.focus.z)<160).sort((a,b)=>dot(sub([b.x,b.y,b.z],this.eye),this.forward)-dot(sub([a.x,a.y,a.z],this.eye),this.forward));
  for(const b of ordered){if(!b.mesh){this.vehicle(b);continue;}const shadow=[];for(let i=0;i<16;i++){const a=i/16*Math.PI*2,x=Math.cos(a)*b.w*.58,z=Math.sin(a)*b.l*.52,c=Math.cos(b.yaw),s=Math.sin(b.yaw);shadow.push([b.x+x*c+z*s,.023,b.z-x*s+z*c]);}this.face(shadow,'#07111888');}
  for(const p of this.bits){if(p.spark)this.face([[p.x,p.y,p.z],[p.x-p.vx*.008,p.y+.025,p.z-p.vz*.008],[p.x+p.size,p.y+.04,p.z]],p.color);else this.box([p.x,p.y,p.z],p.size,.035,p.size*1.4,[p.color,p.color,'#17232b'],p.angle+this.time*7);}
  // Scenery and cars share one depth buffer, so walls and tunnel roofs occlude cars.
  const scene=this.sceneMesh(ordered);VehicleModels.draw(ctx,scene,p=>{const a=this.project(p);return a?[a.x,a.y]:null;},p=>dot(sub(p,this.eye),this.forward),{width:W,height:H});this.faces=[];
  // Rising dust is translucent and remains attached to each damaged body.
  for(const b of this.bodies.filter(b=>b.hit))for(let i=0;i<5;i++){const p=this.project([b.x+Math.sin(i*4+this.time)*.5,b.y+1+i*.4,b.z-b.l*.2-i*.35]);if(!p)continue;ctx.fillStyle=`rgba(144,155,153,${.10*(1-i/6)})`;ctx.beginPath();ctx.arc(p.x,p.y,p.scale*(.3+i*.12),0,Math.PI*2);ctx.fill();}
  if(t<.32){ctx.fillStyle=`rgba(255,218,184,${.14*(1-t/.32)})`;ctx.fillRect(0,0,W,H);}
  const bar=Math.min(H*.045,25);ctx.fillStyle='#061119';ctx.fillRect(0,0,W,bar);ctx.fillRect(0,H-bar,W,bar);
  ctx.fillStyle='#d8eece';ctx.font=`600 ${Math.max(10,Math.min(14,W*.012))}px Arial`;ctx.textAlign='left';ctx.fillText('IMPACT  /  DRONE CAM',W*.035,H*.12);ctx.fillStyle='#a9c1bd';ctx.font=`${Math.max(9,Math.min(11,W*.01))}px Arial`;ctx.fillText(this.rate.toFixed(2)+'× SLOW MOTION  ·  '+Math.round(this.o.speed)+' KM/H AT IMPACT',W*.035,H*.12+20);
 }
}
window.CrashScene=CrashScene;
})();
