// Reads the file Exiles+ writes when you type /mbqol dump, and updates your levels, weight limit, money, rank, XP, pet and prices from it.
// It also takes your own sales from the game's log, because the file only holds the last minutes of chat.
// The desktop app (window.desk) watches that file. In a browser nothing here runs, because a web page may not read files by itself.
// ── Reading ──────────────────────────────────────────────────────
// Works on the text only, so `node game.test.cjs` can check it. Player names and chat in the file are never kept.
const smallCaps=Object.fromEntries([...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ'].map((c,i)=>[c,'abcdefghijklmnopqrstuvwxyz'[i]]))
const plainText=s=>[...s].map(c=>smallCaps[c]||c).join('')
const dumpBlock=name=>{const n=name.trim().replace(/^Block of (.+)$/,'$1 Block').replace('Lapis Lazuli','Lapis');return n==='Raw Gold'||n==='Raw Iron'||n==='Raw Copper'?n+' Block':n}
// Your own sales and shard bags in the chat. Such a line starts with the game's sign, never with a player's name.
// Low levels are written as VII, higher ones as 31. An enchant without a number is level 1.
function gameLevel(t){
 if(/^\d+$/.test(t))return +t
 const size={I:1,V:5,X:10};return [...t].reduce((s,c,i)=>s+(size[c]<(size[t[i+1]]||0)?-1:1)*size[c],0)
}
// One enchant on a pickaxe: {name, raw, level}, or null for any other line. "Archaeologist 36 (+2)" is level 36: the 2 come from Overclock, and the simulation adds those itself.
function enchantLine(l,known){
 const line=l.replace(/\{\}/g,'').trim().replace(/ \(\+\d+\)$/,''),m=known.includes(line)?[line,line,'I']:line.match(/^(.*[A-Za-z].*?) (\d+|[IVX]+)$/);if(!m)return null
 return {name:known.find(n=>n===m[1])||known.filter(n=>m[1].endsWith(' '+n)).sort((a,b)=>b.length-a.length)[0]||null,raw:m[1],level:gameLevel(m[2])}
}
const chatNumber=s=>+s.replaceAll(',','')
function readSale(line,time){
 const m=line.match(/^\S Sold ([\d,]+) items? for [^\d\s]?([\d,]+)\. \(Hover for details\)/);if(!m)return null
 const out={time,items:chatNumber(m[1]),total:chatNumber(m[2])},tip=line.match(/\[hover: (.*)\]$/)?.[1]
 if(tip){
  out.bonus=+tip.match(/Sell Bonus: ([\d.]+)x/)?.[1]||null
  out.rows=tip.split('{}').map(l=>l.match(/^• (?:\[[^\]]*\] )?(.+) x([\d,]+) - [^\d\s]?([\d,.]+)$/)).filter(Boolean).map(r=>[dumpBlock(r[1]),chatNumber(r[2]),chatNumber(r[3])])
 }
 return out
}
function readBag(line,time){const m=line.match(/^\S You opened an? .{0,140}\bBag of Shards and received [^\d\s]?([\d,]+)/);return m?{time,shards:chatNumber(m[1])}:null}
// Where a sale's bonus came from. Pet, banker, booster and Deadlands are added together, then the store rank comes on top, then milestones.
// The exact total is far more precise than the "1.28x" the game shows, so usually one combination fits. `pets` holds the Tortoise levels it may have been.
// `parts` is missing when more than one combination fits, and there is no answer at all when they need different ranks.
function readBonus(sale,ranks,pets,prestige,bankers=[0,10,50]){
 const base=sale.rows?.reduce((s,r)=>s+r[1]*r[2],0);if(!(base>=5000)||!sale.bonus||sale.rows.reduce((s,r)=>s+r[1],0)!==sale.items)return null
 const factor=sale.total/base,off=1.01/base;if(Math.abs(factor-sale.bonus)>.0052+off)return null
 const dead=Math.min(150,25*Math.floor(prestige/5)),fits=[]
 for(const rank of [null,...ranks])for(let stone=0;stone<=5;stone++)for(const pet of new Set([0,...pets]))for(const banker of bankers)for(const booster of [0,100])for(const land of dead?[0,dead]:[0])
  if(Math.abs((1+(pet+banker+booster+land)/100)*(1+(rank?.bonus||0))*(1+stone*.025)-factor)<=off)fits.push({rank:rank?.id||'',pet,banker,booster,land,stone:stone*2.5})
 // Milestones of +10% look the same as Vanguard, so the answer with the fewest milestones is taken. Profile lets you correct it.
 const least=Math.min(...fits.map(f=>f.stone)),best=fits.filter(f=>f.stone===least)
 return new Set(best.map(f=>f.rank)).size===1?{rank:best[0].rank,parts:best.length===1?best[0]:null}:null
}
// The name and level floating above a pet. Null for any other text.
function petSign(text,pets){
 const m=plainText(text).toLowerCase().match(/^([a-z' ]+?) lv (\d+)\{\}/),pet=m&&pets.find(p=>p.name.toLowerCase()===m[1].trim())
 return pet?{id:pet.id,level:+m[2]}:null
}
// `when` is when the file was written. Its own times have no date.
function parseDump(text,when,known){
 const lines=text.replace(/\r/g,'').split('\n'),part=title=>{const a=lines.findIndex(l=>l.startsWith('== '+title));if(a<0)return [];const b=lines.findIndex((l,i)=>i>a&&l.startsWith('== '));return lines.slice(a+1,b<0?undefined:b)}
 if(!/^Exiles\+ sample dump/.test(lines[0]))return null
 const clock=t=>{const [h,m,s]=t.split(':').map(Number),d=new Date(when);d.setHours(h,m,s,0);return +d>when+6e4?+d-864e5:+d}
 const out={time:when,pick:null,hud:null,xp:null,pets:[],prices:{},sign:[],maps:null,sales:[],bags:[]}
 // Your pickaxe: the one in your hand, otherwise the first one you carry.
 const items=[];for(const l of part('YOUR ITEMS')){if(/^\[slot /.test(l))items.push([l]);else items.at(-1)?.push(l)}
 // Treasure maps, in the order the game fills them. The numbers stand alone on a line, such as 5,227{}11,850.
 if(items.length)out.maps=items.map(i=>{
  const kind=known.maps.find(m=>i.slice(1,4).some(l=>plainText(l).toLowerCase().includes(m.name.toLowerCase())));if(!kind)return null
  const [,have,need]=i.map(l=>l.trim().match(/^([\d,]+)\{\}([\d,]+)$/)).find(Boolean)||[],n=s=>s?+s.replaceAll(',',''):null
  return {id:kind.id,have:n(have),need:n(need)}
 }).filter(Boolean)
 const picks=items.filter(i=>i.some(l=>/weight limit/.test(plainText(l)))),pick=picks.find(i=>/in hand/.test(i[0]))||picks[0]
 if(pick){
  const at=pick.findIndex(l=>/weight limit/.test(plainText(l))),levels={},unknown=[]
  for(const l of pick.slice(at+1)){
   if(l.includes('→'))break
   const e=enchantLine(l,known.enchants);if(!e)continue
   if(e.name&&e.level>=1&&e.level<=100)levels[e.name]=e.level;else unknown.push(e.raw)
  }
  out.pick={id:pick.join('\n').match(/hornet-pickaxe-base:"(\w+?)_pickaxe"/)?.[1]||null,cap:+pick[at].match(/(\d+)/)?.[1]||null,levels,unknown}
 }
 const hud=part('PARSED HUD').join(' '),num=k=>{const m=hud.match(new RegExp('\\b'+k+'=(\\d+(?:\\.\\d+)?)\\b'));return m?+m[1]:null},rank=hud.match(/\brank=([A-Z])\b/)?.[1]
 if(rank&&num('prestige')!=null)out.hud={prestige:num('prestige'),rank,gems:num('gems'),shards:num('shards')}
 // The newest /xpinfo in the chat. Lines without a name in front come from the server, not from a player.
 const chat=part('RECENT MESSAGES').map(l=>l.match(/^(\d\d:\d\d:\d\d) \[SYSTEM\] (.*)$/)).filter(Boolean),last=chat.findLastIndex(m=>m[2]==='XP Info')
 for(const [,t,l] of chat){const s=readSale(l,clock(t)),b=readBag(l,clock(t));if(s)out.sales.push(s);if(b)out.bags.push(b)}
 if(last>=0){
  const xp={time:clock(chat[last][1]),total:null,left:null,skills:{}},n=s=>+s.replaceAll(',','')
  for(const [,t,l] of chat.slice(last+1,last+14)){
   if(t!==chat[last][1]&&clock(t)-xp.time>2000)break
   let m
   if(m=l.match(/^• Total XP: ([\d,.]+)$/))xp.total=n(m[1])
   else if(m=l.match(/^• XP to next rank: ([\d,.]+)$/))xp.left=n(m[1])
   else if(m=l.match(/^(Melee|Ranged|Magic|Hunting) Lvl (\d+) · ([\d,]+)\/([\d,]+) XP/))xp.skills[m[1]]=[+m[2],n(m[3]),n(m[4])]
  }
  if(xp.total!=null)out.xp=xp
 }
 // Floating text: pets nearby, and the price signs of the mine.
 const me=part('WHERE YOU ARE').join(' ').match(/x=(-?\d+) y=(-?\d+) z=(-?\d+)/)?.slice(1).map(Number)
 const signs=part('NEARBY ENTITIES').map(l=>l.match(/^\[text_display at (-?\d+) (-?\d+) (-?\d+)\] (.*)$/)).filter(Boolean).map(m=>({at:[+m[1],+m[2],+m[3]],text:m[4]})),far=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
 for(const s of signs){
  const pet=me&&petSign(s.text,known.pets);if(pet)out.pets.push({...pet,away:far(s.at,me)})
 }
 out.pets.sort((a,b)=>a.away-b.away)
 const priced=signs.map(s=>({...s,cells:s.text.split('{}')})).filter(s=>s.cells.length>1).map(s=>({...s,values:s.cells.map(c=>+c.match(/^\D?(\d[\d,]*) \([↑↓-] \d+\)$/)?.[1].replaceAll(',','')||0)})).filter(s=>s.values.every(Boolean))
 // The price board in Wardenfall has two lists side by side, and the nearest prices can be the ones of the other list. So the prices that fit their blocks best go first.
 const fits=(v,n)=>{const r=known.range(n);return !r||v>=r[0]&&v<=r[1]},lists=signs.map(s=>({at:s.at,list:s.text.split('{}').map(dumpBlock)})).filter(s=>s.list.length>1&&s.list.every(n=>known.blocks.includes(n)))
 const pairs=lists.flatMap(s=>priced.filter(p=>p.values.length===s.list.length&&far(p.at,s.at)<8).map(p=>({s,p,fit:p.values.filter((v,i)=>fits(v,s.list[i])).length/s.list.length,away:far(p.at,s.at)}))).sort((a,b)=>b.fit-a.fit||a.away-b.away),taken=new Set()
 for(const {s,p} of pairs)if(!s.near&&!taken.has(p)){s.near=p;taken.add(p)}
 for(const {list,near} of lists){
  // The file lists the nearest text first, so the first sign is the one of your mine.
  if(!out.sign.length)out.sign=list
  near?.values.forEach((v,i)=>{if(fits(v,list[i]))out.prices[list[i]]=v})
 }
 return out
}
// Whether the enchants in the game go on the pickaxe in the app. The mod sends your pickaxe every few seconds, so only when they changed in the game: otherwise a build you are putting together would be undone while you do it. `worn` is what the game showed before.
const buildNames=l=>[...l].sort().join()
const newOnPick=(worn,on,build)=>on.length>0&&buildNames(on)!==worn&&buildNames(on)!==buildNames(build)
if(typeof module!=='undefined')module.exports={newOnPick,buildNames,gameLevel,enchantLine,plainText,petSign,parseDump,readSale,readBag,readBonus}
// ── Using it ─────────────────────────────────────────────────────
// boundCoreGame: maps are your treasure maps in the newest file, last what it said about you (for the summary), seen is the newest file already used, did what it changed, ask a pet that may be yours, no the pets you said aren't.
const gameKey='boundCoreGame',blankGame={seen:0,did:[],time:0,ask:null,no:[],build:'',maps:null,last:null}
let game={...blankGame},gameFile=null,undoGame=null
const saveGame=()=>{try{localStorage[gameKey]=JSON.stringify(game)}catch{}}
const dumpKnown=()=>({enchants:data.map(x=>x.name),blocks:names,pets:WIKI.pets,maps:WIKI.items.filter(i=>/^treasure_/.test(i.id)),range:n=>bandOf(names.indexOf(n))})
// The game shows 959K, so a number you typed more exactly stays while it still fits.
const roundStep=v=>v<1000?1:10**(Math.floor(Math.log10(v))-2)
// The board has 42 blocks. One or two can be missing when a sign was read badly.
const fullBoard=40
const samePick=(a,b)=>[...a].sort().join()===[...b].sort().join()
// Your store rank from a sale, as long as you haven't set it yourself. A sale also shows the price of every block in it.
const tortoises=()=>['tortoise','mystical_tortoise'].map(ownPet).filter(Boolean)
const saleBonus=(s,bankers)=>readBonus(s,storeRanks,s.pets||tortoises(),+state.prestige,bankers)
function useSales(d,set,did,back){
 for(const s of d.sales)if(s.rows)s.pets=[...new Set([...tortoises(),...d.pets.filter(p=>/tortoise$/.test(p.id)&&p.away<=12).map(p=>p.level)])]
 back.push(addSales(d.sales,d.bags))
 const last=d.sales.findLast(s=>s.rows?.length);if(!last)return
 const bonus=saleBonus(last)
 if(bonus&&state.storeRank==null){set(state,'storeRank',bonus.rank);if(bonus.rank)did.push('your store rank, '+storeRank().name)}
 const values=names.map((n,i)=>{const r=last.rows.find(r=>r[0]===n),band=bandOf(i);return r&&band&&Number.isInteger(r[2])&&r[2]>=band[0]&&r[2]<=band[1]?r[2]:null}),count=values.filter(Boolean).length
 if(count&&!state.history.some(o=>Math.abs(o.time-last.time)<=2000)){
  const row={time:last.time,values,part:true}
  state.history=[...state.history,row].sort((a,b)=>a.time-b.time);back.push(()=>state.history=state.history.filter(o=>o.time!==row.time||!o.part))
  did.push(count+' prices from your last sale')
 }
}
function applyDump(d){
 const did=[],back=[],set=(o,k,v)=>{const had=k in o,old=o[k];if(JSON.stringify(old)===JSON.stringify(v))return false;back.push(()=>{if(had)o[k]=old;else delete o[k]});o[k]=v;return true}
 const log=statLog(),newest=log.at(-1)
 if(d.hud){
  // A newer XP screenshot knows your rank better than an old file.
  const {prestige,rank}=d.hud,moved=!(newest?.time>d.time)&&+state.prestige+state.rank!==prestige+rank
  if(moved){set(state,'prestige',String(prestige));set(state,'rank',rank);did.push('Prestige '+prestige+', rank '+rank)}
  const money=['gems','shards'].filter(k=>d.hud[k]!=null&&(state[k]==null||Math.abs(state[k]-d.hud[k])>=roundStep(d.hud[k]))&&set(state,k,d.hud[k]))
  if(money.length)did.push(money.map(k=>fmt(d.hud[k])+' '+k).join(' and '))
 }
 if(d.pick){
  const {id,cap,levels}=d.pick,on=Object.keys(levels),p=pickTable.find(p=>p.id===id),up=on.filter(n=>+state.lv[n]!==levels[n]),old=state.build.slice()
  for(const n of up)set(state.lv,n,levels[n])
  if(up.length)did.push(up.map(n=>n+' '+levels[n]).join(', '))
  if(cap&&set(state,'cap',cap)){did.push(cap+' weight limit');view.cap=null}
  if(p){if(state.pick!==p.id)set(state,'picks',[...new Set([...(state.picks||[]),pickNow().id,p.id])].filter(x=>x!=='scrap'));set(state,'pick',p.id);set(state,'cobalt',!!p.cobalt)}
  if(newOnPick(game.build,on,old)){
   // A build you were planning is kept under Saved builds. The one from the last file isn't, because you wore it.
   if(old.length&&buildNames(old)!==game.build&&!state.saves.some(s=>samePick(s.build,old)))set(state,'saves',[buildCopy(),...state.saves])
   set(state,'build',on);set(state,'pins',state.pins.filter(n=>on.includes(n)));did.push('the enchants on your pickaxe')
  }
  if(on.length){const wore=game.build;back.push(()=>game.build=wore);game.build=buildNames(on)}
 }
 if(d.xp&&(!newest||d.xp.time>newest.time&&d.xp.total!==newest.total)){
  const spot=placeXp(d.xp,+state.prestige,newest)
  if(spot.sure&&(!d.hud||spot.prestige===d.hud.prestige)){
   set(state,'stats',[...log,{time:d.xp.time,prestige:spot.prestige,rank:spot.rank,total:d.xp.total,left:d.xp.left,skills:d.xp.skills}])
   if(!d.hud){set(state,'prestige',String(spot.prestige));set(state,'rank',spot.rank)}
   did.push('your /xpinfo')
  }
 }
 addPrices(d.prices,d.time,did,back)
 // Anyone's pet can stand next to you, so a new one is only added after you say it's yours.
 // The mod sees everybody who walks past, so with it no pet is taken for yours.
 const pet=!d.live&&d.pets[0],own=pet&&ownPet(pet.id);let ask=null
 if(pet&&pet.away<=12&&!d.pets.some(p=>p!==pet&&p.id===pet.id)&&pet.level<=petLevel()&&own!==pet.level){
  if(own&&pet.level>own&&pet.level<=own+2){set(state,'pets',{...state.pets,[pet.id]:pet.level});did.push(petById(pet.id).name+' level '+pet.level)}
  else if(!game.no.includes(pet.id+pet.level))ask={id:pet.id,level:pet.level}
 }
 // The nearest pet is the one you have out, as long as the one from before isn't there too.
 if(pet&&pet.away<=12&&ownPet(pet.id)===pet.level&&!d.pets.some(p=>p.id===state.petOut?.id))set(state,'petOut',{id:pet.id,time:d.time,by:'game'})
 useSales(d,set,did,back)
 const was=game.last||mineLog.last
 back.push(logDump(d))
 if(d.hud&&(!d.live||!(d.time-trackRows().at(-1)?.time<6e5)))back.push(addTrack(d.time,d.hud.gems,d.hud.shards))
 const before={did:game.did,time:game.time,ask:game.ask,maps:game.maps,last:game.last};back.push(()=>Object.assign(game,before))
 Object.assign(game,{did,time:d.time,ask:ask||(game.ask&&ownPet(game.ask.id)!==game.ask.level?game.ask:null),maps:d.maps||game.maps,last:d.hud?dumpFacts(d):game.last})
 if(d.live){undoGame=null;return}
 undoGame=did.length?()=>{for(const f of back.reverse())f();undoGame=null}:null
 showNote(d,was)
}
// Beside the price board in Wardenfall every price is there, which is as good as a full update. True when it was one.
function addPrices(prices,time,did=[],back=[],live=false){
 const values=names.map(n=>prices[n]||null),count=values.filter(Boolean).length,full=count>=fullBoard,last=state.history.findLast(o=>!o.part===full),near=last&&Math.abs(time-last.time)<6e5
 if(!count||near&&JSON.stringify(last.values)===JSON.stringify(values))return false
 const row={time,values,...(!full&&{part:true})}
 // The mod sees every change while you stand there. Within ten minutes the newest prices take the place of the ones before.
 if(live&&near&&time>=last.time&&last.live){Object.assign(last,row);return full}
 if(live)row.live=true
 state.history=[...state.history,row].sort((a,b)=>a.time-b.time);back.push(()=>state.history=state.history.filter(o=>o.time!==row.time||!o.part!==full))
 did.push(full?'today’s whole market':count+' prices from your mine')
 return full
}
// A build that isn't the one you wear in the game says so, with the way back.
const isPlan=()=>!!window.desk&&!noModHome()&&!!game.build&&buildNames(state.build)!==game.build
function planNotes(){for(const el of document.querySelectorAll('.planNote')){el.hidden=!isPlan();el.innerHTML=el.hidden?'':'<div class="thin"><p><b>This build is a plan.</b> Your pickaxe in the game has other enchants.</p><button data-worn>Use my pickaxe from the game</button></div>'}}
function wearGame(){
 const old=state.build.slice(),pins=state.pins.slice();state.build=game.build.split(',').filter(n=>get(n));state.pins=pins.filter(n=>state.build.includes(n))
 persist();setupBar();refresh();say('Your pickaxe from the game is back.',()=>{state.build=old;state.pins=pins;persist();setupBar();refresh()})
}
function showGame(){sync();persist();saveGame();setupBar();checkPrices(true);historyView();if(current==='market')marketView();else if(current==='sim')followGame();else refresh()}
function takeDump({text,time}){
 if(!(time>game.seen)){
  // The first start with the Mining log, the treasure maps or the charts: the file you already had is their starting point.
  if(!mineLog.last||(!game.maps||!game.sold)&&time===game.seen)try{
   const d=parseDump(text,time,dumpKnown());if(!d)return
   if(!mineLog.last)logDump(d)
   // The first start of the version that reads sales: the last file may hold one, and its map is where counting blocks starts.
   if(!game.sold&&time===game.seen){
    const did=[];useSales(d,(o,k,v)=>o[k]=v,did,[]);game.sold=true;if(did.length)game.did=[...game.did,...did]
    if(mineLog.last?.time===time&&!mineLog.last.maps){mineLog.last.maps=d.maps;saveLog()}
    persist();saveGame();if(current==='home')home();else if(current==='profile')profile();else if(current==='log')logPage()
   }
   if(!game.maps&&time===game.seen){game.maps=d.maps||[];if(d.hud){game.last=dumpFacts(d);addTrack(time,d.hud.gems,d.hud.shards)}persist();saveGame();if(current==='home')home()}
  }catch(e){console.error(e)}
  return
 }
 let d;try{d=parseDump(text,time,dumpKnown())}catch(e){console.error(e)}
 game.seen=time;game.sold=true
 if(!d||!d.hud&&!d.pick){game.did=[];game.time=time;game.odd=true;showGame();return}
 game.odd=false;applyDump(d);showGame();checkAlerts()
}
function takeBack(){undoGame?.();note=null;checkAlerts();showGame();say('Put back what you had before.')}
// Your treasure maps in the right column. The box is gone when you have none. Only the first unfinished one fills while you mine.
function mapHome(){
 const maps=game.maps||[];if(!maps.length)return ''
 const active=maps.find(m=>!m.need||m.have<m.need)
 return sideBox('homeMaps','data-go="wiki/topic/treasure"','Treasure map'+(maps.length>1?'s':''),ago(game.time),maps.map(m=>{
  const name=WIKI.items.find(i=>i.id===m.id).name.replace(' Treasure Map',''),done=m.need&&m.have>=m.need,part=m.need?Math.min(1,m.have/m.need):0
  return sideRow('a','href="#wiki/items/'+m.id+'" data-tiphead="'+name+' map" data-tip="'+(!m.need?'The game didn’t show its progress.':done?'Finished. Open it in the game.':fmt(m.have)+' of '+fmt(m.need)+' blocks, so '+fmt(m.need-m.have)+' to go.')+(m===active&&maps.length>1?' This is the one that fills now.':'')+'"',picture('items/'+m.id),name,m.need?done?'<b class="gain">Finished</b>':'<small>'+fmt(m.have)+' of '+fmt(m.need)+'</small><b>'+Math.floor(100*part)+'%</b>':'')+(m.need&&!done?'<div class="meter"><i style="width:'+(100*part).toFixed(1)+'%"></i></div>':'')
 }).join(''))
}
// ── On Home ──────────────────────────────────────────────────────
// One thin line at the bottom of Home. A question about a pet or a session gets a line of its own.
function gameHome(){
 if(!window.desk)return ''
 const pet=game.ask&&petById(game.ask.id),did=game.did.length?'Updated '+esc(listText(game.did))+'.':'Nothing had changed.',odd='The last file couldn’t be read, so nothing was changed. Exiles+ may have changed how it writes it.'
 const line=liveHomeLine()||(!game.time?'Join MineBounds with the BoundCore Link mod, and your levels, money and prices update here.':game.odd?'<span class="warn">'+odd+'</span>':'<b>Last heard from the game '+ago(game.time)+'.</b> '+did)
 return (pet?'<div class="thin ask">'+picture('pets/'+pet.id)+'<p>There was a <b>'+pet.name+', level '+game.ask.level+'</b>, next to you. Is it yours?</p><button class="primary" data-game="mine">Yes, add it</button><button data-game="other">No</button></div>':'')+logHome()
 +'<div class="thin"><p'+(game.time&&gameFile!==''?' data-tiphead="From the game" data-tip="'+(game.odd?odd:did)+' With the mod this happens by itself."':'')+'>'+line+'</p>'+(undoGame?'<button class="link" data-game="undo">Undo</button>':'')+'<button class="link" data-game="file">Game file</button></div>'
}
function initGame(){
 if(!window.desk)return
 try{game=mended(blankGame,localStorage[gameKey])}catch{}
 document.body.classList.add('desk')
 document.querySelector('footer').lastChild.textContent=' Pictures © MineBounds. Everything stays on this PC.'
 document.addEventListener('click',e=>{
  const what=e.target.closest('[data-game]')?.dataset.game;if(!what)return
  if(what==='undo')return takeBack()
  if(what==='open'){note=null;return checkAlerts()}
  if(what==='file')return gameWindow()
  if(what==='choose')return desk.choose()
  if(what==='move')return $('info').close(),moveWindow()
  if(what==='mine'){const {id,level}=game.ask;state.pets={...state.pets,[id]:level};if(!petNow()||live.pets?.cand?.id===id)state.petOut={id,time:Date.now(),by:'game'};live.pets=null;say(petById(game.ask.id).name+' added to your pets.')}
  if(what==='other')game.no=[...game.no,game.ask.id+game.ask.level].slice(-40)
  game.ask=null;showGame()
 })
 desk.onFile(path=>{const was=gameFile;gameFile=path;if(was!==path){if(current==='home')home();if($('gamePath'))$('gamePath').textContent=path||'Not found yet'}})
 desk.onChat?.(takeChat)
 desk.onDump(takeDump)
}
function gameWindow(){
 $('info').innerHTML='<div class="line"><h2>Game file</h2><button class="quiet" data-close>Close</button></div><p>Exiles+ writes this file when you type <b>/mbqol dump</b>. BoundCore checks it every second and only reads it. Chat and other players’ names in it are not saved.</p><p>From the game’s own log next to it, <b>latest.log</b>, it only takes what you sold, the shard bags you opened, your rank-ups, the mines you travelled to, and when you joined a server or typed /xpinfo.</p><p class="path" id="gamePath">'+esc(gameFile||'Not found yet')+'</p><div class="line"><button data-game="choose">Choose the file</button><button class="link" data-game="move">Bring data over from Zen</button></div>'
 $('info').showModal()
}
