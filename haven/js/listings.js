(function(S){
  const u = S.u, saved = new Set();
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-5 4 4 3-3 4 4"/></svg>';
  S.ICON = ICON;
  S.Listings = {
    filter(st){
      let r = S.listings.filter(l =>
        (st.type==='All' || l.type===st.type) && l.guests>=st.guests &&
        (!st.dest || (l.city+' '+l.title).toLowerCase().includes(st.dest.toLowerCase())) &&
        (!st.availOnly || !st.start || !st.end || S.isOpen(l,st.start,st.end)));
      const by = {low:(a,b)=>a.price-b.price, high:(a,b)=>b.price-a.price, rate:(a,b)=>b.rating-a.rating};
      return by[st.sort] ? r.sort(by[st.sort]) : r;
    },
    status(l,st){
      if(st.start && st.end) return S.isOpen(l,st.start,st.end)
        ? ['Open for your dates','']
        : ['Booked on your dates','no'];
      return [S.freeNights(l)+' of the next 30 nights open','mid'];
    },
    render(grid,list,st){
      grid.innerHTML = list.map(l => {
        const [txt,cls] = this.status(l,st);
        return `<article class="card" data-id="${l.id}">
          <div class="ph" role="img" aria-label="Photo placeholder for ${l.title}">${ICON}<span>Photo placeholder</span>
            <button class="heart" type="button" aria-label="Save ${l.title}" aria-pressed="${saved.has(l.id)}">♥</button></div>
          <div class="card-body">
            <div class="row"><h3><button class="card-open" type="button">${l.title}</button></h3><span class="rating">★ ${l.rating.toFixed(2)}</span></div>
            <p class="muted">${l.city}</p>
            <p class="muted">${l.guests} guests, ${l.bedrooms} bedroom${l.bedrooms>1?'s':''}, ${l.beds} bed${l.beds>1?'s':''}</p>
            <p class="price"><b>${u.money(l.price)}</b> a night</p>
            <span class="badge ${cls}">${txt}</span>
          </div></article>`;
      }).join('');
    },
    toggleSave(id){ saved.has(id) ? saved.delete(id) : saved.add(id); return saved.has(id); }
  };
})(window.Stay);
