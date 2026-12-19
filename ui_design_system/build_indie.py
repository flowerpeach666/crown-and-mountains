# -*- coding: utf-8 -*-
"""从 screen_draft.html（整屏排版稿）生成网页内独立游戏化样稿：
   - indie_proto.html            开发版（外链 CSS / JS / 图片）
   - indie_proto_standalone.html 单文件版（CSS、JS、图片全部内联，双击即开）
"""
import base64
import os
import re

BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE, "screen_draft.html")
DEV = os.path.join(BASE, "indie_proto.html")
OUT = os.path.join(BASE, "indie_proto_standalone.html")

OVERLAYS = r'''
<!-- ===== 主菜单 ===== -->
<div id="titleScreen" class="scr scr-title">
  <div class="title-bg"><img src="assets/map.jpg" alt=""></div>
  <div class="title-inner dk-panel">
    <div class="title-kicker">CROWN &amp; REALM · HISTORY SANDBOX</div>
    <div class="title-lockup">
      <svg class="title-crest" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="29.5" fill="#0d1c25" stroke="#d6b06a" stroke-width="1.5"/>
        <circle cx="32" cy="32" r="25" fill="none" stroke="#d6b06a" stroke-width=".7" opacity=".55"/>
        <path d="M19 42 L17 27 L25 33 L32 22 L39 33 L47 27 L45 42 Z" fill="#f0d492" stroke="#fbecc4" stroke-width="1"/>
        <rect x="19" y="44" width="26" height="3" fill="#d6b06a"/>
        <circle cx="17" cy="25" r="1.8" fill="#fbecc4"/><circle cx="32" cy="20" r="1.8" fill="#fbecc4"/><circle cx="47" cy="25" r="1.8" fill="#fbecc4"/>
      </svg>
      <h1>王冠与山河</h1>
    </div>
    <div class="title-sub">六国并立 · 百年推演 · 一屏天下</div>
    <div class="dk-rule title-rule">◆</div>
    <nav class="title-menu">
      <button class="menu-item" data-act="new"><span>开始新局</span><em>NEW CAMPAIGN</em></button>
      <button class="menu-item" data-act="continue"><span>继续游戏</span><em>CONTINUE</em></button>
      <button class="menu-item" data-act="settings"><span>设置</span><em>SETTINGS</em></button>
      <button class="menu-item" data-act="credits"><span>制作人员</span><em>CREDITS</em></button>
    </nav>
    <div class="title-foot">v0.5 原型 · 网页内独立游戏化样稿</div>
  </div>
</div>

<!-- ===== 过场 ===== -->
<div id="introScreen" class="scr scr-intro hidden">
  <div class="intro-text">
    <div class="intro-main" id="introMain"></div>
    <div class="intro-sub" id="introSub"></div>
  </div>
  <div class="intro-hint">点击继续 · 空格跳过</div>
</div>

<!-- ===== 转场幕布 ===== -->
<div id="veil" class="veil">
  <div class="veil-inner">
    <div class="veil-main" id="veilMain"></div>
    <div class="veil-sub" id="veilSub"></div>
  </div>
</div>

<div id="toastBox" class="toast-box"></div>

<!-- ===== 设置 ===== -->
<div id="settingsModal" class="modal-back hidden">
  <div class="modal narrow">
    <div class="modal-head"><div class="modal-title">设置</div><button class="modal-x" data-close title="关闭">✕</button></div>
    <div class="modal-body">
      <div class="set-row"><label>总音量</label><input type="range" id="volMaster" min="0" max="100" step="1"><span class="set-val" id="volMasterVal">70</span></div>
      <div class="set-row"><label>音乐</label><input type="range" id="volBgm" min="0" max="100" step="1"><span class="set-val" id="volBgmVal">55</span></div>
      <div class="set-row"><label>音效</label><input type="range" id="volSfx" min="0" max="100" step="1"><span class="set-val" id="volSfxVal">70</span></div>
      <div class="set-row"><label>动效</label><div class="seg"><button class="seg-btn" data-motion="full">标准</button><button class="seg-btn" data-motion="reduced">减弱</button></div></div>
      <div class="set-row"><label>显示</label><button class="btn" id="btnFullscreen">进入全屏</button></div>
    </div>
    <div class="modal-actions"><button class="btn ghost" data-close>关闭</button></div>
  </div>
</div>

<!-- ===== 制作人员 ===== -->
<div id="creditsModal" class="modal-back hidden">
  <div class="modal narrow">
    <div class="modal-head"><div class="modal-title">制作人员</div><button class="modal-x" data-close title="关闭">✕</button></div>
    <div class="modal-body">
      <div class="credits-name">王冠与山河</div>
      <div class="credits-sub">历史推演沙盒 · 原型 0.5</div>
      <div class="dk-rule" style="margin:14px 0">◆</div>
      <p class="credits-p">玩法与数值　　主会话</p>
      <p class="credits-p">界面设计系统　v0.2（ui_design_system）</p>
      <p class="credits-p">运行方式　　　浏览器，无需安装</p>
      <p class="credits-p">声音　　　　　WebAudio 实时合成，无外部音源</p>
      <p class="credits-p">字体　　　　　系统衬线 / 无衬线回退</p>
    </div>
    <div class="modal-actions"><button class="btn ghost" data-close>关闭</button></div>
  </div>
</div>

<!-- ===== 暂停 ===== -->
<div id="pauseModal" class="modal-back hidden">
  <div class="modal narrow">
    <div class="modal-head"><div class="modal-title">暂停</div><button class="modal-x" data-close title="关闭">✕</button></div>
    <div class="modal-body">
      <button class="choice-btn" id="btnPauseResume">继续游戏<span class="chk">回到当前这一年</span></button>
      <button class="choice-btn" id="btnPauseSettings">设置<span class="chk">音量、动效、全屏</span></button>
      <button class="choice-btn" id="btnPauseTitle">返回主菜单<span class="chk">进度保留在内存里</span></button>
    </div>
  </div>
</div>
'''


def inline_css(html):
    def repl(m):
        href = m.group(1)
        with open(os.path.join(BASE, href), encoding="utf-8") as f:
            css = f.read()
        return "<style>\n/* ===== %s ===== */\n%s\n</style>" % (href, css)
    return re.sub(r'<link rel="stylesheet" href="([^"]+)">', repl, html)


def inline_img(html, prefix):
    def repl(m):
        src = m.group(1)
        path = os.path.join(BASE, src)
        ext = os.path.splitext(path)[1].lower().lstrip(".")
        mime = "image/jpeg" if ext in ("jpg", "jpeg") else "image/png"
        data = base64.b64encode(open(path, "rb").read()).decode("ascii")
        return 'src="data:%s;base64,%s"' % (mime, data)
    return re.sub(r'src="(%s[^"]+)"' % re.escape(prefix), repl, html)


def main():
    html = open(SRC, encoding="utf-8").read()
    html = html.replace("</head>", '<link rel="stylesheet" href="indie_feel.css">\n</head>')
    html = html.replace("</body>", OVERLAYS + '\n<script src="indie_feel.js"></script>\n</body>')
    with open(DEV, "w", encoding="utf-8", newline="\n") as f:
        f.write(html)
    print("wrote", DEV, os.path.getsize(DEV))

    single = inline_css(html)
    js = open(os.path.join(BASE, "indie_feel.js"), encoding="utf-8").read()
    single = single.replace('<script src="indie_feel.js"></script>', "<script>\n" + js + "\n</script>")
    single = inline_img(single, "assets/")
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(single)
    print("wrote", OUT, os.path.getsize(OUT))


if __name__ == "__main__":
    main()
