/* 网页内独立游戏化样稿脚本：主菜单 → 过场 → 游戏画面 → 岁末转场；
   设置（音量 / 动效 / 全屏）、暂停菜单、WebAudio 合成音效与氛围音乐。
   不依赖任何外部音频或图片文件。 */
(function () {
  'use strict';

  /* ============================================================
     CrownAudio：WebAudio 实时合成
     ============================================================ */
  var CrownAudio = (function () {
    var settings = { master: 70, bgm: 55, sfx: 70, motion: 'full' };
    try {
      var saved = JSON.parse(localStorage.getItem('crown_settings') || 'null');
      if (saved) {
        if (typeof saved.master === 'number') settings.master = saved.master;
        if (typeof saved.bgm === 'number') settings.bgm = saved.bgm;
        if (typeof saved.sfx === 'number') settings.sfx = saved.sfx;
        if (saved.motion === 'reduced') settings.motion = 'reduced';
      }
    } catch (e) { /* 忽略 */ }

    function save() {
      try { localStorage.setItem('crown_settings', JSON.stringify(settings)); } catch (e) { /* 忽略 */ }
    }

    var AC = window.AudioContext || window.webkitAudioContext;
    var ctx = null, master = null, bgmGain = null, sfxGain = null;
    var padOn = false, pluckTimer = null;

    function ensureCtx() {
      if (ctx || !AC) return ctx;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = settings.master / 100;
      master.connect(ctx.destination);
      bgmGain = ctx.createGain();
      bgmGain.gain.value = settings.bgm / 100;
      bgmGain.connect(master);
      sfxGain = ctx.createGain();
      sfxGain.gain.value = settings.sfx / 100;
      sfxGain.connect(master);
      return ctx;
    }
    function resume() { if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* 忽略 */ } } }
    function applyGains() {
      if (!ctx) return;
      master.gain.value = settings.master / 100;
      bgmGain.gain.value = settings.bgm / 100;
      sfxGain.gain.value = settings.sfx / 100;
    }

    function tone(opt) {
      if (!ensureCtx()) return;
      resume();
      var t0 = ctx.currentTime;
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = opt.type || 'sine';
      o.frequency.setValueAtTime(opt.freq, t0);
      if (opt.to) o.frequency.exponentialRampToValueAtTime(opt.to, t0 + (opt.dur || 0.15));
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(opt.gain || 0.05, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + (opt.dur || 0.15));
      o.connect(g);
      g.connect(opt.bgm ? bgmGain : sfxGain);
      o.start(t0);
      o.stop(t0 + (opt.dur || 0.15) + 0.06);
    }

    function noise(dur, gain, freq) {
      if (!ensureCtx()) return;
      resume();
      var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = ctx.createBufferSource();
      src.buffer = buf;
      var f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = freq || 900; f.Q.value = 0.8;
      var g = ctx.createGain(); g.gain.value = gain || 0.05;
      src.connect(f); f.connect(g); g.connect(sfxGain);
      src.start();
    }

    var sfx = {
      hover: function () { tone({ freq: 740, to: 880, dur: 0.05, gain: 0.018, type: 'sine' }); },
      click: function () { tone({ freq: 520, to: 390, dur: 0.07, gain: 0.05, type: 'triangle' }); },
      confirm: function () {
        tone({ freq: 523.25, dur: 0.22, gain: 0.05, type: 'triangle' });
        setTimeout(function () { tone({ freq: 783.99, dur: 0.4, gain: 0.045, type: 'triangle' }); }, 110);
      },
      page: function () { noise(0.35, 0.045, 700); },
      bell: function () {
        [196, 293.66, 392, 523.25].forEach(function (f, i) {
          tone({ freq: f, dur: 2.4 - i * 0.2, gain: 0.05 - i * 0.008, type: 'sine' });
        });
      }
    };

    function startBgm() {
      if (!ensureCtx() || padOn) return;
      resume();
      padOn = true;
      var t0 = ctx.currentTime;
      [110, 164.81, 220].forEach(function (f, i) {
        var o = ctx.createOscillator();
        o.type = i === 2 ? 'triangle' : 'sine';
        o.frequency.value = f * (i === 1 ? 1.003 : 1);
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(i === 2 ? 0.012 : 0.028, t0 + 3);
        var lfo = ctx.createOscillator();
        lfo.frequency.value = 0.05 + i * 0.017;
        var lg = ctx.createGain();
        lg.gain.value = 0.010;
        lfo.connect(lg);
        lg.connect(g.gain);
        lfo.start(t0);
        o.connect(g); g.connect(bgmGain); o.start(t0);
      });
      var scale = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];
      pluckTimer = setInterval(function () {
        if (!ctx || ctx.state !== 'running') return;
        if (Math.random() < 0.45) return;
        var f = scale[Math.floor(Math.random() * scale.length)];
        var t = ctx.currentTime;
        var o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = f;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.04, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
        o.connect(g); g.connect(bgmGain);
        o.start(t); o.stop(t + 2);
      }, 2600);
    }

    return {
      settings: settings, save: save, ensureCtx: ensureCtx, resume: resume,
      applyGains: applyGains, sfx: sfx, startBgm: startBgm
    };
  })();

  window.CrownAudio = CrownAudio;

  /* ============================================================
     界面交互
     ============================================================ */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  var app = $('.app-frame');
  var titleScreen = $('#titleScreen');
  var introScreen = $('#introScreen');
  var veil = $('#veil');
  var veilMain = $('#veilMain');
  var veilSub = $('#veilSub');
  var settingsModal = $('#settingsModal');
  var creditsModal = $('#creditsModal');
  var pauseModal = $('#pauseModal');
  var toastBox = $('#toastBox');

  if (app) app.classList.add('hidden');

  /* ---- 声音授权：首次点击后启动 ---- */
  var audioOn = false;
  function unlockAudio() {
    if (audioOn) return;
    audioOn = true;
    CrownAudio.ensureCtx();
    CrownAudio.resume();
    CrownAudio.startBgm();
    CrownAudio.applyGains();
    document.removeEventListener('pointerdown', unlockAudio);
  }
  document.addEventListener('pointerdown', unlockAudio, { passive: true });
  document.addEventListener('keydown', unlockAudio);

  /* ---- 按钮点击 / 菜单悬停音效 ---- */
  document.addEventListener('pointerdown', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('button, .menu-item, .tab, select') : null;
    if (t && !t.disabled) CrownAudio.sfx.click();
  });
  var lastHover = null;
  document.addEventListener('pointerover', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('.menu-item') : null;
    if (t && t !== lastHover && !t.disabled) { lastHover = t; CrownAudio.sfx.hover(); }
  });

  /* ---- 状态 ---- */
  var state = { year: 1, turn: 1, started: false };
  var busy = false;

  function setVeil(main, sub) { if (veilMain) veilMain.textContent = main || ''; if (veilSub) veilSub.textContent = sub || ''; }
  function showVeil(main, sub) { setVeil(main, sub); veil.classList.add('show'); }
  function hideVeil() { veil.classList.remove('show'); }

  function toast(msg, cls) {
    if (!toastBox) return;
    var el = document.createElement('div');
    el.className = 'toast' + (cls ? ' ' + cls : '');
    el.textContent = msg;
    toastBox.appendChild(el);
    setTimeout(function () { el.classList.add('out'); }, 3000);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3600);
  }

  /* ---- 主菜单 ---- */
  function showTitle() {
    titleScreen.classList.remove('hidden');
    introScreen.classList.add('hidden');
    app.classList.add('hidden');
  }

  function startNew() {
    if (busy) return;
    busy = true;
    CrownAudio.sfx.confirm();
    showVeil('', '');
    setTimeout(function () {
      titleScreen.classList.add('hidden');
      introScreen.classList.remove('hidden');
      startIntro();
      hideVeil();
      busy = false;
    }, 480);
  }

  function enterGame() {
    CrownAudio.sfx.page();
    showVeil('', '');
    setTimeout(function () {
      titleScreen.classList.add('hidden');
      introScreen.classList.add('hidden');
      app.classList.remove('hidden');
      state.started = true;
      hideVeil();
    }, 480);
  }

  /* ---- 过场 ---- */
  var INTRO = [
    { main: '王冠与山河', sub: '天下初定 · 诸侯并起' },
    { main: '你接过一方小国', sub: '青冥 · 范氏 · 第一年' },
    { main: '第一年 · 春', sub: '开疆、守信、备战 —— 由你写下这一页' }
  ];
  var introIdx = 0, introTimer = null;

  function startIntro() { introIdx = 0; showIntroSlide(); }

  function showIntroSlide() {
    var s = INTRO[introIdx];
    var m = $('#introMain'), sub = $('#introSub');
    if (!m) return;
    m.classList.remove('in');
    sub.classList.remove('in');
    void m.offsetWidth;
    m.textContent = s.main;
    sub.textContent = s.sub;
    m.classList.add('in');
    sub.classList.add('in');
    clearTimeout(introTimer);
    introTimer = setTimeout(nextIntro, 3200);
  }

  function nextIntro() {
    if (!introScreen || introScreen.classList.contains('hidden')) return;
    clearTimeout(introTimer);
    introIdx++;
    if (introIdx >= INTRO.length) { finishIntro(); return; }
    CrownAudio.sfx.page();
    showIntroSlide();
  }

  function finishIntro() {
    clearTimeout(introTimer);
    CrownAudio.sfx.page();
    showVeil('第 1 年 · 春', '青冥 · 范氏 · 天时：晴朗');
    setTimeout(function () {
      introScreen.classList.add('hidden');
      app.classList.remove('hidden');
      state.started = true;
    }, 520);
    setTimeout(function () {
      hideVeil();
      setTimeout(function () { toast('第 1 年开局。点击「结束本年」推进岁月。', 'good'); }, 420);
    }, 1900);
  }

  /* ---- 岁末转场 ---- */
  function endYear() {
    if (busy || app.classList.contains('hidden')) return;
    busy = true;
    var y = state.year;
    CrownAudio.sfx.bell();
    showVeil('第 ' + y + ' 年 · 终', '岁末结算：金 +2.4 · 人力 +1.9 · 研点 +3.1 · 文化 +1.3');
    setTimeout(function () {
      state.year++;
      state.turn++;
      var yEl = $('.brand .sub');
      if (yEl) yEl.textContent = '第 ' + state.year + ' 年 · 第 ' + state.turn + ' 回合';
      CrownAudio.sfx.page();
      setVeil('第 ' + state.year + ' 年 · 春', '青冥 · 范氏 · 天时：晴朗');
    }, 1500);
    setTimeout(function () {
      hideVeil();
      busy = false;
      toast('第 ' + state.year + ' 年开始。', 'good');
    }, 2700);
  }

  /* ---- 弹窗 ---- */
  function openModal(m) { if (m) m.classList.remove('hidden'); }
  function closeAllModals() { $$('.modal-back').forEach(function (m) { m.classList.add('hidden'); }); }

  function openPause() { openModal(pauseModal); }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var open = $$('.modal-back').some(function (m) { return !m.classList.contains('hidden'); });
      if (open) { closeAllModals(); return; }
      if (app && !app.classList.contains('hidden')) { openPause(); return; }
    }
    if (introScreen && !introScreen.classList.contains('hidden')) {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); nextIntro(); }
      else if (e.key === 'Escape') { clearTimeout(introTimer); introIdx = INTRO.length; finishIntro(); }
    }
  });

  /* ---- 主菜单按钮 ---- */
  $$('.title-menu .menu-item').forEach(function (b) {
    b.addEventListener('click', function () {
      var act = b.getAttribute('data-act');
      if (act === 'new') startNew();
      else if (act === 'continue') { if (state.started) enterGame(); else startNew(); }
      else if (act === 'settings') openModal(settingsModal);
      else if (act === 'credits') openModal(creditsModal);
    });
  });

  /* ---- 过场点击 ---- */
  if (introScreen) introScreen.addEventListener('click', nextIntro);

  /* ---- 结束本年 ---- */
  var endTurnBtn = $('.endturn');
  if (endTurnBtn) endTurnBtn.addEventListener('click', endYear);

  /* ---- 顶栏加「菜单」按钮 ---- */
  var tbMenu = $('.tb-menu');
  if (tbMenu) {
    var mb = document.createElement('button');
    mb.className = 'btn ghost sm';
    mb.textContent = '菜单';
    mb.addEventListener('click', openPause);
    tbMenu.insertBefore(mb, tbMenu.firstChild);
  }

  /* ---- 关闭按钮 ---- */
  document.addEventListener('click', function (e) {
    var cl = e.target && e.target.closest ? e.target.closest('[data-close]') : null;
    if (cl) closeAllModals();
  });

  /* ---- 暂停菜单 ---- */
  var bResume = $('#btnPauseResume');
  if (bResume) bResume.addEventListener('click', closeAllModals);
  var bSet = $('#btnPauseSettings');
  if (bSet) bSet.addEventListener('click', function () { closeAllModals(); openModal(settingsModal); });
  var bTitle = $('#btnPauseTitle');
  if (bTitle) bTitle.addEventListener('click', function () {
    closeAllModals();
    CrownAudio.sfx.page();
    showVeil('', '');
    setTimeout(function () { showTitle(); hideVeil(); }, 480);
  });

  /* ---- 设置 ---- */
  function bindVolume(id, key) {
    var el = $(id);
    if (!el) return;
    var val = $(id + 'Val');
    el.value = CrownAudio.settings[key];
    if (val) val.textContent = CrownAudio.settings[key];
    el.addEventListener('input', function () {
      CrownAudio.settings[key] = +el.value;
      if (val) val.textContent = el.value;
      CrownAudio.applyGains();
      CrownAudio.save();
    });
  }
  bindVolume('#volMaster', 'master');
  bindVolume('#volBgm', 'bgm');
  bindVolume('#volSfx', 'sfx');

  $$('.seg-btn').forEach(function (b) {
    if (b.getAttribute('data-motion') === CrownAudio.settings.motion) b.classList.add('active');
    b.addEventListener('click', function () {
      var m = b.getAttribute('data-motion');
      CrownAudio.settings.motion = m;
      CrownAudio.save();
      document.body.classList.toggle('no-motion', m === 'reduced');
      $$('.seg-btn').forEach(function (x) { x.classList.toggle('active', x === b); });
    });
  });
  if (CrownAudio.settings.motion === 'reduced') document.body.classList.add('no-motion');

  var fsBtn = $('#btnFullscreen');
  function fsLabel() { if (fsBtn) fsBtn.textContent = document.fullscreenElement ? '退出全屏' : '进入全屏'; }
  if (fsBtn) {
    fsBtn.addEventListener('click', function () {
      if (document.fullscreenElement) {
        if (document.exitFullscreen) document.exitFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().then(fsLabel, function () { /* 忽略 */ });
      }
    });
    document.addEventListener('fullscreenchange', fsLabel);
    fsLabel();
  }

  /* ---- 供测试调用 ---- */
  window.__INDIE__ = { state: state, startNew: startNew, nextIntro: nextIntro, endYear: endYear };
})();
