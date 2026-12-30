/* Finite light motion at the waterline. No wheel capture or navigation delay. */
(() => {
  const hero=document.querySelector('.pavilion9');
  if(!hero) return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const canvas=hero.querySelector('.glints9'),ctx=canvas.getContext('2d');
  const ring=document.querySelector('.porthole9');
  const clamp=x=>Math.min(1,Math.max(0,x));
  let frame=0,lightFrame=0,expires=0,origin=0,cursor=.5,prev=0;
  const paused=()=>reduced.matches||document.documentElement.hasAttribute('data-still10');
  const small=matchMedia('(max-width:52em)');
  const limit=()=>paused()||document.hidden||navigator.connection?.saveData;
  function size(){
    const width=Math.min(1750,Math.round(canvas.clientWidth*Math.min(small.matches?1:2,devicePixelRatio||1)));
    canvas.width=width;
    canvas.height=Math.round(width*canvas.clientHeight/Math.max(1,canvas.clientWidth));
    queue();
    if(document.readyState==="complete")shimmer(3900);
  }
  function pose(){
    frame=0;
    const box=hero.getBoundingClientRect();
    const p=paused()?0:clamp(-box.top/box.height);
    const area=ring.getBoundingClientRect();
    if(box.bottom>-180||paused()){
      hero.style.setProperty('--zoom9',String(1+p*.225));
      hero.style.setProperty('--drift9',p*box.height*.145+'px');
      hero.style.setProperty('--turn9',(-p*37)+'deg');
      hero.style.setProperty('--fade9',String(1-clamp((p-.07)/.39)));
    }
    if(area.top<innerHeight&&area.bottom>0)ring.style.setProperty('--step9',paused()?'0deg':(area.top/innerHeight)*39+'deg');
  }
  function queue(){if(!frame)frame=requestAnimationFrame(pose)}
  function shimmer(duration){
    if(!ctx||limit()||hero.getBoundingClientRect().bottom<=0)return;
    const time=performance.now();
    if(!lightFrame){origin=time;lightFrame=requestAnimationFrame(glint)}
    expires=time+duration;
  }
  function glint(time){
    lightFrame=0;
    const w=canvas.width,h=canvas.height;
    if(time>=expires||limit()||hero.getBoundingClientRect().bottom<0){
      ctx.clearRect(0,0,w,h);
      return;
    }
    lightFrame=requestAnimationFrame(glint);
    if(time-prev<(small.matches?62:39))return;
    prev=time;
    const t=(time-origin)*.001,fade=clamp(t*2.4)*clamp((expires-time)/640);
    ctx.clearRect(0,0,w,h);
    // Facets recede toward the horizon. Short crests catch two crossing wave trains.
    for(let i=0;i<(small.matches?119:235);i++){
      const z=1+((i*1619)%331)/49;
      const depth=1/z;
      const x=(i*.754877666)%1;
      const angle=1.1*Math.sin(z*17+x*36-t*2.2)+.72*Math.cos(x*64-z*8-t*1.82);
      const energy=Math.max(0,angle-.68)*(.55+.5*Math.exp(-Math.pow(6*(x-cursor),2)));
      if(energy<=0)continue;
      const tint=x<.36?'255,239,154':'194,255,233';
      ctx.fillStyle='rgba('+tint+','+(.46*energy*fade)+')';
      const y=h*(depth-.108+.005*Math.sin(i+t*1.8));
      const length=w*(.006+.046*depth)*energy;
      ctx.beginPath();
      ctx.ellipse(x*w,y,length,Math.min(2.5,.4+depth*h*.008),Math.sin(i)*.03,0,Math.PI*2);
      ctx.fill();
    }
  }
  hero.addEventListener('pointermove',e=>{
    if(e.pointerType!=='touch'&&!limit()){
      cursor=e.clientX/innerWidth;
      shimmer(1200);
    }
  },{passive:true});
  if(window.IntersectionObserver){
    const observer=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting,boundingClientRect} of entries){
        if(!isIntersecting) continue;
        observer.unobserve(target);
        if(!paused()&&boundingClientRect.top>innerHeight*.35)target.classList.add('entry9');
      }
    },{threshold:.08});
    document.querySelectorAll('.premise9 .wrap,.tool9,.shelf8>div,.profile8 .wrap>div,.close9 .wrap,#academy .wrap>div').forEach(el=>observer.observe(el));
  }
  addEventListener('resize',size,{passive:true});
  addEventListener('scroll',queue,{passive:true});
  addEventListener('pageshow',queue);
  reduced.addEventListener('change',size);
  new MutationObserver(queue).observe(document.documentElement,{attributes:true,attributeFilter:['data-still10']});
  size();
  if(document.readyState!=="complete")window.addEventListener("load",()=>setTimeout(()=>shimmer(3900),750),{once:true});
})();
