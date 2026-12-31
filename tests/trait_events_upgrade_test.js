// 0.8.1 词条升级回归：开局特质 20 条 + 时代评定特质 22 条 事件全覆盖
process.env.NODE_NO_WARNINGS = '1';
const path = require('path');
const ROOT = path.join(__dirname, '..');
['rng.js', 'content.js', 'map.js', 'game.js', 'chronicle.js', 'ai.js'].forEach(f => require(path.join(ROOT, 'js', 'core', f)));
const C = globalThis.LC.C;
let fails = 0;
function ok(c, m) { if (c) console.log('PASS:', m); else { fails++; console.log('FAIL:', m); } }

const openIds = C.OPENING_TRAITS.map(t => t.id);
const eraIds = C.ERA_MONARCH_TRAITS.map(t => t.id);
const evs = C.EVENTS;
let missO = [], missE = [];
openIds.forEach(id => { const e = evs.filter(x => x.when && x.when.openingTrait === id); if (!e.length) missO.push(id); });
eraIds.forEach(id => { const e = evs.filter(x => x.when && x.when.rulerTrait === id); if (!e.length) missE.push(id); });
ok(missO.length === 0, '开局特质 20 个都有事件（缺：' + missO.join(',') + '）');
ok(missE.length === 0, '时代评定特质 22 个都有事件（缺：' + missE.join(',') + '）');
ok(evs.filter(x => /^ot_/.test(x.id)).length === 20, 'ot_* 开局特质事件 = 20');
ok(evs.filter(x => /^et_/.test(x.id)).length === 22, 'et_* 时代特质事件 = 22');
ok(evs.length === 166, 'EVENTS 总数 166（实际 ' + evs.length + '）');
const ids = evs.map(e => e.id); ok(new Set(ids).size === ids.length, '事件 id 无重复');
const dup = {}; evs.forEach(e => { if (e.when && e.when.openingTrait) dup['o:' + e.when.openingTrait] = (dup['o:' + e.when.openingTrait] || 0) + 1; });
ok(Object.values(dup).every(n => n === 1), '每个开局特质只有 1 条专属事件');
// 每个事件都有 text 与 ≥2 个 choices（带 label）
let badEv = 0;
evs.filter(e => /^(ot_|et_)/.test(e.id)).forEach(e => { if (!e.text || !e.choices || e.choices.length < 2 || e.choices.some(c => !c.label || (!c.effects && !c.stat))) badEv++; });
ok(badEv === 0, '42 条新事件结构完整（text + ≥2 个带效果/判定的选项），坏 ' + badEv);
console.log(fails ? ('FAILED ' + fails) : 'ALL PASS');
process.exit(fails ? 1 : 0);
