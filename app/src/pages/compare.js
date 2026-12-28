// The five mutations of one enchant side by side: what they change at each level, what that is worth, and which one is better and why.
// The maths is `compare` in advise.js. This file turns it into numbers and sentences. Shown on the Mutations page (mutate.js).
const compareLevels=[1,25,50,80,100]
const scored=id=>enchantById.get(id).mutations.some(m=>m.change)
const plainName=s=>s.name.replace(/ \(.*\)/,'')
// One stat at one level with mutations on top. Two answers when the wiki leaves open whether a multiplier counts before or after rounding down.
function statWith(id,on,i,l){
 const x=enchantById.get(id),s=x.stats[i-1],y=planner.tuned({mut:{[id]:on}},id),mine=x.mutations.filter(m=>on.includes(m.id))
 let v=y.v[i-1][l],raw=v
 for(const m of mine)for(const [n,op,a] of m.shows||[])if(n===i){v=op==='*'?v*a:op==='+'?v+a:a;raw=v}
 const times=mine.flatMap(m=>m.change?.stats||[]).filter(([n,op])=>n===i&&(op==='*'||op==='x')),counts=mine.filter(m=>m.change?.count===i)
 if(s.as==='count'&&times.length){
  const ops=mine.flatMap(m=>m.change?.stats||[]).filter(([n])=>n===i),sum=(k,from=0)=>ops.filter(o=>o[1]===k).reduce((t,o)=>t+o[2],from)
  raw=Math.floor((wikiRaw(s,l)+sum('+'))*ops.filter(o=>o[1]==='*').reduce((t,o)=>t*o[2],1)*(1+ops.filter(o=>o[1]==='x').reduce((t,o)=>t+o[2]-1,0))+sum('>')+1e-9)
 }
 if(counts.length){const f=v=>(y.pool?Math.max(1,Math.floor(v*(1+y.pool)+1e-9)):v)+y.late;raw=y.pool?f(wikiRaw(s,l)):f(v);v=f(v)}
 // Times are counted in ticks, twenty in a second.
 if(s.as==='ticks'){const t=v*20;v=Math.floor(t+1e-9)/20;raw=Math.ceil(t-1e-9)/20}
 if(s.as==='chance'||/Chance/.test(s.name))v=Math.min(100,v),raw=Math.min(100,raw)
 return [...new Set([v,raw])].sort((a,b)=>a-b)
}
function numberText(s,v){
 const d=s.as==='count'?0:s.unit?.startsWith('%')?(v>=10?1:v>=1?2:3):s.as==='one'?1:2
 return (Math.round(v*10**d+1e-6)/10**d).toLocaleString('en-US',{maximumFractionDigits:3})
}
const roundly=v=>fmt(+v.toPrecision(v>=1000?3:2))
const statText=(id,on,i,l)=>{const s=enchantById.get(id).stats[i-1];return statWith(id,on,i,l).map(v=>numberText(s,v)).join(' or ')+unitOf(s)}
// The stats a mutation changes, by number.
const statsOf=m=>[...new Set([...(m.change?.stats||m.shows||[]).map(o=>o[0]),...(m.change?.count?[m.change.count]:[])])].sort((a,b)=>a-b)

// ── Reading the answer ──
// Sure enough to print, by the same rule as the list of the best mutations: the gain is known to within half of itself, or to a single percent.
const sureGain=o=>o.high-o.low<=1||Math.sign(o.low)===Math.sign(o.high)&&Math.abs(o.low-o.gain)<=Math.abs(o.gain)*.5&&Math.abs(o.high-o.gain)<=Math.abs(o.gain)*.5
// It earns you more in every test, even if by how much stays open.
const helps=o=>o.low>.1
function spanText(o){
 const a=Math.floor(o.low),b=Math.ceil(o.high),n=v=>(v<0?'−':v?'+':'')+Math.abs(v)
 if(o.low>-1&&o.high<1)return 'Under 1%'
 // A wide range says little, so it is only shown while it is narrow.
 if(!sureGain(o)&&o.high-o.low>3)return 'Not sure'
 return o.low>0?(a>=1?'+'+a:sureGain(o)?'+0.'+Math.max(1,Math.floor(o.low*10)):'Up')+' to '+b+'%':n(a||0)+' to '+n(b||0)+'%'
}
// The best choice for a number of slots at one level: the leader, and everything that is not surely worse.
function leaders(r,slots,cost){
 const list=r.rows.map((o,i)=>({o,i})).filter(x=>cost(x.o.on)===slots).sort((a,b)=>b.o.gain-a.o.gain),sure=list.filter(x=>helps(x.o))
 // Which one is better can be certain while the gain itself is not, because both are played in the same rock.
 const lead=sure[0];if(!lead)return {all:list.map(x=>x.o)}
 const near=list.filter(x=>x!==lead&&!r.over[lead.i][x.i])
 return {lead:lead.o,equal:near.filter(x=>helps(x.o)).map(x=>x.o),open:near.filter(x=>!helps(x.o)&&x.o.gain>0).map(x=>x.o)}
}
// Why a mutation helps, from what it changes at level 100. `broken` holds the blocks it breaks per 1,000, without and with it.
function whyText(id,m,broken){
 const x=enchantById.get(id),o=x.mutations.find(y=>y.id===m)
 const parts=statsOf(o).map(i=>{
  const s=x.stats[i-1],a=statText(id,[],i,100),b=statText(id,[m],i,100),was=statWith(id,[],i,100)[0],now=statWith(id,[m],i,100)[0]
  return /^(Proc|Store) Chance|^Chance per/.test(s.name)?'goes off '+Math.round(100*Math.abs(now/was-1))+'% '+(now>was?'more':'less')+' often ('+a+' to '+b+')':'changes '+plainName(s)+' from '+(unitOf(s).startsWith(' ')?a.slice(0,-unitOf(s).length):a)+' to '+b
 })
 if(o.change?.weight)parts.push('weighs '+-o.change.weight+' less, which only helps if another enchant then fits')
 return [parts.length?'It '+listText(parts)+'.':'',parts.length&&!o.change?.does?'':esc(o.effect)+'.'].filter(Boolean).join(' ')+(broken&&broken[1]>broken[0]*1.03?' It breaks about '+roundly(broken[1])+' blocks for every 1,000 you mine, instead of '+roundly(broken[0])+'.':'')
  +(/crumble/.test(o.effect)&&Object.keys(o.change?.does||{}).length?' So more of the blocks are left for you to sell.':'')
}
// A fixed bonus and a multiplier on the same stat trade places on the way up.
function climbText(id,a,b){
 const of=m=>enchantById.get(id).mutations.find(o=>o.id===m),ops=m=>of(m).change?.stats||[],flat=ops(a).find(o=>o[1]==='+'),times=flat&&ops(b).find(o=>o[0]===flat[0]&&o[1]==='*')
 return flat&&times&&enchantById.get(id).stats[flat[0]-1].fixed==null?mutationName(id,a)+' adds the same amount at every level, so it counts most while the number is still low. '+mutationName(id,b)+' grows with the level.':''
}
// Which of several equal choices is ahead on the way back to level 100.
function aheadEarly(byLevel,list){
 const key=o=>o.on.join()
 for(const o of list){
  const won=[],lost=[]
  for(const l of compareLevels.slice(0,-1)){const r=byLevel[l];if(!r?.rows)continue;const at=k=>r.rows.findIndex(x=>key(x)===k),i=at(key(o));if(i<0)continue
   for(const y of list)if(y!==o){const j=at(key(y));if(j<0)continue;if(r.over[i][j])won.push([l,y]);if(r.over[j][i])lost.push(l)}}
  if(won.length&&!lost.length&&list.every(y=>y===o||won.some(w=>w[1]===y)))return {o,level:Math.max(...compareLevels.filter(l=>l<100&&list.every(y=>y===o||won.some(w=>w[0]===l&&w[1]===y))),0)}
 }
 return null
}
// The answer for each number of slots, as plain data: name, gain, sentences.
function verdict(id,byLevel,rooms,on=[]){
 const r=byLevel[100];if(!r?.rows)return []
 const x=enchantById.get(id),cost=on=>on.reduce((s,m)=>s+x.mutations.find(o=>o.id===m).slots,0),base=on.length,names=o=>o.on.slice(base).map(m=>mutationName(id,m)).join(' + ')
 return rooms.map(([slots,extra])=>{
  const v=leaders(r,slots+extra,cost)
  if(!v.lead){
   if(v.all.length&&v.all.every(o=>o.high<-.1))return {slots,title:'None of them',gain:'',why:'With your levels each of these would lower your '+nextGoal().unit+'.'}
   // Too small to measure in income. What the enchant breaks by itself is still exact enough to compare.
   const own=v.all.filter(o=>o.on.length===base+1&&o.broken&&r.broken),most=own.length>1?own.sort((a,b)=>b.broken-a.broken)[0]:null,clear=most&&most.broken>1.03*Math.max(r.broken,...own.slice(1).map(o=>o.broken))
   return {slots,title:'Too close to call',gain:'',why:'With your levels none of them is sure to earn you more, because the differences are too small or depend on things the wiki doesn’t publish.'+(clear?' '+names(most)+' breaks the most blocks: about '+roundly(most.broken)+' for every 1,000 you mine, instead of '+roundly(r.broken)+'.':'')}
  }
  const all=[v.lead,...v.equal],early=all.length>1?aheadEarly(byLevel,all):null,pick=early?.o||v.lead,rest=all.filter(o=>o!==pick)
  const alone=m=>r.rows.find(o=>o.on.at(-1)===m&&o.on.length===base+1),two=rest.length===1&&!(early&&early.level)&&pick.on.length===base+1?rest[0]:null,shown=two?[...pick.on.slice(base),...two.on.slice(base)]:pick.on.slice(base)
  const say=[shown.map(m=>(shown.length>1?'<b>'+mutationName(id,m)+'</b>: ':'')+whyText(id,m,shown.length===1&&r.broken&&alone(m)?.broken?[r.broken,alone(m).broken]:null)).join(' ')]
  if(early&&early.level)say.push('At level 100 it is about equal to '+listText(rest.map(names))+', but it is ahead on the way up.')
  else if(two)say.push('At level 100 these two choices are about equal.')
  else if(rest.length)say.push('About equal at level 100: '+listText(rest.map(names))+'.')
  if(pick.on.length===base+1)for(const o of r.rows)if(o!==pick&&o.on.length===base+1&&cost(o.on)===cost(pick.on)){const t=climbText(id,pick.on[base],o.on[base])||climbText(id,o.on[base],pick.on[base]);if(t){say.push(t);break}}
  const second=!rest.length&&r.rows.filter(o=>o!==pick&&cost(o.on)===slots+extra&&sureGain(o)&&o.high>0&&!v.open.includes(o)).sort((a,b)=>b.gain-a.gain)[0]
  if(second)say.push('Next best: '+names(second)+' ('+spanText(second).replace('Under','under')+').')
  if(v.open.length)say.push(listText(v.open.map(names))+' could be as good, but that isn’t certain.')
  return {slots,title:two?names(pick)+' or '+names(two):names(pick),gain:sureGain(pick)||pick.high-pick.low<=3?spanText(pick)+' '+nextGoal().unit:'More '+nextGoal().unit+', how much isn’t sure',why:say.join(' '),pick}
 })
}

// ── Page ──
const compareView={id:null,run:0,open:new Set()}
const compareMemo='boundCoreCompare'
function comparePast(key,add){
 let o={};try{o=JSON.parse(localStorage[compareMemo]||'{}')}catch{}
 if(!add)return o[key]
 delete o[key];o[key]=add;const keys=Object.keys(o);for(const k of keys.slice(0,Math.max(0,keys.length-80)))delete o[k]
 try{localStorage[compareMemo]=JSON.stringify(o)}catch{}
}
// Which sets of mutations each level compares: every one alone, and at level 100 also everything that fits in two or three slots.
function compareSets(id,on,level){
 const all=enchantById.get(id).mutations.filter(m=>m.change&&!on.includes(m.id)).map(m=>[...on,m.id]);if(level<100||on.length)return all
 for(const n of [2,3])for(const c of planner.choices(id,n))if(c.length>1&&!all.some(a=>a.join()===c.join()))all.push(c)
 return all
}
// Several tables can wait on one page. They take turns, share answers, and a table nobody looks at any more gives up its place.
const compareQueue={jobs:[],free:null,going:new Map()}
function compareNext(){
 const q=compareQueue;q.free??=Array.from({length:Math.max(1,Math.min(4,(navigator.hardwareConcurrency||2)-1))},(_,i)=>i)
 while(q.jobs.length&&q.free.length){
  const job=q.jobs.shift();if(!job.wanted.some(f=>f())){q.going.delete(job.key);job.fail(Error('Not needed any more'));continue}
  const lane=q.free.shift(),done=()=>{q.free.push(lane);q.going.delete(job.key);compareNext()}
  ask('compare'+lane,'compare',job.input).then(r=>{comparePast(job.key,r);done();job.done(r)},e=>{done();job.fail(e)})
 }
}
function compareLevel(input,wanted){
 const key=hash([boundSim,boundPlan,boundAdvise].reduce((s,f)=>s+String(f).length,0)+mutationPrint+JSON.stringify(input)),old=comparePast(key),q=compareQueue;if(old)return Promise.resolve(old)
 let job=q.going.get(key);if(job){job.wanted.push(wanted);return job.answer}
 job={key,input,wanted:[wanted]};job.answer=new Promise((done,fail)=>Object.assign(job,{done,fail}));q.going.set(key,job);q.jobs.push(job);return job.answer
}
function compareAnswer(id,on,wanted,step){
 const {slots,...q}=mutateInput(),all=[100,1,25,50,80].map(level=>compareLevel({...q,on,id,level,sets:compareSets(id,on,level)},wanted).then(r=>step(level,r)));compareNext()
 return Promise.all(all)
}
// A cheaper mutation of the same enchant that changes exactly the same.
const cheaper=(x,m)=>m.change&&x.mutations.find(o=>o.slots<m.slots&&JSON.stringify(o.change)===JSON.stringify(m.change))
// `left` is the number of free slots when the table belongs to one of your mutated enchants.
function compareTable(id,on,left){
 const x=enchantById.get(id),can=scored(id),cols=compareLevels.map(l=>'<th>Level '+l+'</th>').join('')
 const used=[...new Set(x.mutations.flatMap(statsOf))].sort((a,b)=>a-b),shown=used.length?used:x.stats.map((s,i)=>i+1).filter(i=>x.stats[i-1].fixed==null)
 const line=(name,f,cls='')=>'<td class="what">'+name+'</td>'+compareLevels.map(l=>'<td class="'+cls+'">'+f(l)+'</td>').join('')
 const group=(head,rows,cls='')=>'<tbody class="'+cls+'">'+rows.map((r,i)=>'<tr>'+(i?'':'<th scope="rowgroup" rowspan="'+rows.length+'">'+head+'</th>')+r+'</tr>').join('')+'</tbody>'
 const blocks=x.tags.includes('Destructive')?[line('Blocks it breaks per 1,000 you mine',l=>'<span data-broken="'+l+'">…</span>')]:[]
 const base=group((on.length?listText(on.map(m=>mutationName(id,m))):'No mutation')+'<small>'+(on.length?'What you have now':'To compare with')+'</small>',[...shown.map(i=>line(plainName(x.stats[i-1]),l=>statText(id,on,i,l))),...blocks],'plain')
 const mine=x.mutations.filter(m=>!on.includes(m.id)).map(m=>{
  const rows=[line('More '+nextGoal().unit,l=>'<span data-gain="'+m.id+':'+l+'">'+(m.change?'…':'Not known')+'</span>','gain'),...statsOf(m).map(i=>line(plainName(x.stats[i-1]),l=>statText(id,[...on,m.id],i,l)))]
  if(m.change&&blocks.length)rows.push(line('Blocks it breaks per 1,000 you mine',l=>'<span data-broken="'+m.id+':'+l+'">…</span>'))
  return group(m.name+'<small>'+slotText(m.slots)+(left!=null&&m.slots>left?', doesn’t fit yet':'')+'</small><span>'+esc(m.effect)+(cheaper(x,m)?'. '+cheaper(x,m).name+' does the same for '+slotText(cheaper(x,m).slots)+'.':'')+'</span>',rows)
 }).join('')
 return '<div class="verdict">'+(can?'<p class="quietNote" data-verdict role="status">Playing each mutation in the simulated mine…</p>':'<p>BoundCore can’t work out which one earns more, because these mutations aren’t part of the simulation. The numbers below are exact.</p>')+'</div><div class="scroll"><table class="compare"><thead><tr><th>Mutation</th><th></th>'+cols+'</tr></thead>'+base+mine+'</table></div>'
}
async function fillCompare(box,id,on,left){
 const live=()=>box.isConnected&&box.dataset.compare===key,key=id+'|'+on+'|'+nextGoal().id+'|'+ ++compareView.run,byLevel={},say=t=>{const v=box.querySelector('.verdict');if(v)v.innerHTML=t};box.dataset.compare=key
 box.innerHTML=compareTable(id,on,left);if(!scored(id))return
 if(!Object.values(nextInput().lv).some(l=>l>0)){for(const s of box.querySelectorAll('[data-gain],[data-broken]'))s.textContent='';return say('<p>Enter your enchant levels to see which one earns you more. <button class="link" data-page="library">Enter levels</button></p>')}
 const big=v=>v==null?'Not known':roundly(v)
 try{
  let n=0
  await compareAnswer(id,on,live,(level,r)=>{
   if(!live())return;byLevel[level]=r;n++
   if(r.heavy)return
   const put=(at,t,cls)=>{const s=box.querySelector(at);if(s){s.textContent=t;if(cls)s.className=cls}}
   put('[data-broken="'+level+'"]',big(r.broken))
   r.rows.forEach(o=>{if(o.on.length!==on.length+1)return;const m=o.on.at(-1);put('[data-gain="'+m+':'+level+'"]',helps(o)?spanText(o).replace('Not sure','More'):spanText(o),helps(o)?'sure':'');put('[data-broken="'+m+':'+level+'"]',big(o.broken))})
   const v=box.querySelector('[data-verdict]');if(v)v.textContent='Playing each mutation in the simulated mine, '+n+' of '+compareLevels.length+' levels done…'
  })
  if(!live())return
  if(byLevel[100].heavy){for(const s of box.querySelectorAll('[data-gain],[data-broken]'))s.textContent='';return say('<p>'+enchantName(id)+' weighs more than your pickaxe can carry, so there is no build to compare it in. The numbers below are exact.</p>')}
  const taken=on.reduce((s,m)=>s+(mutationOf(id,m)?.slots||0),0),rooms=left!=null?[...new Set(enchantById.get(id).mutations.filter(m=>!on.includes(m.id)&&m.slots<=left).map(m=>m.slots))].sort().map(n=>[n,taken]):[1,2,3].map(n=>[n,0])
  say('<h3>Which one is better</h3><dl>'+verdict(id,byLevel,rooms,on).map(v=>'<div><dt>With '+slotText(v.slots)+'</dt><dd><b>'+v.title+'</b>'+(v.gain?'<span class="gain">'+v.gain+'</span>':'')+'<p>'+v.why+'</p></dd></div>').join('')+'</dl>')
 }catch(e){if(live())say('<p class="warn">That didn’t work. '+esc(e.message.split('\n')[0])+'</p>')}
}
// The first enchant to show: one with a free slot, then one at level 100, then your highest.
const compareFirst=()=>{const rank=x=>(slotsOf(x.id)&&roomFor(x.id)>usedSlots(x.id)?1000:0)+(+state.lv[x.name]||0);return data.filter(x=>scored(x.id)).sort((a,b)=>rank(b)-rank(a)||a.name.localeCompare(b.name))[0].id}
function mutantCard(){
 const id=compareView.id||=compareFirst()
 return '<div class="card compareCard"><div class="line head"><h2>Compare all 5 mutations</h2><label class="inline">Enchant <select id="compareWho">'+[...data].sort((a,b)=>a.name.localeCompare(b.name)).map(x=>'<option value="'+x.id+'"'+(x.id===id?' selected':'')+'>'+x.name+'</option>').join('')+'</select></label></div><p class="hint">Each mutation against the same enchant at the same level without one. The gains are for your levels and mine, in the best build that has this enchant.</p><div id="compareBox"></div></div>'
}
