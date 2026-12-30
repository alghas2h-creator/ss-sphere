(()=>{'use strict';
// Shared by the calculators, case, dashboards and operating guides. Like the cost comparison,
// keep a working sheet in this document's memory while the interface changes.
// Fetch only the public translation. Never serialize entries to a URL or storage.
const shellScripts=[...document.querySelectorAll('script[src]')].map(s=>s.getAttribute('src'));
function transferLanguage(root,key,take,mount,config=null){
 const ar=document.documentElement.lang==='ar',other=ar?'en':'ar';
 const originPath=(ar?'/ss-sphere/ar/':'/ss-sphere/')+key+'/';
 const target=(ar?'/ss-sphere/':'/ss-sphere/ar/')+key+'/';
 const which=root.id;
 const names=config?.scripts||(which==='analysis'?['tools','world','analysis_math','methods']:['tools','world','continuity_case']);
 let pending;
 const fail=()=>{
   const area=document.getElementById(which);
   if(!area)return;
   let alert=document.getElementById('mx-retry');
   if(!alert){
     alert=document.createElement('p');
     alert.id='mx-retry';alert.setAttribute('role','alert');alert.tabIndex=-1;
     area.before(alert);
   }
   alert.textContent=ar?'تعذّر تبديل اللغة. مدخلاتك محفوظة في هذه الصفحة. أعد المحاولة.':
     'The language could not be switched. Your entries are still on this page. Try again.';
   alert.focus();
 };
 async function change(link){
   if(pending)return;
   const ac=new AbortController();
   pending=ac;
   const timer=setTimeout(()=>ac.abort(),10000);
   link.setAttribute('aria-busy','true');
   document.getElementById('mx-retry')?.remove();
   try{
     const res=await fetch(target,{signal:ac.signal,mode:'same-origin',redirect:'error',referrerPolicy:'no-referrer'});
     if(!res.ok||!res.headers.get('Content-Type')?.includes('text/html'))throw Error();
     const page=new DOMParser().parseFromString(await res.text(),'text/html');
     if(ac.signal.aborted||!root.isConnected||location.pathname!==originPath)return;
     const scripts=[...page.querySelectorAll('script[src]')];
     const host=page.getElementById(which);
     // Refuse redirects, unexpected modules, mismatched revisions and the wrong tool.
     if(page.documentElement.lang!==other||
        page.querySelector('link[rel="canonical"]')?.getAttribute('href')!==(["procurement-agent","procurement-decisions","procurement-journey","procurement-maturity"].includes(key)?'https://alghas2h-creator.github.io'+target:'https://ss-sphere.com'+target.slice(10))||
        page.querySelector("base,iframe,object,embed,script:not([src]):not([type='application/ld+json'])")||
        !host||scripts.length!==names.length||shellScripts.length!==names.length||
        !scripts.every((node,i)=>{
          const src=node.getAttribute('src');
          const match=/^\/ss-sphere\/assets\/v\/([\w-]+)-[a-f0-9]{18,20}\.js$/.exec(src);
          return match&&match[1]===names[i]&&src===shellScripts[i];
        }))throw Error();
     if(config){
       if(!host.querySelector(config.anchor))throw Error();
     }else if(which==='analysis'){
       const next=JSON.parse(host.dataset.model),old=JSON.parse(root.dataset.model);
       if(next.key!==old.key||next.slug!==old.slug||!host.querySelector('#mx-worksheet')||
          ['cols','settings'].some(k=>next[k].length!==old[k].length||next[k].some(([name,,type],j)=>old[k][j][0]!==name||old[k][j][2]!==type)))throw Error();
     }else if(!host.querySelector('#mp-restore')||!host.querySelector('#mp-cover'))throw Error();
     scripts.forEach(node=>node.remove());
     // Capture after the request so the visitor can keep editing during a slow load.
     const state=take();
     const previous=document.documentElement;
     const previousPath=location.pathname+location.search+location.hash;
     async function install(html,path){
       // Recreate the document lifetime and its global handlers. Only a literal
       // standards-mode skeleton goes through the parser, never form values.
       document.open();
       document.write('<!doctype html><html><head></head><body></body></html>');
       document.documentElement.replaceWith(html);
       window.history.replaceState(null,'',path);
       const body=document.body;
       body.inert=true;
       let limit;
       try{
         mount(state);
         // Only reload the existing navigation modules, from their original URLs.
         const navigation=Promise.all((config?shellScripts.filter((_,i)=>config.navigation.includes(i)):shellScripts.slice(0,2)).map(src=>new Promise((ok,bad)=>{
           const script=document.createElement('script');
           script.async=false;script.src=src;script.onload=ok;script.onerror=bad;
           document.head.append(script);
         })));
         await Promise.race([navigation,new Promise((_,bad)=>{limit=setTimeout(()=>bad(Error()),8000)})]);
       }finally{
         clearTimeout(limit);body.inert=false;document.close();
       }
     }
     try{
       await install(page.documentElement,target);
       const heading=document.querySelector(config?.heading||'.mx-heading h1');
       heading.tabIndex=-1;heading.focus({preventScroll:true});
       window.scrollTo({top:0,behavior:'instant'});
     }catch{
       if(previous!==document.documentElement){
         previous.querySelectorAll('script[src]').forEach(s=>s.remove());
         await install(previous,previousPath).catch(()=>{});
       }
       fail();
     }
   }catch{if(root.isConnected)fail()}
   finally{clearTimeout(timer);link.removeAttribute('aria-busy');pending=null}
 }
 document.addEventListener('click',event=>{
   const link=event.target.closest('a.language[hreflang]');
   if(!link||!root.isConnected||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||
      (link.target&&link.target!=='_self')||link.origin!==location.origin||link.pathname!==target||link.hreflang!==other||
      location.pathname!==originPath)return;
   event.preventDefault();event.stopPropagation();
   change(link);
 },true);
 window.addEventListener('pagehide',()=>pending?.abort());
}

// Generate a draft from one of this site's fixed, macro-free Word packages.
// No user files are accepted. Only the tagged plain-text fields and a status list
// in word/document.xml are edited. All other ZIP members keep their original bytes.
const wordDraft=(()=>{
 const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const mime='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
 const decoder=new TextDecoder('utf-8',{fatal:true}),encoder=new TextEncoder();
 const get=(n,tag)=>[...n.getElementsByTagNameNS(W,tag)];
 const words=(n,tag)=>get(n,tag)[0];
 const verify=ok=>{if(!ok)throw Error('Unexpected template')};
 function checksum(bytes){
   let crc=-1;
   for(const b of bytes){
     crc^=b;
     for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
   }
   return (~crc)>>>0;
 }
 // These templates have a single central directory, no extra ZIP fields, no
 // comments, no encryption, no descriptor records and no Zip64 members.
 async function entries(buf){
   const bytes=new Uint8Array(buf),v=new DataView(buf);
   const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
   const end=bytes.length-22;
   verify(end>0&&end<130000&&u32(end)===0x06054b50&&u16(end+20)===0);
   const count=u16(end+10),rows=[];
   let offset=u32(end+16);
   verify(count>1&&count<=64&&offset+u32(end+12)===end);
   for(let i=0;i<count;i++){
     verify(u32(offset)===0x02014b50&&u16(offset+8)===0&&u16(offset+10)===8&&!u16(offset+30)&&!u16(offset+32));
     const n=u16(offset+28),pos=u32(offset+42),size=u32(offset+20),full=u32(offset+24);
     const name=decoder.decode(bytes.slice(offset+46,offset+46+n));
     verify(!name.includes('..')&&!name.startsWith('/')&&!name.includes('\\')&&full<1100000);
     verify(u32(pos)===0x04034b50&&!u16(pos+6)&&u16(pos+8)===8&&!u16(pos+28)&&u16(pos+26)===n);
     const start=pos+30+n;
     verify(decoder.decode(bytes.slice(pos+30,start))===name&&size===u32(pos+18)&&u32(pos+22)===full);
     const row={name,head:bytes.slice(pos,start),meta:bytes.slice(offset,offset+46+n),data:bytes.slice(start,start+size)};
     if(name==='word/document.xml'){
       const s=new Blob([row.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
       const raw=new Uint8Array(await new Response(s).arrayBuffer());
       verify(raw.length===full&&checksum(raw)===u32(pos+14));
       row.xml=decoder.decode(raw);
     }
     rows.push(row);offset+=46+n;
   }
   verify(offset===end&&rows.filter(r=>r.xml).length===1);
   return [rows,bytes.slice(end)];
 }
 function fill(xml,code,pairs){
   const doc=new DOMParser().parseFromString(xml,'application/xml');
   verify(doc.documentElement.localName==='document'&&doc.documentElement.namespaceURI===W);
   const used=new Set();
   for(const holder of get(doc,'sdt')){
     const props=words(holder,'sdtPr'),kind=words(props,'tag')?.getAttributeNS(W,'val');
     if(!kind?.startsWith(code+'.'))continue;
     const key=kind.slice(code.length+1);
     if(!pairs.has(key))continue;
     verify(!used.has(key));used.add(key);
     const value=pairs.get(key);
     verify(typeof value==='string'&&value.length<=500&&!/[\u0000-\u0008\u000b-\u001f\ufffe\uffff]/.test(value));
     const menu=words(props,'dropDownList');
     if(menu)verify(get(menu,'listItem').some(x=>x.getAttributeNS(W,'displayText')===value));
     else verify(words(props,'text'));
     words(props,'showingPlcHdr')?.remove();
     const content=words(holder,'sdtContent'),run=words(content,'r');
     verify(run&&get(content,'r').length===1);
     const format=words(run,'rPr');
     words(run,'rStyle')?.remove();
     if(format){
       const color=doc.createElementNS(W,'w:color');color.setAttributeNS(W,'w:val','103D4A');format.append(color);
       // Keep standard Word run styles for Arabic and mixed numerals.
     }
     const lines=value.split('\n');
     for(const child of [...run.childNodes])if(child!==format)child.remove();
     lines.forEach((line,i)=>{
       if(i)run.append(doc.createElementNS(W,'w:br'));
       const text=doc.createElementNS(W,'w:t');
       text.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');
       text.textContent=line;run.append(text);
     });
   }
   verify(used.size===pairs.size&&used.size>0);
   return encoder.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'+new XMLSerializer().serializeToString(doc.documentElement));
 }
 function output([rows,tail],code,pairs){
   const local=[],meta=[];
   let len=0,total=0;
   for(const row of rows){
     const rec=new DataView(row.meta.buffer);
     if(row.xml){
       // STORE only the updated XML. No ZIP library or recompression is needed.
       row.data=fill(row.xml,code,pairs);
       const length=row.data.length,crc=checksum(row.data);
       for(const [raw,base] of [[row.head,8],[row.meta,10]]){
         const view=new DataView(raw.buffer);
         view.setUint16(base,0,true);
         view.setUint32(base+6,crc,true);view.setUint32(base+10,length,true);view.setUint32(base+14,length,true);
       }
     }
     rec.setUint32(42,len,true);
     local.push(row.head,row.data);len+=row.head.length+row.data.length;
     meta.push(row.meta);total+=row.meta.length;
   }
   const dir=new DataView(tail.buffer);
   dir.setUint32(12,total,true);dir.setUint32(16,len,true);
   return new Blob([...local,...meta,tail],{type:mime});
 }
 return async (a,code,pairs,expected)=>{
   const uri=new URL(a.href);
   verify(uri.origin===location.origin&&/^\/ss-sphere\/assets\/records\/[a-z]+-(en|ar)\.docx$/.test(uri.pathname)&&!uri.search&&!uri.hash);
   const response=await fetch(uri.href,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
   verify(response.ok&&response.url===uri.href);
   const buf=await response.arrayBuffer();
   verify(buf.byteLength<130000&&buf.byteLength>14000);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf))).map(c=>c.toString(16).padStart(2,'0')).join('');
   verify(expected===sha);
   return output(await entries(buf),code,pairs);
 };
})();

function mountDesk(initial){
const root=document.querySelector('#sx-templates');
if(!root)return;
const ar=document.documentElement.lang==='ar', t=(en,ab)=>ar?ab:en;
const $=(sel,el=root)=>el.querySelector(sel), all=(sel,el=root)=>[...el.querySelectorAll(sel)];
const linkOpts=all('.sx-opt'),records=all('.sx-detail'),mobile=matchMedia('(max-width: 50rem)');
const search=$('#sx-search'),family=$('#sx-family'),menu=$('#sx-results'),browse=$('#sx-browse');
const norm=value=>value.toLowerCase().normalize('NFKD').replace(/\p{M}|\u0640/gu,'').replace(/[إأآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
 .replace(/[٠-٩۰-۹]/g,n=>String(n.charCodeAt(0)&15)).replace(/[^\p{Letter}\p{Number}]+/gu,' ').trim();
linkOpts.forEach(a=>{
 const target=document.getElementById(a.hash.slice(1));
 const types=[...target.querySelectorAll('a[download]')].map(n=>n.dataset.kitAsset||n.getAttribute('href')||'');
 a.dataset.file=types.some(name=>name.endsWith('.xlsx'))?'excel':'word';
 const extra=a.dataset.file==='excel'?'Excel XLSX إكسل اكسل مصنف':'Word DOCX وورد ورد';
 a.dataset.match=norm(a.textContent+' '+a.dataset.words+' '+extra);
});
function expanded(open){
  browse.setAttribute('aria-expanded',String(open));
  menu.hidden=mobile.matches&&!open;
}
function filter(expand){
 const words=norm(search.value).split(' ').filter(Boolean);
 const exact=words.length===1&&/^[a-z]{1,2}\d+$/u.test(words[0])?linkOpts.find(a=>norm($('bdi',a).textContent)===words[0]):null;
 let count=0,files=0;
 for(const a of linkOpts){
   const ok=(!family.value||family.value===a.dataset.kind||family.value===a.dataset.file)&&(!exact||a===exact)&&words.every(w=>a.dataset.match.includes(w));
   a.hidden=!ok;
   if(ok){count++;files+=a.dataset.kind==='exercises'?2:1}
 }
 const caption=count===1?t('1 result','نتيجة واحدة'):t(count+' results','عدد النتائج '+count);
 const unit=files%100;
 const tally=files===2?'ملفان':files+' '+(unit>=3&&unit<=10?'ملفات':unit>10?'ملفًا':'ملف');
 $('#sx-matches').textContent=caption+(files===count?'':' · '+t(files+' files',tally));
 $('#sx-unfilter').disabled=!family.value&&!search.value;
 $('#sx-no-matches').hidden=count!==0;
 browse.disabled=count===0;
 $('.sx-issue-list').hidden=!linkOpts.some(a=>a.dataset.kind==='issue'&&!a.hidden);
 if(expand){
   expanded(!!count);
   menu.scrollTop=0;
 }
}
function reset(){search.value='';family.value='';filter(true)}
function softJump(n){
 n.focus({preventScroll:true});
 n.scrollIntoView({block:'start',behavior:'instant'});
}
let pendingHash='';
function show(hash,focus=true){
 const id=hash.slice(1);
 const anchor=document.getElementById(id||'policy');
 const known=anchor?.closest('.sx-detail')||linkOpts.some(a=>a.hash===hash)||id==='find-file'||id==='issue-files';
 document.querySelectorAll('.w-lang a.language').forEach(a=>{a.hash=known?hash:''});
 if(!anchor)return;
 if(id==='find-file'){expanded(true);if(focus)softJump(search);return}
 const card=anchor.closest('.sx-detail');
 const item=linkOpts.find(a=>a.hash==='#'+(card&&card.id!=='tender-pack'?card.id:id));
 if(!card){
   if(item?.dataset.kind==='issue'){
     if(item.hidden)reset();
     for(const a of linkOpts){
        if(a===item)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current');
     }
     const clear=document.querySelector('.kit-switch [data-phase=""]');
     if(anchor.hidden||!anchor.getClientRects().length)clear?.click();
     if(focus){anchor.tabIndex=-1;softJump(anchor)}
     expanded(false);
   }
   return;
 }
 if(item?.hidden)reset();
 for(const c of records)c.hidden=c!==card;
 // Extend the keyboard path from the current card's heading to its actions,
 // without putting the entire catalogue in front of the selected document.
 for(const a of all('a[href]:not([tabindex])',card))a.tabIndex=0;
 for(const a of linkOpts){
   if(a===item)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current');
 }
 if(item&&!mobile.matches){
   const top=menu.getBoundingClientRect().top,rect=item.getBoundingClientRect();
   if(rect.top<top||rect.bottom>top+menu.clientHeight)menu.scrollTop+=rect.top-top-menu.clientHeight/2+rect.height/2;
 }
 expanded(false);
 const section=anchor.closest('details');
 if(section)section.open=true;
 if(focus&&card.id==='tender-pack'){softJump(anchor.querySelector('h2,h3,h4')||$('h2',card));return}
 if(focus)softJump(section?(anchor.querySelector('h4')||section.querySelector('summary')):$('h2',card));
}
search.oninput=()=>filter(true);
family.onchange=()=>filter(true);
search.onkeydown=ev=>{
 if(ev.key==='Enter'&&linkOpts.some(a=>!a.hidden)){ev.preventDefault();linkOpts.find(a=>!a.hidden).click()}
 if(ev.key==='Escape'){ev.preventDefault();reset()}
 if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){
   const items=linkOpts.filter(a=>!a.hidden);
   if(items.length){
     ev.preventDefault();expanded(true);
     items[ev.key==='ArrowUp'?items.length-1:0].focus()
   }
 }
};
menu.addEventListener('keydown',ev=>{
 if(ev.altKey||ev.ctrlKey||ev.metaKey||ev.shiftKey)return;
 if(ev.key==='Escape'){ev.preventDefault();expanded(false);search.focus();return}
 const items=linkOpts.filter(a=>!a.hidden);
 const n=items.indexOf(ev.target);
 const dir=ev.key==='ArrowDown'?1:ev.key==='ArrowUp'?-1:0;
 if(dir&&n>=0){ev.preventDefault();(items[n+dir]||search).focus()}
});
browse.onclick=()=>expanded(menu.hidden);
$('#sx-unfilter').onclick=()=>{reset();search.focus()};
mobile.addEventListener('change',()=>expanded(false));
root.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]');
 if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button)return;
 if(a.hash==='#open-document'){
   e.preventDefault();expanded(false);
   const chosen=linkOpts.find(v=>v.getAttribute('aria-current')==='true');
   show(chosen?.hash||location.hash||'#policy',true);return
 }
 const n=document.getElementById(a.hash.slice(1));if(!n)return;
 if(n.closest('.sx-detail')||a.classList.contains('sx-opt')||a.hash==='#find-file'){
   e.preventDefault();
   pendingHash='';
   if(location.hash!==a.hash){
     // A browser may refuse a history entry. The selected file must still open.
     try{history.pushState(null,'',a.hash)}
     catch(err){if(err.name!=='SecurityError')throw err;pendingHash=a.hash}
   }
   show(a.hash,true);
 }
});
addEventListener('hashchange',()=>{
 if(!root.isConnected)return;
 pendingHash='';
 if(dialog.open){opener=null;dialog.close()}
 show(location.hash,!!location.hash);
});
const dialog=$('#sx-document'),views=$('.sx-views'),draft=$('#sx-drafting'),entry=$('#sx-entry'),bar=$('.sx-dialogend');
const leave=$('[data-leave]'),zoom=$('#sx-enlarge'),notice=$('#sx-notice');
const preview=$('.sx-scroll',views),waiting=$('.sx-await',views),retry=$('#sx-retry-page');
const previewRetries=new Map();
let image=$('#sx-page-img'),pendingPreview=0;
const write=$('#sx-write'),wipe=$('#sx-wipe'),ask=$('#sx-wipe-question');
const answers=initial?.answers||new Map();
let opener=null,active=null,number=0,pages=[],revision=0;
function setImage(n){
 number=Math.max(0,Math.min(n,pages.length-1));
 const text=t('Page '+(number+1)+' of '+pages.length,'الصفحة '+(number+1)+' من '+pages.length);
 // A browser may keep the last successful image while its replacement downloads.
 // A fresh element prevents even a slow landscape file from inheriting the previous page.
 clearTimeout(pendingPreview);
 const pagePath=pages[number],attempt=previewRetries.get(pagePath)||0;
 const landscape=views.classList.contains('sx-landscape'),candidate=new Image(landscape?1390:810,landscape?983:1146);
 candidate.id='sx-page-img';candidate.alt=$('#sx-filetitle').textContent+' · '+text;
 if(document.activeElement===retry)preview.focus({preventScroll:true});
 preview.setAttribute('aria-busy','true');
 waiting.hidden=retry.hidden=true;
 notice.textContent='';
 function finish(ok){
   if(candidate!==image||!dialog.open||views.hidden||!root.isConnected)return;
   clearTimeout(pendingPreview);
   preview.setAttribute('aria-busy','false');
   // Some engines cache a decode failure. Retry only a local web asset,
   // with a counter that contains no case or visitor information.
   if(!ok&&pagePath.startsWith('/ss-sphere/assets/v/'))previewRetries.set(pagePath,attempt+1);
   candidate.hidden=!ok;
   waiting.hidden=retry.hidden=ok;
   $('span',waiting).hidden=!ok;
   notice.textContent=ok?'':t('Preview unavailable. The file can still be downloaded.','تعذّرت المعاينة. لا يزال بإمكانك تنزيل الملف.');
 }
 candidate.onload=()=>finish(candidate.naturalWidth>0);
 candidate.onerror=()=>finish(false);
 image.replaceWith(candidate);image=candidate;
 pendingPreview=setTimeout(()=>{
   if(candidate!==image||!dialog.open||views.hidden||!root.isConnected)return;
   $('span',waiting).hidden=false;waiting.hidden=false;
 },350);
 image.src=pagePath+(attempt?'?preview='+attempt:'');$('#sx-num').textContent=text;
 $('#sx-back').disabled=number===0;$('#sx-ahead').disabled=number===pages.length-1;
 $('#sx-back').hidden=$('#sx-ahead').hidden=pages.length===1;
 $('.sx-scroll',views).scrollTop=0;$('.sx-scroll',views).scrollLeft=0;
}
function useZoom(flag){
 zoom.setAttribute('aria-pressed',String(flag));
 views.classList.toggle('magnified',flag);
}
retry.onclick=()=>setImage(number);
zoom.onclick=()=>useZoom(!views.classList.contains('magnified'));
$('#sx-back').onclick=()=>setImage(number-1);
$('#sx-ahead').onclick=()=>setImage(number+1);
dialog.onkeydown=e=>{
 if(!views.hidden&&!views.classList.contains('magnified')&&['ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();setImage(number+((e.key==='ArrowLeft')===ar?1:-1));
 }
};
dialog.onclose=()=>{if(dialog.open)return;clearTimeout(pendingPreview);revision++;opener?.focus({preventScroll:true});entry.replaceChildren();opener=null;active=null};
leave.onclick=()=>dialog.close();
const fields=()=>all('[data-tag]',entry);
function keep(){
 const map=new Map();
 for(const el of fields())if(el.value)map.set(el.dataset.tag,el.tagName==='SELECT'?el.selectedIndex:el.value);
 if(map.size)answers.set(active.id,map);else answers.delete(active.id);
}
function askErase(open){
 ask.hidden=!open;
 if(open)$('#sx-keep').focus();else wipe.focus();
}
wipe.onclick=()=>askErase(true);
$('#sx-keep').onclick=()=>askErase(false);
$('#sx-erase').onclick=()=>{
 fields().forEach(el=>{el.value='';el.removeAttribute('aria-invalid')});keep();askErase(false);
 notice.textContent=t('This draft was cleared.','مُسحت المسودة.');
};
function openFile(source){
 revision++;
 opener=source;active=source.closest('.sx-detail');
 const edit=source.hasAttribute('data-draft');
 const tender=source.closest('.p17-doc');
 $('#sx-filetitle').textContent=source.dataset.title||$('h2',active).textContent;
 const blank=$('a.sx-get',tender||active).cloneNode(true);
 if(tender){const type=blank.querySelector('bdi');type.textContent=(tender.dataset.file==='e3'?t('Download blank Excel','نزّل مصنفًا فارغًا'):t('Download Word','نزّل ملف وورد'));type.removeAttribute('dir')}
 const land=tender?.dataset.file==='e3';
 views.classList.toggle('sx-landscape',land);
 $('#sx-empty-link').replaceChildren(blank);
 notice.textContent='';ask.hidden=true;
 views.hidden=edit;write.hidden=wipe.hidden=draft.hidden=!edit;
 write.disabled=false;
 if(edit){
   entry.replaceChildren($('template[data-editor]',active).content.cloneNode(true));
   const prev=answers.get(active.id);
   for(const el of fields()){
     if(el.tagName==='SELECT')el.selectedIndex=prev?.get(el.dataset.tag)||0;else el.value=prev?.get(el.dataset.tag)||'';
     el.oninput=()=>{keep();notice.textContent='';el.removeAttribute('aria-invalid');ask.hidden=true};
   }
 }else{
   pages=source.dataset.pages.split(' ');useZoom(false);setImage(0);
 }
 dialog.showModal();leave.focus({preventScroll:true});
 $('.sx-scroll',edit?draft:views).scrollTop=0;dialog.scrollTop=0;
}
write.onclick=async()=>{
 const pairs=new Map(),ver=revision;
 for(const el of fields()){
   let s=el.value.trim();
   el.removeAttribute('aria-invalid');
   if(!s)continue;
   if(el.inputMode==='numeric')s=s.replace(/[٠-٩۰-۹]/g,n=>String(n.charCodeAt(0)&15));
   if((el.inputMode==='numeric'&&(!/^\d{1,3}$/.test(s)||+s<1||+s>365))||el.validity.tooLong||/[\u0000-\u0008\u000b-\u001f\ufffe\uffff]/u.test(s)){
     const group=el.closest('details');if(group)group.open=true;
     notice.textContent=el.inputMode==='numeric'?t('Enter 1 to 365 whole working days.','أدخل عددًا صحيحًا من 1 إلى 365 يوم عمل.'):t('Check the highlighted value.','راجع القيمة المحددة.');
     el.setAttribute('aria-invalid','true');el.focus();return;
   }
   pairs.set(el.dataset.tag,el.inputMode==='numeric'?String(+s):s);
 }
 if(!pairs.size){
   notice.textContent=t('Enter at least one value or download the blank document.','أدخل قيمة واحدة على الأقل أو نزّل المستند الفارغ.');fields()[0].focus();return;
 }
 write.disabled=true;
 notice.textContent=t('Preparing your draft…','جارٍ إعداد المسودة…');
 try{
   const link=$('a.sx-get',active);
   const file=await wordDraft(link,active.dataset.code,pairs,active.dataset.sha);
   if(ver!==revision||!dialog.open)return;
   const dl=document.createElement('a'),url=URL.createObjectURL(file);
   dl.href=url;dl.download='DRAFT-'+link.download;dl.hidden=true;dialog.append(dl);dl.click();dl.remove();
   setTimeout(()=>URL.revokeObjectURL(url),30000);
   notice.textContent=t('Draft prepared. Check all entries and complete the remaining fields in Word.','أُعدّت المسودة. راجع المدخلات واستكمل الحقول المتبقية في وورد.');
 }catch{
   if(ver===revision)notice.textContent=t('Could not prepare the file. Your entries are still here. Retry or download a blank copy.','تعذّر إعداد الملف. مدخلاتك باقية هنا. أعد المحاولة أو نزّل نسخة فارغة.');
 }finally{if(ver===revision)write.disabled=false}
};
all('[data-draft], [data-pages]').forEach(button=>button.onclick=()=>openFile(button));
if(initial){
 search.value=initial.query;family.value=initial.family;
 const h=initial.hash;
 if(h&&document.getElementById(h.slice(1))){
   try{history.replaceState(null,'',h)}
   catch(err){if(err.name!=='SecurityError')throw err;pendingHash=h}
 }
}
$('.sx-skip-list').tabIndex=0;
expanded(false);show('',false);filter(false);
const targetHash=initial?.hash||location.hash;
if(targetHash)show(targetHash,false);
root.classList.add('sx-ready');
if(location.hash&&!initial)requestAnimationFrame(()=>show(location.hash,true));
transferLanguage(root,'templates',()=>({answers,query:search.value,family:family.value,hash:pendingHash||location.hash}),mountDesk,
 {anchor:'#sx-search',heading:'h1',scripts:['tools','previews','world','templates_desk'],navigation:[0,1,2]});
}
mountDesk();

})();
