import {env, InferenceSession, Tensor} from './ort.wasm.min.mjs';

env.wasm.numThreads = 1;
env.wasm.wasmPaths = {
  mjs: new URL('./ort-wasm-simd-threaded.mjs', import.meta.url).href,
  wasm: new URL('./ort-wasm-simd-threaded.wasm', import.meta.url).href,
};
const width = 384;
let engine;
async function load(url, type) {
  const response = await fetch(new URL(url, import.meta.url));
  if (!response.ok) throw new Error('The local scripture model is unavailable.');
  return response[type]();
}
function getEngine() {
  return engine ||= Promise.all([
    InferenceSession.create(new URL('./model.onnx', import.meta.url).href, {executionProviders:['wasm']}),
    load('./vocab.txt','text').then(text=>new Map(text.trim().split(/\r?\n/).map((word,i)=>[word,i]))),
    load('./verses.bin','arrayBuffer').then(bytes=>new Int8Array(bytes)),
  ]).catch(error=>{engine=null;throw error;});
}
function tokenize(text, vocab) {
  const words = text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu)||[];
  const tokens = [101];
  for (const word of words) {
    const parts=[];
    for (let offset=0;offset<word.length;) {
      let end=word.length, id;
      for (;end>offset;end--) {
        id=vocab.get((offset?'##':'')+word.slice(offset,end));
        if(id!==undefined) break;
      }
      if(id===undefined) {parts.splice(0,parts.length,100);break;}
      parts.push(id);
      offset=end;
    }
    tokens.push(...parts);
    if(tokens.length>=95) break;
  }
  return [...tokens.slice(0,95),102];
}
async function lookup(text) {
  const [model,vocab,index]=await getEngine();
  const ids=tokenize(text,vocab);
  const tensor=values=>new Tensor('int64',BigInt64Array.from(values,BigInt),[1,ids.length]);
  const {last_hidden_state: output}=await model.run({
    input_ids:tensor(ids),attention_mask:tensor(ids.map(()=>1)),token_type_ids:tensor(ids.map(()=>0)),
  });
  const query=new Float32Array(width);
  for(let i=0;i<output.data.length;i++) query[i%width]+=output.data[i];
  const norm=Math.hypot(...query)||1;
  for(let j=0;j<width;j++) query[j]/=norm*127;
  const best=[];
  for(let row=0;row<index.length/width;row++) {
    let score=0;
    const offset=row*width;
    for(let j=0;j<width;j++) score+=query[j]*index[offset+j];
    if(score<.37||(best.length===8&&score<=best[7].score)) continue;
    best.push({row,score});
    best.sort((a,b)=>b.score-a.score);
    if(best.length>8) best.pop();
  }
  return best;
}
self.onmessage=async ({data})=>{
  try {
    self.postMessage({id:data.id,rows:await lookup(data.text)});
  } catch(error) {
    self.postMessage({id:data.id,error:error.message});
  }
};
