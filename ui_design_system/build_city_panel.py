# -*- coding: utf-8 -*-
"""生成城市面板样稿：读取 screen_draft.html，把右侧栏换成新设计的「城市志」城市面板，
   产出 city_panel_draft.html 与单文件 city_panel_draft_standalone.html。"""
import base64
import os
import re

BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE, "screen_draft.html")
DEV = os.path.join(BASE, "city_panel_draft.html")
OUT = os.path.join(BASE, "city_panel_draft_standalone.html")

NEW_ASIDE = r'''<aside class="side cp-side">
      <nav class="tabs cp-tabs">
        <button class="tab active">城市</button>
        <button class="tab">国策</button>
        <button class="tab">军团</button>
        <button class="tab">朝堂</button>
        <button class="tab">科技</button>
        <button class="tab">外交</button>
        <button class="tab">国史</button>
        <button class="tab">纪事</button>
      </nav>
      <div class="cp-scroll">

        <header class="cp-head">
          <div class="cp-crest" aria-hidden="true">
            <svg viewBox="0 0 64 64">
              <defs>
                <linearGradient id="cpShield" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stop-color="#7a2418"/>
                  <stop offset="1" stop-color="#3a0f0a"/>
                </linearGradient>
              </defs>
              <path d="M32 3 L58 12 V32 C58 46 46 56 32 61 C18 56 6 46 6 32 V12 Z" fill="url(#cpShield)" stroke="#d6b06a" stroke-width="1.6"/>
              <path d="M32 7.5 L54 15 V32 C54 44 44 52.5 32 57 C20 52.5 10 44 10 32 V15 Z" fill="none" stroke="#e0b56a" stroke-width=".8" opacity=".55"/>
              <path d="M22 43 V31 h4 v-3.5 h4 V31 h4 v-3.5 h4 V31 h4 v12 Z" fill="#f0d492" stroke="#8a5a24" stroke-width=".8"/>
              <path d="M20 43 h24 v3 H20 Z" fill="#d6b06a"/>
              <path d="M26 38 a2.2 2.2 0 1 1 4.4 0 v3 h-4.4 Z M33.6 38 a2.2 2.2 0 1 1 4.4 0 v3 h-4.4 Z" fill="#3a0f0a"/>
            </svg>
          </div>
          <div class="cp-title">
            <div class="cp-name-row"><h2>青冥</h2><span class="cp-seal">都城</span></div>
            <div class="cp-meta">范氏 · 建于第 1 年</div>
          </div>
          <span class="cp-owner">本国城邑</span>
        </header>

        <div class="cp-gauges">
          <div class="cp-gauge">
            <span class="cp-g-lab">城防</span>
            <div class="cp-g-row"><span class="cp-g-num">130</span><span class="cp-g-max">/130</span></div>
            <div class="cp-g-bar"><i style="width:100%"></i></div>
            <span class="cp-g-sub">城防 20 + 驻军 26</span>
          </div>
          <div class="cp-gauge">
            <span class="cp-g-lab">人口</span>
            <div class="cp-g-row"><span class="cp-g-num">3</span><span class="cp-g-max">/16</span></div>
            <div class="cp-g-bar blue"><i style="width:19%"></i></div>
            <span class="cp-g-sub">增长 0 / 23</span>
          </div>
          <div class="cp-gauge">
            <span class="cp-g-lab">稳定系数</span>
            <div class="cp-g-row"><span class="cp-g-num">102</span><span class="cp-g-max">%</span></div>
            <div class="cp-g-bar green"><i style="width:100%"></i></div>
            <span class="cp-g-sub">增长倍率 100%</span>
          </div>
        </div>
        <div class="cp-meta2">
          <span>防守战力 <b>47</b></span><span class="sep">·</span>
          <span>工作地块 5 块</span><span class="sep">·</span>
          <span>城防建筑加成 0%</span>
        </div>

        <div class="cp-yields">
          <div class="cp-yield"><span class="cp-yseal">粮</span><b>+3.1</b><span>粮（净）</span></div>
          <div class="cp-yield"><span class="cp-yseal">产</span><b>+10.7</b><span>生产</span></div>
          <div class="cp-yield"><span class="cp-yseal">金</span><b>+4.2</b><span>金收</span></div>
          <div class="cp-yield"><span class="cp-yseal">研</span><b>+3.1</b><span>科研</span></div>
          <div class="cp-yield"><span class="cp-yseal">文</span><b>+1.3</b><span>文化</span></div>
        </div>

        <div class="cp-gov">
          <div class="cp-gov-slot" id="govSeal">令</div>
          <div class="cp-gov-main">
            <span class="cp-gov-lab">地方治理 · 令长</span>
            <span class="cp-gov-name empty" id="govName">空缺</span>
            <span class="cp-gov-hint" id="govHint">点选朝臣出任令长<i class="cp-i" data-tip="治国每点 +1.2% 生产与金收；智谋每点 +1% 科研与文化；武略每点 +1.2% 城防；魅力每点 +1.2% 人口增长。让闲居朝臣出任令长，立刻见效。">?</i></span>
          </div>
          <button class="cp-gov-btn" id="govPick" aria-haspopup="listbox" aria-expanded="false">选择 ▾</button>
          <div class="cp-pop hidden" id="govPop" role="listbox">
            <button class="cp-opt" role="option" data-name="" data-seal="令" data-hint="点选朝臣出任令长"><span class="cp-opt-seal">令</span><span class="cp-opt-body"><b>空缺</b><em>暂不设令长</em></span></button>
            <button class="cp-opt" role="option" data-name="东郭晏懿" data-seal="东" data-hint="治国 11 · 生产/金收 +13.2% · 科研/文化 +5%"><span class="cp-opt-seal">东</span><span class="cp-opt-body"><b>东郭晏懿</b><em>29 岁 · 治国 11 · 智谋 5 · 武略 4 · 魅力 7</em></span></button>
            <button class="cp-opt" role="option" data-name="秦旻昭" data-seal="秦" data-hint="治国 4 · 生产/金收 +4.8% · 科研/文化 +7%"><span class="cp-opt-seal">秦</span><span class="cp-opt-body"><b>秦旻昭</b><em>32 岁 · 治国 4 · 智谋 7 · 武略 7 · 魅力 11</em></span></button>
            <button class="cp-opt" role="option" data-name="祁穆琮" data-seal="祁" data-hint="治国 7 · 生产/金收 +8.4% · 科研/文化 +5%"><span class="cp-opt-seal">祁</span><span class="cp-opt-body"><b>祁穆琮</b><em>50 岁 · 治国 7 · 智谋 5 · 武略 12 · 魅力 6</em></span></button>
            <button class="cp-opt" role="option" data-name="段文绮" data-seal="段" data-hint="治国 5 · 生产/金收 +6% · 科研/文化 +3%"><span class="cp-opt-seal">段</span><span class="cp-opt-body"><b>段文绮</b><em>51 岁 · 治国 5 · 智谋 3 · 武略 9 · 魅力 6</em></span></button>
          </div>
        </div>

        <div class="cp-sub"><h3>营造</h3><span class="cp-sub-note" id="queueNote">队列空闲 · 生产存量 0</span></div>
        <div class="cp-blds">
          <button class="cp-bld" data-name="粮仓"><span class="cp-bseal">仓</span><span class="cp-bmain"><b>粮仓</b><em>每回合 +2 粮产</em></span><span class="cp-bcost">30</span></button>
          <button class="cp-bld" data-name="工坊"><span class="cp-bseal">坊</span><span class="cp-bmain"><b>工坊</b><em>每回合 +2 生产</em></span><span class="cp-bcost">35</span></button>
          <button class="cp-bld" data-name="市集"><span class="cp-bseal">市</span><span class="cp-bmain"><b>市集</b><em>每回合 +2 金收</em></span><span class="cp-bcost">30</span></button>
          <button class="cp-bld locked" data-name="兵营"><span class="cp-bseal">营</span><span class="cp-bmain"><b>兵营</b><em class="req">需 青铜铸造</em></span><span class="cp-bcost">35</span></button>
          <button class="cp-bld locked" data-name="学宫"><span class="cp-bseal">学</span><span class="cp-bmain"><b>学宫</b><em class="req">需 文字</em></span><span class="cp-bcost">40</span></button>
          <button class="cp-bld locked" data-name="城墙"><span class="cp-bseal">墙</span><span class="cp-bmain"><b>城墙</b><em class="req">需 营造术</em></span><span class="cp-bcost">45</span></button>
        </div>

        <div class="cp-sub"><h3>征募</h3><span class="cp-sub-note">在本地城邑成军</span></div>
        <div class="cp-recr">
          <div class="cp-rec">
            <span class="cp-rseal">步</span>
            <div class="cp-rmain">
              <div class="cp-rname">步弓队 <span class="cp-chips">步2 弓1</span></div>
              <div class="cp-rstat">攻 25 · 防 23 · 行军 3 · 维护 1.8/年</div>
              <div class="cp-rcost"><b>金 25</b> · <b>人力 22</b> · 生产 36</div>
            </div>
            <button class="cp-rbtn">征募</button>
          </div>
          <div class="cp-rec">
            <span class="cp-rseal">步</span>
            <div class="cp-rmain">
              <div class="cp-rname">步卒队 <span class="cp-chips">步3</span></div>
              <div class="cp-rstat">攻 21 · 防 27 · 行军 3 · 维护 1.8/年</div>
              <div class="cp-rcost"><b>金 24</b> · <b>人力 24</b> · 生产 36</div>
            </div>
            <button class="cp-rbtn">征募</button>
          </div>
          <div class="cp-rec locked">
            <span class="cp-rseal">骑</span>
            <div class="cp-rmain">
              <div class="cp-rname">骑战队 <span class="cp-chips">步1 骑2</span></div>
              <div class="cp-rstat">攻 39 · 防 25 · 行军 3 · 维护 3/年</div>
              <div class="cp-rcost"><b>金 40</b> · <b>人力 32</b> · 生产 48</div>
              <div class="cp-rlock">未解锁：骑兵（需骑术）</div>
            </div>
            <button class="cp-rbtn" disabled>征募</button>
          </div>
          <div class="cp-rec locked">
            <span class="cp-rseal">甲</span>
            <div class="cp-rmain">
              <div class="cp-rname">重甲队 <span class="cp-chips">弓1 甲2</span></div>
              <div class="cp-rstat">攻 39 · 防 37 · 行军 2 · 维护 3/年</div>
              <div class="cp-rcost"><b>金 39</b> · <b>人力 34</b> · 生产 52</div>
              <div class="cp-rlock">未解锁：重甲步卒（需铁器）</div>
            </div>
            <button class="cp-rbtn" disabled>征募</button>
          </div>
        </div>

        <div class="cp-foot">城 市 志 · 面 板 样 稿 v1</div>
      </div>
    </aside>'''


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
    html, n = re.subn(r'<aside class="side">[\s\S]*?</aside>', NEW_ASIDE, html)
    print("replaced aside:", n)
    html = html.replace("</head>", '<link rel="stylesheet" href="city_panel.css">\n</head>')
    html = html.replace("</body>", '<script src="city_panel.js"></script>\n</body>')
    with open(DEV, "w", encoding="utf-8", newline="\n") as f:
        f.write(html)
    print("wrote", DEV, os.path.getsize(DEV))

    single = inline_css(html)
    js = open(os.path.join(BASE, "city_panel.js"), encoding="utf-8").read()
    single = single.replace('<script src="city_panel.js"></script>', "<script>\n" + js + "\n</script>")
    single = inline_img(single, "assets/")
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(single)
    print("wrote", OUT, os.path.getsize(OUT))


if __name__ == "__main__":
    main()
