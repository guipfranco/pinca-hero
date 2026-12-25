import assert from 'node:assert/strict';
import { montarMusica, Partida, Rastreador, ideal, ponto, distTrecho, dist, T } from './maos-logica.js';
const { notas, duracao } = montarMusica();
for (const n of notas) for (let f = 0; f <= 1; f += .1) { const [x, y] = ponto(n, f); assert(x > .08 && x < .92 && y > .15 && y < .82, `fora da tela: batida ${n.t / T}`); }
for (const m of [0, 1]) { const x = notas.filter(n => n.mao === m); for (let i = 1; i < x.length; i++) { const g = x[i].t - x[i - 1].fim; assert(g >= T * .99, `mão ${m} sem tempo na batida ${x[i].t / T}`); assert(dist(ponto(x[i - 1], 1), x[i].pontos[0]) / g < 1.3, `salto rápido demais na batida ${x[i].t / T}`); } }
console.log(notas.length, 'notas,', notas.filter(n => n.rastro).length, 'rastros,', duracao.toFixed(1), 's');
assert(distTrecho([.5, .5], [.2, .5], [.8, .5]) < 1e-9);
// Câmera a 30 fps com 80 ms de atraso, ordem das mãos embaralhada, 8% de quadros perdidos e 10% de rótulos errados.
let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
const jogar = (parado) => {
  const p = new Partida(montarMusica().notas), k = new Rastreador(['L', 'R']); let prox = -2, trocas = 0;
  for (let t = -2; t < duracao + 1; t += 1 / 60) {
    if (t >= prox) { prox += 1 / 30; const v = [0, 1].map(m => parado ? [m ? .7 : .3, .5] : ideal(p.notas, m, t - .08));
      const d = v.map((q, m) => ({ p: q.map(c => c + (r() - .5) * .02), rotulo: 'LR'[r() < .1 ? 1 - m : m], m })).filter(() => r() > .08); if (r() < .5) d.reverse();
      k.atualizar(d, t); for (const m of [0, 1]) if (k.maos[m]?.t === t && k.maos[m].det.m !== m) trocas++; }
    p.atualizar(t, [k.posicao(0, t), k.posicao(1, t)]);
  }
  return { ...p.resumo(), trocas };
};
const bom = jogar(false), ruim = jogar(true);
console.log('ideal:', bom.geral, 'cobertura', bom.coberturaRastros.toFixed(2), 'movimento', bom.batidasComMovimento.toFixed(2), 'mãos trocadas em', bom.trocas, 'leituras', JSON.stringify(bom.erros)); console.log('parado:', ruim.geral);
assert(bom.geral.acertos / bom.geral.total > .95); assert(ruim.geral.acertos / ruim.geral.total < .15); assert(bom.trocas < 15);
console.log('ok');
