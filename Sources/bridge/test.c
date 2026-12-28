/* Build with cc -std=c11 -O2 -Wall -Wextra test.c -o test and pipe a
 * synthetic sample to stdin. No game data or named mappings are used. */
#include <assert.h>
#include "ACBridge.c"
static void word(byte_t *p,int offset,int32_t n){
    memcpy(p+offset,&n,4);
}
static void fpword(byte_t *p,int offset,float x){
    memcpy(p+offset,&x,4);
}
static void validateSample(const Sample *s){
    unsigned char p[PIT_SIZE]={0};
    word(p,0,2);word(p,4,0x4135504D);word(p,8,168);word(p,12,2);
    word(p,16,7);word(p,20,1);word(p,24,1);word(p,28,1);
    word(p,32,1);word(p,36,0);word(p,40,-1);word(p,44,12);word(p,48,-1);
    fpword(p,52,.25);fpword(p,56,-1);fpword(p,60,2);fpword(p,64,3);
    fpword(p,68,0);word(p,72,4);word(p,164,2);
    PitClock t={0};Json j;Sample stand=*s;
    assert(validPit(p));assert(!observePit(&t,p,0));assert(!observePit(&t,p,20));
    word(p,0,3);assert(!validPit(p));word(p,0,4);assert(!validPit(p));
    word(p,164,4);assert(observePit(&t,p,40));assert(t.generation==1);
    assert(observePit(&t,p,280));assert(!observePit(&t,p,290)); /* 250 ms expiry */
    word(p,0,6);word(p,164,6);assert(observePit(&t,p,310));assert(t.generation==2);
    word(p,0,2);word(p,164,2);assert(!observePit(&t,p,330));
    word(p,16,8);assert(!observePit(&t,p,350));assert(t.generation==4);
    word(p,0,4);word(p,164,4);assert(observePit(&t,p,365));
    assert(formatSample(&stand,&j,p,t.generation));assert(strstr(j.bytes,"\"csp\":null"));
    fpword(stand.p,28,0);word(stand.g,160,1);
    assert(formatSample(&stand,&j,p,t.generation));
    assert(strstr(j.bytes,"\"isChangingTyres\":true,\"isRefueling\":false,\"isRepairing\":null"));
    assert(strstr(j.bytes,"\"tyreSetSerial\":12,\"jumpSerial\":null,\"tyreVirtualKM\":[0.25,null,2,3]"));
    fpword(p,76,68);fpword(p,80,7.5f);fpword(p,84,-.25f);word(p,88,1);fpword(p,92,21);
    word(p,96,1);word(p,100,-1);word(p,104,0);word(p,108,1234);
    fpword(p,112,90);fpword(p,116,NAN);fpword(p,120,87);fpword(p,124,0);
    fpword(p,128,0);fpword(p,132,.5);fpword(p,136,-1);fpword(p,140,-2);
    fpword(p,144,960);word(p,148,45000);word(p,152,80000);word(p,156,63000);word(p,160,1);
    assert(formatSample(&stand,&j,p,t.generation));
    assert(strstr(j.bytes,"\"limit\":68,\"ahead\":7.5,\"right\":-0.25,\"preset\":1,\"planFuel\":21"));
    assert(strstr(j.bytes,"\"planTyres\":true,\"planBody\":null,\"planEngine\":false,\"planSusp\":null"));
    assert(strstr(j.bytes,"\"optimal\":[90,null,87,null],\"suspension\":[0,0.5,null,null],\"engineLife\":960"));
    assert(strstr(j.bytes,"\"winStart\":45000,\"winEnd\":80000,\"simTime\":63000,\"mandatoryDone\":true"));
    fpword(p,76,NAN);fpword(p,80,-9999);word(p,152,100);word(stand.g,284,-1);
    assert(formatSample(&stand,&j,p,t.generation));
    assert(strstr(j.bytes,"\"limit\":null,\"ahead\":null,\"right\":null"));
    assert(strstr(j.bytes,"\"winStart\":null,\"winEnd\":null,\"simTime\":null,\"mandatoryDone\":null"));
    assert(strstr(j.bytes,"\"mandatoryPitDone\":null"));
    Sample unknown=stand;
    word(unknown.g,160,-1);word(unknown.g,276,4);word(unknown.p,248,-1);
    word(unknown.s,596,10);word(unknown.s,600,-1);
    assert(formatSample(&unknown,&j,p,t.generation));
    assert(strstr(j.bytes,"\"limiter\":null,\"inPit\":null,\"inPitLane\":null"));
    assert(strstr(j.bytes,"\"timedRace\":null,\"extraLap\":null,\"mandatoryPitDone\":null"));
    assert(strstr(j.bytes,"\"isChangingTyres\":null"));
    word(stand.g,160,0);
    assert(formatSample(&stand,&j,p,t.generation));assert(strstr(j.bytes,"\"isChangingTyres\":null"));
    word(stand.g,160,1);fpword(stand.p,28,2);
    assert(formatSample(&stand,&j,p,t.generation));assert(strstr(j.bytes,"\"isChangingTyres\":null"));
    word(stand.g,4,3);assert(formatSample(&stand,&j,p,3));assert(strstr(j.bytes,"\"csp\":null"));
    const int bad[][2]={{0,0},{4,1},{8,64},{12,1},{16,0},{20,0},{24,-1},{28,3},{32,11},{36,9},{40,-2},{44,-2},{48,-55},{72,-2},{164,12}};
    for(size_t n=0;n<sizeof(bad)/sizeof(*bad);n++){
        int pos=bad[n][0];int32_t original=i32(p+pos);
        word(p,pos,bad[n][1]);assert(!validPit(p));word(p,pos,original);
    }
    for(int pos=52;pos<=68;pos+=4){
        float original=f32(p+pos);fpword(p,pos,NAN);assert(!validPit(p));
        fpword(p,pos,-.1f);assert(!validPit(p));fpword(p,pos,original);
    }
    assert(validPit(p));
}
int main(void){
    Sample s={0}; Activity a={0}; Json j;
    assert(sizeof(s)==PHYSICS+GRAPHICS+STATIC_SIZE);
    assert(fread(&s,1,sizeof(s),stdin)==sizeof(s));
    assert(!strcmp(observe(&a,&s,0),"warming"));
    assert(!strcmp(observe(&a,&s,10),"warming"));
    s.p[0]++; assert(!strcmp(observe(&a,&s,16),"live"));
    assert(!strcmp(observe(&a,&s,44),"live"));
    assert(!strcmp(observe(&a,&s,1816),"stale"));
    s.g[0]++; assert(!strcmp(observe(&a,&s,2050),"live"));
    s.g[4]=3; assert(!strcmp(observe(&a,&s,2060),"paused"));
    assert(!strcmp(observe(&a,&s,6032),"paused"));
    s.g[4]=1; assert(!strcmp(observe(&a,&s,6040),"replay"));
    s.g[4]=0; assert(!strcmp(observe(&a,&s,6041),"off"));
    s.g[4]=2; s.p[0]--; s.g[0]--;
    validateSample(&s);assert(formatSample(&s,&j,NULL,0)); puts(j.bytes);
    return 0;
}
