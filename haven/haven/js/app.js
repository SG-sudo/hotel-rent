(function(S){
  const u = S.u, $ = s => document.querySelector(s);
  const st = {dest:'',start:null,end:null,guests:1,type:'All',sort:'rec',availOnly:false};
  const calPop = $('#calPop'), guestPop = $('#guestPop');

  // setup
  $('#cities').innerHTML = [...new Set(S.listings.map(l=>l.city))].map(c=>`<option value="${c}">`).join('');
  $('#chips').innerHTML = ['All','Rooms','Suites','Cabins','Villas'].map(t=>`<button class="chip" type="button" aria-pressed="${t==='All'}">${t}</button>`).join('');

  const cal = S.Calendar(calPop,{months:2, onChange:s => {
    st.start = s.start; st.end = s.end; labels();
    if(s.end){ closePops(); update(); }
  }});

  function labels(){
    const set = (id,d) => { const b = $(id).querySelector('b'); b.textContent = d ? u.fmt(d) : 'Add date'; b.classList.toggle('set',!!d); };
    set('#btnIn',st.start); set('#btnOut',st.end);
    $('#btnGuests b').textContent = st.guests + (st.guests>1?' guests':' guest');
    $('#gOut').textContent = st.guests; $('#gMinus').disabled = st.guests<=1; $('#gPlus').disabled = st.guests>=10;
  }
  function closePops(){ calPop.hidden = guestPop.hidden = true; }
  function update(){
    const list = S.Listings.filter(st);
    S.Listings.render($('#grid'),list,st);
    $('#empty').hidden = list.length>0;
    $('#count').textContent = list.length + (list.length===1?' room':' rooms') + (st.start&&st.end ? `, ${u.fmt(st.start)} to ${u.fmt(st.end)}` : '');
  }

  // events
  ['#btnIn','#btnOut'].forEach(id => $(id).onclick = e => { e.stopPropagation(); guestPop.hidden = true; calPop.hidden = !calPop.hidden; });
  $('#btnGuests').onclick = e => { e.stopPropagation(); calPop.hidden = true; guestPop.hidden = !guestPop.hidden; };
  $('#gMinus').onclick = () => { st.guests--; labels(); update(); };
  $('#gPlus').onclick = () => { st.guests++; labels(); update(); };
  document.addEventListener('click', e => { if(!e.target.closest('.search')) closePops(); });
  document.addEventListener('keydown', e => { if(e.key==='Escape') closePops(); });
  $('#search').onsubmit = e => { e.preventDefault(); st.dest = $('#dest').value.trim(); closePops(); update(); };
  $('#dest').oninput = e => { st.dest = e.target.value.trim(); update(); };
  $('#chips').onclick = e => {
    const c = e.target.closest('.chip'); if(!c) return;
    st.type = c.textContent;
    document.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x===c));
    update();
  };
  $('#sort').onchange = e => { st.sort = e.target.value; update(); };
  $('#availOnly').onchange = e => { st.availOnly = e.target.checked; update(); };
  $('#reset').onclick = () => {
    Object.assign(st,{dest:'',start:null,end:null,guests:1,type:'All',availOnly:false});
    $('#dest').value = ''; $('#availOnly').checked = false; cal.set(null,null);
    document.querySelectorAll('.chip').forEach((x,i) => x.setAttribute('aria-pressed', i===0));
    labels(); update();
  };
  $('#grid').onclick = e => {
    const card = e.target.closest('.card'); if(!card) return;
    const id = +card.dataset.id, heart = e.target.closest('.heart');
    if(heart) heart.setAttribute('aria-pressed', S.Listings.toggleSave(id));
    else if(e.target.closest('.card-open')) S.Booking.open(S.listings.find(l=>l.id===id), st);
  };

  labels(); update();
})(window.Stay);
