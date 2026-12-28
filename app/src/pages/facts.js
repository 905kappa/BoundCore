// The planner's view of the wiki dataset. Every table the builder, explorer and engine use is read from WIKI here.
const enchantById=new Map(WIKI.enchants.map(e=>[e.id,e])),enchantByName=new Map(WIKI.enchants.map(e=>[e.name,e]))
const wikiEnchant=n=>enchantByName.get(n)
const nameOf=id=>enchantById.get(id).name
const statOf=(n,i)=>enchantByName.get(n).stats[i-1]
// Leave the unit out where the stat's name already says it, such as "Attuned Blocks 12".
const unitOf=s=>/^[%x]/.test(s.unit)?s.unit:s.unit&&!new RegExp('\\b'+s.unit+'\\b','i').test(s.name)?' '+s.unit:''
const shownStat=(s,l)=>{
 const v=s.derived?derivedStat(s,l):wikiShown(s,l)
 return (typeof v==='number'?v.toLocaleString('en-US',{maximumFractionDigits:3}):v)+unitOf(s)
}
// X Mine is the only enchant with a stat worked out from two others.
const derivedStat=(s,l)=>{const [length,depth]=enchantById.get('x_mine').stats;return (28*wikiValue(length,l)-35)*wikiValue(depth,l)}
const data=WIKI.enchants.map(e=>({id:e.id,name:e.name,tier:e.tier,tags:e.tags,p:e.prestige,rank:e.rank,weight:e.weight,url:e.url,stats:e.stats}))
const effects=Object.fromEntries(WIKI.enchants.map(e=>[e.name,e.summary]))
const priceBands=Object.fromEntries(WIKI.blocks.filter(b=>b.price).map(b=>[b.id,b.price]))
const special=new Set(WIKI.rules.special)
// A to Z by letter, plus the Millennium Mine, which has its own rules.
const mineData={},mineAverages={}
for(const m of WIKI.mines){
 if(m.letter)mineAverages[m.letter]=m.average
 if(m.letter||m.id==='millennium_mine')mineData[m.letter||'MILLENNIUM_MINE']=[m.name,m.blocks]
}
// Rewind helps the enchants that name it as a partner, and the ones it names itself.
const repeats=WIKI.rules.repeatable.map(nameOf)
const barHits=WIKI.tables.turbo[3].map(r=>r[4])
// Extra blocks per activation at level 1 and 100.
const blocks=Object.fromEntries(WIKI.enchants.filter(e=>e.explosion).map(e=>[e.name,e.explosion.blocks]))
const capacities=(()=>{
 const by=new Map()
 for(const r of WIKI.tables.pickaxes[3])by.set(r[3],[...(by.get(r[3])||[]),r[0]+(r[0]==='Carnelian'?' (unavailable)':'')])
 return [...by].sort((a,b)=>(a[0]||999)-(b[0]||999)).map(([w,n])=>[w,n.join(', ')])
})()
