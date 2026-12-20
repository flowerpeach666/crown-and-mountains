// 0.4 完整试玩：自捏君主开局，和平经营 + 必要防御，一直推到第 120 年结算。
// 用法：node tests/playthrough_0.4.js [seed]
process.env.NODE_NO_WARNINGS = '1';
const fs = require('fs');
const path = require('path');
function J(f) { require(path.join(__dirname, '..', 'js', 'core', f)); }
J('rng.js'); J('content.js'); J('map.js'); J('game.js'); J('chronicle.js'); J('ai.js');
const LC = globalThis.LC, G = LC.Game, C = LC.C, R = LC.Rng;

function val(eff) {
  if (!eff) return 0;
  return (eff.gold || 0) * 0.4 + (eff.manpower || 0) * 0.3 + (eff.prestige || 0) * 0.8 + (eff.stability || 0) * 1.2 +
    (eff.sci || 0) * 0.5 + (eff.culture || 0) * 0.8 + (eff.courtOpinion || 0) * 0.4 + (eff.relationsAll || 0) * 0.3 + (eff.addCourtier ? 15 : 0);
}
function resolveEvent(st, civ) {
  if (!st.pendingEvent) return;
  const ev = C.EVENT_BY_ID[st.pendingEvent]; if (!ev) { st.pendingEvent = null; return; }
  const r = G.getRuler(st, civ), rs = G.charStats(st, r);
  let best = 0, bv = -1e9;
  ev.choices.forEach((c, i) => {
    let v;
    if (c.stat) { const p = Math.max(0.08, Math.min(0.92, 0.40 + (rs[c.stat] - c.dc) * 0.055)); v = p * val(c.success && c.success.effects) + (1 - p) * val(c.failure && c.failure.effects); }
    else v = val(c.effects);
    if (v > bv) { bv = v; best = i; }
  });
  G.resolveEventChoice(st, civ, best);
}
function play(seed) {
  const st = G.newGame(seed, { size: 'standard' });
  const civ = st.civs[st.playerCiv];
  // 自捏君主：36 点，2 正 1 负
  const cr = G.applyCustomRuler(st, civ.id, { given: '照', gender: 'm', stats: { martial: 8, prowess: 7, intrigue: 7, stewardship: 8, charisma: 6 }, posTraits: ['diligent', 'just'], negTraits: ['suspicious'] });
  if (!cr.ok) throw new Error('custom ruler failed: ' + cr.msg);
  const milestones = [];
  for (let guard = 0; guard < 400 && !st.finished; guard++) {
    if (!civ.alive) break;
    resolveEvent(st, civ);
    // 国策/科技
    if (!civ.focus) {
      outer: for (const b of C.FOCUS_BRANCHES) for (const n of b.nodes) if (G.focusState(st, civ, n) === 'available') { G.startFocus(st, civ, n.id); if (civ.focus) break outer; }
    }
    if (!civ.research) {
      const t = C.TECHS.filter(t => G.techAvailable(civ, t)).sort((a, b) => a.cost - b.cost)[0];
      if (t) G.startResearch(st, civ, t.id);
    }
    // 城市：优先补齐建筑，再征兵
    civ.cities.forEach(cid => {
      const city = G.getCity(st, cid); if (!city || city.kind === 'town' || city.queue.length) return;
      const missing = C.BUILDINGS.filter(b => city.buildings.indexOf(b.id) < 0 && (!b.req || civ.techs.indexOf(b.req) >= 0) && !(b.id === 'port' && !G.cityHasCoast(st, city)));
      if (missing.length && G.queueBuilding(st, civ, cid, missing[0].id).ok) return;
      const tpl = civ.templates.map(id => st.templates[id]).find(t => t && G.templateAvailable(st, civ, t));
      if (tpl && civ.gold >= 40) G.queueDivision(st, civ, cid, tpl.id);
    });
    // 人才培养
    const ruler = G.getRuler(st, civ);
    if (civ.gold >= 90 && ruler && ruler.trainedTurn !== st.turn) G.trainChar(st, civ, ruler.id);
    const cch = G.getCourtiers(st, civ).find(c => c.age >= 16 && c.age <= 48 && c.trainedTurn !== st.turn);
    if (civ.gold >= 80 && cch) G.trainChar(st, civ, cch.id);
    if (civ.gold >= 140) G.seekTalent(st, civ.id);
    // 国策/科技都点了之后再结束本年
    G.endTurn(st);
    resolveEvent(st, civ);
    if (st.turn % 20 === 0 || st.turn === 2 || st.finished) {
      const r = G.score ? G.score(st, civ) : null;
      milestones.push({ year: st.year, turn: st.turn, cities: civ.cities.length, gold: Math.round(civ.gold), pop: civ.cities.reduce((a, id) => a + G.getCity(st, id).pop, 0), techs: civ.techs.length, focusDone: civ.focusDone.length, prestige: Math.round(civ.prestige), rulerLevel: ruler.level || 1, rulerAge: ruler.age, total: r && (r.total !== undefined ? Math.round(r.total) : r) });
    }
  }
  const finalScore = G.score ? G.score(st, civ) : null;
  return { seed, alive: civ.alive, finished: st.finished, turn: st.turn, year: st.year, cities: civ.cities.length, ruler: { name: G.getRuler(st, civ) ? G.getRuler(st, civ).name : '—', age: G.getRuler(st, civ) ? G.getRuler(st, civ).age : 0, level: G.getRuler(st, civ) ? G.getRuler(st, civ).level : 0, traits: G.getRuler(st, civ) ? G.getRuler(st, civ).traits : [] }, techs: civ.techs.length, focusDone: civ.focusDone.length, prestige: Math.round(civ.prestige), gold: Math.round(civ.gold), finalScore, milestones, logTail: st.log.slice(-8).map(l => l.t + ' ' + l.x) };
}

const seeds = process.argv[2] ? [process.argv[2]] : ['chongyou-1', 'chongyou-2', 'chongyou-3', 'chongyou-4', 'chongyou-5'];
let out = null;
for (const seed of seeds) {
  const r = play(seed);
  console.log('=== seed', seed, '=> alive', r.alive, 'finished', r.finished, 'turn', r.turn, 'cities', r.cities, 'score', r.finalScore && (r.finalScore.total !== undefined ? r.finalScore.total : JSON.stringify(r.finalScore)));
  if (r.alive && r.finished) { out = r; break; }
  if (!out) out = r;
}
const lines = [];
lines.push('# 0.4 完整试玩记录（自捏君主 · 和平经营）', '');
lines.push('脚本：`tests/playthrough_0.4.js`；自捏君主：卢照（假定），五维 8/7/7/8/6，词条 勤勉+公正+多疑；自动选国策/科技，优先补齐城市建筑，富余时征兵、培养国君与朝臣、察举求贤；事件按价值期望择优。', '');
lines.push('结果：' + JSON.stringify({ seed: out.seed, alive: out.alive, finished: out.finished, turn: out.turn, year: out.year, cities: out.cities, ruler: out.ruler, techs: out.techs, focusDone: out.focusDone, prestige: out.prestige, gold: out.gold }));
lines.push('', '最终评分：' + JSON.stringify(out.finalScore));
lines.push('', '## 阶段里程碑');
out.milestones.forEach(m => lines.push('- 第 ' + m.year + ' 年：城 ' + m.cities + '，人口 ' + m.pop + '，金 ' + m.gold + '，科技 ' + m.techs + '，国策 ' + m.focusDone + '，威望 ' + m.prestige + '，国君 Lv.' + m.rulerLevel + '（' + m.rulerAge + '岁）'));
lines.push('', '## 末年日志（后 8 条）');
out.logTail.forEach(l => lines.push('- ' + l));
const outPath = path.join(__dirname, 'playthrough_0.4_report.md');
fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log('report written:', outPath);
console.log(lines.join('\n'));
