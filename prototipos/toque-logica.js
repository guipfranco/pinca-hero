// Versão 3: uma mão é o instrumento, a outra toca nela. Pontos em alturas de tela, já espelhados.
import { lerMapas } from './grieg.js';
export const ZONAS = ['PULSO', 'PALMA DA MÃO', 'DEDOS'], POSES = ['EM PÉ', 'INCLINADA', 'DEITADA'];
export const PARTES_NOMES = [['MÃO EM PÉ', '#1d3b8f', 0], ['MÃO DEITADA', '#4b2391', 2], ['MÃO INCLINADA', '#7a1f66', 1], ['MÃO EM PÉ', '#8a3d12', 0], ['MÃO DEITADA', '#8f1626', 2], ['SÓ PALMA!', '#b01212', 0]];
// 1 pulso, 2 palma da mão, 3 dedos, P bater palma, V voz
const MAPAS = ['1.2.3.P. ..P...P. 1.2.3.P. ..2.P...', '1.2.3.P. 3...2... 1.2.3.P. 3.2.P...', '1...3.P. ..P...P. 1...3.P. 3...P...', '1...3... ..P...P. ....3... 2...P...', '1...3... ..P...P. ....3... ....P...', 'P...P... ..P...P. ....P... ....P...'];
export const montar = () => lerMapas(MAPAS, ['P', 'P', 'V'], c => c === 'P' ? { tipo: 'palma' } : c === 'V' ? { tipo: 'voz' } : { tipo: 'toque', zona: c - 1 });
const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const tamanho = P => d2(P[0], P[9]);
export const centro = P => [0, 1].map(j => (P[0][j] + P[5][j] + P[9][j] + P[17][j]) / 4);
export function pose(P) { const a = Math.abs(Math.atan2(P[9][0] - P[0][0], P[0][1] - P[9][1])) * 180 / Math.PI, g = a > 90 ? 180 - a : a; return g < 25 ? 0 : g < 62 ? 1 : 2; }
// Posição de um ponto ao longo da mão: u de 0 (pulso) a 1 (ponta do médio); d = distância lateral em palmas.
export function projetar(P, q) {
  const a = P[0], b = P[12], x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y || 1e-9, u = ((q[0] - a[0]) * x + (q[1] - a[1]) * y) / l, c = Math.max(-.12, Math.min(1.05, u));
  return { u, d: Math.hypot(q[0] - a[0] - c * x, q[1] - a[1] - c * y) / tamanho(P) };
}
export const zonaDe = u => u < 0.27 ? 0 : u < 0.62 ? 1 : 2;
export const pontoZona = (P, z) => { const u = [0.08, 0.43, 0.83][z]; return [0, 1].map(j => P[0][j] + (P[12][j] - P[0][j]) * u); };

// O contato tampa as mãos. Então: o instrumento parado é lembrado, e a mão que some chegando perto conta como toque.
export class Contato {
  constructor() { this.inst = null; this.toc = null; this.dentro = false; this.junto = false; this.toque = null; this.palma = null; this.eventos = []; }
  medir(P) { return [8, 12, 16].map(i => ({ i, ...projetar(this.inst.P, P[i]) })).reduce((m, x) => x.d < m.d ? x : m); }
  // inst/toc: pontos da mão vista neste quadro, ou null
  atualizar(inst, toc, t) {
    if (inst) this.inst = { P: inst, t }; else if (this.inst && t - this.inst.t > 0.7) this.inst = null;
    if (!this.inst) { this.toc = null; this.dentro = false; return; }
    const tam = tamanho(this.inst.P);
    if (toc) {
      const m = this.medir(toc), c = centro(toc), dc = d2(c, centro(this.inst.P)) / tam, a = this.toc, dt = a ? t - a.t : 0, seguido = a && dt > 0 && dt < 0.25;
      const vd = seguido ? (m.d - a.d) / dt : 0, vc = seguido ? (dc - a.dc) / dt : 0;
      this.toc = { t, d: m.d, u: m.u, dc, vd: seguido ? .4 * a.vd + .6 * vd : 0, vc: seguido ? .4 * a.vc + .6 * vc : 0, vu: seguido ? (m.u - a.u) / dt : 0 };
      if (m.d < 0.5 && m.u > -.35 && m.u < 1.2) this.marcarToque(m.u, t); else if (m.d > 0.72) this.dentro = false;
      if (dc < 0.8) this.marcarPalma(t); else if (dc > 1.15) this.junto = false;
    } else if (this.toc) {
      const a = this.toc, dt = t - a.t;
      if (dt > 0.3) { this.toc = null; this.dentro = this.junto = false; return; }
      if (dt <= 0.14) { if (a.vd < -1.5 && a.d + a.vd * dt < 0.5) this.marcarToque(a.u + a.vu * Math.min(dt, .05), t); if (a.vc < -1.5 && a.dc + a.vc * dt < 0.95) this.marcarPalma(t); }
    }
  }
  marcarToque(u, t) { if (this.dentro) return; this.dentro = true; this.toque = { zona: zonaDe(u), u, t }; this.eventos.push({ tipo: 'toque', ...this.toque }); }
  marcarPalma(t) { if (this.junto) return; this.junto = true; this.palma = { t }; this.eventos.push({ tipo: 'palma', t }); }
}
// Som do microfone, medido a cada quadro: agudo = pico acima de 1,8 kHz; grave = energia de 150 a 900 Hz.
export class Ouvido {
  constructor(limiar = 0.06) { this.limiar = limiar; this.fundo = 0.005; this.fundoVoz = 0.01; this.ultima = -9; this.voz = 0; this.inicioVoz = null; }
  ouvir(agudo, grave, t) {
    let palma = false;
    if (agudo > Math.max(this.limiar, this.fundo * 4) && t - this.ultima > 0.18) { this.ultima = t; palma = true; }
    this.fundo += (Math.min(agudo, this.fundo * 3 + .002) - this.fundo) * 0.05;
    if (grave > Math.max(0.035, this.fundoVoz * 3)) this.inicioVoz ??= t; else { this.inicioVoz = null; this.fundoVoz += (grave - this.fundoVoz) * 0.03; }
    return { palma, voz: this.inicioVoz !== null && t - this.inicioVoz > 0.09 };
  }
}
