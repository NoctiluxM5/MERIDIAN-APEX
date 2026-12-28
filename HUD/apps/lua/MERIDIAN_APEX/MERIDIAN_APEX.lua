local tagWidths = {["DELTA TO BEST"]={0,291},["LAP TIME"]={1,179},["RACE"]={2,103},["S1"]={3,41},["S2"]={4,49},["S3"]={5,48},["PIT LANE"]={6,177},["PIT BOX"]={7,151},["PIT EXIT"]={8,161},["FINISH"]={9,129},["REPLAY"]={10,150},["YELLOW FLAG"]={11,270},["BLUE FLAG"]={12,213},["RED FLAG"]={13,188},["BLACK FLAG"]={14,240},["PENALTY"]={15,175},["STOP TIME"]={16,201},["LIMITER"]={17,154},["LAP"]={18,77},["L"]={19,25},["%"]={20,34},["LIVE"]={21,87},["NO CAR"]={22,142},["LAST LAP"]={23,187},["BEST LAP"]={24,187},["PIT TIME"]={25,165},["S4"]={26,50},["S5"]={27,48},["S6"]={28,48},["SESSION"]={29,166},["CAUTION"]={30,169},["SPEED"]={31,126}}
-- MERIDIAN APEX • AC / CSP native HUD. Independent of local bridge or network.
-- Only car #0 is displayed. This draw callback never sends control input.
local floor,abs,min,max,sin,cos=math.floor,math.abs,math.min,math.max,math.sin,math.cos
local function clamp(x,a,b) return min(b,max(a,x)) end
local function round(x) return floor(x+0.5) end
local function paint(r,g,b) return rgbm(r/255,g/255,b/255,1) end
local white,ink,signal,cool,warn=paint(255,255,255),paint(245,244,239),paint(255,97,45),paint(99,223,176),paint(255,83,59)
local steel,grey,hair,track,bg=paint(186,193,196),paint(108,118,124),paint(52,57,61),paint(41,47,51),paint(9,11,13)
local yellow,blue=paint(255,208,67),paint(92,176,255)
local uFill=ui.ImageFit and ui.ImageFit.Stretch or nil
local zero,one=vec2(0,0),vec2(1,1)
local ox,oy,z=0,0,1
local opacity=1
local function tint(col,k)
  k=(k or 1)*opacity
  if k>=.9999 then return col end
  return rgbm(col.r,col.g,col.b,clamp(k,0,1))
end
local function at(x,y) return vec2(ox+x*z,oy+y*z) end
local function rect(x,y,w,h,col)
  if w>0 and h>0 then ui.drawRectFilled(at(x,y),at(x+w,y+h),tint(col)) end
end
local function line(x,y,r,s,col,w)
  ui.drawLine(at(x,y),at(r,s),tint(col),max(1,w*z))
end
local function sprite(x,y,w,h,box,col)
  ui.drawImage('ink.png',at(x,y),at(x+w,y+h),tint(col or ink),box[1],box[2],uFill)
end
local function uv(x,y,w,h) return {vec2(x/2048,y/1024),vec2((x+w)/2048,(y+h)/1024)} end
for _,p in pairs(tagWidths) do p[3]=uv(p[1]%4*512+12,700+floor(p[1]/4)*40,p[2]+4,40) end
local function tag(t,x,y,height,col,align)
  local p=tagWidths[t]
  if not p then return end
  local w=(p[2]+4)*height/40
  sprite(x-w*(align or 0),y,w,height,p[3],col)
end
local digits,rows={},{}
for j=0,11 do
  digits[string.sub('0123456789NR',j+1,j+1)]=uv(j%6*340+59,floor(j/6)*350+14,251,324)
end
for j=0,18 do rows[j]={vec2(0,j*64/1216),vec2(1,(j+1)*64/1216)} end
local widths={['.']=.16,[':']=.18,['+']=.51,['-']=.51,N=.78,R=.78}
local function measure(s)
  local w=-.103
  for j=1,#s do w=w+(widths[s:sub(j,j)] or .66)+.103 end
  return w
end
local function number(s,x,y,h,col,align,limit)
  s=tostring(s)
  local w=measure(s)
  local orig=h
  if limit then h=min(h,limit/w) end
  x=x-w*h*(align or 0)
  y=y+(orig-h)*.53
  for j=1,#s do
    local ch=s:sub(j,j)
    if digits[ch] then
      sprite(x-h*.036,y-h*.036,h*251/300,h*324/300,digits[ch],col)
    elseif ch=='.' or ch==':' then
      local q=max(h*.12,1.7/z)
      if ch==':' then rect(x,y+h*.28,q,q,col) end
      rect(x,y+h*(ch=='.' and .85 or .71),q,q,col)
    elseif ch=='-' or ch=='+' then
      line(x,y+h*.5,x+h*.48,y+h*.5,col,h*.106)
      if ch=='+' then line(x+h*.24,y+h*.26,x+h*.24,y+h*.74,col,h*.106) end
    end
    x=x+h*((widths[ch] or .66)+.103)
  end
  return x-h*.103
end
local function good(x) return type(x)=='number' and x==x and abs(x)<1e8 end
local function clock(ms)
  if not good(ms) or ms<=0 or ms>=3600000 then return '--' end
  ms=round(ms)
  return string.format('%d:%02d.%03d',floor(ms/60000),floor(ms/1000)%60,ms%1000)
end
-- Keep optional fields safe on older builds (CSP state structs may reject a missing member).
local function prop(c,k) return c[k] end
local function read(c,k)
  local ok,v=pcall(prop,c,k)
  if ok then return v end
end

local function pedal(side,v)
  local col=side>0 and signal or warn
  -- Draw the arc from CSP input. Only format the text as whole percent.
  local pos=good(v) and clamp(v,0,1) or 0
  local x=960+side*277
  local q=good(v) and string.format('%d',round(pos*100)) or '--'
  local active=pos>0 and col or steel
  local right=number(q,x-14,678,40,active,.5)
  if good(v) then tag('%',right+6,685,38,active) end
  local lastx,lasty
  local n=max(1,math.ceil(33*pos))
  for k=0,n do
    local a=(42-95*pos*k/n)*math.pi/180
    local px,py=960+side*265*cos(a),461+265*sin(a)
    if k>0 and pos>0 then line(lastx+(lastx-px)*.063,lasty+(lasty-py)*.063,px+(px-lastx)*.063,py+(py-lasty)*.063,col,20) end
    lastx,lasty=px,py
  end
  local a=(42-95*pos)*math.pi/180
  local ax,ay=960+side*237*cos(a),461+237*sin(a)
  line(ax,ay,ax+side*10*cos(a),ay+10*sin(a),active,13)
end
local function tyres(c)
  local wheels=c.wheels
  for j=0,3 do
    local tyre=wheels and wheels[j]
    local cx=1605+(j%2==0 and -185 or 185)
    local cy=j<2 and 455 or 685
    local temp=tyre and tyre.tyreCoreTemperature
    local psi=tyre and tyre.tyrePressure
    number(good(temp) and tostring(round(temp)) or '--',cx,cy-51,63,ink,.5,136)
    number(good(psi) and psi>0 and string.format('%.1f',psi) or '--',cx,cy+34,40,steel,.5,136)
  end
end
local function pair(x,a,b)
  local function pad(n) return good(n) and n>0 and string.format('%02d',n) or '--' end
  number(pad(a),x,969,61,ink,0,104)
  number(pad(b),x+157,987,42,steel,0,92)
end
local words={
["ASSETTO CORSA"]={12,1208,349},
["TELEMETRY ONLINE"]={524,1208,440},
["PIT STOP"]={1036,1208,176},
["PIT LANE TIME"]={1548,1208,283},
["AT THE LINE"]={12,1248,239},
["FINAL LAP"]={524,1248,207},
["FINAL LAP   /   SPEED"]={1036,1248,416},
["KM/H"]={1548,1248,106},
["RACE TIME"]={12,1288,209},
["VS PREVIOUS BEST"]={524,1288,366},
["LAPS"]={1036,1288,106},
["PREV BEST"]={1548,1288,216},
["SECTORS"]={12,1328,178},
["VS BEST"]={524,1328,164},
["PIT LIMITER"]={1036,1328,231},
["S"]={1548,1328,29},
["LAP TOTAL"]={12,1368,214},
["LAST LAP"]={524,1368,191},
["OUT LAP"]={1036,1368,169},
["BEST"]={1548,1368,104},
["DELTA"]={12,1408,125},
["SESSION BEST"]={524,1408,280},
["POSITION"]={1036,1408,184},
["PIT BOX"]={1548,1408,155},
["RACE COMPLETE"]={12,1448,321},
["FINAL LAP   /   TIME"]={524,1448,382},
["SECTOR TIMES"]={1036,1448,280},
["FINISH"]={1548,1448,133},
["LAP TIMES"]={12,1488,208},
["FUEL"]={524,1488,104},
["TOTAL LAPS"]={1036,1488,238},
["REPLAY"]={1548,1488,154},
["CHANGE"]={1825,874,159},
["FITTED"]={1825,918,138},
["REFUEL"]={1825,962,152},
["REPAIR"]={1825,1006,141},
["FL"]={1825,1051,41},
["FR"]={1880,1051,42},
["RL"]={1935,1051,43},
["RR"]={1990,1051,44}
}
-- APEX P5. The local telemetry relay also works while the window is closed.
-- Shared artwork, with the rear rim separate so it can flow into the pedals.
local function image(x,y,w,h,sx,sy,sw,sh,col,k)
  if w<=0 or h<=0 or (k and k<=0) then return end
  ui.drawImage('motion.png',at(x,y),at(x+w,y+h),tint(col or white,k),
    vec2(sx/2048,sy/1536),vec2((sx+sw)/2048,(sy+sh)/1536),uFill)
end
local function word(key,x,y,h,col,align)
  local p=words[key]
  if not p then tag(key,x,y,h,col,align);return end
  local w=h*p[3]/40
  image(x-w*(align or 0),y,w,h,p[1],p[2],p[3],40,col or steel)
end
local function mix(a,b,q) return a+(b-a)*q end
local function ease(t,a,b)
  local q=clamp((t-a)/(b-a),0,1)
  return q*q*(3-2*q)
end
local function smooth(t,a,b)
  local q=clamp((t-a)/(b-a),0,1)
  return q*q*q*(q*(6*q-15)+10)
end
local function lapOK(v) return good(v) and v>0 and v<3600000 end
local function on(v) return v==true or v==1 end
local function pairValue(n) return good(n) and n>0 and string.format('%02d',n) or '--' end
local function disc(x,y,r,col)
  image(x-r*1.1,y-r*1.1,2.2*r,2.2*r,1214,918,120,120,col)
end
local function alert(sim,c)
  local flag,f=sim.raceFlagType,ac.FlagType or {}
  if flag and flag==f.Caution then return 'YELLOW FLAG',yellow end
  if flag and flag==f.FasterCar then return 'BLUE FLAG',blue end
  if flag and flag==f.Stop then return 'BLACK FLAG',ink end
  if flag and flag==f.SessionSuspended then return 'RED FLAG',warn end
  if flag and flag==f.ReturnToPits then return 'PENALTY',warn end
  local pen=read(c,'currentPenaltyType')
  local dict=ac.PenaltyType or {BlackFlag=4,SlowDown=3,TeleportToPits=2}
  if pen and pen==dict.BlackFlag then return 'BLACK FLAG',ink end
  if pen and (pen==dict.SlowDown or pen==dict.TeleportToPits) then return 'PENALTY',warn end
  local penalty=read(c,'penaltyTime')
  if good(penalty) and penalty>0 then return 'PENALTY',warn end
end
local function limiter(c)
  local active=read(c,'speedLimiterInAction')
  local manual=read(c,'manualPitsSpeedLimiterEnabled')
  if on(active) or on(manual) then return true end
  if active==false or active==0 then return false end
  return nil
end
local function sessionFields(sim)
  local s=ac.getSession(sim.currentSessionIndex)
  return s.laps,read(s,'type'),read(s,'isTimedRace')
end
local function session(sim)
  local ok,total,kind,timed=pcall(sessionFields,sim)
  if not ok or not good(total) or total<=0 or total>9999 or on(timed) then total=nil end
  return total,read(sim,'raceSessionType') or kind
end
local S={}
-- P5 R2. Race snapshots, personal benchmarks and in-box reviews are local
-- to this car and session. Never use another driver's timing or input data.
local Review={}
do
  local kinds=ac.SessionType or {}
  local race,qual,practice,hotlap=kinds.Race or 3,kinds.Qualify or 2,kinds.Practice or 1,kinds.Hotlap or 4
  local function lapMode(k) return k==qual or k==practice or k==hotlap end
  local function rank(c,sim)
    local pos,n=c.racePosition,sim.carsCount
    if good(pos) and floor(pos)==pos and pos>=1 and pos<10000 and (not good(n) or n<=0 or pos<=n) then return pos end
  end
  Review.rank=rank
  local function push(a,ms,x)
    if a.noPath then return end
    if not good(x) or x<0 or x>1 or not good(ms) or ms<0 then a.noPath=true;return end
    local p=a.coords
    local last=p[#p]
    if last then
      local step=x-a.prevX
      if step<-.65 then step=step+1 end
      if step<-.0005 or step>.055 or ms-a.prevMs>750 then a.noPath=true;return end
      if ms<=a.prevMs then return end
      a.totalX=a.totalX+step
      a.prevX=x;a.prevMs=ms
      if a.totalX<=last[1] or a.totalX-last[1]<a.interval then return end
      if #p>=2048 then
        for i=1,1024 do p[i]=p[2*i-1] end
        for i=1025,2048 do p[i]=nil end
        a.interval=2*a.interval
      end
    else
      if ms>300 then a.noPath=true;return end
      a.prevX=x;a.totalX=x;a.prevMs=ms;a.interval=.0005
    end
    p[#p+1]={a.totalX,ms}
  end
  local function profile(points,ms,cross)
    if not points or not lapOK(ms) then return end
    local n=#points
    if n<32 or points[1][2]>300 or points[n][2]>ms or ms-points[n][2]>650 then return end
    local span=points[n][1]-points[1][1]
    if span<.965 or span>1.002 then return end
    -- Interpolate the timing line between the last pre-line and first post-line samples.
    local endX=cross.edgePos
    if not good(endX) or endX<0 or endX>1 or not good(cross.edgeMs) or cross.edgeMs>500 or cross.edgeMs<0 then return end
    local tail=points[n]
    local nextX=endX+round(tail[1]-endX)
    if nextX<tail[1]-.0002 or nextX-tail[1]>.04 then return end
    local start=tail[1]+(nextX-tail[1])*(ms-tail[2])/max(1,ms-tail[2]+cross.edgeMs)-1
    if abs(start-points[1][1])>.015 or points[1][1]<start-.002 or points[n][1]>start+1.003 then return end
    local a={{0,0}}
    for _,p in ipairs(points) do
      local x=p[1]-start
      if x>0 and x<1 and p[2]>0 and p[2]<ms then a[#a+1]={x,p[2]} end
    end
    if #a<2 or a[2][1]>.02 or a[#a][1]<.98 then return end
    a[#a+1]={1,ms}
    return {p=a,origin=start,ms=ms}
  end
  local function aligned(a,b)
    if not a or not b then return end
    local offset=(a.origin-b.origin+.5)%1-.5
    if abs(offset)>.002 then return end
    local i,j,out=2,2,{}
    local function at(pts,x,k)
      while pts[k][1]<x and k<#pts do k=k+1 end
      local l,r=pts[k-1],pts[k]
      return mix(l[2],r[2],(x-l[1])/max(.0000001,r[1]-l[1])),k
    end
    for s=0,128 do
      local x=s/128
      local u,v
      u,i=at(a.p,x,i);v,j=at(b.p,(s==0 or s==128) and x or x+offset,j)
      out[#out+1]={x,u-v}
    end
    return out
  end
  local function splitBounds(a,parts)
    if not a or not parts then return end
    local out,i,ms={},2,0
    for j=1,#parts-1 do
      ms=ms+parts[j]
      while a.p[i][2]<ms and i<#a.p do i=i+1 end
      local l,r=a.p[i-1],a.p[i]
      out[j]=mix(l[1],r[1],(ms-l[2])/max(1,r[2]-l[2]))
    end
    return out
  end
  local function digest(data,row,c,prof)
    local pb=lapOK(c.bestLapTimeMs) and c.bestLapTimeMs or nil
    local parts=row.parts and #row.parts>=2 and row.parts or nil
    if parts then
      local sum=0
      for _,v in ipairs(parts) do sum=sum+v end
      if sum~=row.ms or row.badSectors or row.section~=#parts then parts=nil end
    end
    local ref=data.ref
    if not ref or ref.ms~=row.old then ref=nil end
    local old=ref and ref.parts or nil
    if old and (not lapOK(row.old) or not parts or #old~=#parts) then old=nil end
    -- Best splits are from complete valid laps, never a sum across layouts.
    local theory
    if parts and #parts>=2 then
      if data.minima and #data.minima~=#parts then data.minima=nil;data.count=0 end
      data.minima=data.minima or {}
      data.count=(data.count or 0)+1
      local sum=0
      for i,v in ipairs(parts) do
        local best=min(v,data.minima[i] or v)
        data.minima[i]=best;sum=sum+best
      end
      if pb and sum<=pb and pb<=row.ms then theory=sum end
    end
    local q={kind='qual',n=row.n,pos=row.pos,ms=row.ms,old=row.old,parts=parts,best=pb,
      refParts=old,minima=theory and data.minima or nil,theory=theory,trace=aligned(prof,ref and ref.profile),bounds=splitBounds(prof,parts),
      record=row.record,speedTrace=row.trace}
    if pb and pb==row.ms and (not data.ref or pb<data.ref.ms) then data.ref={ms=pb,parts=parts,profile=prof} end
    data.last=q
    if S.kind~=race then row.qual=q end
  end
  local function commit(row,c)
    if not row or row.committed then return end
    row.committed=true
    local d=S.debrief
    -- The history never retains raw telemetry. Limit snapshots to 512 laps.
    local ms=row.ms
    local complete=not row.broken and lapOK(ms) and ms>=5000 and row.samples>=12 and
      row.rolling and row.endMs and row.endMs<=ms and ms-row.endMs<=min(750,ms*.015)
    local clean=complete and not row.invalid and not row.pit and not row.out and row.trace~=nil
    if lapMode(S.kind) and not clean and (not row.pit or not d.last or row.n~=d.last.n+1) then d.last=nil end
    if S.kind==race then
      if clean then digest(d,row,c,nil) end
      local rows=d.rows
      if #rows>=512 then table.remove(rows,1);d.grid=nil end
      rows[#rows+1]={n=row.n,pos=row.pos,ms=ms,valid=clean,pit=row.pit,out=row.out}
      d.model=nil
    elseif lapMode(S.kind) and clean then
      digest(d,row,c,profile(row.coords,ms,row))
    end
    row.coords=nil
  end
  local function timer(c,sim,blocked)
    local d=S.debrief
    local t=read(sim,'sessionTimeLeft')
    local gap=(S.clock-(d.tickTime or S.clock))*1000
    d.tickTime=S.clock
    if blocked or on(sim.isPaused) or not good(t) or t< -86400000 or t>86400000 then
      d.prevRemaining=nil;d.expired=nil;d.ticks=0;return
    end
    local old=d.prevRemaining
    if t>0 then
      d.expired=nil
      if not old or old<t-10 or old-t>gap+350 then d.ticks=0
      elseif old>t+1 then d.ticks=1 end
    elseif old and old>0 then
      d.expired=d.ticks==1 and old<=min(1000,gap+350) and old-t<=gap+500
      d.ticks=0
    end
    d.prevRemaining=t
  end
  function Review.before(c,sim,inside,blocked)
    local d=S.debrief
    if not d then d={rows={}};S.debrief=d end
    if S.kind==qual then timer(c,sim,blocked) end
    if S.kind==race and c.lapCount==0 and not d.leftGrid then
      if inside or not S.speed or S.speed>=.65 or (good(c.lapTimeMs) and c.lapTimeMs>250) then
        d.leftGrid=true
      elseif not blocked and c.gear~=-1 and good(c.lapTimeMs) and c.lapTimeMs>=0 then d.grid=rank(c,sim) end
    end
    if blocked or on(sim.isPaused) then
      S.trace.valid=false;S.trace.noPath=true;d.last=nil
      if S.last and not S.last.committed and S.clock-S.last.time<.6 then S.last.broken=true end
    end
  end
  function Review.cross(c,sim,inside)
    local r,a=S.last,S.trace
    r.pos=rank(c,sim);r.edgeMs=c.lapTimeMs;r.edgePos=read(c,"splinePosition");r.expired=S.debrief.expired
    r.pit=a.pit or inside and not a.startInPit
    r.out=a.out
    r.broken=not a.valid
    r.samples=#a.points
    r.endMs=a.lastTime
    r.rolling=a.peak>12
    r.badSectors=a.badSectors;r.section=a.section
    if not a.noPath then r.coords=a.coords end
  end
  function Review.after(c,sim,inside,blocked)
    local r,d,a=S.last,S.debrief,S.trace
    if r and r.badSectors then r.parts=nil end
    if r and S.clock-r.time>=.64 then commit(r,c) end
    if blocked or on(sim.isPaused) or on(read(c,'isRemote')) or read(c,'isActive')==false then
      a.valid=false;a.noPath=true;return
    end
    if not S.finish then
      if c.gear==-1 or read(c,'isInPitlane')==nil or read(c,'isInPit')==nil then a.valid=false end
      local sec=read(c,'currentSector')
      if not good(sec) or sec<0 or sec>5 or floor(sec)~=sec or
          ((a.section or 0)~=sec and a.section~=sec+1) then a.badSectors=true
      else a.section=sec+1 end
      if not inside then a.startInPit=false elseif not a.startInPit then a.pit=true end
      if lapMode(S.kind) and not S.invalid and a.valid then push(a,c.lapTimeMs,read(c,'splinePosition')) end
      if S.kind==qual and r and r.n==c.lapCount and S.clock-r.time<=.5 and not r.invalid and r.rolling and not inside and not r.out and not r.pit and
          not S.alert and not r.broken and r.samples>=12 and r.trace and lapOK(r.ms) and r.ms>=5000 then
        local flag=ac.FlagType and ac.FlagType.Finished and sim.raceFlagType==ac.FlagType.Finished
        if r.expired or (flag or on(read(c,'isRaceFinished'))) and S.clock-r.time<=.10 then
          S.finish={t=S.clock,pos=r.pos,n=r.n,cross=r,ms=r.ms,best=c.bestLapTimeMs,old=r.old,qualifying=true}
        end
      end
    elseif S.finish.qualifying and r and (r.invalid or r.broken) and not r.committed then
      S.finish=nil;S.still=0;S.wasStill=false
    end
  end
  function Review.park(c,sim,block)
    local d=S.debrief
    if not d or not lapMode(S.kind) or S.finish or S.replay or not S.wasBox or
       not d.last or not S.pitRun or not S.pitRun.approach or not S.pitRun.stop then
      S.boxReview=nil;return
    end
    local stop=S.pitRun.stop
    if not good(c.lapCount) or stop.spent then S.boxReview=nil;return end
    for _,v in ipairs({stop.fuel,stop.tyres,stop.repair}) do
      if v.phase or v.on or v.saw or v.raw==true or v.proof or v.lost then stop.worked=true end
    end
    if block or stop.worked or S.alert or not S.speed or S.speed>=.65 or not good(c.gas) or c.gas>.02 or
       on(sim.isPaused) or c.gear==-1 or c.lapCount<d.last.n or c.lapCount>d.last.n+1 then
      if S.boxReview then stop.spent=true end
      S.boxReview=nil;return
    end
    if S.stop<1.5-1e-9 then return end
    if not S.boxReview then
      local q=d.last
      S.boxReview={t=S.clock,n=q.n,pos=q.pos,ms=q.ms,best=q.best,old=q.old,review=true,
        cross={qual=q,record=q.record,parts=q.parts,oldParts=q.refParts,trace=q.speedTrace}}
    end
  end
end

local function newLap()
  S.trace={points={},coords={},step=50,valid=true,peak=0,low=1e9}
  S.invalid=false
end
local function clear(c,sim,kind,replay)
  S={slot=sim.currentSessionIndex,kind=kind,replay=replay,open=0,clock=0,record=10,
    moved=false,lane=0,stop=0,exit=0,pit=0,grip=0,bar=0,still=0,total=0,
    recorded=0,lap=c.lapCount,prevBest=c.bestLapTimeMs,priorLap=c.previousLapTimeMs}
  newLap()
end
local function sample(c,speed,inside)
  local a=S.trace
  local t=c.lapTimeMs
  local out=read(c,'tyresOut')
  if inside or (read(c,'isLapValid')==false and lapOK(t)) or (good(out) and out>=3)
    or S.alert=='PENALTY' or S.alert=='BLACK FLAG' then S.invalid=true end
  if not a.valid or not good(t) or t<0 or not speed then a.valid=false;return end
  local pts=a.points
  local last=pts[#pts]
  if not last and t>500 then a.valid=false;return end
  if last then
    -- Some builds reset lapTimeMs just ahead of the lap counter.
    if t<a.lastTime then return end
    if t-a.lastTime>750 then a.valid=false;return end
    if t==a.lastTime then return end
  end
  a.lastTime=t; a.lastSpeed=speed
  if a.peak<speed then a.peak=speed; a.highAt=t end
  if a.low>speed then a.low=speed; a.lowAt=t end
  if last and t-last[1]<a.step then return end
  if #pts>=512 then
    for i=1,256 do pts[i]=pts[i*2-1] end
    for i=257,512 do pts[i]=nil end
    a.step=2*a.step
  end
  pts[#pts+1]={t,speed}
end
-- Draw only a complete locally observed lap. No generated control points.
local function freezeTrace(a,ms)
  if not a or not a.valid or not lapOK(ms) then return end
  local p=a.points
  local tolerance=min(750,.015*ms)
  if #p<12 or p[1][1]>tolerance or ms<a.lastTime or ms-a.lastTime>tolerance or a.peak==0 then return end
  local values={}
  if p[#p][1]~=a.lastTime then p[#p+1]={a.lastTime,a.lastSpeed} end
  p[#p+1]={a.lowAt,a.low};p[#p+1]={a.highAt,a.peak}
  table.sort(p,function(a,b) return a[1]<b[1] end)
  local function keep(pt)
    if #values==0 or pt[1]>values[#values][1] then values[#values+1]=pt end
  end
  keep(p[1])
  if #p<=128 then
    for i=2,#p do keep(p[i]) end
  else
    for i=0,62 do
      local first=2+floor(i*(#p-2)/63)
      local last=1+floor((i+1)*(#p-2)/63)
      local low,high=first,first
      for j=first+1,last do
        if p[j][2]<p[low][2] then low=j end
        if p[j][2]>=p[high][2] then high=j end
      end
      keep(p[min(low,high)]);keep(p[max(low,high)])
    end
    keep(p[#p])
  end
  return {points=values,peak=a.peak,low=a.low,ms=ms}
end
local function splitTimes(c,key,total)
  local list=read(c,key)
  if not list or not lapOK(total) then return end
  local parts,sum={},0
  for j=0,5 do
    local v=read(list,j)
    if not lapOK(v) then return end
    sum=sum+v
    if sum>total+8 then return end
    parts[j+1]=v
    if abs(sum-total)<=8 then return parts end
  end
end
local function lineEvent(c,sim,inside)
  S.last={time=S.clock,old=S.prevBest,n=c.lapCount,invalid=S.invalid or inside,
    source=S.trace,prevClock=S.prevClock,priorLap=S.priorLap,oldParts=S.bestParts}
  Review.cross(c,sim,inside)
  newLap()
  S.trace.out=inside;S.trace.startInPit=inside
end
local function timing(c,sim,inside,speed,total,kind)
  local laps=c.lapCount
  local race=kind==(ac.SessionType and ac.SessionType.Race or 3)
  local personal=on(read(c,'isRaceFinished'))
  if not S.finish and good(laps) and good(S.lap) then
    if laps==S.lap+1 then lineEvent(c,sim,inside)
    elseif laps>S.lap+1 then newLap();S.last=nil;S.debrief={rows={},lost=true}
    elseif good(S.prevClock) and good(c.lapTimeMs) and c.lapTimeMs+1000<S.prevClock then
      S.resetClock=true
    elseif S.resetClock then
      S.resetClock=nil;newLap();S.last=nil;S.debrief={rows={},lost=true}
    end
    if laps~=S.lap then S.resetClock=nil end
  end
  local cross=S.last
  local recent=cross and cross.n==laps and S.clock-cross.time<1.25
  if recent and not cross.committed then
    local ms=c.previousLapTimeMs
    local cuts=read(c,'lastLapCutsCount')
    if (good(cuts) and cuts>0) or read(c,'isLastLapValid')==false then
      cross.invalid=true;cross.trace=nil
      if cross.record then S.record=10;cross.record=false end
    end
    if not cross.ms and lapOK(ms) and
      (ms~=cross.priorLap or (good(cross.prevClock) and abs(ms-cross.prevClock)<350)) then
      cross.ms=ms
      if not cross.invalid then cross.trace=freezeTrace(cross.source,ms) end
      cross.source=nil
      if S.recorded==laps-1 then S.total=S.total+ms;S.recorded=laps end
    end
    if cross.ms then
      if not cross.parts then cross.parts=splitTimes(c,'lastSplits',cross.ms) end
      if not cross.record and not cross.invalid and
         lapOK(cross.old) and cross.ms<cross.old and c.bestLapTimeMs==cross.ms then
        S.record=0;cross.record=true
      end
    end
  end
  if not S.finish then
    if c.bestLapTimeMs~=S.prevBest or S.bestParts==nil and not S.checkedBest then
      S.bestParts=splitTimes(c,'bestLapSplits',c.bestLapTimeMs)
      S.checkedBest=true
    end
    sample(c,speed,inside)
    local fixed=race and total and good(laps) and laps>=total
    local flag=ac.FlagType and ac.FlagType.Finished and sim.raceFlagType==ac.FlagType.Finished
    local ended=race and flag and recent and good(S.lap) and laps==S.lap+1 and read(c,'isRaceFinished')==nil
    if (personal and (race or not kind or kind==0)) or fixed or ended then
      S.finish={t=S.clock,pos=Review.rank(c,sim),n=laps,cross=recent and cross or nil,
        ms=c.previousLapTimeMs,best=c.bestLapTimeMs,old=nil}
    end
  end
  if S.finish then
    local f=S.finish
    -- isRaceFinished and lapCount may arrive in adjacent physics frames.
    if not f.cross and S.clock-f.t<1.25 and good(laps) and good(S.lap) and laps==S.lap+1 then
      lineEvent(c,sim,inside); f.cross=S.last; f.n=laps; f.pos=Review.rank(c,sim)
    end
    if f.cross then
      f.ms=f.cross.ms
      f.old=not f.cross.invalid and f.cross.old or nil
      if lapOK(f.ms) and c.bestLapTimeMs==f.ms and (not lapOK(f.best) or f.ms<f.best) then f.best=f.ms end
    end
  end
  S.lap=laps; S.prevBest=c.bestLapTimeMs; S.priorLap=c.previousLapTimeMs;S.prevClock=c.lapTimeMs
end
local function pitState(c,inside,speed,dt)
  if speed and speed>=1.5 then S.moved=true end
  local box=inside and on(c.isInPit) and not S.moved
  local lane=inside and not box and not S.finish and not S.replay
  local stopped=lane and S.moved and on(c.isInPit) and speed and speed<(S.wasBox and 1.5 or .65)
  if lane and not S.wasPit then
    S.lane=0;S.stop=0;S.lastStop=nil;S.exit=0;S.wasBox=false
    S.enter=S.clock
  end
  if lane and S.wasPit then S.lane=S.lane+dt end
  if stopped then S.stop=S.wasStationary and S.stop+dt or 0
  else
    if S.stop>=.32 then S.lastStop=S.stop;S.rolled=S.clock end
    S.stop=0
  end
  if S.wasPit and not lane and not S.finish then S.exit=2 end
  S.exit=max(0,S.exit-dt)
  local held=S.stop>=.32
  if held and not S.wasBox then S.docked=S.clock;S.lastStop=nil end
  S.pit=clamp(S.pit+(lane and 1 or -1)*dt/.34,0,1)
  S.grip=clamp(S.grip+(held and dt/.44 or -dt/.34),0,1)
  S.bar=clamp(S.bar+(held and dt/.64 or -dt/.43),0,1)
  S.wasStationary=stopped;S.wasPit=lane; S.wasBox=held; S.parked=box
end
local function update(dt,c,sim,blocked)
  local total,kind=session(sim)
  local replay=on(sim.isReplayActive)
  local inside=on(c.isInPit) or on(c.isInPitlane)
  local speed=good(c.speedKmh) and abs(c.speedKmh) or nil
  local gas=good(c.gas) and c.gas or nil
  local warnName,warnColor=alert(sim,c)
  local preserve=S.replay and not replay and S.slot==sim.currentSessionIndex and S.kind==kind
  if not S.clock or S.slot~=sim.currentSessionIndex or S.kind~=kind or S.replay~=replay
      or (good(c.lapCount) and good(S.lap) and c.lapCount<S.lap) then
    clear(c,sim,kind,replay)
    if preserve then S.open=4 end
  end
  if good(dt) and dt>.75 and not on(sim.isPaused) then S.trace.valid=false;S.open=4 end
  dt=on(sim.isPaused) and 0 or clamp(dt or .016,0,.25)
  S.clock=S.clock+dt
  S.record=S.record+dt
  S.speed=speed;S.laps=total;S.alert=warnName;S.alertColor=warnColor
  if not replay then
    Review.before(c,sim,inside,blocked)
    timing(c,sim,inside,speed,total,kind)
    Review.after(c,sim,inside,blocked)
  end
  pitState(c,inside,speed,dt)
  local quiet=speed and gas and gas<=.02 and not warnName and not replay and not on(sim.isPaused)
  if S.open<3.9 then
    if not quiet or speed>=1 or (on(c.isInPitlane) and not on(c.isInPit)) or S.finish or not good(c.lapCount) or c.lapCount~=0
      or (c.gear and c.gear~=0 and c.gear~=1)
      or (good(c.lapTimeMs) and c.lapTimeMs>=3900 and (not S.parked or kind==(ac.SessionType and ac.SessionType.Race or 3))) then
      S.open=4
    else S.open=S.open+dt end
  end
  if S.finish and quiet and speed<.65 then
    S.still=S.wasStill and S.still+dt or 0;S.wasStill=true
  else S.still=0;S.wasStill=false end
end
local publishPit
local pitExtras
do
  local page,started,serial,source=nil,false,0,0
  -- Layout v2. Every slot is 4 bytes; optional flags are -1/0/1.
  -- No names, raw coordinates or player identifiers cross this page.
  local layout=[[
    volatile int32_t seq;
    int32_t magic, bytes, version, source, active;
    int32_t box, lane, tyres, fuel, repair, tyreSet, jump;
    float km0, km1, km2, km3, speed;
    int32_t laps;
    float limitKmh, ahead, rightM;
    int32_t preset;
    float planFuel;
    int32_t planTyres, planBody, planEngine, planSusp;
    float optimal0, optimal1, optimal2, optimal3;
    float susp0, susp1, susp2, susp3, engineLife;
    int32_t winStart, winEnd, simTime, mandatory;
    volatile int32_t commit;
  ]]
  local function prop(o,k) return o[k] end
  local function opt(o,k)
    if o~=nil then
      local ok,x=pcall(prop,o,k)
      if ok then return x end
    end
    return nil
  end
  local function bitOf(x)
    if x==true or x==1 or x=='true' or x=='1' then return 1 end
    if x==false or x==0 or x=='false' or x=='0' then return 0 end
    return -1
  end
  local function bounded(x,lo,hi)
    if type(x)=='number' and x>=lo and x<=hi then return x end
    return nil
  end
  local function int(x,lo,hi)
    if bounded(x,lo,hi) and x==math.floor(x) then return x end
    return nil
  end
  local function nonneg(x,limit) return bounded(x,0,limit) or -1 end
  local function countOf(x) return math.floor(nonneg(x,2147483646)) end
  local function km(w,i) return nonneg(opt(opt(w,i),'tyreVirtualKM'),10000000) end
  -- Separate car-relative distance and lateral offset in the last stretch of
  -- pit lane; never use straight-line distance as pit lane mileage. Front
  -- wheel world positions disambiguate handedness; reject bad vectors.
  local function axis(p,k) return bounded(opt(p,k),-1000000,1000000) end
  local function guidance(e,c,w)
    local target=opt(c,'pitTransform')
    local point,here,look=opt(target,'position'),opt(c,'position'),opt(c,'look')
    local px,py,pz=axis(point,'x'),axis(point,'y'),axis(point,'z')
    local x,y,z=axis(here,'x'),axis(here,'y'),axis(here,'z')
    local dx,dz=axis(look,'x'),axis(look,'z')
    if not(px and py and pz and x and y and z and dx and dz) or
       (px==0 and py==0 and pz==0) or (x==0 and y==0 and z==0) then return end
    local ax,az=px-x,pz-z
    if math.abs(py-y)>4 or ax*ax+az*az>3600 then return end
    local den=math.sqrt(dx*dx+dz*dz)
    if den<.85 or den>1.02 then return end
    dx,dz=dx/den,dz/den
    local pitLook=opt(target,'look')
    if pitLook then
      local tx,tz=axis(pitLook,'x'),axis(pitLook,'z')
      if not(tx and tz) or tx*dx+tz*dz<.66 or tx*tx+tz*tz>1.05 then return end
    end
    local ahead,off=ax*dx+az*dz,ax*dz-az*dx
    if ahead< -6 or math.abs(off)>9 then return end
    e.ahead=ahead
    local left,right=opt(opt(w,0),'position'),opt(opt(w,1),'position')
    local lx,lz,rx,rz=axis(left,'x'),axis(left,'z'),axis(right,'x'),axis(right,'z')
    if not(lx and lz and rx and rz) then return end
    if (lx-x)^2+(lz-z)^2>64 or (rx-x)^2+(rz-z)^2>64 then return end
    local cross=(rx-lx)*dz-(rz-lz)*dx
    if math.abs(cross)<.5 or math.abs(cross)>4 or math.abs((rx-lx)*dx+(rz-lz)*dz)>.65 then return end
    e.right=cross>0 and off or -off
  end
  -- Never infer a plan from pressure settings, menu visibility or a timer.
  -- Resolve only identifiable Quick Pits controls. Presets are 0-based;
  -- values[] is a Lua sequence or, on some builds, a 0-based array.
  local controls={FUEL='planFuel', COMPOUND='planTyres', REPAIR_BODY='planBody',
    REPAIR_ENGINE='planEngine',REPAIR_SUSPENSION='planSusp'}
  local function samplePlan(preset)
    local rows=ac.getPitstopSpinners()
    if not rows then return nil end
    local p,seen={},{}
    local first=opt(rows,0)~=nil and 0 or 1
    for i=first,first+47 do
      local row=opt(rows,i)
      if not row then break end
      local key=controls[opt(row,'name')]
      if key and bitOf(opt(row,'readOnly'))~=1 then
        local v=opt(row,'value')
        local values=opt(row,'values')
        if values and preset then
          local sel=opt(values,preset+(opt(values,0)~=nil and 0 or 1))
          if sel~=nil then v=sel end
        end
        local lo,hi=opt(row,'min'),opt(row,'max')
        if seen[key] or not bounded(v,-1,50000) or
           (type(lo)=='number' and v<lo) or (type(hi)=='number' and v>hi) then
          p[key]=nil
        elseif key=='planFuel' then
          p[key]=bounded(v,0,50000)
        elseif key=='planTyres' then
          -- AC Quick Pits uses -1 for keep. Don't assume 0 means keep
          -- on unfamiliar selectors whose own range doesn't contain -1.
          if int(v,-1,255) and (v==-1 or lo==-1 or (v>0 and lo==nil)) then p[key]=v>=0 end
        elseif v==0 or v==1 then
          p[key]=v==1
        end
        seen[key]=true
      end
    end
    return p
  end
  local strategy={}
  local function readPlan(e,sim,tm,session)
    local preset=int(opt(sim,'currentQuickPitPreset'),0,99)
    e.preset=preset
    local s=strategy
    if not tm or not s.at or tm<s.at or s.preset~=preset or s.session~=session then
      strategy={session=session,preset=preset};s=strategy
    end
    if not tm then return end
    if not s.at or tm-s.at>=180 then
      s.at=tm
      local ok,p=pcall(samplePlan,preset)
      local prev=s.last
      s.last=nil;s.display=nil
      if ok and p then
        s.last=p
        if prev then
          local d={}
          for _,key in pairs(controls) do if prev[key]==p[key] then d[key]=p[key] end end
          s.display=d
        end
      end
    end
    if s.display then for key,v in pairs(s.display) do e[key]=v end end
  end
  -- Optional, documented read-only API. Restricted scripts may not open
  -- the AC graphics page. No retries or alternate path on permission error.
  local graphics,requested=nil,false
  local static,requestedWindow=nil,false
  -- This fallback only runs when CSP lacks absolute start/end times.
  -- It does not read the names, address, car skin or any other strings.
  local function openWindow()
    return ac.readMemoryMappedFile('acpmf_static',[[
      uint8_t ignored0[596];
      int32_t timed;
      uint8_t ignored1[76];
      int32_t first, last;
    ]],false)
  end
  local function window(e)
    if not requestedWindow then
      requestedWindow=true
      local ok,r=pcall(openWindow)
      if ok then static=r end
    end
    if static then
      local first,last,timed=tonumber(static.first),tonumber(static.last),tonumber(static.timed)
      if int(first,1,100000) and int(last,first,100000) and (timed==0 or timed==1) then
        e.pitWindowStart=first;e.pitWindowEnd=last;e.timedRace=timed==1
      end
    end
  end
  local function openGraphics()
    return ac.readMemoryMappedFile('acpmf_graphics',[[
      volatile int32_t packetId;
      int32_t status, session;
      uint8_t ignored0[120];
      int32_t laps;
      uint8_t ignored1[148];
      int32_t counted;
    ]],false)
  end
  local function counted(c)
    local v=bitOf(opt(c,'mandatoryPitDone'))
    if v>=0 then return v==1 end
    if not requested then
      requested=true
      local ok,r=pcall(openGraphics)
      if ok then graphics=r end
    end
    if graphics then
      local packet=tonumber(graphics.packetId)
      local valid=graphics.status==2 and graphics.session==2 and graphics.laps==opt(c,'lapCount')
      local k=tonumber(graphics.counted)
      if valid and (k==0 or k==1) and packet==tonumber(graphics.packetId) then return k==1 end
    end
  end
  function pitExtras(c,sim)
    local e={optimal={},suspension={}}
    if not c or not sim or bitOf(opt(sim,'isReplayActive'))==1 or
       bitOf(opt(c,'isActive'))==0 or bitOf(opt(c,'isRemote'))==1 or
       bitOf(opt(c,'justJumped'))==1 or bitOf(opt(sim,'isPaused'))==1 then
      strategy={};return e
    end
    local w=opt(c,'wheels')
    local physics=bitOf(opt(c,'physicsAvailable'))~=0
    e.limit=bounded(opt(sim,'pitsSpeedLimit'),5,300)
    if physics then
      e.engineLife=bounded(opt(c,'engineLifeLeft'),0,10000)
      local all=opt(c,'suspensionDamage')
      for j=0,3 do
        local wheel=opt(w,j)
        e.optimal[j]=bounded(opt(wheel,'tyreOptimumTemperature'),10,200)
        e.suspension[j]=bounded(opt(wheel,'suspensionDamage'),0,3000) or bounded(opt(all,j),0,3000)
      end
    end
    local tm=bounded(opt(sim,'time'),0,2147483646)
    local a=bounded(opt(sim,'pitWindowStartTime'),0,2147483646)
    local b=bounded(opt(sim,'pitWindowEndTime'),1,2147483646)
    if a and b and a<b and tm then
      e.winStart=a;e.winEnd=b;e.simTime=tm
    elseif opt(sim,'raceSessionType')==((ac.SessionType and ac.SessionType.Race) or 3) then
      pcall(window,e)
    end
    if e.winStart or e.pitWindowStart then
      local ok,done=pcall(counted,c)
      if ok then e.mandatoryDone=done end
    end
    local inPit=bitOf(opt(c,'isInPitlane'))==1 or bitOf(opt(c,'isInPit'))==1
    if inPit and physics then guidance(e,c,w) end
    if inPit or bitOf(opt(c,'isRequestingPitStop'))==1 then
      readPlan(e,sim,tm,opt(sim,'currentSessionIndex'))
    else
      strategy={}
    end
    return e
  end
  local function openPage()
    started=true
    local p=ac.writeMemoryMappedFile('AcTools.CSP.Limited.MERIDIAN.APEX.P5.Pit.2',layout,false)
    if not p then return end
    local old=countOf(tonumber(p.source))
    source=(old>0 and old<2147483646) and old+1 or 1
    page=p
  end
  local function send(c,sim,tyreSetSerial,jumpSerial,invalidate,e)
    if not started then openPage() end
    if not page then return end
    local v=page
    serial=(serial>=2147483646) and 2 or serial+2
    v.seq=serial-1
    v.commit=0
    v.magic=0x4135504D
    v.bytes=168
    v.version=2
    v.source=source
    v.active=0
    if c and sim and not invalidate and bitOf(opt(c,'isActive'))~=0
      and bitOf(opt(sim,'isReplayActive'))~=1 and bitOf(opt(sim,'isPaused'))~=1
      and bitOf(opt(c,'justJumped'))~=1 and bitOf(opt(c,'isRemote'))~=1 then
      v.box=bitOf(opt(c,'isInPit'))
      v.lane=bitOf(opt(c,'isInPitlane'))
      v.tyres=bitOf(opt(c,'isChangingTyres'))
      v.fuel=bitOf(opt(c,'isRefueling'))
      v.repair=bitOf(opt(c,'isRepairing'))
      v.tyreSet=countOf(tyreSetSerial)
      v.jump=countOf(jumpSerial)
      local w=opt(c,'wheels')
      v.km0=km(w,0)
      v.km1=km(w,1)
      v.km2=km(w,2)
      v.km3=km(w,3)
      v.speed=nonneg(opt(c,'speedKmh'),3000)
      v.laps=countOf(opt(c,'lapCount'))
      e=e or pitExtras(c,sim)
      v.limitKmh=e.limit or -1
      v.ahead=e.ahead or -9999
      v.rightM=e.right or -9999
      v.preset=e.preset or -1
      v.planFuel=e.planFuel or -1
      v.planTyres=bitOf(e.planTyres)
      v.planBody=bitOf(e.planBody)
      v.planEngine=bitOf(e.planEngine)
      v.planSusp=bitOf(e.planSusp)
      local o,s=e.optimal or {},e.suspension or {}
      v.optimal0=o[0] or -1
      v.optimal1=o[1] or -1
      v.optimal2=o[2] or -1
      v.optimal3=o[3] or -1
      v.susp0=s[0] or -1
      v.susp1=s[1] or -1
      v.susp2=s[2] or -1
      v.susp3=s[3] or -1
      v.engineLife=e.engineLife or -1
      v.winStart=countOf(e.winStart)
      v.winEnd=countOf(e.winEnd)
      v.simTime=countOf(e.simTime)
      v.mandatory=bitOf(e.mandatoryDone)
      if v.box>=0 and v.lane>=0 and v.speed>=0 then v.active=1 end
    end
    v.commit=serial
    v.seq=serial
  end
  function publishPit(c,sim,tyreSetSerial,jumpSerial,invalidate,e)
    if started and not page then return end
    if not pcall(send,c,sim,tyreSetSerial,jumpSerial,invalidate,e) then
      page=nil
      started=true
    end
  end
end

local function flagField(o,key)
  local x=read(o,key)
  if x==true or x==1 or x=='true' or x=='1' then return true end
  if x==false or x==0 or x=='false' or x=='0' then return false end
  return nil
end
local function field(o,k,lo,hi)
  if o==nil then return nil end
  local v=read(o,k)
  if good(v) and v>=lo and v<=hi then return v end
end
-- P5. The lane, a stable stop and actual work are separate observations.
-- A pit-menu spinner is never accepted as a work flag.
local function liveExtras(c,sim)
  local ok,e=pcall(pitExtras,c,sim)
  if ok and type(e)=='table' then return e end
  return {}
end
local function bit(mask,n) return mask and floor(mask/2^n)%2==1 end
local function hasWheel(mask,j) return bit(mask,floor(j/2)) end
local function snapshot(c)
  local wheels=read(c,'wheels')
  local damage=read(c,'damage')
  local e=S.extra or {}
  local s={cmp=field(c,'compoundIndex',0,255),fuel=field(c,'fuel',0,50000),engine=field(e,'engineLife',0,1e6)}
  local maxFuel=field(c,'maxFuel',.01,50000)
  if s.fuel and maxFuel and s.fuel>maxFuel+.05 then s.fuel=nil end
  s.zero=true;s.psi=true
  for j=0,3 do
    local w=read(wheels,j)
    s[j]={km=field(w,'tyreVirtualKM',0,1e7),wear=field(w,'tyreWear',0,1),
      pressure=field(w,'tyrePressure',5,90),temp=field(w,'tyreCoreTemperature',-25,200),
      sus=field(e.suspension,j,0,3000),damage=field(damage,j,0,3000)}
    if read(w,"tyrePressure")~=0 then s.zero=false end
    if not s[j].pressure then s.psi=false end
  end
  return s
end
local function remember(v,c,serial,t)
  v.prev=v.saved;v.prevAt=v.savedAt
  v.saved=snapshot(c);v.serial=serial;v.savedAt=t
  v.flags={tyres=flagField(c,'isChangingTyres'),fuel=flagField(c,'isRefueling'),repair=flagField(c,'isRepairing')}
end
local function freeze(v)
  local a,b=v.prev,v.saved
  if not a or v.savedAt-v.prevAt>.50 then
    b.engine=nil
    for j=0,3 do b[j].sus=nil end
    return
  end
  if a.fuel and b.fuel and a.fuel-b.fuel>.15 then b.fuel=nil end
  if not a.engine or not b.engine or a.engine-b.engine>=.5 then b.engine=nil end
  if a.cmp~=b.cmp then b.cmp=nil end
  for j=0,3 do
    local p,q=a[j],b[j]
    if p.damage and q.damage and q.damage-p.damage>.40 then q.damage=nil end
    if not p.sus or not q.sus or q.sus-p.sus>=.01 then q.sus=nil end
    if p.km and q.km and p.km<.1 and q.km-p.km>.25 then q.km=nil end
    if p.wear and q.wear and q.wear-p.wear>.005 then q.wear=nil end
  end
end
local function tyreEvidence(b,e,allowWear,job,t,arrival)
  local changed=b.cmp and e.cmp and b.cmp~=e.cmp
  local anyKM=false
  for j=0,3 do
    if (b[j].km or 0)>.01 or (e[j].km or 0)>.01 then anyKM=true end
  end
  local bits=0
  if not anyKM and (not allowWear or not b.cmp or not e.cmp) then return changed and 'compound' or nil,0 end
  for j=0,3 do
    local a,z=b[j],e[j]
    local fresh,stable
    if anyKM then
      if a.km and z.km and a.km>=.1 then
        fresh=z.km<=min(.1,a.km*.25)
        stable=abs(z.km-a.km)<=.02+1e-6
      end
    elseif a.wear and z.wear and a.temp and z.temp and a.pressure and z.pressure then
      local wear,dt,dp=a.wear-z.wear,a.temp-z.temp,a.pressure-z.pressure
      local key='unchanged'..j
      if wear<.0035 then job[key]=t end
      fresh=wear>=.0075 and z.wear<=.02 and abs(dt)>=4 and abs(dp)>=.3-1e-6 and dt*dp>0
      if fresh and (job['burst'..j] or t-(job[key] or arrival)<=.45) then job['burst'..j]=true
      else job['burst'..j]=nil;fresh=false end
      stable=abs(wear)<=.0015 and abs(dt)<3 and abs(dp)<.25
    end
    if fresh then bits=bits+2^j
    elseif not stable then return changed and 'compound' or nil,0 end
  end
  local mask=bits==3 and 1 or bits==12 and 2 or bits==15 and 3 or 0
  if mask>0 then return (anyKM and 'km' or 'set')..mask,mask end
  return changed and 'compound' or nil,0
end
local function repairDelta(b,e)
  -- Damage 0..3: nose, tail, left and right. Suspension is wheel-local.
  local mask,peak,bodyOK=0,0,true
  for j=0,3 do
    local x,y=b[j].damage,e[j].damage
    if x and y and y>x+.05 then return nil,0 end
    if not x or not y then bodyOK=false
    elseif x-y>=.50 then mask=mask+2^j;peak=max(peak,x-y) end
  end
  if not bodyOK then mask=0;peak=0 end
  local susOK=true
  for j=0,3 do
    local x,y=b[j].sus,e[j].sus
    if not x or not y or y>x+.001 then susOK=false end
  end
  for j=0,3 do
    local x,y=b[j].sus,e[j].sus
    if susOK and x-y>=.01-1e-6 then mask=mask+2^(j+4);peak=max(peak,(x-y)*50) end
  end
  if e.engine and b.engine and e.engine-b.engine>=.50 then
    mask=mask+256;peak=max(peak,e.engine-b.engine)
  end
  return mask>0 and peak or nil,mask
end
local function setPhase(row,name,t)
  if row.phase~=name then
    if name=='active' then row.start=t elseif name==nil then row.start=nil end
    row.at=t;row.phase=name
  end
end
local function showMask(row,m,t)
  if bit(m,0) and not bit(row.mask,0) then row.frontAt=t end
  if bit(m,1) and not bit(row.mask,1) then row.rearAt=t end
  row.mask=m
end
local function work(row,t,flag,proof,amount,tyres,mask)
  if row.phase=='done' then
    if flag then row.duration=nil end
    -- Two axles can update in different frames on legacy CSP. A stable additional
    -- axle can extend a confirmed set but never erase an earlier observation.
    if tyres and (flag==false or (flag==nil and not row.direct)) and mask and mask>0 and row.mask~=mask and (row.mask==0 or mask==3) then
      if row.nextMask~=mask then row.nextMask=mask;row.nextAt=t
      elseif t-row.nextAt>=.16 then
        showMask(row,mask,t)
        if t-row.at>1.15 then row.at=t end
      end
    else row.nextMask=nil end
    return
  end
  if flag~=nil or row.raw~=nil then row.direct=true end
  if row.raw~=flag then
    if row.raw==false and flag then
      if row.saw then row.broken=true else row.first=t end
    elseif flag==nil then row.first=nil;row.lost=true end
    row.raw=flag;row.since=t
  end
  if flag==nil then row.on=false
  elseif flag and t-row.since>=.07 then row.on=true;row.saw=true
  elseif not flag and t-row.since>=.16 then row.on=false end
  if row.proof~=proof then
    row.proof=proof;row.proofAt=t;row.base=nil;row.moved=t
  end
  if amount and (not row.base or amount>row.base+.02) then
    row.moved=t;row.base=amount
  end
  local sustained=proof and t-row.proofAt>=.16
  local nextPhase=nil
  showMask(row,sustained and mask or 0,t)
  if row.on and not row.lost then nextPhase='active'
  elseif row.direct and (flag==nil or flag or t-row.since<.16 or row.lost) then
    nextPhase=nil
  elseif sustained then
    if tyres or row.saw or t-row.moved>=.50 then nextPhase='done'
    elseif not row.direct then nextPhase='active' end
  end
  if S.wasBox then
    setPhase(row,nextPhase,t)
    if nextPhase=='done' and row.saw and not row.broken and row.first and flag==false and row.since>row.first then
      row.duration=row.since-row.first
    end
  end
end
local function leaveBox(visit,c)
  local q=visit and visit.stop
  if not q or not S.lastStop or not S.speed or S.speed<1.5 or S.alert then return end
  local r={at=S.clock,stop=S.lastStop,lap=c.lapCount,litres=q.fuel.phase=='done' and q.fuel.value or nil,starts={}}
  for _,name in ipairs({'tyres','fuel','repair'}) do
    if q[name].phase=='done' then
      r[name]=q[name].duration or true
      if q[name].first then r.starts[name]=max(0,q[name].first-(S.rolled or S.clock)+S.lastStop) end
    end
  end
  r.mask=r.tyres and q.tyres.mask or 0
  if r.tyres or r.fuel or r.repair then
    S.report=r;S.history=r
    if r.mask>0 then
      r.warmBase={}
      for j=0,3 do
        if hasWheel(r.mask,j) then
          r.warmBase[j]=q.last and q.last[j].temp or nil
        end
      end
      S.warm=r
    end
  end
end
local function resetService() S.pitRun=nil;S.service=nil end
local function service(c,sim,blocked,setSerial)
  S.service=nil
  if blocked or S.replay or on(sim.isPaused) or S.finish or c.gear==-1 or not S.speed or flagField(c,'physicsAvailable')==false or flagField(c,'isRemote') or flagField(c,'isActive')==false then
    resetService();return
  end
  local pit,box=flagField(c,'isInPitlane'),flagField(c,'isInPit')
  if pit==nil or box==nil then resetService();return end
  local speed,t=S.speed,S.clock
  if not pit and not box then
    if S.pitRun and S.pitRun.visited then leaveBox(S.pitRun,c);S.pitRun=nil end
    if not S.pitRun then S.pitRun={} end
    S.pitRun.armed=speed>12
    return
  end
  local visit=S.pitRun
  if not visit or not visit.armed then return end
  if not visit.visited then S.report=nil;S.warm=nil end
  visit.visited=true
  if speed>=1.5 and pit and not box then
    if visit.stop then leaveBox(visit,c);resetService();return end
    visit.approach=true
    remember(visit,c,setSerial,t)
    return
  end
  if not visit.approach or not visit.saved then return end
  if not box or speed>=1.5 then
    if visit.stop then leaveBox(visit,c);resetService();return end
    if box and speed>=1.5 then remember(visit,c,setSerial,t) end
    return
  end
  if not visit.stop then
    if speed>=.65 then return end
    if t-visit.savedAt>2 then resetService();return end
    freeze(visit)
    local function row(name) return {raw=visit.flags[name],since=t} end
    visit.stop={tyres=row('tyres'),fuel=row('fuel'),repair=row('repair')}
  end
  local a=visit.stop
  local b,e=visit.saved,snapshot(c)
  a.last=e
  if b.psi and e.zero then resetService();return end
  local tyreFlag=flagField(c,'isChangingTyres')
  local fuelFlag=flagField(c,'isRefueling')
  local repairFlag=flagField(c,'isRepairing')
  local event=setSerial and visit.serial and setSerial~=visit.serial
  local proof,mask=tyreEvidence(b,e,tyreFlag==nil and not a.tyres.direct and event,a.tyres,t,visit.savedAt)
  local litres=b.fuel and e.fuel and e.fuel-b.fuel or nil
  local repaired,regions=repairDelta(b,e)
  if litres and litres<.2-1e-6 then litres=nil end
  work(a.tyres,t,tyreFlag,proof and proof..tostring(e.cmp),nil,true,mask)
  work(a.fuel,t,fuelFlag,litres and litres>=.20-1e-5 or nil,litres,false)
  work(a.repair,t,repairFlag,repaired and 'part'..regions or nil,repaired,false,regions)
  a.fuel.value=litres
  if S.wasBox and not S.alert and not on(sim.isPaused) then S.service=a end
end
-- Laps are eligible only after observing a full start-to-finish pair.
local function rangeUpdate(c,sim,blocked)
  local n,f,ms=c.lapCount,c.fuel,c.lapTimeMs
  local inside=S.wasPit or S.parked
  S.range=nil;S.short=nil
  if blocked or S.replay or S.finish or on(sim.isPaused) or not good(n) or not good(ms) or
    not good(f) or f<0 or f>(field(c,'maxFuel',.1,5000) or 5000)+.05 or read(sim,'fuelConsumptionRate')==0 then
    S.fLap=nil;return
  end
  local pos=field(c,'splinePosition',0,1)
  local bad=inside or c.gear==-1 or read(c,'isLapValid')==false or (read(c,'tyresOut') or 0)>=3 or
    (read(c,'penaltyTime') or 0)>0 or S.alert=='PENALTY' or S.alert=='BLACK FLAG'
  local prev=S.fLap
  if not prev or n~=prev.n then
    if prev and n==prev.n+1 and not bad and ms<=500 and prev.ms>=5000 and pos then S.fLine=pos end
    if prev and n==prev.n+1 and not bad and not prev.bad and prev.running and prev.samples>=12
      and prev.ms>=5000 and ms<=500
      and read(c,'isLastLapValid')~=false and (read(c,'lastLapCutsCount') or 0)==0
      and lapOK(c.previousLapTimeMs) and c.previousLapTimeMs>=prev.ms
      and c.previousLapTimeMs-prev.ms<=min(650,c.previousLapTimeMs*.03) and prev.start<=min(500,c.previousLapTimeMs*.03)
      and f<=prev.last+.01 and prev.last-f<=.3 then
      local value=prev.first-f
      if value>.05 and value<5000 then
        local arr=S.uses or {};S.uses=arr
        if #arr>=5 then table.remove(arr,1) end
        arr[#arr+1]=value
        local sum=0;for j=1,#arr do sum=sum+arr[j] end
        if #arr>=2 then S.perLap=sum/#arr end
      end
    end
    S.fLap={n=n,first=f,last=f,ms=ms,start=ms,samples=1,bad=bad or ms>500}
  else
    if bad or prev.last+.02<f or prev.last-f>.30 or ms<prev.ms or ms>prev.ms+650 then prev.bad=true end
    if S.speed and S.speed>20 then prev.running=true end
    if ms>prev.ms then prev.samples=prev.samples+1 end
    prev.last=min(f,prev.last);prev.ms=ms
  end
  if S.perLap and S.perLap>.05 then
    S.range=f/S.perLap
    local race=S.kind==(ac.SessionType and ac.SessionType.Race or 3)
    if race and S.laps and n<S.laps and pos and S.fLine and not inside then
      local fraction=(pos-S.fLine+1)%1
      if ms<1000 and fraction>.8 then fraction=0 end
      local need=(S.laps-n-fraction)*S.perLap-f
      if need>.2 then S.short=need end
    end
  end
end
local function strategy(e,c,sim,dt,block)
  local t=S.clock
  S.limit=nil;S.delta=nil;S.window=nil
  if block or on(sim.isPaused) or S.replay or S.finish or not S.speed or c.gear==-1 or flagField(c,'isActive')==false or flagField(c,'isRemote') then
    S.page=nil;S.previous=nil;S.plan=nil;S.goal=nil;S.proxy=nil
    S.seenDone=nil
    if block or S.replay or S.finish then S.report=nil;S.warm=nil end
    return
  end
  local hold=S.pitRun and S.pitRun.approach and not S.wasBox and not S.lastStop and not S.pitRun.stop
  local race=S.kind==(ac.SessionType and ac.SessionType.Race or 3)
  if race and not S.alert then
    local state=nil
    local live=e.winStart and e.winEnd and e.simTime and e.winStart>=0 and e.winEnd>e.winStart and e.simTime>=0
    local defined=e.pitWindowStart and e.pitWindowEnd and e.pitWindowStart>0 and e.pitWindowStart<=e.pitWindowEnd
      and (e.timedRace or (e.timedRace==false and S.laps and e.pitWindowEnd<=S.laps))
    if (live or defined) and e.mandatoryDone==true then
      S.seenDone=S.seenDone or t
      if t-S.seenDone>=.16 then state='PIT VALID' end
    else
      S.seenDone=nil
      if live and e.simTime>=e.winStart and e.simTime<e.winEnd then
        local remaining=e.winEnd-e.simTime
        state=remaining<=min(60000,(e.winEnd-e.winStart)*.25) and 'WINDOW CLOSING' or 'PIT WINDOW'
      elseif not live and defined and e.timedRace==false and good(c.lapCount) then
        local lap=c.lapCount+1
        if lap>=e.pitWindowStart and lap<=e.pitWindowEnd then
          state=lap==e.pitWindowEnd and 'WINDOW CLOSING' or 'PIT WINDOW'
        end
      end
    end
    if state~=S.winMode then S.winMode=state;S.winAt=t end
    if state and (state~='PIT WINDOW' or t-S.winAt<4 or S.wasPit) then S.window=state end
  else S.seenDone=nil end
  local page=nil
  if S.wasPit then
    local limit=field(e,'limit',5,500)
    if limit~=S.limValue then S.limValue=limit;S.limAt=t end
    if limit and t-S.limAt>=.10 then S.limit=limit;S.delta=S.speed-limit end
    local ahead,right=field(e,'ahead',-5,20),field(e,'right',-10,10)
    if hold and ahead and ahead>0 then S.approached=true end
    local valid=hold and ahead and (ahead>=0 or S.approached) and S.speed>=.65 and S.speed<=82
    if valid and S.goal and abs(ahead-S.goal.y)>3+55*dt then valid=false end
    if valid and S.goal and right and S.goal.x and abs(right-S.goal.x)>2+35*dt then right=nil end
    if not valid and S.page=='BOX' and S.goal and not S.wasBox and S.wasStationary then
      page='BOX'
    elseif valid then
      if not S.goal then S.goal={at=t,x=right,y=ahead} end
      local q=S.goal
      q.x=q.x and right and q.x+(right-q.x)*min(1,dt*25) or right
      q.y=ahead
      if t-q.at>=.06 then page='BOX' end
    else S.goal=nil end
    if e.planFuel and e.planFuel>(field(c,'maxFuel',.1,5000) or 5000) then e.planFuel=nil end
    if hold and not page and (not e.preset or good(e.preset) and e.preset>=0 and e.preset<=98 and e.preset==floor(e.preset)) and
      (e.planFuel~=nil or e.planTyres~=nil or e.planBody~=nil or e.planSusp~=nil or e.planEngine~=nil) then
      local sig=table.concat({tostring(e.preset),tostring(e.planFuel),tostring(e.planTyres),tostring(e.planBody),tostring(e.planSusp),tostring(e.planEngine)},'|')
      if sig~=S.planSig then S.planSig=sig;S.planAt=t end
      if t-S.planAt>=.25 and not (S.page=='BOX' or S.passedBox) then
        S.plan=e;page='PLAN'
      end
    else S.planSig=nil end
    if S.report and S.lastStop and t-S.report.at<8 and not S.wasBox then page='REPORT' end
  else
    S.limValue=nil;S.planSig=nil;S.goal=nil;S.passedBox=nil;S.approached=nil
    if S.report and S.exit>0 and t-S.report.at<2.7 then page='REPORT' end
  end
  if page=='BOX' then S.passedBox=true end
  if S.wasBox or S.alert or S.parked then page=nil end
  if S.warm and S.wasPit then S.warm.lap=c.lapCount end
  if S.warm and not S.wasPit then
    local w=S.warm
    w.depart=w.depart or t
    if c.lapCount~=w.lap or t-w.at>90 or S.parked then S.warm=nil end
  end
  if S.alert then S.page=nil;S.previous=nil;S.proxy=nil;return end
  if page~=S.page then
    S.previous=S.page
    S.page=page;S.switched=t
  end
  if page=='PLAN' then S.cachePlan=S.plan
  elseif page=='BOX' then S.cacheBox=S.goal
  elseif page=='REPORT' then S.cacheReport=S.report end
end

local relay={}
do
  local function setChanged() relay.set=((relay.set or 0)+1)%2147483646 end
  local function jumped() relay.jumped=true end
  local ok,token=pcall(function() return ac.onTyresSetChange(0,setChanged) end)
  if ok then relay.set=0;relay.setHandle=token end
  ok,token=pcall(function() return ac.onCarJumped(0,jumped) end)
  if ok then relay.jumpHandle=token end
  ok,token=pcall(function() return ac.onSessionStart(jumped) end)
  if ok then relay.startHandle=token end
  if relay.jumpHandle or relay.startHandle then relay.serial=0 end
end
local function relocated(c,dt)
  local p=read(c,'position')
  local x,y,z=field(p,'x',-1e7,1e7),field(p,'y',-1e7,1e7),field(p,'z',-1e7,1e7)
  local v=field(c,'speedKmh',0,3000)
  local discontinuity=false
  if x and y and z and relay.x and relay.y and relay.z then
    local d2=(x-relay.x)^2+(y-relay.y)^2+(z-relay.z)^2
    local limit=5+max(v or 0,relay.speed or 0)*(max(0,dt)+.10)/3.6*1.6
    discontinuity=d2>limit*limit
  end
  if relay.x and relay.y and relay.z and not (x and y and z) then discontinuity=true end
  relay.x=x;relay.y=y;relay.z=z;relay.speed=v
  return discontinuity
end
local function tick(dt,c,sim)
  if not c or not sim then
    S={};relay.x=nil;relay.shown=nil
    publishPit(nil,nil,relay.set,relay.serial,true);return
  end
  local paused=on(sim.isPaused)
  local badDt=not good(dt) or dt<0 or dt>.60
  local moved=relocated(c,good(dt) and dt or 0)
  local jump=relay.jumped or on(read(c,'justJumped')) or moved
  relay.jumped=false
  if jump then
    relay.serial=((relay.serial or 0)+1)%2147483646
    relay.shown=nil
    S={}
  end
  local block=jump or (badDt and not paused)
  local e=liveExtras(c,sim)
  publishPit(c,sim,relay.set,relay.serial,block,e)
  if not good(dt) or dt<0 then dt=0 end
  update(dt,c,sim,block)
  -- Opening starts only on a visible, stationary first connection.
  if not relay.shown and S.open<3.9 then S.open=0 end
  S.extra=e
  service(c,sim,block,relay.set)
  rangeUpdate(c,sim,block)
  strategy(e,c,sim,dt,block)
  Review.park(c,sim,block)
end
function script.update(dt)
  relay.ticker=true
  tick(dt,ac.getCar(0),ac.getSim())
end

local function shade(a,b,k)
  return rgbm(mix(a.r,b.r,k),mix(a.g,b.g,k),mix(a.b,b.b,k),1)
end
local function effect(job)
  local row=S.service and S.service[job]
  if not (row and row.phase) then return end
  local done=row.phase=='done'
  local age=S.clock-row.at
  local elapsed=S.clock-(row.start or row.at)
  local alpha=smooth(elapsed,0,.29)*(done and (1-smooth(age,1.28,1.72)) or 1)
  if alpha<.001 then return end
  local lock=done and (row.start and ease(age,0,.21) or 1) or 0
  return {k=alpha,t=elapsed,lock=lock,col=shade(signal,cool,lock),amount=row.value}
end
local wheelPositions={'FL','FR','RL','RR'}
local pitTags={
["BOX"]={3,3,117},
["PIT BOX"]={125,3,218},
["PIT PLAN"]={348,3,256},
["PIT REPORT"]={609,3,322},
["WARM UP"]={936,3,255},
["RANGE"]={1196,3,194},
["TYRES"]={1395,3,184},
["FUEL"]={1584,3,147},
["REPAIR"]={1736,3,203},
["CHANGE"]={3,74,230},
["FRONT"]={238,74,187},
["REAR"]={430,74,153},
["COMPOUND"]={588,74,306},
["FITTED"]={899,74,199},
["PLAN"]={1103,74,155},
["PRESET"]={1263,74,218},
["LAPS"]={1486,74,151},
["BODY"]={1642,74,151},
["ENGINE"]={1798,74,209},
["SUSP"]={3,145,150},
["OFFSET"]={158,145,216},
["LEFT"]={379,145,144},
["RIGHT"]={528,145,169},
["AHEAD"]={702,145,193},
["PAST"]={900,145,145},
["ADD"]={1050,145,119},
["HOLD"]={1174,145,152},
["ALL"]={1331,145,113},
["KEEP"]={1449,145,149},
["REPLACE"]={1603,145,257},
["YES"]={1865,145,113},
["NO"]={3,216,83},
["M"]={91,216,49},
["L"]={145,216,41},
["KM/H"]={191,216,151},
["S"]={347,216,43},
["LAST STOP"]={395,216,300},
["PIT WINDOW"]={700,216,338},
["PIT VALID"]={1043,216,265},
["WINDOW CLOSING"]={1313,216,485},
["EST"]={1803,216,111},
["PIT LIMITER"]={3,287,324},
["LIMIT"]={332,287,152},
["REFUEL"]={489,287,219},
["NO DATA"]={713,287,235},
["EST LAPS"]={953,287,269},
["PIT STOP"]={1227,287,247},
["PIT LANE"]={1479,287,255},
["PIT EXIT"]={1739,287,231},
["SET"]={3,358,112},
["WARM"]={120,358,169},
["SHORT"]={294,358,187},
["P"]={486,358,43},
["EST RANGE"]={534,358,311},
["PLANNED"]={850,358,265},
["NEAR"]={1120,358,156},
["PIT"]={1281,358,94},
["OBSERVED"]={1380,358,293},
["TIRES"]={1678,358,165},
["SUSPENSION"]={3,429,353},
["LEFT SIDE"]={361,429,282},
["RIGHT SIDE"]={648,429,307},
["FRONT FITTED"]={960,429,392},
["REAR FITTED"]={1357,429,358},
["FRONT AXLE"]={3,500,345},
["REAR AXLE"]={353,500,310},
["CHANGED"]={668,500,266},
["PIT WORK"]={939,500,267},
["PIT SERVICE"]={1211,500,338},
["BOX OFFSET"]={1554,500,339},
["DISTANCE"]={3,571,275},
["AXLE"]={283,571,151},
["NEW"]={439,571,132},
["OK"]={576,571,81},
["PIT OPEN"]={662,571,254},
["FUEL EST"]={921,571,265},
["LAP"]={1191,571,116},
["IN PIT"]={1312,571,165},
["COLD"]={1482,571,150},
["HOT"]={1637,571,116},
["POSITION"]={1758,571,259},
["FRONT SET"]={3,642,306},
["REAR SET"]={314,642,271},
["FUEL LEFT"]={590,642,298},
["SHIFT"]={893,642,165},
["STOP"]={1063,642,146},
["PIT TIME"]={1214,642,237},
["TARGET"]={1456,642,218},
["FRONT ONLY"]={1679,642,344},
["REAR ONLY"]={3,713,310},
["SET CHANGED"]={318,713,385},
["BOTH"]={708,713,152},
["ENGINE + BODY"]={865,713,410},
["BODY + SUSP"]={1280,713,351},
["ENG + SUSP"]={1636,713,318},
["SUSP + ENG"]={3,784,318},
["MULTI"]={326,784,168},
["FRONT + REAR"]={499,784,390},
["FUEL SHORT"]={894,784,341},
["PRESSURE"]={1240,784,293},
["FR"]={1538,784,77},
["FL"]={1620,784,75},
["RR"]={1700,784,80},
["RL"]={1785,784,78},
["WHEEL"]={3,855,200},
["SET CHANGE"]={208,855,348},
["PIT DUE"]={561,855,217},
["STRATEGY"]={783,855,287},
["NEED"]={1075,855,153},
["MANDATORY STOP VALID"]={1233,855,657},
["F"]={1895,855,41},
["R"]={1941,855,44},
["CENTER"]={3,926,223},
["SEEN"]={231,926,152},
["SEC"]={388,926,114},
["APPROACH"]={507,926,299},
["PAST BOX"]={811,926,268},
["SKIP"]={1084,926,132},
["WINDOW OPEN"]={1221,926,397},
["PIT WINDOW OPEN"]={3,997,498},
["PIT WINDOW CLOSING"]={506,997,585},
["PIT WINDOW VALID"]={1096,997,508},
["WINDOW VALID"]={1609,997,407},
["MANDATORY"]={3,1068,334},
["PIT COMPLETE"]={342,1068,396},
["PIT RECORDED"]={743,1068,396},
["SERVICE"]={1144,1068,237},
["CHASSIS"]={1386,1068,239},
["SPEED"]={1630,1068,184},
["TO BOX"]={1819,1068,200},
["LIMIT ON"]={3,1139,242},
["LIMIT OFF"]={250,1139,270},
["EST L"]={525,1139,159},
["NEW SET"]={689,1139,251},
["CAR"]={945,1139,117},
["SERVICE TIME"]={1067,1139,379},
["GEARBOX"]={1451,1139,263},
["LEVEL"]={1719,1139,182},
["ALL FITTED"]={3,1210,318},
["LAT"]={326,1210,111},
["REPAIRING"]={442,1210,296},
["°C"]={743,1210,67},
}
local reviewTags={
["POSITION HISTORY"]={3,1491,502},
["RACE PACE"]={510,1491,308},
["START"]={823,1491,181},
["FINISH"]={1009,1491,187},
["NET CHANGE"]={1201,1491,352},
["BEST LAP"]={1558,1491,270},
["AVERAGE"]={3,1562,260},
["STD DEV"]={268,1562,235},
["DELTA TO BEST"]={508,1562,415},
["QUALIFYING"]={928,1562,330},
["LAP REVIEW"]={1263,1562,341},
["THEORETICAL"]={1609,1562,381},
["POTENTIAL"]={3,1633,311},
["PREV BEST"]={319,1633,305},
["AT THE LINE"]={629,1633,335},
["LAP"]={969,1633,116},
["S1"]={1090,1633,65},
["S2"]={1160,1633,75},
["S3"]={1240,1633,74},
["S4"]={1319,1633,77},
["S5"]={1401,1633,74},
["S6"]={1480,1633,74},
["VS BEST"]={1559,1633,232},
["REFERENCE"]={3,1704,329},
["SPLIT DELTA"]={337,1704,347},
["SECTOR TIMES"]={689,1704,396},
["S"]={1090,1704,43},
["PIT"]={1138,1704,94},
["LAPS"]={1237,1704,151},
["LAP TIME"]={1393,1704,258},
["SESSION BEST"]={3,1775,395},
["OBS. CHANGE"]={403,1775,369},
["CLEAN LAPS"]={777,1775,347},
["GRID"]={1129,1775,134},
["LAP TOTAL"]={1268,1775,302},
["POSITION"]={1575,1775,259},
["P"]={1839,1775,43},
["L"]={1887,1775,41},
["RACE COMPLETE"]={3,1846,455},
["GRID POS"]={463,1846,254},
["POTENTIAL  /  S"]={722,1846,429},
["LAP DELTA  /  S"]={1156,1846,418},
["STD DEV  /  S"]={1579,1846,352},
["SEC"]={3,1917,114},
["LAP DELTA"]={122,1917,300},
["TO BEST"]={427,1917,231},
["DELTA"]={663,1917,177},
["TIME"]={845,1917,136},
["BEST SECTORS"]={986,1917,408},
["WIDE QUALIFYING"]={298,1358,774},
["WIDE LAP REVIEW"]={1156,1358,814},
}
local function badge(label,x,y,h,col,align,maxw)
  local b=pitTags[label] or reviewTags[label]
  if not b then return end
  local v=h
  if maxw then v=min(h,maxw*64/b[3]) end
  local w=b[3]*v/64
  local xx=x-w*(align or 0)
  local yy=y+(h-v)*.53
  ui.drawImage('pit.png',at(xx,yy),at(xx+w,yy+v),tint(col or steel),
    vec2(b[1]/2048,b[2]/2048),vec2((b[1]+b[3])/2048,(b[2]+64)/2048),uFill)
end
local function panelHeader(name,note,col)
  badge(name,1362,270,51,steel,0,242)
  if note then badge(note,1848,272,48,col or signal,1,227) end
end
local function planPage(p,amt)
  if not p then return end
  panelHeader('PIT PLAN',not p.preset and 'PLAN' or nil)
  if good(p.preset) then
    badge('P',1785,267,56,signal,1,41)
    number(string.format('%02d',p.preset+1),1848,277,36,signal,1,61)
  end
  local actions={'TYRES','FUEL','REPAIR'}
  local r=p.planBody and (p.planSusp and (p.planEngine and 'ALL' or 'BODY + SUSP') or (p.planEngine and 'ENGINE + BODY' or 'BODY'))
    or p.planSusp and (p.planEngine and 'SUSP + ENG' or 'SUSPENSION') or p.planEngine and 'ENGINE'
    or (p.planEngine==false and p.planBody==false and p.planSusp==false) and 'SKIP' or nil
  local vals={p.planTyres and 'CHANGE' or p.planTyres==false and 'KEEP' or nil,p.planFuel==0 and 'KEEP' or p.planFuel,r}
  local alpha=opacity
  for i=1,3 do
    local v=vals[i]
    local y=365+(i-1)*157
    local k=ease(amt,.10*(i-1),.65+.12*(i-1))
    opacity=alpha*k
    y=y+12*(1-k)
    local active=v and v~='KEEP' and v~='SKIP'
    rect(1362,y,486,2,hair)
    rect(1362,y,58*k,4,active and signal or grey)
    badge(actions[i],1362,y+43,50,active and ink or steel,0,145)
    if type(v)=='number' then
      number(string.format('+%.1f',v),1806,y+41,46,signal,1,260)
      badge('L',1848,y+42,56,steel,1)
    elseif v then badge(v,1848,y+26,69,active and signal or steel,1,312)
    else number('--',1848,y+41,45,grey,1) end
  end
  opacity=alpha
end
local function guidePage(p,amt)
  if not p then return end
  local a,x=p.y,p.x
  local over=a<-.25
  local color=over and warn or signal
  panelHeader('PIT BOX',over and 'PAST BOX' or 'APPROACH',color)
  local cx,cy=1605,543
  local tr=x and clamp(x*34,-76,76) or 0
  local goal=cy-clamp(a*14,-68,74)
  for side=-1,1,2 do
    local xx=cx+side*178
    rect(xx,372,2,309,hair)
    for n=-7,7 do
      local yy=goal+n*26
      if yy>=369 and yy<=683 then
        local l=n==0 and 40 or n%2==1 and 9 or 18
        line(xx,yy,xx-side*l,yy,n==0 and color or hair,n==0 and 4 or 2)
      end
    end
    if x then for top=-1,1,2 do
      local left=cx+tr+side*(74+7*ease(a,0,8)+15*(1-amt))
      local y=goal+top*(113+4*(1-amt))
      line(left-side*31,y,left-side*9,y,color,5)
      line(left-side*9,y,left,y-top*11,color,5)
      line(left,y-top*11,left,y-top*36,color,5)
    end
    else line(cx+side*77,goal,cx+side*141,goal,color,4) end
  end
  if x then line(cx+tr,goal-107,cx+tr,goal+107,paint(122,64,36),2) end
  ui.drawImage('surface.png',at(cx-57,cy-102),at(cx+57,cy+102),tint(white),
    vec2(1491/1920,371/1080),vec2(1719/1920,779/1080),uFill)
  for side=-1,1,2 do line(cx+side*67,cy,cx+side*111,cy,steel,3) end
  local s=abs(a)<9.95 and string.format('%.1f',abs(a)) or tostring(round(abs(a)))
  local to=number(s,1362,714,74,over and warn or ink,0,152)
  badge('M',to+10,743,51,steel)
  if x and abs(x)>.1 then
    local dir=x>0 and 1 or -1
    line(1660-26*dir,761,1660+23*dir,761,signal,5)
    for i=-1,1,2 do line(1660+2*dir,761+20*i,1660+24*dir,761,signal,5) end
    number(string.format('%.1f',abs(x)),1799,737,47,ink,1,105)
    badge('M',1848,740,51,steel,1)
  elseif x then badge('CENTER',1848,737,52,steel,1,212) end
end
local function reportPage(p,amt)
  if not p then return end
  panelHeader('PIT REPORT','SEC',steel)
  local a=opacity
  for i,label in ipairs({'TYRES','FUEL','REPAIR'}) do
    local k=ease(amt,.14*(i-1),.63+.14*(i-1))
    local y=390+(i-1)*150+12*(1-k)
    local key=string.lower(label)
    local duration=p[key]
    opacity=a*k
    badge(label,1362,y-15,50,duration and ink or steel,0,150)
    if i==1 and p.mask and p.mask>0 then
      badge(p.mask==3 and 'ALL' or p.mask==1 and 'FRONT' or 'REAR',1530,y-11,40,steel,0,120)
    elseif i==2 and p.litres and p.litres>=.05 then
      local right=number(string.format('+%.1f',p.litres),1530,y-6,30,steel,0,99)
      badge('L',right+5,y-12,41,steel,0,25)
    end
    rect(1362,y+63,486,6,hair)
    if good(duration) and duration>0 then
      number(string.format('%.2f',duration),1848,y-16,47,ink,1,176)
      local start=p.starts[key] or 0
      local span=max(.1,p.stop,start+duration)
      rect(1362+486*start/span,y+63,486*duration/span*k,7,cool)
    elseif duration then
      badge('SEEN',1848,y-15,53,cool,1)
      rect(1362,y+63,12*k,7,cool)
    else number('--',1848,y-5,36,grey,1) end
  end
  opacity=a
end
local function auxPanel(which,alpha,dy,amt)
  if alpha<=0 or not which then return end
  local base,Y=opacity,oy
  opacity=base*alpha;oy=oy+dy*z
  rect(1338,244,558,586,bg)
  if which=='BOX' then guidePage(S.cacheBox,amt)
  elseif which=='PLAN' then planPage(S.cachePlan,amt)
  elseif which=='REPORT' then reportPage(S.cacheReport,amt) end
  opacity=base;oy=Y
end
local function thermal(c)
  if S.wasPit or S.finish or S.replay or not S.warm or S.alert or not S.extra then return end
  local w=S.warm
  local age=S.clock-(w.depart or S.clock)
  local alpha=opacity
  local k=ease(age,0,.34)*(1-ease(age,88,90))
  local cold=false
  for j=0,3 do
    local goal=field(S.extra.optimal,j,10,200)
    local sample=field(read(read(c,'wheels'),j),'tyreCoreTemperature',-40,260)
    local baseline=w.warmBase and w.warmBase[j]
    if not goal and sample and baseline and hasWheel(w.mask,j) then
      local cx=1605+(j%2==0 and -185 or 185)
      local cy=j<2 and 455 or 685
      local d=round(sample-baseline)
      opacity=alpha*k
      if abs(d)<=200 then
        cold=true
        number(d==0 and '0' or string.format('%+d',d),cx-11,cy+89,27,steel,.5,90)
        badge('°C',cx+50,cy+84,36,steel,.5,44)
      end
    elseif goal and sample and hasWheel(w.mask,j) then
      local x=1605+(j%2==0 and -1 or 1)*(j<2 and 90 or 95)
      local y=j<2 and 459 or 681
      local delta=sample-goal
      local amount=max(ease(-delta,2,16),ease(delta,8,24))
      cold=true
      local blue=delta>8 and signal or paint(123,201,245)
      local cx=1605+(j%2==0 and -185 or 185)
      local cy=j<2 and 455 or 685
      opacity=alpha*k
      rect(cx-58,cy+98,116,3,grey)
      rect(cx-1,cy+92,2,15,steel)
      rect(cx+clamp(delta*1.8,-54,54)-4,cy+93,8,13,amount>.01 and blue or steel)
      opacity=alpha*k*amount
      rect(x-7,y-32,14,64,blue)
      rect(cx-71,cy-58,142,84,bg)
      number(tostring(round(sample)),cx,cy-51,63,blue,.5,136)
    end
  end
  if cold then
    opacity=alpha*k
    rect(1353,263,245,69,bg)
    badge('WARM UP',1362,269,54,paint(123,201,245),0,222)
  end
  opacity=alpha
end
local function wheelChange(c,q)
  local alpha=opacity
  if not q then tyres(c);thermal(c);return end
  local row=S.service.tyres
  local mask=row.mask or 0
  local k=q.k
  local ended=row.phase=='done'
  local col=ended and mask>0 and cool or ended and steel or signal
  local title=not ended and 'CHANGE' or mask==1 and 'FRONT FITTED' or mask==2 and 'REAR FITTED' or mask==3 and 'FITTED' or 'COMPOUND'
  opacity=alpha*ease(k,0,.55)
  rect(1565,263,304,70,bg)
  opacity=alpha*ease(k,.3,.9)
  badge(title,1848,269,50,col,1,262)
  opacity=alpha
  if mask==0 and not ended then
    local y=577-177*cos(3.05*q.t)
    for side=-1,1,2 do rect(1605+side*125-3,y-22,6,44,signal) end
  end
  local rr=read(c,'wheels')
  for j=0,3 do
    local wheel=read(rr,j)
    local active=hasWheel(mask,j)
    local phase=max(0,S.clock-((j<2 and row.frontAt or row.rearAt) or row.at))
    local f=active and ease(k,0,.75)*ease(phase,0,.17) or 0
    local side=j%2==0 and -1 or 1
    local cx=1605+side*185
    local cy=j<2 and 455 or 685
    local temp=read(wheel,'tyreCoreTemperature')
    local psi=read(wheel,'tyrePressure')
    opacity=alpha*(1-f)
    if opacity>.001 then
      number(good(temp) and tostring(round(temp)) or '--',cx,cy-51,63,ink,.5,136)
      number(good(psi) and psi>0 and string.format('%.1f',psi) or '--',cx,cy+34,40,steel,.5,136)
    end
    if active then
      local x=1605+side*(j<2 and 90 or 95)
      local y=j<2 and 459 or 681
      local gap=(j%2)*.053+(j>=2 and mask==3 and .103 or 0)
      local lock=ended and ease(min(phase,S.clock-row.at),gap+.13,gap+.36) or 0
      local d=phase-gap
      local wheelCol=shade(signal,cool,lock)
      local move=27*smooth(d,.02,.29)*(1-lock)
      opacity=alpha*k
      rect(x-7,y-32,14,64,paint(16,20,24))
      rect(x-7+side*move,y-32,14,64,wheelCol)
      opacity=alpha*f
      cx=1605+side*191
      image(cx-50,y-50,100,100,1830,28,200,200,lock>=1 and cool or paint(50,58,63))
      if lock<1 then
        local steps=12+floor(21*lock)
        local a=d*3.5-math.pi*.5
        local arc=math.pi*2*mix(.32,1,lock)/steps
        local px,py=cx+43*cos(a),y+43*sin(a)
        for n=1,steps do
          a=a+arc
          local xx,yy=cx+43*cos(a),y+43*sin(a)
          line(px-.09*(xx-px),py-.09*(yy-py),xx+.09*(xx-px),yy+.09*(yy-py),wheelCol,5.5)
          px,py=xx,yy
        end
        opacity=alpha*f*(1-lock)
        word(wheelPositions[j+1],cx,y-23,41,ink,.5)
      end
      if lock>0 then
        opacity=alpha*f*lock
        local h=44*(.78+.22*lock)
        image(cx-h*.5,y-h*.5,h,h,1886,297,88,88,cool)
      end
    end
  end
  opacity=alpha
end
local function rightSide(c)
  local time=S.clock-(S.switched or 0)
  local duration=S.page=='BOX' and .24 or .32
  local q=smooth(time,0,duration)
  local before=S.previous
  if not S.page or (not before and q<1) then
    local a=opacity
    opacity=opacity*(S.page and 1-q or before and q or 1)
    wheelChange(c,effect('tyres'))
    opacity=a
  end
  if before and q<1 then auxPanel(before,1-q,-12*q,1) end
  if S.page then auxPanel(S.page,q,12*(1-q),ease(time,0,.54)) end
end

local function zoneRepair(r)
  local mask=S.service.repair.mask or 0
  local a=opacity
  local function segment(x,y,xx,yy,i)
    local q=.5+.5*cos(6*r.t+i)
    opacity=a*r.k*(1-r.lock)*(.06+.12*q)
    line(x,y,xx,yy,r.col,13)
    opacity=a*r.k*(.68+.32*q)
    line(x,y,xx,yy,r.col,5)
  end
  for j=0,3 do
    if bit(mask,j) then
      if j<2 then
        local dy=j==0 and -1 or 1
        for dx=-1,1,2 do
          local x,y=1605,575+dy*203
          for _,pair in ipairs({{34,199},{56,188},{67,164},{75,108}}) do
            local xx,yy=1605+dx*pair[1],575+dy*pair[2]
            segment(x,y,xx,yy,j)
            x,y=xx,yy
          end
        end
      else
        local dx=j==2 and -1 or 1
        segment(1605+dx*81,498,1605+dx*88,573,j)
        segment(1605+dx*88,573,1605+dx*81,645,j)
      end
    end
    if bit(mask,j+4) then
      local x=1605+(j%2==0 and -1 or 1)*56
      local y=j<2 and 458 or 680
      segment(x,y,1605,y,4)
      segment(x,y-10,x,y+10,4)
    end
  end
  if bit(mask,8) then
    segment(1568,548,1642,548,5)
    segment(1642,548,1642,604,5)
    segment(1642,604,1568,604,5)
    segment(1568,604,1568,548,5)
  end
  opacity=a
end
local function rangeLabel()
  if S.wasBox or S.finish or S.alert or not S.range or S.range<0 or S.range>999 then return end
  rect(1590,895,273,57,bg)
  if S.short then
    badge('NEED',1599,901,47,signal,0,100)
    number(string.format('+%.1f',S.short),1813,912,26,signal,1,108)
    badge('L',1848,904,40,signal,1)
  else
    badge('FUEL',1599,901,47,steel,0,84)
    number(string.format('%.1f',S.range),1762,912,26,steel,1,71)
    badge('LAPS',1848,905,40,steel,1,74)
  end
end
local function raceInfo()
  if S.delta and S.delta>.05 then
    rect(1334,135,514,85,paint(65,29,30));rect(1334,135,8,85,warn)
    badge('PIT',1386,142,66,warn)
    number(string.format('+%.1f',S.delta),1644,155,43,warn,1,166)
    badge('KM/H',1823,145,62,warn,1,151)
    return true
  end
  local w=S.window
  if not w then return end
  local valid=w=='PIT VALID'
  local left=w=='WINDOW CLOSING'
  local age=S.clock-S.winAt
  if (valid and age<=3.25) or (not valid and not S.wasPit and S.exit==0 and (left or age<=3.35)) then
    local a=opacity
    local k=ease(age,0,.2)*(left and 1 or 1-ease(age,2.95,valid and 3.25 or 3.35))
    if k<.02 then return false end
    opacity=a*k
    local col=valid and cool or signal
    rect(1290,137,558,79,valid and paint(14,41,34) or paint(46,25,18));rect(1290,137,7,79,col)
    badge(valid and 'MANDATORY STOP VALID' or left and 'PIT WINDOW CLOSING' or 'PIT WINDOW OPEN',1575,147,57,col,.5,509)
    opacity=a
    return true
  end
end
local function limitPanel(mode,held,y,col)
  local h=held and 73 or 103
  local foot=held and 784 or 474
  local over=S.delta and S.delta>.05
  local s=held and .54 or .71
  if mode==nil then number('--',72,foot-h,h,steel)
  elseif mode then image(60,foot-h*.90-17*s,319*s,170*s,218,914,319,170,col)
  else
    s=min(s,.54)
    image(64,foot-143*s,435*s,170*s,555,914,435,170,col)
  end
  local a=opacity
  opacity=a*ease(S.clock-S.limAt,.10,.32)
  badge('KM/H',557,y-3,48,over and warn or steel,1)
  if not held and not S.wasBox and S.delta then
    local n=abs(S.delta)<.05 and '0.0' or string.format('%+.1f',S.delta)
    number(n,434,563,37,over and warn or steel,1,194)
    badge('KM/H',557,558,48,over and warn or steel,1,110)
  end
  line(321,foot,337,foot-h,grey,3)
  number(S.limit==round(S.limit) and tostring(round(S.limit)) or string.format('%.1f',S.limit),557,foot-h,h,over and warn or ink,1,205)
  opacity=a
end
local function limitBar()
  local over=S.delta>.05
  local cnt=clamp((S.speed/S.limit-.57)/.43,0,1)*18
  local a=opacity
  opacity=a*ease(S.clock-S.limAt,.10,.33)
  if cnt>0 then
    local i=max(1,min(18,math.ceil(cnt)))
    for side=-1,1,2 do
      for j=1,i do
        local x=960+side*(888-(j-1)*888/18)
        local c=over and warn or j==18 and S.delta>=-.75 and paint(255,226,202) or signal
        local k=clamp(cnt+1-j,0,1)
        opacity=a*ease(S.clock-S.limAt,.10,.33)*k
        local u=side<0 and 3 or 139
        local xx=side<0 and x or x-59
        ui.drawImage('pit.png',at(xx,42),at(xx+59,93),tint(c),vec2(u/2048,1370/2048),
          vec2((u+118)/2048,1472/2048),uFill)
      end
    end
  end
  opacity=a
end

local function serviceRepair(r)
  if not r then return end
  local base,k,t,lock=opacity,r.k,r.t,r.lock
  local offset=-16*(1-k)
  opacity=base*k
  image(71+offset,555,46,47,1827,1106,95,97,r.col)
  word('REPAIR',136+offset,560,39,r.col)
  if lock<1 then
    opacity=base*k*(1-lock)
    local u=-2+9*((t/1.45)%1)
    for j=0,5 do
      local d=(j-u)/1.3
      local col=shade(hair,signal,.2+.8*math.exp(-d*d))
      image(393+28*j+offset,566,23,25,1840,680,46,50,col)
    end
    local y=573-159*cos(t*3.12)
    local width=mix(140,156,ease(y,615,670))
    image(1605-width/2,y-48,width,96,1840,560,168,96,signal)
    rect(1605-width/2,y-1.5,width,3,paint(255,171,122))
  end
  if lock>0 then
    opacity=base*k*lock
    image(514,558,44,44,1886,297,88,88,cool)
  end
  opacity=base
  zoneRepair(r)
end
local function serviceFuel(f)
  local base,k,lock=opacity,f.k,f.lock
  opacity=base*ease(k,0,.58)
  rect(1589,895,273,57,bg)
  opacity=base*ease(k,.44,1)
  word('REFUEL',1599,908,33,f.col)
  if f.amount and f.amount>=.05 and f.amount<=5000 then
    number(string.format('+%.1f',f.amount),1848,911,25,f.col,1,96)
  elseif lock>0 then
    opacity=opacity*lock
    image(1810,903,40,40,1886,297,88,88,cool)
  end
  opacity=base*k
  rect(1599,1051,249,6,shade(paint(81,42,29),cool,lock))
  if lock<1 then
    opacity=opacity*(1-lock)
    local a=1599-96+441*((f.t/1.10)%1)
    local left,right=max(1599,a-94),min(1848,a)
    if right>left then
      local w=right-left
      local src=18+(left-(a-94))*960/94
      image(left,1051,w,6,src,519,w*960/94,4,signal)
      if a<=1848 then rect(max(a-5,1599),1049,min(a-1599,5),10,paint(255,225,186)) end
    end
  end
  opacity=base
  return shade(ink,f.col,.58*k)
end

local function brand()
  ui.drawImage('surface.png',at(0,0),at(660,230),white,zero,vec2(660/1920,230/1080),uFill)
end
local function cue(p,weight,opening)
  if weight<=0 then return end
  local w=(opening and 780 or 822)*p
  local h=opening and 4 or 6
  image(72,863-h*.5,w,h,18,519,960,4,signal,weight)
  image(1848-w,863-h*.5,w,h,1050,519,960,4,signal,weight)
  local alpha=opening and ease(S.open,.1,1) or ease(p,.73,1)
  if alpha>0 then
    local radius=opening and 40 or 35
    local half=opening and 85 or 60
    local orig=opacity
    opacity=opacity*alpha*weight
    rect(960-half,842,2*half,44,bg)
    local dy=opening and 12*(1-alpha) or 0
    image(960-radius*1.1,863-radius*.71+dy,radius*2.2,radius*1.42,1010,922,180,116,signal)
    opacity=orig
  end
end
local function opening()
  local t=S.open
  local fade=smooth(t,2.02,2.76)
  opacity=1-ease(t,2.27,2.9)
  if opacity>0 then
    word('ASSETTO CORSA',1848,155,42,steel,1)
    rect(72,862,1776,2,hair)
    cue(smooth(t,.2,1.15),1,true)
    opacity=opacity*(.58+.42*ease(t,.1,1))
    word('TELEMETRY ONLINE',960,952,41,ink,.5)
  end
  opacity=1
  local scale=1.215
  local x,y=960-600*scale-194*fade,334
  if fade<1 then
    image(x,y,1200*scale,340*scale,8,4,1800,510,white,1-fade)
    local center=-180+1580*smooth(t,0,1.98)
    if t<1.98 then
      for j=-6,6 do
        local left=max(0,center+(j-.5)*33)
        local right=min(1200,center+(j+.5)*33)
        if right>left then
          image(x+left*scale,y,(right-left)*scale,280*scale,8+1.5*left,526,1.5*(right-left),336,white,(1-abs(j)/7)*(1-fade))
        end
      end
    end
  end
  local a=smooth(t,2.75,3.64)
  local cx=mix(x+933*scale,960,a)
  local cy=mix(y+244*scale,461,a)
  local r=mix(71*scale,265,a)
  local q=smooth(t,2.85,3.63)
  if t<=2.85 then
    image(cx-r*1.07,cy-r*1.07,2.14*r,2.14*r,1480,873,304,304)
  elseif t<3.77 then
    local width=mix(4.4*scale,20,q)
    local count=48
    for side=-1,1,2 do
      local px,py
      for j=0,count do
        local rad=mix(mix(-90,-53,q),mix(90,42,q),j/count)*math.pi/180
        local xx,yy=cx+side*r*cos(rad),cy+r*sin(rad)
        if px then
          local level=.5+.5*sin(rad)
          local color=paint(mix(mix(180,103,level),41,q),mix(mix(191,112,level),47,q),mix(mix(194,118,level),51,q))
          line(px+(px-xx)*.06,py+(py-yy)*.06,xx+(xx-px)*.06,yy+(yy-py)*.06,color,width)
        end
        px,py=xx,yy
      end
    end
  end
end
local function grip()
  local k=smooth(S.grip,0,1)
  if k>0 then
    local old=opacity;opacity=opacity*k
    local q=effect("tyres")
    local length=63-22*(q and q.k or 0)
    for side=-1,1,2 do
      for top=-1,1,2 do
        local x=1605+side*(117+29*(1-k))
        local y=575+top*(200+28*(1-k))
        line(x-side*55,y,x-side*18,y,signal,6)
        line(x-side*18,y,x,y-top*28,signal,6)
        line(x,y-top*28,x,y-top*length,signal,6)
      end
    end
    opacity=old
  end
  if S.bar>0 then
    local held=S.docked and S.clock-S.docked or 0
    local p=smooth(S.bar,0,1)
    cue(p,ease(p,0,.28)*(1-.56*smooth(held,.71,1.2)),false)
  end
end
local function record()
  local t=S.record
  if t>1.67 or S.alert or S.wasPit then return end
  local old=opacity
  opacity=opacity*ease(t,.07,.4)*(1-ease(t,.98,1.65))
  local x=705+765*ease(t,.12,.92)
  image(x-248,860,248,6,18,519,960,4,cool)
  line(x-7,870,x+3,854,cool,9)
  opacity=old
end
local function footer(c,sim)
  local lap=S.finish and S.finish.n or (good(c.lapCount) and max(1,c.lapCount+1) or nil)
  if lap and S.laps then lap=min(S.laps,lap) end
  pair(72,S.finish and S.finish.pos or c.racePosition,sim.carsCount)
  pair(383,lap,S.laps)
  local last,best=c.previousLapTimeMs,c.bestLapTimeMs
  if S.finish then last,best=S.finish.ms,S.finish.best end
  number(clock(last),699,969,61,ink,0,380)
  number(clock(best),1148,969,61,lapOK(best) and cool or ink,0,380)
  local f=effect('fuel')
  if not f then rangeLabel() end
  local col=f and serviceFuel(f) or ink
  local right=number(good(c.fuel) and c.fuel>=0 and string.format('%.1f',c.fuel) or '--',1599,969,61,col,0,202)
  tag('L',f and 1814 or right+14,990,47,steel)
end
local function normalLeft(c)
  local delta,ref=c.performanceMeter,c.bestLapTimeMs
  local valid=lapOK(ref) and good(delta) and abs(delta)<600 and lapOK(c.lapTimeMs) and not S.parked
  local col=valid and (delta<=0 and cool or warn) or steel
  local span=valid and clamp(delta*2,-1,1) or 0
  tag('DELTA TO BEST',72,278,40,steel)
  number(valid and string.format('%+.3f',delta) or '--',72,358,111,col,0,485)
  rect(72,530,486,10,track)
  for j=-10,10 do
    if j~=0 then rect(314+j*24.3,550,j%5==0 and 3 or 2,j%5==0 and 17 or 9,grey) end
  end
  rect(min(315,315+243*span),530,abs(243*span),10,span<0 and cool or warn)
  line(315,520,315,568,ink,4)
  tag('LAP TIME',72,627,40,steel)
  number(clock(c.lapTimeMs),72,701,82,ink,0,486)
end
local function seconds(t,key,y,h)
  word(key,72,y,40,steel)
  local right=number(string.format('%.2f',t),72,y+78,h,ink,0,409)
  word('S',right+15,y+78+h-39,45,steel)
end
local function pitPanel(mode,held)
  local col=mode and cool or ink
  if held then
    seconds(S.wasBox and S.stop or S.lastStop,'STOP TIME',278,119)
  else
    seconds(S.lastStop or S.lane,S.lastStop and 'STOP TIME' or 'PIT LANE TIME',612,86)
  end
  local y=held and 628 or 278
  word('PIT LIMITER',72,y,40,steel)
  if S.limit then limitPanel(mode,held,y,col)
  elseif mode==nil then number('--',72,y+78,78,steel)
  else
    local s=held and .54 or .83
    if mode then image(57,y+65,319*s,170*s,218,914,319,170,col)
    else image(57,y+65,435*s,170*s,555,914,435,170,col) end
  end
  rect(72,530,486,6,(not held and S.delta and S.delta>.05) and warn or (not held and mode) and cool or hair)
end
local function pitLeft(c)
  local mode=limiter(c)
  local k=(S.wasBox or S.lastStop) and ease(S.grip,0,.99) or 0
  if k==0 or k==1 then pitPanel(mode,k==1);return end
  -- Text crosses the divider only while almost transparent. Speed and gear
  -- never disappear, even when the car stops and rolls away very quickly.
  local base,y=opacity,oy
  if k<.55 then
    opacity=base*(1-ease(k,0,.55));oy=y-18*k*z
    pitPanel(mode,false)
  end
  if k>.45 then
    opacity=base*ease(k,.45,1);oy=y+18*(1-k)*z
    pitPanel(mode,true)
  end
  oy=y;opacity=base
end
local function exitLeft(c)
  if S.lastStop then seconds(S.lastStop,'STOP TIME',278,111)
  else seconds(S.lane,'PIT LANE TIME',278,111) end
  rect(72,530,486,6,hair)
  tag('LAP TIME',72,627,40,steel)
  number(clock(c.lapTimeMs),72,701,82,ink,0,486)
end
local function left(c)
  if S.wasPit then
    local t=ease(S.clock-S.enter,0,.255)
    if t<.5 then
      local prior=opacity;opacity=opacity*(1-2*t);normalLeft(c);opacity=prior
    else
      local prior=opacity;opacity=opacity*(2*t-1);pitLeft(c);opacity=prior
    end
  elseif S.exit>0 then
    local t=ease(2-S.exit,0,.31)
    local prior=opacity
    if t<.5 then opacity=opacity*(1-2*t);pitLeft(c)
    elseif S.exit<.18 then
      local b=ease(S.exit,0,.18)
      if b<.5 then opacity=opacity*(1-2*b);normalLeft(c)
      else opacity=opacity*(2*b-1);exitLeft(c) end
    else opacity=opacity*(2*t-1);exitLeft(c) end
    opacity=prior
  else normalLeft(c) end
end
local function stateTag(c,sim)
  if S.alert then
    rect(1448,137,400,80,S.alertColor)
    tag(S.alert,1648,153,48,bg,.5)
  elseif S.replay then word('REPLAY',1848,155,42,steel,1)
  elseif S.boxReview then badge('LAP REVIEW',1848,149,58,steel,1)
  elseif S.finish then
    for i=0,3 do rect(1511+i*33,143+i%2*33,33,33*ease(S.clock-S.finish.t,0,.29),ink) end
    word('FINISH',1848,153,44,ink,1)
  elseif raceInfo() then return
  elseif S.wasPit or S.exit>0 then
    rect(1504,137,344,79,paint(46,25,18))
    rect(1504,137,8,79,signal)
    word(S.exit>0 and 'PIT EXIT' or S.wasBox and 'PIT STOP' or 'PIT LANE',1681,153,47,signal,.5)
  elseif S.parked then word('PIT BOX',1848,155,42,steel,1)
  elseif S.kind==((ac.SessionType and ac.SessionType.Qualify) or 2) then
    badge('QUALIFYING',1626,146,57,steel,1,314)
    for j=0,2 do rect(1667+j*63,171,55,12,j==c.currentSector and signal or hair) end
  elseif on(read(c,'manualPitsSpeedLimiterEnabled')) then tag('LIMITER',1848,155,42,signal,1)
  else
    local sec=c.currentSector or -1
    if S.kind==(ac.SessionType and ac.SessionType.Race or 3) and ((S.laps and c.lapCount==S.laps-1) or (ac.FlagType and ac.FlagType.OneLapLeft and sim.raceFlagType==ac.FlagType.OneLapLeft)) then
      word('FINAL LAP',1630,155,42,signal,1)
    else
      tag('LIVE',1430,155,42,ink)
      line(1554,194,1566,160,grey,3)
      if sec>=0 and sec<6 then tag('S'..tostring(sec+1),1591,155,42,ink) end
    end
    for j=0,2 do rect(1667+j*63,171,55,12,j==sec and signal or hair) end
  end
end
local function instruments(c)
  local rpm,cap=c.rpm,c.rpmLimiter
  local count=0
  if good(cap) and cap>0 and good(rpm) then count=round(18*clamp((rpm/cap-.32)/.68,0,1)) end
  local bar=S.limit and not S.alert and not S.parked and not S.finish
  local row=rows[bar and 0 or count]
  ui.drawImage('lights.png',at(0,36),at(1920,100),tint(white),row[1],row[2],uFill)
  if bar then limitBar() end
  number(good(rpm) and tostring(round(rpm)) or '--',905,141,62,ink,.5,202)
end
local function core(c)
  local pit=smooth(S.pit,0,1)
  pedal(-1,c.brake);pedal(1,c.gas)
  local g=c.gear
  local gear=g==-1 and 'R' or g==0 and 'N' or good(g) and tostring(g) or '--'
  number(gear,960,307-6*pit,300-171*pit,ink,.5,250)
  number(S.speed and tostring(round(S.speed)) or '--',960,660-141*pit,105+101*pit,ink,.5,328)
end
-- P5 R2. A common lap axis for both race views. Invalid and pit laps
-- occupy time on this axis without being connected to the pace trace.
do
  local x0,x1,y0,y1=744,1840,375,603
  local w,h=x1-x0,y1-y0
  local grid=paint(34,41,46)
  function Review.title(f)
    local b=reviewTags[f.review and 'WIDE LAP REVIEW' or 'WIDE QUALIFYING']
    local wd=b[3]/1.64
    ui.drawImage('pit.png',at(1855-wd,143),at(1855,216),tint(ink),vec2(b[1]/2048,b[2]/2048),vec2((b[1]+b[3])/2048,(b[2]+120)/2048),uFill)
  end
  local function atX(f) return x0+w*clamp(f,0,1) end
  local function guide(y,col)
    for x=x0,x1-20,31 do rect(x,y-1,18,2.1,col) end
  end
  local function stroke(x,y,x2,y2,col,width)
    if x2>x then
      line(x,y,x2,y2,col,width)
      if x2>x+3 then disc(x,y,width*.48,col) end
    end
  end
  local function signed(ms)
    if not good(ms) then return '--' end
    return string.format(ms==0 and '%.3f' or '%+.3f',ms/1000)
  end
  local function tone(d) return d and (d<0 and cool or d>0 and warn or ink) or steel end
  local function metric(x,label,value,col,shift)
    badge(label,x,690+shift,45,steel,0,338)
    number(value,x,753+shift,51,col,0,337)
  end
  local function rowPos(x,label,v,shift)
    badge(label,x,690+shift,45,steel,0,338)
    badge('P',x,741+shift,73,ink,0,46)
    number(pairValue(v),x+52,753+shift,51,ink,0,265)
  end
  local function model(d)
    local rows=d.rows
    if #rows<2 then return {} end
    local pts={}
    local low,high=1e9,0
    local slow,fast=0,1e9
    local m,count,mean,m2=0,0,0,0
    local first,last
    local function add(r)
      pts[#pts+1]=r
      if r.pos then
        m=m+1
        if not first then first=r end
        last=r;low=min(low,r.pos);high=max(high,r.pos)
      end
      if r.valid then
        count=count+1
        local delta=r.ms-mean
        mean=mean+delta/count;m2=m2+delta*(r.ms-mean)
        slow=max(slow,r.ms);fast=min(fast,r.ms)
      end
    end
    if d.grid and rows[1].n==1 then add({n=0,pos=d.grid,grid=true}) end
    for _,r in ipairs(rows) do add({n=r.n,pos=r.pos,ms=r.ms,valid=r.valid,pit=r.pit,out=r.out}) end
    local start=pts[1].n
    local span=pts[#pts].n-start
    if span<=0 then return {} end
    local showPosition=m>=2 and last
    if high<=low then high=low+1 end
    local tick=max(1,math.ceil((high-low)/2))
    low=max(1,high-2*tick);high=low+2*tick
    local spread=max(100,math.ceil((slow-fast+80)/200)*100)
    local center=round((fast+slow)/100)*50
    slow=center+spread;fast=center-spread
    local function yP(v) return y0+h*(v-low)/(high-low) end
    local function yT(v) return y0+h*(v-fast)/(slow-fast) end
    local best
    for _,r in ipairs(pts) do
      r.u=(r.n-start)/span;r.x=atX(r.u)
      r.yp=r.pos and yP(r.pos) or y1+9
      r.yt=r.valid and yT(r.ms) or y1+9
      if r.valid and (not best or best.ms>r.ms) then best=r end
    end
    return {pts=pts,span=span,initial=start,position=showPosition,pace=count>=2,
      first=first,last=last,low=low,high=high,slow=slow,fast=fast,mean=mean,best=best,
      dev=count>=3 and math.sqrt(max(0,m2/count))/1000 or nil,yT=yT,yP=yP,summary=count}
  end
  local function raceGraph(f,t)
    local d=S.debrief
    d.model=d.model or model(d)
    local a=d.model
    if not a.position and not a.pace then return false end
    local fade=opacity
    local crossing=a.pace and a.position
    local mixT=not a.pace and 0 or not a.position and 1 or smooth(t,4.35,5.65)
    local lineT=ease(t,.52,2.52)
    local stage=1-ease(mixT,.05,.54)
    local pace=ease(mixT,.48,.95)
    local metricT=ease(t,1.23,2.14)
    for j=0,2 do rect(x0,y0+j*h/2,w,2,grid) end
    if stage>0 then
      opacity=fade*stage
      badge('POSITION HISTORY',702,263-13*(1-stage),51,ink,0,622)
      badge(a.first.grid and 'GRID' or 'LAP',1706,268-13*(1-stage),42,steel,1,170)
      if not a.first.grid then number(pairValue(a.first.n),1722,277,26,steel,0,47) end
      line(1778,301,1787,276,grey,2)
      number(pairValue(a.pts[#a.pts].n),x1,277,26,steel,1,48)
      local mid=round(.5*(a.low+a.high))
      for _,v in ipairs({a.low,mid,a.high}) do
        local left=x0-26-min(85,measure(pairValue(v))*23)
        badge('P',left-6,a.yP(v)-17,34,steel,1,26)
        number(pairValue(v),x0-26,a.yP(v)-11,23,steel,1,85)
      end
      opacity=fade*stage*metricT
      local shift=(1-metricT)*15-(1-stage)*13
      if a.first.grid then rowPos(x0,'START',a.first.pos,shift)
      else
        rowPos(x0,'LAP',a.first.pos,shift)
        number(pairValue(a.first.n),x0+96,700+shift,25,steel,0,108)
      end
      if a.last.n==f.n then rowPos(1103,'FINISH',a.last.pos,shift)
      else rowPos(1103,'LAP',a.last.pos,shift);number(pairValue(a.last.n),1199,700+shift,25,steel,0,108) end
      local change=a.first.pos-a.last.pos
      metric(1486,a.first.grid and 'NET CHANGE' or 'OBS. CHANGE',(change>0 and '+' or '')..change,tone(-change),shift)
    end
    if pace>0 then
      opacity=fade*pace
      badge('RACE PACE',702,263+13*(1-pace),51,ink,0,622)
      badge('CLEAN LAPS',x1,266+13*(1-pace),43,steel,1,236)
      number(pairValue(a.summary),1594,275+13*(1-pace),26,steel,1,89)
      for j=0,2 do
        local value=mix(a.fast,a.slow,j/2)
        number(string.format('%.2f',value/1000),x0-19,y0+j*h/2-11,22,steel,1,97)
      end
      opacity=fade*pace*.66;guide(a.yT(a.mean),steel)
      opacity=fade*pace*metricT
      local shift=(1-metricT)*15+(1-pace)*13
      metric(x0,'BEST LAP',clock(a.best.ms),cool,shift)
      metric(1103,'AVERAGE',clock(a.mean),ink,shift)
      metric(1486,'STD DEV  /  S',a.dev and string.format('%.3f',a.dev) or '--',ink,shift)
    end
    opacity=fade
    local every=max(1,math.ceil(#a.pts/14))
    local prev,tx,ty
    for i,r in ipairs(a.pts) do
      local u=r.u
      local q=not crossing and mixT or smooth(t,4.2+.61*u,5.21+.61*u)
      local vis=(r.pos and 1-q or 0)+(r.valid and q or 0)
      local y=r.yp and r.yt and mix(r.yp,r.yt,q) or r.yp or r.yt
      local x=r.x
      local edge=atX(lineT)
      if i==1 or i==#a.pts or ((r.n-a.initial)%every==0 and u<1-.5*every/a.span) then
        opacity=fade
        rect(x-1,y1+14,2,9,grey)
        if r.grid then badge('GRID',x,632,33,grey,.5,82)
        else number(pairValue(r.n),x,640,24,r.pit and signal or grey, .5,80) end
      end
      if r.pit and lineT>=u then
        opacity=fade
        rect(x-11,y1+11,22,6,signal)
        rect(x-1,y0-13,2,h+26,paint(117,60,37))
      end
      if prev and r.n==prev.n+1 and prev.y and y and edge>prev.x and vis>0 and prev.vis>0 then
        local portion=clamp((edge-prev.x)/max(.001,x-prev.x),0,1)
        local x2=mix(prev.x,x,portion)
        local y2=mix(prev.y,y,portion)
        opacity=fade*min(vis,prev.vis)
        local shine=4*q*(1-q)
        stroke(prev.x,prev.y,x2,y2,shade(ink,paint(255,150,93),shine*.72),a.span>120 and 3 or 5.4)
        if lineT<1 and portion<1 then tx=x2;ty=y2 end
      end
      r.vis=vis;r.y=y;prev=r
    end
    for _,r in ipairs(a.pts) do
      if r.u<=lineT and r.pit then
        opacity=fade
        if a.span<=26 then
          local top=clamp(r.y-56,326,552)
          rect(r.x-35,top,70,35,bg)
          badge('PIT',r.x,top,36,signal,.5,60)
        end
        disc(r.x,r.y,10,bg);disc(r.x,r.y,7,signal)
      end
      if r.u<=lineT and r.vis>.001 and r.y and (a.span<=42 or r==a.best or r.pit or r==a.last) then
        opacity=fade*r.vis
        local final=r==a.best and r.valid
        local col=r.pit and signal or final and shade(ink,cool,mixT*ease(t,1.8,2.49)) or ink
        local rad=(final or r==a.last or r.pit) and 8 or 5
        if final and mixT>.9 or r==a.last then disc(r.x,r.y,15,col);disc(r.x,r.y,12,bg) end
        disc(r.x,r.y,rad+2,bg);disc(r.x,r.y,rad,col)
      end
    end
    if tx and ty then
      opacity=fade
      disc(tx,ty,16,paint(76,37,24));disc(tx,ty,8,signal)
    end
    opacity=fade
    return true
  end
  local function qualGraph(f,t)
    local q=f.cross and f.cross.qual
    if not q then return false end
    local pts=q.trace
    local parts=q.parts
    local n=parts and #parts or 0
    local reference=lapOK(q.old) and q.old or nil
    if not pts and n<2 then return false end
    local alpha=opacity
    local u=ease(t,.52,2.52)
    if not pts then
      badge('SECTOR TIMES',702,263,51,ink,0,600)
      if q.minima then badge('BEST SECTORS',1848,266,44,steel,1,428) end
      local dy=min(149,452/n)
      for j=1,n do
        local k=ease(t,.62+j*.2,1.28+j*.2)
        local y=358+dy*(j-1)+16*(1-k)
        local height=min(60,dy*.49)
        opacity=alpha*k
        rect(702,y,1146,2,hair)
        tag('S'..j,702,y+dy*.55-19,40,steel)
        number(string.format('%.3f',parts[j]/1000),873,y+dy*.55-height*.5,height,ink,0,384)
        if q.minima then number(string.format('%.3f',q.minima[j]/1000),1848,y+dy*.55-height*.5,height,cool,1,400) end
      end
      opacity=alpha
      return true
    end
    badge('DELTA TO BEST',702,263,51,ink,0,556)
    if reference and pts then
      badge('REFERENCE',1557,268,44,grey,1,230)
      number(clock(reference),x1,273,36,steel,1,240)
    end
    if pts then
      local lo,hi=-30,30
      for _,p in ipairs(pts) do lo=min(lo,p[2]);hi=max(hi,p[2]) end
      local span=hi-lo
      local snap=span<300 and 25 or span<=900 and 50 or span<3000 and 100 or 500
      lo=floor(lo/snap)*snap;hi=math.ceil(hi/snap)*snap
      local function ty(v) return y0+(v-lo)/(hi-lo)*h end
      local mid=ty(0)
      rect(x0,y0,w,2,grid);rect(x0,y1,w,2,grid);guide(mid,grey)
      number(signed(lo),720,y0-12,24,steel,1,115)
      if min(mid-y0,y1-mid)>30 then number('0',720,mid-12,24,steel,1,104) end
      number(signed(hi),720,y1-12,24,steel,1,115)
      for _,b in ipairs(q.bounds or {}) do rect(atX(b)-1,y0-10,2,h+20,hair) end
      local x,y,val=x0,mid,0
      local dots,j={},1
      for i=2,#pts do
        local prev,p=pts[i-1],pts[i]
        local nextX=min(p[1],u)
        local value=mix(prev[2],p[2],clamp((nextX-prev[1])/(p[1]-prev[1]),0,1))
        local xx,yy=atX(nextX),ty(value)
        local b=q.bounds and q.bounds[j]
        if b and b<=nextX and b>=prev[1] then
          local dv=mix(prev[2],p[2],(b-prev[1])/(p[1]-prev[1]))
          dots[#dots+1]={atX(b),ty(dv),tone(dv)};j=j+1
        end
        opacity=alpha*.13
        rect(x,min(mid,.5*(y+yy)),xx-x,abs(mid-.5*(y+yy)),tone(val+value))
        opacity=alpha
        if value*val<0 then
          local cut=mix(x,xx,val/(val-value))
          stroke(x,y,cut,mid,tone(val),5);stroke(cut,mid,xx,yy,tone(value),5)
        else stroke(x,y,xx,yy,tone(value+val),5) end
        x=xx;y=yy;val=value
        if u<=p[1] then break end
      end
      for _,b in ipairs(dots) do disc(b[1],b[2],10,bg);disc(b[1],b[2],7,b[3]) end
      if u>0 then
        disc(x,y,15,u<1 and signal or tone(val));disc(x,y,12,bg);disc(x,y,8,u<1 and signal or tone(val))
      end
    end
    if n>=1 then
      for j=1,n do
        local delta=q.refParts and parts[j]-q.refParts[j]
        local x=x0+(j-1)*w/n
        local k=smooth(t,1.1+.17*j,1.9+.17*j)
        local y=753+14*(1-k)
        opacity=alpha*k
        tag('S'..j,x,y-63,37,steel)
        line(x+72,y-36,x+82,y-58,grey,2)
        badge(delta and 'DELTA' or 'SEC',x+100,y-64,40,steel,0,w/n-118)
        if delta then
          number(signed(delta),x,y,51,tone(delta),0,w/n-36)
        else number(string.format('%.3f',parts[j]/1000),x,y,51,ink,0,w/n-36) end
      end
    else
      opacity=alpha*u
      metric(x0,'REFERENCE',clock(reference),steel,0)
      metric(1103,'LAP TIME',clock(q.ms),ink,0)
      metric(1486,'DELTA',signed(q.ms-reference),tone(q.ms-reference),0)
    end
    opacity=alpha
    return true
  end
  function Review.changes(f,t)
    local m=S.debrief and S.debrief.model
    local value,ms,txt,a
    if f.qualifying and f.pos and lapOK(f.old) and lapOK(f.ms) and f.cross and f.cross.qual then
      a=ease(t,2.76,3.68)
      ms=f.ms-f.old;value=signed(ms);txt='LAP DELTA  /  S'
    elseif not f.review and not f.qualifying and f.pos and m and m.pace and m.position and m.first.grid and m.last.n==f.n then
      a=ease(t,5.42,6.32)
      ms=m.last.pos-m.first.pos;value=(ms<0 and '+' or '')..(-ms);txt='NET CHANGE'
    end
    if not a or a==0 then return 1 end
    local old=opacity
    opacity=old*ease(a,.28,1)
    badge(txt,72,548+(1-a)*8,45,steel,0,296)
    number(value,545,551+(1-a)*8,39,tone(ms),1,184)
    opacity=old
    return 1-ease(a,0,.58)
  end
  function Review.raceFooter(f,t)
    local data=S.debrief
    local theory=data and data.model and data.model.pace and data.last and data.last.theory
    local a,b=0,0
    if theory and lapOK(f.best) and theory<=f.best then a=ease(t,5,5.9);b=ease(t,5.42,6.3) end
    local d=lapOK(f.old) and lapOK(f.ms) and f.ms-f.old or nil
    local old=opacity
    if a<.5 then
      opacity=old*(1-2*a)
      tag('BEST LAP',588,902-a*24,38,steel)
      number(clock(f.best),588,969-a*24,61,cool,0,380)
    else
      opacity=old*(2*a-1)
      badge('THEORETICAL',588,894+(1-a)*24,47,steel)
      number(clock(theory),588,969+(1-a)*24,61,ink,0,380)
    end
    if b<.5 then
      opacity=old*(1-2*b)
      word('VS PREVIOUS BEST',1066,902-b*24,38,steel)
      number(signed(d),1066,969-b*24,61,tone(d),0,380)
    else
      opacity=old*(2*b-1)
      badge('POTENTIAL  /  S',1066,894+(1-b)*24,47,signal)
      number(signed(theory-f.best),1066,969+(1-b)*24,61,signal,0,380)
    end
    opacity=old
  end
  function Review.footer(f,t)
    local q=f.cross and f.cross.qual
    local best=f.best
    local theory=q and q.theory
    local gain=theory and best and best-theory
    rect(72,862,1776,2,hair)
    for _,x in ipairs({539,1015,1494}) do rect(x,911,2,113,hair) end
    badge('BEST LAP',72,894,47,steel);number(clock(best),72,969,61,cool,0,413)
    local original=opacity
    local a=theory and ease(t,2.55,3.29) or 0
    local b=theory and ease(t,2.94,3.68) or 0
    local d=lapOK(f.old) and lapOK(f.ms) and f.ms-f.old or nil
    local function cell(x,p,first,second,v1,v2,c1,c2)
      local k=p<.5 and 1-p*2 or 2*p-1
      local y=(p<.5 and -1 or 1)*(1-k)*18
      opacity=original*k
      badge(p<.5 and first or second,x,894+y,47,p>=.5 and c2==signal and signal or steel,0,397)
      number(p<.5 and v1 or v2,x,969+y,61,p<.5 and c1 or c2,0,398)
    end
    cell(588,a,'REFERENCE','THEORETICAL',clock(f.old),clock(theory),ink,ink)
    cell(1066,b,'LAP DELTA  /  S','POTENTIAL  /  S',signed(d),signed(gain and -gain),tone(d),signal)
    opacity=original
    badge('LAP',1546,894,47,steel);number(pairValue(f.n),1546,969,61,ink,0,285)
  end
  function Review.chart(f,t)
    if f.review or f.qualifying then return qualGraph(f,t) end
    if S.debrief then return raceGraph(f,t) end
    return false
  end
end

local function resultLeft(c,k,phase)
  local f=S.finish
  local t=S.clock-f.t
  local orig=opacity
  if t<.11 then
    opacity=1-ease(t,0,.11);normalLeft(c);opacity=orig
  end
  opacity=ease(t,.10,.36)
  if f.review then badge('LAP REVIEW',72,264,51,signal) else word('AT THE LINE',72,270,40,signal) end
  local h=mix(163,171,k)
  local s=h*.85/175
  if f.pos and not f.review then
    image(74-18*s,518-196*s,187*s,216*s,11,886,187,216,ink)
    number(pairValue(f.pos),mix(223,240,k),518-h,h,ink,0,321)
  else
    badge('LAP',72,395,91,steel,0,161)
    number(pairValue(f.n),258,518-h,h,ink,0,298)
  end
  local fly=ease(t,.03,.59)
  opacity=orig*Review.changes(f,phase)
  for j=0,23 do
    local a=ease(1.25*fly-.24*j/23,0,1)
    rect(72+j*20,534+(j%2==0 and 17 or 37)*a,20,20*a,ink)
  end
  opacity=ease(t,.11,.25)
  if f.review then word('LAP TIME',72,627,40,steel) else word('FINAL LAP',72,627,40,steel) end
  number(clock(f.ms),72,701,82,f.cross and f.cross.record and cool or ink,0,482)
  opacity=orig
end
local function showSectors(cross)
  local parts=cross and cross.parts
  if not parts or #parts>3 or cross.invalid then return false end
  local original=opacity
  opacity=opacity*ease(S.clock-S.finish.t,0,.27)
  rect(1340,253,561,580,bg)
  word('SECTORS',1362,278,40,steel)
  word('VS BEST',1848,281,34,steel,1)
  for j=1,#parts do
    local y=368+160*(j-1)
    local ref=cross.oldParts and #cross.oldParts==#parts and cross.oldParts[j] or nil
    local d=ref and (parts[j]-ref)/1000 or nil
    local col=d and (d<=0 and cool or warn) or steel
    tag('S'..j,1362,y+10,40,ink)
    number(string.format('%.3f',parts[j]/1000),1435,y,49,ink,0,206)
    number(d and string.format('%+.3f',d) or '--',1848,y+10,38,col,1,184)
    rect(1362,y+86,486,4,d and col or hair)
  end
  opacity=original
  return true
end
local function fullTime(ms)
  if not good(ms) or ms<=0 then return '--' end
  if ms<3600000 then return clock(ms) end
  return string.format('%d:%02d:%02d.%03d',floor(ms/3600000),floor(ms/60000)%60,floor(ms/1000)%60,ms%1000)
end
local function summaryFooter(c,t)
  local f=S.finish
  rect(72,862,1776,2,hair)
  for _,x in ipairs({539,1015,1494}) do rect(x,911,2,113,hair) end
  local summed=good(f.n) and S.recorded==f.n and S.total>0
  if summed then
    word('LAP TOTAL',72,902,38,steel)
    number(fullTime(S.total),72,969,61,ink,0,410)
  else
    word('FUEL',72,902,38,steel)
    local right=number(good(c.fuel) and c.fuel>=0 and string.format('%.1f',c.fuel) or '--',72,969,61,ink,0,320)
    tag('L',right+14,990,47,steel)
  end
  Review.raceFooter(f,t)
  word('LAPS',1546,902,38,steel)
  number(pairValue(f.n),1546,969,61,ink,0,268)
end
local function graph(c,t)
  local cross=S.finish.cross
  local trace=cross and cross.trace
  local parts=cross and not cross.invalid and cross.parts
  local x1,x2=700,1848
  local width=x2-x1
  if not trace then
    word('SESSION BEST',x1,270,40,steel)
    number(clock(S.finish.best),x1,362,148,cool,0,1020)
    rect(x1,549,width,3,hair)
    if parts and #parts<=4 then
      for j=1,#parts do
        local x=x1+(j-1)*width/#parts
        tag('S'..j,x,632,40,steel)
        number(string.format('%.3f',parts[j]/1000),x,707,71,ink,0,width/#parts-32)
      end
    else
      word('PREV BEST',x1,628,40,steel)
      number(clock(S.finish.old),x1,705,77,ink,0,650)
    end
    return
  end
  word('FINAL LAP   /   SPEED',x1,270,40,steel)
  word('KM/H',x2,272,38,steel,1)
  local hi=max(trace.peak+10,50)
  local lo=max(0,min(trace.low-10,hi-45))
  local function nx(ms) return x1+width*clamp(ms/trace.ms,0,1) end
  local function ny(v) return 648-253*clamp((v-lo)/(hi-lo),0,1) end
  local spacing=max(10,math.ceil((hi-lo)/40)*10)
  for v=math.ceil((lo+1)/spacing)*spacing,hi-1,spacing do
    local y=ny(v)
    rect(x1,y,width,2,paint(35,41,47))
    number(tostring(v),681,y-10,20,grey,1,88)
  end
  rect(x1,648,width,2,hair)
  local ratios,edges={},{}
  local n=parts and #parts or 0
  local acc=0
  if n>0 and n<=4 then
    local spread=true
    for j=1,n do if parts[j]/trace.ms<.215 then spread=false end end
    for j=1,n do
      local x=nx(acc)
      if j>1 then
        edges[#edges+1]=acc
        rect(x,358,2,spread and 430 or 290,hair)
      end
      local label=spread and x+(j>1 and 27 or 0) or x1+(j-1)*width/n
      tag('S'..j,label,685,37,steel)
      number(string.format('%.3f',parts[j]/1000),label,744,44,ink,0,208)
      acc=acc+parts[j]
    end
  else
    tag('SPEED',x1,685,37,steel)
    number(tostring(round(trace.low)),x1,744,44,ink)
    line(x1+132,766,x1+166,766,grey,3)
    number(tostring(round(trace.peak)),x1+201,744,44,ink)
  end
  local finishAt=ease(t,.51,2.49)*trace.ms
  if finishAt<=0 then return end
  local prev=trace.points[1]
  local x,y=nx(prev[1]),ny(prev[2])
  local j=1
  for i=2,#trace.points do
    local a=trace.points[i]
    local nextMs=min(finishAt,a[1])
    local q=clamp((nextMs-prev[1])/max(1,a[1]-prev[1]),0,1)
    local xx,yy=nx(nextMs),ny(mix(prev[2],a[2],q))
    if xx>x then line(x-.06*(xx-x),y-.06*(yy-y),xx+.06*(xx-x),yy+.06*(yy-y),ink,5) end
    if edges[j] and nextMs>=edges[j] then
      ratios[#ratios+1]={nx(edges[j]),ny(mix(prev[2],a[2],clamp((edges[j]-prev[1])/max(1,a[1]-prev[1]),0,1)))}
      j=j+1
    end
    x,y,prev=xx,yy,a
    if nextMs>=finishAt then break end
  end
  for _,pt in ipairs(ratios) do disc(pt[1],pt[2],10,bg);disc(pt[1],pt[2],6,signal) end
  disc(x,y,11,bg)
  disc(x,y,8,finishAt>=trace.ms and cool or signal)
end
local function summary(c,t)
  local power=ease(t,.47,.92)
  if power>0 then
    opacity=power
    local f=S.finish
    if f.review or f.qualifying then Review.title(f)
    else image(1166,143,696,70,6,1098,948,94,ink) end
    if not Review.chart(f,t) then graph(c,t) end
    if f.review or f.qualifying then Review.footer(f,t) else summaryFooter(c,t) end
    opacity=1
  end
  for n=0,47 do
    local d=abs(n-23.5)*.018
    local q=smooth(t,.13+d,.60+d)
    if q>0 then
      local x=72+n*37
      rect(x,41,37.1,78,bg)
      rect(x,42+n%2*37,37.1,37*q,paint(mix(69,245,q),mix(76,244,q),mix(81,239,q)))
    end
  end
end
function script.windowMain(dt)
  local size=ui.availableSpace()
  if size.x<1 or size.y<1 then return end
  local start=ui.getCursor()
  z=min(size.x/1920,size.y/1080)
  ox=start.x+(size.x-z*1920)*.5
  oy=start.y+(size.y-z*1080)*.5
  local sim,c=ac.getSim(),ac.getCar(0)
  opacity=1
  if not sim or not c then
    S={};rect(0,0,1920,1080,bg);brand();tag('NO CAR',960,397,90,steel,.5)
    return
  end
  relay.shown=true
  if not relay.ticker or not S.clock then tick(dt,c,sim) end
  -- A voluntary return only substitutes the presentation. The next
  -- update still receives a live session, without a latched race finish.
  local saved=S.finish
  if S.boxReview then S.finish=S.boxReview end
  local t=S.boxReview and max(0,S.clock-S.boxReview.t) or max(0,S.still-.85)
  local run=1-ease(t,0,.46)
  local ready=ease(S.open,3.21,3.78)*run
  if ready<1 then rect(0,0,1920,1080,bg) end
  if ready>0 then ui.drawImage('surface.png',at(0,0),at(1920,1080),tint(white,ready),zero,one,uFill) end
  if ready<1 then brand() end
  if S.open<3.77 then opening() end
  if run>0 then
    opacity=run*ease(S.open,2.78,3.4)
    if opacity>0 then instruments(c) end
    opacity=run*ease(S.open,3,3.49)
    if opacity>0 then stateTag(c,sim) end
    opacity=run*ease(S.open,3.49,3.75)
    if opacity>0 then core(c) end
    opacity=ready
    if ready>0 then
      if not S.finish then left(c) end
      if S.finish and S.finish.cross and not S.finish.cross.invalid and S.finish.cross.parts and #S.finish.cross.parts<=3 and S.clock-S.finish.t<.27 then
        opacity=ready*(1-ease(S.clock-S.finish.t,0,.19))
        tyres(c);opacity=ready
      end
      if not S.finish or not showSectors(S.finish.cross) then
        rightSide(c)
        serviceRepair(effect('repair'))
      end
      footer(c,sim)
      if not S.finish and not S.alert then grip() end
      record()
    end
    opacity=1
  end
  if S.finish then
    resultLeft(c,smooth(t,0,.9),t)
    if t>0 then summary(c,t) end
  end
  S.finish=saved
end
