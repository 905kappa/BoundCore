// The only things the pages can ask the app for.
const {contextBridge,ipcRenderer:ipc}=require('electron')
contextBridge.exposeInMainWorld('desk',{
 onDump:f=>{ipc.on('dump',(_,d)=>f(d));ipc.send('ready')},
 // What the mod wrote. liveFrom says how far it was read.
 onLive:f=>ipc.on('live',(_,d)=>f(d)),
 liveFrom:o=>ipc.send('liveFrom',o),
 // The Turbo bar, your blocks and /xpinfo from the mod's files since a moment.
 liveBar:from=>ipc.invoke('liveBar',from),
 // The mining sessions as a file: what the mod wrote during one, and the pieces of the file in the order they are made.
 recording:(from,to)=>ipc.invoke('recording',from,to),
 exportStart:()=>ipc.invoke('exportStart'),
 exportAdd:files=>ipc.invoke('exportAdd',files),
 exportSave:name=>ipc.invoke('exportSave',name),
 onChat:f=>ipc.on('chat',(_,d)=>f(d)),
 onFile:f=>ipc.on('file',(_,path)=>f(path)),
 // trial: started with --new-player. zen: the older version for Zen is on this PC, so there is something to bring over.
 trial:process.argv.includes('--boundcore-trial'),
 zen:process.argv.includes('--boundcore-zen'),
 // New versions, from the GitHub page `repo`.
 repo:process.argv.find(a=>a.startsWith('--boundcore-repo='))?.slice(17),
 onUpdate:f=>{ipc.on('update',(_,o)=>f(o));ipc.invoke('offer').then(f)},
 findUpdate:()=>ipc.invoke('findUpdate'),
 getUpdate:()=>ipc.invoke('getUpdate'),
 // Where to download the mod. Empty until it is on GitHub.
 modPage:process.argv.find(a=>a.startsWith('--boundcore-modpage='))?.slice(20)||'',
 // The files of the release this app came with, so the mod always fits the app.
 files:process.argv.find(a=>a.startsWith('--boundcore-files='))?.slice(18)||'',
 seeking:()=>ipc.invoke('seeking'),
 copyInfo:()=>ipc.invoke('copyInfo'),
 openMods:dir=>ipc.invoke('openMods',dir),
 // Something was saved that must not get lost.
 saved:()=>ipc.send('saved'),
 games:watching=>ipc.invoke('games',watching),
 chooseFolder:()=>ipc.invoke('chooseFolder'),
 choose:()=>ipc.invoke('choose'),
 openZen:()=>ipc.invoke('openZen'),
 movedData:()=>ipc.invoke('movedData'),
 backup:(text,move)=>ipc.invoke('backup',text,!!move),
 copyPicture:data=>ipc.invoke('copyPicture',data)
})
