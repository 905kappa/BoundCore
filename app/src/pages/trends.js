// Finds patterns in the saved prices. Pure functions, no page access, so `node trends.test.cjs` can check them on made-up markets.
// A pattern is only returned when chance alone would show it in fewer than 1 in 300 tries, with and without the newest reading or day.
const trendRules={
 width:6,        // blocks whose range spans fewer gems than this have too few prices to compare
 memoryReadings:8,days:10,together:8,chance:.003,rounds:1999,
 maxReadings:240,// the newest readings used to measure how fast prices move
 bias:.08,hour:.08,link:.15 // smallest effects worth telling, as a share of the range (link: average correlation)
}
function marketTrends(history,ranges,rules=trendRules){
 const DAY=864e5
 let seed=20261226
 const random=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length
 const used=ranges.map((r,i)=>r&&r[1]-r[0]>=rules.width?i:-1).filter(i=>i>=0)
 // Where each price sits in its range: 0 is the lowest, 1 the highest. Prices outside the range are misread or from before a game change.
 let outside=0
 const place=(v,i)=>{const r=ranges[i];if(!(v>0)||!r)return null;if(v<r[0]||v>r[1]){outside++;return null}return (v-r[0])/(r[1]-r[0])}
 const rows=history.map(o=>({t:o.time,x:used.map(i=>place(o.values[i],i))})).filter(r=>r.x.filter(v=>v!=null).length>=used.length/2).sort((a,b)=>a.t-b.t)
  .filter((r,k,all)=>!k||r.x.some((v,i)=>v!==all[k-1].x[i])) // the same screenshot saved twice
 const localDay=t=>{const d=new Date(t);return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/DAY)}
 const out={readings:rows.length,days:new Set(rows.map(r=>localDay(r.t))).size,outside,used,memory:null,usual:[],hours:[],together:null}

 // ── How long does a price last? ──
 // Readings close in time should look more alike than readings far apart. Shuffling the readings shows what chance would give.
 function linked(list){
  const n=list.length,far=[],gap=[]
  for(let a=0;a<n;a++)for(let b=a+1;b<n;b++){
   let s=0,k=0
   for(let i=0;i<used.length;i++){const p=list[a].x[i],q=list[b].x[i];if(p!=null&&q!=null){s+=(p-q)**2;k++}}
   far[a*n+b]=far[b*n+a]=k?s/k:0;gap.push([a,b,Math.log(Math.max(1,(list[b].t-list[a].t)/6e4))])
  }
  const m=mean(gap.map(g=>g[2]));for(const g of gap)g[2]-=m
  const score=o=>{let s=0;for(const [a,b,g] of gap)s+=g*far[o[a]*n+o[b]];return s}
  const order=list.map((_,i)=>i),real=score(order),rounds=n>80?Math.min(499,rules.rounds):rules.rounds
  let beat=0
  for(let r=0;r<rounds;r++){for(let i=n-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}if(score(order)>=real-1e-12&&++beat>=(rounds+1)*rules.chance)return 1}
  return (beat+1)/(rounds+1)
 }
 // Squared price differences grow with the gap as 1-exp(-gap/T). Wider ranges may take longer, so three rules for that are tried.
 const widths=used.map(i=>ranges[i][1]-ranges[i][0]),middle=30,bins=36
 const binOf=g=>Math.min(bins-1,Math.max(0,Math.round(Math.log(Math.max(1,g/6e4))*3)))
 const steps=48,scale=l=>2*Math.exp(l/steps*Math.log(20000/2)),at=Array.from({length:bins},(_,g)=>Math.exp(g/3)),curves=[]
 // How far a price has moved on after each gap, for every width rule and speed. Worked out once and used by every fit.
 const curve=(power,l)=>curves[power*(steps+1)+l]??=Float64Array.from({length:used.length*bins},(_,k)=>1-Math.exp(-at[k%bins]/(scale(l)*(widths[Math.floor(k/bins)]/middle)**power)))
 function speed(list){
  const sum=used.map(()=>new Float64Array(bins)),num=used.map(()=>new Float64Array(bins))
  for(let a=0;a<list.length;a++)for(let b=a+1;b<list.length;b++){
   const g=binOf(list[b].t-list[a].t)
   for(let i=0;i<used.length;i++){const p=list[a].x[i],q=list[b].x[i];if(p!=null&&q!=null){sum[i][g]+=(p-q)**2;num[i][g]++}}
  }
  // Many far pairs share the same readings, so a bin's weight grows with the square root of its size.
  const cells=[];for(let i=0;i<used.length;i++)for(let g=0;g<bins;g++)if(num[i][g])cells.push([i*bins+g,Math.sqrt(num[i][g]),sum[i][g]/num[i][g]])
  let best={left:Infinity}
  for(const power of [0,1,2])for(let l=0;l<=steps;l++){
   const c=curve(power,l);let fy=0,ff=0,yy=0
   for(const [k,w,y] of cells){const f=c[k];fy+=w*f*y;ff+=w*f*f;yy+=w*y*y}
   const left=yy-fy*fy/ff;if(left<best.left)best={left,T:scale(l),power}
  }
  return best
 }
 const recent=rows.slice(-rules.maxReadings)
 let clusterDays=1
 if(recent.length>=rules.memoryReadings&&linked(recent)<rules.chance&&linked(recent.slice(0,-1))<rules.chance){
  const fit=speed(recent),groups=Math.min(10,recent.length),part=[]
  for(let k=0;k<groups;k++)part.push(Math.log(speed(recent.filter((_,j)=>Math.floor(j*groups/recent.length)!==k)).T))
  const m=mean(part),error=Math.sqrt((groups-1)/groups*part.reduce((s,v)=>s+(v-m)**2,0))+.1
  const half=i=>fit.T*((ranges[i][1]-ranges[i][0])/middle)**fit.power*Math.LN2
  const halves=used.map(half).sort((a,b)=>a-b)
  // Days are only independent once a price has been forgotten, so slow markets get longer blocks of days.
  clusterDays=Math.max(1,Math.min(14,Math.ceil(3*halves.at(-1)/Math.LN2*Math.exp(error)/1440)))
  out.memory={half:Object.fromEntries(used.map(i=>[i,half(i)])),typical:halves[halves.length>>1],factor:Math.exp(2*error),sure:Math.exp(2*error)<=3,perBlock:fit.power>0}
 }

 // ── Patterns that need many days ──
 // Every block of days counts once. Its sign is flipped at random: if a pattern is real, few flips look as strong. The strongest of all
 // candidates is compared each round, so looking at many blocks and hours does not create patterns.
 const groupOf=r=>Math.floor(localDay(r.t)/clusterDays)
 function flips(list){
  const good=list.map(f=>{const y=f.y.filter(v=>v!=null),size=Math.sqrt(y.reduce((s,v)=>s+v*v,0));return y.length>=rules.days&&size>1e-9?{...f,size,n:y.length,avg:mean(y),v:f.y.map(v=>v??0)}:null}).filter(Boolean)
  if(!good.length)return []
  const N=good[0].v.length,sign=new Float64Array(N),beat=good.map(()=>0),real=good.map(f=>Math.abs(f.v.reduce((s,v)=>s+v,0))/f.size)
  for(let r=0;r<rules.rounds;r++){
   for(let c=0;c<N;c++)sign[c]=random()<.5?-1:1
   let top=0;for(const f of good){let s=0;for(let c=0;c<N;c++)s+=sign[c]*f.v[c];top=Math.max(top,Math.abs(s)/f.size)}
   real.forEach((v,k)=>{if(top>=v-1e-9)beat[k]++})
   if(beat.every(b=>b>=(rules.rounds+1)*rules.chance*2))return [] // chance does as well: nothing here
  }
  return good.map((f,k)=>({...f,p:(beat[k]+1)/(rules.rounds+1)}))
 }
 const slotOf=t=>Math.floor(new Date(t).getHours()/4)
 function longRun(list){
  const keys=[...new Set(list.map(groupOf))],at=new Map(keys.map((k,c)=>[k,c]))
  const average=(pick,test=()=>true)=>{const s=keys.map(()=>[0,0]);for(const r of list){if(!test(r))continue;const v=pick(r);if(v==null)continue;const c=s[at.get(groupOf(r))];c[0]+=v;c[1]++}return s.map(([a,n])=>n?a/n:null)}
  const centre=used.map((_,i)=>{const y=average(r=>r.x[i]).filter(v=>v!=null);return y.length?mean(y):.5})
  const usual=flips(used.map((id,i)=>({id,y:average(r=>r.x[i]==null?null:r.x[i]-.5)})))
  const all=r=>{const v=r.x.map((x,i)=>x==null?null:x-centre[i]).filter(x=>x!=null);return v.length?mean(v):null}
  const slots=[0,1,2,3,4,5].filter(s=>new Set(list.filter(r=>slotOf(r.t)===s).map(groupOf)).size>=rules.days)
  const hours=slots.length<2?[]:flips(slots.flatMap(s=>[{id:-1,slot:s,y:average(all,r=>slotOf(r.t)===s)},...used.map((id,i)=>({id,slot:s,y:average(r=>r.x[i]==null?null:r.x[i]-centre[i],r=>slotOf(r.t)===s)}))]))
  // Do expensive blocks rise and fall together? Flipping each block on its own shows how much their average would move by chance.
  let together=null
  if(keys.length>=rules.together){
   const z=used.map((_,i)=>{const y=average(r=>r.x[i]),k=y.filter(v=>v!=null),m=mean(k.length?k:[0]),s=Math.sqrt(mean(k.length?k.map(v=>(v-m)**2):[0]))||1;return y.map(v=>v==null?0:(v-m)/s)})
   const swing=draw=>{let s=0;for(let c=0;c<keys.length;c++){let a=0;for(let i=0;i<z.length;i++)a+=draw?(random()<.5?-z[i][c]:z[i][c]):z[i][c];s+=a*a}return s/keys.length/z.length}
   const real=swing(false);let beat=0;for(let r=0;r<999;r++)if(swing(true)>=real&&++beat>=3)break
   together={p:(beat+1)/1000,link:(real-1)/(z.length-1)}
  }
  return {usual,hours,together,slots,groups:keys.length}
 }
 const now=longRun(rows),lastGroup=rows.length?groupOf(rows.at(-1)):0
 out.groups=now.groups;out.clusterDays=clusterDays;out.slots=now.slots
 out.slotDays=[0,1,2,3,4,5].map(s=>new Set(rows.filter(r=>slotOf(r.t)===s).map(groupOf)).size)
 const passes=(f,size)=>f&&f.p<rules.chance&&size
 if([...now.usual,...now.hours].some(f=>f.p<rules.chance)||now.together?.p<rules.chance){
  const before=longRun(rows.filter(r=>groupOf(r)!==lastGroup))
  const again=(list,f)=>list.find(o=>o.id===f.id&&o.slot===f.slot)?.p<rules.chance*2
  out.usual=now.usual.filter(f=>passes(f,Math.abs(f.avg)>=rules.bias)&&again(before.usual,f)).map(f=>({id:f.id,avg:f.avg,days:f.n,p:f.p})).sort((a,b)=>Math.abs(b.avg)-Math.abs(a.avg))
  out.hours=now.hours.filter(f=>passes(f,Math.abs(f.avg)>=rules.hour)&&again(before.hours,f)).map(f=>({id:f.id,slot:f.slot,avg:f.avg,days:f.n,p:f.p})).sort((a,b)=>(a.id<0?-1:0)-(b.id<0?-1:0)||Math.abs(b.avg)-Math.abs(a.avg))
  // If everything is higher at some hours, averages mostly show when you took your screenshots.
  if(out.hours.some(f=>f.id<0))out.usual=[]
  if(passes(now.together,now.together?.link>=rules.link)&&before.together?.p<rules.chance)out.together={link:now.together.link,groups:now.groups}
 }
 return out
}
if(typeof module!=='undefined')module.exports={marketTrends,trendRules}
