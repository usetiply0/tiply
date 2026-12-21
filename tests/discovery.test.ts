import test from 'node:test'
import assert from 'node:assert/strict'
import {cid,discoveryCache,validMint,decodeLaunch} from '../server/discovery.ts'
import {PublicKey} from '@solana/web3.js'
test('Missing and invalid contract configuration stays empty',()=>{
 for(const input of [undefined,'null','undefined','',PublicKey.default.toBase58(),'bad-address'])assert.equal(validMint(input),null)
 assert.equal(validMint('So11111111111111111111111111111111111111112'),'So11111111111111111111111111111111111111112')
})
test('Metadata may supply a CID, never a fetch destination',()=>{
 for(const url of ['javascript:alert(1)','http://localhost/','ipfs://../../','data:,','https://ipfs.io/ipfs/bad'])assert.equal(cid(url),null)
 const path='QmdgAcM4JjvSyUQe7vB9F2WwV7hek8eDd58AHYGL7GZQ6R'
 assert.equal(cid('ipfs://'+path),path)
 assert.equal(cid('https://ipfs.io/ipfs/'+path),path)
 assert.throws(()=>decodeLaunch({meta:{err:true}},''))
})
test('Deduplicate concurrent upstream work, cache and preserve timestamp on failure',async()=>{
 let clock=10,calls=0
 const get=discoveryCache(async()=>{calls++;if(calls>1)throw Error();return {fresh:[],partial:false}},()=>clock)
 const [a,b]=await Promise.all([get(),get()])
 assert.equal(a,b);await get();assert.equal(calls,1)
 clock+=12000
 const fail=await get();assert.equal(calls,2);assert.equal(fail.state,'unavailable');assert.equal(fail.updated,10);assert.deepEqual(fail.coins,[])
})
test('Initial upstream outage does not create listings',async()=>{
 const get=discoveryCache(async()=>{throw Error()})
 const r=await get()
 assert.equal(r.updated,null);assert.equal(r.state,'unavailable');assert.deepEqual(r.coins,[])
})
