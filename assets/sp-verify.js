if(window.Sphere){
(()=>{
'use strict';
/* Compare two independently entered tables. No NLP, network, persistence or supplier ranking. */
const QuoteCheck=(()=>{
  'use strict';
  const keys=Object.freeze(['REF','SUPPLIER','QTY','UNIT_SAR','FREIGHT_SAR','TOTAL_SAR','TERM','DAY']);
  const terms=Object.freeze(['ARRIVE_BY','SHIP_BY','MAY_SHIP','MAY_ARRIVE','?']);
  const maxRows=50;
  const priceLimit=10000000000000n;
  const decimal=s=>s.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15)).replace(/٬/g,',').replace(/٫/g,'.');
  const invalid=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/u;
  function number(raw,money,limit){
    if(raw.length>28)return null;
    const m=/^(\d+|[1-9]\d{0,2}(?:,\d{3})+)(?:\.(\d{1,2}))?$/.exec(decimal(raw));
    if(!m||(!money&&m[2]))return null;
    let value=BigInt(m[1].replace(/,/g,''));
    if(money)value=value*100n+BigInt((m[2]||'').padEnd(2,'0'));
    return value>limit||(!money&&value===0n)?null:value;
  }
  const moneyText=n=>String(n/100n)+'.'+String(n%100n).padStart(2,'0');
  const asText=(value,index)=>typeof value==='bigint'&&(index>=3&&index<=5)?moneyText(value):String(value);
  function parseRow(parts){
    if(parts.length!==keys.length)return {code:'columns'};
    const values=[];
    for(let i=0;i<parts.length;i++){
      const raw=parts[i].trim();
      let value=null;
      if(invalid.test(parts[i]))return {code:'invalid',index:i};
      if(i<2){
        if(/^[A-Z][A-Z0-9_-]{0,19}$/.test(raw))value=raw;
      }else if(raw==='?'||raw==='؟')value='?';
      else if(i===6)value=terms.includes(raw)?raw:null;
      else value=number(raw,i>=3&&i<=5,i===2?1000000n:i===7?3650n:priceLimit);
      if(value===null)return {code:'invalid',index:i};
      values.push(value);
    }
    if(values[6]==='?'&&values[7]!=='?')return {code:'dayNeedsTerm',index:7};
    return {values};
  }
  function parse(text){
    if(typeof text!=='string'||text.length>32768)return {errors:[{code:'length'}]};
    const lines=text.replace(/^\ufeff/,'').split(/\r\n?|\n/);
    const rows=[],byRef=new Map(),errors=[];
    if(lines.length>128)return {errors:[{code:'length'}]};
    let groups=0;
    for(let i=0;i<lines.length;i++){
      const raw=lines[i],line=i+1;
      if(/^[ ]*$/.test(raw))continue;
      const parts=raw.split(raw.includes('\t')?'\t':'|');
      if(!groups&&parts.map(x=>x.trim()).join('\t')===keys.join('\t')&&parts.length===keys.length&&!invalid.test(raw)){
        groups++;continue;
      }
      if(groups++>=maxRows+1||rows.length>=maxRows){errors.push({code:'limit',line});break;}
      const result=parseRow(parts);
      if(result.code){errors.push({line,...result});continue;}
      const values=result.values,ref=values[0];
      if(byRef.has(ref)){errors.push({line,code:'duplicate',index:0,ref,first:byRef.get(ref).line});continue;}
      const item={ref,line,values};
      rows.push(item);byRef.set(ref,item);
    }
    if(!rows.length&&!errors.length)errors.push({code:'empty'});
    return {rows,byRef,errors};
  }
  function reconcile(reference,draft,deadline){
    const entry=typeof deadline==='string'&&!invalid.test(deadline)?deadline.trim():'';
    const due=number(entry,false,3650n);
    const source=parse(reference),summary=parse(draft);
    const problems=[];
    if(due===null&&!['?','؟'].includes(entry))problems.push({side:'due',code:'invalid'});
    for(const [side,input] of [['source',source],['draft',summary]]){
      for(const err of input.errors)problems.push({...err,side});
    }
    if(problems.length)return {errors:problems};
    const records=[],issues=[],notes=[];
    const refs=new Set([...source.byRef.keys(),...summary.byRef.keys()]);
    let paired=0,changes=0,arithmetic=0,unresolved=0;
    for(const ref of refs){
      const a=source.byRef.get(ref),b=summary.byRef.get(ref);
      const record={ref,a,b,issues:[],notes:[]};
      records.push(record);
      function flag(code,index,side,expected,actual){
        const detail={ref,code,index,side,expected,actual};
        issues.push(detail);record.issues.push(detail);
      }
      function note(code,index,actual){
        const detail={ref,code,index,actual};
        notes.push(detail);record.notes.push(detail);
      }
      if(!a)flag('unsupported',0,'draft',null,ref);
      else if(!b)flag('omitted',0,'source',ref,null);
      else{
        paired++;
        for(let i=1;i<keys.length;i++){
          const expected=a.values[i],actual=b.values[i];
          if(expected!==actual){
            flag(expected==='?'?'notInRecord':actual==='?'?'notInDraft':'changed',i,'draft',expected,actual);
            changes++;
          }
        }
      }
      for(const [side,row]of [['source',a],['draft',b]]){
        if(!row)continue;
        const [,,qty,price,freight,total]=row.values;
        if(![qty,price,freight,total].includes('?')){
          const expected=qty*price+freight;
          if(total!==expected){flag('math',5,side,expected,total);arithmetic++;}
        }
      }
      if(a){
        for(let i=2;i<=5;i++)if(a.values[i]==='?')note('missing',i,'?');
        const term=a.values[6],day=a.values[7];
        if(term!=='ARRIVE_BY'||day==='?'||due===null||day>due){
          const code=term==='ARRIVE_BY'&&day!=='?'?(due===null?'noDeadline':'late'):term==='?'?'noTerm':
            ['SHIP_BY','MAY_SHIP'].includes(term)?'shipment':term==='MAY_ARRIVE'?'tentative':'noDay';
          note(code,6,term);unresolved++;
        }
      }
    }
    return {errors:[],records,issues,notes,paired,changes,arithmetic,unresolved,due,
            sourceCount:source.rows.length,draftCount:summary.rows.length};
  }
  function format(values){return values.map(asText).join('\t');}
  return Object.freeze({keys,terms,maxRows,parseRow,parse,reconcile,decimal,asText,format,moneyText});
})();
if(typeof module==='object'&&module.exports)module.exports=QuoteCheck;

;
/* Keep the active field and its correction together in short or magnified dialogs. */
function rowPanel(dialog,first,message){
  const area=message.parentNode;
  const after=message.nextSibling;
  let current=null,description=null;
  first.autofocus=true;
  function clear(){
    if(current){
      current.removeAttribute('aria-invalid');
      if(description===null)current.removeAttribute('aria-describedby');
      else current.setAttribute('aria-describedby',description);
      current=null;
    }
    message.textContent='';
    if(message.parentNode!==area)area.insertBefore(message,after);
  }
  function position(field,align){
    const d=dialog.getBoundingClientRect(),r=field.getBoundingClientRect();
    if(align||r.bottom>d.bottom-8||r.top<d.top+8){
      const room=Math.max(0,Math.min((dialog.clientHeight-r.height)/2,dialog.clientHeight*.24));
      dialog.scrollTop+=r.top-d.top-room;
    }
  }
  function reveal(field,align){
    field.focus({preventScroll:true});
    position(field,align);
  }
  function open(){
    clear();
    dialog.showModal();
    dialog.scrollTop=0;
    reveal(first,false);
  }
  function error(field,text){
    clear();
    if(field){
      current=field;
      description=field.getAttribute('aria-describedby');
      field.after(message);
      field.setAttribute('aria-invalid','true');
      field.setAttribute('aria-describedby',[message.id,description].filter(Boolean).join(' '));
    }
    message.textContent=text;
    reveal(field||message,true);
  }
  // Some native tab sequences reach browser chrome or stop at the last action.
  dialog.addEventListener('keydown',event=>{
    if(!dialog.open||event.key!=='Tab'||event.altKey||event.ctrlKey||event.metaKey||event.defaultPrevented)return;
    const items=[...dialog.querySelectorAll('input,select,button')].filter(e=>
      e.tabIndex>=0&&!e.disabled&&e.getClientRects().length&&getComputedStyle(e).visibility==='visible');
    if(!items.length)return;
    const start=items[0],end=items[items.length-1];
    if(event.target!==(event.shiftKey?start:end))return;
    event.preventDefault();
    reveal(event.shiftKey?end:start,false);
  });
  dialog.addEventListener('focusin',event=>{
    const field=event.target;
    if(field.matches('input:focus-visible,select:focus-visible,button:focus-visible'))position(field,false);
  });
  dialog.addEventListener('input',event=>{if(event.target===current||!current)clear();});
  // A close event can arrive after a fast reopen. Do not erase the new row.
  dialog.addEventListener('close',()=>{if(!dialog.open)clear();});
  return {open,error};
}

;
/* A deliberately small, inspectable interchange format. A file carries entered
   prices and dates only. It can never assert eligibility, approval or evidence. */
function createQuotePair(Q){
  'use strict';
  const header=[...Q.keys,'DUE_DAY','BASIS'].join('\t');
  const limit=2048;
  const invalid=error=>({error});
  function assemble(rows,due,basis){
    if(rows.length!==2)return invalid('count');
    if(typeof due!=='bigint'||due<1n||due>3650n)return invalid('due');
    if(!['EXAMPLE','ENTERED'].includes(basis))return invalid('format');
    if(rows[0][0]===rows[1][0]||rows[0][1]===rows[1][1])return invalid('distinct');
    for(const row of rows){
      const [,,quantity,price,freight,total,term,day]=row;
      if([quantity,price,freight,total].includes('?'))return invalid('numbers');
      if(quantity*price+freight!==total)return invalid('math');
      if(term!=='ARRIVE_BY'||day==='?'||day>due)return invalid('arrival');
    }
    if(rows[0][2]!==rows[1][2])return invalid('quantity');
    const text=[header,...rows.map(r=>[Q.format(r),String(due),basis].join('\t'))].join('\r\n')+'\r\n';
    return {error:'',rows,due,basis,text};
  }
  function fromReview(review,example=false){
    if(!review||review.errors.length||review.issues.length)return invalid('review');
    if(review.sourceCount!==2||review.draftCount!==2||review.paired!==2)return invalid('count');
    return assemble(review.records.map(r=>r.a.values),review.due,example?'EXAMPLE':'ENTERED');
  }
  function read(text){
    if(typeof text!=='string'||!text||text.length>limit)return invalid('format');
    const data=text.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n');
    if(data.length!==3||data[0]!==header)return invalid('format');
    const rows=[];
    let due,basis;
    for(const line of data.slice(1)){
      const cols=line.split('\t');
      if(cols.length!==10)return invalid('format');
      const item=Q.parseRow(cols.slice(0,8));
      if(!item.values)return invalid('format');
      const date=Q.decimal(cols[8]);
      if(!/^[1-9]\d{0,3}$/.test(date)||Number(date)>3650)return invalid('due');
      if(due!==undefined&&(due!==BigInt(date)||basis!==cols[9]))return invalid('format');
      due=BigInt(date);basis=cols[9];rows.push(item.values);
    }
    return assemble(rows,due,basis);
  }
  return Object.freeze({header,limit,fromReview,read});
}
if(typeof module!=='undefined'&&module.exports)module.exports=createQuotePair;

;
/* Local, field-level review. Keep source text out of URLs, storage and the clipboard prompt. */
(window.SSLanguage?.init || (start=>start({paired:false})))(lifetime=>{
 'use strict';
 const root=document.querySelector('.sp-verify');
 if(!root)return;
 const M=QuoteCheck,S=window.Sphere,ar=document.documentElement.lang==='ar';
 const t=(en,arabic)=>ar?arabic:en;
 const el=k=>root.querySelector('#vr-'+k);
 const txt=(key,str)=>{el(key).textContent=str;};
 const show=(key,flag)=>{el(key).hidden=!flag;};
 const panel=rowPanel(el('dialog'),el('cell0'),el('cell-error'));
 const click=(key,fn)=>el(key).addEventListener('click',fn);
 const make=(tag,value,cls)=>{
   const node=document.createElement(tag);
   if(cls)node.className=cls;
   if(value!=null)node.textContent=value;
   return node;
 };
 const button=(label,fn)=>{
   const b=make('button',label,'vr-text');b.type='button';b.addEventListener('click',fn);return b;
 };
 const number=new Intl.NumberFormat(t('en-US','ar-SA-u-nu-arab'));
 const n=v=>number.format(v);
 const sar=v=>{
   const decimal=String(v%100n).padStart(2,'0').replace(/\d/g,i=>n(Number(i)));
   return n(v/100n)+(v%100n?t('.','٫')+decimal:'')+t(' SAR',' ريال');
 };
 const name={source:t('Source','المصدر'),draft:t('Draft','المسودة'),due:t('Arrival deadline','مهلة الوصول')};
 const field=M.keys.map((_,i)=>root.querySelector('label[for="vr-cell'+i+'"]').textContent);
 const code=Object.fromEntries([...el('cell6').options].map(opt=>[opt.value,opt.dataset.detail]));
 const display=(v,i)=>{
   if(v===undefined||v===null)return t('No row','لا يوجد صف');
   if(v==='?')return t('Unknown','غير معلوم');
   if(i>=3&&i<=5)return sar(v);
   if(i===6)return code[v];
   return typeof v==='bigint'?n(v):String(v);
 };
 const raw=(v,i)=>v==null?'':M.asText(v,i);
 const values=()=>['source','draft','due'].map(k=>el(k).value);
 const exampleSource=el('source').defaultValue,exampleDraft=el('draft').defaultValue;
 /* Only a matching pair with firm, on-time arrivals can leave the checker as
   comparison inputs. The full review CSV stays available for unresolved cases. */
const pairKit=createQuotePair(M);
const pairExample='DEMO-X1\tEAST\t240\t41.25\t360\t10260\tARRIVE_BY\t8\nDEMO-Y2\tWEST\t240\t42.50\t0\t10200\tARRIVE_BY\t9';
function preparePair(report){
  const pair=pairKit.fromReview(report,mode()!=='custom');
  const reasons={
    review:t('Resolve every discrepancy before moving prices to the comparison. Keep the review CSV to follow up.',
             'عالج كل اختلاف قبل نقل الأسعار إلى المقارنة. احتفظ بملف المراجعة للمتابعة.'),
    count:t('A comparison needs exactly two source rows and two matching draft rows. Keep a complete review of every offer.',
            'تحتاج المقارنة إلى صفّين في المصدر وصفّين مطابقين في المسودة. احتفظ بمراجعة كاملة لجميع العروض.'),
    due:t('Confirm the required arrival day first.','حدّد موعد الوصول المطلوب أولًا.'),
    distinct:t('Use a different supplier code and reference for each offer.','استخدم رمز مورّد ومرجعًا مختلفين لكل عرض.'),
    numbers:t('Confirm the quantity, unit price, freight and total for each offer.',
              'تحقّق من الكمية وسعر الوحدة والشحن والإجمالي في كل عرض.'),
    math:t('Resolve the difference in the quoted total.','عالج فرق الإجمالي المذكور في العرض.'),
    quantity:t('Both suppliers must quote for the same quantity.','يجب أن يغطي العرضان الكمية نفسها.'),
    arrival:t('Obtain firm arrival commitments by the deadline for both offers. A dispatch date alone is insufficient.',
              'اطلب من المورّدين التزامًا بالوصول ضمن المهلة. لا يكفي تحديد موعد الإرسال.')
  };
  txt('pair-status',pair.error?(reasons[pair.error]||reasons.review):
    t('Each row agrees with its source. Confirm the records were checked independently. Save the inputs and select the file in Compare offers.',
      'يتطابق كل صفّ مع مصدره. تأكّد من مراجعة السجلّين بشكل مستقل. احفظ المدخلات واختر الملف في أداة «قارن العروض».'));
  show('pair-save',!pair.error);
  show('pair-open',!pair.error);
  show('pair-sample',!!pair.error);
  show('pair-note',!pair.error);
  el('pair-save').disabled=!!pair.error;
}
click('pair-sample',()=>{
  if(!replaceOK())return;
  el('source').value=pairExample;
  el('draft').value=pairExample;
  el('due').value='10';
  el('setup').open=false;
  check(false);
  el('pair-save').focus({preventScroll:true});
  el('pair').scrollIntoView({block:'center',behavior:'instant'});
});
S.pair(el('pair-save'),write=>{
  if(!active)return;
  const fresh=M.reconcile(...values()), ready=pairKit.fromReview(fresh,mode()!=='custom');
  const last=pairKit.fromReview(active,mode()!=='custom');
  if(ready.error||ready.text!==last.text){changed();return;}
  write('SS-Sphere-comparison.tsv',ready.text);
  txt('pair-status',t('Choose Load two quotes in Compare offers. Check the supplier codes and prices before applying the file.',
      'اختر «تحميل عرضين» في صفحة «قارن العروض». راجع رمزي المورّدين والأسعار قبل تطبيق الملف.'));
},(name,text)=>S.download(name,'\ufeff'+text,'text/tab-separated-values;charset=utf-8'));

 const mode=()=>{
   const [a,b,due]=values();
   if(a===pairExample&&a===b&&due==='10')return 'pair';
   return a===exampleSource&&due==='10'?(b===exampleDraft?'demo':b===a?'corrected':'custom'):'custom';
 };
 const warnings={
   unsupported:t('The draft cites a reference absent from the source table. Locate the original or remove the claim.','ورد مرجع في المسودة لا يقابله صف في المصدر. ابحث عن الأصل أو احذف الادّعاء.'),
   omitted:t('The draft omits this quote. Establish why it was left out.','أغفلت المسودة هذا العرض. تحقّق من سبب استبعاده.'),
   noTerm:t('The original has no confirmed delivery term. Ask for a written arrival date.','شرط التسليم غير معلوم في المصدر. اطلب موعدًا مكتوبًا للوصول.'),
   noDeadline:t('Confirm the required arrival day before assessing this commitment.','حدّد آخر يوم مقبول للوصول قبل تقييم هذا الالتزام.'),
   noDay:t('The original does not give an arrival day. Ask for a firm date.','لم يحدّد المصدر يوم الوصول. اطلب موعدًا مؤكّدًا.'),
   tentative:t('Possible arrival is not a commitment. Obtain a firm promise against the deadline.','احتمال الوصول لا يثبت الالتزام. اطلب تعهّدًا واضحًا بالموعد.'),
   shipment:t('This is a dispatch term. Arrival by the required day remains unconfirmed.','يخصّ الشرط الإرسال. يبقى الوصول في المهلة المطلوبة غير مؤكّد.'),
   late:t('The stated arrival commitment falls after the required day. Ask whether the schedule can be revised.','موعد الوصول المذكور يتجاوز المهلة. تحقّق من إمكانية تعديل الجدول.'),
   notInRecord:t('Unsupported value','قيمة بلا سند'),
   notInDraft:t('Omitted value','قيمة محذوفة'),
   changed:t('Changed field','حقل مختلف'),
   math:t('Recheck the arithmetic','راجع الحساب'),
   missing:t('Missing in the source','غير مذكور في المصدر')
 };
 const localErrors={
    columns:t('Use exactly eight cells separated by tabs or |. Use ? for unknown values.','استخدم ثماني خلايا تفصل بينها علامات جدولة أو |. اكتب «؟» للقيم المجهولة.'),
    limit:t('Limit each table to 50 quotes.','لا يتجاوز كل جدول ٥٠ عرضًا.'),
    length:t('Use up to 32,768 characters and remove extra blank lines.','استخدم ٣٢٬٧٦٨ حرفًا كحد أقصى واحذف الأسطر الفارغة الزائدة.'),
    empty:t('Add at least one quote.','أضف عرضًا واحدًا على الأقل.'),
    dayNeedsTerm:t('Use ? for the day when the term is unknown.','اكتب «؟» لليوم عند غياب شرط التسليم.'),
    alias:t('Begin with A–Z. Use 1–20 uppercase letters, numbers, hyphens or underscores.','ابدأ بحرف إنجليزي كبير واستخدم حتى ٢٠ خانة من الحروف الإنجليزية الكبيرة والأرقام والشرطات والشرطات السفلية.'),
    money:t('Enter SAR 0 to 100 billion with up to two decimal places. Use ? if unknown.','أدخل مبلغًا بين صفر و١٠٠ مليار ريال بمنزلتين عشريتين كحد أقصى، أو اكتب «؟».'),
    day:t('Enter a whole day from 1 to 3,650.','أدخل يومًا صحيحًا من ١ إلى ٣٬٦٥٠.'),
    qty:t('Enter 1 to 1,000,000 whole units. Use ? if unknown.','أدخل عددًا صحيحًا من ١ إلى مليون. للقيمة المجهولة اكتب «؟».'),
    term:t('Use ARRIVE_BY, SHIP_BY, MAY_SHIP, MAY_ARRIVE or ?.','استخدم ARRIVE_BY أو SHIP_BY أو MAY_SHIP أو MAY_ARRIVE أو «؟».')
 };
 function errorText(e){
   if(e.code==='duplicate')return t('Reference '+e.ref+' repeats line '+n(e.first)+'. Give each source line a unique code.','يتكرّر المرجع '+e.ref+' من السطر '+n(e.first)+'. خصّص رمزًا فريدًا لكل مرجع.');
   if(e.code!=='invalid')return localErrors[e.code];
   const i=e.index;
   if(i===undefined)return el('due-note').textContent;
   const detail=i<2?localErrors.alias:i===2?localErrors.qty:i<6?localErrors.money:i===6?localErrors.term:localErrors.day+t(' Use ? if unknown.',' اكتب «؟» إذا كان غير معلوم.');
   return field[i]+' — '+detail;
 }
 function jump(target){
   target.focus({preventScroll:true});target.scrollIntoView({block:'start'});
 }
 function focusRow(side,line){
   el('setup').open=true;
   const control=el(side);jump(control);
   if(line){
     const rows=control.value.split('\n'),start=rows.slice(0,line-1).reduce((sum,row)=>sum+row.length+1,0);
     control.setSelectionRange(start,start+rows[line-1].length);
   }
 }
 function resetErrors(){
   for(const k of ['source','draft','due'])el(k).removeAttribute('aria-invalid');
   show('error',false);el('error').replaceChildren();
 }
 function errors(problems,focus){
   el('setup').open=true;
   for(const problem of problems)el(problem.side).setAttribute('aria-invalid','true');
   const group=el('error');show('error',true);
   group.append(make('p',t('Correct these entries, then check the rows again.','صحّح المدخلات التالية، ثم أعد فحص الصفوف.')));
   for(const e of problems.slice(0,8)){
     const before=name[e.side]+(e.line?t(' line ','، السطر ')+n(e.line):'');
     group.append(button(before+' — '+errorText(e),()=>focusRow(e.side,e.line)));
   }
   if(problems.length>8)group.append(make('p',t('Showing the first eight errors.','نعرض أول ثمانية أخطاء.')));
   if(focus){
     group.focus({preventScroll:true});
     // Keep the retry controls visible above the error when there is room.
     const controls=el('check').parentElement;
     const inset=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0;
     const room=innerHeight-inset-controls.offsetHeight;
     (room>220?controls:group).scrollIntoView({block:'start',behavior:'instant'});
   }
 }
 const warn=(item)=>{
   if(item.code==='missing')return warnings.missing+' — '+field[item.index]+'.';
   return warnings[item.code];
 };
 function badge(v,label,attention){
   const div=make('div');
   if(attention)div.dataset.open='';
   div.append(make('strong',n(v)),make('span',label));
   return div;
 }
 function diff(item){
   const row=make('div',null,'vr-issue');
   const cell=(label,value)=>{
     const box=make('div');box.append(make('small',label),make('bdi',value));row.append(box);
   };
   const i=item.index,math=item.code==='math';
   cell(warnings[item.code],math?name[item.side]+' · '+field[i]:field[i]);
   cell(math?t('Calculated','المحسوب'):name.source,display(item.expected,i));
   cell(math?t('Stated','المذكور'):name.draft,display(item.actual,i));
   return row;
 }
 function makeRecord(record){
   const {a,b,ref,issues,notes}=record;
   const article=make('article',null,'vr-entry');
   article.dataset.ref=ref;
   const top=make('div',null,'vr-row'),h=make('h3');
   h.append(make('bdi',ref,'vr-code'));
   const tag=make('strong',issues.length?t('Review differences','راجع الاختلافات'):notes.length?t('Fields agree · follow up','الحقول متطابقة · يلزم الاستيضاح'):t('Fields agree','الحقول متطابقة'),'vr-tag');
   if(issues.length||notes.length)tag.dataset.open='';
   top.append(h,tag);article.append(top);
   for(const issue of issues){
     if(['unsupported','omitted'].includes(issue.code))article.append(make('p',warn(issue),'vr-message'));
     else article.append(diff(issue));
   }
   for(const note of notes){
     let text=warn(note);
     if(note.index===6){
       const [term,day]=a.values.slice(6);
       text=display(term,6)+(day==='?'?'':t(' · day ',' · اليوم ')+n(day))+' — '+text;
     }
     article.append(make('p',text,'vr-message'));
   }
   const detail=make('details'),dl=make('dl');
   detail.append(make('summary',t('Compare all fields','قارن جميع الحقول')));
   for(let i=1;i<M.keys.length;i++){
     const block=make('div',null,'vr-fact'),dd=make('dd');
     for(const [key,item]of [['source',a],['draft',b]]){
       const column=make('div');
       column.append(make('span',name[key]),make('bdi',display(item?.values[i],i)));dd.append(column);
     }
     block.append(make('dt',field[i]),dd);dl.append(block);
   }
   detail.append(dl);article.append(detail);
   const edits=make('div',null,'vr-row vr-edit');
   for(const [key,data]of [['source',a],['draft',b]]){
     const label=data?(key==='source'?t('Edit source row','عدّل صف المصدر'):t('Edit draft row','عدّل صف المسودة')):
        (key==='source'?t('Add a source row','أضف صفًا للمصدر'):t('Add a draft row','أضف صفًا للمسودة'));
     const b=button(label,()=>edit(key,data,ref));
     b.setAttribute('aria-label',label+' '+ref);
     edits.append(b);
   }
   article.append(edits);return article;
 }
 let active=null;
 function hide(){
   el('pair-save').disabled=true;
   active=null;show('report',false);show('metrics',false);
   el('findings').replaceChildren();el('metrics').replaceChildren();txt('rules','');
   for(const k of ['export','print'])el(k).disabled=true;
   resetErrors();
 }
 function state(){
   const value=mode();
   show('demo',value!=='demo');show('repair',value==='demo');
   txt('mode',value==='demo'?t('Worked example · 300 kits','مثال تطبيقي · ٣٠٠ طقم'):
     value==='pair'?t('Fictional comparison · 240 kits','مقارنة افتراضية · ٢٤٠ طقمًا'):
     value==='corrected'?t('Corrected example · 300 kits','مثال مصحّح · ٣٠٠ طقم'):t('Your comparison','مقارنتك'));
 }
 function changed(){
   hide();state();
   txt('title',t('Ready for another check','جاهز لفحص جديد'));
   txt('description',t('Compare the draft against an independent reading of each quote.','قارن المسودة بقراءتك المستقلة لكل عرض.'));
   txt('status',t('Entries changed. Check the rows to refresh the review.','تغيّرت المدخلات. افحص الصفوف لتحديث المراجعة.'));
 }
 function check(focus=true){
   hide();state();txt('status','');
   const report=M.reconcile(...values());
   if(report.errors.length){
     txt('title',t('Check the inputs','راجع المدخلات'));
     txt('description',t('Fix the highlighted fields before comparing quotes.','صحّح الحقول المحددة قبل مقارنة الصفوف.'));
     errors(report.errors,focus);return;
   }
   active=report;
   preparePair(report);
   const {notes,issues,changes,paired,records,arithmetic,due,unresolved}=report;
   const unmatched=records.length-paired;
   const title=issues.length?t('Check these differences','راجع هذه الاختلافات'):notes.length?t('Fields agree. Questions remain.','الحقول متطابقة وتبقى أسئلة مفتوحة'):t('All checked fields agree','تطابقت جميع الحقول المفحوصة');
   txt('title',title);
   const description=mode()==='demo'?t('A’s freight appears twice in the draft total. B’s possible dispatch became a firm arrival.','حُسب شحن أ مرتين في إجمالي المسودة. وتحوّل احتمال الإرسال من ب إلى تعهّد بالوصول.'):
     mode()==='corrected'?t('The totals now agree. B still has not promised arrival by day 10.','تطابق الإجماليان الآن. لم يتعهّد ب بعد بالوصول بحلول اليوم العاشر.'):
     issues.length?t('Check each difference and both sets of totals. Either table could contain the error.','راجع كل اختلاف وإجماليات الجدولين. قد يكون الخطأ في أيّ منهما.'):
     notes.length?t('Matching text can still leave evidence missing. Ask for clarification.','قد تتطابق المدخلات مع بقاء نقص في الأدلة. اطلب إيضاحًا.'):
     t('Confirm the original terms, unit basis and eligibility independently.','راجع الشروط الأصلية وأساس الوحدات والأهلية بشكل مستقل.');
   txt('description',description);
   el('metrics').replaceChildren(
    badge(changes,t(changes===1?'changed field':'changed fields',changes===1?'حقل مختلف':'حقول مختلفة'),changes),
    badge(unmatched,t(unmatched===1?'unpaired reference':'unpaired references',unmatched===1?'مرجع دون مقابل':'مراجع دون مقابل'),unmatched),
    badge(arithmetic,t(arithmetic===1?'incorrect total':'incorrect totals',arithmetic===1?'خطأ حسابي':'أخطاء حسابية'),arithmetic),
    badge(unresolved,t(unresolved===1?'arrival to clarify':'arrivals to clarify',unresolved===1?'موعد وصول غير مؤكّد':'مواعيد وصول تتطلب توضيحًا'),unresolved));
   const tally=(value,what)=>n(value)+' '+what+(value===1?'':'s');
   txt('rules',t((due===null?'Deadline unknown':'Due by day '+n(due))+' · '+tally(paired,'matched reference')+' · '+tally(report.sourceCount,'source row')+' · '+tally(report.draftCount,'draft row')+'.',
                (due===null?'المهلة غير محدّدة':'الموعد المطلوب بحلول اليوم '+n(due))+' · المراجع المتطابقة '+n(paired)+' · صفوف المصدر '+n(report.sourceCount)+' · صفوف المسودة '+n(report.draftCount)));
   el('findings').replaceChildren(...records.map(makeRecord));
   show('metrics',true);show('report',true);
   for(const k of ['export','print'])el(k).disabled=false;
   if(focus)jump(el('title'));
 }
 function replaceOK(){
   return mode()!=='custom'||values().every(s=>!s.trim())||confirm(t('Replace both tables and the deadline?','هل تريد استبدال الجدولين ومهلة الوصول؟'));
 }
 function example(corrected=false){
   if(!replaceOK())return;
   el('source').value=exampleSource;
   el('draft').value=corrected?exampleSource:exampleDraft;
   el('due').value='10';
   el('setup').open=false;
   check();
 }
 function blank(){
   if(!replaceOK())return;
   for(const k of ['source','draft','due'])el(k).value='';
   changed();el('setup').open=true;txt('status','');jump(el('due'));
 }
 function reportFile(write){
   if(!active)return;
   const rows=[[t('Reference','المرجع'),t('Field','الحقل'),name.source,name.draft,t('Review','المراجعة'),t('Recalculated source total','إجمالي المصدر المحسوب'),t('Recalculated draft total','إجمالي المسودة المحسوب'),t('Required day','اليوم المطلوب'),t('Basis','الأساس')]];
   const origin=mode()==='custom'?t('User entries','مدخلات المستخدم'):t('Training example','مثال تدريبي');
   for(const record of active.records){
     const {ref,a,b,issues,notes}=record;
     for(let i=0;i<M.keys.length;i++){
       const matches=issues.filter(e=>e.index===i);
       const remarks=matches.map(e=>e.code==='math'?name[e.side]+' · '+warnings.math:warn(e)).concat(notes.filter(e=>e.index===i).map(warn));
       const recheck=side=>{const error=matches.find(e=>e.code==='math'&&e.side===side);return error?raw(error.expected,i):'';};
       rows.push([ref,field[i],raw(a?.values[i],i),raw(b?.values[i],i),remarks.join(' / '),
          recheck('source'),recheck('draft'),String(active.due??'?'),origin]);
     }
   }
   rows.push(['','','','',root.querySelector('.vr-limit').textContent,'','','',origin]);
   write('SS-Sphere-quote-review-'+t('EN','AR')+'.csv',rows);
   txt('status',t('The file includes all rows. Keep the file private.','يتضمّن الملف جميع الصفوف. احتفظ به في مكان آمن.'));
 }
 const termInfo=()=>txt('term-info',code[el('cell6').value]);
 el('cell6').addEventListener('change',termInfo);
 let entry=null;
 function edit(side,data=null,ref=''){
   entry={side,line:data?.line};
   txt('dialog-title',(data?t('Edit row','عدّل الصف'):t('Add a row','أضف صفًا'))+' · '+name[side]);
   for(let i=0;i<M.keys.length;i++){
     const control=el('cell'+i);
     control.value=data?raw(data.values[i],i):i===0?ref:i===6?'?':'';
     control.removeAttribute('aria-invalid');
   }
   show('delete',!!data);
   termInfo();panel.open();
 }
 function done(remove){
   if(!entry)return;
   const {side,line}=entry;
   const lines=el(side).value.split('\n');
   const issue=e=>panel.error(el('cell'+(e.index??0)),errorText(e));
   if(remove){
     if(!line||!confirm(t('Remove this row from the table?','هل تريد حذف هذا الصف من الجدول؟')))return;
     lines.splice(line-1,1);
   }else{
     const parts=M.keys.map((_,i)=>{
       const input=el('cell'+i);
       input.removeAttribute('aria-invalid');return input.value;
     });
     const result=M.parseRow(parts);
     if(result.code)return issue(result);
     const value=M.format(result.values);
     if(line)lines[line-1]=value;
     else{
       while(lines.length&&!lines[lines.length-1].trim())lines.pop();
       lines.push(value);
     }
     const table=M.parse(lines.join('\n'));
     if(table.errors.some(e=>e.code==='limit'||e.code==='length'))return issue(table.errors.find(e=>e.code==='limit'||e.code==='length'));
     const duplicate=table.errors.find(e=>e.code==='duplicate'&&e.ref===result.values[0]);
     if(duplicate)return issue(duplicate);
   }
   el(side).value=lines.join('\n');
   el('dialog').close();changed();
   if(values().every(v=>v.trim()))check();
   else{
     const key=['due','source','draft'].find(k=>!el(k).value.trim());
     el('setup').open=true;
     jump(key==='due'?el('due'):el('add-'+key));
   }
 }
 click('check',()=>check());
 S.pair(el('export'),reportFile);
 click('print',()=>{if(active)window.print();});
 click('new',blank);click('demo',()=>example());click('repair',()=>example(true));click('reset',()=>example());
 click('header',()=>S.copy(M.keys.join('\t'),el('header')));
 click('copy',()=>S.copy(el('copytext').textContent,el('copy')));
 click('cancel',()=>el('dialog').close());click('exit',()=>el('dialog').close());
 click('commit',()=>done(false));click('delete',()=>done(true));
 el('dialog').addEventListener('close',()=>{
   if(el('dialog').open)return;
   entry=null;
   for(let j=0;j<M.keys.length;j++)el('cell'+j).value=j===6?'?':'';
 });
 for(const k of ['source','draft']){
   click('add-'+k,()=>edit(k));
   click('prune-'+k,()=>{
     if(el(k).value&&confirm(t('Clear this table?','هل تريد مسح هذا الجدول؟'))){
       el(k).value='';changed();el(k).focus();
     }
   });
 }
 for(const k of ['due','source','draft'])el(k).addEventListener('input',changed);
 S.activate(root);
 if(lifetime.paired&&!values().every(v=>v.trim()))changed();
 else check(false);
 show('fallback',false);
});

})();

}
