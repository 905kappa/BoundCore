// Next Move: works out what to do with your shards and gems. Self-contained like sim.js and plan.js, so it can run in the background worker.
// Shards only buy enchant levels and gems never do, so the two lists do not compete and are worked out apart.
// Everything is compared per hour of mining, because Turbo and faster pickaxes give more hits, not more per hit.
function boundAdvise(sim,P,G){
const e=G.enchants
const TENS=[10,20,30,40,50,60,70,80,90,100]
// Income per hour from what a build does per hit. `set.sell` is the bonus of your store rank: the same for block sales and rank XP. `each` is the rank XP of one hand-mined block. `turbo` is {bar, seconds} of the Turbo upgrade.
function rates(v,set,gear,turbo,xpShare=1,g=sim.guess){
 const bonus=1+gear.twice,fill=1+(v.turbo+(v.recycle||0)*(turbo.bar/set.bar-1))/100
 const hits=turbo.bar/(fill*(1+gear.turbo)*bonus),time=hits*P.swing(gear.speed,g),seconds=turbo.seconds/(v.drain||1),fast=seconds*g.turboRate,perHour=3600*bonus*(hits+fast)/(time+seconds)
 const each=G.handXp*(1+gear.xp)*xpShare*(1+(set.sell||0))
 return {hits:perHour,charging:hits/(hits+fast),each,gems:perHour*P.average(set.mine)*(1+v.gemsHit/100)*(1+(set.sell||0)),shards:perHour*g.shardRate*(G.shardFind[0]+G.shardFind[1])/2*(1+v.shardsHit/100)*(1+gear.shards),xp:perHour*each*(1+v.xpHit/1000+(v.tune||0)*fast/(hits+fast))}
}
// One number per goal, as a logarithm, so that a difference of .05 is about 5% more income.
// All-round takes gems, shards and XP as equally important: 3% more of one counts like 1% more of all three.
const worth=(r,goal)=>goal==='all'?(Math.log(r.gems)+Math.log(r.shards)+Math.log(r.xp))/3:Math.log(Math.max(1e-9,r[goal]))
const percent=d=>100*(Math.exp(d)-1)
const same=(a,b)=>a.length===b.length&&a.every(id=>b.includes(id))

// Best builds by the fast estimate, for any way of rating them.
// `each` also keeps the best few with every single enchant, for one that only pays off in company.
function beam(rate,pool,must,cap,width,keep,set,each=0){
 const seen=new Set(),all=[],put=(ids,r)=>{if(P.works(ids))all.push({ids,r})}
 let front=[{ids:must,r:rate(must)}];put(must,front[0].r)
 for(let n=must.length;n<G.sockets&&front.length;n++){
  const next=[]
  for(const {ids} of front){
   const room=cap-P.weigh(ids,set)
   for(const id of pool){
    if(P.weigh([id],set)>room||ids.includes(id))continue
    const add=[...ids,id].sort(),key=add.join();if(seen.has(key))continue;seen.add(key)
    const o={ids:add,r:rate(add)};put(add,o.r);next.push(o)
   }
  }
  next.sort((a,b)=>b.r-a.r)
  const left=new Map(pool.map(id=>[id,each]))
  front=next.filter((o,i)=>{let take=i<width;for(const id of o.ids){const k=left.get(id);if(k>0){left.set(id,k-1);take=true}}return take})
 }
 return all.sort((a,b)=>b.r-a.r).slice(0,keep)
}
// Simulated runs outlive one question, because the page asks in several parts. New prices or another mine clear them.
let runs=new Map(),runsFor=''
function advise(q,say=()=>{}){
 // What the Mining log says you really earn, as a share of the numbers here. It moves times and paybacks, not which build is better.
 const real=q.real||{gems:1,shards:1,xp:1},plain=rates
 return adviseWith(q,say,(...a)=>{const r=plain(...a);return {...r,gems:r.gems*real.gems,shards:r.shards*real.shards,xp:r.xp*real.xp}})
}
function adviseWith(q,say,rates){
 const about=JSON.stringify([q.set.mine,q.set.sell,q.set.market,q.set.bar,q.set.mut]);if(about!==runsFor||runs.size>60000){runs=new Map();runsFor=about}
 const {goal,set}=q,must=q.pins,heavy=ids=>P.weigh(ids,set),slots=id=>q.slots?.[id]||0,base=P.context(set),ctx=lv=>({...base,set:{...set,lv}}),memo=runs
 let {turbo}=q
 const owned=lv=>q.pool.filter(id=>lv[id]>0)
 const price=(id,from,to)=>{const list=G.priceAt[slots(id)][e[id].tier-1];let s=0;for(let l=from+1;l<=to;l++)s+=list[l];return s}
 // Simulated results, kept per pit so that a closer look builds on the first one. A quick look is about 1% off, a close one 0.3%, a full one 0.15%.
 const LOOK={quick:[3,4000],close:[3,20000],full:[6,20000]}
 function played(lv,ids,cobalt=false,look='close',g=null){
  // Crumbling is applied to finished runs, so changing it needs no new ones.
  const [pits,hits]=LOOK[look],soft=g&&Object.keys(g).every(k=>['crumble','turboRate','shardRate','walk'].includes(k)),there={...P.under(set,g),cobalt,lv},v={},id0=ids.map(id=>id+lv[id]).join()+cobalt+hits+(g&&!soft?JSON.stringify(g):'')
  for(let k=1;k<=pits;k++){
   const key=id0+'|'+k
   if(!memo.has(key)){const r=sim.run(P.job(there,ids,{hits,seed:k*37,world:k,dug:[.33,.07,.2][k%3],guess:g||undefined}));memo.set(key,[r.S,r.hits])}
   const [S,n]=memo.get(key),m=P.measure(S,n,there,ids,{...sim.guess,...g})
   for(const x in m)v[x]=(v[x]||0)+m[x]/pits
  }
  return v
 }
 const judge=(v,gear,g)=>worth(rates(v,P.under(set,g),gear,turbo,q.xpShare,{...sim.guess,...g}),goal)
 const guessed=(lv,gear,cobalt)=>{const c=ctx(lv);c.set={...c.set,cobalt};return ids=>judge(P.estimate(ids,c),gear)}

 // ── The best pickaxe and build you can use right now, for every pickaxe you own or could buy ──
 const kits=new Map(Object.entries(q.kits||{}))
 function bestFor(lv,pick){
  // Pickaxes with the same limit share their candidates. Only their bonuses differ.
  const group=pick.cap+'|'+pick.cobalt
  if(!kits.has(group)){
   const keep=heavy(must)<=pick.cap?must:[],pool=owned(lv),rate=guessed(lv,pick.gear,pick.cobalt),score=(ids,look)=>judge(played(lv,ids,pick.cobalt,look),pick.gear)
   const list=beam(rate,pool,keep,pick.cap,48,400,set,6).map(o=>o.ids),short=list.slice(0,10)
   for(const ids of list){if(short.length>=24)break;if(short.every(b=>b.filter(id=>ids.includes(id)).length<=Math.max(b.length,ids.length)-2))short.push(ids)}
   if(q.build.length&&heavy(q.build)<=pick.cap&&!short.some(b=>same(b,q.build)))short.push(q.build)
   const seen=short.slice(),rank=(rows,look)=>rows.map(ids=>({ids,s:score(ids,look)})).sort((a,b)=>b.s-a.s)
   let top=rank(rank(short,'quick').slice(0,4).map(o=>o.ids),'close')
   // Single swaps on the winner until none helps, in case the estimate missed something.
   for(let round=0;round<3;round++){
    const lead=top[0],swaps=[]
    for(let i=-1;i<lead.ids.length;i++){
     if(i>=0&&keep.includes(lead.ids[i]))continue
     const rest=lead.ids.filter((_,j)=>j!==i);if(rest.length>=G.sockets)continue
     for(const id of pool)if(!lead.ids.includes(id)&&heavy([...rest,id])<=pick.cap){const ids=[...rest,id].sort();if(P.works(ids)&&!seen.some(b=>same(b,ids)))swaps.push({ids,r:rate(ids)})}
    }
    const next=swaps.sort((a,b)=>b.r-a.r).slice(0,12).map(o=>o.ids);seen.push(...next)
    top=[...top,...rank(rank(next,'quick').slice(0,2).map(o=>o.ids),'close')].sort((a,b)=>b.s-a.s)
    if(top[0].ids===lead.ids)break
   }
   kits.set(group,top.slice(0,3).map(o=>o.ids))
  }
  return kits.get(group).map(ids=>({ids,s:judge(played(lv,ids,pick.cobalt,'full'),pick.gear)})).sort((a,b)=>b.s-a.s)[0]
 }
 // The page works out the pickaxes side by side, one call each.
 if(q.only){const p=q.picks.find(p=>p.id===q.only);bestFor(q.lv,p);return {group:p.cap+'|'+p.cobalt,kit:kits.get(p.cap+'|'+p.cobalt)}}
 say('Finding your best pickaxe today',.05)
 const picks=q.picks.map((p,i)=>{say('Finding your best pickaxe today',.05+.3*i/q.picks.length);return {...p,...bestFor(q.lv,p)}})
 const now=picks.find(p=>p.id===q.pick),mine=picks.filter(p=>p.owned).sort((a,b)=>b.s-a.s)[0]
 // Changing pickaxe means a trip, so it has to be worth more than the noise.
 const use=mine.s-now.s>.02?mine:now
 const {gear,cap,cobalt}=use

 // ── Gems: try every order of buying over the next hours of mining ──
 // For the Gems goal a purchase has to earn back its price. For the others gems are there to be spent.
 const net=goal==='gems',spans=net?[50,25,100]:[20,8,50]
 const table=new Map(),look=(id,t)=>{const k=id+t;if(!table.has(k)){const p=picks.find(p=>p.id===id),r=rates(played(q.lv,p.ids,p.cobalt,'full'),set,p.gear,q.tiers[t],q.xpShare);table.set(k,{s:worth(r,goal),gems:r.gems})}return table.get(k)}
 const best=(have,t)=>{let b=null;for(const id of have){const r=look(id,t);if(!b||r.s>b.s)b={...r,id}}return b}
 const startHave=[use.id],early=rates(played(q.lv,use.ids,cobalt,'full'),set,gear,turbo,q.xpShare)
 // Gems you will need for the next prestige and cannot earn before its XP bar is full are kept back.
 const reserve=q.prestige?Math.max(0,Math.round(q.prestige.cost-early.gems*q.prestige.xpLeft/early.xp)):0,spend=Math.max(0,q.gems-reserve)
 // A pickaxe that costs more and does no better than another is never a step on the way.
 const sale=picks.filter(p=>!p.owned&&p.buy&&!picks.some(o=>o!==p&&!o.owned&&o.buy&&o.cost<=p.cost&&(o.s>p.s||o.s===p.s&&o.id<p.id)))
 function order(hours){
  let top={value:0,path:[]},count=0;const at0=best(startHave,q.tier),pay=c=>net?c.gems:c.s
  const go=(have,t,gems,clock,value,path)=>{
   const cur=best(have,t),end=value+(pay(cur)-pay(at0))*(hours-clock)
   if(end>top.value+1e-9)top={value:end,path}
   if(path.length>=9||++count>150000)return
   const opts=[]
   if(t+1<q.tiers.length)opts.push({kind:'turbo',id:t+1,cost:q.tiers[t+1].cost})
   for(const p of sale)if(!have.includes(p.id))opts.push({kind:'pick',id:p.id,cost:p.cost})
   for(const o of opts){
    const wait=Math.max(0,(o.cost-gems)/cur.gems);if(clock+wait>=hours)continue
    const has=o.kind==='pick'?[...have,o.id]:have,nt=o.kind==='turbo'?t+1:t,after=best(has,nt)
    if(o.kind==='pick'&&after.s<=cur.s+.004)continue
    go(has,nt,gems+wait*cur.gems-o.cost,clock+wait,value+(pay(cur)-pay(at0))*wait-(net?o.cost:0),[...path,{...o,wait,clock:clock+wait,percent:percent(after.s-cur.s),income:after.gems-cur.gems}])
   }
  }
  go(startHave,q.tier,spend,0,0,[]);return top.path
 }
 const differs=p=>p.length!==0!==(gems.length!==0)||p.length&&(p[0].kind!==gems[0].kind||p[0].id!==gems[0].id)
 const gems=order(spans[0]),whole=q.branch==null,other=(whole?spans.slice(1):[]).map((h,i)=>({hours:h,longer:i>0,first:order(h)})).filter(o=>differs(o.first)).map(o=>({...o,first:o.first[0]||null}))
 // How many blocks you break in Turbo is a guess. See whether another speed changes the first purchase.
 const speeds=[],usual=sim.guess.turboRate
 for(const turboRate of whole?[15,20]:[]){sim.guess.turboRate=turboRate;table.clear();const p=order(spans[0]);if(differs(p))speeds.push({rate:turboRate,first:p[0]||null})}
 sim.guess.turboRate=usual
 // Levels are for good, and Turbo changes which enchants are worth raising. So the shards are planned with the Turbo upgrades
 // you will have within two hours of mining. Your income counts only the ones you can pay right now.
 const SOON=2;let held=q.tier,soon=q.tier
 for(const o of gems)if(o.kind==='turbo'&&o.clock<=SOON){soon=o.id;if(!o.clock)held=o.id}
 if(soon!==q.tier){turbo=q.tiers[soon];for(const p of picks)p.s=judge(played(q.lv,p.ids,p.cobalt,'full'),p.gear)}

 // ── Shards ──
 const elites=new Map(),PER=20
 const lvAt=(lv,id,l)=>({...lv,[id]:l})
 function prepare(lv){
  for(const id of q.pool){
   if(lv[id]>=100)continue
   const next=TENS.find(t=>t>lv[id]),found=[],keep=[...new Set([...must,id])].sort()
   if(heavy(keep)>cap||keep.length>G.sockets)continue
   for(const l of new Set([next,Math.max(next,50),100])){
    const up=lvAt(lv,id,l)
    found.push(...beam(guessed(up,gear,cobalt),owned(up),keep,cap,10,PER,set).map(o=>o.ids))
   }
   elites.set(id,found)
  }
 }
 // Every way to spend: one enchant raised to any tenth level, with the best build around it.
 function moves(lv,lead){
  const r0=guessed(lv,gear,cobalt),list=beam(r0,owned(lv),must,cap,24,80,set).map(o=>o.ids);if(!list.some(ids=>same(ids,lead)))list.push(lead)
  // Measured against the build in use, corrected so that a build the estimate likes too much gains nothing from it.
  const from=Math.max(...list.map(r0)),out=[]
  for(const [id,own] of elites){
   if(lv[id]>=100)continue
   const near=[...own,...list.filter(ids=>ids.includes(id))].filter(ids=>ids.every(x=>x===id||lv[x]>0));if(!near.length)continue
   for(const to of TENS){
    if(to<=lv[id])continue
    const r=guessed(lvAt(lv,id,to),gear,cobalt);let top=-1e9,ids=null
    for(const b of near){const s=r(b);if(s>top){top=s;ids=b}}
    const est=Math.max(top-from,lead.includes(id)?r(lead)-r0(lead):0)
    if(est>.0015)out.push({id,from:lv[id],to,ids,est,cost:price(id,lv[id],to)})
   }
  }
  return out
 }
 // Gain per shard, over the next 250,000 shards you find. A purchase you have to save for only pays for the part that is left after it.
 const AHEAD=250000
 let purse=q.shards
 const rated=(gain,cost)=>gain/cost*Math.max(.02,1-Math.max(0,cost-purse)/AHEAD),per=o=>rated(o.gain,o.cost)
 const bestPer=(rows,key)=>{const by=new Map();for(const o of rows){const b=by.get(o.id);if(!b||rated(o[key],o.cost)>rated(b[key],b.cost))by.set(o.id,o)}return [...by.values()].sort((a,b)=>rated(b[key],b.cost)-rated(a[key],a.cost))}
 const scored=(lv,ids,look,g)=>judge(played(lv,ids,cobalt,look,g),gear,g)
 // What more levels add to one build. The simulation is a little noisy and the estimate a little off, so each counts by how sure it is.
 function levelGain(lv,up,ids){
  const seen=scored(up,ids)-scored(lv,ids),est=guessed(up,gear,cobalt)(ids)-guessed(lv,gear,cobalt)(ids)
  const a=1/.003**2,b=1/(.0015+.3*Math.abs(est))**2
  return (seen*a+est*b)/(a+b)
 }
 // The simulation has the last word on the leading candidates. The build may stay as it is, so that is tried too.
 function tried(lv,lead,s0,rows){
  let better=null
  const list=rows.map(o=>{
   const up=lvAt(lv,o.id,o.to),stay=lead.includes(o.id)?levelGain(lv,up,lead):-1
   let swap=-1
   if(!same(o.ids,lead)){
    // Part of the gain may come from the other build alone. That part costs nothing, so it must not be credited to the upgrade.
    const bare=lv[o.id]>0?o.ids:null,without=o.ids.filter(x=>x!==o.id)
    for(const ids of [bare,!must.includes(o.id)&&P.works(without)?without:null])if(ids){const s=scored(lv,ids);if(s>s0+.004&&(!better||s>better.s))better={ids,s}}
    swap=bare?scored(lv,bare)-s0+levelGain(lv,up,bare):scored(up,o.ids)-s0
   }
   return swap>stay+.003?{...o,gain:swap}:{...o,ids:lead,gain:stay}
  }).filter(o=>o.gain>.002).sort((a,b)=>per(b)-per(a))
  if(better){better.s=scored(lv,better.ids,'full');if(better.s>s0+.002)return {better}}
  return {list}
 }
 say('Comparing every enchant upgrade',.4)
 prepare(q.lv)
 // The estimate is too hard on some enchants and too kind to others. One big raise of each leading enchant, simulated, gives a correction.
 const fix=new Map()
 for(const o of bestPer(moves(q.lv,use.ids),'est').slice(0,14)){
  const up=lvAt(q.lv,o.id,Math.max(50,Math.min(100,TENS.find(t=>t>q.lv[o.id])+20))),r=guessed(up,gear,cobalt),low=guessed(q.lv,gear,cobalt)
  const ids=[...elites.get(o.id)].sort((a,b)=>r(b)-r(a))[0],est=r(ids)-low(ids);if(est<.01)continue
  fix.set(o.id,Math.min(3,Math.max(.4,(scored(up,ids)-scored(q.lv,ids))/est)))
 }
 const fixed=rows=>rows.map(o=>({...o,est:o.est*(fix.get(o.id)||1)}))
 // Spends the shards step by step, best gain per shard first. `start` is a purchase to begin with.
 function spree(start){
 const steps=[];let lv={...q.lv},left=q.shards,lead=use.ids,s=use.s,save=null,first=null,prior=null
 purse=left
 if(start){
  steps.push({...start,percent:percent(start.gain),build:start.ids});lv=lvAt(lv,start.id,start.to);left-=start.cost;purse=left;lead=start.ids;s=scored(lv,lead,'full')
 }
 let trades=0
 for(let n=0,look=0;n<14&&look<22&&new Set(steps.map(o=>o.id)).size<5;look++){
  say('Checking upgrades in the simulated mine',.4+.03*n)
  const all=fixed(moves(lv,lead));if(!all.length)break
  const short=bestPer(all,'est'),near=short.filter(o=>rated(o.est,o.cost)>.45*rated(short[0].est,short[0].cost)).slice(0,6),cheap=bestPer(all.filter(o=>o.cost<=left),'est').slice(0,4)
  // Also the next tens of the leaders, because the best stopping point can differ from the estimate's.
  const more=near.slice(0,3).flatMap(o=>all.filter(x=>x.id===o.id&&x.to!==o.to&&Math.abs(x.to-o.to)<=10))
  const {list:rows,better}=tried(lv,lead,s,[...new Set([...near,...cheap,...more])])
  if(better){lead=better.ids;s=better.s;if(!steps.length)Object.assign(use,better);else steps.at(-1).build=lead;continue}
  if(!rows.length)break
  const goalMove=rows[0];let take=goalMove
  if(take.cost>left){
   // Buying something small first pays off only if it earns more while you save than the delay costs.
   take=rows.find(o=>o.cost<=left&&(o.id===goalMove.id||o.gain/o.cost>goalMove.gain/(o.cost+goalMove.cost-left)))
  }
  if(!first)first={lv:{...lv},lead,rows,take:take||goalMove}
  if(!take){
   save=goalMove
   // One bigger purchase can beat a smaller one bought before it. Give each back in turn and see.
   let trade=null
   if(trades++<2)for(const id of new Set(steps.map(o=>o.id))){
    const cost=price(id,q.lv[id],lv[id]);if(id===save.id||left+cost<save.cost)continue
    const other=lvAt(lvAt(lv,id,q.lv[id]),save.id,save.to)
    for(const ids of [save.ids,lead]){if(ids.some(x=>!(other[x]>0)))continue;const v=scored(other,ids,'full');if(v>s+.004&&(!trade||v>trade.s))trade={id,cost,lv:other,s:v,ids}}
   }
   if(!trade)break
   if(!prior)prior={steps:steps.slice(),lv,lead,s}
   for(let i=steps.length-1;i>=0;i--)if(steps[i].id===trade.id)steps.splice(i,1)
   steps.push({...save,percent:percent(save.gain),build:trade.ids})
   lv=trade.lv;left+=trade.cost-save.cost;purse=left;lead=trade.ids;s=trade.s;save=null;n++;continue
  }
  steps.push({...take,percent:percent(take.gain),build:take.ids})
  lv=lvAt(lv,take.id,take.to);left-=take.cost;purse=left;lead=take.ids;s=scored(lv,lead,'full');n++
 }
 return {steps,lv,left,lead,s,save,first,prior}
 }
 // Always taking the best next purchase can end in a worse place. So the runners-up get a turn as the first purchase too,
 // and so does putting most of it into one enchant, because some only pay off at high levels.
 function starts(){
  if(!q.shards)return []
  let all,rows
  for(let k=0;k<8;k++){
   purse=q.shards;all=fixed(moves(q.lv,use.ids)).filter(o=>o.cost<=q.shards)
   const t=tried(q.lv,use.ids,use.s,bestPer(all,'est').slice(0,5));if(t.better){Object.assign(use,t.better);continue}
   rows=t.list;break
  }
  if(!rows?.length)return []
  const out=bestPer(rows,'gain').filter(o=>per(o)>.6*per(rows[0])).slice(0,3),top=new Map()
  for(const o of all)if(o.cost>.4*q.shards&&(!top.has(o.id)||o.est>top.get(o.id).est))top.set(o.id,o)
  const big=[...top.values()].sort((a,b)=>b.est-a.est).slice(0,4).map(o=>({...o,gain:scored(lvAt(q.lv,o.id,o.to),o.ids,'full')-use.s})).sort((a,b)=>b.gain-a.gain).slice(0,2)
  return [...out,...big].filter((o,i,l)=>o.gain>.002&&l.findIndex(x=>x.id===o.id&&x.to===o.to)===i)
 }
 if(q.use)Object.assign(use,q.use)
 const branch=k=>k?starts().filter((_,i)=>i%2===k-1).map(spree):[spree()]
 if(q.branch!=null)return {plans:branch(q.branch),use:{ids:use.ids,s:use.s}}
 const plans=q.plans||[...branch(0),...branch(1),...branch(2)]
 let plan=plans[0],beaten=null
 {
  // Shards left over are worth a little less than the last purchase was.
  const last=plan.steps.at(-1),each=last?.7*last.gain/last.cost:0,total=o=>o.s+o.left*each,best=plans.slice().sort((a,b)=>total(b)-total(a))[0]
  if(best!==plan&&total(best)>total(plan)+.003){beaten=plan;plan=best}
 }
 // A traded purchase was judged as a plan too.
 if(!beaten&&plan.prior&&plan.steps[0]?.id!==plan.first?.take.id)beaten=plan.prior
 const {steps,left,lead,s,first}=plan;let {save}=plan
 const own=q.build.length&&heavy(q.build)<=now.cap?{ids:q.build,s:judge(played(q.lv,q.build,now.cobalt,'full'),now.gear)}:null
 const free={from:own,build:use.ids,pick:use.id,gain:own?percent(use.s-own.s):null}
 // Does the switch still pay when an unpublished value is at either end?
 if(own&&free.gain>1){
  const gap=(g,look='close')=>judge(played(q.lv,use.ids,cobalt,look,g),gear,g)-judge(played(q.lv,q.build,now.cobalt,look,g),now.gear,g),mid=gap(null)
  free.flips=P.doubts.filter(d=>[...use.ids,...q.build].some(id=>d.needs(e[id],set))&&d.ends.some(g=>use.s-own.s+gap(g)-mid<=0)).map(d=>d.label)
 }
 if(save)save={...save,percent:percent(save.gain),short:save.cost-left}
 // Everything here can be paid now, so levels of the same enchant are one purchase.
 const shards=[]
 for(const o of steps){
  const had=shards.find(x=>x.id===o.id)
  if(had){had.to=o.to;had.cost+=o.cost;had.gain+=o.gain;had.percent=percent(had.gain);had.build=o.build}else shards.push({...o})
 }

 // ── How sure is the first shard move? Try every unpublished value at both ends. ──
 say('Testing the advice against what the wiki leaves open',.8)
 let trust=null;purse=q.shards
 if(beaten){
  // Two whole plans were compared, so test the plans and not the single purchase.
  const gap=g=>scored(plan.lv,lead,'close',g)-scored(beaten.lv,beaten.lead,'close',g),mid=gap(null),old=beaten.steps[0],lead0=s-beaten.s
  const flips=P.doubts.filter(d=>[...lead,...beaten.lead].some(id=>d.needs(e[id],set))&&d.ends.some(g=>lead0+gap(g)-mid<-.002)).map(d=>({id:d.id,label:d.label,other:old?.id||null,to:old?.to}))
  trust={flips,close:lead0<.015&&old?{id:old.id,from:old.from,to:old.to,cost:old.cost,percent:old.percent}:null}
 }else if(first){
  const {take}=first,others=bestPer(first.rows.filter(o=>o.id!==take.id),'gain')
  // Rivals that cannot be paid now were already weighed above, so only equals are compared.
  const field=others.filter(o=>take.cost>q.shards||o.cost<=q.shards||per(o)<=per(take)).slice(0,3),flips=[]
  const used=[take,...field].flatMap(o=>o.ids).concat(first.lead)
  for(const d of P.doubts){
   if(!used.some(id=>d.needs(e[id],set)))continue
   for(const g of d.ends){
    // How the unpublished value moves each gain, with the same dice as before.
    const move=ids=>l=>scored(l,ids,'close',g)-scored(l,ids),lost=move(first.lead)(first.lv),at=o=>({...o,gain:o.gain+move(o.ids)(lvAt(first.lv,o.id,o.to))-lost})
    const a=at(take),win=field.map(at).sort((x,y)=>per(y)-per(x))[0]
    if(win&&per(win)>Math.max(0,per(a))*1.1){flips.push({id:d.id,label:d.label,other:win.id,to:win.to});break}
    if(a.gain<=0){flips.push({id:d.id,label:d.label,other:null});break}
   }
  }
  const close=field.find(o=>per(o)>per(take)*.88)
  trust={flips,close:close?{id:close.id,from:close.from,to:close.to,cost:close.cost,percent:percent(close.gain)}:null}
 }

 // The same build in an Elder Mine.
 const elder=(q.elder||[]).map(m=>{const there={...set,mine:m.mine,cobalt,lv:q.lv},r=rates(P.report(there,use.ids),there,gear,q.tiers[held],1);return {id:m.id,gems:r.gems}})
 const income=rates(played(q.lv,use.ids,cobalt,'full'),set,gear,q.tiers[held],q.xpShare)
 return {goal,free,pick:use.id,build:use.ids,income,turbo:soon,shards,save,left,after:{build:lead,percent:percent(s-use.s)},trust,gems,gemsOther:other,gemsSpeed:speeds,hours:spans[0],spend,reserve,
  picks:picks.map(p=>({id:p.id,owned:p.owned,percent:percent(p.s-use.s),ids:p.ids})),elder}
}
// ── Mutations ──
// What each enchant would gain from its next mutation slot: level 100 with the mutation against level 100 without it,
// each with the best build around it. The price is the whole climb from level 1 back to 100.
const questFor=n=>Math.max(1,Math.round(n/G.mutation.questShards/G.mutation.questStep))*G.mutation.questStep
function climb(id,slots,from=1,to=100){let shards=0,blocks=0;const list=G.priceAt[slots][e[id].tier-1];for(let l=from+1;l<=to;l++){shards+=list[l];blocks+=questFor(list[l])}return {shards,blocks}}
const slotCost=(id,on)=>e[id].mutations.filter(m=>on.includes(m.id)).reduce((s,m)=>s+m.slots,0)
// Every set of mutations that fits the slots and cannot take another one.
function choices(id,room){
 const list=e[id].mutations.filter(m=>m.change),all=[]
 for(let k=1;k<1<<list.length;k++){const on=list.filter((_,i)=>k>>i&1).map(m=>m.id);if(slotCost(id,on)<=room)all.push(on)}
 return all.filter(a=>!all.some(b=>b.length>a.length&&a.every(x=>b.includes(x))))
}
// What both mutation questions share: rating a build, playing one piece of a long run, and builds to start from.
function bench(q){
 const {goal,set}=q,gear=q.picks.find(p=>p.id===q.pick).gear,cap=set.cap,base=P.context(set),had=set.mut||{}
 const at=(id,l,on)=>({...set,lv:{...q.lv,[id]:l},mut:on?{...had,[id]:on}:had})
 const rate=s=>{const c={...base,set:s};return ids=>worth(rates(P.estimate(ids,c),s,gear,q.turbo,q.xpShare),goal)}
 // One piece of a long run. Piece k always meets the same rock and luck, so two builds are compared like for like.
 const piece=(s,ids,k,g)=>{
  const at=P.under(s,g),r=sim.run(P.job(at,ids,{hits:20000,seed:1000+37*k,world:1+k%6,dug:[.07,.2,.33][k%3],guess:g}))
  return worth(rates(P.measure(r.S,r.hits,at,ids,{...sim.guess,...g}),at,gear,q.turbo,q.xpShare),goal)
 }
 const memo=new Map(),run=(s,ids,k,g)=>{const key=JSON.stringify([ids.map(id=>[id,s.lv[id],s.mut[id]]),k,g]);if(!memo.has(key))memo.set(key,piece(s,ids,k,g));return memo.get(key)}
 const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,error=a=>{const m=mean(a);return Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/(a.length-1)/a.length)}
 const pool=q.pool.filter(id=>q.lv[id]>0||id===q.only),general=beam(rate({...set,lv:q.lv,mut:had}),pool,q.pins,cap,24,60,set).map(o=>o.ids)
 const best=(s,builds,n=1)=>{const f=rate(s),fit=builds.filter(ids=>P.weigh(ids,s)<=cap).map(ids=>({ids,r:f(ids)})).sort((a,b)=>b.r-a.r);return n>1?fit.slice(0,n):fit[0]}
 const unique=list=>[...new Map(list.map(ids=>[ids.join(),ids])).values()]
 return {cap,at,rate,piece,run,mean,error,pool,general,best,unique}
}
function mutate(q,say=()=>{}){
 const {cap,at,rate,piece,run,mean,error,pool,general,best,unique}=bench(q),slots=id=>q.slots?.[id]||0,resin=q.extraSlot?1:0,rows=[]
 const ids=q.pool.filter(id=>e[id].mutations.some(m=>m.change))
 ids.forEach((id,i)=>{
  if(i%6===0)say('Comparing every mutation',.05+.55*i/ids.length)
  const have=slots(id),on=q.on?.[id]||[],free=have+resin*(have>0)-slotCost(id,on),next=have+1,full=have>=G.mutation.most
  const plain=at(id,100,null),keep=[...new Set([...q.pins,id])].sort(),use=[...new Set([...pool,id])]
  if(P.weigh(keep,plain)>cap||keep.length>G.sockets)return
  const width=10,builds=[...general,...beam(rate(plain),use,keep,cap,width,16,plain).map(o=>o.ids)],top=best(plain,builds,2)
  const look=(room,l)=>{
   const list=choices(id,room).map(set=>({on:set,scrape:!on.every(x=>set.includes(x))})).map(o=>{
    const s=at(id,l,o.on),mine=P.weigh([id],s)!==P.weigh([id],plain)?[...builds,...beam(rate(s),use,keep,cap,width,16,s).map(b=>b.ids)]:builds,b=best(s,mine,2)
    return {...o,s,builds:b,mine,gain:b[0].r-best(at(id,l,null),builds).r}
   }).sort((a,b)=>b.gain-a.gain)
   return {pick:list.find(o=>!o.scrape),other:list.find(o=>o.scrape)}
  }
  // A slot that is open but empty costs nothing to fill.
  if(free>0){const o=look(have+resin,100).pick;if(o&&o.on.length>on.length)rows.push({id,kind:'choose',level:q.lv[id],on:o.on.filter(x=>!on.includes(x)),gain:o.gain,o,top,plain})}
  if(full)return
  const {pick,other}=look(next+resin,100);if(!pick||pick.on.length<=on.length)return
  const back=climb(id,next),first=q.lv[id]<100?G.priceAt[have][e[id].tier-1].slice(q.lv[id]+1).reduce((a,b)=>a+b,0):0
  rows.push({id,kind:'open',level:q.lv[id],slot:next,on:pick.on.filter(x=>!on.includes(x)),gain:pick.gain,shards:back.shards,blocks:back.blocks,first,mutated:G.mutation.slotPrice[next-1],opens:G.mutation.slotPrestige[next-1],o:pick,other:other&&other.gain>pick.gain+.01?other.on:null,top,plain})
 })
 // The estimate only sifts. Every number that is shown comes from the simulation, and a row that is not certain is left out.
 const per=o=>o.gain/(o.shards||1),ready=o=>o.kind==='choose'||o.level>=100&&o.opens<=q.prestigeNow,opens=rows.filter(o=>o.kind==='open').sort((a,b)=>per(b)-per(a))
 const lead=[...new Set([...rows.filter(ready).sort((a,b)=>per(b)-per(a)).slice(0,8),...opens.slice(0,10)])],part=q.part||[0,1],mine=lead.filter((_,i)=>i%part[1]===part[0])
 mine.forEach((o,i)=>{
  say('Playing the best ones in the simulated mine',.4+.55*i/mine.length)
  const s=o.o.s,both=unique([...o.o.builds,...o.top].map(b=>b.ids)).filter(ids=>P.weigh(ids,s)<=cap&&P.weigh(ids,o.plain)<=cap),light=o.o.builds.map(b=>b.ids).filter(ids=>P.weigh(ids,o.plain)>cap)
  // Both sides may pick from the same builds. Otherwise a build that was only tried with the mutation would count as its gain.
  const pick=(s,list)=>unique(list).map(ids=>({ids,r:mean([1,2,3].map(k=>run(s,ids,k)))})).sort((a,b)=>b.r-a.r).slice(0,2).map(b=>b.ids)
  const old=pick(o.plain,both),now=pick(s,[...both,...light])
  // Fresh pieces decide, more of them the more luck there is. The best of two is taken on both sides.
  const from=10,top=(s,list,n)=>list.map(ids=>{const a=[];for(let k=from;k<from+n;k++)a.push(run(s,ids,k));return {ids,a,r:mean(a)}}).sort((a,b)=>b.r-a.r)[0]
  let n=6,a,b,d,off;do{a=top(o.plain,old,n);b=top(s,now,n);d=b.a.map((x,k)=>x-a.a[k]);off=Math.max(.005,2*error(d));n+=6}while(2*error(d)>Math.max(.004,.1*Math.abs(mean(d)))&&n<=24)
  // Nearly equal builds can differ by half a percent, so no gain is claimed more exactly than that.
  const few=[from,from+1,from+2],open=P.doubts.filter(x=>[...new Set([...a.ids,...b.ids])].some(id=>x.needs(e[id],s))),ends=open.flatMap(x=>[...x.ends,...(x.far||[])].map(g=>({g,label:x.label,was:few.map(k=>piece(o.plain,a.ids,k,g))})))
  const shift=ends.map(x=>mean(few.map((k,i)=>piece(s,b.ids,k,x.g)-x.was[i]-(b.a[i]-a.a[i]))))
  o.gain=mean(d);o.low=o.gain-off+Math.min(0,...shift);o.high=o.gain+off+Math.max(0,...shift);o.build=b.ids
  // Certain enough: it helps in every case, and the gain is known to within half of itself.
  o.checked=o.low>.004&&o.low>=o.gain*.5&&o.high<=o.gain*1.5
  if(!o.checked||o.kind==='choose')return
  // The way back: the lowest tenth level from which it beats its old self at level 100, whatever the open values are.
  o.even=100
  for(const l of TENS.slice(0,-1).reverse()){
   const c=at(o.id,l,o.o.on),x=top(c,unique([b.ids,best(c,o.o.mine).ids]),a.a.length),y=x.a.map((v,k)=>v-a.a[k])
   if(mean(y)-2*error(y)<=.002||ends.some(z=>mean(few.map((k,i)=>piece(c,x.ids,k,z.g)-z.was[i]))<=0))break
   o.even=l
  }
 })
 const clean=({o:_,top:t,plain,...rest})=>({...rest,percent:percent(rest.gain),least:percent(rest.low),most:percent(rest.high)})
 return {rows:mine.filter(o=>o.checked||q.all).sort((a,b)=>per(b)-per(a)).map(clean),tested:ids.length}
}
// ── Every mutation of one enchant ── at one level, against the same enchant at the same level with only `q.on`.
// Both sides carry the enchant and play the same rock with the same luck. `sets` are the lists of mutations to compare.
// low and high hold the noise and every unpublished value at both ends. over[i][j] says that set i beats set j in every one of those cases.
function compare(q){
 // Wide enough for as few as six pieces, where twice the error would miss now and then.
 const SPREAD=2.6
 const {id,level:l,sets}=q,{cap,at,rate,run,mean,error,pool,general,best,unique}=bench(q),plain=at(id,l,q.on||[])
 let keep=[...new Set([...q.pins,id])].sort();if(P.weigh(keep,plain)>cap||keep.length>G.sockets)keep=[id]
 if(P.weigh(keep,plain)>cap)return {level:l,heavy:true}
 // Blocks the enchant breaks by itself, for enchants whose blasts don't hang on something the wiki leaves open.
 const alone=e[id].destructive&&!P.doubts.some(d=>d.id!=='crumble'&&d.needs(e[id],plain)),broken=s=>alone?P.play(s,[id],60000,201,3).blocksHit:null
 const use=[...new Set([...pool,id])],width=10,grow=s=>beam(rate(s),use,keep,cap,width,16,s).map(o=>o.ids),builds=[...general.filter(ids=>keep.every(x=>ids.includes(x))),...grow(plain)]
 const sides=sets.map(on=>{const s=at(id,l,on),lighter=P.weigh([id],s)<P.weigh([id],plain),mine=lighter?[...builds,...grow(s)]:builds;return {on,s,tops:best(s,mine,2).map(b=>b.ids)}})
 // Both sides may pick from the same builds. Only a lighter mutation may add some that would not fit without it.
 const fits=ids=>P.weigh(ids,plain)<=cap,both=unique([...best(plain,builds,2).map(b=>b.ids),...sides.flatMap(x=>x.tops).filter(fits)])
 const pick=(s,list)=>unique(list).filter(ids=>P.weigh(ids,s)<=cap).map(ids=>({ids,r:mean([1,2,3].map(k=>run(s,ids,k)))})).sort((a,b)=>b.r-a.r).slice(0,2).map(b=>b.ids)
 const from=10,top=(s,list,n)=>list.map(ids=>{const a=[];for(let k=from;k<from+n;k++)a.push(run(s,ids,k));return {ids,a,r:mean(a)}}).sort((a,b)=>b.r-a.r)[0]
 const old=pick(plain,both)
 for(const x of sides){
  x.list=pick(x.s,[...both,...x.tops])
  let n=6,a,b;do{a=top(plain,old,n);b=top(x.s,x.list,n);x.d=b.a.map((v,k)=>v-a.a[k]);x.off=Math.max(.002,SPREAD*error(x.d));n+=6}while(x.off>Math.max(.004,.1*Math.abs(mean(x.d)))&&n<=24)
  x.gain=mean(x.d);x.build=b.ids;x.was=a.ids
 }
 // Collector and other rare luck needs more than three pieces, or the noise between two pits counts as a doubt.
 const few=Array.from({length:6},(_,k)=>from+k),inside=[...new Set(sides.flatMap(x=>[...x.build,...x.was]))],ends=P.doubts.filter(d=>sides.some(x=>inside.some(o=>d.needs(e[o],x.s)))).flatMap(d=>[...d.ends,...(d.far||[])])
 for(const x of sides){
  x.shift=ends.map(g=>mean(few.map(k=>run(x.s,x.build,k,g)-run(plain,x.was,k,g)-(run(x.s,x.build,k)-run(plain,x.was,k)))))
  x.low=x.gain-x.off+Math.min(0,...x.shift);x.high=x.gain+x.off+Math.max(0,...x.shift)
 }
 const beats=(x,y)=>{const n=Math.min(x.d.length,y.d.length),d=x.d.slice(0,n).map((v,k)=>v-y.d[k]),lead=x.gain-y.gain-Math.max(.002,SPREAD*error(d));return lead+Math.min(0,...x.shift.map((v,k)=>v-y.shift[k]))>.002}
 return {level:l,broken:broken(plain),rows:sides.map(x=>({on:x.on,gain:percent(x.gain),low:percent(x.low),high:percent(x.high),broken:broken(x.s),build:x.build})),over:sides.map(x=>sides.map(y=>x!==y&&beats(x,y)))}
}
// ── Next upgrades for one build ── The enchants stay as they are and only their levels go up.
const PURPOSES=['gems','xp','shards','turbo','kept','map','blocks','procs']
// What a build is for, when you didn't say: the goal where it comes closest to the best build your levels allow. Of two equals the one listed first counts. Explosions give both XP and broken blocks, so there XP wins a close call.
function purpose({set,ids,pool}){
 const c=P.context(set),mine=P.estimate(ids,c),over=(v,k)=>v[k]-(k==='kept'?v.plain:0),best={},fit={},top=(rate)=>beam(rate,pool,[],set.cap,24,1,set)[0]?.r||0
 for(const k of PURPOSES){best[k]=Math.max(1e-9,top(b=>over(P.estimate(b,c),k)),over(mine,k));fit[k]=best[k]>.5?over(mine,k)/best[k]:0}
 for(const k of ['gemsHit','shardsHit','xpHit'])best[k]=Math.max(1e-9,top(b=>P.estimate(b,c)[k]),mine[k])
 const even=v=>P.score(v,'balanced',best);fit.balanced=even(mine)/Math.max(1e-9,top(b=>even(P.estimate(b,c))),even(mine))
 const goal=PURPOSES.reduce((a,b)=>fit[b]>fit[a]+(b==='blocks'&&a==='xp'?.03:1e-6)?b:a)
 // One enchant can be enough for the best shard finds. A build that is also as good as any at everything together is a balanced one.
 return {goal:fit.balanced>fit[goal]-.02?'balanced':goal,fit}
}
// What you get per hour of mining for each goal. Balanced is Next Move's all-round.
function yields(v,set,q,g){
 const r=rates(v,set,q.gear,q.turbo,q.xpShare,g)
 return {...r,blocks:r.hits*v.blocksHit/1000,procs:r.hits*v.procsHit/1000,kept:r.hits*v.keptHit/1000,map:r.hits*(1+v.mapHit/1000),turbo:100+v.turbo}
}
const aimed=(v,set,q,g)=>worth(yields(v,set,q,g),q.goal==='balanced'?'all':q.goal)
const lifted=(q,to)=>({...q.set,lv:{...q.set.lv,...to}})
// Pit k always has the same rock and luck, so two sets of levels are compared like for like.
function dig(q,to,k,g){
 const set=P.under(lifted(q,to),g),r=sim.run(P.job(set,q.ids,{hits:20000,seed:500+37*k,world:1+k%6,dug:[.07,.2,.33][k%3],guess:g}))
 return aimed(P.measure(r.S,r.hits,set,q.ids,{...sim.guess,...g}),set,q,{...sim.guess,...g})
}
const digs=(q,to,from,n,g)=>Array.from({length:n},(_,i)=>dig(q,to,from+i,g))
const middle=a=>a.reduce((s,x)=>s+x,0)/a.length
const paired=(a,b)=>{const d=a.map((x,i)=>x-b[i]),m=middle(d);return {m,e:Math.sqrt(d.reduce((s,x)=>s+(x-m)**2,0)/Math.max(1,d.length-1)/d.length)}}
// Some builds, such as ones with Collector, are ruled by rare luck. They are played longer, until the difference is known well enough.
function against(q,to,zero,from,n,most,g){
 const mine=[];let d
 do{for(let i=mine.length,end=mine.length+n;i<end;i++){if(zero.length<=i)zero.push(dig(q,{},from+i,g));mine.push(dig(q,to,from+i,g))}d=paired(mine,zero.slice(0,mine.length))}while(d.e>Math.max(.0025,.06*Math.abs(d.m))&&mine.length<most)
 return d
}
const steps=l=>TENS.filter(t=>t>l)
// What every tenth level of these enchants adds on its own.
function curves(q,only){
 const zero=[],c0=aimed(P.estimate(q.ids,P.context(q.set)),q.set,q),out={}
 for(const id of only){
  out[id]=[]
  for(const to of steps(q.set.lv[id])){
   const set=lifted(q,{[id]:to}),{m,e:off}=against(q,{[id]:to},zero,0,6,24),est=aimed(P.estimate(q.ids,P.context(set)),set,q)-c0
   // The simulation is a little noisy and the estimate a little off, so each counts by how sure it is.
   const a=1/Math.max(.0015,off)**2,b=1/(.0015+.3*Math.abs(est))**2,gain=(m*a+est*b)/(a+b),none=gain<.001&&est<.001
   out[id].push({to,gain:none?0:gain,est:none?0:est})
  }
 }
 return out
}
const LOOKAHEAD=250000
// Which levels to buy with the shards you have, and what to save for. Everything that can be bought now is weighed together,
// also against one enchant alone and against buying nothing yet. What counts is how much you earn while you find the next shards.
function raise(q,say=()=>{}){
 const {ids}=q,from=q.set.lv,price=(id,a,b)=>{const list=G.priceAt[q.slots?.[id]||0][e[id].tier-1];let s=0;for(let l=a+1;l<=b;l++)s+=list[l];return s}
 const open=ids.filter(id=>from[id]<100),curve={};for(const id of open)curve[id]=[{to:from[id],gain:0,cost:0,est:0},...q.curves[id].map(o=>({...o,cost:price(id,from[id],o.to)}))]
 const next=open.map(id=>curve[id][1]?.cost||0),ahead=Math.max(LOOKAHEAD,2*Math.max(0,...next))
 const cost=to=>open.reduce((s,id)=>s+price(id,from[id],to[id]??from[id]),0),at=(id,l)=>curve[id].find(o=>o.to===l),alone=to=>open.reduce((s,id)=>s+at(id,to[id]??from[id]).gain,0)
 const e0=aimed(P.estimate(ids,P.context(q.set)),q.set,q),memo=new Map()
 // Enchants help each other. The estimate says by how much two raises together differ from each one alone.
 const total=to=>{const key=open.map(id=>to[id]??from[id]).join();if(!memo.has(key)){const set=lifted(q,to),own=open.reduce((s,id)=>s+at(id,to[id]??from[id]).est,0);memo.set(key,alone(to)+aimed(P.estimate(ids,P.context(set)),set,q)-e0-own)}return memo.get(key)}
 // Buying later: always the step with the most gain per shard, one enchant and one stretch of levels at a time.
 function later(to,left,exact){
  const value=exact?total:alone,list=[];let now={...to},v=value(now),paid=-left,area=v*ahead
  while(paid<ahead){
   let best=null
   for(const id of open)for(const o of curve[id]){const l=now[id]??from[id];if(o.to<=l)continue;const up={...now,[id]:o.to},gain=value(up)-v,c=price(id,l,o.to),per=gain/c;if(gain>.0005&&(!best||per>best.per))best={id,from:l,to:o.to,gain,cost:c,per,up}}
   if(!best)break
   paid+=best.cost;list.push({...best,short:Math.max(0,paid)});area+=best.gain*Math.max(0,ahead-Math.max(0,paid));now=best.up;v+=best.gain
  }
  return {area,list}
 }
 // Every set of levels the shards can pay for. A long list is thinned out by price, keeping the best of each price range.
 let sets=[{to:{},cost:0,gain:0}]
 for(const id of open){
  sets=sets.flatMap(s=>curve[id].filter(o=>s.cost+o.cost<=q.shards).map(o=>({to:o.cost?{...s.to,[id]:o.to}:s.to,cost:s.cost+o.cost,gain:s.gain+o.gain})))
  if(sets.length>4000){const bins=new Map();for(const s of sets){const k=Math.floor(400*s.cost/Math.max(1,q.shards)),l=bins.get(k)||[];l.push(s);bins.set(k,l)}sets=[...bins.values()].flatMap(l=>l.sort((a,b)=>b.gain-a.gain).slice(0,10))}
 }
 const rough=s=>later(s.to,q.shards-s.cost).area,short=sets.map(s=>({...s,area:rough(s)})).sort((a,b)=>b.area-a.area).slice(0,60)
 // What the leftover shards can still pay for is bought now as well.
 const wait=s=>({...s,...later(s.to,q.shards-s.cost,true)}),fine=s=>{const r=wait(s),n=r.list.findIndex(o=>o.short>0),free=n<0?r.list.length:n;return free?fine({to:r.list[free-1].up,cost:cost(r.list[free-1].up)}):r},order=(a,b)=>b.area-a.area
 // One enchant as far as the shards go, for every enchant.
 const single=open.map(id=>{const o=curve[id].findLast(o=>o.cost&&o.cost<=q.shards);return o&&{to:{[id]:o.to},cost:o.cost,one:id}}).filter(Boolean)
 const key=s=>open.map(id=>s.to[id]??from[id]).join(),unique=l=>[...new Map(l.map(s=>[key(s),s])).values()]
 const spread=short.map(fine).sort(order),several=unique([...spread.slice(0,6),...single.map(fine).sort(order).slice(0,3)])
 let field=several
 // The simulation has the last word. It moves each plan by what it says about the levels bought now.
 const zero=[];let done=0
 const results=new Map(),result=s=>{const k=key(s);if(!results.has(k)){say('Playing the best ways to spend them',.6+.3*Math.min(1,++done/20));const seen=s.cost?against(q,s.to,zero,40,8,40):{m:0,e:0},est=total(s.to),a=1/Math.max(.0012,seen.e)**2,b=1/(.001+.2*Math.abs(est))**2;results.set(k,(seen.m*a+est*b)/(a+b))}return results.get(k)}
 const settle=s=>({...s,now:result(s),area:s.area+(result(s)-total(s.to))*ahead})
 field=field.map(settle).sort(order)
 // Then its neighbours: a few tens less on one enchant and more on another, in case the enchants help each other more than the estimate thinks.
 for(let round=0;round<3;round++){
  const lead=field[0],known=new Set(field.map(key)),near=[]
  for(const id of open)for(const o of curve[id])if(o.to!==(lead.to[id]??from[id])&&Math.abs(o.to-(lead.to[id]??from[id]))<=20){
   const one={...lead.to,[id]:o.to};if(cost(one)<=q.shards)near.push(one)
   for(const b of open)if(b!==id)for(const p of curve[b])if(Math.abs(p.to-(lead.to[b]??from[b]))<=20){const two={...one,[b]:p.to};if(cost(two)<=q.shards)near.push(two)}
  }
  const tries=unique(near.map(to=>fine({to,cost:cost(to)}))).filter(s=>!known.has(key(s))).sort(order).slice(0,4).map(settle)
  field=[...field,...tries].sort(order);if(field[0]===lead)break
 }
 const best=field[0],lead=single.sort((a,b)=>total(b.to)-total(a.to)).slice(0,3).map(s=>({...s,now:result(s)})).sort((a,b)=>b.now-a.now)[0]||null
 // Bought in the order that pays off fastest, so the first one is the one to buy if you buy only one.
 const buy=[];{let now={};const goal=best.to;while(open.some(id=>(now[id]??from[id])<(goal[id]??from[id]))){let top=null;for(const id of open){const l=now[id]??from[id],end=goal[id]??from[id];if(l>=end)continue;const up={...now,[id]:end},gain=total(up)-total(now),c=price(id,l,end);if(!top||gain/c>top.gain/top.cost)top={id,from:l,to:end,gain,cost:c,up}}now=top.up;buy.push(top)}}
 const left=q.shards-best.cost,save=best.list.find(o=>o.short>0)||null
 // Does the first purchase stay ahead when a value the wiki doesn't publish is at either end?
 say('Testing the advice against what the wiki leaves open',.92)
 const first=buy[0]||save,other=field.find(s=>s!==best&&(buy.length?!(s.to[first.id]>from[first.id]):s.cost>0)),flips=[]
 if(first&&other&&(buy.length||save)){
  const mine=buy.length?best.to:{[save.id]:save.to},few=[10,11,12],gap=g=>middle(few.map(k=>dig(q,mine,k,g)-dig(q,other.to,k,g))),mid=gap(null)
  for(const d of P.doubts)if(ids.some(id=>d.needs(e[id],q.set))&&d.ends.some(g=>best.area+(gap(g)-mid)*ahead<other.area))flips.push(d.label)
 }
 const near=other&&best.area-other.area<Math.max(.001,.06*Math.abs(best.now||save?.gain||0))*ahead,spare=open.some(id=>{const l=best.to[id]??from[id],o=curve[id].find(o=>o.to>l);return o&&o.gain-at(id,l).gain>.0005&&price(id,l,o.to)<=left}),clean=o=>o&&{id:o.id,from:o.from,to:o.to,cost:o.cost,percent:percent(o.gain)}
 // The winner is partly the one that got lucky, so the numbers shown come from pits that chose nothing.
 say('Measuring what it gives you',.96)
 const rock=[],fresh=to=>against(q,to,rock,200,12,40).m;let had=0
 for(const o of buy){const v=fresh(o.up);o.gain=Math.max(0,v-had);had=v}
 if(save)save.gain=Math.max(0,fresh({...best.to,[save.id]:save.to})-had)
 if(lead)lead.now=buy.length===1&&key(lead)===key(best)?had:fresh(lead.to)
 // Another enchant could have been bought instead, so putting it all in one was a choice.
 const choice=buy.length===1&&open.some(id=>id!==buy[0].id&&curve[id][1]?.gain>0&&curve[id][1].cost<=q.shards)
 return {goal:q.goal,buy:buy.map(clean),spare,choice,percent:percent(had),cost:best.cost,left,save:save&&{...clean(save),short:Math.ceil(save.short)},then:best.list.slice(0,3).map(clean),
  one:lead&&{id:lead.one,to:lead.to[lead.one],cost:lead.cost,percent:percent(lead.now)},flips,close:near?{...clean(Object.keys(other.to).map(id=>({id,from:from[id],to:other.to[id],cost:price(id,from[id],other.to[id]),gain:0}))[0])}:null,
  income:yields(P.report(q.set,ids),q.set,q)}
}
return {rates,worth,percent,advise,mutate,compare,choices,climb,beam,purpose,curves,raise}
}
if(typeof module!=='undefined')module.exports=boundAdvise
