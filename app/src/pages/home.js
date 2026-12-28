// Home, Tutorial and the setup line that every planning page shares.
const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+(Math.round(m/1440)===1?' day ago':' days ago')}
function setupBar(){
 planNotes()
 const key=mineKey(),last=lastBoard(),dump=freshPart(),lasting=['next','mutations'].includes(current),prices=state.midpoints||!last?'Wiki prices':lasting?'Usual prices':!priceOld(last.time)?'Prices '+ago(last.time):dump&&!priceOld(dump.time)?'Mine prices '+ago(dump.time):'Usual prices'
 $('setupBar').innerHTML='<button id="openSetup" data-tip="Your prestige, rank, weight limit, mine and Turbo upgrade. Every result in the app uses these. Saved prices count for an hour, then builds use each block’s usual price. Next Move, Next upgrades and Mutations always use the usual price, because levels are for good." data-tiphead="Your setup"><span>P'+state.prestige+' '+state.rank+'</span><span>'+state.cap+' weight</span><span>'+picture('mines/'+key.toLowerCase())+mineData[key][0]+'</span><span>'+prices+'</span><b>Change</b></button>'
}
const tools=[['profile','Profile','Your rank, skills and enchant collection on one page.'],['next','Next Move','Enter your shards and gems and see what to do first.'],['log','Mining log','Mine, and see what you really earn per hour.'],['sim','Build Explorer','Pick a goal and get the best builds for your levels, with pets.'],['builder','Pickaxe Builder','Put your own pickaxe together and see what every enchant adds.'],['library','Enchants','Enter your levels once. Every tool uses them.'],['mutations','Mutations','Which enchant to mutate, what to pick and when.'],['market','Market','What to sell now, and the patterns in your prices.'],['wiki','Wiki','Every enchant, mine, pet and formula, offline.'],['tutorial','Tutorial','How to use BoundCore, in eight short steps.']]
// ── The right column of Home ─────────────────────────────────────
// Every box is a heading that opens its page (a click on empty space counts too) and one line per item.
const sideBox=(id,open,title,note,body,extra='')=>'<section class="sideBox" id="'+id+'"><div class="sideHead"><h2>'+(open?'<button class="whole" '+open+'>'+title+'</button>':title)+'</h2>'+(note?'<span>'+note+'</span>':'')+extra+'</div>'+body+'</section>'
const sideRow=(tag,attrs,art,name,value)=>'<'+tag+' class="row" '+attrs+'>'+art+'<span>'+name+'</span>'+value+'</'+tag+'>'
// The Elder Mine that opens first, the Millennium Mine, then your other Elder Mines. The one you unlock next is only a small note.
function elderHome(){
 const now=Date.now(),mine=mineKey(),open=openElders().map(m=>({m,t:elderTime(m,now)})).sort((a,b)=>b.t.open-a.t.open||a.t.left-b.t.left),later=elderMines.find(m=>m.prestige>+state.prestige)
 const rows=open.map(({m,t})=>sideRow('a','href="#wiki/mines/'+m.id+'" data-tiphead="'+m.name+'" data-tip="'+(t.open?'Open ':'Opens ')+elderAt(t)+'. '+m.average+' gems per block'+(averageOf(mine)&&mine.length===1?', and '+averageOf(mine)+' in your mine '+mine:'')+'."',picture('mines/'+m.id),m.name,'<b data-elder="'+m.id+'" data-short'+(t.open?' class="gain"':'')+'>'+elderShort(m)+'</b>'))
 if(hasMillennium())rows.splice(1,0,millenniumRow())
 return sideBox('homeElders','data-go="wiki/topic/elder-mines"','Elder Mines',rows.length?'opens in':'',rows.join('')+(later?'<a class="soonMine" href="#wiki/mines/'+later.id+'">'+later.name+' unlocks at Prestige '+later.prestige+'</a>':''))
}
function sellHome(){
 const last=lastBoard();if(!last)return sideBox('homeSell','data-page="market"','Sell or keep','','<p>Update market to see what to sell.</p>')
 const {rows,old,some,time}=priceRows(readTrends()),line=r=>sideRow('button','data-block="'+r.i+'" data-tiphead="'+names[r.i]+'" data-tip="Pays '+r.v+' gems, '+Math.abs(r.off).toFixed(0)+'% '+(r.off>0?'more':'less')+' than usual. It can be anything from '+r.band[0]+' to '+r.band[1]+'."',blockPicture(names[r.i]),names[r.i],'<b>'+r.v+'</b><em class="'+(r.off>0?'gain':'loss')+'">'+signed(r.off)+'%</em>')
 const list=(id,title,a)=>'<h3>'+title+'</h3><div data-list="'+id+'">'+(a.length?a.slice(0,8).map(line).join(''):'<p>None right now.</p>')+'</div>'
 return sideBox('homeSell','data-page="market"','Sell or keep','<i'+(old&&lastBoard().start?' data-tiphead="Starting prices" data-tip="BoundCore came with these prices. They are not today’s. Update the market before you sell."':old?' class="warn" data-tiphead="Out of date" data-tip="Prices have moved since. Update the market before you sell."':some?' data-tiphead="Your mine only" data-tip="These are the blocks from your mine. The other prices are out of date. Stop at the price board in Wardenfall for all of them."':'')+'>'+(some?'your mine, ':'')+(old&&lastBoard().start?'starting prices':ago(time))+'</i>',list('sell',old?'Paid more than usual':'Sell these',rows.filter(r=>r.off>=3).sort((a,b)=>b.off-a.off))+list('keep',old?'Paid less than usual':'Keep these if you can',rows.filter(r=>r.off<=-3).sort((a,b)=>a.off-b.off)))
}
function movesHome(){
 const [before,last]=state.history.filter(o=>!o.part).slice(-2);if(!last||before.start)return ''
 const moves=bigMoves(last.values,before.values)
 return sideBox('homeMoves','data-page="market"','Biggest price moves','',moves.length?'<div class="moveList" tabindex="0" aria-label="Biggest price moves">'+moves.map(o=>sideRow('button','data-block="'+o.i+'" data-tiphead="'+names[o.i]+'" data-tip="Gems for one block, now and at your update '+ago(before.time)+'. That is '+signed(o.part)+'%."',blockPicture(names[o.i]),names[o.i],'<b class="'+(o.by>0?'gain':'loss')+'"><small>'+o.was+' →</small> '+o.v+'</b>')).join('')+'</div>':'<p>No big moves since your update '+ago(before.time)+'.</p>')
}
// Home never scrolls. When the column is too tall, the price moves shrink first and scroll inside their own box, then the lists get shorter step by step, your procs last. Eggs and mines always stay.
const oneScreen=matchMedia('(min-width:900px) and (min-height:600px)')
function fitHome(){
 const side=$('homeSide');if(!side||current!=='home')return
 const lists=Object.fromEntries([...side.querySelectorAll('[data-list]')].map(l=>[l.dataset.list,[...l.children]])),over=()=>side.scrollHeight>side.clientHeight
 for(const el of side.querySelectorAll('#homeMoves,.soonMine,#homeSell'))el.hidden=false;for(const rows of Object.values(lists))for(const r of rows)r.hidden=false
 // Always shortens the longest list first, down to the given lengths.
 const trim=least=>{while(over()){
  const [id,rows]=Object.entries(lists).map(([id,rows])=>[id,rows.filter(r=>!r.hidden)]).filter(([id,rows])=>rows.length>least[id]).sort((a,b)=>b[1].length-a[1].length)[0]||[]
  if(!id)return;rows.at(-1).hidden=true
 }}
 if(!oneScreen.matches){for(const rows of Object.values(lists))rows.slice(5).forEach(r=>r.hidden=true);return}
 for(const least of [[3,9],[2,7],[1,6],[1,1]])trim({sell:least[0],keep:least[0],procs:least[1]})
 // A low window with many eggs and maps: what the Market page shows too goes first.
 for(const el of side.querySelectorAll('#homeMoves,.soonMine,#homeSell'))if(over())el.hidden=true
}
// Shows "Out of date" on the button in the side menu, and works the open page out again when a price passes its hour.
let priceState=''
function checkPrices(quiet=false){
 const old=marketOld(),b=$('quickPrices'),now=state.midpoints?'':names.map((_,i)=>{const r=state.history.findLast(o=>o.values[i]>0);return r&&!priceOld(r.time)?1:0}).join('')
 b.classList.toggle('old',old);b.innerHTML=shotLabel('market')+(old?'<small>'+(lastBoard().start?'Starting prices':'Out of date')+'</small>':'');b.setAttribute('aria-label','Update market'+(old?lastBoard().start?', starting prices':', out of date':''))
 const moved=!quiet&&priceState&&priceState!==(now||'wiki');if(moved){
  // Not while you are typing or have a window open. The next check tries again.
  if(document.querySelector('dialog[open]')||document.activeElement?.matches?.('input,select'))return
  setupBar();if(current==='market')marketView();else if(['home','next','sim','builder','profile','mutations'].includes(current))refresh()
 }
 priceState=now||'wiki'
}
// The two buttons for a screenshot look the same everywhere: in the side menu, on Home and in the Tutorial.
const shotLabel=kind=>kind==='stats'?picture('topic/combat-level')+'Update stats':picture('blocks/emerald_block')+'Update market'
const shotButton=(kind,extra='')=>'<button '+extra+' '+(kind==='stats'?'data-stats':'data-prices')+'>'+shotLabel(kind)+'</button>'
// The big card at the top: who you are, your stats and what is on your pickaxe. The three headings open their pages.
function meHome(){
 const p=+state.prestige,plan=prestigePlan(),s=rankShot(),log=statLog(),rank=storeRank(),a=state.build,name=state.me?.name
 const facts=[state.gems!=null&&['gems',fmt(state.gems),'gems'],state.shards!=null&&['shards',fmt(state.shards),'shards'],s&&plan&&['xp',Math.floor(100*Math.min(1,s.total/rankEnds[p].at(-1)))+'%','of the XP for Prestige '+plan.to]].filter(Boolean)
 const stats=log.length?'<div class="stats">'+statRows(log,true)+'</div>':'<p>'+(noModHome()?'Type <b>/xpinfo</b> in the game, take a screenshot of the whole text and paste it here. Your exact XP and skills show up here.':'Type <b>/xpinfo</b> in the game. Your exact XP and skills show up here by themselves. A screenshot of the /xpinfo text works too.')+'</p>'+shotButton('stats')
 const kit=a.length?'<div class="onPick'+(a.length>8?' many':'')+'">'+a.map(n=>'<button data-info="'+idOf(n)+'" aria-label="'+n+', level '+lv(n)+'">'+icon(n)+'<span>'+n+'</span><b>'+lv(n)+'</b></button>').join('')+'</div>':'<p>Nothing on your pickaxe yet.</p><button data-page="sim">Find a build</button>'
 return '<div class="card meHome"><div class="meLine"><button class="face" data-page="profile" aria-label="Open your profile">'+meArt()+'</button><div class="who"><h2><button data-page="profile">'+(name?esc(name):'Your profile')+'</button></h2><p>Prestige '+p+', rank '+state.rank+(rank?' · '+rank.name:'')+'</p>'+petLine(true)+'</div>'
 +(facts.length?'<dl>'+facts.map(([id,v,text])=>'<div data-fact="'+id+'"><dt>'+glyph(id)+v+'</dt><dd>'+text+'</dd></div>').join('')+'</dl>':'')+'</div>'
 +'<section><div class="meSub"><h3>Your stats</h3>'+(log.length?'<span>'+ago(log.at(-1).time)+'</span>'+(log.length>1?'<button class="link" data-earlier>Earlier</button>':''):'')+'</div>'+stats+'</section>'
 +'<section><div class="meSub"><h3><button data-page="builder">On your pickaxe</button></h3><span><i>'+pickNow().name+(a.length?', ':'')+'</i>'+(a.length?weight(a)+' of '+state.cap+' weight':'')+'</span></div>'+kit+'</section></div>'
}
const signed=n=>(n>0?'+':'−')+Math.abs(n).toFixed(0)
// Gems times percent: a big change on an expensive block counts, a jump from 1 to 3 gems does not, and neither does a small step on a 200 gem block.
const bigMoves=(now,then)=>now.map((v,i)=>({i,v,was:then[i],by:v-then[i],part:100*(v/then[i]-1)})).filter(o=>o.v>0&&o.was>0&&Math.abs(o.by)>=3&&Math.abs(o.part)>=5).sort((a,b)=>Math.abs(b.by*b.part)-Math.abs(a.by*a.part))
// Puts new content into a page and leaves everything that is the same where it is. While you mine a page is drawn again every second, and a new button under the cursor would light up again each time.
function redraw(box,html){
 const next=document.createElement('template');next.innerHTML=html;patchNodes(box,next.content)
}
const nodeKey=n=>n.nodeType===1?n.tagName+'#'+(n.id||n.dataset?.page||n.dataset?.session||''):String(n.nodeType)
function patchNodes(old,now){
 let at=old.firstChild
 for(const n of [...now.childNodes]){
  const key=nodeKey(n);let same=at
  while(same&&nodeKey(same)!==key)same=same.nextSibling
  if(!same){old.insertBefore(n,at);continue}
  while(at!==same){const gone=at;at=at.nextSibling;gone.remove()}
  at=at.nextSibling
  if(n.nodeType!==1){if(same.data!==n.data)same.data=n.data;continue}
  // What you can type or choose in starts fresh, as it always did.
  if(n.matches('input,select,textarea,svg')){if(!n.matches('svg')||!same.isEqualNode(n))same.replaceWith(n);continue}
  for(const a of [...same.attributes])if(!n.hasAttribute(a.name)&&!(a.name==='open'&&n.matches('details')))same.removeAttribute(a.name)
  for(const a of n.attributes)if(same.getAttribute(a.name)!==a.value)same.setAttribute(a.name,a.value)
  patchNodes(same,n)
 }
 while(at){const gone=at;at=at.nextSibling;gone.remove()}
}
function home(){
 // Live numbers redraw this page while you may be scrolling the price moves.
 const at=document.querySelector('.moveList')?.scrollTop
 redraw($('home'),'<div id="homeMain">'+meHome()
 +'<div class="toolBox"><div class="toolGrid">'+tools.map(([id,name,text])=>'<button class="card tool" data-page="'+id+'" data-tiphead="'+name+'" data-tip="'+explain[id]+'">'+toolIcon(id)+'<b>'+name+'</b><span>'+text+'</span></button>').join('')+'</div></div>'
 +modOldLine()+startLine()
 +(noModHome()?noModLine():gameHome())+'</div><aside id="homeSide" aria-label="At a glance">'+hatchHome()+mapHome()+elderHome()+(window.desk?.onLive?sessionHome():'')+sellHome()+movesHome()+'</aside>')
 fitHome();if(at)document.querySelector('.moveList')?.scrollTo(0,at)
}
addEventListener('resize',fitHome)
function tutorial(){
 const step=(n,title,text,action)=>'<li class="card"><span class="place">'+n+'</span><div><h2>'+title+'</h2>'+text+'</div>'+action+'</li>'
 const fills=[['topic/enchanting','The enchants on your pickaxe and their levels'],['topic/pickaxes','Your pickaxe and weight limit'],['blocks/emerald_block','Your gems, shards and sales'],['topic/combat-level','Your prestige and rank'],['mines/'+mineKey().toLowerCase(),'Today’s prices, in your mine and at the price board'],['items/treasure_luxury','Your treasure maps']]
 // Somebody without the mod types everything, so the guide to it is all that changes.
 $('tutorial').innerHTML='<div class="card dumpStep"><div class="dumpSay"><span class="place">1</span><h2>Put the mod in Minecraft</h2><p>BoundCore is two files: the app you’re looking at, and a mod that tells the app what happens in your game. '+modLink()+'. If your browser warns you about the file, choose Keep. Then pick your launcher:</p></div><div class="dumpGets"><h3>Fills in by itself</h3><ul>'
 +fills.map(([art,text])=>'<li>'+picture(art)+text+'</li>').join('')+'</ul>'+(game.time?'<p class="got">Last heard '+ago(game.time)+'</p>':'')+'</div><div class="dumpWide">'+guideBox()+modStatus()+'</div></div><ol class="steps">'
 +step(2,'Join MineBounds','<p>Start the game from that profile and go to Exiles with your pickaxe on you. The symbol next to <b>Live</b> turns green, and everything in the list above fills in. Then type <b>/xpinfo</b> in the chat, because that is the only way to get your exact XP and skills.</p>','<button data-page="live">Open Live</button>')
 +step(3,'Fill in what the mod can’t see','<p><b>Turbo upgrade:</b> in the game, sneak and right-click with your pickaxe, then open Turbo. Pick the same one in Setup.</p><p><b>Other enchants:</b> the ones on your pickaxe are filled in. Add the ones you own but aren’t using, and '+(state.onlyOwned?'leave out the ones you don’t own':'put 0 for the ones you don’t own')+'.</p><p><b>Pets:</b> type their levels on the Profile page.</p>','<div class="stack"><button data-setup>Open setup</button><button data-page="library">Enter levels</button><button data-page="profile">Add pets</button></div>')
 +step(4,'Get today’s prices','<p>Walk up to the price board in Wardenfall. The mod reads all 42 prices in a moment. In a mine it reads the blocks of that mine. Prices count for an hour, so stop by again when Update market says “Out of date”.</p><details class="shotHelp"><summary>Without the mod</summary><p>Take a screenshot of both columns of the price board, like this one. Come back here and press Ctrl+V on any page.</p><img class="sample board" src="pictures/market-prices.png" width="875" height="744" alt="The game’s price board: two columns of blocks from Amethyst Block to Cobalt, each with its price and latest change"></details>',shotButton('market'))
 +step(5,'Pick a goal in the Build Explorer','<p>The app tries thousands of combinations, then plays the best ones in a simulated mine. Click a build to see what each enchant adds, which pets fit and how to play it. “Use this build” puts it on your pickaxe.</p>','<button data-page="sim">Open Build Explorer</button>')
 +step(6,'Fine-tune in the Pickaxe Builder','<p>Swap enchants and watch the results change. “Next upgrades” shows where your shards do the most for that build. “Keep” makes sure an enchant stays in every suggestion.</p>','<button data-page="builder">Open Pickaxe Builder</button>')
 +step(7,'Ask for your Next Move','<p>Your shards and gems come from the game. The app shows the best thing to do first, then what to buy after it. Press “I bought it” and the next step moves up. The plan stays as it is until you press “Make a new plan”.</p>','<button data-page="next">Open Next Move</button>')
 +step(8,'Mine, and see what you really earn','<p>You decide when a session is measured. Without the button, no session is recorded. Your pickaxe, money and prices still update.</p><ol class="todo"><li>Sell what you still have, and type <b>/xpinfo</b>.</li><li>Press <b>Look for a mining session</b> in the Mining log, on Live or on Home. It starts with the next block you break.</li><li>Mine. Selling in between is fine.</li><li>At the end, sell your blocks and type <b>/xpinfo</b> again.</li><li>Press <b>End session</b>, or wait and it saves by itself.</li></ol><p>A session stops when you leave the mine or don’t break a block for a minute. One press is for one session, so press the button again for the next.</p><p>Putting other enchants on your pickaxe ends the session too, so every build gets its own numbers. Sell before you switch.</p><p><b>If you upgrade one enchant by more than 5 levels in total during a session, that session is deleted.</b> Press End session before a big upgrade.</p><p>After three sessions, Next Move plans with your own income.</p>','<button data-page="log">Open Mining log</button>')
 +'</ol>'+(window.desk?'<div class="thin"><p>Want a quick look at where everything is, or the first setup once more? Nothing you entered is lost.</p><button data-tour>Show me around</button><button data-setupagain="hello">Open the setup</button></div><div class="card"><h2>When something doesn’t work</h2><dl class="read cols"><div><dt>The symbol stays red</dt><dd>Join MineBounds first, with the profile that has the mod in it. The mod does nothing on other servers or in single player.</dd></div><div><dt>The game doesn’t start</dt><dd>Check that the profile is Fabric '+modGame+' and that Fabric API is there. Lunar brings it along. Only one file that starts with “boundcore-link” may be in the folder mods.</dd></div><div><dt>BoundCore can’t find the mod</dt><dd>It looks through all your drives, which can take a minute. You can also press “Choose the folder yourself” above and pick the folder of your profile, or the folder “mods” in it. Still nothing? Press “Copy info for help” and send it with your question.</dd></div><div><dt>A new version of the mod</dt><dd>The mod can’t update itself. BoundCore tells you on Home when there is a newer one and shows how to swap it.</dd></div><div><dt>BoundCore was closed</dt><dd>That’s fine. The mod writes everything down, and BoundCore catches up at the next start.</dd></div><div><dt>What the mod does</dt><dd>It only reads and writes a file on your PC. It never clicks, moves or mines, shows nothing on your screen, and keeps no chat and no other players’ names.</dd></div></dl></div>':'')+'<div class="two"><div class="card"><h2>How to read a result</h2><dl class="read"><div><dt>The big number</dt><dd>The average you can expect, compared with plain mining. “+60% gems” means 160 gems where plain mining gives 100.</dd></div><div><dt>In a normal hour</dt><dd>Luck. Procs are random, so one hour is better than the next. Eight of ten hours land inside this range, and it shrinks the longer you mine.</dd></div><div><dt>Not published</dt><dd>A few game values, such as how much crumbles in a blast, are only described in words by the wiki. This shows how far the result moves if our reading is off.</dd></div><div><dt>What an enchant adds</dt><dd>How much the build loses if you take that enchant off.</dd></div></dl></div>'
 +'<div class="card"><h2>What the simulation does</h2><p>It fills a pit of 131,000 blocks with your mine’s real block mix, then mines it one hit at a time. Every proc, blast, cooldown and converted block happens in place, so overlapping explosions and half-empty rock count.</p><p>The simulated player walks to fresh rock, picks up what is in reach and goes after valuable blocks your enchants create. A pit refills at 40% mined, as in the game.</p><p>Your mutations are included. Turbo time counts too, at 17.7 blocks per second, as measured in recorded sessions. Not included: boosters, banker bonuses, utility items and other players in your way.</p></div></div>'
 +'<div class="card"><h2>Good to know</h2><dl class="read cols"><div><dt>Proc</dt><dd>An enchant going off. Each one rolls on every block you mine by hand.</dd></div><div><dt>Crumble</dt><dd>Blocks an explosion destroys without dropping anything. Rare blocks survive better.</dd></div><div><dt>Turbo</dt><dd>A bar that fills as you mine. When it is full you break blocks instantly for a few seconds.</dd></div><div><dt>Weight</dt><dd>Each enchant has one. Go over your limit and every enchant switches off.</dd></div><div><dt>Every tenth level</dt><dd>Levels 10, 20, 30 and so on add much more than the ones between.</dd></div><div><dt>Alerts</dt><dd>Add your pet eggs on Home. While BoundCore is open it tells you when one hatches, 30 minutes before an Elder Mine opens, and when it opens.</dd></div><div><dt>Hover</dt><dd>Point at any enchant, number or setting for an explanation. Click an enchant to open its wiki page.</dd></div></dl></div>'
}
