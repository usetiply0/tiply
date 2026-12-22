export type CoinListing={mint:string;creator:string;name:string;symbol:string;created:number;image:string|null;marketCapUsd?:number}
export type Discovery={more?:boolean;coins:CoinListing[];updated:number|null;state:'ready'|'partial'|'unavailable'|'limited';retry:number}
export function mergeCoins(old:CoinListing[],fresh:CoinListing[]){
 const byMint=new Map(old.map(c=>[c.mint,c]))
 for(const c of fresh)byMint.set(c.mint,c)
 return [...byMint.values()].sort((a,b)=>b.created-a.created).slice(0,96)
}
