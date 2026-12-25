import assert from 'node:assert/strict';
import { Juiz } from './grieg.js';
import * as A from './areas-logica.js'; import * as V from './toque-logica.js';
const pares = (x, f) => { for (let i = 1; i < x.length; i++) f(x[i - 1], x[i]); };
{ // ---- áreas ----
  const m = A.montar(); console.log('áreas:', m.notas.length, 'gestos,', m.notas.filter(n => n.quem === 'cabeca').length, 'de cabeça,', m.duracao.toFixed(1), 's');
  for (const q of [0, 1, 'cabeca']) pares(m.notas.filter(n => n.quem === q), (a, b) => { assert(b.t - a.t >= .5, `${q}: curto demais em ${b.t.toFixed(1)} (${(b.t - a.t).toFixed(2)})`); assert(q === 'cabeca' ? a.lado !== b.lado : a.linha !== b.linha, `${q}: repete a área em ${b.t.toFixed(1)}, parte ${b.parte + 1}`); });
  assert.equal(A.zona(0, [.2, .1]), 0); assert.equal(A.zona(1, [.8, .9]), 2); assert.equal(A.zona(0, [.8, .5]), -1); assert.equal(A.zona(0, null), -1);
  const corpo = (dx, g) => { const P = Array.from({ length: 33 }, () => [0, 0]); P[11] = [.45, .8]; P[12] = [.88, .8]; P[0] = [.665 + dx, .45]; P[7] = [.60 + dx, .43 - g]; P[8] = [.73 + dx, .43 + g]; return P; };
  assert(Math.abs(A.balanco(corpo(0, 0))) < .05); assert(A.balanco(corpo(.05, .02)) > A.LIMIAR); assert(A.balanco(corpo(-.05, -.02)) < -A.LIMIAR);
}
{ // ---- toque ----
  const m = V.montar(); console.log('toque:', m.notas.length, 'gestos,', ['toque', 'palma', 'voz'].map(k => k + ' ' + m.notas.filter(n => n.tipo === k).length).join(', '));
  pares(m.notas, (a, b) => assert(b.t - a.t >= .55, `curto demais em ${b.t.toFixed(1)} (${(b.t - a.t).toFixed(2)})`));
  const mao = (x, y, ang, s = .16) => { const P = Array.from({ length: 21 }, () => [x, y]), r = ang * Math.PI / 180, at = (l, w) => [x + Math.sin(r) * l * s + Math.cos(r) * w * s, y - Math.cos(r) * l * s + Math.sin(r) * w * s]; P[5] = at(1, -.3); P[9] = at(1, 0); P[17] = at(.85, .4); P[8] = at(1.75, -.3); P[12] = at(1.9, 0); P[16] = at(1.75, .25); return P; };
  assert.deepEqual([0, 40, 85, -88].map(a => V.pose(mao(.6, .6, a))), [0, 1, 2, 2]);
  // Mão que toca vem da direita, com a ponta dos dedos mirando cada zona, nas três posições. Some nos últimos quadros antes do contato, como na câmera real.
  let ok = 0, n = 0;
  for (const ang of [0, 40, 85]) for (const z of [0, 1, 2]) for (const some of [0, 1, 2, 3]) {
    const inst = mao(.6, .7, ang), alvo = V.pontoZona(inst, z), dir = [Math.cos(ang * Math.PI / 180), Math.sin(ang * Math.PI / 180)], c = new V.Contato();
    for (let i = 0; i <= 14; i++) { const f = Math.max(0, 1 - i / 10), q = [alvo[0] + dir[0] * f * .5, alvo[1] + dir[1] * f * .5], T = mao(q[0] + dir[0] * .3, q[1] + dir[1] * .3, ang - 90, .16); const dx = q[0] - T[12][0], dy = q[1] - T[12][1]; T.forEach(p => { p[0] += dx; p[1] += dy; }); const oculto = i >= 11 - some; c.atualizar(oculto && i % 2 ? null : inst, oculto && some ? null : T, i / 30); }
    n++; const e = c.eventos.filter(x => x.tipo === 'toque'); if (e.length === 1 && e[0].zona === z) ok++; else console.log('falhou', { ang, z, some }, e);
  }
  console.log('contatos certos:', ok, 'de', n); assert(ok >= n * .9);
  const c = new V.Contato(); for (let i = 0; i < 12; i++) { const g = .5 - i * .04; c.atualizar(mao(.6 - g / 2, .7, 0), i > 9 ? null : mao(.6 + g / 2, .7, 0), i / 30); } assert.equal(c.eventos.filter(e => e.tipo === 'palma').length, 1);
  // Ouvido: palma curta por cima de música constante, sem repetir; voz sustentada não é palma.
  const o = new V.Ouvido(.06); let palmas = 0, voz = 0; for (let i = 0; i < 300; i++) { const t = i / 60, r = o.ouvir(i % 60 === 30 ? .4 : i % 60 === 31 ? .2 : .01 + .005 * (i % 3), i > 240 ? .12 : .01, t); palmas += r.palma; voz += r.voz; } assert.equal(palmas, 5); assert(voz > 20);
}
{ const j = new Juiz([{ t: 1 }, { t: 2 }, { t: 3 }].map(n => ({ ...n, estado: null })), .08); for (let t = 0; t < 4; t += 1 / 60) j.atualizar(t, n => (n.t === 1 && t > 1.05) || (n.t === 2 && t > 1.7)); assert.deepEqual(j.conta(), { total: 3, acertos: 2 }); }
console.log('ok');
