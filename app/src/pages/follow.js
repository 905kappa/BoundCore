// Keeps the page you have open up to date with the game. The mod changes your levels, shards, gems, rank and prices while you play, and before 1.43 most pages only showed that after you opened them again.
// Every page notes what it was drawn from (`drew`). When that is no longer the same, it is drawn again: never while you type or press something, and with the scroll position, open details and the button you are on kept.
const gearNow=()=>[state.lv,state.mut,state.build,state.pins,state.cap,state.pick,state.cobalt,state.turboTier,state.prestige,state.rank,state.level,state.onlyOwned,mineKey()]
const followFrom={
 next:()=>[gearNow(),state.picks,state.shards,state.gems,statLog().at(-1)?.time],
 library:()=>[state.lv,state.level,state.onlyOwned,state.prestige,state.rank,state.mut],
 profile:()=>[gearNow(),statLog().at(-1)?.time,trackRows().length,state.petOut,state.storeRank],
 market:()=>[state.history.length,state.history.at(-1)?.time,state.prestige,state.rank],
 wiki:()=>[wikiKey,state.lv[wikiMap.get(wikiKey)?.x.name],state.level],
 tutorial:()=>[!!game.time,state.onlyOwned],
 // These three play a simulation. The shards of Next upgrades follow in `followShards`.
 builder:()=>[gearNow(),state.midpoints],
 mutations:()=>[gearNow(),state.nextGoal],
 sim:()=>searchSetup()
}
const heavyPages=['builder','mutations','sim'],followRules={calm:2e3,gap:3e4,hands:5e3}
const follow={page:'',key:'',wait:'',since:0,at:0}
const followKey=()=>JSON.stringify(followFrom[current]())
function drew(page=current){if(page!==current||!followFrom[page])return;follow.page=current;follow.key=followKey();follow.wait=''}
// Typing goes on as long as the box holds something you haven't confirmed, also while you look something up in the game.
function busyIn(box){
 if(livePressed)return true
 const el=document.activeElement;if(!el||!box.contains(el)||!el.matches('input,select,textarea'))return false
 return !el.matches('select')&&el.type!=='checkbox'&&el.value!==el.defaultValue||document.hasFocus()&&Date.now()-touched<followRules.hands
}
const placeOfFocus=box=>{const el=document.activeElement;if(!el||!box.contains(el))return null;if(el.id)return '#'+CSS.escape(el.id);const a=[...el.attributes].filter(a=>a.name.startsWith('data-')&&!a.name.startsWith('data-tip'));return a.length?a.map(a=>'['+a.name+'="'+CSS.escape(a.value)+'"]').join(''):null}
// Draws a box that is filled in steps. Its height stays until the last one is done, so the page can't jump.
function keepPlace(box,draw){
 const at=placeOfFocus(box),y=scrollY,free=()=>{if(box.keeps===mine)box.style.minHeight=''},mine=box.keeps={}
 box.style.minHeight=box.offsetHeight+'px';const done=draw();setTimeout(free,15e3);Promise.resolve(done).then(free,free)
 if(at)box.querySelector(at)?.focus({preventScroll:true});if(scrollY!==y)scrollTo(0,y)
}
const followDraw={
 next:()=>next(true),library:()=>followLevels(),profile:()=>keepPlace($('profile'),profile),
 market:()=>{const at=placeOfFocus($('market'));historyView();marketView();if(at)$('market').querySelector(at)?.focus({preventScroll:true})},
 wiki:()=>{if(wikiMap.get(wikiKey)?.kind==='enchants'&&wikiLevel==null)keepPlace($('wikiEntry'),wikiEntry)},tutorial:()=>keepPlace($('tutorial'),tutorial),
 builder:()=>keepPlace($('builder'),()=>render(true)),mutations:()=>keepPlace($('mutations'),()=>mutations(true)),sim:()=>explore()
}
// The page of enchants: only the boxes and texts that changed, because you may be typing in one of them.
function followLevels(){
 const list=$('catalog');if(!list.contains(document.activeElement))return keepPlace(list,catalog)
 for(const el of list.querySelectorAll('input[data-owned]')){
  if(el===document.activeElement)continue
  const x=data.find(x=>x.id==el.dataset.owned),v=String(state.lv[x.name]??blankLevel());if(el.value===v)continue
  el.value=el.defaultValue=v;$('effect'+x.id).innerHTML=libraryStat(x.name);el.closest('.libraryCard').className='card libraryCard'+levelState(x.name)
 }
 $('progressLevels').textContent=levelProgress()
}
// Next upgrades counts down what is missing with every find. Only when you can buy something else by now is it worked out again.
function followShards(now=Date.now()){
 const u=upView.shown,have=+state.shards||0;if(!u||upView.edit||have===u.have||busyIn($('upgrades')))return
 // A run that is under way finishes first, or a find every few seconds would keep starting it over.
 const going=upView.going===upView.run&&now-follow.at<6e4
 const {r,at}=u,by=have-at,there=r.save&&r.save.short<=by||by<0&&r.buy.reduce((s,o)=>s+o.cost,0)>have,far=Math.abs(by)>Math.max(5e3,.25*at)
 if((there||far)&&!going&&now-follow.at>=(there?5e3:followRules.gap)){follow.at=now;u.have=have;return upgrades(true)}
 if(there)return
 u.have=have;showUpgrade({...r,left:r.left+by,save:r.save&&{...r.save,short:r.save.short-by}},u.draw)
}
function followGame(now=Date.now()){
 const box=$(current);if(!followFrom[current]||follow.page!==current)return
 if(current==='builder')followShards(now)
 // The builds you are looking at never change by themselves. A line above them says what is new.
 if(current==='sim'&&keepsBuilds()){if(!livePressed)buildNews();return}
 const key=followKey();if(key===follow.key){follow.wait='';return}
 if(heavyPages.includes(current)){
  // Several levels bought in a row are worked out once, and the game always comes before the simulation.
  if(key!==follow.wait){follow.wait=key;follow.since=now;return}
  if(now-follow.since<followRules.calm||now-follow.at<followRules.gap)return
 }
 // Next Move and Enchants leave the box you are in alone, the other pages wait for you.
 if(livePressed||!['next','library'].includes(current)&&busyIn(box))return
 if(heavyPages.includes(current))follow.at=now
 try{followDraw[current]()}catch(e){console.error(e)}
 drew()
}
