// The Profile page: who you are in the game and how far you have come. Everything comes from what you already saved.
// Your name and picture are kept in state.me. Nothing here is a guess: a number that isn't known is left out.
const mePictures=[...WIKI.pets.map(p=>'pets/'+p.id),...['basilisk','devourer','gemstone_scorpion','giant_sludge','infested_one'].map(b=>'bosses/'+b)]
// Until you pick one it is the head of your Minecraft skin, or Rex while the mod hasn't sent that. 'mine' follows the mine you are in.
const mePic=()=>mePictures.includes(state.me?.pic)?state.me.pic:state.me?.pic==='mine'?'mines/'+mineKey().toLowerCase():state.me?.face?'skin':'pets/rex'
// state.me.face holds the head: 8 by 8 colours, row by row, six hex digits each.
let faceDrawn=['','']
function faceImage(){
 const face=state.me.face
 if(faceDrawn[0]!==face){
  const c=document.createElement('canvas'),x=c.getContext('2d');c.width=c.height=8
  for(let i=0;i<64;i++){x.fillStyle='#'+face.slice(i*6,i*6+6);x.fillRect(i%8,i>>3,1,1)}
  faceDrawn=[face,c.toDataURL()]
 }
 return faceDrawn[1]
}
const picArt=key=>key==='skin'?'<img class="photo skin" src="'+faceImage()+'" alt="">':photo(key),meArt=()=>picArt(mePic())
function wearFace(face){
 if(face===state.me?.face)return
 const me={...state.me,face}
 // Saving a name used to save Rex along with it, so before the first head Rex wasn't always a choice.
 if(!state.me?.face&&me.pic==='pets/rex')delete me.pic
 state.me=me;persist();if(current==='profile')profile()
}
// All XP since you started: every finished prestige has a published total, and your screenshot gives the rest.
const xpEver=s=>rankEnds.slice(0,s.prestige).reduce((sum,ends)=>sum+ends.at(-1),0)+s.total
// Your last screenshot, as long as you are still in the rank it shows.
const rankShot=()=>xpKnown()?statLog().at(-1):null
const ownLevels=()=>data.map(x=>({n:x.name,id:x.id,tier:x.tier,l:Math.max(0,Math.min(100,+state.lv[x.name]||0))})).filter(o=>o.l>0)
const levelsPrice=(o,from,to)=>wikiCost(WIKI.rules.price,o.tier,from,to,slotsOf(o.id))
const figure=(name,value,note,tip)=>'<div data-tiphead="'+esc(name)+'" data-tip="'+esc(tip)+'"><dt>'+name+'</dt><dd>'+value+'</dd><small>'+note+'</small></div>'

// One piece per rank, as wide as the XP it takes.
function rankRoad(){
 const p=+state.prestige,ends=rankEnds[p],at=Math.min(lastRank(p),state.rank.charCodeAt(0)-65),s=rankShot()
 return '<div class="road">'+ends.map((end,i)=>{
  const start=i?ends[i-1]:0,letter=String.fromCharCode(65+i),part=i<at?1:i>at?0:s?Math.max(0,Math.min(1,(s.total-start)/(end-start))):0
  return '<a href="#wiki/mines/'+letter.toLowerCase()+'" style="flex-grow:'+Math.round(end-start)+'"'+(i===at?' class="here" aria-current="step"':i<at?' class="done"':'')+' data-tiphead="Rank '+letter+'" data-tip="Mine '+letter+', '+esc(mineData[letter][0])+'. Blocks average '+mineAverages[letter]+' gems. '+(i?'Starts at '+whole(start)+' XP.':'Where every prestige starts.')+'"><i><u style="width:'+(100*part).toFixed(1)+'%"></u></i>'+letter+'</a>'
 }).join('')+'</div>'
}
function profileTop(){
 const p=+state.prestige,plan=prestigePlan(),s=rankShot(),ends=rankEnds[p],own=ownLevels(),best=own.toSorted((a,b)=>b.l-a.l)[0],last=statLog().at(-1),top=state.rank.charCodeAt(0)-65>=lastRank(p)
 const share=s?Math.floor(100*Math.min(1,s.total/ends.at(-1))):null,goal=plan?'Prestige '+plan.to:'a full XP bar'
 return '<div class="card me"><div class="meHead"><button class="face" data-me aria-label="Change your name and picture">'+meArt()+'</button><div class="who"><h2>'+(state.me?.name?esc(state.me.name):'Your profile')+'</h2><p>Prestige '+p+', rank '+state.rank+'</p>'+petLine()+'<label class="storeRank" data-tiphead="Store rank" data-tip="The rank from the MineBounds store. It adds the same bonus to the gems for your blocks and to your rank XP, on top of everything else, and makes flights cheaper. BoundCore reads it from your sales when it can.">Store rank<select id="storeRank">'+(state.storeRank==null?'<option value="?" selected>Not set</option>':'')+'<option value=""'+(state.storeRank===''?' selected':'')+'>None</option>'+storeRanks.map(r=>'<option value="'+r.id+'"'+(r.id===state.storeRank?' selected':'')+'>'+r.name+', +'+Math.round(100*r.bonus)+'% gems and XP</option>').join('')+'</select></label><button class="link" data-me>'+(state.me?.name?'Change name or picture':'Add your name and picture')+'</button><button class="shareButton" data-share>Save as picture</button></div>'
 +'<div class="toGo">'+(share!=null?'<strong>'+share+'%</strong><span>of the XP for '+goal+'</span>':'<span>'+(last?'You changed rank since your last screenshot. Paste a new one for your exact XP.':'Paste a screenshot of /xpinfo for your exact XP and skills.')+'</span>'+shotButton('stats'))+'</div></div>'
 +rankRoad()
 +(s?'<p class="roadText"><b>'+(s.left?fmt(Math.ceil(s.left))+' XP</b> to '+(top?'a full bar':'rank '+String.fromCharCode(state.rank.charCodeAt(0)+1)):'Your XP bar is full</b>')+(!top?' · <b>'+fmt(Math.ceil(Math.max(0,ends.at(-1)-s.total)))+' XP</b> to '+(plan?'fill the bar for Prestige '+plan.to:'fill the bar'):'')+(plan?.cost?' · Prestige '+plan.to+' costs <b>'+fmt(plan.cost)+' gems</b>':'')+' · from your screenshot '+ago(s.time)+'</p>':'')
 +'<dl class="figures">'
 +(last?figure('XP since you started','≈ '+fmt(Math.round(xpEver(last)/100)*100),'over '+(last.prestige?last.prestige+(last.prestige===1?' prestige':' prestiges')+' and this one':'your first prestige'),'The published XP of every prestige you finished, plus your total from the last screenshot.'):'')
 +(own.length?figure('Enchant levels',fmt(own.reduce((sum,o)=>sum+o.l,0)),'on '+own.length+' enchants','Added up over every enchant whose level you entered.')
 +figure('Shards in your levels',fmt(own.reduce((sum,o)=>sum+levelsPrice(o,0,o.l),0)),'at today’s level prices','What it would cost to buy these enchants and levels again. Levels you gave up for a mutation slot are not in it.')
 +figure('Highest enchant',icon(best.n)+best.n,'level '+best.l,'The highest level you entered.'):'')
 +'</dl></div>'
}
function skillCard(){
 const log=statLog(),first=log[0],last=log.at(-1),have=xpSkills.filter(n=>skillNow(n))
 if(!have.length)return '<div class="card"><h2>Skills</h2><p class="hint">Melee, Ranged, Magic and Hunting come from a screenshot of /xpinfo.</p>'+shotButton('stats')+'</div>'
 const since=log.length>1?xpEver(last)-xpEver(first):0
 return '<div class="card"><div class="line head"><h2>Skills</h2><span class="dim">'+ago(last.time)+'</span></div><div class="skills">'+have.map(n=>{
  const [level,xp,need]=skillNow(n),old=log.find(s=>s.skills[n]).skills[n],up=upText([level,xp],old)
  return '<div style="--tone:'+skillTone[n]+'"><span>'+n+'</span><strong>'+level+'</strong><div class="meter"><i style="width:'+(100*xp/need).toFixed(1)+'%"></i></div><small>'+fmt(xp)+' of '+fmt(need)+' XP</small>'+(up?'<em>'+up+'</em>':'')+'</div>'
 }).join('')+'</div><p class="hint after">'+(log.length>1?'Since your first screenshot '+ago(first.time)+(since>0?' you earned <b>'+whole(since)+' rank XP</b>.':', your rank XP is the same.'):'Paste /xpinfo again later and you will see here how much you gained.')+'</p></div>'
}
let meRun=0
function kitCard(){
 const a=state.build,pick=pickNow(),tier=+state.turboTier||0
 return '<div class="card"><div class="line head"><h2>Your pickaxe</h2><button class="link" data-page="builder">Open</button></div><p>'+pick.name+' · '+weight(a)+' of '+state.cap+' weight'+(tier?' · Turbo upgrade '+tier:'')+'</p>'
 +(a.length?'<div class="kit">'+a.map(n=>'<button data-info="'+idOf(n)+'">'+icon(n)+n+' <small>'+lv(n)+'</small></button>').join('')+'</div><div class="gives" id="meGives"><p class="quietNote">Mining with your build…</p></div>':'<p>Nothing equipped yet.</p><button data-page="sim">Find a build</button>')+'</div>'
}
async function kitGives(){
 const run=++meRun,ids=state.build.map(idOf).sort();if(!ids.length)return
 let html;try{
  const {v}=await ask('stats','stats',{set:setup(),ids})
  html=['gems','shards','turbo','xp'].map(goalOf).map(g=>'<div style="--tone:'+g.color+'" data-tiphead="'+g.name+'" data-tip="'+esc(g.about)+' An average from the simulated mine.">'+glyph(g.id)+'<b>'+amount(v[g.id],g)+'</b><span>'+g.label+'</span></div>').join('')
 }catch{html='<p class="warn">The simulation stopped. Open the Pickaxe Builder to try again.</p>'}
 if(run===meRun&&$('meGives'))$('meGives').innerHTML=html
}
function collection(){
 const own=ownLevels(),blank=data.filter(x=>state.lv[x.name]==null).length,order=data.toSorted((a,b)=>(libraryPosition.get(a.name)??999)-(libraryPosition.get(b.name)??999))
 const near=own.filter(o=>o.l<100).map(o=>{const to=(Math.floor(o.l/10)+1)*10;return {...o,to,cost:levelsPrice(o,o.l,to)}}).sort((a,b)=>(a.to-a.l)-(b.to-b.l)||a.cost-b.cost).slice(0,6)
 return '<div class="card"><div class="line head"><h2>Enchant collection</h2><button class="link" data-page="library">'+(blank?'Enter '+blank+' missing '+(blank===1?'level':'levels'):'Edit levels')+'</button></div><p class="hint">The brighter the tile, the higher the level. A dash means you haven’t entered it.</p><div class="collect2"><div class="tilesAll">'
 +order.map(x=>{const v=state.lv[x.name],l=+v||0;return '<button data-info="'+x.id+'" aria-label="'+esc(x.name)+', '+(l?'level '+l:v==null?'no level entered':'not owned')+'"'+(l?' style="--l:'+Math.min(100,l)+'"':' class="missing"')+'>'+icon(x.name)+'<span>'+(l||(v==null?'–':'0'))+'</span></button>'}).join('')
 +'</div><div><h3>Closest to a big step</h3>'+(near.length?'<ul class="near">'+near.map(o=>'<li><button class="name" data-info="'+o.id+'">'+icon(o.n)+'<div>'+o.n+'<span>Level '+o.l+' to '+o.to+'</span></div></button><small>'+fmt(o.cost)+' shards</small></li>').join('')+'</ul><p class="hint after">Every tenth level adds much more than the ones between. These are the closest, not always the best. <button class="link" data-page="next">Next Move</button> tells you which to buy.</p>':'<p>Enter your levels to see them here.</p>')+'</div></div></div>'
}
function comingUp(){
 const p=+state.prestige,at=state.rank.charCodeAt(0)-65,s=rankShot(),rows=[]
 for(let i=at+1;i<=Math.min(lastRank(p),at+3);i++){
  const letter=String.fromCharCode(65+i),fresh=data.filter(x=>x.p===p&&x.rank===letter)
  rows.push(['Rank '+letter,picture('mines/'+letter.toLowerCase()),'Mine '+letter+', '+esc(mineData[letter][0])+'<small>Blocks average '+mineAverages[letter]+' gems'+(fresh.length?'. New: '+listText(fresh.map(x=>x.name)):'')+'</small>',s?whole(Math.ceil(rankEnds[p][i-1]-s.total))+' XP':''])
 }
 for(const [n,cost,,opens] of WIKI.tables.prestiges[3].filter(r=>r[0]>p&&r[3]).slice(0,3))rows.push(['Prestige '+n,glyph('xp'),esc(opens),cost?fmt(cost)+' gems':''])
 return '<div class="card"><h2>Coming up</h2>'+(rows.length?'<ul class="coming">'+rows.map(([when,art,what,price])=>'<li>'+art+'<b>'+when+'</b><div>'+what+'</div><small>'+price+'</small></li>').join('')+'</ul>':'<p>You have unlocked everything.</p>')+'</div>'
}
function unlocked(){
 const p=+state.prestige,open=data.filter(x=>p>x.p||p===x.p&&state.rank>=x.rank).length,mutated=Object.keys(state.mut||{}).filter(id=>slotsOf(id)).length,picks=pickTable.filter(x=>x.prestige<=p).length
 const row=(art,name,n,all,link,note='')=>'<li>'+art+'<div><a class="plain" href="'+link+'">'+name+'</a>'+(note?'<small>'+note+'</small>':'')+'<div class="meter"><i style="width:'+(100*n/all).toFixed(1)+'%"></i></div></div><b>'+n+' of '+all+'</b></li>'
 return '<div class="card"><h2>Unlocked so far</h2><ul class="unlocked">'
 +row(picture('topic/enchants'),'Enchants',open,data.length,'#library')
 +row(picture('topic/pickaxes'),'Pickaxes in the shop',picks,pickTable.length,'#wiki/topic/pickaxes')
 +row(picture('topic/elder-mines'),'Elder Mines',openElders().length,elderMines.length,'#wiki/topic/elder-mines')
 +row(picture('topic/mutations'),'Mutation slots per enchant',openSlots(),slotRows.length,'#mutations',mutated?mutated+(mutated===1?' enchant':' enchants')+' mutated':'')
 +'</ul></div>'
}
function profile(){
 redraw($('profile'),profileTop()+trackCard()+'<div class="two">'+skillCard()+kitCard()+'</div>'+petCard()+collection()+'<div class="two">'+comingUp()+unlocked()+'</div>')
 kitGives()
}
function initProfile(){
 const box=$('meBox');let pic=''
 $('profile').addEventListener('change',e=>{if(e.target.id!=='storeRank')return;state.storeRank=e.target.value;persist();e.target.blur();profile();fillWants();say(storeRank()?storeRank().name+' counts for your gems and rank XP now.':'No store rank counted.')})
 const draw=()=>{for(const b of box.querySelectorAll('[data-face]'))b.setAttribute('aria-pressed',b.dataset.face===pic)}
 $('profile').onclick=e=>{
  if(!e.target.closest('[data-me]'))return
  pic=state.me?.pic==='mine'?'mine':mePic()
  box.innerHTML='<div class="line"><h2 id="meTitle">Name and picture</h2><button class="quiet" data-close>Cancel</button></div><form method="dialog"><label>Name<input id="meName" maxlength="24" autocomplete="off" spellcheck="false" placeholder="Your Minecraft name" value="'+esc(state.me?.name||'')+'"></label><div class="faces" role="group" aria-label="Picture">'+(state.me?.face?'<button type="button" data-face="skin">'+picArt('skin')+'Your skin</button>':'')+'<button type="button" data-face="mine">'+photo('mines/'+mineKey().toLowerCase())+'Your mine</button>'
  +mePictures.toSorted((a,b)=>(b==='pets/rex')-(a==='pets/rex')).map(k=>{const [kind,id]=k.split('/');return '<button type="button" data-face="'+k+'">'+photo(k)+(kind==='pets'?esc(petById(id).name):id.split('_').map(w=>w[0].toUpperCase()+w.slice(1)).join(' '))+'</button>'}).join('')+'</div><div class="line end"><button class="primary">Save</button></div></form>'
  draw();box.showModal();$('meName').focus()
 }
 box.onclick=e=>{const b=e.target.closest('[data-face]');if(b){pic=b.dataset.face;draw()}}
 box.onsubmit=()=>{// The one you get by itself isn't kept as a choice.
  const {pic:_,...me}=state.me||{},own=pic!==(me.face?'skin':'pets/rex');state.me={...me,name:$('meName').value.trim(),...(own&&{pic})};persist();profile()}
}
