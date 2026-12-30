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
