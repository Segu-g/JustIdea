const C = require('./core.js'); const assert = require('assert');
let s = C.initialState(); s.items[0].durationSec = 100; s.items[0].bell1Sec = 30; s.items[0].bell2Sec = 10;
const T0 = 1e12;
assert.equal(C.view(s, T0).phase, 'normal'); assert.equal(C.view(s, T0).status, 'idle');
s = C.start(s, T0);
assert.equal(C.view(s, T0 + 1000).text, '1:39');
assert.equal(C.view(s, T0 + 69999).phase, 'normal');
assert.equal(C.view(s, T0 + 70000).phase, 'bell1');
assert.equal(C.view(s, T0 + 90000).phase, 'bell2');
assert.equal(C.view(s, T0 + 100000).phase, 'over');
assert.equal(C.view(s, T0 + 100000).text, '+0:00');
assert.equal(C.view(s, T0 + 125000).text, '+0:25');
// 一時停止・再開
let p = C.pause(s, T0 + 20000); assert.equal(C.view(p, T0 + 999999).text, '1:20');
p = C.start(p, T0 + 30000); assert.equal(C.view(p, T0 + 40000).text, '1:10');
// 次へ: 超過が累計に入る
let n = C.next(s, T0 + 125000); assert.equal(n.idx, 1); assert.equal(n.actualMs[0], 125000);
let v = C.view(n, T0 + 125000); assert.equal(v.drift, 25000); assert.equal(v.text, '10:00');
assert.equal(v.next, null);
// 前へ・範囲外
assert.equal(C.next(n, T0), n); assert.equal(C.prev(n, T0 + 126000).idx, 0);
// リセット
let r = C.reset(s); assert.equal(C.view(r, T0 + 5e6).text, '1:40'); assert.equal(r.status, 'idle');
assert.equal(C.fmt(3725000), '1:02:05');
console.log('all tests passed');
