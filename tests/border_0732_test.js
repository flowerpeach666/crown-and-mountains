const fs = require('fs'), path = require('path');
let passed = 0, failed = 0;
function ok(c, n) { if (c) { passed++; console.log('ok - ' + n); } else { failed++; console.log('FAIL: ' + n); } }
const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui', 'map3d.js'), 'utf8');
ok(src.indexOf('effOwner[ct.i] = bestO') < 0, '0.7.32 border: lake->owner merge removed');
ok(src.indexOf('ownerCnt[nt.owner]') < 0, '0.7.32 border: no lake owner counting');
const i0 = src.indexOf('3D 国界：黑框'), i1 = src.indexOf('borderCornerSet', i0);
const block = src.slice(i0, i0 + 6000);
ok(i0 >= 0 && block.indexOf('__tileSeen(nb)') < 0, '0.7.32 border: no neighbor-seen edge skip');
ok(block.indexOf('effOwner[t.i]') >= 0, '0.7.32 border: still uses effOwner(=t.owner) source');
ok(src.indexOf('0.7.32 国界修复') >= 0, '0.7.32 border: fix comment marker present');
console.log('border 0.7.32 tests done, passed: ' + passed + (failed ? ', FAILED: ' + failed : ''));
process.exit(failed ? 1 : 0);
