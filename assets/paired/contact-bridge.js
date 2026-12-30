/* The two document versions are ordinary crawlable URLs. On same-tab language
 * activation only, request the other public page and rebind its local behavior.
 * Visitor values move directly between form controls, never through a URL,
 * browser store, document string, network payload or history state object. */
(() => {
  'use strict';
  const route = document.body.dataset.page;
  if (!/^(assessment|lab|staffing|calculators|contact|careers|cases|renewal-memo|decision|workbench)$/.test(route)) return;
  const modules = [];
  const fields = 'main input,main textarea,main select';
  const head = 'meta[name="description"],meta[property],meta[name^="twitter:"],link[rel="canonical"],link[rel="alternate"],script[type="application/ld+json"]';
  let pending;
  function makeScope(paired) {
    const aborter = new AbortController(), signal = aborter.signal;
    return {
      paired,
      listen(target,type,listener,opts) {
        if (!target) return;
        if (paired && type === 'DOMContentLoaded') {
          listener(new Event(type));
          return;
        }
        target.addEventListener(type,listener,{...(typeof opts==='boolean'?{capture:opts}:opts),signal});
      },
      observe(Observer,...args) {
        const watcher = new Observer(...args);
        signal.addEventListener('abort',()=>watcher.disconnect(),{once:true});
        return watcher;
      },
      later(callback,delay,...args) {
        return setTimeout(()=>{if(!signal.aborted) callback(...args);},delay);
      },
      close(){aborter.abort();}
    };
  }
  let active = makeScope(false);
  window.SSLanguage = Object.freeze({init(setup){ modules.push(setup); setup(active); }});

  function moveValues(oldPage,newPage) {
    const from = Array.from(oldPage.querySelectorAll(fields));
    const to = Array.from(newPage.querySelectorAll(fields));
    const hidden = active.manual?.() || {};
    if (from.length !== to.length) throw new Error('Control mismatch');
    from.forEach((source,i)=>{
      const target = source.id ? newPage.getElementById(source.id) : to[i];
      if (!target || source.id!==target.id || source.type!==target.type || source.nodeName!==target.nodeName)
        throw new Error('Control mismatch');
      if (source.type==='checkbox' || source.type==='radio') target.checked=source.checked;
      else if (source.nodeName==='SELECT') {
        target.value=source.value;
        if (source.value!==target.value) throw new Error('Option unavailable');
      } else if (Object.hasOwn(hidden,source.id)) target.value=hidden[source.id];
      else if (source.value!==source.defaultValue || source.type==='textarea') target.value=source.value;
    });
    const disclosures=[...oldPage.querySelectorAll('main details')];
    newPage.querySelectorAll('main details').forEach((d,i)=>{
      const orig=d.id?oldPage.getElementById(d.id):disclosures[i];
      if (orig) d.open=orig.open;
    });
  }

  async function change(link) {
    const language=document.documentElement.lang==='ar'?'en':'ar';
    const path=(language==='ar'?'/ss-sphere/ar/':'/ss-sphere/')+route+'/';
    const request=new AbortController();
    pending=request;
    const deadline=setTimeout(()=>request.abort(),12000);
    link.setAttribute('aria-busy','true');
    try {
      // Never fetch the original link's search string or any input-derived URL.
      const response=await fetch(path,{mode:'same-origin',redirect:'error',referrerPolicy:'no-referrer',signal:request.signal});
      if (!response.ok) throw new Error('Language page unavailable');
      const page=new DOMParser().parseFromString(await response.text(),'text/html');
      if (request.signal.aborted || !link.isConnected) return;
      if (page.documentElement.lang!==language || page.body.dataset.page!==route ||
          !page.querySelector('main') || !page.querySelector('a.language') ||
          page.querySelector('base,body iframe,body object,body embed')) throw new Error('Unexpected page');
      page.body.querySelectorAll('script').forEach(node=>node.remove());
      const fragment=(link.hash||'').slice(1);
      const hash=/^[a-z][a-z0-9-]*$/.test(fragment) && page.getElementById(fragment)?'#'+fragment:'';
      const result = document.getElementById('feedback')?.dataset.state;
      const publication = active.getPublication?.();
      const widget=route==='decision'?'decision':route==='workbench'?'tools':null;
      const app=widget&&(widget==='decision'?window.SSDecision:window.SSTools);
      const host=widget&&document.getElementById(widget);
      if(widget){
        if(!host || !page.getElementById(widget) || typeof app?.setLanguage!=='function')
          throw new Error('Language component unavailable');
      }else moveValues(document,page);
      const oldY=window.scrollY;
      const anchor=[...document.querySelectorAll('main [id]')].find(el=>{
        const box=el.getBoundingClientRect();
        return box.top>=48 && box.top<innerHeight && box.height>0 && page.getElementById(el.id);
      });
      const anchorTop=anchor?.getBoundingClientRect().top;
      // Only public route and section markers can enter browser history.
      history.replaceState(null,'',path+hash);
      active.close();
      active=makeScope(true);
      active.publication=publication;
      document.documentElement.lang=language;
      document.documentElement.dir=language==='ar'?'rtl':'ltr';
      document.title=page.title;
      document.head.querySelectorAll(head).forEach(el=>el.remove());
      document.head.append(...page.head.querySelectorAll(head));
      if(widget) page.getElementById(widget).replaceWith(host);
      document.body.replaceWith(page.body);
      if(widget)app.setLanguage(language);
      modules.forEach(init=>init(active));
      if(result) active.showInquiryStatus?.(result);
      const focusTarget=link.id==='ssd-lang'?document.getElementById('ssd-lang'):document.querySelector('a.language:not([hidden])');
      if(focusTarget) focusTarget.focus({preventScroll:true});
      requestAnimationFrame(()=>{
        const current=anchor&&document.getElementById(anchor.id);
        const y=oldY<50?0:current&&current.getClientRects().length?window.scrollY+current.getBoundingClientRect().top-anchorTop:oldY;
        window.scrollTo({top:y,behavior:'instant'});
      });
    } catch (err) {
      if (!link.isConnected) throw err;
      let msg=document.getElementById('lang-retry');
      if(!msg){
        msg=document.createElement('span'); msg.id='lang-retry'; msg.setAttribute('role','alert');
        link.after(msg);
      }
      msg.textContent = document.documentElement.lang==='ar'
        ?'تعذّر تغيير اللغة. احتفظنا بمدخلاتك. حاول مرة أخرى.'
        :'Could not switch languages. Your entries are still here. Try again.';
    } finally {
      clearTimeout(deadline);
      link.removeAttribute('aria-busy');
      if (request===pending) pending=null;
    }
  }
  window.addEventListener('pagehide',()=>pending?.abort());
  document.addEventListener('click',e=>{
    const link=e.target.closest('a.language,#ssd-lang');
    if(!link || e.defaultPrevented || e.button!==0 || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey ||
       (link.target && link.target!=='_self') || (link.id!=='ssd-lang'&&link.origin!==location.origin)) return;
    if(!/^https?:$/.test(location.protocol))return;
    e.preventDefault(); e.stopPropagation();
    if(!pending && !document.querySelector('#inquiry[aria-busy=true]')) change(link);
  },true);
})();
