/* 王冠与山河 · 启动、存档读档、导入导出 */
(function () {
  'use strict';
  var LC = window.LC, G = LC.Game, U = LC.UI;
  var AUTO_KEY = 'wgsh_autosave_v1', MANUAL_KEY = 'wgsh_manual_v1';
  var Main = LC.Main = {};
  var saveTimer = 0;

  function safeGet(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function safeSet(key, val) { try { localStorage.setItem(key, val); return true; } catch (e) { return false; } }

  Main.autosave = function () {
    if (!LC.state) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      if (!LC.state) return;
      try { localStorage.setItem(AUTO_KEY, JSON.stringify(LC.state)); } catch (e) { /* 存储不可用或已满：静默 */ }
    }, 60);
  };
  Main.saveNow = function () {
    if (!LC.state) return false;
    try { return safeSet(AUTO_KEY, JSON.stringify(LC.state)); } catch (e) { return false; }
  };
  Main.clearAuto = function () { try { localStorage.removeItem(AUTO_KEY); } catch (e) { /* ignore */ } };
  Main.hasContinue = function () {
    try {
      var raw = safeGet(AUTO_KEY); if (!raw) return false;
      var o = JSON.parse(raw);
      if (!o || !o.civs || o.playerCiv === undefined) return false;
      return !!(o.civs[o.playerCiv] && o.civs[o.playerCiv].alive);
    } catch (e) { return false; }
  };

  function loadStateObject(obj, source) {
    if (!obj || !Array.isArray(obj.tiles) || !Array.isArray(obj.civs) || !obj.chars || !obj.tiles[0]) {
      U.toast('存档格式不对，无法读取', 'bad'); return false;
    }
    if (G.migrateState) G.migrateState(obj);
    LC.state = obj;
    U.resetForNewGame();
    U.afterEvent = null;
    LC.Main.saveNow();
    if (LC.Render) LC.Render.resize();
    U.render();
    if (obj.pendingEvent) U.showEvent(obj.pendingEvent, null);
    else { var modalShown = U.checkStates(); if (!modalShown) U.closeOverlay(); }
    U.toast(source + '已读取', 'good');
    return true;
  }

  Main.loadAuto = function () {
    var raw = safeGet(AUTO_KEY);
    if (!raw) { U.toast('没有自动存档', 'bad'); return false; }
    try { return loadStateObject(JSON.parse(raw), '自动存档'); }
    catch (e) { U.toast('读档失败：' + e.message, 'bad'); return false; }
  };
  Main.loadManual = function () {
    var raw = safeGet(MANUAL_KEY);
    if (!raw) { U.toast('没有手动存档', 'bad'); return false; }
    try {
      var obj = JSON.parse(raw);
      return loadStateObject(obj, '手动存档');
    } catch (e) { U.toast('读档失败：' + e.message, 'bad'); return false; }
  };
  Main.saveManual = function () {
    if (!LC.state) return;
    var ok = safeSet(MANUAL_KEY, JSON.stringify(LC.state));
    U.toast(ok ? '已手动存档' : '存档失败（浏览器存储不可用或已满）', ok ? 'good' : 'bad');
  };
  Main.exportSave = function () {
    if (!LC.state) return;
    try {
      var blob = new Blob([JSON.stringify(LC.state)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = '王冠与山河_' + String(LC.state.seed).replace(/[^\w\u4e00-\u9fa5-]/g, '_') + '_第' + LC.state.year + '年.json';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 400);
      U.toast('存档已导出，可发给别人导入续玩', 'good');
    } catch (e) { U.toast('导出失败：' + e.message, 'bad'); }
  };
  Main.importFile = function (file) {
    var reader = new FileReader();
    reader.onload = function () {
      try { loadStateObject(JSON.parse(reader.result), '导入存档'); }
      catch (e) { U.toast('导入失败：' + e.message, 'bad'); }
    };
    reader.onerror = function () { U.toast('读取文件失败', 'bad'); };
    reader.readAsText(file, 'utf-8');
  };

  function boot() {
    LC.state = null;
    U.init();
    if (LC.Render) LC.Render.init();
    window.addEventListener('error', function (ev) {
      var el = document.getElementById('errlog');
      if (el) el.textContent += 'JS-ERROR: ' + ev.message + ' @ ' + (ev.filename || '') + ':' + ev.lineno + '\n';
    });
    var params = new URLSearchParams(window.location.search || '');
    var seed = params.get('seed');
    if (params.get('autostart') === '1') {
      var s = G.newGame(seed || 'demo');
      G.beginGame(s, Math.max(0, Math.min(s.civs.length - 1, Number(params.get('civ') || 0))));
      LC.state = s;
      U.afterNewGame(true);
    } else if (params.get('loadauto') === '1') {
      if (!Main.loadAuto()) { if (LC.Indie) LC.Indie.showTitle(); else U.showStart(seed || undefined, true); }
    } else {
      if (LC.Indie) LC.Indie.showTitle(); else U.showStart(seed || undefined, true);
    }
    if (LC.Render) LC.Render.resize();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
