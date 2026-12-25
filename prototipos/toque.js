import * as C from './comum.js';
import { Juiz } from './grieg.js';
import { Rastreador } from './maos-logica.js';
import { montar, Contato, Ouvido, pose, tamanho, pontoZona, ZONAS, POSES, PARTES_NOMES } from './toque-logica.js';
const { L, A, g, AUTO, txt, seg } = C, CORZ = ['#45b4ff', '#a6f03c', '#ff9a2e'], CORP = '#ffd34d', CORV = '#ff6db3', PX = 190; // PX: pixels por segundo na partitura
let fase = 'inicio', rast = new Rastreador(), contato = new Contato(), ouvido = null, medidor = null, calib, M, juiz, dets = [], ult = { toque: null, palmaCam: -9, palmaMic: -9, voz: -9 }, lidos = 0, semInst = 0, semToc = 0, fonte = { camera: 0, mic: 0 }, poseCerta = [0, 0], nivelMic = 0, golpe = null;

async function ligarMicrofone() {
  const f = await navigator.mediaDevices.getUserMedia({ video: false, audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } }), ac = C.audio(), s = ac.createMediaStreamSource(f);
  const fio = (tipo, freq) => { const b = ac.createBiquadFilter(), a = ac.createAnalyser(); b.type = tipo; b.frequency.value = freq; b.Q.value = .7; a.fftSize = 1024; s.connect(b).connect(a); return { a, d: new Float32Array(1024) }; }; // só analisa: não toca nem grava
  const ag = fio('highpass', 1800), gr = fio('bandpass', 400); ouvido = new Ouvido();
  medidor = () => { ag.a.getFloatTimeDomainData(ag.d); gr.a.getFloatTimeDomainData(gr.d); let p = 0, e = 0; for (const v of ag.d) p = Math.max(p, Math.abs(v)); for (const v of gr.d) e += v * v; return [p, Math.sqrt(e / 1024)]; };
}
function escutar() {
  if (!medidor) return; const [a, gr] = medidor(), r = ouvido.ouvir(a, gr, seg()); nivelMic = Math.max(a, nivelMic * .92);
  if (r.palma) { ult.palmaMic = seg(); if (fase === 'palmas') { calib.picos.push(a); golpe = seg(); if (calib.picos.length >= 3) { ouvido.limiar = Math.max(.03, [...calib.picos].sort((x, y) => x - y)[1] * .35); fase = 'espera'; setTimeout(comecar, 500); } } }
  if (r.voz) ult.voz = seg();
}
const esc = P => P.map(p => [p[0] * C.ASPECTO, p[1]]); // em alturas de tela
function ler(r, t) {
  const nome = r.handedness ?? r.handednesses ?? [];
  dets = r.landmarks.map((im, i) => { const P = C.espelhar(im), E = esc(P); return { P, E, p: [0, 1].map(j => [5, 9, 13, 17].reduce((s, k) => s + P[k][j], 0) / 4), tam: tamanho(E), rotulo: nome[i]?.[0]?.categoryName }; });
  if (fase === 'calibrar') return calibrar(t);
  rast.atualizar(dets, t); const vista = m => rast.maos[m]?.t === t ? rast.maos[m].det : null, inst = vista(0), toc = vista(1);
  contato.atualizar(inst?.E, toc?.E, t);
  for (const e of contato.eventos.splice(0)) { if (e.tipo === 'toque') ult.toque = e; else ult.palmaCam = e.t; if (fase !== 'jogo') golpe = t; }
  if (fase === 'jogo' && C.tempo() > 0) { lidos++; semInst += !inst; semToc += !toc; }
}
function calibrar(t) {
  const c = calib, d = [...dets].sort((a, b) => a.p[0] - b.p[0]);
  c.msg = d.length < 2 ? 'mostre as duas mãos, separadas' : d[0].tam > .3 ? 'chegue mais pra trás' : d[0].tam < .07 ? 'chegue mais perto' : pose(d[0].E) !== 0 ? 'mão esquerda em pé, dedos pra cima' : 'segure aí';
  if (c.msg !== 'segure aí') { c.n = Math.max(0, c.n - 2); if (!c.n) c.v = []; return; }
  c.v.push(d.map(x => x.rotulo)); if (++c.n < 22) return;
  const maioria = i => { const x = c.v.map(v => v[i]); return x.sort((p, q) => x.filter(v => v === p).length - x.filter(v => v === q).length).pop(); }, a = maioria(0), b = maioria(1);
  rast = new Rastreador(a !== b ? [a, b] : [null, null]); rast.atualizar(d, t); contato = new Contato();
  if (ouvido) { calib.picos = []; fase = 'palmas'; } else comecar();
}
const pedir = () => { calib = { n: 0, v: [], msg: '' }; fase = 'calibrar'; C.painel(''); };
function comecar() { M = montar(); juiz = new Juiz(M.notas, AUTO ? 0 : .09); lidos = semInst = semToc = 0; fonte = { camera: 0, mic: 0 }; poseCerta = [0, 0]; ult = { toque: null, palmaCam: -9, palmaMic: -9, voz: -9 }; C.painel(''); C.tocarGrieg(M); fase = 'jogo'; }
const agora = q => seg() - q < .07;
function passo(t) {
  const P = contato.inst?.P;
  const ativo = n => {
    if (AUTO) return t >= n.t - .1;
    if (n.tipo === 'toque') return ult.toque && ult.toque.zona === n.zona && agora(ult.toque.t);
    if (n.tipo === 'voz') return agora(ult.voz) || (!ouvido && agora(ult.palmaCam));
    return agora(ult.palmaMic) || agora(ult.palmaCam);
  };
  for (const e of juiz.atualizar(t, ativo, .26)) {
    const n = e.nota, cor = n.tipo === 'toque' ? CORZ[n.zona] : n.tipo === 'voz' ? CORV : CORP, x = 260, y = yNota(n);
    if (e.tipo === 'erro') { C.cantar(false); C.avisar('PASSOU', x, 640, '#aab'); continue; }
    C.cantar(true); C.estourar(x, y, cor, 30, 14); C.avisar(Math.abs(n.erro) < .12 ? 'PERFEITO' : 'BOA', x, 640, cor); const q = C.quando(n.t);
    if (n.tipo === 'toque') { const p = PARTES_NOMES[n.parte][2]; if (P && !AUTO) { poseCerta[+(pose(P) === p)]++; const z = pontoZona(P, n.zona); C.estourar(z[0] / C.ASPECTO * L, z[1] * A, cor, 20); } C.som(n.midi + 12, q, .35, ['triangle', 'sine', 'sawtooth'][p], [.24, .24, .07][p]); }
    else { if (n.tipo === 'palma') fonte[agora(ult.palmaMic) ? 'mic' : 'camera']++; C.chiado(q, .12, .3, 1100); C.bumbo(q, .4); }
  }
  if (t > M.duracao + .6) terminar();
}
function terminar() {
  fase = 'fim'; const c = f => juiz.conta(f), partes = PARTES_NOMES.map(([n], i) => [`${i + 1}. ${n}`, c(x => x.parte === i)]);
  const linhas = [...ZONAS.map((z, i) => [z, c(n => n.zona === i)]), ['PALMAS', c(n => n.tipo === 'palma')], ['HEY!', c(n => n.tipo === 'voz')], ...partes];
  C.salvar({ modo: 'toque', quando: new Date().toISOString(), geral: c(), linhas, maxCombo: juiz.maxCombo, erros: juiz.notas.filter(n => n.estado === 'erro').map(n => ({ t: +n.t.toFixed(1), tipo: n.tipo, zona: n.zona })), atrasos: juiz.notas.filter(n => n.estado === 'acerto').map(n => n.erro), palmasPor: fonte, posicaoErradaCerta: poseCerta, tec: AUTO ? null : { ...C.tecnico(), semInstrumento: +(semInst / Math.max(1, lidos)).toFixed(3), semQueToca: +(semToc / Math.max(1, lidos)).toFixed(3), mic: !!ouvido, limiarMic: ouvido?.limiar } });
  C.telaFim(juiz, linhas, comecar, pedir);
}
// ---------- desenho ----------
const PY = [900, 820, 740], yNota = n => n.tipo === 'toque' ? PY[n.zona] : 820;
function partitura(t) {
  g.fillStyle = '#070a1ccc'; g.fillRect(0, 690, L, 270);
  ZONAS.forEach((z, i) => { g.globalAlpha = .18; g.fillStyle = CORZ[i]; g.fillRect(0, PY[i] - 34, L, 68); g.globalAlpha = 1; txt(z, 14, PY[i], 24, CORZ[i], 'left'); });
  g.fillStyle = '#fff'; g.fillRect(257, 696, 6, 258);
  for (const n of M.notas) {
    const x = 260 + (n.t - t) * PX; if (x < 180 || x > L + 80 || n.estado === 'acerto') continue; g.globalAlpha = n.estado ? .25 : 1;
    if (n.tipo === 'toque') { g.beginPath(); g.arc(x, PY[n.zona], 28, 0, 7); g.fillStyle = CORZ[n.zona]; g.fill(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); }
    else { const v = n.tipo === 'voz'; g.fillStyle = v ? CORV : CORP; g.fillRect(x - 17, 712, 34, 218); if (g.globalAlpha === 1) { g.save(); g.translate(x, 821); g.rotate(-Math.PI / 2); g.font = "36px 'VT323',monospace"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1a1400'; g.fillText(v ? 'GRITE HEY!' : 'PALMA', 0, 0); g.restore(); } }
    g.globalAlpha = 1;
  }
}
function icone(p, x, y, cor) { g.save(); g.translate(x, y); g.rotate([0, 45, 90][p] * Math.PI / 180); g.fillStyle = cor; g.fillRect(-16, -8, 32, 42); for (let i = 0; i < 4; i++) g.fillRect(-16 + i * 8.5, -44 + Math.abs(i - 1.5) * 5, 6.5, 40); g.restore(); }
function maoViva(prox) {
  const c = contato.inst, P = c?.P, X = p => [p[0] / C.ASPECTO * L, p[1] * A];
  if (P) { const larg = tamanho(P) * A * .75, U = [[-.08, .25], [.29, .6], [.64, 1.02]]; g.lineCap = 'round'; U.forEach(([a, b], z) => { const at = u => X([0, 1].map(j => P[0][j] + (P[12][j] - P[0][j]) * u)), alvo = prox?.tipo === 'toque' && prox.zona === z; g.globalAlpha = alvo ? .85 : .28; g.lineWidth = larg * (alvo ? .8 : .5); g.strokeStyle = CORZ[z]; const m = (b - a) * .28; g.beginPath(); g.moveTo(...at(a + m)); g.lineTo(...at(b - m)); g.stroke(); }); g.globalAlpha = 1; }
  const T = rast.maos[1]; if (T && seg() - T.t < .15) for (const i of [8, 12, 16]) { const [x, y] = [T.det.P[i][0] * L, T.det.P[i][1] * A]; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fillStyle = '#fff'; g.fill(); }
}
function desenhar() {
  requestAnimationFrame(desenhar); escutar(); const jogo = fase === 'jogo', t = jogo ? C.tempo() : 0; if (jogo) passo(t);
  const prox = jogo && M.notas.find(n => !n.estado), parte = prox ? prox.parte : 0, [nome, cor, p] = PARTES_NOMES[parte]; C.fundo(cor, .22);
  if (fase !== 'calibrar') maoViva(prox && prox.t - t < 1 ? prox : null);
  if (jogo) {
    partitura(t); C.topo(nome, t, M.duracao, juiz.combo); const P = contato.inst?.P, certa = P && pose(P) === p; if (parte < 5) { icone(p, 90, 100, certa || AUTO ? '#a6f03c' : '#ff7a6b'); txt(certa || AUTO ? 'posição certa' : 'vire a mão', 90, 175, 24, certa || AUTO ? '#a6f03c' : '#ff7a6b'); }
    if (juiz.combo > 2) txt('COMBO ' + juiz.combo, L - 130, 60, 40, CORP); if (!P && t > 0 && !AUTO) txt('CADÊ A MÃO INSTRUMENTO?', L / 2, 640, 34, '#ff7a6b');
  }
  if (fase === 'calibrar') { dets.forEach(d => d.P.forEach(q => { g.fillStyle = '#fff'; g.fillRect(q[0] * L - 4, q[1] * A - 4, 8, 8); })); txt('MÃO ESQUERDA EM PÉ', L / 2, 80, 54, CORP); txt('e a direita ao lado, sem encostar', L / 2, 145, 34); icone(0, L * .35, 250, '#a6f03c'); txt(calib.msg, L / 2, A - 80, 40); g.fillStyle = '#a6f03c'; g.fillRect(0, A - 14, L * calib.n / 22, 14); }
  if (fase === 'palmas' || fase === 'espera') { txt('BATA 3 PALMAS', L / 2, 80, 60, CORP); txt('•'.repeat(calib.picos.length) || 'pro microfone te conhecer', L / 2, 160, 50); txt('sem som? clique aqui pra usar só a câmera', L / 2, A - 80, 30, '#fff9'); }
  if (ouvido) { g.fillStyle = '#fff3'; g.fillRect(L - 30, 200, 14, 300); g.fillStyle = CORP; const h = Math.min(300, nivelMic * 600); g.fillRect(L - 30, 500 - h, 14, h); txt('mic', L - 23, 520, 18, '#fff9'); }
  C.efeitos();
}
document.getElementById('tela').addEventListener('click', () => { if (fase === 'palmas') { ouvido = medidor = null; comecar(); } });
C.abertura(`<h1>MÃO NA MÃO</h1><p>A mão esquerda é o instrumento, a direita toca nela.</p><p><span style="color:${CORZ[2]}">Dedos</span> é agudo, <span style="color:${CORZ[1]}">palma da mão</span> é médio, <span style="color:${CORZ[0]}">pulso</span> é grave.<br>Na barra amarela, bata palma. No fim, grite HEY!<br>O desenho no canto mostra a posição: em pé, deitada ou inclinada.</p><p>Use fone, se puder.</p>`, async () => {
  if (AUTO) return comecar();
  C.painel('<p>Ligando a câmera e o microfone...</p>'); await C.ligarCamera(); try { await ligarMicrofone(); } catch (e) { console.warn('sem microfone', e.name); ouvido = medidor = null; }
  C.painel('<p>Carregando o rastreador de mãos...</p>'); const d = await C.criarDetector('HandLandmarker', 'hand_landmarker.task', { numHands: 2, minHandDetectionConfidence: .4, minHandPresenceConfidence: .4, minTrackingConfidence: .35 }); pedir(); C.cadaQuadro(d, ler);
});
requestAnimationFrame(desenhar);
window.__estado = () => ({ fase, t: fase === 'jogo' ? C.tempo() : null, notas: M?.notas, dets: dets.length, msg: calib?.msg, mic: !!ouvido, nivelMic, fps: C.fps() });
