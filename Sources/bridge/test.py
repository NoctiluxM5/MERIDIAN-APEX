"""Independent pack(4) test fixture. Python 3 and a native C11 compiler."""
import struct, json, math, pathlib, subprocess, tempfile
from pathlib import Path
import os
os.chdir(Path(__file__).resolve().parent)
with tempfile.TemporaryDirectory(dir='.') as root:
    exe=Path(root).resolve()/'test'
    subprocess.run(['cc','-std=c11','-O2','-Wall','-Wextra','-Werror','test.c','-o',str(exe)],check=True)
    def w(s,count=33):return s.encode('utf-16-le').ljust(2*count,b'\0')
    def i(x):return struct.pack('<i',x)
    def f(*v):return struct.pack('<'+'f'*len(v),*v)
    for gear,t in [(0,-1),(1,0),(2,1),(6,5),(14,13),(-1,None)]:
        p=b''.join([
            i(444),f(.5,.25,18.125),i(gear),i(7990),f(-.75,176.5),
            f(*range(14)),f(26.25,26.5,27.125,26.75),f(*range(4)),
            f(98,92,93,float('nan')),f(*range(4)),f(73,83,88,79),f(*range(19)),
            i(3),i(1),f(*range(3)),i(0),f(*range(5)),f(25,32),f(*range(4)),f(-.125),i(1)*8,
            f(125,130,140,150),f(.75)])
        g=b''.join([
            i(222),i(2),i(3),w('t',15)*4,i(5),i(1),i(55234),i(78900),i(76789),
            f(25555,1300),i(0),i(2),i(27235),i(12),w('Slick M'),b'\0'*2,
            f(1,.625,32,42,86,.5),i(5),i(0),i(1),f(.97),i(1)])
        s=b''.join([
            w('sdk',15),w('1.16.4',15),i(2),i(18),w('GT"超\\\n🧭'),w('ks_track'),
            w('HIDDEN')*3,b'\0'*2,i(3),f(380,520),i(8375),f(98),
            f(*range(25)),f(4075),w('gp'),b'\0'*2,f(0),i(1),i(0),w('HIDDEN SKIN'),b'\0'*2,i(0),i(4),i(11)])
        assert (len(p),len(g),len(s))==(368,288,684),(len(p),len(g),len(s))
        line=subprocess.check_output([str(exe)],input=p+g+s)
        assert b'HIDDEN' not in line
        d=json.loads(line)
        assert d['gear']==t
        expect=dict(status='live',packetId=444,graphicsId=222,rpm=7990,maxRpm=8375,speed=176.5,gas=50,brake=25,clutch=75,steerAngle=-.75,fuel=18.125,maxFuel=98,
            carDamage=[14,15,16,17,18],carCoordinates=[32,42,86],csp=None,tyreTemp=[73,83,88,79],tyrePressure=[26.25,26.5,27.125,26.75],tyreWear=[98,92,93,None],limiter=True,inPit=False,inPitLane=True,flag=5,session=3,tyresOut=3,
            lap=6,completedLaps=5,laps=12,position=1,numCars=18,sector=3,sectorCount=3,currentMs=55234,lastMs=78900,bestMs=76789,lastSectorMs=27235,sessionTimeLeft=25555,
            progress=.625,distanceTraveled=1300,trackLength=4075,performanceMeter=-.125,penaltyTime=.5,airTemp=25,roadTemp=32,timedRace=True,extraLap=False,mandatoryPitDone=True,pitWindowStart=4,pitWindowEnd=11,
            car='GT"超\\\n🧭',track='ks_track',layout='gp',compound='Slick M',acVersion='1.16.4',smVersion='sdk')
        for k,v in expect.items():
            assert k in d and d.get(k)==v,(k,d.get(k),v)
    print('PASS 6 gear cases, %d fields per case, UTF-16, privacy, nonfinite values, activity states, CSP page, stale links and pit gate'%(len(expect)+1))
