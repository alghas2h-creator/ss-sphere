/* Keep all inquiry details on the device until a visitor chooses a mail app. */
function sphereDraft(data, title, mail, ar) {
  const value = raw => (raw || '').trim().replace(/[\r\n]+/g,' ');
  const subject = 'Strategic Sourcing Sphere | '+value(title);
  const text = [(ar?'الاسم':'Name')+' · '+value(data.name),
    (ar?'البريد الإلكتروني':'Email')+' · '+value(data.email),
    ...(value(data.organization)?[(ar?'الجهة':'Organization')+' · '+value(data.organization)]:[]),
    '', data.message.replace(/\r?\n/g,'\r\n')].join('\r\n');
  // An incomplete pasted UTF-16 pair should not interrupt live feedback.
  const encode=s=>encodeURIComponent(s.replace(/[\uD800-\uDFFF]/gu,'\uFFFD'));
  const href = 'mailto:'+mail+'?subject='+encode(subject)+'&body='+encode(text);
  return {to:mail,subject,text,href};
}
if(typeof module!=='undefined' && module.exports)module.exports=sphereDraft;
