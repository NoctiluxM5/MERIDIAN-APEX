/* MERIDIAN APEX • Assetto Corsa (original PC game).
   Input: one normalized ACBridge NDJSON object, gear -1..N, pedal %, one-based sector,
   sector/lap clocks in ms. Output: JSON-safe snapshots, time values in seconds.
   Motion timestamps share the pausable session clock t. A valid timestamp can
   be zero. Consumers can join in progress without replaying a missed event.
   No I/O. Never infer a service from a pit timer, menu selection or mandatory-stop flag. */
(function (root, build) {
  'use strict';
  const api = build();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.ApexState = api.ApexState;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const now = () => typeof performance !== 'undefined' ? performance.now() : Date.now();
  const num = (v, min = 0, max = Infinity) => Number.isFinite(v) && v >= min && v <= max ? v : null;
  const int = (v, min, max) => Number.isInteger(v) ? num(v,min,max) : null;
  const yes = v => v === true || v === 1;
  const clean = v => typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]/g,'').trim().slice(0,96) : '';
  const rounded = v => v == null ? null : Math.round(v);
  const tenth = v => v == null ? null : v.toFixed(1);
  const rawMs = (v, min = 1) => rounded(num(v,min,86400000));
  const sec = v => v == null ? null : v/1000;
  const pad = (n,k) => String(n).padStart(k,'0');
  function fmt(ms) {
    return ms == null ? '--' : Math.floor(ms/60000)+':'+pad(Math.floor(ms/1000)%60,2)+'.'+pad(ms%1000,3);
  }
  function basic(r, t, status) {
    const v = num(r.speed,0,3000);
    const lap = int(r.lap,1,1000000), completed = int(r.completedLaps,0,999999) ?? (lap == null ? null : lap-1);
    const ms = rawMs(r.currentMs,0), last = rawMs(r.lastMs), best = rawMs(r.bestMs);
    const session = int(r.session,-1,6), count = int(r.sectorCount,1,128), timedRace=yes(r.timedRace);
    const flag=int(r.flag,0,6), progress=num(r.progress,0,1);
    return {
      status,t,pitLink:'ac',service:null,p5:emptyInfo(),reason:clean(r.reason),car:clean(r.car),track:clean(r.track),layout:clean(r.layout),
      compound:clean(r.compound),session,flag, timedRace,extraLap:yes(r.extraLap),
      rpm:rounded(num(r.rpm,0,150000)),maxRpm:rounded(num(r.maxRpm,1,150000)),
      v,speed:rounded(v),gear:int(r.gear,-1,50),rawGas:num(r.gas,0,100),gas:rounded(num(r.gas,0,100)),brake:rounded(num(r.brake,0,100)),
      clutch:rounded(num(r.clutch,0,100)),fuel:tenth(num(r.fuel,0,50000)),maxFuel:num(r.maxFuel,0.01,50000),
      tyres:Array.from({length:4},(_,i)=>[rounded(num(r.tyreTemp?.[i],-120,600)),tenth(num(r.tyrePressure?.[i],0,500))]),
      limiter:yes(r.limiter),limiterKnown:[true,false,0,1].includes(r.limiter),
      inPit:yes(r.inPit),inPitLane:yes(r.inPitLane),hasPit:yes(r.inPit)||yes(r.inPitLane),
      airTemp:num(r.airTemp,-120,100),roadTemp:num(r.roadTemp,-120,200),
      sessionLeft:sec(rawMs(r.sessionTimeLeft,0)),penaltyTime:num(r.penaltyTime,0,86400),
      pos:int(r.position,1,10000),cars:int(r.numCars,1,10000),lap:completed==null ? lap : completed+1,
      totalLaps:timedRace || r.timedRace===null ? null : int(r.laps,1,100000), completedLaps:completed,progress,
      trackLength:num(r.trackLength,1,1000000),sec:int(r.sector,1,count??128),sectorCount:count,
      current:fmt(ms),last:fmt(last),best:fmt(best),clock:sec(ms),currentMs:ms,lastMs:last,bestMs:best,
      delta:null,deltaSource:null,stopTime:null,finishPos:null,raceTime:null,
      parked:false,lastStopTime:null,pitStopSeconds:null,pitLaneSeconds:null,
      opening:false,pitEnteredAt:null,pitExitedAt:null,pitStoppedAt:null,pitRolledAt:null,
      bestAt:null,bestGain:null,finishedAt:null,resultAt:null,finishTrace:null,
      outLap:false,finished:false,laps:[],sectors:[],phase:status,events:[]
    };
  }
  const suspect=(r,d)=>d.hasPit || yes(r.invalidLap) || r.validLap===false ||
    num(r.tyresOut,3,4)!=null || num(r.penaltyTime,.001)!=null || d.flag===6;
  const quiet=(d,threshold)=>d.v!=null && d.v<threshold && d.rawGas!=null &&
    d.rawGas<=2 && !(d.penaltyTime>0) && (!d.flag || (d.finished && d.flag===5));

  // The results graph uses only observed pairs (lap clock, speed). It is
  // independent of the distance-based reference trace used for live deltas.
  // Thin the buffer by powers of two so even an endurance lap stays bounded.
  function sampleSpeed(tr,d){
    if(tr.bad)return;
    const ms=d.currentMs,v=d.v;
    if(ms==null || v==null){if(tr.last)tr.bad=true;return;}
    const a=tr.points;
    if(tr.last){
      const gap=ms-tr.last[0];
      if(gap<0 || gap>750){tr.bad=true;return;}
      if(!gap)return; // paused clock or a repeated graphics packet
    }else if(ms>500){tr.bad=true;return;}
    tr.last=[ms,Math.round(v*10)/10];
    if(!tr.min || tr.last[1]<tr.min[1])tr.min=tr.last;
    if(!tr.max || tr.last[1]>tr.max[1])tr.max=tr.last;
    if(a.length && ms-a[a.length-1][0]<tr.period)return;
    a.push(tr.last);
    if(a.length>512){tr.points=a.filter((_,i)=>i%2===0);tr.period*=2;}
  }
  function finishSpeed(tr,ms){
    if(tr.bad || ms==null || tr.points.length<12)return null;
    const a=tr.points.slice(),start=a[0][0],end=tr.last[0];
    const tolerance=Math.min(750,ms*.015);
    if(start>tolerance || end>ms || ms-end>tolerance || end<=start)return null;
    if(a[a.length-1]!==tr.last)a.push(tr.last);
    // Restore extrema lost to thinning, preserving their actual timestamps.
    for(const pair of [tr.min,tr.max])if(!a.includes(pair))a.push(pair);
    a.sort((x,y)=>x[0]-y[0]);
    // Keep extrema in each interval and use observed lap time at both ends.
    // Never stretch a trace to reach 0 or 1 when the packets are offset.
    const keep=[a[0]];
    if(a.length>128){
      for(let i=0;i<63;i++){
        const lo=1+Math.floor(i*(a.length-2)/63),hi=1+Math.floor((i+1)*(a.length-2)/63);
        let slow=lo,fast=lo;
        for(let k=lo+1;k<hi;k++){
          if(a[k][1]<a[slow][1])slow=k;
          if(a[k][1]>=a[fast][1])fast=k;
        }
        keep.push(a[Math.min(slow,fast)]);
        if(slow!==fast)keep.push(a[Math.max(slow,fast)]);
      }
      keep.push(tr.last);
    }
    return (a.length>128?keep:a).map(([t,v])=>[Math.round(1e6*t/ms)/1e6,v]);
  }
  // AC spline zero is not necessarily at the timing line. Keep monotone, unwrapped
  // positions and interpolate at the *same* track coordinate, not equal elapsed time.
  function traceSample(tr,p,ms) {
    if (tr.bad || ms == null || p == null) return;
    const a=tr.points, prev=a[a.length-1];
    if (!prev) {
      if (ms>1200) { tr.bad=true; return; }
      a.push([p,ms]); return;
    }
    if (ms===prev[1]) return;
    let x=p+Math.floor(prev[0]);
    if (x<prev[0]-.5) x+=1;
    const dx=x-prev[0];
    if (dx<-.002 || dx>.05 || ms<prev[1] || x>a[0][0]+1.025) { tr.bad=true;return; }
    // A few thousand samples per lap suffice even on very long tracks.
    if(dx>=.0002) a.push([x,ms]);
  }
  function referenceTime(a,p) {
    if(!a || p==null) return null;
    let x=p < a[0][0] ? p+1 : p;
    let lo=0,hi=a.length-1;
    if(x<a[0][0] || x>a[hi][0]) return null;
    while(hi-lo>1){const mid=(lo+hi)>>1; if(a[mid][0]<=x)lo=mid;else hi=mid;}
    const [a0,t0]=a[lo], [a1,t1]=a[hi];
    return a1>a0 ? Math.round(t0+(t1-t0)*(x-a0)/(a1-a0)) : null;
  }
  function sameSession(prev,d) {
    if(!prev) return true;
    if(['car','track'].some(k=>prev[k] && d[k] && prev[k]!==d[k]))return false;
    if(prev.track && d.track && prev.layout!==d.layout)return false;
    if(prev.session!=null && d.session!=null && prev.session!==d.session)return false;
    if(prev.completedLaps!=null && d.completedLaps!=null && d.completedLaps<prev.completedLaps)return false;
    return true;
  }
  function sumParts(a,n) {
    let s=0;
    for(let i=0;i<n;i++){if(a[i]==null)return null; s+=a[i];}
    return s;
  }
  function rows(parts,ref,d,closed=false){
    const count=d.sectorCount ?? Math.max(parts.length,d.sec??0);
    let prefix=0,rb=0;
    return Array.from({length:count},(_,k)=>{
      const active=!closed && d.sec===k+1;
      let ms=parts[k]??null;
      if(active)ms=d.currentMs!=null && prefix!=null ? num(d.currentMs-prefix) : null;
      const best=ref?.[k]??null;
      let delta=null;
      if(active && ms!=null && prefix!=null && rb!=null && d.delta!=null)
        delta=sec(Math.round(1000*d.delta)-prefix+rb);
      else if(!active && ms!=null && best!=null)delta=sec(ms-best);
      prefix=(prefix!=null && ms!=null)?prefix+ms:null;
      rb=(rb!=null && best!=null)?rb+best:null;
      return {n:k+1,seconds:sec(ms),best:sec(best),active,done:!active&&ms!=null,delta};
    });
  }
  // P5: watch the player's own box, not the pit-stop strategy. The AC reader
  // sends unrounded measurements. Only the small derived status is broadcast.
  const channels={tyres:'isChangingTyres',fuel:'isRefueling',repair:'isRepairing'};
  const names=Object.keys(channels);
  const timed=(t,start,seconds)=>start!=null && t-start>=seconds-1e-8;
  const vector=(raw,n,lo,hi)=>{
    if(!Array.isArray(raw) || raw.length<n)return null;
    const a=raw.slice(0,n);
    for(let i=0;i<n;i++)if(num(a[i],lo,hi)==null)return null;
    return a;
  };
  const serial=n=>int(n,0,0x7fffffff);
  const compoundName=s=>/^(?:[-? ]*|unknown|none|null|n\/?a|undefined)$/i.test(s)?'':s.toUpperCase();
  function measured(r,d,csp){
    const fuel=num(r.fuel,0,d.maxFuel!=null?d.maxFuel+.05:5000);
    return {fuel,damage:vector(r.carDamage,4,0,3000),
      life:num(csp?.engineLife,0,10000),susp:vector(csp?.suspension,4,0,3000),
      compound:compoundName(d.compound),wear:vector(r.tyreWear,4,50,101),
      temp:vector(r.tyreTemp,4,-25,200),psi:vector(r.tyrePressure,4,5,90),
      km:vector(csp?.tyreVirtualKM,4,0,1e7),generation:csp?.generation,
      serial:serial(csp?.tyreSetSerial),t:d.t};
  }
  // Compare the last two rolling observations before freezing the baseline.
  // Never count a single bad approach frame as restored fuel/damage/wear.
  function beforeStop(a,prior){
    if(!prior || a.t-prior.t>.50){a.life=null;a.susp=null;return a;}
    if(prior.fuel!=null && a.fuel!=null && prior.fuel-a.fuel>.15)a.fuel=null;
    if(prior.damage && a.damage && a.damage.some((x,i)=>x-prior.damage[i]>.40))a.damage=null;
    if(prior.life==null || a.life==null || prior.life-a.life>.4)a.life=null;
    if(!prior.susp || !a.susp || a.susp.some((v,i)=>v-prior.susp[i]>.009))a.susp=null;
    if(prior.compound!==a.compound)a.compound='';
    if(prior.wear && a.wear && a.wear.some((x,i)=>prior.wear[i]-x>.50))a.wear=null;
    if(a.km && prior.km && a.km.some((v,i)=>v>prior.km[i]+.25 && prior.km[i]<.1))a.km=null;
    return a;
  }
  // Return a wheel mask only for coherent axles. A compound is a car-level
  // reading and can never place a check on a specific wheel by itself.
  function axles(reset,steady) {
    if(reset.every(Boolean))return 15;
    if(reset[0] && reset[1] && steady[2] && steady[3])return 3;
    if(reset[2] && reset[3] && steady[0] && steady[1])return 12;
    return 0;
  }
  function tyreEvidence(a,b,job,flag,noWear){
    const changed=a.compound && b.compound && a.compound!==b.compound;
    const connected=a.generation!=null && a.generation===b.generation;
    let mask=0,kind=null,corners=null;
    // Non-zero VKM is authoritative. Do not fallback to wear on a missing
    // corner, a partial reset, or a stalled/mismatched CSP generation.
    if(connected && (a.km?.some(x=>x>.01) || b.km?.some(x=>x>.01))){
      if(a.km && b.km){
        corners=a.km.map((v,i)=>v>=.1 && b.km[i]<=Math.min(.1,v*.25));
        mask=axles(corners,
          a.km.map((v,i)=>v>=.1 && Math.abs(b.km[i]-v)<=.02));
        if(mask)kind='vkm';
      }
    }else if(!noWear && !job.direct && flag==null && a.compound && b.compound &&
      a.wear && b.wear && a.temp && b.temp && a.psi && b.psi){
      const callback=connected && a.serial!=null && b.serial!=null && a.serial!==b.serial;
      const reset=b.wear.map((v,i)=>{
        if(v-a.wear[i]<.35)job.oldAt[i]=b.t;
        const heat=b.temp[i]-a.temp[i],psi=b.psi[i]-a.psi[i];
        const ok=v>=98 && v-a.wear[i]>=.75 && Math.abs(heat)>=4 &&
          Math.abs(psi)>=.30-1e-6 && heat*psi>0;
        job.burst[i]=ok && (job.burst[i] || b.t-(job.oldAt[i]??a.t)<=.45);
        return !!job.burst[i];
      });
      if(callback || !connected){
        corners=reset;
        mask=axles(reset,b.wear.map((v,i)=>Math.abs(v-a.wear[i])<=.15 &&
          Math.abs(b.temp[i]-a.temp[i])<3 && Math.abs(b.psi[i]-a.psi[i])<.25));
        if(mask)kind=callback?'set+readings':'readings';
      }
    }
    if(!mask && changed)kind='compound:'+b.compound;
    const stamp=job.touched;
    for(let i=0;i<4;i++)stamp[i]=corners?.[i] ? stamp[i]??b.t:null;
    return {mask,kind,key:kind ? kind+'|'+mask:null};
  }
  // AC damage order is front, rear, left, right. Engine life rises when
  // repaired; wheel suspension damage falls. Neither is a percentage.
  function restored(a,b){
    const gain=[0,0,0,0,0,0];
    if(a.damage && b.damage){
      if(b.damage.some((v,i)=>v>a.damage[i]+.05))return {zones:0,amount:null};
      a.damage.forEach((v,i)=>{if(v-b.damage[i]>=.5)gain[i]=v-b.damage[i]});
    }
    if(a.generation!=null && b.generation===a.generation){
      if(a.life!=null && b.life!=null && b.life-a.life>=.5)gain[4]=b.life-a.life;
      if(a.susp && b.susp && b.susp.every((v,i)=>v<=a.susp[i]+.001)){
        const m=Math.max(...a.susp.map((v,i)=>v-b.susp[i]));
        if(m>=.01-1e-6)gain[5]=m;
      }
    }
    const zones=gain.reduce((bits,x,i)=>x>0?bits|(1<<i):bits,0);
    return {zones,amount:zones?gain.reduce((s,x)=>s+x,0):null};
  }
  // Debounce individual CSP transitions. An absent bit is unknown, never
  // the trailing edge of a job. Packet duplicates do not advance a guard.
  function jobState(job,t,flag,newCspFrame,key,amount,newSample,tyres){
    if(flag!=null)job.direct=true;
    if(flag!==job.bit){
      job.bit=flag;job.edge=t;
      if(flag==null)job.on=false;
    }else if(newCspFrame && flag===true && timed(t,job.edge,.07)){
      job.on=true;job.sawOn=true;
    }else if(newCspFrame && flag===false && timed(t,job.edge,.16)){
      job.on=false;
    }
    if(key!==job.key){
      job.key=key;job.since=t;job.lastRise=t;job.peak=amount;
      job.proven=false;
    }else if(key && newSample){
      if(amount>job.peak+.02){job.peak=amount;job.lastRise=t;}
      if(timed(t,job.since,.16))job.proven=true;
    }
    // If the direct flag disappears mid-operation, discard it and never
    // infer a successful completion from loss of the feed.
    if(job.done)return 'done';
    if(job.lost)return null;
    if(job.on)return 'active';
    if(!job.proven)return null;
    if(job.direct && (flag!==false || !timed(t,job.edge,.16)))return null;
    if(!tyres && !job.sawOn && (!timed(t,job.lastRise,.5) || !newSample)){
      return !job.direct?'active':null;
    }
    if(!newSample || (job.direct && !newCspFrame))return null;
    job.done=true;
    return 'done';
  }
  function describe(service,name,state,clock){
    const stem=name==='tyres'?'tyre':name;
    if(service[name]===state)return false;
    service[name]=state;
    service[stem+'At']=state?clock:null;
    if(state==='active')service[stem+'Start']=clock;
    else if(!state)service[stem+'Start']=null;
    return true;
  }
  function newStop(){
    return {tyres:{touched:[],oldAt:[],burst:[]},fuel:{},repair:{},view:{
      mask:0,zones:0,wheelAt:[null,null,null,null],
      tyres:null,fuel:null,repair:null,source:'ac',litres:null,
      tyreAt:null,tyreStart:null,fuelAt:null,fuelStart:null,repairAt:null,repairStart:null
    }};
  }
  const emptyInfo=()=>({
    limit:null,limitAt:null,ahead:null,right:null,guideAt:null,estimated:false,
    preset:null,planAt:null,planFuel:null,planTyres:null,planBody:null,planEngine:null,planSusp:null,
    optimal:[null,null,null,null],window:null,windowAt:null,
    avg:null,range:null,short:null,warmMask:0,warmAt:null,warmBase:[null,null,null,null],review:null
  });
  const decimal=(v,n=2)=>Math.round(v*10**n)/10**n;
  // Full, consecutive, observed laps only. Never use the partial approach,
  // an in/out lap, a replay, a session jump, a penalty or a refuelling lap.
  function economy(w,r,d,prev,bad) {
    const burn=w.burn||(w.burn={history:[]});
    const fuel=num(r.fuel,0,d.maxFuel==null?5000:d.maxFuel+.05);
    const clean=!bad && !suspect(r,d) && !d.outLap && !d.finished &&
      fuel!=null && d.completedLaps!=null && d.currentMs!=null && d.gear!==-1;
    const crossed=d.events.includes('lap');
    if(crossed && d.progress!=null && d.currentMs!=null && d.currentMs<=500)burn.line=d.progress;
    if(burn.frame && clean && crossed){
      const f=burn.frame,used=f.first-fuel;
      if(prev?.completedLaps===f.lap && d.completedLaps===f.lap+1 &&
        d.lastMs>=5000 && f.samples>=12 && f.firstMs<=Math.min(500,d.lastMs*.03) &&
        prev.currentMs<=d.lastMs && f.low-fuel<=.3 && d.lastMs-prev.currentMs<=Math.min(650,d.lastMs*.03) &&
        d.currentMs<=500 && used>.05 && fuel<=f.low+.02 &&
        f.first>=used && f.running && r.lastLapValid!==false){
        burn.history.push({used,ms:d.lastMs});
        if(burn.history.length>5)burn.history.shift();
      }
    }
    if(!clean)burn.frame=null;
    else if(crossed || !prev || prev.completedLaps!==d.completedLaps){
      burn.frame=d.currentMs<=500?{first:fuel,firstMs:d.currentMs,lap:d.completedLaps,low:fuel,samples:1,running:false}:null;
    }else if(burn.frame){
      const f=burn.frame;
      if(d.currentMs<prev.currentMs || d.currentMs-prev.currentMs>700 || fuel>f.low+.02 || f.low-fuel>.3)burn.frame=null;
      else{
        f.low=Math.min(f.low,fuel);if(d.currentMs>prev.currentMs)f.samples++;
        if(d.v>20)f.running=true;
      }
    }
    const h=burn.history;
    if(h.length<2 || fuel==null || bad || d.finished)return;
    const average=h.reduce((sum,s)=>sum+s.used,0)/h.length;
    const p=d.p5;
    p.avg=decimal(average,3);p.range=decimal(fuel/average,2);
    if(d.session!==2 || d.totalLaps==null || d.completedLaps==null ||
       d.completedLaps>=d.totalLaps || d.currentMs==null || d.timedRace)return;
    // Spline zero need not match the timing line. Convert the current lap
    // position relative to the observed line, otherwise leave deficit unknown.
    const line=burn.line;
    if(line==null || d.progress==null || d.hasPit)return;
    let fraction=(d.progress-line+1)%1;
    if(d.currentMs<1000 && fraction>.8)fraction=0;
    p.short=decimal(Math.max(0,(d.totalLaps-d.completedLaps-fraction)*average-fuel));
  }
  function windows(w,r,d,csp,reliable){
    const q=d.p5,t=d.t;
    if(d.session!==2 || d.finished)return;
    let window=null;
    const a=num(csp?.winStart,0,2147483646),b=num(csp?.winEnd,1,2147483646);
    const now=num(csp?.simTime,0,2147483646);
    const from=int(r.pitWindowStart,1,100000),to=int(r.pitWindowEnd,1,100000);
    const live=a!=null && b!=null && b>a && now!=null;
    const defined=r.timedRace!==null && from!=null && to!=null && to>=from && (d.timedRace || (d.totalLaps!=null && to<=d.totalLaps));
    if(live && now>=a && now<b){
      window=b-now<=Math.min((b-a)/4,60000)?'closing':'open';
    }else if(!live && defined && !d.timedRace && d.lap!=null && d.lap>=from && d.lap<=to){
      window=d.lap===to?'closing':'open';
    }
    // Never assign an epoch to AC's raw minute fields for an in-progress
    // timed race. Trust a counted stop only with a real window and the bit.
    const counted=yes(r.mandatoryPitDone) || csp?.mandatoryDone===true;
    const canCount=live?now>=a:defined && (d.timedRace || (d.lap!=null && d.lap>=from));
    if(canCount && counted){
      if(w.countedAt==null)w.countedAt=t;
      if(reliable && timed(t,w.countedAt,.16))w.counted=true;
    }else w.countedAt=null;
    if(w.counted)window='valid';
    if(w.window!==window){w.window=window;w.windowAt=window?t:null;}
    q.window=window;q.windowAt=w.windowAt??null;
  }
  // A previous *verified* service in this session is the only source of
  // an estimated mark. Keep the raw XYZ track in memory, never transmit it.
  function rememberPath(w,p){
    if(!p){w.route=[];return;}
    const route=w.route||(w.route=[]),last=route[route.length-1];
    if(last && Math.hypot(p[0]-last[0],p[2]-last[2])<.36)return;
    route.push(p);
    if(route.length>96)route.shift();
  }
  function direction(w,p){
    if(!p || !w.route || w.route.length<5)return null;
    for(let i=w.route.length-1;i>=0;i--){
      const a=w.route[i],x=p[0]-a[0],z=p[2]-a[2],n=Math.hypot(x,z);
      if(n>=3.2 && n<=12 && Math.abs(p[1]-a[1])<=2)return [x/n,z/n];
    }
    return null;
  }
  function learnedRange(w,p){
    const ref=w.target,heading=direction(w,p);
    if(!ref || !heading || Math.abs(p[1]-ref.p[1])>1.8)return null;
    const [dx,dz]=ref.dir;
    if(dx*heading[0]+dz*heading[1]<.90)return null;
    const x=ref.p[0]-p[0],z=ref.p[2]-p[2];
    if(Math.abs(x*dz-z*dx)>4.25)return null;
    const distance=x*dx+z*dz;
    return num(distance,-3,24);
  }
  function extras(w,d,csp,prev,pos,repeated){
    const q=d.p5,t=d.t;
    if(csp){
      q.optimal=Array.from({length:4},(_,i)=>num(csp.optimal?.[i],10,200));
      if(d.hasPit){
        q.limit=num(csp.limit,5,300);
        if(q.limit!=null)q.limitAt=prev?.p5?.limit===q.limit?prev.p5.limitAt:t;
      }
    }
    if(!d.hasPit || d.parked || d.finished || !w.armed || d.pitStopSeconds!=null || d.pitRolledAt!=null || d.flag || d.penaltyTime>0)return;
    const aligned=csp && (csp.isInPitlane===true || csp.isInPit===true);
    const settling=d.inPit && (w.stop || d.v<.65);
    if(settling && prev?.p5?.ahead==null)return;
    if(aligned && !settling){
      q.preset=int(csp.preset,0,255);
      q.planFuel=num(csp.planFuel,0,d.maxFuel??5000);
      for(const k of ['planTyres','planBody','planEngine','planSusp'])
        q[k]=typeof csp[k]==='boolean'?csp[k]:null;
      if([q.preset,q.planFuel,q.planTyres,q.planBody,q.planEngine,q.planSusp].some(v=>v!=null))
        q.planAt=prev?.p5?.planAt??t;
    }
    if(d.v>=1.5 && !repeated)rememberPath(w,pos);
    if((d.v<.65 && !settling) || d.v>105 || (w.stop && d.v>=1.5))return;
    let ahead=aligned?num(csp.ahead,-6,60):null;
    let right=ahead!=null?num(csp.right,-9,9):null;
    let inferred=false;
    if(ahead==null && !csp){ahead=learnedRange(w,pos);inferred=ahead!=null;}
    if(ahead==null || (ahead<0 && !w.approach))return;
    if(ahead>0)w.approach=true;
    if(prev?.p5?.ahead!=null){
      const dt=Math.max(.001,t-prev.t);
      if(Math.abs(ahead-prev.p5.ahead)>3+dt*55)return;
    }
    q.ahead=decimal(ahead);q.right=right==null?null:decimal(right);
    q.estimated=inferred;
    q.guideAt=prev?.p5?.guideAt??t;
  }
  function newVisit(w){
    w.armed=false;w.lane=false;w.prior=null;w.base=null;w.stop=null;
    w.route=[];w.approach=false;
  }
  function archive(w,d){
    const stop=w.stop;
    if(!stop || !stop.settled || d.lastStopTime==null)return;
    const v=stop.view;
    const confirmed=(v.tyres==='done'?1:0)|(v.fuel==='done'?2:0)|(v.repair==='done'?4:0);
    if(!confirmed)return;
    const entry={at:d.t,stop:decimal(d.lastStopTime,3),mask:v.tyres==='done'?v.mask:0,
      zones:v.repair==='done'?v.zones:0,litres:v.fuel==='done'?v.litres:null,
      confirmed,starts:{tyres:null,fuel:null,repair:null}};
    for(const k of names){
      const job=stop[k];
      entry[k]=null;
      if(job.done && job.begin!=null && job.end>job.begin && !job.broken && job.begin>=stop.at &&
          job.end<=stop.at+entry.stop+.025){
        entry[k]=decimal(job.end-job.begin,3);
        entry.starts[k]=decimal(job.begin-stop.at,3);
      }
    }
    w.review=entry;
    if(entry.mask)w.warm={at:d.t,mask:entry.mask,start:stop.temps};
    if(stop.target)w.target=stop.target;
  }
  function showArchive(w,d){
    const q=d.p5;
    q.review=w.review||null;
    if(!w.warm)return;
    if((!d.hasPit && !d.outLap) || d.finished || timed(d.t,w.warm.at,90)){
      w.warm=null;return;
    }
    q.warmMask=w.warm.mask;q.warmAt=w.warm.at;
    if(w.warm.start)q.warmBase=w.warm.start.slice();
  }
  // Use the *observed* first true and first false samples for duration,
  // not the visual hold thresholds. Suppress an incomplete interval.
  function observeEdges(job,t,flag,fresh){
    if(job.done)return;
    if(flag==null){if(job.direct){job.broken=true;if(job.sawOn || job.bit===true)job.lost=true;}return;}
    if(!fresh)return;
    if(job.on && flag===false && !job.falling)job.falling=t;
    if(flag && job.falling){job.falling=null;}
    if(flag && job.bit===false && !job.on){
      job.candidate=t;
      if(job.sawOn)job.broken=true;
    }
    if(flag && job.bit==null)job.broken=true;
  }
  function activity(w,r,d,prev,gap){
    const t=d.t,q=d.p5;
    const c=r.csp;
    const signature=c && int(c.generation,1,0x7fffffff)!=null &&
      int(c.seq,2,0x7fffffff)!=null && c.seq%2===0 && typeof c.isInPit==='boolean';
    const link=signature?c:null;
    const fresh=!!link && (w.gen!==c.generation || w.seq!==c.seq);
    if(fresh){w.linkAt=t;w.seq=c.seq;}
    const healthy=link && !timed(t,w.linkAt,.25);
    const csp=healthy?link:null;
    d.pitLink=!csp?'ac':names.some(k=>typeof csp[channels[k]]==='boolean')?'direct':'legacy';
    const j=serial(link?.jumpSerial);
    const reset=link && w.gen!=null && (w.gen!==link.generation ||
      (j!=null && w.jump!=null && j!==w.jump));
    if(link){w.gen=c.generation;if(j!=null)w.jump=j;}
    const position=vector(r.carCoordinates,3,-1e6,1e6);
    const moved=position && w.position && Math.hypot(...position.map((x,i)=>x-w.position[i]))>
      5+Math.max(d.v,prev?.v??0)*(gap/1000+.10)/3.6*1.6;
    const interrupted=w.position && !position;
    w.position=position;
    const repeated=r.packetId!=null && r.packetId===w.packetId;
    if(!repeated){w.packetId=r.packetId;w.packetAt=t;}
    const stale=repeated && timed(t,w.packetAt,.25);
    const bad=r.inPit===null || r.inPitLane===null || gap>600 || reset || moved || interrupted || d.v==null ||
      d.events.includes('restart') || d.events.includes('resume') || d.gear===-1 || stale;
    if(bad || d.finished){
      newVisit(w);w.warm=null;w.countedAt=null;
      if(w.burn)w.burn.frame=null;
      q.review=w.review||null;
      return;
    }
    economy(w,r,d,prev,bad);
    windows(w,r,d,csp,!repeated);
    if(d.events.includes('pitEnter'))w.warm=null;
    if(d.events.includes('pitRoll') && d.v>=1.5)archive(w,d);
    showArchive(w,d);
    extras(w,d,csp,prev,position,repeated);
    if(!d.hasPit){
      newVisit(w);
      w.armed=d.v>12;
      return;
    }
    if(!w.armed || d.parked)return;
    if(!d.inPit || d.v>=1.5){
      if(w.stop){newVisit(w);return;}
      if(!d.inPit && d.inPitLane && d.v>=1.5)w.lane=true;
      if(w.lane && d.v>=1.5 && !repeated){
        w.prior=w.base;w.base=measured(r,d,csp);
      }
      return;
    }
    if(!w.lane || !w.base)return;
    if(!w.stop){
      if(d.v>=.65 || repeated)return;
      if(t-w.base.t>2){newVisit(w);return;}
      w.base=beforeStop(w.base,w.prior);
      w.stop=newStop();
      w.stop.at=t;
      const dir=direction(w,position);
      if(dir && position)w.stop.target={p:position,dir};
    }
    const a=w.base,b=measured(r,d,csp),jobs=w.stop,view=jobs.view;
    jobs.temps=d.tyres.map(pair=>num(pair[0],-25,200));
    if(a.psi && Array.isArray(r.tyrePressure) && r.tyrePressure.length===4 &&
       r.tyrePressure.every(v=>v===0)){newVisit(w);return;}
    if(a.generation!=null && (!healthy || csp.generation!==a.generation))jobs.noWear=true;
    const direct=name=>csp?.isInPit===true && typeof csp[channels[name]]==='boolean'?
      csp[channels[name]]:null;
    const added=b.fuel!=null && a.fuel!=null ? b.fuel-a.fuel:null;
    const repaired=restored(a,b);
    const tyre=tyreEvidence(a,b,jobs.tyres,direct('tyres'),jobs.noWear);
    const amounts={tyres:null,fuel:added>=.2-1e-6?added:null,repair:repaired.amount};
    const settled=d.pitStopSeconds!=null;
    if(settled)jobs.settled=true;
    let changed=false;
    for(const name of names){
      const job=jobs[name],isTyre=name==='tyres',flag=direct(name);
      const key=isTyre?tyre.key:name==='repair'?(repaired.zones?'repair:'+repaired.zones:null):amounts[name]!=null?name:null;
      const aux=isTyre?(tyre.kind==='vkm'||tyre.kind==='set+readings'):
        name==='repair' && (repaired.zones&48)!==0;
      const reliable=!repeated && (!aux || fresh);
      observeEdges(job,t,flag,fresh&&!repeated);
      const value=jobState(job,t,flag,fresh&&!repeated,key,amounts[name],reliable,isTyre);
      if(job.on && job.candidate!=null && job.begin==null)job.begin=job.candidate;
      if(value==='done' && job.end==null && job.falling!=null)job.end=job.falling;
      // In per-axle mode a provider can drop its single work bit between
      // the two axles. Accept additional proof after the first confirmation
      // only if every previously established corner is still present.
      if(isTyre && job.locked){
        if(job.on)job.broken=true; // a second job cannot be timed as a single span
        const idle=!job.direct || (flag===false && timed(t,job.edge,.16) && fresh);
        if(idle && reliable && !job.lost && job.proven && tyre.mask!==view.mask &&
           (tyre.mask&view.mask)===view.mask && tyre.mask){
          view.wheelAt=view.wheelAt.map((at,i)=>at??(tyre.mask&(1<<i)?job.touched[i]:null));
          view.previousMask=view.mask;
          view.tyreExtendedAt=t;
          view.mask=tyre.mask;
          // No second service/dispatch event. Leave the original timestamp
          // intact if the first animation is still visible.
          if(t-view.tyreAt>1.15)view.tyreAt=t;
        }
      }
      // Simultaneous work can finish in more than one measured burst.
      // Merge proven repairs only if no previously recorded zone regresses.
      if(name==='repair' && job.locked && repaired.zones && (repaired.zones&view.zones)===view.zones &&
         reliable && job.proven && !job.lost && (!job.direct || (flag===false && timed(t,job.edge,.16) && fresh))){
        view.zones=repaired.zones;
      }
      if(!job.locked){
        // Suppress wheel highlights and repair zones for a single spike.
        if(isTyre){
          view.mask=job.proven?tyre.mask:0;
          view.wheelAt=job.touched.map((at,i)=>view.mask&(1<<i)?at:null);
        }
        if(name==='repair')view.zones=job.proven?repaired.zones:0;
        if(value==='done')job.locked=true;
      }
      if(!settled)continue;
      if(describe(view,name,value,t))changed=true;
      if(value && (job.sawOn || aux))view.source='csp';
    }
    if(view.fuel && added!=null && added>=0)view.litres=decimal(added,3);
    else if(!view.fuel)view.litres=null;
    if(!settled || d.flag || d.penaltyTime>0)return;
    if(changed)d.events.push('service');
    if(names.some(k=>view[k]))d.service={...view,wheelAt:view.wheelAt.slice()};
  }
  // R2. Timing-line observations stay in memory. The full result is attached
  // only while parked, never to the high-rate driving stream.
  const qualify=s=>s===0 || s===1 || s===3;
  const rank=d=>d.pos!=null && (d.cars==null || d.pos<=d.cars)?d.pos:null;
  function book(){
    return {grid:null,departed:false,rows:[],mins:null,flyer:null,deadline:false,
      falling:false,reviewAt:null,interval:null,spent:false};
  }
  function lapLog(){
    return {first:null,samples:0,last:null,broken:false,rolling:false,pit:false,out:false,
      invalid:false,shape:false,section:0,parts:0};
  }
  function noteSample(b,l,d,r,prev){
    if(d.session===2 && !b.departed){
      // Default "position" after a mid-lap join is not a starting place.
      if(d.completedLaps!==0 || d.hasPit || d.v==null || d.v>=.65 || d.currentMs>250)b.departed=true;
      else if(d.v!=null && d.currentMs!=null && d.gear!==-1)b.grid=rank(d);
    }
    if(!qualify(d.session) && d.session!==2)return;
    const ms=d.currentMs;
    if(d.hasPit){
      if(!l.samples || !prev?.hasPit)l.pit=!prev?.hasPit;
      if(!l.pit)l.out=true;
    }
    if(d.outLap && !l.pit)l.out=true;
    if(d.gear===-1 || r.inPit===null || r.inPitLane===null || d.v==null ||
      r.validLap===false || yes(r.invalidLap) || d.flag===3 || d.flag===6 ||
      num(r.tyresOut,3,4)!=null || d.penaltyTime>0)l.invalid=true;
    if(ms==null || (l.last!=null && (ms<l.last || ms>l.last+750)))l.broken=true;
    if(ms!=null && ms!==l.last){
      if(!l.samples)l.first=ms;
      l.samples++;l.last=ms;
    }
    if(d.v>12)l.rolling=true;
    if(d.sectorCount==null || !d.sec || (l.parts && l.parts!==d.sectorCount) ||
       (d.sec!==l.section && d.sec!==l.section+1))l.shape=true;
    if(d.sec)l.section=d.sec;
    if(d.sectorCount)l.parts=d.sectorCount;
  }
  function validParts(parts,ms,l){
    if(l.shape || l.parts<2 || l.parts>32 || l.section!==l.parts ||
       parts.length!==l.parts || sumParts(parts,l.parts)!==ms || !parts.every(p=>p>0))return null;
    return parts.slice();
  }
  function theory(b,best){
    const m=b.mins;
    const sum=m && sumParts(m,m.length);
    // If the API has a faster official PB than all recorded sector minima
    // combined, the data cannot support any claim about potential gain.
    if(!sum || best==null || sum>best)return {bestParts:null,theoryMs:null};
    return {bestParts:m.slice(),theoryMs:sum};
  }
  function lapPath(tr,d,ms){
    if(tr.bad || d.progress==null || d.currentMs==null || d.currentMs>500)return null;
    const a=tr.points,n=a.length;
    if(n<21)return null;
    const [first,t0]=a[0],[last,t1]=a[n-1];
    if(t0>500 || first+.95>last || t1>ms || ms-t1>750)return null;
    for(let i=1;i<n;i++)if(a[i][1]-a[i-1][1]>750)return null;
    // Locate the timing line between the last pre-line and first post-line
    // samples. Spline zero can be anywhere within a lap, including a sector.
    const end=d.progress+Math.round(last-d.progress);
    if(end<last-.0002 || end-last>.04)return null;
    const line=(ms===t1?last:last+(end-last)*(ms-t1)/(ms-t1+d.currentMs))-1;
    if(Math.abs(line-first)>.015 || first-line<-.002)return null;
    const p=[[0,0]];
    for(const [u,t] of a)if(u>line && u<line+1 && t>0 && t<ms)p.push([u-line,t]);
    p.push([1,ms]);
    if(p[1][0]>.02 || p.at(-2)[0]<.98)return null;
    return {line,points:p};
  }
  function sectionEdges(route,parts){
    if(!route || !parts)return null;
    const a=route.points,edges=[];
    let total=0,i=1;
    for(const part of parts.slice(0,-1)){
      total+=part;
      while(i<a.length-1 && a[i][1]<total)i++;
      const [u,t]=a[i-1],[v,s]=a[i];
      if(s<=t || total<t || total>s)return null;
      edges.push(Number((u+(v-u)*(total-t)/(s-t)).toFixed(6)));
    }
    return edges;
  }
  function comparison(route,ref){
    if(!route || !ref)return null;
    const d=route.line-ref.line;
    const offset=d-Math.round(d);
    if(Math.abs(offset)>.002)return null;
    const samples=[[0,0]];
    for(let i=1;i<128;i++){
      const x=i/128;
      const t=referenceTime(route.points,x),u=referenceTime(ref.points,x+offset);
      if(t==null || u==null)return null;
      samples.push([x,t-u]);
    }
    samples.push([1,route.points.at(-1)[1]-ref.points.at(-1)[1]]);
    return samples;
  }
  function observeCross(b,l,tr,c,d,r,prev){
    const ms=c.ms,position=rank(d);
    const complete=ms>=5000 && !l.broken && l.rolling && l.samples>=12 &&
      l.first!=null && l.first<=Math.min(500,ms*.03) && l.last<=ms &&
      ms-l.last<=Math.min(750,ms*.015) && d.currentMs!=null && d.currentMs<=500;
    const pit=l.pit || (d.hasPit && !prev.hasPit),out=l.out;
    const valid=!!(complete && c.valid && !pit && !out && !l.invalid && r.lastLapValid!==false &&
      !yes(r.invalidLastLap) && d.flag!==3 && d.gear!==-1 && r.inPit!==null && r.inPitLane!==null);
    if(d.session===2){
      // Some providers increment completedLaps before refreshing lastMs.
      // A mismatched prior time cannot be attributed to this crossing.
      const atLine=l.last!=null && ms>=5000 && l.last<=ms && ms-l.last<=Math.min(750,ms*.015);
      b.rows.push({lap:c.lap,pos:position,ms:atLine?ms:null,valid,pit,out});
      if(b.rows.length>512)b.rows.shift();
    }
    if(!valid){
      // A pit crossing on the way back can immediately follow the hot lap.
      if(!pit || c.lap!==b.flyer?.lap+1)b.flyer=null;
      return;
    }
    const parts=validParts(c.parts,ms,l);
    if(parts){
      if(!b.mins || b.mins.length!==parts.length)b.mins=parts.slice();
      else b.mins=b.mins.map((p,i)=>Math.min(p,parts[i]));
    }
    if(!qualify(d.session))return;
    const ref=c.ref?.ms===c.oldBest?c.ref:null;
    const path=lapPath(tr,d,ms);
    c.path=path;c.measured=parts;
    const refParts=ref?.measured;
    const lap={lap:c.lap,ms,refMs:c.oldBest??null,parts,refParts:refParts && refParts.length===l.parts?refParts.slice():null,
      trace:comparison(path,ref?.path),bounds:sectionEdges(path,parts)};
    b.flyer={...lap,position,traceSpeed:c.trace};
    c.flyer=b.flyer;
  }
  function raceSummary(b,d){
    const all=b.rows;
    if(!all.length)return null;
    return {kind:'race',start:all[0].lap===1?b.grid:null,bestMs:d.bestMs,
      rows:all.map(o=>({...o})),...theory(b,d.bestMs)};
  }
  function qualSummary(b,c,best){
    if(!c)return null;
    const {position,traceSpeed,...lap}=c;
    return {kind:'qual',...lap,bestMs:best,...theory(b,best!=null && best<=lap.ms?best:null)};
  }
  function timeoutCross(b,prev,d,r,gap){
    // AC can also expose zero for an untimed session. It is meaningful only
    // after seeing a running countdown and observing the end in real time.
    if(d.session!==1)return;
    const old=prev?.sessionLeft,now=num(r.sessionTimeLeft,-86400000,86400000);
    if(!prev || gap>750 || d.events.includes('resume') || d.events.includes('restart') || now==null){
      b.falling=false;b.deadline=false;return;
    }
    if(now>0){
      b.deadline=false;
      if(old!=null && (old*1000<now-10 || old*1000-now>gap+350))b.falling=false;
      else if(old>0 && now<old*1000-1)b.falling=true;
    }else if(old>0){
      b.deadline=b.falling && old*1000<=Math.min(1000,gap+350) && old*1000-now<=gap+500;
      b.falling=false;
    }
  }
  function review(b,w,d){
    if(d.finished || !qualify(d.session) || !d.inPit || !w.stop?.settled || !b.flyer)return d;
    const job=w.stop,c=b.flyer;
    if(d.completedLaps==null || d.completedLaps<c.lap || d.completedLaps>c.lap+1)return d;
    if(b.interval!==job.at){b.interval=job.at;b.reviewAt=null;b.spent=false;}
    if(d.service || names.some(k=>job[k].on || job[k].sawOn || job[k].done || job[k].lost || job[k].bit===true || job[k].key))b.spent=true;
    if(b.spent || d.parked || !quiet(d,.65) || d.gear===-1 || d.pitStopSeconds==null){
      if(b.reviewAt!=null)b.spent=true;
      b.reviewAt=null;return d;
    }
    if(b.reviewAt==null && d.pitStopSeconds<1.5-1e-9)return d;
    const first=b.reviewAt==null;
    if(first)b.reviewAt=d.t;
    // Never mutate the driving view used as next frame's input. A pit
    // debrief is a temporary projection, not a session-end event.
    return {...d,lapReview:true,finished:true,phase:'finish',finishedAt:b.reviewAt,resultAt:b.reviewAt,
      finishPos:c.position,lap:c.lap,current:fmt(c.ms),currentMs:c.ms,clock:sec(c.ms),last:fmt(c.ms),lastMs:c.ms,
      finishTrace:c.traceSpeed,debrief:qualSummary(b,c,d.bestMs),
      sectors:c.parts?rows(c.parts,c.refParts,{...d,sectorCount:c.parts.length},true):[],
      delta:c.refMs?sec(c.ms-c.refMs):null,deltaSource:c.refMs?'finish':null,
      events:first?[...d.events,'lapReview']:d.events};
  }
  class ApexState {
    constructor(options={}) {
      this.timeoutMs=num(options.timeoutMs,100,60000)??2200;
      this.reset();
    }
    reset(){
      this._last=null; this._received=null; this._time=0;
      this._seen=null;
      this._view=basic({},0,'offline');
      this._clear();
      return this._view;
    }
    _clear(){
      this._watch={};
      this._last=null;this._best=null;this._pending=null;this._stop=null;
      this._stopTime=null;this._exit=null;this._out=false;this._finish=null;
      this._lastStop=null;this._rolling=false;
      this._entry=null;this._laneStart=null;this._stoppedAt=null;this._rolledAt=null;
      this._opening=true;this._improvement=null;
      this._stationaryAt=null;this._resultAt=null;this._finishTrace=null;
      this._cross=null;this._history=[];this._sum=0;this._recorded=0;
      this._book=book();this._summary=null;
      this._newLap();
    }
    _newLap(){
      this._log=lapLog();
      this._parts=[];this._tr={points:[],bad:false};
      this._speeds={points:[],last:null,bad:false,period:50};
      this._suspect=false;this._edgeMin=null;
    }
    tick(nowMs=now()) {
      if(this._received!=null && nowMs-this._received>this.timeoutMs && this._view.status!=='offline')
        return this.update({status:'stale',reason:'timeout'},nowMs);
      return this._view.events.length?{...this._view,events:[]}:this._view;
    }
    _pit(d,prev) {
      if(d.v!=null && d.v>=1.5)this._rolling=true;
      d.parked=d.inPit && !this._rolling && d.v!=null && d.v<1.5;
      if(d.hasPit){
        if(!prev?.hasPit){
          d.events.push('pitEnter');this._entry=d.t;
          this._lastStop=null;this._rolledAt=null;this._laneStart=null;
        }
        // Time spent waiting in the garage is not pit lane travel.
        if(d.parked)this._laneStart=null;
        else if(this._laneStart==null)this._laneStart=d.t;
        this._out=true;this._exit=null;
      }
      if(d.inPit && !d.parked && d.v!=null && d.v<(this._stoppedAt==null ? .65 : 1.5)){
        if(this._stop==null)this._stop=d.t;
        if(d.t-this._stop>=.32-1e-9){
          if(this._stoppedAt==null){
            this._stoppedAt=d.t;this._rolledAt=null;this._lastStop=null;
            d.events.push('pitStop');
          }
          this._stopTime=d.t-this._stop;
        }
      }else{
        if(this._stoppedAt!=null){
          this._lastStop=this._stopTime;this._rolledAt=d.t;d.events.push('pitRoll');
        }
        this._stop=null;this._stoppedAt=null;this._stopTime=null;
      }
      if(!d.hasPit && prev?.hasPit){this._exit=d.t;d.events.push('pitExit');}
      if(this._laneStart!=null)d.pitLaneSeconds=(this._exit??d.t)-this._laneStart;
      d.pitEnteredAt=this._entry;d.pitExitedAt=this._exit;
      d.pitStoppedAt=this._stoppedAt;d.pitRolledAt=this._rolledAt;
      d.stopTime=this._stopTime;d.outLap=this._out;
      d.pitStopSeconds=d.stopTime;
      d.lastStopTime=this._lastStop;
    }
    _sector(r,d,prev) {
      const k=d.sec;
      if(k==null || k<2 || d.currentMs==null) return;
      const st=rawMs(r.lastSectorMs);
      if(prev?.sec===k-1){
        d.events.push('sector');
        this._edgeMin=prev.currentMs;
      }
      if(st==null || st>d.currentMs+50 || this._parts[k-2]!=null)return;
      const prior=sumParts(this._parts,k-2);
      // Some adapters pass elapsed split timestamps, others per-sector times.
      // Resolve on a sector edge and reject old/stale split values.
      if(prior==null) return;
      let part=st;
      if(k>2 && st+prior>d.currentMs+50)part=st-prior;
      if(part<=0 || prior+part>d.currentMs+50)return;
      if(this._edgeMin!=null && prior+part<this._edgeMin-80)return;
      this._parts[k-2]=part;
    }
    _close(r,d,prev) {
      const ms=d.lastMs;
      const n=d.completedLaps;
      const parts=this._parts.slice(), k=prev?.sectorCount ?? d.sectorCount;
      if(k && ms!=null){
        const prior=sumParts(parts,k-1);
        if(prior!=null && prior<ms)parts[k-1]=ms-prior;
      }
      const valid=ms==null ? null : !this._suspect && !this._out && !suspect(r,d);
      if(ms!=null){
        this._history.push({lap:n,seconds:sec(ms),valid});
        if(this._history.length>32)this._history.shift();
        if(this._recorded===n-1){this._sum+=ms;this._recorded++;}
      }
      this._improvement=null;
      this._cross={t:d.t,parts,ms,valid,ref:this._best,lap:n,oldBest:prev?.bestMs??this._best?.ms,
        pos:rank(d),trace:valid && (d.session===2 || qualify(d.session))?finishSpeed(this._speeds,ms):null};
      observeCross(this._book,this._log,this._tr,this._cross,d,r,prev);
      this._pending=valid?{...this._cross,tr:this._tr}:null;
      this._newLap();this._out=!!d.hasPit;
      d.events.push('lap');
    }
    _promote(d) {
      const c=this._pending;
      if(!c)return;
      if(d.t-c.t>1.25 || d.completedLaps!==c.lap){
        this._pending=null;return;
      }
      // Original AC does not expose a reliable lap-validity bit. Only install
      // a reference when AC also reports the measured time as the session best.
      if(c.ms!==d.bestMs || (d.lastMs!=null && d.lastMs!==c.ms) ||
        (this._best && c.ms>=this._best.ms) || (c.oldBest!=null && c.ms>c.oldBest))return;
      const a=c.tr.points,end=a[a.length-1];
      let points=null;
      if(!c.tr.bad && a.length>=21 && end[0]-a[0][0]>.95 && end[1]<=c.ms){
        points=a;
        if(end[0]<a[0][0]+1)points.push([a[0][0]+1,c.ms]);
      }
      // A first valid reference is useful for delta calculation, but is not
      // an improvement. A tied or rejected lap must never play the PB cue.
      if(c.oldBest==null || c.ms<c.oldBest)d.events.push('best');
      if(c.oldBest!=null && c.ms<c.oldBest){
        this._improvement={bestAt:d.t,bestGain:sec(c.oldBest-c.ms)};
      }
      this._best={ms:c.ms,parts:c.parts,points,path:c.path,measured:c.measured};
      this._pending=null;
    }
    _timing(r,d,prev) {
      // AC can publish the new best after the player has finished. Do not
      // stop listening when the final position and lap time become latched.
      this._promote(d);
      if(this._improvement)Object.assign(d,this._improvement);
      if(!this._finish) {
        noteSample(this._book,this._log,d,r,prev);
        if(suspect(r,d))this._suspect=true;
        traceSample(this._tr,d.progress,d.currentMs);
        sampleSpeed(this._speeds,d);
        this._sector(r,d,prev);
        const ref=this._best?.ms===d.bestMs?this._best:null;
        if(d.currentMs!=null && d.bestMs!=null && !d.hasPit && !d.outLap && !this._suspect){
          const elapsed=referenceTime(ref?.points,d.progress);
          // Frame alignment at the timing line can move the first sample a few
          // metres. Comparing a lap start to a lap end would flash a lap-sized delta.
          const wraps=elapsed!=null && Math.min(d.currentMs,elapsed)<1500 &&
            Math.max(d.currentMs,elapsed)>d.bestMs*.85;
          if(elapsed!=null && !wraps){d.delta=sec(d.currentMs-elapsed);d.deltaSource='trace';}
          else if(num(r.performanceMeter,-120,120)!=null && r.performanceMeter!==0){
            d.delta=Math.round(r.performanceMeter*1000)/1000;d.deltaSource='game';
          }
        }
        d.sectors=rows(this._parts,ref?.parts,d);
        // A chequered flag alone can belong to the leader. Require a player
        // crossing. Timed races allow just one adjacent delayed flag packet.
        const crossed=this._cross && this._cross.lap===d.completedLaps &&
          (d.events.includes('lap') || ((d.session===1 || d.timedRace && prev?.t===this._cross.t) && d.t-this._cross.t<=.1));
        const fixed=d.totalLaps!=null && d.completedLaps!=null && d.completedLaps>=d.totalLaps;
        const qualifying=d.session===1 && crossed && this._cross.flyer && !d.hasPit && (d.flag===5 || d.flag===0 || d.flag==null) &&
          (d.flag===5 || this._cross.expired);
        if(qualifying || d.session===2 && (fixed || (d.flag===5 && crossed))){
          const c=crossed?this._cross:null;
          const ms=c?.ms??d.lastMs;
          this._finishTrace=c?.trace??null;
          this._finish={
            finished:true,finishedAt:d.t,finishPos:c?c.pos:rank(d),lap:d.completedLaps,clock:sec(ms),
            current:fmt(ms),currentMs:ms,last:fmt(ms),lastMs:ms,best:d.best,bestMs:d.bestMs,
            raceTime:d.session===2 && this._recorded===d.completedLaps?sec(this._sum):null,
            sectors:c?rows(c.parts,c.ref?.parts,d,true):[],
            delta:c?.valid && c.oldBest!=null?sec(c.ms-c.oldBest):null,
            sec:d.sectorCount,deltaSource:c?.valid && c.oldBest!=null?'finish':null
          };
          d.events.push('finish');
        }
      }
      if(this._finish){
        const f=this._finish;
        if(d.bestMs!=null && (f.bestMs==null || (d.bestMs<f.bestMs && d.bestMs===f.lastMs))){
          f.bestMs=d.bestMs;f.best=d.best;
        }
        Object.assign(d,f);
        if(quiet(d,.65)){
          if(this._stationaryAt==null)this._stationaryAt=d.t;
          if(this._resultAt==null && d.t-this._stationaryAt>=.85-1e-9){
            this._resultAt=d.t;d.events.push('result');
          }
          d.resultAt=this._resultAt;
          if(d.resultAt!=null){
            d.finishTrace=this._finishTrace;
            if(!this._summary || this._summary.bestMs!==d.bestMs){
              this._summary=d.session===2?raceSummary(this._book,d):qualSummary(this._book,this._cross?.flyer,d.bestMs);
            }
            if(this._summary)d.debrief=this._summary;
          }
        }else{
          if(this._resultAt!=null)d.events.push('resumeDriving');
          this._stationaryAt=null;this._resultAt=null;
        }
      }
      d.laps=this._history.slice();
    }
    update(raw,nowMs=now()){
      const r=raw && typeof raw==='object' ? raw : {};
      const status=['live','replay','paused'].includes(r.status)?r.status:'offline';
      const prevStatus=this._view.status;
      const gap=this._received==null?0:Math.max(0,nowMs-this._received);
      this._received=nowMs;
      if(status==='paused'){
        // Keep completed evidence across a pause in the same session.
        // In-flight operations and partial laps cannot cross the gap.
        const w=this._watch;
        this._watch={review:w.review,target:w.target,counted:w.counted,
          burn:w.burn?{history:w.burn.history,line:w.burn.line}:undefined};
        if(this._last)this._opening=false;
        this._log.broken=true;this._book.flyer=null;this._book.deadline=false;
        const d={...(this._view.lapReview?this._last:this._view),status,service:null,debrief:null,pitLink:'ac',p5:emptyInfo(),phase:'paused',opening:false,resultAt:null,finishTrace:null,
          reason:clean(r.reason),events:prevStatus==='paused'?[]:['pause']};
        this._view=d;return d;
      }
      if(status!=='live'){
        if(r.status==='off')this._seen=null;
        if(prevStatus==='live'||prevStatus==='paused')this._clear();
        this._time=0;
        const d=basic(status==='replay'?r:{reason:r.reason},0,status);
        if(status!==prevStatus)d.events.push(status);
        this._view=d;return d;
      }
      if(prevStatus==='live' && gap<=this.timeoutMs)this._time+=gap/1000;
      const d=basic(r,this._time,status);
      let prev=this._last;
      if(!sameSession(prev,d) || (prevStatus==='live' && gap>this.timeoutMs)){
        prev=null;this._clear();d.events.push('session');
      }
      if(!prev){
        this._time=0;d.t=0;d.events.push('connect');
        // Rejoining the same mapping after a stall or replay must not bring
        // back the intro over a car that has already been driven.
        this._opening=!this._seen || !sameSession(this._seen,d);
      }
      else if(prevStatus==='paused')d.events.push('resume');
      this._seen={track:d.track,car:d.car,layout:d.layout,session:d.session,completedLaps:d.completedLaps};
      timeoutCross(this._book,prev,d,r,gap);
      if(prevStatus==='live' && prev && gap>750){
        this._speeds.bad=true;this._log.broken=true;this._book.flyer=null;
      }
      if(prev && !this._finish && (qualify(d.session) || d.session===2)){
        const here=vector(r.carCoordinates,3,-1e6,1e6),last=this._watch.position;
        const jump=here && last && Math.hypot(...here.map((x,i)=>x-last[i]))>
          5+Math.max(d.v||0,prev.v||0)*(gap/1000+.10)/3.6*1.6;
        if(jump || (last && !here) || (r.packetId!=null && r.packetId===this._watch.packetId &&
            timed(d.t,this._watch.packetAt,.25))){
          this._log.broken=true;this._book.flyer=null;
        }
      }
      if(prev && r.csp?.jumpSerial!=null && this._watch.jump!=null && r.csp.jumpSerial!==this._watch.jump){
        this._log.broken=true;this._book.flyer=null;
      }
      if(prev && prev.completedLaps!=null && d.completedLaps!=null && !this._finish){
        if(d.completedLaps===prev.completedLaps+1){
          this._close(r,d,prev);
          this._cross.expired=this._book.deadline;
        }
        else if(d.completedLaps>prev.completedLaps+1){
          this._book.flyer=null;this._book.deadline=false;
          this._newLap();this._pending=null;this._cross=null;this._improvement=null;this._out=false;
        }else if(d.currentMs!=null && prev.currentMs!=null && d.currentMs+1000<prev.currentMs){
          this._book.flyer=null;this._book.deadline=false;
          this._newLap();this._pending=null;this._cross=null;this._improvement=null;d.events.push('restart');
        }
      }
      this._pit(d,prev);
      this._timing(r,d,prev);
      activity(this._watch,r,d,prev,gap);
      this._opening=this._opening && d.t<3.9 && !d.finished && d.completedLaps===0 &&
        (d.currentMs==null || d.currentMs<3900 || (d.parked && d.session!==2)) &&
        (!d.inPitLane || d.inPit) && (d.gear==null || d.gear===0 || d.gear===1) && quiet(d,1);
      d.opening=this._opening;
      d.phase=d.finished?'finish':d.stopTime!=null || d.parked?'pitStop':d.hasPit?'pitLane':
        this._exit!=null && d.t-this._exit<2.5?'pitExit':d.outLap?'outLap':
        d.session===2 && d.totalLaps && d.lap===d.totalLaps?'finalLap':
        [0,1,3,4].includes(d.session)?'flyingLap':'race';
      this._last=d;this._view=review(this._book,this._watch,d);
      return this._view;
    }
  }
  return {ApexState,fmt};
});
