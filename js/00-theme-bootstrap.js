/* theme applied before first paint so there is no flash — dark by default */
(function () {
  var saved = null;
  try { saved = localStorage.getItem('cn_theme'); } catch (e) {}
  var theme = (saved === 'light' || saved === 'dark') ? saved : 'dark';
  document.documentElement.setAttribute('data-theme', theme);
  try { if (!saved) localStorage.setItem('cn_theme', theme); } catch (e) {}

  // keep the toggle buttons showing the theme that is actually active
  function syncToggleUI() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    var ico = document.getElementById('theme-tog-ico');
    var lbl = document.getElementById('theme-tog-lbl');
    if (ico) ico.textContent = dark ? '🌙' : '☀️';
    if (lbl) lbl.textContent = dark ? 'Dark Mode' : 'Light Mode';
    var topBtn = document.getElementById('btn-theme');
    if (topBtn) topBtn.textContent = dark ? '🌙' : '☀️';
    var authBtn = document.getElementById('btn-auth-theme');
    if (authBtn) authBtn.textContent = dark ? '🌙 Dark Mode' : '☀️ Light Mode';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#070912' : '#6A4DFF');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', syncToggleUI);
  else syncToggleUI();
  window.cnSyncThemeToggle = syncToggleUI;
})();
