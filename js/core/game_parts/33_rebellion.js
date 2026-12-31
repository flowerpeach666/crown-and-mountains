  // ---------- 0.9.x 内政深化：省民怨 → 叛乱 ----------
  // 岁末调用（processProvinces 之后）：每省每年判定一次。省上没有独立人口字段，
  // 省人口按省内归本国的城池 pop 合计，减员逐城扣（每城最低 1）。
  // 触发：unrest >= 70；p = min(0.25, (unrest - 65) * 0.012)，即 70 → 6%、90 → 25%。
  function processProvinceRebellion(st) {
    ensureProvinceState(st);
    var triggered = [];
    (st.provinces || []).forEach(function (p) {
      var civ = getCiv(st, p.owner); if (!civ || !civ.alive) return;
      var unrest = (typeof p.unrest === 'number' && isFinite(p.unrest)) ? p.unrest : 0;
      if (unrest < 70) return;
      var prob = Math.min(0.25, (unrest - 65) * 0.012);
      if (!(prob > 0) || !R.chance(st, prob)) return;

      // 稳定 -5（0..100）
      civ.stability = R.clamp((civ.stability || 0) - 5, 0, 100);

      // 省人口 -5%（至少 -1）：按省内归本国的城池逐城减，优先扣人口最多的城，每城最低留 1
      var cities = (p.cityIds || []).map(function (cid) { return getCity(st, cid); })
        .filter(function (c) { return c && c.owner === p.owner && c.pop > 1; });
      var totalPop = 0; cities.forEach(function (c) { totalPop += c.pop; });
      var popLoss = 0;
      if (totalPop > 0) {
        var want = Math.max(1, Math.round(totalPop * 0.05));
        cities.sort(function (a, b) { return b.pop - a.pop; });
        for (var i = 0; i < cities.length && popLoss < want; i++) {
          var c2 = cities[i];
          var take = Math.min(c2.pop - 1, want - popLoss);
          if (take <= 0) continue;
          c2.pop -= take; popLoss += take;
          c2.maxHp = Math.max(60, (c2.maxHp || 100) - 10 * take);
          if (c2.hp > c2.maxHp) c2.hp = c2.maxHp;
        }
      }

      // 国库扣 10%
      var goldLoss = Math.round((civ.gold || 0) * 0.10);
      if (goldLoss > 0) civ.gold = Math.max(0, (civ.gold || 0) - goldLoss);

      // 民怨 -25；计数
      p.unrest = R.clamp(unrest - 25, 0, 100);
      civ.rebellions = (civ.rebellions || 0) + 1;

      var msg = '【叛乱】' + p.name + ' 民变四起，稳定 -5、人口 -' + popLoss + '、国库损 ' + goldLoss + ' 金，民怨稍缓。';
      addLog(st, 'war', msg, civ.id);
      if (p.owner === st.playerCiv) notify(st, civ.id, p.name + ' 民变四起！稳定 -5、人口 -' + popLoss + '、国库损 ' + goldLoss + ' 金。');
      triggered.push(p.id);
    });
    return triggered;
  }
