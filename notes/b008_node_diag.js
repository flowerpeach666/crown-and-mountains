// B-008 read-only Node diagnostic.
// Loads the real game core and the exact PLAY_JS bot embedded in tests/play_074_victory.py,
// then runs the same 200-year V2/V3 sessions without a browser.
// Usage:
//   node notes/b008_node_diag.js vdom suite-08
//   node notes/b008_node_diag.js vuni suite-03
process.env.NODE_NO_WARNINGS = '1';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CORE = path.join(ROOT, 'js', 'core');
['rng.js', 'content.js', 'map.js', 'game.js', 'chronicle.js', 'ai.js'].forEach(f => require(path.join(CORE, f)));
const LC = globalThis.LC, G = LC.Game, C = LC.C, M = LC.Map;
globalThis.window = globalThis;

const RULER_CFG = {
  given: '照', gender: 'm', civ: 0,
  stats: { martial: 8, prowess: 7, intrigue: 7, stewardship: 8, charisma: 6 },
  posTraits: ['diligent', 'just'], negTraits: ['suspicious'],
};
const py = fs.readFileSync(path.join(ROOT, 'tests', 'play_074_victory.py'), 'utf8');
function loadProfile(id) {
  const line = py.split(/\r?\n/).find(l => l.trim().startsWith('"' + id + '": {') && l.includes('"base"'));
  if (!line) throw new Error('profile not found: ' + id);
  const body = line.slice(line.indexOf('{'), line.lastIndexOf('}') + 1);
  return JSON.parse(body.replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null'));
}
const PROFILES = { vdom: loadProfile('vdom'), vuni: loadProfile('vuni') };
const DEFAULT_SEED = { vdom: 'suite-08', vuni: 'suite-03' };
const profileId = process.argv[2] || 'vdom';
const seed = process.argv[3] || DEFAULT_SEED[profileId] || 'six-1';
const maxTurns = Number(process.env.B008_MAX_TURNS || 214);
const profile = PROFILES[profileId];
if (!profile) throw new Error('unknown profile: ' + profileId);
if (process.env.B008_MAXDIV) profile.maxDiv = Number(process.env.B008_MAXDIV);
if (process.env.B008_MAXCITIES) profile.maxCities = Number(process.env.B008_MAXCITIES);
if (process.env.B008_VUNI_CAPS === '1') profile.targetCapitals = true;
if (process.env.B008_ATTACK) profile.attackThreshold = Number(process.env.B008_ATTACK);
if (process.env.B008_HUB === '0') profile.hubRecruit = false;
if (process.env.B008_LIGHTCAV === '0') profile.lightCav = false;
if (process.env.B008_WARMIN) profile.warMinDiv = Number(process.env.B008_WARMIN);
if (process.env.B008_MINWAR) profile.minDivToWar = Number(process.env.B008_MINWAR);
if (process.env.B008_WARSTART) profile.warStartTurn = Number(process.env.B008_WARSTART);
if (process.env.B008_READYRATIO) profile.readyRatio = Number(process.env.B008_READYRATIO);
if (process.env.B008_GARRISON) profile.garrisonDiv = Number(process.env.B008_GARRISON);
if (process.env.B008_QUEUERECRUIT === '0') profile.queueRecruit = false;
if (process.env.B008_COREFIRST === '0') profile.coreFirst = false;

// Extract and install the same bot as tests/play_074_victory.py.
const m = py.match(/PLAY_JS = r"""([\s\S]*?)"""/);
if (!m) throw new Error('PLAY_JS not found');
let playJs = m[1];
if (process.env.B008_VARIANT === 'fix1') {
  function mustReplace(find, repl, label) {
    if (!playJs.includes(find)) throw new Error('variant patch miss: ' + label);
    playJs = playJs.replace(find, repl);
  }
  // 1) Do not require 75% of all divisions in one stack to march/attack.
  mustReplace('window.__armyReady = main.divisions.length >= (p.minDivToWar || 5) && main.divisions.length >= totalDiv * 0.75;',
    'window.__armyReady = main.divisions.length >= (p.minDivToWar || 5) && main.divisions.length >= totalDiv * 0.4;', 'ready ratio');
  mustReplace('if (!main.mp || main.mp <= 0 || !window.__armyReady) return;', 'if (!main.mp || main.mp <= 0) return;', 'ready movement gate');
  // 2) Pick the next city by real path cost rather than straight-line distance.
  mustReplace(`cands.sort(function (a, b) {
        if (p.targetCapitals) {
          var ca = caps.some(function (o) { return o.cityId === a.id; }) ? 0 : 1;
          var cb = caps.some(function (o) { return o.cityId === b.id; }) ? 0 : 1;
          if (ca !== cb) return ca - cb;
        }
        return M.tileDist(st, main.tile, a.tile) - M.tileDist(st, main.tile, b.tile);
      });
      for (var i = 0; i < cands.length; i++) {
        if (G.findPath(st, civ.id, main.tile, cands[i].tile, {})) { bot.targetId = cands[i].id; return cands[i]; }
      }`,
    `cands.forEach(function (c) { c.__b008Path = G.findPath(st, civ.id, main.tile, c.tile, {}); });
      cands = cands.filter(function (c) { return !!c.__b008Path; });
      cands.sort(function (a, b) {
        if (p.targetCapitals) {
          var ca = caps.some(function (o) { return o.cityId === a.id; }) ? 0 : 1;
          var cb = caps.some(function (o) { return o.cityId === b.id; }) ? 0 : 1;
          if (ca !== cb) return ca - cb;
        }
        return a.__b008Path.cost - b.__b008Path.cost;
      });
      for (var i = 0; i < cands.length; i++) {
        bot.targetId = cands[i].id; return cands[i];
      }`, 'path-cost target sort');
}
eval(playJs);

const st = G.newGame(seed);
const civ = st.civs[st.playerCiv];
const cr = G.applyCustomRuler(st, civ.id, Object.assign({ civ: st.playerCiv }, RULER_CFG));
if (!cr.ok) throw new Error('applyCustomRuler: ' + cr.msg);
LC.state = st;
window.__playSetup(profile);

// addLog trims st.log after 800 entries, so count every new entry as it appears.
const seenLogs = new WeakSet();
for (const l of st.log) seenLogs.add(l);
const cum = { captures: 0, sieges: 0, battles: 0, playerSieges: 0, playerCaptures: 0, aiSiegesOnPlayer: 0, playerDeclares: 0, firstPlayerDeclare: null };
function consumeLogs() {
  for (const l of st.log) {
    if (seenLogs.has(l)) continue;
    seenLogs.add(l);
    const x = l.x || '';
    if (/【陷城】/.test(x)) cum.captures++;
    if (/【攻城】/.test(x)) cum.sieges++;
    if (/【野战】/.test(x)) cum.battles++;
    if (x.indexOf('【攻城】' + civ.name + '（') === 0) cum.playerSieges++;
    if (x.indexOf('【陷城】' + civ.name + '攻陷') === 0) cum.playerCaptures++;
    if (x.indexOf('【攻城】') === 0 && x.indexOf('强攻' + civ.name + '的') >= 0 && x.indexOf('【攻城】' + civ.name + '（') !== 0) cum.aiSiegesOnPlayer++;
    const dm = x.match(/^【宣战】(.+?)向(.+?)宣战/);
    if (dm && dm[1] === civ.name) {
      cum.playerDeclares++;
      if (!cum.firstPlayerDeclare) cum.firstPlayerDeclare = { year: l.t, target: dm[2] };
    }
  }
}

// Same modal responses as run_session/handle_modals for vdom/vuni.
const stats = { wars: {}, peaceRejected: 0, tributeRejected: 0, levies: 0, events: 0, choices: 0 };
function handleModals() {
  for (let guard = 0; guard < 80; guard++) {
    let changed = false;
    if (st.pendingEraChoice && st.pendingEraChoice.options) {
      const pe = st.pendingEraChoice.options;
      G.resolveEraChoice(st, pe.traits[0], pe.spirits[0]);
      stats.choices++; changed = true;
    }
    if (st.pendingEvent) {
      const idx = window.__bestEventChoice ? window.__bestEventChoice() : 0;
      G.resolveEventChoice(st, civ, idx);
      stats.events++; changed = true;
    }
    if (st.warAlerts && st.warAlerts.length) {
      st.warAlerts.shift();
      if (civ.gold >= 60) {
        const r = G.emergencyLevy(st, civ);
        if (r && r.ok) stats.levies++;
      }
      changed = true;
    }
    while (st.tributeDemands && st.tributeDemands.length) {
      const d = st.tributeDemands[0];
      G.answerTribute(st, d.from, false);
      stats.tributeRejected++; changed = true;
    }
    while (st.peaceOffers && st.peaceOffers.length) {
      const o = st.peaceOffers[0];
      G.answerPeaceOffer(st, o.civ, false);
      stats.peaceRejected++; changed = true;
    }
    if (!changed) break;
  }
}
function standing() {
  return st.armies.filter(a => a.owner === civ.id && !a.settler && !a.engineer && a.divisions.length > 0);
}
function snapshot() {
  const armies = standing().sort((a, b) => b.divisions.length - a.divisions.length);
  const main = armies[0];
  const bot = window.__bot || {};
  const tg = bot.targetId ? G.getCity(st, bot.targetId) : null;
  const caps = st.originalCapitals || [];
  const mine = caps.filter(o => { const c = G.getCity(st, o.cityId); return c && c.owner === civ.id; });
  const othersOwned = caps.filter(o => { const c = G.getCity(st, o.cityId); return c && o.civId !== civ.id && c.owner === civ.id; });
  const capState = caps.map(o => {
    const c = G.getCity(st, o.cityId);
    const oc = c ? G.getCiv(st, c.owner) : null;
    return o.name + ':' + (c ? (c.owner === civ.id ? 'MINE' : (oc ? oc.name : '?')) + '(' + Math.round(c.hp) + '/' + c.maxHp + ')' : 'GONE');
  });
  const pathToTarget = (main && tg) ? G.findPath(st, civ.id, main.tile, tg.tile, {}) : null;
  const enemyCities = (st.cities || []).filter(c => c && c.owner !== civ.id && civ.wars && civ.wars.indexOf(c.owner) >= 0);
  const enemyReachable = main ? enemyCities.filter(c => !!G.findPath(st, civ.id, main.tile, c.tile, {})).length : 0;
  const enemyReachableStep = main ? enemyCities.filter(c => !!G.findPath(st, civ.id, main.tile, c.tile, { maxStep: main.mp })).length : 0;
  const enemyArmyReachable = main ? st.armies.filter(a => a.owner !== civ.id && a.divisions.length && G.findPath(st, civ.id, main.tile, a.tile, {})).length : 0;
  return {
    turn: st.turn, year: st.year, cities: civ.cities.length, div: armies.reduce((n, a) => n + a.divisions.length, 0),
    coreDone: !!(window.__bot && window.__bot.coreDone),
    coreCities: (function () {
      const bs = ['granary', 'workshop', 'market', 'barracks', 'walls'];
      const cs = civ.cities.map(id => G.getCity(st, id)).filter(c => c && c.kind !== 'town');
      return { total: cs.length, full: cs.filter(c => bs.every(b => c.buildings.indexOf(b) >= 0)).length };
    })(),
    armies: armies.length, mainDiv: main ? main.divisions.length : 0, mainMp: main ? main.mp : null,
    mainTile: main ? main.tile : null, target: tg ? tg.name : null,
    tdist: (main && tg) ? M.tileDist(st, main.tile, tg.tile) : null,
    targetOwner: tg ? (G.getCiv(st, tg.owner) || {}).name || null : null,
    targetHp: tg ? Math.round(tg.hp) + '/' + tg.maxHp : null,
    pathCost: pathToTarget ? Math.round(pathToTarget.cost * 10) / 10 : null,
    stepCost: (main && tg && main.tile !== tg.tile) ? (function () {
      const p = pathToTarget;
      if (!p || p.path.length < 2) return null;
      const c = G.stepMoveCost(st, p.path[0], p.path[1], civ.id, !!main.fleet);
      return isFinite(c) ? c : null;
    })() : null,
    enemyCities: enemyCities.length,
    enemyReachable: enemyReachable,
    enemyReachableStep: enemyReachableStep,
    enemyArmyReachable: enemyArmyReachable,
    mainNeighbors: main ? M.neighborsOfTile(st, main.tile).map(v => {
      const t = st.tiles[v];
      const here = st.armies.filter(a => a.tile === v).map(a => (a.owner === -1 ? 'bandit' : (G.getCiv(st, a.owner) || {}).name) + ':' + a.divisions.length);
      const c = G.cityCenterAt(st, v);
      return v + ':' + t.terrain + (t.feature ? '/' + t.feature : '') + ':o' + t.owner + (c ? ':city' + c.name : '') + (here.length ? ':army' + here.join(',') : '');
    }) : null,
    armiesAll: st.armies.filter(a => a.divisions.length || a.settler || a.engineer).slice(0, 30).map(a => ({
      id: a.id, owner: a.owner, tile: a.tile, div: a.divisions.length, settler: !!a.settler, engineer: !!a.engineer, garrison: !!a.__b008Garrison,
    })),
    mainPower: main ? Math.round(G.armyPower(st, main, 'atk')) : null,
    topEnemyArmies: st.armies.filter(a => a.owner >= 0 && a.owner !== civ.id && a.divisions.length).sort((a, b) => b.divisions.length - a.divisions.length).slice(0, 5).map(a => ({
      owner: (G.getCiv(st, a.owner) || {}).name || a.owner, tile: a.tile, div: a.divisions.length,
      atk: Math.round(G.armyPower(st, a, 'atk')), def: Math.round(G.armyPower(st, a, 'def')),
      avgStr: Math.round(a.divisions.reduce((n, d) => n + (d.strength || 0), 0) / Math.max(1, a.divisions.length)),
    })),
    divisionsByArmy: armies.slice(0, 6).map(a => a.divisions.length),
    techs: (civ.techs || []).slice(),
    focus: civ.focus || null,
    mainCavShare: main ? Math.round((G.cavShareOf ? G.cavShareOf(st, main) : 0) * 100) / 100 : null,
    templates: civ.templates.map(id => {
      const t = st.templates[id];
      if (!t) return id;
      const d = LC.deriveTemplate(t.comp);
      return t.name + '(mv' + d.move + ',cav' + (t.comp.cavalry || 0) + ')';
    }),
    wars: (civ.wars || []).slice(), capsMine: mine.length, capsOwned: othersOwned.length, capState,
    ready: !!window.__armyReady, bot: { targetId: bot.targetId || null, stuck: bot.stuck || 0, skip: bot.skip || {} },
    last: window.__botLast || null, gold: Math.round(civ.gold), manpower: Math.round(civ.manpower),
    alive: st.civs.filter(c => c.alive).map(c => c.name),
    victory: Object.keys(st.victories || {}),
  };
}
function digest() {
  return Object.assign({}, cum);
}

handleModals();
consumeLogs();
const milestones = [];
const lastKinds = {};
let firstWarYear = null;
let firstAttackAttemptTurn = null, firstAttackAttempt = null;
const siegeYears = [], captureYears = [];
for (let it = 0; it < maxTurns && civ.alive && !st.finished; it++) {
  handleModals();
  if (civ.wars.length && firstWarYear === null) firstWarYear = st.year;
  const pre = digest();
  window.__playTurn();
  handleModals();
  consumeLogs();
  const res = G.endTurn(st);
  handleModals();
  consumeLogs();
  const after = digest();
  if (after.playerSieges > pre.playerSieges) {
    if (firstAttackAttemptTurn === null) {
      firstAttackAttemptTurn = st.turn;
      firstAttackAttempt = { year: st.year, ...snapshot() };
    }
    siegeYears.push(st.year);
  }
  if (after.playerCaptures > pre.playerCaptures) captureYears.push(st.year);
  const lk = (window.__botLast && window.__botLast.kind) || 'none';
  lastKinds[lk] = (lastKinds[lk] || 0) + 1;
  if (st.year % 5 === 0 || [2, 20, 40, 60, 80, 100, 120, 140, 160, 180, 201].includes(st.year) || !civ.alive || st.finished) {
    const s = snapshot();
    s.captures = after.captures; s.sieges = after.sieges; s.battles = after.battles;
    milestones.push(s);
    console.log('M', JSON.stringify(s));
  }
  if (!res || res.ok === false) { console.log('ENDTURN_FAIL', res); break; }
}
handleModals();
const finalSnap = snapshot();
finalSnap.digest = digest();
finalSnap.lastKinds = lastKinds;
finalSnap.firstWarYear = firstWarYear;
finalSnap.firstAttackAttemptTurn = firstAttackAttemptTurn;
finalSnap.firstAttackAttempt = firstAttackAttempt;
finalSnap.siegeYears = siegeYears;
finalSnap.captureYears = captureYears;
finalSnap.stats = stats;
finalSnap.finished = st.finished;
finalSnap.alive = civ.alive;
finalSnap.rank = G.evaluate(st).rows.findIndex(r => r.civId === civ.id) + 1;
finalSnap.score = G.evaluate(st).rows.find(r => r.civId === civ.id).score;
console.log('FINAL ' + JSON.stringify(finalSnap));
