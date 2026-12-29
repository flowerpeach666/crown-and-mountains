  // ---------- 角色处理 ----------
  function unassignChar(st, ch) {
    if (ch.armyId) {
      var a = getArmy(st, ch.armyId);
      if (a && a.leaderId === ch.id) a.leaderId = null;
      ch.armyId = null;
    }
    if (ch.office) {
      ch.office = null;
    }
    if (ch.governs) {
      var gc = getCity(st, ch.governs);
      if (gc && gc.governorId === ch.id) gc.governorId = null;
      ch.governs = null;
    }
    if (ch.governsProv) {
      var pv = getProvince(st, ch.governsProv);
      if (pv && pv.governorId === ch.id) pv.governorId = null;
      ch.governsProv = null;
    }
    if (ch.task) ch.task = null;
  }
  function assignChar(st, civ, charId, assignment) {
    var ch = getChar(st, charId);
    if (!ch || !ch.alive || ch.civId !== civ.id) return { ok: false, msg: '此人不在朝中' };
    if (ch.prisonerOf) return { ok: false, msg: '此人正在他国为囚' };
    if (ch.consort || ch.retired) return { ok: false, msg: '此人不可授职' };
    if (ch.age < 16) return { ok: false, msg: '尚未成年' };
    assignment = assignment || { type: 'none' };
    // 0.7.24 跨岗代价：从现任岗位直接调到另一岗位 = 跨岗，需交印绶交割费，新职首年（handoverTurn）按 60% 效能计
    var prevPost = null;
    if (ch.office) prevPost = { type: 'office', id: ch.office };
    else if (ch.armyId) prevPost = { type: 'army', id: ch.armyId };
    else if (ch.governs) prevPost = { type: 'post', id: ch.governs };
    else if (ch.governsProv) prevPost = { type: 'province', id: ch.governsProv };
    else if (ch.task) prevPost = { type: 'task', id: ch.task };
    var newPostTypes = { office: 1, army: 1, post: 1, province: 1, task: 1 };
    var crossPost = !!(prevPost && newPostTypes[assignment.type] && !(prevPost.type === assignment.type && String(prevPost.id) === String(assignment.id)));
    var crossFee = crossPost ? (assignment.type === 'office' ? 20 : ((assignment.type === 'post' || assignment.type === 'province') ? 12 : 8)) : 0;
    if (crossPost && civ.gold < crossFee) return { ok: false, msg: '跨岗交接需 ' + crossFee + ' 金办理印绶交割，国库不足' };
    if (assignment.type === 'office') {
      var oid = assignment.id;
      if (ch.id === civ.rulerId) return { ok: false, msg: '国君不任此官' };
      if (!C.OFFICES[oid]) return { ok: false, msg: '无此官职' };
      var old = null;
      for (var id in st.chars) { var c = st.chars[id]; if (c.alive && c.civId === civ.id && c.office === oid && c.id !== ch.id) old = c; }
      unassignChar(st, ch);
      if (old) old.office = null;
      ch.office = oid; ch.armyId = null;
      if (crossPost) { civ.gold -= crossFee; ch.handoverTurn = st.turn; }
      return { ok: true };
    }
    if (assignment.type === 'army') {
      var army = getArmy(st, assignment.id);
      if (!army || army.owner !== civ.id) return { ok: false, msg: '军队不属于本国' };
      if (army.settler) return { ok: false, msg: '拓荒队无需主将' };
      if (army.leaderId && army.leaderId !== ch.id) {
        var oldL = getChar(st, army.leaderId); if (oldL) oldL.armyId = null;
      }
      unassignChar(st, ch);
      army.leaderId = ch.id; ch.armyId = army.id; ch.office = null;
      if (crossPost) { civ.gold -= crossFee; ch.handoverTurn = st.turn; }
      return { ok: true };
    }
    if (assignment.type === 'post') {
      var gcity = getCity(st, assignment.id);
      if (!gcity || gcity.owner !== civ.id) return { ok: false, msg: '该城不属于本国' };
      if (ch.id === civ.rulerId) return { ok: false, msg: '国君不任地方官' };
      if (gcity.governorId && gcity.governorId !== ch.id) {
        var oldG = getChar(st, gcity.governorId);
        if (oldG && oldG.governs === gcity.id) oldG.governs = null;
      }
      unassignChar(st, ch);
      ch.governs = gcity.id; gcity.governorId = ch.id;
      if (crossPost) { civ.gold -= crossFee; ch.handoverTurn = st.turn; }
      return { ok: true };
    }
    if (assignment.type === 'province') {
      var pv2 = getProvince(st, assignment.id);
      if (!pv2 || pv2.owner !== civ.id) return { ok: false, msg: '该省不属于本国' };
      if (ch.id === civ.rulerId) return { ok: false, msg: '国君不任总督' };
      if (pv2.governorId && pv2.governorId !== ch.id) {
        var oldP = getChar(st, pv2.governorId);
        if (oldP && oldP.governsProv === pv2.id) oldP.governsProv = null;
      }
      unassignChar(st, ch);
      ch.governsProv = pv2.id; pv2.governorId = ch.id;
      if (crossPost) { civ.gold -= crossFee; ch.handoverTurn = st.turn; }
      return { ok: true };
    }
    if (assignment.type === 'task') {
      if (ch.id === civ.rulerId) return { ok: false, msg: '国君不任差遣' };
      if (!C.TASK_BY_ID[assignment.id]) return { ok: false, msg: '无此任务' };
      unassignChar(st, ch);
      ch.task = assignment.id;
      if (crossPost) { civ.gold -= crossFee; ch.handoverTurn = st.turn; }
      return { ok: true };
    }
    unassignChar(st, ch);
    return { ok: true };
  }
  function ensureMarriage(st, civ, silent) {
    var r = getRuler(st, civ);
    if (!r || !r.alive) return null;
    var sp = getChar(st, civ.spouseId);
    if (sp && sp.alive) return sp;
    civ.spouseId = null;
    if (r.age < 16 || r.age > 62) return null;
    var age = Math.max(16, Math.min(40, r.age + R.randInt(st, 9) - 4));
    var spouse = makeChar(st, {
      civId: civ.id, age: age, gender: r.gender === 'm' ? 'f' : 'm', surname: undefined,
      positive: true, bias: R.pick(st, ['charisma', 'stewardship', 'intrigue']), quality: 1, opinion: 0
    });
    spouse.consort = true; spouse.parentId = null;
    civ.spouseId = spouse.id;
    if (!silent) {
      addLog(st, 'char', civ.name + '国君' + r.name + '与' + spouse.name + '成婚。', civ.id);
      notify(st, civ.id, '国君与' + spouse.name + '成婚。');
    }
    return spouse;
  }
  function captureLeader(st, loserArmy, winnerCivId) {
    var lid = loserArmy.leaderId; if (!lid) return null;
    if (winnerCivId === -1) return null;
    var ch = getChar(st, lid); if (!ch || !ch.alive) return null;
    var loserCiv = getCiv(st, ch.civId);
    if (loserCiv && ch.id === loserCiv.rulerId) return null;
    if (!R.chance(st, 0.4)) return null;
    ch.armyId = null; loserArmy.leaderId = null; ch.office = null;
    ch.prisonerOf = winnerCivId;
    var wc = getCiv(st, winnerCivId);
    if (wc) { wc.prisoners.push(ch.id); }
    addLog(st, 'war', '【俘将】' + civName(st, winnerCivId) + '生擒' + (loserCiv ? loserCiv.name : '') + '将领' + ch.name + '。', winnerCivId);
    if (wc) notify(st, winnerCivId, '生擒敌将' + ch.name + '！可在朝堂中索赎、释放或处决。');
    notify(st, ch.civId, ch.name + '兵败被' + civName(st, winnerCivId) + '所俘。');
    return ch;
  }
  function succession(st, civ, oldRuler, notices) {
    var oldSpouse = getChar(st, civ.spouseId);
    if (oldSpouse && oldSpouse.alive) { oldSpouse.consort = false; oldSpouse.retired = true; }
    civ.spouseId = null;
    var heir = getHeir(st, civ);
    var isUsurper = false;
    if (!heir) {
      var best = -999;
      getCourtiers(st, civ).forEach(function (ch) {
        if (ch.age >= 16 && !ch.prisonerOf && ch.opinion > best) { best = ch.opinion; heir = ch; }
      });
      if (heir) isUsurper = true;
    }
    if (!heir) {
      heir = makeChar(st, { civId: civ.id, age: 24 + R.randInt(st, 12), surname: oldRuler.surname, ruler: true, positive: true, quality: 2, traits: 2, opinion: 100 });
      isUsurper = true;
      // 宗室旁支入继，不改朝
      civ.stability = R.clamp(civ.stability - 12, 0, 100);
    }
    if (heir.prisonerOf !== null) {
      var cap = getCiv(st, heir.prisonerOf);
      if (cap) cap.prisoners = cap.prisoners.filter(function (x) { return x !== heir.id; });
      heir.prisonerOf = null;
    }
    if (heir.office) heir.office = null;
    if (heir.governs) {
      var hgc = getCity(st, heir.governs);
      if (hgc && hgc.governorId === heir.id) hgc.governorId = null;
      heir.governs = null;
    }
    heir.task = null;
    heir.consort = false; heir.retired = false; heir.opinion = 100;
    if (isUsurper && heir.surname !== oldRuler.surname) civ.dynasty = heir.surname;
    if (isUsurper) civ.stability = R.clamp(civ.stability - 12, 0, 100);
    if (heir.age < 16) civ.stability = R.clamp(civ.stability - 8, 0, 100);
    else civ.stability = R.clamp(civ.stability - 3, 0, 100);
    civ.rulerId = heir.id;
    // 国史：为旧君定谥评、开新君实录
    if (civ.rulerHistory && civ.rulerHistory.length) {
      var lastRec = civ.rulerHistory[civ.rulerHistory.length - 1];
      if (lastRec && lastRec.endYear === null) {
        lastRec.endYear = st.year;
        lastRec.eulogy = (LC.Chronicle && LC.Chronicle.rulerEulogy) ? LC.Chronicle.rulerEulogy(st, civ, oldRuler, lastRec.startYear, st.year) : '';
        if (lastRec.eulogy) addLog(st, 'char', '【史评】' + lastRec.eulogy, civ.id);
      }
      civ.rulerHistory.push({ charId: heir.id, name: heir.name, startYear: st.year, endYear: null, eulogy: null });
    }
    heir.crownedYear = st.year;
    var msg = '【国丧】' + civ.name + '国君' + oldRuler.name + '去世，享年' + oldRuler.age + '岁。' + heir.name + '即位' + (heir.age < 16 ? '（年幼，由朝臣辅政）' : '') + '。';
    addLog(st, 'char', msg, civ.id);
    notify(st, civ.id, msg);
    if (civ.onRulerChanged) civ.onRulerChanged(oldRuler, heir);
  }
  function killChar(st, ch, civOf, notices) {
    if (!ch.alive) return;
    var wasRuler = civOf && civOf.rulerId === ch.id;
    unassignChar(st, ch);
    ch.alive = false;
    if (ch.consort && civOf && civOf.spouseId === ch.id) civOf.spouseId = null;
    if (wasRuler) {
      succession(st, civOf, ch, notices);
    } else if (civOf) {
      if (ch.age >= 16) {
        addLog(st, 'char', civOf.name + '的' + ch.name + '病逝，年' + ch.age + '。', civOf.id);
      }
    }
  }
  // 0.7.29 Phase 3 朝堂派系：按朝臣最高属性自动归类（武略→军功、治国→世家、其余→寒门）
  var FACTIONS = {
    military: { id: 'military', name: '军功派', branch: 'military', desc: '主张强军拓边，重武略与战功。' },
    gentry:   { id: 'gentry', name: '世家派', branch: 'governance', desc: '主张安民理财，重治国与世家体面。' },
    common:   { id: 'common', name: '寒门派', branch: 'culture', desc: '主张文教取士、变法进取，重智谋与才学。' }
  };
  var FACTION_ORDER = ['military', 'gentry', 'common'];
  function charFaction(ch) {
    if (!ch) return 'common';
    var stt = ch.stats || {};
    var m = stt.martial || 0, s = stt.stewardship || 0, i = stt.intrigue || 0, c = stt.charisma || 0, p = stt.prowess || 0;
    if (m >= s && m >= i && m >= c && m >= p) return 'military';
    if (s >= i && s >= c && s >= p) return 'gentry';
    return 'common';
  }
  function factions(st, civ) {
    var score = { military: 0, gentry: 0, common: 0 }, count = { military: 0, gentry: 0, common: 0 }, total = 0;
    if (civ) {
      Object.keys(st.chars).forEach(function (id) {
        var ch = st.chars[id];
        if (!ch || !ch.alive || ch.civId !== civ.id || ch.prisonerOf || ch.id === civ.rulerId || ch.consort || ch.retired || ch.age < 16) return;
        var f = charFaction(ch); count[f]++;
        var w = 1;
        if (ch.office) w += 3; else if (ch.armyId || ch.governsProv) w += 2; else if (ch.governs || ch.task) w += 1;
        score[f] += w; total += w;
      });
    }
    return FACTION_ORDER.map(function (id) {
      var f = FACTIONS[id];
      return { id: id, name: f.name, desc: f.desc, branch: f.branch, count: count[id], power: score[id], share: total > 0 ? score[id] / total : 0 };
    });
  }
  function dominantFaction(st, civ) {
    var fs = factions(st, civ), best = null;
    fs.forEach(function (f) { if (f.share >= 0.5 && (!best || f.share > best.share)) best = f; });
    return best;
  }
  // 0.7.25 B11 朝堂反作用：好感随在任/闲居变化，并产生后果（低好感怠政/贪墨/被挖走；高好感稳人心）
  // 0.7.29 Phase 3：派系占上风→同派好感微升/别派微降；国君年过五十且无储→排入「储位未定」事件
  function processCourtOpinion(st, civ, notices) {
    if (!civ || !civ.alive) return;
    var dom = dominantFaction(st, civ);
    var loyal = 0, others = st.civs.filter(function (o) { return o.alive && o.id !== civ.id; });
    var ids = Object.keys(st.chars);
    for (var i = 0; i < ids.length; i++) {
      var ch = st.chars[ids[i]];
      if (!ch || !ch.alive || ch.civId !== civ.id) continue;
      if (ch.id === civ.rulerId || ch.consort || ch.retired || ch.prisonerOf) continue;
      if (ch.age < 16) continue;
      var serving = !!(ch.office || ch.armyId || ch.governs || ch.governsProv || ch.task);
      ch.opinion = R.clamp((ch.opinion || 0) + (serving ? 0.8 : -1.2), -100, 100);
      if (dom) ch.opinion = R.clamp(ch.opinion + (charFaction(ch) === dom.id ? 0.25 : -0.35), -100, 100);
      if (ch.opinion >= 70 && serving) loyal++;
      if (ch.opinion < 20) {
        if (serving && !ch.great && R.chance(st, 0.05)) {
          if (ch.governsProv) { var pv = getProvince(st, ch.governsProv); if (pv) pv.corruption = R.clamp((pv.corruption || 0) + 3, 0, 100); }
          else if (ch.governs) { var pc = getCity(st, ch.governs); var pv2 = pc && pc.provinceId ? getProvince(st, pc.provinceId) : null; if (pv2) pv2.corruption = R.clamp((pv2.corruption || 0) + 2, 0, 100); }
          else { civ.gold = Math.max(0, civ.gold - 5); }
          addLog(st, 'court', '【怠政】' + civ.name + '的' + ch.name + '心怀怨望，任上怠慢，府库与风纪受损。', civ.id);
        }
        if (ch.opinion < 0 && !ch.great && others.length && R.chance(st, 0.012)) {
          var to = others[R.randInt(st, others.length)];
          unassignChar(st, ch);
          ch.civId = to.id; ch.opinion = 30;
          var dm = '【离心】' + ch.name + '久不得志，弃' + civ.name + '而投' + to.name + '。';
          addLog(st, 'court', dm, civ.id); notify(st, civ.id, dm); notify(st, to.id, civ.name + '的' + ch.name + '来投！');
        }
      }
    }
    if (loyal > 0) civ.stability = R.clamp(civ.stability + Math.min(0.6, loyal * 0.15), 0, 100);
    civ.dominantFaction = dom ? dom.id : null;
    // 继承危机：玩家国君年过五十且无储 → 排入「储位未定」事件（只排一次）
    if (civ.id === st.playerCiv) {
      var ruler = getRuler(st, civ);
      if (ruler && ruler.alive && ruler.age >= 50 && !getHeir(st, civ) && !(st.seen && st.seen.crisis_succession)) {
        st.pendingChains = st.pendingChains || [];
        if (!st.pendingChains.some(function (x) { return x.id === 'crisis_succession'; })) st.pendingChains.push({ id: 'crisis_succession', dueTurn: st.turn, from: 'succession' });
      }
    }
  }
  function processCharacters(st, civ, notices) {
    if (!civ.alive) return;
    var ids = Object.keys(st.chars);
    // 先长一岁
    ids.forEach(function (id) {
      var ch = st.chars[id];
      if (!ch.alive || ch.civId !== civ.id) return;
      ch.age += 1;
      if (ch.age === 16 && ch.parentId) {
        for (var k = 0; k < 2; k++) ch.stats[R.pick(st, C.STAT_KEYS)] += 2;
        addLog(st, 'char', civ.name + '的' + (ch.gender === 'm' ? '公子' : '女儿') + ch.name + '已成年。', civ.id);
        notify(st, civ.id, (ch.gender === 'm' ? '公子' : '女儿') + ch.name + '已成年，可授官职、领兵出征。');
      }
    });
    // 0.4：成长——16～48 岁朝臣/国君每年积经验，满 100 升级并提升最高属性（封顶 20）
    ids.forEach(function (id) {
      var ch = st.chars[id];
      if (!ch.alive || ch.civId !== civ.id) return;
      if (ch.age < 16 || ch.age > 48) return;
      var gain = 6 + ((ch.office || ch.task || ch.governs || ch.armyId) ? 3 : 0) + (ch.id === civ.rulerId ? 2 : 0);
      if (ch.xp >= 100) return; // 未培养的溢出不再额外结算
      var gr = gainCharXp(st, ch, gain);
      if (gr.levels && ch.id === civ.rulerId) notify(st, civ.id, '国君' + ch.name + '历练有成，升至 Lv.' + ch.level + '（' + gr.gains.join('、') + ' +1）。');
    });
    // 死亡：先处理非君主，再处理君主
    var rulerId = civ.rulerId;
    ids.forEach(function (id) {
      var ch = st.chars[id];
      if (!ch.alive || ch.civId !== civ.id) return;
      if (ch.id === rulerId) return;
      if (ch.age >= ch.lifespan) killChar(st, ch, civ, notices);
    });
    var ruler = getRuler(st, civ);
    if (ruler && ruler.alive && ruler.age >= ruler.lifespan) killChar(st, ruler, civ, notices);
    if (!civ.alive) return;
    // 续弦
    ensureMarriage(st, civ, false);
    // 生育
    ruler = getRuler(st, civ);
    var sp = getChar(st, civ.spouseId);
    if (ruler && ruler.alive && sp && sp.alive && ruler.age >= 16 && ruler.age <= 60 && sp.age >= 16 && sp.age <= 46) {
      var kids = getChildren(st, civ);
      if (kids.length < 6 && R.chance(st, 0.11)) {
        var baby = makeChar(st, { civId: civ.id, age: 0, gender: R.chance(st, 0.5) ? 'm' : 'f', surname: ruler.surname, parentId: ruler.id, child: true, lifespan: 60 + R.randInt(st, 22), opinion: 60, traits: 0 });
        if (R.chance(st, 0.5)) { var tr = pickTrait(st, baby, true); if (tr) baby.traits.push(tr); }
        var msg = '【喜讯】' + civ.name + '国君' + ruler.name + '喜得' + (baby.gender === 'm' ? '公子' : '千金') + '，赐名' + baby.given + '。';
        addLog(st, 'char', msg, civ.id);
        notify(st, civ.id, msg);
      }
    }
    processCourtOpinion(st, civ, notices);
  }

  // ---------- 事件效果 ----------
  function allocateResearch(st, civ) {
    if (!civ.research) return;
    var tech = C.TECH_BY_ID[civ.research]; if (!tech) return;
    if (civ.techs.indexOf(tech.id) >= 0) { civ.research = null; return; }
    var cur = civ.techProgress[tech.id] || 0;
    var need = Math.max(0, tech.cost - cur);
    var use = Math.min(civ.sciPool || 0, need);
    civ.techProgress[tech.id] = cur + use;
    civ.sciPool = Math.max(0, (civ.sciPool || 0) - use);
    if (civ.techProgress[tech.id] >= tech.cost) completeTech(st, civ, tech);
  }
  function completeTech(st, civ, tech) {
    if (civ.techs.indexOf(tech.id) >= 0) return;
    civ.techs.push(tech.id);
    if (civ.research === tech.id) civ.research = null;
    civ.techProgress[tech.id] = tech.cost;
    applyEffects(st, civ, tech.instant, 'tech');
    addLog(st, 'tech', civ.name + '研成「' + tech.name + '」。', civ.id);
    notify(st, civ.id, '科研完成：' + tech.name + '。');
  }
  function completeFocus(st, civ, f) {
    if (civ.focusDone.indexOf(f.id) >= 0) return;
    civ.focusDone.push(f.id);
    if (civ.focus === f.id) civ.focus = null;
    civ.focusProgress[f.id] = f.cost;
  applyEffects(st, civ, f.instant, 'focus');
  // 0.7.29 Phase 4：部分后期国策免费授予并启用一张政策卡（新动作）
  if (f.grantPolicy && C.POLICY_BY_ID && C.POLICY_BY_ID[f.grantPolicy]) {
    ensureCultureState(civ);
    var gpid = f.grantPolicy;
    if (civ.policyOwned.indexOf(gpid) < 0) {
      civ.policyOwned.push(gpid);
      if (civ.policies.length < policySlots(civ)) civ.policies.push(gpid);
    }
  }
  resolveSpiritsByFocus(st, civ, f.id);
  addLog(st, 'focus', civ.name + '完成国策「' + f.name + '」。', civ.id);
    notify(st, civ.id, '国策完成：' + f.name + '。');
  }
  function applyEffects(st, civ, eff, source) {
    if (!eff) return;
    var ruler = getRuler(st, civ);
    if (eff.gold) civ.gold = Math.max(0, civ.gold + eff.gold);
    if (eff.manpower) civ.manpower = R.clamp(civ.manpower + eff.manpower, 0, 9999);
    if (eff.prestige) civ.prestige = Math.max(0, civ.prestige + eff.prestige);
    if (eff.stability) civ.stability = R.clamp(civ.stability + eff.stability, 0, 100);
    if (eff.culture) civ.culture = Math.max(0, civ.culture + eff.culture);
    if (eff.sci) { civ.sciPool = (civ.sciPool || 0) + eff.sci; allocateResearch(st, civ); }
    if (eff.courtOpinion) {
      for (var id in st.chars) {
        var ch = st.chars[id];
        if (ch.alive && ch.civId === civ.id && ch.id !== civ.rulerId && !ch.consort && !ch.retired && !ch.prisonerOf) {
          ch.opinion = R.clamp(ch.opinion + eff.courtOpinion, -100, 100);
        }
      }
    }
    if (eff.relationsAll) {
      st.civs.forEach(function (o) { if (o.id !== civ.id && o.alive) { civ.rel[o.id] = R.clamp((civ.rel[o.id] || 0) + eff.relationsAll, -100, 100); } });
    }
    if (eff.rulerStat && ruler) {
      C.STAT_KEYS.forEach(function (k) { if (eff.rulerStat[k]) ruler.stats[k] = R.clamp(ruler.stats[k] + eff.rulerStat[k], 1, 25); });
    }
    if (eff.addTrait && ruler) {
      if (ruler.traits.length < 5) { var tr = pickTrait(st, ruler, false); if (tr) ruler.traits.push(tr); }
    }
    if (eff.addCourtier) {
      var bias = typeof eff.addCourtier === 'string' && C.STAT_KEYS.indexOf(eff.addCourtier) >= 0 ? eff.addCourtier : R.pick(st, C.STAT_KEYS);
      var c = makeChar(st, { civId: civ.id, age: 22 + R.randInt(st, 18), positive: true, bias: bias, quality: 2, opinion: 20 + R.randInt(st, 20), traits: 2 });
      addLog(st, 'char', '人才' + c.name + '入' + civ.name + '朝。', civ.id);
      notify(st, civ.id, c.name + '入朝为臣。');
    }
  }

  // ---------- 外交 ----------
  // ---------- 0.7.2 关系等级 / 同盟（自动共同防御） ----------
  var REL_TIERS = [
    { min: 60, id: 'close', name: '亲密' },
    { min: 30, id: 'friendly', name: '友善' },
    { min: 10, id: 'warm', name: '温和' },
    { min: -10, id: 'neutral', name: '中立' },
    { min: -40, id: 'cold', name: '冷淡' },
    { min: -101, id: 'hostile', name: '敌对' }
  ];
  var ALLIANCE_REL_MIN = 50;
  function relationTier(rel) {
    rel = Number(rel) || 0;
    for (var i = 0; i < REL_TIERS.length; i++) if (rel >= REL_TIERS[i].min) return REL_TIERS[i];
    return REL_TIERS[REL_TIERS.length - 1];
  }
  function ensureAllianceState(civ) { if (!civ) return civ; if (!civ.allies) civ.allies = []; return civ; }
  function areAllies(st, a, b) {
    var ca = getCiv(st, a), cb = getCiv(st, b);
    return !!(ca && cb && ca.allies && ca.allies.indexOf(b) >= 0 && cb.allies && cb.allies.indexOf(a) >= 0);
  }
  function allianceWillingness(st, civ, other) {
    if (!civ || !other || !civ.alive || !other.alive) return 0;
    if (isWar(st, civ.id, other.id)) return 0;
    var rel = ((civ.rel[other.id] || 0) + (other.rel[civ.id] || 0)) / 2;
    if (rel < ALLIANCE_REL_MIN) return 0;
    return Math.max(0, Math.min(100, Math.round((rel - 30) * 2)));
  }
  function formAlliance(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b || !a.alive || !b.alive) return { ok: false, msg: '对象不存在' };
    if (target === civId) return { ok: false, msg: '不可与本国结盟' };
    if (isWar(st, civId, target)) return { ok: false, msg: '两国交战中，无法结盟' };
    if (areAllies(st, civId, target)) return { ok: false, msg: '两国已是同盟' };
    var rel = ((a.rel[target] || 0) + (b.rel[civId] || 0)) / 2;
    if (rel < ALLIANCE_REL_MIN) return { ok: false, msg: '关系尚浅，对方不肯结盟（需平均关系 ≥ ' + ALLIANCE_REL_MIN + '，现为 ' + Math.round(rel) + '）' };
    if (target !== st.playerCiv) {
      if ((b.allies || []).length >= 2) return { ok: false, msg: b.name + '已无意再结新盟' };
      var w = allianceWillingness(st, b, a);
      if (w < 25 || !R.chance(st, Math.min(0.92, w / 100))) return { ok: false, msg: b.name + '婉拒了结盟之议' };
    }
    ensureAllianceState(a); ensureAllianceState(b);
    if (a.allies.indexOf(target) < 0) a.allies.push(target);
    if (b.allies.indexOf(civId) < 0) b.allies.push(civId);
    a.rel[target] = R.clamp((a.rel[target] || 0) + 10, -100, 100);
    b.rel[civId] = R.clamp((b.rel[civId] || 0) + 10, -100, 100);
    addLog(st, 'diplo', '【同盟】' + a.name + '与' + b.name + '订立盟约：一方被攻，另一方将出兵相援。', civId);
    notify(st, civId, '与' + b.name + '缔结同盟！');
    notify(st, target, '与' + a.name + '缔结同盟！');
    return { ok: true, msg: '与' + b.name + '缔结同盟' };
  }
  function breakAlliance(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b) return { ok: false, msg: '对象不存在' };
    if (!areAllies(st, civId, target)) return { ok: false, msg: '两国并非同盟' };
    a.allies = (a.allies || []).filter(function (x) { return x !== target; });
    b.allies = (b.allies || []).filter(function (x) { return x !== civId; });
    a.rel[target] = Math.max(-100, (a.rel[target] || 0) - 15);
    b.rel[civId] = Math.max(-100, (b.rel[civId] || 0) - 15);
    a.prestige = Math.max(0, (a.prestige || 0) - 3);
    addLog(st, 'diplo', '【同盟】' + a.name + '宣布废除与' + b.name + '的盟约。', civId);
    notify(st, civId, '已解除与' + b.name + '的同盟。');
    notify(st, target, a.name + '废除了与我国的盟约。');
    return { ok: true, msg: '已解除与' + b.name + '的同盟（威望 -3）' };
  }
  function isWar(st, a, b) {
    if (a === b) return false;
    if (a === -1 || b === -1) return true;
    var ca = getCiv(st, a);
    return !!(ca && ca.wars.indexOf(b) >= 0);
  }
  // 0.7.24 战争目标：宣战时选定，决定宣战代价与和约可索取什么
  var WAR_GOALS = {
    conquest: { id: 'conquest', name: '拓土', prestigeCost: 5, stabilityCost: 2, desc: '寻常兼并：可割城、可索赔款；宣战威望 -5、稳定 -2。' },
    capital: { id: 'capital', name: '夺都', prestigeCost: 7, stabilityCost: 2, desc: '以攻陷敌国都城为目标（破都：威望 +10、稳定 +5）；宣战威望 -7、稳定 -2。' },
    tribute: { id: 'tribute', name: '索贡', prestigeCost: 2, stabilityCost: 1, desc: '以索取赔款为目标（不割城；索赔成功：威望 +3）；宣战威望 -2、稳定 -1。' }
  };
  function declareWar(st, civId, target, goal) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b || !a.alive || !b.alive) return { ok: false, msg: '对象不存在' };
    if (target === civId) return { ok: false, msg: '不可自伐' };
    if (a.wars.indexOf(target) >= 0) return { ok: false, msg: '已处于战争状态' };
    if (areAllies(st, civId, target)) return { ok: false, msg: '与' + b.name + '是同盟，须先解除同盟' };
    // 0.5.0：停战冷却（5 回合）内不得宣战
    a.truceUntil = a.truceUntil || {};
    if (a.truceUntil[target] && st.turn < a.truceUntil[target]) return { ok: false, msg: '与' + b.name + '的停战协议尚在（至第 ' + a.truceUntil[target] + ' 回合），不能宣战' };
    // 0.5.0：宣战代价——威望 -5、稳定 -2；10 年内才议和过则「背盟」，额外威望 -10
    // 0.7.24：按战争目标调整基础代价（夺都更重、索贡更轻），并记录目标
    var gdef = WAR_GOALS[goal] || WAR_GOALS.conquest;
    var backstab = (a.lastPeaceYear && a.lastPeaceYear[target] !== undefined && st.year - a.lastPeaceYear[target] < 10);
    a.prestige = Math.max(0, a.prestige - (backstab ? 15 : gdef.prestigeCost));
    a.stability = R.clamp(a.stability - gdef.stabilityCost, 0, 100);
    a.warGoals = a.warGoals || {};
    a.warGoals[target] = { goal: gdef.id, startYear: st.year, achieved: false };
    a.wars.push(target);
    if (b.wars.indexOf(civId) < 0) b.wars.push(civId);
    a.rel[target] = -70; b.rel[civId] = -70;
    a.warSince = a.warSince || {}; b.warSince = b.warSince || {};
    a.warSince[target] = st.turn; b.warSince[civId] = st.turn;
    addLog(st, 'diplo', '【宣战】' + a.name + '向' + b.name + '宣战！' + (backstab ? '（背盟毁约，威望大损）' : ''), civId);
    notify(st, civId, '已向' + b.name + '宣战。');
    notify(st, target, a.name + '向我国宣战！');
    // 被宣战方是玩家：弹「宣战通报」
    if (target === st.playerCiv && civId !== st.playerCiv) { st.warAlerts = st.warAlerts || []; st.warAlerts.push({ by: civId, year: st.year }); }
    // 0.7.2 共同防御：被宣战方的盟友自动对宣战方开战（只拉一级盟友，不递归）
    (b.allies || []).slice().forEach(function (aid) {
      var ally = getCiv(st, aid);
      if (!ally || !ally.alive || aid === civId) return;
      if (ally.wars.indexOf(civId) >= 0) return;
      ally.wars.push(civId);
      if (a.wars.indexOf(aid) < 0) a.wars.push(aid);
      ally.rel[civId] = -70; a.rel[aid] = -70;
      ally.warSince = ally.warSince || {}; a.warSince = a.warSince || {};
      ally.warSince[civId] = st.turn; a.warSince[aid] = st.turn;
      addLog(st, 'diplo', '【盟约】' + ally.name + '作为' + b.name + '的盟友，向' + a.name + '宣战！', civId);
      notify(st, civId, ally.name + '因盟约向我国宣战！');
      notify(st, aid, '盟友' + b.name + '遭' + a.name + '进攻，我国依约参战。');
      if (aid === st.playerCiv && civId !== st.playerCiv) { st.warAlerts = st.warAlerts || []; st.warAlerts.push({ by: civId, year: st.year, ally: true }); }
    });
    return { ok: true, msg: '已向' + b.name + '宣战' + (backstab ? '（背盟：威望 -15、稳定 -' + gdef.stabilityCost + '）' : '（' + gdef.name + '：威望 -' + gdef.prestigeCost + '、稳定 -' + gdef.stabilityCost + '）') };
  }
  function setPeace(st, aId, bId, quiet) {
    var a = getCiv(st, aId), b = getCiv(st, bId);
    if (!a || !b) return;
    if (a.warGoals) delete a.warGoals[bId];
    if (b.warGoals) delete b.warGoals[aId];
    a.wars = a.wars.filter(function (x) { return x !== bId; });
    b.wars = b.wars.filter(function (x) { return x !== aId; });
    a.rel[bId] = Math.max(a.rel[bId] || -30, -25); b.rel[aId] = Math.max(b.rel[aId] || -30, -25);
    if (a.warSince) delete a.warSince[bId];
    if (b.warSince) delete b.warSince[aId];
    // 0.5.0：停战冷却 5 回合 + 记下议和年份（用于背盟判定）
    a.truceUntil = a.truceUntil || {}; b.truceUntil = b.truceUntil || {};
    a.truceUntil[bId] = st.turn + 5; b.truceUntil[aId] = st.turn + 5;
    a.lastPeaceYear = a.lastPeaceYear || {}; b.lastPeaceYear = b.lastPeaceYear || {};
    a.lastPeaceYear[bId] = st.year; b.lastPeaceYear[aId] = st.year;
    // 0.5.2：AI 因战争而施的禁运随和议解除；玩家自己设的禁运保留
    if (a.tradeEmbargo && a.id !== st.playerCiv) delete a.tradeEmbargo[bId];
    if (b.tradeEmbargo && b.id !== st.playerCiv) delete b.tradeEmbargo[aId];
    if (!quiet) {
      addLog(st, 'diplo', '【议和】' + a.name + '与' + b.name + '停战议和。', aId);
      notify(st, aId, '与' + b.name + '达成和议。');
      notify(st, bId, '与' + a.name + '达成和议。');
    }
  }
  function sendGift(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b || !b.alive) return { ok: false, msg: '对象不存在' };
    if (a.gold < 25) return { ok: false, msg: '国库不足 25 金' };
    a.gold -= 25;
    var mods = getMods(st, a);
    var giftDelta = 12 * (1 + mods.giftBonus);
    a.rel[target] = R.clamp((a.rel[target] || 0) + giftDelta, -100, 100);
    b.rel[a.id] = R.clamp((b.rel[a.id] || 0) + giftDelta, -100, 100);
    addLog(st, 'diplo', a.name + '向' + b.name + '赠礼，两国关系改善。', civId);
    return { ok: true, msg: '已向' + b.name + '赠礼，关系 +' + fmt(giftDelta) };
  }
  function marriageTie(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b || !b.alive) return { ok: false, msg: '对象不存在' };
    if (civId === target) return { ok: false, msg: '不能与本国联姻' };
    if (isWar(st, civId, target)) return { ok: false, msg: '两国交战中，无法联姻' };
    if ((a.rel[target] || 0) < -10 || (b.rel[civId] || 0) < -10) return { ok: false, msg: '两国嫌隙太深，对方不愿联姻（关系须不低于 -10）' };
    if (a.gold < 20) return { ok: false, msg: '聘礼不足（需 20 金）' };
    a.gold -= 20;
    a.rel[target] = R.clamp((a.rel[target] || 0) + 15, -100, 100);
    b.rel[civId] = R.clamp((b.rel[civId] || 0) + 15, -100, 100);
    a.marriageTies = a.marriageTies || {}; b.marriageTies = b.marriageTies || {};
    a.marriageTies[target] = true; b.marriageTies[civId] = true;
    var spouse = makeChar(st, { civId: civId, age: 18 + R.randInt(st, 12), gender: R.chance(st, 0.5) ? 'm' : 'f', positive: true, bias: R.pick(st, ['charisma', 'intrigue', 'stewardship']), quality: 2, traits: 2, opinion: 25 + R.randInt(st, 25) });
    spouse.fromMarriage = target;
    addLog(st, 'diplo', a.name + '与' + b.name + '联姻，结为姻亲；' + b.name + '宗室' + spouse.name + '入朝。', civId);
    return { ok: true, msg: '与' + b.name + '联姻成功：关系 +15，两国结为姻亲；宗室' + spouse.name + '入朝为臣。' };
  }
  // 0.7.24 战争疲劳：交战国有厌战值（0–100），岁末累加（0.7.31b 回调：每战 +1.0，多线 +0.4/场）；
  // ≥60 每年稳定 -1、≥85 每年稳定 -2（厌战最多把稳定压到 30，不直接压垮国家）；和平后每年 -6。
  function processWarWeariness(st) {
    if (!st || !st.civs) return;
    st.civs.forEach(function (civ) {
      if (!civ || !civ.alive) return;
      var ex = (typeof civ.warExhaustion === 'number' && isFinite(civ.warExhaustion)) ? civ.warExhaustion : 0;
      var n = (civ.wars || []).length;
      if (n > 0) {
        var old = ex;
        ex = Math.min(100, ex + 1.0 + 0.4 * (n - 1));
        var drag = ex >= 85 ? 2 : (ex >= 60 ? 1 : 0);
        if (drag > 0 && civ.stability > 30) civ.stability = R.clamp(Math.max(30, civ.stability - drag), 0, 100);
        if (civ.id === st.playerCiv && ((old < 60 && ex >= 60) || (old < 85 && ex >= 85))) {
          var msg = '战争疲劳升至 ' + Math.round(ex) + '：厌战情绪蔓延，此后每年稳定 -' + drag + '（最低压到 30）。';
          addLog(st, 'war', msg, civ.id); notify(st, civ.id, msg);
        }
      } else ex = Math.max(0, ex - 6);
      civ.warExhaustion = ex;
    });
  }
  // 0.7.24 和约条款：可选白和 / 索赔款 / 索割一城（要在战场上压住对方）
  function cessionCandidates(st, a, b) {
    var out = [];
    if (!a || !b) return out;
    (b.cities || []).forEach(function (cid) {
      var c = getCity(st, cid); if (!c) return;
      if (c.id === b.capitalCityId) return; // 都城不割
      var pressed = false;
      for (var i = 0; i < st.armies.length; i++) {
        var ar = st.armies[i];
        if (ar.owner === a.id && ar.divisions.length && M.tileDist(st, ar.tile, c.tile) <= 2) { pressed = true; break; }
      }
      if (!pressed) {
        var nbs = M.neighborsOfTile(st, c.tile);
        for (var k = 0; k < nbs.length; k++) { var nt = st.tiles[nbs[k]]; if (nt && nt.owner === a.id) { pressed = true; break; } }
      }
      if (pressed) out.push(c);
    });
    out.sort(function (x, y) { return (x.pop || 0) - (y.pop || 0); });
    return out;
  }
  function peaceDemandOptions(st, civId, target) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b || !isWar(st, civId, target)) return null;
    var myP = civMilitaryPower(st, a), theirP = civMilitaryPower(st, b);
    var adv = myP / Math.max(1, theirP);
    var ex = b.warExhaustion || 0, stab = b.stability || 0;
    var indAmount = Math.min(300, Math.max(5, Math.floor(Math.min(b.gold || 0, Math.round((b.gold * 0.3 + 20) / 5) * 5))));
    var indOk = indAmount >= 5 && (adv >= 1.25 || ex >= 60 || stab < 30);
    var cnd = cessionCandidates(st, a, b)[0] || null;
    var cesOk = !!cnd && (adv >= 1.6 || (ex >= 70 && adv >= 1.1) || (stab < 20 && adv >= 1.2));
    var goal = (a.warGoals && a.warGoals[target]) ? a.warGoals[target].goal : 'conquest';
    return {
      white: { ok: true, note: '白和：双方停战，不割地不赔款。对方越厌战、越久战越可能接受。' },
      indemnity: { ok: indOk, amount: indAmount, note: indOk ? ('索赔款 ' + indAmount + ' 金：须我方军力占优、或对方厌战 ≥60、或对方稳定 <30。') : '对方尚未到肯赔款的地步（须军力占优 ≥1.25 倍、或对方厌战 ≥60、或稳定 <30）。' },
      cession: { ok: cesOk, cityId: cnd ? cnd.id : null, cityName: cnd ? cnd.name : '', note: cesOk ? ('索割 ' + cnd.name + '：该城邻近我军或我国疆土，且对方已被打疼。') : '暂无可索割之城（须我军抵近其非都城城市，且军力 ≥1.6 倍、或对方厌战 ≥70 且军力占优、或对方稳定 <20 且军力 ≥1.2 倍）。' },
      goal: goal, advantage: adv, enemyExhaustion: ex
    };
  }
  function cedeCity(st, city, fromCiv, toCiv) {
    if (!city || !fromCiv || !toCiv) return false;
    var lostWonders = (fromCiv.id === st.playerCiv && city.wonders) ? city.wonders.slice() : [];
    if (city.governorId) { var og = getChar(st, city.governorId); if (og && og.governs === city.id) og.governs = null; city.governorId = null; }
    city.owner = toCiv.id;
    if (lostWonders.length) lostWonders.forEach(function (wid) { noteWonderLost(st, fromCiv, wid, toCiv.id, city.id, 'capture'); });
    city.queue = []; city.prodStock = 0;
    st.tiles.forEach(function (t) { if (t.cityId === city.id) t.owner = toCiv.id; });
    // 城内守军撤回本国（无城可退则溃散）
    var dest = nearestOwnCityTile(st, fromCiv, city.tile, city.id);
    st.armies.slice().forEach(function (a) {
      if (a.tile !== city.tile || a.owner !== fromCiv.id) return;
      if (a.settler) { removeArmy(st, a); return; }
      if (dest === null) { removeArmy(st, a); return; }
      relocateArmy(st, a, dest);
    });
    fromCiv.cities = fromCiv.cities.filter(function (x) { return x !== city.id; });
    if (toCiv.cities.indexOf(city.id) < 0) toCiv.cities.push(city.id);
    var wasCap = (fromCiv.capitalCityId === city.id) || !!city.capital;
    if (wasCap) {
      city.capital = false;
      if (fromCiv.cities.length) { fromCiv.capitalCityId = fromCiv.cities[0]; var nc = getCity(st, fromCiv.capitalCityId); if (nc) nc.capital = true; }
    }
    toCiv.prestige = (toCiv.prestige || 0) + 4;
    fromCiv.stability = R.clamp(fromCiv.stability - 4, 0, 100);
    if (!fromCiv.cities.length) destroyCiv(st, fromCiv, toCiv);
    if (st.provinces) rebuildProvinces(st);
    var msg = '【割城】' + fromCiv.name + '将' + city.name + '割让给' + toCiv.name + '。';
    addLog(st, 'diplo', msg, toCiv.id); notify(st, toCiv.id, msg);
    if (fromCiv.alive) notify(st, fromCiv.id, toCiv.name + '索割' + city.name + '，和约生效，该城易主。');
    return true;
  }
  function tryPeace(st, civId, target, terms) {
    var a = getCiv(st, civId), b = getCiv(st, target);
    if (!a || !b || !a.alive || !b.alive) return { ok: false, msg: '对象不存在' };
    if (a.wars.indexOf(target) < 0 || b.wars.indexOf(civId) < 0) return { ok: false, msg: '并未交战' };
    if (target === st.playerCiv) { setPeace(st, civId, target); return { ok: true, msg: '和议已成' }; }
    var kind = 'white';
    if (terms && typeof terms === 'object') kind = terms.kind || 'white';
    else if (typeof terms === 'string' && terms) kind = terms;
    var myP = civMilitaryPower(st, a), theirP = civMilitaryPower(st, b);
    var since = (a.warSince && a.warSince[target]) || st.turn;
    var dur = st.turn - since;
    var adv = myP / Math.max(1, theirP);
    var ex = b.warExhaustion || 0, stab = (typeof b.stability === 'number') ? b.stability : 55;
    var objection = '对方占优时不会罢兵：须我方总军力达到对方约 1.43 倍以上、或战事拖满 8 年后（每年 35% 机会）、或对方稳定度低于 25（50% 机会）；对方厌战越高越肯谈和。';
    if (kind === 'white') {
      var accept = false;
      if (theirP < myP * 0.7) accept = true;
      else if (dur >= 8 && R.chance(st, 0.35)) accept = true;
      else if (stab < 25 && R.chance(st, 0.5)) accept = true;
      else if (ex >= 50 && R.chance(st, Math.min(0.9, 0.15 + (ex - 50) * 0.01))) accept = true;
      if (accept) { setPeace(st, civId, target); return { ok: true, msg: b.name + '接受和议（白和）' }; }
      return { ok: false, msg: b.name + '拒绝议和——' + objection };
    }
    if (kind === 'indemnity') {
      var amount = Math.min(300, Math.max(5, Math.floor(Math.min(b.gold || 0, Math.round((b.gold * 0.3 + 20) / 5) * 5))));
      if (amount < 5) return { ok: false, msg: b.name + '国库空虚，无款可赔' };
      var base = (adv >= 1.25 || ex >= 60 || stab < 30);
      var chance = Math.min(0.95, 0.25 + Math.max(0, adv - 1) * 0.5 + ex * 0.004);
      if (base && (chance >= 0.9 || R.chance(st, chance))) {
        b.gold -= amount; a.gold += amount;
        var tg = a.warGoals && a.warGoals[target];
        if (tg && tg.goal === 'tribute' && !tg.achieved) { tg.achieved = true; a.prestige = (a.prestige || 0) + 3; }
        setPeace(st, civId, target);
        var im = '【和约】' + b.name + '向' + a.name + '赔款 ' + amount + ' 金，两国罢兵。';
        addLog(st, 'diplo', im, civId); notify(st, civId, im); notify(st, target, im);
        return { ok: true, msg: b.name + '接受赔款和约：获赔 ' + amount + ' 金' + (tg && tg.goal === 'tribute' ? '（战争目标「索贡」达成：威望 +3）' : '') };
      }
      var why = !base ? '对方未到肯赔款的地步（须我方军力 ≥1.25 倍、或对方厌战 ≥60、或稳定 <30）' : '对方拒绝了赔款条件';
      return { ok: false, msg: b.name + '拒绝——' + why + '。' };
    }
    if (kind === 'cession') {
      var cnd = cessionCandidates(st, a, b)[0];
      if (!cnd) return { ok: false, msg: '暂无可索割之城：须我军抵近其非都城城市，且对方已被打疼。' };
      var strong = (adv >= 1.6 || (ex >= 70 && adv >= 1.1) || (stab < 20 && adv >= 1.2));
      var cchance = Math.min(0.9, 0.3 + Math.max(0, adv - 1) * 0.4 + ex * 0.004);
      if (strong && (cchance >= 0.9 || R.chance(st, cchance))) {
        var cname = cnd.name;
        var done = cedeCity(st, cnd, b, a);
        if (!done) return { ok: false, msg: '割城未能执行' };
        setPeace(st, civId, target);
        var cm2 = '【和约】' + b.name + '割让' + cname + '给' + a.name + '，两国罢兵。';
        addLog(st, 'diplo', cm2, civId);
        return { ok: true, msg: b.name + '割让' + cname + '，和议已成' };
      }
      var cwhy = !strong ? '对方尚未到肯割城的地步（须我军军力 ≥1.6 倍、或对方厌战 ≥70 且军力占优、或对方稳定 <20 且军力 ≥1.2 倍）' : '对方拒绝割城';
      return { ok: false, msg: b.name + '拒绝——' + cwhy + '。' };
    }
    return { ok: false, msg: '未知的和约条款' };
  }
  // 0.5.0：回应 AI 的求和提案（可能带赔款）
  function answerPeaceOffer(st, civId, accept) {
    st.peaceOffers = st.peaceOffers || [];
    var idx = -1;
    for (var i = 0; i < st.peaceOffers.length; i++) if (st.peaceOffers[i].civ === civId) { idx = i; break; }
    if (idx < 0) return { ok: false, msg: '没有这份求和提案' };
    var offer = st.peaceOffers[idx];
    var payer = getCiv(st, st.playerCiv), asker = getCiv(st, civId);
    if (!accept) {
      st.peaceOffers.splice(idx, 1);
      if (asker) asker.rel[st.playerCiv] = R.clamp((asker.rel[st.playerCiv] || 0) - 10, -100, 100);
      return { ok: true, msg: '已拒绝求和' };
    }
    var tribute = Math.max(0, Math.floor(offer.tribute || 0));
    if (payer.gold < tribute) return { ok: false, msg: '国库不足（需赔款 ' + tribute + ' 金），可先回绝' };
    if (tribute > 0) { payer.gold -= tribute; if (asker) asker.gold += tribute; }
    // 0.7.27 Phase2：对方战败求和时愿意割城——用同一套 cedeCity 规则过户
    var cedeName = '';
    if (offer.cedeCityId) {
      var ccity = getCity(st, offer.cedeCityId);
      if (!ccity || ccity.owner !== civId || !asker) { st.peaceOffers.splice(idx, 1); return { ok: false, msg: '对方允诺割让的城市已不在其手，提案作废' }; }
      cedeName = ccity.name;
      if (!cedeCity(st, ccity, asker, payer)) { st.peaceOffers.splice(idx, 1); return { ok: false, msg: '割城未能执行' }; }
    }
    st.peaceOffers.splice(idx, 1);
    setPeace(st, civId, st.playerCiv);
    addLog(st, 'diplo', '【议和】' + payer.name + '接受' + (asker ? asker.name : '') + '的求和' + (tribute > 0 ? '（赔款 ' + tribute + ' 金）' : '') + (cedeName ? '（割让 ' + cedeName + '）' : '') + '。', st.playerCiv);
    return { ok: true, msg: '和议已成' + (tribute > 0 ? '（赔款 ' + tribute + ' 金）' : '') + (cedeName ? '（获割让 ' + cedeName + '）' : '') };
  }
  // 0.5.0：大国索贡 / 回应索贡
  function demandTribute(st, fromId, toId) {
    var a = getCiv(st, fromId), b = getCiv(st, toId); if (!a || !b) return;
    st.tributeDemands = st.tributeDemands || [];
    if (st.tributeDemands.some(function (x) { return x.from === fromId; })) return;
    var amount = Math.min(200, Math.max(25, Math.round((b.gold || 0) * 0.15 / 5) * 5));
    st.tributeDemands.push({ from: fromId, amount: amount, year: st.year });
    notify(st, toId, a.name + '遣使索贡：要我方献金 ' + amount + '，否则兵戎相见。');
    addLog(st, 'diplo', '【索贡】' + a.name + '恃强索贡，要我方献金 ' + amount + '。', toId);
  }
  function answerTribute(st, fromId, accept) {
    st.tributeDemands = st.tributeDemands || [];
    var idx = -1; for (var i = 0; i < st.tributeDemands.length; i++) if (st.tributeDemands[i].from === fromId) { idx = i; break; }
    if (idx < 0) return { ok: false, msg: '没有这份索贡要求' };
    var d = st.tributeDemands[idx]; var a = getCiv(st, fromId), b = getCiv(st, st.playerCiv);
    if (!a || !b) { st.tributeDemands.splice(idx, 1); return { ok: false, msg: '对象不存在' }; }
    if (accept) {
      if (b.gold < d.amount) return { ok: false, msg: '国库不足（需 ' + d.amount + ' 金）' };
      b.gold -= d.amount; a.gold += d.amount;
      a.truceUntil = a.truceUntil || {}; b.truceUntil = b.truceUntil || {};
      a.truceUntil[b.id] = st.turn + 5; b.truceUntil[a.id] = st.turn + 5;
      b.rel[a.id] = R.clamp((b.rel[a.id] || 0) + 8, -100, 100); a.rel[b.id] = R.clamp((a.rel[b.id] || 0) + 8, -100, 100);
      st.tributeDemands.splice(idx, 1);
      addLog(st, 'diplo', '【纳贡】' + b.name + '向' + a.name + '献金 ' + d.amount + '，换得 5 年停战。', b.id);
      notify(st, b.id, '已向' + a.name + '献金 ' + d.amount + '，两国停战 5 年。');
      return { ok: true, msg: '已纳贡，停战 5 年' };
    }
    st.tributeDemands.splice(idx, 1);
    a.rel[b.id] = R.clamp((a.rel[b.id] || 0) - 25, -100, 100);
    a.warPlan = a.warPlan || {}; a.warPlan[b.id] = st.turn + 1;
    addLog(st, 'diplo', '【拒贡】' + b.name + '拒绝' + a.name + '的索贡，两国交恶。', b.id);
    notify(st, b.id, '拒绝索贡：' + a.name + '大为不悦，恐将用兵。');
    return { ok: true, msg: '已拒绝索贡' };
  }
  // 0.5.0 防守可读：敌军逼近己城（≤3 格）与城防过低（hp < 60%）
  function warThreats(st, civ) {
    var out = { approaching: [], weak: [] };
    if (!civ || !civ.alive) return out;
    var myCities = civ.cities.map(function (id) { return getCity(st, id); }).filter(Boolean);
    st.armies.forEach(function (a) {
      if (a.owner === civ.id || a.owner === null || !a.divisions.length) return;
      if (a.owner !== -1 && !isWar(st, civ.id, a.owner)) return;
      for (var i = 0; i < myCities.length; i++) {
        var d = M.tileDist(st, a.tile, myCities[i].tile);
        if (d <= 3) { out.approaching.push({ name: a.owner === -1 ? '流寇' : getCiv(st, a.owner).name, city: myCities[i].name, dist: d, divisions: a.divisions.length }); break; }
      }
    });
    myCities.forEach(function (c) { if (c.hp < c.maxHp * 0.6) out.weak.push(c.name); });
    return out;
  }
  // 0.5.0 一键应对：紧急征召（花金+人力，立刻编成一队；3 年一次）
  function emergencyLevy(st, civ, cityId) {
    if (!civ || !civ.alive) return { ok: false, msg: '无此国' };
    if (civ.lastLevyTurn !== undefined && st.turn - civ.lastLevyTurn < 3) return { ok: false, msg: '紧急征召需间隔 3 年（上次在第 ' + civ.lastLevyTurn + ' 回合）' };
    var city = cityId ? getCity(st, cityId) : getCity(st, civ.capitalCityId || civ.cities[0]);
    if (!city || city.owner !== civ.id) return { ok: false, msg: '没有可征召的城邑' };
    var tplId = null;
    civ.templates.forEach(function (tid) { if (tplId) return; var t = st.templates[tid]; if (t && t.name === '步弓队' && templateAvailable(st, civ, t)) tplId = tid; });
    if (!tplId) civ.templates.forEach(function (tid) { if (tplId) return; var t = st.templates[tid]; if (t && templateAvailable(st, civ, t)) tplId = tid; });
    if (!tplId) return { ok: false, msg: '没有可用的编制' };
    var tc = LC.deriveTemplate(st.templates[tplId].comp);
    var goldCost = Math.max(30, Math.round(tc.gold * 1.5)), mpCost = Math.max(12, Math.round(tc.manpower * 1.2));
    if (civ.gold < goldCost) return { ok: false, msg: '国库不足（需 ' + goldCost + ' 金）' };
    if (civ.manpower < mpCost) return { ok: false, msg: '人力不足（需 ' + mpCost + '）' };
    civ.gold -= goldCost; civ.manpower -= mpCost; civ.lastLevyTurn = st.turn;
    spawnDivisionAt(st, civ, city, tplId);
    addLog(st, 'army', civ.name + '紧急征召乡勇，在' + city.name + '编成一队新军（耗 ' + goldCost + ' 金、' + mpCost + ' 人力）。', civ.id);
    notify(st, civ.id, '紧急征召：' + city.name + ' 编成一队「' + st.templates[tplId].name + '」（花费 ' + goldCost + ' 金、' + mpCost + ' 人力）');
    return { ok: true, msg: '紧急征召：' + city.name + ' 编成一队「' + st.templates[tplId].name + '」' };
  }
