const {contextBridge, ipcRenderer}=require('electron');

if(process.platform==='win32'&&location.hostname==='studio'&&!location.search) {
  contextBridge.exposeInMainWorld('chancelSpeech',{
    start:()=>ipcRenderer.invoke('chancel:speech-start'),
    stop:()=>ipcRenderer.invoke('chancel:speech-stop'),
    subscribe:listener=>{
      const receive=(_event,data)=>listener(data);
      ipcRenderer.on('chancel:speech',receive);
      return ()=>ipcRenderer.removeListener('chancel:speech',receive);
    }
  });
}
