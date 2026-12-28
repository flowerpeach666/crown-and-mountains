/* 王冠与山河 · 主菜单 / 过场 / 设置 / 暂停 / 合成音效（UI v0.2）
   只做呈现层：不改玩法与数值。弹窗按需生成，避免隐藏节点干扰旧脚本。 */
(function () {
  'use strict';
  var LC = window.LC; if (!LC || !LC.UI) return;
  var U = LC.UI;

  /* ============================================================
     CrownAudio：WebAudio 合成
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
    function save() { try { localStorage.setItem('crown_settings', JSON.stringify(settings)); } catch (e) { /* 忽略 */ } }
    var AC = window.AudioContext || window.webkitAudioContext;
    var ctx = null, master = null, bgmGain = null, sfxGain = null, padOn = false;
    function ensureCtx() {
      if (ctx || !AC) return ctx;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = settings.master / 100; master.connect(ctx.destination);
      bgmGain = ctx.createGain(); bgmGain.gain.value = settings.bgm / 100; bgmGain.connect(master);
      sfxGain = ctx.createGain(); sfxGain.gain.value = settings.sfx / 100; sfxGain.connect(master);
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
      var t0 = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = opt.type || 'sine';
      o.frequency.setValueAtTime(opt.freq, t0);
      if (opt.to) o.frequency.exponentialRampToValueAtTime(opt.to, t0 + (opt.dur || 0.15));
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(opt.gain || 0.05, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + (opt.dur || 0.15));
      o.connect(g); g.connect(opt.bgm ? bgmGain : sfxGain);
      o.start(t0); o.stop(t0 + (opt.dur || 0.15) + 0.06);
    }
    function noise(dur, gain, freq) {
      if (!ensureCtx()) return;
      resume();
      var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      var buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = ctx.createBufferSource(); src.buffer = buf;
      var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 900; f.Q.value = 0.8;
      var g = ctx.createGain(); g.gain.value = gain || 0.05;
      src.connect(f); f.connect(g); g.connect(sfxGain); src.start();
    }
    var sfx = {
      hover: function () { tone({ freq: 740, to: 880, dur: 0.05, gain: 0.018, type: 'sine' }); },
      click: function () { tone({ freq: 520, to: 390, dur: 0.07, gain: 0.04, type: 'triangle' }); },
      confirm: function () {
        tone({ freq: 523.25, dur: 0.22, gain: 0.05, type: 'triangle' });
        setTimeout(function () { tone({ freq: 783.99, dur: 0.4, gain: 0.045, type: 'triangle' }); }, 110);
      },
      page: function () { noise(0.35, 0.04, 700); },
      bell: function () {
        [196, 293.66, 392, 523.25].forEach(function (f, i) {
          tone({ freq: f, dur: 2.2 - i * 0.2, gain: 0.045 - i * 0.008, type: 'sine' });
        });
      },
      // 0.7.6 玩法反馈音：行军/战斗/陷城/宣战/事件/胜利/错误/钱币
      move: function () { tone({ freq: 420, to: 540, dur: 0.06, gain: 0.028, type: 'triangle' }); noise(0.05, 0.012, 1500); },
      battle: function () {
        noise(0.16, 0.05, 520);
        tone({ freq: 150, to: 82, dur: 0.24, gain: 0.06, type: 'sawtooth' });
        setTimeout(function () { noise(0.1, 0.03, 900); }, 90);
      },
      capture: function () {
        tone({ freq: 293.66, to: 392, dur: 0.18, gain: 0.05, type: 'triangle' });
        setTimeout(function () { tone({ freq: 587.33, to: 783.99, dur: 0.34, gain: 0.05, type: 'triangle' }); }, 110);
        noise(0.3, 0.03, 420);
      },
      war: function () {
        tone({ freq: 196, dur: 0.34, gain: 0.045, type: 'sawtooth' });
        setTimeout(function () { tone({ freq: 146.83, dur: 0.36, gain: 0.045, type: 'sawtooth' }); }, 150);
      },
      event: function () {
        tone({ freq: 659.25, dur: 0.16, gain: 0.035, type: 'sine' });
        setTimeout(function () { tone({ freq: 880, dur: 0.28, gain: 0.035, type: 'sine' }); }, 100);
      },
      victory: function () {
        [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
          setTimeout(function () { tone({ freq: f, dur: 0.42, gain: 0.05, type: 'triangle' }); }, i * 120);
        });
      },
      error: function () { tone({ freq: 165, to: 120, dur: 0.13, gain: 0.05, type: 'square' }); },
      coin: function () {
        tone({ freq: 987.77, dur: 0.07, gain: 0.03, type: 'triangle' });
        setTimeout(function () { tone({ freq: 1318.5, dur: 0.12, gain: 0.028, type: 'triangle' }); }, 60);
      }
    };
    function startBgm() {
      if (!ensureCtx() || padOn) return;
      resume(); padOn = true;
      var t0 = ctx.currentTime;
      [110, 164.81, 220].forEach(function (f, i) {
        var o = ctx.createOscillator(); o.type = i === 2 ? 'triangle' : 'sine';
        o.frequency.value = f * (i === 1 ? 1.003 : 1);
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(i === 2 ? 0.010 : 0.024, t0 + 3);
        var lfo = ctx.createOscillator(); lfo.frequency.value = 0.05 + i * 0.017;
        var lg = ctx.createGain(); lg.gain.value = 0.008;
        lfo.connect(lg); lg.connect(g.gain); lfo.start(t0);
        o.connect(g); g.connect(bgmGain); o.start(t0);
      });
      var scale = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];
      setInterval(function () {
        if (!ctx || ctx.state !== 'running') return;
        if (Math.random() < 0.45) return;
        var f = scale[Math.floor(Math.random() * scale.length)];
        var t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.035, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
        o.connect(g); g.connect(bgmGain); o.start(t); o.stop(t + 2);
      }, 2600);
    }
    return { settings: settings, save: save, ensureCtx: ensureCtx, resume: resume, applyGains: applyGains, sfx: sfx, startBgm: startBgm };
  })();

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ============================================================
     图层与页面
     ============================================================ */
  var layer = document.createElement('div');
  layer.id = 'crownLayer';
  layer.innerHTML =
    '<div id="titleScreen" class="scr scr-title hidden">' +
      '<div class="title-inner dk-panel">' +
        '<div class="title-kicker">CROWN &amp; REALM · HISTORY SANDBOX</div>' +
        '<div class="title-lockup">' +
          '<svg class="title-crest" viewBox="0 0 64 64" aria-hidden="true">' +
            '<circle cx="32" cy="32" r="29.5" fill="#0d1c25" stroke="#d6b06a" stroke-width="1.5"/>' +
            '<circle cx="32" cy="32" r="25" fill="none" stroke="#d6b06a" stroke-width=".7" opacity=".55"/>' +
            '<path d="M19 42 L17 27 L25 33 L32 22 L39 33 L47 27 L45 42 Z" fill="#f0d492" stroke="#fbecc4" stroke-width="1"/>' +
            '<rect x="19" y="44" width="26" height="3" fill="#d6b06a"/>' +
            '<circle cx="17" cy="25" r="1.8" fill="#fbecc4"/><circle cx="32" cy="20" r="1.8" fill="#fbecc4"/><circle cx="47" cy="25" r="1.8" fill="#fbecc4"/>' +
          '</svg>' +
          '<h1>王冠与山河</h1>' +
        '</div>' +
        '<div class="title-sub">五国并立 · 二百年推演 · 一屏天下</div>' +
        '<div class="dk-rule title-rule">◆</div>' +
        '<nav class="title-menu">' +
          '<button class="menu-item" data-action="indie-new"><span>开始新局</span><em>NEW CAMPAIGN</em></button>' +
          '<button class="menu-item" data-action="indie-tutorial"><span>新手教程</span><em>TUTORIAL</em></button>' +
          '<button class="menu-item" data-action="indie-story"><span>山河旧事</span><em>LORE</em></button>' +
          '<button class="menu-item" data-action="indie-continue"><span>继续游戏</span><em>CONTINUE</em></button>' +
          '<button class="menu-item" data-action="indie-settings"><span>设置</span><em>SETTINGS</em></button>' +
          '<button class="menu-item" data-action="indie-credits"><span>制作人员</span><em>CREDITS</em></button>' +
        '</nav>' +
        '<div class="title-foot">版本 ' + ((LC.C && LC.C.VERSION) || '0.7.31') + ' · 界面设计系统 v0.2</div>' +
      '</div>' +
    '</div>' +
    '<div id="introScreen" class="scr scr-intro hidden">' +
      '<div class="intro-text"><div class="intro-main" id="introMain"></div><div class="intro-sub" id="introSub"></div></div>' +
      '<div class="intro-hint">点击继续 · 空格跳过</div>' +
    '</div>' +
    '<div id="veil" class="veil"><div class="veil-inner"><div class="veil-main" id="veilMain"></div><div class="veil-sub" id="veilSub"></div></div></div>' +
    '<div id="indieModal" class="modal-back hidden"></div>' +
    '<div id="indieToastBox" class="toast-box"></div>';
  document.body.appendChild(layer);

  var titleScreen = $('#titleScreen'), introScreen = $('#introScreen'), veil = $('#veil'), modalHost = $('#indieModal');
  var introIdx = 0, introTimer = null, busy = false;

  function toast(msg, cls) {
    var box = $('#indieToastBox'); if (!box) return;
    var el = document.createElement('div');
    el.className = 'toast' + (cls ? ' ' + cls : '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.classList.add('out'); }, 3000);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3600);
  }
  function setVeil(main, sub) { $('#veilMain').textContent = main || ''; $('#veilSub').textContent = sub || ''; }
  function showVeil(main, sub) { setVeil(main, sub); veil.classList.add('show'); }
  function hideVeil() { veil.classList.remove('show'); }

  /* ---------- 弹窗（按需生成） ---------- */
  function closeModal() { if (!modalHost) return; modalHost.classList.add('hidden'); modalHost.innerHTML = ''; }

  function modalShell(title, bodyHtml, actionsHtml) {
    return '<div class="modal narrow">' +
      '<div class="modal-head"><div class="modal-title">' + title + '</div><button class="modal-x" data-close title="关闭">✕</button></div>' +
      '<div class="modal-body">' + bodyHtml + '</div>' +
      (actionsHtml ? '<div class="modal-actions">' + actionsHtml + '</div>' : '') +
      '</div>';
  }

  function settingsHtml() {
    return modalShell('设置',
      '<div class="set-row"><label>总音量</label><input type="range" id="indMaster" min="0" max="100" step="1" value="' + CrownAudio.settings.master + '"><span class="set-val" id="indMasterVal">' + CrownAudio.settings.master + '</span></div>' +
      '<div class="set-row"><label>音乐</label><input type="range" id="indBgm" min="0" max="100" step="1" value="' + CrownAudio.settings.bgm + '"><span class="set-val" id="indBgmVal">' + CrownAudio.settings.bgm + '</span></div>' +
      '<div class="set-row"><label>音效</label><input type="range" id="indSfx" min="0" max="100" step="1" value="' + CrownAudio.settings.sfx + '"><span class="set-val" id="indSfxVal">' + CrownAudio.settings.sfx + '</span></div>' +
      '<div class="set-row"><label>动效</label><div class="seg"><button class="seg-btn' + (CrownAudio.settings.motion === 'full' ? ' active' : '') + '" data-motion="full">标准</button><button class="seg-btn' + (CrownAudio.settings.motion === 'reduced' ? ' active' : '') + '" data-motion="reduced">减弱</button></div></div>' +
      '<div class="set-row"><label>显示</label><button class="btn" id="indFullscreen">' + (document.fullscreenElement ? '退出全屏' : '进入全屏') + '</button></div>',
      '<button class="btn ghost" data-close>关闭</button>');
  }
  function creditsHtml() {
    return modalShell('制作人员',
      '<div class="credits-name">王冠与山河</div>' +
      '<div class="credits-sub">历史推演沙盒 · 版本 ' + ((LC.C && LC.C.VERSION) || '0.7.31') + '</div>' +
      '<div class="dk-rule" style="margin:14px 0">◆</div>' +
      '<p class="credits-p">玩法与数值　　主会话</p>' +
      '<p class="credits-p">界面设计系统　v0.2（ui_design_system）</p>' +
      '<p class="credits-p">声音　　　　　WebAudio 实时合成，无外部音源</p>' +
      '<p class="credits-p">字体　　　　　系统衬线 / 无衬线回退</p>',
      '<button class="btn ghost" data-close>关闭</button>');
  }
  function storyHtml() {
    var body = (LC.Story && LC.Story.html) ? LC.Story.html() : '<p>山河旧事暂未载入。</p>';
    return modalShell('山河旧事', '<div class="story-wrap">' + body + '</div>', '<button class="btn ghost" data-close>关闭</button>');
  }
  function pauseHtml() {
    return modalShell('暂停',
      '<button class="choice-btn" data-action="indie-resume">继续游戏<span class="chk">回到当前这一年</span></button>' +
      '<button class="choice-btn" data-action="indie-pause-settings">设置<span class="chk">音量、动效、全屏</span></button>' +
      '<button class="choice-btn" data-action="indie-story">山河旧事<span class="chk">世界观与背景故事</span></button>' +
      '<button class="choice-btn" data-action="indie-title">返回主菜单<span class="chk">当前进度保留在自动存档</span></button>',
      '');
  }

  function bindSettings() {
    function bindVolume(id, key) {
      var el = $(id); if (!el) return;
      var val = $(id + 'Val');
      el.addEventListener('input', function () {
        CrownAudio.settings[key] = +el.value;
        if (val) val.textContent = el.value;
        CrownAudio.applyGains(); CrownAudio.save();
      });
    }
    bindVolume('#indMaster', 'master'); bindVolume('#indBgm', 'bgm'); bindVolume('#indSfx', 'sfx');
    $$('.seg-btn', modalHost).forEach(function (b) {
      b.addEventListener('click', function () {
        var m = b.getAttribute('data-motion');
        CrownAudio.settings.motion = m; CrownAudio.save();
        document.body.classList.toggle('no-motion', m === 'reduced');
        $$('.seg-btn', modalHost).forEach(function (x) { x.classList.toggle('active', x === b); });
      });
    });
    var fsBtn = $('#indFullscreen');
    if (fsBtn) {
      fsBtn.addEventListener('click', function () {
        if (document.fullscreenElement) { if (document.exitFullscreen) document.exitFullscreen(); }
        else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().then(function () { fsBtn.textContent = '退出全屏'; }, function () { /* 忽略 */ });
      });
    }
    document.addEventListener('fullscreenchange', function () {
      var fb = $('#indFullscreen'); if (fb) fb.textContent = document.fullscreenElement ? '退出全屏' : '进入全屏';
    });
  }

  function openModalHtml(html, after) {
    modalHost.innerHTML = html;
    modalHost.classList.remove('hidden');
    if (after) after();
  }
  function openSettings() { openModalHtml(settingsHtml(), bindSettings); }
  function openCredits() { openModalHtml(creditsHtml()); }
  function openPause() { openModalHtml(pauseHtml()); }

  /* ---------- 主菜单 ---------- */
  function showTitle() {
    closeModal();
    titleScreen.classList.remove('hidden');
    introScreen.classList.add('hidden');
    var canCont = !!(LC.state || (LC.Main && LC.Main.hasContinue && LC.Main.hasContinue()));
    var cbtn = $('[data-action="indie-continue"]', titleScreen);
    if (cbtn) { cbtn.disabled = !canCont; cbtn.title = canCont ? '继续上次推演' : '尚无存档'; }
  }
  function hideTitle() { titleScreen.classList.add('hidden'); }

  function continueFlow() {
    if (LC.state) { hideTitle(); closeModal(); if (U.render) U.render(); return; }
    hideTitle();
    if (LC.Main && LC.Main.hasContinue && LC.Main.hasContinue()) {
      if (!LC.Main.loadAuto()) showTitle();
    } else {
      showTitle();
      toast('没有可继续的自动存档', 'bad');
    }
  }

  /* ---------- 过场 ---------- */
  var INTRO = [
    { main: '王冠与山河', sub: '天下初定 · 诸侯并起' },
    { main: '你接过一方小国', sub: '开疆、守信、备战 —— 由你写下这一页' },
    { main: '第一年 · 春', sub: '选一方山河，执掌国政' }
  ];
  function startIntro() {
    if (busy) return; busy = true;
    hideTitle();
    introScreen.classList.remove('hidden');
    introIdx = 0; showIntroSlide();
  }
  function showIntroSlide() {
    var s = INTRO[introIdx], m = $('#introMain'), sub = $('#introSub');
    m.classList.remove('in'); sub.classList.remove('in'); void m.offsetWidth;
    m.textContent = s.main; sub.textContent = s.sub;
    m.classList.add('in'); sub.classList.add('in');
    clearTimeout(introTimer);
    introTimer = setTimeout(nextIntro, 3200);
  }
  function nextIntro() {
    if (introScreen.classList.contains('hidden')) return;
    clearTimeout(introTimer);
    introIdx++;
    if (introIdx >= INTRO.length) { finishIntro(); return; }
    CrownAudio.sfx.page();
    showIntroSlide();
  }
  function finishIntro() {
    clearTimeout(introTimer); busy = false;
    introScreen.classList.add('hidden');
    showVeil('', '');
    setTimeout(function () { U.showStart(undefined, true); hideVeil(); }, 300);
  }
  function skipIntro() {
    if (introScreen && !introScreen.classList.contains('hidden')) { introIdx = INTRO.length; finishIntro(); }
  }

  /* ---------- 事件 ---------- */
  document.addEventListener('pointerdown', function unlock() {
    CrownAudio.ensureCtx(); CrownAudio.resume(); CrownAudio.startBgm(); CrownAudio.applyGains();
    document.removeEventListener('pointerdown', unlock);
  }, { passive: true, once: true });

  document.addEventListener('pointerdown', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('button, .menu-item, .tab, select') : null;
    if (t && !t.disabled) CrownAudio.sfx.click();
  });
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target : null; if (!t || !t.closest) return;
    if (t.closest('[data-action="tab"]')) CrownAudio.sfx.page();
    var end = t.closest('#endTurn, [data-action="end-turn"], [data-action="end-turn-confirm"]');
    if (end && !end.disabled) CrownAudio.sfx.bell();
  });

  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var act = el.getAttribute('data-action');
    if (act === 'indie-new') { CrownAudio.sfx.confirm(); startIntro(); }
    else if (act === 'indie-tutorial') { openModalHtml(modalShell('新手教程 · 每个系统是什么、有什么用', U.tutorialAllHTML ? U.tutorialAllHTML() : '', '<button class="btn ghost" data-close>关闭</button>')); }
    else if (act === 'indie-continue') { continueFlow(); }
    else if (act === 'indie-settings') { openSettings(); }
    else if (act === 'indie-credits') { openCredits(); }
    else if (act === 'indie-story') { openModalHtml(storyHtml()); }
    else if (act === 'indie-resume') { closeModal(); }
    else if (act === 'indie-pause-settings') { openSettings(); }
    else if (act === 'indie-title') { showTitle(); }
    else if (act === 'open-menu') { openPause(); }
  });
  document.addEventListener('click', function (e) {
    var cl = e.target && e.target.closest ? e.target.closest('[data-close]') : null;
    if (cl && cl.closest('#crownLayer')) closeModal();
  });
  modalHost.addEventListener('click', function (e) { if (e.target === modalHost) closeModal(); });
  document.addEventListener('keydown', function (e) {
    if (introScreen && !introScreen.classList.contains('hidden')) {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); nextIntro(); }
      else if (e.key === 'Escape') { skipIntro(); }
    } else if (e.key === 'Escape' && modalHost && !modalHost.classList.contains('hidden')) {
      closeModal();
    }
  });
  if (introScreen) introScreen.addEventListener('click', nextIntro);
  if (document.body) document.body.classList.toggle('no-motion', CrownAudio.settings.motion === 'reduced');

  /* 开局选国界面底部加「返回主菜单」 */
  var oldRenderStart = U.renderStart;
  if (typeof oldRenderStart === 'function') {
    U.renderStart = function () {
      oldRenderStart.apply(this, arguments);
      setTimeout(function () {
        var foot = document.querySelector('.start-foot');
        if (foot && !foot.querySelector('[data-action="indie-title"]')) {
          var b = document.createElement('button');
          b.className = 'btn ghost small';
          b.setAttribute('data-action', 'indie-title');
          b.textContent = '返回主菜单';
          foot.appendChild(b);
        }
      }, 0);
    };
  }

  LC.Indie = {
    showTitle: showTitle, startIntro: startIntro, skipIntro: skipIntro,
    openSettings: openSettings, openPause: openPause, openCredits: openCredits,
    audio: CrownAudio, settings: CrownAudio.settings
  };
})();
