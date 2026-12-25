// Lógica pura: sem DOM, sem áudio, sem câmera.
import { NIVEIS } from './musica.js';
export const GESTOS = [{ nome: 'PUNHO', icone: '✊' }, { nome: 'APONTAR', icone: '☝️' }, { nome: 'DOIS DEDOS', icone: '✌️' }, { nome: 'MÃO ABERTA', icone: '✋' }];

const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
// Quanto o dedo está esticado: distância da base à ponta sobre o comprimento do dedo. 1 = reto.
const reta = (m, b) => dist3(m[b], m[b + 3]) / (dist3(m[b], m[b + 1]) + dist3(m[b + 1], m[b + 2]) + dist3(m[b + 2], m[b + 3]));
// [indicador, médio, anelar e mindinho juntos]. Os dois últimos nunca são cobrados separados.
export const medir = mundo => [reta(mundo, 5), reta(mundo, 9), (reta(mundo, 13) + reta(mundo, 17)) / 2];

export const PADRAO = [{ dobrado: .62, esticado: .98 }, { dobrado: .62, esticado: .98 }, { dobrado: .78, esticado: .98 }];
// Limites da pessoa, a partir da medida de cada um dos quatro gestos na calibração.
export function limitesDe([punho, apontar, dois, aberta]) {
  const l = [[punho[0], Math.min(apontar[0], dois[0], aberta[0])], [Math.max(punho[1], apontar[1]), Math.min(dois[1], aberta[1])], [dois[2], aberta[2]]];
  return l.map(([dobrado, esticado], i) => esticado - dobrado > .06 ? { dobrado, esticado } : PADRAO[i]);
}
// A nota é a troca de gesto: manter a mão parada não dispara de novo.
export class Gestos {
  constructor(limites = PADRAO) { this.limites = limites; this.soltar(); }
  soltar() { this.esticado = [false, false, false]; this.atual = this.candidato = null; this.vezes = 0; }
  ler(d) {
    d.forEach((v, i) => { const { dobrado, esticado } = this.limites[i], n = (v - dobrado) / (esticado - dobrado); if (n > .6) this.esticado[i] = true; else if (n < .4) this.esticado[i] = false; });
    const [ind, med, resto] = this.esticado;
    return ind ? (med ? (resto ? 3 : 2) : 1) : med ? null : 0;
  }
  atualizar(d) {
    const g = this.ler(d);
    if (g !== this.candidato) { this.candidato = g; this.vezes = 0; }
    // Dois quadros iguais: no caminho entre dois gestos a mão passa por outros.
    if (++this.vezes < 2 || g === null || g === this.atual) return [];
    this.atual = g; return [g];
  }
}

export class Partida {
  constructor(notas, { atraso = 0.1, janela = 0.25, adaptar = true } = {}) {
    Object.assign(this, { notas, atraso, janela, adaptar, combo: 0, maxCombo: 0, pontos: 0, extras: [], toques: [] });
  }
  tocar(pista, agora) {
    const t = agora - this.atraso;
    let melhor = null;
    for (const n of this.notas) if (!n.estado && n.pista === pista && Math.abs(n.t - t) <= this.janela && (!melhor || Math.abs(n.t - t) < Math.abs(melhor.t - t))) melhor = n;
    this.toques.push({ pista, t: agora, acerto: !!melhor });
    if (!melhor) { this.extras.push({ pista, t: agora }); return null; }
    const erro = t - melhor.t;
    Object.assign(melhor, { estado: 'acerto', bruto: agora - melhor.t, erro });
    if (this.adaptar) this.atraso = Math.min(0.4, Math.max(-0.1, this.atraso + 0.15 * erro));
    this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo);
    const boa = Math.abs(erro) < 0.07;
    this.pontos += (boa ? 100 : 60) * (1 + Math.min(3, Math.floor(this.combo / 10)));
    return { nota: melhor, boa };
  }
  avancar(agora) {
    const perdidas = this.notas.filter(n => !n.estado && agora - this.atraso > n.t + this.janela);
    for (const n of perdidas) { n.estado = 'erro'; this.combo = 0; }
    return perdidas;
  }
  resumo() {
    const conta = f => { const x = this.notas.filter(f); return { total: x.length, acertos: x.filter(n => n.estado === 'acerto').length }; };
    const brutos = this.notas.filter(n => n.estado === 'acerto').map(n => n.bruto).sort((a, b) => a - b);
    // Nota perdida enquanto outro gesto foi detectado: sinal de gesto trocado.
    const trocas = this.notas.filter(n => n.estado === 'erro').map(n => ({ esperado: n.pista, visto: this.extras.filter(e => Math.abs(e.t - this.atraso - n.t) < this.janela).map(e => e.pista) })).filter(x => x.visto.length);
    return { geral: conta(() => true), porGesto: GESTOS.map((_, i) => conta(n => n.pista === i)), porNivel: NIVEIS.map((_, i) => conta(n => n.nivel === i)), atrasoMediano: brutos.length ? brutos[brutos.length >> 1] : null, atrasoFinal: this.atraso, extras: this.extras.length, trocas, maxCombo: this.maxCombo, pontos: this.pontos };
  }
}
