import {createContext,useContext,useEffect,useState,useRef,useCallback} from 'react'
import {PublicKey,type VersionedTransaction} from '@solana/web3.js'
import bs58 from 'bs58'
import type {Feed,WalletData} from './model'
import {network} from './model'
type Provider={isPhantom?:boolean;publicKey:PublicKey|null;connect:(config?:{onlyIfTrusted:boolean})=>Promise<{publicKey:PublicKey}>;disconnect:()=>Promise<void>;signMessage:(message:Uint8Array,format:'utf8')=>Promise<{signature:Uint8Array}>;signTransaction:(tx:VersionedTransaction)=>Promise<VersionedTransaction>;on:(e:string,cb:(k?:PublicKey)=>void)=>void;removeListener?:(e:string,cb:(k?:PublicKey)=>void)=>void}
declare global {interface Window{phantom?:{solana?:Provider};solana?:Provider;solflare?:Provider}}
export const providers=()=>({Phantom:window.phantom?.solana||(window.solana?.isPhantom?window.solana:undefined),Solflare:window.solflare})
export type Source=keyof ReturnType<typeof providers>
export const isKey=(addr:string)=>{try{return new PublicKey(addr).toString()===addr&&PublicKey.isOnCurve(addr)&&addr!==PublicKey.default.toString()}catch{return false}}
export async function api<T>(path:string,body?:unknown,signal?:AbortSignal):Promise<T>{
 const response=await fetch('/api/'+path,body===undefined?{cache:'no-store',signal}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const data=await response.json().catch(()=>null)
 if(!response.ok||!data)throw Error(data?.error||'The TIPLY service is unavailable. Please retry.')
 return data
}
export function message(e:unknown){
 const s=e instanceof Error?e.message:'Could not complete this request.'
 return /cancel|reject.*request|denied|declined/i.test(s)?'Wallet request cancelled.':s
}
export const goto=(url:string)=>{history.pushState({},'',url);window.dispatchEvent(new Event('popstate'))}
export function useData(){
 const [feed,setFeed]=useState<Feed>(),[error,setError]=useState(''),[online,setOnline]=useState<boolean>(),[updated,setUpdated]=useState(0)
 const [wallet,setWallet]=useState(''),[walletData,setWalletData]=useState<WalletData>(),[walletError,setWalletError]=useState('')
 const [provider,setProvider]=useState<Provider>(),[source,setSource]=useState<Source>(),[walletOpen,setWalletOpen]=useState(false),[connecting,setConnecting]=useState(false),[connectError,setConnectError]=useState('')
 const [path,setPath]=useState(location.pathname+location.search),[overlay,setOverlay]=useState(''),[notice,setNotice]=useState('')
 const [revision,reload]=useState(0)
 const serial=useRef(0)
 const refresh=useCallback(()=>reload(v=>v+1),[])
 useEffect(()=>{
 function changed(){setPath(location.pathname+location.search);setOverlay('');setWalletOpen(false);window.scrollTo(0,0)}
 window.addEventListener('popstate',changed)
 const interval=setInterval(()=>{if(!document.hidden)refresh()},30000)
 return ()=>{window.removeEventListener('popstate',changed);clearInterval(interval)}
 },[refresh])
 useEffect(()=>{if(notice){const timer=setTimeout(()=>setNotice(''),3600);return()=>clearTimeout(timer)}},[notice])
 useEffect(()=>{
 let active=true
 api<Feed>('feed').then(d=>{if(active){setFeed(d);setError('');setUpdated(Date.now())}}).catch(e=>{if(active)setError(message(e))})
 api<{genesis:string}>('network').then(d=>{if(active)setOnline(d.genesis===network)}).catch(()=>{if(active)setOnline(false)})
 return()=>{active=false}
 },[revision])
 useEffect(()=>{
 let active=true
 if(wallet)api<WalletData>('wallet/'+wallet).then(d=>{if(active){setWalletData(d);setWalletError('')}}).catch(e=>{if(active){setWalletError(message(e));setWalletData(undefined)}})
 return()=>{active=false}
 },[wallet,revision])
 function reset(){
 serial.current++
 setWallet('');setProvider(undefined);setSource(undefined);setWalletData(undefined);setWalletError('');setConnectError('');setConnecting(false);localStorage.removeItem('tiply.provider')
 void api('logout',{}).catch(()=>setNotice('Sign-out request failed. Close this session before leaving a shared browser.'))
 }
 async function disconnect(){reset();setWalletOpen(false);try{await provider?.disconnect()}catch{setNotice('Disconnect TIPLY in your wallet settings as well.')}}
 async function connect(kind:Source,trusted=false){
 const p=providers()[kind]
 if(!p){if(!trusted)setConnectError(kind+' was not detected in this browser.');return}
 const ticket=++serial.current
 setConnecting(true);setConnectError('')
 try{
 const {publicKey}=await p.connect(trusted?{onlyIfTrusted:true}:undefined)
 if(ticket!==serial.current)return
 if(!publicKey||p.publicKey?.toBase58()!==publicKey.toBase58())throw Error('The wallet did not return a matching account.')
 setWallet(publicKey.toBase58());setProvider(p);setSource(kind);setWalletOpen(false);localStorage.setItem('tiply.provider',kind)
 }catch(e){if(!trusted)setConnectError(message(e))}
 finally{if(ticket===serial.current)setConnecting(false)}
 }
 useEffect(()=>{const source=localStorage.getItem('tiply.provider')
 if(source==='Phantom'||source==='Solflare')void connect(source,true)},[])
 useEffect(()=>{
 if(!provider)return
 function change(key?:PublicKey){
 if(!key){reset();return}
 if(key.toBase58()===wallet)return
 setWalletData(undefined);setWalletError('');setWallet(key.toBase58());setWalletOpen(false)
 void api('logout',{}).catch(()=>{});setNotice('Account changed. Verify this wallet before making changes.')
 }
 provider.on('accountChanged',change);provider.on('disconnect',reset)
 return()=>{provider.removeListener?.('accountChanged',change);provider.removeListener?.('disconnect',reset)}
 },[provider,wallet])
 async function verify(){
 if(!provider||!wallet||provider.publicKey?.toString()!==wallet)throw Error('Reconnect your wallet.')
 if((await api<{wallet:string|null}>('session')).wallet===wallet)return
 const c=await api<{nonce:string;message:string}>('challenge',{wallet})
 const signed=await provider.signMessage(new TextEncoder().encode(c.message),'utf8')
 if(provider.publicKey?.toString()!==wallet)throw Error('The active account changed.')
 const r=await api<{wallet:string}>('verify',{nonce:c.nonce,signature:bs58.encode(signed.signature)})
 if(r.wallet!==wallet)throw Error('Could not verify account.')
 }
 return {feed,error,online,updated,refresh,wallet,walletData,walletError,provider,source,verify,connect,connecting,connectError,disconnect,walletOpen,setWalletOpen,path,overlay,setOverlay,notice,setNotice}
}
export const Data=createContext<ReturnType<typeof useData>|null>(null)
export function useApp(){return useContext(Data)!}

