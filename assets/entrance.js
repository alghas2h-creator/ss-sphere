/* A single visible wordmark travels between two measured positions. */
(() => {
  'use strict';
  const root=document.documentElement;
  const mast=document.querySelector('#harbor');
  const hero=document.querySelector('#hero-title img');
  const brand=document.querySelector('header .brand');
  if(!mast||!brand||!hero)return;
  const ar=root.lang==='ar', reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const key='sphere-pause';
  let paused=false;
  try{paused=sessionStorage.getItem(key)==='1'}catch{}
  const buttons=[];
  const play='<path d="M7 4.8v14.4L19 12z" fill="currentColor"/>';
  const pause='<path d="M8 5v14m8-14v14" stroke="currentColor" stroke-width="3.4" />';
  function motion(){
    root.toggleAttribute('data-still10',paused||reduced.matches);
    for(const b of buttons){
      b.hidden=reduced.matches;
      const label=paused?(ar?'تشغيل الحركة':'Play animations'):(ar?'إيقاف الحركة مؤقتًا':'Pause animations');
      b.title=label;
      b.setAttribute('aria-label',label);
      b.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">'+(paused?play:pause)+'</svg>';
    }
  }
  for(const area of [mast,document.querySelector('#academy'),document.querySelector('.porthole9')]){
    if(!area)continue;
    const btn=document.createElement('button');
    btn.type='button';
    btn.className='motion10';
    btn.addEventListener('click',()=>{
      paused=!paused;
      try{sessionStorage.setItem(key,paused?'1':'0')}catch{}
      motion();intro=false;paint(performance.now());
    });
    buttons.push(btn);
    area.append(btn);
  }
  motion();
  const mark=document.createElement('div');
  mark.append(hero.cloneNode(false));
  mark.setAttribute('aria-hidden','true');
  mark.className='flight10';
  document.body.append(mark);
  const dock=brand.querySelector('img'),header=brand.closest('header');
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>x*x*(3-2*x);
  let intro=!navigator.connection?.saveData&&scrollY<2&&!location.hash&&!root.hasAttribute('data-still10');
  let start=0,frame=0,nowAt=1,last=0;
  const menu=document.getElementById('nav');
  function paint(now){
    frame=0;
    const h=mast.offsetHeight;
    const y=Math.max(0,scrollY);
    const stop=root.hasAttribute('data-still10');
    if(stop||y>h*.35||menu.classList.contains('show'))intro=false;
    if(!start)start=now;
    const step=clamp((now-start)/520);
    // Never chase a previous animation after deep navigation or restoration.
    const travel=1-ease(clamp(y/(h*.34)));
    const goal=menu.classList.contains('show')?0:travel;
    const playing=intro&&!stop;
    if(playing){
      nowAt=goal*ease(step);
      if(step>=1)intro=false;
    }else if(!last||stop||y>h*.62||menu.classList.contains('show')){
      nowAt=goal;
    }else{
      nowAt+=(goal-nowAt)*(1-Math.exp(-Math.min(64,now-last)/46));
      if(Math.abs(nowAt-goal)<.0008)nowAt=goal;
    }
    last=now;
    const phase=nowAt;
    const docked=stop?y>h*.26:phase===0;
    const centered=stop||phase===1;
    const flying=!stop&&!docked&&!centered;
    if(y<h*.5||header.style.getPropertyValue('--header10')!=='.98'){
      header.style.setProperty('--header10',y<h*.5&&!stop?String(.98*ease(clamp(y/(h*.23)))):'.98');
    }
    if(flying){
      const from=dock.getBoundingClientRect(),to=hero.getBoundingClientRect();
      // Travel vertically before widening. This keeps the logo clear of the menu.
      const k=ease(clamp((phase-.135)/.865));
      const compact=from.width<80;
      const w=(compact?135:from.width)*(1-k)+to.width*k;
      const x0=compact?(ar?from.right-135:from.left):from.left;
      // In RTL a reserved scrollbar can shift the origin of fixed layers.
      const x=x0+(to.left-x0)*k-header.getBoundingClientRect().left;
      const top=to.top+y;
      const sy=from.top+from.height*.5;
      const ey=top+to.height*.5-Math.min(y,h*.34)*.40;
      const dy=sy+(ey-sy)*(phase*(1.32-.32*phase));
      mark.style.width=to.width+'px';
      mark.style.transform='translate3d('+x+'px,'+(dy-w*236/1516)+'px,0) scale('+(w/to.width)+')';
      mark.style.opacity=compact?clamp(phase*9):1;
      brand.style.opacity=compact?1-clamp(phase*9):'';
      brand.style.visibility=compact&&phase<.112?'visible':'hidden';
    }else{
      brand.style.opacity='';
      brand.style.visibility=docked?'visible':'hidden';
    }
    mark.hidden=!flying;
    hero.style.visibility=centered?'visible':'hidden';
    if(intro||(!playing&&nowAt!==goal))queue();
  }
  function queue(){if(!frame)frame=requestAnimationFrame(paint)}
  reduced.addEventListener('change',()=>{intro=false;motion();queue()});
  addEventListener('scroll',queue,{passive:true});
  addEventListener('resize',queue,{passive:true});
  addEventListener('pageshow',event=>{if(event.persisted||scrollY>5){intro=false;last=0}queue()});
  if(window.ResizeObserver){
    const dimensions=new ResizeObserver(queue);
    [mast,hero,dock].forEach(el=>dimensions.observe(el));
  }
  new MutationObserver(queue).observe(menu,{attributes:true,attributeFilter:['class']});
  paint(performance.now());
})();
