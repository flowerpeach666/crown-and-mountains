/* 生成物：由 tools/gen_game_js.py 从 js/core/game_parts/*.js 按序拼装。改规则请改分片，勿手改本文件。 */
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
  // ---------- 0.6A 战略资源 ----------
  function ensureStrategic(civ) {
    if (!civ) return civ;
    if (!civ.strategic) civ.strategic = JSON.parse(JSON.stringify(C.RESOURCE_INIT || { iron: 12, horse: 8, salt: 8, grain: 60 }));
    C.RESOURCE_ORDER.forEach(function (rid) { if (typeof civ.strategic[rid] !== 'number' || !isFinite(civ.strategic[rid])) civ.strategic[rid] = 0; });
    if (civ.grainRatio === undefined || civ.grainRatio === null || !isFinite(civ.grainRatio)) civ.grainRatio = C.GRAIN_RATIO_DEFAULT;
    if (!civ.stockShort) civ.stockShort = { iron: false, horse: false, salt: false, grain: false };
    if (!civ.outputSales) civ.outputSales = {};
    return civ;
  }
  function resourceCap(civ, rid) { var d = C.RESOURCES[rid]; return d ? d.cap : 60; }
  function resourceRevealed(civ, rid) {
    var def = C.RESOURCES[rid]; if (!def) return false;
    return !def.revealTech || (civ.techs || []).indexOf(def.revealTech) >= 0;
  }
  // 0.7.32 战略点与战略资源合并：资源型战略点（铁/马/盐/粮/文脉）要先研究对应科技才“发现”。
  function featureRevealed(st, civ, feature) {
    if (!feature || !civ) return true;
    var rid = featureResource(feature);
    if (rid) return resourceRevealed(civ, rid);
    var f = C.FEATURES && C.FEATURES[feature];
    if (f && f.revealTech) return (civ.techs || []).indexOf(f.revealTech) >= 0;
    return true;
  }
  function featureResource(feature) { return (C.RESOURCE_FEATURE_RES || {})[feature] || null; }
  function resourcePointGrade(t) {
    var defs = C.RESOURCE_GRADES || {};
    return (t && t.grade && defs[t.grade]) ? defs[t.grade] : (defs.average || { name: '平庸', yield: 2 });
  }
  function recruitResourceNeed(comp) {
    var need = {};
    Object.keys(comp || {}).forEach(function (u) {
      var n = comp[u] || 0, c = (C.RESOURCE_RECRUIT_COST || {})[u];
      if (!c || n <= 0) return;
      Object.keys(c).forEach(function (rid) { need[rid] = (need[rid] || 0) + c[rid] * n; });
    });
    return need;
  }
  function strategicProduction(st, civ) {
    ensureStrategic(civ);
    var out = { iron: 0, horse: 0, salt: 0, grain: 0 };
    var sources = { iron: [], horse: [], salt: [], grain: [] };
    C.RESOURCE_ORDER.forEach(function (rid) { if (out[rid] === undefined) out[rid] = 0; if (!sources[rid]) sources[rid] = []; });
    (st.strategic || []).forEach(function (idx) {
      var t = st.tiles[idx];
      if (!t || t.owner !== civ.id || !t.feature) return;
      var rid = featureResource(t.feature);
      if (!rid || !resourceRevealed(civ, rid)) return;
      var g = resourcePointGrade(t);
      var bonus = 0;
      var imp = t.improvement && C.IMPROVEMENTS[t.improvement];
      if (imp && imp.res && imp.res[rid]) bonus += imp.res[rid];
      out[rid] += g.yield + bonus;
      sources[rid].push({ tile: idx, base: g.yield, bonus: bonus, grade: g.name, name: (C.FEATURES[t.feature] && C.FEATURES[t.feature].name) || t.feature });
    });
    // 粮：每年粮产按玩家可调比例转军粮（cityYields 已从人口增长余粮中扣出）
    var grainMil = 0;
    var cityWeight = 0;
    (civ.cities || []).forEach(function (cid) {
      var c = getCity(st, cid);
      if (c) { var y = cityYields(st, civ, c); grainMil += (y.grainMilitary || 0); cityWeight += (c.kind === 'town' ? 0.5 : 1); }
    });
    out.grain += grainMil;
    // 城市基础产出（保底，不靠资源点也能玩）：每座城 铁 0.5、马 0.3、盐 0.3；0.7.3 奢侈品每城 丝/茶/酒 各 0.2
    if (cityWeight > 0) {
      out.iron += cityWeight * 0.5; out.horse += cityWeight * 0.3; out.salt += cityWeight * 0.3;
      sources.iron.push({ tile: -1, base: cityWeight * 0.5, bonus: 0, grade: '基础', name: '城市基础' });
      sources.horse.push({ tile: -1, base: cityWeight * 0.3, bonus: 0, grade: '基础', name: '城市基础' });
      sources.salt.push({ tile: -1, base: cityWeight * 0.3, bonus: 0, grade: '基础', name: '城市基础' });
      ['silk', 'tea', 'wine'].forEach(function (rid) {
        out[rid] += cityWeight * 0.2;
        sources[rid].push({ tile: -1, base: cityWeight * 0.2, bonus: 0, grade: '基础', name: '城市物产' });
      });
    }
    return { out: out, sources: sources, grainMilitary: grainMil };
  }
  function strategicUpkeep(st, civ) {
    ensureStrategic(civ);
    var use = {};
    C.RESOURCE_ORDER.forEach(function (rid) { use[rid] = 0; });
    var divisions = 0, grainUse = 0;
    st.armies.forEach(function (a) {
      if (a.owner !== civ.id) return;
      var armDivs = 0;
      a.divisions.forEach(function (d) {
        divisions++;
        armDivs++;
        var tpl = getTemplate(st, d.tpl); if (!tpl) return;
        Object.keys(tpl.comp || {}).forEach(function (u) {
          var n = tpl.comp[u] || 0, uk = (C.RESOURCE_UPKEEP || {})[u];
          if (!uk) return;
          Object.keys(uk).forEach(function (rid) { use[rid] += uk[rid] * n; });
        });
      });
      // 0.7.24 地方粮秣：驻在本国省内的军队，口粮由本地粮仓/发展/总督分担一部分
      if (armDivs > 0) grainUse += armDivs * (C.ARMY_GRAIN_UPKEEP || 0.4) * (1 - armyLocalGrainRate(st, a));
    });
    use.salt = 0; // 盐为经济资源（贸易品），不按城强制配给
    use.grain += grainUse;
    return { use: use, divisions: divisions, grainUse: Math.round(grainUse * 10) / 10 };
  }
  function resourcePrice(st, civ, rid) {
    var def = C.RESOURCES[rid]; if (!def) return 0;
    ensureStrategic(civ);
    var cap = def.cap || 60, stock = civ.strategic[rid] || 0;
    var f = 1;
    if (stock <= 0.001) f = 1.3;
    else if (stock < cap * 0.25) f = 1.15;
    else if (stock > cap * 0.75) f = 0.85;
    if (civ.wars && civ.wars.length) f *= 0.9; // 战争封锁压价
    return Math.round(def.price * f * 100) / 100;
  }
  function sellStrategic(st, civId, rid, qty) {
    var civ = getCiv(st, civId); if (!civ || !civ.alive) return { ok: false, msg: '无此国' };
    ensureStrategic(civ);
    var def = C.RESOURCES[rid]; if (!def) return { ok: false, msg: '无此资源' };
    qty = Math.floor(Number(qty) || 0);
    if (qty <= 0) return { ok: false, msg: '数量无效' };
    if ((civ.strategic[rid] || 0) + 1e-9 < qty) return { ok: false, msg: def.name + '库存不足（现有 ' + round1(civ.strategic[rid]) + '）' };
    var price = resourcePrice(st, civ, rid);
    var gold = Math.round(qty * price * 10) / 10;
    civ.strategic[rid] -= qty; civ.gold += gold;
    addLog(st, 'econ', civ.name + '市易售出' + def.name + ' ' + qty + '，得金 ' + gold + '。', civ.id);
    return { ok: true, msg: '售出' + def.name + ' ' + qty + '，得金 ' + gold, gold: gold };
  }
  function sellStrategicOutput(st, civId, rid, qty) {
    var civ = getCiv(st, civId); if (!civ || !civ.alive) return { ok: false, msg: '无此国' };
    ensureStrategic(civ);
    var def = C.RESOURCES[rid]; if (!def) return { ok: false, msg: '无此资源' };
    qty = Math.floor(Number(qty) || 0);
    if (qty <= 0) return { ok: false, msg: '数量无效' };
    var price = resourcePrice(st, civ, rid) * 0.95;
    var gold = Math.round(qty * price * 10) / 10;
    civ.outputSales[rid] = (civ.outputSales[rid] || 0) + qty;
    civ.gold += gold;
    addLog(st, 'econ', civ.name + '预售' + def.name + '年产出 ' + qty + '，得金 ' + gold + '。', civ.id);
    return { ok: true, msg: '预售' + def.name + '年产出 ' + qty + '，得金 ' + gold + '（将在岁末产出中扣除）', gold: gold };
  }
  function setGrainRatio(st, civId, ratio) {
    var civ = getCiv(st, civId); if (!civ || !civ.alive) return { ok: false, msg: '无此国' };
    ratio = Number(ratio);
    if (!isFinite(ratio)) return { ok: false, msg: '比例无效' };
    ratio = Math.max(0, Math.min(C.GRAIN_RATIO_MAX || 0.8, Math.round(ratio * 10) / 10));
    ensureStrategic(civ); civ.grainRatio = ratio;
    return { ok: true, msg: '军粮转换比例已设为 ' + Math.round(ratio * 100) + '%', ratio: ratio };
  }
  function strategicSummary(st, civ) {
    ensureStrategic(civ);
    var prod = strategicProduction(st, civ);
    var up = strategicUpkeep(st, civ);
    var rows = {};
    C.RESOURCE_ORDER.forEach(function (rid) {
      var def = C.RESOURCES[rid];
      var stock = round1(civ.strategic[rid] || 0);
      var p = round1(prod.out[rid]);
      var u = round1(up.use[rid]);
      rows[rid] = {
        id: rid, name: def.name, seal: def.seal, kind: def.kind, cap: def.cap, unit: def.unit,
        stock: stock, prod: p, use: u, net: round1(p - u),
        price: resourcePrice(st, civ, rid),
        sources: prod.sources[rid] || [],
        sold: (civ.outputSales && civ.outputSales[rid]) || 0,
        shortage: !!(civ.stockShort && civ.stockShort[rid]),
        revealed: resourceRevealed(civ, rid)
      };
    });
    return { rows: rows, order: C.RESOURCE_ORDER, divisions: up.divisions, ratio: civ.grainRatio };
  }
  // 岁末结算：年产出 − 预售 − 年度消耗；不足记缺口并触发后果
  function settleStrategic(st, civ) {
    if (!civ || !civ.alive) return null;
    ensureStrategic(civ);
    var prod = strategicProduction(st, civ);
    var up = strategicUpkeep(st, civ);
    var stock = civ.strategic;
    var ledger = { prod: {}, use: {}, net: {}, sold: {}, shortage: {} };
    var short = {};
    C.RESOURCE_ORDER.forEach(function (rid) { short[rid] = false; });
    C.RESOURCE_ORDER.forEach(function (rid) {
      var def = C.RESOURCES[rid], cap = def.cap;
      var raw = prod.out[rid], available = raw;
      var sold = (civ.outputSales && civ.outputSales[rid]) || 0;
      if (sold > 0) {
        var fromOut = Math.min(available, sold); available -= fromOut; sold -= fromOut;
        var fromStock = Math.min(stock[rid], sold); stock[rid] -= fromStock; sold -= fromStock;
        if (sold > 0) civ.outputSales[rid] = sold; else delete civ.outputSales[rid];
        ledger.sold[rid] = round1(fromOut + fromStock);
      }
      var need = up.use[rid];
      var pool = stock[rid] + available;
      var paid = Math.min(pool, need);
      var deficit = need - paid;
      var outUsed = Math.min(available, paid);
      available -= outUsed;
      var stockUsed = paid - outUsed;
      stock[rid] = Math.max(0, Math.min(cap, stock[rid] - stockUsed + available));
      ledger.prod[rid] = round1(raw); ledger.use[rid] = round1(need); ledger.net[rid] = round1(raw - need);
      if (deficit > 0.0001) { short[rid] = true; ledger.shortage[rid] = round1(deficit); }
    });
    civ.stockShort = short;
    if (short.salt) { civ.stability = R.clamp(civ.stability - 3, 0, 100); notify(st, civ.id, '缺盐：稳定 -3（本年），次年人口增长 -25%。'); }
    if (short.grain) {
      civ.stability = R.clamp(civ.stability - 5, 0, 100);
      notify(st, civ.id, '缺粮：稳定 -5，驻军开始逃散。');
      st.armies.forEach(function (a) {
        if (a.owner !== civ.id || a.settler || a.engineer) return;
        for (var d = a.divisions.length - 1; d >= 0; d--) {
          a.divisions[d].strength -= 10;
          if (a.divisions[d].strength <= 0) a.divisions.splice(d, 1);
        }
      });
    }
    if (short.iron) notify(st, civ.id, '缺铁：重甲攻防 -10%（次年）。');
    if (short.horse) notify(st, civ.id, '缺马：骑兵攻击 -10%（次年）。');
    addLog(st, 'econ', civ.name + '岁末物资：铁 ' + round1(stock.iron) + '、马 ' + round1(stock.horse) + '、盐 ' + round1(stock.salt) + '、粮 ' + round1(stock.grain) + '、丝 ' + round1(stock.silk || 0) + '、茶 ' + round1(stock.tea || 0) + '、酒 ' + round1(stock.wine || 0) + '。', civ.id);
    return ledger;
  }
  // ---------- 城市与产出 ----------
  // 0.7.25 B14 城市角色：两座指定建筑同城即可成型（每城只取第一个满足的组合），让“每城建什么”有取舍
  function cityRoleInfo(st, city) {
    var bs = (city && city.buildings) || [];
    function has(id) { return bs.indexOf(id) >= 0; }
    if (has('granary') && has('aqueduct')) return { id: 'breadbasket', name: '粮城', desc: '粮仓 + 水渠：粮产 +8%、人口增长 +5%', mods: { foodPct: 0.08, growthPct: 0.05 } };
    if (has('market') && has('bank')) return { id: 'merchant', name: '商城', desc: '市集 + 钱庄：金收 +8%', mods: { goldPct: 0.08 } };
    if (has('workshop') && has('guildhall')) return { id: 'artisan', name: '工城', desc: '工坊 + 行会公所：生产 +8%', mods: { prodPct: 0.08 } };
    if (has('library') && has('university')) return { id: 'academy', name: '学城', desc: '学宫 + 太学：科研 +8%、文化 +8%', mods: { sciPct: 0.08, culturePct: 0.08 } };
    if (has('barracks') && has('walls')) return { id: 'garrison', name: '兵城', desc: '兵营 + 城墙：城防 +10%、人力 +15%', mods: { cityDefPct: 0.10, manpowerPct: 0.15 } };
    return null;
  }
  function cityYields(st, civ, city, modsOverride) {
    var list = [];
    for (var i = 0; i < city.tiles.length; i++) {
      var t = st.tiles[city.tiles[i]];
      var y0 = C.TERRAIN[t.terrain].yields;
      var fy = (t.feature && C.FEATURES[t.feature] && C.FEATURES[t.feature].tileYield && featureRevealed(st, civ, t.feature)) ? C.FEATURES[t.feature].tileYield : null;
      var iy = (t.improvement && C.IMPROVEMENTS[t.improvement]) ? C.IMPROVEMENTS[t.improvement].y : null;
      var y = y0;
      if (fy || iy) {
        y = {
          food: y0.food + ((fy && fy.food) || 0) + ((iy && iy.food) || 0),
          prod: y0.prod + ((fy && fy.prod) || 0) + ((iy && iy.prod) || 0),
          gold: y0.gold + ((fy && fy.gold) || 0) + ((iy && iy.gold) || 0),
          sci: y0.sci + ((fy && fy.sci) || 0) + ((iy && iy.sci) || 0),
          culture: y0.culture + ((fy && fy.culture) || 0) + ((iy && iy.culture) || 0)
        };
      }
      var score = y.food * 1.0 + y.prod * 1.0 + y.gold * 0.8 + y.sci * 1.5 + y.culture * 1.0;
      list.push({ y: y, s: score });
    }
    list.sort(function (a, b) { return b.s - a.s; });
    var worked = Math.min(list.length, city.pop + 2);
    var sum = { food: 1, prod: 0, gold: 0, sci: 0, culture: 0 };
    for (i = 0; i < worked; i++) {
      var yy = list[i].y;
      sum.food += yy.food; sum.prod += yy.prod; sum.gold += yy.gold; sum.sci += yy.sci; sum.culture += yy.culture;
    }
    var tilesSnap = { food: sum.food, prod: sum.prod, gold: sum.gold, sci: sum.sci, culture: sum.culture };
    var localGrowth = 0, localDef = 0, localManpower = 0, sciB = 0, culB = 0;
    var bSnap = { food: 0, prod: 0, gold: 0, sci: 0, culture: 0 };
    city.buildings.forEach(function (bid) {
      var b = C.BUILDING_BY_ID[bid]; if (!b) return;
      var e = b.effects;
      sum.food += e.food || 0; sum.prod += e.prod || 0; sum.gold += e.gold || 0; sum.sci += e.sci || 0; sum.culture += e.culture || 0;
      bSnap.food += e.food || 0; bSnap.prod += e.prod || 0; bSnap.gold += e.gold || 0; bSnap.sci += e.sci || 0; bSnap.culture += e.culture || 0;
      localGrowth += e.growthPct || 0; localDef += e.cityDefPct || 0; localManpower += e.manpower || 0;
      if ((e.sci || 0) > 0) sciB++;
      if ((e.culture || 0) > 0) culB++;
    });
    if (city.kind === 'town' && city.spec) {
      var tse = townSpecEffect(city);
      sum.food += tse.food; localDef += tse.def; localManpower += tse.manpower;
    }
    var flatGold = 3 + city.pop * 0.3, flatSci = 2 + city.pop * 0.2, flatCul = 1 + city.pop * 0.1;
    sum.gold += flatGold; sum.sci += flatSci; sum.culture += flatCul;
    // 0.4：学宫/神庙等文教建筑放大人口的基础科研/文化贡献（每座 +8% / +6% 人口系数，封顶 +30% / +24%）
    var popSci = city.pop * Math.min(0.3, sciB * 0.08);
    var popCul = city.pop * Math.min(0.24, culB * 0.06);
    sum.sci += popSci;
    sum.culture += popCul;
    // modsOverride：同一次收入/顶栏计算里多城共用一份 getMods 结果（省掉每城重算全量人物/资源点）
    var mods = modsOverride || getMods(st, civ);
    var gov = city.governorId ? getChar(st, city.governorId) : null;
    if (gov && (!gov.alive || gov.prisonerOf || gov.civId !== civ.id || gov.governs !== city.id)) gov = null;
    var gs = gov ? charWorkStats(st, gov) : null;
    var govAdmin = gs ? gs.stewardship * 0.012 : 0;
    var govLearn = gs ? gs.intrigue * 0.01 : 0;
    var govCharm = gs ? gs.charisma * 0.012 : 0;
    var govMartial = gs ? gs.martial * 0.012 : 0;
    var stabMult = 0.75 + civ.stability * 0.005;
    var role = cityRoleInfo(st, city);
    var rmods = (role && role.mods) || {};
    var rFood = 1 + (rmods.foodPct || 0), rProd = 1 + (rmods.prodPct || 0), rGold = 1 + (rmods.goldPct || 0), rSci = 1 + (rmods.sciPct || 0), rCul = 1 + (rmods.culturePct || 0);
    // 0.7.27 升格为城时保留的专精底色（弱化版）：并入乘区，A4 对账仍一致
    var rsp = cityRetainedSpecEffect(city);
    if (rsp) {
      rFood *= 1 + (rsp.foodPct || 0); rProd *= 1 + (rsp.prodPct || 0); rGold *= 1 + (rsp.goldPct || 0);
      localManpower *= 1 + (rsp.manpowerPct || 0); localDef += (rsp.cityDefPct || 0);
    }
    var y2 = {};
    y2.foodGross = sum.food * (1 + mods.foodPct) * stabMult * rFood;
    y2.foodUse = city.pop * 1.0;
    y2.netFood = y2.foodGross - y2.foodUse;
    y2.prod = sum.prod * (1 + mods.prodPct + govAdmin) * stabMult * rProd;
    y2.gold = sum.gold * (1 + mods.goldPct + govAdmin) * stabMult * rGold;
    y2.sci = sum.sci * (1 + mods.sciPct + govLearn) * stabMult * rSci;
    y2.culture = sum.culture * (1 + mods.culturePct + govLearn) * stabMult * rCul;
    y2.growthMult = 1 + mods.growthPct + (rmods.growthPct || 0) + localGrowth + govCharm + (rsp ? (rsp.growthPct || 0) : 0);
    // 0.7.1 省：发展度/腐败/叛乱/税率/总督影响产出与增长（省军粮比例见下）
    var prov = city.provinceId && st.provinces ? getProvince(st, city.provinceId) : null;
    var pe = prov ? provinceEffective(st, prov) : null;
    if (pe) {
      var pm = pe.devMult * pe.corpMult * pe.unrestMult;
      var gsP = pe.gs;
      y2.foodGross *= pm; y2.netFood = y2.foodGross - y2.foodUse;
      y2.prod *= pm * (gsP ? 1 + gsP.stewardship * 0.008 : 1);
      y2.gold *= pm * pe.taxMult * (gsP ? 1 + gsP.stewardship * 0.008 : 1);
      y2.sci *= pm * (gsP ? 1 + gsP.intrigue * 0.006 : 1);
      y2.culture *= pm * (gsP ? 1 + gsP.intrigue * 0.006 : 1);
      y2.growthMult += (gsP ? gsP.charisma * 0.006 : 0) - (pe.taxMult - 1) * 0.4;
      // 0.7.31 省水利：全省粮产 +6%、增长 +4%
      if (prov.projects && prov.projects.water) { y2.foodGross *= 1.06; y2.netFood = y2.foodGross - y2.foodUse; y2.growthMult += 0.04; }
    }
    // 0.6.3 淡水：城旁有湖 / 河（河格或格边河）时人口增长 +8%
    var freshNear = false;
    if (st.tiles) {
      var cnb = M.neighborsOfTile(st, city.tile);
      for (var fi = 0; fi < cnb.length; fi++) {
        var ftn = st.tiles[cnb[fi]].terrain;
        if (ftn === 'lake' || ftn === 'river' || riverBetween(st, city.tile, cnb[fi]) > 0) { freshNear = true; break; }
      }
    }
    if (freshNear) y2.growthMult += 0.08;
    if (city.kind === 'town' && city.spec) y2.growthMult += townSpecEffect(city).growth;
    var wtY = C.WEATHER_BY_ID[weatherAtTile(st, city.tile)] || C.WEATHER_BY_ID.clear;
    if (wtY && wtY.foodPct) { y2.foodGross *= 1 + wtY.foodPct; y2.netFood = y2.foodGross - y2.foodUse; }
    // 0.6A：每年粮产按玩家可调比例转军粮，余下留给人口增长
    ensureStrategic(civ);
    var grainRatio = Math.max(0, Math.min(C.GRAIN_RATIO_MAX || 0.8, Number(civ.grainRatio) || 0));
    if (prov && prov.grainRatio !== null && prov.grainRatio !== undefined) grainRatio = Math.max(0, Math.min(C.GRAIN_RATIO_MAX || 0.8, Number(prov.grainRatio) || 0));
    y2.grainRatio = grainRatio;
    y2.grainMilitary = Math.max(0, y2.netFood) * grainRatio;
    y2.netFood = y2.netFood - y2.grainMilitary;
    y2.localDef = localDef + govMartial + (rmods.cityDefPct || 0);
    y2.governorId = gov ? gov.id : null;
    y2.localManpower = localManpower * (1 + (rmods.manpowerPct || 0));
    y2.threshold = 8 + city.pop * 5;
    y2.worked = worked;
    y2.isTown = city.kind === 'town';
    y2.provinceId = prov ? prov.id : null;
    // 0.7.25 A4 产出来源快照（与结算同源，用于城市页“产出来源”对账）
    y2.role = role ? role.id : null; y2.roleName = role ? role.name : ''; y2.roleDesc = role ? role.desc : '';
    y2.bd = {
      tiles: tilesSnap, buildings: bSnap,
      flat: { gold: flatGold, sci: 2, culture: 1 },
      popBase: { sci: city.pop * 0.2, culture: city.pop * 0.1 },
      popBonus: { sci: popSci, culture: popCul },
      mods: { foodPct: mods.foodPct || 0, prodPct: mods.prodPct || 0, goldPct: mods.goldPct || 0, sciPct: mods.sciPct || 0, culturePct: mods.culturePct || 0 },
      stabMult: stabMult, gov: { admin: govAdmin, learn: govLearn },
      roleMult: { food: rFood, prod: rProd, gold: rGold, sci: rSci, culture: rCul },
      provinceMult: pe ? (pe.devMult * pe.corpMult * pe.unrestMult) : 1, provinceTax: pe ? pe.taxMult : 1,
      provinceGovProd: (pe && pe.gs) ? pe.gs.stewardship * 0.008 : 0, provinceGovSci: (pe && pe.gs) ? pe.gs.intrigue * 0.006 : 0,
      weatherFood: (wtY && wtY.foodPct) || 0
    };
    return y2;
  }
  // ---------- 0.5.2 商贸与商战 ----------
  function ensureTrade(civ) {
    if (!civ) return civ;
    civ.tradeAgreements = civ.tradeAgreements || {};
    civ.tradeTariffs = civ.tradeTariffs || {};
    civ.tradeEmbargo = civ.tradeEmbargo || {};
    civ.tradeDump = civ.tradeDump || {};
    civ.tradeMonopoly = civ.tradeMonopoly || {};
    civ.tradeVictoryHold = civ.tradeVictoryHold || 0;
    return civ;
  }
  function civPopTotal(st, civ) {
    var n = 0;
    (civ.cities || []).forEach(function (cid) { var c = getCity(st, cid); if (c) n += c.pop; });
    return n;
  }
  function civPortCount(st, civ) {
    var n = 0;
    (civ.cities || []).forEach(function (cid) {
      var c = getCity(st, cid);
      if (c && c.owner === civ.id && (c.buildings || []).indexOf('port') >= 0) n++;
    });
    return n;
  }
  function civCapTile(st, civ) {
    var c = getCity(st, civ.capitalCityId) || getCity(st, (civ.cities || [])[0]);
    return c ? c.tile : null;
  }
  function tradeRel(st, a, b) {
    return ((a.rel && a.rel[b.id]) || 0) / 2 + ((b.rel && b.rel[a.id]) || 0) / 2;
  }
  function tradePower(st, civ) {
    ensureTrade(civ);
    // 0.7.3 加强商贸：商贸力更看财富、城池与科技（0.7.3 让经济胜利更可达）
    return Math.sqrt(Math.max(1, civPopTotal(st, civ))) * 1.2 + (civ.cities || []).length * 1.8 +
      ((civ.techs || []).length) * 0.25 + civPortCount(st, civ) * 1.8 + Math.min(10, (civ.gold || 0) / 150);
  }
  function tariffRate(civ, otherId) {
    ensureTrade(civ);
    var r = civ.tradeTariffs[otherId];
    return r === undefined || r === null ? 10 : r;
  }
  function tradeInfo(st, a, b) {
    if (!a || !b || a.id === b.id || !a.alive || !b.alive) return null;
    ensureTrade(a); ensureTrade(b);
    var popA = civPopTotal(st, a), popB = civPopTotal(st, b);
    var cities = (a.cities || []).length + (b.cities || []).length;
    var portsA = civPortCount(st, a), portsB = civPortCount(st, b);
    var rel = tradeRel(st, a, b);
    var ta = civCapTile(st, a), tb = civCapTile(st, b);
    var dist = (ta !== null && tb !== null) ? M.tileDist(st, ta, tb) : 12;
    var relFactor = 0.7 + Math.max(-60, Math.min(60, rel)) / 200;
    var distFactor = Math.max(0.35, Math.min(1, 1 - dist / 40));
    var base = Math.sqrt(Math.max(1, popA * popB)) * 1.2 + cities * 0.9 + (portsA + portsB) * 2.2;
    var faithFactor = (a.religion && b.religion && a.religion === b.religion) ? 1.10 : 1;
    var potential = Math.max(0.1, base * relFactor * distFactor * faithFactor);
    var signed = !!(a.tradeAgreements[b.id] && b.tradeAgreements[a.id]);
    var atWar = (a.wars || []).indexOf(b.id) >= 0 || (b.wars || []).indexOf(a.id) >= 0;
    var embargo = !!(a.tradeEmbargo[b.id] || b.tradeEmbargo[a.id]);
    var active = signed && !atWar && !embargo;
    var rateA = tariffRate(a, b.id), rateB = tariffRate(b, a.id);
    // 0.7.24 水师封锁：被封锁的港口每处令本国贸易额 -8%（封顶 -24%）；双方都被封锁则两边都减
    var blkA = blockadeShare(st, a), blkB = blockadeShare(st, b);
    var volume = active ? potential * Math.max(0.35, 1 - (rateA + rateB) / 200) * (1 - blkA) * (1 - blkB) : 0;
    var powerA = tradePower(st, a), powerB = tradePower(st, b);
    var shareA = powerA / (powerA + powerB) || 0.5;
    var dumpA = active && ((a.tradeDump[b.id] || 0) > st.turn);
    var dumpB = active && ((b.tradeDump[a.id] || 0) > st.turn);
    var monoA = active && ((a.tradeMonopoly[b.id] || 0) > st.turn);
    var monoB = active && ((b.tradeMonopoly[a.id] || 0) > st.turn);
    if (dumpA) shareA += 0.15;
    if (dumpB) shareA -= 0.15;
    if (monoA) shareA += 0.25;
    if (monoB) shareA -= 0.25;
    shareA = Math.max(0.08, Math.min(0.92, shareA));
    var exportsA = volume * shareA, exportsB = volume * (1 - shareA);
    // 0.7.3 加强商贸：贸易金系数 0.14 → 0.24（让经济胜利可达）
    var goldA = active ? (volume * 0.24 + (exportsA - exportsB) * 0.18 + exportsB * rateA * 0.005) : 0;
    var goldB = active ? (volume * 0.24 + (exportsB - exportsA) * 0.18 + exportsA * rateB * 0.005) : 0;
    return {
      aId: a.id, bId: b.id, signed: signed, active: active, atWar: atWar, embargo: embargo,
      potential: potential, volume: volume, exportsA: exportsA, exportsB: exportsB,
      balanceA: exportsA - exportsB, goldA: goldA, goldB: goldB, shareA: shareA,
      tariffA: rateA, tariffB: rateB, dumpA: dumpA, dumpB: dumpB, monoA: monoA, monoB: monoB,
      blockadeA: blkA, blockadeB: blkB,
      relation: rel, distance: dist
    };
  }
  function worldTrade(st) {
    var rows = {};
    st.civs.forEach(function (c) { ensureTrade(c); rows[c.id] = { civId: c.id, exports: 0, imports: 0, volume: 0, balance: 0, gold: 0, activeRoutes: 0, inactiveRoutes: 0, agreements: 0, share: 0 }; });
    var totalExports = 0;
    for (var i = 0; i < st.civs.length; i++) {
      for (var j = i + 1; j < st.civs.length; j++) {
        var a = st.civs[i], b = st.civs[j];
        if (!a.alive || !b.alive) continue;
        var ti = tradeInfo(st, a, b); if (!ti) continue;
        if (ti.signed) { rows[a.id].agreements++; rows[b.id].agreements++; }
        if (!ti.active) { if (ti.signed) { rows[a.id].inactiveRoutes++; rows[b.id].inactiveRoutes++; } continue; }
        rows[a.id].activeRoutes++; rows[b.id].activeRoutes++;
        rows[a.id].exports += ti.exportsA; rows[a.id].imports += ti.exportsB; rows[a.id].volume += ti.volume; rows[a.id].gold += ti.goldA;
        rows[b.id].exports += ti.exportsB; rows[b.id].imports += ti.exportsA; rows[b.id].volume += ti.volume; rows[b.id].gold += ti.goldB;
        totalExports += ti.volume;
      }
    }
    st.civs.forEach(function (c) {
      var r = rows[c.id];
      r.balance = r.exports - r.imports;
      r.share = totalExports > 0 ? r.exports / totalExports * 100 : 0;
    });
    return { rows: rows, totalExports: totalExports };
  }
  function tradeSummary(st, civ) {
    var w = worldTrade(st);
    var r = w.rows[civ.id] || { civId: civ.id, exports: 0, imports: 0, volume: 0, balance: 0, gold: 0, activeRoutes: 0, inactiveRoutes: 0, agreements: 0, share: 0 };
    r.worldExports = w.totalExports;
    return r;
  }
  function tradeWillingness(st, a, b) {
    if (!a || !b || a.id === b.id || !a.alive || !b.alive) return 0;
    ensureTrade(a); ensureTrade(b);
    if ((a.wars || []).indexOf(b.id) >= 0 || (b.wars || []).indexOf(a.id) >= 0) return 0;
    if (a.tradeEmbargo[b.id] || b.tradeEmbargo[a.id]) return 0;
    var rel = tradeRel(st, a, b);
    if (rel < -20) return 0;
    var info = tradeInfo(st, a, b); if (!info) return 0;
    var estVol = info.potential * Math.max(0.35, 1 - (info.tariffA + info.tariffB) / 200);
    var estIncome = estVol * 0.24 + estVol * (2 * info.shareA - 1) * 0.18 + estVol * (1 - info.shareA) * info.tariffA * 0.005;
    var base = 50 + rel * 0.8 + Math.min(20, Math.max(0, estIncome) * 4);
    if ((a.wars || []).length) base -= 8;
    if ((a.gold || 0) < 30) base -= 8;
    return Math.round(R.clamp(base, 0, 100));
  }
  function signTradePair(st, a, b, quiet) {
    if (!a || !b || a.id === b.id || !a.alive || !b.alive) return false;
    ensureTrade(a); ensureTrade(b);
    if ((a.wars || []).indexOf(b.id) >= 0 || (b.wars || []).indexOf(a.id) >= 0) return false;
    if (a.tradeEmbargo[b.id] || b.tradeEmbargo[a.id]) return false;
    a.tradeAgreements[b.id] = true; b.tradeAgreements[a.id] = true;
    a.rel[b.id] = R.clamp((a.rel[b.id] || 0) + 5, -100, 100);
    b.rel[a.id] = R.clamp((b.rel[a.id] || 0) + 5, -100, 100);
    if (!quiet) addLog(st, 'diplo', '【商贸】' + a.name + '与' + b.name + '签订商路协定。', a.id);
    return true;
  }
  function proposeTrade(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b || !a.alive || !b.alive) return { ok: false, msg: '对象不存在' };
    if (a.id === b.id) return { ok: false, msg: '不可与本国通商' };
    ensureTrade(a); ensureTrade(b);
    if (a.tradeAgreements[b.id] && b.tradeAgreements[a.id]) return { ok: false, msg: '两国已有商路协定' };
    if ((a.wars || []).indexOf(b.id) >= 0 || (b.wars || []).indexOf(a.id) >= 0) return { ok: false, msg: '两国交战中，商路不通' };
    if (a.tradeEmbargo[b.id] || b.tradeEmbargo[a.id]) return { ok: false, msg: '两国处于禁运状态，先解除禁运' };
    var will = tradeWillingness(st, b, a);
    if (will < 45) return { ok: false, msg: b.name + '暂无通商意愿（意愿 ' + will + '/100）' };
    signTradePair(st, a, b, false);
    return { ok: true, msg: '与' + b.name + '签订商路协定，关系 +5（对方意愿 ' + will + '/100）' };
  }
  function cancelTrade(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b) return { ok: false, msg: '对象不存在' };
    ensureTrade(a); ensureTrade(b);
    if (!a.tradeAgreements[b.id] && !b.tradeAgreements[a.id]) return { ok: false, msg: '两国没有商路协定' };
    delete a.tradeAgreements[b.id]; delete b.tradeAgreements[a.id];
    a.rel[b.id] = R.clamp((a.rel[b.id] || 0) - 6, -100, 100);
    b.rel[a.id] = R.clamp((b.rel[a.id] || 0) - 6, -100, 100);
    addLog(st, 'diplo', '【商贸】' + a.name + '中止了与' + b.name + '的商路协定。', a.id);
    return { ok: true, msg: '已中止与' + b.name + '的商路协定（关系 -6）' };
  }
  function setTariff(st, civId, target, rate) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b) return { ok: false, msg: '对象不存在' };
    ensureTrade(a);
    var r = Math.round(R.clamp(Number(rate) || 0, 0, 40) / 5) * 5;
    a.tradeTariffs[b.id] = r;
    return { ok: true, msg: '对' + b.name + '的关税调整为 ' + r + '%' };
  }
  function setEmbargo(st, civId, target, on) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b || !a.alive || !b.alive) return { ok: false, msg: '对象不存在' };
    ensureTrade(a); ensureTrade(b);
    if (on) {
      a.tradeEmbargo[b.id] = true;
      a.rel[b.id] = R.clamp((a.rel[b.id] || 0) - 12, -100, 100);
      b.rel[a.id] = R.clamp((b.rel[a.id] || 0) - 12, -100, 100);
      addLog(st, 'diplo', '【禁运】' + a.name + '对' + b.name + '实施贸易禁运。', a.id);
    } else {
      delete a.tradeEmbargo[b.id];
      addLog(st, 'diplo', '【商贸】' + a.name + '解除对' + b.name + '的贸易禁运。', a.id);
    }
    return { ok: true, msg: (on ? '已对' + b.name + '实施禁运：商路中断' : '已解除对' + b.name + '的禁运') };
  }
  function tradeDump(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b) return { ok: false, msg: '对象不存在' };
    var ti = tradeInfo(st, a, b);
    if (!ti || !ti.active) return { ok: false, msg: '两国商路未通，无法倾销' };
    if (a.gold < 30) return { ok: false, msg: '国库不足 30 金' };
    ensureTrade(a);
    if ((a.tradeDump[b.id] || 0) > st.turn) return { ok: false, msg: '对该国的低价倾销仍在进行' };
    a.gold -= 30; a.tradeDump[b.id] = st.turn + 3;
    a.rel[b.id] = R.clamp((a.rel[b.id] || 0) - 2, -100, 100);
    b.rel[a.id] = R.clamp((b.rel[a.id] || 0) - 6, -100, 100);
    addLog(st, 'diplo', '【商战】' + a.name + '以低价向' + b.name + '倾销货物，抢占商路份额。', a.id);
    return { ok: true, msg: '开始向' + b.name + '低价倾销（3 年，出口份额 +15%；关系下降）' };
  }
  function tradeMonopoly(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b) return { ok: false, msg: '对象不存在' };
    var ti = tradeInfo(st, a, b);
    if (!ti || !ti.active) return { ok: false, msg: '两国商路未通，无法垄断' };
    if (a.gold < 60) return { ok: false, msg: '国库不足 60 金' };
    ensureTrade(a);
    if ((a.tradeMonopoly[b.id] || 0) > st.turn) return { ok: false, msg: '对该国的市场垄断仍在进行' };
    a.gold -= 60; a.tradeMonopoly[b.id] = st.turn + 5;
    a.rel[b.id] = R.clamp((a.rel[b.id] || 0) - 4, -100, 100);
    b.rel[a.id] = R.clamp((b.rel[a.id] || 0) - 10, -100, 100);
    addLog(st, 'diplo', '【商战】' + a.name + '垄断' + b.name + '市场，强夺商路份额。', a.id);
    return { ok: true, msg: '开始垄断' + b.name + '市场（5 年，出口份额 +25%；关系下降）' };
  }
  function economicRule(st) {
    var base = C.ECONOMIC_VICTORY || { sharePct: 55, holdYears: 5, minSurplus: 0 };
    st.economicRule = st.economicRule || {};
    if (st.economicRule.sharePct === undefined) st.economicRule.sharePct = base.sharePct;
    if (st.economicRule.holdYears === undefined) st.economicRule.holdYears = base.holdYears;
    if (st.economicRule.minSurplus === undefined) st.economicRule.minSurplus = base.minSurplus;
    return st.economicRule;
  }
  function setEconomicRule(st, patch) {
    var r = economicRule(st); patch = patch || {};
    if (patch.sharePct !== undefined) r.sharePct = R.clamp(Number(patch.sharePct) || 0, 40, 60);
    if (patch.holdYears !== undefined) r.holdYears = Math.round(R.clamp(Number(patch.holdYears) || 0, 5, 10));
    if (patch.minSurplus !== undefined) r.minSurplus = Math.max(0, Number(patch.minSurplus) || 0);
    return r;
  }
  function economicConditionsMet(st, civ) {
    var rule = economicRule(st), ts = tradeSummary(st, civ);
    var minRoutes = (C.ECONOMIC_VICTORY && C.ECONOMIC_VICTORY.minRoutes) || 0;
    var minYear = (C.ECONOMIC_VICTORY && C.ECONOMIC_VICTORY.minYear) || 0;
    return (st.year || 0) >= minYear && ts.volume > 0 && ts.activeRoutes >= minRoutes && ts.share >= rule.sharePct && ts.balance > (rule.minSurplus || 0);
  }
  function economicHoldReady(st, civ) {
    return economicConditionsMet(st, civ) && (civ.tradeVictoryHold || 0) >= economicRule(st).holdYears;
  }
  function updateTradeState(st) {
    if (!st) return;
    st.civs.forEach(function (civ) {
      if (!civ.alive) return;
      ensureTrade(civ);
      if (economicConditionsMet(st, civ) && !(civ.id !== st.playerCiv && (st.year || 0) < AI_VICTORY_MIN_YEAR)) civ.tradeVictoryHold = (civ.tradeVictoryHold || 0) + 1;
      else civ.tradeVictoryHold = 0;
    });
  }
  function aiTrade(st, civ) {
    if (!civ || !civ.alive) return;
    ensureTrade(civ);
    var others = st.civs.filter(function (o) { return o.alive && o.id !== civ.id; });
    others.forEach(function (o) {
      ensureTrade(o);
      if ((civ.wars || []).indexOf(o.id) >= 0) { civ.tradeEmbargo[o.id] = true; return; }
      if (civ.tradeEmbargo[o.id] && (civ.rel[o.id] || 0) > -5 && R.chance(st, 0.2)) { delete civ.tradeEmbargo[o.id]; return; }
      if (!civ.tradeEmbargo[o.id] && !o.tradeEmbargo[civ.id] && (civ.rel[o.id] || 0) < -30 && R.chance(st, 0.08)) {
        civ.tradeEmbargo[o.id] = true;
        addLog(st, 'diplo', '【禁运】' + civ.name + '对' + o.name + '实施贸易禁运。', civ.id);
        if (o.id === st.playerCiv || civ.id === st.playerCiv) notify(st, st.playerCiv, '【经贸】' + civ.name + '对' + o.name + '实施贸易禁运。');
        return;
      }
      var rel = civ.rel[o.id] || 0;
      civ.tradeTariffs[o.id] = rel > 30 ? 5 : (rel < -10 ? 25 : 10);
    });
    if (st.turn < 8) return;
    others.forEach(function (o) {
      if (o.id === st.playerCiv) return;
      ensureTrade(o);
      if (civ.tradeAgreements[o.id] && o.tradeAgreements[civ.id]) return;
      if ((civ.wars || []).indexOf(o.id) >= 0 || (o.wars || []).indexOf(civ.id) >= 0) return;
      if (civ.tradeEmbargo[o.id] || o.tradeEmbargo[civ.id]) return;
      // AI 主动缔约最多 2 条，避免所有 AI 两两通商把世界贸易网络铺满；玩家不设此上限
      if (Object.keys(civ.tradeAgreements).length >= 2 || Object.keys(o.tradeAgreements).length >= 2) return;
      if (tradeWillingness(st, civ, o) >= 45 && tradeWillingness(st, o, civ) >= 45) {
        if (signTradePair(st, civ, o, true)) addLog(st, 'diplo', '【商贸】' + civ.name + '与' + o.name + '签订商路协定。', civ.id);
      }
    });
  }

  function civIncome(st, civ) {
    var inc = { goldGross: 0, gold: 0, upkeep: 0, sci: 0, culture: 0, manpower: 0, food: 0 };
    var pop = 0, barracks = 0;
    var mods = getMods(st, civ);
    civ.cities.forEach(function (cid) {
      var city = getCity(st, cid); if (!city) return;
      var y = cityYields(st, civ, city, mods);
      inc.goldGross += y.gold + (city.kind === 'town' ? y.prod * townConv(city) : 0);
      inc.sci += y.sci; inc.culture += y.culture; inc.food += y.netFood;
      pop += city.pop; barracks += y.localManpower;
    });
    var upkeep = 0, fieldDivs = 0;
    st.armies.forEach(function (a) {
      if (a.owner !== civ.id) return;
      a.divisions.forEach(function (d) {
        var tpl = getTemplate(st, d.tpl); if (!tpl) return;
        fieldDivs++;
        upkeep += LC.deriveTemplate(tpl.comp).upkeep;
      });
    });
    upkeep += (civ.navy || 0) * 0.5;
    // 0.4.3 军饷随军队规模递增：全国军团超过 20 队后，每多 1 队全军军饷 +0.8%（封顶 ×2）
    var upMult = 1 + Math.min(1, Math.max(0, fieldDivs - 20) * 0.008);
    upkeep = Math.round(upkeep * upMult * 10) / 10;
    inc.upkeep = upkeep;
    inc.fieldDivs = fieldDivs;
    inc.upkeepMult = upMult;
    inc.gold = inc.goldGross - upkeep;
    inc.manpower = (1 + pop * 0.3 + barracks) * (1 + mods.manpowerPct);
    // 朝臣任务：金/科研/文化/人力直接计入年度收入；其余（督造、稳定、威望、外交）在结算时处理
    var te = taskYield(st, civ);
    inc.goldGross += te.gold; inc.gold += te.gold;
    inc.sci += te.sci; inc.culture += te.culture; inc.manpower += te.manpower;
    var trade = tradeSummary(st, civ);
    inc.trade = trade; inc.tradeIncome = trade.gold;
    inc.goldGross += trade.gold; inc.gold += trade.gold;
    inc.faith = civTempleCount(st, civ) * 2;
    return inc;
  }
  function claimTiles(st, city, radius) {
    var c = st.tiles[city.tile];
    for (var i = 0; i < st.tiles.length; i++) {
      var t = st.tiles[i];
      if (t.owner === null && M.distQR(c.q, c.r, t.q, t.r) <= radius) {
        t.owner = city.owner; t.cityId = city.id;
        if (city.tiles.indexOf(i) < 0) city.tiles.push(i);
      }
    }
    if (radius > city.claimRadius) city.claimRadius = radius;
  }
  function createCity(st, civ, tileIdx, pop, opts) {
    opts = opts || {};
    var t = st.tiles[tileIdx];
    var city = {
      id: nid(st, 'city'), name: opts.name || genCityName(st), owner: civ.id, tile: tileIdx, pop: pop,
      capital: !!opts.capital, maxHp: 100 + pop * 10, hp: 0, foodStock: 0, prodStock: 0,
      buildings: [], queue: [], tiles: [], claimRadius: 0, foundedTurn: st.turn, governorId: null,
      kind: opts.kind === 'town' ? 'town' : 'city', spec: null
    };
    city.hp = city.maxHp;
    st.cities.push(city);
    var oldCityId = t.cityId;
    t.cityId = city.id;
    if (city.tiles.indexOf(tileIdx) < 0) {
      city.tiles.push(tileIdx);
      if (oldCityId) { var oldCity = getCity(st, oldCityId); if (oldCity) oldCity.tiles = oldCity.tiles.filter(function (x) { return x !== tileIdx; }); }
    }
    claimTiles(st, city, 2);
    civ.cities.push(city.id);
    if (opts.kind !== 'town' && (opts.capital || !civ.capitalCityId)) { civ.capitalCityId = city.id; city.capital = true; }
    if (st.provinces) attachProvince(st, city);
    return city;
  }
  function canFoundCity(st, civId, tileIdx, opts) {
    var t = st.tiles[tileIdx]; if (!t) return false;
    var ter = C.TERRAIN[t.terrain];
    if (!ter.settle || !ter.pass) return false;
    // 0.7.16 奇观占格：已建成奇观或已被奇观营造预约的格子不可建城/镇
    if (t.wonder || wonderTileReserved(st, tileIdx)) return false;
    var isTown = !!(opts && opts.kind === 'town');
    if (isTown) {
      if (cityCenterAt(st, tileIdx)) return false;
      if (t.owner !== null && t.owner !== civId) return false;
    } else {
      if (t.cityId) return false;
      if (t.owner !== null) return false;
    }
    for (var i = 0; i < st.cities.length; i++) {
      var c = st.cities[i];
      var d = M.tileDist(st, tileIdx, c.tile);
      if (isTown ? d < 2 : d <= 2) return false;
    }
    return true;
  }
  // ---------- 军队 ----------
  function newArmy(st, owner, tileIdx, opts) {
    opts = opts || {};
    var a = { id: nid(st, 'army'), owner: owner, tile: tileIdx, divisions: [], settler: !!opts.settler, engineer: !!opts.engineer, fleet: !!opts.fleet, cargo: null, mp: 0, leaderId: null, xp: 0, level: 1, lifespan: opts.lifespan || null, org: 100, morale: 100, defTactic: 'steady', defFormation: null };
    st.armies.push(a);
    a.mp = maxArmyMP(st, a);
    return a;
  }
  function removeArmy(st, army) {
    var idx = st.armies.indexOf(army);
    if (idx >= 0) st.armies.splice(idx, 1);
    if (army.leaderId) {
      var ch = getChar(st, army.leaderId);
      if (ch && ch.armyId === army.id) ch.armyId = null;
      army.leaderId = null;
    }
  }
  // ---------- 军力计算（地形/兵种克制/主将/骑军机动/渡河）----------
  function compOf(st, army) {
    var c = {};
    if (!army) return c;
    army.divisions.forEach(function (d) {
      var tpl = getTemplate(st, d.tpl); if (!tpl) return;
      var f = Math.max(0, d.strength) / 100;
      ALL_UNIT_ORDER.forEach(function (u) { if (tpl.comp[u]) c[u] = (c[u] || 0) + tpl.comp[u] * f; });
    });
    return c;
  }
  // 0.7.23 预估用：按候选主将/编制生成临时军团副本（纯计算，不改实际部队与存档）
  // opts 可含 leaderId（含 null＝无主将）与 templateId（全军各队按该编制配比估算）
  function estimateArmyVariant(army, opts) {
    if (!army || !opts) return army;
    var a = {};
    Object.keys(army).forEach(function (k) { a[k] = army[k]; });
    if (Object.prototype.hasOwnProperty.call(opts, 'leaderId')) a.leaderId = opts.leaderId;
    if (opts.templateId !== undefined && opts.templateId !== null) {
      a.divisions = (army.divisions || []).map(function (d) {
        var nd = {};
        Object.keys(d).forEach(function (k) { nd[k] = d[k]; });
        nd.tpl = opts.templateId;
        return nd;
      });
    }
    return a;
  }
  function addComp(target, source) { ALL_UNIT_ORDER.forEach(function (u) { if (source[u]) target[u] = (target[u] || 0) + source[u]; }); return target; }
  function counterFactor(u, enemyComp) {
    if (!enemyComp) return 1;
    var tot = 0, sum = 0;
    C.UNIT_ORDER.forEach(function (v) {
      var w = enemyComp[v] || 0; if (!w) return;
      tot += w; sum += w * ((C.COUNTER[u] && C.COUNTER[u][v]) || 1);
    });
    return tot > 0 ? sum / tot : 1;
  }
  function cavShareOf(st, army) {
    var comp = compOf(st, army), tot = 0, cav = 0;
    C.UNIT_ORDER.forEach(function (u) { var w = comp[u] || 0; tot += w; if (u === 'cavalry') cav += w; });
    return tot > 0 ? cav / tot : 0;
  }
  function maxArmyMP(st, army) {
    if (army.settler) return 3;
    var slowest = 99;
    army.divisions.forEach(function (d) {
      var tpl = getTemplate(st, d.tpl); if (!tpl) return;
      var stt = LC.deriveTemplate(tpl.comp); if (stt.move < slowest) slowest = stt.move;
    });
    if (slowest === 99) slowest = 3;
    if (army.fleet) return slowest;
    // 骑兵占比提供额外行军力：纯骑 +2，混编按比例 +1/+2
    return slowest + Math.round(cavShareOf(st, army) * 2);
  }
  function riverBetween(st, a, b) {
    if (!st.riverEdges) return 0;
    return st.riverEdges[M.edgeKey(a, b)] || 0;
  }
  // ---------- 0.6.1 战争经营层（B 档）：组织度/士气、补给、ZoC、战线 ----------
  function ensureWarState(army) {
    if (!army) return army;
    if (typeof army.org !== 'number' || !isFinite(army.org)) army.org = 100;
    if (typeof army.morale !== 'number' || !isFinite(army.morale)) army.morale = 100;
    return army;
  }
  // 0.7.24 补给线路：沿补给线（不是直线距离）走到最近本国城市的「有效距离」。
  // 每格基础 1；驰道 0.5；渡口、已架桥的河边 0.5；粮仓城补给半径 +1；临海港口给水师 +1。
  // 本国领土满补半径 7、境外 5；超出后 5 格内「紧张」，再远「断绝」。无路可达按断绝。
  function armySupplyInfo(st, army) {
    ensureWarState(army);
    if (army.settler || army.engineer) return { level: 1, dist: 0, own: true, label: '本部', range: 0 };
    var civ = getCiv(st, army.owner);
    if (!civ) return { level: 1, dist: 0, own: false, label: '充足', range: 0 };
    var startTile = st.tiles[army.tile];
    var own = !!(startTile && startTile.owner === civ.id);
    var baseFull = own ? 7 : 5;
    var cityByTile = {};
    (civ.cities || []).forEach(function (cid) { var c = getCity(st, cid); if (c) cityByTile[c.tile] = c; });
    var maxCost = baseFull + 2 + 5 + 1e-9; // 满补（含粮仓/港口最多 +2）+ 紧张区 5 格
    // 边权只有 0.5 / 1 / 2 → 用「半格」为单位的桶队列（Dijkstra），避免每次调用排序
    var dist = {};
    var NMAX = Math.round(maxCost * 2);
    var buckets = [];
    for (var bi = 0; bi <= NMAX; bi++) buckets.push([]);
    buckets[0].push(army.tile);
    dist[army.tile] = 0;
    var bestLevel = 0, bestDist = 99, bestRange = baseFull;
    for (var bc = 0; bc <= NMAX; bc++) {
      var bucket = buckets[bc];
      while (bucket.length) {
        var u = bucket.pop();
        var du = bc / 2;
        if (du > (dist[u] === undefined ? 1e9 : dist[u]) + 1e-9) continue;
        if (army.fleet) {
          // 水师：停靠己方港口城邻格即可补给；港口 +1、粮仓再 +1
          var fnbs = M.neighborsOfTile(st, u);
          for (var fj = 0; fj < fnbs.length; fj++) {
            var fcity = cityByTile[fnbs[fj]];
            if (!fcity || (fcity.buildings || []).indexOf('port') < 0) continue;
            var ffull = baseFull + ((fcity.buildings || []).indexOf('granary') >= 0 ? 1 : 0) + 1;
            var fdist = du + 0.5;
            var flvl = fdist <= ffull + 1e-9 ? 1 : (fdist <= ffull + 5 + 1e-9 ? 0.5 : 0);
            if (flvl > bestLevel || (flvl === bestLevel && fdist < bestDist)) { bestLevel = flvl; bestDist = fdist; bestRange = ffull; }
          }
        }
        var cobj = cityByTile[u];
        if (cobj) {
          var full = baseFull + ((cobj.buildings || []).indexOf('granary') >= 0 ? 1 : 0) + (army.fleet && (cobj.buildings || []).indexOf('port') >= 0 ? 1 : 0);
          var lvl = du <= full + 1e-9 ? 1 : (du <= full + 5 + 1e-9 ? 0.5 : 0);
          if (lvl > bestLevel || (lvl === bestLevel && du < bestDist)) { bestLevel = lvl; bestDist = du; bestRange = full; }
        }
        var nbs = M.neighborsOfTile(st, u);
        for (var i = 0; i < nbs.length; i++) {
          var v = nbs[i], vt = st.tiles[v];
          if (!vt) continue;
          var step;
          if (army.fleet) {
            if (vt.terrain !== 'coast' && vt.terrain !== 'ocean' && vt.terrain !== 'river') continue;
            step = vt.terrain === 'ocean' ? 2 : 1;
          } else {
            var terV = C.TERRAIN[vt.terrain];
            var riverOk = vt.terrain === 'river' && (vt.feature === 'ford' || (vt.bridge !== undefined && vt.bridge === civ.id));
            if (!terV || (!terV.pass && !riverOk)) continue;
            step = vt.road ? 0.5 : 1;
            if (isFord(st, v) || hasBridge(st, u, v)) step = Math.min(step, 0.5);
          }
          var nd = du + step;
          if (nd > maxCost + 1e-9) continue;
          if (dist[v] === undefined || nd < dist[v] - 1e-9) { dist[v] = nd; buckets[bc + Math.round(step * 2)].push(v); }
        }
      }
    }
    var level = bestLevel, distOut = bestDist === 99 ? 99 : Math.round(bestDist * 10) / 10;
    if (bestLevel === 0 && bestDist === 99) distOut = 99;
    return { level: level, dist: distOut, own: own, label: level === 1 ? '充足' : (level === 0.5 ? '紧张' : '断绝'), range: bestRange };
  }
  // ---------- 0.7.24 防守方略（常设，被进攻时生效） ----------
  var DEF_STANCES = {
    steady:  { id: 'steady',  name: '稳守', defMul: 1.04, ownLoss: 0.94, foeLoss: 0.96, desc: '防御 +4%，自损 -6%，予敌杀伤 -4%' },
    assault: { id: 'assault', name: '反击', defMul: 0.94, ownLoss: 1.00, foeLoss: 1.10, desc: '防御 -6%，予敌杀伤 +10%' },
    flank:   { id: 'flank',   name: '伏击', defMul: 1.00, ownLoss: 0.96, foeLoss: 1.08, needCav: 0.25, desc: '需骑军占比≥25%；防御不变，自损 -4%，予敌杀伤 +8%' }
  };
  var DEF_STANCE_ORDER = ['steady', 'assault', 'flank'];
  // 0.7.26 B3 战术/学说由科技解锁：包抄需「骑术」；军团常设学说按科技解锁
  function tacticUnlocked(st, civId, tacticId) {
    if (tacticId !== 'flank') return true;
    var c = getCiv(st, civId);
    return !c || (c.techs || []).indexOf('riding') >= 0;
  }
  var DOCTRINES = {
    none:  { id: 'none',  name: '无学说', desc: '不设常设学说', atk: 0, def: 0, siege: 0 },
    arms:  { id: 'arms',  name: '步战操典', tech: 'bronze', desc: '需「青铜铸造」：全军攻 +4%', atk: 0.04, def: 0, siege: 0 },
    horse: { id: 'horse', name: '骑战长策', tech: 'riding', desc: '需「骑术」：全军攻 +5%', atk: 0.05, def: 0, siege: 0 },
    iron:  { id: 'iron',  name: '重甲壁垒', tech: 'iron', desc: '需「铁器」：全军防 +5%', atk: 0, def: 0.05, siege: 0 },
    siege: { id: 'siege', name: '攻城要诀', tech: 'engineering', desc: '需「攻城术」：攻城时攻击 +8%', atk: 0, def: 0, siege: 0.08 }
  };
  var DOCTRINE_ORDER = ['none', 'arms', 'horse', 'iron', 'siege'];
  function docOf(st, army, civ) {
    if (!army || !army.doctrine || army.doctrine === 'none') return null;
    var d = DOCTRINES[army.doctrine]; if (!d) return null;
    if (d.tech && (!civ || (civ.techs || []).indexOf(d.tech) < 0)) return null;
    return d;
  }
  function setDoctrine(st, civId, armyId, docId) {
    var army = getArmy(st, armyId), civ = getCiv(st, civId);
    if (!army || !civ || army.owner !== civId) return { ok: false, msg: '军团不存在' };
    if (army.settler || army.engineer) return { ok: false, msg: '此部队不作战' };
    var d = DOCTRINES[docId]; if (!d) return { ok: false, msg: '无此学说' };
    if (d.tech && (civ.techs || []).indexOf(d.tech) < 0) return { ok: false, msg: '「' + d.name + '」需先研究「' + (C.TECH_BY_ID[d.tech] ? C.TECH_BY_ID[d.tech].name : d.tech) + '」' };
    army.doctrine = docId;
    return { ok: true, msg: '军团学说：' + d.name };
  }
  function defStanceOf(st, army) {
    if (!army) return DEF_STANCES.steady;
    var s = DEF_STANCES[army.defTactic] || DEF_STANCES.steady;
    if (s.needCav && cavShareOf(st, army) < s.needCav) s = DEF_STANCES.steady;
    return s;
  }
  function defFormationOf(st, army) {
    if (!army || !army.defFormation) return null;
    return (C.FORMATION_BY_ID && C.FORMATION_BY_ID[army.defFormation]) || null;
  }
  function setDefenseOrders(st, civId, armyId, tacticId, formationId) {
    var army = getArmy(st, armyId);
    if (!army || army.owner !== civId) return { ok: false, msg: '军团不存在' };
    if (army.settler || army.engineer) return { ok: false, msg: '此部队不作战' };
    if (tacticId !== undefined && tacticId !== null && tacticId !== '') {
      var s = DEF_STANCES[tacticId];
      if (!s) return { ok: false, msg: '无此防守方略' };
      if (s.needCav && cavShareOf(st, army) < s.needCav) return { ok: false, msg: '「' + s.name + '」需骑军占比≥' + Math.round(s.needCav * 100) + '%（现 ' + Math.round(cavShareOf(st, army) * 100) + '%）' };
      army.defTactic = tacticId;
    }
    if (formationId !== undefined) {
      if (formationId === '' || formationId === null) army.defFormation = null;
      else if (!C.FORMATION_BY_ID || !C.FORMATION_BY_ID[formationId]) return { ok: false, msg: '无此阵型' };
      else army.defFormation = formationId;
    }
    var curS = defStanceOf(st, army), curF = defFormationOf(st, army);
    return { ok: true, msg: '防守方略：' + curS.name + ' · 阵型 ' + (curF ? curF.name : '无') };
  }
  // ---------- 0.7.24 水师封锁 / 破交 ----------
  function fleetWarshipCount(st, fleet) {
    if (!fleet || !fleet.fleet || !fleet.divisions) return 0;
    var n = 0;
    fleet.divisions.forEach(function (d) { var tpl = getTemplate(st, d.tpl); if (tpl && tpl.comp && tpl.comp.warship) n += tpl.comp.warship; });
    return n;
  }
  function fleetAdjacentToCity(st, city, tileIdx) {
    var tt = st.tiles[tileIdx];
    if (!tt || (tt.terrain !== 'coast' && tt.terrain !== 'ocean')) return false;
    if (M.neighborsOfTile(st, city.tile).indexOf(tileIdx) >= 0) return true;
    return (city.tiles || []).indexOf(tileIdx) >= 0;
  }
  function cityBlockadedBy(st, city) {
    if (!city || (city.buildings || []).indexOf('port') < 0) return null;
    if (!cityHasCoast(st, city)) return null;
    for (var i = 0; i < st.armies.length; i++) {
      var a = st.armies[i];
      if (!a.fleet || a.owner < 0 || a.owner === city.owner) continue;
      if (fleetWarshipCount(st, a) <= 0) continue;
      if (!isWar(st, a.owner, city.owner)) continue;
      if (fleetAdjacentToCity(st, city, a.tile)) return a;
    }
    return null;
  }
  function blockadedPorts(st, civ) {
    var out = [];
    if (!civ || !civ.alive) return out;
    (civ.cities || []).forEach(function (cid) {
      var c = getCity(st, cid); if (!c) return;
      var a = cityBlockadedBy(st, c);
      if (a) out.push({ cityId: c.id, cityName: c.name, byCiv: a.owner, fleetId: a.id });
    });
    return out;
  }
  function blockadeShare(st, civ) {
    var n = blockadedPorts(st, civ).length;
    return Math.min(0.24, n * 0.08);
  }
  function fleetBlockadeInfo(st, fleet) {
    var ports = [];
    if (fleet && fleet.fleet && fleet.owner >= 0 && fleetWarshipCount(st, fleet) > 0) {
      (st.cities || []).forEach(function (c) {
        if (!c || c.owner === fleet.owner || !isWar(st, fleet.owner, c.owner)) return;
        if ((c.buildings || []).indexOf('port') < 0 || !cityHasCoast(st, c)) return;
        if (!fleetAdjacentToCity(st, c, fleet.tile)) return;
        ports.push({ cityId: c.id, cityName: c.name, civId: c.owner, civName: civName(st, c.owner) });
      });
    }
    return { ports: ports, sharePerPort: 0.08, maxShare: 0.24, atWar: fleet ? ((getCiv(st, fleet.owner) || {}).wars || []).length > 0 : false };
  }
  function tileOnFrontline(st, civId, tileIdx) {
    var civ = getCiv(st, civId); if (!civ) return false;
    var wars = civ.wars || []; if (!wars.length) return false;
    var ti = (tileIdx === undefined || tileIdx === null) ? -1 : tileIdx; if (ti < 0) return false;
    var nbs = M.neighborsOfTile(st, ti);
    for (var k = 0; k < nbs.length; k++) {
      var nt = st.tiles[nbs[k]];
      if (nt && nt.owner !== null && nt.owner !== undefined && wars.indexOf(nt.owner) >= 0) return true;
    }
    for (var i = 0; i < st.armies.length; i++) {
      var a = st.armies[i];
      if (a.owner >= 0 && wars.indexOf(a.owner) >= 0 && a.divisions.length && M.tileDist(st, a.tile, ti) === 1) return true;
    }
    return false;
  }
  function frontTiles(st, civId) {
    var out = {};
    var civ = getCiv(st, civId); if (!civ) return out;
    var wars = civ.wars || []; if (!wars.length) return out;
    for (var i = 0; i < st.tiles.length; i++) {
      var t = st.tiles[i]; if (!t || t.owner !== civId) continue;
      if (tileOnFrontline(st, civId, i)) out[i] = 1;
    }
    return out;
  }
  function armyBattleShock(st, army, won) {
    if (!army || !getArmy(st, army.id)) return;
    ensureWarState(army);
    if (won) { army.morale = Math.min(100, army.morale + 8); army.org = Math.max(0, army.org - 10); }
    else { army.morale = Math.max(0, army.morale - 18); army.org = Math.max(0, army.org - 22); }
  }
  // 每年：补给恢复/损耗、组织度与士气增减、驻城休整
  function processArmyWarState(st, civ) {
    if (!civ || !civ.alive) return;
    st.armies.forEach(function (a) {
      if (a.owner !== civ.id) return;
      ensureWarState(a);
      if (a.settler || a.engineer) return;
      var sup = armySupplyInfo(st, a);
      var cc = cityCenterAt(st, a.tile);
      var inCity = !!(cc && cc.owner === civ.id);
      var orgD = sup.level === 1 ? 6 : (sup.level === 0.5 ? 1 : -8);
      var morD = sup.level === 1 ? 3 : (sup.level === 0.5 ? -1 : -8);
      if (inCity) { orgD += 8; morD += 5; }
      else if (sup.own) { orgD += 2; morD += 1; }
      if (civ.stockShort && civ.stockShort.grain) morD -= 6;
      a.org = Math.max(0, Math.min(100, a.org + orgD));
      a.morale = Math.max(0, Math.min(100, a.morale + morD));
      if (sup.level === 0) a.divisions.forEach(function (d) { d.strength = Math.max(5, d.strength - 4); });
      else if (sup.level === 0.5) a.divisions.forEach(function (d) { d.strength = Math.max(5, d.strength - 1); });
    });
  }
  function isFord(st, idx) { return !!(st.tiles[idx] && st.tiles[idx].feature === 'ford'); }
  function hasBridge(st, a, b) { return !!(st.bridgeEdges && st.bridgeEdges[M.edgeKey(a, b)]); }
  // ---------- 0.6.3 省：数据结构与默认分组（0.7.1 起从数据升级为可玩系统） ----------
  function newProvinceObject(st, pid, name, capitalCityId, cityIds, owner) {
    return {
      id: pid, name: name, capitalCityId: capitalCityId, cityIds: cityIds, owner: owner,
      governorId: null, development: 0, adminLevel: 1, corruption: 0, unrest: 0,
      taxRate: 1, grainRatio: null, projects: {}
    };
  }
  function ensureProvinceState(st) {
    if (!st.provinces) st.provinces = [];
    st.provinces.forEach(function (p) {
      if (p.governorId === undefined) p.governorId = null;
      if (typeof p.development !== 'number' || !isFinite(p.development)) p.development = 0;
      if (typeof p.adminLevel !== 'number' || !isFinite(p.adminLevel)) p.adminLevel = 1;
      if (typeof p.corruption !== 'number' || !isFinite(p.corruption)) p.corruption = 0;
      if (typeof p.unrest !== 'number' || !isFinite(p.unrest)) p.unrest = 0;
      if (typeof p.taxRate !== 'number' || !isFinite(p.taxRate)) p.taxRate = 1;
      if (p.grainRatio === undefined) p.grainRatio = null;
      if (!p.projects || typeof p.projects !== 'object') p.projects = {};
    });
    return st;
  }
  function getProvince(st, id) {
    if (!st || !st.provinces || !id) return null;
    for (var i = 0; i < st.provinces.length; i++) if (st.provinces[i].id === id) return st.provinces[i];
    return null;
  }
  function provinceOfCity(st, city) {
    return (city && city.provinceId) ? getProvince(st, city.provinceId) : null;
  }
  function provinceGovernor(st, prov) {
    if (!prov || !prov.governorId) return null;
    var g = getChar(st, prov.governorId);
    if (!g || !g.alive || g.prisonerOf || g.civId !== prov.owner || g.governsProv !== prov.id) return null;
    return g;
  }
  // 省修正：发展度 +（最高 +50%）、腐败 −（最高 −35%）、叛乱 −（最高 −40%）、税率；总督治国/智谋/魅力加成
  function provinceEffective(st, prov) {
    if (!prov) return null;
    var gov = provinceGovernor(st, prov);
    var gs = gov ? charWorkStats(st, gov) : null;
    var devMult = 1 + Math.min(0.50, (prov.development || 0) * 0.005);
    var corpMult = 1 - Math.min(0.35, (prov.corruption || 0) * 0.0035);
    var unrestMult = 1 - Math.min(0.40, (prov.unrest || 0) * 0.004);
    var taxMult = prov.taxRate || 1;
    return { gov: gov, gs: gs, devMult: devMult, corpMult: corpMult, unrestMult: unrestMult, taxMult: taxMult };
  }
  // 0.7.24 地方兵源与粮秣：省的发展/行政/总督/腐败/民怨 → 征募折扣与驻军口粮分担（默认自动生效，不增加操作）
  function provinceMilitaryInfo(st, prov) {
    if (!prov) return { goldOff: 0, mpOff: 0, grainRate: 0, granaryCities: 0 };
    var dev = Math.max(0, Math.min(100, prov.development || 0));
    var admin = Math.max(1, Math.min(5, prov.adminLevel || 1));
    var corr = Math.max(0, Math.min(100, prov.corruption || 0));
    var unr = Math.max(0, Math.min(100, prov.unrest || 0));
    var gov = provinceGovernor(st, prov);
    var gs = gov ? charWorkStats(st, gov) : null;
    var health = (1 - corr / 200) * (1 - unr / 200);
    var mpOff = Math.max(0, (admin - 1) * 0.025 + dev * 0.0015 + (gs ? gs.stewardship * 0.004 : 0)) * health;
    var goldOff = Math.max(0, (admin - 1) * 0.012 + dev * 0.0008 + (gs ? gs.stewardship * 0.003 : 0)) * health;
    mpOff = Math.min(0.25, mpOff); goldOff = Math.min(0.15, goldOff);
    var granaryCities = 0;
    (prov.cityIds || []).forEach(function (cid) { var c = getCity(st, cid); if (c && c.owner === prov.owner && (c.buildings || []).indexOf('granary') >= 0) granaryCities++; });
    var grainRate = Math.max(0, (granaryCities > 0 ? 0.12 + Math.min(0.08, (granaryCities - 1) * 0.02) : 0) + dev * 0.0015 + (admin - 1) * 0.02 + (gs ? gs.stewardship * 0.004 : 0)) * health;
    if (prov.projects && prov.projects.silo) grainRate += 0.08;
    grainRate = Math.min(0.45, grainRate);
    return { goldOff: goldOff, mpOff: mpOff, grainRate: grainRate, granaryCities: granaryCities };
  }
  function recruitCostInfo(st, civ, city, tpl) {
    var t = tpl && tpl.comp ? LC.deriveTemplate(tpl.comp) : tpl;
    if (!t) return null;
    var prov = (city && city.provinceId) ? getProvince(st, city.provinceId) : null;
    var mi = provinceMilitaryInfo(st, prov);
    var gold = Math.round(t.gold * (1 - mi.goldOff) * 10) / 10;
    var mp = Math.round(t.manpower * (1 - mi.mpOff));
    return { gold: gold, manpower: mp, baseGold: t.gold, baseManpower: t.manpower, prod: t.prod, goldOff: mi.goldOff, mpOff: mi.mpOff, grainRate: mi.grainRate, provName: prov ? prov.name : '' };
  }
  // 驻在本国省内、归属本国的军队：本地粮秣可分担多少比例的口粮
  function armyLocalGrainRate(st, army) {
    if (!army || army.settler || army.engineer || !army.divisions || !army.divisions.length) return 0;
    var t = st.tiles[army.tile];
    if (!t || t.owner !== army.owner) return 0;
    var pid = provinceIdOfTile(st, army.tile);
    var prov = pid ? getProvince(st, pid) : null;
    if (!prov || prov.owner !== army.owner) return 0;
    return provinceMilitaryInfo(st, prov).grainRate;
  }
  function attachProvince(st, city) {
    if (!st.provinces) st.provinces = [];
    var civ = getCiv(st, city.owner); if (!civ) return;
    if (city.kind !== 'town') {
      st.provinceSeq = (st.provinceSeq || 0) + 1;
      var pid = 'prov' + st.provinceSeq;
      var prov = newProvinceObject(st, pid, city.name + '省', city.id, [city.id], civ.id);
      city.provinceId = pid; st.provinces.push(prov); return;
    }
    var best = null, bd = 999;
    st.provinces.forEach(function (p) { if (p.owner !== civ.id) return; var bc = getCity(st, p.capitalCityId); if (!bc) return; var d = M.tileDist(st, city.tile, bc.tile); if (d < bd) { bd = d; best = p; } });
    if (best) { city.provinceId = best.id; best.cityIds.push(city.id); }
  }
  function provinceIdOfTile(st, tileIdx) {
    var t = st.tiles[tileIdx]; if (!t || !t.cityId) return null;
    var c = getCity(st, t.cityId); return c && c.provinceId ? c.provinceId : null;
  }
  // 重建全部省份：城（非镇）各自成省，镇并入同国最近的省；按省城保留原有经营数据（发展/腐败/总督等）
  function rebuildProvinces(st) {
    var old = st.provinces || [];
    st.provinces = []; st.provinceSeq = st.provinceSeq || 0;
    st.cities.forEach(function (c) { c.provinceId = null; });
    st.cities.forEach(function (c) { if (c.kind !== 'town') attachProvince(st, c); });
    st.cities.forEach(function (c) { if (c.kind === 'town') attachProvince(st, c); });
    var byCap = {};
    old.forEach(function (p) { if (p && p.capitalCityId) byCap[p.capitalCityId] = p; });
    st.provinces.forEach(function (p) {
      var o = byCap[p.capitalCityId]; if (!o) return;
      ['development', 'adminLevel', 'corruption', 'unrest', 'taxRate', 'grainRatio'].forEach(function (k) { if (o[k] !== undefined) p[k] = o[k]; });
      if (o.governorId) { var g = getChar(st, o.governorId); if (g && g.alive && g.civId === p.owner && g.governsProv === o.id) { p.governorId = g.id; g.governsProv = p.id; } }
      (o.cityIds || []).forEach(function (cid) {});
    });
    return ensureProvinceState(st).provinces;
  }
  // 省面板用的汇总
  function provinceDetail(st, prov) {
    var civ = prov ? getCiv(st, prov.owner) : null;
    var cities = (prov.cityIds || []).map(function (cid) { return getCity(st, cid); }).filter(function (c) { return c && c.owner === prov.owner; });
    var pop = 0; cities.forEach(function (c) { pop += c.pop; });
    var pe = provinceEffective(st, prov);
    return { id: prov.id, name: prov.name, owner: prov.owner, capitalCityId: prov.capitalCityId, cities: cities, pop: pop, development: Math.round(prov.development || 0), adminLevel: prov.adminLevel || 1, corruption: Math.round(prov.corruption || 0), unrest: Math.round(prov.unrest || 0), taxRate: prov.taxRate || 1, grainRatio: prov.grainRatio, governor: pe.gov, devMult: pe.devMult, corpMult: pe.corpMult, unrestMult: pe.unrestMult, taxMult: pe.taxMult };
  }
  // 岁末：发展度↑、行政等级、腐败↑、叛乱↑；叛乱爆表 → 民变（叛军出现在省城郊）
  function processProvinces(st) {
    ensureProvinceState(st);
    st.provinces.forEach(function (p) {
      var civ = getCiv(st, p.owner); if (!civ || !civ.alive) return;
      var cities = (p.cityIds || []).map(function (cid) { return getCity(st, cid); }).filter(function (c) { return c && c.owner === p.owner; });
      if (!cities.length) return;
      var pop = 0; cities.forEach(function (c) { pop += c.pop; });
      var gov = provinceGovernor(st, p);
      var gs = gov ? charWorkStats(st, gov) : null;
      p.development = R.clamp((p.development || 0) + 0.6 + pop * 0.025 + (gs ? gs.stewardship * 0.03 : 0) + (p.adminLevel || 1) * 0.1, 0, 100);
      p.adminLevel = Math.max(1, Math.min(5, 1 + Math.floor(p.development / 20)));
      var corrGrow = 0.5 + cities.length * 0.15 + (p.taxRate > 1 ? 0.5 : 0) - (gs ? gs.intrigue * 0.05 : 0) - (p.adminLevel - 1) * 0.25
        + Math.max(0, ((civ.cities || []).length - 4)) * 0.12 // 0.7.25 B8 帝国治理成本：城多则吏治更难
        - ((p.projects && p.projects.silo) ? 0.2 : 0); // 0.7.31 省仓抑制本省腐败增速
      if (civ.techs.indexOf('bureaucracy') >= 0) corrGrow -= 0.3;
      p.corruption = R.clamp((p.corruption || 0) + corrGrow, 0, 100);
      var unrestGrow = (p.taxRate - 1) * 8 + (civ.stability < 40 ? 1.2 : 0) + (p.corruption > 50 ? 0.8 : 0) - (gs ? gs.martial * 0.06 : 0) - (civ.stability > 65 ? 0.6 : 0) - (p.adminLevel - 1) * 0.2;
      p.unrest = R.clamp((p.unrest || 0) + unrestGrow, 0, 100);
      if (p.unrest >= 100) {
        var cap = getCity(st, p.capitalCityId) || cities[0];
        var spot = -1;
        if (cap) {
          M.neighborsOfTile(st, cap.tile).forEach(function (nb) {
            if (spot >= 0) return;
            var nt = st.tiles[nb];
            if (nt && C.TERRAIN[nt.terrain] && C.TERRAIN[nt.terrain].pass && !cityCenterAt(st, nb) && !armiesAt(st, nb).length) spot = nb;
          });
        }
        if (spot >= 0) {
          var tplId = null;
          for (var tid in st.templates) { var tp = st.templates[tid]; if (tp && tp.ownerId === -1 && tp.name === '叛军') { tplId = tid; break; } }
          if (!tplId) tplId = makeTemplate(st, -1, '叛军', { infantry: 2, archer: 1 });
          var ra = newArmy(st, -1, spot, {});
          ra.divisions.push({ tpl: tplId, strength: 85 });
          ra.divisions.push({ tpl: tplId, strength: 75 });
          ra.mp = maxArmyMP(st, ra); ra.rebel = true;
          addLog(st, 'war', '【民变】' + p.name + '民变四起，叛军啸聚于' + (cap ? cap.name : '') + '近郊！', p.owner);
          notify(st, p.owner, p.name + '民变！叛军已出现在' + (cap ? cap.name : '') + '附近。');
          p.unrest = 45;
        } else p.unrest = 80;
      }
    });
  }
  // ---------- 省的操作接口 ----------
  function setProvinceGovernor(st, civId, provId, charId) {
    var civ = getCiv(st, civId), prov = getProvince(st, provId);
    if (!civ || !civ.alive || !prov || prov.owner !== civ.id) return { ok: false, msg: '无此省' };
    if (!charId) {
      var old = prov.governorId ? getChar(st, prov.governorId) : null;
      if (old && old.governsProv === prov.id) old.governsProv = null;
      prov.governorId = null;
      return { ok: true, msg: '已解除总督' };
    }
    var res = assignChar(st, civ, charId, { type: 'province', id: prov.id });
    if (res && res.ok) return { ok: true, msg: '已任命' + getChar(st, charId).name + '为' + prov.name + '总督' };
    return res || { ok: false, msg: '任命失败' };
  }
  function setProvinceTax(st, civId, provId, rate) {
    var civ = getCiv(st, civId), prov = getProvince(st, provId);
    if (!civ || !civ.alive || !prov || prov.owner !== civ.id) return { ok: false, msg: '无此省' };
    rate = Number(rate);
    if (!isFinite(rate) || rate < 0.8 || rate > 1.2) return { ok: false, msg: '税率只能在 80%~120% 之间' };
    prov.taxRate = Math.round(rate * 10) / 10;
    return { ok: true, msg: prov.name + '税率设为 ' + Math.round(prov.taxRate * 100) + '%' };
  }
  function setProvinceGrain(st, civId, provId, ratio) {
    var civ = getCiv(st, civId), prov = getProvince(st, provId);
    if (!civ || !civ.alive || !prov || prov.owner !== civ.id) return { ok: false, msg: '无此省' };
    if (ratio === '' || ratio === null || ratio === undefined) { prov.grainRatio = null; return { ok: true, msg: prov.name + '军粮比例改回随全国' }; }
    ratio = Number(ratio);
    if (!isFinite(ratio)) return { ok: false, msg: '比例无效' };
    ratio = Math.max(0, Math.min(C.GRAIN_RATIO_MAX || 0.8, Math.round(ratio * 10) / 10));
    prov.grainRatio = ratio;
    return { ok: true, msg: prov.name + '军粮比例设为 ' + Math.round(ratio * 100) + '%' };
  }
  function cleanProvinceCorruption(st, civId, provId) {
    var civ = getCiv(st, civId), prov = getProvince(st, provId);
    if (!civ || !civ.alive || !prov || prov.owner !== civ.id) return { ok: false, msg: '无此省' };
    if (civ.gold < 25) return { ok: false, msg: '国库不足（肃贪需 25 金）' };
    civ.gold -= 25;
    prov.corruption = Math.max(0, (prov.corruption || 0) - 25);
    addLog(st, 'econ', civ.name + '遣使巡查' + prov.name + '，肃清风纪。', civ.id);
    return { ok: true, msg: prov.name + '肃贪完成：腐败 -25（花 25 金）' };
  }
  function queueProvinceDivision(st, civId, provId, tplId) {
    var civ = getCiv(st, civId), prov = getProvince(st, provId);
    if (!civ || !civ.alive || !prov || prov.owner !== civ.id) return { ok: false, msg: '无此省' };
    var tpl = getTemplate(st, tplId); if (!tpl) return { ok: false, msg: '无此编制' };
    var cands = (prov.cityIds || []).map(function (cid) { return getCity(st, cid); })
      .filter(function (c) { return c && c.owner === civ.id && c.kind !== 'town'; })
      .sort(function (a, b) { return a.queue.length - b.queue.length; });
    var lastMsg = '本省无可用之城';
    for (var i = 0; i < cands.length; i++) {
      var res = queueDivision(st, civ, cands[i].id, tplId);
      if (res && res.ok) return { ok: true, msg: '已在' + cands[i].name + '征募 ' + tpl.name };
      if (res && res.msg) lastMsg = res.msg;
    }
    return { ok: false, msg: lastMsg };
  }
  function mergeProvinces(st, civId, fromId, toId) {
    var civ = getCiv(st, civId), from = getProvince(st, fromId), to = getProvince(st, toId);
    if (!civ || !civ.alive || !from || !to || from.id === to.id || from.owner !== civ.id || to.owner !== civ.id) return { ok: false, msg: '并省对象无效' };
    (from.cityIds || []).forEach(function (cid) {
      var c = getCity(st, cid); if (!c) return;
      c.provinceId = to.id; if (to.cityIds.indexOf(cid) < 0) to.cityIds.push(cid);
    });
    if (from.governorId) { var g = getChar(st, from.governorId); if (g && g.governsProv === from.id) g.governsProv = null; }
    st.provinces = st.provinces.filter(function (p) { return p.id !== from.id; });
    return { ok: true, msg: '「' + from.name + '」并入「' + to.name + '」' };
  }
  function splitProvince(st, civId, provId, cityId) {
    var civ = getCiv(st, civId), prov = getProvince(st, provId), city = getCity(st, cityId);
    if (!civ || !civ.alive || !prov || prov.owner !== civ.id) return { ok: false, msg: '无此省' };
    if (!city || city.owner !== civ.id || (prov.cityIds || []).indexOf(city.id) < 0) return { ok: false, msg: '该城不在省内' };
    if (city.id === prov.capitalCityId) return { ok: false, msg: '省城不可拆出（改拆其他城，或先把省城迁走）' };
    prov.cityIds = prov.cityIds.filter(function (x) { return x !== city.id; });
    st.provinceSeq = (st.provinceSeq || 0) + 1;
    var pid = 'prov' + st.provinceSeq;
    var np = newProvinceObject(st, pid, city.name + '省', city.id, [city.id], civ.id);
    city.provinceId = pid; st.provinces.push(np);
    return { ok: true, msg: '已从「' + prov.name + '」拆出「' + np.name + '」' };
  }
  function provinceListOfCiv(st, civId) {
    return (st.provinces || []).filter(function (p) { return p.owner === civId; });
  }
  // 0.7.31 Phase 5 省级工程：每省各建一次，粮/治两线取舍（省水利、省仓）
  var PROVINCE_PROJECTS = {
    water: { id: 'water', name: '省水利', cost: 70, desc: '全省粮产 +6%、人口增长 +4%' },
    silo:  { id: 'silo',  name: '省仓',   cost: 60, desc: '本省驻军口粮再分担 +8%，全省腐败增长 −0.2/年' }
  };
  function buildProvinceProject(st, civId, provId, pid) {
    var civ = getCiv(st, civId), prov = getProvince(st, provId), def = PROVINCE_PROJECTS[pid];
    if (!civ || !civ.alive || !prov || prov.owner !== civ.id) return { ok: false, msg: '无此省' };
    if (!def) return { ok: false, msg: '无此省工程' };
    prov.projects = prov.projects || {};
    if (prov.projects[pid]) return { ok: false, msg: '本省已建成' + def.name };
    if (civ.gold < def.cost) return { ok: false, msg: '国库不足（' + def.name + '需 ' + def.cost + ' 金）' };
    civ.gold -= def.cost; prov.projects[pid] = true;
    addLog(st, 'build', civ.name + '在' + prov.name + '建成「' + def.name + '」：' + def.desc + '。', civ.id);
    notify(st, civ.id, prov.name + '建成「' + def.name + '」。');
    return { ok: true, msg: prov.name + '建成「' + def.name + '」（' + def.cost + ' 金）：' + def.desc };
  }
  function cityHasCoast(st, city) { return city.tiles.some(function (ti) { var tn = st.tiles[ti].terrain; return tn === 'coast' || tn === 'ocean'; }); }
  // 0.7.27 镇做深：镇专精分两级；升格为城时可选保留「专精底色」（弱化版）
  function townSpecLevel(city) { return (city && city.spec) ? Math.max(1, Math.min(2, city.specLevel || 1)) : 0; }
  function townSpecEffect(city) {
    if (!city || !city.spec || city.kind !== 'town') return { food: 0, growth: 0, def: 0, manpower: 0, conv: 0, level: 0 };
    var lvl = townSpecLevel(city);
    if (city.spec === 'agri') return { food: 3 * lvl, growth: 0.30 + 0.15 * (lvl - 1), def: 0, manpower: 0, conv: 0, level: lvl };
    if (city.spec === 'mining') return { food: 0, growth: 0, def: 0, manpower: 0, conv: lvl === 2 ? 0.75 : 0.4, level: lvl };
    if (city.spec === 'trade') return { food: 0, growth: lvl === 2 ? -0.20 : -0.15, def: lvl === 2 ? -0.20 : -0.15, manpower: 0, conv: lvl === 2 ? 0.9 : 0.6, level: lvl };
    if (city.spec === 'fort') return { food: 0, growth: 0, def: lvl === 2 ? 0.55 : 0.35, manpower: lvl === 2 ? 4 : 2, conv: 0, level: lvl };
    return { food: 0, growth: 0, def: 0, manpower: 0, conv: 0, level: lvl };
  }
  function cityRetainedSpecEffect(city) {
    if (!city || city.kind !== 'city' || !city.spec) return null;
    if (city.spec === 'agri') return { foodPct: 0.08, growthPct: 0.06 };
    if (city.spec === 'mining') return { prodPct: 0.08 };
    if (city.spec === 'trade') return { goldPct: 0.08, cityDefPct: -0.05 };
    if (city.spec === 'fort') return { cityDefPct: 0.12, manpowerPct: 0.15 };
    return null;
  }
  function townSpecDesc(city) {
    var e = townSpecEffect(city), nm = city.spec ? (C.TOWN_SPEC_BY_ID[city.spec] || {}).name : '';
    if (!nm) return '';
    if (city.spec === 'agri') return nm + ' Lv.' + e.level + '：粮食 +' + e.food + '、人口增长 +' + Math.round(e.growth * 100) + '%';
    if (city.spec === 'mining') return nm + ' Lv.' + e.level + '：生产折金倍率 ' + Math.round((1 + e.conv) * 100) + '%';
    if (city.spec === 'trade') return nm + ' Lv.' + e.level + '：生产折金倍率 ' + Math.round((1 + e.conv) * 100) + '%；人口增长 ' + Math.round(e.growth * 100) + '%、城防 ' + Math.round(e.def * 100) + '%';
    if (city.spec === 'fort') return nm + ' Lv.' + e.level + '：城防 +' + Math.round(e.def * 100) + '%，每年额外 +' + e.manpower + ' 人力';
    return '';
  }
  function townConv(city) { var e = townSpecEffect(city); return 1 + (e ? e.conv : 0); }
  function taskYield(st, civ) {
    var out = { prodPerCity: 0, gold: 0, sci: 0, culture: 0, manpower: 0, stability: 0, prestige: 0, relationDrift: 0 };
    if (!civ) return out;
    for (var id in st.chars) {
      var ch = st.chars[id];
      if (!ch.alive || ch.civId !== civ.id || !ch.task || ch.prisonerOf) continue;
      var s = charStats(st, ch);
      if (ch.task === 'works') out.prodPerCity += 0.6 + s.stewardship * 0.15;
      else if (ch.task === 'trade') out.gold += 1 + s.stewardship * 0.2;
      else if (ch.task === 'study') { out.sci += 1 + s.intrigue * 0.25; out.culture += 0.5; }
      else if (ch.task === 'pacify') { out.manpower += 1 + s.charisma * 0.2; out.stability += 0.15; }
      else if (ch.task === 'envoys') { out.relationDrift += 0.1 + s.charisma * 0.02; out.prestige += 0.3; }
    }
    return out;
  }
  // 进入某格的移动力消耗；大河无渡口/桥不可通行；浅海需水师（或流寇）；有驰道/桥的格更省行军力
  function stepMoveCost(st, fromIdx, toIdx, civId, fleet) {
    var t = st.tiles[toIdx]; if (!t) return Infinity;
    var ter = C.TERRAIN[t.terrain];
    if (fleet) {
      if (!tileAllowed(st, civId, t, true)) return Infinity;
      return t.terrain === 'ocean' ? 2 : 1;
    }
    var riverStep = false;
    if (!ter.pass) {
      if (t.terrain !== 'river') return Infinity;
      var riverOk = t.feature === 'ford' || (t.bridge !== undefined && t.bridge === civId);
      if (!riverOk) {
        // 0.5.0 / 0.6.3：研究「航海术」后陆军可涉渡大河（整格河格），多耗行动力
        var navc = (civId !== undefined && civId !== null && civId >= 0) ? getCiv(st, civId) : null;
        if (navc && navc.techs && navc.techs.indexOf('navigation') >= 0) riverOk = true;
        else return Infinity;
      }
      riverStep = true;
    }
    var c = t.terrain === 'river' ? 2 : Math.max(1, ter.move || 1);
    if (riverStep && t.feature !== 'ford' && !(t.bridge !== undefined && t.bridge === civId)) c += 1;
    var rv = riverBetween(st, fromIdx, toIdx);
    if (rv) {
      var cross = isFord(st, fromIdx) || isFord(st, toIdx) || hasBridge(st, fromIdx, toIdx);
      if (rv === 2 && !cross) {
        // 0.5.0：研究「航海术」后陆军可涉渡大河（多耗 2 行军力；渡河进攻的减益照旧）
        var lc = (civId !== undefined && civId !== null && civId >= 0) ? getCiv(st, civId) : null;
        if (!(lc && lc.techs && lc.techs.indexOf('navigation') >= 0)) return Infinity;
        c += 2;
      } else if (!cross) c += 1;
    }
    if (t.road) c = Math.max(1, c - 1);
    // 0.6.1 ZoC：进入与敌方野战军团相邻的格，多耗 2 行军力（难以穿越敌军控制区）
    if (civId !== undefined && civId !== null && civId >= 0) {
      var zc = getCiv(st, civId);
      if (zc && zc.wars && zc.wars.length) {
        var zn = M.neighborsOfTile(st, toIdx), inZoc = false;
        for (var zi = 0; zi < zn.length && !inZoc; zi++) {
          for (var zj = 0; zj < st.armies.length; zj++) {
            var za = st.armies[zj];
            if (za.owner >= 0 && za.owner !== civId && zc.wars.indexOf(za.owner) >= 0 && za.tile === zn[zi] && za.divisions.length > 0) { inZoc = true; break; }
          }
        }
        // 0.7.26 B9：ZoC 加价封顶——单步消耗最高 3，MP3 主力总能走上一步
        if (inZoc) c = Math.min(3, c + 2);
      }
    }
    return c;
  }
  // 0.7.23 地形契合：将才最高两项作战属性的地形倾向 × 编制适性占比 + 作战特质，攻防同加，封顶 +12%
  var TERRAIN_FIT_STATS = {
    martial: ['hills', 'pass', 'plateau', 'forest'],
    intrigue: ['forest', 'hills', 'marsh', 'woodland'],
    prowess: ['plains', 'grassland', 'desert', 'desert_plains']
  };
  var TERRAIN_FIT_UNITS = {
    infantry: ['forest', 'hills', 'marsh', 'woodland'],
    archer: ['forest', 'hills', 'plateau', 'woodland'],
    cavalry: ['plains', 'grassland', 'desert', 'desert_plains'],
    heavy: ['pass', 'hills', 'plateau']
  };
  function terrainFitShareOfComp(comp, terrain) {
    var total = 0, fit = 0;
    ALL_UNIT_ORDER.forEach(function (u) {
      var n = comp && comp[u] ? comp[u] : 0;
      total += n;
      if (TERRAIN_FIT_UNITS[u] && TERRAIN_FIT_UNITS[u].indexOf(terrain) >= 0) fit += n;
    });
    return total > 0 ? fit / total : 0;
  }
  function terrainFitInfo(st, army, tileIdx) {
    var out = { pct: 0, share: 0, terrain: '', leaderName: '', mainKey: null, mainVal: 0, mainMatch: false, secondKey: null, secondVal: 0, secondMatch: false, tie: false, trait: false };
    if (!army) return out;
    var ti = (tileIdx === undefined || tileIdx === null) ? army.tile : tileIdx;
    var tile = st.tiles[ti]; if (!tile) return out;
    var terrain = tile.terrain; out.terrain = terrain;
    out.share = terrainFitShareOfComp(compOf(st, army), terrain);
    var ch = army.leaderId ? getChar(st, army.leaderId) : null;
    if (!ch || !ch.alive) return out;
    out.leaderName = ch.name;
    var cs = charStats(st, ch);
    var rows = [
      { key: 'martial', val: cs.martial },
      { key: 'intrigue', val: cs.intrigue },
      { key: 'prowess', val: cs.prowess }
    ];
    rows.sort(function (a, b) { return b.val - a.val; });
    var top = rows.slice(0, 2);
    out.mainKey = top[0].key; out.mainVal = top[0].val; out.mainMatch = TERRAIN_FIT_STATS[top[0].key].indexOf(terrain) >= 0;
    out.secondKey = top[1].key; out.secondVal = top[1].val; out.secondMatch = TERRAIN_FIT_STATS[top[1].key].indexOf(terrain) >= 0;
    out.tie = top[0].val === top[1].val;
    var head = 0;
    if (out.mainMatch) head += top[0].val * 0.01;
    if (out.secondMatch) head += top[1].val * (out.tie ? 0.01 : 0.005);
    out.trait = (ch.traits || []).some(function (tid) {
      var tm = C.TRAITS[tid] && C.TRAITS[tid].mods;
      return !!(tm && (tm.armyAtkPct > 0 || tm.armyDefPct > 0));
    });
    out.pct = (head > 0 && out.share > 0) ? Math.max(0, Math.min(0.12, head * out.share + (out.trait ? 0.02 : 0))) : 0;
    return out;
  }
  function terrainFitTemplate(comp) {
    var out = [];
    if (!comp) return out;
    Object.keys(C.TERRAIN).forEach(function (terr) {
      var share = terrainFitShareOfComp(comp, terr);
      if (share > 0) out.push({ terrain: terr, name: C.TERRAIN[terr].name, share: share });
    });
    out.sort(function (a, b) { return b.share - a.share; });
    return out;
  }
  function powerDetail(st, army, mode, tileIdx, enemyComp, opts) {
    army = estimateArmyVariant(army, opts);
    if (!army || !army.divisions.length) return { total: 0, base: 0, mult: 0, leaderPart: 0, cavMult: 1, riverMult: 1, counterAvg: 1, cavShare: 0, modPct: 0, flankMult: 1 };
    var atk = mode === 'atk';
    var ti = (tileIdx === undefined || tileIdx === null) ? army.tile : tileIdx;
    var tile = st.tiles[ti], ter = C.TERRAIN[tile.terrain];
    var civ = getCiv(st, army.owner);
    var mods = civ ? getMods(st, civ) : modsZero();
    ensureWarState(army);
    var supW = armySupplyInfo(st, army);
    var supplyMult = supW.level === 1 ? 1 : (supW.level === 0.5 ? 0.93 : 0.85);
    var orgMult = 0.75 + 0.25 * Math.max(0, Math.min(100, army.org)) / 100;
    var moraleMult = 0.80 + 0.20 * Math.max(0, Math.min(100, army.morale)) / 100;
    var base = 0, baseRaw = 0, totW = 0, cavW = 0, counterW = 0;
    army.divisions.forEach(function (d) {
      var tpl = getTemplate(st, d.tpl); if (!tpl) return;
      var f = Math.max(0, d.strength) / 100;
      ALL_UNIT_ORDER.forEach(function (u) {
        var n = tpl.comp[u] || 0; if (!n) return;
        var cf = counterFactor(u, enemyComp);
        var def = C.UNIT_TYPES[u];
        baseRaw += (atk ? def.atk : def.def) * n * f;
        base += (atk ? def.atk : def.def) * n * f * cf;
        totW += n * f; counterW += n * f * cf;
        if (u === 'cavalry') cavW += n * f;
      });
    });
    var modPart = atk ? mods.armyAtkPct : mods.armyDefPct;
    var leaderPart = 0, leaderMartialPart = 0, leaderProwessPart = 0, leaderTraitPart = 0, leaderName = '';
    var ch = army.leaderId ? getChar(st, army.leaderId) : null;
    if (ch && ch.alive) {
      var s = charStats(st, ch);
      leaderName = ch.name;
      leaderMartialPart = s.martial * (atk ? 0.015 : 0.012);
      leaderProwessPart = s.prowess * (atk ? 0.006 : 0.004);
      if (!civ || ch.id !== civ.rulerId) {
        ch.traits.forEach(function (tid) {
          var tm = C.TRAITS[tid].mods;
          if (tm) leaderTraitPart += (atk ? (tm.armyAtkPct || 0) : (tm.armyDefPct || 0));
        });
      }
      leaderPart = leaderMartialPart + leaderProwessPart + leaderTraitPart;
    }
    var cavShare = totW > 0 ? cavW / totW : 0;
    var cavMult = 1;
    if (atk && cavShare > 0) {
      if (tile.terrain === 'plains' || tile.terrain === 'grassland' || tile.terrain === 'desert' || tile.terrain === 'desert_plains') cavMult += cavShare * 0.25;
      else if (tile.terrain === 'forest' || tile.terrain === 'hills') cavMult -= cavShare * 0.30;
      else if (tile.terrain === 'pass') cavMult -= cavShare * 0.35;
      else if (tile.terrain === 'tundra') cavMult -= cavShare * 0.10;
    }
    var riverMult = 1;
    if (atk && ti !== army.tile) {
      var rv = riverBetween(st, army.tile, ti);
      if (rv && !isFord(st, army.tile) && !isFord(st, ti) && !hasBridge(st, army.tile, ti)) riverMult = 0.75;
    }
    // 多军团夹击：目标格周围每有一支其他己方战兵军团，+8%（最多 +24%）
    var flankMult = 1;
    if (army.owner >= 0 && tile) {
      var around = M.neighborsOfTile(st, ti), fl = 0;
      for (var fi = 0; fi < st.armies.length; fi++) {
        var fa = st.armies[fi];
        if (fa.id !== army.id && fa.owner === army.owner && !fa.settler && !fa.fleet && around.indexOf(fa.tile) >= 0) fl++;
      }
      flankMult = 1 + Math.min(0.24, fl * 0.08);
    }
    var frontMult = 1, fortMult = 1, navyMult = 1, weatherMult = 1, weatherId = weatherAtTile(st, ti), weatherName = '';
    var mult = Math.max(0.2, 1 + modPart + leaderPart) * cavMult * riverMult * flankMult;
    mult *= supplyMult * orgMult * moraleMult;
    var frontBonus = 0;
    if (!atk && civ && tileOnFrontline(st, civ.id, ti)) { mult *= 1.10; frontBonus = 0.10; frontMult = 1.10; }
    if (!atk && tile.improvement === 'fort') { mult *= 1.15; fortMult = 1.15; }
    // 水师：在浅海作战（攻守）时每船 +5%，最多 +25%
    if (tile.terrain === 'coast' && civ && (civ.navy || 0) > 0) { navyMult = 1 + Math.min(0.25, civ.navy * 0.05); mult *= navyMult; }
    var armyLv = army.level || 1; var levelPct = Math.min(0.20, (armyLv - 1) * 0.05);
    mult *= 1 + levelPct;
    var wtP = C.WEATHER_BY_ID[weatherId];
    if (wtP) {
      weatherName = wtP.name;
      if (atk) {
        if (wtP.atkPct) weatherMult *= 1 + wtP.atkPct;
        if (wtP.cavPct) weatherMult *= 1 + wtP.cavPct * cavShare;
      } else if (wtP.defPct) {
        weatherMult *= 1 + wtP.defPct;
      }
      mult *= weatherMult;
    }
    var tf = terrainFitInfo(st, army, ti);
    mult *= (1 + tf.pct);
    // 0.7.26 B3 军团学说（科技解锁，常设）：攻/防按学说加成
    var doc = docOf(st, army, civ);
    var docPct = doc ? (atk ? (doc.atk || 0) : (doc.def || 0)) : 0;
    mult *= 1 + docPct;
    return {
      total: base * mult, base: base, baseRaw: baseRaw, mult: mult, modPart: modPart, leaderPart: leaderPart,
      leaderName: leaderName, leaderMartialPart: leaderMartialPart, leaderProwessPart: leaderProwessPart, leaderTraitPart: leaderTraitPart,
      cavMult: cavMult, riverMult: riverMult, counterAvg: totW > 0 ? counterW / totW : 1, cavShare: cavShare, modPct: modPart, flankMult: flankMult, levelPct: levelPct,
      supply: supW.level, supplyLabel: supW.label, supplyMult: supplyMult, orgMult: orgMult, moraleMult: moraleMult,
      org: army.org, morale: army.morale, frontBonus: frontBonus, frontMult: frontMult, fortMult: fortMult, navyMult: navyMult,
      weatherMult: weatherMult, weatherId: weatherId, weatherName: weatherName,
      terrainFitPct: tf.pct, terrainFit: tf, docPct: docPct
    };
  }
  function armyPower(st, army, mode, tileIdx, enemyComp) {
    if (!army || !army.divisions.length) return 0;
    return powerDetail(st, army, mode, tileIdx, enemyComp).total;
  }
  function armyName(st, army) {
    var ch = army.leaderId ? getChar(st, army.leaderId) : null;
    if (army.fleet) return ch ? ch.name + '水师' : (army.owner === -1 ? '海寇' : civName(st, army.owner) + '水师');
    return ch ? ch.name + '部' : (army.engineer ? '工程队' : (army.settler ? '拓荒队' : civName(st, army.owner) + '军'));
  }
  function armiesAt(st, tileIdx) {
    var out = [];
    for (var i = 0; i < st.armies.length; i++) if (st.armies[i].tile === tileIdx) out.push(st.armies[i]);
    return out;
  }
  function civMilitaryPower(st, civ) {
    if (!civ) return 0;
    var p = 0;
    st.armies.forEach(function (a) { if (a.owner === civ.id) p += armyPower(st, a, 'atk') + armyPower(st, a, 'def'); });
    return p;
  }
  function cityDefense(st, civ, city, enemyComp) {
    var mods = getMods(st, civ);
    var localPct = 0;
    city.buildings.forEach(function (bid) { var b = C.BUILDING_BY_ID[bid]; if (b && b.effects.cityDefPct) localPct += b.effects.cityDefPct; });
    var govD = city.governorId ? getChar(st, city.governorId) : null;
    if (govD && govD.alive && govD.civId === civ.id && govD.governs === city.id && !govD.prisonerOf) localPct += charWorkStats(st, govD).martial * 0.012;
    if (city.kind === 'town' && city.spec) localPct += townSpecEffect(city).def;
    var rse = cityRetainedSpecEffect(city);
    if (rse && rse.cityDefPct) localPct += rse.cityDefPct;
    var roleDef = cityRoleInfo(st, city);
    if (roleDef && roleDef.mods && roleDef.mods.cityDefPct) localPct += roleDef.mods.cityDefPct;
    var ter = C.TERRAIN[st.tiles[city.tile].terrain];
    localPct += (ter.def || 0) / 100 * 0.5;
    var navyDef = cityHasCoast(st, city) ? Math.min(0.15, (civ.navy || 0) * 0.03) : 0;
    var intrinsic = (10 + city.pop * 2.5) * (1 + mods.cityDefPct + localPct + navyDef + (mods.armyDefPct || 0) * 0.5);
    var totalArmy = 0, list = [];
    var defComp = {};
    st.armies.forEach(function (a) {
      if (a.tile === city.tile && a.owner === city.owner && !a.settler) {
        var p = armyPower(st, a, 'def', city.tile, enemyComp) * (1 + localPct * 0.5);
        totalArmy += p; list.push(a);
        addComp(defComp, compOf(st, a));
      }
    });
    // 0.7.24 防守方略：守军主力的常设方略与阵型进入城防
    var leadDef = null;
    list.forEach(function (a) { if (!leadDef || a.divisions.length > leadDef.divisions.length) leadDef = a; });
    var gStance = leadDef ? defStanceOf(st, leadDef) : null;
    var gFormation = leadDef ? defFormationOf(st, leadDef) : null;
    var stanceMult = gStance ? gStance.defMul * (gFormation ? gFormation.def[1] : 1) : 1;
    return { intrinsic: intrinsic, armyDef: totalArmy, total: intrinsic + totalArmy, defArmies: list, localPct: localPct, mods: mods, defComp: defComp,
      stanceMult: stanceMult, stanceOwnLoss: gStance ? gStance.ownLoss : 1, stanceFoeLoss: gStance ? gStance.foeLoss : 1,
      stanceName: gStance ? gStance.name : '', formationName: gFormation ? gFormation.name : '' };
  }
  // ---------- 0.8 B · 战线和约 ----------
  // 玩家点选 2~4 支有兵野战军团，连成战线；和谈时以线为界，割取线我方一侧、距线 ≤5 格的敌城。
  function frontierIsFieldArmy(a) {
    return !!(a && a.divisions && a.divisions.length > 0 && !a.settler && !a.engineer && !a.fleet);
  }
  function frontierBuildLine(st, civId, armyIds) {
    var bad = function (msg) { return { ok: false, msg: msg, lineTiles: [], lineSet: {}, ends: [] }; };
    var civ = getCiv(st, civId);
    if (!civ) return bad('国家不存在');
    if (!Array.isArray(armyIds)) return bad('请点选 2~4 支有兵野战军团');
    if (armyIds.length < 2) return bad('战线至少需要 2 支军团（当前 ' + armyIds.length + ' 支）');
    if (armyIds.length > 4) return bad('战线最多选 4 支军团（当前 ' + armyIds.length + ' 支）');
    var picked = [], seen = {};
    for (var i = 0; i < armyIds.length; i++) {
      var aid = armyIds[i];
      if (seen[aid]) return bad('同一支军团不能重复选入战线');
      seen[aid] = true;
      var a = getArmy(st, aid);
      if (!a) return bad('所选军团不存在');
      if (a.owner !== civId) return bad('只能点选本国军团');
      if (!frontierIsFieldArmy(a)) return bad('只能点选有兵的野战军团（拓荒/工程/水师不算）');
      picked.push(a);
    }
    // 按所在格 (r, q) 排序
    picked.sort(function (x, y) {
      var tx = st.tiles[x.tile], ty = st.tiles[y.tile];
      return (tx.r - ty.r) || (tx.q - ty.q);
    });
    var lineSet = {};
    picked.forEach(function (a) { lineSet[a.tile] = 1; });
    // 相邻两支格距 ≤2 才能连；格距 2 补一个同时邻接两者的中间格
    for (var k = 0; k + 1 < picked.length; k++) {
      var t1 = picked[k].tile, t2 = picked[k + 1].tile;
      var d = M.tileDist(st, t1, t2);
      if (d > 2) return bad('战线军团相距太远：相邻两支军团格距须 ≤2');
      if (d === 2) {
        var n1 = M.neighborsOfTile(st, t1), n2 = M.neighborsOfTile(st, t2);
        var mid = -1, midPass = -1;
        for (var x = 0; x < n1.length; x++) {
          if (n2.indexOf(n1[x]) < 0) continue;
          if (mid < 0) mid = n1[x];
          var mt = st.tiles[n1[x]], mter = mt ? C.TERRAIN[mt.terrain] : null;
          if (mter && mter.pass === true) { midPass = n1[x]; break; }
        }
        if (midPass >= 0) mid = midPass;
        if (mid < 0) return bad('相邻军团之间找不到可补的中间格');
        lineSet[mid] = 1;
      }
    }
    // 两端水平延伸：最前一支沿本行向左（q 递减），最后一支沿本行向右（q 递增）
    function extend(startTile, dir) {
      var t0 = st.tiles[startTile], r = t0.r, q = t0.q + dir, last = startTile;
      for (;;) {
        if (!M.inBounds(st, q, r)) break;                    // ① 出界
        var idx = r * st.cols + q, nt = st.tiles[idx];
        if (!nt) break;
        var ter = C.TERRAIN[nt.terrain];
        if (!ter || ter.pass !== true) break;                // ② 海/湖/山等不可通行
        if (nt.owner === civId) break;                       // ③ 踏入我国土（国界），该格不入线
        lineSet[idx] = 1;                                    // ④ 敌国/第三国/无主 → 入线继续
        last = idx; q += dir;
      }
      return last;
    }
    var leftEnd = extend(picked[0].tile, -1);
    var rightEnd = extend(picked[picked.length - 1].tile, 1);
    var lineTiles = Object.keys(lineSet).map(Number).sort(function (a, b) { return a - b; });
    return { ok: true, msg: '战线已成：共 ' + lineTiles.length + ' 格', lineTiles: lineTiles, lineSet: lineSet, ends: [leftEnd, rightEnd], leftEnd: leftEnd, rightEnd: rightEnd };
  }
  // 从我国都（无效则任一我方城）做 4/6 邻 BFS：只走陆地可通行格、不穿线格 → 线我方一侧
  function frontierOurSide(st, civId, lineSet) {
    var line = lineSet || {};
    var civ = getCiv(st, civId);
    var start = -1;
    if (civ) {
      var cap = (civ.capitalCityId !== undefined && civ.capitalCityId !== null) ? getCity(st, civ.capitalCityId) : null;
      if (!cap && civ.cities && civ.cities.length) cap = getCity(st, civ.cities[0]);
      if (cap) start = cap.tile;
    }
    var side = {};
    if (start < 0) return { side: side, start: -1 };
    side[start] = 1;
    var queue = [start], head = 0;
    while (head < queue.length) {
      var cur = queue[head++];
      var nbs = M.neighborsOfTile(st, cur);
      for (var i = 0; i < nbs.length; i++) {
        var nb = nbs[i];
        if (side[nb] || line[nb]) continue;
        var nt = st.tiles[nb]; if (!nt) continue;
        var ter = C.TERRAIN[nt.terrain];
        if (!ter || ter.pass !== true) continue;
        side[nb] = 1; queue.push(nb);
      }
    }
    return { side: side, start: start };
  }
  // 可割区：① city.tile ∈ side（线我方一侧、从我都城可达，即与我国土同一连通块）
  // ② 距线 ≤5 格 ③ 按人口升序、最多 3 座（都城也可被划）
  function frontierCessionCandidates(st, civId, targetId, lineSet, side) {
    var out = [];
    var civ = getCiv(st, civId), target = getCiv(st, targetId);
    if (!civ || !target || !side) return out;
    var lineTiles = Object.keys(lineSet || {}).map(Number);
    if (!lineTiles.length) return out;
    (target.cities || []).forEach(function (cid) {
      var c = getCity(st, cid);
      if (!c || c.owner !== targetId) return;
      if (!side[c.tile]) return;
      var best = 999;
      for (var i = 0; i < lineTiles.length; i++) {
        var d = M.tileDist(st, c.tile, lineTiles[i]);
        if (d < best) best = d;
      }
      if (best > 5) return;
      out.push(c);
    });
    out.sort(function (x, y) { return (x.pop || 0) - (y.pop || 0); });
    return out.slice(0, 3);
  }
  function tryFrontierPeace(st, civId, targetId, armyIds) {
    var civ = getCiv(st, civId), target = getCiv(st, targetId);
    if (!civ || !target || !civ.alive || !target.alive) return { ok: false, msg: '对象不存在', cities: [] };
    if (!isWar(st, civId, targetId)) return { ok: false, msg: '与' + target.name + '并未交战', cities: [] };
    var bl = frontierBuildLine(st, civId, armyIds);
    if (!bl.ok) return { ok: false, msg: bl.msg, cities: [] };
    var sideRes = frontierOurSide(st, civId, bl.lineSet);
    var cands = frontierCessionCandidates(st, civId, targetId, bl.lineSet, sideRes.side);
    if (!cands.length) return { ok: false, msg: '战线我方一侧、距线 5 格内没有可割的敌城', cities: [] };
    var myP = civMilitaryPower(st, civ), theirP = civMilitaryPower(st, target);
    var adv = myP / Math.max(1, theirP);
    var ex = target.warExhaustion || 0;
    var stab = (target.stability === undefined) ? 55 : target.stability;
    if (!(adv >= 1.2 || ex >= 60 || stab < 25)) {
      return { ok: false, msg: target.name + '拒绝以战线为界：当前我军军力为对方的 ' + (Math.round(adv * 100) / 100) + ' 倍（须 ≥1.2 倍，或对方厌战 ≥60，或对方稳定 <25；对方厌战 ' + Math.round(ex) + '、稳定 ' + Math.round(stab) + '）。', cities: [] };
    }
    // 候选先固化为 {id, isOrigCap}：cedeCity 会重建省，后续取城/取省一律用最新对象
    var picks = cands.map(function (c) {
      var isOrigCap = (st.originalCapitals || []).some(function (x) { return x.cityId === c.id; });
      return { id: c.id, isOrigCap: isOrigCap };
    });
    var names = [], cities = [];
    picks.forEach(function (it) {
      var city = getCity(st, it.id);
      if (!city || city.owner !== targetId) return;
      if (!cedeCity(st, city, target, civ)) return;
      var pv = city.provinceId ? getProvince(st, city.provinceId) : null;
      if (pv) pv.unrest = R.clamp((pv.unrest || 0) + (it.isOrigCap ? 20 : 12), 0, 100);
      names.push(city.name); cities.push({ id: city.id, name: city.name });
    });
    if (!cities.length) return { ok: false, msg: '割城未能执行', cities: [] };
    setPeace(st, civId, targetId);
    var line = '【和约】' + civ.name + '以战线为界，割' + names.join('、') + '，' + target.name + '罢兵。';
    addLog(st, 'diplo', line, civId);
    return { ok: true, msg: line, cities: cities };
  }
  // ---------- 0.9.x 内政深化：省民怨 → 叛乱 ----------
  // 岁末调用（processProvinces 之后）：每省每年判定一次。省上没有独立人口字段，
  // 省人口按省内归本国的城池 pop 合计，减员逐城扣（每城最低 1）。
  // 触发：unrest >= 70；p = min(0.25, (unrest - 65) * 0.012)，即 70 → 6%、90 → 25%。
  function processProvinceRebellion(st) {
    ensureProvinceState(st);
    var triggered = [];
    (st.provinces || []).forEach(function (p) {
      var civ = getCiv(st, p.owner); if (!civ || !civ.alive) return;
      var unrest = (typeof p.unrest === 'number' && isFinite(p.unrest)) ? p.unrest : 0;
      if (unrest < 70) return;
      var prob = Math.min(0.25, (unrest - 65) * 0.012);
      if (!(prob > 0) || !R.chance(st, prob)) return;

      // 稳定 -5（0..100）
      civ.stability = R.clamp((civ.stability || 0) - 5, 0, 100);

      // 省人口 -5%（至少 -1）：按省内归本国的城池逐城减，优先扣人口最多的城，每城最低留 1
      var cities = (p.cityIds || []).map(function (cid) { return getCity(st, cid); })
        .filter(function (c) { return c && c.owner === p.owner && c.pop > 1; });
      var totalPop = 0; cities.forEach(function (c) { totalPop += c.pop; });
      var popLoss = 0;
      if (totalPop > 0) {
        var want = Math.max(1, Math.round(totalPop * 0.05));
        cities.sort(function (a, b) { return b.pop - a.pop; });
        for (var i = 0; i < cities.length && popLoss < want; i++) {
          var c2 = cities[i];
          var take = Math.min(c2.pop - 1, want - popLoss);
          if (take <= 0) continue;
          c2.pop -= take; popLoss += take;
          c2.maxHp = Math.max(60, (c2.maxHp || 100) - 10 * take);
          if (c2.hp > c2.maxHp) c2.hp = c2.maxHp;
        }
      }

      // 国库扣 10%
      var goldLoss = Math.round((civ.gold || 0) * 0.10);
      if (goldLoss > 0) civ.gold = Math.max(0, (civ.gold || 0) - goldLoss);

      // 民怨 -25；计数
      p.unrest = R.clamp(unrest - 25, 0, 100);
      civ.rebellions = (civ.rebellions || 0) + 1;

      var msg = '【叛乱】' + p.name + ' 民变四起，稳定 -5、人口 -' + popLoss + '、国库损 ' + goldLoss + ' 金，民怨稍缓。';
      addLog(st, 'war', msg, civ.id);
      if (p.owner === st.playerCiv) notify(st, civ.id, p.name + ' 民变四起！稳定 -5、人口 -' + popLoss + '、国库损 ' + goldLoss + ' 金。');
      triggered.push(p.id);
    });
    return triggered;
  }
  // ---------- 角色处理 ----------
  function unassignChar(st, ch) {
    if (ch.armyId) {
      var a = getArmy(st, ch.armyId);
      if (a && a.leaderId === ch.id) a.leaderId = null;
      ch.armyId = null;
    }
    if (ch.office) {
      ch.office = null;
    }
    if (ch.governs) {
      var gc = getCity(st, ch.governs);
      if (gc && gc.governorId === ch.id) gc.governorId = null;
      ch.governs = null;
    }
    if (ch.governsProv) {
      var pv = getProvince(st, ch.governsProv);
      if (pv && pv.governorId === ch.id) pv.governorId = null;
      ch.governsProv = null;
    }
    if (ch.task) ch.task = null;
  }
  function assignChar(st, civ, charId, assignment) {
    var ch = getChar(st, charId);
    if (!ch || !ch.alive || ch.civId !== civ.id) return { ok: false, msg: '此人不在朝中' };
    if (ch.prisonerOf) return { ok: false, msg: '此人正在他国为囚' };
    if (ch.consort || ch.retired) return { ok: false, msg: '此人不可授职' };
    if (ch.age < 16) return { ok: false, msg: '尚未成年' };
    assignment = assignment || { type: 'none' };
    // 0.7.24 跨岗代价：从现任岗位直接调到另一岗位 = 跨岗，需交印绶交割费，新职首年（handoverTurn）按 60% 效能计
    var prevPost = null;
    if (ch.office) prevPost = { type: 'office', id: ch.office };
    else if (ch.armyId) prevPost = { type: 'army', id: ch.armyId };
    else if (ch.governs) prevPost = { type: 'post', id: ch.governs };
    else if (ch.governsProv) prevPost = { type: 'province', id: ch.governsProv };
    else if (ch.task) prevPost = { type: 'task', id: ch.task };
    var newPostTypes = { office: 1, army: 1, post: 1, province: 1, task: 1 };
    var crossPost = !!(prevPost && newPostTypes[assignment.type] && !(prevPost.type === assignment.type && String(prevPost.id) === String(assignment.id)));
    var crossFee = crossPost ? (assignment.type === 'office' ? 20 : ((assignment.type === 'post' || assignment.type === 'province') ? 12 : 8)) : 0;
    if (crossPost && civ.gold < crossFee) return { ok: false, msg: '跨岗交接需 ' + crossFee + ' 金办理印绶交割，国库不足' };
    if (assignment.type === 'office') {
      var oid = assignment.id;
      if (ch.id === civ.rulerId) return { ok: false, msg: '国君不任此官' };
      if (!C.OFFICES[oid]) return { ok: false, msg: '无此官职' };
      var old = null;
      for (var id in st.chars) { var c = st.chars[id]; if (c.alive && c.civId === civ.id && c.office === oid && c.id !== ch.id) old = c; }
      unassignChar(st, ch);
      if (old) old.office = null;
      ch.office = oid; ch.armyId = null;
      if (crossPost) { civ.gold -= crossFee; ch.handoverTurn = st.turn; }
      return { ok: true };
    }
    if (assignment.type === 'army') {
      var army = getArmy(st, assignment.id);
      if (!army || army.owner !== civ.id) return { ok: false, msg: '军队不属于本国' };
      if (army.settler) return { ok: false, msg: '拓荒队无需主将' };
      if (army.leaderId && army.leaderId !== ch.id) {
        var oldL = getChar(st, army.leaderId); if (oldL) oldL.armyId = null;
      }
      unassignChar(st, ch);
      army.leaderId = ch.id; ch.armyId = army.id; ch.office = null;
      if (crossPost) { civ.gold -= crossFee; ch.handoverTurn = st.turn; }
      return { ok: true };
    }
    if (assignment.type === 'post') {
      var gcity = getCity(st, assignment.id);
      if (!gcity || gcity.owner !== civ.id) return { ok: false, msg: '该城不属于本国' };
      if (ch.id === civ.rulerId) return { ok: false, msg: '国君不任地方官' };
      if (gcity.governorId && gcity.governorId !== ch.id) {
        var oldG = getChar(st, gcity.governorId);
        if (oldG && oldG.governs === gcity.id) oldG.governs = null;
      }
      unassignChar(st, ch);
      ch.governs = gcity.id; gcity.governorId = ch.id;
      if (crossPost) { civ.gold -= crossFee; ch.handoverTurn = st.turn; }
      return { ok: true };
    }
    if (assignment.type === 'province') {
      var pv2 = getProvince(st, assignment.id);
      if (!pv2 || pv2.owner !== civ.id) return { ok: false, msg: '该省不属于本国' };
      if (ch.id === civ.rulerId) return { ok: false, msg: '国君不任总督' };
      if (pv2.governorId && pv2.governorId !== ch.id) {
        var oldP = getChar(st, pv2.governorId);
        if (oldP && oldP.governsProv === pv2.id) oldP.governsProv = null;
      }
      unassignChar(st, ch);
      ch.governsProv = pv2.id; pv2.governorId = ch.id;
      if (crossPost) { civ.gold -= crossFee; ch.handoverTurn = st.turn; }
      return { ok: true };
    }
    if (assignment.type === 'task') {
      if (ch.id === civ.rulerId) return { ok: false, msg: '国君不任差遣' };
      if (!C.TASK_BY_ID[assignment.id]) return { ok: false, msg: '无此任务' };
      unassignChar(st, ch);
      ch.task = assignment.id;
      if (crossPost) { civ.gold -= crossFee; ch.handoverTurn = st.turn; }
      return { ok: true };
    }
    unassignChar(st, ch);
    return { ok: true };
  }
  function ensureMarriage(st, civ, silent) {
    var r = getRuler(st, civ);
    if (!r || !r.alive) return null;
    var sp = getChar(st, civ.spouseId);
    if (sp && sp.alive) return sp;
    civ.spouseId = null;
    if (r.age < 16 || r.age > 62) return null;
    var age = Math.max(16, Math.min(40, r.age + R.randInt(st, 9) - 4));
    var spouse = makeChar(st, {
      civId: civ.id, age: age, gender: r.gender === 'm' ? 'f' : 'm', surname: undefined,
      positive: true, bias: R.pick(st, ['charisma', 'stewardship', 'intrigue']), quality: 1, opinion: 0
    });
    spouse.consort = true; spouse.parentId = null;
    civ.spouseId = spouse.id;
    if (!silent) {
      addLog(st, 'char', civ.name + '国君' + r.name + '与' + spouse.name + '成婚。', civ.id);
      notify(st, civ.id, '国君与' + spouse.name + '成婚。');
    }
    return spouse;
  }
  function captureLeader(st, loserArmy, winnerCivId) {
    var lid = loserArmy.leaderId; if (!lid) return null;
    if (winnerCivId === -1) return null;
    var ch = getChar(st, lid); if (!ch || !ch.alive) return null;
    var loserCiv = getCiv(st, ch.civId);
    if (loserCiv && ch.id === loserCiv.rulerId) return null;
    if (!R.chance(st, 0.4)) return null;
    ch.armyId = null; loserArmy.leaderId = null; ch.office = null;
    ch.prisonerOf = winnerCivId;
    var wc = getCiv(st, winnerCivId);
    if (wc) { wc.prisoners.push(ch.id); }
    addLog(st, 'war', '【俘将】' + civName(st, winnerCivId) + '生擒' + (loserCiv ? loserCiv.name : '') + '将领' + ch.name + '。', winnerCivId);
    if (wc) notify(st, winnerCivId, '生擒敌将' + ch.name + '！可在朝堂中索赎、释放或处决。');
    notify(st, ch.civId, ch.name + '兵败被' + civName(st, winnerCivId) + '所俘。');
    return ch;
  }
  function succession(st, civ, oldRuler, notices) {
    var oldSpouse = getChar(st, civ.spouseId);
    if (oldSpouse && oldSpouse.alive) { oldSpouse.consort = false; oldSpouse.retired = true; }
    civ.spouseId = null;
    var heir = getHeir(st, civ);
    var isUsurper = false;
    if (!heir) {
      var best = -999;
      getCourtiers(st, civ).forEach(function (ch) {
        if (ch.age >= 16 && !ch.prisonerOf && ch.opinion > best) { best = ch.opinion; heir = ch; }
      });
      if (heir) isUsurper = true;
    }
    if (!heir) {
      heir = makeChar(st, { civId: civ.id, age: 24 + R.randInt(st, 12), surname: oldRuler.surname, ruler: true, positive: true, quality: 2, traits: 2, opinion: 100 });
      isUsurper = true;
      // 宗室旁支入继，不改朝
      civ.stability = R.clamp(civ.stability - 12, 0, 100);
    }
    if (heir.prisonerOf !== null) {
      var cap = getCiv(st, heir.prisonerOf);
      if (cap) cap.prisoners = cap.prisoners.filter(function (x) { return x !== heir.id; });
      heir.prisonerOf = null;
    }
    if (heir.office) heir.office = null;
    if (heir.governs) {
      var hgc = getCity(st, heir.governs);
      if (hgc && hgc.governorId === heir.id) hgc.governorId = null;
      heir.governs = null;
    }
    heir.task = null;
    heir.consort = false; heir.retired = false; heir.opinion = 100;
    if (isUsurper && heir.surname !== oldRuler.surname) civ.dynasty = heir.surname;
    if (isUsurper) civ.stability = R.clamp(civ.stability - 12, 0, 100);
    if (heir.age < 16) civ.stability = R.clamp(civ.stability - 8, 0, 100);
    else civ.stability = R.clamp(civ.stability - 3, 0, 100);
    civ.rulerId = heir.id;
    // 国史：为旧君定谥评、开新君实录
    if (civ.rulerHistory && civ.rulerHistory.length) {
      var lastRec = civ.rulerHistory[civ.rulerHistory.length - 1];
      if (lastRec && lastRec.endYear === null) {
        lastRec.endYear = st.year;
        lastRec.eulogy = (LC.Chronicle && LC.Chronicle.rulerEulogy) ? LC.Chronicle.rulerEulogy(st, civ, oldRuler, lastRec.startYear, st.year) : '';
        if (lastRec.eulogy) addLog(st, 'char', '【史评】' + lastRec.eulogy, civ.id);
      }
      civ.rulerHistory.push({ charId: heir.id, name: heir.name, startYear: st.year, endYear: null, eulogy: null });
    }
    heir.crownedYear = st.year;
    var msg = '【国丧】' + civ.name + '国君' + oldRuler.name + '去世，享年' + oldRuler.age + '岁。' + heir.name + '即位' + (heir.age < 16 ? '（年幼，由朝臣辅政）' : '') + '。';
    addLog(st, 'char', msg, civ.id);
    notify(st, civ.id, msg);
    if (civ.onRulerChanged) civ.onRulerChanged(oldRuler, heir);
  }
  function killChar(st, ch, civOf, notices) {
    if (!ch.alive) return;
    var wasRuler = civOf && civOf.rulerId === ch.id;
    unassignChar(st, ch);
    ch.alive = false;
    if (ch.consort && civOf && civOf.spouseId === ch.id) civOf.spouseId = null;
    if (wasRuler) {
      succession(st, civOf, ch, notices);
    } else if (civOf) {
      if (ch.age >= 16) {
        addLog(st, 'char', civOf.name + '的' + ch.name + '病逝，年' + ch.age + '。', civOf.id);
      }
    }
  }
  // 0.7.29 Phase 3 朝堂派系：按朝臣最高属性自动归类（武略→军功、治国→世家、其余→寒门）
  var FACTIONS = {
    military: { id: 'military', name: '军功派', branch: 'military', desc: '主张强军拓边，重武略与战功。' },
    gentry:   { id: 'gentry', name: '世家派', branch: 'governance', desc: '主张安民理财，重治国与世家体面。' },
    common:   { id: 'common', name: '寒门派', branch: 'culture', desc: '主张文教取士、变法进取，重智谋与才学。' }
  };
  var FACTION_ORDER = ['military', 'gentry', 'common'];
  function charFaction(ch) {
    if (!ch) return 'common';
    var stt = ch.stats || {};
    var m = stt.martial || 0, s = stt.stewardship || 0, i = stt.intrigue || 0, c = stt.charisma || 0, p = stt.prowess || 0;
    if (m >= s && m >= i && m >= c && m >= p) return 'military';
    if (s >= i && s >= c && s >= p) return 'gentry';
    return 'common';
  }
  function factions(st, civ) {
    var score = { military: 0, gentry: 0, common: 0 }, count = { military: 0, gentry: 0, common: 0 }, total = 0;
    if (civ) {
      Object.keys(st.chars).forEach(function (id) {
        var ch = st.chars[id];
        if (!ch || !ch.alive || ch.civId !== civ.id || ch.prisonerOf || ch.id === civ.rulerId || ch.consort || ch.retired || ch.age < 16) return;
        var f = charFaction(ch); count[f]++;
        var w = 1;
        if (ch.office) w += 3; else if (ch.armyId || ch.governsProv) w += 2; else if (ch.governs || ch.task) w += 1;
        score[f] += w; total += w;
      });
    }
    return FACTION_ORDER.map(function (id) {
      var f = FACTIONS[id];
      return { id: id, name: f.name, desc: f.desc, branch: f.branch, count: count[id], power: score[id], share: total > 0 ? score[id] / total : 0 };
    });
  }
  function dominantFaction(st, civ) {
    var fs = factions(st, civ), best = null;
    fs.forEach(function (f) { if (f.share >= 0.5 && (!best || f.share > best.share)) best = f; });
    return best;
  }
  // 0.7.25 B11 朝堂反作用：好感随在任/闲居变化，并产生后果（低好感怠政/贪墨/被挖走；高好感稳人心）
  // 0.7.29 Phase 3：派系占上风→同派好感微升/别派微降；国君年过五十且无储→排入「储位未定」事件
  function processCourtOpinion(st, civ, notices) {
    if (!civ || !civ.alive) return;
    var dom = dominantFaction(st, civ);
    var loyal = 0, others = st.civs.filter(function (o) { return o.alive && o.id !== civ.id; });
    var ids = Object.keys(st.chars);
    for (var i = 0; i < ids.length; i++) {
      var ch = st.chars[ids[i]];
      if (!ch || !ch.alive || ch.civId !== civ.id) continue;
      if (ch.id === civ.rulerId || ch.consort || ch.retired || ch.prisonerOf) continue;
      if (ch.age < 16) continue;
      var serving = !!(ch.office || ch.armyId || ch.governs || ch.governsProv || ch.task);
      ch.opinion = R.clamp((ch.opinion || 0) + (serving ? 0.8 : -1.2), -100, 100);
      if (dom) ch.opinion = R.clamp(ch.opinion + (charFaction(ch) === dom.id ? 0.25 : -0.35), -100, 100);
      if (ch.opinion >= 70 && serving) loyal++;
      if (ch.opinion < 20) {
        if (serving && !ch.great && R.chance(st, 0.05)) {
          if (ch.governsProv) { var pv = getProvince(st, ch.governsProv); if (pv) pv.corruption = R.clamp((pv.corruption || 0) + 3, 0, 100); }
          else if (ch.governs) { var pc = getCity(st, ch.governs); var pv2 = pc && pc.provinceId ? getProvince(st, pc.provinceId) : null; if (pv2) pv2.corruption = R.clamp((pv2.corruption || 0) + 2, 0, 100); }
          else { civ.gold = Math.max(0, civ.gold - 5); }
          addLog(st, 'court', '【怠政】' + civ.name + '的' + ch.name + '心怀怨望，任上怠慢，府库与风纪受损。', civ.id);
        }
        if (ch.opinion < 0 && !ch.great && others.length && R.chance(st, 0.012)) {
          var to = others[R.randInt(st, others.length)];
          unassignChar(st, ch);
          ch.civId = to.id; ch.opinion = 30;
          var dm = '【离心】' + ch.name + '久不得志，弃' + civ.name + '而投' + to.name + '。';
          addLog(st, 'court', dm, civ.id); notify(st, civ.id, dm); notify(st, to.id, civ.name + '的' + ch.name + '来投！');
        }
      }
    }
    if (loyal > 0) civ.stability = R.clamp(civ.stability + Math.min(0.6, loyal * 0.15), 0, 100);
    civ.dominantFaction = dom ? dom.id : null;
    // 继承危机：玩家国君年过五十且无储 → 排入「储位未定」事件（只排一次）
    if (civ.id === st.playerCiv) {
      var ruler = getRuler(st, civ);
      if (ruler && ruler.alive && ruler.age >= 50 && !getHeir(st, civ) && !(st.seen && st.seen.crisis_succession)) {
        st.pendingChains = st.pendingChains || [];
        if (!st.pendingChains.some(function (x) { return x.id === 'crisis_succession'; })) st.pendingChains.push({ id: 'crisis_succession', dueTurn: st.turn, from: 'succession' });
      }
    }
  }
  function processCharacters(st, civ, notices) {
    if (!civ.alive) return;
    var ids = Object.keys(st.chars);
    // 先长一岁
    ids.forEach(function (id) {
      var ch = st.chars[id];
      if (!ch.alive || ch.civId !== civ.id) return;
      ch.age += 1;
      if (ch.age === 16 && ch.parentId) {
        for (var k = 0; k < 2; k++) ch.stats[R.pick(st, C.STAT_KEYS)] += 2;
        addLog(st, 'char', civ.name + '的' + (ch.gender === 'm' ? '公子' : '女儿') + ch.name + '已成年。', civ.id);
        notify(st, civ.id, (ch.gender === 'm' ? '公子' : '女儿') + ch.name + '已成年，可授官职、领兵出征。');
      }
    });
    // 0.4：成长——16～48 岁朝臣/国君每年积经验，满 100 升级并提升最高属性（封顶 20）
    ids.forEach(function (id) {
      var ch = st.chars[id];
      if (!ch.alive || ch.civId !== civ.id) return;
      if (ch.age < 16 || ch.age > 48) return;
      var gain = 6 + ((ch.office || ch.task || ch.governs || ch.armyId) ? 3 : 0) + (ch.id === civ.rulerId ? 2 : 0);
      if (ch.xp >= 100) return; // 未培养的溢出不再额外结算
      var gr = gainCharXp(st, ch, gain);
      if (gr.levels && ch.id === civ.rulerId) notify(st, civ.id, '国君' + ch.name + '历练有成，升至 Lv.' + ch.level + '（' + gr.gains.join('、') + ' +1）。');
    });
    // 死亡：先处理非君主，再处理君主
    var rulerId = civ.rulerId;
    ids.forEach(function (id) {
      var ch = st.chars[id];
      if (!ch.alive || ch.civId !== civ.id) return;
      if (ch.id === rulerId) return;
      if (ch.age >= ch.lifespan) killChar(st, ch, civ, notices);
    });
    var ruler = getRuler(st, civ);
    if (ruler && ruler.alive && ruler.age >= ruler.lifespan) killChar(st, ruler, civ, notices);
    if (!civ.alive) return;
    // 续弦
    ensureMarriage(st, civ, false);
    // 生育
    ruler = getRuler(st, civ);
    var sp = getChar(st, civ.spouseId);
    if (ruler && ruler.alive && sp && sp.alive && ruler.age >= 16 && ruler.age <= 60 && sp.age >= 16 && sp.age <= 46) {
      var kids = getChildren(st, civ);
      if (kids.length < 6 && R.chance(st, 0.11)) {
        var baby = makeChar(st, { civId: civ.id, age: 0, gender: R.chance(st, 0.5) ? 'm' : 'f', surname: ruler.surname, parentId: ruler.id, child: true, lifespan: 60 + R.randInt(st, 22), opinion: 60, traits: 0 });
        if (R.chance(st, 0.5)) { var tr = pickTrait(st, baby, true); if (tr) baby.traits.push(tr); }
        var msg = '【喜讯】' + civ.name + '国君' + ruler.name + '喜得' + (baby.gender === 'm' ? '公子' : '千金') + '，赐名' + baby.given + '。';
        addLog(st, 'char', msg, civ.id);
        notify(st, civ.id, msg);
      }
    }
    processCourtOpinion(st, civ, notices);
  }

  // ---------- 事件效果 ----------
  function allocateResearch(st, civ) {
    if (!civ.research) return;
    var tech = C.TECH_BY_ID[civ.research]; if (!tech) return;
    if (civ.techs.indexOf(tech.id) >= 0) { civ.research = null; return; }
    var cur = civ.techProgress[tech.id] || 0;
    var need = Math.max(0, tech.cost - cur);
    var use = Math.min(civ.sciPool || 0, need);
    civ.techProgress[tech.id] = cur + use;
    civ.sciPool = Math.max(0, (civ.sciPool || 0) - use);
    if (civ.techProgress[tech.id] >= tech.cost) completeTech(st, civ, tech);
  }
  function completeTech(st, civ, tech) {
    if (civ.techs.indexOf(tech.id) >= 0) return;
    civ.techs.push(tech.id);
    if (civ.research === tech.id) civ.research = null;
    civ.techProgress[tech.id] = tech.cost;
    applyEffects(st, civ, tech.instant, 'tech');
    addLog(st, 'tech', civ.name + '研成「' + tech.name + '」。', civ.id);
    notify(st, civ.id, '科研完成：' + tech.name + '。');
  }
  function completeFocus(st, civ, f) {
    if (civ.focusDone.indexOf(f.id) >= 0) return;
    civ.focusDone.push(f.id);
    if (civ.focus === f.id) civ.focus = null;
    civ.focusProgress[f.id] = f.cost;
  applyEffects(st, civ, f.instant, 'focus');
  // 0.7.29 Phase 4：部分后期国策免费授予并启用一张政策卡（新动作）
  if (f.grantPolicy && C.POLICY_BY_ID && C.POLICY_BY_ID[f.grantPolicy]) {
    ensureCultureState(civ);
    var gpid = f.grantPolicy;
    if (civ.policyOwned.indexOf(gpid) < 0) {
      civ.policyOwned.push(gpid);
      if (civ.policies.length < policySlots(civ)) civ.policies.push(gpid);
    }
  }
  resolveSpiritsByFocus(st, civ, f.id);
  addLog(st, 'focus', civ.name + '完成国策「' + f.name + '」。', civ.id);
    notify(st, civ.id, '国策完成：' + f.name + '。');
  }
  function applyEffects(st, civ, eff, source) {
    if (!eff) return;
    var ruler = getRuler(st, civ);
    if (eff.gold) civ.gold = Math.max(0, civ.gold + eff.gold);
    if (eff.manpower) civ.manpower = R.clamp(civ.manpower + eff.manpower, 0, 9999);
    if (eff.prestige) civ.prestige = Math.max(0, civ.prestige + eff.prestige);
    if (eff.stability) civ.stability = R.clamp(civ.stability + eff.stability, 0, 100);
    if (eff.culture) civ.culture = Math.max(0, civ.culture + eff.culture);
    if (eff.sci) { civ.sciPool = (civ.sciPool || 0) + eff.sci; allocateResearch(st, civ); }
    if (eff.courtOpinion) {
      for (var id in st.chars) {
        var ch = st.chars[id];
        if (ch.alive && ch.civId === civ.id && ch.id !== civ.rulerId && !ch.consort && !ch.retired && !ch.prisonerOf) {
          ch.opinion = R.clamp(ch.opinion + eff.courtOpinion, -100, 100);
        }
      }
    }
    if (eff.relationsAll) {
      st.civs.forEach(function (o) { if (o.id !== civ.id && o.alive) { civ.rel[o.id] = R.clamp((civ.rel[o.id] || 0) + eff.relationsAll, -100, 100); } });
    }
    if (eff.rulerStat && ruler) {
      C.STAT_KEYS.forEach(function (k) { if (eff.rulerStat[k]) ruler.stats[k] = R.clamp(ruler.stats[k] + eff.rulerStat[k], 1, 25); });
    }
    if (eff.addTrait && ruler) {
      if (ruler.traits.length < 5) { var tr = pickTrait(st, ruler, false); if (tr) ruler.traits.push(tr); }
    }
    if (eff.addCourtier) {
      var bias = typeof eff.addCourtier === 'string' && C.STAT_KEYS.indexOf(eff.addCourtier) >= 0 ? eff.addCourtier : R.pick(st, C.STAT_KEYS);
      var c = makeChar(st, { civId: civ.id, age: 22 + R.randInt(st, 18), positive: true, bias: bias, quality: 2, opinion: 20 + R.randInt(st, 20), traits: 2 });
      addLog(st, 'char', '人才' + c.name + '入' + civ.name + '朝。', civ.id);
      notify(st, civ.id, c.name + '入朝为臣。');
    }
  }

  // ---------- 外交 ----------
  // ---------- 0.7.2 关系等级 / 同盟（自动共同防御） ----------
  var REL_TIERS = [
    { min: 60, id: 'close', name: '亲密' },
    { min: 30, id: 'friendly', name: '友善' },
    { min: 10, id: 'warm', name: '温和' },
    { min: -10, id: 'neutral', name: '中立' },
    { min: -40, id: 'cold', name: '冷淡' },
    { min: -101, id: 'hostile', name: '敌对' }
  ];
  var ALLIANCE_REL_MIN = 50;
  function relationTier(rel) {
    rel = Number(rel) || 0;
    for (var i = 0; i < REL_TIERS.length; i++) if (rel >= REL_TIERS[i].min) return REL_TIERS[i];
    return REL_TIERS[REL_TIERS.length - 1];
  }
  function ensureAllianceState(civ) { if (!civ) return civ; if (!civ.allies) civ.allies = []; return civ; }
  function areAllies(st, a, b) {
    var ca = getCiv(st, a), cb = getCiv(st, b);
    return !!(ca && cb && ca.allies && ca.allies.indexOf(b) >= 0 && cb.allies && cb.allies.indexOf(a) >= 0);
  }
  function allianceWillingness(st, civ, other) {
    if (!civ || !other || !civ.alive || !other.alive) return 0;
    if (isWar(st, civ.id, other.id)) return 0;
    var rel = ((civ.rel[other.id] || 0) + (other.rel[civ.id] || 0)) / 2;
    if (rel < ALLIANCE_REL_MIN) return 0;
    return Math.max(0, Math.min(100, Math.round((rel - 30) * 2)));
  }
  function formAlliance(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b || !a.alive || !b.alive) return { ok: false, msg: '对象不存在' };
    if (target === civId) return { ok: false, msg: '不可与本国结盟' };
    if (isWar(st, civId, target)) return { ok: false, msg: '两国交战中，无法结盟' };
    if (areAllies(st, civId, target)) return { ok: false, msg: '两国已是同盟' };
    var rel = ((a.rel[target] || 0) + (b.rel[civId] || 0)) / 2;
    if (rel < ALLIANCE_REL_MIN) return { ok: false, msg: '关系尚浅，对方不肯结盟（需平均关系 ≥ ' + ALLIANCE_REL_MIN + '，现为 ' + Math.round(rel) + '）' };
    if (target !== st.playerCiv) {
      if ((b.allies || []).length >= 2) return { ok: false, msg: b.name + '已无意再结新盟' };
      var w = allianceWillingness(st, b, a);
      if (w < 25 || !R.chance(st, Math.min(0.92, w / 100))) return { ok: false, msg: b.name + '婉拒了结盟之议' };
    }
    ensureAllianceState(a); ensureAllianceState(b);
    if (a.allies.indexOf(target) < 0) a.allies.push(target);
    if (b.allies.indexOf(civId) < 0) b.allies.push(civId);
    a.rel[target] = R.clamp((a.rel[target] || 0) + 10, -100, 100);
    b.rel[civId] = R.clamp((b.rel[civId] || 0) + 10, -100, 100);
    addLog(st, 'diplo', '【同盟】' + a.name + '与' + b.name + '订立盟约：一方被攻，另一方将出兵相援。', civId);
    notify(st, civId, '与' + b.name + '缔结同盟！');
    notify(st, target, '与' + a.name + '缔结同盟！');
    return { ok: true, msg: '与' + b.name + '缔结同盟' };
  }
  function breakAlliance(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b) return { ok: false, msg: '对象不存在' };
    if (!areAllies(st, civId, target)) return { ok: false, msg: '两国并非同盟' };
    a.allies = (a.allies || []).filter(function (x) { return x !== target; });
    b.allies = (b.allies || []).filter(function (x) { return x !== civId; });
    a.rel[target] = Math.max(-100, (a.rel[target] || 0) - 15);
    b.rel[civId] = Math.max(-100, (b.rel[civId] || 0) - 15);
    a.prestige = Math.max(0, (a.prestige || 0) - 3);
    addLog(st, 'diplo', '【同盟】' + a.name + '宣布废除与' + b.name + '的盟约。', civId);
    notify(st, civId, '已解除与' + b.name + '的同盟。');
    notify(st, target, a.name + '废除了与我国的盟约。');
    return { ok: true, msg: '已解除与' + b.name + '的同盟（威望 -3）' };
  }
  function isWar(st, a, b) {
    if (a === b) return false;
    if (a === -1 || b === -1) return true;
    var ca = getCiv(st, a);
    return !!(ca && ca.wars.indexOf(b) >= 0);
  }
  // 0.7.24 战争目标：宣战时选定，决定宣战代价与和约可索取什么
  var WAR_GOALS = {
    conquest: { id: 'conquest', name: '拓土', prestigeCost: 5, stabilityCost: 2, desc: '寻常兼并：可割城、可索赔款；宣战威望 -5、稳定 -2。' },
    capital: { id: 'capital', name: '夺都', prestigeCost: 7, stabilityCost: 2, desc: '以攻陷敌国都城为目标（破都：威望 +10、稳定 +5）；宣战威望 -7、稳定 -2。' },
    tribute: { id: 'tribute', name: '索贡', prestigeCost: 2, stabilityCost: 1, desc: '以索取赔款为目标（不割城；索赔成功：威望 +3）；宣战威望 -2、稳定 -1。' }
  };
  function declareWar(st, civId, target, goal) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b || !a.alive || !b.alive) return { ok: false, msg: '对象不存在' };
    if (target === civId) return { ok: false, msg: '不可自伐' };
    if (a.wars.indexOf(target) >= 0) return { ok: false, msg: '已处于战争状态' };
    if (areAllies(st, civId, target)) return { ok: false, msg: '与' + b.name + '是同盟，须先解除同盟' };
    // 0.5.0：停战冷却（5 回合）内不得宣战
    a.truceUntil = a.truceUntil || {};
    if (a.truceUntil[target] && st.turn < a.truceUntil[target]) return { ok: false, msg: '与' + b.name + '的停战协议尚在（至第 ' + a.truceUntil[target] + ' 回合），不能宣战' };
    // 0.5.0：宣战代价——威望 -5、稳定 -2；10 年内才议和过则「背盟」，额外威望 -10
    // 0.7.24：按战争目标调整基础代价（夺都更重、索贡更轻），并记录目标
    var gdef = WAR_GOALS[goal] || WAR_GOALS.conquest;
    var backstab = (a.lastPeaceYear && a.lastPeaceYear[target] !== undefined && st.year - a.lastPeaceYear[target] < 10);
    a.prestige = Math.max(0, a.prestige - (backstab ? 15 : gdef.prestigeCost));
    a.stability = R.clamp(a.stability - gdef.stabilityCost, 0, 100);
    a.warGoals = a.warGoals || {};
    a.warGoals[target] = { goal: gdef.id, startYear: st.year, achieved: false };
    a.wars.push(target);
    if (b.wars.indexOf(civId) < 0) b.wars.push(civId);
    a.rel[target] = -70; b.rel[civId] = -70;
    a.warSince = a.warSince || {}; b.warSince = b.warSince || {};
    a.warSince[target] = st.turn; b.warSince[civId] = st.turn;
    addLog(st, 'diplo', '【宣战】' + a.name + '向' + b.name + '宣战！' + (backstab ? '（背盟毁约，威望大损）' : ''), civId);
    notify(st, civId, '已向' + b.name + '宣战。');
    notify(st, target, a.name + '向我国宣战！');
    // 被宣战方是玩家：弹「宣战通报」
    if (target === st.playerCiv && civId !== st.playerCiv) { st.warAlerts = st.warAlerts || []; st.warAlerts.push({ by: civId, year: st.year }); }
    // 0.7.2 共同防御：被宣战方的盟友自动对宣战方开战（只拉一级盟友，不递归）
    (b.allies || []).slice().forEach(function (aid) {
      var ally = getCiv(st, aid);
      if (!ally || !ally.alive || aid === civId) return;
      if (ally.wars.indexOf(civId) >= 0) return;
      ally.wars.push(civId);
      if (a.wars.indexOf(aid) < 0) a.wars.push(aid);
      ally.rel[civId] = -70; a.rel[aid] = -70;
      ally.warSince = ally.warSince || {}; a.warSince = a.warSince || {};
      ally.warSince[civId] = st.turn; a.warSince[aid] = st.turn;
      addLog(st, 'diplo', '【盟约】' + ally.name + '作为' + b.name + '的盟友，向' + a.name + '宣战！', civId);
      notify(st, civId, ally.name + '因盟约向我国宣战！');
      notify(st, aid, '盟友' + b.name + '遭' + a.name + '进攻，我国依约参战。');
      if (aid === st.playerCiv && civId !== st.playerCiv) { st.warAlerts = st.warAlerts || []; st.warAlerts.push({ by: civId, year: st.year, ally: true }); }
    });
    return { ok: true, msg: '已向' + b.name + '宣战' + (backstab ? '（背盟：威望 -15、稳定 -' + gdef.stabilityCost + '）' : '（' + gdef.name + '：威望 -' + gdef.prestigeCost + '、稳定 -' + gdef.stabilityCost + '）') };
  }
  function setPeace(st, aId, bId, quiet) {
    var a = getCiv(st, aId), b = getCiv(st, bId);
    if (!a || !b) return;
    if (a.warGoals) delete a.warGoals[bId];
    if (b.warGoals) delete b.warGoals[aId];
    a.wars = a.wars.filter(function (x) { return x !== bId; });
    b.wars = b.wars.filter(function (x) { return x !== aId; });
    a.rel[bId] = Math.max(a.rel[bId] || -30, -25); b.rel[aId] = Math.max(b.rel[aId] || -30, -25);
    if (a.warSince) delete a.warSince[bId];
    if (b.warSince) delete b.warSince[aId];
    // 0.5.0：停战冷却 5 回合 + 记下议和年份（用于背盟判定）
    a.truceUntil = a.truceUntil || {}; b.truceUntil = b.truceUntil || {};
    a.truceUntil[bId] = st.turn + 5; b.truceUntil[aId] = st.turn + 5;
    a.lastPeaceYear = a.lastPeaceYear || {}; b.lastPeaceYear = b.lastPeaceYear || {};
    a.lastPeaceYear[bId] = st.year; b.lastPeaceYear[aId] = st.year;
    // 0.5.2：AI 因战争而施的禁运随和议解除；玩家自己设的禁运保留
    if (a.tradeEmbargo && a.id !== st.playerCiv) delete a.tradeEmbargo[bId];
    if (b.tradeEmbargo && b.id !== st.playerCiv) delete b.tradeEmbargo[aId];
    if (!quiet) {
      addLog(st, 'diplo', '【议和】' + a.name + '与' + b.name + '停战议和。', aId);
      notify(st, aId, '与' + b.name + '达成和议。');
      notify(st, bId, '与' + a.name + '达成和议。');
    }
  }
  function sendGift(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b || !b.alive) return { ok: false, msg: '对象不存在' };
    if (a.gold < 25) return { ok: false, msg: '国库不足 25 金' };
    a.gold -= 25;
    var mods = getMods(st, a);
    var giftDelta = 12 * (1 + mods.giftBonus);
    a.rel[target] = R.clamp((a.rel[target] || 0) + giftDelta, -100, 100);
    b.rel[a.id] = R.clamp((b.rel[a.id] || 0) + giftDelta, -100, 100);
    addLog(st, 'diplo', a.name + '向' + b.name + '赠礼，两国关系改善。', civId);
    return { ok: true, msg: '已向' + b.name + '赠礼，关系 +' + fmt(giftDelta) };
  }
  function marriageTie(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b || !b.alive) return { ok: false, msg: '对象不存在' };
    if (civId === target) return { ok: false, msg: '不能与本国联姻' };
    if (isWar(st, civId, target)) return { ok: false, msg: '两国交战中，无法联姻' };
    if ((a.rel[target] || 0) < -10 || (b.rel[civId] || 0) < -10) return { ok: false, msg: '两国嫌隙太深，对方不愿联姻（关系须不低于 -10）' };
    if (a.gold < 20) return { ok: false, msg: '聘礼不足（需 20 金）' };
    a.gold -= 20;
    a.rel[target] = R.clamp((a.rel[target] || 0) + 15, -100, 100);
    b.rel[civId] = R.clamp((b.rel[civId] || 0) + 15, -100, 100);
    a.marriageTies = a.marriageTies || {}; b.marriageTies = b.marriageTies || {};
    a.marriageTies[target] = true; b.marriageTies[civId] = true;
    var spouse = makeChar(st, { civId: civId, age: 18 + R.randInt(st, 12), gender: R.chance(st, 0.5) ? 'm' : 'f', positive: true, bias: R.pick(st, ['charisma', 'intrigue', 'stewardship']), quality: 2, traits: 2, opinion: 25 + R.randInt(st, 25) });
    spouse.fromMarriage = target;
    addLog(st, 'diplo', a.name + '与' + b.name + '联姻，结为姻亲；' + b.name + '宗室' + spouse.name + '入朝。', civId);
    return { ok: true, msg: '与' + b.name + '联姻成功：关系 +15，两国结为姻亲；宗室' + spouse.name + '入朝为臣。' };
  }
  // 0.7.24 战争疲劳：交战国有厌战值（0–100），岁末累加（0.7.31b 回调：每战 +1.0，多线 +0.4/场）；
  // ≥60 每年稳定 -1、≥85 每年稳定 -2（厌战最多把稳定压到 30，不直接压垮国家）；和平后每年 -6。
  function processWarWeariness(st) {
    if (!st || !st.civs) return;
    st.civs.forEach(function (civ) {
      if (!civ || !civ.alive) return;
      var ex = (typeof civ.warExhaustion === 'number' && isFinite(civ.warExhaustion)) ? civ.warExhaustion : 0;
      var n = (civ.wars || []).length;
      if (n > 0) {
        var old = ex;
        ex = Math.min(100, ex + 1.0 + 0.4 * (n - 1));
        var drag = ex >= 85 ? 2 : (ex >= 60 ? 1 : 0);
        if (drag > 0 && civ.stability > 30) civ.stability = R.clamp(Math.max(30, civ.stability - drag), 0, 100);
        if (civ.id === st.playerCiv && ((old < 60 && ex >= 60) || (old < 85 && ex >= 85))) {
          var msg = '战争疲劳升至 ' + Math.round(ex) + '：厌战情绪蔓延，此后每年稳定 -' + drag + '（最低压到 30）。';
          addLog(st, 'war', msg, civ.id); notify(st, civ.id, msg);
        }
      } else ex = Math.max(0, ex - 6);
      civ.warExhaustion = ex;
    });
  }
  // 0.7.24 和约条款：可选白和 / 索赔款 / 索割一城（要在战场上压住对方）
  function cessionCandidates(st, a, b) {
    var out = [];
    if (!a || !b) return out;
    (b.cities || []).forEach(function (cid) {
      var c = getCity(st, cid); if (!c) return;
      if (c.id === b.capitalCityId) return; // 都城不割
      var pressed = false;
      for (var i = 0; i < st.armies.length; i++) {
        var ar = st.armies[i];
        if (ar.owner === a.id && ar.divisions.length && M.tileDist(st, ar.tile, c.tile) <= 2) { pressed = true; break; }
      }
      if (!pressed) {
        var nbs = M.neighborsOfTile(st, c.tile);
        for (var k = 0; k < nbs.length; k++) { var nt = st.tiles[nbs[k]]; if (nt && nt.owner === a.id) { pressed = true; break; } }
      }
      if (pressed) out.push(c);
    });
    out.sort(function (x, y) { return (x.pop || 0) - (y.pop || 0); });
    return out;
  }
  function peaceDemandOptions(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b || !isWar(st, civId, target)) return null;
    var myP = civMilitaryPower(st, a), theirP = civMilitaryPower(st, b);
    var adv = myP / Math.max(1, theirP);
    var ex = b.warExhaustion || 0, stab = b.stability || 0;
    var indAmount = Math.min(300, Math.max(5, Math.floor(Math.min(b.gold || 0, Math.round((b.gold * 0.3 + 20) / 5) * 5))));
    var indOk = indAmount >= 5 && (adv >= 1.25 || ex >= 60 || stab < 30);
    var cnd = cessionCandidates(st, a, b)[0] || null;
    var cesOk = !!cnd && (adv >= 1.6 || (ex >= 70 && adv >= 1.1) || (stab < 20 && adv >= 1.2));
    var goal = (a.warGoals && a.warGoals[target]) ? a.warGoals[target].goal : 'conquest';
    return {
      white: { ok: true, note: '白和：双方停战，不割地不赔款。对方越厌战、越久战越可能接受。' },
      indemnity: { ok: indOk, amount: indAmount, note: indOk ? ('索赔款 ' + indAmount + ' 金：须我方军力占优、或对方厌战 ≥60、或对方稳定 <30。') : '对方尚未到肯赔款的地步（须军力占优 ≥1.25 倍、或对方厌战 ≥60、或稳定 <30）。' },
      cession: { ok: cesOk, cityId: cnd ? cnd.id : null, cityName: cnd ? cnd.name : '', note: cesOk ? ('索割 ' + cnd.name + '：该城邻近我军或我国疆土，且对方已被打疼。') : '暂无可索割之城（须我军抵近其非都城城市，且军力 ≥1.6 倍、或对方厌战 ≥70 且军力占优、或对方稳定 <20 且军力 ≥1.2 倍）。' },
      goal: goal, advantage: adv, enemyExhaustion: ex
    };
  }
  function cedeCity(st, city, fromCiv, toCiv) {
    if (!city || !fromCiv || !toCiv) return false;
    var lostWonders = (fromCiv.id === st.playerCiv && city.wonders) ? city.wonders.slice() : [];
    if (city.governorId) { var og = getChar(st, city.governorId); if (og && og.governs === city.id) og.governs = null; city.governorId = null; }
    city.owner = toCiv.id;
    if (lostWonders.length) lostWonders.forEach(function (wid) { noteWonderLost(st, fromCiv, wid, toCiv.id, city.id, 'capture'); });
    city.queue = []; city.prodStock = 0;
    st.tiles.forEach(function (t) { if (t.cityId === city.id) t.owner = toCiv.id; });
    // 城内守军撤回本国（无城可退则溃散）
    var dest = nearestOwnCityTile(st, fromCiv, city.tile, city.id);
    st.armies.slice().forEach(function (a) {
      if (a.tile !== city.tile || a.owner !== fromCiv.id) return;
      if (a.settler) { removeArmy(st, a); return; }
      if (dest === null) { removeArmy(st, a); return; }
      relocateArmy(st, a, dest);
    });
    fromCiv.cities = fromCiv.cities.filter(function (x) { return x !== city.id; });
    if (toCiv.cities.indexOf(city.id) < 0) toCiv.cities.push(city.id);
    var wasCap = (fromCiv.capitalCityId === city.id) || !!city.capital;
    if (wasCap) {
      city.capital = false;
      if (fromCiv.cities.length) { fromCiv.capitalCityId = fromCiv.cities[0]; var nc = getCity(st, fromCiv.capitalCityId); if (nc) nc.capital = true; }
    }
    toCiv.prestige = (toCiv.prestige || 0) + 4;
    fromCiv.stability = R.clamp(fromCiv.stability - 4, 0, 100);
    if (!fromCiv.cities.length) destroyCiv(st, fromCiv, toCiv);
    if (st.provinces) rebuildProvinces(st);
    var msg = '【割城】' + fromCiv.name + '将' + city.name + '割让给' + toCiv.name + '。';
    addLog(st, 'diplo', msg, toCiv.id); notify(st, toCiv.id, msg);
    if (fromCiv.alive) notify(st, fromCiv.id, toCiv.name + '索割' + city.name + '，和约生效，该城易主。');
    return true;
  }
  function tryPeace(st, civId, target, terms) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b || !a.alive || !b.alive) return { ok: false, msg: '对象不存在' };
    if (a.wars.indexOf(target) < 0 || b.wars.indexOf(civId) < 0) return { ok: false, msg: '并未交战' };
    if (target === st.playerCiv) { setPeace(st, civId, target); return { ok: true, msg: '和议已成' }; }
    var kind = 'white';
    if (terms && typeof terms === 'object') kind = terms.kind || 'white';
    else if (typeof terms === 'string' && terms) kind = terms;
    var myP = civMilitaryPower(st, a), theirP = civMilitaryPower(st, b);
    var since = (a.warSince && a.warSince[target]) || st.turn;
    var dur = st.turn - since;
    var adv = myP / Math.max(1, theirP);
    var ex = b.warExhaustion || 0, stab = (typeof b.stability === 'number') ? b.stability : 55;
    var objection = '对方占优时不会罢兵：须我方总军力达到对方约 1.43 倍以上、或战事拖满 8 年后（每年 35% 机会）、或对方稳定度低于 25（50% 机会）；对方厌战越高越肯谈和。';
    if (kind === 'white') {
      var accept = false;
      if (theirP < myP * 0.7) accept = true;
      else if (dur >= 8 && R.chance(st, 0.35)) accept = true;
      else if (stab < 25 && R.chance(st, 0.5)) accept = true;
      else if (ex >= 50 && R.chance(st, Math.min(0.9, 0.15 + (ex - 50) * 0.01))) accept = true;
      if (accept) { setPeace(st, civId, target); return { ok: true, msg: b.name + '接受和议（白和）' }; }
      return { ok: false, msg: b.name + '拒绝议和——' + objection };
    }
    if (kind === 'indemnity') {
      var amount = Math.min(300, Math.max(5, Math.floor(Math.min(b.gold || 0, Math.round((b.gold * 0.3 + 20) / 5) * 5))));
      if (amount < 5) return { ok: false, msg: b.name + '国库空虚，无款可赔' };
      var base = (adv >= 1.25 || ex >= 60 || stab < 30);
      var chance = Math.min(0.95, 0.25 + Math.max(0, adv - 1) * 0.5 + ex * 0.004);
      if (base && (chance >= 0.9 || R.chance(st, chance))) {
        b.gold -= amount; a.gold += amount;
        var tg = a.warGoals && a.warGoals[target];
        if (tg && tg.goal === 'tribute' && !tg.achieved) { tg.achieved = true; a.prestige = (a.prestige || 0) + 3; }
        setPeace(st, civId, target);
        var im = '【和约】' + b.name + '向' + a.name + '赔款 ' + amount + ' 金，两国罢兵。';
        addLog(st, 'diplo', im, civId); notify(st, civId, im); notify(st, target, im);
        return { ok: true, msg: b.name + '接受赔款和约：获赔 ' + amount + ' 金' + (tg && tg.goal === 'tribute' ? '（战争目标「索贡」达成：威望 +3）' : '') };
      }
      var why = !base ? '对方未到肯赔款的地步（须我方军力 ≥1.25 倍、或对方厌战 ≥60、或稳定 <30）' : '对方拒绝了赔款条件';
      return { ok: false, msg: b.name + '拒绝——' + why + '。' };
    }
    if (kind === 'cession') {
      var cnd = cessionCandidates(st, a, b)[0];
      if (!cnd) return { ok: false, msg: '暂无可索割之城：须我军抵近其非都城城市，且对方已被打疼。' };
      var strong = (adv >= 1.6 || (ex >= 70 && adv >= 1.1) || (stab < 20 && adv >= 1.2));
      var cchance = Math.min(0.9, 0.3 + Math.max(0, adv - 1) * 0.4 + ex * 0.004);
      if (strong && (cchance >= 0.9 || R.chance(st, cchance))) {
        var cname = cnd.name;
        var done = cedeCity(st, cnd, b, a);
        if (!done) return { ok: false, msg: '割城未能执行' };
        setPeace(st, civId, target);
        var cm2 = '【和约】' + b.name + '割让' + cname + '给' + a.name + '，两国罢兵。';
        addLog(st, 'diplo', cm2, civId);
        return { ok: true, msg: b.name + '割让' + cname + '，和议已成' };
      }
      var cwhy = !strong ? '对方尚未到肯割城的地步（须我军军力 ≥1.6 倍、或对方厌战 ≥70 且军力占优、或对方稳定 <20 且军力 ≥1.2 倍）' : '对方拒绝割城';
      return { ok: false, msg: b.name + '拒绝——' + cwhy + '。' };
    }
    return { ok: false, msg: '未知的和约条款' };
  }
  // 0.5.0：回应 AI 的求和提案（可能带赔款）
  function answerPeaceOffer(st, civId, accept) {
    st.peaceOffers = st.peaceOffers || [];
    var idx = -1;
    for (var i = 0; i < st.peaceOffers.length; i++) if (st.peaceOffers[i].civ === civId) { idx = i; break; }
    if (idx < 0) return { ok: false, msg: '没有这份求和提案' };
    var offer = st.peaceOffers[idx];
    var payer = getCiv(st, st.playerCiv), asker = getCiv(st, civId);
    if (!accept) {
      st.peaceOffers.splice(idx, 1);
      if (asker) asker.rel[st.playerCiv] = R.clamp((asker.rel[st.playerCiv] || 0) - 10, -100, 100);
      return { ok: true, msg: '已拒绝求和' };
    }
    var tribute = Math.max(0, Math.floor(offer.tribute || 0));
    if (payer.gold < tribute) return { ok: false, msg: '国库不足（需赔款 ' + tribute + ' 金），可先回绝' };
    if (tribute > 0) { payer.gold -= tribute; if (asker) asker.gold += tribute; }
    // 0.7.27 Phase2：对方战败求和时愿意割城——用同一套 cedeCity 规则过户
    var cedeName = '';
    if (offer.cedeCityId) {
      var ccity = getCity(st, offer.cedeCityId);
      if (!ccity || ccity.owner !== civId || !asker) { st.peaceOffers.splice(idx, 1); return { ok: false, msg: '对方允诺割让的城市已不在其手，提案作废' }; }
      cedeName = ccity.name;
      if (!cedeCity(st, ccity, asker, payer)) { st.peaceOffers.splice(idx, 1); return { ok: false, msg: '割城未能执行' }; }
    }
    st.peaceOffers.splice(idx, 1);
    setPeace(st, civId, st.playerCiv);
    addLog(st, 'diplo', '【议和】' + payer.name + '接受' + (asker ? asker.name : '') + '的求和' + (tribute > 0 ? '（赔款 ' + tribute + ' 金）' : '') + (cedeName ? '（割让 ' + cedeName + '）' : '') + '。', st.playerCiv);
    return { ok: true, msg: '和议已成' + (tribute > 0 ? '（赔款 ' + tribute + ' 金）' : '') + (cedeName ? '（获割让 ' + cedeName + '）' : '') };
  }
  // 0.5.0：大国索贡 / 回应索贡
  function demandTribute(st, fromId, toId) {
    var a = getCiv(st, fromId), b = getCiv(st, toId); if (!a || !b) return;
    st.tributeDemands = st.tributeDemands || [];
    if (st.tributeDemands.some(function (x) { return x.from === fromId; })) return;
    var amount = Math.min(200, Math.max(25, Math.round((b.gold || 0) * 0.15 / 5) * 5));
    st.tributeDemands.push({ from: fromId, amount: amount, year: st.year });
    notify(st, toId, a.name + '遣使索贡：要我方献金 ' + amount + '，否则兵戎相见。');
    addLog(st, 'diplo', '【索贡】' + a.name + '恃强索贡，要我方献金 ' + amount + '。', toId);
  }
  function answerTribute(st, fromId, accept) {
    st.tributeDemands = st.tributeDemands || [];
    var idx = -1; for (var i = 0; i < st.tributeDemands.length; i++) if (st.tributeDemands[i].from === fromId) { idx = i; break; }
    if (idx < 0) return { ok: false, msg: '没有这份索贡要求' };
    var d = st.tributeDemands[idx]; var a = getCiv(st, fromId), b = getCiv(st, st.playerCiv);
    if (!a || !b) { st.tributeDemands.splice(idx, 1); return { ok: false, msg: '对象不存在' }; }
    if (accept) {
      if (b.gold < d.amount) return { ok: false, msg: '国库不足（需 ' + d.amount + ' 金）' };
      b.gold -= d.amount; a.gold += d.amount;
      a.truceUntil = a.truceUntil || {}; b.truceUntil = b.truceUntil || {};
      a.truceUntil[b.id] = st.turn + 5; b.truceUntil[a.id] = st.turn + 5;
      b.rel[a.id] = R.clamp((b.rel[a.id] || 0) + 8, -100, 100); a.rel[b.id] = R.clamp((a.rel[b.id] || 0) + 8, -100, 100);
      st.tributeDemands.splice(idx, 1);
      addLog(st, 'diplo', '【纳贡】' + b.name + '向' + a.name + '献金 ' + d.amount + '，换得 5 年停战。', b.id);
      notify(st, b.id, '已向' + a.name + '献金 ' + d.amount + '，两国停战 5 年。');
      return { ok: true, msg: '已纳贡，停战 5 年' };
    }
    st.tributeDemands.splice(idx, 1);
    a.rel[b.id] = R.clamp((a.rel[b.id] || 0) - 25, -100, 100);
    a.warPlan = a.warPlan || {}; a.warPlan[b.id] = st.turn + 1;
    addLog(st, 'diplo', '【拒贡】' + b.name + '拒绝' + a.name + '的索贡，两国交恶。', b.id);
    notify(st, b.id, '拒绝索贡：' + a.name + '大为不悦，恐将用兵。');
    return { ok: true, msg: '已拒绝索贡' };
  }
  // 0.5.0 防守可读：敌军逼近己城（≤3 格）与城防过低（hp < 60%）
  function warThreats(st, civ) {
    var out = { approaching: [], weak: [] };
    if (!civ || !civ.alive) return out;
    var myCities = civ.cities.map(function (id) { return getCity(st, id); }).filter(Boolean);
    st.armies.forEach(function (a) {
      if (a.owner === civ.id || a.owner === null || !a.divisions.length) return;
      if (a.owner !== -1 && !isWar(st, civ.id, a.owner)) return;
      for (var i = 0; i < myCities.length; i++) {
        var d = M.tileDist(st, a.tile, myCities[i].tile);
        if (d <= 3) { out.approaching.push({ name: a.owner === -1 ? '流寇' : getCiv(st, a.owner).name, city: myCities[i].name, dist: d, divisions: a.divisions.length }); break; }
      }
    });
    myCities.forEach(function (c) { if (c.hp < c.maxHp * 0.6) out.weak.push(c.name); });
    return out;
  }
  // 0.5.0 一键应对：紧急征召（花金+人力，立刻编成一队；3 年一次）
  function emergencyLevy(st, civ, cityId) {
    if (!civ || !civ.alive) return { ok: false, msg: '无此国' };
    if (civ.lastLevyTurn !== undefined && st.turn - civ.lastLevyTurn < 3) return { ok: false, msg: '紧急征召需间隔 3 年（上次在第 ' + civ.lastLevyTurn + ' 回合）' };
    var city = cityId ? getCity(st, cityId) : getCity(st, civ.capitalCityId || civ.cities[0]);
    if (!city || city.owner !== civ.id) return { ok: false, msg: '没有可征召的城邑' };
    var tplId = null;
    civ.templates.forEach(function (tid) { if (tplId) return; var t = st.templates[tid]; if (t && t.name === '步弓队' && templateAvailable(st, civ, t)) tplId = tid; });
    if (!tplId) civ.templates.forEach(function (tid) { if (tplId) return; var t = st.templates[tid]; if (t && templateAvailable(st, civ, t)) tplId = tid; });
    if (!tplId) return { ok: false, msg: '没有可用的编制' };
    var tc = LC.deriveTemplate(st.templates[tplId].comp);
    var goldCost = Math.max(30, Math.round(tc.gold * 1.5)), mpCost = Math.max(12, Math.round(tc.manpower * 1.2));
    if (civ.gold < goldCost) return { ok: false, msg: '国库不足（需 ' + goldCost + ' 金）' };
    if (civ.manpower < mpCost) return { ok: false, msg: '人力不足（需 ' + mpCost + '）' };
    civ.gold -= goldCost; civ.manpower -= mpCost; civ.lastLevyTurn = st.turn;
    spawnDivisionAt(st, civ, city, tplId);
    addLog(st, 'army', civ.name + '紧急征召乡勇，在' + city.name + '编成一队新军（耗 ' + goldCost + ' 金、' + mpCost + ' 人力）。', civ.id);
    notify(st, civ.id, '紧急征召：' + city.name + ' 编成一队「' + st.templates[tplId].name + '」（花费 ' + goldCost + ' 金、' + mpCost + ' 人力）');
    return { ok: true, msg: '紧急征召：' + city.name + ' 编成一队「' + st.templates[tplId].name + '」' };
  }
  // ---------- 0.7.2 世界大战（100 年后解锁；五国全部卷入同一场多方大战才触发） ----------
  var WORLD_WAR_YEAR = 101;
  function ensureWorldWarState(st) { if (st.worldWar === undefined) st.worldWar = null; return st; }
  function pushCivSpirit(st, civ, sid) {
    if (!civ || !sid || !C.ERA_SPIRIT_BY_ID[sid]) return false;
    if (!civ.spirits) civ.spirits = [];
    if (civ.spirits.indexOf(sid) >= 0) return false;
    if (civ.spirits.length >= 4) civ.spirits.shift();
    civ.spirits.push(sid);
    return true;
  }
  function giveRulerTrait(civ, ruler, tid) {
    if (!ruler || !tid || !C.TRAITS[tid]) return false;
    if (!ruler.traits) ruler.traits = [];
    if (ruler.traits.indexOf(tid) >= 0) return false;
    ruler.traits.push(tid);
    return true;
  }
  // 五个国家俱在、每国都与别国交战、且战争图连通（单一多方大战）才爆发
  function checkWorldWar(st) {
    ensureWorldWarState(st);
    if (st.worldWar && st.worldWar.active) return false;
    if (!st.year || st.year < WORLD_WAR_YEAR) return false;
    var alive = st.civs.filter(function (c) { return c.alive; });
    if (alive.length !== 5) return false;
    for (var i = 0; i < alive.length; i++) {
      var has = false;
      for (var j = 0; j < alive.length; j++) if (i !== j && isWar(st, alive[i].id, alive[j].id)) { has = true; break; }
      if (!has) return false;
    }
    var ids = alive.map(function (c) { return c.id; });
    var seen = {}; var q = [ids[0]]; seen[ids[0]] = 1;
    for (var qi = 0; qi < q.length; qi++) {
      for (var k = 0; k < ids.length; k++) if (!seen[ids[k]] && isWar(st, q[qi], ids[k])) { seen[ids[k]] = 1; q.push(ids[k]); }
    }
    if (q.length !== ids.length) return false;
    // 阵营划分：战争图二染色（不能二染则为五国混战）
    var color = {}, okBip = true;
    var bfs = [ids[0]]; color[ids[0]] = 0;
    for (var bi = 0; bi < bfs.length; bi++) {
      for (var m = 0; m < ids.length; m++) {
        var v = ids[m]; if (v === bfs[bi] || !isWar(st, bfs[bi], v)) continue;
        if (color[v] === undefined) { color[v] = 1 - color[bfs[bi]]; bfs.push(v); }
        else if (color[v] === color[bfs[bi]]) okBip = false;
      }
    }
    var sideA = [], sideB = [];
    if (okBip) ids.forEach(function (id) { (color[id] === 1 ? sideB : sideA).push(id); });
    else sideA = ids.slice();
    st.worldWar = { active: true, startYear: st.year, participants: ids.slice(), sideA: sideA, sideB: sideB, winners: [], losers: [] };
    st.eraEvents = st.eraEvents || [];
    st.eraEvents.push({ stage: -2, title: '世界大战爆发', text: '百年已过，列国积怨已深，五国尽入战局，兵连祸结，天下再无旁观之国。此战将决定此后数十年的格局。', year: st.year, war: true });
    addLog(st, 'war', '【世界大战】五国尽入战局，天下大乱！', null);
    st.civs.forEach(function (c) { if (c.alive) notify(st, c.id, '【世界大战】五国尽入战局，天下大乱！'); });
    return true;
  }
  function processWorldWar(st) {
    ensureWorldWarState(st);
    var ww = st.worldWar;
    if (!ww || !ww.active) return null;
    var alive = st.civs.filter(function (c) { return c.alive; });
    var alivePart = alive.filter(function (c) { return (ww.participants || []).indexOf(c.id) >= 0; });
    var anyWar = false;
    for (var i = 0; i < alivePart.length && !anyWar; i++) for (var j = i + 1; j < alivePart.length; j++) if (isWar(st, alivePart[i].id, alivePart[j].id)) { anyWar = true; break; }
    var end = alivePart.length <= 1 || !anyWar;
    if (!end) return null;
    // 胜负：一方阵营全灭 → 另一方胜；若全体停战或混战难分，按终局评分第一名定胜
    var aAlive = (ww.sideA || []).filter(function (id) { var c = getCiv(st, id); return c && c.alive; });
    var bAlive = (ww.sideB || []).filter(function (id) { var c = getCiv(st, id); return c && c.alive; });
    var winners = [];
    if (alivePart.length === 1) winners = [alivePart[0].id];
    else if (ww.sideB && ww.sideB.length) {
      if (aAlive.length && !bAlive.length) winners = aAlive.slice();
      else if (bAlive.length && !aAlive.length) winners = bAlive.slice();
    }
    if (!winners.length) {
      var ev = evaluate(st);
      for (var r = 0; r < ev.rows.length; r++) if (alivePart.some(function (c) { return c.id === ev.rows[r].civId; })) { winners = [ev.rows[r].civId]; break; }
    }
    var aliveIds = alivePart.map(function (c) { return c.id; });
    var losers = aliveIds.filter(function (id) { return winners.indexOf(id) < 0; });
    // 固定词条：胜者「世界大战的胜利者」（负面精神），败者「世界大战的战败者」；特质给现任君主
    alivePart.forEach(function (c) {
      var ruler = getRuler(st, c);
      if (winners.indexOf(c.id) >= 0) {
        pushCivSpirit(st, c, 'sp_ww_winner'); giveRulerTrait(c, ruler, 'mt_ww_winner');
        notify(st, c.id, '【世界大战】' + c.name + '赢得世界大战：国家精神「世界大战的胜利者」、君主特质「世界大战的胜利者」。');
      } else {
        pushCivSpirit(st, c, 'sp_ww_loser'); giveRulerTrait(c, ruler, 'mt_ww_loser');
        notify(st, c.id, '【世界大战】' + c.name + '在世界大战中落败：国家精神「世界大战的战败者」、君主特质「世界大战的战败者」。');
      }
    });
    ww.active = false; ww.endYear = st.year; ww.winners = winners; ww.losers = losers;
    var winNames = winners.map(function (id) { var c = getCiv(st, id); return c ? c.name : ''; }).join('、');
    var msg = '【世界大战】战事落幕：' + (winNames || '无人') + '胜出。胜者得「世界大战的胜利者」（负面精神），败者得「世界大战的战败者」。';
    addLog(st, 'war', msg, null);
    st.eraEvents = st.eraEvents || [];
    st.eraEvents.push({ stage: -2, title: '世界大战落幕', text: msg, year: st.year, war: true });
    return ww;
  }
  // ---------- 1.0 附庸与朝贡 · 多条款和约 ----------
  // 状态约定：vassal.overlord = 宗主国 id（数字）；overlord.vassals = [附庸国 id]（去重维护）
  function ensureVassalList(civ) {
    if (!civ) return [];
    if (!Array.isArray(civ.vassals)) civ.vassals = [];
    return civ.vassals;
  }
  // a 是否为 b 的附庸
  function isVassalOf(st, a, b) {
    var ca = getCiv(st, a);
    if (!ca || ca.overlord === null || ca.overlord === undefined) return false;
    return Number(ca.overlord) === Number(b);
  }
  // civId 的宗主国（无则 null）
  function vassalOf(st, civId) {
    var c = getCiv(st, civId);
    if (!c || c.overlord === null || c.overlord === undefined) return null;
    return getCiv(st, c.overlord) || null;
  }
  // 实际扶为附庸：写 overlord/vassals/双向关系并记【附庸】日志（停战由调用方负责）
  function installVassal(st, overlord, target) {
    target.overlord = overlord.id;
    var vs = ensureVassalList(overlord);
    if (vs.indexOf(target.id) < 0) vs.push(target.id);
    target.rel = target.rel || {};
    overlord.rel = overlord.rel || {};
    if ((target.rel[overlord.id] || 0) < 60) target.rel[overlord.id] = 60;
    if ((overlord.rel[target.id] || 0) < 40) overlord.rel[target.id] = 40;
    addLog(st, 'diplo', '【附庸】' + target.name + '向' + overlord.name + '称臣纳贡，两国罢兵。', overlord.id);
    notify(st, overlord.id, target.name + '向我国称臣纳贡，两国罢兵。');
    notify(st, target.id, '我国已向' + overlord.name + '称臣纳贡，两国罢兵。');
  }
  // 招附庸：须在交战中；门槛：军力≥对方 1.8 倍，或对方仅余 ≤1 城，或对方稳定 <20 且军力≥1.3 倍
  function tryVassalize(st, overlordId, targetId) {
    var overlord = getCiv(st, overlordId), target = getCiv(st, targetId);
    if (!overlord || !target || !overlord.alive || !target.alive) return { ok: false, msg: '对象不存在' };
    if (overlord.id === target.id) return { ok: false, msg: '不可自附' };
    if (target.overlord !== null && target.overlord !== undefined) {
      var oldO = getCiv(st, target.overlord);
      return { ok: false, msg: target.name + '已向' + (oldO ? oldO.name : '他国') + '称臣，不可再招' };
    }
    if (!isWar(st, overlordId, targetId)) return { ok: false, msg: '与' + target.name + '并未交战，无从迫其称臣' };
    var myP = civMilitaryPower(st, overlord), theirP = civMilitaryPower(st, target);
    var adv = myP / Math.max(1, theirP);
    var fewCities = (target.cities || []).length <= 1 && adv >= 1.3;
    var unstable = (target.stability || 0) < 20 && adv >= 1.3;
    if (!(adv >= 1.8 || fewCities || unstable)) {
      return { ok: false, msg: '对方不愿称臣（须军力≥其 1.8 倍，或其仅余 1 城且军力≥1.3 倍，或其稳定<20 且军力≥1.3 倍，当前 ' + adv.toFixed(2) + ' 倍）' };
    }
    setPeace(st, overlordId, targetId);
    installVassal(st, overlord, target);
    return { ok: true, msg: target.name + '向我国称臣纳贡，已为附庸，两国罢兵。' };
  }
  // 岁末朝贡：附庸每年纳 gold 的 8%（gold≥12 时至少 1 金）给宗主；已亡附庸从名单移除
  function processVassalTribute(st) {
    var paid = 0, total = 0;
    if (!st || !st.civs) return { paid: 0, total: 0 };
    st.civs.forEach(function (civ) {
      if (!civ || civ.overlord === null || civ.overlord === undefined) return;
      var overlord = getCiv(st, civ.overlord);
      if (!overlord) { civ.overlord = null; return; }
      if (!civ.alive) {
        if (Array.isArray(overlord.vassals)) overlord.vassals = overlord.vassals.filter(function (x) { return x !== civ.id; });
        civ.overlord = null;
        return;
      }
      if (!overlord.alive) return;
      if (isWar(st, civ.id, overlord.id)) return;
      var gold = Math.max(0, civ.gold || 0);
      var tribute = Math.floor(gold * 0.08);
      if (tribute < 1 && gold >= 12) tribute = 1;
      if (tribute > gold) tribute = gold;
      if (tribute <= 0) return;
      civ.gold = gold - tribute;
      overlord.gold = (overlord.gold || 0) + tribute;
      civ.tributePaidTotal = (civ.tributePaidTotal || 0) + tribute;
      var msg = '【朝贡】' + civ.name + '向' + overlord.name + '纳贡 ' + tribute + ' 金。';
      addLog(st, 'diplo', msg, overlord.id);
      notify(st, overlord.id, msg);
      notify(st, civ.id, '【朝贡】我国向' + overlord.name + '纳贡 ' + tribute + ' 金。');
      paid++; total += tribute;
    });
    return { paid: paid, total: total };
  }
  // 多条款和约：先以战线为界割城停战，再按 opts 追加赔款 / 附庸
  function tryGrandPeace(st, civId, targetId, armyIds, opts) {
    var civ = getCiv(st, civId), target = getCiv(st, targetId);
    var res = tryFrontierPeace(st, civId, targetId, armyIds);
    if (!res || !res.ok) return { ok: false, msg: (res && res.msg) || '和约未能达成', cities: [], indemnity: 0 };
    opts = opts || {};
    var amount = 0;
    if (opts.indemnity && target && target.alive && (target.gold || 0) >= 5) {
      amount = Math.min(300, Math.max(5, Math.round(((target.gold || 0) * 0.25 + 10) / 5) * 5));
      if (amount > (target.gold || 0)) amount = Math.floor(target.gold || 0);
      if (amount > 0) {
        target.gold = (target.gold || 0) - amount;
        civ.gold = (civ.gold || 0) + amount;
        addLog(st, 'diplo', '【和约】' + target.name + '另向' + civ.name + '赔款 ' + amount + ' 金。', civId);
        notify(st, civId, '和约另获' + target.name + '赔款 ' + amount + ' 金。');
      }
    }
    var madeVassal = false;
    if (opts.vassalize && target && target.alive && (target.overlord === null || target.overlord === undefined)) {
      var adv = civMilitaryPower(st, civ) / Math.max(1, civMilitaryPower(st, target));
      if (adv >= 1.8) { installVassal(st, civ, target); madeVassal = true; }
    }
    var msg = res.msg || '和约已成';
    if (amount > 0) msg += '（另赔款 ' + amount + ' 金）';
    if (madeVassal) msg += '（' + target.name + '称臣纳贡）';
    return { ok: true, msg: msg, cities: res.cities, indemnity: amount };
  }
  // ---------- 编制 / 征募 ----------
  function addTemplate(st, civ, name, comp) {
    if (!civ.alive) return { ok: false };
    var clean = sanitizeComp(comp);
    var count = LC.deriveTemplate(clean).count;
    if (count < 1) return { ok: false, msg: '编制至少要有 1 队兵' };
    if (count > 12) return { ok: false, msg: '编制最多 12 队兵' };
    if (civ.templates.length >= 8) return { ok: false, msg: '编制数量已达上限（8）' };
    name = (name || '').trim().slice(0, 8) || ('新编制' + (civ.templates.length + 1));
    var id = makeTemplate(st, civ.id, name, clean);
    civ.templates.push(id);
    return { ok: true, id: id, msg: '已创建编制「' + name + '」' };
  }
  function updateTemplate(st, civ, tplId, name, comp) {
    var tpl = getTemplate(st, tplId);
    if (!tpl || tpl.ownerId !== civ.id) return { ok: false, msg: '编制不存在' };
    var clean = sanitizeComp(comp);
    var count = LC.deriveTemplate(clean).count;
    if (count < 1) return { ok: false, msg: '编制至少要有 1 队兵' };
    if (count > 12) return { ok: false, msg: '编制最多 12 队兵' };
    if (name && name.trim()) tpl.name = name.trim().slice(0, 8);
    tpl.comp = clean;
    return { ok: true, msg: '编制「' + tpl.name + '」已更新（现有部队随之调整）' };
  }
  function deleteTemplate(st, civ, tplId) {
    var tpl = getTemplate(st, tplId);
    if (!tpl || tpl.ownerId !== civ.id) return { ok: false, msg: '编制不存在' };
    if (civ.templates.length <= 1) return { ok: false, msg: '至少保留一个编制' };
    for (var i = 0; i < st.armies.length; i++) {
      for (var j = 0; j < st.armies[i].divisions.length; j++) if (st.armies[i].divisions[j].tpl === tplId) return { ok: false, msg: '尚有部队使用此编制' };
    }
    for (var c = 0; c < st.cities.length; c++) {
      var cty = st.cities[c];
      if (cty.owner !== civ.id) continue;
      for (var q = 0; q < cty.queue.length; q++) if (cty.queue[q].tplId === tplId) return { ok: false, msg: '该编制正在征募队列中' };
    }
    civ.templates = civ.templates.filter(function (x) { return x !== tplId; });
    delete st.templates[tplId];
    return { ok: true, msg: '已删除编制' };
  }
  // 0.7.20 生产队列：每项默认均分（weight=1），progress 记录已投入的生产力
  function pushQueueItem(city, item) {
    if (typeof item.weight !== 'number' || !isFinite(item.weight)) item.weight = 1;
    if (typeof item.progress !== 'number' || !isFinite(item.progress)) item.progress = 0;
    city.queue.push(item);
    return item;
  }
  function queueBuilding(st, civ, cityId, buildingId) {
    var city = getCity(st, cityId), b = C.BUILDING_BY_ID[buildingId];
    if (!city || !b || city.owner !== civ.id) return { ok: false, msg: '无法建造' };
    if (city.kind === 'town') return { ok: false, msg: '镇没有营造队列，请先花金升格为城' };
    if (city.queue.length >= 6) return { ok: false, msg: '营造队列已满（6）' };
    if (city.buildings.indexOf(buildingId) >= 0) return { ok: false, msg: '该城已有此建筑' };
    for (var i = 0; i < city.queue.length; i++) if (city.queue[i].kind === 'building' && city.queue[i].id === buildingId) return { ok: false, msg: '已在营造队列中' };
    if (b.req && civ.techs.indexOf(b.req) < 0) return { ok: false, msg: '需要科技：' + C.TECH_BY_ID[b.req].name };
    if (b.id === 'port' && !cityHasCoast(st, city)) return { ok: false, msg: '本城不临海，无法修建港口' };
    pushQueueItem(city, { kind: 'building', id: b.id, name: b.name, cost: b.cost });
    return { ok: true };
  }
  function queueDivision(st, civ, cityId, tplId) {
    var city = getCity(st, cityId), tpl = getTemplate(st, tplId);
    if (!city || !tpl || city.owner !== civ.id || tpl.ownerId !== civ.id) return { ok: false, msg: '无法征募' };
    if (city.kind === 'town') return { ok: false, msg: '镇没有营造队列，请先花金升格为城' };
    if (city.queue.length >= 6) return { ok: false, msg: '营造队列已满（6）' };
    if (!templateAvailable(st, civ, tpl)) return { ok: false, msg: '编制中有尚未解锁的兵种' };
    var t = LC.deriveTemplate(tpl.comp);
    // 0.7.24 地方兵源：省内征募按省的兵源折扣结算（发展/行政/总督/清廉；开局为 0 折，等同原价）
    var cm = recruitCostInfo(st, civ, city, t);
    if (civ.gold < cm.gold - 0.001) return { ok: false, msg: '国库不足（需 ' + cm.gold + ' 金' + (cm.goldOff > 0 ? '，已计省兵源折扣' : '') + '）' };
    if (civ.manpower < cm.manpower) return { ok: false, msg: '人力不足（需 ' + cm.manpower + '）' };
    ensureStrategic(civ);
    var resNeed = recruitResourceNeed(tpl.comp);
    for (var rid in resNeed) {
      if ((civ.strategic[rid] || 0) + 1e-9 < resNeed[rid]) {
        var rdef = C.RESOURCES[rid];
        return { ok: false, msg: '战略资源不足：' + (rdef ? rdef.name : rid) + ' 需 ' + resNeed[rid] + '（现有 ' + round1(civ.strategic[rid] || 0) + '）' };
      }
    }
    civ.gold -= cm.gold; civ.manpower -= cm.manpower;
    for (var rid2 in resNeed) civ.strategic[rid2] -= resNeed[rid2];
    pushQueueItem(city, { kind: 'division', tplId: tplId, name: tpl.name, cost: t.prod, paidGold: cm.gold, paidMp: cm.manpower, resCost: resNeed });
    return { ok: true };
  }
  function queueSettler(st, civ, cityId) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id) return { ok: false, msg: '无法征募' };
    if (city.kind === 'town') return { ok: false, msg: '镇没有营造队列，请先花金升格为城' };
    if (city.queue.length >= 6) return { ok: false, msg: '营造队列已满（6）' };
    if (civ.gold < 18) return { ok: false, msg: '国库不足（需 18 金）' };
    civ.gold -= 18;
    pushQueueItem(city, { kind: 'settler', name: '拓荒队', cost: 26, paidGold: 18, paidMp: 0 });
    return { ok: true };
  }
  function queueEngineer(st, civ, cityId) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id) return { ok: false, msg: '无法征募' };
    if (city.kind === 'town') return { ok: false, msg: '镇没有营造队列，请先花金升格为城' };
    if (city.queue.length >= 6) return { ok: false, msg: '营造队列已满（6）' };
    if (civ.gold < 15) return { ok: false, msg: '国库不足（需 15 金）' };
    civ.gold -= 15;
    pushQueueItem(city, { kind: 'engineer', name: '工程队', cost: 20, paidGold: 15, paidMp: 0 });
    return { ok: true };
  }
  function queueShip(st, civ, cityId) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id) return { ok: false, msg: '无法造船' };
    if (city.kind === 'town') return { ok: false, msg: '镇没有营造队列，请先花金升格为城' };
    if (city.buildings.indexOf('port') < 0) return { ok: false, msg: '需先在本城建成港口' };
    if (civ.techs.indexOf('navigation') < 0) return { ok: false, msg: '需要科技：航海术' };
    if (city.queue.length >= 6) return { ok: false, msg: '营造队列已满（6）' };
    if (civ.gold < 12) return { ok: false, msg: '国库不足（需 12 金）' };
    civ.gold -= 12;
    pushQueueItem(city, { kind: 'warship', name: '战船', cost: 22, paidGold: 12, paidMp: 0 });
    return { ok: true };
  }
  function queueTransport(st, civ, cityId) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id) return { ok: false, msg: '无法造船' };
    if (city.kind === 'town') return { ok: false, msg: '镇没有营造队列，请先花金升格为城' };
    if (city.buildings.indexOf('port') < 0) return { ok: false, msg: '需先在本城建成港口' };
    if (civ.techs.indexOf('navigation') < 0) return { ok: false, msg: '需要科技：航海术' };
    if (city.queue.length >= 6) return { ok: false, msg: '营造队列已满（6）' };
    if (civ.gold < 8) return { ok: false, msg: '国库不足（需 8 金）' };
    civ.gold -= 8;
    pushQueueItem(city, { kind: 'transport', name: '运输船', cost: 16, paidGold: 8, paidMp: 0 });
    return { ok: true };
  }
  function fleetCapacity(st, fleet) {
    if (!fleet || !fleet.fleet) return 0;
    var cap = 0;
    fleet.divisions.forEach(function (d) {
      var tpl = getTemplate(st, d.tpl);
      if (tpl && tpl.comp && tpl.comp.transport) cap += tpl.comp.transport * 2;
    });
    return cap;
  }
  // ---------- 0.4 世界奇观 ----------
  // 0.7.16 奇观选址：占一个本城领地内的陆地空格，且要满足该奇观的地形/临河/临海条件。
  function wonderTileReserved(st, ti) {
    for (var i = 0; i < st.cities.length; i++) {
      var q = st.cities[i].queue || [];
      for (var j = 0; j < q.length; j++) if (q[j].kind === 'wonder' && q[j].tile === ti) return st.cities[i];
    }
    return null;
  }
  function wonderSiteOk(st, civ, city, w, ti) {
    if (typeof w === 'string') w = C.WONDER_BY_ID[w];
    if (!w) return { ok: false, msg: '无此奇观' };
    if (!city || city.owner !== civ.id) return { ok: false, msg: '不是本国城市' };
    if (ti === undefined || ti === null || ti === '' || !st.tiles[ti]) return { ok: false, msg: '请选择奇观所在格' };
    ti = Number(ti);
    var t = st.tiles[ti], terr = C.TERRAIN[t.terrain] || {};
    if (city.tiles.indexOf(ti) < 0) return { ok: false, msg: '须建在本城领地内' };
    if (t.owner !== civ.id) return { ok: false, msg: '须建在本国领土内' };
    if (ti === city.tile) return { ok: false, msg: '不可建在城邑中心' };
    if (terr.water || !terr.pass) return { ok: false, msg: '须建在陆地上' };
    if (t.wonder) return { ok: false, msg: '该格已有奇观' };
    if (t.improvement) return { ok: false, msg: '该格已有改良' };
    if (t.feature) return { ok: false, msg: '该格有资源或战略点' };
    var rq = wonderTileReserved(st, ti); if (rq) return { ok: false, msg: '该格已被' + rq.name + '的奇观营造占用' };
    var rule = w.site || {};
    if (rule.terrain && rule.terrain.indexOf(t.terrain) < 0) return { ok: false, msg: '选址须为' + (rule.text || '指定地形') };
    if (rule.river) {
      var hasR = t.terrain === 'river' || M.neighborsOfTile(st, ti).some(function (nb) { return st.tiles[nb] && st.tiles[nb].terrain === 'river'; });
      if (!hasR) return { ok: false, msg: '选址须临河（相邻河流格）' };
    }
    if (rule.coast) {
      var hasC = M.neighborsOfTile(st, ti).some(function (nb) { return st.tiles[nb] && (st.tiles[nb].terrain === 'coast' || st.tiles[nb].terrain === 'ocean'); });
      if (!hasC) return { ok: false, msg: '选址须临海（相邻浅海或深海）' };
    }
    return { ok: true };
  }
  function wonderSites(st, civ, city, w) {
    if (typeof w === 'string') w = C.WONDER_BY_ID[w];
    var out = [];
    if (!city || !city.tiles) return out;
    for (var i = 0; i < city.tiles.length; i++) {
      var ti = city.tiles[i];
      if (wonderSiteOk(st, civ, city, w, ti).ok) out.push(ti);
    }
    return out;
  }
  function pickWonderSite(st, civ, city, w) {
    var sites = wonderSites(st, civ, city, w);
    return sites.length ? sites[0] : -1;
  }
  function wonderBuildable(st, civ, city, w) {
    if (typeof w === 'string') w = C.WONDER_BY_ID[w];
    if (!w) return { ok: false, msg: '无此奇观' };
    if (!city || city.owner !== civ.id) return { ok: false, msg: '不是本国城市' };
    if (city.kind === 'town') return { ok: false, msg: '镇不可建造奇观' };
    for (var i = 0; i < st.cities.length; i++) if ((st.cities[i].wonders || []).indexOf(w.id) >= 0) return { ok: false, msg: '「' + w.name + '」已被' + civName(st, st.cities[i].owner) + '建成（全图唯一，先到先得）' };
    for (var q = 0; q < city.queue.length; q++) if (city.queue[q].kind === 'wonder' && city.queue[q].id === w.id) return { ok: false, msg: '本城已在营造「' + w.name + '」' };
    if (w.reqTech) for (var t = 0; t < w.reqTech.length; t++) if (civ.techs.indexOf(w.reqTech[t]) < 0) return { ok: false, msg: '需要科技：' + C.TECH_BY_ID[w.reqTech[t]].name };
    if (w.cond === 'inland' && cityHasCoast(st, city)) return { ok: false, msg: '须建在内陆（不临海）城市' };
    if (w.cond === 'coastCity' && !cityHasCoast(st, city)) return { ok: false, msg: '须建在临海城市' };
    if (w.cond === 'river') {
      var hasRiver = false;
      for (var ci = 0; ci < civ.cities.length && !hasRiver; ci++) {
        var c2 = getCity(st, civ.cities[ci]); if (!c2) continue;
        if (c2.tiles.some(function (ti) { var tt = st.tiles[ti]; if (tt.terrain === 'river') return true; return M.neighborsOfTile(st, ti).some(function (nb) { return st.tiles[nb].terrain === 'river'; }); })) hasRiver = true;
      }
      if (!hasRiver) return { ok: false, msg: '须至少有一城临近河格（河流单元格）' };
    }
    if (!wonderSites(st, civ, city, w).length) return { ok: false, msg: '本城领地内没有符合选址条件的空格（' + ((w.site && w.site.text) || '指定地形') + '）' };
    return { ok: true };
  }
  function queueWonder(st, civ, cityId, wonderId, tile) {
    var city = getCity(st, cityId), w = C.WONDER_BY_ID[wonderId];
    if (!w) return { ok: false, msg: '无此奇观' };
    var chk = wonderBuildable(st, civ, city, w); if (!chk.ok) return chk;
    if (tile === undefined || tile === null || tile === '') {
      tile = pickWonderSite(st, civ, city, w);
      if (tile < 0) return { ok: false, msg: '没有可用的奇观选址（' + ((w.site && w.site.text) || '指定地形') + '）' };
    }
    tile = Number(tile);
    var sok = wonderSiteOk(st, civ, city, w, tile); if (!sok.ok) return sok;
    if (city.queue.length >= 6) return { ok: false, msg: '营造队列已满（6）' };
    if (civ.gold < w.gold) return { ok: false, msg: '国库不足（需 ' + w.gold + ' 金）' };
    civ.gold -= w.gold;
    pushQueueItem(city, { kind: 'wonder', id: w.id, name: w.name, cost: w.cost, paidGold: w.gold, paidMp: 0, tile: tile });
    var rivalCivs = [];
    st.cities.forEach(function (oc) {
      if (!oc || oc.id === city.id) return;
      if (oc.queue.some(function (q) { return q.kind === 'wonder' && q.id === w.id; }) && rivalCivs.indexOf(oc.owner) < 0) rivalCivs.push(oc.owner);
    });
    if (rivalCivs.length) {
      if (civ.id === st.playerCiv || rivalCivs.indexOf(st.playerCiv) >= 0) {
        var raceNames = [civ.name];
        rivalCivs.forEach(function (id) { var n = civName(st, id); if (raceNames.indexOf(n) < 0) raceNames.push(n); });
        var raceMsg = '【奇观争夺】「' + w.name + '」出现多方竞争：' + raceNames.join('、') + '，先建成者得。';
        addLog(st, 'diplo', raceMsg, st.playerCiv);
        notify(st, st.playerCiv, raceMsg);
      }
    } else if (civ.id !== st.playerCiv) {
      var startMsg = '【奇观争夺】' + civ.name + '开始营造「' + w.name + '」（全图唯一，先建成者得）。';
      addLog(st, 'diplo', startMsg, st.playerCiv);
      notify(st, st.playerCiv, startMsg);
    }
    return { ok: true, msg: '开始营造世界奇观「' + w.name + '」（需生产 ' + w.cost + '，全图唯一）' };
  }
  function embarkArmy(st, civId, fleetId, armyId) {
    var fleet = getArmy(st, fleetId), army = getArmy(st, armyId);
    if (!fleet || !army) return { ok: false, msg: '找不到部队' };
    if (!fleet.fleet) return { ok: false, msg: '目标不是水师' };
    if (fleet.owner !== civId || army.owner !== civId) return { ok: false, msg: '只能装载本国陆军' };
    if (army.fleet || army.engineer) return { ok: false, msg: '只有战兵军团与拓荒队可以登船' };
    if (fleet.cargo) return { ok: false, msg: '水师上已有装载的部队' };
    if (M.neighborsOfTile(st, fleet.tile).indexOf(army.tile) < 0) return { ok: false, msg: '部队须与水师相邻（沿海）才能登船' };
    // 0.4.4：拓荒队亦可登船（占 1 个运输位），否则跨海无主地永远到不了
    var isSettler = !!army.settler;
    var need = isSettler ? 1 : army.divisions.length;
    if (!isSettler && need <= 0) return { ok: false, msg: '没有可登船的部队' };
    if (fleetCapacity(st, fleet) < need) return { ok: false, msg: '运力不足：需 ' + need + ' 个运输位，水师只有 ' + fleetCapacity(st, fleet) + ' 个（每艘运输船 2 位）' };
    var ldr = army.leaderId;
    fleet.cargo = isSettler ? { divisions: [], leaderId: null, fromTile: army.tile, settler: true } : { divisions: army.divisions, leaderId: ldr, fromTile: army.tile, settler: false };
    army.divisions = []; army.leaderId = null;
    removeArmy(st, army);
    if (ldr) { var ch = getChar(st, ldr); if (ch) ch.armyId = fleet.id; }
    return { ok: true, msg: isSettler ? '拓荒队已登船（占 1 个运输位）；水师可载其渡海，选中水师后选择登陆点' : '陆军已登船（' + fleet.cargo.divisions.length + ' 队）；水师可载其渡海，选中水师后可选择登陆点' };
  }
  function disembarkFleet(st, civId, fleetId, targetIdx) {
    var fleet = getArmy(st, fleetId);
    if (!fleet || !fleet.fleet) return { ok: false, msg: '不是水师' };
    if (fleet.owner !== civId) return { ok: false, msg: '不是本国水师' };
    if (!fleet.cargo || !(fleet.cargo.divisions.length || fleet.cargo.settler)) return { ok: false, msg: '船上没有部队' };
    if (M.neighborsOfTile(st, fleet.tile).indexOf(targetIdx) < 0) return { ok: false, msg: '只能登陆到相邻的陆地格' };
    var tt = st.tiles[targetIdx], ter = C.TERRAIN[tt.terrain];
    if (!ter.pass) return { ok: false, msg: '那里不是陆地' };
    var cc = cityCenterAt(st, targetIdx);
    if (cc && cc.owner !== civId && !isWar(st, civId, cc.owner)) return { ok: false, msg: '不能在' + civName(st, cc.owner) + '的城邑登陆（须先宣战）' };
    if (st.armies.some(function (a) { return a.tile === targetIdx; })) return { ok: false, msg: '登陆点已有部队占据' };
    if (tt.owner !== null && tt.owner !== civId && !isWar(st, civId, tt.owner)) return { ok: false, msg: '未获' + civName(st, tt.owner) + '通行许可，不能在那里登陆' };
    var army = newArmy(st, civId, targetIdx, fleet.cargo.settler ? { settler: true } : {});
    if (!fleet.cargo.settler) {
      army.divisions = fleet.cargo.divisions;
      army.leaderId = fleet.cargo.leaderId || null;
      if (army.leaderId) { var ch = getChar(st, army.leaderId); if (ch) ch.armyId = army.id; }
    }
    army.mp = maxArmyMP(st, army);
    fleet.cargo = null;
    return { ok: true, msg: army.settler ? '拓荒队已登陆，可在无主之地建城' : '陆军已登陆（' + army.divisions.length + ' 队）', armyId: army.id };
  }
  // 在港口附近水面生成或并入水师
  function spawnFleetShip(st, civ, city, shipKind) {
    var water = null;
    city.tiles.forEach(function (ti) { if (!water && st.tiles[ti].terrain === 'coast') water = ti; });
    if (water === null) city.tiles.forEach(function (ti) { if (!water && C.TERRAIN[st.tiles[ti].terrain].water) water = ti; });
    if (water === null) {
      for (var i = 0; i < st.tiles.length && water === null; i++) {
        if (st.tiles[i].terrain !== 'coast') continue;
        if (M.neighborsOfTile(st, i).some(function (nb) { return st.tiles[nb].owner === civ.id; })) water = i;
      }
    }
    if (water === null) { notify(st, civ.id, city.name + '战船造成，但附近找不到可下水的海岸。'); return null; }
    var fleet = null;
    for (var a = 0; a < st.armies.length; a++) if (st.armies[a].owner === civ.id && st.armies[a].fleet && st.armies[a].tile === water) fleet = st.armies[a];
    if (!fleet) { fleet = newArmy(st, civ.id, water, { fleet: true }); }
    var tplId = civ.navalTpl[shipKind === 'transport' ? 'transport' : 'war'];
    fleet.divisions.push({ tpl: tplId, strength: 100 });
    fleet.mp = maxArmyMP(st, fleet);
    return fleet;
  }
  function cancelQueue(st, civ, cityId, index) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id) return { ok: false };
    var item = city.queue[index]; if (!item) return { ok: false };
    ensureStrategic(civ);
    if (item.paidGold) civ.gold += Math.floor(item.paidGold * 0.5);
    if (item.paidMp) civ.manpower += Math.floor(item.paidMp * 0.5);
    if (item.resCost) Object.keys(item.resCost).forEach(function (rid) {
      civ.strategic[rid] = Math.min(resourceCap(civ, rid), (civ.strategic[rid] || 0) + Math.floor(item.resCost[rid] * 0.5));
    });
    // 0.7.20 该项已投入的生产力退回城市生产池（金/人力/资源仍退一半）
    if (item.progress) city.prodStock += item.progress;
    city.queue.splice(index, 1);
    return { ok: true, msg: '已取消「' + item.name + '」（已付费用退还一半）' };
  }
  // 0.7.20 调整 / 均分队列项的生产分配权重（0=暂停，1~9 份；实际按权重占比分产能）
  function setQueueWeight(st, civ, cityId, index, weight) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id) return { ok: false, msg: '不是本国城市' };
    if (city.kind === 'town') return { ok: false, msg: '镇没有营造队列' };
    var item = city.queue[index]; if (!item) return { ok: false, msg: '无此队列项' };
    var w = Number(weight); if (!isFinite(w)) w = 1;
    item.weight = Math.max(0, Math.min(9, Math.round(w)));
    return { ok: true };
  }
  function equalizeQueueWeights(st, civ, cityId) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id) return { ok: false, msg: '不是本国城市' };
    if (city.kind === 'town') return { ok: false, msg: '镇没有营造队列' };
    for (var i = 0; i < city.queue.length; i++) city.queue[i].weight = 1;
    return { ok: true };
  }
  // ---------- 0.4 历史文明风味国策 ----------
  function flavorUnlocked(st, civ, branch) {
    if (!branch || !branch.flavor) return true;
    if (branch.cond === 'rome') {
      var coastal = 0, ports = 0;
      (civ.cities || []).forEach(function (cid) { var c = getCity(st, cid); if (!c) return; if (cityHasCoast(st, c)) coastal++; if (c.buildings.indexOf('port') >= 0) ports++; });
      return coastal >= 2 && ports >= 1 && (civ.navy || 0) >= 2;
    }
    if (branch.cond === 'egypt') {
      var grain = 0;
      if (st.strategic) st.strategic.forEach(function (idx) { var t = st.tiles[idx]; if (t.owner === civ.id && t.feature === 'grain') grain++; });
      return (civ.cities || []).length >= 3 && grain >= 1;
    }
    if (branch.cond === 'han') {
      var sciB = 0;
      (civ.cities || []).forEach(function (cid) { var c = getCity(st, cid); if (!c) return; c.buildings.forEach(function (bid) { var b = C.BUILDING_BY_ID[bid]; if (b && b.effects && ((b.effects.sci || 0) > 0 || (b.effects.culture || 0) > 0)) sciB++; }); });
      return (civ.techs || []).length >= 5 && sciB >= 1;
    }
    return false;
  }
  function activeFlavorBranch(civ) {
    var ids = (civ.focusDone || []).concat(civ.focus ? [civ.focus] : []);
    for (var i = 0; i < ids.length; i++) { var f = C.FOCUS_BY_ID[ids[i]]; if (f && f.flavor) return f.flavor; }
    return null;
  }
  function flavorBranchesFor(st, civ) {
    var out = [];
    C.FLAVOR_FOCUS.forEach(function (b) { if (flavorUnlocked(st, civ, b) || activeFlavorBranch(civ) === b.id) out.push(b); });
    return out;
  }
  function checkFlavorUnlocks(st) {
    st.civs.forEach(function (c) {
      if (!c.alive) return;
      c.flavorSeen = c.flavorSeen || {};
      C.FLAVOR_FOCUS.forEach(function (b) {
        if (c.flavorSeen[b.id]) return;
        if (flavorUnlocked(st, c, b)) {
          c.flavorSeen[b.id] = true;
          addLog(st, 'focus', c.name + '满足条件，可择定风味国策「' + b.name + '」（' + b.condDesc + '）。', c.id);
          notify(st, c.id, '风味国策解锁：「' + b.name + '」——可在国策页择定（三国风味只能选一条文化认同）。');
        }
      });
    });
  }
  function startFocus(st, civ, focusId) {
    var f = C.FOCUS_BY_ID[focusId];
    if (!f) return { ok: false, msg: '无此国策' };
    if (civ.focusDone.indexOf(focusId) >= 0) return { ok: false, msg: '已完成' };
    if (civ.focus === focusId) return { ok: false, msg: '已在进行中' };
    if (f.minYear && st.year < f.minYear) return { ok: false, msg: '此国策第 ' + f.minYear + ' 年起开放（现为第 ' + st.year + ' 年）' };
    if (f.flavor) {
      var fb = C.FLAVOR_FOCUS_BY_ID[f.flavor];
      var af = activeFlavorBranch(civ);
      if (af && af !== f.flavor) return { ok: false, msg: '已择定文化认同「' + C.FLAVOR_FOCUS_BY_ID[af].name + '」，不可再改' };
      if (!flavorUnlocked(st, civ, fb)) return { ok: false, msg: '风味国策尚未解锁：' + fb.condDesc };
    }
    if (blockedByExcl(civ, f)) return { ok: false, msg: '与已选路线互斥' };
    if (!reqMet(civ, f)) return { ok: false, msg: '前置国策未完成' };
    civ.focus = focusId;
    return { ok: true, msg: '开始国策「' + f.name + '」' };
  }
  function blockedByExcl(civ, f) {
    if (!f.excl) return false;
    for (var i = 0; i < f.excl.length; i++) if (civ.focusDone.indexOf(f.excl[i]) >= 0) return true;
    return false;
  }
  function reqMet(civ, f) {
    if (f.req && f.req.length) { for (var i = 0; i < f.req.length; i++) if (civ.focusDone.indexOf(f.req[i]) < 0) return false; }
    if (f.reqAny && f.reqAny.length) { var any = false; for (var j = 0; j < f.reqAny.length; j++) if (civ.focusDone.indexOf(f.reqAny[j]) >= 0) any = true; if (!any) return false; }
    return true;
  }
  function focusState(st, civ, f) {
    if (civ.focusDone.indexOf(f.id) >= 0) return 'done';
    if (f.minYear && st.year < f.minYear) return 'locked';
    if (f.flavor) {
      var af = activeFlavorBranch(civ);
      if (af && af !== f.flavor) return 'blocked';
      if (!flavorUnlocked(st, civ, C.FLAVOR_FOCUS_BY_ID[f.flavor])) return 'locked';
    }
    if (blockedByExcl(civ, f)) return 'blocked';
    if (!reqMet(civ, f)) return 'locked';
    if (civ.focus === f.id) return 'active';
    return 'available';
  }
  function startResearch(st, civ, techId) {
    var t = C.TECH_BY_ID[techId];
    if (!t) return { ok: false, msg: '无此科技' };
    if (civ.techs.indexOf(techId) >= 0) return { ok: false, msg: '已完成' };
    for (var i = 0; i < t.req.length; i++) if (civ.techs.indexOf(t.req[i]) < 0) return { ok: false, msg: '需要前置科技：' + C.TECH_BY_ID[t.req[i]].name };
    if (civ.research === techId) return { ok: false, msg: '正在研究' };
    civ.research = techId;
    allocateResearch(st, civ);
    return { ok: true, msg: '开始研究「' + t.name + '」' };
  }
  function techAvailable(civ, t) {
    if (civ.techs.indexOf(t.id) >= 0) return false;
    for (var i = 0; i < t.req.length; i++) if (civ.techs.indexOf(t.req[i]) < 0) return false;
    return true;
  }

  // ---------- 建造完成 / 回合结算 ----------
  function spawnDivisionAt(st, civ, city, tplId) {
    var army = null;
    st.armies.forEach(function (a) { if (a.tile === city.tile && a.owner === civ.id && !a.settler) army = a; });
    if (!army) { army = newArmy(st, civ.id, city.tile); army.mp = 0; }
    army.divisions.push({ tpl: tplId, strength: 100 });
  }
  function completeProduction(st, civ, city, item) {
    if (item.kind === 'building') {
      city.buildings.push(item.id);
      addLog(st, 'build', civ.name + '的' + city.name + '建成「' + C.BUILDING_BY_ID[item.id].name + '」。', civ.id);
      notify(st, civ.id, city.name + '建成「' + C.BUILDING_BY_ID[item.id].name + '」。');
    } else if (item.kind === 'division') {
      var tpl = getTemplate(st, item.tplId); if (!tpl) return;
      spawnDivisionAt(st, civ, city, item.tplId);
      addLog(st, 'army', civ.name + '在' + city.name + '编成「' + tpl.name + '」。', civ.id);
      notify(st, civ.id, city.name + '编成「' + tpl.name + '」，已并入当地驻军。');
    } else if (item.kind === 'settler') {
      var sa = newArmy(st, civ.id, city.tile, { settler: true });
      sa.mp = maxArmyMP(st, sa);
      addLog(st, 'army', civ.name + '在' + city.name + '组建拓荒队。', civ.id);
      notify(st, civ.id, city.name + '组建了拓荒队，可派往无主之地建城。');
    } else if (item.kind === 'engineer') {
      var ea = newArmy(st, civ.id, city.tile, { settler: true, engineer: true });
      ea.mp = maxArmyMP(st, ea);
      addLog(st, 'army', civ.name + '在' + city.name + '组建工程队。', civ.id);
      notify(st, civ.id, city.name + '组建了工程队：可修驰道、架桥、修农田/矿场/林场/堡垒。');
    } else if (item.kind === 'warship' || item.kind === 'transport') {
      civ.navy = (civ.navy || 0) + 1;
      var fl = spawnFleetShip(st, civ, city, item.kind);
      addLog(st, 'army', civ.name + '在' + city.name + '造成一艘' + (item.kind === 'warship' ? '战船' : '运输船') + '，编入水师（共 ' + civ.navy + ' 艘）。', civ.id);
      notify(st, civ.id, city.name + '造成' + (item.kind === 'warship' ? '战船' : '运输船：每艘运输船可载 2 队陆军') + '。水师已出现在' + (fl ? '城外水面' : '海岸') + '，可在军团页选中调遣。');
    } else if (item.kind === 'wonder') {
      var w = C.WONDER_BY_ID[item.id]; if (!w) return;
      var builtAt = null;
      for (var wi = 0; wi < st.cities.length; wi++) {
        if ((st.cities[wi].wonders || []).indexOf(w.id) >= 0) { builtAt = st.cities[wi]; break; }
      }
      // 完成时再次校验全图唯一：旧档或并发队列里晚完成的这一份不再生效
      if (builtAt) {
        if (item.paidGold) civ.gold += item.paidGold;
        var lostRace = '「' + w.name + '」已由' + civName(st, builtAt.owner) + '建成在先，' + city.name + '的营造中止，预付款 ' + (item.paidGold || 0) + ' 金已退还。';
        addLog(st, 'city', lostRace, civ.id);
        notify(st, civ.id, lostRace);
        if (civ.id === st.playerCiv) noteWonderLost(st, civ, w.id, builtAt.owner, builtAt.id, 'race');
        return;
      }
      // 0.7.16 奇观占格：完工时再校验选址（开工后格子可能被占/城市易主）；旧队列没有 tile 时自动选一个合法空位
      var wti = (item.tile === undefined || item.tile === null || item.tile === '') ? pickWonderSite(st, civ, city, w) : Number(item.tile);
      var wsite = wti < 0 ? { ok: false, msg: '没有符合选址条件的空格' } : wonderSiteOk(st, civ, city, w, wti);
      if (!wsite.ok) {
        if (item.paidGold) civ.gold += item.paidGold;
        var wfail = '「' + w.name + '」营造中止：' + wsite.msg + '，预付款 ' + (item.paidGold || 0) + ' 金已退还。';
        addLog(st, 'city', wfail, civ.id); notify(st, civ.id, wfail);
        return;
      }
      st.tiles[wti].wonder = w.id;
      city.wonders = city.wonders || [];
      if (city.wonders.indexOf(w.id) < 0) city.wonders.push(w.id);
      civ.wonderBuilds = (civ.wonderBuilds || 0) + 1;
      applyEffects(st, civ, w.instant, 'wonder');
      var wm = '【奇观】' + civ.name + '在' + city.name + '建成世界奇观「' + w.name + '」！' + w.desc;
      addLog(st, 'city', wm, civ.id);
      notify(st, civ.id, '世界奇观「' + w.name + '」落成：' + w.desc);
      st.civs.forEach(function (o) { if (o.alive && o.id !== civ.id) notify(st, o.id, '【奇观】' + civ.name + '建成了世界奇观「' + w.name + '」，此奇观全图唯一，不可再建。'); });
      // 先建成者独占：中止所有其他城市对同一奇观的营造，退还预付款
      var playerLostRace = false;
      st.cities.forEach(function (oc) {
        if (!oc || oc.id === city.id) return;
        for (var qi = oc.queue.length - 1; qi >= 0; qi--) {
          var q = oc.queue[qi];
          if (q.kind !== 'wonder' || q.id !== w.id) continue;
          oc.queue.splice(qi, 1);
          var owner = getCiv(st, oc.owner);
          if (owner && q.paidGold) owner.gold += q.paidGold;
          if (owner) {
            var stopMsg = '【奇观】' + civ.name + '先建成「' + w.name + '」，' + oc.name + '的营造中止（全图唯一），预付款 ' + (q.paidGold || 0) + ' 金已退还。';
            addLog(st, 'city', stopMsg, owner.id);
            notify(st, owner.id, stopMsg);
            if (owner.id === st.playerCiv) playerLostRace = true;
          }
        }
      });
      if (playerLostRace) noteWonderLost(st, getCiv(st, st.playerCiv), w.id, civ.id, city.id, 'race');
    }
  }
  function processCity(st, civ, city) {
    var y = cityYields(st, civ, city);
    if (city.kind === 'town') {
      // 镇无营造，生产按专精倍率折为金收（在 civIncome 中计入）
      city.prodStock = 0;
    } else {
      city.prodStock += y.prod;
      // 0.7.20 生产力按队列各项权重分配；某项完成后释放的份额同年继续分给剩余项
      var pool = city.prodStock; city.prodStock = 0;
      var guard = 0;
      while (pool > 1e-9 && city.queue.length > 0 && guard++ < 80) {
        var totalW = 0, qi;
        for (qi = 0; qi < city.queue.length; qi++) {
          var qw = city.queue[qi].weight; if (qw === undefined) qw = 1;
          if (qw > 0) totalW += qw;
        }
        if (totalW <= 0) break; // 全部暂停：产能留在 prodStock
        var spent = 0;
        for (qi = 0; qi < city.queue.length; qi++) {
          var it = city.queue[qi], w = it.weight === undefined ? 1 : it.weight;
          if (w <= 0) continue;
          if (it.progress === undefined) it.progress = 0;
          var share = pool * w / totalW;
          var need = it.cost - it.progress; if (need < 0) need = 0;
          var put = share < need ? share : need;
          it.progress += put; spent += put;
        }
        var done = [];
        for (qi = 0; qi < city.queue.length; qi++) {
          var it2 = city.queue[qi];
          if ((it2.progress || 0) >= it2.cost - 1e-9) done.push(it2);
        }
        for (qi = 0; qi < done.length; qi++) {
          var di = city.queue.indexOf(done[qi]); if (di >= 0) city.queue.splice(di, 1);
        }
        pool -= spent; if (pool < 0) pool = 0;
        for (qi = 0; qi < done.length; qi++) {
          completeProduction(st, civ, city, done[qi]);
          if (!civ.alive) return;
        }
        if (!done.length) break;
      }
      if (pool > 1e-9) city.prodStock = pool;
    }
    if (y.netFood >= 0) city.foodStock += y.netFood * y.growthMult;
    else city.foodStock += y.netFood;
    var POP_CAP = 16;
    if (city.pop >= POP_CAP) {
      city.foodStock = Math.min(city.foodStock, y.threshold);
    } else if (city.foodStock >= y.threshold) {
      city.foodStock -= y.threshold;
      city.pop += 1; city.maxHp += 10;
      if (city.pop >= 4 && city.claimRadius < 3) claimTiles(st, city, 3);
      if (city.pop >= 7 && city.claimRadius < 4) claimTiles(st, city, 4);
      addLog(st, 'city', civ.name + '的' + city.name + '人口增至 ' + city.pop + '。', civ.id);
    } else if (city.foodStock < 0) {
      if (city.pop > 1) {
        city.pop -= 1; city.maxHp = Math.max(60, city.maxHp - 10); city.foodStock = 0;
        addLog(st, 'city', civ.name + '的' + city.name + '闹饥荒，人口降至 ' + city.pop + '。', civ.id);
        notify(st, civ.id, city.name + '闹饥荒，人口减少。');
      } else city.foodStock = 0;
    }
    city.hp = Math.min(city.maxHp, city.hp + 10);
  }
  function processEconomy(st, civ) {
    if (!civ.alive) return;
    var inc = civIncome(st, civ);
    var after = civ.gold + inc.gold;
    if (after < 0) {
      civ.gold = 0;
      civ.stability = R.clamp(civ.stability - 1, 0, 100);
      addLog(st, 'econ', civ.name + '府库空虚，军饷拖欠，人心浮动。', civ.id);
      notify(st, civ.id, '国库空虚，军饷拖欠，稳定 -1。');
    } else civ.gold = after;
    // 0.7.25 B8 帝国治理成本：城数超过 4 后，每多一城每年行政开支 1.2 金（AI 同规则）
    var adminCost = Math.max(0, (civ.cities || []).length - 4) * 1.2;
    if (adminCost > 0) {
      if (civ.gold >= adminCost) civ.gold -= adminCost;
      else { civ.gold = 0; civ.stability = R.clamp(civ.stability - 0.5, 0, 100); }
    }
    // 0.4.3 后期金去处（0.6.3-fix：门槛 800→1500，避免中后期刚攒点钱就被自动折威望）：超出部分每 100 金 = 1 威望
    if (civ.gold > 1500) {
      var reward = Math.floor((civ.gold - 1500) / 100) * 100;
      if (reward > 0) {
        civ.gold -= reward;
        var rewardPrestige = reward / 100;
        civ.prestige += rewardPrestige;
        addLog(st, 'econ', civ.name + '岁末赏赉三军群臣，用金 ' + reward + '，威望 +' + rewardPrestige + '。', civ.id);
        notify(st, civ.id, '岁末赏赉：国库支出 ' + reward + ' 金，威望 +' + rewardPrestige + '。');
      }
    }
    civ.manpower = Math.min(3000, civ.manpower + inc.manpower);
    // 0.7.5 列国（AI）国运：模拟玩家才有的随机事件威望收益，随时代与城池数增长
    if (st.playerCiv !== undefined && civ.id !== st.playerCiv) {
      var aiYr = st.year || 1;
      var aiEraIdx = Math.min(4, Math.max(0, Math.floor((aiYr - 1) / 40)));
      civ.prestige += (0.25 + 0.10 * aiEraIdx) * Math.max(1, (civ.cities || []).length);
    }
    civ.culture += inc.culture;
    civ.cultureEarned = (civ.cultureEarned || 0) + inc.culture;
    civ.faith = (civ.faith || 0) + (inc.faith || 0);
    civ.sciPool = (civ.sciPool || 0) + inc.sci;
    // 魅力 → 民心：稳定度低于「30 + 魅力×3」时逐年回升，魅力越高回升越快、上限越高
    var rulerNow = getRuler(st, civ);
    if (rulerNow && rulerNow.alive) {
      var cha = charStats(st, rulerNow).charisma;
      var baseStab = Math.min(100, 30 + cha * 3);
      if (civ.stability < baseStab) civ.stability = Math.min(baseStab, civ.stability + 0.6 + cha * 0.06);
    }
    var wtE = C.WEATHER_BY_ID[weatherOfCiv(st, civ)];
    if (wtE && wtE.stability) civ.stability = R.clamp(civ.stability + wtE.stability, 0, 100);
    // 朝臣任务：督造（为各城加生产）、稳定、威望、外交；金/科研/文化/人力已计入 civIncome
    var te = taskYield(st, civ);
    if (te.prodPerCity) {
      for (var tci = 0; tci < civ.cities.length; tci++) {
        var tcity = getCity(st, civ.cities[tci]);
        if (tcity && tcity.kind !== 'town') tcity.prodStock += te.prodPerCity;
      }
    }
    if (te.stability) civ.stability = R.clamp(civ.stability + te.stability, 0, 100);
    if (te.prestige) civ.prestige += te.prestige;
    if (te.relationDrift) {
      st.civs.forEach(function (o) {
        if (o.alive && o.id !== civ.id && !isWar(st, civ.id, o.id) && (civ.rel[o.id] || 0) < 50) {
          civ.rel[o.id] = Math.min(50, (civ.rel[o.id] || 0) + te.relationDrift);
        }
      });
    }
    if (civ.research) allocateResearch(st, civ);
    if (civ.focus) {
      var f = C.FOCUS_BY_ID[civ.focus];
      if (f) {
        if (civ.focusDone.indexOf(f.id) >= 0) civ.focus = null;
        else {
          var p = (civ.focusProgress[f.id] || 0) + 1;
          civ.focusProgress[f.id] = p;
          if (p >= f.cost) completeFocus(st, civ, f);
        }
      } else civ.focus = null;
    }
    for (var i = 0; i < civ.cities.length; i++) {
      var city = getCity(st, civ.cities[i]);
      if (city) processCity(st, civ, city);
    }
    // 休整：驻在本方城市的部队恢复部分兵员
    for (i = 0; i < st.armies.length; i++) {
      var a = st.armies[i];
      if (a.owner !== civ.id || a.settler) continue;
      var tt = st.tiles[a.tile];
      var here = 0;
      var hc = cityCenterAt(st, a.tile);
      if (hc && hc.owner === civ.id) here = 1;
      else if (tt.owner === civ.id) here = 0.5;
      if (here <= 0) continue;
      for (var d = 0; d < a.divisions.length; d++) {
        a.divisions[d].strength = Math.min(100, a.divisions[d].strength + 6 * here);
      }
    }
    settleStrategic(st, civ);
  }
  function resetAllArmyMP(st) {
    for (var i = 0; i < st.armies.length; i++) st.armies[i].mp = maxArmyMP(st, st.armies[i]);
  }
  // ---------- 1.0 海权 / 水师：岁末海战 ----------
  // 水师在代码里的实际表示：
  //   军团对象 a.fleet === true（布尔，不是字段），兵种单位存在 a.divisions = [{ tpl: 模板id, strength: 0~100 }]，
  //   模板 comp 里以 warship / transport 计艘数（civ.navalTpl.war / civ.navalTpl.transport 两套水师编制）。
  //   civ.navy 只是「累计造船数」，只进沿岸战力/城防加成，并不代表任何一支舰队的位置或兵力。
  // 海战只打水师军团：水师出现在海岸/海洋/河流格，按格距 <= 1（相邻或同格）判定会战。
  var NAVAL_UNIT_ORDER = ['warship', 'transport'];

  function isNavalFleet(st, a) {
    return !!(a && a.fleet && a.owner >= 0 && a.divisions && a.divisions.length > 0);
  }
  // 单支水师的海战战力：逐队按舰种 atk 求和（strength/100 折算；战船 22、运输船 2），再乘组织度系数 0.75~1.0
  function fleetNavalPower(st, fleet) {
    if (!isNavalFleet(st, fleet)) return 0;
    var base = 0;
    fleet.divisions.forEach(function (d) {
      var tpl = getTemplate(st, d.tpl); if (!tpl || !tpl.comp) return;
      var f = Math.max(0, d.strength === undefined ? 100 : d.strength) / 100;
      NAVAL_UNIT_ORDER.forEach(function (u) {
        var n = tpl.comp[u] || 0; if (!n) return;
        var ut = C.UNIT_TYPES[u]; if (!ut) return;
        base += (ut.atk || 0) * n * f;
      });
    });
    var org = (typeof fleet.org === 'number') ? Math.max(0, Math.min(100, fleet.org)) : 100;
    return base * (0.75 + 0.25 * org / 100);
  }
  // 某国水师总战力（G.navalPower）：civ 可传国家对象或 id；只汇总 a.fleet 军团的舰队战力
  function navalPower(st, civ) {
    if (!st || !st.armies) return 0;
    var id = (civ && typeof civ === 'object') ? civ.id : civ;
    if (id === null || id === undefined) return 0;
    var p = 0;
    st.armies.forEach(function (a) { if (a && a.owner === id && a.fleet) p += fleetNavalPower(st, a); });
    return Math.round(p * 10) / 10;
  }
  // 从编队尾部撤掉 n 队（strength 归一后的整队损失），返回真实损失队数
  function navalLoss(fleet, n) {
    if (!fleet || !fleet.divisions || n <= 0) return 0;
    var k = Math.min(n, fleet.divisions.length);
    if (k <= 0) return 0;
    fleet.divisions.splice(fleet.divisions.length - k, k);
    return k;
  }
  // 岁末海战：每一对「交战国（isWar）且格距 <= 1」的水师军团各打一场；每次调用每对只结算一次。
  // 胜者威望 +3；败者损失 30%~50% 的水师编队（至少 1 队），编队归零且无载军则 removeArmy；
  // 战力差 <= 5% 判平局，双方各损 10%（向下取整）。随机只走 R.rand(st)（state.rng），可复现。
  // 返回逐场结果数组：[{ aId,bId,aOwner,bOwner,aPower,bPower,winner,loserId,aLoss,bLoss,removed,draw,sunk,msg,tileA,tileB }]
  function resolveNavalBattles(st) {
    var out = [];
    if (!st || !st.armies) return out;
    var fleets = st.armies.filter(function (a) { return isNavalFleet(st, a) && fleetNavalPower(st, a) > 0; });
    for (var i = 0; i < fleets.length; i++) {
      var A = fleets[i];
      for (var j = i + 1; j < fleets.length; j++) {
        var B = fleets[j];
        if (A.owner === B.owner) continue;
        if (!getArmy(st, A.id) || !getArmy(st, B.id)) continue;
        if (!A.divisions.length || !B.divisions.length) continue;
        if (!isWar(st, A.owner, B.owner)) continue;
        if (M.tileDist(st, A.tile, B.tile) > 1) continue;
        var ca = getCiv(st, A.owner), cb = getCiv(st, B.owner);
        if (!ca || !cb) continue;

        // 战力 = 舰队编队战力 × 战场随机（0.85~1.15）
        var pA = fleetNavalPower(st, A) * (0.85 + R.rand(st) * 0.30);
        var pB = fleetNavalPower(st, B) * (0.85 + R.rand(st) * 0.30);
        var hi = Math.max(pA, pB), diff = Math.abs(pA - pB);
        var rec = {
          aId: A.id, bId: B.id, aOwner: A.owner, bOwner: B.owner,
          aPower: Math.round(pA * 10) / 10, bPower: Math.round(pB * 10) / 10,
          winner: null, loserId: null, aLoss: 0, bLoss: 0, removed: [], draw: false, sunk: false, msg: '',
          tileA: A.tile, tileB: B.tile
        };

        if (hi > 0 && diff <= hi * 0.05) {
          // 势均力敌：平局，双方各损 10%
          rec.draw = true;
          rec.aLoss = navalLoss(A, Math.floor(A.divisions.length * 0.10));
          rec.bLoss = navalLoss(B, Math.floor(B.divisions.length * 0.10));
          if (A.divisions.length === 0 && !A.cargo) { removeArmy(st, A); rec.removed.push(A.id); }
          if (getArmy(st, B.id) && B.divisions.length === 0 && !B.cargo) { removeArmy(st, B); rec.removed.push(B.id); }
          rec.msg = '【海战】' + ca.name + ' 与 ' + cb.name + ' 水师会战于海上，势均力敌，未分胜负。';
          addLog(st, 'war', rec.msg, null);
          notify(st, A.owner, rec.msg);
          notify(st, B.owner, rec.msg);
        } else {
          var aWins = pA >= pB;
          var win = aWins ? A : B, lose = aWins ? B : A;
          var cw = aWins ? ca : cb, cl = aWins ? cb : ca;
          rec.winner = cw.id; rec.loserId = lose.id;
          var frac = 0.30 + R.rand(st) * 0.20; // 败者损失 30%~50%
          var real = navalLoss(lose, Math.max(1, Math.round(lose.divisions.length * frac)));
          if (aWins) rec.bLoss = real; else rec.aLoss = real;
          if (lose.divisions.length === 0 && !lose.cargo) { removeArmy(st, lose); rec.sunk = true; rec.removed.push(lose.id); }
          cw.prestige = (cw.prestige || 0) + 3; // 海战得胜：威望 +3
          rec.msg = '【海战】' + ca.name + ' 与 ' + cb.name + ' 水师会战于海上，' + cw.name + ' 得胜。';
          addLog(st, 'war', rec.msg, cw.id);
          notify(st, cw.id, rec.msg);
          notify(st, cl.id, rec.msg);
        }
        out.push(rec);
      }
    }
    return out;
  }
  // ---------- 战斗 ----------
  // 带随机状态的真实扣损
  function applyLossesR(st, army, prop, jitterLow, jitterHigh) {
    var lost = 0;
    if (!army) return 0;
    var pool = 0;
    for (var i = 0; i < army.divisions.length; i++) {
      var f = R.randRange(st, jitterLow || 0.8, jitterHigh || 1.2);
      pool += 100 * prop * f;
    }
    // 把总伤亡集中扣到整队上：累计满 100 点少 1 队，余量留在最后一支残队；
    // 不再把伤害平均摊到所有队，避免战报长期显示「折损 0 队」。
    for (var j = army.divisions.length - 1; j >= 0 && pool > 0; j--) {
      var d = army.divisions[j];
      var take = Math.min(d.strength, pool);
      d.strength -= take; pool -= take;
      if (d.strength <= 0) { army.divisions.splice(j, 1); lost++; }
    }
    return lost;
  }
  function retreatArmy(st, army) {
    // 败退到最近的本方城市；没有则就地瓦解
    var civ = getCiv(st, army.owner);
    if (!civ) { removeArmy(st, army); return; }
    var best = null, bestD = 999;
    civ.cities.forEach(function (cid) {
      var c = getCity(st, cid); if (!c) return;
      var d = M.tileDist(st, army.tile, c.tile);
      if (d < bestD) { bestD = d; best = c; }
    });
    if (!best) {
      // 流寇或已无城：就地溃散
      removeArmy(st, army); return;
    }
    if (army.fleet) {
      var fbest = null;
      M.neighborsOfTile(st, best.tile).forEach(function (nb) { if (fbest === null && st.tiles[nb].terrain === 'coast') fbest = nb; });
      if (fbest !== null) { relocateArmy(st, army, fbest); return; }
      relocateArmy(st, army, army.tile); return;
    }
    relocateArmy(st, army, best.tile);
  }
  // 把军队迁到同方另一支军队所在格时自动合并，避免同格重复驻军
  function relocateArmy(st, army, destTile) {
    if (!army.settler) {
      var host = null;
      st.armies.forEach(function (a) { if (a !== army && a.owner === army.owner && a.tile === destTile && !a.settler) host = a; });
      if (host) {
        host.divisions = host.divisions.concat(army.divisions);
        if (!host.leaderId && army.leaderId) {
          host.leaderId = army.leaderId;
          var lc = getChar(st, army.leaderId); if (lc) lc.armyId = host.id;
          army.leaderId = null;
        } else if (army.leaderId) {
          var lc2 = getChar(st, army.leaderId); if (lc2) lc2.armyId = null;
          army.leaderId = null;
        }
        removeArmy(st, army);
        return;
      }
    }
    army.tile = destTile; army.mp = 0;
  }
  // 野战：三阶段（前哨/主力/追击）逐段结算；兵种克制、地形、骑军、渡河、主将、战术均进入战力拆解
  // ---------- 0.5.0：野战分阶段（可交互）与会战阵型 ----------
  function stageTactic(st, attArmy, tacticId) {
    var tactic = C.TACTIC_BY_ID[tacticId] || C.TACTIC_BY_ID.assault;
    if (tactic.needCav && cavShareOf(st, attArmy) < tactic.needCav) tactic = C.TACTIC_BY_ID.steady;
    if (!tacticUnlocked(st, attArmy.owner, tactic.id)) tactic = C.TACTIC_BY_ID.steady;
    return tactic;
  }
  function formationOf(id) { return (C.FORMATION_BY_ID && C.FORMATION_BY_ID[id]) || null; }
  function fieldBattlePowers(st, b, tactic) {
    var ad = powerDetail(st, b.attArmy, 'atk', b.targetTile, compOf(st, b.defArmy));
    var dd = powerDetail(st, b.defArmy, 'def', b.targetTile, compOf(st, b.attArmy));
    var A = ad.total * tactic.atkMul; if (b.attCivId === -1) A *= 0.9;
    var D = dd.total * (tactic.ignoreTerrain ? 1 : (1 + (b.ter.def || 0) / 100));
    return { A: A, D: D, ad: ad, dd: dd };
  }
  function fieldBattleInit(st, attCivId, attArmy, defArmy, opts) {
    opts = opts || {};
    var targetTile = defArmy.tile;
    var b = {
      attCivId: attCivId, defCivId: defArmy.owner, attArmyId: attArmy.id, defArmyId: defArmy.id,
      attArmy: attArmy, defArmy: defArmy, targetTile: targetTile, ter: C.TERRAIN[st.tiles[targetTile].terrain],
      formation: formationOf(opts.formation), si: 0, report: [], attLossDiv: 0, defLossDiv: 0, prevWinner: null,
      defTactic: (opts && opts.defTactic) || defStanceOf(st, defArmy),
      defFormation: (opts && opts.defFormation !== undefined) ? formationOf(opts.defFormation) : defFormationOf(st, defArmy),
      ended: false, retreated: false, lastTactic: null,
      attName: civName(st, attCivId), defName: civName(st, defArmy.owner)
    };
    b.start = fieldBattlePowers(st, b, stageTactic(st, attArmy, opts.tactic || 'assault'));
    return b;
  }
  function fieldBattleDoStage(st, b, tacticId) {
    if (b.ended) return { done: true, stage: null };
    if (!b.attArmy.divisions.length || !b.defArmy.divisions.length) { b.ended = true; return { done: true, stage: null }; }
    var si = b.si, sd = FIELD_STAGES[si];
    var tactic = stageTactic(st, b.attArmy, tacticId || 'assault');
    b.lastTactic = tactic;
    var fm = b.formation;
    var dt = b.defTactic || null, dfm = b.defFormation || null;
    var cur = fieldBattlePowers(st, b, tactic);
    var Aeff = cur.A * (fm ? fm.atk[si] : 1) * sd.intensity * R.randRange(st, 0.9, 1.1);
    var Deff = cur.D * (dt ? dt.defMul : 1) * (dfm ? dfm.def[si] : 1) * (fm ? fm.def[si] : 1) * sd.intensity * R.randRange(st, 0.9, 1.1);
    if (si === 2 && b.prevWinner === 'att') { Aeff *= 1.18; Deff *= 0.86; }
    else if (si === 2 && b.prevWinner === 'def') { Deff *= 1.18; Aeff *= 0.86; }
    var attStage = Aeff >= Deff;
    var ratio = attStage ? Aeff / Math.max(Deff, 1) : Deff / Math.max(Aeff, 1);
    var loserProp = R.clamp(0.10 + 0.075 * Math.min(ratio, 3), 0.08, 0.30) * sd.lossMul;
    var winnerProp = R.clamp(0.03 + 0.018 / ratio, 0.01, 0.08) * sd.lossMul;
    var ownMul = tactic.ownLoss * (fm ? fm.ownLoss[si] : 1);
    var foeMul = tactic.foeLoss * (fm ? fm.foeLoss[si] : 1);
    var lAtt = 0, lDef = 0;
    // 0.7.24 防守方略：守方常设方略影响防御、自损与予敌杀伤
    if (attStage) {
      lDef = applyLossesR(st, b.defArmy, loserProp * foeMul * (dt ? dt.ownLoss : 1));
      lAtt = applyLossesR(st, b.attArmy, winnerProp * ownMul * (dt ? dt.foeLoss : 1));
    } else {
      lAtt = applyLossesR(st, b.attArmy, loserProp * ownMul * (dt ? dt.foeLoss : 1));
      lDef = applyLossesR(st, b.defArmy, winnerProp * foeMul * (dt ? dt.ownLoss : 1));
    }
    b.attLossDiv += lAtt; b.defLossDiv += lDef;
    var rep = { name: sd.name, att: Math.round(Aeff), def: Math.round(Deff), winner: attStage ? 'att' : 'def', attLoss: lAtt, defLoss: lDef };
    b.report.push(rep);
    b.prevWinner = attStage ? 'att' : 'def';
    b.si = si + 1;
    if (b.si >= FIELD_STAGES.length || !b.attArmy.divisions.length || !b.defArmy.divisions.length) b.ended = true;
    return { done: b.ended, stage: rep };
  }
  function fieldBattleConclude(st, b) {
    var attCivId = b.attCivId, defCivId = b.defCivId, attArmy = b.attArmy, defArmy = b.defArmy;
    var attName = b.attName, defName = b.defName, targetTile = b.targetTile, ter = b.ter;
    if (b.retreated) {
      attArmy.mp = 0;
      ensureWarState(attArmy); attArmy.morale = Math.max(0, attArmy.morale - 8); attArmy.org = Math.max(0, attArmy.org - 10);
      var rmsg = '【野战】' + attName + '在会战中主动撤退，双方脱离接触。';
      addLog(st, 'war', rmsg, attCivId);
      notify(st, attCivId, rmsg); notify(st, defCivId, rmsg);
      var rc = getCiv(st, attCivId); if (rc) rc.prestige = Math.max(0, rc.prestige - 1);
      return { ok: true, winner: 'none', retreated: true, msg: rmsg, report: b.report, tactic: (b.lastTactic || C.TACTIC_BY_ID.steady).id, terrainName: ter.name, terrainDef: ter.def };
    }
    var tactic = b.lastTactic || stageTactic(st, attArmy, 'assault');
    var attAlive = attArmy.divisions.length > 0, defAlive = defArmy.divisions.length > 0;
    var fin0 = fieldBattlePowers(st, b, tactic);
    var fm = b.formation;
    var dt = b.defTactic || null, dfm = b.defFormation || null;
    var finA = fin0.A * (fm ? fm.atk[2] : 1), finD = fin0.D * (fm ? fm.def[2] : 1) * (dt ? dt.defMul : 1) * (dfm ? dfm.def[2] : 1);
    var attWins;
    if (!defAlive) attWins = attAlive;
    else if (!attAlive) attWins = false;
    else attWins = finA >= finD * 0.985;
    if (attWins) {
      var defCiv = getCiv(st, defCivId);
      if (defCiv) {
        if (R.chance(st, 0.5)) captureLeader(st, defArmy, attCivId);
        retreatArmy(st, defArmy);
      } else removeArmy(st, defArmy);
      if (attArmy.divisions.length > 0) attArmy.tile = targetTile;
      attArmy.mp = 0;
      st.armies.slice().forEach(function (a) {
        if (a.tile === targetTile && a !== attArmy && a.owner !== attCivId && (a.owner === -1 || isWar(st, attCivId, a.owner))) {
          if (a.settler) removeArmy(st, a);
        }
      });
    } else {
      if (attCivId !== -1 && R.chance(st, 0.4)) captureLeader(st, attArmy, defCivId);
      attArmy.mp = 0;
      if (!attArmy.divisions.length) removeArmy(st, attArmy);
    }
    armyBattleShock(st, attArmy, attWins);
    armyBattleShock(st, defArmy, !attWins);
    var report = b.report, attLossDiv = b.attLossDiv, defLossDiv = b.defLossDiv;
    var winnerCiv = getCiv(st, attWins ? attCivId : defCivId), loserCiv = getCiv(st, attWins ? defCivId : attCivId);
    if (winnerCiv) { winnerCiv.prestige += 3; winnerCiv.battleWins = (winnerCiv.battleWins || 0) + 1; }
    if (loserCiv) loserCiv.prestige = Math.max(0, loserCiv.prestige - 2);
    var wname = attWins ? attName : defName, lname = attWins ? defName : attName;
    var wCivId = attWins ? attCivId : defCivId, lCivId = attWins ? defCivId : attCivId;
    var stageTxt = report.map(function (r) {
      return r.name + (r.winner === 'att' ? '攻方小胜' : '守方小胜') + '（攻' + r.att + '/守' + r.def + '）';
    }).join('，');
    var lossTxt = lname + '折损' + (attWins ? defLossDiv : attLossDiv) + '队，' + wname + '折损' + (attWins ? attLossDiv : defLossDiv) + '队';
    var msg = '【野战】' + wname + '胜' + lname + '于' + ter.name + '（' + tactic.name + '）' + (stageTxt ? '：' + stageTxt + '。' : '。') + lossTxt + '。';
    addLog(st, 'war', msg, wCivId);
    notify(st, wCivId, msg); notify(st, lCivId, msg);
    if (getArmy(st, attArmy.id)) gainArmyXp(st, attArmy, attWins ? 30 : 15);
    if (getArmy(st, defArmy.id)) gainArmyXp(st, defArmy, attWins ? 15 : 30);
    return {
      ok: true, winner: attWins ? 'att' : 'def', attLossDiv: attLossDiv, defLossDiv: defLossDiv, msg: msg,
      report: report, tactic: tactic.id, terrainName: ter.name, terrainDef: ter.def,
      breakdown: { att: detailForUI(b.start.ad, b.start.A), def: detailForUI(b.start.dd, b.start.D), terrainDef: ter.def, terrainName: ter.name, tactic: tactic.name }
    };
  }
  function fieldBattle(st, attCivId, attArmy, defArmy, tacticId) {
    if (defArmy.settler) {
      removeArmy(st, defArmy);
      attArmy.tile = defArmy.tile; attArmy.mp = 0;
      var sm = '【劫掠】' + civName(st, attCivId) + '击溃' + civName(st, defArmy.owner) + '的拓荒队。';
      addLog(st, 'war', sm, attCivId); notify(st, defArmy.owner, civName(st, attCivId) + '击溃了我国的拓荒队！');
      return { ok: true, winner: 'att', destroyed: true, msg: sm, report: [], tactic: (C.TACTIC_BY_ID[tacticId] || C.TACTIC_BY_ID.assault).id };
    }
    var b = fieldBattleInit(st, attCivId, attArmy, defArmy, { tactic: tacticId });
    for (var si = 0; si < FIELD_STAGES.length && !b.ended; si++) fieldBattleDoStage(st, b, tacticId);
    return fieldBattleConclude(st, b);
  }
  function fieldBattleRetreat(st, b) {
    if (!b) return null;
    if (b.ended) return fieldBattleConclude(st, b);
    b.retreated = true; b.ended = true;
    return fieldBattleConclude(st, b);
  }
  // 0.5.0 交互式野战：验证（同 moveArmy 野战分支）→ 玩家选战术/阵型 → 打第一阶段
  function beginPlayerFieldBattle(st, civId, armyId, targetIdx, tacticId, formationId) {
    var army = getArmy(st, armyId);
    if (!army || army.owner !== civId) return { ok: false, msg: '军队不存在' };
    if (army.mp <= 0) return { ok: false, msg: '本年行军力已用尽' };
    if (targetIdx === army.tile) return { ok: false, msg: '' };
    if (army.settler) return { ok: false, msg: '拓荒队不能作战' };
    var tt = st.tiles[targetIdx];
    if (!tt || !tileAllowed(st, civId, tt, army.fleet)) return { ok: false, msg: army.fleet ? '水师只能在海岸与海洋航行（深海需「远洋术」）' : '山高水远，此路不通' };
    if (cityCenterAt(st, targetIdx)) return { ok: false, msg: '那里是城邑，请直接攻城' };
    var targetArmy = null;
    for (var i = 0; i < st.armies.length; i++) {
      var a = st.armies[i]; if (a.tile !== targetIdx || a.owner === civId) continue;
      if (a.owner === -1 || isWar(st, civId, a.owner)) { if (!targetArmy && !a.settler) targetArmy = a; }
      else return { ok: false, msg: '那里驻扎着' + civName(st, a.owner) + '的军队，须先宣战' };
    }
    if (!targetArmy) return { ok: false, msg: '那里没有可进攻的野战军团' };
    if (tt.owner !== null && tt.owner !== civId && !isWar(st, civId, tt.owner) && civId !== -1) return { ok: false, msg: '未获' + civName(st, tt.owner) + '通行许可，须先宣战' };
    var path = findPath(st, civId, army.tile, targetIdx, { settler: army.settler, fleet: !!army.fleet });
    if (!path) return { ok: false, msg: '道路不通（大河需走渡口，或前路被阻）' };
    if (path.cost > army.mp) return { ok: false, msg: '行军力不足（需 ' + path.cost + '，余 ' + army.mp + '）' };
    army.mp = 0;
    var b = fieldBattleInit(st, civId, army, targetArmy, { tactic: tacticId, formation: formationId });
    var r = fieldBattleDoStage(st, b, tacticId);
    return { ok: true, battle: b, stage: r.stage, done: b.ended };
  }
  function playerFieldBattleNext(st, b, tacticId) {
    if (!b || b.ended) return { ok: false, msg: '战斗已结束' };
    var r = fieldBattleDoStage(st, b, tacticId);
    return { ok: true, stage: r.stage, done: b.ended };
  }

  function nearestOwnCityTile(st, civ, fromTile, excludeCityId) {
    var best = null, bestD = 999;
    civ.cities.forEach(function (cid) {
      if (cid === excludeCityId) return;
      var c = getCity(st, cid); if (!c) return;
      var d = M.tileDist(st, fromTile, c.tile);
      if (d < bestD) { bestD = d; best = c.tile; }
    });
    return best;
  }
  function destroyCiv(st, civ, conqueror) {
    if (LC.Chronicle && LC.Chronicle.onCivDestroyed) LC.Chronicle.onCivDestroyed(st, civ, conqueror);
    civ.alive = false;
    civ.wars = []; civ.capitalCityId = null;
    st.armies.slice().forEach(function (a) { if (a.owner === civ.id) removeArmy(st, a); });
    st.civs.forEach(function (o) { o.wars = o.wars.filter(function (x) { return x !== civ.id; }); });
    // 清理其朝臣 / 俘虏
    for (var id in st.chars) {
      var ch = st.chars[id];
      if (!ch.alive || ch.civId !== civ.id) continue;
      unassignChar(st, ch);
      if (ch.id === civ.rulerId) ch.alive = false;
      else { ch.retired = true; ch.consort = false; }
    }
    st.civs.forEach(function (o) {
      o.prisoners = o.prisoners.filter(function (cid) {
        var c = st.chars[cid];
        if (c && c.civId === civ.id) { c.prisonerOf = null; c.retired = true; return false; }
        return true;
      });
      o.rel && (o.rel[civ.id] = o.rel[civ.id] || -100);
    });
    civ.prisoners.forEach(function (pid) { var p = st.chars[pid]; if (p) p.prisonerOf = null; });
    civ.prisoners = [];
    addLog(st, 'diplo', '【灭亡】' + civ.name + '为' + (conqueror ? conqueror.name : '他人') + '所灭，宗庙倾覆。', conqueror ? conqueror.id : civ.id);
    notify(st, civ.id, '国都陷落，' + civ.name + '亡国。');
    if (conqueror) notify(st, conqueror.id, '灭' + civ.name + '之国！');
  }
  function captureCity(st, attCiv, attArmy, city, defCiv) {
    var lostWonders = (defCiv.id === st.playerCiv && city.wonders) ? city.wonders.slice() : [];
    if (city.governorId) {
      var oldGov = getChar(st, city.governorId);
      if (oldGov && oldGov.governs === city.id) oldGov.governs = null;
      city.governorId = null;
    }
    city.owner = attCiv.id;
    if (lostWonders.length) lostWonders.forEach(function (wid) { noteWonderLost(st, defCiv, wid, attCiv.id, city.id, 'capture'); });
    city.pop = Math.max(1, Math.round(city.pop * 0.75));
    city.queue = []; city.prodStock = 0; city.foodStock = 0;
    city.hp = Math.floor(city.maxHp * 0.4);
    // 占领地产
    st.tiles.forEach(function (t) { if (t.cityId === city.id) t.owner = attCiv.id; });
    // 部分建筑毁于兵火
    city.buildings = city.buildings.filter(function (b) { return b === 'walls' ? R.chance(st, 0.6) : R.chance(st, 0.75); });
    // 守军败退
    var defArmies = st.armies.filter(function (a) { return a.tile === city.tile && a.owner === defCiv.id; });
    defArmies.forEach(function (a) {
      if (a.settler) { removeArmy(st, a); return; }
      if (a.leaderId && R.chance(st, 0.5)) captureLeader(st, a, attCiv.id);
      var dest = nearestOwnCityTile(st, defCiv, city.tile, city.id);
      if (dest === null) { removeArmy(st, a); return; }
      relocateArmy(st, a, dest);
    });
    // 换主
    defCiv.cities = defCiv.cities.filter(function (x) { return x !== city.id; });
    attCiv.cities.push(city.id);
    city.capital = false;
    attArmy.tile = city.tile; attArmy.mp = 0;
    attCiv.prestige += 12; attCiv.stability = R.clamp(attCiv.stability + 2, 0, 100);
    defCiv.stability = R.clamp(defCiv.stability - 10, 0, 100); defCiv.prestige = Math.max(0, defCiv.prestige - 8);
    var msg = '【陷城】' + attCiv.name + '攻陷' + defCiv.name + '的' + city.name + '！';
    if (attArmy.leaderId === attCiv.rulerId) { attCiv.prestige += 3; msg += attCiv.name + '国君亲征破城，威震列国。'; }
    addLog(st, 'war', msg, attCiv.id);
    notify(st, attCiv.id, msg); notify(st, defCiv.id, msg);
    if (defCiv.capitalCityId === city.id) {
      addLog(st, 'war', '【都城陷落】' + defCiv.name + '都城' + city.name + '陷落，宗庙震动，社稷无主。', attCiv.id);
      notify(st, defCiv.id, '都城' + city.name + '陷落！');
      notify(st, attCiv.id, '攻陷' + defCiv.name + '都城' + city.name + '！');
      // 0.7.24 战争目标「夺都」：攻陷敌都城即达成，威望 +10、稳定 +5（每场战争一次）
      var wg = attCiv.warGoals && attCiv.warGoals[defCiv.id];
      if (wg && wg.goal === 'capital' && !wg.achieved) {
        wg.achieved = true; wg.achievedYear = st.year;
        attCiv.prestige += 10; attCiv.stability = R.clamp(attCiv.stability + 5, 0, 100);
        var wgm = '【战争目标】' + attCiv.name + '攻陷' + defCiv.name + '都城，达成「夺都」之约：威望 +10、稳定 +5。';
        addLog(st, 'war', wgm, attCiv.id); notify(st, attCiv.id, wgm);
      }
      if (defCiv.cities.length) defCiv.capitalCityId = defCiv.cities[0];
      var nc = getCity(st, defCiv.capitalCityId); if (nc) nc.capital = true;
    }
    if (!defCiv.cities.length) destroyCiv(st, defCiv, attCiv);
    if (st.provinces) {
      rebuildProvinces(st);
      // 0.7.26 B9 占领区治理成本：新占领的省民怨上涨（0.7.31b 回调：原始首都 +20，其余 +12）
      var cpv = city.provinceId ? getProvince(st, city.provinceId) : null;
      if (cpv) {
        var isOrigCap = (st.originalCapitals || []).some(function (o) { return o.cityId === city.id; });
        cpv.unrest = R.clamp((cpv.unrest || 0) + (isOrigCap ? 20 : 12), 0, 100);
      }
    }
    return msg;
  }
  function banditLoot(st, attArmy, city, defCiv) {
    var loot = Math.floor(defCiv.gold * 0.2);
    defCiv.gold -= loot;
    city.hp = Math.floor(city.maxHp * 0.3);
    city.pop = Math.max(1, city.pop - 1);
    city.foodStock = 0;
    removeArmy(st, attArmy);
    var msg = '【寇警】流寇攻破' + defCiv.name + '的' + city.name + '外郭，劫走 ' + loot + ' 金后散去。';
    addLog(st, 'war', msg, defCiv.id);
    notify(st, defCiv.id, msg);
    return msg;
  }
  function assaultCity(st, attCivId, attArmy, city, tacticId, formationId) {
    var defCiv = getCiv(st, city.owner);
    if (!defCiv) return { ok: false, msg: '无效目标' };
    var attCiv = getCiv(st, attCivId);
    var attMods = attCiv ? getMods(st, attCiv) : modsZero();
    var tactic = C.TACTIC_BY_ID[tacticId] || C.TACTIC_BY_ID.assault;
    if (tactic.needCav && cavShareOf(st, attArmy) < tactic.needCav) tactic = C.TACTIC_BY_ID.steady;
    if (!tacticUnlocked(st, attCivId, tactic.id)) tactic = C.TACTIC_BY_ID.steady;
    var attComp = compOf(st, attArmy);
    var cd = cityDefense(st, defCiv, city, attComp);
    var attD = powerDetail(st, attArmy, 'atk', city.tile, cd.defComp);
    var fmCity = formationOf(formationId);
    var docC = docOf(st, attArmy, attCiv);
    var docSiege = docC ? (docC.siege || 0) : 0;
    var A = attD.total * (1 + (attMods.siegePct || 0) + docSiege) * tactic.atkMul * (fmCity ? fmCity.atk[1] : 1) * R.randRange(st, 0.9, 1.1);
    if (attCivId === -1) A *= 0.9;
    if (cityHasCoast(st, city)) A *= 1 + Math.min(0.2, ((attCiv && attCiv.navy) || 0) * 0.04);
    var D = cd.total * (cd.stanceMult || 1) * R.randRange(st, 0.9, 1.1);
    attArmy.mp = 0;
    var attName = civName(st, attCivId), defName = defCiv.name;
    var msg;
    var terName = C.TERRAIN[st.tiles[city.tile].terrain].name;
    var detail = { tactic: tactic.name, attack: Math.round(A), defense: Math.round(D), intrinsic: Math.round(cd.intrinsic), armyDef: Math.round(cd.armyDef), terrain: terName, attackBreakdown: detailForUI(attD, attD.total * (1 + (attMods.siegePct || 0) + docSiege) * tactic.atkMul),
      defStance: cd.stanceName || '', defFormation: cd.formationName || '', stanceMult: cd.stanceMult || 1 };
    if (A <= D) {
      // 0.7.31b 平衡：攻城折损按大军规模摊薄（sqrt），小股部队仍吃亏；大军不再每攻一次掉 7–10%
      var attScale = Math.min(1, 4 / Math.sqrt(Math.max(1, attArmy.divisions.length)));
      var loss = R.clamp(0.10 + 0.07 * (D / Math.max(A, 1)), 0.08, 0.38) * tactic.ownLoss * attScale;
      var ld = applyLossesR(st, attArmy, loss * (cd.stanceFoeLoss || 1));
      cd.defArmies.forEach(function (a) { applyLossesR(st, a, 0.03 * tactic.foeLoss * (cd.stanceOwnLoss || 1)); if (!a.divisions.length) removeArmy(st, a); });
      if (attCivId !== -1 && R.chance(st, 0.15)) captureLeader(st, attArmy, city.owner);
      if (!attArmy.divisions.length) removeArmy(st, attArmy);
      armyBattleShock(st, attArmy, false);
      defCiv.prestige += 2;
      if (attCiv) attCiv.prestige = Math.max(0, attCiv.prestige - 1);
      msg = '【攻城】' + attName + '（' + tactic.name + '）强攻' + defName + '的' + city.name + '受挫：攻方 ' + Math.round(A) + ' 对守方 ' + Math.round(D) + '（城防 ' + Math.round(cd.intrinsic) + ' + 驻军 ' + Math.round(cd.armyDef) + '），折损 ' + ld + ' 队。';
      addLog(st, 'war', msg, attCivId === -1 ? city.owner : attCivId);
      notify(st, attCivId, msg); notify(st, city.owner, msg);
      if (getArmy(st, attArmy.id)) gainArmyXp(st, attArmy, 12);
      return { ok: true, captured: false, msg: msg, tactic: tactic.id, detail: detail };
    }
    var ratio = A / Math.max(D, 1);
    var attScale2 = Math.min(1, 4 / Math.sqrt(Math.max(1, attArmy.divisions.length)));
    var attLoss = applyLossesR(st, attArmy, R.clamp(0.07 + 0.05 / ratio, 0.03, 0.20) * tactic.ownLoss * (cd.stanceFoeLoss || 1) * attScale2);
    var defLoss = 0;
    cd.defArmies.forEach(function (a) {
      defLoss += applyLossesR(st, a, R.clamp(0.15 + 0.09 * Math.min(ratio, 2.5), 0.15, 0.48) * tactic.foeLoss * (cd.stanceOwnLoss || 1));
      if (!a.divisions.length) removeArmy(st, a);
    });
    armyBattleShock(st, attArmy, true);
    cd.defArmies.forEach(function (a) { armyBattleShock(st, a, false); });
    var dmg = Math.round((18 + 14 * Math.min(ratio, 2.5)) * (tactic.dmgMul || 1));
    city.hp = Math.max(0, city.hp - dmg);
    if (city.hp <= 0) {
      if (attCivId === -1) return { ok: true, captured: false, msg: banditLoot(st, attArmy, city, defCiv), tactic: tactic.id, detail: detail };
      if (attArmy.divisions.length <= 0) {
        city.hp = 1;
        return { ok: true, captured: false, msg: '【攻城】' + city.name + '城门将破，但攻方已无兵可用。', tactic: tactic.id, detail: detail };
      }
      gainArmyXp(st, attArmy, 35);
      var cmsg = captureCity(st, attCiv, attArmy, city, defCiv);
      return { ok: true, captured: true, msg: cmsg + '（攻方 ' + Math.round(A) + ' 对守方 ' + Math.round(D) + '，城防 -' + dmg + '，攻方折损 ' + attLoss + ' 队）', tactic: tactic.id, detail: detail };
    }
    msg = '【攻城】' + attName + '（' + tactic.name + '）强攻' + defName + '的' + city.name + '：攻方 ' + Math.round(A) + ' 对守方 ' + Math.round(D) + '（城防 ' + Math.round(cd.intrinsic) + ' + 驻军 ' + Math.round(cd.armyDef) + '），城防 -' + dmg + '，守军折损 ' + defLoss + ' 队，攻方折损 ' + attLoss + ' 队。';
    addLog(st, 'war', msg, attCivId === -1 ? city.owner : attCivId);
    notify(st, attCivId, msg); notify(st, city.owner, msg);
    if (getArmy(st, attArmy.id)) gainArmyXp(st, attArmy, 25);
    return { ok: true, captured: false, msg: msg, tactic: tactic.id, detail: detail };
  }
  // ---------- 行军 ----------
  function tileAllowed(st, civId, t, fleet) {
    if (!t) return false;
    var ter = C.TERRAIN[t.terrain];
    if (fleet) {
      if (t.terrain === 'coast' || t.terrain === 'river' || t.terrain === 'lake') return true;
      if (t.terrain === 'ocean') {
        if (civId === -1) return true;
        var fc = getCiv(st, civId);
        return !!(fc && fc.techs.indexOf('seafaring') >= 0);
      }
      return false;
    }
    if (t.terrain === 'river') {
      if (t.feature === 'ford' || (t.bridge !== undefined && t.bridge === civId)) return true;
      var rcA = getCiv(st, civId);
      return !!(rcA && rcA.techs && rcA.techs.indexOf('navigation') >= 0);
    }
    if (!ter.pass) return false;
    if (civId === -1) return true;
    if (t.owner === null || t.owner === civId) return true;
    return isWar(st, civId, t.owner);
  }
  function occupantBlocks(st, t, to, civId) {
    if (t.i === to) return false;
    var c = cityCenterAt(st, t.i);
    if (c && c.owner !== civId) return true;
    for (var i = 0; i < st.armies.length; i++) if (st.armies[i].tile === t.i) return true;
    return false;
  }
  function heapPush(h, item) {
    h.push(item);
    var i = h.length - 1;
    while (i > 0) {
      var p = (i - 1) >> 1;
      if (h[p].d <= h[i].d) break;
      var tmp = h[p]; h[p] = h[i]; h[i] = tmp; i = p;
    }
  }
  function heapPop(h) {
    var top = h[0], last = h.pop();
    if (h.length) {
      h[0] = last;
      var i = 0, n = h.length;
      for (;;) {
        var l = i * 2 + 1, r = l + 1, m = i;
        if (l < n && h[l].d < h[m].d) m = l;
        if (r < n && h[r].d < h[m].d) m = r;
        if (m === i) break;
        var t = h[m]; h[m] = h[i]; h[i] = t; i = m;
      }
    }
    return top;
  }
  // Dijkstra：从 from 到 to；中间格不可有军队/敌方城；目标格允许敌对或己方军队（用于攻击/会合）
  function findPath(st, civId, from, to, opts) {
    opts = opts || {};
    if (from === to) return { path: [from], cost: 0 };
    var n = st.cols * st.rows;
    var dist = new Array(n), prev = new Array(n), done = new Array(n);
    for (var i = 0; i < n; i++) { dist[i] = Infinity; prev[i] = -1; done[i] = false; }
    dist[from] = 0;
    var heap = [{ i: from, d: 0 }];
    while (heap.length) {
      var top = heapPop(heap), u = top.i;
      if (done[u]) continue;
      done[u] = true;
      if (u === to) break;
      var ut = st.tiles[u];
      var dirs = (ut.r & 1) ? M.ODD_DIRS : M.EVEN_DIRS;
      for (var k = 0; k < 6; k++) {
        var nq = ut.q + dirs[k][0], nr = ut.r + dirs[k][1];
        if (!M.inBounds(st, nq, nr)) continue;
        var v = nr * st.cols + nq; if (done[v]) continue;
        var vt = st.tiles[v];
        var allowV = tileAllowed(st, civId, vt, opts.fleet);
        // 0.4.3：宣战前可达性评估可把目标国领土视为可通行（assumeWar）；
        // AI 绕行时可只保留单步消耗不超过当年行军力的边（maxStep），避免首步走不动就永久停步。
        if (!allowV && opts.assumeWar !== undefined && opts.assumeWar !== null && vt.owner === opts.assumeWar && C.TERRAIN[vt.terrain].pass) allowV = true;
        if (!allowV) continue;
        if (!opts.fleet && opts.settler && vt.owner !== null && vt.owner !== civId) continue;
        if (v !== to && occupantBlocks(st, vt, to, civId)) continue;
        var c = stepMoveCost(st, u, v, civId, opts.fleet);
        if (!isFinite(c)) continue;
        if (opts.maxStep && c > opts.maxStep) continue;
        var nd = dist[u] + c;
        if (nd < dist[v]) { dist[v] = nd; prev[v] = u; heapPush(heap, { i: v, d: nd }); }
      }
    }
    if (dist[to] === Infinity) return null;
    var path = [], cur = to;
    while (cur !== -1) { path.push(cur); cur = prev[cur]; }
    path.reverse();
    return { path: path, cost: dist[to] };
  }
  function moveArmy(st, civId, armyId, targetIdx, opts) {
    opts = opts || {};
    var army = getArmy(st, armyId);
    if (!army) return { ok: false, msg: '军队不存在' };
    if (army.owner !== civId) return { ok: false, msg: '这不是我国的军队' };
    if (targetIdx === army.tile) return { ok: false, msg: '' };
    if (army.mp <= 0) return { ok: false, msg: '本年行军力已用尽' };
    var tt = st.tiles[targetIdx];
    if (!tileAllowed(st, civId, tt, army.fleet)) return { ok: false, msg: army.fleet ? '水师只能在海岸与海洋航行（深海需「远洋术」）' : '山高水远，此路不通（渡海须靠水师运载陆军登船）' };
    var city = cityCenterAt(st, targetIdx);
    var cityHostile = city && city.owner !== civId && isWar(st, civId, city.owner);
    var targetArmy = null, targetSettler = null;
    for (var i = 0; i < st.armies.length; i++) {
      var a = st.armies[i];
      if (a.tile !== targetIdx || a.owner === civId) continue;
      if (a.owner === -1 || isWar(st, civId, a.owner)) { if (a.settler) targetSettler = a; else if (!targetArmy) targetArmy = a; }
      else return { ok: false, msg: '那里驻扎着' + civName(st, a.owner) + '的军队，须先宣战' };
    }
    if (city && city.owner !== civId && !cityHostile) return { ok: false, msg: '那是' + civName(st, city.owner) + '的城池，须先宣战' };
    if (army.settler && (cityHostile || targetArmy)) return { ok: false, msg: '拓荒队不能作战' };
    if (tt.owner !== null && tt.owner !== civId && !isWar(st, civId, tt.owner) && civId !== -1) return { ok: false, msg: '未获' + civName(st, tt.owner) + '通行许可，须先宣战' };
    var path = findPath(st, civId, army.tile, targetIdx, { settler: army.settler, fleet: !!army.fleet });
    if (!path) {
      var rvAdj = 0;
      if (M.neighborsOfTile(st, army.tile).indexOf(targetIdx) >= 0) rvAdj = riverBetween(st, army.tile, targetIdx);
      if (rvAdj === 2 && !isFord(st, army.tile) && !isFord(st, targetIdx)) return { ok: false, msg: '大河阻隔，须从渡口过河' };
      return { ok: false, msg: '道路不通（大河需走渡口，或前路被阻）' };
    }
    if (path.cost > army.mp) return { ok: false, msg: '行军力不足（需 ' + path.cost + '，余 ' + army.mp + '）' };
    // 攻城
    if (cityHostile) {
      army.mp = 0;
      var res = assaultCity(st, civId, army, city, opts.tactic || autoTactic(st, civId, army, targetIdx), opts.formation);
      res.msg = res.msg || '攻城结束';
      return res;
    }
    // 野战
    if (targetArmy) {
      if (targetSettler) {
        if (city && !cityHostile) { /* 不会到这里 */ }
        removeArmy(st, targetSettler);
        army.tile = targetIdx; army.mp = 0;
        var m = '【劫掠】' + civName(st, civId) + '击溃' + civName(st, targetSettler.owner) + '的拓荒队。';
        addLog(st, 'war', m, civId); notify(st, targetSettler.owner, m);
        return { ok: true, msg: m };
      }
      var fres = fieldBattle(st, civId, army, targetArmy, opts.tactic || autoTactic(st, civId, army, targetIdx));
      return fres;
    }
    // 合并己方军队
    var own = null;
    for (i = 0; i < st.armies.length; i++) {
      a = st.armies[i];
      if (a !== army && a.tile === targetIdx && a.owner === civId && !a.settler) own = a;
    }
    if (own && !army.settler) {
    if (!opts.merge) return { ok: false, msg: '该格已有己方军团，不能直接移入；两军相邻或同格时请在军团页点「与此军会合」' };
      army.mp -= path.cost;
      var rest = Math.max(0, army.mp);
      // 保留目的地军队作为合并后的主体
      own.divisions = own.divisions.concat(army.divisions);
      if (!own.leaderId && army.leaderId) {
        own.leaderId = army.leaderId;
        var lc = getChar(st, army.leaderId); if (lc) lc.armyId = own.id;
        army.leaderId = null;
      } else if (army.leaderId) {
        var lc2 = getChar(st, army.leaderId); if (lc2) lc2.armyId = null;
        army.leaderId = null;
      }
      own.mp = Math.max(own.mp, rest);
      removeArmy(st, army);
      return { ok: true, mergedInto: own.id, msg: '两军会合' };
    }
    if (city && !cityHostile && city.owner !== civId) return { ok: false, msg: '不可进入他国城池' };
    army.tile = targetIdx;
    army.mp -= path.cost;
    // 消灭同格无保护拓荒队（只有在宣战状态下才可能）
    if (!army.settler && targetSettler) { removeArmy(st, targetSettler); }
    return { ok: true, msg: '', moved: true };
  }
  // ---------- 0.4 预设行动位置：多年自动行军（每回合结算时用新一年的行军力前进） ----------
  function processMoveOrders(st, onlyId) {
    var ids = st.armies.filter(function (a) { return a.order && a.owner === st.playerCiv && (!onlyId || a.id === onlyId); }).map(function (a) { return a.id; });
    ids.forEach(function (aid) {
      var a = getArmy(st, aid); if (!a || !a.order) return;
      var target = a.order.tile;
      if (!st.tiles[target]) { a.order = null; return; }
      if (a.tile === target) { a.order = null; return; }
      if (a.mp <= 0) return;
      var path = findPath(st, a.owner, a.tile, target, { settler: a.settler, fleet: !!a.fleet });
      if (!path || path.path.length < 2) { notify(st, a.owner, '行军令取消：' + armyName(st, a) + ' 已无法前往目标。'); a.order = null; return; }
      var acc = 0, last = -1;
      for (var i = 1; i < path.path.length; i++) {
        var c = stepMoveCost(st, path.path[i - 1], path.path[i], a.owner, !!a.fleet);
        if (!isFinite(c) || acc + c > a.mp) break;
        acc += c; last = i;
      }
      if (last < 0) return;
      var dest = path.path[last];
      var res = moveArmy(st, a.owner, a.id, dest, {});
      var cur = getArmy(st, aid);
      if (!res.ok) {
        notify(st, a.owner, '行军令取消：' + armyName(st, a) + '（' + (res.msg || '前进受阻') + '）');
        if (cur) cur.order = null;
        return;
      }
      if (dest === target) {
        notify(st, a.owner, '行军令完成：' + armyName(st, a) + ' 已抵达预定目标。');
        if (cur) cur.order = null;
      } else if (cur) {
        notify(st, a.owner, '行军令：' + armyName(st, a) + ' 向预定目标前进，本年余 ' + cur.mp + ' 行军力。');
      }
    });
  }
  // 显式会合：相邻的两支己方战兵军团合为一军（消耗 1 行军力）；同格（如城内拆分出的军团）免费合并
  function mergeIntoHost(st, civId, hostId, otherId) {
    var host = getArmy(st, hostId), other = getArmy(st, otherId);
    if (!host || !other || host === other) return { ok: false, msg: '无可会合的友军' };
    if (host.owner !== civId || other.owner !== civId) return { ok: false, msg: '只能与本国的军团会合' };
    if (host.settler || other.settler) return { ok: false, msg: '拓荒队不能与战兵会合' };
    var sameTile = host.tile === other.tile;
    if (!sameTile && M.neighborsOfTile(st, host.tile).indexOf(other.tile) < 0) return { ok: false, msg: '两支军团需相邻或同格才能会合' };
    if (!sameTile && host.mp < 1) return { ok: false, msg: '行军力已用尽，无法会合' };
    host.divisions = host.divisions.concat(other.divisions);
    if (!host.leaderId && other.leaderId) {
      host.leaderId = other.leaderId;
      var lc = getChar(st, other.leaderId); if (lc) lc.armyId = host.id;
      other.leaderId = null;
    } else if (other.leaderId) {
      var lc2 = getChar(st, other.leaderId); if (lc2) lc2.armyId = null;
      other.leaderId = null;
    }
    other.mp = 0; if (!sameTile) host.mp -= 1;
    removeArmy(st, other);
    return { ok: true, mergedInto: host.id, msg: (sameTile ? '同格两军合并，编为一军（' : '两军会合，编为一军（') + host.divisions.length + ' 队）' };
  }
  function mergeArmies(st, civId, armyId, targetArmyId) {
    var a = getArmy(st, armyId), b = getArmy(st, targetArmyId);
    if (!a || !b || a === b) return { ok: false, msg: '无可会合的友军' };
    if (a.owner !== civId || b.owner !== civId) return { ok: false, msg: '只能与本国的军团会合' };
    if (a.settler || b.settler) return { ok: false, msg: '拓荒队不能与战兵会合' };
    var sameTile = a.tile === b.tile;
    if (!sameTile && M.neighborsOfTile(st, a.tile).indexOf(b.tile) < 0) return { ok: false, msg: '两支军团需相邻或同格才能会合' };
    if (!sameTile && a.mp < 1) return { ok: false, msg: '行军力已用尽，无法会合' };
    b.divisions = b.divisions.concat(a.divisions);
    if (!b.leaderId && a.leaderId) {
      b.leaderId = a.leaderId;
      var lc = getChar(st, a.leaderId); if (lc) lc.armyId = b.id;
      a.leaderId = null;
    } else if (a.leaderId) {
      var lc2 = getChar(st, a.leaderId); if (lc2) lc2.armyId = null;
      a.leaderId = null;
    }
    a.mp = 0;
    removeArmy(st, a);
    return { ok: true, mergedInto: b.id, msg: (sameTile ? '同格两军合并，编为一军（' : '两军会合，编为一军（') + b.divisions.length + ' 队）' };
  }
  function estimateWin(A, D) {
    if (A <= 0) return 0.02;
    if (D <= 0) return 0.98;
    var z = (A - D) / Math.max(6, (A + D) * 0.22);
    return R.clamp(1 / (1 + Math.exp(-z)), 0.02, 0.98);
  }
  function detailForUI(d, effective) {
    if (!d) return null;
    return {
      power: Math.round(effective), base: Math.round(d.base), baseRaw: d.baseRaw !== undefined ? Math.round(d.baseRaw) : Math.round(d.base),
      modPct: d.modPart, leaderPct: d.leaderPart || 0,
      leaderName: d.leaderName || '', leaderMartialPart: d.leaderMartialPart || 0, leaderProwessPart: d.leaderProwessPart || 0, leaderTraitPart: d.leaderTraitPart || 0,
      counterPct: d.counterAvg - 1, cavPct: d.cavMult - 1, riverPct: d.riverMult - 1, cavShare: d.cavShare, flankPct: (d.flankMult || 1) - 1, levelPct: d.levelPct || 0,
      supply: d.supply, supplyLabel: d.supplyLabel || '', supplyMult: d.supplyMult !== undefined ? d.supplyMult : 1,
      orgMult: d.orgMult !== undefined ? d.orgMult : 1, moraleMult: d.moraleMult !== undefined ? d.moraleMult : 1,
      org: d.org, morale: d.morale, frontMult: d.frontMult !== undefined ? d.frontMult : 1, fortMult: d.fortMult !== undefined ? d.fortMult : 1,
      navyMult: d.navyMult !== undefined ? d.navyMult : 1, weatherMult: d.weatherMult !== undefined ? d.weatherMult : 1,
      weatherId: d.weatherId || '', weatherName: d.weatherName || '', frontBonus: d.frontBonus || 0,
      terrainFitPct: d.terrainFitPct || 0, terrainFit: d.terrainFit || null
    };
  }
  // 战前评估（不改状态、不耗 MP）：返回战力拆解、预计胜率；tacticId 为即将采用的战术，formationId 为当前阵型（按野战主力阶段估算）
  // opts（可选，纯预估）：{ leaderId: 候选主将 / null, templateId: 候选编制 }，用于换将/换编制的差额模拟
  function previewAttack(st, civId, armyId, targetIdx, tacticId, formationId, opts) {
    var army = getArmy(st, armyId);
    if (!army || army.owner !== civId) return { ok: false, msg: '军团不存在' };
    if (army.settler) return { ok: false, msg: '拓荒队不能作战' };
    var simArmy = estimateArmyVariant(army, opts);
    var tactic = C.TACTIC_BY_ID[tacticId] || C.TACTIC_BY_ID.assault;
    var fm = (C.FORMATION_BY_ID && C.FORMATION_BY_ID[formationId]) || null;
    var cavShare = cavShareOf(st, simArmy);
    if (tactic.needCav && cavShare < tactic.needCav) return { ok: false, msg: '「' + tactic.name + '」需骑军占比≥' + Math.round(tactic.needCav * 100) + '%' };
    if (!tacticUnlocked(st, civId, tactic.id)) return { ok: false, msg: '「' + tactic.name + '」需先研究「骑术」' };
    var tt = st.tiles[targetIdx], ter = C.TERRAIN[tt.terrain];
    var city = cityCenterAt(st, targetIdx);
    var cityHostile = city && city.owner !== civId && isWar(st, civId, city.owner);
    var targetArmy = null, targetSettler = null, blockedByOwn = false;
    for (var i = 0; i < st.armies.length; i++) {
      var a = st.armies[i]; if (a.tile !== targetIdx) continue;
      if (a.owner === civId) { blockedByOwn = true; continue; }
      if (a.owner === -1 || isWar(st, civId, a.owner)) { if (a.settler) targetSettler = a; else if (!targetArmy) targetArmy = a; }
      else return { ok: false, msg: '那里驻扎着' + civName(st, a.owner) + '的军队，须先宣战' };
    }
    if (city && city.owner !== civId && !cityHostile) return { ok: false, msg: '那是' + civName(st, city.owner) + '的城池，须先宣战' };
    if (!cityHostile && !targetArmy && !targetSettler) return { ok: false, msg: blockedByOwn ? '那里是己方军团，请用「会合」' : '那里没有可进攻的目标' };
    var rv = riverBetween(st, army.tile, targetIdx);
    if (rv === 2 && !isFord(st, army.tile) && !isFord(st, targetIdx)) return { ok: false, msg: '大河阻隔，须从渡口过河' };
    if (cityHostile) {
      var defCiv = getCiv(st, city.owner);
      var defCompAll = {};
      st.armies.forEach(function (x) { if (x.tile === targetIdx && x.owner === city.owner && !x.settler) addComp(defCompAll, compOf(st, x)); });
      var cd = cityDefense(st, defCiv, city, compOf(st, simArmy));
      var attD = powerDetail(st, simArmy, 'atk', city.tile, defCompAll);
      var attMods = getMods(st, getCiv(st, civId));
      var docP = docOf(st, simArmy, getCiv(st, civId));
      var A = attD.total * (1 + (attMods.siegePct || 0) + (docP ? (docP.siege || 0) : 0)) * tactic.atkMul * (fm ? fm.atk[1] : 1);
      if (civId === -1) A *= 0.9;
      if (cityHasCoast(st, city)) A *= 1 + Math.min(0.2, ((getCiv(st, civId) && getCiv(st, civId).navy) || 0) * 0.04);
      var D = cd.total * (cd.stanceMult || 1);
      var ratio = A / Math.max(D, 1);
      return {
        ok: true, kind: 'city', tactic: tactic.id, terrain: tt.terrain, terrainDef: ter.def,
        targetName: city.name, winProb: estimateWin(A, D), dmgIfWin: Math.round((18 + 14 * Math.min(ratio, 2.5)) * (tactic.dmgMul || 1)),
        att: detailForUI(attD, A), def: null,
        city: { name: city.name, hp: Math.round(city.hp), maxHp: city.maxHp, intrinsic: Math.round(cd.intrinsic), armyDef: Math.round(cd.armyDef), total: Math.round(cd.total), defArmies: cd.defArmies.length, stanceName: cd.stanceName || '', formationName: cd.formationName || '', stanceMult: cd.stanceMult || 1 }
      };
    }
    if (targetSettler && !targetArmy) return { ok: true, kind: 'settler', tactic: tactic.id, winProb: 0.98, targetName: civName(st, targetSettler.owner) + '拓荒队', att: detailForUI(powerDetail(st, simArmy, 'atk', targetIdx, {}), armyPower(st, simArmy, 'atk', targetIdx, {})), def: null, dmgIfWin: 0 };
    var attComp = compOf(st, simArmy), defComp = compOf(st, targetArmy);
    var attD2 = powerDetail(st, simArmy, 'atk', targetIdx, defComp);
    var defD2 = powerDetail(st, targetArmy, 'def', targetIdx, attComp);
    var dStance = defStanceOf(st, targetArmy), dForm = defFormationOf(st, targetArmy);
    var A2 = attD2.total * tactic.atkMul * (fm ? fm.atk[1] : 1); if (civId === -1) A2 *= 0.9;
    var terrainMult = tactic.ignoreTerrain ? 1 : (1 + (ter.def || 0) / 100);
    var D2 = defD2.total * terrainMult * (fm ? fm.def[1] : 1) * dStance.defMul * (dForm ? dForm.def[1] : 1);
    return {
      ok: true, kind: 'field', tactic: tactic.id, terrain: tt.terrain, terrainDef: ter.def, terrainIgnored: !!tactic.ignoreTerrain,
      targetName: armyName(st, targetArmy), winProb: estimateWin(A2, D2), dmgIfWin: 0,
      att: detailForUI(attD2, A2), def: detailForUI(defD2, D2), defArmyName: armyName(st, targetArmy),
      defStance: dStance.name, defFormation: dForm ? dForm.name : '', defStanceMult: dStance.defMul * (dForm ? dForm.def[1] : 1)
    };
  }
  // AI（以及未指定战术时）自动挑战术
  function autoTactic(st, civId, army, targetIdx) {
    var cav = cavShareOf(st, army);
    var pv = previewAttack(st, civId, army.id, targetIdx, 'steady');
    if (!pv.ok) return 'steady';
    if (pv.winProb >= 0.62 && cav >= 0.25 && tacticUnlocked(st, civId, 'flank')) return 'flank';
    if (pv.winProb >= 0.56) return 'assault';
    return 'steady';
  }
  // 可达格（供 UI 高亮）：敌对军团/城邑＝红格；己方驻军格不显示（会合须显式操作）
  function reachableTiles(st, civId, army) {
    var out = {};
    if (!army || army.mp <= 0) return out;
    var n = st.cols * st.rows;
    var dist = new Array(n), done = new Array(n);
    for (var i = 0; i < n; i++) { dist[i] = Infinity; done[i] = false; }
    dist[army.tile] = 0;
    var heap = [{ i: army.tile, d: 0 }];
    while (heap.length) {
      var top = heapPop(heap), u = top.i;
      if (done[u]) continue;
      done[u] = true;
      if (dist[u] > army.mp) break;
      var ut = st.tiles[u];
      var dirs = (ut.r & 1) ? M.ODD_DIRS : M.EVEN_DIRS;
      for (var k = 0; k < 6; k++) {
        var nq = ut.q + dirs[k][0], nr = ut.r + dirs[k][1];
        if (!M.inBounds(st, nq, nr)) continue;
        var v = nr * st.cols + nq; if (v === army.tile) continue;
        var vt = st.tiles[v];
        if (!tileAllowed(st, civId, vt, army.fleet)) continue;
        if (!army.fleet && army.settler && vt.owner !== null && vt.owner !== civId) continue;
        var c = stepMoveCost(st, u, v, civId, army.fleet);
        if (!isFinite(c)) continue;
        var nd = dist[u] + c;
        if (nd > army.mp) continue;
        var terminal = false, isAttack = false;
        var cy = cityCenterAt(st, v);
        if (cy && cy.owner !== civId) {
          if (army.settler) continue;
          terminal = true; isAttack = true;
        }
        for (var j = 0; j < st.armies.length; j++) {
          var a = st.armies[j];
          if (a.tile !== v) continue;
          if (a.owner === civId) { terminal = true; break; }
          if (army.settler) { terminal = true; break; }
          if (a.owner === -1 || isWar(st, civId, a.owner)) { terminal = true; isAttack = true; }
          else terminal = true;
        }
        if (terminal) {
          if (isAttack) out[v] = { cost: nd, attack: true };
          continue;
        }
        if (nd < dist[v]) { dist[v] = nd; out[v] = { cost: nd, attack: false }; heapPush(heap, { i: v, d: nd }); }
      }
    }
    return out;
  }
  // ---------- 工程队：修路 / 架桥 / 地块改良；镇：建镇 / 专精 / 升格 ----------
  // 0.4.4：支持特殊资源改良（imp.feature）：传入 tile 对象时按其 feature 判定；也兼容旧的 terrain 字符串
  function improvementAllowed(tile, impId) {
    var imp = C.IMPROVEMENTS[impId];
    if (!imp) return false;
    if (imp.feature) {
      if (!(tile && typeof tile === 'object' && tile.feature === imp.feature)) return false;
      if (imp.feature === 'horse') return tile.terrain === 'grassland' || tile.terrain === 'plains';
      return true;
    }
    var terrainId = (typeof tile === 'string') ? tile : (tile && tile.terrain);
    return !!(imp.terrains && imp.terrains.indexOf(terrainId) >= 0);
  }
  function buildRoad(st, civ, army) {
    if (!army || !army.engineer || army.owner !== civ.id) return { ok: false, msg: '需选中本国工程队' };
    var t = st.tiles[army.tile];
    if (t.terrain === 'coast') return { ok: false, msg: '工程队不在陆地上' };
    if (t.wonder) return { ok: false, msg: '此地已有奇观' };
    if (wonderTileReserved(st, army.tile)) return { ok: false, msg: '此地正为奇观选址预留' };
    if (t.road) return { ok: false, msg: '此地已有驰道' };
    if (civ.gold < 8) return { ok: false, msg: '国库不足（需 8 金）' };
    civ.gold -= 8; t.road = true;
    return { ok: true, msg: '驰道修成：进入此格少耗 1 行军力' };
  }
  function buildBridge(st, civ, army) {
    if (!army || !army.engineer || army.owner !== civ.id) return { ok: false, msg: '需选中本国工程队' };
    if (army.mp <= 0) return { ok: false, msg: '工程队本年行动力已用尽' };
    if (!st.bridgeEdges) st.bridgeEdges = {};
    var cands = M.neighborsOfTile(st, army.tile).filter(function (nb) {
      var nt = st.tiles[nb];
      if (nt.terrain === 'river') return !(nt.bridge !== undefined && nt.bridge === civ.id);
      return riverBetween(st, army.tile, nb) > 0 && !hasBridge(st, army.tile, nb);
    });
    if (!cands.length) return { ok: false, msg: '本地无未架桥的河段' };
    var brLvl = function (nb) { return st.tiles[nb].terrain === 'river' ? 2 : riverBetween(st, army.tile, nb); };
    cands.sort(function (a, b) { return brLvl(b) - brLvl(a); });
    var nb = cands[0], lvl = brLvl(nb);
    // 0.5.0：小河桥 10 金；大河桥 25 金且需营造术；架桥消耗工程队全部行动力
    if (lvl === 2 && civ.techs.indexOf('masonry') < 0) return { ok: false, msg: '大河架桥需先研究「营造术」' };
    var cost = lvl === 2 ? 25 : 10;
    if (civ.gold < cost) return { ok: false, msg: '国库不足（需 ' + cost + ' 金）' };
    if (st.tiles[nb].terrain === 'river') st.tiles[nb].bridge = civ.id; else st.bridgeEdges[M.edgeKey(army.tile, nb)] = 1;
    civ.gold -= cost; army.mp = 0;
    return { ok: true, msg: (lvl === 2 ? '已架大河石桥（25 金，消耗本年行动力）' : '已架小桥（10 金，消耗本年行动力）') + '：此河段可通行，渡河进攻不再减益' };
  }
  function buildImprovement(st, civ, army, impId) {
    if (!army || !army.engineer || army.owner !== civ.id) return { ok: false, msg: '需选中本国工程队' };
    var imp = C.IMPROVEMENTS[impId]; if (!imp) return { ok: false, msg: '无此改良' };
    var t = st.tiles[army.tile];
    if (t.owner !== civ.id) return { ok: false, msg: '只能在本国领地上改良' };
    if (cityCenterAt(st, army.tile)) return { ok: false, msg: '城邑中心不可改良' };
    if (t.wonder) return { ok: false, msg: '此地已有奇观' };
    if (wonderTileReserved(st, army.tile)) return { ok: false, msg: '此地正为奇观选址预留' };
    if (!improvementAllowed(t, impId)) return { ok: false, msg: imp.feature ? ('只能在' + ((C.FEATURES[imp.feature] && C.FEATURES[imp.feature].name) || '特殊资源点') + '上修' + imp.name) : ('此地不宜修' + imp.name) };
    if (t.improvement) return { ok: false, msg: '此地已有' + C.IMPROVEMENTS[t.improvement].name };
    if (civ.gold < imp.cost) return { ok: false, msg: '国库不足（需 ' + imp.cost + ' 金）' };
    civ.gold -= imp.cost; t.improvement = impId;
    return { ok: true, msg: '建成' + imp.name + '：' + imp.desc };
  }
  function specializeTown(st, civ, cityId, specId) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id || city.kind !== 'town') return { ok: false, msg: '只有镇可选专精' };
    if (city.spec) return { ok: false, msg: '已选定专精，不可更改' };
    if (!C.TOWN_SPEC_BY_ID[specId]) return { ok: false, msg: '无此专精' };
    city.spec = specId; city.specLevel = 1;
    return { ok: true, msg: city.name + '专精为「' + C.TOWN_SPEC_BY_ID[specId].name + '」' };
  }
  // 0.7.27 镇专精进阶：Lv.1 → Lv.2（人口 ≥4；60 + 人口×6 金）
  function upgradeTownSpec(st, civ, cityId) {
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id || city.kind !== 'town') return { ok: false, msg: '只有镇可进阶专精' };
    if (!city.spec) return { ok: false, msg: '尚未择定专精' };
    if (townSpecLevel(city) >= 2) return { ok: false, msg: '专精已至 Lv.2' };
    if (city.pop < 4) return { ok: false, msg: '专精进阶需人口 ≥4' };
    var cost = 60 + city.pop * 6;
    if (civ.gold < cost) return { ok: false, msg: '专精进阶需 ' + cost + ' 金' };
    civ.gold -= cost; city.specLevel = 2;
    var d2 = townSpecDesc(city);
    addLog(st, 'city', civ.name + '的' + city.name + '专精进阶：' + d2 + '。', civ.id);
    notify(st, civ.id, city.name + '专精升至 Lv.2：' + d2);
    return { ok: true, msg: city.name + '专精升至 Lv.2（花费 ' + cost + ' 金）：' + d2 };
  }
  function upgradeTown(st, civ, cityId, opts) {
    opts = opts || {};
    var city = getCity(st, cityId);
    if (!city || city.owner !== civ.id) return { ok: false, msg: '无此城邑' };
    if (city.kind !== 'town') return { ok: false, msg: '这里已经是城' };
    var base = 100 + city.pop * 8;
    var keep = !!(opts.keepSpec && city.spec);
    var cost = base + (keep ? Math.round(base * 0.5) : 0);
    if (civ.gold < cost) return { ok: false, msg: (keep ? '升格为城并保留专精底色' : '升格为城') + '需 ' + cost + ' 金' };
    civ.gold -= cost; city.kind = 'city';
    var keptName = '';
    if (keep) { city.specLevel = 1; keptName = (C.TOWN_SPEC_BY_ID[city.spec] || {}).name || ''; }
    else { city.spec = null; city.specLevel = 0; }
    if (!civ.capitalCityId) { civ.capitalCityId = city.id; city.capital = true; }
    if (st.provinces && st.provinces.length) rebuildProvinces(st);
    addLog(st, 'city', civ.name + '将' + city.name + '由镇升格为城' + (keep ? '，并保留「' + keptName + '」传承为城的专精底色' : '') + '。', civ.id);
    return { ok: true, msg: city.name + '升格为城（花费 ' + cost + ' 金）' + (keep ? '，保留专精底色「' + keptName + '」' : '') + '，恢复营造与征募' };
  }
  function foundCity(st, civ, army, opts) {
    opts = opts || {};
    if (!army || !army.settler || army.owner !== civ.id) return { ok: false, msg: '不是本国拓荒队' };
    if (army.engineer) return { ok: false, msg: '工程队负责修路架桥与改良，不能建城' };
    var isTown = opts.kind === 'town';
    if (!canFoundCity(st, civ.id, army.tile, opts)) return { ok: false, msg: isTown ? '此地不可建镇（须为无主或本国可耕之地，且距任何城/镇至少二格）' : '此地不可建城（须为无主可耕之地，且距他城至少三格）' };
    if (isTown && (!civ.capitalCityId || !getCity(st, civ.capitalCityId))) return { ok: false, msg: '先立都城，再建镇' };
    var tileIdx = army.tile;
    removeArmy(st, army);
    var city = createCity(st, civ, tileIdx, 2, { kind: isTown ? 'town' : 'city', capital: !isTown && (!civ.capitalCityId || !getCity(st, civ.capitalCityId)) });
    addLog(st, 'city', civ.name + '在' + city.name + (isTown ? '筑镇' : '筑城立邑') + '。', civ.id);
    if (civ.id === st.playerCiv) notify(st, civ.id, (isTown ? '新镇「' + city.name + '」建立（无营造队列，可定专精、可升格为城）。' : '新邑「' + city.name + '」建成。'));
    return { ok: true, msg: (isTown ? '筑镇' : '筑城') + '「' + city.name + '」', city: city };
  }

  // 赎金 / 处决
  function ransomValue(st, ch) {
    var s = charStats(st, ch), sum = 0;
    C.STAT_KEYS.forEach(function (k) { sum += s[k]; });
    return 20 + sum * 3;
  }
  function releasePrisoner(st, civ, charId, opts) {
    opts = opts || {};
    var ch = getChar(st, charId);
    if (!ch || ch.prisonerOf !== civ.id) return { ok: false, msg: '不在牢中' };
    civ.prisoners = civ.prisoners.filter(function (x) { return x !== charId; });
    ch.prisonerOf = null;
    if (opts.pay) {
      var target = getCiv(st, ch.civId);
      if (!target || !target.alive) return { ok: false, msg: '其国已亡，无人来赎' };
      var v = ransomValue(st, ch);
      if (target.gold < v) return { ok: false, msg: target.name + '国库不足，付不起 ' + v + ' 金赎金' };
      target.gold -= v; civ.gold += v;
      addLog(st, 'diplo', ch.name + '被' + target.name + '以 ' + v + ' 金赎回。', civ.id);
      return { ok: true, msg: '收到赎金 ' + v + ' 金，' + ch.name + '获释' };
    }
    if (opts.execute) {
      ch.alive = false; ch.retired = true;
      civ.prestige = Math.max(0, civ.prestige + 3); civ.stability = R.clamp(civ.stability - 2, 0, 100);
      st.civs.forEach(function (o) { if (o.alive && o.id !== civ.id) civ.rel[o.id] = R.clamp((civ.rel[o.id] || 0) - 8, -100, 100); });
      addLog(st, 'war', civ.name + '处决了俘虏' + ch.name + '。', civ.id);
      return { ok: true, msg: ch.name + '已被处决（威望 +3，稳定 -2，列国关系 -8）' };
    }
    var home = getCiv(st, ch.civId);
    if (home && home.alive) { home.rel[civ.id] = R.clamp((home.rel[civ.id] || 0) + 5, -100, 100); }
    addLog(st, 'war', civ.name + '释放了俘虏' + ch.name + '。', civ.id);
    return { ok: true, msg: ch.name + '获释（对方好感 +5）' };
  }
  // ---------- 事件 ----------
  function eventEligible(st, civ, e) {
    if (e.once !== false && st.seen[e.id]) return false;
    var w = e.when || {};
    if (w.minTurn && st.turn < w.minTurn) return false;
    if (w.maxTurn && st.turn > w.maxTurn) return false;
    if (w.atWar && !(civ.wars.length > 0)) return false;
    if (w.notAtWar && (civ.wars.length > 0)) return false;
    if (w.minCities && civ.cities.length < w.minCities) return false;
    if (w.goldMin && civ.gold < w.goldMin) return false;
    if (w.minStability && civ.stability < w.minStability) return false;
    if (w.maxStability && civ.stability > w.maxStability) return false;
    if (w.rulerTrait) { var tr = getRuler(st, civ); if (!tr || tr.traits.indexOf(w.rulerTrait) < 0) return false; }
    if (w.openingTrait) { if ((civ.openingTraits || []).indexOf(w.openingTrait) < 0) return false; }
    if (st.eventHistory.length) {
      var recent = st.eventHistory.slice(-6);
      if (recent.indexOf(e.id) >= 0) return false;
    }
    return true;
  }
  function maybeEvent(st) {
    var civ = getCiv(st, st.playerCiv);
    if (!civ || !civ.alive) return null;
    // 0.7.25 B13 事件链：先结清到期的后续事件（链事件不进入随机池）
    if (st.pendingChains && st.pendingChains.length) {
      var due = null;
      for (var ci = 0; ci < st.pendingChains.length; ci++) { if (st.pendingChains[ci].dueTurn <= st.turn) { due = st.pendingChains[ci]; break; } }
      if (due) {
        st.pendingChains = st.pendingChains.filter(function (x) { return x !== due; });
        var cev = C.EVENT_BY_ID[due.id];
        if (cev) { st.seen[cev.id] = (st.seen[cev.id] || 0) + 1; st.eventHistory.push(cev.id); if (st.eventHistory.length > 30) st.eventHistory.shift(); st.turnsSinceEvent = 0; return cev; }
      }
    }
    st.turnsSinceEvent++;
    if (st.turn < 2) return null;
    var force = st.turnsSinceEvent >= 3;
    if (!force && !R.chance(st, 0.42)) return null;
    var pool = [];
    for (var i = 0; i < C.EVENTS.length; i++) if (!C.EVENTS[i].crisis && !C.EVENTS[i].chain && eventEligible(st, civ, C.EVENTS[i])) pool.push(C.EVENTS[i]);
    if (!pool.length) return null;
    var latePool = pool.filter(function (e) { return e.when && e.when.minTurn && e.when.minTurn >= 81; });
    if (latePool.length && R.chance(st, 0.6)) pool = latePool;
    var ev = R.pick(st, pool);
    st.seen[ev.id] = (st.seen[ev.id] || 0) + 1;
    st.eventHistory.push(ev.id);
    if (st.eventHistory.length > 30) st.eventHistory.shift();
    st.turnsSinceEvent = 0;
    return ev;
  }
  function eventText(st, text) {
    var civ = getCiv(st, st.playerCiv), ruler = getRuler(st, civ);
    var others = st.civs.filter(function (c) { return c.alive && c.id !== st.playerCiv; });
    var h0 = R.hashStr(String(text) + '|' + st.turn);
    var other = others.length ? others[h0 % others.length].name : '邻邦';
    var rivalCiv = others.length ? others[(h0 + 1) % others.length] : null;
    var rival = rivalCiv ? (getRuler(st, rivalCiv) ? getRuler(st, rivalCiv).name : '邻国国君') : '邻国国君';
    var heir = getHeir(st, civ);
    var court = civ ? getCourtiers(st, civ).filter(function (c) { return c.age >= 16; }) : [];
    var courtier = court.length ? court[(h0 + 2) % court.length].name : '近臣';
    return String(text)
      .replace(/\{ruler\}/g, ruler ? ruler.name : '君上')
      .replace(/\{civ\}/g, civ ? civ.name : '我国')
      .replace(/\{other\}/g, other)
      .replace(/\{heir\}/g, heir ? heir.name : '储君')
      .replace(/\{courtier\}/g, courtier)
      .replace(/\{rival\}/g, rival);
  }
  function choiceChance(st, civ, ch) {
    if (!ch.stat) return 1;
    var ruler = getRuler(st, civ);
    var s = ruler ? charStats(st, ruler)[ch.stat] : 5;
    return R.clamp(0.40 + (s - ch.dc) * 0.055, 0.08, 0.92);
  }
  function resolveEventChoice(st, civ, choiceIndex) {
    if (!st.pendingEvent) return { ok: false, msg: '当前没有待处理事件' };
    var ev = C.EVENT_BY_ID[st.pendingEvent];
    if (!ev) { st.pendingEvent = null; return { ok: false, msg: '事件不存在' }; }
    var ch = ev.choices[choiceIndex];
    if (!ch) return { ok: false, msg: '无效选项' };
    var text, effects, success = true;
    if (ch.stat) {
      var p = choiceChance(st, civ, ch);
      success = R.rand(st) < p;
      var br = success ? ch.success : ch.failure;
      text = br.text; effects = br.effects || {};
    } else { text = ch.result || ''; effects = ch.effects || {}; }
    applyEffects(st, civ, effects, 'event');
    scheduleChain(st, ev.id);
    var ctxText = eventText(st, ev.title + '：' + ch.label + '。' + text);
    addLog(st, 'event', '【' + eventText(st, ev.title) + '】' + ctxText, civ.id);
    st.pendingEvent = null;
    return { ok: true, title: eventText(st, ev.title), text: ctxText, effects: effects, success: success, stat: ch.stat || null };
  }

  // ---------- 0.5.1 胜利 / 时代 / 奇观争夺目标 ----------
  var extraVictoryChecks = {};
  function registerVictoryCheck(type, fn) { if (C.VICTORY_TYPES[type]) extraVictoryChecks[type] = fn; }
  function ensureOriginalCapitals(st) {
    if (!st.originalCapitals || !st.originalCapitals.length) {
      st.originalCapitals = st.civs.map(function (c) {
        var cap = getCity(st, c.capitalCityId);
        return { cityId: c.capitalCityId, civId: c.id, name: cap ? cap.name : '' };
      }).filter(function (o) { return o.cityId !== null && o.cityId !== undefined; });
    }
    return st.originalCapitals;
  }
  function allOriginalCapitalsOwned(st, civ) {
    var caps = ensureOriginalCapitals(st);
    if (!caps.length) return false;
    for (var i = 0; i < caps.length; i++) {
      var c = getCity(st, caps[i].cityId);
      if (!c || c.owner !== civ.id) return false;
    }
    return true;
  }
  function checkVictory(st, atEnd) {
    if (!st) return [];
    st.victories = st.victories || {};
    st.victoryQueue = st.victoryQueue || [];
    var civ = getCiv(st, st.playerCiv);
    if (!civ || !civ.alive) return [];
    var newly = [];
    function achieve(type) {
      if (!C.VICTORY_TYPES[type] || st.victories[type]) return;
      st.victories[type] = { year: st.year };
      newly.push(type);
    }
    var others = st.civs.some(function (c) { return c.id !== civ.id && c.alive; });
    if (!others) achieve('unification');
    if (allOriginalCapitalsOwned(st, civ)) achieve('domination');
    if (atEnd && C.VICTORY_TYPES.highScore.enabled !== false) {
      var ev = evaluate(st);
      if (ev.rows.length && ev.rows[0].civId === civ.id) achieve('highScore');
    }
    Object.keys(extraVictoryChecks).forEach(function (type) {
      if (!C.VICTORY_TYPES[type] || C.VICTORY_TYPES[type].enabled === false || st.victories[type]) return;
      if (extraVictoryChecks[type](st, civ)) achieve(type);
    });
    if (newly.length) {
      // 0.7.3-fix 同一回合达成多个胜利时，按全局优先级把每一个都排队弹窗（原先只 push 一个）
      var ordered = [];
      for (var i = 0; i < C.VICTORY_ORDER.length; i++) {
        if (newly.indexOf(C.VICTORY_ORDER[i]) >= 0) ordered.push(C.VICTORY_ORDER[i]);
      }
      newly.forEach(function (t) { if (ordered.indexOf(t) < 0) ordered.push(t); });
      ordered.forEach(function (t) { st.victoryQueue.push({ type: t, year: st.year }); });
    }
    return newly;
  }
  // 0.6.3-fix 时代改为纯时间制：每个时代 40 年，共 5 个时代（开篇/启蒙/发展/争霸/终章）
  function eraIndexForYear(year) {
    return Math.max(0, Math.min(C.ERA_STAGES.length - 1, Math.floor((year - 1) / (C.ERA_LENGTH || 40))));
  }
  function advanceEra(st) {
    if (!st) return false;
    var idx = eraIndexForYear(st.year);
    var prev = st.eraStage || 0;
    if (idx <= prev) { if (st.eraStage === undefined) st.eraStage = idx; return false; }
    st.eraStage = idx;
    var stage = C.ERA_STAGES[idx];
    st.eraEvents = st.eraEvents || [];
    if (stage && stage.event) st.eraEvents.push({ stage: idx, title: stage.event.title, text: stage.event.text, year: st.year });
    addLog(st, 'system', '【时代】进入「' + stage.name + '」时代。', st.playerCiv);
    return true;
  }
  function eraState(st) {
    var idx = Math.max(0, Math.min(C.ERA_STAGES.length - 1, (st && st.eraStage) || 0));
    var stage = C.ERA_STAGES[idx];
    return { index: idx, name: stage.name, goal: stage.goal };
  }
  // ---------- 0.6.3-fix 时代危机 / 时代评定（君主特质 + 国家精神） ----------
  function ensureEraState(st) {
    if (!st.eraChoices) st.eraChoices = {};
    if (st.pendingEraChoice === undefined) st.pendingEraChoice = null;
    if (!st.crisisDone) st.crisisDone = {};
    st.civs.forEach(function (c) { if (c && !c.spirits) c.spirits = []; });
    return st;
  }
  // 岁末调用：每 20 年一次危机（时代中段 + 时代末）；每 40 年末、即时代结束时生成一次时代评定
  function processEraTurn(st) {
    ensureEraState(st);
    var endedYear = st.year - 1;
    if (endedYear < 1 || endedYear % 20 !== 0) return null;
    if (endedYear > (C.MAX_TURNS || 200)) return null;
    var era = Math.min(C.ERA_STAGES.length - 1, Math.floor((endedYear - 1) / (C.ERA_LENGTH || 40)));
    var phase = Math.floor((endedYear - 1) / 20) % 2; // 0 时代中段，1 时代末
    var tag = ['kp', 'qm', 'fz', 'zb', 'zz'][era] || 'kp';
    var cid = 'crisis_' + tag + '_' + (phase + 1);
    var out = { crisis: null, choice: false };
    if (!st.crisisDone[cid] && C.EVENT_BY_ID[cid]) { st.crisisDone[cid] = true; out.crisis = cid; }
    if (phase === 1 && !st.eraChoices[era] && !st.pendingEraChoice) {
      st.pendingEraChoice = { era: era, options: rollEraChoice(st, era) };
      out.choice = true;
    }
    // 0.7.5 AI 列国也做时代评定（只选正面的特质/精神，补上被动的国家精神与特质加成，保持与玩家同频）
    if (phase === 1) {
      st.civs.forEach(function (c2) {
        if (!c2.alive || c2.id === st.playerCiv || (c2.eraDone && c2.eraDone[era])) return;
        c2.eraDone = c2.eraDone || {}; c2.eraDone[era] = true;
        var aiOpts = rollEraChoice(st, era);
        var posT = aiOpts.traits.filter(function (id) { var tr = C.TRAITS[id]; return tr && !tr.neg; })[0] || aiOpts.traits[0];
        var posS = aiOpts.spirits.filter(function (id) { var sp = C.ERA_SPIRIT_BY_ID[id]; return sp && !sp.neg; })[0] || aiOpts.spirits[0];
        var rl = getRuler(st, c2);
        if (rl && rl.traits && rl.traits.indexOf(posT) < 0) rl.traits.push(posT);
        if (posS) { if (c2.spirits.indexOf(posS) < 0) { if (c2.spirits.length >= 4) c2.spirits.shift(); c2.spirits.push(posS); } }
      });
    }
    return out;
  }
  // 生成三选一：2 个正面 + 1 个负面（君主特质与国家精神各自独立池）
  function rollEraChoice(st, era) {
    function pick3(pool) {
      var free = pool.filter(function (x) { return !x.fixed; });
      var pos = free.filter(function (x) { return !x.neg; }), ng = free.filter(function (x) { return x.neg; });
      var a = R.shuffle(st, pos).slice(0, 2), b = R.shuffle(st, ng).slice(0, 1);
      return a.concat(b).map(function (x) { return x.id; });
    }
    return {
      era: era, eraName: (C.ERA_STAGES[era] || {}).name || '',
      traits: pick3(C.ERA_MONARCH_TRAITS), spirits: pick3(C.ERA_SPIRITS)
    };
  }
  function eraChoiceInfo(st) { return (st && st.pendingEraChoice) ? st.pendingEraChoice : null; }
  // 0.6.3-fix 国策消解 / 反转负面国家精神：完成 counter 指定的国策时，负面精神移除并转为 flip 的正面精神
  function resolveSpiritsByFocus(st, civ, focusId) {
    if (!civ || !civ.spirits || !civ.spirits.length) return;
    var fname = (C.FOCUS_BY_ID[focusId] || {}).name || focusId;
    for (var i = civ.spirits.length - 1; i >= 0; i--) {
      var sp = C.ERA_SPIRIT_BY_ID[civ.spirits[i]];
      if (!sp || !sp.neg || sp.counter !== focusId) continue;
      var oldName = sp.name;
      civ.spirits.splice(i, 1);
      var msg;
      if (sp.flip && C.ERA_SPIRIT_BY_ID[sp.flip]) {
        if (civ.spirits.indexOf(sp.flip) < 0) civ.spirits.push(sp.flip);
        msg = '【国策】「' + fname + '」既成：国家精神「' + oldName + '」消解，转为「' + C.ERA_SPIRIT_BY_ID[sp.flip].name + '」。';
      } else {
        msg = '【国策】「' + fname + '」既成：国家精神「' + oldName + '」消解。';
      }
      addLog(st, 'focus', msg, civ.id);
      notify(st, civ.id, msg);
    }
  }
  function resolveEraChoice(st, traitId, spiritId) {
    ensureEraState(st);
    var pend = st.pendingEraChoice; if (!pend) return { ok: false, msg: '当前没有待定的时代评定' };
    var civ = getCiv(st, st.playerCiv); if (!civ || !civ.alive) return { ok: false, msg: '国已不存' };
    if (pend.options.traits.indexOf(traitId) < 0 || pend.options.spirits.indexOf(spiritId) < 0) return { ok: false, msg: '所选不在本次评定之中' };
    var ruler = getRuler(st, civ), trait = C.TRAITS[traitId], spirit = C.ERA_SPIRIT_BY_ID[spiritId];
    if (!trait || !spirit) return { ok: false, msg: '评定内容有误' };
    if (ruler && ruler.traits.indexOf(traitId) < 0) ruler.traits.push(traitId);
    if (civ.spirits.indexOf(spiritId) < 0) {
      if (civ.spirits.length >= 4) civ.spirits.shift(); // 上限 4：满则替换最旧
      civ.spirits.push(spiritId);
    }
    st.eraChoices[pend.era] = { trait: traitId, spirit: spiritId, year: st.year };
    st.pendingEraChoice = null;
    var msg = '【时代评定】' + (pend.options.eraName || '') + '时代落幕：君主获得特质「' + trait.name + '」，国家获得精神「' + spirit.name + '」。';
    addLog(st, 'system', msg, civ.id);
    notify(st, civ.id, msg);
    return { ok: true, msg: msg, trait: traitId, spirit: spiritId };
  }
  function noteWonderLost(st, civ, wonderId, byCivId, cityId, reason) {
    if (!st || !civ || civ.id !== st.playerCiv) return;
    var w = C.WONDER_BY_ID[wonderId]; if (!w) return;
    st.wonderGoals = st.wonderGoals || [];
    if (st.wonderGoals.some(function (g) { return g.wonderId === wonderId && g.status === 'lost'; })) return;
    st.wonderGoals.push({ wonderId: wonderId, name: w.name, byCivId: byCivId, cityId: cityId, year: st.year, baseline: civ.wonderBuilds || 0, status: 'lost', reason: reason || 'race' });
    civ.culture = Math.max(0, (civ.culture || 0) + 12);
    civ.prestige = Math.max(0, (civ.prestige || 0) + 3);
    var by = getCiv(st, byCivId);
    var msg = '【奇观】「' + w.name + '」被' + (by ? by.name : '他国') + (reason === 'capture' ? '夺走' : '抢先建成') + '。文化替代：文化 +12、威望 +3；目标：夺回该奇观，或在失落后再建成任意一座世界奇观以完成超越。';
    addLog(st, 'diplo', msg, civ.id);
    notify(st, civ.id, msg);
  }
  function checkWonderGoals(st) {
    if (!st || !st.wonderGoals) return;
    var civ = getCiv(st, st.playerCiv);
    if (!civ || !civ.alive) return;
    st.wonderGoals.forEach(function (g) {
      if (g.status !== 'lost') return;
      var owned = false;
      for (var i = 0; i < st.cities.length; i++) {
        if (st.cities[i].owner === civ.id && (st.cities[i].wonders || []).indexOf(g.wonderId) >= 0) { owned = true; break; }
      }
      if (!owned && (civ.wonderBuilds || 0) <= (g.baseline || 0)) return;
      g.status = owned ? 'recovered' : 'surpassed';
      civ.prestige = Math.max(0, (civ.prestige || 0) + 10);
      civ.culture = Math.max(0, (civ.culture || 0) + 10);
      var msg = '【奇观目标】' + (owned ? '夺回' : '超越') + '「' + g.name + '」：威望 +10、文化 +10。';
      addLog(st, 'diplo', msg, civ.id);
      notify(st, civ.id, msg);
    });
  }
  function activeWonderGoals(st) {
    return (st && st.wonderGoals ? st.wonderGoals : []).filter(function (g) { return g.status === 'lost'; });
  }
  registerVictoryCheck('economic', function (st, civ) { return economicHoldReady(st, civ); });
  registerVictoryCheck('culture', function (st, civ) { return cultureHoldReady(st, civ); });

  // ---------- 回合 ----------
  function endTurn(st) {
    if (!st || st.finished) return { ok: false, msg: '推演已结束' };
    if (st.pendingEvent) return { ok: false, msg: '尚有事件待决' };
    var player = getCiv(st, st.playerCiv);
    if (player && !player.alive) return { ok: false, msg: '我国已亡，推演终结' };
    var notices = [];
    st._turnNotices = notices;
    var order = st.civs.slice().sort(function (a, b) { return (a.id === st.playerCiv ? -1 : 0) - (b.id === st.playerCiv ? -1 : 0); });
    for (var i = 0; i < order.length; i++) { var c = order[i]; if (c.alive) processEconomy(st, c); }
    processProvinces(st);
    processProvinceRebellion(st); // 0.9.x 省民怨 → 叛乱（每省每年一次，接在省级年度更新之后）
    processVassalTribute(st); // 1.0 附庸朝贡（每逢岁末，附庸向宗主纳金）
    st.lastNavalBattles = resolveNavalBattles(st); // 1.0 海权 / 水师：岁末海战（相邻或同格的交战国水师各战一场）
    for (i = 0; i < order.length; i++) { c = order[i]; if (c.alive) processArmyWarState(st, c); }
    processWarWeariness(st);
    for (i = 0; i < order.length; i++) { c = order[i]; if (c.alive) processCharacters(st, c, notices); }
    resetAllArmyMP(st);
    processMoveOrders(st);
    if (LC.AI && LC.AI.run) LC.AI.run(st, notices);
    if (LC.AI && LC.AI.bandits) LC.AI.bandits(st, notices);
    checkFlavorUnlocks(st);
    // 事件
    var ev = null;
    var p2 = getCiv(st, st.playerCiv);
    if (p2 && p2.alive) {
      ev = maybeEvent(st);
      if (ev) st.pendingEvent = ev.id;
    }
    st.turn += 1; st.year += 1;
    // 0.6.3-fix 时代系统：每 20 年一次危机（时代中段/时代末），每 40 年末时代结束时生成一次评定（君主特质+国家精神）
    var pcr = getCiv(st, st.playerCiv);
    var eraOut = (pcr && pcr.alive) ? processEraTurn(st) : null;
    if (eraOut && eraOut.crisis) { st.pendingEvent = eraOut.crisis; ev = C.EVENT_BY_ID[eraOut.crisis]; }
    // 0.6.3 区域天气 + 多年气候周期：三个纬度带各自预骰明年天时；st.weather/st.nextWeather 仍是玩家都城所在带的口径
    climateNext(st);
    if (!st.zoneWeather || !st.zoneNextWeather) {
      st.zoneWeather = [st.weather || 'clear', st.weather || 'clear', st.weather || 'clear'];
      st.zoneNextWeather = [st.nextWeather || 'clear', st.nextWeather || 'clear', st.nextWeather || 'clear'];
    }
    st.zoneWeather = st.zoneNextWeather.slice();
    st.zoneNextWeather = [0, 1, 2].map(function (z) { return rollZoneWeather(st, z); });
    var pcz = capitalZoneOf(st, getCiv(st, st.playerCiv) || {});
    st.weather = st.zoneWeather[pcz] || 'clear';
    st.nextWeather = st.zoneNextWeather[pcz] || 'clear';
    resetAllArmyMP(st);
    var finished = false, atEnd = false;
    if (!st.autoEndDone && st.turn > C.MAX_TURNS) {
      st.autoEndDone = true;
      finished = true;
      st.finished = true;
      atEnd = true;
    }
    checkWonderGoals(st);
    updateTradeState(st);
    updateCultureState(st);
    checkGreatPeople(st);
    checkTutorial(st);
    var newVictories = checkVictory(st, atEnd);
    if (!newVictories.length && !st.finished && checkRivalVictory(st)) finished = true;
    advanceEra(st);
    processWorldWar(st);
    checkWorldWar(st);
    updateFog(st);
    delete st._turnNotices;
    return { ok: true, notices: notices, event: ev ? { id: ev.id } : null, turn: st.turn, year: st.year, finished: finished, victories: newVictories };
  }
  // ---------- 0.6.3 浅迷雾：未探明变暗；已探明留地形记忆；敌军只在当前视野内可见（玩家与 AI 同规则） ----------
  function updateFog(st) {
    if (!st || !st.civs) return;
    for (var ci = 0; ci < st.civs.length; ci++) {
      var civ = st.civs[ci]; if (!civ || !civ.alive) continue;
      if (!civ.seen) civ.seen = {};
      civ.visible = {};
      var reveal = function (center, r) {
        var ct = st.tiles[center]; if (!ct) return;
        for (var i = 0; i < st.tiles.length; i++) {
          var tt = st.tiles[i];
          if (M.distQR(ct.q, ct.r, tt.q, tt.r) <= r) { civ.visible[i] = 1; civ.seen[i] = 1; }
        }
      };
      (civ.cities || []).forEach(function (cid) { var c = getCity(st, cid); if (c) reveal(c.tile, c.pop >= 7 ? 5 : 4); });
      (st.armies || []).forEach(function (a) {
        if (a.owner !== civ.id) return;
        reveal(a.tile, a.fleet ? 4 : ((a.settler || a.engineer) ? 2 : 3));
      });
    }
  }
  function canSee(st, civId, tileIdx) {
    var civ = getCiv(st, civId); if (!civ) return true;
    if (!civ.visible) return true; // 旧档无迷雾数据 → 视为全可见
    return !!civ.visible[tileIdx];
  }
  function hasSeen(st, civId, tileIdx) {
    var civ = getCiv(st, civId); if (!civ) return true;
    if (!civ.seen) return true;
    return !!civ.seen[tileIdx];
  }
  function rollWeather(st) {
    var list = C.WEATHERS || []; var total = 0;
    list.forEach(function (w) { total += w.weight || 0; });
    if (!total) return 'clear';
    var r = R.rand(st) * total;
    for (var i = 0; i < list.length; i++) { r -= list[i].weight || 0; if (r <= 0) return list[i].id; }
    return 'clear';
  }
  // ---------- 0.6.3 区域天气（按纬度三带）＋多年气候周期 ----------
  function tileZone(st, tile) { return Math.max(0, Math.min(2, Math.floor((tile ? tile.r : 0) / Math.max(1, st.rows) * 3))); }
  function zoneName(z) { return ['北境（寒带）', '中州（温带）', '南疆（暖带）'][z] || ('区域' + (z + 1)); }
  function weatherAtTile(st, tileIdx) {
    if (st.zoneWeather && st.tiles && st.tiles[tileIdx]) return st.zoneWeather[tileZone(st, st.tiles[tileIdx])] || st.weather || 'clear';
    return st.weather || 'clear';
  }
  function capitalZoneOf(st, civ) {
    if (!civ) return 1;
    var c = getCity(st, civ.capitalCityId) || getCity(st, (civ.cities || [])[0]);
    return c ? tileZone(st, st.tiles[c.tile]) : 1;
  }
  function weatherOfCiv(st, civ) {
    if (!civ) return st.weather || 'clear';
    if (st.zoneWeather) { var z = capitalZoneOf(st, civ); if (st.zoneWeather[z]) return st.zoneWeather[z]; }
    return st.weather || 'clear';
  }
  function climateNext(st) {
    st.climateLeft = (st.climateLeft === undefined ? 5 : st.climateLeft) - 1;
    if (st.climateLeft > 0) return;
    var kinds = [['normal', 46], ['drought', 18], ['wet', 18], ['cold', 18]], total = 0, i, r = R.rand(st) * 100;
    for (i = 0; i < kinds.length; i++) total += kinds[i][1];
    r = R.rand(st) * total;
    var pick = 'normal';
    for (i = 0; i < kinds.length; i++) { r -= kinds[i][1]; if (r <= 0) { pick = kinds[i][0]; break; } }
    st.climateKind = pick;
    st.climateLeft = 3 + Math.floor(R.rand(st) * 7); // 3～9 年
  }
  function rollZoneWeather(st, zone) {
    var list = C.WEATHERS || []; if (!list.length) return 'clear';
    var kind = st.climateKind || 'normal', ws = [], total = 0;
    list.forEach(function (w) {
      var k = w.weight || 1;
      if (zone === 0) { if (w.id === 'snow') k *= 2.0; else if (w.id === 'cold') k *= 1.8; else if (w.id === 'drought') k *= 0.5; else if (w.id === 'rain') k *= 0.8; }
      else if (zone === 2) { if (w.id === 'drought') k *= 1.8; else if (w.id === 'rain') k *= 1.2; else if (w.id === 'snow') k *= 0.3; else if (w.id === 'cold') k *= 0.4; }
      if (kind === 'drought') { if (w.id === 'drought') k *= 2.6; else if (w.id === 'rain') k *= 0.5; }
      else if (kind === 'wet') { if (w.id === 'rain') k *= 2.2; else if (w.id === 'drought') k *= 0.4; }
      else if (kind === 'cold') { if (w.id === 'snow' || w.id === 'cold') k *= 2.2; else if (w.id === 'drought') k *= 0.5; }
      ws.push([w.id, k]); total += k;
    });
    var r = R.rand(st) * total;
    for (var i = 0; i < ws.length; i++) { r -= ws[i][1]; if (r <= 0) return ws[i][0]; }
    return 'clear';
  }

  // ---------- 0.7.25 B13 事件链（2–3 环，前因后果接续；不进入随机事件池） ----------
  var CHAIN_EVENTS = [
    { id: 'chain_drought_2', chain: true, title: '旱后余波', text: '大旱虽过，流民还没有散尽。{courtier}来奏：城外粥棚日日排着长队，府库已见了底；若此时撒手，怕是要生出民变。', choices: [
      { label: '继续开仓赈济', effects: { gold: -20, stability: 5, culture: 2 }, result: '你又开了一批粮仓。饥民扶老携幼，在城门外叩谢君恩；国库却又轻了一截。' },
      { label: '以工代赈，修渠垦荒', effects: { gold: -10, manpower: 6, stability: -1 }, result: '你下令流民按丁编伍，开渠垦荒。人心略有怨言，但新渠两旁很快有了烟火气。' } ] },
    { id: 'chain_drought_3', chain: true, title: '新渠落成', text: '当年大旱的余波，终于化成了田边的两道水渠。乡老说，这是君上一念之仁换来的。', choices: [
      { label: '褒奖督办官吏', effects: { prestige: 5, stability: 2 }, result: '你下诏褒奖督办官吏。新渠两岸的父老，把诏书上的年号刻在了渠首的石碑上。' },
      { label: '免受灾诸县一年赋税', effects: { gold: -15, stability: 4 }, result: '诏令一下，诸县欢声雷动；只是府库的账上，又多了一笔赤字。' } ] },
    { id: 'chain_border_2', chain: true, title: '边将拥兵', text: '上次那位在边关崭露头角的将领，如今已拥兵自重。{courtier}密奏：军中只知将令，不知朝命。', choices: [
      { label: '召还入朝，明升暗夺', effects: { stability: 3, prestige: 2 }, result: '你以“入朝议事”为名召其回京，另派心腹接管边军。边关一时议论纷纷，总算没出乱子。' },
      { label: '加官进爵，先稳住他', effects: { prestige: -3, gold: -10, stability: -1 }, result: '使者带着节钺与赏金去了边关。将领叩谢天恩，可朝中私下都说，天子已怯了。' } ] },
    { id: 'chain_border_3', chain: true, title: '边关捷报', text: '边关传来捷报：那位曾让朝堂猜忌的将领，率旧部击退了来犯之敌，斩获甚众。', choices: [
      { label: '犒赏三军', effects: { gold: -25, prestige: 6 }, result: '你遣使犒军，赏赐丰厚。边军高呼万岁，威望传遍四方。' },
      { label: '调其回朝任要职', effects: { prestige: -2, stability: 3 }, result: '你以“论功行赏”为名调其回朝。新职体面，兵权却交了出去；朝野都看得明白。' } ] },
    { id: 'chain_trade_2', chain: true, title: '商帮坐大', text: '上一纸商路文书之后，几路商帮越做越大。{courtier}奏道：市井间的行会如今可与官府分庭抗礼。', choices: [
      { label: '收归官营，充实府库', effects: { gold: 18, stability: -2 }, result: '你下令把大宗商货收归官营。国库立刻厚了一截，商人们却怨声载道。' },
      { label: '扶植商帮，与民共利', effects: { gold: 8, culture: 2 }, result: '你赐了几块匾额，又许了商帮些便利。街市愈发热闹，行会也记着朝廷的好。' } ] },
    { id: 'chain_trade_3', chain: true, title: '商路新局', text: '数年经营，那条商路已成了列国间最热闹的一条。边市上，异国的商队比往年多了一倍。', choices: [
      { label: '开埠通商，广招客商', effects: { gold: 25, prestige: 2 }, result: '你下令开埠，减了些苛捐。四方的商队闻风而来，市面上的钱声响成一片。' },
      { label: '整肃税关，严查偷漏', effects: { gold: 12, stability: 2 }, result: '税关换了新吏，账目清了，偷漏少了。商旅略有怨言，可府库的进项实打实多了。' } ] }
    ,
    { id: 'crisis_succession', chain: true, title: '储位未定', text: '国君年事已高，东宫之位却仍虚悬。{courtier}私下来问：朝野都在看，储位到底立谁？', choices: [
      { label: '立嫡长子', effects: { stability: 4, prestige: 2 }, result: '你召集群臣，正式册立长子。名分既定，朝野一时安定。' },
      { label: '择贤宗室，不问嫡庶', effects: { stability: 2, sci: 10, courtOpinion: -5 }, result: '你以“立贤不立长”堵住了宗正的口。有人称颂，也有人暗记这笔账。' },
      { label: '暂不立储，再观其变', effects: { stability: -4, prestige: -2 }, result: '你把这件事又拖了下去。退朝时，几位老臣交换了一个眼色。' } ] }
    ,
    { id: 'chain_scholar_2', chain: true, title: '文脉之争', text: '自上次贤士献书之后，朝中学者分为两派：一主尊崇一家、以正人心；一主兼容百家、以广见闻。{courtier}请国君裁断。', choices: [
      { label: '尊崇一家，以正学统', effects: { culture: 15, stability: 2 }, result: '你定下一家之学为宗。士林风向立转，书院里只闻一家诵声。' },
      { label: '兼容百家，设馆讲学', effects: { sci: 15, culture: 5 }, result: '你准各家开馆讲学。辩难之声不绝于耳，新说也多了起来。' } ] },
    { id: 'chain_scholar_3', chain: true, title: '学统既立', text: '数年之后，当年那场文脉之争结出了果子：新注、新历、新器，都自那些辩难中来。', choices: [
      { label: '设官学，颁定教材', effects: { gold: -20, sci: 20, prestige: 3 }, result: '官学在诸城落成，教材颁行天下。只是纸张与笔墨，又花去府库二十金。' },
      { label: '集书成典，颁行四方', effects: { culture: 12, prestige: 5 }, result: '新典编成，颁行四方。列国士人争相传抄，文名远播。' } ] }
  ];
  var CHAIN_STARTS = {
    scholar_book: { next: 'chain_scholar_2', delay: 2 },
    drought: { next: 'chain_drought_2', delay: 2 },
    border_general: { next: 'chain_border_2', delay: 2 },
    foreign_trade: { next: 'chain_trade_2', delay: 2 }
  };
  var CHAIN_STEPS = {
    chain_scholar_2: { next: 'chain_scholar_3', delay: 2 },
    chain_drought_2: { next: 'chain_drought_3', delay: 2 },
    chain_border_2: { next: 'chain_border_3', delay: 2 },
    chain_trade_2: { next: 'chain_trade_3', delay: 2 }
  };
  function ensureChainRegistry() {
    if (!C.EVENTS) return;
    CHAIN_EVENTS.forEach(function (e) { if (!C.EVENT_BY_ID[e.id]) { C.EVENTS.push(e); C.EVENT_BY_ID[e.id] = e; } });
  }
  ensureChainRegistry();
  function scheduleChain(st, eventId) {
    var nx = CHAIN_STARTS[eventId] || CHAIN_STEPS[eventId];
    if (!nx || !C.EVENT_BY_ID[nx.next]) return;
    if (!st.pendingChains) st.pendingChains = [];
    if (st.pendingChains.some(function (x) { return x.id === nx.next; })) return;
    st.pendingChains.push({ id: nx.next, dueTurn: (st.turn || 1) + nx.delay, from: eventId });
  }
  // ---------- 0.7.26 B12② 列国也冲经济/文化胜利：同条件、同保持年数；达标就结束推演，前 1–2 年给预警 ----------
  function rivalWarn(st, c, type, hold, need) {
    st.rivalWarned = st.rivalWarned || {};
    var key = c.id + ':' + type;
    if (st.rivalWarned[key]) return;
    st.rivalWarned[key] = st.year;
    var msg = '【警告】' + c.name + ' 的' + (type === 'economic' ? '经济' : '文化') + '胜利在望：已满足条件并保持 ' + hold + '/' + need + ' 年，若放任将在一两年内取胜——可断其商路/禁运/倾销、压其文化，或直接宣战。';
    notify(st, st.playerCiv, msg); addLog(st, 'diplo', msg, st.playerCiv);
  }
  function checkRivalVictory(st) {
    if (!st || st.finished) return null;
    if (st.rivalVictory) return st.rivalVictory;
    if ((st.year || 0) < AI_VICTORY_MIN_YEAR) return null;
    for (var i = 0; i < st.civs.length; i++) {
      var c = st.civs[i]; if (!c || !c.alive || c.id === st.playerCiv) continue;
      var needE = economicRule(st).holdYears || 5;
      if (economicConditionsMet(st, c)) {
        var holdE = c.tradeVictoryHold || 0;
        if (holdE >= needE) {
          st.rivalVictory = { civId: c.id, civName: c.name, type: 'economic', year: st.year, hold: holdE, need: needE, acked: false };
          st.finished = true;
          addLog(st, 'diplo', '【胜负已分】' + c.name + '以商路称霸列国，达成经济胜利。', c.id);
          notify(st, st.playerCiv, c.name + ' 达成经济胜利（商路帝国）——列国胜负已分。');
          return st.rivalVictory;
        }
        if (holdE >= Math.max(1, needE - 2)) rivalWarn(st, c, 'economic', holdE, needE);
      }
      var cc = C.CULTURE_VICTORY || {}, needC = cc.holdYears || 5;
      if (cultureConditionsMet(st, c)) {
        var holdC = c.cultureVictoryHold || 0;
        if (holdC >= needC) {
          st.rivalVictory = { civId: c.id, civName: c.name, type: 'culture', year: st.year, hold: holdC, need: needC, acked: false };
          st.finished = true;
          addLog(st, 'diplo', '【胜负已分】' + c.name + '文教远播，列国归心，达成文化胜利。', c.id);
          notify(st, st.playerCiv, c.name + ' 达成文化胜利（文明灯塔）——列国胜负已分。');
          return st.rivalVictory;
        }
        if (holdC >= Math.max(1, needC - 2)) rivalWarn(st, c, 'culture', holdC, needC);
      }
    }
    return null;
  }
  // ---------- 0.7.25 A1 胜利进度：五条胜利各自还差什么（只读，阈值与 checkVictory 同源） ----------
  function victoryProgress(st) {
    var out = [];
    var civ = getCiv(st, st.playerCiv);
    if (!civ || !civ.alive) return out;
    var byId = {};
    C.VICTORY_ORDER.forEach(function (id) {
      var t = C.VICTORY_TYPES[id] || {};
      byId[id] = { id: id, name: t.name || id, desc: t.desc || '', done: !!(st.victories && st.victories[id]), year: (st.victories && st.victories[id]) ? st.victories[id].year : null, items: [], ready: false, hint: '' };
    });
    var others = st.civs.filter(function (c) { return c.alive && c.id !== civ.id; });
    var un = byId.unification;
    un.items.push({ label: '尚存列国', cur: others.length, need: 0, ok: others.length === 0 });
    if (others.length) un.hint = '还剩 ' + others.map(function (c) { return c.name; }).join('、') + ' 未灭。';
    un.ready = others.length === 0;
    var caps = ensureOriginalCapitals(st);
    var ownedCaps = caps.filter(function (o) { var c = getCity(st, o.cityId); return c && c.owner === civ.id; });
    var missing = caps.filter(function (o) { var c = getCity(st, o.cityId); return !(c && c.owner === civ.id); });
    var dom = byId.domination;
    dom.items.push({ label: '已控原始首都', cur: ownedCaps.length, need: caps.length, ok: caps.length > 0 && ownedCaps.length >= caps.length });
    if (missing.length) dom.hint = '尚缺：' + missing.map(function (o) { var c = getCity(st, o.cityId); return (c ? c.name : o.name) + '（' + (c ? civName(st, c.owner) : '无主') + '）'; }).join('、') + '。';
    dom.ready = caps.length > 0 && ownedCaps.length >= caps.length;
    var ev = evaluate(st), rank = 0, myScore = 0;
    ev.rows.forEach(function (r, i) { if (r.civId === civ.id) { rank = i + 1; myScore = r.score; } });
    var topScore = ev.rows.length ? ev.rows[0].score : 0;
    var hs = byId.highScore;
    hs.items.push({ label: '当前名次', cur: rank, need: 1, ok: rank === 1 });
    hs.items.push({ label: '距第一名分差', cur: Math.max(0, topScore - myScore), need: 0, ok: rank === 1 });
    hs.hint = rank === 1 ? '当前列国第一；第 ' + (C.MAX_TURNS || 200) + ' 年结算时保持第一即达成。' : '当前第 ' + rank + ' 名，距第一还差 ' + Math.max(0, topScore - myScore) + ' 分（' + (C.MAX_TURNS || 200) + ' 年结算时看）。';
    hs.ready = rank === 1 && st.year >= (C.MAX_TURNS || 200);
    var er = economicRule(st), ts = tradeSummary(st, civ);
    var eMinRoutes = (C.ECONOMIC_VICTORY && C.ECONOMIC_VICTORY.minRoutes) || 0, eMinYear = (C.ECONOMIC_VICTORY && C.ECONOMIC_VICTORY.minYear) || 0;
    var ec = byId.economic;
    ec.items.push({ label: '世界贸易份额', cur: Math.round((ts.share || 0) * 10) / 10, need: er.sharePct, unit: '%', ok: ts.share >= er.sharePct });
    ec.items.push({ label: '贸易顺差', cur: Math.round((ts.balance || 0) * 10) / 10, need: (er.minSurplus || 0) + 0.01, ok: ts.balance > (er.minSurplus || 0) });
    ec.items.push({ label: '活跃商路', cur: ts.activeRoutes || 0, need: eMinRoutes, ok: (ts.activeRoutes || 0) >= eMinRoutes });
    ec.items.push({ label: '保持年数', cur: civ.tradeVictoryHold || 0, need: er.holdYears, ok: (civ.tradeVictoryHold || 0) >= er.holdYears });
    ec.items.push({ label: '门槛年份', cur: st.year, need: eMinYear, ok: st.year >= eMinYear });
    ec.ready = economicConditionsMet(st, civ) && (civ.tradeVictoryHold || 0) >= er.holdYears;
    if (st.year < eMinYear) ec.hint = '第 ' + eMinYear + ' 年起才结算，还差 ' + (eMinYear - st.year) + ' 年。';
    var cc = C.CULTURE_VICTORY || {}, cs = cultureSummary(st, civ);
    var cu = byId.culture;
    cu.items.push({ label: '认可我国文化的城市', cur: Math.round((cs.acceptPct || 0) * 10) / 10, need: cc.cityPct || 60, unit: '%', ok: (cs.acceptPct || 0) >= (cc.cityPct || 60) });
    cu.items.push({ label: '文化影响力份额', cur: Math.round((cs.share || 0) * 10) / 10, need: cc.sharePct || 0, unit: '%', ok: (cs.share || 0) >= (cc.sharePct || 0) });
    cu.items.push({ label: '世界奇观', cur: cs.wonders || 0, need: cc.minWonders || 0, ok: (cs.wonders || 0) >= (cc.minWonders || 0) });
    cu.items.push({ label: '保持年数', cur: civ.cultureVictoryHold || 0, need: cc.holdYears || 0, ok: (civ.cultureVictoryHold || 0) >= (cc.holdYears || 0) });
    cu.items.push({ label: '门槛年份', cur: st.year, need: cc.minYear || 0, ok: st.year >= (cc.minYear || 0) });
    cu.ready = cultureConditionsMet(st, civ) && (civ.cultureVictoryHold || 0) >= (cc.holdYears || 0);
    if (st.year < (cc.minYear || 0)) cu.hint = '第 ' + (cc.minYear || 0) + ' 年起才结算，还差 ' + ((cc.minYear || 0) - st.year) + ' 年。';
    C.VICTORY_ORDER.forEach(function (id) { out.push(byId[id]); });
    return out;
  }
  // ---------- 评分 ----------
  function score(st, civ) {
    if (!civ) return 0;
    var pop = 0, cities = 0, wonders = 0, walls = 0;
    civ.cities.forEach(function (cid) { var c = getCity(st, cid); if (c) { pop += c.pop; cities++; wonders += (c.wonders || []).length; if (c.buildings && c.buildings.indexOf('walls') >= 0) walls++; } });
    var tiles = 0;
    for (var i = 0; i < st.tiles.length; i++) if (st.tiles[i].owner === civ.id) tiles++;
    // 0.4.3 计分调整：城市边际递减（前 3 城 8 分/城，之后 4 分/城）；科技、国策、奇观、威望加权；
    // 文化存量改为开方计分（仍有分量，但不再让后期文化存量独大、盖过疆域/奇观/武功）。
    var cityScore = cities <= 3 ? cities * 8 : 24 + (cities - 3) * 4;
    // 0.6.3-fix：防守/内政路线不再只靠城数与奇观计分——安定度与城防（城墙）也计入
    var s = cityScore + tiles * 0.3 + pop * 2.0 + civ.techs.length * 6 + civ.focusDone.length * 5 + wonders * 30 + civ.prestige * 0.9 + civ.gold * 0.005 + Math.sqrt(Math.max(0, civ.culture || 0)) * 4 + (civ.stability || 0) * 0.5 + walls * 10;
    return Math.round(s);
  }
  function evaluate(st) {
    var rows = st.civs.map(function (c) {
      var pop = 0, cities = 0;
      c.cities.forEach(function (cid) { var city = getCity(st, cid); if (city) { pop += city.pop; cities++; } });
      return { civId: c.id, name: c.name, alive: c.alive, score: c.alive ? score(st, c) : 0, cities: cities, pop: pop, techs: c.techs.length, focuses: c.focusDone.length, prestige: Math.round(c.prestige), ruler: getRuler(st, c) ? getRuler(st, c).name : '—', color: c.color };
    });
    rows.sort(function (a, b) { return b.score - a.score; });
    return { rows: rows, winner: rows.length && rows[0].alive ? rows[0] : null };
  }

  // ---------- 随机种子与开局 ----------
  function siteScore(st, tileIdx) {
    // 0.7.8：只统计六角距离 ≤2 的格子（中心+6+12 共 19 格），避免大地图下逐候选全图扫描 O(n²) 卡死；
    // 按格号升序累加，与旧版逐格扫描的求和顺序一致。
    var c = st.tiles[tileIdx], idxs = {};
    idxs[tileIdx] = 1;
    var n1 = M.neighbors(st, c.q, c.r);
    for (var a = 0; a < n1.length; a++) {
      idxs[n1[a]] = 1;
      var t1 = st.tiles[n1[a]]; if (!t1) continue;
      var n2 = M.neighbors(st, t1.q, t1.r);
      for (var b = 0; b < n2.length; b++) idxs[n2[b]] = 1;
    }
    var list = Object.keys(idxs).map(Number).sort(function (x, y) { return x - y; });
    var s = 0;
    for (var k = 0; k < list.length; k++) {
      var t = st.tiles[list[k]]; if (!t) continue;
      var y = C.TERRAIN[t.terrain].yields;
      s += y.food * 1.1 + y.prod * 1.0 + y.gold * 0.7 + (C.TERRAIN[t.terrain].pass ? 0.1 : 0);
    }
    return s;
  }
  function pickSites(st, count) {
    var cands = st.mainTiles.slice().filter(function (i) { var ter = C.TERRAIN[st.tiles[i].terrain]; return ter.settle && ter.pass; });
    if (cands.length < count) {
      // 退路：取全图可耕格
      cands = [];
      for (var j = 0; j < st.tiles.length; j++) { var ter2 = C.TERRAIN[st.tiles[j].terrain]; if (ter2.settle && ter2.pass) cands.push(j); }
    }
    var scored = cands.map(function (i) { return { i: i, s: siteScore(st, i) + R.rand(st) * 4 }; });
    scored.sort(function (a, b) { return b.s - a.s; });
    var sites = [];
    var minD = 5;
    while (minD >= 3 && sites.length < count) {
      for (var k = 0; k < scored.length && sites.length < count; k++) {
        var ok = true;
        for (var m = 0; m < sites.length; m++) if (M.tileDist(st, scored[k].i, sites[m]) < minD) { ok = false; break; }
        if (ok) sites.push(scored[k].i);
      }
      if (sites.length < count && minD > 3) minD--;
      else if (minD === 3) break;
    }
    return sites;
  }

  function spawnCiv(st, id, siteIdx, siteName, surname) {
    var civ = {
      id: id, name: siteName, dynasty: surname, color: C.CIV_COLORS[id % C.CIV_COLORS.length],
      rulerId: null, spouseId: null, capitalCityId: null, cities: [], allies: [],
      gold: 80, manpower: 25, sciPool: 0, culture: 0, prestige: 5, stability: 55, alive: true, navy: 0, wonderBuilds: 0,
      techs: [], techProgress: {}, research: null, focusProgress: {}, focus: null, focusDone: [],
      templates: [], rel: {}, wars: [], warSince: {}, prisoners: [], marriageTies: {},
      tradeAgreements: {}, tradeTariffs: {}, tradeEmbargo: {}, tradeDump: {}, tradeMonopoly: {}, tradeVictoryHold: 0,
      spirits: [],
      seen: {}, visible: {},
      policyOwned: [], policies: [], openingTraits: [], openingTraitRoll: [], cultureEarned: 0, cultureVictoryHold: 0,
      greatPeople: [], greatMilestones: {}, battleWins: 0, religion: null, faith: 0, favorUntil: 0,
      rulerHistory: [],
      strategic: JSON.parse(JSON.stringify(C.RESOURCE_INIT || { iron: 12, horse: 8, salt: 8, grain: 60 })),
      grainRatio: C.GRAIN_RATIO_DEFAULT, stockShort: { iron: false, horse: false, salt: false, grain: false }, outputSales: {},
      ai: { aggression: 0.3 + R.rand(st) * 0.5, expansion: 0.35 + R.rand(st) * 0.5 },
      warExhaustion: 0, warGoals: {}
    };
    st.civs.push(civ);
    // 君主
    var ruler = makeChar(st, { civId: id, age: 28 + R.randInt(st, 15), surname: surname, gender: R.chance(st, 0.5) ? 'm' : 'f', ruler: true, bias: R.pick(st, C.STAT_KEYS), quality: 2, traits: 2, lifespan: 56 + R.randInt(st, 24), opinion: 100 });
    civ.rulerId = ruler.id;
    ruler.crownedYear = 1;
    civ.rulerHistory = [{ charId: ruler.id, name: ruler.name, startYear: 1, endYear: null, eulogy: null }];
    // 配偶
    var spouse = makeChar(st, { civId: id, age: Math.max(16, ruler.age - 4 + R.randInt(st, 8)), gender: ruler.gender === 'm' ? 'f' : 'm', positive: true, bias: R.pick(st, ['charisma', 'stewardship', 'intrigue']), quality: 1, traits: 1, opinion: 0, lifespan: 58 + R.randInt(st, 24) });
    spouse.consort = true; civ.spouseId = spouse.id;
    // 子女
    var kids = 1 + R.randInt(st, 3);
    for (var k = 0; k < kids; k++) {
      makeChar(st, { civId: id, age: 1 + R.randInt(st, 14), gender: R.chance(st, 0.5) ? 'm' : 'f', surname: surname, parentId: ruler.id, child: true, lifespan: 62 + R.randInt(st, 20), opinion: 60 });
    }
    // 朝臣
    for (k = 0; k < 5; k++) {
      makeChar(st, { civId: id, age: 24 + R.randInt(st, 30), bias: k === 0 ? 'martial' : undefined, positive: R.chance(st, 0.5), quality: 1 + R.randInt(st, 2), traits: 2, opinion: 5 + R.randInt(st, 26) });
    }
    // 编制
    START_TEMPLATES.forEach(function (t) {
      var tid = makeTemplate(st, id, t.name, JSON.parse(JSON.stringify(t.comp)));
      civ.templates.push(tid);
    });
    // 水师舰种编制（不出现在陆军编制列表里）
    civ.navalTpl = { war: makeTemplate(st, id, '战船队', { warship: 1 }), transport: makeTemplate(st, id, '运输船队', { transport: 1 }) };
    // 都城
    var city = createCity(st, civ, siteIdx, 3, { capital: true });
    city.name = siteName;
    st.usedCityNames[siteName] = 1;
    // 初始驻军
    var mixId = null;
    civ.templates.forEach(function (tid) { if (st.templates[tid].name === '步弓队') mixId = tid; });
    var army = newArmy(st, id, siteIdx);
    army.divisions.push({ tpl: mixId, strength: 100 });
    army.mp = maxArmyMP(st, army);
  }

  function newGame(seedStr, opts) {
    seedStr = String(seedStr || 'crown-1').slice(0, 40);
    var map = M.generate(seedStr, opts);
    var st = {
      version: C.VERSION, seed: seedStr, rng: R.hashStr('game:' + seedStr) >>> 0, idSeq: 1,
      cols: map.cols, rows: map.rows, tiles: map.tiles, turn: 1, year: 1,
      riverEdges: map.riverEdges || {}, bridgeEdges: {}, strategic: map.strategic || [],
      civs: [], chars: {}, cities: [], armies: [], templates: {},
      playerCiv: 0, log: [], usedNames: {}, usedCityNames: {},
      seen: {}, eventHistory: [], turnsSinceEvent: 0, pendingEvent: null, finished: false, weather: 'clear',
      zoneWeather: ['clear', 'clear', 'clear'], zoneNextWeather: ['clear', 'clear', 'clear'], climateKind: 'normal', climateLeft: 5,
      epitaphs: [], ceremony: null,
      originalCapitals: [], victories: {}, victoryQueue: [], eraStage: 0, eraEvents: [], autoEndDone: false, wonderGoals: [],
      economicRule: (function () { var e = C.ECONOMIC_VICTORY || {}; return { sharePct: e.sharePct !== undefined ? e.sharePct : 55, holdYears: e.holdYears !== undefined ? e.holdYears : 5, minSurplus: e.minSurplus !== undefined ? e.minSurplus : 0 }; })(),
      tutorialReward: false, rivalVictory: null, rivalWarned: {},
      onboard: { step: 0, done: false, skipped: false },
      eraChoices: {}, pendingEraChoice: null, crisisDone: {},
      provinces: [], provinceSeq: 0,
      mainTiles: map.mainTiles.slice()
    };
    // 命名池洗牌
    var stateNames = R.shuffle(st, C.NAMES.stateNames.slice());
    var surnames = R.shuffle(st, C.NAMES.surnames.slice());
    var sites = pickSites(st, CIV_COUNT);
    for (var i = 0; i < sites.length; i++) {
      spawnCiv(st, i, sites[i], stateNames[i % stateNames.length], surnames[i % surnames.length]);
    }
    st.originalCapitals = st.civs.map(function (c) {
      var cap = getCity(st, c.capitalCityId);
      return { cityId: c.capitalCityId, civId: c.id, name: cap ? cap.name : '' };
    });
    st.civs.forEach(function (c) { rollOpeningTraits(st, c); });
    st.zoneNextWeather = [rollZoneWeather(st, 0), rollZoneWeather(st, 1), rollZoneWeather(st, 2)];
    st.nextWeather = st.zoneNextWeather[capitalZoneOf(st, st.civs[st.playerCiv])] || 'clear';
    updateFog(st);
    // 关系初始化
    for (i = 0; i < st.civs.length; i++) {
      for (var j = 0; j < st.civs.length; j++) if (i !== j) st.civs[i].rel[j] = R.randInt(st, 31) - 15;
    }
    // 初始国策/研究提示（不自动选，留给玩家；AI 在首回合末选择）
    addLog(st, 'system', '山河初定：列国并立，纪年肇始。', null);
    return st;
  }

  function beginGame(st, civIdx) {
    st = st || LC.Game.newGame('crown-1');
    if (civIdx !== undefined && st.civs[civIdx]) st.playerCiv = civIdx;
    var civ = getCiv(st, st.playerCiv);
    if (civ) addLog(st, 'system', '君上' + getRuler(st, civ).name + '执掌' + civ.name + '，史称' + civ.dynasty + '氏。', civ.id);
    if (civ && civ.openingTraits && civ.openingTraits.length) {
      var labels = civ.openingTraits.map(function (id) {
        var t = C.OPENING_BY_ID[id];
        return t ? t.name + '（' + (C.QUALITY_NAMES[t.quality] || t.quality) + '）' : id;
      });
      addLog(st, 'system', '本局天命词条：' + labels.join('、') + '。', civ.id);
    }
    return st;
  }

  // ---------- 存档迁移（读档统一入口）----------
  // 旧档缺字段时在这里一次性补齐；今后新增系统字段优先加到这里，业务函数里的 ensureXxx 只作兜底。
  function migrateState(st) {
    if (!st || !Array.isArray(st.tiles) || !Array.isArray(st.civs)) return st;
    function def(k, v) { if (st[k] === undefined || st[k] === null) st[k] = v; }
    ['cities', 'armies', 'log', 'eventHistory', 'epitaphs', 'victoryQueue', 'eraEvents', 'wonderGoals', 'provinces', 'originalCapitals', 'mainTiles', 'strategic'].forEach(function (k) { def(k, []); });
    ['chars', 'templates', 'usedNames', 'usedCityNames', 'victories', 'bridgeEdges', 'riverEdges'].forEach(function (k) { def(k, {}); });
    def('turnsSinceEvent', 0); def('pendingEvent', null); def('weather', 'clear');
    def('finished', false); def('ceremony', null); def('eraStage', 0); def('autoEndDone', false);
    def('tutorialReward', false); def('provinceSeq', 0); def('climateKind', 'normal'); def('climateLeft', 5);
    // 0.6.3 之前存档没有开局引导：旧档不弹出步进引导（可随时用「重看开局引导」重开）
    if (!st.onboard) st.onboard = { step: 0, done: true, skipped: true };
    def('eraChoices', {}); def('crisisDone', {}); if (st.pendingEraChoice === undefined) st.pendingEraChoice = null;
    def('rivalVictory', null); def('rivalWarned', {});
    if (!Array.isArray(st.zoneWeather) || st.zoneWeather.length < 3) st.zoneWeather = [st.weather || 'clear', st.weather || 'clear', st.weather || 'clear'];
    if (!Array.isArray(st.zoneNextWeather) || st.zoneNextWeather.length < 3) st.zoneNextWeather = st.zoneWeather.slice();
    if (!st.nextWeather) st.nextWeather = st.zoneNextWeather[0] || 'clear';
    if (!st.economicRule) {
      var e = C.ECONOMIC_VICTORY || {};
      st.economicRule = { sharePct: e.sharePct !== undefined ? e.sharePct : 55, holdYears: e.holdYears !== undefined ? e.holdYears : 5, minSurplus: e.minSurplus !== undefined ? e.minSurplus : 0 };
    }
    // 0.6.0 之前没有战略点清单：从现有资源点地貌反推
    if (!st.strategic.length) st.tiles.forEach(function (t, i) { if (t && t.feature) st.strategic.push(i); });
    // 0.6.3 之前没有 mainTiles：退化为全部可通行陆地格（仅旧档建城选点兜底用）
    if (!st.mainTiles.length) st.tiles.forEach(function (t, i) { if (t && C.TERRAIN[t.terrain] && C.TERRAIN[t.terrain].pass) st.mainTiles.push(i); });

    st.civs.forEach(function (civ) {
      if (!civ) return;
      ensureCultureState(civ); ensureGreatState(civ); ensureReligion(civ); ensureStrategic(civ); ensureTrade(civ);
      civ.seen = civ.seen || {}; civ.visible = civ.visible || {};
      civ.techs = civ.techs || []; civ.focusDone = civ.focusDone || []; civ.cities = civ.cities || [];
      civ.wars = civ.wars || []; civ.warSince = civ.warSince || {}; civ.rel = civ.rel || {};
      civ.prisoners = civ.prisoners || []; civ.marriageTies = civ.marriageTies || {};
      civ.templates = civ.templates || []; civ.rulerHistory = civ.rulerHistory || [];
      civ.spirits = civ.spirits || [];
      civ.allies = civ.allies || [];
      if (typeof civ.warExhaustion !== 'number' || !isFinite(civ.warExhaustion)) civ.warExhaustion = 0;
      civ.warGoals = civ.warGoals || {};
    });
    (st.armies || []).forEach(function (a) { ensureWarState(a); if (!Array.isArray(a.divisions)) a.divisions = []; });
    (st.cities || []).forEach(function (c) {
      if (!Array.isArray(c.queue)) c.queue = [];
      if (!Array.isArray(c.buildings)) c.buildings = [];
      // 0.7.20 生产队列分配：旧档队列项补默认权重 1（均分）与已投入进度 0
      c.queue.forEach(function (q) {
        if (typeof q.weight !== 'number' || !isFinite(q.weight)) q.weight = 1;
        if (typeof q.progress !== 'number' || !isFinite(q.progress)) q.progress = 0;
      });
    });
    // 0.7.16 奇观占格：旧档奇观只有 city.wonders、没有格子 → 迁到一个合法空位；没有就找任意空领地格，最后退回城中心
    st.cities.forEach(function (c) {
      if (!c || !Array.isArray(c.wonders)) return;
      c.wonders.forEach(function (wid) {
        var w = C.WONDER_BY_ID[wid]; if (!w) return;
        for (var ti = 0; ti < st.tiles.length; ti++) if (st.tiles[ti] && st.tiles[ti].wonder === wid) return;
        var civ = getCiv(st, c.owner), pickTi = -1;
        if (civ && Array.isArray(c.tiles)) {
          pickTi = pickWonderSite(st, civ, c, w);
          if (pickTi < 0) for (var k = 0; k < c.tiles.length; k++) {
            var tt = st.tiles[c.tiles[k]];
            if (tt && !tt.wonder && (tt.owner === undefined || tt.owner === c.owner)) { pickTi = c.tiles[k]; break; }
          }
        }
        if (pickTi < 0) pickTi = c.tile;
        if (st.tiles[pickTi] && !st.tiles[pickTi].wonder) st.tiles[pickTi].wonder = wid;
      });
    });
    // 0.6.3 之前没有省数据：按现有城/镇重建省（城为省城，镇并入最近省）
    st.provinceSeq = st.provinceSeq || 0;
    if (!st.provinces.length) {
      rebuildProvinces(st);
    }
    ensureProvinceState(st);
    ensureOriginalCapitals(st);
    updateFog(st);
    return st;
  }

  function finishNow(st) { st.finished = true; return evaluate(st); }
  function continueSandbox(st) {
    st.finished = false;
    if (st.turn > C.MAX_TURNS) st.autoEndDone = true;
    return st;
  }
  function addNotice(st, civId, text) { addLog(st, 'info', text, civId); notify(st, civId, text); }

  LC.Game = {
    MOD_KEYS: MOD_KEYS, CIV_COUNT: CIV_COUNT,
    newGame: newGame, beginGame: beginGame, endTurn: endTurn,
    getCiv: getCiv, getCity: getCity, cityCenterAt: cityCenterAt, getArmy: getArmy, getTemplate: getTemplate, getChar: getChar,
    civName: civName, getRuler: getRuler, getHeir: getHeir, getChildren: getChildren, getCourtiers: getCourtiers,
    charStats: charStats, getMods: getMods, templateAvailable: templateAvailable, deriveTemplate: LC.deriveTemplate,
    cityYields: cityYields, civIncome: civIncome, cityDefense: cityDefense, armyPower: armyPower, powerDetail: powerDetail,
    terrainFitInfo: terrainFitInfo, terrainFitTemplate: terrainFitTemplate, terrainFitShareOfComp: terrainFitShareOfComp, TERRAIN_FIT_STATS: TERRAIN_FIT_STATS, TERRAIN_FIT_UNITS: TERRAIN_FIT_UNITS,
    maxArmyMP: maxArmyMP, cavShareOf: cavShareOf, compOf: compOf, armyName: armyName, armiesAt: armiesAt, civMilitaryPower: civMilitaryPower,
    startFocus: startFocus, focusState: focusState, blockedByExcl: blockedByExcl, reqMet: reqMet,
    startResearch: startResearch, techAvailable: techAvailable, allocateResearch: allocateResearch,
    addTemplate: addTemplate, updateTemplate: updateTemplate, deleteTemplate: deleteTemplate,
    queueBuilding: queueBuilding, queueDivision: queueDivision, queueSettler: queueSettler, queueEngineer: queueEngineer, queueShip: queueShip, queueTransport: queueTransport, queueWonder: queueWonder, wonderBuildable: wonderBuildable, wonderSiteOk: wonderSiteOk, wonderSites: wonderSites, pickWonderSite: pickWonderSite, cancelQueue: cancelQueue, setQueueWeight: setQueueWeight, equalizeQueueWeights: equalizeQueueWeights,
    fleetCapacity: fleetCapacity, embarkArmy: embarkArmy, disembarkFleet: disembarkFleet, spawnFleetShip: spawnFleetShip,
    assignChar: assignChar, declareWar: declareWar, sendGift: sendGift, marriageTie: marriageTie, tryPeace: tryPeace, setPeace: setPeace, isWar: isWar,
    answerPeaceOffer: answerPeaceOffer, answerTribute: answerTribute, demandTribute: demandTribute, warThreats: warThreats, emergencyLevy: emergencyLevy,
    customRulerInfo: customRulerInfo, applyCustomRuler: applyCustomRuler, rollCustomRulerTraits: rollCustomRulerTraits, rerollCustomRulerTraits: rerollCustomRulerTraits, CUSTOM_TRAIT_RARITY: CUSTOM_TRAIT_RARITY, trainChar: trainChar, gainCharXp: gainCharXp, talentChance: talentChance, seekTalent: seekTalent, gainArmyXp: gainArmyXp,
    flavorUnlocked: flavorUnlocked, activeFlavorBranch: activeFlavorBranch, flavorBranchesFor: flavorBranchesFor,
    processMoveOrders: processMoveOrders,
    moveArmy: moveArmy, mergeArmies: mergeArmies, mergeIntoHost: mergeIntoHost, previewAttack: previewAttack, findPath: findPath, reachableTiles: reachableTiles,
    beginPlayerFieldBattle: beginPlayerFieldBattle, playerFieldBattleNext: playerFieldBattleNext, fieldBattleRetreat: fieldBattleRetreat, fieldBattleConclude: fieldBattleConclude,
    fieldBattleInit: fieldBattleInit, fieldBattleDoStage: fieldBattleDoStage,
    stepMoveCost: stepMoveCost, riverBetween: riverBetween, isFord: isFord, hasBridge: hasBridge, canFoundCity: canFoundCity, foundCity: foundCity,
    buildRoad: buildRoad, buildBridge: buildBridge, buildImprovement: buildImprovement, improvementAllowed: improvementAllowed,
    specializeTown: specializeTown, upgradeTown: upgradeTown, upgradeTownSpec: upgradeTownSpec, townSpecEffect: townSpecEffect, townSpecLevel: townSpecLevel, townSpecDesc: townSpecDesc, cityRetainedSpecEffect: cityRetainedSpecEffect, taskYield: taskYield, townConv: townConv, cityHasCoast: cityHasCoast,
    resolveEventChoice: resolveEventChoice, choiceChance: choiceChance, eventText: eventText,
    ransomValue: ransomValue, releasePrisoner: releasePrisoner,
    score: score, evaluate: evaluate, finishNow: finishNow, continueSandbox: continueSandbox,
    checkVictory: checkVictory, advanceEra: advanceEra, eraState: eraState, registerVictoryCheck: registerVictoryCheck,
    captureCity: captureCity,
    checkWonderGoals: checkWonderGoals, activeWonderGoals: activeWonderGoals, noteWonderLost: noteWonderLost,
    tradeInfo: tradeInfo, worldTrade: worldTrade, tradeSummary: tradeSummary, tradeWillingness: tradeWillingness,
    proposeTrade: proposeTrade, cancelTrade: cancelTrade, setTariff: setTariff, setEmbargo: setEmbargo,
    tradeDump: tradeDump, tradeMonopoly: tradeMonopoly, economicRule: economicRule, setEconomicRule: setEconomicRule,
    updateTradeState: updateTradeState, aiTrade: aiTrade,
    rushFocus: rushFocus, policySlots: policySlots, buyPolicy: buyPolicy, togglePolicy: togglePolicy,
    cultureInfluence: cultureInfluence, worldCulture: worldCulture, cultureSummary: cultureSummary,
    cultureSpreadTable: cultureSpreadTable, cultureConditionsMet: cultureConditionsMet, cultureHoldReady: cultureHoldReady,
    updateCultureState: updateCultureState, rollOpeningTraits: rollOpeningTraits,
    awardGreatPerson: awardGreatPerson, checkGreatPeople: checkGreatPeople, useGreatAbility: useGreatAbility,
    chooseReligion: chooseReligion, buyFavor: buyFavor, sendMission: sendMission, aiReligion: aiReligion, RELIGION_RITES: RELIGION_RITES, religionRite: religionRite,
    tutorialTasks: tutorialTasks, checkTutorial: checkTutorial,
    strategicProduction: strategicProduction, strategicUpkeep: strategicUpkeep, strategicSummary: strategicSummary,
    sellStrategic: sellStrategic, sellStrategicOutput: sellStrategicOutput, setGrainRatio: setGrainRatio, resourcePrice: resourcePrice,
    recruitResourceNeed: recruitResourceNeed, resourcePointGrade: resourcePointGrade, featureRevealed: featureRevealed, resourceRevealed: resourceRevealed, featureResource: featureResource,
    armySupplyInfo: armySupplyInfo, frontTiles: frontTiles, tileOnFrontline: tileOnFrontline, processArmyWarState: processArmyWarState,
    // 0.7.24 防守方略 / 补给线路 / 水师封锁
    DEF_STANCES: DEF_STANCES, DEF_STANCE_ORDER: DEF_STANCE_ORDER, defStanceOf: defStanceOf, defFormationOf: defFormationOf, setDefenseOrders: setDefenseOrders,
    tacticUnlocked: tacticUnlocked, DOCTRINES: DOCTRINES, DOCTRINE_ORDER: DOCTRINE_ORDER, docOf: docOf, setDoctrine: setDoctrine,
    fleetWarshipCount: fleetWarshipCount, cityBlockadedBy: cityBlockadedBy, blockadedPorts: blockadedPorts, blockadeShare: blockadeShare, fleetBlockadeInfo: fleetBlockadeInfo,
    // 1.0 海权 / 水师：岁末海战
    resolveNavalBattles: resolveNavalBattles, navalPower: navalPower, fleetNavalPower: fleetNavalPower, isNavalFleet: isNavalFleet,
    // 0.7.24 地方兵源与粮秣 / 地图相关
    provinceMilitaryInfo: provinceMilitaryInfo, recruitCostInfo: recruitCostInfo, armyLocalGrainRate: armyLocalGrainRate,
    // 0.7.24 战争目标 / 战争疲劳 / 和约条款 / 朝堂跨岗
    WAR_GOALS: WAR_GOALS, processWarWeariness: processWarWeariness, cessionCandidates: cessionCandidates, peaceDemandOptions: peaceDemandOptions, cedeCity: cedeCity, charWorkStats: charWorkStats, HANDOVER_EFF: HANDOVER_EFF,
    // 0.8 B 战线和约
    frontierBuildLine: frontierBuildLine, frontierOurSide: frontierOurSide, frontierCessionCandidates: frontierCessionCandidates, tryFrontierPeace: tryFrontierPeace,
    // 1.0 附庸 / 朝贡 / 多条款和约
    tryVassalize: tryVassalize, processVassalTribute: processVassalTribute, isVassalOf: isVassalOf, vassalOf: vassalOf, tryGrandPeace: tryGrandPeace,
    // 0.7.25 A1 胜利进度 / B13 事件链 / B14 城市角色
    victoryProgress: victoryProgress, cityRoleInfo: cityRoleInfo, maybeEvent: maybeEvent, processCourtOpinion: processCourtOpinion, checkRivalVictory: checkRivalVictory,
    FACTIONS: FACTIONS, FACTION_ORDER: FACTION_ORDER, charFaction: charFaction, factions: factions, dominantFaction: dominantFaction,
    weatherAtTile: weatherAtTile, weatherOfCiv: weatherOfCiv, tileZone: tileZone, zoneName: zoneName,
    updateFog: updateFog, canSee: canSee, hasSeen: hasSeen,
    provinceIdOfTile: provinceIdOfTile, attachProvince: attachProvince, rebuildProvinces: rebuildProvinces,
    migrateState: migrateState,
    eraChoiceInfo: eraChoiceInfo, resolveEraChoice: resolveEraChoice,
    // 0.7.1 省制
    ensureProvinceState: ensureProvinceState, getProvince: getProvince, provinceOfCity: provinceOfCity,
    provinceGovernor: provinceGovernor, provinceEffective: provinceEffective, provinceDetail: provinceDetail, processProvinces: processProvinces, PROVINCE_PROJECTS: PROVINCE_PROJECTS, buildProvinceProject: buildProvinceProject,
    provinceListOfCiv: provinceListOfCiv, setProvinceGovernor: setProvinceGovernor, setProvinceTax: setProvinceTax,
    setProvinceGrain: setProvinceGrain, cleanProvinceCorruption: cleanProvinceCorruption,
    queueProvinceDivision: queueProvinceDivision, mergeProvinces: mergeProvinces, splitProvince: splitProvince,
    processProvinces: processProvinces, processProvinceRebellion: processProvinceRebellion,
    // 0.7.2 关系 / 同盟 / 世界大战
    relationTier: relationTier, areAllies: areAllies, allianceWillingness: allianceWillingness,
    formAlliance: formAlliance, breakAlliance: breakAlliance, ALLIANCE_REL_MIN: ALLIANCE_REL_MIN,
    checkWorldWar: checkWorldWar, processWorldWar: processWorldWar, WORLD_WAR_YEAR: WORLD_WAR_YEAR,
    pushCivSpirit: pushCivSpirit, giveRulerTrait: giveRulerTrait,
    addLog: addLog, notify: notify, addNotice: addNotice,
    // 供 AI 与调试使用
    _internal: {
      makeChar: makeChar, makeTemplate: makeTemplate, newArmy: newArmy, removeArmy: removeArmy, mergeInto: null,
      spawnDivisionAt: spawnDivisionAt, correct: null, claimTiles: claimTiles, processEconomy: processEconomy,
      resetAllArmyMP: resetAllArmyMP, applyEffects: applyEffects, applyLossesR: applyLossesR, captureLeader: captureLeader, retreatArmy: retreatArmy,
      siteScore: siteScore, banditLoot: banditLoot, removeChar: killChar, allocateResearch: allocateResearch, destroyCiv: destroyCiv
      , settleStrategic: settleStrategic, ensureStrategic: ensureStrategic
      , ensureWarState: ensureWarState, armyBattleShock: armyBattleShock
      , queueEngineer: queueEngineer, completeFocus: completeFocus
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
