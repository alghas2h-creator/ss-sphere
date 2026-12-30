/* The links still open their complete PDFs if the dialog API is unavailable. */
(() => {
  'use strict';
  const dialog=document.getElementById('file-preview6');
  if(!dialog||typeof dialog.showModal!=='function')return;
  const img=dialog.querySelector('img'),title=dialog.querySelector('h2'),pdf=dialog.querySelector('a.pdf6');
  const file=dialog.querySelector('a.download6'),close=dialog.querySelector('button');
  const ar=document.documentElement.lang==='ar';
  const text=dialog.querySelector('p'),info=dialog.querySelector('.info6');
  const t=(en,arabic)=>ar?arabic:en;
  document.querySelectorAll('a.view-pdf6').forEach(link=>{
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click',e=>{
      if(e.button||e.metaKey||e.altKey||e.ctrlKey||e.shiftKey)return;
      const card=link.closest('.tpl'),download=card.querySelector('a[download]');
      if(!download)return;
      e.preventDefault();
      title.textContent=card.querySelector('h2').textContent;
      pdf.href=link.href;file.href=download.href;
      text.textContent=card.querySelector('p').textContent;
      const format=download.pathname.split('.').pop().toUpperCase();
      info.textContent=format==='XLSX'?t('Read-only preview. Use Excel to recalculate the example.','هذه معاينة للقراءة فقط. استخدم إكسل لإعادة حساب المثال.'):t('Preview of the first page. Open the PDF to read all pages.','معاينة الصفحة الأولى. افتح ملف PDF لقراءة جميع الصفحات.');
      file.textContent=t('Download ','تنزيل ')+format;
      img.hidden=false;img.alt=t('First page · ','الصفحة الأولى · ')+title.textContent;
      img.onerror=()=>{img.hidden=true;info.textContent=t('Open the PDF to view this template.','افتح ملف PDF لعرض النموذج.');};
      img.src=link.pathname.replace(/\.pdf$/,'.webp');
      dialog.showModal();dialog.scrollTop=0;close.focus({preventScroll:true});
    });
  });
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const b=dialog.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
  });
  document.addEventListener('keydown',e=>{
    if(dialog.open&&(e.metaKey||e.ctrlKey)&&!e.isComposing&&!e.altKey&&(e.key.toLowerCase()==='k'||e.code==='KeyK'))dialog.close();
  },true);
})();
