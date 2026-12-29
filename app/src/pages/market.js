const names='Amethyst Block|Andesite|Blackstone|Coal Block|Cobblestone|Copper Ore|Diamond Block|Diorite|Emerald Ore|Gilded Blackstone|Gold Ore|Iron Block|Lapis Block|Mossy Cobblestone|Netherite Block|Prismarine|Raw Copper Block|Raw Iron Block|Redstone Ore|Stone|Carnelian|Ancient Debris|Basalt|Calcite|Coal Ore|Copper Block|Deepslate|Diamond Ore|Emerald Block|End Stone|Gold Block|Granite|Iron Ore|Lapis Ore|Nether Quartz Ore|Netherrack|Quartz Block|Raw Gold Block|Redstone Block|Resin Block|Tuff|Cobalt'.split('|')
function scan({width:w,height:h,data:p}){
 const digits=['01110100011001110101110011000101110','00100011000010000100001000010011111','01110100010000100110010001000111111','01110100010000100110000011000101110','00011001010100110001111110000100001','11111100001111000001000011000101110','00110010001000011110100011000101110','11111100010000100010001000010000100','01110100011000101110100011000101110','01110100011000101111000010001001100']
 let result=[]
 for(let col=0;col<2;col++){
 let marks=[]
 for(let y=0;y<h;y++){
 let first=w,count=0
 for(let x=Math.floor(w*(col?.82:.31));x<w*(col?1:.49);x++){
 let i=4*(y*w+x)
 if(p[i]>180&&p[i+1]<135&&p[i+2]>175){first=Math.min(first,x);count++}
 }
 if(count>=2){let a=marks.at(-1);if(!a||y-a.end>Math.max(3,h/145))marks.push({x:first,y,end:y});else{a.end=y;a.x=Math.min(first,a.x)}}
 }
 if(marks.length!==21)throw Error('This doesn’t look like the full price board. It needs 21 gem icons in each of the two columns. Crop closely around both columns, or type the prices on the Market page. For your stats, screenshot the whole /xpinfo text at its original size. For your procs, screenshot the whole Enchant Procs list.')
 let s=(marks[20].y-marks[0].y)/720
 for(let m of marks){
 let value=''
 for(let j=0;j<4;j++){
 let bits=''
 for(let b=0;b<7;b++)for(let a=0;a<5;a++){
 let x=m.x+Math.floor((13.7+12*j+2*a)*s),y=m.y+Math.floor((-3.3+2*b)*s),i=(y*w+x)*4
 bits+=+(Math.max(p[i],p[i+1],p[i+2])>120)
 }
 if(bits.split('1').length<5)break
 let scores=digits.map(d=>[...bits].reduce((n,v,i)=>n+(v!==d[i]),0)),best=Math.min(...scores)
 if(best>2||scores.filter(v=>v===best).length>1){value='';break}
 value+=scores.indexOf(best)
 }
 result.push(+value||'')
 }
 }
 return result
}

const blockPicture=n=>picture('blocks/'+n.toLowerCase().replaceAll(' ','_'))
const stamp=t=>new Date(t).toLocaleString()
function series(i){return state.history.filter(o=>o.values[i]>0).map(o=>[o.time,o.values[i]])}
const bandOf=i=>priceBands[names[i].toLowerCase().replaceAll(' ','_')]||null
let pending=0,selected=0
function plot(rows,i,large=false){
 if(!rows.length)return large?'<p>No prices saved for this block yet. Update market from a screenshot to start its chart.</p>':''
 const band=bandOf(i),seen=rows.map(r=>r[1]),lo=Math.min(...seen,...(band||[])),hi=Math.max(...seen,...(band||[]))
 const w=large?900:128,h=large?210:26,pad=large?15:5,start=rows[0][0],end=rows.at(-1)[0],color=rows.at(-1)[1]<rows[0][1]?'#f29a80':'#5fdccb'
 const across=t=>pad+(w-pad*2-(large&&band?90:0))*(end===start?.5:(t-start)/(end-start)),down=v=>pad+(h-pad*2)*(hi===lo?.5:(hi-v)/(hi-lo))
 const lines=!large?'':(band?[[band[1],'Highest'],[(band[0]+band[1])/2,'Middle'],[band[0],'Lowest']]:[]).map(([v,name])=>'<path stroke="#2a3033" d="M0 '+down(v)+'h'+w+'"/><text x="'+w+'" y="'+(down(v)+(name==='Highest'?14:-5))+'">'+name+' '+v+'</text>').join('')
 return '<svg class="chart" viewBox="0 0 '+w+' '+h+'" style="color:'+color+'">'+lines+'<polyline fill="none" stroke="currentColor" stroke-width="2" points="'+rows.map(([t,v])=>across(t)+','+down(v)).join(' ')+'"/>'+rows.map(([t,v])=>'<circle cx="'+across(t)+'" cy="'+down(v)+'" r="'+(large?5:2.7)+'" fill="currentColor"><title>'+stamp(t)+' · '+v+' gems</title></circle>').join('')+'</svg>'
}
function focusChart(i){
 selected=+i;let rows=series(i)
 $('history').innerHTML='<div class="line head"><h2>'+blockPicture(names[i])+'Price history</h2><select aria-label="Chart block" id="pick">'+options(names,names[i])+'</select><button id="export">Export CSV</button></div><p>'+rows.length+' saved prices · Gems per block'+(rows.length?' · Low '+Math.min(...rows.map(r=>r[1]))+' · High '+Math.max(...rows.map(r=>r[1])):'')+'</p>'+(rows.length?'<div class="historyBody"><div>':'')+plot(rows,selected,true)+(rows.length?'<div class="axis"><span>'+stamp(rows[0][0])+'</span><span>'+stamp(rows.at(-1)[0])+'</span></div></div>':'')+(rows.length?'<div class="observations">':'')+rows.reverse().map(([t,v])=>'<div class="entry"><span>'+stamp(t)+'</span><b>'+v+'</b></div>').join('')+(rows.length?'</div></div>':'')
 $('pick').onchange=e=>focusChart(e.target.selectedIndex)
 $('export').disabled=!state.history.length
 $('export').onclick=()=>{let csv=['Timestamp UTC,'+names.join(','),...state.history.map(o=>[new Date(o.time).toISOString(),...o.values].join(','))].join('\r\n'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='MineBounds-prices.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
}
function historyView(){
 focusChart(selected)
 names.forEach((n,i)=>{
 let rows=series(i),last=rows.at(-1),change=last&&rows.length>1?last[1]-rows.at(-2)[1]:null
 $('trend'+i).innerHTML=plot(rows,i)
 $('last'+i).textContent=last?last[1]+(change===null?'':' ('+(change>0?'+':'')+change+')'):''
 $('last'+i).title=last?stamp(last[0]):''
 })
}
// ── What the prices say ──
const lasting=m=>m<90?'about '+Math.max(5,Math.round(m/5)*5)+' minutes':m<2160?'about '+Math.round(m/60)+' hours':'about '+Math.round(m/1440)+' days'
const slotNames=['midnight and 4 am','4 am and 8 am','8 am and noon','noon and 4 pm','4 pm and 8 pm','8 pm and midnight']
const listed=a=>a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0]
let trendKey='',trends=null
function readTrends(){
 const key=state.history.length+'/'+state.history.at(-1)?.time
 if(key!==trendKey){trends=marketTrends(state.history,names.map((_,i)=>bandOf(i)));trendKey=key}
 return trends
}
// Blocks from every mine your rank and prestige open.
const reachable=()=>new Set(WIKI.mines.filter(m=>m.letter?m.letter<=state.rank:(m.prestige??0)<=+state.prestige).flatMap(m=>m.blocks.map(b=>b[0])))
// A row from the game file has part:true and only holds the blocks of one mine. A board is a full update from a screenshot or typed by hand.
const lastBoard=()=>state.history.findLast(o=>!o.part)||state.history.at(-1)
// Rule: a price is out of date after one hour. A dump only refreshes the blocks of one mine, so the market itself stays out of date until a full update.
const priceLife=36e5,priceOld=(time,now=Date.now())=>now-time>priceLife
const marketOld=()=>{const full=state.history.findLast(o=>!o.part);return !!state.history.length&&(!full||priceOld(full.time))}
const freshPart=()=>{const o=state.history.at(-1);return o?.part&&o!==lastBoard()?o:null}
// Today's price of every block you can mine, against its usual price. Old means the prices have moved since.
const usualPrice=t=>i=>{const [lo,hi]=bandOf(i),u=t.usual.find(o=>o.id===i);return u?lo+(.5+u.avg)*(hi-lo):(lo+hi)/2}
function priceRows(t){
 const board=lastBoard(),mine=reachable(),usualOf=usualPrice(t)
 const all=t.used.filter(i=>mine.has(names[i].toLowerCase().replaceAll(' ','_'))).map(i=>({i,row:state.history.findLast(o=>o.values[i]>0)})).filter(r=>r.row&&(board.time-r.row.time<36e5||!priceOld(r.row.time))).map(({i,row})=>({i,time:row.time,old:priceOld(row.time),v:row.values[i],band:bandOf(i),off:100*(row.values[i]/usualOf(i)-1)}))
 // With some fresh prices, such as your mine's after a dump, only those say what to sell.
 const fresh=all.filter(r=>!r.old),rows=fresh.length?fresh:all
 return {rows,old:!fresh.length,some:!!fresh.length&&fresh.length<all.length,time:fresh.length?Math.max(...fresh.map(r=>r.time)):board.time}
}
function nowCard(t){
 const last=lastBoard()
 if(!last)return '<div class="card empty"><h2>No prices saved yet</h2><p>Save one screenshot and this shows which blocks are worth selling now. After more of them, it looks for patterns.</p>'+shotButton('market')+'</div>'
 const {rows,old,some,time}=priceRows(t)
 const line=r=>'<button data-chart="'+r.i+'"><span class="block">'+blockPicture(names[r.i])+names[r.i]+'</span><span class="reach"><small>'+r.band[0]+'</small><i><u style="left:'+Math.max(0,Math.min(100,100*(r.v-r.band[0])/(r.band[1]-r.band[0])))+'%"></u></i><small>'+r.band[1]+'</small></span><b>'+r.v+'</b><em class="'+(r.off>0?'gain':'loss')+'">'+(r.off>0?'+':'−')+Math.abs(r.off).toFixed(0)+'%</em></button>'
 const list=(title,text,a)=>'<div><h3>'+title+'</h3><p class="note">'+text+'</p>'+(a.length?a.slice(0,5).map(line).join(''):'<p class="none">None right now.</p>')+'</div>'
 const high=rows.filter(r=>r.off>=3).sort((a,b)=>b.off-a.off),low=rows.filter(r=>r.off<=-3).sort((a,b)=>a.off-b.off)
 return '<div class="card" id="nowPrices"><div class="line head"><h2>Sell or keep</h2><span class="'+(old||some?'warn':'dim')+'">'+(old?''+(last.start?'Starting prices from '+startDay(last)+', not today’s. ':'Out of date, from '+ago(last.time)+'. ')+'Update the market before you sell.':some?'Only your mine’s blocks, from '+ago(time)+'. The rest is out of date.':'Prices from '+ago(time))+'</span></div><div class="two">'
 +list(old?'Paid more than usual':'Sell these',old?last.start?'On that day.':'At your last update.':'They pay more than usual.',high)
 +list(old?'Paid less than usual':'Keep these if you can',old?last.start?'On that day.':'At your last update.':'They pay less than usual. '+(t.memory?.sure?'Give them '+lasting(t.memory.typical*2.5)+' to recover.':'Take them out of your Backpack before you sell.'),low)
 +'</div><p class="hint">The percentage compares with each block’s usual price. Only blocks you can mine whose price moves by at least 6 gems are listed.</p></div>'
}
function patternCard(t){
 const found=[],wait=[],m=t.memory,name=i=>names[i]
 const add=(title,text,use,proof)=>found.push('<div class="pattern"><h3>'+title+'</h3><p>'+text+'</p><p class="use"><b>Use it</b> '+use+'</p><p class="note">'+proof+'</p></div>')
 const collect=(title,have,need,todo,none)=>wait.push('<div class="collect"><b>'+title+'</b><span>'+(have>=need?none:todo)+'</span><div class="meter"><i style="width:'+Math.min(100,100*have/need)+'%"></i></div><small>'+(have>=need?'Keeps checking':have+' of '+need)+'</small></div>')
 if(m?.sure){
  const quick=Math.min(...Object.values(m.half)),slow=Math.max(...Object.values(m.half)),spread=slow>quick*2
  add('A good price lasts '+lasting(m.typical),'After '+lasting(m.typical)+', a price is on average halfway back to usual. Low prices recover at the same speed.'+(spread?' Blocks with small prices are faster ('+lasting(quick)+'), the most expensive ones slower ('+lasting(slow)+').':''),'Sell high blocks before that. Come back for low ones after '+lasting(m.typical*2.5)+'.','Measured from '+t.readings+' price updates. The real time is likely between '+lasting(m.typical/m.factor).replace('about ','')+' and '+lasting(m.typical*m.factor).replace('about ','')+'.')
 }else if(m)wait.push('<div class="collect"><b>How long prices last</b><span>High prices do stay high for a while. How long is not clear yet, so keep updating.</span><div class="meter"><i style="width:90%"></i></div><small>Almost there</small></div>')
 else collect('How long prices last',t.readings,13,'Save a few updates on the same day, some minutes and some hours apart.','Prices minutes or hours apart look unrelated so far, so only trust fresh ones.')
 const everything=t.hours.filter(h=>h.id<0),single=t.hours.filter(h=>h.id>=0).slice(0,3)
 for(const h of everything)add('Prices are '+(h.avg>0?'higher':'lower')+' between '+slotNames[h.slot],'Expensive blocks pay about '+Math.max(1,Math.round(100*Math.abs(h.avg)*t.used.reduce((s,i)=>{const [lo,hi]=bandOf(i);return s+2*(hi-lo)/(hi+lo)},0)/t.used.length))+'% '+(h.avg>0?'more':'less')+' than their average then.',h.avg>0?'Save your blocks and sell then.':'Sell at another time of day if you can.','Seen on '+h.days*t.clusterDays+' days, in your computer’s time.')
 for(const h of everything.length?[]:single){const [lo,hi]=bandOf(h.id);add(name(h.id)+' is '+(h.avg>0?'higher':'lower')+' between '+slotNames[h.slot],'It pays about '+Math.round(Math.abs(h.avg)*(hi-lo))+' gems '+(h.avg>0?'more':'less')+' than its average at that time of day.',h.avg>0?'Sell it then.':'Sell it at another time of day.','Seen on '+h.days*t.clusterDays+' days, in your computer’s time.')}
 if(!t.hours.length){const s=[...t.slotDays].sort((a,b)=>b-a);collect('Best time of day',Math.min(10,s[0])+Math.min(10,s[1]),20,'Needs 10 days at one time of day and 10 at another, such as afternoon and evening.','No hour pays better than another so far.')}
 if(t.usual.length){const say=u=>{const [lo,hi]=bandOf(u.id);return name(u.id)+' (about '+Math.round(lo+(.5+u.avg)*(hi-lo))+')'},up=t.usual.filter(u=>u.avg>0).slice(0,4),down=t.usual.filter(u=>u.avg<0).slice(0,4)
  add('Some blocks have their own usual price',(up.length?listed(up.map(say))+' usually '+(up.length>1?'pay':'pays')+' more than the middle of the range. ':'')+(down.length?listed(down.map(say))+' usually '+(down.length>1?'pay':'pays')+' less.':''),'“Sell or keep” above already compares with these prices.','Seen over '+Math.max(...t.usual.map(u=>u.days))*t.clusterDays+' days.')}
 else if(!everything.length)collect('Blocks that usually pay more or less',t.days,11*t.clusterDays,'Needs prices from different days.','No block stands out so far. Small differences can take a month or more to show.')
 if(t.together)add('Expensive blocks rise and fall together','When one is high, the others tend to be high too.','If most of the list above is high, sell everything. If most is low, wait.','Seen over '+t.groups*t.clusterDays+' days.')
 else collect('Blocks that move together',t.days,9*t.clusterDays,'Needs prices from different days.','Every block goes its own way so far. One being high says nothing about the others.')
 return '<div class="card" id="patterns"><h2>Patterns</h2><p class="hint">'+(found.length?'Found in your saved prices.':'None proven yet. '+(state.history.every(o=>o.start||o.part)?'BoundCore came with '+many(t.readings,'price update')+' from '+startDay(state.history.find(o=>o.start)||state.history[0])+' to start from. ':''))+(found.length||state.history.every(o=>o.start||o.part)?'':'You have '+t.readings+' price update'+(t.readings===1?'':'s')+' from '+t.days+' day'+(t.days===1?'':'s')+'.')+' A pattern only shows up here once luck is very unlikely to explain it.</p>'
 +(found.length?'<div class="patterns">'+found.join('')+'</div>':'')+(wait.length?'<h3 class="gap">Still looking for</h3>'+wait.join(''):'')
 +(t.outside?'<p class="warn note">'+t.outside+' saved price'+(t.outside===1?' is':'s are')+' outside the wiki’s range and left out here. '+(t.outside>5?'The game may have changed its prices.':'It was probably misread.')+'</p>':'')+'</div>'
}
function marketView(){
 const t=readTrends()
 $('insight').innerHTML=nowCard(t)+(state.history.length?patternCard(t):'')
}
// Marks prices the wiki says cannot happen, which are usually misread digits.
function markOdd(){
 let odd=0
 names.forEach((_,i)=>{const el=$('price'+i),band=bandOf(i),bad=!!(el.value&&band&&(+el.value<band[0]||+el.value>band[1]));el.classList.toggle('odd',bad);el.title=bad?'The wiki’s range is '+band[0]+' to '+band[1]:'';odd+=bad})
 return odd
}
async function readShot(file){
 if(!file)return
 let time=Date.now()
 try{
 let img=await createImageBitmap(file),c=document.createElement('canvas');c.width=img.width;c.height=img.height
 let ctx=c.getContext('2d');ctx.drawImage(img,0,0);img.close()
 const pixels=ctx.getImageData(0,0,c.width,c.height),xp=readXp(pixels),procs=readProcs(pixels,procNames())
 if(xp){
 if(xp.total==null)throw Error('This is your XP Info, but the total XP can’t be read. Take the screenshot again with nothing behind or over the text, at its original size.')
 $('shot').close();return takeXp(xp,time)
 }
 if(procs){
 if(!procs.rows.length)throw Error('This is the Enchant Procs list, but no row in it can be read. Take the screenshot again at its original size.')
 $('shot').close();return takeProcs(procs,time)
 }
 let values=scan(pixels)
 $('shot').close();page('market');pending=time;values.forEach((v,i)=>$('price'+i).value=v)
 $('feedback').textContent='Read '+values.filter(Boolean).length+' of 42 prices. Check them below, then save. Empty boxes are skipped.'
 const odd=markOdd();if(odd)$('feedback').textContent+=' '+odd+(odd===1?' price is':' prices are')+' outside the possible range and marked.'
 $('market').classList.add('review');$('reviewBox').scrollIntoView({block:'start'})
 }catch(e){$('shotError').textContent=e.message+' Nothing was changed.';if(!$('shot').open)$('shot').showModal()}
}
function market(){
 $('prices').innerHTML=names.map((n,i)=>'<div class="quote"><button data-chart="'+i+'"><span class="block">'+blockPicture(n)+n+'</span><div id="trend'+i+'"></div><span id="last'+i+'"></span></button><input id="price'+i+'" type="number" min="1" step="1" placeholder="—" aria-label="'+n+' price"></div>').join('')
 $('prices').onclick=e=>{let b=e.target.closest('button');if(b){focusChart(b.dataset.chart);$('history').scrollIntoView({block:'center'})}}
 $('prices').oninput=markOdd
 $('insight').onclick=e=>{const b=e.target.closest('[data-chart]');if(b){focusChart(b.dataset.chart);$('history').scrollIntoView({block:'center'})}}
 const zone=$('dropZone'),image=f=>f?.type.startsWith('image/')
 zone.onclick=()=>$('file').click()
 zone.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('file').click()}}
 $('file').onchange=e=>{readShot(e.target.files[0]);e.target.value=''}
 document.addEventListener('paste',e=>{const f=[...e.clipboardData.files].find(image);if(f){e.preventDefault();readShot(f)}})
 document.addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('Files')){e.preventDefault();if($('shot').open)zone.classList.add('over')}})
 document.addEventListener('dragleave',()=>zone.classList.remove('over'))
 document.addEventListener('drop',e=>{zone.classList.remove('over');const f=[...e.dataTransfer.files].find(image);if(f){e.preventDefault();readShot(f)}else if(e.dataTransfer.files.length)e.preventDefault()})
 $('commit').onclick=()=>{
 let fields=names.map((_,i)=>$('price'+i)),values=fields.map(el=>+el.value||null)
 if(!values.some(Boolean)||fields.some(el=>!el.validity.valid)){$('feedback').textContent='Enter positive whole prices before saving.';return}
 let time=pending||Date.now()
 state.history.push({time,values})
 try{localStorage.picksmith=JSON.stringify(state);putAway(true)}catch{state.history.pop();$('feedback').textContent='Storage unavailable. Export your history before continuing.';return}
 pending=0;fields.forEach(el=>el.value='');markOdd()
 $('market').classList.remove('review')
 $('feedback').textContent='Saved '+values.filter(Boolean).length+' prices. Every build uses them for the next hour.';setupBar();checkPrices()
 historyView();marketView()
 }
 historyView()
}
