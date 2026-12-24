import {test} from 'node:test'
import assert from 'node:assert/strict'
import {demoMetrics,demoCentsPerSol} from '../src/demoMetrics.ts'
const day=86400000,start=Date.UTC(2026,11,19)
test('Stable UTC aggregates match chart totals across periods',()=>{
 const now=start+38*day
 for(const [range,n] of [['24H',1],['7D',7],['30D',30],['All',39]] as const){
 const m=demoMetrics(now,range)
 assert.deepEqual(m,demoMetrics(now+day-1,range))
 assert.equal(m.routed.length,n)
 assert.equal(m.volume,m.routed.reduce((a,b)=>a+b.n,0))
 assert.equal(m.tokens,m.activity.reduce((a,b)=>a+b.n,0))
 }
 assert.deepEqual(demoMetrics(now),demoMetrics(now,'All'))
})
test('Daily growth is bounded and both money series combined stop at $10,000',()=>{
 let last=0
 for(let i=0;i<1600;i++){
 const m=demoMetrics(start+i*day)
 const cents=(m.volume+m.rewards)*demoCentsPerSol/1e9
 assert(cents>=last&&cents<=1000000&&cents-last<=1575)
 assert(m.today<=5)
 last=cents
 }
 assert.equal(last,1000000)
 const far=demoMetrics(Date.UTC(2200,0,1))
 assert.equal(far.volume+far.rewards,100e9)
 assert.equal(far.today,0)
})