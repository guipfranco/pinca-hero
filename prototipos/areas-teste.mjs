import assert from 'node:assert/strict';
import { Juiz } from './grieg.js';
import * as A from './areas-logica.js';
const pares = (x, f) => { for (let i = 1; i < x.length; i++) f(x[i - 1], x[i]); };
{ // ---- áreas ----
  const m = A.montar(); console.log('áreas:', m.notas.length, 'gestos,', m.notas.filter(n => n.quem === 'cabeca').length, 'de cabeça,', m.duracao.toFixed(1), 's');
  for (const q of [0, 1, 'cabeca']) pares(m.notas.filter(n => n.quem === q), (a, b) => { assert(b.t - a.t >= .5, `${q}: curto demais em ${b.t.toFixed(1)} (${(b.t - a.t).toFixed(2)})`); assert(q === 'cabeca' ? a.lado !== b.lado : a.linha !== b.linha, `${q}: repete a área em ${b.t.toFixed(1)}, parte ${b.parte + 1}`); });
  assert.equal(A.zona(0, [.2, .1]), 0); assert.equal(A.zona(1, [.8, .9]), 2); assert.equal(A.zona(0, [.8, .5]), -1); assert.equal(A.zona(0, null), -1);
  const corpo = (dx, g) => { const P = Array.from({ length: 33 }, () => [0, 0]); P[11] = [.45, .8]; P[12] = [.88, .8]; P[0] = [.665 + dx, .45]; P[7] = [.60 + dx, .43 - g]; P[8] = [.73 + dx, .43 + g]; return P; };
  assert(Math.abs(A.balanco(corpo(0, 0))) < .05); assert(A.balanco(corpo(.05, .02)) > A.LIMIAR); assert(A.balanco(corpo(-.05, -.02)) < -A.LIMIAR);
}
{ const j = new Juiz([{ t: 1 }, { t: 2 }, { t: 3 }].map(n => ({ ...n, estado: null })), .08); for (let t = 0; t < 4; t += 1 / 60) j.atualizar(t, n => (n.t === 1 && t > 1.05) || (n.t === 2 && t > 1.7)); assert.deepEqual(j.conta(), { total: 3, acertos: 2 }); }
console.log('ok');
