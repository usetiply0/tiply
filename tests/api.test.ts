import test from 'node:test'
import assert from 'node:assert/strict'
import {generateKeyPairSync,sign} from 'node:crypto'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {createServer} from 'node:net'
import bs58 from 'bs58'
test('HTTP routes, authentication, session isolation, persistence and API failures', {timeout:40000},async t=>{
 const base=mkdtempSync(join(tmpdir(),'tiply-http-'))
 const probe=createServer().listen(0,'127.0.0.1')
 await once(probe,'listening')
 const address=probe.address()
 if(typeof address==='string'||!address)throw Error('Could not get ephemeral port')
 const port=String(address.port),origin='http://127.0.0.1:'+port
 await new Promise<void>((resolve)=>probe.close(()=>resolve()))
 const app=spawn(process.execPath,['server/index.ts'],{windowsHide:true,env:{...process.env,PORT:port,HOST:'127.0.0.1',APP_ORIGIN:origin,DATA_DIR:base,X_CLIENT_ID:'',X_CLIENT_SECRET:'',PUBLIC_ORIGIN:'',TIPLY_MINT:'',SOLANA_RPC_URL:'http://127.0.0.1:1'}})
 t.after(async()=>{if(app.exitCode===null){const done=once(app,'exit');app.kill();await done}rmSync(base,{recursive:true,force:true,maxRetries:4})})
 await once(app.stdout,'data')
 let cookie=''
 const post=(path:string,data:unknown,from=origin)=>fetch(origin+'/api/'+path,{method:'POST',headers:{origin:from,cookie,'content-type':'application/json'},body:JSON.stringify(data)})
 const get=(path:string)=>fetch(origin+path,{headers:{cookie},redirect:'manual'})
 const key=generateKeyPairSync('ed25519'),wallet=bs58.encode(key.publicKey.export({type:'spki',format:'der'}).subarray(-32))
 const profile={name:'QA fixture',bio:'Isolated test only',destination:wallet}
 assert.equal((await post('profile',profile)).status,401)
 assert.equal((await post('challenge',{wallet},'https://example.invalid')).status,403)
 assert.equal((await post('challenge',{wallet:'invalid'})).status,400)
 assert.equal((await get('/api/network')).status,503)
 assert.equal((await get('/api/unknown')).status,404)
 assert.equal((await get('/api/x/callback?code=no&state=no')).headers.get('location'),'/profile?x=failed')
 const c=await(await post('challenge',{wallet})).json()
 const signed={nonce:c.nonce,signature:bs58.encode(sign(null,Buffer.from(c.message),key.privateKey))}
 const verify=await post('verify',signed)
 assert.equal(verify.status,200)
 const set=verify.headers.get('set-cookie')!
 assert.match(set,/HttpOnly/);assert.match(set,/SameSite=Lax/);cookie=set.split(';')[0]
 assert.equal((await post('verify',signed)).status,401)
 assert.equal((await post('profile',{...profile,handle:'unverified'})).status,400)
 assert.equal((await post('profile',profile)).status,200)
 const feed=await(await get('/api/feed')).json()
 assert.equal(feed.profiles[0].wallet,wallet)
 assert.equal(feed.profiles[0].handle,null)
 assert.deepEqual(feed.events,[])
 assert.equal((await post('x/start',{})).status,503)
 assert.equal((await post('prepare',{kind:'tip',mint:wallet,amount:-1})).status,400)
 assert.equal((await post('send',{id:'malformed'})).status,400)
 assert.equal((await post('logout',{})).status,200)
 assert.equal((await post('profile',profile)).status,401)
 if((await import('node:fs')).existsSync('dist/index.html')){
 for(const route of ['/','/launch','/explore','/vaults','/analytics','/routes','/docs','/tips','/profile','/token/'+wallet,'/creator/'+wallet]){
 const r=await get(route);assert.equal(r.status,200);assert.match(await r.text(),/TIPLY/)
 }
 assert.equal((await get('/not-a-page')).status,404)
 }
})
