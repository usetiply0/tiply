import {useState,useEffect,useRef} from 'react'
import {ArrowLeft,ArrowRight,Check,Upload,Wallet,ShieldCheck,UsersRound,ArrowUpRight,RefreshCw,Trash2,Plus,ExternalLink} from 'lucide-react'
import {api,useApp,isKey,message} from './state'
import {validX,amount,sol,type Launch as Token,type Receipt,type Profile as Person} from './model'
import {PageHead,Heading,Gate,Field,Pair,Connect,CopyKey,Empty,Switch,when,ErrorBox,Loading,Evidence,External,Xmark} from './ui'
import {Sign} from './Transaction'
import {total} from './Markets'
const stepNames=['Creator','Coin','Fee route','Review','Done']
export function Launch(){
 const {feed,wallet}=useApp()
 const [step,go]=useState(0),[handle,H]=useState(new URLSearchParams(location.search).get('creator')||''),[name,N]=useState(''),[symbol,S]=useState(''),[description,D]=useState(''),[image,I]=useState(''),[issue,err]=useState(''),[manual,M]=useState(''),[accepted,A]=useState(false),[useProfile,P]=useState(true),[receipt,R]=useState<Receipt>()
 const file=useRef<HTMLInputElement>(null)
 const profile=feed?.profiles.find(p=>p.handle&&p.handle.toLowerCase()===handle.toLowerCase())
 const destination=profile&&useProfile?profile.destination:manual
 const nameLength=new TextEncoder().encode(name.trim()).length
 const ready=[validX.test(handle),nameLength>0&&nameLength<=32&&!!symbol&&!!description.trim()&&!!image&&!issue,isKey(destination)&&accepted]
 useEffect(()=>{A(false);if(step===3)go(2)},[destination,handle])
 function choose(f?:File){
 if(!f)return
 I('');err('')
 if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>262144||!f.size){err('Use a PNG, JPEG or WebP file up to 256 KB.');return}
 const reader=new FileReader()
 reader.onload=async()=>{try{const img=new Image();img.src=String(reader.result);await img.decode();I(img.src)}catch{err('This image could not be decoded.')}}
 reader.onerror=()=>err('Unable to read this image.');reader.readAsDataURL(f)
 }
 function move(n:number){go(n);window.scrollTo(0,0)}
 const card=<article className="panel preview"><div className="eyebrow">Onchain preview</div>{image?<img src={image} alt="Token preview"/>:<span className="tile">—</span>}<h2>{name||'Unnamed coin'}</h2><p>${symbol||'—'}</p><p>{description||'Your description will appear here.'}</p></article>
 return <><div className="stepper">{stepNames.map((s,i)=><div key={s} className={step>=i?'reached':''} aria-current={step===i?'step':undefined}><b>{i<step?<Check/>:i+1}</b><span>{s}</span></div>)}</div>
 <section className="panel wizard"><PageHead title={['who do you want to tip?','create their coin','choose a destination','review your launch','your coin is live'][step]} label="TIPLY launch" desc={['Enter the creator’s X handle for your pump.fun coin.','Prepare the public details for your listing.','Confirm the creator’s Solana wallet before continuing.','Check the listing, destination and signing wallet.','Solana finalized your token creation.'][step]}/>
 {step===0&&<div className="stack centered"><label className="handle">@<input autoFocus aria-label="X username" maxLength={16} placeholder="username" value={handle} onChange={e=>{H(e.target.value.replace(/^@/,''));M('');P(true)}} onKeyDown={e=>{if(e.key==='Enter'&&ready[0])move(1)}}/></label>
 {handle&&!validX.test(handle)&&<ErrorBox text="Use up to 15 letters, digits or underscores."/>}
 {validX.test(handle)&&<External className="plain" href={'https://x.com/'+handle}>Check @{handle} on X <ExternalLink/></External>}
 <p className="inset micro">pump.fun pays creator rewards to the launch wallet. You collect those rewards and forward SOL to the creator yourself. Entering a handle does not verify ownership or move funds.</p></div>}
 {step===1&&<div className="formgrid"><div className="stack">
 <Field name="Token name"><input autoFocus value={name} maxLength={32} placeholder="Token name" onChange={e=>N(e.target.value)}/></Field>{nameLength>32&&<ErrorBox text="Name must fit within 32 UTF-8 bytes."/>}
 <Field name="Ticker"><input value={symbol} maxLength={10} placeholder="TICKER" onChange={e=>S(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,''))}/></Field>
 <Field name="Description"><textarea maxLength={500} placeholder="What is this coin about?" value={description} onChange={e=>D(e.target.value)}/></Field>
 <div className="field"><span className="eyebrow">Token logo</span><input type="file" ref={file} hidden accept="image/png,image/jpeg,image/webp" onChange={e=>{choose(e.target.files?.[0]);e.target.value=''}}/><button className="drop" onClick={()=>file.current?.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();choose(e.dataTransfer.files[0])}}><Upload/>{image?'Replace logo':'Drop a logo or click to browse'}<small>PNG, JPG or WebP · 256 KB max</small></button></div>
 {issue&&<ErrorBox text={issue}/>}</div>{card}</div>}
 {step===2&&<div className="stack centered">
 <Pair name="Creator">@{handle}</Pair>
 {profile&&<label className="check"><input type="checkbox" checked={useProfile} onChange={e=>P(e.target.checked)}/>Use the destination published by {profile.name}</label>}
 {useProfile&&profile?<CopyKey value={destination} full/>:<Field name="Creator’s Solana address"><input value={manual} onChange={e=>M(e.target.value.trim())} placeholder="Paste a Solana wallet address"/></Field>}
 {destination&&!isKey(destination)&&<ErrorBox text="Enter a valid Solana wallet address."/>}
 <div className="inset"><Pair name="Manual target">2% of creator rewards</Pair><p className="micro">This records an intention. No trading tax or automatic transfer is added. Only a separate signed SOL transfer creates a payout.</p></div>
 <label className="check"><input type="checkbox" checked={accepted} onChange={e=>A(e.target.checked)}/>I checked that this address belongs to the creator. The recorded route is permanent.</label></div>}
 {step===3&&<div className="formgrid">{card}<div className="stack"><Pair name="Creator">@{handle}</Pair><Pair name="Destination"><CopyKey value={destination} full/></Pair><Pair name="Manual target">2% of rewards</Pair><Pair name="Network">Solana mainnet</Pair><Pair name="Initial buy">None</Pair>
 {wallet&&<Pair name="Launch wallet"><CopyKey value={wallet}/></Pair>}
 <p className="micro">Preparing a launch publishes the logo and metadata. Your wallet will request a separate signature to create the coin. Network fees and account rent apply.</p>
 {!feed?.publishing&&!wallet&&<p className="inset micro">Public metadata hosting is not configured. You can review this draft locally.</p>}
 <Sign label="Publish metadata & preview" input={{kind:'launch',handle,name,symbol,description,destination,image}} onDone={r=>{R(r);move(4)}}/></div></div>}
 {step===4&&receipt&&<div className="stack centered"><Pair name="Launch signature"><Evidence signature={receipt.signature}/></Pair><a href={'/token/'+receipt.mint} className="btn primary">View token <ArrowRight/></a></div>}
 {step<4&&<div className="wizardfoot"><button disabled={step===0} onClick={()=>move(step-1)}><ArrowLeft/>Back</button>{step<3&&<button className="primary" disabled={!ready[step]} onClick={()=>move(step+1)}>Continue<ArrowRight/></button>}</div>}</section></>
}
export function TipForm({token}:{token:Token}){
 const [s,set]=useState('')
 return <div className="inset stack"><Field name="Forward SOL to the recorded destination"><input value={s} placeholder="0.00 SOL" inputMode="decimal" onChange={e=>set(e.target.value)}/></Field>
 {amount(s)>0?<Sign input={{kind:'tip',amount:amount(s),mint:token.mint}} destination={token.destination}/>:s&&<small>Use a positive amount with up to nine decimal places.</small>}</div>
}
export function Profile(){
 const {wallet}=useApp()
 return <><PageHead title="Creator profile" desc="Publish the wallet and destination people can use to support you."/>
 {!wallet?<Empty icon={Wallet} title="Connect a Solana wallet" desc="Sign a message to prove ownership before saving your profile."><Connect/></Empty>:<Gate><EditProfile/></Gate>}</>
}
function EditProfile(){
 const {wallet,feed,verify,refresh,setNotice}=useApp(),p=feed!.profiles.find(p=>p.wallet===wallet)
 const [name,N]=useState(p?.name||''),[bio,B]=useState(p?.bio||''),[destination,D]=useState(p?.destination||wallet),[error,E]=useState(''),[busy,set]=useState(false)
 async function change(action:'save'|'start'|'unlink'){
 try{E('');set(true);await verify()
 if(action==='start'){location.assign((await api<{url:string}>('x/start',{})).url);return}
 if(action==='unlink')await api('x/unlink',{})
 else await api('profile',{name,bio,destination} satisfies Pick<Person,'name'|'bio'|'destination'>)
 refresh();setNotice(action==='save'?'Profile saved':'X disconnected')
 }catch(e){E(message(e))}finally{set(false)}
 }
 return <section className="panel padded formgrid"><form className="stack" onSubmit={e=>{e.preventDefault();void change('save')}}>
 <Field name="Display name"><input required maxLength={50} value={name} onChange={e=>N(e.target.value)}/></Field><Field name="About you"><textarea value={bio} maxLength={240} onChange={e=>B(e.target.value)}/></Field><Field name="Preferred SOL destination"><input required value={destination} onChange={e=>D(e.target.value.trim())}/></Field>
 {!isKey(destination)&&<ErrorBox text="Enter a valid Solana address."/>}<p className="micro">Your name, bio, wallet and destination will be public. Changes apply to future launches. Confirm ownership of the receiving address independently.</p>
 <button className="primary" disabled={busy||!name.trim()||!isKey(destination)}>{busy?'Waiting for approval…':'Verify & save profile'}</button>
 {error&&<ErrorBox text={error}/>}</form>
 <div className="inset stack"><Pair name="Wallet"><CopyKey value={wallet}/></Pair><h3>X account</h3>
 {location.search.includes('x=failed')&&<ErrorBox text="X authorization failed, expired or is already linked to another wallet."/>}
 {p?.handle?<><b>@{p.handle}</b><button disabled={busy} onClick={()=>change('unlink')}>Disconnect X</button></>:feed!.oauth?<button disabled={!p||busy} onClick={()=>change('start')}><Xmark/>{p?'Connect X':'Save profile first'}</button>:<p className="micro">X sign-in is unavailable on this installation. No X identity is linked.</p>}
 {p&&<a className="plain" href={'/creator/'+wallet}>View profile <ArrowUpRight/></a>}</div></section>
}
function Spend({group}:{group:string}){
 const [rows,set]=useState([{to:'',s:''}])
 const payments=rows.map(r=>({to:r.to,amount:amount(r.s)}))
 const ok=payments.every(p=>isKey(p.to)&&p.amount>0)
 return <div className="stack">{rows.map((r,i)=><div key={i} className="payment"><Field name={'Recipient '+(i+1)}><input placeholder="Solana wallet address" value={r.to} onChange={e=>set(rows.map((v,j)=>i===j?{...v,to:e.target.value.trim()}:v))}/></Field><Field name="Amount in SOL"><input value={r.s} inputMode="decimal" placeholder="0.00" onChange={e=>set(rows.map((v,j)=>i===j?{...v,s:e.target.value}:v))}/></Field>{rows.length>1&&<button aria-label="Remove recipient" onClick={()=>set(rows.filter((_,j)=>i!==j))}><Trash2/></button>}</div>)}
 {group==='Community rewards'&&rows.length<6&&<button onClick={()=>set([...rows,{to:'',s:''}])}><Plus/>Add recipient</button>}
 {ok?<Sign input={{kind:group==='Community rewards'?'community':'growth',payments}}/>:<small>Provide a wallet and positive SOL amount for each recipient.</small>}</div>
}
const tools=['Buyback','Community rewards','Growth campaign']
function History(){
 const {verify,walletData}=useApp(),[rows,set]=useState<Receipt[]>(),[error,E]=useState('')
 async function check(){try{E('');await verify();set(await api<Receipt[]>('requests'))}catch(e){E(message(e))}}
 return <section className="panel"><Heading title="Wallet history" label="Recent transactions"><button onClick={check}>{rows?'Refresh':'Check TIPLY submissions'}</button></Heading>
 <div className="padded">{error&&<ErrorBox text={error}/>}
 {rows&&<div className="inset"><h3>TIPLY submissions</h3>{!rows.length&&<p>No submissions.</p>}{rows.map(r=><Pair name={r.kind+' · '+r.state} key={r.id}><Evidence signature={r.signature}/></Pair>)}</div>}
 {walletData?.history?.length?walletData.history.map(e=><Pair key={e.signature} name={(e.blockTime?when(e.blockTime*1000):'Time unavailable')+' · '+(e.err?'Failed':e.confirmationStatus||'Unknown')}><Evidence signature={e.signature}/></Pair>):<p>{walletData?.history?'No wallet transactions found.':'History unavailable.'}</p>}</div></section>
}
export function Vaults(){
 const {wallet,walletData,walletError,refresh,feed}=useApp(),[tool,set]=useState(tools[0])
 const events=feed?.events.filter(e=>e.wallet===wallet)||[],tokens=feed?.tokens.filter(t=>t.wallet===wallet)||[]
 return <><PageHead label="Creator treasury · Solana" title="Creator vaults" desc="Manage rewards, buybacks and community payments."><span className="plain micro"><ShieldCheck/> Wallet approval required</span></PageHead>
 {!wallet?<><div className="ruled"><Empty icon={Wallet} title="Your wallet. Your vault." desc="Connect your Solana wallet to see your balance and approve expenses."><Connect/></Empty></div>
 <div className="trio">{[RefreshCw,UsersRound,ArrowUpRight].map((I,i)=><div key={i}><I/><h3>{tools[i]}</h3><p>{['Open the coin on pump.fun to buy it directly from your wallet.','Send SOL to multiple recipients in a single transaction.','Pay a campaign partner from your Solana wallet.'][i]}</p></div>)}</div>
 <div className="actions"><a className="btn" href="/explore">Explore creator coins <ArrowRight/></a><a className="plain" href="/profile">Set up creator profile <ArrowRight/></a></div></>:
 <><section className="panel"><Heading label="Solana mainnet" title="Launch wallet"><div className="actions"><button aria-label="Refresh balance" className="icon" onClick={refresh}><RefreshCw/></button><a href="/profile" className="btn">Edit profile</a></div></Heading>
 <div className="padded stack"><CopyKey value={wallet} full/>{walletError?<ErrorBox text={walletError} retry={refresh}/>:!walletData?<Loading/>:<><Pair name="Wallet balance">{sol(walletData.balance)}</Pair><Pair name="Uncollected curve rewards">{walletData.claimable===null?'Unavailable':sol(walletData.claimable)}</Pair>{!!walletData.claimable&&<Sign input={{kind:'collect'}} label="Preview collection"/>}</>}
 <Gate><Pair name="Collected via TIPLY">{sol(total(events.filter(e=>e.kind==='collect')))}</Pair><Pair name="Tips sent via TIPLY">{sol(total(events.filter(e=>e.kind==='tip')))}</Pair><p className="micro">Uncollected rewards cover the wallet’s pump.fun bonding curves. They exclude migrated pools. Only finalized TIPLY transactions count toward these totals.</p><a className="plain" href="/routes">Inspect a route to forward SOL <ArrowRight/></a></Gate></div></section>
 <section className="panel padded stack"><Switch label="Vault tools" active={tool} select={set} options={tools}/>{tool==='Buyback'?tokens.length?tokens.map(t=><External className="btn" key={t.mint} href={'https://pump.fun/coin/'+t.mint}>Buy ${t.symbol} on pump.fun <ArrowUpRight/></External>):<p>No TIPLY launches for this wallet. <a className="plain" href="/explore">Explore coins <ArrowRight/></a></p>:<Spend key={tool} group={tool}/>}</section><History/></>}
 </>
}
