// Fellowscript: the reading app (moved out of index.html so the page can use a strict Content Security Policy)
{ const l = document.getElementById("fontcss"); if (l) l.media = "all"; }
"use strict";
const START_HOME=!location.hash.replace('#','')&&!/[?&]join=/.test(location.search);
const B=[["Genesis","Gen|Ge|Gn","ปฐมกาล","","ปฐก",50],["Exodus","Exod|Exo|Ex","อพยพ","","อพย",40],["Leviticus","Lev|Lv","เลวีนิติ","","ลนต",27],["Numbers","Num|Nm","กันดารวิถี","","กดว",36],["Deuteronomy","Deut|Deu|Dt","เฉลยธรรมบัญญัติ","","ฉธบ",34],["Joshua","Josh|Jos","โยชูวา","","ยชว",24],["Judges","Judg|Jdg","ผู้วินิจฉัย","","วนฉ",21],["Ruth","Rut|Rt","นางรูธ","รูธ","นรธ",4],["1 Samuel","1 Sam|1 Sa","1 ซามูเอล","","1 ซมอ",31],["2 Samuel","2 Sam|2 Sa","2 ซามูเอล","","2 ซมอ",24],["1 Kings","1 Kgs|1 Ki","1 พงศ์กษัตริย์","","1 พกษ",22],["2 Kings","2 Kgs|2 Ki","2 พงศ์กษัตริย์","","2 พกษ",25],["1 Chronicles","1 Chr|1 Chron|1 Ch","1 พงศาวดาร","","1 พศด",29],["2 Chronicles","2 Chr|2 Chron|2 Ch","2 พงศาวดาร","","2 พศด",36],["Ezra","Ezr","เอสรา","","อสร",10],["Nehemiah","Neh","เนหะมีย์","","นหม",13],["Esther","Esth|Est","เอสเธอร์","","อสธ",10],["Job","Jb","โยบ","","",42],["Psalms","Psalm|Pss|Psa|Ps","สดุดี","","สดด",150],["Proverbs","Prov|Pro|Prv|Pr","สุภาษิต","","สภษ",31],["Ecclesiastes","Eccl|Eccles|Ecc","ปัญญาจารย์","","ปญจ",12],["Song of Solomon","Song of Songs|Song|Sng","เพลงซาโลมอน","เพลงโซโลมอน","พซม",8],["Isaiah","Isa","อิสยาห์","","อสย",66],["Jeremiah","Jer","เยเรมีย์","","ยรม",52],["Lamentations","Lam","เพลงคร่ำครวญ","","พคค",5],["Ezekiel","Ezek|Ezk|Eze","เอเสเคียล","","อสค",48],["Daniel","Dan","ดาเนียล","","ดนล",12],["Hosea","Hos","โฮเชยา","","ฮชย",14],["Joel","Jol|Jl","โยเอล","","ยอล",3],["Amos","Amo","อาโมส","","อมส",9],["Obadiah","Obad|Oba|Ob","โอบาดีห์","","อบด",1],["Jonah","Jon","โยนาห์","","ยนา",4],["Micah","Mic","มีคาห์","","มคา",7],["Nahum","Nah|Nam","นาฮูม","","นฮม",3],["Habakkuk","Hab","ฮาบากุก","","ฮบก",3],["Zephaniah","Zeph|Zep","เศฟันยาห์","","ศฟย",3],["Haggai","Hag","ฮักกัย","","ฮกก",2],["Zechariah","Zech|Zec","เศคาริยาห์","","ศคย",14],["Malachi","Mal","มาลาคี","","มลค",4],["Matthew","Matt|Mat|Mt","มัทธิว","","มธ",28],["Mark","Mrk|Mk","มาระโก","","มก",16],["Luke","Luk|Lk","ลูกา","","ลก",24],["John","Jhn|Jn","ยอห์น","","ยน",21],["Acts","Act","กิจการ","กิจการของอัครทูต","กจ",28],["Romans","Rom","โรม","","รม",16],["1 Corinthians","1 Cor|1 Co","1 โครินธ์","","1 คร",16],["2 Corinthians","2 Cor|2 Co","2 โครินธ์","","2 คร",13],["Galatians","Gal","กาลาเทีย","","กท",6],["Ephesians","Eph","เอเฟซัส","","อฟ",6],["Philippians","Phil|Php","ฟีลิปปี","","ฟป",4],["Colossians","Col","โคโลสี","","คส",4],["1 Thessalonians","1 Thess|1 Th","1 เธสะโลนิกา","","1 ธส",5],["2 Thessalonians","2 Thess|2 Th","2 เธสะโลนิกา","","2 ธส",3],["1 Timothy","1 Tim|1 Ti","1 ทิโมธี","","1 ทธ",6],["2 Timothy","2 Tim|2 Ti","2 ทิโมธี","","2 ทธ",4],["Titus","Tit","ทิตัส","","ทต",3],["Philemon","Phlm|Philem|Phm","ฟีเลโมน","","ฟม",1],["Hebrews","Heb","ฮีบรู","","ฮบ",13],["James","Jas|Jm","ยากอบ","","ยก",5],["1 Peter","1 Pet|1 Pe|1 Pt","1 เปโตร","","1 ปต",5],["2 Peter","2 Pet|2 Pe|2 Pt","2 เปโตร","","2 ปต",3],["1 John","1 Jn|1 Jhn","1 ยอห์น","","1 ยน",5],["2 John","2 Jn|2 Jhn","2 ยอห์น","","2 ยน",1],["3 John","3 Jn|3 Jhn","3 ยอห์น","","3 ยน",1],["Jude","Jud","ยูดา","","ยด",1],["Revelation","Rev|Rv","วิวรณ์","","วว",22]];
const CODES="GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split(" ");
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const bn=b=>B[b][0],ab=b=>B[b][1].split("|")[0];
const IC={share:'<svg viewBox="0 0 24 24"><path d="M12 15V3.5M7.5 8L12 3.5 16.5 8"/><path d="M7 11H5.5A1.5 1.5 0 004 12.5v7A1.5 1.5 0 005.5 21h13a1.5 1.5 0 001.5-1.5v-7a1.5 1.5 0 00-1.5-1.5H17"/></svg>',check:'<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 12.5l2.8 2.8L16.5 9"/></svg>',note:'<svg viewBox="0 0 24 24"><path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M8.5 12h7M8.5 15.5h5"/></svg>',x:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',copy:'<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',search:'<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',trace:'<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h10M4 17h6"/></svg>',back:'<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',next:'<svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>',expand:'<svg viewBox="0 0 24 24"><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>'};

/* ---------- state ---------- */
const DEF={rfont:"friendly",b:42,c:3,v:16,tr:"BSB",tab:"mine",fs:20,lines:false,theme:"auto",hl:{},whl:{},hln:["","","","",""],nscope:"verse",mscope:"verse",notes:{},side:true,gid:null,showGhl:true,shareHl:false,outbox:[],lastVis:"g",toured:false,xt:null,mk:{},sym:{},tag:{},lnk:{},mkGroup:false,teach:false,lay:null,wcol:{},lays:{}};
let S;try{S=Object.assign({},DEF,JSON.parse(localStorage.getItem("mimetes1")||"{}"))}catch(e){S={...DEF}}
const setHash=(h,push)=>{try{if(location.hash!==h)history[push?"pushState":"replaceState"](null,"",h)}catch(e){try{if(push)history.replaceState(null,"",h)}catch(_){}}};
const save=()=>{try{localStorage.setItem("mimetes1",JSON.stringify(S))}catch(e){}};
let W=null;      // selected word {tr,v,i,text}
let TRACE=null;  // {k, label, he}
let SRC=null;    // explicit source chosen from interlinear

/* ---------- data ---------- */
const cache=new Map();
let pakoP=null;
async function inflate(b64){
  const bin=Uint8Array.from(atob(b64.trim()),c=>c.charCodeAt(0));
  if("DecompressionStream" in window){const s=new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip"));return await new Response(s).text()}
  if(!pakoP)pakoP=new Promise((ok,no)=>{const sc=document.createElement("script");sc.src="https://cdnjs.cloudflare.com/ajax/libs/pako/2.1.0/pako.min.js";sc.onload=ok;sc.onerror=no;document.head.append(sc)});
  await pakoP;return pako.ungzip(bin,{to:"string"});
}
const OLDPATH=p=>{let m;if((m=p.match(/^text-(\d+)\.txt$/)))return`data/text/${m[1]}.txt`;if((m=p.match(/^study-(\w+)\.txt$/)))return`data/study/${m[1]}.txt`;if((m=p.match(/^lex-(\w)\.txt$/)))return`data/lex/${m[1]}.txt`;if((m=p.match(/^bible-(\w+)\.txt$/)))return`data/bible/${m[1]}.txt`;if(/^(conc|morph)\.txt$/.test(p))return"data/"+p;return null};
function getJSON(p){
  if(!cache.has(p))cache.set(p,(async()=>{let r;try{r=await fetch(p);if(r.status===404){const alt=OLDPATH(p);if(alt){const r2=await fetch(alt);if(r2.ok)r=r2}}}catch(e){const er=new Error("offline");er.file=p;throw er}if(!r.ok){const er=new Error(r.status===404?"missing":"http "+r.status);er.file=p;throw er}const t=await r.text();return JSON.parse(t.startsWith("H4sI")?await inflate(t):t)})().catch(e=>{cache.delete(p);throw e}));
  return cache.get(p);
}
const TGROUP=[0, 2, 5, 9, 12, 17, 19, 23, 25, 37, 41, 43, 53];
const tgroup=b=>{let g=0;for(let i=0;i<TGROUP.length;i++)if(b>=TGROUP[i])g=i;return g+1};
const book=b=>getJSON(`text-${tgroup(b)}.txt`).then(G=>{const K=G[CODES[b]];if(!K)throw new Error("missing");return K});
const study=b=>getJSON(`study-${CODES[b]}.txt`);
/* BSB section headings, paragraph starts and poetry lines, per chapter [H,P,Q] (the reader still works without it) */
const layout=b=>getJSON("layout-BSB.txt").then(L=>L[CODES[b]]||null,()=>null);
const orig=study;
const lex=he=>getJSON(`lex-${he?"H":"G"}.txt`);
const morph=()=>getJSON("morph.txt");
const conc=()=>getJSON("conc.txt");
const bible=t=>getJSON(`bible-${t}.txt`);
const d36=s=>{const n=parseInt(s,36);return{b:Math.floor(n/1e6),c:Math.floor(n/1e3)%1e3,v:n%1e3}};

/* ---------- lexicon helpers ---------- */
const LB={};
function lexFind(L,s){if(!s||!L)return[s,null];if(L[s])return[s,L[s]];const g=s[0];if(!LB[g]){LB[g]={};for(const k in L){const b=k.replace(/[A-Z]$/,"");if(!(b in LB[g]))LB[g][b]=k}}const k=LB[g][s.replace(/[A-Za-z]$/,"")];return k?[k,L[k]]:[s,null]}
const PREF=new Set(["H0871","H1886","H2050","H3807","H3509","H0853","H4480"]);
const POS={V:"verb",N:"noun",A:"adjective",ADV:"adverb",CONJ:"conjunction",PREP:"preposition",PRT:"particle",T:"article",P:"pronoun",R:"pronoun",INJ:"interjection",COND:"conditional",D:"pronoun",Adv:"adverb",Conj:"conjunction",Prep:"preposition",Prt:"particle",Intg:"interrogative",Intj:"interjection",Neg:"negative",Rel:"relative",Pro:"pronoun",Art:"article"};
const GEN={M:"masculine",F:"feminine",N:"neuter"};
const posTxt=p=>!p?"":p.split(/\s+\/\s+|\+/).map(q=>{const [lg,x]=q.split(":");if(!x)return q;const pt=x.split("-");let t=POS[pt[0]]||pt[0];if(GEN[pt[1]])t+=", "+GEN[pt[1]];if(lg==="N")t="proper "+t;return t}).join(" / ");
const pretty=x=>x.replace(/\s*\(hence[^)]*\)/g,"").split(/\s*;\s*/).map(y=>y.replace(/^[^=]*=\s*/,"").trim()).filter(Boolean).join(", ");
function parseTxt(M,code,he){if(!code)return"";if(he){if(!/^H/.test(code))return"";return code.slice(1).split("/").map(x=>M["H"+x]?pretty(M["H"+x]):"").filter(Boolean).join(" + ")}return M[code]?pretty(M[code]):""}
function defHTML(s){return esc(s||"").replace(/\{br\}\s*/g,"<br>").replace(/\{b\}/g,"<b>").replace(/\{\/b\}/g,"</b>").replace(/\{i\}/g,"<i>").replace(/\{\/i\}/g,"</i>").replace(/__(\d+)\.?/g,"$1.").replace(/__\(?([a-z])\)?/g,"($1)").replace(/__/g,"")}
const strip=s=>String(s||"").normalize("NFD").replace(/[̀-֑ͯ-ׇֽ]/g,"").replace(/[^\p{L}]/gu,"").toLowerCase();

/* ---------- reference parsing ---------- */
const NAMES=[];B.forEach((x,i)=>{const add=n=>{n=n.toLowerCase().replace(/[.\s]/g,"");if(n)NAMES.push([n,i])};add(x[0]);x[1].split("|").forEach(add);if(x[2])add(x[2]);if(x[4])add(x[4])});
NAMES.sort((a,b)=>b[0].length-a[0].length);
function parseRef(q){
  const m=String(q).trim().toLowerCase().match(/^([1-3]?\s*[\p{L}][\p{L}\s.]*?)\s*(\d+)?(?:\s*[:.]\s*(\d+))?$/u);if(!m)return null;
  const nm=m[1].replace(/[.\s]/g,"");if(nm.length<2)return null;
  let hit=NAMES.find(([n])=>n===nm);if(!hit&&nm.length>=3)hit=NAMES.find(([n])=>n.startsWith(nm));if(!hit)return null;
  const b=hit[1],c=Math.min(Math.max(1,+(m[2]||1)),B[b][5]);return{b,c,v:m[3]?+m[3]:0};
}
const bnc=(b,c)=>b===18&&c?"Psalm":bn(b);
const refLabel=(b,c,v,v2)=>`${bnc(b,c)} ${c}${v?":"+v:""}${v2&&v2!==v?"–"+v2:""}`;

/* ---------- words ---------- */
const WRX=/[\p{L}\p{M}\p{N}]+(?:[’'\-][\p{L}\p{M}\p{N}]+)*/gu;
/* LORD and GOD stand for God's name in the Hebrew: printed Bibles set them in small capitals */
const SCAP=/^(LORD|GOD)(?=$|[’'])/;
const scap=w=>{const m=SCAP.exec(w);if(!m)return esc(w);const n=m[1].length;return esc(w[0])+`<span class="sc">${esc(w.slice(1,n))}</span>`+esc(w.slice(n))};
const scapT=t=>{t=String(t);let o="",l=0;for(const m of t.matchAll(WRX)){o+=esc(t.slice(l,m.index))+scap(m[0]);l=m.index+m[0].length}return o+esc(t.slice(l))};
/* q: poetry lines [[first word, level]...] (level 0 a psalm title, 1-3 indents, 9 prose); pre goes at the start of the first line */
function wordsHTML(text,tr,b,c,v,q,pre){
  let i=0,out="",last=0,li=1;const t=String(text||"");
  if(q)out=`<span class="pl pl${q[0][1]}">`+(pre||"");
  for(const m of t.matchAll(WRX)){let gap=t.slice(last,m.index);
    if(q&&li<q.length&&q[li][0]===i){const s=gap.search(/\s\S*$/);out+=esc(s<0?gap:gap.slice(0,s))+`</span><span class="pl pl${q[li][1]}">`;gap=s<0?"":gap.slice(s).trimStart();li++}
    out+=esc(gap);const k=`${tr}|${b}.${c}.${v}.${i}`,h=S.whl[k];
    out+=`<span class="w${h?" hl"+h:""}" data-i="${i}">${scap(m[0])}</span>`;last=m.index+m[0].length;i++}
  return out+esc(t.slice(last))+(q?"</span>":"");
}
const wordList=t=>[...String(t||"").matchAll(WRX)].map(m=>m[0]);
/* map BSB plain-word index -> alignment source indexes */
const AMAP=new Map();
function alignMap(W0,c,v,text){
  const key=`${c}.${v}`;const cached=AMAP.get(W0)?.get(key);if(cached)return cached;
  const a=W0?.a?.[c]?.[v];const res={map:[],SR:a?a[1]:[]};
  if(a){const toks=a[0].filter(t=>/[\p{L}\p{N}]/u.test(t[0])),words=wordList(text);let j=0;
    for(let i=0;i<words.length;i++){const w=words[i].toLowerCase();let f=-1;for(let k=j;k<Math.min(toks.length,j+4);k++){if(toks[k][0].toLowerCase()===w){f=k;break}}
      if(f>=0){res.map[i]=toks[f][2]||[];j=f+1}else res.map[i]=null}}
  if(!AMAP.has(W0))AMAP.set(W0,new Map());AMAP.get(W0).set(key,res);return res;
}

/* ---------- reading view ---------- */
let renderTok=0,cur=null;
const readEl=$("#read");
function chapterTitle(){return `${bnc(S.b,S.c)} ${S.c}`}
async function render(opts={}){
  const tok=++renderTok,{b,c}=S;
  farrUpd();if(typeof ATLAS!=="undefined"&&ATLAS&&ATLAS_TAB==="ch"&&ATLAS_H!==`book-${(EPD_CODE[b]||"").toLowerCase()}-${c}`)atlasSync();
  $("#refb").firstChild.nodeValue=window.innerWidth<420&&bn(b).length>9?`${ab(b)} ${c} `:`${chapterTitle()} `;
  $$(".seg button").forEach(x=>x.setAttribute("aria-pressed",x.dataset.t?x.dataset.t===S.tr:String(XUSE())));$$(".xbtn .xlab").forEach(x=>x.textContent=XUSE()?xShort(S.xt):"");$$(".trml").forEach(x=>x.textContent=S.tr==="X"?xShort(S.xt):S.tr==="BX"?"BSB+"+xShort(S.xt):S.tr==="BOTH"?"BSB+KJV":S.tr);
  $("[data-a=prev]").disabled=b===0&&c===1;$("[data-a=next]").disabled=b===65&&c===B[65][5];
  document.title=`${chapterTitle()} · Fellowscript`;
  if(!cur||cur.b!==b)readEl.innerHTML=`<div class="col"><div class="load">Loading ${esc(bn(b))}…</div></div>`;
  let K,LY=null;try{[K,LY]=await Promise.all([book(b),layout(b)])}catch(e){if(tok===renderTok)readEl.innerHTML=e&&e.message==="missing"?`<div class="col"><p class="load">This website is missing the file <code>${esc(e.file||"")}</code>. Upload <b>all</b> the files from the Fellowscript folder to your GitHub repository (select them all at once), wait a minute, then reload. (README → Put it on GitHub Pages)</p>`:e&&e.message==="offline"?`<div class="col"><p class="load">You seem to be offline. Check your connection and <button class="chip" data-a="retry">try again</button></p>`:`<div class="col"><p class="load">Couldn't load ${esc(e&&e.file||"this book")} (${esc(e&&e.message||"error")}). <button class="chip" data-a="retry">Try again</button></p></div>`;return}
  if(tok!==renderTok)return;
  if((S.tr==="X"||S.tr==="BX")&&!S.xt)S.tr="BSB";
  let xv=null,xerr=false;
  if(XUSE()){try{xv=await xChapter(S.xt.id,b,c)}catch(e){xerr=true}if(tok!==renderTok)return}
  cur={b,c,K,X:xv};
  const bs=K.BSB[c-1]||[],kj=K.KJV[c-1]||[],n=Math.max(bs.length,kj.length);
  const vcls=v=>{const h=S.hl[`${b}.${c}.${v}`];return `v${h?" hl"+h:""}`};
  const [LH,LP,LQ]=(LY&&LY[c-1])||[{},[],{}],PS=new Set(LP);
  const shd=v=>LH[v]?`<h3 class="sh"><span class="sht">${scapT(LH[v])}</span></h3>`:"";
  /* a BSB verse: number and words, set out in lines where it is poetry */
  const bsv=(v,cls,attr="")=>{const q=LQ[v],n=`<sup class="vn">${v}</sup>`;return `<span class="${cls}${q?" pv":""}" data-v="${v}" data-tr="BSB"${attr}>${q?"":n}${wordsHTML(bs[v-1],"BSB",b,c,v,q,n)}</span>`};
  let body="";
  const XT=S.xt,xdir=XT&&XT.dir==="rtl"?' dir="rtl"':' dir="auto"',xmsg=()=>xerr?`<p class="load">Couldn't load ${esc(XT.name)}. Check your connection and <button class="chip" data-a="retry">try again</button>, or <button class="chip" data-a="tr" data-t="BSB">read the BSB</button>.</p>`:`<p class="load">${esc(XT.name)} doesn't include ${esc(chapterTitle())}. <button class="chip" data-a="tr" data-t="BSB">Read it in the BSB</button></p>`;
  if(S.tr==="X"){
    if(!xv||!xv.length)body=xmsg();
    else{body=`<div class="${S.lines?"lines":""}">`;for(let v=1;v<=xv.length;v++){if(xv[v-1]==null)continue;body+=`<span class="${vcls(v)} xv" data-v="${v}" data-tr="X"${xdir}><sup class="vn">${v}</sup>${esc(xv[v-1])}</span> `}body+=`</div>`}
  }else if(S.tr==="BX"&&window.innerWidth>=600){
    body=`<div class="phead"><div>Berean Standard Bible</div><div dir="auto">${esc(XT.name)}</div></div>`+(xv&&xv.length?"":`<div class="prow"><span></span><span class="xv">${xmsg()}</span></div>`);
    for(let v=1;v<=bs.length;v++)body+=(LH[v]?`<div class="prow">${shd(v)}<span></span></div>`:"")+`<div class="prow">${bsv(v,vcls(v))}<span class="${vcls(v)} xv" data-v="${v}" data-tr="X"${xdir}>${xv&&xv[v-1]!=null?`<sup class="vn">${v}</sup>${esc(xv[v-1])}`:""}</span></div>`;
  }else if(S.tr==="BX"){
    body=`<div class="stack">`+(xv&&xv.length?"":xmsg());for(let v=1;v<=bs.length;v++){body+=shd(v)+bsv(v,vcls(v),' style="display:block"');if(xv&&xv[v-1]!=null)body+=`<span class="kjl xv ${vcls(v)}" data-v="${v}" data-tr="X"${xdir}><b style="font:600 10px var(--ui);letter-spacing:.06em;margin-right:6px">${esc(xShort(XT))}</b>${esc(xv[v-1])}</span>`}body+=`</div>`;
  }else if(S.tr==="BOTH"&&window.innerWidth>=600){
    body=`<div class="phead"><div>Berean Standard Bible</div><div>King James Version</div></div>`;
    for(let v=1;v<=n;v++)body+=(LH[v]?`<div class="prow">${shd(v)}<span></span></div>`:"")+`<div class="prow">${bsv(v,vcls(v))}<span class="${vcls(v)} kj" data-v="${v}" data-tr="KJV"><sup class="vn">${v}</sup>${wordsHTML(kj[v-1],"KJV",b,c,v)}</span></div>`;
  }else if(S.tr==="BOTH"){
    body=`<div class="stack">`;for(let v=1;v<=n;v++)body+=shd(v)+bsv(v,vcls(v),' style="display:block"')+`<span class="kjl ${vcls(v)}" data-v="${v}" data-tr="KJV"><b style="font:600 10px var(--ui);letter-spacing:.06em;margin-right:6px">KJV</b>${wordsHTML(kj[v-1],"KJV",b,c,v)}</span>`;body+=`</div>`;
  }else{
    const src=S.tr==="KJV"?kj:bs;
    if(S.tr==="KJV"||!LY){body=`<div class="${S.lines?"lines":""}">`;for(let v=1;v<=src.length;v++)body+=`<span class="${vcls(v)}" data-v="${v}" data-tr="${S.tr}"><sup class="vn">${v}</sup>${wordsHTML(src[v-1],S.tr,b,c,v)}</span> `;body+=`</div>`}
    else if(S.lines){body=`<div class="lines">`;for(let v=1;v<=bs.length;v++)body+=shd(v)+bsv(v,vcls(v))+" ";body+=`</div>`}
    /* BSB as a printed Bible sets it: section headings, paragraphs, and poetry in lines */
    else{body="";let open=false;for(let v=1;v<=bs.length;v++){if(v===1||LH[v]||PS.has(v)){if(open)body+=`</div>`;body+=shd(v)+`<div class="pg${LQ[v]?" pq":""}">`;open=true}body+=bsv(v,vcls(v))+" "}if(open)body+=`</div>`}
  }
  const prev=c>1||b>0,next=!(b===65&&c===B[65][5]);
  readEl.innerHTML=`<div class="col"><div class="chh"><h1>${esc(chapterTitle())}</h1><small dir="auto">${S.tr==="X"?esc(S.xt.name):S.tr==="BX"?"BSB · "+esc(xShort(S.xt)):S.tr==="BOTH"?"BSB · KJV":S.tr==="KJV"?"King James Version":"Berean Standard Bible"}</small></div><div class="txt">${body}</div>
   ${XUSE()&&xv&&xv.length?`<p class="xattr" dir="auto">${esc(S.xt.name)}${S.xt.lic||S.xt.web?` · <a href="${esc(S.xt.lic||S.xt.web)}" target="_blank" rel="noopener">License</a>`:""} · Text from the Free Use Bible API</p>`:""}
   <div class="chnav">${prev?`<button data-a="prev">${IC.back}${esc(prevLabel())}</button>`:"<span></span>"}${next?`<button data-a="next">${esc(nextLabel())}${IC.next}</button>`:""}</div></div>`;
  readEl.classList.toggle("par",S.tr==="BOTH"||S.tr==="BX");
  if(opts.scroll==="keep")showVerse();
  else if(opts.scroll!==false){if(S.v>1){const el=$(`.v[data-v="${S.v}"]`,readEl);if(el)el.scrollIntoView({block:"center"})}else readEl.scrollTop=0}
  markSel();markNotes();applyGHL();applyMarks();if(typeof applyLessonPins==="function")applyLessonPins();renderPeers();if(typeof renderCallCard==="function")renderCallCard();mselRender();applyPlaces().then(applyPeople);applyTrace();panel();if(typeof audHeader==="function")audHeader();
  orig(b).catch(()=>{});study(b).catch(()=>{});
}
/* floating chapter arrows on phones: hide while reading down, come back on scrolling up or at the end */
let FARR_Y=0,FARR_T=0,FARR_Q=0;
/* phone chapter arrows: shown briefly, then out of the way of the text, except at the end of a chapter */
function farrPeek(f){f.classList.remove("hide");clearTimeout(FARR_T);FARR_T=setTimeout(()=>{const r=$("#read"),t=r&&r.scrollHeight>r.clientHeight+4?r:document.scrollingElement;if(!t||t.scrollHeight-t.scrollTop-t.clientHeight>=160)f.classList.add("hide")},2500)}
function farrUpd(){const f=$("#farrows");if(!f)return;const[p,n]=$$(".farr",f);if(p)p.disabled=!step(-1);if(n)n.disabled=!step(1);farrPeek(f);FARR_Y=0;FARR_Q=Date.now()+900}
document.addEventListener("scroll",e=>{const f=$("#farrows");if(!f||!narrow())return;const t=e.target===document?document.scrollingElement:e.target;if(!t||!(t===readEl||t===document.scrollingElement||t.contains&&t.contains(readEl)))return;
  const y=t.scrollTop,end=t.scrollHeight-y-t.clientHeight<160;if(Date.now()<FARR_Q){FARR_Y=y;return}if(end){clearTimeout(FARR_T);f.classList.remove("hide")}else if(y>FARR_Y+8){clearTimeout(FARR_T);f.classList.add("hide")}else if(y<FARR_Y-8)farrPeek(f);FARR_Y=y},{capture:true,passive:true});
function step(d){let{b,c}=S;c+=d;if(c<1){if(b===0)return;b--;c=B[b][5]}else if(c>B[b][5]){if(b===65)return;b++;c=1}return{b,c}}
const prevLabel=()=>{const r=step(-1);return r?`${r.b===S.b?"":ab(r.b)+" "}${r.c}`.trim():""};
const nextLabel=()=>{const r=step(1);return r?`${r.b===S.b?"":ab(r.b)+" "}${r.c}`.trim():""};
function go(b,c,v=0,opts={}){if(typeof HOME!=="undefined"&&HOME&&!opts.keepHome)showHome(false);
  if(!FOLLOW_NAV&&FOLLOW){FOLLOW=null;renderPeers()}
  const same=b===S.b&&c===S.c;S.b=b;S.c=c;S.v=v||1;W=null;SRC=null;if(!same)TRACE=null;save();
  const h=`#${CODES[b].toLowerCase()}.${c}${v?"."+v:""}`;setHash(h,!opts.replace);
  if(same){markSel();panel();if(v){const el=$(`.v[data-v="${v}"]`,readEl);if(el)el.scrollIntoView({block:"center",behavior:"smooth"})}}
  else{render({scroll:true});}
  if(opts.sheet)openSheet();
}
function showVerse(){const el=W?$(`.v[data-v="${W.v}"][data-tr="${W.tr}"] .w[data-i="${W.i}"]`,readEl)||$(`.v[data-v="${S.v}"]`,readEl):$(`.v[data-v="${S.v}"]`,readEl);if(!el)return;const r=el.getBoundingClientRect(),top=readEl.getBoundingClientRect().top;readEl.scrollTop+=r.top-top-(sheet.classList.contains("open")?24:Math.max(40,readEl.clientHeight/4))}
function markSel(){
  if(typeof cloudMoved==="function")setTimeout(()=>cloudMoved(),0);
  $$(".v.on",readEl).forEach(x=>x.classList.remove("on"));$$(".w.lit",readEl).forEach(x=>x.classList.remove("lit"));
  if(!S.v)return;$$(`.v[data-v="${S.v}"]`,readEl).forEach(x=>x.classList.add("on"));
  if(W){const el=$(`.v[data-v="${W.v}"][data-tr="${W.tr}"] .w[data-i="${W.i}"]`,readEl);if(el)el.classList.add("lit")}
}

/* ---------- panel ---------- */
const narrow=()=>window.innerWidth<900;
const panelHost=()=>narrow()?$("#sheetc"):$("#side");
let panelTok=0,PTAB="";
async function panel(){
  const host=panelHost(),tok=++panelTok,{b,c}=S,v=S.v||1,vk=`${b}.${c}.${v}`,hv=S.hl[vk],nw=narrow();
  if(!nw)$("#sheetc").innerHTML="";else $("#side").innerHTML="";
  const pin=nw?{}:{notes:winOn("tyndale"),original:winOn("orig"),mine:winOn("group")};
  const LACT=typeof lessonActive==="function"&&lessonActive();const tabs=[...(nw&&LACT?["lesson"]:[]),...(W||SRC?["word"]:[]),"mine","notes","original"].filter(t=>!pin[t]),tab=tabs.includes(S.tab)?S.tab:(tabs.filter(x=>x!=="lesson")[0]||tabs[0]||"");PTAB=tab;
  const dots=(act,cur)=>[1,2,3,4,5].map(n=>`<button class="dot d${n}" data-a="${act}" data-c="${n}" aria-label="${esc(hlLbl(n))}" title="${esc(hlLbl(n))}" aria-pressed="${cur==n}"></button>`).join("")+(cur?`<button class="dot x" data-a="${act}" data-c="0" aria-label="Remove highlight">${IC.x}</button>`:"");
  const colB=id=>nw?"":`<button class="ib" data-a="wcol" data-w="${id}" aria-label="${S.wcol[id]?"Expand":"Collapse"}" title="${S.wcol[id]?"Expand":"Collapse"}">${S.wcol[id]?IC.plus:IC.minus}</button><button class="ib" data-a="wmenu" data-w="${id}" aria-label="Window options" aria-haspopup="menu" title="Window options"><svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></svg></button>`;
  const tabLbl=t=>t==="lesson"?"Lesson":t==="word"?"Word":t==="notes"?"Tyndale":t==="original"?"Original":"Notes"+(()=>{const n=S.mscope==="chapter"?noteList().filter(x=>noteCovers(x,b,c,null)).length:notesAt(b,c,v).length;return n?` <span class="tcnt">${n}</span>`:""})();
  const LM=nw&&tab==="lesson";
  const study=`<div class="pan${LM?" lmode":""}"><div class="ph"><div class="phr"><h2>${LM?(LEDIT?"Lesson prep":"Lesson"):esc(refLabel(b,c,v))}</h2>${nw?`<button class="ib" data-a="bigsheet" aria-label="Expand">${IC.expand}</button><button class="ib" data-a="closesheet" aria-label="Close">${IC.x}</button>`:colB("study")}</div>
   ${LM?"":`${hlNamed()?`<div class="hlpills" role="group" aria-label="Highlight this verse">${hlPills("hlv",hv)}</div>`:""}<div class="tools"><span class="tdots">${hlNamed()?"":dots("hlv",hv)+`<button class="dot nmb" data-a="hlnames" aria-label="Name your colors" title="Name your colors">${IC_PEN}</button>`}</span><span class="tsp"></span><button class="chip tic" data-a="copyv" aria-label="Copy verse" title="Copy verse">${IC.copy}</button><button class="chip tic" data-a="sharev" aria-label="Share verse" title="Share verse">${IC.share}</button><button class="chip mkchip" data-a="mkopen" aria-expanded="${!!S.mkOpen}" aria-pressed="${!!(S.sym[vref()]||S.tag[vref()]||S.lnk[vref()])}">${MKI.tag}Mark</button></div>
   ${S.mkOpen?mkBar():""}`}
   ${tabs.length>1||tab==="word"?`<div class="tabs" role="tablist">${tabs.map(t=>`<button role="tab" data-a="tab" data-t="${t}" aria-selected="${t===tab}">${tabLbl(t)}</button>`).join("")}${tab==="mine"&&!nw?`<span class="tsp"></span>${scopeSegs()}`:""}</div>`:""}</div>
   ${tab?`<div class="pb${tab==="mine"?" pbm":""}" id="pb">${tab==="word"?wordHead():""}<div class="empty">Loading…</div></div>`:""}</div>`;
  if(nw){host.innerHTML=study}
  else{
    const L=LAY(),order=(L.order||DEFLAY.order).filter(id=>WINS[id]);let h="";
    for(const id of order){
      if(id==="study"){if(!winOn("study")&&!W&&!SRC)continue;h+=`<section class="win study${S.wcol.study?" wcl":""}" data-w="study">${study}</section>`;continue}
      if(!winOn(id))continue;
      h+=`<section class="win${S.wcol[id]?" wcl":""}" data-w="${id}"><header class="wh"><span class="wi">${WINS[id][1]}</span><h3 dir="auto">${esc(id==="kjv"?(S.xt&&S.tr!=="X"&&S.tr!=="BX"?xShort(S.xt):S.tr==="KJV"||S.tr==="X"||S.tr==="BX"?"BSB":"KJV"):WINS[id][0])}</h3><span class="sp"></span><small>${esc(refLabel(b,c,v))}</small>${colB(id)}</header><div class="wb" id="wb-${id}"><div class="empty">Loading…</div></div></section>`}
    if(LACT)h=lessonWinHTML()+h;
    host.innerHTML=h||`<section class="win"><div class="whint">Every window is turned off. <button class="chip" data-a="layout">Choose windows</button></div></section>`;
    const fill=async(id,fn)=>{const el=$("#wb-"+id,host);if(!el||S.wcol[id])return;try{const x=await fn();if(tok===panelTok&&el.isConnected)el.innerHTML=x}catch(e){if(tok===panelTok)el.innerHTML=`<div class="empty">Couldn't load this. <button class="chip" data-a="repanel">Try again</button></div>`}};
    if(LACT)lessonAfterRender(host);
    addGrips();if(typeof tsMount==="function")tsMount();
    fill("tyndale",()=>notesView(b,c,v));fill("orig",()=>origView(b,c,v));fill("group",()=>mineView(b,c,v,true));fill("kjv",()=>kjvView(b,c,v));
  }
  const pb=$("#pb",host);if(!pb||(!nw&&S.wcol.study))return;
  try{
    let h="";
    if(tab==="lesson")h=`<div class="ltab">${LEDIT&&LESSONS[LEDIT]?lessonEditorHTML(LESSONS[LEDIT]):(lessonView()?lessonCardHTML(lessonView()):"<div class=\"empty\">No lesson right now.</div>")}</div>`;
    else if(tab==="word")h=await wordView(b,c,v);
    else if(tab==="notes")h=await notesView(b,c,v);
    else if(tab==="mine")h=mineView(b,c,v,nw);
    else h=await origView(b,c,v);
    if(tok===panelTok){pb.innerHTML=h;if(tab==="lesson")lessonAfterRender(pb);if(typeof tsMount==="function")tsMount()}
  }catch(e){if(tok===panelTok)pb.innerHTML=`<div class="empty">Couldn't load this. <button class="chip" data-a="repanel">Try again</button></div>`}
}
async function kjvView(b,c,v){
  const K=cur&&cur.b===b?cur.K:await book(b);
  if(S.xt&&S.tr!=="X"&&S.tr!=="BX"){let xv=null;try{xv=await xChapter(S.xt.id,b,c)}catch(e){}if(xv&&xv.length){const a=Math.max(1,v-1),z=Math.min(xv.length,v+1);let h="";for(let i=a;i<=z;i++)if(xv[i-1]!=null)h+=`<p class="kv${i===v?" on":""}" dir="auto"><sup>${i}</sup>${esc(xv[i-1])}</p>`;return h+`<p class="about" dir="auto">${esc(S.xt.name)}${S.xt.lic?` · <a href="${esc(S.xt.lic)}" target="_blank" rel="noopener">License</a>`:""}</p>`}}
  const other=S.tr==="KJV"?"BSB":"KJV",vs=K[other][c-1]||[];
  const a=Math.max(1,v-1),z=Math.min(vs.length,v+1);let h="";
  for(let i=a;i<=z;i++)h+=`<p class="kv${i===v?" on":""}"><sup>${i}</sup>${esc(vs[i-1]||"")}</p>`;
  return h+`<p class="about">${other==="KJV"?"King James Version":"Berean Standard Bible"} (public domain).</p>`;
}

/* ---------- layout & teaching ---------- */
const SVG=d=>`<svg viewBox="0 0 24 24">${d}</svg>`;
const WIC={book:SVG('<path d="M4 5.5C6.5 4 9.5 4 12 5.5c2.5-1.5 5.5-1.5 8 0V19c-2.5-1.5-5.5-1.5-8 0-2.5-1.5-5.5-1.5-8 0z"/><path d="M12 5.5V19"/>'),users:SVG('<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/><circle cx="17" cy="9.5" r="2.5"/><path d="M16 14.6c2.2.1 3.8 1.5 4.5 4.4"/>'),lang:SVG('<path d="M4 6h9M8.5 4v2c0 4-2 7-5 8.5M6 10c1.2 2 3.2 3.6 5.5 4.5"/><path d="M13 20l3.5-9 3.5 9M14.2 17h4.6"/>'),note:SVG('<path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M8.5 12h7M8.5 15.5h5"/>'),cam:SVG('<rect x="3" y="6.5" width="12.5" height="11" rx="2.5"/><path d="M15.5 10.5l5-3v9l-5-3z"/>'),here:SVG('<circle cx="12" cy="10" r="3"/><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0113 0c0 5.4-6.5 11-6.5 11z"/>'),share:SVG('<path d="M12 4v11M7.5 8.5L12 4l4.5 4.5M5 14v5h14v-5"/>'),lay:SVG('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M14 4.5v15M14 10h6.5"/>')};
IC.plus=SVG('<path d="M12 5v14M5 12h14"/>');IC.minus=SVG('<path d="M6 12h12"/>');IC.up=SVG('<path d="M6 15l6-6 6 6"/>');IC.down=SVG('<path d="M6 9l6 6 6-6"/>');
const WINS={study:["Verse study",WIC.note],group:["Group notes",WIC.users],tyndale:["Tyndale notes",WIC.book],orig:["Greek & Hebrew",WIC.lang],kjv:["Second translation",WIC.book]};
const DEFLAY={arr:"study",side:true,order:["study","group","tyndale","orig","kjv"],on:{study:1},call:1,here:1,text:{cur:1,ghl:1,nm:1,gmk:1,plc:1,per:1}};
const ARRS={focus:["Focus",[1]],study:["Study",[3,2]],classroom:["Classroom",[2,2]],video:["Video first",[2,3]],parallel:["Parallel",[2,2,1.4]]};
const cloneLay=l=>JSON.parse(JSON.stringify(l));
function fixLay(l){l=Object.assign(cloneLay(DEFLAY),l||{});l.text=Object.assign({},DEFLAY.text,l.text||{});l.on=Object.assign({},l.on||{});const o=(l.order||[]).filter(x=>WINS[x]);for(const k of DEFLAY.order)if(!o.includes(k))o.push(k);l.order=o;return l}
S.lay=fixLay(S.lay||{side:S.side!==false});
let TEACH=null,OWNVIEW=false;
const LAY=()=>TEACH&&!OWNVIEW&&TEACH.lay?TEACH.lay:S.lay;
const winOn=w=>w==="call"?!!LAY().call:!!(LAY().on||{})[w];
const txtOn=k=>!!(LAY().text||{})[k];
function teachSnap(){const l=S.lay;return{arr:l.arr,side:l.side,order:l.order,on:l.on,call:l.call,here:l.here,text:l.text}}
function teachCheck(){
  const t=typeof PEERS!=="undefined"?Object.entries(PEERS).find(([,p])=>p&&p.lead&&p.lay):null;
  const prev=TEACH;TEACH=t&&!(typeof isLeader==="function"&&isLeader()&&S.teach)?{uid:t[0],n:t[1].n||"The leader",lay:fixLay(t[1].lay)}:null;
  if(!TEACH)OWNVIEW=false;
  if(TEACH&&!OWNVIEW&&(!prev||prev.uid!==TEACH.uid)&&typeof FOLLOW!=="undefined"&&FOLLOW!==TEACH.uid){FOLLOW=TEACH.uid;toast(`${TEACH.n} is teaching — you're following their layout and verse`)}
  if(!TEACH&&prev&&typeof FOLLOW!=="undefined"&&FOLLOW===prev.uid){FOLLOW=null}
  if(JSON.stringify(prev&&!OWNVIEW?prev.lay:0)!==JSON.stringify(TEACH&&!OWNVIEW?TEACH.lay:0)||!!prev!==!!TEACH){applyLook();if(cur)panel()}
  renderTeach();
}
function renderTeach(){const el=$("#tband");if(!el)return;
  if(!TEACH){el.hidden=true;el.innerHTML="";return}
  el.hidden=false;el.innerHTML=OWNVIEW?`${WIC.lay}<span>${esc(TEACH.n)} is teaching · you're using your own view</span><span class="sp"></span><button data-a="teachfollow">Follow</button>`:`${WIC.lay}<span>Following ${esc(TEACH.n)}’s layout and verse</span><span class="sp"></span><button data-a="ownview">My view</button>`}
function setPreset(k){const l=S.lay;l.arr=k;
  if(k==="focus"){l.side=false}
  else if(k==="study"){l.side=true;l.on={study:1};l.call=1}
  else if(k==="classroom"){l.side=true;l.on={study:1,group:1,tyndale:1};l.call=1;l.here=1;l.order=["group","study","tyndale","orig","kjv"]}
  else if(k==="video"){l.side=true;l.on={study:1,group:1};l.call=1;l.sideW=600;l.wh=Object.assign({},l.wh,{call:420})}
  else if(k==="parallel"){l.side=true;l.on={study:1};S.tr="BOTH"}
  if(k!=="video"&&l.sideW===600){delete l.sideW;if(l.wh)delete l.wh.call}}
function layChanged(rerender){S.side=S.lay.side;save();applyLook();if(rerender)render({scroll:"keep"});else{panel();applyMarks();if(typeof applyGHL==="function")applyGHL()}if(typeof cloudMoved==="function")cloudMoved(true);if($("#callw")&&typeof callShell==="function")callShell();layoutOv()}
function layoutOv(){
  const l=S.lay,isL=typeof isLeader==="function"&&isLeader()&&typeof GID!=="undefined"&&GID,inG=typeof GID!=="undefined"&&GID;
  const tg=(a,on,extra="")=>`<button class="tg" data-a="${a}" ${extra} aria-pressed="${!!on}" aria-label="Turn on or off"></button>`;
  const rows=l.order.map((id,i)=>`<div class="lrow"><span class="wi">${WINS[id][1]}</span><span class="t">${esc(WINS[id][0])}${id==="study"?"<small>Highlights, markup, word study and every tab</small>":id==="kjv"?"<small>The verse in the other translation</small>":""}</span><button class="ib" data-a="wmove" data-w="${id}" data-d="-1" aria-label="Move up" ${i?"":"disabled"}>${IC.up}</button><button class="ib" data-a="wmove" data-w="${id}" data-d="1" aria-label="Move down" ${i<l.order.length-1?"":"disabled"}>${IC.down}</button>${tg("won",l.on[id],`data-w="${id}"`)}</div>`).join("");
  const trow=(k,label,sub)=>`<div class="lrow"><span class="t">${label}${sub?`<small>${sub}</small>`:""}</span>${tg("ttxt",l.text[k],`data-k="${k}"`)}</div>`;
  const following=TEACH&&!OWNVIEW;
  const html=`<div class="dh"><h3>Customize layout</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db">
   ${following?`<div class="teach" style="margin:0 0 16px"><b>${esc(TEACH.n)} is teaching</b><p>You're seeing their layout. Changes here are saved for when you use your own view.</p><div class="frow"><button class="btn ghost" data-a="ownview">Use my view</button></div></div>`:""}
   <div class="lbl">Arrangement</div>
   <div class="arrs">${Object.entries(ARRS).map(([k,[n,cols]])=>`<button class="arr" data-a="preset" data-p="${k}" aria-pressed="${l.arr===k}"><i>${cols.map(()=>"<b></b>").join("")}</i>${n}</button>`).join("")}</div>
   <div class="lbl" style="margin-top:22px">Windows${narrow()?" · on a computer":""}</div>
   <div class="lrow"><span class="wi">${WIC.note}</span><span class="t">Study column<small>Show the windows beside the Bible</small></span>${tg("lside",l.side)}</div>
   ${rows}
   <div class="lrow"><span class="wi">${WIC.cam}</span><span class="t">Video call in the column<small>Off: the call floats over the page</small></span>${tg("lcall",l.call)}</div>
   <div class="lrow"><span class="wi">${WIC.here}</span><span class="t">Who’s here bar</span>${tg("lhere",l.here)}</div>
   <div class="lbl" style="margin-top:22px">On the text</div>
   ${trow("cur","Live cursors","Where others are reading")}${trow("ghl","Group highlights")}${trow("gmk","Group markup &amp; tags")}${trow("ptr","Pointers","Mouse arrows from computers in your group")}${trow("ink","Live ink","See pen marks while they’re drawn")}${trow("nm","Note markers","A dot on verses with notes")}${trow("plc","Place names","Tap a place for its map")}${trow("per","People's names","Tap a name to learn who they were")}
   <div class="set"><span>Text size</span><div class="segs" style="margin:0"><button data-a="lfs" data-d="-1" aria-label="Smaller text">A−</button><button aria-pressed="true" style="min-width:44px">${S.fs}</button><button data-a="lfs" data-d="1" aria-label="Larger text">A+</button></div></div>
   <div class="set"><span>Appearance</span><div class="segs" style="margin:0">${["auto","light","dark"].map(t=>`<button data-a="ltheme" data-t="${t}" aria-pressed="${S.theme===t}">${t[0].toUpperCase()+t.slice(1)}</button>`).join("")}</div></div>
   <div class="set"><span>Page</span><div class="segs" style="margin:0">${[["paper","Paper"],["white","White"]].map(([k,t])=>`<button data-a="lpage" data-t="${k}" aria-pressed="${(S.page==="white"?"white":"paper")===k}">${t}</button>`).join("")}</div></div>${S.theme==="dark"?`<p class="tip" style="margin:-4px 0 6px">Paper and White apply in Light mode.</p>`:""}
   ${isL?`<div class="teach"><div class="lrow"><span class="wi">${WIC.share}</span><span class="t">Teach with my layout</span>${tg("teach",S.teach)}</div><p>${esc(typeof groupName==="function"?groupName():"Your group")} will see the windows you choose here, opened to your verse. Anyone can switch back to their own view.</p>${S.teach?`<p><b>${Object.keys(PEERS||{}).length}</b> ${Object.keys(PEERS||{}).length===1?"person is":"people are"} here now.</p>`:""}</div>`:inG?`<p class="tip" style="margin-top:16px">When a leader turns on “Teach with my layout,” your screen follows theirs. You can switch back with “My view.”</p>`:""}
   <div class="lbl" style="margin-top:22px">Saved layouts</div>
   <div class="frow"><input class="field" id="layname" placeholder="Name this layout (Wednesday class)" maxlength="40"><button class="btn" data-a="laysave">Save</button></div>
   <div class="lays">${Object.keys(S.lays).map(n=>`<span class="chip"><button data-a="layuse" data-n="${esc(n)}">${esc(n)}</button><button data-a="laydel" data-n="${esc(n)}" aria-label="Delete ${esc(n)}">${IC.x}</button></span>`).join("")||`<span class="tip">None yet.</span>`}</div>
   <div class="frow" style="margin-top:18px"><button class="btn ghost" data-a="layreset">Reset to default</button></div></div>`;
  const keep=ov.classList.contains("open")&&ov.classList.contains("drawer")?$(".db",dlg)?.scrollTop:0;
  if(ov.classList.contains("open")&&ov.classList.contains("drawer")){dlg.innerHTML=html;$(".db",dlg).scrollTop=keep}else{openOv(html);ov.classList.add("drawer")}
}



/* ---------- more translations (Free Use Bible API) ---------- */
const XAPI="https://bible.helloao.org/api/",XCACHE=new Map();let XLIST=null;
const XUSE=()=>!!S.xt&&(S.tr==="X"||S.tr==="BX");
async function xChapter(id,b,c){const k=`${id}/${CODES[b]}/${c}`;if(XCACHE.has(k))return XCACHE.get(k);
  const p=(async()=>{let r;try{r=await fetch(XAPI+k+".json")}catch(e){throw new Error("offline")}
    if(r.status===404||r.status===403)return null;if(!r.ok)throw new Error("http");
    const j=await r.json(),vs=[];
    for(const it of (j.chapter&&j.chapter.content)||[]){if(!it||it.type!=="verse"||!it.number)continue;let t="";
      for(const x of it.content||[]){if(typeof x==="string")t+=x+" ";else if(x&&typeof x.text==="string")t+=x.text+" ";else if(x&&x.lineBreak)t+=" "}
      t=t.replace(/\s+/g," ").replace(/\s+([,.;:!?)\]])/g,"$1").trim();vs[it.number-1]=vs[it.number-1]?vs[it.number-1]+" "+t:t}
    return vs})();
  XCACHE.set(k,p);p.catch(()=>XCACHE.delete(k));return p}
async function xList(){if(XLIST)return XLIST;const r=await fetch(XAPI+"available_translations.json");if(!r.ok)throw new Error("http");const j=await r.json();
  XLIST=(j.translations||[]).filter(t=>t&&t.id&&(!t.availableFormats||t.availableFormats.includes("json"))).map(t=>({id:t.id,name:t.name||t.englishName||t.id,en:t.englishName||"",short:t.shortName||t.id,lang:t.languageName||"",langEn:t.languageEnglishName||t.language||"",dir:t.textDirection==="rtl"?"rtl":"ltr",web:t.website||"",lic:t.licenseUrl||"",pd:!!(t.license&&t.license.publicDomain),books:t.numberOfBooks||0}));return XLIST}
const xShort=t=>String(t.short||t.id).slice(0,10);
const XLANGS=[["Thai","Thai"],["Spanish","Spanish"],["Polish","Polish"],["Japanese","Japanese"],["Chinese","Chinese"],["Korean","Korean"],["Arabic","Arabic"],["French","French"]];
let XQ="",XSEL=null;
function trOv(){
  const cur0=S.xt,sel=XSEL||cur0;
  const pick=t=>`<button class="hit xrow" data-a="xpick" data-id="${esc(t.id)}"><b>${esc(t.name)}</b><span>${esc([t.langEn||t.lang,t.en&&t.en!==t.name?t.en:"",t.books&&t.books<66?(t.books===27?"New Testament only":t.books+" books"):""].filter(Boolean).join(" · "))}</span></button>`;
  openOv(`<div class="dh"><h3>Translations</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db">
   <div class="lbl" style="margin-top:0">Built in</div>
   <div class="segs" style="margin:0 0 6px"><button data-a="trset" data-t="BSB" aria-pressed="${S.tr==="BSB"}">BSB</button><button data-a="trset" data-t="KJV" aria-pressed="${S.tr==="KJV"}">KJV</button><button data-a="trset" data-t="BOTH" aria-pressed="${S.tr==="BOTH"}">BSB + KJV</button></div>
   <p class="tip" style="margin:0 0 18px">These two include word study: tap any word for its Greek or Hebrew.</p>
   ${sel?`<div class="xsel"><div class="lbl" style="margin:0 0 4px">${esc(sel.langEn||sel.lang||"Selected")}</div><b dir="auto">${esc(sel.name)}</b>
     <div class="frow" style="margin-top:10px"><button class="btn" data-a="trset" data-t="X">Read this</button><button class="btn ghost" data-a="trset" data-t="BX">Side by side with BSB</button></div>
     <p class="tip" style="margin:8px 0 0">${sel.lic||sel.web?`<a href="${esc(sel.lic||sel.web)}" target="_blank" rel="noopener">License and source</a> · `:""}Study notes and word study stay in English.</p></div>`:""}
   <div class="lbl" style="margin-top:18px">More translations</div>
   <div class="frow" style="margin:0 0 8px"><input class="field" id="xq" placeholder="Search by language or name" value="${esc(XQ)}" autocomplete="off" autocapitalize="off" aria-label="Search translations"></div>
   <div class="xr" style="margin-bottom:8px">${XLANGS.map(([q,l])=>`<button class="chip" data-a="xlang" data-q="${q}">${l}</button>`).join("")}</div>
   <div id="xres"><div class="empty">Loading translations…</div></div>
   <p class="tip">From the free, open <a href="https://bible.helloao.org" target="_blank" rel="noopener">Free Use Bible API</a> by AO Lab. Each translation has its own license; check it before printing or sharing copies.</p></div>`);
  const show=()=>{const el=$("#xres",dlg);if(!el||!XLIST)return;const q=XQ.trim().toLowerCase();
    const hits=XLIST.filter(t=>!q||[t.name,t.en,t.lang,t.langEn,t.short,t.id].some(x=>String(x).toLowerCase().includes(q)));
    el.innerHTML=hits.length?hits.slice(0,80).map(pick).join("")+(hits.length>80?`<p class="tip">${hits.length-80} more. Type to narrow the list.</p>`:""):`<div class="empty">No translations match “${esc(XQ)}”.</div>`};
  xList().then(show).catch(()=>{const el=$("#xres",dlg);if(el)el.innerHTML=`<div class="empty">Couldn't load the list of translations. Check your connection. <button class="chip" data-a="trpick">Try again</button></div>`});
  const i=$("#xq",dlg);if(i)i.addEventListener("input",e=>{XQ=e.target.value;show()});
}

/* ---------- help & tour ---------- */
const HELP=[
["start","Getting started",`<p>Fellowscript is a place to read the Bible, study it closely and talk about it with your group. It's free, and there's nothing to install.</p>
<ol><li><b>Choose a passage.</b> Tap the book and chapter at the top (like “John 3”). Use the arrows beside it, or swipe, to move between chapters.</li>
<li><b>Choose a translation.</b> <b>BSB</b> (Berean Standard Bible) or <b>KJV</b>, or <b>Side by side</b> to read them together. For other languages, tap the <b>globe</b> (on a phone, the translation button at the top), search for a language like <i>Thai</i> or <i>Spanish</i>, then choose <b>Read this</b> or <b>Side by side with BSB</b>. Tapping a word for its Greek or Hebrew works in the BSB and KJV.</li>
<li><b>Listen.</b> Tap <b>Listen</b> by a chapter’s title to hear it read aloud in the BSB or KJV. The verse being read is softly marked, and it carries on into the next chapter. Choose who reads the BSB in <b>Settings</b>.</li>
<li><b>Search.</b> Tap the magnifying glass. Type a word (<i>grace</i>), a phrase in quotes (<i>"born again"</i>), a reference (<i>Rom 8:28</i>) or a Strong's number (<i>G26</i>).</li>
<li><b>Make it comfortable.</b> In <b>Settings</b> (the gear, or ⋯ on a phone) you can change the text size, show one verse per line, and switch to dark mode.</li></ol>
<p class="tip"><b>Put it on your home screen.</b> iPhone: tap Share, then <b>Add to Home Screen</b>. Android: open the browser menu, then <b>Install app</b> or <b>Add to Home screen</b>.</p>`],
["study","Studying a verse",`<p><b>Tap a verse number</b> to open the study panel for that verse. On a computer it's on the right; on a phone it slides up from the bottom.</p>
<ul><li><b>Tyndale</b>: study notes, articles and cross-references from the Tyndale Open Study Notes. Tap a blue reference to go there.</li>
<li><b>Original</b>: the verse word by word in Greek or Hebrew, with the English meaning under each word.</li>
<li><b>Notes</b>: your notes and your group's notes on this verse.</li>
<li><b>Copy</b> copies the verse with its reference.</li></ul>
<p><b>Tap any word</b> in the text to open the <b>Word</b> tab: the Greek or Hebrew word behind it, how to say it, its meaning and grammar, and every place it's used. Tap <i>Search everywhere</i> to see the whole Bible.</p>`],
["mark","Highlights and markup",`<p>Open a verse (tap its number), then use the tools at the top of the panel.</p>
<ul><li><b>Colors</b>: highlight the whole verse. Tap a word first to highlight just that word.</li>
<li><b>Word marks</b> (tap a word first): underline, wavy underline, circle, box, or strike through.</li>
<li><b>Verse symbols</b>: ☆ key truth, ♡ promise, ? question, ✝ gospel, and a speech bubble for prayer. They appear before the verse number.</li>
<li><b>Tag</b>: add words like <i>love</i> or <i>prayer</i>. Tap a tag on the page to see every verse with it.</li>
<li><b>Link</b>: connect this verse to another (like Romans 5:8). The link shows at the end of the verse.</li>
<li><b>Only me / Group</b> (once you're in a group): choose whether your group can see your markup.</li></ul>
<p>Tap the same tool again to remove it. All your highlights are listed in <b>Settings</b>, where you can jump to or remove them.</p>`],
["notes","Notes, replies and reactions",`<ol><li>Open a verse and choose the <b>Notes</b> tab.</li>
<li>Write your note. Under it, choose <b>Only me</b> or your group's name, then tap <b>Save</b>.</li>
<li>In a group, everyone sees group notes right away. Tap <b>Reply</b> to answer, or tap 🙏 ❤️ 💡 👍 ❓ to react.</li>
<li>To change or remove your note, use the buttons on it.</li></ol>
<p>Switch between <b>This verse</b> and <b>Whole chapter</b> to see every note in the chapter. <b>Copy</b> copies them to paste anywhere.</p>
<p class="tip">Nothing is lost for good: edits keep their history, and a leader can restore deleted notes from <b>Group › Recently deleted</b>.</p>`],
["group","Joining or starting a group",`<p><b>To join:</b> open the invite link your leader sent, or tap <b>Notes</b> on any verse, then type your first name, the first letter of your last name, and the group code (like <i>WED-7KQ2</i>). No email or password.</p>
<p><b>To start a group:</b> open <b>Group</b> (the people icon, or Settings › Bible study group), type a name and tap <b>Start</b>. Then tap <b>Copy invite</b> and send it by text or email.</p>
<p><b>Together in real time</b></p>
<ul><li><b>Here now</b> shows who's reading. Each person has a colored cursor on the verse they're reading.</li>
<li>Tap a name to jump to where they are. Tap <b>Follow</b> to move with them as they read; tap again to stop.</li>
<li><b>This week</b> at the top shows the passage your leader chose. Tap it to go there.</li></ul>
<p class="tip"><b>Stay on the same phone or computer.</b> Your sign-in is kept in this browser. If you clear your browser's data or switch devices, you'll join as a new person and your earlier notes won't be linked to you.</p>`],
["safety","Safety and privacy",`<p><b>Leaders</b> can, in <b>Group</b>: remove a member, make a <b>New invite code</b> (the old link stops working), and see <b>Reports</b>. A <b>Leader</b> badge appears next to leaders' names, so nobody can pretend to be one.</p>
<p><b>Anyone</b> can tap <b>Report</b> on someone's note, reply or answer. Only the group's leaders see reports, and the writer isn't told who reported them.</p>
<p><b>Your account:</b> Group › Account has <b>Delete my account</b>, which removes everything you wrote, and a link to the <b>Privacy</b> page. Codes that are typed wrong too many times are paused for an hour, so nobody can guess their way into a group.</p>
<p><b>Youth groups:</b> children under 13 should only use Fellowscript with a parent's permission. Follow your church's child-safety policy for video calls (for example, two adults present, no one-on-one calls).</p>`],
["several","Several verses at once",`<p>To highlight, note, comment on, copy or share more than one verse:</p><ul><li><b>Phone:</b> press and hold a verse number, then tap other verse numbers to add or remove them.</li><li><b>Computer:</b> click a verse number, then <b>Shift-click</b> another to select everything between, or <b>Ctrl-click</b> (⌘ on a Mac) to pick separate verses.</li><li>Or tap <b>Select verses</b> under the verse.</li></ul><p>A bar appears with highlight colors, <b>Note</b>, <b>Share</b> and <b>Copy</b>. A note can be just for you or shared with your group as a comment, and it shows on every verse it covers. <b>Share</b> opens your phone's share menu (Messages, email and more) with the verses and a link straight to them.</p>`],
["home","Home",`<p><b>Home</b> (the first tab on a phone, or the top of the left bar on a computer) shows what's happening in your group: a lesson that's live right now (tap <b>Follow along</b>), this week's passage, tonight's question, where you left off reading, and the latest notes from your group.</p>`],
["layout","Your layout",`<p><b>Resize anything.</b> Drag the handle between the Bible and the windows beside it to make either side wider; a label shows the sizes. Drag the line between two windows to make one taller. Double-click a handle to reset it. Each window's <b>⋯</b> menu can move it up or down, collapse it to a bar, reset its size or close it. Your sizes are saved with your layout. The <b>Video first</b> layout gives the call more room.</p><p>Tap <b>Layout</b> to choose what you see.</p>
<ul><li><b>Arrangement</b>: <b>Focus</b> (just the Bible), <b>Study</b>, <b>Classroom</b> (group notes and Tyndale beside the text) or <b>Parallel</b> (two translations).</li>
<li><b>Windows</b> (on a computer): turn on Verse study, Group notes, Tyndale notes, Greek &amp; Hebrew, or a Second translation, and move them up or down. Use <b>−</b> on any window to collapse it.</li>
<li><b>On the text</b>: show or hide live cursors, pointers, live ink, group highlights, group markup and note markers.</li><li><b>Manuscript study</b> lesson steps walk the group through <b>Observe</b>, <b>Interpret</b> and <b>Apply</b>. The leader moves between phases, phones collect what people notice, and the TV shows the passage with the most-marked words and the group’s observations.</li><li><b>Video</b> lesson steps play a YouTube, Vimeo or Google Drive link on the TV. As the leader, use Play, Pause and Restart on your phone. Members can tap the video to watch it on their own phone. After class, leaders can add a <b>class recording</b> link to the lesson recap for anyone who missed it.</li><li><b>Manuscript</b> (beside the chapter title) shows just the words, with no verse numbers or headings and wide margins for marking. In Manuscript, <b>Pen</b> opens the marking tools: draw freely, or Circle, Box, Underline or Highlight words (tap one, or drag across several), or add a Note in the margin. With the pen you can draw on the text with a finger, mouse or stylus. A circle around a word or a line under words becomes a neat mark, unless you switch to Freehand. Leaders can tap Manuscript and choose Everyone in the group to switch the whole group at once; anyone can still turn it off for themselves. Pen marks show only in Manuscript view, so the normal Bible view stays clean. They stay with their words on every screen, and your group sees them when “Show my marks to” is set to My group.</li>
<li><b>Saved layouts</b>: name the way you like it (like “Wednesday class”) and switch back any time.</li></ul>
<p>On a phone, the bar at the bottom switches between <b>Read</b>, <b>Study</b>, <b>Group</b> and <b>Call</b>.</p>`],
["teach","Leading and teaching",`<p>Leaders see extra settings under <b>Group</b>.</p>
<ul><li><b>This week's passage</b>: set the passage and a short note. It opens for everyone.</li>
<li><b>Teach with my layout</b> (in <b>Layout</b>): your group sees the windows you choose, opened to the verse you're on. Members see “Following your layout” and can tap <b>My view</b> to explore on their own, or <b>Follow</b> to come back.</li>
<li><b>Members</b>: make someone a leader, or a member again.</li>
<li><b>Highlights</b>: choose whether to show the group's highlights, and whether to share yours.</li>
<li><b>Keep a copy</b>: download the group's notes, and restore anything from <b>Recently deleted</b>.</li>
<li><b>Delete this group</b>: type the group's name to confirm. Everyone keeps their notes as private notes.</li></ul>`],
["lessons","Preparing and teaching a lesson",`<p>Leaders can prepare a lesson ahead of time and teach it step by step. Everyone in the group follows along on their own phone or computer, or on a TV.</p>
<ol><li><b>Prepare.</b> Tap <b>Lessons</b> (the lines icon on the left, or <b>Group › Prepare or teach a lesson</b>), then <b>New lesson</b>. Tap a verse number in the text, then add a step for it: a <b>teaching point</b>, a <b>question</b>, a <b>cross-reference</b>, a <b>picture</b> or <b>prayer &amp; application</b>. Numbered pins show where each step sits in the chapter. Everything saves by itself.</li>
<li><b>Private notes.</b> Each step has a box that only you can see: reminders, illustrations, things to say.</li>
<li><b>Questions.</b> Turn on <b>Collect answers</b> and people can type answers on their phones. Turn on <b>Hide names</b> to show answers without names (you still see them).</li>
<li><b>Check it.</b> <b>Preview as member</b> shows exactly what your group will see. Members can't see a lesson until you teach it.</li>
<li><b>Teach.</b> Tap <b>Teach this lesson</b>. Your group's Bibles move to each step's verse as you go. Use <b>Next</b> and <b>Back</b>, or tap a numbered pin.</li>
<li><b>On a TV.</b> Tap <b>Presenter view</b> on the computer connected to the TV. It shows the verse and the step in large type, with your group code so people can join. The arrow keys move between steps, and Esc closes it.</li>
<li><b>Afterwards.</b> Tap <b>End lesson</b>. The lesson goes under <b>Past lessons</b> with everyone's answers. Anyone can open the <b>Recap</b>, go through it again, or <b>Save as PDF</b> to print a handout.</li></ol>`],
["account","Saving your account",`<p>When you join a group you're signed in on that device only, with no email or password. If you lose your phone or clear your browser, you'd join again as a new person.</p>
<p>If your group has it switched on, open <b>Group</b> and tap <b>Save my account with Google</b>. After that you can choose <b>Continue with Google</b> on any phone or computer to get your name, groups and notes back. Your group only ever sees your name, never your email.</p>`],
["video","Video calls",`<p><b>On a phone</b> the call starts as a small floating bubble you can drag to either side. Tap it for <b>full screen</b>, with today's verse or lesson step underneath. The buttons at the top switch to a <b>strip</b> across the top (drag its handle to resize) or <b>audio only</b>, a slim bar that turns your camera off and saves data on a weak connection.</p><p>Each group can have a video call. A leader pastes a meeting link once under <b>Group</b>: <b>Zoom</b>, <b>Google Meet</b>, <b>Microsoft Teams</b>, <b>Jitsi</b>, <b>Whereby</b> and <b>Webex</b> links open in their own app, and people switch back to Fellowscript to follow along. A <b>Daily</b> room runs inside Fellowscript itself, as the floating window described above.</p>
<ol><li>Go to <b>daily.co</b> and create a free account.</li>
<li>In the Daily dashboard, open <b>Rooms</b> and create a room. Leave it <b>public</b> (the default). Fellowscript can't join rooms that need a meeting token or “knock to enter”.</li>
<li>Copy the room's link. It looks like <i>https://yourchurch.daily.co/wednesday-study</i>.</li>
<li>In Fellowscript, open <b>Group</b>, paste the link under <b>Video call</b>, and tap <b>Save</b>.</li></ol>
<p><b>Joining:</b> tap <b>Join call</b> in the <b>This week</b> bar (or <b>Call</b> on a phone). The first time, allow your camera and microphone.</p>
<ul><li>When a leader is in the call, members follow the leader's verse automatically.</li>
<li>Use the call window's buttons to make it bigger or smaller, hide it (you stay in the call), or leave.</li>
<li>On a computer, the call can sit in the side column or float over the page. Change this in <b>Layout</b>.</li></ul>
<p class="tip">Each leader's Daily account has its own free allowance, so separate groups don't share limits.</p><p><b>Make the room private</b> (recommended once your invite link travels beyond your church). A private room only lets in people from your group, even if the room link is shared:</p>
<ol><li>In Supabase, open <b>Edge Functions</b> › <b>Deploy a new function</b> › <b>Via Editor</b>. Name it <code>daily-token</code>, paste the code from <i>supabase/functions/daily-token/index.ts</i> in the Fellowscript files, and tap <b>Deploy</b>.</li>
<li>In Daily, open <b>Developers</b> and copy your <b>API key</b>. In Supabase, open <b>Edge Functions › Secrets</b> and add <code>DAILY_API_KEY</code> with that key. (Leaders who use their own Daily account can paste their key in <b>Group › Video call</b> instead.)</li>
<li>In Daily, open your room's settings and set <b>Privacy</b> to <b>Private</b>.</li></ol>
<p>Group › Video call shows <b>Private room: On</b> when it's working. Each member gets a pass that lasts four hours; leaders join as room owners.</p>`],
["trouble","If something isn't working",`<ul><li><b>It looks old after an update.</b> Close the tab or app completely and open it again. Settings shows the version at the bottom.</li>
<li><b>The camera or microphone won't turn on.</b> Allow them for this site in your browser's settings (on iPhone: Settings › Safari › Camera and Microphone), then tap <b>Try again</b>.</li>
<li><b>“Couldn't load this book”</b> means a data file is missing from the website. Tell whoever set up Fellowscript.</li>
<li><b>Markup isn't showing for the group.</b> The person who set up Fellowscript needs to run the latest <i>schema.sql</i> in Supabase.</li>
<li><b>My notes are gone.</b> Check you're on the same phone or computer and browser you used before. Leaders can restore deleted notes.</li></ul>
<p>Still stuck? Use <b>Send feedback</b> in Settings.</p>`]];
function helpOv(sec){
  openOv(`<div class="dh"><h3>Help</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db help">
   <div class="frow" style="margin:0 0 12px"><button class="btn ghost" data-a="tour">Take the quick tour</button></div>
   ${HELP.map(([id,t,h])=>`<details id="help-${id}"${id===sec?" open":""}><summary>${esc(t)}</summary><div class="hb">${h}</div></details>`).join("")}</div>`);
  if(sec)setTimeout(()=>{const el=$("#help-"+sec,dlg);if(el)el.scrollIntoView({block:"start"})},30);
}
const TOUR=[
 ["Welcome to Fellowscript","Scripture, studied together. Read the Bible, study it closely and talk about it with your group, near or far.","welcome"],
 ["Tap a verse number","Opens the study panel: Tyndale study notes, the original Greek or Hebrew, highlights, markup and notes.","verse"],
 ["Tap any word","See the Greek or Hebrew word behind it, what it means, and everywhere else it's used.","word"],
 ["Study with your group","Shared notes and replies, live cursors that show where everyone is reading, and video calls inside the Bible.","group"],
 ["Make it yours","Tap Layout to choose your windows. Leaders can share their layout so everyone stays on the same page.","layout"]];
let TOURI=0;
function tourOv(i){TOURI=i=Math.max(0,Math.min(TOUR.length-1,i));const [t,b,k]=TOUR[i],last=i===TOUR.length-1;
  const art={welcome:`<img src="icon.svg?v=202612101420" alt="" width="84" height="84" style="border-radius:20px">`,verse:`<p class="tv"><sup>16</sup>For God so loved the world…</p>`,word:`<p class="tv">For God so <span class="tw">loved</span> the world</p><p class="tgk">ἠγάπησεν · <i>loved</i></p>`,group:`<div class="tpe">${["JM","MG","TR","AB"].map((x,j)=>`<span style="background:${["#2e6b5e","#c4553a","#3b6fd8","#8a4fbf"][j]}">${x}</span>`).join("")}</div>`,layout:`<div class="tly"><b></b><b></b><b></b></div>`}[k];
  const html=`<div class="tour"><div class="tart">${art}</div><h3>${esc(t)}</h3><p>${esc(b)}</p>
   <div class="tdots">${TOUR.map((_,j)=>`<i${j===i?' class="on"':""}></i>`).join("")}</div>
   <div class="frow tnav">${i?`<button class="btn ghost" data-a="tourgo" data-i="${i-1}">Back</button>`:`<button class="btn ghost" data-a="tourskip">Skip</button>`}<button class="btn" data-a="${last?"tourdone":"tourgo"}" data-i="${i+1}">${last?"Start reading":"Next"}</button></div>
   ${last?`<button class="linkb" data-a="help" data-s="">Open the full Help guide</button>`:""}</div>`;
  if(ov.classList.contains("open")&&$(".tour",dlg)){dlg.innerHTML=html}else{openOv(html);ov.classList.add("tourov")}
}
function maybeTour(){if(typeof DEMO_ID_FROM_URL!=="undefined"&&DEMO_ID_FROM_URL){demoOpen(DEMO_ID_FROM_URL);return}if(typeof obWanted==="function"&&obWanted()){setTimeout(()=>{if(!ov.classList.contains("open"))welcomeOv()},500);return}if(S.toured||navigator.webdriver||(typeof PENDING_JOIN!=="undefined"&&PENDING_JOIN)||/[?&]join=/.test(location.search))return;setTimeout(()=>{if(!ov.classList.contains("open"))tourOv(0)},700)}

/* ---------- markup ---------- */
const MKS={u:["Underline",SVG('<path d="M7 4v7a5 5 0 0010 0V4"/><path d="M5 20h14"/>')],w:["Wavy underline",SVG('<path d="M7 4v6a5 5 0 0010 0V4"/><path d="M4 19.5c1.3-1.4 2.7-1.4 4 0s2.7 1.4 4 0 2.7-1.4 4 0 2.7 1.4 4 0"/>')],c:["Circle",SVG('<ellipse cx="12" cy="12" rx="9" ry="6.5"/>')],b:["Box",SVG('<rect x="3.5" y="6.5" width="17" height="11" rx="1.5"/>')],s:["Strike through",SVG('<path d="M5 12h14"/><path d="M16 7.5C15 5.8 13.6 5 12 5c-2.5 0-4 1.3-4 3 0 3 8 2.5 8 6.5 0 1.7-1.6 3.5-4 3.5-1.9 0-3.4-.9-4.3-2.5"/>')]};
const SYMS={star:["Key truth",SVG('<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>')],heart:["Promise",SVG('<path d="M12 20s-7.5-4.3-7.5-10A4.3 4.3 0 0112 7.3 4.3 4.3 0 0119.5 10c0 5.7-7.5 10-7.5 10z"/>')],q:["Question",SVG('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 015 .8c0 1.8-2.5 2.2-2.5 3.7M12 17.2v.1"/>')],cross:["Gospel",SVG('<path d="M12 3v18M6.5 8.5h11"/>')],pray:["Prayer",SVG('<path d="M4 6.5A2.5 2.5 0 016.5 4h11A2.5 2.5 0 0120 6.5v8a2.5 2.5 0 01-2.5 2.5H11l-4.5 3.5V17A2.5 2.5 0 014 14.5z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01" stroke-width="2.6"/>')]};
const MKI={tag:SVG('<path d="M3.5 12.5V4.5h8l9 9-8 8z"/><circle cx="8" cy="9" r="1.3"/>'),link:SVG('<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>')};
const wkey=()=>W?`${W.tr}|${S.b}.${S.c}.${W.v}.${W.i}`:"";
const vref=()=>`${S.b}.${S.c}.${S.v||1}`;
const scopeSegs=()=>`<div class="segs nsc" role="group" aria-label="Show notes on"><button data-a="mscope" data-s="verse" aria-pressed="${S.mscope!=="chapter"}">Verse</button><button data-a="mscope" data-s="chapter" aria-pressed="${S.mscope==="chapter"}">Chapter</button></div>`+(typeof printOv==="function"?`<button class="nprb" data-a="nprint" aria-label="Print or save notes" title="Print or save notes"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V4h10v5"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14h10v6H7z"/></svg></button>`:"");
function mkBar(){
  const ws=W?S.mk[wkey()]:null,vk=vref(),sy=S.sym[vk],inG=typeof GID!=="undefined"&&GID,tg=String(S.tag[vk]||"").split(/\s+/).filter(Boolean);
  let h=`<div class="mkb" role="toolbar" aria-label="Mark this verse">`;
  if(W)h+=`<div class="mkh">Mark the word “${esc(W.text)}”</div><div class="mkr">${Object.entries(MKS).map(([m,[l,ic]])=>`<button class="mkc" data-a="mkw" data-m="${m}" aria-label="${l} “${esc(W.text)}”" aria-pressed="${ws===m}">${ic}<span>${l}</span></button>`).join("")}</div><div class="mkh">Mark ${esc(refLabel(S.b,S.c,S.v||1))}</div>`;
  h+=`<div class="mkr">${Object.entries(SYMS).map(([k,[l,ic]])=>`<button class="mkc" data-a="sym" data-s="${k}" aria-label="Mark verse: ${l}" aria-pressed="${sy===k}">${ic}<span>${l}</span></button>`).join("")}<button class="mkc" data-a="tagv" aria-label="Tag this verse" aria-pressed="${!!tg.length}">${MKI.tag}<span>${tg.length?esc("#"+tg[0]+(tg.length>1?" +"+(tg.length-1):"")):"Tag"}</span></button><button class="mkc" data-a="lnkv" aria-label="Link to another verse" aria-pressed="${!!S.lnk[vk]}">${MKI.link}<span>Link a verse</span></button><button class="mkc" data-a="mselstart">${IC.check}<span>Select verses</span></button></div>`;
  if(inG)h+=`<div class="mkf"><span>Show my marks to</span><div class="segs"><button data-a="mkvis" data-g="0" aria-pressed="${!S.mkGroup}">Only me</button><button data-a="mkvis" data-g="1" aria-pressed="${!!S.mkGroup}">My group</button></div></div>`;
  return h+`</div>`;
}
const refShort=r=>{const [b,c,v]=r.split(".").map(Number);return B[b]?`${ab(b)} ${c}:${v}`:r};
function applyMarks(){
  if(!cur||typeof readEl==="undefined")return;
  $$(".w[class*=mk-]",readEl).forEach(el=>{el.className=el.className.replace(/\s*mk[-a-z]*/g,"");if(el.dataset.mt){el.removeAttribute("title");delete el.dataset.mt}});
  $$(".msym,.mtag,.mlink",readEl).forEach(x=>x.remove());
  const {b,c}=S,list=[];
  for(const [k,st] of Object.entries(S.mk)){const [tr,r]=k.split("|"),p=r.split(".").map(Number);if(p[0]===b&&p[1]===c)list.push({kind:"style",tr,v:p[2],i:p[3],val:st,me:1})}
  for(const [kind,map] of [["sym",S.sym],["tag",S.tag],["link",S.lnk]])for(const [r,val] of Object.entries(map)){const p=r.split(".").map(Number);if(p[0]===b&&p[1]===c&&val)list.push({kind,v:p[2],val,me:1})}
  if(typeof GMK!=="undefined"&&txtOn("gmk")&&typeof GID!=="undefined"&&GID)for(const m of Object.values(GMK)){const p=m.ref.split(".").map(Number);if(p[0]===b&&p[1]===c)list.push({kind:m.kind,tr:m.tr,v:p[2],i:m.word,val:m.value,who:m.user_id})}
  const nm=u=>typeof nameOf==="function"?nameOf(u):"Someone";
  for(const m of list){
    if(m.kind==="style"){const el=$(`.v[data-v="${m.v}"][data-tr="${m.tr}"] .w[data-i="${m.i}"]`,readEl);if(!el||!MKS[m.val])continue;if(!m.me&&[...el.classList].some(x=>/^mk-/.test(x)))continue;el.classList.add("mk-"+m.val);if(!m.me){el.classList.add("mkg");el.title=`${nm(m.who)} marked this`;el.dataset.mt=1}continue}
    const vEl=$(`.v[data-v="${m.v}"]`,readEl);if(!vEl)continue;
    if(m.kind==="sym"&&SYMS[m.val]){const vn=$(".vn",vEl);if(!vn||vEl.querySelector(`.msym[data-s="${m.val}"]`))continue;const x=document.createElement("span");x.className="msym"+(m.me?"":" g");x.dataset.s=m.val;x.title=SYMS[m.val][0]+(m.me?"":" · "+nm(m.who));x.innerHTML=SYMS[m.val][1];vn.before(x)}
    else if(m.kind==="tag")for(const t of String(m.val).split(/[\s,]+/).filter(Boolean)){const x=document.createElement("span");x.className="mtag"+(m.me?"":" g");x.dataset.a="tagfind";x.dataset.t=t;x.textContent="#"+t;if(!m.me)x.title=nm(m.who);vEl.append(x)}
    else if(m.kind==="link")for(const r of String(m.val).split(/\s+/).filter(x=>/^\d+\.\d+\.\d+$/.test(x))){const x=document.createElement("a");x.className="ref mlink";x.dataset.r=r;x.setAttribute("role","link");x.tabIndex=0;x.textContent="→ "+refShort(r);if(!m.me)x.title=nm(m.who);vEl.append(x)}
  }
if(typeof applyInk==="function")applyInk();
}
function tagOv(){const vk=vref(),cur0=S.tag[vk]||"",all=[...new Set(Object.values(S.tag).flatMap(x=>String(x).split(/[\s,]+/)).filter(Boolean))].sort();
  openOv(`<div class="dh"><h3>Tag ${esc(refLabel(S.b,S.c,S.v||1))}</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db"><p class="tip" style="margin-top:0">Short words like <b>love</b> or <b>prayer</b>. Separate tags with spaces. Tap a tag on the page to see every verse with it.</p><div class="frow"><input class="field" id="tagin" value="${esc(cur0)}" placeholder="love grace" maxlength="120" autocapitalize="off"><button class="btn" data-a="tagsave">Save</button></div>${all.length?`<div class="lbl">Your tags</div><div class="xr">${all.map(t=>`<button class="chip" data-a="tagadd" data-t="${esc(t)}">#${esc(t)}</button>`).join("")}</div>`:""}</div>`)}
function lnkOv(){const vk=vref(),have=String(S.lnk[vk]||"").split(/\s+/).filter(Boolean);
  openOv(`<div class="dh"><h3>Link ${esc(refLabel(S.b,S.c,S.v||1))}</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db"><p class="tip" style="margin-top:0">Connect this verse to another one, like <b>Romans 5:8</b>. The link shows at the end of the verse.</p><div class="frow"><input class="field" id="lnkin" placeholder="Romans 5:8" autocapitalize="off"><button class="btn" data-a="lnksave">Add</button></div>${have.length?`<div class="lbl">Linked</div><div class="xr">${have.map(r=>`<span class="chip">${esc(refShort(r))}<button data-a="lnkdel" data-r="${esc(r)}" aria-label="Remove link">${IC.x}</button></span>`).join("")}</div>`:""}</div>`)}
async function tagFind(t){
  const hits=Object.entries(S.tag).filter(([,v])=>String(v).split(/[\s,]+/).includes(t)).map(([r])=>r.split(".").map(Number)).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]);
  if(typeof GMK!=="undefined")for(const m of Object.values(GMK))if(m.kind==="tag"&&String(m.value).split(/[\s,]+/).includes(t)){const p=m.ref.split(".").map(Number);if(!hits.some(h=>h.join(".")===p.join(".")))hits.push(p)}
  openOv(`<div class="dh"><h3>#${esc(t)}</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db" id="tagres">${hits.length?hits.map(([b,c,v])=>`<button class="hit" data-a="goref" data-b="${b}" data-c="${c}" data-v="${v}"><b>${esc(refLabel(b,c,v))}</b><span data-tx="${b}.${c}.${v}">…</span></button>`).join(""):`<div class="empty">No verses with this tag.</div>`}</div>`);
  for(const [b,c,v] of hits){try{const K=await book(b),el=$(`[data-tx="${b}.${c}.${v}"]`,dlg);if(el)el.textContent=K.BSB[c-1][v-1]}catch(e){}}
}
function setMark(kind,key,val){
  if(kind==="style"){if(val)S.mk[key]=val;else delete S.mk[key];const [tr,r]=key.split("|"),p=r.split(".");if(typeof cloudMark==="function")cloudMark("style",tr,p.slice(0,3).join("."),+p[3],val)}
  else{const map=kind==="sym"?S.sym:kind==="tag"?S.tag:S.lnk;if(val)map[key]=val;else delete map[key];if(typeof cloudMark==="function")cloudMark(kind,"BSB",key,-1,val)}
  save();applyMarks();
}

/* notes */
function inl(a){return a.map(x=>typeof x==="string"?esc(x):x[0]==="r"?`<a class="ref" data-r="${esc(x[2])}" role="link" tabindex="0">${esc(x[1])}</a>`:x[0]==="e"?`<i>${esc(x[1])}</i>`:esc(x[1]||"")).join("")}
const nlab=n=>{if(n[1])return n[1];const r=n[2][0];return r[1]===r[3]?(r[2]===r[4]?`${r[1]}:${r[2]}`:`${r[1]}:${r[2]}–${r[4]}`):`${r[1]}:${r[2]}–${r[3]}:${r[4]}`};
function lemmaBold(items){if(!Array.isArray(items)||!Array.isArray(items[0])||items[0][0]!=="r")return inl(items);
  const rest=items.slice(1),k=rest.findIndex(x=>typeof x==="string"&&/:\s/.test(x));if(k<0||k>3)return inl(items);
  const str=rest[k],cut=str.search(/:\s/),head=[...rest.slice(0,k),str.slice(0,cut+1)],tail=[str.slice(cut+1),...rest.slice(k+1)];
  if(inl(head).replace(/<[^>]+>/g,"").length>160)return inl(items);
  return inl([items[0]])+`<b class="lem">${inl(head)}</b>`+inl(tail)}
function noteHTML(n,label){const f=n[3][0]?.[1]?.[0];if(Array.isArray(f)&&f[0]==="r")label="";return `<div class="note">${n[3].map((bl,i)=>bl[0]==="h"?`<h4>${inl(bl[1])}</h4>`:`<p>${i===0&&label?`<span class="nl">${esc(label)}</span>`:""}${lemmaBold(bl[1])}</p>`).join("")}</div>`}
const inR=(r,c,v)=>(c>r[1]||(c===r[1]&&v>=r[2]))&&(c<r[3]||(c===r[3]&&v<=r[4]));
const ovC=(r,c)=>c>=r[1]&&c<=r[3];
const KIND={t:"Theme note",p:"Profile",i:"Introduction",s:"Outline"};
async function notesView(b,c,v){
  const St=await study(b),N=St.n||[];
  const scope=S.nscope;let h=`<div class="segs"><button data-a="nscope" data-s="verse" aria-pressed="${scope==="verse"}">This verse</button><button data-a="nscope" data-s="chapter" aria-pressed="${scope==="chapter"}">Whole chapter</button></div>`;
  const notes=N.filter(n=>n[0]==="n"&&n[2].some(r=>scope==="verse"?inR(r,c,v):ovC(r,c)));
  notes.sort((x,y)=>{const a=x[2][0],bb=y[2][0];return(a[1]-bb[1])||(a[2]-bb[2])||((a[3]*1000+a[4])-(bb[3]*1000+bb[4]))});
  if(notes.length)h+=notes.map(n=>noteHTML(n,nlab(n))).join("");
  else{const cn=N.filter(n=>n[0]==="n"&&n[2].some(r=>ovC(r,c))),key=n=>{const r=n[2][0];return r[1]===c?r[2]:(r[1]<c?0:999)};
    const before=cn.filter(n=>key(n)<v).sort((a,b)=>key(b)-key(a))[0],after=cn.filter(n=>key(n)>v).sort((a,b)=>key(a)-key(b))[0];
    h+=`<div class="empty" style="padding:0 0 10px">No study note on verse ${v}.</div>`;
    const near=[before,after].filter(Boolean);if(near.length)h+=`<div class="lbl">Nearby notes</div>`+near.map(n=>noteHTML(n,nlab(n))).join("");}
  const xr=(St.x||{})[`${c}.${v}`];
  if(xr&&scope==="verse"){const items=xr.split(" ").filter(Boolean).slice(0,40).map(s=>{const [a,z]=s.split("-"),A=d36(a),Z=z?d36(z):null;return{A,Z,lab:`${ab(A.b)} ${A.c}:${A.v}${Z?(Z.c!==A.c?`–${Z.c}:${Z.v}`:`–${Z.v}`):""}`,r:`${A.b}.${A.c}.${A.v}`,r2:Z?`${Z.b}.${Z.c}.${Z.v}`:""}});
    h+=`<div class="lbl">Cross references</div><div class="xr">${items.map(x=>`<button class="chip" data-a="xprev" data-r="${x.r}" data-r2="${x.r2}">${esc(x.lab)}</button>`).join("")}</div><div id="xprev"></div>`}
  const arts=N.filter(n=>n[0]!=="n"&&n[2].some(r=>ovC(r,c)));
  if(arts.length)h+=`<div class="lbl">Articles</div>`+arts.map(n=>`<details class="art"><summary><span>${esc(n[1])}</span><small>${KIND[n[0]]||""}</small></summary>${noteHTML(n)}</details>`).join("");
  return h+`<p class="about" style="margin-top:24px">Tyndale Open Study Notes © Tyndale House Publishers, CC BY-SA 4.0.</p>`;
}
/* original-language view */
async function origView(b,c,v){
  const he=b<39,[O,L,M]=await Promise.all([orig(b),lex(he),morph()]),ws=O.o?.[c]?.[v]||[];
  if(!ws.length)return `<div class="empty">No original-language text for this verse.</div>`;
  return `<p class="tip" style="margin:0 0 12px">${he?"Hebrew":"Greek"} text, word by word${he?" (read right to left)":""}. Tap a word to study it.</p><div class="il${he?" rtl":""}">`+ws.map((w,i)=>{const pt=parseTxt(M,w[4],he);return `<button class="ic" data-a="osrc" data-j="${i}"><span class="o${he?" he":""}" lang="${he?"he":"grc"}">${esc(w[0].replace(/[,.;·:]$/,""))}</span><span class="tl">${esc(w[1])}</span><span class="g">${esc(w[2].replace(/[<>]/g,""))}</span><span class="m">${esc(w[3].replace(/[A-Z]$/,""))}</span></button>`}).join("")+`</div><p class="about">Greek and Hebrew text, glosses and grammar from STEPBible.org (Tyndale House, Cambridge), CC BY 4.0.</p>`;
}
/* word view */
async function sourcesFor(b,c,v){
  const he=b<39;const O=await orig(b),ows=O.o?.[c]?.[v]||[];
  if(SRC)return{he,list:[ows[SRC.j]].filter(Boolean),ows};
  if(!W)return{he,list:[],ows};
  let text=cur.K.BSB[c-1][v-1],idx=W.i;
  if(W.tr==="KJV"){const bw=wordList(text).map(x=>x.toLowerCase()),kw=W.text.toLowerCase();idx=bw.indexOf(kw);
    if(idx<0){const k2=kw.replace(/(eth|est|th)$/,"").replace(/^ye$/,"you").replace(/^thee|^thou$/,"you");idx=bw.findIndex(x=>x===k2||x.startsWith(k2)&&k2.length>3)}
    if(idx<0)return{he,list:[],ows,kjv:true}}
  const am=alignMap(O,c,v,text),si=am.map[idx];
  if(!si||!si.length)return{he,list:[],ows,supplied:true};
  const used=new Set();
  const list=si.map(n=>am.SR[n]).filter(Boolean).map(s=>{const sb=s[1].replace(/[A-Z]$/,""),so=strip(s[0]);let j=ows.findIndex((w,k)=>!used.has(k)&&w[3].replace(/[A-Z]$/,"")===sb&&strip(w[0])===so);if(j<0)j=ows.findIndex((w,k)=>!used.has(k)&&w[3].replace(/[A-Z]$/,"")===sb);if(j>=0){used.add(j);return ows[j]}return[s[0],"",s[2],s[1],s[3]]});
  return{he,list,ows,kjv:W.tr==="KJV"};
}
function wordHead(){if(!W)return"";const k=`${W.tr}|${S.b}.${S.c}.${W.v}.${W.i}`,cw=S.whl[k];let h="";
    h+=`<div class="whl"><span class="lbl" style="margin:0">“${esc(W.text)}”${W.tr==="KJV"?" · KJV":""}</span><div class="tools" style="margin:0">${[1,2,3,4,5].map(n=>`<button class="dot d${n}" data-a="hlw" data-c="${n}" aria-label="Highlight word: ${esc(hlLbl(n))}" title="${esc(hlLbl(n))}" aria-pressed="${cw==n}"></button>`).join("")}${cw?`<button class="chip" data-a="hlw" data-c="0">${IC.x}Unmark</button>`:""}</div></div>`;
  return h}
async function wordView(b,c,v){
  const r=await sourcesFor(b,c,v),he=r.he,[L,M,C]=await Promise.all([lex(he),morph(),conc().catch(()=>({}))]);
  let h="";
  if(W&&W.pl!=null&&txtOn("plc"))h+=await placeCard(W.pl);
  else if(W&&W.pe&&txtOn("per"))h+=await personCard(W.pe);
  if(W){const k=`${W.tr}|${b}.${c}.${W.v}.${W.i}`,cw=S.whl[k];
    h+=wordHead();
    if(r.kjv&&r.list.length)h+=`<p class="tip" style="margin:-4px 0 10px">Matched through the BSB wording of this verse.</p>`;}
  if(!r.list.length){
    h+=r.supplied?`<p class="supplied">No ${he?"Hebrew":"Greek"} word stands behind this word — the translators supplied it so the sentence reads naturally in English.</p>`:`<p class="supplied">This KJV word couldn't be matched to a single ${he?"Hebrew":"Greek"} word. See every original word in the verse under <button class="chip" data-a="tab" data-t="original">Original</button></p>`;
  }
  let first=null;
  for(const w of r.list){
    const [k,e]=lexFind(L,w[3]);const minor=PREF.has(w[3].replace(/[A-Z]$/,""))&&r.list.length>1;
    const cnt=(C[k]||C[w[3]]||C[w[3].replace(/[A-Z]$/,"")]||"").split(",").filter(Boolean).length;
    const pt=parseTxt(M,w[4],he);if(!first&&!minor)first={k,lemma:e?e[0]:w[0]};
    const def=e&&e[4]?defHTML(e[4]):"";
    h+=`<div class="src"><div class="o${he?" he":""}" lang="${he?"he":"grc"}">${esc(w[0].replace(/[,.;·:]$/,""))}</div>
     <div><span class="tl">${esc(w[1]||(e&&e[1])||"")}</span></div>
     <div class="gl">“${esc((w[2]||"").replace(/[<>]/g,"").replace(/\//g," ")||e?.[3]||"")}”</div>
     <div class="meta">${e?`Dictionary form <b lang="${he?"he":"grc"}">${esc(e[0])}</b> · ${esc(e[1]||"")} · ${esc(e[3]||"")}<br>`:""}${e?esc(posTxt(e[2]))+" · ":""}${esc(k)}${pt?`<br>${esc(pt)}`:""}${cnt?`<br>Used in ${cnt} verse${cnt===1?"":"s"}`:""}</div>
     ${def&&!minor?`<div class="def${def.length>520?" clip":""}">${def}</div>${def.length>520?`<button class="more" data-a="more">Show full entry</button>`:""}`:""}
     ${minor?"":`<div class="acts"><button class="chip" data-a="trace" data-k="${esc(k)}" data-l="${esc(e?e[0]:w[0])}" aria-pressed="${TRACE?.k===k}">${IC.trace}${TRACE?.k===k?"Tracing in chapter":"Trace in chapter"}</button><button class="chip" data-a="ssearch" data-k="${esc(k)}">${IC.search}Every verse</button></div>`}</div>`;
  }
  return h+`<p class="about">Lexicons: STEPBible.org (Abbott-Smith Greek, Brown-Driver-Briggs Hebrew), CC BY 4.0. Word links: Clear Bible alignment, CC BY 4.0.</p>`;
}

/* ---------- tracing ---------- */
async function applyTrace(){
  $$(".w.tr",readEl).forEach(x=>x.classList.remove("tr"));$(".pill")?.remove();
  if(!TRACE||!cur)return;
  const {b,c}=S,O=await orig(b);if(!TRACE||S.b!==b||S.c!==c)return;
  const base=TRACE.k.replace(/[A-Z]$/,"");let n=0;
  $$('.v[data-tr="BSB"]',readEl).forEach(vEl=>{const v=+vEl.dataset.v,am=alignMap(O,c,v,cur.K.BSB[c-1][v-1]);let hit=false;
    $$(".w",vEl).forEach(w=>{const si=am.map[+w.dataset.i];if(si&&si.some(i=>(am.SR[i]?.[1]||"").replace(/[A-Z]$/,"")===base)){w.classList.add("tr");hit=true}});if(hit)n++});
  const p=document.createElement("div");p.className="pill";p.innerHTML=`<span class="o${b<39?" he":""}">${esc(TRACE.l)}</span><span>${n?`in ${n} verse${n===1?"":"s"} here`:"not in this chapter"}${S.tr==="KJV"?" (BSB)":""}</span><button data-a="untrace" aria-label="Stop tracing">${IC.x}</button>`;document.body.append(p);
}

/* ---------- sheet (phones) ---------- */
const sheet=$("#sheet");
function openSheet(){if(!narrow())return;sheet.classList.add("open");setTimeout(tabState,0);document.body.classList.add("sheeton");readEl.style.paddingBottom=sheet.offsetHeight+"px";
  requestAnimationFrame(()=>{const t=W?$(`.v[data-v="${W.v}"][data-tr="${W.tr}"] .w[data-i="${W.i}"]`,readEl):$(`.v.on`,readEl);if(!t)return;const r=t.getBoundingClientRect(),lim=innerHeight-sheet.offsetHeight-20;if(r.bottom>lim||r.top<70)readEl.scrollBy({top:r.top-Math.max(80,lim/3),behavior:"smooth"})})}
function closeSheet(){sheet.classList.remove("open","big");document.body.classList.remove("sheeton");readEl.style.paddingBottom="";W=null;SRC=null;markSel();tabState()}
function tabState(){const m=typeof HOME!=="undefined"&&HOME?"tbhome":sheet.classList.contains("open")?(S.tab==="mine"?"tbgroup":S.tab==="lesson"?"tblessons":"tbread"):"tbread";$$(".tabbar button").forEach(b=>{if(b.dataset.a===m)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")})}
{let y0=null,dy=0;const g=$("#grab");
 g.addEventListener("pointerdown",e=>{y0=e.clientY;dy=0;sheet.style.transition="none";g.setPointerCapture(e.pointerId)});
 g.addEventListener("pointermove",e=>{if(y0==null)return;dy=e.clientY-y0;sheet.style.transform=`translateY(${Math.max(dy,sheet.classList.contains("big")?0:-120)}px)`});
 const end=()=>{if(y0==null)return;y0=null;sheet.style.transition="";sheet.style.transform="";if(dy>80){if(sheet.classList.contains("big"))sheet.classList.remove("big");else closeSheet()}else if(dy<-60)sheet.classList.add("big")};
 g.addEventListener("pointerup",end);g.addEventListener("pointercancel",end);}

/* ---------- overlays ---------- */
const ov=$("#ov"),dlg=$("#dlg");let lastFocus=null;
function openOv(html){dlg.classList.remove("wide");const wasOpen=ov.classList.contains("open"),y=wasOpen?($(".db",dlg)||{}).scrollTop||0:0;if(!wasOpen)lastFocus=document.activeElement;ov.classList.remove("drawer","tourov");dlg.innerHTML=html;ov.classList.add("open");const db=$(".db",dlg);if(db)db.scrollTop=y;
 if(!wasOpen)setTimeout(()=>{const f=narrow()?$("[data-a=closeov]",dlg)||$("button",dlg):($("input",dlg)||$("button",dlg));try{f&&f.focus({preventScroll:true})}catch(e){f&&f.focus()}if(db&&!y)db.scrollTop=0},30)}
function closeOv(){ov.classList.remove("open","drawer","tourov");dlg.innerHTML="";lastFocus?.focus?.()}
ov.addEventListener("click",e=>{if(e.target===ov)closeOv()});
function picker(bsel){
  if(bsel==null){const grid=(a,z)=>`<div class="bgrid">${B.slice(a,z).map((x,i)=>`<button data-a="pb" data-b="${a+i}" class="${a+i===S.b?"cur":""}">${esc(x[0])}</button>`).join("")}</div>`;
    openOv(`<div class="dh"><h3>Choose a book</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db"><div class="lbl">Old Testament</div>${grid(0,39)}<div class="lbl">New Testament</div>${grid(39,66)}</div>`);return}
  const n=B[bsel][5];if(n===1){closeOv();go(bsel,1);return}
  dlg.innerHTML=`<div class="dh"><h3>${esc(bn(bsel))}</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db"><button class="back" data-a="pick">${IC.back}All books</button><div class="cgrid">${Array.from({length:n},(_,i)=>`<button data-a="pc" data-b="${bsel}" data-c="${i+1}" class="${bsel===S.b&&i+1===S.c?"cur":""}">${i+1}</button>`).join("")}</div></div>`;
  $(".cgrid button.cur",dlg)?.focus()||$(".cgrid button",dlg)?.focus();
}
/* search */
let sq={q:"",tr:"BSB",sc:"all",lim:200},sT=null;
function searchOv(q){if(q!=null)sq.q=q;sq.lim=200;
  openOv(`<div class="dh">${IC.search}<input class="sin" id="sin" placeholder="Search words, or type a passage (John 3:16)" value="${esc(sq.q)}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="Search"><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db" id="sres"></div>`);
  $("#sin").addEventListener("input",e=>{sq.q=e.target.value;clearTimeout(sT);sT=setTimeout(runSearch,220)});
  $("#sin").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();const r=parseRef(sq.q);if(r&&!/^[GH]\d+$/i.test(sq.q.trim())){closeOv();go(r.b,r.c,r.v,{sheet:false})}}});
  runSearch();
}
function buildQuery(q){
  const terms=[],neg=[];let m;const re=/(-?)"([^"]+)"|(-?)(\S+)/g;
  while((m=re.exec(q))){const n=m[1]||m[3],t=(m[2]||m[4]).toLowerCase();if(!t||t==="-")continue;
    const alts=t.split("|").filter(Boolean).map(x=>{const e=x.replace(/[.*+?^${}()[\]\\]/g,"\\$&").replace(/\\\*/g,"[\\p{L}’']*").replace(/\s+/g,"\\s+");return e});
    const rx=new RegExp(`(^|[^\\p{L}])(${alts.join("|")})(?![\\p{L}])`,"iu");(n?neg:terms).push(rx)}
  return{terms,neg};
}
async function runSearch(){
  const box=$("#sres");if(!box)return;const q=sq.q.trim();
  const opts=`<div class="sopts"><div class="segs" style="margin:0"><button data-a="str" data-t="BSB" aria-pressed="${sq.tr==="BSB"}">BSB</button><button data-a="str" data-t="KJV" aria-pressed="${sq.tr==="KJV"}">KJV</button></div><div class="segs" style="margin:0"><button data-a="ssc" data-s="all" aria-pressed="${sq.sc==="all"}">All</button><button data-a="ssc" data-s="ot" aria-pressed="${sq.sc==="ot"}">OT</button><button data-a="ssc" data-s="nt" aria-pressed="${sq.sc==="nt"}">NT</button><button data-a="ssc" data-s="book" aria-pressed="${sq.sc==="book"}">${esc(ab(S.b))}</button></div><span class="cnt" id="scnt"></span></div>`;
  if(!q){box.innerHTML=opts+`<div class="tip"><p>Search the whole Bible:</p><p><code>love one another</code> verses with all these words<br><code>"born again"</code> exact phrase<br><code>grace|mercy</code> either word<br><code>believ*</code> believe, believed, believing…<br><code>faith -works</code> leave out a word<br><code>G26</code> or <code>H2617</code> every use of a Greek or Hebrew word (Strong's number)<br><code>Rom 8:28</code> go straight to a passage</p></div>`;return}
  const tok=++renderTok-0;const ref=parseRef(q),strong=q.match(/^([GH])0*(\d{1,4})([A-Za-z]?)$/i);
  let top=ref&&!strong?`<button class="go" data-a="goref" data-b="${ref.b}" data-c="${ref.c}" data-v="${ref.v}">${IC.next}Go to ${esc(refLabel(ref.b,ref.c,ref.v))}</button>`:"";
  box.innerHTML=opts+top+`<div class="empty">Searching…</div>`;
  let hits=[];const T=await bible(sq.tr);if(sq.q.trim()!==q||!$("#sres"))return;
  const inScope=b=>sq.sc==="all"||(sq.sc==="ot"?b<39:sq.sc==="nt"?b>=39:b===S.b);
  let marks=null;
  if(strong){const C=await conc(),code=strong[1].toUpperCase()+strong[2].padStart(4,"0");const keys=Object.keys(C).filter(k=>k===code||k.replace(/[A-Z]$/,"")===code);const seen=new Set();
    for(const k of keys)for(const s of C[k].split(",")){if(!s||seen.has(s))continue;seen.add(s);const r=d36(s);if(inScope(r.b))hits.push(r)}
    hits.sort((a,b)=>a.b-b.b||a.c-b.c||a.v-b.v);hits=hits.map(r=>({...r,t:T[r.b]?.[r.c-1]?.[r.v-1]||""}));
  }else{const {terms,neg}=buildQuery(q);if(!terms.length){box.innerHTML=opts+top;return}marks=terms;
    for(let b=0;b<66;b++){if(!inScope(b))continue;const bk=T[b];for(let c=0;c<bk.length;c++)for(let v=0;v<bk[c].length;v++){const t=bk[c][v];if(t&&terms.every(r=>r.test(t))&&!neg.some(r=>r.test(t)))hits.push({b,c:c+1,v:v+1,t})}}}
  const hl=t=>{let s=esc(t);if(marks)for(const r of marks){const g=new RegExp(r.source,"giu");s=s.replace(g,(m0,p1,p2)=>`${p1}<mark>${p2}</mark>`)}return s};
  box.innerHTML=opts+top+(hits.length?hits.slice(0,sq.lim).map(r=>`<button class="hit" data-a="goref" data-b="${r.b}" data-c="${r.c}" data-v="${r.v}"><b>${esc(refLabel(r.b,r.c,r.v))}</b>${hl(r.t)}</button>`).join("")+(hits.length>sq.lim?`<button class="chip" style="margin-top:12px" data-a="smore">Show more</button>`:""):(top?"":`<div class="empty">No verses found — try fewer words or a * ending.</div>`));
  $("#scnt").textContent=hits.length?`${hits.length.toLocaleString()} verse${hits.length===1?"":"s"}`:"";
}
/* settings */
/* v3.15 · colors with meanings: S.hln holds the reader's own name for each of the five colors */
const HLBASE=["Yellow","Green","Blue","Pink","Orange"];
const hlNm=n=>String((S.hln||[])[n-1]||"").trim();
const hlLbl=n=>hlNm(n)||HLBASE[n-1]||"Color";
const hlNamed=()=>[1,2,3,4,5].some(n=>hlNm(n));
const HLSETS=[["Promises & commands",["Promises","Commands","About God","Pray this","Questions"]],["Inductive study",["Who God is","Promises","Commands","Warnings","Key words"]],["Simple",["Love this","Important","Pray this","Question","Come back to"]]];
const IC_PEN='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-1 11-11-3-3L5 16z"/></svg>';
function hlPills(act,cur){return [1,2,3,4,5].map(n=>`<button class="hlp" data-a="${act}" data-c="${n}" aria-pressed="${cur==n}"><i class="d${n}"></i>${esc(hlLbl(n))}</button>`).join("")+(cur?`<button class="hlp hlpx" data-a="${act}" data-c="0" aria-label="Remove highlight">${IC.x}</button>`:"")+`<button class="hlp hlpe" data-a="hlnames" aria-label="Rename your colors" title="Rename your colors">${IC_PEN}</button>`}
function hlNamesOv(back){
  const nm=S.hln||[];
  openOv(`<div class="dh">${back?`<button class="ib" data-a="${back}" aria-label="Back">‹</button>`:""}<h3>Name your colors</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db">
   <p class="tip" style="margin-top:0">Give each color a meaning, like promises or commands. You’ll see the names when you mark a verse, and you can find every verse by meaning in <b>Your highlights</b>.</p>
   <div class="hlnl">${[1,2,3,4,5].map(n=>`<label class="hlnr"><i class="d${n}"></i><input class="field" data-hln="${n}" maxlength="24" placeholder="${HLBASE[n-1]}" value="${esc(nm[n-1]||"")}" aria-label="Name for ${HLBASE[n-1]}"></label>`).join("")}</div>
   <div class="lbl" style="margin-top:18px">Or start from a set</div>
   <div class="hlsets">${HLSETS.map(([t,xs],i)=>`<button class="hlset" data-a="hlset" data-i="${i}"><b>${esc(t)}</b><small>${xs.map((x,j)=>`<i class="d${j+1}"></i>${esc(x)}`).join(" ")}</small></button>`).join("")}</div>
   <div class="frow" style="margin-top:16px"><button class="btn" data-a="closeov">Done</button>${hlNamed()?`<button class="linkb" data-a="hlset" data-i="-1">Clear the names</button>`:""}</div></div>`);
  $$("[data-hln]").forEach(el=>el.addEventListener("input",()=>{const n=+el.dataset.hln,x=(S.hln||["","","","",""]).slice(0,5);while(x.length<5)x.push("");x[n-1]=el.value.slice(0,24);S.hln=x;save();hlNamesSync();panel()}));
}
let hlnT=0;function hlNamesSync(){clearTimeout(hlnT);hlnT=setTimeout(()=>{if(typeof profSave==="function")profSave({hl_names:S.hln||[]},true)},900)}
function hlAll(){return Object.entries(S.hl).map(([k,c])=>{const [b,ch,v]=k.split(".").map(Number);return{k,b,c:ch,v,col:c,type:"v"}}).concat(Object.entries(S.whl).map(([k,c])=>{const [tr,r]=k.split("|"),[b,ch,v,i]=r.split(".").map(Number);return{k,b,c:ch,v,i,tr,col:c,type:"w"}})).sort((a,b)=>a.b-b.b||a.c-b.c||a.v-b.v)}
function menuOv(){
  const hl=hlAll();HLV.on=false;
  openOv(`<div class="dh"><h3>Settings</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db"> ${typeof acctCardHTML==="function"&&typeof CLOUD_ON!=="undefined"&&CLOUD_ON?`<div class="lbl" style="margin-top:0">Account</div>${acctCardHTML()}${typeof accountSaveHTML==="function"?accountSaveHTML():""}<div style="height:10px"></div>`:""}
   <div class="set"><span>Text size</span><div class="segs" style="margin:0"><button data-a="fs" data-d="-1" aria-label="Smaller text">A−</button><button aria-pressed="true" style="min-width:44px">${S.fs}</button><button data-a="fs" data-d="1" aria-label="Larger text">A+</button></div></div>
   <div class="lbl" style="margin-top:16px">Scripture font</div><div class="fopts" role="group" aria-label="Scripture font">${Object.entries(RFONTS).map(([k,f])=>{loadRFont(k);return`<button class="fopt" data-a="rfont" data-f="${k}" aria-pressed="${(S.rfont||"friendly")===k}"><b>${f[0]}</b><span style="font-family:${f[1].replace(/"/g,"&quot;")}">For God so loved the world</span></button>`}).join("")}</div>
   <p class="tip" style="margin:4px 0 14px">Changes only the Bible text. <b>Easy to read</b> uses Atkinson Hyperlegible, a font designed for people with low vision.</p>
   <div class="set"><span>Verses</span><div class="segs" style="margin:0"><button data-a="lines" data-l="0" aria-pressed="${!S.lines}">Paragraph</button><button data-a="lines" data-l="1" aria-pressed="${S.lines}">One per line</button></div></div>
   <div class="set"><span>Appearance</span><div class="segs" style="margin:0">${["auto","light","dark"].map(t=>`<button data-a="theme" data-t="${t}" aria-pressed="${S.theme===t}">${t[0].toUpperCase()+t.slice(1)}</button>`).join("")}</div></div>
   <div class="set"><span>Page</span><div class="segs" style="margin:0">${[["paper","Paper"],["white","White"]].map(([k,t])=>`<button data-a="page" data-t="${k}" aria-pressed="${(S.page==="white"?"white":"paper")===k}">${t}</button>`).join("")}</div></div>${S.theme==="dark"?`<p class="tip" style="margin:-4px 0 6px">Paper and White apply in Light mode.</p>`:""}
   ${typeof audSettingsHTML==="function"?audSettingsHTML():""}
   <div class="set"><span>How to use Fellowscript</span><span style="display:flex;gap:6px"><button class="chip" data-a="help">Help &amp; tour</button><a class="chip" href="privacy.html" target="_blank" rel="noopener">Privacy</a></span></div>${(typeof CLOUD_ON!=="undefined"&&CLOUD_ON)||(typeof CFG!=="undefined"&&CFG.feedbackEmail)?`<div class="set"><span>Help improve Fellowscript</span><button class="chip" data-a="feedback">Send feedback</button></div>`:""}
   <div class="set"><span>Bible study group</span><button class="chip" data-a="groupov">${typeof GID!=="undefined"&&GID?esc(groupName()):"Start or join"}</button></div>
   <div class="lbl" style="margin-top:24px">My study</div>
   <button class="hlsum" data-a="mystudy" data-f="all"><span class="myico" aria-hidden="true">✎</span><span class="hlst"><b>Everything you’ve written and marked</b><small>Notes, questions, marks, highlights and answers</small></span><span class="chip">Open</span></button>
   <div class="lbl" style="margin-top:24px">Your highlights</div>
   <div class="set"><span>Color meanings${hlNamed()?`<small style="display:block;color:var(--mute);font-weight:500">${[1,2,3,4,5].filter(hlNm).map(n=>esc(hlNm(n))).join(" · ")}</small>`:""}</span><button class="chip" data-a="hlnames" data-back="menu">${hlNamed()?"Edit":"Name colors"}</button></div>
   ${hl.length?`<button class="hlsum" data-a="hlov"><span class="hlsw">${[1,2,3,4,5].filter(c=>hl.some(x=>x.col==c)).map(c=>`<i class="d${c}"></i>`).join("")}</span><span class="hlst"><b>${hl.length} highlight${hl.length===1?"":"s"}</b><small>in ${new Set(hl.map(x=>x.b)).size} book${new Set(hl.map(x=>x.b)).size===1?"":"s"}</small></span><span class="chip">Open</span></button>`:`<p class="tip">Tap a verse number or a word, then pick a color. Your highlights stay on this device.</p>`}
   <div class="about"><b>Fellowscript</b> · version 3.15.1 (Dec 17) — Scripture, studied together. “They devoted themselves to the apostles’ teaching and to the fellowship” (Acts 2:42). Free and open source.<br><br><b>Sources</b><br>Berean Standard Bible (public domain) · King James Version (public domain) · Tyndale Open Study Notes, © Tyndale House Publishers, CC BY-SA 4.0 · Greek and Hebrew text, lexicons and grammar: STEPBible.org, CC BY 4.0 · English–Greek/Hebrew word links: Clear Bible, CC BY 4.0 · Places: <a href="https://keyportbiblechurch.github.io/Every-Place-/" target="_blank" rel="noopener">Every Place</a>, with locations from OpenBible.info Bible Geocoding Data (CC BY 4.0), and map tiles © OpenStreetMap contributors · People: Theographic Bible Metadata by Robert Rouse (viz.bible), CC BY-SA 4.0, with descriptions from Easton's Bible Dictionary (1897, public domain).<br><br>Keyboard: ← → chapters · / search · Esc close</div></div>`);
}
/* highlights: their own screen, grouped by book, filter by color */
const HLV={on:false,col:0,open:new Set()};
function hlOv(){
  HLV.on=true;
  const all=hlAll(),list=HLV.col?all.filter(x=>x.col==HLV.col):all,by=new Map();
  for(const x of list){if(!by.has(x.b))by.set(x.b,[]);by.get(x.b).push(x)}
  if(by.size===1)HLV.open.add([...by.keys()][0]);
  const cnt=c=>all.filter(x=>x.col==c).length;
  const row=x=>`<div class="hrow"><span class="sw d${x.col}"></span><button class="t" data-a="goref" data-b="${x.b}" data-c="${x.c}" data-v="${x.v}"><small>${esc(refLabel(x.b,x.c,x.v))}${x.type==="w"?" · word":""}</small><span data-hx="${esc(x.k)}">…</span></button><button class="ib" data-a="rmhl" data-k="${esc(x.k)}" data-type="${x.type}" aria-label="Remove highlight at ${esc(refLabel(x.b,x.c,x.v))}">${IC.x}</button></div>`;
  openOv(`<div class="dh"><button class="ib" data-a="menu" aria-label="Back to settings">‹</button><h3>Your highlights</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db">
   <button class="linkb hlnmlink" data-a="hlnames" data-back="hlov">${IC_PEN}${hlNamed()?"Rename your colors":"Give your colors meanings"}</button>
   ${all.length?`<div class="hlf" role="group" aria-label="Show color"><button data-a="hlcol" data-c="0" aria-pressed="${!HLV.col}">All <b>${all.length}</b></button>${[1,2,3,4,5].filter(cnt).map(c=>`<button data-a="hlcol" data-c="${c}" aria-pressed="${HLV.col==c}" aria-label="${esc(hlLbl(c))}, ${cnt(c)}"><i class="d${c}"></i>${hlNm(c)?`<span>${esc(hlNm(c))}</span>`:""}<b>${cnt(c)}</b></button>`).join("")}</div>
   ${HLV.col&&hlNm(HLV.col)?`<p class="hlmean"><i class="d${HLV.col}"></i>${cnt(HLV.col)} verse${cnt(HLV.col)===1?"":"s"} you marked as <b>${esc(hlNm(HLV.col))}</b></p>`:""}
   ${by.size>1?`<div class="hlbar"><span>${by.size} books</span><button class="lnk" data-a="hlexp" data-o="${HLV.open.size?0:1}">${HLV.open.size?"Collapse all":"Expand all"}</button></div>`:""}
   ${[...by].map(([b,xs])=>{const op=HLV.open.has(b);return`<section class="hlbk${op?" on":""}"><button class="hlbh" data-a="hlbk" data-b="${b}" aria-expanded="${op}"><span class="car">›</span><b>${esc(bookName(b))}</b><span class="hlsw">${[...new Set(xs.map(x=>x.col))].sort().map(c=>`<i class="d${c}"></i>`).join("")}</span><span class="n">${xs.length}</span></button>${op?`<div class="hlbb">${xs.map(row).join("")}<button class="lnk hlrmb" data-a="hlrmbk" data-b="${b}">Remove ${HLV.col?"these":"all"} ${xs.length} in ${esc(bookName(b))}</button></div>`:""}</section>`}).join("")}
   <button class="chip" style="margin-top:18px" data-a="clearhl">Remove all highlights</button>`:`<p class="tip">No highlights yet. Tap a verse number or a word, then pick a color.</p>`}</div>`);
  (async()=>{for(const x of list){if(!HLV.open.has(x.b))continue;const el=$(`[data-hx="${CSS.escape(x.k)}"]`,dlg);if(!el)continue;try{const K=await book(x.b),t=(x.type==="w"?K[x.tr]:K.BSB)[x.c-1][x.v-1];el.textContent=x.type==="w"?wordList(t)[x.i]:(t.length>110?t.slice(0,110)+"…":t)}catch(e){}}})();
}
function applyLook(){document.documentElement.dataset.page=S.page==="white"?"white":"paper";const L=LAY(),bc=document.body.classList;if(typeof applySideW==="function")applySideW();if(typeof applyRFont==="function")applyRFont();bc.toggle("noside",!L.side);bc.toggle("nocur",!txtOn("cur"));bc.toggle("nonm",!txtOn("nm"));bc.toggle("nohere",!L.here);$$("[data-a=side]").forEach(x=>x.setAttribute("aria-pressed",!!L.side));document.documentElement.style.setProperty("--fs",S.fs+"px");if(S.theme==="auto")document.documentElement.removeAttribute("data-theme");else document.documentElement.dataset.theme=S.theme}


/* ---------- v2.0: home, resizing, window menu ---------- */
let HOME=false;
function showHome(on){if(on&&typeof ATLAS!=="undefined"&&ATLAS)atlasClose();HOME=!!on;document.body.classList.toggle("homeon",HOME);const h=$("#homev");if(h){h.hidden=!HOME;if(HOME){h.innerHTML=HOMEHTML=typeof homeView==="function"?homeView():`<div class="hwrap"><div class="hcard"><h3>Welcome to Fellowscript</h3><p>Read, study and talk about the Bible with your group.</p><button class="hbtn p" data-a="readv">Start reading</button></div></div>`;h.scrollTop=0}}
 $$(".rail [data-nav]").forEach(b=>b.classList.toggle("on",b.dataset.nav==="atlas"?!!(typeof ATLAS!=="undefined"&&ATLAS):(b.dataset.nav==="home")===HOME&&!(typeof ATLAS!=="undefined"&&ATLAS)));if(HOME&&narrow())closeSheet();tabState();if(typeof renderLessonBar==="function")renderLessonBar()}
let HOMEHTML="";function homeRefresh(){if(!HOME||typeof homeView!=="function")return;const h=$("#homev"),x=homeView();if(x===HOMEHTML)return;if(h.contains(document.activeElement)&&document.activeElement.matches("input,textarea"))return;HOMEHTML=x;const y=h.scrollTop;h.innerHTML=x;h.scrollTop=y}
function sideLimits(){const m=$(".main").getBoundingClientRect();return[300,Math.max(320,Math.min(760,m.width-440))]}
function applySideW(){const L=LAY(),w=L.sideW;if(w&&!narrow()){const[a,b]=sideLimits();document.body.style.setProperty("--sidew",Math.max(a,Math.min(b,w))+"px")}else document.body.style.removeProperty("--sidew")}
let RTIP=null;
function rtip(x,y,t){if(!RTIP){RTIP=document.createElement("div");RTIP.className="rtip";document.body.append(RTIP)}RTIP.textContent=t;RTIP.style.left=x+"px";RTIP.style.top=y+"px";RTIP.hidden=false}
function rtipOff(){if(RTIP)RTIP.hidden=true}
function rsSave(){if(TEACH&&!OWNVIEW)return;save();if(typeof cloudMoved==="function")cloudMoved(true)}
(function(){const g=$("#vgrip");if(!g)return;
 const set=(w,show)=>{const[a,b]=sideLimits();w=Math.round(Math.max(a,Math.min(b,w)));document.body.style.setProperty("--sidew",w+"px");if(show){const r=g.getBoundingClientRect(),rd=readEl.getBoundingClientRect();rtip(r.left-12-150,r.top+r.height*.8,`Bible ${Math.round(rd.width)} px · Panel ${w} px`)}return w};
 g.addEventListener("pointerdown",e=>{if(narrow())return;e.preventDefault();g.setPointerCapture(e.pointerId);g.classList.add("drag");document.body.classList.add("resizing");const m=$(".main").getBoundingClientRect();let w=0;
  const mv=ev=>{w=set(m.right-ev.clientX-24,true);if(RTIP){RTIP.style.left=(ev.clientX-RTIP.offsetWidth-16)+"px";RTIP.style.top=(ev.clientY-14)+"px"}};
  const up=()=>{g.removeEventListener("pointermove",mv);g.removeEventListener("pointerup",up);g.removeEventListener("pointercancel",up);g.classList.remove("drag");document.body.classList.remove("resizing");rtipOff();if(w){S.lay.sideW=w;rsSave()}};
  g.addEventListener("pointermove",mv);g.addEventListener("pointerup",up);g.addEventListener("pointercancel",up)});
 g.addEventListener("dblclick",()=>{delete S.lay.sideW;applySideW();rsSave();toast("Panel width reset")});
 g.addEventListener("keydown",e=>{if(e.key!=="ArrowLeft"&&e.key!=="ArrowRight")return;e.preventDefault();const cur=$(".sidecol").getBoundingClientRect().width;S.lay.sideW=set(cur+(e.key==="ArrowLeft"?24:-24));rsSave()});
})();
function addGrips(){if(narrow())return;const L=LAY(),wh=L.wh||{};
 $$(".sidecol .hgrip").forEach(x=>x.remove());
 const wins=[...$$("#callslot .callw.dock"),...$$("#side > .win[data-w]")];
 for(const el of wins){const id=el.id==="callw"?"call":el.dataset.w;if(!id||el.classList.contains("wcl")||el.classList.contains("min"))continue;
  if(wh[id]){el.style.height=wh[id]+"px";el.classList.add("sized")}else{el.style.height="";el.classList.remove("sized")}
  const g=document.createElement("div");g.className="hgrip";g.setAttribute("role","separator");g.setAttribute("aria-orientation","horizontal");g.tabIndex=0;g.dataset.w=id;g.setAttribute("aria-label",`Drag to resize ${id==="call"?"the video call":(WINS[id]||["this window"])[0]}`);g.innerHTML="<i></i>";el.after(g)}}
document.addEventListener("pointerdown",e=>{const g=e.target.closest&&e.target.closest(".hgrip");if(!g)return;e.preventDefault();const id=g.dataset.w,el=g.previousElementSibling;if(!el)return;
 const y0=e.clientY,h0=el.getBoundingClientRect().height;let h=0;g.setPointerCapture(e.pointerId);g.classList.add("drag");document.body.classList.add("resizing","rows");
 const mv=ev=>{h=Math.round(Math.max(id==="call"?160:120,Math.min(window.innerHeight-120,h0+ev.clientY-y0)));el.style.height=h+"px";el.classList.add("sized");rtip(ev.clientX+16,ev.clientY-14,`${id==="call"?"Video":(WINS[id]||["Window"])[0]} · ${h} px tall`)};
 const up=()=>{g.removeEventListener("pointermove",mv);g.removeEventListener("pointerup",up);g.removeEventListener("pointercancel",up);g.classList.remove("drag");document.body.classList.remove("resizing","rows");rtipOff();if(h){(S.lay.wh||(S.lay.wh={}))[id]=h;rsSave()}};
 g.addEventListener("pointermove",mv);g.addEventListener("pointerup",up);g.addEventListener("pointercancel",up)});
document.addEventListener("dblclick",e=>{const g=e.target.closest&&e.target.closest(".hgrip");if(!g)return;if(S.lay.wh)delete S.lay.wh[g.dataset.w];addGrips();rsSave()});
document.addEventListener("keydown",e=>{const g=e.target.closest&&e.target.closest(".hgrip");if(!g||(e.key!=="ArrowUp"&&e.key!=="ArrowDown"))return;e.preventDefault();const el=g.previousElementSibling,h=Math.max(120,Math.round(el.getBoundingClientRect().height+(e.key==="ArrowDown"?24:-24)));(S.lay.wh||(S.lay.wh={}))[g.dataset.w]=h;addGrips();rsSave();setTimeout(()=>$(`.hgrip[data-w="${g.dataset.w}"]`)?.focus(),0)});
const WMI={up:'<path d="M12 19V5M6 11l6-6 6 6"/>',down:'<path d="M12 5v14M6 13l6 6 6-6"/>',col:'<path d="M5 12h14"/>',exp:'<path d="M12 5v14M5 12h14"/>',reset:'<path d="M4 12a8 8 0 108-8H8M8 4L4 8l4 4"/>',off:'<path d="M6 6l12 12M18 6L6 18"/>'};
function wmenu(t,id){$(".wmenu")?.remove();const L=S.lay,o=L.order.filter(x=>winOn(x)||x==="study"),i=o.indexOf(id),sized=!!(L.wh&&L.wh[id]);
 const m=document.createElement("div");m.className="wmenu";m.setAttribute("role","menu");
 const it=(a,ic,t2,dis)=>`<button role="menuitem" data-a="${a}" data-w="${id}"${dis?" disabled":""}><svg viewBox="0 0 24 24">${WMI[ic]}</svg>${t2}</button>`;
 m.innerHTML=it("wmove-1","up","Move up",i<=0)+it("wmove1","down","Move down",i<0||i>=o.length-1)+it("wcol",S.wcol[id]?"exp":"col",S.wcol[id]?"Expand":"Collapse to a bar")+it("wreset","reset","Reset size",!sized)+"<hr>"+it("woff","off","Close this window");
 document.body.append(m);const r=t.getBoundingClientRect();m.style.top=Math.min(r.bottom+6,innerHeight-m.offsetHeight-10)+"px";m.style.left=Math.max(10,r.right-m.offsetWidth)+"px";m.querySelector("button:not([disabled])")?.focus()}
document.addEventListener("pointerdown",e=>{const m=$(".wmenu");if(m&&!m.contains(e.target)&&!(e.target.closest&&e.target.closest("[data-a=wmenu]")))m.remove()},true);
document.addEventListener("keydown",e=>{if(e.key==="Escape")$(".wmenu")?.remove()});


/* ---------- Scripture fonts ---------- */
const RFONTS={friendly:["Friendly","\"Plus Jakarta Sans\",Inter,system-ui,sans-serif","",1,1.75],
 classic:["Classic","Newsreader,\"Iowan Old Style\",Georgia,serif","Newsreader:ital,opsz,wght@0,6..72,400;1,6..72,400",1.04,1.75],
 book:["Book","Literata,Georgia,serif","Literata:ital,opsz,wght@0,7..72,400;1,7..72,400",0.98,1.8],
 traditional:["Traditional","\"EB Garamond\",Garamond,Georgia,serif","EB+Garamond:ital,wght@0,400;1,400",1.1,1.7],
 easy:["Easy to read","\"Atkinson Hyperlegible\",Verdana,sans-serif","Atkinson+Hyperlegible:ital,wght@0,400;1,400",1,1.85]};
const RFLOADED={};
function loadRFont(k){const f=RFONTS[k];if(!f||!f[2]||RFLOADED[k])return;RFLOADED[k]=1;const l=document.createElement("link");l.rel="stylesheet";l.href=`https://fonts.googleapis.com/css2?family=${f[2]}&display=swap`;document.head.append(l)}
function applyRFont(){const k=RFONTS[S.rfont]?S.rfont:"friendly",f=RFONTS[k],r=document.documentElement.style;loadRFont(k);r.setProperty("--scr",f[1]);r.setProperty("--scrk",f[3]);r.setProperty("--scrlh",f[4]);document.documentElement.dataset.rfont=k}


/* ---------- several verses at once: select, highlight, note, share ---------- */
let MSEL=null,NRANGE=null,LPRESS=null,LPRESSED=false;
const rangeLabel=(b,c,v1,v2)=>v2&&v2>v1?`${refLabel(b,c,v1)}–${v2}`:refLabel(b,c,v1);
function runsLabel(b,c,vs){const r=[];let a=vs[0],p=vs[0];for(const v of vs.slice(1).concat([null])){if(v===p+1){p=v;continue}r.push(a===p?`${a}`:`${a}–${p}`);a=p=v}return `${bookName(b)} ${c}:${r.join(", ")}`}
const bookName=b=>refLabel(b,1,1).replace(/\s1:1$/,"");
const nrangeOn=(b,c,v)=>!!(NRANGE&&NRANGE.b===b&&NRANGE.c===c&&v>=NRANGE.v1&&v<=NRANGE.v2&&NRANGE.v2>NRANGE.v1);
const nrangeBar=(b,c,v)=>nrangeOn(b,c,v)?`<div class="nrange"><span>Note on <b>${esc(rangeLabel(b,c,NRANGE.v1,NRANGE.v2))}</b></span><button data-a="nrangex">Just verse ${v}</button></div>`:"";
const mselList=()=>MSEL?[...MSEL.vs].sort((a,b)=>a-b):[];
function mselRender(){
  const on=!!(MSEL&&MSEL.b===S.b&&MSEL.c===S.c&&MSEL.vs.size);
  if(!on&&MSEL&&(MSEL.b!==S.b||MSEL.c!==S.c))MSEL=null;
  document.body.classList.toggle("mselon",on);
  if(typeof readEl!=="undefined")$$(".v",readEl).forEach(el=>el.classList.toggle("msel",on&&MSEL.vs.has(+el.dataset.v)));
  let bar=$("#mselbar");
  if(!on){if(bar)bar.hidden=true;return}
  if(!bar){bar=document.createElement("div");bar.id="mselbar";bar.className="mselbar";bar.setAttribute("role","toolbar");bar.setAttribute("aria-label","Selected verses");document.body.append(bar)}
  const vs=mselList();bar.hidden=false;
  bar.innerHTML=`<div class="msh"><b>${vs.length} verse${vs.length===1?"":"s"}</b><span>${esc(runsLabel(S.b,S.c,vs))}</span><button class="ib" data-a="mselx" aria-label="Clear selection">${IC.x}</button></div>
   <div class="msa"><span class="msdots" role="group" aria-label="Highlight all">${[1,2,3,4,5].map(c=>`<button class="dot d${c}" data-a="hlm" data-c="${c}" aria-label="Highlight: ${esc(hlLbl(c))}" title="${esc(hlLbl(c))}"></button>`).join("")}<button class="dot d0" data-a="hlm" data-c="0" aria-label="Remove highlights">${IC.x}</button></span>
   <span class="msb"><button data-a="mselnote">${IC.note||""}Note</button><button data-a="mselshare">${IC.share}Share</button><button data-a="mselcopy">${IC.copy}Copy</button></span></div>
   <p class="mshint">${narrow()?"Tap more verse numbers to add or remove.":"Click verse numbers to add or remove. Shift-click selects a range."}</p>`;
}
function mselToggle(v){if(!MSEL||MSEL.b!==S.b||MSEL.c!==S.c)MSEL={b:S.b,c:S.c,vs:new Set()};if(MSEL.vs.has(v))MSEL.vs.delete(v);else MSEL.vs.add(v);if(!MSEL.vs.size)MSEL=null;mselRender()}
function mselRange(a,b){if(!MSEL||MSEL.b!==S.b||MSEL.c!==S.c)MSEL={b:S.b,c:S.c,vs:new Set()};for(let v=Math.min(a,b);v<=Math.max(a,b);v++)MSEL.vs.add(v);mselRender()}
function verseTx(v){const isX=(S.tr==="X"||S.tr==="BX")&&cur.X&&cur.X[v-1]!=null&&S.tr==="X";return isX?cur.X[v-1]:S.tr==="KJV"?cur.K.KJV[S.c-1][v-1]:cur.K.BSB[S.c-1][v-1]}
const trName=()=>S.tr==="X"&&S.xt?xShort(S.xt):S.tr==="KJV"?"KJV":"BSB";
function versesText(vs){const one=vs.length===1;return (one?verseTx(vs[0]):vs.map(v=>`${v} ${verseTx(v)}`).join(" "))+` (${runsLabel(S.b,S.c,vs)} ${trName()})`}
const verseLink=(b,c,v)=>`${location.origin}${location.pathname.replace(/index\.html$/,"")}#${CODES[b].toLowerCase()}.${c}.${v}`;
async function shareVerses(vs){
  const text=versesText(vs),url=verseLink(S.b,S.c,vs[0]),title=runsLabel(S.b,S.c,vs);
  if(navigator.share){try{await navigator.share({title,text,url});return}catch(e){if(e&&e.name==="AbortError")return}}
  copy(`${text}\n${url}`,"Copied. Paste it into a text, email or post.");
}
document.addEventListener("pointerdown",e=>{const vn=e.target.closest&&e.target.closest(".vn");if(!vn||e.pointerType==="mouse")return;LPRESSED=false;clearTimeout(LPRESS);const v=+vn.closest(".v").dataset.v;
 LPRESS=setTimeout(()=>{LPRESSED=true;S.v=S.v||v;if(MSEL&&MSEL.vs.has(v))return;mselToggle(v);if(navigator.vibrate)try{navigator.vibrate(12)}catch(_){};closeSheet()},450)});
["pointerup","pointercancel","pointermove"].forEach(ev=>document.addEventListener(ev,e=>{if(ev==="pointermove"&&!(e.movementX*e.movementX+e.movementY*e.movementY>36))return;clearTimeout(LPRESS)}));


/* ---------- place names, from Every Place ---------- */
const EP_URL=((window.MIMETES_CONFIG||{}).everyPlaceUrl||"https://keyportbiblechurch.github.io/Every-Place-/").replace(/\/?$/,"/");
let EPD=null,EPIDX=null,EPOFF=false;
function epData(){if(EPD)return EPD;EPD=fetch(EP_URL+"data.json").then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).then(d=>{const idx={};d.places.forEach((p,i)=>(p[9]||[]).forEach(r=>{(idx[r]||(idx[r]=[])).push(i)}));EPIDX=idx;return d}).catch(e=>{EPD=null;EPOFF=true;throw e});return EPD}
const epNorm=w=>String(w).toLowerCase().replace(/[’']s$/,"").replace(/[^a-zÀ-ɏ]/g,"");
/* a name as one key, so "Beth-el", "Beth–el" (KJV) and "Bethel" all match */
const epKey=n=>String(n).split(/[\s\-–—]+/).map(epNorm).join("");
function epSpans(nw,t){const out=[];if(!t)return out;for(let j=0;j<nw.length;j++){let acc="";for(let k=j;k<nw.length&&k<j+6;k++){if(!nw[k])break;acc+=nw[k];if(acc===t){out.push([j,k+1]);break}if(!t.startsWith(acc))break}}return out}
/* other spellings found in the BSB and KJV text (Zidon, Tyrus, Xerxes, Elisabeth…) */
let PRD=null;function prData(){if(!PRD)PRD=fetch("people-refs.json").then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).catch(e=>{PRD=null;throw e});return PRD}
/* Link every name in one verse. Longest names first, so "Mary Magdalene" wins over "Mary".
   A bare name that could mean two different people in the verse is left unlinked rather than guessed. */
const EPSKIP=new Set(["east","west","north","south","jews","jew"]);
const EPCOMMON=new Set(["on","so","put","sin","iron","straight","beautiful","hen","will","mark","lot","hope"]);
function epMarkAll(ws,nw,ents,cls,key,ambig,occ){
  const tg=[],own={},held=new Set();
  /* fixed people for particular occurrences of a name, e.g. the three men named James in Acts 1:13 */
  if(occ)for(const t in occ){let n=0;for(const [a,b] of epSpans(nw,t)){n++;const v=occ[t][String(n)];if(v===undefined)continue;
    for(let q=a;q<b;q++){held.add(q);if(v){ws[q].classList.add(cls);ws[q].dataset[key]=v}}}}
  for(const e of ents){for(const n of e.names){const t=epKey(n);if(!t||EPSKIP.has(t))continue;tg.push([t,0,e.val,n.split(/[\s\-–—]+/).length])}
    for(const a of e.alts||[])if(!EPSKIP.has(a))tg.push([a,1,e.val,1])}
  for(const [t,,v] of tg)(own[t]=own[t]||new Set).add(v);
  tg.sort((x,y)=>y[3]-x[3]||y[0].length-x[0].length);
  for(const [t,isAlt,val] of tg){if(ambig&&own[t].size>1)continue;
    for(const [a,b] of epSpans(nw,t)){
      const one=b-a===1,w0=ws[a].textContent;
      if((isAlt||one)&&!/^\p{Lu}/u.test(w0))continue;
      if(one&&EPCOMMON.has(t)){let before="";if(a>0){const r=document.createRange();r.setStartAfter(ws[a-1]);r.setEndBefore(ws[a]);before=r.toString()}if(a===0||/[.?!;:"“‘(]\s*$/.test(before))continue}
      let free=true;for(let q=a;q<b;q++)if(held.has(q)||ws[q].dataset.pl!=null||ws[q].dataset.pe)free=false;if(!free)continue;
      for(let q=a;q<b;q++){ws[q].classList.add(cls);ws[q].dataset[key]=val}}}
}
async function applyPlaces(){
  if(!txtOn("plc")||EPOFF||typeof readEl==="undefined"||!cur)return;
  let d;try{d=await epData()}catch(e){return}
  let alt={};try{alt=((await prData()).alt||{}).l||{}}catch(e){}
  const code=(d.books[S.b]||[])[0];if(!code)return;
  for(const vEl of $$('.v[data-tr="BSB"],.v[data-tr="KJV"]',readEl)){
    if(vEl.dataset.plc)continue;vEl.dataset.plc="1";
    const list=EPIDX[`${code}.${S.c}.${vEl.dataset.v}`];if(!list)continue;
    const ws=$$(".w",vEl),nw=ws.map(w=>epNorm(w.textContent));
    epMarkAll(ws,nw,list.map(i=>{const p=d.places[i];return{val:i,names:[p[2],...(p[10]||[])],alts:alt[p[1]]}}),"plc","pl",false);
  }
}
function epMap(lat,lon){
  const z=7,n=2**z,x=(lon+180)/360*n*256,lr=lat*Math.PI/180,y=(1-Math.log(Math.tan(lr)+1/Math.cos(lr))/Math.PI)/2*n*256;
  const W=320,H=150,L=x-W/2,T=y-H/2;let h="";
  for(let tx=Math.floor(L/256);tx<=Math.floor((L+W)/256);tx++)for(let ty=Math.floor(T/256);ty<=Math.floor((T+H)/256);ty++)
    h+=`<img src="https://tile.openstreetmap.org/${z}/${((tx%n)+n)%n}/${ty}.png" alt="" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" style="left:${Math.round(tx*256-L)}px;top:${Math.round(ty*256-T)}px">`;
  return `<div class="plmap" aria-hidden="true">${h}<i class="pldot"></i></div>`;
}
async function placeCard(i){
  let d;try{d=await epData()}catch(e){return""}
  const p=d.places[i];if(!p)return"";
  const sure=p[5]>=900?"":p[5]>=300?" · location likely":" · location uncertain";
  const mod=String(p[8]||"").replace(/\s+\d+$/,"").trim();
  const today=!mod||mod===p[2]?"":/^[a-z]/.test(mod)?`${esc(mod.charAt(0).toUpperCase()+mod.slice(1))} · `:`Today: ${esc(mod)} · `;
  return `<div class="plcard"><div class="plb"><div class="pllbl">Place</div><h3>${esc(p[2])}</h3><p class="plsub">${today}${esc(p[6]||"place")}${sure} · ${p[9].length} verse${p[9].length===1?"":"s"}</p>
   ${epMap(p[4],p[3])}
   <p class="plcred">Map © OpenStreetMap contributors · Location: OpenBible.info</p>
   <button class="btn plgo" data-a="epopen" data-s="${esc(p[1])}">Show on map <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/></svg></button></div></div>`;
}



/* ---------- Atlas: Every Place inside Fellowscript ---------- */
let ATLAS=false,ATLAS_TAB="ch",ATLAS_H="";
const EP_ORIGIN=(()=>{try{return new URL(EP_URL).origin}catch(e){return""}})();
const ATABS=[["ch","This chapter"],["places","Places & people"],["journeys","Journeys"],["spread","Gospel spread"]];
const EPD_CODE={};async function epCode(b){try{const d=await epData();return EPD_CODE[b]=((d.books[b]||[])[0]||"")}catch(e){return""}}
async function atlasHash(){if(ATLAS_TAB==="ch"){const c=await epCode(S.b);return c?`book-${c.toLowerCase()}-${S.c}`:"places"}return ATLAS_TAB==="x"?ATLAS_H:ATLAS_TAB}
function atlasTop(){const nw=narrow();
  const back=`<button class="aback" data-a="atlasx"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg><span>${nw?esc(chapterTitle()):"Back to "+esc(chapterTitle())}</span></button>`;
  const tabs=`<div class="segs atabs" role="group" aria-label="Show">${ATABS.map(([k,l])=>`<button data-a="atab" data-t="${k}" aria-pressed="${ATLAS_TAB===k}">${k==="ch"?esc(chapterTitle()):l}</button>`).join("")}</div>`;
  const ext=`<a class="chip aext" href="${esc(EP_URL+"#"+ATLAS_H)}" target="_blank" rel="noopener" aria-label="Open Every Place in a new tab"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/></svg><span>Open Every Place</span></a>`;
  return nw?`<div class="atop"><div class="ar1">${back}<b>Atlas</b>${ext}</div></div>`:`<div class="atop">${back}<b>Atlas</b><span class="asub">Every Place, opened to ${esc(ATLAS_TAB==="ch"?chapterTitle():"your selection")}</span><span class="sp"></span>${ext}</div>`}
async function atlasShow(){
  const el=$("#atlasv");if(!el)return;
  ATLAS_H=await atlasHash();
  const src=`${EP_URL}?fs=1#${ATLAS_H}`;
  let fr=$("iframe",el);
  el.innerHTML="";el.insertAdjacentHTML("afterbegin",atlasTop());
  if(!fr){fr=document.createElement("iframe");fr.title="Every Place atlas";fr.setAttribute("allow","fullscreen; geolocation");fr.setAttribute("referrerpolicy","strict-origin-when-cross-origin");fr.loading="eager"}
  el.append(fr);if(fr.getAttribute("src")!==src)fr.src=src;
  el.insertAdjacentHTML("beforeend",`<p class="acred">Every Place · map © OpenStreetMap contributors · locations: OpenBible.info</p>`);
}
function atlasOpen(tab,hash){if(EPOFF){toast("The atlas couldn’t load. Check your connection.");return}
  if(typeof HOME!=="undefined"&&HOME)showHome(false);closeSheet();closeOv();
  ATLAS=true;if(hash){ATLAS_TAB="x";ATLAS_H=hash}else ATLAS_TAB=tab||(ATLAS_TAB==="x"?"ch":ATLAS_TAB);
  document.body.classList.add("atlason");$("#atlasv").hidden=false;atlasShow();atlasNav()}
function atlasClose(){ATLAS=false;document.body.classList.remove("atlason");const el=$("#atlasv");if(el)el.hidden=true;atlasNav()}
function atlasNav(){$$(".rail [data-nav]").forEach(b=>b.classList.toggle("on",ATLAS?b.dataset.nav==="atlas":(b.dataset.nav==="home")===!!(typeof HOME!=="undefined"&&HOME)&&b.dataset.nav!=="atlas"));
  $$(".tabbar button").forEach(b=>{if(ATLAS){if(b.dataset.a==="tbmap")b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")}else if(b.dataset.a==="tbmap")b.removeAttribute("aria-current")});if(!ATLAS&&typeof tabState==="function")tabState()}
function atlasSync(){if(ATLAS&&ATLAS_TAB==="ch")atlasShow()}
window.addEventListener("message",async e=>{
  if(!EP_ORIGIN||e.origin!==EP_ORIGIN)return;const m=e.data;if(!m||m.type!=="everyplace-read")return;
  let d;try{d=await epData()}catch(_){return}
  const b=d.books.findIndex(x=>x&&String(x[0]).toLowerCase()===String(m.book).toLowerCase());if(!B[b])return;
  const c=Math.max(1,+m.c||1),v=Math.max(0,+m.v||0);atlasClose();go(b,c,v||undefined);
});

/* ---------- people's names, from Every Place + Theographic ---------- */
let PED=null,PEREF=null,PEOFF=false,PESLUG=null,PEALT={},PESKIP={};
function peData(){if(PED)return PED;PED=Promise.all([fetch(EP_URL+"people.json").then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}),prData()]).then(([pj,rj])=>{PESLUG={};pj.people.forEach((x,i)=>PESLUG[x.s]=i);PEREF=rj.refs||{};PEALT=(rj.alt||{}).p||{};PESKIP=rj.occ||{};return pj}).catch(e=>{PED=null;PEOFF=true;throw e});return PED}
const PESTOP=new Set(["lord","son","lamb","saviour","savior","king","father","god","master","teacher","rabbi","prophet","priest","servant","man","woman","the","of","and","a"]);
const PEDESC=new Set(["mother","father","wife","husband","son","daughter","brother","sister","king","queen","prince","high","priest","prophet","apostle","disciple"]);
function peNames(x){const out=new Set();const base=x.n.replace(/\s*\(([^)]*)\)\s*/g," ").trim();
 /* "(Israel)" is another name; "(Son of Zebedee)" or "(Levite)" only describes */
 const par=(x.n.match(/\(([^)]*)\)/g)||[]).map(t=>t.slice(1,-1)).filter(t=>/^[A-Z][a-z]+$/.test(t)&&!/ite$/.test(t)&&!PEDESC.has(t.toLowerCase()));
 const gent=/(ites?|itess|itish)$/i,own=gent.test(base);
 for(const n of [base,...par,...(x.a||[]).filter(a=>own||!gent.test(a))]){const tk=n.split(/\s+/).filter(Boolean);if(!tk.length||!/^[A-Z]/.test(n))continue;if(tk.length===1&&PESTOP.has(tk[0].toLowerCase()))continue;out.add(n);
  /* "Jesus Christ" -> Jesus, Christ; "John the Baptist" -> John; "Mother of the Wife of Simon" -> nothing */
  if(tk.length>1&&!PEDESC.has(tk[0].toLowerCase()))for(const t of tk){if(!/^[A-Z]/.test(t))break;if(/^[A-Z][a-z'-]{2,}$/.test(t)&&!PESTOP.has(t.toLowerCase()))out.add(t)}}
 return [...out]}
async function applyPeople(){
  if(!txtOn("per")||PEOFF||typeof readEl==="undefined"||!cur)return;
  let pj,d;try{[pj,d]=await Promise.all([peData(),epData()])}catch(e){return}
  const code=(d.books[S.b]||[])[0];if(!code)return;
  for(const vEl of $$('.v[data-tr="BSB"],.v[data-tr="KJV"]',readEl)){
    if(vEl.dataset.per)continue;vEl.dataset.per="1";
    const list=PEREF[`${code}.${S.c}.${vEl.dataset.v}`];if(!list)continue;
    const ws=$$(".w",vEl),nw=ws.map(w=>epNorm(w.textContent));
    /* "slug~" = main name only (Jacob, not Israel, outside Genesis) */
    epMarkAll(ws,nw,list.map(x=>{const nm=x.endsWith("~"),sl=nm?x.slice(0,-1):x,k=PESLUG[sl];if(k==null)return null;const pp=pj.people[k];return{val:sl,names:nm?[pp.n.replace(/\s*\([^)]*\)/g,"").trim()]:peNames(pp),alts:nm?null:PEALT[sl]}}).filter(Boolean),"per","pe",true,PESKIP[`${code}.${S.c}.${vEl.dataset.v}`]);
  }
}
async function personCard(sl){
  let pj;try{pj=await peData()}catch(e){return""}
  const k=PESLUG[sl];if(k==null)return"";const x=pj.people[k];
  const also=(x.a||[]).filter(a=>/^[A-Z]/.test(a)&&!PESTOP.has(a.toLowerCase())).slice(0,4);
  const fam=(x.f||[]).slice(0,8).map(([i,rel])=>pj.people[i]?`<span class="pfam"><b>${esc(rel)}</b> ${esc(pj.people[i].n)}</span>`:"").join("");
  const desc=String(x.x||"");const short=desc.length>320?desc.slice(0,desc.lastIndexOf(" ",300))+"…":desc;
  return `<div class="plcard pecard"><div class="plb"><div class="pllbl pel">Person</div><h3>${esc(x.n)}</h3><p class="plsub">${also.length?`Also called ${esc(also.join(", "))} · `:""}${x.v} verse${x.v===1?"":"s"}</p>
   ${fam?`<div class="pfams">${fam}</div>`:""}${short?`<p class="pdesc">${esc(short)}</p>`:""}
   <p class="plcred">People: Theographic Bible Metadata (CC BY-SA 4.0) · Description: Easton's Bible Dictionary</p>
   <button class="btn plgo" data-a="epopen" data-k="person" data-s="${esc(x.s)}">See in Every Place <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/></svg></button></div></div>`;
}

/* ---------- utils ---------- */
let toastT;function toast(m){clearTimeout(toastT);$(".toast")?.remove();const t=document.createElement("div");t.className="toast";t.setAttribute("role","status");t.textContent=m;document.body.append(t);toastT=setTimeout(()=>t.remove(),2200)}
async function copy(t,msg){try{await navigator.clipboard.writeText(t);toast(msg||"Copied")}catch(e){const a=document.createElement("textarea");a.value=t;a.style.position="fixed";a.style.opacity="0";document.body.append(a);a.select();try{document.execCommand("copy");toast("Copied")}catch(_){toast("Couldn't copy")}a.remove()}}
const refreshVerseCls=()=>{$$(".v",readEl).forEach(el=>{const k=`${S.b}.${S.c}.${el.dataset.v}`;for(let n=1;n<=5;n++)el.classList.toggle("hl"+n,S.hl[k]==n)})};

/* ---------- events ---------- */
document.addEventListener("click",async e=>{
  const t=e.target.closest("[data-a],.w,.vn,a.ref");if(!t)return;
  if(t.matches("a.ref")){e.preventDefault();const [b,c,v]=t.dataset.r.split(".").map(Number);if(B[b]){if(typeof trailPush==="function")trailPush(b,c,v);go(b,c,v,{sheet:false})}if(narrow())closeSheet();return}
  if(LPRESSED&&(t.classList.contains("vn")||t.classList.contains("w"))){LPRESSED=false;return}
  if((t.classList.contains("vn")||t.classList.contains("w"))&&!t.closest("[data-a]")){const vv=+t.closest(".v").dataset.v;
    if(e.shiftKey&&!narrow()){mselRange(MSEL&&MSEL.vs.size?mselList()[0]:(S.v||vv),vv);return}
    if((e.metaKey||e.ctrlKey)&&!narrow()){if(!MSEL&&S.v&&S.v!==vv)mselToggle(S.v);mselToggle(vv);return}
    if(MSEL&&MSEL.b===S.b&&MSEL.c===S.c&&MSEL.vs.size){mselToggle(vv);return}}
  if(t.classList.contains("w")){const vEl=t.closest(".v");S.v=+vEl.dataset.v;W={tr:vEl.dataset.tr,v:S.v,i:+t.dataset.i,text:t.textContent,pl:t.dataset.pl!=null?+t.dataset.pl:null,pe:t.dataset.pe||null};SRC=null;S.tab="word";save();markSel();panel();openSheet();return}
  if(t.classList.contains("vn")){const v=+t.closest(".v").dataset.v;S.v=v;W=null;SRC=null;if(S.tab==="word")S.tab="notes";save();markSel();panel();openSheet();return}
  const a=t.dataset.a,d=t.dataset;
  if(typeof studyAction==="function"){try{if(await studyAction(a,d,t))return}catch(err){toast(err&&err.message?err.message:"Something went wrong");return}}
  if(CLOUD_ON&&typeof cloudAction==="function"){try{if(await cloudAction(a,d,t))return}catch(err){toast(err&&err.message?err.message:"Something went wrong");return}}
  switch(a){
    case"prev":case"next":{const r=step(a==="prev"?-1:1);if(r){closeSheet();go(r.b,r.c)}break}
    case"pick":picker();break;
    case"pb":picker(+d.b);break;
    case"pc":closeOv();closeSheet();go(+d.b,+d.c);break;
    case"tr":{if(W&&W.tr!==d.t&&d.t!=="BOTH"){W=null;if(S.tab==="word")S.tab="notes"}S.tr=d.t;save();render({scroll:"keep"});break}
    case"search":searchOv();break;
    case"menu":menuOv();break;
    case"closeov":closeOv();break;
    case"retry":cache.clear();render();break;
    case"repanel":panel();break;
    case"tab":S.tab=d.t;save();panel();break;
    case"nscope":S.nscope=d.s;save();panel();break;
    case"closesheet":closeSheet();break;
    case"side":S.lay.side=!S.lay.side;S.side=S.lay.side;save();applyLook();if(S.lay.side)panel();break;
    case"layout":layoutOv();break;
    case"trpick":XSEL=null;trOv();break;
    case"xlang":XQ=d.q;{const i=$("#xq",dlg);if(i){i.value=XQ;i.dispatchEvent(new Event("input"))}}break;
    case"xpick":{const t=(XLIST||[]).find(x=>x.id===d.id);if(!t)break;XSEL=t;const q=XQ;trOv();XQ=q;$(".xsel",dlg)?.scrollIntoView({block:"nearest"});break}
    case"trset":{if((d.t==="X"||d.t==="BX")){const t=XSEL||S.xt;if(!t)break;S.xt=t}if(W&&d.t!=="BOTH"&&d.t!==(W&&W.tr)){W=null;if(S.tab==="word")S.tab="notes"}S.tr=d.t;XSEL=null;save();closeOv();render({scroll:"keep"});break}
    case"help":helpOv(d.s||"");break;
    case"tour":closeOv();tourOv(0);break;
    case"tourgo":tourOv(+d.i);break;
    case"tourskip":case"tourdone":S.toured=true;save();closeOv();break;
    case"preset":{const tr0=S.tr;setPreset(d.p);layChanged(S.tr!==tr0);break}
    case"won":S.lay.on[d.w]=S.lay.on[d.w]?0:1;S.lay.arr="";layChanged();break;
    case"wmove":{const o=S.lay.order,i=o.indexOf(d.w),j=i+ +d.d;if(i<0||j<0||j>=o.length)break;[o[i],o[j]]=[o[j],o[i]];S.lay.arr="";layChanged();break}
    case"lside":S.lay.side=!S.lay.side;layChanged();break;
    case"lcall":S.lay.call=S.lay.call?0:1;layChanged();break;
    case"lhere":S.lay.here=S.lay.here?0:1;layChanged();break;
    case"ttxt":S.lay.text[d.k]=S.lay.text[d.k]?0:1;if(d.k==="plc"||d.k==="per"){$$(".w.plc,.w.per").forEach(x=>{x.classList.remove("plc","per");delete x.dataset.pl;delete x.dataset.pe});$$(".v[data-plc],.v[data-per]").forEach(x=>{delete x.dataset.plc;delete x.dataset.per});applyPlaces().then(applyPeople)}if(d.k==="ghl")S.showGhl=!!S.lay.text.ghl;layChanged();if(typeof renderPeers==="function")renderPeers();break;
    case"lfs":S.fs=Math.min(30,Math.max(15,S.fs+ +d.d));save();applyLook();layoutOv();break;
    case"ltheme":S.theme=d.t;save();applyLook();layoutOv();break;
    case"lpage":S.page=d.t==="white"?"white":"paper";save();applyLook();layoutOv();break;
    case"teach":S.teach=!S.teach;save();if(typeof cloudMoved==="function")cloudMoved(true);toast(S.teach?"Your group now sees your layout":"Your group is back to their own layouts");layoutOv();break;
    case"ownview":OWNVIEW=true;if(TEACH&&FOLLOW===TEACH.uid){FOLLOW=null}applyLook();panel();applyMarks();renderTeach();if(typeof renderPeers==="function")renderPeers();if(ov.classList.contains("open"))layoutOv();break;
    case"teachfollow":OWNVIEW=false;if(TEACH){FOLLOW=TEACH.uid;if(typeof followStep==="function")followStep()}applyLook();panel();applyMarks();renderTeach();if(typeof renderPeers==="function")renderPeers();break;
    case"laysave":{const n=($("#layname",dlg)?.value||"").trim().slice(0,40);if(!n){$("#layname",dlg)?.focus();break}S.lays[n]=cloneLay(S.lay);save();toast(`Saved “${n}”`);layoutOv();break}
    case"layuse":{const l=S.lays[d.n];if(!l)break;S.lay=fixLay(cloneLay(l));layChanged();toast(`Using “${d.n}”`);break}
    case"laydel":delete S.lays[d.n];save();layoutOv();break;
    case"layreset":S.lay=fixLay({});layChanged();break;
    case"wcol":$(".wmenu")?.remove();S.wcol[d.w]=!S.wcol[d.w];save();panel();break;
    case"rnotes":if(HOME)showHome(false);if(!S.lay.side){S.lay.side=true;S.side=true;save();applyLook()}if(winOn("group")){const el=$('.win[data-w="group"]');if(el){S.wcol.group=false;save();panel();setTimeout(()=>$('.win[data-w="group"]')?.scrollIntoView({behavior:"smooth",block:"nearest"}),60)}}else{S.tab="mine";S.wcol.study=false;save();panel()}break;
    case"tbread":if(ATLAS)atlasClose();showHome(false);closeSheet();break;
    case"tbhome":case"home":showHome(true);break;
    case"readv":if(HOME)showHome(false);else{const pk=$("[data-a=pick]");if(pk&&pk!==t)pk.click()}break;
    case"tblessons":if(ATLAS)atlasClose();showHome(false);if(typeof lessonActive==="function"&&lessonActive()){S.tab="lesson";panel();openSheet()}else if(typeof lessonsOv==="function"&&typeof GID!=="undefined"&&GID)lessonsOv();else{S.tab="mine";save();panel();openSheet();toast("Join a group to use lessons")}break;
    case"wmenu":wmenu(t,d.w);break;
    case"epopen":{atlasOpen(null,`${d.k==="person"?"person":"place"}-${d.s}`);break}
    case"atlas":case"tbmap":atlasOpen();break;
    case"atlasx":atlasClose();break;
    case"atab":ATLAS_TAB=d.t;atlasShow();break;
    case"wmove-1":case"wmove1":{$(".wmenu")?.remove();const o=S.lay.order,i=o.indexOf(d.w),dir=a==="wmove1"?1:-1;let j=i+dir;while(j>=0&&j<o.length&&!(winOn(o[j])||o[j]==="study"))j+=dir;if(i<0||j<0||j>=o.length)break;[o[i],o[j]]=[o[j],o[i]];save();panel();if(typeof cloudMoved==="function")cloudMoved(true);break}
    case"wreset":$(".wmenu")?.remove();if(S.lay.wh)delete S.lay.wh[d.w];save();panel();break;
    case"woff":$(".wmenu")?.remove();if(d.w==="study"){S.lay.on.study=0}else S.lay.on[d.w]=0;save();panel();if(typeof cloudMoved==="function")cloudMoved(true);toast("Window closed. Turn it back on under Layout.");break;
    case"tbstudy":if(S.tab==="mine")S.tab="notes";save();panel();openSheet();break;
    case"tbgroup":JOIN_OPEN=true;if(ATLAS)atlasClose();showHome(false);S.tab="mine";save();panel();openSheet();break;
    case"tbcall":{if(typeof CALL!=="undefined"&&CALL){if(typeof callShell==="function"){CALLSIZE="small";callShell()}}else if(typeof weekGroup==="function"&&weekGroup()&&weekGroup().call_url){if(typeof joinCall==="function")joinCall()}else toast(typeof GID!=="undefined"&&GID?"Your group has no video call yet. A leader can add one under Group.":"Join a group to use the video call");break}
    case"mkw":{if(!W)break;const k=wkey();setMark("style",k,S.mk[k]===d.m?"":d.m);panel();break}
    case"sym":{const k=vref();setMark("sym",k,S.sym[k]===d.s?"":d.s);panel();break}
    case"tagv":tagOv();break;
    case"tagadd":{const i=$("#tagin",dlg);if(i){const set=new Set(i.value.split(/[\s,]+/).filter(Boolean));set.add(d.t);i.value=[...set].join(" ")}break}
    case"tagsave":{const i=$("#tagin",dlg),v=[...new Set((i?.value||"").toLowerCase().replace(/#/g,"").split(/[\s,]+/).map(x=>x.replace(/[^\p{L}\p{N}_-]/gu,"").slice(0,30)).filter(Boolean))].slice(0,8).join(" ");setMark("tag",vref(),v);closeOv();panel();break}
    case"tagfind":tagFind(d.t);break;
    case"lnkv":lnkOv();break;
    case"lnksave":{const i=$("#lnkin",dlg),r=parseRef((i?.value||"").trim());if(!r||!r.v){toast("Type a verse, like Romans 5:8");i?.focus();break}const k=vref(),have=String(S.lnk[k]||"").split(/\s+/).filter(Boolean),nr=`${r.b}.${r.c}.${r.v}`;if(!have.includes(nr))have.push(nr);setMark("link",k,have.slice(0,12).join(" "));lnkOv();panel();break}
    case"lnkdel":{const k=vref(),have=String(S.lnk[k]||"").split(/\s+/).filter(x=>x&&x!==d.r);setMark("link",k,have.join(" "));lnkOv();panel();break}
    case"mkopen":S.mkOpen=!S.mkOpen;save();if(narrow()&&S.mkOpen)sheet.classList.add("big");panel();break;
    case"mkvis":{S.mkGroup=d.g==="1";save();if(typeof inkPopClose==="function")inkPopClose();if(typeof reshareMarks==="function")await reshareMarks();panel();if(typeof penBar==="function")penBar();break}
    case"mscope":S.mscope=d.s;save();panel();break;
    case"bigsheet":sheet.classList.toggle("big");break;
    case"hlv":{const k=`${S.b}.${S.c}.${S.v}`;if(+d.c)S.hl[k]=+d.c;else delete S.hl[k];save();refreshVerseCls();cloudHL("v",k,+d.c);panel();break}
    case"hlw":{if(!W)break;const k=`${W.tr}|${S.b}.${S.c}.${W.v}.${W.i}`,el=$(`.v[data-v="${W.v}"][data-tr="${W.tr}"] .w[data-i="${W.i}"]`,readEl);if(+d.c)S.hl;if(+d.c)S.whl[k]=+d.c;else delete S.whl[k];save();cloudHL("w",k,+d.c);if(el){for(let n=1;n<=5;n++)el.classList.toggle("hl"+n,S.whl[k]==n)}panel();toast(+d.c?"Word highlighted":"Highlight removed");break}
    case"sharev":shareVerses([S.v||1]);break;
    case"mselstart":MSEL={b:S.b,c:S.c,vs:new Set([S.v||1])};mselRender();if(narrow())closeSheet();toast(narrow()?"Tap other verse numbers to add them":"Click other verse numbers to add them");break;
    case"mselx":MSEL=null;mselRender();break;
    case"hlm":{const vs=mselList();for(const v of vs){const k=`${S.b}.${S.c}.${v}`;if(+d.c)S.hl[k]=+d.c;else delete S.hl[k];if(typeof cloudHL==="function")cloudHL("v",k,+d.c)}save();refreshVerseCls();panel();toast(+d.c?`Highlighted ${vs.length} verse${vs.length===1?"":"s"}`:"Highlights removed");MSEL=null;mselRender();break}
    case"mselcopy":{const vs=mselList();copy(versesText(vs));MSEL=null;mselRender();break}
    case"mselshare":{const vs=mselList();await shareVerses(vs);break}
    case"mselnote":{const vs=mselList();NRANGE={b:S.b,c:S.c,v1:vs[0],v2:vs[vs.length-1]};S.v=vs[0];S.tab="mine";S.mscope="verse";MSEL=null;mselRender();save();markSel();await panel();if(narrow())openSheet();else if(typeof winOn==="function"&&!winOn("group")&&!LAY().side){S.lay.side=true;applyLook();await panel()}setTimeout(()=>{const ta=$("#ntext",panelHost());if(ta)ta.focus()},120);break}
    case"nrangex":NRANGE=null;panel();break;
    case"copyv":{const v=S.v||1,isX=S.tr==="X"&&cur.X&&cur.X[v-1]!=null,tx=isX?cur.X[v-1]:S.tr==="KJV"?cur.K.KJV[S.c-1][v-1]:cur.K.BSB[S.c-1][v-1];copy(`${tx} (${refLabel(S.b,S.c,v)} ${isX?xShort(S.xt):S.tr==="KJV"?"KJV":"BSB"})`);break}
    case"osrc":SRC={j:+d.j};W=null;S.tab="word";markSel();panel();break;
    case"more":{const df=t.previousElementSibling;df.classList.remove("clip");t.remove();break}
    case"trace":{TRACE=TRACE?.k===d.k?null:{k:d.k,l:d.l};await applyTrace();panel();if(narrow()&&TRACE){sheet.classList.remove("big")}break}
    case"untrace":TRACE=null;applyTrace();panel();break;
    case"ssearch":{const k=d.k.replace(/[A-Z]$/,"").replace(/^([GH])0+/,"$1");searchOv(k);break}
    case"xprev":{const [b,c,v]=d.r.split(".").map(Number),v2=d.r2?+d.r2.split(".")[2]:v,box=$("#xprev",panelHost());if(!box)break;$$(".xr .chip",panelHost()).forEach(x=>x.setAttribute("aria-pressed",x===t));box.innerHTML=`<div class="xprev">Loading…</div>`;
      try{const K=await book(b),vs=(K.BSB[c-1]||[]).slice(v-1,(d.r2&&+d.r2.split(".")[1]===c?v2:v));box.innerHTML=`<div class="xprev"><div class="row"><span>${esc(refLabel(b,c,v,d.r2&&+d.r2.split(".")[1]===c?v2:0))}</span><button data-a="goref" data-b="${b}" data-c="${c}" data-v="${v}">Open ${IC.next}</button></div>${vs.map(esc).join(" ")}</div>`}catch(_){box.innerHTML=""}break}
    case"goref":closeOv();if(narrow())closeSheet();go(+d.b,+d.c,+d.v||0);break;
    case"str":sq.tr=d.t;runSearch();break;
    case"ssc":sq.sc=d.s;runSearch();break;
    case"smore":sq.lim+=300;runSearch();break;
    case"fs":S.fs=Math.min(30,Math.max(15,S.fs+ +d.d));save();applyLook();menuOv();break;
    case"rfont":if(RFONTS[d.f]){S.rfont=d.f;save();applyLook();$$(".fopt").forEach(x=>x.setAttribute("aria-pressed",x.dataset.f===d.f))}break;
    case"lines":S.lines=d.l==="1";save();render({scroll:false});menuOv();break;
    case"theme":S.theme=d.t;save();applyLook();menuOv();break;
    case"page":S.page=d.t==="white"?"white":"paper";save();applyLook();menuOv();break;
    case"rmhl":{if(d.type==="v")delete S.hl[d.k];else delete S.whl[d.k];save();render({scroll:false});HLV.on?hlOv():menuOv();break}
    case"hlov":HLV.col=0;hlOv();break;
    case"hlnames":hlNamesOv(d.back==="hlov"?"hlovb":d.back==="menu"?"menu":"");break;
    case"hlovb":hlOv();break;
    case"hlset":{const i=+d.i;S.hln=i<0?["","","","",""]:HLSETS[i][1].slice();save();hlNamesSync();panel();hlNamesOv();toast(i<0?"Names cleared":`Using “${HLSETS[i][0]}”`);break}
    case"hlcol":HLV.col=+d.c||0;hlOv();break;
    case"hlbk":{const b=+d.b;HLV.open.has(b)?HLV.open.delete(b):HLV.open.add(b);hlOv();break}
    case"hlexp":if(d.o==="1")hlAll().forEach(x=>HLV.open.add(x.b));else HLV.open.clear();hlOv();break;
    case"hlrmbk":{const b=+d.b,xs=hlAll().filter(x=>x.b===b&&(!HLV.col||x.col==HLV.col));if(!confirm(`Remove ${xs.length} highlight${xs.length===1?"":"s"} in ${bookName(b)}?`))break;for(const x of xs){if(x.type==="v")delete S.hl[x.k];else delete S.whl[x.k]}save();render({scroll:false});hlOv();break}
    case"nsave":{const ta=$("#ntext",panelHost()),tx=(ta&&ta.value||"").trim();if(!tx){ta&&ta.focus();break}const id=ta.dataset.edit||("n"+Date.now().toString(36));const old=S.notes[id];const rg=!old&&nrangeOn(S.b,S.c,S.v||1)?NRANGE:null;S.notes[id]={r:old?old.r:!rg&&S.mscope==="chapter"?`${S.b}.${S.c}.0`:`${S.b}.${S.c}.${rg?rg.v1:S.v||1}`,t:tx.slice(0,4000),at:old?old.at:Date.now(),ed:old?1:0};if(old&&old.k)S.notes[id].k=old.k;else if(!old&&S.nkind==="q")S.notes[id].k="q";if(old&&old.res){S.notes[id].res=old.res;S.notes[id].ans=old.ans}if(rg)S.notes[id].e=rg.v2;else if(old&&old.e)S.notes[id].e=old.e;NRANGE=null;if(typeof ndraftClear==="function")ndraftClear($("#ntext",typeof panelHost==="function"?panelHost():document));save();markNotes();panel();toast(S.notes[id].k==="q"&&!old?"Question saved":"Note saved");break}
    case"nedit":{const n=S.notes[d.id],ta=$("#ntext",panelHost());if(!n||!ta)break;ta.value=n.t;ta.dataset.edit=d.id;$("[data-a=nsave]",panelHost()).textContent="Update";ta.focus();break}
    case"ndel":{if(t.dataset.arm!=="1"){t.dataset.arm="1";t.textContent="Tap to delete";break}delete S.notes[d.id];save();markNotes();panel();break}
    case"feedback":feedbackOv();break;
    case"fbsend":sendFeedback(t);break;
    case"clearhl":if(confirmClear()){S.hl={};S.whl={};save();render({scroll:false});HLV.on?hlOv():menuOv()}break;
  }
});
let clearArm=0;function confirmClear(){if(Date.now()-clearArm<4000)return true;clearArm=Date.now();toast("Tap again to remove every highlight");return false}
document.addEventListener("keydown",e=>{
  if(e.target.closest("input,textarea,select")){if(e.key==="Escape")closeOv();return}
  if(e.key==="Enter"&&e.target.matches("a.ref")){e.target.click();return}
  if(ov.classList.contains("open")){if(e.key==="Escape")closeOv();return}
  if(e.key==="Escape"){if(sheet.classList.contains("open"))closeSheet();else if(TRACE){TRACE=null;applyTrace()}}
  else if(e.key==="ArrowLeft"&&!e.metaKey&&!e.altKey){const r=step(-1);if(r)go(r.b,r.c)}
  else if(e.key==="ArrowRight"&&!e.metaKey&&!e.altKey){const r=step(1);if(r)go(r.b,r.c)}
  else if(e.key==="/"){e.preventDefault();searchOv()}
});
function fromHash(){let hs="";try{hs=location.hash}catch(e){}const m=(hs||"").slice(1).toLowerCase().split(".");if(!m[0])return false;const i=CODES.findIndex(x=>x.toLowerCase()===m[0]);if(i<0)return false;const c=Math.min(Math.max(1,+m[1]||1),B[i][5]);
  const same=cur&&i===cur.b&&c===S.c&&i===S.b;S.b=i;S.c=c;S.v=+m[2]||1;W=null;SRC=null;if(!same){TRACE=null;render()}else{markSel();panel()}return true}
addEventListener("hashchange",fromHash);addEventListener("popstate",()=>{});
let wasNarrow=narrow();addEventListener("resize",()=>{const n=narrow();if(n!==wasNarrow){wasNarrow=n;if(!n){sheet.classList.remove("open","big");readEl.style.paddingBottom=""}panel()}});
addEventListener("error",e=>{if(e.message&&!/ResizeObserver|Script error/.test(e.message))toast("Something went wrong: "+e.message)});
addEventListener("unhandledrejection",e=>{const m=e.reason?.message||"";if(m)toast("Something went wrong: "+m)});
applyLook();
const AUTH_IN_URL=/access_token=|error_description=|[?&]code=/.test(location.hash+location.search);
startCloud().then(()=>{if(START_HOME&&narrow()&&typeof GID!=="undefined"&&GID)showHome(true);maybeTour();if(AUTH_IN_URL){setHash(`#${CODES[S.b].toLowerCase()}.${S.c}${S.v>1?"."+S.v:""}`);S.tab="mine";save();panel();if(narrow())openSheet()}});
try{let ok=false;if(AUTH_IN_URL)throw 0;try{ok=fromHash()}catch(e){}
  if(!ok){setHash(`#${CODES[S.b].toLowerCase()}.${S.c}${S.v>1?"."+S.v:""}`);render()}
}catch(e){if(e===0)render();else readEl.innerHTML=`<div class="col"><p class="load">Fellowscript couldn't start: ${esc(e.message)}</p></div>`}
