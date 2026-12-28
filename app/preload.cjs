'use strict';
const {ipcRenderer:ipc,contextBridge}=require('electron');
const listen=name=>fn=>{ipc.on(name,(_,data)=>fn(data))};
contextBridge.exposeInMainWorld('monitor',{
 onTelemetry:listen('apex'),onControl:listen('control'),reveal:()=>{},report:()=>{},
 hud:process.argv.includes('--apex-hud'),send:(cmd,value)=>ipc.send('apex-action',cmd,value)
});
