// Formulas shared by the app, the dataset builder and the checks. Plain globals in the browser, exports in Node.
const wikiLevels=[1,10,25,50,75,100]
const wikiBreakpoints=[1,10,20,30,40,50,60,70,80,90,100]
// The site's level formula. Chance values are stored as fractions, so they are converted to percent here.
function wikiRaw(stat,level){
 if(stat.fixed!=null)return stat.fixed
 if(stat.steps)return stat.steps.findLast(([from])=>level>=from)[1]
 const v=stat.base+stat.perLevel*(level-1)+stat.everyTen*Math.floor(level/10)
 return stat.as==='chance'?v*100:v
}
// The number the game uses. Counts are rounded down and ticks become seconds.
function wikiValue(stat,level){
 const v=wikiRaw(stat,level)
 if(stat.as==='chance')return Math.min(100,v)
 if(stat.as==='count')return Math.floor(v+1e-9)
 if(stat.as==='ticks')return Math.floor(v+1e-9)/20
 return v
}
// The number as the wiki prints it.
function wikiShown(stat,level){
 const v=wikiValue(stat,level),round=d=>Math.round(v*10**d+1e-6)/10**d
 if(typeof v==='string')return v
 if(stat.fixed!=null||stat.steps||stat.as==='count')return round(3)
 if(stat.as==='chance'||stat.as==='percent')return round(v>=10?1:v>=1?2:3)
 return round(stat.as==='one'?1:2)
}
const wikiPriceMemo={}
// Exact shard price of one level. Tier is 1 to 3, slots is the number of open mutation slots.
function wikiPrice(rule,tier,level,slots=0){
 const key=[tier,level,slots].join()
 if(wikiPriceMemo[key])return wikiPriceMemo[key]
 const d=m=>((m-1)/(rule.max-1))**rule.shape,first=rule.first[tier-1]
 let sum=0
 for(let m=1;m<=rule.max;m++)sum+=d(m)
 const slope=(rule.total[tier-1]-rule.max*first)/sum
 return wikiPriceMemo[key]=Math.max(1,Math.round((first+slope*d(level))*(1+rule.escalation)**slots/rule.step))*rule.step
}
// Shards needed to go from one level to another. From 0 includes buying the enchant.
function wikiCost(rule,tier,from,to,slots=0){
 let sum=0
 for(let l=from+1;l<=to;l++)sum+=wikiPrice(rule,tier,l,slots)
 return sum
}
if(typeof module!=='undefined')module.exports={wikiLevels,wikiBreakpoints,wikiRaw,wikiValue,wikiShown,wikiPrice,wikiCost}
