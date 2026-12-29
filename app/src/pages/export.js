// Export: your mining sessions as a file to send to somebody. Next to each session goes what the mod wrote down in that time, so its numbers can be worked out again.
// ── Working it out ───────────────────────────────────────────────
// Plain functions, so `node export.test.cjs` can check them.
// Rules: no mining data gets lost, and nothing personal goes along: no names, yours or another player's, no skin, no chat, no folders.
// Only these kinds of lines leave, so a new kind has to be looked at first. `face` is your skin. `bar` was written by one test version of the mod and says the same as `pop`.
const exportKinds=['join','leave','mine','b','hud','pop','pick','maps','signs','line']
// Words of the game that are in no name of the wiki.
const gameWords=`a about again back all and as at base block blocks boosted bonus break broke broken by charge charges close closed coffer collect cube them scavenger consumed destroyed details detected drops earned enchant enchants exploded fired flying for from full gem gems go
 has have hornet hover in is item items left leave level levels limit lost lv lvl magic manage map maps melee mine mined mines mining mutate need next of on open opened or own pickaxe player prestige previous procs rank ranked ranged rank's reached return released ready received receipt regen
 see sell shard shards side sold spawn stats statistics store stored surface teleported teleporting the this thank to top total traveled travelled treasure turbo up use warp weight world x xp you your info hunting mine's`
const wordsOf=text=>text.toLowerCase().match(/[\p{L}\p{N}_'’]+/gu)||[]
const exportWords=lists=>new Set([gameWords,...lists].flatMap(wordsOf).flatMap(w=>[w,...w.split('_')]).filter(Boolean))
// Numbers as the game writes them: 959K, 2x, x45, 31, VII.
const gameNumber=/^(x?\d+[kmbtxs]?|[ivxl]+|[a-z])$/i
// A word that isn't the game's could be a name, so a "?" takes its place. Everything around it stays.
// The game's own signs, such as the gem and the letters of the mines, look like letters of far-away languages and are left alone.
function hideNames(text,words,left){
 return String(text).split(/(\{\}|[\uA000-\uA71F\uA800-\uABFF]+)/).map((part,k)=>{
  if(k%2)return part
  const plain=plainText(part);if([...plain].length!==[...part].length)return part&&(left.n++,'?')
  const from=[...part],chars=[...plain];let out='',at=0,i=0
  for(const m of plain.matchAll(/[\p{L}\p{N}_'’]+/gu)){
   while(at<m.index){at+=chars[i].length;out+=from[i++]}
   let own='';while(at<m.index+m[0].length){at+=chars[i].length;own+=from[i++]}
   const w=m[0].toLowerCase().replaceAll('’',"'"),known=gameNumber.test(w)||words.has(w)||w.split('_').every(p=>words.has(p)||/^\d+$/.test(p))
   if(!known)left.n++
   out+=known?own:'?'
  }
  return out+from.slice(i).join('')
 }).join('')
}
// The mod's lines, ready to be sent. `left.n` counts the words that were hidden.
function cleanLines(lines,words,left={n:0}){
 const all=[],out=[];for(const l of lines)try{const e=JSON.parse(l);if(exportKinds.includes(e.k))all.push(e)}catch{}
 // The blocks you broke come from Minecraft's own list, so they are never names, also when the wiki doesn't have them.
 const known=new Set(words);for(const e of all)if(e.k==='b')for(const id of Object.keys({...e.h,...e.a,...e.o}))for(const w of id.split('_'))known.add(w)
 const hide=t=>hideNames(t,known,left)
 for(const e of all){
  if(e.k==='pop'||e.k==='line'){e.s=hide(e.s);if(e.h)e.h=hide(e.h)}
  else if(e.k==='pick')e.l=e.l.map(hide)
  else if(e.k==='maps')e.l=e.l.map(m=>m.map(hide))
  else if(e.k==='signs')e.l=e.l.map(([x,y,z,t,...more])=>[x,y,z,hide(t),...more])
  out.push(JSON.stringify(e))
 }
 return out
}
if(typeof module!=='undefined'){if(typeof plainText==='undefined')Object.assign(globalThis,require('./game.js'));module.exports={exportWords,hideNames,cleanLines,exportKinds}}
// ── The files ────────────────────────────────────────────────────
const canExport=()=>!!window.desk?.exportStart
const exportOne=s=>canExport()?'<button data-export="'+s.id+'" aria-label="Export the session from '+clockText(s.from)+'" data-tiphead="Export this session" data-tip="'+exportTip+'">Export</button>':''
const exportTip='Makes a file in your Downloads folder that you can send to somebody. It holds all numbers of the session and what the mod recorded, but no names, no skin and no chat.'
const exportAll=()=>canExport()&&mineLog.done.length+mineLog.wait.length?'<button data-export="all" data-tiphead="Export all sessions" data-tip="All your sessions in one file, also the ones you haven’t counted yet. It goes to your Downloads folder. No names, no skin and no chat.">Export all</button>':''
const exportStamp=t=>{const d=new Date(t),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+'-'+p(d.getMinutes())}
let gameVocabulary=null
const exportNames=()=>gameVocabulary??=exportWords([WIKI.enchants,WIKI.items,WIKI.pets,WIKI.mines,WIKI.regions,WIKI.blocks].flatMap(l=>Object.values(l).flatMap(o=>[o.name,o.id])).filter(t=>typeof t==='string').concat(names,pickTable.map(p=>p.name+' '+p.id)))
// Everything BoundCore knows about one session. Your name and picture are in `state.me`, which is never looked at here.
function sessionFacts(s){
 const near=l=>l.filter(o=>(o.time??o)>=s.from-6e5&&(o.time??o)<=s.id+36e4),{open,...session}=s
 return {format:1,app:updates[0].version,counted:mineLog.done.includes(s),session,sales:near(mineLog.sales),bags:near(mineLog.bags),moves:near(mineLog.moves),xpinfo:near(mineLog.xps),joins:near(mineLog.joins),prices:currentPrices(s.id),
  now:{prestige:state.prestige,rank:state.rank,weightLimit:state.cap,storeRank:state.storeRank||'',turboUpgrade:state.turboTier??null,pets:state.pets||{},petOut:petNow()}}
}
let exporting=false
async function exportSessions(which){
 if(exporting)return
 const list=[...mineLog.wait,...mineLog.done].filter(s=>which==='all'||s.id===+which).sort((a,b)=>a.id-b.id);if(!list.length)return
 exporting=true;say(list.length>1?'Exporting '+list.length+' sessions…':'Exporting…')
 try{
  await desk.exportStart()
  for(const s of list){
   const name='session '+exportStamp(s.from),left={n:0},lines=cleanLines(await desk.recording(s.from,s.id),exportNames(),left)
   const facts={...sessionFacts(s),recording:{lines:lines.length,hiddenWords:left.n}}
   await desk.exportAdd([[name+'.json',JSON.stringify(facts,null,1)],...(lines.length?[[name+' recording.jsonl',lines.join('\n')+'\n']]:[])])
  }
  const files=await desk.exportSave(list.length>1?'BoundCore sessions '+exportStamp(Date.now()):'BoundCore session '+exportStamp(list[0].from))
  say(files.length>1?'Saved as '+files.length+' files in your Downloads folder, so each fits into a Discord message. Send all of them.':'Saved in your Downloads folder as “'+files[0]+'”.')
 }catch(e){console.error('Export:',e);say('The export didn’t work. Nothing in your Mining log changed.')}finally{exporting=false}
}
function initExport(){document.addEventListener('click',e=>{const b=e.target.closest('[data-export]');if(b)exportSessions(b.dataset.export)})}
