/* SS Sphere | Aerial passage. Local coordinates refer to the supplied 1983 x 793 plate.
   Preserve the original picture and its mirror for RTL. Only sea spray is drawn. */
(() => {
  'use strict';
  const target = document.querySelector('#academy .wrap > figure');
  const photo = target?.querySelector('img');
  if (!photo || !window.IntersectionObserver || !window.ResizeObserver) return;
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reduced.matches || root.hasAttribute('data-still10');
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d');
  if (!pen) return;
  const W = 1983, H = 793;
  const stage = document.createElement('div');
  const camera = document.createElement('div');
  stage.className = 'voyage10';
  stage.setAttribute('aria-hidden','true');
  // A sliver of the open water at the left of the frame gives the bow room to enter.
  stage.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;direction:ltr;background:#001720';
  camera.style.cssText = 'position:absolute;top:0;left:0;transform-origin:0 0;will-change:transform';
  const feather='linear-gradient(90deg,#000 0%,#000 96.8%,transparent 100%)';
  camera.style.maskImage=feather;
  camera.style.webkitMaskImage=feather;
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  const plate=photo.closest("picture")||photo;
  const reflection=plate.cloneNode(true);
  const openSea=reflection.querySelector("img")||reflection;
  openSea.removeAttribute('id');
  openSea.style.cssText='position:absolute;inset:0;object-fit:cover;object-position:0% 50%;transform:scaleX(-1);pointer-events:none';
  stage.append(reflection,camera);
  // Build a few seeded patches of turbulent foam once. No per-frame raster filters.
  let seed=314159;
  function random() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  const tau=2*Math.PI;
  const texture = Array.from({length:5},()=>{
    const tile=document.createElement('canvas');
    tile.width=96; tile.height=44;
    const c=tile.getContext('2d');
    const mist=c.createRadialGradient(48,22,0,48,22,45);
    mist.addColorStop(0,'rgba(104,243,255,.31)');
    mist.addColorStop(1,'rgba(67,208,242,0)');
    c.setTransform(1,0,0,.40,0,13);
    c.fillStyle=mist;c.fillRect(0,0,96,44);
    c.resetTransform();
    const phase=random()*tau;
    for(let j=0;j<180;j++){
      const u=(random()+random())*.5;
      const x=6+84*u;
      const y=22+Math.sin(u*10+phase)*4.2+(random()+random()-1)*14;
      c.globalAlpha=(.20+.76*random())*Math.sin(u*Math.PI);
      c.fillStyle=j%3?'#f5ffff':'#99e7ed';
      const size=.45+random()*1.8;
      c.fillRect(x,y,size*2.1,size);
    }
    return tile;
  });
  // Stations along the keel, then port and starboard half-breadths in source pixels.
  const hull = [[0,4,4],[14,24,22],[56,56,48],[98,76,71],[150,90,85],
    [275,97,98],[520,107,101],[750,114,100],[916,110,100],[1043,86,81],[1600,75,75]];
  function beam(d,side){
    let i=1;
    while(i<hull.length-1 && d>hull[i][0])i++;
    const a=hull[i-1],b=hull[i],k=side<0?1:2;
    return a[k]+(b[k]-a[k])*((d-a[0])/(b[0]-a[0]));
  }
  const particles=[];
  for(const side of [-1,1]){
    for(let i=0;i<300;i++){
      const jet=i<49, bow=i<147 && !jet;
      const start=jet?1050:bow?8:110+random()*820;
      const life=jet?3+random()*2.2:bow?1.5+random()*2.1:1.9+random()*2.7;
      particles.push({side,jet,bow,start,life,phase:random(),noise:random()*tau,
        speed:(jet?101:72)*(.7+random()*.6),distance:jet?random()*28:bow?random()*7:random()**2*71,
        spread:(jet?49:bow?40:66)*random(),size:(jet?27:19)*(.45+random()),
        shape:texture[Math.floor(random()*texture.length)]});
    }
  }
  let scale=1, x0=0, y0=0, travel=0, travelY=0, visible=false;
  let ready=false, live=false, active=0, last=0, lastFoam=-1, time=0, goal=.5, pos=.5;
  const clamp=x=>Math.max(0,Math.min(1,x));
  function sample(){
    const rect=target.getBoundingClientRect();
    const u=clamp((innerHeight-rect.top)/(innerHeight+rect.height));
    goal=u*u*(3-2*u);
  }
  function fit(){
    if(!live)return;
    const w=target.clientWidth,h=target.clientHeight;
    if(!w||!h)return;
    scale=Math.max(w/W,h/(H-74));
    const width=W*scale,height=H*scale;
    travel=Math.min(112*scale,w*.146);
    travelY=travel*.575;
    // Keep both the bow and the bridge in frame as the vessel moves NE.
    x0=Math.min(-travel-1,w-1914*scale-travel-30*scale);
    y0=Math.min(-1,(h-height+travelY)*.5);
    camera.style.width=width+'px';
    camera.style.height=height+'px';
    const ratio=Math.min(1.16,scale*Math.min(devicePixelRatio||1,1.6));
    // Just the wake region is repainted.
    canvas.width=Math.round(1440*ratio);
    canvas.height=Math.round(H*ratio);
    canvas.style.left=(100*(W-1440)/W)+'%';
    canvas.style.width=(100*1440/W)+'%';
    sample();
    if(!last) pos=goal;
    position();
    foam();
  }
  function position(){
    // Ease forward on arrival even when the reader stops to try the quiz.
    const along=.77*pos+.23*(1-Math.exp(-time*.48));
    const x=x0+along*travel,y=y0-along*travelY;
    camera.style.transform='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0)';
  }
  function foam(){
    const q=canvas.width/1440;
    pen.resetTransform();
    pen.clearRect(0,0,canvas.width,canvas.height);
    pen.setTransform(-.866*q,.5*q,.5*q,.866*q,(1914-(W-1440))*q,90*q);
    for (const p of particles){
      const u=(time/p.life+p.phase)%1;
      const d=p.start+p.life*u*p.speed;
      const t=u*5+p.noise;
      const f=Math.sin(Math.PI*u);
      const s=p.size*(.62+u*.8);
      const water=p.jet?10+p.distance+u*p.spread:beam(d,p.side)+6+p.distance+u*p.spread;
      const n=p.side*(water+Math.sin(t)*f*(p.jet?9:5));
      const alpha=f*(.68+.32*Math.sin(t*2.34));
      pen.globalAlpha=alpha*(p.jet?.88:p.bow?.86:.65);
      pen.drawImage(p.shape,d-s*.5,n-s*.24,s,s*.48);
    }
  }
  function tick(now){
    active=0;
    if(!live||!visible||document.hidden||still())return;
    const dt=Math.min(.066,(now-last)*.001);
    last=now;
    time+=dt;
    if(time<13||Math.abs(goal-pos)>.0001){
      pos+=(goal-pos)*(1-Math.exp(-dt*9));
      position();
    }
    if(time-lastFoam>1/31){foam();lastFoam=time}
    active=requestAnimationFrame(tick);
  }
  function sync(){
    const on=ready&&!still();
    if(on!==live){
      live=on;
      if(on){
        target.append(stage);
        camera.append(plate,canvas);
        fit();
      }else{
        target.prepend(plate);
        stage.remove();
      }
    }
    if(live&&visible&&!document.hidden){
      if(!active){
        sample();
        last=performance.now();
        active=requestAnimationFrame(tick);
      }
    }else{
      cancelAnimationFrame(active);
      last=active=0;
    }
  }
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync()}).observe(target);
  new ResizeObserver(fit).observe(target);
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-still10']});
  addEventListener('scroll',()=>{if(visible&&live)sample()},{passive:true});
  addEventListener('resize',()=>{if(visible&&live)sample()},{passive:true});
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  function start(){
    if(!photo.naturalWidth||Math.abs(photo.naturalWidth/photo.naturalHeight-W/H)>.01)return;
    ready=true;
    sync();
  }
  if(photo.complete)start();else photo.addEventListener('load',start,{once:true});
})();
