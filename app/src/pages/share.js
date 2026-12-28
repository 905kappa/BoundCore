// Your profile as a picture to share. Everything on it is something you entered or the game showed, and what isn't known is left out.
// Income only comes from sessions you counted in the Mining log, never from the simulation.
const shareSize=[1200,675],shareTone={shards:'#8ea2ff',bg:'#0f1112',panel:'#171a1c',raise:'#202427',line:'#262b2e',text:'#eceeee',soft:'#c2c9cb',muted:'#949da1',gem:'#5fdccb',gems:'#e8c261',xp:'#a6d66f'}
const shareParts=[['stored','Gems and shards you have'],['income','Gems and XP per hour'],['pets','Pets'],['build','Your build'],['store','Store rank']]
const shareHides=()=>state.me?.hide||[]
function shareFacts(){
 const pick=pickNow(),income=[['gems','Gems per hour'],['xp','Rank XP per hour']].map(([k,name])=>({k,name,...pooled(counted(),k)})).filter(o=>o.n)
 return {
  name:state.me?.name||'',place:'Prestige '+state.prestige+', rank '+state.rank,store:storeRank()?.name||'',face:mePic()==='skin'?faceImage():'pictures/'+mePic().replace('/','-')+'.webp',whole:!/^(pets|bosses)/.test(mePic()),pixels:mePic()==='skin',
  income,mine:{id:mineKey().toLowerCase(),name:setup().title},pick:{name:pick.name,weight:weight(state.build),cap:+state.cap},stored:['gems','shards'].filter(k=>state[k]!=null).map(k=>({k,n:+state[k]})),
  pets:Object.entries(state.pets||{}).filter(([id,l])=>l>0&&petById(id)).sort((a,b)=>b[1]-a[1]).map(([id,level])=>({id,level,name:petById(id).name})),
  build:state.build.map(n=>({n,id:idOf(n),level:lv(n)}))
 }
}
const shareImages=new Map()
function shareImage(src){
 if(!shareImages.has(src))shareImages.set(src,new Promise((done,fail)=>{const i=new Image();i.onload=()=>done(i);i.onerror=()=>{shareImages.delete(src);fail(Error('A picture could not be loaded.'))};i.src=src}))
 return shareImages.get(src)
}
async function drawShare(f,hide){
 const [w,h]=shareSize,c=document.createElement('canvas');c.width=w;c.height=h
 const x=c.getContext('2d'),t=shareTone,shows=k=>!hide.includes(k),pad=44,gap=16
 await Promise.all([400,600,700].map(v=>document.fonts.load(v+' 20px "Source Sans 3"')))
 const [sheet,face,logo]=await Promise.all([shareImage('pictures/icons.webp'),shareImage(f.face),shareImage('data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 11 11" shape-rendering="crispEdges">'+gem+'</svg>'))])
 const box=(a,b,ww,hh,r,fill)=>{x.beginPath();x.roundRect(a,b,ww,hh,r);x.fillStyle=fill;x.fill()}
 // Text never runs out of its place: it gets a little smaller first, then it is cut.
 const text=(s,a,b,size,o={})=>{
  const {bold=400,fill=t.text,most=Infinity,least=size*.72}=o;x.fillStyle=fill;x.textBaseline='alphabetic'
  const set=v=>x.font=bold+' '+v+'px "Source Sans 3",Arial,sans-serif';set(size)
  while(size>least&&x.measureText(s).width>most)set(--size)
  if(x.measureText(s).width>most){while(s&&x.measureText(s+'…').width>most)s=s.slice(0,-1);s=s.trimEnd()+'…'}
  x.fillText(s,a,b);return x.measureText(s).width
 }
 const sprite=(key,a,b,size)=>{const [kind,id]=key.split('/'),i=pictures.icons[kind]?.[id];if(i==null)return;const s=sheets.icons,step=s.size+4;x.imageSmoothingEnabled=size%32!==0;x.imageSmoothingQuality='high';x.drawImage(sheet,i%s.row*step+2,Math.floor(i/s.row)*step+2,32,32,a,b,size,size);x.imageSmoothingEnabled=true}
 const dots=(id,a,b,s,fill)=>{x.fillStyle=fill;glyphs[id].forEach((r,j)=>[...r].forEach((p,i)=>{if(p==='x')x.fillRect(a+i*s,b+j*s,s,s)}))}
 x.fillStyle=t.bg;x.fillRect(0,0,w,h);box(0,0,w,6,0,t.gem)

 // The tiles, and below them the build and the pets. With little to show, what is left gets the room.
 const tiles=[]
 if(shows('stored'))for(const o of f.stored)tiles.push({glyph:o.k,tone:t[o.k],name:o.k==='gems'?'Gems':'Shards',value:logAmount(o.n),note:'saved up'})
 if(shows('income'))for(const o of f.income)tiles.push({glyph:o.k,tone:t[o.k],name:o.name,value:logAmount(o.rate),note:'measured, '+o.n+(o.n===1?' session':' sessions')})
 tiles.push({art:'topic/pickaxes',name:'Pickaxe',value:f.pick.name.replace(' Pickaxe',''),note:f.build.length&&shows('build')?f.pick.weight+' of '+f.pick.cap+' weight':f.pick.cap+' weight limit'})
 const build=shows('build')?f.build:[],pets=shows('pets')?f.pets:[],below=build.length||pets.length

 // Too few tiles would look empty, so the mine and then the weight limit get one of their own.
 if(tiles.length<3)tiles.push({art:'mines/'+f.mine.id,name:'Mining in',value:f.mine.name,note:'current mine'})
 if(tiles.length<3){const o=tiles.find(o=>o.name==='Pickaxe');o.note='current pickaxe';tiles.splice(1,0,{glyph:'kept',tone:t.gem,name:'Weight limit',value:fmt(f.pick.cap),note:'for enchants'})}

 const top=below?42:112,size=168
 x.save();x.beginPath();x.roundRect(pad,top,size,size,18);x.clip();x.fillStyle=t.panel;x.fillRect(pad,top,size,size)
 // Mines and your skin fill the frame, pets and bosses stand in it.
 const fill=f.whole?Math.max(size/face.width,size/face.height):Math.min((size-16)/face.width,(size-16)/face.height),fw=face.width*fill,fh=face.height*fill
 x.imageSmoothingEnabled=!f.pixels;x.drawImage(face,pad+(size-fw)/2,top+(size-fh)/2,fw,fh);x.restore()
 const left=pad+size+32,brand=228,room=w-pad-brand-left-20
 text(f.name||f.place,left,top+(f.name?74:80),58,{bold:700,most:room,least:34})
 const second=[f.name?f.place:'MineBounds Exiles',shows('store')&&f.store].filter(Boolean)
 text(second[0],left,top+122,30,{bold:600,fill:t.gem})
 if(second[1]){const at=left+x.measureText(second[0]).width+20;x.font='600 23px "Source Sans 3",Arial,sans-serif';const ww=x.measureText(second[1]).width+28;box(at,top+94,ww,38,19,t.raise);text(second[1],at+14,top+121,23,{bold:600,fill:t.soft})}
 x.imageSmoothingEnabled=false;x.drawImage(logo,w-pad-brand+13,top+4,44,44);x.imageSmoothingEnabled=true
 text('BoundCore',w-pad-brand+71,top+37,32,{bold:700})

 const row=top+size+28,tall=below?128:200,each=(w-2*pad-gap*(tiles.length-1))/tiles.length
 tiles.forEach((o,i)=>{
  const a=pad+i*(each+gap),mid=row+tall/2-64;box(a,row,each,tall,16,t.panel)
  if(o.glyph)dots(o.glyph,a+22,mid+23,2,o.tone);else sprite(o.art,a+18,mid+16,26)
  text(o.name,a+52,mid+36,20,{fill:t.soft,most:each-70});text(o.value,a+22,mid+79,40,{bold:700,most:each-44,fill:o.tone||t.text});text(o.note,a+22,mid+107,19,{fill:t.muted,most:each-44})
 })
 if(below){
  const y=row+tall+gap,hh=h-52-y,side=pets.length?build.length?296:w-2*pad:0,bw=w-2*pad-(side?side+gap:0)
  if(build.length){
   const cols=build.length>6?4:build.length>4?3:build.length,rows=Math.ceil(build.length/cols),cw=(bw-44)/cols,ch=(hh-62)/rows,art=rows>1?48:64
   box(pad,y,bw,hh,16,t.panel);text('My build',pad+22,y+38,21,{bold:600,fill:t.soft})
   build.forEach((o,i)=>{const a=pad+22+i%cols*cw,b=y+50+Math.floor(i/cols)*ch+ch/2;sprite('enchants/'+o.id,a,b-art/2,art);text(o.n,a+art+13,b-3,22,{bold:600,most:cw-art-20,least:15});text('Level '+o.level,a+art+13,b+22,19,{fill:t.muted})})
  }
  if(side){
   const a=w-pad-side,most=build.length?3:9,cols=build.length?1:3,list=pets.slice(0,pets.length>most?most-1:most),rows=Math.max(build.length?1:2,Math.ceil((list.length+(pets.length>most))/cols)),cw=(side-44)/cols,ch=Math.min(66,(hh-62)/rows)
   box(a,y,side,hh,16,t.panel);text(pets.length===1?'My pet':'My pets',a+22,y+38,21,{bold:600,fill:t.soft})
   list.forEach((p,i)=>{const l=a+22+i%cols*cw,b=y+50+Math.floor(i/cols)*ch+ch/2;sprite('pets/'+p.id,l,b-20,40);text(p.name,l+53,b-2,21,{bold:600,most:cw-60,least:16});text('Level '+p.level,l+53,b+21,18,{fill:t.muted})})
   if(pets.length>list.length){const i=list.length;text('and '+(pets.length-i)+' more',a+22+i%cols*cw,y+50+Math.floor(i/cols)*ch+ch/2+7,20,{fill:t.muted})}
  }
 }
 text('Made with BoundCore, an independent fan tool for MineBounds Exiles',pad,h-20,17,{fill:t.muted})
 const credit='Pictures © MineBounds';x.font='400 17px "Source Sans 3",Arial,sans-serif';text(credit,w-pad-x.measureText(credit).width,h-20,17,{fill:t.muted})
 return c
}
// ── The window ───────────────────────────────────────────────────
let shareRun=0,shareData=''
async function sharePreview(){
 const run=++shareRun,says=$('shareSays');shareData='';for(const b of $('shareBox').querySelectorAll('[data-shareto]'))b.disabled=true
 try{
  const c=await drawShare(shareFacts(),shareHides());if(run!==shareRun)return
  c.setAttribute('role','img');c.setAttribute('aria-label','Your profile picture for sharing');$('shareShow').replaceChildren(c)
  // Opened from a folder, a browser shows the picture but doesn't let a page read it back.
  try{shareData=c.toDataURL('image/png')}catch{says.className='warn';says.textContent='A browser can’t copy or save this from a folder. Open Profile in the BoundCore app, or take a screenshot of it here.';return}
  for(const b of $('shareBox').querySelectorAll('[data-shareto]'))b.disabled=false
 }catch(e){if(run===shareRun){says.className='warn';says.textContent='The picture couldn’t be made. '+e.message}}
}
function shareWindow(){
 const f=shareFacts(),has={income:f.income.length,stored:f.stored.length,pets:f.pets.length,build:f.build.length,store:f.store},hide=shareHides()
 $('shareBox').innerHTML='<div class="line"><h2 id="shareTitle">Share your profile</h2><button class="quiet" data-close>Close</button></div><div id="shareShow"></div><div class="shareParts" role="group" aria-label="What to show">'
 +shareParts.filter(([k])=>has[k]).map(([k,name])=>'<label class="check"><input type="checkbox" data-sharepart="'+k+'"'+(hide.includes(k)?'':' checked')+'><span>'+name+'</span></label>').join('')+'</div>'
 +(f.income.length?'':'<p class="hint">Count a session in the Mining log and your gems and XP per hour show up here too.</p>')
 +'<div class="line end"><p id="shareSays" role="status"></p><button data-shareto="save" disabled>Save picture</button><button class="primary" data-shareto="copy" disabled>Copy picture</button></div>'
 $('shareBox').showModal();sharePreview()
}
async function shareTo(where){
 const says=(text,bad)=>{$('shareSays').className=bad?'warn':'gain';$('shareSays').textContent=text};if(!shareData)return
 if(where==='save'){const a=document.createElement('a');a.href=shareData;a.download='BoundCore-'+((state.me?.name||'').replace(/[^\w-]+/g,'-').replace(/^-+|-+$/g,'')||'profile')+'.png';a.click();return}
 let ok=false
 try{if(window.desk)ok=await desk.copyPicture(shareData);else{await navigator.clipboard.write([new ClipboardItem({'image/png':fetch(shareData).then(r=>r.blob())})]);ok=true}}catch{}
 says(ok?'Copied. Press Ctrl+V in Discord.':'Copying didn’t work. Use “Save picture” instead.',!ok)
}
function initShare(){
 $('shareBox').addEventListener('change',e=>{
  const k=e.target.dataset.sharepart;if(!k)return
  const hide=shareHides().filter(o=>o!==k);state.me={...state.me,hide:e.target.checked?hide:[...hide,k]};persist();$('shareSays').textContent='';sharePreview()
 })
 document.addEventListener('click',e=>{const b=e.target.closest('[data-share],[data-shareto]');if(!b)return;b.dataset.shareto?shareTo(b.dataset.shareto):shareWindow()})
}
