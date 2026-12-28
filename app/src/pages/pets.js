// The pets you own, kept in state.pets as {tortoise:6}. Entered on Profile, or added from the game file. Used by the Build Explorer and the Pickaxe Builder.
const hasPets=()=>Object.keys(state.pets||{}).length>0
// Two pets with the same ability, such as Tortoise and Mystical Tortoise, count as one. The better one is used.
function ownPet(id){return state.pets?.[id]||0}
function bestPet(id){return [id,...petById(id).same].filter(ownPet).sort((a,b)=>ownPet(b)-ownPet(a))[0]||null}
// ── The one you have out ── state.petOut is {id, time, by}: by 'mod' or 'game' when BoundCore saw it, 'you' when you picked it. Null for none, missing while it isn't known.
// Only shown and marked in the lists of pets. The main numbers leave pets out on purpose.
const petNow=()=>state.petOut&&ownPet(state.petOut.id)?{...state.petOut,level:ownPet(state.petOut.id)}:null
const petGives=(p,level)=>p.ability+' at level '+level+': '+p.values[level-1]+(p.unit==='%'?'%':' '+p.unit)
// One line for the card with your name. `link` makes it open My pets.
function petLine(link){
 const o=petNow(),p=o&&petById(o.id);if(!o&&!hasPets())return ''
 const tip=o?p.summary+' '+petGives(p,o.level)+'. '+(o.by==='you'?'You picked it yourself.':'BoundCore saw it next to you.'):state.petOut===null?'BoundCore changes this by itself when you take a pet out while the mod is connected.':'BoundCore sees it while you play with the mod, or you pick it on the Profile page under My pets.'
 const body=' data-tiphead="'+(o?'The pet you have out':'Your pet')+'" data-tip="'+esc(tip)+'">'+(o?picture('pets/'+o.id)+'<span>'+p.name+', level '+o.level+'</span>':'<span>'+(state.petOut===null?'No pet out':'Which pet is out?')+'</span>')
 return link?'<button class="petOut" data-page="profile"'+body+'</button>':'<div class="petOut"'+body+'</div>'
}
const petPick=()=>{const o=petNow();return (state.petOut===undefined||state.petOut&&!o?'<option value="?" selected>Not known yet</option>':'')+'<option value=""'+(state.petOut===null?' selected':'')+'>None</option>'+Object.keys(state.pets||{}).map(petById).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name)).map(p=>'<option value="'+p.id+'"'+(p.id===o?.id?' selected':'')+'>'+p.name+', level '+ownPet(p.id)+'</option>').join('')}
function redrawPet(){
 if(current==='home')home()
 // Not while you are typing a level.
 else if(current==='profile'&&!$('profile').contains(document.activeElement))profile()
}
const petRow=(p,level,most)=>'<label class="petTile'+(level?' on':'')+'" data-tiphead="'+p.name+'" data-tip="'+esc(p.summary+' '+petGives(p,level||most)+'.')+'">'+picture('pets/'+p.id)+'<span>'+p.name+'</span><input type="number" min="0" max="'+most+'" step="1" inputmode="numeric" placeholder="–" data-pet="'+p.id+'" value="'+(level||'')+'" aria-label="'+p.name+' level"></label>'
function petCard(){
 const most=petLevel(),n=Object.keys(state.pets||{}).length
 return '<div class="card" id="myPets"><div class="line head"><h2>My pets</h2><span class="dim">'+(n?n+(n===1?' pet':' pets'):'')+'</span></div><p class="hint">Type the level of each pet you own and leave the rest empty. The Build Explorer and Pickaxe Builder then use your own pets. The highest level at Prestige '+state.prestige+' is '+most+'.</p><label class="petPick"'+(n?'':' hidden')+'>Out now<select id="petPick">'+petPick()+'</select><small>'+(noModHome()?'Pick the one you have out.':'With the mod connected, this and the level of the pet you have out change by themselves.')+'</small></label><div class="petTiles">'
 +WIKI.pets.toSorted((a,b)=>!!ownPet(b.id)-!!ownPet(a.id)||a.name.localeCompare(b.name)).map(p=>petRow(p,ownPet(p.id),most)).join('')+'</div></div>'
}
function initPets(){
 $('profile').addEventListener('change',e=>{
  if(e.target.id==='petPick'){if(e.target.value==='?')return;state.petOut=e.target.value?{id:e.target.value,time:Date.now(),by:'you'}:null;live.pets=null;persist();e.target.blur();return profile()}
  const id=e.target.dataset.pet;if(!id)return
  const v=clamp(e.target.value,0,petLevel()),pets={...state.pets};if(v)pets[id]=v;else delete pets[id]
  if(+e.target.value>petLevel())say('Level '+petLevel()+' is the highest at Prestige '+state.prestige+'.')
  state.pets=pets;if(!v&&state.petOut?.id===id)delete state.petOut;persist();e.target.value=v||'';e.target.closest('label').classList.toggle('on',!!v)
  const n=Object.keys(pets).length;$('myPets').querySelector('.dim').textContent=n?n+(n===1?' pet':' pets'):'';$('petPick').innerHTML=petPick();$('petPick').parentElement.hidden=!n;const line=document.querySelector('#profile .petOut');if(line)line.outerHTML=petLine()||'<div class="petOut" hidden></div>'
 })
}
// In the Pickaxe Builder: what each of your pets adds to the build you have on.
let petRun=0
async function builderPets(set,ids){
 const run=++petRun,box=$('petGain')
 if(!hasPets()){box.innerHTML='<h2>Your pets</h2><p>Enter the pets you own and see what each one adds to this build.</p><button data-page="profile">Enter my pets</button>';return}
 const boost=dragonBoost()
 let d;try{d=await ask('pets','pets',{set,ids,pet:boost})}catch{return}
 if(run!==petRun)return
 const rows=new Map()
 for(const g of ['gems','shards','turbo','xp','map'])for(const o of petEffects(g,d.same,d.pet)){
  if(!o.own||!(o.gain>.05))continue
  const r=rows.get(o.id)||{...o,all:[]};if(!r.all.some(x=>x[0]===g))r.all.push([g,o.gain]);rows.set(o.id,r)
 }
 const word={gems:'gems',shards:'shards',turbo:'Turbo charge',xp:'rank XP',map:'treasure map progress'},list=[...rows.values()],idle=Object.keys(state.pets).filter(id=>!list.some(r=>r.own===id)&&!list.some(r=>petById(r.own).same.includes(id)))
 box.innerHTML='<h2>Your pets with this build</h2><p class="hint">Only one can be out at a time.</p>'+list.map(r=>'<div class="entry petLine"><a class="plain" href="#wiki/pets/'+r.own+'">'+picture('pets/'+r.own)+'<span><b>'+petById(r.own).name+'</b> level '+ownPet(r.own)+(petNow()?.id===r.own?' · <em>out now</em>':'')+'</span></a><div class="chips">'+r.all.map(([g,v])=>'<span style="--tone:'+goalOf(g).color+'">'+glyph(g)+'+'+fmt(+v.toFixed(1))+'% '+word[g]+'</span>').join('')+'</div><p>'+esc(r.why)+'</p></div>').join('')
 +(idle.length?'<p class="hint">'+listText(idle.map(id=>petById(id).name))+(idle.length>1?' don’t':' doesn’t')+' change what you mine.</p>':'')
}
