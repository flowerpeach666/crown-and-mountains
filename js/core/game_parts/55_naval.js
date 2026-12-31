  // ---------- 1.0 海权 / 水师：岁末海战 ----------
  // 水师在代码里的实际表示：
  //   军团对象 a.fleet === true（布尔，不是字段），兵种单位存在 a.divisions = [{ tpl: 模板id, strength: 0~100 }]，
  //   模板 comp 里以 warship / transport 计艘数（civ.navalTpl.war / civ.navalTpl.transport 两套水师编制）。
  //   civ.navy 只是「累计造船数」，只进沿岸战力/城防加成，并不代表任何一支舰队的位置或兵力。
  // 海战只打水师军团：水师出现在海岸/海洋/河流格，按格距 <= 1（相邻或同格）判定会战。
  var NAVAL_UNIT_ORDER = ['warship', 'transport'];

  function isNavalFleet(st, a) {
    return !!(a && a.fleet && a.owner >= 0 && a.divisions && a.divisions.length > 0);
  }
  // 单支水师的海战战力：逐队按舰种 atk 求和（strength/100 折算；战船 22、运输船 2），再乘组织度系数 0.75~1.0
  function fleetNavalPower(st, fleet) {
    if (!isNavalFleet(st, fleet)) return 0;
    var base = 0;
    fleet.divisions.forEach(function (d) {
      var tpl = getTemplate(st, d.tpl); if (!tpl || !tpl.comp) return;
      var f = Math.max(0, d.strength === undefined ? 100 : d.strength) / 100;
      NAVAL_UNIT_ORDER.forEach(function (u) {
        var n = tpl.comp[u] || 0; if (!n) return;
        var ut = C.UNIT_TYPES[u]; if (!ut) return;
        base += (ut.atk || 0) * n * f;
      });
    });
    var org = (typeof fleet.org === 'number') ? Math.max(0, Math.min(100, fleet.org)) : 100;
    return base * (0.75 + 0.25 * org / 100);
  }
  // 某国水师总战力（G.navalPower）：civ 可传国家对象或 id；只汇总 a.fleet 军团的舰队战力
  function navalPower(st, civ) {
    if (!st || !st.armies) return 0;
    var id = (civ && typeof civ === 'object') ? civ.id : civ;
    if (id === null || id === undefined) return 0;
    var p = 0;
    st.armies.forEach(function (a) { if (a && a.owner === id && a.fleet) p += fleetNavalPower(st, a); });
    return Math.round(p * 10) / 10;
  }
  // 从编队尾部撤掉 n 队（strength 归一后的整队损失），返回真实损失队数
  function navalLoss(fleet, n) {
    if (!fleet || !fleet.divisions || n <= 0) return 0;
    var k = Math.min(n, fleet.divisions.length);
    if (k <= 0) return 0;
    fleet.divisions.splice(fleet.divisions.length - k, k);
    return k;
  }
  // 岁末海战：每一对「交战国（isWar）且格距 <= 1」的水师军团各打一场；每次调用每对只结算一次。
  // 胜者威望 +3；败者损失 30%~50% 的水师编队（至少 1 队），编队归零且无载军则 removeArmy；
  // 战力差 <= 5% 判平局，双方各损 10%（向下取整）。随机只走 R.rand(st)（state.rng），可复现。
  // 返回逐场结果数组：[{ aId,bId,aOwner,bOwner,aPower,bPower,winner,loserId,aLoss,bLoss,removed,draw,sunk,msg,tileA,tileB }]
  function resolveNavalBattles(st) {
    var out = [];
    if (!st || !st.armies) return out;
    var fleets = st.armies.filter(function (a) { return isNavalFleet(st, a) && fleetNavalPower(st, a) > 0; });
    for (var i = 0; i < fleets.length; i++) {
      var A = fleets[i];
      for (var j = i + 1; j < fleets.length; j++) {
        var B = fleets[j];
        if (A.owner === B.owner) continue;
        if (!getArmy(st, A.id) || !getArmy(st, B.id)) continue;
        if (!A.divisions.length || !B.divisions.length) continue;
        if (!isWar(st, A.owner, B.owner)) continue;
        if (M.tileDist(st, A.tile, B.tile) > 1) continue;
        var ca = getCiv(st, A.owner), cb = getCiv(st, B.owner);
        if (!ca || !cb) continue;

        // 战力 = 舰队编队战力 × 战场随机（0.85~1.15）
        var pA = fleetNavalPower(st, A) * (0.85 + R.rand(st) * 0.30);
        var pB = fleetNavalPower(st, B) * (0.85 + R.rand(st) * 0.30);
        var hi = Math.max(pA, pB), diff = Math.abs(pA - pB);
        var rec = {
          aId: A.id, bId: B.id, aOwner: A.owner, bOwner: B.owner,
          aPower: Math.round(pA * 10) / 10, bPower: Math.round(pB * 10) / 10,
          winner: null, loserId: null, aLoss: 0, bLoss: 0, removed: [], draw: false, sunk: false, msg: '',
          tileA: A.tile, tileB: B.tile
        };

        if (hi > 0 && diff <= hi * 0.05) {
          // 势均力敌：平局，双方各损 10%
          rec.draw = true;
          rec.aLoss = navalLoss(A, Math.floor(A.divisions.length * 0.10));
          rec.bLoss = navalLoss(B, Math.floor(B.divisions.length * 0.10));
          if (A.divisions.length === 0 && !A.cargo) { removeArmy(st, A); rec.removed.push(A.id); }
          if (getArmy(st, B.id) && B.divisions.length === 0 && !B.cargo) { removeArmy(st, B); rec.removed.push(B.id); }
          rec.msg = '【海战】' + ca.name + ' 与 ' + cb.name + ' 水师会战于海上，势均力敌，未分胜负。';
          addLog(st, 'war', rec.msg, null);
          notify(st, A.owner, rec.msg);
          notify(st, B.owner, rec.msg);
        } else {
          var aWins = pA >= pB;
          var win = aWins ? A : B, lose = aWins ? B : A;
          var cw = aWins ? ca : cb, cl = aWins ? cb : ca;
          rec.winner = cw.id; rec.loserId = lose.id;
          var frac = 0.30 + R.rand(st) * 0.20; // 败者损失 30%~50%
          var real = navalLoss(lose, Math.max(1, Math.round(lose.divisions.length * frac)));
          if (aWins) rec.bLoss = real; else rec.aLoss = real;
          if (lose.divisions.length === 0 && !lose.cargo) { removeArmy(st, lose); rec.sunk = true; rec.removed.push(lose.id); }
          cw.prestige = (cw.prestige || 0) + 3; // 海战得胜：威望 +3
          rec.msg = '【海战】' + ca.name + ' 与 ' + cb.name + ' 水师会战于海上，' + cw.name + ' 得胜。';
          addLog(st, 'war', rec.msg, cw.id);
          notify(st, cw.id, rec.msg);
          notify(st, cl.id, rec.msg);
        }
        out.push(rec);
      }
    }
    return out;
  }
