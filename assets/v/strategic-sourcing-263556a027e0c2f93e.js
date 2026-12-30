(()=>{
"use strict";
const $=id=>document.getElementById("sp-"+id);
const app=$("test"), ar=document.documentElement.lang==="ar", t=(e,a)=>ar?a:e;
const fields=[...app.querySelectorAll("input")];
const fmt=n=>n.toLocaleString(ar?"ar-SA-u-nu-latn":"en-US",{maximumFractionDigits:2});
const cash=n=>t("SAR "+fmt(n),fmt(n)+" ريال");
function draw(){
  let error="";
  const vals=fields.map(x=>{
    const s=x.value.trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776));
    const n=Number(s.replace(/[,٬]/g,""));
    const ok=/^(?:\d+|\d{1,3}(?:[,٬]\d{3})+)$/.test(s)&&n>=Number(x.dataset.lo)&&n<=Number(x.dataset.hi);
    x.setAttribute("aria-invalid",String(!ok));
    const label=x.parentElement.firstChild.nodeValue;
    if(!ok&&!error)error=label+t(" must be a whole number from ","، أدخل عددًا صحيحًا من ")+fmt(+x.dataset.lo)+t(" to "," إلى ")+fmt(+x.dataset.hi)+".";
    return n;
  });
  const [units,pct,delta,fee,rate,hours]=vals, b=Math.round(units*pct/100);
  if(!error&&(!b||b===units)){error=t("Choose enough volume for at least one whole unit per supplier.","عدّل الكمية أو الحصة بحيث يحصل كل مورّد على وحدة واحدة على الأقل.");fields[0].setAttribute("aria-invalid","true");}
  $("err").textContent=error;
  $("result").hidden=!!error;
  if(error)return;
  const cost=b*delta+fee,avoid=hours*rate,net=avoid-cost;
  $("pct").textContent=fmt(pct)+"%";
  $("arc").setAttribute("stroke-dasharray",pct+" "+(100-pct));
  $("parts").textContent=t("Units at B · ","كمية المورّد الثاني · ")+fmt(b);
  $("cost").textContent=cash(cost);
  $("avoid").textContent=cash(avoid);
  const approx=(cost*100)%rate!==0;
  $("hours").textContent=(cost>rate*8760?t("Over one year","أكثر من سنة"):cost&&cost*100<rate?"< 0.01":(approx?"≈ ":"")+fmt(cost/rate));
  $("net").dataset.sign=net<0?"loss":"gain";
  $("net").textContent=net===0?t("Break-even","تعادل التكلفتين"):(net>0?t("Net benefit · ","منفعة صافية · "):t("Net cost · ","تكلفة صافية · "))+cash(Math.abs(net));
}
app.addEventListener("input",draw);
$("reset").addEventListener("click",()=>{fields.forEach(x=>x.value=x.defaultValue);draw()});
draw();app.hidden=false;
})();