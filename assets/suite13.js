/* Preserve an explicit reading position across language switches. No user input is stored. */
(()=>{
 const page=document.body.dataset.page;
 if(!['hub','reading-access','learn','industries','value','playbooks'].includes(page))return;
 const sync=()=>{
  const id=location.hash.slice(1);
  const target=document.getElementById(id);
  if(!target||!target.closest('main'))return;
  if(target.matches('details'))target.open=true;
  document.querySelectorAll('a.language').forEach(link=>link.hash=id);
 };
 sync();
 window.addEventListener('hashchange',sync);
 if(page==='hub')document.querySelectorAll('.pathways13 details').forEach(d=>d.addEventListener('toggle',()=>{
  if(!d.open)return;
  document.querySelectorAll('a.language').forEach(link=>link.hash=d.id);
 }));
})();
