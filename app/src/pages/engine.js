// Connects the wiki data and your setup to the simulation (sim.js) and the build search (plan.js).
const barTarget=()=>barHits[state.turboTier]||barHits[0]
const midPrice=id=>(priceBands[id][0]+priceBands[id][1])/2
// Share of each block tier. One mix reproduces the published average price of all 26 mines
// (typically within 0.1 gems) and of the Millennium Mine, so the same mix is used everywhere and nudged to match exactly.
const tierMix=[.675,.27885,.04118,.00497]
const averageOf=key=>key==='MILLENNIUM_MINE'?WIKI.mines.find(m=>m.id==='millennium_mine').average:mineAverages[key]
function mineMix(key){return mixOf(mineData[key][1],averageOf(key))}
function mixOf(list,target){
 const by=[0,1,2,3].map(r=>list.filter(b=>b[1]===r)),mean=by.map(l=>l.reduce((s,b)=>s+midPrice(b[0]),0)/l.length)
 const now=tierMix.reduce((s,v,r)=>s+v*mean[r],0),move=(target-now)/(mean[1]-mean[0])
 const mix=[tierMix[0]-move,tierMix[1]+move,tierMix[2],tierMix[3]]
 return list.map(([id,r])=>({id,tier:r,share:mix[r]/by[r].length}))
}
// Plain facts about every enchant, small enough to hand to the background worker.
const gameData=(()=>{let made;return ()=>made||=(()=>{
 const enchants={},chanceId=/^(proc_chance_per_block|store_chance_per_block|proc_chance_per_uncommon)/
 const grows=new Set(WIKI.enchants.find(x=>x.id==='expansion').affects),copies=new Set(WIKI.enchants.find(x=>x.id==='cascade').affects),again=new Set(WIKI.rules.repeatable)
 const noShape=['affinity','fortune','high_roller','materialist','mineralize','prospector','reforge','speculator','top_up','treasure_hunter'],once=['byte','surge','link','dig_site','treasure_trail','strip_mine']
 for(const x of WIKI.enchants){
  const has=t=>x.tags.includes(t),at=x.stats.findIndex(s=>chanceId.test(s.id))+1
  enchants[x.id]={id:x.id,name:x.name,tier:x.tier,w:x.weight,chance:at,support:has('Support'),destructive:has('Destructive'),converts:has('Conversion'),count:has('Count'),variable:WIKI.rules.rerolled.includes(x.id),manual:has('Manual')||x.id==='analyzer',
   crumble:x.crumble,grows:grows.has(x.id),copies:copies.has(x.id),repeats:again.has(x.id),repeatShape:has('Proc')&&!noShape.includes(x.id)&&!once.includes(x.id),shape:has('Proc')&&!noShape.includes(x.id),
   v:x.stats.map((s,i)=>Array.from({length:141},(_,l)=>{const v=value(x.name,Math.max(1,l),i+1);return Number.isFinite(v)?v:0})),
   whole:x.stats.map(s=>s.as==='count'||x.id==='x_mine'&&!s.fixed),mutations:x.mutations}
 }
 const {rules}=WIKI,price=[1,2,3].map(t=>Array.from({length:rules.price.max+1},(_,l)=>l?wikiPrice(rules.price,t,l):0))
 return {enchants,fullBar:barHits[0],price,blockSeconds:rules.blockSeconds,handXp:rules.xp.hand,sockets:rules.sockets,shardFind:rules.shardFind,mutation:{...rules.mutation,most:WIKI.tables.mutationSlots[3].length,slotPrestige:WIKI.tables.mutationSlots[3].map(r=>r[1]),slotPrice:WIKI.tables.mutationSlots[3].map(r=>r[2])},
  priceAt:Array.from({length:7},(_,k)=>[1,2,3].map(t=>Array.from({length:rules.price.max+1},(_,l)=>l?wikiPrice(rules.price,t,l,k):0)))}
})()})()
const mineKey=()=>state.mine==='Millennium'?'MILLENNIUM_MINE':state.mineLetter&&state.mineLetter<=state.rank?state.mineLetter:state.rank
// Block prices: a saved price counts for one hour. After that a block goes back to its usual price, which is the middle of the wiki's range until your prices show another one.
// `usual` leaves the saved prices out: for what you buy for good, the price of this hour is the wrong one.
function currentPrices(until=Date.now(),usual=false){
 const prices={},dates=[],known=new Set()
 for(const id in priceBands)if(!special.has(id))prices[id]=midPrice(id)
 if(!state.midpoints&&typeof names!=='undefined'){
  const middle=usualPrice(readTrends())
  names.forEach((name,i)=>{
   const id=name.toLowerCase().replaceAll(' ','_');if(!(id in prices))return
   const row=!usual&&state.history.findLast(x=>x.values[i]>0&&x.time<=until)
   if(row&&!priceOld(row.time,until)){prices[id]=+row.values[i];known.add(id);dates.push(row.time)}else if(bandOf(i))prices[id]=middle(i)
  })
 }
 return {prices,dates,known}
}
// A block without a current price gets its `band`, so the simulation can play every price it may have instead of only the middle one.
const priced=(mix,{prices,known})=>mix.map(t=>({...t,price:prices[t.id]??midPrice(t.id),mid:midPrice(t.id),special:special.has(t.id),...(priceBands[t.id]&&!special.has(t.id)&&!known.has(t.id)&&{band:priceBands[t.id]})}))
const mineOf=(key,types)=>({key:key+types.map(t=>t.share.toFixed(4)).join(),types})
// ── Mutations you have ── state.mut holds {blast:{slots:1,on:['reliable']}}.
const slotsOf=id=>state.mut?.[id]?.slots||0
const chosenOf=id=>state.mut?.[id]?.on||[]
const extraSlot=()=>state.pick==='resin'?1:0
// The ones that work right now. Off the Resin Pickaxe the mutation in the extra slot is switched off.
function activeMut(){
 const out={}
 for(const id in state.mut||{}){
  const x=enchantById.get(id);if(!x)continue
  let room=slotsOf(id);if(room)room+=extraSlot()
  const on=chosenOf(id).filter(m=>{const n=x.mutations.find(o=>o.id===m)?.slots;if(!n||n>room)return false;room-=n;return true})
  if(on.length)out[id]=on
 }
 return out
}
// ── Store rank ── state.storeRank is an id, '' for none, or missing while it isn't known.
const storeRanks=WIKI.rules.storeRanks.list.map(([id,name,bonus,flight])=>({id,name,bonus,flight}))
const storeRank=()=>storeRanks.find(r=>r.id===state.storeRank)||null
// The pickaxe behind a weight limit: yours, or for another limit the one that has it.
const pickFor=cap=>(cap===+state.cap?pickNow():pickTable.find(p=>p.cap===cap&&!p.mould)||pickNow())
// What decides how many blocks an hour has: the pickaxe and how long Turbo lasts.
function clockOf(cap){
 const {speed,turbo,twice}=pickFor(cap).gear
 return {speed,turbo,twice,seconds:turboSteps[+state.turboTier||0].seconds}
}
// Everything a build is judged against. `ids` lists the enchants the search may use.
function setup(o={}){
 const now=currentPrices(o.until,o.usual),{prices,dates}=now,key=o.mine||mineKey(),levels={}
 for(const x of WIKI.enchants)levels[x.id]=o.level||Math.max(1,lv(x.name))
 const types=priced(mineMix(key),now)
 return {lv:levels,cap:o.cap??+state.cap,cobalt:!!state.cobalt,bar:barTarget(),market:Object.values(prices),mine:mineOf(key,types),letter:key,title:mineData[key][0],dates,must:o.must||[],pool:o.pool||[],petBoost:o.petBoost||0,mut:activeMut(),sell:storeRank()?.bonus||0,clock:clockOf(o.cap??+state.cap)}
}
const idOf=n=>wikiEnchant(n).id
const simulator=boundSim()
const planner=boundPlan(simulator,gameData(),calibration)
Object.assign(planner,boundAdvise(simulator,planner,gameData()))

// The heavy work runs in a background worker so the page never freezes. The worker is built from the same source text,
// because a page opened from a folder may not load worker files. Without workers it runs here instead.
const labour={
 search:(P,{set,goal,current},say)=>P.search(set,goal,{current,say:(done,all)=>say({done,all})}),
 // The same builds with every enchant at the top level, and the best build at that level. `now` is today's setup.
 max:(P,{set,now,goal,builds},say)=>{
  const r=P.search(set,goal,{say:(done,all)=>say({done,all:all+builds.length})}),rows=builds.map(ids=>{const v=P.report(set,ids);return {ids,v,s:P.score(v,goal,r.best),cost:P.weigh(ids,set)}}),top=r.builds[0]
  // Under 2% is a tie, and a build that is already in the list needs no second place.
  const lead=Math.max(...rows.map(o=>o.s)),extra=top&&top.s>lead+Math.abs(lead)*.02&&!rows.some(o=>o.ids.join()===top.ids.join())?top:null
  if(extra)extra.before=P.report(now,extra.ids)
  return {rows,extra,best:r.best,tested:r.tested,simulated:r.simulated}
 },
 detail:(P,{set,ids,goal,best,pet})=>({margin:P.margins(set,ids,goal,best),luck:P.luck(set,ids),...P.boosted(set,ids,pet),
  without:Object.fromEntries(ids.map(id=>[id,P.report(set,ids.filter(o=>o!==id))])),all:P.report(set,ids)}),
 pets:(P,{set,ids,pet})=>P.boosted(set,ids,pet),
 stats:(P,{set,ids})=>({v:P.report(set,ids),luck:P.luck(set,ids,24)}),
 // kept: blocks that reach your bag per hand-mined one. broken and left: blocks your enchants break per hand-mined one, and how many of those don't crumble.
 // rest: what your enchants add to the XP of a hand-mined one apart from the 27% a surviving block gives more than a crumbled one. Scholar's extra is in it.
 income:(P,{jobs})=>jobs.map(j=>{
  const v=P.report(j.set,j.ids),broken=v.blocksHit/1000
  // Procs per hand-mined block. Top Up does nothing while Turbo runs.
  const run=simulator.run(P.job(j.set,j.ids,{hits:30000,seed:41})),r=P.rates(v,j.set,j.gear,j.turbo,j.share),left=run.S.bn.reduce((t,n,j)=>t+n*simulator.survival(j>>2,j&3),0)/run.hits,procs=Object.fromEntries(Object.entries(run.byProc).map(([id,n])=>[id,n/run.hits*(id==='top_up'?r.charging:1)]))
  return {...r,procs,broken,kept:v.keptHit/1000,left,rest:Math.max(0,simulator.settle(run.S)[2]/run.hits-1-.27*left)}
 }),
 advise:(P,q,say)=>P.advise(q,(text,part)=>say({text,part})),
 purpose:(P,q)=>P.purpose(q),
 curves:(P,{q,only})=>P.curves(q,only),
 raise:(P,q,say)=>P.raise(q,(text,part)=>say({text,part})),
 mutate:(P,q,say)=>P.mutate(q,(text,part)=>say({text,part})),
 compare:(P,q)=>P.compare(q),
 parts:(P,{set,ids})=>({all:P.report(set,ids),without:Object.fromEntries(ids.map(id=>[id,P.report(set,ids.filter(o=>o!==id))]))})
}
const crew={}
function startWorker(){
 const code='const calibration='+JSON.stringify(calibration)+',G='+JSON.stringify(gameData())+';const simulator=('+boundSim+')();const planner=('+boundPlan+')(simulator,G,calibration);Object.assign(planner,('+boundAdvise+')(simulator,planner,G));const labour={'+Object.entries(labour).map(([k,f])=>k+':'+f).join(',')+'};'
 +'onmessage=({data:{id,task,input}})=>{try{postMessage({id,result:labour[task](planner,input,step=>postMessage({id,step}))})}catch(e){postMessage({id,error:String(e.stack||e)})}}'
 const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'})),w=new Worker(url)
 return w
}
const answers=new Map()
let ticket=0
// One lane per kind of question. Asking again in the same lane drops the older question.
function ask(lane,task,input,step){
 const key=task+JSON.stringify(input)
 if(answers.has(key))return Promise.resolve(answers.get(key))
 return new Promise((done,fail)=>{
  const id=++ticket,keep=r=>{answers.set(key,r);if(answers.size>80)answers.delete(answers.keys().next().value);done(r)}
  let c=crew[lane]
  if(c?.busy){c.w?.terminate();c=null}
  try{
   if(!c)c=crew[lane]={w:startWorker()}
   c.busy=true
   c.w.onmessage=({data})=>{if(data.id!==id)return;if(data.step)return step?.(data.step);c.busy=false;data.error?fail(Error(data.error)):keep(data.result)}
   c.w.onerror=e=>{e.preventDefault();c.w.terminate();delete crew[lane];local()}
   c.w.postMessage({id,task,input})
  }catch{delete crew[lane];local()}
  function local(){setTimeout(()=>{try{keep(labour[task](planner,input,()=>{}))}catch(e){fail(e)}},30)}
 })
}

// ── Pets ─────────────────────────────────────────────────────────
const petLevel=(prestige=state.prestige)=>{const p=+prestige;return p>=15?20:p>=10?15:p>=5?10:5}
const petHow={tortoise:'Standard treasure map egg, or Jasper’s Mystical Tortoise',fire_dragon:'Luxury treasure map egg, or Jasper’s Purple Fire Dragon',armadillo:'Standard treasure map egg, or Jasper’s Blackstone Armadillo',hedgehog:'Standard treasure map egg, or Jasper’s Black Hedgehog',ice_wisp:'Battle Pass tier 30 (Premium)',construct:'Standard treasure map egg',lava_golem:'Elder treasure map egg'}
// Your own level once you have entered the pet, otherwise the highest one your prestige allows.
const petValue=(id,l=ownPet(bestPet(id))||petLevel())=>WIKI.pets.find(p=>p.id===id).values[l-1]
const dragonBoost=()=>petValue('fire_dragon')/100
// What each mining pet does for this build, in percent more of the goal. `v` is the build, `d` the same build with a Fire Dragon.
function petEffects(goal,v,d){
 const rel=(k,base)=>100*((base+d[k])/(base+v[k])-1),out=[]
 const add=(id,gain,why)=>out.push({id,gain,why})
 const key={balanced:'gems'}[goal]||goal,base={gems:100,turbo:100,shards:100,xp:100}[key]||0
 const boost=(base+v[key])>0?rel(key,base):0
 const wisp=petValue('ice_wisp'),more=wisp/(100+v.turbo)*100
 const charge='Fills the Turbo bar '+wisp+'% faster by hand, so '+(goal==='shards'?'you get more hand hits, and only those find shards.':'you mine more blocks in the same time.')
 const dragon='Raises every proc chance by '+petValue('fire_dragon')+'%, added to your other chance boosts.'
 if(goal==='gems'||goal==='balanced'){
  add('tortoise',petValue('tortoise')*v.saleable,'Blocks sell for '+petValue('tortoise')+'% more. Bring it out just before you sell.')
  add('fire_dragon',boost,dragon)
  const up=petValue('lava_golem'),letter=mineKey(),next=String.fromCharCode(Math.min(90,letter.charCodeAt(0)+up))
  if(goal==='gems'&&letter.length===1&&next>letter)add('lava_golem',100*(mineAverages[next]/mineAverages[letter]-1),'Opens mine '+next+' for about 8 minutes. Blocks there average '+mineAverages[next]+' gems instead of '+mineAverages[letter]+'.')
  if(goal==='balanced'){add('armadillo',petValue('armadillo'),'Every shard find is '+petValue('armadillo')+'% larger.');add('hedgehog',petValue('hedgehog'),petValue('hedgehog')+'% of hand-mined blocks give double XP.')}
 }
 if(['blocks','procs','kept'].includes(goal)){add('fire_dragon',boost,dragon);add('ice_wisp',null,charge)
  if(goal==='kept')add('tortoise',null,'All those blocks sell for '+petValue('tortoise')+'% more. Swap it in before you sell.')
  else add('construct',null,'Counts '+petValue('construct')+'% of blocks twice for treasure maps and contracts while you mine.')}
 if(goal==='turbo'){add('ice_wisp',more,charge);if(boost>.3)add('fire_dragon',boost,'Raises Top Up and other proc chances by '+petValue('fire_dragon')+'%.');add('armadillo',null,'More Turbo means more hand hits, and each shard find is '+petValue('armadillo')+'% larger.')}
 if(goal==='shards'){add('armadillo',petValue('armadillo'),'Every shard find is '+petValue('armadillo')+'% larger, on top of Archaeologist.');add('ice_wisp',null,charge);if(v.turbo>1)add('fire_dragon',null,'Raises the procs that charge Turbo by '+petValue('fire_dragon')+'%.')}
 if(goal==='xp'){add('hedgehog',100*petValue('hedgehog')*10/(1000+v.xpHit),petValue('hedgehog')+'% of hand-mined blocks give double XP.');add('fire_dragon',boost,dragon);add('ice_wisp',null,charge)}
 if(goal==='map'){add('construct',petValue('construct'),petValue('construct')+'% of blocks count twice for treasure maps and contracts.');add('fire_dragon',100*(d.map-v.map)/(v.plain+v.map),dragon);add('ice_wisp',null,charge)}
 return out.filter(p=>p.gain==null||p.gain>.05).sort((a,b)=>(b.gain??-1)-(a.gain??-1)).map(p=>({...p,own:bestPet(p.id)}))
}
// Pets you own come first, then the best ones you could still get.
function petsFor(goal,v,d){
 const all=petEffects(goal,v,d);return [...all.filter(p=>p.own),...all.filter(p=>!p.own)].slice(0,3).map(p=>({...p,name:petById(p.own||p.id).name,level:ownPet(p.own)||petLevel(),how:petHow[p.id]}))
}

// What the simulation assumes where the wiki leaves a gap. Shown in each wiki entry.
const scoringNotes={
 Arc:'With the Scavenging mutation of Fortune, every jump counts as its own explosion, as the wiki says. This has not been checked in the game yet.',
 Bore:'With the Scavenging mutation of Fortune, every step of the drill counts as its own explosion, out and back, as the wiki says. This has not been checked in the game yet.',
 Alchemy:'Simulated block by block. Gem Blocks pay the average price of their tier. Hitting one uses a swing but starts no enchants.',
 Metamorphosis:'Upgraded blocks stay in the wall. The simulated player digs out the ones that became Rare or better.',
 'Mother Lode':'The simulated player mines the whole vein by hand, unless one of your explosions gets there first.',
 Sublimation:'The simulated player mines every painted block by hand, unless one of your explosions gets there first.',
 'Treasure Trail':'The wiki says trails are usually the second rarest tier. The simulation uses the rarest one 10% of the time.',
 'Strip Mine':'Wall blocks are mined by hand after the tunnel.',
 'High Roller':'Cashes out at 100 stored blocks, which the wiki rates at 94% of the best average. Each stored block then pays about 5.2 times its price, spills included.',
 'Dig Site':'The chance per block is not published. The simulation uses 30%, which fills the cap within the 60 seconds as the wiki describes.',
 Opulence:'Both chances follow the share of the mine that is cheaper than your block, in a straight line. The wiki describes this but does not give the curve.',
 Spectrum:'The simulation counts the block types in every ball, so both outcomes happen as often as the mine allows.',
 "Rabbit's Foot":'A lucky roll cannot be followed by another lucky roll of the same enchant.',
 'Lucky Break':'The odds of each cube size are not published, so the app never suggests it on its own. Pin or equip it to see an estimate.',
 Minecart:'The tunnel length depends on how many blocks survive, which is not published.',
 'Chain Bomb':'Bombs only go off when a simulated explosion really breaks a block next to them.',
 Link:'The simulated player walks away from the node but stays in range.',
 'Combo Breaker':'Assumes you find a different block type for every swing of the combo.',
 Reflex:'Assumes you hit 8 of 10 lit blocks in time.',
 Magnetic:'A drop counts if it lands within the radius of your path. Without Magnetic you only collect what you walk over, about two blocks to each side, and about 60% of a Black Hole’s pile.',
 'Black Hole':'About 7% of its blocks survive, as measured in recorded sessions. Without Magnetic about 60% of that pile ends up in your bag, which is a rougher estimate.',
 Salvage:'The wiki says one softer step lets about twice as many Common blocks survive. The simulation uses a curve with that step.',
 Recycle:'Each explosion rolls 50% and then credits every block it broke.',
 Prospector:'Pricier blocks are rarer, but by how much is not published. The simulation makes a block that costs twice as much half as common.',
 Collector:'Sets fill up from the blocks you happen to hit. Aiming for missing types is faster. The rarest block sets the pace, and its share is worked out from the published averages, give or take a third.',
 Reforge:'Uses your saved prices from the last hour, otherwise every price the block can have.',
 Refine:'Blocks without a current price can cost anything in their range, so cheap types often tie for cheapest or swap places. The simulation plays all of those cases.',
 Tuner:'Counts for rank XP per hour, with 17.4 blocks per second during Turbo, as measured in recorded sessions. The wiki doesn’t publish that speed. Its mutations are not scored.',
 Mineralize:'The wiki doesn’t say how often blocks hold shards. The simulation uses 1 in 37, as measured in recorded sessions, and counts the shards you give up. Its mutations are not scored.',
 Materialist:'Not scored, because its copies cannot be sold.',
 Revitalize:'Not scored. It only heals.'
}
