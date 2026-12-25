// Som, câmera, efeitos e telas usados pelas versões 2 e 3.
export const L = 1280, A = 960, ASPECTO = L / A;
export const $ = id => document.getElementById(id);
document.body.insertAdjacentHTML('beforeend', '<video id="video" playsinline muted></video><canvas id="tela" width="1280" height="960"></canvas><div id="painel"><div id="conteudo"></div></div>');
export const video = $('video'), g = $('tela').getContext('2d'), AUTO = new URLSearchParams(location.search).has('auto');
export const painel = h => { $('painel').hidden = !h; $('conteudo').innerHTML = h || ''; };
export const seg = () => performance.now() / 1000;

let ac, mestre, melodia, ruido, inicio = 0;
export const audio = () => ac;
export async function ligarAudio() {
  if (!ac) {
    ac = new AudioContext({ latencyHint: 'interactive' }); mestre = ac.createGain(); mestre.gain.value = 0.5; mestre.connect(ac.destination); melodia = ac.createGain(); melodia.connect(mestre);
    ruido = ac.createBuffer(1, ac.sampleRate / 4, ac.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  await ac.resume();
}
export function som(midi, t, dur, tipo, vol, saida = mestre) {
  const o = ac.createOscillator(), v = ac.createGain(); o.type = tipo; o.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + 0.006); v.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(v).connect(saida); o.start(t); o.stop(t + dur + 0.02);
}
export function chiado(t, dur, vol, corte) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = ruido; f.type = 'highpass'; f.frequency.value = corte;
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f).connect(v).connect(mestre); s.start(t); s.stop(t + dur);
}
export function bumbo(t, vol = 0.55) {
  const o = ac.createOscillator(), v = ac.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(v).connect(mestre); o.start(t); o.stop(t + 0.2);
}
export function tocarGrieg(M) {
  const t0 = inicio = ac.currentTime + 3.2;
  for (let i = 0; i < 4; i++) som(i === 3 ? 83 : 71, t0 - (4 - i) * .5, 0.08, 'square', 0.15);
  for (const b of M.base) {
    som(b.midi, b.t + t0, b.passo * 1.4, 'triangle', 0.45); som(b.midi + 12, b.t + t0, b.passo * 0.8, 'triangle', 0.16);
    if (b.golpe) { bumbo(b.t + t0); chiado(b.t + t0, 0.22, 0.25, 1200); continue; }
    if (b.nivel > 0) chiado(b.t + b.passo + t0, 0.04, 0.05, 6000);
    if (b.nivel > 1 && b.k % 2 === 0) bumbo(b.t + t0);
  }
  melodia.gain.cancelScheduledValues(0); melodia.gain.setValueAtTime(1, t0 - 0.1);
  for (const n of M.melodia) { som(n.midi, t0 + n.t, n.dur, 'square', 0.13, melodia); if (n.forte > 0) som(n.midi + 12, t0 + n.t, n.dur * 0.7, 'square', 0.035, melodia); }
}
export const tempo = () => ac.currentTime - (ac.outputLatency || 0) - inicio;
export const quando = t => Math.max(ac.currentTime, inicio + t);
// Cada gesto carrega o pedaço da melodia até o próximo: acertou, ela canta; errou, ela some.
export const cantar = v => { melodia.gain.cancelScheduledValues(ac.currentTime); melodia.gain.setTargetAtTime(v ? 1 : 0.04, ac.currentTime, 0.012); };

export async function ligarCamera() {
  const abrir = id => navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 }, ...(id ? { deviceId: { exact: id } } : {}) } }), virtual = /virtual|animaze|obs/i;
  let f = await abrir();
  if (virtual.test(f.getVideoTracks()[0].label)) { const real = (await navigator.mediaDevices.enumerateDevices()).find(d => d.kind === 'videoinput' && !virtual.test(d.label)); if (real) { f.getTracks().forEach(x => x.stop()); f = await abrir(real.deviceId); } }
  video.srcObject = f; await video.play();
}
export async function criarDetector(classe, modelo, extra) {
  const V = await import('../vendor/vision_bundle.mjs'), arq = await V.FilesetResolver.forVisionTasks(new URL('../vendor/wasm', location.href).href);
  const criar = delegate => V[classe].createFromOptions(arq, { baseOptions: { modelAssetPath: '../vendor/' + modelo, delegate }, runningMode: 'VIDEO', ...extra });
  let d; try { d = await criar('GPU'); } catch (e) { console.warn('sem GPU, usando CPU', e); d = await criar('CPU'); }
  await new Promise(r => setTimeout(r, 50)); d.detectForVideo(video, performance.now()); return d;
}
const recorte = () => { const w = video.videoWidth, h = video.videoHeight, cw = Math.min(w, h * ASPECTO), ch = cw / ASPECTO; return { x: (w - cw) / 2, y: (h - ch) / 2, w: cw, h: ch, W: w, H: h }; };
export const espelhar = pontos => { const c = recorte(); return pontos.map(p => [1 - (p.x * c.W - c.x) / c.w, (p.y * c.H - c.y) / c.h]); };
const quadros = [], proc = [];
export const fps = () => quadros.length > 2 ? 1000 * (quadros.length - 1) / (quadros.at(-1) - quadros[0]) : 0;
export const tecnico = () => ({ fps: +fps().toFixed(1), msPorQuadro: +(proc.reduce((a, b) => a + b, 0) / Math.max(1, proc.length)).toFixed(1), camera: video.srcObject?.getVideoTracks()[0]?.label });
export function cadaQuadro(detector, f) {
  const volta = () => { const a = performance.now(); try { const r = detector.detectForVideo(video, a); proc.push(performance.now() - a); if (proc.length > 300) proc.shift(); quadros.push(a); if (quadros.length > 60) quadros.shift(); f(r, a / 1000); } catch (e) { console.error(e); } video.requestVideoFrameCallback ? video.requestVideoFrameCallback(volta) : requestAnimationFrame(volta); };
  volta();
}

let faiscas = [], avisos = [];
export function txt(s, x, y, tam, cor = '#fff', alinhar = 'center') { g.font = `${Math.round(tam * 1.2)}px 'VT323',monospace`; g.textAlign = alinhar; g.textBaseline = 'middle'; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = '#070a1ccc'; g.strokeText(s, x, y); g.fillStyle = cor; g.fillText(s, x, y); }
export function estourar(x, y, cor, n = 26, f = 13) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = Math.random() * f + 3; faiscas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, v: 1, cor }); } }
export const avisar = (s, x, y, cor) => avisos.push({ s, x, y, cor, t: seg() });
export function efeitos() {
  faiscas = faiscas.filter(s => (s.v -= 0.035) > 0); for (const s of faiscas) { s.x += s.vx; s.y += s.vy; s.vy += 0.4; g.globalAlpha = s.v; g.fillStyle = s.cor; g.fillRect(s.x - 6, s.y - 6, 12, 12); } g.globalAlpha = 1;
  avisos = avisos.filter(a => seg() - a.t < 0.45); for (const a of avisos) txt(a.s, a.x, a.y - (seg() - a.t) * 60, 40, a.cor);
}
export function fundo(cor, forca = 0.35) {
  g.fillStyle = '#0a0f2a'; g.fillRect(0, 0, L, A);
  if (video.videoWidth) { const c = recorte(); g.save(); g.translate(L, 0); g.scale(-1, 1); g.globalAlpha = 0.65; g.drawImage(video, c.x, c.y, c.w, c.h, 0, 0, L, A); g.restore(); }
  g.globalAlpha = forca; g.fillStyle = cor; g.fillRect(0, 0, L, A); g.globalAlpha = 1;
}
export function topo(nome, t, dur, combo, y = 40) {
  txt(nome, L / 2, y, 40, '#ffd34d'); g.fillStyle = '#fff3'; g.fillRect(L / 2 - 150, y + 32, 300, 8); g.fillStyle = '#a6f03c'; g.fillRect(L / 2 - 150, y + 32, 300 * Math.min(1, Math.max(0, t / dur)), 8);
  if (t < 0) { const c = Math.ceil(-t / .5); if (c <= 4) txt(c, L / 2, A / 2, 160); }
}
export const pct = o => o.total ? Math.round(100 * o.acertos / o.total) + '%' : '-';
export function salvar(d) { window.__resultado = d; if (!AUTO) fetch('/resultado', { method: 'POST', body: JSON.stringify(d) }).catch(() => {}); }
export function telaFim(juiz, linhas, deNovo, recal) {
  painel(`<h1>${pct(juiz.conta())} DOS GESTOS</h1><p>${juiz.pontos} pontos, maior combo ${juiz.maxCombo}</p><table>${linhas.map(([n, o]) => `<tr><td>${n}</td><td>${pct(o)}</td></tr>`).join('')}</table><button id="denovo">DE NOVO</button>${AUTO ? '' : '<button id="recal">REPOSICIONAR</button>'}`);
  $('denovo').onclick = deNovo; if ($('recal')) $('recal').onclick = recal;
}
export function abertura(html, comecar) {
  painel(html + '<p>Nada é gravado nem sai deste computador.</p><button id="ir">JOGAR</button><p class="nota">Música: Na Gruta do Rei da Montanha, Edvard Grieg (1875)</p>');
  $('ir').onclick = async () => {
    try { await ligarAudio(); await comecar(); } catch (e) {
      console.error(e); const m = { NotAllowedError: 'A câmera foi bloqueada. Libere no cadeado ao lado do endereço e recarregue.', NotFoundError: 'Nenhuma câmera encontrada.', NotReadableError: 'Outro programa ou aba está usando a câmera. Feche e recarregue.' }[e.name];
      painel('<h1>NÃO DEU</h1><p id="erro"></p>'); $('erro').textContent = m || e.message || e;
    }
  };
}
