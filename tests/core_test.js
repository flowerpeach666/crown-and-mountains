/* 核心逻辑自动推演测试：不依赖浏览器 */
const path = require('path');
const J = p => require(path.join(__dirname, '..', 'js', 'core', p));
J('rng.js'); J('content.js'); J('map.js'); J('game.js'); J('chronicle.js'); J('ai.js');
const LC = globalThis.LC, G = LC.Game, C = LC.C, M = LC.Map, R = LC.Rng;

function assert(cond, msg) { if (!cond) throw new Error('ASSERT: ' + msg); }

function validate(st) {
  for (const civ of st.civs) {
    if (!civ.alive) continue;
    assert(civ.gold >= -1e-6, 'gold<0 civ ' + civ.id + ' ' + civ.gold);
    assert(civ.manpower >= -1e-6 && civ.manpower <= 9999.01, 'manpower range');
    assert(civ.stability >= 0 && civ.stability <= 100, 'stability range ' + civ.stability);
    const ruler = G.getRuler(st, civ);
    assert(ruler && ruler.alive, 'ruler alive civ ' + civ.id);
    assert(civ.cities.length > 0, 'civ has city ' + civ.id);
    assert(civ.capitalCityId && G.getCity(st, civ.capitalCityId) && G.getCity(st, civ.capitalCityId).owner === civ.id, 'capital valid civ ' + civ.id);
    civ.cities.forEach(cid => {
      const c = G.getCity(st, cid);
      assert(c && c.owner === civ.id, 'city owner ' + cid);
      for (const ti of c.tiles) {
        const t = st.tiles[ti];
        assert(t.cityId === c.id && t.owner === civ.id, 'tile owner matches city ' + cid);
      }
      assert(st.tiles[c.tile].cityId === c.id, 'center tile cityId');
      for (const q of c.queue) {
        assert(q.cost > 0, 'queue cost');
        if (q.kind === 'division') { assert(st.templates[q.tplId], 'queue template exists'); }
      }
      c.buildings.forEach(b => assert(C.BUILDING_BY_ID[b], 'building valid'));
    });
    assert(civ.wars.every(w => w >= 0 && w < st.civs.length && w !== civ.id), 'wars valid');
  }
  const seenIds = new Set();
  for (const a of st.armies) {
    assert(M.inBounds(st, st.tiles[a.tile].q, st.tiles[a.tile].r), 'army tile in bounds');
    assert(!seenIds.has(a.id), 'dup army id'); seenIds.add(a.id);
    a.divisions.forEach(d => {
      assert(st.templates[d.tpl], 'division template exists ' + d.tpl);
      assert(d.strength > 0 && d.strength <= 100.0001, 'division strength ' + d.strength);
    });
    if (a.leaderId) {
      const ch = st.chars[a.leaderId];
      assert(ch && ch.alive && ch.armyId === a.id, 'army leader consistent');
    }
  }
  // 同格最多一支非拓荒队（按势力）
  const occ = {};
  for (const a of st.armies) {
    if (a.settler) continue;
    const key = a.tile + ':' + a.owner;
    assert(!occ[key], 'two non-settler armies same tile/owner ' + key);
    occ[key] = a.id;
  }
  // 城市间距
  for (let i = 0; i < st.cities.length; i++) for (let j = i + 1; j < st.cities.length; j++) {
    const d = M.tileDist(st, st.cities[i].tile, st.cities[j].tile);
    assert(d >= 3, 'cities too close: ' + st.cities[i].name + ' / ' + st.cities[j].name + ' d=' + d);
  }
}

function playerAct(st) {
  const civ = st.civs[st.playerCiv];
  if (!civ || !civ.alive) return;
  if (!civ.focus) {
    for (const b of C.FOCUS_BRANCHES) for (const n of b.nodes) {
      if (G.focusState(st, civ, n) === 'available') { G.startFocus(st, civ, n.id); break; }
    }
  }
  if (!civ.research) {
    const t = C.TECHS.find(t => G.techAvailable(civ, t));
    if (t) G.startResearch(st, civ, t.id);
  }
  // 偶尔宣战
  if (st.turn === 6 || st.turn === 14 || st.turn === 24) {
    if (civ.wars.length < 2) {
      const targets = st.civs.filter(c => c.alive && c.id !== civ.id && civ.wars.indexOf(c.id) < 0);
      if (targets.length) G.declareWar(st, civ.id, R.pick(st, targets).id);
    }
  }
  // 城：队列空则按简单规则加项目
  civ.cities.forEach(cid => {
    const city = G.getCity(st, cid); if (!city || city.queue.length > 0) return;
    const missing = C.BUILDINGS.filter(b => city.buildings.indexOf(b.id) < 0 && (!b.req || civ.techs.includes(b.req)));
    if (city.pop >= 4 && civ.gold >= 40 && civ.cities.length < 5 && R.chance(st, 0.3)) { G.queueSettler(st, civ, cid); return; }
    if (missing.length && R.chance(st, 0.7)) { G.queueBuilding(st, civ, cid, R.pick(st, missing).id); return; }
    const tpls = civ.templates.map(id => st.templates[id]).filter(t => t && G.templateAvailable(st, civ, t));
    if (tpls.length) {
      const t = R.pick(st, tpls);
      G.queueDivision(st, civ, cid, t.id);
    }
  });
  // 军队随机行动（偏好攻击）
  st.armies.filter(a => a.owner === civ.id).forEach(a => {
    if (a.mp <= 0) return;
    const reach = G.reachableTiles(st, civ.id, a);
    const keys = Object.keys(reach);
    if (!keys.length) return;
    const attackKeys = keys.filter(k => reach[k].attack);
    const target = attackKeys.length && R.chance(st, 0.8) ? R.pick(st, attackKeys) : R.pick(st, keys);
    if (!a.settler || G.canFoundCity(st, civ.id, Number(target))) {
      G.moveArmy(st, civ.id, a.id, Number(target));
    } else {
      G.moveArmy(st, civ.id, a.id, Number(target));
    }
  });
  // 拓荒队自动建城
  st.armies.filter(a => a.owner === civ.id && a.settler).forEach(a => {
    if (G.canFoundCity(st, civ.id, a.tile)) G.foundCity(st, civ, a);
  });
}

function playSeed(seed, turns, verbose) {
  const st = G.newGame(seed);
  validate(st);
  let events = 0, battles = 0;
  for (let t = 0; t < turns; t++) {
    if (st.finished) break;
    const player = st.civs[st.playerCiv];
    if (!player.alive) break;
    playerAct(st);
    const res = G.endTurn(st);
    if (!res.ok) { throw new Error('endTurn failed: ' + res.msg); }
    while (st.pendingEvent) {
      const ev = C.EVENT_BY_ID[st.pendingEvent];
      const idx = R.randInt(st, ev.choices.length);
      G.resolveEventChoice(st, st.civs[st.playerCiv], idx);
      events++;
    }
    validate(st);
  }
  if (verbose) {
    const rows = G.evaluate(st).rows;
    console.log(seed, 'turn', st.turn, 'finished', st.finished, 'civs alive', st.civs.filter(c => c.alive).length, 'armies', st.armies.length, 'cities', st.cities.length, 'events', events);
    console.log(rows.map(r => `${r.name}${r.alive ? '' : '(亡)'} score=${r.score} cities=${r.cities} pop=${r.pop} tech=${r.techs} focus=${r.focuses} pre=${r.prestige}`).join(' | '));
    for (const c of st.civs) if (c.alive) console.log('  ', c.name, 'gold', Math.round(c.gold), 'mp', Math.round(c.manpower), 'stab', Math.round(c.stability), 'wars', c.wars.join(','), 'armies', st.armies.filter(a => a.owner === c.id).length, 'tpl', c.templates.length, 'prisoners', c.prisoners.length);
  }
  return st;
}

const t0 = Date.now();
// 地图分布
let ratios = [];
for (let i = 1; i <= 30; i++) {
  const st = G.newGame('t' + i);
  validate(st);
  ratios.push(st.mainTiles.length / st.tiles.length);
  assert(st.civs.length === 5, '5 civs');
}
console.log('30 seeds generated, avg main land', (ratios.reduce((a, b) => a + b, 0) / ratios.length).toFixed(3), 'ms', Date.now() - t0);

const seeds = process.argv[2] ? [process.argv[2]] : ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'eta', 'theta', 'iota', 'kappa'];
for (const seed of seeds) playSeed(seed, C.MAX_TURNS + 2, true);
console.log('core tests done in', Date.now() - t0, 'ms');
