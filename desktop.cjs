const {app, BrowserWindow, protocol, net, session, screen, ipcMain} = require('electron');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const {startSpeech}=require('./windows-speech.cjs');

const origin = 'chancel://studio';
protocol.registerSchemesAsPrivileged([{scheme:'chancel',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');
const files = new Set(['/index.html','/app.js','/bible.js','/library.js','/matcher.js','/style.css']);
const preferences = {contextIsolation:true,nodeIntegration:false,sandbox:true};
let main, stopSpeech;
const outputs = new Map();

function outputDisplay(mode) {
  const operator=screen.getDisplayMatching(main.getBounds());
  const external=screen.getAllDisplays().filter(display=>display.id!==operator.id);
  return external[mode==='audience'?0:1];
}
function openOutput(mode,display=outputDisplay(mode)) {
  const existing=outputs.get(mode);
  if(existing&&!existing.window.isDestroyed()) {
    if(existing.displayId===display?.id) return;
    existing.window.close();
  }
  const output=new BrowserWindow({
    title:mode==='audience'?'Chancel Audience':'Chancel Stage',
    ...(display ? {...display.bounds,fullscreen:true,frame:false,skipTaskbar:true,hasShadow:false} : {width:960,height:540}),
    backgroundColor:'#000000',autoHideMenuBar:true,show:false,webPreferences:preferences
  });
  const entry={window:output,displayId:display?.id};
  outputs.set(mode,entry);
  output.once('ready-to-show',()=>{
    if(!output.isDestroyed()) {
      if(display&&!output.isFullScreen()) output.setFullScreen(true);
      output.showInactive();
    }
  });
  output.on('closed',()=>{if(outputs.get(mode)===entry) outputs.delete(mode);});
  output.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  output.webContents.on('before-input-event',(event,input)=>{
    if(input.type==='keyDown'&&input.key==='Escape'&&entry.displayId!==undefined) {
      event.preventDefault();
      output.close();
    }
  });
  output.loadURL(origin+'/?output='+mode);
}
function refreshDisplays() {
  if(!main||main.isDestroyed()||main.webContents.isLoadingMainFrame()) return;
  for(const mode of ['audience','stage']) {
    const display=outputDisplay(mode);
    const entry=outputs.get(mode);
    if(display&&(mode==='audience'||entry)) openOutput(mode,display);
    else if(entry?.displayId!==undefined) entry.window.close();
  }
}
function createMain() {
  main=new BrowserWindow({title:'Chancel Studio',width:1440,height:920,minWidth:770,minHeight:560,backgroundColor:'#100e16',autoHideMenuBar:true,webPreferences:{...preferences,preload:path.join(__dirname,'preload.cjs')}});
  main.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  main.webContents.once('did-finish-load',refreshDisplays);
  main.on('close',()=>{
    stopSpeech?.();
    stopSpeech=null;
    for(const {window} of outputs.values()) if(!window.isDestroyed()) window.close();
  });
  main.loadURL(origin+'/');
}

ipcMain.handle('chancel:output',(event,action,mode)=>{
  if(event.sender!==main?.webContents||event.senderFrame?.url!==origin+'/'||!['audience','stage'].includes(mode)) return false;
  if(action==='open') openOutput(mode);
  else if(action==='close') outputs.get(mode)?.window.close();
  else return false;
  return true;
});

ipcMain.handle('chancel:speech-start',event=>{
  if(process.platform!=='win32'||event.sender!==main?.webContents||event.senderFrame?.url!==origin+'/') return false;
  if(stopSpeech) return true;
  const contents=event.sender;
  stopSpeech=startSpeech(data=>{
    if(data.state==='stopped') stopSpeech=null;
    if(!contents.isDestroyed()) contents.send('chancel:speech',data);
  });
  return true;
});
ipcMain.handle('chancel:speech-stop',event=>{
  if(event.sender===main?.webContents) stopSpeech?.();
});

app.whenReady().then(()=>{
  protocol.handle('chancel', request=>{
    const {hostname,pathname}=new URL(request.url);
    const file=pathname==='/'?'/index.html':pathname;
    if(hostname!=='studio'||(!files.has(file)&&!/^\/(?:assets|data)\/[\w.-]+\.(?:svg|woff2|webp|txt|json)$/.test(file)&&!/^\/assets\/semantic\/[\w.-]+\.(?:txt|mjs|wasm|onnx|bin)$/.test(file))) return new Response('Not found',{status:404});
    return net.fetch(pathToFileURL(path.join(__dirname,file)).href);
  });
  session.defaultSession.setPermissionRequestHandler((contents,permission,callback,details)=>{
    callback(contents===main?.webContents&&permission==='media'&&details.mediaTypes?.includes('audio')&&!details.mediaTypes?.includes('video'));
  });
  let displayUpdate;
  const displaysChanged=()=>{
    clearTimeout(displayUpdate);
    displayUpdate=setTimeout(refreshDisplays,300);
  };
  screen.on('display-added',displaysChanged);
  screen.on('display-removed',displaysChanged);
  screen.on('display-metrics-changed',(_event,_display,metrics)=>{
    if(metrics.includes('bounds')||metrics.includes('scaleFactor')) displaysChanged();
  });
  createMain();
  app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0) createMain();});
});
app.on('window-all-closed',()=>{if(process.platform!=='darwin') app.quit();});
