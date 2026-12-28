// Hover cards. Enchants get a full card with their stats at every tenth level. Everything else gets a short explanation.
const tips={
 myShards:['Your shards','What you have right now. The number is at the bottom right of your screen in the game, or type /bal. You can write 120k.'],
 myGems:['Your gems','What you have right now. Type /bal in the game. You can write 1.2m.'],
 myPick:['Pickaxe in use','Also sets your weight limit everywhere in the app.'],
 myTurbo:['Turbo upgrade','Your upgrade from the Turbo menu: sneak and right-click with your pickaxe, then Turbo.'],
 myGoal:['I want more','“Of everything” counts gems, shards and rank XP equally.'],
 prestige:['Prestige','Each prestige unlocks more enchants, mines and pickaxes. Lowering it takes off enchants you could not have.'],
 rank:['Rank','Your letter from A to Z. It decides which enchants and mines are open at your prestige.'],
 cap:['Weight limit','The total weight your pickaxe can carry, shown in the game under /enchants. Lowering it removes enchants from the end until the rest fits.'],
 capPick:['Weight limit','Try another limit without changing your setup. Your limit only changes when you use a build found this way.'],
 level:['Base level','The level used for every enchant you have not entered under Enchants. Every tenth level is a big step up.'],
 location:['Where you mine','Sets the block mix and prices. By default this follows your rank.'],
 mine:['Mine rules','Standard covers mines A to Z. In the Millennium Mine all Destructive enchants are switched off, so they are removed.'],
 turboTier:['Turbo upgrade','Your upgrade from the Turbo menu. Even upgrades fill the bar faster by hand, but do not help Recycle.'],
 cobalt:['Cobalt Pickaxe','Adds 30% to proc chances, including Support enchants and Recycle.'],
 midpoints:['Wiki prices','Always uses the wiki’s price ranges, with the middle as the average, also when you have fresh prices. Good for builds that should work on any day.'],
 easy:['No timing needed','Hides enchants that make you do something special: hit marked blocks, switch block types or cash out a pot.'],
 onlyMine:['Only levels I entered','Suggests only enchants whose level you have entered under Enchants, so you never get one you don’t own.'],
 clear:['Clear','Takes off every enchant. Saved builds stay.'],save:['Save build','Keeps a copy of this pickaxe at the bottom of the page.'],
 filter:['Filter','Show only recorded, blank, unowned or unlocked enchants.'],commit:['Save prices','Adds these prices to your history with the time the screenshot was read.'],
 pick:['Block','Choose which block the chart shows.'],export:['Export CSV','Downloads every saved price with its time.'],upGoal:['What this build is for','The upgrades are worked out for this goal. BoundCore remembers it for this build.'],upShards:['Your shards','What you have right now. The mod fills it in, or type it yourself. You can write 120k.'],
 mutShards:['Mutated Shards','What you have right now. They only come from the Mutation Mine.'],mutateGoal:['I want more','The same choice as on Next Move. It counts for the whole page.'],compareWho:['Enchant','Any of the 61, also ones you don’t own yet.'],mutateAdd:['Add','For an enchant you have already mutated.'],
 quickPrices:['Update market','Read the price board from a screenshot. Prices are out of date after an hour, and builds then use each block’s usual price. Ctrl+V works on every page, also for your /xpinfo text.'],
 quickStats:['Update stats','Reads your prestige, rank and skill levels from a screenshot of /xpinfo. Ctrl+V works on every page.'],
 wikiLevel:['Level','See this enchant at any level. Your saved level does not change.'],wikiSlide:['Level','See this enchant at any level. Your saved level does not change.'],
 add:['Add enchant','Shows every unlocked enchant that still fits your weight limit.'],search:['Search','Finds enchants by name, effect or tag.'],pickSearch:['Search','Finds enchants by name, effect or tag.'],
 compareToggle:['Compare','Puts the top builds next to your pickaxe, for every goal at once.']
}
const kinds=[
 ['[data-slots]',()=>['Slots open','How many times you have sent this enchant back to level 1. Slots stay open for good.']],['[data-mutation]',()=>['Mutation','Mark the ones you picked in the game. Every tool uses them.']],
 ['[data-max="1"]',()=>['Max level','The same builds with every enchant at level '+topLevel+'. Only to look ahead: nothing about your setup changes.']],['[data-max=""]',()=>['Right now','The builds with the levels you have.']],
 ['[data-own]',()=>['Other pickaxes','Mark the ones you own, so the app never tells you to buy them and can suggest switching.']],
 ['[data-stats]:not(.whole)',()=>['Update stats','Reads your prestige, rank and skill levels from a screenshot of /xpinfo. Ctrl+V works on every page.']],
 ['[data-share]',()=>['Save as picture','Makes a picture of your profile to copy or save, for example for Discord. You choose what is on it.']],
 ['[data-duel=keep]',()=>['Keep this build','Sets a copy of your pickaxe aside. Change your pickaxe afterwards and see the difference.']],
 ['[data-pin]',()=>['Keep','Makes sure this enchant stays in every build the explorer suggests.']],
 ['[data-remove]',()=>['Remove','Takes this enchant off and frees its weight.']],
 ['[data-level],[data-owned],[data-step]',()=>['Your level','Used by every tool in the app. Under Enchants, 0 means you don’t own it.']],
 ['.odds',()=>['Proc chance','Chance on every block you mine by hand, including Stacked Dice and Cobalt. Surge comes on top while it is active.']],
 ['.mechanics span',()=>['At your level','The enchant’s other stats at your level, with Overclock’s bonus levels if you use it.']],
 ['[data-choose=must]',()=>['Must have','Every suggested build will include it.']],['[data-choose=avoid]',()=>['Leave out','No suggested build will include it.']],
 ['[data-chart]',()=>['Price chart','Shows this block’s full price history.']],['input[id^=price]',()=>['Price','Gems for one block right now. Leave it empty to skip it.']],
 ['[data-load]',()=>['Load','Puts this build back on your pickaxe with your current levels.']],['[data-del]',()=>['Delete','Removes this saved build.']],
 ['.roles dt',el=>[el.textContent,{'Does the work':'Enchants that raise this goal by themselves.','Makes it stronger':'Support enchants. They only help because of the others.'}[el.textContent]||'Little or no effect on this goal at your levels. There was weight left, so they add to other stats.']],
 ['#apply',()=>['Use this build','Puts these enchants on your pickaxe in the app. You can undo it right after.']],
 ['.up>span:last-of-type',()=>['Shard price','Exact price from your level to the next tenth level, including your open mutation slots.']],
 ['.up>.gain',()=>['Gain','What the level-up adds to the chosen goal. This is a quick estimate, so it carries a ≈.']]
]
const tagHelp=Object.fromEntries((WIKI.tables.tags?.[3]||[]).map(r=>[r[0],r[1]]))
function enchantCard(id,given){
 const e=enchantById.get(id),own=state.lv[e.name],l=Math.max(1,Math.min(130,+given||Math.max(1,lv(e.name)))),main=e.stats.filter(grows).slice(0,3),fixed=e.stats.filter(s=>!grows(s)).slice(0,3)
 const short=s=>esc(s.name.replace(/ \(.*\)/,'').replace(' per Block',''))
 const rows=[...wikiBreakpoints];if(!rows.includes(l))rows.push(l);rows.sort((a,b)=>a-b)
 const origin=given&&+given!==lv(e.name)?'level '+l+' in this build':own>0?'your level '+l:own===0?'level '+l+', not owned':'base level '+l
 return '<header>'+icon(e.name)+'<div><strong>'+esc(e.name)+'</strong><small>Unlocks at P'+e.prestige+' '+e.rank+' · '+e.weight+' weight</small></div></header><p>'+esc(e.summary)+'</p>'
 +'<h4>Now, at '+origin+'</h4><dl>'+[...main,...fixed].map(s=>'<div><dt>'+short(s)+'</dt><dd>'+esc(shownStat(s,l))+'</dd></div>').join('')+'</dl>'
 +(main.length?'<h4>By level</h4><table><thead><tr><th>Level</th>'+main.map(s=>'<th>'+short(s)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr'+(r===l?' class="here"':'')+'><td>'+r+'</td>'+main.map(s=>'<td>'+esc(shownStat(s,r))+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'')
 +'<footer>'+e.tags.map(t=>'<span>'+t+'</span>').join('')+'</footer>'
}
function wikiCard(route){
 const [kind,name,stat]=route.split('/'),e=wikiMap.get(kind+'/'+name);if(!e)return ''
 if(e.kind==='enchants'&&!stat)return enchantCard(name)
 if(stat){const s=e.x.stats?.find(s=>s.id===stat);if(s){const l=Math.max(1,lv(e.name));return '<strong>'+esc(s.name)+'</strong><p>'+esc(e.name)+' at level '+l+': <b>'+esc(shownStat(s,l))+'</b></p><code class="formula">'+esc(s.formula)+'</code>'}}
 return '<header>'+picture(e.key)+'<div><strong>'+esc(e.name)+'</strong><small>'+esc(e.sub||sectionLabel[e.cat])+'</small></div></header>'+(e.x.summary?'<p>'+esc(e.x.summary)+'</p>':'')+(e.x.formulas?.length?formulas(e.x.formulas.slice(0,1)):'')
}
const plainCard=(head,text)=>'<strong>'+esc(head)+'</strong><p>'+esc(text)+'</p>'
function cardFor(el){
 if(el.dataset.info||el.dataset.add)return enchantCard(el.dataset.info||el.dataset.add,el.dataset.lv)
 if(el.dataset.tip)return plainCard(el.dataset.tiphead||el.textContent.trim(),el.dataset.tip)
 const href=el.getAttribute('href');if(href?.startsWith('#wiki/'))return wikiCard(href.slice(6))
 const id=el.id||el.querySelector?.('input,select')?.id;if(tips[id])return plainCard(...tips[id])
 for(const [match,make] of kinds)if(el.matches(match))return plainCard(...make(el))
 return ''
}
// Hover pop-ups belong to the window you are using: none while another program has the focus.
// Coming back puts the focus where it was, which is no reason to show one again.
let focusBefore=null
const returning=e=>{const same=e.target===focusBefore;focusBefore=null;return same}
function initCards(){
 const card=$('card'),match='[data-info],[data-add],[data-tip],a[href^="#wiki/"],label,'+Object.keys(tips).map(k=>'#'+k).join()+','+kinds.map(k=>k[0]).join()
 let timer,closing,owner=null,touch=false
 const hide=()=>{clearTimeout(timer);clearTimeout(closing);owner=null;if(card.matches(':popover-open'))card.hidePopover()}
 const show=el=>{
  if(!el.isConnected||!document.hasFocus())return
  const html=cardFor(el);if(!html){owner=null;return}
  card.className=el.dataset.info||el.dataset.add||/^#wiki\/enchants\/[^/]+$/.test(el.getAttribute('href')||'')?'full':''
  card.innerHTML=html
  // An open dialog sits in the top layer, so the card has to be raised again to be above it.
  if(card.matches(':popover-open'))card.hidePopover();card.showPopover()
  const r=el.getBoundingClientRect(),w=card.offsetWidth,h=card.offsetHeight,below=innerHeight-r.bottom-12,above=r.top-12
  const full=card.className==='full',right=r.right+12+w<=innerWidth-8,leftSide=r.left-12-w>=8
  let left=r.left,top
  // Big cards go beside a list, so the next row stays free. The pointer passes through every card.
  // Beside the side menu, so the next page in the list stays readable.
  const side=el.closest('.side')
  if(side){left=side.getBoundingClientRect().right+8;top=Math.max(8,Math.min(innerHeight-h-8,r.top-8))}
  else if(full&&r.width<innerWidth*.6&&(right||leftSide)){left=right?r.right+12:r.left-12-w;top=Math.max(8,Math.min(innerHeight-h-8,r.top-20))}
  else if(h<=below)top=r.bottom+8;else if(h<=above)top=r.top-h-8
  else{top=Math.max(8,Math.min(innerHeight-h-8,r.top-40));left=r.right+10+w<innerWidth?r.right+10:r.left-w-10}
  card.style.left=Math.max(8,Math.min(innerWidth-w-8,left))+'px';card.style.top=top+'px'
 }
 const enter=(el,wait)=>{
  clearTimeout(closing)
  if(el===owner)return
  if(!el||el.closest('#wikiList')){clearTimeout(timer);if(owner)closing=setTimeout(hide,140);return}
  const open=card.matches(':popover-open');clearTimeout(timer);timer=setTimeout(()=>{owner=el;show(el)},open?90:wait)
 }
 document.addEventListener('pointerdown',e=>touch=e.pointerType==='touch',true)
 document.addEventListener('pointerover',e=>{
  if(e.pointerType==='touch'||!document.hasFocus())return
  enter(e.target.closest?.(match)||null,220)
 })
 // Nothing inside the page is reached when the pointer leaves the window, so that needs its own rule.
 document.documentElement.addEventListener('pointerleave',hide)
 addEventListener('blur',()=>{focusBefore=document.activeElement;hide()})
 document.addEventListener('focusin',e=>{const back=returning(e),el=e.target.closest(match);if(el&&!back&&e.target.matches(':focus-visible')&&!touch&&!e.target.matches('input,select')){clearTimeout(timer);clearTimeout(closing);owner=el;show(el)}})
 document.addEventListener('focusout',()=>{if(owner)closing=setTimeout(hide,140)})
 // On a touch screen the first tap on an enchant shows its card and the second one opens the wiki.
 document.addEventListener('click',e=>{
  if(card.contains(e.target))return
  const el=e.target.closest('[data-info]')
  if(touch&&el&&owner!==el){e.preventDefault();e.stopPropagation();hide();owner=el;show(el);return}
  hide()
 },true)
 document.addEventListener('scroll',e=>{if(!card.contains(e.target))hide()},true)
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&owner){hide();if(document.querySelector('dialog[open]'))e.preventDefault()}},true)
}
