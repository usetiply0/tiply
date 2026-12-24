
import {registry} from './wallet'
import {useState,useEffect,type MouseEvent} from 'react'
import {House,Compass,Vault,Send,ChartNoAxesCombined,Rocket,Route,BookOpen,ChevronLeft,ChevronRight,Search,Bell,Menu,Plus,Wallet,ArrowUpRight,RefreshCw,LogOut,UserRound,Check,X} from 'lucide-react'
import {Data,useData,useApp,goto,providers,type Source} from './state'
import {compact,sol} from './model'
import {Xmark,Logo,External,social,CopyKey,Dialog,Empty,ErrorBox,Loading,Evidence,when,Pair} from './ui'
import {Home} from './Home'
import {Explore,Tips,Analytics,Routes,Detail,Creator,Results} from './Markets'
import {Launch,Vaults,Profile} from './Actions'
import {Docs} from './Docs'

// Add your official TIPLY coin mint here after launch.
// The Pump.fun link will be generated automatically.
const TIPLY_OFFICIAL_MINT = ''

const links=[['/','Home',House,Home],['/explore','Explore',Compass,Explore],['/vaults','Creator vaults',Vault,Vaults],['/tips','Tips',Send,Tips],['/analytics','Analytics',ChartNoAxesCombined,Analytics],['/launch','Launch',Rocket,Launch],['/routes','Routes',Route,Routes],['/docs','Docs',BookOpen,Docs]] as const

function Status(){
 const {online,feed,error,updated,setOverlay,overlay,refresh}=useApp()
 const status=error?'Service unavailable':!feed||online===undefined?'Checking services':online?'Network online':'RPC unavailable'
 return <div className="service"><button aria-label={status} className="health" title={status} aria-expanded={overlay==='status'} onClick={()=>setOverlay(overlay==='status'?'':'status')}><i className={'dot '+(online&&!error?'green':'')}/><span>{status}</span></button>
 {overlay==='status'&&<div className="pop"><div className="row"><strong>Service status</strong><button aria-label="Refresh status" className="icon" onClick={refresh}><RefreshCw/></button></div>
 <Pair name="Local index">{error?'Unavailable':feed?'Online':'Checking'}</Pair><Pair name="Solana mainnet">{online===undefined?'Checking':online?'Connected':'Unavailable'}</Pair><Pair name="Metadata hosting">{feed?.publishing?'Configured':'Not configured'}</Pair><Pair name="X sign-in">{feed?.oauth?'Configured':'Not configured'}</Pair><small>{updated?'Last sync '+new Date(updated).toLocaleTimeString():'Waiting for a response'}</small></div>}
 </div>
}

function WalletModal(){
 const [,refreshList]=useState(0)
 useEffect(()=>{
 const refresh=()=>refreshList(n=>n+1)
 const add=registry.on('register',refresh),remove=registry.on('unregister',refresh)
 return ()=>{add();remove()}
 },[])
 const {setWalletOpen,wallet,connect,connecting,connectError,disconnect,source,walletData,walletError,refresh}=useApp()
 return <Dialog title={wallet?'Your wallet':'Connect Solana'} close={()=>setWalletOpen(false)}>
 {wallet?<><div className="inset"><div className="eyebrow">Connected · {source}</div><CopyKey value={wallet}/>{walletError?<ErrorBox text={walletError} retry={refresh}/>:walletData?<h2>{sol(walletData.balance)}</h2>:<Loading/>}</div>
 <a className="btn" href="/profile"><UserRound/>Creator profile</a><a className="btn" href="/vaults"><Vault/>Vault &amp; history</a><button onClick={disconnect}><LogOut/>Disconnect</button></>:<>
 <p>{connecting?'Connecting…':'Disconnected · Choose a Solana wallet.'} Connecting requires no signature.</p>
 {(['Phantom','Solflare'] as Source[]).map(kind=>providers()[kind]?<button className="provider" disabled={connecting} key={kind} onClick={()=>connect(kind)}><Wallet/>{kind}<small>{connecting&&kind===source?'Connecting…':'Detected'}</small><ChevronRight/></button>:<External key={kind} href={kind==='Phantom'?'https://phantom.com/download':'https://www.solflare.com/download/'} className="btn provider"><Wallet/>Get {kind}<ArrowUpRight/></External>)}
 {!Object.values(providers()).some(Boolean)&&<p className="micro">No supported wallet detected. Install a wallet or open TIPLY in its browser, then refresh.</p>}
 {connecting&&<p role="status">Waiting for {source} approval…</p>}{connectError&&<ErrorBox text={connectError}/>}<small>TIPLY never asks for a seed phrase or private key.</small></>}
 </Dialog>
}

function SearchModal(){const [q,set]=useState(''),{setOverlay}=useApp()
 return <Dialog title="Search TIPLY" wide close={()=>setOverlay('')}><label className="searchfield"><Search/><input autoFocus aria-label="Search TIPLY" placeholder="Creator, ticker, X handle or mint" value={q} onChange={e=>set(e.target.value)}/></label>
 {q.trim()?<Results q={q} tab="Search" list range="All"/>:<div className="links">{links.slice(1).map(([url,title,Icon])=><a key={url} href={url}><Icon/>{title}<ChevronRight/></a>)}</div>}</Dialog>
}

function Activity(){
 const {setOverlay,feed,error,refresh}=useApp()
 return <Dialog title="Activity" close={()=>setOverlay('')}>{error?<ErrorBox text={error} retry={refresh}/>:!feed?<Loading/>:feed.events.length?feed.events.slice(0,30).map(e=><Pair name={e.kind+' · '+when(e.time)} key={e.signature}><Evidence signature={e.signature}/></Pair>):<Empty icon={Bell} title="No activity yet" desc="Finalized launches, rewards and transfers will appear here."/>}<a className="btn" href="/vaults">View wallet history <ChevronRight/></a></Dialog>
}

function Layout(){
 const {wallet,connecting,walletOpen,setWalletOpen,overlay,setOverlay,path,notice,source}=useApp()
 const [narrow,collapse]=useState(localStorage.getItem('tiply.collapse')==='yes'),[drawer,open]=useState(false)
 const route=path.split('?')[0],matched=links.find(([url])=>url===route)
 const Page=matched?.[3]||(route.startsWith('/token/')?Detail:route.startsWith('/creator/')?Creator:route==='/profile'?Profile:null)
 const title=matched?.[1]||(Page===Detail?'Token details':Page===Creator?'Creator':Page===Profile?'Creator profile':'Page not found')
 useEffect(()=>{document.title=(route==='/'?'Launch coins that tip people':title)+' — TIPLY';open(false)},[path,title,route])
 useEffect(()=>{function keys(e:KeyboardEvent){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){e.preventDefault();open(false);setOverlay('search')}if(e.key==='Escape'){if(!document.querySelector('dialog[open]')){setOverlay('');open(false)}}}window.addEventListener('keydown',keys);return()=>window.removeEventListener('keydown',keys)},[setOverlay])
 function follow(e:MouseEvent){
 const el=e.target as Element,anchor=el.closest('a')
 if(!el.closest('.service')&&overlay==='status')setOverlay('')
 if(!anchor||anchor.target||anchor.origin!==location.origin||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||anchor.hash)return
 e.preventDefault();open(false);goto(anchor.pathname+anchor.search)
 }
 const account=wallet?compact(wallet):connecting?'Connecting…':'Connect Solana'

 return <div className={'shell'+(narrow?' slim':'')+(drawer?' drawer':'')+(TIPLY_OFFICIAL_MINT?' hasmint':'')} onClick={follow}>

 <div className="mintbar">
  <span className="eyebrow">TIPLY CA</span>
  {TIPLY_OFFICIAL_MINT ? (
   <>
    <CopyKey full value={TIPLY_OFFICIAL_MINT}/>
    <External href={`https://pump.fun/coin/${TIPLY_OFFICIAL_MINT}`}>
     View on Pump.fun ↗
    </External>
   </>
  ) : (
   <span>Coming Soon</span>
  )}
 </div>

 {drawer&&<button className="scrim" aria-label="Dismiss navigation" onClick={()=>{open(false);setOverlay('')}}/>}
 <aside className="rail"><div className="brandrow"><a href="/" className="brand" aria-label="TIPLY home"><Logo/><b>tiply<span>.</span></b></a><button className="icon collapse" aria-label={narrow?'Expand sidebar':'Collapse sidebar'} onClick={()=>{collapse(!narrow);localStorage.setItem('tiply.collapse',narrow?'no':'yes')}}>{narrow?<ChevronRight/>:<ChevronLeft/>}</button><button className="icon mobile" aria-label="Close navigation" onClick={()=>open(false)}><X/></button></div>
 <nav><div className="eyebrow menutitle">Menu</div>{links.map(([url,label,Icon])=><a href={url} title={label} aria-label={label} key={url} aria-current={url===route?'page':undefined}><Icon/><span>{label}</span></a>)}<a className="phoneX" href={social} target="_blank" rel="noreferrer"><Xmark/><span>@usetiply01</span></a></nav>
 <div className="railfoot"><Status/><button className="account" title={account} onClick={()=>{setOverlay('');setWalletOpen(true)}}><span className="tile"><Wallet/></span><span><b>{account}</b><small>{source||'For pump.fun launches'}</small></span></button></div>
 </aside>
 <div className="workspace">
 <header><button aria-label="Open navigation" className="icon mobile" onClick={()=>open(true)}><Menu/></button><a className="mobilogo" href="/" aria-label="TIPLY"><Logo/></a>
 <button className="searchbtn" aria-label="Search creators, tokens or X accounts" onClick={()=>setOverlay('search')}><Search/><span>Search creators, tokens or X accounts</span><kbd>⌘ K</kbd></button>
 <div className="tools"><External className="btn icon social" title="TIPLY on X" href={social}><Xmark/></External><button className="icon" aria-label="Activity" onClick={()=>setOverlay('activity')}><Bell/></button><a href="/launch" className="btn primary launchbtn" aria-label="Launch"><Plus/><span>Launch</span></a><button className="connect" aria-label={account} onClick={()=>setWalletOpen(true)}><Wallet/><span>{account}</span></button></div>
 </header>
 <main>{Page?<Page key={route+(['Creator','Creator profile','Creator vaults'].includes(title)?wallet:'')}/>:<Empty title="Page not found" desc="This address does not match a TIPLY page."><a href="/" className="btn">Home</a></Empty>}</main>
 </div>
 {walletOpen?<WalletModal/>:overlay==='search'?<SearchModal/>:overlay==='activity'?<Activity/>:null}
 {notice&&<div className="toast" role="status"><Check/>{notice}</div>}</div>
}

export function App(){const state=useData();return <Data.Provider value={state}><Layout/></Data.Provider>}
