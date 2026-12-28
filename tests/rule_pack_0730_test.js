/* 0.7.30 Phase 3 朝堂内政深度：派系归类/上风加成/好感、继承危机事件 */
const path = require('path');
const J = p => require(path.join(__dirname, '..', 'js', 'core', p));
J('rng.js'); J('content.js'); J('map.js'); J('game.js'); J('chronicle.js'); J('ai.js');
const LC = globalThis.LC, G = LC.Game, C = LC.C;
let passed = 0;
function ok(cond, name) { if (!cond) { console.error('FAIL:', name); process.exitCode = 1; } else { passed++; console.log('ok -', name); } }
function fresh(seed) { const st = G.newGame(seed || 'rp30'); while (st.pendingEvent) G.resolveEventChoice(st, st.civs[st.playerCiv], 0); return st; }

// 派系：按最高属性归类、权重、过半上风、加成、好感
{
  const st = fresh('rp30-fac'); const civ = st.civs[st.playerCiv];
  const fs0 = G.factions(st, civ);
  ok(fs0.length === 3 && Math.abs(fs0.reduce((s, f) => s + f.share, 0) - 1) < 1e-9, 'factions: three factions shares sum to 100%');
  ok(G.charFaction({ stats: { martial: 9, prowess: 3, intrigue: 2, stewardship: 2, charisma: 2 } }) === 'military', 'factions: highest martial classifies as 军功派');
  ok(G.charFaction({ stats: { martial: 2, prowess: 3, intrigue: 2, stewardship: 9, charisma: 2 } }) === 'gentry', 'factions: highest stewardship classifies as 世家派');
  ok(G.charFaction({ stats: { martial: 2, prowess: 3, intrigue: 9, stewardship: 2, charisma: 2 } }) === 'common', 'factions: other highest stats classify as 寒门派');
  // 让所有朝臣都成为军功派并占一个要职 → 军功派过半
  const court = G.getCourtiers(st, civ).filter(c => c.age >= 16);
  court.forEach(c => { c.stats = { martial: 12, prowess: 3, intrigue: 2, stewardship: 2, charisma: 2 }; });
  const city = G.getCity(st, civ.cities[0]);
  if (court[0]) G.assignChar(st, civ, court[0].id, { type: 'office', id: 'marshal' });
  G.processCourtOpinion(st, civ, []);
  ok(civ.dominantFaction === 'military', 'factions: a faction holding >=50% power becomes dominant (got ' + civ.dominantFaction + ')');
  const fs1 = G.factions(st, civ);
  ok(fs1.find(f => f.id === 'military').share >= 0.5, 'factions: dominant share reported >= 50%');
  // 上风加成进入 getMods
  civ.dominantFaction = null; const m0 = G.getMods(st, civ);
  civ.dominantFaction = 'military'; const m1 = G.getMods(st, civ);
  ok(Math.abs((m1.armyAtkPct - m0.armyAtkPct) - 0.03) < 1e-9, 'factions: dominant 军功派 adds armyAtkPct +3% via getMods');
  // 同派好感微升：在任 +0.8 + 同派 +0.25 = +1.05
  if (court[0]) { court[0].opinion = 50; G.processCourtOpinion(st, civ, []); ok(Math.abs(court[0].opinion - 51.05) < 1e-9, 'factions: dominant-faction member gains +0.8 (serving) +0.25 = +1.05 opinion'); }
}

// 继承危机：国君年过五十且无储 → 排入「储位未定」并可由 maybeEvent 取出
{
  const st = fresh('rp30-heir'); const civ = st.civs[st.playerCiv]; const ruler = G.getRuler(st, civ);
  for (const id in st.chars) { const c = st.chars[id]; if (c.parentId === ruler.id) { c.alive = false; c.retired = true; } }
  ok(G.getHeir(st, civ) === null, 'crisis: cleared any heirs for the test');
  ruler.age = 55;
  G.processCourtOpinion(st, civ, []);
  ok(Array.isArray(st.pendingChains) && st.pendingChains.some(x => x.id === 'crisis_succession'), 'crisis: old ruler without heir schedules the 储位未定 event');
  const ev = G.maybeEvent(st);
  ok(ev && ev.id === 'crisis_succession' && ev.choices.length >= 2, 'crisis: maybeEvent returns the 储位未定 event with choices');
  if (ev) {
    st.pendingEvent = ev.id;
    const r = G.resolveEventChoice(st, civ, 0);
    ok(r.ok && r.title.indexOf('储位未定') >= 0, 'crisis: resolving 立嫡长子 yields its result and effects');
    G.processCourtOpinion(st, civ, []);
    ok(!(st.pendingChains || []).some(x => x.id === 'crisis_succession'), 'crisis: 储位未定 fires only once after being seen');
  }
}

console.log('rule pack 0.7.30 tests done, passed: ' + passed);
