window.Stay = window.Stay || {};
Stay.u = {
  today(){ const d = new Date(); d.setHours(0,0,0,0); return d; },
  addDays(d,n){ const x = new Date(d); x.setDate(x.getDate()+n); return x; },
  fmt(d){ return d.toLocaleDateString('en-US',{month:'short',day:'numeric'}); },
  nights(a,b){ return Math.round((b-a)/864e5); },
  money(n){ return '$' + n.toLocaleString('en-US'); },
  el(tag,cls,html){ const e = document.createElement(tag); if(cls) e.className = cls; if(html!=null) e.innerHTML = html; return e; }
};
