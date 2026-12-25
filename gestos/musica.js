// "Na Gruta do Rei da Montanha" (Peer Gynt), Edvard Grieg, 1875. Domínio público.
// Arranjo escrito nota a nota: cada número é a distância em semitons da tônica da frase; _ é pausa.
const _ = null;
export const FRASE = {
  A: [0, 2, 3, 5, 7, 3, 7, _, 6, 2, 6, _, 5, 1, 5, _, 0, 2, 3, 5, 7, 3, 7, 12, 10, 7, 3, 7, 10, _, _, _],
  B: [0, 2, 4, 5, 7, 4, 7, _, 8, 4, 8, _, 7, 4, 7, _, 0, 2, 4, 5, 7, 4, 7, _, 8, 4, 8, _, 7, _, _, _],
};
// Baixo e acorde por semínima (16 por frase), também em semitons da tônica
const BAIXO = { A: [0, 7, 0, 7, 2, 2, 1, 1, 0, 7, 0, 7, 3, 10, 3, 10], B: [0, 7, 0, 7, 0, 8, 0, 7, 0, 7, 0, 7, 0, 8, 0, 7] };
// As partes da música, iguais em todas as dificuldades
export const NIVEIS = [
  { nome: 'PÉ ANTE PÉ', cor: '#1d3b8f' }, { nome: 'ACORDARAM', cor: '#4b2391' }, { nome: 'ESPIANDO', cor: '#7a1f66' }, { nome: 'PERSEGUIÇÃO', cor: '#8a3d12' }, { nome: 'CORRE!', cor: '#8f1626' },
];
const PARTES = [ // passo = duração da colcheia
  { nivel: 0, frase: 'A', tom: 59, passo: .42 }, { nivel: 1, frase: 'A', tom: 59, passo: .36 }, { nivel: 2, frase: 'B', tom: 66, passo: .32 },
  { nivel: 3, frase: 'B', tom: 66, passo: .28 }, { nivel: 4, frase: 'A', tom: 71, passo: .24 }, { nivel: 4, frase: 'A', tom: 71, passo: .20 },
];
// No expert o gesto acompanha a altura da nota: quanto mais aguda, mais dedos.
const TUDO_A = '1213414. 313.212. 12123134 32123...', TUDO_B = '1212313. 414.313. 1212313. 414.3...';
// Um mapa por parte. 1 punho, 2 apontar, 3 dois dedos, 4 mão aberta, . = a melodia toca sozinha.
// A nota é a troca de gesto, então o mesmo gesto nunca vem duas vezes seguidas.
// janela = folga para acertar, queda = segundos entre a nota surgir e chegar.
export const DIFICULDADES = [
  { nome: 'FÁCIL', desc: 'Três gestos, bem espaçados', janela: .3, queda: 2.2, mapas: [
    '1...4... 1...4... 1...4... 1...4...', '1...4... 1...4... 1...4... 1...4...', '1...2... 4...2... 1...2... 4...1...',
    '4...2... 1...4... 2...1... 4...2...', '1...4... 2...4... 1...4... 2...4...', '1...4... 2...4... 1...2... 4...1...'] },
  { nome: 'MÉDIO', desc: 'Os quatro gestos', janela: .25, queda: 1.9, mapas: [
    '1...4... 1...4... 1.4.1.4. 1...4...', '1.2.4... 1.2.4... 1.2.1.2. 4.1.4...', '1.2.3.4. 1...3... 1.2.3.4. 3...1...',
    '4.1.3... 4.1.2... 1.3.4.1. 4.2.1...', '4.1...2. 4...1... 4.1...3. 1...4...', '1.4...1. 4...2... 1.4...1. 4...3...'] },
  { nome: 'DIFÍCIL', desc: 'Quase a melodia inteira', janela: .2, queda: 1.5, mapas: [
    TUDO_A, TUDO_A, '1.2.3.1. 414.313. 1.2.3.1. 414.3...',
    '1.3.2.4. 313.414. 1.3.2.4. 313.4...', '1.2.3.4. 3.1.2.1. 2.3.1.4. 3.2.1...', '2.1.3.4. 3.1.2.1. 2.3.1.4. 3.2.1...'] },
  { nome: 'EXPERT', desc: 'Cada nota é um gesto', janela: .16, queda: 1.15, mapas: [TUDO_A, TUDO_A, TUDO_B, TUDO_B, TUDO_A, TUDO_A] },
];
export function montarMusica(dificuldade = 1) {
  const { mapas } = DIFICULDADES[dificuldade];
  const notas = [], melodia = [], base = [], inicios = [];
  let t = 0;
  const nota = (t, p, nivel) => notas.push({ t, pista: p - 1, nivel, estado: null });
  for (const [i, P] of PARTES.entries()) {
    inicios[P.nivel] ??= t;
    const passos = mapas[i].replace(/ /g, '').split('');
    if (passos.length !== 32) throw new Error(`frase com ${passos.length} passos: ${mapas[i]}`);
    FRASE[P.frase].forEach((s, k) => {
      const q = t + k * P.passo, p = passos[k] === '.' ? 0 : +passos[k];
      if (s === _) { if (p) throw new Error(`nota sobre pausa no passo ${k}: ${mapas[i]}`); return; }
      const longa = FRASE[P.frase][k + 1] === _;
      melodia.push({ t: q, dur: P.passo * (longa ? 1.7 : .85), midi: P.tom + s, forte: P.nivel });
      if (p) nota(q, p, P.nivel);
    });
    BAIXO[P.frase].forEach((s, k) => base.push({ t: t + k * 2 * P.passo, passo: P.passo, midi: 35 + (P.frase === 'B' ? 7 : 0) + s, nivel: P.nivel, k }));
    t += 32 * P.passo;
  }
  // Os três golpes finais
  [4, 1, 4].forEach((p, i) => { const q = t + i * .8; nota(q, p, 4); [47, 59, 62, 66, 71].forEach(m => melodia.push({ t: q, dur: i === 2 ? 1.6 : .4, midi: m, forte: 2 })); base.push({ t: q, passo: .4, midi: 35, nivel: 4, k: 0, golpe: true }); });
  return { notas, melodia, base, inicios, duracao: t + 2 };
}
