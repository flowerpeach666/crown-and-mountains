// 固定 50 局试玩套件：10 个固定种子 × 5 策略（Node 规则层，逐个调用 playthrough_0.5_strategies.js）
// 用法：node tests/suite_50.js [tag]   tag 默认按当前版本号；结果写 tests/suite_50_<tag>.json / .md
process.env.NODE_NO_WARNINGS = '1';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const SEEDS = ['six-1', 'suite-01', 'suite-02', 'suite-03', 'suite-04', 'suite-05', 'suite-06', 'suite-07', 'suite-08', 'suite-09'];
const STRAT = path.join(__dirname, 'playthrough_0.5_strategies.js');
const J = p => require(path.join(__dirname, '..', 'js', 'core', p));
J('rng.js'); J('content.js');
const TAG = (process.argv[2] || ('v' + globalThis.LC.C.VERSION)).replace(/[^0-9A-Za-z_.-]/g, '_');

const PROF_NAMES = { turtle: '龟缩防守', balanced: '均衡发展', conquest: '军事征服', wide: '爆铺开拓', culture: '文化奇观' };
const PROFS = Object.keys(PROF_NAMES);
const rows = [];
const perSeed = [];

SEEDS.forEach((seed, si) => {
  const out = '_suite_tmp_' + seed + '.json';
  execFileSync(process.execPath, [STRAT, seed], {
    env: Object.assign({}, process.env, { PLAY_OUT: out }),
    cwd: path.join(__dirname, '..'), stdio: ['ignore', 'ignore', 'inherit'], timeout: 900000
  });
  const rr = JSON.parse(fs.readFileSync(path.join(__dirname, out), 'utf8'));
  fs.unlinkSync(path.join(__dirname, out));
  rr.forEach(r => { r.seed = seed; rows.push(r); });
  perSeed.push({ seed, results: rr.map(r => ({ profile: r.profile, alive: !!(r.alive && r.finished), year: r.year, score: r.final.score, rank: r.final.rank, cities: r.final.cities })) });
  console.log('[' + (si + 1) + '/' + SEEDS.length + '] ' + seed + ': ' + rr.map(r => PROF_NAMES[r.profile] + ' ' + (r.alive && r.finished ? '活' : '亡(' + r.year + ')') + ' ' + r.final.score + '分#' + r.final.rank).join(' | '));
});

function avg(a) { return a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length * 10) / 10 : 0; }
function agg(list) {
  const n = list.length;
  return {
    n,
    alive: list.filter(r => r.alive && r.finished).length,
    avgYear: avg(list.map(r => r.year)),
    avgScore: avg(list.map(r => r.final.score)),
    avgScoreAlive: avg(list.filter(r => r.alive && r.finished).map(r => r.final.score)),
    avgRank: avg(list.map(r => r.final.rank)),
    avgCities: avg(list.map(r => r.final.cities)),
    avgGold: avg(list.map(r => r.final.gold)),
    avgDiv: avg(list.map(r => r.final.divisions)),
    avgWonders: avg(list.map(r => r.final.wonders)),
    avgLeaderCities: avg(list.map(r => r.final.leaderCities)),
    avgLeaderScore: avg(list.map(r => r.final.leaderScore)),
    avgWarsOn: avg(list.map(r => r.warsDeclaredOnPlayer)),
    avgSiegesOn: avg(list.map(r => r.siegesOnPlayer || 0))
  };
}
const byProf = {};
PROFS.forEach(p => { byProf[p] = agg(rows.filter(r => r.profile === p)); });

// ---- 文本汇总 ----
const out = [];
out.push('# 固定 50 局试玩套件 · ' + TAG + '（10 种子 × 5 策略）');
out.push('');
out.push('- 脚本：`tests/suite_50.js`；种子：`' + SEEDS.join('`, `') + '`；调用 `tests/playthrough_0.5_strategies.js`（Node 规则层，自捏「照」、策略参数同 50 局套件，并回应 0.5.0 的宣战通报/索贡/求和弹窗）。');
out.push('- 总计：**' + rows.filter(r => r.alive && r.finished).length + '/' + rows.length + ' 存活到 201 年**。');
out.push('');
out.push('## 各策略汇总');
out.push('');
out.push('| 策略 | 存活 | 平均年终 | 平均分 | 存活局均分 | 平均名次 | 平均城 | 平均金 | 平均队 | 平均奇观 | 对手第一平均城 | 对手第一平均分 | 被宣战/局 | 被攻城/局 |');
out.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
PROFS.forEach(p => {
  const a = byProf[p];
  out.push('| ' + PROF_NAMES[p] + ' | ' + a.alive + '/' + a.n + ' | ' + a.avgYear + ' | ' + a.avgScore + ' | ' + a.avgScoreAlive + ' | ' + a.avgRank + ' | ' + a.avgCities + ' | ' + a.avgGold + ' | ' + a.avgDiv + ' | ' + a.avgWonders + ' | ' + a.avgLeaderCities + ' | ' + a.avgLeaderScore + ' | ' + a.avgWarsOn + ' | ' + a.avgSiegesOn + ' |');
});
out.push('');
out.push('## 逐种子结果（分/名次；亡括号内为亡国年）');
out.push('');
out.push('| 种子 | ' + PROFS.map(p => PROF_NAMES[p]).join(' | ') + ' |');
out.push('|---|' + PROFS.map(() => '---').join('|') + '|');
perSeed.forEach(s => {
  out.push('| ' + s.seed + ' | ' + PROFS.map(p => { const r = s.results.find(x => x.profile === p); return r ? (r.alive ? r.score + ' / #' + r.rank : '亡 ' + r.year) : '-'; }).join(' | ') + ' |');
});
out.push('');
out.push('> 口径：存活 = finished 且 alive；平均分/名次含 0 分亡国局；对手第一 = 终局/亡国时 LC.Game.evaluate 的第一名（亡国局取亡国当刻）。');
out.push('> 本套件与 `tests/playthrough_0.5_results.json` 的 six-1 五局部分重叠（six-1 是固定套件种子之一）。');
const txt = out.join('\n');
const mdPath = path.join(__dirname, 'suite_50_' + TAG + '.md');
const jsonPath = path.join(__dirname, 'suite_50_' + TAG + '.json');
fs.writeFileSync(mdPath, txt, 'utf8');
fs.writeFileSync(jsonPath, JSON.stringify({ tag: TAG, seeds: SEEDS, summary: byProf, perSeed, runs: rows }, null, 1), 'utf8');
console.log('\n' + txt);
console.log('\nwritten:', mdPath, jsonPath);
