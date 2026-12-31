/* 王冠与山河 · 规则核心：经济、城市、军团、战斗、朝堂、外交、国策、科技、事件
 * 纯逻辑，不依赖 DOM；同一 seed 的推演完全确定（随机只走 state.rng）。 */
(function (root) {
  'use strict';
  var LC = root.LC = root.LC || {};
  var C = LC.C, R = LC.Rng, M = LC.Map;

var MOD_KEYS = Object.keys(C.MOD_LABELS);
// 0.7.31b 平衡：列国（AI）的经济/文化胜利迟至终章（第 121 年）才结算并累计保持年数，
// 避免 AI 在第 80–100 年靠文化/商路提前结束，把统治/一统的战争窗口整个掐掉。玩家自身胜利不受影响。
var AI_VICTORY_MIN_YEAR = 121;
  // 0.4.4：战力/构成计算把舰船也算进去（此前只统计陆军四兵种，水师海战恒为 0）
  var ALL_UNIT_ORDER = C.UNIT_ORDER.concat(['warship', 'transport']);
  // 0.5.0：野战三阶段定义（交互式野战与自动野战共用）
  var FIELD_STAGES = [
    { name: '前哨', intensity: 0.40, lossMul: 0.55 },
    { name: '主力', intensity: 1.00, lossMul: 1.00 },
    { name: '追击', intensity: 0.95, lossMul: 1.15 }
  ];
  var POSITIVE_TRAITS = ['brave', 'calm', 'benevolent', 'scholar', 'strategist', 'orator', 'pious', 'quick', 'diligent', 'just', 'wrathful'];
  var CIV_COUNT = 5;
  var START_TEMPLATES = [
    { key: 'mix', name: '步弓队', comp: { infantry: 2, archer: 1 } },
    { key: 'inf', name: '步卒队', comp: { infantry: 3 } },
    { key: 'cav', name: '骑战队', comp: { cavalry: 2, infantry: 1 } },
    { key: 'heavy', name: '重甲队', comp: { heavy: 2, archer: 1 } }
  ];
  var BANDIT_TEMPLATES = [
    { key: 'bandit1', name: '流寇', comp: { infantry: 2 } },
    { key: 'bandit2', name: '悍匪', comp: { infantry: 2, archer: 1 } },
    { key: 'bandit3', name: '马匪', comp: { cavalry: 2, infantry: 1 } }
  ];

  // ---------- 基础工具 ----------
  function modsZero() { var m = {}; MOD_KEYS.forEach(function (k) { m[k] = 0; }); return m; }
  function addMods(dst, src, mul) {
    if (!src) return dst;
    MOD_KEYS.forEach(function (k) { if (src[k]) dst[k] += src[k] * (mul === undefined ? 1 : mul); });
    return dst;
  }
  function round1(v) { return Math.round(v * 10) / 10; }
  function fmt(v) { var r = Math.round(v * 10) / 10; return (r % 1 === 0) ? String(r) : r.toFixed(1); }

  function nid(st, prefix) { return prefix + (st.idSeq++); }
  function addLog(st, kind, text, civId) {
    st.log.push({ t: st.turn, k: kind, x: text, c: civId === undefined ? null : civId });
    if (st.log.length > 800) st.log.splice(0, 300);
  }
  function notify(st, civId, text) {
    if (st._turnNotices && civId === st.playerCiv) st._turnNotices.push(text);
  }
  function getCiv(st, id) { return (id === -1 || id === null || id === undefined) ? null : st.civs[id]; }
  function civName(st, id) { if (id === -1) return '流寇'; var c = getCiv(st, id); return c ? c.name : '未知'; }
  function getCity(st, id) { for (var i = 0; i < st.cities.length; i++) if (st.cities[i].id === id) return st.cities[i]; return null; }
  // 只有城市中心格才算“城”；tile.owner/cityId 同时用于表示领地归属
  function cityCenterAt(st, tileIdx) {
    var t = st.tiles[tileIdx];
    if (!t || !t.cityId) return null;
    var c = getCity(st, t.cityId);
    return (c && c.tile === tileIdx) ? c : null;
  }
  function getArmy(st, id) { for (var i = 0; i < st.armies.length; i++) if (st.armies[i].id === id) return st.armies[i]; return null; }
  function getTemplate(st, id) { return st.templates[id] || null; }
  function getChar(st, id) { return id ? (st.chars[id] || null) : null; }

  function uniqueFullName(st, surname) {
    var pool = C.NAMES;
    for (var tries = 0; tries < 80; tries++) {
      var sur = surname || pool.surnames[R.randInt(st, pool.surnames.length)];
      // 1.1.1：西式姓只配西式名；中式姓只配中式名（不再混搭）
      var westSur = (pool.westSurnames || []).indexOf(sur) >= 0;
      var gpool;
      if (westSur) gpool = (pool.westGiven && pool.westGiven.length) ? pool.westGiven : pool.given;
      else gpool = pool.given.filter(function (x) { return (pool.westGiven || []).indexOf(x) < 0; });
      if (!gpool.length) gpool = pool.given;
      var g1 = gpool[R.randInt(st, gpool.length)];
      var g2 = R.chance(st, 0.55) ? gpool[R.randInt(st, gpool.length)] : '';
      var given = g1 + g2;
      var full = sur + given;
      if (!st.usedNames[full]) { st.usedNames[full] = 1; return { name: full, surname: sur, given: given }; }
    }
    var alt = (surname || '无') + '氏' + (st.idSeq++);
    st.usedNames[alt] = 1;
    return { name: alt, surname: surname || '无', given: '氏' + st.idSeq };
  }
  function genCityName(st) {
    var tries = 0;
    while (tries++ < 200) {
      var parts = [R.pick(st, C.NAMES.cityPre), R.pick(st, C.NAMES.citySuf)];
      if (R.chance(st, 0.3)) parts.push(R.pick(st, C.NAMES.citySuf));
      var nm = parts.join('');
      if (nm.length >= 2 && nm.length <= 4 && !st.usedCityNames[nm]) { st.usedCityNames[nm] = 1; return nm; }
    }
    var fb = '邑' + (st.usedCityNames.__n = (st.usedCityNames.__n || 0) + 1);
    st.usedCityNames[fb] = 1; return fb;
  }

  // ---------- 角色 ----------
  function pickTrait(st, ch, positiveOnly) {
    var pool = positiveOnly ? POSITIVE_TRAITS : C.TRAIT_IDS;
    for (var k = 0; k < 20; k++) {
      var t = R.pick(st, pool);
      if (ch.traits.indexOf(t) < 0) return t;
    }
    return null;
  }
  function makeChar(st, opts) {
    opts = opts || {};
    var gender = opts.gender || (R.chance(st, 0.5) ? 'm' : 'f');
    var nm = uniqueFullName(st, opts.surname);
    var ch = {
      id: nid(st, 'ch'), civId: opts.civId, name: nm.name, surname: nm.surname, given: nm.given, gender: gender,
      age: opts.age === undefined ? 25 : opts.age,
      lifespan: opts.lifespan || (58 + R.randInt(st, 24)),
      stats: {}, traits: [], alive: true, opinion: opts.opinion === undefined ? R.randInt(st, 21) + 3 : opts.opinion,
      parentId: opts.parentId || null, office: null, armyId: null, governs: null, task: null, prisonerOf: null, consort: false, retired: false,
      xp: 0, level: 1, trainedTurn: -1
    };
    C.STAT_KEYS.forEach(function (k) { ch.stats[k] = opts.child ? 2 + R.randInt(st, 3) : 3 + R.randInt(st, 5); });
    if (opts.bias) ch.stats[opts.bias] += 2 + R.randInt(st, 3);
    var q = opts.quality || 0;
    if (q > 0) C.STAT_KEYS.forEach(function (k) { ch.stats[k] += R.randInt(st, q + 1); });
    var nTraits = opts.child ? (R.chance(st, 0.5) ? 1 : 0) : (opts.traits === undefined ? 1 + (R.chance(st, 0.35) ? 1 : 0) : opts.traits);
    for (var i = 0; i < nTraits; i++) {
      var tr = pickTrait(st, ch, opts.positive || false);
      if (tr) ch.traits.push(tr);
    }
    if (opts.ruler) { ch.opinion = 100; }
    st.chars[ch.id] = ch;
    return ch;
  }
  function charStats(st, ch) {
    var out = {};
    C.STAT_KEYS.forEach(function (k) { out[k] = ch.stats[k] || 1; });
    ch.traits.forEach(function (tid) {
      var t = C.TRAITS[tid];
      if (t && t.stats) C.STAT_KEYS.forEach(function (k) { if (t.stats[k]) out[k] += t.stats[k]; });
    });
    C.STAT_KEYS.forEach(function (k) { out[k] = Math.max(1, out[k]); });
    return out;
  }
  // 0.7.24 朝堂跨岗代价：交接当年（handoverTurn === st.turn）在新岗位按 60% 效能计
  var HANDOVER_EFF = 0.6;
  function charWorkStats(st, ch) {
    var out = charStats(st, ch);
    if (ch && st && typeof ch.handoverTurn === 'number' && ch.handoverTurn === st.turn) {
      C.STAT_KEYS.forEach(function (k) { out[k] = Math.max(1, out[k] * HANDOVER_EFF); });
    }
    return out;
  }
  // ---------- 0.4 人才培养：自捏君主 / 成长 / 求贤 ----------
  // 0.8：自捏君主词条池 正 24 / 负 12（负面 = 正面一半）；分稀有度（白/蓝/紫/橙），抽卡制：正抽 6 选 2、负抽 4 选 1，重抽 2 次
  var CUSTOM_POS_TRAITS = ['brave', 'calm', 'benevolent', 'scholar', 'strategist', 'orator', 'pious', 'quick', 'diligent', 'just',
    'zhongnong', 'fumin', 'lishi', 'qiaojiang', 'mingcha', 'shenxing', 'jianglue', 'tongshang', 'renhe', 'minxue', 'junshen', 'tiangong', 'wangzuo', 'tianming'];
  var CUSTOM_NEG_TRAITS = ['craven', 'sickly', 'greedy', 'wrathful', 'cruel', 'suspicious',
    'lanzheng', 'huihuo', 'jiaobing', 'qiongbing', 'jiaoshe', 'wudao'];
  var CUSTOM_TRAIT_RARITY = {
    brave: 'white', calm: 'white', diligent: 'white', just: 'white', scholar: 'white', quick: 'white',
    zhongnong: 'white', fumin: 'white', lishi: 'white', qiaojiang: 'white', mingcha: 'white', shenxing: 'white',
    pious: 'blue', orator: 'blue', benevolent: 'blue', jianglue: 'blue', tongshang: 'blue', renhe: 'blue', minxue: 'blue',
    strategist: 'purple', junshen: 'purple', tiangong: 'purple', wangzuo: 'purple',
    tianming: 'gold',
    craven: 'white', sickly: 'white', greedy: 'white', suspicious: 'white', lanzheng: 'white', huihuo: 'white', jiaobing: 'white',
    wrathful: 'blue', qiongbing: 'blue', jiaoshe: 'blue',
    cruel: 'purple', wudao: 'purple'
  };
  var CUSTOM_RARITY_WEIGHT = { white: 60, blue: 25, purple: 12, gold: 3 };
  var CUSTOM_RARITY_NAMES = { white: '白', blue: '蓝', purple: '紫', gold: '橙' };
  var CUSTOM_DRAW_POS = 6, CUSTOM_DRAW_NEG = 4, CUSTOM_REROLLS = 2;
  var CUSTOM_POINTS_TOTAL = 36;
  function _customWeightedPick(st, pool) {
    var total = 0, ws = pool.map(function (id) { var w = CUSTOM_RARITY_WEIGHT[CUSTOM_TRAIT_RARITY[id] || 'white'] || 1; total += w; return w; });
    var r = R.rand(st) * total, acc = 0;
    for (var i = 0; i < pool.length; i++) { acc += ws[i]; if (r < acc) return i; }
    return pool.length - 1;
  }
  function rollCustomRulerTraits(st) {
    if (!st) return null;
    var first = !st.customRulerRoll;
    var left = first ? CUSTOM_REROLLS : st.customRulerRoll.rerollsLeft;
    var pos = [], neg = [], pool, idx, i;
    pool = CUSTOM_POS_TRAITS.slice();
    for (i = 0; i < CUSTOM_DRAW_POS; i++) {
      if (i >= 4) {
        var hi = pool.filter(function (id) { var q = CUSTOM_TRAIT_RARITY[id]; return q === 'blue' || q === 'purple' || q === 'gold'; });
        if (hi.length) pool = hi;   // 保底：第 5~6 张只从蓝/紫/橙里抽
      }
      idx = _customWeightedPick(st, pool); pos.push(pool[idx]); pool.splice(idx, 1);
    }
    pool = CUSTOM_NEG_TRAITS.slice();
    for (i = 0; i < CUSTOM_DRAW_NEG; i++) { idx = _customWeightedPick(st, pool); neg.push(pool[idx]); pool.splice(idx, 1); }
    st.customRulerRoll = { pos: pos, neg: neg, rerollsLeft: left };
    return st.customRulerRoll;
  }
  function rerollCustomRulerTraits(st) {
    if (!st || !st.customRulerRoll) return { ok: false, msg: '尚未抽签' };
    if (!(st.customRulerRoll.rerollsLeft > 0)) return { ok: false, msg: '重抽次数已用完' };
    var left = st.customRulerRoll.rerollsLeft - 1;
    rollCustomRulerTraits(st);
    st.customRulerRoll.rerollsLeft = left;
    return { ok: true, roll: st.customRulerRoll, msg: '已重抽（剩 ' + left + ' 次）' };
  }
  function customRulerInfo(st) {
    var rarity = {};
    CUSTOM_POS_TRAITS.concat(CUSTOM_NEG_TRAITS).forEach(function (id) { rarity[id] = CUSTOM_TRAIT_RARITY[id] || 'white'; });
    var out = { statKeys: C.STAT_KEYS, statNames: C.STAT_NAMES, posTraits: CUSTOM_POS_TRAITS.slice(), negTraits: CUSTOM_NEG_TRAITS.slice(),
      rarity: rarity, rarityNames: CUSTOM_RARITY_NAMES, rarityWeight: CUSTOM_RARITY_WEIGHT,
      drawPos: CUSTOM_DRAW_POS, drawNeg: CUSTOM_DRAW_NEG, rerolls: CUSTOM_REROLLS, total: CUSTOM_POINTS_TOTAL, min: 3, max: 15 };
    if (st && st.customRulerRoll) out.roll = { pos: st.customRulerRoll.pos.slice(), neg: st.customRulerRoll.neg.slice(), rerollsLeft: st.customRulerRoll.rerollsLeft };
    return out;
  }
  function applyCustomRuler(st, civId, cfg) {
    cfg = cfg || {};
    var civ = getCiv(st, civId); if (!civ) return { ok: false, msg: '无此国' };
    var ruler = getRuler(st, civ); if (!ruler) return { ok: false, msg: '国君不存在' };
    var raw = cfg.stats || {}, sum = 0, vals = {};
    for (var i = 0; i < C.STAT_KEYS.length; i++) {
      var k = C.STAT_KEYS[i], v = Math.floor(Number(raw[k]));
      if (!isFinite(v) || v < 3 || v > 15) return { ok: false, msg: '五维每项须在 3～15 之间' };
      vals[k] = v; sum += v;
    }
    if (sum !== CUSTOM_POINTS_TOTAL) return { ok: false, msg: '点数须正好分配完（共 ' + CUSTOM_POINTS_TOTAL + ' 点，当前 ' + sum + '）' };
    var roll = (st.customRulerRoll && st.customRulerRoll.pos && st.customRulerRoll.pos.length) ? st.customRulerRoll : null;
    var posPool = roll ? roll.pos : CUSTOM_POS_TRAITS, negPool = roll ? roll.neg : CUSTOM_NEG_TRAITS;
    var pos = (cfg.posTraits || []).filter(function (t) { return posPool.indexOf(t) >= 0; });
    var neg = (cfg.negTraits || []).filter(function (t) { return negPool.indexOf(t) >= 0; });
    if ((cfg.posTraits || []).length !== 2 || pos.length !== 2) return { ok: false, msg: roll ? '须从本次抽到的 6 个正面候选里选 2 个' : '须选 2 个正面词条' };
    if ((cfg.negTraits || []).length !== 1 || neg.length !== 1) return { ok: false, msg: roll ? '须从本次抽到的 4 个负面候选里选 1 个' : '须选 1 个负面词条' };
    if (pos[0] === pos[1]) return { ok: false, msg: '正面词条不可重复' };
    var given = String(cfg.given || '').trim().slice(0, 6);
    if (given) { ruler.given = given; ruler.name = ruler.surname + given; }
    if (cfg.gender === 'm' || cfg.gender === 'f') ruler.gender = cfg.gender;
    C.STAT_KEYS.forEach(function (kk) { ruler.stats[kk] = vals[kk]; });
    ruler.traits = [pos[0], pos[1], neg[0]];
    ruler.age = 18; ruler.xp = 0; ruler.level = 1; ruler.trainedTurn = -1;
    // 0.4.4：自捏君主固定 18 岁，但君后/子女的年龄是开局按「原君主」年龄生成的；
    // 这里一并重排（君后 16~22 岁、子女 1~2 岁），避免出现 18 岁君主配 40 岁君后/十几岁储君。
    if (civ.spouseId) { var sp0 = getChar(st, civ.spouseId); if (sp0) sp0.age = 16 + R.randInt(st, 7); }
    for (var kidId0 in st.chars) {
      var kid0 = st.chars[kidId0];
      if (kid0 && kid0.alive && kid0.civId === civ.id && kid0.parentId === ruler.id) kid0.age = 1 + R.randInt(st, 2);
    }
    if (civ.rulerHistory && civ.rulerHistory[0]) civ.rulerHistory[0].name = ruler.name;
    return { ok: true, msg: '已为' + ruler.name + '定制五维与词条（点数 ' + sum + '/' + CUSTOM_POINTS_TOTAL + '）' };
  }
  function gainCharXp(st, ch, amount) {
    var res = { levels: 0, gains: [] };
    if (!ch || !ch.alive || (ch.age || 0) > 48) return res;
    ch.level = ch.level || 1; ch.xp = ch.xp || 0;
    if (ch.level >= 10) { ch.xp = Math.min(100, ch.xp + amount); return res; }
    ch.xp += amount;
    while (ch.xp >= 100 && ch.level < 10) {
      ch.xp -= 100; ch.level += 1;
      var bestKey = null, bestVal = -1;
      C.STAT_KEYS.forEach(function (k) { if ((ch.stats[k] || 1) < 20 && ch.stats[k] > bestVal) { bestVal = ch.stats[k]; bestKey = k; } });
      if (bestKey) { ch.stats[bestKey] += 1; res.gains.push(C.STAT_NAMES[bestKey]); }
      res.levels++;
    }
    return res;
  }
  function trainChar(st, civ, charId) {
    var ch = getChar(st, charId);
    if (!ch || !ch.alive || ch.civId !== civ.id || ch.prisonerOf) return { ok: false, msg: '此人不可培养' };
    if (ch.age < 16) return { ok: false, msg: '未成年不可培养' };
    if (ch.age > 48) return { ok: false, msg: '年过四十八，学养已定，难以再进' };
    if (ch.trainedTurn === st.turn) return { ok: false, msg: '此人本年已培养过' };
    if (civ.gold < 20) return { ok: false, msg: '国库不足（需 20 金）' };
    civ.gold -= 20; ch.trainedTurn = st.turn;
    var gain = ch.id === civ.rulerId ? 45 : 40;
    var gr = gainCharXp(st, ch, gain);
    var msg = '培养' + ch.name + '：经验 +' + gain + (gr.levels ? '，升至 Lv.' + ch.level + '（' + gr.gains.join('、') + ' +1）' : '，当前 Lv.' + (ch.level || 1) + ' · ' + (ch.xp || 0) + '/100');
    return { ok: true, msg: msg, levels: gr.levels, gains: gr.gains };
  }
  function gainArmyXp(st, army, amount) {
    if (!army || !army.divisions || !army.divisions.length) return 0;
    if ((army.level || 1) >= 5) { army.xp = Math.min(100, (army.xp || 0) + amount); return 0; }
    army.xp = (army.xp || 0) + (amount || 0); var ups = 0;
    while (army.xp >= 100 && (army.level || 1) < 5) { army.xp -= 100; army.level = (army.level || 1) + 1; ups++; }
    if ((army.level || 1) >= 5) army.xp = Math.min(100, army.xp);
    if (ups) {
      var msg = '【整军】' + (army.owner === -1 ? '流寇' : civName(st, army.owner)) + '的' + armyName(st, army) + '百战成军，升至 Lv.' + army.level + '（攻防 +' + ((army.level - 1) * 5) + '%）。';
      addLog(st, 'war', msg, army.owner === -1 ? null : army.owner);
      if (army.owner >= 0) notify(st, army.owner, msg);
    }
    return ups;
  }
  function talentChance(st, civ) {
    var ch = 0.35 + Math.min(0.25, (civ.techs || []).length * 0.025) + ((civ.focusDone || []).indexOf('c2') >= 0 ? 0.12 : 0) + ((civ.focusDone || []).indexOf('c3b') >= 0 ? 0.08 : 0) + Math.min(0.10, (civ.culture || 0) * 0.001);
    return R.clamp(ch, 0.15, 0.9);
  }
  function seekTalent(st, civId) {
    var civ = getCiv(st, civId); if (!civ || !civ.alive) return { ok: false, msg: '无此国' };
    var wait = 3 - (st.turn - (civ.lastSeekTurn === undefined ? -99 : civ.lastSeekTurn));
    if (wait > 0) return { ok: false, msg: '求贤令冷却中，还需 ' + wait + ' 年' };
    if (civ.gold < 30) return { ok: false, msg: '国库不足（需 30 金）' };
    civ.gold -= 30; civ.lastSeekTurn = st.turn;
    var chance = talentChance(st, civ);
    if (!R.chance(st, chance)) {
      addLog(st, 'char', civ.name + '下诏求贤，然应者寥寥，未得良才。', civ.id);
      return { ok: true, success: false, chance: chance, msg: '求贤令已下，然应者寥寥（成功率 ' + Math.round(chance * 100) + '%）；' + (st.turn + 3) + ' 年后可再下诏。' };
    }
    var bias = R.pick(st, C.STAT_KEYS);
    var young = makeChar(st, { civId: civId, age: 16 + R.randInt(st, 11), bias: bias, positive: true, quality: 3, traits: 2, opinion: 25 + R.randInt(st, 20) });
    young.fromSeek = true;
    var genius = R.chance(st, 0.12);
    if (genius) { young.stats[bias] = Math.min(20, young.stats[bias] + 3); young.xp = 30; }
    addLog(st, 'char', civ.name + '下诏求贤，得' + young.name + '（' + young.age + '岁），' + (genius ? '才具卓异，' : '') + '入朝听用。', civ.id);
    return { ok: true, success: true, chance: chance, name: young.name, genius: genius, charId: young.id, msg: '察举得才：' + young.name + '（' + young.age + '岁，擅长' + C.STAT_NAMES[bias] + ' ' + young.stats[bias] + (genius ? '，才具卓异' : '') + '），已入朝。' };
  }
  function getRuler(st, civ) { return civ ? getChar(st, civ.rulerId) : null; }
  function getHeir(st, civ) {
    var r = getRuler(st, civ);
    if (!r) return null;
    var kids = [];
    for (var id in st.chars) {
      var ch = st.chars[id];
      if (ch.alive && ch.civId === civ.id && ch.parentId === r.id && !ch.prisonerOf && !ch.retired) kids.push(ch);
    }
    kids.sort(function (a, b) { return b.age - a.age; });
    return kids[0] || null;
  }
  function getChildren(st, civ) {
    var r = getRuler(st, civ), out = [];
    if (!r) return out;
    for (var id in st.chars) {
      var ch = st.chars[id];
      if (ch.alive && ch.civId === civ.id && ch.parentId === r.id && !ch.retired) out.push(ch);
    }
    out.sort(function (a, b) { return b.age - a.age; });
    return out;
  }
  function getCourtiers(st, civ) {
    var out = [];
    for (var id in st.chars) {
      var ch = st.chars[id];
      if (ch.alive && ch.civId === civ.id && ch.id !== civ.rulerId && !ch.consort && !ch.retired && !ch.prisonerOf) out.push(ch);
    }
    out.sort(function (a, b) { return (a.id < b.id) ? -1 : 1; });
    return out;
  }
  function blankMods() { return modsZero(); }
  // ---------- 0.5.3 文化 / 政策卡 / 开局词条 ----------
  function ensureCultureState(civ) {
    if (!civ) return civ;
    civ.policyOwned = civ.policyOwned || [];
    civ.policies = civ.policies || [];
    civ.openingTraits = civ.openingTraits || [];
    civ.openingTraitRoll = civ.openingTraitRoll || [];
    civ.cultureEarned = civ.cultureEarned || 0;
    civ.cultureVictoryHold = civ.cultureVictoryHold || 0;
    return civ;
  }
  function rollOpeningTraits(st, civ) {
    if (!civ || !C.OPENING_TRAITS || !C.OPENING_TRAITS.length) return null;
    var quotas = { white: 4, blue: 3, purple: 2, gold: 1 };
    var roll = null;
    for (var attempt = 0; attempt < 30; attempt++) {
      roll = [];
      ['white', 'blue', 'purple', 'gold'].forEach(function (q) {
        var pool = R.shuffle(st, C.OPENING_TRAITS.filter(function (t) { return t.quality === q; }));
        for (var i = 0; i < quotas[q] && i < pool.length; i++) roll.push(pool[i]);
      });
      var posN = roll.filter(function (t) { return t.polarity === 'pos'; }).length;
      var negN = roll.filter(function (t) { return t.polarity === 'neg'; }).length;
      if (posN >= 2 && negN >= 1) break;
    }
    ensureCultureState(civ);
    civ.openingTraitRoll = roll.map(function (t) { return t.id; });
    var pos = roll.filter(function (t) { return t.polarity === 'pos'; });
    var neg = roll.filter(function (t) { return t.polarity === 'neg'; });
    var posPick = R.shuffle(st, pos).slice(0, 2), negPick = R.shuffle(st, neg).slice(0, 1);
    civ.openingTraits = posPick.concat(negPick).map(function (t) { return t.id; });
    return civ.openingTraits;
  }
  function policySlots(civ) {
    var n = 8;
    (civ.focusDone || []).forEach(function (id) {
      var f = C.FOCUS_BY_ID[id];
      if (f && f.policySlots) n += f.policySlots;
    });
    return Math.min(10, n);
  }
  function buyPolicy(st, civId, cardId) {
    var civ = getCiv(st, civId), card = C.POLICY_BY_ID[cardId];
    if (!civ || !civ.alive) return { ok: false, msg: '对象不存在' };
    if (!card) return { ok: false, msg: '无此政策卡' };
    ensureCultureState(civ);
    if (civ.policyOwned.indexOf(cardId) >= 0) return { ok: false, msg: '该政策卡已研习' };
    if ((civ.culture || 0) < card.cost) return { ok: false, msg: '文化不足（需 ' + card.cost + '）' };
    civ.culture -= card.cost;
    civ.policyOwned.push(cardId);
    var activated = civ.policies.length < policySlots(civ);
    if (activated) civ.policies.push(cardId);
    addLog(st, 'focus', civ.name + '研习政策卡「' + card.name + '」' + (activated ? '并启用' : '（卡槽已满，待启用）') + '。', civ.id);
    notify(st, civ.id, '政策卡「' + card.name + '」已研习' + (activated ? '并启用' : '，卡槽已满，可在国策页启用') + '。');
    return { ok: true, msg: '研习「' + card.name + '」' + (activated ? '并启用' : '，卡槽已满') + '（文化 -' + card.cost + '）' };
  }
  function togglePolicy(st, civId, cardId) {
    var civ = getCiv(st, civId), card = C.POLICY_BY_ID[cardId];
    if (!civ || !civ.alive) return { ok: false, msg: '对象不存在' };
    if (!card) return { ok: false, msg: '无此政策卡' };
    ensureCultureState(civ);
    if (civ.policyOwned.indexOf(cardId) < 0) return { ok: false, msg: '尚未研习该政策卡' };
    var idx = civ.policies.indexOf(cardId);
    if (idx >= 0) {
      civ.policies.splice(idx, 1);
      return { ok: true, msg: '已停用「' + card.name + '」（卡槽 ' + civ.policies.length + '/' + policySlots(civ) + '）' };
    }
    if (civ.policies.length >= policySlots(civ)) return { ok: false, msg: '政策卡槽已满（' + policySlots(civ) + '）' };
    civ.policies.push(cardId);
    return { ok: true, msg: '已启用「' + card.name + '」（卡槽 ' + civ.policies.length + '/' + policySlots(civ) + '）' };
  }
  function rushFocus(st, civId) {
    var civ = getCiv(st, civId);
    if (!civ || !civ.alive) return { ok: false, msg: '对象不存在' };
    if (!civ.focus) return { ok: false, msg: '尚未选择国策' };
    var f = C.FOCUS_BY_ID[civ.focus];
    if (!f) return { ok: false, msg: '国策不存在' };
    var cost = C.FOCUS_RUSH_COST || 25;
    if ((civ.culture || 0) < cost) return { ok: false, msg: '文化不足（需 ' + cost + '）' };
    civ.culture -= cost;
    var p = (civ.focusProgress[f.id] || 0) + 1;
    civ.focusProgress[f.id] = p;
    if (p >= f.cost) completeFocus(st, civ, f);
    return { ok: true, msg: '以文化推进「' + f.name + '」（文化 -' + cost + '）' };
  }
  function civWonderCount(st, civ) {
    var n = 0;
    (civ.cities || []).forEach(function (cid) {
      var c = getCity(st, cid);
      if (c && c.owner === civ.id) n += (c.wonders || []).length;
    });
    return n;
  }
  function cultureInfluence(st, civ) {
    if (!civ || !civ.alive) return 0;
    ensureCultureState(civ);
    return Math.max(0, (civ.culture || 0) + (civ.cultureEarned || 0) * 0.35 +
      (civ.prestige || 0) * 1.5 + civWonderCount(st, civ) * 25 + (civ.policies || []).length * 5);
  }
  function worldCulture(st) {
    var rows = {}, total = 0;
    st.civs.forEach(function (c) {
      ensureCultureState(c);
      var inf = c.alive ? cultureInfluence(st, c) : 0;
      rows[c.id] = { civId: c.id, influence: inf, wonders: c.alive ? civWonderCount(st, c) : 0, share: 0 };
      total += inf;
    });
    st.civs.forEach(function (c) { rows[c.id].share = total > 0 ? rows[c.id].influence / total * 100 : 0; });
    return { rows: rows, total: total };
  }
  // 0.7.3 文化传播：每个城市有一个「认可的文化」(city.cultureAccept)，每年重算。
  // 本土文化有主场加成；外来文化靠全球文化影响力（份额/奇观/政策卡）+ 传播渠道（通商、同盟、姻亲、同教、邻近）压过主场才能让城市改认；交战 −20。
  function cultureSpreadTable(st) {
    var w = worldCulture(st);
    var aliveCity = (st.cities || []).filter(function (c) { var cv = c && c.owner !== null && c.owner !== undefined ? getCiv(st, c.owner) : null; return !!(cv && cv.alive); });
    var spread = {};
    st.civs.forEach(function (c) { if (c.alive) spread[c.id] = { civId: c.id, cities: 0, pct: 0 }; });
    function globalCulture(civ) {
      var row = w.rows[civ.id] || { share: 0 };
      return row.share * 0.45 + civWonderCount(st, civ) * 2.5 + ((civ.policies || []).length) * 0.5;
    }
    aliveCity.forEach(function (c) {
      var owner = getCiv(st, c.owner); if (!owner) return;
      var ownScore = 15 + globalCulture(owner);
      var bestFid = null, bestForeign = -1e9;
      st.civs.forEach(function (civ) {
        if (!civ.alive || civ.id === owner.id) return;
        var s = globalCulture(civ);
        var atWar = isWar(st, owner.id, civ.id);
        if (atWar) s -= 20;
        else {
          var ta = !!(owner.tradeAgreements && civ.tradeAgreements && owner.tradeAgreements[civ.id] && civ.tradeAgreements[owner.id]);
          if (ta && !(owner.tradeEmbargo && owner.tradeEmbargo[civ.id]) && !(civ.tradeEmbargo && civ.tradeEmbargo[owner.id])) s += 10;
          if (areAllies(st, owner.id, civ.id)) s += 12;
          if (owner.marriageTies && owner.marriageTies[civ.id]) s += 8;
          if (owner.religion && civ.religion && owner.religion === civ.religion) s += 8;
          var near = false;
          (civ.cities || []).forEach(function (cid) { var cc = getCity(st, cid); if (cc && !near && M.tileDist(st, cc.tile, c.tile) <= 8) near = true; });
          if (near) s += 6;
        }
        if (s > bestForeign) { bestForeign = s; bestFid = civ.id; }
      });
      var accept = owner.id;
      if (bestFid !== null && bestForeign > ownScore + 4) accept = bestFid;
      c.cultureAccept = accept;
      spread[accept].cities++;
    });
    st.civs.forEach(function (c) { var r = spread[c.id]; if (r) r.pct = aliveCity.length ? r.cities / aliveCity.length * 100 : 0; });
    st.cultureSpread = spread; st.cultureCityTotal = aliveCity.length;
    return { rows: spread, cities: aliveCity.length };
  }
  function cultureSummary(st, civ) {
    var w = worldCulture(st);
    var r = w.rows[civ.id] || { civId: civ.id, influence: 0, wonders: 0, share: 0 };
    r.worldTotal = w.total;
    r.earned = civ.cultureEarned || 0;
    r.hold = civ.cultureVictoryHold || 0;
    var sp = cultureSpreadTable(st);
    var mine = sp.rows[civ.id] || { cities: 0, pct: 0 };
    r.acceptCities = mine.cities; r.acceptPct = mine.pct; r.cultureCities = sp.cities;
    return r;
  }
  function cultureConditionsMet(st, civ) {
    var cfg = C.CULTURE_VICTORY || { cityPct: 60, sharePct: 25, holdYears: 5, minWonders: 2 };
    var cs = cultureSummary(st, civ);
    var pct = cfg.cityPct !== undefined ? cfg.cityPct : 60;
    var needShare = cfg.sharePct !== undefined ? cfg.sharePct : 0;
    return (st.year || 0) >= (cfg.minYear || 0) && cs.acceptPct >= pct && cs.share >= needShare && cs.wonders >= cfg.minWonders && cs.influence > 0;
  }
  function cultureHoldReady(st, civ) {
    var cfg = C.CULTURE_VICTORY || { cityPct: 60, sharePct: 25, holdYears: 5, minWonders: 2 };
    return cultureConditionsMet(st, civ) && (civ.cultureVictoryHold || 0) >= cfg.holdYears;
  }
  function updateCultureState(st) {
    if (!st) return;
    var sp = cultureSpreadTable(st);
    var w = worldCulture(st);
    var cfg = C.CULTURE_VICTORY || { cityPct: 60, sharePct: 25, holdYears: 5, minWonders: 2 };
    var needPct = cfg.cityPct !== undefined ? cfg.cityPct : 60;
    var needShare = cfg.sharePct !== undefined ? cfg.sharePct : 0;
    st.civs.forEach(function (c) {
      if (!c.alive) return;
      ensureCultureState(c);
      var cs = sp.rows[c.id];
      var share = (w.rows[c.id] && w.rows[c.id].share) || 0;
      var ok = cs && (st.year || 0) >= (cfg.minYear || 0) && cs.pct >= needPct && share >= needShare && civWonderCount(st, c) >= cfg.minWonders;
      var aiLocked = (c.id !== st.playerCiv && (st.year || 0) < AI_VICTORY_MIN_YEAR);
      if (ok && !aiLocked) c.cultureVictoryHold = (c.cultureVictoryHold || 0) + 1;
      else c.cultureVictoryHold = 0;
    });
  }
  // ---------- 0.5.4 伟人与轻量宗教 ----------
  function ensureGreatState(civ) {
    if (!civ) return civ;
    civ.greatPeople = civ.greatPeople || [];
    civ.greatMilestones = civ.greatMilestones || {};
    civ.battleWins = civ.battleWins || 0;
    return civ;
  }
  function greatPersonTriggered(st, civ, type) {
    var def = C.GREAT_PEOPLE[type]; if (!def) return false;
    var tr = def.trigger || {};
    if (tr.cultureEarned !== undefined && (civ.cultureEarned || 0) < tr.cultureEarned) return false;
    if (tr.wonderBuilds !== undefined && (civ.wonderBuilds || 0) < tr.wonderBuilds) return false;
    if (tr.battleWins !== undefined && (civ.battleWins || 0) < tr.battleWins) return false;
    if (tr.tech && (civ.techs || []).indexOf(tr.tech) < 0) return false;
    if (tr.activeRoutes !== undefined || tr.sharePct !== undefined) {
      var ts = tradeSummary(st, civ);
      if (tr.activeRoutes !== undefined && ts.activeRoutes < tr.activeRoutes) return false;
      if (tr.sharePct !== undefined && ts.share < tr.sharePct) return false;
    }
    return true;
  }
  function awardGreatPerson(st, civId, type) {
    var civ = getCiv(st, civId), def = C.GREAT_PEOPLE[type];
    if (!civ || !civ.alive || !def) return null;
    ensureGreatState(civ);
    if (civ.greatMilestones[type]) return null;
    var ch = makeChar(st, { civId: civ.id, age: 30 + R.randInt(st, 18), positive: true, quality: 3, traits: 0, opinion: 70 });
    ch.traits = [def.trait];
    ch.great = true; ch.greatType = type; ch.greatCooldown = 0; ch.greatTitle = def.name;
    civ.greatPeople.push(ch.id);
    civ.greatMilestones[type] = st.year;
    var msg = '【伟人】' + def.name + '「' + ch.name + '」入朝！' + def.desc + '（可拜将、任官或外放县令）';
    addLog(st, 'focus', msg, civ.id);
    notify(st, civ.id, msg);
    return ch;
  }
  function checkGreatPeople(st) {
    var civ = getCiv(st, st.playerCiv);
    if (!civ || !civ.alive) return null;
    ensureGreatState(civ);
    var order = ['writer', 'engineer', 'merchant', 'general'];
    for (var i = 0; i < order.length; i++) {
      var type = order[i];
      if (civ.greatMilestones[type]) continue;
      if (greatPersonTriggered(st, civ, type)) {
        var ch = awardGreatPerson(st, civ.id, type);
        if (ch) return type;
      }
    }
    return null;
  }
  function useGreatAbility(st, civId, chId) {
    var civ = getCiv(st, civId), ch = getChar(st, chId);
    if (!civ || !civ.alive || !ch || !ch.alive || !ch.great || ch.civId !== civ.id || ch.prisonerOf) return { ok: false, msg: '伟人不在朝中' };
    var def = C.GREAT_PEOPLE[ch.greatType]; if (!def) return { ok: false, msg: '伟人类型不明' };
    if ((ch.greatCooldown || 0) > st.turn) return { ok: false, msg: '主动能力冷却中（还需 ' + (ch.greatCooldown - st.turn) + ' 年）' };
    var msg = '';
    if (ch.greatType === 'general') {
      if (!ch.armyId) return { ok: false, msg: '须先拜将（授予军团主将）' };
      var ar = getArmy(st, ch.armyId);
      if (!ar) return { ok: false, msg: '伟人所率军团不存在' };
      gainArmyXp(st, ar, 30);
      msg = '「' + def.ability.name + '」：' + ch.name + '整训所部，军团获得 30 点经验。';
    } else if (ch.greatType === 'merchant') {
      var ts = tradeSummary(st, civ);
      var gain = Math.round(20 + (ts.volume || 0) * 0.4);
      civ.gold += gain;
      msg = '「' + def.ability.name + '」：' + ch.name + '操持商路，国库存入 ' + gain + ' 金。';
    } else if (ch.greatType === 'writer') {
      civ.culture += 60; civ.prestige += 5;
      msg = '「' + def.ability.name + '」：' + ch.name + '著述传世，文化 +60、威望 +5。';
    } else if (ch.greatType === 'engineer') {
      var city = getCity(st, civ.capitalCityId) || getCity(st, civ.cities[0]);
      if (!city) return { ok: false, msg: '国中无城可督造' };
      city.prodStock += 60;
      msg = '「' + def.ability.name + '」：' + ch.name + '督造' + city.name + '，该国生产进度 +60。';
    } else return { ok: false, msg: '此伟人暂无主动能力' };
    ch.greatCooldown = st.turn + def.ability.cd;
    addLog(st, 'focus', msg, civ.id);
    notify(st, civ.id, msg);
    return { ok: true, msg: msg };
  }
  function ensureReligion(civ) {
    if (!civ) return civ;
    civ.religion = civ.religion || null;
    civ.faith = civ.faith || 0;
    civ.favorUntil = civ.favorUntil || 0;
    return civ;
  }
  function civTempleCount(st, civ) {
    var n = 0;
    (civ.cities || []).forEach(function (cid) { var c = getCity(st, cid); if (c && (c.buildings || []).indexOf('temple') >= 0) n++; });
    return n;
  }
  function chooseReligion(st, civId, religId) {
    var civ = getCiv(st, civId), rel = C.RELIGIONS[religId];
    if (!civ || !civ.alive) return { ok: false, msg: '对象不存在' };
    if (!rel) return { ok: false, msg: '无此教派' };
    ensureReligion(civ);
    if (civ.religion) return { ok: false, msg: '已择定教派，不能更改' };
    civ.religion = religId;
    addLog(st, 'focus', civ.name + '择定「' + rel.name + '」为国教。', civ.id);
    notify(st, civ.id, '国教已定：' + rel.name + '。' + rel.desc);
    return { ok: true, msg: '已择定「' + rel.name + '」' };
  }
  function buyFavor(st, civId) {
    var civ = getCiv(st, civId);
    if (!civ || !civ.alive) return { ok: false, msg: '对象不存在' };
    ensureReligion(civ);
    var rel = civ.religion ? C.RELIGIONS[civ.religion] : null;
    if (!rel) return { ok: false, msg: '尚未择定教派' };
    if (civ.favorUntil > st.turn) return { ok: false, msg: '神眷仍在（剩余 ' + (civ.favorUntil - st.turn) + ' 年）' };
    if (civ.faith < rel.favor.cost) return { ok: false, msg: '信仰不足（需 ' + rel.favor.cost + '）' };
    civ.faith -= rel.favor.cost;
    civ.favorUntil = st.turn + rel.favor.duration;
    addLog(st, 'focus', civ.name + '祈请「' + rel.favor.name + '」，神眷降临（' + rel.favor.duration + ' 年）。', civ.id);
    notify(st, civ.id, '神眷：「' + rel.favor.name + '」生效 ' + rel.favor.duration + ' 年。');
    return { ok: true, msg: '祈请神眷「' + rel.favor.name + '」（' + rel.favor.duration + ' 年）' };
  }
  // 0.7.26 B10 教派圣礼：每个教派一项独特的主动动作（20 信仰，冷却 5 年）
  var RELIGION_RITES = {
    heaven:    { name: '祭天大典', desc: '稳定 +4、威望 +2', effects: { stability: 4, prestige: 2 } },
    ancestors: { name: '宗庙大祭', desc: '稳定 +3、人力 +10', effects: { stability: 3, manpower: 10 } },
    scholars:  { name: '讲学大会', desc: '科研点 +25、文化 +10', effects: { sci: 25, culture: 10 } },
    nature:    { name: '山川封禅', desc: '金 +20、稳定 +2', effects: { gold: 20, stability: 2 } },
    merchants: { name: '商会大典', desc: '金 +30', effects: { gold: 30 } }
  };
  function religionRite(st, civId) {
    var civ = getCiv(st, civId); if (!civ || !civ.alive) return { ok: false, msg: '对象不存在' };
    ensureReligion(civ);
    if (!civ.religion) return { ok: false, msg: '尚未择定教派' };
    var rite = RELIGION_RITES[civ.religion]; if (!rite) return { ok: false, msg: '此教派暂无圣礼' };
    if (civ.riteTurn !== undefined && st.turn - civ.riteTurn < 5) return { ok: false, msg: '圣礼冷却中，还需 ' + (5 - (st.turn - civ.riteTurn)) + ' 年' };
    if ((civ.faith || 0) < 20) return { ok: false, msg: '信仰不足（需 20）' };
    civ.faith -= 20; civ.riteTurn = st.turn;
    applyEffects(st, civ, rite.effects, 'religion');
    var msg = '【圣礼】' + civ.name + '举行「' + rite.name + '」：' + rite.desc + '。';
    addLog(st, 'focus', msg, civ.id); notify(st, civ.id, msg);
    return { ok: true, msg: '举行圣礼「' + rite.name + '」：' + rite.desc + '（信仰 -20）' };
  }
  function sendMission(st, civId, targetId) {
    var a = getCiv(st, civId), b = getCiv(st, targetId);
    if (!a || !b || !a.alive || !b.alive || a.id === b.id) return { ok: false, msg: '对象不存在' };
    ensureReligion(a); ensureReligion(b);
    if (!a.religion) return { ok: false, msg: '尚未择定教派' };
    if ((a.wars || []).indexOf(b.id) >= 0 || (b.wars || []).indexOf(a.id) >= 0) return { ok: false, msg: '交战之中无法传教' };
    var tradeOn = !!(tradeInfo(st, a, b) && tradeInfo(st, a, b).active);
    var marriage = !!(a.marriageTies && a.marriageTies[b.id]);
    var cultureAdv = cultureInfluence(st, a) >= cultureInfluence(st, b) * 1.3;
    if (!tradeOn && !marriage && !cultureAdv) return { ok: false, msg: '传教需要活跃商路、姻亲或文化优势' };
    if (b.religion && b.religion !== a.religion && !cultureAdv) return { ok: false, msg: '对方已有他教，须有文化优势才可改宗' };
    var same = b.religion === a.religion;
    var cost = same ? 10 : 20;
    if (a.faith < cost) return { ok: false, msg: '信仰不足（需 ' + cost + '）' };
    a.faith -= cost;
    if (same) {
      a.rel[b.id] = R.clamp((a.rel[b.id] || 0) + 6, -100, 100);
      b.rel[a.id] = R.clamp((b.rel[a.id] || 0) + 6, -100, 100);
      return { ok: true, msg: '同教交流，与' + b.name + '关系 +6（信仰 -' + cost + '）' };
    }
    b.religion = a.religion;
    a.rel[b.id] = R.clamp((a.rel[b.id] || 0) + 4, -100, 100);
    b.rel[a.id] = R.clamp((b.rel[a.id] || 0) + 4, -100, 100);
    b.prestige = (b.prestige || 0) + 1;
    addLog(st, 'diplo', '【传教】' + a.name + '的文化使者进入' + b.name + '，' + b.name + '改宗「' + C.RELIGIONS[a.religion].name + '」。', a.id);
    notify(st, a.id, '传教成功：' + b.name + '改宗' + C.RELIGIONS[a.religion].name + '。');
    notify(st, b.id, a.name + '的文化使者来到我国，我国改宗' + C.RELIGIONS[a.religion].name + '。');
    return { ok: true, msg: b.name + '改宗「' + C.RELIGIONS[a.religion].name + '」（信仰 -' + cost + '）' };
  }
  function aiReligion(st, civ) {
    if (!civ || !civ.alive) return;
    ensureReligion(civ);
    if (!civ.religion) {
      var ids = C.RELIGION_IDS || [];
      if (ids.length) chooseReligion(st, civ.id, ids[R.randInt(st, ids.length)]);
    }
    var rel = civ.religion ? C.RELIGIONS[civ.religion] : null;
    if (rel && civ.favorUntil <= st.turn && civ.faith >= rel.favor.cost) buyFavor(st, civ.id);
  }
  // ---------- 0.5.5 开局任务式引导 ----------
  function tutorialTasks(st) {
    var civ = st ? getCiv(st, st.playerCiv) : null;
    if (!civ || !civ.alive) return [];
    var focusDone = !!(civ.focus || (civ.focusDone || []).length);
    var researchDone = !!(civ.research || (civ.techs || []).length);
    var assigned = false;
    for (var id in st.chars) {
      var ch = st.chars[id];
      if (ch.alive && ch.civId === civ.id && (ch.office || ch.armyId || ch.governs || ch.task)) { assigned = true; break; }
    }
    var religionDone = !!civ.religion;
    var tradeDone = false;
    var tg = civ.tradeAgreements || {};
    Object.keys(tg).forEach(function (k) { if (tg[k]) tradeDone = true; });
    return [
      { id: 'focus', text: '打开国策页，选择一项国策开始推行', done: focusDone },
      { id: 'research', text: '打开科技页，选择一项科研课题', done: researchDone },
      { id: 'court', text: '在朝堂授官、拜将或派遣一名朝臣', done: assigned },
      { id: 'religion', text: '在国策页择定一个教派', done: religionDone },
      { id: 'trade', text: '在外交页与一国签订商路（可先赠礼改善关系）', done: tradeDone }
    ];
  }
  function checkTutorial(st) {
    if (!st || st.tutorialReward) return false;
    var civ = getCiv(st, st.playerCiv);
    if (!civ || !civ.alive) return false;
    var tasks = tutorialTasks(st);
    if (!tasks.length || tasks.some(function (t) { return !t.done; })) return false;
    st.tutorialReward = true;
    civ.gold += 30;
    civ.prestige = (civ.prestige || 0) + 5;
    addLog(st, 'system', '【引导】开局五项任务完成：奖励 30 金、5 威望。', civ.id);
    notify(st, civ.id, '开局引导完成：奖励 30 金、5 威望。');
    return true;
  }
  function getMods(st, civ) {
    var mods = modsZero();
    if (!civ || !civ.alive) return mods;
    civ.techs.forEach(function (id) { var t = C.TECH_BY_ID[id]; if (t) addMods(mods, t.mods); });
    civ.focusDone.forEach(function (id) { var f = C.FOCUS_BY_ID[id]; if (f) addMods(mods, f.mods); });
    ensureCultureState(civ);
    (civ.openingTraits || []).forEach(function (id) { var t = C.OPENING_BY_ID[id]; if (t) addMods(mods, t.mods); });
    (civ.policies || []).forEach(function (id) { var card = C.POLICY_BY_ID[id]; if (card) addMods(mods, card.mods); });
    ensureGreatState(civ);
    (civ.greatPeople || []).forEach(function (gid) {
      var gp = getChar(st, gid);
      if (!gp || !gp.alive || gp.civId !== civ.id || gp.prisonerOf || !gp.greatType) return;
      var gd = C.GREAT_PEOPLE[gp.greatType];
      var gt = gd ? C.TRAITS[gd.trait] : null;
      if (gt) addMods(mods, gt.mods);
    });
    ensureReligion(civ);
    if (civ.religion && C.RELIGIONS[civ.religion]) {
      addMods(mods, C.RELIGIONS[civ.religion].mods);
      if (civ.favorUntil > st.turn) addMods(mods, C.RELIGIONS[civ.religion].favor.mods);
    }
    var ruler = getRuler(st, civ);
    if (ruler) {
      ruler.traits.forEach(function (tid) { var t = C.TRAITS[tid]; if (t) addMods(mods, t.mods); });
      var rs = charStats(st, ruler);
      mods.armyAtkPct += rs.martial * 0.005; mods.armyDefPct += rs.martial * 0.005;
      mods.goldPct += rs.stewardship * 0.004; mods.prodPct += rs.stewardship * 0.004;
      mods.giftBonus += rs.charisma * 0.02; mods.sciPct += rs.intrigue * 0.003;
    }
    for (var id in st.chars) {
      var ch = st.chars[id];
      if (!ch.alive || !ch.office || ch.civId !== civ.id || ch.prisonerOf) continue;
      var off = C.OFFICES[ch.office]; if (!off) continue;
      var s = charWorkStats(st, ch);
      var v = s[off.stat] * 0.01;
      if (ch.office === 'marshal') { mods.armyAtkPct += v; mods.armyDefPct += v; }
      else if (ch.office === 'chancellor') { mods.goldPct += v; mods.prodPct += v; }
      else if (ch.office === 'scholar') { mods.sciPct += v; mods.culturePct += v; }
    }
    // 0.7.32 战略点与战略资源合并：资源型战略点（铁/马/盐/粮/文脉）研究对应科技后才“发现”，
    // 发现并领有该格才给基础加成（原战略点的全国修正）；关隘/渡口等非资源地貌不受科技限制。
    if (st.strategic) st.strategic.forEach(function (idx) {
      var t = st.tiles[idx];
      if (t.owner === civ.id && t.feature) {
        var f = C.FEATURES[t.feature];
        if (f && featureRevealed(st, civ, t.feature)) addMods(mods, f.mods);
      }
    });
    // 世界奇观：随城市归属生效（被攻陷则易主）
    if (civ.cities) civ.cities.forEach(function (cid) {
      var cw = getCity(st, cid); if (!cw || !cw.wonders) return;
      cw.wonders.forEach(function (wid) { var w = C.WONDER_BY_ID[wid]; if (w) addMods(mods, w.mods); });
    });
    // 0.6A 物资缺口后果（计入次年修正）
    if (civ.stockShort) {
      if (civ.stockShort.iron) { mods.armyAtkPct -= 0.10; mods.armyDefPct -= 0.10; }
      if (civ.stockShort.horse) { mods.armyAtkPct -= 0.10; }
      if (civ.stockShort.salt) { mods.growthPct -= 0.25; }
    }
    // 0.6.3-fix 国家精神（时代评定时选取；上限 4 个）
    if (civ.spirits && C.ERA_SPIRIT_BY_ID) {
      civ.spirits.forEach(function (sid) { var sp = C.ERA_SPIRIT_BY_ID[sid]; if (sp) addMods(mods, sp.mods); });
    }
    // 0.7.2 AI 固定国家精神（按 civ.id 分配）+ AI 基础数值补偿（仅非玩家国）
    if (st && st.playerCiv !== undefined && civ.id !== st.playerCiv) {
      var aiList = C.AI_FIXED_SPIRITS || [];
      if (aiList.length) {
        var aiSp = aiList[((civ.id % aiList.length) + aiList.length) % aiList.length];
        if (aiSp && aiSp.mods) addMods(mods, aiSp.mods);
      }
      if (C.AI_BASE_MODS) addMods(mods, C.AI_BASE_MODS);
      // 0.7.5 AI 时代成长修正（每 40 年一档，最多 4 档）
      var aiEra = st && st.year ? Math.min(4, Math.max(0, Math.floor((st.year - 1) / 40))) : 0;
      if (aiEra > 0 && C.AI_ERA_SCALE) {
        var aiEraMods = {};
        Object.keys(C.AI_ERA_SCALE).forEach(function (k) { aiEraMods[k] = C.AI_ERA_SCALE[k] * aiEra; });
        addMods(mods, aiEraMods);
      }
    }
    // 0.7.29 Phase 3：朝堂派系占上风 → 对应方向小幅加成
    if (civ.dominantFaction === 'military') { mods.armyAtkPct += 0.03; mods.armyDefPct += 0.02; }
    else if (civ.dominantFaction === 'gentry') { mods.goldPct += 0.03; mods.prodPct += 0.02; }
    else if (civ.dominantFaction === 'common') { mods.sciPct += 0.03; mods.culturePct += 0.02; }
    return mods;
  }

  function makeTemplate(st, ownerId, name, comp) {
    var id = nid(st, 'tp');
    st.templates[id] = { id: id, ownerId: ownerId, name: name, comp: comp };
    return id;
  }
  function templateAvailable(st, civ, tpl) {
    if (!civ || !tpl) return false;
    for (var i = 0; i < C.UNIT_ORDER.length; i++) {
      var u = C.UNIT_ORDER[i];
      if ((tpl.comp[u] || 0) > 0) {
        var req = C.UNIT_TYPES[u].req;
        if (req && civ.techs.indexOf(req) < 0) return false;
      }
    }
    return true;
  }
  function sanitizeComp(comp) {
    var out = {};
    C.UNIT_ORDER.forEach(function (u) { var n = Math.max(0, Math.min(6, Math.floor(Number(comp[u]) || 0))); if (n > 0) out[u] = n; });
    return out;
  }
