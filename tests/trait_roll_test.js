// 0.8 自捏词条抽卡回归：池大小/稀有度/抽 6+4/重抽 2 次/apply 校验/回退/事件全覆盖
process.env.NODE_NO_WARNINGS = '1';
const path = require('path');
const ROOT = path.join(__dirname, '..');
['rng.js', 'content.js', 'map.js', 'game.js', 'chronicle.js', 'ai.js'].forEach(f => require(path.join(ROOT, 'js', 'core', f)));
const { Game: G, C } = globalThis.LC;
globalThis.window = globalThis;
let fails = 0;
function ok(cond, msg) { if (cond) { console.log('PASS:', msg); } else { fails++; console.log('FAIL:', msg); } }

const info = G.customRulerInfo();
ok(info.posTraits.length === 24, '正面词条池 24（实际 ' + info.posTraits.length + '）');
ok(info.negTraits.length === 12, '负面词条池 12（实际 ' + info.negTraits.length + '）');
ok(info.negTraits.length * 2 === info.posTraits.length, '负面 = 正面的一半');
const allIds = info.posTraits.concat(info.negTraits);
ok(allIds.every(id => C.TRAITS[id]), '池内词条都在 TRAITS 里');
const rar = {}; info.posTraits.forEach(id => { const r = info.rarity[id]; rar[r] = (rar[r] || 0) + 1; });
ok(rar.white === 12 && rar.blue === 7 && rar.purple === 4 && rar.gold === 1, '正面稀有度 白12/蓝7/紫4/橙1（' + JSON.stringify(rar) + '）');
const rarn = {}; info.negTraits.forEach(id => { const r = info.rarity[id]; rarn[r] = (rarn[r] || 0) + 1; });
ok(rarn.white === 7 && rarn.blue === 3 && rarn.purple === 2, '负面稀有度 白7/蓝3/紫2（' + JSON.stringify(rarn) + '）');

// 抽 100 局
let bad = 0, noBlue = 0, dup = 0, wrongLen = 0;
for (let i = 0; i < 100; i++) {
  const st = G.newGame('trait-roll-' + i);
  const roll = G.rollCustomRulerTraits(st);
  if (roll.pos.length !== 6 || roll.neg.length !== 4) wrongLen++;
  if (new Set(roll.pos).size !== 6) dup++;
  if (new Set(roll.neg).size !== 4) dup++;
  if (!roll.pos.every(id => info.posTraits.indexOf(id) >= 0)) bad++;
  if (!roll.neg.every(id => info.negTraits.indexOf(id) >= 0)) bad++;
  if (roll.pos.every(id => info.rarity[id] === 'white')) noBlue++;
  if (roll.rerollsLeft !== 2) bad++;
}
ok(wrongLen === 0, '100 局抽取：正 6 / 负 4 长度正确');
ok(dup === 0, '100 局抽取：候选不重复');
ok(bad === 0, '100 局抽取：候选都在池内且带 2 次重抽');
ok(noBlue === 0, '100 局抽取：正面候选保底 ≥1 张蓝+（无蓝+' + noBlue + '）');

// 重抽
{
  const st = G.newGame('trait-reroll');
  G.rollCustomRulerTraits(st);
  const r1 = G.rerollCustomRulerTraits(st);
  ok(r1.ok && st.customRulerRoll.rerollsLeft === 1, '重抽 1 次后剩 1 次');
  const r2 = G.rerollCustomRulerTraits(st);
  ok(r2.ok && st.customRulerRoll.rerollsLeft === 0, '重抽 2 次后剩 0 次');
  const r3 = G.rerollCustomRulerTraits(st);
  ok(!r3.ok, '重抽次数用完后拒绝（' + r3.msg + '）');
}

// apply 校验（有抽卡记录）
{
  const st = G.newGame('trait-apply');
  G.rollCustomRulerTraits(st);
  const roll = st.customRulerRoll;
  const civ = st.civs[st.playerCiv];
  const cfgBase = { given: '照', gender: 'm', stats: { martial: 7, prowess: 7, intrigue: 7, stewardship: 8, charisma: 7 } };
  const res = G.applyCustomRuler(st, civ.id, Object.assign({}, cfgBase, { posTraits: [roll.pos[0], roll.pos[1]], negTraits: [roll.neg[0]] }));
  ok(res.ok, 'apply：从抽到的候选里选 2 正 1 负 → 成功（' + (res.msg || '') + '）');
  const st2 = G.newGame('trait-apply2');
  G.rollCustomRulerTraits(st2);
  const roll2 = st2.customRulerRoll;
  const notIn = info.posTraits.filter(id => roll2.pos.indexOf(id) < 0);
  const r2 = G.applyCustomRuler(st2, st2.civs[st2.playerCiv].id, Object.assign({}, cfgBase, { posTraits: [roll2.pos[0], notIn[0]], negTraits: [roll2.neg[0]] }));
  ok(!r2.ok, 'apply：选不在候选里的正面词条 → 拒绝（' + (r2.msg || '') + '）');
  const notNeg = info.negTraits.filter(id => roll2.neg.indexOf(id) < 0);
  const r3 = G.applyCustomRuler(st2, st2.civs[st2.playerCiv].id, Object.assign({}, cfgBase, { posTraits: [roll2.pos[0], roll2.pos[1]], negTraits: [notNeg[0]] }));
  ok(!r3.ok, 'apply：选不在候选里的负面词条 → 拒绝');
}
// 旧调用回退（无 roll）
{
  const st = G.newGame('trait-fallback');
  const r = G.applyCustomRuler(st, st.civs[st.playerCiv].id, { given: '照', gender: 'm', stats: { martial: 7, prowess: 7, intrigue: 7, stewardship: 8, charisma: 7 }, posTraits: ['brave', 'calm'], negTraits: ['craven'] });
  ok(r.ok, 'apply：无抽卡记录时回退旧全池校验 → 成功');
}
// 事件覆盖：36 个自捏词条各有 trait_<id>
{
  let missing = [];
  allIds.forEach(id => { const ev = C.EVENT_BY_ID['trait_' + id]; if (!ev || !ev.when || ev.when.rulerTrait !== id) missing.push(id); });
  ok(missing.length === 0, '36 条自捏词条事件全覆盖（缺 ' + missing.length + '：' + missing.join(',') + '）');
  ok(C.EVENTS.filter(e => /^trait_/.test(e.id)).length >= 36, 'EVENTS 里 trait_* 事件 ≥36（实际 ' + C.EVENTS.filter(e => /^trait_/.test(e.id)).length + '）');
}
console.log(fails ? ('FAILED ' + fails) : 'ALL PASS');
process.exit(fails ? 1 : 0);
