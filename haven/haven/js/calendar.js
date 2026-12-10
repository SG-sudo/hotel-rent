(function(S){
  const u = S.u, WD = ['Su','Mo','Tu','We','Th','Fr','Sa'];
  /* Range calendar. o: {start,end,months,isBlocked(date),onChange({start,end})} */
  S.Calendar = function(root,o){
    const t = u.today(), blocked = o.isBlocked || (() => false), months = o.months || 1;
    const sel = {start:o.start||null, end:o.end||null};
    let view = new Date((sel.start||t).getFullYear(), (sel.start||t).getMonth(), 1);
    const free = (a,b) => { for(let d=a; d<b; d=u.addDays(d,1)) if(blocked(d)) return false; return true; };
    const pickable = d => d>=t && (sel.start && !sel.end && d>sel.start ? free(sel.start,d) : !blocked(d));
    function pick(d){
      if(!sel.start || sel.end || d<=sel.start){ sel.start = d; sel.end = null; } else sel.end = d;
      render(); o.onChange && o.onChange({start:sel.start,end:sel.end});
    }
    function month(first){
      const box = u.el('div','cal-month'), g = u.el('div','cal-grid');
      box.append(u.el('h3',null,first.toLocaleDateString('en-US',{month:'long',year:'numeric'})));
      WD.forEach(w => g.append(u.el('span','cal-wd',w)));
      for(let i=0;i<first.getDay();i++) g.append(u.el('span'));
      const n = new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
      for(let i=1;i<=n;i++){
        const d = new Date(first.getFullYear(),first.getMonth(),i), b = u.el('button','cal-day',i), ok = pickable(d);
        b.type = 'button'; b.disabled = !ok;
        if(!ok && d>=t && blocked(d)) b.classList.add('is-booked');
        if((sel.start && +d===+sel.start) || (sel.end && +d===+sel.end)) b.classList.add('is-edge');
        if(sel.start && sel.end && d>sel.start && d<sel.end) b.classList.add('is-in');
        b.setAttribute('aria-label', d.toDateString() + (blocked(d) ? ', booked' : ''));
        b.onclick = () => pick(d);
        g.append(b);
      }
      box.append(g); return box;
    }
    function render(){
      root.innerHTML = '';
      const head = u.el('div','cal-head'), wrap = u.el('div','cal-months');
      const prev = u.el('button','cal-nav','‹'), next = u.el('button','cal-nav','›');
      prev.type = next.type = 'button'; prev.setAttribute('aria-label','Previous month'); next.setAttribute('aria-label','Next month');
      prev.disabled = view <= new Date(t.getFullYear(),t.getMonth(),1);
      prev.onclick = () => { view = new Date(view.getFullYear(),view.getMonth()-1,1); render(); };
      next.onclick = () => { view = new Date(view.getFullYear(),view.getMonth()+1,1); render(); };
      head.append(prev,next);
      for(let i=0;i<months;i++) wrap.append(month(new Date(view.getFullYear(),view.getMonth()+i,1)));
      root.append(head,wrap);
    }
    render();
    return {get:() => ({...sel}), set(s,e){ sel.start = s; sel.end = e; render(); }};
  };
})(window.Stay);
