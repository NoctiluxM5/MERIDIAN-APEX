"""Optional P5 wire round trip. Synthetic inputs only. Requires LuaJIT-enabled Lupa and C11."""

from pathlib import Path
import tempfile, subprocess, json

bridge = Path(__file__).resolve().parent
hud = bridge.parents[1] / "HUD/apps/lua/MERIDIAN_APEX/MERIDIAN_APEX.lua"
from lupa.luajit21 import LuaRuntime

suite = LuaRuntime(encoding=None)
stub = """
local ffi=require("ffi")
ac={}
local mode='normal'
local function init()
 car={isInPitlane=true,isInPit=false,isActive=true,isRemote=false,justJumped=false,isChangingTyres=false,isRefueling=false,isRepairing=false,speedKmh=0,lapCount=1,
 position={x=122,y=10,z=221},pitTransform={position={x=122.5,y=11,z=225},look={x=0,z=1}},look={x=0,y=0,z=1},wheels={},engineLifeLeft=980}
 for j=0,3 do car.wheels[j]={tyreVirtualKM=24+j,tyreOptimumTemperature=86+j,suspensionDamage=j*.25,position={x=121.3+1.4*(j%2),y=10,z=221}} end
 sim={time=65000,isReplayActive=false,isPaused=false,currentSessionIndex=0,pitsSpeedLimit=68,pitWindowStartTime=40000,pitWindowEndTime=98000,currentQuickPitPreset=1}
end
init()
function ac.writeMemoryMappedFile(name,body,persist)
 assert(name=='AcTools.CSP.Limited.MERIDIAN.APEX.P5.Pit.2' and persist==false)
 if not page then
  ffi.cdef("typedef struct {"..body.."} P5;")
  assert(ffi.sizeof('P5')==168,ffi.sizeof('P5'))
  page=ffi.new('P5[1]')
 end
 return ffi.cast('P5*',page)
end
function ac.readMemoryMappedFile(name,body,persist)
 if name=='acpmf_static' then
  ffi.cdef('typedef struct {'..body..'} ST;')
  assert(ffi.sizeof('ST')==684 and ffi.offsetof('ST','first')==676)
  stat=ffi.new('ST[1]')
  stat[0].timed=0;stat[0].first=4;stat[0].last=11
  return ffi.cast('ST*',stat)
 end
 assert(name=='acpmf_graphics' and persist==false)
 if not gfx then
  ffi.cdef("typedef struct {"..body.."} GR;")
  assert(ffi.sizeof('GR')==288)
  gfx=ffi.new("GR[1]")
  gfx[0].packetId=87;gfx[0].status=2;gfx[0].session=2;gfx[0].laps=1;gfx[0].counted=1
 end
 return ffi.cast('GR*',gfx)
end
local calls=0
function ac.getPitstopSpinners()
 calls=calls+1
 if mode=='bad' then error('Missing') end
 return {{name='COMPOUND',min=-1,max=2,value=2,values={-1,2}},
 {name='FUEL',min=0,max=150,value=36,values={12,25}},
 {name='REPAIR_BODY',min=0,max=1,value=1},
 {name='REPAIR_ENGINE',min=0,max=1,value=0},
 {name='REPAIR_SUSPENSION',min=0,max=1,value=1}}
end
"""
post = """
function update(param,advance)
 sim.time=sim.time+(advance or 20)
 if param then loadstring(param)() end
 local e=pitExtras(car,sim)
 publishPit(car,sim,0,0,false,e)
 assert(page)
 return ffi.string(ffi.cast('const char*',page),168)
end
function assertCalls(n) assert(calls==n) end
function reset() init() end
"""
lua = hud.read_text(encoding="utf-8")
start = lua.index("local publishPit")
stop = lua.index("\nend", lua.index("  function publishPit(", start)) + 4
sensors = lua[start:stop]
suite.execute((stub + sensors + post).encode())
records = []


def t(s="", ms=20):
    data = suite.globals().update(s.encode(), ms)
    records.append(data)
    return len(records) - 1


first = t()
second = t()
t("", 220)
ready = t()
suite.globals().assertCalls(2)
switched = t("sim.currentQuickPitPreset=0")
updated = t("", 190)
stale = t("sim.currentQuickPitPreset=1;ac.getPitstopSpinners=nil")
fresh = t("car.isInPit=true;car.isChangingTyres=true;car.isRepairing=true;car.isRefueling=true")
uneven = t("car.wheels[0].position=nil")
old = t(
    "car.pitTransform.position={x=122,y=11,z=219};car.isChangingTyres=nil; car.isRefueling=nil;car.isRepairing=nil; car.wheels[1].tyreVirtualKM=nil"
)
far = t("car.pitTransform.position={x=122.5,y=11,z=298}")
vert = t("car.pitTransform.position={x=122.5,y=51,z=225}")
bad = t("car.pitTransform.position={x=0,y=0,z=0}")
neg = t("car.pitTransform.position={x=122.5,y=11,z=225};car.pitTransform.look.z=-1")
back = t("car.pitTransform.look.z=1;car.pitTransform.position.z=210")
missing = t(
    "car.position=nil;car.pitTransform=nil; car.look=nil; car.wheels=nil;sim.pitsSpeedLimit=nil;car.engineLifeLeft=nil"
)
noPhys = t("reset();car.physicsAvailable=false")
interval = t("sim.pitWindowStartTime=0;sim.pitWindowEndTime=0")
paused = t("sim.isPaused=true")
resume = t("sim.isPaused=false")
again = t()
replay = t("sim.isReplayActive=true")
active = t("sim.isReplayActive=false")
jump = t("car.justJumped=true")
jump2 = t("car.justJumped=false")
jump3 = t()
remote = t("car.isRemote=true")
t("reset()")
noDone = t("gfx[0].laps=2")
inverted = t(
    "car.wheels[0].position.x=122.7;car.wheels[1].position.x=121.3;car.look.z=-1;car.pitTransform.look.z=-1;car.pitTransform.position.z=217"
)
# A strictly read-only test that supplies the exact structures to C.
src = (bridge / "test.c").read_text().replace("int main(void){", "int base_checks(void){")
src += """
int main(void){
 byte_t msg[PIT_SIZE];Sample a={0};Json line;PitClock clock={0};
 word(a.g,4,2);word(a.g,8,2);word(a.g,160,1);word(a.g,276,1);word(a.g,132,1);word(a.s,676,3);word(a.s,680,9);
 fpword(a.p,4,.992f);unsigned counter=0;
 while(fread(msg,1,PIT_SIZE,stdin)==PIT_SIZE){
  int valid=observePit(&clock,msg,20*counter++);
  assert(formatSample(&a,&line,valid?msg:NULL,clock.generation));
  fputs(line.bytes,stdout);
 }
}
"""
with tempfile.TemporaryDirectory(dir=bridge) as tmp:
    c = Path(tmp) / "test.c"
    c.write_text(src)
    out = Path(tmp) / "test"
    subprocess.run(
        ["cc", "-std=c11", "-O2", "-Wall", "-Wextra", "-Werror", "-I", str(bridge), str(c), "-o", str(out)],
        check=True,
    )
    d = [json.loads(row) for row in subprocess.check_output([str(out)], input=b"".join(records)).splitlines()]
    assert len(d) == len(records)
    assert all(99.19 < r["gas"] < 99.21 and r["pitWindowStart"] == 3 and r["pitWindowEnd"] == 9 for r in d)
    x = [r["csp"] for r in d]
    assert all(x[i] == None for i in [first, paused, resume, replay, active, jump, jump2, remote])
    assert x[again] and x[jump3]
    assert x[second]["planTyres"] == None

    for k, v in dict(
        limit=68,
        ahead=4,
        right=0.5,
        preset=1,
        planFuel=25,
        planTyres=True,
        planBody=True,
        planEngine=False,
        planSusp=True,
        optimal=[86, 87, 88, 89],
        suspension=[0, 0.25, 0.5, 0.75],
        engineLife=980,
        winStart=40000,
        winEnd=98000,
        mandatoryDone=True,
        tyreVirtualKM=[24, 25, 26, 27],
    ).items():
        assert x[ready][k] == v, (k, x[ready][k], v)
    assert (
        x[switched]["planFuel"] == None
        and x[updated]["planFuel"] == 12
        and x[updated]["planTyres"] == False
        and x[stale]["planFuel"] == None
    )
    assert all(x[fresh][k] for k in ["isRefueling", "isChangingTyres", "isRepairing"])
    assert x[uneven]["ahead"] == 4 and x[uneven]["right"] == None
    assert (
        x[old]["isChangingTyres"] == None
        and x[old]["ahead"] == -2
        and x[old]["tyreVirtualKM"] == [24, None, 26, 27]
    )
    for i in (far, vert, bad, neg, back, missing, noPhys):
        assert x[i]["ahead"] == None and x[i]["right"] == None
    assert (
        x[missing]["limit"] == None
        and x[missing]["engineLife"] == None
        and x[missing]["optimal"] == [None] * 4
    )
    assert x[interval]["winStart"] == None and x[interval]["mandatoryDone"] == None
    assert x[noDone]["mandatoryDone"] == None
    assert x[inverted]["ahead"] == 4 and x[inverted]["right"] == -0.5
print("PASS P5 LuaJIT MMF to C NDJSON:", len(records), "frames")
s = LuaRuntime()
s.execute(
    stub
    + """
local function denied() error('permission denied') end
ac.readMemoryMappedFile=denied;ac.writeMemoryMappedFile=denied;ac.getPitstopSpinners=denied
setmetatable(car,{__index=function() error('unknown field') end})
setmetatable(sim,{__index=function() error('unknown field') end})
"""
    + sensors
    + """
for i=1,50 do
 sim.time=sim.time+20
 local e=pitExtras(car,sim)
 assert(e.limit==68 and e.mandatoryDone==nil and e.planFuel==nil and e.optimal[2]==88)
 publishPit(car,sim,nil,nil,false,e)
end
assert(not page)
print('PASS P5 fallback safe when all optional APIs reject access')
"""
)

win = LuaRuntime()
win.execute(
    stub
    + sensors
    + """
sim.raceSessionType=3;sim.pitWindowStartTime=nil;sim.pitWindowEndTime=nil
local e=pitExtras(car,sim)
assert(e.timedRace==false and e.pitWindowStart==4 and e.pitWindowEnd==11 and e.mandatoryDone==true)
assert(e.winStart==nil and e.winEnd==nil and e.simTime==nil)
stat[0].timed=1;gfx[0].counted=0
local r=pitExtras(car,sim)
assert(r.timedRace==true and r.mandatoryDone==false)
stat[0].first=-1;stat[0].last=0
local x=pitExtras(car,sim)
assert(x.pitWindowStart==nil and x.mandatoryDone==nil)
print('PASS optional native AC static fallback, lap and timed race, missing and invalid windows')
"""
)
