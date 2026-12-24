import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {generateKeyPairSync,sign} from 'node:crypto'
import {createRequire} from 'node:module'
import {Keypair,TransactionMessage,VersionedTransaction,SystemProgram} from '@solana/web3.js'
import bs58 from 'bs58'
import {address,challenge,openStore,authenticate,hash,saveProfile,random} from '../server/store.ts'
import {amount,pump} from '../src/model.ts'
import {readImage,intent,validTransfers,launchInstructions,sameMessage,submit,recordFinalized} from '../server/chain.ts'
const owner=generateKeyPairSync('ed25519')
const wallet=bs58.encode(owner.publicKey.export({format:'der',type:'spki'}).subarray(-32))
const signature=(message:string)=>bs58.encode(sign(null,Buffer.from(message),owner.privateKey))
const origin='http://127.0.0.1:4173'
function temp(){
 const path=mkdtempSync(join(tmpdir(),'tiply-unit-'))
 const db=openStore(path)
 return {path,db,close(){if(db.isOpen)db.close();rmSync(path,{recursive:true,force:true})}}
}
test('Lamport parsing preserves nine decimals and rejects ambiguous or negative amounts',()=>{
 assert.equal(amount('0.000000001'),1)
 assert.equal(amount('3.000012345'),3000012345)
 for(const s of ['-1','0.0000000001','1e3','30 SOL','0','9007200'])assert.equal(amount(s),0)
})
test('Only valid Solana destinations and bounded distinct payment lists are accepted',()=>{
 assert.equal(address.parse(wallet),wallet)
 for(const s of ['','0x869c','broken',SystemProgram.programId.toString()])assert.ok(!address.safeParse(s).success)
 const p={to:wallet,amount:50}
 assert.throws(()=>validTransfers([p],wallet))
 assert.throws(()=>validTransfers([p,p],'different'))
 assert.throws(()=>intent.parse({kind:'community',payments:Array(7).fill(p)}))
 assert.throws(()=>intent.parse({kind:'tip',mint:wallet,amount:1,destination:wallet}))
 assert.throws(()=>intent.parse({kind:'tip',mint:wallet,amount:1.5}))
})
test('Upload validation preserves logo bytes and rejects oversized or mislabeled images',()=>{
 const bytes=readFileSync('public/tiply.png')
 const uri='data:image/png;base64,'+bytes.toString('base64')
 assert.deepEqual(readImage(uri).bytes,bytes)
 assert.throws(()=>readImage(uri.replace('png','webp')))
 assert.throws(()=>readImage('data:image/svg+xml;base64,PHN2Zz4='))
 assert.throws(()=>readImage('data:image/png;base64,'+Buffer.concat([bytes,bytes]).toString('base64')))
})
test('Challenges are bound to the address, origin, signature, expiry and one-time nonce',t=>{
 const tmp=temp();t.after(tmp.close)
 const c=challenge(tmp.db,origin,wallet)
 assert.ok(c.message.includes(origin)&&c.message.includes(wallet))
 const sig=signature(c.message)
 const session=authenticate(tmp.db,c.nonce,sig)
 assert.equal(session.wallet,wallet)
 assert.ok(tmp.db.prepare('SELECT 1 FROM sessions WHERE id=?').get(hash(session.token)))
 assert.throws(()=>authenticate(tmp.db,c.nonce,sig))
 const second=challenge(tmp.db,origin,wallet)
 assert.throws(()=>authenticate(tmp.db,second.nonce,signature(second.message+'!')))
 const third=challenge(tmp.db,origin,wallet)
 tmp.db.exec('UPDATE auth SET expires=0')
 assert.throws(()=>authenticate(tmp.db,third.nonce,signature(third.message)))
})
test('Creator edits persist across SQLite reopen, without unverified X claims or seeded events',t=>{
 const tmp=temp();t.after(tmp.close)
 const p={name:'Initial',bio:'Test database only',destination:wallet}
 saveProfile(tmp.db,wallet,p)
 saveProfile(tmp.db,wallet,{...p,name:'Updated'})
 assert.throws(()=>saveProfile(tmp.db,wallet,{...p,handle:'unverified'}))
 tmp.db.close()
 const db=openStore(tmp.path)
 assert.equal(db.prepare('SELECT name FROM profiles').get()?.name,'Updated')
 assert.equal(db.prepare('SELECT handle FROM profiles').get()?.handle,null)
 for(const name of ['tokens','ledger','requests'])assert.equal(db.prepare('SELECT count(*) AS n FROM '+name).get()?.n,0)
 db.close()
})
test('Official SDK constructs an unsigned create_v2 with the chosen creator and no buy',async()=>{
 const user=Keypair.generate().publicKey,mint=Keypair.generate().publicKey
 const [compute,ix]=await launchInstructions(user,mint,'Unit','UNIT','https://example.org/meta.json')
 assert.equal(compute.data.toString('hex'),'02801a0600')
 assert.equal(ix.programId.toString(),pump)
 assert.equal(ix.data.subarray(0,8).toString('hex'),'d6904cec5f8b31b4')
 assert.ok(ix.keys[0].pubkey.equals(mint)&&ix.keys[5].pubkey.equals(user))
 assert.equal(ix.data.subarray(-11).toString('hex'),'00'.repeat(11))
})
test('Mismatched, unsigned or failed transactions cannot enter the ledger',async t=>{
 const tmp=temp();t.after(tmp.close)
 const user=Keypair.generate().publicKey,to=Keypair.generate().publicKey
 const make=(amount:number)=>new VersionedTransaction(new TransactionMessage({payerKey:user,recentBlockhash:to.toString(),instructions:[SystemProgram.transfer({fromPubkey:user,toPubkey:to,lamports:amount})]}).compileToV0Message())
 const tx=make(1),wire=Buffer.from(tx.serialize()).toString('base64'),id=random()
 assert.ok(sameMessage(tx,wire))
 assert.ok(!sameMessage(make(2),wire))
 tmp.db.prepare("INSERT INTO requests(id,wallet,kind,wire,details,expires,height,state) VALUES(?,?,?,?,?,?,?,'prepared')").run(id,user.toString(),'growth',wire,'{}',Date.now()+10000,0)
 await assert.rejects(()=>submit(tmp.db,user.toString(),id,wire))
 await assert.rejects(()=>submit(tmp.db,wallet,id,wire))
 const row=tmp.db.prepare('SELECT * FROM requests').get() as Parameters<typeof recordFinalized>[1]
 const failed={transaction:{message:tx.message,signatures:[]},meta:{err:'failure'}} as unknown as Parameters<typeof recordFinalized>[2]
 assert.throws(()=>recordFinalized(tmp.db,row,failed))
 assert.equal(tmp.db.prepare('SELECT * FROM ledger').get(),undefined)
})
test('Unsigned integer adapter matches Solana layouts, checks bounds and preserves endianness',()=>{
 const require=createRequire(import.meta.url)
 const codec=require('bigint-buffer')
 assert.equal(require('bigint-buffer/package.json').name,'@tiply/integer-codec')
 for(const width of [8,16,24,32]){
 const n=(1n<<BigInt(8*width))-127n
 const little=codec.toBufferLE(n,width),big=codec.toBufferBE(n,width)
 assert.equal(codec.toBigIntLE(little),n);assert.equal(codec.toBigIntBE(big),n)
 assert.deepEqual(Buffer.from(little).reverse(),big)
 }
 assert.throws(()=>codec.toBufferBE(256n,1))
 assert.throws(()=>codec.toBufferLE(-1n,8))
 assert.throws(()=>codec.toBigIntLE(Buffer.alloc(33)))
 const {u64}=require('@solana/buffer-layout-utils')
 const bytes=Buffer.alloc(8)
 u64().encode(123456789n,bytes,0)
 assert.equal(bytes.readBigUInt64LE(),123456789n);assert.equal(u64().decode(bytes,0),123456789n)
})


