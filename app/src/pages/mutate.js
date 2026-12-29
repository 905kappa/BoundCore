// The Mutations page, the mutation card on Next Move, and everything that reads or changes your slots.
// The maths is `mutate` in advise.js. Slots and choices are kept in state.mut, for example {blast:{slots:1,on:['reliable']}}.
const mutationOf=(id,m)=>enchantById.get(id).mutations.find(o=>o.id===m)
const mutationName=(id,m)=>mutationOf(id,m)?.name||m
const slotRows=WIKI.tables.mutationSlots[3],openSlots=()=>slotRows.filter(r=>r[1]<=+state.prestige).length
const usedSlots=id=>chosenOf(id).reduce((s,m)=>s+(mutationOf(id,m)?.slots||0),0)
const roomFor=id=>slotsOf(id)?slotsOf(id)+extraSlot():0
const slotText=n=>n+(n===1?' slot':' slots')
const mutationReady=()=>+state.prestige>=slotRows[0][1]
function setMutation(id,slots,on){
 state.mut={...state.mut};slots=Math.max(0,Math.min(slotRows.length,slots))
 if(!slots){delete state.mut[id];return}
 // A smaller number of slots drops the choices that no longer fit.
 let room=slots+extraSlot();state.mut[id]={slots,on:on.filter(m=>{const n=mutationOf(id,m)?.slots;if(!n||n>room)return false;room-=n;return true})}
}
// What the maths needs on top of the Next Move question.
// Your real income changes no comparison between mutations, so it stays out.
function mutateInput({real,...q}=nextInput()){
 return {...q,shards:0,gems:0,elder:[],prestige:null,picks:q.picks.filter(p=>p.id===q.pick).map(p=>({id:p.id,gear:p.gear})),on:Object.fromEntries(Object.keys(state.mut||{}).map(id=>[id,chosenOf(id)])),extraSlot:extraSlot(),prestigeNow:+state.prestige}
}
// Kept answers are only good for the mutations they were worked out with. A game patch changes this text.
const hash=t=>{let a=5381,b=52711;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=a*33^c;b=b*33^c}return (a>>>0).toString(36)+(b>>>0).toString(36)}
const mutationPrint=hash(WIKI.enchants.map(x=>x.id+x.weight+JSON.stringify(x.mutations.map(m=>[m.id,m.slots,m.change]))).join())
const mutateMemo='boundCoreMutate',mutateKey=q=>[boundSim,boundPlan,boundAdvise].reduce((s,f)=>s+String(f).length,0)+mutationPrint+JSON.stringify(q)
async function mutateAnswer(q,step){
 const key=mutateKey(q);try{const o=JSON.parse(localStorage[mutateMemo]||'null');if(o?.key===key)return o.r}catch{}
 // The long runs are shared out over a few workers.
 const lanes=Math.max(1,Math.min(4,(navigator.hardwareConcurrency||2)-1)),parts=await Promise.all(Array.from({length:lanes},(_,i)=>ask('mutate'+i,'mutate',{...q,part:[i,lanes]},i?undefined:step)))
 const r={...parts[0],rows:parts.flatMap(p=>p.rows)}
 try{localStorage[mutateMemo]=JSON.stringify({key,r})}catch{}
 return r
}
const totalOf=o=>(o.first||0)+(o.shards||0),perShard=o=>o.gain/Math.max(1,totalOf(o))
const readyRow=o=>o.level>=100&&o.opens<=+state.prestige
const effectText=(id,on)=>on.map(m=>'<b>'+mutationName(id,m)+'</b> '+esc(mutationOf(id,m).effect)).join('<br>')
const namesOf=o=>listText(o.on.map(m=>mutationName(o.id,m)))

// What to do about mutations, given the shard plan of Next Move. Plain data, so it can be tested without a page.
function mutationMove(r,m,prestige=+state.prestige){
 const choose=m.rows.filter(o=>o.kind==='choose').sort((a,b)=>b.gain-a.gain)[0];if(choose)return {step:'choose',row:choose}
 const open=m.rows.filter(o=>o.kind==='open'&&o.opens<=prestige),ready=open.filter(o=>o.level>=100).sort((a,b)=>perShard(b)-perShard(a))[0],later=open.filter(o=>o.level<100).sort((a,b)=>perShard(b)-perShard(a))[0]
 if(!ready)return later?{step:'level',row:later}:null
 // What you can pay now is bought before mutating anyway. So the mutation only competes with what you would save for.
 const rival=r.save&&r.save.id!==ready.id&&r.save.gain/r.save.cost>perShard(ready)?r.save:null
 return {step:rival?'wait':r.shards.length?'after':'now',row:ready,rival}
}
const findsFor=n=>Math.ceil(n/((WIKI.rules.shardFind[0]+WIKI.rules.shardFind[1])/2*(state.build.includes('Archaeologist')?1+value('Archaeologist',Math.max(1,lv('Archaeologist')),1)/100:1)))
const backText=o=>'Climbing back to level 100 takes '+fmt(o.shards)+' shards and '+fmt(o.blocks)+' hand-mined blocks.'
const evenText=o=>o.even==null?'':o.even>=100?'Only at level 100 is it sure to beat what you had.':'From level '+o.even+' it beats what you had at level 100.'
// The gain as a range, because some of the wiki's values are open. Rounded outwards.
const gainText=o=>{const a=Math.floor(o.least),b=Math.ceil(o.most);return '+'+(b-a>1||a<1?a+' to '+b:b)+'%'}
const mutationDetails=o=>'<p>'+backText(o)+' '+evenText(o)+' Until then you earn less than before the mutation.</p>'
 +'<p>What a visit to the Mutation Mine brings is not published, so the gems for the Mutated Shards are not counted.</p>'
function mutationCard(r,m,g){
 const move=mutationMove(r,m);if(!move)return null
 const {step,row:o}=move,name=enchantName(o.id),base={tag:'Mutation',art:icon(name),gain:gainText(o),unit:'more '+g.unit+(step==='choose'?'':', at level 100 again'),trust:''}
 if(step==='choose')return {...base,tag:'Free',rank:85e4,title:'Pick '+namesOf(o)+' for '+name,why:'You have an open slot. '+effectText(o.id,o.on)+'.',button:'<button class="primary" data-next="choose">I picked it</button>',choose:o}
 const short=Math.max(0,o.mutated-(+state.mutShards||0)),cost=fmt(o.mutated)+' Mutated Shards and all shards you have left'
 if(step==='now'||step==='after')return {...base,rank:step==='now'&&!short?50:-.5,title:short?'Get '+fmt(short)+' Mutated Shards for '+name:'Mutate '+name+(step==='after'?' after buying the levels above':''),why:(short?'Then mutate it and pick ':'Pick ')+namesOf(o)+': '+o.on.map(m=>esc(mutationOf(o.id,m).effect)).join('; ')+'. It costs '+cost+', and '+name+' starts again at level 1.',
  extra:'<p>Do it at the Architect in Wardenfall. '+(short?'Mutated Shards come from the Mutation Mine next door. Your fastest pickaxe and a nearly full Turbo bar save gems there.':'Spend your shards on levels first, because the rest is gone.')+'</p>',button:short||step==='after'?'':'<button data-next="mutated">I mutated it</button>',mutated:o,more:mutationDetails(o)}
 if(step==='wait')return {...base,gain:'',unit:'',trust:'',rank:-1.5,title:'Don’t mutate '+name+' yet',why:levelName(move.rival.id,move.rival.to)+' gives more for your shards. After that, '+name+' with '+namesOf(o)+' is your best first mutation.',more:mutationDetails(o)}
 return {...base,gain:'',unit:'',trust:'',rank:-1.6,title:'Mutations can wait',why:'You need an enchant at level 100 first. Your best one to work towards is '+name+' with '+namesOf(o)+'. The levels above come first.',more:'<p>'+(o.level?name+' is level '+o.level+'. ':'')+'It would bring '+gainText(o)+' '+g.unit+' once it is back at level 100. Reaching level 100 costs '+fmt(o.first)+' shards.</p>'+mutationDetails(o)}
}

// ── Page ──
const mutateView={run:0,last:null,add:null}
function mutationEditor(id,open){
 const have=slotsOf(id),room=roomFor(id),left=room-usedSlots(id),x=enchantById.get(id),on=chosenOf(id),most=Math.max(openSlots(),have)
 return '<div class="card mutant"><div class="line head"><button class="name" data-info="'+id+'">'+icon(x.name)+'<div>'+x.name+'<span>Level '+(state.lv[x.name]??state.level)+'</span></div></button><label>Slots open <select data-slots="'+id+'">'+Array.from({length:most+1},(_,n)=>'<option value="'+n+'"'+(n===have?' selected':'')+'>'+n+'</option>').join('')+'</select></label></div>'
 +(have?'<p>'+(left?slotText(left)+' free. Mark the mutations you picked.':'All slots are used.')+'</p>':'')
 +(!have?'':'<div class="picks">'+x.mutations.map(m=>{const yes=on.includes(m.id);return '<button data-mutation="'+id+':'+m.id+'" aria-pressed="'+yes+'"'+(!yes&&m.slots>left?' disabled':'')+'><b>'+m.name+'</b><small>'+slotText(m.slots)+'</small><span>'+esc(m.effect)+(m.change?'':' (not scored)')+'</span></button>'}).join('')+'</div>')
 +(have&&left>0&&on.length<x.mutations.length?'<details class="freeSlot" data-free="'+id+'"'+(open?' open':'')+'><summary>Compare the numbers for your free '+(left>1?'slots':'slot')+'</summary><div></div></details>':'')+'</div>'
}
const shortAmount=n=>n>=1e6?(n/1e6).toFixed(2)+'m':Math.round(n/1000)+'k'
function mutationRow(o){
 const id=o.id,ready=readyRow(o),mark=o.kind==='choose'?'<span class="trust sure">Slot open</span>':ready?'<span class="trust sure">Can be mutated</span>':o.opens>+state.prestige?'<span class="trust close">From Prestige '+o.opens+'</span>':'<span class="trust close">Level '+o.level+' now</span>'
 return '<tr><th scope="row"><button class="name" data-info="'+id+'">'+icon(enchantName(id))+'<div>'+enchantName(id)+'</div></button></th><td class="gain">'+gainText(o)+'</td><td class="effect">'+effectText(id,o.on)+'</td><td>'+(o.kind==='choose'?'Free':shortAmount(totalOf(o)))+'</td><td>'+(o.kind==='choose'?'None':fmt(o.blocks))+'</td><td>'+(o.kind==='choose'?'At once':o.even>=100?'Only at 100':'From level '+o.even)+'</td><td>'+mark+'</td></tr>'
}
function mutations(live=false){
 drew('mutations')
 const box=$('mutations'),listed=live&&$('mutateList')?.innerHTML,opened=live?[...box.querySelectorAll('[data-free][open]')].map(d=>d.dataset.free):[],g=nextGoal(),row=slotRows[0],mine=data.filter(x=>slotsOf(x.id)||+state.lv[x.name]===100||mutateView.add===x.id).map(x=>x.id),step=(n,t,p)=>'<li><span class="place">'+n+'</span><div><b>'+t+'</b><p>'+p+'</p></div></li>'
 const rest=data.filter(x=>allowed(x)&&!mine.includes(x.id)).map(x=>x.name).sort()
 const how='<div class="card explain"><h2>How mutations work</h2><p class="lead">You trade an enchant’s levels for a permanent upgrade. It goes from level 100 back to 1, and you pick a mutation that makes it better than before once it is back up.</p><ol>'
 +step(1,'Reach level 100','Only an enchant at level 100 can be mutated.')
 +step(2,'Get '+fmt(row[2])+' Mutated Shards','They only come from the Mutation Mine in Wardenfall, which costs 200,000 gems per hour. The second slot costs '+fmt(slotRows[1][2])+', and so on.')
 +step(3,'Spend your normal shards','Mutating takes every shard you have, so buy levels for other enchants first.')
 +step(4,'Mutate and pick one','Talk to the Architect in Wardenfall. Each enchant has five mutations. The strong ones need two or three slots.')
 +step(5,'Climb back','Each level now costs 35% more shards per slot, and needs some blocks mined by hand first. Buy a level as soon as its blocks are done.')
 +'</ol><p>'+slotRows.map((r,i)=>(i?'slot ':'Slot ')+r[0]+' from Prestige '+r[1]).join(', ')+'. '+wikiLink('topic/mutations','All the details')+'</p></div>'
 box.innerHTML=(mutationReady()?'':'<div class="card nudge"><div><b>Mutations start at Prestige '+row[1]+'</b><p>You are Prestige '+state.prestige+'. The list below shows what to aim for.</p></div></div>')
 +'<div class="line head"><span></span><label class="inline">I want more <select id="mutateGoal">'+nextGoals.map(o=>'<option value="'+o.id+'"'+(o.id===g.id?' selected':'')+'>'+({all:'Of everything',gems:'Gems',shards:'Shards',xp:'Rank XP'}[o.id])+'</option>').join('')+'</select></label></div>'+mutantCard()
 +'<div class="line head gap"><h2>Which ones are worth it for you</h2></div><div class="card" id="mutateList"><p class="quietNote" id="mutateStep">Comparing every mutation…</p></div>'
 +(mutationReady()?'<div class="line head gap"><h2>Your mutations</h2><label class="inline">Mutated Shards <input id="mutShards" inputmode="decimal" autocomplete="off" placeholder="0" value="'+(state.mutShards?fmt(state.mutShards):'')+'"></label></div>'+(mine.length?'':'<p class="hint">Enchants show up here once you set them to level 100. If you have already mutated one, add it.</p>')+mine.map(id=>mutationEditor(id,id===mine.find(o=>slotsOf(o)&&roomFor(o)>usedSlots(o)))).join('')+'<select id="mutateAdd" aria-label="Add an enchant you mutated"><option value="">Add an enchant you mutated…</option>'+rest.map(n=>'<option value="'+idOf(n)+'">'+n+'</option>').join('')+'</select>':'')
 +'<div class="card"><h2>Good to know</h2><dl class="read cols"><div><dt>Mutate two close together</dt><dd>The same hand-mined blocks count for every mutated enchant on your pickaxe.</dd></div><div><dt>Choices are final</dt><dd>A Mutation Scraper (500 MineBucks at Ol’dur) removes all mutations from one enchant. Its slots stay open.</dd></div><div><dt>Copies stay plain</dt><dd>Extra casts from Cascade and Rewind ignore mutations.</dd></div><div><dt>What is a guess</dt><dd>How many Mutated Shards a visit brings is not published, so their gem cost is left out. Where the wiki leaves a value open, such as how much crumbles, the gain is shown as a range that covers the possibilities.</dd></div></dl></div>'+how
 // The old list stays until the new one is worked out.
 if(listed)$('mutateList').innerHTML=listed
 for(const id of opened)box.querySelector('[data-free="'+id+'"]')?.setAttribute('open','')
 return showCompare()
}
// The table you asked for comes first, then your own free slots, then the list.
async function showCompare(){
 const main=$('compareBox'),id=compareView.id,first=fillCompare(main,id,[],null)
 for(const d of $('mutations').querySelectorAll('[data-free]')){const go=()=>{const b=d.querySelector('div');if(!b.innerHTML)fillCompare(b,d.dataset.free,chosenOf(d.dataset.free),roomFor(d.dataset.free)-usedSlots(d.dataset.free))};d.ontoggle=()=>{if(d.open)go()};if(d.open)go()}
 await first;if(main.isConnected)mutateList()
}
async function mutateList(){
 const run=++mutateView.run,box=$('mutateList'),q=mutateInput()
 if(!q.pool.some(id=>q.lv[id]>0)){box.innerHTML='<p>Enter your enchant levels first. <button class="link" data-page="library">Enter levels</button></p>';return}
 try{
  const r=await mutateAnswer(q,s=>{if(run===mutateView.run&&$('mutateStep'))$('mutateStep').textContent=s.text+'…'});if(run!==mutateView.run||!$('mutateList'))return
  const kind=o=>o.kind==='choose'?0:readyRow(o)?1:2,rows=r.rows.filter(o=>o.kind==='choose'||o.opens<=Math.max(slotRows[0][1],+state.prestige)).sort((a,b)=>kind(a)-kind(b)||perShard(b)-perShard(a)).slice(0,8)
  box.innerHTML=rows.length?'<p class="hint">Best value for your shards first. Only mutations that help in every test are listed. The simulated mine plays each one with and without the mutation, in your best build around it. Values the wiki leaves open are tried at both ends.</p><div class="scroll"><table class="mutants"><thead><tr><th>Enchant</th><th data-tiphead="Gain" data-tip="How much more '+nextGoal().unit+' you earn once it is back at level 100, compared with level 100 and no mutation. A range, because the wiki leaves some values open.">Gain</th><th>Pick</th><th data-tiphead="Shards" data-tip="All levels back to 100 at the higher price. If the enchant is not at level 100 yet, the way there is included.">Shards</th><th data-tiphead="Blocks" data-tip="Blocks you have to mine by hand for the level quests on the way back.">Blocks</th><th data-tiphead="Better than before" data-tip="You start again at level 1. From this level on, the mutated enchant earns more than it did at level 100 without the mutation. Every tenth level was checked, so it can also happen a few levels earlier.">Better than before</th><th></th></tr></thead><tbody>'+rows.map(mutationRow).join('')+'</tbody></table></div><p class="note"><button class="link" data-page="next">Next Move</button> tells you when a mutation beats buying more levels.</p>':'<p>No mutation is certain to raise your '+nextGoal().unit+' with your current levels. Raise more enchants first.</p>'
 }catch(e){if(run===mutateView.run)box.innerHTML='<p class="warn">That didn’t work. '+esc(e.message.split('\n')[0])+'</p>'}
}
function initMutations(){
 const box=$('mutations'),again=()=>{persist();setupBar();const y=scrollY;mutations();window.scrollTo(0,y)}
 box.onchange=e=>{
  const el=e.target
  if(el.dataset.slots){const id=el.dataset.slots;setMutation(id,+el.value,chosenOf(id));mutateView.add=id;fitBuild();return again()}
  if(el.id==='mutateGoal'){state.nextGoal=el.value;return again()}
  if(el.id==='compareWho'){compareView.id=el.value;return void fillCompare($('compareBox'),el.value,[],null)}
  if(el.id==='mutateAdd'&&el.value){mutateView.add=el.value;if(!slotsOf(el.value))setMutation(el.value,1,[]);return again()}
  if(el.id==='mutShards'){const v=el.value.trim()?readAmount(el.value):0;if(v==null){say('Type a number, such as 1000 or 1.2k.');el.value='';return}state.mutShards=v;persist()}
 }
 box.onclick=e=>{
  const b=e.target.closest('[data-mutation]');if(!b)return
  const [id,m]=b.dataset.mutation.split(':'),on=chosenOf(id);setMutation(id,slotsOf(id),on.includes(m)?on.filter(x=>x!==m):[...on,m]);fitBuild();again()
 }
}
