// Display-only aggregates. Fixed illustration rate, never a market quote.
const start=Date.UTC(2026,11,19)
const dayMs=86400000
export const demoCentsPerSol=10000
const capCents=1000000
const lamportsPerCent=1e9/demoCentsPerSol

export function demoMetrics(now:number,range='All'){
 const end=Math.floor((now-start)/dayMs)
 const first=end-({'24H':1,'7D':7,'30D':30}[range]??Infinity)+1
 const routed:{day:string;n:number}[]=[],activity:{day:string;n:number}[]=[]
 let remaining=capCents,volume=0,rewards=0,count=0,today=0,creators=0,tokens=0
 for(let i=0;i<=end&&remaining>0;i++){
  const tips=2+(i*5%7)%4
  const cents=Math.min(remaining,tips*(110+i*37%131))
  remaining-=cents
  const collected=Math.min(remaining,175+i*29%201)
  remaining-=collected
  if(i<first)continue
  const day=new Date(start+i*dayMs).toISOString().slice(0,10)
  const amount=cents*lamportsPerCent
  const launches=1+(i*7%5)%3
  volume+=amount
  rewards+=collected*lamportsPerCent
  count+=tips
  if(i===end)today=tips
  creators+=i%3===0?2:1
  tokens+=launches
  routed.push({day,n:amount})
  activity.push({day,n:launches})
 }
 return {volume,rewards,today,creators,tokens,average:count?Math.round(volume/count):0,routed,activity}
}
