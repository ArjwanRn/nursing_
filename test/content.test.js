// Catches typing mistakes in public/data after adding lectures or questions
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const P = new URL('../public/', import.meta.url), read = f => fs.readFileSync(new URL(f, P), 'utf8');
const D = vm.runInNewContext(['settings', 'courses', 'questions', 'comparisons', 'notes'].map(f => read(`data/${f}.js`)).join('\n') + '\n;({C,SF,POOL,DF,NT,EX,UV,HO,FX,FN})');
const ids = new Set(D.C.map(c => c.id));

test('questions are complete', () => {
  const keys = new Set();
  for (const p of D.POOL) {
    assert.ok(ids.has(p.c), `unknown course in pack ${p.k}`); assert.ok(!keys.has(p.k), `pack key repeated: ${p.k}`); keys.add(p.k);
    const lec = D.C.find(c => c.id === p.c).l; assert.ok(lec.some(x => x[2].split(' ')[0] === p.l), `pack ${p.k}: no lecture ${p.l}`);
    (p.q || []).forEach((q, i) => {
      assert.ok(q[0] && q[1], `${p.k} question ${i}: text`);
      assert.ok(Array.isArray(q[2]) && q[2].length && q[2].every(Boolean), `${p.k} question ${i}: options`);
      assert.equal(new Set(q[2]).size, q[2].length, `${p.k} question ${i}: repeated option`);
    });
  }
  for (const p of D.POOL) for (const f of p.from || []) assert.ok(keys.has(f), `${p.k}: from ${f}`);
});
test('lecture files exist and are linked', () => {
  for (const [id, s] of Object.entries(D.SF)) { assert.ok(fs.existsSync(new URL(s.f, P)), s.f); assert.ok(D.C.some(c => c.l.some(x => x[3] === id)), id); }
});
test('comparisons, notes and dates are valid', () => {
  for (const d of [...D.DF, ...D.NT]) assert.ok(ids.has(d.c));
  for (const d of [...D.UV.map(u => u[0]), ...Object.values(D.FX), D.FN]) assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
});
test('every file the offline copy needs exists', () => {
  const core = vm.runInNewContext('let self={addEventListener(){}};' + read('sw.js') + ';CORE.concat(PICS)');
  for (const f of core) if (f !== './') assert.ok(fs.existsSync(new URL(f, P)), f);
  for (const m of read('index.html').matchAll(/(?:src|href)="([^"]+)"/g)) { assert.ok(fs.existsSync(new URL(m[1], P)), m[1]); }
});
test('page scripts load together without clashing names', () => {
  const files = [...read('index.html').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(f => f !== 'js/intro.js');
  new vm.Script(files.map(read).join('\n'));
});
