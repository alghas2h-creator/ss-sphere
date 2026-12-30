/* Keep all three original book destinations. Bring the next jacket to the front on request. */
(() => {
  const box=document.querySelector('.bookcase10');
  if(!box)return;
  const ar=document.documentElement.lang==='ar';
  const deck=box.querySelector('.stand7'), books=[...deck.querySelectorAll('.spine7')];
  if(books.length<2)return;
  let index=0,begin=null,skipClick=false;
  const controls=document.createElement('div');
  controls.className='turn10';
  Object.assign(controls.style, {
    backgroundColor:'#08283be6', border:'1px solid #ffffff54', borderRadius:'999px',
    inlineSize:'fit-content', maxInlineSize:'100%', padding:'5px', marginInline:'auto',
    gap:'clamp(6px, 2vw, 14px)'
  });
  function arrow(label,delta){
    const button=document.createElement('button');
    button.type='button';
    button.setAttribute('aria-label',label);
    button.title=label;
    button.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>';
    button.addEventListener('click',()=>show(index+delta));
    controls.append(button);
  }
  arrow(ar?'الكتاب السابق':'Previous book',-1);
  const count=document.createElement('span');
  count.dir=ar?'rtl':'ltr';
  Object.assign(count.style, {letterSpacing:'normal', minInlineSize:'0',
    paddingInline:'6px', fontWeight:'700', whiteSpace:'nowrap'});
  count.setAttribute('aria-hidden','true');
  controls.append(count);
  arrow(ar?'الكتاب التالي':'Next book',1);
  const title=document.createElement('span');
  title.className='sr10';
  title.setAttribute('role','status');
  title.setAttribute('aria-atomic','true');
  controls.append(title);
  box.append(controls);
  function show(next){
    const n=books.length;
    index=(next+n)%n;
    books.forEach((book,i)=>{
      const layer=(i-index+n)%n;
      book.dataset.layer=layer;
      book.tabIndex=layer?-1:0;
      if(layer)book.setAttribute('aria-hidden','true');
      else book.removeAttribute('aria-hidden');
    });
    const format=new Intl.NumberFormat(ar?'ar-SA-u-nu-arab':'en');
    count.textContent=format.format(index+1)+(ar?' من ':' of ')+format.format(n);
    title.textContent=count.textContent+' · '+books[index].getAttribute('aria-label');
  }
  books.forEach((book,i)=>{
    book.addEventListener('click',e=>{
      if(skipClick&&e.detail){e.preventDefault();skipClick=false;return}
      if(i!==index){e.preventDefault();show(i)}
    });
    book.draggable=false;
    book.querySelector('img').draggable=false;
  });
  deck.addEventListener('pointerdown',e=>{
    skipClick=false;
    if(e.isPrimary)begin={x:e.clientX,y:e.clientY};
  });
  deck.addEventListener('pointercancel',()=>{begin=null});
  deck.addEventListener('pointerup',e=>{
    if(!begin||!e.isPrimary)return;
    const dx=e.clientX-begin.x,dy=e.clientY-begin.y;
    begin=null;
    if(Math.abs(dx)>40&&Math.abs(dx)>1.4*Math.abs(dy)){
      skipClick=true;
      show(index+Math.sign(dx)*(ar?1:-1));
    }
  });
  show(0);
})();
