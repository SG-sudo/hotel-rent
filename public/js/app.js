// StayFinder Application Logic & Admin Panel Lead API
// Escapes admin-editable text before it goes into innerHTML.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const state = {
  searchQuery: '',
  category: 'all',
  guests: 2,
  maxPrice: SITE.priceMax,
  minBedrooms: 0,
  guestFavoriteOnly: false,
  selectedAmenities: new Set(),
  showTotalBeforeTax: false,
  wishlist: new Set(JSON.parse(localStorage.getItem('stayfinder_wishlist') || '[]')),
  checkIn: null,
  checkOut: null,
  nights: 0,
  activeProperty: null
};

// Backend client (Vercel serverless functions + Redis)
async function apiRequest(path, options = {}) {
  let res;
  try {
    res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...options });
  } catch {
    throw { message: 'You appear to be offline. Check your connection and try again.' };
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw { message: data.error || 'Something went wrong. Please try again.', fields: data.fields, status: res.status };
  return data;
}

window.StayFinderAPI = {
  submitEnquiry: (payload) => apiRequest('/api/enquiries', { method: 'POST', body: JSON.stringify(payload) }),
  createBooking: (payload) => apiRequest('/api/bookings', { method: 'POST', body: JSON.stringify(payload) }),
  async loadContent() {
    try {
      const { content } = await apiRequest('/api/content');
      if (content) applyContent(content);
    } catch (err) {
      console.warn('Could not load admin content, using built-in content:', err.message || err);
    }
  },
  async refreshAvailability() {
    try {
      const { blocked } = await apiRequest('/api/availability');
      window.REMOTE_BLOCKED = blocked;
      renderListings();
    } catch (err) {
      console.warn('Availability refresh failed, using last known dates:', err.message || err);
    }
  }
};

function showToast(message, icon = 'ph-check-circle') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = 'flex items-center gap-2.5 bg-stone-900 text-white text-xs sm:text-sm font-medium px-4 py-3 rounded-2xl shadow-xl border border-stone-700/70 modal-animate';
  toast.innerHTML = `<i class="ph-fill ${icon} text-olive-200 text-lg shrink-0"></i><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'all 0.25s ease';
    setTimeout(() => toast.remove(), 260);
  }, 3200);
}

function buildWhatsAppUrl(text) {
  return `https://wa.me/${SITE.whatsappPhone}?text=${encodeURIComponent(text)}`;
}

// Render Category Ribbon
function renderCategories() {
  const ribbon = document.getElementById('category-ribbon');
  ribbon.innerHTML = CATEGORIES.map(cat => {
    const active = state.category === cat.id;
    return `
      <button type="button" data-cat="${cat.id}"
        class="flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap border transition shrink-0 ${
          active
            ? 'bg-olive-600 text-white border-olive-600 shadow-sm'
            : 'bg-white text-stone-600 border-stone-200 hover:border-olive-600 hover:text-olive-700'
        }">
        <i class="ph ${cat.icon} text-base"></i>
        <span>${cat.label}</span>
      </button>
    `;
  }).join('');

  ribbon.querySelectorAll('[data-cat]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.category = btn.dataset.cat;
      renderCategories();
      renderListings();
    });
  });
}

function getFilteredProperties() {
  const q = state.searchQuery.trim().toLowerCase();
  return PROPERTIES.filter(p => {
    if (state.category !== 'all' && p.category !== state.category) return false;
    if (q && !p.title.toLowerCase().includes(q) && !p.location.toLowerCase().includes(q)) return false;
    if (p.maxGuests < state.guests) return false;
    if (p.pricePerNight > state.maxPrice) return false;
    if (p.bedrooms < state.minBedrooms) return false;
    if (state.guestFavoriteOnly && !p.guestFavorite) return false;
    if (!isAvailable(p, state.checkIn, state.checkOut)) return false;
    for (const am of state.selectedAmenities) {
      if (!p.amenities.includes(am)) return false;
    }
    return true;
  });
}

function toggleWishlist(id, e) {
  if (e) e.stopPropagation();
  if (state.wishlist.has(id)) {
    state.wishlist.delete(id);
    showToast('Removed from saved stays', 'ph-heart-break');
  } else {
    state.wishlist.add(id);
    showToast('Saved to your wishlist', 'ph-heart');
  }
  localStorage.setItem('stayfinder_wishlist', JSON.stringify([...state.wishlist]));
  renderListings();
}

function renderListings() {
  const grid = document.getElementById('listings-grid');
  const empty = document.getElementById('empty-state');
  const countEl = document.getElementById('results-count');
  const items = getFilteredProperties();

  countEl.textContent = `${items.length} curated ${items.length === 1 ? 'stay' : 'stays'} available`;

  if (!items.length) {
    grid.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  const stayNights = state.nights > 0 ? state.nights : 3;

  grid.innerHTML = items.map(item => {
    const saved = state.wishlist.has(item.id);
    const totalStay = item.pricePerNight * stayNights;
    return `
      <article data-prop-id="${item.id}" class="group cursor-pointer flex flex-col">
        <div class="relative aspect-[4/3] rounded-2xl overflow-hidden bg-stone-200 mb-3">
          <img src="${esc(item.images[0])}" alt="${esc(item.title)}" loading="lazy"
            class="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
          ${item.guestFavorite ? `
            <span class="absolute top-3 left-3 bg-white/95 backdrop-blur-sm text-olive-800 text-[11px] font-bold px-2.5 py-1 rounded-full shadow-sm flex items-center gap-1">
              <i class="ph-fill ph-sparkle text-olive-600"></i> Guest Favorite
            </span>` : ''}
          <button type="button" data-wish-id="${item.id}" aria-label="Save property"
            class="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center shadow-sm hover:scale-110 transition">
            <i class="${saved ? 'ph-fill text-olive-600' : 'ph text-stone-700'} ph-heart text-lg"></i>
          </button>
        </div>

        <div class="flex items-start justify-between gap-2">
          <h3 class="font-display font-bold text-stone-900 text-base leading-snug group-hover:text-olive-700 transition">
            ${esc(item.title)}
          </h3>
          <div class="flex items-center gap-1 text-xs font-semibold text-stone-800 shrink-0 pt-0.5">
            <i class="ph-fill ph-star text-olive-600"></i>
            <span>${item.rating.toFixed(2)}</span>
          </div>
        </div>

        <p class="text-xs text-stone-500 mt-0.5">${esc(item.location)}</p>
        <p class="text-xs text-stone-500 mt-0.5">${item.maxGuests} guests · ${item.bedrooms} bed${item.bedrooms > 1 ? 's' : ''} · ${item.baths} bath</p>

        <div class="mt-2 pt-2 border-t border-stone-200/70 flex items-baseline justify-between">
          <div>
            ${state.showTotalBeforeTax ? `
              <span class="font-display font-bold text-stone-900 text-base">$${totalStay.toLocaleString()}</span>
              <span class="text-xs text-stone-500"> total for ${stayNights} nights</span>
            ` : `
              <span class="font-display font-bold text-stone-900 text-base">$${item.pricePerNight}</span>
              <span class="text-xs text-stone-500"> / night</span>
            `}
          </div>
          <span class="text-xs font-semibold text-olive-700 group-hover:underline">View details →</span>
        </div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('[data-wish-id]').forEach(btn => {
    btn.addEventListener('click', (e) => toggleWishlist(btn.dataset.wishId, e));
  });

  grid.querySelectorAll('[data-prop-id]').forEach(card => {
    card.addEventListener('click', () => {
      const prop = PROPERTIES.find(p => p.id === card.dataset.propId);
      if (prop) openPropertyModal(prop);
    });
  });
}

// Property Detail & Booking Modal
function openPropertyModal(prop) {
  state.activeProperty = prop;
  const modal = document.getElementById('property-modal');
  const body = document.getElementById('property-modal-body');
  const nights = state.nights > 0 ? state.nights : 3;
  const { subtotal, cleaning: cleaningFee, service: serviceFee, total: grandTotal } = calcFees(prop.pricePerNight, nights);

  const available = isAvailable(prop, state.checkIn, state.checkOut);
  const dateSummary = state.checkIn && state.checkOut
    ? `${formatDateLabel(state.checkIn)} to ${formatDateLabel(state.checkOut)} (${nights} nights)`
    : `Flexible ${nights}-night stay`;

  const waText = `Hi ${SITE.brandPrefix}${SITE.brandAccent} Concierge! I'd like to inquire about "${prop.title}" in ${prop.location} for ${state.guests} guest(s) (${dateSummary}).`;

  body.innerHTML = `
    <div class="p-5 sm:p-7">
      <div class="flex items-start justify-between gap-4 mb-4">
        <div>
          <div class="flex flex-wrap items-center gap-2 mb-1">
            ${prop.guestFavorite ? `<span class="bg-olive-50 text-olive-700 border border-olive-200 text-[11px] font-bold px-2.5 py-0.5 rounded-full">Guest Favorite</span>` : ''}
            <span class="text-xs font-semibold text-stone-500"><i class="ph-fill ph-star text-olive-600"></i> ${prop.rating} (${prop.reviewsCount} reviews) · ${esc(prop.location)}</span>
          </div>
          <h2 class="font-display text-xl sm:text-2xl font-bold text-stone-900">${esc(prop.title)}</h2>
        </div>
        <button type="button" id="close-prop-modal" class="w-9 h-9 rounded-full border border-stone-200 flex items-center justify-center hover:bg-stone-100 shrink-0" aria-label="Close modal">
          <i class="ph ph-x text-lg"></i>
        </button>
      </div>

      <!-- Bento Gallery -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 rounded-2xl overflow-hidden mb-6">
        <div class="md:col-span-2 aspect-[16/10] bg-stone-100">
          <img src="${esc(prop.images[0])}" alt="${esc(prop.title)}" class="w-full h-full object-cover" />
        </div>
        <div class="grid grid-cols-2 md:grid-cols-1 gap-3">
          <img src="${esc(prop.images[1] || prop.images[0])}" alt="${esc(prop.title)} interior" class="w-full h-36 md:h-full object-cover" />
          <img src="${esc(prop.images[2] || prop.images[1] || prop.images[0])}" alt="${esc(prop.title)} view" class="w-full h-36 md:h-full object-cover" />
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-7">
        <!-- Left Info -->
        <div class="lg:col-span-2 space-y-5">
          <div class="flex items-center justify-between pb-4 border-b border-stone-200">
            <div>
              <h3 class="font-display font-bold text-base text-stone-900">Hosted by ${esc(prop.host.name)}</h3>
              <p class="text-xs text-stone-500">${prop.maxGuests} guests · ${prop.bedrooms} bedrooms · ${prop.beds} beds · ${prop.baths} baths</p>
            </div>
            <div class="w-11 h-11 rounded-full bg-olive-600 text-white font-display font-bold flex items-center justify-center text-sm">
              ${esc(prop.host.name.slice(0, 2).toUpperCase())}
            </div>
          </div>

          <p class="text-sm text-stone-600 leading-relaxed">${esc(prop.description)}</p>

          <div>
            <h4 class="font-display font-bold text-sm text-stone-900 mb-3">What this stay offers</h4>
            <div class="grid grid-cols-2 gap-2.5">
              ${prop.amenities.map(a => `
                <div class="flex items-center gap-2 text-xs font-medium text-stone-700 bg-stone-50 px-3 py-2 rounded-xl border border-stone-200/70">
                  <i class="ph-fill ph-check-circle text-olive-600 text-base"></i>
                  <span>${esc(a)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <!-- Right Reservation Card -->
        <div class="bg-stone-50 border border-stone-200 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div class="flex items-baseline justify-between mb-4">
              <div>
                <span class="font-display text-2xl font-bold text-stone-900">$${prop.pricePerNight}</span>
                <span class="text-xs text-stone-500"> / night</span>
              </div>
              <span class="text-xs font-semibold text-olive-700">${nights} night${nights > 1 ? 's' : ''}</span>
            </div>

            <div class="bg-white border border-stone-200 rounded-xl p-3 text-xs space-y-2 mb-4">
              <div class="flex justify-between">
                <span class="text-stone-500">Dates</span>
                <span class="font-semibold text-stone-800">${state.checkIn && state.checkOut ? `${formatDateLabel(state.checkIn)} → ${formatDateLabel(state.checkOut)}` : 'Flexible Dates'}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-stone-500">Guests</span>
                <span class="font-semibold text-stone-800">${state.guests} guest${state.guests > 1 ? 's' : ''}</span>
              </div>
            </div>

            <div class="space-y-2 text-xs text-stone-600 pb-4 border-b border-stone-200">
              <div class="flex justify-between">
                <span>$${prop.pricePerNight} × ${nights} nights</span>
                <span>$${subtotal.toLocaleString()}</span>
              </div>
              <div class="flex justify-between">
                <span>Cleaning & prep fee</span>
                <span>$${cleaningFee}</span>
              </div>
              <div class="flex justify-between">
                <span>${esc(SITE.brandPrefix + SITE.brandAccent)} service fee</span>
                <span>$${serviceFee}</span>
              </div>
            </div>

            <div class="flex justify-between font-display font-bold text-sm text-stone-900 pt-3 mb-4">
              <span>Total (USD)</span>
              <span>$${grandTotal.toLocaleString()}</span>
            </div>
          </div>

          <div class="space-y-2.5">
            ${available ? '' : '<p class="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">Unavailable for your selected dates. Please choose different dates.</p>'}
            <button type="button" id="confirm-booking-btn" ${available ? '' : 'disabled'}
              class="w-full py-3 rounded-xl bg-olive-600 hover:bg-olive-700 text-white font-semibold text-sm shadow-sm transition ${available ? '' : 'opacity-50 cursor-not-allowed hover:bg-olive-600'}">
              Reserve Stay
            </button>
            ${SITE.whatsappPhone ? `<a href="${buildWhatsAppUrl(waText)}" target="_blank" rel="noopener noreferrer"
              class="w-full py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-sm transition">
              <i class="ph-fill ph-whatsapp-logo text-base"></i>
              <span>Inquire via WhatsApp</span>
            </a>` : ''}
          </div>
        </div>
      </div>
    </div>
  `;

  modal.classList.remove('hidden');
  document.getElementById('close-prop-modal').addEventListener('click', closePropertyModal);
  document.getElementById('confirm-booking-btn').addEventListener('click', () => {
    closePropertyModal();
    openBookingModal(prop);
  });
}

// Booking request modal: collects guest details and sends them to /api/bookings
function setFieldError(form, key, message) {
  const el = form.querySelector(`[data-err="${key}"]`);
  if (!el) return;
  el.textContent = message;
  el.classList.toggle('hidden', !message);
}

function openBookingModal(prop) {
  const modal = document.getElementById('booking-modal');
  const form = document.getElementById('booking-form');
  form.reset();
  form.querySelectorAll('[data-err]').forEach(el => { el.textContent = ''; el.classList.add('hidden'); });
  document.getElementById('booking-success').classList.add('hidden');
  form.classList.remove('hidden');

  const inEl = document.getElementById('bk-checkin');
  const outEl = document.getElementById('bk-checkout');
  const guestsEl = document.getElementById('bk-guests');
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  inEl.min = outEl.min = today.toISOString().slice(0, 10);
  inEl.value = state.checkIn || '';
  outEl.value = state.checkOut || '';
  guestsEl.max = prop.maxGuests;
  guestsEl.value = Math.min(state.guests, prop.maxGuests);
  document.getElementById('bk-title').textContent = prop.title;
  document.getElementById('bk-location').textContent = prop.location;
  document.getElementById('bk-guests-hint').textContent = `Up to ${prop.maxGuests} guests`;

  const submitBtn = document.getElementById('bk-submit');
  const summary = document.getElementById('bk-summary');

  function nightsOf(a, b) {
    if (!a || !b) return 0;
    return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
  }

  function refresh() {
    const n = nightsOf(inEl.value, outEl.value);
    let problem = '';
    if (!inEl.value || !outEl.value) problem = 'Choose your check-in and check-out dates.';
    else if (n < 1) problem = 'Check-out must be after check-in.';
    else if (n > 30) problem = 'Stays are limited to 30 nights.';
    else if (!isAvailable(prop, inEl.value, outEl.value)) problem = 'Those dates are not available. Please choose different dates.';
    setFieldError(form, 'dates', problem);

    if (!problem) {
      const { subtotal, cleaning, service } = calcFees(prop.pricePerNight, n);
      summary.innerHTML = `
        <div class="flex justify-between"><span>$${prop.pricePerNight} × ${n} night${n > 1 ? 's' : ''}</span><span>$${subtotal.toLocaleString()}</span></div>
        <div class="flex justify-between"><span>Cleaning & prep fee</span><span>$${cleaning}</span></div>
        <div class="flex justify-between"><span>${esc(SITE.brandPrefix + SITE.brandAccent)} service fee</span><span>$${service}</span></div>
        <div class="flex justify-between font-display font-bold text-sm text-stone-900 pt-2 mt-2 border-t border-stone-200"><span>Total (USD)</span><span>$${(subtotal + cleaning + service).toLocaleString()}</span></div>`;
    } else {
      summary.innerHTML = '<p class="text-stone-500">Select dates to see your total.</p>';
    }
    submitBtn.disabled = !!problem;
    submitBtn.classList.toggle('opacity-50', !!problem);
    submitBtn.classList.toggle('cursor-not-allowed', !!problem);
    return !problem;
  }

  inEl.onchange = () => { if (inEl.value) outEl.min = inEl.value; refresh(); };
  outEl.onchange = refresh;
  refresh();

  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!refresh()) return;
    const label = submitBtn.querySelector('span');
    submitBtn.disabled = true;
    label.textContent = 'Sending request...';
    form.querySelectorAll('[data-err]').forEach(el => { el.textContent = ''; el.classList.add('hidden'); });
    try {
      const res = await window.StayFinderAPI.createBooking({
        propertyId: prop.id,
        checkIn: inEl.value,
        checkOut: outEl.value,
        guests: Number(guestsEl.value),
        guestName: document.getElementById('bk-name').value.trim(),
        email: document.getElementById('bk-email').value.trim(),
        phone: document.getElementById('bk-phone').value.trim(),
        notes: document.getElementById('bk-notes').value.trim(),
        website: form.elements.website.value
      });
      form.classList.add('hidden');
      document.getElementById('bk-success-ref').textContent = res.id;
      document.getElementById('bk-success-total').textContent = `$${res.pricing.total.toLocaleString()}`;
      document.getElementById('bk-success-email').textContent = document.getElementById('bk-email').value.trim();
      document.getElementById('booking-success').classList.remove('hidden');
      window.StayFinderAPI.refreshAvailability();
    } catch (err) {
      if (err.fields) Object.entries(err.fields).forEach(([k, v]) => setFieldError(form, k, v));
      setFieldError(form, 'form', err.message);
      if (err.status === 409) window.StayFinderAPI.refreshAvailability().then(refresh);
    } finally {
      label.textContent = 'Send reservation request';
      submitBtn.disabled = false;
      refresh();
    }
  };

  modal.classList.remove('hidden');
}

function closeBookingModal() {
  document.getElementById('booking-modal').classList.add('hidden');
}

function closePropertyModal() {
  document.getElementById('property-modal').classList.add('hidden');
  state.activeProperty = null;
}

// 5-Second Timed Concierge Enquiry Popup
function openLeadEnquiryModal(prefillDestination = '') {
  const modal = document.getElementById('lead-enquiry-modal');
  if (!modal) return;
  if (prefillDestination) {
    const destInput = document.getElementById('enq-destination');
    if (destInput && !destInput.value) destInput.value = prefillDestination;
  }
  modal.classList.remove('hidden');
}

function closeLeadEnquiryModal(markDismissed = true) {
  const modal = document.getElementById('lead-enquiry-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  if (markDismissed) {
    sessionStorage.setItem('stayfinder_enquiry_dismissed', '1');
  }
}

function isAnyModalOpen() {
  return ['property-modal', 'filters-modal', 'calendar-popover', 'lead-enquiry-modal', 'booking-modal'].some(id => {
    const el = document.getElementById(id);
    return el && !el.classList.contains('hidden');
  });
}

function scheduleEnquiryPopup() {
  if (!SITE.enquiryPopupDelaySec) return; // 0 = disabled in admin
  setTimeout(() => {
    if (sessionStorage.getItem('stayfinder_enquiry_dismissed')) return;
    if (isAnyModalOpen()) {
      // Retry gently after 4 seconds if user is busy inside another modal
      setTimeout(() => {
        if (!sessionStorage.getItem('stayfinder_enquiry_dismissed') && !isAnyModalOpen()) {
          openLeadEnquiryModal(state.searchQuery);
        }
      }, 4000);
      return;
    }
    openLeadEnquiryModal(state.searchQuery);
  }, SITE.enquiryPopupDelaySec * 1000);
}

// ── Admin-editable content ────────────────────────────────────────────────
// Slider bounds always cover every listed price so no stay is silently filtered out.
function priceBounds() {
  const prices = PROPERTIES.map(p => p.pricePerNight);
  const min = Math.min(SITE.priceMin, ...prices.map(p => Math.floor(p / 15) * 15));
  const rawMax = Math.max(SITE.priceMax, ...prices);
  return { min, max: min + Math.ceil((rawMax - min) / 15) * 15 };
}

function applySite() {
  document.querySelectorAll('[data-cms]').forEach(el => {
    const v = SITE[el.dataset.cms];
    if (typeof v === 'string') el.textContent = v;
  });
  document.querySelectorAll('[data-cms-attr]').forEach(el => {
    const [attr, key] = el.dataset.cmsAttr.split(':');
    if (typeof SITE[key] === 'string') el.setAttribute(attr, SITE[key]);
  });
  if (SITE.pageTitle) document.title = SITE.pageTitle;
  const meta = document.querySelector('meta[name="description"]');
  if (meta && SITE.metaDescription) meta.setAttribute('content', SITE.metaDescription);

  document.querySelectorAll('[data-social]').forEach(a => {
    const url = SITE[a.dataset.social];
    a.style.display = url ? '' : 'none';
    if (url) a.href = url;
  });
  const wa = document.getElementById('wa-float');
  if (wa) {
    wa.style.display = SITE.whatsappPhone ? '' : 'none';
    wa.href = buildWhatsAppUrl(SITE.whatsappGreeting);
  }

  const budget = document.getElementById('enq-budget');
  if (budget) {
    budget.innerHTML = SITE.budgetOptions.map(o => `<option value="${esc(o)}" ${o === SITE.defaultBudget ? 'selected' : ''}>${esc(o)}</option>`).join('');
  }
  const am = document.getElementById('amenity-options');
  if (am) {
    am.innerHTML = SITE.filterAmenities.map(a => `<button type="button" data-amenity-opt="${esc(a)}" class="px-3 py-1.5 rounded-full text-xs font-medium border ${state.selectedAmenities.has(a) ? 'bg-olive-50 border-olive-600 text-olive-800' : 'border-stone-200'}">${esc(a)}</button>`).join('');
  }
  const slider = document.getElementById('filter-max-price');
  if (slider) {
    const b = priceBounds();
    slider.min = b.min; slider.max = b.max;
    state.maxPrice = b.max;
    slider.value = b.max;
    document.getElementById('filter-price-val').textContent = `$${b.max}`;
  }
}

function applyContent(c) {
  if (c.site) Object.assign(SITE, c.site);
  if (Array.isArray(c.categories) && c.categories.length) { CATEGORIES.length = 0; CATEGORIES.push(...c.categories); }
  if (Array.isArray(c.properties)) { PROPERTIES.length = 0; PROPERTIES.push(...c.properties); }
  if (!CATEGORIES.some(x => x.id === state.category)) state.category = 'all';
  applySite();
  renderCategories();
  renderListings();
}

// Initialize Everything on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  applySite();
  renderCategories();
  renderListings();

  // Dual Calendar
  const calEl = document.getElementById('calendar-container');
  const calendar = new DualCalendar(calEl, {
    onRangeChange(cin, cout, nights) {
      state.checkIn = cin;
      state.checkOut = cout;
      state.nights = nights;
      const label = document.getElementById('date-display-label');
      if (cin && cout) {
        label.textContent = `${calendar.formatShort(cin)} – ${calendar.formatShort(cout)} (${nights}n)`;
        label.classList.add('text-olive-700', 'font-semibold');
      } else if (cin) {
        label.textContent = `${calendar.formatShort(cin)} → Add checkout`;
      } else {
        label.textContent = 'Add dates';
        label.classList.remove('text-olive-700', 'font-semibold');
      }
      renderListings();
    }
  });

  // Search Input
  const searchInput = document.getElementById('search-destination');
  searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderListings();
  });

  // Guests Stepper
  const guestLabel = document.getElementById('guest-count-label');
  document.getElementById('guest-dec').addEventListener('click', (e) => {
    e.stopPropagation();
    if (state.guests > 1) {
      state.guests--;
      guestLabel.textContent = state.guests;
      renderListings();
    }
  });
  document.getElementById('guest-inc').addEventListener('click', (e) => {
    e.stopPropagation();
    if (state.guests < 12) {
      state.guests++;
      guestLabel.textContent = state.guests;
      renderListings();
    }
  });

  // Calendar Popover Toggle
  const calPopover = document.getElementById('calendar-popover');
  document.getElementById('date-trigger-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    calPopover.classList.toggle('hidden');
  });
  document.getElementById('cal-clear-btn').addEventListener('click', () => calendar.clear());
  document.getElementById('cal-done-btn').addEventListener('click', () => calPopover.classList.add('hidden'));

  document.addEventListener('click', (e) => {
    if (!calPopover.contains(e.target) && !e.target.closest('#date-trigger-btn')) {
      calPopover.classList.add('hidden');
    }
  });

  // Total Before Taxes Toggle
  const taxToggle = document.getElementById('total-tax-toggle');
  taxToggle.addEventListener('change', (e) => {
    state.showTotalBeforeTax = e.target.checked;
    renderListings();
  });

  // Filters Modal
  const filtersModal = document.getElementById('filters-modal');
  const priceSlider = document.getElementById('filter-max-price');
  const priceDisplay = document.getElementById('filter-price-val');

  document.getElementById('open-filters-btn').addEventListener('click', () => filtersModal.classList.remove('hidden'));
  document.getElementById('close-filters-btn').addEventListener('click', () => filtersModal.classList.add('hidden'));

  priceSlider.addEventListener('input', (e) => {
    state.maxPrice = Number(e.target.value);
    priceDisplay.textContent = `$${state.maxPrice}`;
    renderListings();
  });

  function setBedroomUI(value) {
    document.querySelectorAll('[data-bedroom-opt]').forEach(b => {
      const on = Number(b.dataset.bedroomOpt) === value;
      b.classList.toggle('bg-olive-600', on);
      b.classList.toggle('text-white', on);
      b.classList.toggle('border-olive-600', on);
      b.classList.toggle('bg-white', !on);
      b.classList.toggle('text-stone-700', !on);
      b.classList.toggle('border-stone-200', !on);
    });
  }

  document.querySelectorAll('[data-bedroom-opt]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.minBedrooms = Number(btn.dataset.bedroomOpt);
      setBedroomUI(state.minBedrooms);
      renderListings();
    });
  });

  // Amenity chips are generated from admin content, so listen on the container.
  document.getElementById('amenity-options').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-amenity-opt]');
    if (!btn) return;
    const am = btn.dataset.amenityOpt;
    const on = !state.selectedAmenities.has(am);
    on ? state.selectedAmenities.add(am) : state.selectedAmenities.delete(am);
    btn.classList.toggle('bg-olive-50', on);
    btn.classList.toggle('border-olive-600', on);
    btn.classList.toggle('text-olive-800', on);
    btn.classList.toggle('border-stone-200', !on);
    renderListings();
  });

  document.getElementById('filter-guest-fav').addEventListener('change', (e) => {
    state.guestFavoriteOnly = e.target.checked;
    renderListings();
  });

  document.getElementById('apply-filters-btn').addEventListener('click', () => {
    filtersModal.classList.add('hidden');
    renderListings();
    showToast('Filters applied', 'ph-sliders-horizontal');
  });

  function resetAllFilters() {
    state.searchQuery = '';
    state.category = 'all';
    state.guests = 2;
    state.maxPrice = priceBounds().max;
    state.minBedrooms = 0;
    state.guestFavoriteOnly = false;
    state.selectedAmenities.clear();
    searchInput.value = '';
    guestLabel.textContent = '2';
    setBedroomUI(0);
    state.showTotalBeforeTax = false;
    taxToggle.checked = false;
    priceSlider.value = state.maxPrice;
    priceDisplay.textContent = `$${state.maxPrice}`;
    document.getElementById('filter-guest-fav').checked = false;
    document.querySelectorAll('[data-amenity-opt]').forEach(b => { b.classList.remove('bg-olive-50', 'border-olive-600', 'text-olive-800'); b.classList.add('border-stone-200'); });
    renderCategories();
    calendar.clear(); // also re-renders listings via onRangeChange
  }

  document.getElementById('reset-filters-btn').addEventListener('click', resetAllFilters);
  document.getElementById('empty-reset-btn').addEventListener('click', resetAllFilters);

  // Booking modal wiring
  document.getElementById('booking-modal').addEventListener('click', (e) => {
    if (e.target.id === 'booking-modal') closeBookingModal();
  });
  document.querySelectorAll('[data-close-booking]').forEach(b => b.addEventListener('click', closeBookingModal));

  // Backdrop Close for Property & Filter Modals
  document.getElementById('property-modal').addEventListener('click', (e) => {
    if (e.target.id === 'property-modal') closePropertyModal();
  });
  filtersModal.addEventListener('click', (e) => {
    if (e.target.id === 'filters-modal') filtersModal.classList.add('hidden');
  });

  // Lead Enquiry Modal Wiring
  document.getElementById('open-enquiry-header-btn').addEventListener('click', () => openLeadEnquiryModal(state.searchQuery));
  document.getElementById('open-enquiry-footer-btn').addEventListener('click', () => openLeadEnquiryModal(state.searchQuery));
  document.getElementById('close-enquiry-modal').addEventListener('click', () => closeLeadEnquiryModal(true));
  document.getElementById('lead-enquiry-modal').addEventListener('click', (e) => {
    if (e.target.id === 'lead-enquiry-modal') closeLeadEnquiryModal(true);
  });

  document.getElementById('lead-enquiry-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      customer: {
        fullName: document.getElementById('enq-name').value.trim(),
        email: document.getElementById('enq-email').value.trim(),
        phone: document.getElementById('enq-phone').value.trim()
      },
      trip: {
        destination: document.getElementById('enq-destination').value.trim() || 'Flexible',
        checkIn: document.getElementById('enq-checkin').value || state.checkIn || 'Flexible',
        guests: Number(document.getElementById('enq-guests').value) || state.guests,
        budgetRange: document.getElementById('enq-budget').value,
        notes: document.getElementById('enq-notes').value.trim()
      }
    };

    const form = e.target;
    const btn = form.querySelector('button[type="submit"]');
    const label = btn.querySelector('span');
    const errBox = document.getElementById('enq-form-error');
    errBox.classList.add('hidden');
    payload.website = form.elements.website ? form.elements.website.value : '';
    btn.disabled = true;
    label.textContent = 'Sending...';
    try {
      const saved = await window.StayFinderAPI.submitEnquiry(payload);
      closeLeadEnquiryModal(true);
      form.reset();
      showToast(`Enquiry #${saved.id} sent to our concierge team!`, 'ph-paper-plane-tilt');
    } catch (err) {
      const detail = err.fields ? ' ' + Object.values(err.fields).join(' ') : '';
      errBox.textContent = err.message + detail;
      errBox.classList.remove('hidden');
    } finally {
      btn.disabled = false;
      label.textContent = 'Send Enquiry to Concierge';
    }
  });

  // Load live availability from the backend (listings re-render when it arrives)
  // Pull admin-edited content first, then live availability (both re-render the listings)
  window.StayFinderAPI.loadContent().then(() => window.StayFinderAPI.refreshAvailability());

  // Auto-popup (delay is editable in admin; 0 disables it)
  scheduleEnquiryPopup();
});
