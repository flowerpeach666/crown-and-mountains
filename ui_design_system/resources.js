/* 战略物资条：折叠/展开 + 资源账弹窗（仅样稿交互） */
(function () {
  'use strict';
  function $(s, r) { return (r || document).querySelector(s); }

  var toggle = $('#stratToggle');
  var drawer = $('#stratDrawer');
  var arrow = $('#stratArrow');
  var ledger = $('#ledgerModal');
  var openBtn = $('#stratLedgerBtn');

  function setDrawer(open) {
    if (!drawer || !toggle) return;
    drawer.classList.toggle('hidden', !open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (arrow) arrow.textContent = open ? '收起明细 ▴' : '展开明细 ▾';
  }
  if (toggle && drawer) {
    toggle.addEventListener('click', function () {
      setDrawer(drawer.classList.contains('hidden'));
    });
  }

  function setLedger(open) {
    if (!ledger) return;
    ledger.classList.toggle('hidden', !open);
  }
  if (openBtn) openBtn.addEventListener('click', function () { setLedger(true); });
  if (ledger) {
    ledger.addEventListener('click', function (e) {
      if (e.target === ledger) setLedger(false);
      if (e.target.closest && e.target.closest('[data-close]')) setLedger(false);
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setLedger(false);
  });
})();
