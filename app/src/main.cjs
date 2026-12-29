// The BoundCore window. It shows the pages in the pages folder and watches the file Exiles+ writes for /mbqol dump.
const {app,screen,BrowserWindow,protocol,net,ipcMain,shell,dialog,clipboard,nativeImage,ClipboardItem}=require('electron')
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{spawn}=require('child_process'),zlib=require('zlib'),{promisify}=require('util')
const pages=path.join(__dirname,'pages'),dumpName=/mbqol-samples.*\.txt$/i
protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true}}])
if(process.env.BOUNDCORE_DATA)app.setPath('userData',process.env.BOUNDCORE_DATA)
// `--new-player` shows BoundCore the way a new player sees it. It keeps its data in a folder of its own and starts empty every time.
const trial=process.argv.includes('--new-player'),trialEnd=' new player test',own=path.resolve(app.getPath('userData')),trialDir=own+trialEnd
if(trial)app.setPath('userData',trialDir)
const first=app.requestSingleInstanceLock()
if(!first)app.quit()
// Empties the folder of the test copy and nothing else. Only after the lock, so a test copy that is still open keeps its data.
function emptyTrial(){
 const mark=path.join(trialDir,'test-copy.txt'),dir=path.resolve(app.getPath('userData'))
 if(!trial||!first||dir!==trialDir||dir===own||!path.basename(dir).endsWith(trialEnd)||path.dirname(dir)!==path.dirname(own))return false
 fs.mkdirSync(dir,{recursive:true})
 if(!fs.lstatSync(dir).isDirectory()||fs.realpathSync(dir)===fs.realpathSync(path.dirname(own))||fs.existsSync(own)&&fs.realpathSync(dir)===fs.realpathSync(own))return false
 // A folder with data in it that this copy didn't make is left alone.
 if(!fs.existsSync(mark)&&fs.existsSync(path.join(dir,'backups')))return false
 for(const name of fs.readdirSync(dir))if(!/^(Singleton|lockfile$)/.test(name))fs.rmSync(path.join(dir,name),{recursive:true,force:true,maxRetries:3})
 fs.writeFileSync(mark,'BoundCore started with --new-player keeps its data here. The folder is emptied at every start.')
 return true
}
let emptied=false;if(trial&&first)try{emptied=emptyTrial()}catch(e){console.error(e)}
if(trial&&first&&!emptied){dialog.showErrorBox('BoundCore','The test copy could not start with an empty folder. Your own BoundCore was not touched.');app.exit(1)}
// Before 1.35 the test copy BoundCore Live had saved data of its own. Where it is found, its data is taken over once, because it is the newer one. BoundCore Live itself is only read, and what BoundCore had before stays next to it under another name.
const liveData=()=>process.env.BOUNDCORE_LIVE||path.join(app.getPath('appData'),'BoundCore Live')
function takeOver(){
 const from=path.join(liveData(),'Local Storage','leveldb'),mark=path.join(own,'taken-from-live.txt'),to=path.join(own,'Local Storage')
 if(fs.existsSync(mark)||!fs.existsSync(from))return true
 // This file is there and can't be opened while BoundCore Live runs.
 const lock=path.join(liveData(),'lockfile')
 if(fs.existsSync(lock))try{fs.closeSync(fs.openSync(lock,'r+'))}catch{return false}
 const part=to+' from Live',old=to+' before 1.35'
 fs.rmSync(part,{recursive:true,force:true});fs.mkdirSync(path.join(part,'leveldb'),{recursive:true})
 for(const name of fs.readdirSync(from))if(name!=='LOCK')fs.copyFileSync(path.join(from,name),path.join(part,'leveldb',name))
 if(fs.existsSync(to))fs.renameSync(to,fs.existsSync(old)?old+' '+Date.now():old)
 fs.renameSync(part,to)
 fs.writeFileSync(mark,'Taken from '+liveData()+' on '+new Date().toISOString()+'. BoundCore Live was only read.')
 return true
}
if(first&&!trial){
 let done=true;try{done=takeOver()}catch(e){console.error('Taking over the data of BoundCore Live:',e)}
 if(!done){dialog.showErrorBox('BoundCore','BoundCore Live is still open. Close it, then open BoundCore again, so your data can come along.');app.exit(0)}
}
let win=null
app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}})

const settingsFile=()=>path.join(app.getPath('userData'),'window.json')
let settings={}
const saveSettings=()=>{try{fs.writeFileSync(settingsFile(),JSON.stringify(settings))}catch{}}

// ── The game file ────────────────────────────────────────────────
// Looks in the folders of the usual launchers, on any PC. A game folder holds config, mods or options.txt, and folders full of worlds, packs or libraries are never opened, so a big collection costs no time.
const home=()=>process.env.BOUNDCORE_HOME||app.getPath('home')
const place=name=>{if(!process.env.BOUNDCORE_HOME)try{return app.getPath(name)}catch{};return path.join(home(),name==='appData'?path.join('AppData','Roaming'):'Documents')}
const skip=/^(saves|resourcepacks|shaderpacks|assets|libraries|cache|jre|java|runtime|\.git|jfr|logs|meta|icons|config|mods|versions)$/i
const list=async dir=>{try{return await fs.promises.readdir(dir,{withFileTypes:true})}catch{return []}}
const timeOf=async p=>{try{return (await fs.promises.stat(p)).mtimeMs}catch{return 0}}
const isFolder=e=>e.isDirectory()||e.isSymbolicLink()
function launchers(){
 const h=home(),r=place('appData'),d=place('documents'),l=process.env.BOUNDCORE_HOME?path.join(h,'AppData','Local'):process.env.LOCALAPPDATA||path.join(h,'AppData','Local')
 const drives=process.env.BOUNDCORE_HOME||process.platform!=='win32'?[]:[...'CDEFG'].map(x=>x+':\\')
 return [
  ['Lunar Client',2,path.join(h,'.lunarclient','profiles'),path.join(h,'.lunarclient','offline')],
  ['Minecraft Launcher',0,path.join(r,'.minecraft')],['Minecraft Launcher',1,path.join(r,'.minecraft','versions')],
  ['CurseForge',1,...[h,d,...drives].map(x=>path.join(x,'curseforge','minecraft','Instances')),path.join(d,'Curse','Minecraft','Instances')],
  ['Modrinth App',1,path.join(r,'ModrinthApp','profiles'),path.join(r,'com.modrinth.theseus','profiles')],
  ['Prism Launcher',2,path.join(r,'PrismLauncher','instances')],['PolyMC',2,path.join(r,'PolyMC','instances')],
  ['MultiMC',2,...[h,d,path.join(h,'Desktop'),path.join(h,'Downloads'),...drives].map(x=>path.join(x,'MultiMC','instances'))],
  ['ATLauncher',1,path.join(r,'ATLauncher','instances'),...[h,d,path.join(h,'Desktop')].map(x=>path.join(x,'ATLauncher','instances'))],
  ['GDLauncher',2,path.join(r,'gdlauncher_next','instances'),path.join(r,'gdlauncher_carbon','data','instances')],
  ['Feather',2,path.join(r,'.feather')],['FTB App',1,path.join(l,'.ftba','instances')]
 ].flatMap(([name,depth,...dirs])=>dirs.map(dir=>({name,depth,dir})))
}
// The game folders under one folder. It opens at most 3000 folders, so choosing a whole drive can't keep it busy.
async function games(dir,depth,out=[],left={n:3000}){
 if(left.n--<=0)return out
 const all=(await list(dir)).slice(0,2000)
 if(all.some(e=>e.name==='options.txt'||isFolder(e)&&/^(config|mods)$/i.test(e.name)))out.push(dir)
 if(depth>0)for(const e of all)if(isFolder(e)&&!skip.test(e.name)&&out.length<300)await games(path.join(dir,e.name),depth-1,out,left)
 return out
}
// ── Any drive ── CurseForge and others can keep their games on any drive, in a folder of any name. While the mod isn't in one of the usual places, BoundCore looks through the drives for it. Only names of folders and files are read, and links to other folders are not followed.
const boring=/^(\$.*|\..*|windows.*|program files.*|programdata|appdata|system volume information|recovery|perflogs|msocache|node_modules|steamapps|windowsapps|(my )?(music|pictures|videos))$/i
const likely=/curse|minecraft|modrinth|prism|polymc|multimc|atlauncher|gdlauncher|ftb|lunar|feather|launcher|instances|profiles|modpack|modding|^mc$|games?$/i
const sameDir=dir=>path.resolve(dir).toLowerCase()
function launcherOf(dir,names=[]){
 const near=dir.split(/[\\/]/).slice(-5).join('/')
 return names.includes('minecraftinstance.json')||/curse/i.test(near)?'CurseForge':/modrinth/i.test(near)?'Modrinth App':/prism/i.test(near)?'Prism Launcher':/multimc/i.test(near)?'MultiMC':/polymc/i.test(near)?'PolyMC':/atlauncher/i.test(near)?'ATLauncher':/gdlauncher/i.test(near)?'GDLauncher':/lunarclient/i.test(near)?'Lunar Client':'Minecraft'
}
// The game folders anywhere under one folder, folders that sound like Minecraft first. Other games have a folder mods too, so one counts only with something of Minecraft's next to it or a mod inside.
async function seek(root,most,seconds,skipDir){
 const out=[],first=[{dir:root,deep:0}],later=[],end=Date.now()+seconds*1e3
 for(let n=0;n<most&&(first.length||later.length)&&Date.now()<end&&out.length<100;n++){
  const {dir,deep}=first.shift()||later.shift(),all=(await list(dir)).slice(0,2000),names=all.map(e=>e.name),mods=all.find(e=>/^mods$/i.test(e.name)&&isFolder(e))
  if(names.includes('minecraftinstance.json')||mods&&(names.includes('options.txt')||(await list(path.join(dir,mods.name))).some(e=>/^(boundcore-link|fabric-api|exiles|mbqol).*\.jar$/i.test(e.name)))){out.push({launcher:launcherOf(dir,names),dir});continue}
  if(deep<7)for(const e of all){
   if(!e.isDirectory()||skip.test(e.name)||boring.test(e.name)&&e.name!=='.minecraft')continue
   const next=path.join(dir,e.name);if(skipDir?.has(sameDir(next)))continue
   (likely.test(e.name)||likely.test(path.basename(dir))?first:later).push({dir:next,deep:deep+1})
  }
 }
 return out
}
// One drive after the other, because a network drive that is switched off can take half a minute to say so. A drive that slow isn't asked again until the next start.
const drives=()=>process.env.BOUNDCORE_DRIVES?process.env.BOUNDCORE_DRIVES.split('|'):process.env.BOUNDCORE_HOME||process.platform!=='win32'?[]:[...'CDEFGHIJKLMNOPQRSTUVWXYZAB'].map(x=>x+':\\')
const slow=new Set();let there=[],seeking=null,soughtAt=0,sought=0
function remember(found){
 const old=Array.isArray(settings.found)?settings.found:[],seen=new Set(old.map(o=>sameDir(o.dir))),fresh=found.filter(o=>!seen.has(sameDir(o.dir)))
 if(fresh.length){settings.found=[...fresh,...old].slice(0,60);saveSettings();knownAt=0}
 return fresh.length
}
// A quick look at every drive, then a longer one. It is done again while you look at the page that waits for the mod, with pauses ten times as long as the search took.
function searchDrives(){
 if(seeking||Date.now()-soughtAt<Math.max(3e4,sought*10))return
 const began=Date.now()
 seeking=(async()=>{
  there=[];const skipDir=new Set(launchers().map(o=>sameDir(o.dir)))
  for(const d of drives()){
   if(slow.has(d))continue
   const t=Date.now();let ok=false;try{ok=(await fs.promises.stat(d)).isDirectory()}catch{}
   if(Date.now()-t>3e3)slow.add(d);else if(ok){there.push(d);remember(await seek(d,300,5,skipDir))}
  }
  for(const d of there){
   if((await scan()).some(o=>o.link))return
   remember(await seek(d,5000,60,skipDir))
  }
 })().catch(e=>console.error('Looking through the drives:',e)).finally(()=>{soughtAt=Date.now();sought=soughtAt-began;seeking=null})
}
// Whoever picks the folder mods itself, or another one inside the game folder, means the game folder.
async function gameAbove(dir){
 if(/^mods$/i.test(path.basename(dir)))return path.dirname(dir)
 for(let at=dir,i=0;i<3&&path.dirname(at)!==at;i++,at=path.dirname(at)){
  const names=(await list(at)).map(e=>e.name);if(names.some(n=>/^(options\.txt|minecraftinstance\.json|mods)$/i.test(n)))return i&&!inside.test(path.relative(at,dir).split(/[\\/]/)[0])?dir:at
 }
 return dir
}
const inside=/^(mods|config|saves|logs|resourcepacks|shaderpacks|screenshots)$/i
// What matters in one game folder: the newest dump and whether Exiles+ is there. Its jar can lie one folder deeper, and it keeps its settings in config.
async function lookIn(dir){
 const out={dir,file:'',time:0,mod:false,link:0,off:false,astray:'',live:0,jars:[],api:false,used:Math.max(await timeOf(path.join(dir,'logs','latest.log')),await timeOf(path.join(dir,'options.txt')))}
 const config=await list(path.join(dir,'config')),mods=await list(path.join(dir,'mods'))
 // BoundCore Link and the Fabric API it needs. Two versions of the mod at once keep the game from starting.
 out.jars=mods.map(e=>e.name).filter(n=>/^boundcore-link.*\.jar$/i.test(n));
 const link=e=>/^boundcore-link.*\.jar$/i.test(e.name)
 // Fabric reads only the folder mods itself. Lunar also reads the folders in it.
 if(!out.jars.length)for(const e of mods)if(e.isDirectory()){const deeper=(await list(path.join(dir,'mods',e.name))).filter(link);if(!deeper.length)continue;if(/lunarclient/i.test(dir))out.jars.push(...deeper.map(e=>e.name));else out.astray=path.join('mods',e.name)}
 out.off=!out.jars.length&&mods.some(e=>/^boundcore-link.*\.jar\.disabled$/i.test(e.name))
 if(!out.jars.length&&!out.astray&&(await list(dir)).some(link))out.astray='.'
 for(const e of await list(path.join(dir,'config','boundcore')))if(liveName.test(e.name))out.live=Math.max(out.live,await timeOf(path.join(dir,'config','boundcore',e.name)))
 out.link=out.jars.length;out.api=mods.some(e=>/^fabric-api.*\.jar$/i.test(e.name))
 for(const [at,entries] of [[dir,await list(dir)],[path.join(dir,'config'),config]])for(const e of entries)if(dumpName.test(e.name)){const time=await timeOf(path.join(at,e.name));if(time>out.time)Object.assign(out,{file:path.join(at,e.name),time})}
 out.mod=!!out.file||config.some(e=>/^(mbqol|exiles)/i.test(e.name))
 if(!out.mod){
  const jar=e=>/(exiles|mbqol).*\.jar$/i.test(e.name)
  out.mod=mods.some(jar);if(!out.mod)for(const e of mods)if(isFolder(e)&&(await list(path.join(dir,'mods',e.name))).some(jar)){out.mod=true;break}
 }
 return out
}
// How the game last started from one folder, from the start of its own log: the version, whether Fabric and BoundCore Link came along, and what Fabric said when mods didn't fit. Nothing else from the log is kept.
async function lastStart(dir){
 const p=path.join(dir,'logs','latest.log');let h
 try{
  h=await fs.promises.open(p);const s=await h.stat(),part=async(at,n)=>{const r=await h.read(Buffer.alloc(n),0,n,at);return r.buffer.toString('utf8',0,r.bytesRead)}
  const head=await part(0,Math.min(s.size,131072)),end=s.size>131072?await part(Math.max(131072,s.size-262144),Math.min(262144,s.size-131072)):''
  const fabric=/Fabric Loader \d|Ichor\+Fabric/.test(head),listed=/Loading \d+ (external )?mods:/.test(head),stopped=/Incompatible mods found!/.test(head)
  const host=[...(head+'\n'+end).matchAll(/^\[[^\]]*\] \[[^\]]*\]: Connecting to ([^\s,]+), \d+/gm)].at(-1)?.[1].toLowerCase().replace(/\.$/,'')
  return {time:Math.round(s.mtimeMs),version:(head.match(/Loading Minecraft (\d\S*) with/)||head.match(/App version: (\d\S*)/)||[])[1]||'',fabric,mod:listed?/^(\[.*\] )?\s*- boundcore-link /m.test(head):null,
   stopped:stopped?(head.split('A potential solution has been determined')[1]||'').split('More details')[0].split('\n').map(l=>l.match(/^\s+- (.{1,160})/)?.[1]).filter(Boolean).slice(0,3):null,
   other:host?!/(^|\.)minebounds\.com$/.test(host):false,here:host?/(^|\.)minebounds\.com$/.test(host):false}
 }catch{return null}finally{await h?.close()}
}
// Folders of the normal launcher that are set per profile.
async function ownFolders(){
 try{return Object.values(JSON.parse(await fs.promises.readFile(path.join(place('appData'),'.minecraft','launcher_profiles.json'),'utf8')).profiles).map(p=>p.gameDir).filter(d=>typeof d==='string'&&d)}catch{return []}
}
let known=[],knownAt=0
// Every game folder on this PC, the newest dump first, then the one you played last. The list of folders is made again after half a minute.
async function scan(again){
 if(again||Date.now()-knownAt>3e4){
  const seen=new Map(),add=(launcher,dir,chosen)=>{const key=path.resolve(dir).toLowerCase();if(!seen.has(key))seen.set(key,{launcher,dir,chosen})}
  if(settings.folder){const mine=await gameAbove(settings.folder),found=await games(mine,4);for(const d of found.length?found:[mine])add('Your folder',d,true)}
  for(const o of launchers())for(const d of await games(o.dir,o.depth))add(o.name,d)
  for(const d of await ownFolders())if((await games(d,0)).length)add('Minecraft Launcher',d)
  for(const o of Array.isArray(settings.found)?settings.found:[])if((await games(o.dir,0)).length)add(o.launcher,o.dir)
  known=[...seen.values()];knownAt=Date.now()
 }
 const all=[];for(const o of known)all.push({...o,...await lookIn(o.dir)})
 return all.sort((a,b)=>b.time-a.time||b.mod-a.mod||b.used-a.used)
}
// A dump in the folder you chose wins. Without one there, the newest on this PC is used.
async function newest(){const all=await scan();return (all.find(o=>o.chosen&&o.file)||all.find(o=>o.file))?.file||''}
// The game's own log, next to the folder with the file. Only your sales, the shard bags you opened, your rank-ups, the mines you travelled to and the times you joined a server or typed /xpinfo leave this process, never chat.
// Lines carry a time but no date, so days are counted back from when the log was last written.
const ownLine=/^\[(\d\d):(\d\d):(\d\d)\] \[[^\]]*\]: (?:\[System\] )?\[CHAT\] (\S (?:Sold [\d,]+ items? for \S{1,20} \(Hover for details\)|You opened an? .{0,140}\bBag of Shards and received \S{1,20}))\s*$/
// When you typed /xpinfo. Only the time leaves this process.
const xpLine=/^\[\d\d:\d\d:\d\d\] \[[^\]]*\]: (?:\[System\] )?\[CHAT\] XP Info\s*$/
// Exiles+ writes this each time you join a server, which is also when its session list starts again.
const joinLine=/^\[\d\d:\d\d:\d\d\] \[[^\]]*\]: Minebounds detected\s*$/
// Your rank-ups, prestiges and trips. A player's line always holds their [head], so it can't look like one of these. A place that isn't a mine leaves as an empty name.
const rankLine=/^\[\d\d:\d\d:\d\d\] \[[^\]]*\]: (?:\[System\] )?\[CHAT\]  +You (?:ranked up to (\S{1,2})|reached \S{1,3} Prestige (\d+))\.\s*$/
const tripLine=/^\[\d\d:\d\d:\d\d\] \[[^\]]*\]: (?:\[System\] )?\[CHAT\] \S (Teleporting to|Flying to|Teleported to the top of) ([^\[\]:]{1,40}?)\.{1,3}\s*$/
const placeName=t=>/^[A-Z]$|^[^\x00-\x7f]{1,2}$/.test(t)||/ (?:Mine|Grotto|Cavern|of Anubis|Chamber|Sanctum|of Despair|Level \d)(?: \(Cobalt\))?$/.test(t)?t:''
function readMove(line){
 const r=line.match(rankLine);if(r)return r[1]?{kind:'rank',to:r[1]}:{kind:'prestige',to:+r[2]}
 const t=line.match(tripLine);return t?{kind:t[1].startsWith('Teleported')?'top':'go',to:placeName(t[2])}:null
}
let chat={path:'',pos:0,rest:Buffer.alloc(0),last:-1,days:0,from:null}
// The game with the newest dump and the game with the mod can be two different ones. The log written to last is the one you play with. The other one is only taken once this one has been quiet for ten minutes, so two open games don't take turns.
async function chatLog(){
 const at=[];if(file){const dir=path.dirname(file);at.push(/^config$/i.test(path.basename(dir))?path.dirname(dir):dir)}
 if(liveFolder)at.push(path.join(liveFolder,'..','..'))
 const logs=[];for(const p of new Set(at.map(d=>path.join(d,'logs','latest.log'))))try{logs.push({p,s:await fs.promises.stat(p)})}catch{}
 logs.sort((a,b)=>b.s.mtimeMs-a.s.mtimeMs)
 const now=logs.find(o=>o.p===chat.path);return now&&logs[0].s.mtimeMs-now.s.mtimeMs<6e5?now:logs[0]
}
async function readChat(){
 const log=await chatLog();if(!log)return
 const {p,s}=log
 if(p!==chat.path||s.size<chat.pos)chat={path:p,pos:0,rest:Buffer.alloc(0),last:-1,days:0,from:null}
 if(s.size===chat.pos)return
 const found=[],joins=[],xps=[],moves=[],h=await fs.promises.open(p)
 try{
  while(chat.pos<s.size){
   const {bytesRead,buffer}=await h.read(Buffer.alloc(Math.min(4e6,s.size-chat.pos)),0,Math.min(4e6,s.size-chat.pos),chat.pos);if(!bytesRead)break
   chat.pos+=bytesRead
   const all=Buffer.concat([chat.rest,buffer.subarray(0,bytesRead)]),cut=all.lastIndexOf(10)+1;chat.rest=all.subarray(cut)
   for(const line of all.toString('utf8',0,cut).split('\n')){
    const t=line.match(/^\[(\d\d):(\d\d):(\d\d)\]/);if(!t)continue
    const at=t[1]*3600+t[2]*60+ +t[3];if(at<chat.last-43200)chat.days++;chat.last=at
    if(!chat.from)chat.from={day:chat.days,at}
    const m=line.match(ownLine);if(m)found.push({day:chat.days,at,text:m[4]});else if(joinLine.test(line))joins.push({day:chat.days,at});else if(xpLine.test(line))xps.push({day:chat.days,at});else{const v=readMove(line);if(v)moves.push({day:chat.days,at,...v})}
   }
  }
 }finally{await h.close()}
 // Midnight of the day the last line belongs to. A line from just before midnight can be written just after it.
 const d=new Date(s.mtimeMs),clock=(day,at)=>+new Date(d.getFullYear(),d.getMonth(),d.getDate()-(chat.days-day)-late,0,0,at)
 let late=0;if(clock(chat.days,chat.last)>s.mtimeMs+6e4)late=1
 if(chat.from)win?.webContents.send('chat',{from:clock(chat.from.day,chat.from.at),to:Date.now(),lines:found.map(f=>({time:clock(f.day,f.at),text:f.text})),joins:joins.map(f=>clock(f.day,f.at)),xps:xps.map(f=>clock(f.day,f.at)),moves:moves.map(f=>({time:clock(f.day,f.at),kind:f.kind,to:f.to}))})
}
let file='',sent=0,last='',searched=0,heard=0,busy=false
async function look(){
 if(busy||!win)return
 busy=true
 try{
  // Search again every minute, or every five seconds until there is one, in case another profile has a newer file. One you chose yourself stays.
  if(Date.now()-searched>(file?6e4:5e3)){searched=Date.now();const f=settings.file&&fs.existsSync(settings.file)?settings.file:await newest();if(f!==file){file=f;sent=0;last=''}win?.webContents.send('file',file)}
  if(!file){if(liveFolder&&Date.now()-heard>1e4){heard=Date.now();await readChat().catch(console.error)}return}
  const s=await fs.promises.stat(file),now=s.mtimeMs+'/'+s.size,fresh=now===last&&s.mtimeMs!==sent
  // Before every file, so its sales are known when a session is worked out, and now and then to keep up.
  if(fresh||Date.now()-heard>1e4){heard=Date.now();await readChat().catch(console.error)}
  // Only once it has stopped growing, so half a file is never read.
  if(now===last&&s.mtimeMs!==sent&&s.size<5e6){sent=s.mtimeMs;win?.webContents.send('dump',{text:await fs.promises.readFile(file,'utf8'),time:Math.round(s.mtimeMs)})}
  last=now
 }catch{searched=0}finally{busy=false}
}

// ── The mod ──────────────────────────────────────────────────────
// BoundCore Link, our own mod, writes what it sees into config/boundcore of the game folder: one file for every time the game runs. It is read as it grows, and what was written while this app was closed is read at the next start.
const liveName=/^live-\d{8}-\d{6}\.jsonl$/
let liveAt=null,liveBusy=false,liveFolder='',liveList=[],liveLooked=0
async function findLive(){
 if(!known.length)await scan()
 const all=[];for(const o of known){const dir=path.join(o.dir,'config','boundcore');for(const e of await list(dir))if(e.isFile()&&liveName.test(e.name))all.push({name:e.name,dir})}
 liveList=all.sort((a,b)=>a.name<b.name?-1:1);liveFolder=liveList.at(-1)?.dir||''
}
async function readLive(){
 if(liveBusy||!win||!liveAt)return
 liveBusy=true
 try{
  if(Date.now()-liveLooked>4000){liveLooked=Date.now();await findLive()}
  // One piece at a time. The page answers with how far it got, so nothing is lost or read twice.
  for(const f of liveList){
   if(f.name<liveAt.file)continue
   const pos=f.name===liveAt.file?liveAt.pos:0,full=path.join(f.dir,f.name),size=(await fs.promises.stat(full)).size;if(size<=pos)continue
   const h=await fs.promises.open(full);let buffer
   try{const r=await h.read(Buffer.alloc(Math.min(1e6,size-pos)),0,Math.min(1e6,size-pos),pos);buffer=r.buffer.subarray(0,r.bytesRead)}finally{await h.close()}
   const cut=buffer.lastIndexOf(10)+1;if(!cut)continue
   liveAt=null;win?.webContents.send('live',{file:f.name,pos:pos+cut,more:pos+cut<size||f!==liveList.at(-1),text:buffer.toString('utf8',0,cut)});return
  }
  if(!liveAt.quiet){liveAt.quiet=true;win?.webContents.send('live',{done:true,found:!!liveList.length})}
 }catch{liveLooked=0}finally{liveBusy=false}
}
ipcMain.on('liveFrom',(_,o)=>{liveAt={file:typeof o?.file==='string'?o.file:'',pos:+o?.pos||0,quiet:!!o?.quiet};readLive()})
// For sessions from before Turbo was counted: only the bar and what fills it, your own blocks and /xpinfo, from every file that goes on after `from`.
ipcMain.handle('liveBar',async(_,from)=>{
 await findLive();const out=[]
 for(const f of liveList){
  const full=path.join(f.dir,f.name);if((await fs.promises.stat(full)).mtimeMs<+from)continue
  for(const line of (await fs.promises.readFile(full,'utf8')).split('\n')){
   if(!/"k":"(hud|b|join|leave|mine|line|pop)"/.test(line))continue
   try{const {t,k,turbo,h,in:inside,s}=JSON.parse(line);if(k==='line'&&!/^(XP Info$|• )/.test(s)||k==='pop'&&!s.includes('%'))continue;out.push({t,k,turbo,h,in:inside,s})}catch{}
  }
 }
 return out.sort((a,b)=>a.t-b.t)
})

// ── Export ───────────────────────────────────────────────────────
// What the mod wrote around one session: from ten minutes before, for an earlier /xpinfo, to six minutes after, for a late sale. What it had said last before that, such as your pickaxe, goes along too.
const exportState=['join','mine','hud','pick','maps','signs']
ipcMain.handle('recording',async(_,from,to)=>{
 from=+from-6e5;to=+to+36e4;const out=[];if(!(to>from))return out
 await findLive()
 for(const f of liveList){
  const full=path.join(f.dir,f.name);let before={}
  if((await fs.promises.stat(full)).mtimeMs<from)continue
  const flush=()=>{out.push(...Object.values(before));before={}}
  const input=fs.createReadStream(full,'utf8'),lines=require('readline').createInterface({input,crlfDelay:Infinity})
  for await(const line of lines){
   const m=line.match(/^\{"t":(\d+),"k":"(\w+)"/);if(!m)continue
   if(+m[1]>to)break
   if(+m[1]>=from){flush();out.push(line)}else if(exportState.includes(m[2])){delete before[m[2]];before[m[2]]=line}
  }
  lines.close();input.destroy()
 }
 return out
})
// The files are packed into a zip, which loses nothing. Discord takes 10 MB in one message, so before that a new zip begins. The files of one session stay together.
const zipMost=9.5e6,deflate=promisify(zlib.deflateRaw)
let packs=[]
function zip(files){
 const d=new Date(),time=d.getHours()<<11|d.getMinutes()<<5|d.getSeconds()>>1,day=d.getFullYear()-1980<<9|d.getMonth()+1<<5|d.getDate(),parts=[],list=[];let at=0
 for(const f of files){
  const name=Buffer.from(f.name),h=Buffer.alloc(26)
  h.writeUInt16LE(20,0);h.writeUInt16LE(0x800,2);h.writeUInt16LE(8,4);h.writeUInt16LE(time,6);h.writeUInt16LE(day,8);h.writeUInt32LE(f.crc,10);h.writeUInt32LE(f.data.length,14);h.writeUInt32LE(f.size,18);h.writeUInt16LE(name.length,22)
  const end=Buffer.alloc(14);end.writeUInt32LE(at,10)
  parts.push(Buffer.from('PK\x03\x04'),h,name,f.data);list.push(Buffer.from('PK\x01\x02\x14\x00'),h,end,name);at+=30+name.length+f.data.length
 }
 const index=Buffer.concat(list),end=Buffer.alloc(18);end.writeUInt16LE(files.length,4);end.writeUInt16LE(files.length,6);end.writeUInt32LE(index.length,8);end.writeUInt32LE(at,12)
 return Buffer.concat([...parts,index,Buffer.from('PK\x05\x06'),end])
}
ipcMain.handle('exportStart',()=>{packs=[]})
ipcMain.handle('exportAdd',async(_,files)=>{
 if(!Array.isArray(files)||files.some(f=>!/^session [\d -]{1,30}( recording)?\.jsonl?$/.test(f?.[0])||typeof f[1]!=='string'))throw Error('Not an export')
 const group=[];for(const [name,text] of files){const raw=Buffer.from(text),data=await deflate(raw,{level:9});group.push({name,data,size:raw.length,crc:zlib.crc32(raw)})}
 const size=group.reduce((t,f)=>t+f.data.length+2*f.name.length+76,22),last=packs.at(-1)
 // Two sessions from the same minute.
 const taken=n=>packs.some(p=>p.files.some(f=>f.name===n));for(const f of group){const [,a,b]=f.name.match(/^(.*?)(\.jsonl?)$/);for(let n=2;taken(f.name);n++)f.name=a+' '+n+b}
 if(last&&last.size+size<=zipMost){last.files.push(...group);last.size+=size}else packs.push({files:group,size})
})
// Straight into the folder Downloads, never over a file that is there. Then the folder opens with the file selected, ready to be dragged into Discord.
ipcMain.handle('exportSave',async(_,name)=>{
 if(!packs.length||!/^BoundCore sessions? [\d -]{1,30}$/.test(name))throw Error('Not an export')
 const dir=process.env.BOUNDCORE_HOME||app.getPath('downloads'),made=[];await fs.promises.mkdir(dir,{recursive:true})
 for(const [i,p] of packs.entries()){
  const base=name+(packs.length>1?' part '+(i+1)+' of '+packs.length:''),data=zip(p.files)
  for(let n=1;;n++){const file=base+(n>1?' ('+n+')':'')+'.zip';try{await fs.promises.writeFile(path.join(dir,file),data,{flag:'wx'});made.push(file);break}catch(e){if(e.code!=='EEXIST'||n>99)throw e}}
 }
 packs=[];shell.showItemInFolder(path.join(dir,made[0]));return made
})

// ── What the pages may ask for ───────────────────────────────────
const zenPage=()=>process.env.BOUNDCORE_ZEN||path.resolve(path.dirname(process.execPath),'..','index.html')
const hasZen=()=>!trial&&fs.existsSync(zenPage())&&fs.existsSync(path.join(path.dirname(zenPage()),'move.js'))
let timer=null
ipcMain.on('ready',()=>{sent=0;searched=0;heard=0;chat.path='';clearInterval(timer);timer=setInterval(()=>{look();readLive()},1000)})
// For the first start: every game folder found, without its files.
const profileName=o=>{const b=path.basename(o.dir);return /^\.?minecraft$|^instance$/i.test(b)&&o.launcher!=='Minecraft Launcher'?path.basename(path.dirname(o.dir)):b==='.minecraft'?'':b}
const report=all=>all.toSorted((a,b)=>b.link-a.link).slice(0,40).map(o=>({launcher:o.launcher,name:profileName(o),dir:o.dir,chosen:!!o.chosen,mod:o.mod,link:o.link,off:o.off,astray:o.astray,live:Math.round(o.live),log:o.log||null,jars:o.jars,api:o.api,time:Math.round(o.time),used:Math.round(o.used)}))
// The log is only read where the mod is, and in the few games you played last.
async function withLogs(all){const last=all.toSorted((a,b)=>b.used-a.used).slice(0,6);for(const o of all)if(o.link||last.includes(o))o.log=await lastStart(o.dir);return all}
let askedOnce=false
ipcMain.handle('games',async(_,watching)=>{
 const all=await scan(true)
 if(!all.some(o=>o.link)&&(watching||!askedOnce)){askedOnce=true;searchDrives()}
 return report(await withLogs(all))
})
ipcMain.handle('seeking',()=>!!seeking)
// Any folder will do: the game folder itself, or one above it. It counts before the first dump is made, too.
async function chooseFolder(){
 const r=await dialog.showOpenDialog(win,{title:'Choose your Minecraft folder',defaultPath:settings.folder||home(),properties:['openDirectory','showHiddenFiles']})
 if(r.canceled)return null
 settings.folder=await gameAbove(r.filePaths[0]);delete settings.file;saveSettings();searched=0
 // For a folder far above the game, like a whole drive.
 remember(await seek(settings.folder,2000,8))
 const all=report(await withLogs(await scan(true)));look();return all
}
ipcMain.handle('chooseFolder',chooseFolder)
// Opens the folder mods of a game that was found here, and no other folder.
ipcMain.handle('openMods',async(_,dir)=>{const o=known.find(o=>o.dir===dir);if(!o)return
 // A new profile has no folder mods before its first start.
 const at=path.join(o.dir,'mods');await fs.promises.mkdir(at,{recursive:true}).catch(()=>{});await shell.openPath(at)})
// What somebody who helps you needs to know, on the clipboard. It is made here so the name of your Windows user never gets in.
async function helpInfo(){
 const all=report(await withLogs(await scan())).sort((a,b)=>b.used-a.used),os=require('os'),user=(()=>{try{return os.userInfo().username}catch{return ''}})()
 const ago=t=>{if(!t)return 'never';const m=Math.round((Date.now()-t)/6e4);return m<60?m+' min ago':m<2880?Math.round(m/60)+' h ago':Math.round(m/1440)+' days ago'}
 const out=['BoundCore '+about.version+', '+(process.platform==='win32'?'Windows ':process.platform+' ')+os.release(),'Drives: '+(there.length?there.join(' '):'not searched')+(slow.size?', too slow: '+[...slow].join(' '):'')+(seeking?', still searching':''),
  'Folder chosen: '+(settings.folder||'no'),'Minecraft folders found: '+all.length]
 for(const o of all.toSorted((a,b)=>b.link-a.link).slice(0,8))out.push('','- '+o.launcher+(o.name?', '+o.name:'')+': '+o.dir,
  '  Mod: '+(o.jars.join(', ')||(o.off?'switched off':o.astray?'in the wrong folder ('+o.astray+')':'not there'))+'. Fabric API: '+(o.api?'yes':'no')+'. Last heard: '+ago(o.live),
  '  '+(o.log?'Last start: Minecraft '+(o.log.version||'?')+(o.log.fabric?' with Fabric':' without Fabric')+(o.log.mod===true?', mod loaded':o.log.mod===false?', mod not loaded':'')+(o.log.here?', joined MineBounds':o.log.other?', joined another server':'')+', '+ago(o.log.time):'No game log')+(o.log?.stopped?'. Stopped by Fabric: '+o.log.stopped.join(' '):''))
 let text=out.join('\n').replaceAll(home(),'~')
 if(user)text=text.replace(new RegExp('(?<![\\p{L}\\p{N}])'+user.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}])','giu'),'(name)')
 return text
}
ipcMain.handle('copyInfo',async()=>{try{await clipboard.writeText(await helpInfo());return true}catch(e){console.error('Info for help:',e);return false}})
// The browser part keeps what the pages save for up to a minute or more before it writes it to the disk. This writes it right away, a moment later so a row of changes counts as one.
let saving=null
const saveNow=()=>{clearTimeout(saving);saving=null;win?.webContents.session.flushStorageData()}
ipcMain.on('saved',()=>{saving??=setTimeout(saveNow,250)})
ipcMain.handle('choose',async()=>{
 // Before the first dump there is no file to choose yet, so ask for the folder.
 if(!file){await chooseFolder();return}
 const r=await dialog.showOpenDialog(win,{title:'Choose the file /mbqol dump writes',defaultPath:file||path.join(home(),'.lunarclient','profiles'),filters:[{name:'Text',extensions:['txt']}],properties:['openFile']})
 if(!r.canceled){delete settings.folder;settings.file=r.filePaths[0];saveSettings();searched=0;look()}
})
ipcMain.handle('openZen',()=>new Promise(done=>{
 const page=zenPage(),zen=['C:\\Program Files\\Zen Browser\\zen.exe',path.join(process.env.LOCALAPPDATA||'','Programs','Zen Browser','zen.exe')].find(p=>fs.existsSync(p))
 if(!zen||!fs.existsSync(page))return done(false)
 const p=spawn(zen,['-new-tab',pathToFileURL(page).href+'#move'],{detached:true,stdio:'ignore'})
 p.on('error',()=>done(false));p.on('spawn',()=>{p.unref();done(true)})
}))
ipcMain.handle('movedData',async()=>{const t=await clipboard.readText();if(!t.startsWith('BoundCore-data:'))return '';clipboard.clear();return t})
// A copy of your saved data from the start of each day, for the last 14 days you used the app, plus one before every move and one from before each new version.
ipcMain.handle('backup',(_,text,move)=>{
 if(typeof text!=='string'||text.length<30||text.length>2e7)return
 const dir=path.join(app.getPath('userData'),'backups'),d=new Date(),day=[d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-')
 fs.mkdirSync(dir,{recursive:true})
 const name=path.join(dir,move?'before-move-'+day+'-'+ +d+'.txt':day+'.txt')
 // One more before a new version touches anything. The page sends the data as it was before it started.
 if(!move){
  const first=path.join(dir,'before-'+app.getVersion()+'.txt')
  if(!fs.existsSync(first))fs.writeFileSync(first,text)
 }
 if(fs.existsSync(name))return
 fs.writeFileSync(name,text)
 for(const old of fs.readdirSync(dir).filter(f=>/^\d{4}-/.test(f)).sort().slice(0,-14))fs.unlinkSync(path.join(dir,old))
})
// The picture of your profile, put on the clipboard. Only a PNG the page drew itself.
ipcMain.handle('copyPicture',async(_,data)=>{
 if(typeof data!=='string'||data.length>2e7||!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(data))return false
 const image=nativeImage.createFromDataURL(data),{width,height}=image.getSize()
 if(image.isEmpty()||width>4000||height>4000)return false
 await clipboard.write([new ClipboardItem({'image/png':new Blob([image.toPNG()],{type:'image/png'})})]);return true
})

// ── Updates ──────────────────────────────────────────────────────
// New versions come from the releases of the GitHub page in package.json. Looking is automatic, nothing is downloaded or installed before the player presses the button.
const about=require('./package.json'),repo=about.homepage,uninstaller=path.join(path.dirname(process.execPath),'Uninstall BoundCore.exe')
// A copy that was unpacked by hand has no uninstaller. It can't replace itself, so its button opens the download page.
const installed=process.platform==='win32'&&app.isPackaged&&fs.existsSync(uninstaller)
let updater=null,offer={state:'none'},looking=null
const tell=o=>{offer=o;win?.webContents.send('update',o)}
function setupUpdates(){
 if(trial||!app.isPackaged)return
 updater=require('electron-updater').autoUpdater
 updater.autoDownload=false;updater.autoInstallOnAppQuit=false;updater.logger=null
 if(!fs.existsSync(path.join(process.resourcesPath,'app-update.yml'))){const [owner,name]=new URL(repo).pathname.slice(1).split('/');updater.setFeedURL({provider:'github',owner,repo:name})}
 updater.on('error',e=>console.error('Update:',e.message))
 updater.on('download-progress',p=>tell({...offer,state:'loading',percent:Math.floor(p.percent)}))
 setTimeout(findUpdate,8000);setInterval(findUpdate,6*36e5)
}
// Answers 'new', 'none' or 'failed'. An update that is being fetched is left alone.
function findUpdate(){
 if(!updater||offer.state==='loading')return Promise.resolve(updater?'new':'failed')
 return looking??=updater.checkForUpdates().then(r=>{
  if(!r?.isUpdateAvailable){tell({state:'none'});return 'none'}
  tell({state:'new',version:r.updateInfo.version.replace(/\.0$/,'')});return 'new'
 }).catch(()=>'failed').finally(()=>{looking=null})
}
ipcMain.handle('findUpdate',findUpdate)
ipcMain.handle('offer',()=>offer)
ipcMain.handle('getUpdate',async()=>{
 if(offer.state!=='new'&&offer.state!=='failed')return
 if(!installed){shell.openExternal(repo+'/releases/latest');return}
 const version=offer.version;tell({state:'loading',version,percent:0})
 // The installer closes BoundCore, replaces it and starts it again. Saved data is in another folder.
 try{await updater.downloadUpdate();tell({state:'ready',version});setTimeout(()=>updater.quitAndInstall(true,true),600)}catch{tell({state:'failed',version})}
})

// ── The window ───────────────────────────────────────────────────
function open(){
 try{const o=JSON.parse(fs.readFileSync(settingsFile(),'utf8'));if(o&&typeof o==='object'&&!Array.isArray(o))settings=o}catch{}
 // On a screen that isn't connected any more the window would open where nobody can see it. Then only its size is kept.
 const own=settings.bounds,sized=own&&['x','y','width','height'].every(k=>Number.isFinite(own[k])),b=sized?{...own}:{width:1360,height:900}
 if(sized&&!screen.getAllDisplays().some(({workArea:a})=>Math.min(b.x+b.width,a.x+a.width)-Math.max(b.x,a.x)>=100&&b.y+40>a.y&&b.y<a.y+a.height-40)){delete b.x;delete b.y}
 win=new BrowserWindow({...b,minWidth:560,minHeight:480,backgroundColor:'#111416',show:false,autoHideMenuBar:true,icon:path.join(__dirname,'icon.png'),
  webPreferences:{preload:path.join(__dirname,'preload.cjs'),backgroundThrottling:false,spellcheck:false,additionalArguments:['--boundcore-repo='+repo,trial&&'--boundcore-trial',hasZen()&&'--boundcore-zen',about.modPage&&'--boundcore-modpage='+about.modPage,'--boundcore-files='+repo+'/releases/download/v'+about.version+'/'].filter(Boolean),autoplayPolicy:'no-user-gesture-required'}})
 win.removeMenu()
 if(settings.max)win.maximize()
 if(trial){win.setTitle('BoundCore, test copy for new players');win.on('page-title-updated',e=>e.preventDefault())}
 win.once('ready-to-show',()=>win.show())
 win.on('close',()=>{settings.max=win.isMaximized();settings.bounds=win.getNormalBounds();saveSettings()})
 // Windows shutting down or signing out.
 win.on('query-session-end',saveNow);win.on('session-end',saveNow)
 win.on('closed',()=>{win=null;clearInterval(timer)})
 // Web links open in your browser. The window itself never leaves BoundCore.
 const outside=url=>{if(/^https:\/\//.test(url))shell.openExternal(url)}
 win.webContents.setWindowOpenHandler(({url})=>{outside(url);return {action:'deny'}})
 win.webContents.on('will-navigate',(e,url)=>{if(!url.startsWith('app://boundcore/')){e.preventDefault();outside(url)}})
 win.webContents.session.setPermissionRequestHandler((_,__,answer)=>answer(false))
 win.loadURL('app://boundcore/index.html')
}
// A desktop shortcut for a copy that was unpacked by hand, made once. The installer makes its own. The one for the Zen version is left alone.
function shortcut(){
 if(trial||process.platform!=='win32'||settings.shortcut||!app.isPackaged||installed)return
 try{settings.shortcut=shell.writeShortcutLink(path.join(app.getPath('desktop'),'BoundCore App.lnk'),{target:process.execPath,cwd:path.dirname(process.execPath),description:'BoundCore',appUserModelId:'boundcore.app'});saveSettings()}catch{}
}
app.setAppUserModelId(trial?'boundcore.test':'boundcore.app')
app.whenReady().then(()=>{
 if(!first)return
 protocol.handle('app',req=>{
  const full=path.join(pages,decodeURIComponent(new URL(req.url).pathname))
  return full.startsWith(pages+path.sep)?net.fetch(pathToFileURL(full).href):new Response('',{status:404})
 })
 open();shortcut();setupUpdates()
})
app.on('window-all-closed',()=>app.quit())
