// No runtime dependency for these checks. Run node --test Sources/*.cjs.
// Simulated telemetry, a Canvas command recorder, and the packaged JS itself.
// Chromium pixel and input tests are separate from these deterministic checks.
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const app=path.resolve(__dirname,'../runtime/resources/app');
const {ApexState}=require(path.join(app,'state.js'));
async function load(mobile){
 let draw,push,now=50,depth=0,labels=[],arcs=[],rects=[],errors=[];
 const nop=()=>{};
 const check=(...args)=>{for(const n of args)if(typeof n==='number'&&!Number.isFinite(n))throw Error('Non-finite Canvas input')};
 class Path{moveTo(...a){check(...a)}lineTo(...a){check(...a)}closePath(){}}
 const g={globalAlpha:1,save(){depth++},restore(){depth--},setTransform:check,
  createLinearGradient(...a){check(...a);return {addColorStop:check}},arc(...a){check(...a);arcs.push(a)},
  measureText:t=>({width:t.length*24}),fillText(t,x,y){check(x,y);labels.push(t)},
  fillRect(...a){check(...a);rects.push([...a,g.fillStyle])},
  rect:check,beginPath:nop,closePath:nop,moveTo:check,lineTo:check,scale:check,rotate:check,
  translate:check,clip:nop,stroke:nop,fill:nop,setLineDash:nop};
 const canvas={getContext:()=>g,parentNode:true,style:{}};
 const doc={hidden:false,body:{dataset:{device:mobile?'mobile':'desktop'}},documentElement:{dataset:{}},
   fonts:{load:async()=>true},getElementById:id=>id==='preview'?canvas:null};
 const env={document:doc,console:{error:e=>errors.push(e)},innerWidth:mobile?393:960,innerHeight:mobile?852:540,devicePixelRatio:1,
   performance:{now:()=>now},Path2D:Path,addEventListener:nop,requestAnimationFrame:cb=>{draw=cb},
   monitor:{onTelemetry:f=>{push=f},onControl:nop,reveal:nop,report:()=>errors.push('draw error')}};
 env.window=env;vm.createContext(env);
 for(const f of ['theme','kit','meridian','horizon-face','apex']){
  const file=path.join(app,'renderer/v5',f+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),env,{filename:file})
 }
 await env.mobileReady;
 assert.equal(canvas.width*9,canvas.height*16);
 if(mobile)assert.match(canvas.style.transform,/rotate\(90deg\)/);
 return sample=>{
  now+=16;labels=[];arcs=[];rects=[];
  push(JSON.parse(JSON.stringify(sample)));draw(now);
  if(errors.length)throw errors[0];assert.equal(depth,0,'unbalanced canvas state');
  return {labels,arcs,rects}
 }
}
const base={status:'live',session:2,car:'GT',track:'Course',completedLaps:0,sector:1,sectorCount:3,
 currentMs:0,gear:0,rpm:900,maxRpm:7500,gas:0,speed:0,brake:0,flag:0,laps:1,position:3};
for(const mobile of [false,true]){
 test((mobile?'Phone':'Desktop')+' • GT, live throttle, priority flags, pit and result transitions',async()=>{
  const sim=new ApexState(),draw=await load(mobile);
  let ms=0;
  const step=(opts,dt=20)=>draw(sim.update({...base,...opts},ms+=dt));
  let a=step({});
  assert(a.labels.includes('TELEMETRY ONLINE'));
  assert.deepEqual(a.arcs.filter(a=>a[2]===71||Math.abs(a[2]-71*1.215)<1e-5).map(a=>a[2]),[71,71*1.215]);
  a=step({gas:99.2,gear:1});
  assert(a.labels.includes('THROTTLE')&&!a.labels.includes('TELEMETRY ONLINE'));
  const start=42*Math.PI/180-95*Math.PI/180*.992;
  assert(a.arcs.some(v=>v[2]===265&&Math.abs(v[3]-start)<1e-8),'raw, unscaled gas drives the arc');
  step({speed:166,gear:4,gas:80});
  const lane={speed:52,inPitLane:true,limiter:true,gear:1};
  step(lane);
  assert(step(lane,340).labels.includes('PIT LANE TIME'));
  const box={...lane,speed:0,inPit:true};
  step(box);step(box,330);a=step(box,710);
  assert(a.labels.includes('STOP TIME')&&a.labels.includes('PIT STOP'));
  a=step({...box,flag:2});assert(a.labels.includes('YELLOW FLAG')&&!a.labels.includes('PIT STOP'));
  step(lane);a=step({speed:80,gear:2});assert(a.labels.includes('PIT EXIT'));
  sim.reset();
  for(let i=0;i<600;i++){
   const speed=160+50*Math.cos(i*.05);
   if(i%60)sim.update({...base,currentMs:i*100,bestMs:60420,gear:4,speed},ms+=100);
   else step({currentMs:i*100,bestMs:60420,gear:4,speed},100)
  }
  const line={completedLaps:1,bestMs:60000,lastMs:60000,flag:5};
  a=step({...line,gear:5,speed:195},100);
  assert(a.labels.includes('FINISH')&&a.labels.includes('KM/H'));
  a=step({...line,speed:100},600);
  assert(a.labels.includes('AT THE LINE')&&a.labels.includes('THROTTLE'));
  step(line);step(line,850);step(line,1100);a=step(line,1600);
  assert(a.labels.includes('FINAL LAP   /   SPEED')&&a.labels.includes('VS PREVIOUS BEST'));
  assert(!a.labels.includes('THROTTLE'));
  a=step({...line,gas:10});assert(a.labels.includes('THROTTLE')&&!a.labels.includes('FINAL LAP   /   SPEED'));
  a=step({status:'off'});assert(a.labels.includes('WAITING FOR SESSION'));
  a=step({...line,position:12,car:'GT II'});step({...line,position:12,car:'GT II'},900);
  a=step({...line,position:12,car:'GT II'},1400);
  assert(!a.labels.includes('FINAL LAP   /   SPEED')&&a.labels.includes('CAR'))
 })
}
test('DEMO renders all four stages with the same dashboard renderer',async()=>{
 const draw=await load(false);
 const marks=[[1,'TELEMETRY ONLINE'],[4,'THROTTLE'],[17.6,'SECTORS'],[27,'PIT LANE TIME'],[32,'STOP TIME'],[37,'MANDATORY STOP VALID'],[38,'PIT LANE'],[40,'PIT EXIT'],[47,'FINAL LAP'],[53,'AT THE LINE'],[62,'FINAL LAP   /   SPEED']];
 for(const [t,word] of marks){
   const a=draw({preview:Math.round(t*60)});
   assert(a.labels.includes('DEMO'));assert(a.labels.includes(word),word+' @ '+t);
   if(t===32)assert(!a.labels.includes('SECTORS'))
 }
});
test('64-second DEMO • all 3840 frames balance the canvas and preserve driving instruments',async()=>{
 const draw=await load(false);
 for(let i=0;i<3840;i++){
  const a=draw({preview:i});
  assert(a.labels.includes('DEMO'));
  if(i>=231&&i<=3540)assert(a.labels.includes('KM/H'),'missing core frame '+i)
 }
});
for(const mobile of [false,true]){
 test((mobile?'Phone':'Desktop')+' • P5 staggered demo service and negative control with thermal change only',async()=>{
  const draw=await load(mobile),sim=new ApexState();
  const demo=i=>draw({preview:i});
  const checks=a=>a.rects.filter(r=>r[2]===14&&r[3]===64.5&&r[4]==='#61DEB1').length;
  const pads=a=>a.labels.filter(s=>['FL','FR','RL','RR'].includes(s));
  assert.deepEqual(pads(demo(1920)),['FL','FR','RL','RR']);
  assert.equal(checks(demo(1989)),0);
  const fronts=demo(2004);
  assert.deepEqual(pads(fronts),['RL','RR']);assert.equal(checks(fronts),2);
  assert.equal(checks(demo(2024)),2);
  const all=demo(2050);assert.equal(checks(all),4);assert(all.labels.includes('FITTED'));
  assert(demo(2125).labels.includes('PSI'));
  assert.equal(checks(demo(2050)),4);
  const feed=(ts,m)=>draw(sim.update({...base,...m},ts));
  feed(0,{speed:167,gear:5});feed(29800,{inPitLane:true,speed:46,gear:1});
  let captured=false;
  for(let ms=30000;ms<35500;ms+=80){
   const a=feed(ms,{inPitLane:true,inPit:true,tyreTemp:ms>33000?[74,75,74,75]:[90,89,88,87]});
   assert.equal(checks(a),0);assert.deepEqual(pads(a),[]);
   assert(!a.labels.includes('FITTED')&&!a.labels.includes('CHANGE'));
   if(a.labels.includes('STOP TIME')&&a.labels.includes('PSI'))captured=true
  }
  assert(captured,'live stop retains measured tyres');
 })
}

// Renderer coverage independent of the input classifier. Seek into a stop as a
// late-joining phone would, at normal and very small canvas sizes.
for(const mobile of [false,true]){
 test((mobile?'Phone':'Desktop')+' • P5 concurrent services, guards and independent confirmations',async()=>{
  const draw=await load(mobile);
  const wheelChecks=a=>a.rects.filter(r=>r[2]===14&&r[3]===64.5&&r[4]==='#61DEB1').length;
  const sim=new ApexState();
  const d=sim.update({...base,speed:143,gear:4,laps:8,completedLaps:2,gas:0,fuel:22.8,tyreTemp:[82,88,89,91],tyrePressure:[24.8,25,26,24]},10);
  Object.assign(d,{v:0,speed:0,gear:0,t:14.2,phase:'pitStop',opening:false,hasPit:true,inPitLane:true,inPit:true,
    pitEnteredAt:7,pitStoppedAt:12,pitLaneSeconds:7.2,pitStopSeconds:2.52,limiter:true,limiterKnown:true});
  const all={mask:15,wheelAt:[12.3,12.3,12.3,12.3],tyres:'active',tyreAt:12.3,tyreStart:12.3,repair:'active',repairAt:12.6,repairStart:12.6,
    fuel:'active',fuelAt:12.5,fuelStart:12.5,litres:3.4};
  const data=(s,change)=>draw({...d,service:s,...change});
  let a=data(all);
  for(const word of ['STOP TIME','PIT LIMITER','PIT STOP','KM/H','FL','FR','RL','RR','CHANGE','REPAIR','REFUEL','+3.4'])assert(a.labels.includes(word),word);
  assert.equal(wheelChecks(a),0);
  const done={...all,tyres:'done',tyreAt:14.1,repair:'done',repairAt:14.1};
  a=data(done,{t:14.6});assert.equal(wheelChecks(a),4);assert(a.labels.includes('FITTED'));
  a=data({...done,tyreStart:null,repairStart:null},{t:14.66});assert.equal(wheelChecks(a),4);
  a=data(done,{t:16});assert(a.labels.includes('PSI')&&a.labels.includes('REFUEL')&&!a.labels.includes('REPAIR'));
  a=data({...done,fuel:'done',fuelAt:16},{t:18});assert(a.labels.includes('FUEL')&&!a.labels.includes('REFUEL'));
  for(const opt of [{parked:true},{flag:2},{flag:5},{penaltyTime:1},{status:'paused'},{status:'replay'},{v:2.2},{inPit:false},{pitStopSeconds:null}]){
    a=data(all,opt);for(const lab of ['REFUEL','CHANGE','FITTED','REPAIR'])assert(!a.labels.includes(lab));
  }
  for(const key of ['tyres','repair','fuel']){
   const labels={tyres:'CHANGE',repair:'REPAIR',fuel:'REFUEL'};
   const single={...all,tyres:null,repair:null,fuel:null,[key]:'active',litres:null};
   a=data(single);
   for(const name in labels)assert.equal(a.labels.includes(labels[name]),name===key);
   assert(!a.labels.some(s=>s.startsWith('+')));
  }
  for(let i=0;i<90;i++){
    a=data(i<56?all:done,{t:12.5+i*.03});
    assert(a.labels.includes('KM/H')&&a.labels.includes('STOP TIME'));
  }
  a=draw({preview:1920});assert(a.labels.includes('REPAIR')&&a.labels.includes('REFUEL')&&a.labels.includes('CHANGE'));
 })
}

// Real mode only. No schedule and no demo flags are available to these cases.
for(const mobile of [false,true]){
 const platform=mobile?'Phone':'Desktop';
 const sample=()=>new ApexState().update({...base,opening:false,gear:3,laps:10,completedLaps:2,speed:123,fuel:20,
  tyreTemp:[78,77,88,90],tyrePressure:[23.4,23.5,26.0,26.1]},30);
 test(platform+' • P5 real-mode wheels require matching axle proof even on a late join',async()=>{
   for(const m of [0,3,12,15]){
     const draw=await load(mobile),d=sample();
     const feed=(t,kind,mask=m)=>draw({...d,t,v:0,speed:0,inPit:true,inPitLane:true,hasPit:true,phase:'pitStop',
       pitEnteredAt:1,pitStopSeconds:2,pitStoppedAt:3,service:{tyres:kind,tyreStart:3,tyreAt:kind==='done'?5:3,mask,
       wheelAt:[4.1,4.15,4.3,4.4].map((s,i)=>mask&(1<<i)?s:null)}});
     const checks=a=>a.rects.filter(r=>r[2]===14&&r[3]===64.5&&r[4]==='#61DEB1').length;
     let a=feed(4.92,'active');
     assert.equal(checks(a),0);assert(a.labels.includes('CHANGE'));
     for(const [i,name] of ['FL','FR','RL','RR'].entries())assert.equal(a.labels.includes(name),!!(m&(1<<i)));
     a=feed(5.6,'done');
     assert.equal(checks(a),m===15?4:m?2:0);
     assert(a.labels.includes(({3:'FRONT FITTED',12:'REAR FITTED',15:'FITTED'})[m]||'COMPOUND'));
     assert.equal(checks(feed(7.1,'done')),0)
   }
 });
 test(platform+' • estimated longitudinal guidance, speed margin, live plans and incident priority',async()=>{
   const draw=await load(mobile),d=sample();
   const send=(p5,o)=>draw({...d,t:12,speed:36,v:36,pitEnteredAt:10,inPitLane:true,hasPit:true,phase:'pitLane',p5,...o}).labels;
   const z={limit:60,limitAt:10,planTyres:false,planFuel:8.1,planSusp:true,planBody:true,planEngine:true,preset:1};
   const a=send(z);
   for(const word of ['PIT PLAN','P02','KEEP','+8.1 L','BODY / SUSP / ENGINE','-24.0 KM/H'])assert(a.includes(word),word);
   assert(!a.includes('REFUEL')&&!a.includes('FITTED'));
   const over=send(z,{v:61.4,speed:61});assert(over.includes('PIT  +1.4 KM/H'));
   const alert=send(z,{v:65,flag:2});assert(alert.includes('YELLOW FLAG')&&!alert.includes('PIT PLAN')&&!alert.includes('PIT  +5.0 KM/H'));
   const b=send({ahead:8,right:null,estimated:true},{t:13});assert(b.includes('BOX  /  EST')&&!b.includes('CENTER'));
   const c=send({ahead:-1,right:-.4},{t:14});assert(c.includes('PAST BOX'));
   const e=send({},{t:16});assert(!e.includes('PIT PLAN')&&!e.includes('PIT BOX')&&!e.includes('APPROACH'));
 });
 test(platform+' • P5 short fuel, report with missing interval and measured warm-up without target',async()=>{
   const draw=await load(mobile),d=sample();
   const send=(t,p5,o)=>draw({...d,t,p5,...o}).labels;
   const review={at:8.5,confirmed:3,mask:12,tyres:null,fuel:2,litres:5.4,starts:{tyres:null,fuel:1},stop:5.5};
   const a=send(9.5,{review},{inPitLane:true,hasPit:true,lastStopTime:5.5,pitRolledAt:8.5,phase:'pitLane'});
   for(const w of ['PIT REPORT','REAR','SEEN','+5.4 L'])assert(a.includes(w),w);
   const b=send(12,{review,warmMask:3,warmBase:[70,70,70,70],range:3.2,short:1.4},{outLap:true,phase:'outLap'});
   for(const w of ['WARM UP','+8 °C','+7 °C','NEED','+1.4 L'])assert(b.includes(w),w);
   assert(!b.includes('+18 °C')&&!b.includes('+20 °C'));
   const c=send(14,{range:4.2,short:null});assert(c.includes('4.2 LAPS')&&!c.includes('NEED'));
   const old=send(15,{review},{phase:'pitLane',inPitLane:true,hasPit:true,lastStopTime:1.1,pitRolledAt:14});
   assert(!old.includes('PIT REPORT'),'prior stop never presented as new')
 });
}

// R2 / draw the full review, not just the static summary. Real session
// snapshots below deliberately omit fields not established by the game.
for (const mobile of [false,true]){
 const device=mobile?'Phone':'Desktop';
 test(device+' • 2760-frame R2 demo: instruments through braking and both animated summaries',async()=>{
  const draw=await load(mobile);
  for(let i=0;i<2760;i++){
   const {labels}=draw({preview:i,review:true});
   const expect=(...words)=>{for(const word of words)assert(labels.includes(word),'frame '+i+': '+word)};
   expect('DEMO');
   if(i<720||(i>=1440&&i<2160))expect('RPM','KM/H','BRAKE','THROTTLE');
   if(i===900)expect('POSITION HISTORY','NET CHANGE','PIT');
   if(i===1200)expect('RACE PACE   /   S','AVERAGE','THEORETICAL','10  CLEAN LAPS','PIT','OUT','STD DEV   /   S','NET CHANGE');
   if(i===2460)expect('DELTA TO BEST   /   S','S2   /   DELTA','POTENTIAL   /   S','LAP DELTA   /   S','REF   /   1:08.632');
  }
 });
 test(device+' • late join, incomplete grid, absent reference and warning priority',async()=>{
  const draw=await load(mobile);
  const data={...new ApexState().update({...base,gear:4,speed:170,laps:5,completedLaps:1},0),
   status:'live',finished:true,finishedAt:30,finishPos:3,phase:'finish',resultAt:41,t:48,lap:5,current:'1:08.247',speed:0,v:0,opening:false};
  const rows=[3,4,5].map(lap=>({lap,pos:8-lap,valid:true,ms:68100+lap*10,pit:false,out:false}));
  const race={...data,debrief:{kind:'race',rows,bestMs:68130}};
  let a=draw({...race,t:44}).labels;assert(a.includes('OBS. CHANGE')&&!a.includes('NET CHANGE')&&!a.includes('GRID'));
  a=draw(race).labels;assert(a.includes('AVERAGE')&&!a.includes('THEORETICAL')&&!a.includes('DEMO'));
  const q={...data,session:1,debrief:{kind:'qual',ms:68247,bestMs:68247,parts:[21970,29018,17259],bestParts:[21970,29018,17259]}};
  a=draw(q).labels;assert(a.includes('SECTOR TIMES')&&!a.includes('DELTA TO BEST   /   S')&&!a.includes('LAP DELTA   /   S'));
  a=draw({...q,lapReview:true,finishPos:null}).labels;assert(a.includes('LAP TIME')&&!a.includes('AT THE LINE'));
  a=draw({...q,status:'offline'}).labels;assert(!a.includes('SECTOR TIMES'));
  a=draw({...race,flag:2}).labels;assert(a.includes('YELLOW FLAG')&&!a.includes('AVERAGE'));
 })
}
