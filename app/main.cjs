'use strict';
const {app,screen,BrowserWindow,Menu,Tray,ipcMain,globalShortcut,shell,dialog}=require('electron');
const path=require('node:path'),fs=require('node:fs'),readline=require('node:readline'),{spawn}=require('node:child_process');
const {MobileHost,networks}=require('./mobile-host.cjs'),{RememberedDisplay}=require('./remembered-display.cjs');
const {ApexState}=require('./state.js');
const profile=path.join(app.getPath('appData'),'MERIDIAN-APEX'),name='MERIDIAN APEX',icon=path.join(__dirname,'icon.ico'),ui=path.join(__dirname,'renderer'),root=path.resolve(__dirname,'../../..');
fs.mkdirSync(profile,{recursive:true});app.setPath('userData',profile);app.setName(name);
const optPath=path.join(profile,'view.json');let opts={};
try{
 const saved=JSON.parse(fs.readFileSync(optPath,'utf8'));
 if(saved&&typeof saved==='object'&&!Array.isArray(saved))opts=saved
}catch{}
// Ignore the old end-stop preference even if an older build saved it on exit.
delete opts.throttleEnd;
let desk,hud,pairWin,tray,closing=false,peak=null,peakTimer,bridge,respawn,stopper,err='',generation=0,seq=0,readyHud=false;
let reviewDemo=false;
let demo=process.argv.includes('--demo'),demoStart=performance.now(),state=new ApexState(),current=state.reset(),lastRead=0;
const remembered=new RememberedDisplay(path.join(profile,'mobile-display.json'));
const host=new MobileHost({change:why=>{pushPair();if(why!=='scene')syncTray();if(why==='leave'&&!alive(pairWin))host.stop()},remembered});
function pitStatus(d){
 const z=d.p5;if(!z||demo||d.status!=='live')return [];
 const review=z.review;
 const mask=review?.mask,seen=review?.confirmed||0;
 const values=[
   Number.isFinite(z.limit)?'通道限速    '+z.limit+' km/h':'',
   Number.isFinite(z.ahead)?'车位纵向    '+(z.estimated?'估算 ':'')+z.ahead.toFixed(1)+' m':'',
   Number.isFinite(z.preset)?'进站预设    '+(z.preset+1):'',
   z.window?'强制进站    '+({open:'窗口开放',closing:'窗口即将关闭',valid:'游戏确认已计入'}[z.window]||''):'',
   Number.isFinite(z.avg)?'近期圈耗    '+z.avg.toFixed(2)+' L / 圈':'',
   Number.isFinite(z.range)?'预计续航    '+z.range.toFixed(1)+' 圈':'',
   z.short>0?'预计还需    '+z.short.toFixed(1)+' L':''
 ];
 if(review&&seen){
  values.push('最近一次停站    '+(Number.isFinite(review.stop)?review.stop.toFixed(2)+' s':'已记录'));
  for(const [name,bit,label] of [['tyres',1,'轮胎'],['fuel',2,'加油'],['repair',4,'维修']]){
   if(!(seen&bit))continue;
   const details=bit===1?({3:'前轴',12:'后轴',15:'四轮'}[mask]||'配方变化'):bit===2&&Number.isFinite(review.litres)?'+'+review.litres.toFixed(1)+' L':'已检测';
   values.push('  '+label+'   '+details+(Number.isFinite(review[name])?'    '+review[name].toFixed(2)+' s':''))
  }
 }
 return values
}
function alive(w){return w&&!w.isDestroyed()&&!w.webContents.isDestroyed()}
function save(){try{fs.writeFileSync(optPath,JSON.stringify(opts))}catch{}}
function safeWindow(settings,preload='preload.cjs',args=[]){
 const w=new BrowserWindow({frame:false,autoHideMenuBar:true,show:false,backgroundColor:'#090b0d',title:name,icon,...settings,
  webPreferences:{preload:path.join(__dirname,preload),additionalArguments:args,contextIsolation:true,sandbox:true,nodeIntegration:false,backgroundThrottling:false}});
 w.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 w.webContents.on('will-navigate',e=>e.preventDefault());
 w.webContents.on('will-attach-webview',e=>e.preventDefault());
 w.webContents.on('render-process-gone',(_e,detail)=>{if(!closing&&alive(w)&&detail.reason!=='clean-exit')w.reload()});
 return w
}
function showWin(w){if(!alive(w))return;if(w.isMinimized())w.restore();w.show();w.focus()}
const layout=require('./window-layout.cjs');
const windows=()=>[desk,hud].filter(alive);
const full=w=>w.big||w.isFullScreen();
const area=b=>screen.getDisplayMatching(b).workArea;
function saveView(w,now=false){
 clearTimeout(w.viewTimer);
 const store=()=>{
  if(!alive(w))return;
  opts[w.viewKey]={...w.box};save()
 };
 if(now)store();else w.viewTimer=setTimeout(store,320)
}
function writeBounds(w,b,force=false){
 const old=w.box;
 if(!force&&old.x===b.x&&old.y===b.y&&old.width===b.width&&old.height===b.height)return;
 w.box=b;w.setBounds({...b},false);saveView(w)
}
function endDrag(w){
 const d=w.drag;w.drag=null;
 if(!d||!d.moving||full(w)||w.isMinimized())return;
 const b=w.box;
 writeBounds(w,layout.fit(b.x,b.y,b.width,area(b)),true)
}
function beginDrag(w){
 if(full(w)||w.clickThrough||w.isMinimized()||w.drag)return;
 w.drag=layout.begin(w.box,screen.getCursorScreenPoint())
}
function drag(w){
 if(!w.drag||full(w)||w.clickThrough||w.isMinimized())return;
 const b=layout.drag(w.drag,screen.getCursorScreenPoint());
 if(b)writeBounds(w,b)
}
function sendState(w){
 if(alive(w))w.webContents.send('control',{windowState:true,pinned:full(w)||w.pinned,full:!!full(w),locked:w.clickThrough})
}
function setLevel(w){
 if(!alive(w))return;
 const top=full(w)||w.pinned;
 if(top)w.setAlwaysOnTop(true,'screen-saver');else w.setAlwaysOnTop(false);
 w.setOpacity(full(w)?1:opts[w.alphaKey]||1);
 if(alive(pairWin)){pairWin.setAlwaysOnTop(true,'screen-saver');if(pairWin.isVisible())pairWin.moveTop()}
 sendState(w)
}
function pin(w){
 if(!alive(w)||full(w))return;
 w.pinned=!w.pinned;opts[w.pinKey]=w.pinned;save();setLevel(w);syncTray()
}
function lock(w,flag=!w.clickThrough){
 if(!alive(w)||full(w)||flag===w.clickThrough)return;
 endDrag(w);
 w.clickThrough=flag;
 w.setIgnoreMouseEvents(flag);w.setFocusable(!flag);
 if(flag)w.blur();
 sendState(w);syncTray()
}
function normal(w,then){
 if(!alive(w))return;
 if(!full(w))return then();
 w.afterFull=then;
 w.setFullScreen(false)
}
function toggleFull(w){
 if(!alive(w))return;
 if(full(w))return normal(w,()=>{});
 endDrag(w);if(w.clickThrough)lock(w,false);
 w.big=true;setLevel(w);w.setFullScreen(true);syncTray()
}
function size(w,step,exact){
 if(!alive(w)||w.drag||w.clickThrough||full(w))return;
 const a=area(w.box);
 writeBounds(w,layout.zoom(w.box,a,step,exact))
}
function reset(w){
 if(!alive(w)){desktop();w=desk}
 if(w.isMinimized())w.restore();
 normal(w,()=>{
  if(w.clickThrough)lock(w,false);
  w.drag=null;writeBounds(w,layout.centered(640,area(w.box)),true);
  opts[w.alphaKey]=1;save();setLevel(w);showWin(w);syncTray()
 })
}
function move(w,id){
 const a=screen.getAllDisplays().find(s=>s.id===id)?.workArea;
 if(!a||!alive(w))return;
 normal(w,()=>{w.drag=null;writeBounds(w,layout.centered(w.box.width,a),true);w.showInactive()})
}
function placeAgain(){
 for(const w of windows()){
  w.drag=null;
  const b=w.box,fit=layout.fit(b.x,b.y,b.width,area(b));
  if(full(w)){w.box=fit;saveView(w)}
  else writeBounds(w,fit,true)
 }
 syncTray()
}
function loadView(w){
 w.loadFile(path.join(ui,'index.html')).then(()=>{
  if(alive(w)){w.showInactive();setLevel(w);broadcast(true)}
 }).catch(()=>{if(alive(w))dialog.showErrorBox(name,'请完整解压测试包，重新启动。')})
}
function instrument(aux){
 const key=aux?'auxView2':'mainView2',pinKey=aux?'auxPinned':'mainPinned',alphaKey=aux?'auxOpacity':'mainOpacity';
 const last=opts[key]||opts[aux?'hud':'desk'];
 const a=layout.valid(last)?area(last):screen.getPrimaryDisplay().workArea;
 const b=layout.restore(last,a,!opts[key],aux),pinned=opts[pinKey]!==false;
 const w=safeWindow({...b,minWidth:320,minHeight:180,maximizable:false,alwaysOnTop:pinned,
    title:aux?'MERIDIAN APEX  ·  副屏':name},'preload.cjs',aux?['--apex-hud']:[]);
 Object.assign(w,{viewKey:key,alphaKey,pinKey,pinned,box:b,clickThrough:false,big:false,drag:null});
 w.setAspectRatio(16/9);
 w.on('blur',()=>endDrag(w));
 w.on('minimize',()=>{w.drag=null});
 w.on('restore',()=>{setLevel(w);broadcast(true)});
 w.webContents.on('did-finish-load',()=>{w.drag=null;sendState(w)});
 // Only a genuine resize gesture can replace the canonical dimensions.
 w.on('will-resize',(e,r)=>{
  if(full(w)||w.drag||w.clickThrough){e.preventDefault();return}
  if(layout.valid(r))w.manual={...r}
 });
 w.on('resized',()=>{
  const r=w.manual;w.manual=null;
  if(!r||w.drag||full(w))return;
  writeBounds(w,layout.fit(r.x,r.y,r.width,area(r)),true)
 });
 w.on('enter-full-screen',()=>{w.big=true;w.manual=null;w.drag=null;setLevel(w);syncTray()});
 w.on('leave-full-screen',()=>{
  w.big=false;w.drag=null;w.manual=null;
  writeBounds(w,{...w.box},true);setLevel(w);syncTray();
  const next=w.afterFull;w.afterFull=null;next?.()
 });
 w.on('close',()=>saveView(w,true));
 w.on('closed',()=>{
  clearTimeout(w.viewTimer);
  if(aux)hud=null;else desk=null;
  syncTray();
  if(!closing&&!windows().length&&!host.active&&!alive(pairWin))app.quit()
 });
 return w
}
function desktop(){
 if(alive(desk)){if(desk.clickThrough)lock(desk,false);return showWin(desk)}
 desk=instrument(false);loadView(desk);syncTray()
}
// An opt-in second screen is separate from pinning the current instrument.
function extra(){
 if(alive(hud)){hud.close();return}
 hud=instrument(true);
 const other=screen.getAllDisplays().find(d=>!alive(desk)||screen.getDisplayMatching(desk.box).id!==d.id);
 if(other&&!opts.auxView2)writeBounds(hud,layout.centered(640,other.workArea));
 loadView(hud);syncTray()
}
let expiry;
function pushPair(){
 if(!alive(pairWin))return;
 const t=host.ticket();pairWin.webContents.send('pair-state',{
  choices:networks().map(({address,name})=>({name,address})),current:host.net?.address,address:host.origin,active:host.active,known:!!host.session,
  theme:'dark',lang:'zh-CN',remembered:host.remembered,expired:!!host.pin&&!t,digits:t?.tries?t.digits:'',locked:t?.tries===0,expires:t?.until,modules:t?.modules,error:err,demo
 })
}
async function bind(address,newCode=false,restore=false){
 const n=++generation,items=networks(),saved=remembered.saved;
 const row=items.find(x=>x.address===address)||(!restore&&items[0]);
 if(!row||restore&&row.name!==saved?.adapter){if(!restore){err='network';pushPair()}return}
 err='';
 try{
  if(!host.listening||host.net.address!==row.address||host.net.netmask!==row.netmask){
   const p=saved?.address===row.address?saved.port:42886;
   if(!await host.open(row,p)||generation!==n)return;
   if(restore&&host.port!==p){host.stop();return}
  }
  if(!restore&&alive(pairWin)&&(newCode||(!host.active&&!host.ticket()&&!host.remembered))){host.invite();clearTimeout(expiry);expiry=setTimeout(pushPair,120100)}
  if(!alive(pairWin)&&!host.remembered&&!host.session)host.stop()
 }catch{if(generation===n)err='bind'}
 pushPair();syncTray()
}
function pair(){
 if(alive(pairWin)){showWin(pairWin);pushPair();return}
 const a=screen.getPrimaryDisplay().workArea;
 const w=pairWin=safeWindow({alwaysOnTop:true,width:Math.min(a.width,856),height:Math.min(a.height,526),resizable:false,maximizable:false},'pair-preload.cjs',['--meridian-lang=zh-CN']);
 w.setAlwaysOnTop(true,'screen-saver');
 w.on('closed',()=>{pairWin=null;host.pin=null;clearTimeout(expiry);if(!host.remembered&&!host.session){generation++;host.stop()}syncTray()});
 w.loadFile(path.join(ui,'pair.html')).then(()=>{if(!alive(w))return;showWin(w);bind(host.net?.address||remembered.saved?.address)})
}
function mobileOff(){generation++;host.stop();if(alive(pairWin))pairWin.close();opts.noMobile=true;save();syncTray()}
ipcMain.on('pair-action',(e,act,value)=>{
 if(!alive(pairWin)||e.sender!==pairWin.webContents)return;
 switch(act){
 case 'close':pairWin.close();break;case 'stop':mobileOff();break;
 case 'forget':if(!host.forget()){err='storage';pushPair();return}bind(host.net?.address,true);break;
 case 'refresh':bind(host.net?.address,true);break;case 'select':bind(value,true);break
 }
});
ipcMain.on('meridian-window',(e,act)=>{
 if(!alive(pairWin)||e.sender!==pairWin.webContents)return;
 if(act==='close')pairWin.close();if(act==='minimize')pairWin.minimize()
});
let lastSent=0;
function broadcast(force=false){
 const now=performance.now(),msg=demo?{preview:Math.floor((now-demoStart)*.06)%(reviewDemo?2760:3840),review:reviewDemo}:current;
 if(!force&&now-lastSent<((demo||msg.status==='live'||msg.status==='replay')?10:225))return;
 lastSent=now;
 for(let w of [desk,hud])if(alive(w)&&!w.isMinimized()&&w.isVisible())w.webContents.send('apex',msg);
 host.frame(msg)
}
function read(){
 const id=++seq;
 const proc=bridge=spawn(path.join(__dirname,'ACBridge.exe'),[],{windowsHide:true,stdio:['ignore','pipe','ignore']});
 let done=false;
 function end(){
  if(done||id!==seq||closing)return;
  done=true;bridge=null;current=state.update({status:'error',reason:'bridge_error'});broadcast(true);
  respawn=setTimeout(read,2500)
 }
 proc.once('error',end);proc.once('close',end);
 readline.createInterface({input:proc.stdout,crlfDelay:Infinity}).on('line',s=>{
  if(done||closing||id!==seq||s.length>32768)return;
  let r;try{r=JSON.parse(s)}catch{return}
  lastRead=performance.now();current=state.update(r,lastRead);
  if(current.status==='live'&&current.rawGas!=null&&(peak==null||current.rawGas>peak)){
   peak=current.rawGas;
   // Update the tray even if successive peaks have the same integer part.
   if(!peakTimer)peakTimer=setTimeout(()=>{peakTimer=null;syncTray()},250)
  }
  if(!demo)broadcast(current.events.length>0)
 })
}
function demoMode(next){
 reviewDemo=next==='review';demo=!!next;demoStart=performance.now();pushPair();broadcast(true);syncTray()
}
function toggleDemo(){demoMode(demo?null:'drive')}
const percent=v=>v==null?'--':String(v)+'%';
function pedalMenu(){
 return [
  {label:'本次实机油门峰值    '+percent(peak),enabled:false},
  {label:'清除峰值',click:()=>{peak=null;syncTray()}}
 ]
}
function windowMenu(w){
 const open=!!alive(w),fs=open&&!!full(w),can=open&&!fs&&!w.clickThrough;
 const enabled=!!can;
 return [
  {label:'当前仪表置顶   H',type:'checkbox',checked:open&&(fs||w.pinned),enabled:open&&!fs,click:()=>pin(w)},
  {label:fs?'退出全屏   Esc':'全屏并置顶   F11',enabled:open,click:()=>toggleFull(w)},
  {label:'恢复 640 × 360 并居中   0',click:()=>reset(w)},
  {label:'锁定并穿透鼠标'+(readyHud?'   Ctrl+Alt+F9':''),enabled:open&&!fs,type:'checkbox',checked:open&&w.clickThrough,click:()=>lock(w)},
  {label:'大小（也可滚轮调整）',enabled,submenu:[320,416,512,640,800,960,1280,1600].map(n=>({label:n+' × '+(n*9/16),enabled:open&&n<=layout.limit(area(w.box)),click:()=>size(w,0,n)}))},
  {label:'不透明度',enabled,submenu:[1,.9,.8,.7,.55].map(v=>({label:Math.round(v*100)+'%',type:'radio',checked:open&&(opts[w.alphaKey]||1)===v,click:()=>{if(!alive(w))return;opts[w.alphaKey]=v;save();setLevel(w);syncTray()}}))},
  {label:'移至显示器',enabled:open,submenu:screen.getAllDisplays().map((d,i)=>({label:'屏幕 '+(i+1)+'   '+d.size.width+' × '+d.size.height,click:()=>move(w,d.id)}))}
 ]
}
function menuItems(w){
 const other=w===hud?desk:hud;
 return [
  {label:'MERIDIAN  /  APEX     1.0.0'+(alive(w)&&w===hud?'   ·   副屏':''),enabled:false},
  {label:'显示主仪表',click:desktop},
  ...windowMenu(w),
  {type:'separator'},
  {label:host.active?'已连接手机  /  管理配对':'扫码连接手机或平板   M',click:()=>act(w,'pair')},
  {label:'关闭移动输出',enabled:host.listening,click:mobileOff},
  {label:'油门原始读数',submenu:pedalMenu()},
  {label:'多屏与游戏内 HUD',submenu:[
   {label:alive(hud)?'关闭额外副屏':'另开一块副屏仪表',click:extra},
   ...(alive(other)?[{label:other===hud?'额外副屏设置':'主仪表设置',submenu:windowMenu(other)}]:[]),
   {label:'AC 原生 HUD 安装目录',click:()=>shell.openPath(path.join(root,'HUD'))}
  ]},
  {type:'separator'},
  {label:'AC 实机',type:'radio',checked:!demo,click:()=>{if(demo)toggleDemo()}},
  {label:'64 秒进站小样（无声）   D',type:'radio',checked:demo&&!reviewDemo,click:()=>demoMode('drive')},
  {label:'46 秒正赛与排位结算（无声）   R',type:'radio',checked:demo&&reviewDemo,click:()=>demoMode('review')},
  {label:'当前连接状态',click:()=>{
   const info={title:name,message:'AC  /  '+current.status.toUpperCase()+(demo?'   ·   演示中':''),detail:[current.reason||'',current.car||'',current.track||'',current.rpm!=null?current.rpm+' RPM':'',
    current.status==='live'?'进站数据    '+({direct:'CSP 作业状态 + AC 共享内存',legacy:'CSP 轮胎数据 + AC 共享内存'}[current.pitLink]||'AC 共享内存'):'',
    ...['tyres','fuel','repair'].map(key=>{
     const state=current.service?.[key];
     if(demo||current.status!=='live'||!state)return '';
     const task={tyres:'换胎',fuel:'加油',repair:'维修'}[key];
     return task+'    '+(state==='active'?'作业中':'已检测到变化')
    }),
    ...pitStatus(current),
    'AC 油门读数    '+percent(current.rawGas),
    '实机油门峰值    '+percent(peak),
    host.active?'手机已连接':'',readyHud?'Ctrl+Alt+F9 可切换鼠标穿透':'托盘菜单可取消鼠标穿透'].filter(Boolean).join('\n')};
   if(alive(w))dialog.showMessageBox(w,info);else dialog.showMessageBox(info)
  }},
  {label:'使用说明',click:()=>shell.openPath(path.join(root,'README-中文.txt'))},
  {type:'separator'},{label:'退出 APEX',click:()=>app.quit()}]
}
function syncTray(){if(tray&&!closing)tray.setContextMenu(Menu.buildFromTemplate(menuItems(desk||hud)))}
function act(w,k,arg){
 if(k==='pair'){opts.noMobile=false;save();pair();return}
 if(!alive(w))return;
 switch(k){
  case 'menu':endDrag(w);Menu.buildFromTemplate(menuItems(w)).popup({window:w});break;
  case 'hud':pin(w);break;
  case 'lock':lock(w);break;
  case 'demo':demoMode(demo&&!reviewDemo?null:'drive');break;
  case 'resultsDemo':demoMode(demo&&reviewDemo?null:'review');break;
  case 'close':w.close();break;
  case 'min':w.minimize();break;
  case 'full':toggleFull(w);break;
  case 'escape':if(full(w))normal(w,()=>{});else if(w.clickThrough)lock(w,false);break;
  case 'reset':reset(w);break;
  case 'bigger':size(w,1);break;
  case 'smaller':size(w,-1);break;
  case 'scale':if(arg===1||arg===-1)size(w,arg);break;
  case 'startDrag':beginDrag(w);break;
  case 'drag':drag(w);break;
  case 'endDrag':endDrag(w);break;
 }
}
ipcMain.on('apex-action',(e,k,arg)=>{for(let w of [desk,hud])if(alive(w)&&e.sender===w.webContents)act(w,k,arg)});
if(!app.requestSingleInstanceLock())app.quit();
else{
 app.on('second-instance',(_e,argv)=>app.whenReady().then(()=>{desktop();if(argv.includes('--demo')&&!demo)toggleDemo()}));
 app.on('before-quit',()=>{closing=true;clearTimeout(respawn);clearTimeout(peakTimer);clearInterval(stopper);bridge?.kill();globalShortcut.unregisterAll();host.stop();tray?.destroy()});
 app.on('window-all-closed',()=>{if(!host.active&&!closing)app.quit()});
 app.whenReady().then(()=>{
  Menu.setApplicationMenu(null);tray=new Tray(icon);tray.setToolTip(name+'   ·   1.0.0');tray.on('double-click',desktop);

  readyHud=globalShortcut.register('Control+Alt+F9',()=>{
   const locked=windows().filter(w=>w.clickThrough);
   if(locked.length)locked.forEach(w=>lock(w,false));
   else if(alive(desk||hud))lock(desk||hud,true)
  });
  screen.on('display-removed',placeAgain);
  screen.on('display-metrics-changed',placeAgain);
  screen.on('display-added',()=>syncTray());
  desktop();syncTray();read();
  let stamp=0;
  stopper=setInterval(()=>{
   let now=performance.now();
   if(now-stamp>=250){stamp=now;if(current.status!=='offline'&&now-lastRead>2200)current=state.tick(now);if(!demo&&current.status!=='live')broadcast()}
   if(demo)broadcast()
  },16);
  if(remembered.saved&&!opts.noMobile)bind(remembered.saved.address,false,true)
 })
}
