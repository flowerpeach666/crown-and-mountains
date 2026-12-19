/* 王冠与山河 · 国史与史评引擎（第三轮叙事）
 * 负责：君主驾崩史评、当前国君评语、亡国者列传与国殇典礼数据。纯逻辑，无 DOM。 */
(function (root) {
  'use strict';
  var LC = root.LC = root.LC || {};
  var C = LC.C;
  var Ch = LC.Chronicle = {};

  function verdictOf(ch, stats) {
    if (!ch) return '无考';
    var score = stats.martial * 1.6 + stats.stewardship * 1.8 + stats.intrigue * 1.2 + stats.charisma * 1.2 + stats.prowess * 0.7;
    var best = '中主';
    if (score >= 34) best = '英主';
    else if (score >= 27) best = '明君';
    else if (score >= 21) best = '中主';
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
    if (!ruler) return '史官曰：' + civ.name + '某君在位' + years + '年，事迹无考。';
    var s = LC.Game.charStats(st, ruler);
    var verdict = verdictOf(ruler, s);
    var trait = traitWord(ruler);
    var bits = [];
    bits.push(ruler.name + '在位' + years + '年');
    if (trait) bits.push('性' + trait);
    bits.push('史臣以为' + verdict);
    var sciNote = '';
    if (civ.stability >= 65) sciNote = '境内粗安';
    else if (civ.stability <= 30) sciNote = '末年民心离散';
    var last = '。';
    return '史官曰：' + bits.join('，') + (sciNote ? '；' + sciNote : '') + last;
  };
  // 当前在位的即时评语（国史页用）
  Ch.currentReview = function (st, civ) {
    var ruler = LC.Game.getRuler(st, civ);
    if (!ruler) return '国君失考。';
    var s = LC.Game.charStats(st, ruler);
    var verdict = verdictOf(ruler, s);
    var reign = Math.max(0, st.year - (ruler.crownedYear || 1));
    var cities = civ.cities.length;
    var lines = [];
    lines.push('今上' + ruler.name + '，' + verdict + '之资，在位' + reign + '年，城' + cities + '座，威' + Math.round(civ.prestige) + '，民' + Math.round(civ.stability) + '。');
    if (civ.stability < 30) lines.push('史官私记：民力已疲，怨声渐起，若不改弦更张，恐生变故。');
    else if (civ.wars.length >= 2) lines.push('史官私记：四邻交兵，府库日削，当思缓兵之计。');
    else if (civ.stability >= 65 && civ.prestige >= 40) lines.push('史官私记：政通人和，诸侯侧目，中兴可期。');
    else lines.push('史官私记：守成之世，宜劝农桑、修法令，以待时变。');
    return lines.join('\n');
  };
  // 亡国：定末君之评、写列传、设国殇典礼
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
    var reason = civ.stability < 25 ? '内政不修，民怨沸腾，社稷遂倾' : (civ.wars.length > 1 ? '四面受敌，力不能支，终至社稷倾覆' : (civ.gold <= 1 ? '府库久虚，甲兵不修，终为强邻所并' : '国力日削，终为强邻所并'));
    var who = conqueror ? conqueror.name : '乱军';
    var text = civ.name + '，' + civ.dynasty + '氏之社稷，自纪元初立，凡' + Math.max(1, st.year - 1) + '年而亡。末代国君' + (ruler ? ruler.name : '某') + '失其社稷，为' + who + '所并。' + reason + '。史臣论曰：' + (ruler ? (verdictOf(ruler, LC.Game.charStats(st, ruler)) + '之君') : '守成之主') + '，非无才也，而失其势。';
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
    lines.push((first ? first.name : '太祖') + '于纪元初年立国；历' + years + '年，传' + Math.max(1, rh.length) + '世。');
    var cities = 0, wonders = 0;
    (civ.cities || []).forEach(function (cid) {
      var c = LC.Game.getCity(st, cid);
      if (c) { cities++; wonders += (c.wonders || []).length; }
    });
    lines.push('终局有城' + cities + '座，威望' + Math.round(civ.prestige || 0) + '，稳定' + Math.round(civ.stability || 0) + '，奇观' + wonders + '座。');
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
    var verdict = rank === 1 ? '史评：国富兵强，功业列国第一，可谓一代雄主。' :
      (rank === 2 ? '史评：励精图治，国势蒸蒸日上，足称一时之贤君。' :
        (rank === 3 ? '史评：守成有方，社稷粗安；变法武功未竟，后世论之，功过参半。' :
          '史评：国势不振，幸宗庙尚存，来者犹可追。'));
    return { lines: lines, verdict: verdict, rank: rank };
  };
})(typeof window !== 'undefined' ? window : globalThis);
