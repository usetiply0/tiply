import {useEffect,useRef,useState,type ReactNode} from 'react'
import {ArrowUpRight, Check,Copy,Radio,RefreshCw,Wallet,X,LoaderCircle,type LucideIcon} from 'lucide-react'
import {compact} from './model'
import {useApp} from './state'
export const social='https://x.com/usetiply1'
export const tx=(signature:string)=>'https://solscan.io/tx/'+signature
export const when=(time:number)=>new Date(time).toLocaleString(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'})
export function Logo(){return <span className="logo"><img alt="" src="/tiply.png"/></span>}
export function Xmark(){return <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M18.9 2H22l-7.4 8.5L23.3 22h-6.8L11.1 15 5 22H1.8l7.8-8.9L1.2 2h7l4.9 6.4L18.9 2Zm-1.1 18h1.9L7.1 3.9H5.2L17.8 20Z"/></svg>}
export function External({href,children,className='',title}:{href:string;children:ReactNode;className?:string;title?:string}){return <a className={className} href={href} target="_blank" rel={href===social?"noopener noreferrer":"noreferrer"} title={title} aria-label={title}>{children}</a>}
export function CopyKey({value,full=false}:{value:string;full?:boolean}){
 const [copied,set]=useState(false),{setNotice}=useApp()
 return <button type="button" className="copy" aria-label={"Copy "+value} title={'Copy '+value} onClick={async()=>{try{await navigator.clipboard.writeText(value);set(true);setTimeout(()=>set(false),1500)}catch{setNotice('Select the address to copy it manually.')}}}><code>{full?value:compact(value)}</code>{copied?<Check size={15}/>:<Copy size={15}/>}</button>
}
export function Evidence({signature}:{signature:string}){return <External className="plain" href={tx(signature)}>{compact(signature)} <ArrowUpRight/></External>}
export function PageHead({title,desc,children,label}:{title:string;desc:string;children?:ReactNode;label?:string}){return <section className="pagehead"><div>{label&&<div className="eyebrow">{label}</div>}<h1>{title}</h1><p>{desc}</p></div>{children}</section>}
export function Heading({title,label,children}:{title:string;label?:string;children?:ReactNode}){return <div className="panelhead"><div>{label&&<div className="eyebrow">{label}</div>}<h2>{title}</h2></div>{children}</div>}
export function Empty({title,desc,icon:Icon=Radio,children}:{title:string;desc:string;icon?:LucideIcon;children?:ReactNode}){return <div className="empty"><span className="tile"><Icon/></span><h3>{title}</h3><p>{desc}</p>{children}</div>}
export function Loading(){return <div className="loading" role="status"><LoaderCircle className="spin"/> Loading</div>}
export function ErrorBox({text,retry}:{text:string;retry?:()=>void}){return <div className="error" role="alert">{text}{retry&&<button onClick={retry}><RefreshCw/> Retry</button>}</div>}
export function Gate({children}:{children:ReactNode}){const {feed,error,refresh}=useApp();return error?<ErrorBox text={error} retry={refresh}/>:!feed?<Loading/>:<>{children}</>}
export function Connect({primary=true}:{primary?:boolean}){const {wallet,setWalletOpen}=useApp();return <button className={primary?'primary':''} onClick={()=>setWalletOpen(true)}><Wallet/>{wallet?compact(wallet):'Connect Solana'}</button>}
export function Dialog({title,close,children,wide=false}:{title:string;close:()=>void;children:ReactNode;wide?:boolean}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const el=ref.current!;el.showModal();el.querySelector('input')?.focus();return()=>el.close()},[])
 return <dialog ref={ref} className={wide?'wide':''} aria-label={title} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current)close()}}><div><div className="dialoghead"><h2>{title}</h2><button className="icon" aria-label="Close" onClick={close}><X/></button></div><div className="dialogbody">{children}</div></div></dialog>
}
export function Metric({title,value,hint}:{title:string;value:string|number;hint?:string}){return <div className="panel metric"><div className="eyebrow">{title}</div><strong>{value}</strong>{hint&&<p>{hint}</p>}</div>}
export const ranges=['24H','7D','30D','All']
export const cutoff=(r:string)=>r==='All'?0:Date.now()-(r==='24H'?1:parseInt(r))*86400000
export function Switch({options=ranges,active,select,label}:{options?:string[];active:string;select:(s:string)=>void;label:string}){return <div className="switch" role="group" aria-label={label}>{options.map(o=><button key={o} aria-pressed={o===active} onClick={()=>select(o)}>{o}</button>)}</div>}
export function Field({name,children}:{name:string;children:ReactNode}){return <label className="field"><span className="eyebrow">{name}</span>{children}</label>}
export function Pair({name,children}:{name:string;children:ReactNode}){return <div className="pair"><span>{name}</span><div>{children}</div></div>}

