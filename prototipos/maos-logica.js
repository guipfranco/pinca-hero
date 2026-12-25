// Lógica pura do protótipo das duas mãos. Posições: x e y de 0 a 1 na tela espelhada; distâncias em alturas de tela.
export const T = 60 / 104;
// Am F C G, graves de cada acorde e as quatro notas da melodia (MIDI)
export const ACORDES = [
  { baixo: 45, notas: [69, 72, 76, 81] }, { baixo: 41, notas: [69, 72, 77, 81] },
  { baixo: 48, notas: [67, 72, 76, 79] }, { baixo: 43, notas: [67, 71, 74, 79] },
];
export const ASPECTO = 4 / 3, RAIO = 0.105, RAIO_RASTRO = 0.14;
export const NIVEIS = [
  { nome: 'BATIDAS', cor: '#1d3b8f' }, { nome: 'RASTROS', cor: '#4b2391' }, { nome: 'AS DUAS JUNTAS', cor: '#7a1f66' },
  { nome: 'MÃOS TROCADAS', cor: '#8a3d12' }, { nome: 'GRANDE FINAL', cor: '#8f1626' },
];
const E = 0, D = 1;
export function montarMusica() {
  const notas = [];
  const add = (mao, b0, b1, pontos) => notas.push({ mao, t: b0 * T, fim: b1 * T, pontos, rastro: b1 > b0, nivel: Math.floor(b0 / 16), midi: altura(b0, pontos[0][1]), estado: null, coberto: 0, visto: 0, menorDist: 9 });
  const bate = (b, mao, x, y) => add(mao, b, b, [[x, y]]);
  const rastro = (b0, b1, mao, ...p) => add(mao, b0, b1, p);
  const esp = p => p.map(([x, y]) => [1 - x, y]);
  const junto = (b, x, y) => { bate(b, E, x, y); bate(b, D, 1 - x, y); };
  const juntoRastro = (b0, b1, ...p) => { rastro(b0, b1, E, ...p); rastro(b0, b1, D, ...esp(p)); };
  // 1. batidas alternadas
  bate(0, E, .28, .35); bate(2, D, .72, .35); bate(4, E, .25, .68); bate(6, D, .75, .68);
  [[.3, .3], [.7, .3], [.22, .68], [.78, .68], [.15, .4], [.85, .4], [.38, .55]].forEach(([x, y], i) => bate(8 + i, i % 2, x, y));
  // 2. rastros
  rastro(16, 19, E, [.2, .72], [.16, .45], [.4, .25]);
  rastro(20, 23, D, [.8, .72], [.84, .45], [.6, .25]);
  rastro(24, 27, E, [.15, .3], [.4, .35], [.18, .6], [.42, .7]); bate(26, D, .78, .35);
  rastro(28, 31, D, [.85, .3], [.6, .35], [.82, .6], [.58, .7]); bate(30, E, .22, .35);
  // 3. juntas
  junto(32, .32, .3); junto(34, .15, .65); junto(36, .4, .5); junto(38, .15, .3); junto(40, .35, .7);
  bate(41, E, .2, .4); bate(42, D, .8, .4); junto(43, .35, .3);
  juntoRastro(44, 47, [.4, .7], [.15, .55], [.35, .25]);
  // 4. trocadas: a esquerda vai pro lado direito e vice-versa, em alturas diferentes
  bate(48, E, .64, .32); bate(50, D, .36, .32); bate(52, E, .25, .65); bate(53, D, .75, .65);
  bate(54, E, .66, .3); bate(54, D, .34, .7);
  rastro(56, 59, E, [.2, .3], [.45, .25], [.75, .35]); rastro(60, 63, D, [.8, .7], [.5, .65], [.25, .7]);
  // 5. final
  [64, 68].forEach((b, k) => { const s = k ? .2 : 0; bate(b, E, .3, .3 + s); bate(b + .5, D, .7, .3 + s); bate(b + 1, E, .2, .65 - s); bate(b + 1.5, D, .8, .65 - s); junto(b + 2.5, .35, .5); });
  juntoRastro(72, 75, [.38, .25], [.15, .45], [.38, .72]);
  bate(76, E, .3, .7); bate(76.5, D, .7, .7); bate(77, E, .2, .45); bate(77.5, D, .8, .45); junto(78.5, .32, .25);
  return { notas: notas.sort((a, b) => a.t - b.t), duracao: 80 * T };
}
// Quanto mais alto na tela, mais agudo, sempre dentro do acorde.
export function altura(batida, y) { return ACORDES[Math.floor(Math.max(0, batida) / 4) % 4].notas[Math.max(0, Math.min(3, Math.floor((0.8 - y) / 0.15)))]; }
export function ponto(n, f) {
  const P = n.pontos, k = P.length - 1; if (!k) return P[0];
  const u = Math.max(0, Math.min(1, f)) * k, i = Math.min(k - 1, Math.floor(u)), s = u - i;
  const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(k, i + 2)];
  return [0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * s + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * s * s + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * s ** 3));
}
export const noTempo = (n, t) => ponto(n, n.rastro ? (t - n.t) / (n.fim - n.t) : 0);
export const dist = (a, b) => Math.hypot((a[0] - b[0]) * ASPECTO, a[1] - b[1]);
// Distância do alvo ao trecho percorrido entre dois quadros: golpe rápido não "pula" o alvo.
export function distTrecho(p, a, b) {
  const ax = a[0] * ASPECTO, bx = b[0] * ASPECTO, px = p[0] * ASPECTO, dx = bx - ax, dy = b[1] - a[1], l = dx * dx + dy * dy;
  const s = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return Math.hypot(px - ax - s * dx, p[1] - a[1] - s * dy);
}
// Jogador perfeito: usado no ?auto e nos testes.
export function ideal(notas, mao, t) {
  const m = notas.filter(n => n.mao === mao); let ant = null;
  for (const n of m) {
    if (t < n.t) {
      const de = ant ? noTempo(ant, ant.fim) : [mao ? .7 : .3, .5], t0 = Math.max(ant ? ant.fim : n.t - 1, n.t - 0.6), f = Math.max(0, Math.min(1, (t - t0) / (n.t - t0))), s = f * f * (3 - 2 * f), p = n.pontos[0];
      return [de[0] + (p[0] - de[0]) * s, de[1] + (p[1] - de[1]) * s];
    }
    if (t <= n.fim) return noTempo(n, t);
    ant = n;
  }
  return noTempo(ant, ant.fim);
}

// Decide qual detecção é qual mão: proximidade da posição prevista + rótulo aprendido na calibração.
export class Rastreador {
  constructor(rotulos = [null, null]) { this.rotulos = rotulos; this.maos = [null, null]; this.discordou = 0; }
  atualizar(dets, t) {
    const custo = (d, m) => {
      const h = this.maos[m], errado = this.rotulos[m] && d.rotulo !== this.rotulos[m];
      if (!h || t - h.t > 0.5) return 0.35 + (errado ? 0.5 : 0);
      const dt = Math.min(0.1, t - h.t);
      return dist(d.p, [h.p[0] + h.v[0] * dt, h.p[1] + h.v[1] * dt]) + (errado ? 0.22 : 0);
    };
    let pares = [];
    if (dets.length >= 2) pares = custo(dets[0], 0) + custo(dets[1], 1) <= custo(dets[1], 0) + custo(dets[0], 1) ? [[0, 0], [1, 1]] : [[1, 0], [0, 1]];
    else if (dets.length === 1) pares = [[0, custo(dets[0], 0) <= custo(dets[0], 1) ? 0 : 1]];
    for (const [i, m] of pares) {
      const d = dets[i], h = this.maos[m], dt = h ? t - h.t : 0, novo = !h || dt > 0.3;
      if (this.rotulos[m] && d.rotulo !== this.rotulos[m]) this.discordou++;
      this.maos[m] = { p: d.p, ant: novo ? d.p : h.p, t, v: novo || dt <= 0 ? [0, 0] : [0, 1].map(j => 0.5 * h.v[j] + 0.5 * (d.p[j] - h.p[j]) / dt), det: d };
    }
  }
  // Sumiu por pouco tempo (borrão)? Segue a trajetória. Mais que isso, mão ausente.
  posicao(m, t) {
    const h = this.maos[m]; if (!h || t - h.t > 0.18) return null;
    const dt = Math.max(0, t - h.t - 0.034);
    return { p: [h.p[0] + h.v[0] * dt, h.p[1] + h.v[1] * dt], ant: h.ant };
  }
}

export class Partida {
  constructor(notas, atraso = 0.08) { Object.assign(this, { notas, atraso, combo: 0, maxCombo: 0, pontos: 0, ultimo: null }); }
  acertar(n, comMovimento) {
    n.estado = 'acerto'; n.movimento = comMovimento; this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.pontos += (n.rastro ? Math.round(300 * n.coberto) : comMovimento ? 100 : 50) * (1 + Math.min(3, Math.floor(this.combo / 8)));
    return { tipo: 'acerto', nota: n };
  }
  // maos: [{p, ant}|null, ...]; t: tempo da música que está soando
  atualizar(t, maos) {
    const tc = t - this.atraso, dt = this.ultimo === null ? 0 : Math.max(0, t - this.ultimo), ev = []; this.ultimo = t;
    const errar = n => { n.estado = 'erro'; this.combo = 0; ev.push({ tipo: 'erro', nota: n }); };
    for (const n of this.notas) {
      if (n.estado || tc < n.t - 1.2) continue;
      const m = maos[n.mao];
      if (!n.rastro) {
        const d = m ? distTrecho(n.pontos[0], m.ant, m.p) : 9, dentro = d < RAIO;
        if (Math.abs(tc - n.t) < 0.2) { n.menorDist = Math.min(n.menorDist, d); if (m) n.visto = 1; }
        if (dentro) { n.desde ??= tc; n.passou = tc; } else if (n.passou !== undefined && tc - n.passou > 0.2) n.desde = n.passou = undefined;
        // Chegou antes? Espera a batida e soa no tempo. Chegou um pouco depois? Soa na chegada.
        if (t >= n.t - 0.045 && n.passou !== undefined && tc - n.passou <= 0.2) ev.push(this.acertar(n, n.t - n.desde < 0.45));
        else if (tc > n.t + 0.2) errar(n);
      } else {
        if (tc >= n.t && tc <= n.fim) {
          const d = m ? dist(noTempo(n, tc), m.p) : 9;
          n.seguindo = d < (n.seguindo ? RAIO_RASTRO * 1.15 : RAIO_RASTRO);
          n.menorDist = Math.min(n.menorDist, d);
          const parte = dt / (n.fim - n.t); if (m) n.visto += parte; if (n.seguindo) n.coberto = Math.min(1, n.coberto + parte);
        } else if (tc > n.fim) { n.seguindo = false; if (n.coberto >= 0.6) ev.push(this.acertar(n, true)); else errar(n); }
      }
    }
    return ev;
  }
  resumo() {
    const c = f => { const x = this.notas.filter(f); return { total: x.length, acertos: x.filter(n => n.estado === 'acerto').length }; }, b = this.notas.filter(n => !n.rastro && n.estado === 'acerto'), r = this.notas.filter(n => n.rastro);
    return { geral: c(() => 1), esquerda: c(n => !n.mao), direita: c(n => n.mao), batidas: c(n => !n.rastro), rastros: c(n => n.rastro), porNivel: NIVEIS.map((_, i) => c(n => n.nivel === i)), coberturaRastros: r.reduce((s, n) => s + n.coberto, 0) / r.length, batidasComMovimento: b.length ? b.filter(n => n.movimento).length / b.length : 0, maxCombo: this.maxCombo, pontos: this.pontos,
      erros: this.notas.filter(n => n.estado === 'erro').map(n => ({ batida: +(n.t / T).toFixed(1), mao: 'ED'[n.mao], rastro: n.rastro, visto: +n.visto.toFixed(2), menorDist: +n.menorDist.toFixed(3), coberto: +n.coberto.toFixed(2) })) };
  }
}
