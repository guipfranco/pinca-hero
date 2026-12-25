import assert from 'node:assert/strict';
import { Gestos, Partida, medir, limitesDe, PADRAO } from './logica.js';
import { montarMusica, NIVEIS } from './musica.js';
const { notas, duracao } = montarMusica();
assert(notas.every(n => n.pista >= 0 && n.pista < 4 && n.t < duracao));
for (let i = 1; i < notas.length; i++) {
  const [a, b] = [notas[i - 1], notas[i]], abreFecha = a.pista + b.pista === 3 && a.pista * b.pista === 0;
  assert.notEqual(a.pista, b.pista, `gesto repetido em ${b.t}`);
  assert(b.t - a.t > (abreFecha ? .39 : .47), `troca rápida demais em ${b.t}`);
}
assert.notEqual(notas[0].pista, 3, 'a partida começa com a mão aberta');
console.log(notas.length, 'notas em', duracao.toFixed(1), 's; por nível', NIVEIS.map((_, i) => notas.filter(n => n.nivel === i).length).join(' '));
// Jogador com 160 ms de atraso de câmera e ±40 ms de imprecisão: tudo deve entrar e o atraso deve convergir.
let p = new Partida(montarMusica().notas), s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
for (const n of p.notas) { p.avancar(n.t + .1); p.tocar(n.pista, n.t + .16 + (r() - .5) * .08); }
p.avancar(999); let z = p.resumo();
assert.equal(z.geral.acertos, z.geral.total); assert(Math.abs(z.atrasoFinal - .16) < .04, 'atraso ' + z.atrasoFinal);
// Ninguém joga: tudo erro. Gesto errado: conta como troca.
p = new Partida(montarMusica().notas); p.avancar(999); assert.equal(p.resumo().geral.acertos, 0);
p = new Partida(montarMusica().notas); p.tocar(1, .1); p.avancar(.5); assert.deepEqual(p.resumo().trocas[0], { esperado: 0, visto: [1] });
// Gestos: mão sintética com cada dedo dobrado por um ângulo em cada junta
function mao(ind, med, anel, mind, escala = 1) {
  const m = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
  [ind, med, anel, mind].forEach((graus, k) => { let x = 0, y = 0, a = 0; [.045, .025, .02].forEach((c, j) => { m[5 + k * 4 + j] = { x: k * .02 * escala, y: x, z: y }; a += graus * Math.PI / 180; x += c * escala * Math.cos(a); y += c * escala * Math.sin(a); }); m[8 + k * 4] = { x: k * .02 * escala, y: x, z: y }; });
  return m;
}
const POSES = [mao(90, 90, 90, 90), mao(5, 90, 80, 80), mao(5, 5, 80, 70), mao(5, 5, 5, 8)].map(medir);
POSES.forEach((d, i) => assert.equal(new Gestos().ler(d), i, 'gesto ' + i));
// Anelar e mindinho só meio fechados: continua valendo dois dedos e apontar
assert.equal(new Gestos().ler(medir(mao(5, 5, 50, 45))), 2); assert.equal(new Gestos().ler(medir(mao(5, 80, 45, 40))), 1);
// Medida não depende do tamanho da mão
medir(mao(5, 40, 60, 20)).forEach((v, i) => assert(Math.abs(v - medir(mao(5, 40, 60, 20, 2))[i]) < 1e-9));
// A troca dispara uma vez, manter não repete, e um quadro de passagem não conta
const k = new Gestos(limitesDe(POSES));
assert.deepEqual(k.atualizar(POSES[0]), []); assert.deepEqual(k.atualizar(POSES[0]), [0]); assert.deepEqual(k.atualizar(POSES[0]), []);
assert.deepEqual(k.atualizar(POSES[1]), []); assert.deepEqual(k.atualizar(POSES[3]), []); assert.deepEqual(k.atualizar(POSES[3]), [3]);
// Todas as trocas possíveis entre dois gestos
for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (a !== b) { const x = new Gestos(limitesDe(POSES)); [a, a, a].forEach(i => x.atualizar(POSES[i])); assert.deepEqual([b, b, b].flatMap(i => x.atualizar(POSES[i])), [b]); }
// Calibração sem separação entre os gestos cai no padrão
assert.deepEqual(limitesDe([POSES[3], POSES[3], POSES[3], POSES[3]]), PADRAO);
console.log('ok');
