const clamp=(v,min,max)=>Math.min(max,Math.max(min,Math.round(+v||0)))
// One stat of an enchant at any level, straight from the wiki formula. i counts from 1.
function value(n,l,i){
 const s=statOf(n,i),v=s.derived?derivedStat(s,l):wikiValue(s,l)
 return +parseFloat(v).toFixed(6)
}
const stat=(n,l,k)=>shownStat(get(n).stats.find(s=>s.name===k)||get(n).stats[0],+l)
