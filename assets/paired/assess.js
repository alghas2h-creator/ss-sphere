/* Managed copy of assets/assess.js for paired pages. */
(window.SSLanguage?.init || (fn=>fn({listen:(target,...a)=>target?.addEventListener(...a),observe:(Observer,...a)=>new Observer(...a),later:(...a)=>setTimeout(...a)})))(lifetime=>{
(() => {
  'use strict';
  // Null represents unknown or out of scope. It never enters the ranking or a denominator.
  function review(values, preference) {
    const assessed=values.filter(v=>v!==null).length;
    const missing=values.length-assessed;
    const areas=Array.from({length:4},(_,a)=>{
      const part=values.slice(a*3,a*3+3).filter(v=>v!==null);
      return {answered:part.length, points:part.length===3?part.reduce((n,v)=>n+v,0):null};
    });
    const points=missing?null:areas.reduce((n,g)=>n+g.points,0);
    const alignment=points===null?null:Math.round(100*points/36);
    const preferred=i=>Math.floor(i/3)===preference ? 0 : 1;
    const gaps=values.map((value,i)=>({value,i})).filter(x=>x.value!==null&&x.value<3)
      .sort((a,b)=>a.value-b.value||preferred(a.i)-preferred(b.i)||a.i-b.i);
    return {assessed,missing,areas,points,alignment,gaps};
  }

  const root=document.getElementById('pa');
  if(!root)return;
  const $=k=>document.getElementById('pa-'+k);
  const ar=document.documentElement.lang==='ar';
  const t=(en,arabic)=>ar?arabic:en;
  const fmt=new Intl.NumberFormat(ar?'ar-SA-u-nu-arab':'en-US');
  const n=x=>fmt.format(x);
  const pct=x=>n(x)+t('%','٪');
  const outOf=(x,y)=>n(x)+t(' of ',' من ')+n(y);
  const groups=Array.from(root.querySelectorAll('.pa-group'));
  const areaNames=groups.map(g=>g.querySelector('.pa-name').textContent);
  const bars=Array.from(root.querySelectorAll('.pa-row'));
  const checks=Array.from(root.querySelectorAll('.pa-check'),(node,i)=>{
    const anchor=node.querySelector('a');
    return {input:$('a'+i),group:Math.floor(i/3),question:node.querySelector('label').textContent.trim(),
        evidence:$('e'+i).textContent,owner:node.dataset.owner,action:node.dataset.task,
        path:anchor.getAttribute('href'),title:anchor.textContent};
  });
  const values=()=>checks.map(item=>item.input.value===''?null:Number(item.input.value));
  const preference=()=>$('focus').value===''?null:Number($('focus').value);
  const missing=t('Not assessed','لم يُقيّم');
  const overall=t('Evidence match rate','نسبة المطابقة');
  const matched=t('Matching records','السجلات المطابقة');
  const owner=t('Suggested owner','المسؤول المقترح');
  const action=t('Action','الإجراء');
  const area=t('Area','المجال');
  const question=t('Question','السؤال');
  const recordType=t('Records reviewed','السجلات محل المراجعة');
  const focusLabel=t('Preferred area for ties','المجال المفضّل عند التعادل');
  const element=(tag,text,cls)=>{
    const el=document.createElement(tag);
    if(text!==null)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  };
  const update=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
  const sampleText=v=>v===null?missing:outOf(v,3);
  const isEdited=()=>values().some(v=>v!==null)||preference()!==null;
  const tieChoice=()=>areaNames[preference()]||t('No preference','دون تفضيل');
  const firstUnassessed=()=>checks.findIndex(x=>x.input.value==='');
  const noAssessment=t('Review one question to begin.','قيّم سؤالًا واحدًا للبدء.');
  function openSection(i){
    groups.forEach((g,j)=>{g.open=j===i;});
  }
  function focusQuestion(i){
    if(i<0)return;
    openSection(checks[i].group);
    checks[i].input.focus();
  }
  function priorityCard(gap){
    const item=checks[gap.i];
    const li=element('li',null);
    li.append(element('p',areaNames[item.group]+' · '+matched+' '+sampleText(gap.value),'pa-rank-line'),
        element('h3',item.question),element('p',item.action),element('p',owner+' · '+item.owner,'pa-owner'));
    const a=element('a',item.title,'textlink');
    a.href=item.path;
    li.append(a);
    return li;
  }
  function writtenRecord(v){
    const lines=checks.map((item,i)=>{
      const line=element('div',null);
      line.append(element('dt',item.question),element('dd',sampleText(v[i])));
      return line;
    });
    const list=element('dl',null);
    list.append(...lines);
    $('record').replaceChildren(element('h2',t('Responses','الإجابات')),element('p',focusLabel+' · '+tieChoice()),list);
  }
  function recommendation(m) {
    if(!m.assessed)return noAssessment+' '+t('Up to three suggested actions will appear here.','ستظهر هنا ثلاثة إجراءات مقترحة كحد أقصى.');
    const rest=m.missing?' · '+missing+' '+n(m.missing):'';
    if(!m.gaps.length)return (m.missing?
      t('All records match for the questions assessed so far. Check the remaining evidence.','جميع السجلات مطابقة في الأسئلة التي قيّمتها حتى الآن. راجع الأدلة المتبقية.'):
      t('All 36 checks matched. Repeat the review with a new sample to test consistency.','تحقّقت المطابقات الست والثلاثون. كرّر المراجعة بعيّنة جديدة لاختبار الاتساق.'))+rest;
    return t('Priorities shown','الأولويات المعروضة')+' · '+outOf(Math.min(3,m.gaps.length),m.gaps.length)+
      rest+'. '+t('Agree on an owner and a follow-up date. The CSV includes every gap.','حدّد مسؤولًا وموعدًا للمتابعة. يتضمّن ملف التقييم جميع الفجوات.');
  }
  function render(){
    const v=values(),m=review(v,preference());
    const coverage=t('Questions assessed','الأسئلة المقيّمة')+' · '+outOf(m.assessed,12);
    update($('coverage'),coverage);
    $('progress').value=m.assessed;
    let body=m.missing?
      (m.assessed?t('Questions remaining','الأسئلة المتبقية')+' · '+n(m.missing):noAssessment):
      overall+' · '+pct(m.alignment)+' · '+outOf(m.points,36);
    update($('overall'),body);
    groups.forEach((g,i)=>{
      const a=m.areas[i];
      update(g.querySelector('.pa-tally'),outOf(a.answered,3));
      const score=bars[i].querySelector('strong'), bar=bars[i].querySelector('progress');
      update(score,a.points===null?t('Reviewed ','تم تقييم ')+outOf(a.answered,3):t('Points ','نقاط ')+outOf(a.points,9));
      bar.hidden=a.points===null;
      bar.value=a.points??0;
    });
    update($('guidance'),recommendation(m));
    $('actions').replaceChildren(...m.gaps.slice(0,3).map(priorityCard));
    $('actions').hidden=!m.gaps.length;
    $('missing').hidden=!m.missing;
    $('reset').disabled=!isEdited();
    $('save').disabled=!m.assessed;
    $('print').disabled=$('again').disabled=!m.assessed;
    writtenRecord(v);
  }
  function download(sheet){
    const v=values(), m=review(v,preference());
    if(!m.assessed)return;
    const rows=[
      ['Strategic Sourcing Sphere','https://ss-sphere.com/'],
      [t('Procurement maturity self-assessment','التقييم الذاتي لنضج المشتريات')],
      [t('Three comparable records per question. This sample does not certify maturity or compliance.','ثلاثة سجلات متشابهة لكل سؤال. لا تثبت العيّنة النضج أو الامتثال.')],
      [t('Questions assessed','الأسئلة المقيّمة'),m.assessed,12],
      [overall,m.missing?t('Incomplete','غير مكتمل'):pct(m.alignment)],
      [focusLabel,tieChoice()],[],
      [area,t('Questions assessed out of 3','الأسئلة المقيّمة من ٣'),t('Points out of 9','النقاط من ٩')],
      ...m.areas.map((a,i)=>[areaNames[i],a.answered,a.points??missing]),[],
      [area,question,recordType,matched,t('Sample size','حجم العيّنة')],
      ...checks.map((c,i)=>[areaNames[c.group],c.question,c.evidence,v[i]??missing,v[i]===null?'':3]),[],
      [t('Priority','الأولوية'),question,action,owner,t('Resource','المورد'),t('Agreed owner','المسؤول المتّفق عليه'),t('Follow-up date','موعد المتابعة')],
      ...m.gaps.map(({i},rank)=>[rank+1,checks[i].question,checks[i].action,checks[i].owner,checks[i].title,'',''])
    ];
    // Only controlled numeric values and template text enter this file.
    if(sheet)return sheet('SS-Sphere-Assessment-'+(ar?'AR':'EN')+'.csv',rows);
    const csv=rows.map(r=>r.map(x=>typeof x==='number'?String(x):'"'+x.replace(/"/g,'""')+'"').join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
    const a=element('a',null);a.href=url;
    a.download='SS-Sphere-Assessment-'+(ar?'AR':'EN')+'.csv';
    root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  const key='ss-sphere:assessment:1';
  let available=true;
  const mask=()=>groups.reduce((m,g,i)=>m|(g.open?1<<i:0),0);
  let savedMask=1;
  function unavailable(){
    available=false;
    $('storage').textContent=t(
      'Tab storage is unavailable. Download or print before switching languages or leaving this page.',
      'تعذّر حفظ التقدّم في هذه التبويبة. نزّل التقييم أو اطبعه قبل تبديل اللغة أو مغادرة الصفحة.');
  }
  // Twelve counts, the optional tie preference and one bit per open area. No text or records.
  function save(){
    savedMask=mask();
    try{
      if(!isEdited()){window.sessionStorage.removeItem(key);return;}
      if(available)window.sessionStorage.setItem(key,JSON.stringify([...values(),preference(),savedMask]));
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
      if(!Array.isArray(state)||state.length!==14||!state.slice(0,13).every(v=>v===null||(Number.isInteger(v)&&v>=0&&v<=3))||
         !Number.isInteger(state[13])||state[13]<0||state[13]>15){
        state=null;
        try{window.sessionStorage.removeItem(key);}catch{unavailable();}
      }
    }
    checks.forEach(({input},i)=>{input.value=String(state?.[i]??'');});
    $('focus').value=String(state?.[12]??'');
    savedMask=state?.[13]??1;
    groups.forEach((g,i)=>{g.open=!!(savedMask&(1<<i));});
    render();
  }
  const changed=()=>{save();render();};
  checks.forEach(item=>item.input.addEventListener('change',changed));
  $('focus').addEventListener('change',changed);
  groups.forEach(g=>g.addEventListener('toggle',()=>{if(mask()!==savedMask)save();}));
  $('save').addEventListener('click',()=>download());
  window.SphereBooks?.attach($('save'),download);
  $('print').addEventListener('click',()=>window.print());
  $('again').addEventListener('click',()=>window.print());
  $('missing').addEventListener('click',()=>focusQuestion(firstUnassessed()));
  root.querySelectorAll('.pa-next').forEach(btn=>btn.addEventListener('click',()=>focusQuestion(3*Number(btn.dataset.next))));
  $('reset').addEventListener('click',()=>{
    if(isEdited()&&!window.confirm(t('Clear all answers and the tie preference?','هل تريد مسح الإجابات والمجال المفضّل عند التعادل؟')))return;
    checks.forEach(item=>{item.input.value='';});
    $('focus').value='';
    focusQuestion(0);changed();
  });
  document.querySelectorAll('a.language').forEach(a=>a.addEventListener('click',e=>{
    if(e.defaultPrevented||e.button!==0||e.shiftKey||e.ctrlKey||e.altKey||e.metaKey)return;
    if(!available&&isEdited()&&!window.confirm(t(
       'Your selections may be lost when switching languages. Continue?',
       'قد تفقد اختياراتك عند تبديل اللغة. هل تريد المتابعة؟')))e.preventDefault();
    if(!available||!isEdited()){a.hash='';return;}
    const reviewing=window.location.hash==='#priorities'||firstUnassessed()<0;
    a.hash=reviewing?'priorities':'pa-list';
  }));
  // Cached pages must also honor edits or a reset in the other language.
  lifetime.listen(window,'pageshow',e=>{if(e.persisted)restore();});
  if(lifetime?.paired){savedMask=mask();render();}else restore();root.classList.add('pa-ready');$('storage').hidden=false;
})();

});
