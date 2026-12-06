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

function createMain() {
  main=new BrowserWindow({title:'Chancel Studio',width:1440,height:920,minWidth:770,minHeight:560,backgroundColor:'#100e16',autoHideMenuBar:true,webPreferences:{...preferences,preload:path.join(__dirname,'preload.cjs')}});
  main.webContents.setWindowOpenHandler(({url,frameName})=>{
    const output=new URL(url);
    const mode=output.searchParams.get('output');
    if(output.protocol!=='chancel:'||output.hostname!=='studio'||!['audience','stage'].includes(mode)) return {action:'deny'};
    const existing=outputs.get(frameName);
    if(existing&&!existing.isDestroyed()) {
      existing.focus();
      return {action:'deny'};
    }
    const operator=screen.getDisplayMatching(main.getBounds());
    const secondary=screen.getAllDisplays().filter(display=>display.id!==operator.id);
    const display=secondary[mode==='audience'?0:1];
    const workArea=display?.workArea;
    return {
      action:'allow',
      overrideBrowserWindowOptions:{width:Math.min(960,workArea?.width||960),height:Math.min(540,workArea?.height||540),...(workArea?{x:workArea.x,y:workArea.y}:{}),backgroundColor:'#000000',autoHideMenuBar:true,webPreferences:preferences}
    };
  });
  main.webContents.on('did-create-window',(screen,{frameName})=>{
    outputs.set(frameName,screen);
    screen.on('closed',()=>outputs.delete(frameName));
    screen.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  });
  main.on('close',()=>{stopSpeech?.();stopSpeech=null;for(const screen of outputs.values()) if(!screen.isDestroyed()) screen.close();});
  main.loadURL(origin+'/');
}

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
  createMain();
  app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0) createMain();});
});
app.on('window-all-closed',()=>{if(process.platform!=='darwin') app.quit();});
