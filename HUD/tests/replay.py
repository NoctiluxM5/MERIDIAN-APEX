"""Optional P5 regression checks, outside the runtime and installer payload.
Run with Python 3 and lupa (LuaJIT 2.1). Simulates callbacks and verifies
draw bounds, service logic and pit information. No live AC or CSP needed.
"""
from pathlib import Path
from lupa.luajit21 import LuaRuntime

lua=LuaRuntime(unpack_returned_tuples=True)
src=(Path(__file__).resolve().parents[1]/"apps/lua/MERIDIAN_APEX/MERIDIAN_APEX.lua").read_text(encoding="utf-8")
pre="""
function vec2(x,y) return {x=x,y=y} end
function rgbm(r,g,b,a) return {r=r,g=g,b=b,a=a} end
function pass() end
local checked=0
ui={drawLine=pass, drawRectFilled=pass, drawImage=function(img,x,y,c,a) if img=='motion.png' and a.x==1886/2048 and a.y==297/1536 and c.a>0.5 then checked=checked+1 end end,
availableSpace=function()return vec2(960,540)end,getCursor=function()return vec2(0,0)end}
script={}
local car,sim={},{}
sim={raceSessionType=3,carsCount=18,raceFlagType=0,currentSessionIndex=0,isReplayActive=false}
ac={getSim=function()return sim end,getCar=function()return car end,getSession=function()return {laps=12}end}
"""
cmds=[]; tags=[];labels={}
def rec(*vals):
 cmds.append(vals)
 if vals[0]=='pit.png':
  label=labels.get((round(vals[10]*2048),round(vals[11]*2048)))
  if label:tags.append(label)
lua.globals().collect=rec
lua.execute(pre+'''
local cb=1
function ac.onTyresSetChange(i,f) onSet=f;return function()end end
function ac.onSessionStart(f) onSession=f;return function()end end
function ac.onCarJumped(i,f) onJump=f;return function()end end
testStatic={};testGraphics={}
function ac.readMemoryMappedFile(name)
 return name=='acpmf_static' and testStatic or testGraphics
end
function ac.getPitstopSpinners()
 return sim.spinners
end
local function check(p,c)
 assert(p.x>=-1 and p.y>=-1 and p.x<=sizeX+1 and p.y<=sizeY+1,"escaped "..p.x.."/"..p.y)
 assert(type(c.a)=='number' and c.a>=0 and c.a<=1.00001,'bad alpha')
end
ui.drawImage=function(img,x,y,c,a,b)
 check(x,c);check(y,c)
 assert(a.x>=0 and b.x<=1 and a.y>=0 and b.y<=1 and a.x<b.x and a.y<b.y)
 if img=='motion.png' and a.x==1886/2048 and a.y==297/1536 and c.a>0.5 then checked=checked+1 end
 if grab then collect(img,x.x,x.y,y.x,y.y,c.r,c.g,c.b,c.a,0,a.x,a.y,b.x,b.y) end
end
sizeX=960;sizeY=540
function ui.availableSpace()return vec2(sizeX,sizeY)end
function ui.drawLine(x,y,c,w)
 check(x,c);check(y,c)
 if grab then collect("line",x.x,x.y,y.x,y.y,c.r,c.g,c.b,c.a,w) end
end
function ui.drawRectFilled(x,y,c)
 check(x,c);check(y,c)
 if grab then collect("rect",x.x,x.y,y.x,y.y,c.r,c.g,c.b,c.a,0) end
end
'''+'\n'+src+'\n'+'''
function tableLabels()return pitTags end
function reviewLabels() return reviewTags end
function hudState()return S end
function reset(direct)
  S={};relay.shown=false;relay.x=nil;relay.jumped=false;relay.set=0
  sim={time=5000,raceSessionType=3,carsCount=18,raceFlagType=0,currentSessionIndex=cb,isReplayActive=false,pitsSpeedLimit=80}
  cb=cb+1
  car={gear=3,racePosition=3,speedKmh=140,gas=.57,brake=0,lapCount=2,splinePosition=.44,rpm=4580,rpmLimiter=8000,isInPitlane=false,isInPit=false,isActive=true,
      fuel=22,maxFuel=100,compoundIndex=0,lapTimeMs=23000,bestLapTimeMs=68247,previousLapTimeMs=68421,currentSector=1,performanceMeter=-.145,currentSplits={[0]=22070},
      damage={[0]=4,0,5,0},engineLifeLeft=984,position={x=100,y=0,z=25},look={x=0,z=1},wheels={}}
  if direct then car.isRefueling=false;car.isChangingTyres=false;car.isRepairing=false end
  for j=0,3 do car.wheels[j]={tyreVirtualKM=25+j,tyrePressure=26,tyreWear=.08,tyreCoreTemperature=89,tyreOptimumTemperature=84,suspensionDamage=.12,position={x=99.2+1.6*(j%2),z=26}} end
end
function enter()
 car.speedKmh=60;car.gear=1;car.rpm=4570;car.gas=.30;car.isInPitlane=true;car.speedLimiterInAction=true
end
function hold()
 car.speedKmh=0;car.gear=0;car.rpm=1280;car.gas=0;car.isInPit=true
end
function roll()
 car.isInPit=false;car.gear=1;car.speedKmh=20;car.gas=.2;car.rpm=3500
end
function tyre(j)
 local w=car.wheels[j];w.tyreVirtualKM=.002;w.tyrePressure=23.5;w.tyreWear=.001;w.tyreCoreTemperature=69
end
function setPlan()
 sim.currentQuickPitPreset=0
 sim.spinners={{name='COMPOUND',value=1,min=-1,max=3},{name='FUEL',value=6.4},{name='REPAIR_BODY',value=1},{name='REPAIR_ENGINE',value=1},{name='REPAIR_SUSPENSION',value=0}}
end
function aim(z,x)
 car.pitTransform={position={x=100+(x or 0),y=0,z=25+z},look={x=0,z=1}}
end
function test_step(n,cfg,draw)
 local f=assert(loadstring('local car,sim=...;'..cfg));f(car,sim)
 grab=false
 for i=1,n do
   sim.time=sim.time+20;car.lapTimeMs=car.lapTimeMs+20;script.update(.02)
   if draw==1 then script.windowMain(.02) end
 end
 checked=0
 if draw==1 then grab=true;script.windowMain(.02) end
 return checked
end
''')
for key,coords in lua.globals().tableLabels().items():labels[(coords[1],coords[2])]=key
for key,coords in lua.globals().reviewLabels().items():labels[(coords[1],coords[2])]=key
count=0
def run(cfg='',n=32,img=None,ui=True):
 global count
 cmds.clear();tags.clear()
 ck=lua.globals().test_step(n,cfg,int(ui))
 s=lua.globals().hudState()
 if img:
  print(img,'checks=',ck,'page=',s.page,'tags=',tags,'draws=',len(cmds))
 count+=1
 return s
def start(d=True):
 lua.globals().reset(d);run('',20)
def visit(d=True):
 start(d);run('enter()');run('car.speedKmh=5',8);run('hold()')
def phase(s,key='tyres'):return s.service[key].phase if s.service else None
start()
run('',3,'road')
run('sim.pitWindowStartTime=5000;sim.pitWindowEndTime=125000',26,'open')
run('enter();setPlan()',60,'plan')
run('car.speedKmh=82.2',38,'over')
run('car.speedKmh=76.8',38,'delta')
run('car.speedKmh=72;aim(16.2,.7)',36,'guide')
run('car.speedKmh=18;aim(2.8,.4)',27,'guide2')
run('hold()',32,'stop')
run('car.isChangingTyres=true;car.isRefueling=true;car.isRepairing=true;car.fuel=22.6',42,'active')
run('tyre(0);tyre(1);car.damage[0]=0;car.fuel=25.2',36,'front')
run('car.isChangingTyres=false;car.isRepairing=false;car.isRefueling=false;car.fuel=28.4;car.wheels[0].suspensionDamage=0;car.engineLifeLeft=1000;car.damage[2]=0',42,'confirm')
run('car.mandatoryPitDone=true',30,'valid')
run('roll()',50,'report')
run('car.isInPitlane=false;car.speedKmh=125;car.speedLimiterInAction=false',172,'warm')
run('car.isRaceFinished=true',35,'finish')
run('car.speedKmh=0;car.gas=0',135,'result')
print(count,'visual cases complete')
# P5 instrumentation tests
scenarios=0
def check(a,label):
 global scenarios
 assert a,label
 scenarios+=1
def flag(s,phaseName=None,name='tyres',mask=None):
 check(phase(s,name)==phaseName and (mask==None or s.service[name].mask==mask),(name,phaseName,phase(s,name),mask))
def bits(q):
 return ';'.join('tyre('+str(i)+')' for i in range(4) if q&(1<<i))
for direct in (True,False):
 for n in range(16):
  visit(direct);s=run(bits(n),28,ui=False)
  if n in [3,12,15]:
   flag(s,'done',mask={3:1,12:2,15:3}[n])
  else:flag(s)
 visit(direct);s=run('car.compoundIndex=1;tyre(0)',32,'compound')
 flag(s,'done',mask=0)
 check('COMPOUND' in tags and 'FITTED' not in tags,'compound')
 s=run('roll()');check(s.report.tyres==True and s.report.mask==0 and not s.warm,'untimed compound')
 visit(direct);s=run('tyre(0);tyre(1);car.wheels[3].tyreVirtualKM=nil');flag(s)
 visit(direct);s=run('tyre(0);tyre(2);tyre(3);car.compoundIndex=1');flag(s,'done',mask=0)
 visit(direct);s=run('tyre(0);tyre(1);car.wheels[3].tyreVirtualKM=29');flag(s)
 visit(direct);run('tyre(0);tyre(1);car.fuel=23;car.damage[2]=0',1);s=run('car.wheels[0].tyreVirtualKM=25;car.wheels[1].tyreVirtualKM=26;car.fuel=22;car.damage[2]=5')
 for k in ['tyres','repair','fuel']:flag(s,None,k)
 visit(direct);run('tyre(0);tyre(1)')
 s=run('tyre(2);tyre(3)',6);flag(s,'done',mask=1)
 s=run('',26);flag(s,'done',mask=3)
 visit(direct);s=run('car.fuel=22.19;car.damage[2]=4.51;car.engineLifeLeft=984.48;car.wheels[0].suspensionDamage=.111')
 flag(s,None,'repair');flag(s,None,'fuel')
 visit(direct);s=run('car.fuel=22.2;car.damage[2]=4.48;car.engineLifeLeft=985;car.wheels[0].suspensionDamage=.11',48)
 flag(s,'done','repair',mask=276);flag(s,'done','fuel')
 visit(direct);s=run('car.damage[2]=0;car.damage[0]=10;car.wheels[1].suspensionDamage=0')
 flag(s,None,'repair')
 visit(direct);s=run('for j=0,3 do tyre(j);car.wheels[j].tyrePressure=0 end;car.fuel=35;car.damage[0]=0')
 check(s.service is None,'zero state abort')
 visit(direct);s=run('car.gear=-1;tyre(0);tyre(1)');check(not s.service,'reverse')
 visit(direct);s=run('onJump();tyre(0);tyre(1)');check(not s.service,'jump')
 visit(direct);s=run('car.position.x=500;tyre(0);tyre(1)');check(not s.service,'teleport')
 visit(direct);s=run('sim.isReplayActive=true;tyre(0);tyre(1)');check(not s.service,'replay')
 visit(direct);s=run('sim.isPaused=true;tyre(0);tyre(1)');check(not s.service,'pause')
 visit(direct);s=run('car.physicsAvailable=false;tyre(0);tyre(1)');check(not s.service,'no physics')
 visit(direct);s=run('car.penaltyTime=5;tyre(0);tyre(1)');check(not s.service and not s.page and s.alert=='PENALTY','penalty')
 visit(direct);s=run('onSession();tyre(0);tyre(1)');check(not s.service,'reset')
start();s=run('enter();setPlan()',42);check(s.page=='PLAN' and not s.service,'plan')
s=run('aim(8,-.7)');check(s.page=='BOX' and s.goal.x<0,'left')
s=run('aim(.2,.65)');check(s.page=='BOX' and s.goal.x>0,'right')
s=run('hold()',8);check(s.page=='BOX','held')
s=run('',24);check(s.wasBox and not s.page and not phase(s),'stopped')
s=run('roll()');check(not s.report and not s.warm,'no service')
start();s=run('enter();sim.pitsSpeedLimit=nil;car.speedLimiterInAction=false')
check(not s.limit and not s.delta,'no arbitrary limit')
s=run('sim.pitsSpeedLimit=60;car.speedKmh=62.5')
check(s.limit==60 and s.delta==2.5 and 'PIT' in tags,'real speed limit')
s=run('hold();car.penaltyTime=50')
check(not s.page and s.alert=='PENALTY','priority')
visit();run('car.isChangingTyres=true');s=run('tyre(0);tyre(1);car.isChangingTyres=nil');flag(s)
s=run('car.isChangingTyres=false');flag(s)
visit();s=run('car.isChangingTyres=true;tyre(0);tyre(1)',32)
flag(s,'active')
s=run('car.isChangingTyres=false',4);flag(s,'active')
s=run('',10);flag(s,'done',mask=1)
s=run('car.isChangingTyres=true;tyre(2);tyre(3)');flag(s,'done',mask=1)
s=run('car.isChangingTyres=false');flag(s,'done',mask=3)
s=run('roll()');check(s.report.tyres==True,'split jobs invalid span')
visit();s=run('car.isChangingTyres=true;car.isRefueling=true;car.isRepairing=true',36)
for k in ['tyres','repair','fuel']:flag(s,'active',k)
s=run('car.isChangingTyres=false;car.isRefueling=false;car.isRepairing=false')
for k in ['tyres','repair','fuel']:flag(s,None,k)
s=run('roll()');check(not s.report,'no evidence')
for cb in [True,False]:
 start(False)
 run('for i=0,3 do car.wheels[i].tyreVirtualKM=nil end;enter()')
 run('hold()',18)
 s=run(('onSet();' if cb else '')+'for i=0,1 do tyre(i);car.wheels[i].tyreVirtualKM=nil end')
 flag(s,'done' if cb else None,mask=1 if cb else None)
visit();run('car.isChangingTyres=true;tyre(2);tyre(3)',46,ui=False)
s=run('car.isChangingTyres=false',30,ui=False)
s=run('roll()');check(abs(s.report.tyres-.92)<.0001 and s.report.mask==2,'report')
s=run('car.isInPitlane=false;car.speedKmh=125;for j=0,3 do car.wheels[j].tyreOptimumTemperature=nil;car.wheels[j].tyreCoreTemperature=76 end',180,'warmless')
check('WARM UP' in tags and tags.count('°C')==2,'no optimal')
s=run('car.lapCount=3');check(not s.warm and 'WARM UP' not in tags,'warm expiry')
start();s=run("car.mandatoryPitDone=true");check(not s.window,'window unknown')
s=run("car.mandatoryPitDone=false;sim.pitWindowStartTime=5000;sim.pitWindowEndTime=135000")
check(s.window=='PIT WINDOW','window open')
s=run('sim.time=109000');check(s.window=='WINDOW CLOSING','closing')
s=run('sim.time=135000');check(not s.window,'expired')
s=run('car.mandatoryPitDone=true',3);check(not s.window,'debounce valid')
s=run('',16);check(s.window=='PIT VALID','verified stop')
def cross(n,more='',clock=6020):
 return run(f'car.lapCount={n};car.lapTimeMs=0;car.splinePosition=.15;car.previousLapTimeMs={clock};'+more,1)
def lap(n,bad=''):
 for k in range(30):run('car.fuel=car.fuel-.05;'+(bad if k==18 else ''),10,ui=False)
 return cross(n,'car.isLapValid=true')
start();cross(3,'car.fuel=11',23300)
s=lap(4);check(s.range==None,'one lap')
s=lap(5);check(abs(s.perLap-1.5)<.0001 and abs(s.short-2.5)<.0001,'two laps')
s=run('car.splinePosition=.65',59,'range')
check(abs(s.short-1.75)<.0001 and 'NEED' in tags,'spline at 15%')
s=run('car.fuel=27',20,'range2');check('LAPS' in tags and not s.short,'range')
for bad in ['car.speedKmh=0;car.isInPitlane=true','car.fuel=25','car.isLapValid=false','car.lapTimeMs=car.lapTimeMs+1200','car.penaltyTime=5']:
 start();cross(3,'car.fuel=11',23300);lap(4);s=lap(5,bad)
 check(not s.range and not s.short,'bad lap blocked '+bad)
for x,y in [(320,180),(1180,530),(620,550),(3840,2160)]:
 run(f'sizeX={x};sizeY={y}',1)
 start();run('enter();setPlan()');run('car.speedKmh=81;aim(5,.45)');run('hold()')
 run('car.isChangingTyres=true;car.isRefueling=true;car.isRepairing=true')
 run('car.isChangingTyres=false;car.isRefueling=false;car.isRepairing=false;tyre(0);tyre(1);tyre(2);tyre(3);car.fuel=35;car.damage[0]=0')
 run('roll()');run('car.isInPitlane=false;car.speedKmh=130')
run('sizeX=960;sizeY=540',1)
start();s=run('testStatic.first=3;testStatic.last=7;testStatic.timed=0')
check(s.window=='PIT WINDOW','static fallback')
s=run('testStatic.last=3');check(s.window=='WINDOW CLOSING','last lap of window')
s=run('testStatic.timed=1');check(not s.window,'skip timed fallback')
s=run('testGraphics.packetId=4;testGraphics.status=2;testGraphics.session=2;testGraphics.laps=3;testGraphics.counted=1')
check(not s.window,'mismatched graphics laps')
s=run('testGraphics.laps=2');check(s.window=='PIT VALID','counted graphics')
s=run('testStatic.first=0;testStatic.last=0');check(not s.window,'undefined window')
start();s=run('enter();aim(12,.3);car.wheels[0].position=nil',42,'nox')
check(s.page=='BOX' and not s.goal.x and 'CENTER' not in tags,'no lateral')
s=run('aim(2,.5)',1);check(not s.page,'spurious guidance')
print('Final',scenarios,'assertions',count,'replay stages passed')


# Validate the *drawn* number of check marks in tyre-only jobs.
drawn = 0
for direct in (True, False):
 for changed in (0, 1):
  for mask in (0, 3, 12, 15, 1):
   visit(direct)
   if direct: run('car.isChangingTyres=true')
   config = ('car.isChangingTyres=false;' if direct else '') + f'car.compoundIndex={changed};' + bits(mask)
   marks = lua.globals().test_step(36,config,1)
   expected = {3:2,12:2,15:4}.get(mask,0)
   assert marks==expected, (direct, changed, mask, marks, expected)
   drawn += 1
print('Passed',drawn,'wheel-icon cases')

# P5 R2. Synthetic timing pages only. Draw calls use the bundled HUD itself.
def audit():
 import math
 scenarios=0
 def verify(x,*msg):
  nonlocal scenarios
  assert x, msg
  scenarios+=1
 def begin(kind=3,n=0):
  lua.globals().reset(True)
  return run('sizeX=960;sizeY=540;ac.FlagType={Finished=13,Caution=6};sim.raceSessionType='+str(kind)+';car.lapCount='+str(n)+';car.bestLapTimeMs=0;car.previousLapTimeMs=0;car.lapTimeMs=-20;car.speedKmh=0;car.gas=0;car.racePosition=18;car.currentSector=0;car.splinePosition=.15;car.isLapValid=true;car.isLastLapValid=true',1)
 def fly(n,ms,rank=4,best=0,flags='',pit=False,bad=False,warp=0,cut=False,delay=0):
  start=run('car.speedKmh=190;car.gas=.91;car.isLastLapValid=true;car.isInPitlane=false;car.isInPit=false;car.currentSector=0;car.lastLapCutsCount=0;car.isLapValid=true;car.racePosition='+str(rank),1,ui=False)
  # Every 100 ms has a measured spline coordinate, CSP samples lap timing every 20 ms.
  for i in range(100,ms-1,100):
   t=i/ms
   pos=(.15+t+warp*math.sin(t*math.pi*3))%1
   cfg='car.splinePosition='+str(pos)+';car.currentSector='+str(0 if t<.34 else 1 if t<.72 else 2)
   if i==2800 and bad:cfg+=';car.tyresOut=3'
   if i==2900:cfg+=';car.tyresOut=0'
   if pit and t>.78:cfg+=';car.isInPitlane=true'
   if i==3800 and cut:cfg+=';sim.isPaused=true'
   if i==3900:cfg+=';sim.isPaused=false'
   run(cfg,4 if i==100 else 5,ui=False)
  run('car.splinePosition=.14965',4,ui=False)
  a,b=ms//3+(90 if n%2 else -60),ms//3+(-200 if n%2 else 110)
  if best==0:best=ms
  cross=f'car.lapCount={n};car.lapTimeMs=-20;car.splinePosition=.15;car.currentSector=0;car.isInPitlane=false;'
  times=f'car.lastSplits={{[0]={a},{b},{ms-a-b}}};car.previousLapTimeMs={ms};car.bestLapTimeMs={best};'
  if delay:run(cross+flags,delay,ui=False);return run(times,1,ui=False)
  return run(cross+times+flags,1,ui=False)
 def shot(name,k):return run('',k,'r2-'+name)
 def pause(t):return run('car.speedKmh=0;car.gas=0;car.gear=0',round(t*50),ui=False)
 begin(3)
 for n,(lap,pos) in enumerate([(73500,13),(70600,10),(71200,11),(69900,8),(70900,6),(84400,11),(74300,10),(70900,8),(69700,5),(70100,3),(69900,4),(69100,3)],1):
  best=min(lap,best if n>1 else lap)
  s=fly(n,lap,pos,best,pit=n==6,bad=n==9,flags='car.isInPitlane=true' if n==6 else '')
 verify(s.finish and s.finish.n==12)
 pause(3.9);s=shot('position',1)
 verify('POSITION HISTORY' in tags,tags)
 m=s.debrief.model
 verify(m.first.pos==18 and m.last.pos==3 and m.summary==9,m.summary)
 verify(not m.pts[7].valid and m.pts[7].pit,'pit')
 verify(not m.pts[8].valid and m.pts[8].out,'out')
 verify(not m.pts[10].valid,'cut')
 shot('transition',95);s=shot('pace',106)
 verify('RACE PACE' in tags and 'AVERAGE' in tags and tags.count('NET CHANGE')==1 and tags.count('PIT')==1,tags)
 verify(m.best.ms==69100 and m.dev>0)
 verify('POTENTIAL  /  S' in tags and 'THEORETICAL' in tags,tags)
 for w,h in [(320,180),(410,550),(1280,520),(3840,2160)]:
  run('sizeX='+str(w)+';sizeY='+str(h),1)
 s=run('car.gas=.25',1);verify(s.still==0 and 'RACE PACE' not in tags)
 begin(2)
 fly(1,69200,4)
 s=fly(2,68800,3,flags='sim.raceFlagType=13',warp=.003)
 verify(s.finish and s.finish.qualifying)
 pause(4.9);s=shot('qual',1)
 verify('WIDE QUALIFYING' in tags and 'DELTA TO BEST' in tags,tags)
 verify('POTENTIAL  /  S' in tags and 'LAP DELTA  /  S' in tags,tags)
 q=s.finish.cross.qual
 verify(q.ms==68800 and q.old==69200,q.ms,q.old)
 verify(q.trace[1][2]==0 and q.trace[len(q.trace)][2]==-400)
 verify(q.theory and q.theory<68800,q.theory)
 verify(q.bounds[1]>.29 and q.bounds[1]<.36)
 verify(q.refParts[1]==69200//3+90)
 s=run('sim.raceFlagType=6');verify(s.still==0 and 'WIDE QUALIFYING' not in tags)
 begin(2)
 fly(1,69200)
 s=fly(2,68200,flags='sim.raceFlagType=13',cut=True)
 verify(not s.finish,'interruption')
 begin(2);s=fly(1,69200,flags='sim.raceFlagType=13;car.isLastLapValid=false')
 verify(not s.finish,'last lap invalid')
 begin(2);s=fly(1,69200,flags='sim.sessionTimeLeft=0')
 verify(not s.finish,'static zero')
 run('',10);s=run('sim.raceFlagType=13',26)
 verify(not s.finish,'non-adjacent flag')
 begin(2)
 fly(1,69200)
 run('',17);run('sim.raceFlagType=13',30);s=run('car.speedKmh=0;car.gas=0',75)
 verify(not s.finish,'late flag')
 begin(1)
 fly(1,69200)
 run('enter()',56)
 run('hold()',56)
 verify(not lua.globals().hudState().boxReview)
 s=shot('review',182)
 verify(s.boxReview and not s.finish and 'LAP REVIEW' in tags,tags)
 s=run('car.isChangingTyres=true',1);verify(not s.boxReview)
 s=run('car.isChangingTyres=false',162);verify(not s.boxReview)
 begin(4)
 fly(1,69200)
 run('enter()',56)
 run('hold()',100)
 s=run('roll()',1);verify(not s.boxReview and not s.finish)
 begin(3,n=10)
 fly(11,69100)
 s=fly(12,69000)
 pause(3.9);s=shot('join',1)
 verify(not s.debrief.grid and 'START' not in tags)
 # A decreasing countdown may finish qualifying without a CSP flag.
 begin(2)
 run("sim.sessionTimeLeft=660",1,ui=False)
 run("sim.sessionTimeLeft=325",1,ui=False)
 run("sim.sessionTimeLeft=120;car.lapTimeMs=-20",1,ui=False)
 s=fly(1,69200,flags="sim.sessionTimeLeft=0")
 verify(s.finish and s.finish.qualifying,"countdown")
 pause(5)
 s=shot('sectors',1)
 verify("SECTOR TIMES" in tags and "DELTA TO BEST" not in tags,tags)
 # Interrupted samples and invalid split totals keep the speed fallback.
 begin(2)
 s=fly(1,69200,flags="sim.raceFlagType=13;car.lastSplits=nil;car.racePosition=0")
 pause(4)
 s=shot("fallback",1)
 verify(s.finish and not s.finish.pos and s.finish.cross.trace)
 verify("DELTA TO BEST" not in tags and "THEORETICAL" not in tags,tags)
 # Opening mid-race gives one complete trace, with no invented grid slot.
 begin(3,n=11)
 s=fly(12,69100)
 pause(4)
 s=shot("single",1)
 verify(s.finish and s.finish.cross.trace and not s.debrief.grid)
 verify("POSITION HISTORY" not in tags and "RACE PACE" not in tags,tags)
 begin(3,n=10)
 fly(11,69100,rank=0)
 s=fly(12,69000,rank=0)
 pause(4)
 s=shot("nopos",1)
 verify("RACE PACE" in tags and "POSITION HISTORY" not in tags and not s.finish.pos,tags)
 verify(not s.debrief.model.dev and s.debrief.model.summary==2)
 begin(3,n=10)
 fly(11,69100,bad=True)
 s=fly(12,69000)
 pause(8)
 s=shot("positiononly",1)
 verify("POSITION HISTORY" in tags and "RACE PACE" not in tags,tags)
 # Unsupported location fields cannot create a synthetic delta curve.
 begin(2)
 fly(1,69200,flags='car.splinePosition=nil')
 s=fly(2,68800,flags='sim.raceFlagType=13')
 pause(5)
 s=shot("nopath",1)
 verify(s.finish and not s.finish.cross.qual.trace and "SECTOR TIMES" in tags,tags)
 # A jump to the garage cannot start a lap review.
 begin(1);fly(1,69200)
 run('hold();car.justJumped=true',1)
 s=run('car.justJumped=false',170)
 verify(not s.boxReview and not s.finish)
 begin(2)
 run("sim.sessionTimeLeft=660",1,ui=False)
 run("sim.sessionTimeLeft=325;car.lapTimeMs=-20",1,ui=False)
 s=fly(1,69200,flags="sim.sessionTimeLeft=-100000")
 verify(not s.finish,"timer discontinuity")
 begin(2)
 s=fly(1,69200,flags="sim.raceFlagType=13;car.lastSplits[0]=car.lastSplits[0]+1")
 pause(4)
 verify(s.finish and not s.finish.cross.qual.theory,"split mismatch")
 begin(2)
 s=fly(1,69200,flags="sim.raceFlagType=13;car.lastSplits=nil")
 pause(4)
 verify(s.finish and not s.finish.cross.qual.theory,"missing splits")
 print('P5 R2 new debrief assertions:',scenarios)
audit()
