// Live: what BoundCore Link, our own mod, writes down while you play. It fills in everything /mbqol dump did, and counts your blocks in a mining session once you press the button for one.
// ── Working it out ───────────────────────────────────────────────
// Plain functions, so `node live.test.cjs` can check them. A line of the mod is {t: time, k: kind, …}; the kinds are listed in ../mod/README.md.
const liveRules={pause:6e4,stop:3e5,least:2,blocks:50,leftover:1.02,unsold:.2,cut:.05,levels:5,back:3e4,after:6e4,seek:36e5}
// Blocks nobody sees or mines. The first version of the mod still wrote them down.
const helperBlocks=/^(barrier|light|structure_void|moving_piston)$/
const realBlocks=o=>o&&Object.fromEntries(Object.entries(o).filter(([k])=>!helperBlocks.test(k)))
const amountOf=t=>{const m=String(t).match(/^([\d,]+(?:\.\d+)?)([KMBT]?)$/i);return m?Math.round(+m[1].replaceAll(',','')*({K:1e3,M:1e6,B:1e9,T:1e12}[m[2].toUpperCase()]||1)):null}
const blankLive=()=>({file:'',pos:0,join:null,left:null,hud:null,turbo:null,pick:null,maps:null,signs:null,at:null,xp:null,sales:[],bags:[],moves:[],run:null,dirty:null,popups:{},dirtyDump:false,last:0,mine:null,bar:null,barAt:0,turboOn:false,seek:0})
const blankTurbo=()=>({n:0,ms:0,hand:0,up:0,fill:0,credit:0})
const addTo=(o,more)=>{for(const k in more||{})o[k]=(o[k]||0)+more[k]}
const sumOf=o=>Object.values(o||{}).reduce((a,b)=>a+b,0)
// Every block of a session. What a proc says it took counts, and only without such a popup what vanished close by, because that can be somebody else's.
const runBlocks=r=>sumOf(r.hand)+(r.took?sumOf(r.took):sumOf(r.along))
// The enchant or item a popup is about. Null for the ones that say something else, such as "+12 XP".
function popName(text,names){
 const t=plainText(text).toLowerCase().replace(/[^a-z' ]+/g,' ').replace(/\s+/g,' ').trim()
 return names.filter(n=>{const k=n.toLowerCase();return t===k||t.startsWith(k+' ')}).sort((a,b)=>b.length-a.length)[0]||null
}
// MineBounds gives night vision without an end inside a mine. Outside, the clock stands still. Until it was seen once, `mine` stays null and only blocks count.
function leaveMine(s,t){
 if(s.mine!==true)return
 s.mine=false;const r=s.run;if(!r)return
 r.mark=null;r.out=t
}
// The Turbo bar fills to 100% and runs empty while Turbo is on. `s` remembers the bar and `r` counts: how often it went off, for how long, and the blocks by hand meanwhile (`hand`). `up` is how far the bar filled in percent, `fill` your blocks by hand while it did, and `credit` the percent Recycle added.
function turboStep(s,e,r){
 if(e.k==='join'){s.bar=null;s.turboOn=false}
 else if(e.k==='hud'&&e.turbo){
  const v=/ready/i.test(e.turbo)?100:parseFloat(e.turbo);if(!Number.isFinite(v))return
  if(s.bar!=null&&v<s.bar){
   if(!s.turboOn&&s.bar>=90){s.turboOn=true;if(r)r.n++}
   if(s.turboOn&&r)r.ms+=Math.min(2000,e.t-s.barAt)
  }else if(v>s.bar){s.turboOn=false;if(s.bar!=null&&r)r.up+=v-s.bar}
  if(!v)s.turboOn=false
  s.bar=v;s.barAt=e.t
 }else if(e.k==='b'&&r){const n=sumOf(realBlocks(e.h));if(s.turboOn)r.hand+=n;else if(s.bar!=null)r.fill+=n}
 else if(e.k==='pop'&&r){const add=plainText(e.s).match(/^recycle\b.*?([\d.]+)% turbo/i);if(add)r.credit+=+add[1]}
}
// The pickaxe and the enchants on it, without their levels: what makes a build another build. '' when the lines hold no enchant.
const buildOf=(l,names)=>{const on=Object.keys(levelsOf(l,names));return on.length?(l.join('\n').match(/hornet-pickaxe-base:"(\w+)"/)?.[1]||'')+': '+on.sort().join(', '):''}
function levelsOf(l,names){
 const at=l?l.findIndex(x=>/weight limit/.test(plainText(x))):-1,on={};if(at<0)return on
 for(const x of l.slice(at+1)){
  if(x.includes('→'))break
  const e=enchantLine(x,names);if(e)on[e.name||e.raw]=e.level
 }
 return on
}
// Every /xpinfo of a session with the time you had been mining up to your last block, so waiting before, in between or afterwards doesn't count as time for XP.
function xpStep(s,e){
 const r=s.run;if(!r?.xps||e.t-s.xp?.time>=3000)return
 const total=e.s.match(/^• Total XP: ([\d,.]+)$/),left=e.s.match(/^• XP to next rank: ([\d,.]+)$/),n=m=>+m[1].replaceAll(',','')
 if(total)r.xps.push({time:s.xp.time,active:r.active,total:n(total),left:null})
 else if(left&&r.xps.at(-1)?.time===s.xp.time)r.xps.at(-1).left=n(left)
}
// The game ranks you up the moment you have the XP, so every rank-up tells your total too. `ends` gives the total at the end of each rank. Nothing when the rank-ups don't lead from the first rank to the last.
function xpUps(r,ranks,ends){
 const [a,b]=ranks.map(c=>c.charCodeAt(0)-65),ups=r.ups||[];return b-a===ups.length?ups.map((u,i)=>({...u,total:ends[a+i],left:1})):[]
}
// XP between the first and the last moment your total was known, and the minutes of mining between them: /xpinfo, and with `ups` your rank-ups. The /xpinfo before the session counts when it was close.
function xpMined(r,ups=[]){
 const x=r.start?.xp,l=[...(x&&x.time<r.from&&r.from-x.time<=6e5?[{...x,active:0}]:[]),...[...r.xps||[],...ups].sort((a,b)=>a.time-b.time)]
 // A full bar counts no more XP, so the moments from then on say nothing.
 while(l.length&&!l.at(-1).left)l.pop()
 const a=l[0],b=l.at(-1)
 return l.length>1&&b.total>a.total&&b.active-a.active>=liveRules.least*6e4?{gain:b.total-a.total,minutes:(b.active-a.active)/6e4}:null
}
// A session from the mod's files once more, for what an older version of BoundCore didn't count yet.
function mineAgain(lines,from,to){
 const s=blankLive();let r=null
 for(const e of lines){
  if(e.t<from)continue
  if(e.t>to+3e5||e.t>to&&e.k==='b'&&sumOf(realBlocks(e.h)))break
  s.seek=from;liveStep(s,e,[],undefined,Infinity);if(s.run)r=s.run
 }
 return r&&{turbo:s.barAt?r.turbo:null,xps:r.xps,ups:r.ups}
}
// Top Up's popup looks the same every time, so two in a row show as one. The bar knows better: whatever neither your blocks nor Recycle filled came from Top Up.
// `bar` is how many blocks fill it at your Turbo upgrade. Null when there is too little to tell, or when the upgrade in Setup can't be right.
function topUps(t,shown,bar){
 if(!t||!(t.up>=80)||!shown)return null
 const n=Math.round((t.up-t.credit)/100*bar-t.fill);return n>=shown&&n<=shown*1.4?n:null
}
// A blast says itself how many blocks it took. For one that doesn’t, `most` gives the most it can break at your level.
const popTook=(e,n,most)=>{const m=plainText(e.s).match(/(\d[\d,]*) blocks? (consumed|broken|mined|destroyed|exploded)/i);return m?+m[1].replaceAll(',',''):most(n)}
function countPop(s,e,n,most){
 // Specimen Case and Crystal Extractor tell every hit what they pay out. Only storing something is a proc of them.
 if(/^(Specimen Case|Crystal Extractor)$/.test(n)&&!/stored/i.test(plainText(e.s)))return
 // Affinity says "2x for 12 blocks" once, and then with every block how many are left.
 if(n==='Affinity'&&/ left$/i.test(plainText(e.s).trim()))return
 s.run.procs[n]=(s.run.procs[n]||0)+1
 const k=popTook(e,n,most)
 if(k){addTo(s.run.took??={},{[n]:k});s.run.sinceTook=(s.run.sinceTook||0)+k}
}
// The rule: a session only starts after you pressed the button. `seek` is when you did, 0 when you didn't. One press is for one session, and after an hour without mining it counts no more.
const liveSeeks=(s,now,most=liveRules.seek)=>!s.run&&!!s.seek&&now>=s.seek&&now-s.seek<=most
// One line of the mod. `s` is everything known so far, `names` the enchants and items that can pop up. Gives what happened: 'session' when one just ended.
function liveStep(s,e,names,most=()=>0,wait){
 // Time also passes without lines. Back in a mine after more than a moment is a new session.
 const heard=s.last,over=liveClose(s,e.t)
 if(e.k==='mine'&&e.in&&s.run?.out&&e.t-s.run.out>liveRules.back)over.push(...liveEnd(s,Math.max(s.run.out,...s.run.sales.map(o=>o.time))))
 s.last=Math.max(s.last,e.t);turboStep(s,e,s.run?.turbo)
 if(e.k==='join'){leaveMine(s,s.left?e.t:heard||e.t);s.join={time:e.t,mod:e.mod,mc:e.mc,v:e.v,blocks:e.blocks!==false};s.left=null}
 else if(e.k==='leave'){leaveMine(s,e.t);s.left=e.t}
 else if(e.k==='mine'){if(!e.in)leaveMine(s,e.t);else{s.mine=true;s.entered=e.t;if(s.run){s.run.mark=e.t;s.run.out=null}}}
 else if(e.k==='hud'){if(e.turbo)s.turbo=e.turbo;if(e.m){const [p,rank,g,h]=e.m;
  // With all XP for the next prestige collected, the game shows a 1 in that place. A prestige never goes down.
  const was=s.hud?.rank===rank&&s.hud.prestige>+p?s.hud.prestige:+p;s.hud={prestige:was,rank,gems:amountOf(g),shards:amountOf(h)};s.dirtyDump=true;if(s.run&&e.t-Math.max(s.run.last,lastSale(s.run))<=5e3)s.run.hud=s.hud}}
 else if(e.k==='pick'){
  const was=buildOf(s.run?.pick||s.pick,names),now=buildOf(e.l,names)
  if(s.run&&was&&now){
   // The rule: one enchant more than five levels up, and the session is deleted. One that had already stopped was mined with the old levels, so it is only saved early.
   const first=s.run.first||s.run.start?.lv||{},lv=levelsOf(e.l,names),big=Object.keys(lv).find(n=>first[n]>0&&lv[n]-first[n]>liveRules.levels)
   if(big&&!liveStopped(s,e.t)){s.dropped={time:e.t,name:big,by:lv[big]-first[big],minutes:s.run.active/6e4};liveNow(s)}
   else if(big||was!==now)over.push(...liveNow(s).map(r=>({...r,cut:true})))
  }
  s.pick=e.l;s.dirtyDump=true
 }
 else if(e.k==='maps'){s.maps=e.l;s.dirtyDump=true}
 else if(e.k==='face'){if(/^[\da-f]{384}$/.test(e.p))s.face=e.p}
 else if(e.k==='signs'){s.signs=e.l;s.at=e.at;s.dirtyDump=true;s.newSigns=e.t;if(e.l.some(x=>x[3].split('{}').length>12))s.board={t:e.t,l:e.l,at:e.at}}
 else if(e.k==='line'){
  if(e.s.startsWith('• '))xpStep(s,e)
  const sale=readSale(e.s+(e.h?'   [hover: '+e.h+']':''),e.t),bag=readBag(e.s,e.t)
  if(sale){
   s.sales.push(sale);s.dirtyDump=true
   if(s.run){s.run.sales.push({time:e.t,items:sale.items,before:runBlocks(s.run)});s.run.since=s.run.sinceTook=0}
   s.dirty=false;s.carry=0;s.sold=e.t
  }else if(bag){s.bags.push(bag);s.dirtyDump=true}
  else if(e.s==='XP Info'){
   // Several can come in at once when BoundCore wasn't open. The older ones go into your XP chart too.
   if(s.xp?.lines.length>2)s.infos=[...(s.infos||[]),s.xp].slice(-60)
   s.xp={time:e.t,lines:[e.s]}
  }
  else if(s.xp&&e.t-s.xp.time<3000&&/^(•|Melee|Ranged|Magic|Hunting)/.test(e.s)){s.xp.lines.push(e.s);s.dirtyDump=true}
  else{
   let m
   if(m=e.s.match(/^You ranked up to (\S{1,2})\.$/)){s.moves.push({time:e.t,kind:'rank',to:m[1]});if(s.run)(s.run.ups??=[]).push({time:e.t,active:s.run.active})}
   else if(m=e.s.match(/^You reached \S{1,3} Prestige (\d+)\.$/))s.moves.push({time:e.t,kind:'prestige',to:+m[1]})
   else if(m=e.s.match(/^\S (Teleporting to|Flying to|Teleported to the top of) (.+?)\.{3}$/))s.moves.push({time:e.t,kind:m[1].startsWith('Teleported')?'top':'go',to:m[2]==='?'?'':m[2]})
  }
 }
 else if(e.k==='pop'){
  const n=popName(e.s,names)
  if(n&&s.run)countPop(s,e,n,most)
  // The first proc can be there a moment before its block, and the block is what starts a session.
  else if(n&&liveSeeks(s,e.t,wait))s.early=[...(s.early||[]).filter(p=>e.t-p.e.t<=2000),{e,n}]
  // Without a session its blocks still end up in your next sale.
  else if(n)s.carry=(s.carry||0)+popTook(e,n,most)
  // Kept for later: what other popups say, with the digits taken out.
  const key=e.s.replace(/\d[\d,.]*/g,'#').slice(0,60);if(key in s.popups||Object.keys(s.popups).length<150)s.popups[key]=(s.popups[key]||0)+1
 }
 else if(e.k==='b'){
  e={...e,h:realBlocks(e.h),a:realBlocks(e.a),o:realBlocks(e.o)}
  const mine=sumOf(e.h),along=sumOf(e.a)
  if(mine&&liveSeeks(s,e.t,wait)){const from=Math.max(s.ended||0,s.sold||0,s.seek,e.t-1000);s.seek=0;s.run={from,last:from,mark:from,out:null,active:0,hand:{},along:{},others:0,groups:{},alone:{hand:0,along:0},back:0,procs:{},turbo:blankTurbo(),exact:+(s.join?.mod||'').split('.')[1]>=4,xps:[],sales:[],clean:s.dirty===false,carried:s.carry||0,mined:s.mined||0,since:0,start:null};for(const p of s.early||[])if(e.t-p.e.t<=2000)countPop(s,p.e,p.n,most);s.early=[]}
  const r=s.run
  if(r){
   // Whoever still breaks blocks is still mining, whatever became of the night vision.
   if(mine&&r.out&&e.t-r.out>2000)r.out=null
   if(mine){const gap=r.mark?e.t-r.mark:Infinity;r.active+=gap<=liveRules.pause?gap:1000;r.last=r.mark=e.t;r.pick=s.pick;r.first??=s.pick&&levelsOf(s.pick,names);r.hud??=s.hud}
   addTo(r.hand,e.h);addTo(r.along,e.a);r.others+=sumOf(e.o);r.back+=e.x||0;r.since+=mine+along;r.sinceTook=(r.sinceTook||0)+mine
   for(const g of e.g||[])r.groups[g]=(r.groups[g]||0)+1
   // Only without anybody near is it certain whose block an explosion took.
   if(!e.p&&!e.o){r.alone.hand+=mine;r.alone.along+=along}
  }
  else s.carry=(s.carry||0)+mine
  if(mine){s.dirty=true;s.mined=e.t}
 }
 return over
}
// When a session stops, the rules: night vision is gone for half a minute, or a minute went by without a block. Never because of a sale.
const liveStopped=(s,now)=>{const r=s.run;return !r?0:r.out&&s.mine===false?now-r.out>liveRules.back?r.out:0:now-r.last>liveRules.pause?r.last:0}
// A stopped session stays open for the sale and /xpinfo that belong to it, five minutes at most.
const lastSale=r=>{const t=Math.max(0,...r.sales.map(o=>o.time));return t>r.last?t:0}
const liveCloses=(s,stop)=>{const r=s.run,sold=lastSale(r),end=stop+liveRules.stop;return sold?Math.min(end,Math.max(stop+(r.out?liveRules.back:liveRules.pause),sold)+liveRules.after):end}
function liveOver(s,now){
 const stop=liveStopped(s,now);if(!stop)return false
 if(now>liveCloses(s,stop))return true
 const sold=lastSale(s.run);return !!sold&&s.xp?.time>=sold&&s.xp.lines.length>1&&now-s.xp.time>2000
}
// What a stopped session is still waiting for, and when it is saved.
function liveWaits(s,now){
 const stop=liveStopped(s,now);if(!stop)return ''
 if(!liveKeeps(s.run))return 'This one is too short to be saved. It takes '+liveRules.least+' minutes of mining and '+liveRules.blocks+' blocks by hand.'
 const left=Math.max(0,liveCloses(s,stop)-now),n=Math.ceil(left/6e4),when=left<=6e4?'in less than a minute':'in about '+n+' minutes'
 return lastSale(s.run)?'You sold your blocks. Saves '+when+', or right away once you type /xpinfo.':'Waiting for your sale. Saves '+when+', also without one.'
}
// `now` can be the clock, too.
const liveClose=(s,now)=>s.run&&liveOver(s,now)?liveEnd(s,Math.max(liveStopped(s,now),...s.run.sales.map(o=>o.time))):[]
const liveKeeps=r=>r.active>=liveRules.least*6e4&&sumOf(r.hand)>=liveRules.blocks
// Ends the session right now: you pressed the button, or put other enchants on your pickaxe.
const liveNow=s=>s.run?liveEnd(s,Math.max(s.run.last,...s.run.sales.map(o=>o.time))):[]
function liveEnd(s,end){
 const r=s.run;s.run=null;s.ended=end
 // What you haven't sold ends up in the first sale of your next session.
 s.carry=(s.carry||0)+(r.took?r.sinceTook:r.since)
 return liveKeeps(r)&&r.start?[{...r,end}]:[]
}
// Why the gems of a session can't be used, or '' when every block was sold inside it.
function gemGap(r){
 const all=runBlocks(r);if(!r.sales.length)return 'you hadn’t sold your blocks yet.'
 if(!r.clean&&(r.carried>r.sales[0].items*liveRules.cut||r.sales[0].items>r.sales[0].before*liveRules.leftover))return 'your first sale also held blocks from before this session.'
 return (r.took?r.sinceTook:r.since)>all*(r.cut?liveRules.cut:liveRules.unsold)?'you mined on after your last sale.':''
}
// What the mod knows, written the way /mbqol dump does, so both go through the same reader.
function liveDump(s){
 const clock=t=>new Date(t).toTimeString().slice(0,8)
 return ['Exiles+ sample dump, '+clock(s.last),'','== NEARBY ENTITIES ==',...(s.signs||[]).map(([x,y,z,text])=>'[text_display at '+x+' '+y+' '+z+'] '+text),'','== WHERE YOU ARE ==',s.at?'x='+s.at[0]+' y='+s.at[1]+' z='+s.at[2]:'',
  '','== YOUR ITEMS ==',...(s.pick?['[slot 0, in hand] pickaxe',...s.pick.map(l=>'    '+l)]:[]),...(s.maps||[]).flatMap((m,i)=>['[slot '+(i+1)+'] paper',...m.map(l=>'    '+l)]),...(s.maps&&!s.pick&&!s.maps.length?['[slot 1] nothing']:[]),
  '','== PARSED HUD ==',s.hud?'prestige='+s.hud.prestige+' rank='+s.hud.rank+' gems='+s.hud.gems+' shards='+s.hud.shards:'',
  '','== RECENT MESSAGES ==',...(s.xp?s.xp.lines.map(l=>clock(s.xp.time)+' [SYSTEM] '+l):[]),''].join('\n')
}
// ── The pet you have out ──
// The mod writes down every pet within 12 blocks, without saying whose it is. Yours keeps coming back next to you, but it can be out of sight for up to half a minute, and other players' pets walk past.
// near: how close a pet has to come once before a new one or a higher level counts. The rest is how long it has to stay, in ms, while the one from before is gone.
const petRules={near:5,own:6e3,up:9e3,fresh:2e4,away:6e4}
// `out` is the pet that was out before ({id, level} or null), `own` the levels of your pets, `most` the highest level you can have. `s.pets` remembers since when `out` is gone and which other pet (`cand`) is there instead.
// Gives null while nothing changed, {out} for another pet or level, {ask} for one you never entered, {away:true} when none is with you any more.
function petStep(s,e,{out,own,most,pets}){
 const w=s.pets??={gone:0,cand:null}
 if(e.k==='join'||e.k==='leave'){w.gone=0;w.cand=null;return null}
 if(e.k==='signs'){
  const seen=e.l.map(([x,y,z,text])=>{const p=petSign(text,pets);return p&&{...p,away:Math.hypot(x-e.at[0],y-e.at[1],z-e.at[2])}}).filter(p=>p&&p.level<=most)
  if(out&&seen.some(p=>p.id===out.id&&p.level===out.level)){w.gone=0;w.cand=null;return null}
  if(out)w.gone||=e.t
  const mine=p=>own[p.id]===p.level,p=seen.find(p=>p.id===w.cand?.id)||seen.sort((a,b)=>mine(b)-mine(a)||a.away-b.away)[0]
  w.cand=!p?null:w.cand?.id===p.id?{...w.cand,level:p.level,near:Math.min(w.cand.near,p.away)}:{id:p.id,level:p.level,near:p.away,since:e.t}
 }
 const c=w.cand
 if(!c)return out&&w.gone&&e.t-w.gone>=petRules.away?(w.gone=0,{away:true}):null
 const now={id:c.id,level:c.level},had=own[c.id]||0,close=c.near<=petRules.near,stays=e.t-c.since
 if(had===c.level)return close||stays>=petRules.own?(w.gone=0,w.cand=null,{out:now}):null
 if(!close||stays<(had&&c.id===out?.id&&c.level>had?petRules.up:petRules.fresh))return null
 // Pets never lose a level, so a lower one than you entered is somebody else's or a typing mistake. That is for you to say.
 return had&&c.level>had?(w.gone=0,w.cand=null,{out:now}):{ask:now}
}
if(typeof module!=='undefined'){if(typeof readSale==='undefined')Object.assign(globalThis,require('./game.js'));module.exports={petStep,petRules,liveSeeks,topUps,liveNow,xpUps,levelsOf,buildOf,liveWaits,mineAgain,xpMined,liveStep,liveClose,liveDump,gemGap,popName,blankLive,sumOf,amountOf,liveRules}}
// ── Keeping it ───────────────────────────────────────────────────
// boundCoreLive: how far the mod's files were read, the newest of everything, and the session that is running.
const liveKey='boundCoreLive'
let live=blankLive(),liveReady=false,liveFound=false
const saveLive=()=>{try{localStorage[liveKey]=JSON.stringify(live)}catch{}}
// The game writes a line at least every second while you mine, but none while you stand still. Without a "leave" you are still in.
const liveOn=()=>!!live.join&&!live.left&&live.last>=live.join.time&&liveNew
// A game that crashed leaves no "leave" behind, so a file only counts as open when something came in since this app started.
let liveNew=false
const liveNames=()=>procNames()
const liveMost=n=>{const e=WIKI.enchants.find(e=>e.name===n);return e?mostBlocks(e,+lv(n)||1):0}
function takeLive(d){
 if(d.done){liveFound=d.found;const first=!liveReady;liveReady=true;if(first){settleLive();redrawLive();catchUp().then(mendOld).catch(console.error)}desk.liveFrom({file:live.file,pos:live.pos,quiet:true});return}
 liveFound=true
 // Another file is another start of the game.
 if(d.file!==live.file&&live.join&&!live.left){leaveMine(live,live.last);live.left=live.last}
 const ended=[]
 for(const line of d.text.split('\n')){
  if(!line)continue
  let e;try{e=JSON.parse(line)}catch{continue}
  try{
   takePet(e)
   const ran=live.run;ended.push(...liveStep(live,e,liveNames(),liveMost))
   if(live.run&&live.run!==ran&&liveReady)say('Your mining session has started.')
   // The start of a session needs your rank and pickaxe, which come in right after you join.
   if(live.run&&!live.run.start&&live.hud&&live.pick){live.run.start=liveSnap(live.run.from);
    // Blocks you mined after the last /xpinfo belong to the session before, so that one can't be the start of this one.
    if(live.run.start.xp?.time<live.run.mined)live.run.start.xp=null}
   for(const r of ended.splice(0))keepLive(r)
  }catch(x){console.error(x)}
 }
 live.file=d.file;live.pos=d.pos;if(liveReady||Date.now()-live.last<6e4)liveNew=true
 // While catching up, the pages only have to be right at the end.
 if(!d.more)settleLive()
 saveLive();desk.liveFrom({file:live.file,pos:live.pos});if(!d.more)redrawLive()
}
// Sessions from before Turbo and the time between two /xpinfo were counted get them from the mod's files.
async function catchUp(){
 const old=()=>[...mineLog.wait,...mineLog.done].filter(s=>s.live&&s.live.turbo?.up==null),run=()=>live.run&&!live.run.turbo?live.run:null,from=Math.min(...old().map(s=>s.from),run()?.from??Infinity)
 if(!Number.isFinite(from)||!desk.liveBar)return
 const lines=await desk.liveBar(from);let found=false
 for(const s of old()){const r=mineAgain(lines,s.from,s.id);if(!r)continue;if(r.turbo){s.live.turbo=r.turbo;const row=s.panel?.live&&s.panel.rows.find(o=>o[0]==='Top Up'),n=row&&topUps(r.turbo,row[1],turboSteps[+(s.turbo??state.turboTier)||0].bar);if(n)row[1]=n}const raw=s.xp;fairXp(s,{...r,from:s.from,start:s.start});if(raw&&s.xp===raw&&r.xps?.length&&raw.minutes*6e4>r.xps.at(-1).time-s.from)s.xp={...raw,minutes:Math.min(raw.minutes,r.xps.at(-1).active/6e4+(s.rest||0))};found=true}
 const r=run();if(r){const again=mineAgain(lines,r.from,live.last);if(again?.turbo)r.turbo=again.turbo;if(again)r.xps=again.xps}
 if(found)saveLog();if(found||r){saveLive();redrawLive()}
}
// Once, for what versions before 1.42 got wrong in saved sessions. The mod's files hold what really happened. A session whose file is gone only loses the count that says nothing.
async function mendOld(){
 if(mineLog.mended>=42)return
 mendTrails();setTrails()
 // The pickaxe you wear, with the enchants that were missing on it.
 if(live.pick&&live.hud){live.dirtyDump=true;settleLive()}
 const all=()=>[...mineLog.wait,...mineLog.done],known=liveNames()
 for(const id of all().filter(s=>s.live&&desk.recording&&(!s.xp||s.lv.Overclock||s.panel?.live&&s.panel.rows.some(r=>r[0]==='Affinity'))).map(s=>s.id)){
  const at=all().find(s=>s.id===id),lines=(await desk.recording(at.from,id)).map(l=>{try{return JSON.parse(l)}catch{}}).filter(Boolean)
  // Reading takes a moment, and you can answer or delete a session meanwhile.
  const s=all().find(s=>s.id===id);if(s)mendSession(s,lines,known)
 }
 mineLog.mended=42;saveLog();redrawLive();fillWants()
}
// The last /xpinfo before a session, unless you mined after it.
function infoBefore(lines,from){
 let x=null
 for(const e of lines){
  if(e.t>=from)break
  if(e.k==='b'&&sumOf(realBlocks(e.h)))x=null
  if(e.k!=='line')continue
  const total=e.s.match(/^• Total XP: ([\d,.]+)$/),left=e.s.match(/^• XP to next rank: ([\d,.]+)$/)
  if(total)x={time:e.t,total:chatNumber(total[1]),left:null};else if(left&&x)x.left=chatNumber(left[1])
 }
 return x
}
function mendSession(s,lines,known){
 const rows=s.panel?.live&&s.panel.rows,row=rows&&rows.find(r=>r[0]==='Affinity'),inside=lines.filter(e=>e.t>=s.from-2000&&e.t<=s.id)
 if(row){row[1]=inside.filter(e=>e.k==='pop'&&popName(e.s,known)==='Affinity'&&!/ left$/i.test(e.s.trim())).length;if(!row[1])s.panel.rows=rows.filter(r=>r!==row)}
 if(!inside.length)return
 // Enchants with a bonus from Overclock were missing. The right pickaxe is the newest one that has all the others.
 if(s.lv.Overclock){
  const has=lv=>Object.keys(s.lv).every(n=>lv[n]),picks=lines.filter(e=>e.k==='pick'&&e.t<=s.id).map(e=>levelsOf(e.l,known)).filter(has),lv=picks.at(-1),more=lv&&Object.keys(lv).filter(n=>!s.lv[n]&&get(n))
  if(more?.length){s.lv={...s.lv,...Object.fromEntries(more.map(n=>[n,lv[n]]))};if(s.end)s.end.lv={...s.lv};if(s.start)s.start.lv={...Object.fromEntries(more.filter(n=>picks[0][n]).map(n=>[n,picks[0][n]])),...s.start.lv};delete s.want}
 }
 if(!s.xp){
  const r=mineAgain(lines,s.from,s.id);if(r)fairXp(s,{...r,from:s.from,start:{xp:infoBefore(lines,s.from)}})
  const missing=xpGap(s);if(missing)s.notes.push(missing)
 }
}
// Your prestige can still be on its way to the rest of BoundCore, so the highest level goes by what the mod said last.
function takePet(e){
 const p=petNow(),r=petStep(live,e,{out:p,own:state.pets||{},most:petLevel(live.hud?.prestige??state.prestige),pets:WIKI.pets});if(!r)return
 const name=petById((r.out||r.ask||p).id).name
 if(r.ask){
  if(game.no.includes(r.ask.id+r.ask.level)||game.ask?.id===r.ask.id&&game.ask.level===r.ask.level)return
  game.ask=r.ask;saveGame()
 }else if(r.away){
  // One you picked by hand and the mod never saw stays: pets can be hidden in the game's settings.
  if(state.petOut.by==='you')return
  state.petOut=null;persist()
 }else{
  const up=ownPet(r.out.id)!==r.out.level
  if(up)state.pets={...state.pets,[r.out.id]:r.out.level}
  state.petOut={id:r.out.id,time:up&&p?.id===r.out.id?state.petOut.time:e.t,by:'mod'};persist()
  if(liveReady)say(up?name+' is level '+r.out.level+' now.':name+' is out now.')
 }
 if(liveReady)redrawPet()
}
// The dump only has the time of day, so the day of an older /xpinfo is put back.
const liveParsed=(s=live)=>{const d=parseDump(liveDump(s),s.last,dumpKnown());if(d?.xp&&s.xp)d.xp.time=s.xp.time;return d}
const liveSnap=(time,s)=>({...snapshot({...liveParsed(s),time}),time})
function readBoard(prices,time){
 const before=lastBoard()?.time||0
 if(prices&&addPrices(prices,time,[],[],true)&&time-before>6e5&&liveReady)say('Market updated from the price board.')
}
// Every /xpinfo from before the newest one, as if BoundCore had been open.
function oldInfos(){
 const l=live.infos||[];live.infos=[];if(!l.length)return
 const log=statLog().slice(),had=log.length
 for(const x of l){
  const o=liveParsed({...live,xp:x})?.xp,before=o&&log.findLast(s=>s.time<o.time);if(!o||log.some(s=>s.total===o.total&&Math.abs(s.time-o.time)<6e5)||before?.total===o.total)continue
  const spot=placeXp(o,before?.prestige??+state.prestige,before);if(!spot.sure||before&&spot.prestige<before.prestige||log.some(s=>s.time>o.time&&s.prestige<spot.prestige))continue
  log.push({time:o.time,prestige:spot.prestige,rank:spot.rank,total:o.total,left:o.left,skills:o.skills});log.sort((a,b)=>a.time-b.time)
 }
 if(log.length>had)state.stats=log
}
// Hands the newest pickaxe, money, prices and sales to the rest of BoundCore.
function settleLive(){
 if(live.face)wearFace(live.face)
 if(live.moves.length){addMoves(live.moves);live.moves=[];saveLog()}
 // The price board in Wardenfall, also when you were already somewhere else by the time this app read it.
 const board=live.board&&live.board.t!==live.newSigns&&live.board;live.board=null
 if(board){readBoard(liveParsed({...live,signs:board.l,at:board.at,last:board.t})?.prices,board.t);persist()}
 if(!live.dirtyDump||!live.hud)return
 const d=liveParsed();if(!d)return
 oldInfos()
 // Signs count once, at the time you saw them. Away from them their prices get old.
 if(live.newSigns)readBoard(d.prices,live.newSigns)
 live.newSigns=0;d.prices={}
 d.live=true;d.sales=live.sales;d.bags=live.bags;live.sales=[];live.bags=[];live.dirtyDump=false
 if(!d.pick||!Object.keys(d.pick.levels).length)d.pick=null
 const shows=()=>JSON.stringify([state.build,state.build.map(n=>state.lv[n]),state.cap]),before=shows(),saves=state.saves.length
 applyDump(d);sync();persist();saveGame();setupBar();checkPrices(true)
 if(shows()===before)return
 // The rows of the Pickaxe Builder go by their place in the build, so they have to follow at once. Not between press and release.
 const draw=()=>{if(current!=='builder')return;if(livePressed)setTimeout(draw,100);else keepPlace($('builder'),()=>render(true))};draw()
 if(liveReady&&state.saves.length>saves)say('Your pickaxe changed in the game. The build you had here is under Saved builds.')
}
// The hourly numbers take `rest` off the minutes, so it is put on top of the time you mined for this XP.
function fairXp(o,r){
 const same=o.start?.prestige===o.end?.prestige&&o.ranks[0]<=o.ranks[1],x=same&&xpMined(r,xpUps(r,o.ranks,rankEnds[o.prestige]));if(!x)return
 o.xp={gain:x.gain,minutes:x.minutes+o.rest};const all=o.minutes-o.rest
 if(x.minutes<all*.85-1)o.notes.push('Rank XP is from '+Math.round(x.minutes)+' of those '+Math.round(all)+' minutes of mining, the part between two moments when BoundCore knew your total.')
}
// Why the XP of a session is missing, or ''.
const xpGap=o=>o.xp||o.notes.some(n=>/rank XP/.test(n))?'':'Rank XP is left out, because '+(o.start?.prestige!==o.end?.prestige?'you prestiged.':'BoundCore only knows it from /xpinfo and from your rank-ups, and there weren’t two of them far enough apart. Type /xpinfo right before you mine and once more at the end.')
function keepLive(r){
 settleLive()
 // After a switch, the pickaxe and money are the ones from your last block, before the new enchants.
 const end=liveSnap(r.end,r.cut?{...live,pick:r.pick||live.pick,hud:r.hud||live.hud}:live),o=makeSession(r.start,end),hand=sumOf(r.hand),along=sumOf(r.along),gap=gemGap(r)
 // The mod saw every sale, so the exact amounts count.
 const exact=between(r.start,end,raisePrice,{sales:mineLog.sales,bags:mineLog.bags,whole:true},true)
 Object.assign(o,exact,{unsold:null,slip:0,rest:Math.max(0,Math.min(o.minutes-1,+(o.minutes-r.active/6e4).toFixed(2)))})
 fairXp(o,r)
 o.live={hand,along,others:r.others,back:r.back,alone:r.alone,blocks:Object.fromEntries([...new Set([...Object.keys(r.hand),...Object.keys(r.along)])].map(b=>[b,[r.hand[b]||0,r.along[b]||0]])),groups:r.groups,took:r.took,turbo:r.turbo}
 const pet=petNow(),gives=pet&&pet.time<=o.from&&{'Shard Find Amount':'shards','Double Mining XP Chance':'xp'}[petById(pet.id).ability];if(gives)o.petLift={k:gives,by:1+petById(pet.id).values[pet.level-1]/100,name:petById(pet.id).name}
 const missing=xpGap(o);if(missing)o.notes.push(missing)
 if(gap&&o.gems){o.noGems=true;o.notes.push('Gems are left out, because '+gap)}
 const rows=Object.entries(trueProcs(r)).filter(o=>o[1]).sort((a,b)=>b[1]-a[1]);if(rows.length)o.panel={time:r.end,rows,minutes:null,missed:0,where:'in',live:true}
 live.dropped=null
 // Read twice, it still counts once.
 if([...mineLog.wait,...mineLog.done].some(s=>s.live&&s.from===o.from))return
 mineLog.wait=[...mineLog.wait,o].slice(-20);setTrails();setLifts();saveLog();putAway(true);fillWants()
 if(r.cut&&liveReady)say('Your pickaxe changed, so your session was ended and saved.')
}
// The button. Too short a session is dropped, the same as when it ends by itself.
function endLive(){
 if(!live.run)return
 const ended=liveNow(live);for(const r of ended)keepLive(r)
 saveLive();redrawLive();say(ended.length?'Session ended and saved.':'Session ended. It was too short to be saved.')
}
const endButton=()=>'<button data-endlive data-tiphead="End session" data-tip="Saves this session now. Sell and type /xpinfo first, or its gems and XP may be left out. For another one, press “Look for a mining session” again.">End session</button>'
// The button for a session, and what it says while it looks for your mining.
const seekButton=()=>liveSeeks(live,Date.now())?'<button data-seek="0">Cancel</button>':'<button class="primary" data-seek="1" data-tiphead="Look for a mining session" data-tip="BoundCore waits for you to mine. The session starts with the next block you break. One press is for one session.">Look for a mining session</button>'
// Blocks you mined before would be in your first sale, and then the gems of the session can't be told apart.
const seekSell=()=>live.carry>0&&live.dirty?'<p><b>Sell your blocks before you start.</b> You still have some from before, and with those in your first sale the gems of the session are left out.</p>':''
const seekText=()=>liveSeeks(live,Date.now())?'<p>'+(liveOn()?'Break a block and your session starts.':'Join MineBounds and break a block. Then your session starts.')+' BoundCore stops looking an hour after you pressed the button.</p>'+seekSell():''
const seekCard=(more='')=>{const on=liveSeeks(live,Date.now());return '<div class="card logStart'+(on?' on':'')+'"><div class="line head"><h2 class="seeking">'+(on?'<i class="pulse"></i>Looking for your mining…':'No session running')+'</h2><div class="inline">'+seekButton()+more+'</div></div>'+(on?seekText():'<p>Press the button and start mining. The session starts with the first block you break after that, and nothing from before counts.</p>'+seekSell())+'<p>'+liveHow+'</p><p>Type /xpinfo before and after if you want your XP measured.</p></div>'}
function seekLive(on){
 live.seek=on?Date.now():0;live.early=[];if(on)live.dropped=null
 saveLive();putAway();redrawLive()
}
// A session of the mod counts by itself when nothing about it looks odd. The others wait for you in the Mining log.
function countLive(){
 const ok=mineLog.wait.filter(s=>s.live&&checked(s)&&s.want.hits>0&&doubtsAbout(s,counted()).every(o=>o.k==='none'));if(!ok.length)return
 for(const s of ok){const {open,pickMine,start,end,slip,...rest}=s;mineLog.done=[...mineLog.done,{...rest,mines:minesOf(s)}].sort((a,b)=>a.id-b.id).slice(-300)}
 mineLog.wait=mineLog.wait.filter(s=>!ok.includes(s));saveLog();putAway(true)
 say(ok.length===1?'Your session of '+minutesText(sessionHours(ok[0],'gems')*60)+' is in the Mining log.':ok.length+' sessions are in the Mining log.')
}
// ── The page ─────────────────────────────────────────────────────
const liveBlock=id=>names.find(n=>n.toLowerCase().replaceAll(' ','_')===id)||id.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase())
const liveCube=n=>typeof cube==='function'?cube(n):''
const liveHomeLine=()=>liveOn()?'<b>Connected to Minecraft.</b> '+(live.run?'You broke '+fmt(sumOf(live.run.hand))+' blocks by hand in this session.':liveSeeks(live,Date.now())?'Break a block and your session starts.':'No session is running.'):''
// How often Turbo went off, and how often that is per hour of mining.
const turboPace=(t,minutes)=>fmt(Math.round(t.n*60/minutes))+' per hour'
const turboLine=s=>{const t=s.live.turbo;return t?'<p>Turbo went off <b>'+fmt(t.n)+'</b> '+(t.n===1?'time':'times')+(t.n?', '+turboPace(t,mainSpan(s))+'. About '+fmt(t.hand)+' of your blocks by hand came from it':'')+'.</p>':''}
const liveBlockLine=s=>'<p>The mod counted <b>'+fmt(s.live.hand)+'</b> blocks by hand'+(s.live.took?', and your procs up to <b>'+fmt(sumOf(s.live.took))+'</b> more':'')+'.'+(s.blocks?' Your treasure map counted '+fmt(s.blocks)+', with the ones your enchants broke.':'')+'</p>'+turboLine(s)
const liveMinutes=r=>Math.max(r.active,1000)/6e4
const liveHow='A session stops when you leave the mine or don’t break a block for a minute. Selling never stops it, and a sale in the first five minutes afterwards still counts.</p><p>Putting other enchants on your pickaxe or pressing End session ends it at once.</p><p><b>If you upgrade one enchant by more than 5 levels in total, the session is deleted.</b> Press End session before a big upgrade to keep it.'
// Stays until your next session is saved, because you are in the game when it happens.
const droppedNote=()=>live.dropped?'<div class="card"><p class="warn"><b>Session deleted.</b> At '+clockText(live.dropped.time)+' '+esc(live.dropped.name)+' had gone up '+live.dropped.by+' levels in one session, and more than '+liveRules.levels+' deletes it. It had '+minutesText(live.dropped.minutes)+' of mining. For a new one, press “Look for a mining session” again.</p></div>':''
const liveLogCard=()=>{
 if(!live.run)return droppedNote()+seekCard('<button data-page="live">Open Live</button>')
 const stopped=liveStopped(live,Date.now())
 return droppedNote()+'<div class="card logStart'+(stopped?'':' on')+'"><div class="line head"><h2>'+'Session '+(stopped?'stopped':'running')+', '+minutesText(liveMinutes(live.run))+' of mining'+'</h2><div class="inline">'+endButton()+'<button data-page="live">Open Live</button></div></div><p>'+(stopped?'<b>'+liveWaits(live,Date.now())+'</b></p><p>':'')+(live.run.turbo?.n?'Turbo went off <b>'+fmt(live.run.turbo.n)+'</b> '+(live.run.turbo.n===1?'time':'times')+', '+turboPace(live.run.turbo,liveMinutes(live.run))+'. ':'')+liveHow+'</p><p>Type /xpinfo before and after if you want your XP measured.</p></div>'
}
const liveTile=(v,name,text)=>'<div class="card real"><h3>'+name+'</h3><strong>'+v+'</strong><p>'+text+'</p></div>'
function liveBlocksTable(blocks){
 const rows=Object.entries(blocks).sort((x,y)=>y[1]-x[1]),all=sumOf(blocks)
 return '<div class="tableScroll"><table class="logTable"><thead><tr><th>Block</th><th>By hand</th><th>Share</th></tr></thead><tbody>'+rows.slice(0,14).map(([b,n])=>'<tr><td>'+esc(liveBlock(b))+'</td><td>'+fmt(n)+'</td><td>'+(100*n/all).toFixed(1)+'%</td></tr>').join('')+'</tbody></table></div>'
}
// What went off in this session, the most frequent first: how often, and how often per hour of mining.
function liveProcs(r){
 const h=60/liveMinutes(r),list=Object.entries(trueProcs(r)).sort((a,b)=>b[1]-a[1]),enchant=n=>WIKI.enchants.some(e=>e.name===n)
 const table=(title,rows)=>{const took=rows.some(([n])=>r.took?.[n]);return rows.length?'<div class="card"><h2>'+title+'</h2><div class="tableScroll"><table class="logTable"><thead><tr><th>Name</th><th>Procs</th><th>Per hour</th>'+(took?'<th>Blocks, at most</th>':'')+'</tr></thead><tbody>'+rows.map(([n,k])=>'<tr><td><span class="block">'+procPicture(n)+esc(n)+'</span></td><td><b>'+fmt(k)+'</b></td><td>'+fmt(Math.round(k*h))+'</td>'+(took?'<td>'+(r.took[n]?fmt(r.took[n]):'')+'</td>':'')+'</tr>').join('')+'</tbody></table></div></div>':''}
 return table('Enchant procs',list.filter(([n])=>enchant(n)))+table('Item procs',list.filter(([n])=>!enchant(n)))
}
function turboAll(){
 const l=mineLog.done.filter(s=>s.live?.turbo);if(!l.length)return ''
 const n=l.reduce((t,s)=>t+s.live.turbo.n,0),minutes=l.reduce((t,s)=>t+mainSpan(s),0)
 return '<p>Turbo went off <b>'+fmt(n)+'</b> '+(n===1?'time':'times')+', '+turboPace({n},minutes)+'.</p>'
}
// Everything your live sessions have counted so far, and what the simulation makes of the same mining.
function liveLearned(){
 const list=mineLog.done.filter(s=>s.live);if(!list.length)return ''
 const hand=list.reduce((t,s)=>t+s.live.hand,0)
 return '<div class="card"><h2>All live sessions together</h2><p class="earned"><b>'+fmt(hand)+'</b> blocks by hand in '+list.length+(list.length===1?' session':' sessions')+'</p>'
 +'<p class="hint">These are counted, not guessed. BoundCore’s own estimates don’t change because of them yet.</p></div>'+findCard()+procCard()
}
// The counts to show: every enchant on your pickaxe from 0 and the popups. Before 0.4 the mod missed popups that took the place of one that looks the same, so then Top Up comes from the bar.
const trueProcs=r=>{const n=r.exact?null:topUps(r.turbo,r.procs['Top Up'],turboSteps[+state.turboTier||0].bar);return {...Object.fromEntries(Object.keys(r.start?.lv||{}).map(n=>[n,0])),...r.procs,...(n&&{'Top Up':n})}}
// The session in the right column of Home.
function sessionHome(){
 const r=live.run,row=(name,value,art='')=>'<div class="row">'+art+'<span>'+name+'</span><b>'+value+'</b></div>'
 if(!r){const last=mineLog.done.findLast(s=>s.live);return sideBox('homeSession','data-page="live"','Mining session',liveSeeks(live,Date.now())?'looking':'','<p>'+(!live.join?'Needs the BoundCore Link mod.':liveSeeks(live,Date.now())?(liveOn()?'Break a block and it starts.':'Join MineBounds and break a block.'):'None running.')+(last?' Your last one: '+fmt(last.live.hand)+' blocks by hand in '+minutesText(Math.max(1,last.minutes-(last.rest||0)))+'.':'')+'</p>'+(live.join?'<div class="line">'+seekButton()+'</div>':''))}
 const m=liveMinutes(r),h=60/m,stopped=liveStopped(live,Date.now()),sold=mineLog.sales.filter(s=>s.time>r.from),procs=Object.entries(trueProcs(r)).filter(([n])=>WIKI.enchants.some(e=>e.name===n)).sort((a,b)=>b[1]-a[1])
 return sideBox('homeSession','data-page="live"','Mining session',(stopped?'stopped, ':'')+minutesText(m),row('Blocks by hand',fmt(sumOf(r.hand)))+(r.took?row('Blocks from procs',fmt(sumOf(r.took))):row('Per hour',logAmount(sumOf(r.hand)*h)))+(r.turbo?row('Turbo',fmt(r.turbo.n)+' <small>'+fmt(Math.round(r.turbo.n*h))+'/h</small>'):'')+row('Gems from sales',logAmount(sold.reduce((t,s)=>t+s.total,0)))
 +(procs.length?'<h3>Enchant procs</h3><div data-list="procs">'+procs.slice(0,10).map(([n,k])=>row(n,fmt(k)+' <small>'+logAmount(k*h)+'/h</small>',procPicture(n))).join('')+'</div>':''))
}
function livePage(){
 const box=$('live'),on=liveOn(),r=live.run,j=live.join
 const status=on?'<div class="card logStart on"><div class="line head"><h2 class="liveState linked">'+toolIcon('live')+'Connected to Minecraft</h2><span class="dim">'+(live.hud?'Prestige '+live.hud.prestige+', rank '+live.hud.rank:'')+(live.turbo?' · Turbo '+esc(live.turbo):'')+(live.mine===true?' · in a mine':live.mine===false&&(!live.run||liveStopped(live,Date.now()))?' · not in a mine':'')+'</span></div><p>'+(live.hud?'<b>'+logAmount(live.hud.gems)+'</b> gems and <b>'+logAmount(live.hud.shards)+'</b> shards. ':'')+'Your pickaxe, money, sales and prices come in by themselves.</p>'+(j.blocks?'':'<p class="warn">The mod can’t see blocks in this version of the game, so nothing is counted. Everything else works.</p>')+'</div>'
 :j?'<div class="card"><h2 class="liveState unlinked">'+toolIcon('live')+'Not connected right now</h2><p>The mod was last heard '+ago(live.last)+'. Join MineBounds and this page fills by itself. Already there? It connects with your next block.</p>'+(j&&modAt(welcomeView.games)&&modTrouble(modAt(welcomeView.games),welcomeView.games)?modStatus():'')+'</div>'
 :'<div class="card">'+(modAt(welcomeView.games)?'<h2>Waiting for the game</h2><p>The mod is there. This page fills in when you join MineBounds Exiles.</p>':'<h2>Waiting for the mod</h2><p>'+modLink()+', put it into your Minecraft, then join MineBounds.</p>'+guideBox())+modStatus()+'<p class="hint">The mod only reads. It never clicks, moves or mines, shows nothing on your screen, and keeps no chat and no other players’ names.</p></div>'
 let now=''
 if(r){
  const m=liveMinutes(r),hand=sumOf(r.hand),h=60/m,stopped=liveStopped(live,Date.now()),sold=mineLog.sales.filter(s=>s.time>r.from)
  now='<div class="line head gap"><h2>'+(stopped?'Session stopped':'This session')+', '+minutesText(m)+' of mining</h2>'+endButton()+'</div><div class="reals'+(r.took&&r.turbo?' four':'')+'">'+liveTile(fmt(hand),'Blocks by hand',logAmount(hand*h)+' per hour')+liveTile(logAmount(sold.reduce((t,s)=>t+s.total,0)),'Gems from sales',sold.length?sold.length+(sold.length===1?' sale':' sales'):'Nothing sold yet')+(r.took?liveTile(fmt(sumOf(r.took)),'Blocks from procs','At most, from what each proc can break'):'')+(r.turbo?liveTile(fmt(r.turbo.n),'Turbo',r.turbo.n?turboPace(r.turbo,m)+', about '+fmt(r.turbo.hand)+' blocks by hand':'Not yet in this session'):'')+'</div>'
  +(stopped?'<p><b>'+liveWaits(live,Date.now())+'</b></p><p class="hint">A sale or /xpinfo before then still counts for this session. Mine on before you sell, and the session goes on.</p>':'')
  +liveProcs(r)
  +(hand?'<div class="card"><h2>What you broke by hand</h2>'+liveBlocksTable(r.hand)+'</div>':'')
 }else if(j)now=seekCard()
 redraw(box,modOldLine()+status+droppedNote()+now+liveLearned())
}
function redrawLive(){
 shelveRun()
 // Drawing between press and release would lose the click.
 if(livePressed)return
 // The symbol in the menu is green while the mod is connected and red while it isn't.
 const b=document.querySelector('#menu [data-page="live"]'),on=liveOn(),says=on?'Connected to Minecraft.':'Not connected to Minecraft.'
 if(b){b.classList.toggle('linked',on);b.classList.toggle('unlinked',!on);b.setAttribute('aria-label','Live, '+(on?'connected':'not connected'));b.dataset.tip=says+' '+explain.live}
 if(current==='live')livePage();else if(current==='home')home();else if(current==='log')logPage();else followGame()
}
let livePressed=false
function initLive(){
 redrawLive()
 document.addEventListener('pointerdown',()=>livePressed=true,true)
 for(const k of ['pointerup','pointercancel'])document.addEventListener(k,()=>setTimeout(()=>livePressed=false),true)
 window.addEventListener('blur',()=>livePressed=false)
 document.addEventListener('click',e=>{if(e.target.closest('[data-endlive]')){livePressed=false;document.activeElement?.blur?.();endLive()}const seek=e.target.closest('[data-seek]');if(seek){livePressed=false;document.activeElement?.blur?.();seekLive(seek.dataset.seek==='1')}})
 if(!window.desk?.onLive)return
 try{live=mended(blankLive(),localStorage[liveKey])}catch{}
 shelveRun()
 desk.onLive(takeLive);desk.liveFrom({file:live.file,pos:live.pos})
 // The end of a session also comes when nothing is written any more.
 setInterval(()=>{if(!liveReady)return;if(liveOn())takePet({t:Date.now(),k:'tick'});const seeks=liveSeeks(live,Date.now());for(const r of liveClose(live,Date.now())){keepLive(r);saveLive()}if(live.run||live.pageRun)redrawLive();live.pageRun=!!live.run||seeks},1e4)
}
