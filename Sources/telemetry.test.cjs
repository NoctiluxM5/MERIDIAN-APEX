// Offline fixtures for ACBridge -> APEX. Run: node --test telemetry.test.cjs
'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {ApexState,fmt}=require('../runtime/resources/app/state.js');
const fs=require('node:fs');
const vm=require('node:vm');
const base={status:'live',track:'circuit',layout:'standard',car:'test-GT',session:2,
  completedLaps:0,laps:6,numCars:17,position:4,sector:1,sectorCount:3,
  currentMs:0,progress:0,gear:2,rpm:5250,maxRpm:8050,speed:119.9,
  gas:80.4,brake:0,fuel:19.66,tyreTemp:[80,85,91,88],tyrePressure:[26.8,27,27.8,27.3]};
function sim(){
  const state=new ApexState();let t=0;
  return {state,step:(data={},delta=20)=>state.update({...base,...data},t+=delta),clock:()=>t};
}
function reference(sim, extra={},origin=0){
  let out;
  for(let n=0;n<120;n++){
    const sector=1+Math.floor(n/40);
    out=sim.step({progress:(origin+n/120)%1,currentMs:n*500,sector,lastSectorMs:sector>1?20000:0,...(typeof extra==='function'?extra(n):extra)},500);
  }
  return sim.step({completedLaps:1,lastMs:60000,bestMs:60000,progress:origin},500);
}
test('browser global and CJS provide the same model',()=>{
  const context={window:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../runtime/resources/app/state.js'),'utf8'),context);
  const d = new context.window.ApexState().update(base,0);
  assert.deepEqual(JSON.parse(JSON.stringify(d)),new ApexState().update(base,0));
});
test('units, reverse and neutral, exact AC times and one-based indexing',()=>{
  const {step}=sim();
  const d=step({gear:-1,currentMs:86403,lastMs:149721,bestMs:62001});
  assert.equal(d.gear,-1);assert.equal(step({gear:0}).gear,0);assert.equal(d.speed,120);
  assert.equal(d.current,'1:26.403');assert.equal(d.last,'2:29.721');assert.equal(d.best,'1:02.001');
  assert.deepEqual(d.tyres[1],[85,'27.0']);assert.equal(d.pos,4);assert.equal(d.lap,1);assert.equal(d.fuel,'19.7');
  assert.equal(d.clock,86.403);assert.equal(d.gas,80);assert.equal(fmt(null),'--');
});
test('missing, sentinel, implausible and unsupported fields remain unknown',()=>{
  const d=new ApexState().update({status:'live',gas:-1,brake:129,currentMs:0x7fffffff,lastMs:-1,bestMs:0,flag:87,rpm:NaN,
    sector:99,sectorCount:0,speed:Infinity,gear:5000,performanceMeter:99,tyreTemp:[900,20],tyrePressure:[26.2,-4]},0);
  for(const name of ['speed','gear','brake','gas','rpm','maxRpm','delta','lap','totalLaps','clock','pos','cars','fuel','flag'])
    assert.equal(d[name],null,name);
  assert.deepEqual(d.tyres,[[null,'26.2'],[20,null],[null,null],[null,null]]);
  assert.equal(d.current,'--'); assert.equal(d.last,'--');assert.equal(d.best,'--');
});
test('stale disconnect clears selected display and live reconnects fresh',()=>{
  const {step,state,clock}=sim();
  assert.equal(state.tick(0).status,'offline');
  assert.ok(step().events.includes('connect'));
  assert.deepEqual(state.tick(clock()+80).events,[]);
  assert.equal(state.tick(clock()+2300).status,'offline');assert.equal(state.tick(clock()+2400).speed,null);
  let d=step({},2500);assert.equal(d.t,0);assert.deepEqual(d.laps,[]);
  assert.equal(step({status:'stale'}).phase,'offline');assert.equal(step({status:'error'}).status,'offline');
  assert.equal(step({status:'off'}).rpm,null);
});
test('pausing freezes pit and lap timers; stop is measured only inside box',()=>{
  const {step}=sim();
  assert.equal(step({inPitLane:true,speed:15}).phase,'pitLane');
  assert.equal(step({inPit:true,speed:0}).phase,'pitLane');
  let d=step({inPit:true,speed:0},500);assert.equal(d.phase,'pitStop');assert.equal(d.stopTime,.5);
  assert.equal(step({status:'paused'},5000).stopTime,.5);
  assert.equal(step({inPit:true,speed:0},5000).stopTime,.5);
  assert.equal(step({inPit:true,speed:0},500).stopTime,1);
  assert.ok(step({inPitLane:true,speed:20}).events.includes('pitRoll'));
  d=step({speed:60});assert.equal(d.phase,'pitExit');assert.equal(d.stopTime,null);
  step({},1600);assert.equal(step({},1100).phase,'outLap');
  d=step({completedLaps:1,lastMs:60000,bestMs:60000});
  assert.equal(d.laps[0].valid,false);assert.equal(d.phase,'race');
});
test('best trace interpolates shifted spline including start/finish wrap',()=>{
  const s=sim(), d=reference(s,{},.82);
  assert.deepEqual(d.laps,[{lap:1,seconds:60,valid:true}]);assert.ok(d.events.includes('best'));
  const x=s.step({completedLaps:1,bestMs:60000,progress:.122,currentMs:17848});
  assert.equal(x.deltaSource,'trace');assert.equal(x.delta,-.272);
  assert.equal(x.sectors[0].delta,-.272);assert.equal(x.sectors[0].best,20);
  const z=s.step({completedLaps:1,bestMs:60000,progress:.36,currentMs:32130,sector:2,lastSectorMs:19720});
  assert.equal(z.sectors[0].delta,-.28);assert.equal(z.sectors[1].delta,.01);
  assert.equal(z.sectors[1].seconds,12.41);
});
test('invalid or pit laps cannot become references, clock reset cannot seed a full lap',()=>{
  for(const mix of [{tyresOut:4},{invalidLap:true},{penaltyTime:1},{inPit:true}]){
    const s=sim();reference(s,n=>n===60?mix:{});
    let z=s.step({completedLaps:1,bestMs:60000,currentMs:30000,progress:.5});
    assert.equal(z.laps[0].valid,false);assert.equal(z.delta,null);
  }
  const s=sim();reference(s,n=>n===70?{currentMs:2}:{});
  let z=s.step({completedLaps:1,bestMs:60000,currentMs:30000,progress:.5});
  assert.equal(z.delta,null);
});
test('no fabricated delta on late attach, native meter available when plausible',()=>{
  const {step}=sim();
  assert.equal(step({currentMs:25000,progress:.42,bestMs:60000,performanceMeter:0}).delta,null);
  let d=step({currentMs:25010,progress:.421,bestMs:60000,performanceMeter:-.4183});
  assert.equal(d.delta,-.418);assert.equal(d.deltaSource,'game');
  assert.equal(step({bestMs:60000,performanceMeter:0x7fffffff}).delta,null);
});
test('lap/session changes, replay, return to garage and history isolation',()=>{
  const s=sim();reference(s);
  let d=s.step({completedLaps:1,status:'replay',speed:210});assert.equal(d.status,'replay');assert.deepEqual(d.laps,[]);
  d=s.step({completedLaps:1});assert.equal(d.phase,'race');assert.equal(d.laps.length,0);
  d=s.step({completedLaps:2,lastMs:60001});assert.equal(d.laps.length,1);
  d=s.step({completedLaps:2,track:'other'});assert.equal(d.laps.length,0);assert.ok(d.events.includes('session'));
  d=s.step({completedLaps:0,track:'other'});assert.ok(d.events.includes('session'));
  d=s.step({session:3});assert.equal(d.phase,'flyingLap');
});
test('checkered in practice, race leader passing before driver and timed sessions',()=>{
  const {step}=sim();
  let d=step({flag:5,session:0,completedLaps:6});assert.equal(d.finished,false);
  d=step({flag:5,session:3,completedLaps:6});assert.equal(d.finished,false);
  d=step({flag:5,session:2,completedLaps:6,timedRace:true});assert.equal(d.finished,false);
  d=step({flag:5,session:2,completedLaps:7,timedRace:true,lastMs:60000});
  assert.equal(d.finished,true);assert.equal(d.phase,'finish');assert.equal(d.finishPos,4);
  assert.equal(d.raceTime,null);
});
test('fixed-lap race finishes only once, latches rank and pace but keeps live driving inputs',()=>{
  const {step}=sim();
  assert.equal(step({laps:2}).phase,'race');
  assert.equal(step({laps:2,completedLaps:1,bestMs:60000,lastMs:60000}).phase,'finalLap');
  let d=step({laps:2,completedLaps:2,bestMs:59000,lastMs:59000,position:2});
  assert.ok(d.finished);assert.equal(d.raceTime,119);assert.equal(d.clock,59);
  assert.equal(d.lap,2);assert.equal(d.delta,-1);assert.equal(d.events.filter(x=>x==='finish').length,1);
  d=step({laps:2,completedLaps:2,gear:0,speed:0,position:6,currentMs:3510});
  assert.equal(d.finishPos,2);assert.equal(d.gear,0);assert.equal(d.clock,59);assert.equal(d.speed,0);
  assert.ok(!d.events.includes('finish'));
});
test('memory stays bounded over an endurance race',()=>{
  const {step}=sim();step({laps:100});let d;
  for(let n=1;n<=100;n++)d=step({completedLaps:n,laps:100,lastMs:60000,bestMs:60000});
  assert.equal(d.laps.length,32);assert.equal(d.laps[0].lap,69);assert.equal(d.raceTime,6000);
});
test('spawn in garage distinguished from a measured return stop and release',()=>{
  const {step}=sim();
  step({speed:0,inPit:true});
  let d=step({speed:0,inPit:true},450);
  assert.equal(d.parked,true);assert.equal(d.pitStopSeconds,null);
  d=step({speed:25,inPitLane:true});assert.equal(d.lastStopTime,null);
  step({speed:70});step({speed:36,inPitLane:true});step({speed:.3,inPit:true});
  d=step({speed:.1,inPit:true},600);
  assert.equal(d.parked,false);assert.ok(Math.abs(d.pitStopSeconds-.6)<1e-8);
  d=step({speed:16,inPitLane:true});assert.ok(Math.abs(d.lastStopTime-.6)<1e-8);
  assert.equal(d.limiterKnown,false);assert.equal(step({limiter:false}).limiterKnown,true);
});
test('start-line sample drift cannot create a full-lap delta',()=>{
  const s=sim();reference(s,{},.4);
  let d=s.step({completedLaps:1,progress:.39997,currentMs:21,bestMs:60000});
  assert.equal(d.delta,null);
});
test('sector split can arrive late or be cumulative; no repeats',()=>{
  const {step}=sim();
  step({currentMs:19950});
  step({currentMs:20010,sector:2,lastSectorMs:15890});
  let d=step({currentMs:20100,sector:2,lastSectorMs:15890});
  assert.equal(d.sectors[0].seconds,null);
  d=step({currentMs:20120,sector:2,lastSectorMs:20000});
  assert.equal(d.sectors[0].seconds,20);
  step({currentMs:46955,sector:2,lastSectorMs:20000});
  d=step({currentMs:47020,sector:3,lastSectorMs:47000});
  assert.equal(d.sectors[1].seconds,27);assert.equal(d.sectors[2].seconds,.02);
});
test('checkered one packet late still uses the previous PB',()=>{
  const {step}=sim();
  step({currentMs:58700,completedLaps:2,timedRace:true,bestMs:60500});
  step({currentMs:0,completedLaps:3,timedRace:true,bestMs:59000,lastMs:59000});
  const d=step({currentMs:50,completedLaps:3,timedRace:true,bestMs:59000,lastMs:59000,flag:5});
  assert.equal(d.delta,-1.5);
});
