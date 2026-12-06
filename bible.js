const names = 'GEN:Genesis|EXO:Exodus|LEV:Leviticus|NUM:Numbers|DEU:Deuteronomy|JOS:Joshua|JDG:Judges|RUT:Ruth|1SA:1 Samuel|2SA:2 Samuel|1KI:1 Kings|2KI:2 Kings|1CH:1 Chronicles|2CH:2 Chronicles|EZR:Ezra|NEH:Nehemiah|EST:Esther|JOB:Job|PSA:Psalms|PRO:Proverbs|ECC:Ecclesiastes|SOL:Song of Solomon|ISA:Isaiah|JER:Jeremiah|LAM:Lamentations|EZE:Ezekiel|DAN:Daniel|HOS:Hosea|JOE:Joel|AMO:Amos|OBA:Obadiah|JON:Jonah|MIC:Micah|NAH:Nahum|HAB:Habakkuk|ZEP:Zephaniah|HAG:Haggai|ZEC:Zechariah|MAL:Malachi|MAT:Matthew|MAR:Mark|LUK:Luke|JOH:John|ACT:Acts|ROM:Romans|1CO:1 Corinthians|2CO:2 Corinthians|GAL:Galatians|EPH:Ephesians|PHI:Philippians|COL:Colossians|1TH:1 Thessalonians|2TH:2 Thessalonians|1TI:1 Timothy|2TI:2 Timothy|TIT:Titus|PHM:Philemon|HEB:Hebrews|JAM:James|1PE:1 Peter|2PE:2 Peter|1JO:1 John|2JO:2 John|3JO:3 John|JUD:Jude|REV:Revelation|1ES:1 Esdras|4ES:2 Esdras|TOB:Tobit|JDT:Judith|ESG:Additions to Esther|WIS:Wisdom of Solomon|SIR:Sirach|BAR:Baruch|SUS:Susanna|BEL:Bel and the Dragon|1MA:1 Maccabees|2MA:2 Maccabees|PRA:Prayer of Azariah|PRM:Prayer of Manasseh|DNG:Greek Daniel';
export const books = Object.fromEntries(names.split('|').map(item => item.split(':')));
export const editions = { KJV: 'King James Version', WEB: 'World English Bible', ASV: 'American Standard Version',
  BSB:'Berean Standard Bible', BBE:'Bible in Basic English', DBY:'Darby Translation',
  YLT:'Young’s Literal Translation', GNV:'Geneva Bible (1599)', WMB:'World Messianic Bible',
  WEBBE:'World English Bible (British Edition)', RV1909:'Reina-Valera (1909)',
  LSG:'Louis Segond (1910)', LUTH1912:'Lutherbibel (1912)', DUT:'Statenvertaling (Jongbloed 1939)' };
const aliases = [['psalm','PSA'],['ps','PSA'],['jn','JOH'],['jhn','JOH'],['mt','MAT'],['mk','MAR'],['lk','LUK'],['song of songs','SOL'],['revelations','REV']];
for (const [code, name] of Object.entries(books)) {
  for (const alias of new Set([code, name, name.replace(/^(\d) /,'$1')])) aliases.push([alias.toLowerCase(), code]);
}
const lookup = new Map(aliases);
const bookPattern = [...lookup.keys()].sort((a,b) => b.length-a.length).join('|');
const pattern = new RegExp(`\\b(${bookPattern})\\s*(?:chapter\\s*)?(\\d+)\\s*(?::|,?\\s+verses?\\s+)(\\d+)(?:\\s*(?:[-–]|through|to)\\s*(\\d+))?\\b`, 'gi');
const units = ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const tens = ['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
const numberWords = [...units,...tens.filter(Boolean),'hundred'];
const spokenNumber = new RegExp(`(\\b(?:chapter|verses?|through|to)\\s+)((?:${numberWords.join('|')})(?:[ -](?:${numberWords.join('|')}))*)\\b`,'gi');
function normalizeNumbers(text) {
  return text.replace(spokenNumber,(_,prefix,number)=>{
    let value=0;
    for(const word of number.toLowerCase().split(/[ -]/)) {
      if(word==='hundred') value*=100;
      else if(tens.includes(word)) value+=tens.indexOf(word)*10;
      else value+=units.indexOf(word);
    }
    return prefix+value;
  });
}
export function references(text) {
  const normalized = text.replace(/\b(first|second|third)\s+(?=[a-z])/gi, word => ({first:'1 ',second:'2 ',third:'3 '})[word.trim().toLowerCase()]);
  return [...normalizeNumbers(normalized).matchAll(pattern)].map(([,book,chapter,start,end]) => ({book:lookup.get(book.toLowerCase()),chapter:+chapter,start:+start,end:+(end||start)}));
}
export function parseVpl(text) {
  const verses = [];
  const keys = new Set();
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const match = line.trim().match(/^([A-Z0-9]{3}) (\d+):(\d+)(?:[a-z])?(?:\s+(.+))?$/);
    if (!match || !books[match[1]]) throw new Error('Use verse-per-line data, for example GEN 1:1 followed by the verse text.');
    const [,book, chapter, verse, body] = match;
    const key = `${book} ${chapter}:${verse}`;
    if (keys.has(key)) throw new Error(`Duplicate verse: ${key}`);
    keys.add(key);
    verses.push({book,chapter:+chapter,verse:+verse,body:(body||'').replace(/^¶\s*/, '')});
  }
  if (!verses.length) throw new Error('The file contains no verses.');
  return verses;
}
export function queryVerses(all, query) {
  const found = references(query);
  if (found.length) {
    const {book,chapter,start,end} = found[0];
    return all.filter(v => v.book===book && v.chapter===chapter && v.verse>=start && v.verse<=end);
  }
  const match = query.toLowerCase().trim().match(new RegExp(`^(${bookPattern})(?:\\s+(\\d+))?$`));
  if (match) return all.filter(v=>v.book===lookup.get(match[1]) && (!match[2] || v.chapter===+match[2]));
  const phrase = query.toLowerCase().trim();
  return phrase ? all.filter(v=>v.body.toLowerCase().includes(phrase)).slice(0,100) : [];
}

export function importBibleFiles(files) {
  const rows=files.flatMap(({name,text})=>{
    if(/\.usx$/i.test(name)) return fromUsx(text,name);
    if(/\.(?:usfm|sfm)$/i.test(name)||/^\s*\\id\b/.test(text)) return fromUsfm(text);
    return text.trim().split(/\r?\n/);
  });
  const raw=rows.join('\n');
  parseVpl(raw);
  return raw;
}

function verseRows(book,chapter,number,text) {
  const match=number.match(/^(\d+)[a-z]?(?:[-–](\d+)[a-z]?)?$/i);
  if(!match||!books[book]||!/^\d+$/.test(chapter)) throw new Error('Unsupported book or verse marker: '+[book,chapter,number].join(' '));
  const first=Number(match[1]), end=Number(match[2]||first);
  if(end<first||end-first>100) throw new Error('Invalid verse range: '+number);
  const body=text.replace(/\s+/g,' ').trim();
  return Array.from({length:end-first+1},(_,i)=>`${book} ${chapter}:${first+i}${body?' '+body:''}`);
}

function fromUsfm(text) {
  const source=text.replace(/^\uFEFF/,'')
    .replace(/\\(f|fe|ef|x|ex)\s[\s\S]*?\\\1\*/g,' ')
    .replace(/\\(?:va|vp|ca)\s[\s\S]*?\\(?:va|vp|ca)\*/g,' ');
  const markers=[...source.matchAll(/\\(id|c|v)\s+([^\s\\]+)/g)];
  const rows=[];
  let book='', chapter='';
  for(const [i,marker] of markers.entries()) {
    const [,kind,value]=marker;
    if(kind==='id') {book=value;chapter='';}
    if(kind==='c') chapter=value;
    if(kind!=='v') continue;
    const content=source.slice(marker.index+marker[0].length,markers[i+1]?.index)
      .replace(/^\s*\\(?:s\d*|ms\d*|mr|sr|r|d|sp|qa|cl|cd|rem|periph)\b.*$/gm,'')
      .replace(/\\\+?w\s+([^|\\]*)(?:\|[^\\]*)?\\\+?w\*/g,'$1')
      .replace(/\\\+?[a-z][a-z\d-]*\*?\s?/gi,'');
    rows.push(...verseRows(book,chapter,value,content));
  }
  if(!rows.length) throw new Error('The USFM file has no readable verses.');
  return rows;
}

function fromUsx(text,name) {
  const xml=new DOMParser().parseFromString(text,'application/xml');
  if(xml.documentElement.localName!=='usx') throw new Error('Invalid USX file: '+name);
  let book='', chapter='', verse='', content='';
  const rows=[];
  function flush() {
    if(verse) rows.push(...verseRows(book,chapter,verse,content));
    verse='';content='';
  }
  function visit(node) {
    if(node.nodeType===3) {
      if(verse) content+=node.textContent;
      return;
    }
    if(node.nodeType!==1) return;
    const tag=node.localName, style=node.getAttribute('style')||'';
    if(['note','figure','ref','optbreak'].includes(tag)) return;
    if(tag==='book') {flush();book=node.getAttribute('code');return;}
    if(tag==='chapter') {flush();chapter=node.getAttribute('number')||'';return;}
    if(tag==='verse') {flush();verse=node.getAttribute('number')||'';return;}
    if(tag==='para'&&/^(?:s\d*|ms\d*|mr|sr|r|d|sp|qa|cl|cd|rem|h\d*|toc\d*|mt\d*|i\w*)$/.test(style)) return;
    for(const child of node.childNodes) visit(child);
    if(tag==='para'&&verse) content+=' ';
  }
  visit(xml.documentElement);
  flush();
  if(!rows.length) throw new Error('The USX file has no readable verses: '+name);
  return rows;
}
