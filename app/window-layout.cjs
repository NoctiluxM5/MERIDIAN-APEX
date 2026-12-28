'use strict';
// The requested logical dimensions are canonical. Chromium can report rounded
// dimensions after moving a frameless window on a non-integral Windows scale.
// Never feed those dimensions back into the next movement.
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const valid=b=>!!b && ['x','y','width','height'].every(k=>Number.isFinite(b[k]) && Math.abs(b[k])<1e6) && b.width>0 && b.height>0;
const limit=a=>Math.max(320,16*Math.floor(Math.min(a.width/16,a.height/9)));
const widthFor=(n,a)=>clamp(16*Math.round(n/16),320,limit(a));
function fit(x,y,requested,a) {
 const width=widthFor(requested,a),height=width*9/16;
 return {x:clamp(Math.round(x),a.x,a.x+a.width-width),y:clamp(Math.round(y),a.y,a.y+a.height-height),width,height};
}
function centered(n,a,bottom=false) {
 const w=widthFor(n,a);
 return fit(a.x+(a.width-w)*.5,a.y+(a.height-w*9/16)*(bottom?.91:.5),w,a)
}
function restore(b,a,legacy=false,aux=false) {
 if(!valid(b)||b.width>limit(a)+4||b.height>a.height+4||legacy&&(b.width>1056||b.height>600||Math.abs(b.width-b.height*16/9)>20))
  return centered(aux?480:640,a,aux);
 return fit(b.x,b.y,b.width,a)
}
function zoom(b,a,delta,exact) {
 const w=widthFor(exact??(widthFor(b.width,a)+delta*32),a);
 return fit(b.x+(b.width-w)*.5,b.y+(b.height-w*9/16)*.5,w,a)
}
function begin(b,cursor) {return {b:{...b},origin:cursor,previous:cursor,moving:false}}
function drag(d,p) {
 if(!d||d.previous.x===p.x&&d.previous.y===p.y)return null;
 const dx=p.x-d.origin.x,dy=p.y-d.origin.y;
 if(!d.moving&&Math.max(Math.abs(dx),Math.abs(dy))<4)return null;
 d.moving=true;d.previous=p;
 return {...d.b,x:Math.round(d.b.x+dx),y:Math.round(d.b.y+dy)}
}
module.exports={valid,limit,widthFor,fit,centered,restore,zoom,begin,drag};
