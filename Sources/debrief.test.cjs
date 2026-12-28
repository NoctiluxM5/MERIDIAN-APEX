// P5-R2 timing scenarios, ACBridge-shaped synthetic samples only.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {ApexState}=require('../runtime/resources/app/state.js');
const defaults={status:'live',track:'GP',car:'GT3',session:1,laps:12,numCars:18,gear:4,gas:96,brake:0,
 speed:181,flag:0,tyresOut:0,sectorCount:3,position:9,fuel:38,completedLaps:0,currentMs:0,sector:1,progress:.827};
function rig(opt={}){
 const car=new ApexState();
 const state={...defaults,...opt};
 let clock=0;
 function step(set={},dt=20){
   Object.assign(state,set);
   return car.update(state,clock+=dt);
 }
 function lap(parts=[20000,20000,20000],line={},change=()=>({}),origin=.827){
   const ms=parts.reduce((a,b)=>a+b,0);
   let t=0;
   for(let s=0;s<parts.length;s++){
     const part=parts[s];
     for(let k=0;k<50;k++){
       const n=s*50+k,rel=(n/150);
       step({speed:181,gas:80,flag:0,tyresOut:0,inPit:false,inPitLane:false,
          progress:(origin+rel)%1,currentMs:t+Math.round(part*k/50),sector:s+1,lastSectorMs:s>0?parts[s-1]:null,...change(n)},part/50);
     }
     t+=part;
   }
   return step({currentMs:0,progress:origin,completedLaps:state.completedLaps+1,
     speed:190,inPit:false,inPitLane:false,sector:1,lastMs:ms,bestMs:Math.min(ms,state.bestMs??Infinity),...line},400);
 }
 function park(data={},n=10){
   let value;for(let i=0;i<n;i++)value=step({speed:0,gas:0,gear:0,...data},100);return value;
 }
 function back(){
   step({inPitLane:true,speed:40},200);step({speed:8},200);
   return park({inPit:true},17);
 }
 return {step,lap,park,back,state};
}
const fast=[19800,20300,19500],full=[20000,20000,20000];

test('P5 R2 • race keeps actual grid and crossing positions, clean intervals and measured sector minima only',()=>{
 const s=rig({session:2,laps:6});
 s.step({speed:0,position:17});
 s.step({speed:0,position:16});
 s.lap(full,{position:13});
 s.lap([20100,21500,19900],{position:12},i=>i===143?{tyresOut:3}:{});
 s.lap([25000,25000,25000],{position:14,inPitLane:true},i=>i>=130?{inPitLane:true}:{});
 s.lap([24000,21000,21000],{position:11},i=>i<12?{inPitLane:true}:{});
 s.lap([20100,21000,21000],{position:7});
 const line=s.lap(fast,{position:5});
 assert(line.finished&&!line.debrief);
 const stop=s.park({position:4});
 const d=stop.debrief;
 assert.equal(d.kind,'race');assert.equal(stop.finishPos,5);assert.equal(d.start,16);
 assert.deepEqual(d.rows.map(l=>l.pos),[13,12,14,11,7,5]);
 assert.deepEqual(d.rows.map(l=>l.valid),[true,false,false,false,true,true]);
 assert(d.rows[2].pit&&!d.rows[2].out);assert(!d.rows[3].pit&&d.rows[3].out);
 assert.equal(d.theoryMs,59300);assert.deepEqual(d.bestParts,[19800,20000,19500]);
 assert.equal(d.bestMs,59600);
 assert(!s.step({speed:4}).debrief);
 assert(!s.step({status:'paused'}).debrief);
});
test('P5 R2 • mid-race attach, implausible positions and lap gaps never imply a grid, position or lap time',()=>{
 const s=rig({session:2,laps:8,completedLaps:3,position:1});
 s.step({speed:0,currentMs:500});s.lap(full,{position:19});
 s.step({completedLaps:6,currentMs:0});
 s.lap(full,{position:null});s.lap(full,{lastMs:null,position:2});
 const b=s.park().debrief;
 assert.equal(b.start,null);assert.deepEqual(b.rows.map(r=>r.lap),[4,7,8]);
 assert.deepEqual(b.rows.map(r=>r.pos),[null,null,2]);
 assert.equal(b.rows[2].ms,null);assert.equal(b.rows[2].valid,false);
});
test('P5 R2 • retention cap does not invent start / truncate live traffic incorrectly',()=>{
 const s=rig({session:2,laps:630});s.step({speed:0});
 for(let i=1;i<=630;i++){
   const v=s.step({completedLaps:i,currentMs:0,lastMs:66111,position:i%18+1});
   assert(!v.debrief);assert(v.laps.length<=32);
 }
 const b=s.park().debrief;
 assert.equal(b.start,null);assert.equal(b.rows.length,512);
 assert.equal(b.rows[0].lap,119);assert.equal(b.rows.at(-1).lap,630);
 assert(!b.rows.some(x=>x.valid));assert.equal(b.theoryMs,null);
 assert(JSON.stringify(b).length<59000);
});
test('P5 R2 • qualifying compares a new PB to the preceding reference by track position, with shifted spline',()=>{
 const s=rig();s.lap();
 const line=s.lap(fast,{flag:5,position:4});assert(line.finished&&!line.debrief);
 const d=s.park({position:7});const b=d.debrief;
 assert.equal(b.kind,'qual');assert.equal(b.lap,2);assert.equal(d.finishPos,4);
 assert.equal(d.currentMs,59600);assert.equal(b.refMs,60000);assert.equal(b.bestMs,59600);
 assert.deepEqual(b.parts,fast);assert.deepEqual(b.refParts,full);
 assert.deepEqual(b.bestParts,[19800,20000,19500]);assert.equal(b.theoryMs,59300);
 assert.equal(b.trace.length,129);assert.deepEqual(b.trace[0],[0,0]);assert.deepEqual(b.trace[128],[1,-400]);
 assert.deepEqual(b.trace[32],[.25,-150]);assert.deepEqual(b.trace[64],[.5,-50]);
 assert.deepEqual(b.trace[96],[.75,-25]);
 assert(Math.abs(b.bounds[0]-1/3)<1e-5);assert(Math.abs(b.bounds[1]-2/3)<1e-5);
 assert(!s.step({flag:2}).debrief);assert(!s.step({speed:2}).debrief);
});
test('P5 R2 • qualifying flags need a local crossing, a timer needs a verified countdown',()=>{
 const s=rig();
 assert(!s.step({flag:5,sessionTimeLeft:0}).finished);
 assert(!s.lap().finished);
 assert(!s.step({flag:5},200).finished);
 assert(!s.park().debrief);
 for(const [n,last,expected] of [[0,0,false],[1,0,true],[1,-50,true],[1,150,false],[2,0,false]]){
  const a=rig();const f=a.lap(full,{sessionTimeLeft:last},i=>({sessionTimeLeft:n===1?(150-i)*400:n===2?100000:0}));
  assert.equal(f.finished,expected);
  if(expected){
   const d=a.park({sessionTimeLeft:-450});assert.equal(d.debrief.trace,null);
   assert.equal(d.debrief.refMs,null);assert(d.finishTrace.length>2);
  }
 }
});
test('P5 R2 • invalid laps, unknown lap clocks, cut, telemetry gap, reverse, in-lap cannot confirm a qualifying run',()=>{
 for(const option of [{tyresOut:4},{inPitLane:true},{gear:-1},{status:'paused'},{validLap:false},{currentMs:null},{status:'replay'}]){
   const s=rig();s.lap();
   const f=s.lap(fast,{flag:5},i=>i===77?option:{gear:3,status:'live',validLap:true});
   assert(!f.finished,JSON.stringify(option));assert(!s.park().debrief);
 }
});
test('P5 R2 • practice, hotlap and live qualifying use a temporary review only on measured garage return',()=>{
 for(const session of [0,1,3]){
   const s=rig({session});s.lap();
   const line=s.lap(fast,{position:3});assert(!line.finished);
   assert(!s.park().finished);
   s.step({speed:50});s.step({speed:42,inPitLane:true});s.step({speed:9});
   assert(!s.park({inPit:true},15).lapReview);
   const d=s.park({},1);assert(d.lapReview&&d.finished);assert(d.resultAt!=null);
   assert.equal(d.currentMs,59600);assert.equal(d.current,'0:59.600');assert.equal(d.lap,2);
   assert.equal(d.debrief.trace.at(-1)[1],-400);assert.equal(d.debrief.theoryMs,59300);
   assert.equal(s.park({},3).resultAt,d.resultAt);
   const move=s.step({speed:2});assert(!move.lapReview&&!move.finished&&!move.debrief);
   assert.equal(move.lap,3);
 }
});
test('P5 R2 • late PB publication, absent sectors or absent reference never fabricate telemetry',()=>{
 const s=rig();s.lap();s.lap(fast,{flag:5,bestMs:60000});
 const b=s.park({bestMs:59600}).debrief;assert.equal(b.bestMs,59600);assert.equal(b.refMs,60000);
 const a=rig({sectorCount:null});a.lap();a.lap(fast,{flag:5});
 const no=a.park().debrief;
 assert(!no.parts&&!no.refParts&&!no.bestParts&&!no.theoryMs&&!no.bounds);assert(no.trace);
 const c=rig();c.lap(full,{},()=>({progress:null}));c.lap(fast,{flag:5});
 const missing=c.park().debrief;assert(!missing.trace&&missing.parts);
 const cut=rig({bestMs:51000});
 cut.lap(full,{flag:5});const row=cut.park().debrief;
 assert(!row.trace&&!row.theoryMs&&!row.bestParts);
});
test('P5 R2 • work, jump, warning and stale garage paths cannot start a temporary review',()=>{
 const pit={inPit:true,inPitLane:true};
 for(const option of [{flag:2},{fuel:45},{gas:7},{gear:-1},{status:'paused'},{status:'replay'},{speed:4}]){
   const s=rig();s.lap();s.step({speed:40,inPitLane:true});s.step({speed:5});
   const d=s.park({...pit,...option},24);assert(!d.lapReview&&!d.debrief);
 }
 const a=rig();a.lap();assert(!a.park(pit,24).lapReview);
 const b=rig();b.lap();b.step({speed:40,inPitLane:true});b.step({speed:15},1000);assert(!b.park(pit,24).lapReview);
 const c=rig();c.lap();const v=c.back();assert(v.lapReview);
 assert(!c.step({flag:2}).lapReview);assert(!c.park({flag:0}).lapReview);
});
test('P5 R2 • when the chequered packet trails a PB the reference remains frozen before the line',()=>{
 const a=rig();a.lap();const line=a.lap(fast);
 assert(!line.finished);
 assert(a.step({flag:5,currentMs:20},20).finished);
 const data=a.park();
 assert.equal(data.debrief.bestMs,59600);assert.equal(data.debrief.refMs,60000);
 assert.equal(data.debrief.trace.at(-1)[1],-400);
 assert.equal(data.debrief.lap,2);
 const next=a.step({session:2,flag:0,currentMs:0,completedLaps:0});
 assert(!next.finished&&!next.resultAt&&!next.debrief);
 const late=rig();late.lap();assert(!late.step({flag:5,currentMs:210},210).finished);
});
test('P5 R2 • one incomplete interval does not bridge the lap delta graph or merge the next track',()=>{
 for(const missing of [{progress:null},{progress:0.05}]){
   const a=rig();a.lap();a.lap(fast,{flag:5},i=>i>=42&&i<=55?missing:{});
   const d=a.park();assert(d.finished);assert(!d.debrief.trace);
   assert.equal(d.debrief.refMs,60000);assert.equal(d.debrief.theoryMs,59300);
 }
 const b=rig();b.lap();b.step({track:'GP-E',completedLaps:0,bestMs:null,lastMs:null});
 b.lap(fast,{flag:5});const n=b.park().debrief;
 assert.equal(n.refMs,null);assert.equal(n.trace,null);assert.equal(n.theoryMs,59600);
});
test('P5 R2 • pit timing line after a flyer retains that flyer, no service cue suppressed',()=>{
 const s=rig({session:0});s.lap();s.lap(fast);
 s.step({currentMs:45000,inPitLane:true,speed:30},100);
 s.step({completedLaps:3,lastMs:71000,currentMs:0,speed:18},100);
 s.step({speed:5},100);
 const d=s.park({inPit:true},17);assert(d.lapReview);assert.equal(d.lap,2);
 assert.equal(d.currentMs,59600);assert.equal(d.debrief.trace.at(-1)[1],-400);
 const after=s.park({fuel:45},4);assert(!after.lapReview&&!after.finished);
 assert.equal(after.service.fuel,'active');
 const resumed=s.step({status:'paused'});assert(!resumed.resultAt);assert(!resumed.debrief);
});
test('P5 R2 • no theoretical sector attribution with uncorroborated or lost splits',()=>{
 const s=rig();s.lap(full,{},n=>n>=50&&n<100?{lastSectorMs:0}:{});
 s.lap(fast,{flag:5},n=>n>=100?{lastSectorMs:0}:{});
 const d=s.park().debrief;
 assert.equal(d.parts,null);assert.equal(d.refParts,null);assert.equal(d.bestParts,null);assert.equal(d.theoryMs,null);
 assert.equal(d.bounds,null);assert(d.trace.length>30);
});
test('P5 R2 • stale lap time, delayed flag, position jump and disabled timer do not complete a false pass',()=>{
 const a=rig();a.lap();a.lap([21000,21000,21000],{lastMs:60000,flag:5});
 assert(!a.park().finished);
 const jump=rig();const flag=jump.lap(full,{flag:5},n=>({carCoordinates:n<80?[8,9,10]:[1080,9,123]}));
 assert(!flag.finished);
 const disabled=rig();assert(!disabled.lap(full,{sessionTimeLeft:-86400000},i=>({sessionTimeLeft:(150-i)*400})).finished);
 const delay=rig();delay.lap();delay.step({currentMs:30,flag:0},30);
 assert(delay.step({currentMs:60,flag:5},30).finished);
 const freeze=rig();assert(!freeze.lap(full,{flag:5},i=>({packetId:i<50?i:49})).finished);
});
test('P5 R2 • repeat of a faster PB does not replace the reference before the line',()=>{
 const s=rig();s.lap();
 s.lap(fast);s.lap([20010,20360,19510],{flag:5});
 const row=s.park().debrief;
 assert.equal(row.refMs,59600);assert.deepEqual(row.refParts,fast);
 assert.equal(row.ms,59880);assert.equal(row.trace.at(-1)[1],280);
 assert.equal(row.theoryMs,59300);
});
