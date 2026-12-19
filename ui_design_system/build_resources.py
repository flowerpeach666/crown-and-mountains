# -*- coding: utf-8 -*-
"""战略资源样稿：读取 city_panel_draft.html，把顶栏换成带「战略物资」可折叠一行的新顶栏，
   并加入资源账弹窗，产出 resources_draft.html 与单文件 resources_draft_standalone.html。"""
import base64
import os
import re

BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE, "city_panel_draft.html")
DEV = os.path.join(BASE, "resources_draft.html")
OUT = os.path.join(BASE, "resources_draft_standalone.html")

NEW_TOPBAR = r'''<header class="topbar">
    <div class="tb-row t1">
      <div class="brand">
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="29.5" fill="#10202a" stroke="#d6b06a" stroke-width="1.5"/>
          <circle cx="32" cy="32" r="25" fill="none" stroke="#d6b06a" stroke-width=".7" opacity=".55"/>
          <path d="M19 42 L17 27 L25 33 L32 22 L39 33 L47 27 L45 42 Z" fill="#f0d492" stroke="#fbecc4" stroke-width="1"/>
          <rect x="19" y="44" width="26" height="3" fill="#d6b06a"/>
        </svg>
        <span class="logo">王冠与山河</span>
        <span class="sub">第 1 年 · 第 1 回合</span>
      </div>
      <div class="tb-civ">
        <i class="dot" style="background:#c8553d"></i>
        <span class="name">青冥</span>
        <span class="sub">范氏 · 范靖（35 岁）</span>
      </div>
      <div class="tb-menu">
        <button class="btn ghost sm">指引</button>
        <button class="btn ghost sm">帮助</button>
        <button class="btn ghost sm">存档</button>
        <button class="btn ghost sm">读档</button>
        <button class="btn ghost sm">导出</button>
        <button class="btn ghost sm">导入</button>
      </div>
    </div>

    <div class="tb-row t2">
      <div class="res-group">
        <span class="chip gold"><span class="lab">金</span><b>80</b><span class="delta pos">+2.4</span></span>
        <span class="chip"><span class="lab">人力</span><b>25</b><span class="delta pos">+1.9</span></span>
        <span class="chip"><span class="lab">研</span><b>未选课题</b></span>
        <span class="chip"><span class="lab">研点</span><b>0</b><span class="delta pos">+3.1</span></span>
        <span class="chip"><span class="lab">文化</span><b>0</b><span class="delta pos">+1.3</span></span>
      </div>
      <i class="res-sep"></i>
      <div class="res-group">
        <span class="chip"><span class="lab">威望</span><b>5</b></span>
        <span class="chip"><span class="lab">稳定</span><b>55</b></span>
        <span class="chip"><span class="lab">军力</span><b>51</b></span>
        <span class="chip"><span class="lab">水师</span><b>0</b></span>
      </div>
      <i class="res-sep"></i>
      <div class="res-group">
        <span class="chip"><span class="lab">天时</span><b>晴朗</b></span>
        <span class="chip"><span class="lab">明年</span><b>晴朗</b></span>
      </div>
      <i class="res-sep"></i>
      <div class="res-group">
        <span class="chip"><span class="lab">分数</span><b>25</b></span>
        <span class="chip"><span class="lab">时代</span><b>开拓</b></span>
      </div>
      <span class="goal"><span class="lab">下一目标</span><b>城邑达到 2 座（或坚持到第 20 年）</b></span>
      <button class="endturn">结束本年 ▸</button>
    </div>

    <div class="strat-bar">
      <button class="strat-toggle" id="stratToggle" aria-expanded="false">
        <span class="strat-title"><i>◆</i>战略物资</span>
        <span class="strat-item"><i class="strat-seal">铁</i><b>18</b><em class="pos">+4</em></span>
        <span class="strat-item"><i class="strat-seal">马</i><b>9</b><em class="pos">+3</em></span>
        <span class="strat-item"><i class="strat-seal">盐</i><b>6</b><em class="pos">+1</em></span>
        <span class="strat-item"><i class="strat-seal">粮</i><b>120</b><em class="pos">+3.1</em></span>
        <span class="strat-arrow" id="stratArrow">展开明细 ▾</span>
      </button>
      <button class="strat-ledger-btn" id="stratLedgerBtn">资源账</button>
    </div>

    <div class="strat-drawer hidden" id="stratDrawer">
      <div class="sd-card">
        <div class="sd-head"><span class="sd-seal">铁</span><div><b>铁</b><em>产地 平庸 · 已开采</em></div><span class="sd-stock">18<small>/60</small></span></div>
        <div class="sd-bar"><i style="width:30%"></i></div>
        <div class="sd-line"><span>年产 <b class="pos">+4</b></span><em>铁点 +2 · 市易 +2</em></div>
        <div class="sd-line"><span>年耗 <b>−0</b></span><em>重甲 0 队 × 1/年</em></div>
        <div class="sd-line"><span>净额 <b class="pos">+4</b></span><em>缺口：重甲征募停摆</em></div>
      </div>
      <div class="sd-card">
        <div class="sd-head"><span class="sd-seal">马</span><div><b>马</b><em>产地 平庸 · 已开采</em></div><span class="sd-stock">9<small>/40</small></span></div>
        <div class="sd-bar"><i style="width:22.5%"></i></div>
        <div class="sd-line"><span>年产 <b class="pos">+3</b></span><em>马点 +2 · 牧场 +1</em></div>
        <div class="sd-line"><span>年耗 <b>−0</b></span><em>骑队 0 队 × 1/年</em></div>
        <div class="sd-line"><span>净额 <b class="pos">+3</b></span><em>缺口：骑兵征募停摆</em></div>
      </div>
      <div class="sd-card">
        <div class="sd-head"><span class="sd-seal">盐</span><div><b>盐</b><em>产地 平庸 · 已开采</em></div><span class="sd-stock">6<small>/30</small></span></div>
        <div class="sd-bar"><i style="width:20%"></i></div>
        <div class="sd-line"><span>年产 <b class="pos">+2</b></span><em>盐点 +2</em></div>
        <div class="sd-line"><span>年耗 <b class="neg">−1</b></span><em>每城配给 1</em></div>
        <div class="sd-line"><span>净额 <b class="pos">+1</b></span><em>缺口：稳定 −3/年</em></div>
      </div>
      <div class="sd-card">
        <div class="sd-head"><span class="sd-seal">粮</span><div><b>粮</b><em>产地 盈余 · 已开采</em></div><span class="sd-stock">120<small>/240</small></span></div>
        <div class="sd-bar"><i style="width:50%"></i></div>
        <div class="sd-line"><span>年产 <b class="pos">+19.0</b></span><em>田产 12 · 粮点 5 · 粮仓 2</em></div>
        <div class="sd-line"><span>年耗 <b class="neg">−15.9</b></span><em>人口 3.0 · 驻军 10.4 · 营造 2.5</em></div>
        <div class="sd-line"><span>净额 <b class="pos">+3.1</b></span><em>缺口：稳定 −5/年</em></div>
      </div>
    </div>
  </header>'''

LEDGER = r'''
<!-- ===== 资源账 ===== -->
<div id="ledgerModal" class="modal-back hidden">
  <div class="modal wide rs-modal">
    <div class="modal-head">
      <div class="modal-title">资源账</div>
      <div class="modal-sub">青冥 · 第 1 年 · 天时 晴朗</div>
      <button class="modal-x" data-close title="关闭">✕</button>
    </div>
    <div class="modal-body">
      <div class="rs-table-wrap">
        <table class="rs-table">
          <thead>
            <tr><th>物资</th><th>库存 / 上限</th><th>年产出</th><th>年消耗</th><th>净</th><th>产地 · 等级</th><th>缺口后果</th></tr>
          </thead>
          <tbody>
            <tr>
              <td><div class="rs-name"><span class="rs-seal">铁</span><b>铁</b></div><span class="rs-trade">可交易</span></td>
              <td><b>18</b> <span class="dk-faint">/ 60</span></td>
              <td><b class="pos">+4</b><span class="rs-src">铁点·平庸 +2 · 市易 +2</span></td>
              <td><b>−0</b><span class="rs-src">重甲 0 队 × 1/年</span></td>
              <td><b class="pos">+4</b></td>
              <td><span class="rs-grade">平庸</span><span class="rs-state">已开采 · 另 1 处未探明 ?</span></td>
              <td>重甲无法征募 / 补员；重甲攻防 −10%</td>
            </tr>
            <tr>
              <td><div class="rs-name"><span class="rs-seal">马</span><b>马</b></div><span class="rs-trade">可交易</span></td>
              <td><b>9</b> <span class="dk-faint">/ 40</span></td>
              <td><b class="pos">+3</b><span class="rs-src">马点·平庸 +2 · 牧场 +1</span></td>
              <td><b>−0</b><span class="rs-src">骑队 0 队 × 1/年</span></td>
              <td><b class="pos">+3</b></td>
              <td><span class="rs-grade">平庸</span><span class="rs-state">已开采</span></td>
              <td>骑兵无法征募；骑兵机动 −1</td>
            </tr>
            <tr>
              <td><div class="rs-name"><span class="rs-seal">盐</span><b>盐</b></div><span class="rs-trade">可交易</span></td>
              <td><b>6</b> <span class="dk-faint">/ 30</span></td>
              <td><b class="pos">+2</b><span class="rs-src">盐点·平庸 +2</span></td>
              <td><b class="neg">−1</b><span class="rs-src">每城配给 1</span></td>
              <td><b class="pos">+1</b></td>
              <td><span class="rs-grade">平庸</span><span class="rs-state">已开采</span></td>
              <td>稳定每年 −3；人口增长 −25%</td>
            </tr>
            <tr>
              <td><div class="rs-name"><span class="rs-seal">粮</span><b>粮</b></div><span class="rs-trade">可交易</span></td>
              <td><b>120</b> <span class="dk-faint">/ 240</span></td>
              <td><b class="pos">+19.0</b><span class="rs-src">田产 12.0 · 粮点·盈余 +5.0 · 粮仓 +2.0</span></td>
              <td><b class="neg">−15.9</b><span class="rs-src">人口 3.0 · 驻军 10.4 · 营造 2.5</span></td>
              <td><b class="pos">+3.1</b></td>
              <td><span class="rs-grade">盈余</span><span class="rs-state">已开采</span></td>
              <td>稳定每年 −5；驻军逃散；无法征募</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="rs-notes">
        <div class="rs-note">
          <h4>征募与维护</h4>
          <ul>
            <li>重甲队：征募扣 <b>铁 3</b>，维护 <b>铁 1</b>/队/年</li>
            <li>骑战队：征募扣 <b>马 2</b>，维护 <b>马 1</b>/队/年</li>
            <li>盐：每城每年配给 1</li>
            <li>粮：每口每年 1；每驻军每年 0.4</li>
            <li>库存不足：不能征募，维护按能付多少算多少，余下缺额触发缺口后果</li>
          </ul>
        </div>
        <div class="rs-note">
          <h4>产地 · 等级与状态</h4>
          <ul>
            <li>等级产出（每年，不枯竭）：稀缺 +1 / 平庸 +2 / 丰富 +3 / 盈余 +5</li>
            <li>状态：未探明 <b>?</b> → 已发现（显示等级，未产出）→ 已开采（按等级入账）</li>
            <li>被敌国占领时产地中止产出；夺回后恢复</li>
            <li>每个资源点有登记：类型、等级、状态、归属</li>
          </ul>
        </div>
        <div class="rs-note">
          <h4>揭示与交易</h4>
          <ul>
            <li>铁：需「铁器」 · 马：需「骑术」</li>
            <li>盐：需「铸币」 · 粮：需「农耕术」</li>
            <li>四类物资均可在市易买卖；缺货价格上浮，盈余价格下压</li>
            <li>战争封锁可断贸易线</li>
          </ul>
        </div>
      </div>
      <div class="rs-demo-note">样 稿 · 数 值 为 示 意 ， 待 接 真 实 公 式</div>
    </div>
    <div class="modal-actions"><button class="btn ghost" data-close>关闭</button></div>
  </div>
</div>
'''


def inline_css(html):
    def repl(m):
        href = m.group(1)
        css = open(os.path.join(BASE, href), encoding="utf-8").read()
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
    html, n = re.subn(r'<header class="topbar">[\s\S]*?</header>', NEW_TOPBAR, html)
    print("replaced topbar:", n)
    html = html.replace("</head>", '<link rel="stylesheet" href="resources.css">\n</head>')
    html = html.replace("</body>", LEDGER + '\n<script src="resources.js"></script>\n</body>')
    with open(DEV, "w", encoding="utf-8", newline="\n") as f:
        f.write(html)
    print("wrote", DEV, os.path.getsize(DEV))

    single = inline_css(html)
    js = open(os.path.join(BASE, "resources.js"), encoding="utf-8").read()
    single = single.replace('<script src="resources.js"></script>', "<script>\n" + js + "\n</script>")
    single = inline_img(single, "assets/")
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(single)
    print("wrote", OUT, os.path.getsize(OUT))


if __name__ == "__main__":
    main()
