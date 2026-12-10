// Two-month range calendar. Booked and past days are disabled.
class Calendar {
  constructor(el, { booked = new Set(), onChange = () => {} } = {}) {
    this.el = el; this.booked = booked; this.onChange = onChange;
    this.start = null; this.end = null;
    const t = new Date(); this.view = new Date(t.getFullYear(), t.getMonth(), 1);
    this.today = iso(t); this.render();
  }
  setBooked(set) { this.booked = set; if (this.start && this.end && this.blocked(this.start, this.end)) this.clear(); this.render(); }
  clear() { this.start = this.end = null; this.onChange(null, null); }
  setRange(a, b) { if (a && b && a < b && !this.blocked(a, b) && a >= this.today) { this.start = a; this.end = b; this.view = new Date(parse(a).getFullYear(), parse(a).getMonth(), 1); } this.render(); }
  blocked(a, b) { for (let d = parse(a); iso(d) < b; d = addDays(d, 1)) if (this.booked.has(iso(d))) return true; return false; }
  pick(day) {
    if (!this.start || this.end || day <= this.start) { this.start = day; this.end = null; }
    else if (this.blocked(this.start, day)) { this.start = day; this.end = null; }
    else this.end = day;
    this.onChange(this.start, this.end); this.render();
  }
  month(first) {
    const y = first.getFullYear(), m = first.getMonth(), n = new Date(y, m + 1, 0).getDate();
    let h = `<div class="cal-m"><h4>${first.toLocaleString('en',{month:'long',year:'numeric'})}</h4><div class="cal-g">`;
    h += 'SMTWTFS'.split('').map(c => `<span class="dow">${c}</span>`).join('');
    h += '<span></span>'.repeat(first.getDay());
    for (let d = 1; d <= n; d++) {
      const k = iso(new Date(y, m, d)), off = k < this.today || this.booked.has(k);
      const inR = this.start && this.end && k > this.start && k < this.end;
      const cls = ['day', off && 'off', k === this.start && 'sel', k === this.end && 'sel', inR && 'in'].filter(Boolean).join(' ');
      h += `<button type="button" class="${cls}" data-d="${k}" ${off ? 'disabled' : ''} aria-label="${k}${this.booked.has(k) ? ', booked' : ''}">${d}</button>`;
    }
    return h + '</div></div>';
  }
  render() {
    const nxt = new Date(this.view.getFullYear(), this.view.getMonth() + 1, 1);
    this.el.innerHTML = `<div class="cal-nav"><button type="button" data-n="-1" aria-label="Previous month">‹</button><button type="button" data-n="1" aria-label="Next month">›</button></div><div class="cal-wrap">${this.month(this.view)}${this.month(nxt)}</div>
      <p class="legend"><i class="k free"></i>Available <i class="k sel"></i>Selected <i class="k off"></i>Booked</p>`;
    this.el.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.n) { this.view = new Date(this.view.getFullYear(), this.view.getMonth() + +b.dataset.n, 1); this.render(); }
      else if (b.dataset.d) this.pick(b.dataset.d);
    };
  }
}
