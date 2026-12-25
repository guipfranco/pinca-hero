// Lógica pura: sem DOM, sem áudio, sem câmera.
export const DEDOS = ['INDICADOR', 'MÉDIO', 'ANELAR', 'MINDINHO'];
export const BPM = 104, T = 60 / BPM;

// Cada linha é um compasso de 8 colcheias. Dígitos = pista; [12] = dupla; . = pausa
export const NIVEIS = [
  { nome: 'TOQUE DUPLO', cor: '#1d3b8f', compassos: ['1.1.2.2.', '3.3.4.4.', '1.1.3.3.', '2.2.4.4.'] },
  { nome: 'DE FORA PRA DENTRO', cor: '#4b2391', compassos: ['1.4.2.3.', '4.1.3.2.', '1.4.2.3.', '4.1.3.2.'] },
  { nome: 'ARMADILHA DO MINDINHO', cor: '#7a1f66', compassos: ['4.2.4.3.', '4.1.4.23', '4.2.4.3.', '34.4.21.'] },
  { nome: 'DUPLAS', cor: '#8a3d12', compassos: ['[12]...[34]...', '[12].3.[34].1.', '[23]...[12]...', '[12].4.[34]...'] },
  { nome: 'RELÂMPAGO', cor: '#8f1626', compassos: ['1234321.', '4321234.', '13243142', '[12].[34].[12]...'] },
];
// Am F C G, graves de cada acorde e as quatro notas da melodia (MIDI)
export const ACORDES = [
  { baixo: 45, notas: [69, 72, 76, 81] }, { baixo: 41, notas: [69, 72, 77, 81] },
  { baixo: 48, notas: [67, 72, 76, 79] }, { baixo: 43, notas: [67, 71, 74, 79] },
];
export function montarMusica() {
  const notas = [];
  NIVEIS.forEach((n, nivel) => n.compassos.forEach((c, i) => {
    const passos = c.match(/\[\d+\]|./g);
    if (passos.length !== 8) throw new Error(`compasso com ${passos.length} passos: ${c}`);
    passos.forEach((p, k) => {
      if (p === '.') return;
      const pistas = p.replace(/\D/g, '').split('').map(d => d - 1);
      for (const pista of pistas) notas.push({ t: ((nivel * 4 + i) * 4 + k / 2) * T, pista, nivel, dupla: pistas.length > 1, midi: ACORDES[i].notas[pista], estado: null });
    });
  }));
  return { notas, duracao: NIVEIS.length * 16 * T };
}

const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const PONTAS = [8, 12, 16, 20];
// Distância polegar–dedo em "palmas", média da medida 3D com a da imagem.
export function medir(mundo, imagem, aspecto) {
  const p3 = dist3(mundo[0], mundo[9]), d2 = (a, b) => Math.hypot((a.x - b.x) * aspecto, a.y - b.y), p2 = d2(imagem[0], imagem[9]);
  return PONTAS.map(i => (dist3(mundo[4], mundo[i]) / p3 + d2(imagem[4], imagem[i]) / p2) / 2);
}

// 0 = encostado como na calibração, 1 = mão aberta.
export class Pincas {
  constructor(aberto, fechado) { this.aberto = aberto; this.fechado = fechado; this.ativo = [false, false, false, false]; this.n = [1, 1, 1, 1]; }
  atualizar(d) {
    this.n = d.map((v, i) => (v - this.fechado[i]) / Math.max(0.15, this.aberto[i] - this.fechado[i]));
    const menor = Math.min(...this.n), novos = [];
    this.n.forEach((n, i) => {
      if (this.ativo[i]) { if (n > 0.42) this.ativo[i] = false; }
      else if (n < 0.27 && n < menor + 0.17) { this.ativo[i] = true; novos.push(i); }
    });
    return novos;
  }
  soltar() { this.ativo = [false, false, false, false]; this.n = [1, 1, 1, 1]; }
}

export class Partida {
  constructor(notas, { atraso = 0.1, janela = 0.2, adaptar = true } = {}) {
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
    if (this.adaptar) this.atraso = Math.min(0.4, Math.max(0, this.atraso + 0.15 * erro));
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
    // Nota perdida enquanto outro dedo foi detectado: sinal de dedo trocado.
    const trocas = this.notas.filter(n => n.estado === 'erro').map(n => ({ esperado: n.pista, visto: this.extras.filter(e => Math.abs(e.t - this.atraso - n.t) < this.janela).map(e => e.pista) })).filter(x => x.visto.length);
    return { geral: conta(() => true), porDedo: DEDOS.map((_, i) => conta(n => n.pista === i)), porNivel: NIVEIS.map((_, i) => conta(n => n.nivel === i)), duplas: conta(n => n.dupla), atrasoMediano: brutos.length ? brutos[brutos.length >> 1] : null, atrasoFinal: this.atraso, extras: this.extras.length, trocas, maxCombo: this.maxCombo, pontos: this.pontos };
  }
}
