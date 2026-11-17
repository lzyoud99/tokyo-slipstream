'use strict';
const {items,shore,bounds}=GROVE_MAP;
const map=document.querySelector('#map'),detail=document.querySelector('#detail');
const ns='http://www.w3.org/2000/svg';
const origin=[-80.24,25.73], project=([lon,lat])=>[(lon-origin[0])*100250,(origin[1]-lat)*110820];
const geographic=([x,y])=>[origin[0]+x/100250,origin[1]-y/110820];
const element=(name,attrs,parent=map)=>{const e=document.createElementNS(ns,name);for(const [key,value] of Object.entries(attrs))e.setAttribute(key,value);parent.append(e);return e;};
const coord=p=>project(p).map(n=>n.toFixed(2)).join(',');
const path=(rings,close=false)=>rings.filter(r=>r.length>1).map(r=>'M'+r.map(coord).join('L')+(close?'Z':'')).join(' ');
const localPath=(points,close=false)=>'M'+points.map(p=>p.join(',')).join('L')+(close?'Z':'');
const {highway,east,southBoundary,airport,junctions}=GROVE_GAME_LAYOUT;
const outline=[...highway.map(([x,y])=>[x-15,y]),...southBoundary,[east,highway[0][1]]];
const definitions=element('defs',{});
const clip=element('clipPath',{id:'world-outline'},definitions);
element('path',{d:localPath(outline,true)},clip);
const roadClip=element('clipPath',{id:'street-outline'},definitions);
element('path',{d:localPath([...highway.map(([x,y])=>[x+18,y]),...southBoundary,[east,highway[0][1]]],true)},roadClip);
const district=element('g',{'clip-path':'url(#world-outline)'});
element('path',{d:localPath(outline,true),fill:'#185169'},district);
function insideOutline([x,y]){
 let inside=false;
 for(let i=0,j=outline.length-1;i<outline.length;j=i++){
  const [ax,ay]=outline[i],[bx,by]=outline[j];
  if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
 }
 return inside;
}
function onAirport([x,y]){
 const [left,top,width,height]=airport.site;
 return x>=left&&x<=left+width&&y>=top&&y<=top+height;
}
const layers={};
const layer=(id,label,enabled=true,parent=district)=>{
 const g=element('g',{},parent);layers[id]=g;
 if(label){const l=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=enabled;input.addEventListener('change',()=>g.style.display=input.checked?'':'none');l.append(input,' '+label);document.querySelector('.filters').append(l);g.style.display=enabled?'':'none';}
 return g;
};
const land=layer('land'), coast=shore.find(p=>p.length>100), islands=shore.filter(p=>p.length>3&&p[0].join()===p.at(-1).join());
const [west,south,eastLon,north]=bounds;
element('path',{d:path([[...coast,[eastLon+.06,north+.04],[west-.04,north+.04],[west-.04,south-.03],coast[0]],...islands],true),fill:'#354b45',stroke:'#a1c0ab','stroke-width':1.6},land);
layer('water','Water and marinas');layer('green','Parks and open space');layer('parking','Parking');
layer('building','Building footprints');layer('path','Paths');layer('dock','Docks and piers');layer('road','Roads');
layers.road.setAttribute('clip-path','url(#street-outline)');
layer('access',null);layer('labels','Street and landmark names');
layer('place','Shops and services',false);layer('game','Game locations');
const style={water:['#215b72','#4a8292',1],marina:['none','#82c2bd',1.8],green:['#486b4b','#65876a',.6],parking:['#64756e','#8a9a8a',.6],building:['#c0b29b','#ded1b9',.55],path:['none','#92a59b',1.4],dock:['#d0c2a4','#eadfc5',2.1]};
const priority=/^(CocoWalk|Peacock Park|Regatta Park|Dinner Key Marina|Dinner Key Picnic Islands|West Islands Park|Monty.s Raw Bar|Bayshore Club Bar & Grill|Coral Reef Yacht Club|Shake.A.Leg Miami|Grove Harbour Marina|The Fresh Market|Regatta Harbour|Grove at Grand Bay|US Sailing Center|The Barnacle Historic State Park)$/i;
const overviewLabels=/^(CocoWalk|Peacock Park|Regatta Park|Dinner Key Marina|Dinner Key Picnic Islands|South Bayshore Drive)$/i;
const bayshoreBusinesses=/^(Sushi Maki|Courtyard Miami Coconut Grove)$/i;
const street=/^(South Bayshore Drive|Grand Avenue|Main Highway|Tigertail Avenue|Pan American Drive|Aviation Avenue|Chart House Drive|McFarlane Road|Southwest 27th Avenue|Mary Street|Darwin Street|Lincoln Avenue)$/i;
const midpoint=i=>{const p=i.p[0],a=typeof p[0]==='number'?[p]:p;return a[Math.floor((a.length-1)/2)]};
const frontage=/^(South Bayshore Drive|Grand Avenue|McFarlane Road|Main Highway|Pan American Drive|Aviation Avenue|Chart House Drive)$/i;
const frontageSegments=items.filter(i=>i.k==='road'&&frontage.test(i.t.name??'')).flatMap(i=>{
 const points=i.p[0].map(project);
 return points.slice(1).map(([x,y],index)=>{
  const [sx,sy]=points[index],dx=x-sx,dy=y-sy;
  return {sx,sy,dx,dy,lengthSquared:dx*dx+dy*dy};
 }).filter(s=>s.lengthSquared>0);
});
function nearFrontage([x,y]){
 return frontageSegments.some(({sx,sy,dx,dy,lengthSquared})=>{
  const t=Math.max(0,Math.min(1,((x-sx)*dx+(y-sy)*dy)/lengthSquared));
  return (x-sx-dx*t)**2+(y-sy-dy*t)**2<=36**2;
 });
}
function keepBuilding(i,point){
 const {name,building,shop,amenity,tourism}=i.t;
 const residence=/^(house|detached|semidetached_house|bungalow|terrace|residential|cabin)$/i.test(building??'');
 return Boolean(name||shop||amenity||tourism)||(!residence&&nearFrontage(point));
}
const itemsByName=new Map();
const roadLabels=new Map();
for(const i of items){
 const name=i.t.name,p=i.p[0];if(!p?.length)continue;
 const selectedPoint=project(midpoint(i));
 const visiblePoint=insideOutline(selectedPoint)&&!onAirport(selectedPoint);
 if(name&&visiblePoint&&!itemsByName.has(name))itemsByName.set(name,i);
 if(i.k==='road'){
  const h=i.t.highway, major=/primary|secondary|tertiary/.test(h), width=major?9:h==='service'?2.5:5;
  const bayshore=name==='South Bayshore Drive';
  element('path',{d:path(i.p),fill:'none',stroke:bayshore?'#e8b56d':major?'#c6cabd':'#9eac9e','stroke-width':bayshore?11:width,'stroke-linejoin':'round','stroke-linecap':'round'},layers.road);
  if(visiblePoint&&street.test(name??'') && p.length>(roadLabels.get(name)?.p[0].length??0))roadLabels.set(name,i);
 }else if(style[i.k]&&i.id[0]!=='n'){
  if(i.k==='building'&&(!visiblePoint||!keepBuilding(i,selectedPoint)))continue;
  const [fill,stroke,width]=style[i.k];
  element('path',{d:path(i.p,p[0].join()===p.at(-1).join()),fill:p[0].join()===p.at(-1).join()?fill:'none',stroke,'stroke-width':width,'fill-rule':'evenodd','data-feature':i.id},layers[i.k==='marina'?'water':i.k]);
 }
 if(name&&visiblePoint&&!bayshoreBusinesses.test(name)&&(i.t.shop||i.k==='place'||['restaurant','cafe','fuel','pharmacy'].includes(i.t.amenity))){
  pin(i,layers.place,'#eaa674',false);
 }
}
function label(name,p,parent,cls,size=14,offset=[7,-7]){const [x,y]=project(p);element('text',{x:x+offset[0],y:y+offset[1],class:cls,'font-size':size,style:'--label-size:'+size+'px'},parent).textContent=name;}
function pin(i,parent,color,show,description){
 const p=midpoint(i); if(!p)return;
 const [x,y]=project(p), name=i.t.name;
 const e=element('circle',{cx:x,cy:y,r:show?5:3.1,fill:color,stroke:'#182723','stroke-width':1.2,class:'pin',tabindex:0,'aria-label':name},parent);
 element('title',{},e).textContent=name;
 const select=()=>{detail.textContent=description??name+' · '+(i.t.shop??i.t.amenity??i.t.tourism??i.t.leisure??i.k).replaceAll('_',' ');};
 e.addEventListener('click',select);e.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')select();});
 if(show){
  const cls=parent===layers.game?'site-label':overviewLabels.test(name)?'':'detail-label';
  label(name,p,parent,cls,parent===layers.game?15:13);
 }
}
function infrastructureLine(points,color,width,dash,parent=layers.access){
 const attrs={d:localPath(points),fill:'none',stroke:color,'stroke-width':width,'stroke-linejoin':'round','stroke-linecap':'round'};
 if(dash)attrs['stroke-dasharray']=dash;
 return element('path',attrs,parent);
}
function airportRect([x,y,width,height],attrs,parent=layers.access){
 return element('rect',{x,y,width,height,...attrs},parent);
}
function gamePin(name,point,description){
 pin({p:[geographic(point)],t:{name}},layers.game,'#ffd374',true,description);
}
infrastructureLine(highway,'#10242b',32).id='i95-edge';
infrastructureLine(highway,'#8dbec5',25);
infrastructureLine(highway,'#475b63',20);
infrastructureLine(highway,'#f5d18a',1.6);
for(const junction of junctions){
 infrastructureLine(junction.road,'#12262c',13);
 infrastructureLine(junction.road,'#a8c8c6',8);
 gamePin(junction.name,junction.anchor,'Planned I-95 interchange · Road access to and from '+junction.name.split(' · ')[1]+'.');
}
const grass=element('pattern',{id:'airfield-grass',width:27,height:27,patternUnits:'userSpaceOnUse',patternTransform:'rotate(-3)'},definitions);
airportRect([0,0,27,27],{fill:'#4a6549'},grass);
airportRect([0,0,12,27],{fill:'#3e583f',opacity:.47},grass);
const concrete=element('pattern',{id:'apron-concrete',width:14,height:14,patternUnits:'userSpaceOnUse'},definitions);
airportRect([0,0,14,14],{fill:'#697a7b'},concrete);
element('path',{d:'M0 14V0H14',fill:'none',stroke:'#3f5255','stroke-width':.42},concrete);
airportRect(airport.site,{id:'airport-site',fill:'url(#airfield-grass)',stroke:'#819785','stroke-width':1.7});
airportRect(airport.site.map((value,i)=>value+(i<2?5:-10)),{fill:'none',stroke:'#243b31','stroke-width':1,'stroke-dasharray':'2 3'});
airportRect(airport.cargoApron,{fill:'url(#apron-concrete)',stroke:'#808f88','stroke-width':.8});
element('path',{d:localPath(airport.apron,true),fill:'url(#apron-concrete)',stroke:'#9da49a','stroke-width':1.15},layers.access);
airportRect(airport.parking,{fill:'#444e50',stroke:'#84918a','stroke-width':.8});
const [parkingX,parkingY,parkingWidth,parkingHeight]=airport.parking;
for(let y=parkingY+3;y<parkingY+parkingHeight;y+=4){
 infrastructureLine([[parkingX+2,y],[parkingX+7,y]],'#abb2a9',.6);
 infrastructureLine([[parkingX+parkingWidth-7,y],[parkingX+parkingWidth-2,y]],'#abb2a9',.6);
}
for(const taxiway of airport.taxiways)infrastructureLine(taxiway,'#242f32',11);
for(const taxiway of airport.taxiways)infrastructureLine(taxiway,'#5c6967',8);
for(const taxiway of airport.taxiways)infrastructureLine(taxiway,'#eacc79',.85);
for(const {ends,from,to,width} of airport.runways){
 const dx=to[0]-from[0],dy=to[1]-from[1],length=Math.hypot(dx,dy);
 const id='airport-runway-'+ends.join('-').toLowerCase();
 const heading=Math.atan2(dy,dx)*180/Math.PI;
 const group=element('g',{id,'aria-label':'Runway '+ends.join('/'),transform:'translate('+from.join(' ')+') rotate('+heading+')'},layers.access);
 airportRect([-5,-width/2-3,length+10,width+6],{fill:'#52635e',rx:1},group);
 airportRect([0,-width/2,length,width],{fill:'#202c32',stroke:'#151f24','stroke-width':.65},group);
 for(const side of [-1,1]){
  const y=side*(width/2-1);
  infrastructureLine([[0,y],[length,y]],'#c6d0c9',.52,null,group);
  infrastructureLine([[4,y+side*2],[length-4,y+side*2]],'#b0c7b3',.65,'1 9',group);
 }
 infrastructureLine([[35,0],[length-35,0]],'#e8eee7',1.1,'9 8',group);
 for(const [i,x] of [5,length-13].entries()){
  for(let stripe=-2;stripe<=2;stripe++){
   infrastructureLine([[x,stripe*2],[x+8,stripe*2]],'#e8eee7',.9,null,group);
  }
  element('text',{x:i?length-24:24,y:3,'text-anchor':'middle',
   class:'runway-end detail-label',style:'--label-size:9px'},group).textContent=ends[i];
 }
}
function airportRoof([x,y,width,height],fill){
 airportRect([x+2,y+3,width,height],{fill:'#192929',opacity:.65,rx:1});
 airportRect([x,y,width,height],{fill,stroke:'#b8c7be','stroke-width':.75,rx:1});
 airportRect([x+2,y+2,width-4,2],{fill:'#f2e9cb',opacity:.55});
}
for(const hangar of airport.hangars)airportRoof(hangar,'#838b86');
for(const {roof,gates} of airport.concourses){
 infrastructureLine(roof.map(([x,y])=>[x+1.6,y+2.4]),'#394947',12);
 infrastructureLine(roof,'#a5aca6',10);
 infrastructureLine(roof,'#d9dfd2',4);
 for(const [x,y] of gates){
  infrastructureLine([[x,y+4],[x+3,y+12],[x+8,y+12]],'#cbd3c5',2.1);
  infrastructureLine([[x+10,y+10],[x+10,y+21]],'#e8c979',.72,'2 1.5');
  element('path',{d:'M0 -8 Q2 -7 2 -4 V-2 L10 3 V5 L2 3 L1 8 L5 10 V11 L0 10 L-5 11 V10 L-1 8 L-2 3 L-10 5 V3 L-2 -2 V-4 Q-2 -7 0 -8Z',
   transform:'translate('+(x+11)+' '+(y+17)+') rotate(18) scale(.62)',fill:'#e4e8de',stroke:'#314649','stroke-width':.7},layers.access);
 }
}
airportRoof(airport.terminal,'#bdc7bc');
const [terminalX,terminalY,terminalWidth]=airport.terminal;
for(let x=terminalX+8;x<terminalX+terminalWidth-6;x+=12){
 airportRect([x,terminalY+9,7,16],{fill:'#718789',opacity:.8,rx:1});
}
for(const road of [airport.terminalRoad,airport.highwayRoad]){
 infrastructureLine(road,'#24343a',13);
 infrastructureLine(road,'#667d7c',8.5);
 infrastructureLine(road,'#d0d5ba',.8,'5 4');
}
infrastructureLine([[-469,992],[-487,992]],'#7b8c86',5);
label('Terminal',geographic([-640,934]),layers.access,'street-label detail-label',13);
label('Cargo',geographic([-1090,832]),layers.access,'street-label detail-label',12);
label('I-95',geographic([665,-640]),layers.access,'site-label',19);
gamePin('Miami International Airport',[-1010,775],'Planned airport south of Regatta Park. Drive in from I-95 or Main Highway. Runways 08L/26R, 08R/26L, 09/27, and 12/30 connect to taxiways and the apron for future plane gameplay.');
gamePin('Airport exit',airport.highwayRoad[0],'Planned road link from I-95 to the airport terminal.');
element('path',{id:'district-boundary',d:localPath(outline,true),fill:'none',stroke:'#9ac2be','stroke-width':1.3,'pointer-events':'none'});
for(const [name,i] of roadLabels)label(name,midpoint(i),layers.labels,overviewLabels.test(name)?'street-label':'street-label detail-label',12);
for(const [name,i] of itemsByName)if(priority.test(name)){
 const matches=items.filter(item=>item.t.name===name);
 const preferred=matches.find(item=>item.k==='marina')??i;
 pin(preferred,layers.labels,'#87d7c7',true);
}
for(const [name,i] of itemsByName)if(bayshoreBusinesses.test(name)){
 const address=[i.t['addr:housenumber'],i.t['addr:street']].filter(Boolean).join(' ');
 const note=i.id==='reference-sushi-maki'?' · Approximate storefront pin':'';
 pin(i,layers.labels,'#eaa674',true,[name,address].filter(Boolean).join(' · ')+note);
}
const condo=items.find(i=>i.id==='w1529521451');
pin({...condo,t:{name:'Player garage · Grove at Grand Bay'}},layers.game,'#ffd374',true,'Proposed spawn at Grove at Grand Bay, 2669 South Bayshore Drive. The garage entrance and interior are fictional.');
pin({p:[[-80.2408,25.7294]],t:{name:'Auto shop · proposed'}},layers.game,'#ffd374',true,'Proposed fictional auto shop near Grand Avenue and Mary Street. Choose the exact parcel and driveway during blockout.');
label('BISCAYNE BAY',[-80.225,25.7235],layers.labels,'',21);
const box=(a,b)=>{const [x,y]=project(a),[u,v]=project(b);return [x,y,u-x,v-y];};
const focus=()=>box([-80.241,25.7346],[-80.227,25.7255]);
const waterfront=()=>[-550,-675,2040,1380];
const airportView=()=>[-1180,665,800,530];
const overview=()=>[-1230,-750,2850,1980];
const wide=()=>[-1230,highway[0][1]-60,east+1290,highway.at(-1)[1]-highway[0][1]+120];
let view=overview(),drag;
function redraw(){
 map.setAttribute('viewBox',view.join(' '));
 map.classList.toggle('overview',view[2]>=2100);
 const scale=Math.min(map.clientWidth/view[2],map.clientHeight/view[3]);
 map.style.setProperty('--label-min', (9/scale)+'px');
}
new ResizeObserver(redraw).observe(map);
function zoom(mult,point=[view[0]+view[2]/2,view[1]+view[3]/2]){
 if(view[2]*mult<90||view[2]*mult>9500)return;
 view=[point[0]+(view[0]-point[0])*mult,point[1]+(view[1]-point[1])*mult,view[2]*mult,view[3]*mult];redraw();
}
function locate(x,y){return new DOMPoint(x,y).matrixTransform(map.getScreenCTM().inverse());}
document.querySelector('#focus').onclick=()=>{view=focus();redraw();};
document.querySelector('#waterfront').onclick=()=>{view=waterfront();redraw();};
document.querySelector('#airport').onclick=()=>{view=airportView();redraw();};
document.querySelector('#wide').onclick=()=>{view=wide();redraw();};
document.querySelector('#plus').onclick=()=>zoom(.72);
document.querySelector('#minus').onclick=()=>zoom(1/.72);
map.addEventListener('wheel',e=>{e.preventDefault();const p=locate(e.clientX,e.clientY);zoom(e.deltaY<0?.86:1/.86,[p.x,p.y]);},{passive:false});
map.addEventListener('pointerdown',e=>{if(e.target.classList.contains('pin'))return;drag={id:e.pointerId,p:locate(e.clientX,e.clientY)};map.setPointerCapture(e.pointerId);});
map.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;const p=locate(e.clientX,e.clientY);view[0]+=drag.p.x-p.x;view[1]+=drag.p.y-p.y;redraw();});
for(const event of ['pointerup','pointercancel','lostpointercapture'])map.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null;});
redraw();
