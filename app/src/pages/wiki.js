// The Wiki tab, deep links and hover cards. Everything shown here is read from WIKI.
// A link looks like #wiki/enchants/arc or #wiki/enchants/arc/bounces_blocks_broken_per_arc.
const wikiSections=[['enchants','Enchants'],['mines','Mines'],['mechanics','Mechanics'],['currencies','Currencies'],['gear','Gear'],['pets','Pets'],['blocks','Blocks'],['items','Items'],['mobs','Mobs'],['npcs','Characters'],['world','World']]
// The picture on each category button.
const sectionPicture={enchants:'enchants/x_mine',mines:'topic/mines',mechanics:'topic/turbo',currencies:'topic/currencies',gear:'topic/pickaxes',pets:'pets/fire_dragon',blocks:'blocks/diamond_block',items:'items/polished_gems',mobs:'mobs/thrasher',npcs:'npcs/tessa',world:'regions/wardenfall'}
const sectionLabel=Object.fromEntries(wikiSections)
const singular={enchants:'Enchant',mines:'Mine',mechanics:'Mechanic',currencies:'Currency',gear:'Gear',pets:'Pet',blocks:'Block',items:'Item',mobs:'Mob',npcs:'Character',world:'World'}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
const nice=id=>id.replace(/[-_]/g,' ').replace(/\b[a-z]/g,c=>c.toUpperCase())
const num=v=>typeof v==='number'?v.toLocaleString('en-US',{maximumFractionDigits:3}):v
const wikiBlock=id=>WIKI.blocks.find(b=>b.id===id)
const range=p=>p[0]===p[1]?num(p[0]):num(p[0])+' to '+num(p[1])

// One line under the name in lists and cards.
const wikiSub={
 enchants:e=>'P'+e.prestige+' '+e.rank+' · '+e.weight+' weight · Tier '+e.tier,
 mines:m=>[m.type,m.average&&'about '+m.average+' gems a block'].filter(Boolean).join(' · '),
 blocks:b=>b.price?range(b.price)+' gems':'No market price',
 pets:p=>p.ability+' '+num(p.values[0])+' to '+num(p.values.at(-1))+p.unit,
 items:i=>WIKI.rarities[i.rarity]+' · '+i.kind,
 mobs:m=>'Level '+m.level+(m.temper?' · '+m.temper:''),
 npcs:n=>[n.role,n.region].filter(Boolean).join(' · '),
 regions:r=>'Mob levels '+r.levels.join(' to ')
}
const words=v=>v==null?[]:Array.isArray(v)?v.flatMap(words):typeof v==='object'?Object.values(v).flatMap(words):[String(v)]
const wikiIndex=[['enchants','enchants'],['topics','topic'],['mines','mines'],['pets','pets'],['blocks','blocks'],['regions','regions'],['npcs','npcs'],['mobs','mobs'],['items','items']].flatMap(([kind,path])=>WIKI[kind].map(x=>{
 const text=kind==='enchants'?[x.summary,...x.tags,...x.stats.map(s=>s.name),...x.mechanics,...x.tips,...x.mutations.flatMap(m=>[m.name,m.effect])]
  :kind==='topics'?[x.summary,...x.facts.flat(),...x.mechanics,...x.tips,...x.formulas,x.formulas.length?'formula formulas':'',...x.tables.flatMap(t=>[WIKI.tables[t][0],...words(WIKI.tables[t][3])])]
  :kind==='mines'?[x.summary,...x.tips,x.type,x.region,...x.blocks.map(([id])=>wikiBlock(id)?.name)]
  :kind==='npcs'?[x.summary,x.role,x.region,...words(x.services),...x.tips]
  :kind==='mobs'?[x.summary,x.temper,...x.regions,...words(x.attacks),...x.tips,...x.camps.map(c=>c.name)]
  :kind==='regions'?[x.summary,...x.tips]:[x.summary,x.kind,x.ability,...(x.tips||[]),...words(x.stats),...words(x.special),...words(x.get)]
 return {key:path+'/'+x.id,kind,cat:kind==='topics'?x.category:kind==='regions'?'world':kind,name:x.name,x,sub:wikiSub[kind]?.(x)||'',lower:x.name.toLowerCase(),near:[...(x.tags||[]),x.type||'',x.letter?'mine '+x.letter:''].join(' ').toLowerCase(),text:text.filter(Boolean).join(' ').toLowerCase()}
}))
const wikiMap=new Map(wikiIndex.map(e=>[e.key,e]))
// Names that table cells can link to. Earlier kinds win when two things share a name.
const wikiNames=new Map(wikiIndex.filter(e=>e.kind!=='topics').reverse().map(e=>[e.name,e.key]))
function wikiLink(key,label){
 const e=wikiMap.get(key)
 // Links inside a sentence name a topic in other words and stay plain text.
 return e?'<a href="#wiki/'+key+'">'+(label&&e.kind==='topics'?'':picture(key))+esc(label||e.name)+'</a>':esc(label||nice(key.split('/')[1]))
}
const links=(path,ids)=>'<span class="related">'+ids.map(id=>wikiLink(path+'/'+id)).join('')+'</span>'

let wikiCat='all',wikiKey='',wikiStat='',wikiLevel=null
function wikiMatches(q){
 const words=q.toLowerCase().split(/\s+/).filter(Boolean),phrase=words.join(' ')
 const pool=wikiIndex.filter(e=>wikiCat==='all'||e.cat===wikiCat)
 if(!words.length)return pool.filter(e=>wikiCat!=='all'||!['items','mobs','npcs'].includes(e.cat))
 return pool.flatMap(e=>{
  if(!words.every(w=>e.lower.includes(w)||e.near.includes(w)||e.text.includes(w)))return []
  const score=e.lower===phrase||e.x.letter&&phrase==='mine '+e.x.letter.toLowerCase()?0:e.lower.startsWith(phrase)?1:e.lower.includes(' '+phrase)?2:e.lower.includes(phrase)?3:words.every(w=>e.lower.includes(w)||e.near.includes(w))?4:e.text.includes(phrase)?5:6
  return [{e,score}]
 }).sort((a,b)=>a.score-b.score).map(o=>o.e)
}
const wikiLimit=150
function wikiList(){
 const q=$('wikiFind').value.trim(),found=wikiMatches(q),shown=found.slice(0,wikiLimit)
 $('wikiCats').innerHTML=[['all','All'],...wikiSections].map(([id,label])=>'<button data-wikicat="'+id+'" aria-pressed="'+(id===wikiCat)+'">'+(sectionPicture[id]?picture(sectionPicture[id]):'')+label+'</button>').join('')
 const row=e=>'<a href="#wiki/'+e.key+'"'+(e.key===wikiKey?' aria-current="page"':'')+'>'+picture(e.key)+'<span>'+esc(e.name)+'<small>'+(q&&wikiCat==='all'?singular[e.cat]+(e.sub?' · ':''):'')+esc(e.sub)+'</small></span></a>'
 const grouped=!q&&wikiCat==='all'
 $('wikiList').innerHTML=(grouped?wikiSections.map(([id,label])=>{
  const rows=found.filter(e=>e.cat===id)
  return rows.length?'<h3>'+label+'</h3>'+rows.map(row).join(''):''
 }).join('')+'<p>Pick Items, Mobs or Characters above to browse those, or search.</p>':shown.map(row).join(''))
 +(!found.length?'<p>Nothing matches “'+esc(q)+'”'+(wikiCat==='all'?'.':' in '+sectionLabel[wikiCat]+'. <button class="link" data-wikicat="all">Search everything</button>')+'</p>':!grouped&&found.length>wikiLimit?'<p>Showing '+wikiLimit+' of '+num(found.length)+'. Type to narrow it down.</p>':'')
 $('wikiCount').textContent=q?num(found.length)+(found.length===1?' result':' results'):''
 $('wikiList').querySelector('[aria-current]')?.scrollIntoView({block:'nearest'})
 if(!wikiKey)$('wikiList').scrollTop=0
}

const part=(title,body,cls='')=>body?'<section class="'+cls+'"><h3>'+title+'</h3>'+body+'</section>':''
const bullets=xs=>xs?.length?'<ul>'+xs.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':''
const formulas=xs=>xs.map(f=>'<code class="formula">'+esc(f)+'</code>').join('')
const facts=rows=>'<dl class="facts">'+rows.filter(r=>r&&r[1]!=null&&r[1]!=='').map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'
// "Shard Bomb", "8 Basic Thread" and lists of those link to their entries. Everything else is plain text.
const cellLink=(v,plain)=>{
 if(typeof v!=='string'||!v)return
 if(wikiNames.has(v))return wikiLink(wikiNames.get(v),v)
 if(plain)return
 const parts=v.split(', ').map(p=>{const [,n,name,end]=p.match(/^((?:\d[\d,.]*(?: to \d[\d,.]*)?(?: [×x])? )?)(.+?)((?: \++)?)$/)||[];return name&&wikiNames.has(name)?esc(n)+wikiLink(wikiNames.get(name),name)+esc(end):null})
 return parts.some(Boolean)?parts.map((p,i)=>p||esc(v.split(', ')[i])).join(', '):undefined
}
const longTable=30
function wikiTable(cols,rows,link=true){
 const right=cols.map((_,i)=>rows.every(r=>typeof r[i]==='number'||r[i]===''||/^[+−-]?[\d.,]+[%x]?$/.test(r[i])))
 return '<div class="scroll'+(rows.length>longTable?' long" tabindex="0':'')+'"><table><thead><tr>'+cols.map((c,i)=>'<th scope="col"'+(right[i]?' class="num"':'')+'>'+c+'</th>').join('')+'</tr></thead><tbody>'
 +rows.map(r=>'<tr>'+r.map((v,i)=>'<td'+(right[i]?' class="num"':'')+'>'+(typeof v==='string'&&v.startsWith('<a ')?v:link&&!(/^(Pickaxe|Hammer|Skin)$/.test(cols[i])&&/^blocks\//.test(wikiNames.get(v)||''))&&cellLink(v)||(v===''?'<span class="none">·</span>':esc(num(v))))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
}
// Tables that shorten the name of an item in their first column.
const slug=v=>v.toLowerCase().replace(/'/g,'').replace(/[^a-z]+/g,'_')
const tableItem={bombs:v=>'bomb_'+slug(v)+'_bomb',maps:v=>'treasure_'+slug(v),shardBags:v=>slug(v)+'_shard_bag',contracts:v=>slug(v)+'_mining_contract'}
const namedTable=id=>{const [title,,cols,rows]=WIKI.tables[id],item=tableItem[id];return part(title,wikiTable(cols,item?rows.map(([v,...r])=>[wikiLink('items/'+item(v),v),...r]):rows))}

const curveOf=s=>Array.from({length:100},(_,i)=>s.derived?derivedStat(s,i+1):wikiValue(s,i+1))
const grows=s=>s.fixed==null
// One stat over all 100 levels. Move over it to read a level, click to choose it.
function curve(s,level){
 const v=curveOf(s),hi=Math.max(...v),w=640,h=150,top=10,bottom=126,left=2,right=w-2
 const x=l=>left+(l-1)/99*(right-left),y=n=>bottom-n/hi*(bottom-top)
 const path=v.map((n,i)=>(i?'L':'M')+x(i+1).toFixed(1)+' '+y(n).toFixed(1)).join('')
 return '<div class="curve" data-curve><svg viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none" role="img" aria-label="'+esc(s.name)+' from level 1 to 100. The table has the same numbers.">'
 +[top,(top+bottom)/2,bottom].map(q=>'<path class="grid" d="M0 '+q+'H'+w+'"/>').join('')+'<path class="area" d="'+path+'L'+right+' '+bottom+'L'+left+' '+bottom+'Z"/><path class="trace" d="'+path+'"/></svg>'
 +'<i class="cross"></i><i class="dot"></i><span class="hi'+(v[0]>v[99]?' far':'')+'">'+shownStat(s,v[0]>v[99]?1:100)+'</span><span class="lo">0</span><output></output>'
 +'<div class="ticks">'+[1,25,50,75,100].map(l=>'<span style="left:'+(l-1)/99*100+'%">'+l+'</span>').join('')+'</div></div>'
}
function drawCross(box,s,level,pinned){
 const v=curveOf(s),hi=Math.max(...v),at=(level-1)/99*100,top=126-v[level-1]/hi*116
 box.querySelector('.cross').style.left=box.querySelector('.dot').style.left=at+'%'
 box.querySelector('.dot').style.top=top+'px'
 const out=box.querySelector('output')
 out.innerHTML='<b>'+shownStat(s,level)+'</b> level '+level
 out.style.left=at+'%';out.style.transform='translateX('+(at<12?0:at>88?-100:-50)+'%)'
}
const costTo=(e,from,to)=>wikiCost(WIKI.rules.price,e.tier,from,to,slotsOf(e.id))
function levelTable(e,l){
 const cols=wikiBreakpoints,main=e.stats.filter(grows)
 const mark=c=>c===l?' class="num here"':' class="num"'
 return '<div class="scroll"><table class="scaling"><thead><tr><th scope="col">Level</th><th scope="col" class="num you">'+l+'</th>'+cols.map(c=>'<th scope="col"'+mark(c)+'>'+c+'</th>').join('')+'</tr></thead><tbody>'
 +main.map(s=>'<tr id="stat-'+s.id+'"'+(s.id===wikiStat?' class="target"':'')+'><th scope="row">'+(main.length>1?'<button class="link" data-curvestat="'+s.id+'">'+esc(s.name)+'</button>':esc(s.name))+'<code>'+esc(s.formula)+'</code></th><td class="num you">'+shownStat(s,l)+'</td>'+cols.map(c=>'<td'+mark(c)+'>'+shownStat(s,c).replace(/ .*/,'')+'</td>').join('')+'</tr>').join('')
 +'<tr><th scope="row">Shards in total<code>All levels added up'+(slotsOf(e.id)?', at your price with '+slotText(slotsOf(e.id))+' open':', no mutation slots open')+'</code></th><td class="num you">'+num(costTo(e,0,l))+'</td>'+cols.map(c=>'<td'+mark(c)+'>'+shortNum(costTo(e,0,c))+'</td>').join('')+'</tr></tbody></table></div>'
}
const shortNum=n=>n>=999500?+(n/1e6).toFixed(2)+'M':n>=1e4?Math.round(n/1e3)+'k':n>=1e3?+(n/1e3).toFixed(1)+'k':String(n)
const chosenLevel=e=>wikiLevel??Math.max(1,lv(e.name))
function levelPick(e){
 const l=chosenLevel(e),own=state.lv[e.name]
 const origin=own>0?'You recorded level '+own+' in your library.':own===0?'You marked this one as not owned.':'No level recorded yet, so this starts at your base level of '+state.level+'.'
 return '<div class="levelPick"><label class="inline">Level<input id="wikiLevel" type="number" min="1" max="100" value="'+l+'"></label><input id="wikiSlide" type="range" min="1" max="100" value="'+l+'" aria-label="Level"><p>'+origin+'</p></div>'
}
function levelPart(e){
 const l=chosenLevel(e),main=e.stats.filter(grows),shown=main.find(s=>s.id===wikiStat)||main[0],next=Math.min(100,(Math.floor(l/10)+1)*10)
 return levelTable(e,l)
 +(l<100?'<p class="note">Level '+l+' to '+next+' costs '+num(costTo(e,l,next))+' shards'+(next<100?'. Level '+l+' to 100 costs '+num(costTo(e,l,100)):'')+'. '+wikiLink('topic/enchanting','How prices work')+'</p>':'')
 +(main.length?'<h4>'+esc(shown.name)+' by level</h4>'+curve(shown,l):'')
}
function enchantEntry(e){
 const fixed=e.stats.filter(s=>!grows(s)),note=scoringNotes[e.name]
 const people=(xs,empty)=>xs.length?'<ul class="pairs">'+xs.map(p=>'<li>'+wikiLink('enchants/'+p.id)+'<span>'+esc(p.why)+'</span></li>').join('')+'</ul>':empty
 return facts([['Unlocks at','Prestige '+e.prestige+', rank '+e.rank],['Weight',e.weight],['Price tier',e.tier],['Tags',e.tags.join(', ')],...fixed.map(s=>[esc(s.name),esc(shownStat(s,1))]),
  e.crumble!=null&&['Crumble rating',e.crumble+(e.crumble===0?' (nothing is lost)':' of 10')],
  e.explosion&&['Blocks in solid rock',num(e.explosion.blocks[0])+' at level 1, '+num(e.explosion.blocks[1])+' at 100'],
  e.explosion&&['Per 1,000 hits',num(e.explosion.per1000[0])+' at level 1, '+num(e.explosion.per1000[1])+' at 100']])
 +part('At your level',levelPick(e)+'<div id="levelPart">'+levelPart(e)+'</div>')
 +part('How it works',bullets(e.mechanics))+part('Getting more out of it',bullets(e.tips))
 +'<div class="two">'+part('Works well with',people(e.partners,'<p>The wiki lists no partners.</p>'))+part('Does not work with',people(e.clashes,'<p>The wiki lists no clashes.</p>'))+'</div>'
 +part('Where it is limited',bullets(e.mines))
 +(note?part('How this app counts it','<p>'+esc(note)+'</p>','counts'):'')
 +part('Mutations',e.mutations.length?wikiTable(['Mutation','Slots','Effect'],e.mutations.map(m=>[m.name,m.slots,m.effect]),false)+'<p class="note">The simulation uses the ones you marked under <a href="#mutations">Mutations</a>. '+wikiLink('topic/mutations','How mutations work')+'</p>':'')
}
// Drops, best odds first. "1 in 40 to 100" sorts by its first number.
const oddsOf=o=>/^1 in /.test(o)?parseFloat(o.slice(5).replace(/,/g,'')):o==='Always'?0:.5
const dropTable=(head,path,list)=>wikiTable([head,'Odds per kill','Called'],[...list].sort((a,b)=>oddsOf(a[2])-oddsOf(b[2])).map(([id,c,odds])=>[wikiLink(path+'/'+id),odds,WIKI.chances[c]]))
const fromTo=(a,b)=>a===b?num(a):num(a)+' to '+num(b)
const spot=at=>at.join(', ')
const regionLink=r=>wikiLink('regions/'+r.toLowerCase().replace(/ /g,'_'),r)
const wikiEntries={
 enchants:enchantEntry,
 topics:t=>facts(t.facts.map(r=>r.map(esc)))+part(t.formulas.length>1?'Formulas':'Formula',t.formulas.length?formulas(t.formulas):'')+part('How it works',bullets(t.mechanics))+part('Tips',bullets(t.tips))
  +t.tables.map(namedTable).join('')+part('Not published',bullets(t.unknown),'counts')
  +part('Related',t.links.length?'<p class="related">'+t.links.map(k=>wikiLink(k)).join('')+'</p>':''),
 mines:m=>{
  const tiers=['Common','Uncommon','Rare','Ultra Rare'],s=m.schedule,cycle=s&&(s.open+s.closed)*6e4
  const now=Date.now(),since=s&&(now-s.start)%cycle,open=s&&since<s.open*6e4,next=s&&now-since+cycle
  return facts([['Type',m.type],['Region',m.region&&wikiLink('regions/'+m.region.toLowerCase().replace(/ /g,'_'),m.region)],m.prestige&&['Unlocks at','Prestige '+m.prestige],m.average&&['Average block',m.average+' gems'],m.flight&&['Flight stop',m.flight],m.at&&['Coordinates',m.at.join(', ')],
   s&&['Opens','For '+s.open+' minutes, every '+(s.open+s.closed)/60+' hours'],s&&['By that schedule',open?'Open now':'Next on '+new Date(next).toLocaleString([], {weekday:'short',hour:'2-digit',minute:'2-digit'})+', your time']])
  +part('Tips',bullets(m.tips))+part('Blocks',m.blocks.length?wikiTable(['Block','How common','Gems'],m.blocks.map(([id,r])=>{const b=wikiBlock(id);return [b?b.name:nice(id),tiers[r],b?.price?range(b.price):'']})):'')
  +(m.letter?part('How this app counts it','<p>The share of each tier is not published. The app fits the mix so that its average matches the published '+m.average+' gems per block.</p>','counts'):'')
  +part('Related','<p class="related">'+wikiLink('topic/'+m.topic)+'</p>')
 },
 blocks:b=>facts([['Price',b.price?range(b.price)+' gems':'Not on the market'],b.price&&['Midpoint',num(b.average)+' gems'],b.privateMine&&['Private mine','Tier '+b.privateMine.tier+', '+num(b.privateMine.unlock)+' gems to unlock']])
  +part('Found in',b.mines.length?'<p>'+links('mines',b.mines)+'</p>':''),
 pets:p=>facts([['Rarity',WIKI.rarities[p.rarity]],p.lasts&&['Energy lasts',esc(p.lasts)],p.egg&&['Egg',wikiLink('items/'+p.egg)],p.hatchHours&&['Hatches in',p.hatchHours+' hours'],p.same.length&&['Same ability',links('pets',p.same)]])
  +part(esc(p.ability),wikiTable(['Pet level',1,5,10,15,20],[[p.unit==='%'?'Bonus':esc(p.unit||'Value'),...[1,5,10,15,20].map(l=>num(p.values[l-1])+(p.unit==='%'?'%':''))]],false))+part('Related','<p class="related">'+wikiLink('topic/pets')+wikiLink('topic/pet-care')+'</p>'),
 items:i=>facts([['Type',i.kind],['Rarity',WIKI.rarities[i.rarity]],i.sells&&['The Collector pays',num(i.sells)+' gems'],...(i.stats||[]).map(r=>r.map(esc)),
   i.shops&&['Sold by',i.shops.map(([n,price,money,count,needs])=>wikiLink('npcs/'+n)+' for '+num(price)+' '+money+(count>1?' ('+count+' pieces)':'')+(needs?' and '+(cellLink(needs)||esc(needs)):'')).join('<br>')],i.trapped&&['Trapped from',links('mobs',i.trapped)]])
  +(i.special?part('Special attack: '+esc(i.special.name),'<p>'+(i.special.energy?'<b>'+i.special.energy+' energy.</b> ':'')+esc(i.special.does)+'</p>'):'')
  +part('Good to know',bullets(i.tips))+part('How to get it',bullets(i.get))
  +part('Recipe',i.recipe?'<p>'+i.recipe.map(([id,n])=>n+' × '+wikiLink('items/'+id)).join(', ')+(i.makes?'. Makes '+i.makes+'.':'')+'</p>':'')
  +part('Boss reward',i.bosses?wikiTable(['Boss','Odds','Called'],i.bosses.map(([id,c,odds])=>[wikiLink('topic/'+id),odds||'',WIKI.chances[c]||''])):'')
  +part('Dropped by',i.drops?dropTable('Mob','mobs',i.drops):'')
  +part('Found in',i.treasure?'<p>'+i.treasure.map(([id,r])=>wikiLink('items/'+id)+(r?' ('+r+')':'')).join(', ')+'</p>':'')
  +part('Used to make',i.usedIn?'<p>'+links('items',i.usedIn)+'</p>':''),
 mobs:m=>{
  const d=['melee','ranged','magic'].filter(k=>m.defense[k]!=null),low=Math.min(...d.map(k=>m.defense[k])),soft=d.filter(k=>m.defense[k]===low),h=m.hunting
  return facts([['Level',m.level],['Health',num(m.health)],['Damage per hit',m.hit?num(m.hit):'Never attacks'],m.style&&['Attacks with',nice(m.style)],m.against&&m.hit&&['Armor that counts','Your '+m.against+' armor'],m.pierce&&m.hit&&['Pierce rating',num(m.pierce)],
   m.temper&&['Temper',{Aggressive:'Attacks on sight',Reactive:'Fights back when hit',Passive:'Never fights'}[m.temper]||m.temper],m.notices&&['Notices you from',m.notices+' blocks'],m.way&&m.hit&&['Fights',m.way==='Multi'?'In groups':'One at a time'],['Combat XP',num(m.xp)],
   d.length&&['Defense',d.map(k=>nice(k)+' '+m.defense[k]).join(', ')],d.length&&soft.length<d.length&&['Weakest against',soft.map(nice).join(' and ')],['Lives in',m.regions.map(regionLink).join(', ')],m.needs&&['You need','Combat level '+m.needs+' to hurt it']])
  +part('Attacks',m.attacks.length?wikiTable(['Attack','What it does','How to avoid it'],m.attacks.map(a=>[a[0],a[1],a[2]||'']),false):'')
  +part('Tips',bullets(m.tips))
  +part('Drops',m.drops?dropTable('Item','items',m.drops):'')
  +part('By Delve level',m.floors?wikiTable(['Delve level','Level','Health','Damage','Defense','Pierce','XP',...m.drops.map(([id])=>wikiLink('items/'+id))],m.floors):'')
  +part('Trapping it',h?'<p>Hunting level '+h.level+' with '+wikiLink('items/'+h.trap)+(h.bait?', baited with '+h.bait.map(b=>wikiLink('items/'+b)).join(' or '):'')+'. Gives '+fromTo(h.gives[1],h.gives[2])+' × '+wikiLink('items/'+h.gives[0])+' and '+num(h.xp)+' Hunting XP.</p>':'')
  +part('Where to find it',m.camps.length?wikiTable(['Place','Region','Mobs there','Coordinates'],m.camps.map(c=>[c.name===m.name?'Camp':c.name,c.region,[c.count].flat().join(' to '),c.at.map(spot).join('  ·  ')])):'')
 },
 npcs:n=>facts([['Role',esc(n.role)],n.region&&['Region',regionLink(n.region)],n.at&&!n.places&&['Coordinates',spot(n.at)]])
  +part('What they do',n.services.length?'<ul>'+n.services.map(([name,does])=>'<li><b>'+esc(name)+'.</b> '+esc(does||'')+'</li>').join('')+'</ul>':'')
  +part('Tips',bullets(n.tips))
  +part('Sells',n.sells?wikiTable(['Item','Price','Amount'],n.sells.map(([id,price,money,count])=>[wikiLink('items/'+id),num(price)+' '+money,count])):'')
  +part('Places',n.places?wikiTable(['Region','Coordinates'],n.places.map(([where,...at])=>[where,spot(at)])):'')
  +part('Related',n.topics.length?'<p class="related">'+n.topics.map(t=>wikiLink('topic/'+t)).join('')+'</p>':''),
 regions:r=>facts([['Mob levels',r.levels.join(' to ')],r.bosses.length&&['Bosses',esc(r.bosses.join(', '))]])+part('Tips',bullets(r.tips))
  +part('Mines',r.mines.length?'<p>'+links('mines',r.mines)+'</p>':'')+part('Characters',r.npcs.length?'<p>'+links('npcs',r.npcs)+'</p>':'')+part('Mobs',r.mobs.length?'<p>'+links('mobs',r.mobs)+'</p>':'')
  +part('Flight stops',r.flights.length?wikiTable(['Stop','Coordinates'],r.flights.map(([name,...at])=>[name,spot(at)]),false):'')
}
const syncDate=()=>new Date(WIKI.meta.lastSynced+'T12:00').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})
// Every entry of a category as a picture. Currencies and Gear also show the items that belong to them.
const itemsWhere=test=>wikiIndex.filter(e=>e.kind==='items'&&test(e.x))
const groupOf={mines:m=>m.letter?'Mines A to Z':m.type==='Delve'?'Delve':m.type+'s',items:i=>i.kind,npcs:n=>n.region||'No fixed place',mobs:m=>'Level '+(Math.floor(m.level/25)*25||1)+' to '+(Math.floor(m.level/25)*25+24)}
const alsoShow={
 currencies:[['Bags of gems and shards',i=>/^(gem|small_shard|medium_shard|large_shard|giant_shard)_bag$/.test(i.id)],['Boosters',i=>i.kind==='Booster'],["Trader's goods",i=>i.kind==="Trader's Goods"]],
 gear:[['Mine bombs',i=>i.id.startsWith('bomb_')],['Utility items',i=>i.kind==='Utility'],['Treasure maps and contracts',i=>i.kind==='Objective'],['Fruits',i=>/^fruit_(?!golden)/.test(i.id)]],
 pets:[['Eggs, food and care',i=>i.kind==='Pet']]
}
const tile=e=>'<a class="shot" href="#wiki/'+e.key+'">'+(photo(e.key,'loading="lazy"')||picture(e.key))+(e.x.letter?picture(e.key):'')+'<b>'+esc(e.name)+'</b></a>'
function wikiGallery(){
 const q=$('wikiFind').value.trim(),found=wikiMatches(q),groups=new Map,guides=['mines','pets','world'].includes(wikiCat)?'Guides':''
 for(const e of found){const g=e.kind==='topics'?guides:e.kind==='regions'?'Regions':groupOf[wikiCat]?.(e.x)||'';groups.set(g,[...(groups.get(g)||[]),e])}
 const shown=[...groups]
 shown.sort((a,b)=>(a[0]==='Guides')-(b[0]==='Guides'))
 if(wikiCat==='mobs')shown.sort((a,b)=>a[1][0].x.level-b[1][0].x.level)
 if(!q)for(const [title,test] of alsoShow[wikiCat]||[])shown.push([title,itemsWhere(test)])
 return '<h2>'+sectionLabel[wikiCat]+'</h2>'+shown.map(([title,es])=>'<section>'+(title?'<h3>'+esc(title)+'</h3>':'')+'<div class="gallery'+(title!=='Guides'&&es.some(e=>photo(e.key))?' large':'')+'">'+es.map(tile).join('')+'</div></section>').join('')+(found.length?'':'<p>Nothing here matches your search.</p>')
}
function wikiHome(){
 if(wikiCat!=='all')return wikiGallery()
 const m=WIKI.meta,gaps=WIKI.issues.filter(i=>['gap','ambiguous','inferred','derived','mismatch'].includes(i.kind)&&!i.where.startsWith('blocks/'))
 const place=w=>wikiMap.has(w)?wikiLink(w):wikiMap.has('topic/'+w)?wikiLink('topic/'+w):esc(nice(w))
 const start=['how-procs-work','turbo','enchanting','shards-and-gems','selling','mutations','ranks','pickaxes']
 return '<h2>Everything the wiki knows, inside the app</h2><p class="lead">Search above or pick an entry. The builder, explorer and hover cards use the same numbers you see here.</p>'
 +part('Start here','<ul class="pairs">'+start.map(id=>'<li>'+wikiLink('topic/'+id)+'<span>'+esc(wikiMap.get('topic/'+id).x.summary)+'</span></li>').join('')+'</ul>')
 +part('Every formula in one place',WIKI.topics.filter(t=>t.formulas.length).map(t=>'<div class="formulaRow">'+wikiLink('topic/'+t.id)+'<div>'+formulas(t.formulas)+'</div></div>').join(''))
 +part('Where this comes from','<p>'+num(m.pages.read)+' pages from the official wiki, last checked against the live site on '+syncDate()+'. '+(m.pages.failed||m.pages.brokenLinks?m.pages.failed+' pages failed and '+m.pages.brokenLinks+' links are broken.':'No pages were missing and no links were broken.')+' The numbers are the wiki’s. The explanations are written for this app.</p>'
  +'<details><summary>What the wiki leaves open, and what the app does about it ('+gaps.length+')</summary>'+gaps.map(i=>'<div class="entry"><b>'+place(i.where)+'</b><p>'+esc(i.what)+' '+esc(i.handling)+'</p></div>').join('')+'</details>')
}
function wikiEntry(){
 const e=wikiMap.get(wikiKey),box=$('wikiEntry')
 $('wiki').classList.toggle('open',!!e)
 $('wiki').classList.toggle('browse',!e&&wikiCat!=='all')
 if(!e){box.innerHTML=(wikiKey?'<p class="warn">There is no entry called '+esc(nice(wikiKey.split('/').pop()))+'.</p>':'')+wikiHome();return}
 const from=cameFrom&&pages[cameFrom]
 box.innerHTML='<div class="crumb">'+(from?'<button class="link" data-page="'+cameFrom+'">Back to '+from[0]+'</button>':'')+'<a class="toList" href="#wiki">All entries</a></div>'
 +'<div class="entryHead">'+(photo(e.key)||picture(e.key))+'<div><div class="line"><h2>'+(e.x.letter?picture(e.key):'')+esc(e.name)+'</h2><button class="link" data-wikicat="'+e.cat+'">'+sectionLabel[e.cat]+'</button></div>'
 +(e.x.summary?'<p class="lead">'+esc(e.x.summary)+'</p>':'')+'</div></div>'+wikiEntries[e.kind](e.x)
 +'<p class="source"><a target="_blank" rel="noopener" href="'+(e.x.url||WIKI.meta.source+'/'+e.key)+'">Read the official page ↗</a> Last checked '+syncDate()+'.</p>'
 wireCurve()
}
function shownCurve(){const e=wikiMap.get(wikiKey)?.x,main=e?.stats?.filter(grows)||[];return main.find(s=>s.id===wikiStat)||main[0]}
addEventListener('blur',()=>document.querySelector('[data-curve]')?.onpointerleave?.())
function wireCurve(){
 const box=$('wikiEntry').querySelector('[data-curve]'),s=shownCurve();if(!box||!s)return
 const chosen=()=>+$('wikiLevel').value,at=e=>{const r=box.getBoundingClientRect();return clamp(1+(e.clientX-r.left)/r.width*99,1,100)}
 drawCross(box,s,chosen())
 box.onpointermove=e=>{if(document.hasFocus())drawCross(box,s,at(e))};box.onpointerleave=()=>drawCross(box,s,chosen());box.onclick=e=>setWikiLevel(at(e))
}
function setWikiLevel(l){
 wikiLevel=clamp(l,1,100);$('wikiLevel').value=$('wikiSlide').value=wikiLevel
 $('levelPart').innerHTML=levelPart(wikiMap.get(wikiKey).x);wireCurve()
}
function openWiki(route=''){
 const [kind,id,stat='']=route.split('/')
 const key=id?kind+'/'+id:kind
 if(key!==wikiKey)wikiLevel=null
 wikiKey=key;wikiStat=stat
 // Following a link out of the current filter moves the filter along.
 const e=wikiMap.get(key)
 if(e&&wikiCat!=='all'&&e.cat!==wikiCat)wikiCat=e.cat
 wikiList();wikiEntry()
 if(stat)$('stat-'+stat)?.scrollIntoView({block:'center'})
}
function initWiki(){
 $('wikiFind').oninput=()=>{wikiList();if(!wikiKey&&wikiCat!=='all')wikiEntry()}
 $('wikiFind').onkeydown=e=>{if(e.key==='Enter')$('wikiList').querySelector('a')?.click()}
 $('wiki').addEventListener('click',e=>{
  const b=e.target.closest('button'),d=b?.dataset;if(!d)return
  if(d.wikicat){wikiCat=d.wikicat;wikiList();$('wikiCats').querySelector('[aria-pressed=true]').focus();if(wikiKey)location.hash='wiki';else{wikiEntry();scrollTo(0,0)}$('wikiList').scrollTop=0}
  if(d.curvestat){wikiStat=d.curvestat;setWikiLevel($('wikiLevel').value)}
 })
 $('wikiEntry').addEventListener('input',e=>{if(e.target.id==='wikiSlide')setWikiLevel(e.target.value)})
 $('wikiEntry').addEventListener('change',e=>{if(e.target.id==='wikiLevel')setWikiLevel(e.target.value)})
}
