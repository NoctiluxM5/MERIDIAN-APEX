// Offline checks, including rounding drift and a P1 view saved out of bounds.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const layout=require('../runtime/resources/app/window-layout.cjs');
const {ApexState}=require('../runtime/resources/app/state.js');
const {MobileHost}=require('../runtime/resources/app/mobile-host.cjs');
const area={x:0,y:0,width:1920,height:1040};
const portrait={x:-900,y:-280,width:900,height:1560};
const initial=layout.centered(640,area);
test('stuck P1 dimensions are recoverable on first run',()=>{
 for(const b of [null,{}, {x:0,y:0,width:4600,height:2600},{x:0,y:0,width:1750,height:960},{x:220,y:45,width:655,height:522}]){
  assert.deepEqual(layout.restore(b,area,true),initial)
 }
 const old={x:50,y:40,width:512,height:288};
 assert.deepEqual(layout.restore(old,area,true),old)
});
test('no movement when pressed at one point or under threshold',()=>{
 const d=layout.begin(initial,{x:21,y:42});
 for(let i=0;i<15000;i++)assert.equal(layout.drag(d,{x:21+(i%4),y:42}),null);
 assert(!d.moving)
});
test('drag de-duplicates positions and never accumulates DPI rounding errors',()=>{
 for(let scale of [1,1.25,1.5,1.75,2]){
  const d=layout.begin(initial,{x:0,y:0});
  for(let i=0;i<2000;i++){
   let p={x:Math.round((i%850+6)/scale),y:Math.round((i%300+5)/scale)};
   const r=layout.drag(d,p);
   if(r){assert.equal(r.width,640);assert.equal(r.height,360);r.width+=2;r.height+=3}
   assert.equal(layout.drag(d,p),null);
  }
  assert.deepEqual(d.b,initial)
 }
});
test('presets, shrinking from oversize and both 16:9 limits',()=>{
 for(const a of [area,portrait,{x:100,y:0,width:1366,height:728}]){
  let b=layout.zoom({...initial,width:5000,height:2812},a,-1);
  assert.equal(b.width,layout.limit(a)-32);
  for(let i=0;i<100;i++)b=layout.zoom(b,a,-1);
  assert.equal(b.width,320);
  for(let i=0;i<100;i++){
   b=layout.zoom(b,a,1);
   assert.equal(b.width*9,b.height*16);
   assert(b.x>=a.x&&b.y>=a.y&&b.x+b.width<=a.x+a.width&&b.y+b.height<=a.y+a.height)
  }
  assert.equal(b.width,layout.limit(a));
  assert.equal(layout.zoom(b,a,0,640).width,640)
 }
});
test('moving across a portrait display and unplugging a display keeps the instrument reachable',()=>{
 const b=layout.fit(-1020,-320,640,portrait);
 assert.equal(b.width,640);
 assert.equal(b.x,-900);
 assert.equal(b.y,-280);
 assert.deepEqual(layout.restore(b,area),{x:0,y:0,width:640,height:360})
});
test('raw percentages stay intact and only displayed integers round',()=>{
 const s=new ApexState();
 for(const gas of [null,0,15.01,97.7,98,98.97,99,99.3,99.49999,99.5,99.51,99.999994,100]){
  const d=s.update({status:'live',gas,brake:99.06},1);
  assert.equal(d.rawGas,gas);assert.equal(d.gas,gas==null?null:Math.round(gas));assert.equal(d.brake,99);
 }
});
test('mobile sends raw values immediately and only rate-limits stationary results after the animation',()=>{
 let clock=0;
 const frames=[];
 const h=new MobileHost({clock:()=>clock});
 h.peer={readyState:1,bufferedAmount:0,send:msg=>frames.push(JSON.parse(msg)[1])};
 const m={status:'live',speed:0,gas:0,rawGas:0,flag:0,resultAt:50,t:51,finishTrace:[[0,98],[1,110]]};
 h.frame(m);h.frame(m);assert.equal(frames.length,2);
 m.t=54;h.frame(m);assert.equal(frames.length,3);
 clock=99;h.frame(m);assert.equal(frames.length,3);
 clock=100;h.frame(m);assert.equal(frames.length,4);
 h.frame({...m,flag:2});assert.equal(frames.length,5);
 h.frame({...m,flag:2,events:['pitEnter']});assert.equal(frames.length,6);
 h.frame({...m,status:'paused'});assert.equal(frames.length,7);
 h.frame(m);assert.equal(frames.length,8);
 const moving={...m,resultAt:null,finishTrace:null,gas:99,rawGas:99.2,speed:33};
 h.frame(moving);h.frame(moving);assert.equal(frames.length,10);assert.deepEqual(frames.at(-1),moving);
});
