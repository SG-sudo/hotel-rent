const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inr = n => '₹' + n.toLocaleString('en-IN');
const TYPES = ['All', ...new Set(LISTINGS.map(l => l.type))];
const state = { q:'', type:'All', guests:1, minRating:0, sort:'recommended', cin:'', cout:'', saved:new Set() };
const avg = l => l.reviews.reduce((a, r) => a + r.stars, 0) / l.reviews.length;
const from = l => Math.min(...l.rooms.map(r => r.price));
const nights = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const free = (room, a, b) => { for (let d = parse(a); iso(d) < b; d = addDays(d, 1)) if (room.booked.has(iso(d))) return false; return true; };
const stars = v => `<span class="stars" aria-label="${v.toFixed(1)} out of 5">${'★'.repeat(Math.round(v))}${'☆'.repeat(5 - Math.round(v))}</span>`;
const ph = label => `<div class="ph" role="img" aria-label="${label}"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 9"/></svg><span>Photo placeholder</span></div>`;

function filtered() {
  const q = state.q.trim().toLowerCase();
  let r = LISTINGS.filter(l =>
    (!q || [l.title, l.place, l.type, ...l.amenities].join(' ').toLowerCase().includes(q)) &&
    (state.type === 'All' || l.type === state.type) && l.guests >= state.guests && avg(l) >= state.minRating &&
    (!(state.cin && state.cout && state.cin < state.cout) || l.rooms.some(rm => free(rm, state.cin, state.cout))));
  const s = { rating:(a,b)=>avg(b)-avg(a), low:(a,b)=>from(a)-from(b), high:(a,b)=>from(b)-from(a) }[state.sort];
  return s ? r.sort(s) : r;
}

function renderGrid() {
  const r = filtered();
  $('#count').textContent = r.length ? `${r.length} stay${r.length > 1 ? 's' : ''}${state.cin && state.cout ? ' open for your dates' : ''}` : '';
  $('#grid').innerHTML = r.length ? r.map(l => `
    <article class="card">
      <button class="heart ${state.saved.has(l.id) ? 'on' : ''}" data-save="${l.id}" aria-pressed="${state.saved.has(l.id)}" aria-label="Save ${esc(l.title)}">♥</button>
      <a href="#stay-${l.id}" data-open="${l.id}">${ph('Photo of ' + esc(l.title))}
      <div class="row"><h3>${esc(l.title)}</h3><span class="rate">★ ${avg(l).toFixed(1)}</span></div>
      <p class="muted">${esc(l.place)} · ${l.guests} guests</p>
      <p><b>${inr(from(l))}</b> <span class="muted">/ night</span></p></a>
    </article>`).join('') :
    `<div class="empty"><h3>No stays match yet</h3><p>Try clearing the dates, lowering the rating filter, or searching a broader place.</p><button class="btn" id="reset">Clear filters</button></div>`;
}

function renderChips() {
  $('#chips').innerHTML = TYPES.map(t => `<button class="chip ${t === state.type ? 'on' : ''}" aria-pressed="${t === state.type}" data-t="${t}">${t}</button>`).join('');
}

function openDetail(id) {
  const l = LISTINGS.find(x => x.id === id), dlg = $('#detail');
  let room = l.rooms[0], cal;
  const dist = [5,4,3,2,1].map(n => { const c = l.reviews.filter(r => r.stars === n).length; return `<div class="dist"><span>${n}</span><i><b style="width:${c / l.reviews.length * 100}%"></b></i><span>${c}</span></div>`; }).join('');
  dlg.innerHTML = `
    <button class="x" aria-label="Close" data-close>×</button>
    <div class="gallery">${ph('Main photo')}${ph('Photo 2')}${ph('Photo 3')}</div>
    <div class="cols">
      <div>
        <h2>${esc(l.title)}</h2>
        <p class="muted">${esc(l.place)} · ${l.guests} guests · <span id="avgTxt">${stars(avg(l))} ${avg(l).toFixed(1)} (${l.reviews.length} reviews)</span></p>
        <p>${esc(l.about)}</p>
        <h3>What's included</h3>
        <ul class="tags">${l.amenities.map(a => `<li>${esc(a)}</li>`).join('')}</ul>
        <h3>Rooms</h3>
        <div id="rooms" class="rooms"></div>
        <h3>Pick your dates</h3>
        <div id="cal"></div>
        <h3>Ratings and reviews</h3>
        <div class="rv"><div class="big"><b id="bigAvg">${avg(l).toFixed(1)}</b><span class="muted">out of 5</span></div><div id="dist">${dist}</div></div>
        <div id="reviews"></div>
        <form id="rform" class="rform">
          <fieldset><legend>Rate your stay</legend>
            <div class="pick">${[5,4,3,2,1].map(n => `<input type="radio" name="s" id="s${n}" value="${n}" required><label for="s${n}" title="${n} stars">★</label>`).join('')}</div>
          </fieldset>
          <input name="n" placeholder="Your name" required maxlength="30">
          <textarea name="t" placeholder="What was it like?" required maxlength="300"></textarea>
          <button class="btn alt">Post review</button>
        </form>
      </div>
      <aside class="book">
        <p><b class="price" id="pp"></b> <span class="muted">/ night</span></p>
        <div class="dates"><div><small>Check-in</small><span id="bin">Add date</span></div><div><small>Check-out</small><span id="bout">Add date</span></div></div>
        <button class="btn" id="reserve" disabled>Choose dates</button>
        <div id="sum" class="sum"></div>
        <p class="muted" id="msg" aria-live="polite"></p>
      </aside>
    </div>`;
  const sel = () => {
    const a = cal.start, b = cal.end;
    $('#bin').textContent = a || 'Add date'; $('#bout').textContent = b || 'Add date';
    $('#pp').textContent = inr(room.price);
    const ok = a && b; $('#reserve').disabled = !ok; $('#reserve').textContent = ok ? 'Reserve' : 'Choose dates';
    if (ok) { const n = nights(a, b), sub = n * room.price, fee = Math.round(sub * .08);
      $('#sum').innerHTML = `<div><span>${inr(room.price)} × ${n} night${n > 1 ? 's' : ''}</span><span>${inr(sub)}</span></div><div><span>Service fee</span><span>${inr(fee)}</span></div><div class="tot"><span>Total</span><span>${inr(sub + fee)}</span></div>`;
    } else $('#sum').innerHTML = '';
    drawRooms();
  };
  const drawRooms = () => {
    const a = cal && cal.start, b = cal && cal.end;
    $('#rooms').innerHTML = l.rooms.map((r, i) => {
      const st = a && b ? (free(r, a, b) ? '<em class="ok">Available</em>' : '<em class="no">Booked on these dates</em>') : '<em class="muted">Select dates to check</em>';
      return `<label class="room ${r === room ? 'on' : ''}"><input type="radio" name="room" value="${i}" ${r === room ? 'checked' : ''}><span><b>${esc(r.name)}</b><br><small class="muted">${esc(r.beds)}</small></span><span class="rp">${inr(r.price)}<br>${st}</span></label>`;
    }).join('');
  };
  const drawReviews = () => {
    $('#reviews').innerHTML = l.reviews.map(r => `<div class="rev"><b>${esc(r.name)}</b> <span class="muted">${esc(r.date)}</span><br>${stars(r.stars)}<p>${esc(r.text)}</p></div>`).join('');
    $('#avgTxt').innerHTML = `${stars(avg(l))} ${avg(l).toFixed(1)} (${l.reviews.length} reviews)`; $('#bigAvg').textContent = avg(l).toFixed(1);
    $('#dist').innerHTML = [5,4,3,2,1].map(n => { const c = l.reviews.filter(r => r.stars === n).length; return `<div class="dist"><span>${n}</span><i><b style="width:${c / l.reviews.length * 100}%"></b></i><span>${c}</span></div>`; }).join('');
    renderGrid();
  };
  cal = new Calendar($('#cal'), { booked: room.booked, onChange: sel });
  cal.setRange(state.cin, state.cout);
  $('#rooms').onchange = e => { room = l.rooms[+e.target.value]; cal.setBooked(room.booked); sel(); };
  $('#reserve').onclick = () => {
    for (let d = parse(cal.start); iso(d) < cal.end; d = addDays(d, 1)) room.booked.add(iso(d));
    $('#msg').textContent = `Reserved ${room.name}, ${cal.start} to ${cal.end}. Demo only: no payment taken.`;
    cal.clear(); cal.setBooked(room.booked); sel(); renderGrid();
  };
  $('#rform').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target);
    l.reviews.unshift({ name: f.get('n'), stars: +f.get('s'), text: f.get('t'), date: new Date().toLocaleString('en', { month: 'short', year: 'numeric' }) });
    e.target.reset(); drawReviews(); };
  dlg.onclick = e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); };
  dlg.onclose = () => history.replaceState(null, '', location.pathname);
  sel(); drawReviews(); dlg.showModal(); dlg.scrollTop = 0;
}

$('#search').onsubmit = e => { e.preventDefault(); state.q = $('#q').value; state.cin = $('#cin').value; state.cout = $('#cout').value; state.guests = Math.max(1, +$('#guests').value || 1); renderGrid(); };
$('#q').oninput = e => { state.q = e.target.value; renderGrid(); };
$('#minRating').onchange = e => { state.minRating = +e.target.value; renderGrid(); };
$('#sort').onchange = e => { state.sort = e.target.value; renderGrid(); };
$('#chips').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { state.type = b.dataset.t; renderChips(); renderGrid(); } };
$('#grid').onclick = e => {
  const h = e.target.closest('[data-save]'), o = e.target.closest('[data-open]');
  if (h) { const id = +h.dataset.save; state.saved.has(id) ? state.saved.delete(id) : state.saved.add(id); renderGrid(); }
  else if (o) { e.preventDefault(); openDetail(+o.dataset.open); }
  else if (e.target.id === 'reset') { Object.assign(state, { q:'', type:'All', guests:1, minRating:0, cin:'', cout:'' }); ['q','cin','cout'].forEach(i => $('#' + i).value = ''); $('#guests').value = 1; $('#minRating').value = 0; renderChips(); renderGrid(); }
};
const todayIso = iso(new Date()); $('#cin').min = $('#cout').min = todayIso;
renderChips(); renderGrid();
