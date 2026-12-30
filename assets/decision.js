/* SS Sphere. Self-contained, browser-only offer evaluation. No storage, external calls or uploads. */
(() => {
  'use strict';
  const host=document.getElementById('decision');
  if(!host || host.dataset.ssReady) return;
  host.dataset.ssReady='true';
  const $=id=>host.querySelector('#ssd-'+id);
  const all=sel=>Array.from(host.querySelectorAll(sel));
  let ar=/^ar/i.test(document.documentElement.lang), dirty=false, activeExample='';
  const T=(en,arabic)=>ar?arabic:en;
  const esc=s=>String(s).replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
  const sides=['A','B'];
  const offer=i=>i==='A'?T('Offer A','العرض أ'):T('Offer B','العرض ب');
  const locale=()=>ar?'ar-SA-u-nu-arab':'en-US';
  const format=(n,d=2)=>(n===0?0:n).toLocaleString(locale(),{maximumFractionDigits:d});
  const count=n=>format(n,0);
  const arabicDigits=s=>ar?String(s).replace(/\d/g,c=>'٠١٢٣٤٥٦٧٨٩'[+c]).replace(/\./g,'٫'):String(s);
  const normal=s=>String(s).trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/٫/g,'.').replace(/٬/g,',');
  // Whole numbers and cents are parsed separately. Reject malformed grouping and exponent notation.
  function read(s,kind){
    const v=normal(s);
    if(!/^(?:\d+|[1-9]\d{0,2}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(v)) return null;
    const [integer,fraction='']=v.replace(/,/g,'').split('.');
    if(kind==='years'||kind==='units'||kind==='ships'){
      const max={years:50,units:10000000,ships:100000}[kind], n=Number(integer);
      return !fraction && n>=1 && n<=max?n:null;
    }
    const c=Number(integer)*100+Number((fraction+'00').slice(0,2));
    return Number.isSafeInteger(c)&&c<=(kind==='pct'?10000:10000000000000)?c:null;
  }
  const fields=()=>[
    ['price',T('Unit price','سعر الوحدة')],
    ['op',T('Annual operation','التشغيل السنوي')],
    ['freight',T('Delivery per shipment','توصيل الشحنة الواحدة')],
    ['install',T('Implementation','التنفيذ')],
    ['switch',T('Switching','تغيير المورّد')],
    ['maint',T('Annual maintenance','الصيانة السنوية')],
    ['exit',T('Exit cost','تكلفة التخارج')],
    ['residual',T('Residual value','القيمة المتبقية')]
  ];
  const weightedFields=()=>[
    ['costW',T('Cost weight %','وزن التكلفة ٪'),60],
    ['qualityW',T('Quality weight %','وزن الجودة ٪'),25],
    ['riskW',T('Resilience weight %','وزن المرونة ٪'),15]
  ];
  const grades=()=>[['quality',T('Quality / 100','الجودة من ١٠٠')],['risk',T('Resilience / 100','المرونة من ١٠٠')]];
  const approval=()=>[['',T('Unverified','لم يُتحقق بعد')],['yes',T('Meets all','مستوفٍ')],['no',T('Does not meet','غير مستوفٍ')]];
  const currencies=['SAR','USD','EUR','GBP','AED','QAR','EGP','CNY','INR','AUD','CAD'];
  const unitName=k=>k==='SAR'?T(k,'ر.س'):k;
  const raw=()=>Object.fromEntries(all('[data-field]').map(el=>[el.dataset.field,el.type==='checkbox'?el.checked:el.value]));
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
  // A local file or pasted rows -> a preview -> an explicit replacement.
  // Incoming data cannot provide weights, eligibility, approval or free text.
  const pairKit=createQuotePair(QuoteCheck);
  let importedPair=null,pairDraft='';
  function pairBadge(){
    return importedPair?
      '<p id="ssd-pair-intro">'+T('Started from two quote rows. Check the source terms and eligibility before using the totals.','بدأت المقارنة من صفّي عرضين. راجع الشروط الأصلية والأهلية قبل الاعتماد على الإجماليات.')+'</p>':'';
  }
  function pairIntro(){
    const verify=ar?'/ss-sphere/ar/verify/':'/ss-sphere/verify/';
    return '<div class="ss-pair-file">'+
      (importedPair?'<div class="ss-pair-original"><strong>'+T('Original quote values','القيم الأصلية للعرضين')+'</strong>'+pairContents(importedPair)+'</div>':'')+
      '<p>'+T('Use comparison inputs from the quote checker. Review the two offers here before applying them.',
        'استخدم مدخلات المقارنة من أداة مراجعة العروض. راجع العرضين هنا قبل تطبيقهما.')+'</p>'+
      '<div class="ss-tools"><button type="button" class="ss-action" id="ssd-pick-pair">'+T('Choose TSV file','اختر ملف TSV')+'</button>'+
      '<input type="file" accept=".tsv,text/tab-separated-values" id="ssd-pair-file" hidden aria-label="'+T('Comparison inputs','مدخلات المقارنة')+'">'+
      '<a href="'+verify+'">'+T('Check the source rows','راجع صفوف المصدر')+'</a></div>'+
      '<label for="ssd-pair-paste">'+T('Or paste all three rows from Excel, including the headings','أو الصق الصفوف الثلاثة من Excel بما فيها العناوين')+'</label>'+
      '<textarea id="ssd-pair-paste" dir="ltr" spellcheck="false" rows="3" autocomplete="off" autocapitalize="off" aria-describedby="ssd-pair-status"></textarea>'+
      '<button type="button" class="ss-action" id="ssd-read-pair">'+T('Preview pasted rows','عاين الصفوف الملصقة')+'</button>'+
      '<p class="ss-pair-notice" id="ssd-pair-status" role="status" aria-atomic="true"></p>'+
      '<div id="ssd-pair-preview" hidden><div id="ssd-pair-rows"></div>'+
      '<p>'+T('One shipment in SAR. Other costs start at zero. Check scope, taxes, terms, eligibility and any extra charges.',
        'شحنة واحدة بالريال. تبدأ التكاليف الأخرى من صفر. تحقّق من النطاق والأساس الضريبي والشروط والأهلية وأي رسوم إضافية.')+'</p>'+
      '<div class="ss-tools"><button id="ssd-apply-pair" type="button" class="ss-action">'+T('Apply both offers','طبّق العرضين')+'</button>'+
      '<button id="ssd-cancel-pair" type="button" class="ss-action ss-muted">'+T('Cancel','إلغاء')+'</button></div></div></div>';
  }
  function pairContents(pair){
    const origin=pair.basis==='EXAMPLE'?T('Fictional example','مثال افتراضي'):T('Entered figures','أرقام مدخلة');
    const amount=value=>'<bdi dir="ltr">'+esc((Number(value)/100).toLocaleString(locale(),{
      minimumFractionDigits:2,maximumFractionDigits:2}))+'</bdi>';
    const item=(label,value)=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>';
    const title='<p>'+origin+' · '+count(Number(pair.rows[0][2]))+T(' units · SAR',' وحدة · ريال')+
      T(' · Required by day ',' · الوصول مطلوب بحلول اليوم ')+count(Number(pair.due))+'</p>';
    return title+'<div class="ss-file-grid">'+pair.rows.map((row,i)=>{
      const [ref,alias,,price,freight,total,,day]=row;
      return '<div class="ss-file-offer"><strong>'+offer(sides[i])+' · <bdi dir="ltr">'+esc(alias)+' / '+esc(ref)+'</bdi></strong><dl>'+
        item(T('Unit price','سعر الوحدة'),amount(price))+item(T('Freight','الشحن'),amount(freight))+
        item(T('Total','الإجمالي'),amount(total))+item(T('Arrival by day','الوصول بحلول اليوم'),count(Number(day)))+
        '</dl></div>';
    }).join('')+'</div>';
  }
  function initPair(replace){
    const file=$('pair-file'),choose=$('pick-pair'),status=$('pair-status');
    const panel=$('pair-preview'),rows=$('pair-rows');
    const paste=$('pair-paste');
    paste.value=pairDraft;
    let revision=0, pending=null, busy=false;
    const errors={
      format:T('Use the comparison headings and two complete rows, up to 2 KB. A review CSV has different columns.',
        'أدخل عناوين المقارنة وصفّين كاملين بحجم لا يتجاوز ٢ كيلوبايت. تختلف أعمدة ملف المراجعة CSV.'),
      due:T('Check the required arrival day.','راجع موعد الوصول المطلوب.'),
      distinct:T('Use separate references and different suppliers.','استخدم مرجعين مختلفين لمورّدين مختلفين.'),
      numbers:T('Complete the quantity, prices, freight and totals.','أكمل الكمية والأسعار والشحن والإجماليات.'),
      math:T('The total must equal unit price times quantity plus one freight charge. Check the original quote.',
         'يجب أن يساوي الإجمالي سعر الوحدة مضروبًا في الكمية مضافًا إليه الشحن مرة واحدة. راجع العرض الأصلي.'),
      arrival:T('Check for firm arrival by the required day in both rows.','تحقّق من الالتزام بالوصول ضمن المهلة في كلا الصفّين.'),
      quantity:T('Both quantities must match.','يجب أن تتطابق الكميتان.')
    };
    function clear(message=''){
      revision++;pending=null;busy=false;paste.removeAttribute('aria-invalid');
      file.value='';panel.hidden=true;rows.replaceChildren();status.textContent=message;
      status.removeAttribute('data-issue');
    }
    const invalidate=()=>{
      if(pending||busy)clear(T('Your comparison changed. Preview both rows again.',
                                'تغيّرت المقارنة. عاين الصفّين مرة أخرى.'));
    };
    for(const input of all('[data-field]')){
      input.addEventListener('input',invalidate);
      input.addEventListener('change',invalidate);
    }
    function problem(key){
      clear(errors[key]||errors.format);
      status.dataset.issue='true';
    }
    const preview=(text,before,pasted=false)=>{
      const pair=pairKit.read(text);
      if(pair.error){
        problem(pair.error);
        if(pasted){paste.setAttribute('aria-invalid','true');paste.focus();}
        return;
      }
      busy=false;
      if(!pasted)paste.value=pairDraft='';
      pending={pair,before,pasted,snapshot:paste.value};
      rows.innerHTML=pairContents(pair);panel.hidden=false;
      status.textContent=T('Review both rows. Your current figures have not changed.',
                           'راجع الصفّين. تبقى أرقامك الحالية كما هي حتى تطبّق العرضين.');
    };
    paste.oninput=()=>{pairDraft=paste.value;clear();};
    $('read-pair').onclick=()=>{
      clear();
      if(new TextEncoder().encode(paste.value).length>pairKit.limit){
        problem('format');paste.setAttribute('aria-invalid','true');paste.focus();return;
      }
      preview(paste.value,JSON.stringify(raw()),true);
    };
    choose.onclick=()=>{clear();file.click();};
    file.onchange=async()=>{
      const f=file.files?.[0];clear();
      if(!f)return;
      if(!f.size||f.size>pairKit.limit)return problem('format');
      const epoch=revision,before=JSON.stringify(raw());
      busy=true;
      status.textContent=T('Reading the file locally…','تجري قراءة الملف محليًا…');
      try{
        const data=await f.arrayBuffer();
        if(!file.isConnected||epoch!==revision)return;
        if(before!==JSON.stringify(raw()))return invalidate();
        preview(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(data),before);
      }catch{
        if(file.isConnected&&epoch===revision)problem('format');
      }
    };
    $('cancel-pair').onclick=()=>{const editing=pending?.pasted;clear();(editing?paste:choose).focus();};
    $('apply-pair').onclick=()=>{
      if(!pending)return;
      if(pending.before!==JSON.stringify(raw())||pending.snapshot!==paste.value)return invalidate();
      const pair=pending.pair;
      replace(()=>{
        const d={private:true,same:false,Apass:'',Bpass:'',Acurrency:'SAR',Bcurrency:'SAR',
                 units:arabicDigits(pair.rows[0][2]),ships:arabicDigits(1),years:arabicDigits(1)};
        for(const [i,side] of sides.entries()){
          const [,alias,,price,freight]=pair.rows[i];
          d[side+'name']=alias;
          d[side+'price']=arabicDigits(QuoteCheck.moneyText(price));
          d[side+'freight']=arabicDigits(QuoteCheck.moneyText(freight));
        }
        importedPair=pair;pairDraft='';
        dirty=true;
        activeExample=pair.basis==='EXAMPLE'?'pair':'';
        render(d,['ssd-judgment']);
      });
    };
  }

  // Keep decisions attached to the quoted terms on this page only. The
// built-in, visibly illustrative exercises support what-if calculations.
let priorTerms=null, pendingTerms=false, scoresNeedReview=false, reviewReason='';
function startReview(){
  priorTerms=null;
  pendingTerms=false;
  scoresNeedReview=false;
  reviewReason='';
}
function reconcileChecks(d,model,settledLabel){
  if(activeExample)return false;
  const valid=!model.errors.length;
  const prior=priorTerms;
  const active=d.same || d.Apass || d.Bpass;
  const terms={};
  let changed=false;
  if(!valid && !prior && active)pendingTerms=true;
  for(const i of sides){
    const old=prior?.[i];
    const label=d[i+'name'].normalize('NFKC').trim().replace(/\s+/g,' ');
    const price=read(d[i+'price'],'money');
    const key=valid?JSON.stringify([
      d[i+'currency'],read(d.units,'units'),read(d.ships,'ships'),read(d.years,'years'),
      ...fields().map(([k])=>read(d[i+k],'money'))
    ]):null;
    // Reject stale checks on replacement. Allow a correction of an invalid
    // character back to the same amount. An explicitly erased price starts over.
    const renamed=old?.name && old.name!==label && (valid || !label);
    const edited=old && ((valid && old.key!==key) || (!d[i+'price'].trim() && old.price!==null));
    if(renamed || edited || (valid && pendingTerms)){
      if(d.same || d[i+'pass']){
        $('same').checked=false;
        $(i+'pass').value='';
        if(reviewReason!=='identity')reviewReason='terms';
        changed=true;
      }
      // A technical rating can be reused after review. Eligibility alone
      // does not establish the quality or resilience of a replacement.
      if(grades().some(([k])=>d[i+k].trim())){
        scoresNeedReview=true;
        $('scoresChecked').checked=false;
        if(reviewReason!=='identity')reviewReason='terms';
        changed=true;
      }
      if(renamed && !d.private){
        $('private').checked=true;
        reviewReason='identity';
        changed=true;
      }
    }
    // An optional first label can be typed onto an anonymous offer. Record
    // it when the user leaves that field so each keystroke is not a new name.
    if(valid){
      const typing=!settledLabel && document.activeElement===$(i+'name');
      terms[i]={key,price,name:typing?'':label};
    }else if(old){
      if(!d[i+'price'].trim()){
        if(old.price===null && (d.same || d[i+'pass']))pendingTerms=true;
        old.price=null;
      }
      if(!label)old.name='';
    }
  }
  if(valid){
    priorTerms=terms;
    pendingTerms=false;
  }
  $('confirmScores').hidden=!scoresNeedReview;
  if(!changed && valid && d.same && d.Apass && d.Bpass &&
      (!d.weighted || !scoresNeedReview || d.scoresChecked))reviewReason='';
  else if(!changed && reviewReason==='identity' && !d.private)reviewReason='terms';
  const notice=reviewReason?(
    T('Offers changed. Recheck scope, eligibility and any scores.',
      'تغيّرت العروض. راجع النطاق والأهلية وأي درجات تقييم.')+
    (reviewReason==='identity'?T(' Supplier names are hidden again.',
      ' أُخفيت أسماء المورّدين من المذكرة مجددًا.'):'')
  ):'';
  if($('mode').textContent!==notice)$('mode').textContent=notice;
  return changed;
}

  function render(data={},open=[],translating=false){
    if(!translating)startReview();
    host.dir=ar?'rtl':'ltr';host.lang=ar?'ar':'en';
    const base=(key,label,inner)=>'<label class="ss-field" for="ssd-'+key+'"><span>'+label+'</span>'+inner+'</label>';
    function input(key,label,val=0,kind='decimal'){
      const txt=kind==='text',v=data[key]??(txt?val:arabicDigits(val));
      return base(key,label,'<input type="text" data-field="'+key+'" id="ssd-'+key+'" dir="'+(txt?'auto':'ltr')+'" inputmode="'+kind+'" maxlength="'+(txt?36:22)+'" value="'+esc(v)+'" autocomplete="off" spellcheck="false" '+(txt?'placeholder="'+label+'"':'')+'>');
    }
    function list(key,label,values){
      return base(key,label,'<select autocomplete="off" id="ssd-'+key+'" data-field="'+key+'">'+values.map(([k,l])=>'<option value="'+k+'"'+(data[key]===k?' selected':'')+'>'+l+'</option>').join('')+'</select>');
    }
    const flag=(key,label)=>'<label class="ss-check"><input autocomplete="off" id="ssd-'+key+'" data-field="'+key+'" type="checkbox"'+(data[key]?' checked':'')+'><span>'+label+'</span></label>';
    const cols=(rows,legend=true)=>'<div class="ss-cols">'+sides.map(i=>'<fieldset>'+(legend?'<legend>'+offer(i)+'<bdi class="ss-supplier-id" dir="auto" data-label="'+i+'"></bdi></legend>':'')+rows(i)+'</fieldset>').join('')+'</div>';
    const act=(id,label,kind='')=>'<button type="button" class="ss-action '+kind+'" id="ssd-'+id+'">'+label+'</button>';
    const summary=(id,title,inner)=>'<details id="ssd-'+id+'" '+(open.includes('ssd-'+id)?'open':'')+'><summary>'+title+'</summary>'+inner+'</details>';
    const label=T('Total cost of ownership','التكلفة الإجمالية للملكية');
    const contact=(ar?host.dataset.contactAr:host.dataset.contactEn)||T('/ss-sphere/contact/?topic=advisory','/ss-sphere/ar/contact/?topic=advisory');
    host.innerHTML='<div class="ss-box"><div class="ss-desk">'+
      '<div class="ss-head"><div><p class="ss-kicker">'+T('Offer comparison','مقارنة العروض')+'</p><h2>'+label+'</h2></div><button type="button" class="ss-action" id="ssd-lang" lang="'+(ar?'en':'ar')+'">'+T('العربية','English')+'</button></div>'+
      '<p>'+T('Your figures stay in this tab. Enter zero for included delivery. Check eligibility before downloading.','تبقى بياناتك في هذه الصفحة. أدخل صفرًا إذا شمل السعر التوصيل، وتحقّق من الأهلية قبل التنزيل.')+'</p>'+
      '<div class="ss-tools">'+act('demo',T('Try 200 units','جرّب ٢٠٠ وحدة'))+act('scenario',T('Try three years','جرّب ثلاث سنوات'))+act('clear',activeExample?T('Use my own figures','أدخل بياناتي'):T('Reset','مسح البيانات'),'ss-muted')+act('results',T('See results','عرض النتيجة'),'ss-jump')+'</div>'+
      '<div role="status" id="ssd-mode">'+(activeExample?T('Illustrative example. Edit the assumptions to see what changes.','مثال توضيحي. عدّل الافتراضات لترى أثرها.'):'')+'</div>'+
      pairBadge()+'<div class="ss-layout"><div class="ss-inputs">'+
      summary('pair',importedPair?T('Original quotes and import','العرضان الأصليان والاستيراد'):T('Load two quotes','تحميل عرضين'),pairIntro())+
      '<div class="ss-period ss-pair">'+input('units',T('Quantity','الكمية'),1,'numeric')+input('ships',T('Shipments','عدد الشحنات'),1,'numeric')+'</div>'+
      cols(i=>list(i+'currency',T('Currency','العملة'),currencies.map(k=>[k,k]))+
        fields().filter(([k])=>k==='price'||k==='freight').map(([k,l])=>input(i+k,l,k==='price'?'':0)).join(''))+
      summary('more',T('Recurring and other costs','التكاليف المتكررة والأخرى'),
        '<p>'+T('Enter annual operation and maintenance for the full order. The other costs apply once. Use zero for anything already included.','أدخل تكلفة التشغيل والصيانة السنوية لكامل الطلب. تُحسب البنود الأخرى مرة واحدة. أدخل صفرًا للتكاليف المشمولة في السعر.')+'</p>'+
        input('years',T('Years','عدد السنوات'),1,'numeric')+
        cols(i=>fields().filter(([k])=>k!=='price'&&k!=='freight').map(([k,l])=>input(i+k,l)).join('')))+
      summary('judgment',T('Eligibility and scoring','الأهلية والتقييم'),
        flag('same',T('I checked that scope, units and tax basis match.','تحققت من تطابق النطاق ووحدات القياس وأساس احتساب الضريبة.'))+
        cols(i=>list(i+'pass',T('Mandatory criteria','الشروط الإلزامية'),approval()))+
        flag('weighted',T('Include weighted scores','إضافة الدرجات المرجحة'))+
        '<div id="ssd-rubric"><p>'+T('Use agreed weights totaling 100%. Cost score = 100 × lower TCO ÷ offer TCO. Rate quality and resilience from 0 to 100 using documented evidence. Higher resilience means lower supply risk. Replace sample weights with approved criteria.','استخدم أوزانًا معتمدة مجموعها ١٠٠٪. درجة التكلفة = ١٠٠ × أقل تكلفة إجمالية ÷ تكلفة العرض. قيّم الجودة والمرونة من صفر إلى ١٠٠ وفق الأدلة. تعني المرونة الأعلى مخاطر توريد أقل. استبدل أوزان المثال بالمعايير المعتمدة.')+'</p>'+
        '<div class="ss-period">'+weightedFields().map(([k,l,v])=>input(k,l,v)).join('')+'</div>'+
        cols(i=>grades().map(([k,l])=>input(i+k,l,'')).join(''))
        +'<div id="ssd-confirmScores" hidden>'+flag('scoresChecked',T(
          'I checked the scores against the revised offers.',
          'راجعت الدرجات على ضوء العروض المعدّلة.'))+'</div>'+'</div>')+
      summary('names',T('Optional supplier labels','أسماء المورّدين الاختيارية'),
        '<p>'+T('Leave blank to use anonymous labels. Use the checkbox below to remove entered names from the memo.','اترك الحقل فارغًا لإخفاء الأسماء. اختر إخفاء الأسماء أدناه لحذفها من المذكرة.')+'</p>'+cols(i=>input(i+'name',T('Supplier ','المورّد ')+(i==='A'?T('A','أ'):T('B','ب')),'','text'))+flag('private',T('Hide names in the printed and downloaded memo.','أخفِ الأسماء عند طباعة المذكرة وتنزيلها.')))+
      summary('formula',T('Formula and assumptions','المعادلة والافتراضات'),
        '<p>'+T('Total cost = unit price × units + delivery × shipments + implementation + switching + years × (operation + maintenance) + exit − residual value.','التكلفة الإجمالية = سعر الوحدة × الكمية + تكلفة التوصيل × عدد الشحنات + التنفيذ + تغيير المورّد + عدد السنوات × (التشغيل + الصيانة) + تكلفة التخارج − القيمة المتبقية.')+'</p>'+
        '<p>'+T('Use net prices after commercial discounts, including only nonrecoverable tax. No present-value discount, escalation or currency conversion. Acquisition occurs once, annual costs at year end and residual value at exit. Do not count bundled costs twice.','استخدم صافي الأسعار بعد الخصومات التجارية مع الضريبة غير القابلة للاسترداد فقط. لا تُطبّق خصومات القيمة الحالية أو الزيادات أو تحويل العملات. الشراء مرة واحدة والتكاليف السنوية في نهاية كل سنة والقيمة المتبقية عند التخارج. لا تكرر التكاليف المضمّنة في السعر.')+'</p>'+
        '<p>'+T('Use up to two decimal places. Amounts are calculated in minor units. Scores round once to two decimals, with halfway values rounded up. Equal rounded scores tie.','استخدم منزلتين عشريتين كحد أقصى. تُحسب المبالغ بأصغر وحدة نقدية، وتُقرّب الدرجة النهائية إلى منزلتين عشريتين مع تقريب النصف إلى الأعلى. تساوي الدرجات بعد التقريب يعني التعادل.')+'</p>')+
      '</div><div class="ss-out"><div class="ss-panel"><p class="ss-kicker">'+T('Decision summary','ملخص القرار')+'</p><div id="ssd-live" tabindex="-1" role="status" aria-atomic="true"></div>'+
      '<div id="ssd-alert" role="status"></div><div id="ssd-detail"></div>'+
      '<div class="ss-tools">'+act('export',T('Download memo · DOCX','تنزيل المذكرة بصيغة DOCX'),'ss-primary')+act('print',T('Print','طباعة'))+'</div>'+
      '<details id="ssd-preview" hidden><summary>'+T('Preview the Word memo','معاينة مذكرة وورد')+'</summary><div id="ssd-memo"></div></details><div id="ssd-download" role="status"></div></div>'+
      '<p class="ss-handoff"><a href="'+esc(contact)+'">'+T('Discuss a decision','ناقش قرارك معي')+'</a><br>'+T('This link sends no figures or names. Leave confidential details out of your message.','لا يرسل هذا الرابط أي مبالغ أو أسماء. تجنّب ذكر المعلومات السرية في رسالتك.')+'</p></div></div></div>'+
      '<div class="ss-paper" id="ssd-paper"></div></div>';
    $('lang').onclick=()=>{setLanguage(ar?'en':'ar');$('lang').focus()};
    const replace=(fn)=>{if(!dirty || window.confirm(T('Replace the current figures? Download your memo first if needed.','هل تريد استبدال البيانات الحالية؟ نزّل المذكرة أولًا إذا لزم الأمر.'))){fn();$('units').focus()}};
    initPair(replace);
    $('clear').onclick=()=>replace(reset);
    $('results').onclick=()=>{
      if(compute(raw()).errors.length){update(true);return}
      $('live').focus({preventScroll:true});
      $('live').scrollIntoView({block:'center'});
    };
    $('demo').onclick=()=>replace(()=>loadExample());
    $('scenario').onclick=()=>replace(loadTCO);
    $('export').onclick=()=>download();
    $('print').onclick=()=>{if(update(true))window.print()};
    update(false);
  }
  // Reprice the same quantity under both offers. Only the units vary. Keep
  // every cost in minor units, and stay within the decision form's gross cap.
  function volumes(values,totals,q,ships){
    const prices=values.map(v=>v.price);
    const intercepts=totals.map((v,i)=>v-prices[i]*q);
    const max=prices.reduce((limit,price,i)=>{
      if(!price)return limit;
      const available=1000000000000000n-BigInt(intercepts[i]+values[i].residual);
      return Math.min(limit,Number(available/BigInt(price)));
    },10000000);
    const diff=BigInt(prices[0]-prices[1]);
    const fixed=BigInt(intercepts[1]-intercepts[0]);
    const sizes=new Set([q]);
    let at=null,edge=null;
    if(diff!==0n){
      const top=diff<0n?-fixed:fixed,bottom=diff<0n?-diff:diff;
      if(top>=BigInt(ships)*bottom && top<=BigInt(max)*bottom){
        const low=Number(top/bottom);
        if(top%bottom===0n){
          at=low;
          for(const size of [at-1,at,at+1])sizes.add(size);
        }else{
          edge=[low,low+1];
          edge.forEach(size=>sizes.add(size));
        }
      }
    }
    if(at===null && !edge){
      sizes.add(Math.max(ships,Math.floor(q*.75)));
      sizes.add(Math.min(max,Math.ceil(q*1.25)));
    }
    const rows=Array.from(sizes).filter(x=>x>=ships&&x<=max).sort((a,b)=>a-b)
      .map(x=>({q:x,a:prices[0]*x+intercepts[0],b:prices[1]*x+intercepts[1]}));
    return {rows,at,edge,max,q,ships,favors:diff<0n?0:1};
  }

  function volumeSummary(v,names){
    const high=names[v.favors],low=names[1-v.favors];
    if(v.edge){
      const l=count(v.edge[0]),h=count(v.edge[1]);
      return ar?'بثبات بقية التكاليف، ترجّح الكمية '+l+' '+low+' والكمية '+h+' '+high+' من حيث التكلفة.':
        'With other costs fixed, '+low+' costs less at quantity '+l+' and '+high+' at quantity '+h+'.';
    }
    if(v.at===null)return '';
    const quantity=ar?(v.at===1?'وحدة واحدة':v.at===2?'وحدتين':count(v.at)+(v.at<=10?' وحدات':' وحدة')):count(v.at)+(v.at===1?' unit':' units');
    return T('With other costs fixed, costs match at ','بثبات التكاليف الأخرى تتعادل التكلفة عند ')+quantity+'.'+
      (v.at<v.max?T(' Higher volume favors ',' زيادة الكمية ترجّح ')+high+'.':'');
  }

  function volumeTable(m){
    const v=m.volumes;
    const head=T('Order size','الكمية');
    const cell=(x,less)=>'<td><bdi>'+esc(format(x/100))+'</bdi>'+(less?'<small>'+T('Lower','الأقل')+'</small>':'')+'</td>';
    const rows=v.rows.map(r=>'<tr'+(v.q===r.q?' class="ss-reference"':'')+'><th scope="row"><bdi>'+count(r.q)+'</bdi>'+
      (r.q===v.q?'<small>'+T('Current','الحالية')+'</small>':'')+(r.a===r.b?'<small>'+T('Tie','تعادل')+'</small>':'')+
      '</th>'+cell(r.a,r.a<r.b)+cell(r.b,r.b<r.a)+'</tr>').join('');
    return '<details id="ssd-volume"><summary>'+T('Compare order sizes','قارن الكميات')+'</summary>'+
      '<p>'+T('Only unit charges change. Shipment count, annual costs and other fees stay fixed.','تتغيّر تكلفة الوحدات فقط. يظل عدد الشحنات والتكاليف السنوية والرسوم الأخرى ثابتة.')+'</p>'+
      '<table><caption>'+T('Total cost in ','التكلفة الإجمالية بعملة ')+esc(unitName(m.currency))+'</caption>'+
      '<thead><tr><th scope="col">'+head+'</th>'+m.labels.map(l=>'<th scope="col"><bdi>'+esc(l)+'</bdi></th>').join('')+
      '</tr></thead><tbody>'+rows+'</tbody></table>'+
      '<p>'+T('Check volume discounts, supplier capacity and delivery terms before using a different quantity. The scores above use the current quantity.','راجع خصومات الكمية وطاقة المورّد وشروط التسليم قبل تغيير الكمية. تعتمد الدرجات أعلاه على الكمية الحالية.')+'</p></details>';
  }

  function compute(d){
    const errors=[],problems=[];
    const fail=(id,message)=>{errors.push([id,message]);return 0};
    function n(key,kind,label){
      const x=read(d[key],kind);
      if(x!==null)return x;
      if(!d[key].trim() && (key==='Aprice'||key==='Bprice')){
        return fail(key,T('Enter a unit price for ','أدخل سعر الوحدة في ')+offer(key[0])+'.');
      }
      const max={years:50,units:10000000,ships:100000}[kind];
      return fail(key,label+' '+(max?T('must be a whole number from 1 to ','يجب أن يكون عددًا صحيحًا من ١ إلى ')+count(max):kind==='pct'?T('must be from 0 to 100.','يجب أن يكون بين ٠ و١٠٠.'):T('requires a nonnegative amount, up to 100 billion and two decimals.','يتطلب مبلغًا غير سالب حتى ١٠٠ مليار بمنزلتين عشريتين كحد أقصى.')));
    }
    const q=n('units','units',T('Quantity','الكمية')), y=n('years','years',T('Years','السنوات')), s=n('ships','ships',T('Shipments','الشحنات'));
    if(q&&s>q)fail('ships',T('Shipments cannot exceed whole units.','لا يمكن أن يتجاوز عدد الشحنات عدد الوحدات.'));
    const currency=d.Acurrency;
    if(!currencies.includes(currency)||d.Bcurrency!==currency)fail('Bcurrency',T('Use one currency. Convert both quotes on an agreed basis first.','استخدم عملة واحدة. وحّد العملة أولًا وفق أساس متفق عليه.'));
    const money=(c,dec=2)=>format(c/100,dec);
    const amount=(c,dec=2)=>money(c,dec)+' '+unitName(currency);
    const labels=sides.map(i=>d[i+'name'].trim()||offer(i));
    const normalizeName=x=>x.normalize('NFKC').replace(/[\p{Default_Ignorable_Code_Point}\p{M}\p{Cc}\u0640]/gu,'').replace(/\s+/g,' ').trim().toLowerCase();
    const normalized=labels.map(normalizeName);
    for(const [i,side] of sides.entries()){
      if(!normalized[i])fail(side+'name',T('Enter a visible label or leave it blank.','أدخل اسمًا ظاهرًا أو اترك الحقل فارغًا.'));
    }
    if(normalized[0]&&normalized[0]===normalized[1])fail('Bname',T('Use distinct names or leave both blank.','أدخل اسمين مختلفين أو اترك الحقلين فارغين.'));
    const values=sides.map(i=>Object.fromEntries(fields().map(([k,l])=>[k,n(i+k,'money',offer(i)+' · '+l)])));
    const comps=values.map(v=>[v.price*q,v.freight*s,v.install,v.switch,v.op*y,v.maint*y,v.exit,-v.residual]);
    const t=comps.map((a,j)=>{
      const gross=a.slice(0,7).reduce((x,z)=>x+z,0);
      if(!Number.isSafeInteger(gross)||gross>1000000000000000)fail(sides[j]+'price',T('Total exceeds 10 trillion. Check quantities and amounts.','المجموع يتجاوز ١٠ تريليونات. راجع الكميات والمبالغ.'));
      return gross+a[7];
    });
    if(errors.length)return {errors,problems};
    const title=T('Offer decision memo','مذكرة تقييم العروض');
    const lower=t[0]===t[1]?-1:t[0]<t[1]?0:1,delta=t[0]-t[1];
    const costLead=lower<0?T('Equal total cost','التكلفة الإجمالية متساوية'):labels[lower]+' '+T('costs less by ','أقل تكلفة بمقدار ')+amount(Math.abs(delta));
    const priceLabels=[T('Acquisition','الشراء'),T('Delivery','التوصيل'),T('Implementation','التنفيذ'),T('Switching','تغيير المورّد'),T('Operation','التشغيل'),T('Maintenance','الصيانة'),T('Exit','التخارج'),T('Less residual value','خصم القيمة المتبقية')];
    const gaps=comps[0].map((a,i)=>a-comps[1][i]);
    const k=gaps.reduce((b,g,i)=>Math.abs(g)>Math.abs(gaps[b])?i:b,0);
    const driver=!gaps[k]?T('All cost components match.','جميع بنود التكلفة متساوية.'):
      T('Largest cost difference in ','أكبر فرق في بند ')+priceLabels[k].toLowerCase()+T(' favors ',' لصالح ')+labels[gaps[k]<0?0:1]+T(' by ',' بمقدار ')+amount(Math.abs(gaps[k]))+'.';
    // A break-even price can fall between two spendable cents. Report
    // adjacent attainable prices, rather than suggesting a tie at either.
    const annualN=values[1].op*y+delta,unitN=values[1].price*q+delta;
    const annual=annualN>=0&&(values[0].op!==0||values[1].op!==0||unitN<0);
    const numerator=annual?annualN:unitN,divisor=annual?y:q;
    const item=annual?T('annual operating cost','تكلفة التشغيل السنوية'):T('unit price','سعر الوحدة');
    let pivot;
    if(numerator<0){
      pivot=T('Reducing the second offer’s operation or unit price alone cannot close the gap.','لا يكفي تعديل سعر الوحدة وحده أو تكلفة التشغيل وحدها لسد الفارق في العرض الثاني.');
    }else if(numerator%divisor){
      const below=Math.floor(numerator/divisor);
      pivot=ar
        ?'بثبات بقية التكاليف، يرجح '+labels[1]+' من حيث التكلفة عند تحديد '+item+' بمبلغ '+amount(below)+'. وعند '+amount(below+1)+' يرجح '+labels[0]+'.'
        :'Holding other costs fixed, '+labels[1]+' costs less at '+amount(below)+' per '+(annual?'year of operation':'unit')+'. At '+amount(below+1)+', '+labels[0]+' costs less.';
    }else{
      const threshold=numerator/divisor;
      pivot=T('Holding other costs fixed, ','بثبات التكاليف الأخرى، تتعادل تكلفة ')+labels[1]+(annual?T(' breaks even at an annual operating cost of ',' عند تكلفة تشغيل سنوية قدرها '):T(' breaks even at a unit price of ',' عند سعر وحدة قدره '))+amount(threshold)+(threshold>0?T('. Below that, it costs less. Above it, the first offer costs less.','. دون ذلك يكون أقل تكلفة، وفوقه يكون العرض الأول أقل تكلفة.'):T('. Any increase favors the first offer.','. أي زيادة ترجّح العرض الأول من حيث التكلفة.'));
    }
    const volumeGrid=volumes(values,t,q,s);
    const crossingNote=volumeSummary(volumeGrid,labels);
    if(crossingNote)pivot+=' '+crossingNote;
    if(!d.same)problems.push(['same',T('Confirm equivalent scope, units and tax basis.','أكّد تطابق النطاق ووحدات القياس وأساس الضريبة.')]);
    for(const i of sides)if(d[i+'pass']!=='yes')problems.push([i+'pass',offer(i)+' '+(d[i+'pass']==='no'?T('fails a mandatory condition. Review eligibility before ranking.','لا يستوفي شرطًا إلزاميًا. راجع الأهلية قبل الترتيب.'):T('needs mandatory checks.','يحتاج إلى التحقق من الشروط الإلزامية.'))]);
    let scores,weights,ratings;
    if(d.weighted){
      if(scoresNeedReview && !d.scoresChecked)
        problems.push(['scoresChecked',T('Check the scores for the revised offers.',
          'راجع الدرجات بعد تعديل العروض.')]);
      const valid=(key,label)=>{const v=read(d[key],'pct');if(v==null)problems.push([key,label+T(' must be from 0 to 100.',' يجب أن يتراوح بين ٠ و١٠٠.')]);return v};
      weights=weightedFields().map(([key,label])=>valid(key,label));
      if(weights.reduce((x,z)=>x+z,0)!==10000)problems.push(['costW',T('Weights must total 100%.','يجب أن يساوي مجموع الأوزان ١٠٠٪.')]);
      ratings=sides.map(i=>grades().map(([k,l])=>valid(i+k,offer(i)+' · '+l)));
      if(Math.min(...t)<=0)problems.push(['weighted',T('Weighted cost scoring requires two positive totals.','يتطلب ترجيح التكلفة مجموعين موجبين.')]);
      if(!problems.length)scores=t.map((cost,j)=>{
        // Decision precision v4. Integral cents, weights and ratings keep the
        // exact ratio through the final half-up rounding to one hundredth.
        const denominator=BigInt(cost)*10000n;
        const merit=BigInt(ratings[j][0]*weights[1]+ratings[j][1]*weights[2]);
        const numerator=BigInt(Math.min(...t))*BigInt(weights[0])*10000n+BigInt(cost)*merit;
        return Number((numerator+denominator/2n)/denominator)/100;
      });
    }
    // Derive a cost-weight threshold while keeping the other criteria in their original ratio.
    if(scores && weights[1]+weights[2]>0){
      const moneyGap=BigInt(t[1]-t[0]);
      const merit=BigInt((ratings[0][0]-ratings[1][0])*weights[1]+(ratings[0][1]-ratings[1][1])*weights[2]);
      if(moneyGap*merit<0n){
        const abs=v=>v<0n?-v:v;
        const a=abs(merit)*BigInt(Math.max(...t));
        const b=abs(moneyGap)*10000n*BigInt(weights[1]+weights[2]);
        const top=10000n*a, bottom=a+b;
        if(top>=bottom&&top<=9999n*bottom){
          const crossing=Number((top+bottom/2n)/bottom)/100;
          pivot+=T(' Keeping the quality and resilience weight ratio fixed, the unrounded scores tie near a cost weight of ',' عند تثبيت نسبة وزني الجودة والمرونة، تتعادل الدرجات قبل التقريب عند وزن للتكلفة يقارب ')+format(crossing)+T('%. A higher cost weight favors ','٪. وزيادة هذا الوزن ترجّح ')+labels[moneyGap>0n?0:1]+'.';
        }
      }
    }
    // Keep a factual cost difference distinct from the eligibility decision.
    const lead=(problems.length?T('Cost only · ','التكلفة فقط · '):'')+costLead;
    const winner=scores?(scores[0]===scores[1]?-1:scores[0]>scores[1]?0:1):lower;
    const decision=problems.length?T('Hold the decision.','أجّل القرار.'):
      Math.min(...t)<=0?T('Check zero or negative totals before choosing a supplier. Verify credits, residual value and missing costs.','راجع أي مجموع صفري أو سالب قبل اختيار المورّد. تحقّق من الأرصدة الدائنة والقيمة المتبقية والتكاليف الناقصة.'):winner<0?(scores?T('Weighted scores tie at two decimals. Follow the approved tie-break rule.','تساوت الدرجات المرجحة بعد التقريب إلى منزلتين. طبّق قاعدة حسم التعادل المعتمدة.'):T('Tie. Apply the approved tie-break rule before proceeding.','تعادل. طبّق قاعدة حسم التعادل المعتمدة قبل المتابعة.')):
      T('Review ','راجع ')+labels[winner]+(scores?T(' first on weighted merit. Verify the scoring evidence before approval.',' أولًا وفق التقييم المرجح. تحقّق من أدلة الدرجات قبل الاعتماد.'):T(' first on cost. Verify quality and supply risk before approval.',' أولًا من حيث التكلفة. تحقّق من الجودة ومخاطر التوريد قبل الاعتماد.'));
    const table=[[T('Cost in ','التكلفة بعملة ')+unitName(currency),...labels],...priceLabels.map((title,i)=>[title,...comps.map(c=>money(c[i]))]),[T('Total cost','إجمالي التكلفة'),...t.map(x=>money(x))],[T('Mandatory criteria','الشروط الإلزامية'),...sides.map(i=>approval().find(v=>v[0]===d[i+'pass'])[1])]];
    if(scores)table.push([T('Quality / 100','الجودة من ١٠٠'),...ratings.map(a=>format(a[0]/100))],[T('Resilience / 100','المرونة من ١٠٠'),...ratings.map(a=>format(a[1]/100))],[T('Weighted / 100','المرجح من ١٠٠'),...scores.map(a=>format(a))]);
    const qty=(n,sing,plural,one,two,many)=>ar?(n===1?one:n===2?two:count(n)+' '+(n<=10?many:one.split(' ')[0])):count(n)+' '+(n===1?sing:plural);
    const basis=[qty(q,'unit','units','وحدة واحدة','وحدتان','وحدات'),qty(s,'shipment','shipments','شحنة واحدة','شحنتان','شحنات'),qty(y,'year','years','سنة واحدة','سنتان','سنوات')].join(T(', ','، '))+'. '+T('Net prices include nonrecoverable tax only. No escalation or discounting.','تشمل الأسعار الصافية الضريبة غير القابلة للاسترداد فقط. لا تصعيد سعري أو خصم للقيمة الزمنية.');
    const rubric=scores?T('Weights for cost, quality and resilience are ','أوزان التكلفة والجودة والمرونة على الترتيب ')+weights.map(v=>format(v/100)+T('%','٪')).join(T(', ','، '))+T('. Cost score = 100 × lower cost ÷ offer cost. Round the final score half up to two decimals.','. درجة التكلفة = ١٠٠ × أقل تكلفة ÷ تكلفة العرض. تُقرّب الدرجة النهائية إلى منزلتين مع تقريب النصف إلى الأعلى.'):T('Quality and supply risk require a separate review.','تتطلب الجودة ومخاطر التوريد مراجعة مستقلة.');
    const check=T('Verify delivery frequency, exclusions and recurring costs against the offers. Record the evidence and any exceptions before approving.','طابق عدد الشحنات والاستثناءات والتكاليف المتكررة مع العرضين. وثّق الأدلة وأي استثناء قبل الاعتماد.');
    const signature=T('Reviewed by __________________  Approved by __________________  Date __________','المراجع __________________  المعتمد __________________  التاريخ __________');
    return {errors,problems,lead,pivot,driver,volumes:volumeGrid,decision,table,basis,rubric,check,signature,title,labels,t,currency,scores,amount};
  }
  function tableHTML(m){
    const row=(r,i)=>'<tr>'+r.map((cell,j)=>{const tag=!i||!j?'th':'td';return '<'+tag+(!i?' scope="col"':!j?' scope="row"':'')+'><bdi>'+esc(cell)+'</bdi></'+tag+'>'}).join('')+'</tr>';
    return '<table><thead>'+row(m.table[0],0)+'</thead><tbody>'+m.table.slice(1).map((r,i)=>row(r,i+1)).join('')+'</tbody></table>';
  }
  // Part of the decision tool, inserted by decision_upgrade.py.
  // Each field has its own messages, even when it violates two checks.
  function explain(id) {
    $('reason')?.remove();
    const el=$(id);
    const messages=(el.getAttribute('aria-describedby')||'').split(' ')
      .filter(Boolean).map(ref=>document.getElementById(ref).textContent);
    if(!messages.length)return;
    const note=document.createElement('small');
    note.id='ssd-reason';
    note.dataset.for=id;
    // The field already references the same text in the summary by ID.
    note.setAttribute('aria-hidden','true');
    note.textContent=messages.join(' ');
    const label=el.closest('label');
    (el.type==='checkbox'?label.querySelector('span'):label).append(note);
  }

  function jump(id) {
    const el=$(id);
    for(let section=el.closest('details');section;section=section.parentElement.closest('details')){
      section.open=true;
    }
    explain(id);
    el.focus({preventScroll:true});
    el.scrollIntoView({block:'center'});
  }

  function instructions(issues,hasErrors,show){
    const review=$('reason')?.dataset.for;
    all('[aria-invalid]').forEach(el=>{
      el.removeAttribute('aria-invalid');
      el.removeAttribute('aria-describedby');
    });
    const alert=$('alert');
    if(!show||!issues.length){
      alert.replaceChildren();
      $('reason')?.remove();
      return;
    }
    const heading=hasErrors?T('Check your inputs','راجع البيانات'):T('Before you recommend an offer','قبل التوصية بعرض');
    const links=issues.map(([id,message],index)=>{
      const el=$(id),ref='ssd-issue-'+index;
      el.setAttribute('aria-invalid','true');
      const prior=el.getAttribute('aria-describedby');
      el.setAttribute('aria-describedby',prior?prior+' '+ref:ref);
      return '<li><a id="'+ref+'" href="#ssd-'+id+'">'+esc(message)+'</a></li>';
    }).join('');
    const html='<strong>'+heading+'</strong><ul>'+links+'</ul><button type="button" class="ss-action" id="ssd-verify">'+
      T('Review missing checks','راجع المتطلبات')+'</button>';
    // Repeated keystrokes need not announce an unchanged list.
    if(alert.innerHTML!==html){
      alert.innerHTML=html;
      alert.querySelectorAll('a').forEach((link,i)=>{
        link.onclick=event=>{event.preventDefault();jump(issues[i][0])};
      });
      $('verify').onclick=()=>jump(issues[0][0]);
    }
    if(review)explain(review);
  }

  const line=(text,cls='')=>'<p class="'+cls+'">'+esc(text)+'</p>';
  const sample=()=>activeExample?T('Illustration only','مثال توضيحي')+'   /   ':'';
  let appliedChoices=[];
  host.addEventListener('change',e=>{
    if(e.target.matches('#ssd-Aname,#ssd-Bname'))update(false,true);
  });
  window.addEventListener('pageshow',()=>{
    for(const [control,key,value] of appliedChoices){
      if(control.isConnected && control[key]!==value)control[key]=value;
    }
  });
  function update(validate,settledLabel=false){
    let d=raw(), m=compute(d);
    if(reconcileChecks(d,m,settledLabel)){d=raw();m=compute(d)}
    appliedChoices=all('select[data-field],input[data-field][type="checkbox"]').map(control=>{
      const key=control.type==='checkbox'?'checked':'value';
      return [control,key,control[key]];
    });

    for(const tag of all('.ss-supplier-id')){
      const label=d[tag.dataset.label+'name'].trim();
      const value=label?' · '+label:'';
      if(tag.textContent!==value)tag.textContent=value;
    }
    $('rubric').hidden=!d.weighted;
    $('download').textContent='';
    $('preview').hidden=true;
    $('memo').replaceChildren();
    const issues=[...m.errors,...m.problems], incomplete=issues.length>0;
    $('export').disabled=$('print').disabled=incomplete;
    const show=dirty||validate||!m.errors.length;
    instructions(issues,!!m.errors.length,show);
    if(validate&&issues.length)jump(issues[0][0]);
    if(m.errors.length){
      $('live').innerHTML=show?'':line(T('Enter both unit prices to compare costs.','أدخل سعر الوحدة في العرضين لمقارنة التكلفة.'),'ss-lead')+line(T('You can also start with an example, then change a price, shipment count or annual cost.','يمكنك البدء بمثال ثم تعديل السعر أو عدد الشحنات أو التكلفة السنوية.'));
      $('detail').innerHTML=$('paper').innerHTML='';
      return null;
    }
    $('live').innerHTML=line(m.lead,'ss-lead')+'<dl>'+m.labels.map((l,i)=>'<div><dt><bdi>'+esc(l)+'</bdi></dt><dd><bdi>'+esc(m.amount(m.t[i]))+'</bdi></dd></div>').join('')+'</dl>'+line(m.decision,'ss-judgment')+
      (m.scores?line(T('Weighted scores','الدرجات المرجحة')+'   '+m.scores.map(x=>format(x)).join('  /  ')):'');
    const splitOpen=!!$('split')?.open,volumeOpen=!!$('volume')?.open;
    $('detail').innerHTML=line(m.driver)+line(m.pivot)+volumeTable(m)+'<details id="ssd-split"><summary>'+T('Cost breakdown','تفصيل التكاليف')+'</summary>'+tableHTML(m)+line(m.basis)+line(m.rubric)+'</details>';
    if(splitOpen)$('split').open=true;
    if(volumeOpen)$('volume').open=true;
    const memo=d.private && !incomplete?compute({...d,Aname:'',Bname:''}):m;
    $('paper').innerHTML=incomplete?'':line(sample()+'SS SPHERE','ss-kicker')+'<h2>'+memo.title+'</h2>'+line(memo.lead+'. '+memo.decision,'ss-judgment')+line(memo.basis)+tableHTML(memo)+line(memo.rubric)+line(memo.driver)+line(memo.pivot)+line(memo.check)+line(memo.signature);
    if(!incomplete){
      $('memo').innerHTML=$('paper').innerHTML;
      $('preview').hidden=false;
    }
    return incomplete?null:memo;
  }
  // Store-only ZIP package with UTF-8 XML parts, assembled in memory.
  function zip(parts){
    const enc=new TextEncoder(),asBytes=t=>enc.encode(t);
    const le=(n,sz=4)=>Uint8Array.from({length:sz},(_,i)=>(n>>>(8*i))&255),w=n=>le(n,2);
    const cat=arr=>{const out=new Uint8Array(arr.reduce((n,a)=>n+a.length,0));let j=0;for(const a of arr){out.set(a,j);j+=a.length}return out};
    const files=[],index=[];let cursor=0;
    for(const [path,xml] of Object.entries(parts)){
      const name=asBytes(path),data=asBytes('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+xml);
      let crc=-1;
      for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
      const common=cat([w(20),w(0),w(0),w(0),w(33),le(~crc),le(data.length),le(data.length),w(name.length),w(0)]);
      const h=cat([le(0x04034b50),common,name]);
      files.push(h,data);index.push(cat([le(0x02014b50),w(20),common,w(0),w(0),w(0),le(0),le(cursor),name]));cursor+=h.length+data.length;
    }
    const cd=cat(index);
    return new Blob([...files,cd,le(0x06054b50),w(0),w(0),w(index.length),w(index.length),le(cd.length),le(cursor),w(0)],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  }
  function docx(m){
    const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships',w='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const ctype='application/vnd.openxmlformats-officedocument.wordprocessingml.';
    const p=(text,opts={})=>{
      const {size=23,color='122C44',bold=false,after=130,title=false,num=false}=opts;
      const dir=num?'right':'left';
      return '<w:p><w:pPr>'+(title?'<w:pStyle w:val="Title"/><w:keepNext/>':'')+(ar?'<w:bidi/>':'')+'<w:spacing w:before="0" w:after="'+after+'" w:line="278" w:lineRule="auto"/><w:jc w:val="'+dir+'"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>'+(bold?'<w:b/><w:bCs/>':'')+'<w:color w:val="'+color+'"/><w:sz w:val="'+size+'"/><w:szCs w:val="'+size+'"/>'+(ar?'<w:rtl/>':'')+'<w:lang w:val="'+T('en-US','ar-SA')+'" w:bidi="ar-SA"/></w:rPr><w:t xml:space="preserve">'+esc(text)+'</w:t></w:r></w:p>';
    };
    const widths=[3700,3150,3150];
    const grid='<w:tbl><w:tblPr>'+(ar?'<w:bidiVisual/>':'')+'<w:tblW w:w="10000" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="48" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="48" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>'+widths.map(v=>'<w:gridCol w:w="'+v+'"/>').join('')+'</w:tblGrid>'+
      m.table.map((row,i)=>'<w:tr><w:trPr><w:cantSplit/>'+(i?'':'<w:tblHeader/>')+'</w:trPr>'+row.map((c,j)=>'<w:tc><w:tcPr><w:tcW w:w="'+widths[j]+'" w:type="dxa"/><w:shd w:fill="'+(!i?'0A4150':i===9?'D3EDE8':i%2?'EDF4F3':'F9FAF9')+'"/></w:tcPr>'+p(c,{bold:!i||i===9,color:!i?'FFFFFF':'122C44',size:22,after:0,num:j>0})+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>';
    const body=p(sample()+'SS SPHERE',{color:'05615B',bold:true,size:20})+
      p(m.title,{size:36,bold:true,title:true,after:135})+p(m.lead+'. '+m.decision,{bold:true,size:23})+p(m.basis)+grid+
      p(m.rubric,{size:20,after:130})+p(m.driver)+p(m.pivot,{bold:true,color:'075C5B'})+p(m.check,{after:220})+
      p(m.signature,{size:20,after:0})+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="900" w:right="953" w:bottom="900" w:left="953" w:header="360" w:footer="360" w:gutter="0"/>'+(ar?'<w:bidi/>':'')+'</w:sectPr>';
    return zip({
      '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="'+ctype+'document.main+xml"/><Override PartName="/word/styles.xml" ContentType="'+ctype+'styles+xml"/></Types>',
      '_rels/.rels':'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="word/document.xml"/></Relationships>',
      'word/_rels/document.xml.rels':'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>',
      'word/styles.xml':'<w:styles xmlns:w="'+w+'"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:qFormat/></w:style></w:styles>',
      'word/document.xml':'<w:document xmlns:w="'+w+'"><w:body>'+body+'</w:body></w:document>'
    });
  }
  function download(){
    const m=update(true);if(!m)return;
    try{
      const a=document.createElement('a'),href=URL.createObjectURL(docx(m));
      a.href=href;a.download='SS-Sphere-Decision-'+T('EN','AR')+'.docx';a.hidden=true;
      host.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),15000);
      $('download').textContent=T('Memo prepared. Check your downloads or print a copy.','أُعدّت المذكرة. تحقّق من التنزيلات أو اطبع نسخة.');
    }catch{ $('download').textContent=T('Download unavailable. Use Print to retain a copy.','يتعذّر التنزيل. استخدم الطباعة للاحتفاظ بنسخة.'); }
  }
  function setLanguage(lang){
    const d=raw(), open=all('details[open]').map(s=>s.id),next=/^ar/i.test(lang);
    if(ar===next)return;
    ar=next;
    for(const [k,v] of Object.entries(d))if(typeof v==='string'&&!/(name|pass|currency)$/.test(k))d[k]=arabicDigits(normal(v).replace(/,/g,ar?'٬':','));
    render(d,open,true);
    if(open.includes('ssd-preview')&&!$('preview').hidden)$('preview').open=true;
    if(open.includes('ssd-split')&&$('split'))$('split').open=true;
  }
  function example(data,mode){
    importedPair=null;pairDraft='';dirty=false;activeExample=mode;
    const d={private:true,same:true,Apass:'yes',Bpass:'yes'};
    for(const [k,v] of Object.entries(data))d[k]=arabicDigits(v);
    render(d,mode==='tco'?['ssd-more']:[]);
  }
  function loadExample(units=200,ships=1){example({units,years:1,ships,Aprice:40,Bprice:43,Afreight:900},'quantity')}
  function loadTCO(){example({years:3,Aprice:100000,Bprice:115000,Aop:20000,Bop:10000},'tco')}
  function reset(){importedPair=null;pairDraft='';dirty=false;activeExample='';render({private:true})}
  host.addEventListener('input',e=>{if(e.target.matches('[data-field]')){dirty=true;update(false)}});
  host.addEventListener('change',e=>{if(e.target.matches('select,input[type=checkbox]')){dirty=true;update(false)}});
  window.SSDecision=Object.freeze({setLanguage,loadExample,loadTCO,reset});
  // A private quick comparison populates the five costs only, never eligibility.
  // Communication stays in the same JavaScript realm. No query, storage or POST.
  host.addEventListener('ss-quick-check', event=>{
    const values=event.detail;
    if(!Array.isArray(values)||values.length!==5||
       !values.every((value,i)=>Number.isSafeInteger(value) && value>=(i?0:1) && value<=(i?100000000:1000000)))return;
    const [units,ua,fa,ub,fb]=values;
    const price=cents=>arabicDigits((cents/100).toFixed(2));
    const d={private:true,same:false,Apass:'',Bpass:'',Acurrency:'SAR',Bcurrency:'SAR',
      units:arabicDigits(units),years:arabicDigits(1),ships:arabicDigits(1),
      Aprice:price(ua),Bprice:price(ub),Afreight:price(fa),Bfreight:price(fb)};
    dirty=true;
    render(d,['ssd-judgment']);
    $('mode').textContent=T(
      'Carried over from the cost check. One shipment, excluding VAT. Check nonrecoverable tax, scope and eligibility before preparing your memo.',
      'نُقلت الأرقام من مقارنة التكاليف لشحنة واحدة دون الضريبة. تحقّق من الضريبة غير القابلة للاسترداد والنطاق والأهلية قبل إعداد المذكرة.');
    $('units').focus();
    event.preventDefault();
  }, {once:true});
  // Import a public lesson only. Reject arbitrary values and never serialize
  // private edits or include them in language links.
  const lesson=/^#example-([1-9][0-9]{1,3})$/.exec(location.hash);
  if(lesson&&Number(lesson[1])>=50&&Number(lesson[1])<=1000){
    loadExample(Number(lesson[1]));
    history.replaceState(null,'',location.pathname);
  } else reset();
})();
