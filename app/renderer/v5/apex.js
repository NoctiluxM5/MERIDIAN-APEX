'use strict';
(()=>{
'use strict';
const ok=Promise.all([500,600].map(w=>document.fonts.load(w+' 36px B')));
const stack=(x,y,f)=>{ctx.save();ctx.translate(x,y);f();ctx.restore()};
function poly(pts,col){ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=col;ctx.fill()}
function txt(t,x,y,size=34,col=METAL,a='left',tr=2.65,w=600){type(t,x,y,size,col,a,tr,w)}
const pcol=themeColor;
function caption(t,x,y,size=33,col=METAL,a='left',tr=3.7){txt(t,x,y,size,col,a,tr)}
function lamps(rpm,limit=8000){
 const n=18,l=888,s=l/n,h=51,d=18,Y=42;
 const pct=cl((rpm/limit-.32)/.68), count=round(pct*n);
 for(let dir of [-1,1])stack(960,Y,()=>{
   ctx.scale(dir,1);
   for(let i=0;i<n;i++){
     let x=l-s*i,w=s-7;
     const hot= i<count, last=i==count-1;
     let fill=hot?SIGNAL:pcol('#2C3236','#CFD6DE');
     if(hot&&count==n)fill=INK;
     if(last&&count!==n)fill=pcol('#FFE2CA','#A72F06');
     if(i==n-1){poly([[x,0],[x-d,h],[3,h],[3,0]],fill);continue}
     poly([[x,0],[x-d,h],[x-w-d,h],[x-w,0]],fill)
   }
 });
}

function pedal(side,level,raw=level){
 const active=side===1?SIGNAL:WARN, right=side==1;
 const x=960,y=461,r=265;
 const a=-deg(53),b=deg(42),pos=mix(b,a,raw/100);
 stack(x,y,()=>{
   ctx.scale(side,1);
   arc(0,0,r,a,b,pcol('#292F33','#D4DAE0'),20);
   if(raw>0)arc(0,0,r,pos,b,active,20);
   for(let i=0;i<=20;i++){
     const q=mix(b,a,i/20),major=i%5==0,R=r+21,L=major?(i===0?15:23):10;
     ln(R*cos(q),R*sin(q),(R+L)*cos(q),(R+L)*sin(q),major?METAL:MID,major?4:2);
   }
   ctx.rotate(pos);
   poly([[r-16,0],[r-38,-11],[r-38,11]],level?active:METAL);
 });
 const tx=960+side*277,ty=717;
 let tw=numw(String(level),40,10);
 nums(String(level),tx-14,ty-39,40,level?(right?pcol(SIGNAL,'#C94010'):WARN):METAL,'center',11,10);
 txt('%',tx-14+tw/2+7,ty,33,level?(right?pcol(SIGNAL,'#C94010'):WARN):METAL,'left',0);
 caption(right?'THROTTLE':'BRAKE',tx,764,28,METAL,'center',2.4)
}
function timing(d){
 const green=pcol('#63DFB0','#007758'),delta=d.delta,v=abs(delta).toFixed(3),u=delta<=0?green:WARN;
 caption('DELTA TO BEST',72,312,35);
 let hh=111,ww=numw(v,hh,10);
 nums(v,158,358,hh,u,'left',10,10)
 ln(73,413,133,413,u,10);
 if(delta>0)ln(103,383,103,443,u,10);
 const cx=315,span=243,y=530;
 rect(72,y,486,10,pcol('#292F33','#D4DAE0'));
 for(let i=-10;i<=10;i++){
   const x=cx+i*span/10;
   if(i==0)continue;
   ln(x,y+20,x,y+(i%5?29:37),i%5?MID:METAL,i%5?1.8:3)
 }
 const w=cl(delta/.5,-1,1)*span;
 rect(cx,y,w,10,u);ln(cx+w,y-8,cx+w,y+16,u,5);
 ln(cx,y-7,cx,y+39,INK,3)
 caption('LAP TIME',72,661,35);
 nums(d.current,72,701,82,INK,'left',10,9)
}
function gt(x,y,s,drawWheels=true){
 stack(x,y,()=>{
 ctx.scale(s,s);
 const light=DisplayTheme.light;
 const body=pcol('#252B30','#D7DEE4'),edge=pcol('#A6B0B5','#5C6974'),fine=pcol('#62707B','#8A97A1'),glass=pcol('#0D1114','#B4BFC9');
 function P(p,color,w=0){shape(p,0,0,1,color,w)}
 const mirror=f=>{for(let sign of [-1,1]){ctx.save();ctx.scale(sign,1);f();ctx.restore()}};
 mirror(()=>{
   P('M0 -192Q32 -192 53 -185Q73 -180 81 -158L88 -113L86 -68L80 -47L82 35L90 66L93 116L90 153Q88 175 60 184Q35 190 0 191Z',body);
   P('M0 -192Q32 -192 53 -185Q73 -180 81 -158L88 -113L86 -68L80 -47L82 35L90 66L93 116L90 153Q88 175 60 184Q35 190 0 191',edge,2.4);
   P('M0 -183C22 -183 61 -181 74 -164L72 -156Q51 -168 0 -168',fine,1.6);
   P('M46 -160L67 -155L76 -136L70 -132L53 -148Z',edge);
   P('M0 -155L39 -155Q46 -143 52 -129L57 -83M0 -95Q36 -95 61 -82L73 -51L75 37L64 88L57 132H0',fine,1.7);
   P('M10 -144L39 -144L34 -119L13 -112Z',glass);
   P('M0 -85Q40 -85 60 -73L49 -23Q22 -31 0 -30',glass);
   P('M0 -85Q40 -85 60 -73L49 -23Q22 -31 0 -30',edge,2);
   P('M66 -60 L70 31L53 75L55 -9Z',glass);
   P('M66 -60 L70 31L53 75L55 -9Z',fine,1.6);
   P('M79 -43L96 -49Q105 -49 104 -39L82 -32Z',body);
   P('M79 -43L96 -49Q105 -49 104 -39L82 -32Z',edge,2);
   P('M0 -20Q28 -20 47 -14L45 51L0 54',fine,1.7);
   P('M0 60L42 59L53 120H0',glass);
   P('M0 60L42 59L53 120H0',fine,1.8);
   for(let i=0;i<3;i++)ln(59,98+i*8,77,82+i*8,fine,2);
   P('M68 73L80 49M81 10L81 -12',edge,2);
   P('M57 153L68 165L42 177',edge,3);
   P('M24 140V172M29 140V172',edge,2);
   P('M0 148 L93 146V164L0 162',glass);
   P('M0 148 L93 146V164L0 162',edge,2.3);
   ln(93,142,93,167,edge,4)
   if(drawWheels)for(let [Y,R] of [[-108,88],[99,93]]){
    rect(R-11,Y-30,13,60,pcol('#E5E7E6','#27323B'))
   }
 });
 Meridian.emblem(ctx,0,16,19,SIGNAL,1,0,17);
 });
}
// Only the recorded demo has a known wheel-service schedule. The AC bridge
// does not report individual releases or locks. Never infer them from a stop.
const frontLock=1990/60,rearLock=2025/60;
// Stop animations are projections of the sample. They never advance the
// service state, calculate a completion percentage or send vehicle commands.
function work(d,key){
 if(d.status!=='live'||d.flag||d.penaltyTime>0||d.parked||d.finished||!d.hasPit||
    d.pitStopSeconds==null||!d.demo&&(!d.inPit||d.v==null||d.v>=1.5))return null;
 const s=d.service,kind=s?.[key];
 if(kind!=='active'&&kind!=='done')return null;
 const stem=key==='tyres'?'tyre':key;
 const at=s[stem+'At'];
 if(!Number.isFinite(at)||at>d.t+.001)return null;
 const start=s[stem+'Start'];
 const seen=Number.isFinite(start)&&start<=at;
 const done=kind==='done',a=age(d.t,at),elapsed=seen?age(d.t,start):a;
 const k=smo(elapsed,0,.29)*(done?1-smo(a,1.28,1.72):1);
 if(!k)return null;
 const lock=done?(seen?soft(a,0,.21):1):0;
 return {k,done,lock,a,elapsed,seen,col:color(SIGNAL,green,lock)}
}
function tyreMotion(d){
 if(d.demo&&d.pitStopSeconds!=null){
  const k=smo(d.t,30.08,30.5)*(1-smo(d.t,34.86,35.32));
  return k?{k,lock:soft(d.t,rearLock,rearLock+.22)}:null
 }
 return work(d,'tyres')
}

// Scan the car drawing only. A repair can overlap both tyre and fuel work.
function bodyScan(d){
 const r=work(d,'repair');
 if(!r)return;
 const {k,lock,col,elapsed}=r;repairZones(d,r);
 const u=.5-.5*cos(elapsed*3.12),y=mix(414,732,u);
 const hull=new Path2D('M1605 385 Q1677 385 1680 436 L1685 492 L1675 530 L1675 612 L1690 674 L1686 720 Q1682 756 1605 766 Q1528 756 1524 720 L1520 674 L1535 612 L1535 530 L1525 492 L1530 436 Q1533 385 1605 385Z');
 isolate(k*(1-lock),()=>{
   ctx.clip(hull);
   rect(1512,y-48,186,96,ramp(0,y-48,0,y+48,[[0,'#FF612D00'],[.5,'#FF612D62'],[1,'#FF612D00']]));
   rect(1512,y-1.5,186,3,'#FFAB7A')
 });
 isolate(k*lock*(d.service?.zones ? 0:.75),()=>{ctx.strokeStyle=col;ctx.lineWidth=3;ctx.stroke(hull)})
}
function repairLabel(d){
 const r=work(d,'repair');
 if(!r)return;
 const {k,lock,elapsed,col}=r;
 isolate(k,()=>stack(-16*(1-k),0,()=>{
  shape('M-17 11 L-4 -2 C-9 -12 0 -22 9 -19 L2 -12 L4 -5 L11 -4 L18 -11 C21 -2 12 7 3 4 L-10 18 Q-14 21 -18 17 Q-21 14 -17 11Z',94,579,1,col,3.8);
  txt('REPAIR',136,592,35,col,'left',3.2);
  isolate(1-soft(lock,0,.50),()=>{
   for(let i=0;i<6;i++){
    const x=393+28*i;
    const w=.2+.8*bell(i-(-2+9*frac(elapsed/1.45)),1.3);
    poly([[x,591],[x+9,566],[x+23,566],[x+14,591]],color(HAIR,SIGNAL,w))
   }
  });
  isolate(soft(lock,.50,1),()=>shape('M-16 -1 L-6 10 L17 -14',536,580,1,green,5.5))
 }))
}
function fuelCell(d){
 const f=work(d,'fuel'),k=f?.k||0;
 const ordinary=()=>{if(!fuelRange(d))caption('FUEL',1599,936,32)};
 if(!k)ordinary();
 else{
  changes(k,ordinary,()=>{
   txt('REFUEL',1599,936,31,f.col,'left',2.25);
   const added=d.service.litres;
   if(Number.isFinite(added)&&added>=.05&&added<=5000)
    type('+'+added.toFixed(1),1848,936,33,f.col,'right',1,600,'B',102);
   else if(f.lock) isolate(f.lock,()=>shape('M-15 0L-5 11L16 -12',1830,924,1,green,5))
  },14);
  isolate(k,()=>{
   const x=1599,w=249,y=1051;
   rect(x,y,w,6,color('#512A1D',green,f.lock));
   isolate(1-f.lock,()=>{
    const a=x-96+(w+192)*frac(f.elapsed/1.10);
    clip(x,y-2,w,10,()=>{
      rect(a-94,y,94,6,ramp(a-94,0,a,0,[[0,'#FF612D00'],[.9,SIGNAL],[1,'#FFE1BA']]));
      rect(a-5,y-2,5,10,'#FFE1BA')
    })
   })
  })
 }
 // The displayed litres are always the measured total, even during transfer.
 value(d.fuel,1599,969,61,195,k?color(INK,f.col,.58*k):INK);
 txt('L',1840,1028,43,METAL,'right',0)
}

function repairZones(d,r){
 const m=d.service?.zones||0;
 if(!m)return;
 const {k,lock,elapsed,col}=r;
 const areas=[
  'M1531 467L1538 414Q1545 369 1605 369Q1665 369 1672 414L1679 467',
  'M1527 673L1529 739Q1549 777 1605 777Q1661 777 1681 739L1683 673',
  'M1524 498Q1514 578 1524 645',
  'M1686 498Q1696 578 1686 645',
  'M1568 548H1642V604H1568Z',
  'M1554 458H1656M1554 680H1656'
 ];
 for(let i=0;i<6;i++)if(m&(1<<i)){
  const v=.52+.48*cos(elapsed*6+i);
  const path=areas[i];
  isolate(k*(1-lock)*(.06+.14*v),()=>shape(path,0,0,1,col,20));
  isolate(k*(.67+.33*v),()=>shape(path,0,0,1,col,4.7))
 }
}
// Bit order FL, FR, RL, RR. No per-wheel icon is earned by an aggregate
// compound string or the pit menu. A direct operation alone lights the halo.
function liveWheel(j,side,q){
 const front=j<2,y=575+(front?-108:99)*1.075;
 const x=1605+side*((front?88:93)-4.5)*1.075,cx=1605+side*191;
 const {k,col,lock,elapsed}=q;
 const shift=29*smo(elapsed,.01,.25)*(1-lock);
 rect(x-7,y-32.25,14,64.5,'#101418');
 rect(x-7+side*shift,y-32.25,14,64.5,color('#E5E7E6',col,k));
 isolate(soft(k,.18,1),()=>stack(0,15*(1-k),()=>{
  const start=elapsed*4.1-PI*.5;
  arc(cx,y,43,0,TAU,'#323A3F',5);
  if(lock>=1)arc(cx,y,43,0,TAU,green,5.5);
  else arc(cx,y,43,start,start+TAU*mix(.32,1,lock),col,5.5);
  isolate(1-lock,()=>txt(['FL','FR','RL','RR'][j],cx,y+11,32,INK,'center',1.3));
  isolate(lock,()=>shape('M-17 0L-5 12L18 -14',cx,y,.78+.22*lock,green,6))
 }))
}
function tyres(d,warm=false){
 const t=d.t,z=d.p5||{},job=tyreMotion(d),k=job?.k||0,s=d.service;
 const mask=d.demo&&k?15:(s?.mask||0)&15;
 const normal=()=>{
   if(warm)caption5('WARM UP',1362,312,34,'#91CFFF','left',230);
   else caption('TYRES',1362,312,35);
   txt('°C',1711,312,35,INK,'right',1.8);ln(1735,315,1746,286,MID,2.5);txt('PSI',1848,312,35,DIM,'right',2.4)
 };
 if(!k)normal();
 else changes(k,normal,()=>{
   caption('TYRES',1362,312,35);
   const label=mask===3?'FRONT FITTED':mask===12?'REAR FITTED':mask===15?'FITTED':'COMPOUND';
   changes(job.lock,()=>txt('CHANGE',1848,312,34,SIGNAL,'right',3.1),()=>caption5(label,1848,312,34,green,'right',300),14)
 },17);
 gt(1605,575,1.075,!(k&&mask));bodyScan(d);
 if(k&&!mask&&!job.done){
   const y=mix(399,755,.5-.5*cos(job.elapsed*3.05));
   for(const side of [-1,1])isolate(k,()=>rect(1605+side*125-3,y-22,6,44,SIGNAL))
 }
 for(let j=0;j<4;j++){
  const side=j%2?1:-1,cx=1605+side*185,cy=j<2?455:685;
  const [q,p]=d.tyres[j],thermal=q!=null?String(q):'--',tempH=thermal.length>2?44:63;
  const track=warm&&(z.warmMask&(1<<j))&&fin(q)&&z.optimal?.[j]>0;
  const cold=track?soft(z.optimal[j]-q,3,16):0,hot=track?soft(q-z.optimal[j],8,24):0;
  const hue=color(color(INK,'#82C9FD',cold),SIGNAL,hot);
  const affected=!!(mask&(1<<j));
  // Only measured corners move. The same order is reproduced after a delayed mobile join.
  const when=s?.wheelAt?.[j],late=!job?.seen,at=fin(when)?when:s?.tyreAt;
  const delay=.045*(j%2)+(j>1&&mask===15&&when===s?.wheelAt?.[0] ? .065:0);
  const elapsed=max(0,(fin(at)?t-at:job?.elapsed||0)-delay);
  const local=d.demo?k:affected?k*soft(elapsed,0,.2):0;
  isolate(1-soft(local,0,.65),()=>stack(0,-local*18,()=>{
   nums(thermal,cx-8,cy-51+63-tempH,tempH,hue,'center',11,11);
   arc(cx+48,cy-43,7,0,TAU,hue,3.5);
   nums(p??"--",cx,cy+34,p?.length>4?30:40,METAL,'center',11,11);
   if(!track&&warm&&(z.warmMask&(1<<j))&&fin(q)&&fin(z.warmBase?.[j])){
    const step=round(q-z.warmBase[j]);
    caption5((step>0?'+':'')+step+' °C',cx,cy+116,29,METAL,'center',147,1.2)
   }
   if(track){
    const x=cx-58,y=cy+98;
    rect(x,y,116,5,HAIR);rect(x+50,y-1,16,7,'#7A9596');
    rect(x+cl(58+(q-z.optimal[j])*2.75,3,113)-3,y-6,6,17,hue)
   }
  }));
  if(k&&d.demo)serviceWheel(j,t,side,k);
  else if(k&&affected){
   const preserved=job.done&&fin(s?.tyreExtendedAt)&&fin(when)&&when<s.tyreExtendedAt-.15&&!!(s?.previousMask&(1<<j));
   const u=preserved?1:job.done?soft(min(elapsed,job.a-delay),late?.16:.03,late?.43:.31):0;
   liveWheel(j,side,{k:local,elapsed,lock:u,col:color(SIGNAL,green,u)})
  }else if(k&&mask){
   const wx=1605+side*((j<2?88:93)-4.5)*1.075,wy=575+(j<2?-108:99)*1.075;
   rect(wx-7,wy-32,14,64,'#E5E7E6')
  }
 }
}

function serviceWheel(j,t,side,k){
 const front=j<2,r=front?88:93,y=575+(front?-108:99)*1.075;
 const x=1605+side*(r-4.5)*1.075,cx=1605+side*191;
 const release=30.54+.26*j,lock=front?frontLock:rearLock;
 const off=smo(t,release+.07,release+.545),on=smo(t,lock-.462,lock-.035);
 const confirm=soft(t,lock,lock+.15),active=soft(t,release-.055,release+.065);
 const shade=color(SIGNAL,green,confirm);
 const rubber=pcol('#E5E7E6','#27323B');
 rect(x-7,y-32.25,14,64.5,'#101418');
 const travel=31;
 isolate(1-soft(off,.78,1),()=>rect(x-7+side*travel*off,y-32.25,14,64.5,color(rubber,SIGNAL,active)));
 isolate(soft(t,lock-.62,lock-.46),()=>rect(x-7+side*travel*(1-on),y-32.25,14,64.5,color(rubber,shade,k)));
 isolate(soft(k,.34,1),()=>stack(0,18*(1-k),()=>{
  const p=cl((t-release+.055)/(lock-release+.055));
  arc(cx,y,43,0,TAU,'#323A3F',5);
  if(p>=1)arc(cx,y,43,0,TAU,shade,5.5);
  else arc(cx,y,43,-PI/2,-PI/2+TAU*p,shade,5.5);
  isolate(1-confirm,()=>txt(['FL','FR','RL','RR'][j],cx,y+11,32,INK,'center',1.3));
  isolate(confirm,()=>shape('M-17 0L-5 12L18 -14',cx,y,.78+.22*confirm,green,6));
 }))
}

const green='#61DEB1';

function fmt(q){let k=round(q*1000);return floor(k/60000)+':'+pad(floor(k/1000)%60)+'.'+pad(k%1000,3)}

function changes(p,old,newer,h=46){
 if(p<1)isolate(1-soft(p,0,.56),()=>stack(0,-p*h,old));
 if(p>0)isolate(soft(p,.44,1),()=>stack(0,(1-p)*h,newer))
}
function wide(t,x,y,h,col=INK,align='left',track=20,weight=9,width=1600,k=1){
 if(!HorizonFace(t,x,y,h,width,col,align,track,weight,k))type(t,x,y,h*1.4,col,align,h*.06,600,'B',width)
}

function checks(x,y,r,n,m,k,light=INK){
 stack(x,y,()=>{
 for(let a=0;a<n;a++)for(let b=0;b<m;b++){
   if((a+b)%2==0){
    const z=soft(k*(n+m+2)-a-b,0,2.6);
    if(z>0)rect(r*(a+1-z),r*b,r*z+.1,r+.1,light)
   }
 }
 })
}

// AC only. Live readings never pass through the preview tape.
const host=window.monitor, mobile=document.body.dataset.device==='mobile';

let current=null, lastRx=0,show=true,repaint=true,layout='',shown=false,lastPaint=0,lastFrame=0,frameCount=0;
let before=null,detail='',detailAt=0,savedDetail=null,oldLeft=null,tag='',tagAt=0;
function resetAnimation(){
 before=savedDetail=oldLeft=null;lastDetail='';tag=detail='';detailAt=tagAt=0
}
const age=(t,at)=>at==null?Infinity:max(0,t-at);
const warning=d=>d.status==='live'&&!!((d.flag&&d.flag!==5)||d.penaltyTime>0);


function fit(){
 const edge=document.getElementById('limits'),css=edge&&getComputedStyle(edge);
 const pad=key=>css?parseFloat(css[key])||0:0;
 const x=pad('paddingLeft'),y=pad('paddingTop'),W0=innerWidth-x-pad('paddingRight'),H0=innerHeight-y-pad('paddingBottom');
 const rot=mobile&&W0<H0?(window.mobileTurn?.()||1):0;
 const w=Math.max(20,Math.min(rot?H0:W0,(rot?W0:H0)*16/9)),h=w*9/16;
 const px=Math.min(2560,Math.round(w*Math.min(2.6,devicePixelRatio||1)/16)*16);
 const next=[x,y,W0,H0,px,rot].join('/');
 if(next===layout)return;layout=next;
 c.width=px;c.height=px*9/16;
 Object.assign(c.style,{left:(x+W0/2)+'px',top:(y+H0/2)+'px',width:w+'px',height:h+'px',transform:'translate(-50%,-50%) rotate('+(rot*90)+'deg)'});
 repaint=true
}
function nm(x){return (x||'').replace(/^ks_/i,'').replace(/[-_]+/g,' ').trim().toUpperCase()}
function value(v,x,y,h,w=480,col=INK,align='left',weight=10.8){
 const f=v==null||v==='--'||v===''?'--':String(v),size=Math.min(h,h*w/(numw(f,h,9)||1));
 nums(f,x,y+(h-size)*.5,size,col,align,weight,9)
}

function coreAC(d,p){
 for(let side of [-1,1]){
  const level=side<0?d.brake:d.gas;
  pedal(side,level??0,side>0?(d.rawGas??level??0):(level??0));
  if(level==null){rect(960+side*277-98,665,196,60,BG);value(null,960+side*277,680,40,110,DIM,'center')}
 }
 const top=307-6*p,gh=300-171*p;
 if(d.gear===0||d.gear===-1)wide(d.gear===0?'N':'R',960,top+gh*.927,gh*.854,INK,'center',5,12,350);
 else value(d.gear,960,top,gh,366,INK,'center',13);
 value(d.speed,960,660-141*p,105+101*p,325,INK,'center',11.4);
 txt('KM/H',960,823-19*p,34,METAL,'center',4)
}
function footAC(d){
 rect(72,862,1776,2,HAIR);
 for(let x of [336,648,1097,1547])rect(x,911,2,113,HAIR);
 const pair=(x,key,a,b)=>{
   caption(key,x,936,32);value(a==null?null:pad(a),x,969,61,104,INK,'left',11.5);
   if(b!=null){ln(x+118,1029,x+134,972,MID,3);value(pad(b),x+151,987,42,88,METAL)}
 };
 pair(72,'POSITION',d.finishPos??d.pos,d.cars);pair(383,'LAP',d.lap,d.totalLaps);
 caption('LAST LAP',699,936,32);value(d.last,699,969,61,370);
 caption('BEST LAP',1148,936,32);value(d.best,1148,969,61,370,d.last&&d.last!=='--'&&d.last===d.best?green:INK);
 fuelCell(d)
}

function splits(d){
 const all=d.sectors||[],start=Math.max(0,Math.min(all.length-3,(d.sec||1)-2));
 caption('SECTORS',1362,312,35);txt('VS BEST',1848,312,30,METAL,'right',3);
 for(const [j,s] of all.slice(start,start+3).entries()){
  const y=363+j*159,ink=s.active?SIGNAL:s.done?INK:MID;
  type('S'+s.n,1362,y+47,37,ink,'left',1,600,'B',73);
  value(s.seconds?.toFixed(3),1441,y+7,47,195,s.active||s.done?INK:MID);
  const diff=s.delta;
  if(diff!=null&&diff>0)txt('+',1848-min(163,numw(diff.toFixed(3),35,9))-12,y+49,37,WARN,'right',0);
  value(diff?.toFixed(3),1848,y+17,35,diff>0?163:195,diff==null?MID:diff<=0?green:WARN,'right');
  rect(1362,y+91,486,6,HAIR);
  const w=s.done?486:s.active&&s.best&&s.seconds?486*cl(s.seconds/s.best):0;
  if(w)rect(1362,y+91,w,6,s.active?SIGNAL:diff==null?METAL:diff<=0?green:WARN);
  if(s.active&&w)rect(1362+w-3,y+82,6,23,SIGNAL)
 }
}

// Normalized GT envelope. Both wheels are instances of the same geometry.
const axle=[241,933],cy=244,R=93,rr=71;
function ramp(x,y,w,h,pairs){
 const g=ctx.createLinearGradient(x,y,w,h);
 for(let [stop,color] of pairs)g.addColorStop(stop,color);
 return g;
}
function segment(path,paint,width=0){
 const p=new Path2D(path);
 if(width){ctx.lineWidth=width;ctx.strokeStyle=paint;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke(p)}
 else {ctx.fillStyle=paint;ctx.fill(p)}
}
function silhouette(light=0){
 // A single crown from the front splitter to the ducktail. The rear wing
 // has one swan-neck in side elevation. Leave the flanks in negative space.
 const roof='M15 271 Q8 211 54 191 C79 180 92 141 143 131 C237 112 288 125 365 111 C442 72 510 23 578 14 C689 -2 764 16 864 52 C935 77 1015 112 1091 116 L1151 114 Q1158 114 1152 121 L1135 142';
 const shell=roof+' Q1166 156 1164 215 L1138 271 L1044 293 L93 301 L7 300 L18 276 Z';
 const fade=ramp(0,0,1174,0,[[0,'#51596000'],[.07,'#899196'],[.24,'#D3DADD'],[.5,INK],[.77,'#D9DEDC'],[1,'#7F8A90']]);
 ctx.save();ctx.clip(new Path2D(shell));
 rect(0,0,1200,311,ramp(0,9,0,271,[[0,'#2A3034'],[.25,'#191E21'],[.52,'#111518'],[1,BG]]));
 for(const x of axle)dot(x,cy,R+11,BG);
 ctx.restore();
 segment('M990 96 L1031 36 Q1039 24 1059 23 L1114 20 L1112 30 L1069 34 Q1054 34 1047 45 L1014 104 Z',ramp(1010,90,1055,8,[[0,'#757F84'],[1,'#B9C2C5']]));
 segment('M993 97 L1033 36 Q1041 24 1060 24 L1121 20','#C6CDCE',3.2);
 segment('M1030 108 L1076 33 L1085 35 L1042 111Z','#586165');
 segment('M1052 24 L1196 9 L1182 46 Q1166 53 1097 50 L1052 32Z',ramp(1104,10,1104,52,[[0,'#A5ADAF'],[.44,'#60696F'],[1,'#292F32']]));
 segment('M1052 24 L1195 9 L1182 46',ramp(1071,0,1195,0,[[0,'#B7C1C4'],[.85,INK],[1,'#A8B0B2']]),4.2);
 segment(roof,fade,5);
 if(light>0&&light<1){
   const a=-180+1580*light;
   segment(roof,ramp(a-245,0,a+245,0,[[0,'#FFFFFF00'],[.5,'#FFFEF5'],[1,'#FFFFFF00']]),6.3)
 }
 segment('M53 193 Q90 174 108 147 Q96 179 53 193Z',INK);
 segment('M1051 146 L1154 137 L1145 147Z',SIGNAL);
 segment('M4 304 L145 304 M337 304 L837 304 M1030 300 Q1104 293 1151 262',ramp(0,0,1150,0,[[0,'#657079'],[.19,'#3D464B'],[.45,'#30373C'],[.8,'#42494D'],[1,'#69727700']]),3.5);
}
function wheel(x,fade=1){
 isolate(fade,()=>{
   dot(x,cy,R,'#090B0D');
   arc(x,cy,R,0,TAU,'#363F45',2.8);
   arc(x,cy,rr,0,TAU,ramp(x,cy-rr,x,cy+rr,[[0,'#B4BFC2'],[1,'#677076']]),4.4);
 })
}
function carAt(x,y,scale,k,light){
 stack(x,y,()=>{
  ctx.scale(scale,scale);
  silhouette(light);
  for(let i=0;i<2;i++)wheel(axle[i],i===1?1-k:1)
 });
}

function brand(){
 Meridian.emblem(ctx,106,177,35,SIGNAL,1,0,12);Meridian.word(ctx,285,177,24.5,INK,1,6);
 ln(446,194,458,160,MID,2.5);txt('APEX',483,190,38,INK,'left',5)
}

function tagPit(name){
 const x=1848,w=344;
 rect(x-w,137,w,79,'#2E1912');rect(x-w,137,8,79,SIGNAL);
 txt(name,x-w/2+5,190,42,SIGNAL,'center',4);
}

function opening(d,t){
 const fade=smo(t,2.02,2.76),settled=soft(t,3.21,3.78);
 const base=1.215,X=960-600*base,Y=334;
 brand();
 isolate(1-soft(t,2.27,2.9),()=>{
   txt('ASSETTO CORSA',1848,190,38,METAL,'right',6);
   let signal=smo(t,.2,1.15);
   const anim=soft(t,.1,1);
   rect(72,862,1776,2,HAIR);
   for(let s of [-1,1]){
    let edge=72+888*(s+1);
    rect(edge,861,-s*780*signal,4,ramp(edge,0,edge-s*780,0,[[0,'#30383D00'],[.84,'#A34324'],[1,SIGNAL]]))
   }
   rect(875,832,170,65,BG);
   Meridian.emblem(ctx,960,863,40,SIGNAL,anim,0,11);
   isolate(.58+.42*anim,()=>txt('TELEMETRY ONLINE',960,986,37,INK,'center',7));
 });
 const shift=194*fade;
 const carX=X-shift;
 isolate(1-fade,()=>{
  stack(carX,Y,()=>{ctx.scale(base,base);silhouette(smo(t,0,1.98));wheel(axle[0])})
 });
 const wheelX=carX+axle[1]*base,wheelY=Y+cy*base;
 const a=smo(t,2.75,3.64);
 const xx=mix(wheelX,960,a),yy=mix(wheelY,461,a),radius=mix(rr*base,265,a);
 isolate(1-fade,()=>{dot(wheelX,wheelY,R*base,BG);arc(wheelX,wheelY,R*base,0,TAU,'#363F45',2.8*base)});
 if(t<3.77){
   const q=smo(t,2.85,3.63);
   const col=ramp(xx,yy-radius,xx,yy+radius,[[0,color('#B4BFC2','#292F33',q)],[1,color('#677076','#292F33',q)]]);
   if(!q)arc(xx,yy,radius,0,TAU,col,4.4*base);else for(const side of [-1,1])stack(xx,yy,()=>{
     ctx.scale(side,1);arc(0,0,radius,mix(-PI/2,-deg(53),q),mix(PI/2,deg(42),q),col,mix(4.4*base,20,q))
   })
 }
 instruments(d,soft(t,2.78,3.4));
 isolate(soft(t,3,3.49),()=>statusTag(d,t));
 isolate(soft(t,3.49,3.75),()=>coreAC(d,0));
 isolate(settled,()=>{leftPanel(d,t);rightPanel(d);footAC(d)});
}

function cue(p,life){
 if(life<=0)return;
 for(const s of [-1,1]){
  const x=960+s*888;
  const end=960+s*(888-822*p);
  const r=ramp(x,0,end+s*.01,0,[[0,'#FF612D00'],[.62,'#FF612D2A'],[.93,'#FF612DC0'],[1,SIGNAL]]);
  isolate(life,()=>rect(x,860,end-x,6,r))
 }
 const h=soft(p,.73,1);
 if(h>0)isolate(h*life,()=>{rect(900,834,120,56,BG);Meridian.emblem(ctx,960,862,35,SIGNAL,1,0,14)})
}
function grip(k,shorten=0){
 if(!k)return;
 for(let u of [-1,1])for(let v of [-1,1]){
   stack(1605+u*(117+29*(1-k)),575+v*(200+28*(1-k)),()=>{
    ctx.scale(u,v);isolate(k,()=>{
     segment('M-55 0L-18 0L0 -28L0 '+(-63+22*shorten),SIGNAL,6);
    });
   });
 }
}

function seconds(s,lab,y,h,col){
 caption(lab,72,y,35);const f=s.toFixed(2);
 value(f,72,y+47,h,407,col);
 txt('S',72+min(407,numw(f,h,9))+16,y+45+h,40,METAL,'left',0);
}

function record(a){
 if(a<0||a>1.8)return;
 const p=soft(a,.12,.92),glide=1-soft(a,.98,1.65),opacity=soft(a,.07,.4)*glide;
 let x=705+765*p,y=862;
 isolate(opacity,()=>{
  rect(x-248,y-2,248,6,ramp(x-248,y,x,y,[[0,'#61DEB100'],[1,green]]));
  poly([[x-2,y-8],[x+8,y-8],[x-2,y+8],[x-12,y+8]],green)
 })
}

// Stored timestamps are relative to the current AC session, not the display's
// connection. A phone joining halfway through a stop catches up immediately.
function idle(d,t){
 brand();
 txt('ASSETTO CORSA',1848,190,38,METAL,'right',6);
 const s=1.215;
 carAt(960-600*s,334,s,0,0);
 rect(72,862,1776,2,HAIR);
 const error={bridge_error:'CHECK ACBRIDGE.EXE',unsupported_acc:'ASSETTO CORSA ONLY',access_denied:'CHECK GAME PERMISSIONS',map_failed:'SHARED MEMORY UNAVAILABLE',timeout:'TELEMETRY TIMEOUT',no_updates:'TELEMETRY PAUSED',unstable_sample:'WAITING FOR TELEMETRY'}[d?.reason];
 const paused=d?.status==='paused';
 dot(84,940,10,error?WARN:color('#793D23',SIGNAL,.5+.5*sin(t*2.4)));
 type(paused?'PAUSED':error||'WAITING FOR SESSION',120,954,47,INK,'left',3.4,600,'B',953);
 const msg=mobile?'MOBILE LINK   /   READY':host.hud?'HUD   /   16 : 9':'M   /   MOBILE         H   /   PIN         D   /   DEMO';
 txt(msg,1845,952,32,METAL,'right',2.5);
 txt('APEX   /   P5',121,1017,28,DIM,'left',3.6)
}
function instruments(d,k=1){
 isolate(k,()=>{
  const m=limit5(d);
  if(m&&d.v!=null&&d.pitStopSeconds==null)limitBar(d,m);
  else if(d.maxRpm&&d.rpm!=null)lamps(d.rpm,d.maxRpm);else lamps(0);
  value(d.rpm,911,141,62,211,INK,'center',10);txt('RPM',1026,202,34,METAL,'left',2)
 })
}
function statusTag(d,t){
 const flag=d.status==='live'?[null,['BLUE FLAG','#459FFF'],['YELLOW FLAG','#FFD34C'],['BLACK FLAG',INK],['WHITE FLAG',INK],!d.finished&&['CHEQUERED',INK],['PENALTY',WARN]][d.flag]:null;
 const caution=flag||(d.status==='live'&&d.penaltyTime>0&&['PENALTY',WARN]);
 if(caution){
   tag=caution[0];
   rect(1340,131,508,92,caution[1]);
   if(d.flag===3)rect(1344,135,500,84,BG);
   type(tag,1594,192,45,d.flag===3?INK:BG,'center',3,600,'B',470);return
 }
 if(d.status==='live'){
  if(raceInfo(d,t))return;
  if(d.parked&&!d.finished){tag='PIT BOX';txt(tag,1848,190,38,METAL,'right',4);return}
  if(d.hasPit||d.phase==='pitExit'){
   const label=d.hasPit?d.parked?'GARAGE':d.pitStopSeconds!=null?'PIT STOP':'PIT LANE':'PIT EXIT';
   tag=label;tagPit(label);return
  }
  if(d.finished){
   checks(1511,143,33,4,2,soft(age(t,d.finishedAt),0,.29));
   txt('FINISH',1848,190,39,INK,'right',3.6);return
  }
 }
 const name={paused:'PAUSED',replay:'REPLAY',outLap:'OUT LAP',finalLap:'FINAL LAP'}[d.phase]||
  ['PRACTICE','QUALIFY','RACE','HOTLAP','TIME ATTACK','DRIFT','DRAG'][d.session]||'DRIVE';
 if(tag!==name){tagAt=tag&&before?t:t-.25;tag=name}
 const h=d.sec&&d.sectorCount;
 const dy=d.status==='live'&&!d.finished?(1-out(t,tagAt,tagAt+.19))*21:0;
 clip(1180,120,670,105,()=>type(name,h?1630:1846,190+dy,39,d.phase==='finalLap'?SIGNAL:INK,'right',3.3,600,'B',454));
 if(h){
  const n=d.sectorCount;
  if(n<=6){for(let k=0;k<n;k++)rect(1672+180/n*k,171,180/n-6,12,k===d.sec-1?SIGNAL:HAIR)}
  else txt('S'+d.sec,1846,190,36,SIGNAL,'right')
 }
}
function trackPanel(d){
 if(d.delta!=null&&abs(d.delta)<10&&d.current!=='--'&&d.current?.length<=8){timing(d);return}
 const delta=d.delta!=null;
 caption(!delta&&d.outLap?'LAP STATUS':'DELTA TO BEST',72,312,35);
 if(d.outLap&&!delta)wide('OUT',72,477,106,INK,'left',13,10,473);
 else if(delta&&d.delta>0){txt('+',72,451,85,WARN);value(d.delta.toFixed(3),146,358,111,410,WARN)}
 else value(delta?d.delta.toFixed(3):null,72,358,111,484,delta?green:METAL);
 rect(72,530,484,6,HAIR);if(d.progress!=null)rect(72,530,484*d.progress,6,SIGNAL);
 caption('LAP TIME',72,661,35);value(d.current,72,701,82,486)
}
function limitBar(d,limit){
 const near=cl((d.v/limit-.57)/.43),over=d.v>limit+.05;
 const bright=over?'#FF4144':SIGNAL;
 const n=18,unit=888/n;
 for(let dir of [-1,1])stack(960,42,()=>{
  ctx.scale(dir,1);
  for(let i=0;i<n;i++){
   let x=888-unit*i,w=unit-7;
   const lit=cl(near*n-i);
   const tint=color('#2C3236',bright,lit);
   const fill=!over&&i===n-1&&d.v>=limit-.75?'#FFE2CA':tint;
   const path=[[x,0],[x-18,51],[i===n-1?3:x-w-18,51],[i===n-1?3:x-w,0]];
   poly(path,fill)
  }
 })
}
function limiter(d,compact){
 const known=d.limiterKnown!==false,name=known?(d.limiter?'ON':'OFF'):'N/A',ink=!known?METAL:d.limiter?green:INK;
 const m=limit5(d),over=m&&d.v!=null&&d.v>m+.05;
 const labelY=compact?663:312;
 caption('PIT LIMITER',72,labelY,35);
 if(m!=null){
  const u=soft(age(d.t,d.p5.limitAt),0,.25);
  isolate(u,()=>{
   if(!compact&&fin(d.v)){
    const delta=+(d.v-m).toFixed(1);
    caption5((delta>0?'+':'')+delta.toFixed(1)+' KM/H',557,586,32,over?WARN:METAL,'right',280,1.5)
   }
   const fmt=m.toFixed(m%1===0?0:1);const base=compact?784:474,h=compact?73:103;
   caption5('KM/H',557,labelY,31,over?WARN:METAL,'right',133,2.1);
   value(fmt,557,base-h,h,205,over?WARN:INK,'right');
   ln(321,base,337,base-h,MID,3);
  })
 }
 wide(name,72,compact?784:474,compact?73:m!=null?99:113,ink,'left',16,10,m!=null?231:465);
 if(!compact)rect(72,528,484,6,over?WARN:d.limiter&&known?green:HAIR)
}
function raceInfo(d,t){
 const z=telemetry5(d);if(!z)return false;
 const limit=limit5(d);
 if(limit!=null&&d.v!=null&&d.v>limit+.05){
   rect(1334,135,514,85,'#411D1E');rect(1334,135,8,85,WARN);
   caption5('PIT  +'+(d.v-limit).toFixed(1)+' KM/H',1594,193,43,WARN,'center',464);return true
 }
 const ageWin=age(d.t,z.windowAt);
 if(z.window&&(z.window==='valid'?ageWin<3.25:!d.hasPit&&d.phase!=='pitExit'&&(z.window==='closing'||ageWin<3.35))){
  let valid=z.window==='valid',color5=valid?green:SIGNAL;
  const p=soft(ageWin,0,.2)*(z.window==='closing'?1:1-soft(ageWin,2.95,valid?3.25:3.35));
  if(p>.05){
   isolate(p,()=>stack(35*(1-p),0,()=>{
     const text=valid?'MANDATORY STOP VALID':z.window==='closing'?'PIT WINDOW CLOSING':'PIT WINDOW OPEN';
     rect(1290,137,558,79,valid?'#0E2922':'#2E1912');rect(1290,137,7,79,color5);
     caption5(text,1575,190,39,color5,'center',514,2.35)
   }));return true
  }
 }
 return false
}
function fuelRange(d){
 const z=telemetry5(d);
 if(!z||!fin(z.range)||z.range<0||z.range>999||d.pitStopSeconds!=null)return false;
 const low=fin(z.short)&&z.short>=.1;
 if(low){
  caption5('NEED',1599,936,32,SIGNAL,'left',126,2.1);
  caption5('+'+z.short.toFixed(1)+' L',1848,936,30,SIGNAL,'right',141,1);
 }else{
  caption5('FUEL',1599,936,32,METAL,'left',97,2.1);
  caption5(z.range.toFixed(1)+' LAPS',1848,936,30,METAL,'right',151,1)
 }
 return true
}

function lanePanel(d){
 limiter(d,false);
 if(d.lastStopTime!=null)seconds(d.lastStopTime,'STOP TIME',652,86,INK);
 else if(d.pitEnteredAt!=null&&!d.parked)seconds(d.pitLaneSeconds??max(0,d.t-d.pitEnteredAt),'PIT LANE TIME',652,86,INK);
 else{
  caption('TYRE COMPOUND',72,661,34);
  type(nm(d.compound)||'--',72,774,72,INK,'left',2,600,'B',477)
 }
}
function stopPanel(d,s){
 seconds(s,'STOP TIME',312,119,INK);
 rect(72,530,485,6,HAIR);limiter(d,true);repairLabel(d)
}
function exitPanel(d){
 const secondsHere=d.lastStopTime??d.pitLaneSeconds;
 if(secondsHere==null){trackPanel(d);return}
 seconds(secondsHere,d.lastStopTime!=null?'STOP TIME':'PIT LANE TIME',312,111,INK);
 rect(72,530,486,6,HAIR);caption('LAP TIME',72,661,35);value(d.current,72,701,82)
}
function entryAge(d,t){
 return age(t,d.pitLaneSeconds!=null ? d.t-d.pitLaneSeconds : d.pitEnteredAt)
}
function leftPanel(d,t){
 if(d.parked){trackPanel({...d,outLap:false,progress:null});return}
 if(d.hasPit){
  if(d.pitStopSeconds!=null){
   const z=smo(age(t,d.pitStoppedAt),0,.44);
   changes(z,()=>lanePanel(d),()=>stopPanel(d,d.pitStopSeconds),20)
  }else if(d.lastStopTime!=null&&age(t,d.pitRolledAt)<.34){
   changes(smo(age(t,d.pitRolledAt),0,.34),()=>stopPanel(d,d.lastStopTime),()=>lanePanel(d),20);
  }else if(oldLeft&&entryAge(d,t)<.255){
   changes(soft(entryAge(d,t),0,.255),()=>trackPanel(oldLeft),()=>lanePanel(d),16)
  }else lanePanel(d)
 }else if(d.phase==='pitExit'){
  changes(soft(age(t,d.pitExitedAt),0,.31),()=>lanePanel(d),()=>exitPanel(d),14)
 }else if((d.lastStopTime!=null||d.pitLaneSeconds!=null)&&age(t,d.pitExitedAt)>=2.5&&age(t,d.pitExitedAt)<2.8){
  changes(soft(age(t,d.pitExitedAt),2.5,2.8),()=>exitPanel(d),()=>trackPanel(d),14)
 }else trackPanel(d)
}
// Right module. Only a measured visit can expose a service result. All coordinates
// here use the same 1920x1080 layout and session time as the original display.
const fin=Number.isFinite;
function caption5(s,x,y,h,col=METAL,align='left',width=480,tr=2.9){
 type(s,x,y,h,col,align,tr,600,'B',width)
}
function telemetry5(d){return d.status==='live'&&!warning(d)&&!d.parked&&!d.finished?d.p5:null}
function limit5(d){
 const m=telemetry5(d)?.limit;
 return d.hasPit&&fin(m)&&m>0&&m<500?m:null
}
function rightMode(d){
 const z=telemetry5(d);
 if(z){
  const justServiced=z.review?.confirmed&&fin(d.pitRolledAt)&&fin(z.review.at)&&abs(z.review.at-d.pitRolledAt)<.05;
  if(d.hasPit){
   if(d.pitStopSeconds!=null||d.service)return 'tyres';
   if(justServiced&&d.lastStopTime!=null&&age(d.t,z.review.at)<8)return 'report';
   if(d.lastStopTime==null){
    if(fin(z.ahead)&&z.ahead>=-5&&z.ahead<=20&&d.v!=null&&d.v<=82)return 'guide';
    if(z.planTyres!=null||fin(z.planFuel)||[z.planBody,z.planSusp,z.planEngine].some(x=>typeof x==='boolean'))return 'plan';
   }
  }
  if(!d.hasPit&&justServiced&&d.phase==='pitExit'&&age(d.t,z.review.at)<2.7)return 'report';
  if(!d.hasPit&&z.warmMask&&d.tyres.some(([temp],i)=>!!(z.warmMask&(1<<i))&&fin(temp)&&(z.optimal?.[i]>0||fin(z.warmBase?.[i]))))return 'warm'
 }
 return !d.hasPit&&!d.outLap&&(d.phase==='flyingLap'&&(d.session!==0||d.delta!=null)||d.finished||d.phase==='finalLap')&&d.sectors?.some(s=>s.seconds!=null)?'sectors':'tyres'
}
function header5(left,right,col=SIGNAL){
 caption5(left,1362,312,35,METAL,'left',270);
 caption5(right,1848,312,32,col,'right',202,2.4)
}
function plan5(d,p){
 const z=d.p5;
 header5('PIT PLAN',Number.isInteger(z.preset)?'P'+pad(z.preset+1):'PLAN');
 const flags=[z.planBody,z.planSusp,z.planEngine],labels=['BODY','SUSP','ENGINE'];
 const parts=labels.filter((_,i)=>flags[i]===true);
 const tasks=[['TYRES',z.planTyres==null?'--':z.planTyres?'CHANGE':'KEEP'],['FUEL',fin(z.planFuel)?z.planFuel>0?'+'+z.planFuel.toFixed(1)+' L':'KEEP':'--'],['REPAIR',parts.length?parts.join(' / '):flags.every(v=>v===false)?'SKIP':'--']];
 tasks.forEach(([name,setting],i)=>{
  const y=365+i*157,k=soft(p,.10*i,.65+.12*i);
  isolate(k,()=>stack(0,12*(1-k),()=>{
   const active=!['KEEP','SKIP','--'].includes(setting);
   rect(1362,y,486,2,HAIR);
   rect(1362,y,58*k,4,active?SIGNAL:MID);
   caption5(name,1362,y+82,33,active?INK:METAL,'left',146);
   caption5(setting,1848,y+84,setting.length>9?35:46,active?SIGNAL:DIM,'right',330,1.7)
  }))
 })
}
// Signed distances to the pit space in the car's local frame. No STOP or GO
// cues can be generated by distance alone. Short dashes indicate the target.
function guide5(d,p){
 const z=d.p5,a=z.ahead,x=z.right,over=a<-.25;
 const near=soft(8-a,0,8),tr=fin(x)?cl(x*34,-76,76):0;
 header5(z.estimated?'BOX  /  EST':'PIT BOX',over?'PAST BOX':'APPROACH',over?WARN:SIGNAL);
 const cx=1605,cy=543,goal=cy-cl(a*14,-68,74);
 for(let dir of [-1,1]){
  const xx=cx+dir*178;
  rect(xx,372,2,309,HAIR);
  for(let j=-7;j<=7;j++){
   const yy=goal+j*26;
   if(yy<369||yy>683)continue;
   const l=j===0?40:abs(j)%2?9:18;
   ln(xx,yy,xx-dir*l,yy,j===0?SIGNAL:HAIR,j===0?4:2)
  }
 }
 const c=over?WARN:SIGNAL;
 if(fin(x))for(let u of [-1,1])for(let v of [-1,1]){
  stack(cx+tr+u*(74+7*(1-near)+15*(1-p)),goal+v*(113+4*(1-p)),()=>{
   ctx.scale(u,v);
   segment('M-31 0L-9 0L0 -11V-36',c,5)
  })
 }
 if(fin(x))ln(cx+tr,goal-107,cx+tr,goal+107,'#794025',2);
 else for(const sign of [-1,1])ln(cx+sign*77,goal,cx+sign*141,goal,c,4);
 gt(cx,cy,.54);
 for(const i of [-1,1])ln(cx+i*67,cy,cx+i*111,cy,METAL,2.7);
 const s=abs(a)<9.95?abs(a).toFixed(1):String(round(abs(a)));
 value(s,1362,714,74,150,over?WARN:INK);
 txt('M',1373+min(150,numw(s,74,9)),788,31,METAL,'left',0);
 if(fin(x)){
  const drift=abs(x)>.10,off=abs(x).toFixed(1);
  if(drift){
   const sign=x>0?1:-1;
   stack(1660,761,()=>{ctx.scale(sign,1);segment('M-26 0H23M2 -20L24 0L2 20',SIGNAL,5)})
  }
  if(drift){value(off,1805,737,47,100,INK,'right');txt('M',1848,784,31,METAL,'right',0)}
  else caption5('CENTER',1848,778,36,METAL,'right',221)
 }
}
function report5(d,p){
 const a=d.p5.review;
 header5('PIT REPORT','SEC',METAL);
 const rows=[['TYRES',a.tyres],['FUEL',a.fuel],['REPAIR',a.repair]];
 const start=a.starts||{};
 const span=max(.1,a.stop||0,...rows.map(([label,v])=>(start[label.toLowerCase()]||0)+(v||0)));
 for(let i=0;i<3;i++){
  const [lab,v]=rows[i],y=390+i*150;
  const measured=!!(a.confirmed&(1<<i)),q=soft(p,i*.14,.63+i*.14);
  const hint=i===0?({3:'FRONT',12:'REAR',15:'ALL'}[a.mask]||''):i===1&&fin(a.litres)&&a.litres>0?'+'+a.litres.toFixed(1)+' L':'';
  isolate(q,()=>stack(0,12*(1-q),()=>{
   caption5(lab,1362,y+26,34,measured?INK:DIM,'left',159);
   if(measured&&hint)caption5(hint,1530,y+26,31,METAL,'left',126,1);
   if(measured&&fin(v)&&v>0)value(v.toFixed(2),1848,y-16,47,184,INK,'right');
   else caption5(measured?'SEEN':'--',1848,y+26,36,measured?green:MID,'right',186);
   const offset=start[lab.toLowerCase()];
   rect(1362,y+63,486,6,HAIR);
   if(measured&&fin(v)&&v>0&&fin(offset))rect(1362+486*cl(offset/span),y+63,486*cl(v/span)*q,7,green);
   else if(measured)rect(1362,y+63,12,7,green)
  }))
 }
}
function rightPanel(d,mode,p=1){
 if(mode==='guide')guide5(d,p);
 else if(mode==='plan')plan5(d,p);
 else if(mode==='report')report5(d,p);
 else if(mode==='sectors')splits(d);
 else tyres(d,mode==='warm')
}
let lastDetail='';
function rightTransition(d,t){
 const mode=rightMode(d);
 if(mode!==detail){lastDetail=detail;savedDetail=before;detail=mode;detailAt=t}
 const a=age(t,detailAt),period=mode==='guide'?.24:.32;
 const immediate=!savedDetail||!lastDetail||warning(d)||d.status!=='live'||(lastDetail==='guide'&&!d.hasPit)||savedDetail?.status!=='live';
 if(immediate||a>=period){rightPanel(d,mode,!immediate?soft(a,0,.54):1);return}
 const q=smo(a,0,period);
 // Enter and leave on the same baseline. Never retain an old wheel confirmation in an alert.
 isolate(1-q,()=>stack(0,-14*q,()=>rightPanel(savedDetail,lastDetail)));
 isolate(q,()=>stack(0,14*(1-q),()=>rightPanel(d,mode,soft(a,0,.54))))
}

function stopAccent(d,t){
 if(!d.hasPit||d.parked||warning(d)||d.status!=='live')return;
 const still=d.pitStopSeconds!=null;
 if(!still&&(d.lastStopTime==null||age(t,d.pitRolledAt)>.43))return;
 const u=age(t,d.pitStoppedAt),leave=still?0:smo(age(t,d.pitRolledAt),0,.43);
 const span=still?u:max(0,d.lastStopTime-.32);
 const seal=smo(span,.02,.66);
 grip(smo(span,0,.44)*(still?1:1-smo(age(t,d.pitRolledAt),0,.34)),tyreMotion(d)?.k||0);
 cue(seal*(1-leave),soft(seal,0,.28)*(1-soft(leave,.6,1))*(1-.56*smo(span,.71,1.2))+.22*leave*(1-leave))
}


function finalRecord(d){
 return d.bestGain>0&&d.bestAt!=null&&d.finishedAt!=null&&d.bestAt>=d.finishedAt-1.6&&d.last===d.best
}
function atLine(d,t,k){
 const a=age(t,d.finishedAt),mode=soft(a,0,.25);
 const priorLap=()=>{if(oldLeft)trackPanel(oldLeft)};
 if(oldLeft&&a<.11)isolate(1-soft(a,0,.11),()=>clip(60,245,529,265,priorLap));
 isolate(soft(a,.1,.36),()=>{
  const numbered=d.lapReview||!validPos(d.finishPos);
  caption(numbered?'LAP':'AT THE LINE',72,304,35,SIGNAL);
  const size=mix(163,171,k);
  if(numbered)value(d.lap!=null?pad(d.lap):null,72,518-size,size,462);
  else wide('P',74,518,size*.85,INK,'left',10,11,167);
  if(!numbered)value(d.finishPos!=null?pad(d.finishPos):null,mix(223,240,k),518-size,size,321)
 });
 const flag=soft(a,.03,.59);
 const data=d.debrief,finishAge=d.resultAt==null?0:age(t,d.resultAt);
 const race=data?.kind==='race',both=race&&validPos(data.start)&&validPos(d.finishPos)&&data.rows?.at(-1)?.pos===d.finishPos&&data.rows.filter(rowUsable).length>=2;
 const quali=data?.kind==='qual'&&fin(data.ms)&&fin(data.refMs)&&fin(data.theoryMs);
 const cap=both?soft(finishAge,5.42,6.32):quali?soft(finishAge,2.76,3.68):0;
 if(oldLeft&&flag<1&&!d.lapReview)isolate(1-flag,()=>clip(66,509,504,95,priorLap));
 for(let i=0;i<24;i++){
   const h=soft(flag*1.25-.24*i/23,0,1)*(1-soft(cap,.14*i/23,.49+.14*i/23));
   if(h>0)rect(72+20*i,534+(i%2?37:17)*h,20.1,20*h,color('#676E70',INK,h))
 }
 if(cap>0){
   const v=both?data.start-d.finishPos:(data.ms-data.refMs)/1000;
   const col=v===0?INK:(both?v>0:v<0)?green:WARN;
   const p=soft(cap,.44,1);
   isolate(p,()=>stack(0,10*(1-p),()=>{
     splitText(both?'NET CHANGE':'LAP DELTA   /   S',72,587,31,METAL,'left',299,2.1);
     const width=numw(abs(v).toFixed(both?0:3),42,9)+(v!==0?.77*42:0);
     signNumber(v,554-min(width,172),549,42,172,col,both?0:3)
   }))
 }
 changes(mode,()=>caption('LAP TIME',72,661,35),()=>caption(d.lapReview?'LAP TIME':'FINAL LAP',72,661,35),10);
 value(d.current,72,701,82,482,finalRecord(d)?green:INK)
}
function summaryFooter(d,pace=0){
 rect(72,862,1776,2,HAIR);
 for(const x of [539,1015,1494])rect(x,911,2,113,HAIR);
 const clock=d.raceTime!=null;
 caption(clock?'TOTAL LAP TIME':'FUEL',72,936,32);
 if(clock)value(fmt(d.raceTime),72,969,61,416);
 else{
  value(d.fuel,72,969,61,335);
  if(d.fuel!=null)txt('L',88+min(335,numw(String(d.fuel),61,9)),1029,43,METAL,'left',0)
 }
 changes(soft(pace,0,.78),()=>{caption('BEST LAP',588,936,32);value(d.best,588,969,61,416,d.best==='--'?METAL:green)},()=>{
  caption('THEORETICAL',588,936,32);value(timedLabel(d.debrief?.theoryMs),588,969,61,416,INK)
 },18);
 changes(soft(pace,.18,1),()=>{
 const gain=finalRecord(d),diff=gain?-d.bestGain:(d.deltaSource==='finish'?d.delta:null);
 caption(gain?'VS PREVIOUS BEST':'VS BEST   /   S',1066,936,32);
 if(diff>0)txt('+',1066,1021,60,WARN,'left',0);
 value(diff!=null?diff.toFixed(3):null,diff>0?1117:1066,969,61,342,diff==null?METAL:diff<0?green:diff>0?WARN:INK);
 },()=>{
   caption('POTENTIAL   /   S',1066,936,32,SIGNAL);
   signNumber((d.debrief.theoryMs-d.debrief.bestMs)/1000,1066,969,61,401,SIGNAL)
 },18);
 caption('LAPS',1546,936,32);value(d.lap!=null?pad(d.lap):null,1546,969,61,295)
}
function fallbackChart(d,p){
 // An attach in the middle of the last lap cannot supply a complete speed trace.
 const laps=(d.laps||[]).filter(l=>l.seconds>0).slice(-6);
 isolate(soft(p,.36,.95),()=>{
  if(laps.length<2){
    caption('TRACK',700,304,35);
    type(nm(d.track)||'—',700,434,102,INK,'left',3.4,600,'B',1148);
    type(nm(d.layout)||'',700,504,45,METAL,'left',3,500,'B',1148);
    rect(700,559,1148,2,HAIR);
    caption('CAR',700,656,35);
    type(nm(d.car)||'—',700,784,88,INK,'left',3,600,'B',1148);
    return
  }
  caption('RECORDED LAPS',700,304,35);
  const vals=laps.map(l=>l.seconds),lo=min(...vals),hi=max(...vals);
  const x=i=>794+957*i/(laps.length-1),y=v=>487+204*(hi-v)/max(.1,hi-lo);
  const u=soft(p,.6,2.2)*(laps.length-1);
  for(let j=0;j<laps.length;j++){
   const z=laps[j],best=fmt(z.seconds)===d.best,tx=x(j),ty=y(z.seconds);
   const ink=best?green:INK;
   value(fmt(z.seconds),tx,380,32,171,ink,'center');
   ln(tx,461,tx,738,HAIR,2);
   if(j>0&&u>j-1&&z.lap===laps[j-1].lap+1){
    const a=cl(u-j+1),px=x(j-1),py=y(vals[j-1]);
    ln(px,py,mix(px,tx,a),mix(py,ty,a),METAL,4.5)
   }
   if(u>=j){dot(tx,ty,13,BG);dot(tx,ty,9,best?green:SIGNAL)}
   type('L'+pad(z.lap),tx,800,34,ink,'center',2,600,'B',171)
  }
 })
}
// Debrief — display only. The event classifier owns all lap/sector evidence.
// A chart never feeds the timing, finish or pit state machines.
const timedLabel=ms=>fin(ms)&&ms>0?fmt(ms*.001):'--';
const validPos=p=>Number.isInteger(p)&&p>=1&&p<=10000;
const rowUsable=r=>r.valid===true&&!r.pit&&!r.out&&fin(r.ms)&&r.ms>0;
const splitText=(s,x,y,h,col=INK,align='left',w=330,tr=2.5)=>type(s,x,y,h,col,align,tr,600,'B',w);
function signNumber(n,x,y,h,w,ink,precision=3){
 if(!fin(n)){value(null,x,y,h,w,MID);return}
 const v=abs(n).toFixed(precision),sign=n!==0;
 const unit=h*min(1,w/(numw(v,h,9)+(sign?.79*h:0))),top=y+(h-unit)/2;
 if(sign){
  const mid=top+.51*unit;
  ln(x,mid,x+.54*unit,mid,ink,.105*unit);
  if(n>0)ln(x+.27*unit,mid-.27*unit,x+.27*unit,mid+.27*unit,ink,.105*unit)
 }
 value(v,x+(sign?.77*unit:0),top,unit,w,ink)
}
function posFigure(v,x,y,h,ink){
 if(!validPos(v)){value(null,x,y,h,172,MID);return}
 wide('P',x,y+h*.985,h*.91,ink,'left',5,11,h*.82);
 value(pad(v),x+h*.83,y,h,184,ink)
}
function rise(alpha,x,y,fn){
 isolate(alpha,()=>stack(x,y+16*(1-alpha),fn))
}
function fineLine(x,y,w,ink){
 for(let i=0;i<w;i+=19)ln(x+i,y,x+min(w,i+10),y,ink,2)
}
function metric(k,x,name,fn,maxWidth=344){
 rise(k,x,0,()=>{
  splitText(name,0,728,31,METAL,'left',maxWidth,2.7);
  fn(0,753,51,maxWidth)
 })
}
function endCaps(x,y,col,k,large=false){
 isolate(k,()=>{
  if(large){dot(x,y,18,col+'1b');arc(x,y,14,0,TAU,col,2.5)}
  dot(x,y,large?10:9,BG);dot(x,y,large?7.5:6.6,col)
 })
}
function drawHead(x,y,tint,alpha){
 if(!fin(x)||!fin(y))return;
 isolate(alpha,()=>{
  rect(x-1,351,2,276,ramp(0,351,0,627,[[0,tint+'00'],[.45,tint+'70'],[1,tint+'00']]));
  dot(x,y,22,tint+'1f');dot(x,y,12,BG);dot(x,y,8.5,tint)
 })
}
function chartBase(lo,hi,Y,fmtTick,ink=MID){
 for(let j=0;j<=2;j++){
  const z=mix(lo,hi,j*.5),y=Y(z);
  ln(744,y,1840,y,'#262C30',2);
  splitText(fmtTick(z),720,y+9,28,ink,'right',132,.9)
 }
}
// A single x-grid for start, each finish line and every later lap-time point.
// The same node travels vertically. An unobserved lap is always a break.
function raceGraph(d,a){
 const z=d.debrief,history=z?.rows;
 if(!Array.isArray(history)||history.length<2)return false;
 const laps=history.filter(r=>Number.isInteger(r.lap)&&r.lap>0);
 const clean=laps.filter(rowUsable);
 const start=validPos(z.start)&&laps[0]?.lap===1;
 const seq=start?[{lap:0,pos:z.start},...laps]:laps;
 const positions=seq.map(r=>r.pos).filter(validPos);
 const order=positions.length>=2,pace=clean.length>=2;
 if((!pace&&!order)||seq.length<2||seq.at(-1).lap<=seq[0].lap)return false;
 const vals=clean.map(r=>r.ms),avg=pace?vals.reduce((s,v)=>s+v,0)/vals.length:0;
 const sigma=vals.length>=3?sqrt(vals.reduce((s,v)=>s+(v-avg)**2,0)/vals.length):null;
 const b=pace?min(...vals):0,sl=pace?max(...vals):0;
 const pmax=max(...positions,2),pmin=min(...positions,pmax-1);
 const rowStep=max(1,Math.ceil((pmax-pmin)/2)),p1=max(1,pmin-(rowStep*2-(pmax-pmin)));
 const p2=p1+rowStep*2;
 const top=375,base=603,x0=744,xn=1840,w=xn-x0;
 const xF=r=>(r.lap-seq[0].lap)/(seq.at(-1).lap-seq[0].lap);
 const xAt=r=>x0+xF(r)*w;
 const yp=n=>top+(base-top)*cl((n-p1)/(p2-p1));
 const msStep=max(50,Math.ceil((sl-b+80)/200)*100);
 const mid=round((sl+b)/2/50)*50;
 const low=mid-msStep,high=mid+msStep;
 const yt=ms=>top+(base-top)*cl((ms-low)/(high-low));
 const done=soft(a,.52,2.52),edge=x0+w*done;
 const slide=order&&pace?smo(a,4.38,5.65):pace?1:0;
 const move=(f)=>!order?1:!pace?0:smo(a,4.20+f*.61,5.21+f*.61);
 const vis=soft(a,.40,.86),alpha=1-soft(slide,.04,.58),beta=soft(slide,.42,.96);
 const few=seq.length<=36,step=max(1,Math.ceil(seq.length/(seq.at(-1).lap>=100?10:14)));
 const fst=seq.find(r=>validPos(r.pos)),lst=seq.slice().reverse().find(r=>validPos(r.pos));
 const net=fst&&lst?fst.pos-lst.pos:null;
 isolate(vis,()=>{
  isolate(alpha,()=>stack(0,-18*slide,()=>{
    splitText('POSITION HISTORY',702,304,36,INK,'left',676,3.8);
    splitText((start?'GRID':'L'+pad(seq[0].lap))+'  /  L'+pad(seq.at(-1).lap),1848,304,32,METAL,'right',380);
    chartBase(p1,p2,yp,v=>'P'+pad(v),DIM)
  }));
  isolate(beta,()=>stack(0,18*(1-slide),()=>{
    splitText('RACE PACE   /   S',702,304,36,INK,'left',628,3.8);
    splitText(pad(clean.length)+'  CLEAN LAPS',1848,304,32,METAL,'right',464);
    chartBase(low,high,yt,v=>(v/1000).toFixed(2),DIM);
    fineLine(x0,yt(avg),w*soft(a,order?4.68:.52,order?5.9:2.52),'#7A878C')
  }));
  for(let i=0;i<seq.length;i++){
   const r=seq[i],x=xAt(r);
   const label=i===seq.length-1||i%step===0&&seq.length-1-i>=max(1,step*.72);
   const pit=r.pit===true;
   if(label){
    ln(x,base+14,x,base+23,MID,2);
    isolate(r.lap?1:1-move(0),()=>splitText(!r.lap?'GRID':pad(r.lap),x,664,r.lap?28:24,pit?SIGNAL:DIM,'center',76,1.3))
   }
   if(pit&&x<=edge&&seq.length<=80) {
    const pulse=soft(done,xF(r)-.015,xF(r)+.02);
    isolate(pulse,()=>{ln(x,362,x,base+17,'#753C25',2.4);rect(x-12,base+12,24,5,SIGNAL)})
   }
  }
  // Unclean laps retain their x positions. Put their marks on the rail.
  const nodes=seq.map((r,i)=>{
    const f=xF(r),m=move(f),rank=validPos(r.pos),lap=rowUsable(r);
    const y1=rank?yp(r.pos):base+9,y2=lap?yt(r.ms):base+9;
    return {r,i,f,x:xAt(r),y:mix(y1,y2,m),m,rank,lap}
  });
  let hx=null,hy=null;
  for(const v of nodes){
   const old=nodes[v.i-1];
   if(!old||old.x>edge||v.r.lap!==old.r.lap+1)continue;
   const t=cl((edge-old.x)/(v.x-old.x)),x=mix(old.x,v.x,t),y=mix(old.y,v.y,t);
   const m=(v.m+old.m)/2,connect=old.lap&&v.lap,rank=old.rank&&v.rank;
   const opacity=mix(rank?1:0,connect?1:0,m);
   if(opacity<=.0001)continue;
   isolate(opacity,()=>{
    if(few)poly([[old.x,old.y],[x,y],[x,base+10],[old.x,base+10]],ramp(0,top,0,base+10,[[0,'#DAEDFA1c'],[1,'#DAEDFA01']]));
    const sheen=4*m*(1-m);
    ln(old.x,old.y,x,y,color(INK,'#FF965D',sheen*.74),few?5.7:4.4,'round')
   });
   if(edge<=v.x&&opacity>.1){hx=x;hy=y}
  }
  for(const v of nodes){
   if(v.x>edge+.001)break;
   const {x,y,r,m,rank,lap}=v;
   const best=lap&&r.ms===b,pit=r.pit===true;
   const ink=pit?SIGNAL:best?color(INK,green,m):INK;
   const show=mix(rank?1:0,lap?1:0,m);
   if(r.out&&!pit&&seq.length<=19&&pace){
    isolate(m,()=>{ln(x,base+1,x,base+14,MID,2);splitText('OUT',x,base-16,24,METAL,'center',55,1)})
   }
   if(pit&&seq.length<=20){
    isolate(soft(done,v.f-.01,v.f+.02),()=>{
     const yName=cl(y-32,352,578);
     rect(x-35,yName-23,70,31,BG);splitText('PIT',x,yName,26,SIGNAL,'center',60,2)
    })
   }
   if(few||best||pit||v.i===nodes.length-1||v.i===0)endCaps(x,y,ink,pit?1:show,v.i===nodes.length-1);
   if(best&&v.i!==nodes.length-1)isolate(soft(m,.65,1),()=>arc(x,y,14,0,TAU,green,2.5));
   if(v.i&&v.m>0&&v.m<1&&abs(v.m-.5)<.49)dot(x,y,18*4*v.m*(1-v.m),SIGNAL+'27');
  }
  drawHead(hx,hy,SIGNAL,1-soft(done,.96,1))
 });
 if(order){
  const fade=i=>soft(a,1.24+i*.16,1.82+i*.16)*(pace?1-soft(a,4.29+i*.15,4.94+i*.15):1);
  metric(fade(0),702,start?'START':'LAP '+pad(fst.lap),(x,y,h)=>posFigure(fst.pos,x,y,h,INK));
  metric(fade(1),1100,lst.lap===d.lap?'FINISH':'LAP '+pad(lst.lap),(x,y,h)=>posFigure(lst.pos,x,y,h,INK));
  metric(fade(2),1499,start?'NET CHANGE':'OBS. CHANGE',(x,y,h)=>signNumber(net,x,y,h,260,net>0?green:net<0?WARN:INK,0))
 }
 if(pace){
  const enter=i=>soft(a,(order?5.03:1.24)+i*.22,(order?5.85:1.96)+i*.22);
  metric(enter(0),702,'BEST LAP',(x,y,h,w)=>value(timedLabel(b),x,y,h,w,green));
  metric(enter(1),1100,'AVERAGE',(x,y,h,w)=>value(timedLabel(avg),x,y,h,w));
  metric(enter(2),1499,'STD DEV   /   S',(x,y,h,w)=>value(fin(sigma)?(sigma*.001).toFixed(3):null,x,y,h,w,METAL))
 }
 return true
}
function qualGraph(d,a){
 const z=d.debrief,pts=z?.trace;
 const parts=z?.parts,ref=z?.refParts,best=z?.bestParts;
 const n=parts?.length||0;
 const valid=arr=>Array.isArray(arr)&&arr.length===n&&n>=1&&n<=5&&arr.every(v=>fin(v)&&v>0);
 const diff=valid(parts)&&valid(ref)&&fin(z.refMs);
 if(!Array.isArray(pts)||pts.length<2||!fin(z.refMs)){
  if(!valid(parts))return false;
  isolate(soft(a,.44,.93),()=>{
    splitText('SECTOR TIMES',702,304,36,INK,'left',502,3);
    splitText(diff?'VS REF   /   S':valid(best)?'BEST SECTORS':'LAP '+pad(z.lap),1848,304,31,METAL,'right',408);
    const dy=min(149,452/n);
    for(let i=0;i<n;i++)rise(soft(a,.62+i*.2,1.28+i*.2),702,358+dy*i,()=>{
      const h=min(60,dy*.49);
      rect(0,0,1146,2,HAIR);
      splitText('S'+(i+1),0,dy*.66,34,METAL);
      value((parts[i]/1000).toFixed(3),171,dy*.55-h*.5,h,384);
      if(diff){const gap=parts[i]-ref[i];signNumber(gap/1000,854,dy*.55-h*.5,h,289,gap>0?WARN:gap<0?green:INK)}
      else if(valid(best))value((best[i]/1000).toFixed(3),1146,dy*.55-h*.5,h,401,green,'right')
    })
  });return true
 }
 const top=370,btm=615,left=744,right=1840,width=right-left;
 const X=n=>left+width*cl(n);
 const valley=min(-30,...pts.map(p=>p[1])),peak=max(30,...pts.map(p=>p[1]));
 const span=peak-valley,snap=span<300?25:span<=900?50:span<3000?100:500;
 const lo=Math.floor(valley/snap)*snap,hi=Math.ceil(peak/snap)*snap;
 const Y=n=>top+(n-lo)/(hi-lo)*(btm-top),zero=Y(0);
 const prog=soft(a,.52,2.52),mask=soft(a,.4,.86);
 const split=Array.isArray(z.bounds)&&z.bounds.length===n-1&&z.bounds.every((q,i,b)=>q>0&&q<1&&(!i||q>b[i-1]))?z.bounds:[];
 const horiz=[0,...split,1];
 isolate(mask,()=>{
  splitText('DELTA TO BEST   /   S',702,304,36,INK,'left',664,3.8);
  splitText('REF   /   '+timedLabel(z.refMs),1848,304,34,METAL,'right',459,2);
  for(const edge of [lo,hi]){
   ln(left,Y(edge),right,Y(edge),'#2C3336',2);
   splitText((edge>0?'+':'')+(edge/1000).toFixed(3),721,Y(edge)+9,27,DIM,'right',124,1)
  }
  if(min(abs(top-zero),abs(btm-zero))>30)splitText('0',722,zero+9,26,METAL,'right',76,1);
  for(const n of split)ln(X(n),top-9,X(n),655,HAIR,2.3);
  fineLine(left,zero,width,'#737F83');
  const colorAt=e=>e<0?green:e>0?WARN:INK;
  let tx=left,ty=zero,sign=0;
  const prism=(x1,y1,x2,y2,col)=>{
   if(x2<=x1)return;
   poly([[x1,zero],[x1,y1],[x2,y2],[x2,zero]],col+'20');
   ln(x1,y1,x2,y2,col,5.8,'round')
  };
  let k=0;
  const dots=[];
  for(let i=1;i<pts.length;i++){
    const [x,v]=pts[i-1],[q,h]=pts[i];
    if(prog<=x)break;
    if(q<=x)continue;
    const g=min(q,prog),s=mix(v,h,(g-x)/(q-x));
    if(s*v<0){
     const cut=X(x+(g-x)*abs(v)/(abs(s)+abs(v)));
     prism(X(x),Y(v),cut,zero,colorAt(v));prism(cut,zero,X(g),Y(s),colorAt(s))
    }else prism(X(x),Y(v),X(g),Y(s),colorAt(s||v));
    if(k<split.length&&split[k]<=g){
     const u=split[k++],dv=mix(v,h,(u-x)/(q-x));dots.push([X(u),Y(dv),colorAt(dv)])
    }
    tx=X(g);ty=Y(s);sign=s
  }
  for(const [x,y,ink] of dots)endCaps(x,y,ink,1);
  drawHead(tx,ty,SIGNAL,1-soft(prog,.95,1));
  endCaps(tx,ty,colorAt(sign),soft(prog,.96,1),true);
  if(diff||valid(parts)){
   for(let i=0;i<n;i++){
    
    const origin=702+i*(1146/n),w=1146/n-36;
    const shift=split.length===n-1?horiz[i+1]:((i+1)/n);

    const color=diff?colorAt(parts[i]-ref[i]):INK;
    const entry=soft(a,1.29+i*(.9/max(1,n-1)),1.95+i*(.9/max(1,n-1)));
    const alpha=min(entry,shift===1?soft(a,2.22,2.78):soft(prog,shift-.05,shift+.16));
    const h=min(52,w/4.2);
    rise(alpha,origin,0,()=>{
     splitText('S'+(i+1)+(diff?'   /   DELTA':'   /   SEC'),0,719,31,METAL,'left',w,2.6);
     if(diff)signNumber((parts[i]-ref[i])/1000,0,749,h,w,color);
     else value((parts[i]/1000).toFixed(3),0,749,h,w)
    })
   }
  }else{
   metric(soft(a,1.4,2.25),702,'REFERENCE',(x,y,h,w)=>value(timedLabel(z.refMs),x,y,h,w));
   metric(soft(a,1.8,2.50),1100,'LAP '+pad(z.lap),(x,y,h,w)=>value(timedLabel(z.ms),x,y,h,w));
   metric(soft(a,2.26,2.87),1499,'DELTA   /   S',(x,y,h,w)=>signNumber((z.ms-z.refMs)/1000,x,y,h,w,colorAt(z.ms-z.refMs)))
  }
 });
 return true
}
function debriefFooter(d,a){
 const z=d.debrief;
 const q=z?.kind==='qual',show=fin(z?.theoryMs)&&z.theoryMs>0&&fin(z.bestMs)&&z.bestMs>=z.theoryMs;
 if(!q||!show){
   if(q){
    const complete=fin(z.ms)&&fin(z.refMs);
    rect(72,862,1776,2,HAIR);
    for(const [i,x] of [72,577,1054,1546].entries()){
     if(i>0)rect(x-47,911,2,113,HAIR);
     splitText(['BEST LAP','REFERENCE','DELTA   /   S','LAP'][i],x,936,31,METAL);
     if(i===2)signNumber(complete?(z.ms-z.refMs)/1000:null,x,969,61,398,complete&&z.ms<z.refMs?green:complete?WARN:METAL);
     else value([timedLabel(z.bestMs),timedLabel(z.refMs),null,z.lap!=null?pad(z.lap):null][i],x,969,61,405,i===0?green:INK)
    }
   }else{
    const active=show&&z.kind==='race'&&z.rows.filter(rowUsable).length>=2;
    const first=active&&(validPos(z.start)?1:0)+z.rows.filter(r=>validPos(r.pos)).length>=2;
    const t=first?5.07:2.56;
    summaryFooter(d,active?cl((a-t)/1.21):0)
   }
   return
 }
 rect(72,862,1776,2,HAIR);
 for(const x of [539,1015,1494])rect(x,911,2,113,HAIR);
 splitText('BEST LAP',72,936,32,METAL);value(timedLabel(z.bestMs),72,969,61,424,green);
 splitText('LAP',1546,936,32,METAL);value(fin(z.lap)?pad(z.lap):null,1546,969,61,289);
 const th=soft(a,2.55,3.29),pot=soft(a,2.94,3.68);
 changes(th,()=>{
  splitText('REFERENCE',588,936,32,METAL);value(timedLabel(z.refMs),588,969,61,414,INK)
 },()=>{
  splitText('THEORETICAL',588,936,32,METAL);value(timedLabel(z.theoryMs),588,969,61,414,INK)
 },18);
 changes(pot,()=>{
  splitText('LAP DELTA   /   S',1066,936,32,METAL);
  const v=fin(z.refMs)&&fin(z.ms)?(z.ms-z.refMs)/1000:null;
  signNumber(v,1066,969,61,391,v===null?METAL:v>0?WARN:v<0?green:INK)
 },()=>{
  splitText('POTENTIAL   /   S',1066,936,32,SIGNAL);
  signNumber((z.theoryMs-z.bestMs)/1000,1066,969,61,401,SIGNAL)
 },18)
}
function reviewChart(d,a){
 const z=d.debrief;
 if(z?.kind==='race'&&raceGraph(d,a))return;
 if(z?.kind==='qual'&&qualGraph(d,a))return;
 speedChart(d,a)
}

function speedChart(d,p){
 const pts=d.finishTrace;
 if(!pts||pts.length<2){fallbackChart(d,p);return}
 const x0=700,x1=1848,width=x1-x0,bottom=648;
 const low=min(...pts.map(p=>p[1])),high=max(...pts.map(p=>p[1]));
 const step=[10,20,25,40,50,75,100,150,200,250,500,1000].find(n=>n*4>=high-low)||1000;
 const base=max(0,floor((low-step*.3)/step)*step);
 const top=max(base+step*3,high+step*.35),height=bottom-372;
 const nx=u=>x0+width*u,ny=v=>bottom-(v-base)*height/(top-base);
 const sectors=d.sectors||[],marks=[],progress=soft(p,.51,2.49);
 if(d.currentMs>0&&sectors.length>1&&sectors.length<=7&&sectors.every(s=>s.seconds>0)){
  let sum=0;
  for(let j=0;j<sectors.length-1;j++){sum+=sectors[j].seconds;marks.push(sum*1000/d.currentMs)}
  if(abs((sum+sectors.at(-1).seconds)*1000-d.currentMs)>10||marks.at(-1)>=1)marks.length=0
 }
 const bounds=[0,...marks,1],spaced=marks.length&&marks.length<=4&&marks.every((m,i)=>m-bounds[i]>.145)&&1-marks.at(-1)>.145;
 isolate(soft(p,.46,.92),()=>{
  caption(d.lapReview?'LAP   /   SPEED':'FINAL LAP   /   SPEED',x0,304,35);txt('KM/H',x1,304,33,METAL,'right',3);
  for(let v=base+step;v<top-.12*step;v+=step){
   const y=ny(v);ln(x0,y,x1,y,'#23292F',2);txt(String(v),x0-16,y+10,26,MID,'right',1)
  }
  rect(x0,bottom,width,2,HAIR);
  for(const mark of marks)ln(nx(mark),358,nx(mark),spaced?788:bottom,HAIR,2);
  if(spaced){
   sectors.forEach((s,i)=>{
    const x=nx(bounds[i])+(i?25:0);
    isolate(soft(p,.38+i*.15,.93+i*.15),()=>{
     txt('S'+s.n,x,718,31,METAL,'left',3);
     value(s.seconds.toFixed(3),x,744,44,min(225,nx(bounds[i+1])-x-12))
    })
   })
  }else{
   for(const [name,v,x] of [['MIN   /   KM/H',round(low),700],['MAX   /   KM/H',round(high),1082],['LAST LAP',d.current,1464]]){
    caption(name,x,718,30);value(v,x,744,44,371)
   }
  }
 });
 if(progress<=0)return;
 // Interpolate only between recorded neighbours. No spline overshoot or
 // assumed starting speed, sector spacing or lap duration.
 const curve=new Path2D(),lit=[];
 let tx=nx(pts[0][0]),ty=ny(pts[0][1]);
 const head=mix(pts[0][0],pts.at(-1)[0],progress);
 curve.moveTo(tx,ty);
 for(let i=1;i<pts.length;i++){
  const [a,u]=pts[i-1],[b,v]=pts[i];if(b<=a)continue;
  const to=min(b,head);
  const ordinate=w=>ny(mix(u,v,cl((w-a)/(b-a))));
  tx=nx(to);ty=ordinate(to);curve.lineTo(tx,ty);
  for(const m of marks)if(a<m&&m<=to)lit.push([nx(m),ordinate(m)]);
  if(b>=head)break
 }
 ctx.lineWidth=5;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=INK;ctx.stroke(curve);
 curve.lineTo(tx,bottom);curve.lineTo(nx(pts[0][0]),bottom);curve.closePath();
 ctx.fillStyle=ramp(0,375,0,656,[[0,'#BECBD817'],[1,'#BECBD801']]);ctx.fill(curve);
 for(const [x,y] of lit){dot(x,y,9,BG);dot(x,y,6,SIGNAL)}
 dot(tx,ty,11,BG);dot(tx,ty,8,color(SIGNAL,green,soft(progress,.94,1)))
}
function ribbon(a){
 for(let n=0;n<48;n++){
  const delay=abs(n-23.5)*.018,q=smo(a,.13+delay,.60+delay);
  if(q>0){
   const x=72+n*37;
   rect(x,41,37.1,78,BG);
   rect(x,42+n%2*37,37.1,37*q,color('#454C51',INK,q))
  }
 }
}


// The following synthetic samples can ONLY be selected by the DEMO command.
const previewFrame=(()=>{

const tele=/* P5_R2_DRIVE */[];
const used=[0];for(let i=1;i<tele.length;i++){

 used[i]=used[i-1]+(.0012+tele[i][3]*.00042)*tele[i][1]/6000/240;
}

function drive(i){
 const j=i*4,[t,r,gear,g,b,v,limiter]=tele[j],clock=t<16.35?max(0,t-6.1):t<37.8?50.856+t-18.95:t<45.31?t-37.8:68.247+min(0,t-52);
 const final=t>=45.31, temps=[84,87,89,91],mix0=soft(t,10,16.7),mix1=soft(t,25,31),mix2=soft(t,39,46.2);
 let tyres=temps.map((z,n)=>{
  let fresh=t>=(n<2?frontLock:rearLock);
  let heat=fresh?mix(74+n%2,z+1,mix2):mix(71+n,z,mix0)+2*soft(t,21,25)-mix1*3;
  heat+=bell(t-23,1.1)*(n<2?2:1)+2*bell(t-56,2)-2*soft(t,58,63.9);
  return [round(heat),(24.85+(heat-71)*.13+(n<2?.17:0)).toFixed(1)]
 });
 let lap=t<16.35?1:t<37.8?3:final?6:4;
 let pos=lap==1?18:t<32.2?3:t<36.3?4:final?3:5;
 let delta=final?-.19-.116*soft(t,45,49.6)-.079*soft(t,49.5,52):-.194-.128*soft(t,16.05,18.95)-.043*soft(t,19,21.4)+.487*soft(t,21.7,25);
 let fuel=(17.2+6.4*soft(t,30.43,34.12)-used[j]-(t<16.35?0:final?8.9:4.3)).toFixed(1);
 let last=lap==1?'--':lap==3?'1:08.632':lap==4?'1:09.706':'1:08.931';
 return {i,t,rpm:round(r),speed:round(v),v,gear,rawGas:g,gas:round(g),brake:round(b),limiter,tyres,lap,pos,delta,fuel,last,best:lap==1?'--':t>=52?'1:08.247':'1:08.632',current:fmt(clock),clock,sec:lap==1||lap==4?1:t<18.95?2:3};
}

const times=[21.970,29.018,17.259],bestS=[22.070,29.108,17.454];
const traceKeys=[[0,231],[1.2,239],[2.25,223],[4.8,110],[5.5,99],[6,102],[8.5,155],[11.9,203],[13.35,214],[15,175],[16.9,100],[17.6,95],[20.2,149],[21.97,173],[24.2,192],[26.1,134],[26.85,122],[28.2,138],[30.7,166],[31.66,172],[34.4,71],[35.18,69],[38.2,137],[40.88,177],[43.8,205],[45.1,202],[46.45,158],[48.1,102],[49,97],[50.988,128],[52.4,151],[53.5,161],[55.4,105],[56.6,95],[58.4,126],[60.1,157],[61.247,170]];
function lapSpeed(s){
 if(s>=61.247)return tele[round((s-16.247)*240)][5];
 const ks=traceKeys,u=ks.findIndex(x=>x[0]>=s);
 if(u<1)return ks[0][1];
 const x=ks[u-1],y=ks[u],a=ks[max(0,u-2)],b=ks[min(ks.length-1,u+1)],p=(s-x[0])/(y[0]-x[0]);
 const m=(y[1]-a[1])/(y[0]-a[0])*(y[0]-x[0]),n=(b[1]-x[1])/(b[0]-x[0])*(y[0]-x[0]);
 return (2*p**3-3*p*p+1)*x[1]+(p**3-2*p*p+p)*m+(-2*p**3+3*p*p)*y[1]+(p**3-p*p)*n;
}

const demoTrace=Array.from({length:145},(_,i)=>[i/144,lapSpeed(68.247*i/144)]);
// Recorded exercise only. Integrate the 240 Hz speed samples back from the
// stopping point. No distance, plan, service clock or calibration leaks into AC.
const toBox=new Float64Array(7201);
for(let j=7199;j>=0;j--)toBox[j]=toBox[j+1]+(tele[j][5]+tele[j+1][5])/1728;
function previewPit(d,lane,first,held,done){
 const t=d.t,plan=lane&&t<30.06,report=t>=35.64,range=t>=16.35&&t<52;
 const avg=2.36;
 d.inPit=held;d.inPitLane=d.hasPit;
 d.p5={
  limit:lane||first?60:null,limitAt:first?5.13:25.13,
  planTyres:plan?true:null,planFuel:plan?6.4:null,preset:plan?1:null,
  planBody:plan?true:null,planSusp:plan?false:null,planEngine:plan?false:null,
  ahead:plan?toBox[min(7200,d.i*4)]:null,right:plan?1.8*(1-soft(t,27.1,29.54)):null,
  window:t>=34.24?'valid':t>=23.3?'closing':t>=18.92?'open':null,
  windowAt:t>=34.24?34.24:t>=23.3?23.3:18.92,
  avg:range?avg:null,range:range?Number(d.fuel)/avg:null,short:null,
  optimal:[84,86,89,90],warmMask:report&&t<45.3?15:0,warmAt:35.64,
  review:report?{tyres:rearLock-30.485,fuel:3.69,repair:2.41,stop:5.9,litres:6.4,mask:15,at:35.64,confirmed:7,zones:5,starts:{tyres:30.485-29.74,fuel:.69,repair:1.18}}:null
 };
 if(held){d.service.zones=t<30.92?0:5;d.service.mask=15}
}

return function preview(i){
 // Skip two seconds before the existing final-lap edit so the fully drawn
 // graph is held on screen for review, without increasing playback speed.
 const d=drive(min(3839,max(0,floor(i)+(i>=2599?120:0))));
 const {t}=d;
 const lane=t>=25.13&&t<39.41,first=t>=5.13&&t<9.98,held=t>=30.06&&t<35.64,done=t>=52;
 const final=t>=45.31;
 Object.assign(d,{
  status:'live',demo:true,car:'GT',track:'GRAND PRIX',maxRpm:8000,session:2,
  totalLaps:6,cars:18,sectorCount:3,flag:0,opening:t<3.9,
  hasPit:lane||first,outLap:first||lane||t>=9.98&&t<16.35||t>=39.41&&!final,
  phase:done?'finish':held?'pitStop':lane||first?'pitLane':t>=9.98&&t<12.48||t>=39.41&&t<41.91?'pitExit':t>=9.98&&t<16.35||t>=39.41&&!final?'outLap':final?'finalLap':t>=16.35&&t<22?'flyingLap':'race',
  limiterKnown:true,pitEnteredAt:t>=25.13?25.13:t>=5.13?5.13:null,
  pitStoppedAt:held?30.06:null,pitRolledAt:t>=35.64?35.64:null,
  pitStopSeconds:held?t-29.74:null,lastStopTime:t>=35.64?5.90:null,
  pitExitedAt:t>=39.41?39.41:t>=9.98&&t<25.13?9.98:null,
  finished:done,finishedAt:done?52:null,resultAt:t>=61.12?61.12:null,
  finishTrace:done?demoTrace:null,finishPos:done?3:null,bestAt:done?52:null,bestGain:done?.385:null,
  raceTime:done?432.43:null,currentMs:round(d.clock*1000),sectors:[]
 });
 if(held){
  // Synthetic three-way stop for D mode. The AC path never reads this schedule.
  const fuel=t<30.43?null:t<34.12?'active':'done',repair=t<30.92?null:t<33.33?'active':'done';
  d.service={fuel,fuelAt:fuel==='done'?34.12:30.43,fuelStart:30.43,litres:6.4*soft(t,30.43,34.12),
    repair,repairAt:repair==='done'?33.33:30.92,repairStart:30.92}
 }
 previewPit(d,lane,first,held,done);
 if(done){d.last=d.best;d.current=d.best;d.currentMs=68247}
 if(t<16.35||d.outLap)d.delta=null;
 if(t>=16.35&&t<22||final){
  d.sectors=times.map((v,j)=>{
   const active=!done&&d.sec===j+1,complete=done||j+1<d.sec;
   const sec=active?max(0,d.clock-times.slice(0,j).reduce((s,n)=>s+n,0)):complete?v:null;
   return {n:j+1,seconds:sec,best:bestS[j],done:complete,active,delta:active?d.delta+.19:complete?v-bestS[j]:null}
  })
 }
 return d
}
})();


// R is a separate local data fixture. It shares the same 60 Hz vehicle tape
// as D, including all braking, rev matches and the shift into neutral.
// No fixture ever enters ApexState or the native app.
const reviewFrame=(()=>{
 const positions=[15,13,10,10,8,6,11,9,7,5,4,3];
 const lapTimes=[70093,69495,69057,69332,68632,69016,74823,72410,69451,68874,68931,68247];
 const rows=positions.map((pos,i)=>({lap:i+1,pos,ms:lapTimes[i],pit:i===6,out:i===7,valid:i!==6&&i!==7}));
 const race={kind:'race',start:18,rows,bestMs:68247,bestParts:[21929,28945,17195],theoryMs:68069};
 const current=[21970,29018,17259],ref=[22180,28876,17576],best=[21913,28811,17165];
 const knots=[[0,0],[.04,24],[.074,79],[.104,87],[.145,50],[.173,60],[.213,-90],[.233,-160],[.264,-174],[.288,-142],[.328,-210],[.372,-226],[.409,-205],[.441,-118],[.484,-62],[.514,-70],[.55,25],[.573,51],[.614,69],[.65,48],[.682,-25],[.713,-38],[.741,-68],[.782,-179],[.823,-204],[.856,-173],[.901,-227],[.954,-301],[.978,-331],[1,-385]];
 const trace=[[0,0]];
 for(let i=1;i<knots.length;i++){
  const [x0,y0]=knots[i-1],[x1,y1]=knots[i];
  for(let j=1;j<=5;j++)trace.push([mix(x0,x1,j/5),round(mix(y0,y1,ease(j/5)))])
 }
 // Finish straight. Use the same speed tape to place the final 3 s on
 // the lap distance axis, with the exact live delta at each sample.
 const remain=[0];
 for(let i=179;i>=0;i--)remain[i]=((remain[i+1]||0)+(previewFrame(2820+i).v+previewFrame(2821+i).v)/432);
 while(trace.at(-1)[0]>.943)trace.pop();
 for(let i=0;i<=180;i+=6)trace.push([1-(remain[i]||0)/3430,round(1000*previewFrame(2820+i).delta)]);
 const qual={kind:'qual',lap:8,ms:68247,refMs:68632,bestMs:68247,theoryMs:best.reduce((n,k)=>n+k,0),parts:current,refParts:ref,bestParts:best,trace,bounds:[.328,.741]};
 return i=>{
  const q=i>=1440,f=i-(q?1440:0),t=f/60,finish=t>=3;
  const d=previewFrame(2820+min(1019,f));
  d.t=t+49;d.previewReview=true;
  d.session=q?1:2;d.totalLaps=q?null:12;d.lap=q?8:12;
  d.pos=q?(finish?2:4):3;d.finishPos=finish?d.pos:null;
  d.phase=finish?'finish':q?'flyingLap':'finalLap';
  if(q){
   d.last=finish?d.current:'1:08.632';d.p5={};
   d.sectors=d.sectors.map((s,j)=>({...s,best:ref[j]/1000,delta:s.active?d.delta+.068:(current[j]-ref[j])/1000}));
   d.fuel=(parseFloat(d.fuel)-8.6).toFixed(1)
  }
  if(finish){
   d.lastMs=68247;d.bestMs=68247;d.delta=-.385;d.deltaSource='finish';
   d.raceTime=q?null:lapTimes.reduce((s,v)=>s+v,0)/1000;
   d.debrief=q?qual:race
  }
  return d
 }
})();

function scene(d,t){
 if(!d||d.status==='offline'||(d.status==='paused'&&d.gear==null)){
  resetAnimation();idle(d,t);return
 }
 if(before&&(!!before.demo!==!!d.demo||before.t>d.t+.01||d.t-before.t>.48||before.car!==d.car||before.track!==d.track||before.session!==d.session))resetAnimation();
 if(d.opening&&d.status==='live'&&t<3.82&&!warning(d)){
  opening(d,t);before=d;detail=rightMode(d);return
 }
 if(before&&((d.hasPit&&(!before.hasPit||before.parked&&!d.parked))||(d.finished&&!before.finished))){
  oldLeft=before.parked?{...before,outLap:false,progress:null}:before
 }
 const canShow=d.status==='live'&&d.finished&&d.resultAt!=null&&!warning(d);
 const a=canShow?age(t,d.resultAt):0;
 const k=smo(a,0,.90),clean=1-soft(a,0,.46);
 const morph=d.parked?0:d.hasPit?smo(entryAge(d,t),0,.34):1-smo(age(t,d.pitExitedAt),0,.34);
 brand();
 instruments(d,clean);
 isolate(1-soft(k,0,.47),()=>statusTag(d,t));
 if(k>0){
  isolate(soft(k,.42,1),()=>wide(d.lapReview?'LAP REVIEW':d.session===1?'QUALIFYING':d.session===2?'RACE COMPLETE':'LAP REVIEW',1848,205,52,INK,'right',14,9,925));
  ribbon(a)
 }
 isolate(clean,()=>{coreAC(d,morph);rightTransition(d,t)});
 if(d.lapReview&&canShow){
   isolate(1-smo(a,0,.30),()=>leftPanel(d,t));
   isolate(smo(a,.20,.58),()=>atLine(d,t,k))
  }else if(d.finished&&(!d.hasPit||canShow))atLine(d,t,k);
 else leftPanel(d,t);
 isolate(1-soft(k,0,.5),()=>{footAC(d);stopAccent(d,t)});
 if(d.status==='live'&&!warning(d)&&!d.hasPit&&d.bestGain>0)record(age(t,d.bestAt));
 if(k>0){isolate(soft(k,.5,1),()=>debriefFooter(d,a));reviewChart(d,a)}
 before=d
}
function paint(ms){
 if(!show||document.hidden)return;
 if(ms-lastRx>2300&&lastRx){current={status:'offline',reason:'timeout'};lastRx=0;repaint=true}
 const time=ms/1000,demo=current?.preview!=null,dt=time-lastPaint;
 if(!repaint&&dt<(!current||current.status==='offline'?.08:.006))return;
 repaint=false;lastPaint=time;
 ctx.setTransform(c.width/1920,0,0,c.width/1920,0,0);rect(0,0,1920,1080,BG);
 // Smooth the motion clock briefly between network frames. Telemetry numbers,
 // pit timers, lap timings and the raw pedal arc are never extrapolated.
 const review=demo&&current.review===true;
 const d=demo?(review?reviewFrame:previewFrame)(current.preview):current;
 const timebase=d?.status==='live'?d.t+cl((ms-lastRx)*.001,0,.36):d?.status==='paused'?d.t:time;
 scene(d,timebase);
 if(demo){
  const filmTime=current.preview/60;
  const dissolve=review?max(1-smo(filmTime,0,.32),1-smo(abs(filmTime-24),.035,.45),smo(filmTime,45.35,45.99)):max(1-smo(filmTime,0,.36),smo(filmTime,63.47,63.99));
  if(dissolve>0)isolate(dissolve,()=>rect(0,0,1920,1080,BG));
  rect(873,4,174,31,BG);txt('DEMO',960,28,27,SIGNAL,'center',4)}
 if(ms-lastFrame>1000){
  const fps=round(frameCount*1000/(ms-lastFrame));frameCount=0;lastFrame=ms;
  window.__monitorStats={id:'apex',fps,pitLink:demo||d?.status!=='live'?null:d.pitLink,mode:demo?'DEMO':current?.phase||'AC'}
 }
 frameCount++;
 if(!shown){host.reveal();shown=true}
}
function loop(ms){
 try{paint(ms)}catch(e){console.error(e);host.report({error:'draw'});return}
 requestAnimationFrame(loop)
}
for(let evt of ['resize','orientationchange','meridian-direction','pageshow'])addEventListener(evt,fit);
window.visualViewport?.addEventListener('resize',fit);fit();
host.onTelemetry(d=>{lastRx=performance.now();current=d;repaint=true});
host.onControl(s=>{show=s.visible!==false;shown=false;repaint=true;fit()});
window.mobileReady=ok.then(()=>{fit();requestAnimationFrame(loop)});
})();

