  // ---------- 1.0 附庸与朝贡 · 多条款和约 ----------
  // 状态约定：vassal.overlord = 宗主国 id（数字）；overlord.vassals = [附庸国 id]（去重维护）
  function ensureVassalList(civ) {
    if (!civ) return [];
    if (!Array.isArray(civ.vassals)) civ.vassals = [];
    return civ.vassals;
  }
  // a 是否为 b 的附庸
  function isVassalOf(st, a, b) {
    var ca = getCiv(st, a);
    if (!ca || ca.overlord === null || ca.overlord === undefined) return false;
    return Number(ca.overlord) === Number(b);
  }
  // civId 的宗主国（无则 null）
  function vassalOf(st, civId) {
    var c = getCiv(st, civId);
    if (!c || c.overlord === null || c.overlord === undefined) return null;
    return getCiv(st, c.overlord) || null;
  }
  // 实际扶为附庸：写 overlord/vassals/双向关系并记【附庸】日志（停战由调用方负责）
  function installVassal(st, overlord, target) {
    target.overlord = overlord.id;
    var vs = ensureVassalList(overlord);
    if (vs.indexOf(target.id) < 0) vs.push(target.id);
    target.rel = target.rel || {};
    overlord.rel = overlord.rel || {};
    if ((target.rel[overlord.id] || 0) < 60) target.rel[overlord.id] = 60;
    if ((overlord.rel[target.id] || 0) < 40) overlord.rel[target.id] = 40;
    addLog(st, 'diplo', '【附庸】' + target.name + '向' + overlord.name + '称臣纳贡，两国罢兵。', overlord.id);
    notify(st, overlord.id, target.name + '向我国称臣纳贡，两国罢兵。');
    notify(st, target.id, '我国已向' + overlord.name + '称臣纳贡，两国罢兵。');
  }
  // 招附庸：须在交战中；门槛：军力≥对方 1.8 倍，或对方仅余 ≤1 城，或对方稳定 <20 且军力≥1.3 倍
  function tryVassalize(st, overlordId, targetId) {
    var overlord = getCiv(st, overlordId), target = getCiv(st, targetId);
    if (!overlord || !target || !overlord.alive || !target.alive) return { ok: false, msg: '对象不存在' };
    if (overlord.id === target.id) return { ok: false, msg: '不可自附' };
    if (target.overlord !== null && target.overlord !== undefined) {
      var oldO = getCiv(st, target.overlord);
      return { ok: false, msg: target.name + '已向' + (oldO ? oldO.name : '他国') + '称臣，不可再招' };
    }
    if (!isWar(st, overlordId, targetId)) return { ok: false, msg: '与' + target.name + '并未交战，无从迫其称臣' };
    var myP = civMilitaryPower(st, overlord), theirP = civMilitaryPower(st, target);
    var adv = myP / Math.max(1, theirP);
    var fewCities = (target.cities || []).length <= 1 && adv >= 1.3;
    var unstable = (target.stability || 0) < 20 && adv >= 1.3;
    if (!(adv >= 1.8 || fewCities || unstable)) {
      return { ok: false, msg: '对方不愿称臣（须军力≥其 1.8 倍，或其仅余 1 城且军力≥1.3 倍，或其稳定<20 且军力≥1.3 倍，当前 ' + adv.toFixed(2) + ' 倍）' };
    }
    setPeace(st, overlordId, targetId);
    installVassal(st, overlord, target);
    return { ok: true, msg: target.name + '向我国称臣纳贡，已为附庸，两国罢兵。' };
  }
  // 岁末朝贡：附庸每年纳 gold 的 8%（gold≥12 时至少 1 金）给宗主；已亡附庸从名单移除
  function processVassalTribute(st) {
    var paid = 0, total = 0;
    if (!st || !st.civs) return { paid: 0, total: 0 };
    st.civs.forEach(function (civ) {
      if (!civ || civ.overlord === null || civ.overlord === undefined) return;
      var overlord = getCiv(st, civ.overlord);
      if (!overlord) { civ.overlord = null; return; }
      if (!civ.alive) {
        if (Array.isArray(overlord.vassals)) overlord.vassals = overlord.vassals.filter(function (x) { return x !== civ.id; });
        civ.overlord = null;
        return;
      }
      if (!overlord.alive) return;
      if (isWar(st, civ.id, overlord.id)) return;
      var gold = Math.max(0, civ.gold || 0);
      var tribute = Math.floor(gold * 0.08);
      if (tribute < 1 && gold >= 12) tribute = 1;
      if (tribute > gold) tribute = gold;
      if (tribute <= 0) return;
      civ.gold = gold - tribute;
      overlord.gold = (overlord.gold || 0) + tribute;
      civ.tributePaidTotal = (civ.tributePaidTotal || 0) + tribute;
      var msg = '【朝贡】' + civ.name + '向' + overlord.name + '纳贡 ' + tribute + ' 金。';
      addLog(st, 'diplo', msg, overlord.id);
      notify(st, overlord.id, msg);
      notify(st, civ.id, '【朝贡】我国向' + overlord.name + '纳贡 ' + tribute + ' 金。');
      paid++; total += tribute;
    });
    return { paid: paid, total: total };
  }
  // 多条款和约：先以战线为界割城停战，再按 opts 追加赔款 / 附庸
  function tryGrandPeace(st, civId, targetId, armyIds, opts) {
    var civ = getCiv(st, civId), target = getCiv(st, targetId);
    var res = tryFrontierPeace(st, civId, targetId, armyIds);
    if (!res || !res.ok) return { ok: false, msg: (res && res.msg) || '和约未能达成', cities: [], indemnity: 0 };
    opts = opts || {};
    var amount = 0;
    if (opts.indemnity && target && target.alive && (target.gold || 0) >= 5) {
      amount = Math.min(300, Math.max(5, Math.round(((target.gold || 0) * 0.25 + 10) / 5) * 5));
      if (amount > (target.gold || 0)) amount = Math.floor(target.gold || 0);
      if (amount > 0) {
        target.gold = (target.gold || 0) - amount;
        civ.gold = (civ.gold || 0) + amount;
        addLog(st, 'diplo', '【和约】' + target.name + '另向' + civ.name + '赔款 ' + amount + ' 金。', civId);
        notify(st, civId, '和约另获' + target.name + '赔款 ' + amount + ' 金。');
      }
    }
    var madeVassal = false;
    if (opts.vassalize && target && target.alive && (target.overlord === null || target.overlord === undefined)) {
      var adv = civMilitaryPower(st, civ) / Math.max(1, civMilitaryPower(st, target));
      if (adv >= 1.8) { installVassal(st, civ, target); madeVassal = true; }
    }
    var msg = res.msg || '和约已成';
    if (amount > 0) msg += '（另赔款 ' + amount + ' 金）';
    if (madeVassal) msg += '（' + target.name + '称臣纳贡）';
    return { ok: true, msg: msg, cities: res.cities, indemnity: amount };
  }
