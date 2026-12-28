/* 王冠与山河 · 开局界面、事件弹窗、结算与帮助 */
(function () {
  'use strict';
  var LC = window.LC, G = LC.Game, C = LC.C;
  var U = LC.UI = LC.UI || {};
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  U.randomSeed = function () {
    var words = ['山河', '长河', '朔风', '赤霄', '云梦', '玄梁', '青芜', '大岚', '白鹿', '重明', '沧澜', '扶摇'];
    return words[Math.floor(Math.random() * words.length)] + '-' + Math.floor(Math.random() * 9000 + 1000);
  };

  U.showOverlay = function (html) {
    var ov = $('overlay'); ov.innerHTML = html; ov.classList.remove('hidden');
  };
  U.closeOverlay = function () {
    var ov = $('overlay'); if (!ov) return;
    ov.classList.add('hidden'); ov.innerHTML = ''; U.afterEvent = null; U._helpFromStart = false; U._manualFromStart = null;
  };
  // 0.7.23 治国手册：开局指引 / 系统教程 / 完整规则 合为一个弹窗，旧入口仍保留
  U.manualTabsHTML = function (tab) {
    var tabs = [['guide', '开局指引'], ['tutorial', '系统教程'], ['rules', '完整规则']];
    var h = '<div class="manual-tabs">';
    tabs.forEach(function (t) {
      h += '<button type="button" class="manual-tab' + (t[0] === tab ? ' on' : '') + '" data-action="manual-tab" data-mtab="' + t[0] + '">' + t[1] + '</button>';
    });
    return h + '</div>';
  };
  U.showManualShell = function (tab, body, actions, closeAction) {
    U._manualTab = tab;
    U.showModal({
      title: '治国手册', sub: '开局指引 / 系统教程 / 完整规则', body: U.manualTabsHTML(tab) + body,
      actions: actions, closable: true, closeAction: closeAction || 'help-close'
    });
  };
  U.showManual = function (tab, id) {
    if (tab === 'tutorial') return U.showTutorial(id || (C.TUTORIAL && C.TUTORIAL[U.tutorialIndex] ? C.TUTORIAL[U.tutorialIndex].id : 'intro'));
    if (tab === 'rules') return U.showHelp();
    return U.showGuide();
  };
  U._manualEnter = function () {
    if (U._manualFromStart === undefined || U._manualFromStart === null) U._manualFromStart = (!LC.state) && !!(document.querySelector('#overlay .start-screen'));
    U._helpFromStart = !!U._manualFromStart;
  };
  U.showModal = function (o) {
    var ov = $('overlay');
    var closeAction = o.closeAction || 'modal-close';
    var cls = 'modal ' + (o.cls || '') + (o.closable === false ? '' : ' closable');
    ov.innerHTML = '<div class="' + cls + '" data-closeaction="' + closeAction + '">' +
      '<div class="modal-top"></div>' +
      (o.closable === false ? '' : '<button class="modal-x" data-action="' + closeAction + '" title="关闭">×</button>') +
      '<div class="modal-head"><div class="modal-title">' + o.title + '</div>' + (o.sub ? '<span class="modal-sub">' + o.sub + '</span>' : '') + '</div>' +
      '<div class="modal-body">' + o.body + '</div>' +
      (o.actions ? '<div class="modal-actions">' + o.actions + '</div>' : '') +
      '</div>';
    ov.classList.remove('hidden');
    var body = ov.querySelector('.modal-body'); if (body) body.scrollTop = 0;
  };
  U.closeTopModal = function () {
    var ov = $('overlay'); if (!ov || ov.classList.contains('hidden')) return false;
    if (ov.querySelector('.start-screen')) return false;
    var m = ov.querySelector('.modal.closable'); if (!m) return false;
    U.handleAction(m.dataset.closeaction || 'modal-close', m);
    return true;
  };

  // ---------- 开局界面 ----------
  U.showStart = function (seed, fresh) {
    if (seed) U.previewSeed = seed;
    else if (fresh || !U.previewSeed) U.previewSeed = U.randomSeed();
    U.preview = G.newGame(U.previewSeed, { size: U.previewSize || 'standard' });
    U.renderStart();
  };
  U.renderStart = function () {
    var st = U.preview; if (!st) return;
    var cards = st.civs.map(function (c) {
      var ruler = G.getRuler(st, c), cap = G.getCity(st, c.capitalCityId);
      var rs = G.charStats(st, ruler);
      var traits = ruler.traits.map(function (tid) { var t = C.TRAITS[tid]; return t ? '<span class="trait' + (/怯懦|体弱|暴虐|贪婪|多疑/.test(t.name) ? ' bad' : '') + '" title="' + esc(t.desc) + '">' + esc(t.name) + '</span>' : ''; }).join('');
      return '<button class="nation-card" data-action="start-nation" data-civ="' + c.id + '">' +
        '<div class="nation-flag" style="background:' + c.color + '"></div>' +
        '<div class="nation-body">' +
          '<div class="flex between"><span class="nation-name">' + esc(c.name) + '</span><span class="nation-dyn">' + esc(c.dynasty) + '氏</span></div>' +
          '<div class="nation-ruler">国君 <b>' + esc(ruler.name) + '</b> · ' + ruler.age + ' 岁</div>' +
          '<div class="nation-stats"><span>武略 <b>' + rs.martial + '</b></span><span>智谋 <b>' + rs.intrigue + '</b></span><span>治国 <b>' + rs.stewardship + '</b></span><span>魅力 <b>' + rs.charisma + '</b></span><span>勇武 <b>' + rs.prowess + '</b></span></div>' +
          '<div class="nation-traits">' + traits + '</div>' +
          '<div class="small muted">都城 ' + esc(cap ? cap.name : '—') + ' · 人口 ' + (cap ? cap.pop : '—') + ' · 边境流寇环伺</div>' +
          '<div class="nation-go">执掌此国 ▸</div>' +
        '</div>' +
      '</button>';
    }).join('');
    var hasAuto = LC.Main && LC.Main.hasContinue && LC.Main.hasContinue();
    U.showOverlay(
      '<div class="start-screen">' +
        '<div class="start-title">王冠与山河</div>' +
        '<div class="start-sub">历 史 推 演 沙 盒 · 版本 ' + ((LC.C && LC.C.VERSION) || '0.7.31') + '</div>' +
        '<div class="start-blurb">一片程序生成的大陆，五个新兴之国。你将成为其中一国之君，在 <b>200 年</b>里经营城邑、点选国策、编练军团、驾驭朝堂、周旋列国——' +
          '既有<b>《文明》</b>式的城市与科技，也有<b>《钢铁雄心》</b>式的国策树与军团编制，<b>《十字军之王》</b>式的朝堂、特质与随机判定，还有<b>《骑马与砍杀》</b>式的国君亲征、俘将索赎与流寇清剿。</div>' +
        '<div class="seed-row"><label for="seedInput">世界种子</label><input id="seedInput" type="text" maxlength="24" value="' + esc(U.previewSeed) + '" spellcheck="false"><button class="btn" data-action="gen-world">生成新世界</button><span class="small muted">同一种子必得同一世界 · 换一批 = 换种子</span></div>' +
        '<div class="seed-row" style="margin-top:-6px"><label>地图尺度</label>' + Object.keys(LC.Map.SIZES).map(function (k) {
          var szk = LC.Map.SIZES[k];
          if (szk.reserved) return '<button class="btn small" disabled title="' + esc(szk.note || '预留端口') + '" data-action="set-size" data-size="' + k + '" data-reserved="1">' + esc(szk.label) + '</button>';
          return '<button class="btn small' + ((U.previewSize || 'standard') === k ? ' gold' : '') + '" data-action="set-size" data-size="' + k + '">' + esc(szk.label) + '</button>';
        }).join('') + '<span class="small muted">河流、山脉、关隘与战略点随地形生成 · 大型=标准×1.5，超大=标准×3</span></div>' +
        '<div class="nation-grid">' + cards + '</div>' +
        '<div class="start-foot">' +
          (hasAuto ? '<button class="btn gold" data-action="continue-autosave">继续上次推演</button>' : '') +
          '<button class="btn ghost" data-action="import">导入存档</button>' +
          '<button class="btn gold" data-action="custom-ruler" title="自选五维、词条与姓名，捏一位开国之君">自捏君主</button>' +
          '<button class="btn ghost" data-action="tutorial-open">新手教程</button>' +
          '<button class="btn ghost" data-action="help">玩法说明</button>' +
          '<span>点击上面任一国家即可开局</span>' +
        '</div>' +
        '<div class="start-tips">' +
          '<div class="start-tip"><b>城邑与拓荒</b><span>城墙、粮仓、市集靠生产营造；造「拓荒队」去无主之地（距他城 ≥3 格）建城，扩张人口与税基。</span></div>' +
          '<div class="start-tip"><b>国策与科技</b><span>四条国策支线可走 5 层，同层两案互斥；科研用科研点解锁兵种与新建筑，进度永不清零。</span></div>' +
          '<div class="start-tip"><b>军团与亲征</b><span>自定步/弓/骑/甲的编制再征募；主将武略加成，国君亲征破城有额外威望。可拆分、会合。</span></div>' +
          '<div class="start-tip"><b>朝堂与宿命</b><span>授官、外放令长、领兵、联姻、生育、继承；随机事件靠国君属性判定；战后可俘敌将并索赎、释放或处决。</span></div>' +
        '</div>' +
      '</div>');
  };

  // ---------- 0.6 新手教程：每节「是什么 / 有什么用 / 怎么用」 ----------
  U.tutorialAllHTML = function () {
    return (C.TUTORIAL || []).map(function (c, i) {
      return '<div class="card" style="margin-bottom:8px"><div class="card-title">' + (i + 1) + '. ' + esc(c.title) + '</div>' +
        '<div class="small"><b>是什么：</b>' + c.what + '</div>' +
        '<div class="small" style="margin-top:2px"><b>有什么用：</b>' + c.why + '</div>' +
        '<div class="small" style="margin-top:2px"><b>怎么用：</b>' + c.how + '</div></div>';
    }).join('');
  };
  U.showTutorial = function (id) {
    U._manualEnter();
    var list = C.TUTORIAL || [];
    var idx = 0;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) { idx = i; break; }
    U.tutorialIndex = idx;
    U.renderTutorial();
  };
  U.renderTutorial = function () {
    var list = C.TUTORIAL || []; if (!list.length) return;
    var idx = Math.max(0, Math.min(list.length - 1, U.tutorialIndex || 0));
    var cur = list[idx];
    var nav = list.map(function (c, i) {
      return '<button class="btn small' + (i === idx ? ' gold' : ' ghost') + '" data-action="tutorial-open" data-id="' + c.id + '">' + (i + 1) + '. ' + esc(c.title) + '</button>';
    }).join('');
    var body = '<div class="small muted" style="margin-bottom:8px">第 ' + (idx + 1) + ' / ' + list.length + ' 节 · 每节说明：是什么 / 有什么用 / 怎么用</div>' +
      '<div class="flex" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">' + nav + '</div>' +
      '<div class="card"><div class="card-title">' + esc(cur.title) + '</div>' +
      '<div class="small" style="margin-top:4px"><b>是什么：</b>' + cur.what + '</div>' +
      '<div class="small" style="margin-top:6px"><b>有什么用：</b>' + cur.why + '</div>' +
      '<div class="small" style="margin-top:6px"><b>怎么用：</b>' + cur.how + '</div></div>';
    var actions = '<button class="btn ghost small" data-action="tutorial-prev"' + (idx === 0 ? ' disabled' : '') + '>上一节</button>' +
      '<button class="btn gold small" data-action="tutorial-next"' + (idx === list.length - 1 ? ' disabled' : '') + '>下一节</button>' +
      '<button class="btn ghost small" data-action="modal-close">关闭</button>';
    U.showManualShell('tutorial', body, actions, 'modal-close');
  };

  // ---------- 帮助 / 指引 ----------
  U.showHelp = function () {
    U._manualEnter();
    var body =
      '<div class="sub-title" style="margin-top:0">目标</div>' +
      '<div class="result-text small">立国后推演至第 200 年，按城市、疆域、人口、科技、国策、奇观、威望、文化、金库等评功业。胜利路径：<b>统治</b>（所有原始首都）、<b>一统</b>（灭尽列国）、<b>高分</b>（200 年列国第一）、<b>经济</b>（贸易份额 40% + 顺差 > 8 + 活跃商路 ≥4 + 保持 5 年，阈值可调）、<b>文化</b>（全图 60% 城市认可我国文化 + 文化影响力份额 ≥25% + 2 座奇观 + 保持 5 年；经济/文化均须第 81 年起结算）；胜利后可继续沙盒。也可在「纪事」页提前评定。</div>' +
      '<div class="sub-title">地图操作</div>' +
      '<ul class="notice-list">' +
        '<li>点击<b>己方军队</b>选中，金边格＝可移动，<b>红格＝可进攻</b>（需先向该国宣战）。右键取消选中。</li>' +
        '<li>选中<b>拓荒队</b>时，<b style="color:#9fe0a0">绿色格</b>为可建城/建镇的格子；<b>工程队</b>只显示金边可达格，没有绿色可建城格，走到目标格后在军团页修驰道、架桥或改良。</li>' +
        '<li>点红格不会立刻开战：先弹出<b>战前评估</b>，逐项列出攻守战力来源（基础战力、兵种克制、全局修正、主将与武略/勇武/特质、骑军地形、渡河、夹击、等级、补给、组织度、士气、天气、战线、堡垒、水师、地形契合等），并给出三战术（稳守/突击/包抄）× 三阵型的预计胜率，以及换将/换编制/换阵型的差额估算。确认后才开战，可点「再想想」取消。</li>' +
        '<li><b>滚轮缩放、拖拽平移</b>地图；左上角＋/－/全图按钮；右上角小地图点哪跳哪。</li>' +
            '<li>军团<b>不会自动合并</b>：选中军团后，若相邻格或同格有友军，军团页会出现「与此军会合」按钮（同格免费，相邻消耗 1 行军力；城内拆分出的军团可直接合回）。选中 ≥2 队的军团可「拆分」。</li>' +
        '<li>点击<b>城市</b>打开城邑面板；点击领地格显示地块信息与所属城市。</li>' +
        '<li>军队不能进入未宣战国家的领土；<b>小河</b>可涉渡（多耗 1 行军力，渡河进攻 −25%）；<b>大河</b>只有<b>渡口</b>或<b>桥</b>才能过；<b>山地</b>不可通行，只能走山间<b>关隘</b>。大江下游是<b>河格</b>：陆路只能从河格上的渡口通过；陆军不能自己下水，须由水师运载；水师可沿河格航行。</li>' +
      '</ul>' +
      '<div class="sub-title">每年可做的事</div>' +
      '<ul class="notice-list">' +
        '<li><b>城市</b>：选建筑或编制征募（征募即扣金与人力，生产完成后在本地成军）；拓荒队 18 金 + 26 生产。</li>' +
        '<li><b>国策</b>：点亮起的节点开始推行，每年 +1 进度。同层互斥项一旦选定，另一项永久锁死。</li>' +
        '<li><b>军团</b>：改编制、点选军团、指派主将（国君可亲征）；征募在「城市」页进行。</li>' +
        '<li><b>工程队与驰道</b>：城市页可组建工程队（15金+20生产）。选中工程队后可在军团页：修<b>驰道</b>（8金，进入此格少耗 1 行军力）、<b>架桥</b>（小河 10 金、大河 25 金且需营造术，耗工程队行动力；可过大河且渡河进攻免减益）、修<b>农田/牧场/矿场/林场/堡垒</b>（8～12金，须在本国领地，每格一种；普通牧场限普通平原/草原，沙漠平原与荒漠不可修；堡垒使驻守军队防御 +15%）。改良产出在该格被城市工作时计入。</li>' +
        '<li><b>镇（次级聚落）</b>：拓荒队到无主之地选「在此建城」，或在本国已领有领土（两城之间）建镇：镇只须离任何城/镇 ≥2 格且非城中心，选中拓荒队后面板显示「在此建镇」是否可用。镇没有营造队列，生产按 100%/130%（矿冶）/160%（商埠）折为金收；可选一次专精：农本镇（粮+3、增长+30%）、矿冶镇、商埠、军镇（城防+35%、每年+2人力）。花 100+人口×8 金可升格为城。</li>' +
        '<li><b>朝臣任务</b>：闲居朝臣可派「督造（各城生产 +0.6+治国×0.15）」「通商（金 +1+治国×0.2）」「兴学（科研 +1+智谋×0.25、文化+0.5）」「招抚（人力 +1+魅力×0.2、稳定+0.15）」「出使（列国关系 +0.1+魅力×0.02 至多 50、威望+0.3）」，与官职/领军/令长互斥。</li>' +
        '<li><b>港口、水师与海战</b>：临海城市营建「港口」（需营造术）并研究「航海术」后，可造战船（12金+22生产，海战）与运输船（8金+16生产，每艘载 2 队陆军）。造好后在城外水面出现可选中的<b>水师</b>（地图上标「舰」），可选中移动、合并、载陆军登船/登陆、在浅海与河格航行；研「远洋术」后可入深海。选中相邻的己方陆军可在军团面板点「登船」；选中载兵水师后可选择相邻陆格登陆；点红格中的敌水师先弹战前评估、再打海战。海外海寇船队须以水师清剿。</li>' +
        '<li><b>朝堂</b>：给满 16 岁的朝臣授两职之一（大司马加攻防、丞相加金收与生产）、派任朝臣任务、领军，或外放为令长；每名朝臣只任一职。令长按属性给所在城加成：治国→生产与金收、智谋→科研与文化、武略→城防、魅力→人口增长。</li>' +
        '<li><b>国君属性</b>：武略→攻防与城防；治国→金收生产；智谋→科研文化与判定；魅力→赠礼效果（每点 +2%）并让稳定逐年回升到「30+魅力×3」；勇武→国君/主将领军时每点攻 +0.6%、防 +0.4%，并用于个人武艺判定。</li>' +
        '<li><b>外交</b>：赠礼（25 金）改善关系；宣战后才能越境与攻城；议和被接受与否取决于力量对比与战事时长。</li>' +
'<li><b>军饷与国库</b>：军饷每年支付；全国军团超过 20 队后，每多 1 队全军军饷 +0.8%（最高 ×2）。国库超过 1500 金时，岁末赏赉三军群臣，超出部分每 100 金折 1 点威望。</li>' +
      '</ul>' +
      '<div class="sub-title">商贸与商战</div>' +
      '<ul class="notice-list">' +
        '<li><b>贸易协定</b>：在「外交 → 商贸面板」与愿意通商的国家签约；贸易量按人口、城市、关系、港口与首都距离折算，并显示世界/本国出口、进口、顺差、份额与活跃商路。</li>' +
        '<li><b>关税</b>：每国 0～40%，可随时增减；关税越高，贸易量越低但进口税收入越高。战争、任一方禁运都会让该路立即断贸。</li>' +
        '<li><b>商战</b>：花金进行「倾销」（3 年，出口份额 +15%）或「市场垄断」（5 年，+25%），会恶化关系。经济胜利需要贸易份额 ≥40%、顺差 > 8、活跃商路 ≥4 条并保持 5 年；前三个阈值可在商贸面板调整（份额 40～60、保持 5～10、顺差下限，商路数固定 4）。经济/文化胜利须第 81 年起（发展时代）才结算。</li>' +
      '</ul>' +
      '<div class="sub-title">文化、政策卡与国策</div>' +
      '<ul class="notice-list">' +
        '<li><b>文化用途</b>：① 花 25 文化为当前国策 +1 年进度；② 在国策页研习政策卡（12 张，基础 8 槽，完成「礼乐制度」+2 槽至 10）；③ 累积文化影响力，争取文化胜利。</li>' +
        '<li><b>国策树</b>：四条主支线已扩至 8 层（后期国策：政通人和/天下强军/万世文教/四海一家），另有法家·变法、纵横·邦交、货殖·商工三条支线（各 3 层）；变法国策与变法图强/平准均输互斥，纵横捭阖与天下共主互斥。未解锁的风味国策仍三选一。</li>' +
        '<li><b>开局词条（天命词条）</b>：每局自动滚 10 条（白 4 / 蓝 3 / 紫 2 / 金 1），取 2 正 1 负生效；可在国策页查看本局词条池。国君的性格词条会触发对应国史事件。</li>' +
        '<li><b>文化胜利（文化传播）</b>：每个城市有「认可的文化」。本土文化有主场加成（15 分），外来文化按全球文化影响力（份额×0.45 + 奇观×2.5 + 政策卡×0.5）与传播渠道（通商 +10、同盟 +12、姻亲 +8、同教 +8、邻近 +6；交战 −20）计算；超过本土 4 分以上时该城改认该文化。全图 ≥60% 城市认可我国文化 + 文化影响力份额 ≥25% + 至少 2 座世界奇观 + 保持 5 年即触发「文明灯塔」，失去奇观、认可率跌破 60% 或份额跌破 25% 会清零保持年数；须第 81 年起（发展时代）才结算。</li>' +
      '</ul>' +
      '<div class="sub-title">伟人与宗教</div>' +
      '<ul class="notice-list">' +
        '<li><b>伟人</b>：文化（文豪）、奇观（工师）、商贸（大商）、战功（名将）里程碑各招来一位；每位有 1 个独特特质和 1 个主动能力（冷却 5 年）。伟人可像普通朝臣一样任官、拜将、外放县令，会老死，战败可能被俘；「朝堂 → 伟人」可直接使用主动能力。</li>' +
        '<li><b>宗教</b>：敬天教、祖先崇拜、文庙学统、山川信仰、财神商道五选一（不可更改）；每座神庙每年 +2 信仰，40 信仰祈请 5 年神眷。传教需要活跃商路、姻亲或文化优势；同教商路贸易量 +10%。</li>' +
      '</ul>' +
      '<div class="sub-title">时代、危机与奇观</div>' +
      '<ul class="notice-list">' +
        '<li>时代按 开篇→启蒙→发展→争霸→终章（各 40 年，共 200 年）推进；顶栏「本年」显示当前最优先的建议，点开「本年要点」可看时代目标与最该做的三件事。第 80 年后进入后期危机事件池；科技/国策成本曲线后移，不鼓励前期点满。</li>' +
        '<li>世界奇观全图唯一、先建成者得；失落后进入「夺回/超越」目标并获得文化替代。顶栏「更多」可展开威望、军力、水师、天时与分数等次要数值。</li>' +
        '<li><b>开局引导</b>：开局前 15 年（未领奖前）城市页会列出五项任务（国策、科研、朝堂任事、择教、通商），完成奖励 30 金 + 5 威望。</li>' +
      '</ul>' +
      '<div class="sub-title">战斗与俘虏</div>' +
      '<ul class="notice-list">' +
        '<li><b>会战分三段</b>：前哨（低强度试探）→ 主力（决战）→ 追击（主力胜方获得追击加成）。战报会逐段列出双方战力与折损队数。胜者推进/破城，败者退往最近己城。</li>' +
        '<li><b>兵种克制</b>：步兵克骑（×1.30）、重甲克步（×1.25）；骑兵克弓（×1.35）但被步兵/重甲克制；弓手克步（×1.20）。按敌军兵种占比加权。</li>' +
        '<li><b>地形</b>：丘陵 +35%、森林 +25%、关隘 +45%、冻土 +10%、平原 +5%、沙漠平原 +0% 守方防御；骑兵在普通平原/草原/荒漠/沙漠平原 +25%×骑军占比，在森林/丘陵 −30%，在关隘 −35%。荒漠少粮、冻土贫瘠；沙漠平原可通行，但普通牧场只能修在普通平原或草原。</li>' +
        '<li><b>骑兵机动</b>：军团行军力 = 最慢兵种行军力 + 骑军占比×2（四舍五入）。纯骑军 6 点，骑步弓混编 4 点，纯步 3 点。地形行军消耗 1～2，渡小河再 +1。</li>' +
        '<li><b>地形契合</b>：主将按武略/智谋/勇武取最高两项定地形倾向（武略→丘陵/关隘/高原/森林；智谋→森林/丘陵/湿地/疏林；勇武→平原/草原/荒漠/沙漠平原；并列都按主）。匹配当前地形时主属性每点 +1%、第二属性每点 +0.5%，乘编制适性占比（步→森林/丘陵/沼泽/疏林；弓→森林/丘陵/高原/疏林；骑→平原/草原/荒漠/沙漠平原；重→关隘/丘陵/高原）；带攻防修正的作战特质再 +2 个百分点；总封顶 +12%，攻防同加。野战、攻城攻守同规则，AI 同用。</li>' +
        '<li><b>战术</b>：稳守（攻 ×0.95、自损 ×0.8）、突击（攻 ×1.10、自损 ×1.1、破城伤害 +10%）、包抄（需骑军≥25%，攻 ×1.18 且无视守方地形防御）。</li>' +
        '<li><b>攻城</b>：攻方（含攻城术、战术）与「城防基础 + 城内驻军」比较；胜则削减城防，城防归零破城，败则折兵。城防每回合自动修复 10。</li>' +
        '<li><b>战略点</b>：铁矿（生产 +6%）、牧马地（人力 +8%）、盐场（金收 +8%）、粮仓之地（粮食 +8%）、文脉之地（科研 +8%、文化 +5%）；领有即生效，地块另有产出加成。关隘/渡口归谁所有也带来小加成。</li>' +
        '<li><b>俘将</b>：击败敌军有概率俘获其主将（国君亲征突围不会被俘）。在「朝堂 → 阶下战俘」可索赎、释放或处决。</li>' +
        '<li><b>流寇与海寇</b>：第 6 年起山林会不时聚集流寇，只会出现在与城市陆路连通的陆块上；海外孤岛会出现<b>海寇</b>，须有水师渡海才能清剿。</li>' +
      '</ul>' +
      '<div class="sub-title">存读档</div>' +
      '<ul class="notice-list"><li>「存档/读档」用浏览器本地存档（自动存档在每年结束时更新）；「导出」生成 JSON 文件可分享，对方在开始界面「导入存档」即可续玩。</li></ul>' +
      '<div class="note">本作当前为单机原型：不连服务器、不依赖联网资源，整包即开即玩。</div>';
    U.showManualShell('rules', body, '<button class="btn gold" data-action="help-close">知道了</button>', 'help-close');
  };
  U.closeHelp = function () {
    var fromStart = !!(U._helpFromStart || U._manualFromStart);
    U._helpFromStart = false; U._manualFromStart = null;
    if (fromStart) { U.closeOverlay(); U.renderStart(); }
    else { U.closeOverlay(); if (LC.state) { U.render(); if (U.checkStates) U.checkStates(); } }
  };
  U.closeManual = function () {
    if (U._manualFromStart) { U.closeHelp(); return; }
    U.closeOverlay();
    if (LC.state) { U.render(); if (U.checkStates) U.checkStates(); }
  };
  U.showGuide = function () {
    U._manualEnter();
    var body =
      '<div class="result-text small" style="line-height:1.85">' +
      '<b>开局五步</b>（漏做时点「结束本年」会先提醒你，并带你到未完成项）：<br>' +
      '① <b>城市</b>：点地图上的都城，在「城市」页选一座建筑（先建市集/粮仓稳收入）或征募一队兵；开局金 80、人力 25，先算着花。<br>' +
      '② <b>国策</b>：到「国策」页点一个亮起的节点开始推行（每年 +1 进度，同层互斥）。<br>' +
      '③ <b>科技</b>：到「科技」页选一项研究；想渡海，早点走「营造术」→「航海术」。<br>' +
      '④ <b>拓荒与工程</b>：城市可征募拓荒队（无主空地建城，或在本国两城之间离城/镇 ≥2 格处建镇）与工程队（修驰道、架桥、改良农田/矿场/林场/堡垒）。<br>' +
      '⑤ <b>军队</b>：点地图上的军团，金边格可移动；点红格会先弹<b>战前评估</b>（拆解攻守、胜率、三种战术），确认后才开战；相邻友军可夹击。<br>' +
      '之后：临海城建港口→研航海术→造战船/运输船，城外水面会出现可选中的水师，可载陆军登船渡海、登陆、打海寇；外交页可赠礼、联姻、宣战；朝堂可授官、外放令长、派朝臣任务。<br>' +
      '新：开始界面可「自捏君主」（36 点五维＋2 正面 1 负面词条）；朝堂里可培养国君与朝臣（经验满 100 升级加属性，每年限一次）、下诏「察举求贤」（成功率随科技/国策/文化提高，三年一次）。城市页可营造世界奇观（全图唯一）；国策页满足条件后会出现风味国策（三国风味三选一）；顶栏「天时」显示当年天气；军团长面板可「预设自动行军」多回合走到目标格。<br>' +
      '地图：滚轮缩放、拖拽平移、右上小地图跳转。山地只能走关隘；大江有河格（陆路只能从渡口过，水师可沿河格航行）。' +
      '</div>' +
      '<div class="note" style="margin-top:10px">提示：任何时候点顶栏「指引」可再看这份说明；点「帮助」查看完整规则。</div>';
    U.showManualShell('guide', body, (LC.state && LC.state.onboard ? '<button class="btn ghost" data-action="guide-replay">开始步进引导</button> ' : '') +
      '<button class="btn gold" data-action="guide-close">' + (U._manualFromStart ? '返回选国' : '开始治国') + '</button>', 'guide-close');
  };

  // ---------- 事件 ----------
  U.effectsSummary = function (eff) {
    if (!eff) return '';
    var parts = [];
    Object.keys(eff).forEach(function (k) {
      if (C.EFFECT_LABELS[k]) parts.push(C.EFFECT_LABELS[k] + ' ' + (eff[k] > 0 ? '+' : '') + eff[k]);
      else if (k === 'rulerStat') { var rs = eff[k]; Object.keys(rs).forEach(function (sk) { parts.push(C.STAT_NAMES[sk] + ' ' + (rs[sk] > 0 ? '+' : '') + rs[sk]); }); }
      else if (k === 'addTrait') parts.push('国君获得新特质');
      else if (k === 'addCourtier') parts.push('有贤才入朝');
    });
    return parts.join('，');
  };
  U.showEvent = function (id, cb) {
    var s = LC.state; var ev = C.EVENT_BY_ID[id];
    if (!s) return;
    if (U.sfx) U.sfx('event');
    if (!ev) { s.pendingEvent = null; if (cb) cb(); return; }
    U.afterEvent = cb || null;
    var civ = s.civs[s.playerCiv]; var ruler = G.getRuler(s, civ);
    var body = '<div class="result-text" style="font-size:14px;line-height:1.85">' + esc(G.eventText(s, ev.text)) + '</div><div style="margin-top:14px">';
    ev.choices.forEach(function (ch, i) {
      var hint;
      if (ch.stat) {
        var p = Math.round(G.choiceChance(s, civ, ch) * 100);
        var val = ruler ? G.charStats(s, ruler)[ch.stat] : 5;
        hint = '<span class="chk">' + C.STAT_NAMES[ch.stat] + '判定 · 成功率约 ' + p + '%（国君' + C.STAT_NAMES[ch.stat] + ' ' + val + '，需 ' + ch.dc + '）</span>';
      } else hint = '<span class="chk">直接生效</span>';
      body += '<button class="choice-btn" data-action="event-choice" data-i="' + i + '">' + esc(ch.label) + hint + '</button>';
    });
    body += '</div>';
    U.showModal({ title: '纪事 · ' + esc(G.eventText(s, ev.title)), sub: '第 ' + s.year + ' 年', body: body, closable: false });
  };
  U.onEventChoice = function (i) {
    var s = LC.state; if (!s) return;
    var civ = s.civs[s.playerCiv];
    var res = G.resolveEventChoice(s, civ, i);
    if (!res || res.ok === false) { U.toast(res && res.msg || '无法处理', 'bad'); return; }
    var eff = U.effectsSummary(res.effects);
    var body = '<div class="result-text">' + esc(res.text) + '</div>';
    if (eff) body += '<div class="effect-line">效果：' + esc(eff) + '</div>';
    if (res.stat) body += '<div class="small muted" style="margin-top:8px">' + C.STAT_NAMES[res.stat] + '判定：' + (res.success ? '成功' : '失败') + '</div>';
    U.showModal({ title: esc(res.title), sub: '第 ' + s.year + ' 年', body: body, actions: '<button class="btn gold" data-action="event-continue">继续</button>', closable: false });
  };
  U.onEventContinue = function () {
    var cb = U.afterEvent; U.afterEvent = null;
    if (cb) { cb(); LC.Main.autosave(); }
    else { U.closeOverlay(); LC.Main.autosave(); U.render(); U.checkStates(); }
  };

  // ---------- 岁末结算 ----------
  U.showSummary = function (res) {
    var s = LC.state, civ = s.civs[s.playerCiv];
    var body = '';
    if (civ.alive) {
      var inc = G.civIncome(s, civ);
      var active = civ.research ? C.TECH_BY_ID[civ.research] : null;
      var focus = civ.focus ? C.FOCUS_BY_ID[civ.focus] : null;
      body += '<div class="flex wrap" style="gap:6px;margin-bottom:10px">' +
        '<span class="chip"><span class="lab">金</span><b>' + Math.round(civ.gold) + '</b><span class="delta ' + (inc.gold >= 0 ? 'pos' : 'neg') + '">' + (inc.gold >= 0 ? '+' : '') + LC.UI.fmt(inc.gold) + '</span></span>' +
        '<span class="chip"><span class="lab">人力</span><b>' + Math.round(civ.manpower) + '</b></span>' +
        '<span class="chip"><span class="lab">稳定</span><b>' + Math.round(civ.stability) + '</b></span>' +
        '<span class="chip"><span class="lab">威望</span><b>' + Math.round(civ.prestige) + '</b></span>' +
        '<span class="chip"><span class="lab">分数</span><b>' + G.score(s, civ) + '</b></span>' +
        '</div>';
      body += '<div class="small muted" style="margin-bottom:8px">' +
        (active ? '研究：' + esc(active.name) + ' ' + Math.floor(civ.techProgress[active.id] || 0) + '/' + active.cost : (C.TECHS.some(function (t) { return G.techAvailable(civ, t); }) ? '研究：未选课题' : '研究：科技已尽')) + ' · ' +
        (focus ? '国策：' + esc(focus.name) + ' ' + Math.min(civ.focusProgress[focus.id] || 0, focus.cost) + '/' + focus.cost : '国策：未选') +
        ' · 科研点库存 ' + Math.round(civ.sciPool || 0) + '</div>';
    }
    var notices = (res && res.notices) || [];
    if (notices.length) {
      body += '<div class="sub-title" style="margin-top:4px">本年要事</div><ul class="notice-list">' +
        notices.slice(0, 40).map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') +
        (notices.length > 40 ? '<li class="faint">……另有 ' + (notices.length - 40) + ' 条，详见「纪事」</li>' : '') + '</ul>';
    } else {
      body += '<div class="note">这一年风平浪静，列国各安其位。</div>';
    }
    var adv = U.yearAdvice ? U.yearAdvice() : [];
    if (adv.length) {
      body += '<div class="sub-title" style="margin-top:8px">下一年要点</div>' + U.adviceButtonsHTML(adv);
    }
    var finished = (res && res.finished) || s.finished;
    body += '<div class="small faint" style="margin-top:8px">第 ' + s.year + ' 年 · 第 ' + s.turn + ' 回合' + (finished ? ' · 已至推演终点' : '') + '</div>';
    U.summaryFinished = !!finished;
    U.showModal({
      title: '岁末结算', sub: '第 ' + ((res && res.year) || s.year) + ' 年', body: body, closable: false,
      actions: '<label class="skip-sum" title="勾选后岁末不再弹出摘要，要事仍写入纪事页"><input type="checkbox" data-change="skip-summary"' + (U.skipSummary ? ' checked' : '') + '> 不再提示岁末摘要</label>' +
        '<button class="btn gold" data-action="summary-continue">' + (finished ? '评定功业' : '进入下一年') + '</button>'
    });
  };
  U.onSummaryContinue = function () {
    U.closeOverlay(); U.sfx('confirm');
    if (U._lastTurnDeltas) U._floatOnce = U._lastTurnDeltas;
    if (LC.state) { U.render(); U.checkStates(); }
  };

  // ---------- 结局 ----------
  U.checkStates = function () {
    var s = LC.state; if (!s) return false;
    var civ = s.civs[s.playerCiv];
    if (!civ.alive) { U.showDefeat(); return true; }
    if (G.checkVictory) G.checkVictory(s, false);
    // 0.5.0：宣战通报 / 求和提案 / 索贡 —— 依次弹窗
    if (s.warAlerts && s.warAlerts.length) { U.showWarAlert(s.warAlerts.shift()); return true; }
    if (s.peaceOffers && s.peaceOffers.length) { U.showPeaceOffer(s.peaceOffers[0]); return true; }
    if (s.tributeDemands && s.tributeDemands.length) { U.showTributeDemand(s.tributeDemands[0]); return true; }
    if (s.ceremony && !U.ceremonyShowing) { U.ceremonyShowing = true; U.showCeremony(s.ceremony); return true; }
    if (s.pendingEraChoice) { U.showEraChoice(); return true; }
    if (s.victoryQueue && s.victoryQueue.length) {
      var v = s.victoryQueue.shift();
      var vt = C.VICTORY_TYPES[v && v.type ? v.type : v];
      if (vt) { U.showFinal(vt.title, vt.id); return true; }
    }
    if (s.rivalVictory && !s.rivalVictory.acked) { U.showRivalVictory(s.rivalVictory); return true; }
    if (s.eraEvents && s.eraEvents.length) { U.showEraEvent(s.eraEvents.shift()); return true; }
    if (s.finished) { U.showFinal('功业评定'); return true; }
    return false;
  };
  U.showEraEvent = function (ev) {
    if (!ev) return;
    U.afterEvent = null;
    var s = LC.state;
    var body = '<div class="big-text">' + esc(ev.title) + '</div>' +
      '<div class="result-text" style="font-size:14px;line-height:1.9">' + esc(ev.text) + '</div>' +
      '<div class="note" style="margin-top:10px">' + (ev.war ? '世界大战：五国尽入战局，胜者与败者将获固定词条。' : '时代推进：请继续经营，可看「本年要点」里的当前目标。') + '</div>';
    U.showModal({ title: ev.war ? '世界大战' : '时代推进', sub: '第 ' + ((s && s.year) || ev.year || 1) + ' 年', body: body, closable: false,
      actions: '<button class="btn gold" data-action="event-continue">继续</button>' });
  };
  // ---------- 0.6.3-fix 时代评定：君主特质 + 国家精神 各选一 ----------
  U.eraPick = null;
  U.showEraChoice = function () {
    var s = LC.state; if (!s || !s.pendingEraChoice) return;
    if (U.sfx) U.sfx('event');
    var pc = s.pendingEraChoice, opts = pc.options;
    if (!U.eraPick || U.eraPick.era !== pc.era) U.eraPick = { era: pc.era, trait: null, spirit: null };
    function cards(list, kind, pickedId, lookup) {
      return list.map(function (id) {
        var it = lookup(id); if (!it) return '';
        var sel = pickedId === id;
        return '<button class="choice-btn' + (sel ? ' sel' : '') + '" data-action="era-pick" data-kind="' + kind + '" data-id="' + id + '">' +
          esc(it.name) + '<span class="chk">' + esc(it.desc || '') + '</span></button>';
      }).join('');
    }
    var body = '<div class="result-text small">「' + esc(opts.eraName) + '」时代落幕。请为这一时代作结：选择一项<b>君主特质</b>（随当前君主）与一项<b>国家精神</b>（国家永久，上限 4 个，满了替换最旧）。</div>' +
      '<div class="sub-title">君主特质（三选一）</div>' + cards(opts.traits, 'trait', U.eraPick.trait, function (id) { return C.TRAITS[id]; }) +
      '<div class="sub-title">国家精神（三选一）</div>' + cards(opts.spirits, 'spirit', U.eraPick.spirit, function (id) { return C.ERA_SPIRIT_BY_ID[id]; });
    var ready = !!(U.eraPick.trait && U.eraPick.spirit);
    U.showModal({
      title: '时代评定 · ' + (opts.eraName || '') + '时代', sub: '第 ' + (s.year - 1) + ' 年', body: body, cls: 'wide', closable: false,
      actions: '<button class="btn gold" data-action="era-confirm"' + (ready ? '' : ' disabled style="opacity:.45;cursor:not-allowed"') + '>确认评定</button>'
    });
  };
  // ---------- 0.5.0 战争通报 / 求和提案 / 索贡 ----------
  U.showWarAlert = function (al) {
    var s = LC.state; if (!s) return;
    var civ = s.civs[s.playerCiv], foe = G.getCiv(s, al.by); if (!foe) return;
    var myP = Math.round(G.civMilitaryPower(s, civ)), foeP = Math.round(G.civMilitaryPower(s, foe));
    var targetCity = null, bestD = 999;
    civ.cities.forEach(function (cid) {
      var c = G.getCity(s, cid); if (!c) return;
      var d = 999;
      foe.cities.forEach(function (fid) { var fc = G.getCity(s, fid); if (fc) d = Math.min(d, LC.Map.tileDist(s, c.tile, fc.tile)); });
      if (d < bestD) { bestD = d; targetCity = c.name; }
    });
    var body = '<div class="result-text"><b>' + esc(foe.name) + '</b> 向我国宣战！</div>' +
      '<div class="card tight"><div class="flex between small"><span>' + esc(foe.name) + ' 军力</span><b>' + foeP + '</b></div>' +
      '<div class="flex between small"><span>我国军力</span><b>' + myP + '（敌我比 ' + (myP > 0 ? (foeP / myP).toFixed(2) : '—') + '）</b></div>' +
      '<div class="flex between small"><span>可能目标</span><b>' + esc(targetCity || '—') + '（距其最近的我方城邑）</b></div></div>' +
      '<div class="small" style="margin-top:6px">建议：① 点下方「紧急征召」立刻编成一队新军（花金与人力，3 年 1 次）；② 派兵守住靠边的城、优先城墙；③ 去外交页可尝试议和或赠礼；④ 兵少时先合兵守城。</div>';
    U.showModal({ title: '宣战通报', sub: '第 ' + al.year + ' 年', body: body, cls: 'wide', closable: true, closeAction: 'modal-close',
      actions: '<button class="btn" data-action="war-levy">紧急征召</button><button class="btn" data-action="war-diplo">去外交页</button><button class="btn gold" data-action="modal-close">知道了</button>' });
    U.render();
  };
  U.showPeaceOffer = function (o) {
    var s = LC.state, foe = G.getCiv(s, o.civ);
    if (!foe) { s.peaceOffers = (s.peaceOffers || []).filter(function (x) { return x !== o; }); return; }
    var terms = '';
    if (o.tribute > 0) terms += '，要求赔款 <b>' + o.tribute + '</b> 金';
    if (o.cedeCityId) terms += '，并愿割让 <b>' + esc(o.cedeCityName || '一城') + '</b> 给我国';
    var body = '<div class="result-text">' + esc(foe.name) + ' 遣使求和' + (terms ? terms + '。' : '，无条件停战。') + '</div>' +
      '<div class="small muted">接受后双方停战，且 5 年内不能再向对方宣战；拒绝会令对方关系恶化。</div>';
    U.showModal({ title: '求和提案', sub: '第 ' + o.year + ' 年', body: body, closable: false,
      actions: '<button class="btn" data-action="peace-reject" data-civ="' + o.civ + '">拒绝</button><button class="btn gold" data-action="peace-accept" data-civ="' + o.civ + '">接受' + (o.tribute > 0 ? '（赔款 ' + o.tribute + ' 金）' : (o.cedeCityId ? '（收 ' + esc(o.cedeCityName || '城') + '）' : '')) + '</button>' });
  };
  U.showTributeDemand = function (d) {
    var s = LC.state, foe = G.getCiv(s, d.from);
    if (!foe) { s.tributeDemands = (s.tributeDemands || []).filter(function (x) { return x !== d; }); return; }
    var body = '<div class="result-text"><b>' + esc(foe.name) + '</b> 恃强索贡：要我方献金 <b>' + d.amount + '</b> 金，否则兵戎相见。</div>' +
      '<div class="small muted">交贡：国库 −' + d.amount + ' 金，换 5 年停战；拒绝：对方来年很可能宣战。</div>';
    U.showModal({ title: '索贡', sub: '第 ' + d.year + ' 年', body: body, closable: false,
      actions: '<button class="btn" data-action="tribute-reject" data-civ="' + d.from + '">拒绝</button><button class="btn gold" data-action="tribute-accept" data-civ="' + d.from + '">交贡（−' + d.amount + ' 金）</button>' });
  };
  U.showCeremony = function (c) {
    if (!c) return;
    var body = '<div class="big-text">' + esc(c.title) + '</div>' +
      '<div class="result-text" style="font-size:13.5px;line-height:1.9">' + esc(c.body) + '</div>' +
      '<div class="note" style="margin-top:10px">史官已将此事录入《亡国者列传》。</div>';
    U.showModal({ title: esc(c.title), sub: '第 ' + c.turn + ' 年', body: body, closable: false, actions: '<button class="btn gold" data-action="ceremony-close">续观史册</button>' });
  };
  U.showFinal = function (title, victoryType) {
    var s = LC.state; if (!s) return;
    if (U.sfx) U.sfx('victory');
    var ev = G.evaluate(s);
    var civ = s.civs[s.playerCiv];
    var vt = victoryType && C.VICTORY_TYPES ? C.VICTORY_TYPES[victoryType] : null;
    var myRank = ev.rows.findIndex(function (r) { return r.civId === s.playerCiv; }) + 1;
    var mine = ev.rows.find(function (r) { return r.civId === s.playerCiv; });
    var rows = ev.rows.map(function (r, i) {
      return '<div class="rank-row ' + (r.alive ? '' : 'dead ') + (r.civId === s.playerCiv ? 'me' : '') + '">' +
        '<span class="rk">' + (i + 1) + '</span>' +
        '<span class="rn"><span class="dot" style="background:' + r.color + ';margin-right:4px"></span>' + esc(r.name) + (r.alive ? '' : '（已亡）') + ' <span class="faint small">' + esc(r.ruler) + '</span></span>' +
        '<span class="muted small">城 ' + r.cities + ' · 民 ' + r.pop + ' · 技 ' + r.techs + ' · 策 ' + r.focuses + ' · 威 ' + r.prestige + '</span>' +
        '<span class="gold" style="font-weight:700;min-width:42px;text-align:right">' + r.score + '</span></div>';
    }).join('');
    var narr;
    if (vt && vt.narr) narr = vt.narr;
    else if (title === '四海宾服') narr = '列国尽入版图，天下只剩一个名字。史官记：从起兵那一天算起，一个个对手倒下，这份功业当世无人能比。';
    else if (myRank === 1) narr = '史官记：对内整肃法度，对外挡住强敌，国家富足、军队强盛。功业排在列国第一，称得上一代雄主。';
    else if (myRank === 2) narr = '史官记：励精图治，国势蒸蒸日上。虽然没能坐上列国的头把交椅，也称得上一代贤君。';
    else if (myRank === 3) narr = '史官记：守成有方，国家大体安定。只是变法没有做完，武功也不显赫，后人论起，功过参半。';
    else narr = '史官记：在位多年，国势却一天天低落。对内没能让百姓富起来，对外没能压住诸侯。好在宗庙还在，往后仍有机会。';
    var sub = '历 ' + Math.max(0, s.year - 1) + ' 年 · 列国 ' + s.civs.length + ' 国 · 吾国第 ' + myRank + ' 位';
    var chron = (LC.Chronicle && LC.Chronicle.endSummary) ? LC.Chronicle.endSummary(s, civ) : null;
    var chronHtml = '';
    if (chron && chron.lines && chron.lines.length) {
      chronHtml = '<div class="card tight" style="margin-top:8px"><div class="card-title" style="font-size:13px">终局编年史</div>' +
        chron.lines.map(function (l) { return '<div class="small" style="padding:2px 0">' + esc(l) + '</div>'; }).join('') +
        (chron.verdict ? '<div class="small gold" style="margin-top:4px">' + esc(chron.verdict) + '</div>' : '') + '</div>';
    }
    var body =
      '<div class="big-text">' + esc(title) + '</div>' +
      (vt ? '<div class="note" style="margin-bottom:8px">' + esc(vt.name + '：' + vt.desc) + '</div>' : '') +
      '<div class="result-text" style="text-align:center;font-size:13px;margin-bottom:10px">你执掌' + esc(civ.name) + '，' + (mine ? '终局分数 ' + mine.score : '') + '。' + narr + '</div>' +
      '<div class="card">' + rows + '</div>' +
      '<div class="small faint">' + esc(C.SCORE_FORMULA_TEXT) + '</div>' + chronHtml;
    U.showModal({
      title: title, sub: sub, body: body, closable: false, cls: 'wide',
      actions: '<button class="btn ghost" data-action="export">导出存档</button><button class="btn" data-action="continue-sandbox">继续沙盒</button><button class="btn gold" data-action="restart">重开新局</button>'
    });
  };
  // 0.7.26 B12②：他国先达成经济/文化胜利（同条件同保持年数）——游戏结束并给终局评定入口
  U.showRivalVictory = function (rv) {
    var s = LC.state; if (!s || !rv) return;
    var c = G.getCiv(s, rv.civId);
    var tn = rv.type === 'economic' ? '经济胜利（商路帝国）' : '文化胜利（文明灯塔）';
    var body = '<div class="result-text">' + esc(c ? c.name : '他国') + ' 已于第 ' + rv.year + ' 年达成 <b>' + tn + '</b>。列国胜负已分，我国的推演到此为止。</div>' +
      '<div class="small muted">它是在与玩家相同的规则与保持年数下取胜的（保持 ' + (rv.hold || 0) + '/' + (rv.need || 0) + ' 年）。今后若看到“胜利在望”的预警，可及早断其商路、禁运/倾销、压其文化或宣战。</div>';
    U.showModal({ title: '列国胜负已分', sub: '第 ' + rv.year + ' 年', body: body, closable: false,
      actions: '<button class="btn gold" data-action="rival-ack">查看终局评定</button>' });
  };
  U.showDefeat = function () {
    var s = LC.state; if (!s) return;
    var civ = s.civs[s.playerCiv];
    var body =
      '<div class="big-text">社稷倾覆</div>' +
      '<div class="result-text" style="text-align:center">' + esc(civ.name) + '的最后一座城陷落。宗庙没了，国家也没了。<br>你在位 ' + Math.max(0, s.year - 1) + ' 年。从这一年往后，列国里不再有' + esc(civ.name) + '这个名字。</div>' +
      '<div class="note" style="margin-top:10px">换一个国家或世界种子，再试一次。</div>';
    U.showModal({ title: '国亡', sub: '第 ' + s.year + ' 年', body: body, closable: false, actions: '<button class="btn gold" data-action="restart">重开新局</button>' });
  };

  // ---------- 战前评估 / 战报 ----------
  function pctTxt(v) { var n = Math.round(v * 100); return (n > 0 ? '+' : '') + n + '%'; }
  function multTxt(v) { var n = (v === undefined || v === null || isNaN(v)) ? 1 : Number(v); return '×' + (Math.round(n * 100) / 100).toFixed(2); }
  function pvRow(label, val, strong) {
    return '<div class="flex between small"' + (strong ? ' style="border-top:1px dashed #2e3f50;margin-top:3px;padding-top:3px"' : '') + '><span>' + label + '</span><b' + (strong ? ' class="gold"' : '') + '>' + val + '</b></div>';
  }
  function breakdownHTML(who, d, extra) {
    if (!d) return '';
    var s = '';
    s += '<div class="card tight" style="margin-bottom:0"><div class="card-title" style="font-size:13px;margin-bottom:3px">' + who + '</div>';
    s += pvRow('基础战力（未计克制）', d.baseRaw !== undefined ? d.baseRaw : d.base);
    s += pvRow('兵种克制', pctTxt(d.counterPct));
    s += pvRow('全局修正（国策/科技/官职/政策/宗教等）', pctTxt(d.modPct));
    s += pvRow('主将' + (d.leaderName ? ' ' + esc(d.leaderName) : '（无）'), pctTxt(d.leaderPct || 0));
    if (d.leaderMartialPart) s += pvRow('· 武略', pctTxt(d.leaderMartialPart));
    if (d.leaderProwessPart) s += pvRow('· 勇武', pctTxt(d.leaderProwessPart));
    if (d.leaderTraitPart) s += pvRow('· 特质', pctTxt(d.leaderTraitPart));
    s += pvRow('骑兵地形（占比 ' + Math.round((d.cavShare || 0) * 100) + '%）', multTxt(1 + (d.cavPct || 0)));
    if (d.riverPct) s += pvRow('渡河进攻', pctTxt(d.riverPct));
    s += pvRow('多军团夹击', pctTxt(d.flankPct || 0));
    s += pvRow('军团等级', pctTxt(d.levelPct || 0));
    if (d.terrainFit) {
      var tf = d.terrainFit;
      var tfSrc = '';
      if (tf.mainKey) {
        tfSrc = C.STAT_NAMES[tf.mainKey] + ' ' + tf.mainVal + (tf.mainMatch ? '✓' : '×') +
          (tf.secondKey ? ' · ' + C.STAT_NAMES[tf.secondKey] + ' ' + tf.secondVal + (tf.secondMatch ? (tf.tie ? '✓并列' : '✓次') : '×') : '') +
          ' · 编制适性 ' + Math.round((tf.share || 0) * 100) + '%' + (tf.trait ? ' · 特质 +2%' : '');
      } else tfSrc = '无主将 · 编制适性 ' + Math.round((tf.share || 0) * 100) + '%';
      s += pvRow('地形契合（' + esc(tfSrc) + '）', pctTxt(d.terrainFitPct || 0));
    }
    s += pvRow('补给' + (d.supplyLabel ? '（' + esc(d.supplyLabel) + '）' : ''), multTxt(d.supplyMult));
    if (d.org !== undefined) s += pvRow('组织度 ' + Math.round(d.org), multTxt(d.orgMult));
    if (d.morale !== undefined) s += pvRow('士气 ' + Math.round(d.morale), multTxt(d.moraleMult));
    s += pvRow('天气' + (d.weatherName ? '（' + esc(d.weatherName) + '）' : ''), multTxt(d.weatherMult));
    if (d.frontMult && d.frontMult !== 1) s += pvRow('战线', multTxt(d.frontMult));
    if (d.fortMult && d.fortMult !== 1) s += pvRow('堡垒', multTxt(d.fortMult));
    if (d.navyMult && d.navyMult !== 1) s += pvRow('水师', multTxt(d.navyMult));
    if (extra) s += extra;
    s += pvRow('合计战力', d.power, true);
    s += '</div>';
    return s;
  }
  U.showAttackPreview = function () {
    var s = LC.state, pa = U.pendingAttack; if (!s || !pa) return;
    var civ = s.civs[s.playerCiv], army = G.getArmy(s, pa.armyId);
    if (!army) { U.pendingAttack = null; return; }
    U.pendingFormation = U.pendingFormation || 'fengshi';
    var fm = (U.pendingFormation && C.FORMATION_BY_ID) ? C.FORMATION_BY_ID[U.pendingFormation] : null;
    var basePv = null;
    var order = ['assault', 'steady', 'flank'];
    for (var k = 0; k < order.length; k++) { var p = G.previewAttack(s, civ.id, pa.armyId, pa.targetIdx, order[k], fm ? fm.id : null); if (p.ok) { basePv = p; break; } }
    if (!basePv) {
      var bad = G.previewAttack(s, civ.id, pa.armyId, pa.targetIdx, 'steady', fm ? fm.id : null);
      U.toast(bad.msg || '无法进攻', 'bad'); U.pendingAttack = null; return;
    }
    var kindName = basePv.kind === 'city' ? '攻城' : (basePv.kind === 'field' ? '野战' : '击溃拓荒队');
    var title = '战前评估 · ' + kindName + '（' + esc(basePv.targetName) + '）';
    var mods = G.getMods(s, civ);
    var baseTactic = C.TACTIC_BY_ID[basePv.tactic];
    var attExtra = pvRow('战术（' + (baseTactic ? baseTactic.name : '') + '）', baseTactic ? '×' + baseTactic.atkMul.toFixed(2) : '—');
    if (fm) attExtra += pvRow('阵型·' + esc(fm.name) + '（主力阶段攻击）', '×' + fm.atk[1].toFixed(2));
    if (basePv.kind === 'city') attExtra += pvRow('攻城术', pctTxt(mods.siegePct || 0));
    var body = '';
    body += '<div class="small" style="margin-bottom:6px">地形：<b>' + esc(C.TERRAIN[basePv.terrain].name) + '</b>' +
      (basePv.kind === 'field' ? ' · 守方地形防御 <b class="gold">+' + (basePv.terrainDef || 0) + '%</b>' : '') +
      (basePv.terrainIgnored ? '（包抄已无视）' : '') +
      ' · 预计胜率会受 ±10% 战场随机影响。</div>';
    body += '<div class="grid2">';
    body += breakdownHTML('攻方 · ' + esc(G.armyName(s, army)), basePv.att, attExtra);
    if (basePv.kind === 'field') {
      var defExtra = pvRow('地形防御（' + esc(C.TERRAIN[basePv.terrain].name) + '）', '<span class="gold">+' + (basePv.terrainDef || 0) + '%</span>');
      if (fm) defExtra += pvRow('阵型（主力阶段防御项）', '×' + fm.def[1].toFixed(2));
      if (basePv.defStance) defExtra += pvRow('守方方略（' + esc(basePv.defStance) + (basePv.defFormation ? ' · ' + esc(basePv.defFormation) : '') + '）', '×' + (basePv.defStanceMult || 1).toFixed(2));
      body += breakdownHTML('守方 · ' + esc(basePv.defArmyName), basePv.def, defExtra);
    } else if (basePv.kind === 'city') {
      var ci = basePv.city;
      body += '<div class="card tight" style="margin-bottom:0"><div class="card-title" style="font-size:13px;margin-bottom:3px">守方 · ' + esc(ci.name) + '</div>' +
        pvRow('城防基础（人口/科技/建筑等）', ci.intrinsic) +
        pvRow('城内驻军（' + ci.defArmies + ' 支，含地形契合）', ci.armyDef) +
        pvRow('守方合计', ci.total, true) +
        (ci.stanceName ? pvRow('守军方略（' + esc(ci.stanceName) + (ci.formationName ? ' · ' + esc(ci.formationName) : '') + '）', '×' + (ci.stanceMult || 1).toFixed(2)) : '') +
        pvRow('城防耐久', ci.hp + ' / ' + ci.maxHp) +
        '</div>';
    } else {
      body += '<div class="card tight" style="margin-bottom:0"><div class="small muted">目标是拓荒队，无战斗力，击溃即可。</div></div>';
    }
    body += '</div>';
    // 胜率
    var wp = Math.round(basePv.winProb * 100);
    body += '<div style="margin-top:10px"><div class="flex between small"><span>预计胜率（战术：' + (baseTactic ? esc(baseTactic.name) : '—') + (fm ? ' · 阵型：' + esc(fm.name) : '') + '）</span><b class="' + (wp >= 60 ? 'green' : (wp >= 40 ? 'gold' : 'red')) + '">' + wp + '%</b></div>' + U.bar(basePv.winProb, wp >= 60 ? 'green' : (wp >= 40 ? '' : 'red')) +
      (basePv.kind === 'city' ? '<div class="small muted" style="margin-top:3px">若本次攻破：约削减城防 ' + basePv.dmgIfWin + ' 点（城防归零即破城）</div>' : '') + '</div>';
    // 0.5.0：战前布阵（阵型）
    body += '<div class="sub-title">战前布阵</div><div style="display:flex;gap:6px;flex-wrap:wrap">';
    C.FORMATIONS.forEach(function (f2) {
      body += '<button class="btn small' + (U.pendingFormation === f2.id ? ' gold' : '') + '" data-action="attack-form" data-form="' + f2.id + '">' + esc(f2.name) + '</button>';
    });
    body += '</div><div class="small muted" style="margin-top:3px">' + esc((C.FORMATION_BY_ID[U.pendingFormation] || {}).desc || '') + '（野战三阶段逐阶段生效；攻城取主力阶段系数；上方预估与胜率已按当前阵型计算）</div>';
    // 0.7.23 组合收益差额模拟（纯呈现）：换主将 / 换编制 / 换阵型，对同一目标重算同一套预估公式
    body += '<div class="sub-title">组合收益 · 换将 / 换编制 / 换阵型（差额估算）</div>' +
      '<div class="small muted" style="margin-bottom:4px">基准：当前战术「' + (baseTactic ? esc(baseTactic.name) : '—') + '」与阵型「' + (fm ? esc(fm.name) : '—') + '」；只重算预估，不改变实际部队、编制或战斗结算。</div>';
    var simHtml = '';
    function simRow(group, key, label, sub, pv) {
      if (!pv || !pv.ok) return '';
      var dp = Math.round(pv.att.power) - Math.round(basePv.att.power);
      var dw = Math.round(pv.winProb * 100) - Math.round(basePv.winProb * 100);
      return '<div class="sim-row" data-sim="' + group + '" data-key="' + esc(key) + '">' +
        '<span class="sim-name">' + label + '</span><span class="sim-sub">' + sub + '</span>' +
        '<span class="sim-delta ' + (dp > 0 ? 'pos' : (dp < 0 ? 'neg' : '')) + '">战力 ' + (dp > 0 ? '+' : '') + dp + '</span>' +
        '<span class="sim-delta ' + (dw > 0 ? 'pos' : (dw < 0 ? 'neg' : '')) + '">胜率 ' + (dw > 0 ? '+' : '') + dw + '%</span></div>';
    }
    function simGroup(title, rows) {
      if (!rows) return '';
      return '<div class="sim-group"><div class="sim-title">' + title + '</div>' + rows + '</div>';
    }
    // 换主将：国君 + 朝臣（16 岁以上），按胜率/战力取前 3；当前有主将时再给“卸任主将”一行
    var leadPool = [];
    var rulerL = G.getRuler(s, civ);
    if (rulerL && rulerL.alive) leadPool.push(rulerL);
    G.getCourtiers(s, civ).forEach(function (ch) { if (ch.alive && ch.age >= 16) leadPool.push(ch); });
    var leadRows = [];
    leadPool.forEach(function (ch) {
      if (army.leaderId === ch.id) return;
      var altL = G.previewAttack(s, civ.id, pa.armyId, pa.targetIdx, basePv.tactic, fm ? fm.id : null, { leaderId: ch.id });
      if (altL && altL.ok) {
        var csL = G.charStats(s, ch);
        leadRows.push({ id: ch.id, pv: altL, label: esc(ch.name), sub: '武略 ' + csL.martial + ' · 勇武 ' + csL.prowess + (ch.id === civ.rulerId ? ' · 国君亲征' : '') });
      }
    });
    leadRows.sort(function (a, b) { return (b.pv.winProb - a.pv.winProb) || (b.pv.att.power - a.pv.att.power); });
    var leadHtml = '';
    leadRows.slice(0, 3).forEach(function (r) { leadHtml += simRow('leader', r.id, r.label, r.sub, r.pv); });
    if (army.leaderId) {
      var noLeaderPv = G.previewAttack(s, civ.id, pa.armyId, pa.targetIdx, basePv.tactic, fm ? fm.id : null, { leaderId: null });
      leadHtml += simRow('leader', 'none', '卸任主将', '改由无主将统帅', noLeaderPv);
    }
    if (leadHtml) simHtml += simGroup('换主将（按候选人重算）', leadHtml);
    // 换编制：本国现有且可用的其他编制；全军各队按候选编制配比估算（不改实际部队）
    var curTplSet = {}; army.divisions.forEach(function (d) { curTplSet[d.tpl] = 1; });
    var tplRows = [];
    (civ.templates || []).forEach(function (tid) {
      if (curTplSet[tid]) return;
      var tplC = s.templates[tid];
      if (!tplC || !G.templateAvailable(s, civ, tplC)) return;
      var altT = G.previewAttack(s, civ.id, pa.armyId, pa.targetIdx, basePv.tactic, fm ? fm.id : null, { templateId: tid });
      if (altT && altT.ok) {
        var tdC = G.deriveTemplate(tplC.comp);
        tplRows.push({ id: tid, pv: altT, name: tplC.name, sub: '攻 ' + tdC.atk + ' · 防 ' + tdC.def + ' · 行 ' + tdC.move });
      }
    });
    tplRows.sort(function (a, b) { return (b.pv.winProb - a.pv.winProb) || (b.pv.att.power - a.pv.att.power); });
    if (tplRows.length) {
      var tplHtml = '';
      tplRows.slice(0, 4).forEach(function (r) { tplHtml += simRow('template', r.id, esc(r.name) + ' 编制', esc(r.sub), r.pv); });
      simHtml += simGroup('换编制（全军各队改用该编制配比估算）', tplHtml);
    }
    // 换阵型：其他现有阵型
    var formHtml = '';
    C.FORMATIONS.forEach(function (f3) {
      if (fm && fm.id === f3.id) return;
      var altF = G.previewAttack(s, civ.id, pa.armyId, pa.targetIdx, basePv.tactic, f3.id);
      if (altF && altF.ok) formHtml += simRow('formation', f3.id, esc(f3.name), '主力阶段 攻×' + f3.atk[1].toFixed(2) + ' / 防×' + f3.def[1].toFixed(2), altF);
    });
    if (formHtml) simHtml += simGroup('换阵型', formHtml);
    body += simHtml || '<div class="small faint">暂无可比的主将 / 编制 / 阵型备选。</div>';
    // 三种战术
    body += '<div class="sub-title">选择战术（野战每阶段可再下令、可撤退；攻城点选即出兵）</div>';
    C.TACTICS.forEach(function (t) {
      var pv = G.previewAttack(s, civ.id, pa.armyId, pa.targetIdx, t.id, fm ? fm.id : null);
      var tip = pv.ok ? ('预计胜率 ' + Math.round(pv.winProb * 100) + '%' + (pv.kind === 'city' ? ' · 预计破城伤害 ' + pv.dmgIfWin : '')) : (pv.msg || '不可用');
      body += '<button class="choice-btn" data-action="attack-confirm" data-tactic="' + t.id + '"' + (pv.ok ? '' : ' disabled style="opacity:.45;cursor:not-allowed"') + '>' + esc(t.name) +
        '<span class="chk">' + esc(t.desc) + ' · ' + esc(tip) + '</span></button>';
    });
    U.showModal({
      title: title, sub: '第 ' + s.year + ' 年', body: body, cls: 'wide', closable: true, closeAction: 'attack-cancel',
      actions: '<button class="btn ghost" data-action="attack-cancel">再想想</button>'
    });
  };
  U.onAttackConfirm = function (tactic) {
    var s = LC.state, pa = U.pendingAttack; if (!s || !pa) return;
    if (U.sfx) U.sfx('battle');
    var civ = s.civs[s.playerCiv];
    var pv = G.previewAttack(s, civ.id, pa.armyId, pa.targetIdx, tactic);
    if (pv && pv.ok && pv.kind === 'field') {
      // 0.5.0：野战走交互式三阶段（每阶段下令）
      var br = G.beginPlayerFieldBattle(s, civ.id, pa.armyId, pa.targetIdx, tactic, U.pendingFormation || null);
      if (!br.ok) { U.closeOverlay(); U.toast(br.msg || '出师不利', 'bad'); U.render(); return; }
      U.pendingAttack = null;
      U.battleSession = br.battle;
      if (!G.getArmy(s, U.selArmy)) U.selArmy = null;
      U.selTile = pa.targetIdx;
      U.refreshReach(); U.validateSelection(); U.render();
      if (br.done) { U.finishBattle(br.battle); return; }
      U.showBattleStage(br.battle, br.stage);
      return;
    }
    var res = G.moveArmy(s, civ.id, pa.armyId, pa.targetIdx, { tactic: tactic, formation: U.pendingFormation || null });
    U.pendingAttack = null;
    if (!res || res.ok === false) {
      U.closeOverlay(); U.toast((res && res.msg) || '出师不利', 'bad'); U.render(); return;
    }
    if (!G.getArmy(s, U.selArmy)) U.selArmy = null;
    U.selTile = pa.targetIdx;
    if (U.sfx && /陷城|破城|攻陷|占领/.test((res && res.msg) || '')) U.sfx('capture');
    U.refreshReach(); U.validateSelection(); LC.Main.autosave(); U.render();
    U.showBattleResult(res);
  };
  // 0.5.0 交互式野战：逐阶段下令 / 撤退
  U.showBattleStage = function (b, stage) {
    var s = LC.state; if (!s) return;
    var nextIdx = b.si;
    var names = ['前哨', '主力', '追击'];
    var body = '';
    if (stage) body += '<div class="result-text">【' + esc(stage.name) + '】' + (stage.winner === 'att' ? '攻方小胜' : '守方小胜') + ' · 攻 ' + stage.att + ' / 守 ' + stage.def + ' · 折损 攻 ' + stage.attLoss + ' 队 / 守 ' + stage.defLoss + ' 队</div>';
    body += '<div class="card tight"><div class="small">我方：' + esc(b.attName) + ' · 余 ' + b.attArmy.divisions.length + ' 队　|　敌方：' + esc(b.defName) + ' · 余 ' + b.defArmy.divisions.length + ' 队</div></div>';
    body += '<div class="sub-title">第 ' + (nextIdx + 1) + ' 阶段「' + names[nextIdx] + '」下令（点选即执行）</div>';
    C.TACTICS.forEach(function (t) {
      var needCavFail = !!(t.needCav && G.cavShareOf(s, b.attArmy) < t.needCav);
      var lockFail = !(G.tacticUnlocked && G.tacticUnlocked(s, b.attCivId, t.id));
      var okT = !needCavFail && !lockFail;
      body += '<button class="choice-btn" data-action="battle-order" data-tactic="' + t.id + '"' + (okT ? '' : ' disabled style="opacity:.45;cursor:not-allowed"') + '>' + esc(t.name) +
        '<span class="chk">' + esc(t.desc) + ' · 攻 ×' + t.atkMul + (okT ? '' : (lockFail ? ' · 需先研究「骑术」' : ' · 需骑兵占比≥' + Math.round(t.needCav * 100) + '%')) + '</span></button>';
    });
    body += '<button class="choice-btn" data-action="battle-order" data-tactic="retreat">撤退<span class="chk">主动脱离接触（不追击，攻方威望 −1）</span></button>';
    U.showModal({ title: '会战 · 第 ' + (nextIdx + 1) + ' 阶段', sub: '第 ' + s.year + ' 年 · 阵型：' + ((b.formation && b.formation.name) || '无'), body: body, cls: 'wide', closable: false });
  };
  U.onBattleOrder = function (tactic) {
    var s = LC.state, b = U.battleSession; if (!s || !b) return;
    if (tactic === 'retreat') { var res = G.fieldBattleRetreat(s, b); U.battleSession = null; U.finishBattleRes(res); return; }
    var r = G.playerFieldBattleNext(s, b, tactic);
    if (!r.ok) { U.toast(r.msg || '无法下令', 'bad'); return; }
    if (r.done) { U.finishBattle(b); return; }
    U.showBattleStage(b, r.stage);
  };
  U.finishBattle = function (b) {
    var res = G.fieldBattleConclude(LC.state, b); U.battleSession = null; U.finishBattleRes(res);
  };
  U.finishBattleRes = function (res) {
    var s = LC.state; if (!s || !res) return;
    if (!G.getArmy(s, U.selArmy)) U.selArmy = null;
    U.refreshReach(); U.validateSelection(); LC.Main.autosave(); U.render();
    U.showBattleResult(res);
  };
  U.showBattleResult = function (res) {
    var s = LC.state; if (!s || !res) return;
    var body = '<div class="result-text">' + esc(res.msg || '') + '</div>';
    if (res.report && res.report.length) {
      body += '<div class="sub-title">会战三阶段</div>';
      res.report.forEach(function (r) {
        body += '<div class="flex between small" style="padding:2px 0;border-bottom:1px dashed rgba(255,255,255,.06)"><span><b>' + esc(r.name) + '</b> · ' + (r.winner === 'att' ? '攻方小胜' : '守方小胜') + '</span>' +
          '<span class="muted">攻 ' + r.att + ' / 守 ' + r.def + ' · 折损 攻' + r.attLoss + ' 守' + r.defLoss + ' 队</span></div>';
      });
    }
    if (res.breakdown) {
      body += '<div class="small muted" style="margin-top:8px">初势拆解：' + (res.breakdown.att ? '攻方基础 ' + res.breakdown.att.base + '（国策 ' + pctTxt(res.breakdown.att.modPct) + '，主将 ' + pctTxt(res.breakdown.att.leaderPct) + '，克制 ' + pctTxt(res.breakdown.att.counterPct) + '，骑兵地形 ' + pctTxt(res.breakdown.att.cavPct) + '，渡河 ' + pctTxt(res.breakdown.att.riverPct) + '）' : '') +
        (res.breakdown.def ? '；守方基础 ' + res.breakdown.def.base + '（国策 ' + pctTxt(res.breakdown.def.modPct) + '，主将 ' + pctTxt(res.breakdown.def.leaderPct) + '，克制 ' + pctTxt(res.breakdown.def.counterPct) + '，地形 +' + (res.breakdown.terrainDef || 0) + '%）' : '') + '</div>';
    }
    // 0.7.26 A6 战报账本：把胜负归因到初势拆解里绝对值最大的 1–2 项
    if (res.breakdown && res.winner && res.winner !== 'none') {
      var wside = res.winner === 'att' ? res.breakdown.att : res.breakdown.def;
      if (wside) {
        var facs = [['主将', wside.leaderPct || 0], ['兵种克制', wside.counterPct || 0], ['骑兵地形', wside.cavPct || 0], ['地形契合', wside.terrainFitPct || 0], ['全局修正', wside.modPct || 0], ['渡河', wside.riverPct || 0]];
        facs.sort(function (x, y) { return Math.abs(y[1]) - Math.abs(x[1]); });
        var topF = facs.slice(0, 2).filter(function (f) { return Math.abs(f[1]) > 0.001; });
        if (topF.length) body += '<div class="small" style="margin-top:6px"><b>胜负手（' + (res.winner === 'att' ? '攻方' : '守方') + '胜）：</b>' + topF.map(function (f) { return f[0] + ' ' + pctTxt(f[1]); }).join('、') + '——取自初势拆解里影响最大的 1–2 项。</div>';
      }
    }
    if (res.detail) {
      body += '<div class="small muted" style="margin-top:8px">攻城明细：攻方 ' + res.detail.attack + ' 对守方 ' + res.detail.defense + '（城防 ' + res.detail.intrinsic + ' + 驻军 ' + res.detail.armyDef + '）· 战术 ' + esc(res.detail.tactic) + ' · 地形 ' + esc(res.detail.terrain) + '</div>';
    }
    U.showModal({ title: '战报', sub: '第 ' + s.year + ' 年', body: body, actions: '<button class="btn gold" data-action="modal-close">继续</button>', closable: false });
  };
})();
