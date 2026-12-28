"""Synthetic P5 Lua app, shared pages, C bridge and JS state, no running AC required."""

from pathlib import Path
from struct import pack_into
from tempfile import TemporaryDirectory
import json, subprocess, runpy
from lupa.luajit21 import LuaRuntime

# Run the independent relay checks, then reuse their mocked SDK.
bridge = Path(__file__).resolve().parent
relay = runpy.run_path(str(bridge / "relay_test.py"))
hud = relay["lua"]
stub = relay["stub"].replace("ac={}\n", "")
app = bridge.parents[1] / "runtime/resources/app"
pre = """
function vec2(x,y) return {x=x,y=y} end
function rgbm(r,g,b,a) return {r=r,g=g,b=b,a=a} end
function pass() end
ui={drawLine=pass,drawRectFilled=pass,drawImage=pass,
 availableSpace=function()return vec2(960,540)end,getCursor=function()return vec2(0,0)end}
local car,sim={},{}
script={}
ac={getSim=function()return sim end,getCar=function()return car end,getSession=function()return {laps=12}end}
"""
hooks = """
function ac.onTyresSetChange(k,cb) return cb end
function ac.onCarJumped(k,cb) return cb end
function ac.onSessionStart(cb) return cb end
"""
post = """
car.gear=1;car.fuel=20;car.maxFuel=90;car.compoundIndex=0;car.gas=.992;car.brake=0;car.rpm=1290;car.rpmLimiter=8100;car.lapTimeMs=22000;car.previousLapTimeMs=78000;car.bestLapTimeMs=74000;car.currentSector=1;car.racePosition=3
sim.raceSessionType=3;sim.carsCount=18;sim.raceFlagType=0
function play(n,live,axis,speed,lane,box,work,done,heat,fix)
 sim.time=sim.time+20;car.lapTimeMs=car.lapTimeMs+20
 car.isInPitlane=lane;car.isInPit=box;car.speedKmh=speed
 if live then
  car.isChangingTyres=work;car.isRefueling=work;car.isRepairing=work
 else
  car.isChangingTyres=nil;car.isRefueling=nil;car.isRepairing=nil
 end
 car.damage=fix and {[0]=0,0,0,0} or {[0]=4,0,3,0}
 car.fuel=fix and 25 or 20
 car.engineLifeLeft=fix and 1000 or 980
 for j=0,3 do
  local w=car.wheels[j]
  local changed=math.floor(axis/2^j)%2~=0
  w.suspensionDamage=fix and 0 or .25*j
  w.tyreCoreTemperature=((done or heat) and changed) and 70 or 89
  w.tyrePressure=((done or heat) and changed) and 24 or 26
  w.tyreWear=(done and changed) and .001 or .08
  if done and changed then w.tyreVirtualKM=.002 end
 end
 script.update(.02)
 if n==260 then script.windowMain(.02) end
 return ffi.string(ffi.cast('const char*',page),168),S.report and S.report.mask or -1,S.report and S.report.fuel and true or false,S.report and S.report.repair and true or false
end
"""
src = (bridge / "test.c").read_text().replace("int main(void){", "int base_checks(void){")
src += """
int main(void){
 byte_t msg[PIT_SIZE];
 Sample a={0};Json line;PitClock clock={0};unsigned ctr=0;
 while(fread(&a,1,sizeof(a),stdin)==sizeof(a)){
  assert(fread(msg,1,PIT_SIZE,stdin)==PIT_SIZE);
  int ok=observePit(&clock,msg,20*ctr++);
  assert(formatSample(&a,&line,ok?msg:NULL,clock.generation));
  fputs(line.bytes,stdout);
 }
}
"""
js = """
const {ApexState}=require('./state.js');let a=new ApexState();
for(const [i,r] of require("fs").readFileSync(0,"utf8").trim().split("\\n").map(s=>JSON.parse(s)).entries()){
 if(Math.abs(r.gas-99.2)>.00005)throw 'gas';
 let d=a.update(r,20*i);if([75,135,209,232,263].includes(i))console.log(JSON.stringify([d.pitLink,d.service,d.p5]))
}
"""


def i(b, offset, *v):
    pack_into("<" + "i" * len(v), b, offset, *v)


def f(b, offset, *v):
    pack_into("<" + "f" * len(v), b, offset, *v)


with TemporaryDirectory() as temp:
    w = Path(temp)
    (w / "live.c").write_text(src)
    subprocess.run(
        [
            "cc",
            "-std=c11",
            "-Wall",
            "-Wextra",
            "-Werror",
            "-I",
            str(bridge),
            str(w / "live.c"),
            "-o",
            str(w / "live"),
            "-lm",
        ],
        check=True,
    )
    for kind in ["direct", "legacy", "ac"]:
        for task, axis in [
            ("full", 15),
            ("front", 3),
            ("rear", 12),
            ("air", 15),
            ("plan", 15),
            ("abort", 15),
            ("drop", 15),
        ]:
            chunk = bytearray()
            lua = LuaRuntime(encoding=None)
            if kind != "ac":
                lua.execute((pre + stub + hooks + hud + post).encode())
            func = lua.globals().play
            for n in range(275):
                lane = 30 <= n < 245
                box = 90 <= n < 230
                speed = 0 if box else 20 if lane else 80
                done = n >= 175 and task in ("full", "front", "rear")
                work = 110 <= n < 180 and task not in ("air", "plan")
                heat = n >= 175 and task == "air"
                fix = done
                s = bytes(168)
                if kind != "ac":
                    s, hm, hf, hr = func(n, kind == "direct", axis, speed, lane, box, work, done, heat, fix)
                if n >= 145 and task == "drop":
                    s = bytes(168)
                P = bytearray(368)
                G = bytearray(288)
                S = bytearray(684)
                dmg = [0] * 4 if fix else [4, 0, 3, 0]
                pressure = [24 if (done or heat) and axis & (1 << j) else 26 for j in range(4)]
                temp = [70 if (done or heat) and axis & (1 << j) else 89 for j in range(4)]
                wear = [100 if done and axis & (1 << j) else 98.4 for j in range(4)]
                i(P, 0, n)
                f(P, 4, 0.992)
                i(P, 16, 1, 1400)
                f(P, 28, speed)
                f(P, 12, 25 if fix else 20)
                f(P, 224, *dmg)
                f(P, 88, *pressure)
                f(P, 120, *wear)
                f(P, 152, *temp)
                i(G, 0, n, 2, 2)
                i(G, 132, 1, 5, 22000 + 20 * n, 78000, 74000)
                f(G, 152, 220000)
                i(G, 160, box, 1, 0, 12)
                i(G, 276, lane)
                G[176:180] = "SM".encode("utf-16-le")
                f(G, 252, 122, 10, 221)
                f(G, 248, 0.45)
                i(S, 64, 18)
                i(S, 400, 3)
                i(S, 412, 8100)
                f(S, 416, 90)
                i(S, 676, 2, 6)
                chunk += P + G + S + s
            out = subprocess.check_output([str(w / "live")], input=chunk)
            d = [
                json.loads(line)
                for line in subprocess.check_output(["node", "-e", js], input=out, cwd=app).splitlines()
            ]
            assert d[0][0] == kind, (kind, task, d[0])
            if kind != "ac":
                assert d[0][2]["planFuel"] == 25 and d[0][2]["ahead"] == 4 and d[0][2]["right"] == 0.5
                assert hm == ({3: 1, 12: 2, 15: 3}[axis] if done else -1), (kind, task, hm)
                assert hf == hr == fix
            else:
                assert d[0][2]["planFuel"] == d[0][2]["ahead"] == d[0][2]["right"] == None
            report = d[-1][2].get("review")
            assert d[-1][2].get("warmMask") == (axis if done else 0)
            if done:
                assert report["litres"] == 5 and report["mask"] == axis and report["confirmed"] == 7
                assert all(d[2][1][job] == "done" for job in ["tyres", "fuel", "repair"])
                if kind == "direct":
                    assert all(d[1][1][job] == "active" for job in ["tyres", "fuel", "repair"])
                    assert all(abs(report[job] - 1.4) < 0.001 for job in ["tyres", "fuel", "repair"])
            else:
                assert report is None and all(v != "done" for v in (d[2][1] or {}).values())
            if task == "drop":
                assert d[-1][0] == "ac"
            if task in ("air", "plan"):
                assert all(v != "active" for v in (d[1][1] or {}).values())
print("PASS P5 Lua + C + state.js: 21 synthetic runs, 275 frames each")
