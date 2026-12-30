// Pet eggs, the Millennium Mine countdown, and the alerts for everything that runs on a clock.
// Kept under its own name in the browser, so saved builds never carry old timers.
const timerKey='boundCoreTimers',soonFrom=30*6e4,eggPets=WIKI.pets.filter(p=>p.egg).sort((a,b)=>a.name.localeCompare(b.name)),petById=id=>WIKI.pets.find(p=>p.id===id)
const millennium=WIKI.mines.find(m=>m.id==='millennium_mine'),millenniumOpen=90*6e4
// eggs: what is hatching. opens: the Millennium start you entered. off: alerts you closed. told: alerts that already made a sound.
const blankTimers={eggs:[],opens:0,off:[],told:[],mines:true,sound:true}
let timers={...blankTimers}
// Read again before every change, so two open tabs do not undo each other.
function readTimers(){try{timers=mended(blankTimers,localStorage[timerKey])}catch{}return timers}
function changeTimers(change){
 readTimers();change(timers);timers.off=timers.off.slice(-80);timers.told=timers.told.slice(-80)
 try{localStorage[timerKey]=JSON.stringify(timers)}catch{if(!saveWarned){saveWarned=true;say('Local saving unavailable. Keep this tab open.')}}
}
// Reads 35h 20m, 1d 11h, 35:20, 1:11:20:05 and 36 (hours). Gives milliseconds, or null.
function readTime(text){
 const t=String(text).trim().toLowerCase().replace(',','.');if(!t)return null
 if(/^\d+(\.\d+)?$/.test(t))return Math.round(t*36e5)
 if(/^\d+(:\d{1,2}){1,3}$/.test(t)){const p=t.split(':').map(Number),size=p.length===2?[36e5,6e4]:p.length===3?[36e5,6e4,1e3]:[864e5,36e5,6e4,1e3];return p.reduce((s,v,i)=>s+v*size[i],0)}
 const part=/(\d+(?:\.\d+)?)\s*(d|h|m|s)[a-z]*/g,size={d:864e5,h:36e5,m:6e4,s:1e3}
 if(t.replace(part,'').replace(/and|[\s.]/g,''))return null
 return Math.round([...t.matchAll(part)].reduce((s,m)=>s+m[1]*size[m[2]],0))
}
const longTime=ms=>{const m=Math.max(0,Math.ceil(ms/6e4)),h=Math.floor(m/60);return h>72?Math.floor(h/24)+' d '+h%24+' h':h?h+' h '+m%60+' min':m+' min'}
const typedTime=ms=>{const m=Math.max(0,Math.ceil(ms/6e4));return Math.floor(m/60)+'h '+m%60+'m'}
const dayClock=t=>{const days=Math.round((new Date(t).setHours(0,0,0,0)-new Date().setHours(0,0,0,0))/864e5);return (days===0?'today':days===1?'tomorrow':days===-1?'yesterday':new Date(t).toLocaleDateString('en-GB',{weekday:'long'}))+' at '+clockText(t)}
// The wiki only says Saturday or Sunday, starting between 12:00 and 15:00 in New York.
const newYork=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'numeric',hourCycle:'h23'})
const inNewYork=t=>{const p=Object.fromEntries(newYork.formatToParts(t).map(x=>[x.type,x.value]));return {day:p.weekday,hour:+p.hour}}
function nextWeekend(now=Date.now()){
 // Saturday noon in New York, of this weekend until its last possible closing time.
 for(let t=Math.floor(now/36e5)*36e5-27*36e5;;t+=36e5){const n=inNewYork(t);if(n.day==='Sat'&&n.hour===12)return t}
}
function millenniumTime(now=Date.now()){
 const at=timers.opens,from=nextWeekend(now)
 if(at&&now<at)return {at,left:at-now}
 if(at&&now<at+millenniumOpen)return {at,open:true,left:at+millenniumOpen-now}
 return {from,done:at>=from}
}
const likelyOpening=t=>{const n=inNewYork(t);return ['Sat','Sun'].includes(n.day)&&n.hour>=11&&n.hour<=15}
// Everything worth an alert right now. The name holds the time, so each one is only announced once.
function dueAlerts(now=Date.now()){
 const list=[],mine=(m,at,open,left,close)=>{
  if(open&&left>5*6e4)list.push({key:m.id+'/open/'+at,art:'mines/'+m.id,title:m.name+' is open',text:'Closes at '+clockText(close)+', in '+longTime(left)+'.',link:'#wiki/mines/'+m.id})
  else if(!open&&left<=soonFrom)list.push({key:m.id+'/soon/'+at,art:'mines/'+m.id,title:m.name+' opens in '+longTime(left),text:'At '+clockText(at)+' your time.',link:'#wiki/mines/'+m.id})
 }
 for(const e of timers.eggs)if(e.ends<=now)list.push({key:'egg/'+e.id+'/'+e.ends,egg:e.id,art:'pets/'+e.pet,title:'Your '+petById(e.pet).name+' has hatched',text:'Claim it in Jasper’s pet menu.'})
 if(timers.mines){
  for(const m of openElders()){const t=elderTime(m,now),at=t.open?t.next-m.schedule.open*6e4:t.next;mine(m,at,t.open,t.left,t.next)}
  const t=millenniumTime(now);if(t.at)mine(millennium,t.at,t.open,t.left,t.at+millenniumOpen)
 }
 return list
}
let speaker=null
// Browsers stay silent until you have clicked or typed on the page once.
const wakeSpeaker=()=>{try{speaker??=new AudioContext();if(speaker.state!=='running')speaker.resume()}catch{}}
function chime(){
 if(speaker?.state!=='running')return false
 ;[[660,0],[880,.16],[1320,.32]].forEach(([tone,wait])=>{const o=speaker.createOscillator(),g=speaker.createGain(),t=speaker.currentTime+wait;o.type='triangle';o.frequency.value=tone;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.22,t+.02);g.gain.exponentialRampToValueAtTime(.001,t+.5);o.connect(g).connect(speaker.destination);o.start(t);o.stop(t+.55)})
 return true
}
// The example reminder from Try it.
let trial=null
let toastsShown=''
function checkAlerts(){
 const due=dueAlerts(),fresh=due.filter(a=>!timers.told.includes(a.key))
 if(fresh.length){
  // Another tab may have announced it a moment ago.
  readTimers();const mine=fresh.filter(a=>!timers.told.includes(a.key))
  if(mine.length){
   changeTimers(t=>t.told.push(...mine.map(a=>a.key)))
   if(timers.sound)chime()
  }
 }
 if(trial?.until<Date.now())trial=null
 const alerts=[...(trial?[trial]:[]),...due.filter(a=>!timers.off.includes(a.key))],open=[...alerts,...(note?[{key:noteKey(),note:true}]:[])],same=open.map(a=>a.key).join()
 if(same!==toastsShown){
  toastsShown=same
  $('toasts').innerHTML=open.map(a=>a.note?noteHtml():'<div class="toast" role="status">'+picture(a.art)+'<div><b>'+a.title+'</b><span>'+a.text+'</span>'+(a.egg?'<button class="link" data-claimed="'+a.egg+'">I claimed it</button>':'')+'</div><button class="quiet" data-hush="'+a.key+'" aria-label="Close alert">✕</button></div>').join('')
  // Shown again each time, so a new reminder also lies above an open window.
  if($('toasts').matches(':popover-open'))$('toasts').hidePopover();if(open.length)$('toasts').showPopover()
 }else alerts.forEach((a,i)=>{const el=$('toasts').children[i],b=el.querySelector('b'),s=el.querySelector('span');if(b.textContent!==a.title)b.textContent=a.title;if(s.textContent!==a.text)s.textContent=a.text})
 document.title=(alerts.length?'('+alerts.length+') '+alerts[0].title+' • ':'')+'BoundCore'+(alerts.length?'':' • MineBounds')
 // Countdowns on Home.
 document.querySelectorAll('[data-egg]').forEach(el=>{const e=timers.eggs.find(e=>e.id===el.dataset.egg);if(!e)return;const done=e.ends<=Date.now();if(done!==(el.dataset.claimed!=null))return drawTimers();const s=longTime(e.ends-Date.now());if(!done&&el.textContent!==s)el.textContent=s})
 const m=document.querySelector('[data-millennium]');if(m&&m.dataset.millennium!==millenniumKey())drawTimers();else if(m&&m.textContent!==millenniumShort())m.textContent=millenniumShort()
}
const millenniumKey=()=>{const t=millenniumTime();return t.at?(t.open?'open':'soon')+t.at:t.done?'done':'unknown'}
const millenniumShort=()=>{const t=millenniumTime();return t.at?(t.open?'Open · ':'')+longTime(t.left):t.done?'Next weekend':'Set time'}
// One line each in the right column of Home. A click opens the window to change the time.
function millenniumRow(){
 const t=millenniumTime(),from=t.done?nextWeekend(t.from+48*36e5):t.from
 return sideRow('button','data-millset data-tiphead="Millennium Mine" data-tip="'+(t.at?(t.open?'Open until '+clockText(t.at+millenniumOpen):'Opens '+dayClock(t.at))+' your time.':'Opens on Saturday or Sunday between '+clockText(from)+' and '+clockText(from+3*36e5)+' your time. The start changes every week, so type in the countdown from the sign in Wardenfall. It stays open for 90 minutes and needs no prestige.')+'"',picture('mines/millennium_mine'),millennium.name,'<b data-millennium="'+millenniumKey()+'"'+(t.open||!t.at&&!t.done?' class="gain"':'')+'>'+millenniumShort()+'</b>')
}
function hatchHome(){
 const eggs=[...timers.eggs].sort((a,b)=>a.ends-b.ends),now=Date.now()
 return sideBox('homeEggs','data-eggadd','Hatching','',eggs.map(e=>{
  const p=petById(e.pet),done=e.ends<=now
  return done?sideRow('div','',picture('pets/'+p.id),p.name+' hatched','<button class="link" data-egg="'+e.id+'" data-claimed="'+e.id+'" data-tiphead="Hatched" data-tip="Claim it in Jasper’s pet menu, then press this.">Claimed</button>')
  :sideRow('button','data-eggedit="'+e.id+'" data-tiphead="'+p.name+'" data-tip="Ready '+dayClock(e.ends)+' your time. Click to change it, or to take off 12 hours after an Incubator Accelerator."',picture('pets/'+p.id),p.name,'<b data-egg="'+e.id+'">'+longTime(e.ends-now)+'</b>')
 }).join('')+(eggs.length?'':'<p>No egg yet. Add one and you get an alert when it hatches.</p>'),'<button class="link" data-eggadd>+ Egg</button><button class="link" data-alerts>Alerts</button>')
}
function drawTimers(){if(current==='home')home()}
// ── Windows ──────────────────────────────────────────────────────
let editing=null
function eggWindow(id){
 const e=timers.eggs.find(e=>e.id===id),pick=e?.pet||'';editing={kind:'egg',id,pet:pick,typed:!!e}
 $('timerBox').innerHTML='<div class="line"><h2>'+(e?'Change this egg':'What are you hatching?')+'</h2><button class="quiet" data-close>Close</button></div><div class="eggPick" role="group" aria-label="Pet">'+eggPets.map(p=>'<button data-eggpet="'+p.id+'" aria-pressed="'+(p.id===pick)+'">'+picture('pets/'+p.id)+'<span>'+p.name+'</span></button>').join('')+'</div>'
 +'<label>Time left<input id="timeLeft" autocomplete="off" placeholder="35h 20m" value="'+(e?typedTime(e.ends-Date.now()):'')+'"></label><p id="timeSays" role="status"></p><div class="line"><button class="primary" id="timeSave">'+(e?'Save':'Start')+'</button>'+(e&&e.ends>Date.now()?'<button data-faster="'+id+'" data-tiphead="Accelerator" data-tip="Press this after you use an Incubator Accelerator. It skips 12 hours.">−12 h</button>':'')+(e?'<button class="quiet" data-eggdrop="'+id+'">Remove egg</button>':'')+'</div>'
 $('timerBox').showModal();timePreview()
}
function millenniumWindow(){
 const t=millenniumTime();editing={kind:'millennium'}
 $('timerBox').innerHTML='<div class="line"><h2>Millennium Mine</h2><button class="quiet" data-close>Close</button></div><p>The start changes every weekend. The sign in Wardenfall at 86, 122, 283 counts down to it. The game shows where the portal is above the statue in Wardenfall, and the mine stays open for 90 minutes.</p><label>Time left on the sign<input id="timeLeft" autocomplete="off" placeholder="2h 15m" value="'+(t.at&&!t.open?typedTime(t.left):'')+'"></label><p id="timeSays" role="status"></p><div class="line"><button class="primary" id="timeSave">Save</button>'+(t.at?'<button class="quiet" id="millDrop">Remove</button>':'')+'</div>'
 $('timerBox').showModal();$('timeLeft').focus();timePreview()
}
function timePreview(){
 const ms=readTime($('timeLeft').value),at=Date.now()+ms,says=$('timeSays'),egg=editing.kind==='egg',pet=egg&&petById(editing.pet);let text='',odd=false
 if(egg&&!pet)text='Pick your pet first.'
 else if(ms===null)text=$('timeLeft').value.trim()?'Write it like 35h 20m or 1d 11h.':''
 else if(egg){text=ms?'Hatches '+dayClock(at)+' your time.':'Ready now.';if(ms>pet.hatchHours*36e5+6e4){odd=true;text+=' That is longer than the '+pet.hatchHours+' hours this egg takes, so check the number.'}}
 else{text='Opens '+dayClock(at)+' your time.';if(!likelyOpening(at)){odd=true;text+=' It normally opens on Saturday or Sunday between '+clockText(nextWeekend())+' and '+clockText(nextWeekend()+3*36e5)+', so check the number.'}}
 says.textContent=text;says.className=odd?'warn':'';$('timeSave').disabled=ms===null||egg&&!pet
}
function saveTime(){
 const ms=readTime($('timeLeft').value);if(ms===null||$('timeSave').disabled)return
 const ends=Date.now()+ms,{kind,id,pet}=editing
 changeTimers(t=>{
  if(kind==='millennium')t.opens=ends
  else{const e=t.eggs.find(e=>e.id===id);if(e)Object.assign(e,{pet,ends});else t.eggs.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),pet,ends})}
 })
 $('timerBox').close();drawTimers();checkAlerts()
}
function alertWindow(){
 $('timerBox').innerHTML='<div class="line"><h2>Alerts</h2><button class="primary" data-close>Done</button></div><p>A small reminder shows up on every page when an egg has hatched, when a mine opens in 30 minutes or less, and when it is open. It stays until you close it.</p>'
 +'<label class="check"><input id="alertMines" type="checkbox"'+(timers.mines?' checked':'')+'><span>Elder Mines you have unlocked, and the Millennium Mine</span></label><label class="check"><input id="alertSound" type="checkbox"'+(timers.sound?' checked':'')+'><span>Play a sound</span></label>'
 +'<p>The sound works once you have clicked anywhere in BoundCore.</p><button id="alertTry">Try it</button>'
 if(!$('timerBox').open)$('timerBox').showModal()
}
function initAlerts(){
 readTimers()
 for(const kind of ['pointerdown','keydown'])document.addEventListener(kind,wakeSpeaker,true)
 $('timerBox').addEventListener('input',e=>{if(e.target.id==='timeLeft'){editing.typed=true;timePreview()}})
 $('timerBox').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='timeLeft')saveTime()})
 $('timerBox').addEventListener('change',e=>{if(e.target.id==='alertMines')changeTimers(t=>t.mines=e.target.checked);if(e.target.id==='alertSound')changeTimers(t=>t.sound=e.target.checked);checkAlerts()})
 document.addEventListener('click',e=>{
  const b=e.target.closest('button'),d=b?.dataset;if(!d)return
  if(d.eggadd!=null)eggWindow()
  else if(d.eggedit)eggWindow(d.eggedit)
  else if(d.millset!=null)millenniumWindow()
  else if(d.alerts!=null)alertWindow()
  else if(d.eggpet){
   editing.pet=d.eggpet;$('timerBox').querySelectorAll('[data-eggpet]').forEach(x=>x.setAttribute('aria-pressed',x===b))
   // A new egg starts at its full time until you type something else.
   if(!editing.typed)$('timeLeft').value=petById(d.eggpet).hatchHours+'h'
   timePreview();$('timeLeft').focus();$('timeLeft').select()
  }
  else if(d.faster){$('timerBox').close();changeTimers(t=>{const e=t.eggs.find(e=>e.id===d.faster);if(e)e.ends-=12*36e5});drawTimers();checkAlerts();say('Took 12 hours off.',()=>{changeTimers(t=>{const e=t.eggs.find(e=>e.id===d.faster);if(e)e.ends+=12*36e5});drawTimers();checkAlerts()})}
  else if(d.claimed||d.eggdrop){
   const id=d.claimed||d.eggdrop,gone=timers.eggs.find(e=>e.id===id);if(!gone)return
   changeTimers(t=>t.eggs=t.eggs.filter(e=>e.id!==id));if($('timerBox').open)$('timerBox').close()
   drawTimers();checkAlerts();say(petById(gone.pet).name+' removed.',()=>{changeTimers(t=>t.eggs.push(gone));drawTimers();checkAlerts()})
  }
  else if(d.hush?.startsWith('try/')){trial=null;checkAlerts()}
  else if(d.hush?.startsWith('dump/')){note=null;checkAlerts()}
  else if(d.hush){changeTimers(t=>t.off.push(d.hush));checkAlerts()}
  else if(b.id==='timeSave')saveTime()
  else if(b.id==='millDrop'){changeTimers(t=>t.opens=0);$('timerBox').close();drawTimers();checkAlerts()}
  else if(b.id==='alertTry'){
   // Closed first, because nothing outside an open window can be clicked.
   $('timerBox').close();if(timers.sound)chime()
   trial={key:'try/'+Date.now(),until:Date.now()+15e3,art:'mines/lakeside_grotto',title:'This is a reminder',text:'A real one stays until you close it.'};checkAlerts()
  }
 })
 addEventListener('storage',e=>{if(e.key===timerKey){readTimers();drawTimers();checkAlerts()}})
 checkAlerts();setInterval(checkAlerts,1000)
}
