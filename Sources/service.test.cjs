// Synthetic shared-memory snapshots. These exercise the actual P5 state.js.
// Timings are guard intervals, never expected service durations.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {ApexState}=require('../runtime/resources/app/state.js');
const live={status:'live',session:2,car:'Coupe',track:'GP',laps:8,completedLaps:2,flag:0,
  currentMs:31400,gas:0,gear:1,speed:0,fuel:20,maxFuel:90,compound:'Soft',
  tyreTemp:[89,92,93,90],tyrePressure:[26.5,26.5,27,27],tyreWear:[93.8,94.6,95.1,94.4],
  carDamage:[2.2,0,1,0,0],carCoordinates:[60,1,180]};
const fresh={tyreTemp:[70,71,71,70],tyrePressure:[24,24,24.3,24.3],tyreWear:[99.2,99.2,99.3,99.4]};
const road={speed:110},lane={speed:40,inPitLane:true},box={inPit:true,inPitLane:true};
const old=[26.5,25.9,28.1,27.9],fitted=[0,.001,.002,0];
const all={isRefueling:true,isRepairing:true,isChangingTyres:true};
function session(mode='ac'){
  const state=new ApexState();
  const bits=mode==='direct'?{isRefueling:false,isRepairing:false,isChangingTyres:false}:{};
  let now=0,id=0;
  const frame=(raw={},extra={},ms=20)=>{
    id++;
    const csp=mode==='ac'?null:{...bits,isInPit:!!raw.inPit,isInPitlane:!!raw.inPitLane,
      generation:1,seq:2*id,tyreVirtualKM:old,jumpSerial:0,tyreSetSerial:0,...extra};
    return state.update({...live,csp,packetId:id,graphicsId:id,...raw},now+=ms);
  };
  function hold(raw={},extra={},n=32,ms=20){
    let d;
    for(let i=0;i<n;i++)d=frame({...box,...raw},extra,ms);
    return d;
  }
  function arrive(){
    frame(road);frame(lane);frame({...lane,speed:5});
  }
  function stop(){
    arrive();return hold();
  }
  return {state,frame,hold,stop,arrive};
}
test('P4 direct service, parallel start, independent confirmations, no premature completion',()=>{
  const {arrive,hold,frame}=session('direct');
  arrive();
  assert.equal(hold({},all,16).service,null);
  const a=hold({},all,1);
  assert.equal(a.pitLink,'direct');
  assert.equal(a.service.source,'csp');
  assert.equal(a.service.tyreStart,a.t);
  assert.equal(a.service.tyreAt,a.t);
  assert.deepEqual([a.service.tyres,a.service.fuel,a.service.repair],['active','active','active']);
  const data={fuel:29.324,carDamage:[0,0,0,0,0]};
  const reset={tyreSetSerial:1,tyreVirtualKM:fitted};
  const b=hold(data,{...all,...reset});
  for(const key of ['tyres','fuel','repair'])assert.equal(b.service[key],'active');
  const c=hold(data,{...reset,isRepairing:true});
  assert.deepEqual([c.service.tyres,c.service.fuel,c.service.repair],['done','done','active']);
  assert.equal(c.service.tyreStart,a.service.tyreStart);
  assert.equal(c.service.litres,9.324);
  assert.equal(c.fuel,'29.3');
  const d=hold(data,reset);
  assert.equal(d.service.repair,'done');assert(d.service.repairAt>c.service.tyreAt);
  assert.equal(d.service.tyreAt,c.service.tyreAt);
  assert.equal(a.service.tyres,'active','earlier snapshots must be immutable');
  assert.equal(frame({...box,speed:1.5}).service,null);
  assert.equal(frame(lane).service,null);
  assert.equal(frame(road).service,null);
});
test('P4 no activation on requests, timers, callback alone, warnings or bad flags',()=>{
  const {stop,hold}=session('direct');stop();
  assert.equal(hold({mandatoryPitDone:true},{tyreSetSerial:2,isRequestingPitStop:true},300).service,null);
  assert.equal(hold({},{isChangingTyres:'false',isRefueling:'true',isRepairing:1}).service,null);
  assert.equal(hold({}, {...all,isInPit:false}).service,null);
  assert.equal(hold({},all,3).service,null);
  assert.equal(hold({}).service,null);
  assert.equal(hold({flag:2},all).service,null);
  assert.equal(hold({penaltyTime:3},all).service,null);
  assert.equal(hold({},all).service.tyres,'active');
  assert.equal(hold({},{tyreSetSerial:3}).service,null,'a trailing edge alone does not confirm work');
  assert.equal(hold({...fresh},{tyreSetSerial:3}).service,null,'unchanged virtual kilometres veto wear heuristic');
});
test('P4 legacy VKM reset, same compound, four valid corners, durable change only',()=>{
  const {stop,hold}=session('legacy');
  assert.equal(stop().pitLink,'legacy');
  for(const tyreVirtualKM of [[0,0,1,1],[0,0,0,8],[.2,.2,.2,.2],[0,0,0,null],[0,0,0,-1],[0,0,0,Infinity]])
    assert.equal(hold({},{tyreVirtualKM}).service,null);
  assert.equal(hold({},{tyreVirtualKM:fitted},8).service,null);
  assert.equal(hold({}).service,null);
  const d=hold({},{tyreVirtualKM:fitted});
  assert.equal(d.service.tyres,'done');
  assert.equal(d.service.tyreStart,null);
  assert.equal(d.service.source,'csp');
  assert.deepEqual([d.service.fuel,d.service.repair],[null,null]);
  assert(!Object.hasOwn(d,'carCoordinates')&&!Object.hasOwn(d,'csp'));
});
test('P4 AC tyre change requires a new stable measured compound or all four raw resets',()=>{
  const {stop,hold}=session();assert.equal(stop().pitLink,'ac');
  for(const raw of [ {compound:' soft '},{compound:'--'},{compound:''},{compound:'unknown'},
    {tyreWear:fresh.tyreWear},{tyrePressure:fresh.tyrePressure,tyreTemp:fresh.tyreTemp},
    {...fresh,tyreWear:[99,99,99,94.4]},{...fresh,tyrePressure:[0,0,25,24]},
    {...fresh,tyreWear:[100,100,100,200]},{...fresh,tyrePressure:[30,30,30,30]},
    {...fresh,tyreTemp:[70,71,72,89.5]},{...fresh,tyreTemp:null}]) assert.equal(hold(raw).service,null);
  assert.equal(hold({compound:'Hard'},{},4).service,null);
  assert.equal(hold({compound:'Medium'},{},4).service,null);
  assert.equal(hold({}).service,null);
  assert.equal(hold(fresh).service.tyres,'done');
  const b=session();b.arrive();
  const d=b.hold({compound:'Medium'});
  assert.equal(d.service.tyres,'done','change may precede the stop hold threshold');
  assert.equal(d.service.source,'ac');
  assert.equal(d.service.repair,null);
});
test('P4 AC fuel and damage changes require stable raw evidence, sampled independently',()=>{
  const {stop,hold}=session();stop();
  for(const raw of [{fuel:20.19},{fuel:null},{fuel:19.92},{fuel:91},{fuel:NaN},
    {carDamage:[1.8,0,1,0,0]},{carDamage:[0,1,1,0,0]},{carDamage:[0,0,null,0]},
    {carDamage:[-20,0,1,0]},{carDamage:[]},{carDamage:[2.2,0,1,0,78]}])
    assert.equal(hold(raw).service,null);
  assert.equal(hold({fuel:30,carDamage:[0,0,0,0]},{},4).service,null);
  assert.equal(hold().service,null);
  let d;
  for(let j=0;j<45;j++)d=hold({fuel:20+j*.05},{},1);
  assert.equal(d.service.fuel,'active');assert.equal(d.service.repair,null);
  assert.equal(d.service.litres,2.2);assert.equal(d.service.tyres,null);
  const e=hold({fuel:22.2,carDamage:[1,0,1,0]},{},12);
  assert.equal(e.service.repair,'active');
  const f=hold({fuel:22.2,carDamage:[1,0,1,0]});
  assert.equal(f.service.repair,'done');assert.equal(f.service.fuel,'done');
  assert.equal(f.service.fuelStart,d.service.fuelStart);
  const g=hold({fuel:22.2,carDamage:[1,0,1,0]});
  assert.equal(g.service.repairAt,f.service.repairAt);
});
test('P4 explicitly inactive flags allow measured updates but no inferred active animation',()=>{
  const {stop,hold}=session('direct');stop();
  const data={fuel:21,carDamage:[0,0,0,0],...fresh};
  assert.equal(hold(data,{tyreVirtualKM:null},12).service,null);
  const d=hold(data,{tyreVirtualKM:null});
  assert.equal(d.service.tyres,null);assert.equal(d.service.fuel,'done');
  assert.equal(d.service.repair,'done');assert.equal(d.service.repairStart,null);
});
test('P4 suppresses spawning, lane-only stops, drive-throughs and teleport/reconnect artefacts',()=>{
  for(const approach of [[],[road],[lane],[road,{...lane,speed:0}],[road,{speed:120,inPit:true}]]){
    const {frame,hold}=session('direct');for(const a of approach)frame(a);
    assert.equal(hold({fuel:75,compound:'Medium'},all).service,null);
  }
  for(const exit of [{speed:2},{gear:-1},{speed:null},{status:'off'},{status:'paused'},
    {status:'replay'},{status:'stale'},{track:'other'},{session:1},{car:'other'},
    {currentMs:0},{completedLaps:0},{completedLaps:8},{carCoordinates:[60,1,190]},
    {carCoordinates:null},{carCoordinates:[60,NaN,180]}]){
    const {frame,hold,stop}=session('direct');stop();assert(hold({},all).service);
    assert.equal(frame({...box,...exit},all).service,null,JSON.stringify(exit));
    assert.equal(hold({compound:'Medium',fuel:40},all).service,null);
  }
  const {arrive,hold}=session();arrive();
  assert.equal(hold({carCoordinates:[600,1,180],fuel:90,compound:'Hard'}).service,null);
});
test('P4 stale frames, gap, changed generation and jump invalidate the visit',()=>{
  for(const extra of [{generation:2},{jumpSerial:1}]){
    const {stop,hold}=session('direct');stop();assert.equal(hold({},all).service.tyres,'active');
    assert.equal(hold({fuel:40},{...all,...extra}).service,null);
  }
  const a=session('direct');a.stop();assert(a.hold({},all).service);
  assert.equal(a.hold({},{},1,601).service,null);
  assert.equal(a.hold({fuel:22},all).service,null);
  const b=session('direct');b.stop();assert(b.hold({},all).service);
  assert.equal(b.hold({csp:null}).service,null);
  const c=session('direct');c.stop();assert.equal(c.hold({},{...all,seq:620}).service,null);
  const e=session();e.stop();assert.equal(e.hold({packetId:1000,compound:'Medium'}).service,null);
});
test('P4 repeated visits forget all service state and preserve raw accelerator',()=>{
  const {arrive,hold,frame}=session('legacy');
  arrive();assert.equal(hold({fuel:30}).service.fuel,'done');
  frame(lane);frame(road);arrive();
  const d=hold({gas:99.2});assert.equal(d.service,null);
  assert.equal(d.rawGas,99.2);
  assert.equal(d.gas,99);
  assert.equal(hold({},{tyreVirtualKM:fitted}).service.tyres,'done');
});
test('P4 cannot infer repairs, changes or fills from cleared pages or one corrupted baseline',()=>{
  const x=session();x.stop();
  assert.equal(x.hold({tyrePressure:[0,0,0,0],carDamage:[0,0,0,0],fuel:60,compound:'Wet'}).service,null);
  const b=session();b.frame(road);b.frame(lane);
  b.frame({...lane,speed:2,compound:'Wet',fuel:2,carDamage:[33,2,0,0,0]});
  assert.equal(b.hold().service,null);
});
test('P4 slow wear drift and partial VKM do not become a new set, even after a long stop',()=>{
  const x=session();x.stop();
  for(let i=0;i<200;i++){
    const tyreWear=fresh.tyreWear.map((v,j)=>live.tyreWear[j]+(v-live.tyreWear[j])*i/200);
    assert.equal(x.hold({...fresh,tyreWear},{},1).service,null);
  }
  assert.equal(x.hold(fresh).service,null);
  const y=session('legacy');y.stop();
  assert.equal(y.hold(fresh,{tyreSetSerial:1,tyreVirtualKM:[0,0,0,null]}).service,null);
});
test('P4 old CSP without usable VKM can corroborate a set event with simultaneous physical changes',()=>{
  const x=session('legacy');x.frame(road);x.frame(lane,{tyreVirtualKM:null});
  x.hold({},{tyreVirtualKM:null});
  assert.equal(x.hold({},{tyreSetSerial:1,tyreVirtualKM:null}).service,null);
  const b=x.hold(fresh,{tyreSetSerial:1,tyreVirtualKM:null});
  assert.equal(b.service.tyres,'done');assert.equal(b.service.source,'csp');
});
test('P4 CSP reset on the OFF frame keeps the transition continuous until confirmed',()=>{
  const {stop,hold}=session('direct');stop();
  const begin=hold({},{isChangingTyres:true}).service.tyreStart;
  for(let n=0;n<=12;n++){
    const value=hold({},{tyreVirtualKM:fitted},1).service;
    assert.equal(value.tyres,n<8?'active':'done');assert.equal(value.tyreStart,begin);
  }
  const x=session('legacy');x.frame(road);x.frame(lane,{tyreVirtualKM:null});
  x.hold({},{tyreVirtualKM:null},180);
  assert.equal(x.hold(fresh,{tyreSetSerial:1,tyreVirtualKM:null}).service.tyres,'done');
});
