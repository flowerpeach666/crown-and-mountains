// 0.9.x 省民怨 → 叛乱 回归：高民怨必有机会触发并结算；低民怨 100 次不触发
process.env.NODE_NO_WARNINGS = '1';
const path = require('path');
const ROOT = path.join(__dirname, '..');
['rng.js', 'content.js', 'map.js', 'game.js', 'chronicle.js', 'ai.js'].forEach(f => require(path.join(ROOT, 'js', 'core', f)));
const { Game: G } = globalThis.LC;
globalThis.window = globalThis;
let fails = 0;
function ok(cond, msg) { if (cond) { console.log('PASS:', msg); } else { fails++; console.log('FAIL:', msg); } }

function provPop(st, p) {
  return (p.cityIds || []).reduce((s, cid) => { const c = G.getCity(st, cid); return s + ((c && c.owner === p.owner) ? c.pop : 0); }, 0);
}
function countLog(st, sub) { return st.log.filter(e => (e.x || '').indexOf(sub) >= 0).length; }

// (a) unrest=95：连调 100 次（每次重置为 95），至少触发 1 次
{
  const st = G.newGame('rebellion-high');
  ok(typeof G.processProvinceRebellion === 'function', 'Game.processProvinceRebellion 已导出');
  const p = st.provinces.find(x => { const c = G.getCiv(st, x.owner); return c && c.alive && provPop(st, x) > 0; });
  ok(!!p, '找到有人口的省：' + (p ? p.name : '无'));
  const civ = G.getCiv(st, p.owner);
  st._turnNotices = [];
  let triggered = 0, firstBefore = null, firstAfter = null;
  for (let i = 0; i < 100; i++) {
    p.unrest = 95;
    const before = { gold: civ.gold, stability: civ.stability, pop: provPop(st, p), rebellions: civ.rebellions || 0, logs: countLog(st, '【叛乱】') };
    const res = G.processProvinceRebellion(st);
    const after = { gold: civ.gold, stability: civ.stability, pop: provPop(st, p), rebellions: civ.rebellions || 0, logs: countLog(st, '【叛乱】'), unrest: p.unrest };
    if (Array.isArray(res) && res.indexOf(p.id) >= 0 || after.rebellions > before.rebellions) {
      triggered++;
      if (!firstBefore) { firstBefore = before; firstAfter = after; }
    }
  }
  ok(triggered >= 1, 'unrest=95 连调 100 次至少触发 1 次（实际 ' + triggered + ' 次）');
  ok((civ.rebellions || 0) > 0, 'civ.rebellions > 0（实际 ' + civ.rebellions + '）');
  ok(firstBefore && firstAfter, '捕获到一次触发前后快照');
  if (firstBefore && firstAfter) {
    ok(firstAfter.gold < firstBefore.gold, 'gold 减少：' + firstBefore.gold + ' → ' + firstAfter.gold);
    ok(firstAfter.pop < firstBefore.pop, '省人口减少：' + firstBefore.pop + ' → ' + firstAfter.pop);
    ok(firstAfter.unrest < 95, 'unrest 降低：95 → ' + firstAfter.unrest);
    ok(firstAfter.stability <= firstBefore.stability, 'stability 未上升：' + firstBefore.stability + ' → ' + firstAfter.stability);
    ok(Math.abs(firstBefore.stability - firstAfter.stability) <= 5 + 1e-9, 'stability 降幅 ≤ 5（被 0..100 clamp）');
    ok(firstAfter.logs > firstBefore.logs, '日志含【叛乱】（' + firstBefore.logs + ' → ' + firstAfter.logs + '）');
  }
  ok(countLog(st, '【叛乱】') > 0, 'st.log 中存在【叛乱】记录');
  ok(st._turnNotices.some(t => t.indexOf('民变') >= 0 || t.indexOf('叛乱') >= 0), '玩家国通知已写入 _turnNotices');
}

// (b) unrest=10：连调 100 次不应触发
{
  const st = G.newGame('rebellion-low');
  const p = st.provinces.find(x => { const c = G.getCiv(st, x.owner); return c && c.alive && provPop(st, x) > 0; });
  const civ = G.getCiv(st, p.owner);
  p.unrest = 10;
  const before = { gold: civ.gold, stability: civ.stability, pop: provPop(st, p), rebellions: civ.rebellions || 0, logs: countLog(st, '【叛乱】') };
  for (let i = 0; i < 100; i++) { p.unrest = 10; G.processProvinceRebellion(st); }
  const after = { gold: civ.gold, stability: civ.stability, pop: provPop(st, p), rebellions: civ.rebellions || 0, logs: countLog(st, '【叛乱】') };
  ok(after.rebellions === before.rebellions, 'unrest=10 连调 100 次不触发（rebellions 仍为 ' + after.rebellions + '）');
  ok(after.gold === before.gold && after.stability === before.stability && after.pop === before.pop, 'unrest=10 时金/稳定/人口均未变');
  ok(after.logs === before.logs, 'unrest=10 时无【叛乱】日志');
  ok(p.unrest === 10, 'unrest=10 未被改动（实际 ' + p.unrest + '）');
}

// (c) 概率边界：unrest=70 → 6%，unrest=90 → 25%（用统计近似校验触发率）
{
  const st = G.newGame('rebellion-rate');
  const p = st.provinces.find(x => { const c = G.getCiv(st, x.owner); return c && c.alive && provPop(st, x) > 0; });
  let t70 = 0, t90 = 0;
  for (let i = 0; i < 2000; i++) {
    p.unrest = 70; const r1 = st.civs[p.owner].rebellions || 0; G.processProvinceRebellion(st); if ((st.civs[p.owner].rebellions || 0) > r1) t70++;
    p.unrest = 90; const r2 = st.civs[p.owner].rebellions || 0; G.processProvinceRebellion(st); if ((st.civs[p.owner].rebellions || 0) > r2) t90++;
  }
  ok(t70 > 60 && t70 < 180, 'unrest=70 触发率约 6%（' + (t70 / 20).toFixed(1) + '%）');
  ok(t90 > 380 && t90 < 620, 'unrest=90 触发率约 25%（' + (t90 / 20).toFixed(1) + '%）');
}

console.log(fails ? ('FAILED ' + fails) : 'ALL PASS');
process.exit(fails ? 1 : 0);
