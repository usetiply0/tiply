export type Profile={wallet:string;name:string;bio:string;destination:string;handle:string|null;updated:number}
export type Launch={mint:string;wallet:string;name:string;symbol:string;description:string;handle:string;destination:string;image:string;uri:string;bps:number;signature:string;time:number}
export type Payment={to:string;amount:number}
export type Entry={kind:'launch'|'collect'|'tip'|'community'|'growth';wallet:string;mint:string|null;amount:number;payments:Payment[];signature:string;time:number}
export type Feed={tokens:Launch[];profiles:Profile[];events:Entry[];mint:string|null;publishing:boolean;oauth:boolean}
export type Draft={name:string;symbol:string;description:string;handle:string;destination:string;image:string;mint:string;kind:'launch'}
export type Intent=Draft|{kind:'tip';mint:string;amount:number}|{kind:'collect'}|{kind:'community'|'growth';payments:Payment[]}
export type Prepared={id:string;wire:string;fee:number;cost:number;payments:Payment[];uri?:string;mint?:string;expires:number;kind:Entry['kind'];wallet:string}
export type Receipt={id:string;state:'pending'|'finalized'|'failed'|'expired';signature:string;mint?:string;kind:Entry['kind'];reason?:string}
export type WalletData={balance:number;claimable:number|null;history:{signature:string;err:unknown;blockTime:number|null;confirmationStatus?:string}[]|null}
export const compact=(s:string)=>s.slice(0,5)+'…'+s.slice(-5)
export const sol=(n:number)=>new Intl.NumberFormat('en-US',{maximumFractionDigits:9}).format(n/1e9)+' SOL'
export const amount=(s:string)=>{if(!/^\d{1,7}(?:\.\d{1,9})?$/.test(s)) return 0;const [whole,fraction='']=s.split('.');const n=Number(whole+fraction.padEnd(9,'0'));return Number.isSafeInteger(n)?n:0}
export const validX=/^[A-Za-z0-9_]{1,15}$/
export const network='5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d'
export const pump='6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P'
