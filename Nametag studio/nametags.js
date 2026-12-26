/* vHack nametag measurements. Use with measurements.js. No player, network or game required. */
(() => {
'use strict';
const data = globalThis.vNFTMeasurements;
const wave = data.text.waves;
const table = [
 ['star','Stars',242,1820,'Up to six stars fall across the text. Their positions come from matching the four-point shape in the recording.'],
 ['snow','Snow',71,1550,'The flake shape combines 456 clear samples. The flake centres follow the recorded positions.'],
 ['matrix','Matrix',483,2600,'The green trails come from the footage. Matching columns in nearby frames supply some detail where the grey letters blocked them.'],
 ['spider','Spider',389,1620,'The thread, spider and swing come from one recorded pass. The spider sits to the right of the new name.'],
 ['glitch','Glitch',39,2740,'Horizontal strips move sideways at the recorded times. The strip heights follow the new lettering.'],
 ['stripes','Stripes',40,1410,'These dashes were isolated by comparing the moving pixels with the same label at rest.'],
 ['typed','Typed',42,760,'One character appears about every 139 ms. The underscore follows the text until the last character.'],
 ['wobble','Wobble',70,460,'Each character follows the measured lift and return. The next character starts about 99 ms later.'],
 ['blue','Bubbles 1',41,1490,'Blue rings follow 14 fitted paths. Their shapes come from unobstructed bubbles.'],
 ['pink','Bubbles 2',41,1490,'Pink rings follow 13 fitted paths. The text covers some of their earliest frames.'],
 ['purple','Bubbles 3',41,1490,'Purple rings follow 14 fitted paths. A fitted path ends at the last observed centre.'],
 ['waves','Waves',43,300,'Light moves from left to right, one letter every 121 ms. The two neighbouring letters brighten softly. The name returns to its base colour for 1.6 seconds between passes.']
];
const effects=Object.fromEntries(table.map(([key,name,id,cue,description])=>[key,{key,name,id,cue,description}]));
effects.waves.color=wave.base;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
function split(text){return segmenter?Array.from(segmenter.segment(text),item=>item.segment):Array.from(text)}
async function unpack(item){
 const compressed=Uint8Array.from(atob(item.data),letter=>letter.charCodeAt(0));
 const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate'));
 item.pixels=new Uint8Array(await new Response(stream).arrayBuffer());
 if(item.pixels.length!==item.shape.reduce((x,y)=>x*y))throw Error('Damaged effect layer');
}
// Canvas must measure and draw with the same face, including the first export.
const gameFonts=['Unispace','Pixel','Roboto','Oxygen','OpenSans'];
function typeface(name){
 if(name==='Normal')return 'system-ui, sans-serif';
 if(gameFonts.includes(name))return '"vHack '+name+'", system-ui, sans-serif';
 return '"'+name.replace(/["\\;]/g,'')+'", Consolas, monospace'
}
const layers=Object.values(data).flatMap(group=>[group.sprite,group.frames].filter(Boolean).map(unpack));
const fonts=gameFonts.map(name=>document.fonts.load('48px '+typeface(name)));
const ready=Promise.all([...layers,...fonts]);
function surface(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
function index(times,ms){
 let a=0,b=times.length-1;
 while(a<b){const m=(a+b+1)>>1;if(times[m]>ms)b=m-1;else a=m}
 return a;
}
function sprite(item,frame,color){
 if(item.canvas&&item.last===frame)return item.canvas;
 const multi=frame!==-1;
 const [h,w,channels]=multi?item.shape.slice(1):item.shape;
 if(!item.canvas){item.canvas=surface(w,h);item.ctx=item.canvas.getContext('2d');item.im=item.ctx.createImageData(w,h)}
 const pix=item.im.data;
 let ptr=multi?w*h*frame*(channels||1):0;
 if(channels===4)pix.set(item.pixels.subarray(ptr,ptr+pix.length));
 else for(let i=0;i<pix.length;i+=4){pix[i]=color[0];pix[i+1]=color[1];pix[i+2]=color[2];pix[i+3]=item.pixels[ptr++]}
 item.ctx.putImageData(item.im,0,0);item.last=frame;return item.canvas;
}
function layout(settings={}){
 const {effect='star',text='Starlight',font='Consolas',color=effect==='waves'?wave.base:'#e8eef2',layer='auto',hideText=false}=settings;
 if(!Object.hasOwn(effects,effect))throw Error('Unknown effect');
 const value=String(text).replace(/[\r\n\t]/g,' ');
 const units=split(value);
 const weight=font==='Normal'||gameFonts.includes(font)?'400':'bold';
 const fontSpec=weight+' 48px '+typeface(font);
 const temp=surface(1,1).getContext('2d');temp.font=fontSpec;
 const m=temp.measureText(value);
 const w=Math.max(1,m.width);
 const rise=m.actualBoundingBoxAscent||34, descent=m.actualBoundingBoxDescent||6;
 const baseline=(rise-descent)/2;
 const positions=[];let end=0;
 if(effect==='wobble')for(const unit of units){positions.push(end);end+=temp.measureText(unit).width}
 const inkWidth=hideText&&Number.isFinite(settings.layerWidth)?clamp(settings.layerWidth,1,5000):Math.max(w,end);
 const bounds={
  glitch:[-40,40],stripes:[-65,61],typed:[-50,48],wobble:[-72,50],
  star:[-104,58],snow:[-112,58],blue:[-111,52],pink:[-111,52],purple:[-111,52],
  spider:[-118,118],matrix:[-138,192],waves:[-42,42]
 };
 const [top,bottom]=bounds[effect];
 const side=effect==='matrix'?80:effect==='spider'?24:effect==='stripes'?58:40;
 const extra=effect==='spider'?132:effect==='typed'?32:0;
 const width=Math.ceil(inkWidth+side*2+extra),height=bottom-top;
 const times=new Set([0]);
 const L=data.text;
 let waveStops,waveInks;
 let duration=4320,typed=[],lag=L.wobbleStep;
 let d=data[effect];
 if(effect==='glitch')for(const [t] of L.glitch)times.add(t);
 else if(effect==='typed'){
  const step=(L.typed.at(-1)-L.typed[0])/(L.typed.length-1);
  typed=units.map((_,n)=>L.typed[n]??Math.round(step*n));
  typed.forEach(t=>times.add(t));
  duration=Math.max(1000,L.typedLoop-L.typed.at(-1)+(typed.at(-1)||0));
 }else if(effect==='wobble'){
  units.forEach((_,n)=>L.wobble.forEach(([t])=>times.add(n*lag+t)));
  duration=Math.max(L.wobbleLoop,(units.length-1)*lag+700);
 }else if(effect==='waves'){
  // Measure the complete run so colour changes never shift the lettering.
  let prefix='';
  waveStops=units.map((unit,n)=>{
   prefix+=unit;
   times.add(Math.round((n+1)*wave.stepMs));
   return clamp(temp.measureText(prefix).width/w,0,1)
  });
  duration=Math.round(units.length*wave.stepMs)+wave.pauseMs;
  temp.fillStyle=color;temp.fillRect(0,0,1,1);
  const [r,g,b,a]=temp.getImageData(0,0,1,1).data;
  waveInks=[wave.centre,wave.neighbour,0].map(mix=>{
   const channels=[r,g,b].map(x=>Math.round(x+(255-x)*mix));
   return 'rgba('+channels.join(',')+','+a/255+')'
  })
 }
 else{
  if(effect==='matrix')duration=9180;
  if(effect==='spider')duration=d.duration;
  d.times.forEach(t=>{if(t<duration)times.add(t)});
 }
 const schedule=[...times].sort((a,b)=>a-b);
 const behind=layer==='behind'||(layer==='auto'&&['blue','pink','purple','star','matrix'].includes(effect));
 let glitchBase,waveLayer;
 function letters(c,t,scale){
  if(hideText&&!['wobble','glitch','typed','waves'].includes(effect))return;
  c.fillStyle=color;c.textBaseline='alphabetic';c.font=fontSpec;
  if(effect==='glitch'){
   if(!glitchBase){
    glitchBase=surface(Math.ceil(inkWidth)+48,104);
    const g=glitchBase.getContext('2d');g.font=fontSpec;g.fillStyle=color;g.fillText(value,20,52+baseline)
   }
   const runs=L.glitch[index(L.glitch.map(r=>r[0]),t)][1];
   let from=0;
   function strip(to,dx){
    if(to<=from)return;
    c.drawImage(glitchBase,0,from,glitchBase.width,to-from,dx-20,from-52,glitchBase.width,to-from);
    from=to;
   }
   for(const [a,b,x] of runs){
    strip(Math.round(52+baseline-rise+a/28*(rise+descent)),0);
    strip(Math.round(52+baseline-rise+b/28*(rise+descent)),x*(rise+descent)/28)
   }
   strip(104,0)
  }else if(effect==='typed'){
   const n=index(typed,t)+1;
   c.fillText(units.slice(0,n).join('')+(n<units.length?'_':''),0,baseline)
  }else if(effect==='waves'){
   const lit=index(schedule,t);
   if(!units.length)return;
   // Mask the colour with the same solid glyphs even during the pause.
   // Browsers can antialias gradient text differently from solid text.
   const res=Math.max(1,Math.ceil(scale));
   if(!waveLayer||waveLayer.width!==width*res)waveLayer=surface(width*res,height*res);
   const g=waveLayer.getContext('2d');
   g.save();g.clearRect(0,0,waveLayer.width,waveLayer.height);
   g.scale(res,res);g.translate(side,-top);
   g.font=fontSpec;g.fillText(value,0,baseline);
   const fill=g.createLinearGradient(0,0,w,0);
   let left=0;
   waveStops.forEach((right,n)=>{
    const shade=waveInks[lit===units.length?2:Math.min(2,Math.abs(n-lit))];
    fill.addColorStop(left,shade);fill.addColorStop(right,shade);
    left=right
   });
   g.globalCompositeOperation='source-in';g.fillStyle=fill;
   g.fillRect(-side,top,width,height);g.restore();
   c.drawImage(waveLayer,-side,top,width,height)
  }else if(effect==='wobble'){
   const ticks=L.wobble.map(r=>r[0]);
   units.forEach((unit,n)=>{
    const offset=t-lag*n,dy=offset<0?0:L.wobble[index(ticks,offset)][1];
    c.fillText(unit,positions[n],baseline-dy)
   })
  }else c.fillText(value,0,baseline)
 }
 // Fit horizontal positions to the new advance. Keep particle shapes undistorted.
 function overlay(c,t){
  if(!d)return;
  const k=index(d.times,t);
  if(effect==='stripes'){
   const p=sprite(d.frames,k,[255,255,255]);
   c.drawImage(p,-46,-57,inkWidth+92,94)
  }else if(effect==='spider'){
   const p=sprite(d.frames,k);
   c.drawImage(p,inkWidth+9,-107)
  }else if(effect==='matrix'){
   const p=sprite(d.frames,k,[47,199,49]);
   // Repeat the recorded field on long labels and crop it on short ones.
   const repeats=Math.max(1,Math.round(inkWidth/320));
   const span=inkWidth/repeats,scale=Math.min(1.16,Math.max(.85,span/316));
   c.save();c.beginPath();c.rect(-43,-125,inkWidth+86,296);c.clip();
   for(let j=0;j<repeats;j++){
    const center=span*(j+.5);
    c.drawImage(p,center-208*scale,-113,416*scale,286)
   }
   c.restore()
  }else if(effect==='star'||effect==='snow'){
   const star=effect==='star',p=sprite(d.sprite,-1,star?[255,186,26]:[204,204,204]);
   for(const [x,y] of d.centres[k]){
    const px=(x-48)/(star?266:310)*inkWidth;
    c.drawImage(p,px-p.width/2,y-(star?67:132)-p.height/2)
   }
  }else{
   const p=sprite(d.sprite,-1),observed=d.times[k];
   for(const [x,start,finish,b,v] of d.tracks){
    if(observed<start||observed>finish)continue;
    c.drawImage(p,(x-48)/328*inkWidth-p.width/2,b+v*observed/1000-138-p.height/2)
   }
  }
 }
 function draw(ctx,t,scale=1){
  ctx.save();ctx.scale(scale,scale);ctx.translate(side,-top);
  t=((t%duration)+duration)%duration;
  if(behind)overlay(ctx,t);letters(ctx,t,scale);if(!behind)overlay(ctx,t);
  ctx.restore()
 }
 function render(canvas,t=0,scale=1){
  const w=Math.ceil(width*scale),h=Math.ceil(height*scale);
  if(canvas.width!==w)canvas.width=w;
  if(canvas.height!==h)canvas.height=h;
  const ctx=canvas.getContext('2d');ctx.clearRect(0,0,w,h);draw(ctx,t,scale)
 }
 return {effect,text:value,width,height,duration,schedule,draw,render,frameAt:t=>index(schedule,t)};
}
globalThis.Nametags={effects,ready,layout,typeface};
})();
