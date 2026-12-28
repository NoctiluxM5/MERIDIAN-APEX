// P3 motion and telemetry tests. Synthetic ACBridge samples only.
// Run with node --test Sources/timing.test.cjs from the extracted package.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {ApexState}=require('../runtime/resources/app/state.js');
const race={status:'live',session:2,car:'GT',track:'Circuit',gear:0,gas:0,speed:0,flag:0,
  laps:4,completedLaps:0,currentMs:0,sector:1,sectorCount:3,position:3};
function run(defaults={}){
  let now=0;const model=new ApexState();
  return (raw={},ms=20)=>model.update({...race,...defaults,...raw},now+=ms);
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b);

test('opening plays once, for at most 3.9 seconds on a stationary first connection',()=>{
  const step=run();
  assert.equal(step().opening,true);
  assert.equal(step({},1900).opening,true);
  assert.equal(step({},1999).opening,true);
  assert.equal(step({},1).opening,false);
  for(const input of [{speed:1},{gas:2.01},{gear:-1},{gear:3},{speed:null},{gas:null},
    {flag:1},{flag:2},{flag:5},{flag:6},{penaltyTime:.1},{inPitLane:true},{currentMs:4200},
    {completedLaps:2},{status:'paused'}]){
    const start=run();
    assert.equal(start().opening,true);
    assert.equal(start(input).opening,false,JSON.stringify(input));
    assert.equal(start(input.completedLaps?input:{}).opening,false);
  }
});
test('intro stays cancelled after replay, timeout or pause, and resets on a new session',()=>{
  for(const status of ['replay','stale','paused','error']){
    const step=run();
    step({speed:42});step({status});
    assert.equal(step().opening,false);
    assert.equal(step({session:0,inPit:true}).opening,true);
  }
  const step=run();
  step({speed:50});assert.equal(step({},4000).opening,false);
  step({status:'off'});assert.equal(step().opening,true);
});
test('garage, lane-only stop and rolling through the box cannot fire a service cue',()=>{
  const step=run(),box={inPit:true,inPitLane:true};
  assert.equal(step(box).pitEnteredAt,0);
  const d=step(box,1800);
  assert.equal(d.parked,true);
  assert.equal(d.pitStopSeconds,null);assert.equal(d.pitStoppedAt,null);assert.equal(d.pitLaneSeconds,null);
  assert.ok(!d.events.includes('pitStop'));
  const start=step({inPitLane:true,speed:30});
  assert.equal(start.pitRolledAt,null);assert.equal(start.pitLaneSeconds,0);
  near(step({inPitLane:true,speed:40},500).pitLaneSeconds,.5);
  near(step({speed:86},500).pitLaneSeconds,1);
  assert.equal(step({inPitLane:true,speed:44}).pitLaneSeconds,0);
  step({inPitLane:true});assert.equal(step({inPitLane:true},1250).pitStoppedAt,null);
  step(box);assert.equal(step(box,319).pitStoppedAt,null);
  const through=step({speed:30});
  assert.equal(through.lastStopTime,null);assert.equal(through.pitRolledAt,null);
});
test('pit cue clocks persist across packets, freeze on pause and clear per visit',()=>{
  const step=run(),box={inPit:true};
  step({speed:130});const enter=step({speed:40,inPitLane:true});
  assert.equal(enter.pitEnteredAt,enter.t);
  step(box);
  const stopped=step(box,320);
  near(stopped.pitStopSeconds,.32);
  assert.equal(stopped.pitStoppedAt,stopped.t);assert.ok(stopped.events.includes('pitStop'));
  step({status:'paused'},5000);near(step(box,7000).pitStopSeconds,.32);
  const held=step(box,1000);
  near(held.pitStopSeconds,1.32);
  assert.equal(held.pitStoppedAt,stopped.pitStoppedAt);assert.ok(!held.events.includes('pitStop'));
  const roll=step({inPitLane:true,speed:10});
  assert.equal(roll.pitStoppedAt,null);assert.equal(roll.pitRolledAt,roll.t);
  near(roll.lastStopTime,1.32);
  const exit=step({speed:50});assert.equal(exit.pitExitedAt,exit.t);
  assert.equal(exit.pitEnteredAt,enter.t);assert.equal(exit.phase,'pitExit');
  near(exit.lastStopTime,1.32);assert.equal(exit.pitRolledAt,roll.t);
  const next=step({inPitLane:true,speed:42});
  assert.equal(next.pitEnteredAt,next.t);
  for(const prop of ['pitExitedAt','pitRolledAt','pitStoppedAt','lastStopTime'])assert.equal(next[prop],null);
});
test('a personal best requires an existing reference, a valid lap and AC confirmation',()=>{
  const first=run();
  first();const seed=first({completedLaps:1,lastMs:66000,bestMs:66000});
  assert.equal(seed.bestAt,null);assert.equal(seed.bestGain,null);
  for(const invalid of [{tyresOut:3},{inPit:true},{inPitLane:true},{invalidLap:true},{penaltyTime:1},{flag:6}]){
    const step=run({bestMs:66000});
    step(invalid);
    assert.equal(step({completedLaps:1,lastMs:65300,bestMs:65300}).bestAt,null);
  }
  const step=run({bestMs:66000});
  step();
  assert.equal(step({completedLaps:1,lastMs:66000}).bestAt,null);
  assert.equal(step({completedLaps:2,lastMs:65800}).bestAt,null);
  const d=step({completedLaps:2,lastMs:65800,bestMs:65800},400);
  assert.equal(d.bestAt,d.t);near(d.bestGain,.2);
  const next=step({completedLaps:2,lastMs:65800,bestMs:65800});
  assert.equal(next.bestAt,d.t);assert.ok(!next.events.includes('best'));
  assert.equal(step({completedLaps:3,lastMs:65800,bestMs:65800}).bestAt,null);
});
test('late best on the finish lap can trigger once without changing the finish time and rank',()=>{
  const step=run({completedLaps:3,bestMs:68632,speed:202});
  step({currentMs:68230});
  const lap={completedLaps:4,lastMs:68247};
  const line=step(lap);
  assert.equal(line.bestAt,null);assert.equal(line.finishedAt,line.t);
  const late=step({...lap,bestMs:68247,position:7},450);
  assert.equal(late.finishedAt,line.t);assert.equal(late.bestAt,late.t);
  near(late.bestGain,.385);assert.equal(late.best,'1:08.247');
  assert.equal(late.finishPos,3);assert.equal(late.delta,-.385);assert.equal(late.raceTime,null);
  const after=step({...lap,bestMs:68247});
  assert.equal(after.bestAt,late.t);assert.equal(after.events.length,0);
  const old=run({completedLaps:3,bestMs:68632});
  old();old(lap);assert.equal(old({...lap,bestMs:68247},1300).bestAt,null);
});
test('leader flag after an ordinary crossing does not retroactively finish the driver',()=>{
  for(const timedRace of [false,true]){
    const step=run({timedRace,speed:185});
    step();step({completedLaps:1,lastMs:61100});
    const leader=step({completedLaps:1,lastMs:61100,flag:5},500);
    assert.equal(leader.finished,false);assert.equal(leader.finishedAt,null);
    assert.equal(step({completedLaps:2,lastMs:61150,flag:5}).finished,true);
  }
});
test('results require .85s stopped and disappear on throttle, movement, warnings and signal loss',()=>{
  const step=run({laps:1});
  step({speed:85});
  const done={completedLaps:1,lastMs:62000,flag:5};
  const line=step({...done,speed:152});assert.equal(line.resultAt,null);
  for(const cancel of [{gas:2.01},{speed:.66},{speed:null},{gas:null},{flag:2},{flag:6},{penaltyTime:1}]){
    step(done);assert.equal(step(done,849).resultAt,null);
    const d=step(done,1);assert.equal(d.resultAt,d.t);assert.ok(d.events.includes('result'));
    const steady=step(done);assert.equal(steady.resultAt,d.resultAt);
    const up=step({...done,...cancel});assert.equal(up.resultAt,null);assert.equal(up.finishTrace,null);
    assert.ok(up.events.includes('resumeDriving'));assert.equal(up.finishedAt,line.t);
  }
  step(done);step(done,900);
  const offline=step({status:'stale'});
  assert.equal(offline.resultAt,null);assert.equal(offline.finishedAt,null);
});
function finalLap(mode){
  const step=run({laps:1});
  const seen=new Set();
  for(let n=mode==='partial'?100:0;n<3000;n++){
    if(mode==='gap' && n>=1000 && n<1060)continue;
    if(mode==='pause' && n===1500)step({status:'paused'},10000);
    const speed=mode==='missing' && n===1000?null:n===999?35.2:n===1987?287.4:
      Math.round(1200+740*Math.cos(n/100))/10;
    seen.add(speed);
    const s=step({speed,currentMs:n*20,progress:n/3000,sector:1+Math.floor(n/1000),
      lastSectorMs:n>=1000?20000:null,tyresOut:mode==='invalid' && n===1000?4:0},20);
    assert.equal(s.finishTrace,null);
  }
  const done={completedLaps:1,lastMs:60000,bestMs:60000};
  const onLine=step({...done,speed:145});assert.equal(onLine.finishTrace,null);
  step(done);const results=step(done,850);
  assert.equal(results.resultAt,results.t);
  assert.equal(step({...done,speed:1}).finishTrace,null);
  return {results,seen};
}
test('complete results carry at most 128 real speed samples and independent sector times',()=>{
  for(const mode of ['complete','pause']){
    const {results:d,seen}=finalLap(mode),a=d.finishTrace;
    assert.ok(a && a.length>=100 && a.length<=128);
    assert.equal(a[0][0],0);near(a.at(-1)[0],.999667);
    assert.ok(a.every(([t,v],i)=>seen.has(v) && (!i || t>a[i-1][0])));
    assert.ok(a.some(([t,v])=>t===.333 && v===35.2));
    assert.ok(a.some(([t,v])=>t===.662333 && v===287.4));
    assert.deepEqual(d.sectors.map(x=>x.seconds),[20,20,20]);
    assert.ok(JSON.stringify(a).length<3000);
  }
});
test('partial, interrupted, missing-speed and invalid final laps never synthesize a profile',()=>{
  for(const mode of ['partial','gap','missing','invalid'])assert.equal(finalLap(mode).results.finishTrace,null,mode);
});
