// The Pickaxe Builder: eight sockets, live results from the simulation, upgrades and saved builds.
const oneIn=p=>{const n=100/p;return fmt(n<100?+n.toFixed(1):Math.round(n))}
const meter=(v,max)=>'<div class="meter"><i style="width:'+(max?Math.min(100,100*v/max):0)+'%"></i></div>'
function socketStats(n,a){
 const l=lv(n),oc=a.includes('Overclock')&&!tag(n,'Support')?mutValue('Overclock',lv('Overclock'),1):0
 return get(n).stats.filter(s=>!/^(Proc|Store) Chance per/.test(s.name)&&s.fixed==null).slice(0,2).map(s=>'<span>'+esc(s.name.replace(/ \(.*\)/,''))+' <b>'+shownStat(s,l+oc)+'</b></span>').join('')
}
// `live`: the change came from the game, so what is on the page stays until the new numbers are there.
function render(live=false){
 drew('builder')
 const a=state.build,used=weight(a)
 $('table').innerHTML=a.length?a.map((n,i)=>{
  const pinned=state.pins.includes(n),p=chance(n,a)
  return '<div class="socket">'+btn(n,weight([n])+' weight'+(activeMut()[idOf(n)]?' · '+activeMut()[idOf(n)].map(m=>mutationName(idOf(n),m)).join(', '):''))+'<div class="odds">'+(proc(n)?'<b>'+fmt(+p.toFixed(2))+'%</b><small>1 in '+oneIn(p)+'</small>':'<small>'+(tag(n,'Passive')?'Always on':'Reacts')+'</small>')+'</div><div class="mechanics">'+socketStats(n,a)+'</div>'
  +'<div class="stepper"><button data-step="'+i+':-1" aria-label="Lower '+n+' by one level">−</button><input aria-label="'+n+' level" data-level="'+i+'" type="number" min="1" max="100" step="1" value="'+lv(n)+'"><button data-step="'+i+':1" aria-label="Raise '+n+' by one level">+</button></div>'
  +'<button data-pin="'+i+'" aria-pressed="'+pinned+'" aria-label="Keep '+n+' in every suggested build" class="toggle small">'+(pinned?'Kept':'Keep')+'</button><button class="x" aria-label="Remove '+n+'" data-remove="'+i+'">✕</button></div>'
 }).join(''):'<div class="empty"><h3>Your pickaxe is empty</h3><p>Add an enchant below, or let the Build Explorer suggest a full build.</p><button class="primary" data-page="sim">Find a build</button></div>'
 $('add').disabled=a.length>=8;$('add').textContent=a.length>=8?'All 8 sockets are used':'+ Add enchant ('+Math.max(0,state.cap-used)+' weight free)'
 const support=a.filter(n=>rules[n])
 $('links').innerHTML='<h2>Synergy</h2><p class="hint">Which enchants have something to work with.</p>'+support.map(n=>{const t=targets(n,a);return '<div class="entry"><b>'+n+'</b><p'+(t.length?'':' class="warn"')+'>'+(t.length?rules[n][0]+': '+t.join(', '):'Nothing on your pickaxe works with it. Consider swapping it.')+'</p></div>'}).join('')+(support.length?'':'<p>No support enchants equipped.</p>')
 +a.flatMap(n=>wikiEnchant(n).clashes.filter(c=>a.includes(nameOf(c.id))).map(c=>'<div class="entry"><b>'+n+' and '+nameOf(c.id)+'</b><p class="warn">'+esc(c.why)+'</p></div>')).join('')
 $('saves').innerHTML='<h2>Saved builds</h2><p class="hint">Loading one uses your current enchant levels.</p>'+state.saves.map((s,i)=>'<div class="entry saved"><div><b>'+esc(s.goal||'Build')+' · P'+esc(s.prestige)+' '+esc(s.rank)+'</b><p>'+s.build.map(n=>esc(n)+' '+(s.lv[n]||s.level)).join(' · ')+'</p></div><button data-load="'+i+'">Load</button><button class="quiet" data-del="'+i+'">Delete</button></div>').join('')+(state.saves.length?'':'<p>Nothing saved yet.</p>')
 persist();setupBar()
 if(!$('builder').hidden){upgrades(live);const done=gives();duelView();return done}
}
let givesRun=0
async function gives(){
 const run=++givesRun,a=state.build,used=weight(a),ids=a.map(idOf).sort(),set=setup(),box=$('gives')
 const frame=body=>'<h2>What it gives you</h2><p class="hint">Simulated in '+set.title+', compared with plain mining.</p><div class="limit" data-tip="Going over your limit switches off every enchant, not just the last one." data-tiphead="Weight"><span>Weight <b>'+used+' of '+state.cap+'</b></span>'+meter(used,state.cap)+'</div>'+body
 $('contrib').hidden=$('petGain').hidden=!a.length
 if(!a.length){box.innerHTML=frame('<p>Add enchants to see results.</p>');return}
 if(!box.querySelector('.outcome'))box.innerHTML=frame('<p class="quietNote">Mining with your build…</p>')
 else box.classList.add('stale')
 try{
  const {v,luck}=await ask('stats','stats',{set,ids});if(run!==givesRun)return
  box.classList.remove('stale')
  box.innerHTML=frame('<div class="outcomes">'+goals.filter(g=>g.id!=='balanced'&&(g.id!=='map'||v.map>0)).map(g=>'<div class="outcome" style="--tone:'+g.color+'" data-tiphead="'+g.name+'" data-tip="'+esc(g.about)+' In a normal hour luck moves this by about '+big(luck.half[g.id])+(g.unit?' points':'')+' either way.">'+glyph(g.id)+'<b>'+amount(v[g.id],g)+'</b><span>'+g.label+'</span></div>').join('')+'</div>'+(luck.bar?'<p class="barNote">Turbo bar: about <b>'+luck.bar.avg+' hits</b> to fill.</p>':'')+'<button class="primary wide" data-page="sim">Find a better build</button>')
  if(!$('contrib').querySelector('table'))$('contrib').innerHTML='<h2>What each enchant adds</h2><p class="quietNote">Taking them off one at a time…</p>'
  const p=await ask('parts','parts',{set,ids});if(run!==givesRun)return
  builderPets(set,ids)
  const cols=goals.filter(g=>g.id!=='balanced'&&(g.id!=='map'||p.all.map>0))
  $('contrib').innerHTML='<h2>What each enchant adds</h2><p class="hint">The difference it makes compared with taking it off. Enchants that work together share credit, so the rows don’t add up to a total.</p><div class="scroll"><table class="parts"><thead><tr><th></th>'+cols.map(g=>'<th scope="col" data-tip="'+esc(g.about)+'" data-tiphead="'+g.name+'">'+g.name.replace(' maxing','').replace('Destructive','Broken').replace('Block','Kept')+'</th>').join('')+'</tr></thead><tbody>'
  +ids.map(id=>'<tr><th scope="row"><a class="plain" href="#wiki/enchants/'+id+'">'+nameOf(id)+'</a></th>'+cols.map(g=>{const d=p.all[g.id]-p.without[id][g.id],tiny=Math.abs(d)<Math.max(g.unit?.6:4,Math.abs(p.all[g.id]-(g.id==='kept'?1000:0))*.03);return '<td>'+(tiny?'<span class="none">·</span>':'<span class="'+(d>0?'gain':'loss')+'">'+(d>0?'+':'−')+big(Math.abs(d))+'</span>')+'</td>'}).join('')+'</tr>').join('')+'</tbody></table></div>'
 }catch(e){if(run===givesRun)box.innerHTML=frame('<p class="warn">The simulation stopped. '+esc(e.message.split('\n')[0])+'</p>')}
}
// ── What your build is for ── Picked with the build in the Build Explorer or Next Move, or by hand. Otherwise the app works it out (`purpose` in advise.js).
const buildKey=(ids=state.build.map(idOf))=>[...ids].sort().join()
function rememberGoal(ids,goal){const key=buildKey(ids),{[key]:_,...rest}=state.buildGoals||{};state.buildGoals=Object.fromEntries([...Object.entries(rest).slice(-39),[key,goal]])}
const moreOf={gems:'more gems per hour',xp:'more rank XP per hour',shards:'more shards per hour',turbo:'faster Turbo bar',kept:'more blocks kept per hour',map:'more map progress per hour',blocks:'more blocks broken per hour',procs:'more procs per hour',balanced:'more gems, shards and XP together'}
// ── Next upgrades ── The best use of your shards for the build on the pickaxe, and only for that one. Other builds and enchants belong on Next Move.
const upView={run:0,last:null,timer:0,edit:false,shown:null}
// When the shard number was last seen: in a dump, or typed by hand.
function shardSeen(){
 const dump=trackRows().findLast(o=>o.shards!=null)?.time||0,typed=state.shardTime||0
 return dump||typed?{time:Math.max(dump,typed),dump:dump>=typed}:null
}
function shardLine(){
 const seen=state.shards==null?null:shardSeen(),old=seen&&Date.now()-seen.time>36e5
 return '<div class="shardLine"><label>Your shards<input id="upShards" inputmode="decimal" autocomplete="off" placeholder="0" value="'+(state.shards?fmt(state.shards):'')+'"></label><p'+(old?' class="warn"':'')+'>'
 +(noModHome()?state.shards==null?'Type how many shards you have. Until then you see what to save for.':seen?'Typed by you, '+ago(seen.time)+'.'+(old?' Is it still right?':''):'Is it still right?':state.shards==null?'Join MineBounds with the mod and this fills in by itself, or type it here. Until then you see what to save for.':!seen?'Join MineBounds with the mod to update it.':(seen.dump?'From the game, ':'Typed by you, ')+ago(seen.time)+'.'+(old?' Join MineBounds with the mod for the newest number.':''))+'</p></div>'
}
function upgradeHead(goal){
 const g=goal&&goalOf(goal),said=state.buildGoals?.[buildKey()]
 return '<div class="line head"><h2>Next upgrades</h2>'+(!g?'':upView.edit?'<label class="inline">This build is for <select id="upGoal">'+goals.map(o=>'<option value="'+o.id+'"'+(o.id===goal?' selected':'')+'>'+o.name+'</option>').join('')+'</select></label>'
 :'<span class="purpose" style="--tone:'+g.color+'" data-tiphead="What this build is for" data-tip="'+(said?'You picked this goal with the build.':'Worked out from your enchants: this is the goal where the build comes closest to the best one for your levels.')+' The upgrades below are for this goal.">'+glyph(g.id)+g.name+' build</span><button class="link" data-up="edit" data-goal="'+goal+'">Not right?</button>')+'</div>'+shardLine()
}
const upWorkers=()=>Math.max(1,Math.min(3,(navigator.hardwareConcurrency||2)-1))
function upgrades(live=false){
 const box=$('upgrades'),run=++upView.run,quiet=live&&!!upView.shown;clearTimeout(upView.timer);if(!quiet)upView.last=upView.shown=null
 const here=()=>run===upView.run&&current==='builder',ids=state.build.map(idOf).sort();let goal=state.buildGoals?.[buildKey()]
 const draw=body=>{
  // Not over something you are typing.
  if(quiet&&busyIn(box)){upView.timer=setTimeout(()=>{if(here())draw(body)},1e3);return}
  const at=document.activeElement?.id;redraw(box,upgradeHead(goal)+body);if(['upGoal','upShards'].includes(at))$(at)?.focus({preventScroll:true})}
 if(!ids.length){upView.shown=null;return draw('<p>Put a build on your pickaxe first. <button class="link" data-page="sim">Find a build</button></p>')}
 if(weight(state.build)>state.cap){upView.shown=null;return draw('<p class="warn">Your build is over your weight limit, so none of its enchants work. Take something off first.</p>')}
 const {set,xpShare,turbo,slots,pool,lv:have}=nextInput(),step=(text,part)=>{if(here()&&$('upStep')){$('upStep').textContent=text+'…';$('upBar').style.width=Math.max(4,100*part)+'%'}}
 if(!quiet)draw('<p id="upStep">Working out the best use of your shards…</p><div class="meter"><i id="upBar" style="width:4%"></i></div>')
 upView.going=run
 // Every click on a level asks again, so wait until the clicking stops.
 upView.timer=setTimeout(async()=>{
  try{
   if(!goal){goal=(await ask('up0','purpose',{set,ids,pool:pool.filter(id=>have[id]>0)})).goal;if(!here())return;if(!quiet)draw($('upStep').outerHTML+box.querySelector('.meter').outerHTML)}
   const q={set,ids,goal,xpShare,turbo,slots,gear:pickNow().gear},open=ids.filter(id=>set.lv[id]<100),lanes=Math.min(upWorkers(),open.length),curves={}
   if(!open.length)return draw('<p>Every enchant on this pickaxe is at level 100. <button class="link" data-page="next">See Next Move</button></p>')
   step('Playing every level in the simulated mine',.1)
   let done=0;await Promise.all(Array.from({length:lanes},async(_,i)=>{for(let k=i;k<open.length;k+=lanes){Object.assign(curves,await ask('up'+i,'curves',{q,only:[open[k]]}));if(!here())return;step('Playing every level in the simulated mine',.1+.5*++done/open.length)}}))
   if(!here())return
   const at=+state.shards||0,r=await ask('up0','raise',{...q,curves:Object.fromEntries(open.map(id=>[id,curves[id]])),shards:at},s=>step(s.text,s.part))
   if(here()){upView.shown={r,at,have:+state.shards||0,draw};const by=upView.shown.have-at;showUpgrade(by?{...r,left:r.left+by,save:r.save&&{...r.save,short:Math.max(0,r.save.short-by)}}:r,draw)}
  }catch(e){if(here()&&!quiet)draw('<p class="warn">That didn’t work. '+esc(e.message.split('\n')[0])+'</p><button data-up="again">Try again</button>')}
  finally{if(upView.going===run)upView.going=0}
 },500)
}
function showUpgrade(r,draw){
 const have=+state.shards||0,unit=moreOf[r.goal],[first,...rest]=r.buy,s=r.save,seen=shardSeen(),name=enchantName
 upView.last={shards:r.buy}
 const wait=s?fmt(s.short)+' more shards, '+hoursText(s.short/(r.income.shards*realFactors().shards)):''
 const one=r.one,sum=plus(r.percent),plan=!first?'':rest.length?one&&one.percent>r.percent+.1?'All of it in '+name(one.id)+' would give '+plus(one.percent)+' right away instead of '+sum+', but this way your next step comes sooner and you earn more overall.':one&&one.percent>r.percent-.15?'Putting everything into '+name(one.id)+' gives about the same right away ('+plus(one.percent)+' against '+sum+').':'Spreading your shards beats maxing one enchant here: '+sum+' together'+(one?', against '+plus(one.percent)+' with all of it in '+name(one.id):'')+'.'
  :r.choice?'Putting them into '+name(first.id)+' does more here than spreading them out.':''
 const keep=s&&r.spare?(first?'Keep the rest. ':'')+'Saving for '+levelName(s.id,s.to)+' is worth more than buying something smaller now.':''
 const chip=r.flips.length?trustChip('guess','With other values for “'+r.flips.join('”, “')+'”, which the wiki does not publish, another choice would be as good.'):r.close?trustChip('close','Starting with '+levelName(r.close.id,r.close.to)+' is nearly as good.'):trustChip('sure','It stays ahead of the other ways to spend your shards, whatever the wiki’s open values turn out to be.')
 const list=[...rest.map(o=>'<li>'+icon(name(o.id))+'<span>Then '+levelName(o.id,o.to)+' <small>'+fmt(o.cost)+' shards</small></span><em>'+plus(o.percent)+'</em></li>'),...(first&&s?['<li>'+icon(name(s.id))+'<span>Then save for '+levelName(s.id,s.to)+' <small>'+wait+'</small></span><em>'+plus(s.percent)+'</em></li>']:[])].join('')
 const more='<p>Every tenth level of every enchant on this pickaxe was played in the simulated mine. Then all ways to spend your shards were compared, spread out and all in one, by what you earn while you find the next 250,000 shards or more. The best ones were played again.</p><p>The gains count per hour of mining, with your pickaxe and Turbo upgrade.</p>'
 const short=first&&seen?.dump&&r.left<roundStep(have)/2?' The game rounds your shards, so you may be a few short.':''
 const card=first?{art:icon(name(first.id)),tag:'Best for this build',title:'Raise '+levelName(first.id,first.to),why:'Costs '+fmt(first.cost)+' of your '+fmt(have)+' shards.'+(rest.length?'':' You keep '+fmt(r.left)+'.')+questText(first)+short,gain:plus(first.percent),button:'<button data-next="shard">I bought it</button>'}
 :s?{art:icon(name(s.id)),tag:'Best for this build',title:'Save for '+levelName(s.id,s.to),why:'You need '+wait+'.',gain:plus(s.percent)}
 :{art:glyph('shards'),tag:'Best for this build',title:'Keep your shards for now',why:'No level of the enchants on this pickaxe clearly helps this goal.'}
 draw('<div id="upBest">'+moveCard({...card,unit,trust:first||s?chip:'',extra:blankNote(state.build.map(idOf))+(list?'<ol class="then">'+list+'</ol>':'')+[plan,keep].filter(Boolean).map(t=>'<p>'+t+'</p>').join(''),more:first||s?more:''},'best ')+'</div>'
 +(state.turboTier==null?'<p class="warn">Your Turbo upgrade isn’t set, so the app thinks you have none. <button class="link" data-setup>Set it</button></p>':'')
 +'<p class="hint upElse">Only about the enchants on this pickaxe. Other builds and enchants are on <button class="link" data-page="next">Next Move</button></p>')
}
function initUpgrades(){
 $('upgrades').onchange=e=>{
  const el=e.target
  if(el.id==='upGoal'){rememberGoal(state.build.map(idOf),el.value);upView.edit=false}
  else if(el.id==='upShards'){
   const v=el.value.trim()?readAmount(el.value):0
   if(v==null){say('Type a number, such as 120000 or 120k.');el.value='';el.focus();return}
   state.shards=v;state.shardTime=Date.now()
  }else return
  persist();upgrades()
 }
 $('upgrades').onclick=e=>{
  const b=e.target.closest('[data-next],[data-up]');if(!b)return
  if(b.dataset.next)return nextDo(b.dataset.next,upView.last)
  if(b.dataset.up==='edit'){upView.edit=true;const at=$('upgrades').querySelector('.head'),box=document.createElement('div');box.innerHTML=upgradeHead(b.dataset.goal);at.replaceWith(box.firstChild);$('upGoal').focus()}
  else upgrades()
 }
}
