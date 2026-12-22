import {historyStore} from './history.ts'
import {validMint,discovery,imageFor,metadataPath} from './discovery.ts'
import express,{type Request,type Response,type NextFunction} from 'express'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import {rateLimit} from 'express-rate-limit'
import {join,resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
import {z} from 'zod'
import {challenge,authenticate,saveProfile,openStore,hash,now,address,id,random,Problem,clean} from './store.ts'
import {mainnet,prepare,submit,reconcile,walletView} from './chain.ts'
import {validX} from '../src/model.ts'

const env=process.env,railway=!!(env.RAILWAY_PROJECT_ID||env.RAILWAY_ENVIRONMENT_ID||env.RAILWAY_PUBLIC_DOMAIN),port=Number(env.PORT||4173),host=env.HOST||(railway?'0.0.0.0':'127.0.0.1'),origin=new URL(env.APP_ORIGIN||(env.RAILWAY_PUBLIC_DOMAIN?'https://'+env.RAILWAY_PUBLIC_DOMAIN:'')||'http://127.0.0.1:'+port).origin
const secure=origin.startsWith('https://'),publicOrigin=env.PUBLIC_ORIGIN?new URL(env.PUBLIC_ORIGIN).origin:''
if(publicOrigin&&(!publicOrigin.startsWith('https://')||/^(localhost|127\.|\[::1\])/.test(new URL(publicOrigin).hostname)))throw Error('PUBLIC_ORIGIN must point to a public HTTPS deployment.')
if(!secure&&!['127.0.0.1','localhost','[::1]'].includes(new URL(origin).hostname))throw Error('Use HTTPS for a public site.')
const dataDir=resolve(env.DATA_DIR||(railway?'/data':'data')),media=join(dataDir,'media')
mkdirSync(media,{recursive:true})
const db=openStore(dataDir),app=express()
const oauth=!!(env.X_CLIENT_ID&&env.X_CLIENT_SECRET),callback=origin+'/api/x/callback'
const cookie={sameSite:'lax',httpOnly:true,secure,path:'/'} as const
const mint=validMint(env.TIPLY_MINT)
app.disable('x-powered-by')
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],imgSrc:['https://pump.mypinata.cloud','https://ipfs.filebase.io',"'self'",'blob:','data:',...(publicOrigin?[publicOrigin]:[])],connectSrc:["'self'"],objectSrc:["'none'"],frameAncestors:["'none'"],formAction:["'self'"],upgradeInsecureRequests:secure?[]:null}},crossOriginOpenerPolicy:{policy:'same-origin-allow-popups'},strictTransportSecurity:secure?undefined:false,referrerPolicy:{policy:'no-referrer'}}))
app.use('/media',(_,res,next)=>{res.set('Cross-Origin-Resource-Policy','cross-origin');res.set('Access-Control-Allow-Origin','*');next()},express.static(media,{maxAge:'365d',immutable:true,index:false,fallthrough:false}))
const api=express.Router()
app.use('/api',api)
api.use(cookieParser(),rateLimit({windowMs:60000,limit:240,legacyHeaders:false,standardHeaders:true,message:{error:'Too many requests. Try again in a minute.'}}))
const limit=rateLimit({windowMs:60000,limit:18,message:{error:'Please wait a minute before trying again.'}})
api.use((req,res,next)=>{
 res.set('Cache-Control','no-store')
 if(req.method!=='GET'&&(req.get('origin')!==origin||!req.is('application/json')))throw new Problem('Use the configured site origin and JSON.',403)
 next()
},express.json({limit:'370kb'}))
const sid=(req:Request)=>hash(String(req.cookies.tiply||''))
function session(req:Request){
 const s=db.prepare('SELECT wallet FROM sessions WHERE id=? AND expires>?').get(sid(req),now())
 if(!s)throw new Problem('Verify your wallet to continue.',401)
 return String(s.wallet)
}
api.get('/feed',(_,res)=>{
 const profiles=db.prepare('SELECT wallet,name,bio,destination,handle,updated FROM profiles ORDER BY updated DESC').all()
 const tokens=db.prepare('SELECT * FROM tokens ORDER BY time DESC').all()
 const events=db.prepare('SELECT * FROM ledger ORDER BY time DESC').all().map(e=>({...e,payments:JSON.parse(String(e.payments))}))
 res.json({profiles,tokens,events,mint,publishing:!!publicOrigin,oauth})
})
const history=historyStore(db,metadataPath)
api.get('/discovery',async(req,res)=>res.json(history.page(await discovery(),req.query)))
api.get('/art/:mint',async(req,res)=>{
 const image=await imageFor(req.params.mint,history.path(req.params.mint))
 if(!image){res.sendStatus(404);return}
 res.set('Cache-Control','public, max-age=300').redirect((req.query.gateway==='backup'?'https://ipfs.filebase.io/ipfs/':'https://pump.mypinata.cloud/ipfs/')+image)
})
api.get('/network',async(_,res)=>res.json({genesis:await mainnet()}))
api.get('/wallet/:wallet',limit,async(req,res)=>res.json(await walletView(address.parse(req.params.wallet))))
api.post('/challenge',limit,(req,res)=>res.json(challenge(db,origin,address.parse(req.body.wallet))))
api.post('/verify',limit,(req,res)=>{
 const {nonce,signature}=z.object({nonce:id,signature:z.string().min(64).max(90)}).parse(req.body)
 const auth=authenticate(db,nonce,signature)
 db.prepare('DELETE FROM sessions WHERE id=?').run(sid(req))
 res.cookie('tiply',auth.token,{...cookie,maxAge:28800000}).json({wallet:auth.wallet})
})
api.get('/session',(req,res)=>res.json(db.prepare('SELECT wallet FROM sessions WHERE id=? AND expires>?').get(sid(req),now())||{wallet:null}))
api.post('/logout',(req,res)=>{
 db.prepare('DELETE FROM sessions WHERE id=?').run(sid(req))
 res.clearCookie('tiply',cookie).json({ok:true})
})
api.post('/profile',(req,res)=>{saveProfile(db,session(req),req.body);res.json({ok:true})})
api.post('/x/start',limit,(req,res)=>{
 const wallet=session(req)
 if(!oauth)throw new Problem('X OAuth credentials are not configured.',503)
 if(!db.prepare('SELECT wallet FROM profiles WHERE wallet=?').get(wallet))throw new Problem('Save your profile first.')
 const state=random(),verifier=random()
 db.prepare('INSERT INTO oauth VALUES(?,?,?,?)').run(hash(state),sid(req),verifier,now()+600000)
 const params=new URLSearchParams({response_type:'code',client_id:env.X_CLIENT_ID!,redirect_uri:callback,scope:'users.read tweet.read',state,code_challenge:Buffer.from(hash(verifier),'hex').toString('base64url'),code_challenge_method:'S256'})
 res.json({url:'https://x.com/i/oauth2/authorize?'+params})
})
api.get('/x/callback',async(req,res)=>{
 try{
 const wallet=session(req)
 const saved=db.prepare('DELETE FROM oauth WHERE state=? AND session=? AND expires>? RETURNING verifier').get(hash(id.parse(req.query.state)),sid(req),now())
 if(!saved||!oauth||!req.query.code)throw Error()
 const token=await fetch('https://api.x.com/2/oauth2/token',{method:'POST',signal:AbortSignal.timeout(12000),headers:{Authorization:'Basic '+Buffer.from(encodeURIComponent(env.X_CLIENT_ID!)+':'+encodeURIComponent(env.X_CLIENT_SECRET!)).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code:z.string().max(2048).parse(req.query.code),grant_type:'authorization_code',redirect_uri:callback,code_verifier:String(saved.verifier)})})
 if(!token.ok)throw Error()
 const access=z.string().min(1).parse((await token.json()).access_token)
 const who=await fetch('https://api.x.com/2/users/me',{headers:{Authorization:'Bearer '+access},signal:AbortSignal.timeout(12000)})
 if(!who.ok||session(req)!==wallet)throw Error()
 const {id:xid,username}=z.object({id:z.string().regex(/^\d+$/),username:z.string().regex(validX)}).parse((await who.json()).data)
 if(!db.prepare('UPDATE profiles SET xid=?,handle=?,updated=? WHERE wallet=?').run(xid,username,now(),wallet).changes)throw Error()
 res.redirect('/profile?x=linked')
 }catch{res.redirect('/profile?x=failed')}
})
api.post('/x/unlink',(req,res)=>{
 db.prepare('UPDATE profiles SET xid=NULL,handle=NULL,updated=? WHERE wallet=?').run(now(),session(req))
 db.prepare('DELETE FROM oauth WHERE session=?').run(sid(req))
 res.json({ok:true})
})
api.post('/prepare',limit,async(req,res)=>res.json(await prepare(db,session(req),req.body,media,publicOrigin)))
api.post('/send',limit,async(req,res)=>res.json(await submit(db,session(req),id.parse(req.body.id),z.string().max(2000).parse(req.body.wire))))
api.get('/requests',(req,res)=>res.json(db.prepare("SELECT id,kind,state,signature,reason FROM requests WHERE wallet=? AND signature IS NOT NULL ORDER BY expires DESC LIMIT 30").all(session(req))))
api.get('/requests/:id',async(req,res)=>res.json(await reconcile(db,session(req),id.parse(req.params.id))))
api.use((_,res)=>res.status(404).json({error:'Unknown endpoint.'}))
app.use(express.static('dist',{index:false}))
app.get('/{*splat}',(req,res)=>{
 if(!/^\/(?:explore|vaults|tips|analytics|launch|routes|docs|profile|token\/[\w-]+|creator\/[\w-]+)?$/.test(req.path))res.status(404)
 res.sendFile(resolve('dist/index.html'))
})
app.use((e:Error & {status?:number},_:Request,res:Response,_next:NextFunction)=>{
 void _next
 if(e instanceof z.ZodError){res.status(400).json({error:'Check your input. '+e.issues[0].message});return}
 const code=e instanceof Problem?e.status:[400,404,413].includes(e.status||0)?e.status!:503
 res.status(code).json({error:e instanceof Problem?e.message:code===413?'Upload too large.':code===404?'Not found.':code===400?'Invalid request.':'Service unavailable. Check the Solana RPC or retry shortly.'})
})
let working=false
async function indexPending(){
 if(working)return
 working=true
 try{
 clean(db)
 const rows=db.prepare("SELECT id,wallet FROM requests WHERE state='pending' ORDER BY expires LIMIT 12").all()
 for(const r of rows)await reconcile(db,String(r.wallet),String(r.id)).catch(()=>{})
 }finally{working=false}
}
setInterval(indexPending,18000).unref()
app.listen(port,host,()=>console.log('TIPLY listening at '+origin))


