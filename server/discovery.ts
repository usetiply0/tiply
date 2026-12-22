import {PUMP_SDK} from '@pump-fun/pump-sdk'
import bs58 from 'bs58'
import {PublicKey} from '@solana/web3.js'
import {z} from 'zod'
import {pump} from '../src/model.ts'
import {mergeCoins,type CoinListing,type Discovery} from '../src/discovery.ts'
import {mainnet} from './chain.ts'

const authority='TSLvdd1pWpHVjahSpsvCXUbgwsL3JAcvokwaKt1eokM'
const endpoint=process.env.SOLANA_RPC_URL||'https://api.mainnet-beta.solana.com'
const gateway='https://pump.mypinata.cloud/ipfs/'
const backup='https://ipfs.filebase.io/ipfs/'
export function validMint(value?:string){
 try{const s=value?.trim();return s&&s!==PublicKey.default.toString()&&new PublicKey(s).toString()===s?s:null}catch{return null}
}
export function cid(uri:unknown){
 if(typeof uri!=='string')return null
 const s=uri.match(/^(?:ipfs:\/\/(?:ipfs\/)?|https:\/\/[\w.-]+\/ipfs\/)(Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]{45,110})(?:[?#].*)?$/)
 return s?.[1]||null
}
const metadata=new Map<string,string>()
const images=new Map<string,{until:number;task:Promise<string|null>}>()
export const metadataPath=(mint:string)=>metadata.get(mint)
export function imageFor(mint:string,saved?:string){
 const path=metadata.get(mint)??saved
 if(!path)return Promise.resolve(null)
 const cached=images.get(path)
 if(cached&&cached.until>Date.now())return cached.task
 const task=(async()=>{
 for(const origin of [gateway,backup]){
 try{
 const r=await fetch(origin+path,{signal:AbortSignal.timeout(3500),redirect:'error'})
 if(!r.ok||!r.body)continue
 let body=''
 const reader=r.body.getReader()
 while(true){const {value,done}=await reader.read();if(done)break;body+=Buffer.from(value).toString();if(body.length>65536){await reader.cancel();throw Error()}}
 const image=cid(JSON.parse(body)?.image)
 if(image)return image
 }catch{continue}
 }
 return null
 })()
 if(images.size>=240)images.delete(images.keys().next().value!)
 images.set(path,{until:Date.now()+120000,task})
 return task
}
class Limited extends Error{}
async function rpc(method:string,params:unknown[]){
 const r=await fetch(endpoint,{method:'POST',signal:AbortSignal.timeout(4300),headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})
 if(r.status===429)throw new Limited()
 if(!r.ok)throw Error()
 const body=await r.json()
 if(body.error?.code===429)throw new Limited()
 if(!body.result)throw Error()
 return body.result as unknown
}
const transaction=z.object({
 blockTime:z.number().int().positive(),
 transaction:z.object({signatures:z.array(z.string()),message:z.object({accountKeys:z.array(z.string())})}),
 meta:z.object({err:z.null(),loadedAddresses:z.object({writable:z.array(z.string()),readonly:z.array(z.string())}).optional(),innerInstructions:z.array(z.object({instructions:z.array(z.object({programIdIndex:z.number().int(),data:z.string()}))}))})
})
const clean=(s:string)=>s.replace(/[\p{Cc}\p{Cf}<>]/gu,'').trim()
export function decodeLaunch(input:unknown,signature:string):CoinListing[]{
 const t=transaction.parse(input),created=t.blockTime*1000
 if(t.transaction.signatures[0]!==signature||created>Date.now()+60000)return []
 const loaded=t.meta.loadedAddresses
 const keys=[...t.transaction.message.accountKeys,...(loaded?.writable||[]),...(loaded?.readonly||[])]
 if(!keys.includes(authority))return []
 const coins:CoinListing[]=[]
 for(const {instructions} of t.meta.innerInstructions)for(const ix of instructions){
 if(keys[ix.programIdIndex]!==pump||ix.data.length>2200)continue
 try{
 const bytes=Buffer.from(bs58.decode(ix.data))
 // Anchor event CPI discriminator followed by Pump's CreateEvent discriminator.
 if(bytes.subarray(0,16).toString('hex')!=='e445a52e51cb9a1d1b72a94ddeeb6376')continue
 const e=PUMP_SDK.decodeCreateEventBc(bytes.subarray(16))
 const name=clean(e.name),symbol=clean(e.symbol),mint=validMint(e.mint.toBase58()),creator=validMint(e.creator.toBase58()),path=cid(e.uri)
 if(!mint||!creator||!keys.includes(mint)||!name||!symbol||name.length>64||symbol.length>24)continue
 if(path)metadata.set(mint,path)
 coins.push({mint,creator,name,symbol,created,image:path?'/api/art/'+mint:null})
 }catch{continue}
 }
 return coins
}
async function readPump(){
 await mainnet()
 const sigs=z.array(z.object({signature:z.string().min(80).max(90),err:z.unknown()})).parse(await rpc('getSignaturesForAddress',[authority,{limit:18,commitment:'confirmed'}]))
 const batch=sigs.filter(s=>s.err===null).slice(0,12)
 const results:PromiseSettledResult<CoinListing[]>[]=[]
 for(let i=0;i<batch.length;i+=6){
 results.push(...await Promise.allSettled(batch.slice(i,i+6).map(async s=>decodeLaunch(await rpc('getTransaction',[s.signature,{encoding:'json',maxSupportedTransactionVersion:1,commitment:'confirmed'}]),s.signature))))
 if(results.some(r=>r.status==='rejected'&&r.reason instanceof Limited))break
 }
 const fresh=results.flatMap(r=>r.status==='fulfilled'?r.value:[])
 if(!fresh.length)throw results.some(r=>r.status==='rejected'&&r.reason instanceof Limited)?new Limited():Error()
 if(fresh.every(c=>Date.now()-c.created>300000))throw Error('Stale response')
 return {fresh,partial:results.some(r=>r.status==='rejected')||Date.now()-fresh[0].created>120000}
}
export function discoveryCache(load=readPump,clock=Date.now){
 let data:Discovery={coins:[],updated:null,state:'unavailable',retry:0},next=0,flight:Promise<Discovery>|undefined
 return function get(){
 if(flight)return flight
 if(clock()<next)return Promise.resolve({...data,retry:next-clock()})
 flight=load().then(({fresh,partial})=>{
 const coins=mergeCoins(data.coins,fresh)
 data={coins,updated:clock(),state:partial?'partial':'ready',retry:10000}
 for(const key of metadata.keys())if(!coins.some(c=>c.mint===key))metadata.delete(key)
 }).catch(e=>{data={...data,state:e instanceof Limited?'limited':'unavailable',retry:e instanceof Limited?30000:10000}})
 .then(()=>{next=clock()+data.retry;flight=undefined;return data})
 return flight
 }
}
export const discovery=discoveryCache()

