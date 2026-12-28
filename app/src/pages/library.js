const levelState=n=>state.lv[n]==null?' blank':state.lv[n]===0?' unowned':''
function levelProgress(){
 const vals=Object.values(state.lv)
 return vals.filter(x=>+x>0).length+' recorded · '+vals.filter(x=>+x===0).length+' not owned · '+(data.length-vals.length)+' blank'
}
// With “Only levels I entered” on, a blank enchant counts as not owned, so it must not look like one at your base level.
const blankLevel=()=>state.onlyOwned?'':state.level
function libraryStat(n){
 const x=get(n),l=lv(n),r=x.stats[0]
 return state.lv[n]===0?'Not owned':state.lv[n]==null&&state.onlyOwned?'No level yet, counts as not owned':r.name.replace(/ \(.*\)/,'')+' <b>'+stat(n,l,r.name)+'</b> at '+(state.lv[n]?'level ':'base level ')+l
}
// Read left to right. Unlisted enchants follow the requested rows.
const libraryOrder=[
 'Arc','Archaeologist','Black Hole',
 'Blast','Byte','Chain Bomb',
 'Combo Breaker','Hot Streak','Magnetic',
 'Minecart','Mother Lode','Prospector',
 'Recycle','Refine','Reforge',
 'Salvage','Scatter Mine','Scholar',
 'Speculator','Stacked Dice','Surge',
 'Top Up','Vein Mine','X Mine',
 'Affinity','Alchemy','Analyzer',
 'Bore','Cascade','Cavern Maker',
 'Collector','Depth Charge','Dig Site',
 'Double Up','Expansion','Fortune',
 'Geode','High Roller','Link',
 'Lucky Break','Materialist','Melter',
 'Metamorphosis','Mineralize','Mystic Projection',
 'Numeration','Opulence','Overclock',
 'Pressure Point','Pulse',"Rabbit's Foot",
 'Reflex','Revitalize','Rewind',
 'Spectrum','Strip Mine','Sublimation',
 'Synthesize','Treasure Hunter','Treasure Trail',
 'Tuner'
]
const libraryPosition=new Map(libraryOrder.map((name,i)=>[name,i]))
function catalog(){
 const mode=$('filter').value,q=$('search').value.toLowerCase().trim()
 const list=data.filter(x=>{
 let n=x.name
 return [n,...x.tags,effects[n]].join(' ').toLowerCase().includes(q)&&
 (mode==='All enchants'||mode==='Recorded'&&state.lv[n]>0||mode==='Unowned'&&state.lv[n]===0||mode==='Blank'&&state.lv[n]==null||mode==='Unlocked'&&allowed(x))
 }).sort((a,b)=>(libraryPosition.get(a.name)??libraryOrder.length)-(libraryPosition.get(b.name)??libraryOrder.length))
 $('progressLevels').textContent=levelProgress()
 $('blankMeans').textContent=state.onlyOwned?'A blank box counts as not owned too.':'Clear a box to go back to your base level.'
 $('catalog').innerHTML=list.map(x=>{
 let n=x.name
 return '<div class="card libraryCard'+levelState(n)+'"><div class="top">'+btn(n,'P'+x.p+' '+x.rank+' · '+x.weight+' weight · Tier '+x.tier)+'<input min="0" max="100" type="number" step="1" data-owned="'+x.id+'" value="'+(state.lv[n]??blankLevel())+'" placeholder="'+(blankLevel()||'–')+'"  aria-label="'+n+' level"></div><p>'+effects[n]+'</p><div class="dim" id="effect'+x.id+'">'+libraryStat(n)+'</div>'+(mutationReady()&&(slotsOf(x.id)||+state.lv[n]===100)?'<button class="link" data-page="mutations">'+(slotsOf(x.id)?slotText(slotsOf(x.id))+': '+(chosenOf(x.id).map(m=>mutationName(x.id,m)).join(', ')||'nothing picked yet'):'Can be mutated')+'</button>':'')+'</div>'
 }).join('')||'<p>No matching enchants.</p>'
}
function initLibrary(){
 const list=$('catalog')
 // Select the old level on entry so typing replaces it. A click clears the selection, so select again after it.
 let entered=null
 list.addEventListener('focusin',e=>{if(e.target.matches('input[data-owned]')){entered=e.target;e.target.select()}})
 list.addEventListener('click',e=>{if(e.target===entered)e.target.select();entered=null})
 list.onfocusout=e=>{if(e.target.matches('input[data-owned]')&&e.target.value==='')e.target.value=blankLevel()}
 list.oninput=e=>{
  let input=e.target,x=data.find(x=>x.id==input.dataset.owned)
  if(!x||!input.validity.valid)return
  if(input.value==='')delete state.lv[x.name]
  else state.lv[x.name]=+input.value
  $('effect'+x.id).innerHTML=libraryStat(x.name)
  input.closest('.libraryCard').className='card libraryCard'+levelState(x.name)
  $('progressLevels').textContent=levelProgress()
  persist()
 }
 list.onchange=e=>{
  const el=e.target,x=data.find(x=>x.id==el.dataset.owned)
  if(!x)return
  if(!el.validity.valid){el.value=state.lv[x.name]??'';return}
  normalizeGear()
  persist()
 }
 list.onkeydown=e=>{
  if(e.key!=='Enter')return
  const inputs=[...list.querySelectorAll('input')],next=inputs[inputs.indexOf(e.target)+1]
  if(next){next.focus();next.select()}else e.target.blur()
 }
}
function normalizeGear(){
 state.build=state.build.filter(n=>state.lv[n]!==0)
 state.pins=state.pins.filter(n=>state.build.includes(n))
}
function candidate(x){return allowed(x)&&state.lv[x.name]!==0&&(!state.onlyOwned||state.lv[x.name]>0)}
function picker(){
 let dialog=$('info'),left=state.cap-weight(state.build)
 const list=data.filter(x=>allowed(x)&&state.lv[x.name]!==0&&!state.build.includes(x.name)&&weight([x.name])<=left)
 dialog.innerHTML='<div class="line"><h2>Add enchant</h2><button class="quiet" data-close>Close</button></div><p>'+left+' weight available · '+(8-state.build.length)+' sockets free. Showing unlocked enchants that fit.</p><input autocomplete="off" id="pickSearch" type="search" placeholder="Search eligible enchants" aria-label="Search eligible enchants"><div id="pickChoices"></div>'
 const redraw=()=>{
 const q=$('pickSearch').value.toLowerCase()
 $('pickChoices').innerHTML=list.filter(x=>x.name.toLowerCase().includes(q)).map(x=>'<button data-add="'+x.id+'">'+icon(x.name)+'<span>'+x.name+'<small>'+effects[x.name]+'</small></span><small>Level '+lv(x.name)+'<br>'+x.weight+' weight</small></button>').join('')||'<p>No matching enchants fit.</p>'
 }
 $('pickSearch').oninput=redraw;redraw();dialog.showModal();$('pickSearch').focus()
}
