(function(S){
  const u = S.u, dlg = document.getElementById('detail');
  const TIMES = ['14:00','15:00','16:00','17:00','18:00','19:00','20:00','21:00','22:00'];
  S.Booking = {
    open(l, st){
      const b = {start:st.start, end:st.end, guests:Math.min(st.guests,l.guests), time:'15:00'};
      dlg.innerHTML = `<div class="dlg">
        <div class="dlg-head"><div><h2>${l.title}</h2><p class="muted">★ ${l.rating.toFixed(2)} from ${l.reviews} reviews, ${l.city}</p></div>
          <button class="icon-btn" type="button" data-close aria-label="Close room details">×</button></div>
        <div class="gallery">${[0,1,2,3,4].map(i=>`<div class="ph" role="img" aria-label="Photo placeholder ${i+1}">${i?'':S.ICON+'<span>Photo placeholder</span>'}</div>`).join('')}</div>
        <div class="dlg-grid">
          <div class="dlg-main">
            <h3>Room details</h3>
            <p>${l.blurb}</p>
            <dl class="specs">
              <div><dt>Sleeps</dt><dd>${l.guests}</dd></div><div><dt>Bedrooms</dt><dd>${l.bedrooms}</dd></div>
              <div><dt>Beds</dt><dd>${l.beds}</dd></div><div><dt>Bathrooms</dt><dd>${l.baths}</dd></div>
              <div><dt>Size</dt><dd>${l.size} m²</dd></div></dl>
            <h3>What this room offers</h3>
            <ul class="amen">${l.amen.map(a=>`<li>${a}</li>`).join('')}</ul>
            <h3>Availability</h3>
            <p class="muted" style="margin-bottom:10px">Pick your check-in and check-out dates. Crossed-out dates are booked.</p>
            <div id="dlgCal"></div>
            <div class="legend"><span><i style="background:var(--lagoon)"></i>Your stay</span><span><i style="background:var(--mist)"></i>Nights in between</span><span><s>12</s> Booked</span></div>
          </div>
          <aside class="book-card" id="bookCard"></aside>
        </div></div>`;
      const card = dlg.querySelector('#bookCard');
      const cal = S.Calendar(dlg.querySelector('#dlgCal'),{
        start:b.start, end:b.end, months:2, isBlocked:d => S.isBlocked(l,d),
        onChange:s => { b.start = s.start; b.end = s.end; paint(); }
      });
      function paint(){
        const n = b.start && b.end ? u.nights(b.start,b.end) : 0, sub = n*l.price, clean = n ? 35 : 0, fee = Math.round(sub*.1);
        card.innerHTML = `<p><span class="big">${u.money(l.price)}</span> a night</p>
          <div class="dates"><div><small>Check-in</small>${b.start?u.fmt(b.start):'Add date'}</div><div><small>Check-out</small>${b.end?u.fmt(b.end):'Add date'}</div></div>
          <label class="sel">Check-in time<select id="bTime">${TIMES.map(t=>`<option ${t===b.time?'selected':''}>${t}</option>`).join('')}</select></label>
          <label class="sel">Guests<select id="bGuests">${Array.from({length:l.guests},(_,i)=>`<option value="${i+1}" ${i+1===b.guests?'selected':''}>${i+1} guest${i?'s':''}</option>`).join('')}</select></label>
          <button class="btn" id="reserve" type="button" ${n?'':'disabled'}>Reserve</button>
          <p class="hint">${n?'You won’t be charged yet':'Select check-in and check-out dates'}</p>
          ${n?`<div class="lines"><div><span>${u.money(l.price)} × ${n} night${n>1?'s':''}</span><span>${u.money(sub)}</span></div>
            <div><span>Cleaning fee</span><span>${u.money(clean)}</span></div><div><span>Service fee</span><span>${u.money(fee)}</span></div>
            <div class="total"><span>Total</span><span>${u.money(sub+clean+fee)}</span></div></div>`:''}`;
        card.querySelector('#bTime').onchange = e => b.time = e.target.value;
        card.querySelector('#bGuests').onchange = e => b.guests = +e.target.value;
        card.querySelector('#reserve').onclick = () => {
          card.innerHTML = `<div class="done"><h3>Request sent</h3>
            <p>${l.title}, ${u.fmt(b.start)} to ${u.fmt(b.end)}.<br>Check-in from ${b.time}, ${b.guests} guest${b.guests>1?'s':''}.</p>
            <p class="hint">${u.money(sub+clean+fee)} total. Demo only, no payment taken.</p>
            <button class="btn" type="button" data-close>Done</button></div>`;
        };
      }
      paint();
      dlg.showModal();
    }
  };
  dlg.addEventListener('click', e => { if(e.target===dlg || e.target.closest('[data-close]')) dlg.close(); });
})(window.Stay);
