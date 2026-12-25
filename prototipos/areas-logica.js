// Versão 2: seis áreas grandes (três por mão) e a cabeça balançando. Coordenadas 0 a 1 na tela espelhada.
import { lerMapas } from './grieg.js';
export const LADO = 0.36, LINHAS = [0, 0.37, 0.67, 1];
export const PARTES_NOMES = [['AS MÃOS', '#1d3b8f'], ['A CABEÇA ENTRA', '#4b2391'], ['PERGUNTA E RESPOSTA', '#7a1f66'], ['TUDO JUNTO', '#8a3d12'], ['ACELERA', '#8f1626'], ['CORRE!', '#b01212']];
// Mão esquerda: q alto, a meio, z baixo. Mão direita: p alto, l meio, m baixo. Cabeça: < e >
const MAPAS = ['z.l.q.p. ..[al]...[zm]. a.l.q.p. l.a.[qp]...', '......[al]. ..[qp]...[zm]. ......[al]. ....[qp]...', 'm.a.p.q. ..[al]...[zm]. l.a.p.q. a.l.[qp]...', '[zm]...[qp]... ..[al]...[zm]. ....[qp]... [zm]...[qp]...', 'z.l.q.p. ..[al]...[zm]. ....a.l. ....[qp]...', 'z.l.q.p. ..[al]...[zm]. ....a.l. ....[qp]...'];
const CABECA = ['................................', '<...>...<...>...<...>...<...>...', '........<...>...........<...>...', '<.......>.......<.......>.......', '................................', '<.......>.......<.......>.......'];
const criar = c => c === '<' || c === '>' ? { quem: 'cabeca', lado: c === '<' ? -1 : 1 } : { quem: 'qaz'.includes(c) ? 0 : 1, linha: 'qaz'.includes(c) ? 'qaz'.indexOf(c) : 'plm'.indexOf(c) };
export function montar() { const m = lerMapas(MAPAS, ['zm', 'al', 'qp'], criar), c = lerMapas(CABECA, [], criar); return { ...m, notas: [...m.notas, ...c.notas].sort((a, b) => a.t - b.t) }; }
export function zona(m, p) { // em que linha a mão está, ou -1 fora do lado dela
  if (!p || (m ? p[0] < 1 - LADO - .03 : p[0] > LADO + .03) || p[1] > 1.15 || p[1] < -.15) return -1;
  return p[1] < LINHAS[1] ? 0 : p[1] < LINHAS[2] ? 1 : 2;
}
// Balanço da cabeça: deslocamento sobre os ombros + inclinação. ±1 ≈ balançada confortável.
export function balanco(P) { // P = pontos do corpo já espelhados, em alturas de tela
  const o = [(P[11][0] + P[12][0]) / 2, (P[11][1] + P[12][1]) / 2], larg = Math.hypot(P[11][0] - P[12][0], P[11][1] - P[12][1]) || 1;
  const e = P[7][0] < P[8][0] ? P[7] : P[8], d = e === P[7] ? P[8] : P[7]; // orelha da esquerda e da direita na tela
  const giro = Math.atan2(d[1] - e[1], d[0] - e[0]) * 180 / Math.PI;
  return (P[0][0] - o[0]) / larg / 0.28 + giro / 28;
}
export const LIMIAR = 0.42;
