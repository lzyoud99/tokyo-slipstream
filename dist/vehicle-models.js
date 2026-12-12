/* Reference-built vehicle geometry. Coordinates: x right, y up, z forward, metres.
 * Every structural component is a closed indexed solid. Decals are separate surfaces.
 * The same mesh is consumed by gameplay, the model viewer and the crash camera.
 */
(function(root){
'use strict';
const V={},cache=new Map(),PI=Math.PI;
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),norm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);};
const mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const C={
 porsche:{name:'Porsche 911 Turbo S',l:4.385,w:1.90,h:1.303,ax:[.2474,.8061],roof:[.13,.37,.48,.71],belt:.74,nose:.60,tail:.70,lights:'bar',head:'oval',wing:.07,cabin:'porsche'},
 mustang:{name:'Cammed Mustang GT500',l:4.58,w:1.95,h:1.356,ax:[.2190,.8127],roof:[.20,.38,.54,.695],belt:.86,nose:.72,tail:.84,lights:'triple',head:'mustang',wing:.22,cabin:'mustang'},
 roadster:{name:'Tesla Roadster Rocket',l:4.75,w:2.00,h:1.19,ax:[.22,.79],roof:[.20,.35,.59,.73],belt:.67,nose:.48,tail:.66,lights:'slim',head:'blade',cabin:'tesla'},
 corvette:{name:'Corvette C8 Stingray',l:4.630,w:1.934,h:1.234,ax:[.202095,.79],roof:[.30,.43,.59,.73],belt:.72,nose:.48,tail:.80,lights:'c8',head:'blade',wing:.12,mid:true,cabin:'corvette'},
 amg:{name:'Mercedes-AMG GT 63 PRO',l:4.728,w:1.984,h:1.354,ax:[1.036/4.728,3.736/4.728],roof:[.15,.36,.50,.68],belt:.82,nose:.73,tail:.88,lights:'slim',head:'blade',wing:.20,cabin:'amg'},
 revuelto:{name:'Lamborghini Revuelto',l:4.947,w:2.033,h:1.16,ax:[.19,.79],roof:[.30,.43,.58,.72],belt:.65,nose:.43,tail:.81,lights:'y',head:'y',mid:true,cabin:'lambo'},
 gtr:{name:'Nissan GT-R Nismo',l:4.71,w:1.895,h:1.37,ax:[.21,.79],roof:[.18,.34,.56,.72],belt:.81,nose:.67,tail:.84,lights:'quad',head:'gtr',wing:.28,cabin:'gtr'},
 supra:{name:'Toyota GR Supra A90 Final Edition',l:4.38,w:1.865,h:1.292,ax:[.20,.78],roof:[.20,.36,.51,.66],belt:.77,nose:.54,tail:.78,lights:'supra',head:'six',wing:.13,cabin:'supra'},
 civic:{name:'Honda Civic Type R',l:4.594,w:1.89,h:1.401,ax:[.21,.79],roof:[.10,.26,.58,.75],belt:.80,nose:.66,tail:.85,lights:'civic',head:'blade',wing:.32,cabin:'civic'},
 rsq8:{name:'Audi RS Q8',l:5.012,w:1.998,h:1.694,ax:[.20,.80],roof:[.08,.22,.60,.76],belt:1.02,nose:.92,tail:1.02,lights:'audi',head:'blade',suv:true,rails:true,cabin:'audi'},
 g63:{name:'Mercedes-AMG G 63',l:4.87,w:1.984,h:1.97,ax:[.20,.79],roof:[.035,.07,.68,.74],belt:1.13,nose:1.10,tail:1.15,lights:'g63',head:'round',suv:true,box:true,spare:true,cabin:'g63'},
 raptor:{name:'Ford F-150 Raptor R',l:5.50,w:2.03,h:1.99,ax:[.17,.81],roof:[.34,.39,.62,.72],belt:1.18,nose:1.11,tail:1.16,lights:'raptor',head:'c',truck:true,suv:true,box:true,cabin:'raptor'},
 chiron:{name:'Bugatti Chiron Super Sport',l:4.54,w:2.038,h:1.212,ax:[.20,.80],roof:[.25,.40,.56,.70],belt:.69,nose:.48,tail:.67,lights:'bar',head:'four',mid:true,cabin:'bugatti'},
 jesko:{name:'Koenigsegg Jesko Absolut',l:4.61,w:2.03,h:1.21,ax:[.22,.79],roof:[.29,.40,.55,.70],belt:.65,nose:.44,tail:.66,lights:'jesko',head:'blade',fins:true,mid:true,cabin:'jesko'},
 zonda:{name:'Pagani Zonda F',l:4.43,w:2.055,h:1.141,ax:[.20,.79],roof:[.30,.43,.58,.73],belt:.64,nose:.49,tail:.68,lights:'zonda',head:'zonda',wing:.30,mid:true,cabin:'zonda'},
 miata:{name:'Mazda MX-5 Miata NA',l:3.97,w:1.675,h:1.235,ax:[.21,.79],roof:[.23,.37,.53,.65],belt:.67,nose:.56,tail:.63,lights:'miata',head:'popup',open:true,cabin:'miata'},
 hellcat:{name:'Dodge Challenger SRT Hellcat',l:5.027,w:1.923,h:1.46,ax:[.21,.79],roof:[.20,.34,.55,.70],belt:.90,nose:.80,tail:.89,lights:'hellcat',head:'quad',wing:.07,cabin:'hellcat'},
 batmobile:{name:'Batmobile · The Batman (2022)',l:5.25,w:2.12,h:1.38,ax:[.19,.80],roof:[.23,.36,.54,.69],belt:.82,nose:.63,tail:.80,lights:'bat',head:'blade',mid:true,cabin:'batmobile'}
};
const editions={
 porsche:{name:'Rennsport',base:'#e8e9e5',accent:'#d82637',second:'#184f9c',wheel:'#23252a',wing:.39},
 mustang:{name:'Ruby Cobra',base:'#ae182e',accent:'#151a22',wheel:'#bfc6cc'},
 corvette:{name:'C8.R Racing',base:'#e0cc1c',accent:'#3b4248',second:'#d12d38',wheel:'#20242a',wing:.32},
 amg:{name:'Orange Pulse',base:'#25292d',accent:'#f25a1c',wheel:'#191d22'},
 revuelto:{name:'Neon V12',base:'#513b9c',accent:'#ed5a19',second:'#118ca5',wheel:'#24202c'},
 gtr:{name:'Bayside Stripes',base:'#d9dfe3',accent:'#174e9b',wheel:'#d2d5d8'},
 supra:{name:'Street Artwork',base:'#2280b0',accent:'#ec468e',second:'#e9bf34',wheel:'#363443'},
 civic:{name:'Shark Graphic',base:'#9ea79d',accent:'#c1ae2d',second:'#bf3732',wheel:'#bc9633'},
 rsq8:{name:'Orange Contrast',base:'#ec681d',accent:'#22262b',wheel:'#24262a'},
 g63:{name:'Golden G',base:'#bb8b38',accent:'#24282c',wheel:'#bb913f'},
 raptor:{name:'Night Trail',base:'#50662b',accent:'#a2cc36',wheel:'#10171a',offroad:true},
 chiron:{name:'Divo Inspired',base:'#671630',accent:'#161a22',second:'#b33d2e',wheel:'#9d2433',wing:.26},
 jesko:{name:'Gold Carbon',base:'#b39c68',accent:'#222830',wheel:'#bfa263'},
 zonda:{name:'Violet Carbon',base:'#82768c',accent:'#262331',second:'#ac81d2',wheel:'#43374e'},
 miata:{name:'Twin-Turbo LS',base:'#bd3436',accent:'#272c31',wheel:'#9da5a8',exposed:true},
 hellcat:{name:'Toretto Inspired',base:'#181b1e',accent:'#b0b6b8',wheel:'#c6c8ca',blower:true},
 batmobile:{name:'Gothic Classic',base:'#171a1e',accent:'#4c545c',wheel:'#1c2026',classic:true},
 // v110.84: the Bumblebee look is a special edition of the Camaro and the Beetle (yellow, two black stripes)
 camaro:{name:'Bumblebee',base:'#f2b21a',accent:'#101316',wheel:'#1b1e22'},
 beetle:{name:'Bumblebee',base:'#f2c21e',accent:'#101316',wheel:'#eceff1'}
};
// An edition can select a genuinely different vehicle, with its own footprint,
// glasshouse, wheelbase, lighting, construction and cockpit identity.
const editionModels={
 porsche:{id:'rennsport',name:'Porsche 911 GT3 R Rennsport',l:4.45,w:2.05,h:1.30,ax:[.2568,.8202],roof:[.16,.33,.56,.70],belt:.76,nose:.59,tail:.76,wing:.43,cabin:'rennsport',race:true,head:'oval'},
 mustang:{id:'gt500_carbon',name:'Shelby GT500 Carbon Widebody',l:4.58,w:2.04,cabin:'mustang'},
 gtr:{id:'r34',name:'Nissan Skyline GT-R R34',l:4.60,w:1.785,h:1.36,ax:[.21,.79],roof:[.17,.32,.56,.73],belt:.82,nose:.70,tail:.83,head:'r34',lights:'quad',wing:.22,cabin:'r34'},
 corvette:{id:'c8r',name:'Chevrolet Corvette C8.R',l:4.630,w:2.05,h:1.16,ax:[.202095,.79],roof:[.30,.43,.59,.73],belt:.72,nose:.46,tail:.78,wing:.37,cabin:'c8r',race:true},
 chiron:{id:'divo',name:'Bugatti Divo',l:4.641,w:2.018,h:1.212,ax:[.21,.80],roof:[.24,.40,.55,.70],belt:.70,nose:.51,tail:.72,wing:.30,cabin:'divo',head:'divo',lights:'divo'},
 jesko:{id:'jesko_attack',name:'Koenigsegg Jesko Attack',l:4.61,w:2.03,h:1.21,wing:.43,fins:false,cabin:'jesko'},
 zonda:{id:'zonda_roadster',name:'Pagani Zonda Roadster Special',roof:[.25,.39,.55,.73],open:true,wing:.31,cabin:'zonda_roadster'},
 hellcat:{id:'charger',name:'Dodge Charger — Toretto Special',l:5.28,w:1.95,h:1.35,ax:[.22,.80],roof:[.14,.29,.52,.69],belt:.84,nose:.77,tail:.84,lights:'charger',head:'quad',wing:0,cabin:'charger'},
 batmobile:{id:'bat89',name:'Classic Batmobile',l:6.60,w:2.39,h:1.30,ax:[.19,.79],roof:[.27,.37,.48,.59],belt:.63,nose:.64,tail:.68,head:'bat89',lights:'bat89',cabin:'bat89'},
 raptor:{id:'raptortrax',name:'Ford RaptorTrax',l:5.60,w:2.04,h:2.15,ax:[.20,.80],roof:[.32,.38,.61,.71],head:'raptortrax',tracks:true,cabin:'raptortrax'}
};
for(const [id,model]of Object.entries(editionModels))editions[id].model=model;
editions.porsche.head='#89b4ff';
function solid(mesh,v,indices,material,color,orient=true){
 const center=v.reduce((s,p)=>add(s,p),[0,0,0]).map(n=>n/v.length);
 const faces=indices.map(ids=>{let n=norm(cross(sub(v[ids[1]],v[ids[0]]),sub(v[ids[2]],v[ids[0]])));const fc=ids.reduce((s,i)=>add(s,v[i]),[0,0,0]).map(n=>n/ids.length);if(orient&&dot(n,sub(fc,center))<0){ids=ids.slice().reverse();n=n.map(x=>-x);}return {i:ids,normal:n,material,color};});
 if(!orient){let volume=0;for(const f of faces)for(let j=1;j<f.i.length-1;j++)volume+=dot(v[f.i[0]],cross(v[f.i[j]],v[f.i[j+1]]))/6;if(volume<0)for(const f of faces){f.i.reverse();f.normal=f.normal.map(n=>-n);}}
 mesh.parts.push({v,faces,closed:true,material});
}
function box(m,x,y,z,w,h,l,mat='trim',color){const v=[];for(const Y of [y,y+h])for(const Z of [z-l/2,z+l/2])for(const X of [x-w/2,x+w/2])v.push([X,Y,Z]);solid(m,v,[[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]],mat,color);}
function beam(m,a,b,r,mat='trim',color){
 const axis=norm(sub(b,a)),u=norm(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u),points=[];
 for(const p of [a,b])for(let j=0;j<8;j++){const angle=j*PI/4;points.push(p.map((x,k)=>x+r*(u[k]*Math.cos(angle)+v[k]*Math.sin(angle))));}
 const faces=[Array.from({length:8},(_,i)=>i).reverse(),Array.from({length:8},(_,i)=>i+8)];for(let j=0;j<8;j++)faces.push([j,(j+1)%8,8+(j+1)%8,8+j]);solid(m,points,faces,mat,color);
}
function ovalSolid(m,center,size,mat='paint'){
 const v=[[center[0],center[1]-size[1],center[2]]],faces=[],rows=6,n=16;
 for(let row=1;row<rows;row++){const a=-PI/2+row/rows*PI;for(let j=0;j<n;j++){const b=j/n*2*PI;v.push([center[0]+size[0]*Math.cos(a)*Math.cos(b),center[1]+size[1]*Math.sin(a),center[2]+size[2]*Math.cos(a)*Math.sin(b)]);}}
 const top=v.length;v.push([center[0],center[1]+size[1],center[2]]);for(let j=0;j<n;j++){faces.push([0,1+j,1+(j+1)%n]);faces.push([top,1+(rows-2)*n+j,1+(rows-2)*n+(j+1)%n]);}
 for(let row=0;row<rows-2;row++)for(let j=0;j<n;j++){const a=1+row*n+j,b=1+row*n+(j+1)%n;faces.push([a,b,b+n,a+n]);}solid(m,v,faces,mat);
}
function patch(m,pts,mat,color){const n=norm(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])));m.parts.push({v:pts,faces:[{i:pts.map((_,i)=>i),normal:n,material:mat,color}],closed:false,material:mat,twoSided:true});}
function surfacePatch(m,pts,mat,color,axis=1,offset=.001){patch(m,pts,mat,color);Object.assign(m.parts[m.parts.length-1],{mountAxis:axis,mountOffset:offset});}
function surfaceLine(m,points,width,mat='seam',color,axis=1,offset){offset??=['head','tail'].includes(mat)?.004:mat==='metal'?.003:.0015;const normal=[0,0,0];normal[axis]=1;for(let j=1;j<points.length;j++){const a=points[j-1],b=points[j],side=norm(cross(sub(b,a),normal)).map(v=>v*width*.5);surfacePatch(m,[add(a,side),add(b,side),sub(b,side),sub(a,side)],mat,color,axis,offset);}}
function profileAt(points,u){for(let i=1;i<points.length;i++)if(u<=points[i][0]){const [a,x]=points[i-1],[b,y]=points[i];return mix(x,y,(u-a)/(b-a));}return points[points.length-1][1];}
function curvedProfile(points,u){for(let i=1;i<points.length;i++)if(u<=points[i][0]){const [a,p1]=points[i-1],[b,p2]=points[i],t=clamp((u-a)/(b-a),0,1),p0=points[Math.max(0,i-2)][1],p3=points[Math.min(points.length-1,i+1)][1];return clamp(.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t),Math.min(p1,p2),Math.max(p1,p2));}return points[points.length-1][1];}
function triangulate(ids,vertices){
 if(ids.length===3)return [ids];
 const n=cross(sub(vertices[ids[1]],vertices[ids[0]]),sub(vertices[ids[2]],vertices[ids[0]])),drop=Math.abs(n[0])>Math.abs(n[1])?(Math.abs(n[0])>Math.abs(n[2])?0:2):(Math.abs(n[1])>Math.abs(n[2])?1:2),axes=[0,1,2].filter(a=>a!==drop),p=ids.map(i=>axes.map(a=>vertices[i][a]));
 const area=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);let signed=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];signed+=a[0]*b[1]-b[0]*a[1];}const sign=signed<0?-1:1,remaining=ids.map((_,i)=>i),out=[];
 let guard=ids.length*ids.length;while(remaining.length>3&&guard-->0){let clipped=false;for(let j=0;j<remaining.length;j++){const a=remaining[(j+remaining.length-1)%remaining.length],b=remaining[j],c=remaining[(j+1)%remaining.length];if(area(p[a],p[b],p[c])*sign<1e-10)continue;
   if(remaining.some(i=>i!==a&&i!==b&&i!==c&&area(p[a],p[b],p[i])*sign>=-1e-10&&area(p[b],p[c],p[i])*sign>=-1e-10&&area(p[c],p[a],p[i])*sign>=-1e-10))continue;
   out.push([ids[a],ids[b],ids[c]]);remaining.splice(j,1);clipped=true;break;
  }if(!clipped)break;
 }
 if(remaining.length===3)out.push(remaining.map(i=>ids[i]));
 else for(let j=1;j<remaining.length-1;j++)out.push([ids[remaining[0]],ids[remaining[j]],ids[remaining[j+1]]]);
 return out;
}
function panel(m,pts,thickness=.018,mat='paint'){
 const n=norm(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]))),v=[...pts.map(p=>p.map((x,k)=>x-n[k]*thickness/2)),...pts.map(p=>p.map((x,k)=>x+n[k]*thickness/2))],count=pts.length,faces=[pts.map((_,i)=>i).reverse(),pts.map((_,i)=>i+count)];
 for(let j=0;j<count;j++)faces.push([j,(j+1)%count,(j+1)%count+count,j+count]);solid(m,v,faces,mat,undefined,false);
}
function ringX(m,x,y,z,inner,outer,width,mat='metal',color,steps=32){const v=[];for(const xx of [x-width/2,x+width/2])for(const r of [outer,inner])for(let j=0;j<steps;j++){const a=j/steps*PI*2;v.push([xx,y+Math.cos(a)*r,z+Math.sin(a)*r]);}const f=[];for(let j=0;j<steps;j++){const k=(j+1)%steps;f.push([j,k,2*steps+k,2*steps+j],[steps+j,3*steps+j,3*steps+k,steps+k],[j,steps+j,steps+k,k],[2*steps+j,2*steps+k,3*steps+k,3*steps+j]);}solid(m,v,f,mat,color,false);}
function roadTire(m,x,y,z,R,width,rimRadius,detail){
 // A closed annular rubber volume leaves the wheel centre genuinely open.
 // A solid capped cylinder forced earlier rims/brakes to sit outside the sidewall.
 const n=detail===0?16:detail===1?24:40,profile=[[-.50,rimRadius*1.005],[-.51,R*.85],[-.46,R*.97],[-.36,R],[.36,R],[.46,R*.97],[.51,R*.85],[.50,rimRadius*1.005],[.38,rimRadius*.985],[-.38,rimRadius*.985]],v=[],faces=[];
 for(let i=0;i<n;i++){const a=i/n*PI*2;for(const [xx,r]of profile)v.push([x+xx*width,y+Math.cos(a)*r,z+Math.sin(a)*r]);}
 const k=profile.length;for(let i=0;i<n;i++)for(let j=0;j<k;j++)faces.push([i*k+j,((i+1)%n)*k+j,((i+1)%n)*k+(j+1)%k,i*k+(j+1)%k]);solid(m,v,faces,'rubber',undefined,false);m.parts[m.parts.length-1].tire={center:[x,y,z],radius:R,width,rimRadius};
}
const LETTERS={P:[[[0,0],[0,1],[.7,1],[.85,.8],[.7,.54],[0,.54]]],O:[[[.15,0],[0,.2],[0,.8],[.15,1],[.7,1],[.85,.8],[.85,.2],[.7,0],[.15,0]]],R:[[[0,0],[0,1],[.7,1],[.85,.8],[.7,.54],[0,.54]],[[.42,.54],[.88,0]]],S:[[[.85,.85],[.7,1],[.15,1],[0,.8],[.15,.57],[.7,.43],[.85,.2],[.7,0],[.15,0],[0,.15]]],C:[[[.85,.85],[.7,1],[.15,1],[0,.75],[0,.25],[.15,0],[.7,0],[.85,.15]]],H:[[[0,0],[0,1]],[[.85,0],[.85,1]],[[0,.5],[.85,.5]]],E:[[[.85,0],[0,0],[0,1],[.85,1]],[[0,.5],[.7,.5]]],I:[[[.15,1],[.7,1]],[[.425,1],[.425,0]],[[.15,0],[.7,0]]],L:[[[0,1],[0,0],[.85,0]]],N:[[[0,0],[0,1],[.85,0],[.85,1]]],M:[[[0,0],[0,1],[.425,.5],[.85,1],[.85,0]]],'9':[[[.85,.55],[.7,.45],[.15,.45],[0,.6],[0,.85],[.15,1],[.7,1],[.85,.85],[.85,.15],[.7,0],[.05,0]]],'1':[[[.10,.73],[.43,1],[.43,0]]],T:[[[0,1],[.85,1]],[[.425,1],[.425,0]]],G:[[[.85,.8],[.7,1],[.15,1],[0,.75],[0,.25],[.15,0],[.7,0],[.85,.2],[.85,.5],[.5,.5]]],'3':[[[0,1],[.7,1],[.85,.8],[.7,.5],[.85,.25],[.7,0],[0,0]],[[.3,.5],[.7,.5]]]};
function meshLabel(m,text,origin,right,up,w,h,color='#d1d4d5',stroke=.002,mountAxis,mountOffset=.0045){const advance=w*1.3,start=-((text.length-1)*advance+w)/2;for(let j=0;j<text.length;j++)for(const path of LETTERS[text[j]]||[])for(let k=1;k<path.length;k++){const point=q=>origin.map((v,a)=>v+right[a]*(start+j*advance+q[0]*w)+up[a]*q[1]*h),a=point(path[k-1]),b=point(path[k]);if(mountAxis!==undefined)surfaceLine(m,[a,b],stroke*2,'accent',color,mountAxis,mountOffset);else beam(m,a,b,stroke,'metal',color);}}
Object.assign(LETTERS,{
 A:[[[0,0],[.425,1],[.85,0]],[[.18,.40],[.67,.40]]],B:[[[0,0],[0,1],[.65,1],[.85,.8],[.65,.53],[0,.53]],[[.65,.53],[.85,.28],[.65,0],[0,0]]],D:[[[0,0],[0,1],[.55,1],[.85,.75],[.85,.25],[.55,0],[0,0]]],F:[[[0,0],[0,1],[.85,1]],[[0,.55],[.7,.55]]],J:[[[.15,1],[.85,1]],[[.65,1],[.65,.18],[.5,0],[.15,0],[0,.18]]],K:[[[0,0],[0,1]],[[.85,1],[0,.45],[.85,0]]],Q:[[[.15,0],[0,.2],[0,.8],[.15,1],[.7,1],[.85,.8],[.85,.2],[.7,0],[.15,0]],[[.5,.3],[.95,-.1]]],U:[[[0,1],[0,.18],[.15,0],[.7,0],[.85,.18],[.85,1]]],V:[[[0,1],[.425,0],[.85,1]]],W:[[[0,1],[.18,0],[.425,.6],[.67,0],[.85,1]]],X:[[[0,0],[.85,1]],[[0,1],[.85,0]]],Y:[[[0,1],[.425,.5],[.85,1]],[[.425,.5],[.425,0]]],Z:[[[0,1],[.85,1],[0,0],[.85,0]]],
 '0':[[[.15,0],[0,.2],[0,.8],[.15,1],[.7,1],[.85,.8],[.85,.2],[.7,0],[.15,0]]],'2':[[[0,.8],[.15,1],[.7,1],[.85,.8],[.85,.65],[0,0],[.85,0]]],'4':[[[.65,0],[.65,1],[0,.3],[.85,.3]]],'5':[[[.85,1],[0,1],[0,.55],[.65,.55],[.85,.35],[.85,.2],[.7,0],[.15,0],[0,.15]]],'6':[[[.8,.9],[.65,1],[.2,1],[0,.7],[0,.18],[.15,0],[.7,0],[.85,.18],[.85,.43],[.7,.55],[.05,.55]]],'7':[[[0,1],[.85,1],[.2,0]]],'8':[[[.15,.5],[0,.7],[0,.85],[.15,1],[.7,1],[.85,.85],[.85,.7],[.7,.5],[.15,.5],[0,.3],[0,.15],[.15,0],[.7,0],[.85,.15],[.85,.3],[.7,.5]]],'.':[[[.38,0],[.48,0]]],'-':[[[0,.5],[.85,.5]]]
});
function loft(m,rings,mat='paint'){
 const n=rings[0].length,v=rings.flat(),faces=[];
 faces.push(Array.from({length:n},(_,j)=>j).reverse());
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++)faces.push([i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j]);
 faces.push(Array.from({length:n},(_,j)=>(rings.length-1)*n+j));
 solid(m,v,faces,mat,undefined,false);
 // The rings wind clockwise in the x/y plane; flip the whole solid if necessary.
 const p=m.parts[m.parts.length-1];let volume=0;for(const f of p.faces)for(let i=1;i<f.i.length-1;i++)volume+=dot(p.v[f.i[0]],cross(p.v[f.i[i]],p.v[f.i[i+1]]))/6;
 if(volume<0)for(const f of p.faces){f.i.reverse();f.normal=f.normal.map(x=>-x);}
 if(mat==='paint'){p.creaseCaps=true;subdivide(p);}
}
// Catmull-Clark smooths the continuous body shell while retaining a closed mesh.
function subdivide(part){
 const v=part.v,fp=part.faces.map(f=>f.i.reduce((s,i)=>add(s,v[i]),[0,0,0]).map(x=>x/f.i.length)),edges=new Map(),vf=v.map(()=>[]),ve=v.map(()=>new Set());
 let minZ=Infinity,maxZ=-Infinity;for(const p of v){minZ=Math.min(minZ,p[2]);maxZ=Math.max(maxZ,p[2]);}const cap=p=>part.creaseCaps&&(Math.abs(p[2]-minZ)<1e-8||Math.abs(p[2]-maxZ)<1e-8);
 for(let j=0;j<part.faces.length;j++){const f=part.faces[j];for(let k=0;k<f.i.length;k++){const a=f.i[k],b=f.i[(k+1)%f.i.length],key=[a,b].sort((a,b)=>a-b).join(',');if(!edges.has(key))edges.set(key,{a,b,faces:[]});edges.get(key).faces.push(j);vf[a].push(j);ve[a].add(key);ve[b].add(key);}}
 const out=v.map((p,i)=>{if(cap(p))return p.slice();const n=vf[i].length,F=vf[i].reduce((s,j)=>add(s,fp[j]),[0,0,0]).map(x=>x/n),R=[...ve[i]].reduce((s,key)=>{const e=edges.get(key);return add(s,add(v[e.a],v[e.b]).map(x=>x/2));},[0,0,0]).map(x=>x/ve[i].size);return p.map((x,k)=>(F[k]+2*R[k]+(n-3)*x)/n);});
 for(const e of edges.values()){e.index=out.length;out.push(cap(v[e.a])&&cap(v[e.b])&&Math.abs(v[e.a][2]-v[e.b][2])<1e-8?add(v[e.a],v[e.b]).map(x=>x*.5):add(add(v[e.a],v[e.b]),e.faces.reduce((s,j)=>add(s,fp[j]),[0,0,0])).map(x=>x/(2+e.faces.length)));}
 const fc=fp.map(p=>{out.push(p);return out.length-1;}),faces=[];
 for(let j=0;j<part.faces.length;j++){const f=part.faces[j];for(let k=0;k<f.i.length;k++){const a=f.i[k],b=f.i[(k+1)%f.i.length],prev=f.i[(k+f.i.length-1)%f.i.length],e=edges.get([a,b].sort((a,b)=>a-b).join(',')),pe=edges.get([a,prev].sort((a,b)=>a-b).join(',')),i=[a,e.index,fc[j],pe.index];faces.push({...f,i,normal:norm(cross(sub(out[i[1]],out[i[0]]),sub(out[i[2]],out[i[0]])))});}}
 part.v=out;part.faces=faces;
}
// Refine just the end caps, sharing every inserted boundary edge with the side
// skin. The caps can then be sculpted in depth without an open bumper seam.
function sculptFascias(part,L,frontDepth,rearDepth,detail,options={}){
 let front=-Infinity,rear=Infinity;for(const p of part.v){front=Math.max(front,p[2]);rear=Math.min(rear,p[2]);}
 const atEnd=z=>options.front!==false&&Math.abs(z-front)<1e-8||options.rear!==false&&Math.abs(z-rear)<1e-8;
 const cap=f=>f.i.every(i=>Math.abs(part.v[i][2]-front)<1e-8)&&options.front!==false||f.i.every(i=>Math.abs(part.v[i][2]-rear)<1e-8)&&options.rear!==false,step=options.step??(detail===0?.10:detail===1?.06:.03),original=part.v.slice(),v=part.v,vertices=new Map(v.map((p,i)=>[p.map(x=>x.toFixed(9)).join(':'),i])),out=[];
 const vertex=p=>{const key=p.map(x=>x.toFixed(9)).join(':');if(vertices.has(key))return vertices.get(key);vertices.set(key,v.length);v.push(p);return v.length-1;};
 const clip=(poly,axis,bound,sign)=>{const result=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=(a[axis]-bound)*sign,db=(b[axis]-bound)*sign;if(da>=-1e-11)result.push(a);if(da>1e-11&&db< -1e-11||da< -1e-11&&db>1e-11){const q=a.map((x,k)=>mix(x,b[k],da/(da-db)));q[axis]=bound;result.push(q);}}return result;};
 const fan=(points,f)=>{const ids=[];for(const p of points){const i=vertex(p);if(ids.at(-1)!==i)ids.push(i);}if(ids[0]===ids.at(-1))ids.pop();if(ids.length<3)return;const centre=vertex(ids.reduce((s,i)=>add(s,v[i]),[0,0,0]).map(x=>x/ids.length));for(let i=0;i<ids.length;i++)if(ids[i]!==centre&&ids[(i+1)%ids.length]!==centre&&Math.hypot(...cross(sub(v[ids[(i+1)%ids.length]],v[ids[i]]),sub(v[centre],v[ids[i]])))>1e-12)out.push({...f,i:[ids[i],ids[(i+1)%ids.length],centre]});};
 for(const f of part.faces){const points=f.i.map(i=>original[i]);if(cap(f)){
   const minX=Math.floor(Math.min(...points.map(p=>p[0]))/step),maxX=Math.floor(Math.max(...points.map(p=>p[0]))/step),minY=Math.floor(Math.min(...points.map(p=>p[1]))/step),maxY=Math.floor(Math.max(...points.map(p=>p[1]))/step);
   for(let x=minX;x<=maxX;x++)for(let y=minY;y<=maxY;y++){let poly=points;for(const [axis,bound,sign]of [[0,x*step,1],[0,(x+1)*step,-1],[1,y*step,1],[1,(y+1)*step,-1]]){poly=clip(poly,axis,bound,sign);if(poly.length<3)break;}if(poly.length>=3)fan(poly,f);}
  }else{
   const boundary=[];let changed=false;for(let j=0;j<points.length;j++){const a=points[j],b=points[(j+1)%points.length];boundary.push(a);if(Math.abs(a[2]-b[2])<1e-8&&atEnd(a[2])){const splits=[];for(const axis of [0,1])if(Math.abs(b[axis]-a[axis])>1e-9)for(let k=Math.ceil(Math.min(a[axis],b[axis])/step);k<=Math.floor(Math.max(a[axis],b[axis])/step);k++){const t=(k*step-a[axis])/(b[axis]-a[axis]);if(t>1e-8&&t<1-1e-8)splits.push(t);}splits.sort((a,b)=>a-b);let last=-1;for(const t of splits)if(Math.abs(t-last)>1e-8){boundary.push(a.map((x,k)=>mix(x,b[k],t)));last=t;changed=true;}}}if(changed)fan(boundary,f);else out.push(f);
  }
 }
 part.faces=out;
 // Optional outline snapping: cap vertices within half a grid step of a recess outline (or of
 // that outline offset inward by the wall width) move onto it, corners first, so diagonal
 // walls follow the true line instead of stair-stepping across the grid.
 // v110.47: options.snapRear does the same on the rear cap
 for(const [polys,capZ] of [[options.snap,front],[options.snapRear,rear]])if(polys){const corners=[],lines=[],r=step*.5,used=new Set(),e=options.snapEdge??step;
  for(const poly of polys)for(const P of [poly,offsetPoly(poly,e)])for(let j=0;j<P.length;j++){corners.push(P[j]);lines.push([P[j],P[(j+1)%P.length]]);}
  for(const p of part.v){if(Math.abs(p[2]-capZ)>1e-8)continue;let best=null,bd=r;
   for(const c of corners){const d=Math.hypot(p[0]-c[0],p[1]-c[1]);if(d<bd){bd=d;best=c;}}
   if(!best)for(const [a,b] of lines){const dx=b[0]-a[0],dy=b[1]-a[1],L2=dx*dx+dy*dy;if(!L2)continue;const t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L2,0,1),q=[a[0]+dx*t,a[1]+dy*t],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d<bd){bd=d;best=q;}}
   if(best){const key=best[0].toFixed(5)+','+best[1].toFixed(5)+','+(best===corners.find(c=>c===best)?'c':Math.round(p[0]/step)+':'+Math.round(p[1]/step));if(!used.has(key)){used.add(key);p[0]=best[0];p[1]=best[1];}}}
  part.faces=part.faces.filter(f=>{const [A,B,C]=f.i.map(i=>part.v[i]);return Math.hypot(...cross(sub(B,A),sub(C,A)))>1e-10;});}
 const blend=options.blend??.55;for(const p of part.v){const sign=Math.sign(p[2]);if(sign>0&&options.front===false||sign<0&&options.rear===false)continue;const t=clamp((sign>0?p[2]-(front-blend):(rear+blend)-p[2])/blend,0,1),weight=t*t*(3-2*t),onCap=Math.abs(p[2]-(sign>0?front:rear))<1e-8;p[2]-=sign*weight*(sign>0?frontDepth(p[0],p[1],onCap):rearDepth(p[0],p[1],onCap));}// onCap: the finely gridded end face (recesses belong there only)
 for(const f of part.faces)f.normal=norm(cross(sub(part.v[f.i[1]],part.v[f.i[0]]),sub(part.v[f.i[2]],part.v[f.i[0]])));
 part.sculptedFascias=true;
}
// Sharp-edged recess under a convex polygon (any winding): full depth inside, a short
// wall of width `edge` at the boundary.
function polyRecessE(x,y,poly,depth,edge=.02){
 const c=poly.reduce((s,p)=>[s[0]+p[0]/poly.length,s[1]+p[1]/poly.length],[0,0]);let d=-Infinity;
 for(let j=0;j<poly.length;j++){const a=poly[j],b=poly[(j+1)%poly.length];let nx=b[1]-a[1],ny=a[0]-b[0];const l=Math.hypot(nx,ny)||1;nx/=l;ny/=l;if((c[0]-a[0])*nx+(c[1]-a[1])*ny>0){nx=-nx;ny=-ny;}d=Math.max(d,(x-a[0])*nx+(y-a[1])*ny);}
 return depth*clamp(-d/edge,0,1);
}
// Parallel inward offset of a convex polygon (any winding) by d.
function offsetPoly(poly,d){const n=poly.length,c=poly.reduce((s,p)=>[s[0]+p[0]/n,s[1]+p[1]/n],[0,0]),L=[];
 for(let j=0;j<n;j++){const a=poly[j],b=poly[(j+1)%n];let nx=b[1]-a[1],ny=a[0]-b[0];const l=Math.hypot(nx,ny)||1;nx/=l;ny/=l;if((c[0]-a[0])*nx+(c[1]-a[1])*ny<0){nx=-nx;ny=-ny;}L.push([a[0]+nx*d,a[1]+ny*d,b[0]-a[0],b[1]-a[1]]);}
 return L.map((A,j)=>{const B=L[(j+n-1)%n],den=A[2]*B[3]-A[3]*B[2];if(Math.abs(den)<1e-12)return [A[0],A[1]];const t=((B[0]-A[0])*B[3]-(B[1]-A[1])*B[2])/den;return [A[0]+A[2]*t,A[1]+A[3]*t];});}
function roundedRecess(x,y,cx,cy,w,h,r,depth){
 const dx=Math.abs(x-cx)-(w*.5-r),dy=Math.abs(y-cy)-(h*.5-r),distance=Math.hypot(Math.max(0,dx),Math.max(0,dy))+Math.min(Math.max(dx,dy),0)-r,t=clamp(-distance/.060,0,1);return depth*t*t*(3-2*t);
}
// Actual surface intersection for supports, lamps and exhaust roots after the
// bumper has been shaped. An old constant end plane would leave them floating.
function fasciaSampler(part,sign){
 const tris=[];for(const f of part.faces)if(f.normal[2]*sign>.001)for(const ids of triangulate(f.i,part.v)){const p=ids.map(i=>part.v[i]),n=cross(sub(p[1],p[0]),sub(p[2],p[0]));if(n[2]*sign>1e-9)tris.push({p,n,d:dot(n,p[0])});}
 return (x,y)=>{let best=sign>0?-Infinity:Infinity;for(const {p,n,d}of tris){const z=(d-n[0]*x-n[1]*y)/n[2],q=[x,y,z];let inside=true;for(let j=0;j<3;j++)if(dot(cross(sub(p[(j+1)%3],p[j]),sub(q,p[j])),n)<-1e-10*dot(n,n)){inside=false;break;}if(inside)best=sign>0?Math.max(best,z):Math.min(best,z);}if(!Number.isFinite(best))throw Error('Bumper accessory has no supporting skin at '+[x,y]);return best;};
}
function raceNumber(m,text,origin,right,up,width,height,axis){
 const point=([x,y],j)=>origin.map((v,k)=>v+right[k]*((j-(text.length-1)*.5)*width*1.18+(x-.5)*width)+up[k]*y*height),polygon=(pts,j)=>surfacePatch(m,pts.map(p=>point(p,j)),'accent','#f3f3ed',axis,.0045);
 for(let j=0;j<text.length;j++)if(text[j]==='1')polygon([[.08,.72],[.08,.86],[.48,1],[.74,1],[.74,0],[.46,0],[.46,.77]],j);
 else if(text[j]==='9'){
  const outer=[],inner=[];for(let i=0;i<40;i++){const a=i/40*PI*2;outer.push([.50+Math.cos(a)*.48,.715+Math.sin(a)*.285]);inner.push([.50+Math.cos(a)*.245,.715+Math.sin(a)*.145]);}
  for(let i=0;i<outer.length;i++)polygon([outer[i],outer[(i+1)%outer.length],inner[(i+1)%outer.length],inner[i]],j);polygon([[.71,.58],[1,.66],[.91,.39],[.42,0],[.05,0]],j);
 }
}
function cylinder(m,x,y,z,r,width,mat='rubber',color,segments=32){
 const v=[];for(const X of [x-width/2,x+width/2])for(let i=0;i<segments;i++){const a=i/segments*PI*2;v.push([X,y+Math.cos(a)*r,z+Math.sin(a)*r]);}
 const faces=[Array.from({length:segments},(_,i)=>i),Array.from({length:segments},(_,i)=>segments+i).reverse()];
 for(let i=0;i<segments;i++)faces.push([i,(i+1)%segments,segments+(i+1)%segments,segments+i]);solid(m,v,faces,mat,color);
}
function trackUnit(m,x,z,detail){
 const path=[[-.70,.025],[.70,.025],[.79,.13],[.78,.28],[.22,.99],[.10,1.07],[-.10,1.07],[-.22,.99],[-.78,.28],[-.79,.13]],n=path.length,width=.38,center=[0,.43],v=[];
 for(const [X,inner]of [[x-width/2,false],[x-width/2,true],[x+width/2,false],[x+width/2,true]])for(const [Z,Y]of path){const f=inner?.84:1;v.push([X,center[1]+(Y-center[1])*f,z+Z*f]);}
 const faces=[];for(let i=0;i<n;i++){const j=(i+1)%n;faces.push([i,j,2*n+j,2*n+i],[n+i,3*n+i,3*n+j,n+j],[i,n+i,n+j,j],[2*n+i,2*n+j,3*n+j,3*n+i]);}solid(m,v,faces,'rubber',undefined,false);
 const blue='#168fc2',side=Math.sign(x);
 cylinder(m,x,.77,z,.30,.30,'metal',blue,24);cylinder(m,x+side*.17,.77,z,.12,.02,'metal','#bcc4ca',20);
 for(let i=-2;i<=2;i++){const zz=z+i*.26;cylinder(m,x,.20,zz,.17,.32);cylinder(m,x+side*.18,.20,zz,.065,.02,'metal',blue,16);}
 for(const dz of [-.55,.55]){beam(m,[x+side*.2,.77,z],[x+side*.2,.20,z+dz],.055,'metal',blue);beam(m,[x+side*.2,.20,z+dz],[x+side*.2,.20,z],.035,'metal',blue);}
 beam(m,[x,.77,z],[x-side*.25,1.03,z],.055,'metal',blue);
 if(detail>0){(m.treads||(m.treads=[])).push({x,z,width,path});treadBeams(m,{x,z,width,path},0);}
}
// Tread blocks every ~8 cm around the belt, offset along the loop by `phase` (0..1 of a pitch)
// so the belt can be shown revolving. Each block is tagged so a shifted copy can replace it.
const TREAD_PITCH=.08;
function treadBeams(m,t,phase){const {x,z,width,path}=t,n=path.length,len=[];let per=0;for(let i=0;i<n;i++){const a=path[i],b=path[(i+1)%n];len.push(Math.hypot(b[0]-a[0],b[1]-a[1]));per+=len[i];}
 const count=Math.round(per/TREAD_PITCH),step=per/count;
 for(let k=0;k<count;k++){let d=((k+phase)*step)%per,i=0;while(d>len[i]){d-=len[i];i=(i+1)%n;}const a=path[i],b=path[(i+1)%n],u=len[i]?d/len[i]:0,Y=mix(a[1],b[1],u),Z=z+mix(a[0],b[0],u),st=m.parts.length;
  beam(m,[x-width*.55,Y,Z],[x+width*.55,Y,Z],.018,'rubber','#2a3033');for(const p of m.parts.slice(st)){p.tread=true;p.component='wheel';}}}
// Shifted copies of a tracked vehicle for animating its belts (cached per phase step).
// Pre-upload a mesh to the GPU (normals, buffer) so the first in-game frame doesn't stall.
function warmProxy(m){try{const p=farProxy(m),g=gpuRenderer();if(p&&g&&g.static)staticBuffer(g,p);}catch(e){}}
function warm(m){if(!m)return;try{const g=gpuRenderer();if(g&&g.static)staticBuffer(g,m);else smoothNormals(m);}catch(e){}}
function trackVariant(m,k,steps=8){if(!m||!m.treads||!m.treads.length)return m;k=((k%steps)+steps)%steps;if(!k)return m;const cache=m._treadVariants||(m._treadVariants=[]);if(cache[k])return cache[k];
 const v={...m,parts:m.parts.filter(p=>!p.tread),_faces:null,_triangles:null,_gpuData:null,_vbo:null,_treadVariants:null,_glow:null};for(const t of m.treads)treadBeams(v,t,k/steps);return cache[k]=v;}
function capsuleLight(m,x,y,z,w,h,front,mat){
 const pts=[];for(let i=0;i<24;i++){const a=i/24*2*PI;pts.push([x+Math.cos(a)*w/2,y+Math.sin(a)*h/2,z]);}if(front)pts.reverse();patch(m,pts,mat);
}
function outline(m,points,width,mat='trim'){for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1],d=sub(b,a);const offset=norm(cross(d,[0,0,1])).map(v=>v*width/2);patch(m,[add(a,offset),add(b,offset),sub(b,offset),sub(a,offset)],mat);}}
function mountSurfaces(m,skins=m.parts.slice(0,2)){
 // Clip onto the actual skin triangles. Sampling only vertices allowed a decal
 // interior to bridge a fender crease, or bury an LED strip under its own lens.
 const triangles=[];for(const body of skins)for(const f of body.faces)for(const ids of triangulate(f.i,body.v)){const p=ids.map(i=>body.v[i]),normal=norm(cross(sub(p[1],p[0]),sub(p[2],p[0])));triangles.push({p,normal,min:[0,1,2].map(i=>Math.min(...p.map(v=>v[i]))),max:[0,1,2].map(i=>Math.max(...p.map(v=>v[i])))});}
 const indexes=new Map(),cell=.16;
 const indexFor=(axis,sign)=>{const key=axis+':'+sign;if(indexes.has(key))return indexes.get(key);const [a,b]=[0,1,2].filter(x=>x!==axis),buckets=new Map();for(const t of triangles){if(t.normal[axis]*sign<(axis===2&&m.endFacing?m.endFacing:1e-7))continue;for(let i=Math.floor(t.min[a]/cell);i<=Math.floor(t.max[a]/cell);i++)for(let j=Math.floor(t.min[b]/cell);j<=Math.floor(t.max[b]/cell);j++){const key=i+','+j;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(t);}}const index={a,b,buckets};indexes.set(key,index);return index;};
 const clip=(poly,distance,inside=true)=>{const out=[];for(let j=0;j<poly.length;j++){const A=poly[j],B=poly[(j+1)%poly.length],da=distance(A)*(inside?1:-1),db=distance(B)*(inside?1:-1),a=da>=0,b=db>=0;if(a)out.push(A);if(a!==b){const u=clamp(da/(da-db),0,1);out.push(A.map((x,k)=>mix(x,B[k],u)));}}return out;};
 const visibleSkin=(t,axis,sign)=>{
  const key=axis+':'+sign;t.visible??=new Map();if(t.visible.has(key))return t.visible.get(key);const {a,b,buckets}=indexFor(axis,sign),area=(p,q,r)=>(q[a]-p[a])*(r[b]-p[b])-(q[b]-p[b])*(r[a]-p[a]),pool=new Set();
  for(let i=Math.floor(t.min[a]/cell);i<=Math.floor(t.max[a]/cell);i++)for(let j=Math.floor(t.min[b]/cell);j<=Math.floor(t.max[b]/cell);j++)for(const q of buckets.get(i+','+j)||[])pool.add(q);
  const valid=poly=>{if(poly.length<3)return false;let size=0;for(let j=1;j<poly.length-1;j++)size+=area(poly[0],poly[j],poly[j+1]);return Math.abs(size)>1e-12;};
  let pieces=[t.p];for(const q of pool){if(q===t||q.min[a]>=t.max[a]-1e-10||q.max[a]<=t.min[a]+1e-10||q.min[b]>=t.max[b]-1e-10||q.max[b]<=t.min[b]+1e-10)continue;
   const origin=dot(q.normal,q.p[0]),depth=p=>sign*((origin-q.normal[a]*p[a]-q.normal[b]*p[b])/q.normal[axis]-p[axis])-1e-8;if(t.p.every(p=>depth(p)<=0))continue;
   const direction=Math.sign(area(...q.p)),planes=q.p.map((p,j)=>r=>area(p,q.p[(j+1)%3],r)*direction);planes.push(depth);const next=[];
   for(const piece of pieces){let overlap=piece;for(const plane of planes){overlap=clip(overlap,plane);if(!valid(overlap))break;}if(!valid(overlap)){next.push(piece);continue;}
    let remaining=piece;for(const plane of planes){const outside=clip(remaining,plane,false);if(valid(outside))next.push(outside);remaining=clip(remaining,plane);if(!valid(remaining))break;}
   }pieces=next;if(!pieces.length)break;
  }t.visible.set(key,pieces);return pieces;
 };
 for(const part of m.parts){if(part.closed||part.mounted||!part.faces.length||!['accent','seam'].includes(part.material)&&part.mountAxis===undefined)continue;
  const axis=part.mountAxis??(Math.abs(part.faces[0].normal[0])>.7?0:1),sign=axis===0?(part.v[0][0]>0?1:-1):axis===2?(part.v[0][2]>0?1:-1):1,offset=part.mountOffset??.0006,original=part.faces[0],source=part.v,{a,b,buckets}=indexFor(axis,sign),v=[],faces=[],vertices=new Map(),area=(p,q,r)=>(q[a]-p[a])*(r[b]-p[b])-(q[b]-p[b])*(r[a]-p[a]);
  const vertex=p=>{const q=p.slice();q[axis]+=sign*offset;const key=q.map(x=>x.toFixed(9)).join(':');if(vertices.has(key))return vertices.get(key);vertices.set(key,v.length);v.push(q);return v.length-1;};
  for(const ids of triangulate(original.i,source)){
   const decal=ids.map(i=>source[i]),direction=Math.sign(area(...decal));if(!direction)continue;const min=[Math.min(...decal.map(p=>p[a])),Math.min(...decal.map(p=>p[b]))],max=[Math.max(...decal.map(p=>p[a])),Math.max(...decal.map(p=>p[b]))],pool=new Set();
   for(let i=Math.floor(min[0]/cell);i<=Math.floor(max[0]/cell);i++)for(let j=Math.floor(min[1]/cell);j<=Math.floor(max[1]/cell);j++)for(const t of buckets.get(i+','+j)||[])pool.add(t);
   for(const t of pool){if(t.min[a]>max[0]||t.max[a]<min[0]||t.min[b]>max[1]||t.max[b]<min[1])continue;for(const skin of visibleSkin(t,axis,sign)){let poly=skin;
    for(let edge=0;edge<3&&poly.length;edge++){const p=decal[edge],q=decal[(edge+1)%3],clipped=[];for(let j=0;j<poly.length;j++){const A=poly[j],B=poly[(j+1)%poly.length],da=area(p,q,A)*direction,db=area(p,q,B)*direction,inside=da>=-1e-12,next=db>=-1e-12;if(inside)clipped.push(A);if(inside!==next){const u=clamp(da/(da-db),0,1);clipped.push(A.map((x,k)=>mix(x,B[k],u)));}}poly=clipped;}
    for(let j=poly.length-1;j>=0&&poly.length>=3;j--){const prev=poly[(j+poly.length-1)%poly.length],point=poly[j],next=poly[(j+1)%poly.length];if(Math.hypot(...sub(point,prev))<1e-9||Math.abs(area(prev,point,next))<1e-12)poly.splice(j,1);}
    if(poly.length>=3){const i=poly.map(vertex);faces.push({...original,i,normal:t.normal});}}
   }
  }
  part.v=v;part.faces=faces;part.mounted=true;part.clippedToSkin=true;part.mountAxis=axis;part.mountOffset=offset;part.mountSign=sign;
 }
}





































































/* ===== FLEET (generated bodies) ===== */

/* ---------------------------------------------------------------------------
 * Fleet generator: turns side-photo measurements into section tables.
 * P (photo px, any orientation): tipF/tipR/axF/axR x, ground y, roofY,
 *   top:[[x,y]...] centreline silhouette, belt:[[x,y]...] glass base line,
 *   shoulder:[[x,y]...] wing/shoulder crest, ws/roofF/roofR/rw x of windscreen
 *   base, roof front, roof rear and rear-glass base.
 * D (metres): L, H, wb, Wf, Wr (max half widths front/rear), waist, roof
 *   (roof half width), aBase, cBase, beltIn, crestIn, hood (hood edge
 *   fraction), floor, sill, noseBottom, tailBottom, yw, fr/rr (plan corner
 *   lengths), tipF/tipR plan fractions, wheels:[{R,width,rim,x}] f/r, archGap.
 * Lengths: official wheelbase; overall length ~4% under official (the
 * user's preferred compact proportion) split front/rear as in the photo.
 * ------------------------------------------------------------------------- */
function fleetSpec(P,D){
 const ohF=Math.abs(P.axF-P.tipF),ohR=Math.abs(P.tipR-P.axR),oh=D.L-D.wb,fOH=oh*ohF/(ohF+ohR),rOH=oh-fOH,half=D.L/2,zF=half-fOH,zR=zF-D.wb;
 const zx=x=>{const s=Math.sign(P.tipR-P.tipF),t=(x-P.tipF)*s;const a=0,b=Math.abs(P.axF-P.tipF),c=Math.abs(P.axR-P.tipF),d=Math.abs(P.tipR-P.tipF);
  if(t<=b)return half-(t/b)*fOH;if(t<=c)return zF-(t-b)/(c-b)*D.wb;return zR-(t-c)/(d-c)*rOH;};
 const sv=D.H/(P.ground-P.roofY),yy=y=>(P.ground-y)*sv,pts=a=>a.map(([x,y])=>[zx(x),yy(y)]).sort((p,q)=>p[0]-q[0]);
 const top=pts(P.top),belt=pts(P.belt),shoulder=pts(P.shoulder),ws=zx(P.ws),rw=zx(P.rw),roofF=zx(P.roofF),roofR=zx(P.roofR),prof=curvedProfile;
 const yTopT=z=>prof(top,z),beltT=z=>prof(belt,z),shT=z=>prof(shoulder,z);
 const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
 const cb=D.cabBlend??.14,cab=z=>smooth((ws+cb-z)/cb)*smooth((z-rw+cb)/cb); // 1 inside the glasshouse
 const plan=z=>{const fr=D.fr,rr=D.rr;let k=1;if(z>half-fr){const t=(z-(half-fr))/fr;k=mix(1,D.tipF,Math.pow(t,D.pf||2.2));}else if(z<-half+rr){const t=((-half+rr)-z)/rr;k=mix(1,D.tipR,Math.pow(t,D.pr||2.2));}
  const base=mix(D.Wr,D.Wf,smooth((z-zR)/(zF-zR)));const waist=1-D.waist*Math.exp(-Math.pow((z-(zF+zR)/2)/((zF-zR)*.28),2));return base*waist*k;};
 const roofHalf=z=>{const pts=[[rw,D.cBase],[roofR,D.roof-.01],[(roofF+roofR)/2,D.roof],[roofF,D.roof+.01],[ws,D.aBase]].sort((a,b)=>a[0]-b[0]);return curvedProfile(pts,clamp(z,rw,ws));};
 const S={l:D.L,flatFront:!!D.flatFront,angular:!!D.angular,crease:D.angular?.8:undefined/* v110.84: .94 left angular bodies (C8, Revuelto) in flat facets */,archShape:D.archShape,endRound:D.endRound||.05,endRoundRear:D.endRoundRear||.06,zF,zR,
  arches:[{z:zF,y:D.wheels[0].R,r:D.wheels[0].R+(D.archGap||.045),wall:D.wall||.6},{z:zR,y:D.wheels[1].R,r:D.wheels[1].R+(D.archGap||.045),wall:D.wall||.6}],
  W:plan,
  yb:z=>z>half-.35?mix(D.floor,D.noseBottom,smooth((z-(half-.35))/.35)):z<-half+.35?mix(D.floor,D.tailBottom,smooth(((-half+.35)-z)/.35)):D.floor,
  ys:z=>z>half-.35?mix(D.sill,D.noseBottom+.06,smooth((z-(half-.35))/.35)):z<-half+.35?mix(D.sill,D.tailBottom+.07,smooth(((-half+.35)-z)/.35)):D.sill,
  yw:z=>typeof D.yw==='number'?D.yw:curvedProfile(D.yw,z),
  yc:z=>shT(z),
  xc:z=>plan(z)-mix(D.crestInH??.10,D.crestIn,cab(z)),
  x6:z=>mix(plan(z)*(D.hood??.62),plan(z)-D.crestIn-.025,cab(z)),
  y6:z=>mix(mix(shT(z),yTopT(z),.45),shT(z)+.012,cab(z)),
  x7:z=>mix(plan(z)*(D.hood??.62)*.6,plan(z)-D.beltIn,cab(z)),
  y7:z=>mix(yTopT(z)-.006,Math.max(beltT(z),shT(z)+.018),cab(z)),
  x8:z=>mix(.18,roofHalf(z),cab(z)),
  d8:z=>mix(.004,D.roofDrop??.05,cab(z)),
  yTop:yTopT,counts:D.counts};
 S.map={zx,yy,ws,rw,roofF,roofR,zF,zR,half};return S;
}
// Shared builder for generated bodies: skin, glass from the DLO, wheels and a details callback.
function buildGenerated(o,paint,ed,detail){
 const S=o.spec,L=S.l,half=L/2,m={id:o.id,variantId:o.variantId||o.id,name:o.name,l:L,w:o.w,h:o.h,paint:o.paint||paint,edition:ed,cabin:o.cabin,parts:[]};
 const body=skinBody(m,S,detail),sec=m.section;
 const ctx={m,S,sec,half,zF:S.zF,zR:S.zR,detail,glass:'#18242e',frame:'#101418',dark:'#07090b',carbon:'#1b1f24',ed};
 if(o.dlo)for(const s of [-1,1]){decal.side(m,s,o.dlo.frame,'trim',ctx.frame,.0012);for(const g of o.dlo.glass)decal.side(m,s,g,'glass',ctx.glass,.0022);}
 if(o.windscreen){decal.top(m,o.windscreen.frame,'trim',ctx.frame,.0012);decal.top(m,o.windscreen.glass,'glass',ctx.glass,.0022);}
 if(o.rearGlass){decal.top(m,o.rearGlass.frame,'trim',ctx.frame,.0012);decal.top(m,o.rearGlass.glass,'glass',ctx.glass,.0022);}
 o.details&&o.details(ctx);
 for(const s of [-1,1])for(const [i,z]of [[0,S.zF],[1,S.zR]]){const w=o.wheels[i];wheelSet(m,{...o.wheelStyle,...w,side:s,x:s*w.x,z},detail);}
 if(o.endFacing)m.endFacing=o.endFacing;mountSurfaces(m,[body]);delete m.endFacing;delete m.decalSkin;m.bounds={min:[-o.w/2-.1,0,-half-.25],max:[o.w/2+.1,o.h+.15,half+.15]};return m;
}
// Glass derived from the generated glasshouse: DLO from photo px, screens from the spec.
function autoGlass(S,P,D){
 const M=S.map,px=a=>a.map(([x,y])=>[M.zx(x),M.yy(y)]),r=D.roof,a=D.aBase,c=D.cBase;
 return {dlo:P.dlo?{frame:px(P.dlo),glass:P.glass.map(px)}:null,
  windscreen:{frame:[[-a,M.ws+.02],[0,M.ws+.06],[a,M.ws+.02],[r+.012,M.roofF-.01],[-r-.012,M.roofF-.01]],glass:[[-a+.04,M.ws+.01],[a-.04,M.ws+.01],[r-.02,M.roofF+.005],[-r+.02,M.roofF+.005]]},
  rearGlass:D.noRearGlass?null:{frame:[[-r+.01,M.roofR+.01],[r-.01,M.roofR+.01],[c,M.rw+.02],[-c,M.rw+.02]],glass:[[-r+.04,M.roofR-.01],[r-.04,M.roofR-.01],[c-.035,M.rw+.05],[-c+.035,M.rw+.05]]}};
}
const sidePx=(S,pts)=>pts.map(([x,y])=>[S.map.zx(x),S.map.yy(y)]);
// Metre-based profile (distance d from the front tip, height h) for cars measured from
// dimensions rather than a photo; converted to the photo-px form fleetSpec expects.
function fleetSpecM(PM,D){
 const k=1000,X=d=>d*k,Y=h=>k*3-h*k,conv=a=>a.map(([d,h])=>[X(d),Y(h)]);
 const P={tipF:0,tipR:X(D.L),axF:X(PM.fOH),axR:X(PM.fOH+D.wb),ground:k*3,roofY:Y(D.H),top:conv(PM.top),belt:conv(PM.belt),shoulder:conv(PM.shoulder),ws:X(PM.ws),roofF:X(PM.roofF),roofR:X(PM.roofR),rw:X(PM.rw),
  dlo:PM.dlo?conv(PM.dlo):null,glass:(PM.glass||[]).map(conv)};
 const S=fleetSpec(P,D);S.P=P;S.map.zm=d=>S.map.zx(d*k);return S;
}
const pairF=(m,poly,mat,col,off)=>{for(const s of [-1,1])decal.front(m,poly.map(([x,y])=>[s*x,y]),mat,col,off);};
const pairR=(m,poly,mat,col,off)=>{for(const s of [-1,1])decal.rear(m,poly.map(([x,y])=>[s*x,y]),mat,col,off);};
const sides=(m,poly,mat,col,off)=>{for(const s of [-1,1])decal.side(m,s,poly,mat,col,off);};
function stdBody(c,o){
 const {m,sec,frame,carbon}=c;
 for(const s of [-1,1]){
  for(const z of o.cuts||[])surfaceLine(m,[[s*3,o.cutTop??.9,z],[s*3,.55,z+.03],[s*3,(o.sillTop??.24),z-.02]],.006,'seam','#2c343b',0,.001);
  if(o.handle)decal.side(m,s,[[o.handle[0],o.handle[1]],[o.handle[0]-.18,o.handle[1]],[o.handle[0]-.18,o.handle[1]+.018],[o.handle[0],o.handle[1]+.018]],'metal','#8b949b',.0014);
  if(o.sill)decal.side(m,s,[[o.sill[0],o.sill[2]],[o.sill[1],o.sill[2]],[o.sill[1],o.sill[3]],[o.sill[0],o.sill[3]]],'trim',o.sillCol||carbon,.0012);
  if(o.mirror){const z=o.mirror[0],y=c.S.y7(z)-.03,x=Math.max(sideX(sec,z,y),c.S.x7(z)+.03);doorMirror(m,s,[s*x,y,z],{reach:o.mirror[2]||.12,w:o.mirror[3]||.19,h:o.mirror[4]||.10,lift:.05,stalk:frame,color:o.mirrorCol,detail:c.detail});}
 }
}
// Open cockpit: dark tub seen from above, seats, a raked windscreen in a frame.
function openCockpit(c,o){
 const {m,sec,frame}=c,st=m.parts.length,y=z=>topY(sec,z,0);
 decal.top(m,roundRect(0,(o.z0+o.z1)/2,o.x*2,o.z0-o.z1,.10,4),'trim','#15181c',.002);
 for(const s of o.seats||[-1,1]){const x=s*o.seatX,zb=o.z1+.12,yb=o.floorY;box(m,x,yb+.02,zb+.20,.44,.14,.42,'trim','#1f2328');box(m,x,yb+.12,zb+.02,.42,.46,.10,'trim','#1f2328');box(m,x,yb+.58,zb,.22,.12,.08,'trim','#1f2328');}
 if(o.wheel)box(m,-o.seatX,o.floorY+.30,o.z0-.25,.32,.28,.04,'trim','#111417');
 const yb=y(o.screen.z)-.01,zt=o.screen.z-o.screen.h/Math.tan(o.screen.rake),yt=yb+o.screen.h,hw=o.screen.w,hwt=hw-.06;
 patch(m,[[-hw,yb,o.screen.z],[hw,yb,o.screen.z],[hwt,yt,zt],[-hwt,yt,zt]],'glass');m.parts[m.parts.length-1].faces[0].color='#2a4050';
 patch(m,[[-hwt,yt,zt],[hwt,yt,zt],[hw,yb,o.screen.z],[-hw,yb,o.screen.z]],'glass');m.parts[m.parts.length-1].faces[0].color='#2a4050';
 for(const s of [-1,1])beam(m,[s*hw,yb,o.screen.z],[s*hwt,yt,zt],.022,'trim',o.frameCol||frame);beam(m,[-hwt,yt,zt],[hwt,yt,zt],.022,'trim',o.frameCol||frame);
 if(o.hoops)for(const s of [-1,1]){const x=s*o.seatX,z=o.z1+.02;beam(m,[x-.18,y(z),z],[x-.14,y(z)+.32,z],.03,'metal','#8f979d');beam(m,[x+.18,y(z),z],[x+.14,y(z)+.32,z],.03,'metal','#8f979d');beam(m,[x-.14,y(z)+.32,z],[x+.14,y(z)+.32,z],.03,'metal','#8f979d');}
 if(o.tonneau)box(m,0,y(o.tonneau)+.05,o.tonneau,o.x*1.8,.10,.18,'trim','#202428');
}

// Photo-pixel measurements -> metre profile. Horizontal mapping is piecewise between
// the measured tips and axles so the target overhangs/wheelbase are exact.
function pxPM(c,L){
 const s=Math.sign(c.axR-c.axF),a=Math.abs(c.axF-c.x0),b=Math.abs(c.axR-c.x0),e=Math.abs(c.x1-c.x0);
 const d=x=>{const t=(x-c.x0)*s;return t<=a?t/a*c.fOH:t<=b?c.fOH+(t-a)/(b-a)*c.wb:c.fOH+c.wb+(t-b)/(e-b)*c.rOH;};
 const h=y=>(c.ground-y)*c.kv,P=a=>a.map(([x,y])=>[d(x),h(y)]),srt=a=>{const r=P(a).sort((p,q)=>p[0]-q[0]);for(let i=1;i<r.length;i++)if(r[i][0]<=r[i-1][0]+1e-4)r[i][0]=r[i-1][0]+1e-3;return r;};
 return {fOH:c.fOH,top:srt(L.top),belt:srt(L.belt),shoulder:srt(L.shoulder),ws:d(L.ws),roofF:d(L.roofF),roofR:d(L.roofR),rw:d(L.rw),dlo:L.dlo?P(L.dlo):null,glass:(L.glass||[]).map(P),d,h};
}
// Airfoil wing: inverted section, gurney flap, shaped end plates and swan-neck or post mounts.
function wing2(m,o){
 const st=m.parts.length,c=o.chord,t=o.thick??.045,sp=o.span,zl=o.z,y0=o.y,col=o.col;
 const sec=[[0,0],[.06,.018],[.3,.028],[.7,.034],[1,.05],[1,.032],[.7,-.002],[.3,-.03],[.06,-.025]].map(([u,v])=>[zl-u*c,y0+v/.06*t]);
 const v=[...sec.map(([z,y])=>[-sp,y,z]),...sec.map(([z,y])=>[sp,y,z])],n=sec.length,f=[];
 for(let j=0;j<n;j++){const k=(j+1)%n;f.push([j,k,n+k,n+j]);}f.push(Array.from({length:n},(_,j)=>n-1-j),Array.from({length:n},(_,j)=>n+j));
 const p={v,faces:f.map(i=>({i,material:'trim',color:col})),closed:true,material:'trim'};orientSolid(p);m.parts.push(p);
 box(m,0,y0+t*.83+.012,zl-c+.004,sp*2,.024,.008,'trim',o.gurney||col);
 if(o.plates)for(const s of [-1,1]){const P=o.plates,x=s*(sp+.008),pts=[[zl+.04,y0-P.below],[zl+.06,y0+P.above*.6],[zl-.02,y0+P.above],[zl-c-.03,y0+P.above],[zl-c-.05,y0-P.below*.4],[zl-c*.4,y0-P.below]];panel(m,pts.map(([z,y])=>[x,y,z]),.012,'trim');m.parts[m.parts.length-1].faces.forEach(q=>q.color=P.col||col);}
 for(const x of o.mounts||[]){const zb=o.mountZ??(zl-c*.5),yb=o.base(x,zb)-.02,mc=o.mountCol||col;
  if(o.swan){const yt=y0+t*.9;panel(m,[[zb+.07,yb],[zb-.05,yb],[zl-c-.02,yt+.05],[zl-c*.45,yt+.10],[zl-c*.25,yt+.06],[zl-c*.25,yt],[zl-c*.55,yt+.02],[zb+.02,yb+.10]].map(([z,y])=>[x,y,z]),.02,'trim');}
  else panel(m,[[zb+.06,yb],[zb-.06,yb],[zl-c*.62,y0-t*.4],[zl-c*.2,y0-t*.4]].map(([z,y])=>[x,y,z]),.02,'trim');
  m.parts[m.parts.length-1].faces.forEach(q=>q.color=mc);}
 for(const q of m.parts.slice(st))q.component='rearWing';
}
// Recessed opening: a dark back plate with body-colour lips that stand proud so the
// opening reads as a real cavity (front grille, lamp buckets).
function recessFront(m,sec,half,o){
 const st=m.parts.length,{x0,x1,y0,y1,depth,lip}=o,zf=z=>z;
 // back plate
 box(m,(x0+x1)/2,y0,o.z-depth,x1-x0,y1-y0,.01,'grille',o.back||'#07090b');
 // lips: top brow, bottom sill and the two cheeks, each a solid pushed forward of the plate
 const L=lip??.035,cz=o.z-depth/2,col=o.col;
 box(m,(x0+x1)/2,y1,cz,x1-x0+2*L,L,depth,'paint',col);box(m,(x0+x1)/2,y0-L,cz,x1-x0+2*L,L,depth,'paint',col);
 for(const x of [x0-L/2,x1+L/2])box(m,x,y0-L,cz,L,y1-y0+2*L,depth,'paint',col);
 for(const p of m.parts.slice(st))p.component='recess';
}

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
   // v110.84: no maker's lettering on the grille (no unnecessary branding)
   for(const s of [-1,1]){decal.front(m,[[s*.72,1.0],[s*1.02,1.0],[s*1.02,1.30],[s*.72,1.30]],'glass','#2a3a47',.0018);decal.front(m,[[s*.74,1.26],[s*1.0,1.26],[s*1.0,1.28],[s*.74,1.28]],'head','#f2f8ff',.003);decal.front(m,[[s*.74,1.02],[s*1.0,1.02],[s*1.0,1.04],[s*.74,1.04]],'head','#f2f8ff',.003);decal.front(m,[[s*.74,1.02],[s*.76,1.02],[s*.76,1.28],[s*.74,1.28]],'head','#f2f8ff',.003);}
   for(const x of [-.14,0,.14])decal.front(m,roundRect(x,1.40,.06,.025,.008),'head',amber,.003);
   decal.front(m,[[-1.02,.48],[1.02,.48],[1.02,.88],[-1.02,.88]],'trim',blk,.0014);decal.front(m,[[-.50,.40],[.50,.40],[.42,.52],[-.42,.52]],'metal','#7d858b',.002);
   // Rear: vertical lamps, tailgate wordmark, bumper.
   for(const s of [-1,1])decal.rear(m,roundRect(s*.98,1.30,.10,.42,.02),'tail',undefined,.0026);
   // v110.84: no model lettering on the tailgate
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
/* ------------------------------ Road cars (v110.81) -------------------
 * C6 Z06, G35 coupe, DeLorean, Beetle and a striped Camaro, drawn for this game with the same body builder as the Supra
 * and the R34. Profiles are [distance from the nose, height] in metres. The sizes are from memory and have not been
 * checked against a source or a photo (docs/VEHICLE-SHAPE-CHECK.md). There are no badges or film markings. Names and
 * designs are not cleared for a public or paid release. */
{
 const car=(id,cfg)=>{
  const {name,D,PM,w,wheels,style,cabin,draw}=cfg,S=fleetSpecM(PM,D),G=glassM(S,D);
  C[id]={name,l:D.L,w,h:D.H,ax:[PM.fOH/D.L,(PM.fOH+D.wb)/D.L],roof:[.3,.45,.65,.8],belt:.66,nose:.5,tail:.65,cabin};
  FLEET[id]=(paint,ed,detail)=>buildGenerated({id,name,cabin,w,h:D.H,spec:S,paint:ed?.base||paint,...G,...cfg.glassOver,wheels,wheelStyle:style,details:draw},ed?.base||paint,ed,detail);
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
   // the Bumblebee edition: two black stripes over the front lid, the roof and the engine lid
   if(c.ed){const zm=c.S.map.zm;for(const s of [-1,1])for(const [a,b] of [[.10,1.05],[1.70,2.55],[2.95,3.90]]){const n=detail>0?6:2;for(let k=0;k<n;k++){const z0=zm(a+(b-a)*k/n),z1=zm(a+(b-a)*(k+1)/n);decal.top(m,[[s*.06,z0],[s*.22,z0],[s*.22,z1],[s*.06,z1]],'accent','#101316',.002);}}}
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

 car('camaro',{name:'Chevrolet Camaro',w:1.918,cabin:'mustang',
  D:{L:4.836,H:1.377,wb:2.852,Wf:.945,Wr:.959,waist:.05,roof:.55,aBase:.72,cBase:.60,beltIn:.17,crestIn:.06,hood:.70,floor:.14,sill:.18,noseBottom:.15,tailBottom:.28,yw:.56,fr:.34,rr:.26,tipF:.80,tipR:.86,wheels:[{R:.355},{R:.36}],archGap:.045},
  PM:{fOH:.95,top:[[0,.58],[.04,.74],[.3,.84],[.95,.92],[1.5,.97],[1.7,.99],[2.05,1.20],[2.35,1.34],[2.7,1.377],[3.1,1.355],[3.5,1.25],[3.9,1.12],[4.2,1.08],[4.7,1.07],[4.836,.95]],
   belt:[[1.7,.99],[2.6,1.01],[3.4,1.05],[3.98,1.09]],shoulder:[[0,.60],[.3,.82],[.95,.90],[1.7,.93],[2.6,.94],[3.2,.98],[3.7,1.02],[4.4,1.02],[4.836,.94]],ws:1.7,roofF:2.38,roofR:3.15,rw:3.98,
   dlo:[[1.82,1.02],[2.15,1.205],[2.43,1.305],[3.10,1.30],[3.48,1.17],[3.50,1.08],[2.6,1.035]],glass:[[[1.91,1.035],[2.18,1.19],[2.45,1.28],[2.95,1.28],[2.98,1.06]],[[3.06,1.275],[3.40,1.16],[3.41,1.09],[3.07,1.07]]]},
  wheels:wheelPair(.355,.255,.36,.285,.80,.80,.254),style:{...W5,spoke:'#1b1e22',face:'#2e3339',caliper:'#d8a51e'},
  draw:c=>{const {m,sec,S,half,zF,zR,dark,frame,carbon,detail}=c,black='#101316',zm=S.map.zm;
   stdBody(c,{cuts:[zF-.62,zR+.68],handle:[zR+1.04,.90],mirror:[zF-.60,1.0,.13,.20,.11],sill:[zF-.44,zR+.44,.14,.22]});
   // the Bumblebee edition: two broad stripes over the hood, roof and tail
   if(c.ed)for(const s of [-1,1])for(const [a,b] of [[.30,1.60],[2.46,3.08],[4.06,4.74]]){const n=detail>0?6:2;for(let k=0;k<n;k++){const z0=zm(a+(b-a)*k/n),z1=zm(a+(b-a)*(k+1)/n);decal.top(m,[[s*.10,z0],[s*.36,z0],[s*.36,z1],[s*.10,z1]],'accent',black,.002);}}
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
/* ------------------------------ Utility vehicles (v110.91) -------------
 * F-150 with spiked lug nuts, tow truck with a motorcycle ramp, short school bus (edition: an armoured "battle bus" of this
 * game's own design), Jeep (edition: a park-ranger livery), Hummer EV (edition: a stainless wedge pickup), a presidential
 * limousine, a paddy wagon, a coach's SUV towing a dinghy trailer, a lowrider, a golf cart and a tank. Sizes are from
 * published figures where known, rounded; nothing is traced from a photo, and there is no lettering. This is a private
 * game: names and looks would need renaming or permission before any public or paid release. */
{
 const car=(id,cfg)=>{
  const {name,D,PM,w,wheels,style,cabin,draw}=cfg,S=fleetSpecM(PM,D),G=glassM(S,D);
  C[id]={name,l:D.L,w,h:D.H,ax:[PM.fOH/D.L,(PM.fOH+D.wb)/D.L],roof:[.3,.45,.65,.8],belt:.66,nose:.5,tail:.65,cabin};
  FLEET[id]=(paint,ed,detail)=>{const m=buildGenerated({id,name,cabin,w,h:D.H,spec:S,paint:ed?.base||paint,...G,wheels,wheelStyle:style,details:draw},ed?.base||paint,ed,detail);if(cfg.after)cfg.after(m,ed,detail);return m;};
 };
 // window outline and panes: ws windscreen base, rf/rr roof start/end, rw rear-glass base (distances from the nose), b belt, t top of the glass, cuts pillars
 const house=(ws,rf,rr,rw,b,t,cuts=[],gap=.07)=>{
  const a0=ws+.1,c0=rw-.08,A=y=>a0+(y-b)/(t-b)*(rf-a0),Cp=y=>c0+(y-b)/(t-b)*(rr-c0);
  const dlo=[[a0,b+.02],[rf,t],[rr,t],[c0,b+.02]],xs=[a0,...cuts,c0],glass=[],y0=b+.04,y1=t-.025;
  for(let i=0;i<xs.length-1;i++){const f=y=>Math.max(i?xs[i]+gap/2:-1e9,A(y)),r=y=>Math.min(i<xs.length-2?xs[i+1]-gap/2:1e9,Cp(y));
   glass.push([[f(y0),y0],[f(y1),y1],[r(y1),y1],[r(y0),y0]]);}
  return {dlo,glass};};
 const wheelPair=(Rf,wf,Rr,wr,x,xr=x,rim=.2413)=>[{R:Rf,width:wf,rim,x,disc:.18,caliperA:-PI/2-.3},{R:Rr,width:wr,rim,x:xr,disc:.17,caliperA:PI/2+.3}];
 const boxyD=(o)=>({waist:0,roof:.80,aBase:.80,cBase:.80,beltIn:.10,crestIn:.03,crestInH:.03,hood:.80,floor:.30,sill:.34,noseBottom:.34,tailBottom:.40,yw:.95,fr:.10,rr:.08,tipF:.94,tipR:.96,archGap:.08,endRound:.03,endRoundRear:.03,roofDrop:.01,noRearGlass:true,cabBlend:.04,...o});
 const flare=(m,x,z,R,col,s)=>{const v=[],n=12;for(const [r,xx]of [[R+.12,x-.02*s],[R+.12,x+.07*s],[R+.03,x+.07*s],[R+.03,x-.02*s]])for(let j=0;j<=n;j++){const a=-PI/2+j/n*PI;v.push([xx,R+Math.cos(a)*r,z+Math.sin(a)*r]);}
  const f=[];for(let k=0;k<4;k++)for(let j=0;j<n;j++){const a=k*(n+1)+j,b=((k+1)%4)*(n+1)+j;f.push([a,a+1,b+1,b]);}f.push([0,n+1,2*(n+1),3*(n+1)],[n,4*(n+1)-1,3*(n+1)-1,2*(n+1)-1]);const p={v,faces:f.map(i=>({i,material:'trim',color:col})),closed:true,material:'trim'};orientSolid(p);m.parts.push(p);};
 const lightBar=(m,y,z,w,cols,detail)=>{box(m,0,y,z,w,.06,.30,'trim','#1b1e22');const n=cols.length;for(let k=0;k<n;k++){const x=-w/2+.06+(k+.5)*(w-.12)/n;box(m,x,y+.06,z,(w-.12)/n-.02,.07,.26,'head',cols[k]);}void detail;};
 // a ring lying flat (axis up): spare tyres, hatches, a steering wheel
 const flatRing=(m,x,y,z,prof,n,mat,col)=>{const p=revolve(m,x,0,z,prof,n,mat,col);for(const v of p.v){const dx=v[0]-x,a=v[1],b=v[2]-z;v[0]=x+b;v[1]=y+dx;v[2]=z+a;}orientSolid(p);return p;};
 const wheelsOf=m=>{const c={};for(const p of m.parts){if(p.component!=='wheel'||!p.tire)continue;const t=p.tire;c[(t.center[0]>0?'R':'L')+(t.center[2]>0?'F':'B')]=t;}return Object.values(c);};
 const OPT=(m,z,y,flip,col)=>{/* a small sailing dinghy hull (2.3 m), upside down when flip */const n=10,rings=[];for(let j=0;j<=n;j++){const u=j/n,zz=z+1.15-u*2.3,w=.56*Math.sin(Math.min(1,.25+u*.9)*PI*.5+.0),bow=u<.08?.7:1,d=.32;
   const s=flip?-1:1;rings.push([[-w*bow,y,zz],[-w*bow*.96,y+s*d*.55,zz],[-w*bow*.6,y+s*d,zz],[w*bow*.6,y+s*d,zz],[w*bow*.96,y+s*d*.55,zz],[w*bow,y,zz]]);}
  loft(m,rings);const p=m.parts.at(-1);p.faces.forEach(f=>{f.material='trim';f.color=col;});p.material='trim';};

 /* Ford F-150 with spiked lug nuts: the Raptor's body in a plain truck's trim; the spikes are on the 3D wheels
  * (playcanvas-vehicles.mjs wheelGeometry, spec.spikes), so they spin with them and do not widen the measured tyre */
 C.f150={...C.raptor,id:'f150',name:'Ford F-150 (spiked rims)'};
 FLEET.f150=(paint,ed,detail,c)=>{const m=FLEET.raptor(paint,null,detail,c);m.id='f150';m.variantId='f150';m.name=C.f150.name;return m;};

 /* Tow truck: a regular cab, a flat steel deck, a folding boom at the back and the motorcycle ramp stowed on the deck */
 car('towtruck',{name:'Tow truck (motorcycle ramp)',w:2.10,cabin:'raptor',
  D:boxyD({L:6.6,H:2.12,wb:4.0,Wf:.99,Wr:.99,floor:.42,sill:.50,noseBottom:.50,tailBottom:.62,yw:1.15,wheels:[{R:.42},{R:.42}]}),
  PM:{fOH:1.0,top:[[0,1.02],[.05,1.14],[.3,1.24],[1.0,1.30],[1.75,1.34],[2.0,1.64],[2.25,2.02],[2.4,2.12],[3.1,2.12],[3.18,2.02],[3.22,1.40],[3.3,1.22],[6.5,1.22],[6.6,1.12]],
   belt:[[1.75,1.35],[3.2,1.38]],shoulder:[[0,1.02],[.3,1.22],[1.75,1.33],[3.2,1.35],[3.3,1.20],[6.6,1.12]],ws:1.75,roofF:2.3,roofR:3.12,rw:3.2,...house(1.75,2.32,3.10,3.22,1.38,2.04,[2.70])},
  wheels:wheelPair(.42,.255,.42,.255,.86),style:{...W10,spokes:8,spoke:'#9aa1a6',face:'#c9cfd3',caliper:'#3a4047'},
  draw:c=>{const {m,half,zF,zR,dark,frame,detail,S}=c,zm=S.map.zm,blk='#16191c',amber='#e8a43a';
   for(const s of [-1,1])for(const z of [zF,zR])flare(m,s*1.0,z,.42,blk,s);
   lightBar(m,2.12,zm(2.75),1.30,[amber,'#f4f6f8',amber,'#f4f6f8',amber],detail);
   // the steel deck, its side rails and the toolboxes under it
   box(m,0,1.22,zm(4.95),2.10,.06,3.30,'metal','#6d757c');for(const s of [-1,1]){box(m,s*1.02,1.28,zm(4.95),.06,.10,3.30,'trim',blk);box(m,s*.92,.72,zm(4.0),.30,.46,1.10,'metal','#9aa3aa');}
   // the stowed motorcycle ramp: two rails and the rungs between them, lying on the deck
   for(const s of [-1,1])box(m,s*.32,1.28,zm(4.9),.07,.05,2.4,'metal','#c3c8cc');for(let k=0;k<(detail>0?10:4);k++)box(m,0,1.29,zm(3.85+k*(detail>0?.22:.6)),.62,.025,.05,'metal','#aab1b7');
   // the boom at the back: an A-frame, the arm, a cable and the hook
   for(const s of [-1,1])tubeN(m,[s*.55,1.28,zm(6.25)],[0,2.45,zm(6.05)],.05,8,'metal',amber);
   tubeN(m,[0,2.45,zm(6.05)],[0,2.35,zm(6.85)],.06,8,'metal',amber);tubeN(m,[0,2.35,zm(6.85)],[0,1.55,zm(6.85)],.008,6,'trim',blk);box(m,0,1.42,zm(6.85),.10,.14,.06,'metal','#2b3035');
   // the wheel lift under the back, the cab front and the lamps
   box(m,0,.42,-half-.05,1.6,.12,.30,'metal','#2b3035');for(const s of [-1,1])box(m,s*.62,.42,-half-.25,.20,.18,.20,'trim',blk);
   decal.front(m,[[-.62,.70],[.62,.70],[.62,1.12],[-.62,1.12]],'grille','#0c0f12',.002);for(const s of [-1,1]){decal.front(m,roundRect(s*.82,1.0,.26,.16,.03),'head','#f2f8ff',.003);decal.rear(m,roundRect(s*.92,.95,.10,.26,.02),'tail',undefined,.003);}
   box(m,0,.52,half+.02,2.06,.26,.14,'metal','#aab1b7');decal.front(m,[[-.16,.56],[.16,.56],[.16,.68],[-.16,.68]],'plate','#e2e3dc',.003);void dark;void frame;
  }});

 /* Short school bus on a van chassis; edition: an armoured "battle bus" (plates over the windows, a ram, a roof rack) */
 car('schoolbus',{name:'School bus',w:2.30,cabin:'raptor',
  D:boxyD({L:7.3,H:2.70,wb:4.0,Wf:1.10,Wr:1.12,floor:.36,sill:.40,noseBottom:.42,tailBottom:.50,yw:1.40,wheels:[{R:.40},{R:.40}],roof:.88,aBase:.86,cBase:.90}),
  PM:{fOH:.95,top:[[0,.98],[.05,1.08],[.3,1.17],[.9,1.24],[1.25,1.32],[1.5,1.62],[1.75,2.0],[1.95,2.40],[2.15,2.64],[2.4,2.70],[7.15,2.70],[7.3,2.56]],
   belt:[[1.3,1.36],[7.2,1.44]],shoulder:[[0,1.0],[.3,1.16],[1.3,1.34],[7.2,1.42],[7.3,1.30]],ws:1.3,roofF:2.3,roofR:7.1,rw:7.2,...house(1.3,2.15,7.05,7.2,1.44,2.36,[2.6,3.4,4.2,5.0,5.8,6.6],.10)},
  wheels:wheelPair(.40,.245,.40,.30,1.0,.98),style:{...W10,spokes:8,spoke:'#1b1e22',face:'#2a2f34',caliper:'#3a4047'},
  draw:c=>{const {m,half,zF,zR,S,detail,ed}=c,zm=S.map.zm,blk='#121417',red='#d0202a',amber='#f0a020';
   // the black rub rails along each side, the stop arm on the left, the emergency door outline at the back
   for(const y of [1.0,1.25,2.45])sides(m,[[half-.4,y],[-half+.05,y],[-half+.05,y+.05],[half-.4,y+.05]],'trim',blk,.002);
   if(!ed){decal.side(m,-1,[[zm(2.45),1.75],[zm(2.45),2.05],[zm(2.6),2.12],[zm(2.75),2.05],[zm(2.75),1.75]],'tail',red,.004);
    for(const s of [-1,1]){decal.front(m,ellipse(s*.85,2.55,.07,.07,16),'tail',red,.003);decal.front(m,ellipse(s*.62,2.55,.07,.07,16),'head',amber,.003);
     decal.rear(m,ellipse(s*.85,2.45,.07,.07,16),'tail',red,.003);decal.rear(m,ellipse(s*.62,2.45,.07,.07,16),'head',amber,.003);}
    decal.rear(m,[[-.52,.62],[.52,.62],[.52,2.30],[-.52,2.30]],'seam','#2c343b',.002);decal.rear(m,[[-.44,1.45],[.44,1.45],[.44,2.20],[-.44,2.20]],'glass','#1a2630',.003);
    // the crossing arm folded against the front bumper
    box(m,.75,.50,half+.10,.08,.06,.12,'metal','#d9dde1');}
   else{const plate='#4a5157',rust='#6e4a34';
    // armour: riveted plates over every window, a wedge ram at the front, a roof rack with spare tyres
    for(const s of [-1,1])for(let k=0;k<7;k++){const z0=zm(2.25+k*.8),z1=zm(2.95+k*.8);decal.side(m,s,[[z0,1.48],[z1,1.48],[z1,2.30],[z0,2.30]],'metal',k%2?plate:rust,.006);
     if(detail>0)for(const y of [1.53,2.25])for(const z of [z0-.06,z1+.06])decal.side(m,s,ellipse(z,y,.018,.018,8),'metal','#9aa3aa',.009);
     decal.side(m,s,[[(z0+z1)/2+.18,1.86],[(z0+z1)/2-.18,1.86],[(z0+z1)/2-.18,1.90],[(z0+z1)/2+.18,1.90]],'grille','#08090a',.010);}
    prism8(m,[[-1.15,.30,half+.05],[1.15,.30,half+.05],[1.15,.95,half+.05],[-1.15,.95,half+.05],[-.6,.45,half+.75],[.6,.45,half+.75],[.6,.75,half+.55],[-.6,.75,half+.55]],'metal','#3a4047');
    for(let k=0;k<5;k++)box(m,-1.0+k*.5,.50,half+.40,.06,.40,.70,'metal','#2b3035');
    box(m,0,2.70,zm(4.6),2.0,.06,4.6,'trim',blk);for(const s of [-1,1])box(m,s*.98,2.70,zm(4.6),.05,.22,4.6,'trim',blk);
    for(const z of [zm(3.2),zm(4.6),zm(6.0)])flatRing(m,0,2.94,z,[[-.09,.20],[-.09,.38],[.09,.38],[.09,.20]],detail===0?10:20,'rubber','#16191b');
    decal.front(m,[[-1.0,1.40],[1.0,1.40],[1.0,1.50],[-1.0,1.50]],'metal',plate,.004);}
   decal.front(m,[[-.58,.66],[.58,.66],[.58,1.06],[-.58,1.06]],'grille','#0c0f12',.002);for(const s of [-1,1])decal.front(m,roundRect(s*.82,.98,.24,.16,.03),'head','#f2f8ff',.003);
   box(m,0,.42,half+.02,2.24,.24,.14,'trim',blk);box(m,0,.46,-half-.04,2.30,.24,.14,'trim',blk);decal.rear(m,[[-.16,.82],[.16,.82],[.16,.94],[-.16,.94]],'plate','#e2e3dc',.003);
   for(const s of [-1,1])decal.rear(m,roundRect(s*.98,1.05,.12,.30,.03),'tail',undefined,.003);void zF;void zR;
  },
  // the battle bus: its side windows are plated over, so the side glass goes (the game hides anything lying under glass)
  after:(m,ed)=>{if(!ed)return;for(const p of m.parts){if(p.material!=='glass'&&!p.faces.some(f=>f.material==='glass'))continue;
   p.faces=p.faces.filter(f=>{if(f.material!=='glass')return true;const q=f.i.map(i=>p.v[i]),n=cross(sub(q[1],q[0]),sub(q[2],q[0])),l=Math.hypot(...n)||1;return Math.abs(n[0]/l)<.6;});}
   m.parts=m.parts.filter(p=>p.faces.length);}});
 editions.schoolbus={name:'Battle Bus',base:'#5b6a3a',accent:'#2b3035',wheel:'#1b1e22'};

 /* Jeep: a two-door with the round lamps, slotted grille, flat flares and the spare on the tailgate; edition: park ranger */
 car('jeep',{name:'Jeep Wrangler',w:1.894,cabin:'g63',
  D:boxyD({L:4.33,H:1.84,wb:2.46,Wf:.90,Wr:.90,floor:.36,sill:.42,noseBottom:.44,tailBottom:.50,yw:1.0,wheels:[{R:.40},{R:.40}],roof:.86,aBase:.84,cBase:.88,beltIn:.06}),
  PM:{fOH:.78,top:[[0,.96],[.05,1.08],[.3,1.13],[.78,1.15],[1.3,1.17],[1.36,1.30],[1.45,1.62],[1.50,1.80],[1.6,1.84],[4.05,1.84],[4.15,1.80],[4.22,1.10],[4.24,.90]],
   belt:[[1.36,1.19],[4.15,1.21]],shoulder:[[0,1.0],[.3,1.13],[1.36,1.17],[4.15,1.19],[4.24,.92]],ws:1.36,roofF:1.55,roofR:4.02,rw:4.15,...house(1.36,1.56,4.0,4.15,1.21,1.76,[2.55,3.30])},
  wheels:wheelPair(.40,.29,.40,.29,.78),style:{...W5,twin:false,spokes:5,spoke:'#2a2f34',face:'#7d868d',caliper:'#3a4047'},
  draw:c=>{const {m,half,zF,zR,S,detail,ed}=c,zm=S.map.zm,blk='#16191c',acc=ed?ed.accent:blk;
   for(const s of [-1,1])for(const z of [zF,zR])flare(m,s*.90,z,.40,blk,s);
   decal.front(m,[[-.62,.80],[.62,.80],[.62,1.12],[-.62,1.12]],'trim',ed?ed.base:undefined,.0016);
   for(let k=0;k<7;k++){const x=-.36+k*.12;decal.front(m,roundRect(x,.96,.05,.24,.02),'grille','#0b0d0f',.003);}
   for(const s of [-1,1]){decal.front(m,ellipse(s*.54,.98,.10,.10,24),'metal','#8b949b',.003);decal.front(m,ellipse(s*.54,.98,.085,.085,24),'head','#f2f8ff',.004);}
   box(m,0,.50,half+.05,1.90,.20,.16,'trim',blk);box(m,0,.52,-half-.03,1.86,.18,.12,'trim',blk);
   for(const s of [-1,1]){for(const y of [1.0,1.12])decal.side(m,s,[[zm(1.48),y],[zm(1.60),y],[zm(1.60),y+.03],[zm(1.48),y+.03]],'trim',blk,.003);decal.rear(m,roundRect(s*.80,1.02,.09,.22,.02),'tail',undefined,.003);}
   // the spare on the tailgate
   revolve(m,0,1.14,-half-.20,[[-.13,.20],[-.13,.40],[.13,.40],[.13,.20]].map(([a,r])=>[a,r]),detail===0?10:24,'rubber','#16191b');
   {const p=m.parts.at(-1);for(const v of p.v){const X=v[0];v[0]=v[2]+half+.20;v[2]=-half-.20+X;}orientSolid(p);}
   if(ed){// the park-ranger livery: a red band along each side under the windows, a green hood, roof lamps
    sides(m,[[half-.1,1.04],[-half+.1,1.04],[-half+.1,1.14],[half-.1,1.14]],'accent',acc,.0022);
    decal.top(m,[[-.70,zm(.10)],[.70,zm(.10)],[.70,zm(1.30)],[-.70,zm(1.30)]],'accent','#2f6a3a',.003);
    box(m,0,1.84,zm(1.80),1.4,.05,.10,'trim',blk);for(const x of [-.5,-.17,.17,.5])box(m,x,1.89,zm(1.80),.18,.12,.10,'head','#f2f8ff');}
  }});
 editions.jeep={name:'Jurassic Park',base:'#cdb48b',accent:'#b3262c',wheel:'#2a2f34'};
 /* v110.112 Penelope's Bronco, from the owner's photos: a lifted four-door on 37s, Area 51 blue, black soft top, body-colour flares, steel bumpers
  * and mirrors. Lengths along the side are read off the side photo against the 2.95 m wheelbase, heights against the tyre.
  * The game mirrors x, so lettering runs toward -x on the nose and +x on the tail. box() takes the BOTTOM of the box as y. */
 const PIX={B:['11110','10001','11110','10001','11110'],R:['11110','10001','11110','10010','10001'],O:['11111','10001','10001','10001','11111'],N:['10001','11001','10101','10011','10001'],C:['11111','10000','10000','10000','11111'],
  P:['11110','10001','11110','10000','10000'],E:['11111','10000','11110','10000','11111'],L:['10000','10000','10000','10000','11111']};
 // block letters as one flat part at depth z: pw, ph = pixel size, gap = space between letters in pixels, dir = which way the text runs in x
 const letters=(m,text,x,y,z,pw,ph,gap,dir,mat,col)=>{const v=[],faces=[],W=(text.length*5+(text.length-1)*gap)*pw,n=[0,0,dir<0?1:-1];
  [...text].forEach((ch,q)=>PIX[ch].forEach((row,r)=>[...row].forEach((on,c)=>{if(on!=='1')return;const a=-W/2+(q*(5+gap)+c)*pw,b=y+(1.5-r)*ph,k=v.length;v.push([x+dir*a,b,z],[x+dir*(a+pw),b,z],[x+dir*(a+pw),b+ph,z],[x+dir*a,b+ph,z]);faces.push({i:[k,k+1,k+2,k+3],normal:n,material:mat,color:col});})));
  m.parts.push({v,faces,closed:false,material:mat,twoSided:true});};
 // a polygon pushed along one axis: axis 2 takes [x,y] points, axis 1 [x,z], axis 0 [z,y]
 const extrude=(m,pts,axis,a,b,mat,col)=>{const at=([p,q],t)=>axis===2?[p,q,t]:axis===1?[p,t,q]:[t,q,p],n=pts.length,ids=pts.map((_,k)=>k),p={v:[...pts.map(q=>at(q,a)),...pts.map(q=>at(q,b))],closed:true,material:mat,
   faces:[ids,ids.map(k=>n+n-1-k),...ids.map(k=>[(k+1)%n,k,n+k,n+(k+1)%n])].map(i=>({i,normal:[0,1,0],material:mat,color:col}))};orientSolid(p);m.parts.push(p);return p;};
 const SCRIPT=[[[.2,0],[.5,1.9],[1.3,1.9],[1.5,1.5],[1,1.05],[.4,1]],[[1,1.05],[1.5,.7],[1.3,.1],[.7,0],[0,.1]],[[1.9,0],[2.1,1],[2.2,.75],[2.6,1]],[[3.1,0],[2.75,.3],[2.9,.9],[3.3,.95],[3.5,.6],[3.4,.1],[3.1,0]],
  [[3.8,0],[4,1],[4.1,.7],[4.5,1],[4.7,.8],[4.6,0]],[[5.7,.85],[5.4,1],[5.05,.6],[5.15,.1],[5.6,.1]],[[6.2,0],[5.85,.3],[6,.9],[6.4,.95],[6.6,.6],[6.5,.1],[6.2,0]]];
 car('bronco',{name:"Penelope's Bronco",w:2.10,cabin:'g63',
  D:boxyD({L:4.31,H:2.02,wb:2.95,Wf:.94,Wr:.94,floor:.66,sill:.70,noseBottom:.84,tailBottom:.80,yw:1.12,wheels:[{R:.47},{R:.47}],roof:.80,aBase:.84,cBase:.88,beltIn:.05,archGap:.15}),
  PM:{fOH:.56,top:[[0,1.40],[.05,1.43],[.3,1.45],[.8,1.47],[1.12,1.48],[1.20,1.56],[1.42,1.80],[1.58,1.97],[1.70,2.02],[4.06,2.02],[4.13,1.98],[4.21,1.50],[4.25,1.46],[4.29,1.20]],
   belt:[[1.15,1.44],[4.20,1.46]],shoulder:[[0,1.38],[.3,1.42],[1.15,1.44],[4.20,1.46],[4.29,1.16]],ws:1.15,roofF:1.60,roofR:4.04,rw:4.20,...house(1.15,1.60,4.04,4.12,1.46,1.93,[2.23,3.17],.14)},
  wheels:wheelPair(.47,.33,.47,.33,.86,.86,.272),style:{...W10,spokes:6,twin:true,twinGap:.11,twinSpread:.05,spoke:'#121316',face:'#1d1f23',lip:'#2a2d31',cap:'#121316'},
  draw:c=>{const {m,half,zF,zR,S,detail}=c,zm=S.map.zm,blk='#121518',steel='#24282c',fine=detail>0,N=detail===0?10:28;
   const disc=(x,y,r,a,b,mat,col)=>extrude(m,ellipse(x,y,r,r,N),2,a,b,mat,col);
   // the soft top: everything above the belt behind the windscreen header is black cloth; the header and A-pillars stay in body colour
   {const b=m.parts[0],zTop=zm(1.66);for(const q of b.faces){if(q.material!=='paint')continue;let y=0,z=0;for(const k of q.i){y+=b.v[k][1]/q.i.length;z+=b.v[k][2]/q.i.length;}if(y>1.465&&z<zTop){q.material='trim';q.color='#141618';}}}
   decal.rear(m,roundRect(0,1.71,1.46,.37,.05),'trim','#0b0d0f',.003);decal.rear(m,roundRect(0,1.71,1.38,.31,.04),'glass','#18242e',.005);
   // flares in body colour, flat-topped like the real ones
   for(const s of [-1,1])for(const z of [zF,zR]){const arc=(r,k)=>{const a=(.09+.82*k/(N/2))*PI;return [z+Math.cos(a)*r*1.02,.52+Math.sin(a)*r];},out=[],inn=[];for(let k=0;k<=N/2;k++){out.push(arc(.70,k));inn.push(arc(.61,k));}
    extrude(m,[...out,...inn.reverse()],0,s*.90,s*1.07,'paint');}
   // the nose: a black panel from lamp to lamp, the recessed openings, round lamps with their bars, BRONCO between them
   const zn=half+.035;
   extrude(m,[[-.95,half-.16],[-.90,zn],[.90,zn],[.95,half-.16]],1,.98,1.375,'trim','#0c0e10');
   for(const [x,y,w,h]of [[-.36,1.29,.30,.075],[0,1.29,.34,.075],[.36,1.29,.30,.075],[-.30,1.06,.46,.07],[.30,1.06,.46,.07]])extrude(m,roundRect(x,y,w,h,.02),2,zn,zn+.006,'grille','#1b1f23');
   letters(m,'BRONCO',0,1.178,zn+.008,.0165,.0115,5,-1,'metal','#8f979e');
   for(const s of [-1,1]){disc(s*.765,1.18,.135,zn-.02,zn+.018,'metal','#3a4046');disc(s*.765,1.18,.128,zn,zn+.024,'head','#fff3cf');disc(s*.765,1.18,.104,zn,zn+.027,'metal','#5b646b');disc(s*.765,1.215,.052,zn,zn+.031,'head','#f2f8ff');
    extrude(m,roundRect(s*.655,1.18,.37,.034,.01),2,zn,zn+.036,'head','#fff3cf');
    box(m,s*.935,1.08,half-.10,.045,.20,.07,'tail','#ff8a1a');}   // amber markers on the corners of the panel
   // the steel front bumper: upper rail, body with swept corners, LED bar, pod lamps, slot
   extrude(m,[[-1.02,half-.10],[-.66,half+.17],[.66,half+.17],[1.02,half-.10],[1.02,half-.18],[-1.02,half-.18]],1,.88,.955,'paint');
   extrude(m,[[-.98,half-.08],[-.64,half+.14],[.64,half+.14],[.98,half-.08],[.98,half-.18],[-.98,half-.18]],1,.74,.88,'paint');
   extrude(m,[[-.78,half],[-.60,half+.12],[.60,half+.12],[.78,half],[.78,half-.18],[-.78,half-.18]],1,.64,.74,'paint');
   extrude(m,roundRect(0,.81,.70,.085,.01),2,half+.12,half+.155,'trim','#0c0e10');for(let k=0;k<(fine?16:0);k++)box(m,-.315+k*.042,.785,half+.157,.032,.05,.006,'head','#ffe9b0');
   for(const x of [-.36,0,.36])extrude(m,roundRect(x,.69,.32,.035,.008),2,half+.1,half+.126,'grille','#0b0d0f');
   for(const s of [-1,1]){box(m,s*.70,.765,half+.10,.10,.09,.09,'trim','#0c0e10');box(m,s*.70,.78,half+.146,.076,.06,.006,'head','#d9e2e8');beam(m,[s*.40,.60,half+.04],[s*.40,.60,half+.15],.022,'trim',blk);}
   // the raised middle of the hood, its trail sights, the cowl
   for(const s of [-1,1]){surfaceLine(m,[[s*.60,3,zm(.10)],[s*.56,3,zm(.55)],[s*.48,3,zm(1.04)]],.009,'seam','#3c525d',1,.002);
    beam(m,[s*.80,1.43,zm(.06)],[s*.80,1.50,zm(.30)],.018,'trim',blk);box(m,s*.80,1.44,zm(.36),.035,.075,.14,'trim',blk);}
   surfaceLine(m,[[-.48,3,zm(1.04)],[.48,3,zm(1.04)]],.009,'seam','#3c525d',1,.002);
   for(const s of [-1,1]){
    // mirrors in body colour on black arms
    box(m,s*.98,1.43,zm(1.24),.16,.045,.07,'trim',blk);box(m,s*1.11,1.44,zm(1.24),.20,.17,.12,'paint');box(m,s*1.11,1.455,zm(1.305),.17,.14,.012,'metal','#9fb0ba');box(m,s*1.13,1.485,zm(1.175),.15,.02,.012,'head','#e8eef2');
    // shut lines, handles with their recess, the fuel flap (left side), the fender script
    for(const [d,y0]of [[1.16,.76],[2.20,.74],[3.17,1.20]])surfaceLine(m,[[s*3,1.44,zm(d)],[s*3,y0,zm(d)]],.009,'seam','#1d2a31',0,.002);
    for(const d of [1.98,2.95]){decal.side(m,s,roundRect(zm(d),1.275,.17,.06,.02),'trim','#31454f',.002);box(m,s*.965,1.265,zm(d),.035,.032,.25,'paint');}
    if(fine)for(const line of SCRIPT)surfaceLine(m,line.map(([a,b])=>[s*3,1.27+b*.03,zm(1.0+s*-1*(a-3.3)*.030)]),.0075,'trim','#0e1113',0,.004);
    // the tubular side steps
    beam(m,[s*.96,.66,zm(1.18)],[s*.96,.66,zm(2.95)],.045,'trim',blk);
    for(const d of [1.60,2.55]){beam(m,[s*.97,.64,zm(d-.24)],[s*1.06,.54,zm(d-.15)],.02,'trim',blk);beam(m,[s*.97,.64,zm(d+.24)],[s*1.06,.54,zm(d+.15)],.02,'trim',blk);box(m,s*1.05,.525,zm(d),.12,.03,.34,'trim',steel);}
    box(m,s*.48,.50,zm(2.1),.09,.13,3.7,'trim',blk);   // the frame, seen under the raised body
    // tail lamps: a lit red frame round a dark middle, the white reverse light in it
    extrude(m,roundRect(s*.865,1.16,.155,.37,.03),2,-half-.045,-half+.10,'trim','#2a0a0c');
    for(const [x,y,w,h]of [[.865,1.325,.15,.035],[.865,.995,.15,.035],[.925,1.16,.032,.36],[.805,1.255,.03,.16],[.805,1.05,.03,.12],[.865,1.18,.026,.20]])box(m,s*x,y-h/2,-half-.052,w,h,.016,'tail','#ff2a22');
    box(m,s*.838,1.10,-half-.054,.022,.10,.012,'head','#f2f8ff');}
   // the tailgate: shut lines, handle, hinges; the rear bumper with the plate on the left, the tow hook
   for(const s of [-1,1])surfaceLine(m,[[s*.765,1.44,-9],[s*.765,.90,-9]],.009,'seam','#1d2a31',2,.002);
   box(m,-.60,1.10,-half-.02,.055,.28,.04,'trim','#31454f');for(const y of [1.02,1.34])box(m,.72,y,-half-.03,.10,.06,.06,'paint');
   extrude(m,[[-1.02,-half+.20],[-.96,-half-.06],[-.80,-half-.16],[.80,-half-.16],[.96,-half-.06],[1.02,-half+.20]],1,.70,.91,'paint');
   extrude(m,[[-.80,-half+.10],[-.74,-half-.13],[.74,-half-.13],[.80,-half+.10]],1,.62,.70,'paint');
   for(const s of [-1,1])disc(s*.88,.80,.02,-half-.115,-half-.10,'trim',blk);
   extrude(m,roundRect(-.56,.79,.32,.165,.01),2,-half-.178,-half-.15,'trim','#eef2f0');letters(m,'PENELOPE',-.56,.785,-half-.180,.0062,.0135,1,1,'trim','#1f5a3c');
   beam(m,[-.55,.60,-half-.06],[-.55,.60,-half-.15],.03,'trim',steel);
   // the spare, a little right of centre, on the same black twelve-spoke wheel with beadlock bolts; the third brake light above it
   const sx=.10,sy=1.20,sz=-half-.25,turn=f=>{const n0=m.parts.length;f();for(const p of m.parts.slice(n0)){for(const v of p.v){const X=v[0];v[0]=sx+v[2];v[2]=sz-X;}orientSolid(p);}};
   turn(()=>{
    revolve(m,0,sy,0,[[-.155,.275],[-.165,.40],[-.135,.462],[-.05,.47],[.05,.47],[.135,.462],[.165,.40],[.155,.275]],detail===0?12:36,'rubber','#16191b');
    if(fine)for(let k=0;k<30;k++){const a=k/30*PI*2,b=a+.075*(k%2?1:-1);beam(m,[.15,sy+Math.cos(a)*.445,Math.sin(a)*.445],[.04,sy+Math.cos(b)*.476,Math.sin(b)*.476],.017,'rubber','#1c2022');}
    revolve(m,0,sy,0,[[-.10,.05],[-.10,.275],[.15,.285],[.165,.272],[.15,.25],[-.02,.24],[-.02,.05]],detail===0?12:36,'trim','#1a1c20');
    for(let k=0;k<6;k++)for(const o of [-.13,.13]){const a=k/6*PI*2;beam(m,[.10,sy+Math.cos(a+o*.5)*.05,Math.sin(a+o*.5)*.05],[.135,sy+Math.cos(a+o)*.25,Math.sin(a+o)*.25],.014,'trim','#24272b');}
    revolve(m,0,sy,0,[[.0,0],[.0,.06],[.125,.055],[.14,.035],[.14,0]],detail===0?8:20,'trim','#121316');
    if(fine)for(let k=0;k<18;k++){const a=k/18*PI*2;beam(m,[.16,sy+Math.cos(a)*.267,Math.sin(a)*.267],[.172,sy+Math.cos(a)*.267,Math.sin(a)*.267],.007,'metal','#4a5157');}});
   box(m,sx,1.35,-half-.06,.10,.36,.08,'trim',blk);box(m,sx,1.695,-half-.13,.24,.055,.14,'trim',blk);box(m,sx,1.705,-half-.203,.20,.035,.008,'tail','#c01d1d');
  }});
 /* Hummer EV pickup: tall, wide, a light bar across the nose; edition: a stainless wedge pickup */
 car('hummerev',{name:'GMC Hummer EV',w:2.20,cabin:'raptor',
  D:boxyD({L:5.507,H:2.02,wb:3.445,Wf:1.04,Wr:1.04,floor:.40,sill:.48,noseBottom:.50,tailBottom:.56,yw:1.25,wheels:[{R:.44},{R:.44}],roof:.84,aBase:.82,cBase:.86}),
  PM:{fOH:.95,top:[[0,1.06],[.05,1.24],[.3,1.32],[.95,1.37],[1.5,1.43],[1.62,1.50],[1.9,1.84],[2.15,2.0],[2.3,2.02],[3.4,2.02],[3.52,1.96],[3.56,1.55],[3.62,1.48],[5.45,1.48],[5.507,1.38]],
   belt:[[1.62,1.51],[3.55,1.53]],shoulder:[[0,1.08],[.3,1.30],[1.62,1.47],[3.55,1.50],[3.62,1.46],[5.5,1.40]],ws:1.62,roofF:2.2,roofR:3.45,rw:3.55,...house(1.62,2.22,3.42,3.56,1.53,1.95,[2.78])},
  wheels:wheelPair(.44,.32,.44,.32,.90),style:{...W10,spokes:6,spoke:'#1b1e22',face:'#2e3339',caliper:'#3a4047'},
  draw:c=>{const {m,half,zF,zR,S,detail}=c,zm=S.map.zm,blk='#14171a';
   for(const s of [-1,1])for(const z of [zF,zR])flare(m,s*1.04,z,.44,blk,s);
   decal.front(m,[[-1.0,1.02],[1.0,1.02],[1.0,1.30],[-1.0,1.30]],'trim',blk,.0016);decal.front(m,[[-.96,1.20],[.96,1.20],[.96,1.23],[-.96,1.23]],'head','#f4f8ff',.003);
   for(let k=0;k<(detail>0?6:3);k++){const x=-.5+k*(detail>0?.2:.5);decal.front(m,roundRect(x,1.10,.12,.06,.02),'head','#f4f8ff',.003);}
   box(m,0,.56,half+.04,2.10,.30,.16,'trim',blk);box(m,0,.62,-half-.03,2.10,.26,.12,'trim',blk);
   decal.top(m,roundRect(0,(zm(3.70)+zm(5.40))/2,1.86,zm(3.70)-zm(5.40),.04),'trim','#1a1d21',.002);
   decal.top(m,[[-.80,zm(2.32)],[.80,zm(2.32)],[.80,zm(3.36)],[-.80,zm(3.36)]],'glass','#1a2630',.003);
   for(const s of [-1,1])decal.rear(m,[[s*1.0,1.30],[s*.30,1.30],[s*.30,1.34],[s*1.0,1.34]],'tail',undefined,.003);
  }});
 car('cybertruck',{name:'Cybertruck',w:2.20,cabin:'raptor',
  D:boxyD({L:5.683,H:1.79,wb:3.81,Wf:1.02,Wr:1.02,angular:true,floor:.40,sill:.46,noseBottom:.46,tailBottom:.52,yw:1.15,wheels:[{R:.43},{R:.43}],roof:.70,aBase:.74,cBase:.80,beltIn:.12,fr:.04,rr:.04,tipF:.97,tipR:.98}),
  PM:{fOH:1.05,top:[[0,.98],[.04,1.06],[.3,1.12],[1.0,1.30],[1.8,1.50],[2.6,1.74],[2.8,1.79],[3.0,1.775],[4.4,1.55],[5.55,1.34],[5.683,1.22]],
   belt:[[1.2,1.22],[3.9,1.26],[5.6,1.30]],shoulder:[[0,1.0],[.3,1.10],[1.2,1.20],[3.9,1.24],[5.683,1.22]],ws:1.10,roofF:2.72,roofR:2.92,rw:3.95,...house(1.10,2.70,2.95,3.95,1.26,1.70,[2.62])},
  wheels:wheelPair(.43,.30,.43,.30,.88),style:{...W10,spokes:8,spoke:'#1b1e22',face:'#2a2f34',caliper:'#3a4047'},
  draw:c=>{const {m,half,zF,zR,S}=c,zm=S.map.zm,blk='#1a1d20';
   for(const s of [-1,1])for(const z of [zF,zR])flare(m,s*1.02,z,.43,blk,s);
   decal.front(m,[[-1.0,1.10],[1.0,1.10],[1.0,1.125],[-1.0,1.125]],'head','#f4f8ff',.003);decal.rear(m,[[-1.0,1.18],[1.0,1.18],[1.0,1.21],[-1.0,1.21]],'tail',undefined,.003);
   box(m,0,.50,half-.02,2.0,.28,.10,'trim',blk);box(m,0,.52,-half+.0,2.0,.26,.10,'trim',blk);
   decal.top(m,[[-.72,zm(1.10)],[.72,zm(1.10)],[.56,zm(2.64)],[-.56,zm(2.64)]],'glass','#1a2630',.004);
   for(const s of [-1,1])surfaceLine(m,[[s*3,1.25,zm(1.2)],[s*3,1.27,zm(5.5)]],.006,'seam','#6d757c',0,.001);
  }});
 editions.hummerev={name:'Cybertruck',base:'#b6bbbf',accent:'#1a1d20',wheel:'#2a2e33',model:{id:'cybertruck',name:'Cybertruck',l:5.683,w:2.20,h:1.79,ax:[1.05/5.683,(1.05+3.81)/5.683],cabin:'raptor'}};

 /* Presidential limousine: a tall, armoured saloon on a truck chassis, small thick windows, flags on the front wings */
 car('limo',{name:'Presidential limousine',w:2.05,cabin:'g63',
  D:boxyD({L:5.5,H:1.78,wb:3.45,Wf:.96,Wr:.96,floor:.26,sill:.30,noseBottom:.28,tailBottom:.34,yw:.85,wheels:[{R:.42},{R:.42}],roof:.78,aBase:.70,cBase:.72,beltIn:.14,fr:.14,rr:.12,tipF:.90,tipR:.92,endRound:.05,endRoundRear:.05}),
  PM:{fOH:1.0,top:[[0,.88],[.05,1.0],[.3,1.08],[1.0,1.15],[1.55,1.20],[1.7,1.24],[2.05,1.60],[2.35,1.78],[4.0,1.78],[4.3,1.62],[4.55,1.30],[4.7,1.27],[5.4,1.24],[5.5,1.12]],
   belt:[[1.7,1.25],[4.55,1.31]],shoulder:[[0,.90],[.3,1.06],[1.7,1.22],[4.55,1.28],[5.5,1.12]],ws:1.7,roofF:2.35,roofR:4.05,rw:4.55,...house(1.7,2.30,4.05,4.55,1.34,1.66,[3.0,3.68],.12)},
  wheels:wheelPair(.42,.28,.42,.28,.86),style:{...W10,spokes:10,spoke:'#8b9298',face:'#c6ccd1',caliper:'#3a4047'},
  draw:c=>{const {m,half,zF,S,detail}=c,zm=S.map.zm,chrome='#d0d5d9';
   stdBody(c,{cuts:[zm(2.1),zm(3.0),zm(3.75)],cutTop:1.66,sillTop:.36,handle:[zm(2.8),1.20],mirror:[zm(1.95),1.36,.14,.20,.12]});
   decal.front(m,[[-.48,.62],[.48,.62],[.48,1.02],[-.48,1.02]],'metal',chrome,.0016);for(let k=0;k<(detail>0?12:5);k++){const x=-.44+k*(detail>0?.08:.22);decal.front(m,[[x-.012,.65],[x+.012,.65],[x+.012,.99],[x-.012,.99]],'grille','#0c0f12',.003);}
   for(const s of [-1,1]){decal.front(m,roundRect(s*.74,.92,.26,.12,.02),'head','#f2f8ff',.003);decal.rear(m,roundRect(s*.82,1.06,.12,.28,.02),'tail',undefined,.003);
    // the flags on the front wings: a pole and a small striped flag
    const fz=zF+.20,y=1.14;tubeN(m,[s*.80,y,fz],[s*.80,y+.42,fz],.008,6,'metal',chrome);
    for(let k=0;k<4;k++)box(m,s*.80,y+.24+k*.04,fz-.15,.008,.04,.28,'trim',k%2?'#f2f2f2':'#b3262c');box(m,s*.80,y+.34,fz-.06,.010,.06,.11,'trim','#1f3d78');}
   box(m,0,.36,half+.02,2.0,.20,.14,'metal',chrome);box(m,0,.40,-half-.02,2.0,.20,.12,'metal',chrome);decal.rear(m,[[-.16,.78],[.16,.78],[.16,.90],[-.16,.90]],'plate','#e2e3dc',.003);
  }});

 /* Paddy wagon: a van cab and a tall windowless box with barred slits, a light bar and a push bar */
 car('paddywagon',{name:'Paddy wagon',w:2.10,cabin:'raptor',
  D:boxyD({L:6.1,H:2.62,wb:3.66,Wf:.99,Wr:1.02,floor:.32,sill:.36,noseBottom:.40,tailBottom:.46,yw:1.30,wheels:[{R:.40},{R:.40}],roof:.90,aBase:.84,cBase:.92}),
  PM:{fOH:.95,top:[[0,.96],[.05,1.06],[.3,1.13],[.9,1.19],[1.15,1.26],[1.40,1.66],[1.60,1.96],[1.75,2.06],[1.88,2.08],[1.95,2.62],[6.0,2.62],[6.1,2.50]],
   belt:[[1.15,1.28],[6.0,1.36]],shoulder:[[0,.98],[.3,1.12],[1.15,1.26],[6.0,1.34],[6.1,1.24]],ws:1.15,roofF:1.66,roofR:1.88,rw:1.98,...house(1.15,1.62,1.86,2.0,1.30,1.86,[])},
  wheels:wheelPair(.40,.245,.40,.30,.92,.90),style:{...W10,spokes:8,spoke:'#1b1e22',face:'#2a2f34',caliper:'#3a4047'},
  draw:c=>{const {m,half,S,detail}=c,zm=S.map.zm,blk='#121417';
   sides(m,[[half-.4,.40],[-half+.05,.40],[-half+.05,1.10],[half-.4,1.10]],'accent',blk,.002);
   for(const s of [-1,1])for(const z of [zm(2.9),zm(3.9),zm(4.9)]){decal.side(m,s,[[z+.30,1.95],[z-.30,1.95],[z-.30,2.20],[z+.30,2.20]],'glass','#1a2630',.003);
    for(let k=0;k<(detail>0?6:3);k++){const zz=z-.27+k*(detail>0?.108:.27);decal.side(m,s,[[zz-.012,1.95],[zz+.012,1.95],[zz+.012,2.20],[zz-.012,2.20]],'metal','#9aa3aa',.005);}}
   lightBar(m,2.08,zm(1.78),1.30,['#d0202a','#f4f6f8','#2a5bd7','#f4f6f8','#d0202a'],detail);
   decal.front(m,[[-.58,.66],[.58,.66],[.58,1.04],[-.58,1.04]],'grille','#0c0f12',.002);for(const s of [-1,1]){decal.front(m,roundRect(s*.80,.98,.22,.14,.03),'head','#f2f8ff',.003);decal.rear(m,roundRect(s*.94,1.0,.12,.30,.03),'tail',undefined,.003);}
   // push bar on the nose, the rear doors and step
   for(const s of [-1,1])tubeN(m,[s*.45,.40,half+.10],[s*.45,1.10,half+.10],.035,8,'trim',blk);tubeN(m,[-.6,.95,half+.12],[.6,.95,half+.12],.03,8,'trim',blk);tubeN(m,[-.6,.55,half+.12],[.6,.55,half+.12],.03,8,'trim',blk);
   decal.rear(m,[[-.003,.50],[.003,.50],[.003,2.4],[-.003,2.4]],'seam','#2c343b',.003);box(m,0,.40,-half-.15,1.4,.06,.30,'metal','#6d757c');
  }});

 /* Coach's car: a mid-size SUV towing a dinghy trailer (two small sailing dinghies, the top one upside down) */
 car('coachcar',{name:"Coach's car + TGS trailer",w:1.925,cabin:'g63',
  D:boxyD({L:4.83,H:1.82,wb:2.79,Wf:.91,Wr:.91,floor:.30,sill:.36,noseBottom:.36,tailBottom:.44,yw:.95,wheels:[{R:.39},{R:.39}],roof:.78,aBase:.74,cBase:.80,beltIn:.12,fr:.14,rr:.10,tipF:.90,tipR:.94,endRound:.05}),
  PM:{fOH:.90,top:[[0,.82],[.05,.96],[.3,1.06],[.9,1.12],[1.4,1.18],[1.55,1.22],[1.95,1.62],[2.2,1.80],[2.4,1.82],[4.45,1.80],[4.65,1.68],[4.78,1.20],[4.83,1.0]],
   belt:[[1.55,1.24],[4.62,1.30]],shoulder:[[0,.84],[.3,1.04],[1.55,1.20],[4.62,1.26],[4.83,1.0]],ws:1.55,roofF:2.25,roofR:4.45,rw:4.62,...house(1.55,2.22,4.42,4.64,1.30,1.74,[2.95,3.75])},
  wheels:wheelPair(.39,.265,.39,.265,.80),style:{...W5,twin:false,spokes:6,spoke:'#8b9298',face:'#c6ccd1',caliper:'#3a4047'},
  draw:c=>{const {m,half,S,detail}=c,zm=S.map.zm,blk='#16191c';
   stdBody(c,{cuts:[zm(1.95),zm(2.95),zm(3.75)],cutTop:1.70,sillTop:.40,handle:[zm(2.8),1.20],mirror:[zm(1.85),1.34,.13,.19,.11]});
   decal.front(m,[[-.62,.62],[.62,.62],[.62,.92],[-.62,.92]],'grille','#0c0f12',.002);for(const s of [-1,1]){decal.front(m,roundRect(s*.74,.94,.28,.12,.03),'head','#f2f8ff',.003);decal.rear(m,roundRect(s*.82,1.12,.12,.28,.02),'tail',undefined,.003);}
   box(m,0,.38,half+.02,1.86,.22,.14,'trim',blk);box(m,0,.42,-half-.02,1.86,.22,.12,'trim',blk);for(const s of [-1,1])box(m,s*.62,1.82,zm(3.3),.05,.06,2.0,'trim',blk);
   // the trailer: hitch, A-frame drawbar, a frame, one axle on its own small wheels (not the car's), and the two dinghies
   const tz=-half-.30,T0=tz-.9,T1=T0-2.6,ty=.55,st=m.parts.length;
   box(m,0,.36,tz+.05,.10,.10,.30,'metal','#2b3035');for(const s of [-1,1])tubeN(m,[0,.46,tz-.05],[s*.62,ty,T0],.035,8,'metal','#9aa3aa');
   for(const s of [-1,1])tubeN(m,[s*.62,ty,T0],[s*.62,ty,T1],.035,8,'metal','#9aa3aa');for(const z of [T0,(T0+T1)/2,T1])tubeN(m,[-.62,ty,z],[.62,ty,z],.03,8,'metal','#9aa3aa');
   for(const s of [-1,1]){tubeN(m,[s*.62,ty,T0-.4],[s*.62,1.25,T0-.4],.025,6,'metal','#9aa3aa');tubeN(m,[s*.62,ty,T1+.2],[s*.62,1.25,T1+.2],.025,6,'metal','#9aa3aa');}
   for(const s of [-1,1]){const zc=(T0+T1)/2;revolve(m,s*.78,.26,zc,[[-.08,.14],[-.08,.26],[.08,.26],[.08,.14]],detail===0?10:20,'rubber','#16191b');revolve(m,s*.78,.26,zc,[[-.06,.02],[-.06,.14],[.06,.14],[.06,.02]],detail===0?8:14,'metal','#c3c8cc');
    box(m,s*.78,.42,zc,.20,.04,.70,'trim',blk);decal.rear(m,[[s*.70,.44],[s*.55,.44],[s*.55,.52],[s*.70,.52]],'tail',undefined,.003);}
   OPT(m,(T0+T1)/2,ty+.06,false,'#f2f2f0');OPT(m,(T0+T1)/2,1.30,true,'#e7e1d0');
   for(const p of m.parts.slice(st)){p.component='trailer';for(const f of p.faces)f.fixed='trailer';}   // f.fixed: stays with the body, never a loose panel
  }});

 /* Lowrider: a long, low two-door hardtop on small wire wheels, chrome everywhere */
 car('lowrider',{name:"Lowrider ('64 hardtop)",w:2.03,cabin:'mustang',
  D:{L:5.33,H:1.30,wb:3.0,Wf:.97,Wr:.97,waist:0,roof:.62,aBase:.70,cBase:.62,beltIn:.12,crestIn:.04,hood:.80,floor:.10,sill:.14,noseBottom:.14,tailBottom:.22,yw:.62,fr:.20,rr:.16,tipF:.90,tipR:.92,wheels:[{R:.30},{R:.30}],archGap:.06,endRound:.04,endRoundRear:.04},
  PM:{fOH:1.0,top:[[0,.60],[.05,.72],[.3,.78],[1.0,.82],[1.75,.86],[1.85,.88],[2.25,1.16],[2.55,1.30],[3.25,1.30],[3.65,1.10],[3.85,.90],[4.0,.88],[5.2,.86],[5.33,.76]],
   belt:[[1.85,.89],[3.9,.91]],shoulder:[[0,.62],[.3,.76],[1.0,.80],[1.85,.86],[3.9,.88],[5.2,.86],[5.33,.76]],ws:1.85,roofF:2.5,roofR:3.3,rw:3.85,...house(1.85,2.45,3.30,3.88,.91,1.22,[3.0])},
  wheels:wheelPair(.30,.20,.30,.20,.84,.84,.1905),style:{...W10,spokes:20,twin:false,spokeW:[.004,.004],spokeD:.01,dish:.07,spoke:'#e3e6e9',face:'#d9dde1',lip:'#eef0f2',cap:'#e3e6e9',caliper:'#4a5157',barrel:'#c3c8cc'},
  draw:c=>{const {m,half,zF,zR,S,detail}=c,zm=S.map.zm,chrome='#dde1e4';
   stdBody(c,{cuts:[zm(2.05),zm(3.10)],cutTop:1.20,sillTop:.20,handle:[zm(2.95),.84],mirror:[zm(2.0),.94,.12,.12,.10],mirrorCol:chrome});
   // the chrome spear down each side, the wide bumpers and grille, three round lamps a side at the back
   sides(m,[[half-.2,.66],[-half+.2,.70],[-half+.2,.72],[half-.2,.68]],'metal',chrome,.0022);sides(m,[[zF-.5,.20],[zR+.5,.20],[zR+.5,.24],[zF-.5,.24]],'metal',chrome,.0022);
   decal.front(m,[[-.86,.42],[.86,.42],[.86,.66],[-.86,.66]],'metal',chrome,.0016);decal.front(m,[[-.80,.45],[.80,.45],[.80,.63],[-.80,.63]],'grille','#14171a',.0026);
   if(detail>0)for(let k=0;k<12;k++){const x=-.74+k*.135;decal.front(m,[[x-.004,.46],[x+.004,.46],[x+.004,.62],[x-.004,.62]],'metal',chrome,.0036);}
   for(const s of [-1,1])for(const x of [.62,.80])decal.front(m,ellipse(s*x,.54,.07,.07,20),'head','#f4f8ff',.004);
   for(const s of [-1,1])for(const x of [.42,.62,.82])decal.rear(m,ellipse(s*x,.62,.06,.06,18),'tail',undefined,.003);
   box(m,0,.28,half+.02,2.0,.12,.10,'metal',chrome);box(m,0,.30,-half-.02,2.0,.12,.10,'metal',chrome);decal.rear(m,[[-.16,.36],[.16,.36],[.16,.48],[-.16,.48]],'plate','#e2e3dc',.003);
   // a white pinstripe over the hood and the deck lid
   if(detail>0)for(const s of [-1,1])decal.top(m,[[s*.30,zm(.4)],[s*.31,zm(.4)],[s*.33,zm(1.6)],[s*.32,zm(1.6)]],'accent','#f2f2f2',.002);
  }});

 /* Golf cart: a moulded tub, a bench, four posts holding a flat roof, a fold-down windscreen and a bag rack */
 C.golfcart={name:'Golf cart',l:2.44,w:1.22,h:1.80,ax:[.40/2.44,(.40+1.66)/2.44],roof:[.3,.45,.65,.8],belt:.66,nose:.5,tail:.65,cabin:'miata'};
 FLEET.golfcart=(paint,ed,detail)=>{const L=2.44,w=1.22,hw=w/2,half=L/2,zF=half-.40,zR=zF-1.66,m={id:'golfcart',variantId:'golfcart',name:'Golf cart',l:L,w,h:1.80,paint,parts:[],cabin:'miata'};
  const N=detail===0?8:16,rings=[],blk='#1b1e22',seat='#e8e3d6';
  for(let j=0;j<=N;j++){const u=j/N,z=half-u*L,front=Math.max(0,1-(half-z)/.55),top=u<.25?mix(.66,.92,Math.min(1,u/.2)):u<.32?.92:.70,ww=hw*(1-.12*front*front),bot=.24;
   rings.push([[-ww*.96,bot,z],[-ww,bot+.08,z],[-ww,top-.05,z],[-ww*.94,top,z],[ww*.94,top,z],[ww,top-.05,z],[ww,bot+.08,z],[ww*.96,bot,z]]);}
  loft(m,rings);m.parts.at(-1).component='body';
  box(m,0,.70,-.10,1.05,.12,.55,'trim',seat);box(m,0,.82,-.40,1.05,.44,.10,'trim',seat);box(m,0,.24,.35,.95,.04,.70,'trim',blk);
  for(const s of [-1,1]){tubeN(m,[s*.52,.90,.38],[s*.50,1.76,.18],.022,8,'metal','#c3c8cc');tubeN(m,[s*.52,.72,-.45],[s*.52,1.76,-.45],.022,8,'metal','#c3c8cc');}
  box(m,0,1.76,-.08,1.20,.05,1.40,'paint');
  patch(m,[[-.50,.95,.39],[.50,.95,.39],[.48,1.68,.20],[-.48,1.68,.20]].reverse(),'glass','#9fb4c4');
  // the steering column and wheel, the bag rack at the back, lamps
  tubeN(m,[.25,.62,.55],[.25,1.02,.30],.02,8,'trim',blk);flatRing(m,.25,1.02,.30,[[-.015,.15],[-.015,.18],[.015,.18],[.015,.15]],detail===0?10:20,'trim',blk);
  box(m,0,.70,-half+.06,.9,.06,.25,'metal','#8b949b');box(m,0,.70,-half-.08,.9,.50,.04,'metal','#8b949b');
  for(const s of [-1,1]){box(m,s*.40,.70,half-.01,.16,.08,.03,'head','#f2f8ff');box(m,s*.48,.56,-half-.01,.10,.10,.03,'tail');}
  for(const s of [-1,1])for(const z of [zF,zR])wheelSet(m,{...W10,spokes:6,spoke:'#8b9298',face:'#c6ccd1',caliper:'#4a5157',R:.23,width:.18,rim:.13,disc:.09,caliperA:-PI/2,side:s,x:s*(hw-.10),z},detail);
  m.bounds={min:[-hw-.05,0,-half-.12],max:[hw+.05,1.82,half+.05]};m.exhausts=[];return m;};

 /* Tank: a sloped hull over full-length tracks with skirts, six road wheels a side, a wedge turret and a long gun */
 C.tank={name:'Battle tank',l:7.0,w:3.50,h:2.40,ax:[1.15/7.0,(1.15+4.7)/7.0],roof:[.3,.45,.65,.8],belt:.66,nose:.5,tail:.65,cabin:'raptor'};
 FLEET.tank=(paint,ed,detail)=>{const L=7.0,w=3.50,hw=w/2,half=L/2,m={id:'tank',variantId:'tank',name:'Battle tank',l:L,w,h:2.40,paint,parts:[],cabin:'raptor'};
  const P=paint,dk='#2a2e24',blk='#15171a',N=detail===0?6:12;
  // hull: a sloped glacis at the front, flat deck, a slight slope at the back
  const prof=[[half,.75],[half-.10,.92],[half-1.35,1.45],[-half+.35,1.45],[-half,1.05]],rings=[];
  for(const [z,y] of prof){const ww=hw-.62;rings.push([[-ww,.48,z],[-ww,y-.04,z],[-ww*.96,y,z],[ww*.96,y,z],[ww,y-.04,z],[ww,.48,z]]);}
  loft(m,rings);m.parts.at(-1).component='body';
  // tracks and skirts
  for(const s of [-1,1]){const x=s*(hw-.33);
   const t=[];for(const [z,y] of [[half-.15,.55],[half-.55,.05],[-half+.45,.05],[-half+.05,.55],[-half+.30,.95],[half-.35,.95]]){t.push([x-.31,y,z],[x+.31,y,z]);}
   const v=[];for(let k=0;k<6;k++)v.push(t[2*k]);for(let k=0;k<6;k++)v.push(t[2*k+1]);
   const f=[[0,1,2,3,4,5].reverse(),[6,7,8,9,10,11]];for(let k=0;k<6;k++)f.push([k,(k+1)%6,6+(k+1)%6,6+k]);solid(m,v,f,'rubber','#1c1e1f');
   box(m,s*(hw-.05),.62,0,.10,.58,L-.6,'paint');
   for(let k=0;k<6;k++){const z=half-1.15-k*.94;revolve(m,x+s*.33,.40,z,[[-.02,.05],[-.02,.33],[.02,.33],[.02,.05]],N,'metal',dk);}}
  // turret, mantlet, gun, hatches, a machine gun, smoke dischargers
  const tr=[[1.55,1.45],[1.25,2.20],[-1.30,2.30],[-1.85,1.95],[-1.90,1.45]],tw=[1.05,1.25,1.30,1.20,1.10],rt=[];
  for(let k=0;k<tr.length;k++){const [z,y]=tr[k],ww=tw[k];rt.push([[-ww,1.45,z+.25],[-ww,y-.08,z+.25],[-ww*.85,y,z+.25],[ww*.85,y,z+.25],[ww,y-.08,z+.25],[ww,1.45,z+.25]]);}
  loft(m,rt);m.parts.at(-1).component='body';
  box(m,0,1.62,1.92,.62,.52,.32,'paint');tubeN(m,[0,1.88,2.0],[0,1.88,5.05],.075,detail===0?8:14,'paint',P);tubeN(m,[0,1.88,3.6],[0,1.88,4.2],.11,detail===0?8:14,'paint',P);tubeN(m,[0,1.88,5.0],[0,1.88,5.12],.09,detail===0?8:14,'trim',blk);
  for(const [x,z] of [[.55,-.4],[-.45,-.1]])flatRing(m,x,2.30,z,[[0,.0001],[0,.30],[.07,.30],[.08,.0001]],N,'paint',P);
  tubeN(m,[.55,2.44,-.2],[.55,2.44,.55],.025,8,'trim',blk);
  for(const s of [-1,1])for(let k=0;k<3;k++)tubeN(m,[s*1.0,2.0+k*.08,1.45],[s*1.12,2.05+k*.08,1.62],.04,8,'trim',dk);
  box(m,0,1.45,-half+.10,2.0,.30,.12,'trim',dk);for(const s of [-1,1]){box(m,s*1.0,1.0,half-.02,.18,.10,.04,'head','#f2f8ff');box(m,s*1.1,1.1,-half-.01,.12,.10,.03,'tail');}
  // four hidden corner wheels inside the tracks: what the game's suspension and wheel measurement stand on
  for(const s of [-1,1])for(const z of [half-1.15,half-1.15-4.7])wheelSet(m,{...W10,spoke:dk,face:dk,caliper:dk,R:.42,width:.50,rim:.30,disc:.2,caliperA:-PI/2,side:s,x:s*(hw-.33),z},detail);
  m.bounds={min:[-hw-.05,0,-half-.05],max:[hw+.05,2.48,5.15]};m.exhausts=[[1.0,1.2,-half,.06],[-1.0,1.2,-half,.06]];return m;};

 /* ------------------------------ Fantasy vehicles (v110.94) ----------------------------------------------------------
  * Look-alikes of film and cartoon vehicles, drawn by hand for this private game (the owner: "this is a private game for
  * me. if i go public, we can rename things"): a long-nose tractor in red and blue with flames, a red stock car with eyes on
  * its windscreen and a lightning bolt, a red and blue coupe with a web on its hood and mask eyes, a flower-painted van, and
  * a white and blue wedge with a T on its hood. Characters' eyes replace the windscreen, so these cars' first-person view
  * is from the nose (m.eye: the open-seat cockpit view). */
 // eyes painted where the windscreen was: the windscreen glass goes, and the eyes lie on the body under it
 const noScreen=(m)=>{for(const p of m.parts){if(p.material!=='glass'&&!p.faces.some(f=>f.material==='glass'))continue;
   p.faces=p.faces.filter(f=>{if(f.material!=='glass')return true;const q=f.i.map(i=>p.v[i]),n=cross(sub(q[1],q[0]),sub(q[2],q[0])),l=Math.hypot(...n)||1;const cz=q.reduce((a,v)=>a+v[2],0)/q.length;return !(Math.abs(n[2]/l)>.25&&cz>0);});}
  m.parts=m.parts.filter(p=>p.faces.length);};
 // a seven-segment number on each door (reads front to back on the left, back to front on the right)
 const SEG={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg'};
 const number=(m,txt,zc,yc,h,col)=>{const w=h*.55,t=h*.14,gap=h*.2;
  for(const s of [-1,1])[...txt].forEach((ch,k)=>{const u0=(k-(txt.length-1)/2)*(w+gap),Z=u=>zc-s*(u0+u),seg={a:[-w/2,h/2-t,w/2,h/2],g:[-w/2,-t/2,w/2,t/2],d:[-w/2,-h/2,w/2,-h/2+t],f:[-w/2,0,-w/2+t,h/2],b:[w/2-t,0,w/2,h/2],e:[-w/2,-h/2,-w/2+t,0],c:[w/2-t,-h/2,w/2,0]};
   for(const c of SEG[ch]||''){const [u0_,v0,u1,v1]=seg[c];decal.side(m,s,[[Z(u0_),yc+v0],[Z(u1),yc+v0],[Z(u1),yc+v1],[Z(u0_),yc+v1]],'accent',col,.004);}});};

 /* Long-nose tractor (Optimus Prime look): red cab and hood with flames over a blue lower body, chrome grille, tanks and stacks */
 car('prime',{name:'Optimus Prime (truck)',w:2.50,cabin:'raptor',
  D:boxyD({L:6.5,H:2.72,wb:4.2,Wf:1.10,Wr:1.16,floor:.50,sill:.60,noseBottom:.55,tailBottom:.75,yw:1.5,wheels:[{R:.52},{R:.52}],roof:.86,aBase:.84,cBase:.90,tipF:.84}),
  PM:{fOH:.75,top:[[0,1.30],[.06,1.52],[.3,1.62],[1.2,1.74],[2.2,1.86],[2.3,1.98],[2.5,2.46],[2.62,2.62],[2.8,2.68],[3.75,2.72],[3.85,2.66],[3.9,1.50],[4.0,1.25],[6.4,1.22],[6.5,1.12]],
   belt:[[2.3,2.0],[3.88,2.02]],shoulder:[[0,1.32],[.3,1.60],[2.3,1.95],[3.88,1.98],[4.0,1.22],[6.5,1.12]],ws:2.3,roofF:2.7,roofR:3.75,rw:3.88,...house(2.3,2.66,3.70,3.88,2.02,2.52,[3.05],.08)},
  wheels:wheelPair(.52,.30,.52,.62,1.0,.92),style:{...W10,spokes:10,spoke:'#c9cfd3',face:'#d9dde1',caliper:'#3a4047'},
  draw:c=>{const {m,half,zF,zR,S,detail}=c,zm=S.map.zm,blue='#1f4fa8',chrome='#d9dde1',blk='#14171a';
   sides(m,[[half-.05,.62],[-half+.05,.62],[-half+.05,1.36],[half-.05,1.36]],'accent',blue,.0022);
   // flames licking back along the hood sides: yellow tongues inside orange ones
   for(const [col,k,off] of [['#ff7a1a',1,.003],['#ffd23a',.6,.0045]])for(let j=0;j<5;j++){const z0=zm(.15+j*.06),y0=1.25+j*.07,L=(1.3+j*.18)*k;
    sides(m,[[z0,y0-.05*k],[z0-L*.55,y0-.02*k],[z0-L,y0+.06*k],[z0-L*.6,y0+.04*k],[z0-.05,y0+.06*k]],'accent',col,off);}
   // the chrome grille and bumper, round lamps, a sun visor and horns, the stacks behind the cab, the fuel tanks and steps
   decal.front(m,[[-.55,.78],[.55,.78],[.55,1.62],[-.55,1.62]],'metal',chrome,.0016);for(let k=0;k<(detail>0?11:5);k++){const x=-.48+k*(detail>0?.096:.24);decal.front(m,[[x-.02,.84],[x+.02,.84],[x+.02,1.56],[x-.02,1.56]],'grille','#101215',.003);}
   for(const s of [-1,1]){decal.front(m,ellipse(s*.85,1.30,.12,.12,20),'metal',chrome,.003);decal.front(m,ellipse(s*.85,1.30,.10,.10,20),'head','#f4f8ff',.004);}
   box(m,0,.62,half+.04,2.50,.32,.24,'metal',chrome);box(m,0,2.62,zm(2.62),2.0,.04,.30,'trim',blk);
   for(const s of [-1,1]){tubeN(m,[s*.40,2.70,zm(3.0)],[s*.40,2.76,zm(2.55)],.05,10,'metal',chrome);
    tubeN(m,[s*1.12,1.0,zm(4.02)],[s*1.12,2.86,zm(4.02)],.075,12,'metal',chrome);
    tubeN(m,[s*1.0,.80,zm(2.55)],[s*1.0,.80,zm(3.75)],.28,detail===0?10:18,'metal',chrome);for(let k=0;k<2;k++)box(m,s*1.18,.48+k*.24,zm(2.4),.10,.03,.40,'metal','#aab1b7');
    for(const z of [zR])flare(m,s*1.16,z,.52,blk,s);box(m,s*1.12,.12,zR-.70,.30,.50,.03,'rubber','#16181b');}
   // the fifth-wheel plate on the deck, tail lamps
   box(m,0,1.25,zm(5.3),1.2,.08,1.0,'metal','#5a6067');for(const s of [-1,1])decal.rear(m,roundRect(s*1.0,1.05,.16,.10,.02),'tail',undefined,.003);void zF;
  }});

 /* Red stock car with eyes (Lightning McQueen look): eyes for a windscreen, a lightning bolt and 95 on each side */
 car('mcqueen',{name:'Lightning McQueen',w:1.95,cabin:'mustang',
  D:{L:4.6,H:1.25,wb:2.70,Wf:.93,Wr:.93,waist:.04,roof:.56,aBase:.70,cBase:.58,beltIn:.16,crestIn:.06,hood:.72,floor:.12,sill:.16,noseBottom:.14,tailBottom:.24,yw:.58,fr:.40,rr:.30,tipF:.76,tipR:.84,wheels:[{R:.33},{R:.33}],archGap:.05},
  PM:{fOH:.95,top:[[0,.48],[.05,.60],[.3,.70],[.95,.78],[1.5,.86],[1.62,.88],[2.0,1.12],[2.3,1.25],[2.85,1.24],[3.25,1.06],[3.55,.95],[3.8,.94],[4.5,.93],[4.6,.84]],
   belt:[[1.62,.89],[3.55,.95]],shoulder:[[0,.50],[.3,.68],[.95,.76],[1.62,.86],[2.6,.88],[3.55,.93],[4.6,.84]],ws:1.62,roofF:2.25,roofR:2.90,rw:3.55,...house(1.62,2.25,2.88,3.58,.93,1.19,[2.75])},
  wheels:wheelPair(.33,.26,.33,.28,.82),style:{...W5,twin:false,spokes:5,spoke:'#d9dde1',face:'#c3202b',caliper:'#3a4047'},
  draw:c=>{const {m,sec,half,zF,zR,S,detail}=c,zm=S.map.zm,yel='#ffd23a',org='#ff7a1a';
   stdBody(c,{cuts:[zm(1.85),zm(3.0)],cutTop:1.16,sillTop:.20,mirror:[zm(1.75),.98,.10,.12,.08]});
   // the eyes where the windscreen was: a pale screen, two big whites, blue irises, black pupils, a red brow over each
   const z0=zm(1.66),z1=zm(2.22);decal.top(m,[[-.70,z0],[.70,z0],[.58,z1],[-.58,z1]],'accent','#2a3138',.003);
   for(const s of [-1,1]){const cz=(z0+z1)/2;decal.top(m,ellipse(s*.30,cz,.26,.25,24).map(([x,z])=>[x,z]),'accent','#f4f6f8',.0045);decal.top(m,ellipse(s*.26,cz-.02,.13,.15,20),'accent','#3a7bd5',.006);decal.top(m,ellipse(s*.25,cz-.03,.06,.07,14),'accent','#0b0d10',.0075);decal.top(m,ellipse(s*.22,cz+.03,.025,.025,8),'accent','#ffffff',.009);
    decal.top(m,[[s*.06,z1+.02],[s*.56,z1+.02],[s*.56,z1-.06],[s*.06,z1-.02]],'paint',undefined,.0085);}
   // a grin in the grille, the lightning bolt, the number, sponsors-free tail
   decal.front(m,[[-.55,.30],[.55,.30],[.42,.20],[-.42,.20]],'grille','#0b0d10',.002);decal.front(m,[[-.40,.235],[.40,.235],[.36,.215],[-.36,.215]],'accent','#f4f6f8',.003);
   // the bolt runs back along the doors from the front wing: an orange zig-zag with a yellow one inside it
   for(const s of [-1,1]){const bolt=k=>[[0,.80],[.55,.68],[.42,.68],[1.15,.46],[.80,.60],[.92,.60],[.30,.75],[.42,.75]].map(([u,y])=>[zm(1.70+u*k),.63+(y-.63)*k]);
    decal.side(m,s,bolt(1),'accent',org,.003);decal.side(m,s,bolt(.8),'accent',yel,.0045);}
   number(m,'95',zm(2.75),.62,.22,yel);
   for(const s of [-1,1]){decal.front(m,roundRect(s*.62,.56,.24,.10,.03),'head','#f4f8ff',.003);decal.rear(m,roundRect(s*.66,.76,.22,.10,.03),'tail',undefined,.003);}
   rearWing(m,{span:.78,z0:-half+.03,z1:-half+.22,y:1.0,t:.02,col:'#c3202b',posts:[-.6,.6],base:(x,z)=>topY(sec,z,x),plate:'#c3202b'});void zF;void zR;void detail;
  },
  after:(m)=>{noScreen(m);m.eye=[0,.96,m.bounds.max[2]-.95];}});

 /* Peter Parkedcar: a red coupe with a blue lower body, a black web over the hood and roof, a spider on the hood, mask eyes */
 car('parkedcar',{name:'Peter Parkedcar',w:1.82,cabin:'gtr',
  D:{L:4.5,H:1.36,wb:2.70,Wf:.89,Wr:.90,waist:.03,roof:.54,aBase:.70,cBase:.56,beltIn:.17,crestIn:.07,hood:.64,floor:.14,sill:.17,noseBottom:.16,tailBottom:.27,yw:.55,fr:.45,rr:.36,tipF:.66,tipR:.78,wheels:[{R:.32},{R:.325}],archGap:.04},
  PM:{fOH:.82,top:[[0,.52],[.05,.63],[.3,.74],[.82,.84],[1.3,.91],[1.42,.94],[1.8,1.18],[2.15,1.33],[2.55,1.36],[2.95,1.33],[3.3,1.23],[3.7,1.10],[4.0,1.05],[4.38,1.03],[4.5,.92]],
   belt:[[1.42,.95],[2.4,.97],[3.25,1.0],[3.85,1.05]],shoulder:[[0,.54],[.3,.72],[.82,.83],[1.5,.87],[2.6,.89],[3.4,.93],[4.0,.97],[4.5,.90]],ws:1.42,roofF:2.15,roofR:3.0,rw:3.85,...house(1.42,2.15,3.0,3.86,.97,1.29,[2.82])},
  wheels:wheelPair(.32,.235,.325,.255,.75),style:{...W5,twin:false,spokes:5,spoke:'#1f4fa8',face:'#c3202b',caliper:'#3a4047'},
  draw:c=>{const {m,half,zF,zR,S,detail}=c,zm=S.map.zm,blue='#1f4fa8',blk='#0b0d10';
   stdBody(c,{cuts:[zm(1.62),zm(2.82)],cutTop:1.24,sillTop:.22,handle:[zm(2.7),.86],mirror:[zm(1.55),.97,.12,.16,.09]});
   sides(m,[[half-.05,.18],[-half+.05,.18],[-half+.05,.62],[half-.05,.62]],'accent',blue,.0022);
   // the web: lines out from a point on the hood, crossed by sagging threads
   if(detail>0){const cz=zm(.70),R=[.3,.55,.8];for(let k=0;k<9;k++){const a=-PI*.9+k/8*PI*.8,dx=Math.cos(a),dz=Math.sin(a);decal.top(m,[[-.006*dz,cz],[dx*.85-.006*dz,cz+dz*.85],[dx*.85+.006*dz,cz+dz*.85],[.006*dz,cz]].map(([x,z])=>[x,z]),'accent',blk,.0035);}
    for(const r of R)for(let k=0;k<8;k++){const a0=-PI*.9+k/8*PI*.8,a1=a0+PI*.1,p=a=>[Math.cos(a)*r,cz+Math.sin(a)*r];const [x0,z0]=p(a0),[x1,z1]=p(a1);decal.top(m,[[x0,z0],[x1,z1],[x1,z1+.012],[x0,z0+.012]],'accent',blk,.0036);}}
   // the spider on the hood
   {const cz=zm(.70);decal.top(m,ellipse(0,cz,.06,.12,14),'accent',blk,.005);decal.top(m,ellipse(0,cz+.14,.04,.05,10),'accent',blk,.005);
    for(const s of [-1,1])for(let k=0;k<4;k++){const z=cz+.06-k*.05,a=(k-1.5)*.35;decal.top(m,[[s*.04,z],[s*.22,z+Math.sin(a)*.16+.04],[s*.22,z+Math.sin(a)*.16+.02],[s*.04,z-.015]],'accent',blk,.0055);}}
   // mask eyes where the windscreen was: two big white teardrops with black rims
   const z0=zm(1.46),z1=zm(2.10);decal.top(m,[[-.70,z0],[.70,z0],[.56,z1],[-.56,z1]],'paint',undefined,.003);
   for(const s of [-1,1]){const eye=[[s*.08,z0+.10],[s*.30,z1-.02],[s*.62,z1+.02],[s*.58,z0+.30]];decal.top(m,eye.map(([x,z])=>[x*1.06,z]),'accent',blk,.0045);decal.top(m,eye,'accent','#f4f6f8',.006);}
   for(const s of [-1,1]){decal.front(m,roundRect(s*.62,.66,.24,.08,.03),'head','#f4f8ff',.003);decal.rear(m,roundRect(s*.64,.84,.22,.10,.03),'tail',undefined,.003);}
   decal.front(m,[[-.42,.26],[.42,.26],[.46,.42],[-.46,.42]],'grille',blk,.002);void zF;void zR;
  },
  after:(m)=>{noScreen(m);m.eye=[0,1.0,m.bounds.max[2]-.85];}});

 /* Flower van (Mystery Machine look): a rounded 1960s van, blue-green over green, orange flowers, a roof rack, a spare on the nose */
 car('mysterymachine',{name:'Mystery Machine',w:1.95,cabin:'g63',
  D:boxyD({L:4.75,H:2.0,wb:2.85,Wf:.92,Wr:.92,floor:.26,sill:.30,noseBottom:.30,tailBottom:.36,yw:1.1,wheels:[{R:.36},{R:.36}],roof:.86,aBase:.88,cBase:.90,fr:.20,rr:.16,endRound:.10,endRoundRear:.08,tipF:.90}),
  PM:{fOH:.55,top:[[0,.60],[.04,.82],[.12,1.05],[.25,1.15],[.40,1.30],[.55,1.62],[.70,1.88],[.95,2.0],[4.55,2.0],[4.70,1.90],[4.75,.70]],
   belt:[[.30,1.20],[4.7,1.24]],shoulder:[[0,.62],[.2,1.10],[.4,1.20],[4.7,1.22],[4.75,.70]],ws:.32,roofF:.86,roofR:4.50,rw:4.66,...house(.32,.82,4.45,4.68,1.24,1.82,[1.55,2.55,3.55])},
  wheels:wheelPair(.36,.22,.36,.22,.80),style:{...W10,spokes:5,spoke:'#d9dde1',face:'#e3e6e9',caliper:'#3a4047'},
  draw:c=>{const {m,half,S,detail}=c,zm=S.map.zm,green='#3f8a3a',orange='#ff8a1a';
   sides(m,[[half-.05,.30],[-half+.05,.30],[-half+.05,1.0],[half-.05,1.0]],'accent',green,.0022);sides(m,[[half-.05,1.0],[-half+.05,1.0],[-half+.05,1.06],[half-.05,1.06]],'accent',orange,.003);
   // flowers: five petals round an orange centre, scattered over the green
   const flower=(s,z,y,r)=>{for(let k=0;k<5;k++){const a=k/5*PI*2;decal.side(m,s,ellipse(z+Math.cos(a)*r*.9,y+Math.sin(a)*r*.9,r*.6,r*.6,12),'accent','#f2a33a',.0035);}decal.side(m,s,ellipse(z,y,r*.45,r*.45,12),'accent',orange,.005);};
   for(const s of [-1,1])for(const [d,y,r] of [[1.4,.70,.16],[2.2,.55,.11],[3.0,.75,.14],[3.8,.55,.12],[4.3,.78,.10]])flower(s,zm(d),y,r);
   // roof rack, the spare on the nose, round lamps, chrome bumpers
   for(const s of [-1,1])box(m,s*.80,2.0,zm(2.6),.04,.10,3.0,'metal','#c9ced2');for(let k=0;k<5;k++)box(m,0,2.06,zm(1.4+k*.6),1.64,.03,.04,'metal','#c9ced2');
   for(const s of [-1,1]){decal.front(m,ellipse(s*.70,.82,.09,.09,18),'head','#f4f8ff',.004);decal.rear(m,roundRect(s*.78,.90,.10,.18,.03),'tail',undefined,.003);}
   {const p=revolve(m,0,0,0,[[-.10,.20],[-.10,.32],[.10,.32],[.10,.20]],detail===0?10:20,'rubber','#16191b');for(const v of p.v){const X=v[0];v[0]=v[2];v[2]=half+.08+X;v[1]=.95+v[1];}orientSolid(p);}
   box(m,0,.42,half+.02,1.9,.12,.10,'metal','#d9dde1');box(m,0,.44,-half-.02,1.9,.12,.10,'metal','#d9dde1');
  }});

 /* T-Car look: a low white and blue wedge with a big T on its hood, blue windows trim, twin fins */
 car('tcar',{name:'T-Car',w:2.0,cabin:'corvette',
  D:{L:4.6,H:1.16,wb:2.70,Wf:.98,Wr:1.0,waist:.06,roof:.50,aBase:.72,cBase:.56,beltIn:.20,crestIn:.09,hood:.60,floor:.11,sill:.14,noseBottom:.12,tailBottom:.26,yw:.50,fr:.50,rr:.30,tipF:.58,tipR:.86,wheels:[{R:.33},{R:.35}],archGap:.04},
  PM:{fOH:1.0,top:[[0,.40],[.05,.50],[.4,.64],[1.0,.76],[1.55,.86],[1.70,.88],[2.05,1.06],[2.35,1.16],[2.8,1.15],[3.2,1.06],[3.6,.98],[4.0,.96],[4.45,.95],[4.6,.84]],
   belt:[[1.70,.89],[2.5,.91],[3.3,.95],[3.8,.98]],shoulder:[[0,.42],[.4,.62],[1.0,.78],[1.7,.84],[2.5,.85],[3.3,.90],[4.2,.94],[4.6,.84]],ws:1.70,roofF:2.30,roofR:2.85,rw:3.75,...house(1.70,2.30,2.85,3.78,.91,1.12,[2.72])},
  wheels:wheelPair(.33,.27,.35,.32,.82,.82),style:{...W10,spokes:6,spoke:'#1f4fa8',face:'#d9dde1',caliper:'#1f4fa8'},
  draw:c=>{const {m,sec,half,zF,zR,S,detail}=c,zm=S.map.zm,blue='#1f4fa8',blk='#14171a';
   stdBody(c,{cuts:[zm(1.9),zm(3.0)],cutTop:1.10,sillTop:.18,mirror:[zm(1.8),.95,.11,.14,.08],mirrorCol:blue});
   sides(m,[[half-.1,.16],[-half+.1,.16],[-half+.1,.44],[half-.1,.44]],'accent',blue,.0022);sides(m,[[zF-.4,.72],[zR+.4,.78],[zR+.4,.80],[zF-.4,.74]],'accent',blue,.003);
   // the T on the hood: a bar across and a stem down the middle, blue with a black edge
   const zt=zm(.55);decal.top(m,[[-.40,zt+.10],[.40,zt+.10],[.40,zt-.06],[-.40,zt-.06]],'accent',blk,.004);decal.top(m,[[-.08,zt-.04],[.08,zt-.04],[.08,zt-.72],[-.08,zt-.72]],'accent',blk,.004);
   decal.top(m,[[-.37,zt+.07],[.37,zt+.07],[.37,zt-.03],[-.37,zt-.03]],'accent',blue,.0055);decal.top(m,[[-.05,zt-.03],[.05,zt-.03],[.05,zt-.69],[-.05,zt-.69]],'accent',blue,.0055);
   for(const s of [-1,1]){decal.front(m,[[s*.40,.50],[s*.86,.46],[s*.84,.54],[s*.42,.56]],'head','#cfe8ff',.003);decal.rear(m,[[s*.30,.80],[s*.90,.78],[s*.90,.86],[s*.30,.86]],'tail',undefined,.003);
    prism8(m,[[s*.62,topY(sec,-half+.45,s*.62),-half+.45],[s*.66,topY(sec,-half+.45,s*.66),-half+.45],[s*.66,1.20,-half+.12],[s*.62,1.20,-half+.12],[s*.62,topY(sec,-half+.95,s*.62),-half+.95],[s*.66,topY(sec,-half+.95,s*.66),-half+.95],[s*.66,1.22,-half+.30],[s*.62,1.22,-half+.30]],'paint',blue);}
   decal.front(m,[[-.30,.18],[.30,.18],[.36,.34],[-.36,.34]],'grille',blk,.002);for(const x of [-.25,.25])exhaustTip(m,x,.30,-half+.01,.05,.10,detail);
  }});
 /* ------------------------------ C8 Corvette and Revuelto, redrawn (v110.99) --------------------------------------------
  * The owner: "some of the original cars need model updates, like the c8 corvette and the revuelto ... their shape is weird
  * and they have some floating surfaces". Both are redrawn on the smooth body builder the newer cars use (one lofted shell;
  * vents, lamps and intakes lie on it), from published sizes; the photo-checked overhang fits (vehicle-fit.mjs) still apply.
  * No badges or lettering. */
 car('corvette',{name:'C8 Corvette Stingray',w:1.934,cabin:'corvette',
  D:{L:4.63,H:1.234,wb:2.722,Wf:.95,Wr:.97,waist:.06,roof:.52,aBase:.72,cBase:.56,beltIn:.20,crestIn:.09,hood:.60,floor:.12,sill:.15,noseBottom:.13,tailBottom:.28,yw:.52,fr:.55,rr:.30,tipF:.60,tipR:.86,wheels:[{R:.3225},{R:.3455}],archGap:.04},
  PM:{fOH:.936,top:[[0,.42],[.04,.52],[.3,.62],[.9,.72],[1.3,.78],[1.45,.80],[1.75,1.00],[2.05,1.16],[2.35,1.234],[2.65,1.22],[2.95,1.14],[3.3,1.07],[3.7,1.03],[4.2,1.0],[4.55,.98],[4.63,.86]],
   belt:[[1.45,.81],[2.4,.86],[3.0,.92],[3.6,.98]],shoulder:[[0,.44],[.3,.60],[.94,.70],[1.5,.76],[2.4,.80],[3.0,.90],[3.66,.95],[4.3,.95],[4.63,.86]],ws:1.45,roofF:2.10,roofR:2.75,rw:3.05,...house(1.45,2.12,2.74,3.06,.86,1.18,[])},
  wheels:wheelPair(.3225,.245,.3455,.305,.80,.82,.2413),style:{...W5,spoke:'#1b1e22',face:'#2c3137',caliper:'#c3202b',lip:'#2c3137'},
  draw:c=>{const {m,sec,S,half,zF,zR,dark,frame,carbon,detail}=c,zm=S.map.zm;
   stdBody(c,{cuts:[zm(1.62),zm(2.75)],cutTop:1.14,sillTop:.18,handle:[zm(2.6),.82],mirror:[zm(1.62),.90,.13,.17,.09],sill:[zF-.42,zR+.42,.10,.16]});
   // the big intake in each door's trailing edge, ahead of the rear wheel, and the small one in the front wing
   sides(m,[[zm(2.80),.86],[zm(3.25),.80],[zm(3.30),.44],[zm(2.95),.42]],'grille',dark,.0018);sides(m,[[zm(2.82),.86],[zm(2.88),.86],[zm(3.02),.42],[zm(2.96),.42]],'paint',undefined,.003);
   sides(m,[[zm(.35),.56],[zm(.62),.55],[zm(.62),.48],[zm(.38),.50]],'grille',dark,.0018);
   // sharp headlamps, the low grille and splitter; the engine under glass behind the cabin; angular tail lamps, quad exhausts
   pairF(m,[[.52,.60],[.86,.62],[.80,.68],[.58,.67]],'trim',frame,.0016);pairF(m,[[.55,.61],[.83,.625],[.78,.665],[.60,.66]],'head','#f2f8ff',.0028);
   decal.front(m,[[-.58,.20],[.58,.20],[.64,.40],[-.64,.40]],'grille',dark,.002);pairF(m,[[.66,.22],[.86,.26],[.84,.40],[.68,.38]],'grille',dark,.002);decal.front(m,[[-.86,.12],[.86,.12],[.84,.16],[-.84,.16]],'trim',carbon,.0016);
   decal.top(m,[[-.42,zm(3.15)],[.42,zm(3.15)],[.36,zm(3.95)],[-.36,zm(3.95)]],'glass','#1a2630',.004);
   if(detail>0)for(let k=0;k<5;k++)decal.top(m,[[-.30,zm(3.25+k*.14)],[.30,zm(3.25+k*.14)],[.30,zm(3.27+k*.14)],[-.30,zm(3.27+k*.14)]],'trim','#2a3036',.006);
   for(const s of [-1,1]){decal.rear(m,[[s*.40,.82],[s*.88,.80],[s*.86,.88],[s*.46,.90]],'trim',frame,.0016);decal.rear(m,[[s*.43,.83],[s*.85,.815],[s*.83,.87],[s*.48,.885]],'tail',undefined,.0028);}
   decal.rear(m,[[-.88,.20],[.88,.20],[.84,.44],[-.84,.44]],'trim',carbon,.0014);decal.rear(m,[[-.18,.52],[.18,.52],[.18,.64],[-.18,.64]],'plate','#e2e3dc',.0018);
   for(const x of [-.20,-.07,.07,.20])exhaustTip(m,x,.32,-half+.01,.045,.09,detail);
   rearWing(m,{span:.80,z0:-half+.04,z1:-half+.22,y:topY(sec,-half+.12,0)+.03,t:.016,col:carbon,posts:[-.55,.55],base:(x,z)=>topY(sec,z,x),plate:carbon});
  }});
 car('revuelto',{name:'Lamborghini Revuelto',w:2.033,cabin:'lambo',
  D:{L:4.947,H:1.16,wb:2.779,Wf:1.0,Wr:1.02,waist:.07,roof:.48,aBase:.70,cBase:.52,beltIn:.22,crestIn:.10,hood:.58,floor:.11,sill:.13,noseBottom:.11,tailBottom:.30,yw:.48,fr:.40,rr:.20,tipF:.62,tipR:.92,angular:true,wheels:[{R:.345},{R:.36}],archGap:.04},
  PM:{fOH:1.07,top:[[0,.38],[.04,.46],[.4,.56],[1.0,.66],[1.45,.74],[1.6,.76],[1.95,.98],[2.3,1.12],[2.6,1.16],[2.9,1.15],[3.2,1.08],[3.6,1.00],[4.1,.98],[4.8,.98],[4.947,.90]],
   belt:[[1.6,.77],[2.5,.80],[3.3,.88],[3.9,.94]],shoulder:[[0,.40],[.4,.55],[1.07,.64],[1.6,.70],[2.5,.74],[3.3,.84],[3.9,.92],[4.6,.94],[4.947,.90]],ws:1.6,roofF:2.25,roofR:2.95,rw:3.3,...house(1.6,2.27,2.92,3.32,.80,1.10,[])},
  wheels:wheelPair(.345,.265,.36,.335,.86,.86,.254),style:{...W10,spokes:5,twin:true,twinGap:.10,twinSpread:.05,spoke:'#1b1e22',face:'#2c3137',caliper:'#e8b020'},
  draw:c=>{const {m,sec,S,half,zF,zR,dark,frame,carbon,detail,ed}=c,zm=S.map.zm,acc=ed?.accent||carbon;
   stdBody(c,{cuts:[zm(1.75),zm(2.95)],cutTop:1.08,sillTop:.16,mirror:[zm(1.75),.84,.13,.16,.08],sill:[zF-.46,zR+.46,.10,.16],sillCol:acc});
   // the deep side intake behind the door, a sharp crease along each flank, the front wing vent
   sides(m,[[zm(3.0),.80],[zm(3.6),.86],[zm(3.75),.40],[zm(3.2),.36]],'grille',dark,.0018);
   for(const s of [-1,1])surfaceLine(m,[[s*3,.62,zm(1.2)],[s*3,.64,zm(2.9)],[s*3,.76,zm(3.6)]],.006,'seam','#2c343b',0,.001);
   sides(m,[[zm(.55),.52],[zm(.95),.50],[zm(.95),.42],[zm(.60),.44]],'grille',dark,.0018);
   // the Y-shaped lamps front and back, the hexagonal exhausts set high, the engine cover's louvres and its little wing
   pairF(m,[[.50,.56],[.62,.60],[.86,.58],[.84,.62],[.64,.64],[.60,.70],[.56,.70],[.58,.62]],'head','#f2f8ff',.0028);
   decal.front(m,[[-.62,.16],[.62,.16],[.70,.40],[-.70,.40]],'grille',dark,.002);pairF(m,[[.72,.18],[.94,.24],[.92,.42],[.74,.40]],'grille',dark,.002);decal.front(m,[[-.94,.10],[.94,.10],[.92,.14],[-.92,.14]],'trim',acc,.0016);
   for(const s of [-1,1]){const Yr=[[.52,.80],[.94,.78],[.92,.82],[.70,.83],[.62,.92],[.56,.92],[.64,.84],[.52,.84]];decal.rear(m,Yr.map(([x,y])=>[s*x,y]),'tail',undefined,.003);}
   decal.rear(m,[[-.94,.22],[.94,.22],[.90,.50],[-.90,.50]],'trim',carbon,.0014);
   for(const x of [-.16,.16]){const hex=[0,1,2,3,4,5].map(k=>[x+Math.cos(k/6*PI*2)*.075,.66+Math.sin(k/6*PI*2)*.065]);decal.rear(m,hex,'metal','#9aa3aa',.003);decal.rear(m,hex.map(([a,b])=>[x+(a-x)*.7,.66+(b-.66)*.7]),'grille','#0b0d10',.005);}
   if(detail>0)for(let k=0;k<6;k++)decal.top(m,[[-.38,zm(3.5+k*.18)],[.38,zm(3.5+k*.18)],[.38,zm(3.53+k*.18)],[-.38,zm(3.53+k*.18)]],'grille',dark,.005);
   rearWing(m,{span:.84,z0:-half+.06,z1:-half+.20,y:topY(sec,-half+.13,0)+.04,t:.016,col:acc,posts:[-.5,.5],base:(x,z)=>topY(sec,z,x),plate:acc});
  }});
 // the older C8 and Revuelto builders further down this file would replace these: keep them aside, applied at END FLEET
 // a body-coloured lip spoiler (a ducktail): the rear wing's shape in the paint
 const plate=(c,y,half=.22)=>decal.rear(c.m,[[-half,y],[half,y],[half,y+.12],[-half,y+.12]],'plate','#e2e3dc',.0018);
 const duck=(m,o)=>{const st=m.parts.length;rearWing(m,o);for(const q of m.parts.slice(st)){q.material='paint';for(const f of q.faces){f.material='paint';delete f.color;}}};

 /* ------------------------------ nine older cars, redrawn (v110.100) ---------------------------------------------------
  * The owner's list: "smooth redesigns of the old cars". The Mustang GT500, AMG GT 63, GT-R Nismo, Supra, Civic Type R,
  * RS Q8, Jesko Absolut, Zonda F and Challenger Hellcat on the same smooth body builder as the C8 and the Revuelto: one
  * lofted shell from published sizes (length, width, height, wheelbase, tyres), with each car's own lamps, grille, vents
  * and aero lying on it. Their special editions (Carbon Widebody, R34, Charger, Jesko Attack, Zonda Roadster) keep their
  * own models. No badges or lettering. */
 car('mustang',{name:'Mustang GT500 (cammed)',w:1.928,cabin:'mustang',
  D:{L:4.818,H:1.379,wb:2.72,Wf:.95,Wr:.96,waist:.05,roof:.54,aBase:.70,cBase:.58,beltIn:.17,crestIn:.06,hood:.72,floor:.14,sill:.18,noseBottom:.15,tailBottom:.30,yw:.55,fr:.36,rr:.24,tipF:.80,tipR:.86,wheels:[{R:.3455},{R:.361}],archGap:.045},
  PM:{fOH:.89,top:[[0,.60],[.05,.74],[.3,.82],[.9,.90],[1.6,.97],[1.75,.99],[2.05,1.18],[2.35,1.33],[2.65,1.379],[3.0,1.36],[3.45,1.24],[3.95,1.10],[4.3,1.07],[4.7,1.06],[4.818,.94]],
   belt:[[1.75,.99],[2.6,1.0],[3.4,1.04],[3.95,1.07]],shoulder:[[0,.62],[.3,.80],[.9,.88],[1.75,.92],[2.6,.93],[3.2,.97],[3.7,1.0],[4.4,1.0],[4.818,.93]],ws:1.75,roofF:2.38,roofR:3.05,rw:3.95,...house(1.75,2.40,3.05,3.95,1.0,1.31,[3.0])},
  wheels:wheelPair(.3455,.305,.361,.315,.81,.82,.254),style:{...W5,spoke:'#1b1e22',face:'#2c3137',caliper:'#c3202b'},
  draw:c=>{const {m,sec,S,half,dark,frame,carbon,detail}=c,zm=S.map.zm,black='#101316';
   stdBody(c,{cuts:[zm(1.82),zm(3.0)],handle:[zm(2.85),.92],mirror:[zm(1.85),1.0,.13,.19,.10],sill:[zm(.55),zm(4.2),.12,.2]});
   // the wide mouth, slim headlamps over it, a splitter; the hood's heat extractor; three bars in each tail lamp; quad tips
   decal.front(m,[[-.70,.26],[.70,.26],[.76,.58],[-.76,.58]],'grille',dark,.002);pairF(m,[[.50,.64],[.86,.62],[.84,.70],[.56,.71]],'trim',frame,.0016);pairF(m,[[.53,.645],[.83,.63],[.81,.685],[.58,.69]],'head','#f2f8ff',.0028);
   decal.front(m,[[-.86,.13],[.86,.13],[.84,.18],[-.84,.18]],'trim',carbon,.0016);decal.top(m,[[-.28,zm(.75)],[.28,zm(.75)],[.24,zm(1.15)],[-.24,zm(1.15)]],'grille',black,.004);
   for(const s of [-1,1])for(const k of [0,1,2])decal.rear(m,roundRect(s*(.52+k*.12),.92,.08,.16,.02),'tail',undefined,.003);decal.rear(m,[[-.88,.84],[.88,.84],[.86,1.0],[-.86,1.0]],'trim',black,.0014);
   decal.rear(m,[[-.86,.22],[.86,.22],[.83,.44],[-.83,.44]],'trim',carbon,.0014);plate(c,.56);for(const x of [-.64,-.50,.50,.64])exhaustTip(m,x,.33,-half+.01,.045,.09,detail);
   if(detail>0)sides(m,[[zm(1.05),.80],[zm(1.35),.80],[zm(1.32),.70],[zm(1.08),.70]],'grille',dark,.0018);
   rearWing(m,{span:.76,z0:-half+.02,z1:-half+.14,y:1.10,t:.02,col:black,posts:[-.55,.55],base:(x,z)=>topY(sec,z,x),plate:black});}});
 car('amg',{name:'Mercedes-AMG GT 63 PRO',w:1.984,cabin:'amg',
  D:{L:4.728,H:1.354,wb:2.70,Wf:.96,Wr:.965,waist:.05,roof:.56,aBase:.72,cBase:.60,beltIn:.17,crestIn:.07,hood:.70,floor:.14,sill:.18,noseBottom:.15,tailBottom:.32,yw:.56,fr:.36,rr:.26,tipF:.82,tipR:.86,wheels:[{R:.36},{R:.355}],archGap:.045},
  PM:{fOH:.93,top:[[0,0.58],[0.047,0.711],[0.327,0.795],[0.935,0.87],[1.45,0.917],[1.59,0.936],[1.918,1.142],[2.245,1.31],[2.619,1.354],[3.087,1.329],[3.555,1.216],[4.023,1.057],[4.303,1.001],[4.631,0.983],[4.728,0.889]],
   belt:[[1.59,0.936],[2.526,0.964],[3.368,1.001],[4.023,1.029]],shoulder:[[0,0.599],[0.327,0.777],[0.935,0.842],[1.59,0.88],[2.526,0.898],[3.368,0.936],[3.929,0.964],[4.49,0.954],[4.728,0.889]],ws:1.59,roofF:2.29,roofR:3.23,rw:4.02,...house(1.59,2.31,3.18,4.02,.96,1.31,[2.95])},
  wheels:wheelPair(.36,.265,.355,.295,.81,.82,.2667),style:{...W10,spoke:'#1b1e22',face:'#2c3137',caliper:'#c3202b'},
  draw:c=>{const {m,sec,S,half,dark,frame,carbon,detail,ed}=c,zm=S.map.zm,acc=ed?.accent||carbon;
   stdBody(c,{cuts:[zm(1.68),zm(2.95)],handle:[zm(2.6),.89],mirror:[zm(1.72),.96,.13,.19,.10],sill:[zm(.6),zm(4.1),.12,.2],sillCol:acc});
   // the tall grille with its vertical slats, the slim lamps, three big intakes; a full-width light strip, four trapezoid tips
   decal.front(m,[[-.36,0.356],[.36,0.356],[.40,0.655],[-.40,0.655]],'grille',dark,.002);if(detail>0)for(let k=-7;k<=7;k++)decal.front(m,[[k*.048-.006,0.374],[k*.048+.006,0.374],[k*.052+.006,0.636],[k*.052-.006,0.636]],'metal','#9aa3aa',.003);
   pairF(m,[[.50,0.655],[.88,0.618],[.86,0.683],[.54,0.711]],'trim',frame,.0016);pairF(m,[[.53,0.66],[.85,0.627],[.83,0.674],[.56,0.697]],'head','#f2f8ff',.0028);
   decal.front(m,[[-.40,0.15],[.40,0.15],[.44,0.318],[-.44,0.318]],'grille',dark,.002);pairF(m,[[.58,0.15],[.86,0.187],[.84,0.374],[.60,0.356]],'grille',dark,.002);decal.front(m,[[-.9,0.103],[.9,0.103],[.88,0.14],[-.88,0.14]],'trim',acc,.0016);
   decal.rear(m,[[-.86,.80],[.86,.80],[.85,.835],[-.85,.835]],'tail',undefined,.003);for(const s of [-1,1])decal.rear(m,[[s*.62,.77],[s*.86,.77],[s*.85,.835],[s*.64,.835]],'tail',undefined,.0032);
   decal.rear(m,[[-.88,0.206],[.88,0.206],[.85,0.412],[-.85,0.412]],'trim',carbon,.0014);plate(c,.54);for(const x of [-.66,-.50,.50,.66])decal.rear(m,[[x-.065,0.281],[x+.065,0.281],[x+.055,0.346],[x-.055,0.346]],'metal','#9aa3aa',.003);
   rearWing(m,{span:.80,z0:-half+.05,z1:-half+.22,y:topY(sec,-half+.13,0)+.05,t:.018,col:acc,posts:[-.55,.55],base:(x,z)=>topY(sec,z,x),plate:acc});}});
 car('gtr',{name:'Nissan GT-R Nismo',w:1.895,cabin:'gtr',
  D:{L:4.69,H:1.37,wb:2.78,Wf:.94,Wr:.945,waist:.06,roof:.56,aBase:.72,cBase:.62,beltIn:.17,crestIn:.07,hood:.70,floor:.14,sill:.17,noseBottom:.14,tailBottom:.32,yw:.56,fr:.34,rr:.26,tipF:.82,tipR:.88,angular:true,wheels:[{R:.356},{R:.354}],archGap:.045},
  PM:{fOH:.90,top:[[0,.60],[.05,.74],[.3,.82],[.9,.89],[1.45,.96],[1.6,.98],[1.95,1.20],[2.25,1.34],[2.6,1.37],[3.0,1.35],[3.35,1.27],[3.7,1.14],[4.05,1.09],[4.6,1.08],[4.69,.97]],
   belt:[[1.6,.98],[2.5,1.0],[3.2,1.05],[3.7,1.09]],shoulder:[[0,.62],[.3,.80],[.9,.88],[1.6,.92],[2.5,.94],[3.1,.99],[3.6,1.03],[4.4,1.03],[4.69,.96]],ws:1.6,roofF:2.30,roofR:3.0,rw:3.7,...house(1.6,2.32,3.0,3.7,1.0,1.32,[2.92])},
  wheels:wheelPair(.356,.255,.354,.285,.80,.81,.254),style:{...W10,spokes:6,spoke:'#1b1e22',face:'#2c3137',caliper:'#c3202b'},
  draw:c=>{const {m,sec,S,half,dark,frame,carbon,detail}=c,zm=S.map.zm,red='#c3202b';
   stdBody(c,{cuts:[zm(1.68),zm(2.92)],handle:[zm(2.7),.93],mirror:[zm(1.7),1.0,.13,.19,.10],sill:[zm(.55),zm(4.0),.12,.2]});
   // the V-shaped grille, boomerang headlamps, the gills behind the front wheels, the kinked C-pillar; four round tail lamps; the big carbon wing
   decal.front(m,[[-.44,.30],[.44,.30],[.30,.60],[-.30,.60]],'grille',dark,.002);pairF(m,[[.42,.62],[.86,.60],[.84,.70],[.66,.70],[.50,.66]],'trim',frame,.0016);pairF(m,[[.45,.625],[.83,.61],[.81,.68],[.66,.68],[.52,.655]],'head','#f2f8ff',.0028);
   pairF(m,[[.58,.18],[.86,.22],[.84,.44],[.60,.40]],'grille',dark,.002);decal.front(m,[[-.88,.11],[.88,.11],[.86,.16],[-.86,.16]],'trim',carbon,.0016);
   if(detail>0)for(let k=0;k<3;k++)sides(m,[[zm(1.30)-k*.07,.84],[zm(1.25)-k*.07,.84],[zm(1.25)-k*.07,.62],[zm(1.30)-k*.07,.62]],'grille',dark,.0018);
   sides(m,[[zm(3.15),1.05],[zm(3.55),1.13],[zm(3.55),1.10],[zm(3.2),1.03]],'trim',carbon,.002);
   for(const s of [-1,1])for(const x of [.48,.72]){decal.rear(m,ellipse(s*x,.90,.085,.085,24),'trim',frame,.0016);decal.rear(m,ellipse(s*x,.90,.07,.07,24),'tail',undefined,.003);decal.rear(m,ellipse(s*x,.90,.03,.03,16),'tail','#ff8a8a',.0036);}
   decal.rear(m,[[-.88,.22],[.88,.22],[.85,.46],[-.85,.46]],'trim',carbon,.0014);plate(c,.58);for(const x of [-.62,-.50,.50,.62])exhaustTip(m,x,.32,-half+.01,.048,.1,detail);
   rearWing(m,{span:.90,z0:-half+.06,z1:-half+.30,y:1.22,t:.022,col:carbon,posts:[-.48,.48],base:(x,z)=>topY(sec,z,x),plate:carbon});void red;}});
 car('supra',{name:'Toyota GR Supra A90 Final Edition',w:1.865,cabin:'supra',
  D:{L:4.379,H:1.292,wb:2.47,Wf:.925,Wr:.93,waist:.07,roof:.50,aBase:.70,cBase:.56,beltIn:.18,crestIn:.08,hood:.66,floor:.13,sill:.16,noseBottom:.13,tailBottom:.32,yw:.52,fr:.42,rr:.32,tipF:.78,tipR:.84,wheels:[{R:.3306},{R:.3376}],archGap:.04},
  PM:{fOH:.86,top:[[0,.56],[.05,.70],[.3,.79],[.85,.87],[1.35,.93],[1.5,.95],[1.85,1.16],[2.15,1.27],[2.45,1.292],[2.8,1.27],[3.1,1.18],[3.45,1.08],[3.85,1.03],[4.25,1.04],[4.379,.94]],
   belt:[[1.5,.95],[2.3,.97],[2.9,1.0],[3.4,1.04]],shoulder:[[0,.58],[.3,.76],[.85,.85],[1.5,.88],[2.3,.89],[2.9,.96],[3.4,1.0],[4.0,.99],[4.379,.93]],ws:1.5,roofF:2.18,roofR:2.75,rw:3.42,...house(1.5,2.2,2.75,3.42,.97,1.25,[])},
  wheels:wheelPair(.3306,.255,.3376,.275,.78,.79,.2413),style:{...W10,spokes:5,twin:true,twinGap:.08,twinSpread:.04,spoke:'#1b1e22',face:'#2c3137',caliper:'#c3202b'},
  draw:c=>{const {m,sec,S,half,dark,frame,carbon,detail,ed}=c,zm=S.map.zm,acc=ed?.accent||carbon;
   stdBody(c,{cuts:[zm(1.58)],handle:[zm(2.45),.89],mirror:[zm(1.6),.96,.12,.18,.09],sill:[zm(.5),zm(3.6),.11,.18],sillCol:acc});
   // the double-bubble roof, the big lower mouth, six-eye headlamps, the side vents and the ducktail; slim tail lamps
   for(const s of [-1,1])decal.top(m,[[s*.05,zm(2.2)],[s*.30,zm(2.2)],[s*.30,zm(2.75)],[s*.05,zm(2.75)]],'trim',undefined,.0015);
   decal.front(m,[[-.58,.16],[.58,.16],[.64,.44],[-.64,.44]],'grille',dark,.002);pairF(m,[[.66,.22],[.86,.28],[.84,.46],[.68,.42]],'grille',dark,.002);decal.front(m,[[-.86,.11],[.86,.11],[.84,.15],[-.84,.15]],'trim',acc,.0016);
   for(const s of [-1,1]){decal.front(m,[[s*.48,.58],[s*.86,.56],[s*.84,.66],[s*.52,.68]],'trim',frame,.0016);for(const k of [0,1,2])decal.front(m,ellipse(s*(.58+k*.09),.62,.03,.03,16),'head','#f2f8ff',.0034);}
   sides(m,[[zm(1.05),.80],[zm(1.35),.80],[zm(1.30),.66],[zm(1.08),.66]],'grille',dark,.0018);sides(m,[[zm(2.85),.82],[zm(3.10),.86],[zm(3.10),.78],[zm(2.88),.76]],'grille',dark,.0018);
   for(const s of [-1,1]){decal.rear(m,[[s*.46,.86],[s*.86,.84],[s*.85,.92],[s*.50,.93]],'trim',frame,.0016);decal.rear(m,[[s*.49,.865],[s*.83,.85],[s*.82,.905],[s*.52,.915]],'tail',undefined,.003);}
   decal.rear(m,[[-.86,.22],[.86,.22],[.82,.44],[-.82,.44]],'trim',carbon,.0014);plate(c,.54);for(const x of [-.46,.46])exhaustTip(m,x,.30,-half+.01,.06,.1,detail);
   duck(m,{span:.86,z0:-half+.01,z1:-half+.10,y:topY(sec,-half+.05,0)+.01,t:.03,col:'#888',posts:[],base:(x,z)=>topY(sec,z,x)});}});
 car('civic',{name:'Honda Civic Type R',w:1.89,cabin:'civic',
  D:{L:4.594,H:1.407,wb:2.735,Wf:.94,Wr:.945,waist:.05,roof:.62,aBase:.70,cBase:.72,beltIn:.14,crestIn:.05,hood:.74,floor:.15,sill:.19,noseBottom:.15,tailBottom:.36,yw:.60,fr:.30,rr:.20,tipF:.82,tipR:.90,wheels:[{R:.321},{R:.321}],archGap:.05},
  PM:{fOH:.95,top:[[0,.62],[.05,.76],[.35,.85],[.95,.92],[1.4,.98],[1.55,1.0],[1.9,1.22],[2.2,1.37],[2.6,1.407],[3.2,1.39],[3.6,1.30],[4.05,1.15],[4.35,1.10],[4.55,1.06],[4.594,.96]],
   belt:[[1.55,1.0],[2.5,1.02],[3.3,1.06],[4.0,1.10]],shoulder:[[0,.64],[.35,.83],[.95,.89],[1.55,.93],[2.5,.95],[3.3,1.0],[3.9,1.04],[4.4,1.03],[4.594,.96]],ws:1.55,roofF:2.25,roofR:3.30,rw:4.05,...house(1.55,2.27,3.28,4.05,1.02,1.36,[2.85,3.55])},
  wheels:wheelPair(.321,.265,.321,.265,.80,.80,.2413),style:{...W10,spokes:6,spoke:'#1b1e22',face:'#202326',caliper:'#c3202b'},
  draw:c=>{const {m,sec,S,half,dark,frame,carbon,detail,ed}=c,zm=S.map.zm,red=ed?.second||'#c3202b';
   stdBody(c,{cuts:[zm(1.62),zm(2.85),zm(3.55)],handle:[zm(2.7),.94],mirror:[zm(1.65),1.02,.13,.19,.10],sill:[zm(.6),zm(3.9),.12,.2],sillCol:red});
   // the honeycomb mouth, a red lip, the hood scoop; the tall wing on two stalks and the three tailpipes in the middle
   decal.front(m,[[-.62,.18],[.62,.18],[.66,.50],[-.66,.50]],'grille',dark,.002);decal.front(m,[[-.86,.12],[.86,.12],[.84,.16],[-.84,.16]],'trim',red,.0016);
   pairF(m,[[.44,.62],[.86,.60],[.84,.70],[.48,.72]],'trim',frame,.0016);pairF(m,[[.47,.63],[.83,.61],[.81,.685],[.50,.705]],'head','#f2f8ff',.0028);
   decal.top(m,[[-.16,zm(.75)],[.16,zm(.75)],[.14,zm(1.0)],[-.14,zm(1.0)]],'grille',dark,.004);
   for(const s of [-1,1]){decal.rear(m,[[s*.50,.92],[s*.88,.90],[s*.86,.98],[s*.54,1.0]],'tail',undefined,.003);}decal.rear(m,[[-.86,.22],[.86,.22],[.83,.44],[-.83,.44]],'trim',carbon,.0014);plate(c,.62);
   for(const x of [-.13,0,.13])exhaustTip(m,x,.32,-half+.01,x?.045:.035,.09,detail);
   rearWing(m,{span:.86,z0:-half+.04,z1:-half+.26,y:topY(sec,-half+.15,0)+.16,t:.02,col:'#101316',posts:[-.32,.32],base:(x,z)=>topY(sec,z,x),plate:'#101316'});}});
 car('rsq8',{name:'Audi RS Q8',w:1.998,cabin:'audi',
  D:{L:5.012,H:1.694,wb:2.995,Wf:.98,Wr:.98,waist:.04,roof:.62,aBase:.70,cBase:.64,beltIn:.14,crestIn:.05,hood:.76,floor:.24,sill:.28,noseBottom:.26,tailBottom:.42,yw:.62,fr:.30,rr:.22,tipF:.84,tipR:.90,wheels:[{R:.395},{R:.395}],archGap:.05},
  PM:{fOH:.98,top:[[0,.76],[.05,.92],[.35,1.02],[1.0,1.10],[1.55,1.16],[1.7,1.18],[2.05,1.45],[2.45,1.66],[2.9,1.694],[3.6,1.66],[4.1,1.55],[4.5,1.40],[4.8,1.32],[4.95,1.28],[5.012,1.15]],
   belt:[[1.7,1.18],[2.7,1.21],[3.6,1.26],[4.4,1.32]],shoulder:[[0,.78],[.35,1.0],[1.0,1.07],[1.7,1.11],[2.7,1.13],[3.6,1.18],[4.3,1.22],[4.8,1.21],[5.012,1.14]],ws:1.7,roofF:2.5,roofR:3.75,rw:4.42,...house(1.7,2.52,3.72,4.42,1.21,1.63,[3.0,3.95])},
  wheels:wheelPair(.395,.295,.395,.295,.83,.83,.2921),style:{...W10,spokes:5,spoke:'#1b1e22',face:'#24262a',caliper:'#c3202b'},
  draw:c=>{const {m,sec,S,half,dark,frame,carbon,detail,ed}=c,zm=S.map.zm,acc=ed?.accent||'#22262b';
   stdBody(c,{cuts:[zm(1.8),zm(3.0),zm(3.95)],handle:[zm(2.8),1.12],mirror:[zm(1.85),1.22,.14,.20,.11],sill:[zm(.7),zm(4.3),.18,.28],sillCol:acc});
   // the eight-sided black grille with its honeycomb, sharp lamps, the big side intakes; the light bar across the tail, two oval tips
   decal.front(m,[[-.46,.30],[.46,.30],[.56,.44],[.52,.78],[-.52,.78],[-.56,.44]],'grille',dark,.002);if(detail>0)for(let y=.36;y<.76;y+=.07)decal.front(m,[[-.46,y],[.46,y],[.46,y+.012],[-.46,y+.012]],'trim','#2a2f35',.003);
   pairF(m,[[.56,.80],[.92,.76],[.90,.86],[.60,.88]],'trim',frame,.0016);pairF(m,[[.59,.81],[.89,.77],[.87,.84],[.62,.865]],'head','#f2f8ff',.0028);pairF(m,[[.64,.28],[.92,.32],[.90,.58],[.66,.52]],'grille',dark,.002);
   decal.front(m,[[-.92,.22],[.92,.22],[.90,.27],[-.90,.27]],'trim',acc,.0016);
   decal.rear(m,[[-.90,1.14],[.90,1.14],[.89,1.18],[-.89,1.18]],'tail',undefined,.003);for(const s of [-1,1])decal.rear(m,[[s*.60,1.08],[s*.92,1.08],[s*.91,1.18],[s*.62,1.18]],'tail',undefined,.0032);
   decal.rear(m,[[-.92,.34],[.92,.34],[.88,.56],[-.88,.56]],'trim',carbon,.0014);plate(c,.70);for(const s of [-1,1]){decal.rear(m,ellipse(s*.66,.44,.10,.055,20),'metal','#9aa3aa',.003);decal.rear(m,ellipse(s*.66,.44,.08,.04,20),'grille','#0b0d10',.0045);}
   duck(m,{span:.86,z0:-half+.25,z1:-half+.45,y:topY(sec,-half+.35,0)+.01,t:.02,col:'#888',posts:[],base:(x,z)=>topY(sec,z,x)});}});
 car('jesko',{name:'Koenigsegg Jesko Absolut',w:2.03,cabin:'jesko',
  D:{L:4.61,H:1.21,wb:2.70,Wf:1.0,Wr:1.01,waist:.07,roof:.46,aBase:.70,cBase:.50,beltIn:.22,crestIn:.10,hood:.58,floor:.11,sill:.13,noseBottom:.11,tailBottom:.30,yw:.48,fr:.46,rr:.30,tipF:.62,tipR:.80,wheels:[{R:.347},{R:.364}],archGap:.04},
  PM:{fOH:.96,top:[[0,.38],[.04,.48],[.35,.58],[.9,.68],[1.35,.76],[1.5,.79],[1.85,1.02],[2.15,1.17],[2.45,1.21],[2.8,1.19],[3.2,1.10],[3.65,1.02],[4.1,.98],[4.5,.96],[4.61,.88]],
   belt:[[1.5,.80],[2.3,.84],[3.0,.92],[3.5,.96]],shoulder:[[0,.40],[.35,.57],[.96,.66],[1.5,.72],[2.3,.76],[3.0,.86],[3.6,.94],[4.3,.95],[4.61,.88]],ws:1.5,roofF:2.15,roofR:2.75,rw:3.3,...house(1.5,2.17,2.72,3.3,.84,1.15,[])},
  wheels:wheelPair(.347,.265,.364,.325,.86,.87,.254),style:{...W10,spokes:7,spoke:'#1b1e22',face:'#2c3137',caliper:'#c3202b'},
  draw:c=>{const {m,sec,S,half,dark,frame,carbon,detail,ed}=c,zm=S.map.zm,acc=ed?.accent||carbon;
   stdBody(c,{cuts:[zm(1.58)],cutTop:1.12,sillTop:.16,mirror:[zm(1.6),.86,.12,.15,.08],sill:[zm(.5),zm(4.1),.10,.16],sillCol:acc});
   // the teardrop canopy, the wide mouth and splitter, the big intakes in the doors; the long tail with its two fins and a mesh rear
   decal.front(m,[[-.62,.14],[.62,.14],[.70,.36],[-.70,.36]],'grille',dark,.002);pairF(m,[[.52,.48],[.88,.44],[.86,.52],[.56,.55]],'trim',frame,.0016);pairF(m,[[.55,.485],[.85,.45],[.83,.505],[.58,.53]],'head','#f2f8ff',.0028);
   decal.front(m,[[-.96,.09],[.96,.09],[.94,.13],[-.94,.13]],'trim',acc,.0016);sides(m,[[zm(2.75),.78],[zm(3.3),.86],[zm(3.4),.40],[zm(2.95),.36]],'grille',dark,.0018);
   for(const s of [-1,1]){surfaceLine(m,[[s*.5,topY(sec,zm(3.3),.5)+.01,zm(3.3)],[s*.5,topY(sec,zm(4.4),.5)+.20,zm(4.4)],[s*.5,topY(sec,zm(4.55),.5)+.22,zm(4.55)]],.012,'trim',acc,0,.001);}
   decal.rear(m,[[-.92,.30],[.92,.30],[.90,.74],[-.90,.74]],'grille',dark,.0016);for(const s of [-1,1])decal.rear(m,[[s*.40,.78],[s*.92,.76],[s*.90,.80],[s*.44,.82]],'tail',undefined,.003);
   exhaustTip(m,0,.66,-half+.01,.07,.1,detail);decal.rear(m,[[-.94,.18],[.94,.18],[.9,.28],[-.9,.28]],'trim',carbon,.0014);}});
 car('zonda',{name:'Pagani Zonda F',w:2.055,cabin:'zonda',
  D:{L:4.443,H:1.141,wb:2.73,Wf:1.01,Wr:1.02,waist:.07,roof:.44,aBase:.66,cBase:.48,beltIn:.22,crestIn:.10,hood:.56,floor:.10,sill:.12,noseBottom:.10,tailBottom:.30,yw:.46,fr:.48,rr:.34,tipF:.60,tipR:.84,wheels:[{R:.330},{R:.355}],archGap:.04},
  PM:{fOH:.98,top:[[0,.36],[.04,.46],[.35,.56],[.9,.66],[1.3,.74],[1.45,.77],[1.75,.98],[2.05,1.11],[2.35,1.141],[2.65,1.12],[3.0,1.02],[3.4,.96],[3.9,.94],[4.35,.95],[4.443,.86]],
   belt:[[1.45,.78],[2.2,.82],[2.85,.88],[3.3,.92]],shoulder:[[0,.38],[.35,.55],[.98,.64],[1.45,.70],[2.2,.73],[2.85,.82],[3.4,.90],[4.2,.92],[4.443,.86]],ws:1.45,roofF:2.05,roofR:2.6,rw:3.15,...house(1.45,2.07,2.6,3.15,.82,1.10,[])},
  wheels:wheelPair(.330,.255,.355,.335,.86,.87,.2413),style:{...W5,spoke:'#1b1e22',face:'#2c3137',caliper:'#c3202b'},
  draw:c=>{const {m,sec,S,half,dark,frame,carbon,detail,ed}=c,zm=S.map.zm,acc=ed?.second||carbon;
   stdBody(c,{cuts:[zm(1.52)],cutTop:1.06,sillTop:.15,mirror:[zm(1.55),.82,.12,.15,.08],sill:[zm(.5),zm(3.9),.10,.16],sillCol:carbon});
   // round lamp clusters in the nose, the roof scoop, the big side intakes; the four exhausts in a circle in the middle of the tail, the wing
   for(const s of [-1,1])for(const [x,y,r] of [[.62,.50,.07],[.76,.46,.05],[.50,.46,.045]]){decal.front(m,ellipse(s*x,y,r+.012,r+.012,20),'trim',frame,.0016);decal.front(m,ellipse(s*x,y,r,r,20),'head','#f2f8ff',.003);}
   decal.front(m,[[-.48,.14],[.48,.14],[.56,.34],[-.56,.34]],'grille',dark,.002);pairF(m,[[.62,.14],[.92,.18],[.90,.36],[.64,.32]],'grille',dark,.002);
   decal.top(m,[[-.16,zm(2.35)],[.16,zm(2.35)],[.14,zm(2.75)],[-.14,zm(2.75)]],'grille',dark,.004);sides(m,[[zm(2.8),.74],[zm(3.3),.80],[zm(3.35),.38],[zm(2.95),.34]],'grille',dark,.0018);
   for(const s of [-1,1]){decal.rear(m,ellipse(s*.62,.76,.075,.075,20),'tail',undefined,.003);decal.rear(m,ellipse(s*.80,.74,.06,.06,20),'tail',undefined,.003);}
   decal.rear(m,ellipse(0,.52,.17,.17,28),'trim',carbon,.002);for(let k=0;k<4;k++){const a=k/4*PI*2+PI/4;decal.rear(m,ellipse(Math.cos(a)*.085,.52+Math.sin(a)*.085,.05,.05,18),'metal','#b8bfc5',.003);decal.rear(m,ellipse(Math.cos(a)*.085,.52+Math.sin(a)*.085,.035,.035,18),'grille','#0b0d10',.0045);}
   rearWing(m,{span:.88,z0:-half+.06,z1:-half+.26,y:topY(sec,-half+.16,0)+.14,t:.018,col:acc,posts:[-.5,.5],base:(x,z)=>topY(sec,z,x),plate:acc});}});
 car('hellcat',{name:'Dodge Challenger SRT Hellcat',w:1.923,cabin:'hellcat',
  D:{L:5.027,H:1.46,wb:2.946,Wf:.955,Wr:.96,waist:.04,roof:.60,aBase:.72,cBase:.66,beltIn:.12,crestIn:.04,hood:.78,floor:.15,sill:.19,noseBottom:.17,tailBottom:.34,yw:.62,fr:.20,rr:.14,tipF:.90,tipR:.92,wheels:[{R:.364},{R:.364}],archGap:.05},
  PM:{fOH:1.0,top:[[0,.70],[.05,.88],[.3,.95],[1.0,1.0],[1.6,1.03],[1.8,1.04],[2.15,1.27],[2.45,1.43],[2.85,1.46],[3.35,1.44],[3.65,1.33],[3.95,1.17],[4.3,1.12],[4.95,1.12],[5.027,1.04]],
   belt:[[1.8,1.04],[2.7,1.05],[3.4,1.08],[3.9,1.12]],shoulder:[[0,.72],[.3,.92],[1.0,.98],[1.8,1.0],[2.7,1.01],[3.4,1.05],[3.9,1.08],[4.8,1.09],[5.027,1.03]],ws:1.8,roofF:2.5,roofR:3.4,rw:3.92,...house(1.8,2.52,3.38,3.92,1.05,1.40,[3.1])},
  wheels:wheelPair(.364,.275,.364,.275,.81,.81,.254),style:{...W5,spoke:'#1b1e22',face:'#2c3137',caliper:'#d8a51e'},
  draw:c=>{const {m,sec,S,half,dark,frame,carbon,detail}=c,zm=S.map.zm,black='#101316';
   stdBody(c,{cuts:[zm(1.88),zm(3.1)],handle:[zm(2.9),.98],mirror:[zm(1.9),1.06,.13,.20,.11],sill:[zm(.6),zm(4.3),.13,.22]});
   // the full-width grille with four round lamps (one inner lamp is an air intake), the hood scoop; the racetrack tail lamp, two big tips, the ducktail
   decal.front(m,[[-.88,.56],[.88,.56],[.86,.84],[-.86,.84]],'grille',dark,.002);
   for(const s of [-1,1]){decal.front(m,ellipse(s*.72,.70,.09,.09,24),'trim',frame,.0018);decal.front(m,ellipse(s*.72,.70,.075,.075,24),'head','#f2f8ff',.0032);decal.front(m,ellipse(s*.52,.70,.08,.08,24),'trim',frame,.0018);decal.front(m,ellipse(s*.52,.70,.065,.065,24),s<0?'grille':'head',s<0?'#0b0d10':'#f2f8ff',.0032);}
   decal.front(m,[[-.70,.22],[.70,.22],[.74,.44],[-.74,.44]],'grille',dark,.002);decal.front(m,[[-.90,.16],[.90,.16],[.88,.21],[-.88,.21]],'trim',carbon,.0016);
   decal.top(m,[[-.22,zm(.65)],[.22,zm(.65)],[.18,zm(1.15)],[-.18,zm(1.15)]],'grille',black,.004);if(detail>0)for(const s of [-1,1])decal.top(m,[[s*.42,zm(.9)],[s*.54,zm(.9)],[s*.52,zm(1.2)],[s*.44,zm(1.2)]],'grille',black,.004);
   decal.rear(m,[[-.88,.86],[.88,.86],[.86,1.03],[-.86,1.03]],'trim',frame,.0014);decal.rear(m,[[-.85,.88],[.85,.88],[.83,1.01],[-.83,1.01]],'tail',undefined,.0028);decal.rear(m,[[-.20,.905],[.20,.905],[.20,.985],[-.20,.985]],'trim',black,.0036);
   decal.rear(m,[[-.88,.26],[.88,.26],[.85,.48],[-.85,.48]],'trim',carbon,.0014);plate(c,.60);for(const x of [-.60,.60])exhaustTip(m,x,.34,-half+.01,.065,.11,detail);
   rearWing(m,{span:.86,z0:-half+.01,z1:-half+.10,y:topY(sec,-half+.05,0)+.01,t:.03,col:black,posts:[],base:(x,z)=>topY(sec,z,x)});}});
 FLEET.__redrawn={corvette:FLEET.corvette,revuelto:FLEET.revuelto,mustang:FLEET.mustang,amg:FLEET.amg,gtr:FLEET.gtr,supra:FLEET.supra,civic:FLEET.civic,rsq8:FLEET.rsq8,jesko:FLEET.jesko,zonda:FLEET.zonda,hellcat:FLEET.hellcat,C:{corvette:C.corvette,revuelto:C.revuelto,mustang:C.mustang,amg:C.amg,gtr:C.gtr,supra:C.supra,civic:C.civic,rsq8:C.rsq8,jesko:C.jesko,zonda:C.zonda,hellcat:C.hellcat}};
}
/* ------------------------------ Ford GT40 Mk II (v110.74) -------------
 * The film project's own body (its control points were measured from a photo), re-sampled for the game by a script from a
 * copy of its sources: the left half as whole tenths of a millimetre, mirrored here. No photo is used as a texture, and
 * there are no race numbers, roundels, Ford lettering or 1966 race livery; the two stripes go over any paint. 4.146 x
 * 1.775 x 1.025 m, wheelbase 2.413 m. HI is the normal car, LO the one for low detail. The lamps, glass and openings lie
 * on the body's own triangles, 3 to 5.5 mm above them. Ford's names, design and trademarks are not cleared for a public
 * or paid release (docs/VEHICLE-SHAPE-CHECK.md). */
{
 const HI={paint:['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ZPtpD8NQZPtvD8NQZPvADcRQZPtdD8VQZPvQDcZQZPvWDcZQZPtZD8ZQZPvpDcdQZPtLD8dQZPtOD8dQZPvtDchQZPsCDslQZPsGDslQZPsdDslQZPshDslQZPs+D8lQZPtAD8lQZPs7DspQZPs+DspQZPshD8pQZPsiD8pQZPswD8pQZPsyD8pQZPtcDstQZPtfDstQZPt+DstQZPuBDstQZPsAD8tQZPsCD8tQZPsRD8tQZPsSD8tQZPueDsxQZPugDsxQZPu5DsxQZPu6DsxQZPvODsxQZPvfDsxQZPvgDsxQZPvwDsxQZPvxDsxQAACRD81Q2v+RD81QkP+RD81QdP+RD81QdPzfDc1QdP9vD9RQ5vzfDddQdP9TD9lQdP9DD9xQdP85D95QdP8yD99QV/3fDd9QdP8sD+BQdP8lD+FQdP8oD+FQdP8gD+JQdP8iD+JQdP/cDuNQdP/fDuNQdP/iDuNQdP/lDuNQdP8UD+NQdP8VD+NQdP8YD+NQdP8aD+NQdP8cD+NQdP8eD+NQdP/oDuRQdP/rDuRQdP/uDuRQdP/xDuRQdP/1DuRQdP/5DuRQdP/9DuRQdP8AD+RQdP8DD+RQdP8FD+RQdP8HD+RQdP8JD+RQdP8LD+RQdP8ND+RQdP8OD+RQdP8QD+RQdP8SD+RQyf3fDeZQAAAKD+dQOv7fDetQAAAKD/BQrP7fDfBQHf/fDfNQAADfDfVQjv/fDfVQAAAKD/lQAAAKD/9QAAAKDwVRAAAKDwlRAAAKDw1RAAAKDw5RAAAKDw9R','+AckCPcHygfzB8kHnAfGB5sHcAeZB28HQgdsB0EHFQc/BxQH6AYSB+cGtwbiBrYGhAawBoMGPwj3ByQIQAg/CCQI9wfJB/MH+Af3B/MHyQebB8YHygfJB8YHmwdvB5kHnAebB5kHbwdBB2wHcAdvB2wHQQcUBz8HQgdBBz8HFAfnBhIHFQcUBxIH5wa2BuIG6AbnBuIGtgaDBrAGtwa2BrAGPwhACGwIawg/CGwIawhtCD8IgQaABoMGhAaDBoAGfwaEBoAGmwPFA5oDbAOVA2sDPwNoAz4DEQM6AxAD5QIOA+QCrgLiAq0CigKoAokCawKHAmoCmgNrA5UDmwOaA5UDawM+A2gDbANrA2gDPgMQAzoDPwM+AzoDEAPkAg4DEQMQAw4D5AKtAuIC5QLkAuICrQKJAqgCrgKtAqgCiQJqAocCigKJAocCawJqAmQCXQJeAmQCmgPFA8kDyAOaA8kDygPJA8UDZAJqAlwCXQJkAlwCDQ0ODTkNDA0NDTkNpQymDA0NcQxyDKYMDQ2mDA4NDA2lDA0NpQxxDKYMcQxBDHIMHg0dDTkNHw0eDTkNIA0fDTkNJw0gDTkNKA0nDTkNKQ0oDTkNKg0pDTkNKw0qDTkNLA0rDTkNLQ0sDTkNLg0tDTkNLw0uDTkNMA0vDTkNMQ0wDTkNMg0xDTkNMw0yDTkNNA0zDTkNNQ00DTkNNg01DTkNNw02DTkNIQ03DTkNIg0hDTkNIw0iDTkNJA0jDTkNJQ0kDTkNJg0lDTkNGw0mDTkNHA0bDTkNGQ0cDTkNGg0ZDTkNGA0aDTkNFg0YDTkNFQ0WDTkNFA0VDTkNEw0UDTkNEQ0TDTkNOQ0ODQ8NEQ05DQ8NDg2mDKcM3wwODacMcwybDHIMcgxBDEIMaAxyDEIMEgxADBEM4QsQDOALsAvfC68LfwuuC34LTgt9C00LHQtMCxwL7AobC+sKuwrqCroKigq5CokKYQqICmAKOApfCjcKDwo2Cg4K5gkNCuUJvQnkCbwJhwm7CYYJaQmDCWgJTglmCU0JNAlLCTMJGgkyCRkJAAkYCf8I5gj+COUIzAjjCMsIrwjICK4IkQitCJAIcgiPCHEIRwZ1BkYGEQY8BhAG4gUNBuEFswXeBbIFhAWvBYMFVQWABVQFJgVRBSUF9wQhBfYExQTyBMQElATBBJMEYwSQBGIEKgRSBCkE/wMnBP4D1AP8A9MDJwJBAiYCDAIkAgsC8QEJAvAB1gHuAdUBuwHTAboBnQG3AZwBfgGaAX0BXgF7AV0BNAFYATMB9gAdAfUAygDzAMkAngDCAJ0AdwCYAHYAUwBxAFIAMABLAC8A3wwPDQ4NpgxyDJsMpwymDJsMaAxzDHIMQQwRDEAMQgxBDEAMEQzgCxAMEgwRDBAM4AuvC98L4QvgC98Lrwt+C64LsAuvC64LfgtNC30Lfwt+C30LTQscC0wLTgtNC0wLHAvrChsLHQscCxsL6wq6CuoK7ArrCuoKugqJCrkKuwq6CrkKiQpgCogKigqJCogKYAo3Cl8KYQpgCl8KNwoOCjYKOAo3CjYKDgrlCQ0KDwoOCg0K5Qm8CeQJ5gnlCeQJvAmGCbsJvQm8CbsJhgloCYMJhwmGCYMJaAlNCWYJaQloCWYJTQkzCUsJTglNCUsJMwkZCTIJNAkzCTIJGQn/CBgJGgkZCRgJ/wjlCP4IAAn/CP4I5QjLCOMI5gjlCOMIywiuCMgIzAjLCMgIrgiQCK0IrwiuCK0IkAhxCI8IkQiQCI8IcghxCG4IRgYQBjwGRwZGBjwGEAbhBQ0GEQYQBg0G4QWyBd4F4gXhBd4FsgWDBa8FswWyBa8FgwVUBYAFhAWDBYAFVAUlBVEFVQVUBVEFJQX2BCEFJgUlBSEF9gTEBPIE9wT2BPIExASTBMEExQTEBMEEkwRiBJAElASTBJAEYgQpBFIEYwRiBFIEKQT+AycEKgQpBCcE/gPTA/wD/wP+A/wDQgImAkECQwJCAkECJgILAiQCJwImAiQCCwLwAQkCDAILAgkC8AHVAe4B8QHwAe4B1QG6AdMB1gHVAdMBugGcAbcBuwG6AbcBnAF9AZoBnQGcAZoBfQFdAXsBfgF9AXsBXQEzAVgBXgFdAVgBMwH1AB0BNAEzAR0B9QDJAPMA9gD1APMAyQCdAMIAygDJAMIAnQB2AJgAngCdAJgAdgBSAHEAdwB2AHEAUgAvAEsAUwBSAEsAHAAlABsALwAaACkAMAAvACkAGgAbACUAKQAaACUAawhsCG4IbghxCG0IawhuCG0IRgZ1BoAGgQZGBoAGfwaABnUGQgJDAl4CXQJCAl4CyAPJA9MD1APTA8kDygPUA8kDXQJcAkIC/Af9B0QI+wf8B0MI+gf7B0II0QfSBwAI0AfRB/8HzwfQB/4HzgfPB/0HzQfOB/wHzAfNB/sHpAelB9MHowekB9IHogejB9EHoQeiB9AHoAehB88HnwegB84HngefB80HeQd6B6YHeAd5B6UHdwd4B6QHdgd3B6MHdQd2B6IHdAd1B6EHcwd0B6AHcgdzB58HSwdMB3oHSgdLB3kHSQdKB3gHSAdJB3cHRwdIB3YHRgdHB3UHRQdGB3QHRAdFB3MHHwcgB0wHHgcfB0sHHQceB0oHHAcdB0kHGwccB0gHGgcbB0cHGQcaB0YHGAcZB0UHFwcYB0QH8QbyBh8H8AbxBh4H7wbwBh0H7gbvBhwH7QbuBhsH7AbtBhoH6wbsBhkH6gbrBhgHvwbABvEGvga/BvAGvQa+Bu8GvAa9Bu4Guwa8Bu0Guga7BuwGuQa6BusGiwaMBr8GigaLBr4GiQaKBr0GiAaJBrwGhwaIBrsGhgaHBroGTgZPBosGTQZOBooGTAZNBokGQwj8B0QIQgj7B0MI/wfRBwAI/gfQB/8H/QfPB/4H/AfOB/0H+wfNB/wH+gfMB/sH0gekB9MH0QejB9IH0AeiB9EHzwehB9AHzgegB88HzQefB84HzAeeB80HpQd5B6YHpAd4B6UHowd3B6QHogd2B6MHoQd1B6IHoAd0B6EHnwdzB6AHngdyB58HeQdLB3oHeAdKB3kHdwdJB3gHdgdIB3cHdQdHB3YHdAdGB3UHcwdFB3QHcgdEB3MHTAcgB00HSwcfB0wHSgceB0sHSQcdB0oHSAccB0kHRwcbB0gHRgcaB0cHRQcZB0YHRAcYB0UHHwfyBiAHHgfxBh8HHQfwBh4HHAfvBh0HGwfuBhwHGgftBhsHGQfsBhoHGAfrBhkHFwfqBhgH8QbABvIG8Aa/BvEG7wa+BvAG7ga9Bu8G7Qa8Bu4G7Aa7Bu0G6wa6BuwG6ga5BusGvwaMBsAGvgaLBr8GvQaKBr4GvAaJBr0GuwaIBrwGugaHBrsGuQaGBroGiwZPBowGigZOBosGiQZNBooGiAZMBokGQQhCCGAIIwj5B/oHzAf6B/UHywfMB/UHngfMB8UHnQeeB8UHcgeeB5gHcQdyB5gHRAdyB2oHQwdEB2oHQAcWBxcH6gYXBxMH6QbqBhMHuQbqBuYGuAa5BuYGhga5BrMGhQaGBrMG+gdCCEEIIwj6B0EI+Qf1B/oHywfFB8wHnQeYB54HcQdqB3IHFwdEB0MHQAcXB0MHFgcTBxcH6QbmBuoGuAazBrkGRQhfCEQIQwhECGEIYghDCGEIQghDCGQIZghCCGQIAQggCAAI/wcACCEIIgj/ByEI/gf/ByUIJgj+ByUI/Qf+Bz0IPgj9Bz0I1AfyB9MH0gfTB/QH9gfSB/QHpwfEB6YHpQemB8cHyAelB8cHeweaB3oHTgdrB00HTAdNB20HbgdMB20HTQcgByEHPgdNByEHIAfyBvMGEQcgB/MG8gbABsEG4wbyBsEGwAaMBo0GsQbABo0GjAZPBlAGegaMBlAGTAaIBnQGSwZMBnQGeQZ3BocGQAZCBk8GPwY9Bk4GRAZBBk0GXwhhCEQIYghkCEMIZghnCEIIIAghCAAIIgglCP8HJgg9CP4HRAj9Bz4IRQhECD4I8gf0B9MHAAjSB/YHAQgACPYHxAfHB6YH0welB8gH1AfTB8gHpgd6B5oHpwemB5oHawdtB00HegdMB24Hewd6B24HPgdOB00HEQchByAH4wbzBvIGsQbBBsAGegaNBowGiAaHBncGdAaIBncGhwaGBnsGeQaHBnsGQgZQBk8GTwZOBj0GQAZPBj0GTgZNBkEGPwZOBkEGTQZMBkUGRAZNBkUGSwZFBkwGYAhCCGcIaAhgCGcIfQZ7BoYGaAhpCGAIhgaFBn4GfQaGBn4GkgaTBsYGVgZXBpMGVQZWBpIGVAZVBpEGHwYgBlgGHgYfBlcGHQYeBlYGHAYdBlUGGwYcBlQG8AXxBSAG7wXwBR8G7gXvBR4G7QXuBR0G7AXtBRwG6wXsBRsGwQXCBfEFwAXBBfAFvwXABe8FvgW/Be4FvQW+Be0FvAW9BewFkgWTBcIFkQWSBcEFkAWRBcAFjwWQBb8FjgWPBb4FjQWOBb0FYwVkBZMFYgVjBZIFYQViBZEFYAVhBZAFXwVgBY8FXgVfBY4FNAU1BWQFMwU0BWMFMgUzBWIFMQUyBWEFMAUxBWAFLwUwBV8FBQUGBTUFBAUFBTQFAwUEBTMFAgUDBTIFAQUCBTEFAAUBBTAF0wTUBAYF0gTTBAUF0QTSBAQF0ATRBAMFzwTQBAIFowSkBNUEogSjBNQEoQSiBNMEoAShBNIEnwSgBNEEngSfBNAEcwR1BKYEcgRzBKQEcQRyBKMEcARxBKIEbwRwBKEEbgRvBKAEkgZWBpMGkQZVBpIGVwYfBlgGVgYeBlcGVQYdBlYGVAYcBlUGHwbwBSAGHgbvBR8GHQbuBR4GHAbtBR0GGwbsBRwG8AXBBfEF7wXABfAF7gW/Be8F7QW+Be4F7AW9Be0F6wW8BewFwQWSBcIFwAWRBcEFvwWQBcAFvgWPBb8FvQWOBb4FvAWNBb0FkgVjBZMFkQViBZIFkAVhBZEFjwVgBZAFjgVfBY8FjQVeBY4FYwU0BWQFYgUzBWMFYQUyBWIFYAUxBWEFXwUwBWAFXgUvBV8FNAUFBTUFMwUEBTQFMgUDBTMFMQUCBTIFMAUBBTEFLwUABTAFBQXTBAYFBAXSBAUFAwXRBAQFAgXQBAMFAQXPBAIF1ASjBNUE0wSiBNQE0gShBNME0QSgBNIE0ASfBNEEzwSeBNAEpARzBKYEowRyBKQEogRxBKMEoQRwBKIEoARvBKEEnwRuBKAExwbkBsYG5QbFBsYGlAa0BpMGkQaSBrUGsgaRBrUGrwaQBpEGWQZzBlgGVwZYBngGggZXBngGdgZTBlQGIQY7BiAGPgYaBhsG8gUMBvEFDgbqBesFwwXdBcIFvAXrBeAFuwW8BeAFlAWuBZMFjQW8BbEFjAWNBbEFZQV/BWQFXgWNBYIFXQVeBYIFNgVQBTUFLwVeBVMFLgUvBVMFBwUiBQYFAAUvBSQF/wQABSQF1gTwBNUE1ATVBPEE9ATUBPEEzwQBBc4E9QTvBAAFpwS/BKYEpASmBMAEwgSkBMAEngTPBL4EnQSeBL4EdgSPBHUEbgSfBI0EbQRuBI0EkQSOBJ4EXgRcBHUEVARTBHMEVgRVBHIEWARXBHEEWwRZBHAEXwRdBG8EYQRgBG4E5AblBsYGxgaTBrQGxwbGBrQGkgbGBsUGtQaSBsUGsgavBpEGcwZ4BlgGkwZXBoIGlAaTBoIGVAaRBpAGdgZUBpAGWAYgBjsGWQZYBjsGGwZUBlMGPgYbBlMGIAbxBQwGIQYgBgwG6wUbBhoGDgbrBRoG8QXCBd0F8gXxBd0F6gXgBesFwgWTBa4FwwXCBa4FuwWxBbwFkwVkBX8FlAWTBX8FjAWCBY0FZAU1BVAFZQVkBVAFXQVTBV4FNQUGBSIFNgU1BSIFLgUkBS8F8ATxBNUEBgXUBPQEBwUGBfQEAQUABe8EzgQBBe8E/wT1BAAFvwTABKYE1QSkBMIE1gTVBMIEzgS+BM8EpgR1BI8EpwSmBI8EnwSeBI4EjQSfBI4EnQSRBJ4EXAR2BHUEdQRzBFMEXgR1BFMEcwRyBFUEVARzBFUEcgRxBFcEVgRyBFcEcQRwBFkEWARxBFkEcARvBF0EWwRwBF0EbwRuBGAEXwRvBGAEbQRhBG4EcANxA6ADbwNwA58DbgNvA54DRANFA3IDQwNEA3EDQgNDA3ADQQNCA28DFQMWA0UDFAMVA0QDEwMUA0MD6QLqAhYD6ALpAhUD5wLoAhQDsgKzAuoCsQKyAukCsAKxAugCjgKPArMCjQKOArICjAKNArECbwJwAo8CbgJvAo4CbQJuAo0CnwNwA6ADngNvA58DnQNuA54DcQNEA3IDcANDA3EDbwNCA3ADbgNBA28DRAMVA0UDQwMUA0QDQgMTA0MDFQPpAhYDFAPoAhUDEwPnAhQD6QKyAuoC6AKxAukC5wKwAugCsgKOArMCsQKNArICsAKMArECjgJvAo8CjQJuAo4CjAJtAo0CbgOdA5cDbQNuA5cDQQNuA2oDQANBA2oDEwNCAzkDEgMTAzkDPQM7A0ED5wITAw0D5gLnAg0DsALnAswCrwKwAswCjAKwAqYCiwKMAqYCbQKMAoUCbAJtAoUCnAOXA50DbQNqA24DQgNBAzsDOQNCAzsDQAM9A0EDEgMNAxMD5gLMAucCrwKmArACiwKFAowCoQPEA6ADnwOgA8YDxwOfA8YDngOfA9ED0AOeA9EDnQOeA88DzgOdA88DcwOWA3IDcQNyA5gDmQNxA5gDRgNpA0UDFwM8AxYD6wIPA+oCtALjArMCkAKqAo8CcQKGAnACaAJpAnACZQJmAm8CYgJjAm4CxAPGA6ADxwPRA58D0APPA54DzgPNA50DlgOYA3IDoANxA5kDoQOgA5kDcgNFA2kDcwNyA2kDRQMWAzwDRgNFAzwDFgPqAg8DFwMWAw8D6gKzAuMC6wLqAuMCswKPAqoCtAKzAqoCjwJwAoYCkAKPAoYCaQJxAnACcAJvAmYCaAJwAmYCbwJuAmMCZQJvAmMCbgJtAmECYgJuAmECzQPMA50DnAOdA8wDywOcA8wDYAJhAm0CbQJsAl8CYAJtAl8CgAx+DK8MggyADLEMhAyCDLMMhgyEDLUMiAyGDLcMigyIDLkMjAyKDLsMjgyMDL0MkAyODL8MkgyQDMEMlQySDMMMlgyVDMYMlAyWDMcMkwyUDMUMkQyTDMQMjwyRDMIMjQyPDMAMiwyNDL4MiQyLDLwMhwyJDLoMhQyHDLgMgwyFDLYMgQyDDLQMfwyBDLIMfQx/DLAMfAx9DK4Mewx8DK0Megx7DKwMeQx6DKsMeAx5DKoMdwx4DKkMUQxPDH4MUwxRDIAMVQxTDIIMVwxVDIQMWAxXDIYMWgxYDIgMXAxaDIoMXgxcDIwMYAxeDI4MYwxgDJAMZQxjDJIMZgxlDJUMZAxmDJYMYgxkDJQMYQxiDJMMXwxhDJEMXQxfDI8MWwxdDI0MWQxbDIsMVgxZDIkMVAxWDIcMUgxUDIUMUAxSDIMMTgxQDIEMTQxODH8MTAxNDH0MSwxMDHwMSgxLDHsMSQxKDHoMSAxJDHkMRwxIDHgMRgxHDHcMRQxGDHYMRAxFDHUMIQwfDE8MIwwhDFEMJQwjDFMMJwwlDFUMKQwnDFcMKgwpDFgMLAwqDFoMLgwsDFwMMAwuDF4MMwwwDGAMNQwzDGMMNgw1DGUMNAw2DGYMMgw0DGQMMQwyDGIMLwwxDGEMLQwvDF8MKwwtDF0MKAwrDFsMJgwoDFkMJAwmDFYMIgwkDFQMIAwiDFIMHgwgDFAMHQweDE4MHAwdDE0MGwwcDEwMGgwbDEsMGQwaDEoMGAwZDEkMFwwYDEgMFgwXDEcMFQwWDEYMFAwVDEUM8QvwCx8M8wvxCyEM9QvzCyMM9wv1CyUM+Qv3CycM+wv5CykM/Av7CyoM/gv8CywMAQz+Cy4MAwwBDDAMBQwDDDMMBgwFDDUMBAwGDDYMAgwEDDQMAAwCDDIM/wsADDEM/Qv/Cy8M+gv9Cy0M+Av6CysM9gv4CygM9Av2CyYM8gv0CyQM7wvyCyIM7gvvCyAM7QvuCx4M7AvtCx0M6wvsCxwM6gvrCxsM6QvqCxoM6AvpCxkM5wvoCxgM5gvnCxcM5QvmCxYM5AvlCxUM4wvkCxQMwQu/C/ALwwvBC/ELxAvDC/MLxgvEC/ULyAvGC/cLygvIC/kLzAvKC/sLzgvMC/wL0AvOC/4L0gvQCwEM1AvSCwMM1QvUCwUM0wvVCwYM0QvTCwQMzwvRCwIMzQvPCwAMywvNC/8LyQvLC/0LxwvJC/oLxQvHC/gLwgvFC/YLwAvCC/QLvgvAC/ILvQu+C+8LvAu9C+4Luwu8C+0Lugu7C+wLuQu6C+sLuAu5C+oLtwu4C+kLtgu3C+gLtQu2C+cLtAu1C+YLswu0C+ULsguzC+QLkAuOC78LkguQC8ELlAuSC8MLlQuUC8QLlwuVC8YLmQuXC8gLmwuZC8oLnQubC8wLnwudC84LoQufC9ALowuhC9ILpAujC9QLogukC9ULoAuiC9MLngugC9ELnAueC88LmgucC80LmAuaC8sLlguYC8kLkwuWC8cLkQuTC8ULjwuRC8ILjQuPC8ALjAuNC74LiwuMC70LiguLC7wLiQuKC7sLiAuJC7oLhwuIC7kLhguHC7gLhQuGC7cLhAuFC7YLgwuEC7ULgguDC7QLgQuCC7MLXwteC44LYQtfC5ALYwthC5ILZAtjC5QLZgtkC5ULaAtmC5cLagtoC5kLbAtqC5sLbgtsC50LcAtuC58LcgtwC6ELcwtyC6MLcQtzC6QLbwtxC6ILbQtvC6ALawttC54LaQtrC5wLZwtpC5oLZQtnC5gLYgtlC5YLYAtiC5MLXQtgC5ELXAtdC48LWwtcC40LWgtbC4wLWQtaC4sLWAtZC4oLVwtYC4kLVgtXC4gLVQtWC4cLVAtVC4YLUwtUC4ULUgtTC4QLUQtSC4MLUAtRC4ILLwstC14LMAsvC18LMgswC2ELNAsyC2MLNQs0C2QLNws1C2YLOQs3C2gLOws5C2oLPQs7C2wLPws9C24LQQs/C3ALQgtBC3ILQAtCC3MLPgtAC3ELPAs+C28LOgs8C20LOAs6C2sLNgs4C2kLMws2C2cLMQszC2ULLgsxC2ILLAsuC2ALKwssC10LKgsrC1wLKQsqC1sLKAspC1oLJwsoC1kLJgsnC1gLJQsmC1cLJAslC1YLIwskC1ULIgsjC1QLIQsiC1MLIAshC1ILHwsgC1EL/gr8Ci0L/wr+Ci8LAQv/CjALAwsBCzILBAsDCzQLBgsECzULCAsGCzcLCgsICzkLDAsKCzsLDgsMCz0LEAsOCz8LEQsQC0ELDwsRC0ILDQsPC0ALCwsNCz4LCQsLCzwLBwsJCzoLBQsHCzgLAgsFCzYLAAsCCzML/QoACzEL+wr9Ci4L+gr7CiwL+Qr6CisL+Ar5CioL9wr4CikL9gr3CigL9Qr2CicL9Ar1CiYL8wr0CiUL8grzCiQL8QryCiML8ArxCiIL7wrwCiEL7grvCiALzQrLCvwKzwrNCv4K0ArPCv8K0grQCgEL1ArSCgML1QrUCgQL1wrVCgYL2QrXCggL2wrZCgoL3QrbCgwL3wrdCg4L4ArfChAL3grgChEL3AreCg8L2grcCg0L2AraCgsL1grYCgkL0wrWCgcL0QrTCgULzgrRCgILzArOCgALygrMCv0KyQrKCvsKyArJCvoKxwrICvkKxgrHCvgKxQrGCvcKxArFCvYKwwrECvUKwgrDCvQKwQrCCvMKwArBCvIKvwrACvEKvgq/CvAKvQq+Cu8KnAqbCssKngqcCs0KoAqeCs8KoQqgCtAKowqhCtIKpAqjCtQKpgqkCtUKqAqmCtcKqgqoCtkKrAqqCtsKrgqsCt0KrwquCt8KrQqvCuAKqwqtCt4KqQqrCtwKpwqpCtoKpQqnCtgKogqlCtYKnwqiCtMKnQqfCtEKmgqdCs4KmQqaCswKmAqZCsoKlwqYCskKlgqXCsgKlQqWCscKlAqVCsYKkwqUCsUKkgqTCsQKkQqSCsMKkAqRCsIKjwqQCsEKjgqPCsAKjQqOCr8KjAqNCr4KdApyCpsKdQp0CpwKdwp1Cp4KeAp3CqAKegp4CqEKfAp6CqMKfQp8CqQKfwp9CqYKgQp/CqgKgwqBCqoKhQqDCqwKhgqFCq4KhAqGCq8KggqECq0KgAqCCqsKfgqACqkKewp+CqcKeQp7CqUKdgp5CqIKcwp2Cp8KcQpzCp0KcApxCpoKbwpwCpkKbgpvCpgKbQpuCpcKbAptCpYKawpsCpUKagprCpQKaQpqCpMKaAppCpIKZwpoCpEKZgpnCpAKZQpmCo8KZAplCo4KYwpkCo0KSwpJCnIKTApLCnQKTgpMCnUKTwpOCncKUQpPCngKUwpRCnoKVQpTCnwKVwpVCn0KWQpXCn8KWwpZCoEKXApbCoMKXQpcCoUKWgpdCoYKWApaCoQKVgpYCoIKVApWCoAKUgpUCn4KUApSCnsKTQpQCnkKSgpNCnYKSApKCnMKRwpICnEKRgpHCnAKRQpGCm8KRApFCm4KQwpECm0KQgpDCmwKQQpCCmsKQApBCmoKPwpACmkKPgo/CmgKPQo+CmcKPAo9CmYKOwo8CmUKOgo7CmQKIgogCkkKIwoiCksKJQojCkwKJwolCk4KKAonCk8KKgooClEKLAoqClMKLgosClUKMAouClcKMgowClkKNAoyClsKMwo0ClwKMQozCl0KLwoxCloKLQovClgKKwotClYKKQorClQKJgopClIKJAomClAKIQokCk0KHwohCkoKHgofCkgKHQoeCkcKHAodCkYKGwocCkUKGgobCkQKGQoaCkMKGAoZCkIKFwoYCkEKFgoXCkAKFQoWCj8KFAoVCj4KEwoUCj0KEgoTCjwKEQoSCjsK+Qn3CSAK+wn5CSIK/An7CSMK/gn8CSUK/wn+CScKAQr/CSgKAwoBCioKBQoDCiwKBwoFCi4KCQoHCjAKCwoJCjIKCgoLCjQKCAoKCjMKBgoICjEKBAoGCi8KAgoECi0KAAoCCisK/QkACikK+gn9CSYK+An6CSQK9gn4CSEK9Qn2CR8K9An1CR4K8wn0CR0K8gnzCRwK8QnyCRsK8AnxCRoK7wnwCRkK7gnvCRgK7QnuCRcK7AntCRYK6wnsCRUK6gnrCRQK6QnqCRMK6AnpCRIK0AnPCfcJ0gnQCfkJ0wnSCfsJ1QnTCfwJ1wnVCf4J2AnXCf8J2gnYCQEK3AnaCQMK3gncCQUK4AneCQcK4gngCQkK4QniCQsK3wnhCQoK3QnfCQgK2wndCQYK2QnbCQQK1gnZCQIK1AnWCQAK0QnUCf0JzgnRCfoJzQnOCfgJzAnNCfYJywnMCfUJygnLCfQJyQnKCfMJyAnJCfIJxwnICfEJxgnHCfAJxQnGCe8JxAnFCe4JwwnECe0JwgnDCewJwQnCCesJwAnBCeoJvwnACekJngmfCd8JnQmeCd0JnAmdCdsJmwmcCdkJmgmbCdYJmQmaCdQJmAmZCdEJlwmYCc4JlgmXCc0JlQmWCcwJlAmVCcsJkwmUCcoJkgmTCckJkQmSCcgJkAmRCccJjwmQCcYJjgmPCcUJjQmOCcQJjAmNCcMJiwmMCcIJigmLCcEJiQmKCcAJfgl/CZ0JfQl+CZwJfAl9CZsJewl8CZoJegl7CZkJeQl6CZgJeAl5CZcJdwl4CZYJdgl3CZUJdQl2CZQJdAl1CZMJcwl0CZIJcglzCZEJcQlyCZAJcAlxCY8JbwlwCY4JbglvCY0JbQluCYwJbAltCYsJawlsCYoJYgljCX4JYQliCX0JYAlhCXwJXwlgCXsJXglfCXoJXQleCXkJXAldCXgJWwlcCXcJWglbCXYJWQlaCXUJWAlZCXQJVwlYCXMJVglXCXIJVQlWCXEJVAlVCXAJUwlUCW8JUglTCW4JUQlSCW0JUAlRCWwJRwlICWIJRglHCWEJRQlGCWAJRAlFCV8JQwlECV4JQglDCV0JQQlCCVwJQAlBCVsJPwlACVoJPgk/CVkJPQk+CVgJPAk9CVcJOwk8CVYJOgk7CVUJOQk6CVQJOAk5CVMJNwk4CVIJNgk3CVEJLQkuCUgJLAktCUcJKwksCUYJKgkrCUUJKQkqCUQJKAkpCUMJJwkoCUIJJgknCUEJJQkmCUAJJAklCT8JIwkkCT4JIgkjCT0JIQkiCTwJIAkhCTsJHwkgCToJHgkfCTkJHQkeCTgJHAkdCTcJEwkUCS4JEgkTCS0JEQkSCSwJEAkRCSsJDwkQCSoJDgkPCSkJDQkOCSgJDAkNCScJCwkMCSYJCgkLCSUJCQkKCSQJCAkJCSMJBwkICSIJBgkHCSEJBQkGCSAJBAkFCR8JAwkECR4JAgkDCR0J+Qj6CBQJ+Aj5CBMJ9wj4CBIJ9gj3CBEJ9Qj2CBAJ9Aj1CA8J8wj0CA4J8gjzCA0J8QjyCAwJ8AjxCAsJ7wjwCAoJ7gjvCAkJ7QjuCAgJ7AjtCAcJ6wjsCAYJ6gjrCAUJ6QjqCAQJ6AjpCAMJ3wjgCPoI3gjfCPkI3QjeCPgI3AjdCPcI2wjcCPYI2gjbCPUI2QjaCPQI2AjZCPMI1wjYCPII1gjXCPEI1QjWCPAI1AjVCO8I0wjUCO4I0gjTCO0I0QjSCOwI0AjRCOsIzwjQCOoIzgjPCOkIwgjDCOAIwQjCCN8IwAjBCN4IvwjACN0Ivgi/CNwIvQi+CNsIvAi9CNoIuwi8CNkIugi7CNgIuQi6CNcIuAi5CNYItwi4CNUItgi3CNQItQi2CNMItAi1CNIIswi0CNEIsgizCNAIsQiyCM8IpQimCMQIpAilCMMIowikCMIIogijCMEIoQiiCMAIoAihCL8InwigCL4IngifCL0InQieCLwInAidCLsImwicCLoImgibCLkImQiaCLgImAiZCLcIlwiYCLYIlgiXCLUIlQiWCLQIlAiVCLMIkwiUCLIIhwiICKcIhgiHCKYIhQiGCKUIhAiFCKQIgwiECKMIggiDCKIIgQiCCKEIgAiBCKAIfwiACJ8Ifgh/CJ4IfQh+CJ0IfAh9CJwIewh8CJsIegh7CJoIeQh6CJkIeAh5CJgIdwh4CJcIdgh3CJYIdQh2CJUIdAh1CJQIVwhYCIkIVghXCIgIVQhWCIcIVAhVCIYIUwhUCIUIUghTCIQIUQhSCIMIUAhRCIIITwhQCIEITghPCIAITQhOCH8ITAhNCH4ISwhMCH0ISghLCHwISQhKCHsISAhJCHoIRwhICHkIRghHCHgIHQgfCFwIGggdCFoIGAgaCFkIFggYCFgIFAgWCFcIEggUCFYIEAgSCFUIDggQCFQIDAgOCFMICggMCFIICQgKCFEICAgJCFAIBwgICE8IBggHCE4IBQgGCE0IBAgFCEwIAwgECEsIAggDCEoI3wfcBwsI4QffBw0I4wfhBw8I5QfjBxEI5wflBxMI6QfnBxUI6wfpBxcI7QfrBxkI7wftBxsI8QfvBxwI8AfxBx4I7gfwBx8I7AfuBx0I6gfsBxoI6AfqBxgI5gfoBxYI5AfmBxQI4gfkBxII4AfiBxAI3gfgBw4I3QfeBwwI2wfdBwoI2gfbBwkI2QfaBwgI2AfZBwcI1wfYBwYI1gfXBwUI1QfWBwQIsAeuB9wHswewB98HtQezB+EHtwe1B+MHuQe3B+UHuwe5B+cHvQe7B+kHvwe9B+sHwQe/B+0HwwfBB+8HwgfDB/EHwAfCB/AHvgfAB+4HvAe+B+wHuge8B+oHuAe6B+gHtge4B+YHtAe2B+QHsge0B+IHsQeyB+AHrwexB94HrQevB90HrAetB9sHqwesB9oHqgerB9kHqQeqB9gHqAepB9cHhAeBB64HhgeEB7AHiQeGB7MHiweJB7UHjQeLB7cHjweNB7kHkQePB7sHkweRB70HlQeTB78HlweVB8EHlgeXB8MHlAeWB8IHkgeUB8AHkAeSB74HjgeQB7wHjAeOB7oHigeMB7gHiAeKB7YHhweIB7QHhQeHB7IHgweFB7EHggeDB68HgAeCB60HfweAB6wHfgd/B6sHfQd+B6oHfAd9B6kHVQdTB4EHWAdVB4QHWwdYB4YHXQdbB4kHXwddB4sHYQdfB40HYwdhB48HZQdjB5EHZwdlB5MHaQdnB5UHaAdpB5cHZgdoB5YHZAdmB5QHYgdkB5IHYAdiB5AHXgdgB44HXAdeB4wHWgdcB4oHWQdaB4gHVwdZB4cHVgdXB4UHVAdWB4MHUgdUB4IHUQdSB4AHUAdRB38HTwdQB34HKQcmB1MHLAcpB1UHLwcsB1gHMQcvB1sHMwcxB10HNQczB18HNwc1B2EHOQc3B2MHOwc5B2UHPQc7B2cHPAc9B2kHOgc8B2gHOAc6B2YHNgc4B2QHNAc2B2IHMgc0B2AHMAcyB14HLgcwB1wHLQcuB1oHKwctB1kHKgcrB1cHKAcqB1YHJwcoB1QHJQcnB1IHJAclB1EHIwckB1AHIgcjB08H/Ab5BiYH/wb8BikHAgf/BiwHBAcCBy8HBgcEBzEHCAcGBzMHCgcIBzUHDAcKBzcHDgcMBzkHEAcOBzsHDwcQBz0HDQcPBzwHCwcNBzoHCQcLBzgHBwcJBzYHBQcHBzQHAwcFBzIHAQcDBzAHAAcBBy4H/gYABy0H/Qb+BisH+wb9BioH+gb7BigH+Ab6BicH9wb4BiUH9gb3BiQH9Qb2BiMH9Ab1BiIHzQbKBvkG0AbNBvwG0wbQBv8G1QbTBgIH2AbVBgQH2QbYBgYH2wbZBggH3QbbBgoH3wbdBgwH4QbfBg4H4AbhBhAH3gbgBg8H3AbeBg0H2gbcBgsH1wbaBgkH1gbXBgcH1AbWBgUH0gbUBgMH0QbSBgEHzwbRBgAHzgbPBv4GzAbOBv0GywbMBvsGyQbLBvoGyAbJBvgGwwbEBvUGwgbDBvQGmgaXBsoGnQaaBs0GoAadBtAGogagBtMGpQaiBtUGpgalBtgGqAamBtkGqgaoBtsGrAaqBt0GrgasBt8GrQauBuEGqwatBuAGqQarBt4GpwapBtwGpAanBtoGowakBtcGoQajBtYGnwahBtQGngafBtIGnAaeBtEGmwacBs8GmQabBs4GmAaZBswGlgaYBssGlQaWBskGjgaPBsIGXgZbBpcGYQZeBpoGZAZhBp0GZgZkBqAGaQZmBqIGagZpBqUGbAZqBqYGbgZsBqgGcAZuBqoGcgZwBqwGcQZyBq4GbwZxBq0GbQZvBqsGawZtBqkGaAZrBqcGZwZoBqQGZQZnBqMGYwZlBqEGYgZjBp8GYAZiBp4GXwZgBpwGXQZfBpsGXAZdBpkGWgZcBpgGUQZSBo4GJgYjBlsGKQYmBl4GLAYpBmEGLgYsBmQGMQYuBmYGMgYxBmkGNAYyBmoGNgY0BmwGOAY2Bm4GOgY4BnAGOQY6BnIGNwY5BnEGNQY3Bm8GMwY1Bm0GMAYzBmsGLwYwBmgGLQYvBmcGKwYtBmUGKgYrBmMGKAYqBmIGJwYoBmAGJQYnBl8GJAYlBl0GIgYkBlwGGAYZBlEGEwYUBkoG9wX0BSMG+gX3BSYG/QX6BSkG/wX9BSwGAQb/BS4GAwYBBjEGBQYDBjIGBwYFBjQGCQYHBjYGCwYJBjgGCgYLBjoGCAYKBjkGBgYIBjcGBAYGBjUGAgYEBjMGAAYCBjAG/gUABi8G/AX+BS0G+wX8BSsG+QX7BSoG+AX5BSgG9gX4BScG9QX2BSUG8wX1BSQG6AXpBRgG5wXoBRcG5gXnBRYG5QXmBRUG5AXlBRQGyAXFBfQFywXIBfcFzgXLBfoF0AXOBf0F0gXQBf8F1AXSBQEG1gXUBQMG2AXWBQUG2gXYBQcG3AXaBQkG2wXcBQsG2QXbBQoG1wXZBQgG1QXXBQYG0wXVBQQG0QXTBQIGzwXRBQAGzQXPBf4FzAXNBfwFygXMBfsFyQXKBfkFxwXJBfgFxgXHBfYFxAXGBfUFuQW6BekFuAW5BegFtwW4BecFtgW3BeYFtQW2BeUFmQWWBcUFnAWZBcgFnwWcBcsFoQWfBc4FowWhBdAFpQWjBdIFpwWlBdQFqQWnBdYFqwWpBdgFrQWrBdoFrAWtBdwFqgWsBdsFqAWqBdkFpgWoBdcFpAWmBdUFogWkBdMFoAWiBdEFngWgBc8FnQWeBc0FmwWdBcwFmgWbBcoFmAWaBckFlwWYBccFlQWXBcYFigWLBboFiQWKBbkFiAWJBbgFhwWIBbcFhgWHBbYFagVnBZYFbQVqBZkFcAVtBZwFcgVwBZ8FdAVyBaEFdgV0BaMFeAV2BaUFegV4BacFfAV6BakFfgV8BasFfQV+Ba0FewV9BawFeQV7BaoFdwV5BagFdQV3BaYFcwV1BaQFcQVzBaIFbwVxBaAFbgVvBZ4FbAVuBZ0FawVsBZsFaQVrBZoFaAVpBZgFZgVoBZcFWwVcBYsFWgVbBYoFWQVaBYkFWAVZBYgFVwVYBYcFOwU4BWcFPgU7BWoFQAU+BW0FQwVABXAFRQVDBXIFRwVFBXQFSQVHBXYFSwVJBXgFTQVLBXoFTwVNBXwFTgVPBX4FTAVOBX0FSgVMBXsFSAVKBXkFRgVIBXcFRAVGBXUFQgVEBXMFQQVCBXEFPwVBBW8FPQU/BW4FPAU9BWwFOgU8BWsFOQU6BWkFNwU5BWgFLAUtBVwFKwUsBVsFKgUrBVoFKQUqBVkFKAUpBVgFDAUJBTgFDwUMBTsFEQUPBT4FFAURBUAFFgUUBUMFGAUWBUUFGgUYBUcFHAUaBUkFHgUcBUsFIAUeBU0FHwUgBU8FHQUfBU4FGwUdBUwFGQUbBUoFFwUZBUgFFQUXBUYFEwUVBUQFEgUTBUIFEAUSBUEFDgUQBT8FDQUOBT0FCwUNBTwFCgULBToFCAUKBTkF/QT+BC0F/AT9BCwF+wT8BCsF+gT7BCoF+QT6BCkF2gTXBAkF3QTaBAwF3wTdBA8F4gTfBBEF5ATiBBQF5gTkBBYF6ATmBBgF6gToBBoF7ATqBBwF7gTsBB4F7QTuBCAF6wTtBB8F6QTrBB0F5wTpBBsF5QTnBBkF4wTlBBcF4QTjBBUF4AThBBMF3gTgBBIF3ATeBBAF2wTcBA4F2QTbBA0F2ATZBAsFywTMBP4EygTLBP0EyQTKBPwEyATJBPsExwTIBPoEqQSlBNcEqwSpBNoErgSrBN0EsQSuBN8EswSxBOIEtQSzBOQEtwS1BOYEuQS3BOgEuwS5BOoEvQS7BOwEvAS9BO4EugS8BO0EuAS6BOsEtgS4BOkEtAS2BOcEsgS0BOUEsASyBOMErwSwBOEErQSvBOAErAStBN4EqgSsBNwEqASqBNsEmwScBM0EmgSbBMwEmQSaBMsEmASZBMoElwSYBMkElgSXBMgEeAR0BKUEegR4BKkEfQR6BKsEfwR9BK4EggR/BLEEhASCBLMEhQSEBLUEhwSFBLcEiQSHBLkEiwSJBLsEjASLBL0EigSMBLwEiASKBLoEhgSIBLgEgwSGBLYEgQSDBLQEgASBBLIEfgSABLAEfAR+BK8EewR8BK0EeQR7BKwEdwR5BKoEagRrBJwEaQRqBJsEaARpBJoEZwRoBJkEZgRnBJgEZQRmBJcEPQQ6BHQEPwQ9BHgEQgQ/BHoERARCBH0ERgREBH8ESARGBIIESgRIBIQETARKBIUETgRMBIcEUAROBIkEUQRQBIsETwRRBIwETQRPBIoESwRNBIgESQRLBIYERwRJBIMERQRHBIEEQwRFBIAEQQRDBH4EQARBBHwEPgRABHsEPAQ+BHkEOwQ8BHcEMgQzBGwEMQQyBGsEMAQxBGoELwQwBGkELgQvBGgELQQuBGcELAQtBGYEEgQQBDoEFAQSBD0EFwQUBD8EGQQXBEIEGwQZBEQEHQQbBEYEHwQdBEgEIQQfBEoEIwQhBEwEJQQjBE4EJgQlBFAEJAQmBFEEIgQkBE8EIAQiBE0EHgQgBEsEHAQeBEkEGgQcBEcEGAQaBEUEFgQYBEMEFQQWBEEEEwQVBEAEEQQTBD4EDwQRBDwEDgQPBDsEDQQOBDkEDAQNBDgECwQMBDcECgQLBDYECQQKBDUECAQJBDQEBwQIBDMEBgQHBDIEBQQGBDEEBAQFBDAEAwQEBC8EAgQDBC4EAQQCBC0E5wPlAxAE6QPnAxIE7APpAxQE7gPsAxcE8APuAxkE8gPwAxsE9APyAx0E9gP0Ax8E+AP2AyEE+gP4AyME+wP6AyUE+QP7AyYE9wP5AyQE9QP3AyIE8wP1AyAE8QPzAx4E7wPxAxwE7QPvAxoE6wPtAxgE6gPrAxYE6APqAxUE5gPoAxME5APmAxEE4wPkAw8E4gPjAw4E4QPiAw0E4APhAwwE3wPgAwsE3gPfAwoE3QPeAwkE3APdAwgE2wPcAwcE2gPbAwYE2QPaAwUE2APZAwQE1wPYAwME1gPXAwIErwOtA+UDsQOvA+cDswOxA+kDtgOzA+wDuAO2A+4DugO4A/ADvAO6A/IDvgO8A/QDwAO+A/YDwQPAA/gDwwPBA/oDwgPDA/sDvwPCA/kDvQO/A/cDuwO9A/UDuQO7A/MDtwO5A/EDtQO3A+8DtAO1A+0DsgO0A+sDsAOyA+oDrgOwA+gDrAOuA+YDqwOsA+QDqgOrA+MDqQOqA+IDqAOpA+EDpwOoA+ADpgOnA98DpQOmA94DpAOlA90DowOkA9wDogOjA9sDgAN+A60DggOAA68DhAOCA7EDhwOEA7MDiQOHA7YDiwOJA7gDjQOLA7oDjwONA7wDkQOPA74DkgORA8ADlAOSA8EDkwOUA8MDkAOTA8IDjgOQA78DjAOOA70DigOMA7sDiAOKA7kDhgOIA7cDhQOGA7UDgwOFA7QDgQODA7IDfwOBA7ADfQN/A64DfAN9A6wDewN8A6sDegN7A6oDeQN6A6kDeAN5A6gDdwN4A6cDdgN3A6YDdQN2A6UDdAN1A6QDUwNRA34DVQNTA4ADVwNVA4IDWgNXA4QDXANaA4cDXgNcA4kDYANeA4sDYgNgA40DYwNiA48DZQNjA5EDZwNlA5IDZgNnA5QDZANmA5MDYQNkA5ADXwNhA44DXQNfA4wDWwNdA4oDWQNbA4gDWANZA4YDVgNYA4UDVANWA4MDUgNUA4EDUANSA38DTwNQA30DTgNPA3wDTQNOA3sDTANNA3oDSwNMA3kDSgNLA3gDSQNKA3cDSANJA3YDRwNIA3UDJAMiA1EDJgMkA1MDKAMmA1UDKwMoA1cDLQMrA1oDLgMtA1wDMAMuA14DMgMwA2ADNAMyA2IDNgM0A2MDOAM2A2UDNwM4A2cDNQM3A2YDMwM1A2QDMQMzA2EDLwMxA18DLAMvA10DKgMsA1sDKQMqA1kDJwMpA1gDJQMnA1YDIwMlA1QDIQMjA1IDIAMhA1ADHwMgA08DHgMfA04DHQMeA00DHAMdA0wDGwMcA0sDGgMbA0oDGQMaA0kDGAMZA0gD+AL2AiID+gL4AiQD/AL6AiYD/gL8AigDAAP+AisDAgMAAy0DBAMCAy4DBgMEAzADCAMGAzIDCgMIAzQDDAMKAzYDCwMMAzgDCQMLAzcDBwMJAzUDBQMHAzMDAwMFAzEDAQMDAy8D/wIBAywD/QL/AioD+wL9AikD+QL7AicD9wL5AiUD9QL3AiMD9AL1AiED8wL0AiAD8gLzAh8D8QLyAh4D8ALxAh0D7wLwAhwD7gLvAhsD7QLuAhoD7ALtAhkDyQLLAgwDyALJAgsDxwLIAgkDxgLHAgcDxQLGAgUDxALFAgMDwwLEAgEDwgLDAv8CwQLCAv0CwALBAvsCvwLAAvkCvgK/AvcCvQK+AvUCvAK9AvQCuwK8AvMCugK7AvICuQK6AvECuAK5AvACtwK4Au8CtgK3Au4CtQK2Au0CogKjAscCoQKiAsYCoAKhAsUCnwKgAsQCngKfAsMCnQKeAsICnAKdAsECmwKcAsACmgKbAr8CmQKaAr4CmAKZAr0ClwKYArwClgKXArsClQKWAroClAKVArkCkwKUArgCkgKTArcCkQKSArYCggKDAqICgQKCAqECgAKBAqACfwKAAp8CfgJ/Ap4CfQJ+Ap0CfAJ9ApwCewJ8ApsCegJ7ApoCeQJ6ApkCeAJ5ApgCdwJ4ApcCdgJ3ApYCdQJ2ApUCdAJ1ApQCcwJ0ApMCcgJzApICWAJZAoICVwJYAoECVgJXAoACVQJWAn8CVAJVAn4CUwJUAn0CUgJTAnwCUQJSAnsCUAJRAnoCTwJQAnkCTgJPAngCTQJOAncCTAJNAnYCSwJMAnUCSgJLAnQCSQJKAnMCSAJJAnICPAI9AlkCOwI8AlgCOgI7AlcCOQI6AlYCOAI5AlUCNwI4AlQCNgI3AlMCNQI2AlICNAI1AlECMwI0AlACMgIzAk8CMQIyAk4CMAIxAk0CLwIwAkwCLgIvAksCLQIuAkoCLAItAkkCKwIsAkgCKgIrAkcCKQIqAkYCIAIhAjwCHwIgAjsCHgIfAjoCHQIeAjkCHAIdAjgCGwIcAjcCGgIbAjYCGQIaAjUCGAIZAjQCFwIYAjMCFgIXAjICFQIWAjECFAIVAjACEwIUAi8CEgITAi4CEQISAi0CEAIRAiwCDwIQAisCDgIPAioCBQIGAiECBAIFAiACAwIEAh8CAgIDAh4CAQICAh0CAAIBAhwC/wEAAhsC/gH/ARoC/QH+ARkC/AH9ARgC+wH8ARcC+gH7ARYC+QH6ARUC+AH5ARQC9wH4ARMC9gH3ARIC9QH2AREC9AH1ARAC8wH0AQ8C6gHrAQYC6QHqAQUC6AHpAQQC5wHoAQMC5gHnAQIC5QHmAQEC5AHlAQAC4wHkAf8B4gHjAf4B4QHiAf0B4AHhAfwB3wHgAfsB3gHfAfoB3QHeAfkB3AHdAfgB2wHcAfcB2gHbAfYB2QHaAfUB2AHZAfQBzwHQAesBzgHPAeoBzQHOAekBzAHNAegBywHMAecBygHLAeYByQHKAeUByAHJAeQBxwHIAeMBxgHHAeIBxQHGAeEBxAHFAeABwwHEAd8BwgHDAd4BwQHCAd0BwAHBAdwBvwHAAdsBvgG/AdoBvQG+AdkBsQGyAdABsAGxAc8BrwGwAc4BrgGvAc0BrQGuAcwBrAGtAcsBqwGsAcoBqgGrAckBqQGqAcgBqAGpAccBpwGoAcYBpgGnAcUBpQGmAcQBpAGlAcMBowGkAcIBogGjAcEBoQGiAcABoAGhAb8BnwGgAb4BkwGUAbMBkgGTAbIBkQGSAbEBkAGRAbABjwGQAa8BjgGPAa4BjQGOAa0BjAGNAawBiwGMAasBigGLAaoBiQGKAakBiAGJAagBhwGIAacBhgGHAaYBhQGGAaUBhAGFAaQBgwGEAaMBggGDAaIBgQGCAaEBgAGBAaABdAF1AZUBcwF0AZQBcgFzAZMBcQFyAZIBcAFxAZEBbwFwAZABbgFvAY8BbQFuAY4BbAFtAY0BawFsAYwBagFrAYsBaQFqAYoBaAFpAYkBZwFoAYgBZgFnAYcBZQFmAYYBZAFlAYUBYwFkAYQBYgFjAYMBYQFiAYIBYAFhAYEBSwFMAXYBSgFLAXUBSQFKAXQBSAFJAXMBRwFIAXIBRgFHAXEBRQFGAXABRAFFAW8BQwFEAW4BQgFDAW0BQQFCAWwBQAFBAWsBPwFAAWoBPgE/AWkBPQE+AWgBPAE9AWcBOwE8AWYBOgE7AWUBOQE6AWQBOAE5AWMBNwE4AWIBNgE3AWEBHAEaAU8BGwEcAVEBGQEbAVABFwEZAU0BFQEXAUwBEwEVAUsBEQETAUoBDwERAUkBDQEPAUgBCwENAUcBCgELAUYBCAEKAUUBBQEIAUQBBAEFAUMBAwEEAUIBAgEDAUEBAQECAUABAAEBAT8B/wAAAT4B/gD/AD0B/QD+ADwB/AD9ADsB+wD8ADoB+gD7ADkB+QD6ADgB+AD5ADcB3gDcAAkB4ADeAAwB4gDgAA4B5ADiABAB5gDkABIB6QDmABQB6wDpABYB7QDrABgB7wDtABoB7gDvABwB7ADuABsB6gDsABkB6ADqABcB5wDoABUB5QDnABMB4wDlABEB4QDjAA8B3wDhAA0B3QDfAAsB2gDdAAoB2QDaAAgB2ADZAAUB1wDYAAQB1gDXAAMB1QDWAAIB1ADVAAEB0wDUAAAB0gDTAP8A0QDSAP4A0ADRAP0AzwDQAPwAzgDPAPsAzQDOAPoAzADNAPkAtgC0AOQAuAC2AOYAuwC4AOkAvQC7AOsAvwC9AO0AvgC/AO8AvAC+AO4AugC8AOwAuQC6AOoAtwC5AOgAtQC3AOcAsgC1AOUAsQCyAOMAsACxAOEArwCwAN8ArgCvAN0ArQCuANoArACtANkAqwCsANgAqgCrANcAqQCqANYAqACpANUApwCoANQApgCnANMApQCmANIApAClANEAowCkANAAogCjAM8AoQCiAM4AoAChAM0AkwCQALsAlQCTAL0AlACVAL8AkgCUAL4AkQCSALwAjgCRALoAjQCOALkAjACNALcAiwCMALUAigCLALIAiQCKALEAiACJALAAhwCIAK8AhgCHAK4AhQCGAK0AhACFAKwAgwCEAKsAggCDAKoAgQCCAKkAgACBAKgAfwCAAKcAfgB/AKYAfQB+AKUAfAB9AKQAewB8AKMAegB7AKIAeQB6AKEAbABuAJQAawBsAJIAagBrAJEAaQBqAI4AaABpAI0AZwBoAIwAZgBnAIsAZQBmAIoAZABlAIkAYwBkAIgAYgBjAIcAYQBiAIYAYABhAIUAXwBgAIQAXgBfAIMAXQBeAIIAXABdAIEAWwBcAIAAWgBbAH8AWQBaAH4AWABZAH0AVwBYAHwAVgBXAHsAVQBWAHoARABFAGgAQwBEAGcAQgBDAGYAQQBCAGUAQABBAGQAPwBAAGMAPgA/AGIAPQA+AGEAPAA9AGAAOwA8AF8AOgA7AF4AOQA6AF0AOAA5AFwANwA4AFsANgA3AFoANQA2AFkANAA1AFgAMwA0AFcAMgAzAFYAsQyADK8MswyCDLEMtQyEDLMMtwyGDLUMuQyIDLcMuwyKDLkMvQyMDLsMvwyODL0MwQyQDL8MwwySDMEMxgyVDMMMxwyWDMYMxQyUDMcMxAyTDMUMwgyRDMQMwAyPDMIMvgyNDMAMvAyLDL4MugyJDLwMuAyHDLoMtgyFDLgMtAyDDLYMsgyBDLQMsAx/DLIMrgx9DLAMrQx8DK4MrAx7DK0Mqwx6DKwMqgx5DKsMqQx4DKoMgAxRDH4MggxTDIAMhAxVDIIMhgxXDIQMiAxYDIYMigxaDIgMjAxcDIoMjgxeDIwMkAxgDI4MkgxjDJAMlQxlDJIMlgxmDJUMlAxkDJYMkwxiDJQMkQxhDJMMjwxfDJEMjQxdDI8MiwxbDI0MiQxZDIsMhwxWDIkMhQxUDIcMgwxSDIUMgQxQDIMMfwxODIEMfQxNDH8MfAxMDH0MewxLDHwMegxKDHsMeQxJDHoMeAxIDHkMdwxHDHgMdgxGDHcMdQxFDHYMUQwhDE8MUwwjDFEMVQwlDFMMVwwnDFUMWAwpDFcMWgwqDFgMXAwsDFoMXgwuDFwMYAwwDF4MYwwzDGAMZQw1DGMMZgw2DGUMZAw0DGYMYgwyDGQMYQwxDGIMXwwvDGEMXQwtDF8MWwwrDF0MWQwoDFsMVgwmDFkMVAwkDFYMUgwiDFQMUAwgDFIMTgweDFAMTQwdDE4MTAwcDE0MSwwbDEwMSgwaDEsMSQwZDEoMSAwYDEkMRwwXDEgMRgwWDEcMRQwVDEYMRAwUDEUMIQzxCx8MIwzzCyEMJQz1CyMMJwz3CyUMKQz5CycMKgz7CykMLAz8CyoMLgz+CywMMAwBDC4MMwwDDDAMNQwFDDMMNgwGDDUMNAwEDDYMMgwCDDQMMQwADDIMLwz/CzEMLQz9Cy8MKwz6Cy0MKAz4CysMJgz2CygMJAz0CyYMIgzyCyQMIAzvCyIMHgzuCyAMHQztCx4MHAzsCx0MGwzrCxwMGgzqCxsMGQzpCxoMGAzoCxkMFwznCxgMFgzmCxcMFQzlCxYMFAzkCxUM8QvBC/AL8wvDC/EL9QvEC/ML9wvGC/UL+QvIC/cL+wvKC/kL/AvMC/sL/gvOC/wLAQzQC/4LAwzSCwEMBQzUCwMMBgzVCwUMBAzTCwYMAgzRCwQMAAzPCwIM/wvNCwAM/QvLC/8L+gvJC/0L+AvHC/oL9gvFC/gL9AvCC/YL8gvAC/QL7wu+C/IL7gu9C+8L7Qu8C+4L7Au7C+0L6wu6C+wL6gu5C+sL6Qu4C+oL6Au3C+kL5wu2C+gL5gu1C+cL5Qu0C+YL5AuzC+UL4wuyC+QLwQuQC78LwwuSC8ELxAuUC8MLxguVC8QLyAuXC8YLyguZC8gLzAubC8oLzgudC8wL0AufC84L0guhC9AL1AujC9IL1QukC9QL0wuiC9UL0QugC9MLzwueC9ELzQucC88LywuaC80LyQuYC8sLxwuWC8kLxQuTC8cLwguRC8ULwAuPC8ILvguNC8ALvQuMC74LvAuLC70LuwuKC7wLuguJC7sLuQuIC7oLuAuHC7kLtwuGC7gLtguFC7cLtQuEC7YLtAuDC7ULswuCC7QLsguBC7MLkAtfC44LkgthC5ALlAtjC5ILlQtkC5QLlwtmC5ULmQtoC5cLmwtqC5kLnQtsC5sLnwtuC50LoQtwC58LowtyC6ELpAtzC6MLogtxC6QLoAtvC6ILngttC6ALnAtrC54LmgtpC5wLmAtnC5oLlgtlC5gLkwtiC5YLkQtgC5MLjwtdC5ELjQtcC48LjAtbC40LiwtaC4wLigtZC4sLiQtYC4oLiAtXC4kLhwtWC4gLhgtVC4cLhQtUC4YLhAtTC4ULgwtSC4QLggtRC4MLgQtQC4ILXwsvC14LYQswC18LYwsyC2ELZAs0C2MLZgs1C2QLaAs3C2YLags5C2gLbAs7C2oLbgs9C2wLcAs/C24LcgtBC3ALcwtCC3ILcQtAC3MLbws+C3ELbQs8C28Laws6C20LaQs4C2sLZws2C2kLZQszC2cLYgsxC2ULYAsuC2ILXQssC2ALXAsrC10LWwsqC1wLWgspC1sLWQsoC1oLWAsnC1kLVwsmC1gLVgslC1cLVQskC1YLVAsjC1ULUwsiC1QLUgshC1MLUQsgC1ILUAsfC1ELLwv+Ci0LMAv/Ci8LMgsBCzALNAsDCzILNQsECzQLNwsGCzULOQsICzcLOwsKCzkLPQsMCzsLPwsOCz0LQQsQCz8LQgsRC0ELQAsPC0ILPgsNC0ALPAsLCz4LOgsJCzwLOAsHCzoLNgsFCzgLMwsCCzYLMQsACzMLLgv9CjELLAv7Ci4LKwv6CiwLKgv5CisLKQv4CioLKAv3CikLJwv2CigLJgv1CicLJQv0CiYLJAvzCiULIwvyCiQLIgvxCiMLIQvwCiILIAvvCiELHwvuCiAL/grNCvwK/wrPCv4KAQvQCv8KAwvSCgELBAvUCgMLBgvVCgQLCAvXCgYLCgvZCggLDAvbCgoLDgvdCgwLEAvfCg4LEQvgChALDwveChELDQvcCg8LCwvaCg0LCQvYCgsLBwvWCgkLBQvTCgcLAgvRCgULAAvOCgIL/QrMCgAL+wrKCv0K+grJCvsK+QrICvoK+ArHCvkK9wrGCvgK9grFCvcK9QrECvYK9ArDCvUK8wrCCvQK8grBCvMK8QrACvIK8Aq/CvEK7wq+CvAK7gq9Cu8KzQqcCssKzwqeCs0K0AqgCs8K0gqhCtAK1AqjCtIK1QqkCtQK1wqmCtUK2QqoCtcK2wqqCtkK3QqsCtsK3wquCt0K4AqvCt8K3gqtCuAK3AqrCt4K2gqpCtwK2AqnCtoK1gqlCtgK0wqiCtYK0QqfCtMKzgqdCtEKzAqaCs4KygqZCswKyQqYCsoKyAqXCskKxwqWCsgKxgqVCscKxQqUCsYKxAqTCsUKwwqSCsQKwgqRCsMKwQqQCsIKwAqPCsEKvwqOCsAKvgqNCr8KvQqMCr4KnAp0CpsKngp1CpwKoAp3Cp4KoQp4CqAKowp6CqEKpAp8CqMKpgp9CqQKqAp/CqYKqgqBCqgKrAqDCqoKrgqFCqwKrwqGCq4KrQqECq8KqwqCCq0KqQqACqsKpwp+CqkKpQp7CqcKogp5CqUKnwp2CqIKnQpzCp8KmgpxCp0KmQpwCpoKmApvCpkKlwpuCpgKlgptCpcKlQpsCpYKlAprCpUKkwpqCpQKkgppCpMKkQpoCpIKkApnCpEKjwpmCpAKjgplCo8KjQpkCo4KjApjCo0KdApLCnIKdQpMCnQKdwpOCnUKeApPCncKegpRCngKfApTCnoKfQpVCnwKfwpXCn0KgQpZCn8KgwpbCoEKhQpcCoMKhgpdCoUKhApaCoYKggpYCoQKgApWCoIKfgpUCoAKewpSCn4KeQpQCnsKdgpNCnkKcwpKCnYKcQpICnMKcApHCnEKbwpGCnAKbgpFCm8KbQpECm4KbApDCm0KawpCCmwKagpBCmsKaQpACmoKaAo/CmkKZwo+CmgKZgo9CmcKZQo8CmYKZAo7CmUKYwo6CmQKSwoiCkkKTAojCksKTgolCkwKTwonCk4KUQooCk8KUwoqClEKVQosClMKVwouClUKWQowClcKWwoyClkKXAo0ClsKXQozClwKWgoxCl0KWAovCloKVgotClgKVAorClYKUgopClQKUAomClIKTQokClAKSgohCk0KSAofCkoKRwoeCkgKRgodCkcKRQocCkYKRAobCkUKQwoaCkQKQgoZCkMKQQoYCkIKQAoXCkEKPwoWCkAKPgoVCj8KPQoUCj4KPAoTCj0KOwoSCjwKOgoRCjsKIgr5CSAKIwr7CSIKJQr8CSMKJwr+CSUKKAr/CScKKgoBCigKLAoDCioKLgoFCiwKMAoHCi4KMgoJCjAKNAoLCjIKMwoKCjQKMQoICjMKLwoGCjEKLQoECi8KKwoCCi0KKQoACisKJgr9CSkKJAr6CSYKIQr4CSQKHwr2CSEKHgr1CR8KHQr0CR4KHArzCR0KGwryCRwKGgrxCRsKGQrwCRoKGArvCRkKFwruCRgKFgrtCRcKFQrsCRYKFArrCRUKEwrqCRQKEgrpCRMKEQroCRIK+QnQCfcJ+wnSCfkJ/AnTCfsJ/gnVCfwJ/wnXCf4JAQrYCf8JAwraCQEKBQrcCQMKBwreCQUKCQrgCQcKCwriCQkKCgrhCQsKCArfCQoKBgrdCQgKBArbCQYKAgrZCQQKAArWCQIK/QnUCQAK+gnRCf0J+AnOCfoJ9gnNCfgJ9QnMCfYJ9AnLCfUJ8wnKCfQJ8gnJCfMJ8QnICfIJ8AnHCfEJ7wnGCfAJ7gnFCe8J7QnECe4J7AnDCe0J6wnCCewJ6gnBCesJ6QnACeoJ6Am/CekJ3wmfCeEJ3QmeCd8J2wmdCd0J2QmcCdsJ1gmbCdkJ1AmaCdYJ0QmZCdQJzgmYCdEJzQmXCc4JzAmWCc0JywmVCcwJygmUCcsJyQmTCcoJyAmSCckJxwmRCcgJxgmQCccJxQmPCcYJxAmOCcUJwwmNCcQJwgmMCcMJwQmLCcIJwAmKCcEJvwmJCcAJnQl/CZ4JnAl+CZ0Jmwl9CZwJmgl8CZsJmQl7CZoJmAl6CZkJlwl5CZgJlgl4CZcJlQl3CZYJlAl2CZUJkwl1CZQJkgl0CZMJkQlzCZIJkAlyCZEJjwlxCZAJjglwCY8JjQlvCY4JjAluCY0JiwltCYwJiglsCYsJiQlrCYoJfgljCX8JfQliCX4JfAlhCX0JewlgCXwJeglfCXsJeQleCXoJeAldCXkJdwlcCXgJdglbCXcJdQlaCXYJdAlZCXUJcwlYCXQJcglXCXMJcQlWCXIJcAlVCXEJbwlUCXAJbglTCW8JbQlSCW4JbAlRCW0JawlQCWwJYglICWMJYQlHCWIJYAlGCWEJXwlFCWAJXglECV8JXQlDCV4JXAlCCV0JWwlBCVwJWglACVsJWQk/CVoJWAk+CVkJVwk9CVgJVgk8CVcJVQk7CVYJVAk6CVUJUwk5CVQJUgk4CVMJUQk3CVIJUAk2CVEJRwktCUgJRgksCUcJRQkrCUYJRAkqCUUJQwkpCUQJQgkoCUMJQQknCUIJQAkmCUEJPwklCUAJPgkkCT8JPQkjCT4JPAkiCT0JOwkhCTwJOgkgCTsJOQkfCToJOAkeCTkJNwkdCTgJNgkcCTcJLQkTCS4JLAkSCS0JKwkRCSwJKgkQCSsJKQkPCSoJKAkOCSkJJwkNCSgJJgkMCScJJQkLCSYJJAkKCSUJIwkJCSQJIgkICSMJIQkHCSIJIAkGCSEJHwkFCSAJHgkECR8JHQkDCR4JHAkCCR0JEwn5CBQJEgn4CBMJEQn3CBIJEAn2CBEJDwn1CBAJDgn0CA8JDQnzCA4JDAnyCA0JCwnxCAwJCgnwCAsJCQnvCAoJCAnuCAkJBwntCAgJBgnsCAcJBQnrCAYJBAnqCAUJAwnpCAQJAgnoCAMJ+QjfCPoI+AjeCPkI9wjdCPgI9gjcCPcI9QjbCPYI9AjaCPUI8wjZCPQI8gjYCPMI8QjXCPII8AjWCPEI7wjVCPAI7gjUCO8I7QjTCO4I7AjSCO0I6wjRCOwI6gjQCOsI6QjPCOoI6AjOCOkI3wjCCOAI3gjBCN8I3QjACN4I3Ai/CN0I2wi+CNwI2gi9CNsI2Qi8CNoI2Ai7CNkI1wi6CNgI1gi5CNcI1Qi4CNYI1Ai3CNUI0wi2CNQI0gi1CNMI0Qi0CNII0AizCNEIzwiyCNAIzgixCM8IwwilCMQIwgikCMMIwQijCMIIwAiiCMEIvwihCMAIvgigCL8IvQifCL4IvAieCL0IuwidCLwIugicCLsIuQibCLoIuAiaCLkItwiZCLgItgiYCLcItQiXCLYItAiWCLUIswiVCLQIsgiUCLMIsQiTCLIIpgiHCKcIpQiGCKYIpAiFCKUIowiECKQIogiDCKMIoQiCCKIIoAiBCKEInwiACKAIngh/CJ8InQh+CJ4InAh9CJ0Imwh8CJwImgh7CJsImQh6CJoImAh5CJkIlwh4CJgIlgh3CJcIlQh2CJYIlAh1CJUIkwh0CJQIiAhXCIkIhwhWCIgIhghVCIcIhQhUCIYIhAhTCIUIgwhSCIQIgghRCIMIgQhQCIIIgAhPCIEIfwhOCIAIfghNCH8IfQhMCH4IfAhLCH0IewhKCHwIeghJCHsIeQhICHoIeAhHCHkIdwhGCHgIWggdCFwIWQgaCFoIWAgYCFkIVwgWCFgIVggUCFcIVQgSCFYIVAgQCFUIUwgOCFQIUggMCFMIUQgKCFIIUAgJCFEITwgICFAITggHCE8ITQgGCE4ITAgFCE0ISwgECEwISggDCEsISQgCCEoIDQjfBwsIDwjhBw0IEQjjBw8IEwjlBxEIFQjnBxMIFwjpBxUIGQjrBxcIGwjtBxkIHAjvBxsIHgjxBxwIHwjwBx4IHQjuBx8IGgjsBx0IGAjqBxoIFgjoBxgIFAjmBxYIEgjkBxQIEAjiBxIIDgjgBxAIDAjeBw4ICgjdBwwICQjbBwoICAjaBwkIBwjZBwgIBgjYBwcIBQjXBwYIBAjWBwUIAwjVBwQI3wewB9wH4QezB98H4we1B+EH5Qe3B+MH5we5B+UH6Qe7B+cH6we9B+kH7Qe/B+sH7wfBB+0H8QfDB+8H8AfCB/EH7gfAB/AH7Ae+B+4H6ge8B+wH6Ae6B+oH5ge4B+gH5Ae2B+YH4ge0B+QH4AeyB+IH3gexB+AH3QevB94H2wetB90H2gesB9sH2QerB9oH2AeqB9kH1wepB9gH1geoB9cHsAeEB64HsweGB7AHtQeJB7MHtweLB7UHuQeNB7cHuwePB7kHvQeRB7sHvweTB70HwQeVB78HwweXB8EHwgeWB8MHwAeUB8IHvgeSB8AHvAeQB74HugeOB7wHuAeMB7oHtgeKB7gHtAeIB7YHsgeHB7QHsQeFB7IHrweDB7EHrQeCB68HrAeAB60Hqwd/B6wHqgd+B6sHqQd9B6oHqAd8B6kHhAdVB4EHhgdYB4QHiQdbB4YHiwddB4kHjQdfB4sHjwdhB40HkQdjB48HkwdlB5EHlQdnB5MHlwdpB5UHlgdoB5cHlAdmB5YHkgdkB5QHkAdiB5IHjgdgB5AHjAdeB44HigdcB4wHiAdaB4oHhwdZB4gHhQdXB4cHgwdWB4UHggdUB4MHgAdSB4IHfwdRB4AHfgdQB38HfQdPB34HVQcpB1MHWAcsB1UHWwcvB1gHXQcxB1sHXwczB10HYQc1B18HYwc3B2EHZQc5B2MHZwc7B2UHaQc9B2cHaAc8B2kHZgc6B2gHZAc4B2YHYgc2B2QHYAc0B2IHXgcyB2AHXAcwB14HWgcuB1wHWQctB1oHVwcrB1kHVgcqB1cHVAcoB1YHUgcnB1QHUQclB1IHUAckB1EHTwcjB1AHKQf8BiYHLAf/BikHLwcCBywHMQcEBy8HMwcGBzEHNQcIBzMHNwcKBzUHOQcMBzcHOwcOBzkHPQcQBzsHPAcPBz0HOgcNBzwHOAcLBzoHNgcJBzgHNAcHBzYHMgcFBzQHMAcDBzIHLgcBBzAHLQcABy4HKwf+Bi0HKgf9BisHKAf7BioHJwf6BigHJQf4BicHJAf3BiUHIwf2BiQHIgf1BiMH/AbNBvkG/wbQBvwGAgfTBv8GBAfVBgIHBgfYBgQHCAfZBgYHCgfbBggHDAfdBgoHDgffBgwHEAfhBg4HDwfgBhAHDQfeBg8HCwfcBg0HCQfaBgsHBwfXBgkHBQfWBgcHAwfUBgUHAQfSBgMHAAfRBgEH/gbPBgAH/QbOBv4G+wbMBv0G+gbLBvsG+AbJBvoG9wbIBvgG9QbEBvYG9AbDBvUGzQaaBsoG0AadBs0G0wagBtAG1QaiBtMG2AalBtUG2QamBtgG2waoBtkG3QaqBtsG3wasBt0G4QauBt8G4AatBuEG3garBuAG3AapBt4G2ganBtwG1wakBtoG1gajBtcG1AahBtYG0gafBtQG0QaeBtIGzwacBtEGzgabBs8GzAaZBs4GywaYBswGyQaWBssGyAaVBskGwgaPBsMGmgZeBpcGnQZhBpoGoAZkBp0GogZmBqAGpQZpBqIGpgZqBqUGqAZsBqYGqgZuBqgGrAZwBqoGrgZyBqwGrQZxBq4GqwZvBq0GqQZtBqsGpwZrBqkGpAZoBqcGowZnBqQGoQZlBqMGnwZjBqEGngZiBp8GnAZgBp4GmwZfBpwGmQZdBpsGmAZcBpkGlgZaBpgGjgZSBo8GXgYmBlsGYQYpBl4GZAYsBmEGZgYuBmQGaQYxBmYGagYyBmkGbAY0BmoGbgY2BmwGcAY4Bm4GcgY6BnAGcQY5BnIGbwY3BnEGbQY1Bm8GawYzBm0GaAYwBmsGZwYvBmgGZQYtBmcGYwYrBmUGYgYqBmMGYAYoBmIGXwYnBmAGXQYlBl8GXAYkBl0GWgYiBlwGUQYZBlIGSQYTBkoGJgb3BSMGKQb6BSYGLAb9BSkGLgb/BSwGMQYBBi4GMgYDBjEGNAYFBjIGNgYHBjQGOAYJBjYGOgYLBjgGOQYKBjoGNwYIBjkGNQYGBjcGMwYEBjUGMAYCBjMGLwYABjAGLQb+BS8GKwb8BS0GKgb7BSsGKAb5BSoGJwb4BSgGJQb2BScGJAb1BSUGIgbzBSQGGAbpBRkGFwboBRgGFgbnBRcGFQbmBRYGFAblBRUGEwbkBRQG9wXIBfQF+gXLBfcF/QXOBfoF/wXQBf0FAQbSBf8FAwbUBQEGBQbWBQMGBwbYBQUGCQbaBQcGCwbcBQkGCgbbBQsGCAbZBQoGBgbXBQgGBAbVBQYGAgbTBQQGAAbRBQIG/gXPBQAG/AXNBf4F+wXMBfwF+QXKBfsF+AXJBfkF9gXHBfgF9QXGBfYF8wXEBfUF6AW5BekF5wW4BegF5gW3BecF5QW2BeYF5AW1BeUFyAWZBcUFywWcBcgFzgWfBcsF0AWhBc4F0gWjBdAF1AWlBdIF1gWnBdQF2AWpBdYF2gWrBdgF3AWtBdoF2wWsBdwF2QWqBdsF1wWoBdkF1QWmBdcF0wWkBdUF0QWiBdMFzwWgBdEFzQWeBc8FzAWdBc0FygWbBcwFyQWaBcoFxwWYBckFxgWXBccFxAWVBcYFuQWKBboFuAWJBbkFtwWIBbgFtgWHBbcFtQWGBbYFmQVqBZYFnAVtBZkFnwVwBZwFoQVyBZ8FowV0BaEFpQV2BaMFpwV4BaUFqQV6BacFqwV8BakFrQV+BasFrAV9Ba0FqgV7BawFqAV5BaoFpgV3BagFpAV1BaYFogVzBaQFoAVxBaIFngVvBaAFnQVuBZ4FmwVsBZ0FmgVrBZsFmAVpBZoFlwVoBZgFlQVmBZcFigVbBYsFiQVaBYoFiAVZBYkFhwVYBYgFhgVXBYcFagU7BWcFbQU+BWoFcAVABW0FcgVDBXAFdAVFBXIFdgVHBXQFeAVJBXYFegVLBXgFfAVNBXoFfgVPBXwFfQVOBX4FewVMBX0FeQVKBXsFdwVIBXkFdQVGBXcFcwVEBXUFcQVCBXMFbwVBBXEFbgU/BW8FbAU9BW4FawU8BWwFaQU6BWsFaAU5BWkFZgU3BWgFWwUsBVwFWgUrBVsFWQUqBVoFWAUpBVkFVwUoBVgFOwUMBTgFPgUPBTsFQAURBT4FQwUUBUAFRQUWBUMFRwUYBUUFSQUaBUcFSwUcBUkFTQUeBUsFTwUgBU0FTgUfBU8FTAUdBU4FSgUbBUwFSAUZBUoFRgUXBUgFRAUVBUYFQgUTBUQFQQUSBUIFPwUQBUEFPQUOBT8FPAUNBT0FOgULBTwFOQUKBToFNwUIBTkFLAX9BC0FKwX8BCwFKgX7BCsFKQX6BCoFKAX5BCkFDAXaBAkFDwXdBAwFEQXfBA8FFAXiBBEFFgXkBBQFGAXmBBYFGgXoBBgFHAXqBBoFHgXsBBwFIAXuBB4FHwXtBCAFHQXrBB8FGwXpBB0FGQXnBBsFFwXlBBkFFQXjBBcFEwXhBBUFEgXgBBMFEAXeBBIFDgXcBBAFDQXbBA4FCwXZBA0FCgXYBAsF/QTLBP4E/ATKBP0E+wTJBPwE+gTIBPsE+QTHBPoE2gSpBNcE3QSrBNoE3wSuBN0E4gSxBN8E5ASzBOIE5gS1BOQE6AS3BOYE6gS5BOgE7AS7BOoE7gS9BOwE7QS8BO4E6wS6BO0E6QS4BOsE5wS2BOkE5QS0BOcE4wSyBOUE4QSwBOME4ASvBOEE3gStBOAE3ASsBN4E2wSqBNwE2QSoBNsEzASbBM0EywSaBMwEygSZBMsEyQSYBMoEyASXBMkExwSWBMgEqQR4BKUEqwR6BKkErgR9BKsEsQR/BK4EswSCBLEEtQSEBLMEtwSFBLUEuQSHBLcEuwSJBLkEvQSLBLsEvASMBL0EugSKBLwEuASIBLoEtgSGBLgEtASDBLYEsgSBBLQEsASABLIErwR+BLAErQR8BK8ErAR7BK0EqgR5BKwEqAR3BKoEmwRqBJwEmgRpBJsEmQRoBJoEmARnBJkElwRmBJgElgRlBJcEeAQ9BHQEegQ/BHgEfQRCBHoEfwREBH0EggRGBH8EhARIBIIEhQRKBIQEhwRMBIUEiQROBIcEiwRQBIkEjARRBIsEigRPBIwEiARNBIoEhgRLBIgEgwRJBIYEgQRHBIMEgARFBIEEfgRDBIAEfARBBH4EewRABHwEeQQ+BHsEdwQ8BHkEawQyBGwEagQxBGsEaQQwBGoEaAQvBGkEZwQuBGgEZgQtBGcEZQQsBGYEPQQSBDoEPwQUBD0EQgQXBD8ERAQZBEIERgQbBEQESAQdBEYESgQfBEgETAQhBEoETgQjBEwEUAQlBE4EUQQmBFAETwQkBFEETQQiBE8ESwQgBE0ESQQeBEsERwQcBEkERQQaBEcEQwQYBEUEQQQWBEMEQAQVBEEEPgQTBEAEPAQRBD4EOwQPBDwEOQQOBDsEOAQNBDkENwQMBDgENgQLBDcENQQKBDYENAQJBDUEMwQIBDQEMgQHBDMEMQQGBDIEMAQFBDEELwQEBDAELgQDBC8ELQQCBC4ELAQBBC0EEgTnAxAEFATpAxIEFwTsAxQEGQTuAxcEGwTwAxkEHQTyAxsEHwT0Ax0EIQT2Ax8EIwT4AyEEJQT6AyMEJgT7AyUEJAT5AyYEIgT3AyQEIAT1AyIEHgTzAyAEHATxAx4EGgTvAxwEGATtAxoEFgTrAxgEFQTqAxYEEwToAxUEEQTmAxMEDwTkAxEEDgTjAw8EDQTiAw4EDAThAw0ECwTgAwwECgTfAwsECQTeAwoECATdAwkEBwTcAwgEBgTbAwcEBQTaAwYEBATZAwUEAwTYAwQEAgTXAwMEAQTWAwIE5wOvA+UD6QOxA+cD7AOzA+kD7gO2A+wD8AO4A+4D8gO6A/AD9AO8A/ID9gO+A/QD+APAA/YD+gPBA/gD+wPDA/oD+QPCA/sD9wO/A/kD9QO9A/cD8wO7A/UD8QO5A/MD7wO3A/ED7QO1A+8D6wO0A+0D6gOyA+sD6AOwA+oD5gOuA+gD5AOsA+YD4wOrA+QD4gOqA+MD4QOpA+ID4AOoA+ED3wOnA+AD3gOmA98D3QOlA94D3AOkA90D2wOjA9wD2gOiA9sDrwOAA60DsQOCA68DswOEA7EDtgOHA7MDuAOJA7YDugOLA7gDvAONA7oDvgOPA7wDwAORA74DwQOSA8ADwwOUA8EDwgOTA8MDvwOQA8IDvQOOA78DuwOMA70DuQOKA7sDtwOIA7kDtQOGA7cDtAOFA7UDsgODA7QDsAOBA7IDrgN/A7ADrAN9A64DqwN8A6wDqgN7A6sDqQN6A6oDqAN5A6kDpwN4A6gDpgN3A6cDpQN2A6YDpAN1A6UDowN0A6QDgANTA34DggNVA4ADhANXA4IDhwNaA4QDiQNcA4cDiwNeA4kDjQNgA4sDjwNiA40DkQNjA48DkgNlA5EDlANnA5IDkwNmA5QDkANkA5MDjgNhA5ADjANfA44DigNdA4wDiANbA4oDhgNZA4gDhQNYA4YDgwNWA4UDgQNUA4MDfwNSA4EDfQNQA38DfANPA30DewNOA3wDegNNA3sDeQNMA3oDeANLA3kDdwNKA3gDdgNJA3cDdQNIA3YDdANHA3UDUwMkA1EDVQMmA1MDVwMoA1UDWgMrA1cDXAMtA1oDXgMuA1wDYAMwA14DYgMyA2ADYwM0A2IDZQM2A2MDZwM4A2UDZgM3A2cDZAM1A2YDYQMzA2QDXwMxA2EDXQMvA18DWwMsA10DWQMqA1sDWAMpA1kDVgMnA1gDVAMlA1YDUgMjA1QDUAMhA1IDTwMgA1ADTgMfA08DTQMeA04DTAMdA00DSwMcA0wDSgMbA0sDSQMaA0oDSAMZA0kDRwMYA0gDJAP4AiIDJgP6AiQDKAP8AiYDKwP+AigDLQMAAysDLgMCAy0DMAMEAy4DMgMGAzADNAMIAzIDNgMKAzQDOAMMAzYDNwMLAzgDNQMJAzcDMwMHAzUDMQMFAzMDLwMDAzEDLAMBAy8DKgP/AiwDKQP9AioDJwP7AikDJQP5AicDIwP3AiUDIQP1AiMDIAP0AiEDHwPzAiADHgPyAh8DHQPxAh4DHAPwAh0DGwPvAhwDGgPuAhsDGQPtAhoDGAPsAhkDDAPLAgoDCwPJAgwDCQPIAgsDBwPHAgkDBQPGAgcDAwPFAgUDAQPEAgMD/wLDAgED/QLCAv8C+wLBAv0C+QLAAvsC9wK/AvkC9QK+AvcC9AK9AvUC8wK8AvQC8gK7AvMC8QK6AvIC8AK5AvEC7wK4AvAC7gK3Au8C7QK2Au4C7AK1Au0CxwKjAsgCxgKiAscCxQKhAsYCxAKgAsUCwwKfAsQCwgKeAsMCwQKdAsICwAKcAsECvwKbAsACvgKaAr8CvQKZAr4CvAKYAr0CuwKXArwCugKWArsCuQKVAroCuAKUArkCtwKTArgCtgKSArcCtQKRArYCogKDAqMCoQKCAqICoAKBAqECnwKAAqACngJ/Ap8CnQJ+Ap4CnAJ9Ap0CmwJ8ApwCmgJ7ApsCmQJ6ApoCmAJ5ApkClwJ4ApgClgJ3ApcClQJ2ApYClAJ1ApUCkwJ0ApQCkgJzApMCkQJyApICggJZAoMCgQJYAoICgAJXAoECfwJWAoACfgJVAn8CfQJUAn4CfAJTAn0CewJSAnwCegJRAnsCeQJQAnoCeAJPAnkCdwJOAngCdgJNAncCdQJMAnYCdAJLAnUCcwJKAnQCcgJJAnMCWAI8AlkCVwI7AlgCVgI6AlcCVQI5AlYCVAI4AlUCUwI3AlQCUgI2AlMCUQI1AlICUAI0AlECTwIzAlACTgIyAk8CTQIxAk4CTAIwAk0CSwIvAkwCSgIuAksCSQItAkoCSAIsAkkCRwIrAkgCRgIqAkcCRQIpAkYCPAIhAj0COwIgAjwCOgIfAjsCOQIeAjoCOAIdAjkCNwIcAjgCNgIbAjcCNQIaAjYCNAIZAjUCMwIYAjQCMgIXAjMCMQIWAjICMAIVAjECLwIUAjACLgITAi8CLQISAi4CLAIRAi0CKwIQAiwCKgIPAisCKQIOAioCIAIFAiECHwIEAiACHgIDAh8CHQICAh4CHAIBAh0CGwIAAhwCGgL/ARsCGQL+ARoCGAL9ARkCFwL8ARgCFgL7ARcCFQL6ARYCFAL5ARUCEwL4ARQCEgL3ARMCEQL2ARICEAL1ARECDwL0ARACDgLzAQ8CBQLqAQYCBALpAQUCAwLoAQQCAgLnAQMCAQLmAQICAALlAQEC/wHkAQAC/gHjAf8B/QHiAf4B/AHhAf0B+wHgAfwB+gHfAfsB+QHeAfoB+AHdAfkB9wHcAfgB9gHbAfcB9QHaAfYB9AHZAfUB8wHYAfQB6gHPAesB6QHOAeoB6AHNAekB5wHMAegB5gHLAecB5QHKAeYB5AHJAeUB4wHIAeQB4gHHAeMB4QHGAeIB4AHFAeEB3wHEAeAB3gHDAd8B3QHCAd4B3AHBAd0B2wHAAdwB2gG/AdsB2QG+AdoB2AG9AdkBzwGxAdABzgGwAc8BzQGvAc4BzAGuAc0BywGtAcwBygGsAcsByQGrAcoByAGqAckBxwGpAcgBxgGoAccBxQGnAcYBxAGmAcUBwwGlAcQBwgGkAcMBwQGjAcIBwAGiAcEBvwGhAcABvgGgAb8BvQGfAb4BsgGTAbMBsQGSAbIBsAGRAbEBrwGQAbABrgGPAa8BrQGOAa4BrAGNAa0BqwGMAawBqgGLAasBqQGKAaoBqAGJAakBpwGIAagBpgGHAacBpQGGAaYBpAGFAaUBowGEAaQBogGDAaMBoQGCAaIBoAGBAaEBnwGAAaABlAF0AZUBkwFzAZQBkgFyAZMBkQFxAZIBkAFwAZEBjwFvAZABjgFuAY8BjQFtAY4BjAFsAY0BiwFrAYwBigFqAYsBiQFpAYoBiAFoAYkBhwFnAYgBhgFmAYcBhQFlAYYBhAFkAYUBgwFjAYQBggFiAYMBgQFhAYIBgAFgAYEBdQFLAXYBdAFKAXUBcwFJAXQBcgFIAXMBcQFHAXIBcAFGAXEBbwFFAXABbgFEAW8BbQFDAW4BbAFCAW0BawFBAWwBagFAAWsBaQE/AWoBaAE+AWkBZwE9AWgBZgE8AWcBZQE7AWYBZAE6AWUBYwE5AWQBYgE4AWMBYQE3AWIBYAE2AWEBUQEcAU8BUAEbAVEBTQEZAVABTAEXAU0BSwEVAUwBSgETAUsBSQERAUoBSAEPAUkBRwENAUgBRgELAUcBRQEKAUYBRAEIAUUBQwEFAUQBQgEEAUMBQQEDAUIBQAECAUEBPwEBAUABPgEAAT8BPQH/AD4BPAH+AD0BOwH9ADwBOgH8ADsBOQH7ADoBOAH6ADkBNwH5ADgBNgH4ADcBCQHcAAcBDAHeAAkBDgHgAAwBEAHiAA4BEgHkABABFAHmABIBFgHpABQBGAHrABYBGgHtABgBHAHvABoBGwHuABwBGQHsABsBFwHqABkBFQHoABcBEwHnABUBEQHlABMBDwHjABEBDQHhAA8BCwHfAA0BCgHdAAsBCAHaAAoBBQHZAAgBBAHYAAUBAwHXAAQBAgHWAAMBAQHVAAIBAAHUAAEB/wDTAAAB/gDSAP8A/QDRAP4A/ADQAP0A+wDPAPwA+gDOAPsA+QDNAPoA+ADMAPkA5AC0AOIA5gC2AOQA6QC4AOYA6wC7AOkA7QC9AOsA7wC/AO0A7gC+AO8A7AC8AO4A6gC6AOwA6AC5AOoA5wC3AOgA5QC1AOcA4wCyAOUA4QCxAOMA3wCwAOEA3QCvAN8A2gCuAN0A2QCtANoA2ACsANkA1wCrANgA1gCqANcA1QCpANYA1ACoANUA0wCnANQA0gCmANMA0QClANIA0ACkANEAzwCjANAAzgCiAM8AzQChAM4AzACgAM0AuwCQALgAvQCTALsAvwCVAL0AvgCUAL8AvACSAL4AugCRALwAuQCOALoAtwCNALkAtQCMALcAsgCLALUAsQCKALIAsACJALEArwCIALAArgCHAK8ArQCGAK4ArACFAK0AqwCEAKwAqgCDAKsAqQCCAKoAqACBAKkApwCAAKgApgB/AKcApQB+AKYApAB9AKUAowB8AKQAogB7AKMAoQB6AKIAoAB5AKEAlABuAJUAkgBsAJQAkQBrAJIAjgBqAJEAjQBpAI4AjABoAI0AiwBnAIwAigBmAIsAiQBlAIoAiABkAIkAhwBjAIgAhgBiAIcAhQBhAIYAhABgAIUAgwBfAIQAggBeAIMAgQBdAIIAgABcAIEAfwBbAIAAfgBaAH8AfQBZAH4AfABYAH0AewBXAHwAegBWAHsAeQBVAHoAaABFAGkAZwBEAGgAZgBDAGcAZQBCAGYAZABBAGUAYwBAAGQAYgA/AGMAYQA+AGIAYAA9AGEAXwA8AGAAXgA7AF8AXQA6AF4AXAA5AF0AWwA4AFwAWgA3AFsAWQA2AFoAWAA1AFkAVwA0AFgAVgAzAFcAVQAyAFYA8QDyAAYBBwHcANsA8AAHAdsAxwDIANwAxQDGAN4AwQDEAOAA4gC0ALMAwADiALMAmwCcALQAlwCaALYAuACQAI8AlgC4AI8AdAB1AJAAcAByAJMAlQBuAG0AbwCVAG0AUABRAG4ATgBPAGwASgBMAGsASABJAGoAaQBFAEYARwBpAEYALQAuAEUAKgArAEQAJgAoAEMAIwAkAEIADQARAEEABwAKAEAAAwAFAD8AAQACAD4ABAAAAD0ACAAGADwACwAJADsADgAMADoAEAAPADkAEwASADgAFQAUADcAFwAWADYAGQAYADUAIQAiADQAHwAgADMABgEHAfAA8QAGAfAAyADbANwA3ADeAMYAxwDcAMYA3gDgAMQAxQDeAMQA4ADiAMAAwQDgAMAAnACzALQAtAC2AJoAmwC0AJoAtgC4AJYAlwC2AJYAdQCPAJAAkACTAHIAdACQAHIAkwCVAG8AcACTAG8AUQBtAG4AbgBsAE8AUABuAE8AbABrAEwATgBsAEwAawBqAEkASgBrAEkAagBpAEcASABqAEcALgBGAEUARQBEACsALQBFACsARABDACgAKgBEACgAQwBCACQAJgBDACQAQgBBABEAIwBCABEAQQBAAAoADQBBAAoAQAA/AAUABwBAAAUAPwA+AAIAAwA/AAIAPgA9AAAAAQA+AAAAPQA8AAYABAA9AAYAPAA7AAkACAA8AAkAOwA6AAwACwA7AAwAOgA5AA8ADgA6AA8AOQA4ABIAEAA5ABIAOAA3ABQAEwA4ABQANwA2ABYAFQA3ABYANgA1ABgAFwA2ABgANQA0ACIAGQA1ACIANAAzACAAIQA0ACAAMwAyAB4AHwAzAB4AqwmqCc8JrQmsCdAJrwmuCdIJsQmwCdMJswmyCdUJtQm0CdcJtwm2CdgJuQm4CdoJqQm6CdwJpwmoCd4JpQmmCeAJogmkCeIJ4QmfCaAJoQnhCaAJhAmFCZ8Jngl/CYAJggmeCYAJfwljCWQJZwl/CWQJYwlICUkJTAljCUkJLwkxCS4JFQkXCRQJ+wj9CPoI4QjkCOAIxQjGCMQIwwjECMkIygjDCMkIqAipCKcIpginCKoIrAimCKoIigiLCIkIiAiJCI0IjgiICI0IWwhdCFwIWghcCF4IYwhaCF4IWQhaCGUIaghZCGUIWAhZCG8IcAhYCG8IDQgLCCcIKAgNCCcIDwgNCCkIKggPCCkIEQgPCCsILAgRCCsIEwgRCC0ILggTCC0IFQgTCC8IMAgVCC8IFwgVCDEIMggXCDEIGQgXCDMINAgZCDMIGwgZCDUINggbCDUIHAgbCDcIOAgcCDcIHggcCDkIOggeCDkIHwgeCDsIPAgfCDsIzwnQCawJqwnPCawJ0AnSCa4JrQnQCa4J0gnTCbAJrwnSCbAJ0wnVCbIJsQnTCbIJ1QnXCbQJswnVCbQJ1wnYCbYJtQnXCbYJ2AnaCbgJtwnYCbgJ2gncCboJuQnaCboJ3AneCagJqQncCagJ3gngCaYJpwneCaYJ4AniCaQJpQngCaQJ4gnhCaEJogniCaEJhQmgCZ8JnwmeCYIJhAmfCYIJZwmACX8JTAlkCWMJSAkuCTEJSQlICTEJLgkUCRcJLwkuCRcJFAn6CP0IFQkUCf0I+gjgCOQI+wj6COQIxgjJCMQI4AjDCMoI4QjgCMoIqQiqCKcIxAimCKwIxQjECKwIiwiNCIkIpwiICI4IqAinCI4IXQheCFwIYwhlCFoIaghvCFkIiQhYCHAIigiJCHAIKAgpCA0IKggrCA8ILAgtCBEILggvCBMIMAgxCBUIMggzCBcINAg1CBkINgg3CBsIOAg5CBwIOgg7CB4IXAgfCDwIWwhcCDwI0gLRAvYC1ALTAvgC1gLVAvoC2ALXAvwC2gLZAv4C3ALbAgAD3gLdAgID4ALfAgQD0ALhAgYDzgLPAggDCgPLAsoCzQIKA8oCqwKsAssCpwKpAskCyAKjAqQCpQLIAqQCowKDAoQCiAKjAoQCgwJZAloCZwKDAloCPgI/Aj0CPQIhAiICJQI9AiICBwIKAgYC7AHvAesB0QHUAdABtAG1AbMBsgGzAbgBuQGyAbgBlgGXAZUBlAGVAZgBmwGUAZgBdwF4AXYBdQF2AXoBfAF1AXoBTgFSAU8BUQFPAVMBVAFRAVMBUAFRAVUBVgFQAVUBTQFQAVkBWgFNAVkBTAFNAVsBXAFMAVsBBwEGAR8BIAEHAR8BCQEHASEBIgEJASEBDAEJASMBJAEMASMBDgEMASUBJgEOASUBEAEOAScBKAEQAScBEgEQASkBKgESASkBFAESASsBLAEUASsBFgEUAS0BLgEWAS0BGAEWAS8BMAEYAS8BGgEYATEBMgEaATEB9gL4AtMC0gL2AtMC+AL6AtUC1AL4AtUC+gL8AtcC1gL6AtcC/AL+AtkC2AL8AtkC/gIAA9sC2gL+AtsCAAMCA90C3AIAA90CAgMEA98C3gICA98CBAMGA+EC4AIEA+ECBgMIA88C0AIGA88CCAMKA80CzgIIA80CrALKAssCywLJAqkCqwLLAqkCyQLIAqUCpwLJAqUCiAKkAqMCZwKEAoMCWQI9Aj8CWgJZAj8CJQI+Aj0CIQIGAgoCIgIhAgoCBgLrAe8BBwIGAu8B6wHQAdQB7AHrAdQBtQG4AbMB0AGyAbkB0QHQAbkBlwGYAZUBswGUAZsBtAGzAZsBeAF6AXYBlQF1AXwBlgGVAXwBUgFTAU8BVAFVAVEBVgFZAVABWgFbAU0BdgFMAVwBdwF2AVwBIAEhAQcBIgEjAQkBJAElAQwBJgEnAQ4BKAEpARABKgErARIBLAEtARQBLgEvARYBMAExARgBTwEaATIBTgFPATIBsQyvDNsM3QyxDNsMswyxDOAM4QyzDOAMtQyzDOMM5gy1DOMMtwy1DOgM6Qy3DOgMuQy3DOsM7gy5DOsMuwy5DO8M8Ay7DO8MvQy7DPEM8gy9DPEMvwy9DPUM9gy/DPUMwQy/DPsM/AzBDPsMwwzBDP0M/gzDDP0MxgzDDAMNBA3GDAMNxwzGDAUNBg3HDAUNxQzHDAcNxAzFDAgNCQ3EDAgNwgzEDAoNCw3CDAoNwAzCDP8MAA3ADP8MvgzADAENAg2+DAENvAy+DPcM+Ay8DPcMugy8DPkM+gy6DPkMuAy6DPMM9Ay4DPMMtgy4DOwM7Qy2DOwMtAy2DOoM5wy0DOoMsgy0DOQM5QyyDOQMsAyyDOIM3gywDOIMrgywDNwM2AyuDNwMrQyuDNYM1QytDNYMrAytDNMM0QysDNMMqwysDNAMzgyrDNAMqgyrDM0MywyqDM0MqQyqDMoMyAypDMoMyAyoDKkMdgx3DKQMowx2DKQMdQx2DKIMmAx1DKIMlwx0DHUMbQxDDEQMFAxEDD8MEwwUDD8MDwziC+MLsgvjC94LsQuyC94LgQuyC60LgAuBC60LUAuBC3wLTwtQC3wLHwtQC0sLHgsfC0sL7gofCxoL7QruChoLvQruCukKvAq9CukKjAq9CrgKiwqMCrgKYwqMCocKYgpjCocKOgpjCl4KOQo6Cl4KEQo6CjUKEAoRCjUK6AkRCgwK5wnoCQwKvwnoCeMJvgm/CeMJiQm/CaMJiAmJCaMJawmJCYEJaglrCYEJUAlrCWUJTwlQCWUJNglQCUoJNQk2CUoJHAk2CTAJGwkcCTAJAgkcCRYJAQkCCRYJ6AgCCfwI5wjoCPwIzgjoCOIIzQjOCOIIsQjOCMcIsAixCMcIkwixCKsIkgiTCKsIdAiTCIwIcwh0CIwISAZJBnwGEwZJBkMGEgYTBkMG5AUTBg8G4wXkBQ8GtQXkBd8FtAW1Bd8FhgW1BbAFhQWGBbAFVwWGBYEFVgVXBYEFKAVXBVIFJwUoBVIF+QQoBSMF+AT5BCMFxwT5BPMExgTHBPMElgTHBMMElQSWBMMEZQSWBJIEZARlBJIELARlBFoEKwQsBFoEAQQsBCgEAAQBBCgE1gMBBP0D1QPWA/0DRAJFAlsCKQJFAkACKAIpAkACDgIpAiMCDQIOAiMC8wEOAggC8gHzAQgC2AHzAe0B1wHYAe0BvQHYAdIBvAG9AdIBnwG9AbYBngGfAbYBgAGfAZkBfwGAAZkBYAGAAXkBXwFgAXkBNgFgAVcBNQE2AVcB+AA2AR4B9wD4AB4BzAD4APQAywDMAPQAoADMAMMAnwCgAMMAeQCgAJkAeAB5AJkAVQB5AHMAVABVAHMAMgBVAE0AMQAyAE0A3QzgDLEM4QzjDLMM5gzoDLUM6QzrDLcM7gzvDLkM8AzxDLsM8gz1DL0M9gz7DL8M/Az9DMEM/gwDDcMMBA0FDcYMBg0HDccMBw0IDcUMCQ0KDcQMCw3/DMIMAA0BDcAMAg33DL4M+Az5DLwM+gzzDLoM9AzsDLgM7QzqDLYM5wzkDLQM5QziDLIM3gzcDLAM2AzWDK4M1QzTDK0M0QzQDKwMzgzNDKsMywzKDKoMdwypDKgMpAx3DKgMowyiDHYMmAyXDHUMRAx1DHQMbQxEDHQMQww/DEQM4wsUDBMMDwzjCxMM4gveC+MLsQutC7ILgAt8C4ELTwtLC1ALHgsaCx8L7QrpCu4KvAq4Cr0KiwqHCowKYgpeCmMKOQo1CjoKEAoMChEK5wnjCegJvgmjCb8JiAmBCYkJagllCWsJTwlKCVAJNQkwCTYJGwkWCRwJAQn8CAIJ5wjiCOgIzQjHCM4IsAirCLEIkgiMCJMISAZDBkkGEgYPBhMG4wXfBeQFtAWwBbUFhQWBBYYFVgVSBVcFJwUjBSgF+ATzBPkExgTDBMcElQSSBJYEZARaBGUEKwQoBCwEAAT9AwEE1QPSA9YDRAJAAkUCKAIjAikCDQIIAg4C8gHtAfMB1wHSAdgBvAG2Ab0BngGZAZ8BfwF5AYABXwFXAWABNQEeATYB9wD0APgAywDDAMwAnwCZAKAAeABzAHkAVABNAFUAHgAyACcAHQAeACcAMQAsADIALAAnADIARgh3CF8IRQhGCF8IYghhCHYIZghkCHUIAghJCCAIAQgCCCAIIgghCEgIJgglCEcIPgg9CEYI1QcDCPIH1AfVB/IH9gf0BwIIqAfWB8QHpweoB8QHyAfHB9UHfAeoB5oHewd8B5oHTwd9B2sHTgdPB2sHbgdtB3wHPgchByIHEQfzBvQG4wbBBsIGsQaNBo4GegZQBlEGSwZ0BkoGSQZKBncGeQZJBncGFwYYBkIGQAYXBkIGFgYXBj0GPwYWBj0GFQYWBkEGRAYVBkEGFAYVBkUGdwh2CGEIXwh3CGEIdgh1CGQIYgh2CGQIdQh0CGcIZgh1CGcISQhICCEIIAhJCCEISAhHCCUIIghICCUIRwhGCD0IJghHCD0IRQg+CEYIAwgCCPQH8gcDCPQHAQj2BwII1gfVB8cHxAfWB8cH1AfIB9UHpweaB6gHfQd8B20Hawd9B20HewduB3wHIgdPB04HPgciB04H9AYiByEHEQf0BiEHwgb0BvMG4wbCBvMGjgbCBsEGsQaOBsEGUQaOBo0GegZRBo0GdAZ3BkoGeQZ7BkkGGAZRBlAGQgYYBlAGQAY9BhcGPwZBBhYGRAZFBhUGSgYUBkUGSwZKBkUGaAhnCHQIfAZJBnsGfQZ8BnsGdAhzCGkIaAh0CGkIfQZ+BnwGyAb3BuQGxwbIBuQG9gbEBsUG5Qb2BsUGlQbIBrQGlAaVBrQGsga1BsQGwwaPBpAGrwbDBpAGWgaWBnMGWQZaBnMGggZ4BpUGjwZSBlMGdgaPBlMGIgZaBjsGIQYiBjsGUgYZBhoGPgZSBhoG8wUiBgwG8gXzBQwGGQbpBeoFDgYZBuoFxAXzBd0FwwXEBd0FuwXgBboFlQXEBa4FlAWVBa4FjAWxBYsFZgWVBX8FZQVmBX8FXQWCBVwFNwVmBVAFNgU3BVAFLgVTBS0FCAU3BSIFBwUIBSIF/wQkBf4E2AQKBfAE1gTYBPAE9ATxBAgFzATNBO8E9QTMBO8EqATZBL8EpwSoBL8EwgTABNgEnQS+BJwEdwSoBI8EdgR3BI8EbQSNBGwEawRsBI4EkQRrBI4EOQQ7BFwEXgQ5BFwEOAQ5BFMEVAQ4BFMENwQ4BFUEVgQ3BFUENgQ3BFcEWAQ2BFcENQQ2BFkEWwQ1BFkENAQ1BF0EXwQ0BF0EMwQ0BGAEYQQzBGAE9wb2BuUG5Ab3BuUGxwa0BsgGtQbFBsQGxAbDBq8GsgbEBq8GlgaVBngGcwaWBngGlAaCBpUGdgaQBo8GWQY7BloGPgZTBlIGIQYMBiIGDgYaBhkG8gXdBfMF6QW6BeAF6gXpBeAFwwWuBcQFugWLBbEFuwW6BbEFlAV/BZUFiwVcBYIFjAWLBYIFZQVQBWYFXAUtBVMFXQVcBVMFNgUiBTcFLQX+BCQFLgUtBSQFCgUIBfEE8AQKBfEEBwX0BAgFzgTvBM0E/gTMBPUE/wT+BPUE2QTYBMAEvwTZBMAE1gTCBNgEzQScBL4EzgTNBL4EpwSPBKgEjQSOBGwEnARrBJEEnQScBJEEOwR3BHYEXAQ7BHYEXgRTBDkEVARVBDgEVgRXBDcEWARZBDYEWwRdBDUEXwRgBDQEbAQzBGEEbQRsBGEEogPaA8QDoQOiA8QDxwPGA9kD0APRA9gDzgPPA9cDdAOjA5YDcwN0A5YDmQOYA6IDRwN0A2kDRgNHA2kDGANHAzwDFwMYAzwD7AIYAw8D6wLsAg8DtQLsAuMCtAK1AuMCkQK1AqoCkAKRAqoCcgKRAoYCcQJyAoYCRwJIAmkCaAJHAmkCRgJHAmYCZQJGAmYCRQJGAmMCYgJFAmMC2gPZA8YDxAPaA8YD2QPYA9EDxwPZA9ED2APXA88D0APYA88D1wPWA80DzgPXA80DowOiA5gDlgOjA5gDoQOZA6IDcwNpA3QDRgM8A0cDFwMPAxgD6wLjAuwCtAKqArUCkAKGApECSAJyAnECaQJIAnECaAJmAkcCZQJjAkYCYgJhAkUC1gPSA8wDzQPWA8wDywPMA9IDWwJFAmECYAJbAmECYAJfAlsCPw0+DUYNPQ0/DUUNPA09DUQNOg08DUMNOA06DUINFw04DUENQA0XDRINOw0SDRAN2QzaDD4N1wzZDD8N1AzXDD0N0gzUDDwNzwzSDDoNzAzPDDgNyQzMDBcNrwzJDBINoQygDNoMnwyhDNkMngyfDNcMnQyeDNQMnAydDNIMmgycDM8MmQyaDMwMfgyZDMkMbwxwDKAMbgxvDKEMbAxuDJ8MawxsDJ4MagxrDJ0MaQxqDJwMZwxpDJoMTwxnDJkMPgw9DHAMPAw+DG8MOww8DG4MOgw7DGwMOQw6DGsMOAw5DGoMNww4DGkMHww3DGcMDgwNDD0MDAwODD4MCwwMDDwMCgwLDDsMCQwKDDoMCAwJDDkMBwwIDDgM8AsHDDcM3AvdCw0M2wvcCw4M2gvbCwwM2QvaCwsM2AvZCwoM1wvYCwkM1gvXCwgMvwvWCwcMqwusC90LqgurC9wLqQuqC9sLqAupC9oLpwuoC9kLpgunC9gLpQumC9cLjgulC9YLegt7C6wLeQt6C6sLeAt5C6oLdwt4C6kLdgt3C6gLdQt2C6cLdAt1C6YLXgt0C6ULSQtKC3sLSAtJC3oLRwtIC3kLRgtHC3gLRQtGC3cLRAtFC3YLQwtEC3ULLQtDC3QLGQsYC0oLFwsZC0kLFgsXC0gLFQsWC0cLFAsVC0YLEwsUC0ULEgsTC0QL/AoSC0ML5wroChgL5grnChkL5QrmChcL5ArlChYL4wrkChUL4grjChQL4QriChMLywrhChILtgq3CugKtQq2CucKtAq1CuYKswq0CuUKsgqzCuQKsQqyCuMKsAqxCuIKmwqwCuEKRg0/DUUNRQ09DUQNRA08DUMNQw06DUINQg04DUENQQ0XDUANQA0SDTsNOw0QDTkNPw3ZDD4NPQ3XDD8NPA3UDD0NOg3SDDwNOA3PDDoNFw3MDDgNFw3JDBINEg2vDBAN2QyhDNoM1wyfDNkM1AyeDNcM0gydDNQMzwycDNIMzAyaDM8MyQyZDMwMrwx+DMkMoQxvDKAMnwxuDKEMngxsDJ8MnQxrDJ4MnAxqDJ0MmgxpDJwMmQxnDJoMfgxPDJkMbww+DHAMbgw8DG8MbAw7DG4Maww6DGwMagw5DGsMaQw4DGoMZww3DGkMTwwfDGcMPgwODD0MPAwMDD4MOwwLDDwMOgwKDDsMOQwJDDoMOAwIDDkMNwwHDDgMHwzwCzcMDgzcCw0MDAzbCw4MCwzaCwwMCgzZCwsMCQzYCwoMCAzXCwkMBwzWCwgM8Au/CwcM3AurC90L2wuqC9wL2gupC9sL2QuoC9oL2AunC9kL1wumC9gL1gulC9cLvwuOC9YLqwt6C6wLqgt5C6sLqQt4C6oLqAt3C6kLpwt2C6gLpgt1C6cLpQt0C6YLjgteC6ULegtJC3sLeQtIC3oLeAtHC3kLdwtGC3gLdgtFC3cLdQtEC3YLdAtDC3ULXgstC3QLSQsZC0oLSAsXC0kLRwsWC0gLRgsVC0cLRQsUC0YLRAsTC0ULQwsSC0QLLQv8CkMLGQvnChgLFwvmChkLFgvlChcLFQvkChYLFAvjChULEwviChQLEgvhChML/ArLChIL5wq2CugK5gq1CucK5Qq0CuYK5AqzCuUK4wqyCuQK4gqxCuMK4QqwCuIKywqbCuEK'],stripe:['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mftkDs1Qk/sRD81QjvuDDs1Qi/sBD81QhvuhDs1QhvvwDs1QgvvgDs1Qgfu7Ds1QgPvPDs1QdP9vD9RQdP9TD9lQdP9DD9xQdP85D95QdP8yD99QdP8sD+BQdP8lD+FQdP8oD+FQdP8gD+JQdP8iD+JQdP/cDuNQdP/fDuNQdP/iDuNQdP/lDuNQdP8UD+NQdP8VD+NQdP8YD+NQdP8aD+NQdP8cD+NQdP8eD+NQdP/oDuRQdP/rDuRQdP/uDuRQdP/xDuRQdP/1DuRQdP/5DuRQdP/9DuRQdP8AD+RQdP8DD+RQdP8FD+RQdP8HD+RQdP8JD+RQdP8LD+RQdP8ND+RQdP8OD+RQdP8QD+RQdP8SD+RQ','HQEeASQBFwEYAR4BEQESARgBCwEMARIBBQEGAQwBJAEeASUBIwEdASQBHQEXAR4BFwERARgBEQELARIBCwEFAQwBBQEAAQYBHQEjASEBHAEdASEBFwEdARoBFgEXARoBEQEXARUBEAERARUBCwERAQ8BCgELAQ8BBQELAQkBBAEFAQkBAAEFAQIB/wAAAQIB+wAAAf0A+gD7AP0A9gD7APgA9QD2APgA8QD2APMA8ADxAPMAIgEhASMBHAEaAR0BFgEVARcBEAEPAREBCgEJAQsBBAECAQUB/wD9AAAB+gD4APsA9QDzAPYAJgEnASUBJQEeAR8BIAElAR8BGQEbARgBEwEUARIBDQEOAQwBBwEIAQYBBgEAAQEBAwEGAQEB/AD+APsA9wD5APYA8gD0APEAIAEmASUBHgEYARsBHwEeARsBGAESARQBGQEYARQBEgEMAQ4BEwESAQ4BDAEGAQgBDQEMAQgBAwEHAQYBAAH7AP4AAQEAAf4A+wD2APkA/AD7APkA9gDxAPQA9wD2APQAJAElASoBKwEkASoBIwEkASwBLQEjASwBKwEsASQBLQEuASMBLgEwASMBIgEjATABLwEiATAB7gDtAPEA8QDwAO8A7gDxAO8AJQEnASkBKgElASkBKAEpAScB7QDsAPEA8gDxAOwA6wDyAOwAhACFAIsAfgB/AIUAeAB5AH8AcgBzAHkAigCEAIsAhAB+AIUAfgB4AH8AeAByAHkAmwCcAJ4AlwCcAJkAlgCXAJkAkgCXAJQAkQCSAJQAigCSAI4AiQCKAI4AhACKAIgAgwCEAIgAfgCEAIIAfQB+AIIAeAB+AHwAdwB4AHwAcgB4AHYAcQByAHYAmwCZAJwAlgCUAJcAkQCOAJIAiQCIAIoAgwCCAIQAfQB8AH4AdwB2AHgAcQBwAHIAmACaAJcAkwCVAJIAjACNAIsAigCLAI8AkACKAI8AhgCHAIUAgACBAH8AegB7AHkAdAB1AHMAnACXAJoAnQCcAJoAlwCSAJUAmACXAJUAjQCPAIsAkgCKAJAAkwCSAJAAiwCFAIcAjACLAIcAhQB/AIEAhgCFAIEAfwB5AHsAgAB/AHsAeQBzAHUAegB5AHUAbABtAHMAcwByAGsAbABzAGsAngCcAKEAoACeAKEAcgBwAGoAawByAGoAaQBqAHAAoACfAJ4AnACdAKMAogCcAKMAogChAJwAbQBuAHMAdABzAG4AbwB0AG4A/AH9AUEC+wH8AUAC+gH7AT8C+QH6AT4C+AH5AT0C9wH4ATwC7QHuAfoB7AHtAfkB6wHsAfgB5QHmAe0B5AHlAewB4wHkAesB3QHeAeYB3AHdAeUB2wHcAeQB1QHWAd0B1AHVAdwBzgHPAdYBzQHOAdUBxwHIAc8BxgHHAc4BwAHBAcgBvwHAAccBuQG6AcEBuAG5AcABsgGzAboBsQGyAbkBqwGsAbMBqgGrAbIBpAGlAawBowGkAasBnQGeAaUBnAGdAaQBlgGXAZ4BlQGWAZ0BjwGQAZcBjgGPAZYBiAGJAZABhwGIAY8BgQGCAYkBgAGBAYgBegF7AYIBeQF6AYEBcwF0AXsBcgFzAXoBbAFtAXQBawFsAXMBZQFmAW0BZAFlAWwBXgFfAWYBXQFeAWUBVwFYAV8BVgFXAV4BUAFRAVgBTwFQAVcBSQFKAVEBSAFJAVABQgFDAUoBQQFCAUkBOwE8AUMBOgE7AUIBNAE1ATwBMwE0ATsBXwBgAGYAWQBaAGAAUwBUAFoATQBOAFQARwBIAE4AQQBCAEgAOwA8AEIANQA2ADwALwAwADYAKQAqADAAIwAkACoAHQAeACQAFwAYAB4AEQASABgACwAMABIAQQL9AUICQAL8AUECPwL7AUACPgL6AT8CPQL5AT4CPAL4AT0C+gHuAfsB+QHtAfoB+AHsAfkB9wHrAfgB7QHmAe4B7AHlAe0B6wHkAewB5QHdAeYB5AHcAeUB4wHbAeQB3QHWAd4B3AHVAd0B2wHUAdwB1QHOAdYB1AHNAdUBzgHHAc8BzQHGAc4BxwHAAcgBxgG/AccBwAG5AcEBvwG4AcABuQGyAboBuAGxAbkBsgGrAbMBsQGqAbIBqwGkAawBqgGjAasBpAGdAaUBowGcAaQBnQGWAZ4BnAGVAZ0BlgGPAZcBlQGOAZYBjwGIAZABjgGHAY8BiAGBAYkBhwGAAYgBgQF6AYIBgAF5AYEBegFzAXsBeQFyAXoBcwFsAXQBcgFrAXMBbAFlAW0BawFkAWwBZQFeAWYBZAFdAWUBXgFXAV8BXQFWAV4BVwFQAVgBVgFPAVcBUAFJAVEBTwFIAVABSQFCAUoBSAFBAUkBQgE7AUMBQQE6AUIBOwE0ATwBOgEzATsBZQBfAGYAXwBZAGAAWQBTAFoAUwBNAFQATQBHAE4ARwBBAEgAQQA7AEIAOwA1ADwANQAvADYALwApADAAKQAjACoAIwAdACQAHQAXAB4AFwARABgAEQALABIAAgADAAwADAALAAEAAgAMAAEASgJIAmsCbAJKAmsCTAJKAmwCbQJMAmwCTgJMAm0CbgJOAm0CUAJOAm4CdQJQAm4CUgJQAnUCdgJSAnUCVAJSAnYCdwJUAnYCVgJUAncCeAJWAncCWAJWAngCeQJYAngCWgJYAnkCegJaAnkCXAJaAnoCewJcAnoCXwJcAnsCfAJfAnsCYAJfAnwCfQJgAnwCXgJgAn0CfgJeAn0CXQJeAn4CfwJdAn4CWwJdAn8CgAJbAn8CWQJbAoACgQJZAoACVwJZAoECggJXAoECVQJXAoICgwJVAoICUwJVAoMChAJTAoMCUQJTAoQChQJRAoQCTwJRAoUCbwJPAoUCTQJPAm8CcAJNAm8CSwJNAnACcQJLAnACSQJLAnECcgJJAnECRwJJAnICcwJHAnICRgJHAnMCdAJGAnMCRQJGAnQCaQJFAnQCRAJFAmkCagJEAmkCQwJEAmoCZwJDAmoCQgJDAmcCaAJCAmcCQQJCAmgCZgJBAmgCQAJBAmYCZQJAAmYCPwJAAmUCZAI/AmUCPgI/AmQCYwI+AmQCPQI+AmMCYgI9AmMCPAI9AmICYQI8AmICYQI7AjwCDgL2AfcB6wH3AfIB6gHrAfIB6AHiAeMB2wHjAeEB2gHbAeEB1AHbAdkB0wHUAdkBzQHUAdIBzAHNAdIBxgHNAcsBxQHGAcsBvwHGAcQBvgG/AcQBuAG/Ab0BtwG4Ab0BsQG4AbYBsAGxAbYBqgGxAa8BqQGqAa8BowGqAagBogGjAagBnAGjAaEBmwGcAaEBlQGcAZoBlAGVAZoBjgGVAZMBjQGOAZMBhwGOAYwBhgGHAYwBgAGHAYUBfwGAAYUBeQGAAX4BeAF5AX4BcgF5AXcBcQFyAXcBawFyAXABagFrAXABZAFrAWkBYwFkAWkBXQFkAWIBXAFdAWIBVgFdAVsBVQFWAVsBTwFWAVQBTgFPAVQBSAFPAU0BRwFIAU0BQQFIAUYBQAFBAUYBOgFBAT8BOQE6AT8BMwE6ATgBMgEzATgB5gDnAOkA4gDnAOQA4QDiAOQA3QDiAN8A3ADdAN8A2ADdANoA1wDYANoA0wDYANUA0gDTANUAzgDTANAAzQDOANAAyQDOAMsAyADJAMsAxADJAMYAwwDEAMYAvwDEAMEAvgC/AMEAugC/ALwAuQC6ALwAtQC6ALcAtAC1ALcAsAC1ALIArwCwALIAqwCwAK0AqgCrAK0ApgCrAKgApQCmAKgAXwBlAGMAXgBfAGMAWQBfAF0AWABZAF0AUwBZAFcAUgBTAFcATQBTAFEATABNAFEARwBNAEsARgBHAEsAQQBHAEUAQABBAEUAOwBBAD8AOgA7AD8ANQA7ADkANAA1ADkALwA1ADMALgAvADMAKQAvACwAKAApACwAIwApACYAIgAjACYAHQAjACAAHAAdACAAFwAdABoAFgAXABoAEQAXABQAEAARABQACwARAA4ACgALAA4A9wE8AjsCDgL3ATsC9gHyAfcB4wHrAeoB6AHjAeoB4gHhAeMB2gHZAdsB0wHSAdQBzAHLAc0BxQHEAcYBvgG9Ab8BtwG2AbgBsAGvAbEBqQGoAaoBogGhAaMBmwGaAZwBlAGTAZUBjQGMAY4BhgGFAYcBfwF+AYABeAF3AXkBcQFwAXIBagFpAWsBYwFiAWQBXAFbAV0BVQFUAVYBTgFNAU8BRwFGAUgBQAE/AUEBOQE4AToBMgExATMB5gDkAOcA4QDfAOIA3ADaAN0A1wDVANgA0gDQANMAzQDLAM4AyADGAMkAwwDBAMQAvgC8AL8AuQC3ALoAtACyALUArwCtALAAqgCoAKsAZABjAGUAXgBdAF8AWABXAFkAUgBRAFMATABLAE0ARgBFAEcAQAA/AEEAOgA5ADsANAAzADUALgAsAC8AKAAmACkAIgAgACMAHAAaAB0AFgAUABcAEAAOABEAAQALAAYAAAABAAYACgAIAAsACAAGAAsADAIKAkgCEAIPAkoCFQISAkwCGAIXAk4CHQIaAlACHwIeAlICIQIgAlQCJQIkAlYCKwIqAlgCLQIsAloCMwIyAlwCNQI0Al8COAI3Al4COgI5Al0CLwIuAlsCMQIwAlkCJwImAlcCKQIoAlUCIwIiAlMCHAIbAlECFgIZAk8CFAITAk0CDQIRAksCCQILAkkCBwIIAkcCBQIGAkYCAwIEAkUCAQICAkQC/wEAAkMCQgL9Af4B/wFCAv4B9AH1Af0B8QHzAfwB+wHuAe8B8AH7Ae8B7gHmAecB6QHuAecB3wHgAd4B3gHWAdcB2AHeAdcB0AHRAc8ByQHKAcgBwgHDAcEBuwG8AboBtAG1AbMBrQGuAawBpgGnAaUBnwGgAZ4BmAGZAZcBkQGSAZABigGLAYkBgwGEAYIBfAF9AXsBdQF2AXQBbgFvAW0BZwFoAWYBYAFhAV8BWQFaAVgBUgFTAVEBSwFMAUoBRAFFAUMBPQE+ATwBNgE3ATUB6ADqAOcA4wDlAOIA3gDgAN0A2QDbANgA1ADWANMAzwDRAM4AygDMAMkAxQDHAMQAwADCAL8AuwC9ALoAtgC4ALUAsQCzALAArACuAKsApwCpAKYAZwBoAGYAYQBiAGAAWwBcAFoAVQBWAFQATwBQAE4ASQBKAEgAQwBEAEIAPQA+ADwANwA4ADYAMQAyADAAKwAtACoAJQAnACQAHwAhAB4AGQAbABgAEwAVABIADQAPAAwASAJKAg8CDAJIAg8CSgJMAhICEAJKAhICTAJOAhcCFQJMAhcCTgJQAhoCGAJOAhoCUAJSAh4CHQJQAh4CUgJUAiACHwJSAiACVAJWAiQCIQJUAiQCVgJYAioCJQJWAioCWAJaAiwCKwJYAiwCWgJcAjICLQJaAjICXAJfAjQCMwJcAjQCXwJgAjYCNQJfAjYCYAJeAjcCNgJgAjcCXgJdAjkCOAJeAjkCXQJbAi4COgJdAi4CWwJZAjACLwJbAjACWQJXAiYCMQJZAiYCVwJVAigCJwJXAigCVQJTAiICKQJVAiICUwJRAhsCIwJTAhsCUQJPAhkCHAJRAhkCTwJNAhMCFgJPAhMCTQJLAhECFAJNAhECSwJJAgsCDQJLAgsCSQJHAggCCQJJAggCRwJGAgYCBwJHAgYCRgJFAgQCBQJGAgQCRQJEAgICAwJFAgICRAJDAgACAQJEAgACQwJCAv8B9QH+Af0B/QH8AfMB9AH9AfMB/AH7AfAB8QH8AfAB6QHvAe4B5gHeAeAB5wHmAeAB2AHfAd4B1gHPAdEB1wHWAdEBzwHIAcoB0AHPAcoByAHBAcMByQHIAcMBwQG6AbwBwgHBAbwBugGzAbUBuwG6AbUBswGsAa4BtAGzAa4BrAGlAacBrQGsAacBpQGeAaABpgGlAaABngGXAZkBnwGeAZkBlwGQAZIBmAGXAZIBkAGJAYsBkQGQAYsBiQGCAYQBigGJAYQBggF7AX0BgwGCAX0BewF0AXYBfAF7AXYBdAFtAW8BdQF0AW8BbQFmAWgBbgFtAWgBZgFfAWEBZwFmAWEBXwFYAVoBYAFfAVoBWAFRAVMBWQFYAVMBUQFKAUwBUgFRAUwBSgFDAUUBSwFKAUUBQwE8AT4BRAFDAT4BPAE1ATcBPQE8ATcB5wDiAOUA6ADnAOUA4gDdAOAA4wDiAOAA3QDYANsA3gDdANsA2ADTANYA2QDYANYA0wDOANEA1ADTANEAzgDJAMwAzwDOAMwAyQDEAMcAygDJAMcAxAC/AMIAxQDEAMIAvwC6AL0AwAC/AL0AugC1ALgAuwC6ALgAtQCwALMAtgC1ALMAsACrAK4AsQCwAK4AqwCmAKkArACrAKkApwCmAKQAZgBgAGIAZwBmAGIAYABaAFwAYQBgAFwAWgBUAFYAWwBaAFYAVABOAFAAVQBUAFAATgBIAEoATwBOAEoASABCAEQASQBIAEQAQgA8AD4AQwBCAD4APAA2ADgAPQA8ADgANgAwADIANwA2ADIAMAAqAC0AMQAwAC0AKgAkACcAKwAqACcAJAAeACEAJQAkACEAHgAYABsAHwAeABsAGAASABUAGQAYABUAEgAMAA8AEwASAA8ABQAHAAQADAADAAkADQAMAAkAAwAEAAcACQADAAcAKwEqATUBLQEsATQBNQE0ASwBKwE1ASwBNAEzAS4BLQE0AS4BMwExATABLgEzATABLwEwATEB6QDnAO0A7gDpAO0A7gDvAOkAKgEpATUBNgE1ASkBKAE2ASkB5wDqAOwA7QDnAOwA6wDsAOoAZQBmAG0AbABlAG0AbABrAGUAoAChAKYAawBqAGUAZABlAGoAaQBkAGoApgClAJ8AoACmAJ8AogCjAKQApACmAKEAogCkAKEAZgBoAG4AbQBmAG4AbwBuAGgA'],glass:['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ifhWHVMajfc6HVMac/YTHVMae/XuHFMaj+2+GoYa1O2+GrEaXu7IGgobK+/MGnYbHO/IGnYbu/A4G3gb7u8CG3gbiPFuG3kbQ/PRG3obZvKgG3obDPdyHHsbFfZNHHsbHfUoHHsbMPT9G3sbAADsHHwbgP/rHHwbAP/rHHwb//3mHHwb//ziHHwbAPzYHHwbAPvOHHwbA/q8HHwbBfmqHHwbCPiOHHwbK+/JGn4bM+/KGoIb8e/aGuIbV/DZGhEcufDfGj8cfPHuGpIchfHuGpYcnPHuGp8cS/IJG6Ac+PNXG6EcKPM7G6EcvvWdG6Ic5fSDG6IccPoYHKMccvkGHKMckfj0G6MclffYG6MctvbCG6McAAA9HKQckP88HKQcEP88HKQcMP44HKQcMP00HKQcT/wtHKQcUPsjHKQcSvLqGuUch/LqGvscG/PwGjMdnvPsGmAd5fPpGnkdo/TlGrgdsPTlGrwdhvX4Gskd2fTjGskdP/coG8odYPYSG8odAACNG8sdkP+NG8sdIP+MG8sdQP6JG8sdYP2GG8sdgPx/G8sdoPt4G8sdv/ptG8sd3/lhG8sd/vhQG8sdHvg+G8sddvXjGvgdnfXjGgMePPblGi8eiPbiGkEeAPfiGl8eevfiGnoezffjGo0eXPjfGqkejvjfGrMeSfneGtUeXfneGtgeIPrcGvEe/PnbGvEeAAACG/Iemf8CG/IeKf8BG/IeXP7/GvIefP37GvIervz2GvIezvvwGvIeAPvoGvIeIfraGvceHfraGvce7/rZGhEfBvvYGhQfs/vXGiMf1/vXGiYfiPzXGjEftfzXGjQfT/3XGjsfg/3XGj4fJf7XGkQfXv7XGkcf7f7VGk0fLP/VGk8fd//UGlMfmf/TGlUf3P/RGlkfAADQGlsf','GwMVAy0DGQMaAzgDFwMYAzYDIQMiAzQDHwMgAzIDHQMeAzAD3wLgAvgC4QLiAvkC5ALlAvoC8QLjAv4C7wLwAvwC7QLuAggD6wLsAgYD6QLqAgQD5wLoAgIDqgKrAsQCrQKuAsYCrAK+AskCvAK9AscCugK7AtcCuAK5AtUCtgK3AtMCtAK1AtECsgKzAs8CsAKxAs0CfgJ0Ao8CiQKKApwChwKIAqQChQKGAqICgwKEAqACgQKCAp4CfwKAApsCfAJ9ApkCegJ7ApcCeAJ5ApUCdgJ3ApMCPwI+AmQCVAJAAmsCUgJTAm8CUAJRAm0CTgJPAmkCTAJNAmcCSgJLAmUCSAJJAmICRgJHAmACRAJFAl4CQgJDAlwCBwIGAiACCQIIAiMCCwIKAiQCDgIMAioCEgINAigCEAIRAjkCHgIPAjcCHAIdAjUCGgIbAjMCGAIZAjECFgIXAi8CFAIVAi0C1AHTAe0B1gHVAe8B2AHXAfEB2wHZAfQB3QHaAfYB4gHcAfoB4AHhAfgB3gHfAQMC6AHpAQEC5gHnAf8B5AHlAf0BpQGjAbwBpwGmAb4BqQGoAcEBqgGrAcMBrQGuAcUBuAGsAc0BtgG3AcsBtAG1AckBsgGzAccBsAGxAdABewF6AZABhAF8AZEBggGDAZIBiQGKAZ4BhwGIAZwBhQGGAZoBgAGBAZgBfgF/AZYBTgFPAWkBVgFXAXYBVAFVAXQBUgFTAXIBLAMbAy0DNwMZAzgDNQMXAzYDMwMhAzQDMQMfAzIDLwMdAzAD9wLfAvgC+wLhAvkC/wLkAvoC/QLxAv4CCQPvAvwCBwPtAggDBQPrAgYDAwPpAgQDAQPnAgIDxQKqAsQCygKtAsYCyAKsAskC2AK8AscC1gK6AtcC1AK4AtUC0gK2AtMC0AK0AtECzgKyAs8CzAKwAs0CkAJ+Ao8CpQKJApwCowKHAqQCoQKFAqICnwKDAqACnQKBAp4CmgJ/ApsCmAJ8ApkClgJ6ApcClAJ4ApUCkgJ2ApMCbAI/AmQCcAJUAmsCbgJSAm8CagJQAm0CaAJOAmkCZgJMAmcCYwJKAmUCYQJIAmICXwJGAmACXQJEAl4CWwJCAlwCIgIHAiACJQIJAiMCJgILAiQCKQIOAioCJwISAigCOAIQAjkCNgIeAjcCNAIcAjUCMgIaAjMCMAIYAjECLgIWAi8CLAIUAi0C7gHUAe0B8AHWAe8B8gHYAfEB8wHbAfQB9QHdAfYB+QHiAfoB9wHgAfgBAgLeAQMCAALoAQEC/gHmAf8B/AHkAf0BvQGlAbwBvwGnAb4BwAGpAcEBwgGqAcMBxAGtAcUBzAG4Ac0BygG2AcsByAG0AckBxgGyAccBzwGwAdABjgF4AY0BjwF7AZABkwGEAZEBnwGCAZIBnQGJAZ4BmwGHAZwBmQGFAZoBlwGAAZgBlQF+AZYBZwFMAWYBaAFOAWkBdQFWAXYBcwFUAXQBcQFSAXIBPgExAT8BNQM2A0QDMwM0A0wDMQMyA0oDLwMwA0gD+wL5AhID/wL6AhMD/QL+AhUDCQP8AhoDBwMIAxgDBQMGAyIDAwMEAyADAQMCAx4DxQLEAt0CygLGAuACyALJAuIC2ALHAuUC1gLXAuMC1ALVAvAC0gLTAu4C0ALRAuwCzgLPAuoCzALNAugCkAKPAqcCpQKcAqsCowKkAq4CoQKiAr4CnwKgAr0CnQKeArsCmgKbArkCmAKZArcClgKXArUClAKVArMCkgKTArECbAJkAnQCcAJrAooCbgJvAogCagJtAoYCaAJpAoQCZgJnAoICYwJlAoACYQJiAn0CXwJgAnsCXQJeAnkCWwJcAncCIgIgAjwCJQIjAj4CJgIkAkACKQIqAlMCJwIoAlECOAI5Ak8CNgI3Ak0CNAI1AksCMgIzAkkCMAIxAkcCLgIvAkUCLAItAkMC7gHtAQgC8AHvAQoC8gHxAQwC8wH0AQ0C9QH2AREC+QH6AQ8C9wH4AR0CAgIDAhsCAAIBAhkC/gH/ARcC/AH9ARUCvQG8AdUBvwG+AdcBwAHBAdkBwgHDAdoBxAHFAdwBzAHNAeEBygHLAd8ByAHJAekBxgHHAecBzwHQAeUBjgGNAaYBjwGQAagBkwGRAasBnwGSAa4BnQGeAawBmwGcAbcBmQGaAbUBlwGYAbMBlQGWAbEBZwFmAXoBaAFpAXwBdQF2AYMBcwF0AYoBcQFyAYgBbwFwAYYBbQFuAYEBawFsAX8BPgE/AU8BRAFFAVcBQgFDAVUBTAM0A00DSgMyA0sDSAMwA0kDRgMuA0cDEwP6AhQDFQP+AhYDGgP8AhsDGAMIAxkDIgMGAxcDIAMEAyEDHgMCAx8DHAMAAx0D4ALGAt4C4gLJAt8C5QLHAuEC4wLXAuQC8ALVAvEC7gLTAu8C7ALRAu0C6gLPAusC6ALNAukC5gLLAucCqwKcAqkCrgKkAqoCvgKiAq0CvQKgAqwCuwKeArwCuQKbAroCtwKZArgCtQKXArYCswKVArQCsQKTArICrwKRArACdAJkAnICigJrAn4CiAJvAokChgJtAocChAJpAoUCggJnAoMCgAJlAoECfQJiAn8CewJgAnwCeQJeAnoCdwJcAngCdQJaAnYCPgIjAj0CQAIkAj8CUwIqAlQCUQIoAlICTwI5AlACTQI3Ak4CSwI1AkwCSQIzAkoCRwIxAkgCRQIvAkYCQwItAkQCQQIrAkICCALtAQcCCgLvAQkCDALxAQsCDQL0AQ4CEQL2ARICDwL6ARACHQL4AR4CGwIDAhwCGQIBAhoCFwL/ARgCFQL9ARYCEwL7ARQC1QG8AdQB1wG+AdYB2QHBAdgB2gHDAdsB3AHFAd0B4QHNAeIB3wHLAeAB6QHJAd4B5wHHAegB5QHQAeYB4wHOAeQBpgGNAaUBqAGQAacBqwGRAakBrgGSAaoBrAGeAa0BtwGcAbgBtQGaAbYBswGYAbQBsQGWAbIBrwGUAbABegFmAXgBfAFpAXsBgwF2AYQBigF0AYIBiAFyAYkBhgFwAYcBgQFuAYUBfwFsAYABfQFqAX4BTwE/AUwBVwFFAU4BVQFDAVYBUwFBAVQBNAM1A00DMgMzA0sDMAMxA0kDLgMvA0cD+gL7AhQD/gL/AhYD/AL9AhsDCAMJAxkDBgMHAxcDBAMFAyEDAgMDAx8DAAMBAx0DxgLFAt4CyQLKAt8CxwLIAuEC1wLYAuQC1QLWAvEC0wLUAu8C0QLSAu0CzwLQAusCzQLOAukCywLMAucCnAKQAqkCpAKlAqoCogKjAq0CoAKhAqwCngKfArwCmwKdAroCmQKaArgClwKYArYClQKWArQCkwKUArICkQKSArACZAJZAnICawJsAn4CbwJwAokCbQJuAocCaQJqAoUCZwJoAoMCZQJmAoECYgJjAn8CYAJhAnwCXgJfAnoCXAJdAngCWgJbAnYCIwIiAj0CJAIlAj8CKgImAlQCKAIpAlICOQInAlACNwI4Ak4CNQI2AkwCMwI0AkoCMQIyAkgCLwIwAkYCLQIuAkQCKwIsAkIC7QHrAQcC7wHuAQkC8QHwAQsC9AHyAQ4C9gHzARIC+gH1ARAC+AH5AR4CAwL3ARwCAQICAhoC/wEAAhgC/QH+ARYC+wH8ARQCvAG7AdQBvgG9AdYBwQG/AdgBwwHAAdsBxQHCAd0BzQHEAeIBywHMAeAByQHKAd4BxwHIAegB0AHGAeYBzgHPAeQBkAGOAacBkQGPAakBkgGTAaoBngGfAa0BnAGdAbgBmgGbAbYBmAGZAbQBlgGXAbIBlAGVAbABaQFnAXsBdgFoAYQBdAF1AYIBcgFzAYkBcAFxAYcBbgFvAYUBbAFtAYABagFrAX4BRQE+AU4BQwFEAVYBQQFCAVQBLQMVAyoDOAMaAywDNgMYAzcDNAMiAzUDMgMgAzMDMAMeAzEDLgMcAy8D+ALgAvUC+QLiAvcC+gLlAvsC/gLjAv8C/ALwAv0CCAPuAgkDBgPsAgcDBAPqAgUDAgPoAgMDAAPmAgEDxAKrAsMCxgKuAsUCyQK+AsoCxwK9AsgC1wK7AtgC1QK5AtYC0wK3AtQC0QK1AtICzwKzAtACzQKxAs4CywKvAswCnAKKApACpAKIAqUCogKGAqMCoAKEAqECngKCAp8CmwKAAp0CmQJ9ApoClwJ7ApgClQJ5ApYCkwJ3ApQCkQJ1ApICZAI+AlkCawJAAmwCbwJTAnACbQJRAm4CaQJPAmoCZwJNAmgCZQJLAmYCYgJJAmMCYAJHAmECXgJFAl8CXAJDAl0CWgJBAlsCIwIIAiICJAIKAiUCKgIMAiYCKAINAikCOQIRAicCNwIPAjgCNQIdAjYCMwIbAjQCMQIZAjICLwIXAjACLQIVAi4CKwITAiwC7QHTAesB7wHVAe4B8QHXAfAB9AHZAfIB9gHaAfMB+gHcAfUB+AHhAfkBAwLfAfcBAQLpAQIC/wHnAQAC/QHlAf4B+wHjAfwBvAGjAbsBvgGmAb0BwQGoAb8BwwGrAcABxQGuAcIBzQGsAcQBywG3AcwByQG1AcoBxwGzAcgB0AGxAcYBzgGvAc8BkAF6AY4BkQF8AY8BkgGDAZMBngGKAZ8BnAGIAZ0BmgGGAZsBmAGBAZkBlgF/AZcBlAF9AZUBaQFPAWcBdgFXAWgBdAFVAXUBcgFTAXMBcAFRAXEBRQEwAT4BTQM1A0QDSwMzA0wDSQMxA0oDRwMvA0gDFAP7AhIDFgP/AhMDGwP9AhUDGQMJAxoDFwMHAxgDIQMFAyIDHwMDAyADHQMBAx4D3gLFAt0C3wLKAuAC4QLIAuIC5ALYAuUC8QLWAuMC7wLUAvAC7QLSAu4C6wLQAuwC6QLOAuoC5wLMAugCqQKQAqcCqgKlAqsCrQKjAq4CrAKhAr4CvAKfAr0CugKdArsCuAKaArkCtgKYArcCtAKWArUCsgKUArMCsAKSArECfgJsAnQCiQJwAooChwJuAogChQJqAoYCgwJoAoQCgQJmAoICfwJjAoACfAJhAn0CegJfAnsCeAJdAnkCdgJbAncCPQIiAjwCPwIlAj4CVAImAkACUgIpAlMCUAInAlECTgI4Ak8CTAI2Ak0CSgI0AksCSAIyAkkCRgIwAkcCRAIuAkUCQgIsAkMCBwLrAQYCCQLuAQgCCwLwAQoCDgLyAQwCEgLzAQ0CEAL1ARECHgL5AQ8CHAL3AR0CGgICAhsCGAIAAhkCFgL+ARcCFAL8ARUC1AG7AdMB1gG9AdUB2AG/AdcB2wHAAdkB3QHCAdoB4gHEAdwB4AHMAeEB3gHKAd8B6AHIAekB5gHGAecB5AHPAeUBpwGOAaYBqQGPAagBqgGTAasBrQGfAa4BuAGdAawBtgGbAbcBtAGZAbUBsgGXAbMBsAGVAbEBewFnAXoBhAFoAXwBggF1AYMBiQFzAYoBhwFxAYgBhQFvAYYBgAFtAYEBfgFrAX8BTgE+AU8BVgFEAVcBVAFCAVUBKgMVAxYDLAMaAxsDNwMYAxkDNQMiAxcDMwMgAyEDMQMeAx8DLwMcAx0D9QLgAt4C9wLiAt8C+wLlAuEC/wLjAuQC/QLwAvECCQPuAu8CBwPsAu0CBQPqAusCAwPoAukCAQPmAucCwwKrAqkCxQKuAqoCygK+Aq0CyAK9AqwC2AK7ArwC1gK5AroC1AK3ArgC0gK1ArYC0AKzArQCzgKxArICzAKvArACkAKKAn4CpQKIAokCowKGAocCoQKEAoUCnwKCAoMCnQKAAoECmgJ9An8CmAJ7AnwClgJ5AnoClAJ3AngCkgJ1AnYCWQI+Aj0CbAJAAj8CcAJTAlQCbgJRAlICagJPAlACaAJNAk4CZgJLAkwCYwJJAkoCYQJHAkgCXwJFAkYCXQJDAkQCWwJBAkICIgIIAgcCJQIKAgkCJgIMAgsCKQINAg4CJwIRAhICOAIPAhACNgIdAh4CNAIbAhwCMgIZAhoCMAIXAhgCLgIVAhYCLAITAhQC7gHVAdQB8AHXAdYB8gHZAdgB8wHaAdsB9QHcAd0B+QHhAeIB9wHfAeABAgLpAd4BAALnAegB/gHlAeYB/AHjAeQBvQGmAaUBvwGoAacBwAGrAakBwgGuAaoBxAGsAa0BzAG3AbgBygG1AbYByAGzAbQBxgGxAbIBzwGvAbABjgF6AXgBjwF8AXsBkwGDAYQBnwGKAYIBnQGIAYkBmwGGAYcBmQGBAYUBlwF/AYABlQF9AX4BZwFPAUwBaAFXAU4BdQFVAVYBcwFTAVQBcQFRAVIBPgEwATEBTQNEA04DUANNA04DSwNMA1MDVANLA1MDSQNKA1cDWANJA1cDRwNIA1sDXANHA1sDFAMSAyQDJQMUAyQDFgMTAygDKQMWAygD3gLdAvMC9ALeAvMCqQKnAsACwQKpAsACcwKLAnICPQI8AlYCVwI9AlYCjQF4AXkBiwGNAXkBZgFMAU0BWwFmAU0BUQFwAVgBUAFRAVgBXQFcAW4BYQFgAWwBPwExATIBNgE/ATIBMAFFATMBLwEwATMBOAE3AUMBPAE9AUEBUANRA00DVANVA0sDWANZA0kDXANdA0cDJQMmAxQDKgMWAykDKwMqAykD9QLeAvQC9gL1AvQCwwKpAsECwgLDAsECiwKMAnICWQI9AlcCWAJZAlcC6gHsAesBuQG6AbsBcAFvAVkBWAFwAVkBbgFtAV4BXQFuAV4BbAFrAWIBYQFsAWIBRQFEATQBMwFFATQBQwFCATkBOAFDATkBQAE8AUEBKwM5AyoDLAMtAzwDPQMsAzwDNwM4A0ADQQM3A0AD9gIKA/UC9wL4Ag0DDgP3Ag0DwgLZAsMCWAJxAlkCBgLrAewBBAIGAuwB0wG7AboB0QHTAboBoQGiAaMBQQFTAUcBQAFBAUcBSwFKAVEBLgEtATABOwM8Ay0DPwNAAzgDRAM2A0MDRQNEA0MDDAMNA/gCEgP5AhADEQMSAxAD3QLEAtsC3ALdAtsCpwKPAqYCqAKnAqYCPAIgAjoCOwI8AjoCBAIFAgYC0QHSAdMBogGkAaMBUgFRAUoBSQFSAUoBMQEwAS0BLAExAS0BLQMqAzoDOwMtAzoDOAMsAz4DPwM4Az4DNgM3A0IDQwM2A0ID+AL1AgsDDAP4AgsD+QL3Ag8DEAP5Ag8DxALDAtoC2wLEAtoCjgKmAo8CIQI6AiACpQGNAYwBoAGlAYwBeAFmAWUBdwF4AWUBTAE/ATsBRgFMATsBSQFIAVIBLAErATEBTwNOA0QDUgNTA0wDVgNXA0oDWgNbA0gDXgNfA0YDIwMkAxIDJwMoAxMD8gLzAt0CvwLAAqcCjwJ0Ao0CjgKPAo0CVQJWAjwCIAIGAh8CIQIgAh8CiwGMAY0BWwFlAWYBbwFuAVwBWgFvAVwBbQFsAWABXwFtAWABawFqAWQBYwFrAWQBNgE7AT8BRAFDATcBNQFEATcBQgFBAT0BOgFCAT0BOQM6AyoDPQM+AywDQQNCAzcDCgMLA/UCDgMPA/cC2QLaAsMCcgJZAnECcwJyAnECowGlAaABoQGjAaABdwF5AXgBRgFNAUwBUwFSAUgBRwFTAUgBUAFLAVEBKwEyATEBLwEuATABRQNPA0QDTANNA1EDUgNMA1EDSgNLA1UDVgNKA1UDSANJA1kDWgNIA1kDRgNHA10DXgNGA10DEQMjAxIDEwMUAyYDJwMTAyYD3ALyAt0CqAK/AqcCdAJyAowCjQJ0AowCOwJVAjwCBQIfAgYC6wHTAdIB6gHrAdIBuwGjAaQBuQG7AaQBWgFZAW8BXwFeAW0BYwFiAWsBNQE0AUQBOgE5AUIB/gD/ABAB/AD9AA4B+gD7AAwB+AD5AAoB9gD3AAgB3gDfAO8A3ADdAO0A2gDbAOsA2ADZAOkA1gDXAOcA1ADVAOUAvgC/AM8AvAC9AM0AugC7AMsAuAC5AMkAtgC3AMcAtAC1AMUAngCfAK8AnACdAK0AmgCbAKsAmACZAKkAlgCXAKcAlACVAKUAfgB/AI8AfAB9AI0AegB7AIsAeAB5AIkAdgB3AIcAdAB1AIUAXgBfAG8AXABdAG0AWgBbAGsAWABZAGkAVgBXAGcAVABVAGUAPgA/AE8APAA9AE0AOgA7AEsAOAA5AEkANgA3AEcANAA1AEUAHgAfAC4AHAAdACwAGgAbACoAGAAZACgAFgAXACYADwH+ABABDQH8AA4BCwH6AAwBCQH4AAoBBwH2AAgB7gDeAO8A7ADcAO0A6gDaAOsA6ADYAOkA5gDWAOcA5ADUAOUAzgC+AM8AzAC8AM0AygC6AMsAyAC4AMkAxgC2AMcAxAC0AMUArgCeAK8ArACcAK0AqgCaAKsAqACYAKkApgCWAKcApACUAKUAjgB+AI8AjAB8AI0AigB6AIsAiAB4AIkAhgB2AIcAhAB0AIUAbgBeAG8AbABcAG0AagBaAGsAaABYAGkAZgBWAGcAZABUAGUATgA+AE8ATAA8AE0ASgA6AEsASAA4AEkARgA2AEcARAA0AEUALQAeAC4AKwAcACwAKQAaACoAJwAYACgAJQAWACYA7gDvAAEB7ADtAP8A6gDrAP0A6ADpAPsA5gDnAPkA5ADlAPcAzgDPAN8AzADNAN0AygDLANsAyADJANkAxgDHANcAxADFANUArgCvAL8ArACtAL0AqgCrALsAqACpALkApgCnALcApAClALUAjgCPAJ8AjACNAJ0AigCLAJsAiACJAJkAhgCHAJcAhACFAJUAbgBvAH8AbABtAH0AagBrAHsAaABpAHkAZgBnAHcAZABlAHUATgBPAF8ATABNAF0ASgBLAFsASABJAFkARgBHAFcARABFAFUALwAwAD8ALQAuAD0AKwAsADsAKQAqADkAJwAoADcAJQAmADUA/wDtAAAB/QDrAP4A+wDpAPwA+QDnAPoA9wDlAPgA9QDjAPYA3wDPAOAA3QDNAN4A2wDLANwA2QDJANoA1wDHANgA1QDFANYA0wDDANQAvwCvAMAAvQCtAL4AuwCrALwAuQCpALoAtwCnALgAtQClALYAswCjALQAnwCPAKAAnQCNAJ4AmwCLAJwAmQCJAJoAlwCHAJgAlQCFAJYAkwCDAJQAfwBvAIAAfQBtAH4AewBrAHwAeQBpAHoAdwBnAHgAdQBlAHYAcwBjAHQAXwBPAGAAXQBNAF4AWwBLAFwAWQBJAFoAVwBHAFgAVQBFAFYAUwBDAFQAPwAwAEAAPQAuAD4AOwAsADwAOQAqADoANwAoADgANQAmADYAMwAkADQA7QDuAAAB6wDsAP4A6QDqAPwA5wDoAPoA5QDmAPgA4wDkAPYAzwDQAOAAzQDOAN4AywDMANwAyQDKANoAxwDIANgAxQDGANYAwwDEANQArwCwAMAArQCuAL4AqwCsALwAqQCqALoApwCoALgApQCmALYAowCkALQAjwCQAKAAjQCOAJ4AiwCMAJwAiQCKAJoAhwCIAJgAhQCGAJYAgwCEAJQAbwBwAIAAbQBuAH4AawBsAHwAaQBqAHoAZwBoAHgAZQBmAHYAYwBkAHQATwBQAGAATQBOAF4ASwBMAFwASQBKAFoARwBIAFgARQBGAFYAQwBEAFQALgAvAD4ALAAtADwAKgArADoAKAApADgAJgAnADYAJAAlADQAEAH/ABEBDgH9AA8BDAH7AA0BCgH5AAsBCAH3AAkBBgH1AAcB7wDfAPAA7QDdAO4A6wDbAOwA6QDZAOoA5wDXAOgA5QDVAOYA4wDTAOQAzwC/ANAAzQC9AM4AywC7AMwAyQC5AMoAxwC3AMgAxQC1AMYAwwCzAMQArwCfALAArQCdAK4AqwCbAKwAqQCZAKoApwCXAKgApQCVAKYAowCTAKQAjwB/AJAAjQB9AI4AiwB7AIwAiQB5AIoAhwB3AIgAhQB1AIYAgwBzAIQAbwBfAHAAbQBdAG4AawBbAGwAaQBZAGoAZwBXAGgAZQBVAGYAYwBTAGQATwA/AFAATQA9AE4ASwA7AEwASQA5AEoARwA3AEgARQA1AEYAQwAzAEQALgAfAC8ALAAdAC0AKgAbACsAKAAZACkAJgAXACcAJAAVACUAAAHuAAEB/gDsAP8A/ADqAP0A+gDoAPsA+ADmAPkA9gDkAPcA3gDOAN8A3ADMAN0A2gDKANsA2ADIANkA1gDGANcA1ADEANUAvgCuAL8AvACsAL0AugCqALsAuACoALkAtgCmALcAtACkALUAngCOAJ8AnACMAJ0AmgCKAJsAmACIAJkAlgCGAJcAlACEAJUAfgBuAH8AfABsAH0AegBqAHsAeABoAHkAdgBmAHcAdABkAHUAXgBOAF8AXABMAF0AWgBKAFsAWABIAFkAVgBGAFcAVABEAFUAPgAvAD8APAAtAD0AOgArADsAOAApADkANgAnADcANAAlADUAEQH/AAABDwH9AP4ADQH7APwACwH5APoACQH3APgABwH1APYA8ADfAOAA7gDdAN4A7ADbANwA6gDZANoA6ADXANgA5gDVANYA5ADTANQA0AC/AMAAzgC9AL4AzAC7ALwAygC5ALoAyAC3ALgAxgC1ALYAxACzALQAsACfAKAArgCdAJ4ArACbAJwAqgCZAJoAqACXAJgApgCVAJYApACTAJQAkAB/AIAAjgB9AH4AjAB7AHwAigB5AHoAiAB3AHgAhgB1AHYAhABzAHQAcABfAGAAbgBdAF4AbABbAFwAagBZAFoAaABXAFgAZgBVAFYAZABTAFQAUAA/AEAATgA9AD4ATAA7ADwASgA5ADoASAA3ADgARgA1ADYARAAzADQALQAdAB4AKwAbABwAKQAZABoAJwAXABgAJQAVABYAAAEBAQQBBQEAAQQB4QDiAOAAwQDCAMAAoQCiAKAAgQCCAIAAYQBiAGAAQQBCAEAAIgAjADAAEQEAAQUBEgERAQUB8ADgAOIA8QDwAOIA0ADAAMIA0QDQAMIAsACgAKIAsQCwAKIAkACAAIIAkQCQAIIAcABgAGIAcQBwAGIAUABAAEIAUQBQAEIAMAAvACEAIgAwACEAEgETAREBDwEQARYBFwEPARYBDQEOASgBJwENASgBCwEMASQBIwELASQBCQEKASABHwEJASABBwEIARwBGwEHARwB8QDyAPAA0QDSANAAsQCyALAAkQCSAJAAcQByAHAAUQBSAFAAEwAUAB8ADwAQAB0ACwAMABsABwAIABkAAwAEABcAFQEWARABKQEoAQ4BJQEkAQwBIQEgAQoBHQEcAQgBGQEYAQYBAQHvAPQAAgEBAfQAFAAgAB8AHgAdABAAEQAeABAAHAAbAAwADQAcAAwAGgAZAAgACQAaAAgAGAAXAAQABQAYAAQAFgAVAAAAAQAWAAAAEAERARQBFQEQARQBDgEPASoBKQEOASoBDAENASYBJQEMASYBCgELASIBIQEKASIBCAEJAR4BHQEIAR4BBgEHARoBGQEGARoB7wDwAPMA9ADvAPMAQAAwADEAMgBAADEAEQASAB4ADQAOABwACQAKABoABQAGABgAAQACABYAAwEEAQEBIwAxADAAEwEUAREBFwEqAQ8BJwEmAQ0BIwEiAQsBHwEeAQkBGwEaAQcB8gDzAPAA4ADQANIA4QDgANIAwACwALIAwQDAALIAoACQAJIAoQCgAJIAgABwAHIAgQCAAHIAYABQAFIAYQBgAFIAMgBBAEAAHwAeABIAEwAfABIAHQAcAA4ADwAdAA4AGwAaAAoACwAbAAoAGQAYAAYABwAZAAYAFwAWAAIAAwAXAAIAAgEDAQEBLwAfACAAIQAvACAA'],sideglass:['yOK2HB7u1OK+HCDuLuP8HCruNuMBHSvuh+M6HTbuiuM9HTfux+NrHUDuhuM1HUDuLePwHEHuxuKjHEHuqOKPHEHu7eOIHUXu7+OKHUbuReTWHVXuTeTdHVfuqeQqHmfuuOQ5HmruB+WNHn3uHuWlHoLubuXrHpDuj+UPH5nuoeJXHKju1OVdH6nu/uWNH7TuP+bFH8DuduYEIM7urOZAINvu7uaLIOvuHeeyIPTub+cNIQjvkOcyIRDv8OeaISfvB+itISvvf+gmIkzvhegsIk7vo+hKIlvvfOgkIlvv5ueQIVzvYOf9IF3v2uZpIF7vXObZH1/v3+VJH2Dva+XAHmHv9+Q3HmPvjeS/HWTvI+RHHWXvw+PqHGfvYuOMHGjvCeNIHGnvsOIDHGnvhuLnG2nv++igIn/vDOm0Io/vdukII8nvhOKyG/3vs+k4Iwjw4ulcIy7wE+qOI4PwpekuI4Pw8eiiIoPwWuj4IYTwxOdkIYXwPue7IIXwt+YnIIfwO+aBH4fwvuXxHojwS+VUHonw1+TLHYrwceRGHYvwB+TOHIzwrONuHI3wTOMQHI/w/OLTG4/wpOKOG5DwfuJ4G5DwIOqgI9XweOI9GyPxMerAI6zxhekrI6zxz+iMIq3xOOjiIa3xoec5Ia7xG+ePIK7xleblH6/xGOY/H6/xnOWZHrDxKuX9HbHxt+RgHbHxUeTbHLLx6uNVHLPxkOP1G7TxNuOUG7Xx5uJWG7bxl+IZG7bxhuIPG7bxMerAI7zxiOIEG/DxluIDGxXysOIBG3nyKOrAI9XydekbI9Xyv+h8ItbyKOjGIdbykeccIdbyC+dmINfyhOa8H9fyCeYLH9jyjOVlHtjyHOW+HdnyquQhHdnyRuSVHNry3+MQHNvyiOOtG9vyLuNNG9zyJ+rAI93y4+ISG93yyuL/Gt3y1uL+Ggzz4OL8Gjbz+eL6GpnzHurAI/7zZukWI/7zHurAI//zr+hsIv/zGOi2If/zgOcAIf/z+uZKIP/zdOaTHwD0+eXiHgD0feUwHgH0DeWJHQH0nOTiHAH0OORWHAL01OPKGwL0feNnGwP0JuMFGwT0FOP3GgT0HurAIxD0HOP2Gi30JeP1Gmb0NePyGvD0Heq/Ix/1HOq/Iyf1Fuq7Iyf1XukJIyf1puhfIif1DuihISj1d+frICj18eYsICj1a+Z2Hyn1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BeSdGlkMqeR0G1oMheRBG1oMeuQsG4QMh+Q8G4UMH+S5GooMLuTLGpIM','sgGzAbsBmgGbAaYBnwGgAaoBogGeAawBgAGBAY8BfgF/AY0BhQF9AYsBgwGEAZEBhgGHAZMBYgFjAXMBYAFhAXEBXgFfAW8BZwFoAXcBZQFmAXUBaQFqAXgBRAFFAVIBQgFDAVABQAFBAU4BPgE/AVcBPAE9AVUBSAFJAVoBIwEkATQBIQEiATIBHwEgATABHQEeAS4BGwEcASwBKAEaATkBBAEFARYBAgEDARQBAAEBARIB/gD/AAsB/AD9AAkB+gD7AA8B4gDjAPQA4ADhAPIA3gDfAPAA3ADdAO4A2gDbAOwA2ADZAOoAwADBANIAvgC/ANAAvAC9AM4AugC7AMwAuAC5AMoAtgC3AMgAmgCbAK0AmACZAKsAlgCXAKkAlACVAKcAkgCTAKUAkACRAKMAcABxAIcAbgBvAIUAbABtAIMAagBrAIEAaABpAH8AZgBnAH0AZABlAHsASABJAF0ARgBHAFsARABFAFkAQgBDAFcAQABBAFUAPgA/AFMAPAA9AFEAOgA7AE8ACAAJADEAvgGyAbsBpQGaAaYBqQGfAaoBjgGAAY8BjAF+AY0BkgGFAYsBlAGDAZEBcgFiAXMBcAFgAXEBbgFeAW8BdgFnAXcBeQFlAXUBUQFEAVIBTwFCAVABTQFAAU4BVgE+AVcBVAE8AVUBWQFIAVoBMwEjATQBMQEhATIBLwEfATABLQEdAS4BKwEbASwBOAEoATkBFQEEARYBEwECARQBEQEAARIBCgH+AAsBEAH8AAkBDgH6AA8B8wDiAPQA8QDgAPIA7wDeAPAA7QDcAO4A6wDaAOwA6QDYAOoA0QDAANIAzwC+ANAAzQC8AM4AywC6AMwAyQC4AMoAxwC2AMgArACaAK0AqgCYAKsAqACWAKkApgCUAKcApACSAKUAogCQAKMAhgBwAIcAhABuAIUAggBsAIMAgABqAIEAfgBoAH8AfABmAH0AeQBkAHsAXABIAF0AWgBGAFsAWABEAFkAVgBCAFcAVABAAFUAUgA+AFMAUAA8AFEATgA6AE8AMAAIADEAvgG7AcQBpQGmAbMBqQGqAbEBjAGNAZsBkgGLAaABlAGRAZ4BcgFzAYEBcAFxAX8BbgFvAX0BdgF3AYQBeQF1AYcBUQFSAWMBTwFQAWEBTQFOAV8BVgFXAWgBVAFVAWYBWQFaAWoBMwE0AUUBMQEyAUMBLwEwAUEBLQEuAT8BKwEsAT0BOAE5AUkBFQEWASQBEwEUASIBEQESASABCgELAR4BEAEJARwBDgEPARoB8wD0AAUB8QDyAAMB7wDwAAEB7QDuAP8A6wDsAP0A6QDqAPsA0QDSAOMAzwDQAOEAzQDOAN8AywDMAN0AyQDKANsAxwDIANkArACtAMEAqgCrAL8AqACpAL0ApgCnALsApAClALkAogCjALcAhACFAJsAggCDAJkAgACBAJcAfgB/AJUAfAB9AJMAeQB7AJEAWgBbAHEAWABZAG8AVgBXAG0AVABVAGsAUgBTAGkAUABRAGcATgBPAGUAMAAxAEkALgAvAEcALAAtAEUAKgArAEMAKAApAEEAJgAnAD8AJAAlAD0AxAG7AcEBswGmAa8BsQGqAbIBmwGNAZwBoAGLAZoBngGRAZ8BfwFxAYABfQFvAX4BhAF3AYUBhwF1AYMBYQFQAWIBXwFOAWABaAFXAV4BZgFVAWcBagFaAWUBQwEyAUQBQQEwAUIBPwEuAUABPQEsAT4BSQE5ATwBRwE3AUgBIgEUASMBIAESASEBHgELAR8BHAEJAR0BGgEPARsBJwENASgBAwHyAAQBAQHwAAIB/wDuAAAB/QDsAP4A+wDqAPwA+QDoAPoA4QDQAOIA3wDOAOAA3QDMAN4A2wDKANwA2QDIANoA1wDGANgAvwCrAMAAvQCpAL4AuwCnALwAuQClALoAtwCjALgAtQChALYAmwCFAJwAmQCDAJoAlwCBAJgAlQB/AJYAkwB9AJQAkQB7AJIAcQBbAHMAbwBZAHAAbQBXAG4AawBVAGwAaQBTAGoAZwBRAGgAZQBPAGYARwAvAEgARQAtAEYAQwArAEQAQQApAEIAPwAnAEAAPQAlAD4AuwG8AcEBpgGnAa8BqgGlAbIBrAGpAbUBjQGOAZwBiwGMAZoBkQGSAZ8BkwGUAaIBcQFyAYABbwFwAX4BdwFuAYUBdQF2AYMBeAF5AYYBUAFRAWIBTgFPAWABVwFNAV4BVQFWAWcBWgFUAWUBWAFZAWkBMgEzAUQBMAExAUIBLgEvAUABLAEtAT4BOQErATwBNwE4AUgBFAEVASMBEgETASEBCwERAR8BCQEKAR0BDwEQARsBDQEOASgB8gDzAAQB8ADxAAIB7gDvAAAB7ADtAP4A6gDrAPwA6ADpAPoA0ADRAOIAzgDPAOAAzADNAN4AygDLANwAyADJANoAxgDHANgAqwCsAMAAqQCqAL4ApwCoALwApQCmALoAowCkALgAoQCiALYAhQCGAJwAgwCEAJoAgQCCAJgAfwCAAJYAfQB+AJQAewB8AJIAWwBcAHMAWQBaAHAAVwBYAG4AVQBWAGwAUwBUAGoAUQBSAGgATwBQAGYALwAwAEgALQAuAEYAKwAsAEQAKQAqAEIAJwAoAEAAJQAmAD4AuwGzAbwBpgGbAacBqgGgAaUBrAGeAakBjQF/AY4BiwF9AYwBkQGEAZIBkwGHAZQBcQFhAXIBbwFfAXABdwFoAW4BdQFmAXYBeAFqAXkBUAFDAVEBTgFBAU8BVwE/AU0BVQE9AVYBWgFJAVQBWAFHAVkBMgEiATMBMAEgATEBLgEeAS8BLAEcAS0BOQEaASsBNwEnATgBFAEDARUBEgEBARMBCwH/ABEBCQH9AAoBDwH7ABABDQH5AA4B8gDhAPMA8ADfAPEA7gDdAO8A7ADbAO0A6gDZAOsA6ADXAOkA0AC/ANEAzgC9AM8AzAC7AM0AygC5AMsAyAC3AMkAxgC1AMcArQCbAK4AqwCZAKwAqQCXAKoApwCVAKgApQCTAKYAowCRAKQAoQCPAKIAhQBvAIYAgwBtAIQAgQBrAIIAfwBpAIAAfQBnAH4AewBlAHwAWwBHAFwAWQBFAFoAVwBDAFgAVQBBAFYAUwA/AFQAUQA9AFIATwA7AFAALwAHADAAsgGlAbMBtQGpAbEBmgGMAZsBnwGSAaABogGUAZ4BgAFyAYEBfgFwAX8BhQFuAX0BgwF2AYQBhgF5AYcBYgFRAWMBYAFPAWEBXgFNAV8BZwFWAWgBZQFUAWYBaQFZAWoBRAEzAUUBQgExAUMBQAEvAUEBPgEtAT8BPAErAT0BSAE4AUkBIwEVASQBIQETASIBHwERASABHQEKAR4BGwEQARwBKAEOARoBBAHzAAUBAgHxAAMBAAHvAAEB/gDtAP8A/ADrAP0A+gDpAPsA4gDRAOMA4ADPAOEA3gDNAN8A3ADLAN0A2gDJANsA2ADHANkAwACsAMEAvgCqAL8AvACoAL0AugCmALsAuACkALkAtgCiALcAmgCEAJsAmACCAJkAlgCAAJcAlAB+AJUAkgB8AJMAkAB5AJEAcABaAHEAbgBYAG8AbABWAG0AagBUAGsAaABSAGkAZgBQAGcAZABOAGUASAAwAEkARgAuAEcARAAsAEUAQgAqAEMAQAAoAEEAPgAmAD8APAAkAD0AvAGzAa8BvgGxAbIBpwGbAZwBpQGgAZoBqQGeAZ8BjgF/AYABjAF9AX4BkgGEAYUBlAGHAYMBcgFhAWIBcAFfAWABbgFoAV4BdgFmAWcBeQFqAWUBUQFDAUQBTwFBAUIBTQE/AUABVgE9AT4BVAFJATwBWQFHAUgBMwEiASMBMQEgASEBLwEeAR8BLQEcAR0BKwEaARsBOAEnASgBFQEDAQQBEwEBAQIBEQH/AAABCgH9AP4AEAH7APwADgH5APoA8wDhAOIA8QDfAOAA7wDdAN4A7QDbANwA6wDZANoA6QDXANgA0QC/AMAAzwC9AL4AzQC7ALwAywC5ALoAyQC3ALgAxwC1ALYArgCbAJwArACZAJoAqgCXAJgAqACVAJYApgCTAJQApACRAJIAogCPAJAAhgBvAHAAhABtAG4AggBrAGwAgABpAGoAfgBnAGgAfABlAGYAXABHAEgAWgBFAEYAWABDAEQAVgBBAEIAVAA/AEAAUgA9AD4AUAA7ADwAMAAHAAgAwgHHAcEBxgHDAcQBsAG4Aa8BtQGxAbkBtwG1AbkBnQGkAZwBRwFYAUwBSgFHAUwBJwE3ASoBJgEnASoB+QANAQgB+AD5AAgB1wDoAOYA1gDXAOYAtQDGAMQAtAC1AMQAnQCeAJwAjwChAJ8AjgCPAJ8AdAB1AHMABwAvAAsABgAHAAsADwAOAC0AEwASACsAGAAXACkAHAAbACcAIAAfACUAxwHIAcEBvAGvAbgBugG8AbgBtwG2AbUBpwGcAaQBqAGnAaQBogGsAasBowGiAasBhgGTAZUBigGGAZUBaQF4AXoBbQFpAXoBWwFMAVgBNgEqATcBDAEIAQ0B5wDmAOgAxQDEAMYArgCcAJ4ArwCuAJ4AoACfAKEAdQB2AHMALwAuAAwACwAvAAwALQAsABAADwAtABAAKwAqABQAEwArABQAKQAoABkAGAApABkAJwAmAB0AHAAnAB0AJQAkACEAIAAlACEAugG/AbwBqAGuAacBrQGrAawBjgGPAZgBmQGOAZgBlwGVAZMBfAF6AXgBXQFbAVgBNwFHATsBNgE3ATsBDQEnARkBDAENARkB6AD5APcA5wDoAPcAxgDXANUAxQDGANUArwCwAK4AoQC1ALIAoAChALIAhgCHAIsAjACGAIsAjQCJAI8AXABdAGEAYgBcAGEANQA0ADsAAQAAAAkABQAEAAcArAG1AbQBrQGsAbQBlgGYAY8BkwGiAaEBlwGTAaEBgQFzAXsBggGBAXsBeAGGAYgBfAF4AYgBYwFSAVwBZAFjAVwBWAFpAWsBXQFYAWsBRQE0AToBRgFFAToBJAEWARgBJQEkARgBBQH0APYABgEFAfYA4wDSANQA5ADjANQAwQCtALMAwgDBALMAigCLAIcAkACPAIkAegCQAIkAYABhAF0AYwBfAGQASQAxADYASgBJADYAPAA7ADQAMwA8ADQAOQA4ADoAAAAKAAkACAAHAAQAAwAIAAQAwAG9Ab4BkAGWAY8BdAF7AXMBUwFcAVIBNQE6ATQBFwEYARYB9QD2APQA0wDUANIArQCuALEAswCtALEAiACKAIcAeQCQAHoAeAB5AHoAXgBgAF0ATgBkAF8ATQBOAF8AMgA2ADEAJAA8ADMAIwAkADMAOAA3ADoAAwACAAgAxQHGAcQBsQG+Ab0BuQGxAb0BjwGBAYkBkAGPAYkBcwFjAWwBdAFzAWwBUgFFAUsBUwFSAUsBNAEkASkBNQE0ASkBFgEFAQcBFwEWAQcB9ADjAOUA9QD0AOUA0gDBAMMA0wDSAMMAhwBxAHcAiACHAHcAeAByAHkAXQBJAEwAXgBdAEwATQBLAE4AMQAJABUAMgAxABUALgAtAA4ADQAuAA4ALAArABIAEQAsABIAKgApABcAFgAqABcAKAAnABsAGgAoABsAJgAlAB8AHgAmAB8AIwAiACQAwQG8Ab8BwgHBAb8BvgHEAcMBwAG+AcMBrwGnAa4BsAGvAa4BnAGOAZkBnQGcAZkBSgE7AUcBJgEZAScB+AD3APkA1gDVANcAsACxAK4AtACyALUAnACGAIwAnQCcAIwAjgCNAI8AcwBcAGIAdABzAGIAOwA6ADcANQA7ADcACQAIAAIAAQAJAAIABgAFAAcAxAHBAcgBxQHEAcgBtgG0AbUBowGhAaIBggGJAYEBigGIAYYBZAFsAWMBbQFrAWkBRgFLAUUBJQEpASQBBgEHAQUB5ADlAOMAwgDDAMEAcQBzAHYAdwBxAHYAZAB5AHIAYwBkAHIASgBMAEkAOgBOAEsAOQA6AEsACgAVAAkADQAMAC4AEQAQACwAFgAUACoAGgAZACgAHgAdACYAIgAhACQA'],lamp:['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desvEVVOH+sKEVZOyOrkEFdOg+q4EFdOPuqMEFhOCOpdEFhO0ukuEFlOqen+D1lOgOnOD1lOaOmmD1lO5uxzEWBO4+xnEWpO3exBEY1OM+qmD5hO1OwbEadOyewSEatOx+z6EL1OjuzqEL1ORezMEL5O7uunEL9OtOuGEL9Ob+taEL9OQus2EMBODOsHEMBO6eriD8BOwOqzD8FOuOqmD8FOvOzfEM5OuezWENNO9+qmD9ROoey2EOBOm+ykEOlOcuyMEO1OT+umD+9OVOxlEPdOcexzEPhOOew4EARPVexGEAZPJOwREA1PNewYEA9Px+umDxNPGuzmDxlPJezrDxtP/OvADxtPBezEDx1P','IAEhATQBHgEfATIBHAEdATABGgEbAS4BGAEZASwBFgEXASoB+AD5AA8B9gD3AA0B9AD1AAsB8gDzAAkB8ADxAAcB7gDvAAUB7ADtAAMBzQDOAOYAywDMAOQAyQDKAOIAxwDIAOAAxQDGAN4AwwDEANsAwQDCANkAvwDAANcAowCkALoAoQCiALgAnwCgALYAnQCeALQAmwCcALIAmQCaALAAlwCYAK4AlQCWAKwAkwCUAKoAdwB4AI0AdQB2AIsAcwB0AIgAcQByAIYAbwBwAIQAbQBuAIIAawBsAH8AUQBSAGUATwBQAGMATQBOAGEASwBMAF4ASQBKAFwARwBIAFoAMAAxAEEALgAvAD8ALAAtAD0AKgArADsAFgAXACEAFAAVAB8AEgATAB0AMwEgATQBMQEeATIBLwEcATABLQEaAS4BKwEYASwBKQEWASoBDgH4AA8BDAH2AA0BCgH0AAsBCAHyAAkBBgHwAAcBBAHuAAUBAgHsAAMB5QDNAOYA4wDLAOQA4QDJAOIA3wDHAOAA3ADFAN4A2gDDANsA2ADBANkAuQCjALoAtwChALgAtQCfALYAswCdALQAsQCbALIArwCZALAArQCXAK4AqwCVAKwAqQCTAKoAjAB3AI0AigB1AIsAhwBzAIgAhQBxAIYAgwBvAIQAgQBtAIIAfgBrAH8AZABRAGUAYgBPAGMAXwBNAGEAXQBLAF4AWwBJAFwAWQBHAFoAQAAwAEEAPgAuAD8APAAsAD0AOgAqADsAIAAWACEAHgAUAB8AHAASAB0AMwE0AUUBMQEyAUMBLwEwAUEBLQEuAT8BKwEsAT0BDgEPASEBDAENAR8BCgELAR0BCAEJARsBBgEHARkBBAEFARcBAgEDARUB5QDmAPkA4wDkAPcA4QDiAPUA3wDgAPMA3ADeAPEA2gDbAO8A2ADZAO0AuQC6ANAAtwC4AM4AtQC2AMwAswC0AMoAsQCyAMgArwCwAMYArQCuAMQAqwCsAMIAqQCqAMAAjACNAKIAigCLAKAAhwCIAJ4AhQCGAJwAgwCEAJoAgQCCAJgAfgB/AJYAZABlAHYAYgBjAHQAXwBhAHIAXQBeAHAAWwBcAG4AWQBaAGwAQABBAFAAPgA/AE4APAA9AEwAOgA7AEoAOAA5AEgAIAAhAC8AHgAfAC0AHAAdACsACAAJABUAQwEyAUQBQQEwAUIBPwEuAUABPQEsAT4BIQEPASIBHwENASABHQELAR4BGwEJARwBGQEHARoBFwEFARgBFQEDARYB+QDmAPoA9wDkAPgA9QDiAPYA8wDgAPQA8QDeAPIA7wDbAPAA7QDZAO4A6wDXAOwAzgC4AM8AzAC2AM0AygC0AMsAyACyAMkAxgCwAMcAxACuAMUAwgCsAMMAwACqAMEAogCNAKMAoACLAKEAngCIAJ8AnACGAJ0AmgCEAJsAmACCAJkAlgB/AJcAlAB9AJUAdgBlAHcAdABjAHUAcgBhAHMAcABeAHEAbgBcAG8AbABaAG0AagBYAGsAUABBAFEATgA/AE8ATAA9AE0ASgA7AEsASAA5AEkALwAhADAALQAfAC4AKwAdACwAFQAJABYAEwAHABQAMgEzAUQBMAExAUIBLgEvAUABLAEtAT4BDwEQASIBDQEOASABCwEMAR4BCQEKARwBBwEIARoBBQEGARgBAwEEARYB5gDnAPoA5ADlAPgA4gDjAPYA4ADhAPQA3gDfAPIA2wDcAPAA2QDaAO4A1wDYAOwAuAC5AM8AtgC3AM0AtAC1AMsAsgCzAMkAsACxAMcArgCvAMUArACtAMMAqgCrAMEAjQCOAKMAiwCMAKEAiACKAJ8AhgCHAJ0AhACFAJsAggCDAJkAfwCBAJcAfQB+AJUAZQBmAHcAYwBkAHUAYQBiAHMAXgBfAHEAXABdAG8AWgBbAG0AWABZAGsAQQBCAFEAPwBAAE8APQA+AE0AOwA8AEsAOQA6AEkAIQAiADAAHwAgAC4AHQAeACwABwAIABQAMgEfATMBMAEdATEBLgEbAS8BLAEZAS0BKgEXASsBDwH5ABABDQH3AA4BCwH1AAwBCQHzAAoBBwHxAAgBBQHvAAYBAwHtAAQB5gDOAOcA5ADMAOUA4gDKAOMA4ADIAOEA3gDGAN8A2wDEANwA2QDCANoA1wDAANgAuACiALkAtgCgALcAtACeALUAsgCcALMAsACaALEArgCYAK8ArACWAK0AqgCUAKsAjQB4AI4AiwB2AIwAiAB0AIoAhgByAIcAhABwAIUAggBuAIMAfwBsAIEAfQBqAH4AZQBSAGYAYwBQAGQAYQBOAGIAXgBMAF8AXABKAF0AWgBIAFsAQQAxAEIAPwAvAEAAPQAtAD4AOwArADwAOQApADoAIQAXACIAHwAVACAAHQATAB4ARAEzAUUBQgExAUMBQAEvAUEBPgEtAT8BIAEOASEBHgEMAR8BHAEKAR0BGgEIARsBGAEGARkBFgEEARcB+gDnAPsA+ADlAPkA9gDjAPcA9ADhAPUA8gDfAPMA8ADcAPEA7gDaAO8A7ADYAO0AzwC5ANAAzQC3AM4AywC1AMwAyQCzAMoAxwCxAMgAxQCvAMYAwwCtAMQAwQCrAMIAvwCpAMAAowCOAKQAoQCMAKIAnwCKAKAAnQCHAJ4AmwCFAJwAmQCDAJoAlwCBAJgAlQB+AJYAdwBmAHgAdQBkAHYAcwBiAHQAcQBfAHIAbwBdAHAAbQBbAG4AawBZAGwAUQBCAFIATwBAAFAATQA+AE4ASwA8AEwASQA6AEoARwA4AEgAMAAiADEALgAgAC8ALAAeAC0AKgAcACsAFAAIABUAMwEfASABMQEdAR4BLwEbARwBLQEZARoBKwEXARgBKQEVARYBEAH5APoADgH3APgADAH1APYACgHzAPQACAHxAPIABgHvAPAABAHtAO4AAgHrAOwA5wDOAM8A5QDMAM0A4wDKAMsA4QDIAMkA3wDGAMcA3ADEAMUA2gDCAMMA2ADAAMEAuQCiAKMAtwCgAKEAtQCeAJ8AswCcAJ0AsQCaAJsArwCYAJkArQCWAJcAqwCUAJUAjAB2AHcAigB0AHUAhwByAHMAhQBwAHEAgwBuAG8AgQBsAG0AfgBqAGsAZABQAFEAYgBOAE8AXwBMAE0AXQBKAEsAWwBIAEkAQAAvADAAPgAtAC4APAArACwAOgApACoAIAAVABYAHgATABQARAFFAU0BVAFEAU0BQgFDAVUBVgFCAVUBQAFBAVABUQFAAVABPgE/AUwBSwE+AUwBRwE8AT0BIwEkASIBJQEUARUB+gD7AP4AAAH6AP4A/wDqAOsAzwDQANMA1QDPANMAagB9AHoAaQBqAHoAVgBVAFgAKQA5ADQAKAApADQAAgADAAkABQAEAAcAVAFXAUQBVgFSAUIBUQFOAUABSwFKAT4BJAEmASIBEAH6AAABEQEQAQAB5wDPANUA6ADnANUAvwDXANYA1AC/ANYAewCJAI4AfAB6AH0AVwBWAFgAMwBDAEIAOQA4ADUANAA5ADUAGQAjACIACQAIAAAAAgAJAAAABgAFAAcAKQEqATgBNwEpATgBEQESARAB+wDnAOgA6QD7AOgA1wDrAN0A1gDXAN0ApACOAIkAkACkAIkAfQCUAIAAfAB9AIAAaAB4AGYAWABqAGcAVwBYAGcAUgBCAEMARQBSAEMAMQAiACMAJQAxACMAJwAmACkADQAOABcABwATAAwABgAHAAwARQE0ATkBRgFFATkBOgE4ASoB6QD8APsA0AC6ALwA0QDQALwAvgC9AL8AkAClAKQAkgCRAJMAaAB5AHgARQBTAFIARgBEAEcAJQAyADEAKgApACYAJAAqACYADgAYABcAEQAQABIANQE5ATQBKgErATsBOgEqATsBNgEoASkBEwEBAQIBuwC8ALoAqQC/AL0AqACpAL0AkQCPAJMAOABHAEQANwA4AEQAHAAqACQAGwAcACQAFgAJAAoACwAWAAoAEAAPABIASQFNAUUBWAFVAUMBUwFQAUEBTwFMAT8BSAFHAT0BNAEhAScBNQE0AScBFQEpASgBJQEVASgB/QD+APsA6wACAQEB/wDrAAEB0gDTANAAugCkAKYAuwC6AKYAqACnAKkAWQBYAFUAVABZAFUANwA2ADgAGwAaABwAAwAKAAkACAAHAAQAAQAIAAQAKwE9ATwBOwErATwBNwE2ASkBIgEQARIBIwEiARIBAgEVARQBEwECARQB6gDdAOsAlACTAI8AgACUAI8AaQBnAGoAKAAnACkAFwAWAAsADQAXAAsAEwASAA8ADAATAA8ARgFJAUUBQwFEAVcBWAFDAVcBQQFCAVIBUwFBAVIBPwFAAU4BTwE/AU4BPQE+AUoBSAE9AUoBIQEiASYBJwEhASYB/AD9APsA0QDSANAA1AC+AL8ApQCmAKQAkwCpAKcAkgCTAKcAjgB4AHkAewCOAHkAZgBSAFMAYABmAFMARwBZAFQARgBHAFQAQgAxADIAMwBCADIANgA1ADgAIgAXABgAGQAiABgAEgAcABoAEQASABoAAQAAAAgA'],dark:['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WPd+C2FQAvh+C2VQrfh+C2lQV/l+C2xQAvp9C29QrPp9C3FQV/t9C3NQAfx9C3ZQrPx9C3dQVv19C3lQAf59C3pQAAB9C3tQVv99C3tQq/59C3tQGPcVDINQi/cVDIhQNfgVDI1QqPgUDJFQUvkUDJVQxfkUDJhQb/oUDJtQ4voTDJ5QjPsTDKFQ//sTDKNQqfwTDKVQHP0TDKdQxv0TDKhQOP4TDKlQVv8SDKpQ4/4SDKpQAAASDKtQ4PiuDLNQ3/iuDLNQ2PisDLNQUvmuDLdQUfmuDLdQSvmsDLdQxPmuDLxQw/muDLxQvPmrDLxQNvqtDMBQNfqtDMBQL/qrDMBQqPqtDMRQp/qtDMRQovqqDMRQFPuqDMdQG/usDMhQGfusDMhQjPusDMtQi/usDMtQh/uqDMtQ+fupDM1Q//usDM5Q/fusDM5QbPypDNBQcPysDNFQ3vypDNJQ4/ysDNNQ4fysDNNQVf2rDNVQVP2rDNVQUf2pDNVQw/2pDNZQx/2rDNdQxf2rDNdQOf6rDNhQOP6rDNhQNv6oDNhQG/+oDNlQq/6rDNlQqf6rDNlQqP6oDNlQAACoDNpQj/+rDNpQjv+oDNpQjv+rDNpQHf+rDNpQHP+rDNpQAACrDNtQ','AAEBARgB/gD/ABYB/AD9ABQB+gD7ABIB+AD5ABABBwH3AA4BBQEGAQwB3gDfAPIA3ADdAPAA2gDbAO4A2ADZAOwA1gDXAOoA1ADVAOgA0gDTAOYAuAC5AMwAtgC3AMoAtAC1AMgAsgCzAMYAsACxAMQArgCvAMIArACtAMAAkwCUAJwAkQCSAJoAjwCQAJgAjQCOAKcAiwCMAKUAiQCKAKMAhwCIAKEAbwBwAIIAbQBuAIAAawBsAH4AaQBqAHwAZwBoAHoAZQBmAHgAYwBkAHYASwBMAFUASQBKAFMARwBIAFEARQBGAF8AQwBEAF0AQQBCAFsAPwBAAFkAJwAoADkAJQAmADcAIwAkADUAIQAiADMAHwAgADEAHQAeAC8AFwEAARgBFQH+ABYBEwH8ABQBEQH6ABIBDwH4ABABDQEHAQ4BCwEFAQwB8QDeAPIA7wDcAPAA7QDaAO4A6wDYAOwA6QDWAOoA5wDUAOgA5QDSAOYAywC4AMwAyQC2AMoAxwC0AMgAxQCyAMYAwwCwAMQAwQCuAMIAvwCsAMAAmwCTAJwAmQCRAJoAqACPAJgApgCNAKcApACLAKUAogCJAKMAoACHAKEAgQBvAIIAfwBtAIAAfQBrAH4AewBpAHwAeQBnAHoAdwBlAHgAdQBjAHYAVABLAFUAUgBJAFMAUABHAFEAXgBFAF8AXABDAF0AWgBBAFsAWAA/AFkAOAAnADkANgAlADcANAAjADUAMgAhADMAMAAfADEALgAdAC8AFwEYAS0BFQEWASsBEwEUASkBEQESAScBDwEQASUBDQEOASMBCwEMASEB8QDyAAEB7wDwAP8A7QDuAP0A6wDsAPsA6QDqAPkA5wDoAPcA5QDmAAYBywDMAN8AyQDKAN0AxwDIANsAxQDGANkAwwDEANcAwQDCANUAvwDAANMAmwCcALkAmQCaALcAqACYALUApgCnALMApAClALEAogCjAK8AoAChAK0AgQCCAJQAfwCAAJIAfQB+AJAAewB8AI4AeQB6AIwAdwB4AIoAdQB2AIgAVABVAHAAUgBTAG4AUABRAGwAXgBfAGoAXABdAGgAWgBbAGYAWABZAGQAOAA5AEoANgA3AEgANAA1AEYAMgAzAEQAMAAxAEIALgAvAEAAKwEWASwBKQEUASoBJwESASgBJQEQASYBIwEOASQBIQEMASIBAQHyAAIB/wDwAAAB/QDuAP4A+wDsAPwA+QDqAPoA9wDoAPgABgHmAAcB3wDMAOAA3QDKAN4A2wDIANwA2QDGANoA1wDEANgA1QDCANYA0wDAANQAuQCcALoAtwCaALgAtQCYALYAswCnALQAsQClALIArwCjALAArQChAK4AkgCAAJMAkAB+AJEAjgB8AI8AjAB6AI0AigB4AIsAiAB2AIkAbgBTAG8AbABRAG0AagBfAGsAaABdAGkAZgBbAGcAZABZAGUASgA5AEsASAA3AEkARgA1AEcARAAzAEUAQgAxAEMAQAAvAEEAFgEXASwBFAEVASoBEgETASgBEAERASYBDgEPASQBDAENASIB8gDzAAIB8ADxAAAB7gDvAP4A7ADtAPwA6gDrAPoA6ADpAPgA5gDnAAcBzADNAOAAygDLAN4AyADJANwAxgDHANoAxADFANgAwgDDANYAwADBANQAnACdALoAmgCbALgAmACZALYApwCoALQApQCmALIAowCkALAAoQCiAK4AgACBAJMAfgB/AJEAfAB9AI8AegB7AI0AeAB5AIsAdgB3AIkAUwBUAG8AUQBSAG0AXwBQAGsAXQBeAGkAWwBcAGcAWQBaAGUAOQA6AEsANwA4AEkANQA2AEcAMwA0AEUAMQAyAEMALwAwAEEAGAEBARkBFgH/ABcBFAH9ABUBEgH7ABMBEAH5ABEBDgH3AA8BDAEGAQ0B8gDfAPMA8ADdAPEA7gDbAO8A7ADZAO0A6gDXAOsA6ADVAOkA5gDTAOcAzAC5AM0AygC3AMsAyAC1AMkAxgCzAMcAxACxAMUAwgCvAMMAwACtAMEAnACUAJ0AmgCSAJsAmACQAJkApwCOAKgApQCMAKYAowCKAKQAoQCIAKIAgABuAIEAfgBsAH8AfABqAH0AegBoAHsAeABmAHkAdgBkAHcAUwBKAFQAUQBIAFIAXwBGAFAAXQBEAF4AWwBCAFwAWQBAAFoAOQAoADoANwAmADgANQAkADYAMwAiADQAMQAgADIALwAeADAALAEXAS0BKgEVASsBKAETASkBJgERAScBJAEPASUBIgENASMBIAELASEBAAHxAAEB/gDvAP8A/ADtAP0A+gDrAPsA+ADpAPkABwHnAPcABQHlAAYB3gDLAN8A3ADJAN0A2gDHANsA2ADFANkA1gDDANcA1ADBANUA0gC/ANMAuACbALkAtgCZALcAtACoALUAsgCmALMAsACkALEArgCiAK8ArACgAK0AkwCBAJQAkQB/AJIAjwB9AJAAjQB7AI4AiwB5AIwAiQB3AIoAhwB1AIgAbwBUAHAAbQBSAG4AawBQAGwAaQBeAGoAZwBcAGgAZQBaAGYAYwBYAGQASwA6AEwASQA4AEoARwA2AEgARQA0AEYAQwAyAEQAQQAwAEIAPwAuAEAAHwADACAAGQEBAQIBFwH/AAABFQH9AP4AEwH7APwAEQH5APoADwH3APgADQEGAQcB8wDfAOAA8QDdAN4A7wDbANwA7QDZANoA6wDXANgA6QDVANYA5wDTANQAzQC5ALoAywC3ALgAyQC1ALYAxwCzALQAxQCxALIAwwCvALAAwQCtAK4AmwCSAJMAmQCQAJEAqACOAI8ApgCMAI0ApACKAIsAogCIAIkAgQBuAG8AfwBsAG0AfQBqAGsAewBoAGkAeQBmAGcAdwBkAGUAVABKAEsAUgBIAEkAUABGAEcAXgBEAEUAXABCAEMAWgBAAEEAOgAoACkAOAAmACcANgAkACUANAAiACMAMgAgACEAMAAeAB8ALAEtATABMQEsATABKgErATQBNQEqATQBKAEpATgBOQEoATgBJgEnATwBPQEmATwBJAElAUABQgEkAUABIgEjAUUBRgEiAUUBIAEhAUoBSQEgAUoBAwEJAQIB4QDjAOAAuwC8ALoAKgAsACkAMQEyASwBNQE2ASoBOQE6ASgBPQE+ASYBQgFDASQBRgFHASIBSQFBASABGQECAQkBGgEZAQkB8wDgAOMA9ADzAOMAzQC6ALwAzgDNALwAlgCeAJ0AOgApACwAOwA6ACwAAAAEAAMAGgEcARkB9AD2APMAzgDQAM0AngCpAJ0ATAA6ADsAPABMADsAFQAXACgAEQASACYADQAOACQABwAJACIAIAADAAQABQAgAAQAFgALAB4ALQEYAR4BLgEtAR4BHwEbASABBAH1AAUB0QDPANIAqwCqAKwAlACCAIUAlQCUAIUAhgCEAIcAcABVAGAAcQBwAGAAYgBhAGMAPABNAEwAPgA9AD8AKQAoABcAGAApABcAJwAmABIAEwAnABIAJQAkAA4ADwAlAA4AIwAiAAkACgAjAAkAIQAgAAUAHwAeAAsACAAfAAsAHAAbAB0AGAEZAR0BHgEYAR0BCwEgARsBCgELARsB5QAFAfUA5ADlAPUAvwDSAM8AvgC/AM8AoACsAKoAnwCgAKoAgwCFAIIAdQCHAIQAdAB1AIQAVgBgAFUAWABjAGEAVwBYAGEALgA/AD0ALQAuAD0AGAAZACkAEwAUACcADwAQACUACgAMACMABQAGACEAAwAfAAgAAgADAAgAGwAaAB0ALwEwAS0BMwE0ASsBNwE4ASkBOwE8AScBPwFAASUBRAFFASMBSAFKASEBCgEIAQsB5ADiAOUAvgC9AL8AnwCXAKAAggBwAHMAgwCCAHMAdAByAHUAVQBMAE4AVgBVAE4AVwBPAFgALQArAC4AAgABAAMAHAEdARkBAgHzAPYAAwECAfYA4ADNANAA4QDgANAAugCdAKkAuwC6AKkAGQAqACkAKAAnABQAFQAoABQAJgAlABAAEQAmABAAJAAjAAwADQAkAAwAIgAhAAYABwAiAAYAHgAdABoAFgAeABoALgEvAS0BKwEsATIBMwErATIBKQEqATYBNwEpATYBJwEoAToBOwEnAToBJQEmAT4BPwElAT4BIwEkAUMBRAEjAUMBIQEiAUcBSAEhAUcBQQEfASABBQELAQgBBAEFAQgB0gDlAOIA0QDSAOIArAC/AL0AqwCsAL0AnQCUAJUAlgCdAJUAhwCgAJcAhgCHAJcAcQBzAHAAYwB1AHIAYgBjAHIATQBOAEwAPwBYAE8APgA/AE8AHQAuACsAHAAdACsAAQAAAAMA3gHgAQsC3QHfAQcC2wHcAQYC2QHaAQAC1wHYAfkB1QHWAfUB0wHUAe8B0QHSAekBvAG+Ac0BuwG9Ac8BuQG6AcsBtwG4AckBtQG2AccBswG0AcUBsQGyAcMBrwGwAcEBmgGcAawBmQGbAaoBlwGYAakBlQGWAacBkgGTAaUBkAGRAaMBjQGOAaEBiwGMAZ8BcAFyAYQBbwFxAYYBbQFuAYIBawFsAYABaQFqAX4BZwFoAXwBDQLeAQsCCgLdAQcCAQLbAQYC+wHZAQAC9gHXAfkB8AHVAfUB7AHTAe8B5gHRAekBzgG8Ac0BzAG7Ac8BygG5AcsByAG3AckBxgG1AccBxAGzAcUBwgGxAcMBwAGvAcEBrQGaAawBqwGZAaoBqAGXAakBpgGVAacBpAGSAaUBogGQAaMBoAGNAaEBngGLAZ8BhQFwAYQBgwFvAYYBgQFtAYIBfwFrAYABfQFpAX4BewFnAXwBzgHNAeABzAHPAd8BygHLAdwByAHJAdoBxgHHAdgBxAHFAdYBwgHDAdQBwAHBAdIBrQGsAb4BqwGqAb0BqAGpAboBpgGnAbgBpAGlAbYBogGjAbQBoAGhAbIBngGfAbABhQGEAZwBgwGGAZsBgQGCAZgBfwGAAZYBfQF+AZMBewF8AZEBeQF6AY4B3wHPAd4B3AHLAd0B2gHJAdsB2AHHAdkB1gHFAdcB1AHDAdUB0gHBAdMB0AG/AdEBvQGqAbwBugGpAbsBuAGnAbkBtgGlAbcBtAGjAbUBsgGhAbMBsAGfAbEBrgGdAa8BmwGGAZoBmAGCAZkBlgGAAZcBkwF+AZUBkQF8AZIBjgF6AZABzwHOAd4BywHMAd0ByQHKAdsBxwHIAdkBxQHGAdcBwwHEAdUBwQHCAdMBvwHAAdEBqgGtAbwBqQGrAbsBpwGoAbkBpQGmAbcBowGkAbUBoQGiAbMBnwGgAbEBnQGeAa8BhgGFAZoBggGDAZkBgAGBAZcBfgF/AZUBfAF9AZIBegF7AZABBwLfAQ0CBgLcAQoCAALaAQEC+QHYAfsB9QHWAfYB7wHUAfAB6QHSAewB4wHQAeYBzwG9Ac4BywG6AcwByQG4AcoBxwG2AcgBxQG0AcYBwwGyAcQBwQGwAcIBvwGuAcABqgGbAa0BqQGYAasBpwGWAagBpQGTAaYBowGRAaQBoQGOAaIBnwGMAaABhgFxAYUBggFuAYMBgAFsAYEBfgFqAX8BfAFoAX0BegFmAXsB3gHOAeAB3QHMAd8B2wHKAdwB2QHIAdoB1wHGAdgB1QHEAdYB0wHCAdQB0QHAAdIBvAGtAb4BuwGrAb0BuQGoAboBtwGmAbgBtQGkAbYBswGiAbQBsQGgAbIBrwGeAbABmgGFAZwBmQGDAZsBlwGBAZgBlQF/AZYBkgF9AZMBkAF7AZEBjQF5AY4BDQLfAd4BCgLcAd0BAQLaAdsB+wHYAdkB9gHWAdcB8AHUAdUB7AHSAdMB5gHQAdEBzgG9AbwBzAG6AbsBygG4AbkByAG2AbcBxgG0AbUBxAGyAbMBwgGwAbEBwAGuAa8BrQGbAZoBqwGYAZkBqAGWAZcBpgGTAZUBpAGRAZIBogGOAZABoAGMAY0BhQFxAXABgwFuAW8BgQFsAW0BfwFqAWsBfQFoAWkBewFmAWcBZgF6AXMBZQFmAXMBegF5AXQBcwF6AXQBDQILAhECDAINAhECCgIHAhACCAIKAhACAQIGAgUCAgIBAgUC+wEAAv8B/AH7Af8B9gH5AfoB9wH2AfoB8AH1AfQB8QHwAfQB7AHvAe4B6gHsAe4B5gHpAegB5AHmAegBhwF4AYwBXwFeAXIBXAFbAXEBVwFaAW4BVAFWAWwBUAFRAWoBTgFNAWgBZAFjAWYBDwIQAgcCBAIFAgYC/gH/AQAC8wH0AfUB7QHuAe8B6QHnAegB4wHhAeIBjQGMAXgBdwGNAXgBigGJAYsBcAFxAVsBYQFwAVsBbwFuAVoBWQFvAVoBbQFsAVYBVQFtAVYBawFqAVEBUgFrAVEBaQFoAU0BTAFpAU0BZwFmAWMBYgFnAWMBBwINAg4CDwIHAg4CBgIKAgkCBAIGAgkCAAIBAgMC/gEAAgMC+QH7Af0B+gH5Af0B9QH2AfgB8wH1AfgB7wHwAfIB7QHvAfIB6QHsAesB5wHpAesB4wHmAeUB4QHjAeUBeQGNAXcBdgF5AXcBiQGIAYsBYQFgAXABWQFdAW8BVQFYAW0BUgFTAWsBTAFPAWkBYgFLAWcBngGdAZQBjwGeAZQBdgF1AXkBDAIOAg0CCAIJAgoCAgIDAgEC/AH9AfsB9wH4AfYB8QHyAfAB6gHrAewB5AHlAeYBjAGLAYgBhwGMAYgBcgFwAWABXwFyAWABcQFvAV0BXAFxAV0BbgFtAVgBVwFuAVgBbAFrAVMBVAFsAVMBagFpAU8BUAFqAU8BaAFnAUsBTgFoAUsBZQFkAWYBiwGeAY8BigGLAY8BdQF0AXkB'],fog:['hOizCbJNuOhnCbVNeujQCbVNrOiBCbZNa+j+CbpNZ+gXCrxNAukwCb9N9ehCCb9NXOhWCsRNWuhnCsZNU+ilCs9NUuiwCtBNSej7CthNSOgAC9lNdekBCdpNc+kDCdpNien8CN5NfukECd5NRulHCd9NEumCCd9N5ujQCd9NvegTCt9NmOhkCt9Nd+itCt9NWOj+Ct9NROgzC99NQ+hJC+JNROhLC+NNS+iXC+9NVuikC/VNDeryCAJOcOjeCwhOXertCBhOl+j/Cx1OsugjDCtOu+roCDNOOOvhCEtORuvgCE1OeOvdCFdOW+voCFdOCusECVhOx+owCVlOhOpcCVlOUOqWCVlOHerQCVlO9OkUCllOzOlXCllOqumfClpOiOnnClpObOkyC1pOT+l9C1pON+nKC1pOIOkWDFpOD+lgDFpOFOlhDFtO0OvYCGNO4OvYCGROTOzSCG5OhezXCHhO3uzVCIFO4e0MCb5OkO0ZCb5ONu0sCb5O3uw9Cb9OjexaCb9OPuxzCcBO++ueCcBOvOvCCcFOiOv9CcFOWessCsFOMetwCsFODeunCsFO6+rvCsFOzuotC8FOsep4C8FOluq7C8FOfuoIDMFOaOpODMFOWuqJDMFO2e0sCdFO3u03CdlOveqTDOBOxO1PCeNO2O1pCfVOve10CflOEO6wCSZPwe3ICSdPcu3hCSdPM+0FCihP8+wpCihPxOxZCihPluyICihPcuzACihPTuz4CilPMOw2CylPE+xzCylP+Ou2CylP3ev6CylPxutADClPr+uGDClPpuusDClPDe7ZCTVPDO7hCThPCO4CCkRPBu4QCklPAu4sClBP/u1GClZP++1aCltPouypDFxP9+11CmNP9e2FCmVP7u2wCmtP7e27Cm1P6O3gCnNP5+3nCnRP3+0fC3lP3u0iC3lP2e1HC31P0+1QC31Pte2OC31Pm+3AC31PgO0DDH1Pae08DH1PUu2DDH1PSu2aDH1P2O1QC35P1+1RC35PZO2CDIFPY+2FDIFPzu2PC4JPzu2TC4NPxu3DC4ZPxe3IC4ZPm+0+DIdPme1FDIdPtu0FDIhPtO0MDIhP','QAA/AFUAQgBBAFcARABDAFkARgBFAFsASABHAF0ASgBJAF8ATABLAGEAEgARACoAFAATACwAFgAVAC4AGAAXADAAVgBAAFUAWABCAFcAWgBEAFkAXABGAFsAXgBIAF0AYABKAF8AYgBMAGEAKwASACoALQAUACwALwAWAC4AMQAYADAAXgBdAHYAYABfAHgAYgBhAHoAKQAoAEEAKwAqAEMALQAsAEUALwAuAEcAMQAwAEkAMwAyAEsAeABfAHcAegBhAHkAQQAoAEAAQwAqAEIARQAsAEQARwAuAEYASQAwAEgASwAyAEoATQA0AEwAXwBeAHcAYQBgAHkAYwBiAHsAKAAnAEAAKgApAEIALAArAEQALgAtAEYAMAAvAEgAMgAxAEoANAAzAEwAVwBBAFYAWQBDAFgAWwBFAFoAXQBHAFwAXwBJAF4AYQBLAGAAYwBNAGIAKgARACkALAATACsALgAVAC0AMAAXAC8AdwBeAHYAeQBgAHgAewBiAHoAQAAnAD8AQgApAEEARAArAEMARgAtAEUASAAvAEcASgAxAEkATAAzAEsAVgBBAEAAWABDAEIAWgBFAEQAXABHAEYAXgBJAEgAYABLAEoAYgBNAEwAKwATABIALQAVABQALwAXABYAdwB2AH4AgQB3AH4AeQB4AIQAhwB5AIQAewB6AIYAfwB7AIYAPgA9AFAAUgA+AFAATQBjAFEATgBNAFEAIAAjACgAHAAbADIAIgAhADQAgQCCAHcAhwCIAHkAfwCAAHsAUgBTAD4AZABRAGMAJQAmACcAKAApAB4AIAAoAB4AMgAzAB0AHAAyAB0ANQAiADQAZQBWAFUAWABXAGgAaQBYAGgAWgBZAG0AbgBaAG0AXABbAHEAcgBcAHEAbABkAGMAOgA7AD0APwAnACYANwA/ACYANABNADYANQA0ADYADwAOABEAAwABABMABQAEABUACwAKABcAZwBoAFcAawBtAFkAcABxAFsAdgBdAHQAdQB2AHQAYwB7AHwAbABjAHwAOwA8AD0APgA/ADcAOAA+ADcADgAQABEAEgATAAEABwASAAEAFAAVAAQAAgAUAAQAFgAXAAoACQAWAAoAGQANABgAVwBWAGYAZwBXAGYAWQBYAGoAawBZAGoAWwBaAG8AcABbAG8AXQBcAHMAdABdAHMAOAA5AD4ABwAGABIAAgAAABQACQAIABYADQAMABgAfQB+AHYAgwCEAHgAhQCGAHoATwBQAD0AVQA/AFQAJwAoACMAJAAnACMAMQAyABsAGgAxABsAMwA0ACEAHwAzACEAZQBmAFYAaQBqAFgAbgBvAFoAcgBzAFwAPQA+ADkAOgA9ADkATgA2AE0AEQASAAYADwARAAYAEwAUAAAAAwATAAAAFQAWAAgABQAVAAgAFwAYAAwACwAXAAwAdQB9AHYAeAB3AIIAgwB4AIIAegB5AIgAhQB6AIgAgAB8AHsAPABPAD0APwA+AFMAVAA/AFMAJAAlACcAKQARABAAHgApABAAGAAxABoAGQAYABoAHwAdADMA'],bulb:['juYbFlZFsOYbFlhFSOYZFltF9OYZFl1FJuYZFl5FEOcQFmJFy+UUFnJFveUUFnVFZ+fzFXdFbefxFXlFe+frFX5FZ+fwFX5F9eYNFn9Fj+YMFoBFKeYLFoBFvuUOFoFFmuUQFoFFwOfQFZlFVeUHFpxF2ufHFaZFNuX0Fa1FCei1FcFFAeXVFclFSeibFe5FTOiaFfBFT+iYFfJFSeiZFfJF2uevFfNFa+fEFfRF+ebhFfVFk+bgFfVFLebfFfZFx+XfFfdFXOXiFfdFBOXCFfdFvuSpFfdFruSeFQRGk+SIFR9GiOh9FSZGXeReFVNGuehiFV1GvuhfFWNGwehdFWdGuehfFWdGSuh1FWhG2+eKFWlGbOegFWlG/ea2FWpGl+a1FWtGMea0FWtGyuWzFWxGZOWyFW1GDeWSFW1GtuRzFW1GX+RTFW1GRuRKFW1G7Og8FahGGOQWFa5GA+koFdNGxOg4FdNGWuhHFdRG6+dcFdVGfOdyFdZGDeeIFddGrOaDFddGRuaCFdhG4OWBFdlGeuWAFdlGKuVhFdpG0uRBFdpGe+QiFdpGJOQCFdtG/uPkFNtGE+kZFfVG7uO/FP5GL+n5FD9H0OgRFT9HZeggFUBH++cuFUFHjOdEFUJHHedaFUNHvOZUFURHXOZQFUVH9uVPFUVHkOVOFUZHQOUvFUdH7+QQFUdHmOTwFEdHQeTQFEhHAeSeFEhH0ON2FEhHMun0FExHyONeFGRHR+nPFKtH2+jqFKtHcej5FKxHBugHFa1HR+nOFK5HnOcWFa5HLecrFa9HzOYmFbBHbOYiFbFHDOYdFbJHpuUcFbNHVeX9FLNHBeXdFLRHtOS+FLVHXeSeFLVHHuRsFLVH3uM5FLVHteMZFLVHsOPoE/lHTumvFBdI5ujDFBdIfOjRFBlIEujgFBlIp+fvFBpIPef9FBtITemtFBxI3Ob5FB1IfOb0FB1IHObvFB9IvOXqFCBIa+XKFCBIG+WrFCFIyuSMFCFIeuRtFCJIOuQ6FCJI+uMIFCJIu+PVEyJIrePKEyJIsuOHE3NIRemMFHpIAOmZFHpIneihFHtIM+iwFH1IyOe+FH1IXufNFH5IBefEFIBIpebAFIFIRea7FIJI5OW2FINIm+WYFIRIS+V4FIRI+uRZFIVIquQ6FIVIcOQMFIZIMOTZE4ZI8OOnE4ZItON3E4ZItuNvE5FINel3FLxILulsFN1IGulwFN1It+h4FN5IVOiAFN9I6ueOFOBIf+edFOJIJ+eUFONIzuaMFORIbuaHFOVIDeaCFOZIxOVkFOdIeuVFFOhIKuUmFOhI2uQHFOlIoOTZE+lIZuSrE+lIJuR4E+lI5uNGE+pIyuMlE+pIIuliFP1IBulKFEFJ0OhOFEFJbuhWFEJJC+heFENJoedtFEVJSOdkFEZJ7+ZbFEdJluZTFEhJNuZOFElJ7+PoEklJ7eUwFEpJo+URFEtJWuXzE0xJCeXUE01Jz+SmE01JleR4E01JW+RKE01JHOQXE01J8OPmEk1J4egzFIJJy+gnFKVJh+gtFKVJJeg1FKZJJOTAEqZJwuc8FKdJaec0FKlJEOcrFKpJuOYiFKtJX+YaFK1JFub7E65JzOXdE65Jg+W/E69JOeWhE7BJ/+RzE7BJxeRFE7FJi+QXE7FJUeTpErFJKuS8ErFJougRFNlJ6unuE+BJy+nzE+BJMerjE+RJSOreE+dJfen4E+1Jben5E/BJjerNE/pJOurYE/tJ1unmE/xJcun0E/1JSOn0E/1JnOrJE/5JaeSdEv5JfugBFP9JU+gFFABKoerIEwFK8ecMFAFKoecBFANKSOf4EwRK7+bwEwVKl+bnEwZKVebKEwdKC+asEwhKwuWOEwlKeOVwEwpKROVHEwpKCuUZEwpK0OTrEgtKluS9EgtKdeSZEgtKH+nvEwxKCunqExdKYuj2ExxK4Oq4Ex5KouSUEjRK0+jgEzZKD+upEz5KHuujE0hKKejkE0pKK+ueE1NKFuugE1NKu+qnE1RKHOjgE1RKYOquE1VK++m8E1VKl+nKE1ZKPunLE1dK5ejNE1lKpejSE1lK0uSXEllKEujbE1tK0OfRE1xKgOfFE11KJ+e9E19Kzua0E2BK2uSWEmBKjOaYE2FKSuZ7E2JKAeZdE2NKt+U/E2RKg+UWE2RKTuXtEmRKFOW/EmVK4OSWEmVKjejKE25K4OfBE3tKVuuKE3xKGOWeEoZKvueyE4xKOuWnEpZKoOekE5tKVuWtEqRKfet0E6xKMut9E61K1+qEE61KfOqLE65KIOqSE69KvOmgE7BKY+miE7FKCumjE7JKseilE7NKTuitE7RKYOeME7VKXeeLE7ZKieXAErhKU+eJE7lKh+tuE7pKBueBE7pKjeXBErpKxOZlE7tKguZIE7xKQOYsE71K9uUOE71KwuXlEr5Km+XHEr5Kw+XZEslKEed3E8tKy+XeEstKBOdvE85K+eX3EtRK1eZVE9ZKB+YAE9ZKweZKE9lKluY2E9xKPOYQE9xKVOYaE91KfuYqE95Kn+teE+VKIuh8E/pKretVE/1KsOtSEwVLputTEwVLTutaEwZL8+phEwdLmOpoEwhLPOpvEwhL4el2EwlLiOl4EwpLL+l6EwtL1uh7Ew1Lfeh9Ew5LLehxEw9LF+huExBLBOhKEz9Ly+sxE1VLzOsxE1ZLdOs4E1ZLIus5E1dLx+pAE1hLbOpHE1lLEOpOE1lLwulLE1tLaelNE1xLEOlOE11LtuhQE15LcOhCE2BLIeg2E2FL+OcwE2JL8OcVE4dL2esQE6ZLmesWE6ZLSOsXE6dL9uoYE6hLm+ofE6lLQOomE6pL8ekjE6tLoukfE6xLSekhE61L8OgjE69LqugVE7BLZOgHE7FLFOj8ErNL6Of1ErNL2esBE81L5ufYEtxL2evxEvZLv+vzEvdLbev0EvdLHOv2EvhLyur3EvlLb+r+EvpLIOr7EvtL0un3EvxLg+n0Ev5LKun1Ev9L5OjoEgBMnejaEgJMV+jMEgNMCOjBEgRM5OexEgVM0+vhEiFM6eeTEidMzOvREkdMk+vSEkhMQevTEklM8OrVEklMnurWEkpMUOrTEktMAerPEk1MsunMEk5MY+nIEk9MHem7ElFM1+itElJMkeifElNMS+iSElVMEOh4ElZM7udoElZM9udQEm9Mvuu5EnVMteusEo9MhuusEpBMNOuuEpFM4+qvEpJMnuqoEpNMT+qkEpRMAOqhEpVMsemdEpdMdOmOEphMLumBEplM6OhzEptMouhlEpxMb+hOEp1MNeg0Ep5MA+geEp9MCOgUEqpMpuuaErFMkeuGEthMeeuHEthMJ+uIEtlM4uqBEtpMnep5EtxMTup2Et1M/+lyEt5MwuljEt9MhelVEuFMP+lHEuJM+Og5EuNMxugiEuRMk+gLEuVMWejxEeZMJOjaEedMiOt+EuhMLOjSEfFMcOtuEghNZetmEhlNXutgEiFNJ+taEiJN4epSEiNNnOpKEiRNTepHEiVNEOo4EidN0+kqEihNlukbEilNT+kNEitNHen2ESxN6ujfES1Nt+jIES1NfeiuES5NVuiSES9NXOiOETRNQ+tKEj9NJus2EllNHeswEmFNEespEmtN4eokEmxNm+ocEm1NXuoNEm5NIer+EXBN5OnwEXFNpunhEXJNdOnKEXNNQemzEXRNDumcEXVN3OiFEXZNs+hoEXZNoOhaEXZN/OoZEntN7+oQEoVN2uoEEpFNxerwEZ9NvurrEaJNqOraEa1Nk+rVEa1N+ugwEa1NVurHEa9NGeq4EbBN7emlEbFNnerSEbJNuumOEbJNiOl3EbNNVelgEbNNmerPEbRNMulJEbRNCuksEbRNBukpEbRND+kpEbhNFOkqEblNd+q7EcBNauqyEcZNTuqlEcxNWOkwEc5NbOk4EdFNP+qYEdJNLuqOEdNNiek8EdhNGup+EdlNCOp2EdlNoOlJEdlN2eleEdxN7OlkEd1NuelNEd5N','vAC9ANAAuAC5AMwAswC0AMgArwCwAMQAagBrAH4AZgBnAHoAYgBjAHUAIAAhADMAHAAdAC8AzwC8ANAAywC4AMwAxwCzAMgAwgCvAMQAfQBqAH4AeQBmAHoAdABiAHUAMgAgADMALgAcAC8A6gDrAA4B5gDnAAkBkACRAKUAjACNAKEAiACJAJ0ARgBHAFgAQgBDAFQAPgA/AFAADwHsABABCwHoAAwBBgHkAAcBpgCSAKcAogCOAKMAngCKAJ8AmgCGAJsAVQBEAFYAUQBAAFIATQA8AE4A7ADtABAB6ADpAAwB5ADlAAcBkgCTAKcAjgCPAKMAigCLAJ8AhgCHAJsARABFAFYAQABBAFIAPAA9AE4AzQC6AM4AyQC2AMoAxQCxAMYAfwBsAIAAewBoAHwAdwBkAHgAcgBfAHMANAAiADUAMAAeADEALAAaAC0ADQHqAA4BCAHmAAkBqACUAKkApACQAKUAoACMAKEAnACIAJ0AVwBGAFgAUwBCAFQATwA+AFAALQELAQwBuwCmAKcAtwCiAKMAsgCeAJ8ArgCaAJsAaQBVAFYAZQBRAFIAYABNAE4AHwANAA4ADQEOAS8BCAEJASoBqACpAL0ApAClALkAoAChALQAnACdALAAVwBYAGsAUwBUAGcATwBQAGMACwAMAB0ALQEMAS4BuwCnALwAtwCjALgAsgCfALMArgCbAK8AaQBWAGoAZQBSAGYAYABOAGIAHwAOACAAzwDQAO8AywDMAOsAxwDIAOcAwgDEAOMAfQB+AJEAeQB6AI0AdAB1AIkAMgAzAEMALgAvAD8A6wDMAOwA5wDIAOgA4wDEAOQAkQB+AJIAjQB6AI4AiQB1AIoAhQBxAIYAQwAzAEQAPwAvAEAAOwArADwAzQDOAO0AyQDKAOkAxQDGAOUAfwCAAJMAewB8AI8AdwB4AIsAcgBzAIcANAA1AEUAMAAxAEEALAAtAD0ALwEOATABKgEJASwBuQClALoAtAChALYAsACdALEAawBYAGwAZwBUAGgAYwBQAGQAXgBMAF8AHQAMAB4A7QDOAO4A6QDKAOoA5QDGAOYAkwCAAJQAjwB8AJAAiwB4AIwAhwBzAIgARQA1AEYAQQAxAEIAPQAtAD4AMAEOAQ8BLAEJAQsBugClAKYAtgChAKIAsQCdAJ4ArQCZAJoAbABYAFkAaABUAFUAZABQAFEAXwBMAE0AHgAMAA0ADAENAS4BpwCoALwAowCkALgAnwCgALMAmwCcAK8AVgBXAGoAUgBTAGYATgBPAGIADgAPACAAzgC7AM8AygC3AMsAxgCyAMcAwQCuAMIAgABtAIEAfABpAH0AeABlAHkAcwBgAHQAMQAfADIALQAbAC4AzgDPAO4AygDLAOoAxgDHAOYAwQDCAOEAgACBAJQAfAB9AJAAeAB5AIwAcwB0AIgANQA2AEYAMQAyAEIALQAuAD4ADgHrAA8BCQHnAAsBpQCRAKYAoQCNAKIAnQCJAJ4AmQCFAJoAWABHAFkAVABDAFUAUAA/AFEATAA7AE0AzADNAOwAyADJAOgAxADFAOQAfgB/AJIAegB7AI4AdQB3AIoAcQByAIYAMwA0AEQALwAwAEAAKwAsADwAzAC5AM0AyAC0AMkAxACwAMUAfgBrAH8AegBnAHsAdQBjAHcAcQBeAHIAMwAhADQALwAdADAAEAHtABEBDAHpAA0BBwHlAAgBpwCTAKgAowCPAKQAnwCLAKAAmwCHAJwAVgBFAFcAUgBBAFMATgA9AE8AzgC6ALsAygC2ALcAxgCxALIAwQCtAK4AgABsAG0AfABoAGkAeABkAGUAcwBfAGAAMQAeAB8ALQAaABsALgENAS8BvACoAL0AuACkALkAswCgALQArwCcALAAagBXAGsAZgBTAGcAYgBPAGMAIAAPACEAHAALAB0AzwC7ALwAywC3ALgAxwCyALMAwgCuAK8AfQBpAGoAeQBlAGYAdABgAGIAMgAfACAALgAbABwA7gDPAO8A6gDLAOsA5gDHAOcA4QDCAOMAkAB9AJEAjAB5AI0AiAB0AIkARgA2AEcAQgAyAEMAPgAuAD8ADwHrAOwACwHnAOgABgHjAOQApgCRAJIAogCNAI4AngCJAIoAmgCFAIYAVQBDAEQAUQA/AEAATQA7ADwA7ADNAO0A6ADJAOkA5ADFAOUAkgB/AJMAjgB7AI8AigB3AIsAhgByAIcARAA0AEUAQAAwAEEAPAAsAD0AzQC5ALoAyQC0ALYAxQCwALEAfwBrAGwAewBnAGgAdwBjAGQAcgBeAF8ANAAhACIAMAAdAB4AEQHtAO4ADQHpAOoACAHlAOYAqACTAJQApACPAJAAoACLAIwAnACHAIgAVwBFAEYAUwBBAEIATwA9AD4ALQEsAQsBuwC6AKYAtwC2AKIAsgCxAJ4ArgCtAJoAbQBsAFkAaQBoAFUAZQBkAFEAYABfAE0AHwAeAA0ALgEvATgBOwEuATgBMwEoASoBXgBxAGEAXQBeAGEAKQAoACsAOwE8AS4BbwCCAIEAcABhAHEAJwA3ADYAKgApACsA7gDvAAQBCgHuAAQB4QDjAP0A+QDhAP0AqQCUAJUAlgCpAJUAhQCZAJcAhACFAJcAOwBMAEkAOgA7AEkABQADAAwASgBaAFkADgANAAAAAgAOAAAAAgAEAA4AMgE0ATABOQE3ASwBrQDBAMAAvwCtAMAAEQHuAAoBEgERAQoB+QDzAOEAmACXAJkASwBJAEwABwAQAA8ADAALAAgABQAMAAgADwEQAScBKwEPAScBBgEHARkBFwEGARkBbQBZAFoAXABtAFoAFQATABsAEgEWAREBqwCYAJkATABeAFsASwBMAFsAIQAPABAAEgAhABAAGgEnARABJQEZAQcBXABuAG0AHAAbABMAEQAcABMAggCDAIEAcQCFAHYAcABxAHYARwA2ADcAOQBHADcAKwA7ADgAKgArADgA7wDQAN8A8ADvAN8AOQBIAEcA0gDAAMEAvQCpALUAvgC9ALUAmQCtAKwAqwCZAKwAIgAhABIAFAAiABIAGQAYABoAwQDhAOAA0gDBAOAAFAEFAQYBqgC1AKkAFAAWACIAGAAXABoAEAERARgBGgEQARgBBwEIASYBJQEHASYBCwAcABEACgALABEAPQE6AS0BNgA1ACQAJQA2ACQA9QAEAe8A4wAGAQUB/QDjAAUBlgCqAKkADQAMAAMAAQANAAMA0QDfANAANgE4AS8BNQEzASoB0AC9AMMA0QDQAMMALAArACgAJgAsACgADwAOAAQABgAPAAQACgAJAAsAMQEyATABLAEtAToBOQEsAToBNQAiACMAJAA1ACMAFgEYAREBCAEqASgBJgEIASgBXQBbAF4ALQEuATwBPQEtATwBgQBtAG4AbwCBAG4AJQAnADYAlACBAIMAlQCUAIMAhAB2AIUAOgA4ADsA8AD1AO8AWQBHAEgASgBZAEgAAQAAAA0ALwEwATQBNgEvATQBKgEsATcBNQEqATcBvgDDAL0AvwCsAK0AGgAsACYAGQAaACYA8wDgAOEABgAHAA8ACQAIAAsAMAEPASsBMQEwASsBFwEUAQYBFgAjACIAGwAaABcAFQAbABcAvwHAAdABuwG8AcwBtwG4AcgBegF7AYsBdgF3AYcBcgFzAYMBIwEkAUsBHwEgAUcBzwG/AdABywG7AcwBxwG3AcgBigF6AYsBhgF2AYcBggFyAYMBSgEjAUsBRgEfAUcBmgGbAasBlgGXAacBkgGTAaMBWAFZAWcBVAFVAWMB2wDcAAABrAGcAa0BqAGYAakBpAGUAaUBaAFaAWkBZAFWAWUBYAFSAWEBnAGdAa0BmAGZAakBlAGVAaUBWgFbAWkBVgFXAWUBUgFTAWEBzQG9Ac4ByQG5AcoBiAF4AYkBhAF0AYUBgAFwAYEBSAEhAUkBRAEdAUUBqgGaAasBpgGWAacBogGSAaMBZgFYAWcBYgFUAWMB/wDbAAABvgGsAa0BugGoAakBtgGkAaUBeQFoAWkBdQFkAWUBcQFgAWEBIgEBAQIBHgH8AP4AqgGrAbwBpgGnAbgBZgFnAXcBYgFjAXMB/wAAASABvgGtAb8BugGpAbsBtgGlAbcBeQFpAXoBdQFlAXYBcQFhAXIBIgECASMBHgH+AB8BzwHQAeEBywHMAdwBigGLAZsBhgGHAZcBggGDAZMBSgFLAVkBRgFHAVUBQgFDAVEB4QHQAeMB3AHMAd0BmwGLAZwBlwGHAZgBkwGDAZQBWQFLAVoBVQFHAVYBUQFDAVIBzQHOAd8ByQHKAdkBiAGJAZkBhAGFAZUBgAGBAZEBSAFJAVcBRAFFAVMBvAGrAb0BuAGnAbkBdwFnAXgBcwFjAXQBbwFfAXABIAEAASEBHAH7AB0B3wHOAeAB2QHKAdsBmQGJAZoBlQGFAZYBkQGBAZIBVwFJAVgBUwFFAVQBvQGrAawBuQGnAagBtQGjAaQBeAFnAWgBdAFjAWQBcAFfAWABIQEAAQEBHQH7APwArQGuAb8BqQGqAbsBpQGmAbcBaQFqAXoBZQFmAXYBYQFiAXIB/gD/AB8BzgG+Ac8BygG6AcsBiQF5AYoBhQF1AYYBgQFxAYIBSQEiAUoBRQEeAUYBzgHPAeABygHLAdsBiQGKAZoBhQGGAZYBgQGCAZIBSQFKAVgBRQFGAVQBqwGbAawBpwGXAagBowGTAaQBZwFZAWgBYwFVAWQBXwFRAWABAAHcAAEB0AHRAeMBzAHNAd0BiwGMAZwBhwGIAZgBgwGEAZQBSwFMAVoBRwFIAVYBQwFEAVIB0AHAAdEBzAG8Ac0ByAG4AckBiwF7AYwBhwF3AYgBgwFzAYQBSwEkAUwBRwEgAUgBQwEcAUQBrQGdAa4BqQGZAaoBpQGVAaYBaQFbAWoBZQFXAWYBYQFTAWIB/gDaAP8AzgG9Ab4BygG5AboBiQF4AXkBhQF0AXUBgQFwAXEBSQEhASIBRQEdAR4BvwGuAcABuwGqAbwBtwGmAbgBegFqAXsBdgFmAXcBcgFiAXMBHwH/ACABzwG+Ab8BywG6AbsBxwG2AbcBigF5AXoBhgF1AXYBggFxAXIBSgEiASMBRgEeAR8B4AHPAeEB2wHLAdwBmgGKAZsBlgGGAZcBkgGCAZMBWAFKAVkBVAFGAVUBrAGbAZwBqAGXAZgBpAGTAZQBaAFZAVoBZAFVAVYBYAFRAVIB4wHRAeQB3QHNAd8BnAGMAZ0BmAGIAZkBlAGEAZUBWgFMAVsBVgFIAVcBUgFEAVMBzQG8Ab0ByQG4AbkBiAF3AXgBhAFzAXQBgAFvAXABSAEgASEBRAEcAR0BqgGZAZoBpgGVAZYBogGRAZIBZgFXAVgBYgFTAVQB/wDaANsAvgG9AawBugG5AagBtgG1AaQBeQF4AWgBdQF0AWQBcQFwAWABIgEhAQEBHgEdAfwAfQFuAW8BHAFDASkBGwEcASkBQwFCAT4BKQFDAT4B4AHhAfIB9QHgAfIB2wHcAeoB6QHbAeoBUQFfAVAB+AD3APsA6wHsAeMB8AHuAd0BAgEBAfEA8gACAfEA/gD8AOIA3gD+AOIA4wHkAecB6wHjAecB3QHfAfEB8AHdAfEB3gHYAdkBoAGQAZEB8gD2AAIB2gD+AN4A2QDaAN4AwgHSAdEBxAHDAbUBfgGNAYwBPwFNAUwB9QHzAeAB6QHoAdsBnwGvAa4BXQFrAWoBXgFQAV8B+gD4APsAwAGuAa8BsQHAAa8BogGjAbMBsgGiAbMBewFqAWsBbQF7AWsBXwFvAWwBXgFfAWwB+wAcARUB+gD7ABUBxwHIAdUB1AHHAdUB1wDYANwA1gHVAcgB2ADdANwA5AHRAdIB2gHkAdIBnQGMAY0BjgGdAY0BWwFMAU0BTgFbAU0B1gDVANoAsQHBAcABowG1AbQBswGjAbQBbQF8AXsB2gHlAeQBjgGeAZ0BTgFcAVsB2wDaANUA0wDbANUAsAGhAaIBIwECAQMBEwEjAQMBtgHHAcYBxQG2AcYBQQFAAUIB0wHGAccBTwFBAUIB0wDUANsA7wHyAeEB7QHqAdwB/AD7APcA9AD8APcAyAHJAdcB1gHIAdcBjwF/AYABbwGAAX8BfQFvAX8B5gHnAeQB9AHxAd8B4gHeAdkBkQGiAaEBoAGRAaEB9gADAQIBtQG2AcUBxAG1AcUBsgGwAaIBbgFsAW8BJAEjARMBGwEVARwBQAE+AUIB1AHTAccBQgFRAVABTwFCAVAB3ADbANQA1wDcANQA4QHjAewB7wHhAewB3AHdAe4B7QHcAe4BAQHcAN0A8QABAd0A9ADiAPwAyQHZAdgB1wHJAdgBgAGRAZABjwGAAZAB2QDWANoA0QHAAcEBwgHRAcEBwwG0AbUBjAF7AXwBfgGMAXwBPwFMASQB5QHmAeQB3wHgAfMB9AHfAfMB2QHbAegB4gHZAegBrgGdAZ4BnwGuAZ4BagFbAVwBXQFqAVwB'],well:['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AABVBvIteOxVBvIteOxMF/Itit9MF/ItAABjBkQweOxjBkQweOziFkQwbd/iFkQwAABtBpUyeOxtBpUyeOwWFpUyK98WFpUyAABxBuY0eOxxBuY0eOy3FOY0zN63FOY0eOw9Eiw3bt49Eiw3eOw2EjI3bt42EjI3AAByBjg3eOxyBjg3eOwsEjg3bd4sEjg3eOxmDo04dd5mDo04AAByBqU4eOxyBqU4eOwODaw4lN4ODaw4eOw5DK04st45DK04eOxyBq84eOx6Bq84eOyIBq84eOyUBq84eOyqBq84eOzFBq84eOz0Bq84eOwoB684eOyAB684eOzNB684eOxPCK84eOywCK84eOxSCa84eOzACa84eOx3Cq84eOzvCq84eOy4C684k+NyBq84PeN6Bq84ruKIBq84WuKUBq84z+GqBq84g+HFBq84BOH0Bq84xOAoB684WOCAB684JeDNB684zt9PCK84pt+wCK84X99SCa84P9/ACa84B993Cq847t7vCq84xN64C684AAByBrk4k+NyBrk4AAByBok5muNyBok5AAByBts7t+NyBts7AABzBio+3eNzBio+AAB3BmlAF+R3BmlAAACCBohCceSCBohC','1ADlAOQA1QDmAOUA1gDnAOYA1wDoAOcA2ADpAOgA2QDqAOkA2gDrAOoA2wDsAOsA3ADtAOwA3QDuAO0A3gDvAO4A3wDwAO8A4ADxAPAA4QDyAPEA4gDzAPIA4wD0APMA9QD2APQA9wD4APYA+wD8APgA/QD+APwA/wAAAf4AAwEEAQABBQEGAQQBBwEIAQYBCQEKAQgBCwEMAQoBDwEQAQwBEQESARABFQEWARIBFwEYARYBGwEcARgBHQEeARwBIQEiAR4BJQEmASIBKgErASYBLgEvASsBMgEzAS8BNgE3ATMBOgE7ATcBPAE9ATsBPgE/AT0BQgFDAT8BRAFFAUMBSAFJAUUBSgFLAUkBXAFtAUsBWwFsAW0BWgFrAWwBWQFqAWsBWAFpAWoBVwFoAWkBVgFnAWgBVQFmAWcBVAFlAWYBUwFkAWUBUgFjAWQBUQFiAWMBUAFhAWIBTwFgAWEBTgFfAWABTQFeAV8BTAFdAV4B0wDUAOQA1ADVAOUA1QDWAOYA1gDXAOcA1wDYAOgA2ADZAOkA2QDaAOoA2gDbAOsA2wDcAOwA3ADdAO0A3QDeAO4A3gDfAO8A3wDgAPAA4ADhAPEA4QDiAPIA4gDjAPMA4wD1APQA9QD3APYA9wD7APgA+wD9APwA/QD/AP4A/wADAQABAwEFAQQBBQEHAQYBBwEJAQgBCQELAQoBCwEPAQwBDwERARABEQEVARIBFQEXARYBFwEbARgBGwEdARwBHQEhAR4BIQElASIBJQEqASYBKgEuASsBLgEyAS8BMgE2ATMBNgE6ATcBOgE8ATsBPAE+AT0BPgFCAT8BQgFEAUMBRAFIAUUBSAFKAUkBSgFcAUsBXAFbAW0BWwFaAWwBWgFZAWsBWQFYAWoBWAFXAWkBVwFWAWgBVgFVAWcBVQFUAWYBVAFTAWUBUwFSAWQBUgFRAWMBUQFQAWIBUAFPAWEBTwFOAWABTgFNAV8BTQFMAV4BJwHUANMAJwHVANQAJwHWANUAJwHXANYAJwHYANcAJwHZANgAJwHaANkAJwHbANoAJwHcANsAJwHdANwAJwHeAN0AJwHfAN4AJwHgAN8AJwHhAOAAJwHiAOEAJwHjAOIAJwH1AOMAJwH3APUAJwH7APcAJwH9APsAJwH/AP0AJwEDAf8AJwEFAQMBJwEHAQUBJwEJAQcBJwELAQkBJwEPAQsBJwERAQ8BJwEVAREBJwEXARUBJwEbARcBJwEdARsBJwEhAR0BJwElASEBJwEqASUBJwEuASoBJwEyAS4BJwE2ATIBJwE6ATYBJwE8AToBJwE+ATwBJwFCAT4BJwFEAUIBJwFIAUQBJwFKAUgBJwFcAUoBJwFbAVwBJwFaAVsBJwFZAVoBJwFYAVkBJwFXAVgBJwFWAVcBJwFVAVYBJwFUAVUBJwFTAVQBJwFSAVMBJwFRAVIBJwFQAVEBJwFPAVABJwFOAU8BJwFNAU4BJwFMAU0BBQATABIABgAUABMABwAVABQACAAWABUACQAXABYACgAYABcACwAZABgADAAaABkADQAbABoADgAcABsADwAdABwAEAAeAB0AEQAfAB4AIAAhAB8AIgAjACEAJgAnACMAKAApACcAKgArACkALAAtACsAMAAxAC0AMgAzADEANAA1ADMANgA3ADUAOAA5ADcAOgA7ADkAPAA9ADsAQABBAD0AQgBDAEEARgBHAEMASABJAEcATABNAEkAUABRAE0AVABVAFEAWABZAFUAXQBeAFkAYQBiAF4AZQBmAGIAawBsAGYAbwBwAGwAcQByAHAAhQCWAHIAhACVAJYAgwCUAJUAggCTAJQAgQCSAJMAgACRAJIAfwCQAJEAfgCPAJAAfQCOAI8AfACNAI4AewCMAI0AegCLAIwAeQCKAIsAeACJAIoAdwCIAIkAdgCHAIgAdQCGAIcABAAFABIABQAGABMABgAHABQABwAIABUACAAJABYACQAKABcACgALABgACwAMABkADAANABoADQAOABsADgAPABwADwAQAB0AEAARAB4AEQAgAB8AIAAiACEAIgAmACMAJgAoACcAKAAqACkAKgAsACsALAAwAC0AMAAyADEAMgA0ADMANAA2ADUANgA4ADcAOAA6ADkAOgA8ADsAPABAAD0AQABCAEEAQgBGAEMARgBIAEcASABMAEkATABQAE0AUABUAFEAVABYAFUAWABdAFkAXQBhAF4AYQBlAGIAZQBrAGYAawBvAGwAbwBxAHAAcQCFAHIAhQCEAJYAhACDAJUAgwCCAJQAggCBAJMAgQCAAJIAgAB/AJEAfwB+AJAAfgB9AI8AfQB8AI4AfAB7AI0AewB6AIwAegB5AIsAeQB4AIoAeAB3AIkAdwB2AIgAdgB1AIcAWgAFAAQAWgAGAAUAWgAHAAYAWgAIAAcAWgAJAAgAWgAKAAkAWgALAAoAWgAMAAsAWgANAAwAWgAOAA0AWgAPAA4AWgAQAA8AWgARABAAWgAgABEAWgAiACAAWgAmACIAWgAoACYAWgAqACgAWgAsACoAWgAwACwAWgAyADAAWgA0ADIAWgA2ADQAWgA4ADYAWgA6ADgAWgA8ADoAWgBAADwAWgBCAEAAWgBGAEIAWgBIAEYAWgBMAEgAWgBQAEwAWgBUAFAAWgBYAFQAWgBdAFgAWgBhAF0AWgBlAGEAWgBrAGUAWgBvAGsAWgBxAG8AWgCFAHEAWgCEAIUAWgCDAIQAWgCCAIMAWgCBAIIAWgCAAIEAWgB/AIAAWgB+AH8AWgB9AH4AWgB8AH0AWgB7AHwAWgB6AHsAWgB5AHoAWgB4AHkAWgB3AHgAWgB2AHcAWgB1AHYAeQF3AXYBdwF1AXQBdQFzAXIBcwFxAXABcQFvAW4BbwFHAUYBRwFBAUABQQE5ATgBOQE1ATQBNQExATABMQEtASwBLQEpASgBKQEkASMBJAEgAR8BIAEaARkBGgEUARMBFAEOAQ0BDgECAQEBAgH6APkA+gDSANEA0gDQAM8A0ADOAM0AzgDMAMsAzADKAMkAygDIAMcAyADGAMUAxgDEAMMAxADCAMEAwgDAAL8AwAC+AL0AvgC8ALsAvAC6ALkAugC4ALcAuAC2ALUAtgC0ALMAtACyALEAsgCwAK8AsACuAK0ArgCsAKsArACqAKkAqgCoAKcAqACmAKUApgCkAKMApACiAKEAogCgAJ8AoACeAJ0AngCcAJsAnACaAJkAmgCYAJcAmAB0AHMAdABuAG0AbgBqAGkAagBoAGcAaABkAGMAZABgAF8AYABcAFsAXABXAFYAVwBTAFIAUwBPAE4ATwBLAEoASwBFAEQARQA/AD4APwAvAC4ALwAlACQAJQADAAIAAwABAAAAeQF2AXgBdwF0AXYBdQFyAXQBcwFwAXIBcQFuAXABbwFGAW4BRwFAAUYBQQE4AUABOQE0ATgBNQEwATQBMQEsATABLQEoASwBKQEjASgBJAEfASMBIAEZAR8BGgETARkBFAENARMBDgEBAQ0BAgH5AAEB+gDRAPkA0gDPANEA0ADNAM8AzgDLAM0AzADJAMsAygDHAMkAyADFAMcAxgDDAMUAxADBAMMAwgC/AMEAwAC9AL8AvgC7AL0AvAC5ALsAugC3ALkAuAC1ALcAtgCzALUAtACxALMAsgCvALEAsACtAK8ArgCrAK0ArACpAKsAqgCnAKkAqAClAKcApgCjAKUApAChAKMAogCfAKEAoACdAJ8AngCbAJ0AnACZAJsAmgCXAJkAmABzAJcAdABtAHMAbgBpAG0AagBnAGkAaABjAGcAZABfAGMAYABbAF8AXABWAFsAVwBSAFYAUwBOAFIATwBKAE4ASwBEAEoARQA+AEQAPwAuAD4ALwAkAC4AJQACACQAAwAAAAIA'],tail:['AAAEGhmvAAAFGhmv3+YEGhmvieYEGhmvqOUFGhmvAAAAGhyvVeUAGhyvAAD4GSGvx+f4GSGvAAD0GSOvg+T0GSOvAADzGSSvJ+jzGSSvAADpGSuvMOTpGSuvAADhGTCvE+nhGTCvAADYGTavgenYGTavAADQGTuvduPQGTuvAADHGUGvb+rHGUGvAAC+GUev7uq+GUevAAC6GUmvH+O6GUmvAACvGVCv3euvGVCvAACmGVavbOymGVavAACaGV6vYe2aGV6vAACVGWKvh+KVGWKvAACSGWSvA+6SGWSvAACJGWmvB++JGWmvAACCGW6vwe+CGW6vAAB8GXKv3fB8GXKvAAB3GXWvs/F3GXWvAAB0GXev6PJ0GXevAAByGXiv2PNyGXivAABxGXmvGvVxGXmvAABvGXqvAABwGXqvhP9vGXqv6v5vGXqv8/1vGXqvv/xvGXqvxvtvGXqvkPpvGXqvlflvGXqvWvhvGXqvWvdwGXqvGPZwGXqvAABtGXyvK+JtGXyvAAA/GZqvueE/GZqvAAD/GMSvV+H/GMSvAADRGOKvDOHRGOKvAAByGCCwpeByGCCwAABPGDewfuBPGDewAADKF42wF+DKF42wAAC9F5awDeC9F5awAAB1F8Ww6N91F8WwAAAcFwCxut8cFwCxAAAFFw6xst8FFw6xAABqFnOxfN9qFnOxAAAgFqSxad8gFqSxAACqFfGxS9+qFfGxAAAgFUuyMd8gFUuyAADbFHiyI9/bFHiyAAABFAezBt8BFAezAAD7EwuzBd/7EwuzAADpExezBN/pExezAAADE62z894DE62zAACbEvGz8N6bEvGzAADsEWO07d7sEWO0AADmEA618t7mEA61AAC4ECy18964ECy1AABcEGi1+t5cEGi1AABxDwK2Cd9xDwK2AADnDly2G9/nDly2AAAmDtq2Nd8mDtq2AADlDKy3dt/lDKy3AADdDLG3eN/dDLG3AADQDLm3fN/QDLm3AACjC3641N+jC364AAAjC9K4D+AjC9K4AACYCi25UuCYCi25AAABCo+53OABCo+5AADaCai5/+DaCai5AABzCey50eFzCey5AABuCe+53OFuCe+5AABECQu6juJECQu6AAAzCRa61uIzCRa6AAAyCRe62+IyCRe6AAAGCTO62eMGCTO6','kgCQAI8AkACOAI0AjgCMAIsAjACKAIkAigCIAIcAiACGAIUAhgCEAIMAhACCAIEAggCAAH8AgAB+AH0AfgB8AHsAfAB6AHkAegB4AHcAeAB2AHUAdgB0AHMAdAByAHEAcgBwAG8AcABuAG0AbgBsAGsAbABqAGkAagBoAGcAaABmAGUAZgBkAGMAZABiAGEAYgBgAF8AYABeAF0AXgBcAFsAXABaAFkAWgBYAFcAWABWAFUAVgBUAFMAVABSAFEAUgBQAE8AUABOAE0ATgBMAEsATABKAEkASgBIAEcASABGAEUARgBEAEMARABCAEEAQgBAAD8AQAAiACEAIgAaABkAGgAUABMAFAAOAA0ADgAKAAkACgAGAAUABgAEAAEAAAADAAQAAAACAAMABwAIAAIACwAMAAgADwAQAAwAEQASABAAFQAWABIAFwAYABYAGwAcABgAHQAeABwAHwAgAB4AIwAkACAAJQAmACQAJwAoACYAKQAqACgAKwAsACoALQAuACwALwAwAC4AMQAyADAANAA+ADIANAA9AD4AMwA8AD0AMwA7ADwAMwA6ADsAMwA5ADoAMwA4ADkAOAA3ADMANwA2ADMANgA1ADMAkgCPAJEAkACNAI8AjgCLAI0AjACJAIsAigCHAIkAiACFAIcAhgCDAIUAhACBAIMAggB/AIEAgAB9AH8AfgB7AH0AfAB5AHsAegB3AHkAeAB1AHcAdgBzAHUAdABxAHMAcgBvAHEAcABtAG8AbgBrAG0AbABpAGsAagBnAGkAaABlAGcAZgBjAGUAZABhAGMAYgBfAGEAYABdAF8AXgBbAF0AXABZAFsAWgBXAFkAWABVAFcAVgBTAFUAVABRAFMAUgBPAFEAUABNAE8ATgBLAE0ATABJAEsASgBHAEkASABFAEcARgBDAEUARABBAEMAQgA/AEEAQAAhAD8AIgAZACEAGgATABkAFAANABMADgAJAA0ACgAFAAkABgABAAUAAQAAAAQAAAAHAAIABwALAAgACwAPAAwADwARABAAEQAVABIAFQAXABYAFwAbABgAGwAdABwAHQAfAB4AHwAjACAAIwAlACQAJQAnACYAJwApACgAKQArACoAKwAtACwALQAvAC4ALwAxADAAMQA0ADIANAAzAD0A']},LO={paint:['kuYFGhivUuYBGhuv+uPlGS6vMuneGTKvg+nYGTavvePRGTqvZOypGVWv0eyhGVqvJPCCGW6vs/B8GXKv0fRyGXmvh/VwGXqvAABvGXuv6/9vGXuvdf9vGXuvdP9vGXuvZPtvGXuvkPpvGXuv0PlvGXuvdP9vGXyv6uFWGYuvp+EfGa+vfuBMGDmwPODYF4SwdP+3GRexqd/sFh+xct8aFqixNt8+FTeyCt/cEx+z9t4/E4azZPs7Gg20ZPtEGkC0ZPtSGpC0897SEBu18964ECy1dP9wGkG1dP9xGke1AAB3Gmi1dP93Gmi1ZPt3Gmi1aPp3Gmi1UPV4Gmi1ePCGGmi1e+y5Gmi1GekEG2i1JeY/G2i1heMPG2i1bOFNGmi1/t/3GGi1N99SF2i1/t5cEGi17d63EGi13t5uFWi1wt5LE2i1Qt/RDRG3gN/gDK+3C+ASC924/uAcCn25oOF/CeS5MeMlCR+62uMBCTa6ZPtfG8u6dP+RG/e7AACiG1y8dP+iG1y8ZPuiG1y8NvqiG1y8CvWgG1y8NPCvG1y8NuzzG1y81OhQHFy82uWOHFy8r+OwCFy8H+NKHFy8VOEpCVy84+BVG1y8kd+tCly8WN+wGVy8l95oDVy8ft7FF1y8G95uEFy8G96kFVy8+d1BE1y8luNpCDm+3eHCCDm+L+HkCDm+5d8ACjm+aN9zCjm+sd5zDDm+c95CDTm+GN5hD2e+9t1XEIe+2d0SEgG/xN0+E6S/y91QFC7AZPuYHJPByN3TFZ3B1t1CFvDBdP/QHLrCAADsHFHDdP/sHFHDZPvrHFHDDPrrHFHDz/TjHFHD+e/sHFHD+OssHVHDm+iEHVHDreW7HVHD7uJnHVHDoOBRHFHD/N52GlHDE95KGFHD691WF1HD993qF4zE992UGNfGZPv2HWPIGt41GcHIdP84HobJAABgHkXKdP9gHkXKZPtbHkXK5/lZHkXKnPRIHkXKxu9AHkXKwethHkXKa+ifHkXKj+XFHkXK1uJjHkXKgOA7HUXKzN5CG0XKIt6SGUXKZPtsHyHPdP+2HzvQ9d1SGV3QAADvHznRdP/vHznRZPvkHznRq/nfHznRTvS4HznRie+KHznRput2HznRaeiLHznRlOWbHznR3uIdHznRheDNHTnRyt6jGznR7t1LGTnR2N0OGdzRAACyIF/Usf+yIGDUdP+yIGDUZPujIGjU4PqiIGnUf/mfIGvUqN2hF6DUmPaUIOXUDvSGIPzUZPv2IMfVdP9KIdXWdt0nFqTXAACeIS3YdP+eIS3YZPuLIS3YTPmBIS3Y2fM1IS3Y7PDyIC3YO+/MIC3Yi+tzIC3YdOhXIC3YsOVOIC3Y/eKvHy3Yn+A2Hi3Y2t7dGy3Y4d0jGS3Yd90nFi3Yct2yFS3YWN3UEh3aYN2cEVbac937DjDbnN1DDTXbGOOMBUnboOHPBUnbceAHBknbbd8DB0nbnt7HB0nbK96gCUnb0t0TC0nbZPu0IkncKvDkIQ7ddP8fI0bdAACsIyLfdP+rIyLfZPuLIyLfqvh1IyLfBvPqIiLf0+9iIiLfme4uIiLfOuuQISLfX+gfISLfr+W0ICLfGONaBSLfBOPXHyLfruA9HiLfcuDYBSLf8t7WGyLfo96OByLf+N0YGSLf293MCiLfid0MFiLffN28DiLfZN2jEiLfZPuuJKLim+9NIyjjdP8sJYzjAAALJhbmdP8KJhbmZPvcJRbmlfetJRbmevHGJBbmdfB/JBbmHu2VIxbmDuqnIhbmmufQIRbmTeXYIBbmGOMXBRbm5OJ1HxbmwOCQHRbmiOCWBRbmL98sGxbmxt4zBxbmNt6IGBbmAd5HChbmt92UFRbmo909DhbmjN0yEhbmBPG4JKbmXfHgJMfms/axJe/mAAAyJvfm4v8yJvfmdP8yJvfmZPsDJvfmpPjiJffmfvfUJffmZPtqJj/pdP/CJivqAABEJwrtdP9DJwrtZPsVJwrt5fbdJgrtVvDLJQrtvuscJArtsOgcIgrtYuYVIArtYeRDHgrtGOMUBQrtjuLbHArt7uBxGwrtoeB8BQrtkN+sGQrt8N75Bgrtlt59FwrtMt7kCQrt/93PFArt0925DQrtwt2REQrtHuZkH3jvdOd+INjvZPtWJxTwT+izIWPwn+mJIuLwdP+XJwXx9uNYHM7xc+SrHC/yAADXJ//zdP/WJ//zZPupJ//zp/ZwJ//z2e9HJv/zC+s3JP/zauqgI//z5+dCIf/znuUaHv/zxeN3G//zGOMUBf/zDOPaGv/zXOJFGv/zIOGBGf/zteB1Bf/z6t9QGP/zEt/dBv/z7t6IFv/zWd6lCf/zQt4aFP/z/N1SDf/z890EEf/zdOqgIz31UuPQGkH2ZPu/Jwb3dP/zJ/r3t+PAGtf5xeO8GrX6AAAJKPP6dP8IKPP6ZPvcJ/P6qPaiJ/P6ze9rJvP66uoxJPP6XuqgI/P6vufpIPP6e+VvHfP6x+O7GvP6tOOdGvP6GOMUBfP6YuJ1GfP6PuHRGPP6vuB2BfP6HeC6F/P6It/UBvP6Id8KFvP6bt6ECfP6at6yE/P6Fd4aDfP6Et60EPP6V+qSIyv8ZPvGJ/r9dP/rJ+/+y+OdGoUBAADWJ+cBdP/WJ+cBZPupJ+cBqPZwJ+cBw+8nJucB0eraI+cBb+p3I+cBpuelIOcBbOVAHecBy+OcGucBsuN0GucBGOMUBecBbuJQGecBU+G1GOcBv+B2BecBNeCtF+cBOd8CFucBJt/TBucBf96rE+cBeN6CCecBIN4WDecBIN6uEOcBZPsfJwMF2O91JZYFdP8oJ/4Fb/LPJUMGk+f8H+EG+utpIyoHxurYIjIH1PZ9JmcHO/iBJrQH1uN/GkIIZPuRJlUIdP+4Jp4IAAC4JqMI9f+4JqMIAACvJtsIdP+uJtsIZPt7JtsI3/Y9JtsI6+/XJNsIwuqHItsIZulXIdsIjOe5H9sIhuZWHtsIXeXDHNsI+uOsGtsIsOM9GtsIGOMUBdsIceJAGdsIVuG1GNsIv+B2BdsIOOCuF9sIPN8CFtsIJt/TBtsIg96rE9sIed6CCdsIKd6uENsIJ94WDdsIAeX5G7gKeeV4HL0K0+cAH6YLZPvPJHAMdP94JIMNAABiI9APdP9hI9APZPs0I9AP7fcLI9APU/HvIdAP6usXINAPPujsHdAP2uXCG9APw+WtG9APB+TQGdAPGOMUBdAPp+IwGdAPb+HQGNAPyOB2BdAPReDXF9APPd8ZFtAPL9/TBtAPgN6sE9APe96CCdAPL96tENAPLd4WDdAPZPuhIJQUSugDG1AVdP8cIMQVAACPH8QWdP+PH8QWZPttH8QWpvleH8QWLfSjHsQWS+9WHcQWfOuwG8QWMOmlGsQWTug+GsQWmeVgGcQWpuNMGcQWGOM+BcQWCeIjGcQW4OCCBcQWfeA1GMQWSN/eBsQWQN9fFsQWgN6mCcQWdt7WE8QWLt5BDcQWLN7WEMQW/uv4GiMZdP+sHe8Z++3dGkwaGPD7GscbZPvRG+IcjfPPGjodNOOCBVcdFeOGBVcdAuG8BVcd6+DPBVcdZ98ZB1cdXN9AB1cdk97pCVcdjt4cClcdMt57DWAdMt6mDWUd5PPNGmYdAABqG7gdkP9qG7gddP9qG7gdZPtRG7gdsfcQG7gdA/XAGrgd4POdGrgdZ/ARGrgd+uyWGbgdiulvGbgdYOYXGrgdcOMvGrgd1+DXGLgdMd+wFrgdYN4GFLgdK94JD7gdId4EEbgddP9WG/AdIt7SEB8eIN4FET4eZPsiG0YedffVGmgey/fSGnkeE/veGgIfZPveGgwffP/hGkMfdP/hGkMfk//hGkUf6f/fGkofAADfGksfS946E5YfWN4JFLAgqd4fFdshAAACGa0knP8CGa0kdP8CGa0kZPvuGK0kovjVGK0kUfWyGK0kM/KrGK0kKe/EGK0k8esyGa0kEOiAGq0kLuTPGq0k/eAWGa0kH9++Fq0kEd+QFq0kdP/0GPskFt+fFvskHt+8FuglZPuuGBgmjN9GF/UpAADMF6Erm//LF6ErdP/LF6ErZPu2F6ErrviaF6ErfPVxF6Erj/JkF6Erwu+WF6Ers+xZGKErlehIGqErYOT3GqErBOEcGaErrd9vF6ErdP/BF+4rZPuIFwotNt8nFigyAADgFpUym//gFpUydP/gFpUyZPvQFpUyrfi4FpUygPWRFpUyq/J/FpUy4u+yFpUyuuyHF5UyguivGZUyQORxGpUy6+BlGJUyMN8WFpUyGt/qFdgydP/WFuIyEd/AFf4yZPujFv4zgt7ZEmk2bd4AEU03Zd4CEB04jt6JDXw4l94MDas4Dt+LCq04luNxBq84VON6Bq84nuG3Bq84bOHdBq84E+DfB6849t8sCK84H98qCq84AAAAFok5m/8AFok5dP8AFok5ZPvxFYk5rvjcFYk5fvW6FYk5mPKqFYk5s+/ZFYk5buygFok5MeiqGIk5CeRAGYk5muNyBok5p+G4Bok55+AKF4k5HuDeB4k5Qd+yFIk5KN8jCok5od7+DIk5od5lEok5dd7dD4k5dP/1FdY5ZPvCFe06AAAUFWlAm/8UFWlAdP8UFWlAZPsGFWlAq/jyFGlAavXVFGlAWvLLFGlARO/5FGlA4+ueFWlA1OcsF2lAF+R3BmlA++NhF2lAVuLABmlAJOE0FWlA4eDOB2lA4N/YCWlAv98QE2lAVd9pDGlASN8UEWlAKN/vDmlAdP8IFaxAZPvTFJNBAAAPFFdGnP8PFFdGdP8OFFdGZPsBFFdGjvjwE1dGIvXYE1dGDfLQE1dG++76E1dGpOt2FFdGzudfFVdGeOWlBldGbuQxFVdGzOPyBldGbeLgB1dGOeJGE1dGfeGaCVdGMOFfEVdG9uDHC1dG3OCkD1dGxuDhDVdGyOilBmBGGuylBmhGa++lBm9GvPKlBnVGDfalBnlGXvmlBnxGr/ylBn5GAAClBn9GdP8CFItGZPvKE0ZHAAD0EvNKnP/0EvNKdP/0EvNKZPvrEvNKo/jhEvNKVfXSEvNKRPLKEvNKT+/eEvNKVOwRE/NKK+lNE/NKIOgMB/NKjuZgB/NKhebaEvNKR+VGCPNK4ORtEfNKa+TTCfNKFeTxD/NK6uN/C/NKzeODDvNKuOMVDfNKHOsMB/xKGO4MBwRLFPEMBwtLEPQMBxFLDPcMBxVLCPoMBxhLBP0MBxpLAAAMBxtLdP/nEhxLZPumEs9LAADlET1Opf/lET1OdP/lET1OZPvhET1ObvncET1OlfbOET1O4PPAET1OW/G0ET1OBe+iET1OGe2WCD1Ow+xoET1OhuvmCD1O9urqED1OVuqaCT1O2+kkED1OounHCj1ORulSDz1OKukZDD1OB+lrDj1O9ehaDT1Odu+WCEdO0/GWCE9OMPSWCFZOjfaWCFtO6fiWCGBORvuWCGNOAACWCGVOo/2WCGVOdP/DEXJOZPvhEMlPAACeEDdQyP+eEDdQdP+eEDdQZPuXEDdQNPqQEDdQlviCEDdQGPduEDdQufVMEDdQWfWICzdQfPQOEDdQLvS4CzdQjfPEDzdQXvMTDDdQAPN0DzdQ9fKqDDdQrvISDzdQpPJ2DTdQhPKkDjdQevIsDjdQrvaIC0FQA/iIC0lQWPmIC1BQrfqIC1VQAvyIC1pQZPtAEFtQZPs+EFxQVv2IC11QAACIC19Qq/6IC19QZPv0D3pQZPvxD3tQZPvCD4xQZPvAD41QZPubD5hQZPuYD5lQZPuFDZtQZPtwD6FQZPtyD6FQZPu6DaJQZPu/DaNQZPtMD6ZQZPtPD6ZQZPvxDadQZPv1DadQZPsuDqlQZPszDqlQZPstD6lQZPswD6lQZPt4DqpQZPt+DqpQZPsKD6pQZPsND6pQZPu5DqtQZPu+DqtQZPvkDqtQZPvnDqtQdP9vD7tQdP9AD89QdP8vD9ZQdP8mD9pQdP8gD9xQdP/cDt5QdP8bD95QdP/jDt9QdP/pDt9QdP8SD99QdP8WD99QdP/wDuBQdP/6DuBQdP8BD+BQdP8GD+BQdP8KD+BQdP8OD+BQAAAKD+dQAAAKD/BQAAAKD/lQAAAKD/9QAAAKDwVRAAAKDwlRAAAKDw1RAAAKDw5RAAAKDw9R','xgGgAccByAHXAccBxwGgAaEBtgHHAaEBiQGfAYgBbQGHAWwBtgHIAccBoAGIAZ8BoQGgAZ8BiAFsAYcBiQGIAYcBxgHHAeEB4gHGAeEB4gHjAcYBxwHXAd8B4QHHAd8B4AHfAdcBagFrAWwBbQFsAWsBaQFtAWsBvwDVAL4AoQC9AKAA1gC+ANUA1wDWANUAvgCgAL0AvwC+AL0AoQCgAJ4A1gDXAPAA7wDWAPAAlQCWAJ4A7wDuANYAngCgAJQAlQCeAJQArgKvAvcCkAKRAq8CcgJzApECVAJVAnMCPgI/AlUCKAIpAj8CCgILAikC+gH7AQsC5wHoAfsBrgKQAq8CkAJyApECcgJUAnMCVAI+AlUCPgIoAj8CKAIKAikCCgL6AQsC+gHnAfsB7QLrAvcC7gLtAvcC8QLuAvcC8gLxAvcC8wLyAvcC9ALzAvcC9QL0AvcC9gL1AvcC7wL2AvcC8ALvAvcC7ALwAvcC6gLsAvcC6QLqAvcC6ALpAvcC5wLoAvcC5gLnAvcC9wKvArAC5gL3ArACkgKsApECdAKOAnMCVgJwAlUCQAJSAj8CKgI8AikCDAIYAgsC/AEHAvsB6QH1AegBSQFgAUgBLwFGAS4BEwErARIB9wAPAfYAdwCEAHYAZAB1AGMAQABiAD8AJgA+ACUArwKRAqwCsAKvAqwCkQJzAo4CkgKRAo4CcwJVAnACdAJzAnACVQI/AlICVgJVAlICPwIpAjwCQAI/AjwCKQILAhgCKgIpAhgCCwL7AQcCDAILAgcC+wHoAfUB/AH7AfUBSAEuAUYBSQFIAUYBLgESASsBLwEuASsBEgH2AA8BEwESAQ8B9wD2APUAhgB2AIQAhwCGAIQAdgBjAHUAdwB2AHUAYwA/AGIAZABjAGIAPwAlAD4AQAA/AD4ADQAOABgAIwANABgAEwAYAA4ADwATAA4AJQAMACQAJgAlACQADAANACMAJAAMACMA4gHhAegB6AHnAeMB4gHoAeMB4QHfAegB6QHoAd8B4AHpAd8BSAFgAWsBagFIAWsBaQFrAWAB7wDwAPUAhgCHAJYAlQCGAJYA9QD2AO4A7wD1AO4AlQCUAIYAowGkAcoBjQGOAaYBjAGNAaUBiwGMAaQBcAFxAY0BbwFwAYwBpQGNAaYBpAGMAaUBowGLAaQBjQFxAY4BjAFwAY0BiwFvAYwByQHKAdoBuQGiAaMBiwGjAZ0BigGLAZ0BbwGLAYYBbgFvAYYBowHKAckBuQGjAckBogGdAaMBigGGAYsBywHbAcoBpwG1AaYBpQGmAbcBuAGlAbcBpAGlAboBxQGkAboBjwGeAY4BjgFxAXIBhQGOAXIBYwFkAXEBYQFfAXAB2wHcAcoBtQG3AaYBuAG6AaUBygGkAcUBywHKAcUBpgGOAZ4BpwGmAZ4BhQGPAY4BZAFyAXEBcQFwAV8BYwFxAV8BcAFvAWUBYQFwAWUB2gHKAdwB3QHaAdwBZgFlAW8B3QHeAdoBbwFuAWgBZgFvAWgBTwFQAXUBNQE2AVABGQEaATYBTwE1AVABNQEZATYBdgGDAXUBhAF0AXUBUQFnAVABYgFOAU8BNwFHATYBNQFPAUQBNAE1AUQBHQEpARsBGgEbASwBLQEaASwBGQE1ASgBGAEZASgBEQEQARsBCwEKARoBDgENARkBgwGEAXUBdQFQAWcBdgF1AWcBTwF1AXQBYgFPAXQBUAE2AUcBUQFQAUcBTgFEAU8BKQEsARsBNgEaAS0BNwE2AS0BNAEoATUBEAEdARsBGwEaAQoBEQEbAQoBGgEZAQ0BCwEaAQ0BGAEOARkBwQDCANoAowCkAMIA2QDBANoAwQCjAMIAwQDZANMAwADBANMAowDBALsAogCjALsA2ADTANkAwAC7AMEAogCdAKMA2wDrANoA2QDaAOwA7QDZAOwAwwDUAMIApQC8AKQAmwCcAKQA6wDsANoA7QDzANkA2gDCANQA2wDaANQAwgCkALwAwwDCALwAnAClAKQApACjAJkAmwCkAJkA8wDyANkA2ADZAPIA8QDYAPIAowCdAJgAmQCjAJgAlwCYAJ0AmwKZArYCnQKbArgCnwKdAroCoQKfArwCowKhAr4CogKjAsACoAKiAr8CngKgAr0CnAKeArsCmgKcArkCmAKaArcClwKYArUClgKXArQClQKWArMClAKVArICfQJ8ApkCfwJ9ApsCgQJ/Ap0CgwKBAp8ChQKDAqEChAKFAqMCggKEAqICgAKCAqACfgKAAp4CewJ+ApwCegJ7ApoCeQJ6ApgCeAJ5ApcCdwJ4ApYCdgJ3ApUCYAJeAnwCYQJgAn0CYwJhAn8CZQJjAoECZwJlAoMCZgJnAoUCZAJmAoQCYgJkAoICXwJiAoACXQJfAn4CXAJdAnsCWwJcAnoCWgJbAnkCWQJaAngCWAJZAncCSgJIAl4CTAJKAmACTQJMAmECTwJNAmMCUQJPAmUCUAJRAmcCTgJQAmYCSwJOAmQCSQJLAmICRwJJAl8CRgJHAl0CRQJGAlwCRAJFAlsCQwJEAloCQgJDAlkCNAIzAkgCNgI0AkoCOAI2AkwCOQI4Ak0COwI5Ak8COgI7AlECNwI6AlACNQI3Ak4CMgI1AksCMQIyAkkCMAIxAkcCLwIwAkYCLgIvAkUCLQIuAkQCLAItAkMCFAIVAjUCEwIUAjICEgITAjECEQISAjACEAIRAi8CDwIQAi4CDgIPAi0CBAIFAhUCAwIEAhQCAgIDAhMCAQICAhICAAIBAhEC/wEAAhAC/gH/AQ8C8QHyAQUC8AHxAQQC7wHwAQMC7gHvAQIC7QHuAQEC7AHtAQAC6wHsAf8B0gHTAfMB0QHSAfIB0AHRAfEBzwHQAfABzgHPAe8BzQHOAe4BzAHNAe0BsgG0AdYBsAGyAdQBrgGwAdMBrAGuAdIBqgGsAdEBqQGqAdABqAGpAc8BlQGSAasBmAGVAa0BmgGYAa8BnAGaAbEBmwGcAbMBmQGbAbQBlwGZAbIBlgGXAbABlAGWAa4BkwGUAawBkQGTAaoBkAGRAakBewF4AZIBfgF7AZUBgAF+AZgBggGAAZoBgQGCAZwBfwGBAZsBfQF/AZkBfAF9AZcBegF8AZYBeQF6AZQBdwF5AZMBVgFTAXgBWQFWAXsBWwFZAX4BXAFbAYABXQFcAYIBWgFdAYEBWAFaAX8BVwFYAX0BVQFXAXwBVAFVAXoBUgFUAXkBPAE5AVMBPgE8AVYBQAE+AVkBQgFAAVsBQwFCAVwBQQFDAV0BPwFBAVoBPQE/AVgBOwE9AVcBOgE7AVUBOAE6AVQBMgEzAU0BMQEyAUwBIAEcATkBIgEgATwBJAEiAT4BJgEkAUABJwEmAUIBJQEnAUMBIwElAUEBIQEjAT8BHwEhAT0BHgEfATsBFgEXATMBFQEWATIBAgH/ABwBBAECASABBgEEASIBCAEGASQBCQEIASYBBwEJAScBBQEHASUBAwEFASMBAQEDASEBAAEBAR8B/gAAAR4B+gD7ABcB+QD6ABYB4wDgAP8A5QDjAAIB5wDlAAQB6QDnAAYB6gDpAAgB6ADqAAkB5gDoAAcB5ADmAAUB4gDkAAMB4QDiAAEB3wDhAAAB3gDfAP4A3QDeAP0A3ADdAPwAywDIAOAAzQDLAOMAzwDNAOUA0QDPAOcA0gDRAOkA0ADSAOoAzgDQAOgAzADOAOYAygDMAOQAyQDKAOIAxwDJAOEAxgDHAN8AxQDGAN4AxADFAN0ArQCuANAArACtAM4AqwCsAMwAqgCrAMoAqQCqAMkAqACpAMcApwCoAMYApgCnAMUAkACRAKwAjwCQAKsAjgCPAKoAjQCOAKkAjACNAKgAiwCMAKcAigCLAKYAgACBAJEAfwCAAJAAfgB/AI8AfQB+AI4AfAB9AI0AewB8AIwAegB7AIsAeQB6AIoAbQBuAIEAbABtAIAAawBsAH8AagBrAH4AaQBqAH0AaABpAHwAZwBoAHsAZgBnAHoATQBPAG8ASwBNAG4ASQBLAG0ARwBJAGwARgBHAGsARQBGAGoARABFAGkAQwBEAGgAQgBDAGcANQAzAFAANAA1AFIAMQA0AFEAMAAxAE8ALwAwAE0ALgAvAEsALQAuAEkALAAtAEcAKwAsAEYAKgArAEUAKQAqAEQAKAApAEMAuAKbArYCugKdArgCvAKfAroCvgKhArwCwAKjAr4CvwKiAsACvQKgAr8CuwKeAr0CuQKcArsCtwKaArkCtQKYArcCtAKXArUCswKWArQCsgKVArMCmwJ9ApkCnQJ/ApsCnwKBAp0CoQKDAp8CowKFAqECogKEAqMCoAKCAqICngKAAqACnAJ+Ap4CmgJ7ApwCmAJ6ApoClwJ5ApgClgJ4ApcClQJ3ApYClAJ2ApUCfQJgAnwCfwJhAn0CgQJjAn8CgwJlAoEChQJnAoMChAJmAoUCggJkAoQCgAJiAoICfgJfAoACewJdAn4CegJcAnsCeQJbAnoCeAJaAnkCdwJZAngCdgJYAncCYAJKAl4CYQJMAmACYwJNAmECZQJPAmMCZwJRAmUCZgJQAmcCZAJOAmYCYgJLAmQCXwJJAmICXQJHAl8CXAJGAl0CWwJFAlwCWgJEAlsCWQJDAloCWAJCAlkCSgI0AkgCTAI2AkoCTQI4AkwCTwI5Ak0CUQI7Ak8CUAI6AlECTgI3AlACSwI1Ak4CSQIyAksCRwIxAkkCRgIwAkcCRQIvAkYCRAIuAkUCQwItAkQCQgIsAkMCNQIVAjcCMgIUAjUCMQITAjICMAISAjECLwIRAjACLgIQAi8CLQIPAi4CLAIOAi0CFAIEAhUCEwIDAhQCEgICAhMCEQIBAhICEAIAAhECDwL/ARACDgL+AQ8CBALxAQUCAwLwAQQCAgLvAQMCAQLuAQICAALtAQEC/wHsAQAC/gHrAf8B8gHSAfMB8QHRAfIB8AHQAfEB7wHPAfAB7gHOAe8B7QHNAe4B7AHMAe0B1AGyAdYB0wGwAdQB0gGuAdMB0QGsAdIB0AGqAdEBzwGpAdABzgGoAc8BrQGVAasBrwGYAa0BsQGaAa8BswGcAbEBtAGbAbMBsgGZAbQBsAGXAbIBrgGWAbABrAGUAa4BqgGTAawBqQGRAaoBqAGQAakBlQF7AZIBmAF+AZUBmgGAAZgBnAGCAZoBmwGBAZwBmQF/AZsBlwF9AZkBlgF8AZcBlAF6AZYBkwF5AZQBkQF3AZMBewFWAXgBfgFZAXsBgAFbAX4BggFcAYABgQFdAYIBfwFaAYEBfQFYAX8BfAFXAX0BegFVAXwBeQFUAXoBdwFSAXkBVgE8AVMBWQE+AVYBWwFAAVkBXAFCAVsBXQFDAVwBWgFBAV0BWAE/AVoBVwE9AVgBVQE7AVcBVAE6AVUBUgE4AVQBTAEyAU0BSwExAUwBPAEgATkBPgEiATwBQAEkAT4BQgEmAUABQwEnAUIBQQElAUMBPwEjAUEBPQEhAT8BOwEfAT0BOgEeATsBMgEWATMBMQEVATIBIAECARwBIgEEASABJAEGASIBJgEIASQBJwEJASYBJQEHAScBIwEFASUBIQEDASMBHwEBASEBHgEAAR8BFgH6ABcBFQH5ABYBAgHjAP8ABAHlAAIBBgHnAAQBCAHpAAYBCQHqAAgBBwHoAAkBBQHmAAcBAwHkAAUBAQHiAAMBAAHhAAEB/gDfAAAB/QDeAP4A/ADdAP0A+wDcAPwA4wDLAOAA5QDNAOMA5wDPAOUA6QDRAOcA6gDSAOkA6ADQAOoA5gDOAOgA5ADMAOYA4gDKAOQA4QDJAOIA3wDHAOEA3gDGAN8A3QDFAN4A3ADEAN0A0ACuANIAzgCtANAAzACsAM4AygCrAMwAyQCqAMoAxwCpAMkAxgCoAMcAxQCnAMYAxACmAMUArACRAK0AqwCQAKwAqgCPAKsAqQCOAKoAqACNAKkApwCMAKgApgCLAKcAkACAAJEAjwB/AJAAjgB+AI8AjQB9AI4AjAB8AI0AiwB7AIwAigB6AIsAiQB5AIoAgABtAIEAfwBsAIAAfgBrAH8AfQBqAH4AfABpAH0AewBoAHwAegBnAHsAeQBmAHoAbgBNAG8AbQBLAG4AbABJAG0AawBHAGwAagBGAGsAaQBFAGoAaABEAGkAZwBDAGgAZgBCAGcAUAAzAE4AUgA1AFAAUQA0AFIATwAxAFEATQAwAE8ASwAvAE0ASQAuAEsARwAtAEkARgAsAEcARQArAEYARAAqAEUAQwApAEQAQgAoAEMAOwA8AEgAOQA6AEoANwA4AEwATgAzADIANgBOADIAIQAiADMAHAAdADUAGgAbADQAFwAZADEAFQAWADAABQAUAC8AAQACAC4AAwAAAC0ABgAEACwACAAHACsACgAJACoAEgALACkASABKADoAOwBIADoASgBMADgAOQBKADgATABOADYANwBMADYAIgAyADMAMwA1AB0AIQAzAB0ANQA0ABsAHAA1ABsANAAxABkAGgA0ABkAMQAwABYAFwAxABYAMAAvABQAFQAwABQALwAuAAIABQAvAAIALgAtAAAAAQAuAAAALQAsAAQAAwAtAAQALAArAAcABgAsAAcAKwAqAAkACAArAAkAKgApAAsACgAqAAsAKQAoABEAEgApABEAIgIhAjMCJAIjAjQCJgIlAjYCIAInAjgCHgIfAjkCHAIdAjsCGQIbAjoCNwIVAhYCFwI3AhYCBgIJAgUC9AH2AfMB8gHzAfcB+QHyAfcB1QHYAdYB1AHWAdkB5AHUAdkB0wHUAeUB5gHTAeUBrQGrAbsBvAGtAbsBrwGtAb0BvgGvAb0BsQGvAb8BwAGxAb8BswGxAcEBwgGzAcEBtAGzAcMBxAG0AcMBMwI0AiMCIgIzAiMCNAI2AiUCJAI0AiUCNgI4AicCJgI2AicCOAI5Ah8CIAI4Ah8COQI7Ah0CHgI5Ah0COwI6AhsCHAI7AhsCOgI3AhcCGQI6AhcCFQIFAgkCFgIVAgkC9gH3AfMBBQLyAfkBBgIFAvkB2AHZAdYB5AHlAdQB8wHTAeYB9AHzAeYBvAG9Aa0BvgG/Aa8BwAHBAbEBwgHDAbMB1gG0AcQB1QHWAcQBtQC0AMgAtwC2AMsAuQC4AM0AswC6AM8AsQCyANEA0gCuAK8AsADSAK8AmgCfAK4ArQCRAJIAkwCtAJIAggCFAIEAcABxAG8AbgBvAHIAdABuAHIASgBIAFMAVABKAFMATABKAFUAVgBMAFUATgBMAFcAWABOAFcAUABOAFkAWgBQAFkAUgBQAFsAXABSAFsAUQBSAF0AXgBRAF0ATwBRAGAAYQBPAGAAyADLALYAtQDIALYAywDNALgAtwDLALgAzQDPALoAuQDNALoAzwDRALIAswDPALIA0QDSALAAsQDRALAAnwCvAK4ArgCtAJMAmgCuAJMAkQCBAIUAkgCRAIUAcQByAG8AgQBuAHQAggCBAHQAVABVAEoAVgBXAEwAWABZAE4AWgBbAFAAXABdAFIAXgBgAFEAbwBPAGEAcABvAGEArQKTApQCdgKUAo8CdQJ2Ao8CWAJ2AnECVwJYAnECQgJYAlMCQQJCAlMCLAJCAj0CKwIsAj0CDgIsAhoCDQIOAhoC/gEOAggC/QH+AQgC6wH+AfgB6gHrAfgBSgFLAV4BMQFLAUUBMAExAUUBFQExASoBFAEVASoB+QAVAQwB+AD5AAwBeQCJAIMAeAB5AIMAZgB5AHMAZQBmAHMAQgBmAF8AQQBCAF8AKABCAD0AJwAoAD0AlAKyArECrQKUArECkwKPApQCdQJxAnYCVwJTAlgCQQI9AkICKwIaAiwCDQIIAg4C/QH4Af4BSgFFAUsBMAEqATEBFAEMARUB+AD0APkAiACDAIkAeABzAHkAZQBfAGYAQQA9AEIAEQAoAB4AEAARAB4AuAK2AtEC1AK4AtEC1ALVArgCugK4AtUC2AK6AtUC2ALZAroCvAK6AtkC2gK8AtkC2gLbArwCvgK8AtsC3gK+AtsC3gLfAr4CwAK+At8C4gLAAt8C4gLjAsACvwLAAuMC5AK/AuMC5ALlAr8CvQK/AuUC4AK9AuUC4ALhAr0CuwK9AuEC3AK7AuEC3ALdArsCuQK7At0C1gK5At0C1gLXArkCtwK5AtcC0gK3AtcC0gLTArcCtQK3AtMC0AK1AtMC0ALPArUCtAK1As8CzgK0As8CzgLNArQCswK0As0CzAKzAs0CzALLArMCsgKzAssCxwKyAssCxwLGArICxgKxArICJwAgACgAIAAfACgAHwAeACgAzAHsAdsBywHMAdsBqAHOAbUBpwGoAbUBuAG3Ac0BxQG6AcwBkAGoAZ4BjwGQAZ4BhQFyAXMBTAFNAWQBYwFMAWQBSwFMAV8BYQFLAV8B7AHrAdwB2wHsAdwBzgHNAbcBtQHOAbcBzQHMAboBuAHNAboBywHFAcwBpwGeAagBcwGQAY8BhQFzAY8BTQFzAXIBZAFNAXIBYwFfAUwBYQFlAUsB3QHcAesBXgFLAWUBZgFeAWUB6wHqAd4B3QHrAd4BZgFoAV4BdwGRAYMBdgF3AYMBkAFzAXQBhAGQAXQBUgF3AWcBUQFSAWcBcwFNAU4BYgFzAU4BOAFSAUcBNwE4AUcBNAFEATMBHgE6ASkBHQEeASkBLQEsATgBGAEoARcB/QD+ABABEQH9ABAB/AD9AAoBCwH8AAoB+wD8AA0BDgH7AA0BkQGQAYQBgwGRAYQBdgFnAXcBYgF0AXMBUQFHAVIBTQEzAUQBTgFNAUQBOgE4ASwBKQE6ASwBNwEtATgBMwEXASgBNAEzASgB/gAeAR0BEAH+AB0BEQEKAf0ACwENAfwAFwH7AA4BGAEXAQ4B3AD7AOsA2wDcAOsA7QDsAPoAxADcANQAwwDEANQApgDEALwApQCmALwAiQCKAJwAmwCJAJwA+wD6AOwA6wD7AOwA+gD5APMA7QD6APMA2wDUANwAwwC8AMQAigCmAKUAnACKAKUAmwCZAIkA+QD0APIA8wD5APIA8QDyAPQAmQCYAIkAiACJAJgAlwCIAJgAygLJAv8CyALKAv4CxQLIAv0CxALFAvwCwwLEAvsCwgLDAvoCwQLCAvkCtgLBAvgCqwKqAskCqQKrAsoCqAKpAsgCpwKoAsUCpgKnAsQCpQKmAsMCpAKlAsICmQKkAsECjAKNAqoCiwKMAqsCigKLAqkCiQKKAqgCiAKJAqcChwKIAqYChgKHAqUCfAKGAqQCbgJvAo0CbQJuAowCbAJtAosCawJsAooCagJrAokCaQJqAogCaAJpAocCXgJoAoYC/wLKAv4C/gLIAv0C/QLFAvwC/ALEAvsC+wLDAvoC+gLCAvkC+QLBAvgC+AK2AvcCygKrAskCyAKpAsoCxQKoAsgCxAKnAsUCwwKmAsQCwgKlAsMCwQKkAsICtgKZAsECqwKMAqoCqQKLAqsCqAKKAqkCpwKJAqgCpgKIAqcCpQKHAqYCpAKGAqUCmQJ8AqQCjAJuAo0CiwJtAowCigJsAosCiQJrAooCiAJqAokChwJpAogChgJoAocCfAJeAoYC'],stripe:['dP9vGXuvt/5vGXuvZPtvGXuvdP9vGXyvdP+3GRexZPs7Gg20ZPtEGkC0ZPtSGpC0dP9wGkG1dP9xGke1dP93Gmi1cf93Gmi1ZPt3Gmi1ZPtfG8u6dP+RG/e7dP+iG1y8bP+iG1y8ZPuiG1y8ZPuYHJPBdP/QHLrCdP/sHFHDZ//sHFHDZPvrHFHDZPv2HWPIdP84HobJdP9gHkXKY/9gHkXKZPtbHkXKZPtsHyHPdP+2HzvQdP/vHznRXf/vHznRZPvkHznRdP+yIGDUav+yIGDUWP+yIGDUmPymIGXUZPujIGjUZPv2IMfVdP9KIdXWdP+eIS3YUv+eIS3YZPuLIS3YZPu0IkncdP8fI0bddP+rIyLfQf+rIyLfZPuLIyLfZPuuJKLidP8sJYzjdP8KJhbmJP8KJhbmZPvcJRbmdP8yJvfmNf8xJvfmIf8xJvfmGf4kJvfmZPsDJvfmZPtqJj/pdP/CJivqdP9DJwrtEf9CJwrtZPsVJwrtZPtWJxTwdP+XJwXxdP/WJ//zC//WJ//zZPupJ//zZPu/Jwb3dP/zJ/r3dP8IKPP6DP8IKPP6ZPvcJ/P6ZPvGJ/r9dP/rJ+/+dP/WJ+cBDP/VJ+cBZPupJ+cBZPsfJwMFdP8oJ/4FZPuRJlUI0P62JpcIEv+4JpwIGv+4Jp0IdP+4Jp4IdP+uJtsIEv+uJtsIZPt7JtsIZPvPJHAMdP94JIMNdP9hI9APL/9hI9APZPs0I9APZPuhIJQUdP8cIMQVdP+PH8QWXP+PH8QWZPttH8QWdP+sHe8ZZPvRG+IcdP9qG7gdoftVG7gdZPtRG7gddP9WG/AdZPsiG0YeZPveGgwfevveGg0fuPveGhMfz/7hGjsfdP/hGkMfdP8CGa0kFvz0GK0kZPvuGK0kdP/0GPskZPuuGBgmdP/LF6ErFfy9F6ErZPu2F6ErdP/BF+4rZPuIFwotdP/gFpUyFfzWFpUyZPvQFpUydP/WFuIyZPujFv4zdP8AFok5Ffz3FYk5ZPvxFYk5dP/1FdY5ZPvCFe06dP8UFWlAFfwLFWlAZPsGFWlAdP8IFaxAZPvTFJNBdP8OFFdGGPwFFFdGZPsBFFdGdP8CFItGZPvKE0ZHdP/0EvNKFvzuEvNKZPvrEvNKdP/nEhxLZPumEs9LdP/lET1OdfzkET1OZPvhET1OdP/DEXJOZPvhEMlPdP+eEDdQz/2fEDdQ8fubEDdQZPuXEDdQZPtAEFtQZPs+EFxQZPv0D3pQZPvxD3tQZPvCD4xQZPvAD41QZPubD5hQZPuYD5lQZPuFDZtQZPtwD6FQZPtyD6FQZPu6DaJQZPu/DaNQZPtMD6ZQZPtPD6ZQZPvxDadQZPv1DadQZPsuDqlQZPszDqlQZPstD6lQZPswD6lQZPt4DqpQZPt+DqpQZPsKD6pQZPsND6pQZPu5DqtQZPu+DqtQZPvkDqtQZPvnDqtQdP9vD7tQdP9AD89QdP8vD9ZQdP8mD9pQdP8gD9xQdP/cDt5QdP8bD95QdP/jDt9QdP/pDt9QdP8SD99QdP8WD99QdP/wDuBQdP/6DuBQdP8BD+BQdP8GD+BQdP8KD+BQdP8OD+BQ','ZABlAGcAYgBfAGAAWwBgAF4AWgBbAF4AVgBbAFkAVQBWAFkAYABlAGQAYgBgAGQAXwBeAGAAWgBZAFsAZgBoAGUAZQBgAGEAYwBlAGEAXABdAFsAVwBYAFYAYwBmAGUAYABbAF0AYQBgAF0AWwBWAFgAXABbAFgAZwBlAGsAbABnAGsAUwBSAFYAbABtAGcAVgBVAFQAUwBWAFQAZQBoAGoAawBlAGoAaQBqAGgAUgBRAFYAVwBWAFEAUABXAFEALgAzADEALQAuADEAKQAuACwAKAApACwAMgAxADMALQAsAC4AKAAnACkALwAwAC4AKgArACkAMwAuADAANAAzADAALgApACsALwAuACsAKgApACYANwA2ADMAMgAzADYANQAyADYAKQAnACIAIwApACIAIQAiACcAMwA0ADkAOAAzADkAJAAlACYAOAA3ADMAJgApACMAJAAmACMAlwCSAJgAuACYALkAlwCYALgAtwCXALgAtwCWAJcAkgCXAJQAkQCSAJQAjQCSAI8AjACNAI8AiACNAIoAhwCIAIoAgwCIAIUAggCDAIUAfgCDAIAAfQB+AIAAeQB+AHsAeAB5AHsAdAB5AHYAcwB0AHYAbwB0AHEAbgBvAHEASwBMAE8ARwBMAEoARgBHAEoAQgBHAEUAQQBCAEUAPQBCAEAAPAA9AEAAGgAfAB0AGQAaAB0AFQAaABgAFAAVABgAEAAVABMADwAQABMACwAQAA4ACgALAA4AlgCUAJcAkQCPAJIAjACKAI0AhwCFAIgAggCAAIMAfQB7AH4AeAB2AHkAcwBxAHQASwBKAEwARgBFAEcAQQBAAEIAPAA7AD0AHgAdAB8AGQAYABoAFAATABUADwAOABAACAAEAAsAAAABAAMACgAJAAsACQAIAAsAmACSAJMAlQCYAJMAjgCQAI0AiQCLAIgAhACGAIMAfwCBAH4AegB8AHkAdQB3AHQAcAByAG8ATQBOAEwASABJAEcAQwBEAEIAPgA/AD0AGwAcABoAFgAXABUAEQASABAADAANAAsAlQCZAJgAkgCNAJAAkwCSAJAAjQCIAIsAjgCNAIsAiACDAIYAiQCIAIYAgwB+AIEAhACDAIEAfgB5AHwAfwB+AHwAeQB0AHcAegB5AHcAdABvAHIAdQB0AHIATABHAEkATQBMAEkARwBCAEQASABHAEQAQgA9AD8AQwBCAD8APgA9ADoAHwAaABwAIAAfABwAGgAVABcAGwAaABcAFQAQABIAFgAVABIAEAALAA0AEQAQAA0AAgAFAAEApQCiALwAvAC+AKYApQC8AKYAqQCmAL4AvgC/AKoAqQC+AKoAqwCqAL8AvwDCAKwAqwC/AKwArwCsAMIAwgDDALAArwDCALAAswCwAMMAwwDEALQAswDDALQAtQC0AMQAxADFALYAtQDEALYAsQC2AMUAxQDGALIAsQDFALIArQCyAMYAxgDHAK4ArQDGAK4ApwCuAMcAxwDAAKgApwDHAKgAowCoAMAAwADBAKQAowDAAKQAoQCkAMEAwQC9AKAAoQDBAKAAnwCgAL0AvQC7AJ4AnwC9AJ4AnQCeALsAuwC6AJwAnQC7AJwAmwCcALoAugC5AJoAmwC6AJoAuQCYAJkAmgC5AJkACwAEAAcADAALAAcABAADAAYABwAEAAYAAwABAAUABgADAAUAbABrAG8ATwBMAFIAUwBPAFIAbwBuAG0AbABvAG0AUwBUAE8AawBqAG8AcABvAGoAaQBwAGoATABOAFEAUgBMAFEAUABRAE4APQA7ADYANwA9ADYANQA2ADsAIwAiAB8AHgAfACIAIQAeACIAOAA5ADoAHwAgACUAJAAfACUAOgA9ADcAOAA6ADcAJAAjAB8A'],glass:['AADZIFbUsf/ZIFbUWP/ZIFfUmPzNIFzUfvnGIGLUlva6IN3UDPStIPTUAADFISPYUv/EISPYS/mnISTY1vNcISXY6fAaISXYJfAKIgTdAADRIxTfQf/QIxTfqPiaIxXfAfMQIxbfze+JIhffku9zIx/jAAAyJg3mI/8xJg3mkffUJQ3mcfHsJA3mbPClJA3m+vDeJJ3mVPEGJb/mr/bYJebmAABZJu7m4v9ZJu7mIf9YJu7mGP5LJu7me/f6Je7mze+bJZ4FZvL1JUsG6OuLIzIHser5IjoH0PajJnEHRviqJrEHEf/eJqcIGv/eJqgIAADfJq4ITul1IeMIruqoIuUIAADVJucIEv/UJucI2/ZjJucI4O/8JOcIuOcbH68LvuXdG9kPJ+gKHt4P3Os4IOEPSvEQIuMPAACEI+QPL/+DI+QP6fcuI+QPO+gkG14VIunHGtMWAACzH9cWXP+yH9cWpPmBH9cWbevPG9cWJvTFHtgWQO92HdgW8+saGzIZ8e0AG1saEPAfG9Ubh/PzGkod3vPxGnYd/vTkGskdrvc0G8odAACNG8sdkP+NG8sdoPt4G8sdcvf4GnkeyPf2GooeEvsDGxIftvsCGyQfzv4FG0wfkv8FG1Uf6f8DG1ofAAADG1sf','OwA9AEUAOgA7AEgAOQA6AEcAMgAxADwAMwAyAD4ANgAzAD0ANQA2ADsANAA1ADoALgAqADIALQAuADMALAAtADYAKwAsADUASAA7AEUARwA6AEgARgA5AEcAPgAyADwAPQAzAD4AOwA2AD0AOgA1ADsAOQA0ADoAMgAqADEAMwAuADIANgAtADMANQAsADYANAArADUARABJAEUASABFAEoASwBIAEoARwBIAEwATQBHAEwARgBHAE4ATwBGAE4AOAA/ADwAPgA8AEAAQQA+AEAAPQA+AEIAQwA9AEIAMAA3ADEAMQAqACkALwAxACkAIgAjACoAIQAgAC4AJQAkAC0AJwAmACwASQBKAEUASwBMAEgATQBOAEcATwBQAEYAPwBAADwAQQBCAD4ARQA9AEMARABFAEMAPAAxADcAOAA8ADcALwAwADEAIwApACoAKgAuACAAIgAqACAALgAtACQAIQAuACQALQAsACYAJQAtACYALAArACgAJwAsACgADwAQABYADgAPABUADQAOABQACQAKABAACAAJAA8ABwAIAA4AFQAPABYAFAAOABUAEwANABQADwAJABAADgAIAA8ADQAHAA4AFwAYABYAFQAWABkAGgAVABkAFAAVAB8AHgAUAB8AEwAUAB0AHAATAB0AEQASABAACwAMAAoABQAGAAoAAwAEAAkAAQACAAgAGAAZABYAGgAfABUAHgAdABQAHAAbABMAFgAQABIAFwAWABIAEAAKAAwAEQAQAAwABgALAAoACgAJAAQABQAKAAQACQAIAAIAAwAJAAIACAAHAAAAAQAIAAAA'],sideglass:['AeZ/H33vV+eaINnvM+jPIWPwhummIuDw2eNyHNXxVuTFHDTyUurAI/7zx+dbIf/zfeUwHgH0puOQGwP08+L4GgT0XOrAIzz1N+PsGkX2l+PYGtn5pePUGrf6Req/I/P6necAIfP6WeWEHfP6p+PTGvT6P+qxIyv8q+O1GoYBSuVUHecBq+OzGucBhee9IOgBV+qWI+oBdOcVIOUGt+OYGkMI2uPEGt0IPOXZHN4IZ+ZuHt8I4uQRHLsKWeWPHMEK','FwAVABwAEAARABUABwAIABEAFwAQABUAEAAHABEAGwAeABwAHwAdABwAFgAaABUAGQAYABcAEgAUABEAEAAXABMADwAQABMACgAMAAkACAAJAA0ADgAIAA0ABwAQAAsABgAHAAsABQAEAAkAAQAAAAgAAwACAAcAHgAfABwAHAAVABoAGwAcABoAFwAcAB0AGQAXAB0AFQARABQAFgAVABQAGAATABcADAANAAkAEQAIAA4AEgARAA4ADwALABAABAAKAAkACQAIAAAABQAJAAAACAAHAAIAAQAIAAIABgADAAcA'],lamp:['GOZEFnZDLORTFpRD2Oc/FtZDyOiJFf5EqOkMFV9G1Od6FWBGYuRKFWNGWeKEE2NG5uLOErZHuOohFCBIJOwxE/1KK+loEwBLe+buEgZLz+R6EQhLBOT8DwhLkOxDEstMluciEB1N6OyCEVJOwOx+EVJO8Or4EFdO0ukuEFlOe+mxD1lO5+x3EVxO5ux0EV5OZOoiEHhOZuobEHpOq+vfEIJOrOvVEIVO','DAANABQACwAMABMABQAGAAwAEwAMABQAEgALABMADAAGAA0ACwAFAAwAFQAZABQAEwAUABgAGwATABgAEgATABoAFwASABoAFgARABIADgAQAA0ACwASAA8ACgALAA8ADQAGAAcACAANAAcABQALAAkABAAFAAkAAAABAAYAAwACAAUAGQAYABQAGwAaABMAFwAWABIAFAANABAAFQAUABAAEQAPABIACAAOAA0ACgAJAAsAAQAHAAYABgAFAAIAAAAGAAIABAADAAUA'],dark:['A/zvFrsyrPjQFsgyhPjJFu4yFPziFiEzf/WVFm4zBf1TFrI3Jv0XFo05FPwVFo05rfj6FY05ffXYFY05DfPLFY05Uv1/FQM+ZvIUFR0/av0sFW5AFfwoFW5AqvgQFW5AavXzFG5AWvLpFG5AP/LqFG5AR/LkFJFAWPLgFKZAuPq7FLhCFvy8FORCovNoFJJDQPVjFM5DfvZiFBNEmPhqFD1EovS0CI1Oi/S0CI1O7fa0CJNO1va0CJNOOPm0CJdOIPm0CJdOgvu0CJpOa/u0CJpOzf20CJxOtf20CJxOAAC0CJ1OlfNZCfVO9fNZCfdOPfR7Cq9PHvV6CrRPo/PgCulPsvTfCvFPWfV+C1RQrvZ+C11QAvh+C2VQV/l9C2xQrPp9C3FQAfx9C3VQVv18C3lQq/58C3pQAAB8C3tQ4visDI9Q4visDJJQxvmrDJhQxvmrDJtQqvqrDKBQqvqrDKJQjfurDKdQjfurDKlQcfyrDKxQcfyrDK5QVf2rDLFQVf2rDLJQOP6qDLRQHP+qDLVQAACqDLZQHP+qDLZQ','CAAJABAABwAIAA8AEAAJABEADwAIABAADgAHAA8AEgATABEAEAARABQAFwAQABQADwAQABgAGQAPABgADgAPABoAFQAOABoAFgANAA4AEQAJAAoADAARAAoABwAOAAsABgAHAAsAAgAEAAkAAAABAAgABQADAAcAEwAUABEAFwAYABAAGQAaAA8AFQAWAA4ADAASABEADQALAA4ABAAKAAkACQAIAAEAAgAJAAEACAAHAAMAAAAIAAMABgAFAAcAMwA0AEMARAAzAEMAMgAzAEIAQQAyAEIAMQAyAEEAQAAxAEEAMAAxAD8APgAwAD8ALwAwAD0APAAvAD0ALgAvADsAOgAuADsALQAuADkAOAAtADkALAAtADcANgAsADcAIwAlADQAIQAkADMAHwAiADIAHQAgADEAGwAeADAAJwAcAC8AKQAmAC4AKwAoAC0AQgBEADMAPwBAADEAPQA+ADAAOwA8AC8AOQA6AC4ANwA4AC0ANQA2ACwANAAzACQAIwA0ACQAMwAyACIAIQAzACIAMgAxACAAHwAyACAAMQAwAB4AHQAxAB4AMAAvABwAGwAwABwALwAuACYAJwAvACYALgAtACgAKQAuACgALQAsACoAKwAtACoA'],fog:['VuiHCo5NTejsCptNjOlfCdtNgOmaCedNy+gNDCROz+glDClOd+vdCFdOTeqTCVlOmOnDClpOIOkWDFpOE+lhDFpOpukeDHVOpOkqDHVOMevECYdOOOvTCY1OaesBC7hOa+shC71O','BgANAAcACAAHAA4ADwAIAA4ACQAIABAACwAJABAADAAKAAkAAwACAAcAAQAAAAgABQAEAAkADQAOAAcADwAQAAgACwAMAAkAAgAGAAcABwAIAAAAAwAHAAAACAAJAAQAAQAIAAQACgAFAAkA'],bulb:['2ufGFbpFNuiXFeBFY+RkFVxGV+RkFV1GmehkFWdG2eeSFWlGWOReFW1GSORPFW1GYeQQFc1Gx+ThFGNHTujbFAFIzealE+hJpum3EylK7ejhEy9KCutcEwdLLOl+EwtLLOhQEw9LUergEh5MGuosEtlM','BwAIAAYABQAGAAkACwAFAAkACgAEAAUAAgADAAYAAQAAAAUACAAJAAYACwAKAAUAAwAHAAYABgAFAAAAAgAGAAAABAABAAUAEAASAA8AEQAOAA8ADAANAA8AEgARAA8ADQAQAA8ADgAMAA8A'],well:['AACwCFy8r+OwCFy8AABrCC++l+NrCC++eOxpCDm+eOzCCDm+eOzkCDm+eOwACjm+eOxzCjm+eOxzDDm+eOxCDTm+luNpCDm+3eHCCDm+L+HkCDm+5d8ACjm+aN9zCjm+sd5zDDm+c95CDTm+AABoCEO+eOxoCEO+eOwREgG/2d0REgG/AACoB1HDeOyoB1HDAAC0BkXKeOy0BkXKeOySGUXKIt6SGUXKeOxABsHMAAAcBjnReOwcBjnReOxLGTnR7t1LGTnRAACzBS3YeOyzBS3YAACMBT/beOyMBT/beOyMBUnbeOzPBUnbeOwHBknbeOwDB0nbeOzHB0nbeOygCUnbeOwTC0nbGOOMBUnboOHPBUnbcOAHBknbbd8DB0nbnt7HB0nbK96gCUnb0t0TC0nbAACLBVPbGOOLBVPbAABaBSLfGONaBSLfAAAXBRbmGOMXBRbmAAAUBQrtGOMUBQrtAAAUBf7zGOMUBf7zAAAUBfP6GOMUBfP6AAAUBecBGOMUBecBAAAUBdsIGOMUBdsIAAAUBdAPGOMUBdAPAAA+BcQWGOM+BcQWAACCBU0dNOOCBU0deOyCBVcdeOyGBVcdeOy8BVcdeOzPBVcdeOwZB1cdeOxAB1cdeOzpCVcdeOwcClcdNOOCBVcdFeOGBVcdAuG8BVcd6+DPBVcdZ98ZB1cdXN9AB1cdk97pCVcdjt4cClcdeOx7DWAdMt57DWAdAACCBWEdeOyCBWEdAACGBbgdeOyGBbgdeOzTEB8eIt7TEB8eAADlBawkeOzlBawkeOyQFqwkEd+QFqwkeOxABgMrAABEBqEreOxEBqEreOxvF6Errd9vF6ErAABtBpUyeOxtBpUyeOwWFpUyMN8WFpUyAABxBqU4eOxxBqU4eOwMDas4l94MDas4eOxxBq84eOx6Bq84eOy3Bq84eOzdBq84eOzfB684eOwsCK84eOwqCq84luNxBq84VON6Bq84nuG3Bq84bOHdBq84E+DfB6849t8sCK84H98qCq84AABxBrk4luNxBrk4AAByBok5muNyBok5AAB3BmlAF+R3BmlA','SgBSAFEASwBTAFIATABUAFMATQBVAFQATgBWAFUATwBXAFYAUABYAFcAWQBaAFgAXwBgAFoAYwBkAGAAaABpAGQAbABtAGkAcABxAG0AeAB/AHEAdwB+AH8AdgB9AH4AdQB8AH0AdAB7AHwAcwB6AHsAcgB5AHoASQBKAFEASgBLAFIASwBMAFMATABNAFQATQBOAFUATgBPAFYATwBQAFcAUABZAFgAWQBfAFoAXwBjAGAAYwBoAGQAaABsAGkAbABwAG0AcAB4AHEAeAB3AH8AdwB2AH4AdgB1AH0AdQB0AHwAdABzAHsAcwByAHoAZQBKAEkAZQBLAEoAZQBMAEsAZQBNAEwAZQBOAE0AZQBPAE4AZQBQAE8AZQBZAFAAZQBfAFkAZQBjAF8AZQBoAGMAZQBsAGgAZQBwAGwAZQB4AHAAZQB3AHgAZQB2AHcAZQB1AHYAZQB0AHUAZQBzAHQAZQByAHMABQAMAAsABgANAAwABwAOAA0ACAAPAA4ACQAQAA8ACgARABAAFAAVABEAGgAbABUAHwAgABsAKwAyACAAKgAxADIAKQAwADEAKAAvADAAJwAuAC8AJgAtAC4AJQAsAC0ABAAFAAsABQAGAAwABgAHAA0ABwAIAA4ACAAJAA8ACQAKABAACgAUABEAFAAaABUAGgAfABsAHwArACAAKwAqADIAKgApADEAKQAoADAAKAAnAC8AJwAmAC4AJgAlAC0AHAAFAAQAHAAGAAUAHAAHAAYAHAAIAAcAHAAJAAgAHAAKAAkAHAAUAAoAHAAaABQAHAAfABoAHAArAB8AHAAqACsAHAApACoAHAAoACkAHAAnACgAHAAmACcAHAAlACYAhQCDAIIAgwCBAIAAgQBvAG4AbwBrAGoAawBnAGYAZwBiAGEAYgBeAF0AXgBcAFsAXABIAEcASABGAEUARgBEAEMARABCAEEAQgBAAD8AQAA+AD0APgA8ADsAPAA6ADkAOgA4ADcAOAA2ADUANgA0ADMANAAkACMAJAAiACEAIgAeAB0AHgAZABgAGQAXABYAFwATABIAEwADAAIAAwABAAAAhQCCAIQAgwCAAIIAgQBuAIAAbwBqAG4AawBmAGoAZwBhAGYAYgBdAGEAXgBbAF0AXABHAFsASABFAEcARgBDAEUARABBAEMAQgA/AEEAQAA9AD8APgA7AD0APAA5ADsAOgA3ADkAOAA1ADcANgAzADUANAAjADMAJAAhACMAIgAdACEAHgAYAB0AGQAWABgAFwASABYAEwACABIAAwAAAAIA'],tail:['AAAFGhivkuYFGhivAAABGhuvUuYBGhuvAADkGS6v+uPkGS6vAADeGTKvM+neGTKvAADYGTavg+nYGTavAADRGTqvvePRGTqvAACpGVWvZOypGVWvAAChGVqv0eyhGVqvAACCGW6vJPCCGW6vAAB8GXKvs/B8GXKvAAByGXmv0fRyGXmvAABwGXqvh/VwGXqvAABvGXuv6/9vGXuvdf9vGXuvt/5vGXuvkPpvGXuv0PlvGXuvAABWGYuv6uFWGYuvAAAfGa+vp+EfGa+vAABMGDmwfuBMGDmwAADYF4SwPODYF4SwAADrFh+xqd/rFh+xAAAZFqixct8ZFqixAAA+FTeyNt8+FTeyAADcEx+zCt/cEx+zAAA/E4az9d4/E4azAADREBu1897REBu1AAC4ECy18964ECy1AABcEGi1/t5cEGi1AADRDRK3Qt/RDRK3AADgDK+3gN/gDK+3AAASC924C+ASC924AAAcCn25/uAcCn25AAB/CeS5oOF/CeS5AAAlCR+6MeMlCR+6AAABCTa62uMBCTa6','QwBBAEAAQQA/AD4APwA9ADwAPQA7ADoAOwA5ADgAOQA3ADYANwA1ADQANQAzADIAMwAxADAAMQAvAC4ALwAtACwALQArACoAKwApACgAKQAnACYAJwAlACQAJQAjACIAIwAhACAAIQAfAB4AHwALAAoACwAFAAQABQADAAIAAwABAAAABgAHAAEACAAJAAcADAANAAkADgAPAA0AEAARAA8AEgATABEAFAAVABMAFgAXABUAGAAdABcAGAAcAB0AHAAbABgAGwAaABgAGgAZABgAQwBAAEIAQQA+AEAAPwA8AD4APQA6ADwAOwA4ADoAOQA2ADgANwA0ADYANQAyADQAMwAwADIAMQAuADAALwAsAC4ALQAqACwAKwAoACoAKQAmACgAJwAkACYAJQAiACQAIwAgACIAIQAeACAAHwAKAB4ACwAEAAoABQACAAQAAwAAAAIAAAAGAAEABgAIAAcACAAMAAkADAAOAA0ADgAQAA8AEAASABEAEgAUABMAFAAWABUAFgAYABcA']};
 const WF=1.1011,WR=-1.3119,TAIL0=-1.8189,LIP=[[-0.8216,0.6005,-2.0283],[-0.8179,0.6077,-2.033],[-0.8169,0.609,-2.0338],[-0.8066,0.6223,-2.0425],[-0.8027,0.6258,-2.0448],[-0.7924,0.6353,-2.051],[-0.7849,0.6399,-2.054],[-0.7751,0.6463,-2.0582],[-0.7637,0.6509,-2.0612],[-0.7545,0.6549,-2.0638],[-0.7393,0.6586,-2.0662],[-0.7306,0.6608,-2.0677],[-0.712,0.6633,-2.0693],[-0.7037,0.6644,-2.07],[-0.6827,0.6656,-2.0708],[-0.6744,0.6661,-2.0711],[-0.6519,0.666,-2.0711],[-0.6433,0.666,-2.071],[-0.6201,0.6648,-2.0703],[-0.6105,0.6643,-2.0699],[-0.5869,0.6625,-2.0688],[-0.5759,0.6616,-2.0682],[-0.5521,0.6599,-2.0671],[-0.5394,0.659,-2.0665],[-0.5155,0.6575,-2.0655],[-0.5012,0.6566,-2.0649],[-0.4767,0.6554,-2.0642],[-0.4605,0.6546,-2.0636],[-0.4345,0.6537,-2.063],[-0.4159,0.653,-2.0626],[-0.3875,0.6524,-2.0622],[-0.3661,0.6519,-2.0619],[-0.3352,0.6516,-2.0617],[-0.3112,0.6514,-2.0615],[-0.279,0.6513,-2.0615],[-0.2536,0.6512,-2.0614],[-0.2214,0.6512,-2.0614],[-0.1958,0.6511,-2.0614],[-0.1643,0.6511,-2.0613],[-0.1392,0.6511,-2.0613],[-0.1082,0.6511,-2.0613],[-0.0833,0.6511,-2.0613],[-0.0525,0.6511,-2.0613],[-0.0278,0.6511,-2.0613],[-0.0124,0.6511,-2.0613],[-0.0,0.6511,-2.0613]],HALF=2.073;
 C.gt40={name:'Ford GT40 Mk II',l:4.146,w:1.775,h:1.025,ax:[(HALF-WF)/4.146,(HALF-WR)/4.146],roof:[.2,.35,.6,.75],belt:.64,nose:.45,tail:.65,cabin:'porsche'};
 const bytes=s=>{const t=typeof atob==='function'?atob(s):Buffer.from(s,'base64').toString('latin1'),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return u.buffer;};
 const read=new Map();
 const half=(set,name)=>{const key=(set===HI?'h':'l')+name;if(!read.has(key)){const [v,t]=set[name];read.set(key,{v:new Int16Array(bytes(v)),t:new Uint16Array(bytes(t))});}return read.get(key);};
 // add both halves of a sheet to a part; points that meet (the centreline, the edges of the stripes) are shared
 function both(part,seen,set,name,mat,color,sides=[1,-1],want){
  const {v,t}=half(set,name);
  for(const s of sides){
   const at=k=>{const x=Math.abs(v[k*3])<2?0:v[k*3]*s,y=v[k*3+1],z=v[k*3+2],key=x+','+y+','+z;let i=seen.get(key);if(i===undefined){i=part.v.length;seen.set(key,i);part.v.push([x/1e4,y/1e4,z/1e4]);}return i;};
   for(let k=0;k<t.length;k+=3){
    let i=[at(t[k]),at(t[k+1]),at(t[k+2])];if(s<0)i.reverse();
    const P=part.v[i[0]],n=cross(sub(part.v[i[1]],P),sub(part.v[i[2]],P)),l=Math.hypot(...n);if(l<1e-10)continue;
    if(want&&!want((part.v[i[0]][2]+part.v[i[1]][2]+part.v[i[2]][2])/3))continue;
    part.faces.push({i,normal:n.map(x=>x/l),material:mat,color});
   }
  }
 }
 // `fixed` sheets are already clear of the paint, so the game must not lift their faces one by one (that opens cracks)
 const sheet=(m,set,name,mat,color,{sides,want,component,fixed=false,crease=.6}={})=>{const part={v:[],faces:[],closed:fixed,material:mat,crease};if(component)part.component=component;both(part,new Map(),set,name,mat,color,sides,want);if(part.faces.length)m.parts.push(part);return part;};
 // a point on the leaning flat tail at a height, `off` metres behind it
 const back=(x,y,off=0)=>[x,y,TAIL0-(y-.28)*(.245/.375)-off];
 const plate=(m,pts,off,mat,color)=>{const v=pts.map(([x,y])=>back(x,y,off)),n=cross(sub(v[1],v[0]),sub(v[2],v[0])),l=Math.hypot(...n),flip=n[2]>0;m.parts.push({v,faces:[{i:flip?v.map((_,k)=>v.length-1-k):v.map((_,k)=>k),normal:n.map(q=>q/l*(flip?-1:1)),material:mat,color}],closed:false,material:mat});};
 const round=(x,y,r,n)=>Array.from({length:n},(_,k)=>[x+Math.cos(k/n*2*PI)*r,y+Math.sin(k/n*2*PI)*r]);
 FLEET.gt40=(paint,ed,detail)=>{
  const set=detail>1?HI:LO,n=detail>1?20:10,DARK='#0e1114',TRIM='#171b1f',GLASS='#1c2429',BRIGHT='#c3c9ce',STRIPE='#d9dde0';
  const m={id:'gt40',variantId:'gt40',name:C.gt40.name,l:4.146,w:1.775,h:1.025,paint,edition:ed,cabin:'porsche',glassFloor:.6,parts:[]};   // glassFloor: its windscreen starts lower than the 0.8 m the game expects
  // ---- one skin: paint, stripes, wheel wells, floor and the flat tail
  const body={v:[],faces:[],closed:true,material:'paint',component:'body',crease:.8},seen=new Map();
  both(body,seen,set,'paint','paint');both(body,seen,set,'stripe','accent',STRIPE);both(body,seen,set,'well','trim',DARK);both(body,seen,set,'tail','paint');m.parts.push(body);
  // ---- glass, lamps and openings
  sheet(m,set,'glass','glass',GLASS,{want:z=>z>0});sheet(m,set,'glass','glass',GLASS,{want:z=>z<=0});
  for(const s of [1,-1])sheet(m,set,'sideglass','glass',GLASS,{sides:[s]});
  const fixed={fixed:true};sheet(m,set,'lamp','trim','#20262b',fixed);sheet(m,set,'bulb','head','#eef6ff',fixed);sheet(m,set,'fog','head','#f2d58a',fixed);sheet(m,set,'dark','grille','#07090b',fixed);
  // ---- the tail: a dark opening with bars, four round lamps and the two exhausts
  plate(m,[[-.50,.397],[.50,.397],[.555,.525],[-.555,.525]],.003,'grille','#07090b');
  if(detail>0){for(const x of [-.155,.155])plate(m,[[x-.006,.399],[x+.006,.399],[x+.006,.523],[x-.006,.523]],.0055,'trim',TRIM);for(const y of [.43,.461,.492])plate(m,[[-.50,y],[.50,y],[.50,y+.004],[-.50,y+.004]],.005,'trim',TRIM);}
  for(const s of [-1,1]){
   plate(m,round(s*.665,.535,.045,n),.004,'trim',BRIGHT);plate(m,round(s*.665,.535,.036,n),.007,'tail','#e0222c');
   plate(m,round(s*.672,.447,.040,n),.004,'trim',BRIGHT);plate(m,round(s*.672,.447,.032,n),.007,'tail','#f0a53a');
   exhaustTip(m,s*.075,.461,back(0,.461)[2]-.10,.052,.20,detail,'#8d9498');
  }
  // the spoiler: a thin blade along the top edge of the tail
  {const edge=[...LIP,...LIP.slice(0,-1).reverse().map(([x,y,z])=>[-x,y,z])].filter((_,k,q)=>detail>1||k%3===0||k===q.length-1),up=[0,.922,-.387],t=.0045;
   const rows=edge.map(([x,y,z])=>{const w=.072*Math.max(.25,Math.min(1,(.8-Math.abs(x))/.1)),p=k=>[x,y+up[1]*k,z+up[2]*k];const a=p(-.008),b=p(w);return [[a[0],a[1],a[2]+t],[b[0],b[1],b[2]+t],[b[0],b[1],b[2]-t],[a[0],a[1],a[2]-t]];});
   loft(m,rows,'paint');m.parts.at(-1).component='rearWing';orientSolid(m.parts.at(-1));}
  // ---- the rear deck: two snorkels with dark mouths, and the low scoop between them
  for(const s of [-1,1]){
   const x0=s*.36,k=detail>1?14:8,shape=[[.052,.046,.872,0],[.056,.050,.862,.027],[.055,.050,.852,.085],[.049,.050,.826,.185],[.038,.040,.794,.285],[.022,.026,.764,.385],[.005,.006,.740,.465]];
   const ring=([w,h,y,d],grow=1)=>Array.from({length:k},(_,j)=>{const a=j/k*2*PI,e=.8,c=Math.cos(a),q=Math.sin(a);return [x0+w*grow*Math.sign(c)*Math.abs(c)**e,y+h*grow*Math.sign(q)*Math.abs(q)**e,-1.134-d];});
   loft(m,shape.map(q=>ring(q)),'paint');orientSolid(m.parts.at(-1));
   const mouth=ring(shape[0],.8).map(p=>[p[0],p[1],p[2]+.003]);m.parts.push({v:mouth,faces:[{i:mouth.map((_,j)=>j),normal:[0,0,1],material:'grille',color:'#07090b'}],closed:false,material:'grille'});
   prism8(m,[[x0-.02,.74,-1.44],[x0+.02,.74,-1.44],[x0+.02,.75,-1.17],[x0-.02,.75,-1.17],[x0-.02,.80,-1.44],[x0+.02,.80,-1.44],[x0+.02,.85,-1.17],[x0-.02,.85,-1.17]],'paint');
   doorMirror(m,s,[s*.735,.652,.665],{reach:.015,w:.075,h:.045,lift:.055,stalk:BRIGHT,color:BRIGHT,detail});
  }
  prism8(m,[[-.131,.74,-1.54],[.131,.74,-1.54],[.131,.74,-1.15],[-.131,.74,-1.15],[-.131,.768,-1.54],[.131,.768,-1.54],[.131,.872,-1.15],[-.131,.872,-1.15]],'paint');
  {const v=[[-.112,.80,-1.147],[.112,.80,-1.147],[.112,.858,-1.147],[-.112,.858,-1.147]];m.parts.push({v,faces:[{i:[0,1,2,3],normal:[0,0,1],material:'grille',color:'#07090b'}],closed:false,material:'grille'});}
  // ---- wheels: eight flat spokes with a centre-lock hub, wider at the back
  const style={...W10,spokes:8,twin:false,spokeW:[.040,.052],spoke:'#a99a6a',face:'#c9b783',lip:'#d8c998',barrel:'#8f8257',cap:BRIGHT,hub:.05,caliper:'#5d646a'};
  for(const s of [-1,1]){wheelSet(m,{...style,R:.315,width:.215,rim:.196,disc:.148,caliperA:-PI/2-.3,side:s,x:s*.695,z:WF},detail);wheelSet(m,{...style,R:.335,width:.285,rim:.196,disc:.146,caliperA:PI/2+.3,side:s,x:s*.700,z:WR},detail);}
  m.bounds={min:[-.8875,0,-HALF],max:[.8875,1.025,HALF]};return m;
 };
}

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
    const yw=topY(sec,-half+.35,0)+.12;if(E.plain){const z=-half+.30;box(m,0,topY(sec,z,0)-.005,z,1.56,.035,.26,'trim',blk);box(m,0,topY(sec,z,0)+.028,z-.11,1.56,.012,.05,'trim',blk);}
    else wing2(m,{span:1.0,chord:.36,z:-half+.48,y:yw,thick:.04,col:blk,gurney:red,plates:{above:.04,below:.10,col:blk},mounts:[-.22,.22],swan:true,mountZ:-half+.55,mountCol:blk,base:(x,z)=>topY(sec,z,x)});
   }},E.base,E,detail);
  return m;};
 /* v110.84 (owner: "the bugatti divo looks excellent, but the normal bugatti looks bad"): the Chiron is built on the Divo's
  * body (the same car underneath) in its own paint, with a carbon lower body and C-line, quiet dark accents instead of red,
  * and its flush rear spoiler instead of the Divo's fixed wing. Its own photo trace (vehicle-fit FIT.chiron) still fits the
  * roof line to the Chiron's. */
 FLEET.chiron=(paint,ed,detail)=>{const m=FLEET.divo(paint,{...editions.chiron,base:paint,accent:'#16181c',second:'#30353b',wheel:'#1b1d21',plain:true},detail);
  m.variantId='chiron';m.name=C.chiron.name;m.cabin='bugatti';m.edition=null;return m;};
}

/* ===================== Revision batch 3 (2026-11-05 night) ========================= */
const wheelZ=m=>{const zs=m.parts.filter(p=>p.component==='wheel').map(p=>p.v.reduce((a,v)=>a+v[2],0)/p.v.length);return [Math.max(...zs),Math.min(...zs)];};
const bodyOf=m=>m.parts.find(p=>p.component==='body');
/* ------------------------------ Koenigsegg Jesko Attack (edition) ------------------
 * Jesko body with the Attack's downforce kit: deep carbon splitter with canards and the
 * tall swan-neck wing with upswept end plates (top ~1.30 m), from the side and rear photos. */
FLEET.jesko_attack=(paint,ed,detail)=>{
 const E=ed||editions.jesko,m=FLEET.jesko(E.base,E,detail);m.variantId='jesko_attack';m.name='Koenigsegg Jesko Attack';m.cabin='jesko';m.edition=E;
 const half=m.l/2,sec=m.section,[zF,zR]=wheelZ(m),cf='#1c1f24';
 m.parts=m.parts.filter(p=>p.component!=='rearWing');
 const st=m.parts.length;
 box(m,0,.075,half-.20,1.70,.025,.24,'trim',cf);
 for(const s of [-1,1]){for(const [y,dz,w]of [[.24,0,.14],[.33,-.05,.11]])panel(m,[[s*.86,y,half-.18+dz],[s*(.86+w),y+.01,half-.26+dz],[s*(.86+w-.01),y+.03,half-.38+dz],[s*.86,y+.03,half-.34+dz]],.012,'trim'),m.parts[m.parts.length-1].faces.forEach(f=>f.color=cf);
  panel(m,[[s*.98,.10,half-.40],[s*.98,.10,zF+.10],[s*.98,.22,zF+.10],[s*.98,.18,half-.40]],.012,'trim');m.parts[m.parts.length-1].faces.forEach(f=>f.color=cf);}
 for(const q of m.parts.slice(st))q.component='splitter';
 wing2(m,{span:1.0,chord:.40,z:zR-.02,y:1.20,thick:.05,col:cf,gurney:E.base,plates:{above:.14,below:.05,col:cf},mounts:[-.30,.30],swan:true,mountZ:zR+.15,mountCol:cf,base:(x,z)=>topY(sec,z,x)});
 m.h=1.34;m.bounds={min:[-1.12,0,-half-.2],max:[1.12,1.36,half+.25]};return m;};
/* ------------------------------ Corvette C8.R (edition) ----------------------------
 * C8 body widened to 2.05 m with the GTLM kit: splitter, dive planes, swan-neck wing,
 * yellow with a grey centre stripe, grey/black lower body, red mirrors, white number
 * boards. No sponsor or brand marks.                                                  */
FLEET.c8r=(paint,ed,detail)=>{
 const E=ed||editions.corvette,m=FLEET.corvette(E.base,null,detail);m.variantId='c8r';m.name='Chevrolet Corvette C8.R';m.cabin='c8r';m.edition=E;
 const half=m.l/2,sec=m.section,body=bodyOf(m),[zF,zR]=wheelZ(m),grey='#7c858c',cf='#1c1f24',red='#c3202b';
 m.parts=m.parts.filter(p=>p.component!=='rearWing');
 for(const f of body.faces){if(f.material!=='paint')continue;const y=f.i.reduce((a,i)=>a+body.v[i][1],0)/f.i.length;if(y<.30)f.color='#2a2e33';}
 for(const p of m.parts)if(p.component==='mirror')for(const f of p.faces)if(f.material==='paint')f.color=red;
 for(const s of [-1,1]){
  decal.side(m,s,[[zF-.42,.30],[zR+.42,.30],[zR+.55,.44],[zF-.60,.40]],'accent',grey,.0024);
  decal.side(m,s,[[zF-.50,.62],[zF-.95,.46],[zF-1.30,.34],[zF-1.20,.32],[zF-.85,.42]],'accent',cf,.0028);
  decal.side(m,s,roundRect(zF-1.20,.66,.40,.30,.02),'accent','#f4f4ef',.0030);
  livery.side(m,s,'3',zF-1.20,.66,.22,'#15181b',.0036,{weight:.22});
  decal.side(m,s,[[zR+.62,.58],[zR+.40,.70],[zR+.38,.66],[zR+.60,.54]],'accent',cf,.0028);
 }
 decal.top(m,[[-.18,half-.08],[.18,half-.08],[.18,-half+.30],[-.18,-half+.30]],'accent',grey,.0020);
 decal.top(m,[[-.012,half-.08],[.012,half-.08],[.012,-half+.30],[-.012,-half+.30]],'accent',E.base,.0030);
 decal.top(m,roundRect(0,zF+.35,.30,.24,.03),'accent','#f4f4ef',.0034);livery.top(m,'3',0,zF+.35,.16,'#15181b',[-1,0],[0,-1],.004,{weight:.22});
 const st=m.parts.length;
 box(m,0,.07,half-.18,1.70,.025,.26,'trim',cf);
 for(const s of [-1,1])for(const [y,dz]of [[.26,0],[.36,-.06]])panel(m,[[s*.84,y,half-.15+dz],[s*.98,y+.01,half-.24+dz],[s*.97,y+.03,half-.36+dz],[s*.84,y+.03,half-.32+dz]],.012,'trim'),m.parts[m.parts.length-1].faces.forEach(f=>f.color=cf);
 for(const x of [-.6,-.3,0,.3,.6])panel(m,[[x,.08,-half+.40],[x,.08,-half-.12],[x,.36,-half-.12],[x,.12,-half+.40]],.016,'trim');
 for(const q of m.parts.slice(st))q.faces.forEach(f=>f.color??=cf);
 wing2(m,{span:.92,chord:.32,z:-half+.30,y:1.22,thick:.04,col:cf,gurney:red,plates:{above:.08,below:.10,col:red},mounts:[-.28,.28],swan:true,mountZ:-half+.40,mountCol:cf,base:(x,z)=>topY(sec,z,x)});
 mountSurfaces(m,[body]);
 const k=2.05/1.934;for(const p of m.parts){const seen=new Set();for(const v of p.v){if(seen.has(v))continue;seen.add(v);v[0]*=k;}for(const f of p.faces)if(f.i.length>=3){const n=newell(p.v,f.i);if(Math.hypot(...n)>.5)f.normal=n;}}
 m.w=2.05;m.h=1.26;m.bounds={min:[-1.12,0,-half-.25],max:[1.12,1.28,half+.2]};return m;};
/* ------------------------------ Skyline GT-R R34 edition livery ---------------------
 * Keeps the earlier (preferred) body. Livery from the photos: a field of blue slashes,
 * top leaning rearward, bounded below by the sill and above by a line rising from mid
 * door to the belt at the rear quarter; a light-blue leading edge on each slash; twin
 * blue stripes over hood, roof, boot and down the front bumper.                        */
function clipPoly(poly,clip){let out=poly;for(let i=0;i<clip.length;i++){const a=clip[i],b=clip[(i+1)%clip.length],inside=p=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>=0,inp=out;out=[];
  for(let j=0;j<inp.length;j++){const p=inp[j],q=inp[(j+1)%inp.length],ip=inside(p),iq=inside(q);if(ip)out.push(p);if(ip!==iq){const d1=(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]),d2=(b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]),t=d1/(d1-d2);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}}if(out.length<3)return [];}return out;}
{const base=FLEET.r34;
 FLEET.r34=(paint,ed,detail)=>{const m=base(paint,ed,detail);if(!ed||m.__liv)return m;m.__liv=true;
  const half=m.l/2,[zF,zR]=wheelZ(m),blue='#1f4fbf',lt='#69a3ea',st=m.parts.length;
  for(const s of [-1,1]){
   // region (z,y), counter-clockwise when seen with z to the right
   const zf=zF+.30,zr=-half+.08,reg=[[zr,.20],[zf,.20],[zf,.40],[zF-.55,.56],[zR+.25,.86],[zr,.88]].map(([z,y])=>[-z,y]).reverse();
   for(let k=0;k<22;k++){const z=zf-k*.24,w=.17,lean=.48,q=[[z,.18],[z-w,.18],[z-w-lean,.92],[z-lean,.92]].map(([a,b])=>[-a,b]);
    const c=clipPoly(q,reg);if(c.length)decal.side(m,s,c.map(([a,b])=>[-a,b]),'accent',blue,.0026);
    const e=clipPoly([[z,.18],[z-.035,.18],[z-.035-lean,.92],[z-lean,.92]].map(([a,b])=>[-a,b]),reg);if(e.length)decal.side(m,s,e.map(([a,b])=>[-a,b]),'accent',lt,.0032);}
   decal.side(m,s,[[half-.05,.30],[zF+.40,.30],[zF+.45,.42],[half-.05,.42]],'accent',blue,.0026);
  }
  // Stripes skip the glass: find the windscreen and rear-window spans from the glass decals.
  const gl=[];for(const p of m.parts)if(p.material==='glass'&&p.mountAxis===1&&p.v.length){const zs=p.v.map(v=>v[2]);gl.push([Math.min(...zs)-.03,Math.max(...zs)+.03]);}
  const runs=[[-half+.03,half-.03]];for(const [g0,g1]of gl)for(let r=runs.length-1;r>=0;r--){const [a0,a1]=runs[r];if(g1<=a0||g0>=a1)continue;runs.splice(r,1,...[[a0,g0],[g1,a1]].filter(([u,v])=>v-u>.05));}
  for(const s of [-1,1]){const a=.045,b=.30;for(const [z0,z1]of runs)decal.top(m,[[s*a,z1],[s*b,z1],[s*b,z0],[s*a,z0]],'accent',blue,.0034);
   decal.front(m,[[s*a,.14],[s*b,.14],[s*b,.56],[s*a,.56]],'accent',blue,.0050);decal.rear(m,[[s*a,.62],[s*b,.62],[s*b,.98],[s*a,.98]],'accent',blue,.0034);
   decal.rear(m,[[s*.70,.20],[s*.86,.20],[s*.80,.40],[s*.64,.40]],'accent',blue,.0034);}
  mountSurfaces(m,[bodyOf(m)]);return m;};
}
/* ------------------------------ Ford Raptor fronts (R and gen 1) -------------------- */
function raptorFront(c,gen){
 const bc=(m,x,y,z,w,h,l,mat,col)=>box(m,x,y-h/2,z,w,h,l,mat,col);
 const {m,sec,half,zF}=c,blk='#14171a',amber='#e8a43a',zf=half,st=m.parts.length;
 if(gen==='R'){
  bc(m,0,1.165,zf+.005,1.94,.47,.03,'trim',blk);bc(m,0,1.165,zf+.022,1.40,.40,.01,'grille','#07090b');
  for(const s of [-1,1])for(const [y,h,dy]of [[1.32,.035,-.02],[1.165,.10,0],[1.01,.035,.02]]){const v=[[s*.02,y-h/2,zf+.025],[s*.70,y-h/2+dy,zf+.025],[s*.70,y+h/2+dy,zf+.025],[s*.02,y+h/2,zf+.025],[s*.02,y-h/2,zf+.05],[s*.70,y-h/2+dy,zf+.05],[s*.70,y+h/2+dy,zf+.05],[s*.02,y+h/2,zf+.05]];prism8(m,v,'trim','#2b3137');}
  for(const y of [1.245,1.085])for(let k=-5;k<=5;k++)bc(m,k*.125,y,zf+.035,.022,.07,.02,'trim','#2b3137');
  for(const x of [-.26,0,.26])bc(m,x,1.375,zf+.04,.13,.028,.012,'head',amber);
  for(const s of [-1,1]){bc(m,s*.87,1.165,zf+.03,.30,.40,.02,'glass','#1b2731');
   for(const y of [1.25,1.08]){bc(m,s*.86,y,zf+.045,.10,.09,.01,'metal','#9aa3aa');bc(m,s*.86,y,zf+.051,.065,.06,.006,'head','#f2f8ff');}
   bc(m,s*1.005,1.15,zf+.047,.03,.38,.012,'head','#f2f8ff');bc(m,s*.80,1.355,zf+.047,.42,.026,.012,'head',amber);}
  bc(m,0,.83,zf+.04,1.96,.22,.16,'trim',blk);for(const s of [-1,1]){bc(m,s*.92,.84,zf+.125,.16,.06,.01,'head','#e6e6e6');bc(m,s*.60,.84,zf+.125,.20,.10,.01,'grille','#0b0d10');}
  bc(m,0,.62,zf+.10,1.48,.22,.18,'metal','#a9b0b6');bc(m,0,.61,zf+.192,.56,.11,.01,'grille','#0b0d10');for(const s of [-1,1])bc(m,s*.52,.64,zf+.192,.26,.13,.01,'trim',blk);
  bc(m,0,.49,zf+.05,1.30,.05,.22,'metal','#7f878d');for(const s of [-1,1])bc(m,s*.45,.52,zf+.16,.06,.05,.04,'metal','#c3202b');
 }else{
  bc(m,0,1.18,zf+.01,1.30,.40,.03,'trim',blk);bc(m,0,1.18,zf+.027,1.22,.33,.01,'grille','#07090b');
  for(let r=0;r<5;r++)for(let k=0;k<12;k++){const x=-.56+k*.102+(r%2)*.05,y=1.05+r*.065;if(Math.abs(x)<.58)bc(m,x,y,zf+.032,.06,.02,.012,'trim','#262c32');}
  bc(m,0,1.18,zf+.04,1.24,.085,.02,'trim','#22272c');
  for(const s of [-1,1]){decal.front(m,[[s*.66,1.02],[s*1.0,1.04],[s*1.03,1.30],[s*.66,1.33]],'trim',blk,.0016);decal.front(m,[[s*.69,1.05],[s*.98,1.06],[s*1.0,1.28],[s*.69,1.30]],'glass','#1b2731',.0024);
   decal.front(m,ellipse(s*.84,1.20,.07,.07,20),'metal','#9aa3aa',.003);decal.front(m,ellipse(s*.84,1.20,.05,.05,18),'head','#f2f8ff',.0036);decal.front(m,[[s*.70,1.06],[s*.97,1.07],[s*.97,1.11],[s*.70,1.10]],'head',amber,.0034);}
  bc(m,0,.84,zf+.05,1.96,.30,.16,'trim','#2b3036');for(const s of [-1,1]){bc(m,s*.86,.84,zf+.132,.22,.13,.01,'grille','#0b0d10');bc(m,s*.42,.90,zf+.14,.30,.10,.02,'trim',blk);}
  bc(m,0,.80,zf+.132,.56,.12,.01,'grille','#0b0d10');
  bc(m,0,.62,zf+.07,1.24,.18,.15,'metal','#a9b0b6');for(const s of [-1,1])bc(m,s*.34,.62,zf+.147,.13,.08,.01,'grille','#0b0d10');
 }
 if(gen!=='R')for(const p of m.parts.slice(st)){const seen=new Set();for(const v of p.v){if(seen.has(v))continue;seen.add(v);v[1]-=.08;}}
 // Seat every fascia part on the actual nose: its back face goes to the skin at its x,y.
 const body=bodyOf(m);let face;try{face=fasciaSampler(body,1);}catch(e){face=null;}
 for(const p of m.parts.slice(st)){p.component='frontFascia';if(!face||p.mountAxis!==undefined)continue;const xs=p.v.map(v=>v[0]),ys=p.v.map(v=>v[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
  let zs;try{zs=face(clamp(cx,-.9,.9),clamp(cy,.5,1.4));}catch(e){zs=null;}if(zs===null)continue;const dz=Math.min(0,zs-zf),seen=new Set();for(const v of p.v){if(seen.has(v))continue;seen.add(v);v[2]+=dz;}}
}
function raptorHood(c,gen,ws){
 const {m,sec,zF}=c,z0=zF+.45,z1=ws+.08,zc=(z0+z1)/2,len=z0-z1;
 if(gen==='R'){decal.top(m,roundRect(0,zc,1.02,len+.06,.10),'metal','#b8bec3',.0018);decal.top(m,roundRect(0,zc,.94,len,.08),'trim','#23272b',.0026);
  const zv=z1+.22,yv=topY(sec,zv,0);box(m,0,yv-.02,zv,.72,.10,.34,'trim','#1b1e22');for(const x of [-.22,0,.22])box(m,x,yv+.08,zv,.03,.03,.30,'trim','#2b3036');box(m,0,yv+.03,zv+.172,.66,.05,.01,'grille','#07090b');}
 else{decal.top(m,roundRect(0,z1+.18,1.30,.28,.04),'trim','#23272b',.0022);for(const s of [-1,1])decal.top(m,roundRect(s*.45,z1+.20,.30,.12,.02),'grille','#07090b',.0032);}
}
function makeRaptor(o){
 const S=fleetSpecM(o.PM,o.D),G=glassM(S,o.D),Z=S.map.zm;
 return (paint,ed,detail)=>buildGenerated({endFacing:.35,id:'raptor',variantId:o.variant,name:o.name,cabin:'raptor',w:2.20,h:o.D.H,spec:S,paint:ed?ed.base:paint,...G,
  wheels:[{R:o.R,width:.32,rim:.216,x:.92,disc:.18,caliperA:-PI/2-.3},{R:o.R,width:.32,rim:.216,x:.92,disc:.17,caliperA:PI/2+.3}],wheelStyle:{...W5,twin:false,spokes:6,spoke:'#15181b',face:o.gen==='R'?'#24282d':'#3a4047',caliper:'#3a4047',lip:'#24282d',barrel:'#15181b'},
  details:c=>{const {m,sec,half,zF,zR}=c,blk='#14171a',amber='#e8a43a',[ce,be]=o.bed;
   stdBody(c,{cuts:o.cuts.map(Z),cutTop:o.D.H-.10,sillTop:.66,handle:[Z(o.handle),1.40],mirror:[Z(o.mirror),1.60,.18,.26,.20],mirrorCol:blk});
   for(const s of [-1,1])for(const z of [zF,zR]){const v=[],n=12,r0=o.R+.13,r1=o.R+.23;for(const [r,x]of [[r1,s*1.0],[r1,s*1.10],[r0,s*1.10],[r0,s*1.0]])for(let j=0;j<=n;j++){const a=-PI/2+j/n*PI;v.push([x,o.R+Math.cos(a)*r,z+Math.sin(a)*r]);}
    const f=[];for(let k=0;k<4;k++)for(let j=0;j<n;j++){const a=k*(n+1)+j,b=((k+1)%4)*(n+1)+j;f.push([a,a+1,b+1,b]);}f.push([0,n+1,2*(n+1),3*(n+1)],[n,4*(n+1)-1,3*(n+1)-1,2*(n+1)-1]);const p={v,faces:f.map(i=>({i,material:'trim',color:blk})),closed:true,material:'trim'};orientSolid(p);m.parts.push(p);}
   sides(m,[[zF-.62,1.30],[zF-.78,1.26],[zF-.80,1.08],[zF-.66,1.12]],'grille',blk,.002);
   for(const s of [-1,1])box(m,s*1.02,.58,Z(o.step),.14,.045,1.55,'trim',blk);
   /* bed cover and rails kept inside the body's rounded shoulder: at x=1.0 the flat decals cut through the side panel */
   decal.top(m,roundRect(0,(Z(ce)+Z(be))/2,1.66,Z(ce)-Z(be),.04),'trim','#1a1d21',.002);
   for(const s of [-1,1])decal.top(m,[[s*.84,Z(ce-.02)],[s*.95,Z(ce-.02)],[s*.95,Z(be+.05)],[s*.84,Z(be+.05)]],'trim',blk,.0024);
   raptorHood(c,o.gen,Z(o.ws));raptorFront(c,o.gen);
   if(o.gen==='R')for(let j=-2;j<=2;j++)box(m,j*.16,topY(sec,Z(o.roofF),0)+.012,Z(o.roofF),.06,.02,.03,'head',amber);
   for(const s of [-1,1])decal.rear(m,roundRect(s*.96,1.30,.10,.42,.02),'tail',undefined,.0026);
   box(m,0,.72,-half-.03,1.92,.28,.10,'trim',o.gen==='R'?blk:'#2b3036');decal.rear(m,[[-.22,.92],[.22,.92],[.22,1.03],[-.22,1.03]],'plate','#e2e3dc',.0016);
   for(const s of [-1,1])exhaustTip(m,s*.62,.56,-half-.02,.055,.06,detail);
  }},paint,ed,detail);
}
FLEET.raptor=makeRaptor({gen:'R',variant:'raptor',name:C.raptor.name,R:.47,bed:[3.80,5.70],cuts:[1.82,2.78],handle:2.55,mirror:1.92,step:2.70,ws:1.72,roofF:2.30,
 D:{flatFront:true,endRoundRear:.015,L:5.80,H:2.03,wb:3.686,Wf:1.04,Wr:1.0,waist:0,roof:.74,aBase:.84,cBase:.78,beltIn:.13,crestIn:.05,crestInH:.06,hood:.74,floor:.45,sill:.60,noseBottom:.55,tailBottom:.62,yw:1.20,fr:.20,rr:.06,tipF:.92,tipR:.97,wheels:[{R:.47},{R:.47}],archGap:.09,roofDrop:.03,noRearGlass:true,cabBlend:.05},
 PM:{fOH:.95,top:[[0,1.40],[.02,1.44],[.2,1.46],[.7,1.48],[1.3,1.51],[1.72,1.53],[2.0,1.80],[2.25,1.99],[2.6,2.03],[3.55,2.03],[3.68,2.0],[3.72,1.80],[3.74,1.60],[3.78,1.58],[5.72,1.58],[5.80,1.52]],
  belt:[[1.72,1.54],[3.70,1.56]],shoulder:[[0,1.38],[.2,1.43],[1.0,1.47],[1.72,1.52],[3.7,1.55],[5.8,1.57]],ws:1.72,roofF:2.25,roofR:3.55,rw:3.72,
  dlo:[[1.82,1.56],[2.12,1.88],[2.30,1.96],[3.55,1.96],[3.62,1.56]],glass:[[[1.90,1.58],[2.15,1.88],[2.32,1.93],[2.75,1.93],[2.75,1.58]],[[2.85,1.93],[3.52,1.93],[3.55,1.58],[2.85,1.58]]]}});
{
 const PM=pxPM({x0:15,axF:130,axR:640,x1:775,ground:268,kv:1.99/250,fOH:.83,wb:3.67,rOH:.97},{
  top:[[15,170],[16,104],[26,98],[80,92],[150,86],[215,82],[225,72],[262,42],[300,20],[400,17],[505,18],[515,40],[520,80],[540,80],[770,78],[775,100],[775,170]],
  belt:[[220,84],[518,84]],shoulder:[[18,110],[80,94],[220,86],[518,86],[770,82]],ws:220,roofF:300,roofR:505,rw:515,
  dlo:[[230,84],[268,45],[300,24],[505,24],[510,84]],glass:[[[248,82],[285,45],[305,30],[385,30],[385,82]],[[398,30],[500,30],[502,82],[398,82]]]});
 const d=PM.d;
 FLEET.raptor_g1=makeRaptor({gen:'G1',variant:'raptor',name:'Ford F-150 SVT Raptor',R:.435,bed:[d(525),d(770)],cuts:[d(232),d(392)],handle:d(360),mirror:d(240),step:d(390),ws:d(220),roofF:d(320),
  D:{flatFront:true,endRoundRear:.015,L:5.47,H:1.99,wb:3.67,Wf:1.04,Wr:1.0,waist:0,roof:.74,aBase:.84,cBase:.78,beltIn:.13,crestIn:.05,crestInH:.06,hood:.74,floor:.42,sill:.56,noseBottom:.52,tailBottom:.60,yw:1.15,fr:.20,rr:.06,tipF:.90,tipR:.97,wheels:[{R:.435},{R:.435}],archGap:.09,roofDrop:.03,noRearGlass:true,cabBlend:.05},PM});
}
/* ------------------------------ Miata twin-turbo LS bay (photos) ------------------------
 * Hood off. Turbos sit where the pop-up lamps were, facing forward with lit halo rings;
 * stainless dump tubes stand up behind them, red BOVs and couplers, a black intake
 * plenum with a polished elbow running forward to the intercooler, black corner plates
 * and the row of vent holes across the nose.                                            */
/* v110.84 (owner: "fix how the engine block for the twin turbo LS miata is"): a real-looking LS V8 sitting up through the
 * cut hood instead of stacked blocks. Built with the hood top at y 0.58 and lifted onto this car's hood below. Block and
 * heads, black valve covers with four coil packs a side, the silver intake with its runners and a throttle body facing
 * forward, stainless headers into a turbo on each side (cast turbine housing, polished compressor, cone filter), charge
 * pipes forward to the intercooler and back to the throttle body, wastegates with dump pipes up through the hood. */
lsDetail=function(m,detail){const half=m.l/2,zc=half-.86,n=detail===0?10:20,st=m.parts.length;
 const cyl=(x,y,z,r,len,mat,col,axis='z')=>{revolve(m,0,0,0,[[0,r],[-len,r],[-len,.0001],[0,.0001]],n,mat,col);const p=m.parts[m.parts.length-1];for(const v of p.v){const X=v[0];if(axis==='z'){v[0]=x+v[2];v[2]=z+X*-1;v[1]=y+v[1];}else if(axis==='x'){const Y=v[1];v[1]=y+v[2];v[2]=z+Y;v[0]=x+X*-1;}else{v[0]=x+v[2];v[2]=z+v[1];v[1]=y-X;}}orientSolid(p);};
 const pipe=(pts,r,col)=>{for(let k=1;k<pts.length;k++)beam(m,pts[k-1],pts[k],r,'metal',col);if(detail>0)for(let k=1;k<pts.length-1;k++)revolveBall(pts[k],r,col);};
 const revolveBall=(p,r,col)=>{revolve(m,0,0,0,[[0,r],[-r*.7,r*.7],[-r,.0001],[r*.7,r*.7]].map(([a,b])=>[a,b]),8,'metal',col);const q=m.parts[m.parts.length-1];for(const v of q.v){v[0]+=p[0];v[1]+=p[1];v[2]+=p[2];}orientSolid(q);};
 const cast='#4a4f55',alu='#b9bfc4',polish='#dde2e6',black='#17191c',steel='#9a8a78';
 // radiator and fans at the nose, the intercooler in front of it
 box(m,0,.09,half-.42,.98,.28,.05,'metal','#2a3036');box(m,0,.10,half-.46,.70,.24,.03,'grille','#15181b');
 box(m,0,.13,half-.33,.94,.17,.06,'metal','#c9cfd3');if(detail>0)for(let j=0;j<5;j++)box(m,0,.145+j*.03,half-.297,.92,.008,.01,'metal','#8f979d');
 // block, sump and the two cylinder heads
 box(m,0,.22,zc,.40,.18,.62,'metal',cast);box(m,0,.14,zc-.05,.34,.08,.50,'metal','#30353a');
 for(const s of [-1,1]){box(m,s*.20,.38,zc,.16,.10,.64,'metal','#5c6268');
  // valve cover: a rounded black cover along the head, with its oil cap and four coil packs on the outer edge
  beam(m,[s*.21,.52,zc-.30],[s*.21,.52,zc+.30],.06,'trim',black);box(m,s*.21,.47,zc,.15,.05,.62,'trim',black);
  if(detail>0)cyl(s*.17,.58,zc+.18,.022,.03,'trim','#c2a23a','y');
  for(let k=0;k<4;k++){const z=zc+.225-k*.15;box(m,s*.285,.50,z,.05,.07,.055,'trim','#0f1113');if(detail>0)beam(m,[s*.285,.57,z],[s*.24,.58,z-.03],.008,'trim','#b02a2a');}
  // headers: four stainless primaries from the outside of the head down to a collector
  const col=[s*.34,.26,zc+.10];for(let k=0;k<4;k++){const z=zc+.225-k*.15;pipe([[s*.28,.40,z],[s*.34,.36,z],[s*.36,.30,(z+col[2])/2],col],.022,steel);}
  // the turbo: cast turbine housing on the collector, the centre section, a polished compressor facing forward and a cone filter
  const T=[s*.42,.36,zc+.18];cyl(T[0],T[1],T[2]-.02,.085,.09,'metal','#5a4a3e');cyl(T[0],T[1],T[2]+.025,.05,.05,'metal','#6f767c');cyl(T[0],T[1],T[2]+.13,.09,.10,'metal',polish);
  pipe([col,[s*.40,.30,zc+.12],[T[0],T[1]-.02,T[2]-.06]],.034,steel);
  cyl(T[0],T[1],T[2]+.24,.055,.11,'metal',polish);cyl(T[0],T[1],T[2]+.34,.07,.10,'trim',s>0?'#b52a2a':'#1f4f9c');
  // charge pipe: compressor out, up and forward to the intercooler end
  pipe([[T[0]-s*.06,T[1]+.08,T[2]+.12],[s*.38,.52,zc+.40],[s*.40,.30,half-.40],[s*.40,.21,half-.34]],.032,polish);
  // wastegate on the collector with its dump pipe out through the hood
  cyl(s*.37,.36,zc-.02,.035,.06,'metal','#3a3f45','y');pipe([[s*.37,.42,zc-.02],[s*.38,.62,zc-.06],[s*.39,.70,zc-.10]],.022,steel);
  // the down pipe under the car
  pipe([[T[0],T[1]-.06,T[2]-.10],[s*.38,.16,zc-.20],[s*.30,.10,zc-.60]],.034,'#6a6058');}
 // intake: a silver manifold between the heads with eight runners, fuel rails and a throttle body facing forward
 box(m,0,.46,zc,.22,.10,.56,'metal',alu);box(m,0,.56,zc+.02,.18,.06,.46,'metal','#a3a9ae');
 for(let k=0;k<4;k++)for(const s of [-1,1]){const z=zc+.21-k*.14;beam(m,[s*.05,.58,z],[s*.13,.49,z],.026,'metal',alu);}
 if(detail>0)for(const s of [-1,1])beam(m,[s*.12,.53,zc-.27],[s*.12,.53,zc+.27],.011,'metal','#c43535');
 cyl(0,.60,zc+.34,.058,.08,'metal',polish);cyl(0,.60,zc+.36,.045,.01,'grille','#07090b');
 // the cold side back from the intercooler to the throttle body, with a blow-off valve on it
 pipe([[0,.23,half-.33],[0,.50,half-.48],[0,.60,zc+.44]],.036,polish);cyl(.06,.58,half-.50,.03,.05,'metal','#2b5fb0','y');
 // hood cut-out round everything that stands proud
 for(const p of m.parts.slice(st))p.component='engine';
 const dy=topY(m.section,half-.75,0)-.58+.17;for(const p of m.parts.slice(st)){if(p.mountAxis!==undefined)continue;const seen=new Set();for(const v of p.v){if(seen.has(v))continue;seen.add(v);v[1]+=dy;}}
};

/* ------------------------------ Miata extra detail ---------------------------------- */
function miataMore(m,detail){const half=m.l/2,sec=m.section,[zF,zR]=wheelZ(m),st=m.parts.length,dk='#15181b';
 for(const s of [-1,1]){
  decal.side(m,s,roundRect(zF+.42,.50,.10,.035,.01),'head','#e8a43a',.0024);decal.side(m,s,roundRect(zR-.42,.55,.10,.035,.01),'tail','#b82a32',.0024);
  decal.side(m,s,roundRect(zF-1.05,.66,.14,.022,.008),'metal','#8b949b',.0024);
  surfaceLine(m,[[s*3,.70,zF-.42],[s*3,.30,zF-.44]],.005,'seam','#2c343b',0,.0012);surfaceLine(m,[[s*3,.70,zF-1.30],[s*3,.30,zF-1.28]],.005,'seam','#2c343b',0,.0012);
  decal.side(m,s,[[zF-.40,.17],[zR+.40,.17],[zR+.40,.20],[zF-.40,.20]],'trim',dk,.0016);}
 decal.side(m,1,ellipse(zR-.10,.68,.05,.05,14),'seam','#3a4148',.0024);
 // trunk and hood shut lines, third brake light, folded top, tail lamp segments, plate recess
 surfaceLine(m,[[-.62,3,zR-.05],[-.64,3,-half+.20],[.64,3,-half+.20],[.62,3,zR-.05],[-.62,3,zR-.05]],.005,'seam','#2c343b',1,.0014);
 box(m,0,topY(sec,-half+.18,0)+.012,-half+.18,.28,.02,.03,'tail');
 const zt=zR+.62,yt=topY(sec,zt,0);box(m,0,yt+.07,zt,1.12,.12,.32,'trim','#1c2024');box(m,0,yt+.14,zt-.02,1.0,.03,.24,'trim','#262b30');
 for(const s of [-1,1]){decal.rear(m,[[s*.33,.635],[s*.47,.632],[s*.47,.698],[s*.34,.70]],'head','#e8a43a',.0040);decal.rear(m,[[s*.62,.623],[s*.78,.617],[s*.77,.688],[s*.62,.692]],'head','#e6e8ea',.0040);}
 decal.rear(m,[[-.24,.42],[.24,.42],[.24,.57],[-.24,.57]],'trim',dk,.0010);
 // front: under-grille lip, small corner vents
 decal.front(m,[[-.70,.17],[.70,.17],[.66,.21],[-.66,.21]],'trim',dk,.0020);for(const s of [-1,1])decal.front(m,roundRect(s*.55,.27,.14,.05,.02),'grille',dk,.0024);
 if(detail>0)for(const s of [-1,1])beam(m,[s*.52,topY(sec,half-.92,.52)+.01,half-.92],[s*.48,topY(sec,half-.95,.48)+.02,half-.95],.004,'metal','#59626a');
}
{const mb=FLEET.miata;FLEET.miata=(paint,ed,detail,c)=>{const m=mb(paint,ed,detail,c);if(!m.__more){m.__more=true;miataMore(m,detail);mountSurfaces(m,[bodyOf(m)]);}return m;};}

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
 const wheel=(m,x,z,R,w)=>{const st=m.parts.length;wheel0(m,x,z,R,w);for(const p of m.parts.slice(st))p.component='wheel';};/* tagged so 3D renderers can swap in their own wheel assemblies */
 const wheel0=(m,x,z,R,w)=>{const n=8,v=[],s=Math.sign(x);for(const X of [x-w/2,x+w/2])for(let k=0;k<n;k++){const a=k/n*Math.PI*2;v.push([X,R+Math.sin(a)*R,z+Math.cos(a)*R]);}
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

/* ------------------------------ Motorcycles ---------------------------------
 * Built from measured side photos. Units: metres; x right, y up, z forward;
 * origin on the ground at the middle of the wheelbase.
 * Kawasaki Ninja H2 (stock): L 2.085, W 0.77 (mirrors), H 1.125, wb 1.455.
 * Side photo scale: 2.347 mm/px, axles at px (182,487) front and (802,480) rear,
 * ground at py 612; z = (492-px)*k, y = (612-py)*k.                           */
const BK=.002347,bz=px=>(492-px)*BK,by=py=>(612-py)*BK;
// superellipse ring, clockwise from lower-left like the car loft rings
function bikeRing(z,yb,yt,hw,o={}){const n=o.n||12,p=o.p||2.6,yc=(yb+yt)/2,hh=(yt-yb)/2,topW=o.topW??.62,botW=o.botW??.7,out=[];
 for(let i=0;i<n;i++){const t=(250-i*360/n)*Math.PI/180,c=Math.cos(t),s=Math.sin(t),ex=Math.sign(c)*Math.pow(Math.abs(c),2/p),ey=Math.sign(s)*Math.pow(Math.abs(s),2/p);
  const k=ey>0?mix(1,topW,ey):mix(1,botW,-ey);out.push([hw*ex*k+(o.dx||0),yc+hh*ey,z]);}return out;}
function angRing(z,yb,yt,hw,o={}){const h=yt-yb,bw=o.bw??.5,tw=o.tw??.35,hm=o.hm??.55,dx=o.dx||0;
 const L=o.flat?[[bw,0],[1,.22],[1,hm],[(1+tw)/2,.9],[tw,1]]:[[bw,0],[.9,.25],[1,hm],[(1+tw)/2,.86],[tw,1]];const pts=[];
 for(const [fx,fy] of L)pts.push([-hw*fx+dx,yb+h*fy,z]);for(const [fx,fy] of L.slice().reverse())pts.push([hw*fx+dx,yb+h*fy,z]);return pts;}
function flowRings(rings,k=4){if(rings.length<3)return rings;const out=[],n=rings.length,P=i=>rings[Math.max(0,Math.min(n-1,i))];
 for(let i=0;i<n-1;i++)for(let s=0;s<k;s++){const t=s/k,t2=t*t,t3=t2*t,a=P(i-1),b=P(i),c=P(i+1),d=P(i+2);
  out.push(b.map((_,j)=>[0,1,2].map(q=>.5*((2*b[j][q])+(-a[j][q]+c[j][q])*t+(2*a[j][q]-5*b[j][q]+4*c[j][q]-d[j][q])*t2+(-a[j][q]+3*b[j][q]-3*c[j][q]+d[j][q])*t3))));}
 out.push(rings[n-1]);return out;}
function hardLoft(m,rings,mat,k=4){loft(m,flowRings(rings,k),mat==='paint'?'__hard':mat);m.parts.at(-1).crease=.9;const p=m.parts.at(-1);if(mat==='paint'){for(const f of p.faces)f.material='paint';p.material='paint';}return p;}
function tubeN(m,a,b,r,n,mat,color){const axis=norm(sub(b,a)),u=norm(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u),pts=[];
 for(const p of [a,b])for(let j=0;j<n;j++){const an=j/n*Math.PI*2;pts.push(p.map((x,k)=>x+r*(u[k]*Math.cos(an)+v[k]*Math.sin(an))));}
 const f=[Array.from({length:n},(_,j)=>n-1-j),Array.from({length:n},(_,j)=>n+j)];for(let j=0;j<n;j++)f.push([j,(j+1)%n,n+(j+1)%n,n+j]);solid(m,pts,f,mat,color);}
function path(m,pts,r,n,mat,color){for(let i=0;i<pts.length-1;i++)tubeN(m,pts[i],pts[i+1],r,n,mat,color);}
function blob(m,c,rx,ry,rz,n,mat,color,squash){const rings=[];const k=Math.max(4,n/2|0);
 for(let i=0;i<=k;i++){const a=-Math.PI/2+Math.PI*i/k,zz=c[2]+Math.sin(a)*rz*(i===0?.999:i===k?.999:1),s=Math.max(.04,Math.cos(a)),ring=[];
  for(let j=0;j<n;j++){const t=(250-j*360/n)*Math.PI/180;ring.push([c[0]+Math.cos(t)*rx*s,c[1]+Math.sin(t)*ry*s*(squash&&Math.sin(t)<0?squash:1),zz]);}rings.push(ring);}
 rings.reverse();loft(m,rings,mat);const p=m.parts.at(-1);if(color)p.faces.forEach(f=>f.color=color);return p;}
function bikeWheel(m,z,R,rim,w,o,detail){const n=detail===0?14:detail===1?22:36,hub=o.hub||'#2a2d31';
 // tyre: revolved rounded section; rim lip; spokes; disc(s)
 const prof=[[-w/2,rim+.012],[-w/2,R-w*.28],[-w*.38,R-w*.07],[-w*.14,R-.003],[w*.14,R-.003],[w*.38,R-w*.07],[w/2,R-w*.28],[w/2,rim+.012]];
 revolve(m,0,R,z,prof,n,'rubber','#141618');
 revolve(m,0,R,z,[[-w*.42,rim+.014],[-w*.42,rim-.012],[w*.42,rim-.012],[w*.42,rim+.014]],n,'trim',o.rim||'#151719');
 if(o.stripe)for(const s of [-1,1])revolve(m,0,R,z,[[s*w*.43,rim-.002],[s*w*.43,rim-.012],[s*w*.435,rim-.012],[s*w*.435,rim-.002]],n,'trim',o.stripe);
 const sp=o.spokes||5;for(let i=0;i<sp;i++){const a=i/sp*Math.PI*2+(o.rot||0);
  for(const tw of o.twin?[-.16,.16]:[0]){const a2=a+tw;tubeN(m,[0,R+Math.sin(a)*.045,z+Math.cos(a)*.045],[0,R+Math.sin(a2)*(rim-.012),z+Math.cos(a2)*(rim-.012)],o.spokeR||.011,6,'trim',o.rim||'#151719');}}
 revolve(m,0,R,z,[[-.05,.0],[-.05,.045],[.05,.045],[.05,0]],12,'metal',hub);
 for(const x of o.discs||[]){revolve(m,x,R,z,[[-.003,.11],[-.003,o.discR||.165],[.003,o.discR||.165],[.003,.11]],n,'metal','#a9adb1');}}
// H2 mirror: swept, angular kite-shaped housing on a short stalk from the fairing
function mirror(m,s,base,tip,detail){tubeN(m,base,tip,.009,6,'trim','#16181b');
 const out=[[0,.012],[.075,.03],[.175,.022],[.195,.0],[.165,-.034],[.03,-.03]],d=.032,v=[];
 for(const zz of [d/2,-d/2])for(const [x,y] of out)v.push([tip[0]+s*x,tip[1]+y,tip[2]+zz-(x*.18)]);const n=out.length;
 const f=[Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>n+n-1-i)];for(let i=0;i<n;i++)f.push([i,(i+1)%n,n+(i+1)%n,n+i]);solid(m,v,f,'trim','#121416');
 const g=out.map(([x,y])=>[tip[0]+s*(x*.92+.008),tip[1]+y*.82,tip[2]-d/2-.002-(x*.18)]);patch(m,s>0?g.slice().reverse():g,'glass','#9fb4c4');
 if(detail>0){const l=[[.10,-.026],[.17,-.022],[.16,-.032],[.09,-.03]].map(([x,y])=>[tip[0]+s*x,tip[1]+y,tip[2]+d/2+.002-(x*.18)]);patch(m,s>0?l:l.slice().reverse(),'head','#ffcf7a');}}

C.ninja={name:'Kawasaki Ninja H2',l:2.085,w:.77,h:1.125,ax:[(1.0425-.7275)/2.085,(1.0425+.7275)/2.085],roof:[.2,.35,.6,.75],belt:.6,nose:.6,tail:.8,cabin:'ninja',bike:true};
FLEET.ninja=(paint,ed,detail)=>{
 const m={id:'ninja',variantId:'ninja',name:C.ninja.name,l:2.085,w:.77,h:1.125,paint,parts:[],bike:true};
 const RN=detail===0?10:detail===1?14:20,BLACK='#111315',DARK='#1d2024',ENG='#2b2e33',CHROME='#c9ccd0',GREEN='#3cc23a',P=paint;
 const zF=bz(182),zR=bz(802),RF=.296,RR=.312;
 // ---- body: front cowl + side fairing
 // pointed beak with a V-ridge on top and hard shoulder lines (narrow top plane, wide flat sides)
 const cowl=[[100,.73,.80,.012,.1],[110,.69,.85,.06,.12],[130,.655,.905,.115,.16],[170,.64,.948,.17,.22],[220,.595,.962,.215,.3],[272,.505,.93,.24,.36],[318,.458,.852,.24,.4],[358,.44,.75,.22,.45]];
 hardLoft(m,cowl.map(([px,yb,yt,hw,tw])=>angRing(bz(px),yb,yt,hw,{tw,bw:.4,hm:.6,flat:true})),'paint',2);/* big flat planes like the real H2 nose */const body=m.parts.at(-1);body.component='body';body.crease=.996;
 // ---- tank
 const tank=[[345,.70,.92,.19],[400,.70,.975,.25],[450,.70,.995,.26],[500,.70,.98,.25],[540,.72,.925,.22],[565,.74,.83,.17]];
 hardLoft(m,tank.map(([px,yb,yt,hw])=>angRing(bz(px),yb,yt,hw*.88,{tw:.74,bw:.82,hm:.55})),'paint');m.parts.at(-1).crease=.97;
 // ---- seat (black) and tail unit
 loft(m,[[555,.73,.80,.14],[590,.72,.835,.16],[640,.72,.84,.16],[690,.73,.855,.15],[705,.75,.86,.12]].map(([px,yb,yt,hw])=>bikeRing(bz(px),yb,yt,hw,{n:RN,topW:.8,botW:.9})),'trim');m.parts.at(-1).faces.forEach(f=>f.color='#17191c');
 hardLoft(m,[[600,.68,.80,.13],[700,.72,.94,.135],[780,.83,.98,.11],[850,.91,1.0,.065],[858,.94,.99,.045]].map(([px,yb,yt,hw])=>angRing(bz(px),yb,yt,hw,{tw:.72,bw:.6,hm:.66})),'paint');const tailPart=m.parts.at(-1);tailPart.crease=.97;
 // solid core: one faceted mass filling the whole void under tank, seat and tail, traced from the side photo
 // (engine block at the front, swingarm-pivot housing, then the tail subframe)
 loft(m,[[330,.30,.74,.15],[370,.16,.73,.17],[430,.13,.72,.175],[500,.13,.72,.175],[545,.19,.73,.165],[585,.33,.74,.15],[650,.44,.76,.12],[720,.62,.82,.09],[800,.79,.905,.06],[858,.90,.955,.04]]
  .map(([px,yb,yt,hw])=>angRing(bz(px),yb,yt,hw,{tw:.8,bw:.75,hm:.5})),'trim');m.parts.at(-1).faces.forEach(f=>f.color=ENG);
 // tail light + plate bracket
 decal.rear(m,[[.055,.945],[-.055,.945],[-.04,.975],[.04,.975]],'tail',undefined,.003);
 path(m,[[0,.90,bz(830)],[0,.85,bz(870)],[0,.79,bz(905)]],.02,6,'trim',BLACK);
 box(m,0,.67,bz(910),.18,.12,.012,'plate','#e2e3dc');box(m,0,.785,bz(908),.06,.03,.03,'trim',BLACK);
 for(const s of [-1,1]){tubeN(m,[0,.845,bz(875)],[s*.11,.845,bz(875)],.008,6,'trim',BLACK);box(m,s*.12,.833,bz(875),.035,.024,.04,'head','#ff8a3a');}
 // belly pan
 hardLoft(m,[[400,.13,.24,.17],[470,.12,.22,.18],[560,.14,.22,.15]].map(([px,yb,yt,hw])=>bikeRing(bz(px),yb,yt,hw,{n:10,topW:.9,botW:.8})),'paint');
 // ---- windscreen (two bent panels) and nose details
 const ws=(t)=>[mix(.15,.10,t),mix(.95,1.127,t),mix(bz(190),bz(286),t)];
 for(const side of [-1,1]){const pts=[];for(const t of [0,1]){const [hw,y,z]=ws(t);pts.push([0,y+.008,z+.01*t],[side*hw,y-.03,z-.02]);}
  const q=[pts[0],pts[1],pts[3],pts[2]];patch(m,side>0?q:q.slice().reverse(),'glass','#5a6e7c');}
 {const hex=(cx,cy,r)=>Array.from({length:6},(_,i)=>{const a=-Math.PI/2+i*Math.PI/3;return [cx+Math.cos(a)*r,cy+Math.sin(a)*r];}).reverse();
  decal.front(m,hex(0,.785,.04),'head','#f4f8ff',.003);for(const s of [-1,1])decal.front(m,hex(s*.045,.715,.017),'head','#e8f0ff',.003);
  for(const s of [-1,1]){const q=[[s*.06,.80],[s*.16,.83],[s*.18,.77],[s*.08,.74]];decal.front(m,s>0?q.slice().reverse():q,'grille','#08090b',.002);}}// headlight, position lamps, ram-air intakes
 // ---- frame: green trellis, both sides
 const head=[0,by(235),bz(300)],piv=[0,by(470),bz(555)];
 for(const s of [-1,1]){const X=s*.19;
  path(m,[[s*.09,head[1],head[2]-.02],[X,by(300),bz(420)],[X,by(330),bz(555)],[X,piv[1],piv[2]]],.016,8,'trim',GREEN);
  path(m,[[s*.09,head[1]-.08,head[2]-.03],[X,by(390),bz(420)],[X,by(470),bz(470)]],.014,8,'trim',GREEN);
  tubeN(m,[X,by(300),bz(420)],[X,by(390),bz(420)],.013,8,'trim',GREEN);tubeN(m,[X,by(300),bz(420)],[X,by(470),bz(470)],.012,8,'trim',GREEN);
  tubeN(m,[X,by(330),bz(555)],[X,by(390),bz(420)],.012,8,'trim',GREEN);tubeN(m,[X,by(330),bz(555)],[X,by(470),bz(470)],.012,8,'trim',GREEN);
  tubeN(m,[X,by(330),bz(555)],[s*.12,by(262),bz(640)],.013,8,'trim',BLACK);}
 for(const zz of [bz(420),bz(555)])tubeN(m,[-.19,by(330),zz],[.19,by(330),zz],.011,6,'trim',GREEN);
 // ---- engine: crankcase, cylinders, covers, supercharger + ram-air duct
 
 for(const s of [-1,1])revolve(m,s*.18,by(470),bz(470),[[-.012,0],[-.012,.085],[.012,.085],[.012,0]],RN,'metal','#3a3e44');
 revolve(m,-.18,by(340),bz(440),[[-.02,0],[-.02,.06],[.02,.06],[.02,0]],RN,'metal','#1b1d20');
 revolve(m,-.202,by(340),bz(440),[[-.002,0],[-.002,.042],[.002,.042],[.002,0]],RN,'metal','#c6cbd0');// impeller face
 path(m,[[-.12,by(300),bz(250)],[-.17,by(325),bz(360)],[-.19,by(340),bz(420)]],.038,10,'trim',BLACK);// ram-air duct, mostly hidden by the fairing
 // ---- exhaust: chrome headers, collector, right-side silencer
 const GOLD=CHROME;for(const x of [-.12,-.04,.04,.12])path(m,[[x,by(420),bz(370)],[x*.9,by(500),bz(345)],[x*.6,by(545),bz(390)],[x*.3,by(550),bz(470)]],.018,8,'metal',GOLD);
 box(m,0,by(560),bz(535),.16,.05,.10,'metal','#b9bdc2');
 path(m,[[.06,by(550),bz(560)],[.14,by(500),bz(640)]],.035,10,'metal',GOLD);
 tubeN(m,[.16,by(500),bz(640)],[.17,by(400),bz(760)],.085,detail===0?8:14,'metal','#aeb3b8');
 revolve(m,0,0,0,[[0,.07],[0,.05],[-.03,.05],[-.03,.07]],detail===0?8:14,'metal','#2c2f33');{const p=m.parts.at(-1);for(const v of p.v){const X=v[0];v[0]=.17+v[2];v[2]=bz(760)+X-.005;v[1]=by(400)+v[1];}}
 (m.exhausts=[]).push([.17,by(400),bz(765),.06]);
 // ---- front: fork, wheel, brakes, fender, clip-ons, mirrors
 const top=[0,by(232),bz(290)];
 /* v110.71: parts that turn with the bars carry steer: 'upper' (legs, clamp, bars) or 'lower' (sliders, calipers, fender, which also move with the wheel) */
 const tag=(from,kind)=>{for(let i=from;i<m.parts.length;i++)m.parts[i].steer=kind;};let at=m.parts.length;
 for(const s of [-1,1]){tubeN(m,[s*.095,RF,zF],[s*.095,RF+.22,zF+.22*(top[2]-zF)/(top[1]-RF)],.031,8,'metal','#b5babf');
  box(m,s*.105,RF-.06,zF+.05,.04,.11,.07,'metal','#8d9196');}// sliders and calipers
 tag(at,'lower');at=m.parts.length;
 for(const s of [-1,1])tubeN(m,[s*.095,RF+.12,zF+.12*(top[2]-zF)/(top[1]-RF)],[s*.095,top[1],top[2]],.026,8,'trim',DARK);
 box(m,0,top[1]-.02,top[2],.26,.03,.10,'metal','#2a2d31');
 for(const s of [-1,1]){path(m,[[s*.12,top[1]-.03,top[2]-.04],[s*.30,top[1]-.07,top[2]-.10]],.015,6,'trim',BLACK);tubeN(m,[s*.27,top[1]-.065,top[2]-.095],[s*.36,top[1]-.075,top[2]-.11],.021,8,'rubber','#121315');}
 tag(at,'upper');
 bikeWheel(m,zF,RF,.216,.12,{spokes:5,twin:true,discs:[-.075,.075],discR:.165,stripe:'#3cc23a'},detail);
 at=m.parts.length;hardLoft(m,[[100,.57,.615,.07],[160,.60,.65,.085],[230,.57,.62,.085]].map(([px,yb,yt,hw])=>angRing(bz(px),yb,yt,hw,{tw:.8,bw:.8})),'trim');m.parts.at(-1).faces.forEach(f=>f.color=BLACK);tag(at,'lower');
 m.fork={axle:[0,RF,zF],top};
 for(const s of [-1,1])mirror(m,s,[s*.17,.93,bz(215)],[s*.25,.955,bz(222)],detail);
 // ---- rear: single-sided swingarm (right), chain (left), wheel
 path(m,[[.10,piv[1],piv[2]],[.13,by(445),bz(650)],[.13,RR+.01,zR]],.04,8,'trim',DARK);
 box(m,.12,RR-.06,zR,.05,.12,.16,'metal','#2b2e33');
 tubeN(m,[-.12,by(468),bz(520)],[-.12,RR+.10,zR],.007,4,'trim','#4a4d52');tubeN(m,[-.12,by(492),bz(520)],[-.12,RR-.10,zR],.007,4,'trim','#4a4d52');
 revolve(m,-.12,RR,zR,[[-.004,.0],[-.004,.115],[.004,.115],[.004,0]],RN,'metal','#a7abb0');
 bikeWheel(m,zR,RR,.216,.20,{spokes:5,twin:true,rot:.3,discs:[-.085],discR:.125,stripe:'#3cc23a'},detail);
 // footpegs + heel plates
 for(const s of [-1,1]){box(m,s*.19,by(460),bz(585),.06,.06,.12,'metal','#c3c7cc');tubeN(m,[s*.18,by(470),bz(590)],[s*.27,by(470),bz(590)],.012,6,'metal','#9fa4a9');}
 for(const sd of [-1,1]){const S=pts=>pts.map(([px,py])=>[bz(px),by(py)]);
  decal.side(m,sd,S([[150,352],[330,352],[352,372],[300,410],[205,382]]),'trim','#0d0f12',.003);// lower vent wedge
  decal.side(m,sd,S([[228,300],[312,296],[322,304],[236,309]]),'trim','#2fae36',.003);// green accent
  decal.side(m,sd,S([[250,388],[300,386],[296,392],[254,393]]),'trim','#2fae36',.003);
  decal.side(m,sd,S([[120,268],[205,284],[188,300],[128,286]]),'trim','#0d0f12',.003);// nose side cut
  decal.side(m,sd,S([[700,214],[812,190],[850,188],[760,232],[704,236]]),'trim','#0d0f12',.003);}// tail side cut
 mountSurfaces(m,[body,tailPart]);
 for(const p of m.parts)if(p.crease==null&&p.faces[0]?.material!=='rubber')p.crease=.9;// smooth across a panel, hard at its edges
 m.bounds={min:[-.40,0,-1.05],max:[.40,1.13,1.05]};m.seat={y:by(262),z:bz(600)};m.bar={y:top[1]-.07,z:top[2]-.10,x:.33};m.peg={y:by(470),z:bz(590),x:.24};
 return m;};

/* ------------------------------ v110.84: three more bikes, in metres (z forward from the middle, y up) ----------------
 * Built like the Ninja: painted bodywork lofted from rings, a fork whose upper and lower parts turn with the bars
 * (steer: 'upper' / 'lower'), the bike's own wheels, and the seat, bar and peg points the rider and the cameras use.
 * Sizes are the published ones (length, wheelbase, seat height, wheel sizes); the shapes are drawn by hand to read as
 * the type of bike, without any maker's badge or lettering. */
// Ducati Panigale V4 R: 2.11 m long, 1.47 m wheelbase, 17 in wheels, a sharp full fairing with winglets, a single-sided
// swingarm and a short exhaust low on the right.
C.panigale={name:'Ducati Panigale V4 R',l:2.11,w:.80,h:1.14,ax:[(1.055-.735)/2.11,(1.055+.735)/2.11],roof:[.2,.35,.6,.75],belt:.6,nose:.6,tail:.8,cabin:'ninja',bike:true};
FLEET.panigale=(paint,ed,detail)=>{
 const m={id:'panigale',variantId:'panigale',name:C.panigale.name,l:2.11,w:.80,h:1.14,paint,parts:[],bike:true};
 const RN=detail===0?10:detail===1?14:20,BLACK='#111315',DARK='#1d2024',CF='#1b1f24',ALU='#9aa1a8',GOLD='#c9a227',WHITE='#eceff1';
 const zF=.735,zR=-.735,RF=.300,RR=.318;
 // ---- fairing: a pointed nose, wide flat sides, cut high at the back; then the belly pan
 hardLoft(m,[[1.00,.71,.79,.02,.1],[.96,.65,.86,.09,.14],[.88,.57,.93,.17,.2],[.76,.50,.97,.22,.28],[.62,.45,.97,.25,.34],[.50,.40,.93,.26,.38],[.38,.34,.85,.25,.42],[.28,.30,.76,.22,.46]]
  .map(([z,yb,yt,hw,tw])=>angRing(z,yb,yt,hw,{tw,bw:.45,hm:.6,flat:true})),'paint',2);const body=m.parts.at(-1);body.component='body';body.crease=.996;
 hardLoft(m,[[.42,.17,.40,.21],[.24,.13,.38,.24],[.02,.15,.38,.22],[-.16,.22,.38,.15]].map(([z,yb,yt,hw])=>bikeRing(z,yb,yt,hw,{n:10,topW:.9,botW:.8})),'paint');const belly=m.parts.at(-1);
 // ---- tank, seat and the thin high tail
 hardLoft(m,[[.36,.80,.97,.18],[.24,.79,1.04,.22],[.10,.79,1.06,.23],[-.02,.80,1.01,.21],[-.08,.82,.94,.17]].map(([z,yb,yt,hw])=>angRing(z,yb,yt,hw*.9,{tw:.7,bw:.8,hm:.55})),'paint');const tank=m.parts.at(-1);tank.crease=.97;
 loft(m,[[-.06,.83,.88,.15],[-.18,.83,.90,.16],[-.32,.84,.91,.15],[-.40,.86,.92,.12]].map(([z,yb,yt,hw])=>bikeRing(z,yb,yt,hw,{n:RN,topW:.8,botW:.9})),'trim');m.parts.at(-1).faces.forEach(f=>f.color='#17191c');
 hardLoft(m,[[-.10,.74,.86,.14],[-.36,.80,.93,.13],[-.60,.88,1.00,.09],[-.80,.95,1.02,.05],[-.87,.975,1.01,.03]].map(([z,yb,yt,hw])=>angRing(z,yb,yt,hw,{tw:.7,bw:.6,hm:.65})),'paint');const tail=m.parts.at(-1);tail.crease=.97;
 // ---- engine core (the V4 shows between the fairing and the belly), a short aluminium front frame
 loft(m,[[.30,.22,.74,.16],[.12,.14,.74,.18],[-.08,.16,.74,.17],[-.22,.30,.76,.13]].map(([z,yb,yt,hw])=>angRing(z,yb,yt,hw,{tw:.8,bw:.75,hm:.5})),'trim');m.parts.at(-1).faces.forEach(f=>f.color='#2b2e33');
 for(const s of [-1,1]){box(m,s*.17,.58,.26,.04,.10,.28,'metal',ALU);path(m,[[s*.08,.86,.47],[s*.17,.72,.34],[s*.17,.62,.10]],.022,8,'metal',ALU);
  box(m,s*.155,.40,.10,.03,.20,.20,'trim',CF);}// frame rails and the engine's carbon side covers
 // ---- windscreen, slit headlamps, winglets, side vents
 for(const side of [-1,1]){const pts=[[0,.975,.63],[side*.15,.93,.62],[side*.12,1.075,.47],[0,1.09,.48]];patch(m,side>0?pts:pts.slice().reverse(),'glass','#4d5f6c');}
 for(const s of [-1,1]){const q=[[s*.035,.76],[s*.15,.795],[s*.16,.78],[s*.045,.74]];decal.front(m,s>0?q.slice().reverse():q,'head','#f4f8ff',.003);
  const v=[[s*.05,.70],[s*.17,.74],[s*.19,.66],[s*.07,.64]];decal.front(m,s>0?v.slice().reverse():v,'grille','#08090b',.002);}
 for(const s of [-1,1]){box(m,s*.262,.66,.63,.06,.018,.17,'trim',CF);box(m,s*.27,.70,.64,.05,.014,.13,'trim',CF);}
 for(const sd of [-1,1]){decal.side(m,sd,[[.58,.70],[.40,.68],[.34,.52],[.50,.54]],'trim','#0d0f12',.003);decal.side(m,sd,[[.28,.86],[.10,.92],[.08,.90],[.26,.84]],'trim',WHITE,.003);
  decal.side(m,sd,[[-.50,.92],[-.78,.98],[-.80,.965],[-.52,.905]],'trim',WHITE,.003);}
 // ---- tail lamp and the number plate hanger
 decal.rear(m,[[.045,.985],[-.045,.985],[-.035,1.005],[.035,1.005]],'tail',undefined,.003);
 path(m,[[0,.92,-.80],[0,.80,-.90],[0,.70,-.94]],.016,6,'trim',BLACK);box(m,0,.60,-.95,.17,.11,.01,'plate','#e2e3dc');
 for(const s of [-1,1]){tubeN(m,[0,.78,-.90],[s*.10,.78,-.90],.007,6,'trim',BLACK);box(m,s*.11,.77,-.90,.03,.02,.035,'head','#ff8a3a');}
 // ---- exhaust: the collector under the engine and a short silencer low on the right
 for(const x of [-.06,.06])path(m,[[x,.40,.30],[x,.18,.26],[x*.5,.12,.08]],.022,8,'metal','#8d7966');
 path(m,[[0,.12,.06],[.10,.15,-.10]],.04,10,'metal','#8d7966');tubeN(m,[.12,.16,-.12],[.18,.22,-.36],.065,detail===0?8:14,'metal','#2a2d31');
 revolve(m,0,0,0,[[0,.05],[0,.035],[-.02,.035],[-.02,.05]],detail===0?8:12,'metal','#b9bdc2');{const p=m.parts.at(-1);for(const v of p.v){const X=v[0];v[0]=.18+v[2];v[2]=-.365+X;v[1]=.22+v[1];}}
 (m.exhausts=[]).push([.18,.22,-.37,.045]);
 // ---- front: gold fork legs, top yoke, clip-ons, mirrors, front wheel and fender
 const top=[0,.90,.465];const tag=(from,kind)=>{for(let i=from;i<m.parts.length;i++)m.parts[i].steer=kind;};let at=m.parts.length;
 for(const s of [-1,1]){tubeN(m,[s*.095,RF,zF],[s*.095,RF+.24,zF+.24*(top[2]-zF)/(top[1]-RF)],.031,8,'metal','#2a2d31');box(m,s*.105,RF-.06,zF+.05,.04,.11,.07,'metal','#c3202b');}
 tag(at,'lower');at=m.parts.length;
 for(const s of [-1,1])tubeN(m,[s*.095,RF+.14,zF+.14*(top[2]-zF)/(top[1]-RF)],[s*.095,top[1],top[2]],.027,8,'metal',GOLD);
 box(m,0,top[1]-.02,top[2],.25,.03,.10,'metal','#2a2d31');
 for(const s of [-1,1]){path(m,[[s*.11,top[1]-.035,top[2]-.03],[s*.29,top[1]-.075,top[2]-.09]],.014,6,'trim',BLACK);tubeN(m,[s*.25,top[1]-.07,top[2]-.085],[s*.34,top[1]-.08,top[2]-.10],.02,8,'rubber','#121315');}
 tag(at,'upper');
 bikeWheel(m,zF,RF,.216,.12,{spokes:5,discs:[-.075,.075],discR:.165,stripe:'#c3202b'},detail);
 at=m.parts.length;hardLoft(m,[[1.0,.56,.61,.07],[.86,.60,.645,.08],[.70,.56,.61,.08]].map(([z,yb,yt,hw])=>angRing(z,yb,yt,hw,{tw:.8,bw:.8})),'paint');tag(at,'lower');const fender=m.parts.at(-1);
 m.fork={axle:[0,RF,zF],top};
 for(const s of [-1,1])mirror(m,s,[s*.20,.955,.62],[s*.28,.975,.635],detail);
 // ---- rear: single-sided swingarm (left), chain (right), wheel, hugger
 path(m,[[-.10,.42,-.18],[-.13,.38,-.46],[-.13,RR+.01,zR]],.042,8,'metal',ALU);box(m,-.12,RR-.06,zR,.05,.12,.16,'metal','#2b2e33');
 tubeN(m,[.12,.42,-.16],[.12,RR+.09,zR],.007,4,'trim','#4a4d52');tubeN(m,[.12,.36,-.16],[.12,RR-.09,zR],.007,4,'trim','#4a4d52');
 revolve(m,.12,RR,zR,[[-.004,0],[-.004,.11],[.004,.11],[.004,0]],RN,'metal','#a7abb0');
 bikeWheel(m,zR,RR,.216,.20,{spokes:5,rot:.3,discs:[-.085],discR:.12,stripe:'#c3202b'},detail);
 hardLoft(m,[[-.55,.66,.69,.08],[-.72,.66,.70,.09],[-.88,.56,.60,.08]].map(([z,yb,yt,hw])=>angRing(z,yb,yt,hw,{tw:.8,bw:.8})),'trim');m.parts.at(-1).faces.forEach(f=>f.color=CF);
 // ---- rearsets
 for(const s of [-1,1]){box(m,s*.19,.43,-.24,.06,.06,.12,'metal',ALU);tubeN(m,[s*.18,.42,-.22],[s*.27,.42,-.22],.012,6,'metal','#9fa4a9');}
 mountSurfaces(m,[body,belly,tank,tail,fender]);
 for(const p of m.parts)if(p.crease==null&&p.faces[0]?.material!=='rubber')p.crease=.9;
 m.bounds={min:[-.40,0,-1.06],max:[.40,1.14,1.06]};m.seat={y:.86,z:-.22};m.bar={y:top[1]-.08,z:top[2]-.10,x:.33};m.peg={y:.42,z:-.22,x:.24};
 return m;};

// Harley-Davidson Fat Boy 114: 2.37 m long, 1.665 m wheelbase, 675 mm seat, solid 18 in wheels on fat tyres, a big
// air-cooled V-twin, a wide fork with covers, pulled-back bars, a teardrop tank with its console, twin pipes on the right.
C.fatboy={name:'Harley-Davidson Fat Boy',l:2.37,w:.98,h:1.12,ax:[(1.185-.83)/2.37,(1.185+.835)/2.37],roof:[.2,.35,.6,.75],belt:.6,nose:.6,tail:.8,cabin:'ninja',bike:true};
FLEET.fatboy=(paint,ed,detail)=>{
 const m={id:'fatboy',variantId:'fatboy',name:C.fatboy.name,l:2.37,w:.98,h:1.12,paint,parts:[],bike:true};
 const RN=detail===0?12:detail===1?18:28,BLACK='#111315',CHROME='#cfd4d8',SATIN='#9ea4aa',LEATHER='#1a1716';
 const zF=.83,zR=-.835,RF=.33,RR=.335;
 // ---- the teardrop tank and the dash console on it; the low seat
 hardLoft(m,[[.50,.80,.86,.09],[.40,.76,.95,.18],[.25,.74,.99,.22],[.10,.74,.98,.21],[-.01,.76,.92,.16]].map(([z,yb,yt,hw])=>bikeRing(z,yb,yt,hw,{n:RN,topW:.75,botW:.9})),'paint');const tank=m.parts.at(-1);tank.component='body';
 box(m,0,.975,.24,.07,.025,.42,'metal',CHROME);revolve(m,0,0,0,[[0,.045],[0,.035],[-.012,.035],[-.012,.045]],RN,'metal',CHROME);{const p=m.parts.at(-1);for(const v of p.v){const X=v[0],Y=v[1];v[1]=1.0+X;v[0]=v[2];v[2]=.33+Y*0;}}
 loft(m,[[-.02,.62,.70,.17],[-.15,.60,.71,.20],[-.30,.60,.72,.19],[-.42,.64,.76,.14],[-.48,.70,.80,.10]].map(([z,yb,yt,hw])=>bikeRing(z,yb,yt,hw,{n:RN,topW:.85,botW:.9})),'trim');m.parts.at(-1).faces.forEach(f=>f.color=LEATHER);
 // ---- the big rear fender over the fat tyre, and a short front one
 const arc=(zc,yc,r,a0,a1,hw,steps)=>{const rings=[];for(let k=0;k<=steps;k++){const a=a0+(a1-a0)*k/steps,z=zc+Math.cos(a)*r,y=yc+Math.sin(a)*r;rings.push(bikeRing(z,y-.015,y+.035,hw,{n:10,topW:.85,botW:.95}));}return rings;};
 hardLoft(m,arc(zR,RR,RR+.06,Math.PI*.30,Math.PI*1.02,.17,8),'paint');const rear=m.parts.at(-1);
 // ---- the engine: crankcase, two finned cylinders in a V, rocker boxes, the round air cleaner (right), the primary (left)
 blob(m,[0,.30,.12],.15,.13,.24,RN,'metal',SATIN);
 for(const [base,tip] of [[[0,.36,.22],[0,.66,.35]],[[0,.36,.04],[0,.66,-.08]]]){
  tubeN(m,base,tip,.082,RN,'metal','#2a2c30');
  for(let k=1;k<7;k++){const t=k/7,c=[0,base[1]+(tip[1]-base[1])*t,base[2]+(tip[2]-base[2])*t];tubeN(m,[c[0],c[1]-.006,c[2]-.003*(tip[2]-base[2])/Math.abs(tip[2]-base[2])],[c[0],c[1]+.006,c[2]],.108,RN,'metal',SATIN);}
  box(m,0,tip[1],tip[2],.20,.06,.15,'metal',CHROME);}
 revolve(m,.16,.55,.14,[[-.03,0],[-.03,.12],[.035,.12],[.035,0]],RN,'metal',CHROME);revolve(m,.196,.55,.14,[[-.002,0],[-.002,.08],[.002,.08],[.002,0]],RN,'metal','#9aa0a6');
 blob(m,[-.16,.28,-.05],.04,.12,.26,RN,'metal',CHROME);
 // ---- black frame: backbone under the tank, down tubes round the engine to the swingarm pivot
 for(const s of [-1,1]){path(m,[[s*.05,.86,.56],[s*.09,.40,.44],[s*.10,.14,.30],[s*.10,.12,-.02],[s*.12,.30,-.16]],.022,8,'trim',BLACK);}
 path(m,[[0,.90,.55],[0,.80,.20],[0,.74,-.05],[0,.66,-.30],[0,.70,-.60]],.024,8,'trim',BLACK);
 for(const s of [-1,1]){path(m,[[s*.13,.30,-.16],[s*.15,.33,-.50],[s*.15,RR,zR]],.03,8,'trim',BLACK);box(m,s*.15,RR-.04,zR,.04,.08,.10,'trim',BLACK);}
 tubeN(m,[-.14,.30,-.12],[-.14,RR+.06,zR],.009,4,'trim','#2b2d30');tubeN(m,[-.14,.24,-.12],[-.14,RR-.06,zR],.009,4,'trim','#2b2d30');
 // ---- twin pipes on the right, one over the other, back past the rear axle
 for(const [y0,y1,dz] of [[.62,.36,.36],[.62,.27,-.06]]){path(m,[[.07,y0,dz],[.17,y0-.12,dz-.06],[.19,y1,-.10],[.21,y1,-.62],[.22,y1+.02,-1.02]],.038,10,'metal',CHROME);}
 (m.exhausts=[]).push([.22,.38,-1.04,.04],[.22,.29,-1.04,.04]);
 // ---- forward controls and the rider's footrests
 for(const s of [-1,1]){tubeN(m,[s*.12,.26,.30],[s*.32,.30,.40],.016,8,'metal',CHROME);box(m,s*.34,.29,.42,.08,.04,.12,'rubber','#151618');}
 // ---- front: wide fork with covers, headlamp nacelle, pulled-back bars, front wheel and fender
 const top=[0,.88,.575];const tag=(from,kind)=>{for(let i=from;i<m.parts.length;i++)m.parts[i].steer=kind;};let at=m.parts.length;
 for(const s of [-1,1]){tubeN(m,[s*.135,RF,zF],[s*.135,RF+.22,zF+.22*(top[2]-zF)/(top[1]-RF)],.034,10,'metal',SATIN);box(m,s*.15,RF-.07,zF+.06,.045,.11,.08,'metal','#2b2d30');}
 hardLoft(m,arc(zF,RF,RF+.05,Math.PI*.18,Math.PI*.78,.11,6),'paint');const front=m.parts.at(-1);
 tag(at,'lower');at=m.parts.length;
 for(const s of [-1,1])tubeN(m,[s*.135,RF+.12,zF+.12*(top[2]-zF)/(top[1]-RF)],[s*.135,top[1],top[2]],.05,RN,'metal',CHROME);
 box(m,0,top[1]-.03,top[2],.36,.05,.12,'metal',CHROME);
 revolve(m,0,0,0,[[0,.11],[-.09,.115],[-.14,.06],[-.15,.0001],[0,.0001]],RN,'metal',CHROME);{const p=m.parts.at(-1);for(const v of p.v){const X=v[0],Y=v[1],Z=v[2];v[0]=Z;v[1]=.86+Y;v[2]=.71-X;}}
 decal.front(m,ellipse(0,.86,.095,.095,24),'head','#f4f8ff',.004);
 for(const s of [-1,1]){path(m,[[s*.05,top[1]+.02,top[2]],[s*.14,top[1]+.14,top[2]-.02],[s*.32,top[1]+.17,top[2]-.12],[s*.40,top[1]+.15,top[2]-.20]],.016,8,'metal',CHROME);
  tubeN(m,[s*.33,top[1]+.165,top[2]-.13],[s*.44,top[1]+.145,top[2]-.22],.022,8,'rubber','#121315');
  revolve(m,s*.20,top[1]+.10,top[2]+.03,[[-.01,0],[-.01,.035],[.01,.035],[.01,0]],RN,'head','#e8a43a');}
 tag(at,'upper');
 // solid "disc" wheels: the bike's own wheel with a dished cover on each side
 for(const [z,R,w] of [[zF,RF,.17],[zR,RR,.25]]){bikeWheel(m,z,R,.229,w,{spokes:5,discs:z>0?[-.085,.085]:[.11],discR:z>0?.15:.14},detail);
  for(const s of [-1,1])revolve(m,s*w*.30,R,z,[[-.006,.06],[-.006,.215],[.006,.215],[.006,.06]].map(([x,r])=>[s*x,r]),RN,'metal',SATIN);}
 m.fork={axle:[0,RF,zF],top};
 for(const s of [-1,1]){tubeN(m,[s*.20,top[1]+.16,top[2]-.06],[s*.26,top[1]+.34,top[2]-.10],.008,6,'metal',CHROME);revolve(m,s*.26,top[1]+.36,top[2]-.10,[[-.012,0],[-.012,.045],[.012,.045],[.012,0]],RN,'metal',CHROME);}
 decal.rear(m,ellipse(0,.78,.05,.03,16),'tail',undefined,.004);
 mountSurfaces(m,[tank,rear,front]);
 for(const p of m.parts)if(p.crease==null&&p.faces[0]?.material!=='rubber')p.crease=.9;
 m.bounds={min:[-.50,0,-1.20],max:[.50,1.12,1.20]};m.seat={y:.70,z:-.20};m.bar={y:top[1]+.16,z:top[2]-.18,x:.40};m.peg={y:.30,z:.42,x:.34};
 return m;};

// Vespa GTS 310: 1.95 m long, 1.375 m wheelbase, 790 mm seat, 12 in wheels. A step-through steel body: the leg shield and
// the flat floor, the round rear panels over the engine, the headlamp in the handlebar cover, a two-tone seat and a rack.
C.vespa={name:'Vespa GTS 310',l:1.95,w:.76,h:1.20,ax:[(.975-.69)/1.95,(.975+.685)/1.95],roof:[.2,.35,.6,.75],belt:.6,nose:.6,tail:.8,cabin:'ninja',bike:true};
FLEET.vespa=(paint,ed,detail)=>{
 const m={id:'vespa',variantId:'vespa',name:C.vespa.name,l:1.95,w:.76,h:1.20,paint,parts:[],bike:true};
 const RN=detail===0?12:detail===1?18:26,BLACK='#111315',CHROME='#cfd4d8',SEAT='#3b2a20';
 const zF=.69,zR=-.685,R=.255;
 // ---- the rear body: the round side panels over the engine, closing to the tail
 loft(m,[[-.04,.30,.60,.17],[-.18,.27,.71,.31],[-.38,.25,.76,.35],[-.58,.30,.76,.31],[-.76,.42,.72,.22],[-.88,.55,.66,.11],[-.92,.60,.63,.03]].map(([z,yb,yt,hw])=>bikeRing(z,yb,yt,hw,{n:RN,p:2.2,topW:.7,botW:.85})),'paint');const rear=m.parts.at(-1);rear.component='body';
 // ---- the flat floor and its rubber strips; the leg shield and the front body
 box(m,0,.24,.17,.40,.05,.50,'paint');if(detail>0)for(let k=-3;k<=3;k++)box(m,k*.05,.29,.17,.012,.006,.46,'rubber','#1a1b1d');
 loft(m,[[.40,.24,.96,.21],[.47,.24,1.00,.22],[.53,.28,.97,.17],[.56,.34,.90,.10]].map(([z,yb,yt,hw])=>bikeRing(z,yb,yt,hw,{n:RN,p:3.2,topW:.75,botW:.95})),'paint');const shield=m.parts.at(-1);
 decal.front(m,[[-.055,.62],[.055,.62],[.075,.80],[-.075,.80]],'grille','#14171a',.003);decal.front(m,[[-.012,.60],[.012,.60],[.012,.84],[-.012,.84]],'metal',CHROME,.004);
 for(const s of [-1,1])decal.front(m,ellipse(s*.14,.86,.035,.022,14),'head','#e8a43a',.004);
 // ---- seat, rack and grab rail, tail lamp, exhaust on the right
 loft(m,[[-.06,.74,.80,.15],[-.20,.75,.84,.17],[-.40,.76,.85,.17],[-.62,.75,.83,.15],[-.72,.73,.79,.11]].map(([z,yb,yt,hw])=>bikeRing(z,yb,yt,hw,{n:RN,topW:.85,botW:.9})),'trim');m.parts.at(-1).faces.forEach(f=>f.color=SEAT);
 for(const s of [-1,1])path(m,[[s*.13,.79,-.62],[s*.15,.82,-.78],[s*.10,.83,-.92]],.011,6,'metal',CHROME);tubeN(m,[-.10,.83,-.92],[.10,.83,-.92],.011,6,'metal',CHROME);
 decal.rear(m,[[.07,.56],[-.07,.56],[-.06,.62],[.06,.62]],'tail',undefined,.004);box(m,0,.42,-.90,.15,.10,.01,'plate','#e2e3dc');
 tubeN(m,[.14,.24,-.28],[.20,.30,-.78],.055,detail===0?8:14,'metal','#2b2e33');revolve(m,0,0,0,[[0,.045],[0,.03],[-.02,.03],[-.02,.045]],detail===0?8:12,'metal',CHROME);{const p=m.parts.at(-1);for(const v of p.v){const X=v[0];v[0]=.20+v[2];v[2]=-.79+X;v[1]=.30+v[1];}}
 (m.exhausts=[]).push([.20,.30,-.80,.035]);
 // ---- swingarm-engine unit (right) and the rear wheel
 path(m,[[.10,.30,-.10],[.12,R+.02,zR]],.05,8,'metal','#5a6067');bikeWheel(m,zR,R+.005,.152,.13,{spokes:5,discs:[-.07],discR:.11},detail);
 // ---- front: the steering column, the handlebar cover with its headlamp, grips, mirrors; the mono-arm, fender and wheel
 const top=[0,1.05,.47];const tag=(from,kind)=>{for(let i=from;i<m.parts.length;i++)m.parts[i].steer=kind;};let at=m.parts.length;
 path(m,[[-.08,R+.02,zF],[-.08,R+.12,zF-.10],[-.03,.40,.60]],.035,8,'metal','#3a3f45');box(m,-.08,R-.05,zF+.04,.04,.09,.07,'metal','#2b2d30');
 hardLoft(m,[[.86,.44,.48,.08],[.74,.50,.56,.10],[.60,.47,.53,.09]].map(([z,yb,yt,hw])=>bikeRing(z,yb,yt,hw,{n:10,topW:.8,botW:.9})),'paint');const fender=m.parts.at(-1);
 tag(at,'lower');at=m.parts.length;
 tubeN(m,[0,.40,.60],[0,top[1],top[2]],.035,10,'metal','#3a3f45');
 blob(m,[0,top[1]+.03,top[2]],.30,.06,.10,RN,'paint',undefined);const cover=m.parts.at(-1);
 decal.front(m,roundRect(0,top[1]+.03,.11,.07,.025),'head','#f4f8ff',.004);
 for(const s of [-1,1]){tubeN(m,[s*.27,top[1]+.03,top[2]-.03],[s*.38,top[1]+.03,top[2]-.05],.019,8,'rubber','#151618');
  tubeN(m,[s*.22,top[1]+.07,top[2]],[s*.27,top[1]+.24,top[2]-.03],.007,6,'metal',CHROME);revolve(m,s*.27,top[1]+.26,top[2]-.03,[[-.01,0],[-.01,.045],[.01,.045],[.01,0]],RN,'metal',CHROME);}
 tag(at,'upper');
 bikeWheel(m,zF,R,.152,.12,{spokes:5,discs:[.06],discR:.11},detail);
 m.fork={axle:[0,R,zF],top};
 mountSurfaces(m,[rear,shield,fender,cover]);
 for(const p of m.parts)if(p.crease==null&&p.faces[0]?.material!=='rubber')p.crease=.9;
 m.bounds={min:[-.38,0,-.98],max:[.38,1.20,.98]};m.seat={y:.80,z:-.30};m.bar={y:top[1]+.03,z:top[2]-.04,x:.33};m.peg={y:.30,z:.20,x:.16};
 return m;};

// v110.94: Ghost Rider look: the Fat Boy in black and chrome, both wheels and the exhaust wreathed in fire (glowing tongues
// of orange and yellow; they stand outside the tyres, so they stay still while the wheels turn), a skull lamp
C.ghostrider={...C.fatboy,name:'Ghost Rider'};
FLEET.ghostrider=(paint,ed,detail)=>{const m=FLEET.fatboy(paint,ed,detail);m.id='ghostrider';m.variantId='ghostrider';m.name=C.ghostrider.name;
 const n=detail===0?10:18;
 for(const [z,R] of [[.83,.33],[-.835,.335]])for(let k=0;k<n;k++){const a=k/n*PI*2,len=(.22+.14*((k*7)%5)/4)*(Math.sin(a)>0?1.3:.7),r0=R-.02,
   base=[0,R+Math.sin(a)*r0,z+Math.cos(a)*r0],tip=[0,R+Math.sin(a)*(r0+len)+len*.5,z+Math.cos(a)*(r0+len)-len*.6];
  for(const [w,col,mat] of [[.16,'#ff5a14','tail'],[.08,'#ffd23a','head']]){const half=w/2,v=[[-half,base[1],base[2]],[half,base[1],base[2]],[0,tip[1],tip[2]],[0,base[1]+(tip[1]-base[1])*.4+.03,base[2]+(tip[2]-base[2])*.4]];
   patch(m,[v[0],v[1],v[2]],mat,col);patch(m,[v[0],v[3],v[1]],mat,col);}}
 for(let k=0;k<5;k++)patch(m,[[.22,.42,-.95-k*.0],[.26,.42,-.95],[.24,.52+k*.05,-1.15-k*.06]],k%2?'head':'tail',k%2?'#ffd23a':'#ff5a14');
 blob(m,[0,.98,1.02],.07,.07,.05,10,'trim','#e8e2d0');for(const s of [-1,1])blob(m,[s*.03,1.0,1.06],.018,.02,.01,8,'tail','#ff5a14');
 return m;};
/* ------------------------------ Small vehicles (v110.92) ---------------------------------------------------------------
 * An electric kick scooter (edition: a one-wheeled board), the Vespa's pizza-delivery edition, a go-kart (edition: a
 * weighted kart with lead ballast) and a rolling cage ball (edition: a hamster wheel you run inside). All drawn for this
 * game; sizes are typical, rounded. Units: metres, x right, y up, z forward, origin on the ground at the middle. */
// a ring of tube segments in the plane of u and v about c (steering wheels, cages)
function ringTubes(m,c,u,v,r,tr,n,mat,col){const p=k=>c.map((x,i)=>x+r*(u[i]*Math.cos(k/n*PI*2)+v[i]*Math.sin(k/n*PI*2)));for(let k=0;k<n;k++)tubeN(m,p(k),p(k+1),tr,6,mat,col);}
C.scooter={name:'Electric scooter',l:1.12,w:.50,h:1.20,ax:[(.56-.41)/1.12,(.56+.41)/1.12],roof:[.2,.35,.6,.75],belt:.6,nose:.6,tail:.8,cabin:'ninja',bike:true};
FLEET.scooter=(paint,ed,detail)=>{
 const m={id:'scooter',variantId:'scooter',name:C.scooter.name,l:1.12,w:.50,h:1.20,paint,parts:[],bike:true};
 const RN=detail===0?10:16,R=.127,zF=.41,zR=-.41,GRIP='#1a1b1d',METAL='#3a3f45';
 // the deck with its grip tape, the rear fender (its brake) and the rear wheel's hub motor
 hardLoft(m,[[-.44,.10,.15,.07],[-.38,.085,.165,.085],[.24,.085,.165,.085],[.32,.10,.18,.07]].map(([z,yb,yt,hw])=>bikeRing(z,yb,yt,hw,{n:RN,p:3,topW:.95,botW:.9})),'paint');const deck=m.parts.at(-1);deck.component='body';
 box(m,0,.165,-.07,.14,.006,.60,'rubber',GRIP);
 hardLoft(m,[[-.32,.24,.26,.045],[-.42,.265,.285,.05],[-.53,.20,.22,.045]].map(([z,yb,yt,hw])=>bikeRing(z,yb,yt,hw,{n:8,topW:.9,botW:.9})),'paint');
 decal.rear(m,[[.04,.17],[-.04,.17],[-.04,.20],[.04,.20]],'tail',undefined,.004);
 bikeWheel(m,zR,R,.07,.07,{spokes:5,discs:[-.04],discR:.06},detail);
 // front: the stem from the fork to the bars (folding joint), the bars and grips, a lamp; the fork, fender and wheel
 const top=[0,1.12,.33];const tag=(from,kind)=>{for(let i=from;i<m.parts.length;i++)m.parts[i].steer=kind;};let at=m.parts.length;
 for(const s of [-1,1])tubeN(m,[s*.045,R,zF],[s*.03,.30,zF-.03],.012,6,'metal',METAL);hardLoft(m,[[zF+.08,.22,.24,.04],[zF-.02,.27,.29,.045],[zF-.10,.22,.24,.04]].map(([z,yb,yt,hw])=>bikeRing(z,yb,yt,hw,{n:8})),'paint');
 tag(at,'lower');at=m.parts.length;
 tubeN(m,[0,.28,zF-.03],[0,top[1],top[2]],.022,10,'metal',METAL);box(m,-.03,.42,zF-.06,.06,.06,.06,'metal','#2b2d30');
 tubeN(m,[-.24,top[1],top[2]],[.24,top[1],top[2]],.013,8,'metal',METAL);for(const s of [-1,1])tubeN(m,[s*.16,top[1],top[2]],[s*.25,top[1],top[2]],.02,8,'rubber','#151618');
 blob(m,[0,top[1]-.05,top[2]+.03],.035,.03,.02,RN,'head','#f4f8ff');box(m,-.05,top[1]+.01,top[2]-.02,.10,.02,.05,'trim','#16181b');
 tag(at,'upper');
 bikeWheel(m,zF,R,.07,.07,{spokes:5},detail);
 m.fork={axle:[0,R,zF],top};
 for(const p of m.parts)if(p.crease==null&&p.faces[0]?.material!=='rubber')p.crease=.9;
 m.bounds={min:[-.27,0,-.56],max:[.27,1.16,.56]};m.seat={y:1.0,z:-.05};m.bar={y:top[1],z:top[2],x:.22};m.peg={y:.17,z:-.05,x:.08};m.exhausts=[];
 return m;};
// One-wheeled board: one big tyre through the middle of the deck. A second, slightly smaller tyre hides inside the first,
// so the game's two-wheel bike rig (front and rear) stands on it; the garage entry sets a sensible wheelbase for handling.
C.onewheel={name:'OneWheel board',l:.75,w:.30,h:.35,ax:[.4999,.5001],roof:[.2,.35,.6,.75],belt:.6,nose:.6,tail:.8,cabin:'ninja',bike:true};
FLEET.onewheel=(paint,ed,detail)=>{
 const m={id:'onewheel',variantId:'onewheel',name:C.onewheel.name,l:.75,w:.30,h:.35,paint,parts:[],bike:true};
 const R=.145,GRIP='#1a1b1d';
 for(const s of [-1,1]){box(m,s*.125,.10,0,.03,.12,.74,'trim','#2b2e33');box(m,0,.20,s*.235,.25,.025,.27,'paint');box(m,0,.225,s*.235,.23,.004,.25,'rubber',GRIP);}
 hardLoft(m,[[-.17,.30,.32,.11],[0,.33,.35,.12],[.17,.30,.32,.11]].map(([z,yb,yt,hw])=>bikeRing(z,yb,yt,hw,{n:10,topW:.95,botW:.95})),'paint');m.parts.at(-1).component='body';
 decal.front(m,[[.05,.16],[-.05,.16],[-.05,.18],[.05,.18]],'head','#f4f8ff',.004);decal.rear(m,[[.05,.16],[-.05,.16],[-.05,.18],[.05,.18]],'tail',undefined,.004);
 bikeWheel(m,-.001,R-.002,.08,.15,{spokes:6},detail);
 const at=m.parts.length;bikeWheel(m,.001,R,.08,.17,{spokes:6},detail);void at;
 m.fork={axle:[0,R,.001],top:[0,.6,.0012]};
 m.bounds={min:[-.16,0,-.38],max:[.16,.36,.38]};m.seat={y:.95,z:0};m.bar={y:1.0,z:.25,x:.25};m.peg={y:.23,z:0,x:.10};m.exhausts=[];
 return m;};
// the Vespa with a delivery box on its rack: an insulated red box with a white lid band and a light on top
C.vespa_pizza={...C.vespa,name:'Vespa GTS 310 · pizza delivery'};
FLEET.vespa_pizza=(paint,ed,detail)=>{const m=FLEET.vespa(paint,ed,detail);m.id='vespa_pizza';m.variantId='vespa_pizza';m.name=C.vespa_pizza.name;
 box(m,0,.84,-.74,.46,.40,.44,'trim','#c3202b');box(m,0,1.20,-.74,.47,.05,.45,'trim','#f2f2f0');box(m,0,1.25,-.74,.22,.08,.10,'trim','#f2f2f0');box(m,0,1.25,-.74,.16,.07,.006,'tail','#ffcf3a');
 for(const s of [-1,1])box(m,s*.232,.95,-.74,.004,.14,.30,'trim','#f2f2f0');
 m.bounds.max[1]=Math.max(m.bounds.max[1],1.35);m.bounds.min[2]=Math.min(m.bounds.min[2],-.98);return m;};
// Go-kart: a flat tube chassis, a bucket seat, the nose cone and side pods, a single-cylinder engine on the right and a driver
C.gokart={name:'Go-kart',l:1.85,w:1.38,h:1.0,ax:[(.925-.62)/1.85,(.925+.42)/1.85],roof:[.3,.4,.6,.7],belt:.62,nose:.3,tail:.6,cabin:'f1'};
FLEET.gokart=(paint,ed,detail)=>{
 const m={id:'gokart',variantId:'gokart',name:C.gokart.name,l:1.85,w:1.38,h:1.0,paint,parts:[],cabin:'f1'};
 const N=detail===0?8:14,FR='#8b949b',BLK='#16181b',SUIT='#22313f',zF=.62,zR=-.42;
 // chassis: two rails, cross members, the floor tray, front and rear bumpers
 for(const s of [-1,1])path(m,[[s*.20,.07,.80],[s*.30,.07,.50],[s*.32,.07,-.30],[s*.40,.07,-.62]],.016,8,'metal',FR);
 for(const z of [.50,.05,-.30,-.55])tubeN(m,[-.34,.07,z],[.34,.07,z],.014,6,'metal',FR);tubeN(m,[-.62,.12,zR],[.62,.12,zR],.022,10,'metal','#c9ced2');
 box(m,0,.055,.40,.40,.01,.50,'trim',BLK);for(const s of [-1,1])path(m,[[s*.30,.07,-.62],[s*.40,.18,-.85],[-s*.0,.18,-.88]],.016,8,'metal',FR);
 // bodywork in the paint: the nose cone over the front bumper, the side pods between the wheels, the front fairing
 hardLoft(m,[[.95,.06,.16,.30],[.86,.04,.20,.42],[.70,.04,.20,.44],[.62,.06,.17,.36]].map(([z,yb,yt,hw])=>bikeRing(z,yb,yt,hw,{n:N,p:3,topW:.8,botW:.95})),'paint');const nose=m.parts.at(-1);nose.component='body';
 for(const s of [-1,1])hardLoft(m,[[.28,.06,.16,.08],[.10,.05,.22,.10],[-.22,.05,.20,.09]].map(([z,yb,yt,hw])=>bikeRing(z,yb,yt,hw,{n:N,p:3,dx:s*.50})),'paint');
 hardLoft(m,[[.62,.10,.34,.20],[.52,.10,.40,.22],[.44,.10,.36,.18]].map(([z,yb,yt,hw])=>bikeRing(z,yb,yt,hw,{n:N,p:2.6,topW:.7})),'paint');
 decal.front(m,roundRect(0,.10,.22,.07,.02),'plate','#f2f2f0',.004);
 // seat, steering column and wheel, pedals; the engine, chain guard and exhaust at the back right
 hardLoft(m,[[.02,.08,.30,.17],[-.10,.08,.50,.19],[-.24,.10,.62,.18],[-.30,.30,.64,.15]].map(([z,yb,yt,hw])=>bikeRing(z,yb,yt,hw,{n:N,p:2.4,topW:.9,botW:.8})),'trim');m.parts.at(-1).faces.forEach(f=>f.color=BLK);
 tubeN(m,[0,.12,.62],[0,.46,.30],.015,8,'metal',FR);ringTubes(m,[0,.48,.28],[1,0,0],[0,.6,-.8],.14,.016,detail===0?8:14,'trim',BLK);tubeN(m,[-.13,.48,.28],[.13,.48,.28],.012,6,'trim',BLK);
 for(const s of [-1,1])box(m,s*.10,.08,.66,.06,.08,.02,'metal','#c9ced2');
 box(m,.36,.09,-.32,.20,.26,.24,'metal','#5a6067');tubeN(m,[.36,.36,-.30],[.36,.46,-.30],.07,N,'metal','#7d868d');for(let k=0;k<4;k++)box(m,.36,.30+k*.04,-.30,.22,.012,.22,'metal','#9aa3aa');
 path(m,[[.40,.24,-.20],[.56,.30,-.40],[.56,.30,-.70]],.025,8,'metal','#b8bfc5');box(m,.30,.10,-.46,.06,.10,.22,'trim',BLK);
 // the driver: suit, gloves on the wheel, helmet (component 'helmet'), a dark visor
 const st=m.parts.length;blob(m,[0,.56,-.14],.20,.22,.13,N,'trim',SUIT);
 for(const s of [-1,1]){path(m,[[s*.18,.70,-.12],[s*.20,.55,.08],[s*.12,.48,.26]],.04,8,'trim',SUIT);blob(m,[s*.12,.48,.27],.035,.035,.035,8,'trim',BLK);path(m,[[s*.10,.36,-.10],[s*.12,.34,.20],[s*.10,.16,.50]],.055,8,'trim',SUIT);}
 for(const p of m.parts.slice(st))p.component='driver';const hs=m.parts.length;
 blob(m,[0,.88,-.12],.13,.14,.15,N,'paint',undefined);decal.front(m,roundRect(0,.89,.18,.06,.02),'glass','#1a2630',.002);
 for(const p of m.parts.slice(hs))p.component='helmet';
 for(const s of [-1,1])for(const [z,w] of [[zF,.13],[zR,.21]])wheelSet(m,{...W10,spokes:6,spoke:'#c9cfd3',face:'#9aa1a6',caliper:'#4a5157',R:.14,width:w,rim:.0635,disc:.05,caliperA:-PI/2,side:s,x:s*(z>0?.58:.62),z,slick:true},detail);
 m.bounds={min:[-.75,0,-.95],max:[.75,1.04,.97]};m.exhausts=[[.56,.30,-.72,.025]];m.eye=[0,.90,-.01];
 return m;};
C.gokart_weighted={...C.gokart,name:'Go-kart · weighted'};
FLEET.gokart_weighted=(paint,ed,detail)=>{const m=FLEET.gokart(paint,ed,detail);m.id='gokart_weighted';m.variantId='gokart_weighted';m.name=C.gokart_weighted.name;
 // lead ballast bolted to the seat sides and the floor tray, yellow tie-down straps
 for(const s of [-1,1]){box(m,s*.22,.24,-.18,.05,.14,.16,'metal','#4a4f55');box(m,s*.22,.24,-.18,.055,.02,.17,'trim','#e8b020');}
 for(const z of [.30,.45])box(m,0,.065,z,.30,.05,.10,'metal','#4a4f55');return m;};
// Glass ball (v110.92; the owner: "make the baller a full glass sphere"): a clear 2 m sphere with a painted band round its
// middle, a seat and a driver inside, rolling on four inner wheels (the game's chassis). 'clear' faces are see-through glass
C.baller={name:'Glass ball',l:2.04,w:2.04,h:2.02,ax:[.28,.72],roof:[.3,.4,.6,.7],belt:.62,nose:.3,tail:.6,cabin:'f1'};
FLEET.baller=(paint,ed,detail)=>{
 const m={id:'baller',variantId:'baller',name:C.baller.name,l:2.04,w:2.04,h:2.02,paint,parts:[],cabin:'f1'};
 const N=detail===0?16:32,c=[0,1.0,0],BLK='#16181b',SUIT='#22313f';
 // the glass sphere, and a band in the paint round its middle
 blob(m,c,1.0,1.0,1.0,N,'clear','#cfe3ee');m.parts.at(-1).component='body';
 revolve(m,0,0,0,[[-.05,.995],[-.05,1.025],[.05,1.025],[.05,.995]],N,'paint',undefined);{const p=m.parts.at(-1);for(const v of p.v){const a=v[0],b=v[1],d=v[2];v[0]=b;v[1]=1.0+a;v[2]=d;}orientSolid(p);}
 // the driver in the seat: suit, arms to a bar, helmet
 blob(m,[0,1.00,-.16],.20,.24,.14,12,'trim',SUIT);for(const s of [-1,1]){path(m,[[s*.18,1.12,-.12],[s*.22,1.0,.06],[s*.18,1.02,.14]],.04,8,'trim',SUIT);path(m,[[s*.10,.80,-.08],[s*.12,.74,.22],[s*.12,.50,.30]],.055,8,'trim',SUIT);}
 blob(m,[0,1.36,-.14],.13,.14,.15,12,'paint',undefined);
 // inside: an axle frame, the seat, the driver's harness bar, a light at the front, tail lamps at the back
 tubeN(m,[-.6,.40,0],[.6,.40,0],.04,10,'metal','#8b949b');tubeN(m,[0,.40,-.5],[0,.40,.5],.04,10,'metal','#8b949b');
 hardLoft(m,[[.10,.40,.62,.24],[-.10,.40,.98,.26],[-.24,.50,1.30,.24]].map(([z,yb,yt,hw])=>bikeRing(z,yb,yt,hw,{n:12,p:2.4,topW:.9})),'trim');m.parts.at(-1).faces.forEach(f=>f.color=BLK);
 ringTubes(m,[0,1.05,.15],[1,0,0],[0,.7,-.7],.26,.025,12,'trim','#e8b020');blob(m,[0,1.0,.97],.08,.06,.03,12,'head','#f4f8ff');for(const s of [-1,1])blob(m,[s*.20,1.0,-.97],.05,.04,.02,10,'tail',undefined);
 for(const s of [-1,1])for(const z of [.36,-.36])wheelSet(m,{...W10,spokes:5,spoke:'#3a4047',face:'#4a5157',caliper:'#3a4047',R:.19,width:.13,rim:.11,disc:.07,caliperA:-PI/2,side:s,x:s*.34,z},detail);
 m.bounds={min:[-1.03,0,-1.03],max:[1.03,2.03,1.03]};m.exhausts=[];m.eye=[0,1.30,.12];
 return m;};
// Hamster wheel: a 2 m ring with rungs that you run inside. Two tyres again (one hidden in the other) for the bike rig.
C.hamster={name:'Hamster wheel',l:2.0,w:.80,h:2.0,ax:[.4999,.5001],roof:[.2,.35,.6,.75],belt:.6,nose:.6,tail:.8,cabin:'ninja',bike:true};
FLEET.hamster=(paint,ed,detail)=>{
 const m={id:'hamster',variantId:'hamster',name:C.hamster.name,l:2.0,w:.80,h:2.0,paint,parts:[],bike:true};
 const n=detail===0?24:48,R=1.0;
 revolve(m,0,R,-.001,[[-.36,.952],[-.36,.998],[.36,.998],[.36,.952]],n,'rubber','#2b2e33');
 revolve(m,0,R,.001,[[-.38,.95],[-.38,1.0],[.38,1.0],[.38,.95]],n,'rubber','#2b2e33');
 for(const s of [-1,1])revolve(m,s*.38,R,0,[[-.012,.90],[-.012,1.0],[.012,1.0],[.012,.90]],n,'paint',undefined);
 for(let k=0;k<(detail===0?16:32);k++){const a=k/(detail===0?16:32)*PI*2,y=R+Math.sin(a)*.93,z=Math.cos(a)*.93;tubeN(m,[-.37,y,z],[.37,y,z],.014,6,'metal','#c9ced2');}
 for(const s of [-1,1])for(let k=0;k<6;k++){const a=k/6*PI*2;tubeN(m,[s*.38,R,0],[s*.38,R+Math.sin(a)*.9,Math.cos(a)*.9],.016,6,'paint',undefined);}
 tubeN(m,[-.40,R,0],[.40,R,0],.03,10,'metal','#8b949b');
 m.fork={axle:[0,R,.001],top:[0,R+.6,.0012]};
 m.bounds={min:[-.42,0,-1.02],max:[.42,2.02,1.02]};m.seat={y:1.55,z:0};m.bar={y:1.05,z:.30,x:.25};m.peg={y:.10,z:0,x:.12};m.exhausts=[];
 return m;};

/* ------------------------------ v110.84: a Formula One car (current rules, no team) ----------------------------------
 * 5.6 m long, 2.0 m wide, 0.95 m to the top of the airbox, 3.6 m wheelbase, 18 in wheels (0.72 m slicks, 305 mm front,
 * 405 mm rear). An original livery in the chosen paint with carbon: no team, sponsor, number or lettering. Built in
 * metres, z forward from the middle. The driver's helmet is its own part (component 'helmet') so the cockpit camera can
 * hide it. There is no painted 'body' part, so nothing is dressed onto it as on a road car. */
C.f1={name:'Formula One car',l:5.6,w:2.0,h:.97,ax:[(2.8-1.8)/5.6,(2.8+1.8)/5.6],roof:[.3,.4,.6,.7],belt:.62,nose:.3,tail:.6,cabin:'f1'};
FLEET.f1=(paint,ed,detail)=>{
 const m={id:'f1',variantId:'f1',name:C.f1.name,l:5.6,w:2.0,h:.97,paint,parts:[],cabin:'f1'};
 const RN=detail===0?10:detail===1?14:22,CF='#15181c',CF2='#22262b',P=paint,ACC='#f2f2ee',zF=1.80,zR=-1.80,R=.36;
 const ring=(z,yb,yt,hw,o={})=>bikeRing(z,yb,yt,hw,{n:RN,p:o.p||2.4,topW:o.topW??.8,botW:o.botW??.95,dx:o.dx||0});
 // ---- the nose and the survival cell, the cockpit rim, the engine cover tapering to the gearbox
 loft(m,[ring(2.62,.17,.23,.045),ring(2.45,.16,.30,.09),ring(2.15,.14,.40,.14),ring(1.80,.12,.50,.18),ring(1.45,.10,.58,.22),ring(1.05,.08,.63,.27,{topW:.7}),ring(.80,.08,.64,.30,{topW:.65})],'paint');
 const nose=m.parts.at(-1);
 // cockpit sides up to the shoulders, open on top round the driver
 for(const s of [-1,1])loft(m,[[.80,.30],[.55,.31],[.20,.30],[-.10,.29]].map(([z,hw])=>[[s*hw,.08,z],[s*(hw+.02),.40,z],[s*(hw-.01),.62,z],[s*(hw-.07),.66,z],[s*(hw-.10),.60,z]]),'paint');
 loft(m,[ring(-.10,.08,.70,.29,{topW:.55}),ring(-.35,.08,.82,.25,{topW:.5}),ring(-.70,.08,.80,.22,{topW:.45}),ring(-1.15,.10,.66,.17,{topW:.5}),ring(-1.60,.14,.50,.12),ring(-1.95,.18,.40,.08),ring(-2.15,.22,.34,.05)],'paint');
 const cover=m.parts.at(-1);
 loft(m,[[-.12,.80],[-.18,.92],[-.30,.95],[-.45,.93]].map(([z,y])=>ring(z,y-.14,y,.12,{topW:.85})),'paint');// the airbox over the driver's head
 box(m,0,.92,-.13,.15,.08,.012,'grille','#07090b');// airbox intake
 // shark fin to the rear wing, with an accent stripe
 {const pts=[[-.45,.93],[-1.0,.88],[-1.6,.80],[-2.2,.78],[-2.2,.70],[-1.6,.62],[-1.0,.66],[-.45,.80]];const v=[];for(const x of [-.006,.006])for(const [z,y]of pts)v.push([x,y,z]);const n=pts.length;
  const f=[Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>2*n-1-i)];for(let i=0;i<n;i++)f.push([i,(i+1)%n,n+(i+1)%n,n+i]);solid(m,v,f,'paint',P);}
 box(m,0,.80,-1.55,.016,.03,1.0,'accent',ACC);
 // cockpit rim, headrest padding, the steering wheel and the driver (shoulders, helmet with its visor)
 for(const s of [-1,1])tubeN(m,[s*.25,.645,.75],[s*.24,.66,-.10],.022,8,'trim',CF);tubeN(m,[-.25,.645,.75],[.25,.645,.75],.022,8,'trim',CF);
 box(m,0,.52,-.16,.50,.18,.10,'trim','#2a2d31');
 box(m,0,.50,.42,.26,.12,.05,'trim',CF2);for(const s of [-1,1])box(m,s*.10,.56,.40,.04,.04,.03,'trim','#c3202b');
 blob(m,[0,.48,.15],.20,.08,.18,RN,'trim','#2a2f36');
 const hs=m.parts.length;blob(m,[0,.73,.05],.12,.13,.14,RN,'paint',ACC);loft(m,[bikeRing(.165,.70,.77,.09,{n:8,topW:.7,botW:.8}),bikeRing(.12,.69,.79,.11,{n:8,topW:.7,botW:.8})],'glass');m.parts.at(-1).faces.forEach(f=>f.color='#101820');
 for(let i=hs;i<m.parts.length;i++)m.parts[i].component='helmet';
 // ---- the halo: a titanium hoop over the cockpit on a centre pillar ahead of the driver
 {const hoop=[];for(let k=0;k<=10;k++){const a=Math.PI*(1+k/10),r=.30;hoop.push([Math.cos(a)*r,.84+Math.sin(a)*0,-.05+Math.sin(a)*-.26]);}
  const H=[[-.30,.70,-.30],[-.30,.82,-.12],[-.22,.86,.10],[0,.88,.20],[.22,.86,.10],[.30,.82,-.12],[.30,.70,-.30]];path(m,H,.022,10,'trim',CF2);path(m,[[0,.88,.20],[0,.80,.48],[0,.66,.72]],.016,10,'trim',CF2);void hoop;}
 // ---- sidepods with their inlets, mirrors on stalks
 for(const s of [-1,1]){loft(m,[ring(.50,.10,.42,.06,{dx:s*.36}),ring(.38,.08,.52,.15,{dx:s*.45}),ring(.10,.08,.54,.17,{dx:s*.47,topW:.7}),ring(-.30,.08,.48,.15,{dx:s*.45}),ring(-.75,.08,.36,.11,{dx:s*.38}),ring(-1.20,.08,.24,.05,{dx:s*.28})],'paint');
  box(m,s*.47,.22,.47,.20,.22,.02,'grille','#07090b');
  tubeN(m,[s*.40,.52,.42],[s*.52,.66,.46],.012,6,'trim',CF);box(m,s*.56,.66,.47,.14,.06,.05,'trim',CF);box(m,s*.56,.66,.445,.12,.045,.004,'glass','#9fb4c4');}
 // ---- floor, edge fins, the diffuser and the plank
 loft(m,[[1.45,.36],[1.0,.62],[.4,.78],[-.8,.78],[-1.5,.62],[-1.9,.50]].map(([z,hw])=>[[-hw,.035,z],[-hw,.055,z],[hw,.055,z],[hw,.035,z]]),'trim');m.parts.at(-1).faces.forEach(f=>f.color=CF);
 for(const s of [-1,1])box(m,s*.76,.055,-.30,.012,.06,1.4,'trim',CF);
 for(let k=-3;k<=3;k++)panel(m,[[k*.10,.05,-1.85],[k*.10,.05,-2.45],[k*.10,.32,-2.45],[k*.10,.06,-1.85]],.012,'trim');
 box(m,0,.05,-2.45,.84,.26,.02,'trim',CF2);box(m,0,.025,0,.30,.012,2.6,'trim','#7a5a3a');
 // ---- front wing: four elements across the full width with end plates, an accent edge
 for(const [j,y,z0,z1] of [[0,.075,2.58,2.80],[1,.105,2.50,2.62],[2,.135,2.44,2.53],[3,.165,2.40,2.46]]){box(m,0,y,(z0+z1)/2,1.88-j*.06,.018,z1-z0,j?'trim':'paint',j?CF:undefined);}
 box(m,0,.09,2.795,1.86,.006,.01,'accent',ACC);
 for(const s of [-1,1]){box(m,s*.96,.06,2.60,.014,.20,.42,'trim',CF);box(m,s*.96,.16,2.62,.016,.02,.40,'accent',ACC);}
 for(const s of [-1,1])tubeN(m,[s*.06,.16,2.45],[s*.10,.12,2.50],.012,6,'trim',CF);// nose pylons
 // ---- rear wing: main plane and flap between curved end plates, the beam wing, the swan-neck pylon, the rain light
 for(const s of [-1,1]){box(m,s*.52,.42,-2.45,.014,.54,.42,'trim',CF);box(m,s*.52,.92,-2.45,.016,.04,.40,'accent',ACC);}
 box(m,0,.79,-2.52,1.03,.025,.26,'paint');box(m,0,.88,-2.42,1.03,.018,.18,'trim',CF);box(m,0,.86,-2.37,1.03,.006,.03,'accent',ACC);
 box(m,0,.42,-2.30,.98,.02,.16,'trim',CF);path(m,[[0,.40,-2.10],[0,.62,-2.30],[0,.80,-2.42]],.025,8,'trim',CF);
 box(m,0,.30,-2.62,.10,.06,.03,'tail','#ff2020');
 // ---- suspension: front and rear wishbones and push/pull rods to the uprights
 for(const s of [-1,1])for(const [z,x] of [[zF,.70],[zR,.70]]){
  for(const [y0,y1] of [[.30,.40],[.20,.16]]){tubeN(m,[s*.22,y0,z+.22],[s*x,y1,z],.012,6,'trim',CF);tubeN(m,[s*.22,y0,z-.22],[s*x,y1,z],.012,6,'trim',CF);}
  tubeN(m,[s*.24,.18,z+.05],[s*x,.38,z],.010,6,'trim',CF);box(m,s*(x+.02),.28,z,.06,.24,.12,'trim','#2a2d31');}
 // ---- wheels: 18 in rims, slick tyres
 for(const s of [-1,1]){wheelSet(m,{...W10,spokes:10,spoke:'#1a1d21',face:'#2a2f35',barrel:'#16191c',caliper:'#2a2d31',lip:'#d9dde0',slick:true,side:s,x:s*.80,z:zF,R,width:.305,rim:.229,disc:.17,caliperA:-PI/2-.3},detail);
  wheelSet(m,{...W10,spokes:10,spoke:'#1a1d21',face:'#2a2f35',barrel:'#16191c',caliper:'#2a2d31',lip:'#d9dde0',slick:true,side:s,x:s*.78,z:zR,R,width:.405,rim:.229,disc:.17,caliperA:PI/2+.3},detail);}
 for(const p of m.parts)if(p.crease==null&&p.material==='paint')p.crease=.45;
 m.bounds={min:[-1.0,0,-2.8],max:[1.0,.97,2.82]};m.seat={y:.40,z:.10};
 return m;};

/* Rider: tucked sport pose by default. Dimensions of an average adult in riding gear. */
C.rider={name:'Rider',l:1,w:.6,h:1.6,ax:[.3,.7],roof:[.2,.35,.6,.75],belt:.6,nose:.6,tail:.8,cabin:'civic'};
FLEET.rider=(paint,ed,detail,c)=>{const m={id:'rider',variantId:'rider',name:'Rider',l:1,w:.6,h:1.6,paint,parts:[]};const pose=c&&c.pose||RIDER_POSES.sport;
 const SUIT='#1a1c20',SUIT2='#2b2f36',BOOT='#0e0f11',GLOVE='#141517',n=detail===0?8:12,L=pose;
 const hip=L.hip,sh=L.shoulder,hd=L.head;
 // torso (hips to shoulders), shaped as a loft between three rings
 const mid=[0,(hip[1]+sh[1])/2+.03,(hip[2]+sh[2])/2];
 loft(m,[bikeRing(hip[2]-.06,hip[1]-.10,hip[1]+.12,.18,{n,topW:.9,botW:.85}),bikeRing(mid[2],mid[1]-.12,mid[1]+.12,.19,{n,topW:.85,botW:.9}),bikeRing(sh[2]+.05,sh[1]-.12,sh[1]+.10,.21,{n,topW:.7,botW:.9})],'trim');
 m.parts.at(-1).faces.forEach(f=>f.color=SUIT);
 // hump + stripe
 blob(m,[0,sh[1]+.06,sh[2]-.10],.11,.07,.16,n,'trim',SUIT2);
 // neck + helmet
 tubeN(m,[0,sh[1]+.06,sh[2]+.02],[0,hd[1]-.08,hd[2]-.02],.05,8,'trim',SUIT);
 blob(m,[0,hd[1],hd[2]],.135,.14,.15,n+4,'paint',paint);
 const v=[hd[0],hd[1]-.005,hd[2]+.11];// visor
 loft(m,[bikeRing(v[2]+.035,v[1]-.04,v[1]+.045,.10,{n:8,topW:.7,botW:.8}),bikeRing(v[2]-.02,v[1]-.055,v[1]+.06,.125,{n:8,topW:.7,botW:.8})],'glass');m.parts.at(-1).faces.forEach(f=>f.color='#101820');
 // arms to the bars, legs to the pegs
 for(const s of [-1,1]){const S=[s*.20,sh[1]-.02,sh[2]],E=[s*(L.elbow[0]),L.elbow[1],L.elbow[2]],Hd=[s*L.hand[0],L.hand[1],L.hand[2]];
  tubeN(m,S,E,.058,n,'trim',SUIT);tubeN(m,E,Hd,.048,n,'trim',SUIT);blob(m,E,.06,.06,.06,8,'trim',SUIT);blob(m,Hd,.05,.045,.065,8,'trim',GLOVE);
  const Hp=[s*.13,hip[1],hip[2]],K=[s*L.knee[0],L.knee[1],L.knee[2]],A=[s*L.ankle[0],L.ankle[1],L.ankle[2]];
  tubeN(m,Hp,K,.085,n,'trim',SUIT);tubeN(m,K,A,.06,n,'trim',SUIT);blob(m,K,.075,.075,.075,8,'trim',SUIT2);
  box(m,A[0],A[1]-.06,A[2]+.04,.09,.16,.22,'trim',BOOT);}
 m.bounds={min:[-.45,0,-.6],max:[.45,1.7,.7]};return m;};
// Poses in bike coordinates (metres). sport: tucked on a supersport like the H2.
const RIDER_POSES={
 sport:{hip:[0,.93,bz(615)],shoulder:[0,1.27,bz(470)],head:[0,1.37,bz(400)],elbow:[.27,1.06,bz(395)],hand:[.31,by(232)-.07,bz(290)-.10],knee:[.26,.78,bz(475)],ankle:[.22,.43,bz(590)]},
 // v110.84: the superbike (the Panigale's own bars and pegs), the cruiser (sitting low and upright, arms out to wide bars, feet
 // forward) and the scooter (upright, knees bent, feet on the floor)
 superbike:{hip:[0,.94,-.26],shoulder:[0,1.27,-.02],head:[0,1.37,.06],elbow:[.27,1.05,.20],hand:[.30,.82,.355],knee:[.25,.76,-.05],ankle:[.21,.43,-.22]},
 cruiser:{hip:[0,.76,-.22],shoulder:[0,1.26,-.24],head:[0,1.42,-.21],elbow:[.36,1.02,-.02],hand:[.42,1.04,.37],knee:[.27,.68,.18],ankle:[.33,.33,.42]},
 scooter:{hip:[0,.88,-.32],shoulder:[0,1.36,-.26],head:[0,1.52,-.22],elbow:[.30,1.08,-.02],hand:[.34,1.08,.43],knee:[.20,.78,.12],ankle:[.17,.34,.20]},
 // v110.92: standing on a kick scooter's deck, on a one-wheeled board, and running inside a hamster wheel
 stand:{hip:[0,1.0,-.06],shoulder:[0,1.47,-.02],head:[0,1.63,.01],elbow:[.27,1.22,.14],hand:[.22,1.13,.32],knee:[.12,.58,-.02],ankle:[.10,.18,-.08]},
 board:{hip:[0,.98,0],shoulder:[0,1.44,.02],head:[0,1.60,.04],elbow:[.30,1.15,.06],hand:[.34,.92,.10],knee:[.16,.58,.04],ankle:[.14,.24,0]},
 run:{hip:[0,.96,-.05],shoulder:[0,1.40,.10],head:[0,1.55,.16],elbow:[.28,1.15,.25],hand:[.22,1.20,.40],knee:[.14,.55,.18],ankle:[.12,.12,-.12]}};

{const R=FLEET.__redrawn;if(R){const {C:RC,...cars}=R;Object.assign(FLEET,cars);for(const [k,v] of Object.entries(RC))C[k]={...v,...(C[k]?.graphics?{graphics:C[k].graphics}:{})};delete FLEET.__redrawn;}}   // v110.99 / v110.100: the redrawn cars
/* ===== END FLEET ===== */
function build(id,paint='#b6c6ce',special=false,detail=2){
 const original=C[id];if(!original)return null;
 const ed=special?(special==='clean'?{...editions[id],clean:true}:editions[id]):null,c={...original,...ed?.model};/* special 'clean': the edition with no lettering (v110 player car) */c.ax=c.ax.slice();c.roof=c.roof.slice();
 if(id==='porsche'&&!ed)return buildTurboS(paint,detail);
 if(id==='porsche'&&ed)return buildRennsport(ed,detail);
 if(id==='mustang'&&ed)return buildGT500(paint,ed,detail);   // v110.100: the base Mustang is redrawn; the Carbon Widebody keeps its own model
 if(FLEET[c.id||id])return FLEET[c.id||id](paint,ed,detail,c);
 if(id==='corvette')return buildC8(paint,ed,detail);
 if(id==='amg')return buildAMG(paint,ed,detail);
 if(c.id==='bat89')return buildClassicBatmobile(ed,detail);
 const m={id,variantId:ed?.model?.id||id,name:c.name,l:c.l,w:c.w,h:c.h,parts:[],paint:ed?.base||paint,edition:ed,cabin:c.cabin},L=c.l,hw=c.w/2,R=c.suv?.40:.335,clear=c.suv?.27:.13;
 const waist=c.mid?.085:id==='porsche'?.10:id==='gtr'?.06:c.suv?.025:.07;
 const width=u=>{if(id==='porsche')return hw*profileAt([[0,.90],[.10,.99],[.23,1],[.42,.91],[.61,.92],[.78,.98],[.91,.96],[1,.88]],u);const f=c.box?1:1-waist*Math.exp(-Math.pow((u-.48)/.17,2));return hw*f*(u<.08?mix(c.box?.95:.92,1,u/.08):u>.91?mix(1,c.box?.94:.88,(u-.91)/.09):1);};
 const deck=u=>{if(id==='porsche')return profileAt([[0,c.tail],[.16,.82],[.23,.79],[.40,.70],[.65,.69],[.80,.68],[1,.51]],u);let y=c.belt;if(u<.17)y=mix(c.tail,c.belt,u/.17);if(u>.73)y=mix(c.belt,c.nose,(u-.73)/.27);return y;};
 const arch=u=>{let h=clear;for(const a of c.ax){const dz=(u-a)*L,r=R*1.09;if(Math.abs(dz)<r)h=Math.max(h,R+Math.sqrt(r*r-dz*dz));}return Math.min(h,deck(u)-.025);};
 const steps=detail===0?16:detail===1?32:64;
 const rings=[];for(let i=0;i<=steps;i++){const u=i/steps,z=(u-.5)*L,w=width(u),top=deck(u),bottom=arch(u);
  const bulge=(c.box?0:id==='porsche'?.16:c.mid?.13:.075)*Math.max(...c.ax.map(ax=>Math.exp(-Math.pow((u-ax)/.10,2))));
  rings.push([[-w*.72,clear,z],[-w*.96,bottom,z],[-w,Math.max(bottom,top*.72),z],[-w*.96,top*.94+bulge*.6,z],[-w*.77,top+bulge,z],[-w*.4,top+.015,z],[0,top+.025,z],[w*.4,top+.015,z],[w*.77,top+bulge,z],[w*.96,top*.94+bulge*.6,z],[w,Math.max(bottom,top*.72),z],[w*.96,bottom,z],[w*.72,clear,z],[0,clear,z]]);
 }loft(m,rings);
 // Sloping, rounded glasshouse. Actual windshield, rear glass, roof and pillars are separate surfaces.
 const [a,b,d,e]=c.roof,glassRings=[];for(let i=0;i<=steps/2;i++){const u=mix(a,e,i/(steps/2)),z=(u-.5)*L,rawK=u<b?(u-a)/(b-a):u>d?(e-u)/(e-d):1,k=c.box?rawK:Math.sin(rawK*PI/2),height=mix(deck(u)+.005,c.h,k),w=width(u)*(.86-(c.mid?.27:.19)*k),base=deck(u)-.01;
  glassRings.push([[-width(u)*.88,base,z],[-w,height-.05*k,z],[-w*.55,height,z],[0,height+.014*k,z],[w*.55,height,z],[w,height-.05*k,z],[width(u)*.88,base,z],[0,base,z]]);
 }loft(m,glassRings,'glass');const cabin=m.parts[m.parts.length-1];
 for(const f of cabin.faces){const z=f.i.reduce((s,i)=>s+cabin.v[i][2],0)/f.i.length,u=z/L+.5;
  const n=f.normal;if(n[1]<-.1||u<a+.02||u>e-.018)f.material='paint';
  const meanY=f.i.reduce((s,i)=>s+cabin.v[i][1],0)/f.i.length;
  if(u>b-.008&&u<d+.008&&meanY>c.h-.085)f.material=c.open?'trim':'paint';
  // Painted rear pillars bound the side windows; the rear windscreen remains glass.
  // A wholly glass rear quarter makes every coupe look like the same oversized bubble.
  if(!c.box&&u<b-.028&&Math.abs(n[0])>.52)f.material='paint';
  if(Math.abs(u-mix(b,d,.65))<.009&&Math.abs(n[0])>.35)f.material='trim';
 }
 if(c.open){cabin.faces=cabin.faces.filter(f=>f.i.reduce((s,i)=>s+cabin.v[i][2],0)/f.i.length/L+.5>d-.01);cabin.closed=false;box(m,0,c.belt+.025,-.12,c.w*.64,.02,L*.24,'trim');for(const s of [-1,1]){box(m,s*.34,c.belt+.04,-.25,.38,.10,.38,'trim');box(m,s*.34,c.belt+.12,-.43,.36,.28,.10,'trim');}}
 for(const side of [-1,1]){
  const pillars=c.open?[e-.015]:c.box?[a+.018,mix(b,d,.36),mix(b,d,.70),e-.018]:[a+.022,mix(b,d,.64),e-.022];
  for(let j=0;j<pillars.length;j++){const u=pillars[j],raw=u<b?(u-a)/(b-a):u>d?(e-u)/(e-d):1,k=c.box?raw:Math.sin(raw*PI/2),h=mix(deck(u)+.005,c.h,k),w=width(u)*(.86-(c.mid?.27:.19)*k),z=(u-.5)*L;beam(m,[side*width(u)*.881,deck(u)-.012,z],[side*w,h-.035*k,z],j===1?.016:.025,j===1?'trim':'paint');}
 }
 // Bumpers, side sills, mirrors and wheel assemblies share the same physical dimensions.
 box(m,0,clear-.025,-L*.489,c.w*.85,.12,.09,'trim');box(m,0,clear-.025,L*.489,c.w*.85,.105,.09,'trim');
 for(const s of [-1,1]){
  box(m,s*hw*.95,clear-.035,0,.055,.09,L*.66,'trim');
  const mirrorZ=(e-.54)*L;beam(m,[s*hw*.72,c.belt+.07,mirrorZ-.025],[s*(hw+.035),c.belt+.13,mirrorZ],.023,'trim');
  if(c.box)box(m,s*(hw+.035),c.belt+.12,mirrorZ,.20,.10,.16,'paint');else ovalSolid(m,[s*(hw+.045),c.belt+.15,mirrorZ],[.13,.065,.09]);
  box(m,s*(hw+.04),c.belt+.12,mirrorZ-.091,.17,.055,.006,'glass');
  for(const u of c.ax){const wheelStart=m.parts.length,z=(u-.5)*L,tireW=c.suv?.28:.25,wx=s*(hw-tireW*.5-.015);
   cylinder(m,wx,R,z,R,tireW);cylinder(m,wx+s*(tireW*.5+.002),R,z,R*.70,.018,'wheel');
   cylinder(m,wx+s*(tireW*.5+.014),R,z,R*.56,.012,'brake');
   for(let j=0;j<10;j++){const an=j/10*2*PI,an2=an+.09,x=wx+s*(tireW*.5+.024);patch(m,[[x,R+Math.cos(an)*R*.17,z+Math.sin(an)*R*.17],[x,R+Math.cos(an)*R*.66,z+Math.sin(an)*R*.66],[x,R+Math.cos(an2)*R*.66,z+Math.sin(an2)*R*.66],[x,R+Math.cos(an2)*R*.17,z+Math.sin(an2)*R*.17]],'wheel');}
   cylinder(m,wx+s*(tireW*.5+.026),R,z,R*.12,.012,'metal');
   box(m,wx+s*(tireW*.5+.018),R*.70,z-R*.44,.022,R*.72,R*.21,'trim',id==='porsche'?'#d0ae22':'#b72e32');
   if(detail>1)for(let j=0;j<40;j++){const a=j/40*PI*2;beam(m,[wx-tireW*.33,R+Math.cos(a)*R*1.002,z+Math.sin(a)*R*1.002],[wx+tireW*.33,R+Math.cos(a+.025)*R*1.002,z+Math.sin(a+.025)*R*1.002],.004,'rubber','#252a2d');}
   for(const p of m.parts.slice(wheelStart))p.component='wheel';
  }
  // Door shut lines and flush handles are geometry on the outer body surface.
  const z0=(b-.5)*L,z1=(e-.55)*L,x=s*width(.5)*1.002;
  outline(m,[[x,c.belt*.96,z0],[x,clear+.13,z0],[x,clear+.13,z1],[x,c.belt*.96,z1]],.007,'seam');box(m,x,c.belt*.86,(b-.47)*L,.012,.025,.14,'metal');
  if(c.mid&&id!=='corvette')surfacePatch(m,[[s*width(.25)*1.003,c.belt*.55,-L*.20],[s*width(.30)*1.004,c.belt*.88,-L*.11],[s*width(.40)*1.003,c.belt*.86,-L*.02],[s*width(.34)*1.003,c.belt*.55,-L*.06]],'trim',undefined,0);
 }
 const rear=-L*.501,front=L*.501;
 box(m,0,clear+.12,rear,c.w*.50,.18,.012,'grille');if(id!=='porsche')box(m,0,clear+.11,front,c.w*.68,.20,.012,'grille');
 box(m,0,.32,rear-.009,.32,.13,.01,'plate');
 // Sculpted bumper inserts and model-specific tail panels sit proud of the closed body.
 box(m,0,c.tail*.60,rear-.004,c.w*.82,.22,.006,'trim');
 for(const s of [-1,1]){
  box(m,s*hw*.66,clear+.10,front+.010,hw*.45,.18,.012,'grille');
  box(m,s*hw*.66,clear+.08,rear-.020,hw*.43,.12,.014,'grille');
  for(let j=0;j<4;j++)box(m,s*hw*.34+j*.024,.18,rear-.024,.012,.12,.10,'trim');
  // Fender vents, handles, small side markers and bonnet creases.
  for(let j=0;j<3;j++)box(m,s*width(.20)*1.005,c.belt*.80,-L*.29+j*.035,.008,.025,.022,'trim');
  box(m,s*width(.83)*1.006,c.nose*.70,L*.33,.008,.026,.075,'head');
 }
 if(['gtr','mustang','hellcat'].includes(id))for(const s of [-1,1])box(m,s*.27,deck(.82)+.035,L*.32,.21,.018,.28,'grille');
 if(id==='g63'||id==='amg')for(let j=-5;j<=5;j++)box(m,j*.075,c.nose*.30,front+.024,.018,c.nose*.40,.016,'metal');
 if(id==='rsq8')for(let j=-5;j<=5;j++)box(m,j*.095,c.nose*.32,front+.024,.018,c.nose*.36,.016,'trim');
 if(detail>0){
  // Grille slats and mesh are individual attached elements at close range.
  if(id!=='porsche')for(let j=-8;j<=8;j++)box(m,j*.060,clear+.13,front+.022,.009,.15,.006,['amg','g63'].includes(id)?'metal':'grille',['amg','g63'].includes(id)?undefined:'#35414a');
  for(let j=0;j<3;j++)box(m,0,clear+.15+j*.043,front+.024,c.w*.58,.007,.006,'trim');
  const wz=(e-.5)*L,wy=deck(e)+.07;for(const side of [-1,1]){beam(m,[side*.30,wy,wz],[side*.43,wy+.035,wz-.13],.008);beam(m,[side*.43,wy+.035,wz-.13],[side*.10,wy+.055,wz-.16],.011);}
 }
 if(['porsche','amg','g63','gtr','hellcat','miata'].includes(id)){
  capsuleLight(m,0,c.nose*.79,front+.035,.072,.072,true,'metal');capsuleLight(m,0,c.nose*.79,front+.038,.052,.052,true,'trim');
 }
 if(c.mid)for(let j=0;j<7;j++)box(m,0,deck(.16)+.035,-L*.34+j*.045,c.w*.42,.018,.018,'grille');
 for(const s of [-1,1]){const x=s*hw*.70,y=c.tail*.82;
  if(c.lights==='zonda')for(const j of [-1,1])capsuleLight(m,s*hw*.76,y+j*.085,rear-.012,.14,.14,false,'tail');
  else if(['quad','miata'].includes(c.lights))for(const j of [-1,1])capsuleLight(m,x+j*.085,y,rear-.012,c.lights==='quad'?.17:.13,c.lights==='quad'?.17:.13,false,'tail');
  else if(c.lights==='triple')for(let j=0;j<3;j++)box(m,s*(hw*.48+j*.11),y-.08,rear-.012,.055,.18,.012,'tail');
  else if(c.lights==='y')outline(m,[[s*hw*.26,y+.06,rear-.015],[s*hw*.58,y,rear-.015],[s*hw*.87,y+.10,rear-.015]],.025,'tail');
  else if(c.lights==='civic')outline(m,[[s*hw*.30,y+.08,rear-.015],[s*hw*.83,y+.04,rear-.015],[s*hw*.83,y-.10,rear-.015],[s*hw*.58,y-.09,rear-.015]],.035,'tail');
  else if(c.lights==='hellcat'){box(m,s*hw*.43,y-.06,rear-.012,hw*.70,.13,.012,'tail');box(m,s*hw*.43,y-.035,rear-.02,hw*.56,.075,.012,'trim');}
  else if(c.lights==='charger'){box(m,s*hw*.46,y-.07,rear-.012,hw*.76,.12,.012,'metal');box(m,s*hw*.46,y-.05,rear-.020,hw*.71,.075,.012,'tail');}
  else if(c.lights==='divo'){for(let j=0;j<12;j++)box(m,s*(hw*.20+j*.05),y-.06,rear-.020,.019,.09,.013,'tail');}
  else if(c.lights==='c8')for(let j=0;j<2;j++){
   const xx=s*(hw*.42+j*hw*.32),pts=[[-.12,.07],[.10,.055],[.14,-.02],[.015,-.085],[-.11,-.055]].map(([dx,dy])=>[xx+s*dx,y+dy,rear-.016]);
   patch(m,pts,'glass','#16212b');outline(m,[...pts,pts[0]].map(p=>[p[0],p[1],p[2]-.002]),.022,'tail');
  }
  else if(c.lights==='supra')outline(m,[[s*hw*.34,y+.055,rear-.018],[s*hw*.75,y+.025,rear-.018],[s*hw*.87,y-.075,rear-.018],[s*hw*.68,y-.09,rear-.018]],.031,'tail');
  else if(c.lights==='jesko')outline(m,[[s*hw*.34,y+.04,rear-.018],[s*hw*.82,y+.04,rear-.018],[s*hw*.87,y-.005,rear-.018],[s*hw*.79,y-.05,rear-.018]],.025,'tail');
  else if(c.lights==='raptor')box(m,s*hw*.85,y-.18,rear-.012,.11,.30,.012,'tail');
  else if(c.lights==='g63')box(m,s*hw*.71,.53,rear-.012,.29,.09,.012,'tail');
  else box(m,s*hw*.61,y,rear-.012,hw*.52,.04,.012,'tail');
  if(c.head==='zonda'){ovalSolid(m,[s*hw*.72,.60,L*.40],[.16,.15,.26],'glass');for(const [dx,dy,r] of [[-.05,.04,.055],[.05,.04,.055],[0,-.07,.035]])capsuleLight(m,s*hw*.72+dx,.60+dy,L*.40+.255,r*2,r*2,true,'head');}
  else if(c.head==='oval'){
   const oval=(rx,rz,mat,color,offset)=>{const pts=[];for(let j=0;j<32;j++){const a=j/32*2*PI;pts.push([s*hw*.72+Math.cos(a)*rx,1,(.88-.5)*L+Math.sin(a)*rz]);}surfacePatch(m,pts,mat,color,1,offset);};
   oval(.151,.234,'metal','#919fa9',.0008);oval(.138,.220,'glass','#172e3d',.0013);
   for(const [dx,dz]of [[-.048,-.075],[.048,-.075],[-.048,.075],[.048,.075]]){const pts=[];for(let j=0;j<16;j++){const a=j/16*2*PI;pts.push([s*hw*.72+dx+Math.cos(a)*.027,1,(.88-.5)*L+dz+Math.sin(a)*.038]);}surfacePatch(m,pts,'head',undefined,1,.002);}
  }
  else if(['round','quad'].includes(c.head))for(let j=0;j<(c.head==='quad'?2:1);j++)capsuleLight(m,s*(hw*.69-j*.17),c.nose*.79+j*.04,front+.006,.15,.15,true,'head');
  else if(c.head==='popup'){box(m,s*hw*.68,c.nose*.95,L*.38,.25,.16,.20,'paint');box(m,s*hw*.68,c.nose*.95+.025,L*.481,.18,.09,.01,'head');}
  else if(c.head==='four'||c.head==='six')for(let j=0;j<(c.head==='six'?3:4);j++)box(m,s*(hw*.83-j*.068),c.nose*.80,front+.008,.048,.05,.012,'head');
  else if(c.head==='r34'){box(m,s*hw*.67,c.nose*.78,front+.008,hw*.55,.10,.012,'glass');for(let j=0;j<2;j++)capsuleLight(m,s*(hw*.56+j*.17),c.nose*.78,front+.016,.11,.09,true,'head');}
  else if(c.head==='divo')outline(m,[[s*hw*.43,c.nose*.90,front+.01],[s*hw*.88,c.nose*.90,front+.01],[s*hw*.88,c.nose*.58,front+.01]],.020,'head');
  else if(c.head==='gtr'){
   const pts=[[.48,.89],[.88,.95],[.92,.70],[.72,.68]].map(([x,y])=>[s*hw*x,c.nose*y,front+.012]);patch(m,pts,'glass');
   for(let j=0;j<3;j++)box(m,s*(hw*.64+j*.075),c.nose*.81,front+.016,.05,.065,.008,'head');
   for(let j=0;j<3;j++)capsuleLight(m,s*(hw*.48+j*.13),c.nose*.42,front+.025,.085,.045,true,'head');
  }
  else if(id==='corvette'||id==='amg'){
   const points=id==='corvette'?[[.58,.965],[.85,.815],[.90,.875],[.76,.973]]:[[.56,.965],[.87,.855],[.91,.935],[.71,.975]];
   const pts=points.map(([x,u])=>[s*width(u)*x,1,(u-.5)*L]);surfacePatch(m,pts,'glass',undefined,1,.001);surfaceLine(m,[pts[0],pts[1],pts[2]],.016,'head');
   for(let j=0;j<3;j++){const u=.886+j*.021,xx=s*width(u)*(.75-j*.025),z=(u-.5)*L;surfacePatch(m,[[xx-.019,1,z-.026],[xx+.019,1,z-.026],[xx+.019,1,z+.026],[xx-.019,1,z+.026]],'head',undefined,1,.002);}
  }
  else if(c.head==='c'||c.head==='raptortrax'){
   const x=s*hw*.70,y=c.nose*.75;
   box(m,x,y-.11,front+.011,hw*.46,.27,.020,'glass','#17232d');
   if(c.head==='c')outline(m,[[s*hw*.47,y+.11,front+.026],[s*hw*.91,y+.11,front+.026],[s*hw*.91,y-.12,front+.026],[s*hw*.47,y-.12,front+.026]],.024,'head');
   else {box(m,x,y-.065,front+.028,hw*.28,.12,.012,'head');box(m,s*hw*.88,y+.075,front+.028,.045,.10,.012,'head','#dca84f');}
  }
  else if(c.head==='y')outline(m,[[s*hw*.38,c.nose*.91,front+.01],[s*hw*.67,c.nose*.77,front+.01],[s*hw*.89,c.nose*.94,front+.01]],.022,'head');
  else box(m,s*hw*.66,c.nose*.80,front+.008,hw*.49,.05,.012,'head');
  if(!['revuelto','zonda'].includes(id))for(const j of (id==='gtr'||id==='mustang'?[-1,1]:[0])){capsuleLight(m,s*hw*.65+j*.06,.24,rear-.03,.09,.075,false,'metal');capsuleLight(m,s*hw*.65+j*.06,.24,rear-.034,.062,.05,false,'trim');}
 }
 if(['bar','audi','slim','bat'].includes(c.lights))box(m,0,c.tail*.82,rear-.014,c.w*.78,.025,.012,'tail');
 if(id==='revuelto')for(const s of [-1,1]){const x=s*.09,y=.67;panel(m,[[x-.10,y-.07,rear-.030],[x-.06,y+.085,rear-.030],[x+.06,y+.085,rear-.030],[x+.10,y-.07,rear-.030]],.025,'metal');panel(m,[[x-.07,y-.045,rear-.047],[x-.04,y+.055,rear-.047],[x+.04,y+.055,rear-.047],[x+.07,y-.045,rear-.047]],.01,'trim');}
 if(id==='chiron'){capsuleLight(m,0,c.nose*.53,front+.021,.30,.30,true,'metal');capsuleLight(m,0,c.nose*.53,front+.025,.24,.25,true,'grille');for(const s of [-1,1]){const first=m.parts.length;outline(m,[[s*hw*.97,.42,-L*.10],[s*hw*.99,1.00,-L*.15],[s*hw*.72,1.10,-L*.32]],.04,'metal');for(const p of m.parts.slice(first))p.mountAxis=0;}}
 if(id==='zonda')for(const x of [-.065,.065])for(const y of [.47,.60]){capsuleLight(m,x,y,rear-.042,.11,.11,false,'metal');capsuleLight(m,x,y,rear-.046,.075,.075,false,'trim');}
 if(c.spare){const before=m.parts.length;cylinder(m,0,1.0,0,.33,.25,'rubber');cylinder(m,-.132,1.0,0,.27,.014,'paint');for(const p of m.parts.slice(before)){for(const v of p.v){const x=v[0];v[0]=v[2];v[2]=rear-.12+x;}for(const f of p.faces){const n=f.normal;f.normal=[n[2],n[1],n[0]];f.i.reverse();}}}
 if(c.truck){
  box(m,0,c.nose*.51,front+.014,c.w*.43,.34,.026,'trim','#232c31');
  const letters=[[[0,0],[0,1],[.65,1],null,[0,.55],[.55,.55]],[[0,0],[.62,0],[.62,1],[0,1],[0,0]],[[0,0],[0,1],[.65,1],[.65,.55],[0,.55],null,[.30,.55],[.70,0]],[[0,0],[0,1],[.45,1],[.65,.75],[.65,.25],[.45,0],[0,0]]];
  letters.forEach((path,j)=>{let prev=null;for(const q of path){if(q&&prev)beam(m,[-.34+j*.19+prev[0]*.18,c.nose*.59+prev[1]*.13,front+.034],[-.34+j*.19+q[0]*.18,c.nose*.59+q[1]*.13,front+.034],.012,'metal','#77828a');prev=q;}});
 }
 if(c.truck){box(m,0,c.belt+.01,-L*.30,c.w*.79,.015,L*.28,'trim');for(const s of [-1,1])box(m,s*hw*.86,c.belt,-L*.30,.08,.10,L*.30,'paint');}
 // Bonnet seams, fender creases and rear-quarter scoops follow the body skin.
 if(!c.box)for(const side of [-1,1]){
  surfaceLine(m,[[side*hw*.35,1,(e-.5)*L],[side*hw*.44,1,L*.34],[side*hw*.39,1,L*.46]],.005,'seam');
  if(id==='corvette'){
   const z0=-L*.19,z1=-L*.03,x=side*width(.36);surfacePatch(m,[[x,.34,z0],[x,.60,z0],[x,.63,z1],[x,.47,z1-.12]],'trim',undefined,0);
  }
  if(id==='porsche')surfacePatch(m,[[side*hw,.39,-L*.18],[side*hw,.65,-L*.16],[side*hw,.73,-L*.09],[side*hw,.47,-L*.10]],'trim',undefined,0);
 }
 if(id==='corvette')panel(m,[[-.24,c.nose*.99,front+.030],[.24,c.nose*.99,front+.030],[0,.25,front+.030]],.08,'paint');
 const wing=ed?.model?.wing??ed?.wing??c.wing;if(wing){const base=Math.min(c.tail,c.belt)-.04;for(const s of [-1,1])box(m,s*hw*.58,base,-L*.40,.04,c.tail+wing-base,.08,'trim');box(m,0,c.tail+wing,-L*.42,c.w*(c.race?1.07:1.02),.045,c.race?.32:.24,'trim');if(c.race)for(const s of [-1,1])panel(m,[[s*hw*1.07,c.tail+wing-.13,-L*.46],[s*hw*1.07,c.tail+wing+.12,-L*.46],[s*hw*1.07,c.tail+wing+.08,-L*.37],[s*hw*1.07,c.tail+wing-.09,-L*.37]],.018);}
 if(c.fins)for(const s of [-1,1])panel(m,[[s*.30,c.belt-.03,-L*.12],[s*.30,c.belt+.26,-L*.40],[s*.30,c.belt-.03,-L*.47]],.025);
 if(id==='batmobile'){
  if(ed?.classic){for(const s of [-1,1]){panel(m,[[s*hw*.80,.58,-L*.48],[s*hw*.85,1.43,-L*.48],[s*hw*.86,1.20,-L*.22],[s*hw*.85,.58,-L*.16]],.035);}capsuleLight(m,0,.44,rear-.03,.36,.36,false,'metal');capsuleLight(m,0,.44,rear-.04,.27,.27,false,'grille');}
  else{box(m,0,c.belt+.015,-L*.31,.85,.20,.78,'metal');for(let j=0;j<8;j++)box(m,0,c.belt+.22,-L*(.20+j*.031),.64,.025,.04,'trim');for(const s of [-1,1])box(m,s*.40,c.belt+.16,-L*.27,.075,.09,.9,'metal');}
 }
 if(ed){
  // Patterned liveries are placed on the actual body surfaces, never stretched billboards.
  const graphicCount={porsche:3,mustang:0,corvette:2,amg:12,revuelto:4,gtr:6,supra:8,civic:6,rsq8:5,g63:0,raptor:3,chiron:0,jesko:0,zonda:0,miata:0,hellcat:0,batmobile:0}[id]||0;
  for(const s of [-1,1])for(let j=0;j<graphicCount;j++){const u=.12+j*.72/Math.max(1,graphicCount),x=s*width(u)*1.008,z=(u-.5)*L;patch(m,[[x,deck(u)*.35,z-.18],[x,deck(u)*.82,z-.02],[x,deck(u)*.82,z+.12],[x,deck(u)*.35,z-.04]],'accent');}
  if(['porsche','mustang','amg','gtr','civic','supra'].includes(id))for(const x of [-hw*.16,hw*.16])for(let j=0;j<16;j++){const u=mix(.74,.98,j/16),un=mix(.74,.98,(j+1)/16);patch(m,[[x-.065,deck(u)+.029,(u-.5)*L],[x+.065,deck(u)+.029,(u-.5)*L],[x+.065,deck(un)+.029,(un-.5)*L],[x-.065,deck(un)+.029,(un-.5)*L]],'accent');}
  if(ed.blower||ed.exposed){box(m,0,c.belt+.045,L*.25,.40,.25,.46,'metal');for(const s of [-1,1])capsuleLight(m,s*.12,c.belt+.19,L*.49,.16,.16,true,'trim');}
  if(ed.offroad){box(m,0,c.h+.04,.25,c.w*.7,.10,.12,'trim');for(let j=0;j<8;j++)box(m,-c.w*.3+j*c.w*.085,c.h+.06,.32,.07,.06,.015,'head');}
  // Hand-built wrap panels follow the shell. Each edition has its own motif.
  const body=m.parts[0];for(const f of body.faces){const p=f.i.reduce((s,i)=>add(s,body.v[i]),[0,0,0]).map(x=>x/f.i.length),u=p[2]/L+.5;
   if(id==='porsche'&&u>.70&&Math.abs(p[0])<hw*.52)f.color=ed.accent;
   if(id==='amg'&&(u>.75||Math.abs(p[0])>hw*.90&&p[1]<c.belt*.5))f.color=ed.accent;
   if(id==='corvette'&&p[1]<c.belt*.45)f.color=ed.accent;
   if(id==='chiron'&&(p[1]<c.belt*.55||u>.80))f.color=ed.accent;
   if(id==='jesko'&&p[1]<c.belt*.50)f.color=ed.accent;
   if(id==='zonda'&&(Math.abs(p[0])<hw*.24||p[1]<c.belt*.45))f.color=ed.accent;
  }
  for(const side of [-1,1]){
   const decal=(points,color)=>patch(m,points.map(([u,y])=>[side*width(u)*1.014,y*deck(u),(u-.5)*L]),'accent',color);
   if(id==='porsche'||id==='corvette'||id==='supra'){decal([[.38,.42],[.60,.42],[.60,.94],[.38,.94]],id==='supra'?'#e6e0d4':'#e4e7df');
    const digit=(n,u,base=.55)=>{const seg={0:[0,1,2,3,4,5],1:[1,2],3:[0,1,2,3,6],9:[0,1,2,3,5,6]}[n]||[1,2],lines=[[[0,0],[1,0]],[[1,0],[1,1]],[[1,1],[1,2]],[[0,2],[1,2]],[[0,1],[0,2]],[[0,0],[0,1]],[[0,1],[1,1]]];for(const j of seg){const [a,b]=lines[j],ua=u+a[0]*.022,ub=u+b[0]*.022,ya=base+a[1]*.12,yb=base+b[1]*.12;decal([[ua-.003,ya-.015],[ub+.003,yb-.015],[ub+.003,yb+.015],[ua-.003,ya+.015]],'#20252b');}};
    if(id==='porsche'){digit(9,.41);digit(1,.45);digit(1,.49);}else digit(3,.46);
   }
   if(id==='supra'){for(let j=0;j<5;j++)decal([[.13+j*.14,.4],[.18+j*.14,.88],[.23+j*.14,.45]],j%2?ed.accent:ed.second);}
   if(id==='civic'){decal([[.62,.45],[.89,.56],[.84,.72],[.68,.67]],ed.second);for(let j=0;j<7;j++)decal([[.66+j*.024,.61],[.67+j*.024,.53],[.685+j*.024,.62]],'#e9dfc2');}
   if(id==='raptor')for(let j=0;j<3;j++)decal([[.35+j*.045,.43],[.39+j*.045,.96],[.42+j*.045,.93],[.38+j*.045,.39]],ed.accent);
   if(id==='revuelto')decal([[.18,.42],[.41,.80],[.67,.62],[.78,.88],[.66,.72],[.40,.91],[.17,.53]],ed.second);
  }
 }
 mountSurfaces(m);
 if(c.tracks){
  m.parts=m.parts.filter(p=>p.component!=='wheel');for(const p of m.parts)for(const v of p.v)v[1]+=.35;
  for(const side of [-1,1]){for(const ax of c.ax)trackUnit(m,side*(hw-.06),(ax-.5)*L,detail);
   beam(m,[side*hw*.80,1.49,-L*.44],[side*hw*.80,2.26,-L*.10],.035);beam(m,[side*hw*.80,2.26,-L*.10],[side*hw*.80,1.49,-L*.10],.035);beam(m,[side*hw*.80,1.55,-L*.44],[side*hw*.80,2.05,-L*.44],.035);
   box(m,side*.40,1.52,-L*.28,.40,.13,.44,'trim');box(m,side*.40,1.64,-L*.34,.38,.43,.10,'trim');
  }
  beam(m,[-hw*.8,2.26,-L*.10],[hw*.8,2.26,-L*.10],.035);beam(m,[-hw*.8,2.05,-L*.44],[hw*.8,2.05,-L*.44],.035);
  m.h+=.35;m.w+=.25;
 }
 m.bounds={min:[-m.w/2-.18,0,-L/2-.12],max:[m.w/2+.18,Math.max(m.h,c.tail+(wing||0)),L/2+.03]};return m;
}
// The reference 992 has its own continuous body, glasshouse, wheels and fascias.
// Its roof arc, rear quarters and four rectangular exhausts are not generic coupe parts.
/* ============================================================================
 * 2026-11 rebuild: measured section lofting, "over the hill" style.
 * Each body is lofted from cross-sections whose control points are read from
 * z-tables measured on the reference photos and published dimensions. Every
 * station evaluates the same ordered control points, so feature lines keep one
 * ring index along the car, and faces take their colour from their segment.
 * Clean colour-blocked panels, crisp graphic lights/openings and chunky,
 * readable wheels carry the stylised look; proportions come first.
 * ========================================================================== */
function crc(p0,p1,p2,p3,t){
 // Centripetal Catmull-Rom: no loops or overshoot between unevenly spaced points.
 const d=(a,b)=>Math.max(1e-4,Math.sqrt(Math.hypot(b[0]-a[0],b[1]-a[1]))),t1=d(p0,p1),t2=t1+d(p1,p2),t3=t2+d(p2,p3),tt=mix(t1,t2,t);
 const L=(a,b,ta,tb)=>a.map((v,i)=>((tb-tt)*v+(tt-ta)*b[i])/(tb-ta));
 const A1=L(p0,p1,0,t1),A2=L(p1,p2,t1,t2),A3=L(p2,p3,t2,t3);return L(L(A1,A2,0,t2),L(A2,A3,t1,t3),t1,t2);
}
function linearChain(points,counts){const out=[];for(let i=0;i<points.length-1;i++){const c=counts[i];for(let j=0;j<c;j++)out.push(points[i].map((v,k)=>mix(v,points[i+1][k],j/c)));}out.push(points[points.length-1].slice());return out;}
function chain(points,counts){
 const out=[],n=points.length;
 for(let i=0;i<n-1;i++){const p1=points[i],p2=points[i+1],p0=i?points[i-1]:p1.map((v,k)=>2*v-p2[k]),p3=i<n-2?points[i+2]:p2.map((v,k)=>2*v-p1[k]),c=counts[i];
  for(let j=0;j<c;j++)out.push(crc(p0,p1,p2,p3,j/c));}
 out.push(points[n-1].slice());return out;
}
const lookup=t=>typeof t==='function'?t:z=>curvedProfile(t,z);
function newell(v,ids){const n=[0,0,0];for(let j=0;j<ids.length;j++){const a=v[ids[j]],b=v[ids[(j+1)%ids.length]];n[0]+=(a[1]-b[1])*(a[2]+b[2]);n[1]+=(a[2]-b[2])*(a[0]+b[0]);n[2]+=(a[0]-b[0])*(a[1]+b[1]);}return norm(n);}
function orientSolid(part){
 let volume=0;for(const f of part.faces)for(let j=1;j<f.i.length-1;j++)volume+=dot(part.v[f.i[0]],cross(part.v[f.i[j]],part.v[f.i[j+1]]))/6;
 if(volume<0)for(const f of part.faces)f.i.reverse();
 for(const f of part.faces)f.normal=newell(part.v,f.i);
}
// Section spec -> z => {pts,tags}. Control points, right half, bottom centre to top centre:
// floor, well floor, well top, sill, max width, upper side, crest, inner shoulder,
// glass base / hood, roof edge / hood, roof mid, roof centre.
function sectionFn(S,detail){
 const W=lookup(S.W),yb=lookup(S.yb),ys=lookup(S.ys),yw=lookup(S.yw),yc=lookup(S.yc),xc=lookup(S.xc),x6=lookup(S.x6),y6=lookup(S.y6),x7=lookup(S.x7),y7=lookup(S.y7),x8=lookup(S.x8),d8=lookup(S.d8),yTop=lookup(S.yTop);
 const q=detail===0?.3:detail===1?.55:1,counts=(S.counts||[5,4,4,4,3,6,4,4]).map(n=>Math.max(1,Math.round(n*q)));
 const tags=['under','well','well',...Array(counts.reduce((a,b)=>a+b,0)).fill('paint')],half=S.l/2;
 return z=>{
  const w=W(z),top=yTop(z),floor=yb(z),sill=ys(z);let arch=-Infinity,wall=w*.62;
  for(const a of S.arches){const dz=z-a.z;if(Math.abs(dz)<a.r){const y=S.archShape==='hex'?a.y+a.r*.97*Math.min(1,(a.r-Math.abs(dz))/(a.r*.42)):a.y+Math.sqrt(a.r*a.r-dz*dz);if(y>arch){arch=y;wall=a.wall;}}}
  const inArch=arch>sill+.004,c2=[w*.955,inArch?arch:sill],c1=inArch?[wall,arch]:[w*.80,floor+.003],c1a=inArch?[wall,floor]:[w*.80,floor];
  const c3=[w,yw(z)],c5=[Math.min(xc(z),w*.995),yc(z)],c4=[mix(w,c5[0],.22),mix(c3[1],c5[1],.6)];
  for(const [a,b]of [[c2,c3],[c3,c4],[c4,c5]])b[1]=Math.max(b[1],a[1]+.012);
  const c6=[Math.min(x6(z),c5[0]-.006),y6(z)],c7=[Math.min(x7(z),c6[0]-.006),y7(z)],c8=[Math.min(x8(z),c7[0]-.006),top-d8(z)],c9=[c8[0]*.52,top-d8(z)*.22],c10=[0,top];
  let pts=[[0,floor],c1a,c1,...(S.angular?linearChain([c2,c3,c4,c5,c6,c7,c8,c9,c10],counts):chain([c2,c3,c4,c5,c6,c7,c8,c9,c10],counts))];
  // Ends roll over in a short radius, so no flat cut-off cap shows.
  const re=z<0?(S.endRoundRear||S.endRound||.05):(S.endRound||.05),e=Math.abs(z)-(half-re);
  if(e>0&&!(S.flatFront&&z>0)&&!(S.flatRear&&z<0)){const t=Math.min(1,e/re),k=Math.max(.14,Math.sqrt(1-t*t)),mid=mix(floor,top,.46);pts=pts.map(([x,y])=>[x*k,mid+(y-mid)*mix(1,k,.9)]);}
  return {pts,tags};
 };
}
function stations(S,detail){
 const n=detail===0?22:detail===1?36:80,half=S.l/2,zs=[];
 for(let i=0;i<=n;i++){const s=i/n;zs.push(-half+S.l*(s-.5*Math.sin(2*PI*s)/(2*PI)));}
 for(const sign of [-1,1]){const re=sign<0?(S.endRoundRear||S.endRound||.05):(S.endRound||.05);for(const a of [.25,.5,.7,.85,.95])zs.push(sign*(half-re*(1-Math.cos(a*PI/2))));}
 for(const a of S.arches)for(const d of [-1,1]){zs.push(a.z+d*a.r*.995,a.z+d*a.r*1.012);if(detail>0)for(let j=1;j<6;j++)zs.push(a.z+d*a.r*Math.sin(j/6*PI/2));}
 return [...new Set(zs.map(z=>Math.round(clamp(z,-half,half)*1e5)/1e5))].sort((a,b)=>a-b);
}
const BODY_TAGS={under:['trim','#11161a'],well:['trim','#0b0f12'],cap:['paint']};
function skinBody(m,S,detail,proxy=false){
 const section=sectionFn(S,detail),zs=stations(S,proxy?Math.max(0,detail-1):detail),rings=zs.map(z=>({z,...section(z)}));
 const h=rings[0].pts.length,N=2*(h-1),v=[],faces=[],tags=[];
 for(const r of rings)for(let k=0;k<N;k++){const p=k<h?r.pts[k]:[-r.pts[N-k][0],r.pts[N-k][1]];v.push([p[0],p[1],r.z]);}
 for(let i=0;i<rings.length-1;i++)for(let k=0;k<N;k++){const a=i*N+k,b=i*N+(k+1)%N;faces.push([a,b,b+N,a+N]);tags.push(rings[i].tags[k<h-1?k:N-k-1]);}
 faces.push(Array.from({length:N},(_,k)=>N-1-k));tags.push('cap');faces.push(Array.from({length:N},(_,k)=>(rings.length-1)*N+k));tags.push('cap');
 const part={v,faces:faces.map((ids,j)=>{const [mat,color]=BODY_TAGS[tags[j]]||['paint'];return {i:ids,normal:[0,1,0],material:mat,color};}),closed:true,material:'paint',component:'body',crease:S.crease};
 orientSolid(part);part.faces=part.faces.filter(f=>Math.hypot(...f.normal)>.5);if(proxy)return part;m.parts.push(part);
 m.section=section;
 m.decalSkin=part;return part;
}
// Body queries for placing 3D parts exactly on the lofted skin.
function sideX(section,z,y){const p=section(z).pts;let best=0;for(let j=3;j<p.length-1;j++){const a=p[j],b=p[j+1];if((a[1]-y)*(b[1]-y)<=0&&a[1]!==b[1]){const x=mix(a[0],b[0],(y-a[1])/(b[1]-a[1]));best=Math.max(best,x);}}return best;}
function topY(section,z,x){x=Math.abs(x);const p=section(z).pts;let best=-Infinity;for(let j=3;j<p.length-1;j++){const a=p[j],b=p[j+1];if((a[0]-x)*(b[0]-x)<=0&&a[0]!==b[0])best=Math.max(best,mix(a[1],b[1],(x-a[0])/(b[0]-a[0])));}return best;}
// Revolve a closed (dx, r) profile around the x axis at a wheel centre.
function revolve(m,cx,cy,cz,profile,n,mat,color,colorOf){
 const k=profile.length,v=[],faces=[];
 for(let i=0;i<n;i++){const a=i/n*PI*2;for(const [dx,r]of profile)v.push([cx+dx,cy+Math.cos(a)*r,cz+Math.sin(a)*r]);}
 for(let i=0;i<n;i++)for(let j=0;j<k;j++)faces.push([i*k+j,((i+1)%n)*k+j,((i+1)%n)*k+(j+1)%k,i*k+(j+1)%k]);
 const part={v,faces:faces.map((ids,q)=>({i:ids,normal:[1,0,0],material:mat,color:colorOf?colorOf(q%k):color})),closed:true,material:mat};orientSolid(part);m.parts.push(part);return part;
}
// Tapered prism between two quads (8 vertices: near quad then far quad, same winding).
function prism8(m,pts,mat,color,faceColor){const part={v:pts,faces:[[0,1,2,3],[7,6,5,4],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]].map(i=>({i,normal:[0,1,0],material:mat,color})),closed:true,material:mat};orientSolid(part);if(faceColor)faceColor(part);m.parts.push(part);return part;}
function wheelSet(m,o,detail){
 // o: {side,x,z,R,width,rim,spokes,twin,spoke,face,barrel,caliper,disc,caliperA,dish,hub}
 const first=m.parts.length,n=detail===0?8:detail===1?14:28,s=o.side,w=o.width,R=o.R,rim=o.rim,hs=R-rim,X=o.x;
 // Tyre: rounded shoulders, a slight sidewall bulge and three tread grooves.
 const tread=[];const g=detail>1&&!o.slick?[-.22,0,.22]:[];let xs=[-.36,-.29,...g.flatMap(c=>[c-.03,c-.018,c+.018,c+.03]),.29,.36];
 for(const x of xs){const groove=g.some(c=>Math.abs(x-c)<.025);tread.push([x*w,groove?R-.011:R]);}
 const prof=[[-.44*w,rim+.004],[-.5*w,rim+.32*hs],[-.505*w,rim+.62*hs],[-.47*w,R-.13*hs],[-.42*w,R-.03],...tread,[.42*w,R-.03],[.47*w,R-.13*hs],[.505*w,rim+.62*hs],[.5*w,rim+.32*hs],[.44*w,rim+.004],[.30*w,rim-.006],[-.30*w,rim-.006]].map(([dx,r])=>[s*dx,r]);
 const sideIdx=new Set([0,1,2,3,prof.length-6,prof.length-5,prof.length-4,prof.length-3]);
 revolve(m,X,R,o.z,prof,n,'rubber',undefined,j=>sideIdx.has(j)?'#262c31':'#1a1f23');m.parts[m.parts.length-1].tire={center:[X,R,o.z],radius:R,width:w,rimRadius:rim};
 const out=X+s*w*.5,face=out-s*.012;
 // Barrel, polished outer lip and dark inner well.
 revolve(m,X,R,o.z,[[s*.40*w,rim-.002],[s*.40*w,rim*.90],[-s*.38*w,rim*.90],[-s*.38*w,rim-.002]].map(([dx,r])=>[dx,r]),n,'wheel',o.barrel);
 revolve(m,face,R,o.z,[[s*.012,rim+.016],[s*.012,rim-.006],[-s*.010,rim-.012],[-s*.016,rim+.010]],n,'metal',o.lip||'#c9ced2');
 // Brake disc and caliper behind the spokes.
 const dX=X+s*w*.14;revolve(m,dX,R,o.z,[[s*.014,o.disc],[s*.014,o.disc*.42],[-s*.014,o.disc*.42],[-s*.014,o.disc]],n,'brake','#5d656c');
 revolve(m,dX+s*.0145,R,o.z,[[s*.002,o.disc*.98],[s*.002,o.disc*.62],[-s*.001,o.disc*.62],[-s*.001,o.disc*.98]],n,'brake','#7b848b');
 {const a0=o.caliperA-.42,a1=o.caliperA+.42,cs=detail===0?3:7,ri=o.disc*.72,ro=o.disc*1.06,x0=dX-s*.03,x1=dX+s*.045,v=[],faces=[];
  for(let j=0;j<=cs;j++){const a=mix(a0,a1,j/cs);for(const [xx,r]of [[x0,ri],[x1,ri],[x1,ro],[x0,ro]])v.push([xx,R+Math.cos(a)*r,o.z+Math.sin(a)*r]);}
  for(let j=0;j<cs;j++)for(let k=0;k<4;k++)faces.push([j*4+k,j*4+(k+1)%4,(j+1)*4+(k+1)%4,(j+1)*4+k]);faces.push([3,2,1,0],[cs*4,cs*4+1,cs*4+2,cs*4+3]);
  const p={v,faces:faces.map(i=>({i,normal:[1,0,0],material:'paint',color:o.caliper})),closed:true,material:'paint'};orientSolid(p);m.parts.push(p);}
 // Spokes: dished from a recessed hub to the lip, machined faces over darker sides.
 const hubX=face-s*o.dish,hr=o.hub,arms=o.twin?o.spokes*2:o.spokes,tipR=rim*.97;
 for(let j=0;j<arms;j++){
  const base=o.twin?Math.floor(j/2)/o.spokes*PI*2+(j%2?1:-1)*o.twinGap:j/o.spokes*PI*2,tip=base+(o.twin?(j%2?1:-1)*o.twinSpread:0),hw0=o.spokeW[0],hw1=o.spokeW[1],dep=o.spokeD;
  const P=(x,r,a,off)=>[x,R+Math.cos(a)*r-Math.sin(a)*off,o.z+Math.sin(a)*r+Math.cos(a)*off];
  const near=[P(hubX,hr,base,-hw0),P(hubX,hr,base,hw0),P(hubX-s*dep,hr,base,hw0),P(hubX-s*dep,hr,base,-hw0)],far=[P(face,tipR,tip,-hw1),P(face,tipR,tip,hw1),P(face-s*dep*.8,tipR,tip,hw1),P(face-s*dep*.8,tipR,tip,-hw1)];
  prism8(m,[...near,...far],'wheel',o.spoke,p=>{for(const f of p.faces)if(f.normal[0]*s>.55)f.color=o.face;});
 }
 revolve(m,hubX,R,o.z,[[s*.004,hr*1.15],[-s*.03,hr*1.15],[-s*.03,0.001],[s*.004,0.001]],Math.max(8,n/2),'wheel',o.spoke);
 revolve(m,hubX+s*.012,R,o.z,[[s*.016,hr*.62],[-s*.01,hr*.62],[-s*.01,0.001],[s*.016,0.001]],6,'metal','#3b4248');
 revolve(m,hubX+s*.03,R,o.z,[[s*.002,hr*.30],[-s*.002,hr*.30],[-s*.002,0.001],[s*.002,0.001]],12,'metal',o.cap||'#c3a347');
 for(const p of m.parts.slice(first))p.component='wheel';
}
// Rounded rectangle / ellipse helpers for 2D graphics (u,v) in metres.
function roundRect(cx,cy,w,h,r,steps=4){const pts=[];r=Math.min(r,w/2,h/2);for(const [x,y,a0]of [[cx+w/2-r,cy+h/2-r,0],[cx-w/2+r,cy+h/2-r,PI/2],[cx-w/2+r,cy-h/2+r,PI],[cx+w/2-r,cy-h/2+r,PI*1.5]])for(let j=0;j<=steps;j++){const a=a0+j/steps*PI/2;pts.push([x+Math.cos(a)*r,y+Math.sin(a)*r]);}return pts;}
function ellipse(cx,cy,rx,ry,n=28,rot=0){const pts=[];for(let j=0;j<n;j++){const a=j/n*PI*2,x=Math.cos(a)*rx,y=Math.sin(a)*ry;pts.push([cx+x*Math.cos(rot)-y*Math.sin(rot),cy+x*Math.sin(rot)+y*Math.cos(rot)]);}return pts;}
function inset(poly,d){ // shrink a convex-ish polygon towards its centroid by d metres
 const c=poly.reduce((s,p)=>[s[0]+p[0],s[1]+p[1]],[0,0]).map(v=>v/poly.length);return poly.map(([x,y])=>{const dx=x-c[0],dy=y-c[1],l=Math.hypot(dx,dy)||1;return [x-dx/l*d,y-dy/l*d];});}
// Graphic decals clipped onto the skin: side (z,y) at x=side, top (x,z), front/rear (x,y).
const decal={
 side:(m,s,pts,mat,color,off=.0015)=>surfacePatch(m,pts.map(([z,y])=>[s*3,y,z]),mat,color,0,off),
 top:(m,pts,mat,color,off=.0015)=>surfacePatch(m,pts.map(([x,z])=>[x,3,z]),mat,color,1,off),
 front:(m,pts,mat,color,off=.0015)=>surfacePatch(m,pts.map(([x,y])=>[x,y,9]),mat,color,2,off),
 rear:(m,pts,mat,color,off=.0015)=>surfacePatch(m,pts.map(([x,y])=>[x,y,-9]),mat,color,2,off)
};
const mirrorX=pts=>pts.map(([x,y])=>[-x,y]).reverse();

// A lamp unit conforming to the lofted skin: bezel, domed lens, inner ring, LED points.
function surfaceFrame(sec,x,z){const e=.01,y=topY(sec,z,x),dx=(topY(sec,z,x+e)-topY(sec,z,x-e))/(2*e),dz=(topY(sec,z+e,x)-topY(sec,z-e,x))/(2*e);return {p:[x,y,z],n:norm([-dx,1,-dz])};}
function domeLamp(m,sec,o,detail){
 // o: {x,z,rx,rz,rot,dome,bezel,lens,ring,leds:[[u,v,r]],led}
 const first=m.parts.length,rings=detail===0?3:5,seg=detail===0?14:28,{n}=surfaceFrame(sec,o.x,o.z),cr=Math.cos(o.rot||0),sr=Math.sin(o.rot||0);
 const at=(u,v,lift)=>{const x=o.x+u*cr-v*sr,z=o.z+u*sr+v*cr,base=topY(sec,z,x);return [x+n[0]*lift,base+n[1]*lift,z+n[2]*lift];};
 const ell=(k,a)=>[Math.cos(a)*o.rx*k,Math.sin(a)*o.rz*k];
 // Bezel: a closed ring band sitting proud of the wing (omitted for distant traffic).
 if(detail>0){const v=[],faces=[];for(const [k,l]of [[1.10,-.006],[1.10,.010],[.97,.016],[.97,-.006]])for(let j=0;j<seg;j++){const [u,w]=ell(k,j/seg*PI*2);v.push(at(u,w,l));}
  for(let r=0;r<4;r++)for(let j=0;j<seg;j++)faces.push([r*seg+j,r*seg+(j+1)%seg,((r+1)%4)*seg+(j+1)%seg,((r+1)%4)*seg+j]);
  const p={v,faces:faces.map(i=>({i,material:'metal',color:o.bezel})),closed:true,material:'metal'};orientSolid(p);m.parts.push(p);}
 // Lens dome.
 {const v=[at(0,0,.012+o.dome)],faces=[];for(let r=1;r<=rings;r++){const k=r/rings*.985;for(let j=0;j<seg;j++){const [u,w]=ell(k,j/seg*PI*2);v.push(at(u,w,.012+o.dome*(1-k*k)));}}
  const ring0=v.length;for(let j=0;j<seg;j++){const [u,w]=ell(.985,j/seg*PI*2);v.push(at(u,w,-.008));}
  for(let j=0;j<seg;j++)faces.push([0,1+j,1+(j+1)%seg]);for(let r=0;r<rings-1;r++)for(let j=0;j<seg;j++){const a=1+r*seg+j,b=1+r*seg+(j+1)%seg;faces.push([a,a+seg,b+seg,b]);}
  for(let j=0;j<seg;j++){const a=1+(rings-1)*seg+j,b=1+(rings-1)*seg+(j+1)%seg;faces.push([a,ring0+j,ring0+(j+1)%seg,b]);}faces.push(Array.from({length:seg},(_,j)=>ring0+seg-1-j));
  const p={v,faces:faces.map(i=>({i,material:'glass',color:o.lens})),closed:true,material:'glass'};orientSolid(p);m.parts.push(p);}
 const onDome=(u,w,extra)=>{const k=Math.min(1,Math.hypot(u/o.rx,w/o.rz));return at(u,w,.012+o.dome*(1-k*k)+extra);};
 // Inner DRL ring and the LED projector points.
 const rs=detail===0?10:24;for(let j=0;j<rs;j++){const a0=j/rs*PI*2,a1=(j+1)/rs*PI*2,[u0,w0]=ell(.80,a0),[u1,w1]=ell(.80,a1);beam(m,onDome(u0,w0,.002),onDome(u1,w1,.002),.007,o.ringMat||'metal',o.ring);}
 for(const [u,w,r]of o.leds){const c=onDome(u,w,.004);ovalSolid(m,c,[r,r*.55,r*1.15],'head');m.parts[m.parts.length-1].faces.forEach(f=>f.color=o.led);}
 for(const p of m.parts.slice(first))p.component='lamp';
}
// Door mirror: lofted teardrop housing on a stalk, glass facing rearwards.
function doorMirror(m,s,base,o){
 const first=m.parts.length,[bx,by,bz]=base,cx=bx+s*o.reach,rings=[];
 if(o.detail===0){box(m,cx,by+o.lift,bz,o.w,o.h,.09,'paint',o.color);return;}
 for(const [dz,k]of [[.075,.18],[.065,.55],[.045,.85],[.015,1],[-.025,1],[-.045,.97]]){const r=[];for(let j=0;j<12;j++){const a=j/12*PI*2;r.push([cx+s*Math.cos(a)*o.w*.5*k*(Math.cos(a)*s>0?1:.9),by+o.lift+Math.sin(a)*o.h*.5*k*(Math.sin(a)>0?1:.8),bz+dz]);}rings.push(r);}
 loft(m,rings,'paint');if(o.color)for(const f of m.parts[m.parts.length-1].faces)f.color=o.color;
 const g=[];for(let j=0;j<20;j++){const a=j/20*PI*2;g.push([cx+Math.cos(a)*o.w*.42,by+o.lift+Math.sin(a)*o.h*.38,bz-.0465]);}patch(m,s>0?g:g.slice().reverse(),'glass');m.parts[m.parts.length-1].faces[0].color='#2a3b47';
 beam(m,[bx,by,bz+.01],[cx-s*o.w*.25,by+o.lift-.01,bz+.0],.016,'trim',o.stalk);
 for(const p of m.parts.slice(first))p.component='mirror';
}
// Shorten everything behind the rear arch by a uniform z squash, then re-centre the
// car (the game expects meshes centred along z). Applied after decals are mounted,
// so graphics, lamps and the wing move with the skin.
function shortenRear(m,zc,f,shift){
 const seen=new Set();
 for(const p of m.parts){for(const v of p.v){if(seen.has(v))continue;seen.add(v);if(v[2]<zc)v[2]=zc+(v[2]-zc)*f;v[2]+=shift;}
  for(const fc of p.faces)if(fc.i.length>=3){const n=newell(p.v,fc.i);if(Math.hypot(...n)>.5)fc.normal=n;}}
 for(const e of m.exhausts||[]){if(e[2]<zc)e[2]=zc+(e[2]-zc)*f;e[2]+=shift;}
 if(m.bounds){m.bounds.min[2]=Math.min(...m.parts.flatMap(p=>p.v.map(v=>v[2])));m.bounds.max[2]=Math.max(...m.parts.flatMap(p=>p.v.map(v=>v[2])));}
}
/* ---------------------------- 992 Turbo S ----------------------------------
 * 4535 x 1900 x 1303 mm, wheelbase 2450, tracks 1583/1600, 255/35 R20 + 315/30 R21.
 * Side photo: front overhang 0.85 m, rear overhang 1.235 m (the engine sits
 * behind the rear axle). Roof peak just behind the B-pillar line.            */
const TURBO_S={
 l:4.535,endRound:.055,endRoundRear:.10,
 arches:[{z:1.4175,y:.343,r:.392,wall:.60},{z:-1.0325,y:.361,r:.408,wall:.60}],
 W:[[-2.2675,.68],[-2.22,.785],[-2.12,.875],[-1.95,.925],[-1.65,.948],[-1.30,.952],[-1.03,.950],[-.72,.938],[-.42,.912],[-.10,.893],[.25,.885],[.62,.890],[.95,.906],[1.20,.920],[1.42,.928],[1.65,.918],[1.85,.888],[2.02,.825],[2.12,.74],[2.20,.60],[2.2675,.44]],
 yb:[[-2.2675,.27],[-2.18,.225],[-2.05,.19],[-1.9,.17],[-1.5,.16],[1.85,.16],[2.08,.15],[2.2675,.15]],
 ys:[[-2.2675,.34],[-2.15,.28],[-1.95,.24],[-1.65,.215],[-1.3,.205],[1.85,.20],[2.08,.18],[2.2675,.17]],
 yw:[[-2.2675,.55],[-2.15,.60],[-2.0,.64],[-1.6,.665],[-1.03,.64],[-.6,.58],[-.2,.52],[.5,.49],[1.0,.51],[1.42,.52],[1.9,.49],[2.2675,.42]],
 yc:[[-2.2675,.75],[-2.20,.805],[-2.10,.84],[-2.0,.862],[-1.75,.886],[-1.40,.905],[-1.03,.912],[-.70,.905],[-.35,.895],[0,.89],[.40,.888],[.75,.886],[.92,.872],[1.10,.828],[1.30,.788],[1.45,.783],[1.62,.79],[1.76,.795],[1.88,.768],[2.0,.715],[2.1,.655],[2.2675,.57]],
 xc:[[-2.2675,.58],[-2.1,.70],[-1.8,.765],[-1.4,.795],[-1.03,.805],[-.6,.83],[-.3,.85],[0,.855],[.6,.855],[.9,.835],[1.1,.79],[1.42,.765],[1.75,.735],[2.0,.665],[2.15,.585],[2.2675,.48]],
 x6:[[-2.2675,.45],[-2.0,.60],[-1.6,.665],[-1.2,.705],[-.9,.76],[-.5,.80],[.6,.81],[.88,.775],[1.0,.63],[1.3,.535],[1.8,.495],[2.1,.445],[2.2675,.36]],
 y6:[[-2.2675,.77],[-2.15,.85],[-2.0,.868],[-1.6,.905],[-1.2,.935],[-.9,.918],[-.5,.902],[.6,.897],[.88,.884],[1.0,.815],[1.3,.765],[1.6,.748],[1.9,.71],[2.1,.645],[2.2675,.575]],
 x7:[[-2.2675,.32],[-2.0,.47],[-1.6,.555],[-1.25,.635],[-1.0,.705],[-.6,.765],[.5,.77],[.80,.735],[.92,.65],[1.05,.34],[1.4,.33],[2.0,.31],[2.2675,.25]],
 y7:[[-2.2675,.785],[-2.15,.86],[-2.0,.878],[-1.6,.925],[-1.25,.975],[-1.0,.955],[-.6,.918],[.5,.906],[.80,.897],[.92,.887],[1.05,.82],[1.4,.732],[1.7,.686],[2.0,.638],[2.15,.61],[2.2675,.575]],
 x8:[[-2.2675,.22],[-2.0,.36],[-1.6,.46],[-1.25,.505],[-1.0,.52],[-.7,.53],[-.3,.54],[.1,.545],[.30,.555],[.60,.615],[.88,.672],[.95,.50],[1.1,.20],[2.2675,.17]],
 d8:[[-2.2675,.012],[-1.9,.02],[-1.4,.035],[-1.0,.045],[.85,.045],[.95,.01],[1.1,.004],[2.2675,.004]],
 yTop:[[-2.2675,.80],[-2.20,.842],[-2.10,.866],[-1.95,.886],[-1.80,.903],[-1.62,.937],[-1.343,1.03],[-1.066,1.122],[-.733,1.232],[-.511,1.284],[-.234,1.303],[-.068,1.303],[.098,1.296],[.292,1.255],[.50,1.15],[.70,1.035],[.902,.893],[1.0,.832],[1.2,.775],[1.42,.735],[1.7,.69],[1.95,.646],[2.1,.615],[2.2675,.58]]
};
function buildTurboS(paint,detail){
 const S=TURBO_S,L=S.l,half=L/2,m={id:'porsche',variantId:'porsche',name:C.porsche.name,l:L,w:1.90,h:1.303,paint,cabin:'porsche',parts:[]};
 const body=skinBody(m,S,detail),sec=m.section,glass='#1d3140',frame='#12171b',dark='#0c1013',chrome='#b9c0c5';
 // --- Greenhouse: windscreen, side glass, quarter glass, B-pillar, rear window.
 decal.top(m,[[-.71,.885],[-.45,.95],[0,.985],[.45,.95],[.71,.885],[.66,.80],[.575,.40],[.555,.30],[-.555,.30],[-.575,.40],[-.66,.80]],'trim',frame,.0012);
 decal.top(m,[[-.66,.875],[.66,.875],[.62,.79],[.545,.42],[.525,.325],[-.525,.325],[-.545,.42],[-.62,.79]],'glass',glass,.0022);
 for(const s of [-1,1]){
  decal.side(m,s,[[.76,.893],[.52,1.065],[.31,1.212],[.10,1.248],[-.25,1.255],[-.56,1.214],[-.82,1.150],[-1.03,1.082],[-.87,.985],[-.62,.946],[-.30,.924],[.25,.912]],'trim',frame,.0012);
  decal.side(m,s,[[.70,.912],[.50,1.058],[.31,1.190],[.12,1.226],[-.24,1.231],[-.255,.932],[.25,.925]],'glass',glass,.0022);
  decal.side(m,s,[[-.31,1.229],[-.55,1.196],[-.80,1.136],[-.975,1.080],[-.84,.997],[-.60,.958],[-.31,.937]],'glass',glass,.0022);
  // Door, front-wing and bumper shut lines; sill blade; flush handle; Turbo side intake.
  decal.side(m,s,[[.86,.895],[.875,.70],[.87,.40],[.85,.215]],'seam',undefined,.001);
  surfaceLine(m,[[s*3,.895,.865],[s*3,.70,.878],[s*3,.40,.872],[s*3,.22,.852]],.006,'seam','#3d464d',0,.001);
  surfaceLine(m,[[s*3,.905,-.33],[s*3,.70,-.40],[s*3,.45,-.40],[s*3,.27,-.33],[s*3,.22,-.20]],.006,'seam','#3d464d',0,.001);
  surfaceLine(m,[[s*3,.235,-.20],[s*3,.228,.85]],.006,'seam','#3d464d',0,.001);
  decal.side(m,s,[[1.04,.205],[-.62,.205],[-.62,.245],[1.04,.245]],'trim','#1b2126',.001);
  decal.side(m,s,[[-.07,.706],[-.27,.706],[-.27,.726],[-.07,.726]],'seam','#3a434a',.0012);
  decal.side(m,s,[[-.56,.858],[-.70,.86],[-.79,.835],[-.72,.66],[-.63,.585],[-.565,.60],[-.53,.66]],'trim',frame,.0012);
  decal.side(m,s,[[-.585,.835],[-.69,.838],[-.75,.818],[-.69,.67],[-.63,.615],[-.585,.628],[-.56,.67]],'grille',dark,.0018);
  // Front and rear wing side markers / reflectors.
  decal.side(m,s,[[2.06,.52],[1.96,.52],[1.96,.545],[2.06,.545]],'head','#e9b347',.0015);
 }
 // --- Mirrors: teardrop housings on door stalks.
 for(const s of [-1,1])doorMirror(m,s,[s*sideX(sec,.50,.935),.935,.50],{reach:.13,w:.19,h:.105,lift:.05,stalk:frame});
 // --- Front: domed oval headlights on the wing fronts with four LED points.
 for(const s of [-1,1])domeLamp(m,sec,{x:s*.68,z:1.885,rx:.132,rz:.205,rot:s*.09,dome:.042,bezel:'#9aa4ab',lens:'#2c4250',ring:'#cfe2ee',led:'#f1f8ff',leds:[[-.045,-.06,.022],[.045,-.06,.022],[-.045,.06,.022],[.045,.06,.022]]},detail);
 // Front bumper: three intakes with active-flap bars, centre plate and dark lip.
 decal.front(m,roundRect(0,.255,.62,.155,.035),'grille',dark,.0015);
 decal.front(m,[[-.21,.39],[.21,.39],[.21,.49],[-.21,.49]],'plate','#e2e3dc',.0016);
 for(const s of [-1,1]){
  decal.front(m,roundRect(s*.58,.285,.44,.225,.045),'trim',frame,.0012);
  decal.front(m,roundRect(s*.58,.285,.40,.19,.035),'grille',dark,.0018);
  for(const y of [.245,.32])decal.front(m,[[s*.39,y-.012],[s*.77,y-.012],[s*.77,y+.012],[s*.39,y+.012]],'trim','#2d363d',.0024);
  decal.front(m,roundRect(s*.82,.515,.07,.03,.012),'head','#f4f1e3',.0016);
 }
 decal.front(m,[[-.86,.135],[.86,.135],[.80,.175],[-.80,.175]],'trim',frame,.001);
 surfaceLine(m,[[-.75,1,2.08],[-.45,1,2.16],[0,1,2.185],[.45,1,2.16],[.75,1,2.08]],.006,'seam','#3d464d',1,.001);
 for(const s of [-1,1])surfaceLine(m,[[s*.50,1,1.0],[s*.475,1,1.5],[s*.45,1,2.06]],.006,'seam','#3d464d',1,.001);
 decal.top(m,roundRect(0,2.10,.034,.042,.008),'metal','#c7a447',.0015);
 // --- Rear: louvred engine lid, third brake light, light bar, bumper and exhausts.
 decal.top(m,roundRect(0,-1.86,.98,.20,.02),'trim',frame,.0012);
 for(let j=0;j<9;j++){const z=-1.94+j*.019;decal.top(m,[[-.46,z],[.46,z],[.46,z+.009],[-.46,z+.009]],'grille','#2b343b',.0022);}
 decal.top(m,[[-.58,-1.64],[.58,-1.64],[.565,-1.2],[.53,-.95],[.38,-.91],[-.38,-.91],[-.53,-.95],[-.565,-1.2]],'trim',frame,.0012);
 decal.top(m,[[-.545,-1.615],[.545,-1.615],[.535,-1.2],[.505,-.97],[.37,-.935],[-.37,-.935],[-.505,-.97],[-.535,-1.2]],'glass',glass,.0022);
 decal.top(m,[[-.16,-1.70],[.16,-1.70],[.16,-1.715],[-.16,-1.715]],'tail',undefined,.0025);
 // Active rear spoiler, deployed to its road position: a thick blade on two struts.
 {const st=m.parts.length,y0=topY(sec,-2.10,0);
  for(const s of [-1,1])panel(m,[[s*.34,y0-.03,-2.19],[s*.34,y0-.03,-2.04],[s*.34,y0+.06,-2.07],[s*.34,y0+.06,-2.17]],.045,'trim',frame);
  const blade=[];for(const [z,y,w]of [[-2.245,y0+.050,.60],[-2.235,y0+.085,.635],[-2.16,y0+.105,.645],[-2.06,y0+.088,.635],[-2.03,y0+.062,.60]])blade.push([[-w,y-.042,z],[-w,y,z],[w,y,z],[w,y-.042,z]]);
  const p={v:blade.flat(),faces:[],closed:true,material:'paint'};for(let i=0;i<blade.length-1;i++)for(let k=0;k<4;k++)p.faces.push({i:[i*4+k,i*4+(k+1)%4,(i+1)*4+(k+1)%4,(i+1)*4+k],material:'paint'});p.faces.push({i:[0,1,2,3],material:'paint'},{i:[16,17,18,19],material:'paint'});orientSolid(p);m.parts.push(p);
  box(m,0,y0+.04,-2.25,.34,.014,.006,'tail');for(const q of m.parts.slice(st))q.component='rearWing';}
 const bar=[],steps=detail===0?8:28;for(let j=0;j<=steps;j++){const x=mix(-.86,.86,j/steps),y=.765-.012*Math.pow(x/.86,2);bar.push([x,y]);}
 decal.rear(m,[...bar.map(([x,y])=>[x,y+.026]),...bar.slice().reverse().map(([x,y])=>[x,y-.026])],'trim',frame,.0015);
 decal.rear(m,[...bar.map(([x,y])=>[x,y+.011]),...bar.slice().reverse().map(([x,y])=>[x,y-.011])],'tail',undefined,.003);
 decal.rear(m,[[-.22,.47],[.22,.47],[.22,.585],[-.22,.585]],'plate','#e2e3dc',.0016);
 decal.rear(m,[[-.93,.18],[.93,.18],[.90,.35],[.62,.37],[-.62,.37],[-.90,.35]],'trim',frame,.0012);
 decal.rear(m,[[-.58,.20],[.58,.20],[.56,.33],[-.56,.33]],'grille',dark,.002);
 for(const s of [-1,1]){
  decal.rear(m,roundRect(s*.80,.29,.13,.16,.025),'grille',dark,.002);
  decal.rear(m,[[s*.66,.385],[s*.88,.39],[s*.88,.405],[s*.66,.40]],'tail','#a52734',.0022);
  for(const x of [.36,.48]){const cx=s*x;(m.exhausts||(m.exhausts=[])).push([cx,.26,-2.29,.045]);
   const v=[];for(const [z,k]of [[-2.12,1],[-2.285,1],[-2.285,.78],[-2.12,.78]])for(const [dx,dy]of roundRect(0,0,.10,.07,.025,3))v.push([cx+dx*k,.26+dy*k,z]);
   const nn=v.length/4,faces=[];for(let r=0;r<4;r++)for(let j=0;j<nn;j++)faces.push([r*nn+j,r*nn+(j+1)%nn,((r+1)%4)*nn+(j+1)%nn,((r+1)%4)*nn+j]);
   const p={v,faces:faces.map(i=>({i,material:'metal',color:'#aab3b9'})),closed:true,material:'metal'};orientSolid(p);m.parts.push(p);
   box(m,cx,.235,-2.24,.075,.05,.01,'grille',dark);}
 }
 // --- Wheels: 5 twin-spoke centre-lock, yellow ceramic calipers.
 const wheel={spokes:5,twin:true,twinGap:.10,twinSpread:.06,spokeW:[.016,.011],spokeD:.034,dish:.045,hub:.068,barrel:'#22282e',spoke:'#2c3238',face:'#c3c8cc',caliper:'#e3c21f',cap:'#c3a347'};
 for(const s of [-1,1]){
  wheelSet(m,{...wheel,side:s,x:s*.7915,z:1.4175,R:.343,width:.255,rim:.254,disc:.205,caliperA:-PI/2-.25},detail);
  wheelSet(m,{...wheel,side:s,x:s*.79,z:-1.0325,R:.361,width:.315,rim:.2667,disc:.19,caliperA:PI/2+.25},detail);
 }
 mountSurfaces(m,[m.decalSkin]);delete m.decalSkin;m.bounds={min:[-1.02,0,-half-.03],max:[1.02,1.303,half+.01]};
 // User preference (2026-11-05): a shorter tail. Measured rear overhang 1.235 m -> 1.085 m.
 shortenRear(m,-1.0325-.42,(1.085-.42)/(1.235-.42),-.075);m.l=L-.15;return m;
}

/* ------------------------- 911 GT3 R Rennsport ------------------------------
 * GT3 R basis: 4619 x 2050 mm, wheelbase 2507 mm (official GT3 R figures; the
 * Rennsport body is treated as the same footprint). From the supplied top view:
 * front overhang ~0.80 m, rear ~1.31 m, near-constant 2.05 m width from the
 * front arches to the rear haunches, a much rounder nose, and a wing that
 * overhangs the tail. Keeps the user's decisions: the earlier 911 body/roof,
 * a rounded LOW front bumper and the revised wing. Lettering (2026-11-05):
 * plain block wordmarks, race numbers and generic stickers, as the user asked;
 * no crest or sponsor logo artwork is reproduced.                             */

// Block lettering for liveries, built from the stroke glyphs (LETTERS) as square-capped
// quads in a local text plane: a = reading direction, b = letter up, centred on 0.
// Rounded race-number digits: smooth centrelines (arcs sampled every ~15°) stroked like the letters.
// Glyph box x 0..0.85, y 0..1; ax = x-units per y-unit so arcs stay round on the car.
function roundDigit(ch,ax,i){
 const arc=(cx,cy,r,a0,a1)=>{const n=Math.max(2,Math.ceil(Math.abs(a1-a0)/(Math.PI/12))),o=[];for(let k=0;k<=n;k++){const a=a0+(a1-a0)*k/n;o.push([cx+Math.cos(a)*r*ax,cy+Math.sin(a)*r]);}return o;};
 const x0=i*ax,x1=.85-i*ax,y0=i,y1=1-i,P=Math.PI;
 if(ch==='9'){const r=.2,yb=.40;// bowl: a rounded rectangle; tail: right side down, round corner, base to the left
  const bowl=[...arc(x1-r*ax,y1-r,r,0,P/2),...arc(x0+r*ax,y1-r,r,P/2,P),...arc(x0+r*ax,yb+r,r,P,1.5*P),...arc(x1-r*ax,yb+r,r,1.5*P,2*P)];bowl.push(bowl[0]);
  return [bowl,[[x1,y1-r],...arc(x1-r*ax,y0+r,r,0,-P/2),[x0+.04,y0]]];}
 if(ch==='1'){const sx=.85*.62;return [[[sx-.30*ax,y1-.21],[sx,y1],[sx,y0]]];}
 return null;
}
// Block race-number digits as convex quads: seven bars plus a flagged 1.
function blockDigit(ch,X0,Wd,B,T,M,t){
 const R=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],X1=X0+Wd;
 const seg={a:R(X0,T-t,X1,T),g:R(X0,M-t/2,X1,M+t/2),d:R(X0,B,X1,B+t),f:R(X0,M,X0+t,T),b:R(X1-t,M,X1,T),e:R(X0,B,X0+t,M),c:R(X1-t,B,X1,M)};
 if(ch==='1'){const sx=X0+Wd*.62,fl=Wd*.36;return [R(sx-t/2,B,sx+t/2,T),[[sx-t/2,T],[sx-t/2,T-t*1.15],[sx-t/2-fl,T-t*1.15-fl*.55],[sx-t/2-fl,T-fl*.55]]];}
 const map={0:'abcdef',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abfgcd'}[ch];
 return map?[...map].map(k=>seg[k]):[];
}
function textQuads(text,h,o={}){
 const wide=o.wide??1,weight=o.weight??.15,gw=h*.62*wide,adv=gw+h*(o.gap??.32),t=h*weight,quads=[];
 const total=text.length*adv-(adv-gw),x0=-total/2;
 if(o.block){/* race numbers: solid block digits from bars (no chained stroke caps), grown evenly for a keyline */
  const g=h*(o.grow||0);
  for(let j=0;j<text.length;j++){const X0=x0+j*adv,Wd=gw,B=-h/2,T=h/2,M=0,bars=blockDigit(text[j],X0,Wd,B,T,M,t);
   for(const q of bars){const cx=q.reduce((s,p)=>s+p[0],0)/q.length,cy=q.reduce((s,p)=>s+p[1],0)/q.length;
    quads.push(q.map(([x,y])=>[x+Math.sign(x-cx)*g,y+Math.sign(y-cy)*g]));}}
  return quads;}
 const ax=.85/(.62*wide),ri=o.inset??weight*.5;
 if(o.round){/* rounded digits: flat ends, round joints (a disc at every inner vertex) so corners and arcs stay smooth */
  for(let j=0;j<text.length;j++){const paths=roundDigit(text[j],ax,ri)||LETTERS[text[j]]||[];
   const P=p=>[x0+j*adv+p[0]/.85*gw,(p[1]-.5)*h];
   for(const path of paths){const closed=Math.hypot(path[0][0]-path[path.length-1][0],path[0][1]-path[path.length-1][1])<1e-6;
    for(let k=1;k<path.length;k++){const a=P(path[k-1]),b=P(path[k]),l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-9)continue;const n=[-(b[1]-a[1])/l*t/2,(b[0]-a[0])/l*t/2];
     quads.push([[a[0]+n[0],a[1]+n[1]],[b[0]+n[0],b[1]+n[1]],[b[0]-n[0],b[1]-n[1]],[a[0]-n[0],a[1]-n[1]]]);}
    for(let k=closed?0:1;k<path.length-(closed?1:1);k++){const c=P(path[k]),disc=[];for(let q=0;q<12;q++){const an=q/12*Math.PI*2;disc.push([c[0]+Math.cos(an)*t/2,c[1]+Math.sin(an)*t/2]);}quads.push(disc);}}}
  return quads;}
 for(let j=0;j<text.length;j++)for(const path of LETTERS[text[j]]||[])for(let k=1;k<path.length;k++){
  const a=[x0+j*adv+path[k-1][0]/.85*gw,(path[k-1][1]-.5)*h],b=[x0+j*adv+path[k][0]/.85*gw,(path[k][1]-.5)*h],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-9)continue;
  const d=[(b[0]-a[0])/l*t/2,(b[1]-a[1])/l*t/2],n=[-d[1],d[0]],A=[a[0]-d[0],a[1]-d[1]],B=[b[0]+d[0],b[1]+d[1]];
  quads.push([[A[0]+n[0],A[1]+n[1]],[B[0]+n[0],B[1]+n[1]],[B[0]-n[0],B[1]-n[1]],[A[0]-n[0],A[1]-n[1]]]);}
 return quads;
}
const livery={
 side:(m,s,text,zc,yc,h,col,off,o)=>{for(const q of textQuads(text,h,o))decal.side(m,s,q.map(([a,b])=>[zc+s*a,yc+b]),'accent',col,off);},
 top:(m,text,xc,zc,h,col,ra,ua,off,o)=>{for(const q of textQuads(text,h,o))decal.top(m,q.map(([a,b])=>[xc+a*ra[0]+b*ua[0],zc+a*ra[1]+b*ua[1]]),'accent',col,off);},
 rear:(m,text,xc,yc,h,col,off,o)=>{for(const q of textQuads(text,h,o))decal.rear(m,q.map(([a,b])=>[xc+a,yc+b]),'accent',col,off);},
 free:(m,text,h,place,col,o)=>{for(const q of textQuads(text,h,o)){patch(m,q.map(place),'trim');m.parts[m.parts.length-1].faces[0].color=col;}}
};
function remapSpec(base,pairs,over){
 const map=z=>{for(let i=1;i<pairs.length;i++)if(z<=pairs[i][0]||i===pairs.length-1){const [a,A]=pairs[i-1],[b,B]=pairs[i];return A+(B-A)*(z-a)/(b-a);}};
 const out={...base,...over,map};for(const k of ['yw','yc','xc','x6','y6','x7','y7','x8','d8','yTop'])if(!(k in over)){const f=lookup(base[k]);out[k]=z=>f(map(z));}return out;
}
const RENNSPORT=(()=>{
 const pairs=[[-2.31,-2.2675],[-.997,-1.0325],[1.51,1.4175],[2.31,2.2675]];
 const W=[[-2.31,.80],[-2.24,.90],[-2.11,.97],[-1.88,1.0],[-1.31,1.025],[-.73,1.008],[-.16,.985],[.42,.988],[.99,1.018],[1.33,1.025],[1.56,1.0],[1.85,.958],[2.02,.90],[2.17,.78],[2.25,.64],[2.31,.42]];
 const S=remapSpec(TURBO_S,pairs,{l:4.62,endRound:.07,endRoundRear:.09,W,
  arches:[{z:1.51,y:.34,r:.392,wall:.66},{z:-.997,y:.355,r:.405,wall:.66}],
  yb:[[-2.31,.20],[-2.15,.14],[-1.9,.10],[1.9,.10],[2.1,.095],[2.31,.11]],
  ys:[[-2.31,.30],[-2.15,.22],[-1.9,.14],[1.9,.13],[2.1,.12],[2.31,.13]]});
 const T=TURBO_S,map=S.map,low=z=>clamp((z-1.85)/.46,0,1),drop=z=>.055*low(z)*low(z);
 const Wt=lookup(T.W),Wr=lookup(W),xcT=lookup(T.xc),x6T=lookup(T.x6),ycT=lookup(T.yc),y6T=lookup(T.y6),y7T=lookup(T.y7),yTopT=lookup(T.yTop),ywT=lookup(T.yw);
 Object.assign(S,{
  xc:z=>xcT(map(z))+(Wr(z)-Wt(map(z)))*.85,x6:z=>x6T(map(z))+(Wr(z)-Wt(map(z)))*.45,
  yc:z=>ycT(map(z))*.985-drop(z),y6:z=>y6T(map(z))*.985-drop(z),y7:z=>y7T(map(z))*.985-drop(z),yTop:z=>yTopT(map(z))*.982-drop(z),
  yw:z=>ywT(map(z))-.03*low(z)
 });
 // v110.84 (owner): the hood ran down from the windscreen in a dip (steep, then flat, then steep). From the windscreen
 // base (z 1.0) to the nose (z 2.3) its middle now falls in one convex curve: gentle at the screen, steeper at the nose.
 {const top0=S.yTop,y0=top0(1.0),y1=top0(2.3),A=.6;S.yTop=z=>{if(z<=1.0||z>=2.3)return top0(z);const t=(z-1.0)/1.3;return y0+(y1-y0)*(A*t+(1-A)*t*t);};}
 return S;
})();
function buildRennsport(ed,detail){
 const S=RENNSPORT,L=S.l,half=L/2,zF=1.51,zR=-.997,m={id:'porsche',variantId:'rennsport',name:'Porsche 911 GT3 R Rennsport',l:L,w:2.05,h:1.30,paint:ed.base,edition:ed,cabin:'rennsport',parts:[]};
 const body=skinBody(m,S,detail),sec=m.section,map=S.map;
 const red=ed.accent,blue=ed.second,sky='#3d8ad0',carbon='#1c2025',dark='#0b0e11',glass='#18232d';
 const Z=z=>{ // Turbo S z -> Rennsport z (inverse of the station remap)
  const pairs=[[-2.2675,-2.31],[-1.0325,-.997],[1.4175,1.51],[2.2675,2.31]];for(let i=1;i<pairs.length;i++)if(z<=pairs[i][0]||i===pairs.length-1){const [a,A]=pairs[i-1],[b,B]=pairs[i];return A+(B-A)*(z-a)/(b-a);}};
 const zz=pts=>pts.map(([z,y])=>[Z(z),y*.985]);
 // --- Greenhouse.
 decal.top(m,[[-.71,Z(.885)],[-.45,Z(.95)],[0,Z(.985)],[.45,Z(.95)],[.71,Z(.885)],[.66,Z(.80)],[.575,Z(.40)],[.555,Z(.30)],[-.555,Z(.30)],[-.575,Z(.40)],[-.66,Z(.80)]],'trim',carbon,.0012);
 decal.top(m,[[-.66,Z(.875)],[.66,Z(.875)],[.62,Z(.79)],[.545,Z(.42)],[.525,Z(.325)],[-.525,Z(.325)],[-.545,Z(.42)],[-.62,Z(.79)]],'glass',glass,.005);
 for(const s of [-1,1]){
  decal.side(m,s,zz([[.76,.893],[.52,1.065],[.31,1.212],[.10,1.248],[-.25,1.255],[-.56,1.214],[-.82,1.150],[-1.03,1.082],[-.87,.985],[-.62,.946],[-.30,.924],[.25,.912]]),'trim',carbon,.0012);
  decal.side(m,s,zz([[.70,.912],[.50,1.058],[.31,1.190],[.12,1.226],[-.24,1.231],[-.255,.932],[.25,.925]]),'glass',glass,.005);
  decal.side(m,s,zz([[-.31,1.229],[-.55,1.196],[-.80,1.136],[-.975,1.080],[-.84,.997],[-.60,.958],[-.31,.937]]),'glass',glass,.005);
 }
 // Carbon roof with escape hatch and pull tabs; dark engine window behind it.
 decal.top(m,[[-.50,Z(.30)],[.50,Z(.30)],[.51,Z(-.70)],[.46,Z(-1.0)],[-.46,Z(-1.0)],[-.51,Z(-.70)]],'accent',carbon,.0016);
 surfaceLine(m,[[-.34,3,-.62],[.34,3,-.62],[.34,3,.10],[-.34,3,.10],[-.34,3,-.62]],.006,'seam','#3a4148',1,.0024);
 for(const x of [-.40,.40])decal.top(m,ellipse(x,-.26,.018,.018,14),'accent','#d82637',.0026);
 decal.top(m,[[-.52,Z(-1.0)],[.52,Z(-1.0)],[.50,Z(-1.68)],[-.50,Z(-1.68)]],'accent',carbon,.0016);
 decal.top(m,[[-.40,Z(-1.04)],[.40,Z(-1.04)],[.39,Z(-1.60)],[-.39,Z(-1.60)]],'glass','#141c2a',.0024);
 // --- Hood: red U around a carbon centre with two cooling exits.
 const hoodOuter=[[-.20,2.27],[-.50,2.18],[-.66,2.0],[-.70,1.62],[-.66,1.18],[.66,1.18],[.70,1.62],[.66,2.0],[.50,2.18],[.20,2.27]];
 decal.top(m,hoodOuter,'accent',red,.0014);
 decal.top(m,[[-.38,Z(.86)],[.38,Z(.86)],[.42,1.62],[.40,1.96],[.30,2.07],[-.30,2.07],[-.40,1.96],[-.42,1.62]],'accent',carbon,.0022);
 for(const s of [-1,1]){decal.top(m,roundRect(s*.17,1.55,.18,.30,.04),'grille',dark,.003);for(let j=0;j<5;j++)decal.top(m,[[s*.09,1.43+j*.06],[s*.25,1.43+j*.06],[s*.25,1.45+j*.06],[s*.09,1.45+j*.06]],'trim','#2c333a',.0036);}
 // Blue / sky-blue / red ribbons from the nose corners along the roof edges to the haunches.
 for(const s of [-1,1]){
  const rib=(inner,outer,col,off)=>decal.top(m,[...inner.map(([x,z])=>[s*x,z]),...outer.slice().reverse().map(([x,z])=>[s*x,z])],'accent',col,off);
  const path=k=>[[.76+k,2.10],[.73+k,1.85],[.70+k,1.30],[.66+k,Z(.80)],[.56+k,Z(.30)],[.55+k,Z(-.30)],[.53+k,Z(-.80)],[.56+k,Z(-1.15)],[.66+k,Z(-1.40)],[.80+k,Z(-1.62)]];
  rib(path(.0),path(.075),blue,.0016);rib(path(.075),path(.10),sky,.0018);rib(path(-.07),path(0),red,.0017);
  // Fender-top louvres behind each headlight.
  for(let j=0;j<4;j++){const z=1.62+j*.055;decal.top(m,[[s*.60,z],[s*.86,z+.03],[s*.86,z+.055],[s*.60,z+.025]],'grille',dark,.0026);}
 }
 // --- Sides: red door panel, blue/sky stripes, black skirts, rear-quarter duct, racing mirrors.
 for(const s of [-1,1]){
  decal.side(m,s,[[1.03,.25],[1.03,.84],[.80,.90],[-.32,.905],[-.08,.25]],'accent',red,.0014);
  decal.side(m,s,[[-.08,.25],[-.32,.905],[-.47,.925],[-.24,.25]],'accent',blue,.0016);
  decal.side(m,s,[[-.24,.25],[-.47,.925],[-.57,.94],[-.36,.25]],'accent',sky,.0017);
  decal.side(m,s,[[1.34,.62],[1.06,.84],[1.03,.80],[1.25,.60]],'accent',blue,.0016);
  decal.side(m,s,[[1.10,.08],[-.60,.08],[-.60,.27],[1.10,.27]],'trim',carbon,.0020);
  decal.side(m,s,[[-.50,.82],[-.62,.84],[-.70,.80],[-.64,.42],[-.54,.36],[-.48,.42]],'grille',dark,.0022);
  surfaceLine(m,[[s*3,.90,1.03],[s*3,.30,1.03]],.006,'seam','#3a4148',0,.0024);
  surfaceLine(m,[[s*3,.92,-.30],[s*3,.35,-.33]],.006,'seam','#3a4148',0,.0024);
  doorMirror(m,s,[s*sideX(sec,.62,.93),.93,.62],{reach:.14,w:.17,h:.08,lift:.06,stalk:carbon,color:carbon});
 }
 // --- Headlights: blue LED clusters in oval lenses.
 for(const s of [-1,1])domeLamp(m,sec,{x:s*.70,z:2.0,rx:.118,rz:.165,rot:s*.12,dome:.036,bezel:'#2a3036',lens:'#1b2a6b',ring:'#6f8cff',ringMat:'head',led:'#c4d2ff',leds:[[-.04,-.05,.02],[.04,-.05,.02],[-.04,.05,.02],[.04,.05,.02]]},detail);
 // --- Front: low rounded bumper, carbon splitter, canards and intakes.
 decal.front(m,[[-.98,.10],[.98,.10],[.92,.26],[.55,.30],[0,.28],[-.55,.30],[-.92,.26]],'trim',carbon,.0014);
 decal.front(m,roundRect(0,.20,.86,.11,.04),'grille',dark,.0024);
 for(const s of [-1,1])decal.front(m,roundRect(s*.68,.22,.30,.10,.035),'grille',dark,.0024);
 {const st=m.parts.length,y=.065,pts=[];for(let j=0;j<=16;j++){const a=-PI/2+j/16*PI;pts.push([Math.sin(a)*1.0,half-.40+Math.cos(a)*.48]);}
  const v=[...pts.map(([x,z])=>[x,y,z]),...pts.map(([x,z])=>[x,y+.022,z])],n=pts.length,faces=[];for(let j=0;j<n-1;j++)faces.push([j,j+1,n+j+1,n+j]);faces.push([n-1,0,n,2*n-1]);faces.push(Array.from({length:n},(_,j)=>n-1-j),Array.from({length:n},(_,j)=>n+j));
  const p={v,faces:faces.map(i=>({i,material:'trim',color:carbon})),closed:true,material:'trim'};orientSolid(p);m.parts.push(p);
  for(const s of [-1,1])for(const [y0,dz]of [[.30,0],[.40,-.05]]){const x=s*.93,z=half-.30+dz;panel(m,[[x,y0,z+.12],[x+s*.08,y0+.01,z+.05],[x+s*.07,y0+.025,z-.08],[x,y0+.03,z-.06]],.014,'trim');m.parts[m.parts.length-1].faces.forEach(f=>f.color=carbon);}
  for(const q of m.parts.slice(st))q.component='splitter';}
 // --- Rear: light bar, diffuser strakes, centre exhausts and the swan-neck wing.
 const bar=[],steps=detail===0?8:24;for(let j=0;j<=steps;j++){const x=mix(-.80,.80,j/steps);bar.push([x,.735-.012*Math.pow(x/.8,2)]);}
 decal.rear(m,[...bar.map(([x,y])=>[x,y+.02]),...bar.slice().reverse().map(([x,y])=>[x,y-.02])],'trim',carbon,.0015);
 decal.rear(m,[...bar.map(([x,y])=>[x,y+.009]),...bar.slice().reverse().map(([x,y])=>[x,y-.009])],'tail',undefined,.003);
 decal.rear(m,[[-.95,.14],[.95,.14],[.92,.40],[.60,.44],[-.60,.44],[-.92,.40]],'trim',carbon,.0014);
 for(const s of [-1,1])decal.rear(m,roundRect(s*.74,.34,.26,.16,.03),'grille',dark,.0024);
 {const st=m.parts.length;box(m,0,.07,-half+.19,1.70,.05,.40,'trim',carbon);for(const x of [-.66,-.33,0,.33,.66])panel(m,[[x,.09,-half+.34],[x,.09,-half-.02],[x,.27,-half-.02],[x,.12,-half+.34]],.018,'trim');
  for(const x of [-.09,.09]){const z0=-half+.06;(m.exhausts||(m.exhausts=[])).push([x,.30,z0-.13,.045]);revolve(m,0,0,0,[[.0,.052],[.0,.040],[-.12,.040],[-.12,.052]],detail===0?10:20,'metal','#8f979d');const pp=m.parts[m.parts.length-1];for(const v of pp.v){const X=v[0];v[0]=x+v[2];v[2]=z0+X;v[1]=.30+v[1];}orientSolid(pp);}
  for(const q of m.parts.slice(st))if(q.material==='trim')q.faces.forEach(f=>f.color??=carbon);}
 {const st=m.parts.length,deckY=topY(sec,-1.95,.30);
  for(const s of [-1,1]){
   // Swan-neck supports rise from the engine cover and hook over the main plane.
   const d0=topY(sec,-2.0,.32),d1=topY(sec,-2.14,.32);
   panel(m,[[s*.32,d0-.02,-1.98],[s*.32,d1-.02,-2.14],[s*.32,1.17,-2.29],[s*.32,1.27,-2.35],[s*.32,1.295,-2.31],[s*.32,1.29,-2.22],[s*.32,1.17,-2.17],[s*.32,d0+.06,-2.03]],.024,'trim');m.parts[m.parts.length-1].faces.forEach(f=>f.color=carbon);
   // Red end plates with a curved leading edge.
   const ep=[[-2.50,1.19],[-2.50,1.335],[-2.45,1.35],[-2.25,1.325],[-2.13,1.25],[-2.11,1.15],[-2.22,1.12],[-2.42,1.14]].map(([z,y])=>[s*1.0,y,z]);panel(m,ep,.022,'accent');m.parts[m.parts.length-1].faces.forEach(f=>f.color=red);
  }
  const plane=(pts,col)=>{const r=pts.map(([z,y,t])=>[[-.99,y-t,z],[-.99,y,z],[.99,y,z],[.99,y-t,z]]),p={v:r.flat(),faces:[],closed:true,material:'trim'};for(let i=0;i<r.length-1;i++)for(let k=0;k<4;k++)p.faces.push({i:[i*4+k,i*4+(k+1)%4,(i+1)*4+(k+1)%4,(i+1)*4+k],material:'trim',color:col});const e=(r.length-1)*4;p.faces.push({i:[0,1,2,3],material:'trim',color:col},{i:[e,e+1,e+2,e+3],material:'trim',color:col});orientSolid(p);m.parts.push(p);};
  plane([[-2.46,1.235,.016],[-2.42,1.262,.036],[-2.33,1.272,.040],[-2.24,1.258,.028],[-2.19,1.238,.012]],carbon);
  plane([[-2.50,1.318,.010],[-2.48,1.333,.018],[-2.43,1.328,.016],[-2.40,1.305,.008]],carbon);
  for(const q of m.parts.slice(st))q.component='rearWing';
  m.wingReview={width:2.0,top:1.35,bladeChord:.30,roofHeight:1.28,basis:'Top/3-quarter photo scaling; no manufacturer wing dimension supplied'};}
 // --- Wheels: black centre-lock 10-spoke rims on slicks.
 const wheel={spokes:10,twin:false,spokeW:[.014,.010],spokeD:.03,dish:.035,hub:.06,barrel:'#191c20',spoke:'#24282d',face:'#3a4047',caliper:'#3a4047',lip:'#4a5157',cap:'#d82637'};
 for(const s of [-1,1]){
  wheelSet(m,{...wheel,side:s,x:s*.845,z:zF,R:.34,width:.30,rim:.2286,disc:.19,caliperA:-PI/2-.25,slick:true},detail);
  wheelSet(m,{...wheel,side:s,x:s*.86,z:zR,R:.355,width:.32,rim:.2286,disc:.18,caliperA:PI/2+.25,slick:true},detail);
 }

 // --- Lettering and stickers (plain block type; no crest or sponsor artwork). The 'clean' edition
 // (v110 PlayCanvas player car) keeps only the blue door underline: no writing at all.
 if(ed.clean){const blue2=blue;for(const s of [-1,1])decal.side(m,s,[[.95,.285],[-.05,.285],[-.05,.30],[.95,.30]],'accent',blue2,.0030);}
 else{
 // --- Lettering and stickers (plain block type; no crest or sponsor artwork).
 const white='#f4f4ef',ink='#1b2027',navy='#163f80';
 for(const s of [-1,1]){
  // Race number on the red door panel: dark keyline under white figures.
  livery.side(m,s,'911',.36,.60,.30,ink,.0032,{wide:1.05,weight:.27,round:true,inset:.095});
  livery.side(m,s,'911',.36,.60,.30,white,.0062,{wide:1.05,weight:.19,round:true,inset:.095});
  // Lower-door wordmark on a blue underline, and model sticker on the front wing.
  decal.side(m,s,[[.95,.285],[-.05,.285],[-.05,.30],[.95,.30]],'accent',blue,.0030);
  // v110.84: no maker's name or model script anywhere on the car (the owner: no unnecessary branding; the wing
  // lettering read upside down and the scripts floated off the panels)
  decal.side(m,s,roundRect(1.40,.69,.26,.075,.012).map(([z,y])=>[z,y]),'accent',white,.0030);
  // Rear-quarter script and a row of small contingency stickers behind the front arch.
  if(detail>0)for(const [z,y,w,c]of [[1.02,.47,.13,white],[1.02,.40,.13,ink],[1.02,.33,.13,'#e6c229']]){decal.side(m,s,roundRect(z,y,w,.05,.006),'accent',c,.0030);decal.side(m,s,[[z-w*.38,y-.007],[z+w*.38,y-.007],[z+w*.38,y+.007],[z-w*.38,y+.007]],'accent',c===ink?white:ink,.0036);}
  // Door-pillar driver name strip.
  decal.side(m,s,roundRect(-.20,.985,.30,.045,.008),'accent',white,.0030);
 }
 // Windscreen sun strip with the wordmark, read from the front.
 {const z0=Z(.30),z1=Z(.42);decal.top(m,[[-.53,z0],[.53,z0],[.545,z1],[-.545,z1]],'accent',ink,.0030);}
 // Nose: small white roundel number board on the red hood band.
 decal.top(m,ellipse(0,2.17,.065,.05,20),'accent',white,.0030);livery.top(m,'911',0,2.17,.045,ink,[-1,0],[0,-1],.0054,{weight:.2,round:true,inset:.1});
 // Rear: wordmark under the light bar and a tow-point arrow.
 decal.rear(m,[[.62,.52],[.70,.52],[.70,.50],[.74,.535],[.70,.57],[.70,.55],[.62,.55]],'accent','#e6c229',.0030);
 }
 // Tyre sidewall markings: two white arcs per tyre.
 if(detail>0)for(const [z,R,rim,w,x0]of [[zF,.34,.2286,.30,.845],[zR,.355,.2286,.32,.86]])for(const s of [-1,1]){const x=s*(x0+w*.508),r0=rim+(R-rim)*.42,r1=rim+(R-rim)*.56;
  for(const c of [0,PI]){const pts=[];const n=detail===0?6:14;for(let j=0;j<=n;j++){const a=c-.55+j/n*1.1;pts.push([x,R+Math.cos(a)*r1,z+Math.sin(a)*r1]);}for(let j=n;j>=0;j--){const a=c-.55+j/n*1.1;pts.push([x,R+Math.cos(a)*r0,z+Math.sin(a)*r0]);}patch(m,pts,'trim');const p=m.parts[m.parts.length-1];p.faces[0].color='#e9ebe8';p.component='wheel';}}
 mountSurfaces(m,[body]);delete m.decalSkin;m.bounds={min:[-1.08,0,-half-.20],max:[1.08,1.36,half+.10]};
 // Layered race rear: tall diffuser strakes, corner vent cut-outs, raised light-bar
 // housing, rain light, tow strap and a louvred deck between the wing stands.
 {const st=m.parts.length;
  for(const s of [-1,1]){decal.rear(m,[[s*.62,.46],[s*.95,.48],[s*.95,.62],[s*.66,.60]],'grille','#07090b',.0030);for(let j=0;j<3;j++)decal.rear(m,[[s*.64,.49+j*.04],[s*.94,.51+j*.04],[s*.94,.52+j*.04],[s*.64,.50+j*.04]],'trim','#2a3036',.0036);}
  const y0=.735;box(m,0,y0-.035,-half-.012,1.66,.07,.03,'trim',carbon);
  for(let j=0;j<=12;j++){const x=-.78+j*.13;box(m,x,y0,-half-.03,.10,.018,.012,'tail');}
  box(m,0,.50,-half-.02,.10,.07,.02,'tail','#9d2531');box(m,0,.20,-half-.06,.06,.08,.04,'trim','#d82637');
  for(const x of [-.70,-.46,-.23,0,.23,.46,.70])panel(m,[[x,.06,-half+.46],[x,.06,-half-.10],[x,.34,-half-.10],[x,.30,-half+.05],[x,.10,-half+.46]],.018,'trim');
  box(m,0,.065,-half+.12,1.80,.025,.42,'trim',carbon);
  for(let j=0;j<7;j++){const z=-half+.55+j*.06;decal.top(m,[[-.30,z],[.30,z],[.30,z+.025],[-.30,z+.025]],'grille','#0b0e11',.0032);}
  for(const q of m.parts.slice(st))if(q.material==='trim'&&q.closed)q.faces.forEach(f=>f.color??=carbon);}
 mountSurfaces(m,[body]);
 // User preference (2026-11-05): a shorter tail. Rear overhang 1.31 m -> 1.14 m.
 shortenRear(m,zR-.42,(1.14-.42)/(1.31-.42),-.085);m.l=L-.17;return m;
}

// C192 two-door PRO: long domed bonnet, rounded fastback, Panamericana grille,
// three individual rear LED elements and the reference's fixed rear wing.
function buildAMG(paint,ed,detail){
 const c=C.amg,L=c.l,hw=c.w/2,m={id:'amg',variantId:'amg',name:c.name,l:L,w:c.w,h:c.h,paint:ed?.base||paint,edition:ed,cabin:'amg',parts:[]},steps=detail===0?28:detail===1?56:104;
 const width=u=>hw*curvedProfile([[0,.875],[.04,.95],[.14,.99],[.22,1],[.34,.965],[.48,.91],[.62,.93],[.79,.99],[.90,.97],[.97,.89],[1,.80]],u),deck=u=>curvedProfile([[0,.88],[.11,.905],[.22,.91],[.36,.83],[.51,.81],[.65,.82],[.78,.80],[.88,.75],[1,.73]],u),rings=[];
 for(let j=0;j<=steps;j++){const u=j/steps,z=(u-.5)*L,w=width(u),h=deck(u);let arch=.14;for(const [i,ax]of c.ax.entries()){const r=i?.3552:.3582,ar=r*1.08,dz=(u-ax)*L;if(Math.abs(dz)<ar)arch=Math.max(arch,r+Math.sqrt(ar*ar-dz*dz));}const shoulder=Math.max(arch+.045,h+.025+.035*Math.exp(-Math.pow((u-.22)/.12,2))+.075*Math.exp(-Math.pow((u-.79)/.12,2))),dome=.025*Math.exp(-Math.pow((u-.80)/.14,2));
  rings.push([[-w*.70,.14,z],[-w*.96,arch,z],[-w,Math.max(arch,shoulder*.71),z],[-w*.995,shoulder-.06,z],[-w*.94,shoulder-.014,z],[-w*.78,shoulder,z],[-w*.48,h+.018,z],[0,h+dome,z],[w*.48,h+.018,z],[w*.78,shoulder,z],[w*.94,shoulder-.014,z],[w*.995,shoulder-.06,z],[w,Math.max(arch,shoulder*.71),z],[w*.96,arch,z],[w*.70,.14,z],[0,.14,z]]);
 }loft(m,rings);const amgBody=m.parts[0];for(const p of amgBody.v){const u=p[2]/L+.5,recess=.095*Math.pow(Math.abs(p[0])/hw,4);if(u<.06)p[2]+=recess*(.06-u)/.06;else if(u>.94)p[2]-=recess*(u-.94)/.06;}for(const f of amgBody.faces)f.normal=norm(cross(sub(amgBody.v[f.i[1]],amgBody.v[f.i[0]]),sub(amgBody.v[f.i[2]],amgBody.v[f.i[0]])));
 const roofHeight=[[.145,.875],[.22,1.035],[.30,1.225],[.38,1.335],[.445,1.354],[.51,1.32],[.57,1.22],[.63,1.025],[.68,.82]],canopy=[],glassSteps=detail===0?20:44;
 for(let j=0;j<=glassSteps;j++){const u=mix(.145,.68,j/glassSteps),z=(u-.5)*L,base=deck(u)-.012,h=Math.max(base+.008,curvedProfile(roofHeight,u)),w=width(u)*curvedProfile([[.145,.84],[.38,.65],[.51,.65],[.68,.84]],u),rim=Math.max(base+.003,h-.08);canopy.push([[-width(u)*.885,base,z],[-w,rim,z],[-w*.85,h-.029,z],[-w*.50,h-.005,z],[0,h,z],[w*.50,h-.005,z],[w*.85,h-.029,z],[w,rim,z],[width(u)*.885,base,z],[0,base,z]]);
 }loft(m,canopy,'glass');const cab=m.parts[1];for(const f of cab.faces){const p=f.i.reduce((a,i)=>add(a,cab.v[i]),[0,0,0]).map(v=>v/f.i.length),u=p[2]/L+.5,section=f.i[0]%10;if(f.normal[1]<-.1||u<.161||u>.668||u<.30&&Math.abs(f.normal[0])>.50||u>.34&&u<.525&&section>=1&&section<=6)f.material='paint';}
 for(const side of [-1,1]){
  const x=side*hw;for(const u of [.305,.43,.666]){const h=curvedProfile(roofHeight,u),w=width(u)*curvedProfile([[.145,.84],[.38,.65],[.51,.65],[.68,.84]],u);beam(m,[side*width(u)*.885,deck(u)-.012,(u-.5)*L],[side*w,Math.max(deck(u),h-.08),(u-.5)*L],u===.43?.014:.025,u===.43?'trim':'paint');}
  surfaceLine(m,[[x,.845,-L*.10],[x,.30,-L*.10],[x,.25,L*.19],[x,.82,L*.20]],.005,'seam',undefined,0);surfaceLine(m,[[x,.49,-L*.14],[x,.43,L*.13],[x,.52,L*.22]],.005,'paint',m.paint,0);
  surfacePatch(m,[[x,.77,-L*.055],[x,.795,-L*.055],[x,.795,L*.005],[x,.77,L*.005]],'seam',undefined,0);surfacePatch(m,[[x,.776,-L*.051],[x,.790,-L*.051],[x,.790,0],[x,.776,0]],'metal','#525b60',0,.0025);
  // Slender extractor behind the front wheel and a continuous carbon sill.
  surfacePatch(m,[[x,.68,L*.20],[x,.71,L*.22],[x,.45,L*.19],[x,.39,L*.17]],'trim',undefined,0);for(let j=0;j<3;j++)surfaceLine(m,[[x,.46+j*.054,L*.185],[x,.50+j*.054,L*.199]],.009,'metal','#48545e',0);box(m,side*hw*.93,.12,0,.065,.065,L*.67,'trim');
  // Overall mirror width is 2.100 m; it is not body width plus two full housings.
  const mz=L*.155,mirrorStart=m.parts.length;beam(m,[side*.74,.88,mz-.025],[side*.945,1.00,mz],.026,'trim');ovalSolid(m,[side*.95,1.025,mz],[.10,.058,.093]);box(m,side*.95,1.007,mz-.093,.135,.048,.007,'glass');for(const p of m.parts.slice(mirrorStart))p.component='mirror';
  surfacePatch(m,[[x,.38,-L*.43],[x,.402,-L*.43],[x,.402,-L*.35],[x,.38,-L*.35]],'tail',undefined,0);surfacePatch(m,[[x,.36,L*.40],[x,.385,L*.40],[x,.385,L*.46],[x,.36,L*.46]],'head','#cab77a',0);
  const cap=[];for(let j=0;j<24;j++){const a=j/24*PI*2;cap.push([x,.805+Math.cos(a)*.045,-L*.28+Math.sin(a)*.045]);}surfaceLine(m,[...cap,cap[0]],.004,'seam',undefined,0);
  if(ed){
   surfacePatch(m,[[x,.18,-L*.18],[x,.25,-L*.18],[x,.48,L*.43],[x,.39,L*.43]],'accent',ed.accent,0,.0012);
   for(let j=0;j<22;j++){const y=.255+j*.015;surfacePatch(m,[[x,y,-L*.18],[x,y+.006,-L*.18],[x,y+.259,L*.45],[x,y+.253,L*.45]],'accent',ed.accent,0,.0012);}
   meshLabel(m,'AMG',[x,.215,L*.11],[0,0,side],[0,1,0],.06,.035,'#1b2228',.003,0,.0035);
  }
 }
 // 21-inch split-spoke wheels, ceramic discs and reference-specific orange rim rings.
 for(const side of [-1,1])for(const [i,u]of c.ax.entries()){
  const first=m.parts.length,R=i?.3552:.3582,tireW=i?.295:.305,track=i?1.683:1.686,z=(u-.5)*L,wx=side*track*.5,out=wx+side*tireW*.5,n=detail===0?24:40;
  const rim=.2667,disc=i?.20955:.18034;roadTire(m,wx,R,z,R,tireW,rim,detail);ringX(m,out-side*.06,R,z,rim*.94,rim+.003,.085,'wheel','#222a31',n);ringX(m,out-side*.008,R,z,rim-.004,rim+.005,.008,'metal',ed?ed.accent:'#8a969f',n);cylinder(m,out-side*.06,R,z,disc,.012,'brake','#686c68',n);box(m,out-side*.043,R-disc*.65,z-disc*.75,.025,disc*1.3,.055,'paint','#50594e');
  const xx=out-side*.01;for(let j=0;j<10;j++){const a=j/10*PI*2,root=[xx,R+Math.cos(a)*R*.12,z+Math.sin(a)*R*.12],fork=[xx,R+Math.cos(a)*R*.40,z+Math.sin(a)*R*.40];beam(m,root,fork,.012,'wheel','#303a43');for(const da of [-.045,.045])beam(m,fork,[xx,R+Math.cos(a+da)*(rim+.001),z+Math.sin(a+da)*(rim+.001)],.009,'wheel','#3d4852');}
  cylinder(m,xx,R,z,R*.13,.012,'metal','#737d85',24);const cx=xx+side*.008;for(let j=0;j<3;j++){const a=j/3*PI*2;beam(m,[cx,R,z],[cx,R+Math.cos(a)*R*.095,z+Math.sin(a)*R*.095],.004,'metal','#c7cbd0');}
  if(detail>1)for(let j=0;j<36;j++){const a=j/36*PI*2;beam(m,[wx-tireW*.34,R+Math.cos(a)*R*1.001,z+Math.sin(a)*R*1.001],[wx+tireW*.34,R+Math.cos(a+.024)*R*1.001,z+Math.sin(a+.024)*R*1.001],.003,'rubber','#242b30');}for(const part of m.parts.slice(first))part.component='wheel';
 }
 const rear=-L*.5,front=L*.5,fore=(p,mat,color,offset=.0015)=>surfacePatch(m,p.map(([x,y])=>[x,y,front+.01]),mat,color,2,offset),back=(p,mat,color,offset=.0015)=>surfacePatch(m,p.map(([x,y])=>[x,y,rear-.01]),mat,color,2,offset);
 if(ed)for(let j=0;j<20;j++)fore([[-.97,.58+j*.012],[.97,.58+j*.012],[.97,.586+j*.012],[-.97,.586+j*.012]],'accent',ed.accent,.0012);
 const grille=[];for(let j=0;j<64;j++){const a=j/64*PI*2;grille.push([Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),.75)*.67,.49+Math.sign(Math.sin(a))*Math.pow(Math.abs(Math.sin(a)),.85)*.205]);}fore(grille,'grille');
 for(let j=-8;j<=8;j++){const x=j*.071,max=.49+.197*Math.sqrt(Math.max(0,1-Math.pow(x/.68,2))),min=.49-.197*Math.sqrt(Math.max(0,1-Math.pow(x/.68,2)));surfaceLine(m,[[x,min,front+.01],[x,max,front+.01]],.012,'metal','#929ea6',2,.003);}
 const star=[];for(let j=0;j<=48;j++){const a=j/48*PI*2;star.push([Math.cos(a)*.164,.49+Math.sin(a)*.164,front+.01]);}surfaceLine(m,star,.012,'metal','#c2c9cd',2,.004);for(let j=0;j<3;j++){const a=PI/2+j/3*PI*2;surfaceLine(m,[[0,.49,front+.01],[Math.cos(a)*.155,.49+Math.sin(a)*.155,front+.01]],.014,'metal','#d4d8d7',2,.0045);}
 for(const side of [-1,1]){fore([[side*.71,.18],[side*.90,.23],[side*.88,.43],[side*.72,.39]],'grille');for(let j=0;j<3;j++)surfaceLine(m,[[side*.73,.21+j*.060,front+.01],[side*.86,.24+j*.060,front+.01]],.016,'trim',undefined,2);surfaceLine(m,[[side*.71,.18,front+.01],[side*.91,.16,front+.01],[side*.93,.22,front+.01]],.025,'accent',ed?.accent||'#28323b',2,.003);}
 // Rounded teardrop housings and two individual optical elements, not thin generic bars.
 for(const side of [-1,1]){const lamp=[[side*.48,1,L*.425],[side*.65,1,L*.465],[side*.83,1,L*.41],[side*.86,1,L*.35],[side*.77,1,L*.335],[side*.61,1,L*.37]];surfacePatch(m,lamp,'glass',undefined,1,.003);surfaceLine(m,[lamp[0],lamp[1],lamp[2],lamp[3]],.014,'head',undefined,1,.006);
  for(const [x,z]of [[.65,.41],[.77,.375]]){const lens=[];for(let j=0;j<20;j++){const a=j/20*PI*2;lens.push([side*(x+Math.cos(a)*.035),1,L*z+Math.sin(a)*.045]);}surfacePatch(m,lens,'metal','#66838d',1,.004);}
  surfaceLine(m,[[side*.31,1,L*.18],[side*.42,1,L*.33],[side*.35,1,L*.465]],.005,'seam');
 }
 // Continuous rear trim links two clusters of three rounded red LED elements.
 back([[-.88,.755],[-.84,.815],[.84,.815],[.88,.755]],'glass');for(const side of [-1,1])for(let j=0;j<3;j++){const cx=side*(.48+j*.145),p=[];for(let k=0;k<24;k++){const a=k/24*PI*2;p.push([cx+Math.cos(a)*.064,.783+Math.sin(a)*.018]);}back(p,'tail',undefined,.004);}
 back([[-.34,.40],[-.42,.48],[-.33,.56],[.33,.56],[.42,.48],[.34,.40]],'trim');box(m,0,.418,rear-.017,.34,.12,.01,'plate');box(m,-.157,.423,rear-.024,.025,.11,.006,'accent','#285b99');
 meshLabel(m,'GT 63 PRO',[.59,.851,rear-.01],[1,0,0],[0,1,0],.020,.018,'#2a343c',.0014,2);meshLabel(m,'AMG',[-.57,.851,rear-.01],[1,0,0],[0,1,0],.032,.022,'#2a343c',.0016,2);
 const badge=[];for(let j=0;j<=32;j++){const a=j/32*PI*2;badge.push([Math.cos(a)*.040,.851+Math.sin(a)*.040,rear-.01]);}surfaceLine(m,badge,.004,'metal','#9fadb4',2);for(let j=0;j<3;j++){const a=PI/2+j/3*PI*2;surfaceLine(m,[[0,.851,rear-.01],[Math.cos(a)*.038,.851+Math.sin(a)*.038,rear-.01]],.004,'metal','#9fadb4',2);}
 back([[-.90,.12],[-.88,.32],[-.48,.35],[0,.30],[.48,.35],[.88,.32],[.90,.12]],'trim');for(const side of [-1,1])back([[side*.57,.36],[side*.80,.37],[side*.81,.395],[side*.62,.39]],'tail','#8f2935');
 for(const x of [-.81,-.67,.67,.81]){const n=24,v=[],pts=[];for(let j=0;j<n;j++){const a=j/n*PI*2;pts.push([Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),.4)*.055,Math.sign(Math.sin(a))*Math.pow(Math.abs(Math.sin(a)),.4)*.043]);}for(const z of [rear+.075,rear-.068])for(const s of [1,.75])for(const [xx,yy]of pts)v.push([x+xx*s,.227+yy*s,z]);const f=[];for(let j=0;j<n;j++){const k=(j+1)%n;f.push([j,k,2*n+k,2*n+j],[n+j,3*n+j,3*n+k,n+k],[j,n+j,n+k,k],[2*n+j,2*n+k,3*n+k,3*n+j]);}solid(m,v,f,'metal','#a2adb4',false);box(m,x,.189,rear-.005,.10,.076,.009,'grille');}
 for(const x of [-.44,-.22,0,.22,.44])panel(m,[[x,.13,rear-.04],[x,.14,rear+.32],[x,.29,rear+.32],[x,.27,rear-.04]],.015,'trim');
 // Fixed PRO aerofoil roots enter the painted deck; no driver-following parts.
 for(const x of [-.49,.49])panel(m,[[x,.87,-L*.38],[x,1.105,-L*.435],[x,1.105,-L*.455],[x,.87,-L*.42]],.025,'trim');const wing=[];for(const [z,y,w]of [[-L*.47,1.13,1.65],[-L*.435,1.12,1.76],[-L*.40,1.09,1.65]])wing.push([[-w/2,y-.023,z],[-w/2,y,z],[w/2,y,z],[w/2,y-.023,z]]);loft(m,wing,'trim');box(m,0,.098,L*.468,hw*1.93,.028,.20,'trim');
 surfaceLine(m,[[-.32,1,L*.17],[.04,1,L*.105]],.013,'trim',undefined,1);surfaceLine(m,[[.24,1,L*.17],[.52,1,L*.13]],.012,'trim',undefined,1);
 mountSurfaces(m);m.bounds={min:[-1.055,0,rear-.08],max:[1.055,c.h,front+.035]};return m;
}
// C8-specific mid-engine architecture: forward cockpit, short pointed bonnet,
// full rear engine deck, concave shoulder intake and separate raised rear quarters.
// The C8.R has its own wider/lower profiles, floor, slick wheels and aero geometry.
function buildC8(paint,ed,detail){
 const race=!!ed,c=C.corvette,L=c.l,hw=race?1.025:c.w/2,H=race?1.16:c.h,axles=c.ax,m={id:'corvette',variantId:race?'c8r':'corvette',name:race?'Chevrolet Corvette C8.R':c.name,l:L,w:hw*2,h:race?1.24:H,paint:ed?.base||paint,edition:ed,cabin:race?'c8r':'corvette',parts:[]},clear=race?.075:.13;
 const width=u=>hw*curvedProfile(race?[[0,.89],[.04,.96],[.20,1],[.29,.99],[.40,.91],[.53,.875],[.68,.94],[.79,1],[.89,.98],[.97,.86],[1,.74]]:[[0,.88],[.035,.95],[.20,1],[.30,.985],[.42,.89],[.54,.88],[.68,.94],[.79,1],[.88,.97],[.97,.84],[1,.73]],u),deck=u=>curvedProfile([[0,race?.77:.81],[.12,race?.81:.85],[.23,.84],[.34,.77],[.48,.72],[.62,.715],[.75,.66],[.87,.565],[1,race?.43:.47]],u),steps=detail===0?30:detail===1?60:112,rings=[];
 for(let j=0;j<=steps;j++){const u=j/steps,z=(u-.5)*L,w=width(u),centre=deck(u),frontArch=race?.332:.3271,rearArch=race?.342:.3455;let opening=clear;
  for(const [i,ax]of axles.entries()){const R=i?frontArch:rearArch,ar=R*1.09,dz=(u-ax)*L;if(Math.abs(dz)<ar)opening=Math.max(opening,R+Math.sqrt(ar*ar-dz*dz));}
  const shoulder=Math.max(opening+.045,centre+.018+.035*Math.exp(-Math.pow((u-.20)/.13,2))+.13*Math.exp(-Math.pow((u-.79)/.12,2))),sculpt=.035*Math.exp(-Math.pow((u-.47)/.16,2));
  rings.push([[-w*.69,clear,z],[-w*.96,opening,z],[-w*.985,Math.max(opening,shoulder*.67),z],[-w+sculpt,Math.max(opening,shoulder*.77),z],[-w*.99,shoulder-.022,z],[-w*.82,shoulder,z],[-w*.52,centre+.018,z],[0,centre,z],[w*.52,centre+.018,z],[w*.82,shoulder,z],[w*.99,shoulder-.022,z],[w-sculpt,Math.max(opening,shoulder*.77),z],[w*.985,Math.max(opening,shoulder*.67),z],[w*.96,opening,z],[w*.69,clear,z],[0,clear,z]]);
 }loft(m,rings);const body=m.parts[0];
 // The Corvette's centre nose projects ahead of crisp swept corners. Its
 // rear shoulders sweep forward around a recessed plate and separate vents.
 const frontDepth=(x,y)=>.335*Math.pow(Math.abs(x)/hw,1.05)+.045*clamp((.34-y)/.22,0,1)+roundedRecess(x,y,.63,.26,.42,.19,.018,.075)+roundedRecess(x,y,-.63,.26,.42,.19,.018,.075)+roundedRecess(x,y,0,.21,.57,.12,.010,.055);
 const rearDepth=(x,y)=>.255*Math.pow(Math.abs(x)/hw,2)+.070*clamp((.31-y)/.22,0,1)+roundedRecess(x,y,0,.50,.70,.22,.035,.070)+roundedRecess(x,y,.72,.42,.26,.19,.022,.080)+roundedRecess(x,y,-.72,.42,.26,.19,.022,.080);
 sculptFascias(body,L,frontDepth,rearDepth,detail);const rearSkin=fasciaSampler(body,-1);
 const roofHeight=[[.30,.79],[.35,H-.15],[.42,H-.025],[.49,H],[.58,H-.012],[.63,H-.09],[.70,.88],[.745,.708]],canopy=[],glassSteps=detail===0?20:44;
 for(let j=0;j<=glassSteps;j++){const u=mix(.30,.745,j/glassSteps),z=(u-.5)*L,base=deck(u)-.012,h=Math.max(base+.008,curvedProfile(roofHeight,u)),w=width(u)*curvedProfile([[.30,.72],[.42,.635],[.58,.64],[.745,.86]],u),rim=Math.max(base+.003,h-.085);
  canopy.push([[-width(u)*.86,base,z],[-w,rim,z],[-w*.85,h-.028,z],[-w*.5,h-.006,z],[0,h,z],[w*.5,h-.006,z],[w*.85,h-.028,z],[w,rim,z],[width(u)*.86,base,z],[0,base,z]]);
 }loft(m,canopy,'glass');const cab=m.parts[1];for(const f of cab.faces){const p=f.i.reduce((a,i)=>add(a,cab.v[i]),[0,0,0]).map(v=>v/f.i.length),u=p[2]/L+.5,section=f.i[0]%10;if(f.normal[1]<-.1||u<.315||u>.732||u<.405&&Math.abs(f.normal[0])>.5||u>.42&&u<.596&&section>=1&&section<=6)f.material='paint';}
 if(race){
  // Clipped paint boundaries stay clean across the newly curved fascia. A
  // centroid-coloured triangle strip produced a saw-tooth grey/yellow edge.
  surfacePatch(m,[[-.44,.12,-L*.5],[-.44,.84,-L*.5],[.44,.84,-L*.5],[.44,.12,-L*.5]],'accent',ed.accent,2,.001);
  surfacePatch(m,[[-.44,1,-L*.48],[-.44,1,-L*.28],[.44,1,-L*.28],[.44,1,-L*.48]],'accent',ed.accent,1,.001);
  surfacePatch(m,[[-.37,.35,L*.5],[-.37,.52,L*.5],[.37,.52,L*.5],[.37,.35,L*.5]],'accent',ed.accent,2,.001);
  for(const side of [-1,1])surfacePatch(m,[[side*hw,.13,-L*.35],[side*hw,.29,-L*.35],[side*hw,.29,L*.35],[side*hw,.13,L*.35]],'accent',ed.accent,0,.001);
 }
 box(m,0,clear-.025,.05,hw*1.75,.035,L*.88,'trim');
 for(const side of [-1,1]){
  for(const u of [.405,.58,.731]){const h=curvedProfile(roofHeight,u),w=width(u)*curvedProfile([[.30,.72],[.42,.635],[.58,.64],[.745,.86]],u);beam(m,[side*width(u)*.86,deck(u)-.012,(u-.5)*L],[side*w,Math.max(deck(u),h-.085),(u-.5)*L],u===.58?.014:.025,u===.58?'trim':'paint');}
  const x=side*hw;
  // The intake's high edge stays below the glass; its lower lip follows the sill.
  surfacePatch(m,[[x,.32,-L*.17],[x,.44,-L*.095],[x,.70,-L*.17],[x,.77,-L*.32],[x,.72,-L*.19]],'trim',undefined,0,.0015);
  surfaceLine(m,[[x,.77,-L*.32],[x,.72,-L*.19],[x,.44,-L*.095],[x,.32,-L*.17]],race?.026:.020,'metal',race?'#414a52':'#39434b',0);
  surfaceLine(m,[[x,.72,-L*.10],[x,.30,-L*.10],[x,.21,L*.19],[x,.715,L*.20]],.005,'seam',undefined,0);
  surfaceLine(m,[[x,.29,-L*.08],[x,.25,L*.10],[x,.49,L*.18]],.009,'paint',m.paint,0);box(m,side*hw*.94,clear-.012,.03,.07,.055,L*.66,'trim');
  const mirrorZ=L*.205,mirrorStart=m.parts.length;beam(m,[side*hw*.70,.80,mirrorZ-.035],[side*(hw-.02),.855,mirrorZ],.021,'trim');ovalSolid(m,[side*(hw-.02),.882,mirrorZ],[.12,.052,.094]);if(race)for(const f of m.parts[m.parts.length-1].faces)f.color='#b52d35';box(m,side*(hw-.02),.868,mirrorZ-.094,.175,.043,.007,'glass');for(const p of m.parts.slice(mirrorStart))p.component='mirror';
  surfacePatch(m,[[x,.37,-L*.43],[x,.395,-L*.43],[x,.395,-L*.36],[x,.37,-L*.36]],'tail',undefined,0);surfacePatch(m,[[x,.35,L*.40],[x,.38,L*.40],[x,.38,L*.45],[x,.35,L*.45]],'head','#c9aa5c',0);
  // Recessed release at the trailing side-glass corner and flush circular fuel cap.
  surfacePatch(m,[[x,.775,-L*.07],[x,.81,-L*.07],[x,.81,-L*.025],[x,.775,-L*.025]],'trim',undefined,0);const cap=[];for(let j=0;j<28;j++){const a=j/28*PI*2;cap.push([x,.75+Math.cos(a)*.045,-L*.29+Math.sin(a)*.045]);}surfaceLine(m,[...cap,cap[0]],.004,'seam',undefined,0);
 }
 // Different diameter road tyres and open five-Y wheels; racing uses slicks and centre locks.
 for(const side of [-1,1])for(const [i,u]of axles.entries()){
  const first=m.parts.length,R=race?(i?.332:.342):(i?.3271:.3455),tireW=race?(i?.31:.335):(i?.245:.305),track=race?(i?1.71:1.69):(i?1.648:1.586),z=(u-.5)*L,wx=side*track*.5,out=wx+side*tireW*.5,n=detail===0?24:40;
  const rim=race?.2286:i?.2413:.254,disc=race?rim*.84:i?.1725:.175;roadTire(m,wx,R,z,R,tireW,rim,detail);ringX(m,out-side*.06,R,z,rim*.94,rim+.003,.085,'wheel',race?'#262c34':'#3a424a',n);ringX(m,out-side*.008,R,z,rim-.004,rim+.005,.008,'metal',race?'#636b70':'#a7afb5',n);cylinder(m,out-side*.06,R,z,disc,.012,'brake','#626a70',n);box(m,out-side*.043,R-disc*.65,z-disc*.75,.026,disc*1.3,.055,'paint',race?'#777e83':'#b42832');
  const xx=out-side*.02,spokes=race?10:5;for(let j=0;j<spokes;j++){const a=j/spokes*PI*2,fork=[xx,R+Math.cos(a)*R*.43,z+Math.sin(a)*R*.43];beam(m,[xx,R+Math.cos(a)*R*.13,z+Math.sin(a)*R*.13],fork,race?.012:.021,'wheel',race?'#343b43':'#4a535c');for(const da of race?[-.035,.035]:[-.115,.115])beam(m,fork,[xx,R+Math.cos(a+da)*(rim+.001),z+Math.sin(a+da)*(rim+.001)],race?.009:.015,'wheel',race?'#39424b':'#66717b');}
  cylinder(m,xx,R,z,R*.13,.014,race?'metal':'wheel',race?'#8c969d':'#8c959b',24);if(!race&&detail>0)for(let j=0;j<5;j++){const a=j/5*PI*2;cylinder(m,xx+side*.008,R+Math.cos(a)*R*.085,z+Math.sin(a)*R*.085,.008,.005,'metal','#c0c5c7',12);}
  if(detail>1&&!race)for(let j=0;j<36;j++){const a=j/36*PI*2;beam(m,[wx-tireW*.34,R+Math.cos(a)*R*1.001,z+Math.sin(a)*R*1.001],[wx+tireW*.34,R+Math.cos(a+.024)*R*1.001,z+Math.sin(a+.024)*R*1.001],.003,'rubber','#252b30');}for(const part of m.parts.slice(first))part.component='wheel';
 }
 // Long narrow swept headlights, with a continuous DRL on their outer boundary.
 for(const side of [-1,1]){
  const lens=[[side*.36,1,L*.475],[side*.70,1,L*.43],[side*.86,1,L*.34],[side*.74,1,L*.365],[side*.53,1,L*.43]];surfacePatch(m,lens,'glass',undefined,1,.0015);
  surfaceLine(m,[lens[0],lens[1],lens[2]],.016,'head',race?'#fff1bb':undefined,1);
  for(let j=0;j<3;j++)surfacePatch(m,[[side*(.60+j*.055),1,L*(.414-j*.018)],[side*(.625+j*.055),1,L*(.412-j*.018)],[side*(.642+j*.055),1,L*(.393-j*.018)],[side*(.617+j*.055),1,L*(.395-j*.018)]],'metal',race?'#8d8a74':'#517080',1,.0025);
  surfaceLine(m,[[side*.16,1,L*.48],[side*.35,1,L*.37],[side*.43,1,L*.26]],.005,'seam');
 }
 const rear=-L*.5,front=L*.5,back=(p,mat,color,offset=.001)=>surfacePatch(m,p.map(([x,y])=>[x,y,rear-.01]),mat,color,2,offset),fore=(p,mat,color,offset=.001)=>surfacePatch(m,p.map(([x,y])=>[x,y,front+.01]),mat,color,2,offset);
 // Raised central nose and two sweeping openings leave a painted body-colour V.
 fore([[-.86,.155],[-.80,.35],[-.37,.37],[0,.31],[.37,.37],[.80,.35],[.86,.155]],'grille');
 fore([[-.34,.34],[0,.285],[.34,.34],[.39,.43],[0,.355],[-.39,.43]],'paint',m.paint,.002);
 for(const side of [-1,1])for(let j=0;j<4;j++)surfaceLine(m,[[side*.53,.18+j*.038,front+.01],[side*.78,.18+j*.038,front+.01]],.009,'metal','#34434a',2);
 surfacePatch(m,[[-.045,1,L*.445],[0,1,L*.429],[.045,1,L*.445],[.02,1,L*.413],[0,1,L*.426],[-.02,1,L*.413]],'metal','#bcc2c4',1,.002);
 // Engine-window panel and surrounding vents follow the separate mid-engine deck.
 const engineWindow=[[-.46,1,-L*.175],[-.39,1,-L*.34],[0,1,-L*.39],[.39,1,-L*.34],[.46,1,-L*.175],[0,1,-L*.20]];surfacePatch(m,engineWindow,'glass',undefined,1,.0015);
 if(!race){for(const side of [-1,1]){
   surfacePatch(m,[[side*.17,1,-L*.215],[side*.31,1,-L*.235],[side*.28,1,-L*.325],[side*.15,1,-L*.325]],'accent','#91333b',1,.0025);
   for(let j=0;j<8;j++)surfaceLine(m,[[side*.40,1,-L*(.205+j*.016)],[side*.51,1,-L*(.205+j*.016)]],.018,'grille',undefined,1);
  }surfacePatch(m,[[-.10,1,-L*.21],[-.12,1,-L*.335],[.12,1,-L*.335],[.10,1,-L*.21]],'metal','#454f57',1,.0025);}
 else for(const side of [-1,1])for(let j=0;j<8;j++)surfaceLine(m,[[side*.28,1,-L*(.225+j*.016)],[side*.52,1,-L*(.225+j*.016)]],.025,'grille',undefined,1);
 // Four independent angular rear lamp housings and the inset licence recess.
 for(const side of [-1,1])for(let j=0;j<2;j++){
  const x=side*(.50+j*.255),pts=[[-.11,.078],[.12,.068],[.13,.005],[.07,-.080],[-.10,-.042]].map(([dx,dy])=>[x+side*dx,.68+dy]);back(pts,'glass',undefined,.0015);
  const path=[pts[0],pts[4],pts[3],pts[2]];surfaceLine(m,path.map(([xx,y])=>[xx,y,rear-.01]),.021,'tail',undefined,2);
 }
 back([[-.33,.42],[-.41,.56],[-.34,.61],[.34,.61],[.41,.56],[.33,.42]],'trim');
 for(const side of [-1,1]){back([[side*.53,.34],[side*.85,.34],[side*.84,.515],[side*.62,.53]],'grille');if(detail>0)for(let j=0;j<4;j++)surfaceLine(m,[[side*.61,.365+j*.037,rear-.01],[side*.82,.365+j*.037,rear-.01]],.008,'metal','#3c454d',2);}
 meshLabel(m,'CORVETTE',[0,.756,rear-.01],[1,0,0],[0,1,0],.043,.024,'#303841',.002,2);
 back([[-.87,.11],[-.91,.285],[-.79,.32],[-.43,.28],[0,.30],[.43,.28],[.79,.32],[.91,.285],[.87,.11]],'trim');
 // Exhausts are closed annular ducts, not open-ended rectangular wall meshes.
 function exhaust(x,y,round=false){const n=round?32:24,w=round?.12:.11,h=round?.12:.08,v=[],pts=[],root=rearSkin(x,y);for(let j=0;j<n;j++){const a=j/n*PI*2;pts.push([Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),round?1:.35)*w*.5,Math.sign(Math.sin(a))*Math.pow(Math.abs(Math.sin(a)),round?1:.35)*h*.5]);}for(const z of [root+.030,root-.065])for(const s of [1,.75])for(const [xx,yy]of pts)v.push([x+xx*s,y+yy*s,z]);const f=[];for(let j=0;j<n;j++){const k=(j+1)%n;f.push([j,k,2*n+k,2*n+j],[n+j,3*n+j,3*n+k,n+k],[j,n+j,n+k,k],[2*n+j,2*n+k,3*n+k,3*n+j]);}solid(m,v,f,'metal','#a0a9b0',false);box(m,x,y-h*.46,root-.003,w*.9,h*.92,.009,'grille');}
 if(!race){panel(m,[[-.155,.44],[.155,.44],[.155,.575],[-.155,.575]].map(([x,y])=>[x,y,rearSkin(x,y)-.008]),.008,'plate');for(const x of [-.78,-.65,.65,.78])exhaust(x,.202);}
 else{exhaust(-.23,.225,true);exhaust(.23,.225,true);panel(m,[[-.0375,.43],[.0375,.43],[.0375,.49],[-.0375,.49]].map(([x,y])=>[x,y,rearSkin(x,y)-.008]),.01,'tail');meshLabel(m,'3',[.24,.43,rear-.015],[1,0,0],[0,1,0],.13,.12,'#e5e7e6',.009,2);}
 for(const x of [-.63,-.32,0,.32,.63])panel(m,[[x,clear-.025,rear-.045],[x,clear-.020,rear+.46],[x,.27,rear+.46],[x,.25,rear-.045]],race?.02:.015,'trim');
 if(race){
  // Separate tall wing, floor and dive planes distinguish the race chassis.
  box(m,0,.045,L*.475,hw*1.97,.026,.28,'trim');for(const side of [-1,1]){for(const x of [side*.45,side*.66])panel(m,[[x,.76,-L*.37],[x,1.20,-L*.43],[x,1.20,-L*.455],[x,.76,-L*.42]],.025,'trim');panel(m,[[side*.99,1.145,-L*.48],[side*.99,1.24,-L*.48],[side*.99,1.22,-L*.385],[side*.99,1.145,-L*.385]],.022,'accent');for(let j=0;j<2;j++)panel(m,[[side*.92,.17+j*.08,L*.43],[side*1.025,.18+j*.08,L*.46],[side*1.00,.22+j*.08,L*.35]],.016,'trim');}box(m,0,1.18,-L*.435,2.00,.035,.38,'trim');
  for(const side of [-1,1]){
   const x=side*hw;surfacePatch(m,[[x,.27,-L*.16],[x,.30,L*.14],[x,.39,L*.14],[x,.34,-L*.16]],'accent','#d5d9d9',0,.002);meshLabel(m,'C8.R',[x,.28,L*.07],[0,0,side],[0,1,0],.070,.065,'#e8e9e6',.004,0);
   surfacePatch(m,[[x,.40,-.10],[x,.70,-.10],[x,.70,.34],[x,.40,.34]],'accent','#eeeae4',0,.002);surfacePatch(m,[[x,.42,-.08],[x,.65,-.08],[x,.65,.32],[x,.42,.32]],'accent','#bc2e36',0,.003);meshLabel(m,'3',[x,.44,.13],[0,0,side],[0,1,0],.14,.18,'#f7f7ee',.013,0);
   // Flag stripes, category plaque and small sponsor marks from the supplied livery.
   surfacePatch(m,[[x,.705,-.07],[x,.76,-.07],[x,.76,.31],[x,.705,.31]],'accent','#18242e',0,.002);meshLabel(m,'GTLM',[x,.72,.12],[0,0,side],[0,1,0],.035,.026,'#e5e7e4',.0015,0);
   for(let j=0;j<7;j++)surfacePatch(m,[[x,.655+j*.010,.37],[x,.660+j*.010,.37],[x,.660+j*.010,.51],[x,.655+j*.010,.51]],'accent','#a7303c',0,.0025);surfacePatch(m,[[x,.685,.37],[x,.72,.37],[x,.72,.43],[x,.685,.43]],'accent','#2c4275',0,.003);
   meshLabel(m,'MOBIL 1',[x,.78,-L*.28],[0,0,side],[0,1,0],.035,.033,'#223c67',.002,0);
  }
  surfacePatch(m,[[-.34,1,L*.26],[-.50,1,L*.37],[-.26,1,L*.46],[.26,1,L*.46],[.50,1,L*.37],[.34,1,L*.26]],'accent',ed.accent,1,.0015);surfacePatch(m,[[-.31,1,-L*.02],[-.31,1,L*.085],[.31,1,L*.085],[.31,1,-L*.02]],'accent',ed.accent,1,.0015);
  meshLabel(m,'3',[0,1,L*.33],[1,0,0],[0,0,-1],.17,.23,'#e0c91a',.015,1);
  for(const x of [-.21,.21]){surfacePatch(m,[[x-.05,1,L*.27],[x-.08,1,L*.37],[x+.08,1,L*.37],[x+.05,1,L*.27]],'grille',undefined,1,.0025);for(let j=0;j<5;j++)surfaceLine(m,[[x-.05,1,L*(.28+j*.018)],[x+.05,1,L*(.28+j*.018)]],.012,'trim',undefined,1);}
 }else{
  // Short Z51 spoiler is physically supported by the rear deck, not suspended.
  for(const x of [-.60,0,.60])box(m,x,.80,-L*.43,.04,.12,.09,'paint');const wing=[];for(const [z,y,w]of [[-L*.47,.96,1.67],[-L*.435,.94,1.73],[-L*.40,.91,1.60]])wing.push([[-w/2,y-.026,z],[-w/2,y,z],[w/2,y,z],[w/2,y-.026,z]]);loft(m,wing);
 }
 const wz=L*.23;surfaceLine(m,[[-.34,1,wz],[.05,1,wz-.07]],.013,'trim',undefined,1);surfaceLine(m,[[.27,1,wz],[.55,1,wz-.045]],.012,'trim',undefined,1);
 mountSurfaces(m);m.bounds={min:[-hw-.20,0,rear-.08],max:[hw+.20,m.h,front+.035]};return m;
}
// The S550 Shelby has a long, raised bonnet, short fastback deck, broad shoulders,
// deep double grille and three separate curved rear lamps on each side.
/* ------------------------------ Shelby GT500 (S550) ---------------------------
 * Wheelbase 2720 mm, height 1356 mm, width ~1950 mm; 305/30 R20 + 315/30 R20.
 * Overhangs from the supplied side photo, scaled by wheelbase and tyre size:
 * front 0.86 m, rear 1.00 m (4.58 m overall; Ford's quoted 4.82 m is longer).
 * Long flat hood, tall blunt nose, narrow glasshouse over wide shoulders and
 * a true fastback. Stripes contrast with the paint.                          */
const GT500={
 l:4.58,endRound:.05,endRoundRear:.07,flatFront:true,flatRear:true,
 arches:[{z:1.432,y:.345,r:.392,wall:.62},{z:-1.287,y:.349,r:.398,wall:.62}],
 W:[[-2.29,.905],[-2.24,.94],[-2.14,.96],[-1.95,.962],[-1.6,.975],[-1.29,.976],[-.95,.962],[-.5,.94],[0,.932],[.5,.935],[.95,.945],[1.43,.956],[1.8,.95],[2.02,.94],[2.16,.93],[2.24,.905],[2.29,.865]],
 yb:[[-2.29,.19],[-2.15,.15],[-1.95,.12],[1.95,.12],[2.15,.13],[2.29,.16]],
 ys:[[-2.29,.26],[-2.1,.20],[-1.9,.15],[1.95,.145],[2.15,.17],[2.29,.20]],
 yw:[[-2.29,.62],[-2.0,.64],[-1.29,.62],[-.6,.55],[.3,.52],[1.43,.53],[2.0,.52],[2.29,.48]],
 yc:[[-2.29,.845],[-2.2,.885],[-2,.902],[-1.7,.91],[-1.3,.918],[-1,.92],[-.6,.922],[0,.92],[.6,.915],[.95,.905],[1.3,.885],[1.6,.862],[1.95,.83],[2.2,.79],[2.29,.745]],
 xc:[[-2.29,.80],[-2.15,.86],[-1.9,.86],[-1.29,.895],[-.7,.885],[0,.875],[.7,.875],[1.2,.865],[1.6,.85],[1.95,.81],[2.2,.79],[2.29,.74]],
 x6:[[-2.29,.74],[-2,.70],[-1.6,.76],[-1.25,.76],[-.95,.80],[-.4,.835],[.6,.84],[.85,.80],[1,.66],[1.4,.62],[2,.58],[2.29,.62]],
 y6:[[-2.29,.86],[-2,.935],[-1.6,.975],[-1.25,1.0],[-.95,.97],[-.4,.935],[.6,.928],[.85,.925],[1,.91],[1.4,.905],[1.95,.845],[2.2,.80],[2.29,.755]],
 x7:[[-2.29,.58],[-2,.52],[-1.68,.58],[-1.3,.64],[-1,.70],[-.5,.745],[.5,.745],[.75,.72],[.85,.62],[1,.40],[1.6,.38],[2.29,.44]],
 y7:[[-2.29,.875],[-2,.97],[-1.68,1.02],[-1.3,1.06],[-1,1.01],[-.5,.955],[.5,.93],[.75,.935],[.85,.938],[1,.93],[1.4,.935],[1.95,.865],[2.2,.81],[2.29,.76]],
 x8:[[-2.29,.24],[-2,.38],[-1.68,.44],[-1.3,.48],[-1,.50],[-.6,.525],[0,.535],[.3,.55],[.6,.60],[.8,.65],[.88,.45],[1,.24],[2.29,.24]],
 d8:[[-2.29,.012],[-1.9,.02],[-1.5,.04],[-1,.055],[.75,.055],[.86,.012],[1,.012],[2.29,.012]],
 yTop:[[-2.29,.885],[-2.178,.988],[-2.013,1.047],[-1.683,1.083],[-1.485,1.135],[-1.221,1.209],[-.891,1.297],[-.561,1.349],[-.231,1.356],[-.033,1.341],[.198,1.29],[.495,1.113],[.792,.943],[.957,.95],[1.287,.965],[1.617,.94],[1.947,.89],[2.211,.83],[2.29,.765]]
};
const GT500_WIDE={...GT500,W:GT500.W.map(([z,w])=>[z,w+.045*Math.max(Math.exp(-Math.pow((z-1.432)/.55,2)),Math.exp(-Math.pow((z+1.287)/.6,2)))+.012]),
 xc:GT500.xc.map(([z,x])=>[z,x+.03*Math.max(Math.exp(-Math.pow((z-1.432)/.55,2)),Math.exp(-Math.pow((z+1.287)/.6,2)))])};
// Rear wing: blade on two uprights, optional gurney and end plates.
function rearWing(m,o){
 const st=m.parts.length,{span,z0,z1,y,t,col,plate}=o;
 for(const x of o.posts)panel(m,[[x,o.base(x,z0+.06)-.01,z0+.06],[x,o.base(x,z1-.02)-.01,z1-.02],[x,y-.01,z1-.04],[x,y-.01,z0+.03]],.02,'trim');
 for(const p of m.parts.slice(st))p.faces.forEach(f=>f.color=o.postCol||col);
 const sec=[[z0,y-t*.3,t*.3],[z0+(z1-z0)*.15,y+t*.25,t*.9],[z0+(z1-z0)*.55,y+t*.35,t],[z1,y+t*.55,t*.35]],r=sec.map(([z,yy,th])=>[[-span,yy-th,z],[-span,yy,z],[span,yy,z],[span,yy-th,z]]),p={v:r.flat(),faces:[],closed:true,material:'trim'};
 for(let i=0;i<r.length-1;i++)for(let k=0;k<4;k++)p.faces.push({i:[i*4+k,i*4+(k+1)%4,(i+1)*4+(k+1)%4,(i+1)*4+k],material:'trim',color:col});const e=(r.length-1)*4;p.faces.push({i:[0,1,2,3],material:'trim',color:col},{i:[e,e+1,e+2,e+3],material:'trim',color:col});orientSolid(p);m.parts.push(p);
 if(plate)for(const s of [-1,1]){panel(m,[[s*(span+.008),y-.06,z0-.02],[s*(span+.008),y+.06,z0-.01],[s*(span+.008),y+.08,z1+.02],[s*(span+.008),y-.04,z1+.02]],.012,'trim');m.parts[m.parts.length-1].faces.forEach(f=>f.color=plate);}
 for(const q of m.parts.slice(st))q.component='rearWing';
}
function exhaustTip(m,x,y,z,r,len,detail,col='#a7afb5'){(m.exhausts||(m.exhausts=[])).push([x,y,z-.02,r]);revolve(m,0,0,0,[[0,r],[0,r*.78],[-len,r*.78],[-len,r]],detail===0?10:18,'metal',col);const p=m.parts[m.parts.length-1];for(const v of p.v){const X=v[0];v[0]=x+v[2];v[2]=z+X;v[1]=y+v[1];}orientSolid(p);box(m,x,y-r*.6,z-len*.4,r*1.2,r*1.2,.01,'grille','#06080a');}
const luminance=hex=>{const n=parseInt(hex.slice(1,7),16);return (.299*(n>>16&255)+.587*(n>>8&255)+.114*(n&255))/255;};
function buildGT500(paint,ed,detail){
 const wide=!!ed,S=wide?GT500_WIDE:GT500,L=S.l,half=L/2,zF=1.432,zR=-1.287;
 const m={id:'mustang',variantId:wide?'gt500_carbon':'mustang',name:wide?'Shelby GT500 Carbon Widebody':C.mustang.name,l:L,w:wide?2.04:1.95,h:1.356,paint:wide?ed.base:paint,edition:ed,cabin:'mustang',parts:[]};
 const body=skinBody(m,S,detail),sec=m.section,base=m.paint;
 // --- Sculpted fascias. The S550 nose is a forward-leaning shark face: the hood
 // edge overhangs a deep trapezoid grille, body-colour fangs split it from the
 // corner intakes, and the lamps sit in slim angular slots. The tail tucks under
 // the deck lip into a recessed lamp band, with an open diffuser below.
 const ax=x=>Math.min(Math.abs(x),.80);
 const fGrille=[[-.44,.70],[.44,.70],[.555,.56],[.36,.20],[-.36,.20],[-.555,.56]],fIntake=[[.44,.20],[.86,.20],[.88,.30],[.87,.47],[.59,.47]],fLamp=[[.625,.595],[.83,.61],[.89,.66],[.89,.75],[.555,.74],[.545,.705]];// grille is a hexagon; lamps sit out on the corners
 const rPanel=[[-.86,.60],[.86,.60],[.80,.84],[-.80,.84]],rDiff=[[-.74,.16],[.74,.16],[.92,.32],[.96,.40],[-.96,.40],[-.92,.32]];// black lower valance: runs to the bottom edge and out to the corners
 const st=detail===0?.08:detail===1?.025:.02,polyRecess=(x,y,p,d)=>polyRecessE(x,y,p,d,st);
 // Convex nose: in plan the face rounds back like an arc toward the corners, and in profile
 // it bulges forward at mid-height and rolls back toward the hood lip and the splitter.
 // The openings are cut deep into it.
 const bodyDepth=(X,y)=>{const t=clamp((X-.30)/.60,0,1),v=clamp((y-.44)/.34,-1,1);return .30*(1-Math.sqrt(1-t*t))+.07*v*v;};
 // Headlamp floor is a flat plane (like a real lens) set behind the curved corner, so it
 // stays flat at any mesh resolution: least-squares plane through the outline's depths,
 // pushed back until it clears the body by at least 4 cm everywhere inside the lamp.
 const lampPlane=(()=>{const pts=fLamp.map(([x,y])=>[x,y,bodyDepth(x,y)]),n=pts.length;let sx=0,sy=0,sz=0,sxx=0,syy=0,sxy=0,sxz=0,syz=0;
  for(const [x,y,z] of pts){sx+=x;sy+=y;sz+=z;sxx+=x*x;syy+=y*y;sxy+=x*y;sxz+=x*z;syz+=y*z;}
  const mx=sx/n,my=sy/n,mz=sz/n,cxx=sxx/n-mx*mx,cyy=syy/n-my*my,cxy=sxy/n-mx*my,cxz=sxz/n-mx*mz,cyz=syz/n-my*mz,det=cxx*cyy-cxy*cxy||1e-9,a=(cxz*cyy-cyz*cxy)/det,b=(cyz*cxx-cxz*cxy)/det;
  let off=-Infinity;for(let i=0;i<=20;i++)for(let j=0;j<=20;j++){const x=mix(.54,.90,i/20),y=mix(.58,.76,j/20);if(polyRecessE(x,y,fLamp,1,1e-6)>.5)off=Math.max(off,bodyDepth(x,y)-(mz+a*(x-mx)+b*(y-my)));}
  return (x,y)=>mz+a*(x-mx)+b*(y-my)+off+.04;})();
 const frontDepth=(x,y,onCap=true)=>{const X=Math.abs(x),bd=bodyDepth(X,y);if(!onCap)return bd;
   const w=polyRecess(X,y,fLamp,1),lamp=bd+(Math.max(bd,lampPlane(X,y))-bd)*w;
   return Math.max(lamp,bd+Math.max(polyRecess(x,y,fGrille,.10),polyRecess(X,y,fIntake,.11)));};
 const rearDepth=(x,y)=>.15*Math.pow(clamp((Math.abs(x)-.56)/.36,0,1),1.8)+.03*clamp((.86-y)/.06,0,1)
   +Math.max(polyRecess(x,y,rPanel,.075),polyRecess(x,y,rDiff,.10));
 const mx=p=>p.map(([x,y])=>[-x,y]);sculptFascias(body,L,frontDepth,rearDepth,detail,{step:st,blend:.6,snap:[fGrille,fIntake,mx(fIntake),fLamp,mx(fLamp)],snapRear:[rPanel]});
 // The lower rear valance is black body surface (not a decal), so it wraps the rounded corners cleanly.
 for(const f of body.faces){let y=0,z=0;for(const i of f.i){y+=body.v[i][1];z+=body.v[i][2];}y/=f.i.length;z/=f.i.length;if(y<.40&&z<-1.70&&f.material!=='trim'){f.color='#0b0e11';f.material='trim';}}
 // v110.47: the recessed lamp band is black body surface too (it was a decal laid over the recess, which shattered into
 // jagged shards on the band's steep side walls round the corners, around the outside of the tail lamps)
 for(const f of body.faces){let x=0,y=0,z=0;for(const i of f.i){x+=body.v[i][0];y+=body.v[i][1];z+=body.v[i][2];}x/=f.i.length;y/=f.i.length;z/=f.i.length;if(z<-1.85&&y>.56&&y<.88&&polyRecess(x,y,rPanel,1)>.02&&f.material!=='trim'){f.color='#0d1115';f.material='trim';}}
 const nose=fasciaSampler(body,1),tail=fasciaSampler(body,-1);body.crease=detail>1?.86:.72;// coarser in-game grids need more smoothing
 const glass='#18242e',frame='#101418',dark='#07090b',carbon='#1b1f24',chrome='#c5ccd1';
 const stripe=wide?'#14181d':luminance(base)>.62?'#1d2228':'#eef0ef';
 // --- Greenhouse.
 decal.top(m,[[-.70,.80],[-.4,.86],[0,.88],[.4,.86],[.70,.80],[.66,.70],[.58,.30],[.55,.18],[-.55,.18],[-.58,.30],[-.66,.70]],'trim',frame,.003);
 decal.top(m,[[-.65,.79],[.65,.79],[.62,.70],[.545,.31],[.515,.21],[-.515,.21],[-.545,.31],[-.62,.70]],'glass',glass,.005);
 for(const s of [-1,1]){
  decal.side(m,s,[[.70,.905],[.47,1.06],[.20,1.205],[-.30,1.245],[-.70,1.228],[-.98,1.14],[-1.20,1.025],[-1.10,.985],[-.50,.94],[.20,.915]],'trim',frame,.003);
  decal.side(m,s,[[.64,.925],[.45,1.055],[.20,1.185],[-.27,1.222],[-.33,.952],[.20,.932]],'glass',glass,.005);
  decal.side(m,s,[[-.37,1.222],[-.70,1.208],[-.95,1.13],[-1.12,1.03],[-1.03,1.0],[-.60,.965],[-.37,.955]],'glass',glass,.005);
  // Shut lines, handle, sculpted side character line and the wing vent.
  surfaceLine(m,[[s*3,.92,.86],[s*3,.60,.90],[s*3,.30,.88],[s*3,.15,.84]],.006,'seam','#2c343b',0,.001);
  surfaceLine(m,[[s*3,.95,-.48],[s*3,.65,-.55],[s*3,.30,-.52],[s*3,.15,-.45]],.006,'seam','#2c343b',0,.001);
  surfaceLine(m,[[s*3,.16,-.45],[s*3,.15,.84]],.006,'seam','#2c343b',0,.001);
  decal.side(m,s,[[-.22,.80],[-.40,.80],[-.40,.818],[-.22,.818]],'metal','#8b949b',.0014);
  surfaceLine(m,[[s*3,.68,1.10],[s*3,.70,.40],[s*3,.72,-.30],[s*3,.76,-.85]],.010,'seam',undefined,0,.001);
  decal.side(m,s,[[.98,.70],[.88,.68],[.86,.50],[.95,.48],[1.0,.56]],'grille',dark,.0016);
  decal.side(m,s,[[-2.12,.60],[-2.22,.60],[-2.22,.625],[-2.12,.625]],'tail','#a82230',.0016);
  // Rocker: black skirt with twin contrast stripes.
  decal.side(m,s,[[1.0,.10],[-.86,.10],[-.86,.20],[1.0,.20]],'trim',wide?carbon:'#15191d',.0012);
  if(!wide)for(const y of [.235,.27])decal.side(m,s,[[1.0,y-.009],[-.86,y-.009],[-.86,y+.009],[1.0,y+.009]],'accent',stripe,.0016);
  doorMirror(m,s,[s*sideX(sec,.62,.93),.93,.62],{reach:.12,w:.20,h:.10,lift:.05,stalk:frame,color:wide?carbon:undefined});
 }
 // --- Stripes over hood, roof and deck (two wide bands with a body-colour gap).
 for(const s of [-1,1]){const a=.045,b=.27,zs=[[2.27,0],[1.95,0],[.80,0]];
  decal.top(m,[[s*a,2.235],[s*b,2.235],[s*b,.80],[s*a,.80]],'accent',stripe,.0015);
  decal.front(m,[[s*a,.705],[s*b,.705],[s*b,.80],[s*a,.80]],'accent',stripe,.0018);// stripe continues down the nose to the grille
  decal.top(m,[[s*a,.15],[s*b*.92,.15],[s*b*.92,-.92],[s*a,-.92]],'accent',stripe,.0028);
  decal.top(m,[[s*a,-1.66],[s*b,-1.66],[s*b,-2.21],[s*a,-2.21]],'accent',stripe,.0015);
  decal.rear(m,[[s*a,.88],[s*b,.88],[s*b,.98],[s*a,.98]],'accent',stripe,.0015);
 }
 // --- Hood: central heat extractor with blades, two side vents, power-dome lines.
 decal.top(m,roundRect(0,1.62,.62,.52,.05),'grille',dark,.0034);
 for(let j=0;j<9;j++){const z=1.40+j*.052;decal.top(m,[[-.29,z],[.29,z],[.29,z+.018],[-.29,z+.018]],'trim','#2a3138',.0042);}
 for(const s of [-1,1]){decal.top(m,[[s*.42,1.50],[s*.62,1.42],[s*.64,1.56],[s*.44,1.62]],'grille',dark,.0024);surfaceLine(m,[[s*.38,3,1.0],[s*.40,3,2.0]],.006,'seam','#2c343b',1,.0012);}
 // --- Front. Decals clip onto the sculpted skin, so these land on the recess floors.
 // One big S550 GT500 grille: chamfered top corners under the hood lip, sides
 // flaring out toward the base, fine honeycomb mesh, a dark cross-bar and the cobra.
 decal.front(m,inset(fGrille,-.016),'trim','#0b0e11',.0012);
 decal.front(m,inset(fGrille,.008),'grille',dark,.0016);
 const gw=y=>(y>.56?.44+(.70-y)/.14*.115:.555-(.56-y)/.36*.195)-.016,gt=x=>Math.abs(x)<.425?.686:.686-(Math.abs(x)-.425)*1.22,gb=x=>Math.abs(x)<.345?.215:.215+(Math.abs(x)-.345)*1.85;
 for(let j=0;j<16;j++){const y=.22+j*.03,w=gw(y+.004);decal.front(m,[[-w,y],[w,y],[w,y+.004],[-w,y+.004]],'trim','#15191d',.0022);}
 for(let j=-17;j<=17;j++){const x=j*.03;decal.front(m,[[x-.002,gb(x)],[x+.002,gb(x)],[x+.002,gt(x)],[x-.002,gt(x)]],'trim','#15191d',.0022);}
 decal.front(m,[[-.465,.395],[.465,.395],[.48,.43],[-.48,.43]],'trim','#22282e',.0030);
 decal.front(m,[[.20,.405],[.30,.405],[.30,.42],[.20,.42]],'metal','#8d969d',.0036);
 decal.front(m,[[-.026,.50],[.026,.50],[.036,.57],[.014,.60],[-.014,.60],[-.036,.57]],'metal',chrome,.0038);
 // Body-colour lower lip carrying the stripes.
 for(const s of [-1,1])decal.front(m,[[s*.045,.14],[s*.27,.14],[s*.27,.172],[s*.045,.172]],'accent',stripe,.0016);
 for(const s of [-1,1]){
  const S2=p=>p.map(([x,y])=>[s*x,y]);
  // Corner intakes with a mesh and an amber marker strip along the top edge.
  decal.front(m,S2(inset(fIntake,-.014)),'trim','#0b0e11',.0012);
  decal.front(m,S2(inset(fIntake,.01)),'grille',dark,.0018);
  const vin=y=>.44+(y-.20)*.5417+.016;
  decal.front(m,S2([[vin(.375),.375],[.87,.375],[.87,.39],[vin(.39),.39]]),'trim','#22282e',.0030);
  for(let j=0;j<5;j++){const y=.225+j*.028;decal.front(m,S2([[vin(y)+.01,y],[.86,y],[.86,y+.004],[vin(y)+.01,y+.004]]),'trim','#15191d',.0024);}
  decal.front(m,S2([[vin(.405)+.012,.405],[.85,.405],[.85,.45],[vin(.45)+.012,.45]]),'head','#e8a43a',.0030);
  // Headlamp: big swept lens, projector, and the three slanted LED bars.
  decal.front(m,S2(inset(fLamp,.008)),'glass','#1f2c37',.0020);
  decal.front(m,S2(ellipse(.835,.70,.046,.038,20)),'metal','#aeb8c0',.0030);
  decal.front(m,S2(ellipse(.835,.70,.029,.024,16)),'glass','#3a4c5a',.0034);
  for(let j=0;j<3;j++){const x=.635+j*.048;decal.front(m,S2([[x,.61],[x+.03,.612],[x+.004,.725],[x-.026,.723]]),'head','#f2f8ff',.0036);}
 }
 // Splitter: carbon blade proud of the bumper, with a kicked-up leading edge and end fences.
 // Full-width carbon lip: a thick blade under the whole nose with its front edge showing,
 // and end plates turning up into the corner openings.
 {const zs=nose(0,.17),w=wide?.95:.92,zc=Math.min(zs,nose(.8,.17));
  prism8(m,[[-w,.085,zs-.22],[w,.085,zs-.22],[w,.13,zs-.22],[-w,.13,zs-.22],[-w*.86,.085,zs+.06],[w*.86,.085,zs+.06],[w*.86,.125,zs+.07],[-w*.86,.125,zs+.07]],'trim',carbon);
  for(const s of [-1,1]){const xo=s*w,xi=s*(w-.03);prism8(m,[[xi,.125,zc-.18],[xo,.125,zc-.18],[xo,.30,zc-.20],[xi,.30,zc-.20],[xi,.125,zc-.02],[xo,.125,zc-.02],[xo,.20,zc-.06],[xi,.20,zc-.06]],'trim',carbon);}}
 // --- Rear. Recessed gloss-black lamp band under the deck lip, angular tri-bar lamps,
 // body-colour bumper with the plate, and an open diffuser with fins and quad tips.
 decal.rear(m,inset(rDiff,-.014),'trim','#0b0e11',.0012);   // (the lamp band itself is black body surface, above)
 for(const s of [-1,1]){
  const S2=p=>p.map(([x,y])=>[s*x,y]);
  // Three lamp segments per side, each a low-poly crescent: a constant-width strip whose
  // top and bottom bend inward, so the outer edge follows the inner edge's angles.
  // Mirrored in place so the ends bend toward the centre of the car.
  const cres=(xi,y0,y1,w,c,a)=>[[xi+c,y0],[xi,y0+c],[xi,y1-c],[xi+c,y1],[xi+c+w,y1-a],[xi+w,y1-c-a*.5],[xi+w,y0+c+a*.5],[xi+c+w,y0+a]].map(([x,y])=>[2*xi+w+c-x,y]).reverse();
  // v110.47: lamps and their dark surround kept on the flat floor of the recessed band (the outer segment used to run
  // over the band's steep side wall, where the decal broke into jagged shards)
  decal.rear(m,S2([[.45,.615],[.815,.615],[.762,.825],[.45,.825]]),'trim','#1a0a0d',.0022);
  for(let j=0;j<3;j++){const xi=.675-j*.095,y0=j?.625:.635,y1=j?.815:.805;
   decal.rear(m,S2(cres(xi,y0,y1,.062,.024,.018)),'tail','#b3121c',.0032);
   decal.rear(m,S2(cres(xi+.011,y0+.013,y1-.013,.04,.022,.014)),'tail','#ff6a5c',.0036);
   decal.rear(m,S2(cres(xi+.02,y0+.03,y1-.03,.022,.02,.01)),'tail','#ffb39e',.0040);}
  decal.rear(m,S2([[.84,.54],[.89,.54],[.89,.56],[.84,.56]]),'tail','#a82230',.0024);
 }
 decal.rear(m,[[-1.0,.10],[1.0,.10],[1.0,.40],[-1.0,.40]],'trim','#0b0e11',.0014);
 decal.rear(m,inset(rDiff,.012),'trim',carbon,.0018);
 decal.rear(m,roundRect(0,.49,.42,.115,.02),'plate','#d9dacd',.0022);
 // v110.84: no model lettering on the tail
 {const zd=tail(0,.32);for(const x of [-.40,-.20,0,.20,.40])prism8(m,[[x-.007,.195,zd+.005],[x+.007,.195,zd+.005],[x+.007,.40,zd+.005],[x-.007,.40,zd+.005],[x-.007,.195,zd-.07],[x+.007,.195,zd-.07],[x+.007,.36,zd-.07],[x-.007,.36,zd-.07]],'trim','#15191d');
  // Quad tips root in the diffuser floor and stand just proud of the bumper.
  for(const s of [-1,1])for(const x of [.56,.68])exhaustTip(m,s*x,.32,tail(s*x,.32)+.01,.05,.105,detail);}
 // Deck-lid lip: a short wedge kicked up along the trailing edge.
 {const z0=-half+.005,z1=-half+.10;const ty=(x,z)=>topY(sec,z,x)-.004;
  prism8(m,[[-.72,ty(.72,z0),z0],[.72,ty(.72,z0),z0],[.72,ty(.72,z0)+.035,z0],[-.72,ty(.72,z0)+.035,z0],[-.72,ty(.72,z1),z1],[.72,ty(.72,z1),z1],[.72,ty(.72,z1)+.004,z1],[-.72,ty(.72,z1)+.004,z1]],'paint',base);}
 rearWing(m,{span:wide?.84:.78,z0:-2.22,z1:-1.90,y:1.14,t:.035,col:wide?carbon:'#16191d',posts:[-.40,.40],base:(x,z)=>topY(sec,z,x),plate:wide?carbon:'#16191d'});
 // --- (Widebody) carbon flares.
 if(wide)for(const s of [-1,1])for(const [z,r]of [[zF,.42],[zR,.43]]){const pts=[];for(let j=0;j<=14;j++){const a=-PI/2+j/14*PI;pts.push([z+Math.sin(a)*r,.345+Math.cos(a)*r]);}const inner=pts.map(([zz,y])=>[z+(zz-z)*.93,.345+(y-.345)*.93]).reverse();decal.side(m,s,[...pts,...inner],'trim',carbon,.0018);}
 // --- Wheels: five split-spoke forged black rims, red Brembo calipers.
 const wheel={spokes:5,twin:true,twinGap:.13,twinSpread:-.04,spokeW:[.016,.012],spokeD:.036,dish:.05,hub:.07,barrel:'#15181b',spoke:'#17191c',face:'#2b3036',caliper:'#c21f2c',cap:'#2b3036',lip:'#2b3036'};
 const tw=wide?.02:0;for(const s of [-1,1]){
  wheelSet(m,{...wheel,side:s,x:s*(.80+tw),z:zF,R:.345,width:.305,rim:.254,disc:.205,caliperA:-PI/2-.3},detail);
  wheelSet(m,{...wheel,side:s,x:s*(.815+tw),z:zR,R:.349,width:.315,rim:.254,disc:.19,caliperA:PI/2+.3},detail);}
 mountSurfaces(m,[body]);delete m.decalSkin;m.bounds={min:[-1.1,0,-half-.05],max:[1.1,1.36,half+.05]};return m;
}

function buildClassicBatmobile(ed,detail){
 const L=6.60,hw=1.195,m={id:'batmobile',variantId:'bat89',name:'Classic Batmobile',l:L,w:hw*2,h:1.48,paint:ed.base,edition:ed,cabin:'bat89',parts:[]};
 const rings=[],n=detail===0?24:64;
 for(let j=0;j<=n;j++){const u=j/n,z=(u-.5)*L,w=hw*profileAt([[0,.72],[.08,.74],[.20,.72],[.33,.71],[.49,.66],[.62,.71],[.78,.72],[.92,.70],[1,.43]],u),h=profileAt([[0,.52],[.13,.72],[.30,.76],[.49,.70],[.70,.68],[.89,.61],[1,.48]],u);
  rings.push([[-w*.8,.16,z],[-w,.29,z],[-w*.99,h*.78,z],[-w*.79,h,z],[0,h+.045,z],[w*.79,h,z],[w*.99,h*.78,z],[w,.29,z],[w*.8,.16,z],[0,.16,z]]);
 }loft(m,rings);
 for(const side of [-1,1])for(const axle of [.19,.79]){
  const z=(axle-.5)*L,x=side*hw*.76,R=.39;
  const pod=[];for(let j=0;j<=24;j++){const v=j/24,dz=(v-.5)*1.62,arc=Math.sqrt(Math.max(0,1-(dz/.85)**2)),width=.19+.10*arc,top=.46+.36*arc,opening=Math.abs(dz)<R*1.07?Math.min(top-.025,R+Math.sqrt((R*1.07)**2-dz*dz)):.24;
   pod.push([[x-width*.8,opening,z+dz],[x-width,Math.max(opening,top*.8),z+dz],[x-width*.72,top,z+dz],[x,top+.055,z+dz],[x+width*.72,top,z+dz],[x+width,Math.max(opening,top*.8),z+dz],[x+width*.8,opening,z+dz]]);
  }loft(m,pod);
  cylinder(m,side*(hw-.14),R,z,R,.27);cylinder(m,side*(hw+.001),R,z,R*.72,.018,'wheel','#202932');cylinder(m,side*(hw+.015),R,z,R*.48,.013,'trim');cylinder(m,side*(hw+.025),R,z,R*.13,.014,'metal','#5f6c75');
 }
 const glass=[];for(let j=0;j<=32;j++){const u=j/32,z=mix(-1.53,.65,u),dome=Math.sin(PI*u)**.65,w=.56+.05*dome,h=.74+.56*dome;
  glass.push([[-w,.70,z],[-w*.96,h-.10*dome,z],[-w*.50,h,z],[0,h+.025*dome,z],[w*.50,h,z],[w*.96,h-.10*dome,z],[w,.70,z],[0,.70,z]]);
 }loft(m,glass,'glass');
 const canopy=m.parts[m.parts.length-1];for(const f of canopy.faces)if(f.normal[1]>.82)f.material='paint';
 for(const side of [-1,1]){beam(m,[side*.56,.72,.58],[side*.57,.98,.28],.028);beam(m,[side*.57,.98,.28],[side*.43,1.28,-.24],.027);beam(m,[side*.43,1.28,-.24],[side*.44,1.22,-.76],.027);}
 // Attached turbine rings, aligned along the longitudinal axis.
 function jet(z,r,depth,mat,color){const first=m.parts.length;cylinder(m,0,.45,0,r,depth,mat,color,48);for(const p of m.parts.slice(first)){for(const v of p.v){const X=v[0];v[0]=v[2];v[2]=z-X;}for(const f of p.faces){const a=f.normal;f.normal=[a[2],a[1],-a[0]];}}}
 jet(L*.48,.31,.30,'metal','#4a5660');jet(L*.505,.25,.008,'grille');jet(-L*.49,.25,.16,'metal','#69747c');jet(-L*.505,.20,.008,'grille');
 for(let j=0;j<12;j++){const a=j/12*2*PI;beam(m,[Math.cos(a)*.07,.45+Math.sin(a)*.07,L*.511],[Math.cos(a+.18)*.23,.45+Math.sin(a+.18)*.23,L*.511],.012,'metal','#64727c');}
 for(const side of [-1,1]){
  const x=side*hw*.87;
  panel(m,[[x,.58,-L*.11],[x,1.10,-L*.24],[x,1.39,-L*.39],[x,1.49,-L*.47],[x,1.31,-L*.47],[x,1.23,-L*.43],[x,1.20,-L*.47],[x,1.02,-L*.47],[x,.97,-L*.43],[x,.91,-L*.47],[x,.62,-L*.47]],.045);
  for(let j=0;j<5;j++){const z=-L*.17-j*.065;box(m,side*hw*.86,.48+j*.015,z,.055,.055,.13,'trim','#44515a');}
  beam(m,[side*hw*.70,.25,-.60],[side*hw*.70,.25,.80],.055,'metal','#56636c');
  for(let j=0;j<3;j++)beam(m,[side*hw*.70,.24+j*.09,-.55],[side*hw*.70,.24+j*.09,.0],.025,'metal','#66727a');
  capsuleLight(m,side*hw*.75,.42,L*.458,.13,.08,true,'head');capsuleLight(m,side*hw*.86,.45,-L*.465,.075,.13,false,'tail');
 }
 for(let j=0;j<10;j++)box(m,0,.805,L*.08+j*.080,.22,.014,.022,'trim');
 m.bounds={min:[-hw-.06,0,-L*.52],max:[hw+.06,1.49,L*.52]};return m;
}
function perfNote(name,t0){const ms=performance.now()-t0;if(ms>4){const L=globalThis.__slipPerf||(globalThis.__slipPerf=[]);L.push([Math.round(performance.now()),name,Math.round(ms)]);if(L.length>200)L.shift();}}
function get(id,paint,special=false,detail=2){const key=[id,special?'edition':paint,special,detail].join(':');if(!cache.has(key)){const pt0=performance.now();if(cache.size>400)cache.clear();const m=build(id,paint,special,detail);if(m){m.__lod={id,paint,special,detail};addExhausts(m,detail);addRearGlass(m);if(detail<2)prune(m,detail);}cache.set(key,m);perfNote('build '+key,pt0);}return cache.get(key);}
function forget(m){for(const [k,v] of cache)if(v===m)cache.delete(k);}
// Low-detail builds drop the details nobody can see at that size: shut lines, and small
// decals/solids below an area threshold. Lights and openings above it stay.
function prune(m,detail){const lim=detail===0?.012:.003;
 const area=p=>{let a=0;for(const f of p.faces)for(const t of triangulate(f.i,p.v)){const [A,B,C]=t.map(i=>p.v[i]);a+=Math.hypot(...cross(sub(B,A),sub(C,A)))/2;}return a;};
 m.parts=m.parts.filter(p=>{if(p.component==='body'||p.component==='wheel'&&p.tire)return true;if(p.material==='seam')return false;if(p.closed&&p.component==='wheel')return detail>0||p.v.length<200;return area(p)>(p.closed?lim*4:p.material==='head'||p.material==='tail'?lim*.25:lim);});}
// Exhaust outlets for boost flames, where a builder drew its tips as flat graphics.
const EXHAUSTS={corvette:[[-.72,.27],[-.58,.27],[.58,.27],[.72,.27]],c8r:[[-.72,.27],[-.58,.27],[.58,.27],[.72,.27]],amg:[[-.70,.30],[-.52,.30],[.52,.30],[.70,.30]],revuelto:[[-.15,.66],[.15,.66]],rsq8:[[-.62,.47],[.62,.47]],g63:[[-.62,.45],[.62,.45]],divo:[[-.18,.30],[-.06,.30],[.06,.30],[.18,.30]],batmobile:[[0,.56]]};
function addExhausts(m,detail){if(m.exhausts&&m.exhausts.length)return;const t=EXHAUSTS[m.variantId]||EXHAUSTS[m.id];if(!t)return;const body=m.parts.filter(p=>p.component==='body');const src=body.length?body:[m.parts[0]];
 // Real 3D pipes: seat each tip on the local rear surface so it sticks out by a few cm instead of floating.
 for(const [x,y] of t){let z=Infinity,zAll=Infinity;for(const p of src)for(const v of p.v){zAll=Math.min(zAll,v[2]);if(Math.abs(v[0]-x)<.18&&Math.abs(v[1]-y)<.16)z=Math.min(z,v[2]);}if(!isFinite(z))z=zAll;const r=m.id==='batmobile'?.11:.052;exhaustTip(m,x,y,z+.09,r,.16,detail??2,'#9aa2a8');}}
// Rear windows laid onto the skin (fastback / engine-cover glass from above, pickup cab glass from behind).
const REAR_GLASS={
 // Fastback glass starts where the roof begins to slope (not at its peak) and stops above the deck lid.
 mustang:{top:[-.74,-1.42],abs:[.50,.60]},gt500_carbon:{top:[-.74,-1.42],abs:[.50,.60]},
 jesko:{top:[-.16,-.72],w:[.56,.40]},jesko_attack:{top:[-.16,-.72],w:[.56,.40]},
 zonda:{top:[-.20,-.60],w:[.62,.50]},
 raptor:{rear:[1.64,1.97],z:-.87,w:.66},raptortrax:{rear:[1.93,2.27],z:-.87,w:.66}};
function addRearGlass(m){const g=REAR_GLASS[m.variantId];if(!g||m.__rearGlass)return;m.__rearGlass=true;const body=m.parts.find(p=>p.component==='body');if(!body)return;
 // half-width of the body near (z,y)
 const halfAt=(z,y)=>{let w=0;for(const q of body.v)if(Math.abs(q[2]-z)<.09&&q[1]>y-.12&&q[1]<y+.12)w=Math.max(w,Math.abs(q[0]));return w||.5;};
 const topAt=z=>{let y=0;for(const q of body.v)if(Math.abs(q[2]-z)<.08&&Math.abs(q[0])<.25)y=Math.max(y,q[1]);return y;};
 const FRAME='#0d1115',GLASS='#1b2834';
 if(g.top){const [z0,z1]=g.top,w0=g.abs?g.abs[0]:halfAt(z0,topAt(z0)-.04)*g.w[0],w1=g.abs?g.abs[1]:halfAt(z1,topAt(z1)-.04)*g.w[1];
  // Laid near-flush on a steep fastback, so it sits a little higher than flat decals to
  // stay clear of the paint at in-game depth precision.
  decal.top(m,[[-w0-.03,z0+.03],[w0+.03,z0+.03],[w1+.03,z1-.03],[-w1-.03,z1-.03]],'trim',FRAME,.004);
  decal.top(m,[[-w0,z0],[w0,z0],[w1,z1],[-w1,z1]],'glass',GLASS,.007);}
 else{const [y0,y1]=g.rear,hw=halfAt(g.z,(y0+y1)/2)*g.w;
  decal.rear(m,[[hw+.03,y0-.03],[-hw-.03,y0-.03],[-hw*.94-.03,y1+.03],[hw*.94+.03,y1+.03]],'trim',FRAME,.0014);
  decal.rear(m,[[hw,y0],[-hw,y0],[-hw*.94,y1],[hw*.94,y1]],'glass',GLASS,.0024);}
 mountSurfaces(m,[body]);m._faces=null;}
// Screen-size LOD: a car drawn small (mirrors, far traffic, previews) is swapped for a
// lighter build of the same vehicle, so the full-detail mesh is only paid for up close.
function lodFor(m,project){const L=m.__lod;if(!L||!m.bounds||m.blocky||m.bike)return m;// bikes are mostly separate parts; the car proxy would drop them
 const b=m.bounds;let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,n=0;
 for(const x of [b.min[0],b.max[0]])for(const y of [b.min[1],b.max[1]])for(const z of [b.min[2],b.max[2]]){const p=project([x,y,z]);if(!p||!Number.isFinite(p[0]+p[1]))continue;n++;x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);}
 if(!n)return m;const size=Math.max(x1-x0,y1-y0)*((globalThis.VehicleModels&&globalThis.VehicleModels.lodScale)||1),want=size<170?0:size<650?1:2;
 const base=want>=L.detail||m.proxyBelow!=null?m:get(L.id,L.paint,L.special,want)||m;/* traffic meshes never build another detail level mid-drive */
 /* proxyBelow: meshes used as traffic only fall back to the coarse proxy when really small */
 return (m.proxyBelow!=null?size<m.proxyBelow:size<190||L.detail<2&&size<380)?farProxy(base):base;}
// Distant cars: body shell, glass/lights and plain tyres only (about a third of detail 0).
// Coarse body lofted straight from the car's own section function: ~14 stations and every
// other section point, closed with end caps. About 600 triangles.
function coarseBody(m,src){if(!m.section)return src;const half=m.l/2,zs=[];for(let i=0;i<=17;i++){const s=i/17;zs.push(-half+m.l*(s-.5*Math.sin(2*PI*s)/(2*PI)));}
 const rings=zs.map(z=>{const pts=m.section(z).pts,keep=pts.filter((_,i)=>i===0||i===pts.length-1||i%2===0);return keep;});
 const h=rings[0].length,N=2*(h-1),v=[],faces=[];for(const [k,r]of rings.entries())for(let j=0;j<N;j++){const p=j<h?r[j]:[-r[N-j][0],r[N-j][1]];v.push([p[0],p[1],zs[k]]);}
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<N;j++){const a=i*N+j,b=i*N+(j+1)%N;faces.push([a,b,b+N,a+N]);}
 faces.push(Array.from({length:N},(_,j)=>N-1-j),Array.from({length:N},(_,j)=>(rings.length-1)*N+j));
 const part={v,faces:faces.map(i=>({i,normal:[0,1,0],material:'paint'})),closed:true,material:'paint',component:'body'};
 let vol=0;for(const f of part.faces)for(let j=1;j<f.i.length-1;j++)vol+=dot(v[f.i[0]],cross(v[f.i[j]],v[f.i[j+1]]))/6;if(vol<0)for(const f of part.faces)f.i.reverse();
 for(const f of part.faces){const n=[0,0,0];for(let j=0;j<f.i.length;j++){const A=v[f.i[j]],B=v[f.i[(j+1)%f.i.length]];n[0]+=(A[1]-B[1])*(A[2]+B[2]);n[1]+=(A[2]-B[2])*(A[0]+B[0]);n[2]+=(A[0]-B[0])*(A[1]+B[1]);}f.normal=norm(n);}
 // keep the source body's per-face colours roughly: lower band dark
 for(const f of part.faces){const y=f.i.reduce((s,i)=>s+v[i][1],0)/f.i.length;if(y<.16)f.color='#11161a';}
 return part;}
function simpleTire(t){const {center:[x,y,z],radius:R,width:w}=t,n=12,v=[],faces=[];for(const X of [x-w/2,x+w/2])for(let i=0;i<n;i++){const a=i/n*PI*2;v.push([X,y+Math.cos(a)*R,z+Math.sin(a)*R]);}
 for(let i=0;i<n;i++)faces.push([i,(i+1)%n,n+(i+1)%n,n+i]);faces.push(Array.from({length:n},(_,i)=>n-1-i),Array.from({length:n},(_,i)=>n+i));
 const p={v,faces:faces.map(i=>({i,normal:[1,0,0],material:'rubber',color:'#16191c'})),closed:true,material:'rubber',component:'wheel'};
 let vol=0;for(const f of p.faces)for(let j=1;j<f.i.length-1;j++)vol+=dot(v[f.i[0]],cross(v[f.i[j]],v[f.i[j+1]]))/6;if(vol<0)for(const f of p.faces)f.i.reverse();
 for(const f of p.faces){const A=v[f.i[0]],B=v[f.i[1]],C=v[f.i[2]];f.normal=norm(cross(sub(B,A),sub(C,A)));}
 // hub face disc on the outer side
 return p;}
function farProxy(m){if(m.__far)return m.__far;const t0=performance.now(),r=farProxyRaw(m);perfNote('proxy '+(m.__lod?m.__lod.id+':'+m.__lod.detail:m.id),t0);return r;}
function farProxyRaw(m){if(m.__far)return m.__far;const p={...m,parts:[],__far:null};
 const area=q=>{let a=0;for(const f of q.faces)for(const t of triangulate(f.i,q.v)){const [A,B,C]=t.map(i=>q.v[i]);a+=Math.hypot(...cross(sub(B,A),sub(C,A)))/2;}return a;};
 for(const q of m.parts){if(q.component==='body'){p.parts.push(coarseBody(m,q));continue;}if(q.component==='shell'){p.parts.push(q);continue;}if(q.component==='wheel'){if(q.tire)p.parts.push(simpleTire(q.tire));continue;}
  if(q.closed)continue;if(['glass','head','tail'].includes(q.material)&&area(q)>.04)p.parts.push(q);}
 // one hub disc per tyre so wheels read as wheels
 for(const t of p.parts.filter(q=>q.component==='wheel'&&q.material==='rubber')){}
 m.__far=p;return p;}
function cargo(type,l,paint='#b8c3c6'){
 const key=['cargo',type,l,paint].join(':');if(cache.has(key))return cache.get(key);
 const truck=type==='truck',w=truck?2.25:1.93,h=truck?2.8:1.95,m={id:type,name:truck?'Box truck':'Passenger van',l,w,h,paint,parts:[]};
 const cabStart=truck?l*.29:l*.12,hw=w/2,R=truck?.40:.33;
 box(m,0,.20,0,w*.69,.16,l*.93,'trim');
 if(truck){box(m,0,.72,-l*.105,w*.97,h-.72,l*.76,'paint');for(const s of [-1,1])for(let j=0;j<12;j++)box(m,s*hw*.491,.80,(-.47+j*.055)*l,.018,h-.88,.015,'metal');
  const rings=[];for(let i=0;i<8;i++){const u=i/7,z=cabStart+u*(l*.5-cabStart),top=mix(h*.76,h*.61,u),width=hw*(.95-.13*u);rings.push([[-width,.43,z],[-width,top-.20,z],[-width*.78,top,z],[width*.78,top,z],[width,top-.20,z],[width,.43,z]]);}loft(m,rings);
  patch(m,[[-hw*.68,h*.47,l*.501],[hw*.68,h*.47,l*.501],[hw*.62,h*.60,l*.501],[-hw*.62,h*.60,l*.501]],'glass');
 }else{const rings=[];for(let j=0;j<=16;j++){const u=j/16,z=(u-.5)*l,width=hw*(u>.8?mix(1,.82,(u-.8)/.2):u<.05?mix(.89,1,u/.05):1),top=u>.80?mix(h,h*.72,(u-.8)/.2):h;rings.push([[-width*.8,.26,z],[-width,.48,z],[-width,top*.82,z],[-width*.85,top,z],[width*.85,top,z],[width,top*.82,z],[width,.48,z],[width*.8,.26,z]]);}loft(m,rings);
  for(const s of [-1,1])for(let j=0;j<3;j++){const z=(-.28+j*.23)*l;patch(m,[[s*hw*1.002,h*.52,z-l*.09],[s*hw*1.002,h*.84,z-l*.09],[s*hw*1.002,h*.84,z+l*.09],[s*hw*1.002,h*.52,z+l*.09]],'glass');}
  patch(m,[[-hw*.68,h*.52,l*.501],[hw*.68,h*.52,l*.501],[hw*.62,h*.73,l*.501],[-hw*.62,h*.73,l*.501]],'glass');
 }
 for(const a of (truck?[.12,.27,.84]:[.19,.80]))for(const s of [-1,1]){cylinder(m,s*hw*.92,R,(a-.5)*l,R,.25);cylinder(m,s*(hw*1.05),R,(a-.5)*l,R*.63,.014,'wheel');}
 for(const s of [-1,1]){box(m,s*hw*.74,.56,-l*.502,.16,.12,.012,'tail');box(m,s*hw*.69,.65,l*.502,.26,.12,.012,'head');box(m,s*hw*1.04,h*.62,l*.36,.16,.25,.08,'trim');}
 for(const x of [-w*.24,0,w*.24])box(m,x,.82,-l*.502,.025,h*.55,.01,'metal');box(m,0,.42,-l*.503,.32,.12,.015,'plate');cache.set(key,m);return m;
}
function material(m,face,brake=false){const ed=m.edition;return face.color||({paint:m.paint,glass:'#142634',trim:'#171e26',grille:'#080e14',rubber:'#14191e',wheel:ed?.wheel||'#b3b8bd',brake:'#626a72',metal:'#aeb8bf',plate:'#e0e1d8',seam:'#39424a',tail:brake?'#ff554f':'#d9323a',head:ed?.head||'#e4f4ff',accent:ed?.accent||'#333b43'})[face.material]||m.paint;}
function shade(hex,k){const n=parseInt(hex.slice(1),16);return '#'+[n>>16&255,n>>8&255,n&255].map(v=>clamp(Math.round(v*k),0,255).toString(16).padStart(2,'0')).join('');}
// Share the same crease-aware normals between review previews and every GPU view.
// Rounded panels remain smooth while bumper corners, rim caps and window frames
// retain their real edges; averaging opposite cap normals made wheels look dented.
function partNormals(part){
 // Corner-angle weighting keeps lighting stable when a curved surface meets
 // a densely sampled bumper. Equal weights over-emphasised tiny fan triangles
 // and made otherwise smooth lips look saw-toothed in the lit preview.
 const adjacent=part.v.map(()=>[]);for(const f of part.faces)for(let j=0;j<f.i.length;j++){const i=f.i[j],a=norm(sub(part.v[f.i[(j+f.i.length-1)%f.i.length]],part.v[i])),b=norm(sub(part.v[f.i[(j+1)%f.i.length]],part.v[i])),angle=Math.acos(clamp(dot(a,b),-1,1));adjacent[i].push({f,angle});}
 /* v110.84 (owner: "the ford gt looks beautifully smooth ... can all the cars be like that?"): a painted body that sets no
 * crease of its own shades smooth across folds up to about 72 degrees (it was 57), so a coarse body reads as curved
 * paint instead of flat facets; the crisp feature lines that matter are built as separate trim and decal parts. */
 const creaseOf=part.crease??(part.closed&&part.material==='paint'&&part.component==='body'?.3:.55);
 return part.faces.map(f=>f.i.map(i=>{
  if(f.unlit||part.v.length<30)return f.normal;
  let sum=[0,0,0];for(const other of adjacent[i])if(dot(f.normal,other.f.normal)>creaseOf)sum=add(sum,other.f.normal.map(n=>n*((f.smoothWeight??part.smoothWeight)==='uniform'?1:other.angle)));return norm(sum);
 }));
}
function faces(m){
 if(m._faces)return m._faces;
 return m._faces=m.parts.flatMap(p=>{const normals=partNormals(p);return p.faces.map((f,j)=>({...f,points:f.i.map(i=>p.v[i]),vertexNormals:normals[j],triangles:triangulate(f.i,p.v).map(t=>t.map(i=>f.i.indexOf(i))),twoSided:p.twoSided}));});
}
// Callback projection permits the exact road-camera transform to be shared with all views.
let gpu;
const gpuStats={static:0,fallback:0};
// Measure only the WebGL renderer. Canvas 2D GPU work and system utilization are not exposed.
const frameStats={active:false,gpuTris:0,canvasTris:0,timerSupported:false,gpuMs:null,gpuAt:0};
let frameQuery=null;
function beginFrameStats(){
 frameStats.active=true;frameStats.gpuTris=0;frameStats.canvasTris=0;
 const timer=gpu?.statsTimer;
 if(!timer)return;
 const {gl}=gpu,{ext,queue}=timer;
 if(gl.getParameter(ext.GPU_DISJOINT_EXT)){
  for(const query of queue)ext.deleteQueryEXT(query);
  queue.length=0;frameStats.gpuMs=null;return;
 }
 while(queue.length&&ext.getQueryObjectEXT(queue[0],ext.QUERY_RESULT_AVAILABLE_EXT)){
  const query=queue.shift();
  frameStats.gpuMs=ext.getQueryObjectEXT(query,ext.QUERY_RESULT_EXT)/1e6;
  frameStats.gpuAt=performance.now();
  ext.deleteQueryEXT(query);
 }
}
function recordWebGL(renderer,vertices){
 if(!frameStats.active)return;
 frameStats.gpuTris+=vertices/3;
 if(frameQuery)return;
 if(renderer.statsTimer===undefined){
  const ext=renderer.gl.getExtension('EXT_disjoint_timer_query');
  renderer.statsTimer=ext?{ext,queue:[],nextSampleAt:0}:null;
 }
 const timer=renderer.statsTimer;
 frameStats.timerSupported=!!timer;
 const now=performance.now();
 if(!timer||timer.queue.length>=4||now<timer.nextSampleAt)return;
 const query=timer.ext.createQueryEXT();
 if(!query)return;
 timer.nextSampleAt=now+250;
 timer.ext.beginQueryEXT(timer.ext.TIME_ELAPSED_EXT,query);
 frameQuery={timer,query};
}
function endFrameStats(){
 frameStats.active=false;
 if(!frameQuery)return;
 const {timer,query}=frameQuery;
 frameQuery=null;
 timer.ext.endQueryEXT(timer.ext.TIME_ELAPSED_EXT);
 timer.queue.push(query);
}

const FS_SRC=[
  // Colour alpha carries the surface type: 0 matte, .3 satin trim, .5 clear-coated paint,
  // .7 glass, .85 metal, 1 unlit (lamps, plates). Normals arrive roughly in camera space
  // (camera behind and a little above), so V is a fixed view direction.
  'precision mediump float;varying vec3 N;varying vec4 C;uniform float blur;',
  'void main(){vec3 n=normalize(N);if(C.a>.95){gl_FragColor=vec4(C.rgb,1.);return;}',
  'vec3 L=normalize(vec3(-.45,.85,-.4)),V=normalize(vec3(0.,.35,-1.)),R=reflect(-V,n);',
  'float dif=max(0.,dot(n,L)),ndv=max(0.,dot(n,V)),fres=pow(1.-ndv,5.),rl=max(0.,dot(R,L));',
  // Studio-like surroundings: bright horizon band, blue-grey sky above, dark road below.
  'vec3 sky=mix(vec3(.86,.88,.90),vec3(.46,.58,.74),clamp(R.y*1.8,0.,1.));',
  'vec3 gnd=mix(vec3(.22,.22,.23),vec3(.10,.10,.11),clamp(-R.y*4.,0.,1.));',
  'vec3 env=mix(gnd,sky,smoothstep(-.025,.035,R.y));',
  // A soft overhead light panel gives the crisp streaks seen on real gloss paint.
  'env+=vec3(1.0)*smoothstep(.30,.34,R.y)*(1.-smoothstep(.62,.66,R.y))*smoothstep(.65,.55,abs(R.x));',
  // The sky is far brighter than paint, so even a few percent of reflection reads clearly.
  'vec3 hdr=env*mix(1.,2.0,smoothstep(-.03,.05,R.y));',
  'vec3 amb=vec3(.14,.18,.22)*max(0.,n.y)*.2,col;float g=C.a;',
  'if(g<.15){col=C.rgb*(.46+.52*dif)+amb+vec3(pow(rl,12.)*.04);}',
  'else if(g<.4){float F=.03+.35*fres;col=C.rgb*(.44+.52*dif)+amb;col=col*(1.-F*.5)+env*F*.35+vec3(pow(rl,90.)*.5+pow(rl,10.)*.05);}',
  'else if(g<.6){float F=.07+.93*fres;col=C.rgb*(.37+.52*dif)+amb;col=col*(1.-F*.75)+hdr*F*.75+vec3(pow(rl,220.)*1.1+pow(rl,40.)*.16+pow(rl,8.)*.04);}',
  'else if(g<.78){float F=.08+.92*fres;col=C.rgb*(.55+.3*dif)*(1.-F*.5)+hdr*F*.8+vec3(pow(rl,300.)*1.5+pow(rl,30.)*.15);}',
  'else{col=C.rgb*(.18+.22*dif)+env*C.rgb*.95+vec3(pow(rl,160.)*1.2+pow(rl,20.)*.2);}',
  /* wheel motion blur: at speed spokes and the gaps between them smear into one tone (rubber stays) */
  'if(blur>0.&&g>=.15)col=mix(col,vec3(.30,.31,.32),blur*.72);',
  'gl_FragColor=vec4(col,1.);}'].join('');
function gpuRenderer(){
 if(typeof document==='undefined')return null;if(gpu!==undefined)return gpu;
 const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:false});if(!gl)return gpu=null;
 /* If the GPU resets (common on phones and under memory pressure) this context is dead: drop it and every cached buffer; the next frame makes a fresh context and re-uploads meshes. */
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(gpu&&gpu.canvas===canvas){gpu=undefined;for(const m of VBO_LRU)m._vbo=null;VBO_LRU.length=0;VBO_BYTES=0;}},{once:true});
 const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
 const program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,'attribute vec4 position;attribute vec3 normal;attribute vec4 color;varying vec3 N;varying vec4 C;void main(){gl_Position=position;N=normal;C=color;}'));
 gl.attachShader(program,compile(gl.FRAGMENT_SHADER,FS_SRC));
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 for(const [name,size,offset] of [['position',4,0],['normal',3,16],['color',4,28]]){const a=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,size,gl.FLOAT,false,44,offset);}
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gpu={canvas,gl,buffer,program};
 // Static program: each mesh is uploaded once; per frame only a 4x4 clip matrix and a 3x3
 // normal matrix are sent, so vertices are transformed on the GPU instead of in JavaScript.
 try{const p2=gl.createProgram();
  gl.attachShader(p2,compile(gl.VERTEX_SHADER,'attribute vec3 pos;attribute vec3 normal;attribute vec4 color;attribute vec3 brakeColor;uniform mat4 M;uniform mat3 NM;uniform float brake;varying vec3 N;varying vec4 C;void main(){gl_Position=M*vec4(pos,1.);N=NM*normal;C=vec4(mix(color.rgb,brakeColor,brake),color.a);}'));
  gl.attachShader(p2,compile(gl.FRAGMENT_SHADER,FS_SRC));gl.linkProgram(p2);
  if(gl.getProgramParameter(p2,gl.LINK_STATUS)){const loc=n=>gl.getAttribLocation(p2,n);gpu.static={program:p2,attr:{pos:loc('pos'),normal:loc('normal'),color:loc('color'),brakeColor:loc('brakeColor')},M:gl.getUniformLocation(p2,'M'),NM:gl.getUniformLocation(p2,'NM'),brake:gl.getUniformLocation(p2,'brake'),blur:gl.getUniformLocation(p2,'blur')};}}catch(e){gpu.static=null;}
 return gpu;
}
function smoothNormals(m){
 if(m._triangles)return m._triangles;const tris=[];
 for(let pi=0;pi<m.parts.length;pi++){const part=m.parts[pi],normals=partNormals(part);
  for(let j=0;j<part.faces.length;j++){const f=part.faces[j];for(const triangle of triangulate(f.i,part.v))for(const i of triangle)tris.push({p:part.v[i],n:normals[j][f.i.indexOf(i)],f,pi});}
 }return m._triangles=tris;
}
const hexRGB=h=>{const n=parseInt(h.slice(1,7),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
// Front wheels (parts near a front tyre centre) are stored after the body as separate ranges,
// so they can be drawn turned by the steering angle about their own vertical axis.
function frontWheelGroups(m){if(m.bike)return [];const tires=m.parts.filter(p=>p.tire).map(p=>p.tire);/* all four: rear ones too, for the motion blur */if(!tires.length)return [];
 return tires.map(t=>{const parts=new Set();m.parts.forEach((p,i)=>{if(p.component!=='wheel'&&!p.tire)return;let c=[0,0,0];for(const v of p.v){c[0]+=v[0];c[1]+=v[1];c[2]+=v[2];}c=c.map(x=>x/p.v.length);if(Math.hypot(c[0]-t.center[0],c[1]-t.center[1],c[2]-t.center[2])<t.radius*1.05)parts.add(i);});return {center:t.center,parts};});}
function staticBuffer(g,m){if(m._vbo&&m._vbo.gl===g.gl)return m._vbo;const t0=performance.now(),r=staticBufferRaw(g,m);perfNote('upload '+(m.__lod?m.__lod.id+':'+m.__lod.detail:m.id||'?')+(m.__far===undefined&&!m.__lod?' (proxy)':''),t0);return r;}
function staticBufferRaw(g,m){const gl=g.gl;if(m._vbo&&m._vbo.gl===gl)return m._vbo;const all=smoothNormals(m),groups=frontWheelGroups(m),gOf=new Map();groups.forEach((gr,k)=>gr.parts.forEach(pi=>gOf.set(pi,k)));
 const order=[all.filter(v=>!gOf.has(v.pi))],ranges=[];groups.forEach((gr,k)=>order.push(all.filter(v=>gOf.get(v.pi)===k)));
 let start=order[0].length;groups.forEach((gr,k)=>{ranges.push({first:start,count:order[k+1].length,center:gr.center,front:gr.center[2]>0});start+=order[k+1].length;});
 const tris=order.flat(),n=tris.length,d=new Float32Array(n*13),cc=new Map();
 const col=(f,brake)=>{const c=material(m,f,brake),k=c+(brake?'b':'');let r=cc.get(k);if(!r){r=hexRGB(c);cc.set(k,r);}return r;};
 for(let k=0;k<n;k++){const v=tris[k],o=k*13,f=v.f,a=col(f,false),b=col(f,true);d[o]=v.p[0];d[o+1]=v.p[1];d[o+2]=v.p[2];d[o+3]=v.n[0];d[o+4]=v.n[1];d[o+5]=v.n[2];d[o+6]=a[0];d[o+7]=a[1];d[o+8]=a[2];d[o+9]=f.unlit||['tail','head','plate'].includes(f.material)?1:GLOSS[f.material]??.5;d[o+10]=b[0];d[o+11]=b[1];d[o+12]=b[2];}
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);m._vbo={gl,buffer,count:n,bytes:d.byteLength,bodyCount:order[0].length,wheels:ranges};
 // Keep GPU memory bounded (paint changes in the garage create new meshes): free the oldest buffers past ~192 MB.
 VBO_LRU.push(m);VBO_BYTES+=d.byteLength;while(VBO_BYTES>192e6&&VBO_LRU.length>1){const old=VBO_LRU.shift();if(old._vbo){VBO_BYTES-=old._vbo.bytes;old._vbo.gl.deleteBuffer(old._vbo.buffer);old._vbo=null;}}
 return m._vbo;}
const VBO_LRU=[];let VBO_BYTES=0;
// The game's camera is a perspective projection whose clip coordinates are affine in the
// vehicle's local coordinates (exact for a straight road under the car, very close on a
// bend), so a 4x4 matrix fitted from four points reproduces it; a fifth and the bounds corners
// verify the fit, and anything outside tolerance falls back to the per-vertex path.
function drawGPUStatic(ctx,m,project,depth,options,g){
 const S=g.static;if(!S||!m.bounds)return false;const b=m.bounds,cx=(b.min[0]+b.max[0])/2,cy=(b.min[1]+b.max[1])/2,cz=(b.min[2]+b.max[2])/2;
 const corners=[];for(const x of [b.min[0],b.max[0]])for(const y of [b.min[1],b.max[1]])for(const z of [b.min[2],b.max[2]])corners.push([x,y,z]);
 const sp=[],dp=[];let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity,minD=Infinity;
 for(const c of corners){const p=project(c),d=depth(c);if(!p||!Number.isFinite(p[0]+p[1])||!(d>0))return false;sp.push(p);dp.push(d);minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1]);minD=Math.min(minD,d);}
 const W=options.width||ctx.canvas.width,H=options.height||ctx.canvas.height;
 const left=Math.max(-20,Math.floor(minX)-3),top=Math.max(-20,Math.floor(minY)-3),right=Math.min(W+20,Math.ceil(maxX)+3),bottom=Math.min(H+20,Math.ceil(maxY)+3),w=right-left,h=bottom-top;if(w<1||h<1)return true;
 /* Depth planes fitted tightly around this car (its bounding-box depths, 3% margin). The near plane used to sit at a
    quarter of the car's distance, which left the car itself only ~1/9 of the depth buffer: decals and trim 1-2 mm off
    the body (window frames, bed covers, arch covers, mirrors) z-fought and showed through the body on 16-bit depth. */
 const sx=2/w,sy=2/h,dLo=Math.max(.00001,minD*.97),dHi=Math.max(...dp)*1.03+.001,zb=-2/(1/dLo-1/dHi),za=1-zb/dHi;
 const clip=(p)=>{const q=project(p),d=depth(p);if(!q||!(d>0))return null;return [((q[0]-left)*sx-1)*d,(1-(q[1]-top)*sy)*d,za*d+zb,d];};
 const o=[cx,cy,cz],c0=clip(o);if(!c0)return false;const cols=[];for(let i=0;i<3;i++){const p=o.slice();p[i]+=1;const c=clip(p);if(!c)return false;cols.push(c.map((v,k)=>v-c0[k]));}
 const M=new Float32Array(16);for(let r=0;r<4;r++){M[r]=cols[0][r];M[4+r]=cols[1][r];M[8+r]=cols[2][r];M[12+r]=c0[r]-cols[0][r]*cx-cols[1][r]*cy-cols[2][r]*cz;}
 // verify at every bounds corner: predicted screen position within 1 px of the real projection
 for(let k=0;k<8;k++){const p=corners[k];const X=M[0]*p[0]+M[4]*p[1]+M[8]*p[2]+M[12],Y=M[1]*p[0]+M[5]*p[1]+M[9]*p[2]+M[13],Wc=M[3]*p[0]+M[7]*p[1]+M[11]*p[2]+M[15];if(!(Wc>0))return false;const px=((X/Wc)+1)/sx+left,py=(1-Y/Wc)/sy+top;if(Math.abs(px-sp[k][0])>1||Math.abs(py-sp[k][1])>1){if(typeof window!=='undefined')window.__gpuMiss=(window.__gpuMiss||0)+1;return false;}}if(typeof window!=='undefined')window.__gpuHit=(window.__gpuHit||0)+1;
 const nt=options.normalTransform,NM=new Float32Array(9);for(let i=0;i<3;i++){const e=[0,0,0];e[i]=1;const r=nt?nt(e):e;NM[i*3]=r[0];NM[i*3+1]=r[1];NM[i*3+2]=r[2];}
 const {canvas,gl}=g,vbo=staticBuffer(g,m);
 recordWebGL(g,vbo.count);
 const ratio=Math.min(options.ratio||1.25,1400/w,1000/h),cw=Math.max(1,Math.round(w*ratio)),ch=Math.max(1,Math.round(h*ratio));
 if(canvas.width<cw||canvas.height<ch){canvas.width=Math.max(canvas.width,Math.min(2048,Math.ceil(cw/256)*256));canvas.height=Math.max(canvas.height,Math.min(2048,Math.ceil(ch/256)*256));}
 gl.viewport(0,0,cw,ch);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,cw,ch);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.useProgram(S.program);gl.bindBuffer(gl.ARRAY_BUFFER,vbo.buffer);const A=S.attr;
 for(const [a,size,off] of [[A.pos,3,0],[A.normal,3,12],[A.color,4,24],[A.brakeColor,3,40]]){if(a<0)continue;gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,size,gl.FLOAT,false,52,off);}
 gl.uniformMatrix4fv(S.M,false,M);gl.uniformMatrix3fv(S.NM,false,NM);gl.uniform1f(S.brake,options.brake?1:0);
 const steer=Math.max(-.6,Math.min(.6,options.steer||0)),blur=Math.max(0,Math.min(1,options.wheelBlur||0));if(S.blur)gl.uniform1f(S.blur,0);
 if(!vbo.wheels.length||(Math.abs(steer)<1e-4&&!(blur>0)))gl.drawArrays(gl.TRIANGLES,0,vbo.count);
 else{gl.drawArrays(gl.TRIANGLES,0,vbo.bodyCount);const cs=Math.cos(steer),sn=Math.sin(steer);if(S.blur)gl.uniform1f(S.blur,blur);
  for(const w of vbo.wheels){if(!w.front||Math.abs(steer)<1e-4){gl.uniformMatrix4fv(S.M,false,M);gl.uniformMatrix3fv(S.NM,false,NM);gl.drawArrays(gl.TRIANGLES,w.first,w.count);continue;}const [cx,,cz]=w.center;// A = T(c)·Ry·T(-c); Ry turns the wheel's forward (+z) toward +x for a right turn
   const A=[cs,0,-sn,0, 0,1,0,0, sn,0,cs,0, cx-cs*cx-sn*cz,0,cz+sn*cx-cs*cz,1],MW=new Float32Array(16);
   for(let c=0;c<4;c++)for(let r=0;r<4;r++){let v=0;for(let k=0;k<4;k++)v+=M[k*4+r]*A[c*4+k];MW[c*4+r]=v;}
   const NW=new Float32Array(9),R=[cs,0,-sn, 0,1,0, sn,0,cs];for(let c=0;c<3;c++)for(let r=0;r<3;r++){let v=0;for(let k=0;k<3;k++)v+=NM[k*3+r]*R[c*3+k];NW[c*3+r]=v;}
   gl.uniformMatrix4fv(S.M,false,MW);gl.uniformMatrix3fv(S.NM,false,NW);gl.drawArrays(gl.TRIANGLES,w.first,w.count);}if(S.blur)gl.uniform1f(S.blur,0);}
 for(const a of [A.pos,A.normal,A.color,A.brakeColor])if(a>=0)gl.disableVertexAttribArray(a);
 gl.useProgram(g.program);gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);for(const [name,size,offset] of [['position',4,0],['normal',3,16],['color',4,28]]){const a=gl.getAttribLocation(g.program,name);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,size,gl.FLOAT,false,44,offset);}
 ctx.drawImage(canvas,0,canvas.height-ch,cw,ch,left,top,w,h);return true;
}
function drawGPU(ctx,m,project,depth,options){
 let renderer;try{renderer=gpuRenderer();}catch{return false;}if(!renderer)return false;
 if(!options.noStatic&&drawGPUStatic(ctx,m,project,depth,options,renderer)){gpuStats.static++;return true;}gpuStats.fallback++;
 const {canvas,gl,buffer}=renderer,triangles=smoothNormals(m),points=new Map();for(const v of triangles)if(!points.has(v.p))points.set(v.p,{p:project(v.p),z:depth(v.p)});
 let maximumDepth=0,minimumDepth=Infinity,minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 for(const v of points.values())if(v.p&&Number.isFinite(v.p[0]+v.p[1])){if(v.z>0){minimumDepth=Math.min(minimumDepth,v.z);maximumDepth=Math.max(maximumDepth,v.z);}minX=Math.min(minX,v.p[0]);minY=Math.min(minY,v.p[1]);maxX=Math.max(maxX,v.p[0]);maxY=Math.max(maxY,v.p[1]);}
 if(minX===Infinity)return true;
 const near=Math.max(.00001,Number.isFinite(minimumDepth)?minimumDepth*.25:.01),fLo=Math.max(.00001,Number.isFinite(minimumDepth)?minimumDepth*.97:.01),fHi=Math.max(fLo*1.01,maximumDepth*1.03+.001),fzb=-2/(1/fLo-1/fHi),fza=1-fzb/fHi/* tight depth planes, as in drawGPUStatic */,mapped=triangles.map(v=>points.get(v.p).p);
 const W=options.width||ctx.canvas.width,H=options.height||ctx.canvas.height;
 const left=Math.max(-20,Math.floor(minX)-3),top=Math.max(-20,Math.floor(minY)-3),right=Math.min(W+20,Math.ceil(maxX)+3),bottom=Math.min(H+20,Math.ceil(maxY)+3);
 const w=right-left,h=bottom-top;if(w<1||h<1)return true;
 // The offscreen canvas only ever grows; each car renders into a corner region of it.
 // Resizing it per call reallocated the GPU buffers ~30 times a frame.
 const ratio=Math.min(options.ratio||1.25,1400/w,1000/h),cw=Math.max(1,Math.round(w*ratio)),ch=Math.max(1,Math.round(h*ratio));
 if(canvas.width<cw||canvas.height<ch){canvas.width=Math.max(canvas.width,Math.min(2048,Math.ceil(cw/256)*256));canvas.height=Math.max(canvas.height,Math.min(2048,Math.ceil(ch/256)*256));}
 gl.viewport(0,0,cw,ch);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,cw,ch);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const data=m._gpuData||(m._gpuData=new Float32Array(triangles.length*11)),updateColor=m._brake!==!!options.brake;
 // Allocation-free fill: per-vertex values written straight into the typed array.
 const nt=options.normalTransform,nCache=new Map(),sx=2/w,sy=2/h;
 for(let j=0;j<triangles.length;j+=3){const hidden=!mapped[j]||!mapped[j+1]||!mapped[j+2];for(let k=j;k<j+3;k++){const v=triangles[k],p=mapped[k],off=k*11;
  if(hidden){data[off]=2;data[off+1]=2;data[off+2]=2;data[off+3]=1;}else{const z=Math.max(near*1.001,points.get(v.p).z);data[off]=((p[0]-left)*sx-1)*z;data[off+1]=(1-(p[1]-top)*sy)*z;data[off+2]=fza*z+fzb;data[off+3]=z;}
  let n=v.n;if(nt){let c=nCache.get(n);if(!c){c=nt(n);nCache.set(n,c);}n=c;}data[off+4]=n[0];data[off+5]=n[1];data[off+6]=n[2];
  if(updateColor){const col=material(m,v.f,options.brake),n=parseInt(col.slice(1,7),16);data.set([(n>>16&255)/255,(n>>8&255)/255,(n&255)/255,v.f.unlit||['tail','head','plate'].includes(v.f.material)?1:GLOSS[v.f.material]??.5],off+7);}
 }}m._brake=!!options.brake;
 recordWebGL(renderer,data.length/11);
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,data.length/11);ctx.drawImage(canvas,0,canvas.height-ch,cw,ch,left,top,w,h);return true;
}
const CPU_LIGHT=norm([-.45,.85,-.4]);
// Tail-lamp glow: lit lamp surfaces are grouped into clusters once per mesh, then each
// cluster facing the camera gets a soft additive halo (stronger under braking).
function glowClusters(m){if(m._glow)return m._glow;const out=[];
 for(const p of m.parts){const f=p.faces.filter(f=>f.material==='tail'&&f.color!=='#a82230');/* skip side reflectors */if(!f.length||f.length<p.faces.length*.5)continue;
  let c=[0,0,0],n=[0,0,0],k=0;for(const face of f){for(const i of face.i){c=add(c,p.v[i]);k++;}n=add(n,face.normal);}c=c.map(x=>x/k);n=norm(n);if(n[2]>-.3)continue;// rear-facing lamps only
  let r=0,x0=Infinity,x1=-Infinity;for(const face of f)for(const i of face.i){r=Math.max(r,Math.hypot(p.v[i][0]-c[0],p.v[i][1]-c[1]));x0=Math.min(x0,p.v[i][0]);x1=Math.max(x1,p.v[i][0]);}
  // A wide light bar becomes a row of small glows instead of one big haze.
  if(x1-x0>.3){const k2=Math.ceil((x1-x0)/.15);for(let j=0;j<k2;j++)out.push({c:[mix(x0+.06,x1-.06,k2>1?j/(k2-1):.5),c[1],c[2]],n,r:.08,w:1});continue;}
  const near=out.find(q=>Math.hypot(q.c[0]-c[0],q.c[1]-c[1],q.c[2]-c[2])<.16);
  if(near){const t=near.w/(near.w+1);near.c=near.c.map((x,j)=>x*t+c[j]*(1-t));near.r=Math.max(near.r,r,Math.hypot(near.c[0]-c[0],near.c[1]-c[1])+r*.6);near.n=norm(add(near.n.map(x=>x*near.w),n));near.w++;}
  else out.push({c,n,r:Math.max(r,.03),w:1});}
 return m._glow=out;}
function drawGlow(ctx,m,project,options){if(options.glow===false)return;const cl=glowClusters(m);if(!cl.length)return;const nt=options.normalTransform;
 ctx.save();ctx.globalCompositeOperation='lighter';
 for(const g of cl){const n=nt?nt(g.n):g.n;if(n[2]>.15)continue;const a=project(g.c),b=project(add(g.c,[g.r,0,0])),e=project(add(g.c,[0,g.r,0]));if(!a||!b||!e)continue;
  const pr=Math.max(Math.hypot(b[0]-a[0],b[1]-a[1]),Math.hypot(e[0]-a[0],e[1]-a[1])),R=Math.max(2.5,pr*(options.brake?2.4:1.8)),face=Math.min(1,Math.max(0,-n[2]+.15)),al=(options.brake?.55:.32)*face;
  if(!(R<400)||al<.02)continue;const gr=ctx.createRadialGradient(a[0],a[1],0,a[0],a[1],R);gr.addColorStop(0,`rgba(255,70,50,${al})`);gr.addColorStop(.35,`rgba(255,30,20,${al*.45})`);gr.addColorStop(1,'rgba(255,0,0,0)');
  ctx.fillStyle=gr;ctx.beginPath();ctx.arc(a[0],a[1],R,0,PI*2);ctx.fill();}
 ctx.restore();}
// Surface finish per material for the GPU shader (see its colour-alpha note).
const GLOSS={paint:.5,accent:.5,wheel:.5,brake:.3,trim:.3,glass:.7,clear:.7,metal:.85,rubber:0,grille:0,seam:0,under:0,well:0};
function draw(ctx,m,project,depth,options={}){
 if(!(arguments[4]&&arguments[4].fullDetail))m=lodFor(m,project);
 if(!options.cpu&&!m.blocky&&drawGPU(ctx,m,project,depth,options)){drawGlow(ctx,m,project,options);return;}
 // 2D painter: each shared vertex is projected once; fill colours are cached per shade step.
 const visible=[],light=CPU_LIGHT,pc=new Map(),P=q=>{let r=pc.get(q);if(r===undefined){const s=project(q);r=s&&Number.isFinite(s[0]+s[1])?[s[0],s[1],depth(q)]:null;pc.set(q,r);}return r;};
 for(const f of faces(m)){const pts=[];let ok=true,d=0;for(const q of f.points){const r=P(q);if(!r){ok=false;break;}pts.push(r);d+=r[2];}if(!ok)continue;
  let area=0;for(let a=0;a<pts.length;a++){const p=pts[a],q=pts[(a+1)%pts.length];area+=p[0]*q[1]-q[0]*p[1];}if(!f.twoSided&&area<=0)continue;visible.push({f,pts,depth:d/pts.length,big:Math.abs(area)>24});}
 visible.sort((a,b)=>b.depth-a.depth);const nt=options.normalTransform,cache=m._shadeCache||(m._shadeCache=new Map());ctx.lineWidth=.45;ctx.lineJoin='miter';
 for(const {f,pts,big} of visible){if(frameStats.active)frameStats.canvasTris+=pts.length-2;const n=nt?nt(f.normal):f.normal,isLight=f.unlit||f.material==='head'||f.material==='tail';let k=isLight?1:.56+.43*Math.max(0,dot(n,light));if(f.material==='glass')k=.75+.3*Math.max(0,n[1]);
  const base=material(m,f,options.brake),key=base+(Math.round(k*50));let col=cache.get(key);if(!col){col=shade(base,Math.round(k*50)/50);cache.set(key,col);}
  ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let a=1;a<pts.length;a++)ctx.lineTo(pts[a][0],pts[a][1]);ctx.closePath();ctx.fill();if(big){ctx.strokeStyle=col;ctx.stroke();}}
 drawGlow(ctx,m,project,options);
}
Object.assign(V,{warm,warmProxy,trackVariant,gpuStats,frameStats,beginFrameStats,endFrameStats,lodFor,configs:C,editions,get,forget,cargo,faces,draw,material,shade,build,triangulate,rendererStatus:()=>gpu?.gl?'WebGL depth rendering':'Canvas fallback',vector:{dot,cross,norm,sub}});
V.riderPose=name=>RIDER_POSES[name]||RIDER_POSES.sport;/* v110.62: vehicle-rider.mjs uses the same pose points */
root.VehicleModels=V;if(typeof module!=='undefined')module.exports=V;
})(typeof window==='undefined'?globalThis:window);
