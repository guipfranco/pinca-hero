import assert from 'node:assert/strict';
import { Gestos, Partida, medir, limitesDe, PADRAO } from './logica.js';
import { montarMusica, NIVEIS, DIFICULDADES } from './musica.js';
// Cada nível: [menor intervalo entre trocas, mapa]. A mão só faz o que dá tempo.
const MENOR = [.79, .39, .27, .19], totais = [];
DIFICULDADES.forEach((D, d) => {
  const { notas, melodia, duracao } = montarMusica(d);
  assert(notas.every(n => n.pista >= 0 && n.pista < 4 && n.t < duracao));
  assert.notEqual(notas[0].pista, 3, 'a partida começa com a mão aberta');
  for (let i = 1; i < notas.length; i++) {
    const [a, b] = [notas[i - 1], notas[i]], abreFecha = a.pista + b.pista === 3 && a.pista * b.pista === 0;
    assert.notEqual(a.pista, b.pista, `${D.nome}: gesto repetido em ${b.t}`);
    assert(b.t - a.t > (d === 1 && !abreFecha ? .47 : MENOR[d]), `${D.nome}: troca rápida demais em ${b.t}`);
  }
  if (d === 3) assert.deepEqual(notas.map(n => n.t), [...new Set(melodia.map(n => n.t))], 'no expert toda nota da melodia é um gesto');
  totais.push(notas.length); console.log(D.nome, notas.length, 'notas; por parte', NIVEIS.map((_, i) => notas.filter(n => n.nivel === i).length).join(' '));
});
assert(totais.every((n, i) => !i || n > totais[i - 1]), 'cada nível tem mais notas que o anterior');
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
// Partida inteira com câmera de 30 fps, 80 ms de atraso, mão imprecisa e um quadro de borrão em cada troca
DIFICULDADES.forEach((D, d) => {
  const j = new Partida(montarMusica(d).notas, { atraso: .05, janela: D.janela }), l = new Gestos(limitesDe(POSES)), trocas = j.notas.map(n => ({ t: n.t + (r() - .5) * .06, pista: n.pista }));
  let i = -1, borrao = false;
  for (let q = 0; q < 62 * 30; q++) {
    const t = q / 30; let de = i;
    while (i + 1 < trocas.length && trocas[i + 1].t <= t) i++;
    borrao = i !== de; const A = POSES[de < 0 ? 3 : trocas[de].pista], B = POSES[i < 0 ? 3 : trocas[i].pista];
    j.avancar(t + .08); for (const g of l.atualizar(borrao ? A.map((v, k) => (v + B[k]) / 2) : B)) j.tocar(g, t + .08);
  }
  j.avancar(999); const { geral } = j.resumo(); console.log(D.nome, 'simulado:', geral.acertos, 'de', geral.total); assert(geral.acertos >= geral.total * .97);
});
// Calibração sem separação entre os gestos cai no padrão
assert.deepEqual(limitesDe([POSES[3], POSES[3], POSES[3], POSES[3]]), PADRAO);
console.log('ok');
