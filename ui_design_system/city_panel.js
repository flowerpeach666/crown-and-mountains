/* 城市面板样稿交互：令长自绘下拉、营造队列点选、征募按钮反馈（仅排版演示） */
(function () {
  'use strict';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ----- 令长自绘下拉 ----- */
  var govPick = $('#govPick');
  var govPop = $('#govPop');
  var govSlot = $('#govSeal');
  var govName = $('#govName');
  var govHint = $('#govHint');

  function openPop(open) {
    if (!govPop) return;
    govPop.classList.toggle('hidden', !open);
    if (govPick) govPick.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  if (govPick && govPop) {
    govPick.addEventListener('click', function (e) {
      e.stopPropagation();
      openPop(govPop.classList.contains('hidden'));
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('#govPop')) openPop(false);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') openPop(false); });

    $$('.cp-opt').forEach(function (opt) {
      opt.addEventListener('click', function (e) {
        e.stopPropagation();
        var name = opt.getAttribute('data-name') || '';
        var seal = opt.getAttribute('data-seal') || '令';
        var hint = opt.getAttribute('data-hint') || '点选朝臣出任令长';
        if (govSlot) { govSlot.textContent = seal; govSlot.classList.toggle('on', !!name); }
        if (govName) { govName.textContent = name || '空缺'; govName.classList.toggle('empty', !name); }
        if (govHint) govHint.textContent = hint;
        openPop(false);
      });
    });
  }

  /* ----- 营造：点选一座建筑加入演示队列 ----- */
  var queueNote = $('#queueNote');
  var queueDefault = queueNote ? queueNote.textContent : '';
  $$('.cp-bld').forEach(function (b) {
    if (b.classList.contains('locked')) return;
    b.addEventListener('click', function () {
      var on = b.classList.contains('on');
      $$('.cp-bld').forEach(function (x) { x.classList.remove('on'); });
      if (on) {
        if (queueNote) queueNote.textContent = queueDefault;
        return;
      }
      b.classList.add('on');
      if (queueNote) queueNote.textContent = '营造中：' + (b.getAttribute('data-name') || '') + ' · 0%';
    });
  });

  /* ----- 征募：按下反馈（不造假进度） ----- */
  $$('.cp-rbtn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var rec = btn.closest('.cp-rec');
      if (!rec || rec.classList.contains('locked')) return;
      btn.classList.add('on');
      btn.textContent = '已点选';
      setTimeout(function () {
        btn.classList.remove('on');
        btn.textContent = '征募';
      }, 900);
    });
  });
})();
