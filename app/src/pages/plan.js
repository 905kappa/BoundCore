// Finds builds. A fast estimate sifts through thousands of combinations, then the mine simulation plays the best ones.
// Self-contained like sim.js. `G` is plain data made by gameData() in engine.js. `C` is calibration.js.
function boundPlan(sim,G,C){
const KEYS=['gems','blocks','procs','kept','turbo','shards','xp','map','gemsHit','blocksHit','procsHit','keptHit','shardsHit','xpHit','mapHit']
const e=G.enchants
const TOP=140,level=(set,id,oc)=>Math.min(TOP,set.lv[id]+(e[id].support?0:oc))
// ── Mutations ── `set.mut` holds the active ones: {blast:['reliable']}. Each combination of an enchant becomes one changed copy of it.
const none={},copies=new Map()
function tuned(set,id){
 const on=set.mut?.[id];if(!on?.length)return e[id]
 const key=id+'|'+on.join();if(copies.has(key))return copies.get(key)
 const x=e[id],list=x.mutations.filter(m=>on.includes(m.id)&&m.change),does={};let w=x.w,late=0,pool=0
 // Fixed amounts are added first, then the multipliers count, then what is added at the very end. Multipliers marked x add up.
 const v=x.v.map((col,i)=>{
  let plus=0,times=1,sum=1,last=0,flat=null
  for(const m of list)for(const [n,op,a] of m.change.stats||[]){if(n!==i+1)continue;if(op==='+')plus+=a;if(op==='*')times*=a;if(op==='x')sum+=a-1;if(op==='>')last+=a;if(op==='=')flat=a}
  if(!plus&&times===1&&sum===1&&!last&&flat==null)return col
  return col.map(b=>{const y=flat??(b+plus)*times*sum+last;return x.whole[i]?Math.floor(y+1e-9):y})
 })
 for(const m of list){w+=m.change.weight||0;late+=m.change.late||0;pool+=m.change.pool||0;for(const k in m.change.does||{})does[k]=(does[k]||0)+m.change.does[k]}
 const made={...x,v,w,late,pool,does,on};copies.set(key,made);return made
}
const act=(set,id,key)=>set.mut?.[id]?tuned(set,id).does?.[key]||0:0
const stat=(set,id,i,oc)=>tuned(set,id).v[i-1][level(set,id,oc)]
const overclock=(set,ids)=>ids.includes('overclock')?stat(set,'overclock',1,0):0
const weigh=(ids,set=none)=>ids.reduce((s,id)=>s+tuned(set,id).w,0)
// Works out everything the simulation needs for one build.
function job(set,ids,o={}){
 const oc=overclock(set,ids),ench={},burst=ids.includes('overclock')&&act(set,'overclock','burst')?act(set,'overclock','burstBy'):0
 for(const id of ids){
  const x=tuned(set,id),l=level(set,id,oc),at=(y,l)=>y.v.map(c=>c[l]),high=burst&&x.chance?at(x,Math.min(TOP,l+burst)):null
  ench[id]={v:at(x,l),p:x.chance?x.v[x.chance-1][l]/100:0,level:l,...(x.on&&{does:x.does,late:x.late,pool:x.pool,plain:at(e[id],l)}),...(high&&{high,highP:high[x.chance-1]/100}),
   proc:x.chance&&id!=='mineralize',crumble:x.crumble,grows:x.grows,copies:x.copies,repeats:x.repeats,repeatShape:x.repeatShape,shape:x.shape,destructive:x.destructive,converts:x.converts}
 }
 const cobalt=set.cobalt?.3:0
 return {ench,cobalt,base:cobalt+(ids.includes('stacked_dice')?stat(set,'stacked_dice',1,0)/100:0)+(set.petBoost||0),mine:set.mine,market:set.market,credit:set.bar/G.fullBar,hits:o.hits||30000,seed:o.seed||1,world:o.world,dug:o.dug??.2,guess:o.guess,luck:o.luck,batch:o.batch,bar:o.luck?set.bar:0}
}
const average=mine=>sim.byHand(mine.types)
// Size and number of shard finds with Archaeologist. A plain find is 250 to 750 shards.
function finds(set,ids){
 if(!ids.includes('archaeologist'))return 1
 const oc=overclock(set,ids),a=k=>act(set,'archaeologist',k),[lo,hi]=G.shardFind,mean=(lo+hi)/2,n=a('bestOf'),best=n?lo+(hi-lo)*n/(n+1):mean
 const one=((1-a('best'))*mean+a('best')*best)*(1+stat(set,'archaeologist',1,oc)/100)+a('flat')
 return one*(1+a('big')*(a('bigBy')-1))*(1+a('more'))*(1+a('again'))/mean
}
// Two Top Up mutations shorten the bar itself: a head start after Turbo, and a small chance per hit to fill it at once.
function barBoost(set,ids,fill=1){
 if(!ids.includes('top_up'))return 1
 const left=act(set,'top_up','left'),q=act(set,'top_up','full'),n=set.bar*(1-left)/fill
 return q?set.bar/fill*q/(1-(1-q)**n):1/(1-left)
}
// Seconds per block outside Turbo, walking included.
const swing=(speed,g=sim.guess)=>G.blockSeconds/speed+g.walk
// Blocks you mine by hand per hour, with this build and with plain mining, for the same pickaxe and Turbo upgrade. A bar that fills faster means more Turbo, and Turbo breaks blocks faster.
// `set.clock` holds your pickaxe and the seconds a Turbo lasts. The sum is the one in `rates` (advise.js).
// Tuner's `drain` empties the bar faster. The third number is the share of blocks you mine during Turbo.
function pace(turbo,set,g=sim.guess,drain=1){
 const c=set.clock;if(!c)return [1000,1000,0]
 const speed=(fill,seconds)=>{const hits=set.bar/(fill*(1+c.turbo)*(1+c.twice)),fast=seconds*g.turboRate;return [3600*(1+c.twice)*(hits+fast)/(hits*swing(c.speed,g)+seconds),fast/(hits+fast)]}
 const [hits,fast]=speed(1+turbo/100,c.seconds/drain);return [hits,speed(1,c.seconds)[0],fast]
}
// Names with Hit are what a build does per block you mine by hand: percent for gems and shards, amounts per 1,000 blocks for the rest.
// Without Hit it is per hour of mining, with Turbo counted, because that is what you get. `hits` are your own blocks, `plain` those without enchants.
// Without a clock an hour has 1,000 blocks, so both say the same.
function hourly(v,set,g){
 const [hits,plain,fast]=pace(v.turbo,set,g,v.drain),more=x=>100*((1+x)*hits/plain-1),sum=x=>x*hits/1000
 return {...v,hits,plain,gems:more(v.gemsHit/100),shards:more(v.shardsHit/100),xp:more(v.xpHit/1000+fast*v.tune),blocks:sum(v.blocksHit),procs:sum(v.procsHit),kept:sum(v.keptHit),map:sum(1000+v.mapHit)-plain}
}
// Tuner works only during Turbo: `tune` is the XP it adds to a block you mine then, in hand-mined blocks, and `drain` how much faster the bar empties.
const tuner=(set,ids)=>ids.includes('tuner')?{tune:stat(set,'tuner',1,overclock(set,ids))/100*stat(set,'tuner',2,0)/G.handXp,drain:1+stat(set,'tuner',3,0)/100}:{tune:0,drain:1}
// Mineralize swaps part of a shard find for gems: at most the middle price of the block times its cap. Rewind pays once more without taking shards.
// Returns the gems per hand-mined block and the share of your shards that goes. How often a block holds shards is `shardRate`.
function mineralize(set,ids,g=sim.guess){
 if(!ids.includes('mineralize'))return {gems:0,lost:0}
 const oc=overclock(set,ids),v=i=>stat(set,'mineralize',i,oc),sup=(id,i=1)=>ids.includes(id)?Math.min(1,stat(set,id,i,0)/100*(1+(set.cobalt?.3:0))):0
 const p=Math.min(1,v(1)/100*(1+(set.cobalt?.3:0)+(ids.includes('stacked_dice')?stat(set,'stacked_dice',1,0)/100:0)+(set.petBoost||0))),cap=v(2)*(1+sup('numeration')*(ids.includes('numeration')?stat(set,'numeration',2,0)/100:0))
 const a=k=>ids.includes('archaeologist')?act(set,'archaeologist',k):0,count=(1+a('more'))*(1+a('again')),mean=(G.shardFind[0]+G.shardFind[1])/2,size=mean*finds(set,ids)/count
 let took=0;for(const t of sim.seen(set.mine.types))for(let k=0;k<20;k++)took+=t.share*Math.min(size/mean*(G.shardFind[0]+(G.shardFind[1]-G.shardFind[0])*(k+.5)/20),cap*t.mid)/20
 return {gems:g.shardRate*count*p*took*v(3)*(1+sup('rewind')),lost:p*took/size}
}
// Turns totals into the numbers the app shows, compared with mining the same number of plain blocks.
function measure(S,hits,set,ids,g){
 const [gems,kept,xp]=sim.settle(S,g),find=finds(set,ids),fill=(S.bar+S.top+S.rec)/hits,bar=barBoost(set,ids,fill)
 // Your store rank raises block sales, but not what an enchant pays out directly. Next to plain mining with the same rank, that part counts for less.
 const flat=S.flat/(1+(set.sell||0)),swap=mineralize(set,ids,g),paid=swap.gems*S.bar/(1+(set.sell||0)),all=gems-S.flat+flat+paid
 return hourly({...tuner(set,ids),saleable:all?1-(flat+paid)/all:1,gemsHit:100*(all/(hits*average(set.mine))-1),blocksHit:1000*S.cleared/hits,procsHit:1000*S.procs/hits,keptHit:1000*kept/hits,
  turbo:100*(fill*bar-1),top:100*S.top/hits,recycle:100*S.rec/hits,shardsHit:100*(find*(1-swap.lost)*S.bar/hits-1),xpHit:1000*(xp/hits-1),mapHit:1000*S.map/hits},set,g)
}
// Precise average: the same hits in several different pits, `first` and up.
function play(set,ids,hits=30000,first=1,pits=3){
 const all=[]
 for(let k=first;k<first+pits;k++){const r=sim.run(job(set,ids,{hits:hits/pits,seed:k*37,world:k,dug:[.07,.2,.33][(k-1)%3]}));all.push(measure(r.S,r.hits,set,ids))}
 const v={};for(const k in all[0])v[k]=all.reduce((s,x)=>s+x[k],0)/pits
 return v
}
// The numbers a page shows. A search tries many builds and the winner is partly the one that got lucky in the pits they were compared in,
// so what it really does is measured in pits the search never saw. Every page uses this, so one build shows the same numbers everywhere.
const report=(set,ids,hits=150000)=>play(set,ids,hits,101,6)
// What a small chance boost from a pet does. The step comes from the formulas, because it is smaller than the noise of a simulated run.
function boosted(set,ids,boost){
 const same=report(set,ids),a=estimate(ids,context(set)),b=estimate(ids,context({...set,petBoost:boost})),pet={}
 for(const k in same)pet[k]=same[k]+(k in b?b[k]-a[k]:0)
 return {same,pet}
}
// Rolls every proc like the game. Gives the spread of an hour of mining, and of Turbo bars.
const HOUR=6000
function luck(set,ids,batches=40){
 const size=1500,r=sim.run(job(set,ids,{hits:batches*size,seed:9173,world:2,luck:true,batch:size})),rows=r.batches.map(b=>measure(b,size,set,ids)),out={}
 for(const k in rows[0]){
  const m=rows.reduce((s,x)=>s+x[k],0)/rows.length,sd=Math.sqrt(rows.reduce((s,x)=>s+(x[k]-m)**2,0)/(rows.length-1))
  out[k]=1.2816*sd*Math.sqrt(size/HOUR)
 }
 r.bars.sort((a,b)=>a-b)
 const q=f=>r.bars[Math.floor(f*(r.bars.length-1))]
 return {half:out,bar:r.bars.length?{avg:Math.round(r.bars.reduce((s,x)=>s+x,0)/r.bars.length),low:q(.1),high:q(.9)}:null}
}
// How far the result moves when a value the wiki does not publish is set to the low or high end of what its wording allows.
const doubts=[
 // The 26 published averages pin the rarest block's share only to about a third either way.
 {id:'rarest',label:'How common the rarest block is',needs:x=>x.id==='collector',ends:[{ultraShare:.65},{ultraShare:1.35}]},
 {id:'crumble',label:'How much crumbles',needs:x=>x.destructive&&x.crumble>0&&x.crumble<10,ends:[{crumble:[2.3,2.3,1.31,0]},{crumble:[1.6,1.04,.57,0]}],
  // Only blasts at rating 8 were measured. Mutations are tested against the older, softer reading too.
  far:[{crumble:[1.6,.6,.226,0]}]},
 {id:'pile',label:'How much of a Black Hole’s pile you pick up',needs:(x,set)=>x.id==='black_hole'&&act(set||none,'black_hole','whole')===0,ends:[{pilePick:.35},{pilePick:1}]},
 {id:'opulence',label:'How Opulence scales between cheap and pricey blocks',needs:x=>x.id==='opulence',ends:[{opulenceCurve:1.6},{opulenceCurve:.7}]},
 {id:'finds',label:'Which blocks Prospector finds',needs:x=>x.id==='prospector',ends:[{findRarity:2},{findRarity:.5}]},
 {id:'dig',label:'How fast a Dig Site pays out',needs:x=>x.id==='dig_site',ends:[{digClaim:.2},{digClaim:.6}]},
 {id:'trail',label:'How often trails use the rarest block',needs:x=>x.id==='treasure_trail',ends:[{trailTop:.04},{trailTop:.25}]},
 {id:'react',label:'How many Reflex blocks you hit in time',needs:x=>x.id==='reflex',ends:[{reflexHit:.6},{reflexHit:1}]},
 {id:'cube',label:'Lucky Break cube odds',needs:x=>x.id==='lucky_break',ends:[{luckySizes:[.65,.27,.07,.01]},{luckySizes:[.3,.4,.2,.1]}]},
 {id:'stack',label:'How big the stacks are that Speculator sells',needs:(x,set)=>act(set||none,x.id,'stack')>0&&x.id==='speculator',ends:[{stackSize:8},{stackSize:64}]}
]
// Only for goals per hour. It works on finished runs, so nothing has to be played again.
const turboDoubt={id:'turbo',label:'How many blocks you break per second during Turbo',settled:true,needs:x=>['top_up','recycle','tuner'].includes(x.id),ends:[{turboRate:16},{turboRate:19}]}
const walkDoubt={id:'walk',label:'How much time goes into walking to fresh rock',settled:true,needs:x=>['top_up','recycle','tuner'].includes(x.id),ends:[{walk:.06},{walk:.25}]}
const shardDoubt={id:'shards',label:'How often blocks hold shards',settled:true,needs:x=>x.id==='mineralize',ends:[{shardRate:.024},{shardRate:.03}]}
// The same mine with a rarer or more common top block. Rare blocks make up for it, so the published average price still holds.
const tilted=new Map()
function under(set,g){
 if(!g?.ultraShare)return set
 const key=set.mine.key+'|'+set.mine.types.map(t=>t.price+(t.band?'~':''))+'|'+g.ultraShare
 if(!tilted.has(key)){
  const {types}=set.mine,of=k=>types.filter(t=>t.tier===k),share=k=>of(k).reduce((s,t)=>s+t.share,0),mid=k=>of(k).reduce((s,t)=>s+t.mid,0)/(of(k).length||1)
  const move=share(3)*(g.ultraShare-1),rare=-move*(mid(3)-mid(0))/(mid(2)-mid(0)),scale=[1-(move+rare)/share(0),1,1+rare/share(2),g.ultraShare]
  tilted.set(key,{key,types:types.map(t=>({...t,share:t.share*scale[t.tier]}))})
 }
 return {...set,mine:tilted.get(key)}
}
function margins(set,ids,key,best){
 const rate=v=>score(v,key,best),go=g=>[[1,2,3].map(k=>sim.run(job(under(set,g),ids,{hits:12000,seed:k*37,world:k,guess:g}))),g],value=([runs,g])=>runs.reduce((s,r)=>s+rate(measure(r.S,r.hits,under(set,g),ids,{...sim.guess,...g})),0)/runs.length
 const mid=go({}),base=value(mid),out=[]
 for(const d of key==='balanced'||key==='turbo'?[...doubts,...(key==='balanced'?[shardDoubt]:[])]:[...doubts,shardDoubt,turboDoubt,walkDoubt]){
  if(!ids.some(id=>d.needs(e[id],set)))continue
  const [a,b]=d.ends.map(g=>(d.settled||d.id==='crumble'?value([mid[0],g]):value(go(g)))-base)
  // Smaller than what luck alone does to two runs of this length.
  if(!d.settled&&d.id!=='crumble'&&Math.max(Math.abs(a),Math.abs(b))<Math.abs(base)*.015+.3)continue
  out.push({id:d.id,label:d.label,low:Math.min(a,b,0),high:Math.max(a,b,0)})
 }
 return {low:-Math.hypot(...out.map(o=>o.low)),high:Math.hypot(...out.map(o=>o.high)),parts:out.filter(o=>o.high-o.low>Math.abs(base)*.005+.05).sort((a,b)=>b.high-b.low-a.high+a.low)}
}

// ── Fast estimate ────────────────────────────────────────────────
function context(set){
 const m=set.mine,types=sim.seen(m.types),avg=average(m)
 const sold=[],stay=[]
 for(let r=0;r<=10;r++){
  sold[r]=m.types.reduce((s,t)=>s+t.share*t.price*sim.survival(r,t.tier),0);stay[r]=m.types.reduce((s,t)=>s+t.share*sim.survival(r,t.tier),0)
 }
 const mean=k=>{const l=types.filter(t=>t.tier===k);return l.reduce((s,t)=>s+t.price,0)/(l.length||1)}
 const top=[...types].filter(t=>!t.special).sort((a,b)=>b.price-a.price).slice(0,3)
 const ladder=[...new Set(set.market)].sort((a,b)=>a-b),up=p=>ladder.find(v=>v>p)||0
  // The same for prices as they really turn up: how much of the mine is the cheapest type, and what Opulence showers and discards.
 const days=sim.draws(types)||[types.map(t=>t.price)];let lowShare=0,lowMean=0,shower=0,part=0,upMean=0,toss=0,tossValue=0
 for(const row of days){
  const least=Math.min(...row),less=row.map(p=>types.reduce((s,u,j)=>s+(row[j]<p?u.share:0),0)),most=Math.max(...less)||1
  types.forEach((t,i)=>{const w=t.share/days.length,rich=less[i]/most;if(row[i]===least){lowShare+=w;lowMean+=w*row[i]}shower+=w*row[i]*rich;part+=w*row[i]*rich*(1-rich);upMean+=w*(t.special?0:up(row[i]));toss+=w*(1-rich)*.5;tossValue+=w*row[i]*(1-rich)*.5})
 }
 lowMean/=lowShare
 // Average price of the best block in a Synthesize cube, of which about 18 blocks are still there.
 let peak=0,beneath=0;for(const t of types.filter(t=>!t.special).sort((a,b)=>a.price-b.price)){peak+=t.price*((beneath+t.share)**18-beneath**18);beneath+=t.share}
 // Hits to finish a set of all types.
 let sum=0;const n=types.length;for(let q=1;q<1<<n;q++){let mass=0,sign=-1;for(let j=0;j<n;j++)if(q&1<<j){mass+=types[j].share;sign=-sign}sum+=sign/mass}
 return {set,avg,sold,stay,tier:[0,1,2,3].map(mean),top3:top.reduce((s,t)=>s+t.price,0)/top.length,lowShare,lowMean,
  upMean,peak,richer:types.filter(t=>t.tier>0).reduce((s,t)=>s+t.share,0),
  shower,part,toss,tossValue,
  setHits:sum,ultra:types.filter(t=>t.tier===3).reduce((s,t)=>s+t.share,0),setPrice:types.reduce((s,t)=>s+t.mid,0),solidMean:types.reduce((s,t)=>s+t.share*t.mid,0),find:new Map(),
  pot:sim.potValue(100),up:types.map(t=>up(t.price))}
}
const lerp=(xs,ys,x)=>{let i=0;while(i<xs.length-2&&x>xs[i+1])i++;return ys[i]+(ys[i+1]-ys[i])*(x-xs[i])/(xs[i+1]-xs[i])}
function estimate(ids,c){
 const set=c.set,has=id=>ids.includes(id),oc=overclock(set,ids)+(set.mut?.overclock&&ids.includes('overclock')?act(set,'overclock','burst')*act(set,'overclock','burstBy'):0)|0,a=(id,k)=>act(set,id,k),v=(id,i)=>stat(set,id,i,oc),cobalt=set.cobalt?.3:0
 const sup=id=>has(id)?Math.min(1,v(id,1)/100*(1+cobalt)):0,rank=1+(set.sell||0)
 const base=cobalt+(has('stacked_dice')?v('stacked_dice',1)/100:0)+(set.petBoost||0),num=has('numeration')?1+sup('numeration')*(v('numeration',2)/100+a('numeration','big')*a('numeration','bigBy')+a('numeration','big2')*a('numeration','big2By')):1
 // Average count of an enchant, with Numeration first and mutated extras after it. F is what else its mutations do, measured in the simulated mine.
 const many=(id,i)=>{const x=tuned(set,id);return x.on?Math.max(1,v(id,i)*(num+x.pool))+x.late:v(id,i)*num}
 const F=(id,k=0)=>{const on=set.mut?.[id];if(!on)return 1;let f=1;for(const m of on){const r=C.mut?.[id+'.'+m];if(r)f*=set.lv[id]>=70?r[1][k]:r[0][k]}return f}
 const surge=has('surge')?1-(1-v('surge',1)/100*(1+base))**many('surge',2):0,mult=1+base+(has('surge')?v('surge',3)-1:0)*surge*F('surge')
 const rew=sup('rewind')/(1-a('rewind','chain')),cas=sup('cascade')*(1+a('cascade','twice')),exp=has('expansion')?v('expansion',1)/100*(1+a('expansion','twice')):0,sal=sup('salvage')*(1+a('salvage','two')+3*a('salvage','whole')),rab0=sup('rabbits_foot')/(1+sup('rabbits_foot')*(1-a('rabbits_foot','again'))),rab=Math.min(1,rab0*(1+.6*a('rabbits_foot','four')))
 const chance=id=>has(id)?Math.min(1,v(id,e[id].chance)/100*mult):0,again=id=>e[id].repeats?1+rew:1
 let procs=0;for(const id of ids)if(e[id].chance&&id!=='mineralize')procs+=chance(id)*(id==='surge'?(1+base)/mult:1)*(id==='alchemy'?c.richer:1)
 // Blocks turned into better ones, per hit
 let made=0,madeValue=0
 const conv=(id,n,price)=>{if(has(id)){const q=chance(id)*n;made+=q;madeValue+=q*price}}
 if(has('mother_lode'))conv('mother_lode',many('mother_lode',2)*F('mother_lode'),c.top3)
 if(has('sublimation'))conv('sublimation',many('sublimation',2)*again('sublimation')*F('sublimation'),c.top3)
 if(has('treasure_trail')){const n=many('treasure_trail',2)*F('treasure_trail'),q=chance('treasure_trail');conv('treasure_trail',n/(1+q*n),.9*c.tier[2]+.1*c.tier[3])}
 if(has('strip_mine'))conv('strip_mine',4*v('strip_mine',1)*v('strip_mine',2)/100*.8*F('strip_mine'),(1-v('strip_mine',4)/100)*c.tier[2]+v('strip_mine',4)/100*c.tier[3])
 if(has('metamorphosis'))conv('metamorphosis',many('metamorphosis',2)*.17*F('metamorphosis'),c.tier[2])
 let clear=0;for(const id of ids)if(C.blast[id])clear+=chance(id)*20
 const spare=1/(1+C.wreck*clear);made*=spare;madeValue*=spare
 if(made>.8){madeValue*=.8/made;made=.8}
 const hit=(1-made)*c.avg+madeValue // average price of a hand-mined block
 const gemBlocks=has('alchemy')?chance('alchemy')*(c.richer+made)*32*.7*(1+exp*1.2)*F('alchemy'):0
 const nodes=has('analyzer')?chance('analyzer')*many('analyzer',1)*again('analyzer'):0
 const points=has('pressure_point')?chance('pressure_point')*(many('pressure_point',2)*(1+a('pressure_point','times')*2)+2*a('pressure_point','more'))*(a('pressure_point','auto')?0:1):0
 const placed=gemBlocks+nodes+points+chance('reflex')*.8+chance('geode')*again('geode')*(1+2*cas),own=1/(1+placed)
 let gems=0,kept=0
 // Claims on the hit block
 let free=1;const scale=hit/c.avg
 if(has('high_roller')){const q=chance('high_roller');gems+=q*again('high_roller')*hit*(rab?sim.potValue(100,.01*(1-rab)+.0001*rab):c.pot)*F('high_roller')/rank;free*=1-q}
 if(has('reforge')){const q=chance('reforge')*free;gems+=q*again('reforge')*(made?c.upMean*(1-made)+madeValue*1.2:c.upMean)*F('reforge');kept+=q*again('reforge');free-=q}
 if(has('speculator')){const q=chance('speculator')*free,lo=v('speculator',2),b=Math.max(lo,v('speculator',3));gems+=q*again('speculator')*hit*((lo+b)/2+rab*(b-lo)/6)*F('speculator');free-=q}
 let lose=1
 if(has('opulence')){const m=sim.copiesMean(v('opulence',2),false)*(1-rab)+sim.copiesMean(v('opulence',2),true)*rab,q=v('opulence',1)/100;const s=1/(1-a('opulence','again')),d=v('opulence',3)/50;gems+=free*m*q*s*((c.shower-c.part*v('opulence',3)/100)*(1-made)+madeValue);kept+=free*m*q*s*.4;gems-=free*c.tossValue*d*(1-made);kept-=free*c.toss*d*(1-made)}
 if(has('refine')){const q=free*c.lowShare*(1-made);gems+=q*c.lowMean*v('refine',1)/100*F('refine');kept-=q;if(has('opulence'))gems-=q*c.lowMean*v('refine',1)/200}
 gems+=free*hit;kept+=free
 if(has('fortune')){const lo=1+a('fortune','low'),m=Math.max(lo,v('fortune',2)),one=sim.rollMean(lo,m),k=chance('fortune')*free*((1-rab)*one+rab*sim.rollMean(lo,m,2)+rew*one);gems+=k*hit;kept+=k}
 if(has('affinity')){const p=chance('affinity'),n=many('affinity',3)/(1-a('affinity','save')),m=v('affinity',2)*(1+a('affinity','twice'))-1;for(const t of set.mine.types){const k=m*t.share**2*(1-(t.share/(t.share+p))**n);gems+=k*t.price;kept+=k}}
 if(has('dig_site')){const p=chance('dig_site'),cap=v('dig_site',2),m=2+rab*.4,time=Math.min(100,cap/m/sim.guess.digClaim),k=Math.min(cap,100*m*sim.guess.digClaim)/(1/p+time);gems+=k*hit*F('dig_site');kept+=k*F('dig_site')}
 if(has('prospector')){const min=v('prospector',2);let f=c.find.get(min);if(!f)c.find.set(min,f=sim.finds(set.market,min));const q=chance('prospector');gems+=q*(f.mean*(1-rab+rew)+rab*f.best)*F('prospector');kept+=q*(1+rew)*F('prospector')}
 if(has('collector')){const rush=(chance('mother_lode')+chance('sublimation')*again('sublimation'))/3+chance('treasure_trail')*.1+chance('strip_mine')*.8+chance('metamorphosis')*num*.15;gems+=v('collector',1)*c.setPrice*.85*F('collector')/rank/(1/(c.ultra+rush)+c.setHits-1/c.ultra)}
 gems+=(gemBlocks*(c.richer?(c.tier[1]*.8+c.tier[2]*.2):0)*(1+.5*made)+(nodes?nodes*v('analyzer',2)*F('analyzer')/rank:0)/100*26*c.solidMean*C.node/(1+C.wreck*clear*2))
 // Blasts
 let blocks=0,drop=0,dropCount=0,xp=0,charge=0
 const reach=a('magnetic','all')?40:has('magnetic')?v('magnetic',1):sim.guess.walkReach
 let casts=0
 for(const id of ids){
  const t=C.blast[id];if(!t)continue
  const l=level(set,id,oc),x=e[id],y=tuned(set,id);let q=chance(id)*again(id)*(x.count?num:1)*F(id)
  if(id==='chain_bomb'&&clear<2)q*=clear/2
  let size=lerp(C.levels,t[0],l);if(x.grows&&exp)size+=exp*(lerp(C.levels,t[1],l)-size)
  if(id==='link')q*=mult*num
  const n=q*size*(x.copies?1+2*cas*C.copy:1)*(rew&&!x.repeats&&x.repeatShape?1+rew*.1:1)
  let r=y.does?.rating||x.crumble,near=lerp(C.reach,C.pick[id],Math.min(16,reach))
  if(id==='spectrum')r=C.mixed>.5?3:9
  const val=k=>r===0?c[k][0]:r===10?0:c[k][r]*(1-sal)+c[k][r-1]*sal
  let m=id==='geode'?1+v('geode',2)/100*(1+rab*.5):id==='spectrum'?2:1
  blocks+=n
  if(id==='synthesize'){const u=v(id,1)/100;drop+=n*near*(u*c.peak+(1-u)*val('sold'));dropCount+=n*near*(u+(1-u)*val('stay'))}
  else if(id==='minecart'){const k=q*many(id,2)/num;drop+=k*c.sold[8]/c.stay[8];dropCount+=k}
  else if(r<10){const f=F(id,1);drop+=n*near*val('sold')*m*f;dropCount+=n*near*val('stay')*m*f}
  casts+=C.live?.[id]?n/size*lerp(C.levels,C.live[id],l)*near:chance(id)*again(id)*.9
  if(id!=='geode')xp+=n*(r===10?.3*v(id,2):.03+.27*val('stay'))
 }
 drop*=1+a('magnetic','copyBlast');dropCount*=1+a('magnetic','copyBlast');if(has('magnetic')){const k=free*a('magnetic','copyHand');gems+=k*hit;kept+=k;xp+=a('magnetic','xp')*(1+dropCount)}
 // Mutations that use one surviving block of every explosion. `casts` counts those with a survivor: each step of Bore and each jump of Arc is one.
 if(blocks&&(a('fortune','loot')||a('reforge','loot'))){const k=casts,each=drop/(dropCount||1)
  if(has('fortune')){const lo=1+a('fortune','low');gems+=k*a('fortune','loot')*each*sim.rollMean(lo,Math.max(lo,v('fortune',2)))}
  if(has('reforge'))gems+=k*a('reforge','loot')*Math.max(0,c.upMean-c.avg)}
 const crowd=1/(1+C.crowd*blocks);blocks*=crowd;drop*=crowd;dropCount*=crowd;xp*=crowd
 if(has('double_up')&&ids.some(id=>e[id].converts)){const s=1-sup('double_up')*.5;blocks*=s;drop*=s;xp*=s}
 const rec=has('recycle')?Math.min(1,v('recycle',2)/100*(1+cobalt))*(1+a('recycle','twice'))*v('recycle',1)/100*set.bar/G.fullBar*blocks:0,top=has('top_up')?chance('top_up')*(v('top_up',2)-1+rew):0
 const find=finds(set,ids),th=has('treasure_hunter')?chance('treasure_hunter')*(1+rew)*Math.floor(v('treasure_hunter',2))*(1+2*a('treasure_hunter','times')):0
 const swap=mineralize(set,ids);gems+=swap.gems/rank
 return hourly({...tuner(set,ids),gemsHit:100*(own*(gems+drop)/c.avg-1),blocksHit:1000*own*blocks,procsHit:1000*own*procs,keptHit:1000*own*(kept+dropCount),turbo:100*(own*(1+rec+top)*barBoost(set,ids,own*(1+rec+top))-1),shardsHit:100*(find*(1-swap.lost)*own-1),xpHit:1000*(own*(1+xp)-1),mapHit:1000*own*th},set)
}
// ── Search ───────────────────────────────────────────────────────
const supportsNeed={numeration:x=>x.count,expansion:x=>x.grows,cascade:x=>x.copies,salvage:x=>x.destructive&&x.crumble>0&&x.crumble<10,rewind:x=>x.repeats,rabbits_foot:x=>x.variable,magnetic:x=>x.destructive&&x.crumble<10,recycle:x=>x.destructive,double_up:x=>x.converts,chain_bomb:x=>x.destructive}
const works=ids=>ids.every(id=>!supportsNeed[id]||ids.some(o=>o!==id&&supportsNeed[id](e[o])))
const manual=id=>e[id].manual
// Turbo has its own share in Balanced, so the others count per block there.
const score=(v,goal,best)=>goal==='balanced'?25*['gemsHit','turbo','shardsHit','xpHit'].reduce((s,k)=>s+(best[k]>0?Math.max(0,Math.min(1.2,v[k]/best[k])):0),0):v[goal]
// Everything else a build does, in percent of plain mining: gems, Turbo, shards and XP, without the goal itself.
const tie=(v,goal)=>goal==='balanced'?0:(goal==='gems'?0:v.gemsHit)+(goal==='turbo'?0:v.turbo)+(goal==='shards'?0:v.shardsHit)+(goal==='xp'?0:v.xpHit/10)
// The rest decides between builds that are practically tied: it can lift a build by at most 1.5%, which is less than the noise of a simulated run.
const rank=(v,goal,best)=>{const s=score(v,goal,best),t=Math.max(0,tie(v,goal));return s>0?s*(1+.015*t/(t+60)):s}
// The best `width` builds of each size go on, and the best `each` with every single enchant, so that one that only pays off in company gets its chance.
function beam(set,goal,c,best,width,note,each=0){
 const must=set.must||[],pool=set.pool.filter(id=>!must.includes(id)),seen=new Set(),all=[]
 let front=[must],tested=0
 const rate=ids=>{const v=estimate(ids,c);tested++;return {ids,r:rank(v,goal,best)}}
 const order=(a,b)=>b.r-a.r
 if(must.length)all.push(rate(must))
 for(let n=must.length;n<8&&front.length;n++){
  const next=[]
  for(const ids of front){
   const room=set.cap-weigh(ids,set)
   for(const id of pool){
    if(tuned(set,id).w>room||ids.includes(id))continue
    const add=[...ids,id].sort(),key=add.join();if(seen.has(key))continue;seen.add(key)
    const o=rate(add);if(works(add))all.push(o);next.push(o)
   }
  }
  next.sort(order)
  const left=new Map(pool.map(id=>[id,each]));front=[]
  next.forEach((o,i)=>{let take=i<width;for(const id of o.ids){const k=left.get(id);if(k>0){left.set(id,k-1);take=true}}if(take)front.push(o.ids)})
 }
 if(note)note(tested)
 return all.sort(order)
}
const shared=(a,b)=>a.filter(id=>b.includes(id)).length
// Best estimates first, then builds that are really different, so the simulation compares more than one idea.
function shortlist(rows,top,varied){
 const out=rows.slice(0,top).map(o=>o.ids)
 for(const o of rows){if(out.length>=top+varied)break;if(out.every(b=>shared(b,o.ids)<=Math.max(b.length,o.ids.length)-2))out.push(o.ids)}
 return out
}
// Where the fast estimate is off for this player, per enchant, from builds that were played too. Returns what to add to an estimate.
function lesson(played,known){
 const off=new Map(),rows=played.filter(p=>known.has(p.ids.join())).map(p=>({ids:p.ids,left:p.r-known.get(p.ids.join())}))
 for(let round=0;round<15;round++)for(const id of new Set(rows.flatMap(x=>x.ids))){
  const own=rows.filter(x=>x.ids.includes(id)),old=off.get(id)||0,now=own.reduce((t,x)=>t+x.left+old,0)/(own.length+3)
  for(const x of own)x.left-=now-old
  off.set(id,now)
 }
 return ids=>ids.reduce((t,id)=>t+(off.get(id)||0),0)
}
function search(set,goal,o={}){
 const c=context(set);let tested=0;const count=n=>tested+=n,say=o.say||(()=>{})
 let best={}
 const top=o.top||14,varied=o.varied||18
 if(goal==='balanced'){
  for(const k of ['gemsHit','turbo','shardsHit','xpHit']){
   const rows=beam(set,k,c,best,24,count),first=shortlist(rows,3,0).map(ids=>play(set,ids,9000)[k]);best[k]=Math.max(1e-9,...first)
  }
 }
 const rows=beam(set,goal,c,best,o.width||96,count,o.each??8)
 if(!rows.length)return {builds:[],tested,simulated:0,best}
 const list=shortlist(rows,top,varied);if(o.current?.length)list.push(o.current)
 const second=o.second??16
 let done=0
 const simulate=(ids,hits)=>{const v=play(set,ids,hits);say(++done,list.length+second+36);return {ids,v,s:score(v,goal,best),r:rank(v,goal,best),cost:weigh(ids,set)}}
 const order=(a,b)=>b.r-a.r||a.cost-b.cost
 let played=list.map(ids=>simulate(ids,9000)).sort(order)
 // The first builds show how far the estimate is off with each enchant. Rate all of them again with that, and play the ones it had put too low.
 {
  const learn=lesson(played,new Map(rows.map(x=>[x.ids.join(),x.r]))),done=new Set(played.map(p=>p.ids.join()))
  played.push(...rows.filter(x=>!done.has(x.ids.join())).map(x=>({ids:x.ids,r:x.r+learn(x.ids)})).sort((a,b)=>b.r-a.r).slice(0,second).map(x=>simulate(x.ids,9000)));played.sort(order)
 }
 // Try single swaps on the winner with the real simulation, in case the estimate missed one.
 const lead=played[0],known=new Set(played.map(p=>p.ids.join()))
 const swaps=[]
 for(let i=-1;i<lead.ids.length;i++){
  if(i>=0&&(set.must||[]).includes(lead.ids[i]))continue
  const rest=lead.ids.filter((_,j)=>j!==i);if(rest.length>=8)continue
  for(const id of set.pool)if(!lead.ids.includes(id)&&weigh(rest,set)+tuned(set,id).w<=set.cap){const ids=[...rest,id].sort();if(!known.has(ids.join())&&works(ids))swaps.push({ids,r:rank(estimate(ids,c),goal,best)})}
 }
 swaps.sort(order)
 played.push(...swaps.slice(0,o.swaps||12).map(o=>simulate(o.ids,9000)))
 played=played.filter(p=>!o.current||p.ids.join()!==o.current.join()||weigh(p.ids,set)<=set.cap)
 played.sort(order)
 // Play the leaders again for much longer, then the best of those in the pits every page uses, and keep builds that differ from each other.
 const leaders=played.slice(0,12).map(p=>simulate(p.ids,36000)).sort(order),told=new Map()
 const final=b=>{const key=b.ids.join();if(!told.has(key)){const v=report(set,b.ids);told.set(key,{...b,v,s:score(v,goal,best),r:rank(v,goal,best)});say(++done,list.length+second+36)}return told.get(key)}
 const first=leaders.slice(0,6).map(final).sort(order),shown=[first[0]]
 for(const p of [...first.slice(1),...leaders.slice(6),...played.slice(12)]){
  if(shown.length>=(o.show||6))break
  if(p.s<=0||p.s<shown[0].s*.35)continue
  if(shown.every(b=>shared(b.ids,p.ids)<=Math.max(b.ids.length,p.ids.length)-2))shown.push(final(p))
 }
 const builds=shown.sort(order)
 for(const b of builds)b.alone=true
 return {builds,tested,simulated:played.length,best}
}
// Next Move compares hours anyway, so the speed of Turbo only matters there for Tuner.
return {KEYS,swing,doubts:[...doubts,shardDoubt,{...turboDoubt,needs:x=>x.id==='tuner'}],under,tuned,job,finds,play,report,boosted,luck,measure,estimate,context,search,margins,weigh,works,score,tie,rank,manual,average}
}
if(typeof module!=='undefined')module.exports=boundPlan
