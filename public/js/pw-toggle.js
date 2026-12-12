// Show/hide button for password fields. Works for anything marked up as:
//   <span class="pwwrap"><input type="password" …><button type="button" data-pw-toggle></button></span>
// `SFPw.field({...})` returns that markup (used by the dashboard's dynamic views).
(function () {
  var EYE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_OFF = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.9 5.2A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 4.4-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="m3 3 18 18"/></svg>';

  function paint(btn, shown) {
    btn.innerHTML = shown ? EYE_OFF : EYE;
    btn.setAttribute('aria-pressed', shown ? 'true' : 'false');
    btn.setAttribute('aria-label', shown ? 'Hide password' : 'Show password');
    btn.title = shown ? 'Hide password' : 'Show password';
  }
  function init(root) {
    (root || document).querySelectorAll('[data-pw-toggle]').forEach(function (b) { if (!b.firstChild) paint(b, false); });
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-pw-toggle]');
    if (!btn) return;
    var input = btn.parentElement.querySelector('input');
    var show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    paint(btn, show);
    input.focus();
  });
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  window.SFPw = {
    init: init,
    field: function (o) {
      return '<div class="f"><label for="' + esc(o.id) + '">' + esc(o.label) + '</label>' +
        '<span class="pwwrap"><input type="password" id="' + esc(o.id) + '" name="' + esc(o.id) + '" autocomplete="' + esc(o.autocomplete || 'off') + '"' + (o.minlength ? ' minlength="' + o.minlength + '"' : '') + ' maxlength="128" required spellcheck="false" autocapitalize="off" />' +
        '<button type="button" class="pwbtn" data-pw-toggle>' + EYE + '</button></span>' +
        (o.hint ? '<span class="hint" id="' + esc(o.id) + '-hint">' + esc(o.hint) + '</span>' : '') + '</div>';
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(); }); else init();
})();
