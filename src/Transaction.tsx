import {requireMainnet} from './wallet'
import {useState,useEffect,useRef} from 'react'
import {Keypair,VersionedTransaction,TransactionMessage,ComputeBudgetProgram,SystemInstruction,SystemProgram} from '@solana/web3.js'
import {Buffer} from 'buffer'
import {ShieldCheck,ArrowRight} from 'lucide-react'
import {sol,pump,type Intent,type Receipt,type Prepared} from './model'
import {useApp,api,message} from './state'
import {Connect,ErrorBox,Dialog,Pair,CopyKey,External,Evidence} from './ui'
type Input=Exclude<Intent,{kind:'launch'}>|Omit<Extract<Intent,{kind:'launch'}>,'mint'>
export function inspectPreview(p:Prepared,d:Input,wallet:string,mint?:Keypair,destination?:string){
 const tx=VersionedTransaction.deserialize(Buffer.from(p.wire,'base64'))
 const {payerKey,instructions:ixs}=TransactionMessage.decompile(tx.message)
 const reject=()=>{throw Error('This transaction does not match your request. Nothing was signed.')}
 if(p.wallet!==wallet||p.kind!==d.kind||payerKey.toBase58()!==wallet||p.expires<=Date.now())reject()
 if(d.kind==='launch'){
 const [compute,ix]=ixs
 if(!mint||ixs.length!==2||p.mint!==mint.publicKey.toString()||compute.programId.toString()!==ComputeBudgetProgram.programId.toString()||compute.data.toString('hex')!=='02801a0600'||ix.programId.toString()!==pump||ix.keys[0].pubkey.toString()!==p.mint||ix.keys[5].pubkey.toString()!==wallet||!p.uri?.startsWith('https://'))reject()
 const encode=(s:string)=>{const bytes=Buffer.from(s),len=Buffer.alloc(4);len.writeUInt32LE(bytes.length);return Buffer.concat([len,bytes])}
 const expected=Buffer.concat([Buffer.from('d6904cec5f8b31b4','hex'),encode(d.name.trim()),encode(d.symbol),encode(p.uri!),payerKey.toBuffer(),Buffer.alloc(11)])
 if(!ix.data.equals(expected))reject()
 tx.sign([mint!])
 }else if(d.kind==='collect'){
 if(ixs.length!==1||ixs[0].programId.toString()!==pump||ixs[0].data.toString('hex')!=='1416567bc61cdb84'||ixs[0].keys[0].pubkey.toString()!==wallet)reject()
 }else{
 const expected=d.kind==='tip'?[{to:destination,amount:d.amount}]:d.payments
 if(expected.length!==ixs.length||expected.length!==p.payments.length)reject()
 ixs.forEach((ix,i)=>{
 if(!ix.programId.equals(SystemProgram.programId))reject()
 const t=SystemInstruction.decodeTransfer(ix)
 if(t.fromPubkey.toString()!==wallet||t.toPubkey.toBase58()!==expected[i].to||t.lamports!==BigInt(expected[i].amount)||expected[i].amount!==p.payments[i].amount||expected[i].to!==p.payments[i].to)reject()
 })
 }
 return tx
}
export function Sign({input,destination,onDone,label='Preview transaction'}:{input:Input;destination?:string;onDone?:(r:Receipt)=>void;label?:string}){
 const {wallet,provider,verify,online,refresh,feed}=useApp()
 const [busy,setBusy]=useState(''),[error,setError]=useState(''),[preview,set]=useState<Prepared>(),[result,show]=useState<Receipt>()
 const mint=useRef<Keypair|undefined>(undefined)
 const [attempt,recheck]=useState(0)
 const snapshot=JSON.stringify(input)
 useEffect(()=>{set(undefined);setError('');show(undefined);mint.current=undefined},[wallet,snapshot])
 useEffect(()=>{
 if(result?.state!=='pending')return
 let active=true
 const timer=setTimeout(async()=>{
 try{
 const r=await api<Receipt>('requests/'+result.id)
 if(!active)return
 show(r);setError('')
 if(r.state==='finalized'){refresh();onDone?.(r)}
 }catch(e){if(active)setError(message(e)+' Check activity before retrying.')}
 },4500)
 return()=>{active=false;clearTimeout(timer)}
 },[result,attempt])
 async function checkNetwork(){
 const {genesis}=await api<{genesis:string}>('network')
 requireMainnet(provider,wallet,genesis)
 }
 async function prepare(){
 try{
 setError('');show(undefined);setBusy('Checking mainnet…');await checkNetwork();setBusy('Verify wallet ownership…');await verify();await checkNetwork()
 setBusy('Simulating on Solana…')
 const k=input.kind==='launch'?Keypair.generate():undefined
 const p=await api<Prepared>('prepare',k?{...input,mint:k.publicKey.toBase58()}:input)
 inspectPreview(p,input,wallet,k,destination)
 mint.current=k;set(p)
 }catch(e){setError(message(e))}finally{setBusy('')}
 }
 async function send(){
 if(!preview||!provider)return
 setError('')
 let submitted=false
 try{
 if(provider.publicKey?.toBase58()!==wallet)throw Error('Wallet changed. Prepare again.')
 await checkNetwork()
 const tx=inspectPreview(preview,input,wallet,mint.current,destination)
 setBusy('Waiting for your wallet…')
 const signed=await provider.signTransaction(tx)
 if(provider.publicKey?.toBase58()!==wallet||!Buffer.from(signed.message.serialize()).equals(Buffer.from(tx.message.serialize())))throw Error('Transaction changed. Nothing was submitted.')
 setBusy('Submitting…');submitted=true
 const r=await api<Receipt>('send',{id:preview.id,wire:Buffer.from(signed.serialize()).toString('base64')})
 show(r)
 }catch(e){setError(message(e)+(submitted?' The submission may have reached Solana. Check your vault history before retrying.':''))}
 finally{setBusy('');set(undefined);mint.current=undefined}
 }
 if(!wallet)return <Connect/>
 const blocked=input.kind==='launch'&&!feed?.publishing
 return <div className="stack">
 {blocked&&<p className="micro">A public HTTPS metadata host is required before launch. <a className="plain" href="/docs#launch">Hosting details</a></p>}
 {online===false&&<ErrorBox text="Mainnet unavailable. Signing is disabled." retry={refresh}/>}
 {(!result||result.state!=='pending')&&<button className="primary" disabled={!!busy||!online||blocked} onClick={prepare}><ShieldCheck/>{busy||label}</button>}
 {!preview&&error&&<ErrorBox text={error} retry={result?.state==='pending'?()=>recheck(x=>x+1):undefined}/>}
 {result&&<div className="inset" role="status"><b>{result.state==='pending'?'Waiting for finalization…':result.state==='finalized'?'Finalized on Solana':result.reason||'Could not verify transaction.'}</b><Evidence signature={result.signature}/></div>}
 {preview&&<Dialog title="Transaction preview" close={()=>{if(!busy)set(undefined)}}>
 <Pair name="Network">Solana mainnet</Pair><Pair name="Action">{preview.kind}</Pair><Pair name="Signer"><CopyKey value={wallet}/></Pair>
 {preview.mint&&<Pair name="Mint"><CopyKey value={preview.mint} full/></Pair>}
 {preview.uri&&<External className="plain" href={preview.uri}>Review published metadata ↗</External>}
 {preview.payments.map(p=><div key={p.to} className="inset"><b>Send {sol(p.amount)}</b><CopyKey value={p.to} full/></div>)}
 <Pair name="Network fee">{sol(preview.fee)}</Pair><Pair name="Simulated wallet change">{sol(-preview.cost)}</Pair>
 <p className="micro">Review the amounts and addresses in your wallet. Approval submits this transaction to mainnet and may spend SOL.</p>
 <button className="primary" disabled={!!busy} onClick={send}>{busy||'Sign and submit'} <ArrowRight/></button>
 </Dialog>}</div>
}
