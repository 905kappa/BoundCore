// Enchant procs from a screenshot of the Exiles+ "Enchant Procs" panel: reading it, keeping it with a mining session and comparing it with what the simulation expects.
// ── Reading ──────────────────────────────────────────────────────
// Same notation as xpFont: columns of eight dots, lowest bit on top.
const procFont={A:'7e0505057e',B:'7f4545453a',C:'3e41414122',D:'7f4141413e',E:'7f45454141',F:'7f05050101',G:'3e4141453d',H:'7f0404047f',I:'417f41',K:'7f04040a71',L:'7f40404040',M:'7f0204027f',N:'7f0204087f',O:'3e4141413e',P:'7f05050502',R:'7f0505057a',S:'2245454539',T:'01017f0101',U:'3f4040403f',V:'0f3040300f',W:'7f2010207f',X:'710a040a71',
 a:'2054545478',b:'7f48444438',c:'3844444428',d:'384444487f',e:'3854545458',f:'047e0505',g:'98a4a4a47c',h:'7f08040478',i:'7d',j:'608080807d',k:'7f102844',l:'3f40',m:'7c04180478',n:'7c04040478',o:'3844444438',p:'fc28242418',r:'7c08040408',s:'4854545424',t:'043f44',u:'3c4040407c',v:'1c2040201c',w:'3c4070407c',x:'4428102844',y:'9ca0a0a07c',z:'4464544c44',"'":'03','/':'4030080601',
 0:'3e5149453e',1:'40427f4040',2:'6251494966',3:'2241494936',4:'181412117f',5:'2745454539',6:'3c4a494930',7:'0301710907',8:'3649494936',9:'064949291e','.':'40',',':'c0'}
const procCols=c=>procFont[c].match(/../g).map(v=>parseInt(v,16)),procGlyphs=Object.keys(procFont).map(c=>[c,procCols(c)])
const procWord=t=>[...t].flatMap(c=>c===' '?[0,0,0,0]:[...procCols(c),0]).slice(0,-1)
// The name on the list that fits best. One badly drawn letter doesn't matter, and a name that isn't on the list stays as it was read.
function procName(read,known){
 const a=read.toLowerCase(),far=b=>{let row=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const now=[i];for(let j=1;j<=b.length;j++)now[j]=Math.min(row[j]+1,now[j-1]+1,row[j-1]+(a[i-1]===b[j-1]?0:a[i-1]==='?'?.5:1));row=now}return row.at(-1)}
 const list=known.map(n=>[far(n.toLowerCase()),n]).sort((x,y)=>x[0]-y[0]),[best,next]=list
 if(best&&best[0]<=best[1].length*.25&&(!next||next[0]-best[0]>=1))return best[1]
 return /^[A-Z][A-Za-z' ]{2,}$/.test(read)?read:null
}
// "45", "1,204" or "1.2K", with how far off its rounding may be.
function procNumber(t){
 const m=t.match(/^(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(K?)$/);if(!m)return null
 const by=m[3]?1e3:1;return {v:+(m[1].replaceAll(',','')+(m[2]||''))*by,off:.5*by/10**(m[2]?m[2].length-1:0)}
}
// The time behind the panel, in minutes: every row is a count and the same count per hour.
function procMinutes(rows){
 const l=rows.filter(r=>r.rate>0).map(r=>({m:60*r.n/r.rate,w:r.off/r.rate})).sort((a,b)=>a.w-b.w);if(!l.length)return null
 // The most exact row that most others agree with, so one misread number can't decide.
 const fits=o=>l.filter(q=>Math.abs(q.m/o.m-1)<=q.w+o.w+.004).length,most=Math.max(...l.map(fits))
 return l.find(o=>fits(o)===most).m
}
// Null when there is no panel in the picture. Rows that can't be read are counted in `missed` and never spoil the others.
function readProcs({width:w,height:h,data:p},known){
 const title=procWord('Enchant Procs'),mark=procWord('/h')
 for(const light of [150,185,125]){
  const lit=(x,y)=>{const i=4*(Math.floor(y)*w+Math.floor(x));return p[i]>light||p[i+1]>light||p[i+2]>light}
  const col=(x,y,s,c)=>{const at=x+(c+.5)*s;if(at<0||at>=w)return 0;let v=0;for(let r=0;r<8;r++){const d=y+(r+.5)*s;if(d>=0&&d<h&&lit(at,d))v|=1<<r}return v}
  const count=v=>{let n=0;for(;v;v&=v-1)n++;return n}
  const wrong=(shape,x,y,s,most)=>{let bad=0;for(let c=0;c<shape.length;c++){bad+=count(col(x,y,s,c)^shape[c]);if(bad>most)return 99}return bad}
  // One line of text from a starting point, letters split at the empty columns between them.
  const text=(x,y,s,end=w)=>{
   let out='',gap=0,cols=[]
   const close=()=>{
    if(!cols.length)return
    const fit=procGlyphs.filter(g=>g[1].length===cols.length).map(([c,f])=>[f.reduce((n,v,i)=>n+count(v^cols[i]),0),c]).sort((a,b)=>a[0]-b[0]),most=s%1?2:0
    out+=fit.length&&fit[0][0]<=most&&fit[1]?.[0]!==fit[0][0]?fit[0][1]:'?';cols=[]
   }
   for(let c=0;x+(c+.5)*s<end;c++){
    const v=col(x,y,s,c)
    if(v){if(gap>2&&out)out+=' ';gap=0;cols.push(v)}else{close();gap++;if(gap>9)break}
   }
   close()
   // Text that runs into the edge of the picture may be cut off.
   return out.trim()+(gap<4&&end===w?'~':'')
  }
  const row=t=>{
   // The frame of the panel can stand right behind the last letter.
   const m=t.match(/^(.+?) (\S+) (\S+?)\/h(?: ?\S*)?$/)||t.match(/^(.+?) (\d[^ ~]*)(?: (?:\S+))?$/);if(!m)return null
   const n=procNumber(m[2]),name=procName(m[1],known);if(!name||!n||n.v<1||n.v%1)return {bad:true}
   const r=m[3]?procNumber(m[3]):null;return {name,n:n.v,rate:r?.v||null,off:r?.off||0}
  }
  const finish=lines=>{
   const seen=new Map();let missed=0
   for(const o of lines)if(o.bad)missed++;else if(seen.has(o.name))missed++;else seen.set(o.name,o)
   const minutes=procMinutes([...seen.values()]),rows=[]
   // A count that doesn't fit its own rate was misread.
   for(const o of seen.values())if(o.rate&&Math.abs(60*o.n/o.rate/minutes-1)>o.off/o.rate+.015)missed++;else rows.push([o.name,o.n])
   return {rows,minutes,missed}
  }
  for(let y=0;y<h-8;y++)for(let x=0,run=0;x<=w;x++){
   if(x<w&&lit(x,y)){run++;continue}
   const long=run,left=x-run;run=0
   if(long<5||long>60||y&&lit(left+long/2,y-1))continue
   const tries=[];for(let d=-1;d<=1;d+=.05){const s=+((long+d)/5).toFixed(3);if(s>=1)tries.push([wrong(title,left,y,s,s%1?26:6),s])}
   const bad=Math.min(99,...tries.map(t=>t[0]));if(bad===99)continue
   const fits=tries.filter(t=>t[0]===bad).map(t=>t[1]),s=fits.find(s=>s%1===0)||fits[fits.length>>1],lines=[]
   // Looking half a row too high finds broken letters, so a bad row only counts when no good one overlaps it.
   const good=[],broken=[]
   for(let d=9;d<=110;){const at=y+d*s;if(at+7*s>h+.5)break;const o=row(text(left,at,s));if(o&&!o.bad){good.push(d);lines.push(o);d+=9;continue}if(o)broken.push(d);d+=s%1?.5:1}
   for(const d of broken)if(good.every(g=>Math.abs(g-d)>=9)){good.push(d);lines.push({bad:true})}
   return finish(lines)
  }
  // The title is cut off: look for the "/h" at the end of each row.
  for(let s=1;s<=6;s++){
   const lines=[];let skip=-1
   for(let y=0;y<=h-7*s;y++){
    if(y<skip)continue
    for(let x=20*s;x<=w-11*s;x++){
     if(!lit(x+4.5*s,y+.5*s)||!lit(x+6.5*s,y+.5*s)||wrong(mark,x,y,s,0))continue
     let c=0,gap=0,from=x;for(;x-(c+.5)*s>=0&&gap<=14;c++){if(col(x-(c+1)*s,y,s,0)){gap=0;from=x-(c+1)*s}else gap++}
     const o=row(text(from,y,s,x+11*s));if(o&&!o.bad){lines.push(o);skip=y+9*s;break}
    }
   }
   if(lines.length>1)return finish(lines)
  }
 }
 return null
}
// ── Working it out ───────────────────────────────────────────────
// Which mining a panel shows. Exiles+ starts it again every time you join a server, so its length and those moments give the times it can cover.
// 'in' the whole session, 'part' of it, 'long' more than it, 'out' other mining. What the player says (`where`) wins.
function panelPlace(panel,s,joins=[]){
 const m=panel.minutes,size=!m?'in':m<s.minutes*.85-1?'part':m>s.minutes*1.15+1?'long':'in'
 if(panel.where)return panel.where==='out'?'out':size
 if(!m||size==='in')return size
 const j=[...new Set(joins)].sort((a,b)=>a-b),can=j.map((t,i)=>[t,t+m*6e4,Math.min(j[i+1]??Infinity,panel.time)]).filter(([,to,end])=>to<=end+3e4)
 return can.length&&!can.some(([from,to])=>Math.min(to,s.id)-Math.max(from,s.from)>6e4)?'out':size
}
const procId=n=>n.toLowerCase().replaceAll("'",'').replaceAll(' ','_')
// When a panel of other mining most likely ran: the newest time it fits.
function panelTimes(panel,joins){
 const j=[...new Set(joins)].sort((a,b)=>a-b);return j.map((t,i)=>[t,t+panel.minutes*6e4,Math.min(j[i+1]??Infinity,panel.time)]).filter(([,to,end])=>to<=end+3e4).at(-1)||null
}
const mainSpan=s=>Math.max(1,s.minutes-(s.rest||0))
// Blocks mined by hand. XP is exact and only comes from mining. Without it the pace is BoundCore's own.
function handBlocks(s){
 if(s.live?.hand>0)return {perMinute:s.live.hand/mainSpan(s),exact:true}
 const w=s.want;if(!(w?.hits>0))return null
 return s.xp&&w.xp>0?{perMinute:s.xp.gain/(w.xp/w.hits)/Math.max(1,s.xp.minutes-(s.rest||0)),exact:true}:{perMinute:w.hits/60,exact:false}
}
// Per row: how often it was shown and how often it should have happened. Null where the wiki gives no chance per block.
function procRows(s,joins){
 const p=s.panel,place=panelPlace(p,s,joins),h=handBlocks(s),minutes=place==='in'||!p.minutes?mainSpan(s):p.minutes,blocks=h&&place!=='out'?h.perMinute*minutes:null
 return {place,minutes,blocks,exact:!!h?.exact,rows:[...p.rows,...(p.live?Object.keys(s.lv||{}).filter(n=>!p.rows.some(r=>r[0]===n)).map(n=>[n,0]):[])].map(([name,n])=>{const per=s.want?.procs?.[procId(name)];
  // Top Up only works while the bar fills. The mod saw which blocks those were.
  const t=s.live?.turbo,hand=s.live?.hand,part=name==='Top Up'&&t&&s.want?.charging>0&&hand>0?(1-t.hand/hand)/s.want.charging:1
  return {name,n,want:blocks&&per?per*blocks*part:null}})}
}
// Exiles+ counts a popup only when it wasn't on the screen a moment before. So an enchant that procs every few seconds is counted too low, never too high.
const procRules={gap:20,sure:2.5,pace:.1}
function procVerdict(n,want,minutes){
 if(!want)return ''
 const off=procRules.sure*Math.sqrt(Math.max(1,want))+procRules.pace*want
 return n>want+off?'more':n>=want-off?'fits':60*minutes/want<procRules.gap?'hidden':'fewer'
}
// All sessions together. Only panels from the session itself, and only with exact XP.
function procTotals(list,joins){
 const by=new Map();let n=0
 for(const s of list){
  if(!s.panel||!s.want?.procs)continue
  const r=procRows(s,joins);if(r.place==='out'||!r.exact)continue
  n++;for(const o of r.rows){const t=by.get(o.name)||{name:o.name,n:0,want:0,minutes:0,sessions:0};t.n+=o.n;t.want+=o.want||0;t.minutes+=r.minutes;t.sessions++;by.set(o.name,t)}
 }
 return {n,rows:[...by.values()].sort((a,b)=>b.want-a.want||b.n-a.n)}
}
// Shard finds: Archaeologist should show one popup per find. That is our reading, so its count only stands in for missing shards after
// sessions that have both agree with it.
function countedFinds(s,joins){
 const n=s.panel?.rows.find(r=>r[0]==='Archaeologist')?.[1];return n&&panelPlace(s.panel,s,joins)==='in'?n:null
}
function findsProven(list,joins,chance=.027){
 const both=list.filter(s=>s.shards&&!s.lv.Mineralize&&s.want?.shards>0).map(s=>[countedFinds(s,joins),s.shards.gain/(wanted(s,'shards')/s.want.hits/chance)]).filter(o=>o[0]),a=both.reduce((t,o)=>t+o[0],0),b=both.reduce((t,o)=>t+o[1],0)
 return {n:both.length,counted:a,worked:b,ok:both.length>=2&&a>=60&&Math.abs(a/b-1)<=.1}
}
if(typeof module!=='undefined'){if(typeof wanted==='undefined')globalThis.wanted=require('./log.js').wanted;module.exports={readProcs,procName,procNumber,procMinutes,panelPlace,procRows,procVerdict,procTotals,findsProven,countedFinds,procFont}}
// ── On the page ──────────────────────────────────────────────────
// `panel` on a session: {time, rows:[[name,count]], minutes, missed, where}. One pasted while a session runs waits in mineLog.loose.
let procFor=0
const procNames=()=>[...WIKI.enchants.map(e=>e.name),...WIKI.items.filter(i=>i.kind==='Utility').map(i=>i.name)]
const sessionById=id=>[...mineLog.wait,...mineLog.done].find(s=>s.id===id)
// The session a pasted panel goes to: the one you clicked, the one you are mining, or your newest. Null means keep it until your session is finished.
function procTarget(){
 const chosen=sessionById(procFor);if(chosen)return chosen
 return mineLog.run?.start?null:[...mineLog.wait,...mineLog.done].sort((a,b)=>a.id-b.id).at(-1)||null
}
function takeProcs(read,time){
 const panel={time,...read},s=procTarget();procFor=0
 const was=s?s.panel:mineLog.loose,put=v=>{const now=s&&sessionById(s.id);if(s&&!now)return;if(now){if(v)now.panel=v;else delete now.panel}else mineLog.loose=v||null;saveLog();if(current==='log'){document.activeElement?.blur?.();logPage()}}
 if(s&&mineLog.done.includes(s))openDone=s.id
 put(panel);page('log');logPage()
 document.querySelector(s?'#log [data-panel="'+s.id+'"]':'#log .logStart')?.scrollIntoView({block:'center'})
 say('Read '+panel.rows.length+(panel.rows.length===1?' enchant':' enchants')+(panel.missed?' ('+panel.missed+' couldn’t be read)':'')+(s?'. Added to your session from '+clockText(s.from)+'.':'. They go with '+(mineLog.run?.start?'the session you are in.':'your next session.')),()=>put(was))
 fillWants()
}
const procPicture=n=>{const e=WIKI.enchants.find(e=>e.name===n),i=!e&&WIKI.items.find(i=>i.name===n);return e?icon(n):i?picture('items/'+i.id)||'':''}
const procSays={fits:['Fits','dim','What luck allows for this many blocks.'],hidden:['Popups overlap','dim','It procs so often that its next popup comes while the last one is still there. They count as one, so the real number is higher.'],more:['More than expected','gain','Too many to be luck. A booster, a Lucky Heart or other levels can do that.'],fewer:['Fewer than expected','warn','Too few to be luck. A changed build or time away can do that.']}
const isEnchant=n=>WIKI.enchants.some(e=>e.name===n)
const procLine=(o,minutes)=>{const v=procSays[procVerdict(o.n,o.want,minutes)];return '<tr><td><span class="block">'+procPicture(o.name)+esc(o.name)+'</span></td><td>'+fmt(o.n)+'</td><td>'+fmt(Math.round(o.n*60/minutes))+'</td><td>'+(o.want?'about '+fmt(Math.max(1,Math.round(o.want))):'–')+'</td><td>'+(v?'<span class="'+v[1]+'" data-tiphead="'+v[0]+'" data-tip="'+v[2]+'">'+v[0]+'</span>':'')+'</td></tr>'}
const procHead='<thead><tr><th>Enchant</th><th>Procs</th><th>Per hour</th><th>Expected</th><th></th></tr></thead>'
function procBox(s){
 const p=s.panel
 if(!p)return '<div class="procs" data-panel="'+s.id+'"><button data-addprocs="'+s.id+'" data-tiphead="Enchant procs" data-tip="A screenshot of the Enchant Procs list from Exiles+. You can add it now or later, and the session counts without it too. “Reset session” in the Exiles+ editor before you mine makes the list cover exactly one session.">Add enchant procs</button></div>'
 const r=procRows(s,mineLog.joins),m=p.minutes&&minutesText(p.minutes)
 const ran=r.place==='out'&&panelTimes(p,mineLog.joins),about=r.place==='out'?'This picture shows '+m+' of other mining'+(ran&&!p.where?', most likely from '+clockText(ran[0])+' to '+clockText(ran[1]):'')+', because Exiles+ starts its list again when you change server. It is kept here, but not compared.':(r.place==='part'?'Covers '+m+' of this session. ':r.place==='long'?'Covers '+m+', so also some mining outside this session. ':'')+(r.blocks?'Expected for about '+fmt(Math.round(r.blocks/10)*10)+' blocks mined by hand'+(r.exact?'.':', at BoundCore’s own pace, because there is no /xpinfo.'):s.want?'':'Working out what to expect…')
 return '<div class="procs" data-panel="'+s.id+'"><h3>Enchant procs</h3><p>'+about+'</p>'
 +'<div class="tableScroll"><table class="logTable">'+procHead+'<tbody>'+[...r.rows].sort((a,b)=>isEnchant(b.name)-isEnchant(a.name)).map(o=>procLine(o,r.minutes)).join('')+'</tbody></table></div>'
 +(p.missed?'<p class="dim">'+p.missed+(p.missed===1?' row':' rows')+' couldn’t be read and '+(p.missed===1?'is':'are')+' left out.</p>':'')
 +'<div class="line fixes">'+(p.minutes&&(r.place!=='in'||p.where)?'<label>This picture shows<select data-where="'+s.id+'"><option value="in"'+(r.place!=='out'?' selected':'')+'>this session</option><option value="out"'+(r.place==='out'?' selected':'')+'>other mining</option></select></label>':'')+'<button data-addprocs="'+s.id+'">Use another picture</button><button data-noprocs="'+s.id+'">Remove</button></div></div>'
}
// Everything your pictures have shown so far.
function procCard(){
 const t=procTotals(counted(),mineLog.joins);if(!t.n)return ''
 const f=findsProven(counted(),mineLog.joins)
 return '<div class="card"><h2>How often your enchants proc</h2><p class="hint">From '+t.n+(t.n===1?' session':' sessions')+' with procs. Few procs are mostly luck, so this gets clearer with every session.'+(t.rows.some(o=>isEnchant(o.name)&&!o.want)?' A dash means the wiki gives no chance per block for it, so there is nothing to compare with.':'')+'</p>'+turboAll()+'<div class="tableScroll"><table class="logTable">'+procHead+'<tbody>'+t.rows.filter(o=>isEnchant(o.name)).map(o=>procLine(o,o.minutes)).join('')+'</tbody></table></div>'
 +(f.n?'<p>Archaeologist showed '+fmt(f.counted)+' shard finds, and your shards say about '+fmt(Math.round(f.worked))+'.'+(f.ok?' They agree, so the count also helps in sessions where you spent shards.':'')+'</p>':'')+'</div>'
}
const looseLine=()=>mineLog.loose?'<p>Your enchant procs are saved and go with '+(mineLog.run?.start?'this':'your next')+' session. <button class="link" data-noprocs="0">Remove</button></p>':''
function initProcs(){
 document.addEventListener('click',e=>{
  const add=e.target.closest('[data-addprocs]'),drop=e.target.closest('[data-noprocs]')
  if(add){procFor=+add.dataset.addprocs;$('shotError').textContent='';$('shotTitle').textContent='Add enchant procs';return $('shot').showModal()}
  if(drop){
   const id=+drop.dataset.noprocs,s=sessionById(id),was=s?s.panel:mineLog.loose,put=v=>{const now=sessionById(id);if(now){if(v)now.panel=v;else delete now.panel}else if(!id)mineLog.loose=v;saveLog();if(current==='log'){document.activeElement?.blur?.();logPage()}}
   put(null);say('Enchant procs removed.',()=>put(was))
  }
 })
 // Closing the window without a picture forgets which session was clicked. A picture that is being read has already taken it.
 $('shot').addEventListener('close',()=>setTimeout(()=>procFor=0,500))
 $('log').addEventListener('change',e=>{
  const s=sessionById(+e.target.dataset.where);if(!s?.panel)return
  s.panel.where=e.target.value;saveLog();e.target.blur();logPage()
 })
}
