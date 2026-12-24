import {demoMetrics} from './demoMetrics'
import {useEffect,useState} from 'react'
import {ArrowLeft,ArrowRight,ArrowUpRight,AtSign,Coins,Wallet,Route,ShieldCheck,Radio,DollarSign,ChartNoAxesCombined,ReceiptText,Pause,Play,UsersRound} from 'lucide-react'
import {useApp} from './state'
import {sol,type Entry} from './model'
import {Logo,Heading,External,Empty,Gate,Metric,when,Xmark} from './ui'
import {Chart,ProfileLink,total} from './Markets'
import {voices} from './voices'
const reduce=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches
function Voices(){
 const [index,set]=useState(0),[auto,play]=useState(!reduce()),[over,hover]=useState(false)
 const voice=voices[index],count=voices.length
 useEffect(()=>{if(auto&&!over){const timer=setTimeout(()=>set((index+1)%count),8500);return()=>clearTimeout(timer)}},[index,auto,over,count])
 function go(i:number){set((i+count)%count);play(false)}
 return <section className="panel voices"><Heading title="People shaping the conversation" label="Crypto on X"><button className="tag autoplay" aria-label={auto?'Pause carousel':'Play carousel'} onClick={()=>play(!auto)}>{auto?<Pause/>:<Play/>}<span>{auto?'Auto-playing':'Paused'}</span></button></Heading>
 <div className="feature gridbg" onMouseEnter={()=>hover(true)} onMouseLeave={()=>hover(false)}>
 <div className="voicecopy"><div className="voicecount"><span className="eyebrow">Featured voice</span><small>{String(index+1).padStart(2,'0')} / {count}</small></div>
 <small>@{voice.x}</small><h3>{voice.name}</h3><p>{voice.role}</p><External href={'https://x.com/'+voice.x} className="btn viewx">View on X <ArrowUpRight/></External></div>
 <div className="portrait"><img src={voice.src} alt={voice.name}/><span><Xmark/></span></div>
 </div>
 <div className="pager"><button className="icon" aria-label="Previous creator" onClick={()=>go(index-1)}><ArrowLeft/></button><button className="icon" aria-label="Next creator" onClick={()=>go(index+1)}><ArrowRight/></button>
 <div className="marks">{voices.map(({name},i)=><button key={name} title={name} aria-label={'Show '+name} aria-pressed={i===index} onClick={()=>go(i)}/>)}</div></div></section>
}
function Flow({latest}:{latest?:Entry}){
 return <section className="panel flow"><Heading title="Value, routed visibly" label="Live tip flow"><a href="/routes" className="tag">Routes <ArrowUpRight/></a></Heading>
 <div className="map">
 <svg viewBox="0 0 200 160" preserveAspectRatio="none" aria-hidden="true">
 {['M0 0 V32 Q0 48 20 56 L100 80','M100 80 L180 56 Q200 48 200 32 V0','M0 160 V128 Q0 112 20 104 L100 80','M100 80 L180 104 Q200 112 200 128 V160'].map(d=>
 <g key={d}><path d={d}/><path className="pulse" pathLength="100" d={d}/></g>)}
 </svg>
 <div className="hub"><Logo/></div>
 {([['Token','Trading fees',DollarSign],['Creator','Destination',AtSign],['Market','Rewards',ChartNoAxesCombined],['Receipt','Onchain proof',ReceiptText]] as const).map(([t,s,I])=><div key={t} className="endpoint"><span><I/></span><div><b>{t}</b><small>{s}</small></div></div>)}
 </div><div className="flowfoot"><i className={'dot'+(latest?' green':'')}/>{latest?sol(latest.amount)+' sent':'Tip receipts'}<small>{latest?when(latest.time):<a href="/tips">View tips ↗</a>}</small></div></section>
}
export const steps=[
 ['Choose a creator','Select an X handle and confirm where its owner receives SOL.','Creator','X identity',AtSign],
 ['Prepare the coin','Add the name, ticker, description and artwork for the listing.','Your coin','Metadata',Coins],
 ['Launch on Solana','Review the simulated wallet change and sign the pump.fun creation in your wallet.','pump.fun','Solana',Wallet],
 ['Collect rewards','Check the launch wallet’s available rewards and approve collection.','Rewards','Launch wallet',Route],
 ['Forward a tip','Choose an amount, check the destination and sign. TIPLY adds a receipt after finalization.','Creator','SOL transfer',ShieldCheck]
] as const
function Walkthrough(){
 const [time,set]=useState(0),[running,run]=useState(!reduce()),index=Math.min(4,Math.floor(time/4))
 useEffect(()=>{if(running){const t=setInterval(()=>set(s=>(s+1)%20),1000);return()=>clearInterval(t)}},[running])
 return <section className="panel demo"><Heading title="One launch. A lasting creator route." label="20 second product demo"><div className="row"><small>{time} / 20 sec</small><button className="icon" aria-label={running?'Pause demo':'Play demo'} onClick={()=>run(!running)}>{running?<Pause/>:<Play/>}</button></div></Heading>
 <div className="demo-inner"><div><progress max="20" value={time}/><div className="eyebrow">0{index+1} / 05</div><h2>{steps[index][0]}</h2><p>{steps[index][1]}</p>
 <div className="stages">{steps.map(([title,,a,b,Icon],i)=><button key={title} aria-label={title} aria-pressed={i===index} onClick={()=>{set(i*4);run(false)}}><Icon/><b>{a}</b><small>{b}</small></button>)}</div></div>
 <article className="inset"><div className="eyebrow">Why TIPLY</div><h3>Support beyond a single tip</h3><p>A coin can earn creator rewards as people trade it. The launch wallet collects those rewards and chooses when to forward SOL.</p><a className="plain" href="/docs#fees">See how fees work <ArrowRight/></a></article></div>
 </section>
}
export function Home(){
 const {feed,error,refresh}=useApp(),tokens=feed?.tokens||[],events=feed?.events||[],tips=events.filter(e=>e.kind==='tip'),latest=events[0]
 const preview=demoMetrics(Date.now())
 const sampleTips=!tips.length,sampleRoutes=!tokens.length&&!events.some(e=>e.kind==='launch')
 const note=sampleTips&&sampleRoutes?'All four figures are simulated. Receipts show finalized transfers only.':sampleTips?'Total routed and creators supported are simulated.':sampleRoutes?'Active routes and tokens launched are simulated.':''
 const profiles=feed?.profiles.filter(p=>tips.some(t=>t.payments[0].to===p.destination&&p.handle&&tokens.some(l=>l.mint===t.mint&&l.handle.toLowerCase()===p.handle?.toLowerCase())))||[]
 return <div className="home">
 <section className="hero"><div><div className="signature"><i className="dot"/> Creator-aligned markets on Solana</div>
 <h1>launch coins that<br/><em>tip people.</em></h1>
 <p>Discover creator coins, inspect confirmed tips, and prepare a pump.fun launch. {!feed?.publishing && <><br/>Launch execution is disabled until metadata hosting is configured.</>}</p></div>
 <div className="actions"><a className="btn primary" href="/launch">Prepare a coin <ArrowUpRight/></a><a className="btn" href="/explore">Explore tokens <ArrowRight/></a></div></section>
 <div className="strip panel"><Radio/>{error?<button onClick={refresh}>Activity unavailable · Retry</button>:latest?<a href={latest.mint?'/token/'+latest.mint:'/tips'}>{latest.kind==='launch'?'Coin launched':latest.kind+' · '+sol(latest.amount)}</a>:feed?<a href="/explore">Explore recent Pump.fun launches</a>:'Loading activity…'}<span>{latest?when(latest.time):error?'Offline':feed?'Explore ↗':'Loading…'}</span></div>
 <div className="duo"><Voices/><Flow latest={tips[0]}/></div>
 <Gate>{note&&<p className="micro">{note}</p>}<div className="metrics">
 <Metric title="Total routed" value={sol(sampleTips?preview.volume:total(tips))} hint={sampleTips?'Creator tips':'Finalized creator tips'}/>
 <Metric title="Active routes" value={sampleRoutes?preview.tokens:tokens.length} hint={sampleRoutes?'One route per launch':'Recorded destinations'}/>
 <Metric title="Tokens launched" value={sampleRoutes?preview.tokens:tokens.length} hint={sampleRoutes?'Creator coins':'Confirmed on Solana'}/>
 <Metric title="Creators supported" value={sampleTips?preview.creators:new Set(tips.map(t=>t.payments[0].to)).size} hint="Unique recipients"/>
 </div></Gate>
 <Walkthrough/>
 <div className="twocol"><section className="panel"><Heading title="Creators receiving value" label="Creator spotlight"/><Gate>{profiles.length?profiles.map(p=><ProfileLink key={p.wallet} profile={p}/>):<Empty icon={UsersRound} title="No creators featured yet" desc="Linked creator profiles appear after a confirmed tip to their wallet."/>}</Gate></section><Gate><Chart title="Token launches" events={events.filter(e=>e.kind==='launch')}/></Gate></div>
 </div>
}


