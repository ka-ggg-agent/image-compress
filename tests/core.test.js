const assert = require('assert');
const c = require('../core.js');

assert.strictEqual(c.formatBytes(500), '500 B');
assert.strictEqual(c.formatBytes(2048), '2.0 KB');
assert.strictEqual(c.formatBytes(3 * 1024 * 1024), '3.00 MB');
assert.deepStrictEqual(c.targetDims(4000, 3000, 1920), { width: 1920, height: 1440 });
assert.deepStrictEqual(c.targetDims(800, 600, 1920), { width: 800, height: 600 }); // 不放大
assert.deepStrictEqual(c.targetDims(800, 600, 0), { width: 800, height: 600 });
assert.strictEqual(c.outputName('照片 1.PNG', 'webp'), '照片 1-compressed.webp');
assert.strictEqual(c.outputName('a.jpeg', 'jpeg'), 'a-compressed.jpg');
assert.strictEqual(c.savingsPct(1000, 250), 75);
assert.strictEqual(c.savingsPct(1000, 1200), -20);
// crc32 已知向量 "123456789" -> 0xCBF43926
assert.strictEqual(c.crc32(new TextEncoder().encode('123456789')), 0xCBF43926);
const nq = c.nextQuality(0.1, 0.95, 500000, 200000);
assert.ok(nq && nq.quality < 0.95 && nq.hi < 0.95);
assert.strictEqual(c.nextQuality(0.5, 0.51, 1, 2), null);
console.log('core tests passed');
