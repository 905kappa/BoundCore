// The mine simulation. It builds a pit of blocks, mines it one hit at a time and plays out every proc in place.
// Self-contained on purpose: the same source runs on the page, in a background worker and in Node.
// Rules come from the wiki. Each assumption the wiki leaves open is a named constant in `guess`.
function boundSim(){
const guess={
 // How fast blocks stop surviving as the rating rises, from Common to Ultra Rare, which always drops.
 // At rating 8 it is measured: 205 Black Holes, whose own XP popups show that 6.4% of their blocks survive, and what was sold afterwards.
 // The other ratings follow the wiki: one step softer saves about twice as many Common blocks, and a Minecart that
 // crumbles at 9 instead of 8 drives about 2.5 times as far for the same load. This gives 2.2 and 2.6.
 crumble:[1.96,1.53,.955,0],
 // A Black Hole drops what survives in one pile. This much of it ends up in your bag without Magnetic. From the same sales.
 pilePick:.6,
 // Dig Site: chance of 1 to 3 copies on a hit inside the circle. The wiki says 60 seconds are enough for the cap.
 digClaim:.3,
 // Opulence: how its chances follow the share of cheaper blocks. 1 is a straight line.
 opulenceCurve:1,
 // Prospector: a block twice as expensive is this power of two rarer.
 findRarity:1,
 // Reflex blocks hit within the one second.
 reflexHit:.8,
 // Lucky Break odds of the four cube sizes.
 luckySizes:[.5,.33,.13,.04],
 // Speculator's Liquidating sells a stack of the block. 64 is a full one, the smallest stack in a backpack is usually less.
 stackSize:32,
 // Hot Streak's repeat chance shrinks a little each time. .93 gives the wiki's averages of 1.9 and 2.7 blasts.
 streakDecay:.93,
 // Trails are usually the second rarest tier.
 trailTop:.1,
 // Blocks you walk over without Magnetic.
 walkReach:2,
 // Reflex blocks hit within one and a half seconds, with the Prolonged mutation.
 reflexSlow:.95,
 // Blocks you break per second during Turbo. 102 recorded Turbos of 10 and 12.5 seconds, without what was mined just before and after.
 turboRate:17.4,
 // Seconds per block lost to walking and turning outside Turbo, on top of the wiki's time per block. A faster pickaxe doesn't shorten it.
 walk:.12,
 // How often a block you mine by hand holds shards. The wiki doesn't say. From 1,375 finds in 52,000 recorded blocks.
 shardRate:.027,
 // How often you turn to a Rare or Ultra Rare block in sight instead of the next one, and how often you then take the next block of the same vein.
 // Together they give what 36,000 recorded blocks show: 5.7% Rare and .72% Ultra Rare by hand, where the pit holds 4.1% and .5%,
 // and a quarter of the Ultra Rare ones right after another. Those doubles are worth nothing to Collector.
 aim:.025,
 follow:.35,
 // How much more often that makes you hit Rare and Ultra Rare blocks than the pit holds, measured in the simulated pits.
 aimRare:1.42,aimUltra:1.44
}
const W=64,H=32,W2=W*W,SIZE=W2*H,LAYER=W2
const GEM=200,NODE=210,POINT=211,FLASH=212,EGG=213,EGG2=214,EGG3=215,NODE2=216
const DX=[1,0,-1,0],DZ=[0,1,0,-1]
const at=(x,y,z)=>x<0||z<0||y<0||x>=W||z>=W||y>=H?-1:x+W*z+W2*y
const survival=(rating,tier,g=guess)=>rating>=10?0:((10-rating)/10)**g.crumble[tier]
function rng(seed){let s=seed>>>0||1;return ()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296}}
// The mine as you mine it by hand, with the rare blocks you turn to counted.
function seen(types,g=guess){
 const extra=t=>!(g.aim>0)?1:t.tier===3?g.aimUltra:t.tier===2?g.aimRare:0,sum=f=>types.reduce((s,t)=>s+f(t),0)
 const rich=sum(t=>t.tier>1?t.share*extra(t):0),rest=(1-rich)/(sum(t=>t.tier>1?0:t.share)||1)
 return types.map(t=>({...t,share:t.share*(t.tier>1?extra(t):rest)}))
}
const byHand=(types,g=guess)=>seen(types,g).reduce((s,t)=>s+t.share*t.price,0)
const balls=new Map()
function ball(r){
 if(!balls.has(r)){
  const out=[],n=Math.floor(r)
  for(let y=-n;y<=n;y++)for(let z=-n;z<=n;z++)for(let x=-n;x<=n;x++)if(x*x+y*y+z*z<=r*r+1e-9)out.push([x,y,z])
  balls.set(r,out)
 }
 return balls.get(r)
}
// A pit with the exact share of every type: Common in large patches, Uncommon in small ones, Rare in veins of 2 to 8, Ultra Rare alone or in pairs.
const pits=new Map()
function pit(mine,seed){
 const key=mine.key+'|'+seed
 if(pits.has(key))return pits.get(key)
 const rand=rng(seed*7919+17),t=new Uint8Array(SIZE),K=mine.types.length
 const commons=[];mine.types.forEach((x,i)=>{if(x.tier===0)commons.push(i)})
 const cells=12,noise=commons.map(()=>Float32Array.from({length:(cells+1)**3},rand))
 const smooth=(n,x,y,z)=>{
  const X=x/W*cells,Y=y/H*cells/2,Z=z/W*cells,a=X|0,b=Y|0,c=Z|0,f=X-a,g=Y-b,h=Z-c,q=cells+1,k=a+q*(c+q*b)
  const l=(p,r,s)=>p+(r-p)*s
  return l(l(l(n[k],n[k+1],f),l(n[k+q],n[k+q+1],f),h),l(l(n[k+q*q],n[k+q*q+1],f),l(n[k+q*q+q],n[k+q*q+q+1],f),h),g)
 }
 if(commons.length===1)t.fill(commons[0]+1)
 else{
  // Sort one noise field per type so that every Common type gets the same share.
  const score=commons.map(()=>new Float32Array(SIZE))
  for(let y=0;y<H;y++)for(let z=0;z<W;z++)for(let x=0;x<W;x++)noise.forEach((n,i)=>score[i][at(x,y,z)]=smooth(n,x,y,z))
  const bias=commons.map(()=>0)
  for(let round=0;round<40;round++){
   const count=commons.map(()=>0)
   for(let i=0;i<SIZE;i+=17){let b=0;for(let j=1;j<commons.length;j++)if(score[j][i]+bias[j]>score[b][i]+bias[b])b=j;count[b]++}
   const goal=count.reduce((s,v)=>s+v,0)/commons.length
   count.forEach((v,j)=>bias[j]+=(goal-v)/goal*.02)
  }
  for(let i=0;i<SIZE;i++){let b=0;for(let j=1;j<commons.length;j++)if(score[j][i]+bias[j]>score[b][i]+bias[b])b=j;t[i]=commons[b]+1}
 }
 const placed=new Uint8Array(SIZE),step=[1,-1,W,-W,W2,-W2]
 for(const tier of [1,2,3])mine.types.forEach((x,i)=>{
  if(x.tier!==tier)return
  let left=Math.round(x.share*SIZE)
  while(left>0){
   const want=Math.min(left,tier===1?8+Math.floor(rand()*17):tier===2?2+Math.floor(rand()*7):1+Math.floor(rand()*2))
   let c=Math.floor(rand()*SIZE);if(placed[c])continue
   const grown=[c];placed[c]=1
   for(let tries=0;grown.length<want&&tries<want*12;tries++){
    const from=grown[Math.floor(rand()*grown.length)],n=from+step[Math.floor(rand()*6)]
    if(n<0||n>=SIZE||placed[n]||Math.abs(n%W-from%W)>1)continue
    placed[n]=1;grown.push(n)
   }
   for(const g of grown)t[g]=i+1
   left-=grown.length
  }
 })
 pits.set(key,t);if(pits.size>6)pits.delete(pits.keys().next().value)
 return t
}
// Mean of 1..m, and of the better of two rolls.
const copiesMean=(m,lucky)=>m<=0?0:lucky?(m+1)*(4*m-1)/(6*m):(m+1)/2
// The same for a roll from lo to hi, best of k rolls.
function rollMean(lo,hi,k=1){const n=Math.max(1,hi-lo+1);let s=0;for(let i=1;i<=n;i++)s+=1-((i-1)/n)**k;return lo-1+s}
// Prospector: one market block at or above the minimum, pricier ones rarer.
function finds(market,min,power=guess.findRarity){
 let pool=market.filter(v=>v>=min);if(!pool.length)pool=[Math.max(...market)]
 pool=pool.slice().sort((a,b)=>a-b)
 const w=pool.map(v=>v**-power),sum=w.reduce((s,v)=>s+v,0)
 let cum=0,mean=0,best=0
 pool.forEach((v,i)=>{const p=w[i]/sum,before=cum;cum+=p;mean+=v*p;best+=v*(cum*cum-before*before)})
 return {pool,w:w.map(v=>v/sum),mean,best}
}
// High Roller: 8% more per stored block, 1% chance to spill per stored block. Average payout per stored block when you cash out at n.
// `deep` is the bonus of each block past the first 100, with the Deep mutation.
function potValue(n,spill=.01,bonus=.08,deep=bonus){
 const keep=1-spill,alive=keep**n
 return alive*n*(1+bonus*Math.min(n,100)+deep*Math.max(0,n-100))/((1-alive)/spill)
}
// When to cash out: at 100, or later when waiting pays clearly more.
function potBest(spill,bonus,deep){
 let n=100,v=potValue(100,spill,bonus,deep)
 for(let k=110;k<=400;k+=10){const w=potValue(k,spill,bonus,deep);if(w>v*(deep>bonus||spill<.009?1:1.1)){v=w;n=k}}
 return {n,v}
}
// Prices as they really turn up. A type without a current price has a `band`: the server walks it through whole numbers in that range, so
// every value is equally likely. With only the middle price, two cheap types would never tie or swap places, and that is what Refine lives on.
const DRAWS=240,drawn=new WeakMap()
function draws(types){
 if(!types.some(t=>t.band))return null
 if(!drawn.has(types)){
  const rand=rng(77),rows=Array.from({length:DRAWS},()=>new Array(types.length))
  types.forEach((t,k)=>{
   const order=rows.map((_,i)=>i);for(let i=DRAWS-1;i>0;i--){const j=Math.floor(rand()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
   // The range stays centred on the usual price when your own prices moved it off the middle.
   const half=t.band?Math.max(0,Math.min(t.price-t.band[0],t.band[1]-t.price)):0
   order.forEach((o,i)=>rows[i][k]=t.band?Math.floor(t.price-half+(o+.5)/DRAWS*(2*half+1)+1e-9):t.price)
  })
  drawn.set(types,rows)
 }
 return drawn.get(types)
}
/* job: {ench:{id:{p,v,tags…}}, base, cobalt, mine, market, hits, seed, luck, batch, bar}
   luck=false spreads procs evenly over the run, which gives a precise average.
   luck=true rolls each one like the game and records how much runs differ. */
function run(job){
 const rule=job.guess?{...guess,...job.guess}:guess
 const {ench,mine,hits,luck}=job,rand=rng(job.seed||1),types=mine.types,K=types.length
 const E=id=>ench[id],has=id=>!!ench[id]
 // Copies from Cascade and Rewind ignore mutations. While one is made, `bare` names its enchant and the plain values count.
 let bare=null,higher=null
 const vals=id=>bare===id&&ench[id].plain?ench[id].plain:higher===id?ench[id].high:ench[id].v,val=(id,i)=>vals(id)[i-1]
 // What the mutations of an enchant do. 0 without them.
 const mut=(id,key)=>bare===id?0:ench[id]?.does?.[key]||0
 const hap=(id,key)=>{const p=mut(id,key);return p>0&&roll('mut:'+id+key,p)}
 const without=(id,go)=>{const was=bare;bare=id;try{return go()}finally{bare=was}}
 const price=types.map(x=>x.price),mid=types.map(x=>x.mid),tier=types.map(x=>x.tier),special=types.map(x=>!!x.special)
 const world=pit(mine,job.world||1),t=new Uint8Array(world)
 let solidLeft=SIZE
 // Even spacing: in every unit of summed chance exactly one proc lands, at a random point.
 // Enchants that stay active for a while (`lasting`) get 40 procs at random points in every 40 units instead. A new proc
 // often lands while the old one still runs, and one proc per unit would hide most of that overlap.
 const acc=new Map(),lasting=new Set(['affinity','byte','link','surge','mother_lode','dig_site','treasure_trail','strip_mine','hot_streak']),GROUP=40
 const plan=from=>Array.from({length:GROUP},()=>from+GROUP*rand()).sort((a,b)=>b-a)
 const roll=(key,p)=>{
  if(p<=0)return false
  if(luck||p>=1)return rand()<p
  let s=acc.get(key),many=lasting.has(key);if(!s){s={a:0,n:0,k:0,list:many?plan(0):null};s.n=many?s.list.pop():rand();acc.set(key,s)}
  s.a+=p
  if(s.a<s.n)return false
  s.k++
  if(many){if(!s.list.length)s.list=plan(s.k);s.n=s.list.pop()}else s.n=s.k+rand()
  return true
 }
 const support=id=>has(id)?Math.min(1,val(id,1)/100*(1+job.cobalt)):0
 const pNum=support('numeration'),numBonus=has('numeration')?val('numeration',2)/100:0
 const pRew=support('rewind'),pCas=support('cascade'),pSal=support('salvage'),pRab=support('rabbits_foot'),pHold=support('double_up'),pRestore=has('double_up')?Math.min(1,val('double_up',2)/100*(1+job.cobalt)):0
 const pExp=has('expansion')?val('expansion',1)/100:0
 const reach=mut('magnetic','all')?999:has('magnetic')?val('magnetic',1):rule.walkReach,reachBig=reach+1,piled=has('magnetic')?1:rule.pilePick
 const credit=has('recycle')?val('recycle',1)/100*job.credit*(1+mut('recycle','twice')):0,pRec=has('recycle')?Math.min(1,val('recycle',2)/100*(1+job.cobalt)):0
 const names=Object.keys(ench).filter(id=>ench[id].proc),order=names.map(id=>[id,ench[id].p])
 // Totals. Blast drops are kept per rating and tier, so any crumble table can be applied afterwards.
 const bank=()=>({live:0,gems:0,flat:0,drift:0,kept:0,cleared:0,procs:0,bar:0,top:0,rec:0,xp:0,map:0,bv:new Float64Array(44),bk:new Float64Array(44),bn:new Float64Array(44)})
 let S=bank();const byProc={},batches=[]
 const flag={}
 // 0 for a normal roll, otherwise how many rolls you get.
 const lucky=id=>{if(!pRab||flag[id]){flag[id]=false;return 0}if(!roll('rabbit:'+id,pRab))return 0;flag[id]=!hap('rabbits_foot','again');return hap('rabbits_foot','four')?4:2}
 // Numeration first, then the blocks a mutation adds. Bonuses add up instead of multiplying.
 const count=(id,n,pool=0)=>{
  const e=bare===id?null:ench[id],on=pNum&&roll('num:'+id,pNum)
  if(on)pool+=numBonus+(hap('numeration','big')?mut('numeration','bigBy'):0)+(hap('numeration','big2')?mut('numeration','big2By'):0)
  if(e?.pool)pool+=e.pool
  return (pool?Math.max(1,Math.floor(n*(1+pool)+1e-9)):n)+(e?.late||0)
 }
 // Extra rolls from Rewind. Its own mutation can chain them.
 const again=(id,key='rew:')=>{if(!pRew||!E(id).repeats&&key==='rew:'||!roll(key+id,pRew))return 0;let k=1;while(k<20&&hap('rewind','chain'))k++;return k}
 const highest=Math.max(...types.map((x,i)=>special[i]?0:price[i])),jackpot=price.findIndex((p,i)=>p===highest&&!special[i])
 const top3=types.map((x,i)=>i).filter(i=>!special[i]).sort((a,b)=>price[b]-price[a]).slice(0,3)
 const byTier=k=>types.map((x,i)=>i).filter(i=>tier[i]===k)
 const tierMean=[0,1,2,3].map(k=>{const l=byTier(k);return l.length?l.reduce((s,i)=>s+price[i],0)/l.length:0})
 const ranked=types.map((x,i)=>i).sort((a,b)=>price[a]-price[b])
 const nextType=ranked.reduce((o,i,j)=>{o[i]=ranked.slice(j+1).find(k=>price[k]>price[i]&&!special[k])??-1;return o},[])
 const cheapest=Math.min(...price),ladder=[...new Set(job.market)].sort((a,b)=>a-b),upValue=price.map((p,i)=>special[i]?0:ladder.find(v=>v>p)||0)
 // Opulence: 0 for the cheapest type, 1 for the priciest, by how much of the mine is cheaper.
 const below=types.map((x,i)=>types.reduce((s,y,j)=>s+(price[j]<price[i]?y.share:0),0)),above=Math.max(...below),rich=below.map(v=>above?(v/above)**rule.opulenceCurve:1)
 // What a hand-mined block is worth, and its place among the others, for every set of prices that can turn up.
 const next=v=>ladder.find(o=>o>v)||0,turn=types.map(()=>Math.floor(rand()*DRAWS))
 const days=draws(types)?.map(row=>{
  const low=Math.min(...row),less=types.map((x,i)=>types.reduce((s,y,j)=>s+(row[j]<row[i]?y.share:0),0)),most=Math.max(...less),over=row.filter(v=>v>low)
  return {row,up:row.map((v,i)=>special[i]?0:next(v)),rich:less.map(v=>most?(v/most)**rule.opulenceCurve:1),low,second:over.length?Math.min(...over):-1}
 })||null,today={row:price,up:upValue,rich,low:cheapest,second:price.filter(v=>v>cheapest).sort((a,b)=>a-b)[0]??-1}
 const pro=has('prospector')?finds(job.market,val('prospector',2),rule.findRarity):null
 // Rabbit's Foot: a spill needs two bad rolls (four with Charmed). The share of lucky rolls grows if one may follow another.
 const spill0=.01-mut('high_roller','spill'),luckyShare=pRab/(1+pRab*(1-mut('rabbits_foot','again'))),four=mut('rabbits_foot','four')
 const spill=spill0*(1-luckyShare)+luckyShare*((1-four)*spill0**2+four*spill0**4),potBonus=.08+mut('high_roller','bonus'),potDeep=mut('high_roller','deep')||potBonus
 const cash=has('high_roller')&&ench.high_roller.does?potBest(spill,potBonus,potDeep):{n:100,v:potValue(100,spill)},potShare=cash.v*(1+mut('high_roller','twice'))
 let pot=0,potN=0
 // Mean bonus copies of a Fortune roll.
 const fortune=k=>rollMean(1+mut('fortune','low'),Math.max(val('fortune',2),1+mut('fortune','low')),k||1)
 // Mutations that do something with one surviving block of every explosion.
 const loot={fortune:has('fortune')?mut('fortune','loot'):0,reforge:has('reforge')?mut('reforge','loot'):0,map:has('treasure_hunter')?mut('treasure_hunter','loot'):0},looting=!!job.live||loot.fortune+loot.reforge+loot.map>0
 const copyBlast=1+mut('magnetic','copyBlast'),copyHand=mut('magnetic','copyHand'),twiceXp=mut('magnetic','xp'),absorb=mut('scholar','absorb'),absorbXp=absorb?val('scholar',2):0,yields=mut('scholar','loot')
 // Player
 let px=6,py=H>>1,pz=6,dir=0,n=0,upper=true
 const todo=[],holes=[],bombs=[],later=[]
 let surge=0,byte=0,streak=0,streakBig=0,streakN=0,combo=0,comboBig=0,comboFull=0,comboUp=0,byteBig=false,byteExtra=0,surgeExtra=0,comboType=-1,link=null,links=[],held=null,trail=0,dig=null,busy={},attuned=-1,attunedLeft=0,setLeft=0,setMask=0
 const full=(1<<K)-1,setPrice=mid.reduce((s,v)=>s+v,0)
 let blast=null
 const drops=(x,y,z,far)=>{
  // Collected if it lies near your path ahead, or within reach right now. Drops fall to the floor.
  const dx=x-px,dy=Math.max(0,Math.abs(y-py)-1),dz=z-pz,f=dx*DX[dir]+dz*DZ[dir],s=Math.abs(dx*DZ[dir])+Math.abs(dz*DX[dir])
  return f>=0?s*s+dy*dy<=far*far:dx*dx+dy*dy+dz*dz<=far*far
 }
 function smash(i,ex){
  const c=t[i]
  if(!c)return
  if(c>=GEM){
   if(c<NODE){S.gems+=tierMean[c-GEM];t[i]=0;solidLeft--}
   return
  }
  const k=c-1;t[i]=0;solidLeft--;S.cleared++;ex.n++
  const x=i%W,z=((i/W)|0)%W,y=(i/W2)|0,slot=ex.rating*4+tier[k]
  if(!ex.noxp)S.bn[slot]+=ex.study||1
  if(ex.rating<10){
   const m=(ex.mult||1)*(special[k]?1:copyBlast)*(1-absorb)*(ex.pile?piled:1),near=ex.pile||drops(x,y,z,ex.far)
   if(near){S.bv[slot]+=price[k]*m;S.bk[slot]+=m}
   if(looting||twiceXp){const s=survival(ex.rating,tier[k],rule);ex.ss=(ex.ss||0)+s;ex.no=(ex.no??1)*(1-s);if(!ex.steps||near&&!special[k])ex.sn=(ex.sn||0)+s;if(!special[k]&&(near||!ex.steps)){ex.sv=(ex.sv||0)+s*price[k];ex.su=(ex.su||0)+s*Math.max(0,upValue[k]-price[k])}if(twiceXp&&near)S.xp+=twiceXp*s*m}
  }else if(yields&&!special[k]&&drops(x,y,z,ex.far)){S.gems+=yields*price[k];S.kept+=yields}
  if(absorb&&!ex.noxp)S.xp+=absorb*absorbXp
  if(bombs.length&&!ex.quiet)for(const b of bombs)if(!b.lit&&(b.x-x)**2+(b.y-y)**2+(b.z-z)**2<=6.25){b.lit=true;later.push({at:n,go:()=>burst(b)})}
 }
 // One explosion: roll Salvage and Expansion once, let `shape` break blocks, then charge turbo.
 function explode(id,shape,o={}){
  const e=E(id),ex={rating:e.crumble,n:0,far:reach,...o}
  if(ex.rating>0&&ex.rating<10&&pSal)ex.rating=Math.max(0,ex.rating-(o.soft??gentle(id)))
  if(has('magnetic')&&pExp&&roll('exp:magnetic',pExp))ex.far=reachBig
  shape(ex)
  if(looting)survivor(ex)
  if(credit&&ex.n){if(!luck)S.rec+=pRec*credit*ex.n;else if(rand()<pRec)S.rec+=credit*ex.n}
  return ex
 }
 // How many steps Salvage softens a blast. 10 means nothing crumbles.
 function gentle(id){return !pSal||!roll('sal:'+id,pSal)?0:hap('salvage','whole')?10:hap('salvage','two')?2:1}
 // One random surviving block of an explosion, worth its average.
 function survivor(ex){
  if(!ex.ss)return
  // The chance that at least one survived, shared out over the survivors. A step's extra drops lie where it broke.
  const live=ex.steps?1-ex.no:Math.min(1,ex.ss),any=live/ex.ss;S.live+=live
  if(loot.fortune){const m=loot.fortune*any*fortune();S.gems+=m*(ex.sv||0);S.kept+=m*(ex.sn||0)}
  if(loot.reforge)S.gems+=loot.reforge*any*(ex.su||0)
  if(loot.map)S.map+=loot.map*live*val('treasure_hunter',2)
 }
 // Bore's drill and Arc's lightning: every step counts as an explosion of its own (the wiki's rule, not seen in the game yet).
 function step(ex){if(looting){survivor(ex);ex.ss=ex.sn=ex.sv=ex.su=0;ex.no=1}}
 // Steps of growth from Expansion: 0, 1, or 2 with its mutations.
 const bigger=id=>pExp&&E(id).grows&&roll('exp:'+id,pExp)?(hap('expansion','twice')?2:1):0
 // Radius with every mutation that changes it. `base` is the plain one.
 const radius=(id,base)=>{
  let r=base+mut(id,'size')+.5*bigger(id)
  if(hap(id,'grow'))r+=mut(id,'growTo')?mut(id,'growTo')-base:mut(id,'growBy')
  if(hap(id,'grow2'))r+=mut(id,'grow2By')
  return r
 }
 const sphere=(x,y,z,r,ex)=>{for(const [a,b,c] of ball(r)){const i=at(x+a,y+b,z+c);if(i>=0)smash(i,ex)}}
 // A cube that starts at the hit and grows away from you, and downward.
 const cube=(x,y,z,s,ex)=>{
  const h=(s-1)>>1
  for(let f=0;f<s;f++)for(let l=0;l<s;l++)for(let v=0;v<s;v++){
   const i=at(x+DX[dir]*f+DZ[dir]*(l-h),y-v+(s>2?h:0),z+DZ[dir]*f+DX[dir]*(l-h));if(i>=0)smash(i,ex)
  }
 }
 // `round` leaves out the corners, `side` lets it drift to one side per step.
 const tunnel=(x,y,z,w,h,len,ex,skip=0,d=dir,round=false,side=0)=>{
  const a=(w-1)>>1
  for(let f=skip;f<len+skip;f++){for(let l0=0;l0<w;l0++)for(let v=0;v<h;v++){
   if(round&&(l0===0||l0===w-1)&&(v===0||v===h-1))continue
   const l=l0+Math.round(f*side)
   const i=at(x+DX[d]*f+DZ[d]*(l-a),y+v-(h>2?1:0),z+DZ[d]*f+DX[d]*(l-a));if(i>=0)smash(i,ex)
  }if(ex.steps)step(ex)}
 }
 function shot(){// where a block in your line of sight sits
  const a=(rand()-.5)*.9,b=(rand()-.5)*.6,fx=DX[dir]*Math.cos(a)-DZ[dir]*Math.sin(a),fz=DZ[dir]*Math.cos(a)+DX[dir]*Math.sin(a)
  for(let s=1;s<24;s++){const x=Math.round(px+fx*s),y=Math.round(py+b*s),z=Math.round(pz+fz*s),i=at(x,y,z);if(i<0)return null;if(t[i])return [x,y,z]}
  return null
 }
 const near=(x,y,z,r,test)=>{
  for(let k=0;k<30;k++){
   const a=x+Math.floor((rand()*2-1)*r+.5),b=y+Math.floor((rand()*2-1)*r+.5),c=z+Math.floor((rand()*2-1)*r+.5),i=at(a,b,c)
   if(i>=0&&t[i]&&t[i]<GEM&&(a-x)**2+(b-y)**2+(c-z)**2<=r*r+.5&&(!test||test(a,b,c)))return [a,b,c,i]
  }
  return null
 }
 // The first of several placed blocks comes up right next to the one you mined, the others within `r`.
 const place=(x,y,z,first,r)=>first&&near(x,y,z,1)||near(x,y,z,r)
 const open=(x,y,z)=>{for(const [a,b,c] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){const i=at(x+a,y+b,z+c);if(i>=0&&!t[i])return true}return false}
 function burst(b){
  bombs.splice(bombs.indexOf(b),1)
  const go=(x,y,z,copy)=>{const r=copy?3+.5*bigger('chain_bomb'):b.r;explode('chain_bomb',ex=>sphere(x,y,z,r,ex))}
  go(b.x,b.y,b.z);copies('chain_bomb',b.x,b.y,b.z,3,go)
  if(hap('chain_bomb','renew')){const s=near(b.x,b.y,b.z,3)||near(b.x,b.y,b.z,4);if(s)bombs.push({x:s[0],y:s[1],z:s[2],r:3+.5*bigger('chain_bomb'),end:n+500})}
  for(const o of bombs)if(!o.lit&&(o.x-b.x)**2+(o.y-b.y)**2+(o.z-b.z)**2<=25){o.lit=true;later.push({at:n,go:()=>burst(o)})}
 }
 // Cascade: two more casts on random blocks up to twice the size away.
 function copies(id,x,y,z,size,go){
  if(!pCas||!E(id).copies||!roll('cas:'+id,pCas))return
  const m=hap('cascade','twice')?4:2
  without(id,()=>{for(let k=0;k<m;k++){const s=near(x,y,z,size*2);if(s)go(s[0],s[1],s[2],true)}})
 }
 const put=(i,code,kind,ttl=1e9)=>{t[i]=code;todo.push({i,code,kind,end:n+ttl})}
 // A Reflex block comes up on the wall you look at, never inside it.
 const wall=(x,y,z)=>near(x,y,z,4,open)||near(x,y,z,1)
 const ordinary=i=>i>=0&&t[i]&&t[i]<GEM
 let heldAt=null,others=0
 const slow=mut('reflex','slow')?rule.reflexSlow:rule.reflexHit,react=()=>luck?rand()<slow:roll('react',slow)
 // Which of the three best types a conversion uses.
 const chosen=id=>{const p=mut(id,'top');if(!p)return top3[Math.floor(rand()*top3.length)];return hap(id,'top')||top3.length<2?top3[0]:top3[1+Math.floor(rand()*(top3.length-1))]}
 // Hot Streak: another enchant on the same block can make the blast bigger.
 const boomed=other=>other&&hap('hot_streak','with')?mut('hot_streak','withBy'):0
 // One activation of an enchant at a spot. `plain` marks repeats and released blasts, which never cascade.
 function cast(id,x,y,z,plain){
  const v=vals(id),rated=mut(id,'rating')?{rating:mut(id,'rating')}:{}
  const area=(size,shape)=>{shape(x,y,z);if(!plain)copies(id,x,y,z,size,shape)}
  let spot=null
  const done=[]
  switch(id){
  case 'blast':area(2,(a,b,c)=>{const r=radius(id,2);explode(id,ex=>sphere(a,b,c,r,ex))});break
  case 'scholar':area(2,(a,b,c)=>{const r=radius(id,2);explode(id,ex=>sphere(a,b,c,r,ex),{study:val(id,2)})});break
  case 'spectrum':area(2,(a,b,c)=>{
   const r=radius(id,2),seen=new Set()
   for(const [p,q,s] of ball(r)){const i=at(a+p,b+q,c+s);if(ordinary(i))seen.add(t[i])}
   const need=hap(id,'three')?3:4,pass=seen.size>=need,whole=pass&&hap(id,'whole')
   explode(id,ex=>sphere(a,b,c,r,ex),pass?{rating:whole?0:3,mult:2+(whole?1:0)+(hap(id,'more')?1:0)}:{})});break
  case 'x_mine':{
   // Layers in order: yours, one below, one above, then further down.
   const g=bigger(id),l=v[0]+g,d=v[1]+g,w=mut(id,'slim')?2:3,star=hap(id,'star')
   explode(id,ex=>{for(let y2=0;y2<d;y2++)for(let a=-l;a<=l;a++)for(let b=-l;b<=l;b++)if(Math.abs(Math.abs(a)-Math.abs(b))<=w||star&&Math.min(Math.abs(a),Math.abs(b))<w){const i=at(x+a,y+[0,-1,1,-2,-3][y2],z+b);if(i>=0)smash(i,ex)}});break
  }
  case 'cavern_maker':{
   const g=bigger(id),grand=hap(id,'grand'),w=(v[2]>1||g&&E(id).level>=50?3:1)+(grand?2:0),l=(v[1]+g)*(grand?2:1)+mut(id,'late')
   // The Deepened ravine reaches from 5 below to 5 above the block.
   const [lo,hi]=hap(id,'deep')?[-5,5]:[-2,1],fork=hap(id,'twin')?(rand()<.5?1:-1):0
   explode(id,ex=>{
    const step=(X,Z,d)=>{for(let a=0;a<w;a++)for(let b=lo;b<=hi;b++){const k=a-((w-1)>>1),i=at(X+DZ[d]*k,y+b,Z+DX[d]*k);if(i>=0)smash(i,ex)}}
    let s=0
    for(let f=0;f<l;f++){
     if(f&&f%3===0)s+=Math.floor(rand()*3)-1
     step(x+DX[dir]*f+DZ[dir]*s,z+DZ[dir]*f+DX[dir]*s,dir)
     if(fork&&f===l>>1){const d=(dir+(fork>0?1:3))%4,X=x+DX[dir]*f+DZ[dir]*s,Z=z+DZ[dir]*f+DX[dir]*s;for(let q=1;q<=l>>1;q++)step(X+DX[d]*q,Z+DZ[d]*q,d)}
    }
   });break
  }
  case 'pulse':{
   let waves=1+count(id,v[1]);while(waves<40&&hap(id,'on'))waves++
   const wide=hap(id,'grow')?mut(id,'growTo'):4,wave=()=>{
    const hit=(a,b,c,copy)=>{const r=(copy?4:wide)+.5*bigger(id);explode(id,ex=>{for(let q=0;q<3;q++)for(const [p,o,s] of ball(r))if(o===0){const i=at(a+p,b+q,c+s);if(i>=0)smash(i,ex)}})}
    hit(px,py,pz);if(!plain)copies(id,px,py,pz,4,hit)
   }
   for(let k=0;k<waves;k++)k?later.push({at:n+Math.round(k*2.5),go:wave}):wave();break
  }
  case 'reflex':{
   for(let k=hap(id,'twin')?2:1;k>0;k--){const s=wall(x,y,z);if(s&&react())put(s[3],FLASH,'now')}break
  }
  case 'geode':for(let k=hap(id,'twin')?2:1;k>0;k--){const s=near(x,y,z,4);if(s)put(s[3],bare===id?EGG3:EGG,'geode',1000)}break
  case 'pressure_point':{
   const m=count(id,v[1])*(hap(id,'times')?mut(id,'timesBy'):1)+(hap(id,'more')?mut(id,'moreBy'):0),own=mut(id,'auto')
   for(let k=m;k>0;k--){const s=place(x,y,z,k===m,5);if(!s)continue
    // Volatile points go off without you and get nothing from Expansion or Cascade.
    if(own)later.push({at:n+8,go:()=>explode(id,ex=>sphere(s[0],s[1],s[2],2,ex))});else put(s[3],POINT,'point',500)}
   break
  }
  case 'analyzer':for(let m=count(id,v[0]),k=m;k>0;k--){const s=place(x,y,z,k===m,5);if(s)put(s[3],bare===id?NODE2:NODE,'node',1000)}break
  case 'chain_bomb':for(let m=count(id,v[1])+(hap(id,'more')?mut(id,'moreBy'):0),k=m;k>0;k--){const s=place(x,y,z,k===m,5);if(s)bombs.push({x:s[0],y:s[1],z:s[2],r:Math.max(3+.5*bigger(id),hap(id,'grow')?mut(id,'growTo'):0),end:n+500})}break
  case 'melter':{
   const g=bigger(id),l=v[1]+1+g,wide=hap(id,'wide'),flare=hap(id,'flare'),w=(wide?4:3)+g,d=dir,side=hap(id,'side')?(dir+(rand()<.5?1:3))%4:-1;busy[id]=n+3
   explode(id,ex=>{
    if(flare){const a=Math.ceil(l/3),b=Math.ceil(2*l/3);tunnel(x,y,z,w,w,a,ex);tunnel(x,y,z,w+1,w+1,b-a,ex,a);tunnel(x,y,z,w+2,w+2,l-b,ex,b)}else tunnel(x,y,z,w,w,l,ex,0,d,wide)
    if(side>=0){const f=l>>1;tunnel(x+DX[d]*f,y,z+DZ[d]*f,w,w,mut(id,'sideBy'),ex,1,side)}
   });break
  }
  case 'bore':{
   const g=bigger(id),l=v[1]+g+mut(id,'late'),w=3+g,d=dir,wide=hap(id,'wide'),fat=hap(id,'back')?1:0;busy[id]=n+Math.ceil(l*.5)
   explode(id,ex=>tunnel(x,y,z,wide?w+2:w,wide?w+2:w,l,ex,1,d,wide),{steps:true})
   if(hap(id,'twin')){
    const s=(rand()<.5?1:-1)*.4;explode(id,ex=>tunnel(x,y,z,w,w,Math.round(l*.93),ex,1,d,false,s),{steps:true})
    const tx=x+DX[d]*l*.93+DZ[d]*l*.37*Math.sign(s),tz=z+DZ[d]*l*.93+DX[d]*l*.37*Math.sign(s)
    later.push({at:n+Math.ceil(l*.5),go:()=>Math.hypot(px-x,pz-z)<=5&&explode(id,ex=>way(tx,tz,ex),{steps:true})})
   }
   const ex0=x+DX[d]*l,ez0=z+DZ[d]*l
   function way(ax,az,ex){
    const steps=Math.max(1,Math.round(Math.hypot(px-ax,pz-az)))
    for(let k=0;k<=steps;k++){const a=Math.round(ax+(px-ax)*k/steps),c=Math.round(az+(pz-az)*k/steps),b=Math.round(y+(py-y)*k/steps);for(let p=-1;p<w-1+fat;p++)for(let q=-1;q<w-1+fat;q++)for(let r=-1;r<=1;r++){const i=at(a+p,b+q,c+r);if(i>=0)smash(i,ex)}step(ex)}
   }
   // The way back digs only where you have stepped to the side.
   later.push({at:n+Math.ceil(l*.5),go:()=>Math.hypot(px-x,pz-z)<=5&&explode(id,ex=>way(ex0,ez0,ex),{steps:true})});break
  }
  case 'depth_charge':{
   const g=bigger(id),l=v[1]+g,limit=hitPrice,boom=radius(id,3)-.5*g;let end=null,left=hap(id,'again')?2:1
   explode(id,ex=>{
    const cross=g||mut(id,'wide')?[[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]:[[0,0],[1,0],[-1,0],[0,1],[0,-1]]
    for(let f=1;f<=l&&left>0;f++)for(const [s,b] of cross){
     const a=x+DX[dir]*f+DZ[dir]*s,c=z+DZ[dir]*f+DX[dir]*s,i=at(a,y+b,c);if(i<0)continue
     if(ordinary(i)&&price[t[i]-1]>limit){sphere(a,y+b,c,boom+.5*Math.min(2,g),ex);if(--left<=0)break}
     else smash(i,ex)
    }
   },rated);break
  }
  case 'strip_mine':{
   const l=v[0]+bigger(id),rare=byTier(2),ultra=byTier(3),deep=hap(id,'deep')?2:1
   explode(id,ex=>tunnel(x,y,z,1,2,l,ex,1))
   for(let f=1;f<=l;f++)for(let b=0;b<2;b++)for(const e of [-1,1])for(let q=1;q<=deep;q++){
    const s=e*q,i=at(x+DX[dir]*f+DZ[dir]*s,y+b,z+DZ[dir]*f+DX[dir]*s)
    if(ordinary(i)&&roll('coat',v[1]/100)){const from=roll('coatTop',v[3]/100)?ultra:rare;put(i,from[Math.floor(rand()*from.length)]+1,'vein');done.push(i)}
   }
   break
  }
  case 'synthesize':area(3,(a,b,c)=>{
   const s=3+bigger(id)+(hap(id,'grow')?1:0),h=(s-1)>>1,found=[],long=hap(id,'twin')?2*s:s;let best=-1
   for(let f=0;f<long;f++)for(let l=0;l<s;l++)for(let q=0;q<s;q++){const i=at(a+DX[dir]*f+DZ[dir]*(l-h),b+q-h,c+DZ[dir]*f+DX[dir]*(l-h));if(ordinary(i)){found.push(i);const k=t[i]-1;if(!special[k]&&(best<0||price[k]>price[best]))best=k}}
   if(a===x&&c===z&&b===y){const own=hitType;if(own>=0&&!special[own]&&(best<0||price[own]>price[best]))best=own}
   if(best>=0&&mut(id,'next')&&nextType[best]>=0)best=nextType[best]
   if(a===x&&c===z&&b===y)synth=best
   if(best<0)return
   explode(id,ex=>{for(const i of found){
    if(!special[t[i]-1]&&roll('up',v[0]/100)){
     const k=t[i]-1;t[i]=0;solidLeft--;S.cleared++;ex.n++;S.bn[tier[k]]++
     if(drops(i%W,(i/W2)|0,((i/W)|0)%W,ex.far)){S.gems+=price[best];S.kept++}
    }else smash(i,ex)}})});break
  case 'arc':for(let arcs=hap(id,'twin')?2:1;arcs>0;arcs--){
   let cx=x,cy=y,cz=z;const jumps=count(id,v[1])*(mut(id,'times')||1)
   explode(id,ex=>{for(let k=0;k<jumps;k++){
    let hit=null
    for(let tries=0;tries<8&&!hit;tries++){
     const a=rand()*2-1,b=rand()*2-1,c=rand()*2-1,m=Math.hypot(a,b,c)||1
     for(let s=1;s<=10;s++){const X=Math.round(cx+a/m*s),Y=Math.round(cy+b/m*s),Z=Math.round(cz+c/m*s),i=at(X,Y,Z);if(i<0)break;if(t[i]){if(t[i]<GEM)hit=[X,Y,Z,i];break}}
    }
    if(!hit)break
    smash(hit[3],ex);step(ex);cx=hit[0];cy=hit[1];cz=hit[2]
   }},hap(id,'soft')?{steps:true,rating:mut(id,'softTo')}:{steps:true})
  }break
  case 'black_hole':holes.push({x,y,z,left:count(id,v[1])*(hap(id,'twin')?2:1),ex:{rating:hap(id,'whole')?0:Math.max(0,8-gentle(id)),n:0,pile:true}});break
  case 'scatter_mine':{
   const m=count(id,v[1])*(hap(id,'twice')?2:1),pick=()=>{for(let q=0;q<20;q++){const i=at(x+Math.floor(rand()*7)-3,y+Math.floor(rand()*7)-3,z+Math.floor(rand()*7)-3);if(ordinary(i))return i}return 0}
   explode(id,ex=>{
    if(mut(id,'scan')){const seen=new Set();for(let k=0;k<Math.round(m*(1+mut(id,'scan')));k++){const i=pick();if(i)seen.add(i)}[...seen].sort((a,b)=>price[t[b]-1]-price[t[a]-1]).slice(0,m).forEach(i=>smash(i,ex))}
    else for(let k=0;k<m;k++){const s=pick();if(s)smash(s,ex)}
   });break
  }
  case 'vein_mine':{
   const size=()=>count(id,v[1],hap(id,'twice')?1:0)-1,m=size(),q=[at(x,y,z)],seen=new Set(q);let c=hitType+1,touch=-1
   const grow=(ex,limit)=>{while(q.length&&ex.n<limit){const i=q.shift();for(const s of [1,-1,W,-W,W2,-W2]){const j=i+s;if(j<0||j>=SIZE||seen.has(j)||Math.abs(j%W-i%W)>1)continue;if(t[j]!==c){if(ordinary(j)&&(touch<0||price[t[j]-1]>price[t[touch]-1]))touch=j;continue}seen.add(j);if(ex.n<limit){smash(j,ex);q.push(j)}}}}
   explode(id,ex=>{grow(ex,m);if(hap(id,'jump')&&touch>=0&&ordinary(touch)){const j=touch,had=ex.n;c=t[j];q.length=0;q.push(j);seen.add(j);smash(j,ex);grow(ex,had+size()+1)}});break
  }
  case 'mystic_projection':{
   const volley=count(id,v[1]),m=volley*(hap(id,'again')?2:1),gap=v[2]/.6;busy[id]=n+Math.ceil(m*gap)
   const g=bigger(id),edge=2+g+(hap(id,'grow')?1:0),soft=gentle(id),hit=(a,b,c,ex)=>cube(a,b,c,2+g,ex),bounce=Array.from({length:mut(id,'bounce')?m:0},()=>hap(id,'bounce'))
   for(let k=0;k<m;k++)later.push({at:n+Math.floor(k*gap),go:()=>{for(let q=bounce[k]?2:1;q>0;q--){const s=q===1?shot():near(px,py,pz,5);if(s)explode(id,ex=>cube(s[0],s[1],s[2],edge,ex),{soft})}}})
   if(!plain&&pCas&&roll('cas:'+id,pCas))for(let k=0;k<(hap('cascade','twice')?4:2)*volley;k++)later.push({at:n+Math.floor((k>>1)*gap),go:()=>{const s=near(px,py,pz,4);if(s)explode(id,ex=>hit(s[0],s[1],s[2],ex),{soft})}});break
  }
  case 'lucky_break':area(3,(a,b,c)=>{
   // Favored adds weight to the biggest cube. The other weights are guessed as percent.
   const extra=mut(id,'weight')/100,pick=()=>{let r=rand()*(1+extra),k=0;while(k<3&&(r-=rule.luckySizes[k])>=0)k++;return k}
   let k=pick();if(!k&&hap(id,'reroll'))k=pick();if(!plain)for(let q=lucky(id)-1;q>0;q--)k=Math.max(k,pick())
   const s=[2,3,5,7][k]+bigger(id)+(hap(id,'grow')?1:0)+(k===3?mut(id,'ultra'):0);explode(id,ex=>cube(a,b,c,s,ex))});break
  case 'minecart':{
   const need=count(id,v[1])
   for(let carts=hap(id,'twin')?2:1,d=dir;carts>0;carts--){
    let got=0,X=x,Y=y,Z=z,D=d
    // The four blocks a step ahead. At a wall it turns to the side with more blocks, and goes one deeper when neither has any.
    const step=(e,f)=>[0,1].flatMap(l=>[0,1].map(b=>at(X+DX[e]*f+DZ[e]*l,Y+b,Z+DZ[e]*f+DX[e]*l))).filter(i=>i>=0)
    const rock=e=>{let s=0;for(let f=1;f<W;f++)for(const i of step(e,f))if(ordinary(i))s++;return s}
    explode(id,ex=>{ex.pile=true;for(let k=0;k<400&&got<need;k++){
     const face=step(D,1)
     if(!face.length){const a=(D+1)%4,b=(D+3)%4,m=rock(a),o=rock(b);if(m||o)D=m>=o?a:b;else if(Y>0){Y--;D=(D+2)%4}else break;continue}
     X+=DX[D];Z+=DZ[D]
     for(const i of face)if(ordinary(i)&&got<need){got+=survival(ex.rating,tier[t[i]-1],rule);smash(i,ex)}
    }},rated)
    if(hap(id,'end'))explode(id,ex=>sphere(X,Y,Z,mut(id,'endBy'),ex))
    if(carts>1)d=(dir+(rand()<.5?1:3))%4
   }
   break
  }
  case 'link':
   links=links.filter(o=>o.end>=n&&Math.hypot(x-o.x,y-o.y,z-o.z)<=v[2])
   if(link&&links.includes(link)){
    const all=links,g=bigger(id),stay=hap(id,'keep'),life=count(id,v[1]);links=[];link=null
    // Persisting: every node stays and this block becomes one too.
    if(stay){links=[...all,{x,y,z,end:n+life}];link=links.at(-1)}
    for(const o of all){const m=Math.max(1,Math.round(Math.hypot(x-o.x,y-o.y,z-o.z))),fat=hap(id,'wide')?1:0;explode(id,ex=>{for(let k=0;k<=m;k++){const a=Math.round(o.x+(x-o.x)*k/m),b=Math.round(o.y+(y-o.y)*k/m),c=Math.round(o.z+(z-o.z)*k/m);for(let p=-1;p<=1+g+fat;p++)for(let q=-1;q<=1+g+fat;q++)for(let r=-1;r<=1;r++){if(fat&&(p<0||p>1+g)&&(q<0||q>1+g))continue;const i=at(a+p,b+q,c+r);if(i>=0)smash(i,ex)}}})}
   }else{link={x,y,z,end:n+count(id,v[1])};links=[link]}
   break
  case 'hot_streak':area(3,(a,b,c)=>{const g=bigger(id);if(bare!==id)streakBig=.5*g;const r=3+.5*g+boomed(others);explode(id,ex=>sphere(a,b,c,r,ex))});if(!plain){streak=val(id,2)/100;streakN=1;const k=lucky(id);if(k)streak=1-(1-streak)**k}break
  case 'combo_breaker':area(3,(a,b,c)=>{const g=bigger(id);if(bare!==id)comboBig=.5*g;explode(id,ex=>sphere(a,b,c,2.5+.5*g,ex),rated)});if(!plain){combo=count(id,v[1])-1;comboFull=0;comboUp=hap(id,'climb')?1:0;comboType=hitType}break
  case 'alchemy':{
   const k=tier[hitType],r=radius(id,2),pay=hap(id,'now');let ups=mut(id,'upMax')
   if(hap(id,'core'))for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){const i=at(x+a,y+b,z+c);if(ordinary(i)){put(i,GEM+3,'vein');done.push(i)}}
   for(const [a,b,c] of ball(r)){const i=at(x+a,y+b,z+c);if(ordinary(i)&&price[t[i]-1]<tierMean[k]){const up=k<3&&ups>0&&hap(id,'up')?1:0;ups-=up;put(i,GEM+k+up,'vein');done.push(i);if(pay)S.gems+=tierMean[k+up]}}break
  }
  case 'metamorphosis':{const gild=hap(id,'top');for(let k=count(id,v[1]);k>0;k--){
   const s=near(x,y,z,3,(a,b,c)=>nextType[t[at(a,b,c)]-1]>=0);if(!s)break
   let to=nextType[t[s[3]]-1];if(gild)to=jackpot;else if(hap(id,'up')&&nextType[to]>=0)to=nextType[to]
   t[s[3]]=to+1;done.push(s[3]);if(tier[to]>=2)put(s[3],to+1,'vein')}}break
  case 'mother_lode':{
   let left=count(id,v[1])*(hap(id,'twice')?2:1);const one=left,k=chosen(id);while(left<one*8&&hap(id,'more'))left+=one
   for(let f=1;f<=40&&left>0;f++)for(let l=-1;l<=1;l++)for(let b=-1;b<=1;b++){const i=at(x+DX[dir]*f+DZ[dir]*l,y+b,z+DZ[dir]*f+DX[dir]*l);if(left>0&&ordinary(i)){put(i,k+1,'vein');done.push(i);left--}}break
  }
  case 'sublimation':{
   const k=chosen(id),soak=hap(id,'deep');let left=count(id,v[1])
   for(let r=1;r<=7&&left>0;r++)for(const [a,b,c] of ball(r)){if(left<=0)break;if(a*a+b*b+c*c<=(r-1)**2)continue;const i=at(x+a,y+b,z+c);if(ordinary(i)&&t[i]!==k+1&&open(x+a,y+b,z+c)){
    // Seeping paints the block behind it as well, away from you.
    if(soak){const far=Math.hypot(a,b,c)||1,j=at(x+a+Math.round(a/far),y+b+Math.round(b/far),z+c+Math.round(c/far));if(ordinary(j)&&t[j]!==k+1&&j!==i){put(j,k+1,'vein');done.push(j)}}
    put(i,k+1,'vein');done.push(i);left--}}break
  }
  case 'treasure_trail':{
   if(todo.some(o=>o.kind==='trail'))break
   const wide=hap(id,'wide')
   for(let trails=hap(id,'twin')?2:1,d=dir;trails>0;trails--,d=(dir+1)%4){
    const from=byTier(roll('trailTop',rule.trailTop)?3:2),k=from[Math.floor(rand()*from.length)];let a=x,c=z,left=count(id,v[1])
    const lay=(X,Y,Z)=>{const i=at(X,Y,Z);if(!ordinary(i))return false;put(i,k+1,'trail');done.push(i);return true}
    for(let f=0;f<40&&left>0;f++){
     // Broad: straight, two wide and two high.
     if(wide){a+=DX[d];c+=DZ[d];let any=false;for(let p=0;p<2;p++)for(let q=0;q<2;q++)any=lay(a+DZ[d]*p,y-q,c+DX[d]*p)||any;if(any)left--;continue}
     if(f%2){const s=rand()<.5?1:-1;a+=DZ[d]*s;c+=DX[d]*s}else{a+=DX[d];c+=DZ[d]}
     if(lay(a,y,c))left--
    }
   }break
  }
  case 'surge':surge=count(id,v[1]);surgeExtra=mut(id,'ultraMax');break
  case 'byte':byte=count(id,v[1])+1;byteBig=hap(id,'grow');byteExtra=mut(id,'extra');break
  case 'dig_site':if(!dig)dig={left:v[1],end:n+100};break
  }
  if(done.length&&held){
   const i=done[Math.floor(done.length/2)],h=held,home=heldAt;held=null
   if(hap('double_up','here'))cast(h,home[0],home[1],home[2],true)
   cast(h,i%W,(i/W2)|0,((i/W)|0)%W,true);if(roll('restore',pRestore)){held=h;heldAt=home}
  }
 }
 // Pick a spot with fresh rock, the way a player walks to a better wall.
 const ahead=(x,y,z,d)=>{let s=0,m=0;for(let f=1;f<=16;f+=3)for(let l=-3;l<=3;l+=3)for(let b=-2;b<=2;b+=2){const i=at(x+DX[d]*f+DZ[d]*l,y+b,z+DZ[d]*f+DX[d]*l);m++;if(i>=0&&t[i])s++}return s/m}
 function move(){
  let best=-9
  for(let k=0;k<(link?40:10);k++){
   const x=5+Math.floor(rand()*(W-10)),z=5+Math.floor(rand()*(W-10)),y=5+Math.floor(rand()*(H-10)),d=Math.floor(rand()*4)
   let s=ahead(x,y,z,d)
   if(link){const far=Math.hypot(x-link.x,y-link.y,z-link.z);if(far>E('link').v[2]-3)s-=2;else s+=far/60}
   if(s>best){best=s;px=x;py=y;pz=z;dir=d}
   if(best>.97&&!link)break
  }
 }
 function refill(){t.set(world);solidLeft=SIZE;todo.length=holes.length=bombs.length=0;link=null;links=[];dig=null;move()}
 function target(){
  if(todo.length){
   let best=-1,bd=1e9
   for(let k=todo.length-1;k>=0;k--){
    const o=todo[k]
    if(t[o.i]!==o.code||o.end<n){if(t[o.i]===o.code&&o.code>=NODE)t[o.i]=0;todo.splice(k,1);if(best>k)best--;else if(best===k)best=-1;continue}
    const x=o.i%W,z=((o.i/W)|0)%W,y=(o.i/W2)|0,d=o.kind==='now'?-1:(x-px)**2+(y-py)**2+(z-pz)**2
    if(d<bd){bd=d;best=k}
   }
   if(best>=0){const o=todo[best];todo.splice(best,1);found=true;return o.i}
  }
  if(vein>=0){
   const c=veinCode,from=vein;vein=-1
   if(rand()<rule.follow)for(const s of [1,-1,W,-W,W2,-W2]){const i=from+s;if(i>=0&&i<SIZE&&t[i]===c&&Math.abs(i%W-from%W)<2){found=t[i]!==world[i];return i}}
  }
  if(rule.aim>0&&rand()<rule.aim){
   let best=-1,high=1
   for(let q=0;q<60;q++){const x=px+Math.floor(rand()*9)-4,y=py+Math.floor(rand()*7)-3,z=pz+Math.floor(rand()*9)-4,i=at(x,y,z);if(i>=0&&t[i]&&t[i]<GEM&&tier[t[i]-1]>high&&open(x,y,z)){high=tier[t[i]-1];best=i}}
   if(best>=0){found=t[best]!==world[best];return best}
  }
  if(n%8===0&&ahead(px,py,pz,dir)<.7)move()
  for(let tries=0;tries<40;tries++){
   for(let f=1;f<=5;f++)for(const b of [1,0]){const i=at(px+DX[dir]*f,py+b,pz+DZ[dir]*f);if(i>=0&&t[i]&&t[i]<GEM){px+=DX[dir]*(f-1);pz+=DZ[dir]*(f-1);return i}}
   move()
  }
  return -1
 }
 let vein=-1,veinCode=0,hitType=-1,hitPrice=0,synth=-1,attunedBy=1
 const upGain=types.reduce((s,x,i)=>s+x.share*Math.max(0,upValue[i]-price[i]),0)
 // A pit refills when 40% is gone, so on average you walk into one that others have already dug into.
 for(let need=Math.round(SIZE*(job.dug||0));need>0;){
  const x=Math.floor(rand()*W),y=Math.floor(rand()*H),z=Math.floor(rand()*W)
  for(const [a,b,c] of ball(4)){const i=at(x+a,y+b,z+c);if(i>=0&&t[i]){t[i]=0;solidLeft--;need--}}
 }
 move()
 const plain=byHand(types,rule);let found=false
 const bars=[],handTier=[0,0,0,0];let charge=0,barHits=0
 for(n=1;n<=hits;n++){
  if(solidLeft<SIZE*.6)refill()
  // Test mode: every hit lands in untouched rock, the way the wiki counts blast sizes.
  if(job.fresh){t.set(world);solidLeft=SIZE;for(const o of todo)t[o.i]=o.code;px=pz=W>>1;py=H>>1}
  for(let k=0;k<later.length;k++)if(later[k].at<=n){const o=later.splice(k--,1)[0];o.go()}
  for(let k=holes.length-1;k>=0;k--){
   const h=holes[k];h.ex.far=reach
   for(let q=0;q<6&&h.left>0;q++){const s=near(h.x,h.y,h.z,6,open);if(!s){h.dry=(h.dry||0)+1;if(h.dry>40)h.left=0;continue}smash(s[3],h.ex);h.left--}
   if(h.left<=0){if(credit)if(!luck)S.rec+=pRec*credit*h.ex.n;else if(rand()<pRec)S.rec+=credit*h.ex.n;holes.splice(k,1)}
  }
  if(bombs.length&&bombs[0].end<n)bombs.shift()
  found=false;let i=target();if(i<0){refill();i=target()}if(i<0)break
  const c=t[i],x=i%W,z=((i/W)|0)%W,y=(i/W2)|0,topBefore=S.top,recBefore=S.rec
  t[i]=0;solidLeft--
  if(todo.length||Math.abs(x-px)+Math.abs(z-pz)>6){if(Math.abs(x-px)+Math.abs(z-pz)>1){px=Math.max(2,Math.min(W-3,x-DX[dir]));pz=Math.max(2,Math.min(W-3,z-DZ[dir]));py=Math.max(3,Math.min(H-4,y))}}
  if(c>=GEM){// placed blocks: no drop, no XP, no procs
   if(c<NODE)S.gems+=tierMean[c-GEM]
   else if(c===NODE||c===NODE2){
    if(c===NODE2)bare='analyzer'
    const w=hap('analyzer','wide')?2:1;let s=0,top=-1
    for(let a=-w;a<=w;a++)for(let b=-w;b<=w;b++)for(let d=-w;d<=w;d++){const j=at(x+a,y+b,z+d);if(ordinary(j)){const k=t[j]-1;s+=mid[k];if(!special[k]&&(top<0||price[k]>price[top]))top=k}}
    s*=val('analyzer',2)/100;S.gems+=s;S.flat+=s;if(mut('analyzer','copy')&&top>=0){S.gems+=price[top];S.kept++}
    bare=null
   }
   else if(c===POINT){const go=(a,b,d)=>{const r=2+.5*bigger('pressure_point');explode('pressure_point',ex=>sphere(a,b,d,r,ex),hap('pressure_point','whole')?{rating:0}:{})};go(x,y,z);copies('pressure_point',x,y,z,2,go)}
   else if(c===FLASH){
    const go=(a,b,d)=>{const r=radius('reflex',3);explode('reflex',ex=>sphere(a,b,d,r,ex))};go(x,y,z);copies('reflex',x,y,z,3,go)
    if(hap('reflex','renew')&&react()){const s=wall(x,y,z);if(s)put(s[3],FLASH,'now')}
   }
   else if(c===EGG||c===EGG2||c===EGG3){
    if(c!==EGG)bare='geode'
    const go=(a,b,d)=>{const r=radius('geode',4),p=val('geode',2)/100,k=lucky('geode'),q=k?1-(1-p)**k:p,three=hap('geode','triple');explode('geode',ex=>sphere(a,b,d,r,ex),{noxp:true,mult:three?3:luck?(rand()<q?2:1):1+q})}
    go(x,y,z);bare=null;if(c!==EGG2&&pCas&&roll('cas:geode',pCas))for(let k=hap('cascade','twice')?4:2;k>0;k--){const s=near(x,y,z,8);if(s)put(s[3],EGG2,'geode',1000)}
   }
  }else{
   const k=c-1,now=days?days[turn[k]=(turn[k]+1)%DRAWS]:today,p=now.row[k];hitType=k;hitPrice=p;if(tier[k]>1&&!found){vein=i;veinCode=c}synth=-1;handTier[tier[k]]++
   if(!found)S.drift+=p-plain
   S.xp++;charge++;S.bar++;barHits++
   const won=new Set(),mult=1+job.base+(surge>0?val('surge',3)-1:0),high=new Set()
   for(const [id,chance] of order){
    if(id==='alchemy'&&tier[k]===0)continue
    if(busy[id]>n)continue
    if(id==='hot_streak'&&streak>0||id==='combo_breaker'&&combo>0||id==='dig_site'&&dig||id==='treasure_trail'&&todo.some(o=>o.kind==='trail'))continue
    // Bursting: some rolls use the chance and the effect of 10 levels higher.
    const more=ench[id].high?mut('overclock','burst'):0,boost=id==='surge'?1+job.base:mult,up=more?more*Math.min(1,ench[id].highP*boost):0,p=(1-more)*Math.min(1,chance*boost)+up
    if(roll(id,p)){won.add(id);if(up&&roll('burst:'+id,up/p))high.add(id)}
   }
   if(surge>0){if(surgeExtra>0&&tier[k]===3){const m=Math.min(surgeExtra,mut('surge','ultra'));surge+=m;surgeExtra-=m}surge--}
   S.procs+=won.size
   for(const id of won)byProc[id]=(byProc[id]||0)+1
   const twice=id=>won.has(id)?again(id):0,using=(id,go)=>{higher=high.has(id)?id:null;try{return go()}finally{higher=null}}
   others=won.size>1
   // Who takes the block. The first one wins, everyone else gets nothing.
   let free=true
   if(won.has('high_roller')&&!special[k]){
    free=false;const m=1+twice('high_roller')
    if(!luck){S.gems+=m*p*potShare;S.flat+=m*p*potShare}
    else for(let q=0;q<m;q++){pot+=p;potN++;if(rand()<spill){pot=0;potN=0}else if(potN>=cash.n){S.gems+=pot*(1+potBonus*Math.min(potN,100)+potDeep*Math.max(0,potN-100))*(hap('high_roller','twice')?2:1);pot=0;potN=0}}
   }
   if(free&&won.has('reforge')&&now.up[k]){
    // Numeration can add steps up the ladder, Climbing adds one more. At the top it stays where it is.
    free=false;const m=1+twice('reforge'),climb=(v,s)=>{for(;s>0;s--)v=next(v)||v;return v},steps=count('reforge',1)
    S.gems+=climb(now.up[k],steps-1+(hap('reforge','step')?1:0))+(m-1)*climb(now.up[k],steps-1);S.kept+=m
    // A random stack of the backpack: about an average block of this mine.
    if(hap('reforge','pack'))S.gems+=upGain
   }
   if(free&&won.has('speculator')){
    free=false
    // Best of k rolls between the lowest and the highest multiplier. A lowest above the highest is always paid.
    const sell=k=>{const a=val('speculator',2),b=Math.max(a,val('speculator',3));if(!luck)return a+(b-a)*k/(k+1);let v=0;for(;k>0;k--)v=Math.max(v,a+rand()*(b-a));return v}
    using('speculator',()=>{const m=sell(lucky('speculator')||1);S.gems+=p*m;if(hap('speculator','stack'))S.gems+=rule.stackSize*p*(m-1)})
    const more=twice('speculator');if(more)S.gems+=more*p*without('speculator',()=>sell(1))
   }
   if(free&&has('opulence')&&!special[k]){
    if(roll('discard',val('opulence',3)/100*(1-now.rich[k])))free=false
    else if(roll('shower:'+k,Math.min(1,val('opulence',1)/100)*now.rich[k]))do{const m=rollMean(1,val('opulence',2),lucky('opulence')||1);S.gems+=p*m;S.kept+=m}while(hap('opulence','again'))
   }
   if(free&&has('refine')&&p===now.low){free=false;S.gems+=p*(1+val('refine',1)/100*(hap('refine','ten')?mut('refine','tenBy'):1))*(hap('refine','twice')?2:1)}
   if(free&&p===now.second&&mut('refine','second')){free=false;S.gems+=p*(1+mut('refine','second'))}
   const fresh=free
   for(const id of won){
    if(!E(id).shape)continue
    if(E(id).destructive&&id!=='byte'&&pHold&&!held&&names.some(m=>E(m).converts)&&!E(id).converts&&roll('hold',pHold)){held=id;heldAt=[x,y,z];continue}
    using(id,()=>cast(id,x,y,z))
    if(E(id).repeatShape)for(let q=again(id,'rep:');q>0;q--)without(id,()=>cast(id,x,y,z,true))
   }
   if(free&&synth>=0&&now.row[synth]>p&&roll('up',val('synthesize',1)/100)){free=false;S.gems+=now.row[synth];S.kept++}
   if(free){const m=1-absorb;S.gems+=p*m;S.kept+=m;if(absorb)S.xp+=absorb*(absorbXp-1);if(twiceXp)S.xp+=twiceXp}
   if(!special[k]){
    let bonus=0
    if(fresh&&won.has('fortune')){let m=using('fortune',()=>fortune(lucky('fortune')));m+=twice('fortune')*without('fortune',fortune);if(luck)m*=2*rand();S.gems+=p*m;S.kept+=m;bonus=m}
    if(free&&copyHand){const m=copyHand*(1+bonus);S.gems+=p*m;S.kept+=m}
    if(attuned===k&&attunedLeft>0){const m=val('affinity',2)*attunedBy-1;S.gems+=p*m;S.kept+=m;if(!hap('affinity','save'))attunedLeft--}
    if(won.has('affinity'))using('affinity',()=>{attuned=k;attunedLeft=count('affinity',val('affinity',3));attunedBy=hap('affinity','twice')?2:1})
    if(dig&&dig.end>=n&&!won.has('dig_site')){if(roll('claim',rule.digClaim)){
     const roll3=lucky('dig_site'),m=Math.min(dig.left,rollMean(1,3,roll3||1)*(hap('dig_site','twice')?2:1)*(mut('dig_site','rare')&&tier[k]>=2?2:1));S.gems+=p*m;S.kept+=m;dig.left-=m
     if(dig.left<=0&&hap('dig_site','chain'))dig={left:val('dig_site',2),end:n+100}
    }}
   }
   if(dig&&(dig.end<n||dig.left<=0))dig=null
   if(won.has('prospector')){
    const own=1+(hap('prospector','again')?1:0)+(hap('prospector','again2')?1:0),stack=own*mut('prospector','stack')*((1+mut('prospector','stackTo'))/2-1)
    let q=own,m=(lucky('prospector')?pro.best:pro.mean)+(own-1)*pro.mean;const more=twice('prospector');m+=more*pro.mean;q+=more
    if(stack){S.gems+=stack*pro.mean;S.kept+=stack}
    if(luck){m=0;for(let a=0;a<q;a++){let r=rand(),b=0;while(b<pro.w.length-1&&(r-=pro.w[b])>=0)b++;m+=pro.pool[b]}}S.gems+=m;S.kept+=q}
   if(won.has('top_up'))S.top+=(val('top_up',2)-1)+twice('top_up')
   if(won.has('treasure_hunter'))S.map+=Math.floor(using('treasure_hunter',()=>val('treasure_hunter',2))+1e-9)*((hap('treasure_hunter','times')?mut('treasure_hunter','timesBy'):1)+twice('treasure_hunter'))
   if(has('collector')){
    const tick=j=>{if(setMask&1<<j)return;setMask|=1<<j;if(j===k&&mut('collector','copy')&&!special[k]){S.gems+=p;S.kept++}}
    tick(k);if(hap('collector','wild')){const j=types.map((_,i)=>i).filter(i=>!(setMask&1<<i)).sort((a,b)=>types[a].share-types[b].share)[0];if(j!=null)tick(j)}
    if(setMask===full){const pay=setPrice*val('collector',1)*(hap('collector','twice')?2:1);S.gems+=pay;S.flat+=pay;setMask=0}
   }
   if(byte>0&&!won.has('byte')){
    if(byteExtra>0){const m=Math.min(byteExtra,won.size);byte+=m;byteExtra-=m}
    byte--;if(byte>0){const go=(a,b,d)=>{const s=2+bigger('byte')+(byteBig&&bare!=='byte'?1:0);explode('byte',ex=>cube(a,b,d,s,ex))};go(x,y,z);copies('byte',x,y,z,2,go)}}
   if(streak>0&&!won.has('hot_streak')){
    // Streaky's bonus does not fade, and Smoldering makes the first repeat certain.
    const go=streakN===1&&mut('hot_streak','sure')||roll('streak',Math.min(1,streak+mut('hot_streak','streak')))
    if(go){
     streakN++;const burst=streakN>=3&&hap('hot_streak','burst'),r=3+streakBig+boomed(won.size>0)+(burst?mut('hot_streak','burstBy'):0)
     explode('hot_streak',ex=>sphere(x,y,z,r,ex));copies('hot_streak',x,y,z,3,(a,b,d)=>{const r=3+.5*bigger('hot_streak');explode('hot_streak',ex=>sphere(a,b,d,r,ex))});streak=burst?0:streak*rule.streakDecay
    }else streak=0}
   if(combo>0&&!won.has('combo_breaker')){
    // You step to a block of another type for every swing of the combo.
    comboFull++;let r=2.5+comboBig+comboUp*comboFull*mut('combo_breaker','climbBy')
    if(comboUp&&r>=mut('combo_breaker','climbTo')){r=mut('combo_breaker','climbTo');combo=1}
    if(combo===1&&hap('combo_breaker','last'))r+=mut('combo_breaker','lastBy')
    explode('combo_breaker',ex=>sphere(x,y,z,r,ex),mut('combo_breaker','rating')?{rating:mut('combo_breaker','rating')}:{});combo--
   }
  }
  charge+=S.top-topBefore+S.rec-recBefore
  if(job.bar&&charge>=job.bar){bars.push(barHits);charge=0;barHits=0}
  if(job.batch&&n%job.batch===0){batches.push(S);S=bank()}
 }
 if(job.batch){const T=bank();for(const b of batches)for(const k in T)if(typeof T[k]==='number')T[k]+=b[k];else b[k].forEach((v,j)=>T[k][j]+=v);S=T}
 return {S,batches,byProc,bars,handTier,hits:n-1}
}
// Sum blast drops with a crumble table. `drift` takes out how lucky the plain blocks of this run were. Returns [gems, blocks kept, XP in hand-mined blocks].
function settle(S,g=guess){
 let gems=S.gems-S.drift,kept=S.kept,xp=S.xp
 for(let r=0;r<=10;r++)for(let k=0;k<4;k++){
  const j=r*4+k;if(!S.bn[j]&&!S.bk[j])continue
  const s=survival(r,k,g)
  gems+=S.bv[j]*s;kept+=S.bk[j]*s;xp+=S.bn[j]*(r===10?.3:.03+.27*s)
 }
 return [gems,kept,xp]
}
return {guess,seen,byHand,run,draws,settle,survival,finds,potValue,potBest,copiesMean,rollMean,ball,pit,SIZE}
}
if(typeof module!=='undefined')module.exports=boundSim
