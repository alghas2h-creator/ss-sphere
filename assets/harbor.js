(()=>{
'use strict';
const root=document.documentElement, $=id=>document.getElementById(id);
const all=selector=>[...document.querySelectorAll(selector)];
let arabic=root.dir==='rtl',choice=null;
const tr=(a,b)=>arabic?b:a, fmt=n=>n.toLocaleString(arabic?"ar-SA-u-nu-arab":"en-US"), price=n=>tr("SAR "+fmt(n),fmt(n)+" ريال");
const quantity=$('quantity');
if(!quantity)return;
// Carry only the public teaching scenario. Old query links continue to work.
const lesson=(location.hash||'').match(/^#(compare|academy)\?(.+)$/);
const here=new URLSearchParams(lesson?lesson[2]:location.search);
if(/^\d+$/.test(here.get('units')||''))quantity.value=here.get('units');
if($('answer')&&['A','B','tie'].includes(here.get('split')))choice=here.get('split');
// Transfer only the public, bounded practice setting to the next same-tab visit.
const exampleKey='sphere-public-example';
try {
 const sample=JSON.parse(sessionStorage.getItem(exampleKey)||'null');
 sessionStorage.removeItem(exampleKey);
 if(sample && sample.target===location.pathname && Date.now()-sample.time<15000){
  if(Number.isInteger(sample.q)&&sample.q>=50&&sample.q<=1000)quantity.value=String(sample.q);
  if(['A','B','tie'].includes(sample.choice))choice=sample.choice;
 }
}catch{}
function syncLang(){
 const anchor=choice?'academy':quantity.value!=='200'?'compare':lesson?lesson[1]:location.hash.slice(1);
 all('a.language').forEach(l=>{l.href=new URL(l.href).pathname+(['academy','compare','tools'].includes(anchor)?'#'+anchor:'')});
}
if(lesson||here.has('units')||here.has('split')){
 try{history.replaceState(null,'',location.pathname+'#'+(choice?'academy':'compare'))}catch{}
}
document.addEventListener('click',e=>{
 const l=e.target.closest('a.language');
 if(!l||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey||e.button!==0||e.defaultPrevented)return;
 if(quantity.value==='200'&&!choice)return;
 try{sessionStorage.setItem(exampleKey,JSON.stringify({q:Number(quantity.value),choice,target:new URL(l.href).pathname,time:Date.now()}))}catch{}
});
if(lesson) {
 const el=document.getElementById(lesson[1]);
 if(el)requestAnimationFrame(()=>el.scrollIntoView({block:'start',behavior:'instant'}));
}
function polar(deg,r){let a=deg*Math.PI/180;return [240+r*Math.sin(a),240-r*Math.cos(a)].map(x=>Number(x.toFixed(3)))}
function arc(a,b,r,c,w){return '<path fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" d="M'+polar(a,r).join(' ')+'A '+r+' '+r+' 0 '+(b-a>180?1:0)+' 1 '+polar(b,r).join(' ')+'"/>'}
function gauge(){
 let s='';
 s+=arc(-130,130,204,'#D8E2E8',2);
 s+=arc(-130,-1,190,'#0B4CA2',4)+arc(1,130,190,'#006B59',4);

 const scaleTicks = ['', '', ''];
 for(let i=0;i<=100;i++){
  const a=-130+i*2.6, level=i%25===0?2:i%5===0?1:0;
  scaleTicks[level]+='M'+polar(a,213).join(' ')+' L'+polar(a,[220,227,232][level]).join(' ');
  if(level===2){
   const [x,y]=polar(a,161);
   s+='<text x="'+x+'" y="'+(y+5)+'">'+fmt([50,200,300,400,1000][i/25])+'</text>';
  }
 }
 scaleTicks.forEach((d,level)=>{
  s+='<path fill="none" d="'+d+'" stroke="'+['#D8E2E8','#506580','#092957'][level]+'" stroke-width="'+(level===2?2:1.25)+'"/>';
 });
 for(let r of [132,127,122])s+=arc(138,222,r,'#D8E2E8',1);
 $('scale').innerHTML=s;
}
// A piecewise scale keeps the 300-unit crossover centered and labels every interval.
function dialAngle(q){
 return q<=200?-130+(q-50)*65/150:q<=400?(q-300)*.65:65+(q-400)*65/600;
}
function recalc(){
 syncLang();
 let q=+quantity.value,a=40*q+900,b=43*q,d=Math.abs(a-b),who=a<b?tr('A','أ'):tr('B','ب'),u=fmt(q)+tr(' units',' وحدة'),tie=a===b;
 if($('continue-example')) $('continue-example').hash='example-'+q;
 if($('edit-example')) $('edit-example').hash='example-'+q;
 $('quantityText').textContent=u;quantity.setAttribute('aria-valuetext',u);
 $('costA').textContent=price(a);$('costB').textContent=price(b);
 const pos=document.querySelector('#halo circle');if(pos){let deg=dialAngle(q)*Math.PI/180;pos.setAttribute('cx',296*Math.sin(deg));pos.setAttribute('cy',-296*Math.cos(deg))}
 quantity.style.setProperty('--v',((q-50)/9.5)+'%');
 $('pointer').style.transform='rotate('+(dialAngle(q))+'deg)';$('pointer').style.transformOrigin='240px 240px';
 $('cheaper').textContent=tie?tr('Each offer costs','تكلفة كل عرض'):tr('Offer '+who+' costs','العرض '+who+' أوفر بمقدار');
 $('gap').textContent=price(tie?a:d);
 const quick=$('quick-difference');
 if(quick)quick.textContent=tie?tr('Both offers cost '+price(a),'تكلفة كل عرض '+price(a)):tr('Offer '+who+' saves '+price(d),'العرض '+who+' أوفر بمقدار '+price(d));
 $('suffix').textContent=tie?tr('at 300 units','عند ٣٠٠ وحدة'):tr('less','');
 $('gap').style.color=a>b?'#0B4CA2':a<b?'#006B59':'#092957';
 $('gap').parentElement.classList.toggle('tie',tie);
 $('speech').textContent=u+tr('. Offer A ','. العرض أ ')+price(a)+tr('. Offer B ','. العرض ب ')+price(b)+'. '+(tie?tr('Equal total cost.','التكلفتان متساويتان.'):tr('Offer '+who+' costs '+price(d)+' less.','العرض '+who+' أقل تكلفة بمقدار '+price(d)+'.'));
 $('formulas').innerHTML='<bdi dir="ltr">'+tr('A','أ')+' &nbsp; '+fmt(q)+' × '+fmt(40)+' + '+fmt(900)+' = '+price(a)+'</bdi><br><bdi dir="ltr">'+tr('B','ب')+' &nbsp; '+fmt(q)+' × '+fmt(43)+' = '+price(b)+'</bdi>';
 all('[data-q]').forEach(btn=>btn.setAttribute('aria-pressed',q===+btn.dataset.q));
}
quantity.addEventListener('input',recalc);
all('[data-q]').forEach(b=>b.onclick=()=>{quantity.value=b.dataset.q;recalc()});
function answer(){
 if(!choice)return;syncLang();
 all('[data-ans]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.ans===choice));
 $('answer').textContent=(choice==='B'?tr('Correct. ','إجابة صحيحة. '):tr('Count both delivery fees. ','احسب رسوم التوصيل مرتين. '))+tr('A costs SAR 17,800 for two shipments. B costs SAR 17,200, so B costs SAR 600 less. With one shipment, A would cost SAR 300 less.','تبلغ تكلفة العرض أ لشحنتين ١٧٬٨٠٠ ريال، وتكلفة العرض ب ١٧٬٢٠٠ ريال. بذلك يقلّ العرض ب بمقدار ٦٠٠ ريال. أما مع شحنة واحدة فالعرض أ هو الأقل بمقدار ٣٠٠ ريال.');
}
all('[data-ans]').forEach(b=>b.onclick=()=>{choice=b.dataset.ans;answer()});
gauge();recalc();answer();
  document.querySelectorAll('main [data-wait]').forEach(el=>{
    el.disabled=false;
    el.removeAttribute('data-wait');
  });
  window.addEventListener('pageshow',()=>recalc());
const still=matchMedia('(prefers-reduced-motion: reduce)');
let hov=document.querySelector('.trace'), scene=document.querySelector('.scene img');
function drawHalo(){
 if(!$('halo'))return;

 const haloTicks=['',''];
 for(let i=-50;i<=50;i++){
  const a=i*2.6*Math.PI/180,x=Math.sin(a),y=-Math.cos(a),level=i%5===0?1:0,r=level?315:309;
  haloTicks[level]+='M'+x*304+' '+y*304+' L'+x*r+' '+y*r;
 }
 const ticks=haloTicks.map((d,level)=>
  '<path fill="none" stroke="white" opacity="'+(level ? .78 : .4)+'" stroke-width="'+(level?1.6:1)+'" d="'+d+'"/>'
 ).join('');
 const c=Math.sin(130*Math.PI/180)*296,d=-Math.cos(130*Math.PI/180)*296;
 $('halo').innerHTML='<path class="sweep" d="M'+(-c)+' '+d+' A296 296 0 1 1 '+c+' '+d+'" stroke="#ffffff" opacity=".38" fill="none" stroke-width="1.25" pathLength="1" stroke-dasharray="1 1"/><g class="tickmarks">'+ticks+'<circle cx="'+(-Math.sin(65*Math.PI/180)*296)+'" cy="'+(-Math.cos(65*Math.PI/180)*296)+'" r="5" stroke="#fff" fill="#82B40F" stroke-width="2.5"/></g>';
}
function anchor(){
 root.classList.toggle('big',parseFloat(getComputedStyle(root).fontSize)>21);
 if(!scene || !hov)return;let w=scene.clientWidth,h=scene.clientHeight;if(!w||!h)return;
 let css=getComputedStyle(scene),[x,y]=css.objectPosition.split(' ').map(n=>parseFloat(n)/100);
 let ratio=Math[css.objectFit==='contain'?'min':'max'](w/1942,h/809);
 hov.style.setProperty('--sx',((w-1942*ratio)*x+1308*ratio)+'px');
 hov.style.setProperty('--sy',((h-809*ratio)*y+324*ratio)+'px');
 hov.style.setProperty('--size',680*ratio+'px');
 hov.classList.toggle('ready',!still.matches);
}

drawHalo();anchor();recalc();
if(scene && window.ResizeObserver)new ResizeObserver(anchor).observe(scene);
still.addEventListener('change',anchor);addEventListener('resize',anchor);
root.classList.add('interactive8');

})();
(()=>{
 const logo=document.querySelector('.mark8 img[data-motion]');
 if(!logo)return;
 const still=matchMedia('(prefers-reduced-motion: reduce)'),original=logo.getAttribute('src');
 if(!still.matches)logo.src=logo.dataset.motion;
 still.addEventListener('change',()=>{if(still.matches)logo.src=original});
})();
// The rim is an alternative pointer target for the existing accessible range.
// Invert the same three intervals used to draw the 50 through 1,000 scale.
(()=>{
 const dial=document.querySelector('#compare svg.dial'), quantity=document.querySelector('#quantity');
 if(!dial||!quantity||!window.PointerEvent)return;
 const rim=document.createElementNS('http://www.w3.org/2000/svg','path');
 rim.setAttribute('d','M83.73 371.13A204 204 0 1 1 396.27 371.13');
 rim.setAttribute('fill','none');
 rim.setAttribute('stroke','transparent');
 rim.setAttribute('stroke-width','58');
 rim.setAttribute('class','drag9');
 dial.appendChild(rim);
 const wheel=dial.parentElement;
 let active=null;
 function move(e){
   if(e.pointerId!==active)return;
   const matrix=dial.getScreenCTM();
   if(!matrix)return;
   const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
   const dx=p.x-240,dy=240-p.y;
   if(dx*dx+dy*dy<110*110)return;
   const deg=Math.atan2(dx,dy)*180/Math.PI;
   if(Math.abs(deg)>155)return;
   const angle=Math.min(130,Math.max(-130,deg));
   const q=angle<-65?50+(angle+130)*150/65:angle<=65?300+angle/.65:400+(angle-65)*600/65;
   // Stabilize the five engraved values on release. The linear slider
   // continues to offer every single quantity in the range.
   const next=e.type==='pointerup'&&Math.abs(angle/65-Math.round(angle/65))<.064
     ?[50,200,300,400,1000][2+Math.round(angle/65)]:Math.round(q);
   if(next!==+quantity.value){quantity.value=next;quantity.dispatchEvent(new Event('input',{bubbles:true}))}
 }
 rim.addEventListener('pointerdown',e=>{
   if(e.button!==0||active!==null)return;
   active=e.pointerId;rim.setPointerCapture(active);wheel.classList.add('dragging9');move(e);
 });
 rim.addEventListener('pointermove',move);
 const stop=e=>{
   if(e.pointerId!==active)return;
   if(e.type==='pointerup')move(e);
   wheel.classList.remove('dragging9');
   active=null;
 };
 for(const event of ['pointerup','pointercancel','lostpointercapture'])rim.addEventListener(event,stop);
})();
