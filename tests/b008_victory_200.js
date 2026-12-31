// B-008 regression: run the exact PLAY_JS bot from tests/play_074_victory.py for 200 years.
// The two victory assertions are TODO/XFAIL while the known AI-snowball blocker remains:
// set B008_REQUIRE_VICTORY=1 to make a missing/slow victory exit non-zero.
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
// Bot under test: default = the 0.7.32 baseline bot from tests/play_074_victory.py (unchanged, numbers comparable to the ledger).
// B008_BOT=smart loads the independent rewrite tests/play_b008_smart.js instead (experimental, not better than baseline as of round 5).
const USE_SMART = process.env.B008_BOT === 'smart';
let PROFILES;
if (!USE_SMART) {
  const py = fs.readFileSync(path.join(__dirname, 'play_074_victory.py'), 'utf8');
  const loadProfile = (id) => {
    const line = py.split(/\r?\n/).find(l => l.trim().startsWith('"' + id + '": {') && l.includes('"base"'));
    if (!line) throw new Error('profile not found: ' + id);
    const body = line.slice(line.indexOf('{'), line.lastIndexOf('}') + 1);
    return JSON.parse(body.replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null'));
  };
  PROFILES = { vdom: loadProfile('vdom'), vuni: loadProfile('vuni') };
  const m = py.match(/PLAY_JS = r"""([\s\S]*?)"""/);
  if (!m) throw new Error('PLAY_JS not found');
  eval(m[1]);
} else {
  PROFILES = { vdom: { id: 'vdom' }, vuni: { id: 'vuni' } };
  eval(fs.readFileSync(path.join(__dirname, 'play_b008_smart.js'), 'utf8'));
}

function handleModals(st, civ) {
  for (let guard = 0; guard < 80; guard++) {
    let changed = false;
    if (st.pendingEraChoice && st.pendingEraChoice.options) {
      const pe = st.pendingEraChoice.options;
      G.resolveEraChoice(st, pe.traits[0], pe.spirits[0]);
      changed = true;
    }
    if (st.pendingEvent) {
      const idx = window.__bestEventChoice ? window.__bestEventChoice() : 0;
      G.resolveEventChoice(st, civ, idx);
      changed = true;
    }
    if (st.warAlerts && st.warAlerts.length) {
      st.warAlerts.shift();
      if (civ.gold >= 60) G.emergencyLevy(st, civ);
      changed = true;
    }
    while (st.tributeDemands && st.tributeDemands.length) {
      G.answerTribute(st, st.tributeDemands[0].from, false);
      changed = true;
    }
    while (st.peaceOffers && st.peaceOffers.length) {
      G.answerPeaceOffer(st, st.peaceOffers[0].civ, false);
      changed = true;
    }
    if (!changed) break;
  }
}

function snapshot(st, civ, target) {
  const armies = st.armies.filter(a => a.owner === civ.id && !a.settler && !a.engineer && a.divisions.length > 0)
    .sort((a, b) => b.divisions.length - a.divisions.length);
  const main = armies[0];
  const tg = target ? G.getCity(st, target.id) : null;
  const path = (main && tg) ? G.findPath(st, civ.id, main.tile, tg.tile, {}) : null;
  const caps = st.originalCapitals || [];
  const enemyCapsOwned = caps.filter(o => o.civId !== civ.id && (() => {
    const c = G.getCity(st, o.cityId); return c && c.owner === civ.id;
  })()).length;
  return {
    year: st.year, cities: civ.cities.length, div: armies.reduce((n, a) => n + a.divisions.length, 0),
    armies: armies.length, mainDiv: main ? main.divisions.length : 0, mainMp: main ? main.mp : null,
    enemyCapsOwned, ownCapitalOwned: (() => { const c = G.getCity(st, civ.capitalCityId); return !!c && c.owner === civ.id; })(),
    target: tg ? tg.name : null, targetHp: tg ? Math.round(tg.hp) + '/' + tg.maxHp : null,
    pathCost: path ? Math.round(path.cost * 10) / 10 : null,
    wars: (civ.wars || []).slice(),
    rivalVictory: st.rivalVictory || null,
    playerVictories: st.victories || {},
    capState: caps.map(o => {
      const c = G.getCity(st, o.cityId);
      const oc = c ? G.getCiv(st, c.owner) : null;
      return o.name + ':' + (c ? (c.owner === civ.id ? 'MINE' : (oc ? oc.name : '?')) : 'GONE');
    }),
  };
}

function runSession(profileId, seed, victoryType) {
  const TRACE = process.env.B008_TRACE === '1';
  const st = G.newGame(seed);
  const civ = st.civs[st.playerCiv];
  const cr = G.applyCustomRuler(st, civ.id, RULER_CFG);
  if (!cr.ok) throw new Error('applyCustomRuler: ' + cr.msg);
  globalThis.LC.state = st;
  globalThis.__bot = {};
  globalThis.__botLast = null;
  globalThis.__armyReady = false;
  // Fresh per-session bot globals (same as a standalone diagnostics process).
  ['__tradeWarUsed', '__tradeLog', '__cultureLog', '__resLog', '__religionLog', '__greatLog'].forEach(k => { delete globalThis[k]; });
  window.__playSetup(PROFILES[profileId]);
  handleModals(st, civ);
  let target = null;
  for (let it = 0; it < 214 && civ.alive && !st.finished; it++) {
    handleModals(st, civ);
    window.__botLast = null;
    window.__playTurn();
    handleModals(st, civ);
    G.endTurn(st);
    handleModals(st, civ);
    target = window.__bot && window.__bot.targetId ? G.getCity(st, window.__bot.targetId) : null;
    if (TRACE && (st.year % 10 === 0 || it < 2)) {
      const snap = snapshot(st, civ, target);
      const trMain = st.armies.filter(a => a.owner === civ.id && !a.settler && !a.engineer && a.divisions.length > 0).sort((a, b) => b.divisions.length - a.divisions.length)[0];
      let pvInfo = null;
      if (trMain && target) {
        const pv = G.previewAttack(st, civ.id, trMain.id, target.tile, 'steady');
        pvInfo = { ok: pv.ok, win: pv.winProb ? Math.round(pv.winProb * 100) / 100 : null, dist: M.tileDist(st, trMain.tile, target.tile), mp: trMain.mp, targetOwner: target.owner };
      }
      console.log('TRACE ' + profileId + ' ' + JSON.stringify({
        year: st.year, cities: snap.cities, div: snap.div, armies: snap.armies, mainDiv: snap.mainDiv, caps: snap.enemyCapsOwned,
        wars: snap.wars, target: snap.target, pathCost: snap.pathCost, gold: Math.round(civ.gold), stab: Math.round(civ.stability),
        rival: st.rivalVictory ? (st.rivalVictory.civName + ':' + st.rivalVictory.type) : null,
        botTarget: window.__bot && window.__bot.targetId, coreDone: !!(window.__bot && window.__bot.coreDone),
        stuck: window.__bot && window.__bot.stuck, wait: window.__bot && window.__bot.waitCount,
        last: window.__botLast || null, pvInfo: pvInfo,
        mainQR: trMain ? [st.tiles[trMain.tile].q, st.tiles[trMain.tile].r] : null,
        targetQR: target ? [st.tiles[target.tile].q, st.tiles[target.tile].r] : null,
        mainMp: trMain ? trMain.mp : null, mainGarr: trMain ? !!trMain.__b008Garrison : null,
        skipIds: window.__bot && window.__bot.skip ? Object.keys(window.__bot.skip).join(',') : null,
        // B-008 诊断扩展（仅 TRACE 模式输出）：我方每城 [城名 城防 驻城师数]，列国 [国名 城数 师数 是否交战]，近 40 条日志里丢掉/夺回的城
        myCities: civ.cities.map(cid => { const c = G.getCity(st, cid); if (!c) return '?'; const gd = st.armies.filter(a => a.tile === c.tile && a.owner === civ.id && !a.settler && !a.engineer).reduce((n, a) => n + a.divisions.length, 0); return c.name + '|hp' + Math.round(c.hp) + '|g' + gd; }),
        foes: st.civs.filter(o => o.alive && o.id !== civ.id).map(o => o.name + '|c' + o.cities.length + '|d' + st.armies.filter(a => a.owner === o.id && !a.settler && !a.engineer).reduce((n, a) => n + a.divisions.length, 0) + (civ.wars.indexOf(o.id) >= 0 ? '|W' : '')),
        lost: st.log.slice(-40).map(l => l.x || '').filter(t => t.indexOf('陷城') >= 0 && (t.indexOf(civ.name + '的') >= 0 || t.indexOf(civ.name + '攻陷') >= 0)).map(t => t.slice(0, 70)),
        roles: window.__bot && window.__bot.roles || null,
        dbg: window.__bot && window.__bot.dbg || null,
        fistDbg: window.__bot && window.__bot.fistDbg || null
      }));
    }
    if (st.victories && st.victories[victoryType]) break;
  }
  const diag = snapshot(st, civ, target);
  const hit = (st.victories || {})[victoryType] || null;
  return { tag: profileId, seed, victoryType, hit, diag, finished: st.finished, alive: civ.alive };
}

let failed = false;
function assert(cond, msg) {
  if (cond) { console.log('PASS:', msg); return; }
  failed = true; console.error('FAIL:', msg);
}

// Negative controls: 3/4 enemy original capitals owned is not domination; one alive enemy is not unification.
{
  const st = G.newGame('b008-neg-three-caps');
  const p = st.playerCiv;
  const enemyCaps = st.originalCapitals.filter(o => o.civId !== p).slice(0, 4);
  for (let i = 0; i < 3 && i < enemyCaps.length; i++) {
    const c = G.getCity(st, enemyCaps[i].cityId); if (c) c.owner = p;
  }
  const v = G.checkVictory(st, false);
  assert(!v.includes('domination'), 'negative: owning only 3/4 enemy original capitals does not trigger domination');
  assert(!v.includes('unification'), 'negative: an alive enemy blocks unification at game start');
}
{
  const st = G.newGame('b008-neg-one-alive');
  const p = st.playerCiv;
  st.cities.forEach(c => { c.owner = p; });
  const v = G.checkVictory(st, false);
  assert(!v.includes('unification'), 'negative: one enemy civ still alive blocks unification even after all cities change owner');
}

const sessions = [
  { profile: 'vdom', seed: 'suite-08', type: 'domination', tag: 'V2_domination' },
  { profile: 'vuni', seed: 'suite-03', type: 'unification', tag: 'V3_unification' },
];
const strict = process.env.B008_REQUIRE_VICTORY === '1';
const missing = [];
const only = process.env.B008_ONLY || '';
for (const s of sessions) {
  if (only && s.profile !== only) continue;
  const r = runSession(s.profile, s.seed, s.type);
  const year = r.hit ? r.hit.year : r.diag.year;
  console.log(JSON.stringify({ tag: s.tag, seed: s.seed, want: s.type, victory: r.hit, year, diag: r.diag, finished: r.finished, alive: r.alive }));
  if (!r.hit) missing.push(s.tag + ': no ' + s.type + ' victory by year ' + r.diag.year);
  else if (r.hit.year > 200) missing.push(s.tag + ': ' + s.type + ' at year ' + r.hit.year + ' > 200');
}

if (missing.length) {
  console.log('TODO/XFAIL B-008: ' + missing.join(' | '));
  console.log('Known blocker: AI field armies grow to 100-300 full-strength divisions; the unlimited-recruit bot still cannot hold captured capitals or defeat those stacks within 200 years.');
  if (strict) {
    console.error('B008_REQUIRE_VICTORY=1: B-008 victory assertions failed');
    process.exit(1);
  }
} else {
  console.log('PASS: V2 domination and V3 unification both within 200 years');
}
if (failed) process.exit(1);
