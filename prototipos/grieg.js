// "Na Gruta do Rei da Montanha", Edvard Grieg (1875), domínio público. Semitons a partir da tônica da frase; null = pausa.
const _ = null;
const FRASE = {
  A: [0, 2, 3, 5, 7, 3, 7, _, 6, 2, 6, _, 5, 1, 5, _, 0, 2, 3, 5, 7, 3, 7, 12, 10, 7, 3, 7, 10, _, _, _],
  B: [0, 2, 4, 5, 7, 4, 7, _, 8, 4, 8, _, 7, 4, 7, _, 0, 2, 4, 5, 7, 4, 7, _, 8, 4, 8, _, 7, _, _, _],
};
const BAIXO = { A: [0, 7, 0, 7, 2, 2, 1, 1, 0, 7, 0, 7, 3, 10, 3, 10], B: [0, 7, 0, 7, 0, 8, 0, 7, 0, 7, 0, 7, 0, 8, 0, 7] };
// passo = duração da colcheia
export const PARTES = [['A', 59, .36], ['A', 59, .32], ['B', 66, .29], ['B', 66, .27], ['A', 71, .24], ['A', 71, .20]].map(([frase, tom, passo]) => ({ frase, tom, passo }));
export function montarGrieg() {
  const melodia = [], base = []; let t = 0;
  PARTES.forEach((P, parte) => {
    P.inicio = t;
    FRASE[P.frase].forEach((s, k) => { if (s !== _) melodia.push({ t: t + k * P.passo, dur: P.passo * (FRASE[P.frase][k + 1] === _ ? 1.7 : .85), midi: P.tom + s, forte: parte }); });
    BAIXO[P.frase].forEach((s, k) => base.push({ t: t + k * 2 * P.passo, passo: P.passo, midi: 35 + (P.frase === 'B' ? 7 : 0) + s, nivel: parte, k }));
    t += 32 * P.passo;
  });
  const golpes = [0, 1, 2].map(i => t + i * .8);
  golpes.forEach((q, i) => { [47, 59, 62, 66, 71].forEach(m => melodia.push({ t: q, dur: i === 2 ? 1.6 : .4, midi: m, forte: 2 })); base.push({ t: q, passo: .4, midi: 35, nivel: 5, k: 0, golpe: true }); });
  return { melodia, base, golpes, duracao: t + 2.4 };
}
// Lê mapas de 32 colcheias por parte. Só aceita gesto onde a melodia soa.
export function lerMapas(mapas, golpes, criar) {
  const notas = []; const G = montarGrieg();
  mapas.forEach((mapa, parte) => {
    const P = PARTES[parte], passos = mapa.replace(/ /g, '').match(/\[[^\]]+\]|./g);
    if (passos.length !== 32) throw new Error(`parte ${parte + 1}: ${passos.length} passos`);
    passos.forEach((p, k) => { if (p === '.') return; const s = FRASE[P.frase][k]; if (s === _) throw new Error(`parte ${parte + 1}: gesto sobre pausa no passo ${k}`); for (const c of p.replace(/[\[\]]/g, '')) notas.push({ ...criar(c), t: P.inicio + k * P.passo, parte, midi: P.tom + s, estado: null }); });
  });
  golpes.forEach((g, i) => { for (const c of g) notas.push({ ...criar(c), t: G.golpes[i], parte: 5, midi: 71, estado: null }); });
  return { ...G, notas: notas.sort((a, b) => a.t - b.t) };
}
// Julgamento comum: `ativo(n)` diz se o gesto da nota está acontecendo agora (com o atraso da câmera).
export class Juiz {
  constructor(notas, atraso) { Object.assign(this, { notas, atraso, combo: 0, maxCombo: 0, pontos: 0 }); }
  atualizar(t, ativo, tarde = 0.24) {
    const ev = [];
    for (const n of this.notas) {
      if (n.estado || t < n.t - 1) continue;
      const tc = t - (n.atraso ?? this.atraso), a = ativo(n);
      if (a) { n.desde ??= tc; n.passou = tc; } else if (n.passou !== undefined && tc - n.passou > 0.18) n.desde = n.passou = undefined;
      if (t >= n.t - 0.045 && n.passou !== undefined && tc - n.passou <= 0.18) { n.estado = 'acerto'; n.erro = +(n.desde - n.t).toFixed(3); n.boa = n.t - n.desde < 0.45; this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo); this.pontos += (n.boa ? 100 : 60) * (1 + Math.min(3, Math.floor(this.combo / 10))); ev.push({ tipo: 'acerto', nota: n }); }
      else if (tc > n.t + tarde) { n.estado = 'erro'; this.combo = 0; ev.push({ tipo: 'erro', nota: n }); }
    }
    return ev;
  }
  conta(f = () => true) { const x = this.notas.filter(f); return { total: x.length, acertos: x.filter(n => n.estado === 'acerto').length }; }
}
