// Reusable Dual-Month Interactive Date Range Calendar
class DualCalendar {
  constructor(containerEl, { onRangeChange = () => {} } = {}) {
    this.container = containerEl;
    this.onRangeChange = onRangeChange;
    const now = new Date();
    this.todayStr = this.toISO(now);
    this.viewYear = now.getFullYear();
    this.viewMonth = now.getMonth();
    this.checkIn = null;
    this.checkOut = null;
    this.render();
  }

  toISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  parseISO(str) {
    if (!str) return null;
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  formatShort(str) {
    if (!str) return '';
    const d = this.parseISO(str);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  getNights() {
    if (!this.checkIn || !this.checkOut) return 0;
    const diff = this.parseISO(this.checkOut) - this.parseISO(this.checkIn);
    return Math.max(0, Math.round(diff / 86400000));
  }

  setRange(cin, cout) {
    this.checkIn = cin || null;
    this.checkOut = cout || null;
    this.render();
    this.onRangeChange(this.checkIn, this.checkOut, this.getNights());
  }

  clear() {
    this.setRange(null, null);
  }

  shiftMonth(delta) {
    const next = new Date(this.viewYear, this.viewMonth + delta, 1);
    this.viewYear = next.getFullYear();
    this.viewMonth = next.getMonth();
    this.render();
  }

  handleSelect(isoStr) {
    if (isoStr < this.todayStr) return;
    if (!this.checkIn || (this.checkIn && this.checkOut)) {
      this.checkIn = isoStr;
      this.checkOut = null;
    } else if (isoStr <= this.checkIn) {
      this.checkIn = isoStr;
      this.checkOut = null;
    } else {
      this.checkOut = isoStr;
    }
    this.render();
    this.onRangeChange(this.checkIn, this.checkOut, this.getNights());
  }

  buildMonthGrid(year, month) {
    const firstDay = new Date(year, month, 1);
    const monthName = firstDay.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const weekdays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
      .map(d => `<div class="text-center text-[11px] font-semibold uppercase tracking-wider text-stone-400 py-1.5">${d}</div>`)
      .join('');

    let cells = '';
    for (let i = 0; i < startWeekday; i++) {
      cells += `<div></div>`;
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateObj = new Date(year, month, day);
      const isoStr = this.toISO(dateObj);
      const isPast = isoStr < this.todayStr;
      const isStart = this.checkIn === isoStr;
      const isEnd = this.checkOut === isoStr;
      const isBetween = this.checkIn && this.checkOut && isoStr > this.checkIn && isoStr < this.checkOut;

      let btnClass = 'h-9 w-full rounded-full text-xs font-medium transition flex items-center justify-center ';
      if (isPast) {
        btnClass += 'text-stone-300 cursor-not-allowed line-through';
      } else if (isStart || isEnd) {
        btnClass += 'cal-day-edge shadow-sm';
      } else if (isBetween) {
        btnClass += 'cal-day-in-range rounded-none';
      } else {
        btnClass += 'text-stone-700 hover:bg-olive-50 hover:text-olive-700';
      }

      cells += `
        <button type="button"
          data-date="${isoStr}"
          ${isPast ? 'disabled' : ''}
          class="${btnClass}">
          ${day}
        </button>`;
    }

    return `
      <div>
        <div class="text-center font-display font-bold text-sm text-stone-800 mb-2">${monthName}</div>
        <div class="grid grid-cols-7 gap-y-1">${weekdays}${cells}</div>
      </div>
    `;
  }

  render() {
    const secondMonthDate = new Date(this.viewYear, this.viewMonth + 1, 1);
    const leftHTML = this.buildMonthGrid(this.viewYear, this.viewMonth);
    const rightHTML = this.buildMonthGrid(secondMonthDate.getFullYear(), secondMonthDate.getMonth());

    this.container.innerHTML = `
      <div class="flex items-center justify-between mb-4">
        <button type="button" data-cal-nav="-1" class="w-9 h-9 rounded-full border border-stone-200 flex items-center justify-center hover:bg-olive-50 text-stone-700 transition" aria-label="Previous month">
          <i class="ph ph-caret-left text-base"></i>
        </button>
        <span class="text-xs font-semibold text-stone-500">
          ${this.checkIn ? `${this.formatShort(this.checkIn)} ${this.checkOut ? '→ ' + this.formatShort(this.checkOut) : '(Select check-out)'}` : 'Select check-in & check-out dates'}
        </span>
        <button type="button" data-cal-nav="1" class="w-9 h-9 rounded-full border border-stone-200 flex items-center justify-center hover:bg-olive-50 text-stone-700 transition" aria-label="Next month">
          <i class="ph ph-caret-right text-base"></i>
        </button>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        ${leftHTML}
        ${rightHTML}
      </div>
    `;

    this.container.querySelectorAll('[data-cal-nav]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.shiftMonth(Number(btn.dataset.calNav));
      });
    });

    this.container.querySelectorAll('[data-date]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.handleSelect(btn.dataset.date);
      });
    });
  }
}
