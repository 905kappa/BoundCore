// The Mining log: what you really earn. You press Start session and Finish session, and the /mbqol dump you make at each becomes the start and the end. Other dumps never touch it.
// ── Working it out ───────────────────────────────────────────────
// Plain functions, so `node log.test.cjs` can check them.
const logRules={least:10,most:240,sessions:3,hours:1,recent:10,off:.15,xpNear:6e5,low:.3,high:1.3,below:.5,above:1.7,sellGap:5}
// The game shows 959K, so a total can be off by half of its last digit.
// How often a block holds shards counts as known from `least` sessions on, once it can't be more than `off` out. `map` is how far off a block count from a map alone may be.
const findRules={least:3,off:.1,map:.05,sales:.08,salesOnly:.15}
const shownStep=v=>v<1000?1:10**(Math.floor(Math.log10(v))-2)
// What was gained between two files. `price` gives the shards for raising an enchant, which are counted back in when a file shows the higher level.
// Blocks your treasure maps counted. Unknown once no map was left to fill.
function mapped(a,b){
 const open=l=>(l||[]).some(m=>m.need&&m.have<m.need);if(!open(a)||!open(b))return null
 let n=0
 for(const m of b){const old=a.find(o=>o.id===m.id&&o.need===m.need&&o.have<=m.have);n+=m.have-(old?old.have:0)}
 for(const o of a)if(o.need&&!b.some(m=>m.id===o.id&&m.need===o.need&&m.have>=o.have))n+=o.need-o.have
 return n>0?n:null
}
// Enchants that pay gems straight away, so your sales are not all you earned.
const paysDirect=['Refine','Speculator','High Roller','Collector','Analyzer','Alchemy']
// `chat` holds your sales and shard bags, and `whole` whether the game's log covered all of the time between the files.
// `own` is a session you started and finished yourself: any length counts, and it is never dropped without a word.
// ── Where you mined ──
const rankUp=(r,n=1)=>String.fromCharCode(Math.min(90,r.charCodeAt(0)+n))
// The game writes a mine as one of its own signs, and those can change with its resource pack. Your rank-ups give them away: the sign in each belongs to the rank you had plus one.
// `anchors` are moments your rank was known for sure. An update of the game can move all signs, so every rank-up only speaks for its own time: gives {time, by} for each.
function signShifts(moves,anchors){
 const votes=new Map()
 for(const a of anchors){
  const next=anchors.find(o=>o.time>a.time),own=[];let rank=a.rank,over=false
  for(const m of moves){
   if(m.time<=a.time)continue
   if(next&&next.time<m.time)break
   if(m.kind==='prestige'){over=true;break}
   if(m.kind==='rank'){rank=rankUp(rank);own.push([m.time,m.to.codePointAt(0)-rank.charCodeAt(0)])}
  }
  // They have to lead to the rank you had at the next moment. Otherwise one is missing.
  if(!next||over||rank===next.rank)for(const [t,by] of own)votes.set(t,by)
 }
 const all=[...votes].map(([time,by])=>({time,by})).sort((a,b)=>a.time-b.time)
 // One that both of its neighbours contradict comes from a rank that was read wrong.
 return all.filter((v,i)=>!(i&&i<all.length-1&&all[i-1].by===all[i+1].by&&v.by!==all[i-1].by))
}
// The shift at one moment: the one of the rank-ups around it. Where those differ, only one within the hour counts. Null when nothing tells.
function shiftAt(votes,time){
 const a=votes.findLast(v=>v.time<=time),b=votes.find(v=>v.time>time);if(!a||!b||a.by===b.by)return (a||b)?.by??null
 const near=time-a.time<=b.time-time?a:b;return Math.abs(near.time-time)<=36e5?near.by:null
}
// Your way through the mines as stretches {mine, rank, from, to, xp}, from your rank-ups and trips in the game's log. A mine is null while you were in town.
// `place` turns the name of a trip into a mine, '' for somewhere else and undefined when it can't be told. `ends` gives the total XP at the end of each rank of a prestige.
// Null when the log doesn't add up with the ranks at both ends, so nothing is made up.
function trailOf(a,b,moves,place,ends){
 const out=[];let rank=a.rank,prestige=a.prestige,open={mine:a.mine||undefined,rank,prestige,from:a.time,sure:!!a.mine}
 const close=(to,next)=>{out.push({...open,to});open={rank,prestige,from:to,...next}}
 for(const m of moves.filter(m=>m.time>a.time&&m.time<=b.time)){
  if(m.kind==='rank'){if(rank==='Z')return null;rank=rankUp(rank);close(m.time,{mine:open.mine,sure:false})}
  else if(m.kind==='prestige'){prestige++;rank='A';if(prestige!==m.to)return null;close(m.time,{mine:null,sure:true})}
  else{
   const to=place(m.to,m.time);if(to===undefined||/^[A-Z]$/.test(to)&&to>rank)return null
   if(m.kind==='go')close(m.time,{mine:to||null,sure:true})
   // Going up shows where you are, also when you got there without a line.
   else if(to&&open.mine!==to){open.mine=to;open.sure=true}
  }
 }
 if(rank!==b.rank||prestige!==b.prestige)return null
 if(b.mine&&!open.sure)open.mine=b.mine
 close(b.time)
 // Before your first trip the start file may have been made in town. A long wait there means you were already mining.
 if(out[0].mine===undefined)out[0].mine=out.length>1&&out[0].to-out[0].from<18e4&&!moves.some(m=>m.kind==='rank'&&m.time===out[0].to)?null:a.rank
 for(const o of out)if(o.mine===undefined)o.mine=o.rank
 // XP at every rank-up is exact. It belongs to one stretch when nearly all of that rank was mined there.
 const near=s=>s.xp&&Math.abs(s.time-s.xp.time)<=logRules.xpNear
 if(near(a)&&near(b)&&a.prestige===b.prestige&&ends)for(let c=a.rank.charCodeAt(0);c<=b.rank.charCodeAt(0);c++){
  const r=String.fromCharCode(c),mined=out.filter(o=>o.rank===r&&o.mine),long=o=>o.to-o.from,most=mined.toSorted((x,y)=>long(y)-long(x))[0];if(!most)continue
  if(mined.some(o=>o.mine!==most.mine&&long(o)>6e4))continue
  const gain=(r===b.rank?b.xp.total:ends[c-65])-(r===a.rank?a.xp.total:ends[c-66]);if(gain>=0)most.xp=gain
 }
 return out.map(({sure,prestige,...o})=>o)
}
// Without the log: when both signs show the mine of your rank, you went through every mine in between, and the XP of each is exact.
function rankTrail(a,b,ends){
 const near=s=>s.xp&&Math.abs(s.time-s.xp.time)<=logRules.xpNear
 if(a.prestige!==b.prestige||a.rank>=b.rank||a.mine&&a.mine!==a.rank||b.mine&&b.mine!==b.rank||!near(a)||!near(b))return null
 const out=[];for(let c=a.rank.charCodeAt(0);c<=b.rank.charCodeAt(0);c++){const r=String.fromCharCode(c);out.push({mine:r,rank:r,xp:(r===b.rank?b.xp.total:ends[c-65])-(r===a.rank?a.xp.total:ends[c-66])})}
 return out.every(o=>o.xp>=0)?out:null
}
// One row per mine, in the order you first mined there. A few seconds between a rank-up and the trip are no visit.
function trailMines(trail){
 const by=new Map();for(const o of trail||[]){if(!o.mine)continue;const t=by.get(o.mine)||{mine:o.mine,minutes:0,xp:0};if(o.to)t.minutes+=(o.to-o.from)/6e4;t.xp+=o.xp||0;by.set(o.mine,t)}
 const all=[...by.values()],kept=all.filter(t=>t.xp||t.minutes>=.75);return kept.length?kept:all
}
// ── Your sell bonus ──
// What your pet, the banker and boosters added to your gems, as a factor. `sales` hold their total and `extra`, the bonus on top of the plain price and your store rank, or null while it isn't known.
// Gems an enchant paid out by itself carry no such bonus, so it is worked out from the gems themselves.
function liftOf(gain,sales){
 const known=sales.filter(o=>o.extra>0);if(!known.length||!(gain>0))return 1
 const more=known.reduce((t,o)=>t+o.total*(1-1/o.extra),0),most=Math.max(1,...known.map(o=>o.extra)),lift=gain>more?gain/(gain-more):most
 return Math.max(1,Math.min(most,lift))
}
// The bonus of a sale whose blocks nobody saw, sold to `how` (percent), from the receipt of another sale, `extra`. Your pet is what is left of that one after its own banker.
// When no banker and pet explain the receipt, a booster may have run: then it only counts for the same seller.
const receiptParts=(extra,pets,bankers)=>{
 const fits=extra?[0,...new Set(pets)].flatMap(pet=>bankers.filter(b=>Math.abs(100*(extra-1)-pet-b)<=.6).map(banker=>({pet,banker}))):[]
 return fits.length===1?fits[0]:null
}
function otherSeller(extra,same,how,pets,bankers){
 const own=receiptParts(extra,pets,bankers)
 return own?1+(own.pet+how)/100:extra&&same?extra:1+how/100
}
function between(a,b,price,chat={sales:[],bags:[]},own=false){
 const minutes=(b.time-a.time)/6e4,notes=[],same=a.prestige===b.prestige
 if(!own&&(minutes<logRules.least||minutes>logRules.most))return null
 const step=k=>Math.max(shownStep(a[k]),shownStep(b[k])),known=k=>a[k]!=null&&b[k]!=null
 let gems=null,shards=null,xp=null,spent=0
 if(known('gems')){
  if(!same||a.pick&&b.pick&&a.pick!==b.pick)notes.push('Gems are left out, because '+(same?'you changed pickaxe.':'you prestiged.'))
  else if(b.gems>a.gems)gems={gain:b.gems-a.gems,step:step('gems')}
  else if(b.gems<a.gems)notes.push('Gems are left out, because you had fewer than before.')
 }
 if(known('shards')){
  const up=Object.keys(b.lv).filter(n=>a.lv[n]>0&&b.lv[n]>a.lv[n])
  for(const n of up)spent+=price(n,a.lv[n],b.lv[n])
  if(Object.keys(b.lv).some(n=>a.lv[n]>b.lv[n]))notes.push('Shards are left out, because an enchant went back to a lower level.')
  else if(b.shards-a.shards+spent>0){
   shards={gain:b.shards-a.shards+spent,step:step('shards')}
   if(spent)notes.push('The '+spent.toLocaleString('en-US')+' shards you spent on '+up.join(' and ')+' are counted back in.')
  }else if(b.shards<a.shards)notes.push('Shards are left out, because you had fewer than before.')
 }
 // Sales are exact and don't care what you bought. They only count as everything when the log is complete and no enchant pays gems by itself.
 const inside=l=>l.filter(o=>o.time>a.time&&o.time<=b.time),sales=inside(chat.sales),total=sales.reduce((s,o)=>s+o.total,0),bags=inside(chat.bags).reduce((s,o)=>s+o.shards,0)
 const sold=sales.length?{n:sales.length,items:sales.reduce((s,o)=>s+o.items,0),total}:null
 if(sold&&chat.whole&&!paysDirect.some(n=>a.lv[n]||b.lv[n])&&same&&(!a.pick||!b.pick||a.pick===b.pick)){gems={gain:total,step:1,sold:true};const i=notes.findIndex(n=>n.startsWith('Gems are left out'));if(i>=0)notes.splice(i,1)}
 // Shards out of a bag were not mined.
 if(bags&&shards){
  shards.gain-=bags;if(shards.gain>0)notes.push('The '+bags.toLocaleString('en-US')+' shards from bags you opened are not counted.');else shards=null
 }
 const blocks=mapped(a.maps,b.maps)
 // XP is exact, and /xpinfo has its own times.
 const near=s=>s.xp&&Math.abs(s.time-s.xp.time)<=logRules.xpNear
 if(same&&near(a)&&near(b)&&b.xp.time-a.xp.time>=(own?3e4:logRules.least*3e4)){
  const gain=b.xp.total-a.xp.total
  // Only mining gives rank XP, so none at all means you weren't mining. A full bar stops counting.
  if(b.xp.left&&gain<=0){if(!own)return null;notes.push('You gained no rank XP.')}
  else if(b.xp.left){xp={gain,minutes:(b.xp.time-a.xp.time)/6e4}}
 }
 return own||gems||shards||xp?{minutes,gems,shards,xp,notes,sold,blocks,...(bags&&{bags}),...(chat.whole&&sold&&{allSales:true})}:null
}
// Did you dump before selling? 'none' when nothing was sold since the start, or the minutes since the last sale when you mined on after it.
// Without the complete log only your gems can tell: if they didn't move, there was no sale.
function forgotSale(a,b,chat){
 const last=chat.sales.reduce((t,o)=>o.time>a.time&&o.time<=b.time?Math.max(t,o.time):t,0),gap=(b.time-last)/6e4
 if(last)return chat.whole&&gap>logRules.sellGap?Math.round(gap):null
 return chat.whole||a.prestige===b.prestige&&a.gems!=null&&b.gems!=null&&Math.abs(b.gems-a.gems)<=Math.max(shownStep(a.gems),shownStep(b.gems))?'none':null
}
// The steps of the list at the start and at the finish. Selling, /xpinfo and the dump are needed, and what BoundCore can't see you tick yourself.
// `run.dump` is the dump made for this step. `sold` means you sold after it, so it is too early. A dump picked afterwards (`old`) doesn't have to be the newest thing you did.
function runSteps(run,{sales=[],xps=[],now}){
 const at=run.dump?.time??now,from=run.step==='finish'?run.start.time:-Infinity,sale=sales.findLast(o=>o.time<=at+2000&&o.time>from),x=run.dump?run.dump.xp?.time:xps.findLast(t=>t>from)
 const bag=!!run.bag||!!sale&&at-sale.time<=logRules.sellGap*6e4,xp=!!run.xp||x!=null&&x>from&&Math.abs(at-x)<=logRules.xpNear
 return {bag,xp,dump:!!run.dump,sale:sale?.time,sold:!!run.dump&&!run.old&&sales.some(o=>o.time>run.dump.time+2000),ready:bag&&xp&&!!run.dump}
}
// One session per hour. Time away from mining is taken off.
const sessionHours=(s,k)=>Math.max(1,(k==='xp'?s.xp.minutes:s.minutes)-(s.rest||0))/60
const usable=(s,k)=>!!s[k]&&!(k==='gems'&&s.noGems)
// What BoundCore expected per hour. `fair` counts the pet and banker bonus you sold with, as your real gems hold it too. `petLift` is a pet that gave more shards or XP all session long, {k,by,name}, from the mod.
const liftFor=(s,k)=>k==='gems'?s.lift?.by||1:k===s.petLift?.k?s.petLift.by:1
const wanted=(s,k,fair=true)=>s.want?.[k]*(fair?liftFor(s,k):1)
// All sessions of one kind together: what you earn per hour, that against the expected number, and how sure it is.
// Next Move asks without `fair`: its own gems leave the bonus out, so the factor has to bring it in.
function pooled(list,k,fair=true){
 const used=list.filter(s=>usable(s,k)&&s.want?.[k]>0).slice(-logRules.recent),n=used.length;if(!n)return {n,hours:0,ok:false}
 const sum=f=>used.reduce((t,s)=>t+f(s),0),hours=sum(s=>sessionHours(s,k)),gain=sum(s=>s[k].gain),want=sum(s=>wanted(s,k,fair)*sessionHours(s,k)),factor=gain/want
 const rounding=Math.sqrt(sum(s=>(s[k].step||0)**2/6))/gain,spread=n>1?Math.sqrt(n/(n-1)*sum(s=>(s[k].gain-factor*wanted(s,k,fair)*sessionHours(s,k))**2))/gain:1,off=Math.max(rounding,spread)
 return {n,hours,gain,rate:gain/hours,want:want/hours,factor,off,ok:n>=logRules.sessions&&hours>=logRules.hours&&off<=logRules.off}
}
// ── How often a block holds shards ──
// How many blocks you broke by hand. A map also counts what your enchants broke, unless it crumbled, and the wiki gives XP for each kind:
// 10 by hand, 3 from an enchant, 0.3 crumbled. With the map and the exact XP together the hand-mined ones can be worked out.
// `want.each` is the XP of one hand-mined block, `broken`, `left` and `rest` come from the simulation. `rest` is the XP that doesn't depend on what survives, Scholar's included, in hand-mined blocks. Null when something doesn't add up.
// Without a map your sales stand in for it. They miss what you left on the ground and hold what your enchants added, so `want.kept` takes that out and the answer is less exact.
const saleBlocks=s=>!s.blocks&&s.sold?.items>0&&!s.unsold&&(s.allSales||s.gems?.sold)?s.sold.items:null
function handMined(s){
 // The mod saw every block you broke.
 if(s.live?.hand>0)return {n:s.live.hand,off:.01,live:true}
 const w=s.want,sold=saleBlocks(s);if(!s.blocks&&!sold||!w||!(w.hits>0))return null
 const xp=s.xp&&w.each>0&&(s.trail||!(s.ranks[0]!==s.ranks[1]||s.mines.length>1))&&Math.abs(s.xp.minutes-s.minutes)<=1,faint=w.rest!=null?10*w.rest:.3*w.broken
 if(sold){
  if(!(w.kept>0))return null
  const n=sold/w.kept,by=xp?(s.xp.gain/w.each*10-2.7*n*(1+w.left))/(7.3+faint):n
  return by>n*1.35||by<n*.65?null:{n:by,off:xp?findRules.sales:findRules.salesOnly,sales:true}
 }
 if(!xp)return {n:s.blocks/(1+w.left),off:findRules.map+w.left/(1+w.left)*.5}
 const n=(s.xp.gain/w.each*10-2.7*s.blocks)/(7.3+faint)
 // More hand-mined blocks than the map counted means an XP booster or pet. Far fewer means the map or the mine isn't what we think.
 return n>s.blocks*1.03||n<s.blocks/(1+w.left)*.6?null:{n:Math.min(n,s.blocks),off:.03}
}
// A find is 250 to 750 shards, raised by Archaeologist, mutations and the pickaxe. `want.shards` holds all of that times the chance BoundCore starts with (`shardRate` in sim.js), so what is left is the real chance.
// `count` gives the finds seen as popups, for sessions without a usable shard gain.
function findRate(list,chance=.027,count=()=>null){
 const used=list.filter(s=>(s.shards||count(s))&&(s.live?.hand>0||s.blocks||saleBlocks(s))&&!s.lv.Mineralize).map(s=>({s,h:handMined(s)})).filter(o=>o.h&&o.s.want.shards>0).map(({s,h})=>{const per=wanted(s,'shards')/s.want.hits/chance;if(!s.shards)return {n:h.n,off:h.off,sales:h.sales,finds:count(s),step:0};return {n:h.n,off:h.off,sales:h.sales,finds:s.shards.gain/per,step:(s.shards.step||0)/per}})
 const sum=f=>used.reduce((t,o)=>t+f(o),0),blocks=sum(o=>o.n);if(!blocks)return {n:0,ok:false}
 // A roll from 250 to 750 spreads finds by 29%, which adds 1/12 to the luck of how many there were.
 const finds=sum(o=>o.finds),p=finds/blocks,luck=o=>1.083*Math.max(1,o.n*p)+o.step**2/6+(o.off*o.n*p)**2
 const off=Math.sqrt(sum(o=>1.083*Math.max(1,o.n*p)+o.step**2/6)+sum(o=>o.off*o.n*p)**2)/finds,gap=used.length>1?sum(o=>(o.finds-o.n*p)**2/luck(o))/(used.length-1):0
 return {n:used.length,sales:used.filter(o=>o.sales).length,blocks,finds,p,off,agree:gap<=3,ok:used.length>=findRules.least&&off<=findRules.off&&gap<=3}
}
// Does one build really earn more than another? Only once both have enough sessions and the gap is bigger than their spread.
function rates(list,k,fair=false){
 const r=list.filter(s=>usable(s,k)).map(s=>s[k].gain/(fair?liftFor(s,k):1)/sessionHours(s,k)),n=r.length,mean=r.reduce((a,b)=>a+b,0)/n
 return {n,mean,error:n>1?Math.sqrt(r.reduce((t,v)=>t+(v-mean)**2,0)/(n-1)/n):Infinity}
}
const clearlyMore=(a,b)=>a.n>=logRules.sessions&&b.n>=logRules.sessions&&a.mean-b.mean>2.5*Math.hypot(a.error,b.error)
// Reasons to doubt a session before it counts. `done` are the sessions counted so far. Rounding gets the benefit of the doubt.
// Without a history, mining is taken to give between 30% and 130% of what BoundCore expects without a pause. Later your own usual rate is the measure.
function doubtsAbout(s,done){
 const out=[],names={gems:'gem',shards:'shard',xp:'rank XP'}
 for(const k of ['gems','shards','xp']){
  if(!usable(s,k)||!(s.want?.[k]>0))continue
  const want=wanted(s,k)*sessionHours(s,k),step=s[k].step||0,least=Math.max(0,s[k].gain-step)/want,most=(s[k].gain+step)/want,p=pooled(done,k)
  const usual=p.ok?p.factor:null;if(k==='shards'&&!usual)continue
  const low=usual?usual*logRules.below:logRules.low,high=usual?usual*logRules.above:logRules.high,than=usual?'your usual rate':'what mining should give'
  if(most<low)out.push({k,way:'low',text:'Your '+names[k]+' gain is far below '+than+'.'})
  if(least>high)out.push({k,way:'high',text:'Your '+names[k]+' gain is far above '+than+'.'})
 }
 if(!usable(s,'gems')&&!usable(s,'xp'))out.push({k:'none',way:'none',text:'There is no gem or XP gain to check it with.'})
 return out
}
if(typeof module!=='undefined')module.exports={signShifts,shiftAt,trailOf,rankTrail,trailMines,liftOf,receiptParts,otherSeller,wanted,saleBlocks,runSteps,forgotSale,mapped,handMined,findRate,findRules,between,pooled,rates,clearlyMore,doubtsAbout,logRules,shownStep}
// ── Keeping it ───────────────────────────────────────────────────
// Under its own name in the browser. last is the newest file, sales and bags what you sold and opened, heard since when the game's log is complete, xps when you typed /xpinfo, wait the sessions you haven't answered yet, done the ones you counted. joins is when you joined a server, moves your rank-ups and trips, loose a picture of your procs that goes with the next session.
// run is your session: {step:'start', since} until its first dump, {step:'on', start} while you mine, {step:'finish', since, start} until its last dump. bag and xp are the steps you ticked yourself, dump the file for this step.
// Sessions in `wait` without `own` are from before 1.29, when every second dump made one. They keep their place until you answer.
const logKey='boundCoreLog',blankLog={last:null,run:null,wait:[],done:[],sales:[],bags:[],heard:null,joins:[],xps:[],moves:[],loose:null,aside:null}
let mineLog={...blankLog}
function readLog(){
 try{mineLog=mended(blankLog,localStorage[logKey])}catch{}
 // Before 1.35 every hit with Crystal Extractor counted as a proc of it. Those counts say nothing, so they go.
 if(!mineLog.extractor){for(const s of [...mineLog.wait,...mineLog.done])if(s.panel?.live)s.panel.rows=s.panel.rows.filter(r=>r[0]!=='Crystal Extractor');mineLog.extractor=true}
 // Until 1.33 the Rogue Banker was listed with +150%.
 for(const o of mineLog.sales)if(o.how===150)o.how=50
}
function saveLog(){try{localStorage[logKey]=JSON.stringify(mineLog);putAway()}catch{};logBadge()}
// The same sale can come from two dumps and from the log. The one that lists its blocks stays.
function addSales(sales,bags){
 const was=[mineLog.sales,mineLog.bags],same=(a,b)=>Math.abs(a.time-b.time)<=2000&&a.total===b.total&&a.items===b.items&&a.shards===b.shards
 const join=(old,more,most)=>{const out=old.slice();for(const o of more){const i=out.findIndex(x=>same(x,o));if(i<0)out.push(o);else if(o.rows&&!out[i].rows)out[i]=out[i].how==null?o:{...o,how:out[i].how}}return out.sort((a,b)=>a.time-b.time).slice(-most)}
 mineLog.sales=join(was[0],sales,300);mineLog.bags=join(was[1],bags,100);setLifts();saveLog()
 return ()=>{[mineLog.sales,mineLog.bags]=was;saveLog()}
}
// The mod and the game's log both tell about a rank-up or a trip, up to two seconds apart. It counts once.
function addMoves(moves){
 const all=mineLog.moves.slice();for(const m of moves)if(!all.some(o=>o.kind===m.kind&&o.to===m.to&&Math.abs(o.time-m.time)<=2500))all.push(m)
 if(all.length>mineLog.moves.length)mineLog.moves=all.sort((a,b)=>a.time-b.time).slice(-400)
}
// New lines from the game's log. `from` is its first line: the game starts a new one every time it starts.
function takeChat({from,to,lines,joins=[],xps=[],moves=[]}){
 if(joins.length)mineLog.joins=[...new Set([...mineLog.joins,...joins])].sort((a,b)=>a-b).slice(-100)
 if(xps.length)mineLog.xps=[...new Set([...mineLog.xps,...xps])].sort((a,b)=>a-b).slice(-20)
 addMoves(moves)
 const list=f=>lines.map(l=>f(l.text,l.time)).filter(Boolean);mineLog.heard={from,to}
 if(lines.length)addSales(list(readSale),list(readBag));else saveLog()
 if(setTrails())fillWants()
 if(lines.length||xps.length){tryRun();if(current==='log'&&(mineLog.run||!mineLog.wait.length))logPage()}
}
const raisePrice=(n,from,to)=>wikiCost(WIKI.rules.price,get(n).tier,from,to,slotsOf(idOf(n)))
// The price sign names the blocks of the mine you are in, and no two mines have the same ones.
const mineOfSign=list=>list.length?WIKI.mines.find(m=>m.average&&m.blocks.length===list.length&&m.blocks.every(b=>list.some(n=>n.toLowerCase().replaceAll(' ','_')===b[0])))||null:null
const mineId=m=>m.letter||(m.id==='millennium_mine'?'MILLENNIUM_MINE':m.id)
const mineById=id=>WIKI.mines.find(m=>mineId(m)===id)
// ── Your way through the mines, for every session ──
function placeOf(name,shift){
 if(!name)return ''
 if(/^[A-Z]$/.test(name))return name
 if(/^[^\x00-\x7f]/.test(name)){const l=shift==null?'':String.fromCharCode(name.codePointAt(0)-shift);return /^[A-Z]$/.test(l)?l:undefined}
 const m=WIKI.mines.find(m=>m.name===name);return m?mineId(m):''
}
// The two ends of a session. A counted one no longer holds its files, so they are put together from what it kept.
function trailEnds(s){
 const one=s.start;if(one&&s.end)return [one,s.end]
 const read=statLog().findLast(o=>Math.abs(s.id-o.time)<=logRules.xpNear&&o.prestige===s.prestige),xp=s.xp&&read,many=s.mines.length>1,gone=mineLog.moves.filter(m=>m.kind==='prestige'&&m.time>s.from&&m.time<=s.id).length
 return [{time:s.from,rank:s.ranks[0],prestige:s.prestige-gone,mine:one?one.mine:many||s.mines[0]<=s.ranks[0]?s.mines[0]:null,xp:one?one.xp:xp&&{time:s.from,total:read.total-s.xp.gain}},
  {time:s.id,rank:s.ranks[1],prestige:s.prestige,mine:many?s.mines.at(-1):null,xp:xp&&{time:s.id,total:read.total}}]
}
// Nothing else in a session changes here. A mine you picked yourself stays, and null means it was tried and there is nothing to add.
const signVotes=()=>signShifts(mineLog.moves,[...statLog(),...[...mineLog.wait,...mineLog.done].flatMap(s=>[{time:s.from,rank:s.ranks[0]},{time:s.id,rank:s.ranks[1]}])].sort((a,b)=>a.time-b.time))
function setTrails(){
 const h=mineLog.heard,todo=[...mineLog.wait,...mineLog.done].filter(s=>s.trail===undefined&&(h||s.live));if(!todo.length)return false
 let any=false
 const votes=signVotes()
 for(const s of todo){
  // The mod writes down every rank-up and trip itself, so its sessions don't need the game's log.
  const [a,b]=trailEnds(s),covered=!!s.live||h.from<=s.from&&h.to>=s.id;if(!covered&&h.from<=s.from)continue
  const ends=rankEnds[a.prestige],trail=covered&&trailOf(a,b,mineLog.moves,(n,t)=>placeOf(n,shiftAt(votes,t)),ends)||rankTrail(a,b,ends),mines=trailMines(trail).map(t=>t.mine)
  // Counted sessions from before this version may hold a mine picked by hand.
  s.trail=mines.length&&(s.pickMine||s.start||s.mines.every(m=>mines.includes(m)))?trail:null
  if(s.trail)s.mines=mines
  any=true
 }
 if(any)saveLog();return any
}
// Before 1.42 one shift was used for all of your history, so after an update of the game your mines were one letter off.
function mendTrails(){
 const votes=signVotes();if(!votes.length)return
 for(const s of [...mineLog.wait,...mineLog.done]){
  // The mod's sessions had none at all when the game's log was missing.
  if(s.pickMine||!s.live&&!s.trail?.some(o=>o.to))continue
  const [a,b]=trailEnds(s.start?s:{...s,mines:[]}),trail=trailOf(a,b,mineLog.moves,(n,t)=>placeOf(n,shiftAt(votes,t)),rankEnds[a.prestige]),mines=trailMines(trail).map(t=>t.mine)
  if(mines.length&&(!s.trail||mines.join()!==s.mines.join())){s.trail=trail;s.mines=mines}
 }
}
// The bonus of one sale on top of the plain price and your store rank. The receipt is exact. A sale the file no longer listed is taken like the nearest one in the session, with the seller you picked.
// Small receipts are too rounded for `saleBonus`. There `otherSeller` finds your pet from the nearest one.
function saleExtra(s,all){
 const rank=1+(storeRank()?.bonus||0),base=s.rows?.reduce((t,r)=>t+r[1]*r[2],0)
 if(base>0&&s.bonus)return Math.abs(s.total/base-s.bonus)<=.006+1.01/base?s.total/base/rank:s.bonus/rank
 const near=all.filter(o=>o!==s&&o.rows?.length&&o.bonus).sort((a,b)=>Math.abs(a.time-s.time)-Math.abs(b.time-s.time))[0],p=near&&saleBonus(near)?.parts
 if(s.how!=null)return p?(1+(p.pet+s.how+p.booster+p.land)/100)*(1+p.stone/100):otherSeller(near&&saleExtra(near,all),near?.how===s.how,s.how,near?.pets||tortoises(),bankerRates())
 return near?saleExtra(near,all):null
}
function setLifts(){
 for(const s of [...mineLog.wait,...mineLog.done]){
  // Only while every sale of the session is still saved. Later it keeps what it had.
  const all=salesOf(s);if(!s.gems||!s.sold||all.reduce((t,o)=>t+o.total,0)!==s.sold.total)continue
  const by=liftOf(s.gems.gain,all.map(o=>({total:o.total,extra:saleExtra(o,all)})));if(by<1.005){delete s.lift;continue}
  const names=new Set();for(const o of all){const p=saleBonus(o)?.parts||receiptParts(saleExtra(o,all),o.pets||tortoises(),bankerRates());if(p){if(p.pet){const l=petById('tortoise').values.indexOf(p.pet)+1;names.add('your '+(l?'level '+l+' ':'')+'Tortoise')}if(p.banker)names.add('the '+sellerName(p.banker));if(p.booster)names.add('a Sell Booster');if(p.land)names.add('the Deadlands');if(p.stone)names.add('your milestones')}else if(o.how)names.add('the '+sellerName(o.how))}
  s.lift={by:+by.toFixed(4),from:[...names]}
 }
}
const liftWords=s=>s.lift?(s.lift.from.length?listText(s.lift.from):'your sell bonus')+' (+'+Math.round(100*(s.lift.by-1))+'%)':''
const mineTitle=id=>(id.length===1?id+' · ':'')+mineById(id).name
// One mine by its full name, several by their letters.
const mineList=ids=>ids.length<2?ids.map(mineTitle).join(''):(ids.every(i=>i.length===1)?'Mines ':'')+listText(ids.map(i=>i.length===1?i:mineById(i).name))
// Nobody gets into a mine above their rank, so its sign was read from somewhere else.
const signMine=d=>{const m=d.sign?.length&&mineOfSign(d.sign),id=m?mineId(m):null;return id?.length===1&&id>d.hud.rank?null:id}
function snapshot(d){
 const pick=d.pick,p=pick&&pickTable.find(p=>p.id===pick.id)
 return {time:d.time,prestige:d.hud.prestige,rank:d.hud.rank,gems:d.hud.gems,shards:d.hud.shards,xp:d.xp&&{time:d.xp.time,total:d.xp.total,left:d.xp.left},mine:signMine(d),
  lv:pick?pick.levels:Object.fromEntries(state.build.map(n=>[n,lv(n)])),pick:p?p.id:pickNow().id,cobalt:!!(p||pickNow()).cobalt,mut:activeMut(),turbo:state.turboTier??null,maps:d.maps}
}
// Two files as a session. `start` stays with it until you answer, so you can go back to it. `slip` is how long ago you finished it the first time.
function makeSession(was,now){
 const chat={sales:mineLog.sales,bags:mineLog.bags,whole:mineLog.heard?.from<=was.time&&mineLog.heard.to>=now.time},o=between(was,now,raisePrice,chat,true)
 const mines=[...new Set([was.mine||(now.mine?null:was.rank),now.mine||(was.mine?null:now.rank)].filter(Boolean))],slip=was.undone?Math.round((now.time-was.undone)/6e4):0
 return {...o,own:true,id:now.time,from:was.time,rest:0,mines,ranks:[was.rank,now.rank],prestige:now.prestige,lv:now.lv,pick:now.pick,cobalt:now.cobalt,mut:now.mut,turbo:now.turbo,start:was,end:now,unsold:forgotSale(was,now,chat),slip:slip>0&&slip<=o.minutes-1?slip:0}
}
// ── Your session ──
const stepsNow=()=>runSteps(mineLog.run,{sales:mineLog.sales,xps:mineLog.xps,now:Date.now()})
// A start you never finished is forgotten after an hour, so a dump much later can't begin a session.
const freshRun=(now=Date.now())=>{if(mineLog.run?.step==='start'&&now-mineLog.run.since>36e5)mineLog.run=null;return mineLog.run}
// Starts or finishes the session as soon as every step is done.
function tryRun(){
 const run=mineLog.run;if(!run?.dump)return
 const s=stepsNow()
 if(s.sold)mineLog.run={...run,dump:null,late:true}
 else if(!s.ready)return
 else if(run.step==='start'){const {undone,...start}=run.dump;mineLog.run={step:'on',start}}
 else{
  const o=makeSession(run.start,run.dump),p=mineLog.loose
  if(p&&p.time>run.start.time){o.panel=p;mineLog.loose=null}
  mineLog.run=null;mineLog.wait=[...mineLog.wait,o].slice(-20);setTrails();setLifts()
 }
 saveLog();fillWants()
}
// The dump you made a moment before you pressed the button, or forgot to press it for. At the finish it has to be from this session.
function spareDump(){
 const run=mineLog.run,l=mineLog.last;if(!l||!run||run.dump||run.late||run.step==='on')return null
 return run.step==='finish'?l.time-run.start.time>6e4?l:null:(Date.now()-l.time)/6e4<logRules.most?l:null
}
// Called for every new file. Gives a function that undoes it. It only matters to the log while one of your two steps waits for it.
function logDump(d){
 if(!d.hud||d.time<=(mineLog.last?.time||0))return ()=>{}
 const {last,loose}=mineLog,now=snapshot(d),was=freshRun(d.time);mineLog.last=now
 if(was&&was.step!=='on'&&d.time>was.since){mineLog.run={...was,dump:now,old:false,late:false};tryRun()}
 const made=mineLog.run;saveLog()
 return ()=>{
  mineLog.last=last;mineLog.wait=mineLog.wait.filter(s=>s.id!==now.time);mineLog.loose=mineLog.loose||loose
  if(mineLog.run===made)mineLog.run=was;else if(mineLog.run?.dump?.time===now.time)mineLog.run={...mineLog.run,dump:null}
  saveLog()
 }
}
// Finished too early: the session runs again from the same start, and the next finish gets a new dump.
// A session of the mod can't run again: it is already counted block by block, and nothing would ever finish it.
const canGoBack=s=>!!s.own&&!!s.start&&!s.live&&!live.join&&!mineLog.run
// With the mod the page has no buttons for a session you started by hand, so one that is still open would say "on" for good. It is put aside, not counted.
function shelveRun(){if(!live.join||!mineLog.run)return;mineLog.aside=mineLog.run;mineLog.run=null;saveLog()}
function goBack(s){
 const {wait,loose}=mineLog,run={step:'on',start:{...s.start,undone:s.start.undone||s.id}}
 if(s.panel)mineLog.loose=s.panel
 mineLog.run=run;mineLog.wait=wait.filter(o=>o!==s);saveLog()
 return ()=>{if(mineLog.run===run)Object.assign(mineLog,{run:null,wait,loose});saveLog()}
}
// ── Who you sold to ──
// The receipt usually gives it away. What you choose yourself wins (`how`, the bonus in percent).
const sellers=()=>[[0,'/sell'],...['Travelling Banker','Rogue Banker'].map(n=>[parseFloat(WIKI.tables.sellBonuses[3].find(r=>r[0]===n)[1].slice(1)),n])]
const bankerRates=()=>sellers().map(o=>o[0])
const sellerName=v=>sellers().find(o=>o[0]===v)?.[1]||''
const soldHow=s=>s.how??saleBonus(s)?.parts?.banker??null
const salesOf=s=>mineLog.sales.filter(o=>o.time>s.from&&o.time<=s.id)
function sellerPick(sales){
 if(!sales.length)return ''
 const all=[...new Set(sales.map(soldHow))],now=all.length===1?all[0]:all.includes(null)?null:'mix'
 return '<label class="seller" data-tiphead="Who you sold to" data-tip="The Travelling Banker is the seller under the “Sell here” sign at every mine. The Rogue Banker moves around and pays the most. /sell is the plain price.">Sold with<select data-sold="'+sales.map(s=>s.time)+'">'
 +(now==='mix'?'<option value="" selected>Different ones</option>':now==null?'<option value="" selected>Not sure</option>':'')+sellers().map(([v,n])=>'<option value="'+v+'"'+(v===now?' selected':'')+'>'+n+(v?', +'+v+'%':'')+'</option>').join('')+'</select></label>'
}
// ── What BoundCore expected ──────────────────────────────────────
// The same sum as Next Move: this build, mine and Turbo upgrade, mined without a break. How often blocks hold shards isn't published, so that part starts from what recorded sessions showed.
const wantTurbo=s=>s.turbo??(+state.turboTier||0)
const minesOf=s=>s.pickMine?s.pickMine.split(','):s.mines
// The trail only counts for the mines it found. One you picked yourself is mined from start to finish.
const trailNow=s=>s.trail&&(!s.pickMine||s.pickMine===s.mines.join())?s.trail:null
const trailKey=s=>trailNow(s)?trailNow(s).filter(o=>o.mine).map(o=>o.mine+o.rank+(o.to?Math.round((o.to-o.from)/1e3):'x'+Math.round(o.xp))).join():''
const wantKey=s=>nextCode+'|10|'+(state.storeRank||'')+'|'+wantTurbo(s)+'|'+minesOf(s)+'|'+trailKey(s)
const shareIn=(id,rank)=>id.length===1?Math.max(0,1-WIKI.rules.xp.belowRank*Math.max(0,rank.charCodeAt(0)-id.charCodeAt(0))):1
function wantJobs(s){
 const names=Object.keys(s.lv),ids=names.map(idOf).sort(),turbo=turboSteps[wantTurbo(s)]
 // Each mine counts for the time you were in it, at the rank you had there. The seconds between a rank-up and the trip would only cost time.
 const way=(trailNow(s)||[]).filter(o=>o.mine&&(mineData[o.mine]||mineById(o.mine)?.average)&&(!o.to||o.to-o.from>=3e4)),parts=[]
 for(const o of way.length?way:minesOf(s).map(mine=>({mine}))){const old=parts.find(p=>p.mine===o.mine&&p.rank===o.rank);if(!old)parts.push({...o,time:o.to?o.to-o.from:0});else{old.time+=o.to?o.to-o.from:0;if(o.xp)old.xp=(old.xp||0)+o.xp}}
 return parts.map(({mine:id,rank,time,xp})=>{
  const base=setup({mine:mineData[id]?id:'A',until:s.id}),m=mineById(id),set={...base,lv:{...base.lv,...Object.fromEntries(names.map(n=>[idOf(n),s.lv[n]]))},cobalt:s.cobalt,mut:s.mut,bar:turbo.bar}
  if(!mineData[id])set.mine=mineOf(id,priced(mixOf(m.blocks,m.average),currentPrices(s.id)))
  return {set,ids:id==='MILLENNIUM_MINE'?ids.filter(x=>!des(nameOf(x))):ids,gear:pickById(s.pick).gear,turbo,share:rank?shareIn(id,rank):s.ranks.reduce((t,r)=>t+shareIn(id,r),0)/s.ranks.length,part:time?{time}:rank?{xp}:{time:1}}
 })
}
let logBusy=false
async function fillWants(){
 if(logBusy)return
 logBusy=true;setLifts()
 try{
  // The unanswered ones first, because you are waiting for the check.
  for(let s;s=[...mineLog.wait.toReversed(),...mineLog.done].find(s=>s.want?.key!==wantKey(s));){
   const key=wantKey(s),id=s.id;let want={key}
   try{
    const jobs=wantJobs(s),all=await ask('log','income',{jobs}),time=all.map((r,i)=>jobs[i].part.time??jobs[i].part.xp/r.xp),hits=all.map((r,i)=>r.hits*time[i])
    // Per hour goes by time, and what one block gives goes by blocks.
    const mean=(k,by=time)=>all.reduce((t,r,i)=>t+r[k]*by[i],0)/by.reduce((t,v)=>t+v,0),sum=hits.reduce((t,v)=>t+v,0),per={};all.forEach((r,i)=>{for(const n in r.procs)per[n]=(per[n]||0)+r.procs[n]*hits[i]/sum})
    want={key,procs:per,gems:mean('gems'),shards:mean('shards'),xp:mean('xp'),hits:mean('hits'),each:mean('each',hits),charging:mean('charging',hits),broken:mean('broken',hits),left:mean('left',hits),rest:mean('rest',hits),kept:mean('kept',hits)}
   }catch(e){console.error(e)}
   const now=[...mineLog.wait,...mineLog.done].find(x=>x.id===id);if(now)now.want=want
   saveLog();if(mineLog.wait.includes(now))drawLog()
  }
 }finally{logBusy=false}
 countLive()
 drawLog()
}
// What Next Move multiplies its own numbers by. 1 means not known yet.
const counted=()=>mineLog.done.filter(s=>s.want?.gems)
const checked=s=>s.want?.key===wantKey(s)
const drawLog=()=>{if(current==='log')logPage();else if(current==='home')home()}
function realFactors(){
 const list=counted(),f=k=>{const p=pooled(list,k,false);return p.ok?+p.factor.toFixed(2)||p.factor:1}
 const real={gems:f('gems'),shards:f('shards'),xp:f('xp')},rate=blockFinds(list)
 // Once the chance is known, shards per hour follow from it and from how much of the expected mining you reach.
 if(!pooled(list,'shards').ok&&rate.ok)real.shards=rate.p/simulator.guess.shardRate*(real.xp!==1?real.xp:real.gems)
 return real
}
const blockFinds=list=>findRate(list,simulator.guess.shardRate,findsProven(list,mineLog.joins,simulator.guess.shardRate).ok?s=>countedFinds(s,mineLog.joins):undefined)
const knowsReal=k=>pooled(counted(),k,false).ok||k==='shards'&&blockFinds(counted()).ok
// ── The page ─────────────────────────────────────────────────────
const logAmount=v=>v>=1e6?+(v/1e6).toFixed(2)+'M':v>=1e4?+(v/1e3).toFixed(1)+'K':fmt(Math.round(v))
const minutesText=m=>{const h=Math.floor(Math.round(m)/60),r=Math.round(m)%60;return h?h+' h'+(r?' '+r+' min':''):r+' min'}
const logKinds=[['gems','gems','gems'],['shards','shards','shards'],['xp','rank XP','xp']]
const logGain=s=>listText(logKinds.filter(([k])=>usable(s,k)).map(([k,name])=>'<b>+'+logAmount(s[k].gain)+'</b> '+name))
const logBuild=s=>'<span class="icons">'+Object.keys(s.lv).map(n=>'<button class="link" data-info="'+idOf(n)+'" data-lv="'+s.lv[n]+'" aria-label="'+n+'">'+icon(n)+'</button>').join('')+'</span>'
const mineChoices=s=>[...(s.mines.length>1?[s.mines.join()]:[]),...new Set([...s.mines,...WIKI.mines.filter(m=>m.letter&&m.letter<=s.ranks.at(-1)||m.schedule&&m.prestige<=s.prestige||m.id==='millennium_mine').map(mineId)])]
const whyOdd=list=>list.some(o=>o.way==='high')?'A booster, fruit, a Rogue Banker, or blocks from before the session can do that.':list.some(o=>o.way==='low')?'That fits if you weren’t mining most of the time, bought something, or still had blocks to sell.':'Only count it if you are sure.'
// What to ask about a session. Missing gems need no second reason when you forgot to sell.
function askAbout(s){
 const ready=checked(s),odd=ready?doubtsAbout(s,counted()).filter(o=>!s.unsold||o.k!=='none'&&!(o.k==='gems'&&o.way==='low')):[]
 return {ready,odd,title:!s.own?'Old session, not counted yet':s.unsold?'Did you forget to sell?':odd.length?'These numbers look off':'Session finished'}
}
// The mines of a session with the time and XP of each, what was expected, and where its blocks come from.
const wayLine=s=>{const t=trailNow(s)?trailMines(s.trail):[];return t.length<2?'':'<ol class="way">'+t.map(o=>'<li>'+picture('mines/'+o.mine.toLowerCase())+'<span><b>'+esc(o.mine.length===1?'Mine '+o.mine:mineTitle(o.mine))+'</b><small>'+[o.minutes?minutesText(Math.max(1,o.minutes)):'',o.xp?'+'+logAmount(o.xp)+' XP':''].filter(Boolean).join(' · ')+'</small></span></li>').join('')+'</ol>'}
const wantLine=s=>usable(s,'gems')&&checked(s)&&s.want.gems>0?'<p>That is <b>'+logAmount(s.gems.gain/sessionHours(s,'gems'))+'</b> gems per hour. BoundCore expected '+logAmount(wanted(s,'gems'))+' without a pause'+(s.lift?', counting '+esc(liftWords(s)):'')+'.</p>':''
const blockLine=s=>{if(s.live)return liveBlockLine(s);const h=checked(s)&&saleBlocks(s)&&handMined(s);return s.blocks?'<p>Your treasure map counted <b>'+fmt(s.blocks)+'</b> blocks.</p>':h?'<p>No treasure map, so your blocks are <b>counted from your sales</b>: about '+fmt(Math.round(h.n/10)*10)+' mined by hand, give or take '+Math.round(100*h.off)+'%.</p>':''}
const longestRest=s=>Math.max(0,Math.floor(s.minutes-(s.minutes>10?5:1)))
const awayField=s=>'<label class="away" data-tiphead="Time away" data-tip="Breaks, selling or anything else that wasn’t mining. It is taken off, so your numbers per hour stay fair.">Minutes away from mining<input data-rest type="number" min="0" max="'+longestRest(s)+'" value="'+(Math.round(s.rest*10)/10||'')+'" placeholder="0"></label>'
const soldLine=s=>s.sold?'<p>You sold '+fmt(s.sold.items)+' blocks for <b>'+fmt(s.sold.total)+'</b> gems'+(s.sold.n>1?' in '+s.sold.n+' sales':'')+'.'+(s.gems?.sold?' That is used instead of your rounded gems, so it doesn’t matter what you bought.':'')+'</p>':''
function waitCard(s){
 const {ready,odd,title}=askAbout(s),pick=s.pickMine||s.mines.join(),back=canGoBack(s),warn=s.unsold||odd.length
 const backButton=back?'<button'+(s.unsold?' class="primary"':'')+' data-log="back" data-tiphead="Go back" data-tip="Your session runs again from '+clockText(s.from)+'. Finish it when you are ready.">Go back</button>':''
 const answers=s.unsold?backButton+'<button data-log="anyway"'+(ready?'':' disabled')+'>I did sell, count it</button><button data-log="no">Skip it</button>':odd.length?'<button class="primary" data-log="no">Skip it</button>'+backButton+'<button data-log="anyway">Count it anyway</button>':'<button class="primary" data-log="yes"'+(ready?'>Count it':' disabled>Checking the numbers…')+'</button>'+backButton+'<button data-log="no">Skip it</button>'
 return '<article class="card session'+(warn?' odd':'')+'" data-session="'+s.id+'"><div class="line head"><h2>'+title+'</h2><span class="dim">'+clockText(s.from)+' to '+clockText(s.id)+', '+minutesText(s.minutes)+'</span></div><p class="earned">'+(logGain(s)||'Nothing gained that BoundCore can see.')+'</p>'
 +(s.unsold?'<p class="warn">'+(s.unsold==='none'?'BoundCore saw no sale in this session, so the gems for those blocks are missing.':'Your last sale was '+minutesText(s.unsold)+' before the end. If you mined on after it, those gems are missing.')+(back?' Go back, sell in the game and finish again. Your start stays.':'')+'</p>':'')
 +s.notes.map(n=>'<p>'+esc(n)+'</p>').join('')
 +(odd.length?'<p class="warn">'+odd.map(o=>o.text).join(' ')+' '+whyOdd(odd)+'</p>':'')
 +wayLine(s)+soldLine(s)+wantLine(s)+blockLine(s)
 +'<div class="line fixes">'+awayField(s)+sellerPick(salesOf(s))+'</div>'+procBox(s)
 +(s.slip&&s.rest!==s.slip?'<p>You finished this session once before, '+minutesText(s.slip)+' earlier. If you didn’t mine in between, <button class="link" data-slip>take '+minutesText(s.slip)+' off</button>.</p>':'')
 +'<div class="line">'+answers+exportOne(s)+'</div>'
 +'<details'+(s.open?' open':'')+'><summary>Something else was different</summary><div class="fields"><label>Where you mined<select data-mine>'+mineChoices(s).map(id=>'<option value="'+id+'"'+(id===pick?' selected':'')+'>'+mineList(id.split(','))+'</option>').join('')+'</select></label></div>'
 +(s.gems?'<label class="check"><input data-nogems type="checkbox"'+(s.noGems?' checked':'')+'><span>'+(s.gems.sold?'I had blocks left to sell, so leave the gems out':'I bought something with gems, or had blocks left to sell, so leave the gems out')+'</span></label>':'')+'</details></article>'
}
// The list you go through at the start and at the finish.
function stepList(run){
 const s=stepsNow(),end=run.step==='finish',maps=((run.dump||mineLog.last)?.maps||[]).filter(m=>m.need&&m.have<m.need),map=maps[0]
 const row=(done,own,key,title,text)=>'<li'+(done?' class="did"':'')+'><label><input type="checkbox"'+(done?' checked':'')+(own?' data-tick="'+key+'"':' disabled')+'><span><b>'+title+'</b><small>'+text+'</small></span></label></li>'
 return '<ol class="runSteps">'
 +row(s.bag,run.bag||!s.bag,'bag','Sell your blocks, so your bag is empty',s.bag&&!run.bag?'You sold at '+clockText(s.sale)+'.':'This ticks itself when BoundCore sees your sale. Bag already empty? Tick it.')
 +row(s.xp,run.xp||!s.xp,'xp','Type <code>/xpinfo</code>',s.xp&&!run.xp?'Seen.':run.dump?'<span class="warn">Your dump had no fresh /xpinfo in it.</span> Type /xpinfo, then /mbqol dump again. If you did type it, tick it.':'Do this before the dump, because the dump takes it along.')
 +row(s.dump,false,'dump','Type <code>/mbqol dump</code>',s.dump?'Read, from '+clockText(run.dump.time)+'.':run.late?'<span class="warn">You sold after your last dump.</span> Dump once more.':'Last, with your pickaxe in your hand. '+(end?'It ends':'It starts')+' the session.')
 +'</ol><p class="mapTip"><b>Recommended:</b> '+(end?'keep an unfinished treasure map on you.':'carry an unfinished treasure map.')+(map?' Your last dump showed '+mapWords(map)+'.':' It counts your blocks, which shows how often they hold shards. Without one, BoundCore counts them from your sales, which is less exact.')+'</p>'
}
const mapWords=m=>'a '+WIKI.items.find(i=>i.id===m.id).name.replace(' Treasure Map',' map')+' at '+fmt(m.have)+' of '+fmt(m.need)
const runMinutes=run=>minutesText(Math.max(0,(Date.now()-run.start.time)/6e4))
function startCard(){
 const run=freshRun(),card=(title,buttons,body,on)=>'<div class="card logStart'+(on?' on':'')+'"><div class="line head"><h2>'+title+'</h2><span class="line">'+buttons+'</span></div>'+body+'</div>'
 if(!run)return card('Mining session','<button class="primary" data-run="start">Start session</button>','<p>Press Start session when you are about to mine, and Finish session when you are done. BoundCore shows you what to do each time. A dump at any other time leaves the Mining log alone.</p>'+looseLine())
 const spare=spareDump(),use=spare?'<p>Did this already? <button class="link" data-run="spare">Use your dump from '+clockText(spare.time)+'</button></p>':''
 if(run.step==='start')return card('Before you mine','<button data-run="cancel">Cancel</button>',stepList(run)+use,true)
 const l=run.start,sold=mineLog.sales.filter(o=>o.time>l.time),long=(Date.now()-l.time)/6e4>=logRules.most,open=(l.maps||[]).find(m=>m.need&&m.have<m.need)
 const now='<p class="earned">Started at '+clockText(l.time)+' with <b>'+logAmount(l.gems??0)+'</b> gems and <b>'+logAmount(l.shards??0)+'</b> shards</p>'
 if(run.step==='finish')return card('Finish your session','<button data-run="mine">Keep mining</button><button data-run="cancel">Cancel session</button>',now+stepList(run)+use+looseLine(),true)
 return card('Session running, <span data-runtime>'+runMinutes(run)+'</span>','<button class="primary" data-run="finish">Finish session</button><button data-run="cancel">Cancel session</button>',now
 +(sold.length?'<p>Sold so far: <b>'+fmt(sold.reduce((t,o)=>t+o.items,0))+'</b> blocks for <b>'+fmt(sold.reduce((t,o)=>t+o.total,0))+'</b> gems.</p>':'')
 +(open?'<p>Your treasure map counts your blocks.</p>':'')
 +(l.undone?'<p>You went back to it. Sell your blocks, then finish again.</p>':'<p>Just mine. You can sell and dump as often as you like, and you can close BoundCore.</p>')
 +(long?'<p class="warn">This has been running for a long time. If you forgot to finish it, press Finish session and use an earlier dump, or cancel it.</p>':'')+looseLine(),true)
}
function realCard(){
 const list=counted(),p=Object.fromEntries(logKinds.map(([k])=>[k,{...pooled(list,k),ok:pooled(list,k,false).ok}])),lifted=list.slice(-logRules.recent).some(s=>s.lift),any=mineLog.done.length
 const tile=([k,name,art])=>{
  const o=p[k],tone={gems:'#e8c261',shards:'#8ea2ff',xp:'var(--xp)'}[k];if(!o.n)return '<div class="card real" style="--tone:'+tone+'"><h3>'+glyph(art)+'Your '+name+' per hour</h3><strong class="none">–</strong><p>'+(k==='xp'?'A session with /xpinfo at the start and the finish measures it.':'Nothing measured yet.')+'</p></div>'
  const need=[o.n<logRules.sessions?o.n+' of '+logRules.sessions+' sessions':'',o.hours<logRules.hours?minutesText(o.hours*60)+' of '+logRules.hours*60+' min':''].filter(Boolean).join(', ')
  return '<div class="card real" style="--tone:'+tone+'"><h3>'+glyph(art)+'Your '+name+' per hour</h3><strong>'+logAmount(o.rate)+'</strong>'
  +(k==='shards'?'<p>The wiki doesn’t say how often blocks hold shards, so BoundCore starts from 1 in 37, as recorded sessions showed, until your log can tell.</p>':'<p>BoundCore expected '+logAmount(o.want)+' '+(k==='gems'&&lifted?'with your pet and banker bonus, ':'')+'for mining without a pause. You reach <b>'+Math.round(100*o.factor)+'%</b> of that.</p>')
  +'<p class="'+(o.ok?'gain':'dim')+'">'+(o.ok?'Used in Next Move':need?'Needs more: '+need:'Your sessions still differ too much to rely on. More of them will settle it.')+'</p></div>'
 }
 return '<h2 class="gap">What you really earn</h2><div class="reals">'+logKinds.map(tile).join('')+'</div>'+(any&&list.length<any?'<p class="hint">Working out what BoundCore expected…</p>':'')
 +'<p class="hint">'+(any?'From your last '+Math.min(logRules.recent,any)+(any===1?' session':' sessions')+'. ':'')+'Next Move uses these numbers for how long things take and when they pay for themselves. A total can’t show which enchant did what, so the simulation itself stays as it is.</p>'
}
// How often a block holds shards. It stays a guess, with how far off it may be, until findRate is sure.
function findCard(){
 const f=blockFinds(counted()),near=f.n?Math.round(1/f.p):0
 return '<div class="card finds"><div class="line head"><h2>How often a block holds shards</h2>'+(f.n?'<span class="'+(f.ok?'gain':'dim')+'">'+(f.ok?'Used in Next Move':'Still a guess')+'</span>':'')+'</div>'
 +(f.n?'<p class="earned">About <b>1 in '+near+'</b> blocks you mine by hand'+(f.ok?'':', give or take '+Math.max(1,Math.round(100*f.off))+'%')+'</p><p>From about '+fmt(Math.round(f.blocks/100)*100)+' blocks in '+f.n+(f.n===1?' session':' sessions')+'. Your Archaeologist, mutations and pickaxe are already taken out, so it also holds for other builds.'+(f.sales?' '+(f.sales===f.n?'No session had a treasure map':f.sales+(f.sales===1?' session had no treasure map':' sessions had no treasure map'))+', so '+(f.sales===1&&f.n>1?'its':'the')+' blocks were counted from your sales. That is less exact.':'')+'</p>'
  +(f.ok?'':'<p class="dim">'+(f.agree?'Next Move uses it after '+findRules.least+' sessions, once it is within '+100*findRules.off+'%.':'Your sessions differ too much to rely on. A booster, an Armadillo or a Shard Rock can do that.')+'</p>')
  :'<p>The wiki doesn’t say, but your sessions can show it. Carry an unfinished treasure map from start to finish. The map counts your blocks, your XP tells which ones you mined by hand, and every session you count makes it more exact. Without a map your sales are counted instead, which is less exact.</p>')+'</div>'
}
// Your newest sale that lists its blocks, and where its bonus came from.
function saleCard(){
 const s=mineLog.sales.findLast(s=>s.rows?.length),n=mineLog.sales.length;if(!s)return ''
 // Your own choice can settle a sale that fits more than one combination. When it can't be right, the card says so and leaves the rest unnamed.
 const seen=saleBonus(s),bonus=seen?.parts||s.how==null?seen:saleBonus(s,[s.how])||seen,p=bonus?.parts,rank=bonus&&storeRanks.find(r=>r.id===bonus.rank),pc=v=>'+'+ +v.toFixed(1)+'%',clash=p&&s.how!=null&&s.how!==p.banker
 const added=p?[p.pet&&'Tortoise '+pc(p.pet),p.banker&&(clash?'something else ':sellerName(p.banker)+' ')+pc(p.banker),p.booster&&'Sell Booster '+pc(p.booster),p.land&&'Deadlands '+pc(p.land)].filter(Boolean):[],top=p?[rank&&rank.name+' '+pc(100*rank.bonus),p.stone&&'milestones '+pc(p.stone)].filter(Boolean):[]
 const rows=s.rows.toSorted((a,b)=>b[1]*b[2]-a[1]*a[2]),base=rows.reduce((t,r)=>t+r[1]*r[2],0)
 return '<div class="card"><div class="line head"><h2>Your last sale</h2><span class="dim">'+ago(s.time)+'</span></div><p class="earned"><b>'+fmt(s.items)+'</b> blocks for <b>'+fmt(s.total)+'</b> gems</p>'
 +(s.bonus?'<p>Sell bonus '+s.bonus+'x'+(added.length||top.length?': '+listText(added)+(added.length&&top.length?', then ':'')+(top.length?listText(top)+(added.length?' on top':''):''):'')+'.</p>':'')
 +(clash?'<p class="warn">'+(p.banker?'The game paid '+p.banker+'% more than /sell gives, which is exactly what a '+sellerName(p.banker)+' pays.'+(p.banker===sellers()[1][0]?' That is the seller under the “Sell here” sign at every mine.':''):'The receipt shows no bonus from a banker.')+'</p>':'')
 +'<div class="line fixes">'+sellerPick([s])+'</div>'
 +'<details class="saleRows"><summary>What the blocks brought</summary><div class="tableScroll"><table class="logTable"><thead><tr><th>Block</th><th>Sold</th><th>Price</th><th>Share of the gems</th></tr></thead><tbody>'+rows.map(([b,k,v])=>'<tr><td>'+esc(b)+'</td><td>'+fmt(k)+'</td><td>'+fmt(v)+'</td><td>'+(100*k*v/base).toFixed(1)+'%</td></tr>').join('')+'</tbody></table></div></details>'+(n>1?'<p class="hint">'+n+' sales saved so far.</p>':'')+'</div>'
}
function compareCard(){
 const by=new Map();for(const s of mineLog.done){const key=Object.keys(s.lv).sort()+'|'+s.mines;by.set(key,[...(by.get(key)||[]),s])}
 if(by.size<2)return ''
 const rows=[...by.values()].map(list=>({list,s:list.at(-1),plain:rates(list,'gems',true),gems:rates(list,'gems'),shards:rates(list,'shards'),xp:rates(list,'xp'),moved:list.some(x=>JSON.stringify(x.lv)!==JSON.stringify(list[0].lv))})).sort((a,b)=>(b.gems.mean||0)-(a.gems.mean||0))
 // Builds are only compared inside one mine, because prices differ between mines.
 const says=[...new Set(rows.map(r=>r.s.mines.join()))].map(m=>{const [a,b]=rows.filter(r=>r.s.mines.join()===m&&r.gems.n);return a&&b?'<p>'+esc('In '+(m.includes(',')?'':'mine ')+mineList(m.split(',')).replace(/^Mines/,'mines')+': ')+(clearlyMore(a.plain,b.plain)?'the first one clearly earns more gems than the next.'+(rows.some(r=>r.list.some(s=>s.lift))?' Pet and banker bonuses are left out of that.':''):clearlyMore(b.plain,a.plain)?'the second one clearly earns more, once pet and banker bonuses are left out.':a.gems.n<logRules.sessions||b.gems.n<logRules.sessions?'too early to say. Each build needs '+logRules.sessions+' sessions.':'no clear winner, the gap could be luck.')+'</p>':''}).join('')
 return '<div class="card"><h2>Your builds compared</h2><p class="hint">Measured in the game, per hour.</p><div class="tableScroll"><table class="logTable"><thead><tr><th>Build</th><th>Mine</th><th>Sessions</th><th>Gems</th><th>Shards</th><th>Rank XP</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+logBuild(r.s)+(r.moved?'<small>Levels changed in between</small>':'')+'</td><td>'+mineList(r.s.mines)+'</td><td>'+r.list.length+'</td>'+logKinds.map(([k])=>'<td>'+(r[k].n?logAmount(r[k].mean):'–')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+says+'</div>'
}
// Your counted sessions, each with its own Delete button. A click on the time opens one, to look at it or set the time away.
let openDone=0,allDone=false
function doneCard(){
 const n=mineLog.done.length;if(!n)return '<div class="card"><div class="line head"><h2>Your sessions</h2>'+exportAll()+'</div><p>None counted yet. Every session you count shows up here, with a Delete button beside it.'+(mineLog.wait.length?' One that isn’t counted yet goes away with “Skip it”.':'')+'</p></div>'
 const few=8,cell=(s,k)=>usable(s,k)?logAmount(s[k].gain/sessionHours(s,k))+(s[k].step?'<small>± '+logAmount(s[k].step/sessionHours(s,k))+'</small>':''):'–'
 const more=s=>'<tr class="more" data-session="'+s.id+'"><td colspan="8"><p class="earned">'+logGain(s)+'</p><p>'+clockText(s.from)+' to '+clockText(s.id)+', '+minutesText(s.minutes)+(s.rest>=.5?' with '+minutesText(s.rest)+' away':'')+'.</p>'+s.notes.map(n=>'<p>'+esc(n)+'</p>').join('')+wayLine(s)+soldLine(s)+wantLine(s)+blockLine(s)+'<div class="line fixes">'+awayField(s)+sellerPick(salesOf(s))+'</div>'+procBox(s)+'</td></tr>'
 return '<div class="card"><div class="line head"><h2>Your sessions</h2>'+exportAll()+'</div><p class="hint">Click a time to open that session and set your time away. Delete takes it out of all your numbers.</p><div class="tableScroll"><table class="logTable"><thead><tr><th>When</th><th>Mined</th><th>Where</th><th>Build</th><th>Gems per hour</th><th>Shards per hour</th><th>Rank XP per hour</th><th></th></tr></thead><tbody>'
 +mineLog.done.toReversed().slice(0,allDone?300:few).map(s=>'<tr><td><button class="link" data-logopen="'+s.id+'" aria-expanded="'+(s.id===openDone)+'"><i>'+(s.id===openDone?'▾':'▸')+'</i> '+new Date(s.from).toLocaleDateString([],{day:'numeric',month:'short'})+' '+clockText(s.from)+'</button></td><td>'+minutesText(sessionHours(s,s.xp&&!s.gems&&!s.shards?'xp':'gems')*60)+'</td><td>'+mineList(s.mines)+'</td><td>'+logBuild(s)+'</td>'+logKinds.map(([k])=>'<td>'+cell(s,k)+'</td>').join('')+'<td class="drop">'+(s.panel?'':'<button data-addprocs="'+s.id+'">Add procs</button> ')+exportOne(s)+' <button data-session="'+s.id+'" data-log="drop" aria-label="Delete the session from '+clockText(s.from)+'">Delete</button></td></tr>'+(s.id===openDone?more(s):'')).join('')+'</tbody></table></div>'+(n>few?'<button class="link" data-logall>'+(allDone?'Show fewer':'Show all '+n)+'</button>':'')+'<p class="hint">± is how far off the game’s rounded totals can make it.</p></div>'
}
function logPage(){
 const box=$('log'),opened=!!box.querySelector('.saleRows[open]'),typing=box.contains(document.activeElement)&&document.activeElement.matches('input,select');if(typing)return
 const cards=own=>mineLog.wait.filter(s=>!!s.own===own).toReversed().map(waitCard).join('')
 redraw(box,cards(true)+(live.join?liveLogCard():startCard())+cards(false)+doneCard()+realCard()+procCard()+findCard()+saleCard()+compareCard())
 if(opened)box.querySelector('.saleRows')?.setAttribute('open','')
}
// On Home, above the line about the game file.
function logHome(){
 const run=freshRun(),s=mineLog.wait.findLast(s=>s.own),row=(text,buttons)=>'<div class="thin ask"><p>'+text+'</p>'+buttons+'</div>'
 const now=!run?'':run.step==='start'?row('<b>Starting a mining session.</b> Follow the steps in the Mining log.','<button class="primary" data-page="log">Show the steps</button>'):row('<b>Mining session running, <span data-runtime>'+runMinutes(run)+'</span></b>',run.step==='finish'?'<button class="primary" data-page="log">Show the last steps</button>':'<button class="primary" data-run="finish">Finish session</button><button class="link" data-page="log">Details</button>')
 if(!s)return now
 const {ready,odd,title}=askAbout(s),warn=s.unsold||odd.length
 return now+'<div class="thin ask" data-session="'+s.id+'"><p><b'+(warn?' class="warn"':'')+'>'+title+(s.unsold?'':'.')+'</b> '+logGain(s)+' in '+minutesText(s.minutes)+'.</p>'+(warn?'<button class="primary" data-page="log">Take a look</button>':'<button class="primary" data-log="yes"'+(ready?'>Count it':' disabled>Checking…')+'</button><button class="link" data-page="log">Details</button>')+'</div>'
}
function logBadge(){
 const b=document.querySelector('#menu [data-page="log"]');if(!b)return
 const n=mineLog.wait.filter(s=>s.own).length,on=!!mineLog.run?.start;let i=b.querySelector('i');if(!n&&!on)return i?.remove()
 if(!i){i=document.createElement('i');b.append(i)}
 i.textContent=on?'on':n;i.setAttribute('aria-label',on?'session running':n+' to check')
}
function initLog(){
 readLog();logBadge()
 const redraw=()=>{if(current==='log'){document.activeElement?.blur?.();logPage()}else if(current==='home')home()}
 document.addEventListener('click',e=>{
  const press=e.target.closest('[data-run]')?.dataset.run
  if(press){
   const was=mineLog.run,put=run=>{mineLog.run=run;saveLog()}
   if(press==='start'&&!was)put({step:'start',since:Date.now()})
   if(press==='finish'&&was?.step==='on')put({step:'finish',since:Date.now(),start:was.start})
   if(press==='mine'&&was?.step==='finish')put({step:'on',start:was.start})
   if(press==='spare'){const l=spareDump();if(l){put({...was,dump:l,old:true,late:false});tryRun()}}
   if(press==='cancel'&&was){put(null);if(was.start)say('Session cancelled. Nothing was counted.',()=>{if(!mineLog.run){put(was);redraw()}})}
   if(press==='finish'&&current!=='log')page('log')
   return redraw()
  }
  if(e.target.closest('[data-logall]')){allDone=!allDone;return redraw()}
  const row=e.target.closest('[data-logopen]');if(row){openDone=+row.dataset.logopen===openDone?0:+row.dataset.logopen;return redraw()}
  if(e.target.closest('[data-slip]')){const s=mineLog.wait.find(s=>s.id===+e.target.closest('[data-session]').dataset.session);if(s){s.rest=s.slip;saveLog();redraw()}return}
  const b=e.target.closest('[data-log]');if(!b)return
  const id=+b.closest('[data-session]').dataset.session,what=b.dataset.log,s=[...mineLog.wait,...mineLog.done].find(s=>s.id===id);if(!s)return
  if(what==='back'){if(canGoBack(s)){const put=goBack(s);say('Your session runs again.',()=>{put();redraw()})}return redraw()}
  // A change made just before the click can turn the answer around, so it is checked once more.
  if(what==='yes'&&(s.unsold||!checked(s)||doubtsAbout(s,counted()).length)){redraw();return fillWants()}
  const {wait,done}=mineLog,back=()=>{mineLog.wait=wait;mineLog.done=done;saveLog();redraw();fillWants()}
  mineLog.wait=wait.filter(x=>x.id!==id)
  if(what==='yes'||what==='anyway'){
   const {open,pickMine,start,end,slip,...rest}=s;mineLog.done=[...done,{...rest,mines:minesOf(s),...((pickMine&&!trailNow(s))&&{trail:null})}].sort((a,b)=>a.id-b.id).slice(-300)
   say('Counted. See it in your Mining log.',back)
  }else{mineLog.done=done.filter(x=>x.id!==id);say(what==='no'?'Skipped.':'Session deleted. Your numbers no longer use it.',back)}
  saveLog();redraw();fillWants()
 })
 $('log').addEventListener('change',e=>{
  const d=e.target.dataset,later=()=>setTimeout(()=>{if(current==='log'&&(document.activeElement===e.target||!$('log').contains(document.activeElement)))redraw()},300)
  if(d.tick){if(mineLog.run)mineLog.run={...mineLog.run,[d.tick]:e.target.checked};saveLog();tryRun();return redraw()}
  if(d.sold){const times=d.sold.split(',').map(Number);if(e.target.value!=='')mineLog.sales=mineLog.sales.map(s=>times.includes(s.time)?{...s,how:+e.target.value}:s);setLifts();saveLog();return later()}
  const id=+e.target.closest('[data-session]')?.dataset.session,s=mineLog.wait.find(s=>s.id===id)||d.rest!=null&&mineLog.done.find(s=>s.id===id);if(!s)return
  if(d.rest!=null){s.rest=Math.max(0,Math.min(longestRest(s),Math.floor(+e.target.value||0)));e.target.value=s.rest||''}
  if(d.mine!=null)s.pickMine=e.target.value
  if(d.nogems!=null)s.noGems=e.target.checked
  saveLog();fillWants()
  // A moment later, so a click on a button right after typing still lands.
  later()
 })
 $('log').addEventListener('toggle',e=>{const s=mineLog.wait.find(s=>s.id===+e.target.closest('[data-session]')?.dataset.session);if(s)s.open=e.target.open},true)
 setInterval(()=>{if(current==='log'&&!mineLog.wait.length)logPage();else if(mineLog.run?.start)for(const o of document.querySelectorAll('[data-runtime]'))o.textContent=runMinutes(mineLog.run)},3e4)
 fillWants()
}
