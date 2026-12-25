import * as C from './comum.js';
import { Juiz } from './grieg.js';
import { montar, zona, balanco, LIMIAR, LADO, LINHAS, PARTES_NOMES } from './areas-logica.js';
const { L, A, g, AUTO, txt, seg } = C, COR = ['#a6f03c', '#ff6db3'], AMARELO = '#ffd34d', SURGE = 1.3, X1 = LADO * L, X2 = L - X1;
let fase = 'inicio', corpo = null, neutro = 0, cab = 0, calib, M, juiz, brilho = {}, perdidos = [0, 0, 0], lidos = 0;
const maos = [0, 1].map(() => ({ p: null, t: -9 }));

function ler(r, t) {
  const B = r.landmarks?.[0]; if (fase === 'jogo' && C.tempo() > 0) lidos++;
  if (!B) { corpo = null; perdidos = perdidos.map(x => x + (fase === 'jogo')); return; }
  const P = corpo = C.espelhar(B);
  [[15, 17, 19], [16, 18, 20]].forEach((k, m) => { // o corpo já diz qual mão é qual
    const v = k.reduce((s, i) => s + (B[i].visibility ?? 1), 0) / 3;
    if (v > 0.35) maos[m] = { p: [0, 1].map(j => k.reduce((s, i) => s + P[i][j], 0) / 3), t }; else if (fase === 'jogo') perdidos[m]++;
  });
  const b = balanco(P.map(p => [p[0] * C.ASPECTO, p[1]])); cab = cab * 0.35 + (b - neutro) * 0.65;
  if (fase === 'calibrar') calibrar(b, t);
}
function calibrar(b, t) {
  const c = calib, z = [0, 1].map(m => t - maos[m].t < .1 ? zona(m, maos[m].p) : -1), n = corpo[0];
  c.msg = n[0] < .36 || n[0] > .64 ? 'fique com a cabeça no meio' : n[1] < .1 || n[1] > .55 ? 'cabeça na parte de cima do meio' : z.some(x => x < 0) ? 'uma mão de cada lado, nas áreas do meio' : 'segure aí';
  if (c.msg !== 'segure aí') { c.n = Math.max(0, c.n - 2); if (!c.n) c.b = []; return; }
  c.b.push(b); if (++c.n >= 26) { neutro = c.b.reduce((x, y) => x + y, 0) / c.b.length; comecar(); }
}
const pedir = () => { calib = { n: 0, b: [], msg: 'apareça na câmera, da cintura pra cima' }; neutro = 0; fase = 'calibrar'; C.painel(''); };
function comecar() { M = montar(); juiz = new Juiz(M.notas, AUTO ? 0 : 0.08); perdidos = [0, 0, 0]; lidos = 0; C.painel(''); C.tocarGrieg(M); fase = 'jogo'; }
const posMao = m => maos[m].p && seg() - maos[m].t < 0.2 ? maos[m].p : null;
const centroArea = n => n.quem === 'cabeca' ? [L / 2 + n.lado * 110, 250] : [n.quem ? (X2 + L) / 2 : X1 / 2, (LINHAS[n.linha] + LINHAS[n.linha + 1]) / 2 * A];
function passo(t) {
  const z = [0, 1].map(m => zona(m, posMao(m)));
  for (const e of juiz.atualizar(t, n => AUTO ? t >= n.t - .1 : n.quem === 'cabeca' ? cab * n.lado > LIMIAR : z[n.quem] === n.linha)) {
    const n = e.nota, [x, y] = centroArea(n), cor = n.quem === 'cabeca' ? AMARELO : COR[n.quem];
    if (e.tipo === 'erro') { C.cantar(false); C.avisar('PASSOU', x, y, '#aab'); continue; }
    C.cantar(true); brilho[n.quem + ':' + (n.linha ?? n.lado)] = 1; C.estourar(x, y, cor, 30, 16); C.avisar(n.boa ? 'PERFEITO' : 'BOA', x, y, cor);
    const q = C.quando(n.t); if (n.quem === 'cabeca') C.bumbo(q, .6); else { C.som(n.midi + 12, q, .3, 'triangle', .22); C.chiado(q, .06, .12, 3500); }
  }
  if (t > M.duracao + .6) terminar();
}
function terminar() {
  fase = 'fim'; const c = f => juiz.conta(f), partes = PARTES_NOMES.map(([n], i) => [`${i + 1}. ${n}`, c(x => x.parte === i)]);
  const linhas = [['Mão esquerda', c(n => n.quem === 0)], ['Mão direita', c(n => n.quem === 1)], ['Cabeça', c(n => n.quem === 'cabeca')], ...partes];
  C.salvar({ modo: 'areas', quando: new Date().toISOString(), geral: c(), linhas, maxCombo: juiz.maxCombo, erros: juiz.notas.filter(n => n.estado === 'erro').map(n => ({ t: +n.t.toFixed(1), quem: n.quem, linha: n.linha ?? n.lado })), adiantamentos: juiz.notas.filter(n => n.estado === 'acerto').map(n => n.erro), tec: AUTO ? null : { ...C.tecnico(), semMao: perdidos.slice(0, 2).map(x => +(x / Math.max(1, lidos)).toFixed(3)), neutro } });
  C.telaFim(juiz, linhas, comecar, pedir);
}
function area(m, l, cor, a) { const x = m ? X2 : 0, y = LINHAS[l] * A, h = (LINHAS[l + 1] - LINHAS[l]) * A; g.globalAlpha = a; g.fillStyle = cor; g.fillRect(x + 6, y + 6, X1 - 12, h - 12); g.globalAlpha = 1; return [x, y, X1, h]; }
function desenhar() {
  requestAnimationFrame(desenhar);
  const jogo = fase === 'jogo', t = jogo ? C.tempo() : 0; if (jogo) passo(t);
  const parte = jogo ? M.notas.findLast(n => n.t <= t + 1)?.parte ?? 0 : 0, [nome, cor] = PARTES_NOMES[parte];
  C.fundo(cor, .3); const z = [0, 1].map(m => zona(m, posMao(m)));
  for (const m of [0, 1]) for (const l of [0, 1, 2]) { const k = m + ':' + l; brilho[k] = (brilho[k] || 0) * .9; const [x, y, w, h] = area(m, l, COR[m], .1 + brilho[k] * .6 + (z[m] === l ? .14 : 0)); g.lineWidth = z[m] === l ? 8 : 3; g.strokeStyle = COR[m]; g.strokeRect(x + 6, y + 6, w - 12, h - 12); }
  if (jogo) {
    for (const n of M.notas) { // a área enche do centro até a borda; cheia = agora
      const f = 1 - (n.t - t) / SURGE; if (n.estado || f < 0 || f > 1.3 || n.quem === 'cabeca') continue;
      const primeira = !M.notas.some(o => o !== n && !o.estado && o.quem === n.quem && o.linha === n.linha && o.t < n.t), [cx, cy] = centroArea(n), h = (LINHAS[n.linha + 1] - LINHAS[n.linha]) * A - 12, s = Math.min(1, f); if (!primeira) continue;
      g.globalAlpha = .25 + .5 * s; g.fillStyle = COR[n.quem]; g.fillRect(cx - (X1 - 12) / 2 * s, cy - h / 2 * s, (X1 - 12) * s, h * s); g.globalAlpha = 1; g.lineWidth = 6; g.strokeStyle = '#fff'; g.strokeRect(cx - (X1 - 12) / 2 * s, cy - h / 2 * s, (X1 - 12) * s, h * s);
    }
    C.topo(nome, t, M.duracao, juiz.combo); if (juiz.combo > 2) txt('COMBO ' + juiz.combo, L / 2, A - 40, 44, AMARELO);
  }
  { // cabeça: pêndulo em cima do meio
    const cx = L / 2, cy = 250, prox = jogo && M.notas.find(n => n.quem === 'cabeca' && !n.estado && n.t - t < SURGE);
    if (!jogo || prox || t < 0) for (const s of [-1, 1]) {
      const k = 'cabeca:' + s, alvo = prox?.lado === s, f = alvo ? Math.min(1, 1 - (prox.t - t) / SURGE) : 0; brilho[k] = (brilho[k] || 0) * .9;
      g.save(); g.translate(cx + s * 110, cy); g.scale(s, 1); g.beginPath(); g.moveTo(-40, -55); g.lineTo(55, 0); g.lineTo(-40, 55); g.closePath(); g.globalAlpha = .2 + brilho[k] * .6; g.fillStyle = AMARELO; g.fill(); g.globalAlpha = 1; g.lineWidth = alvo ? 8 : 3; g.strokeStyle = AMARELO; g.stroke(); if (f > 0) { g.globalAlpha = .9; g.scale(f, f); g.fill(); } g.restore(); g.globalAlpha = 1;
    }
    if (prox) txt('CABEÇA', cx, cy + 95, 34, AMARELO);
    if (corpo) { const v = Math.max(-1.3, Math.min(1.3, cab)); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + v * 90, cy, 16, 0, 7); g.fill(); }
  }
  for (const m of [0, 1]) { const p = posMao(m); if (p) { g.beginPath(); g.arc(p[0] * L, p[1] * A, 30, 0, 7); g.fillStyle = COR[m]; g.fill(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); } else if (jogo && t > 0 && !AUTO) txt(m ? 'CADÊ A DIREITA?' : 'CADÊ A ESQUERDA?', m ? (X2 + L) / 2 : X1 / 2, A - 30, 30, COR[m]); }
  if (fase === 'calibrar') { txt('SE POSICIONE', L / 2, 90, 56, AMARELO); txt(corpo ? calib.msg : 'apareça na câmera, da cintura pra cima', L / 2, 420, 34); g.fillStyle = COR[0]; g.fillRect(0, A - 14, L * calib.n / 26, 14); }
  C.efeitos(); if (corpo) txt(C.fps().toFixed(0) + ' fps', L / 2, A - 12, 16, '#fff9');
}
C.abertura(`<h1>MAESTRO 2</h1><p>Fique a um metro ou um metro e meio da câmera, da cintura pra cima.</p><p><span class="e">Mão esquerda</span> nas três áreas da esquerda, <span class="d">mão direita</span> nas da direita.<br>Quando a área encher, esteja com a mão nela.<br>Na seta amarela, balance a cabeça pro lado.</p>`, async () => {
  if (AUTO) return comecar();
  C.painel('<p>Ligando a câmera...</p>'); await C.ligarCamera(); C.painel('<p>Carregando o rastreador de corpo...</p>');
  const d = await C.criarDetector('PoseLandmarker', 'pose_landmarker_full.task', { numPoses: 1 }); pedir(); C.cadaQuadro(d, ler);
});
requestAnimationFrame(desenhar);
window.__estado = () => ({ fase, t: fase === 'jogo' ? C.tempo() : null, notas: M?.notas, corpo: !!corpo, cab, maos, msg: calib?.msg, fps: C.fps() });
