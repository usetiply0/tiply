import {DatabaseSync} from 'node:sqlite'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash,randomBytes,createPublicKey,verify} from 'node:crypto'
import bs58 from 'bs58'
import {PublicKey} from '@solana/web3.js'
import { z } from 'zod'

export const now=()=>Date.now()
export const random=()=>randomBytes(32).toString('base64url')
export const hash=(val:string|Buffer)=>createHash('sha256').update(val).digest('hex')
export class Problem extends Error{
 status:number
 constructor(message:string,status=400){super(message);this.status=status}
}
export const address=z.string().min(32).max(44).refine(s=>{try{return new PublicKey(s).toBase58()===s&&PublicKey.isOnCurve(s)&&s!==PublicKey.default.toBase58()}catch{return false}},'Enter a Solana wallet address.')
export const id=z.string().regex(/^[\w-]{43}$/)
export const verifyMessage=(wallet:string,message:string|Uint8Array,sig:string)=>{
 try{
 const key=createPublicKey({key:Buffer.concat([Buffer.from('302a300506032b6570032100','hex'),bs58.decode(wallet)]),format:'der',type:'spki'})
 return verify(null,Buffer.from(message),key,bs58.decode(sig))
 }catch{return false}
}
export function openStore(path:string){
 mkdirSync(path,{recursive:true})
 const db=new DatabaseSync(join(path,'tiply.sqlite'))
 db.exec(`
 PRAGMA journal_mode=WAL;
 PRAGMA foreign_keys=ON;
 PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS auth(id TEXT PRIMARY KEY, wallet TEXT NOT NULL, message TEXT NOT NULL, expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,wallet TEXT NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS oauth(state TEXT PRIMARY KEY,session TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,verifier TEXT NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS profiles(wallet TEXT PRIMARY KEY,name TEXT NOT NULL,bio TEXT NOT NULL,destination TEXT NOT NULL,updated INTEGER NOT NULL,handle TEXT COLLATE NOCASE UNIQUE,xid TEXT UNIQUE);
 CREATE TABLE IF NOT EXISTS tokens(mint TEXT PRIMARY KEY, wallet TEXT NOT NULL, name TEXT NOT NULL,symbol TEXT NOT NULL, description TEXT NOT NULL,handle TEXT NOT NULL COLLATE NOCASE,destination TEXT NOT NULL,image TEXT NOT NULL,uri TEXT NOT NULL,bps INTEGER NOT NULL,signature TEXT UNIQUE NOT NULL,time INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS ledger(signature TEXT PRIMARY KEY,kind TEXT NOT NULL,wallet TEXT NOT NULL, mint TEXT REFERENCES tokens(mint),amount INTEGER NOT NULL CHECK(amount>=0),payments TEXT NOT NULL,time INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS requests(id TEXT PRIMARY KEY,wallet TEXT NOT NULL,kind TEXT NOT NULL,wire TEXT NOT NULL,details TEXT NOT NULL,expires INTEGER NOT NULL,height INTEGER NOT NULL,signature TEXT UNIQUE,state TEXT NOT NULL,reason TEXT);
 CREATE INDEX IF NOT EXISTS pending ON requests(state,wallet);
 CREATE INDEX IF NOT EXISTS timeline ON ledger(time DESC);
 `)
 return db
}
export type Store=ReturnType<typeof openStore>
export function challenge(db:Store,origin:string,wallet:string){
 const nonce=random(),expires=now()+300000
 const message=[new URL(origin).host+' wants you to sign in with your Solana account:',wallet,'','Sign in to TIPLY to manage your profile and prepare transactions. This message does not authorize transfers.','','URI: '+origin,'Version: 1','Chain ID: solana:mainnet','Nonce: '+nonce,'Issued At: '+new Date().toISOString(),'Expiration Time: '+new Date(expires).toISOString()].join('\n')
 db.prepare('INSERT INTO auth VALUES(?,?,?,?)').run(nonce,wallet,message,expires)
 return {nonce,message}
}
export function authenticate(db:Store,nonce:string,sig:string){
 const issued=db.prepare('DELETE FROM auth WHERE id=? AND expires>? RETURNING wallet,message').get(nonce,now())
 if(!issued||!verifyMessage(String(issued.wallet),String(issued.message),sig))throw new Problem('Signature rejected or challenge expired. Sign in again.',401)
 const token=random()
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(token),issued.wallet,now()+1000*3600*8)
 return {token,wallet:issued.wallet}
}
export function clean(db:Store){
 for(const table of ['sessions','auth','oauth'])db.prepare('DELETE FROM '+table+' WHERE expires<=?').run(now())
 db.prepare("DELETE FROM requests WHERE state='prepared' AND expires<?").run(now()-3600000)
}
export function saveProfile(db:Store,wallet:string,input:unknown){
 const {name,bio,destination}=z.object({name:z.string().trim().min(1).max(50),bio:z.string().trim().max(240),destination:address}).strict().parse(input)
 db.prepare('INSERT INTO profiles(wallet,name,bio,destination,updated) VALUES(?,?,?,?,?) ON CONFLICT(wallet) DO UPDATE SET name=excluded.name,bio=excluded.bio,destination=excluded.destination,updated=excluded.updated').run(wallet,name,bio,destination,now())
}
