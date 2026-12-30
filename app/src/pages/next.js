// The Next Move page: what to do with your shards and gems, worked out by advise.js in the background worker.
const nextGoals=[
 {id:'all',name:'All-round',about:'Gems, shards and rank XP count equally.',unit:'income',tone:'#5fdccb'},
 {id:'gems',name:'Gems',about:'Only gems per hour count.',unit:'gems',tone:'#e8c261'},
 {id:'shards',name:'Shards',about:'Only shards per hour count. Faster Turbo helps most.',unit:'shards',tone:'#8ea2ff'},
 {id:'xp',name:'Rank-ups',about:'Only rank XP per hour counts.',unit:'rank XP',tone:'#a6d66f'}
]
const nextGoal=()=>nextGoals.find(g=>g.id===state.nextGoal)||nextGoals[0]
const pickTable=WIKI.tables.pickaxes[3].map(([name,prestige,gems,limit,speed,effects,mould])=>{
 const id=name.toLowerCase(),x=WIKI.rules.pickaxes[id]||{}
 return {id,name:name+' Pickaxe',prestige,cost:gems,cap:limit,effects,mould,cobalt:!!x.cobalt,gear:{speed,xp:x.xp||0,shards:x.shards||0,turbo:x.turbo||0,twice:x.twice||0}}
}).filter(p=>p.id!=='carnelian')
const pickById=id=>pickTable.find(p=>p.id===id)
const openPicks=()=>pickTable.filter(p=>p.prestige<=+state.prestige)
// Your weight limit gives away the pickaxe unless you say which one you use.
function pickNow(){
 const said=openPicks().find(p=>p.id===state.pick)
 if(state.cobalt)return pickById('cobalt')
 if(said&&said.cap===+state.cap)return said
 return openPicks().find(p=>p.cap===+state.cap&&!p.mould)||said||pickById('scrap')
}
const ownedPicks=()=>[...new Set(['scrap',pickNow().id,...(state.picks||[])])].filter(id=>openPicks().some(p=>p.id===id)||id===pickNow().id)
const turboSteps=WIKI.tables.turbo[3].map(([tier,cost,cores,seconds,bar])=>({tier,cost,cores,seconds,bar}))
const prestigeRow=n=>WIKI.tables.prestiges[3].find(r=>r[0]===n)
const lastRank=p=>Math.min(25,6+3*p)
// XP for every rank of a prestige. The wiki prints them only for the first one, and a total for the others. The curve fits both.
function rankXp(prestige){
 const {rise,power}=WIKI.rules.rankCurve,n=lastRank(prestige)+1,total=prestigeRow(Math.min(40,prestige+1))[2]
 const share=Array.from({length:n},(_,i)=>1+rise*(i/(n-1))**power),sum=share.reduce((a,b)=>a+b)
 return share.map(v=>v*total/sum)
}
function prestigePlan(){
 const p=+state.prestige;if(p>=40)return null
 const row=prestigeRow(p+1),last=lastRank(p),rank=Math.min(last,state.rank.charCodeAt(0)-65),xp=rankXp(p).slice(rank),known=xpKnown(),least=xp.slice(1).reduce((a,b)=>a+b,0)
 // A screenshot from the last two hours counts as exact. An older one is the most it can still be.
 return {to:p+1,cost:row[1],opens:row[3],last:rank===last,lastRank:String.fromCharCode(65+last),xpMost:known?known.left:xp.reduce((a,b)=>a+b),xpLeast:known?.fresh?known.left:least,known}
}
const elderMines=WIKI.mines.filter(m=>m.schedule).sort((a,b)=>a.prestige-b.prestige)
// Where an Elder Mine is in its cycle. The times are fixed in UTC, so your clock is all it needs.
function elderTime(m,now=Date.now()){
 const {start,open,closed}=m.schedule,cycle=(open+closed)*6e4,at=((now-start)%cycle+cycle)%cycle,isOpen=at<open*6e4
 return {open:isOpen,left:isOpen?open*6e4-at:cycle-at,next:now+(isOpen?open*6e4-at:cycle-at)}
}
const openElders=()=>elderMines.filter(m=>m.prestige<=+state.prestige)
const ownLevel=n=>state.lv[n]===0||state.onlyOwned&&!(state.lv[n]>0)?0:Math.max(1,lv(n))
function nextInput(){
 const now=currentPrices(undefined,true),set=setup({usual:true}),lv0={},pick=pickNow(),own=ownedPicks(),key=mineKey(),p=prestigePlan(),tier=+state.turboTier||0
 // 0 is an enchant you do not own yet. Its first level is part of the price.
 for(const x of data)lv0[x.id]=ownLevel(x.name)
 const pool=data.filter(allowed).map(x=>x.id).filter(id=>!neverSuggested.includes(id)),usable=n=>allowed(get(n))&&lv0[idOf(n)]>0
 const below=key.length===1?Math.max(0,state.rank.charCodeAt(0)-key.charCodeAt(0)):0
 return {slots:Object.fromEntries(Object.keys(state.mut||{}).map(id=>[id,slotsOf(id)])),real:realFactors(),goal:nextGoal().id,shards:+state.shards||0,gems:+state.gems||0,lv:lv0,pool,pins:state.pins.filter(usable).map(idOf).sort(),build:state.build.filter(usable).map(idOf).sort(),
  set:{...set,must:[],pool:[]},turbo:turboSteps[tier],tier,tiers:turboSteps,xpShare:Math.max(0,1-WIKI.rules.xp.belowRank*below),
  pick:pick.id,picks:pickTable.filter(x=>x.prestige<=+state.prestige||own.includes(x.id)).filter(x=>own.includes(x.id)||!x.mould).map(x=>({id:x.id,cap:x.id===pick.id?+state.cap:x.cap,cost:x.cost,gear:x.gear,cobalt:x.cobalt,owned:own.includes(x.id),buy:!x.mould})),
  prestige:p&&{cost:p.cost,xpLeft:p.xpLeast},
  elder:['all','gems'].includes(nextGoal().id)?openElders().map(m=>({id:m.id,mine:mineOf(m.id,priced(mixOf(m.blocks,m.average),now))})):[]}
}
// ── Page ─────────────────────────────────────────────────────────
// Reads 120000, 120,000, 120.000, 120k and 1.2m.
function readAmount(text){
 let t=String(text).trim().toLowerCase().replace(/\s/g,'');const unit=/[km]$/.test(t)?t.at(-1):''
 if(unit)t=t.slice(0,-1).replace(/,(?=\d{1,2}$)/,'.')
 else if(/^[1-9]\d{0,2}(\.\d{3})+$/.test(t))t=t.replaceAll('.','')
 t=t.replaceAll(',','')
 return /^\d+(\.\d+)?$/.test(t)||/^\.\d+$/.test(t)?Math.round(t*({k:1e3,m:1e6}[unit]||1)):null
}
const plus=v=>'+'+fmt(+v.toFixed(v<10?1:0))+'%'
const hoursText=h=>h<1?'about '+Math.max(5,Math.round(h*12)*5)+' minutes of mining':h<10?'about '+fmt(Math.round(h*2)/2)+(Math.round(h*2)/2===1?' hour':' hours'):'about '+fmt(Math.round(h))+' hours of mining'
const listText=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a.at(-1)
const levelName=(id,to)=>enchantName(id)+' to level '+to
const nextTime=ms=>{const s=Math.max(0,Math.ceil(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s/60)%60;return h?h+' h '+m+' min':m>=10?m+' min':m+':'+String(s%60).padStart(2,'0')+' min'}
const clockText=t=>new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
const elderText=m=>{const t=elderTime(m);return (t.open?'Open, closes in ':'Opens in ')+nextTime(t.left)}
// Keeps every countdown on the page moving, and redraws when a mine opens or closes.
setInterval(()=>{
 if(current==='next'&&nextView.plan&&nextView.doors!==elderDoors())showNext(nextView.plan)
 document.querySelectorAll('[data-elder]').forEach(el=>{
 const m=elderMines.find(m=>m.id===el.dataset.elder),t=elderTime(m);el.textContent=el.dataset.short!=null?elderShort(m):elderText(m)
 el.classList.toggle('open',t.open)
 const at=el.parentElement.querySelector('[data-at]');if(at)at.textContent=elderAt(t)
 })
},1000)
const elderShort=m=>{const t=elderTime(m);return (t.open?'Open · ':'')+nextTime(t.left)}
const elderAt=t=>(t.open?'until ':'at ')+clockText(t.next)+' your time'

function nextAsk(){
 const g=nextGoal(),pick=pickNow(),own=ownedPicks(),money=(id,label,v)=>'<label>'+label+'<input id="'+id+'" inputmode="decimal" autocomplete="off" placeholder="0" value="'+(v?fmt(v):'')+'"></label>'
 $('nextAsk').innerHTML='<div class="card asks">'+money('myShards','Your shards',state.shards)+money('myGems','Your gems',state.gems)
 +'<label>Pickaxe in use<select id="myPick">'+openPicks().map(p=>'<option value="'+p.id+'"'+(p.id===pick.id?' selected':'')+'>'+p.name.replace(' Pickaxe','')+' · '+p.cap+' weight</option>').join('')+'</select></label>'
 +'<label>Turbo upgrade<select id="myTurbo">'+turboSteps.map(t=>'<option value="'+t.tier+'"'+(t.tier===(+state.turboTier||0)?' selected':'')+'>'+(t.tier||'None')+'</option>').join('')+'</select></label>'
 +'<label>I want more<select id="myGoal">'+nextGoals.map(o=>'<option value="'+o.id+'"'+(o.id===g.id?' selected':'')+'>'+({all:'Of everything',gems:'Gems',shards:'Shards',xp:'Rank XP'}[o.id])+'</option>').join('')+'</select></label></div>'
 +(openPicks().length>2?'<details class="also"><summary>Other pickaxes you own'+(own.length>2?': '+own.filter(id=>id!=='scrap'&&id!==pick.id).map(id=>pickById(id).name.replace(' Pickaxe','')).join(', '):'')+'</summary><div class="line">'+openPicks().filter(p=>p.id!=='scrap'&&p.id!==pick.id).map(p=>'<button class="toggle" data-own="'+p.id+'" aria-pressed="'+own.includes(p.id)+'">'+p.name.replace(' Pickaxe','')+'</button>').join('')+'</div></details>':'')
}
const trustChip=(kind,text)=>'<span class="trust '+kind+'" data-tiphead="'+{sure:'Clear',close:'Close call',guess:'Partly a guess'}[kind]+'" data-tip="'+esc(text)+'">'+{sure:'Clear pick',close:'Close call',guess:'Partly a guess'}[kind]+'</span>'
const moveCard=(o,box='card ')=>'<article class="'+box+'move'+(o.main?' main':'')+'"'+(o.id?' id="'+o.id+'"':'')+'><div class="art">'+o.art+'</div><div class="say"><span class="tag">'+o.tag+'</span><h2>'+o.title+'</h2><p>'+o.why+'</p>'+(o.extra||'')+(o.more?'<details><summary>Details</summary><div class="more">'+o.more+'</div></details>':'')+'</div><div class="worth">'+(o.gain?'<strong>'+o.gain+'</strong><span>'+o.unit+'</span>':'')+(o.trust||'')+(o.button||'')+'</div></article>'
const buildRow=ids=>'<div class="kit">'+ids.map(id=>'<button data-info="'+id+'">'+icon(enchantName(id))+enchantName(id)+'</button>').join('')+'</div>'
const diffText=(from,to)=>{const add=to.filter(id=>!from.includes(id)).map(enchantName),off=from.filter(id=>!to.includes(id)).map(enchantName);return add.length&&off.length?'Put on '+listText(add)+'. Take off '+listText(off)+'.':add.length?'Put on '+listText(add)+'.':off.length?'Take off '+listText(off)+'.':''}
const blankIds=ids=>ids.filter(id=>state.lv[enchantName(id)]==null)
const blankNote=ids=>{const b=blankIds(ids).map(enchantName);return b.length&&state.onlyOwned?'<p>No level entered for '+listText(b)+', so this counts '+(b.length>1?'them':'it')+' as not owned. <button class="link" data-page="library">Already have '+(b.length>1?'them':'it')+'?</button></p>':b.length?'<p class="warn">You haven’t entered '+(b.length>1?'levels':'a level')+' for '+listText(b)+'. The app counts '+(b.length>1?'them':'it')+' as level '+state.level+'. <button class="link" data-page="library">Enter '+(b.length>1?'levels':'it')+'</button></p>':''}
const buyName=o=>o.kind==='turbo'?'Turbo upgrade '+o.id:'the '+pickById(o.id).name
// The flight takes about two minutes and you need a moment to get to the pit.
const elderTrip=3*6e4
const elderNow=t=>t.open&&t.left>12*6e4
const nextView={last:null,plan:null,making:null,doors:''}
// Worth setting off for: open with enough time left, or about to open.
const elderSoon=t=>elderNow(t)||!t.open&&t.left<15*6e4
const elderDoors=()=>openElders().map(m=>{const t=elderTime(m);return elderNow(t)+'/'+elderSoon(t)}).join()

function freeCard(r,g){
 const f=r.free,pick=r.pick!==pickNow().id?pickById(r.pick):null
 if(!f.build.length||f.from&&f.gain!=null&&f.gain<3&&!pick)return null
 const now=f.from?f.from.ids:[]
 return {tag:'Free',art:glyph('procs'),title:pick?'Switch to your '+pick.name+' and this build':'Use this build',why:r.bought&&f.gain==null?'The best one for the levels you bought. '+diffText(now,f.build):f.from?'It earns more with the levels you already have. '+diffText(now,f.build):'The best build for your levels right now.',extra:buildRow(f.build)+blankNote(f.build),
  gain:f.gain?plus(f.gain):'',unit:'more '+g.unit,trust:f.gain?f.flips?.length?trustChip('guess','The wiki does not publish everything. With other values for “'+f.flips.join('”, “')+'” your current build would be as good.'):trustChip('sure','It stays ahead of your current build for every value the wiki leaves open.'):'',
  button:'<button class="primary" data-next="build">Use this build</button>',
  more:'<p>Both builds were played in the simulated mine, '+fmt(120000)+' hits each. '+(f.from?'Yours has '+listText(now.map(enchantName))+'.':'')+'</p>'}
}
function shardTrust(r){
 const t=r.trust;if(!t)return ['','']
 if(t.flips.length){
  const lines=t.flips.map(f=>f.label+': '+(f.other?levelName(f.other,f.to)+' would be the better buy at one end of the possible range.':'this could add nothing at one end of the possible range.'))
  return [trustChip('guess','The order depends on a value the wiki does not publish. See Details.'),'<p>'+lines.map(esc).join('</p><p>')+'</p>']
 }
 if(t.close)return [trustChip('close',levelName(t.close.id,t.close.to)+' is nearly as good for the price.'),'<p>'+levelName(t.close.id,t.close.to)+' is nearly as good: '+plus(t.close.percent)+' for '+fmt(t.close.cost)+' shards.</p>']
 return [trustChip('sure','No other upgrade comes close for the price, whatever the wiki’s open values turn out to be.'),'']
}
// A pickaxe you can pay right now comes before the shards, because it can change the best build.
const buysPick=r=>r.gems.some(o=>o.kind==='pick'&&!o.clock)
// A mutated enchant needs hand-mined blocks before every level, one level at a time.
const questText=o=>{const n=slotsOf(o.id);return n&&o.from<o.to?' Each level first needs its blocks, '+fmt(planner.climb(o.id,n,Math.max(1,o.from),o.to).blocks)+' in total.':''}
function shardCard(r,g){
 const [first,...rest]=r.shards,[chip,doubt]=shardTrust(r),s=r.save
 const saving=s?fmt(s.short)+' more shards, '+hoursText(s.short/r.income.shards):''
 const method='<p>Every enchant you can use was compared at every tenth level, with the best build around it. Gain per shard decides, looking 250,000 shards ahead. The leaders were then played in the simulated mine.</p>'+(r.turbo!==(+state.turboTier||0)?'<p>Planned with Turbo upgrade '+r.turbo+', which your gems can pay for within about two hours of mining.</p>':'')+(buysPick(r)?'<p>Planned for the pickaxe you use now. Once you have the new one, set it above and make a new plan.</p>':'')
 if(!first){
  if(!s)return {tag:'Shards',art:glyph('shards'),title:'Keep your shards for now',why:'The app found no upgrade within about 250,000 shards that clearly raises your '+g.unit+'. '+(g.id==='all'?'':'Set “I want more” to “Of everything” to see what else your shards can do.')}
  return {tag:'Shards',art:icon(enchantName(s.id)),title:'Save for '+levelName(s.id,s.to),why:'You need '+saving+'. Nothing cheaper is worth the delay.',gain:plus(s.percent),unit:'more '+g.unit,trust:chip,more:doubt+method+(s.from?'':'<p>The price includes buying it.</p>')}
 }
 const swap=diffText(r.build,r.after.build)
 return {tag:'Shards',art:icon(enchantName(first.id)),title:(first.from?'Raise ':'Buy and raise ')+levelName(first.id,first.to),why:'The most '+g.unit+' for your shards. Costs '+fmt(first.cost)+' shards.'+questText(first)+(rest.length?'':' '+swap),extra:blankNote([first.id])
  +(rest.length||s?'<ol class="then">'+rest.map((o,i)=>'<li>'+icon(enchantName(o.id))+'<span>Then '+levelName(o.id,o.to)+' <small>'+fmt(o.cost)+' shards</small></span><em>'+plus(o.percent)+'</em></li>').join('')+(s?'<li>'+icon(enchantName(s.id))+'<span>Then save for '+levelName(s.id,s.to)+' <small>'+saving+'</small></span><em>'+plus(s.percent)+'</em></li>':'')+'</ol>':'')+(rest.length&&swap?'<p>With these levels, '+swap[0].toLowerCase()+swap.slice(1)+'</p>':''),
  gain:plus(first.percent),unit:'more '+g.unit,trust:chip,button:'<button data-next="shard">I bought it</button>',more:doubt+method+'<p>Best build with these levels: '+listText(r.after.build.map(enchantName))+'.</p>'}
}
function gemCard(r,g){
 const [o,...rest]=r.gems,left='<p>Not compared: Backpack rows, utility items and your private mine. The wiki suggests the first Backpack row early, because it saves trips.</p>',kept=r.reserve?'<p>'+fmt(r.reserve)+' gems are kept back for your next prestige.</p>':''
 if(!o)return {tag:'Gems',art:glyph('gems'),title:'Keep your gems for now',why:g.id==='gems'?'No pickaxe or Turbo upgrade earns back its price within '+r.hours+' hours of mining.':'No pickaxe or Turbo upgrade you can reach soon would help.',more:kept+left}
 const short=o.cost-r.spend,turbo=o.kind==='turbo',row=turbo?turboSteps[o.id]:pickById(o.id),name=buyName(o)
 const why=(turbo?row.seconds>turboSteps[o.id-1].seconds?'Turbo lasts '+row.seconds+' seconds instead of '+turboSteps[o.id-1].seconds+'.':'The Turbo bar fills in '+row.bar+' blocks instead of '+turboSteps[o.id-1].bar+'.':[row.cap>+state.cap?'It carries '+row.cap+' weight, so a stronger build fits.':'',row.gear.speed!==1?'It mines '+Math.round(Math.abs(row.gear.speed-1)*100)+'% '+(row.gear.speed>1?'faster.':'slower.'):'',row.effects?'In game: '+esc(row.effects)+'.':''].filter(Boolean).join(' '))
 const other=r.gemsOther.find(x=>x.first)||r.gemsOther[0],speed=r.gemsSpeed[0]
 const notes=(other?'<p>If you only plan for '+other.hours+' hours of mining, '+(other.first?buyName(other.first)+' comes first':'nothing is worth buying')+'.</p>':'').replace('only plan for',other?.longer?'plan for':'only plan for')+(speed?'<p>How many blocks you break per second in Turbo is not published. The app uses 17.4, as measured in recorded sessions. At '+speed.rate+', '+(speed.first?buyName(speed.first)+' comes first':'it is not worth buying')+'.</p>':'')
 return {tag:'Gems',art:turbo?glyph('turbo'):picture('topic/pickaxes'),title:(short>0?'Save for ':'Buy ')+name,why:why+' Costs '+fmt(o.cost)+' gems'+(row.cores?' and '+row.cores:'')+'.'+(short>0?' '+fmt(short)+' to go, '+hoursText(short/r.income.gems)+'.':''),
  extra:(turbo&&state.turboTier==null?'<p class="warn">You haven’t set your Turbo upgrade above, so the app thinks you have none.</p>':'')+(rest.length?'<ol class="then">'+rest.slice(0,2).map(x=>'<li>'+(x.kind==='turbo'?glyph('turbo'):picture('topic/pickaxes'))+'<span>Then '+buyName(x)+' <small>'+fmt(x.cost)+' gems</small></span><em>'+plus(x.percent)+'</em></li>').join('')+'</ol>':''),
  gain:plus(o.percent),unit:'more '+g.unit,trust:r.gemsNext?'':speed?trustChip('guess','The order depends on how fast you mine in Turbo. See Details.'):other?trustChip('close','The order depends on how long you keep mining. See Details.'):trustChip('sure','It comes first for short and long plans, and for slow and fast Turbo mining.'),
  button:short>0?'':'<button data-next="gem">I bought it</button>',
  more:notes+kept+(o.income>0?'<p>It brings about '+fmt(Math.round(o.income/100)*100)+' more gems per hour, so it pays for itself after '+hoursText(o.cost/o.income)+'.</p>':'')+'<p>You earn about '+fmt(Math.round(r.income.gems/1000)*1000)+' gems per hour'+(knowsReal('gems')?', worked out from your Mining log':' of pure mining')+' with this plan’s build'+(knowsReal('gems')?'':', sold at the plain price')+'. Every buying order was compared over '+r.hours+' hours.</p>'+left}
}
function elderCard(r,g){
 const fee=Math.round(WIKI.rules.elderFlight[1]*(1-(storeRank()?.flight||0))),rows=r.elder.map(x=>({...x,m:elderMines.find(m=>m.id===x.id),t:elderTime(elderMines.find(m=>m.id===x.id))})).map(x=>({...x,more:(x.gems-r.income.gems)*(elderNow(x.t)?(x.t.left-elderTrip)/36e5:x.m.schedule.open/60)-r.income.gems*elderTrip/36e5-fee})).filter(x=>x.more>1000)
 // The next one to open, unless one is open with enough time left to get there.
 const wait=x=>elderNow(x.t)?0:x.t.open?x.t.left+x.m.schedule.closed*6e4:x.t.left,x=rows.sort((a,b)=>wait(a)-wait(b))[0];if(!x)return null
 return {tag:'Elder Mine',soon:elderSoon(x.t),mine:x.m.id,name:x.m.name,art:picture('mines/'+x.m.id),title:elderNow(x.t)?'Go to '+x.m.name+' now':'Be at '+x.m.name+' when it opens',why:(elderNow(x.t)||!x.t.open?'<span data-elder="'+x.m.id+'">'+elderText(x.m)+'</span>':'Too late for this round. It opens again at '+clockText(x.t.next+x.m.schedule.closed*6e4))+'. Blocks average '+x.m.average+' gems there, '+mineAverages[mineKey()]+' in your mine.',
  gain:'+'+fmt(Math.round(x.more/1000)*1000),unit:'gems per visit',more:'<p>That is '+(elderNow(x.t)?'the time left':'a full '+x.m.schedule.open+' minutes')+' with this plan’s build, compared with your own mine, after a flight for up to '+fmt(fee)+' gems and about '+elderTrip/6e4+' minutes without mining on the way.'+' Nothing refills inside and everyone shares the blocks, so a crowded mine gives less. Rank XP is the same.</p><p><a href="#wiki/mines/'+x.m.id+'">More about '+x.m.name+'</a></p>'}
}
function prestigeCard(r,g){
 const p=prestigePlan();if(!p)return null
 const xp=r.income.xp,time=[p.xpLeast/xp,p.xpMost/xp],climb=rankXp(Math.min(39,p.to)).reduce((s,x,i)=>s+Math.max(0,x/xp*r.income.gems*(1-mineAverages[String.fromCharCode(65+i)]/mineAverages[p.lastRank])),0)
 const price=p.cost?fmt(p.cost)+' gems':'nothing',cost='<p>You start again in mine A. While you climb back you earn about '+fmt(Math.round(climb/1000)*1000)+' fewer gems than in mine '+p.lastRank+'. Elder Mines and your private mine still give full XP.</p><p>'+(p.opens?'Opens: '+esc(p.opens)+'.':'This one opens nothing new.')+'</p>'
 if(p.last)return {tag:'Prestige',art:glyph('xp'),title:'Prestige as soon as your XP bar is full',why:'A full bar at rank '+p.lastRank+' earns no more XP. Prestige '+p.to+' costs '+price+'.'+(p.cost>(+state.gems||0)?' You still need '+fmt(p.cost-(+state.gems||0))+'.':''),more:cost}
 const range=time[1]<2?'less than 2 hours':'about '+(Math.round(time[0])===Math.round(time[1])?'':fmt(Math.round(time[0]))+' to ')+fmt(Math.round(time[1]))+' hours'
 return {tag:'Prestige',art:glyph('xp'),title:'Prestige '+p.to+' is '+range+' of mining away',why:'Fill the XP bar at rank '+p.lastRank+', then pay '+price+'. '+(p.opens?'Opens: '+esc(p.opens)+'.':''),more:cost+(p.known?'<p>Counted from your /xpinfo, '+ago(p.known.time)+'.</p>':'<p>Type /xpinfo in the game to get the exact time.</p>')}
}
const incomeLine=()=>{const k=[['gems','gems'],['shards','shards'],['xp','rank XP']].filter(([k])=>knowsReal(k)).map(x=>x[1]);return (k.length?'Times use what you really earn, from your Mining log ('+listText(k)+').':'Times assume mining without a pause. Most people earn less, so measure yours.')+' <button class="link" data-page="log">Open the Mining log</button>'}
// ── The plan ── Made once and kept until you ask for a new one. Buying something ticks it off, and what you still need is counted from what you have now.
// The order and the picks never change by themselves. When a lot has changed since, the page says so and leaves the choice to you.
// q and r are the question and answer of advise.js, m the answer about mutations (missing until it is worked out). `draft`: you haven't seen it on this page yet, so it may be replaced.
const planKey='boundCorePlan'
let planHeld=null
function readPlan(){try{const p=planHeld||JSON.parse(localStorage[planKey]||'null');return p?.r?.free&&p.q?.set?p:null}catch{return null}}
// With no room left to save, the plan is kept for as long as BoundCore is open.
function savePlan(p){try{localStorage[planKey]=JSON.stringify(p);planHeld=null;putAway()}catch{planHeld=p}}
const planLevels=r=>[...r.shards,...(r.save?[r.save]:[])]
// The answer as it stands today: without what you have bought, with today's shards, gems and measured income.
function planNow({q,r}){
 const own=ownedPicks(),tier=+state.turboTier||0,at={},done=[],rest=[]
 for(const o of planLevels(r)){
  const from=at[o.id]??ownLevel(enchantName(o.id))
  // A mutation sets the level back to 1, which doesn't undo the purchase.
  if(from>=o.to||slotsOf(o.id)>(q.slots[o.id]||0)){done.push(o);continue}
  rest.push(from===o.from?o:{...o,from,cost:raisePrice(enchantName(o.id),from,o.to)});at[o.id]=o.to
 }
 let left=+state.shards||0,save=null;const shards=[]
 for(const o of rest){if(o.cost>left){save={...o,short:o.cost-left};break}shards.push(o);left-=o.cost}
 const isDone=o=>o.kind==='turbo'?tier>=o.id:own.includes(o.id),gemsDone=r.gems.filter(isDone),real=realFactors(),part=k=>real[k]/q.real[k]
 // Once all levels are bought, the build that goes with them is next.
 const bought=r.shards.length>0&&r.shards.every(o=>done.includes(o)),build=bought?r.after.build:r.build,on=state.build.map(idOf)
 const fits=pickNow().id===q.pick||pickNow().id===r.pick,worn=samePick(on,build)&&pickNow().id===r.pick,asked=samePick(on,q.build)&&pickNow().id===q.pick
 const free=!fits||worn?{...r.free,build:[]}:bought&&!samePick(build,r.build)?{from:on.length?{ids:on}:null,build,gain:null}:{...r.free,from:on.length?{ids:on}:null,gain:asked?r.free.gain:null}
 return {...r,bought,build,free,worn,shards,save,rest,done,gemsDone,gemsNext:gemsDone.length>0,gems:r.gems.filter(o=>!isDone(o)).map(o=>({...o,income:o.income*part('gems')})),
  // How sure it is was tested for the first purchase only.
  trust:rest[0]&&!done.length?r.trust:null,spend:Math.max(0,(+state.gems||0)-r.reserve),
  // Plans from before 1.38 counted shards in finds of 500 per block instead of real ones.
  income:{gems:r.income.gems*part('gems'),shards:r.income.shards*(r.income.shards<4*r.income.hits?12.5:1)*part('shards'),xp:r.income.xp*part('xp')},elder:r.elder.map(x=>({...x,gems:x.gems*part('gems')}))}
}
// What has changed so much since the plan was made that a new one may say something else.
function planNews(p,r=planNow(p)){
 const {q}=p,out=[],pick=pickNow(),tier=+state.turboTier||0,mine=averageOf(mineKey())/averageOf(q.set.letter)
 if(p.code!==nextCode)out.push('BoundCore has been updated.')
 if(nextGoal().id!==p.r.goal)out.push('You changed what you want more of.')
 if(+state.prestige!==p.prestige)out.push('You are Prestige '+state.prestige+' now.')
 else if(Math.abs(Math.log(mine))>.15)out.push('You mine in '+mineData[mineKey()][0]+' now.')
 if(pick.id!==q.pick&&pick.id!==p.r.pick)out.push('You use the '+pick.name+' now.')
 else if(pick.id===q.pick&&+state.cap!==q.set.cap)out.push('Your weight limit is '+state.cap+' now.')
 if(tier!==q.tier&&!p.r.gems.some(o=>o.kind==='turbo'&&o.id===tier))out.push('Your Turbo upgrade is '+(tier||'none')+' now.')
 if(state.pins.filter(n=>allowed(get(n))&&ownLevel(n)>0).map(idOf).sort().join()!==q.pins.join())out.push('You pinned other enchants.')
 // Levels the plan didn't ask for.
 const mutated=data.filter(x=>slotsOf(x.id)!==(q.slots[x.id]||0)),moved=data.filter(x=>{
  if(mutated.includes(x))return false
  const now=ownLevel(x.name),was=q.lv[x.id],to=Math.max(was,...planLevels(p.r).filter(o=>o.id===x.id).map(o=>o.to));return now<=was-10||now>=to+10
 }).map(x=>x.name)
 if(mutated.length)out.push('Your mutations changed.')
 if(moved.length)out.push(moved.length>2?moved.length+' enchants have other levels now.':listText(moved)+(moved.length>1?' have other levels now.':' is level '+ownLevel(moved[0])+' now.'))
 if(state.shards!=null){
  const have=+state.shards,cost=a=>a.reduce((s,o)=>s+o.cost,0),spare=have-cost(r.rest),still=q.shards-cost(r.done)
  if((r.rest.length||!r.done.length)&&spare>Math.max(1000,.5*cost(planLevels(p.r)),.25*q.shards))out.push('You have '+fmt(Math.round(spare))+' more shards than this plan uses.')
  else if(p.r.shards.includes(r.rest[0])&&!r.shards.length&&have<still/2)out.push('You have fewer shards than this plan counted on.')
 }
 if(!p.r.gems.length&&(+state.gems||0)>Math.max(1e5,2*q.gems))out.push('You have a lot more gems now.')
 return out
}
// The cards by name, each with its place: what you can do now comes first, the biggest gain on top. Then what to save for.
function planCards(r,m,g){
 const put=(rank,card)=>card&&{rank,card},gem=r.gems[0],mut=mutationReady()&&m?mutationCard(r,mutationsLeft(m),g):null
 return {free:put(1e6,freeCard(r,g)),prestige:put(prestigePlan()?.last?9e5:-3,prestigeCard(r,g)),
  shards:!r.rest.length&&r.done.length?null:put(r.shards.length?100+r.after.percent:0,shardCard(r,g)),
  gems:!gem&&r.gemsNext?null:put(!gem?-1:buysPick(r)?7e5:gem.clock?0:100+gem.percent,gemCard(r,g)),mut:mut&&put(mut.rank,mut)}
}
const mutationsLeft=m=>({...m,rows:m.rows.filter(o=>o.kind==='choose'?!o.on.every(x=>chosenOf(o.id).includes(x)):slotsOf(o.id)<o.slot).map(o=>({...o,level:ownLevel(enchantName(o.id))}))})
const placeCards=cards=>Object.keys(cards).filter(k=>cards[k]).sort((a,b)=>cards[b].rank-cards[a].rank)
const planGoal=r=>nextGoals.find(g=>g.id===r.goal)||nextGoals[0]
async function makePlan(draft,step){
 const q=nextInput(),prestige=+state.prestige,r=await nextAnswer(q,step),p={time:Date.now(),code:nextCode,prestige,q,r,draft}
 p.order=placeCards(planCards(planNow(p),null,planGoal(r)));savePlan(p);return p
}
function showNext(p){
 const g=planGoal(p.r),r=planNow(p),{m}=p,cards=planCards(r,m,g),news=planNews(p,r),finished=!r.rest.length&&r.done.length>0,elder=elderCard(r,g)
 nextView.plan=p;nextView.last=r;nextView.move=cards.mut?.card||null;nextView.doors=elderDoors()
 // The order was fixed when the plan was made. A card that turns up later goes last, only the build for your new levels goes first.
 const place=k=>{const i=p.order.indexOf(k);return i<0?k==='free'?-1:99:i},list=Object.keys(cards).filter(k=>cards[k]).sort((a,b)=>place(a)-place(b)).map(k=>cards[k].card)
 if(list[0])list[0].main=true
 const done=[...r.done.map(o=>levelName(o.id,o.to)),...r.gemsDone.map(o=>buyName(o).replace(/^the /,''))]
 redraw($('nextMoves'),(state.shards==null&&state.gems==null?'<div class="card nudge"><div><b>Enter your shards and gems above</b><p>Then make a new plan. Until then the list shows what to save for.</p></div></div>':'')
 +'<div class="card planBar'+(news.length||finished?' old':'')+'"><div><b>'+(finished?'You bought every level in this plan':news.length?'This plan may be out of date':'Your plan')+'</b><p>'+(news.length&&!finished?news.map(esc).join(' ')+' ':'')+'Made '+ago(p.time)+(news.length||finished?'.':'. It stays the same until you make a new one.')+'</p>'+(done.length?'<p class="gain">Done: '+esc(listText(done))+'</p>':'')
 +(elder?.soon?'<p><b>'+elder.name+'</b> <span data-elder="'+elder.mine+'">'+elderText(elderMines.find(x=>x.id===elder.mine))+'</span>, see below.</p>':'')+'</div><button'+(news.length||finished?' class="primary"':'')+' data-next="new">Make a new plan</button></div>'
 +'<h2 class="gap">Best move first</h2>'+(cards.free||!p.r.free.from||!r.worn?'':'<p class="hint">You already use the best build the app found for your levels.</p>')+'<p class="hint">'+incomeLine()+'</p>'+list.map(o=>moveCard(o)).join('')
 +(elder?'<h2 class="gap">At a set time</h2>'+moveCard(elder):'')
 +'<div class="card unweighed"><b>'+(!mutationReady()?'Mutations start at Prestige '+slotRows[0][1]:m?cards.mut?'Not weighed':'Mutations: nothing worth it yet':'Checking mutations…')+'</b><p>Pets, boosters and utility items are left out. <button class="link" data-page="mutations">All about mutations</button></p></div>')
}
// The last answer is kept in this browser, so the same question is answered at once.
const nextMemo='boundCoreNext',nextCode=[boundSim,boundPlan,boundAdvise].reduce((s,f)=>s+String(f).length,0)
const nextKey=q=>nextCode+(Object.keys(q.set?.mut||{}).length?mutationPrint:'')+JSON.stringify(q)
function nextKept(q){try{const o=JSON.parse(localStorage[nextMemo]||'null');return o?.key===nextKey(q)?o.r:null}catch{return null}}
// One calculation at a time. The page and the summary after a dump share it. In the background it uses one worker, so the game keeps its speed.
let nextJob=null
function nextAnswer(q,step){
 const key=nextKey(q),kept=nextKept(q);if(kept)return Promise.resolve(kept)
 if(nextJob?.key!==key){nextJob?.fail(Error('Another question came first.'));nextJob={key,step:null,turn:0,lanes:0};nextJob.answer=new Promise((done,fail)=>Object.assign(nextJob,{done,fail}))}
 const job=nextJob,lanes=step?Math.max(1,Math.min(3,(navigator.hardwareConcurrency||2)-1)):1
 if(step)job.step=step
 if(lanes>job.lanes){job.lanes=lanes;const turn=++job.turn,end=()=>{if(nextJob===job)nextJob=null};nextWork(q,job,lanes,()=>nextJob===job&&job.turn===turn).then(r=>{if(r){end();job.done(r)}},e=>{if(job.turn===turn){end();job.fail(e)}})}
 return job.answer
}
async function nextWork(q,job,lanes,on){
 const step=(text,part)=>{if(on())job.step?.(text,part)}
 // One worker per weight limit, so the pickaxes are worked out side by side.
 const limits=[...new Map(q.picks.map(p=>[p.cap+'|'+p.cobalt,p.id])).values()],plain={...q,shards:0,gems:0,elder:[]},kits={}
 let done=0
 await Promise.all(Array.from({length:lanes},async(_,i)=>{for(let k=i;k<limits.length;k+=lanes){const o=await ask('next'+i,'advise',{...plain,only:limits[k]});if(!on())return;kits[o.group]=o.kit;step('Finding your best pickaxe today',.35*++done/limits.length)}}))
 if(!on())return
 // Then different ways to start spending, also side by side.
 const parts=[]
 await Promise.all(Array.from({length:lanes},async(_,i)=>{for(let k=i;k<3;k+=lanes){parts[k]=await ask('next'+i,'advise',{...q,kits,elder:[],branch:k},k?undefined:s=>step(s.text,s.part));if(!on())return}}))
 if(!on())return
 const r=await ask('next0','advise',{...q,kits,use:parts.map(p=>p.use).sort((a,b)=>b.s-a.s)[0],plans:parts.flatMap(p=>p.plans)},s=>step(s.text,Math.max(.8,s.part)))
 if(!on())return
 try{localStorage[nextMemo]=JSON.stringify({key:nextKey(q),r})}catch{}
 return r
}
// `live`: the game changed something while the page is open.
function next(live=false){
 drew('next')
 const at=document.activeElement,inside=at?.closest?.('#nextAsk'),typing=inside&&at.id
 if(live&&inside){for(const [id,v] of [['myShards',state.shards],['myGems',state.gems]]){const el=$(id);if(el&&el!==at)el.value=el.defaultValue=v?fmt(v):''}}
 else{const open=live&&$('nextAsk').querySelector('details')?.open;nextAsk();if(open)$('nextAsk').querySelector('details')?.setAttribute('open','');if(typing&&$(typing))$(typing).focus()}
 if(nextView.making)return live?undefined:showWork()
 // A plan that couldn't be worked out is only tried again when you say so.
 if(live&&nextView.failed)return
 const box=$('nextMoves'),q=nextInput()
 if(!q.pool.some(id=>q.lv[id]>0)){nextView.plan=null;box.innerHTML='<div class="card empty"><h2>Enter your enchant levels first</h2><p>The advice is worked out from them.</p><button class="primary" data-page="library">Enter levels</button></div>';return}
 const p=readPlan()
 // A plan from an older version that this one can't show is made again.
 try{if(p&&!(p.draft&&planNews(p).length)){if(p.draft){p.draft=false;savePlan(p)}showNext(p);if(!live||nextView.weighing!==p.time)addMutations(p);return}}catch(e){console.error(e)}
 newPlan(true)
}
function showWork(){
 const w=nextView.making;if(!w||current!=='next')return
 nextView.plan=null;$('nextMoves').innerHTML='<div class="card working"><h2>Working out your next move</h2><p id="nextStep">'+w.text+'…</p><div class="meter"><i id="nextBar" style="width:'+Math.max(4,100*w.part)+'%"></i></div></div>'
}
// The only place that replaces a plan you have seen. It goes on when you leave the page.
async function newPlan(first=false){
 if(nextView.making)return
 nextView.failed=false
 const old=first?null:readPlan(),work=nextView.making={text:'Finding your best pickaxe today',part:0},wait=setTimeout(showWork,120)
 const same=(a,b)=>{const way=({r})=>JSON.stringify([r.goal,r.pick,r.build,r.after.build,planLevels(r).map(o=>[o.id,o.to]),r.gems.map(o=>[o.kind,o.id])]);return way(a)===way(b)}
 try{
  const p=await makePlan(false,(text,part)=>{Object.assign(work,{text,part});if($('nextStep')){$('nextStep').textContent=text+'…';$('nextBar').style.width=Math.max(4,100*part)+'%'}})
  clearTimeout(wait);nextView.making=null
  if(current==='next')next()
  if(old)same(old,p)?say('Checked again: your plan is still the best one.'):say('New plan made.',()=>{savePlan(old);if(current==='next')next()})
 }catch(e){clearTimeout(wait);nextView.making=null;nextView.plan=null;nextView.failed=true;if(current==='next')$('nextMoves').innerHTML='<div class="card empty"><h2>That didn’t work</h2><p>'+esc(e.message.split('\n')[0])+(old?' Your last plan is still saved.':'')+'</p><div class="line"><button data-next="again">Try again</button>'+(old?'<button data-next="keep">Show my last plan</button>':'')+'</div></div>'}
}
// Mutations are worked out after the rest, so the first advice is on the page sooner.
// Asking again would start them over, so news from the game leaves a run alone.
async function addMutations(p){
 if(p.m||!mutationReady())return
 nextView.weighing=p.time
 let m;try{m=await mutateAnswer(mutateInput(p.q))}catch{m={rows:[]}}
 const now=readPlan();if(now?.time!==p.time||now.m)return
 now.m=m;now.order=placeCards(planCards(planNow(now),m,planGoal(now.r)));savePlan(now);if(current==='next'&&nextView.plan?.time===now.time)showNext(now)
}
function initNext(){
 $('nextAsk').onchange=e=>{
  const el=e.target
  if(el.id==='myShards'||el.id==='myGems'){
   const v=el.value.trim()?readAmount(el.value):0
   if(v==null){say('Type a number, such as 120000 or 120k.');el.value='';el.focus();return}
   state[el.id==='myShards'?'shards':'gems']=v;if(el.id==='myShards')state.shardTime=Date.now()
  }
  if(el.id==='myGoal')state.nextGoal=el.value
  if(el.id==='myTurbo')state.turboTier=+el.value
  if(el.id==='myPick'){
   const old=pickNow().id,p=pickById(el.value);state.picks=[...new Set([...(state.picks||[]),old,p.id])].filter(id=>id!=='scrap')
   state.pick=p.id;state.cap=p.cap;state.cobalt=p.cobalt;view.cap=null;fitBuild()
  }
  sync();persist();setupBar();next()
 }
 $('nextAsk').onclick=e=>{const b=e.target.closest('[data-own]');if(!b)return;const id=b.dataset.own,have=state.picks||[];state.picks=have.includes(id)?have.filter(x=>x!==id):[...have,id];persist();next();$('nextAsk').querySelector('details').open=true}
 $('nextMoves').onclick=e=>{const b=e.target.closest('[data-next]');if(b)nextDo(b.dataset.next,nextView.last)}
}
// The buttons on a move. The Pickaxe Builder uses the shard one too.
function nextDo(what,r){
 const keep=structuredClone({build:state.build,pins:state.pins,lv:state.lv,shards:state.shards,gems:state.gems,turboTier:state.turboTier,picks:state.picks,pick:state.pick,cap:state.cap,cobalt:state.cobalt,mut:state.mut||{},mutShards:state.mutShards||0})
 const back=()=>{Object.assign(state,keep);sync();persist();setupBar();refresh()},done=text=>{sync();persist();setupBar();refresh();say(text,back);if(current==='next')window.scrollTo(0,0)}
 if(what==='new'||what==='again')return newPlan()
 if(what==='keep')return next()
 if(what==='build'){
  const p=pickById(r.pick);if(r.pick!==pickNow().id){state.pick=p.id;state.cap=p.cap;state.cobalt=p.cobalt}
  state.build=r.build.map(nameOf);rememberGoal(r.build,r.goal==='all'?'balanced':r.goal);state.pins=state.pins.filter(n=>state.build.includes(n));return done('Build is on your pickaxe.')
 }
 if(what==='choose'){const o=nextView.move.choose;setMutation(o.id,slotsOf(o.id),[...chosenOf(o.id),...o.on]);return done(namesOf(o)+' saved for '+enchantName(o.id)+'.')}
 if(what==='mutated'){
  const o=nextView.move.mutated;setMutation(o.id,o.slot,[...chosenOf(o.id),...o.on]);state.lv[nameOf(o.id)]=1;state.shards=0;state.mutShards=Math.max(0,(+state.mutShards||0)-o.mutated)
  return done(enchantName(o.id)+' is mutated and back at level 1.')
 }
 if(what==='shard'){const o=r.shards[0];state.lv[nameOf(o.id)]=o.to;state.shards=Math.max(0,state.shards-o.cost);return done(levelName(o.id,o.to)+' saved.')}
 if(what==='gem'){
  const o=r.gems[0];state.gems=Math.max(0,state.gems-o.cost)
  if(o.kind==='turbo')state.turboTier=o.id;else state.picks=[...new Set([...(state.picks||[]),pickNow().id,o.id])].filter(id=>id!=='scrap')
  return done('Bought '+buyName(o)+'.')
 }
}
