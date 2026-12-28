// Your progress over time, on the Profile page. Every /mbqol dump adds your gems and shards to state.track, and XP comes from the /xpinfo readings in state.stats.
const trackKinds=[
 {id:'gems',name:'Gems you have',tone:'#e8c261',how:'Goes down when you buy something or prestige.'},
 {id:'shards',name:'Shards you have',tone:'#8ea2ff',how:'Goes down when you buy levels.'},
 {id:'xp',name:'Rank XP earned',tone:'var(--xp)',how:'All your prestiges together. Type /xpinfo in the game to add a point.'}
]
const trackSpans=[['day','Last 24 hours',864e5],['week','Last 7 days',6048e5],['all','Everything',Infinity]]
let trackSpan='all'
const trackRows=()=>state.track||[]
// Gives a function that undoes it. The same file read twice counts once.
function addTrack(time,gems,shards){
 if(gems==null&&shards==null||trackRows().some(o=>o.time===time))return ()=>{}
 state.track=[...trackRows(),{time,gems,shards}].sort((a,b)=>a.time-b.time).slice(-3000)
 return ()=>{state.track=trackRows().filter(o=>o.time!==time)}
}
const trackPoints=id=>id==='xp'?statLog().map(s=>[s.time,xpEver(s)]):trackRows().filter(o=>o[id]!=null).map(o=>[o.time,o[id]])
const trackCut=points=>{const size=trackSpans.find(s=>s[0]===trackSpan)[2],from=Date.now()-size;return points.filter(p=>p[0]>=from)}
// Clean numbers for the lines behind a chart, from below the lowest value to above the highest.
function niceTicks(lo,hi){
 if(hi===lo){const by=Math.max(1,Math.abs(hi)*.05);lo-=by;hi+=by}
 const raw=(hi-lo)/3,size=10**Math.floor(Math.log10(raw)),step=Math.max(1,[1,2,2.5,5,10].map(m=>m*size).find(s=>s>=raw)),out=[]
 for(let v=Math.max(0,Math.floor(lo/step)*step);;v+=step){out.push(Math.round(v));if(v>=hi)return out}
}
// Enough digits to tell the lines apart, so not 1.23M three times.
function tickText(v,step){
 const [size,unit]=v>=1e6?[1e6,'M']:v>=1e4?[1e3,'K']:[1,''];if(!unit)return fmt(v)
 return +(v/size).toFixed(Math.max(0,Math.min(3,Math.ceil(-Math.log10(step/size)))))+unit
}
function trackPlace(points,from,to){
 const values=points.map(p=>p[1]),ticks=niceTicks(Math.min(...values),Math.max(...values)),lo=ticks[0],hi=ticks.at(-1)
 return {ticks,at:points.map(([t,v])=>[to===from?50:100*(t-from)/(to-from),100*(hi-v)/(hi-lo)]),down:v=>100*(hi-v)/(hi-lo)}
}
let trackDrawn={}
// The XP of finished prestiges is only published rounded.
const trackNow=(k,v)=>k.id==='xp'?'≈ '+fmt(Math.round(v/100)*100):whole(v)
function trackChart(k,from,to){
 const points=trackCut(trackPoints(k.id)),last=points.at(-1),head='<h3><i></i>'+k.name+'</h3>'
 if(points.length<2)return '<div class="track" style="--tone:'+k.tone+'">'+head+(last?'<strong>'+trackNow(k,last[1])+'</strong>':'')+'<p class="hint">'+(last?'One reading here so far. ':'No reading here yet. ')+(noModHome()?k.id==='xp'?'A screenshot of /xpinfo adds one.':'':k.id==='xp'?'Type /xpinfo in the game to add one.':'The mod adds one while you play.')+'</p></div>'
 const by=last[1]-points[0][1],o=trackPlace(points,from,to);trackDrawn[k.id]={points,at:o.at}
 return '<div class="track" style="--tone:'+k.tone+'">'+head+'<strong>'+trackNow(k,last[1])+'</strong><small>'+(Math.round(by)?(by>0?'+':'−')+whole(Math.abs(by))+' since '+trackWhen(points[0][0]):'Same as '+trackWhen(points[0][0]))+'</small>'
 +'<div class="plot" data-track="'+k.id+'" tabindex="0" role="img" aria-label="'+k.name+', '+points.length+' readings from '+whole(points[0][1])+' to '+whole(last[1])+'. Use the arrow keys to read them.">'
 +o.ticks.map(v=>'<u style="top:'+o.down(v).toFixed(2)+'%"><span>'+tickText(v,o.ticks[1]-o.ticks[0])+'</span></u>').join('')
 +'<div class="field"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+o.at.map(p=>p.map(n=>n.toFixed(2)).join()).join(' ')+'"/></svg>'
 +(points.length<=14?o.at.slice(0,-1).map(p=>'<b class="small" style="left:'+p[0]+'%;top:'+p[1]+'%"></b>').join(''):'')+'<b style="left:'+o.at.at(-1)[0]+'%;top:'+o.at.at(-1)[1]+'%"></b><s hidden></s><output hidden></output></div></div>'
 +'<div class="axis"><span>'+trackWhen(from)+'</span><span>'+trackWhen(to)+'</span></div></div>'
}
const trackWhen=t=>new Date(t).toDateString()===new Date().toDateString()?clockText(t):new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short'})+', '+clockText(t)
function trackCard(){
 const all=trackKinds.flatMap(k=>trackPoints(k.id)),shown=trackKinds.flatMap(k=>trackCut(trackPoints(k.id))).map(p=>p[0]),from=Math.min(...shown),to=Math.max(...shown);trackDrawn={}
 if(!all.length)return '<div class="card" id="trackCard"><h2>Your progress</h2><p class="hint">'+(noModHome()?'Type <b>/xpinfo</b> in the game and paste a screenshot of it here. Every one adds a point to a chart of your rank XP.':'Join MineBounds with the mod. It adds points to a chart of your gems, shards and rank XP while you play.')+'</p></div>'
 const table=[...new Set(shown)].sort((a,b)=>b-a).slice(0,40),find=(id,t)=>trackPoints(id).find(p=>p[0]===t)?.[1]
 return '<div class="card" id="trackCard"><div class="line head"><h2>Your progress</h2><div class="spans" role="group" aria-label="Time shown">'+trackSpans.map(([id,name])=>'<button class="toggle" data-span="'+id+'" aria-pressed="'+(id===trackSpan)+'">'+name+'</button>').join('')+'</div></div>'
 +'<div class="tracks">'+trackKinds.map(k=>trackChart(k,from,to)).join('')+'</div>'
 +(table.length?'<details><summary>Show the numbers</summary><div class="tableScroll"><table><thead><tr><th>When</th><th>Gems</th><th>Shards</th><th>Rank XP earned</th></tr></thead><tbody>'+table.map(t=>'<tr><td>'+trackWhen(t)+'</td>'+trackKinds.map(k=>{const v=find(k.id,t);return '<td>'+(v==null?'':whole(v))+'</td>'}).join('')+'</tr>').join('')+'</tbody></table></div></details>':'')+'</div>'
}
// The reading nearest to the pointer, or the one picked with the arrow keys.
function trackPoint(plot,i){
 const {points,at}=trackDrawn[plot.dataset.track],[t,v]=points[i],[x,y]=at[i],line=plot.querySelector('s'),out=plot.querySelector('output')
 plot.dataset.at=i;line.hidden=out.hidden=false;line.style.left=x+'%';line.style.setProperty('--y',y+'%')
 out.innerHTML='<b>'+whole(v)+'</b> '+trackWhen(t);out.className=x>50?'left':'';out.style.left=x+'%'
}
const trackHide=plot=>{for(const el of plot.querySelectorAll('s,output'))el.hidden=true}
function initTrack(){
 const box=$('profile'),plotOf=e=>e.target.closest?.('[data-track]')
 box.addEventListener('click',e=>{const b=e.target.closest('[data-span]');if(b){trackSpan=b.dataset.span;$('trackCard').outerHTML=trackCard();$('trackCard').querySelector('[data-span="'+trackSpan+'"]').focus()}})
 box.addEventListener('pointermove',e=>{
  const plot=plotOf(e);if(!plot||!document.hasFocus())return
  const r=plot.querySelector('.field').getBoundingClientRect(),x=100*(e.clientX-r.left)/r.width,{at}=trackDrawn[plot.dataset.track]
  trackPoint(plot,at.reduce((best,p,i)=>Math.abs(p[0]-x)<Math.abs(at[best][0]-x)?i:best,0))
 })
 box.addEventListener('pointerout',e=>{const plot=plotOf(e);if(plot&&!plot.contains(e.relatedTarget))trackHide(plot)})
 addEventListener('blur',()=>box.querySelectorAll('[data-track]').forEach(trackHide))
 box.addEventListener('focusin',e=>{const plot=plotOf(e);if(plot&&e.target!==focusBefore)trackPoint(plot,trackDrawn[plot.dataset.track].points.length-1)})
 box.addEventListener('focusout',e=>{const plot=plotOf(e);if(plot)trackHide(plot)})
 box.addEventListener('keydown',e=>{const plot=plotOf(e),by={ArrowLeft:-1,ArrowRight:1}[e.key];if(!plot||!by)return;e.preventDefault();trackPoint(plot,Math.max(0,Math.min(trackDrawn[plot.dataset.track].points.length-1,+plot.dataset.at+by)))})
}
