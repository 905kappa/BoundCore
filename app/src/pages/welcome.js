// The first start: BoundCore introduces itself, reads your game or asks a few questions, gives a first real answer and shows you around.
// Only for somebody with nothing saved. boundCoreWelcome remembers where you were ({step, mod, since}), and players from before this version never get one.
const welcomeKey='boundCoreWelcome'
const readWelcome=()=>{try{return JSON.parse(localStorage[welcomeKey]||'null')}catch{return null}}
let welcome=readWelcome()
function keepWelcome(change){welcome={...welcome,...change};try{localStorage[welcomeKey]=JSON.stringify(welcome)}catch{}}
// Called by app.js before anything is saved. Gives what a new player starts with: nothing but the starting prices.
function freshStart(){
 if(!readWelcome())keepWelcome({step:'hello',mod:null,since:updates[0].version})
 return {build:[],lv:{},prestige:'0',rank:'A',cap:pickById('scrap').cap,onlyOwned:true,history:structuredClone(startPrices)}
}
// ── Starting prices ──
const startDay=o=>new Date(o.time).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})
// ── The steps ────────────────────────────────────────────────────
const welcomeView={shown:'',games:null,searching:false,run:0,answer:null,part:0,text:'',error:'',used:false,open:false,seen:0}
const welcomeSteps=()=>['hello','install','game','rest','answer'],welcomeBack={install:'hello',game:'install',rest:'game',form:'hello'}
const inWelcome=()=>!!welcome&&!['done','skipped'].includes(welcome.step)
const knownEnchants=()=>Object.values(state.lv).filter(v=>+v>0).length
const many=(n,one,more=one+'s')=>n+' '+(n===1?one:more)
const command=text=>'<code class="command">'+text+'</code>'
// ── Putting the mod in ── The same guide stands in the first start, in the Tutorial and on Live.
// The mod can't update itself. `modVersion` is the one that belongs to this version of the app, so raise it with every new mod. desk.modPage is the page to download it from, and stays empty until the mod is there.
const modVersion='0.5.0',modFile='boundcore-link-'+modVersion+'.jar',modGame='26.4.1',outLink=(url,text)=>'<a href="'+url+'" target="_blank" rel="noopener">'+text+' ↗</a>'
const modFrom=()=>window.desk?.modPage?outLink(desk.modPage,'BoundCore page on GitHub'):'BoundCore page on GitHub'
// The file itself, from the release this app came with. Before that release is public there is only the page.
const modLink=()=>window.desk?.files?outLink(desk.files+modFile,'Download '+modFile):'Download <b>'+modFile+'</b> from the '+modFrom()
const inFolder='Put <b>'+modFile+'</b> into the folder <b>mods</b> and start the game from this profile.'
const apiLink={modrinth:'https://modrinth.com/mod/fabric-api',curseforge:'https://www.curseforge.com/minecraft/mc-mods/fabric-api'}
const guides=[
 ['lunar','Lunar Client',['Press Create Profile and Wizard, choose <b>Fabric</b> and version <b>'+modGame+'</b>. Already have a profile like that? Use it. '+outLink('https://support.lunarclient.com/solutions/how-to-create-a-lunar-client-profile','Lunar’s guide'),'Open that profile’s <b>Mods</b> and drag <b>'+modFile+'</b> into the window. '+outLink('https://lunarclient.com/news/how-to-add-your-own-mods-to-lunar-client','Lunar’s guide'),'Start the game from this profile. Lunar brings Fabric and Fabric API along, so you download nothing else.'],['https://www.lunarclient.com/download','Get Lunar Client']],
 ['minecraft','Minecraft Launcher',['Close Minecraft and its launcher. Download the '+outLink('https://fabricmc.net/use/installer/','Fabric installer')+', open it, choose version <b>'+modGame+'</b> and press Install.','Download '+outLink(apiLink.modrinth,'Fabric API')+' for '+modGame+'.','Press Windows + R, type <b>%appdata%\\.minecraft</b> and press Enter. Put Fabric API and <b>'+modFile+'</b> into the folder <b>mods</b>. Make that folder if it isn’t there.','Choose the Fabric profile in the launcher and press Play.'],['https://docs.fabricmc.net/players/installing-fabric/windows','Fabric’s guide']],
 ['modrinth','Modrinth App',['Make an instance with <b>Fabric</b> and version <b>'+modGame+'</b>, or use one you have. The app downloads Fabric for you.','Press Add Content in the instance and add '+outLink(apiLink.modrinth,'Fabric API')+'.','Right-click the instance and choose Open folder. '+inFolder],['https://modrinth.com/app','Get the Modrinth App']],
 ['curseforge','CurseForge',['Open Minecraft in the app, press Create, choose <b>Fabric</b> and version <b>'+modGame+'</b>, or use a profile you have. The app downloads Fabric for you. '+outLink('https://blog.curseforge.com/how-to-install-fabric-for-minecraft/','CurseForge’s guide'),'Press the three dots next to Play, then Add Content, and add '+outLink(apiLink.curseforge,'Fabric API')+'.','Press the three dots again, then Open Folder. '+inFolder],['https://www.curseforge.com/download/app','Get CurseForge']],
 ['other','Prism and others',['Make a profile with <b>Fabric</b> and version <b>'+modGame+'</b>, or use one you have. Most launchers download Fabric for you.','Add '+outLink(apiLink.modrinth,'Fabric API')+' to it, for the same version.','Open the folder of that profile. '+inFolder]]
]
let guideOn=''
const guideFor=()=>guideOn||(all=>{const o=all?.find(o=>o.link)||all?.toSorted((a,b)=>b.used-a.used)[0];return !o||o.launcher==='Lunar Client'?'lunar':o.launcher==='Minecraft Launcher'||o.launcher==='Minecraft'?'minecraft':o.launcher==='Modrinth App'?'modrinth':o.launcher==='CurseForge'?'curseforge':'other'})(welcomeView.games)
const guideBox=()=>{const on=guideFor(),g=guides.find(g=>g[0]===on);return '<div class="guide" data-guidebox><div class="guideTabs" role="group" aria-label="Your launcher">'+guides.map(([id,name])=>'<button data-guide="'+id+'" aria-pressed="'+(id===on)+'">'+name+'</button>').join('')+'</div><ol>'+g[2].map(t=>'<li>'+t+'</li>').join('')+'</ol>'+(g[3]?'<p class="hint">'+outLink(...g[3])+'</p>':'')+'</div>'}
// Whether the mod is in place. It looks again every few seconds while you can see it.
const gameTitle=o=>'<b>'+esc(o.launcher+(o.name?', '+o.name:''))+'</b>'
// The game folder with the mod in it, the one played last first.
const modAt=all=>all?.filter(o=>o.link).sort((a,b)=>b.used-a.used)[0]
// Why the mod says nothing although it is there. It goes by how the game last started, and only when that was after the mod was last heard.
function modTrouble(o,all){
 const last=(o.live||0)+6e4,other=all.filter(x=>x!==o&&x.log&&x.log.time>last&&x.log.time>(o.log?.time||0)).sort((a,b)=>b.log.time-a.log.time)[0],l=o.log
 if(liveOn())return ''
 if(other)return 'You last played with '+gameTitle(other)+', but the mod is in '+gameTitle(o)+'. Start the game from the profile with the mod, or put the mod into the other one too.'
 if(!l||l.time<=last)return ''
 if(l.stopped)return 'The game didn’t start last time, because Fabric found mods that don’t fit together.'+(l.stopped.length?' Fabric’s advice: <b>'+l.stopped.map(esc).join(' ')+'</b>':' The window of the game said which ones.')
 if(l.version&&!l.fabric)return 'You last started Minecraft '+esc(l.version)+' without Fabric. Choose the Fabric version in your launcher.'
 if(l.version&&!/^26\.4(\.|$)/.test(l.version))return 'You last started Minecraft '+esc(l.version)+'. The mod needs '+modGame+'.'
 if(l.mod===false)return 'The game was started before the mod was there. Close Minecraft and start it again.'
 if(l.other)return 'You last joined another server. The mod only works on <b>minebounds.com</b>.'
 return ''
}
// The profiles found on this PC, so nobody has to look for their folder mods.
const profileList=all=>{const l=all.toSorted((a,b)=>b.used-a.used).slice(0,4);return '<div class="profiles"><p>'+(l.length===1?'BoundCore found this profile. Open its folder and put the mod in:':'BoundCore found these profiles, the one you played last first. Open the folder of yours and put the mod in:')+'</p><ul>'+l.map(o=>'<li><div>'+gameTitle(o)+(o.log?.version?' <span>Minecraft '+esc(o.log.version)+(o.log.fabric?', Fabric':', no Fabric')+'</span>':'')+'<small>'+esc(o.dir)+'</small></div><button data-openmods="'+esc(o.dir)+'">Open mods folder</button></li>').join('')+'</ul></div>'}
function modState(){
 const all=welcomeView.games,title=gameTitle,box=(text,warn,button='Not this one?')=>'<div class="found'+(warn?' warnBox':' goodBox')+'"><div>'+text+'</div>'+(button?'<button class="link" data-folder>'+button+'</button>':'')+'</div>'
 if(!window.desk)return ''
 if(!all)return '<p class="found"><i class="pulse"></i>Looking for the mod…</p>'
 const o=modAt(all),open=o=>' <button class="link" data-openmods="'+esc(o.dir)+'">Open mods folder</button>'
 if(o&&o.link<2&&modOld())return box('<p>There is an older BoundCore Link in '+title(o)+'. This app needs '+modVersion+'.</p>',true,'')+'<p><button data-modnew>How to update it</button></p>'
 if(o?.link>1)return box('<p>There is more than one BoundCore Link in '+title(o)+'. Keep only the newest file, or the game may not start.'+open(o)+'</p>',true,'')
 if(o&&!o.api&&o.launcher!=='Lunar Client'&&!/lunarclient/i.test(o.dir))return box('<p>BoundCore Link is in '+title(o)+', but Fabric API is missing there. The game won’t start without it. Get '+outLink(apiLink.modrinth,'Fabric API')+' for '+modGame+' and put it into the same folder.'+open(o)+'</p>',true)
 if(o){const why=modTrouble(o,all);return box('<p>BoundCore Link is in '+title(o)+'.'+(why||liveOn()?'':' Start the game from there and join MineBounds Exiles.')+'</p>'+(why?'<p>'+why+'</p>':''),!!why)}
 const off=all.find(o=>o.off),astray=all.find(o=>o.astray),own=welcomeView.picked&&all.find(o=>o.chosen)
 if(off)return box('<p>BoundCore Link is in '+title(off)+', but it is switched off. Switch it on in the list of mods in your launcher.</p>',true)
 if(astray)return box('<p>BoundCore Link is in the wrong place in '+title(astray)+(astray.astray==='.'?', next to the folder <b>mods</b>':', in <b>'+esc(astray.astray)+'</b>')+'. Move it right into the folder <b>mods</b>.'+open(astray)+'</p>',true)
 if(own)return box('<p>The mod isn’t in the folder you chose, <b>'+esc(own.dir)+'</b>. Put <b>'+modFile+'</b> into its folder <b>mods</b>, or choose another folder.'+open(own)+'</p>',true,'Choose another folder')
 if(!all.length&&!welcomeView.seeking)return box('<b>BoundCore can’t find Minecraft on this PC</b><p>Choose your Minecraft folder: the one with “mods” in it.</p>',true,'Choose the folder')
 return '<div class="found"><i class="pulse"></i><p>'+(welcomeView.seeking?'Looking through your drives for Minecraft…':'The mod isn’t there yet. BoundCore keeps looking and tells you here.')+'</p><button class="link" data-folder>Choose the folder yourself</button></div>'+(all.length?profileList(all):'')
}
const modStatus=()=>'<div data-modstatus aria-live="polite">'+modState()+'</div>'+(window.desk?.copyInfo?'<p class="hint helpInfo"><button class="link" data-copyinfo>Copy info for help</button> <span>Doesn’t work? This copies what BoundCore found, to send to whoever helps you. Your Windows name and your chat are left out.</span></p>':'')
// ── A newer mod ── The app brings the number of the mod it belongs with. Older files in your mods folder, or an older mod heard in the game, get a notice until the new one is in place.
const olderThan=(a,b)=>{const x=String(a).split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++)if((x[i]||0)!==(y[i]||0))return (x[i]||0)<(y[i]||0);return false}
const jarVersion=name=>name.match(/\d+\.\d+(?:\.\d+)?/)?.[0]||''
function modOld(all=welcomeView.games,heard=live.join?.mod){
 if(!window.desk||!all)return null
 const at=all.filter(o=>o.link).sort((a,b)=>b.used-a.used)[0]
 if(!at)return heard&&olderThan(heard,modVersion)?{have:heard,old:[],has:false}:null
 const known=at.jars.map(name=>({name,v:jarVersion(name)})).filter(o=>o.v),old=known.filter(o=>olderThan(o.v,modVersion)).map(o=>o.name),has=known.some(o=>!olderThan(o.v,modVersion))
 // A file with another name says nothing, so then it goes by what the game said.
 if(!known.length)return heard&&olderThan(heard,modVersion)?{at,have:heard,old:at.jars,has:false}:null
 return old.length?{at,have:jarVersion(old[0]),old,has}:null
}
const modOldLine=()=>{const o=modOld();return o?'<div class="thin ask"><p><b class="warn">'+(o.has?'The old BoundCore Link is still there.':'There is a new version of the BoundCore Link mod.')+'</b> '+(o.has?'Delete it, or the game may not start.':'You have '+esc(o.have)+', the new one is '+modVersion+'.')+'</p><button class="primary" data-modnew>Show me how</button></div>':''}
function modNewSteps(){
 const o=modOld();if(!o)return '<div class="found goodBox"><p><b>All done.</b> BoundCore Link '+modVersion+' is in place. Start the game and join MineBounds.</p></div>'
 const files=o.old.map(f=>'<b>'+esc(f)+'</b>').join(' and '),step=(done,text)=>'<li'+(done?' class="done"':'')+'>'+text+'</li>'
 return '<ol>'+step(false,'Close Minecraft. While it runs, Windows won’t let you delete the old file.')
 +step(o.has,modLink()+'. If your browser warns you about the file, choose Keep.')
 +step(false,'Open the folder <b>mods</b> of the profile you play with'+(o.at?', '+gameTitle(o.at)+'. <button data-openmods>Open the folder</button><small>'+esc(o.at.dir)+'</small>':'.'))
 +step(false,'Delete the old file'+(files?', '+files:', the one that starts with “boundcore-link”')+'. With both in there, the game may not start.')
 +step(o.has,'Put <b>'+modFile+'</b> into that same folder.')+'</ol><div class="found"><i class="pulse"></i><p>BoundCore looks at the folder and tells you here when it’s right.</p></div>'
}
function modNewWindow(){
 $('info').innerHTML='<div class="line"><h2>Update the BoundCore Link mod</h2><button class="quiet" data-close>Close</button></div><p>The app updates itself, but the mod can’t. You swap one file, and nothing you saved is lost.</p><div class="guide" data-modsteps aria-live="polite">'+modNewSteps()+'</div>'
 if(!$('info').open)$('info').showModal()
}
let modLine=''
function drawModStatus(){
 const now=modOldLine();if(now!==modLine){modLine=now;if(current==='home')home();else redrawLive()}
 const at=document.querySelector('#info[open] [data-modsteps]');if(at){const steps=modNewSteps();if(at.dataset.now!==steps){at.dataset.now=steps;at.innerHTML=steps}}
 for(const el of document.querySelectorAll('[data-modstatus]')){const now=modState();redraw(el,now)}
 for(const el of document.querySelectorAll('[data-guidebox]'))if(el.querySelector('[aria-pressed=true]').dataset.guide!==guideFor())el.outerHTML=guideBox()
}
function initGuide(){
 document.addEventListener('click',e=>{
  const g=e.target.closest('[data-guide]');if(g){guideOn=g.dataset.guide;const at=g.closest('[data-guidebox]');at.outerHTML=guideBox();drawModStatus();[...document.querySelectorAll('[data-guide="'+guideOn+'"]')].find(b=>b.offsetParent)?.focus({preventScroll:true})}
  if(e.target.closest('[data-modnew]'))modNewWindow()
  const m=e.target.closest('[data-openmods]');if(m){const dir=m.dataset.openmods||modOld()?.at?.dir;if(dir)desk.openMods(dir)}
  const c=e.target.closest('[data-copyinfo]');if(c)desk.copyInfo().then(ok=>{const s=c.nextElementSibling;s.textContent=ok?'Copied. Paste it with Ctrl+V where you ask for help.':'That didn’t work. Try it again.'})
  if(e.target.closest('[data-folder]'))desk.chooseFolder().then(all=>{if(all){welcomeView.games=all;welcomeView.picked=true;drawModStatus()}})
 })
 const look=()=>{if([...document.querySelectorAll('[data-modstatus],[data-modsteps]')].some(el=>el.offsetParent))findGames(true)}
 if(window.desk){setTimeout(findGames,3e3);setInterval(findGames,6e4)}
 setInterval(look,4e3);document.addEventListener('click',()=>setTimeout(look,50))
}
// What the game told about you, one row each.
function dumpRows(){
 const g=game.last,rows=[],add=(art,name,value)=>rows.push('<li style="--i:'+rows.length+'">'+art+'<span>'+name+'</span><b>'+value+'</b></li>')
 if(!game.time||game.odd)return ''
 if(g?.prestige!=null)add(picture('topic/combat-level'),'Rank','Prestige '+g.prestige+', rank '+g.rank)
 if(g?.gems!=null)add(glyph('gems'),'Gems',fmt(g.gems))
 if(g?.shards!=null)add(glyph('shards'),'Shards',fmt(g.shards))
 if(state.pick)add(picture('topic/pickaxes'),'Pickaxe',pickNow().name+', '+state.cap+' weight')
 const on=state.build
 if(on.length)rows.push('<li class="wide" style="--i:'+rows.length+'">'+picture('topic/enchanting')+'<span>Enchants on it</span><div class="kit">'+on.map(n=>'<button type="button" data-tiphead="'+esc(n)+'" data-tip="'+esc(effects[n])+'">'+icon(n)+esc(n)+' <small>'+lv(n)+'</small></button>').join('')+'</div></li>')
 const prices=state.history.findLast(o=>o.part||!o.start);if(prices)add(picture('blocks/emerald_block'),'Block prices',many(prices.values.filter(Boolean).length,'price'))
 if(game.maps?.length)add(picture('items/'+game.maps[0].id),'Treasure maps',game.maps.length)
 return '<ul class="gotList">'+rows.join('')+'</ul>'
}
const helloStep=()=>'<div class="hello"><div class="bigGem">'+$('logo').innerHTML+'</div><h1>Welcome to BoundCore</h1><p class="lead">BoundCore tells you the best enchants and upgrades for your pickaxe in MineBounds Exiles.</p></div>'
 +'<div class="modCard"><span class="tag">Recommended</span><h2>Connect it to your game</h2><p>BoundCore Link is a small mod for Minecraft Java. It tells this app what happens while you play, so you type almost nothing. You get it from the BoundCore page on GitHub, next to this app.</p>'
 +'<ul class="pluses"><li>Your rank, gems, shards, pickaxe and enchants fill in by themselves</li><li>Press one button before you mine and the session is measured: blocks, procs, Turbo and what you earn per hour</li><li>Block prices update when you walk past the price board</li></ul><p class="note">It only reads. It never clicks, moves or mines, and it keeps no chat and no other players’ names.</p>'
 +'<div class="line"><button class="primary big" data-w="install">Set up the mod</button><button class="big" data-w="mod">I already have it</button></div></div>'
 +'<div class="without"><div><button class="link" data-w="nomod">Continue without it</button><p>Everything about builds, enchants and mines still works. You type your own numbers, and you miss live sessions and automatic prices.</p></div></div>'
 +(window.desk?.zen?'<p class="aside"><button class="link" data-w="zen">Bring my data over from the Zen version</button></p>':'')
const noDesk=()=>'<h1>The mod needs the BoundCore app</h1><p class="lead">A page in the browser can’t read your game. Enter your numbers yourself here.</p><div class="line end"><button class="primary big" data-w="nomod">Enter my numbers</button></div>'
const installStep=()=>!window.desk?noDesk():'<h1>Put the mod in Minecraft</h1><p class="lead">'+modLink()+'. If your browser warns you about the file, choose Keep. Then pick your launcher.</p>'+guideBox()+modStatus()
 +'<p class="note">Leave BoundCore open while you do this. A new version of the mod later? Delete the old file first.</p><div class="line end"><button class="link" data-w="nomod">I’ll type my numbers myself</button><button class="primary big" data-w="mod">It’s in, go on</button></div>'
function gameStep(){
 if(!window.desk)return noDesk()
 const rows=dumpRows(),old=rows&&Date.now()-game.time>12e4,on=liveOn()
 return '<h1>'+(rows?old?'BoundCore already knows you':'Got it, that’s you':'Now join MineBounds')+'</h1>'+(rows?'':'<p class="lead">Your numbers show up here a moment later.</p>')
 +'<div class="gameGrid'+(rows?' got':'')+'"><div>'+(rows?'<p>'+(old?'This is from '+ago(game.time)+'. Join MineBounds and it changes here while you watch.':'From now on this keeps itself up to date while you play. BoundCore can stay open or closed: what you did meanwhile is read at the next start.')+'</p><p>Type <b>/xpinfo</b> in the game now and then. It is the only way to get your exact XP and skills.</p>'
  :'<ol class="todo"><li>Start Minecraft with the profile that has the mod in it.</li><li>Join MineBounds and go to Exiles. The mod only works there.</li><li>Have your pickaxe on you.</li><li>Type <b>/xpinfo</b> in the chat, so your exact XP comes along.</li></ol>'+modStatus())
 +'</div><div class="gotBox" aria-live="polite">'+(rows||'<div class="waiting"><i class="pulse"></i><b>'+(on?'Connected to Minecraft':'Waiting for the game…')+'</b><p>'+(on?'Take your pickaxe in your hand.':'This box fills in by itself.')+'</p></div>')+'</div></div>'
 +'<div class="line end">'+(rows?'':'<button class="link" data-w="nomod">I’ll type my numbers myself</button>')+'<button class="primary big" data-w="rest"'+(rows?'':' disabled')+'>Looks right, go on</button></div>'
}
const turboChoice=()=>'<label class="pickOne"><b>Turbo upgrade</b><span>In the game, sneak and right-click with your pickaxe, then open Turbo.</span><select data-wset="turbo"><option value="">Not sure yet</option>'+turboSteps.map(t=>'<option value="'+t.tier+'"'+(state.turboTier===t.tier?' selected':'')+'>'+(t.tier||'None yet')+'</option>').join('')+'</select></label>'
const rankChoice=()=>'<label class="pickOne"><b>Rank from the store</b><span>Ranks from the MineBounds store add a bonus to your gems and rank XP.</span><select data-wset="store"><option value="?">Not sure</option><option value=""'+(state.storeRank===''?' selected':'')+'>None</option>'+storeRanks.map(r=>'<option value="'+r.id+'"'+(state.storeRank===r.id?' selected':'')+'>'+r.name+', +'+Math.round(100*r.bonus)+'%</option>').join('')+'</select></label>'
const placeChoice=()=>'<label class="pickOne"><b>Prestige</b><select data-wset="prestige">'+options(Array.from({length:41},(_,i)=>i),+state.prestige)+'</select></label><label class="pickOne"><b>Rank</b><select data-wset="rank">'+options([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].slice(0,lastRank(+state.prestige)+1),state.rank)+'</select></label>'
const moneyChoice=()=>[['shards','Shards'],['gems','Gems']].map(([k,name])=>'<label class="pickOne"><b>'+name+'</b><input data-wset="'+k+'" inputmode="decimal" autocomplete="off" placeholder="Such as 12k" value="'+(state[k]?fmt(state[k]):'')+'"></label>').join('')
// Every enchant you can have by now. Empty means you don't own it.
function ownGrid(){
 const list=data.filter(allowed).sort((a,b)=>(libraryPosition.get(a.name)??999)-(libraryPosition.get(b.name)??999))
 return '<div class="ownGrid">'+list.map(x=>{const v=state.lv[x.name];return '<label class="'+(v>0?'on':'')+'" data-tiphead="'+esc(x.name)+'" data-tip="'+esc(effects[x.name])+'">'+icon(x.name)+'<span>'+esc(x.name)+'</span><input type="number" min="0" max="100" step="1" inputmode="numeric" placeholder="–" data-wlevel="'+x.id+'" value="'+(v>0?v:'')+'" aria-label="'+esc(x.name)+' level"></label>'}).join('')+'</div>'
}
function restStep(){
 const pet=game.ask&&petById(game.ask.id),own=knownEnchants()
 return '<h1>What the mod can’t see</h1><p class="lead">Leave out what you don’t know. You can change everything later. Your pets go on the Profile page.</p>'
 +(pet?'<div class="petAsk">'+picture('pets/'+pet.id)+'<p>There was a <b>'+pet.name+', level '+game.ask.level+'</b>, next to you. Is it yours?</p><button class="primary" data-game="mine">Yes</button><button data-game="other">No</button></div>':'')
 +(game.last?'':'<div class="choices small">'+placeChoice()+'</div>')+'<div class="choices">'+turboChoice()+rankChoice()+'</div>'
 +'<details class="others"'+(welcomeView.open?' open':'')+'><summary>Enchants you own but don’t have on your pickaxe</summary><p>The game only shows the '+many(state.build.length,'enchant')+' on your pickaxe. Add the level of the others you own, and BoundCore can find better builds. Leave the rest empty. Enter jumps to the next one.</p>'+ownGrid()+'</details>'
 +'<div class="line end"><button class="primary big" data-w="answer"'+(own?'':' disabled')+'>Show me my best build</button></div>'
}
function formStep(){
 const pick=pickNow()
 return '<h1>Tell BoundCore about you</h1><p class="lead">Only your enchants really matter. Leave out what you don’t know.</p><div class="choices small">'+placeChoice()
 +'<label class="pickOne"><b>Pickaxe, weight</b><select data-wset="pick">'+openPicks().map(p=>'<option value="'+p.id+'"'+(p.id===pick.id?' selected':'')+'>'+p.name.replace(' Pickaxe','')+', '+p.cap+'</option>').join('')+'</select></label>'+moneyChoice()+'</div><div class="choices">'+turboChoice()+rankChoice()+'</div>'
 +'<h2 class="ownHead">Your enchants</h2><p>Type the level of every enchant you own and leave the rest empty. Enter jumps to the next one. These are the ones you can have at your prestige and rank.</p>'+ownGrid()
 +'<div class="line end"><span class="dim" id="ownCount"></span><button class="primary big" data-w="answer">Show me my best build</button></div>'
}
// ── The first answer ── The same calculation as Next Move, so both always say the same.
async function welcomeAnswer(){
 const v=welcomeView,run=++v.run,q=nextInput();v.answer=null;v.error='';v.used=false;v.part=0;v.text='Trying enchant combinations'
 if(!q.pool.some(id=>q.lv[id]>0))return
 const here=()=>run===v.run&&inWelcome()&&welcome.step==='answer'
 try{const r=await nextAnswer(q,(text,part)=>{v.text=text;v.part=part});if(here()){v.answer=r;const p={time:Date.now(),code:nextCode,prestige:+state.prestige,q,r,draft:true};p.order=placeCards(planCards(planNow(p),null,planGoal(r)));savePlan(p);drawWelcome()}}catch(e){if(here()){v.error=e.message.split('\n')[0];drawWelcome()}}
}
function answerStep(){
 const v=welcomeView,r=v.answer,n=knownEnchants(),g=nextGoal(),finish='<div class="line end"><button data-w="done">Start using BoundCore</button><button class="primary big" data-w="tour">Show me around</button></div>'
 if(!n)return '<h1>Add your enchants whenever you like</h1><p class="lead">BoundCore works out your best build from the enchants you own, and it doesn’t know any yet.</p><div class="line"><button class="primary" data-w="addmore">Add them now</button></div>'+finish
 if(!nextInput().pool.some(id=>state.lv[nameOf(id)]>0))return '<h1>Something doesn’t match yet</h1><p class="lead">None of the enchants you entered can be used at Prestige '+state.prestige+', rank '+state.rank+'. Check your rank and your enchants.</p><div class="line"><button class="primary" data-w="addmore">Check them now</button></div>'+finish
 if(v.error)return '<h1>That didn’t work</h1><p class="warn">'+esc(v.error)+'</p><div class="line"><button data-w="answer">Try again</button></div>'+finish
 if(!r)return '<h1>Finding your best build</h1><p class="lead">BoundCore tries your enchants together and mines with the best builds in a simulated mine.</p><div class="card working"><p id="welcomeText">'+v.text+'…</p><div class="meter"><i id="welcomeBar" style="width:'+Math.max(4,100*v.part)+'%"></i></div></div><p>You can skip ahead. The answer will be waiting on Next Move.</p>'+finish
 const f=r.free,have=state.build.map(idOf),same=!f.build.length||samePick(f.build,have)||!!f.from&&f.gain<3&&r.pick===pickNow().id,build=same?have:f.build
 const few=n<4?'<p class="note few">BoundCore knows '+(n===1?'one enchant':n+' enchants')+' of yours so far, so this is a small start. <button class="link" data-w="addmore">Add the others you own</button> for a better answer.</p>':''
 const bought=r.shards[0]||r.save,card=bought?shardCard(r,g):r.gems[0]?gemCard(r,g):null,small=o=>'<div class="nextUp">'+o.art+'<div><span class="tag">Your next upgrade</span><h2>'+o.title+'</h2><p>'+(state.shards==null&&r.save&&!r.shards[0]?'It costs '+fmt(r.save.cost)+' shards.':o.why)+'</p></div>'+(o.gain?'<div class="worth"><strong>'+o.gain+'</strong><span>'+o.unit+'</span></div>':'')+'</div>'
 return '<h1>Here’s your first answer</h1>'+few+'<div class="best"><span class="tag">Your best build</span><h2>'+(same?'The one on your pickaxe':'Put these on your pickaxe')+'</h2>'
 +(build.length?'<div class="kit">'+build.map(id=>'<button type="button" data-tiphead="'+esc(nameOf(id))+'" data-tip="'+esc(effects[nameOf(id)])+'">'+icon(nameOf(id))+esc(nameOf(id))+' <small>'+lv(nameOf(id))+'</small></button>').join('')+'</div>':'')
 +'<p>'+(same?n>have.length||n>3?'No other mix of the enchants BoundCore knows clearly beats it.':'It holds every enchant BoundCore knows you own.':f.from?'About <b class="gain">'+plus(f.gain)+'</b> more gems, shards and rank XP together than what you use now, without spending anything. '+diffText(have,f.build):'The best mix of the enchants you entered, within '+(r.pick!==pickNow().id?pickById(r.pick).cap:state.cap)+' weight.')+'</p>'
 +(same?'':v.used?'<p class="gain">Saved as your build in BoundCore. Now change it in the game too.</p>':'<div class="line"><button data-w="use">Save as my build</button><span class="dim">You still change it in the game yourself.</span></div>')+'</div>'
 +(card?small(card):'<div class="nextUp">'+glyph('shards')+'<div><span class="tag">Your next upgrade</span><h2>Keep saving for now</h2><p>Nothing within reach clearly helps yet.</p></div></div>')
 +(state.shards==null?'<p class="note">Enter your shards and gems on Next Move to see what you can pay for right now.</p>':'')
 +'<p class="note">Next Move keeps this plan until you ask for a new one, and shows how sure each tip is.</p>'+finish
}
// ── Drawing ──
const welcomeDraw={hello:helloStep,install:installStep,game:gameStep,rest:restStep,form:formStep,answer:answerStep}
// What a step shows that can change by itself. It is only drawn again when this changes, so typing is never disturbed.
const welcomeSign=()=>{const s=welcome.step,v=welcomeView;return s+(s==='game'?[game.time,game.odd,liveOn(),Math.floor((Date.now()-game.time)/6e4)].join('|'):s==='rest'?game.time+JSON.stringify(game.ask):s==='answer'?[!!v.answer,v.error,v.used].join():'')}
function drawWelcome(){
 const box=$('welcome');if(!inWelcome()){box.hidden=true;return}
 const step=welcome.step,moved=welcomeView.shown.split('/')[0]!==step,all=welcome.mod===false?['hello','form','answer']:welcomeSteps(),n=all.indexOf(step)
 welcomeView.shown=step+'/'+welcomeSign()
 const back=step==='answer'?welcome.mod===false?'form':'rest':welcomeBack[step],fresh=step==='game'&&welcomeView.seen!==game.time;welcomeView.seen=game.time
 box.innerHTML='<div class="welcomeTop"><span class="brandMark">'+$('logo').innerHTML+'BoundCore</span><div class="dots" role="img" aria-label="Step '+(n+1)+' of '+all.length+'">'+all.map((_,i)=>'<i'+(i<=n?' class="on"':'')+'></i>').join('')+'</div><button class="quiet" data-w="skip">'+(step==='answer'?'Close':'Skip setup')+'</button></div>'+trialLine()
 +'<div class="welcomeBody step-'+step+(moved||fresh?' enter':'')+'">'+(back?'<button class="link back" data-w="back" data-to="'+back+'">← Back</button>':'')+welcomeDraw[step]()+'</div>'
 box.hidden=false
 if(step==='form')countOwn()
 if(moved){box.scrollTop=0;const h=box.querySelector('h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true})}}
}
const countOwn=()=>{const n=knownEnchants();if($('ownCount'))$('ownCount').textContent=n?many(n,'enchant')+' entered':'None entered yet'}
const trialLine=()=>window.desk?.trial?'<p class="trialLine">Test copy for new players. Your own BoundCore isn’t touched. This one starts empty every time.</p>':''
async function findGames(watching){
 if(!window.desk||welcomeView.searching)return
 welcomeView.searching=true
 try{welcomeView.games=await desk.games(watching===true)}catch{welcomeView.games=welcomeView.games||[]}finally{welcomeView.searching=false}
 try{welcomeView.seeking=await desk.seeking()}catch{}
 const has=!!modAt(welcomeView.games);if(has!==welcomeView.has){welcomeView.has=has;if(current==='live')redrawLive()}
 drawModStatus();watchWelcome()
}
// Dumps, found games and answers arrive by themselves. Every half second is enough to see them.
function watchWelcome(){
 if(!inWelcome())return
 if(welcome.step==='answer'&&!welcomeView.answer){if($('welcomeBar')&&welcomeView.part)$('welcomeBar').style.width=Math.max(4,100*welcomeView.part)+'%';if($('welcomeText'))$('welcomeText').textContent=welcomeView.text+'…'}
 if(document.querySelector('dialog[open]'))return
 const sign=welcome.step+'/'+welcomeSign();if(sign===welcomeView.shown)return
 // Never while you type or have a list open.
 const el=document.activeElement;if($('welcome').contains(el)&&el.matches('input,select'))return
 const id=el?.dataset?.w;drawWelcome();if(id)$('welcome').querySelector('[data-w="'+id+'"]')?.focus({preventScroll:true})
}
function goWelcome(step,change={}){
 keepWelcome({step,...change});document.body.classList.toggle('welcoming',inWelcome())
 for(const el of document.querySelectorAll('.side,main,#updatesButton'))el.inert=inWelcome()
 if(step==='answer')welcomeAnswer()
 if(step==='game'||step==='install')findGames(true)
 drawWelcome()
}
function endWelcome(how,then){
 // The summary of the dump you just looked at doesn't have to come back on Home.
 welcomeView.run++;note=null;goWelcome(how);checkAlerts();checkPrices(true);location.hash='home';show('home','',true)
 if(then)then()
}
function welcomeSave(){sync();persist();setupBar()}
function initWelcome(){
 initGuide()
 if(window.desk?.trial){document.body.classList.add('trial');document.querySelector('.side .brand').insertAdjacentHTML('afterend','<p class="trialNote" data-tiphead="Test copy" data-tip="This is how a new player sees BoundCore. It has its own data and starts empty every time. Your own BoundCore isn’t touched.">Test copy. Your own BoundCore isn’t touched.</p>')}
 const box=$('welcome')
 document.addEventListener('click',e=>{const w=e.target.closest('[data-tour]');if(w)startTour();if(e.target.closest('[data-setupagain]')){const d=e.target.closest('[data-setupagain]').dataset.setupagain;goWelcome(d||'hello',d==='install'?{mod:true}:{})}})
 box.addEventListener('click',e=>{
  const b=e.target.closest('[data-w]');if(!b)return
  const w=b.dataset.w
  if(w==='install')goWelcome('install',{mod:true})
  if(w==='mod')goWelcome('game',{mod:true})
  if(w==='nomod')goWelcome('form',{mod:false})
  if(w==='zen')moveWindow(true)
  if(w==='back')goWelcome(b.dataset.to)
  if(w==='addmore'){welcomeView.open=true;goWelcome(welcome.mod===false?'form':'rest')}
  if(w==='rest'||w==='answer')goWelcome(w)
  if(w==='skip'||w==='done')endWelcome(w==='done'||welcome.step==='answer'?'done':'skipped')
  if(w==='tour')endWelcome('done',startTour)
  if(w==='use'&&welcomeView.answer){
   const r=welcomeView.answer,p=pickById(r.pick);if(r.pick!==pickNow().id){state.pick=p.id;state.cap=p.cap;state.cobalt=p.cobalt}
   state.build=r.free.build.map(nameOf);rememberGoal(r.free.build,'balanced');welcomeSave();welcomeView.used=true;drawWelcome()
  }
 })
 box.addEventListener('toggle',e=>{if(e.target.matches('.others'))welcomeView.open=e.target.open},true)
 box.addEventListener('input',e=>{
  const id=e.target.dataset.wlevel;if(!id)return
  const n=nameOf(id),v=e.target.value.trim();if(!e.target.validity.valid)return
  if(+v>0)state.lv[n]=+v;else{delete state.lv[n];state.build=state.build.filter(m=>m!==n)}
  e.target.closest('label').classList.toggle('on',+v>0);persist();countOwn();const go=box.querySelector('.step-rest [data-w=answer]');if(go)go.disabled=!knownEnchants()
 })
 box.addEventListener('focusin',e=>{if(e.target.dataset.wlevel)e.target.select()})
 box.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||!e.target.matches('input'))return
  e.preventDefault();const all=[...box.querySelectorAll('input,select')],next=all[all.indexOf(e.target)+1];if(next)next.focus();else box.querySelector('[data-w=answer]')?.focus()
 })
 box.addEventListener('change',e=>{
  const el=e.target,k=el.dataset.wset,v=el.value
  if(el.dataset.wlevel){if(!el.validity.valid){el.value=state.lv[nameOf(el.dataset.wlevel)]??''}return}
  if(!k)return
  if(k==='turbo'){if(v==='')delete state.turboTier;else state.turboTier=+v}
  if(k==='store'){if(v==='?')delete state.storeRank;else state.storeRank=v}
  if(k==='shards'||k==='gems'){
   const n=v.trim()?readAmount(v):null
   if(v.trim()&&n==null){el.value='';el.placeholder='Such as 12k'}else if(n==null)delete state[k];else{state[k]=n;if(k==='shards')state.shardTime=Date.now();el.value=n?fmt(n):'0'}
  }
  if(k==='pick'){const p=pickById(v);state.pick=p.id;state.cap=p.cap;state.cobalt=p.cobalt}
  if(k==='prestige'||k==='rank'){
   state[k]=v;if(state.rank.charCodeAt(0)-65>lastRank(+state.prestige))state.rank=String.fromCharCode(65+lastRank(+state.prestige))
   if(!openPicks().some(p=>p.id===pickNow().id)){state.pick='scrap';state.cap=pickById('scrap').cap;state.cobalt=false}
   fitBuild();welcomeSave();const at=box.scrollTop;drawWelcome();box.scrollTop=at;return box.querySelector('[data-wset="'+k+'"]')?.focus({preventScroll:true})
  }
  welcomeSave()
 })
 if(inWelcome()){
  // Somebody who has used BoundCore before is never sent through this.
  goWelcome(welcomeDraw[welcome.step]?welcome.step:'hello')
 }
 setInterval(watchWelcome,500)
}
// ── The tour ── Short tips beside the real buttons.
const tourStops=()=>[
 ['nav [data-page=next]','Next Move','Come here first. It says what to buy with your shards and gems, and what to save for.'],
 ['nav [data-page=sim]','Build Explorer','Pick a goal, such as gems or rank XP, and get the best builds for the enchants you own.'],
 noModHome()?['nav [data-page=library]','Enchants','Bought a level or a new enchant? Enter it here. Every other page uses it.']:['nav [data-page=live]','Live','Green means the mod is connected, red means it isn’t. While you mine you see your blocks, procs and Turbo here.'],
 noModHome()?null:['nav [data-page=log]','Mining log','Press “Look for a mining session” and start mining. At the end, sell, type /xpinfo and press End session. You see what you really earned per hour.'],
 ['#quickPrices','Update market',noModHome()?'Prices change all the time. Take a screenshot of the price board in the game and paste it here with Ctrl+V.':'Stop near the price board in Wardenfall and the mod reads every price. A screenshot of the board, pasted with Ctrl+V, works too.'],
 ['nav [data-page=tutorial]','Tutorial','How everything works, step by step. You can also point at almost anything in BoundCore for a short explanation.']
].filter(Boolean)
let tourAt=-1
function startTour(){if(current!=='home')page('home');tourAt=0;drawTour()}
function endTour(){tourAt=-1;$('tour').hidden=true;document.body.classList.remove('touring');for(const el of document.querySelectorAll('.side,main,#updatesButton'))el.inert=false;document.querySelector('nav [data-page=home]').focus({preventScroll:true});checkAlerts()}
function drawTour(){
 const stops=tourStops(),stop=stops[tourAt];if(!stop)return endTour()
 const [target,title,text]=stop,el=document.querySelector(target);el.scrollIntoView({block:'nearest'})
 document.body.classList.add('touring');for(const x of document.querySelectorAll('.side,main,#updatesButton'))x.inert=true
 const box=$('tour'),r=el.getBoundingClientRect(),last=tourAt===stops.length-1
 box.hidden=false
 box.innerHTML='<div class="hole" style="left:'+(r.left-4)+'px;top:'+(r.top-4)+'px;width:'+(r.width+8)+'px;height:'+(r.height+8)+'px"></div><div class="tip" role="dialog" aria-modal="true" aria-label="'+title+'"><small>'+(tourAt+1)+' of '+stops.length+'</small><h2>'+title+'</h2><p>'+text+'</p><div class="line"><button class="quiet" data-t="end">'+(last?'':'Skip')+'</button>'+(tourAt?'<button data-t="back">Back</button>':'')+'<button class="primary" data-t="next">'+(last?'Done':'Next')+'</button></div></div>'
 const tip=box.querySelector('.tip'),h=tip.offsetHeight,w=tip.offsetWidth;tip.style.left=Math.min(innerWidth-w-12,r.right+18)+'px';tip.style.top=Math.max(12,Math.min(innerHeight-h-12,r.top-14))+'px'
 const quit=box.querySelector('[data-t=end]');if(last)quit.remove()
 box.querySelector('[data-t=next]').focus()
}
function initTour(){
 const move=by=>{tourAt+=by;drawTour()}
 $('tour').addEventListener('click',e=>{const t=e.target.closest('[data-t]')?.dataset.t;if(t==='end')endTour();if(t==='back')move(-1);if(t==='next')move(1)})
 document.addEventListener('keydown',e=>{if(tourAt<0)return;if(e.key==='Escape')endTour();if(e.key==='ArrowRight')move(1);if(e.key==='ArrowLeft'&&tourAt)move(-1)})
 addEventListener('resize',()=>{if(tourAt>=0)drawTour()})
}
// ── On Home, for somebody new ──
// Only while you play without the mod and nothing has ever arrived from the game.
const noModHome=()=>welcome?.mod===false&&!game.time
const noModLine=()=>logHome()+'<div class="thin"><p>You type your numbers yourself. With the BoundCore Link mod they come from the game.</p>'+(window.desk?'<button class="link" data-setupagain="install">Set up the mod</button>':'')+'</div>'
// Until BoundCore knows a few enchants.
function startLine(){
 const n=knownEnchants();if(n>=5)return ''
 const blank=state.onlyOwned?'Add every one you own.':'Blank ones count as level '+state.level+'.'
 return '<div class="thin"><p><b>Start with your enchant levels.</b> '+(n?'You have entered '+n+' so far. ':'')+blank+'</p>'+(welcome&&!n?'<button class="link" data-setupagain="hello">Start the setup</button>':'<button class="link" data-page="library">Enter levels</button>')+'</div>'
}
