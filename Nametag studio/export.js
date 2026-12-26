/* Store the measured changes as a lossless, transparent animated PNG. */
(()=>{
'use strict';
const u32=x=>Uint8Array.of(x>>>24,x>>>16,x>>>8,x);
const u16=x=>Uint8Array.of(x>>>8,x);
const lut=Uint32Array.from({length:256},(_,i)=>{
 for(let b=0;b<8;b++)i=(i>>>1)^((i&1)?0xedb88320:0);
 return i>>>0;
});
function chunk(tag,...blocks){
 const head=new TextEncoder().encode(tag);
 let crc=0xffffffff;
 for(const part of [head,...blocks])for(const b of part)crc=lut[(crc^b)&255]^(crc>>>8);
 return [u32(blocks.reduce((n,b)=>n+b.length,0)),head,...blocks,u32(crc^0xffffffff)];
}
async function animation(model,scale=1,progress=()=>{}){
 const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
 const w=c.width=Math.ceil(model.width*scale),h=c.height=Math.ceil(model.height*scale);
 const times=model.schedule,bytes=[Uint8Array.of(137,80,78,71,13,10,26,10),
  ...chunk('IHDR',u32(w),u32(h),Uint8Array.of(8,6,0,0,0)),...chunk('acTL',u32(times.length),u32(0))];
 if(w>16384||w*h>12000000)throw Error('Choose a smaller export size for this text.');
 let seq=0;
 for(let i=0;i<times.length;i++){
  const t=times[i],delay=(times[i+1]??model.duration)-t;
  ctx.clearRect(0,0,w,h);model.draw(ctx,t,scale);
  const pixels=ctx.getImageData(0,0,w,h).data;
  const raw=new Uint8Array((4*w+1)*h);
  for(let row=0;row<h;row++)raw.set(pixels.subarray(w*4*row,w*4*(row+1)),row*(4*w+1)+1);
  const stream=new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'));
  const compressed=new Uint8Array(await new Response(stream).arrayBuffer());
  bytes.push(...chunk('fcTL',u32(seq++),u32(w),u32(h),u32(0),u32(0),u16(delay),u16(1000),Uint8Array.of(0,0)));
  bytes.push(...(i?chunk('fdAT',u32(seq++),compressed):chunk('IDAT',compressed)));
  progress(i+1,times.length);
  if(i%8===0)await new Promise(r=>setTimeout(r,0))
 }
 return new Blob([...bytes,...chunk('IEND')],{type:'image/png'});
}
globalThis.Nametags.animation=animation;
})();
