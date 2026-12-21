'use strict'
// Solana buffer-layout-utils uses unsigned integers up to 256 bits.
// Bound lengths and reject overflow instead of truncating values.
const {Buffer}=require('node:buffer')
function checkSize(width){
 if(!Number.isInteger(width)||width<0||width>32)throw RangeError('Unsupported integer width')
}
function decode(bytes,little){
 if(!Buffer.isBuffer(bytes))throw TypeError('Expected a Buffer')
 checkSize(bytes.length)
 let value=0n
 for(let i=0;i<bytes.length;i++)value=(value<<8n)|BigInt(bytes[little?bytes.length-1-i:i])
 return value
}
function encode(value,width,little){
 checkSize(width)
 if(typeof value!=='bigint'||value<0n||value>=(1n<<BigInt(8*width)))throw RangeError('Unsigned value exceeds field')
 const out=Buffer.alloc(width)
 for(let i=0;i<width;i++){
 out[little?i:width-i-1]=Number(value&255n)
 value>>=8n
 }
 return out
}
exports.toBigIntLE=(bytes)=>decode(bytes,true)
exports.toBigIntBE=(bytes)=>decode(bytes,false)
exports.toBufferLE=(value,width)=>encode(value,width,true)
exports.toBufferBE=(value,width)=>encode(value,width,false)
