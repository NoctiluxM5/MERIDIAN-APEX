(()=>{
 const api=window.monitor,send=api.send,bar=document.querySelector('header');
 const canvas=document.getElementById('preview'),pin=bar.querySelector('[data-act=hud]');
 let initialHide;
 const show=()=>{clearTimeout(initialHide);bar.classList.add('show')};
 const hide=()=>{clearTimeout(initialHide);bar.classList.remove('show')};
 let hold=null,full=false,locked=false,scheduled=0;
 function cancel(){
   const id=hold;hold=null;
   if(scheduled)cancelAnimationFrame(scheduled);
   scheduled=0;
   if(id!==null){
    if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    send('endDrag');
   }
 }
 api.onControl(s=>{
   if(s.windowState!==true)return;
   full=!!s.full;locked=!!s.locked;
   if(full||locked){cancel();hide()}
   pin.setAttribute('aria-pressed',String(!!s.pinned));
   pin.textContent=s.pinned?'已置顶':'置顶';
   pin.disabled=full;
   bar.querySelector('[data-act=full]').textContent=full?'❐':'□';
   bar.querySelectorAll('[data-act=smaller],[data-act=bigger]').forEach(b=>b.disabled=full);
 });
 if(!api.hud){show();initialHide=setTimeout(()=>{if(!bar.matches(':hover'))hide()},3200)}
 bar.addEventListener('click',e=>{if(e.target.dataset.act)send(e.target.dataset.act)});
 canvas.addEventListener('pointerdown',e=>{
   if(full||locked||hold!==null||e.button!==0||!e.isPrimary)return;
   e.preventDefault();
   hold=e.pointerId;
   canvas.setPointerCapture(hold);
   send('startDrag');
 });
 addEventListener('pointermove',e=>{
   if(hold!==null && e.pointerId===hold){
     if(e.buttons!==1){cancel();return}
     if(!scheduled)scheduled=requestAnimationFrame(()=>{scheduled=0;if(hold!==null)send('drag')});
     return
   }
   if(!locked&&e.clientY<=12)show();else if(e.clientY>42)hide()
 });
 for(const kind of ['pointerup','pointercancel','lostpointercapture'])addEventListener(kind,e=>{
   if(e.pointerId!==hold)return;
   if(kind==='pointerup'&&scheduled)send('drag');
   cancel()
 });
 addEventListener('blur',()=>{cancel();hide()});
 addEventListener('pagehide',cancel);
 addEventListener('contextmenu',e=>{e.preventDefault();cancel();send('menu')});
 // No click or double-click changes dimensions. Only explicit controls do.
 addEventListener('wheel',e=>{
   e.preventDefault();
   if(!full&&!locked&&hold===null&&!e.buttons&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&e.deltaY)
    send('scale',e.deltaY<0?1:-1);
 },{passive:false});
 addEventListener('keydown',e=>{
   if(e.ctrlKey||e.metaKey){
    if(['Equal','Minus','NumpadAdd','NumpadSubtract','Digit0','Numpad0'].includes(e.code))e.preventDefault();
    return
   }
   if(e.repeat||e.altKey)return;
   const cmd={KeyM:'pair',KeyH:'hud',KeyD:'demo',KeyR:'resultsDemo',KeyL:'lock',F11:'full',Escape:'escape',Equal:'bigger',Minus:'smaller',NumpadAdd:'bigger',NumpadSubtract:'smaller',Digit0:'reset',Numpad0:'reset'}[e.code];
   if(!cmd)return;
   e.preventDefault();
   if(hold!==null){cancel();if(cmd!=='reset'&&cmd!=='escape')return}
   send(cmd)
 });
})();
