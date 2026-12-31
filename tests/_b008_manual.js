// tests/_b008_manual.js — 手动局驱动（B-008 规则验证用，非正式测试）
// 用法：node tests/_b008_manual.js <推进年数> [--new]
//   状态存 tests/_b008_manual/state.json；每回合先跑 tests/_b008_manual/act.js 的导出函数（我的手动指令 + 内政常例），再 endTurn。
//   act.js 可随时改；带 --new 或 MANUAL_NEW=1 从 vdom 的 suite-08 存档重新开局。
process.env.NODE_NO_WARNINGS = '1';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
['rng.js', 'content.js', 'map.js', 'game.js', 'chronicle.js', 'ai.js'].forEach(f => require(path.join(ROOT, 'js', 'core', f)));
const { Game: G, C, Map: M } = globalThis.LC;
globalThis.window = globalThis;

const RULER_CFG = {
  given: '照', gender: 'm',
  stats: { martial: 8, prowess: 7, intrigue: 7, stewardship: 8, charisma: 6 },
  posTraits: ['diligent', 'just'], negTraits: ['suspicious'],
};
const DIR = path.join(__dirname, '_b008_manual');
if (!fs.existsSync(DIR)) fs.mkdirSync(DIR);
const SAVE = path.join(DIR, 'state.json');
const ACT = path.join(DIR, 'act.js');

function val(eff) {
  if (!eff) return 0;
  return (eff.gold || 0) * 0.4 + (eff.manpower || 0) * 0.3 + (eff.prestige || 0) * 0.8 + (eff.stability || 0) * 1.2 +
    (eff.sci || 0) * 0.5 + (eff.culture || 0) * 0.8 + (eff.courtOpinion || 0) * 0.4 + (eff.relationsAll || 0) * 0.3 + (eff.addCourtier ? 15 : 0);
}
function bestEventChoice(st, civ) {
  if (!st.pendingEvent) return 0;
  const ev = C.EVENT_BY_ID[st.pendingEvent]; if (!ev) return 0;
  const r = G.getRuler(st, civ), rs = r ? G.charStats(st, r) : {};
  let best = 0, bv = -1e9;
  ev.choices.forEach((c, i) => {
    let v;
    if (c.stat) { const pr = Math.max(0.08, Math.min(0.92, 0.40 + (rs[c.stat] - c.dc) * 0.055)); v = pr * val(c.success && c.success.effects) + (1 - pr) * val(c.failure && c.failure.effects); }
    else v = val(c.effects);
    if (v > bv) { bv = v; best = i; }
  });
  return best;
}
function handleModals(st, civ) {
  for (let guard = 0; guard < 80; guard++) {
    let changed = false;
    if (st.pendingEraChoice && st.pendingEraChoice.options) { const pe = st.pendingEraChoice.options; G.resolveEraChoice(st, pe.traits[0], pe.spirits[0]); changed = true; }
    if (st.pendingEvent) { G.resolveEventChoice(st, civ, bestEventChoice(st, civ)); changed = true; }
    if (st.warAlerts && st.warAlerts.length) { st.warAlerts.shift(); if (civ.gold >= 60) G.emergencyLevy(st, civ); changed = true; }
    while (st.tributeDemands && st.tributeDemands.length) { G.answerTribute(st, st.tributeDemands[0].from, false); changed = true; }
    while (st.peaceOffers && st.peaceOffers.length) { G.answerPeaceOffer(st, st.peaceOffers[0].civ, false); changed = true; }
    if (!changed) break;
  }
}

const args = process.argv.slice(2);
const turns = parseInt(args.find(a => /^\d+$/.test(a)) || '1', 10);
const fresh = args.indexOf('--new') >= 0 || process.env.MANUAL_NEW === '1';
let st, civ;
if (!fresh && fs.existsSync(SAVE)) {
  st = JSON.parse(fs.readFileSync(SAVE, 'utf8'));
  globalThis.LC.state = st;
  civ = st.civs[st.playerCiv];
} else {
  st = G.newGame('suite-08');
  civ = st.civs[st.playerCiv];
  const cr = G.applyCustomRuler(st, civ.id, RULER_CFG);
  if (!cr.ok) throw new Error('applyCustomRuler: ' + cr.msg);
  globalThis.LC.state = st;
  handleModals(st, civ);
}
// 供 act.js 使用的每回合上下文
const logsBefore = [];
let act = null;
if (fs.existsSync(ACT)) { delete require.cache[require.resolve(ACT)]; act = require(ACT); }
for (let k = 0; k < turns; k++) {
  if (st.finished || !civ.alive) break;
  handleModals(st, civ);
  if (act) act({ st, civ, G, C, M, Rng: globalThis.LC.Rng });

  handleModals(st, civ);
  const logLen = st.log.length;
  G.endTurn(st);
  handleModals(st, civ);
  // 记录本回合产生的战报（陷城/野战/宣战/议和/建城/灭国 等）
  const fresh2 = st.log.slice(logLen).filter(l => /陷城|野战|宣战|议和|灭国|陷落|灭亡|编成|陷|胜利|边报/.test(l.x || '')).map(l => (l.x || '').slice(0, 150));
  if (fresh2.length) logsBefore.push('Y' + st.year + ' | ' + fresh2.join(' || '));
  if (st.victories && Object.keys(st.victories).length) break;
}
fs.writeFileSync(SAVE, JSON.stringify(st));

// ---------- 报表 ----------
const out = [];
out.push('==== 第 ' + st.year + ' 年（turn ' + st.turn + '）| ' + civ.name + ' | 金 ' + Math.round(civ.gold) + ' 人力 ' + Math.round(civ.manpower) + ' 稳定 ' + Math.round(civ.stability) + ' 声望 ' + Math.round(civ.prestige) + ' 科技 ' + (civ.techs || []).join(',') + ' ====');
out.push('胜负：' + JSON.stringify(Object.keys(st.victories || {})) + (st.rivalVictory ? ' 对手胜利：' + JSON.stringify(st.rivalVictory) : '') + (civ.alive ? '' : ' ！！我国已亡') + (st.finished ? ' (finished)' : ''));
function divCount(o) { return st.armies.filter(a => a.owner === o.id && !a.settler && !a.engineer && a.divisions.length > 0).reduce((n, a) => n + a.divisions.length, 0); }
out.push('我方城池：' + civ.cities.map(id => { const c = G.getCity(st, id); const gd = st.armies.filter(a => a.tile === c.tile && a.owner === civ.id && !a.settler).reduce((n, a) => n + a.divisions.length, 0); return c.name + '(hp' + Math.round(c.hp) + '/' + c.maxHp + ',pop' + c.pop + ',驻' + gd + ',q' + c.queue.length + ')'; }).join(' '));
const mine = st.armies.filter(a => a.owner === civ.id && (a.divisions.length > 0 || a.settler)).map(a => ({ a, n: a.divisions.length })).sort((x, y) => y.n - x.n);
out.push('我军：' + mine.map(x => (x.a.settler ? (x.a.engineer ? '工程' : '拓荒') : ('军' + x.a.id.replace('army', '') + ':' + x.n + '师')) + '@tile' + x.a.tile + '(q' + st.tiles[x.a.tile].q + ',r' + st.tiles[x.a.tile].r + ')mp' + Math.round(x.a.mp)).join('  '));
out.push('列国：' + st.civs.filter(o => o.id !== civ.id && o.alive).map(o => { const cap = G.getCity(st, o.capitalCityId); return o.name + '[城' + o.cities.length + ' 兵' + divCount(o) + (civ.wars.indexOf(o.id) >= 0 ? ' 交战' : '') + (cap ? ' 都:' + cap.name + '@' + st.tiles[cap.tile].q + ',' + st.tiles[cap.tile].r : '') + ']'; }).join(' '));
// 敌方城池清单（含距离/胜率，供我军决策）
const main = mine.filter(x => !x.a.settler)[0];
if (main) {
  const rows = [];
  st.cities.forEach(c => {
    if (!c || c.owner === civ.id || c.owner === null || c.owner === undefined) return;
    const o = G.getCiv(st, c.owner); if (!o || !o.alive) return;
    const pth = G.findPath(st, civ.id, main.a.tile, c.tile, { assumeWar: c.owner });
    const pv = G.previewAttack(st, civ.id, main.a.id, c.tile, 'steady', 'heyi');
    rows.push((civ.wars.indexOf(c.owner) >= 0 ? '★' : '') + c.name + '(' + o.name + ',hp' + Math.round(c.hp) + ',敌驻' + (pv.ok && pv.city ? Math.round(pv.city.armyDef) : '?') + ',守' + (pv.ok ? Math.round(pv.top || 0) : '') + ',路' + (pth ? Math.round(pth.cost) : '无') + ',我胜率' + (pv.ok ? Math.round(pv.winProb * 100) + '%' : '-' + (pv.msg || '')) + ')');
  });
  out.push('敌城（★=交战中；路=主力到城的路径代价，我胜率=主力 steady+heyi 攻城）: ' + rows.join(' '));
}
out.push('--- 本回合战报/事件 ---');
out.push(logsBefore.slice(-25).join('\n') || '(无)');
const txt = out.join('\n');
fs.writeFileSync(path.join(DIR, 'report.txt'), txt, 'utf8');
console.log(txt);
