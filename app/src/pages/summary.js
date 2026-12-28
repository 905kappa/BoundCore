// The short summary after every /mbqol dump: what you earned and what changed since the dump before it.
// Rule: facts only. Advice shows up only when Next Move calls it a clear pick, and a time only when your Mining log is sure. Otherwise it says nothing.
// ── Working it out ───────────────────────────────────────────────
// Plain functions, so `node summary.test.cjs` can check them. a and b are two `dumpFacts`, price gives the shards for raising an enchant.
const xpFresh=6e5
function sinceLast(a,b,price){
 const same=a.prestige===b.prestige,digit=v=>v<1000?1:10**(Math.floor(Math.log10(v))-2),out={minutes:(b.time-a.time)/6e4,gems:null,shards:null,xp:null,levels:[],maps:[]}
 out.moved=same?a.rank!==b.rank?'Rank '+a.rank+' to '+b.rank:'':'Prestige '+a.prestige+' to '+b.prestige
 for(const n in b.lv)if(a.lv?.[n]>0&&a.lv[n]!==b.lv[n])out.levels.push([n,a.lv[n],b.lv[n]])
 // The game shows 959K, so a difference below its last digit means nothing.
 const diff=(k,extra=0)=>{if(a[k]==null||b[k]==null)return null;const step=Math.max(digit(a[k]),digit(b[k])),by=b[k]-a[k]+extra;return Math.abs(by)<step?null:{by,about:step>1&&step>Math.abs(by)/20}}
 if(same)out.gems=diff('gems')
 // Shards that went into levels were earned too. A mutation takes them all, so then only the plain difference is known.
 const up=out.levels.filter(l=>l[2]>l[1]),spent=up.length===out.levels.length?up.reduce((s,[n,x,y])=>s+price(n,x,y),0):0
 out.shards=diff('shards',spent);if(out.shards&&spent)out.shards.spent=spent
 const near=s=>s.xp&&Math.abs(s.time-s.xp.time)<=xpFresh
 if(same&&near(a)&&near(b)&&b.xp.total>a.xp.total)out.xp={by:b.xp.total-a.xp.total}
 for(const m of b.maps||[]){
  const old=(a.maps||[]).find(o=>o.id===m.id&&o.need===m.need&&o.have<=m.have)
  if(m.need&&m.have>=m.need){if(!old||old.have<m.have)out.maps.push({id:m.id,done:true})}
  else if(!old){if(a.maps)out.maps.push({id:m.id,fresh:true})}
  else if(m.have>old.have)out.maps.push({id:m.id,by:m.have-old.have})
 }
 return out
}
// What Next Move would call a clear pick and you can pay right now. r is its answer, own what the app knows about you.
function clearPicks(r,own){
 const out=[],gem=r.gems[0],[first]=r.shards,t=r.trust
 const gemSure=gem&&!r.gemsNext&&gem.cost<=r.spend&&!r.gemsSpeed.length&&!r.gemsOther.length
 if(gemSure)out.push({kind:gem.kind,id:gem.id,cost:gem.cost,percent:gem.percent})
 // A pickaxe you can pay now can change the best level to buy, so then no level is named.
 if(r.gems.some(o=>o.kind==='pick'&&!o.clock))return out
 // The game rounds your shards, so the price has to fit in the lowest number it can mean.
 if(first&&t&&!t.flips.length&&!t.close&&!own.slots(first.id)&&first.cost<=own.shards-own.step/2&&own.known([first.id,...r.after.build]))out.unshift({kind:'shard',id:first.id,from:first.from,to:first.to,cost:first.cost,percent:first.percent})
 return out
}
if(typeof module!=='undefined')module.exports={sinceLast,clearPicks}
// ── Showing it ───────────────────────────────────────────────────
// note is what is on the screen: it stays until you close it or type the next dump.
let note=null
function dumpFacts(d){
 const spot=d.xp&&placeXp(d.xp,d.hud.prestige,null)
 return {time:d.time,...d.hud,lv:d.pick?.levels||{},maps:d.maps,xp:d.xp&&spot.sure&&spot.prestige===d.hud.prestige?{time:d.xp.time,total:d.xp.total,left:d.xp.left,rank:spot.rank}:null}
}
function showNote(d,was){
 if(!d.hud)return
 const now=dumpFacts(d);note={time:d.time,now,since:was&&was.time<d.time?sinceLast(was,now,raisePrice):null,from:was?.time,picks:[],eta:null}
 const mine=note
 noteTime(mine).catch(console.error);notePicks(mine).catch(console.error)
}
// What is missing to the next rank, unless you ranked up after typing /xpinfo.
const xpLeft=({xp,time,rank})=>xp?.left&&xp.rank===rank&&Math.abs(time-xp.time)<=xpFresh?xp.left:0
const noteChanged=mine=>{if(note===mine)checkAlerts()}
// Time to the next rank: this build and mine in the simulation, times the share of it you really reach.
async function noteTime(mine){
 const {xp,time,rank,prestige}=mine.now,p=pooled(counted(),'xp');if(!p.ok||!xpLeft(mine.now)||state.turboTier==null||!mineLog.last||mineLog.last.time!==time)return
 const s={...mineLog.last,id:time,mines:[mineLog.last.mine||rank],ranks:[rank,rank],prestige},[r]=await ask('note','income',{jobs:wantJobs(s)})
 if(r.xp>0){mine.eta=60*xp.left/(r.xp*p.factor);noteChanged(mine)}
}
async function notePicks(mine){
 // Without your Turbo upgrade the plan starts from a guess.
 if(state.turboTier==null||!(state.shards>0||state.gems>0))return
 if(nextView.making)return
 let p=readPlan();if(!p||p.draft&&planNews(p).length)p=await makePlan(true)
 // The plan on Next Move counts, also here. When it may be out of date, no pick is clear.
 if(note!==mine||planNews(p).length)return
 const r=planNow(p)
 mine.picks=clearPicks(r,{shards:+state.shards||0,step:roundStep(+state.shards||0),slots:slotsOf,known:ids=>!blankIds(ids).length})
 mine.other=mine.picks.some(o=>o.kind==='shard')&&!samePick(r.after.build,state.build.map(idOf))
 noteChanged(mine)
}
const noteKey=()=>'dump/'+note.time+'/'+note.picks.length+'/'+(note.eta?1:0)+'/'+(undoGame?1:0)+'/'+(noteAsk()?1:0)+(noteStart()?1:0)
// Only what your dump did to a session you started yourself.
const noteAsk=()=>mineLog.wait.find(s=>s.own&&s.id===note.time),noteStart=()=>mineLog.run?.step==='on'&&mineLog.run.start.time===note.time
const mapName=id=>WIKI.items.find(i=>i.id===id).name.replace(' Treasure Map',' map')
function noteHtml(){
 const s=note.since,{rank,prestige}=note.now,go=xpLeft(note.now),rows=[],row=(art,text)=>rows.push('<li>'+art+'<span>'+text+'</span></li>'),amount=(o,name)=>(o.about?'about ':'')+'<b>'+(o.by>0?'+':'−')+logAmount(Math.abs(o.by))+'</b> '+name
 if(s){
  if(s.moved)row(glyph('xp'),'<b>'+s.moved+'</b>')
  if(s.gems)row(glyph('gems'),amount(s.gems,'gems'))
  if(s.shards)row(glyph('shards'),amount(s.shards,'shards')+(s.shards.spent?', '+logAmount(s.shards.spent)+' of it already spent on levels':''))
  if(s.xp)row(glyph('xp'),amount(s.xp,'rank XP'))
  for(const [n,from,to] of s.levels)row(icon(n),n+' <b>'+from+' to '+to+'</b>')
  for(const m of s.maps)row(picture('items/'+m.id),m.done?'<b>'+mapName(m.id)+' finished</b>':m.fresh?'New: <b>'+mapName(m.id)+'</b>':'<b>+'+fmt(m.by)+'</b> blocks on your '+mapName(m.id))
 }
 const left=go?'<p><b>'+fmt(Math.ceil(go))+' XP</b> to '+(rank.charCodeAt(0)-65===lastRank(prestige)?'a full bar':'rank '+String.fromCharCode(rank.charCodeAt(0)+1))+(note.eta?', about '+minutesText(Math.max(1,note.eta))+' of mining at your usual pace':'')+'.</p>':''
 const pick=o=>'<li>'+(o.kind==='shard'?icon(enchantName(o.id)):o.kind==='turbo'?glyph('turbo'):picture('topic/pickaxes'))+'<span><b>'+(o.kind==='shard'?levelName(o.id,o.to):o.kind==='turbo'?'Turbo upgrade '+o.id:pickById(o.id).name)+'</b> for '+fmt(o.cost)+(o.kind==='shard'?' shards':' gems'+(o.kind==='turbo'&&turboSteps[o.id].cores?' and '+turboSteps[o.id].cores:''))+'</span></li>'
 return '<div class="toast note" role="status"><div class="noteHead"><b>'+(s?'Since your last dump <small>'+(s.minutes<1440?minutesText(Math.max(1,s.minutes)):ago(note.from))+'</small>':'Dump read')+'</b><button class="quiet" data-hush="'+noteKey()+'" aria-label="Close summary">✕</button></div>'+(noteStart()?'<p><b class="gain">Your mining session has started.</b></p>':'')
 +(rows.length?'<ul>'+rows.join('')+'</ul>':'<p>'+(s?'Nothing you own has changed.':'The next one shows what you earned.')+'</p>')+left
 +(note.picks.length?'<div class="notePick"><p>Clear pick in Next Move</p><ul>'+note.picks.map(pick).join('')+'</ul>'+(note.other?'<p>Works best with the build shown there.</p>':'')+'</div>':'')
 +'<div class="line">'+(note.picks.length?'<button class="link" data-game="open" data-page="next">Open Next Move</button>':'')+(noteAsk()?'<button class="link" data-game="open" data-page="log">'+(noteAsk().unsold?'Did you forget to sell?':'See your session')+'</button>':'')+(undoGame?'<button class="link" data-game="undo">Undo</button>':'')+'</div></div>'
}
