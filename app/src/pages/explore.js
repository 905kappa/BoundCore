// The Build Explorer: goals, filters, ranked builds and the detail view.
const goals=[
 {id:'gems',name:'Gem maxing',color:'#5fdccb',short:'Most gems per hour',label:'more gems than plain mining',unit:'%',about:'Ranks builds by gems per hour of mining: drops you sell, instant sales, set rewards and blast loot you actually pick up. Turbo counts, because you break more blocks while it runs.'},
 {id:'blocks',name:'Destructive maxing',color:'#f29a6b',short:'Biggest explosions',label:'extra blocks broken per hour',unit:'',about:'Ranks builds by blocks your enchants destroy per hour of mining, including those that crumble.'},
 {id:'procs',name:'Proc maxing',color:'#b9a2f7',short:'Something always firing',label:'procs per hour',unit:'',about:'Ranks builds by how often enchants go off per hour of mining. Repeats from Rewind and copies from Cascade are not counted.'},
 {id:'kept',name:'Block maxing',color:'#82b5f8',short:'Fullest backpack',label:'blocks kept per hour',unit:'',about:'Ranks builds by blocks that end up in your backpack per hour of mining: your own hits, extra copies and blast drops you pick up.'},
 {id:'turbo',name:'Turbo maxing',color:'#ee8fbd',short:'Fastest Turbo bar',label:'faster Turbo charge',unit:'%',about:'Ranks builds by how much faster the Turbo bar fills than with plain mining.'},
 {id:'shards',name:'Shard maxing',color:'#8ea2ff',short:'Biggest shard finds',label:'more shards per hour',unit:'%',about:'Ranks builds by shards per hour of mining. Only blocks you mine by hand find shards, and with more Turbo you mine more of them.'},
 {id:'xp',name:'XP maxing',color:'#a6d66f',short:'Fastest rank-ups',label:'more rank XP per hour',unit:'%',about:'Ranks builds by rank XP per hour of mining. Turbo counts, because you break more blocks while it runs. An exploded block gives 30% of the XP of one you mine yourself, a crumbled one 3%.'},
 {id:'balanced',name:'Balanced',color:'#cfd6d8',short:'A bit of everything',label:'of 100 balance points',unit:'',about:'Scores gems, Turbo, shards and XP per block against the best build for each. Every one counts for 25 points.'},
 {id:'map',name:'Treasure maxing',color:'#e8c261',short:'Fastest treasure maps',label:'extra map progress per hour',unit:'',about:'Ranks builds by extra progress on your active treasure map per hour of mining. Added because Treasure Hunter makes this a goal of its own.'}
]
const goalOf=id=>goals.find(g=>g.id===id)
// Pixel glyphs in the style of the gem logo.
const glyphs={
 gems:['..xxxxx..','.xx...xx.','xxxxxxxxx','.x.x.x.x.','..x.x.x..','...xxx...','....x....'],
 blocks:['x...x...x','.x..x..x.','...xxx...','xx.xxx.xx','...xxx...','.x..x..x.','x...x...x'],
 procs:['....x....','....x....','...xxx...','xxxxxxxxx','...xxx...','....x....','....x....'],
 kept:['.xxxxxxx.','.x..x..x.','.x..x..x.','.xxxxxxx.','.x..x..x.','.x..x..x.','.xxxxxxx.'],
 turbo:['.....xx..','....xx...','...xx....','..xxxxx..','....xx...','...xx....','..xx.....'],
 shards:['....x....','...xx.x..','...xx.xx.','.x.xx.xx.','.xxxx.xx.','.xxxxxxx.','..xxxxx..'],
 xp:['....x....','...xxx...','..xxxxx..','.xx.x.xx.','....x....','....x....','....x....'],
 balanced:['....x....','.xxxxxxx.','.x..x..x.','xxx.x.xxx','xxx.x.xxx','....x....','..xxxxx..'],
 map:['xx.xxx.xx','x.x.x.x.x','x...x...x','x.x.x.x.x','x..xxx..x','x...x...x','xx.xxx.xx']
}
const glyph=id=>'<svg viewBox="0 0 9 7" shape-rendering="crispEdges" aria-hidden="true">'+glyphs[id].map((r,y)=>[...r].map((c,x)=>c==='x'?'<rect x="'+x+'" y="'+y+'" width="1" height="1"/>':'').join('')).join('')+'</svg>'
// Odds or effects the wiki does not publish, or that pay nothing the goals count. Only used when you ask for them.
const neverSuggested=['lucky_break','materialist','revitalize']
const view={goal:'gems',cap:null,easy:false,must:[],avoid:[],pick:0,compare:false,max:false,result:null,base:null,busy:false,run:0}
const big=n=>Math.abs(n)>=100?fmt(Math.round(n)):fmt(+n.toFixed(1))
// What is on the page: your levels, or the same builds with every enchant at the top level.
const topLevel=WIKI.rules.price.max
const shown=()=>view.max&&view.result.max||view.result
const amount=(v,g)=>(g.unit&&v>0?'+':'')+big(v)+g.unit
const enchantName=id=>nameOf(id)
function searchSetup(){
 const must=[...new Set([...view.must,...state.pins.map(idOf)])].filter(id=>allowed(get(nameOf(id)))&&state.lv[nameOf(id)]!==0)
 const pool=data.filter(candidate).map(x=>x.id).filter(id=>!neverSuggested.includes(id)&&!view.avoid.includes(id)&&!(view.easy&&gameData().enchants[id].manual))
 return setup({cap:view.cap??+state.cap,must,pool})
}
function goalTabs(){
 $('goals').innerHTML=goals.map(g=>'<button data-goal="'+g.id+'" aria-pressed="'+(g.id===view.goal)+'" style="--tone:'+g.color+'" data-tip="'+esc(g.about)+'" data-tiphead="'+g.name+'">'+glyph(g.id)+'<b>'+g.name+'</b><span>'+g.short+'</span></button>').join('')
}
function filterBar(){
 const cap=view.cap??+state.cap,caps=[...new Set([...capacities.map(c=>c[0]).filter(Boolean),+state.cap,cap])].sort((a,b)=>a-b)
 const chip=(id,kind)=>'<button class="chip" data-drop="'+kind+':'+id+'" aria-label="Remove '+enchantName(id)+' from this filter">'+icon(nameOf(id))+enchantName(id)+' ✕</button>'
 const choose=(kind,label)=>'<select data-choose="'+kind+'" aria-label="'+label+'"><option value="">'+label+'</option>'+data.filter(x=>candidate(x)&&!view.must.includes(x.id)&&!view.avoid.includes(x.id)).map(x=>x.name).sort().map(n=>'<option value="'+idOf(n)+'">'+n+'</option>').join('')+'</select>'
 $('filters').innerHTML='<select id="capPick" aria-label="Weight limit">'+caps.map(w=>'<option value="'+w+'"'+(w===cap?' selected':'')+'>'+w+' weight'+(w===+state.cap?' (yours)':' · '+(capacities.find(c=>c[0]===w)?.[1]||'')).replace(/ \(unavailable\)/,'')+'</option>').join('')+'</select>'
 +'<button class="toggle" id="easy" aria-pressed="'+view.easy+'">No timing needed</button>'
 +'<button class="toggle" id="onlyMine" aria-pressed="'+!!state.onlyOwned+'">Only levels I entered</button>'
 +choose('must','Must have…')+choose('avoid','Leave out…')
 +state.pins.map(n=>'<span class="chip kept" data-tip="You set this to Keep in the Pickaxe Builder. Change it there." data-tiphead="Kept">'+icon(n)+n+' · kept</span>').join('')+view.must.map(id=>chip(id,'must')).join('')+view.avoid.map(id=>chip(id,'avoid').replace('class="chip"','class="chip out"')).join('')
}
const swapLine=(more,less)=>more&&less?'<em>'+more+'</em> instead of '+less:more?'Also <em>'+more+'</em>':'Same without '+less
// What a build adds to or drops from the best one, so the list shows differences at a glance.
const kitLine=(b,first)=>'<small>'+(b===first?b.ids.map(enchantName).join(', '):swapLine(b.ids.filter(id=>!first.ids.includes(id)).map(enchantName).join(', '),first.ids.filter(id=>!b.ids.includes(id)).map(enchantName).join(', ')))+'</small>'
// Which enchants carry a build, from the fast estimate. Good enough for a name.
function carriers(set,ids,goal,best){
 const c=planner.context(set),full=planner.estimate(ids,c),all=planner.score(full,goal,best),rest=planner.tie(full,goal)
 return ids.map(id=>{const v=planner.estimate(ids.filter(o=>o!==id),c);return {id,loss:all-planner.score(v,goal,best),tie:rest-planner.tie(v,goal)}}).sort((a,b)=>Math.abs(b.loss-a.loss)>1e-6?b.loss-a.loss:b.tie-a.tie)
}
function buildTitle(set,b,goal,best,taken){
 const all=carriers(set,b.ids,goal,best),work=all.filter(o=>!gameData().enchants[o.id].support),order=(work.length?work:all).map(o=>enchantName(o.id))
 for(const second of order.slice(1)){const t=order[0]+' + '+second;if(!taken.has(t)){taken.add(t);return t}}
 return order.slice(0,3).join(' + ')
}
const sameBuild=(ids,names)=>ids.length===names.length&&ids.every(id=>names.includes(nameOf(id)))
// ── Builds stay until you ask for new ones ── A player couldn't look at them in peace: with the mod, every new level or price started the search over.
const keepsBuilds=()=>view.busy||!!view.result?.builds.length
const setupParts=[['your levels',s=>s.lv],['your mutations',s=>s.mut],['your pickaxe',s=>[s.cap,s.cobalt,s.clock,s.bar]],['your mine',s=>s.letter],['which enchants you can use',s=>[s.must,s.pool]],['your store rank',s=>s.sell],['block prices',s=>[s.market,s.mine]]]
// What is different now from when the builds on the page were made. The mine brings its own prices.
function sinceBuilds(){
 const was=view.base,now=searchSetup(),out=setupParts.filter(([,of])=>JSON.stringify(of(was))!==JSON.stringify(of(now))).map(([name])=>name)
 return out.includes('your mine')?out.filter(n=>n!=='block prices'):out
}
// The line is always there with builds, so it never pushes them down when something changes.
function buildNews(){
 const box=$('buildNews'),on=!!view.result?.builds.length&&!view.busy;box.hidden=!on;if(!on)return
 const parts=sinceBuilds(),text=parts.length?'<b>Changed since these builds:</b> '+listText(parts)+'.':'These builds are up to date.',html='<p>'+text+'</p><button data-refresh'+(parts.length?'':' disabled')+'>Refresh builds</button>'
 if(box.shows===html)return
 box.shows=html;box.className=parts.length?'moved':'';box.innerHTML=html
}
// What you change yourself by putting a build on your pickaxe is no news.
function quietly(change){const calm=!!view.result&&!sinceBuilds().length;change();if(calm)view.base=searchSetup()}
// Opening the page again. Your builds are still there; only what is on your pickaxe may be different.
function openExplorer(){
 if(!keepsBuilds())return explore()
 goalTabs();filterBar();buildNews()
 if(view.result&&$('detail'))view.compare?compareBuilds():showDetail()
}
async function explore(){
 drew('sim');goalTabs();filterBar()
 const run=++view.run,set=searchSetup(),g=goalOf(view.goal),current=state.build.map(idOf).sort(),fits=planner.weigh(current,set)<=set.cap&&current.length
 const box=$('results');view.result=null;view.busy=false;buildNews()
 if(!set.pool.length&&!set.must.length){box.innerHTML='<div class="card empty"><h2>Nothing to build with yet</h2><p>None of your enchants pass these filters. Enter some levels, or turn off “Only levels I entered”.</p><button class="primary" data-page="library">Enter my levels</button></div>';return}
 if(set.must.length>8||planner.weigh(set.must,set)>set.cap){box.innerHTML='<div class="card empty"><h2>Those must-haves don’t fit</h2><p>They weigh '+planner.weigh(set.must,set)+' and use '+set.must.length+' sockets. Your limit is '+set.cap+' weight and 8 sockets.</p></div>';return}
 view.busy=true
 const wait=setTimeout(()=>{if(run===view.run)box.innerHTML='<div class="card working" style="--tone:'+g.color+'"><h2>Simulating builds for '+g.name.toLowerCase()+'</h2><p id="progress">Trying enchant combinations…</p><div class="meter"><i id="progressBar" style="width:4%"></i></div></div>'},120)
 try{
  const r=await ask('search','search',{set,goal:view.goal,current:fits?current:[]},s=>{if(run!==view.run||!$('progress'))return;$('progress').textContent='Playing build '+s.done+' in the simulated mine…';$('progressBar').style.width=Math.min(100,100*s.done/s.all)+'%'})
  clearTimeout(wait);if(run!==view.run)return
  view.busy=false;view.base=set;view.result={...r,set,goal:view.goal};view.pick=0
  const taken=new Set;r.builds.forEach(b=>b.title=buildTitle(set,b,view.goal,r.best,taken))
  showResults();buildNews()
 }catch(e){clearTimeout(wait);if(run!==view.run)return;view.busy=false;box.innerHTML='<div class="card empty"><h2>The simulation stopped</h2><p>'+esc(e.message.split('\n')[0])+'</p><button data-again>Try again</button></div>'}
}
function levelBar(){
 const m=view.max&&view.result.max,g=goalOf(view.goal);let text='What these builds give you today, with your own levels.'
 if(view.max){
  text='<b>Not what you get today.</b> The same builds with every enchant at level '+topLevel+', your weight limit and your mine.'
  if(m){
   const own=m.builds.filter(b=>!b.extra),lead=own.reduce((a,b)=>b.s>a.s?b:a),extra=m.builds.find(b=>b.extra),n=own.indexOf(lead)+1
   text+=' '+(extra?'At that level a different build comes out on top. It is the last one in the list.':own[0].s>=lead.s-Math.abs(lead.s)*.02?'Your best build today is still the best one the app found'+(n>1?', level with build '+n:'')+'.':'At that level build '+n+' comes out on top.')
  }
 }
 return '<div class="levelBar'+(view.max?' far':'')+'" style="--tone:'+g.color+'"><div role="group" aria-label="Enchant levels"><button data-max="" aria-pressed="'+!view.max+'">Right now</button><button data-max="1" aria-pressed="'+view.max+'">Max level</button></div><p>'+text+'</p></div>'
}
async function loadMax(){
 const r=view.result,run=view.run,box=$('results'),g=goalOf(r.goal),set={...r.set,lv:Object.fromEntries(Object.keys(r.set.lv).map(id=>[id,topLevel]))},here=()=>run===view.run&&view.result===r
 box.innerHTML=levelBar()+'<div class="card working" style="--tone:'+g.color+'"><h2>Raising every enchant to level '+topLevel+'</h2><p id="progress">Trying enchant combinations…</p><div class="meter"><i id="progressBar" style="width:4%"></i></div></div>'
 try{
  const m=await ask('search','max',{set,now:r.set,goal:r.goal,builds:r.builds.map(b=>b.ids)},s=>{if(!here()||!$('progress'))return;$('progress').textContent='Playing build '+s.done+' in the simulated mine…';$('progressBar').style.width=Math.min(100,100*s.done/s.all)+'%'})
  if(!here())return
  const taken=new Set(r.builds.map(b=>b.title)),builds=m.rows.map((o,i)=>({...o,title:r.builds[i].title,before:r.builds[i].v,was:r.builds[i].s}))
  if(m.extra)builds.push({...m.extra,extra:true,was:planner.score(m.extra.before,r.goal,r.best),title:buildTitle(set,m.extra,r.goal,m.best,taken)})
  r.max={...m,builds,set,goal:r.goal,now:r.set}
  if(view.max)showResults()
 }catch(e){if(here()&&view.max)box.innerHTML=levelBar()+'<div class="card empty"><h2>The simulation stopped</h2><p>'+esc(e.message.split('\n')[0])+'</p><button data-again>Try again</button></div>'}
}
// What it costs to bring a build from your levels to the top.
const maxPrice=(ids,from)=>ids.reduce((s,id)=>s+(from[id]<topLevel?wikiCost(WIKI.rules.price,enchantById.get(id).tier,from[id],topLevel,slotsOf(id)):0),0)
function showResults(){
 const now=view.result.builds,g=goalOf(view.goal),box=$('results')
 if(!now.length||now[0].s<=.05&&view.goal!=='kept'){box.innerHTML='<div class="card empty"><h2>No build helps with this goal yet</h2><p>Nothing you have unlocked raises it at this rank'+(state.mine==='Millennium'?', and explosions are switched off in the Millennium Mine':'')+'. Try another goal or a higher weight limit.</p></div>';return}
 if(view.max&&!view.result.max)return loadMax()
 const {builds,tested,simulated}=shown(),top=Math.max(...builds.map(b=>b.s)),before=view.max&&g.id!=='balanced'
 box.innerHTML=levelBar()+'<div class="explorer" style="--tone:'+g.color+'"><div class="ranking"><div class="line"><h2>'+(view.max?'At max level':'Best builds')+'</h2><button class="link" id="compareToggle" aria-pressed="'+view.compare+'">'+(view.compare?'Back to details':'Compare side by side')+'</button></div>'
 +builds.map((b,i)=>(b.extra?'<p class="extraBuild">Best at max level, but not today</p>':'')+'<button class="build" data-pick="'+i+'" aria-pressed="'+(i===view.pick&&!view.compare)+'"><span class="place">'+(b.extra?'★':i+1)+'</span><span class="what"><b>'+b.title+'</b><span class="icons">'+b.ids.map(id=>icon(enchantName(id))).join('')+'</span>'+kitLine(b,builds[0])+'</span><span class="score"><b>'+amount(b.s,g)+'</b><small>'+(before?'now '+amount(b.was,g):b.cost+' weight')+'</small></span>'+sideStats(b.v,g.id)+'<i style="width:'+Math.max(2,100*b.s/top)+'%"></i></button>').join('')
 +'<p class="note" data-tip="The fast estimate sifts all combinations. The best ones are then mined for 9,000 to 36,000 hits each in a simulated pit of 131,000 blocks. Treat builds within about 2% of each other as a tie. When it is that close, the build that does more for gems, Turbo, shards and XP comes first." data-tiphead="How builds are found">Checked '+fmt(tested)+' combinations and simulated the best '+simulated+'.</p></div><div id="detail"></div></div>'
 return view.compare?compareBuilds():showDetail()
}
const roleOf=id=>gameData().enchants[id]
function reasons(b,set){
 const g=view.goal,list=carriers(set,b.ids,g,shown().best),rows=[]
 const does=list.filter(o=>!roleOf(o.id).support&&o.loss>0),help=list.filter(o=>roleOf(o.id).support&&o.loss>0),rest=list.filter(o=>o.loss<=0)
 if(does.length)rows.push(['Does the work',does.map(o=>o.id)])
 if(help.length)rows.push(['Makes it stronger',help.map(o=>o.id)])
 if(rest.length)rows.push([g==='shards'||g==='turbo'||g==='map'?'Helps your other stats':'Adds a little',rest.map(o=>o.id)])
 const pairs=[]
 for(const a of b.ids)for(const p of enchantById.get(a).partners)if(b.ids.includes(p.id)&&!pairs.some(q=>q.a===p.id&&q.b===a))pairs.push({a,b:p.id,why:p.why})
 return {rows,pairs:pairs.slice(0,4)}
}
// Every stat a build changes, not only the goal it is ranked by. Plain mining keeps every block too, so that one counts from there.
const gain=(v,g)=>v[g.id]-(g.id==='kept'?v.plain:0)
const changes=(v,g)=>Math.abs(gain(v,g))>=(g.unit?.5:v.plain*.003)
const statWord={gems:'gems',blocks:'broken',procs:'procs',kept:'kept',turbo:'Turbo',shards:'shards',xp:'XP',map:'map'}
const statGoals=goals.filter(g=>g.id!=='balanced')
const statTip=g=>' style="--tone:'+g.color+'" data-tiphead="'+g.name+'" data-tip="'+esc(g.label.charAt(0).toUpperCase()+g.label.slice(1)+'. '+g.about)+'"'
const sideStats=(v,goal)=>'<span class="chips">'+statGoals.filter(g=>g.id!==goal&&changes(v,g)).map(g=>'<span'+statTip(g)+'>'+glyph(g.id)+(g.id==='kept'?big(v.kept):(gain(v,g)>0&&g.id!=='procs'?'+':'')+big(v[g.id])+g.unit)+' '+statWord[g.id]+'</span>').join('')+'</span>'
const allStats=(v,goal,before)=>'<div class="statGrid">'+statGoals.map(g=>'<div class="'+(g.id===goal?'goal':changes(v,g)?'':'flat')+'"'+statTip(g)+'>'+glyph(g.id)+'<b>'+amount(v[g.id],g)+'</b><span>'+g.label+(before?'<br>now '+amount(before[g.id],g):'')+'</span></div>').join('')+'</div>'
const kitLink=id=>'<a class="plain" href="#wiki/enchants/'+id+'">'+enchantName(id)+'</a>'
// Their wiki notes describe value, not something to do while mining.
const notPlay=new Set(['affinity','archaeologist','cavern_maker','chain_bomb','expansion','fortune','numeration','overclock','recycle','refine','reforge','revitalize','rabbits_foot','speculator','stacked_dice','synthesize','top_up','treasure_hunter','tuner'])
function plays(b){
 const order=carriers(shown().set,b.ids,view.goal,shown().best).map(o=>o.id),out=[]
 for(const id of order){if(notPlay.has(id))continue;const t=enchantById.get(id).tips?.[0];if(t)out.push([id,t]);if(out.length===3)break}
 return out
}
function bandView(b,g,d){
 // The wide band is unpublished game values, the narrow one is luck over an hour, the line is the estimate.
 const s=b.s,luck=g.id==='balanced'||g.id==='shards'?0:d.luck.half[g.id],lo=s+d.margin.low,hi=s+d.margin.high,min=Math.min(lo,s-luck),max=Math.max(hi,s+luck),pad=(max-min)*.25||1,a=min-pad,w=max-min+2*pad,x=v=>(100*(v-a)/w).toFixed(2)+'%',wide=v=>(100*v/w).toFixed(2)+'%'
 const unsure=hi-lo>Math.max(.05,s*.01)
 return '<div class="band" role="img" aria-label="Estimate '+amount(s,g)+', typical hour '+amount(s-luck,g)+' to '+amount(s+luck,g)+'"><i class="maybe" style="left:'+x(lo)+';width:'+wide(hi-lo)+'"></i><i class="luck" style="left:'+x(s-luck)+';width:'+wide(2*luck)+'"></i><i class="mid" style="left:'+x(s)+'"></i></div>'
 +'<ul class="spread">'+(g.id==='shards'?'<li><i class="sure"></i><span>Finding shards takes luck too, but the wiki doesn’t publish how often it happens. This is the long-run average.</span></li>':luck?'<li><i class="luck"></i><span><b>'+amount(Math.max(0,s-luck),g)+' to '+amount(s+luck,g)+'</b> in a normal hour. That is luck: 8 of 10 hours land in here.</span></li>':'')
 +(unsure?'<li><i class="maybe"></i><span><b>'+amount(Math.max(0,lo),g)+' to '+amount(hi,g)+'</b> if '+(d.margin.parts.length>1?'values':'a value')+' the wiki doesn’t publish '+(d.margin.parts.length>1?'are':'is')+' different from our reading: '+d.margin.parts.map(p=>p.label.charAt(0).toLowerCase()+p.label.slice(1)).join(', ')+'.</span></li>':'<li><i class="sure"></i><span>No value missing from the wiki changes this result noticeably.</span></li>')+'</ul>'
}
// The most blocks one proc can break at a level, in solid rock. The parts come from the wiki; explore.test.cjs checks them against its table for levels 1 and 100.
const wikiAt=(e,key,l)=>{const s=e.stats.find(s=>s.id===key);return s.fixed??(s.steps?s.steps.findLast(([n])=>l>=n)[1]:s.as==='count'?Math.floor(s.base+s.perLevel*(l-1)+s.everyTen*Math.floor(l/10)+1e-9):s.base+s.perLevel*(l-1)+s.everyTen*Math.floor(l/10))}
const mostParts={arc:['bounces_blocks_broken_per_arc',n=>n],black_hole:['blocks_consumed',n=>n],bore:['max_distance',n=>9*n],byte:['swing_actions',n=>7*n],chain_bomb:['placed_bombs',n=>122*n],combo_breaker:['max_combo',n=>80*n],link:['max_distance',n=>9*n],
 mystic_projection:['pickaxes',n=>8*n],pressure_point:['points_pressure_points_per_proc',n=>33*n],pulse:['repeats_after_the_first_blast',n=>147*(n+1)],scatter_mine:['extra_blocks',n=>n],strip_mine:['length_blocks',n=>2*n],vein_mine:['max_blocks',n=>n-1]}
function mostBlocks(e,l){
 if(!e.explosion)return 0
 if(e.id==='cavern_maker')return 4*wikiAt(e,'length',l)*wikiAt(e,'width',l)-1
 if(e.id==='x_mine')return (28*wikiAt(e,'length_of_the_arms',l)-35)*wikiAt(e,'depth_layers',l)-1
 const p=mostParts[e.id];if(p)return p[1](wikiAt(e,p[0],l))
 // The size of the others never changes. Hot Streak has no maximum, because every repeat can repeat.
 return e.explosion.blocks[0]===e.explosion.blocks[1]?e.explosion.blocks[0]:0
}
// The wish: say what the explosions of a build give at most, and say that it is the maximum. The ranking keeps using what the simulation really breaks.
function mostHtml(b,set){
 const lv=id=>set.lv[id],find=id=>WIKI.enchants.find(e=>e.id===id),part=(id,key)=>b.ids.includes(id)?wikiAt(find(id),key,lv(id)):0
 const dice=1+part('stacked_dice','chance_bonus')/100,again=part('rewind','proc_chance_to_repeat')
 const rows=b.ids.map(find).map(e=>({e,most:mostBlocks(e,lv(e.id))})).filter(o=>o.most).map(({e,most})=>{
  const c=e.stats.find(s=>s.id==='proc_chance_per_block'),q=(c.fixed!=null?c.fixed/100:wikiAt(e,c.id,lv(e.id)))*dice*(WIKI.rules.repeatable.includes(e.id)?1+again:1)
  return {id:e.id,most,procs:1000*q,all:1000*q*most}
 }).sort((x,y)=>y.all-x.all)
 if(!rows.length)return ''
 const n=v=>fmt(v>=100?Math.round(v/10)*10:Math.round(v)),all=rows.reduce((t,o)=>t+o.all,0),real=b.v.blocksHit
 return '<h3 class="cap">Extra blocks from procs <span>at most</span></h3><ul class="pairings mostBlocks">'+rows.map(o=>'<li>'+kitLink(o.id)+'<span><b>Up to '+fmt(o.most)+' blocks</b> each time. It procs about '+(o.procs<10?+o.procs.toFixed(1):Math.round(o.procs))+' times in 1,000 blocks you mine by hand.</span></li>').join('')+'</ul>'
 +'<p class="hint">'+(all>real?'Together at most about <b>'+n(all)+'</b> extra blocks for every 1,000 you mine by hand. The simulation expects about <b>'+n(real)+'</b>, because blasts also hit spots that are already empty. ':'')+'Some of them crumble, so you keep fewer.</p>'
}
let detailRun=0
function priceLine(ids,far){
 const sum=maxPrice(ids,far.lv),blank=ids.filter(id=>state.lv[nameOf(id)]==null).map(enchantName);if(!sum)return ''
 return '<p class="hint maxPrice">Raising all of them from your levels to '+topLevel+' costs <b>'+fmt(sum)+' shards</b>.'+(ids.some(id=>slotsOf(id))?' Mutated enchants also need hand-mined blocks before every level.':'')+(blank.length?' You haven’t entered a level for '+listText(blank)+', so '+(blank.length>1?'they count':'it counts')+' as level '+state.level+'.':'')+'</p>'
}
async function showDetail(){
 const r=shown(),far=r.now,b=r.builds[view.pick],g=goalOf(view.goal),set=r.set,box=$('detail'),run=++detailRun,mine=sameBuild(b.ids,state.build),why=reasons(b,set)
 // The same sum as Next Move: pickaxe speed, Turbo and, once the Mining log knows it, what you really earn. Another weight limit means that pickaxe.
 const gear=pickFor(set.cap).gear,hour=(v,set)=>fmt(Math.round(planner.rates(v,set,gear,turboSteps[+state.turboTier||0]).gems*realFactors().gems/100)*100),hourly=hour(b.v,set)
 const oc=b.ids.includes('overclock')?mutValue('Overclock',set.lv.overclock,1):0
 const tile=id=>'<button class="tile" data-info="'+id+'" data-lv="'+(set.lv[id]+(roleOf(id).support?0:oc))+'">'+icon(nameOf(id))+'<span><b>'+enchantName(id)+'</b><small>Level '+set.lv[id]+(far&&far.lv[id]<set.lv[id]?', now '+far.lv[id]:'')+(oc&&!roleOf(id).support?' <em>+'+oc+'</em>':'')+' · '+weight([nameOf(id)])+' weight</small></span><span class="share" data-share="'+id+'"></span></button>'
 box.innerHTML='<div class="card detail"><div class="line head"><div><h2>'+b.title+'</h2><p>'+(far?b.extra?'Best for '+g.name.toLowerCase()+' at max level':'Build '+(view.pick+1)+' with every enchant at level '+topLevel:view.pick?'Alternative '+view.pick:'Best for '+g.name.toLowerCase())+(mine?' · on your pickaxe now':'')+'</p></div>'+(far?'':'<button class="primary" id="apply"'+(mine&&set.cap===+state.cap?' disabled':'')+'>'+(mine&&set.cap===+state.cap?'Equipped':'Use this build')+'</button>')+'</div>'
 +'<div class="headline"><strong>'+amount(b.s,g)+'</strong><span>'+g.label+(far?g.id==='balanced'?', against the best builds at max level':', now '+amount(b.was,g):'')+(g.id==='gems'?'<br><b data-tip="Nonstop mining with your pickaxe’s speed and Turbo upgrade, about '+fmt(+planner.average(set.mine).toFixed(2))+' gems for a block you mine by hand.'+(knowsReal('gems')?' Matched to what your Mining log says you really earn.':' '+(storeRank()?'Your '+storeRank().name+' rank is counted, but pauses, pets and bankers are not':'Pauses and selling bonuses are not included')+', so expect less until your Mining log knows your real speed.')+'" data-tiphead="Gems an hour">About '+hourly+' gems an hour</b> in '+set.title+(far?', now about '+hour(b.before,far):''):'')+'</span></div><div id="bands"><p class="quietNote">Working out how much luck matters…</p></div>'
 +'<h3 class="cap">What it gives you <span>compared with plain mining</span></h3>'+allStats(b.v,g.id,b.before)
 +'<h3 class="cap">Enchants <span>'+b.cost+' of '+set.cap+' weight · '+b.ids.length+' of 8 sockets</span></h3><div class="tiles">'+carriers(set,b.ids,view.goal,r.best).map(o=>tile(o.id)).join('')+'</div>'+(far?priceLine(b.ids,far):'')
 +mostHtml(b,set)
 +'<h3 class="cap">Pets that fit <span>'+(hasPets()?'yours first, at your own level':'at pet level '+petLevel()+', the highest for Prestige '+state.prestige)+'</span></h3>'+(hasPets()?'':'<p class="hint"><button class="link" data-page="profile">Enter your pets</button> to see what your own ones add.</p>')+'<div id="pets"><p class="quietNote">Trying pets…</p></div>'
 +'<h3 class="cap">Why it works</h3><dl class="roles">'+why.rows.map(([k,ids])=>'<div><dt>'+k+'</dt><dd>'+ids.map(kitLink).join(', ')+'</dd></div>').join('')+'</dl>'+(why.pairs.length?'<ul class="pairings">'+why.pairs.map(p=>'<li>'+kitLink(p.a)+' and '+kitLink(p.b)+'<span>'+esc(p.why)+'</span></li>').join('')+'</ul>':'')
 +(plays(b).length?'<h3 class="cap">How to play it</h3><ul class="pairings">'+plays(b).map(([id,t])=>'<li>'+kitLink(id)+'<span>'+esc(t)+'</span></li>').join('')+'</ul>':'')+'</div>'
 try{
  const d=await ask('detail','detail',{set,ids:b.ids,goal:view.goal,best:r.best,pet:dragonBoost()})
  if(run!==detailRun||shown()!==r)return
  $('bands').innerHTML=bandView(b,g,d)+(g.id==='turbo'&&d.luck.bar?'<p class="barNote">A full bar takes about <b>'+d.luck.bar.avg+' hits</b> instead of '+barTarget()+', usually '+d.luck.bar.low+' to '+d.luck.bar.high+'.</p>':'')
  const all=planner.score(d.all,g.id,r.best)
  for(const id of b.ids){
   const loss=all-planner.score(d.without[id],g.id,r.best),el=box.querySelector('[data-share="'+id+'"]')
   const small=Math.abs(loss)<Math.max(.15,Math.abs(all)*.01)
   el.innerHTML=small?'<small>≈ 0</small>':'<b class="'+(loss>0?'':'loss')+'">'+(loss>0?'+':'−')+big(Math.abs(loss))+(g.unit?' pts':'')+'</b>'
   el.dataset.tip=small?'Taking it off barely changes this goal. It fills spare weight or helps with something else.':'Without '+enchantName(id)+' this build would reach '+amount(all-loss,g)+' instead of '+amount(all,g)+'.';el.dataset.tiphead='What it adds'
  }
  const adds=id=>all-planner.score(d.without[id],g.id,r.best);[...b.ids].sort((x,y)=>adds(y)-adds(x)).forEach(id=>box.querySelector('.tiles').append(box.querySelector('.tile[data-info="'+id+'"]')))
  // The same hits with and without the pet, so the difference is the pet and not luck.
  const pets=petsFor(g.id,{...d.same},d.pet)
  $('pets').innerHTML='<div class="pets">'+pets.map(p=>'<a class="pet" href="#wiki/pets/'+(p.own||p.id)+'"><b>'+picture('pets/'+(p.own||p.id))+p.name+'</b>'+(p.gain==null?'<em>bonus</em>':'<em class="gain">+'+fmt(+p.gain.toFixed(1))+'%</em>')+'<p>'+esc(p.why)+'</p><small>'+(p.own?(petNow()?.id===p.own?'<b>Out now</b>, level ':'Yours, level ')+p.level:(hasPets()?'You don’t have it. Shown at level '+p.level+'. ':'')+esc(p.how))+'</small></a>').join('')+'</div>'
 }catch(e){if(run===detailRun&&$('bands')){$('bands').innerHTML='<p class="warn">Could not finish the detail simulation. '+esc(e.message.split('\n')[0])+'</p>';$('pets').innerHTML=''}}
}
async function compareBuilds(){
 const r=shown(),g=goalOf(view.goal),run=++detailRun,ids=state.build.map(idOf).sort()
 let own=null;$('detail').innerHTML='<div class="card"><p class="quietNote">Simulating your pickaxe for the comparison…</p></div>'
 if(ids.length)own=(await ask('detail','stats',{set:{...r.set,cap:+state.cap,clock:clockOf(+state.cap)},ids})).v
 if(run!==detailRun||shown()!==r)return
 const cols=[...(own?[{title:'Your pickaxe',ids,v:own,s:planner.score(own,g.id,r.best),cost:planner.weigh(ids,r.set),own:true}]:[]),...r.builds.filter((b,i)=>b.extra||i<(r.extra?3:4))]
 const order=[g,...goals.filter(o=>o.id!==g.id&&o.id!=='balanced')],top=o=>Math.max(...cols.map(c=>o.id==='balanced'?c.s:c.v[o.id]))
 $('detail').innerHTML='<div class="card"><h2>Side by side</h2><p class="hint">'+(r.now?'Every enchant at level '+topLevel+'. ':'')+'Same mine, same prices, same number of hits. The best value in each row is highlighted.</p><div class="scroll"><table class="versus"><thead><tr><th></th>'+cols.map((c,i)=>'<th scope="col">'+(c.own?'<span class="own">'+(r.now?'Yours':'Now')+'</span>':'<span class="place">'+(c.extra?'★':i+(own?0:1))+'</span>')+c.title+'</th>').join('')+'</tr></thead><tbody>'
 +order.map((o,i)=>'<tr'+(i?'':' class="main"')+'><th scope="row" data-tip="'+esc(o.about)+'" data-tiphead="'+o.name+'">'+o.name+'<small>'+o.label+'</small></th>'+cols.map(c=>{const v=o.id==='balanced'?c.s:c.v[o.id];return '<td class="'+(v>=top(o)-1e-9&&v>0?'top':'')+'">'+amount(v,o)+'</td>'}).join('')+'</tr>').join('')
 +'<tr><th scope="row">Weight</th>'+cols.map(c=>'<td>'+c.cost+'</td>').join('')+'</tr><tr><th scope="row">Enchants</th>'+cols.map(c=>'<td class="names">'+c.ids.map(id=>'<button class="link" data-info="'+id+'">'+enchantName(id)+'</button>').join('')+'</td>').join('')+'</tr></tbody></table></div></div>'
}
function initExplorer(){
 const old=String(state.goal||'').toLowerCase();view.goal=(goals.find(g=>g.name.toLowerCase()===old)||goals[0]).id
 $('goals').onclick=e=>{const b=e.target.closest('[data-goal]');if(!b)return;view.goal=b.dataset.goal;state.goal=goalOf(view.goal).name;persist();explore();$('goals').querySelector('[aria-pressed=true]').focus({preventScroll:true})}
 $('filters').onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  if(b.id==='easy')view.easy=!view.easy
  else if(b.id==='onlyMine')state.onlyOwned=!state.onlyOwned
  else if(b.dataset.drop){const [kind,id]=b.dataset.drop.split(':');view[kind]=view[kind].filter(x=>x!==id)}
  else return
  const id=b.id;persist();explore();if(id)$(id).focus()
 }
 $('filters').onchange=e=>{
  const el=e.target
  if(el.id==='capPick')view.cap=+el.value===+state.cap?null:+el.value
  else if(el.dataset.choose&&el.value)view[el.dataset.choose].push(el.value)
  explore()
 }
 $('buildNews').onclick=e=>{if(e.target.closest('[data-refresh]'))explore()}
 $('results').onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  if(b.dataset.max!=null){
   if(view.max===!!b.dataset.max)return
   view.max=!!b.dataset.max;if(!view.max&&view.pick>=view.result.builds.length)view.pick=0
   showResults();$('results').querySelector('[data-max="'+b.dataset.max+'"]')?.focus({preventScroll:true})
  }
  else if(b.dataset.pick){view.pick=+b.dataset.pick;view.compare=false;showResults();$('results').querySelector('[data-pick="'+view.pick+'"]').focus({preventScroll:true});if($('sim').clientWidth<=1012)$('detail').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
  else if(b.id==='compareToggle'){view.compare=!view.compare;showResults()}
  else if(b.dataset.again!=null)explore()
  else if(b.id==='apply'){
   const before=state.build.slice(),capBefore=state.cap,pins=state.pins.slice()
   quietly(()=>{state.build=view.result.builds[view.pick].ids.map(nameOf);rememberGoal(view.result.builds[view.pick].ids,view.goal);state.cap=view.result.set.cap;view.cap=null;state.pins=state.pins.filter(n=>state.build.includes(n))})
   persist();sync();setupBar();filterBar();showDetail();buildNews()
   say('Build is on your pickaxe.',()=>{quietly(()=>{state.build=before;state.cap=capBefore;state.pins=pins});persist();sync();setupBar();if(!$('sim').hidden){filterBar();showDetail();buildNews()}else render()})
  }
 }
}
