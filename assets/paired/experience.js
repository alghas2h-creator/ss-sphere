/* Managed copy of assets/experience.js for paired pages. */
(window.SSLanguage?.init || (fn=>fn({listen:(target,...a)=>target?.addEventListener(...a),observe:(Observer,...a)=>new Observer(...a),later:(...a)=>setTimeout(...a)})))(lifetime=>{
(() => {
 'use strict';
 const ar=document.documentElement.dir==='rtl';
 const $=id=>document.getElementById(id);
 const t=(en,arabic)=>ar?arabic:en;
 const nav=$('nav'),groups=Array.from(nav.querySelectorAll('.drop6'));
 const collapse=(except=null)=>groups.forEach(row=>{if(row!==except)row.open=false;});
 groups.forEach(group=>group.addEventListener('toggle',()=>{if(group.open)collapse(group);}));
 // A touch often produces focusin before click. Closing an accordion then
 // moves the intended link out from under the finger and cancels navigation.
 lifetime.listen(document,'click',e=>collapse(e.target.closest('.drop6')));
 lifetime.listen(document,'focusin',e=>{
   if(nav.classList.contains('show') && nav.contains(e.target))return;
   collapse(e.target.closest('.drop6'));
 });
 // site.js handles Escape on the mobile menu when there is no open submenu.
 lifetime.listen(document,'keydown',e=>{
   if(e.key!=='Escape')return;
   const open=groups.find(g=>g.open);
   if(open){collapse();open.querySelector('summary').focus();}
 });
 const syncTop=()=>document.body.classList.toggle('scrolled6',window.scrollY>12);
 syncTop();lifetime.listen(window,'scroll',syncTop,{passive:true});
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window){
  const observer=lifetime.observe(IntersectionObserver,entries=>{
   for(const {target,isIntersecting,boundingClientRect} of entries){
    if(isIntersecting){
     if(boundingClientRect.top>window.innerHeight*.55)target.classList.add('reveal6');
     observer.unobserve(target);
    }
   }
  },{rootMargin:'0px 0px -5% 0px'});
  document.querySelectorAll('.decision6,.sim6,.offer6 .arch6,.studygrid,.essays5,.dispatch .wrap,.kit-foot,.journeys h2,.closing').forEach(el=>observer.observe(el));
 }
})();
// Keep the full wordmark at 180px on compact phones. Move one action into the menu.
(()=>{
 const saved=document.getElementById('saved-open'), nav=document.getElementById('nav'),search=document.getElementById('find-open');
 if(!saved||!nav||!search)return;
 const compact=matchMedia('(min-width:360px) and (max-width:26em)');
 const arrange=()=>{if(compact.matches)nav.append(saved);else search.after(saved);};
 arrange();lifetime.listen(compact,'change',arrange);
})();

});
