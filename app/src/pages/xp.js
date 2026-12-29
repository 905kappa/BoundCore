// Reads the game's /xpinfo text from a screenshot, works out your prestige and rank from it, and keeps your stats.
// ── Reading ──────────────────────────────────────────────────────
// Every character as columns, two hex digits each, lowest bit on top. The size of the text comes from the T in "Total XP:".
const xpFont={T:'01017f0101',o:'3844444438',t:'043f44',a:'2054545478',l:'3f40',X:'710a040a71',P:'7f05050502',':':'44',M:'7f0204027f',e:'3854545458',R:'7f0505057a',n:'7c04040478',g:'98a4a4a47c',d:'384444487f',i:'7d',c:'3844444428',H:'7f0404047f',u:'3c4040407c',7:'0301710907',1:'40427f4040',',':'c0',8:'3649494936',6:'3c4a494930','.':'40',2:'6251494966',3:'2241494936',9:'064949291e',5:'2745454539',4:'181412117f',0:'3e5149453e'}
const xpSkills=['Melee','Ranged','Magic','Hunting']
function readXp({width:w,height:h,data:p}){
 const columns=c=>xpFont[c].match(/../g).map(v=>parseInt(v,16)),word=text=>[...text].flatMap(c=>c===' '?[0,0,0,0]:[...columns(c),0])
 const total=word('Total XP:'),labels=xpSkills.map(word),figures=[...'0123456789,.'].map(c=>[c,columns(c)])
 figures.push([',',[0xe0]],['.',[0x60]])
 for(const light of [150,185,125]){
  const lit=(x,y)=>{const i=4*(Math.floor(y)*w+Math.floor(x));return p[i]>light||p[i+1]>light||p[i+2]>light}
  // How many dots differ. Dots outside the picture don't count, so a tight crop still reads.
  const wrong=(shape,x,y,s,most)=>{
   let bad=0,seen=0
   for(let c=0;c<shape.length;c++){const at=x+(c+.5)*s;if(at<0||at>=w)continue
    for(let r=0;r<8;r++){const down=y+(r+.5)*s;if(down<0||down>=h)continue;seen++;if(lit(at,down)!==!!(shape[c]>>r&1)&&++bad>most)return 99}}
   return seen<shape.length*8*.6?99:bad
  }
  // Numbers to the right of a label. One with anything unreadable in it is dropped as a whole.
  const numbers=(x,y,s)=>{
   if(y+7*s>h+.5)return []
   const found=[],end=Math.min(w,x+260*s);let text='',bad=false,gap=9*s
   const blank=x=>{for(let r=0;r<8;r++){const down=y+(r+.5)*s;if(down<h&&lit(x,down))return false}return true}
   const close=()=>{if(text||bad)found.push(!bad&&/^(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(text)?+text.replaceAll(',',''):null);text='';bad=false}
   while(x<end){
    if(blank(x)){gap++;if(gap>2.5*s)close();x++;continue}
    gap=0;let hit
    for(const off of [0,.5,-.5]){hit=figures.find(([,f])=>x+off+f.length*s<=w+.5&&!wrong([...f,0],x+off,y,s,s%1?1:0));if(hit)break}
    if(hit){text+=hit[0];x=Math.round(x+hit[1].length*s)}else{bad=true;x++}
   }
   // A number that runs into the edge of the picture may be cut off.
   if(x>=w&&gap<2*s)bad=true
   close();return found
  }
  // The newest text is the lowest, so look from the bottom up.
  for(let y=h-8;y>=0;y--)for(let x=0,run=0;x<=w;x++){
   if(x<w&&lit(x,y)){run++;continue}
   const long=run,left=x-run;run=0
   if(long<5||long>60||y&&lit(left+long/2,y-1))continue
   // The run is five dots long. The whole label then gives the exact size, a whole number unless the picture was resized.
   const tries=[];for(let d=-1;d<=1;d+=.05){const s=+((long+d)/5).toFixed(3);if(s>=1)tries.push([wrong(total,left,y,s,s%1?14:4),s])}
   const bad=Math.min(99,...tries.map(t=>t[0])),fits=tries.filter(t=>t[0]===bad).map(t=>t[1]),s=fits.find(s=>s%1===0)||fits[fits.length>>1]
   if(bad===99)continue
   const main=numbers(left+total.length*s,y,s)[0]??null
   let next=null
   for(let d=8*s;d<=14*s&&next==null;d++)next=numbers(left+50*s,y+d,s).filter(v=>v!=null).at(-1)??null
   const skills={}
   for(let i=0;i<labels.length;i++)for(let down=Math.round(y+16*s);down<Math.min(h-6*s,y+150*s)&&!skills[xpSkills[i]];down++)for(let across=Math.floor(Math.max(-5*s,left-20*s));across<left+20*s;across++){
    if(wrong(labels[i],across,down,s,s%1?10:3)===99)continue
    const [level,have,need]=numbers(across+labels[i].length*s,down,s)
    if(level>0&&have!=null&&need>0&&have<=need)skills[xpSkills[i]]=[level,have,need]
    break
   }
   if(main!=null)return {total:main,left:next,skills}
   return {total:null}
  }
 }
 return null
}
// ── Placing ──────────────────────────────────────────────────────
// Your XP plus what is missing is the exact end of your rank, and no two ranks end within 4 XP of each other up to Prestige 30.
// From there on every prestige costs the same, so your saved one decides.
const rankEnds=Array.from({length:41},(_,p)=>{let sum=0;return rankXp(p).map(v=>sum+=v)})
function placeXp({total,left},saved,last){
 const spots=[],end=total+(left||0),whole=Math.abs(end-Math.round(end))<.03
 for(let p=0;p<=40;p++)rankEnds[p].forEach((v,i)=>{if(left!=null||i===rankEnds[p].length-1)spots.push({prestige:p,rank:String.fromCharCode(65+i),off:Math.abs(v-end),start:i?rankEnds[p][i-1]:0})})
 const hits=spots.filter(o=>o.off<=3&&o.start<=total+3),reset=last&&last.prestige===saved&&total<last.total,want=saved+(reset?1:0)
 if(whole&&hits.length){
  const mine=hits.find(o=>o.prestige===want)||(hits.length>1&&hits.find(o=>o.prestige>want))||hits[0]
  return {prestige:mine.prestige,rank:mine.rank,sure:hits.length===1||mine.prestige===want&&!reset}
 }
 const near=spots.filter(o=>o.start<=total&&Math.abs(o.prestige-want)<=1).sort((a,b)=>a.off-b.off)[0]
 return {prestige:near?.prestige??saved,rank:near?.rank??'A',sure:false}
}
// ── Your stats ───────────────────────────────────────────────────
const statLog=()=>state.stats||[]
const rankNumber=s=>s.prestige*100+s.rank.charCodeAt(0)
// The newest reading of each skill, because a cropped screenshot can miss some.
const skillNow=(name,log=statLog())=>log.findLast(s=>s.skills[name])?.skills[name]
// XP still missing in your prestige, from your last screenshot. Null once you have moved on from that rank.
function xpKnown(){
 const s=statLog().at(-1);if(!s||s.prestige!==+state.prestige||s.rank!==state.rank)return null
 return {left:Math.max(0,rankEnds[s.prestige].at(-1)-s.total),fresh:Date.now()-s.time<72e5,time:s.time}
}
const skillTone={Melee:'#ff6b6b',Ranged:'#7bd88f',Magic:'#8fb4ff',Hunting:'#d9a066'}
const whole=n=>fmt(Math.floor(n))
const upText=(now,old)=>!old||now[0]===old[0]&&now[1]===old[1]?'':now[0]>old[0]?'+'+(now[0]-old[0])+(now[0]-old[0]===1?' level':' levels'):now[0]===old[0]&&now[1]>old[1]?'+'+fmt(now[1]-old[1])+' XP':''
// brief leaves the XP inside a level to the hover card.
function statRows(log,brief){
 const s=log.at(-1),before=log.slice(0,-1),start=s.rank==='A'?0:rankEnds[s.prestige][s.rank.charCodeAt(0)-66],end=s.total+(s.left||0),part=s.left?Math.max(0,Math.min(1,(s.total-start)/(end-start))):1,old=before.at(-1)
 const bar=(name,value,part,tone,note,tip)=>'<div class="stat"'+(tip?' data-tiphead="'+name+'" data-tip="'+tip+'"':'')+' style="--tone:'+tone+'"><b>'+name+'</b><span>'+value+'</span><div class="meter"><i style="width:'+(100*part).toFixed(1)+'%"></i></div><small>'+note+'</small></div>'
 const top=s.rank.charCodeAt(0)-65===lastRank(s.prestige),gain=old&&old.prestige===s.prestige&&s.total>old.total?'+'+whole(s.total-old.total)+' XP':''
 const skills=()=>xpSkills.map(n=>{const v=skillNow(n,log);if(!v)return '';const xp=fmt(v[1])+' of '+fmt(v[2])+' XP';return bar(n,'Level '+v[0]+(brief?'':' · '+xp),v[1]/v[2],skillTone[n],upText(v,skillNow(n,before)),brief&&xp+' to level '+(v[0]+1)+'.')}).join('')
 // You ranked up since this reading, so its "XP to rank" is over.
 const on=log===state.stats&&rankNumber({prestige:+state.prestige,rank:state.rank})>rankNumber(s)
 if(on)return bar('Rank '+state.rank,noModHome()?'Update stats to see your XP':'Type /xpinfo to see your XP',0,'var(--xp)','')+skills()
 return bar('Rank '+s.rank,(s.left?fmt(Math.ceil(s.left))+' XP to '+(top?'a full bar':'rank '+String.fromCharCode(s.rank.charCodeAt(0)+1)):'XP bar full'),part,'var(--xp)',gain)
 +skills()
}
// Your last updates in a window, because Home has no room for a table.
function earlierWindow(){
 $('info').innerHTML='<div class="line"><h2>Earlier updates</h2><button class="quiet" data-close>Close</button></div><div class="tableScroll"><table><thead><tr><th>When</th><th>Rank</th><th>Total XP</th>'+xpSkills.map(n=>'<th>'+n+'</th>').join('')+'</tr></thead><tbody>'+statLog().slice(-13).reverse().map(o=>'<tr><td>'+stamp(o.time)+'</td><td>P'+o.prestige+' '+o.rank+'</td><td>'+whole(o.total)+'</td>'+xpSkills.map(n=>'<td>'+(o.skills[n]?.[0]??'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 $('info').showModal()
}
document.addEventListener('click',e=>{if(e.target.closest('[data-earlier]'))earlierWindow()})
// ── After a paste ────────────────────────────────────────────────
// A reading that adds up is saved at once, with Undo. Anything else waits for your OK.
const statKeep=['prestige','rank','mineLetter','build','pins','stats']
let statUndo=null
function takeXp(read,time){
 const box=$('statBox'),log=statLog(),last=log.at(-1),old={prestige:+state.prestige,rank:state.rank},spot=placeXp(read,old.prestige,last)
 const s={time,prestige:spot.prestige,rank:spot.rank,total:read.total,left:read.left,skills:read.skills},same=last&&last.total===s.total&&last.left===s.left&&xpSkills.every(n=>!s.skills[n]||s.skills[n]+''===last.skills[n]+'')
 const down=rankNumber(s)<rankNumber(old),ask=!spot.sure||down
 const missing=xpSkills.filter(n=>!s.skills[n])
 const store=()=>{
  statUndo=structuredClone(Object.fromEntries(statKeep.map(k=>[k,state[k]])))
  state.stats=[...(same?log.slice(0,-1):log),{...s,time:same?last.time:time}]
  move()
 }
 const move=()=>{state.prestige=String(s.prestige);state.rank=s.rank;fitBuild();shown()}
 const shown=()=>{sync();persist();setupBar();if(current==='market')marketView();else refresh()}
 const pick=()=>'<div class="fields"><label>Prestige<select id="statPrestige">'+options(Array.from({length:41},(_,i)=>i),s.prestige)+'</select></label><label>Rank<select id="statRank">'+options([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].slice(0,lastRank(s.prestige)+1),s.rank)+'</select></label></div>'
 const draw=saved=>{
  const was=statUndo||old,moved=+was.prestige!==s.prestige||was.rank!==s.rank
  box.innerHTML='<div class="line"><h2 id="statTitle">'+(saved?same?'Already up to date':'Stats updated':'Is this right?')+'</h2></div>'
  +'<p class="place2"><strong>Prestige '+s.prestige+', rank '+s.rank+'</strong>'+(moved?'<span>was P'+was.prestige+' '+was.rank+'</span>':'')+'</p>'
  +(saved?'':'<p class="warn">'+(down&&spot.sure?'That is lower than what you had saved.':'Your prestige and rank couldn’t be worked out for certain from these numbers.')+' Check them, then save.</p>'+pick())
  +'<p>'+fmt(s.total)+' total XP'+(s.left!=null?', '+fmt(s.left)+' to go':'')+'.</p>'
  +'<div class="stats">'+statRows([...(same?log.slice(0,-1):log),s])+'</div>'
  +(missing.length?'<p class="warn">'+listText(missing)+' couldn’t be read'+(log.some(o=>missing.some(n=>o.skills[n]))?', so the last known level stays':'')+'. Make sure the whole line is in the picture.</p>':'')
  +(saved?'<details><summary>Wrong prestige or rank?</summary>'+pick()+'</details>':'')
  +'<div class="line end">'+(saved?(same?'':'<button data-stat="undo">Undo</button>')+'<button class="primary" data-close>Done</button>':'<button data-close>Cancel</button><button class="primary" data-stat="save">Save</button>')+'</div>'
  box.onchange=e=>{
   if(!['statPrestige','statRank'].includes(e.target.id))return
   s.prestige=+$('statPrestige').value;s.rank=$('statRank').value;if(s.rank.charCodeAt(0)-65>lastRank(s.prestige))s.rank=String.fromCharCode(65+lastRank(s.prestige))
   if(saved){state.stats[state.stats.length-1]={...s,time:state.stats.at(-1).time};state.build=structuredClone(statUndo.build);state.pins=structuredClone(statUndo.pins);move()}
   draw(saved);const d=box.querySelector('details');if(saved&&d)d.open=true
  }
  box.onclick=e=>{
   const what=e.target.closest('[data-stat]')?.dataset.stat
   if(what==='save'){store();draw(true)}
   if(what==='undo'){Object.assign(state,statUndo);if(!statUndo.stats)delete state.stats;box.close();shown();say('Put back what you had before.')}
  }
 }
 statUndo=null;if(!ask)store()
 draw(!ask);if(!box.open)box.showModal()
 box.querySelector('.primary').focus()
}
