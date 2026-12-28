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
const change={isChangingTyres:true},rear=[26.5,25.9,.01,.02],front=[0,.02,28.1,27.9];
test('P5 | isolate axle pairs in live direct and legacy streams; missing or contradictory corners never turn green',()=>{
  for(const mode of ['direct','legacy'])for(const [km,mask] of [[front,3],[rear,12],[fitted,15],[old,0],
   [[0,.01,0,27.9],0],[[0,.02,28.1,null],0],[[0,.02,1,27.9],0],[[0,25.9,28.1,27.9],0]]){
   const s=session(mode);
   s.stop();
   if(mode==='direct'){
     const first=s.hold({},change);
     assert.equal(first.service.tyres,'active');
     assert.equal(first.service.mask,0);
     assert.deepEqual(first.service.wheelAt,[null,null,null,null]);
   }
   const d=s.hold({},{tyreVirtualKM:km});
   if(!mask){assert.equal(d.service,null);continue;}
   assert.equal(d.service.tyres,'done');
   assert.equal(d.service.mask,mask);
   assert.deepEqual(d.service.wheelAt.map((v,i)=>v!=null),[1,2,4,8].map(v=>!!(v&mask)));
   const out=s.frame(lane);
   assert.equal(out.p5.review.confirmed,1);
   assert.equal(out.p5.review.mask,mask);
   assert.equal(out.p5.warmMask,mask);
   assert.equal(out.p5.review.tyres,mode==='direct'?.64:null);
   assert.equal(out.p5.review.starts.tyres,mode==='direct'?.64:null);
  }
});
test('P5 | compound-only change retains set-level information; single-axle VKM always wins',()=>{
  for(const [km,mask] of [[front,3],[rear,12],[old,0],[null,0],[fitted,15],[[0,0,0,null],0]]){
    const s=session('direct');s.stop();s.hold({},change);
    const d=s.hold({compound:'Med'},{tyreVirtualKM:km});
    assert.equal(d.service.mask,mask);
    assert.equal(d.service.tyres,'done');
    assert.equal(s.frame(lane).p5.warmMask,mask);
  }
  const v=session();v.stop();
  assert.equal(v.hold({compound:'Medium'}).service.mask,0);
});
test('P5 | both axle orders are timed independently, no premature green or mutated history',()=>{
  for(const [km,mask] of [[front,3],[rear,12]]){
    const s=session('direct');s.stop();s.hold({},change);
    assert.equal(s.hold({},{...change,tyreVirtualKM:km},2).service.mask,0);
    const ax=s.hold({},{...change,tyreVirtualKM:km});
    assert.equal(ax.service.tyres,'active');
    assert.equal(ax.service.mask,mask);
    const changed=s.hold({},{...change,tyreVirtualKM:fitted});
    assert.equal(changed.service.tyres,'active');
    assert.equal(changed.service.mask,15);
    const final=s.hold({},{tyreVirtualKM:fitted});
    assert.equal(final.service.mask,15);
    assert.equal(final.service.tyres,'done');
    const f=final.service.wheelAt;
    assert.equal(f[0],f[1]);assert.equal(f[2],f[3]);
    assert.equal(f[0]<f[2],mask===3);
    assert.equal(ax.service.mask,mask);
  }
});
test('P5 | original AC axle inference requires simultaneous wear/temperature/pressure evidence on both sides',()=>{
  for(const mask of [1,3,7,10,12,15]){
    const s=session();s.stop();
    const data=Object.fromEntries(Object.keys(fresh).map(k=>[k,live[k].map((v,i)=>mask&(1<<i)?fresh[k][i]:v)]));
    const d=s.hold(data);
    assert.equal(d.service?.mask??0,[3,12,15].includes(mask)?mask:0);
    const a=session('legacy');a.frame(road);a.frame(lane,{tyreVirtualKM:null});a.hold({},{tyreVirtualKM:null});
    assert.equal(a.hold(data,{tyreVirtualKM:null}).service,null);
  }
});
test('P5 | partially observed or dropped operations omit elapsed times and never imply completion',()=>{
  const s=session('direct');s.arrive();
  const active=s.hold({},change);assert(active.service);
  s.hold({},{tyreVirtualKM:front});
  const out=s.frame(lane);
  assert.equal(out.p5.review.starts.tyres,null);assert.equal(out.p5.review.tyres,null);
  for(const raw of [{status:'paused'},{status:'replay'},{status:'stale'},{csp:null},{carCoordinates:[52,0,60]}]){
    const v=session('direct');v.stop();v.hold({},change);
    const d=v.hold(raw,{tyreVirtualKM:front});
    assert.equal(d.p5.review,null);assert.equal(d.service,null);assert.equal(d.p5.warmMask,0);
    assert.equal(v.frame(lane).p5.review,null);
  }
});
test('P5 | service areas follow measured improvements only, never the repair plan',()=>{
  const start={engineLife:840,suspension:[.2,.1,0,0]};
  for(const [input,extra,zones] of [
    [{carDamage:[.5,0,1,0]},{},1],[{carDamage:[2.2,0,0,0]},{},4],[{carDamage:[0,0,0,0]},{},5],
    [{},{engineLife:841},16],[{},{suspension:[.1,.1,0,0]},32],
    [{carDamage:[0,0,0,0]},{suspension:[.1,.1,0,0],engineLife:890},53],
    [{},{engineLife:840.2},0],[{},{engineLife:831},0],[{},{suspension:[.2,null,0,0]},0],
    [{},{suspension:[.1,.4,0,0]},0],[{},{planBody:true,planEngine:true,planSusp:true},0]
  ]){
    const s=session('direct');s.frame(road);s.frame(lane,start);s.frame({...lane,speed:4},start);s.hold({},start);
    assert.equal(s.hold({},{...start,isRepairing:true}).service.zones,0);
    const d=s.hold(input,{...start,...extra});
    assert.equal(d.service?.zones??0,zones);assert.equal(d.service?.repair,zones?'done':undefined);
    const a=s.frame(lane).p5.review;
    assert.equal(a?.zones??0,zones);
    if(zones)assert.equal(a.confirmed,4);
  }
});
test('P5 | direct service timing preserves sequencing and overlap; observations never fabricated from totals',()=>{
  const s=session('direct');s.stop();
  s.hold({},{isRefueling:true},20);
  s.hold({fuel:25},{...all},20);
  s.hold({fuel:29},{...change,isRepairing:true},20);
  s.hold({fuel:29,carDamage:[.1,0,1,0]},{...change},20);
  s.hold({fuel:29,carDamage:[.1,0,1,0]},{tyreVirtualKM:rear},25);
  const r=s.frame(lane).p5.review;
  assert.deepEqual([r.confirmed,r.zones,r.mask,r.litres],[7,1,12,9]);
  assert.deepEqual(r.starts,{fuel:.64,repair:1.04,tyres:1.04});
  assert.deepEqual([r.fuel,r.repair,r.tyres],[.8,.8,1.2]);
  assert(r.stop>=2.7);
  const a=session();a.stop();a.hold({fuel:21,carDamage:[0,0,0,0]});
  const b=a.frame(lane).p5.review;
  assert.equal(b.confirmed,6);assert.equal(b.fuel,null);assert.equal(b.repair,null);
  assert.equal(a.frame({...road,completedLaps:8}).p5.review.litres,1);
});
test('P5 | CSP plan, limit, guidance and targets are sanitized, read-only and ephemeral',()=>{
  const c={limit:60,preset:1,planFuel:8.7,planTyres:true,planBody:false,planEngine:true,planSusp:false,
   ahead:18,right:-1.2,optimal:[85,86,87,88]};
  const s=session('direct');assert.equal(s.frame(road,c).p5.limit,null);
  const d=s.frame(lane,c);
  for(const k in c)assert.deepEqual(d.p5[k],c[k],k);
  assert.equal(d.service,null);
  assert.equal(s.hold({},c).p5.preset,null);
  const r=s.frame(lane,c);assert.equal(r.p5.ahead,null);assert.equal(r.p5.review,null);
  const no=s.frame(road,c);assert.equal(no.p5.planFuel,null);assert.equal(no.p5.warmMask,0);
  const q=s.frame(lane,{limit:0,preset:-1,planFuel:111,planTyres:'true',ahead:Infinity,right:3,optimal:[-1,90,0]});
  for(const k of ['preset','limit','planFuel','planTyres','ahead','right'])assert.equal(q.p5[k],null);
  assert.deepEqual(q.p5.optimal,[null,90,null,null]);
  assert.equal(s.frame(lane,{ahead:-2.5}).p5.ahead,null);
  assert.equal(s.frame(lane,{ahead:.5}).p5.ahead,.5);
  assert.equal(s.frame(lane,{ahead:-.2}).p5.ahead,-.2);
  assert.equal(s.frame({...lane,status:'paused'},c).p5.ahead,null);
});
test('P5 | same-session estimate only after measured service, similar paths and continuous coordinates',()=>{
  const s=session();
  const pos=(x,z=180)=>({carCoordinates:[x,1,z]});
  s.frame(road);for(let i=1;i<=15;i++)assert.equal(s.frame({...lane,...pos(60+i)}).p5.ahead,null);
  s.hold(pos(76));s.hold({...pos(76),fuel:24});
  s.frame({...lane,...pos(77)});
  for(let i=76;i>=60;i--)s.frame({...road,...pos(i)});
  for(let i=61;i<69;i++)s.frame({...lane,...pos(i)});
  const d=s.frame({...lane,...pos(69)});
  assert.equal(d.p5.ahead,7);assert(d.p5.estimated);assert.equal(d.p5.right,null);
  assert.equal(s.frame({...lane,...pos(60,175)}).p5.ahead,null);
  assert(!('carCoordinates' in d));assert(!('target' in d.p5));
});
test('P5 | mandatory race window honors verified clock and stable game marker only',()=>{
  const s=session('legacy');
  const x={winStart:240000,winEnd:460000,simTime:270000};
  const r={...road,timedRace:true};
  assert.equal(s.frame(r,x).p5.window,'open');
  assert.equal(s.frame(r,{...x,simTime:422000}).p5.window,'closing');
  assert.equal(s.frame(r,{...x,simTime:470000}).p5.window,null);
  assert.equal(s.frame({...r,mandatoryPitDone:true},x).p5.window,'open');
  assert.equal(s.frame(r,x).p5.window,'open');
  for(let i=0;i<12;i++)s.frame(r,{...x,mandatoryDone:true});
  assert.equal(s.frame(r,x).p5.window,'valid');
  const a=session();
  for(let i=0;i<16;i++)assert.equal(a.frame({...road,mandatoryPitDone:true}).p5.window,null);
  const rr={...road,pitWindowStart:3,pitWindowEnd:5};
  assert.equal(a.frame(rr).p5.window,'open');
  assert.equal(a.frame({...rr,completedLaps:4}).p5.window,'closing');
  assert.equal(a.frame({...rr,completedLaps:5}).p5.window,null);
  assert.equal(a.frame({...rr,timedRace:true}).p5.window,null);
  assert.equal(a.frame({...rr,session:0}).p5.window,null);
});
test('P5 | consumption needs two complete measured clean laps, respects line offset and timed races',()=>{
  function lapSeries(timedRace,bad={}){
    const {frame}=session();let d;
    for(let i=0;i<=400;i++){
      const n=Math.floor(i/100),raw={...road,currentMs:(i%100)*200,completedLaps:n,
        lastMs:n?20000:null,fuel:13-.02*i,timedRace,progress:(.26+(i%100)/100)%1};
      d=frame({...raw,...bad[i]}, {},200);
      if(i<200)assert.equal(d.p5.avg,null);
      if(i===200 && !Object.keys(bad).length){
        assert.equal(d.p5.avg,2);assert.equal(d.p5.range,4.5);assert.equal(d.p5.short,timedRace?null:3);
      }
    }
    return d.p5;
  }
  assert.equal(lapSeries(false).avg,2);assert.equal(lapSeries(true).short,null);
  assert.equal(lapSeries(false,{10:lane,130:{invalidLap:true},240:{fuel:25}}).avg,null);
  assert.equal(lapSeries(false,{8:{tyresOut:4},120:{fuel:null},220:{penaltyTime:1}}).avg,null);
});
test('P5 | final box guidance survives the stop guard, never rolls back to plan',()=>{
  const s=session('direct');
  s.frame(road);
  const c={ahead:1.2,right:.14,planFuel:5,planTyres:true};
  const q=s.frame({...lane,speed:4},c).p5;
  assert.equal(q.ahead,1.2);
  for(let i=0;i<16;i++){
    const a=s.hold({},{...c,ahead:.4-i*.02},1).p5;
    assert.equal(a.ahead,Number((.4-i*.02).toFixed(2)));
    assert.equal(a.guideAt,q.guideAt);
    assert.equal(a.planFuel,null);
  }
  assert.equal(s.hold({},c,1).p5.ahead,null);
  const b=session('direct');b.frame(road);b.frame(lane);
  assert.equal(b.hold({},c,1).p5.ahead,null);
});
test('P5 | a second verified axle extends earlier proof even with a gap in the CSP signal',()=>{
  for(const mode of ['legacy','direct'])for(const km of [front,rear]){
    const s=session(mode);
    s.stop();if(mode==='direct')s.hold({},change);
    const first=s.hold({},{tyreVirtualKM:km},12);
    const mask=km===front?3:12;
    assert.equal(first.service.mask,mask);
    assert.equal(first.service.tyres,'done');
    const pulse=mode==='direct'?change:{};
    const extra=s.hold({},{tyreVirtualKM:fitted,...pulse},4);
    assert.equal(extra.service.mask,mask);
    if(mode==='direct'){
      const running=s.hold({},{tyreVirtualKM:fitted,...pulse},30);
      assert.equal(running.service.mask,mask);
    }
    const final=s.hold({},{tyreVirtualKM:fitted},15);
    assert.equal(final.service.mask,15);
    for(let i=0;i<4;i++)if(mask&(1<<i))assert.equal(first.service.wheelAt[i],final.service.wheelAt[i]);
    assert(!final.events.includes('service'));
    assert.equal(first.service.mask,mask);
    const out=s.frame(lane).p5;
    assert.equal(out.review.mask,15);
    assert.equal(out.warmMask,15);
    assert.equal(out.review.tyres,null);
  }
  const a=session('legacy');a.stop();
  a.hold({},{tyreVirtualKM:front});
  assert.equal(a.hold({},{tyreVirtualKM:rear}).service.mask,3);
});
test('P5 | warm-up starts from last valid, per-corner temperatures and ends on the next crossing',()=>{
  const s=session();s.stop();
  s.hold(fresh);
  const q=s.frame(lane).p5;
  assert.deepEqual(q.warmBase,fresh.tyreTemp);
  const r=s.frame(road).p5;
  assert.equal(r.warmMask,15);
  assert.deepEqual(r.warmBase,fresh.tyreTemp);
  assert.deepEqual(r.optimal,[null,null,null,null]);
  assert.equal(s.frame({...road,completedLaps:3,currentMs:10}).p5.warmMask,0);
  const a=session();a.stop();a.hold({compound:'Medium'});
  assert.equal(a.frame(lane).p5.warmMask,0);
});
test('P5 | interrupted direct signal cannot be repaired by an unobserved falling edge or a later packet',()=>{
  const x=session('direct');x.stop();x.hold({},change);
  assert.equal(x.hold({},{isChangingTyres:null},2).service,null);
  assert.equal(x.hold({},{tyreVirtualKM:fitted}).service,null);
  assert.equal(x.frame(lane).p5.review,null);
  const y=session('direct');y.frame(road);y.frame(lane);
  y.frame({...lane,speed:4},{engineLife:0,suspension:[.5,0,0,0]});
  assert.equal(y.hold({},{engineLife:1000,suspension:[0,0,0,0]}).service,null);
});
test('P5 | remember real staggered corner observations but never show a single unpaired corner',()=>{
  const s=session('direct');s.stop();
  const first=s.hold({},{...change,tyreVirtualKM:[0,...old.slice(1)]});
  assert.equal(first.service.mask,0);
  assert.deepEqual(first.service.wheelAt,[null,null,null,null]);
  const final=s.hold({},{tyreVirtualKM:front});
  assert.equal(final.service.mask,3);
  assert(final.service.wheelAt[0]<final.service.wheelAt[1]);
});
test('P5 | malformed AC markers cannot imply a stop or fixed-lap finish',()=>{
  const r=session();
  const d=r.frame({...road,pitWindowStart:3,pitWindowEnd:5,timedRace:null});
  assert.equal(d.totalLaps,null);assert.equal(d.p5.window,null);
  const a=session('direct');a.stop();a.hold({},all);
  const out=a.hold({...fresh,inPit:null},{tyreVirtualKM:fitted});
  assert.equal(out.service,null);assert.equal(out.p5.review,null);
});
test('P5 | confirmed history survives a real pause, never a session change',()=>{
  const s=session();s.stop();s.hold(fresh);
  const last=s.frame(lane).p5.review;
  assert(last);
  s.frame({status:'paused'});
  assert.deepEqual(s.frame(lane).p5.review,last);
  assert.deepEqual(s.frame(road).p5.review,last);
  assert.equal(s.frame({...road,car:'Sedan'}).p5.review,null);
});
