/* 王冠与山河 · 国史与史评引擎（第三轮叙事）
 * 负责：国君去世史评、当前国君评语、亡国者列传与亡国典礼数据。纯逻辑，无 DOM。
 * 文案：白话，编年史体（冷静、抽离、时间感强）。 */
(function (root) {
  'use strict';
  var LC = root.LC = root.LC || {};
  var C = LC.C;
  var Ch = LC.Chronicle = {};

  function verdictOf(ch, stats) {
    if (!ch) return '事迹失考';
    var score = stats.martial * 1.6 + stats.stewardship * 1.8 + stats.intrigue * 1.2 + stats.charisma * 1.2 + stats.prowess * 0.7;
    var best = '守成之主';
    if (score >= 34) best = '一代雄主';
    else if (score >= 27) best = '明君';
    else if (score >= 21) best = '守成之主';
    else best = '庸主';
    return best;
  }
  function traitWord(ch) {
    if (!ch || !ch.traits || !ch.traits.length) return '';
    var t = C.TRAITS[ch.traits[0]];
    return t ? t.name : '';
  }
  // 为已故国君作史评（返回完整一句）
  Ch.rulerEulogy = function (st, civ, ruler, startYear, endYear) {
    var years = Math.max(1, (endYear || st.year) - (startYear || 1));
    if (!ruler) return '史官记：' + civ.name + '有一位国君在位' + years + '年，事迹失考。';
    var s = LC.Game.charStats(st, ruler);
    var verdict = verdictOf(ruler, s);
    var trait = traitWord(ruler);
    var bits = [];
    bits.push(ruler.name + '在位' + years + '年');
    if (trait) bits.push('性情' + trait);
    bits.push('史官评他为' + verdict);
    var sciNote = '';
    if (civ.stability >= 65) sciNote = '国内大体安定';
    else if (civ.stability <= 30) sciNote = '晚年民心离散';
    return '史官记：' + bits.join('，') + (sciNote ? '；' + sciNote : '') + '。';
  };
  // 当前在位的即时评语（国史页用）
  Ch.currentReview = function (st, civ) {
    var ruler = LC.Game.getRuler(st, civ);
    if (!ruler) return '国君是谁，史书没有记下来。';
    var s = LC.Game.charStats(st, ruler);
    var verdict = verdictOf(ruler, s);
    var reign = Math.max(0, st.year - (ruler.crownedYear || 1));
    var cities = civ.cities.length;
    var lines = [];
    lines.push('当今国君' + ruler.name + '，被史官评为' + verdict + '，在位' + reign + '年，有城' + cities + '座，威望' + Math.round(civ.prestige) + '，民心' + Math.round(civ.stability) + '。');
    if (civ.stability < 30) lines.push('史官私记：民力已经疲惫，怨声渐渐起来。再不改弦更张，恐怕会出变故。');
    else if (civ.wars.length >= 2) lines.push('史官私记：四面都在打仗，国库一天天缩水，该想想缓兵的办法了。');
    else if (civ.stability >= 65 && civ.prestige >= 40) lines.push('史官私记：政事通畅，人心安定，列国侧目，中兴有望。');
    else lines.push('史官私记：这是守成的年月。该劝农桑、修法令，等时局变化。');
    return lines.join('\n');
  };
  // 亡国：定末君之评、写列传、设亡国典礼
  Ch.onCivDestroyed = function (st, civ, conqueror) {
    st.epitaphs = st.epitaphs || [];
    var hist = civ.rulerHistory || [];
    if (hist.length) {
      var last = hist[hist.length - 1];
      if (last.endYear === null) {
        last.endYear = st.year;
        var oldR = st.chars[last.charId] || null;
        last.eulogy = Ch.rulerEulogy(st, civ, oldR, last.startYear, st.year);
      }
    }
    var ruler = LC.Game.getRuler(st, civ);
    var reason = civ.stability < 25 ? '内政废弛，民怨沸腾，政权因此垮台' : (civ.wars.length > 1 ? '四面受敌，兵力撑不住，最终亡国' : (civ.gold <= 1 ? '国库长期空虚，军备废弛，终于被强邻吞并' : '国力一天天削弱，终于被强邻吞并'));
    var who = conqueror ? conqueror.name : '乱军';
    var text = civ.name + '是' + civ.dynasty + '氏建立的政权，从纪元初年立国，共延续' + Math.max(1, st.year - 1) + '年，到这一年灭亡。末代国君' + (ruler ? ruler.name : '某') + '丢掉了国家，被' + who + '吞并。' + reason + '。史官评论：' + (ruler ? (verdictOf(ruler, LC.Game.charStats(st, ruler)) + '之君') : '守成之主') + '，不是没有才能，而是没能保住大势。';
    st.epitaphs.push({ turn: st.year, civId: civ.id, name: civ.name, dynasty: civ.dynasty, text: text });
    LC.Game.addLog(st, 'diplo', '【亡国】' + text, conqueror ? conqueror.id : civ.id);
    st.ceremony = { id: 'fall-' + civ.id + '-' + st.turn, kind: 'fall', title: '国殇 · ' + civ.name + '亡国', body: text, civId: civ.id, turn: st.year };
  };
  // 0.5.1 终局编年史与史评总结（供功业评定/胜利弹窗使用）
  Ch.endSummary = function (st, civ) {
    if (!st || !civ) return { lines: [], verdict: '' };
    var years = Math.max(1, st.year - 1);
    var rh = civ.rulerHistory || [];
    var lines = [];
    var first = rh[0];
    lines.push((first ? first.name : '太祖') + '在纪元初年立国；到这一年已' + years + '年，共传' + Math.max(1, rh.length) + '代。');
    var cities = 0, wonders = 0;
    (civ.cities || []).forEach(function (cid) {
      var c = LC.Game.getCity(st, cid);
      if (c) { cities++; wonders += (c.wonders || []).length; }
    });
    lines.push('终局时，国家有城' + cities + '座，威望' + Math.round(civ.prestige || 0) + '，稳定' + Math.round(civ.stability || 0) + '，奇观' + wonders + '座。');
    if (rh.length) {
      var names = rh.slice(-6).map(function (r) { return r.name + '（' + r.startYear + '—' + (r.endYear === null ? '今' : r.endYear) + '）'; });
      lines.push('历代国君：' + names.join('、') + (rh.length > 6 ? '等' : '') + '。');
    }
    var highs = (st.log || []).filter(function (l) {
      return /【(奇观|陷城|宣战|议和|国丧|时代)】/.test(l.x || '');
    }).slice(-8);
    if (highs.length) lines.push('大事记：' + highs.map(function (l) { return l.x; }).join('；') + '。');
    var ev = LC.Game.evaluate(st);
    var rank = 1 + ev.rows.findIndex(function (r) { return r.civId === civ.id; });
    var verdict = rank === 1 ? '史评：国家富足、军队强盛，功业列国第一，称得上一代雄主。' :
      (rank === 2 ? '史评：励精图治，国势蒸蒸日上，称得上一代贤君。' :
        (rank === 3 ? '史评：守成有方，国家大体安定；变法与武功都没有做完，后人论起，功过参半。' :
          '史评：国势不振，好在宗庙还在，往后仍有机会。'));
    return { lines: lines, verdict: verdict, rank: rank };
  };
})(typeof window !== 'undefined' ? window : globalThis);
