import {demoMetrics} from './demoMetrics'
import {useState} from 'react'
import {LayoutGrid,List,Search,Plus,ArrowUpRight,ChevronRight,UserRound,Send,ChevronDown} from 'lucide-react'
import {compact,sol,type Profile,type Entry,type Launch} from './model'
import {useApp} from './state'
import {Dialog,External,Heading,PageHead,Gate,Metric,Switch,cutoff,Empty,Evidence,CopyKey,Pair,when} from './ui'
import {TipForm} from './Actions'
export const total=(rows:Entry[])=>rows.reduce((a,e)=>a+e.amount,0)
export function ProfileLink({profile:p}:{profile:Profile}){
 return <a className="item" href={'/creator/'+p.wallet}><span className="tile"><UserRound/></span><div><b>{p.name}</b><small>{p.handle?'@'+p.handle:compact(p.wallet)}</small></div><ChevronRight/></a>
}
function Coin({coin:t}:{coin:Launch}){return <span className="coin"><img src={t.image} alt=""/><span><b>{t.name}</b><small>${t.symbol}</small></span></span>}
export function Results({tab,q,list,range}:{tab:string;q:string;list:boolean;range:string}){
 const {feed}=useApp(),start=cutoff(range),s=q.trim().toLowerCase().replace(/^[@$]/,'')
 const match=(...values:string[])=>values.some(v=>v.toLowerCase().includes(s))
 const profiles=tab==='Creators'||tab==='Search'?feed?.profiles.filter(p=>p.updated>=start&&match(p.handle||'',p.name,p.wallet,p.destination))||[]:[]
 const rows=feed?.events.filter(e=>e.time>=start&&e.kind==='tip')||[]
 const tips=(mint:string)=>rows.filter(r=>r.mint===mint)
 const sorted=tab==='Trending'||tab==='Most tipped'
 const score=(mint:string)=>tab==='Trending'?tips(mint).length:total(tips(mint))
 const tokens=tab==='Creators'?[]:(feed?.tokens||[]).filter(t=>(sorted?score(t.mint)>0:t.time>=start)&&match(t.name,t.symbol,t.mint,t.handle,t.wallet))
 if(sorted)tokens.sort((a,b)=>score(b.mint)-score(a.mint))
 if(tab==='Tokens')tokens.sort((a,b)=>a.symbol.localeCompare(b.symbol))
 return <Gate>{!profiles.length&&!tokens.length?<Empty title={q?'No matches found':tab==='Creators'?'No creator profiles yet':sorted?'No tips in this period':'No tokens launched yet.'} desc={q?'Try a different name, mint or X handle.':tab==='Creators'?'Publish your wallet profile to appear here.':sorted?'Confirmed tips determine these rankings.':'Coins appear here after their launch is finalized.'}>
 {!q&&<a className="plain" href={tab==='Creators'?'/profile':'/launch'}>{tab==='Creators'?'Set up your profile':'Launch a coin'} <ChevronRight/></a>}</Empty>:<div className={list?'results':'results cards'}>
 {profiles.map(p=><ProfileLink profile={p} key={p.wallet}/>)}{tokens.map(t=><a key={t.mint} className="item token" href={'/token/'+t.mint}><Coin coin={t}/><span>@{t.handle}</span><span>{sol(total(tips(t.mint)))}<small>{tips(t.mint).length} tips</small></span><ChevronRight/></a>)}</div>}</Gate>
}
export {Explore} from './Explore'
export function LocalMarkets(){
 const [tab,select]=useState('New'),[range,setRange]=useState('All'),[q,setQ]=useState(''),[list,setList]=useState(false)
 return <><div className="actions"><div className="switch"><button aria-label="Grid view" aria-pressed={!list} onClick={()=>setList(false)}><LayoutGrid/></button><button aria-label="List view" aria-pressed={list} onClick={()=>setList(true)}><List/></button></div></div>
 <div className="inset notice"><span className="tag">Solana</span><p>This tab covers TIPLY activity only. <a className="plain" href="/docs#data">How listings work <ArrowUpRight/></a></p></div>
 <section className="panel"><div className="filters"><Switch options={['Trending','New','Creators','Tokens','Most tipped']} active={tab} select={select} label="Browse"/><Switch active={range} select={setRange} label="Period"/></div>
 <div className="find"><label className="searchfield"><Search/><input type="search" aria-label="Find tokens and creators" placeholder="Search creators, tokens or X accounts" value={q} onChange={e=>setQ(e.target.value)}/></label></div>
 <Results tab={tab} range={range} list={list} q={q}/></section></>
}
export function Chart({events,title,metric='count',demo}:{demo?:{day:string;n:number}[];events:Entry[];title:string;metric?:'count'|'amount'|'people'}){
 const buckets=new Map<string,Entry[]>()
 for(const e of events){const day=new Date(e.time).toISOString().slice(0,10);buckets.set(day,[...(buckets.get(day)||[]),e])}
 const data=demo??Array.from(buckets).sort(([a],[b])=>a.localeCompare(b)).map(([day,rows])=>({day,n:metric==='count'?rows.length:metric==='amount'?total(rows):new Set(rows.map(e=>e.payments[0].to)).size}))
 const peak=Math.max(1,...data.map(d=>d.n))
 return <section className="panel chart"><Heading title={title} label="Analytics"><span className="tag">{data.length?'UTC days':'No data'}</span></Heading>
 <div className="plot gridbg">{!data.length?<div><b>No events in this period</b><p>Finalized activity will populate this chart.</p></div>:data.map(({day,n})=><div className="bar" key={day} title={day}><small>{metric==='amount'?sol(n):n}</small><span style={{height:(n/peak*65)+'%'}}/><small>{day.slice(5)}</small></div>)}</div></section>
}
function displayMetrics(events:Entry[],range='All'){
 const demo=demoMetrics(Date.now(),range)
 return {demo,useTips:!events.some(e=>e.kind==='tip'),useRewards:!events.some(e=>e.kind==='collect'),useTokens:!events.some(e=>e.kind==='launch')}
}
export function Analytics(){
 const {feed}=useApp(),[range,set]=useState('7D')
 const all=feed?.events.filter(e=>e.time>=cutoff(range))||[],tips=all.filter(e=>e.kind==='tip'),launches=all.filter(e=>e.kind==='launch'),collections=all.filter(e=>e.kind==='collect')
 const {demo,useTips,useRewards,useTokens}=displayMetrics(feed?.events||[],range)
 const simulated=[useRewards&&'rewards collected',useTips&&'tip volume, creators reached and SOL routed',useTokens&&'token activity and launches'].filter(Boolean)
 const description=simulated.length===3?'Summary cards and the SOL routed and token launches charts show simulated activity.':simulated.length?'Simulated figures include '+simulated.join('; ')+'.':'Track confirmed launches and creator payouts.'
 return <><PageHead title="Analytics" desc={feed?description:'Track confirmed launches and creator payouts.'}><Switch active={range} select={set} label="Period"/></PageHead>
 <Gate><div className="metrics">
 <Metric title="Rewards collected" value={sol(useRewards?demo.rewards:total(collections))} hint={"Across launch wallets"}/>
 <Metric title="Tip volume" value={sol(useTips?demo.volume:total(tips))} hint={useTips?'SOL routed':'Finalized transfers'}/>
 <Metric title="Creators reached" value={useTips?demo.creators:new Set(tips.map(e=>e.payments[0].to)).size} hint="Distinct recipients"/>
 <Metric title="Token activity" value={useTokens?demo.tokens:launches.length} hint="New launches"/></div>
 <div className="twocol"><Chart demo={useTips?demo.routed:undefined} events={tips} metric="amount" title="SOL routed over time"/><Chart demo={useTokens?demo.activity:undefined} events={launches} title="Token launches"/><Chart events={tips} metric="people" title="Creators reached"/><Chart events={launches} title="New routes"/></div></Gate></>
}
function TipList({tips}:{tips:Entry[]}){
 const [e,select]=useState<Entry>(),{feed}=useApp()
 return <section className="panel"><Heading title="Tip transactions" label="Onchain activity"><span className="tag">Finalized</span></Heading>
 {tips.length?tips.map(row=><button className="item" key={row.signature} onClick={()=>select(row)}><Send/><span><b>{sol(row.amount)}</b><small>{when(row.time)}</small></span><span>{compact(row.payments[0].to)}</span><ChevronRight/></button>):<Empty title="No tips routed yet." desc="Confirmed payouts to creator wallets will appear here."/>}
 {e&&<Dialog title="Transaction detail" close={()=>select(undefined)}><Pair name="Amount">{sol(e.amount)}</Pair><Pair name="Launch wallet"><CopyKey value={e.wallet}/></Pair><Pair name="Recipient"><CopyKey value={e.payments[0].to}/></Pair><Pair name="Time">{when(e.time)}</Pair><Pair name="Signature"><Evidence signature={e.signature}/></Pair><a className="btn" href={'/token/'+e.mint}>View {feed?.tokens.find(t=>t.mint===e.mint)?.name} <ChevronRight/></a></Dialog>}</section>
}
export function Tips(){
 const {feed}=useApp(),tips=feed?.events.filter(e=>e.kind==='tip')||[]
 const {demo,useTips}=displayMetrics(feed?.events||[])
 return <><PageHead title="Tips" desc={feed&&useTips?"Summary figures are simulated. The transaction list shows finalized tips only.":"Follow SOL transfers from launch wallets to creator destinations."}/><Gate><div className="metrics">
 <Metric title="Total routed" value={sol(useTips?demo.volume:total(tips))}/>
 <Metric title="Tips today" value={useTips?demo.today:tips.filter(t=>t.time>=new Date().setHours(0,0,0,0)).length}/>
 <Metric title="Creators reached" value={useTips?demo.creators:new Set(tips.map(e=>e.payments[0].to)).size}/>
 <Metric title="Average tip" value={useTips?sol(demo.average):tips.length?sol(Math.round(total(tips)/tips.length)):'—'}/></div><TipList tips={tips}/></Gate></>
}
function RouteInfo({token:t}:{token:Launch}){
 const {feed,wallet}=useApp(),profile=feed?.profiles.find(p=>p.handle?.toLowerCase()===t.handle.toLowerCase())
 const tips=feed?.events.filter(e=>e.kind==='tip'&&e.mint===t.mint)||[]
 return <div className="stack"><Pair name="Creator">{profile?<a className="plain" href={'/creator/'+profile.wallet}>@{t.handle} <ChevronRight/></a>:<External className="plain" href={'https://x.com/'+t.handle}>@{t.handle} <ArrowUpRight/></External>}</Pair><Pair name="Manual target">{t.bps/100}% of rewards</Pair><Pair name="Launch wallet"><CopyKey value={t.wallet}/></Pair><Pair name="SOL destination"><CopyKey value={t.destination} full/></Pair>
 <Pair name="Sent">{sol(total(tips))}</Pair><Pair name="Launch receipt"><Evidence signature={t.signature}/></Pair>
 <p className="micro">The launch wallet chose this destination. Rewards are pooled by wallet. A per-coin balance cannot be inferred.</p>{wallet===t.wallet&&<TipForm token={t}/>}</div>
}
export function Routes(){
 const {feed}=useApp(),[token,set]=useState<Launch>()
 return <><PageHead title="Routes" desc="Inspect the path from each token to its creator’s wallet."><a className="btn primary" href="/launch"><Plus/>New route</a></PageHead>
 <section className="panel"><div className="routegrid eyebrow"><span>Token</span><span>Creator</span><span>Route</span><span>Total sent</span><span>Status</span></div><Gate>{!feed?.tokens.length?<Empty title="No active routes." desc="Launch a coin to record its creator destination."/>:feed.tokens.map(t=><button key={t.mint} className="routegrid" onClick={()=>set(t)}><Coin coin={t}/><span>@{t.handle}</span><span>Manual</span><span>{sol(total(feed.events.filter(e=>e.kind==='tip'&&e.mint===t.mint)))}</span><span>Active <ChevronDown/></span></button>)}</Gate></section>
 {token&&<Dialog title="Route inspector" close={()=>set(undefined)}><Coin coin={token}/><RouteInfo token={token}/><a href={'/token/'+token.mint} className="btn">View token <ChevronRight/></a></Dialog>}</>
}
export function Detail(){
 const {feed}=useApp(),t=feed?.tokens.find(t=>t.mint===location.pathname.split('/')[2])
 return <Gate>{t?<><PageHead title={t.name} label={'$'+t.symbol+' · Solana'} desc={t.description}><External className="btn primary" href={'https://pump.fun/coin/'+t.mint}>pump.fun <ArrowUpRight/></External></PageHead>
 <section className="panel padded"><Coin coin={t}/><Pair name="Token mint"><CopyKey value={t.mint} full/></Pair><Pair name="Listed">{when(t.time)}</Pair><Pair name="Metadata"><External className="plain" href={t.uri}>View JSON <ArrowUpRight/></External></Pair><RouteInfo token={t}/></section><TipList tips={feed!.events.filter(e=>e.kind==='tip'&&e.mint===t.mint)}/></>:<Empty title="Token unavailable" desc="No finalized TIPLY launch matches this mint."><a href="/explore" className="btn">Explore</a></Empty>}</Gate>
}
export function Creator(){
 const {feed}=useApp(),p=feed?.profiles.find(p=>p.wallet===location.pathname.split('/')[2])
 return <Gate>{p?<><PageHead title={p.name} desc={p.bio} label="Creator profile">{p.handle&&<External href={'https://x.com/'+p.handle} className="btn">@{p.handle}<ArrowUpRight/></External>}</PageHead>
 <section className="panel padded"><Pair name="Profile wallet"><CopyKey value={p.wallet} full/></Pair><Pair name="Preferred destination"><CopyKey value={p.destination} full/></Pair>{p.handle&&<a className="btn primary" href={'/launch?creator='+p.handle}>Launch a coin</a>}</section>
 <TipList tips={feed!.events.filter(e=>e.kind==='tip'&&e.payments[0].to===p.destination&&feed!.tokens.some(t=>e.mint===t.mint&&t.handle.toLowerCase()===p.handle?.toLowerCase()))}/></>:<Empty title="Creator unavailable" desc="This wallet has no published profile."/>}</Gate>
}


