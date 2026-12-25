import assert from 'node:assert/strict';
import { Pincas, Partida, medir } from './logica.js';
import { montarMusica, NIVEIS } from './musica.js';
const { notas, duracao } = montarMusica();
assert(notas.every(n => n.pista >= 0 && n.pista < 4 && n.t < duracao));
for (let p = 0; p < 4; p++) { const x = notas.filter(n => n.pista === p); for (let i = 1; i < x.length; i++) assert(x[i].t - x[i - 1].t > .38, `dedo ${p + 1} repetido rápido demais em ${x[i].t}`); }
console.log(notas.length, 'notas em', duracao.toFixed(1), 's; por nível', NIVEIS.map((_, i) => notas.filter(n => n.nivel === i).length).join(' '));
// Jogador com 160 ms de atraso de câmera e ±40 ms de imprecisão: tudo deve entrar e o atraso deve convergir.
let p = new Partida(montarMusica().notas), s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
for (const n of p.notas) { p.avancar(n.t + .1); p.tocar(n.pista, n.t + .16 + (r() - .5) * .08); }
p.avancar(999); let z = p.resumo();
assert.equal(z.geral.acertos, z.geral.total); assert(Math.abs(z.atrasoFinal - .16) < .04, 'atraso ' + z.atrasoFinal);
// Ninguém joga: tudo erro. Dedo errado: conta como troca.
p = new Partida(montarMusica().notas); p.avancar(999); assert.equal(p.resumo().geral.acertos, 0);
p = new Partida(montarMusica().notas); p.tocar(1, .1); p.avancar(.5); assert.deepEqual(p.resumo().trocas[0], { esperado: 0, visto: [1] });
// Pinças: um toque por encosto, vizinho próximo não dispara, dupla dispara, tremor não repete.
const k = new Pincas([1, 1.1, 1.1, 1.1], [.2, .2, .2, .2]);
assert.deepEqual(k.atualizar([.2, .5, .9, 1]), [0]); assert.deepEqual(k.atualizar([.3, .5, .9, 1]), []);
assert.deepEqual(k.atualizar([.24, .5, .9, 1]), []); k.atualizar([.9, .9, .9, 1]);
assert.deepEqual(k.atualizar([.22, .26, .9, 1]), [0, 1]); k.atualizar([1, 1, 1, 1]);
assert.deepEqual(k.atualizar([1, .42, .2, .9]), [2]);
// Medida não depende do tamanho da mão
const m = Array.from({ length: 21 }, (_, i) => ({ x: i * .01, y: (i * i % 7) * .02, z: 0 })), g = m.map(a => ({ x: a.x * 2, y: a.y * 2, z: 0 }));
medir(m, m, 1).forEach((v, i) => assert(Math.abs(v - medir(g, g, 1)[i]) < 1e-9));
console.log('ok');
