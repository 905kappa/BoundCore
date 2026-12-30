const $=id=>document.getElementById(id),lookup=new Map(data.map(x=>[x.name,x])),get=n=>lookup.get(n),levels=[1,10,25,50,75,100],fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:2})
let state={goal:'Gem Maxing',prestige:'0',rank:'E',level:'1',cap:100,mine:'Standard',cobalt:false,build:['Fortune','Speculator','X Mine','Magnetic','Collector','Refine'],lv:{},pins:[],saves:[],runs:[],history:[]}
// The browser keeps saved data per file address, so a copy in a new folder starts from saved-data.js.
try{if(typeof savedData!=='undefined'&&savedData&&!localStorage.picksmith)Object.assign(localStorage,savedData)}catch{}
// Nothing saved at all means somebody new. Decided here, before anything gets saved (welcome.js).
let freshPlayer=false;try{freshPlayer=!localStorage.picksmith}catch{}
if(freshPlayer)Object.assign(state,freshStart())
// What was saved, on top of what a page needs to work. A list or a group that got lost or damaged starts empty, so one bad piece can't keep BoundCore from opening.
const kindOf=v=>Array.isArray(v)?'list':v&&typeof v==='object'?'group':'value'
function mended(blank,text){
 let o;try{o=JSON.parse(text||'{}')}catch{};if(kindOf(o)!=='group')o={}
 return {...blank,...Object.fromEntries(Object.entries(o).filter(([k,v])=>blank[k]==null||v!=null&&kindOf(v)===kindOf(blank[k])))}
}
try{state=mended(state,localStorage.picksmith)}catch{}
// Lists and groups that aren't there at the start.
for(const k of ['stats','track','picks'])if(k in state&&kindOf(state[k])!=='list')delete state[k]
for(const k of ['pets','mut','petOut'])if(k in state&&kindOf(state[k])!=='group'&&state[k]!==null)delete state[k]
// An enchant the app doesn't know would stop every page.
for(const k of ['build','pins'])state[k]=state[k].filter(get)
state.saves=state.saves.filter(s=>Array.isArray(s?.build)).map(s=>s.build.every(get)?s:{...s,build:s.build.filter(get)})
// Reset the inherited level once, preserving all explicitly recorded levels.
if(!state.levelOneDefault){state.level=1;state.levelOneDefault=true}
// Puts what was saved on the disk now. By itself that can take a minute or more while the mod sends data, and a session you deleted came back when the app was cut off before. Only after you did something or a session was saved, because the mod changes numbers every second.
let touched=0
for(const k of ['click','keydown','change','paste'])document.addEventListener(k,()=>{touched=Date.now()},true)
const putAway=now=>{if(now||Date.now()-touched<3e3)window.desk?.saved?.()}
function persist(){try{localStorage.picksmith=JSON.stringify(state);putAway()}catch{if(!saveWarned){saveWarned=true;say('Local saving unavailable. Keep this tab open.')}}}
let saveWarned=false,sayTimer
function say(text,undo){
 $('status').textContent=text;clearTimeout(sayTimer);sayTimer=setTimeout(()=>$('status').textContent='',undo?12000:6000)
 if(undo){const b=document.createElement('button');b.className='link';b.textContent='Undo';b.onclick=()=>{$('status').textContent='';undo()};$('status').append(b)}
}
const options=(items,v)=>items.map(x=>'<option '+(x==v?'selected':'')+'>'+x+'</option>').join('')
const lv=n=>+(state.lv[n]||state.level),tag=(n,t)=>get(n).tags.includes(t),des=n=>tag(n,'Destructive'),chanceStat=n=>get(n).stats.findIndex(s=>/^(Proc|Store) Chance per (Block$|Uncommon)/.test(s.name))+1,proc=n=>chanceStat(n)>0
// One stat of an enchant with your mutations.
const mutValue=(n,l,i)=>planner.tuned({mut:activeMut()},idOf(n)).v[i-1][Math.min(140,l)]
function rate(n,l=lv(n)){return proc(n)?mutValue(n,l,chanceStat(n)):0}
function boost(a){return 1+(state.cobalt?WIKI.rules.cobalt:0)+(a.includes('Stacked Dice')?mutValue('Stacked Dice',lv('Stacked Dice'),1)/100:0)}
function chance(n,a){return Math.min(100,rate(n)*boost(a))}
const weight=a=>planner.weigh(a.map(idOf),{mut:activeMut()})
function allowed(x){return (+state.prestige>x.p||(+state.prestige===x.p&&state.rank>=x.rank))&&(state.mine==='Standard'||!des(x.name))}
const rules={
 Magnetic:['Collect nearby blast drops',n=>des(n)&&n!=='Scholar'],
 Salvage:['Reduce crumbling',n=>des(n)&&n!=='Scholar'&&wikiEnchant(n).crumble!==0],
 Expansion:['Increase the size of eligible procs',n=>wikiEnchant(n).id!=='expansion'&&wikiEnchant('Expansion').affects.includes(wikiEnchant(n).id)],
 Numeration:['Increase counts, rounded down',n=>tag(n,'Count')],
 "Rabbit's Foot":['Roll variable outcomes twice',n=>tag(n,'Variable')],
 Cascade:['Repeat non-tunnel blasts',n=>wikiEnchant('Cascade').affects.includes(wikiEnchant(n).id)],
 'Stacked Dice':['Increase proc chances',proc],Surge:['Temporarily boost proc chances',proc],
 Overclock:['Grant extra levels',n=>!tag(n,'Support')],
 Rewind:['Repeat eligible procs',n=>repeats.includes(n)],Revitalize:['Chance to heal on procs',n=>tag(n,'Proc')],
 Recycle:['Charge Turbo from explosions',des],
 'Double Up':['Store a blast for converted blocks',n=>des(n)||tag(n,'Conversion')],
 'Chain Bomb':['Trigger placed bombs with other blasts',des]}
function targets(n,a){let b=a.filter(m=>m!==n&&rules[n][1](m));return n==='Double Up'&&(!b.some(des)||!b.some(m=>tag(m,'Conversion')))?[]:b}
// The gem logo.
const gem=['....aaa....','...abbba...','..abccaba..','.abccccaba.','abbbbbbbbba','aabaaabaaba','.aabaaba a.'.replace(' ',''),'..aababaa..','...aabaa...','....aaa....','.....a.....'].map((row,y)=>[...row].map((p,x)=>p==='.'?'':'<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="#'+['238e94','47e3cd','fff5d8']['abc'.indexOf(p)]+'"/>').join('')).join('')
const icon=n=>picture('enchants/'+get(n).id)
const btn=(n,info='')=>'<button class="name" data-info="'+get(n).id+'">'+icon(n)+'<div>'+n+'<span>'+info+'</span></div></button>'
const settings=['prestige','rank','level','mine','cap','cobalt']
function sync(){
 // The mod calls this every second while you play. In the open Setup window the field you are in stays yours.
 const mine=$('setupBox').open&&$('setupBox').contains(document.activeElement)?document.activeElement:null
 for(const k of settings)if($(k)!==mine)$(k)[k==='cobalt'?'checked':'value']=state[k]
 if(mine&&mine===$('location'))return
 const special=state.mine==='Millennium'
 $('location').innerHTML=special?'<option>Millennium Mine</option>':'<option value="">My rank’s mine ('+state.rank+')</option>'+Object.keys(mineData).filter(k=>k.length===1&&k<=state.rank).map(k=>'<option value="'+k+'">'+k+' · '+mineData[k][0]+'</option>').join('')
 $('location').disabled=special;if(!special)$('location').value=state.mineLetter<=state.rank?state.mineLetter||'':''
 $('midpoints').checked=!!state.midpoints
 $('turboTier').value=state.turboTier||0
}
// Takes off what a new prestige, rank or weight limit no longer allows.
function fitBuild(){
 const before=state.build.length
 state.build=state.build.filter(n=>allowed(get(n)))
 while(weight(state.build)>state.cap)state.build.pop()
 state.pins=state.pins.filter(n=>state.build.includes(n))
 if(before>state.build.length)say('Took off enchants that no longer fit your setup.')
}
function initSetup(){
 $('rank').innerHTML=options([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']);$('prestige').innerHTML=options(Array.from({length:41},(_,i)=>i))
 $('turboTier').innerHTML=barHits.map((h,i)=>'<option value="'+i+'">'+(i||'None')+' · '+h+' hits per bar</option>').join('')
 const changed=()=>{sync();persist();setupBar();refresh()}
 for(const k of settings)$(k).onchange=()=>{
  state[k]=$(k)[k==='cobalt'?'checked':'value']
  state.level=clamp(state.level,1,100);state.cap=Math.max(1,Math.min(300,Math.floor(+state.cap||100)))
  if(k==='cap')view.cap=null
  fitBuild();changed()
 }
 $('location').onchange=e=>{state.mineLetter=e.target.value;changed()}
 $('midpoints').onchange=e=>{state.midpoints=e.target.checked;changed()}
 $('turboTier').onchange=e=>{state.turboTier=+e.target.value;changed()}
}
const refresh=()=>({live:livePage,log:logPage,home,tutorial,profile,next,mutations,sim:explore,builder:render,library:catalog}[current]||(()=>{}))()

$('clear').onclick=()=>{const old=state.build.slice(),pins=state.pins.slice();state.build=[];state.pins=[];render();say('Pickaxe cleared.',()=>{state.build=old;state.pins=pins;render()})}
// A saved build leaves out what belongs to you and not to the build.
const buildCopy=()=>{const {shardTime,buildGoals,duel,storeRank,history,stats,runs,saves,onlyOwned,shards,gems,nextGoal,pick,picks,mut,mutShards,me,pets,petOut,track,...rest}=state;return structuredClone(rest)}
$('save').onclick=()=>{state.saves.unshift(buildCopy());render();say('Build saved at the bottom of this page.')}
$('search').oninput=$('filter').onchange=catalog
$('add').onclick=picker
function setLevel(i,v){state.lv[state.build[i]]=clamp(v,1,100);render()}
$('table').onchange=e=>{const el=e.target,i=el.dataset.level;if(i===undefined)return;setLevel(i,el.value);$('table').querySelector('[data-level="'+i+'"]').focus()}
const pages={home:['Home','Plan your pickaxe for MineBounds Exiles.'],profile:['Profile','How far you have come, and what is next.'],live:['Live','What the mod sees while you mine.'],next:['Next Move','What to do now with your shards and gems.'],log:['Mining log','What you really earn per hour, measured from your own mining. Upgrading one enchant by more than 5 levels deletes the session that is running.'],sim:['Build Explorer','Pick a goal. Every build below was played in a simulated mine with your levels.'],mutations:['Mutations','What they do, which ones help you, and when to open a slot.'],builder:['Pickaxe Builder','Put your pickaxe together and see what each enchant gives you.'],library:['Enchants','Your level for every enchant, and what it does.'],market:['Market','What to sell now, and the patterns in your saved prices.'],wiki:['Wiki','Everything from the official wiki, with your own levels filled in.'],tutorial:['Tutorial','How to set everything up and how it works, in eight steps.']}
// Each page has an address such as #sim or #wiki/enchants/arc, so links and the Back button work.
let current='',cameFrom='',scrolls={}
function page(id){
 if(location.hash.slice(1)!==id)location.hash=id
 show(id,'',true)
}
function route(){
 const [id,...rest]=location.hash.slice(1).split('/')
 show(pages[id]?id:'home',rest.join('/'))
}
function show(id,path='',again=false){
 const moved=id!==current
 if(!moved&&id!=='wiki'&&!again)return
 if(moved&&current){scrolls[current]=scrollY;if(id==='wiki')cameFrom=current}
 current=id
 for(const k in pages)$(k).hidden=k!==id
 document.body.dataset.page=id
 document.querySelectorAll('nav button').forEach(b=>{const on=b.dataset.page===id;b.classList.toggle('active',on);on?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')})
 $('title').textContent=pages[id][0];$('subtitle').textContent=pages[id][1]
 $('setupBar').hidden=!['home','profile','next','sim','builder','mutations'].includes(id);setupBar()
 if(id==='home')home()
 if(id==='profile')profile()
 if(id==='next')next()
 if(id==='mutations')mutations()
 if(id==='tutorial')tutorial()
 if(id==='log')logPage()
 if(id==='live')livePage()
 if(id==='builder')render()
 if(id==='library')catalog()
 if(id==='market')marketView()
 if(id==='sim')openExplorer()
 window.scrollTo(0,id==='wiki'?0:moved?scrolls[id]||0:scrollY)
 if(id==='wiki')openWiki(path)
 drew()
}
window.onhashchange=route
document.onclick=e=>{
 if(e.target.closest('[data-close]'))e.target.closest('dialog').close()
 else if(e.target.matches('dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()}
 const el=e.target.closest('button'),d=el?.dataset;if(!d)return
 const a=state.build
 if(el.id==='openSetup'||d.setup!=null){sync();return $('setupBox').showModal()}
 if(d.prices!=null||d.stats!=null){$('shotError').textContent='';$('shotTitle').textContent=d.stats!=null?'Update stats':'Update market';return $('shot').showModal()}
 if(d.page)return page(d.page)
 if(d.worn!=null)return wearGame()
 if(d.go)return location.hash=d.go
 if(d.block){selected=+d.block;page('market');return focusChart(selected)}
 if(d.info)return location.hash='wiki/enchants/'+d.info
 if(d.step){const [i,by]=d.step.split(':');setLevel(+i,lv(a[i])+ +by);return $('table').querySelector('[data-step="'+d.step+'"]').focus()}
 if(d.pin!=null){const n=a[d.pin];state.pins=state.pins.includes(n)?state.pins.filter(m=>m!==n):[...state.pins,n]}
 else if(d.remove!=null){a.splice(d.remove,1);state.pins=state.pins.filter(n=>a.includes(n))}
 else if(d.add){$('info').close();a.push(data.find(x=>x.id==d.add).name)}
 else if(d.load!=null){view.cap=null;const saved=structuredClone(state.saves[d.load]);for(const k of ['lv','stats','onlyOwned','shards','shardTime','buildGoals','gems','nextGoal','pick','picks','mut','mutShards','me','pets','petOut','track','duel'])delete saved[k];Object.assign(state,saved);normalizeGear();sync();window.scrollTo(0,0)}
 else if(d.del!=null){const i=+d.del,[gone]=state.saves.splice(i,1);say('Saved build deleted.',()=>{state.saves.splice(i,0,gone);render()})}
 else return
 render()
}
for(const b of document.querySelectorAll('button[data-prices],button[data-stats]'))b.innerHTML=shotLabel(b.dataset.stats!=null?'stats':'market')
$('logo').innerHTML='<svg viewBox="0 0 11 11" shape-rendering="crispEdges" aria-hidden="true">'+gem+'</svg>'
initMenu();initSetup();initLibrary();normalizeGear();initExplorer();initWiki();sync();market();initCards();initNext();initUpgrades();initMutations();initAlerts();initProfile();initShare();initDuel();initTrack();initPets();initLog();initProcs();initLive();initExport();initGame();initUpdates();initTour();route();setInterval(followGame,1e3);initWelcome();initMove();checkPrices();setInterval(checkPrices,2e4)
