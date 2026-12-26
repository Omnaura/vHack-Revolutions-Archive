(() => {
'use strict';
const $=id=>document.getElementById(id);
const names=Nametags.effects,cnv=$('art'),nav=$('effects');
const linkedEffect=()=>Object.hasOwn(names,location.hash.slice(1))?location.hash.slice(1):'star';
let selected=linkedEffect(),current=null,running=!matchMedia('(prefers-reduced-motion: reduce)').matches,ms=0;
let last=-1,prev=0,busy=false;
const textEffects=new Set(['glitch','typed','wobble','waves']);
// Keep a separate choice for Waves, whose highlights disappear on white.
const inks={waves:names.waves.color,other:$('ink').value};
const palette=()=>selected==='waves'?'waves':'other';
const options=()=>({effect:selected,text:$('text').value,font:$('font').value,color:$('ink').value,layer:$('layer').value,hideText:!textEffects.has(selected)&&$('hide').checked});
function updateTime(){
 $('position').value=Math.floor(ms);
 $('counter').textContent=(ms/1000).toFixed(2)+' / '+(current.duration/1000).toFixed(2)+' s'
}
function display(){
 const k=current.frameAt(ms);
 if(k!==last){
  const scale=Math.min(3,Math.max(1,Math.floor(10000/current.width)));
  current.render(cnv,current.schedule[k],scale);
  const css=Math.min(2.15,($('stage').clientWidth-24)/current.width,($('stage').clientHeight-4)/current.height);
  cnv.style.width=current.width*css+'px';cnv.style.height=current.height*css+'px';
  last=k
 }
 updateTime()
}
function playButton(){
 const label=running?'Pause':'Play';
 $('play').title=label;$('play').setAttribute('aria-label',label);
 $('play').textContent=running?'Ⅱ':'▶';
}
function refresh(reset=false){
 const isText=textEffects.has(selected);
 const entry=names[selected];
 $('ink').value=inks[palette()];
 $('layerOptions').hidden=selected==='waves';
 $('waveOptions').hidden=selected!=='waves';
 $('hide').disabled=isText;$('hide').parentNode.classList.toggle('disabled',isText);
 if(isText)$('hide').checked=false;
 $('layer').disabled=isText||$('hide').checked;
 $('title').textContent=entry.name;
 $('category').textContent='NFT #'+entry.id+'  /  '+(isText?'Text motion':'Isolated layer');
 $('note').textContent=entry.description;
 $('anim').disabled=busy;
 $('font').style.fontFamily=Nametags.typeface($('font').value);
 current=Nametags.layout(options());
 $('position').max=current.duration-1;
 const cue=selected==='waves'?Math.min(entry.cue,current.schedule.at(-2)??0):entry.cue;
 ms=reset?Math.min(cue,current.duration-1):ms%current.duration;
 last=-1;display();playButton();dimensions();
 for(const b of nav.children)b.setAttribute('aria-pressed',b.dataset.key===selected);
 if(!busy)$('message').textContent=''
}
function dimensions(){
 const scale=Number($('scale').value);
 $('dim').textContent=current.width*scale+' × '+current.height*scale+' px'
}
function save(bytes,name){
 const url=URL.createObjectURL(bytes),a=document.createElement('a');a.href=url;a.download=name;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function setup(){
 for(const option of $('font').options)option.style.fontFamily=Nametags.typeface(option.value);
 for(const key of Object.keys(names)){
  const en=names[key],b=document.createElement('button');b.type='button';b.dataset.key=key;
  b.textContent=en.name;
  const c=document.createElement('canvas');c.width=255;c.height=132;
  const ctx=c.getContext('2d'),m=Nametags.layout({text:key==='waves'?'Wave':'Aa',effect:key,color:en.color??(key==='wobble'?'#ffba41':'#dce7ed')});
  const factor=Math.min(1.33,244/m.width,147/m.height);
  ctx.translate((255-m.width*factor)/2,(132-m.height*factor)/2);
  m.draw(ctx,en.cue,factor);b.append(c);
  b.onclick=()=>{selected=key;refresh(true);location.replace('#'+key)};
  nav.append(b)
 }
 window.addEventListener('hashchange',()=>{
  if(selected!==linkedEffect()){selected=linkedEffect();refresh(true)}
 });
 $('error').hidden=true;
 for(const input of ['text','layer','font','hide'])$(input).addEventListener('input',()=>refresh());
 $('ink').oninput=()=>{inks[palette()]=$('ink').value;refresh()};
 $('blue').style.setProperty('--wave',names.waves.color);
 $('blue').onclick=()=>{inks.waves=names.waves.color;refresh(true)};
 $('scale').oninput=dimensions;
 $('play').onclick=()=>{running=!running;playButton()};
 $('position').oninput=()=>{running=false;ms=Number($('position').value);playButton();display()};
 $('cue').onclick=()=>{running=false;refresh(true)};
 for(const b of document.querySelectorAll('[data-bg]'))b.onclick=()=>{
  $('stage').dataset.tone=b.dataset.bg;
  for(const a of document.querySelectorAll('[data-bg]'))a.setAttribute('aria-pressed',a===b);
 };
 $('png').onclick=()=>{
  const c=document.createElement('canvas'),name=selected;
  current.render(c,ms,Number($('scale').value));
  c.toBlob(blob=>{if(blob)save(blob,'nametag-'+name+'-frame.png');else $('message').textContent='Could not save this frame. Try a smaller size.'},'image/png')
 };
 $('anim').onclick=async()=>{
  if(busy)return;
  busy=true;$('anim').disabled=true;
  const item=current;
  try{
   const blob=await Nametags.animation(item,Number($('scale').value),(i,n)=>{$('message').textContent='Encoding '+item.effect+' · '+i+' of '+n+' frames'});
   save(blob,'nametag-'+item.effect+'.png');
   $('message').textContent='Animated PNG ready. Open the file in a browser to see the loop.'
  }catch(e){$('message').textContent=e.message}
  finally{busy=false;$('anim').disabled=false}
 };
 refresh(true);
 new ResizeObserver(()=>{last=-1;display()}).observe($('stage'));
 function frame(now){
  if(running&&prev&&!document.hidden){
   ms=(ms+Math.min(now-prev,125)*Number($('speed').value))%current.duration;display()
  }
  prev=now;requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}
Nametags.ready.then(setup).catch(e=>{$('error').textContent='Could not load the effect data. Keep all the extracted files together in a recent browser. '+e.message});
})();
