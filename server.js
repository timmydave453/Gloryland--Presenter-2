import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';

const files=new Set(['/index.html','/app.js','/bible.js','/library.js','/matcher.js','/style.css']);
const mime={json:'application/json',mjs:'text/javascript; charset=utf-8',wasm:'application/wasm',onnx:'application/octet-stream',bin:'application/octet-stream',html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',txt:'text/plain; charset=utf-8',svg:'image/svg+xml',woff2:'font/woff2',webp:'image/webp',zip:'application/zip'};
createServer(async (request,response)=>{
  const path=new URL(request.url,'http://localhost').pathname;
  const file=path==='/'?'/index.html':path;
  if(!['GET','HEAD'].includes(request.method)||(!files.has(file)&&!/^\/(?:assets|data)\/[\w.-]+\.(?:svg|txt|woff2|webp|json)$/.test(file)&&!/^\/assets\/semantic\/[\w.-]+\.(?:txt|mjs|wasm|onnx|bin)$/.test(file)&&!/^\/downloads\/Chancel-Studio-[\w-]+\.zip$/.test(file))) {
    response.writeHead(404).end('Not found');return;
  }
  const url=new URL('.'+file,import.meta.url);
  try {
    const info=await stat(url);
    if(!info.isFile()) throw new Error('Not a file');
    const headers={'Content-Type':mime[file.split('.').pop()],'Content-Length':info.size,'X-Content-Type-Options':'nosniff'};
    if(file.startsWith('/downloads/')) headers['Content-Disposition']='attachment; filename="'+file.split('/').pop()+'"';
    response.writeHead(200,headers);
    if(request.method==='HEAD') response.end();
    else createReadStream(url).on('error',()=>response.destroy()).pipe(response);
  } catch {
    response.writeHead(404).end('Not found');
  }
}).listen(Number(process.env.PORT||3000),'0.0.0.0');
