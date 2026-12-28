/* MERIDIAN APEX, shared-memory reader for the original Assetto Corsa.
 * Build with Zig 0.13 or MinGW-w64, x64. See README.md.
 * The reader never creates a mapping and never requests write access.
 * Numeric offsets refer to the AC SDK's original pack(4) memory pages.
 */
#ifdef _WIN32
# define WIN32_LEAN_AND_MEAN
# include <windows.h>
# include <tlhelp32.h>
#endif
#include <stdint.h>
#include <stdlib.h>
#include <stdio.h>
#include <string.h>
#include <math.h>
#include <stdarg.h>
#include <limits.h>

enum { PHYSICS=368, GRAPHICS=288, STATIC_MIN=604, STATIC_SIZE=684 };
typedef unsigned char byte_t;
typedef struct { byte_t p[PHYSICS],g[GRAPHICS],s[STATIC_SIZE]; } Sample;
typedef struct { char bytes[8192]; size_t len; int failed; } Json;

static int32_t i32(const byte_t* p){ int32_t i; memcpy(&i,p,4); return i; }
static float f32(const byte_t* p){ float f; memcpy(&f,p,4); return f; }
static double percent(double v){ return !isfinite(v)?NAN:(v<0?0:(v>1?100:v*100)); }
static const char *boolean(int v){ return v==1?"true":v==0?"false":"null"; }
static void put(Json *j, const char *fmt,...){
    if(j->failed) return;
    const size_t left=sizeof(j->bytes)-j->len;
    va_list ap; va_start(ap,fmt);
    int n=vsnprintf(j->bytes+j->len,left,fmt,ap);
    va_end(ap);
    if(n<0 || (size_t)n>=left) {j->failed=1; return;}
    j->len+=(size_t)n;
}
static void number(Json *j,double v){
    if(isfinite(v)) put(j,"%.8g",v); else put(j,"null");
}
static void scalar(Json *j,const char *key,double v){
    put(j,",\"%s\":",key); number(j,v);
}
static void values(Json *j,const char *key,const byte_t *p,int count){
    put(j,",\"%s\":[",key);
    for(int n=0;n<count;n++){ if(n) put(j,","); number(j,f32(p+n*4)); }
    put(j,"]");
}
static void wstring(Json *j, const char *key, const byte_t *p, int cap){
    put(j,",\"%s\":\"",key);
    for(int n=0;n<cap;n++){
        unsigned ch=p[2*n] | ((unsigned)p[2*n+1]<<8);
        if(!ch) break;
        if(ch>=32 && ch<127 && ch!='"' && ch!='\\' && ch!='<' && ch!='>') put(j,"%c",ch);
        else put(j,"\\u%04x",ch);
    }
    put(j,"\"");
}
static const char *stateOf(const Sample *a){
    switch(i32(a->g+4)){
        case 0:return "off"; case 1:return "replay"; case 2:return "live";
        case 3:return "paused"; default:return "error";
    }
}
/* Optional CSP extension. Wire values are 32-bit words in little-endian order,
 * with matching leading/trailing even sequence counters. Offsets match
 * publishPit() in MERIDIAN_APEX.lua. Only this add-on uses our private page. */
enum {PIT_SIZE=168,PIT_DEAD_MS=250};
typedef struct {
    int32_t source,seq,generation;
    uint64_t changed;
    int live;
} PitClock;
static void forgetPit(PitClock *t){
    t->source=t->seq=t->live=0;
}
static int validPit(const byte_t *p){
    if(!p || i32(p)<2 || (i32(p)&1) || i32(p)!=i32(p+164) ||
        i32(p+4)!=0x4135504D || i32(p+8)!=PIT_SIZE || i32(p+12)!=2 ||
        i32(p+16)<=0 || i32(p+20)!=1) return 0;
    for(int n=24;n<=28;n+=4) if(i32(p+n)<0 || i32(p+n)>1)return 0;
    for(int n=32;n<=40;n+=4) if(i32(p+n)<-1 || i32(p+n)>1)return 0;
    if(i32(p+44)<-1 || i32(p+48)<-1 || i32(p+72)<-1) return 0;
    for(int n=52;n<68;n+=4){
        float v=f32(p+n);
        if(v!=-1 && (!isfinite(v) || v<0 || v>10000000))return 0;
    }
    float speed=f32(p+68);
    return isfinite(speed) && speed>=0 && speed<=3000;
}
static int observePit(PitClock *t,const byte_t *p,uint64_t now){
    if(!validPit(p)){forgetPit(t);return 0;}
    int32_t seq=i32(p),source=i32(p+16);
    if(!t->seq || source!=t->source || seq<t->seq || now-t->changed>=PIT_DEAD_MS){
        /* An open handle can keep an abandoned page alive indefinitely.
         * Require a second frame on attach, after a stall and on reload. */
        t->source=source;t->seq=seq;t->changed=now;t->live=0;
        t->generation=t->generation<INT32_MAX?t->generation+1:1;
        return 0;
    }
    if(seq!=t->seq){t->changed=now;t->seq=seq;t->live=1;}
    return t->live;
}
static const char *triState(int flag,int canBeOn){
    if(flag<0 || (flag && !canBeOn))return "null";
    return boolean(flag);
}
/* Script extras are hints and may be absent on earlier versions of CSP.
 * Discard invalid fields individually; never coerce the -1 sentinel to true. */
static void optionalNumber(Json *j,double value,double minimum,double maximum){
    if(value>=minimum && value<=maximum) number(j,value);
    else put(j,"null");
}
static void optionalFlag(Json *j,int v){
    put(j,"%s",boolean(v));
}
static void extras(Json *j,const Sample *a,const byte_t *p){
    put(j,",\"limit\":");optionalNumber(j,f32(p+76),5,300);
    int show=(i32(p+24)||i32(p+28)) && (i32(a->g+160)==1||i32(a->g+276)==1);
    double ahead=f32(p+80);
    put(j,",\"ahead\":");optionalNumber(j,show?ahead:NAN,-6,60);
    put(j,",\"right\":");optionalNumber(j,show && ahead>=-6 && ahead<=60?f32(p+84):NAN,-9,9);
    put(j,",\"preset\":");optionalNumber(j,i32(p+88),0,99);
    put(j,",\"planFuel\":");optionalNumber(j,f32(p+92),0,50000);
    put(j,",\"planTyres\":");optionalFlag(j,i32(p+96));
    put(j,",\"planBody\":");optionalFlag(j,i32(p+100));
    put(j,",\"planEngine\":");optionalFlag(j,i32(p+104));
    put(j,",\"planSusp\":");optionalFlag(j,i32(p+108));
    put(j,",\"optimal\":[");
    for(int n=112;n<128;n+=4){
        if(n!=112)put(j,",");
        optionalNumber(j,f32(p+n),10,200);
    }
    put(j,"],\"suspension\":[");
    for(int n=128;n<144;n+=4){
        if(n!=128)put(j,",");
        optionalNumber(j,f32(p+n),0,3000);
    }
    put(j,"],\"engineLife\":");optionalNumber(j,f32(p+144),0,10000);
    int32_t start=i32(p+148),end=i32(p+152),tm=i32(p+156);
    if(start>=0 && end>start && tm>=0){
        put(j,",\"winStart\":%d,\"winEnd\":%d,\"simTime\":%d,\"mandatoryDone\":",start,end,tm);
        optionalFlag(j,i32(p+160));
    }else put(j,",\"winStart\":null,\"winEnd\":null,\"simTime\":null,\"mandatoryDone\":null");
}
static void pitJson(Json *j,const Sample *a,const byte_t *p,int generation){
    put(j,",\"csp\":");
    if(!validPit(p) || generation<=0 || i32(a->g+4)!=2){
        put(j,"null");return;
    }
    int box=i32(p+24),lane=i32(p+28);
    float v=f32(a->p+28),cspSpeed=f32(p+68);
    if(!isfinite(v) || v<0 || fabsf(cspSpeed-v)>40){
        put(j,"null");return;
    }
    int stopped=box && i32(a->g+160)==1 && v<1.5f && cspSpeed<1.5f;
    put(j,"{\"generation\":%d,\"seq\":%d,\"isInPit\":%s,\"isInPitlane\":%s",
        generation,i32(p),boolean(box),boolean(lane));
    put(j,",\"isChangingTyres\":%s,\"isRefueling\":%s,\"isRepairing\":%s",
        triState(i32(p+32),stopped),triState(i32(p+36),stopped),triState(i32(p+40),stopped));
    put(j,",\"tyreSetSerial\":");
    if(i32(p+44)<0)put(j,"null");else put(j,"%d",i32(p+44));
    put(j,",\"jumpSerial\":");
    if(i32(p+48)<0)put(j,"null");else put(j,"%d",i32(p+48));
    put(j,",\"tyreVirtualKM\":[");
    for(int n=52;n<68;n+=4){
        if(n!=52)put(j,",");
        float k=f32(p+n);
        if(k<0)put(j,"null");else number(j,k);
    }
    put(j,"]");
    extras(j,a,p);
    put(j,"}");
}
static int formatSample(const Sample *a,Json *j,const byte_t *pit,int generation){
    const byte_t *p=a->p,*g=a->g,*s=a->s;
    int gear=i32(p+16),completed=i32(g+132),currentSector=i32(g+164);
    j->len=0; j->failed=0;
    put(j,"{\"status\":\"%s\",\"packetId\":%d,\"graphicsId\":%d",stateOf(a),i32(p),i32(g));
    put(j,",\"gear\":");
    if(gear<0||gear>32) put(j,"null"); else put(j,"%d",gear-1);
    put(j,",\"rpm\":%d,\"maxRpm\":%d",i32(p+20),i32(s+412));
    scalar(j,"speed",f32(p+28));
    scalar(j,"gas",percent(f32(p+4))); scalar(j,"brake",percent(f32(p+8)));
    scalar(j,"clutch",percent(f32(p+364))); scalar(j,"steerAngle",f32(p+24));
    scalar(j,"fuel",f32(p+12)); scalar(j,"maxFuel",f32(s+416));
    values(j,"tyreTemp",p+152,4); values(j,"tyrePressure",p+88,4); values(j,"tyreWear",p+120,4);
    values(j,"carDamage",p+224,5); values(j,"carCoordinates",g+252,3);
    put(j,",\"limiter\":%s,\"inPit\":%s,\"inPitLane\":%s",boolean(i32(p+248)),boolean(i32(g+160)),boolean(i32(g+276)));
    put(j,",\"session\":%d,\"flag\":%d,\"tyresOut\":%d",i32(g+8),i32(g+268),i32(p+244));
    put(j,",\"lap\":%d,\"completedLaps\":%d,\"laps\":%d",completed>=0&&completed<INT_MAX?completed+1:0,completed,i32(g+172));
    put(j,",\"position\":%d,\"numCars\":%d",i32(g+136),i32(s+64));
    put(j,",\"sector\":%d,\"sectorCount\":%d",currentSector>=0&&currentSector<INT_MAX?currentSector+1:0,i32(s+400));
    put(j,",\"currentMs\":%d,\"lastMs\":%d,\"bestMs\":%d,\"lastSectorMs\":%d",i32(g+140),i32(g+144),i32(g+148),i32(g+168));
    scalar(j,"sessionTimeLeft",f32(g+152)); scalar(j,"progress",f32(g+248));
    scalar(j,"distanceTraveled",f32(g+156)); scalar(j,"trackLength",f32(s+520));
    scalar(j,"performanceMeter",f32(p+312)); scalar(j,"penaltyTime",f32(g+264));
    scalar(j,"airTemp",f32(p+288)); scalar(j,"roadTemp",f32(p+292));
    put(j,",\"timedRace\":%s,\"extraLap\":%s,\"mandatoryPitDone\":",boolean(i32(s+596)),boolean(i32(s+600)));
    optionalFlag(j,i32(g+284));
    put(j,",\"pitWindowStart\":%d,\"pitWindowEnd\":%d",i32(s+676),i32(s+680));
    wstring(j,"car",s+68,33); wstring(j,"track",s+134,33);
    wstring(j,"layout",s+524,33); wstring(j,"compound",g+176,33);
    wstring(j,"acVersion",s+30,15); wstring(j,"smVersion",s,15);
    pitJson(j,a,pit,generation);
    put(j,"}\n");
    return !j->failed;
}

typedef struct { int have; Sample prev; uint64_t changed; } Activity;
/* Require evidence of an updating live mapping. A previous reader can keep a
 * dead game instance's mappings alive across restarts. */
static const char *observe(Activity *a,const Sample *s,uint64_t now){
    int changed=a->have && memcmp(&a->prev,s,sizeof(*s))!=0;
    if(!a->have || changed) { a->changed=now; a->prev=*s; }
    int first=!a->have; if(first) a->have=1;
    if(i32(s->g+4)!=2) return stateOf(s);
    if(first) return "warming";
    if(changed) a->have=2;
    if(now-a->changed>=1800) return "stale";
    return a->have==2?"live":"warming";
}
#ifdef _WIN32
typedef struct {HANDLE h; const void *view;} Mapping;
typedef struct {Mapping p,g,s; int extended;} Pages;
static void release(Mapping *m){
    if(m->view) UnmapViewOfFile(m->view);
    if(m->h) CloseHandle(m->h);
    m->view=NULL; m->h=NULL;
}
static void detach(Pages *m){release(&m->p); release(&m->g); release(&m->s);}
static DWORD openOne(Mapping *m,const wchar_t *name,size_t bytes){
    m->h=OpenFileMappingW(FILE_MAP_READ,FALSE,name);
    if(!m->h) return GetLastError();
    m->view=MapViewOfFile(m->h,FILE_MAP_READ,0,0,bytes);
    return m->view?0:GetLastError();
}
static DWORD attach(Pages *m){
    DWORD e=openOne(&m->p,L"acpmf_physics",PHYSICS);
    if(!e) e=openOne(&m->g,L"acpmf_graphics",GRAPHICS);
    if(!e){
        e=openOne(&m->s,L"acpmf_static",STATIC_SIZE);
        m->extended=!e;
        if(e){release(&m->s); e=openOne(&m->s,L"acpmf_static",STATIC_MIN);}
    }
    if(e) detach(m);
    return e;
}
/* ACC uses the same map names but a different layout. Never parse it as AC.
 * This local check looks only at executable names on attach. */
static int accRunning(void){
    HANDLE snap=CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS,0);
    if(snap==INVALID_HANDLE_VALUE) return 0;
    PROCESSENTRY32W pe; pe.dwSize=sizeof(pe);
    int hit=0;
    for(BOOL ok=Process32FirstW(snap,&pe);ok;ok=Process32NextW(snap,&pe)){
        if(!lstrcmpiW(pe.szExeFile,L"AC2-Win64-Shipping.exe") ||
           !lstrcmpiW(pe.szExeFile,L"AC2-Win64-Test.exe")) {hit=1;break;}
    }
    CloseHandle(snap); return hit;
}
static int readPage(byte_t *out,const Mapping *map,size_t size){
    const volatile uint32_t *counter=(const volatile uint32_t*)map->view;
    for(int tries=0;tries<3;tries++){
        uint32_t before=*counter;
        MemoryBarrier(); memcpy(out,map->view,size); MemoryBarrier();
        if(before==*counter && before==(uint32_t)i32(out)) return 1;
    }
    return 0;
}
typedef struct {
    Mapping map;
    uint64_t nextTry;
    PitClock timer;
    byte_t bytes[PIT_SIZE];
} PitReader;
static void closePit(PitReader *r){
    release(&r->map);forgetPit(&r->timer);r->nextTry=0;
}
static const byte_t *readPit(PitReader *r,uint64_t now){
    if(!r->map.view){
        if(now<r->nextTry)return NULL;
        r->nextTry=now+1000;
        if(openOne(&r->map,L"AcTools.CSP.Limited.MERIDIAN.APEX.P5.Pit.2",PIT_SIZE)){
            release(&r->map);return NULL;
        }
    }
    /* Reacquire if the publisher has stopped altogether. A frame being
     * updated is just skipped, not used to clear a valid generation. */
    if(r->timer.seq && now-r->timer.changed>=PIT_DEAD_MS){
        closePit(r);return NULL;
    }
    for(int n=0;n<3;n++){
        if(!readPage(r->bytes,&r->map,PIT_SIZE))continue;
        if(i32(r->bytes)&1)continue;
        return observePit(&r->timer,r->bytes,now)?r->bytes:NULL;
    }
    return NULL;
}
static int snapshot(const Pages *m, Sample *a){
    if(!readPage(a->p,&m->p,PHYSICS)||!readPage(a->g,&m->g,GRAPHICS)) return 0;
    const byte_t *base=(const byte_t*)m->s.view;
    memcpy(a->s,base,200); /* skip driver name and nickname entirely */
    memcpy(a->s+400,base+400,STATIC_MIN-400);
    /* Omit skin/other strings in the optional tail. */
    if(m->extended)memcpy(a->s+676,base+676,8);
    else memset(a->s+676,0,8);
    return 1;
}
static int sendLine(const char *s){
    DWORD n=0,len=(DWORD)strlen(s);
    return WriteFile(GetStdHandle(STD_OUTPUT_HANDLE),s,len,&n,NULL) && n==len;
}
static int note(const char *status,const char *reason){
    char buf[240];
    snprintf(buf,sizeof(buf),"{\"status\":\"%s\",\"reason\":\"%s\"}\n",status,reason);
    return sendLine(buf);
}
/* Windows 10 1803+ supports high-resolution waitable timers without a global
 * timer-resolution change. Sleep is the fallback for older systems. */
static void waitNext(HANDLE timer,LARGE_INTEGER freq,int64_t *target,int hz){
    LARGE_INTEGER now; QueryPerformanceCounter(&now);
    if(*target<now.QuadPart-freq.QuadPart/hz || !*target) *target=now.QuadPart;
    *target+=freq.QuadPart/hz;
    int64_t dt=*target-now.QuadPart;
    if(dt<=0) return;
    LARGE_INTEGER due; due.QuadPart=-(dt*10000000/freq.QuadPart);
    if(timer && due.QuadPart<0 && SetWaitableTimer(timer,&due,0,NULL,NULL,FALSE)){
        WaitForSingleObject(timer,INFINITE); return;
    }
    Sleep((DWORD)((dt*1000+freq.QuadPart-1)/freq.QuadPart));
}
int main(void){
    Pages m={0}; PitReader pit={0}; Sample sample={0}; Activity life={0}; Json line;
    LARGE_INTEGER freq; QueryPerformanceFrequency(&freq);
    HANDLE timer=CreateWaitableTimerExW(NULL,NULL,2,TIMER_MODIFY_STATE|SYNCHRONIZE);
    int64_t target=0;
    uint64_t remapAt=0,lastGood=0,heartbeat=0;
    int32_t lastState=-1;
    for(;;){
        uint64_t now=GetTickCount64();
        if(!m.p.view || now>=remapAt){
            detach(&m);
            DWORD e=attach(&m);
            if(e){
                closePit(&pit);
                life.have=0; lastState=-1;
                if(e==ERROR_FILE_NOT_FOUND||e==ERROR_PATH_NOT_FOUND){
                    if(!note("off","waiting_for_ac")) break;
                }else if(!note("error",e==ERROR_ACCESS_DENIED?"access_denied":"map_failed")) break;
                Sleep(750); continue;
            }
            if(accRunning()){
                closePit(&pit);
                if(!note("error","unsupported_acc")) break;
                detach(&m); Sleep(1500); continue;
            }
            remapAt=now+5000; lastGood=now;
        }
        if(!snapshot(&m,&sample)){
            if(now-lastGood>500){
                closePit(&pit);
                if(!note("stale","unstable_sample")) break;
                detach(&m); Sleep(250);
            }else Sleep(1);
            continue;
        }
        lastGood=now;
        int32_t state=i32(sample.g+4);
        const char *status=observe(&life,&sample,now);
        if(strcmp(status,"live"))closePit(&pit);
        if(state==0 || state<0 || state>3){
            if(!note(state==0?"off":"error",state==0?"session_inactive":"unexpected_status")) break;
            life.have=0; lastState=-1; detach(&m); Sleep(500); continue;
        }
        if(!strcmp(status,"stale")){
            if(!note("stale","no_updates")) break;
            lastState=-1; detach(&m); Sleep(500); continue;
        }
        if(strcmp(status,"warming") && (state==2 || lastState!=state || now>=heartbeat)){
            const byte_t *extra=state==2?readPit(&pit,now):NULL;
            if(!formatSample(&sample,&line,extra,pit.timer.generation)){
                if(!note("error","frame_too_large")) break;
            }else if(!sendLine(line.bytes)) break;
            heartbeat=now+250; lastState=state;
        }
        waitNext(timer,freq,&target,state==2?60:12);
    }
    closePit(&pit); detach(&m); if(timer) CloseHandle(timer);
    return 0;
}
#endif
