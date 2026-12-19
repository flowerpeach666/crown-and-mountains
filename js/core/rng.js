/* 王冠与山河 · 确定性随机数与哈希（core，无 DOM 依赖）
 * 同一 seed 永远得到同一世界：所有随机都走 state.rng，不调用 Math.random。 */
(function (root) {
  'use strict';
  var LC = root.LC = root.LC || {};

  function hashStr(str) {
    var h = 2166136261 >>> 0;
    str = String(str);
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // 整数坐标哈希 -> [0,1)
  function hash2(x, y, seed) {
    var h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  // mulberry32，状态存于 st.rng（可序列化）
  function rand(st) {
    st.rng = (st.rng + 0x6D2B79F5) >>> 0;
    var t = st.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function randInt(st, n) { return Math.floor(rand(st) * n); }
  function randRange(st, a, b) { return a + rand(st) * (b - a); }
  function pick(st, arr) { return arr[Math.floor(rand(st) * arr.length)]; }
  function chance(st, p) { return rand(st) < p; }
  function shuffle(st, arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rand(st) * (i + 1));
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function round2(v) { return Math.round(v * 100) / 100; }

  LC.Rng = {
    hashStr: hashStr, hash2: hash2, rand: rand, randInt: randInt, randRange: randRange,
    pick: pick, chance: chance, shuffle: shuffle, clamp: clamp, round2: round2
  };
})(typeof window !== 'undefined' ? window : globalThis);
