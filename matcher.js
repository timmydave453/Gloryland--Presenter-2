const tokens = text => text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replace(/[’']/g,'').match(/[\p{L}\p{N}]+/gu)||[];
const phrase = words => ' '+words.join(' ')+' ';

export function lyricMatches(text, songs, limit=5) {
  const query=tokens(text).slice(-28);
  if(query.length<2) return [];
  const spoken=phrase(query);
  const significant=[...new Set(query.filter(word=>word.length>=4))];
  const matches=[];
  for(const song of songs) {
    const title=tokens(song.title.split(' (')[0]);
    const titleMatch=query.length>=3&&title.length>=2&&spoken.includes(phrase(title));
    for(const [index,slide] of song.slides.entries()) {
      const words=tokens(slide.body);
      const lyrics=phrase(words);
      let strongest=0;
      for(let length=Math.min(12,query.length,words.length);length>=3;length--) {
        for(let start=0;start<=query.length-length;start++) {
          if(lyrics.includes(phrase(query.slice(start,start+length)))) {
            strongest=length;
            break;
          }
        }
        if(strongest) break;
      }
      const overlap=significant.filter(word=>words.includes(word)).length;
      const looseScore=significant.length>=4&&overlap>=4 ? .62*overlap/significant.length : 0;
      const similarity=strongest/Math.min(query.length,12);
      const score=Math.max(similarity,looseScore,index===0&&titleMatch?.76:0);
      if(score<.42||(!looseScore&&strongest<3&&!titleMatch)) continue;
      matches.push({songId:song.id,index,strength:strongest,score});
    }
  }
  return matches.sort((a,b)=>b.score-a.score||b.strength-a.strength).slice(0,limit);
}
let worker, serial=0;
const pending=new Map();
export function semanticMatches(text) {
  if(!worker) {
    worker=new Worker('/assets/semantic/worker.mjs',{type:'module'});
    worker.onmessage=({data})=>{
      const waiting=pending.get(data.id);
      if(waiting) {
        pending.delete(data.id);
        if(data.error) waiting.reject(new Error(data.error));
        else waiting.resolve(data.rows);
      }
    };
    worker.onerror=()=>{
      for(const waiting of pending.values()) waiting.reject(new Error('Local scripture model failed to start.'));
      pending.clear();worker.terminate();worker=null;
    };
  }
  const id=++serial;
  return new Promise((resolve,reject)=>{
    pending.set(id,{resolve,reject});
    worker.postMessage({id,text});
  });
}
