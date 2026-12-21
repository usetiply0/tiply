import { Connection,PublicKey,TransactionMessage,VersionedTransaction,SystemProgram,ComputeBudgetProgram, type TransactionInstruction,type VersionedTransactionResponse } from '@solana/web3.js'
import {PUMP_SDK,OnlinePumpSdk} from '@pump-fun/pump-sdk'
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import bs58 from 'bs58'
import {z} from 'zod'
import {network,pump,validX,type Payment,type Prepared,type Draft} from '../src/model.ts'
import {Problem,address,now,random,hash,verifyMessage,type Store} from './store.ts'

const key=(s:string)=>new PublicKey(s)
const connection=new Connection(process.env.SOLANA_RPC_URL||'https://api.mainnet-beta.solana.com',{commitment:'confirmed',disableRetryOnRateLimit:true,fetch:(url,init)=>fetch(url,{...init,signal:AbortSignal.timeout(12000)})})
const sdk=new OnlinePumpSdk(connection)
let checked=0
export async function mainnet(){
 if(now()-checked>45000){
 if(await connection.getGenesisHash()!==network)throw new Problem('The configured RPC is not Solana mainnet. Signing is blocked.',503)
 checked=now()
 }
 return network
}
export async function walletView(wallet:string){
 const k=key(wallet)
 await mainnet()
 const [balance,claimable,history]=await Promise.all([connection.getBalance(k),sdk.getCreatorVaultBalance(k).then(x=>x.toNumber()).catch(()=>null),connection.getSignaturesForAddress(k,{limit:12}).catch(()=>null)])
 return {balance,claimable,history}
}
const money=z.number().int().positive().max(Number.MAX_SAFE_INTEGER)
const pay=z.object({to:address,amount:money}).strict()
const launch=z.object({kind:z.literal('launch'),mint:address,handle:z.string().regex(validX),destination:address,name:z.string().trim().min(1).refine(s=>Buffer.byteLength(s)<=32,'Name exceeds 32 bytes.'),symbol:z.string().regex(/^[A-Z0-9]{1,10}$/),description:z.string().trim().min(1).max(500),image:z.string().max(350000)}).strict()
export const intent=z.discriminatedUnion('kind',[launch,z.object({kind:z.literal('collect')}).strict(),z.object({kind:z.literal('tip'),mint:address,amount:money}).strict(),z.object({kind:z.literal('community'),payments:z.array(pay).min(1).max(6)}).strict(),z.object({kind:z.literal('growth'),payments:z.array(pay).length(1)}).strict()])
type Details={launch?:Omit<Draft,'kind'>&{uri:string};mint?:string;payments:Payment[]}
type Row={id:string;wallet:string;kind:string;wire:string;details:string;expires:number;height:number;signature:string;state:string;reason?:string}
export function readImage(raw:string){
 const match=/^data:image\/(png|jpeg|webp);base64,([a-zA-Z0-9+/]+=*)$/.exec(raw)
 if(!match)throw new Problem('Select a PNG, JPEG or WebP.')
 const [,ext,encoded]=match,bytes=Buffer.from(encoded,'base64')
 const sig=bytes.subarray(0,12).toString('hex')
 if(bytes.length<24||bytes.length>262144||!(ext==='png'?sig.startsWith('89504e470d0a1a0a'):ext==='jpeg'?sig.startsWith('ffd8ff'):sig.startsWith('52494646')&&sig.endsWith('57454250')))throw new Problem('Invalid image or file over 256 KB.')
 return {bytes,ext}
}
function publish(d:Draft,media:string,origin:string){
 if(!origin)throw new Problem('Launch requires a public HTTPS metadata host. Configure PUBLIC_ORIGIN for this server.',503)
 const {bytes,ext}=readImage(d.image)
 const image=origin+'/media/'+hash(bytes)+'.'+ext
 const metadata=JSON.stringify({name:d.name,symbol:d.symbol,description:d.description,image,showName:true,createdOn:origin,twitter:'https://x.com/'+d.handle,properties:{creatorDestination:d.destination,manualTargetBps:200}})
 const uri=origin+'/media/'+hash(metadata)+'.json'
 if(Buffer.byteLength(uri)>200)throw new Problem('Metadata URL exceeds 200 bytes.')
 writeFileSync(join(media,image.split('/').at(-1)!),bytes)
 writeFileSync(join(media,uri.split('/').at(-1)!),metadata)
 return {image,uri}
}
export function validTransfers(payments:Payment[],owner:string){
 if(payments.some(p=>p.to===owner))throw new Problem('Choose a different recipient wallet.')
 if(new Set(payments.map(p=>p.to)).size!==payments.length)throw new Problem('Duplicate destination.')
 if(!Number.isSafeInteger(payments.reduce((s,p)=>s+p.amount,0)))throw new Problem('Total exceeds supported precision.')
}
export async function launchInstructions(user:PublicKey,mint:PublicKey,name:string,symbol:string,uri:string){
 return [ComputeBudgetProgram.setComputeUnitLimit({units:400000}),await PUMP_SDK.createV2Instruction({user,creator:user,mint,name,symbol,uri,mayhemMode:false})]
}
export async function prepare(db:Store,wallet:string,raw:unknown,media:string,origin:string):Promise<Prepared>{
 const d=intent.parse(raw),user=key(wallet),details:Details={payments:[]}
 let ixs:TransactionInstruction[]
 await mainnet()
 if(d.kind==='launch'){
 if(d.destination===wallet)throw new Problem('The creator destination must be different from your launch wallet.')
 if(d.mint===wallet||d.mint===d.destination)throw new Problem('A fresh mint is required.')
 if(await connection.getAccountInfo(key(d.mint)))throw new Problem('Mint already exists.')
 const {image,uri}=publish(d,media,origin)
 details.launch={...d,image,uri}
 details.mint=d.mint
 ixs=await launchInstructions(user,key(d.mint),d.name,d.symbol,uri)
 }else if(d.kind==='collect'){
 if((await sdk.getCreatorVaultBalance(user)).isZero())throw new Problem('There are no SOL bonding curve rewards to collect.')
 const [ix]=await sdk.collectCoinCreatorFeeInstructions(user)
 if(ix.programId.toBase58()!==pump||ix.data.toString('hex')!=='1416567bc61cdb84')throw new Problem('Unsupported collection instruction.')
 ixs=[ix]
 }else{
 if(d.kind==='tip'){
 const token=db.prepare('SELECT destination FROM tokens WHERE mint=? AND wallet=?').get(d.mint,wallet)
 if(!token)throw new Problem('Only the launch wallet can forward this route.',403)
 details.mint=d.mint
 details.payments=[{to:String(token.destination),amount:d.amount}]
 }else details.payments=d.payments
 validTransfers(details.payments,wallet)
 ixs=details.payments.map(p=>SystemProgram.transfer({fromPubkey:user,toPubkey:key(p.to),lamports:p.amount}))
 }
 const {blockhash,lastValidBlockHeight}=await connection.getLatestBlockhash()
 const msg=new TransactionMessage({payerKey:user,recentBlockhash:blockhash,instructions:ixs}).compileToV0Message()
 const tx=new VersionedTransaction(msg)
 const [fee,simulation,balance]=await Promise.all([connection.getFeeForMessage(msg),connection.simulateTransaction(tx,{sigVerify:false,accounts:{encoding:'base64',addresses:[wallet]}}),connection.getBalance(user)])
 if(fee.value==null||simulation.value.err)throw new Problem('Solana simulation failed. Check the wallet balance and program requirements before retrying. '+JSON.stringify(simulation.value.err).slice(0,140),422)
 const after=simulation.value.accounts?.[0]?.lamports
 if(after==null)throw new Problem('The RPC did not return a balance preview.',503)
 const wire=Buffer.from(tx.serialize()).toString('base64'),expires=now()+65000,id=random()
 db.prepare("INSERT INTO requests(id,wallet,kind,wire,details,expires,height,state) VALUES(?,?,?,?,?,?,?,'prepared')").run(id,wallet,d.kind,wire,JSON.stringify(details),expires,lastValidBlockHeight)
 return {id,wire,fee:fee.value,cost:balance-after,payments:details.payments,uri:details.launch?.uri,mint:details.mint,expires,kind:d.kind,wallet}
}
function getRow(db:Store,wallet:string,id:string){
 const r=db.prepare('SELECT * FROM requests WHERE wallet=? AND id=?').get(wallet,id) as Row|undefined
 if(!r)throw new Problem('Transaction request unavailable.',404)
 return r
}
export function sameMessage(tx:VersionedTransaction,wire:string){
 return Buffer.from(tx.message.serialize()).equals(Buffer.from(VersionedTransaction.deserialize(Buffer.from(wire,'base64')).message.serialize()))
}
export function recordFinalized(db:Store,row:Row,result:VersionedTransactionResponse){
 const meta=result.meta,msg=result.transaction.message,d:Details=JSON.parse(row.details)
 if(!meta||meta.err||!result.blockTime||result.transaction.signatures[0]!==row.signature||msg.staticAccountKeys[0].toBase58()!==row.wallet||!sameMessage(new VersionedTransaction(msg),row.wire))throw new Problem('Receipt does not match the approved transaction.',422)
 const time=result.blockTime*1000
 const delta=meta.postBalances[0]-meta.preBalances[0]+meta.fee
 const amount=row.kind==='collect'?delta:d.payments.reduce((total,p)=>total+p.amount,0)
 if(!Number.isSafeInteger(amount)||amount<0||(row.kind==='collect'&&!amount))throw new Problem('No verifiable collection amount.')
 for(const p of d.payments){
 const idx=msg.staticAccountKeys.findIndex(k=>k.toBase58()===p.to)
 if(idx<0||meta.postBalances[idx]-meta.preBalances[idx]!==p.amount)throw new Problem('Recipient balance change could not be confirmed.')
 }
 db.exec('BEGIN IMMEDIATE')
 try{
 if(d.launch){
 const t=d.launch
 db.prepare('INSERT INTO tokens VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(t.mint,row.wallet,t.name,t.symbol,t.description,t.handle,t.destination,t.image,t.uri,200,row.signature,time)
 }
 db.prepare('INSERT INTO ledger VALUES(?,?,?,?,?,?,?)').run(row.signature,row.kind,row.wallet,d.mint||null,amount,JSON.stringify(d.payments),time)
 db.prepare("UPDATE requests SET state='finalized' WHERE id=?").run(row.id)
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
}
export async function reconcile(db:Store,wallet:string,id:string){
 let row=getRow(db,wallet,id)
 if(row.state==='pending'){
 await mainnet()
 const result=await connection.getTransaction(row.signature,{commitment:'finalized',maxSupportedTransactionVersion:0})
 row=getRow(db,wallet,id)
 if(row.state==='pending'){
 if(result?.meta?.err)db.prepare("UPDATE requests SET state='failed',reason=? WHERE id=?").run('Solana rejected this transaction. Check the explorer for fees.',id)
 else if(result)recordFinalized(db,row,result)
 else if(now()>row.expires+60000&&await connection.getBlockHeight('finalized')>row.height){
 const status=(await connection.getSignatureStatuses([row.signature],{searchTransactionHistory:true})).value[0]
 if(!status)db.prepare("UPDATE requests SET state='expired',reason=? WHERE id=? AND state='pending'").run('Blockhash expired without a verifiable receipt. Check the explorer before retrying.',id)
 }
 row=getRow(db,wallet,id)
 }
 }
 return {id,state:row.state,kind:row.kind,signature:row.signature,reason:row.reason,mint:JSON.parse(row.details).mint}
}
export async function submit(db:Store,wallet:string,id:string,wire:string){
 const row=getRow(db,wallet,id)
 if(row.state!=='prepared'||row.expires<=now())throw new Problem('Preview expired or already sent. Check activity first.',409)
 let tx:VersionedTransaction
 try{tx=VersionedTransaction.deserialize(Buffer.from(wire,'base64'))}catch{throw new Problem('Invalid transaction.')}
 if(!sameMessage(tx,row.wire)||tx.signatures.some((sig,i)=>!verifyMessage(tx.message.staticAccountKeys[i].toString(),tx.message.serialize(),bs58.encode(sig))))throw new Problem('The signed transaction differs from the preview.')
 await mainnet()
 const signature=bs58.encode(tx.signatures[0])
 if(!db.prepare("UPDATE requests SET state='pending',signature=? WHERE id=? AND state='prepared' AND expires>?").run(signature,id,now()).changes)throw new Problem('Request expired.',409)
 try{await connection.sendRawTransaction(tx.serialize(),{skipPreflight:false,maxRetries:3,preflightCommitment:'confirmed'})}
 catch(e){
 if(e instanceof Error&&e.name==='SendTransactionError')db.prepare("UPDATE requests SET state='failed',reason=? WHERE id=? AND state='pending'").run('Solana preflight failed. Inspect the signature before retrying.',id)
 }
 return {id,signature,state:getRow(db,wallet,id).state,kind:row.kind,mint:JSON.parse(row.details).mint,reason:getRow(db,wallet,id).reason}
}
