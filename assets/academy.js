(() => {
  'use strict';
  const root=document.getElementById('ac-practice');
  if (!root) return;
  const ar=document.documentElement.lang==='ar';
  const t=(en,arabic)=>ar?arabic:en;
  const num=n=>n.toLocaleString(ar?'ar-SA-u-nu-arab':'en');
  const all=(s,node=root)=>Array.from(node.querySelectorAll(s));
  const one=(s,node=root)=>node.querySelector(s);
  const cards=all('.ac-case'),paths=all('[data-path]'),jumps=all('[data-jump]');
  const finish=one('#ac-finish'),score=one('#ac-progress');
  const choices=cards.map(c=>all('input',c));
  const answers=cards.map(()=>null);
  let current=0;
  const done=i=>answers[i]!==null;
  const right=i=>answers[i]===cards[i].dataset.right;
  const checked=i=>choices[i].find(r=>r.checked);
  const edited=()=>choices.some((_,i)=>!!checked(i));
  const key='ss-sphere:academy:1';
  let available=true;
  function unavailable(){
    available=false;
    one('#ac-storage').textContent=t(
      'Tab storage is unavailable. Choices may be lost when you switch languages or reload.',
      'تعذّر حفظ التقدّم في هذه التبويبة. قد تفقد اختياراتك عند تبديل اللغة أو إعادة تحميل الصفحة.');
  }
  // Position followed by nine integers. -1 is blank, 0..2 is a draft, 3..5 is reviewed.
  function save(){
    try{
      if(!current&&!edited()){window.sessionStorage.removeItem(key);return;}
      if(!available)return;
      const codes=choices.map((options,i)=>options.findIndex(r=>r.checked)+(done(i)?3:0));
      window.sessionStorage.setItem(key,JSON.stringify([current,...codes]));
    }catch{
      try{window.sessionStorage.removeItem(key);}catch{}
      unavailable();
    }
  }
  function restore(){
    if(!available)return;
    let source=null,state=null;
    try{source=window.sessionStorage.getItem(key);}catch{unavailable();}
    if(source!==null){
      try{state=JSON.parse(source);}catch{}
      if(!Array.isArray(state)||state.length!==10||!Number.isInteger(state[0])||
         state[0]<0||state[0]>9||!state.slice(1).every(x=>Number.isInteger(x)&&x>=-1&&x<=5&&(state[0]!==9||x>=3))){
        state=null;
        try{window.sessionStorage.removeItem(key);}catch{unavailable();}
      }
    }
    cards.forEach((_,i)=>{
      clear(i);
      const code=state?.[i+1]??-1;
      if(code<0)return;
      choices[i][code%3].checked=true;
      if(code>=3)mark(i);
    });
    show(state?.[0]??0,false);
  }
  function recap(){
    const box=one('#ac-revisit');
    const buttons=[];
    cards.forEach((card,i)=>{
      if(right(i))return;
      const btn=document.createElement('button');
      btn.type='button';btn.className='plain';
      btn.textContent=one('h2',card).textContent;
      btn.addEventListener('click',()=>show(i));
      buttons.push(btn);
    });
    one('.ac-action',box).replaceChildren(...buttons);
    box.hidden=!buttons.length;
  }
  function progress(){
    const count=answers.filter(v=>v!==null).length;
    const strong=cards.filter((_,i)=>right(i)).length;
    score.textContent=t('Reviewed ','راجعت ')+num(count)+t(' of 9',' من ٩')+t(' · Best choices ',' · إجابات صائبة ')+num(strong);
    one('#ac-meter').value=count;
    paths.forEach((p,j)=>{
      p.setAttribute('aria-pressed',String(Math.floor(current/3)===j));
      const n=answers.slice(j*3,j*3+3).filter(v=>v!==null).length;
      one('small',p).textContent=t('Reviewed ','راجعت ')+num(n)+t(' of 3',' من ٣');
    });
    one('.ac-jumps').hidden=current===9;
    if(current===9){recap();return;}
    jumps.forEach((jump,k)=>{
      const i=Math.floor(current/3)*3+k;
      const state=!done(i)?t('Unchecked','دون مراجعة'):right(i)?t('Best choice','إجابة صائبة'):t('Revisit','تحتاج إلى مراجعة');
      jump.setAttribute('aria-current',current===i?'step':'false');
      jump.removeAttribute('aria-label');
      const text=document.createElement('span');
      text.className='visually-off';
      text.textContent=' · '+one('h2',cards[i]).textContent+' · '+state;
      jump.textContent=num(k+1);
      if(done(i)){
        const mark=document.createElement('span');mark.setAttribute('aria-hidden','true');
        mark.textContent=right(i)?' ✓':' ↺';jump.append(mark);
      }
      jump.append(text);
    });
    one('.ac-next',cards[current]).textContent=answers.every((_,i)=>done(i))?t('Finish review','إنهاء المراجعة'):
      t('Next decision','القرار التالي');
  }
  function show(i,focus=true){
    current=i;
    cards.forEach((c,j)=>{c.hidden=i!==j;});
    finish.hidden=i!==9;
    progress();
    if(focus){save();one('h2',i===9?finish:cards[i]).focus();}
  }
  function clear(i){
    const c=cards[i];
    answers[i]=null;
    choices[i].forEach(r=>{r.checked=false;r.disabled=false;});
    one('.ac-review',c).hidden=true;
    one('.ac-error',c).hidden=true;
    one('.ac-check',c).hidden=false;
  }
  function mark(i){
    const c=cards[i], review=one('.ac-review',c);
    answers[i]=checked(i).value;
    choices[i].forEach(r=>{r.disabled=true;});
    one('.ac-error',c).hidden=true;
    one('.ac-check',c).hidden=true;
    review.classList.toggle('ac-rethink',!right(i));
    const letter=t('ABC','أبج')[Number(answers[i])];
    one('h3 span',review).textContent=right(i)?t('Well judged. ','أحسنت. '):t('You chose ','اخترت ')+letter+' · ';
    review.hidden=false;
  }
  cards.forEach((c,i)=>{
    choices[i].forEach(r=>r.addEventListener('change',()=>{one('.ac-error',c).hidden=true;save();}));
    one('.ac-check',c).addEventListener('click',()=>{
      if(!checked(i)){one('.ac-error',c).hidden=false;choices[i][0].focus();return;}
      mark(i);progress();save();one('.ac-review',c).focus();
    });
    one('.ac-retry',c).addEventListener('click',()=>{clear(i);progress();save();choices[i][0].focus();});
    one('.ac-next',c).addEventListener('click',()=>{
      for(let step=1;step<=9;step++){
        const j=(i+step)%9;
        if(!done(j)){show(j);return;}
      }
      show(9);
    });
  });
  paths.forEach((p,j)=>p.addEventListener('click',()=>{
    const start=j*3;
    const next=[start,start+1,start+2].find(i=>!done(i));
    show(next??start);
  }));
  jumps.forEach((b,k)=>b.addEventListener('click',()=>show(Math.floor(current/3)*3+k)));
  function reset(){
    if(edited()&&!window.confirm(t('Clear all nine decisions and start again?','هل تريد مسح جميع الإجابات والبدء من جديد؟')))return;
    cards.forEach((_,i)=>clear(i));show(0);
  }
  one('#ac-reset').addEventListener('click',reset);
  one('#ac-again').addEventListener('click',reset);
  document.querySelectorAll('a.language').forEach(a=>a.addEventListener('click',e=>{
    if(e.defaultPrevented||e.button!==0||e.shiftKey||e.ctrlKey||e.altKey||e.metaKey)return;
    a.hash=available&&(edited()||current)?'ac-scene':'';
    if(!available&&edited()&&!window.confirm(t(
       'Your choices may be lost when switching languages. Continue?',
       'قد تفقد اختياراتك عند تبديل اللغة. هل تريد المتابعة؟')))e.preventDefault();
  }));
  // A cached page may predate newer answers or a reset in the other language.
  window.addEventListener('pageshow',e=>{if(e.persisted)restore();});
  restore();root.classList.add('ac-ready');
})();
