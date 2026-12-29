const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert').strict,{EventEmitter}=require('events'),Module=require('module');
const wd=path.resolve(__dirname,'../runtime/resources/app');
const base=fs.mkdtempSync(path.join(require('os').tmpdir(),'apex-test-'));
const profile=path.join(base,'MERIDIAN-APEX');
fs.mkdirSync(profile);
const opts=path.join(profile,'view.json');
fs.writeFileSync(opts,JSON.stringify({desk:{x:125,y:20,width:8209,height:5200},throttleEnd:98,auxOpacity:.7}));
let cursor={x:901,y:451},writes=0;
let windows=[],keys={},mobile,info,child,stop=0,menu;
class W extends EventEmitter{
 constructor(opts){super();this.opts=opts;this.webContents=new EventEmitter;this.webContents.setWindowOpenHandler=()=>{};this.webContents.isDestroyed=()=>false;this.webContents.send=(channel,value)=>this[channel]=value;this.shown=false;this.ignore=false;windows.push(this)}
 async loadFile(p){assert(fs.existsSync(p));assert(fs.existsSync(this.opts.webPreferences.preload));assert(this.opts.webPreferences.sandbox)}
 showInactive(){this.shown=true}
 show(){this.shown=true}focus(){}blur(){}getPosition(){return[this.opts.x,this.opts.y]}setPosition(){assert.fail('old path')} setAspectRatio(v){this.aspect=v}
 setAlwaysOnTop(x){this.top=x}setOpacity(o){this.opacity=o}setFocusable(o){this.focusable=o}setIgnoreMouseEvents(v){this.ignore=v}
 isDestroyed(){return !!this.dead}isVisible(){return this.shown} setBounds(b){
  writes++;
  assert(Number.isInteger(b.x)&&Number.isInteger(b.y));assert.equal(b.width*9,b.height*16);
  Object.assign(this.opts,{...b,width:b.width+1,height:b.height+2})
 }
 getBounds(){const {x,y,width,height}=this.opts;return{x,y,width,height}}
 isFullScreen(){return !!this.full}setFullScreen(v){this.full=v;this.emit(v?'enter-full-screen':'leave-full-screen')}isMinimized(){return false}isMaximized(){return false}
 close(){this.emit('close');this.dead=true;this.emit('closed')}
}
const e=new EventEmitter,app=Object.assign(new EventEmitter,{getPath:()=>base,setPath(){},setName(){},requestSingleInstanceLock:()=>true,whenReady:async()=>{},quit(){this.emit('before-quit');stop++}});
const area={id:1,workArea:{x:0,y:0,width:1920,height:1080},size:{width:1920,height:1080}};
const electron={app,BrowserWindow:W,Tray:class extends EventEmitter{setToolTip(){}setContextMenu(m){menu=m}destroy(){}},Menu:{setApplicationMenu(){},buildFromTemplate:m=>m},ipcMain:e,globalShortcut:{register(k,cb){keys[k]=cb;return true},unregister(k){delete keys[k]},unregisterAll(){keys={}}},screen:{on(){},getCursorScreenPoint:()=>({...cursor}),getAllDisplays:()=>[area],getPrimaryDisplay:()=>area,getDisplayMatching:()=>area}};
electron.dialog={showMessageBox(_w,message){info=message}};
const {MobileHost}=require(wd+'/mobile-host.cjs');
const frame=MobileHost.prototype.frame;
MobileHost.prototype.frame=function(data){mobile=data;frame.call(this,data)};
const real=Module._load;
Module._load=function(n,p,z){
 if(n==='electron')return electron;
 if(n==='node:child_process'&&p.filename.endsWith('main.cjs'))return{spawn(file){assert(fs.existsSync(file));assert(file.endsWith('ACBridge.exe'));child=new EventEmitter();child.stdout=new(require('stream').PassThrough)();child.kill=()=>{child.stdout.end();child.killed=true};return child}};
 return real.call(this,n,p,z)
}
require(wd+'/main.cjs');
const wait=dt=>new Promise(r=>setTimeout(r,dt));
(async()=>{
 await wait(45);
 const desk=windows[0],act=(w,k,v)=>e.emit('apex-action',{sender:w.webContents},k,v);
 const cmd=(label,items=menu)=>items.find(i=>i.label?.includes(label));
 assert(cmd(require(path.join(wd,'package.json')).version));
 assert.equal(desk.box.width,640);
 assert(desk.top&&desk.isVisible());
 assert.equal(desk.aspect,16/9);
 act(desk,'startDrag');
 for(let i=0;i<1000;i++)act(desk,'drag');
 assert.equal(writes,0);
 act(desk,'scale',1);assert.equal(writes,0);
 const baseX=desk.box.x;
 for(let m=0;m<10000;m++){
  cursor.x=901+(m%141);
  act(desk,'drag');assert.equal(desk.box.width,640);assert.equal(desk.box.height,360);
 }
 cursor.x=1001;act(desk,'drag');
 assert.equal(desk.box.x,baseX+100);
 act(desk,'endDrag');const count=writes;cursor.x=1250;act(desk,'drag');
 assert.equal(writes,count);
 act(desk,'scale',-1);assert.equal(desk.box.width,608);
 act(desk,'smaller');assert.equal(desk.box.width,576);
 act(desk,'bigger');assert.equal(desk.box.width,608);
 act(desk,'scale',1);assert.equal(desk.box.width,640);
 act(desk,'hud');assert(!desk.top);assert.equal(windows.length,1);
 const saved=desk.box;
 act(desk,'full');assert(desk.full&&desk.top);assert.equal(windows.length,1);
 act(desk,'smaller');act(desk,'startDrag');act(desk,'drag');assert.deepEqual(desk.box,saved);
 act(desk,'escape');assert(!desk.full&&!desk.top);
 act(desk,'hud');assert(desk.top);
 act(desk,'lock');assert(desk.ignore&&!desk.focusable);
 keys['Control+Alt+F9']();assert(!desk.ignore&&desk.focusable);
 act(desk,'full');act(desk,'reset');assert(!desk.full);assert.equal(desk.box.x,640);assert.equal(desk.box.y,360);
 assert.equal(windows.length,1);
 let blocked=false;
 act(desk,'startDrag');desk.emit('will-resize',{preventDefault:()=>blocked=true},{...desk.box,width:900});
 assert(blocked);desk.emit('blur');assert(!desk.drag);
 desk.emit('will-resize',{preventDefault:()=>assert.fail()},{...desk.box,width:800,height:450});desk.emit('resized');
 assert.equal(desk.box.width,800);
 act(desk,'reset');
 cmd('另开一块',cmd('多屏与游戏内').submenu).click();await wait(25);
 const hud=windows[1];assert(hud.top);assert.equal(hud.opacity,.7);
 act(hud,'scale',-1);assert.equal(hud.box.width,448);assert.equal(desk.box.width,640);
 child.stdout.write('{"status":"live","gear":3,"rpm":6402,"speed":129,"gas":99.2,"brake":100,"car":"test car","lap":1,"session":0}\n');
 await wait(30);assert.equal(hud.apex.rpm,6402);assert.equal(desk.apex.gas,99);
 const pedal=()=>cmd('油门原始读数').submenu;
 assert(!pedal().some(i=>i.type==='radio'));
 for(const data of [desk.apex,hud.apex,mobile]){
  assert.equal(data.rawGas,99.2);assert.equal(data.gas,99);assert.equal(data.brake,100);
 }
 child.stdout.write('{"status":"live","gear":3,"speed":0,"gas":99.999994,"session":0}\n');
 await wait(275);
 cmd('当前连接状态').click();
 assert(info.detail.includes('99.999994%'));assert(info.detail.includes('AC 共享内存'));assert(cmd('99.999994%',pedal()));
 for(const data of [desk.apex,hud.apex,mobile]){
  assert.equal(data.rawGas,99.999994);assert.equal(data.gas,100)
 }
 cmd('清除峰值',pedal()).click();assert(cmd('--',pedal()));
 child.stdout.write('{"status":"live","gear":3,"speed":0,"gas":98,"session":0}\n');
 await wait(35);
 for(const data of [desk.apex,hud.apex,mobile])assert.equal(data.gas,98);
 act(desk,'demo');await wait(105);assert(hud.apex.preview>0);act(desk,'demo');assert.equal(hud.apex.gear,3);
 act(desk,'resultsDemo');await wait(110);assert(hud.apex.review&&hud.apex.preview>0&&mobile.review);assert.equal(desk.apex.preview,hud.apex.preview);
 act(desk,'resultsDemo');assert.equal(desk.apex.gear,3);
 cmd('46 秒').click();assert(desk.apex.review);cmd('AC 实机').click();assert.equal(desk.apex.gear,3);
 hud.close();assert.equal(stop,0);
 await wait(2560);assert.equal(desk.apex.status,'offline');assert.equal(desk.apex.reason,'timeout');
 child.stdout.write('{"status":"live","gear":-1,"rpm":1900,"speed":6}\n');await wait(35);assert.equal(desk.apex.gear,-1);
 desk.close();assert.equal(stop,1);assert(child.killed);
 const o=JSON.parse(fs.readFileSync(opts,'utf8'));assert.equal(o.mainView2.width,640);assert(o.mainPinned);
 assert(!Object.hasOwn(o,'throttleEnd'));assert.equal(o.auxOpacity,.7);
 console.log('PASS Electron mock: 1,000 stationary events, 10,000 moving events, fake DPI readback errors, original-window topmost, full, lock, reset, auxiliary screen, throttle, telemetry, disconnect, reconnect, save, quit');
})().catch(e=>{console.error(e);app.quit();process.exitCode=1}).finally(()=>fs.rmSync(base,{force:true,recursive:true}))
