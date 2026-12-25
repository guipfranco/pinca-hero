import { ACORDES, T, ASPECTO, RAIO, RAIO_RASTRO, NIVEIS, montarMusica, altura, noTempo, ponto, ideal, dist, Rastreador, Partida } from './maos-logica.js';
const $ = id => document.getElementById(id), video = $('video'), tela = $('tela'), g = tela.getContext('2d'), L = 1280, A = 960;
const AUTO = new URLSearchParams(location.search).has('auto'), COR = ['#a6f03c', '#ff6db3'], LETRA = ['E', 'D'], SURGE = 1.7;
let fase = 'inicio', detector, rastreador = new Rastreador(), dets = [], calib, partida, musica, inicio = 0, faiscas = [], aviso = null, cauda = [[], []], quadros = [], proc = [], perdidos = [0, 0], lidos = 0, pulso = 0;
const painel = h => { $('painel').hidden = !h; $('conteudo').innerHTML = h || ''; }, seg = () => performance.now() / 1000, X = p => p[0] * L, Y = p => p[1] * A;

// ---------- áudio ----------
let ac, mestre, ruido, vozes = [];
const hz = m => 440 * 2 ** ((m - 69) / 12);
async function ligarAudio() {
  if (!ac) {
    ac = new AudioContext({ latencyHint: 'interactive' }); mestre = ac.createGain(); mestre.gain.value = 0.5; mestre.connect(ac.destination);
    ruido = ac.createBuffer(1, ac.sampleRate / 4, ac.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    vozes = [0, 1].map(() => { // uma voz contínua por mão, para os rastros
      const o = ac.createOscillator(), f = ac.createBiquadFilter(), v = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain();
      o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 4; v.gain.value = 0; vib.frequency.value = 5.5; vg.gain.value = 5;
      vib.connect(vg).connect(o.detune); o.connect(f).connect(v).connect(mestre); o.start(); vib.start(); return { o, f, v };
    });
  }
  await ac.resume();
}
function som(midi, t, dur, tipo, vol) {
  const o = ac.createOscillator(), v = ac.createGain(); o.type = tipo; o.frequency.value = hz(midi);
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + 0.006); v.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(v).connect(mestre); o.start(t); o.stop(t + dur + 0.02);
}
function chiado(t, dur, vol, corte) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = ruido; f.type = 'highpass'; f.frequency.value = corte;
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f).connect(v).connect(mestre); s.start(t); s.stop(t + dur);
}
function bumbo(t) {
  const o = ac.createOscillator(), v = ac.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  v.gain.setValueAtTime(0.5, t); v.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(v).connect(mestre); o.start(t); o.stop(t + 0.2);
}
function agendarBase(t0) {
  for (let i = 0; i < 4; i++) som(i === 3 ? 88 : 81, t0 - (4 - i) * T, 0.08, 'square', 0.15);
  for (let c = 0; c < 20; c++) for (let k = 0; k < 8; k++) {
    const a = ACORDES[c % 4], n = c >> 2, t = t0 + (c * 4 + k / 2) * T;
    som(a.baixo + (k % 4 === 3 ? 12 : 0), t, T * 0.45, 'triangle', 0.38); if (k % 2 === 0) bumbo(t); if (k % 4 === 2) chiado(t, 0.12, 0.18, 1500);
    if (n > 0) chiado(t, 0.04, 0.05, 7000); if (n > 1) som(a.notas[k % 4] - 12, t, T * 0.2, 'square', 0.025);
  }
  som(57, t0 + 80 * T, 1.6, 'triangle', 0.4);
}
const tempo = () => ac.currentTime - (ac.outputLatency || 0) - inicio;

// ---------- câmera ----------
async function ligarCamera() {
  const abrir = id => navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 }, ...(id ? { deviceId: { exact: id } } : {}) } }), virtual = /virtual|animaze|obs/i;
  let f = await abrir();
  if (virtual.test(f.getVideoTracks()[0].label)) { const real = (await navigator.mediaDevices.enumerateDevices()).find(d => d.kind === 'videoinput' && !virtual.test(d.label)); if (real) { f.getTracks().forEach(x => x.stop()); f = await abrir(real.deviceId); } }
  video.srcObject = f; await video.play();
}
async function ligarDetector() {
  const { FilesetResolver, HandLandmarker } = await import('../vendor/vision_bundle.mjs'), arq = await FilesetResolver.forVisionTasks(new URL('../vendor/wasm', location.href).href);
  const criar = delegate => HandLandmarker.createFromOptions(arq, { baseOptions: { modelAssetPath: '../vendor/hand_landmarker.task', delegate }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.4, minHandPresenceConfidence: 0.4, minTrackingConfidence: 0.35 });
  try { detector = await criar('GPU'); } catch (e) { console.warn('sem GPU, usando CPU', e); detector = await criar('CPU'); }
}
// Recorte 4:3 do vídeo que aparece na tela (câmera 16:9 ou em pé também serve).
function recorte() { const w = video.videoWidth, h = video.videoHeight, cw = Math.min(w, h * ASPECTO), ch = cw / ASPECTO; return { x: (w - cw) / 2, y: (h - ch) / 2, w: cw, h: ch, W: w, H: h }; }
function cadaQuadro() {
  const a = performance.now();
  try {
    const r = detector.detectForVideo(video, a), c = recorte(), nome = r.handedness ?? r.handednesses ?? [];
    proc.push(performance.now() - a); if (proc.length > 300) proc.shift(); quadros.push(a); if (quadros.length > 60) quadros.shift();
    dets = r.landmarks.map((im, i) => {
      const P = im.map(p => [1 - (p.x * c.W - c.x) / c.w, (p.y * c.H - c.y) / c.h]), m = [5, 9, 13, 17].map(k => P[k]);
      return { P, p: [0, 1].map(j => m.reduce((s, q) => s + q[j], 0) / 4), palma: dist(P[0], P[9]), rotulo: nome[i]?.[0]?.categoryName };
    });
    rastreador.atualizar(dets, a / 1000);
    if (fase === 'calibrar') calibrar(a);
    if (fase === 'jogo' && tempo() > 0) { lidos++; for (const m of [0, 1]) if (rastreador.maos[m]?.t !== a / 1000) perdidos[m]++; }
  } catch (e) { console.error(e); }
  video.requestVideoFrameCallback ? video.requestVideoFrameCallback(cadaQuadro) : requestAnimationFrame(cadaQuadro);
}
const fps = () => quadros.length > 2 ? 1000 * (quadros.length - 1) / (quadros.at(-1) - quadros[0]) : 0, media = a => a.reduce((x, y) => x + y, 0) / a.length;
const CASA = [[.3, .5], [.7, .5]];
function calibrar(a) {
  const c = calib, d = [...dets].sort((x, y) => x.p[0] - y.p[0]), palma = d.length ? Math.max(...d.map(x => x.palma)) : 0;
  c.msg = d.length < 2 ? 'mostre as duas mãos' : palma > 0.24 ? 'chegue mais pra trás' : palma < 0.05 ? 'chegue mais perto' : 'ponha cada mão no seu círculo';
  const ok = d.length === 2 && palma <= 0.24 && palma >= 0.05 && d.every((x, i) => dist(x.p, CASA[i]) < 0.15);
  if (!ok) { c.n = Math.max(0, c.n - 2); if (!c.n) c.votos = []; return; }
  c.msg = 'segure aí'; c.n++; c.votos.push(d.map(x => x.rotulo)); c.palma = palma;
  if (c.n >= 24) {
    const maioria = i => { const x = c.votos.map(v => v[i]); return x.sort((p, q) => x.filter(v => v === p).length - x.filter(v => v === q).length).pop(); }, e = maioria(0), dd = maioria(1);
    rastreador = new Rastreador(e !== dd ? [e, dd] : [null, null]); rastreador.atualizar(d, a / 1000); comecar();
  }
}
function pedirCalibracao() { calib = { n: 0, votos: [], msg: '' }; fase = 'calibrar'; painel(''); }

// ---------- jogo ----------
function comecar() {
  musica = montarMusica(); partida = new Partida(musica.notas, AUTO ? 0 : 0.08); faiscas = []; aviso = null; perdidos = [0, 0]; lidos = 0; rastreador.discordou = 0; painel('');
  inicio = ac.currentTime + 4 * T + 1.2; agendarBase(inicio); fase = 'jogo';
}
function estourar(p, cor, n = 26, f = 13) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = Math.random() * f + 3; faiscas.push({ x: X(p), y: Y(p), vx: Math.cos(a) * v, vy: Math.sin(a) * v, v: 1, cor }); } }
function passo(t) {
  const maos = [0, 1].map(m => { if (AUTO) { const p = ideal(musica.notas, m, t); return { p, ant: p }; } return rastreador.posicao(m, seg()); });
  for (const e of partida.atualizar(t, maos)) {
    const n = e.nota, p = noTempo(n, n.fim);
    if (e.tipo === 'erro') aviso = { txt: 'PASSOU', p, cor: '#aab', t: seg() };
    else {
      if (!n.rastro) { const q = Math.max(ac.currentTime, inicio + n.t); som(n.midi, q, T * 0.9, 'square', 0.17); som(n.midi + 12, q, T * 0.4, 'triangle', 0.12); chiado(q, 0.05, 0.12, 4000); }
      aviso = { txt: n.rastro ? Math.round(n.coberto * 100) + '%' : n.movimento ? 'PERFEITO' : 'BOA', p, cor: COR[n.mao], t: seg() }; estourar(p, COR[n.mao]); pulso = 1;
    }
  }
  for (const m of [0, 1]) { // rastro: a voz soa enquanto a mão acompanha, a altura segue o caminho e o brilho segue a velocidade
    const n = musica.notas.find(x => x.rastro && x.mao === m && !x.estado && x.seguindo), z = vozes[m], agora = ac.currentTime;
    z.v.gain.setTargetAtTime(n ? 0.13 : 0, agora, n ? 0.02 : 0.05);
    if (n) { const q = noTempo(n, t); z.o.frequency.setTargetAtTime(hz(altura(t / T, q[1])), agora, 0.025); const v = rastreador.maos[m]?.v ?? [0, 0]; z.f.frequency.setTargetAtTime(900 + Math.min(3500, Math.hypot(...v) * 4000), agora, 0.06); if (Math.random() < 0.6) estourar(maos[m].p, COR[m], 2, 5); }
  }
  if (t > musica.duracao + 1.2) terminar();
  return maos;
}
function terminar() {
  fase = 'fim'; vozes.forEach(z => z.v.gain.setTargetAtTime(0, ac.currentTime, 0.05));
  const r = partida.resumo(), pct = o => Math.round(100 * o.acertos / o.total) + '%';
  const dados = { modo: AUTO ? 'maos-auto' : 'maos', quando: new Date().toISOString(), ...r, tec: AUTO ? null : { fps: +fps().toFixed(1), msPorQuadro: +media(proc).toFixed(1), semEsquerda: +(perdidos[0] / lidos).toFixed(3), semDireita: +(perdidos[1] / lidos).toFixed(3), rotuloDiscordou: rastreador.discordou, quadros: lidos, palma: calib.palma, camera: video.srcObject?.getVideoTracks()[0]?.label } };
  window.__resultado = dados; if (!AUTO) fetch('/resultado', { method: 'POST', body: JSON.stringify(dados) }).catch(() => {});
  painel(`<h1>${pct(r.geral)} DAS NOTAS</h1><p>${r.pontos} pontos, maior combo ${r.maxCombo}</p><table><tr><td class="e">Mão esquerda</td><td>${pct(r.esquerda)}</td></tr><tr><td class="d">Mão direita</td><td>${pct(r.direita)}</td></tr><tr><td>Batidas</td><td>${pct(r.batidas)}</td></tr><tr><td>Rastros</td><td>${pct(r.rastros)}</td></tr>${NIVEIS.map((n, i) => `<tr><td>${i + 1}. ${n.nome}</td><td>${pct(r.porNivel[i])}</td></tr>`).join('')}</table><button id="denovo">DE NOVO</button>${AUTO ? '' : '<button id="recal">REPOSICIONAR</button>'}`);
  $('denovo').onclick = comecar; if ($('recal')) $('recal').onclick = pedirCalibracao;
}

// ---------- desenho ----------
function txt(s, x, y, tam, cor = '#fff') { g.font = `${Math.round(tam * 1.2)}px 'VT323',monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = '#070a1ccc'; g.strokeText(s, x, y); g.fillStyle = cor; g.fillText(s, x, y); }
function circ(p, r, cor, esp, cheio) { g.beginPath(); g.arc(X(p), Y(p), r * A, 0, 6.3); if (cheio) { g.fillStyle = cheio; g.fill(); } if (esp) { g.lineWidth = esp; g.strokeStyle = cor; g.stroke(); } }
function desenharNota(n, t) {
  const falta = n.t - t, cor = COR[n.mao]; if (falta > SURGE || n.estado) return;
  const surg = Math.min(1, (SURGE - falta) / 0.3), r = RAIO * 0.85; g.globalAlpha = surg;
  if (n.rastro) {
    g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= 40; i++) { const p = ponto(n, i / 40); g[i ? 'lineTo' : 'moveTo'](X(p), Y(p)); }
    g.globalAlpha = surg * 0.35; g.lineWidth = 90; g.strokeStyle = cor; g.stroke(); g.globalAlpha = surg; g.lineWidth = 5; g.strokeStyle = '#fff'; g.setLineDash([4, 18]); g.stroke(); g.setLineDash([]);
    circ(ponto(n, 1), 0.03, cor, 5, '#070a1c');
  }
  const p = noTempo(n, t);
  circ(p, r, cor, 8, falta < 0 && n.seguindo ? cor : cor + '55'); txt(LETRA[n.mao], X(p), Y(p), 54);
  if (falta > 0) { g.globalAlpha = surg * 0.9; circ(p, r + falta / SURGE * 0.2, '#fff', 5); }
  g.globalAlpha = 1;
}
function desenhar() {
  requestAnimationFrame(desenhar);
  const t = fase === 'jogo' ? tempo() : 0; let maos = [null, null];
  if (fase === 'jogo') maos = passo(t); else if (!AUTO) maos = [0, 1].map(m => rastreador.posicao(m, seg()));
  const jogando = fase === 'jogo', nivel = Math.min(4, Math.max(0, Math.floor(t / (16 * T)))), N = NIVEIS[nivel];
  g.fillStyle = '#0a0f2a'; g.fillRect(0, 0, L, A);
  if (video.videoWidth) { const c = recorte(); g.save(); g.translate(L, 0); g.scale(-1, 1); g.globalAlpha = 0.6; g.drawImage(video, c.x, c.y, c.w, c.h, 0, 0, L, A); g.restore(); }
  pulso *= 0.9; g.globalAlpha = 0.38 + pulso * 0.12; g.fillStyle = N.cor; g.fillRect(0, 0, L, A); g.globalAlpha = 1;
  if (jogando) {
    for (const n of [...musica.notas].reverse()) desenharNota(n, t);
    txt(N.nome, L / 2, 50, 44, '#ffd34d'); g.fillStyle = '#fff3'; g.fillRect(340, 88, 600, 8); g.fillStyle = '#a6f03c'; g.fillRect(340, 88, 600 * Math.min(1, Math.max(0, t / musica.duracao)), 8);
    if (partida.combo > 2) txt('COMBO ' + partida.combo, L / 2, 905, 40, '#ffd34d');
    if (t < 0) { const c = Math.ceil(-t / T); if (c <= 4) txt(c, L / 2, A / 2, 160); }
  }
  for (const m of [0, 1]) { // cometa da mão
    const c = cauda[m]; if (maos[m]) c.push(maos[m].p); else c.shift(); if (c.length > 14) c.shift();
    g.lineCap = 'round'; for (let i = 1; i < c.length; i++) { g.globalAlpha = i / c.length * 0.8; g.lineWidth = i * 2.2; g.strokeStyle = fase === 'calibrar' ? '#fff' : COR[m]; g.beginPath(); g.moveTo(X(c[i - 1]), Y(c[i - 1])); g.lineTo(X(c[i]), Y(c[i])); g.stroke(); } g.globalAlpha = 1;
    if (maos[m] && fase !== 'calibrar') circ(maos[m].p, 0.03, '#fff', 5, COR[m]);
    else if (jogando && t > 0) { g.globalAlpha = 0.9; txt('CADÊ A ' + (m ? 'DIREITA' : 'ESQUERDA') + '?', m ? L - 190 : 190, 905, 30, COR[m]); g.globalAlpha = 1; }
  }
  faiscas = faiscas.filter(s => (s.v -= 0.035) > 0); for (const s of faiscas) { s.x += s.vx; s.y += s.vy; s.vy += 0.4; g.globalAlpha = s.v; g.fillStyle = s.cor; g.fillRect(s.x - 6, s.y - 6, 12, 12); } g.globalAlpha = 1;
  if (aviso && seg() - aviso.t < 0.5) txt(aviso.txt, X(aviso.p), Y(aviso.p) - 110, 38, aviso.cor);
  if (fase === 'calibrar') {
    [0, 1].forEach(m => { circ(CASA[m], 0.15, COR[m], 8, COR[m] + '33'); txt(LETRA[m], X(CASA[m]), Y(CASA[m]) - 185, 60, COR[m]); }); dets.forEach(d => circ(d.p, 0.03, '#fff', 5, '#fff8'));
    txt('DUAS MÃOS', L / 2, 90, 60, '#ffd34d'); txt(calib.msg, L / 2, 160, 36); g.fillStyle = '#a6f03c'; g.fillRect(0, A - 14, L * calib.n / 24, 14);
  }
  if (video.videoWidth) { g.font = "20px 'VT323',monospace"; g.textAlign = 'right'; g.fillStyle = '#fff9'; g.fillText(fps().toFixed(0) + ' fps', L - 16, 24); }
}
painel(`<h1>MAESTRO</h1><p>Fique a mais ou menos um metro da câmera, com as duas mãos aparecendo.</p><p><span class="e">Verde (E)</span> é a mão esquerda, <span class="d">rosa (D)</span> é a direita.<br>Bata no círculo quando o anel branco fechar.<br>Quando ele andar, vá junto.</p><p>O vídeo não é gravado nem sai deste computador.</p><button id="ir">JOGAR</button>`);
$('ir').onclick = async () => {
  try {
    await ligarAudio(); if (AUTO) return comecar();
    painel('<p>Ligando a câmera...</p>'); await ligarCamera(); painel('<p>Carregando o rastreador de mãos...</p>'); await ligarDetector();
    await new Promise(r => setTimeout(r, 50)); detector.detectForVideo(video, performance.now()); pedirCalibracao(); cadaQuadro();
  } catch (e) {
    console.error(e); const m = { NotAllowedError: 'A câmera foi bloqueada. Libere no cadeado ao lado do endereço e recarregue.', NotFoundError: 'Nenhuma câmera encontrada.', NotReadableError: 'Outro programa ou aba está usando a câmera. Feche e recarregue.' }[e.name];
    painel('<h1>NÃO DEU</h1><p id="erro"></p>'); $('erro').textContent = m || e.message || e;
  }
};
requestAnimationFrame(desenhar);
window.__estado = () => ({ fase, t: fase === 'jogo' ? tempo() : null, notas: musica?.notas, dets: dets.length, rotulos: dets.map(d => d.rotulo), palmas: dets.map(d => d.palma), msg: calib?.msg });
