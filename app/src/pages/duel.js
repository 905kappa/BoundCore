// Compare two builds in the Pickaxe Builder. Both sides use your levels, setup, mine and prices of right now, and are mined in the same pits.
// state.duel: left and right say which build ('now', 'kept' or 'save:' and its enchants), kept is the copy you set aside. Saved builds must not carry it.
const duelPits=6
// The same six pits as `report` in plan.js, one by one, so their average is the number every other page shows.
labour.duel=(P,{set,ids,pits})=>Array.from({length:pits},(_,i)=>P.play(set,ids,25000,101+i,1))
// `base` is what plain mining gives. Those rows are shown as times plain mining (2.04x and not +104%), because the difference compares everything you get: from 2.04x to 2.55x is 25% more, and with +104% and +155% nobody could see that.
const duelRows=[['gems','Gems',100],['shards','Shards',100],['xp','Rank XP',100],['turbo','Turbo charge',100],['kept','Blocks kept',0],['blocks','Blocks broken',0,v=>v.hits+v.blocks],['procs','Procs',0],['map','Treasure maps',0,v=>v.plain+v.map]]
// The same pits hit both builds, so the difference in each pit tells how much of the gap is chance. 2.57 is the 95% limit for six pits.
// Under 1% counts as the same too, because nobody would notice it.
function duelGap(a,b,k,base,of=v=>v[k]){
 const n=a.length,mean=l=>l.reduce((s,v)=>s+v,0)/n,left=mean(a.map(of)),right=mean(b.map(of)),d=a.map((v,i)=>of(b[i])-of(v)),by=mean(d),noise=2.57*Math.sqrt(d.reduce((s,v)=>s+(v-by)**2,0)/(n-1)/n)
 const low=Math.min(left,right)+base,same=Math.abs(by)<=Math.max(noise,.01*(Math.max(left,right)+base),1e-9)
 return {left,right,by,noise,same,better:same?0:by>0?1:-1,percent:low>0?100*Math.abs(by)/low:null}
}
const duelKey=a=>'save:'+[...a].sort().join()
function duelChoices(){
 const seen=new Set()
 return [{id:'now',name:'Your pickaxe now',build:state.build},...(state.duel?.kept?[{id:'kept',name:'Build you kept',build:state.duel.kept}]:[]),
  ...state.saves.map(s=>({id:duelKey(s.build),name:'Saved: '+(s.goal||'Build')+', '+s.build.slice(0,2).join(', ')+(s.build.length>2?' and '+(s.build.length-2)+' more':''),build:s.build.filter(get)})).filter(o=>o.build.length&&!seen.has(o.id)&&seen.add(o.id))]
}
let duelRun=0
function duelView(){
 const box=$('duel'),run=++duelRun,all=duelChoices(),pick=id=>all.find(o=>o.id===id),d=state.duel||{},left=pick(d.left)||all[0],right=pick(d.right)
 const keep='<button data-duel="keep"'+(state.build.length?'':' disabled')+'>Keep this build to compare</button>',at=box.contains(document.activeElement)?document.activeElement.id:''
 const head='<div class="line head"><h2>Compare two builds</h2>'+keep+'</div>'
 const select=(side,now)=>'<select id="duel'+side+'" aria-label="'+side+' build">'+(now?'':'<option value="" selected>Choose a build…</option>')+all.map(o=>'<option value="'+esc(o.id)+'"'+(o===now?' selected':'')+'>'+esc(o.name)+'</option>').join('')+'</select>'
 const back=()=>{if(at)$(at)?.focus({preventScroll:true})}
 if(all.length<2){box.innerHTML=head+'<p>'+(state.build.length?'Press “Keep this build to compare”, then change your pickaxe above. You see here what the change does.':'Put enchants on your pickaxe above first. Then keep that build here, change your pickaxe, and see what the change does.')+' Saved builds can be compared too.</p>';return}
 const side=(name,o,other)=>{
  if(!o)return '<div class="duelSide">'+select(name,o)+'<p>Pick the build you want next to it.</p></div>'
  const used=weight(o.build),locked=o.build.filter(n=>!allowed(get(n))),none=o.build.filter(n=>state.lv[n]===0||state.lv[n]==='0'),notes=[]
  if(used>state.cap)notes.push('Over your weight limit, so none of its enchants would work. The numbers show it as if it fit.')
  if(locked.length)notes.push(listText(locked)+(locked.length>1?' aren’t':' isn’t')+' unlocked for you'+(state.mine==='Millennium'?' or not allowed in the Millennium Mine':' yet')+'.')
  if(none.length)notes.push('You don’t own '+listText(none)+'. '+(none.length>1?'They count':'It counts')+' as level 1 here.')
  return '<div class="duelSide">'+select(name,o)+'<p class="duelWeight'+(used>state.cap?' warn':'')+'">'+used+' of '+state.cap+' weight</p><div class="kit">'+(o.build.map(n=>'<button data-info="'+idOf(n)+'"'+(other&&!other.build.includes(n)?' class="only"':'')+'>'+icon(n)+n+' <small>'+lv(n)+'</small></button>').join('')||'<p>Nothing on it.</p>')+'</div>'
  +notes.map(t=>'<p class="warn">'+esc(t)+'</p>').join('')
  +(o.id==='now'?'':'<div class="line"><button data-duel="use" data-side="'+o.id+'"'+(samePick(o.build,state.build)?' disabled>On your pickaxe':'>Use this build')+'</button>'+(o.id==='kept'?'<button class="link" data-duel="drop">Forget it</button>':'')+'</div>')+'</div>'
 }
 const old=box.querySelector('#duelSays')?.innerHTML||'',alike=right&&samePick(left.build,right.build)
 box.innerHTML=head+'<div class="duelSides">'+side('Left',left,right)+side('Right',right,left)+'</div>'
 +(right&&!alike&&left.build.some(n=>right.build.includes(n))?'<p class="hint after">Outlined enchants are only in that build.</p>':'')+'<div id="duelSays">'+(!right?'':alike?'<p>'+(right.id==='kept'||left.id==='kept'?'Both are the same build. Change your pickaxe above and the difference shows up here.':'Both have the same enchants.')+'</p>':'')+'</div>'
 back();if(!right||alike)return
 const says=$('duelSays'),ids=[left,right].map(o=>o.build.map(idOf).sort()),set=setup()
 if(old.includes('<table')){says.innerHTML=old;says.classList.add('stale')}else says.innerHTML='<p class="quietNote">Mining with both builds…</p>'
 // Clicking through levels asks again and again, so wait until it stops.
 setTimeout(async()=>{
  if(run!==duelRun||current!=='builder')return
  try{
   const [a,b]=await Promise.all(ids.map((l,i)=>ask('duel'+i,'duel',{set,ids:l,pits:duelPits})));if(run!==duelRun||!$('duelSays'))return
   $('duelSays').classList.remove('stale');$('duelSays').innerHTML=duelTable(a,b,ids)
  }catch(e){if(run===duelRun)$('duelSays').innerHTML='<p class="warn">The simulation stopped. '+esc(e.message.split('\n')[0])+'</p>'}
 },350)
}
const duelTip={gems:'Gems per hour',shards:'Shards per hour',xp:'Rank XP per hour',turbo:'How fast your Turbo bar fills',kept:'Blocks that end up in your backpack, with the ones you mine yourself',blocks:'Blocks broken, with the ones you mine yourself',procs:'How often your enchants go off. Repeats from Rewind and copies from Cascade don’t count',map:'Treasure map progress, with the blocks you mine yourself'}
const timesPlain=v=>(1+v/100).toFixed(2)+'x'
function duelTable(a,b,ids=[]){
 const rows=duelRows.filter(([k])=>k!=='map'||[...a,...b].some(v=>v.map>0)).map(([k,name,base,of])=>({k,name,base,g:goalOf(k),...duelGap(a,b,k,base,of)})),shown=(r,v)=>r.base?timesPlain(v):amount(v,r.g),cell=(r,side)=>'<td'+(r.better===side?' class="best"':'')+'>'+shown(r,side<0?r.left:r.right)+'</td>'
 const wins=side=>rows.filter(r=>r.better===side).map(r=>r.k==='turbo'?r.name:r.name[0].toLowerCase()+r.name.slice(1))
 const l=wins(-1),r=wins(1),say=!l.length&&!r.length?'Both builds give about the same.':[l.length&&'The left one is better for '+listText(l)+'.',r.length&&'The right one is better for '+listText(r)+'.'].filter(Boolean).join(' ')
 const more=r=>r.percent==null||r.percent>=1000?'far more':fmt(+r.percent.toFixed(r.percent<10?1:0))+'% more',eg=rows.find(r=>r.base&&!r.same&&r.percent<1000)
 const row=r=>'<tr'+(r.same?' class="same"':'')+'><th scope="row" data-tiphead="'+r.name+'" data-tip="'+esc(duelTip[r.k])+'.'+(r.base?' 1x is what you get without enchants. On other pages '+timesPlain(r.right)+' is written as '+amount(r.right,r.g)+'.':'')+'"><span style="--tone:'+r.g.color+'">'+glyph(r.k)+r.name+'</span></th>'+cell(r,-1)+cell(r,1)+'<td>'+(r.same?'About the same':(r.better<0?'Left':'Right')+' gives '+more(r))+'</td></tr>'
 const part=(title,l)=>'<tbody><tr class="part"><th colspan="4" scope="rowgroup">'+title+'</th></tr>'+l.map(row).join('')+'</tbody>'
 return '<p class="duelSum">'+say+'</p><div class="scroll"><table class="duelTable"><thead><tr><th>In '+esc(setup().title)+'</th><th>Left</th><th>Right</th><th>Difference</th></tr></thead>'
 +part('Compared with mining without enchants (1x)',rows.filter(r=>r.base))+part('Per hour of mining',rows.filter(r=>!r.base))
 +'</table></div><p class="hint after">'+(eg?'How to read it: '+(eg.better<0?shown(eg,eg.left)+' is '+more(eg)+' than '+shown(eg,eg.right):shown(eg,eg.right)+' is '+more(eg)+' than '+shown(eg,eg.left))+'. ':'')+(ids.flat().some(id=>id==='rewind'||id==='cascade')?'Repeats from Rewind and copies from Cascade don’t count as procs, but what they bring you is in all the other rows. ':'')+'“About the same” means the gap is under 1% or could be chance. Both were mined in the same '+duelPits+' simulated pits, with your levels, pickaxe and prices.</p>'
}
function initDuel(){
 $('duel').onchange=e=>{const side={duelLeft:'left',duelRight:'right'}[e.target.id];if(!side)return;state.duel={...state.duel,[side]:e.target.value};persist();duelView()}
 $('duel').onclick=e=>{
  const b=e.target.closest('[data-duel]');if(!b)return
  const what=b.dataset.duel,old=structuredClone({duel:state.duel||{},build:state.build,pins:state.pins}),undo=()=>{Object.assign(state,old);sync();render()}
  if(what==='keep'){state.duel={left:'kept',right:'now',kept:state.build.slice()};persist();duelView();say('Kept. Now change your pickaxe and compare.')}
  if(what==='drop'){const {kept,...rest}=state.duel;state.duel=rest;persist();duelView();say('Forgotten.',undo)}
  if(what==='use'){
   const o=duelChoices().find(o=>o.id===b.dataset.side);if(!o)return
   // What was on the pickaxe takes the other build's place, so both stay on the page.
   state.duel={...state.duel,left:'kept',right:'now',kept:state.build.slice()}
   if(!state.build.length)state.duel={left:'now'}
   state.build=o.build.slice();state.pins=state.pins.filter(n=>state.build.includes(n));sync();render();say('On your pickaxe now. The one before is kept for comparing.',undo)
  }
 }
}
