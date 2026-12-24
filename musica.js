// "Na Gruta do Rei da Montanha" (Peer Gynt), Edvard Grieg, 1875. Domínio público.
// Arranjo escrito nota a nota: cada número é a distância em semitons da tônica da frase; _ é pausa.
const _ = null;
export const FRASE = {
  A: [0, 2, 3, 5, 7, 3, 7, _, 6, 2, 6, _, 5, 1, 5, _, 0, 2, 3, 5, 7, 3, 7, 12, 10, 7, 3, 7, 10, _, _, _],
  B: [0, 2, 4, 5, 7, 4, 7, _, 8, 4, 8, _, 7, 4, 7, _, 0, 2, 4, 5, 7, 4, 7, _, 8, 4, 8, _, 7, _, _, _],
};
// Baixo e acorde por semínima (16 por frase), também em semitons da tônica
const BAIXO = { A: [0, 7, 0, 7, 2, 2, 1, 1, 0, 7, 0, 7, 3, 10, 3, 10], B: [0, 7, 0, 7, 0, 8, 0, 7, 0, 7, 0, 7, 0, 8, 0, 7] };
export const NIVEIS = [
  { nome: 'PÉ ANTE PÉ', cor: '#1d3b8f' }, { nome: 'ACORDARAM', cor: '#4b2391' }, { nome: 'ARMADILHA DO MINDINHO', cor: '#7a1f66' }, { nome: 'DUPLAS', cor: '#8a3d12' }, { nome: 'CORRE!', cor: '#8f1626' },
];
// passo = duração da colcheia. Pistas: 1 a 4, [12] = dupla, . = a melodia toca sozinha
const PARTES = [
  { nivel: 0, frase: 'A', tom: 59, passo: .36, mapa: '1.2.4.4. 3.3.2.2. 1.2.3.4. 4.2.4...' },
  { nivel: 1, frase: 'A', tom: 59, passo: .32, mapa: '1.2.424. 3.3.2.2. 1.2.424. 4.2.3...' },
  { nivel: 2, frase: 'B', tom: 66, passo: .29, mapa: '1.2.434. 424.313. 1.2.434. 4.2.4...' },
  { nivel: 3, frase: 'B', tom: 66, passo: .27, mapa: '[12]...[34]... [34]...[23]... [12].3.[34].1. [34].2.[12]...' },
  { nivel: 4, frase: 'A', tom: 71, passo: .24, mapa: '1.2.3.4. 3.1.4.2. 1.2.424. 4.3.2...' },
  { nivel: 4, frase: 'A', tom: 71, passo: .20, mapa: '1.2.3.4. 4.2.3.1. 1.2.3.4. 4.2.4...' },
];
export function montarMusica() {
  const notas = [], melodia = [], base = [], inicios = [];
  let t = 0;
  const nota = (t, p, nivel, dupla) => notas.push({ t, pista: p - 1, nivel, dupla, estado: null });
  for (const P of PARTES) {
    inicios[P.nivel] ??= t;
    const passos = P.mapa.replace(/ /g, '').match(/\[\d+\]|./g);
    if (passos.length !== 32) throw new Error(`frase com ${passos.length} passos: ${P.mapa}`);
    FRASE[P.frase].forEach((s, k) => {
      const q = t + k * P.passo, pistas = passos[k].replace(/\D/g, '');
      if (s === _) { if (pistas) throw new Error(`nota sobre pausa no passo ${k}: ${P.mapa}`); return; }
      const longa = FRASE[P.frase][k + 1] === _;
      melodia.push({ t: q, dur: P.passo * (longa ? 1.7 : .85), midi: P.tom + s, forte: P.nivel });
      for (const p of pistas) nota(q, +p, P.nivel, pistas.length > 1);
    });
    BAIXO[P.frase].forEach((s, k) => base.push({ t: t + k * 2 * P.passo, passo: P.passo, midi: 35 + (P.frase === 'B' ? 7 : 0) + s, nivel: P.nivel, k }));
    t += 32 * P.passo;
  }
  // Os três golpes finais
  ['12', '34', '12'].forEach((d, i) => { const q = t + i * .8; for (const p of d) nota(q, +p, 4, true); [47, 59, 62, 66, 71].forEach(m => melodia.push({ t: q, dur: i === 2 ? 1.6 : .4, midi: m, forte: 2 })); base.push({ t: q, passo: .4, midi: 35, nivel: 4, k: 0, golpe: true }); });
  return { notas, melodia, base, inicios, duracao: t + 2 };
}
