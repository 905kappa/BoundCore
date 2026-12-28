// Carries saved data from the older version for the Zen browser into the app. Only offered when that version is on this PC (`desk.zen`). The Zen version opens with #move and copies it. The app picks it up from the clipboard.
const moveMark='BoundCore-data:',moveKeys=['picksmith','boundCoreStats','boundCoreTimers','boundCoreLog']
const moveText=()=>moveMark+JSON.stringify(Object.fromEntries(moveKeys.filter(k=>localStorage[k]).map(k=>[k,localStorage[k]])))
const moveCount=s=>{const o=JSON.parse(s||'{}');return Object.keys(o.lv||{}).length+' enchant levels, '+(o.history||[]).length+' price updates, '+(o.stats||[]).length+' XP screenshots and '+(o.saves||[]).length+' saved builds'}
// This file loads before the app does anything, so this is your data exactly as it was left.
const asFound=moveText()
function copyWindow(){
 const box=document.getElementById('info')
 box.innerHTML='<div class="line"><h2>Move to the app</h2><button class="quiet" data-close>Close</button></div><p>This copies '+moveCount(localStorage.picksmith)+'. Nothing here is removed, so this version keeps working.</p><button class="primary" id="copyMove">Copy my data</button><p id="copyDone" role="status"></p>'
 box.showModal()
 document.getElementById('copyMove').onclick=()=>{
  const t=document.createElement('textarea');t.value=moveText();box.append(t);t.select();const ok=document.execCommand('copy');t.remove()
  document.getElementById('copyDone').textContent=ok?'Copied. Go back to the BoundCore app now.':'Zen didn’t allow copying. Try the button again.'
 }
}
// In the app. Looks at the clipboard only while this window is open, and only takes text the Zen version made.
let moveTimer
function moveWindow(first=false){
 const box=document.getElementById('info')
 box.innerHTML='<div class="line"><h2>Bring data over from Zen</h2><button class="quiet" data-close>Close</button></div><p>Your levels, builds, prices and timers are still in the Zen version. To bring them here:</p><ol><li>Press the button below. BoundCore opens in Zen.</li><li>Press “Copy my data” there.</li><li>Come back here. The rest happens by itself.</li></ol><button class="primary" id="openZen">Open BoundCore in Zen</button><p id="moveSays" role="status"></p>'+(first?'':'<p class="hint">This replaces what you have in the app. A copy is kept first.</p>')
 box.showModal()
 document.getElementById('openZen').onclick=async()=>{if(!await desk.openZen())document.getElementById('moveSays').textContent='Zen couldn’t be opened. Open BoundCore in Zen yourself and add #move to the end of its address.'}
 clearInterval(moveTimer);moveTimer=setInterval(async()=>{
  if(!box.open||!document.getElementById('moveSays'))return clearInterval(moveTimer)
  const text=await desk.movedData();if(!text)return
  clearInterval(moveTimer)
  try{
   const got=JSON.parse(text.slice(moveMark.length));if(!JSON.parse(got.picksmith).lv)throw 0
   await desk.backup(moveText(),true)
   for(const k of moveKeys)if(typeof got[k]==='string')localStorage[k]=got[k]
   // The charts on your Profile only exist in the app, so they stay.
   if(state.track){const s=JSON.parse(localStorage.picksmith);s.track??=state.track;localStorage.picksmith=JSON.stringify(s)}
   // The last game file is read again, now on top of your real data.
   localStorage.removeItem('boundCoreGame')
   // Somebody with data needs no first start.
   localStorage.removeItem('boundCoreWelcome')
   localStorage.boundCoreMoved=moveCount(got.picksmith);location.reload()
  }catch{document.getElementById('moveSays').textContent='The copied data was incomplete. Press “Copy my data” in Zen again.'}
 },800)
}
function initMove(){
 document.body.classList.toggle('zen',!!window.desk?.zen)
 if(!window.desk){if(location.hash==='#move')copyWindow();return}
 desk.backup(asFound)
 if(localStorage.boundCoreMoved&&localStorage.boundCoreMoved!=='done'){say('Brought over '+localStorage.boundCoreMoved+'.');localStorage.boundCoreMoved='done'}
 else if(!localStorage.boundCoreMoved)localStorage.boundCoreMoved='done'
}
