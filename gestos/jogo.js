import { GESTOS, medir, limitesDe, Gestos, Partida } from './logica.js';
import { NIVEIS, DIFICULDADES, montarMusica } from './musica.js';
const T = 0.5, TESTE = [59, 62, 66, 71]; // contagem inicial e notas da calibração
const $ = id => document.getElementById(id), video = $('video'), tela = $('tela'), g = tela.getContext('2d');
const L = tela.width, A = tela.height, CORES = ['#a6f03c', '#ff9a2e', '#ff4fa3', '#45b4ff'];
const q = new URLSearchParams(location.search), AUTO = q.has('auto'), TECLADO = q.has('teclado') || AUTO;
const TOPO = 150, LINHA = 610, CAM = 690;

let fase = 'inicio', detector, ultima = null, gestos = null;
let calib, partida, musica, inicio = 0, brilho = [0, 0, 0, 0], faiscas = [], aviso = null, quadros = [], proc = [], semMao = 0, comMao = 0;
let dificuldade = 1, atraso = TECLADO ? 0 : 0.05; // o atraso da câmera aprendido numa partida vale para a próxima
// Recorde por nível, só neste navegador
const chave = i => 'pinca-hero-gestos-' + i;
const recorde = i => { try { const v = localStorage.getItem(chave(i)); return v === null ? null : +v; } catch { return null; } };
const coluna = p => 110 + p * 130;
const painel = html => { $('painel').hidden = !html; $('conteudo').innerHTML = html || ''; };
const esc = s => String(s).replace(/[<&]/g, c => c === '<' ? '&lt;' : '&amp;');

// ---------- áudio ----------
let ac, mestre, melodia, ruido;
const hz = m => 440 * 2 ** ((m - 69) / 12);
function ligarAudio() {
  if (ac) return ac.resume();
  ac = new AudioContext({ latencyHint: 'interactive' });
  mestre = ac.createGain(); mestre.gain.value = 0.5; mestre.connect(ac.destination);
  melodia = ac.createGain(); melodia.connect(mestre);
  ruido = ac.createBuffer(1, ac.sampleRate / 4, ac.sampleRate);
  const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ac.resume();
}
function som(midi, t, dur, tipo, vol, saida = mestre) {
  const o = ac.createOscillator(), v = ac.createGain();
  o.type = tipo; o.frequency.value = hz(midi);
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + 0.008); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(v).connect(saida); o.start(t); o.stop(t + dur + 0.02);
}
function chiado(t, dur, vol, corte) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
  s.buffer = ruido; f.type = 'highpass'; f.frequency.value = corte;
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(v).connect(mestre); s.start(t); s.stop(t + dur);
}
function bumbo(t) {
  const o = ac.createOscillator(), v = ac.createGain();
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  v.gain.setValueAtTime(0.6, t); v.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  o.connect(v).connect(mestre); o.start(t); o.stop(t + 0.2);
}
function agendarMusica(t0) {
  for (let i = 0; i < 4; i++) som(i === 3 ? 83 : 71, t0 - (4 - i) * T, 0.08, 'square', 0.15);
  for (const b of musica.base) {
    som(b.midi, b.t + t0, b.passo * 1.4, 'triangle', 0.45); som(b.midi + 12, b.t + t0, b.passo * 0.8, 'triangle', 0.16);
    if (b.golpe) { bumbo(b.t + t0); chiado(b.t + t0, 0.22, 0.3, 1200); continue; }
    if (b.nivel > 0) chiado(b.t + b.passo + t0, 0.04, 0.05 + b.nivel * 0.02, 6000);
    if (b.nivel > 1 && b.k % 2 === 0) bumbo(b.t + t0);
    if (b.nivel > 2 && b.k % 2) chiado(b.t + t0, 0.12, 0.2, 1500);
  }
  // A melodia passa por um canal próprio: errou, emudece; acertou, volta.
  melodia.gain.setValueAtTime(1, t0 - 0.1);
  for (const n of musica.melodia) { som(n.midi, t0 + n.t, n.dur, 'square', 0.13, melodia); if (n.forte > 0) som(n.midi + 12, t0 + n.t, n.dur * 0.7, 'square', 0.035, melodia); }
}
const volumeMelodia = v => { melodia.gain.cancelScheduledValues(ac.currentTime); melodia.gain.setTargetAtTime(v, ac.currentTime, 0.012); };
const tempo = () => ac.currentTime - (ac.outputLatency || 0) - inicio;

// ---------- câmera ----------
async function ligarCamera() {
  const abrir = id => navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 }, ...(id ? { deviceId: { exact: id } } : {}) } });
  const virtual = /virtual|animaze|obs/i;
  let fluxo = await abrir();
  if (virtual.test(fluxo.getVideoTracks()[0].label)) { // prefere a webcam de verdade
    const real = (await navigator.mediaDevices.enumerateDevices()).find(d => d.kind === 'videoinput' && !virtual.test(d.label));
    if (real) { fluxo.getTracks().forEach(f => f.stop()); fluxo = await abrir(real.deviceId); }
  }
  video.srcObject = fluxo; await video.play();
}
async function ligarDetector() {
  const { FilesetResolver, HandLandmarker } = await import('../vendor/vision_bundle.mjs');
  const arquivos = await FilesetResolver.forVisionTasks(new URL('../vendor/wasm', location.href).href);
  const criar = delegate => HandLandmarker.createFromOptions(arquivos, { baseOptions: { modelAssetPath: '../vendor/hand_landmarker.task', delegate }, runningMode: 'VIDEO', numHands: 1 });
  try { detector = await criar('GPU'); } catch (e) { console.warn('sem GPU, usando CPU', e); detector = await criar('CPU'); }
}
function cadaQuadro() {
  const agora = performance.now();
  try {
    const r = detector.detectForVideo(video, agora);
    proc.push(performance.now() - agora); if (proc.length > 300) proc.shift();
    quadros.push(agora); if (quadros.length > 60) quadros.shift();
    if (r.landmarks?.[0]) { ultima = { im: r.landmarks[0], d: medir(r.worldLandmarks[0]), t: agora }; if (fase === 'jogo') comMao++; }
    else { if (fase === 'jogo') semMao++; if (ultima && agora - ultima.t > 200) { ultima = null; gestos?.soltar(); } }
    if (r.landmarks?.[0]) {
      if (fase === 'calibrar') calibrar(ultima, agora);
      else if (gestos) for (const p of gestos.atualizar(ultima.d)) toque(p);
    }
  } catch (e) { console.error(e); }
  video.requestVideoFrameCallback ? video.requestVideoFrameCallback(cadaQuadro) : requestAnimationFrame(cadaQuadro);
}
const fps = () => quadros.length > 2 ? 1000 * (quadros.length - 1) / (quadros.at(-1) - quadros[0]) : 0;
const media = a => a.reduce((x, y) => x + y, 0) / a.length;

// ---------- calibração ----------
const SEGURAR = 12; // quadros parados em cada gesto
function calibrar(m, agora) {
  const c = calib;
  if (agora < c.espera) return;
  if (c.leitor.ler(m.d) !== c.passo) { c.amostras = []; return; }
  c.amostras.push(m.d);
  if (c.amostras.length < SEGURAR) return;
  c.medidas.push([0, 1, 2].map(i => media(c.amostras.slice(3).map(a => a[i]))));
  brilho[c.passo] = 1; som(TESTE[c.passo], ac.currentTime, 0.3, 'square', 0.18);
  c.passo++; c.amostras = []; c.espera = agora + 350;
  if (c.passo === GESTOS.length) { gestos = new Gestos(limitesDe(c.medidas)); comecar(); }
}
function pedirCalibracao() { calib = { passo: 0, amostras: [], espera: performance.now() + 400, medidas: [], leitor: new Gestos() }; gestos = null; fase = 'calibrar'; painel(''); }

// ---------- jogo ----------
function comecar() {
  musica = montarMusica(dificuldade);
  partida = new Partida(musica.notas, { atraso, janela: DIFICULDADES[dificuldade].janela });
  comMao = semMao = 0; faiscas = []; aviso = null; painel('');
  inicio = ac.currentTime + 4 * T + 1.2; melodia.gain.cancelScheduledValues(0); agendarMusica(inicio); fase = 'jogo';
}
function toque(p) {
  brilho[p] = 1;
  if (fase !== 'jogo') { if (ac) som(TESTE[p], ac.currentTime, 0.25, 'square', 0.15); return; }
  const r = partida.tocar(p, tempo());
  if (!r) return;
  volumeMelodia(1); aviso = { txt: r.boa ? 'PERFEITO' : 'BOA', cor: CORES[p], t: performance.now() };
  for (let i = 0; i < 16; i++) faiscas.push({ x: coluna(p) + 50, y: LINHA, vx: (Math.random() - .5) * 9, vy: -Math.random() * 9 - 2, v: 1, cor: CORES[p] });
}
function terminar() {
  fase = 'fim';
  const D = DIFICULDADES[dificuldade], r = partida.resumo(), valor = Math.floor(100 * r.geral.acertos / r.geral.total), antes = recorde(dificuldade), novo = !AUTO && valor > (antes ?? -1);
  if (novo) try { localStorage.setItem(chave(dificuldade), valor); } catch {}
  if (!TECLADO) atraso = r.atrasoFinal;
  const pct = o => o.total ? Math.round(100 * o.acertos / o.total) + '%' : '-';
  const tec = TECLADO ? null : { fps: +fps().toFixed(1), msPorQuadro: +media(proc).toFixed(1), quadrosSemMao: +(semMao / Math.max(1, semMao + comMao)).toFixed(3), limites: gestos.limites, camera: video.srcObject?.getVideoTracks()[0]?.label, largura: video.videoWidth };
  const dados = { modo: AUTO ? 'auto' : TECLADO ? 'teclado' : 'camera', dificuldade: D.nome, quando: new Date().toISOString(), ...r, tec, toques: partida.toques };
  window.__resultado = dados;
  painel(`<h1>${D.nome}: ${valor}%</h1><p>${r.geral.acertos} de ${r.geral.total} notas, ${r.pontos} pontos, maior combo ${r.maxCombo}${novo && antes !== null ? '<br>NOVO RECORDE!' : ''}</p>
  <table>${GESTOS.map((d, i) => `<tr><td style="color:${CORES[i]}">${d.icone} ${d.nome}</td><td>${pct(r.porGesto[i])}</td></tr>`).join('')}
  ${NIVEIS.map((n, i) => `<tr><td>${i + 1}. ${n.nome}</td><td>${pct(r.porNivel[i])}</td></tr>`).join('')}</table>
  <button id="denovo">DE NOVO</button><button id="trocar">TROCAR NÍVEL</button>${TECLADO ? '' : '<button id="recal">RECALIBRAR</button>'}`);
  $('denovo').onclick = comecar; $('trocar').onclick = abertura; if ($('recal')) $('recal').onclick = pedirCalibracao;
}

// ---------- desenho ----------
function txt(s, x, y, tam, cor = '#fff', alinhar = 'center') { g.font = `${Math.round(tam * 1.6)}px 'VT323','Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',monospace`; g.textAlign = alinhar; g.fillStyle = cor; g.fillText(s, x, y); }
function desenhar() {
  requestAnimationFrame(desenhar);
  const jogando = fase === 'jogo', t = jogando ? tempo() : 0;
  if (jogando) {
    if (AUTO) for (const n of partida.notas) if (!n.estado && t >= n.t) toque(n.pista);
    if (partida.avancar(t).length) { volumeMelodia(0.03); aviso = { txt: 'ERROU', cor: '#8890b5', t: performance.now() }; }
    if (t > musica.duracao + 1.2) terminar();
  }
  const nivel = jogando ? Math.max(0, musica.inicios.findLastIndex(x => t >= x)) : 0, N = NIVEIS[nivel];
  const f = g.createLinearGradient(0, 0, 0, A); f.addColorStop(0, '#0a0f2a'); f.addColorStop(1, N.cor); g.fillStyle = f; g.fillRect(0, 0, L, A);
  if (jogando) {
    txt(`${DIFICULDADES[dificuldade].nome}  PARTE ${nivel + 1}`, L / 2, 40, 16, '#a6f03c'); txt(N.nome, L / 2, 78, 26, '#ffd34d');
    g.fillStyle = '#ffffff22'; g.fillRect(100, 95, 520, 10); g.fillStyle = '#a6f03c'; g.fillRect(100, 95, 520 * Math.min(1, Math.max(0, t / musica.duracao)), 10);
  }
  for (let p = 0; p < 4; p++) {
    const x = coluna(p); brilho[p] *= 0.88;
    g.globalAlpha = 0.13 + brilho[p] * 0.4; g.fillStyle = CORES[p]; g.fillRect(x, TOPO, 100, LINHA - TOPO); g.globalAlpha = 1;
    txt(GESTOS[p].nome, x + 50, TOPO - 14, 13, CORES[p]);
    g.lineWidth = 5; g.strokeStyle = CORES[p]; g.fillStyle = gestos?.atual === p || brilho[p] > 0.3 ? CORES[p] : '#0008'; g.fillRect(x, LINHA - 34, 100, 68); g.strokeRect(x, LINHA - 34, 100, 68);
    g.globalAlpha = 0.45; txt(GESTOS[p].icone, x + 50, LINHA + 17, 30); g.globalAlpha = 1;
  }
  if (jogando) {
    const y = n => LINHA - (n.t - t) / DIFICULDADES[dificuldade].queda * (LINHA - TOPO), vis = musica.notas.filter(n => n.estado !== 'acerto' && y(n) > TOPO && y(n) < LINHA + 60);
    for (const n of vis) { const x = coluna(n.pista) + 6; g.globalAlpha = n.estado === 'erro' ? 0.25 : 1; g.fillStyle = CORES[n.pista]; g.fillRect(x, y(n) - 30, 88, 60); g.fillStyle = '#fff8'; g.fillRect(x, y(n) - 30, 88, 6); txt(GESTOS[n.pista].icone, x + 44, y(n) + 19, 30); g.globalAlpha = 1; }
    if (partida.combo > 2) txt(`COMBO ${partida.combo}  ×${1 + Math.min(3, Math.floor(partida.combo / 10))}`, L / 2, 678, 18, '#ffd34d');
    if (t < 0) { const c = Math.ceil(-t / T); if (c <= 4) txt(c, L / 2, 400, 80); if (!TECLADO) txt('COMECE COM A MÃO ABERTA', L / 2, 470, 20, '#ffd34d'); }
  }
  faiscas = faiscas.filter(s => (s.v -= 0.035) > 0); for (const s of faiscas) { s.x += s.vx; s.y += s.vy; s.vy += 0.5; g.globalAlpha = s.v; g.fillStyle = s.cor; g.fillRect(s.x, s.y, 8, 8); } g.globalAlpha = 1;
  if (aviso && performance.now() - aviso.t < 400) txt(aviso.txt, L / 2, 545, 24, aviso.cor);
  desenharMao();
  if (fase === 'calibrar') {
    g.fillStyle = '#070a1cdd'; g.fillRect(40, 200, L - 80, 290); const c = calib, G = GESTOS[c.passo];
    txt(`FAÇA E SEGURE  ${c.passo + 1}/${GESTOS.length}`, L / 2, 245, 16); txt(G.icone, L / 2, 370, 75); txt(G.nome, L / 2, 425, 30, CORES[c.passo]);
    txt(ultima ? 'os outros dedos podem ficar relaxados' : 'mostre uma mão pra câmera', L / 2, 465, 14, ultima ? '#fff9' : '#ffd34d');
    g.fillStyle = '#a6f03c'; g.fillRect(40, 484, (L - 80) * c.amostras.length / SEGURAR, 6);
  }
}
function desenharMao() {
  const h = A - CAM - 15, w = L - 80, x0 = 40;
  if (TECLADO) { if (!AUTO) txt('A   S   D   F', L / 2, CAM + 180, 30); return; }
  if (!video.videoWidth) return;
  const e = Math.max(w / video.videoWidth, h / video.videoHeight), vw = video.videoWidth * e, vh = video.videoHeight * e, ox = x0 + (w - vw) / 2, oy = CAM + (h - vh) / 2;
  g.save(); g.beginPath(); g.rect(x0, CAM, w, h); g.clip();
  g.save(); g.translate(2 * ox + vw, 0); g.scale(-1, 1); g.globalAlpha = 0.6; g.drawImage(video, ox, oy, vw, vh); g.restore(); g.globalAlpha = 1;
  if (ultima) {
    const P = i => [ox + (1 - ultima.im[i].x) * vw, oy + ultima.im[i].y * vh];
    g.strokeStyle = '#ffffff88'; g.lineWidth = 3;
    for (const c of [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]]) { g.beginPath(); c.forEach((i, k) => g[k ? 'lineTo' : 'moveTo'](...P(i))); g.stroke(); }
    [4, 8, 12, 16, 20].forEach(i => { const r = 10, [x, y] = P(i); g.fillStyle = gestos?.atual != null ? CORES[gestos.atual] : '#fff'; g.fillRect(x - r, y - r, 2 * r, 2 * r); });
  } else if (fase === 'jogo') txt('CADÊ A MÃO?', L / 2, CAM + 180, 24, '#ffd34d');
  g.restore();
  txt(`${fps().toFixed(0)} fps`, L - 50, A - 25, 10, '#fff9', 'right');
}

// ---------- início ----------
addEventListener('keydown', e => { const p = { a: 0, s: 1, d: 2, f: 3 }[e.key.toLowerCase()]; if (TECLADO && !AUTO && p !== undefined && !e.repeat) toque(p); });
async function preparar() {
  try {
    await ligarAudio();
    if (TECLADO || gestos) return comecar();
    painel('<p>Ligando a câmera...</p>'); await ligarCamera();
    painel('<p>Carregando o rastreador de mão...<br>Na primeira vez são uns 20 MB.</p>'); await ligarDetector();
    await new Promise(r => setTimeout(r, 50)); detector.detectForVideo(video, performance.now()); // a primeira leitura é lenta
    pedirCalibracao(); cadaQuadro();
  } catch (e) {
    console.error(e);
    const m = { NotAllowedError: 'A câmera foi bloqueada. Libere no cadeado ao lado do endereço e recarregue.', NotFoundError: 'Nenhuma câmera encontrada.', NotReadableError: 'Outro programa está usando a câmera. Feche-o e recarregue.' }[e.name];
    painel(`<h1>NÃO DEU</h1><p>${m || esc(e.message || e)}</p>`);
  }
}
function abertura() {
  fase = 'inicio';
  painel(`<h1>GESTOS</h1><p>${TECLADO ? 'Modo de teste, sem câmera.' : 'Troque para o gesto da vez quando ele chegar na linha.'}</p>
<div class="gestos">${GESTOS.map((d, i) => `<span style="color:${CORES[i]}"><b>${d.icone}</b>${d.nome}</span>`).join('')}</div>
<div class="niveis">${DIFICULDADES.map((d, i) => `<button data-nivel="${i}" style="background:${CORES[i]}"><b>${d.nome}</b>${d.desc}<br>${recorde(i) === null ? 'ainda não jogou' : `recorde: ${recorde(i)}%`}</button>`).join('')}</div>
<p class="nota">Palma virada pra câmera e luz de frente. O vídeo não é gravado nem sai do seu aparelho.<br>Música: Na Gruta do Rei da Montanha, Edvard Grieg (1875)</p>`);
  document.querySelectorAll('[data-nivel]').forEach(b => b.onclick = () => { dificuldade = +b.dataset.nivel; preparar(); });
}
abertura();
requestAnimationFrame(desenhar);
window.__estado = () => ({ fase, ultima, fps: fps(), proc: proc.length ? media(proc) : null, gesto: gestos?.atual, passo: calib?.passo, t: fase === 'jogo' ? tempo() : null, notas: musica?.notas });
