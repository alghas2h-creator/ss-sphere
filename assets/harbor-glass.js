/* The approved SS Sphere paths are the orthographic view of two great circles.
   Use the same radii, dash endpoints, pole positions, round caps and center dot
   as SS-Sphere-Globe-Reverse.svg. Small rotations keep the sign recognizable. */
(() => {
  'use strict';
  const root=document.documentElement;
  const original=document.querySelector('[data-harbor-glass] .glass10');
  if(!original||!window.Path2D||!window.IntersectionObserver)return;
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  canvas.className='glass10';
  canvas.setAttribute('aria-hidden','true');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const tau=2*Math.PI,R=205,tilt=Math.asin(56/R);
  const cuts=[[-168,-147],[-115,-94],[-12,10],[94,115],[147,168]]
      .map(pair=>pair.map(v=>Math.acos(-v/R)));
  const colors=['#edff8c','#b3ed18','#17e7a1','#09d5f7','#0787f8','#125cdf'];
  let live=false,raf=0,last=0,t=0,grid=0,scroll=0,goal=0,painted=-1;
  let tone,inner,edge,shade,sheen,air;
  const sin=Math.sin,cos=Math.cos;
  const stops=(g,pairs)=>{for(const [at,color] of pairs)g.addColorStop(at,color);return g};
  const radial=(x,y,r,pairs)=>stops(ctx.createRadialGradient(x,y,0,x,y,r),pairs);
  function size(){
    if(!live)return;
    const w=canvas.clientWidth;
    if(!w)return;
    const width=Math.max(420,Math.min(1060,Math.ceil(w*Math.max(2,devicePixelRatio||1))));
    if(grid===width)return;
    canvas.width=canvas.height=grid=width;
    const ratio=grid/490;
    ctx.setTransform(ratio,0,0,ratio,grid/2,grid/2);
    ctx.lineCap='round';ctx.lineJoin='round';
    const linear=palette=>stops(ctx.createLinearGradient(-154,-147,142,170),
      palette.map((color,i)=>[[0,.17,.43,.63,.86,1][i],color]));
    tone=linear(colors);
    inner=linear(['#526b05','#28560c','#018e69','#056c98','#002e80','#00358c']);
    edge=linear(['#ffffe0','#f8ffc3','#a7ffe9','#a9faff','#61d5ff','#57b7ff']);
    air=radial(0,0,205,[[0,'#0c345023'],[.57,'#04659533'],[.82,'#00578355'],[.93,'#039cba55'],[.972,'#9decff55'],[1,'#d2faff77']]);
    shade=stops(ctx.createLinearGradient(-130,-150,100,210),[[0,'#b2fc7c30'],[.26,'#138e9d25'],[.55,'#06264755'],[.88,'#007eeb50'],[1,'#0baeee75']]);
    sheen=radial(-78,-132,166,[[0,'#ffffff33'],[.59,'#d5ffff09'],[1,'#73cfff00']]);
    paint();
  }
  function disc(x,y,r,color,opacity=1){
    ctx.globalAlpha=opacity;
    ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
  }
  function stroke(line,width,color,alpha=1,dx=0,dy=0){
    ctx.globalAlpha=alpha;ctx.lineWidth=width;ctx.strokeStyle=color;
    ctx.translate(dx,dy);ctx.stroke(line);ctx.translate(-dx,-dy);
  }
  function glow(x,y,r,color,power){
    disc(x,y,r,radial(x,y,r,[[0,color],[.3,color+'5a'],[1,color+'00']]),power);
  }
  // Thickness is constant in brand coordinates. The offset inner bands model
  // opposing reflections at the front and back surfaces of polished glass.
  function tube(line,width,light){
    const r=width/22;
    stroke(line,42*r,tone,.09*light);
    stroke(line,30*r,tone,.16*light);
    stroke(line,width+1.7,edge,.86*light);
    stroke(line,width,inner,.98*light);
    stroke(line,18.8*r,tone,.94*light,-.6*r,-.65*r);
    stroke(line,13*r,inner,.66*light,1.6*r,1.9*r);
    stroke(line,10*r,tone,.67*light,2.5*r,2.3*r);
    stroke(line,6*r,inner,.60*light,1.8*r,1.2*r);
    stroke(line,2.4*r,edge,.84*light,5.0*r,5.1*r);
    stroke(line,1.65*r,'#fff',.86*light,-6.3*r,-6.2*r);
    stroke(line,1.2*r,edge,.62*light,-2.4*r,-2.9*r);
  }
  const rim=new Path2D();
  rim.arc(0,0,R,0,tau);
  function part(line,vertical,lo,hi,front,n,a,b) {
    // Tilt a great circle about its diameter, then project along the z-axis.
    // A point at angle u has depth +/- R cos(tilt) sin(u).
    const radius=R*(front?1:-1)*(vertical?-sin(a):sin(b));
    const x=vertical?radius:-R,y=vertical?-R:radius;
    for(let i=0;i<=n;i++){
      const u=lo+(hi-lo)*i/n;
      const px=x*(vertical?sin(u):cos(u)),py=y*(vertical?cos(u):sin(u));
      if(i)line.lineTo(px,py);else line.moveTo(px,py);
    }
  }
  function spark(x,y,f,strength){
    ctx.save();
    ctx.translate(x,y);ctx.scale(f,f);
    glow(0,0,43,'#bbfff6',.54*strength);
    glow(0,0,19,'#f7ffcf',strength);
    disc(0,0,3.7,'white',strength);
    ctx.globalAlpha=strength*.78;
    ctx.fillStyle='#fff';
    for(let i=0;i<2;i++){
      ctx.beginPath();ctx.moveTo(-26,0);ctx.lineTo(0,-1.5);ctx.lineTo(26,0);ctx.lineTo(0,1.5);ctx.fill();
      ctx.rotate(Math.PI/2);ctx.scale(.54,.74);
    }
    ctx.restore();
  }
  function paint(){
    if(!grid)return;
    ctx.clearRect(-245,-245,490,490);
    ctx.save();
    const speed=t*.68;
    const a=tilt+.096*sin(speed)+scroll*.049;
    const b=tilt+.073*sin(speed*1.18+.65)+scroll*.038;
    ctx.translate(0,-6*sin(.92*t)+scroll*5);
    ctx.rotate(.027*sin(.67*t)+.03*scroll);
    const back=new Path2D(),lng=new Path2D(),lat=new Path2D();
    for(const pair of cuts)for(const axis of [true,false])part(back,axis,...pair,false,8,a,b);
    part(lng,true,0,Math.PI,true,90,a,b);
    part(lat,false,0,Math.PI,true,90,a,b);
    disc(0,0,R,shade);
    glow(-117,-135,147,'#ceff6d',.165);
    glow(111,120,129,'#00acff',.19);
    tube(back,18,.8);
    const m=sin(a),n=sin(b),x=R*m*Math.sqrt((1-n*n)/(1-n*n*m*m)),y=-n*Math.sqrt(R*R-x*x);
    disc(x,y,11,edge,.98);disc(x,y,9.5,inner);disc(x,y,7.5,tone);disc(x-3,y-3,3,'#eaffff');
    disc(0,0,R,air);disc(0,0,R,sheen);
    ctx.save();
    ctx.clip(rim);
    const glint=.35+.14*sin(t*.94);
    ctx.rotate(.11*sin(speed));
    const band=new Path2D();
    band.ellipse(-53,-125,164,52,-.35,0,tau);
    ctx.fillStyle=sheen;ctx.globalAlpha=glint;ctx.fill(band);
    for(const [r,width,color,alpha,start,end] of [
      [181,2,'#c2ffee',.35,3.18,4.56],[175,4,'#deffb1',.09,3.26,4.47],
      [189,3,'#7ff8ff',.48,.32,1.71],[178,2,'#3bc5fe',.22,.33,1.22]]){
      const spec=new Path2D();
      spec.arc(0,0,r,start,end);
      stroke(spec,width,color,alpha);
    }
    ctx.restore();
    tube(lng,22,1);
    tube(lat,22,1);
    tube(rim,22,1);
    ctx.globalCompositeOperation='lighter';
    const theta=t*.43+4.13,alpha=.44+.25*sin(speed*2);
    for(const [u,f,power] of [[theta,.93,.85],[theta+Math.PI,.68,.46],[4.04+sin(t*.53)*.18,1.14,.74+alpha*.3]]){
      spark(R*cos(u),R*sin(u),f,power);
    }
    const u=Math.PI*(.49+.37*sin(.8*t)),v=Math.PI*(.49+.38*cos(.7*t+.15));
    spark(-R*m*sin(u),-R*cos(u),.85,.75);
    spark(-R*cos(v),R*n*sin(v),.7,.64);
    ctx.restore();
  }
  function measure(){
    const bounds=canvas.getBoundingClientRect();
    goal=Math.max(-1,Math.min(1,(innerHeight-2*bounds.top-bounds.height)/(innerHeight+bounds.height)));
  }
  const still=()=>reduced.matches||root.hasAttribute('data-still10');
  function render(now){
    raf=0;
    if(!live||document.hidden||still())return;
    raf=requestAnimationFrame(render);
    if(now-painted<1000/48)return;
    const dt=last?Math.min(.08,(now-last)*.001):0;
    painted=last=now;
    t+=dt;
    scroll+=(goal-scroll)*(1-Math.exp(-dt*8));
    paint();
  }
  function sync(){
    if(live&&!document.hidden&&!still()){
      if(!raf){last=0;measure();raf=requestAnimationFrame(render)}
    }else{
      cancelAnimationFrame(raf);raf=0;
    }
  }
  original.replaceWith(canvas);
  new IntersectionObserver(([item])=>{live=item.isIntersecting;if(live)size();sync()},{rootMargin:'160px'}).observe(canvas);
  if(window.ResizeObserver)new ResizeObserver(size).observe(canvas);
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-still10']});
  addEventListener('resize',size,{passive:true});
  addEventListener('scroll',()=>{if(live)measure()},{passive:true});
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
})();
