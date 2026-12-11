/* NEOFORGE · minijuegos jugables de cada proyecto
   Un motor común (pantalla, controles, sonido, récords) y seis juegos. */
{
const D = window.NF;
const coarse = matchMedia('(pointer: coarse)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;

/* ---------- audio: efectos + música procedural por juego ---------- */
let AC = null, muted = false, sfxBus = null, musBus = null, noiseBuf = null;
const VOL = {m: .55, s: .9};
try { muted = localStorage.getItem('nf-mute') === '1'; Object.assign(VOL, JSON.parse(localStorage.getItem('nf-audio') || '{}')); } catch (e) {}
function audio(){
  if (!AC){
    AC = new (window.AudioContext || window.webkitAudioContext)();
    const comp = AC.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(AC.destination);
    sfxBus = AC.createGain(); musBus = AC.createGain(); sfxBus.connect(comp); musBus.connect(comp);
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (AC.state === 'suspended') AC.resume();
  sfxBus.gain.value = muted ? 0 : VOL.s; musBus.gain.setTargetAtTime(muted ? 0 : VOL.m * (state === 'play' ? 1 : .35), AC.currentTime, .15);
  return AC;
}
function snd(f = 440, d = .08, type = 'square', v = .04, slide = 0){
  if (muted || !VOL.s) return;
  try {
    audio();
    const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(sfxBus); o.start(t); o.stop(t + d + .02);
  } catch (e) {}
}
function noise(d = .2, v = .08, freq = 1200, q = .8, slide = 0){
  if (muted || !VOL.s) return;
  try {
    audio();
    const t = AC.currentTime, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
    s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q; if (slide) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    s.connect(f).connect(g).connect(sfxBus); s.start(t, Math.random() * .5); s.stop(t + d + .02);
  } catch (e) {}
}
// pistas: tempo, acordes (semitonos desde la raíz), instrumentos y batería
const TRACKS = {
  nyx:      {bpm: 108, root: 45, chords: [[0,3,7],[0,3,7],[-4,0,3],[-5,-1,2]], arp: 'square', bass: 'triangle', pad: 'sawtooth', drums: 'hat', arpV: .018, padV: .012},
  abisal:   {bpm: 62,  root: 38, chords: [[0,3,7,10],[-2,2,5,9],[-4,0,3,7],[-5,-1,2,5]], arp: 'sine', bass: 'sine', pad: 'triangle', drums: '', arpV: .02, padV: .02, sparse: true},
  ferrum:   {bpm: 92,  root: 38, chords: [[0,3,7],[-2,2,5],[-4,0,3],[-5,-1,2]], arp: 'triangle', bass: 'sawtooth', pad: 'sawtooth', drums: 'tom', arpV: .02, padV: .011},
  drift:    {bpm: 124, root: 42, chords: [[0,3,7],[-4,0,3],[3,7,10],[-2,2,5]], arp: 'square', bass: 'sawtooth', pad: 'sawtooth', drums: 'full', arpV: .016, padV: .01},
  terralia: {bpm: 80,  root: 48, chords: [[0,4,7],[-3,0,4],[-7,-3,0],[-5,-1,2]], arp: 'triangle', bass: 'sine', pad: 'sine', drums: '', arpV: .024, padV: .016, sparse: true},
  forja:    {bpm: 100, root: 40, chords: [[0,3,7],[-4,0,3],[-2,2,5],[-5,-1,2]], arp: 'square', bass: 'square', pad: 'triangle', drums: 'hat', arpV: .014, padV: .012}
};
let mus = null;
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
function tone(t, f, d, type, v, dest = musBus){
  const o = AC.createOscillator(), g = AC.createGain(), lp = AC.createBiquadFilter();
  o.type = type; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = type === 'sawtooth' ? 1400 : 4000;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.03, d * .3)); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(lp).connect(g).connect(dest); o.start(t); o.stop(t + d + .05);
}
function drum(t, kind, v){
  if (kind === 'kick'){ const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + .14); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .2); o.connect(g).connect(musBus); o.start(t); o.stop(t + .22); return; }
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noiseBuf;
  f.type = kind === 'hat' ? 'highpass' : 'bandpass'; f.frequency.value = kind === 'hat' ? 7000 : kind === 'tom' ? 180 : 1600;
  const d = kind === 'hat' ? .04 : kind === 'tom' ? .22 : .14;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(f).connect(g).connect(musBus); s.start(t, Math.random() * .5); s.stop(t + d + .02);
}
function musicStart(id){
  musicStop(); const T = TRACKS[id]; if (!T) return;
  try { audio(); } catch (e) { return; }
  const st = 60 / T.bpm / 2; // corcheas
  mus = {T, step: 0, next: AC.currentTime + .1, timer: 0, intensity: 1};
  mus.timer = setInterval(() => {
    if (!mus || !AC) return;
    while (mus.next < AC.currentTime + .25){
      const t = mus.next, s = mus.step, bar = Math.floor(s / 16) % T.chords.length, ch = T.chords[bar], beat = s % 16, it = mus.intensity;
      if (beat === 0) ch.forEach(n => tone(t, hz(T.root + 12 + n), st * 16 * .95, T.pad, T.padV));
      if (T.sparse ? beat % 8 === 0 : beat % 4 === 0 || (T.drums === 'full' && beat % 4 === 3)) tone(t, hz(T.root - 12 + ch[0]), st * (T.sparse ? 7 : 1.8), T.bass, .05);
      const arpOn = T.sparse ? (beat % 2 === 0 && Math.random() < .7) : true;
      if (arpOn){ const n = ch[(Math.floor(s / (T.sparse ? 2 : 1)) * (bar % 2 ? 2 : 1)) % ch.length] + (beat >= 8 ? 12 : 0); tone(t, hz(T.root + 24 + n), st * (T.sparse ? 3 : 1.2), T.arp, T.arpV * (beat % 4 === 0 ? 1.3 : 1)); }
      if (it > .3){
        if (T.drums === 'full'){ if (beat % 4 === 0) drum(t, 'kick', .14); if (beat % 8 === 4) drum(t, 'snare', .06); drum(t, 'hat', beat % 2 ? .012 : .022); }
        else if (T.drums === 'hat'){ if (beat % 2 === 0) drum(t, 'hat', .016); if (beat % 8 === 0) drum(t, 'kick', .08); }
        else if (T.drums === 'tom'){ if (beat % 8 === 0 || beat === 14) drum(t, 'tom', .1); if (beat % 4 === 2) drum(t, 'hat', .01); }
      }
      mus.step++; mus.next += st;
    }
  }, 60);
}
function musicStop(){ if (mus){ clearInterval(mus.timer); mus = null; } }
function saveVol(){ try { localStorage.setItem('nf-audio', JSON.stringify(VOL)); } catch (e) {} if (AC) audio(); }
const best = {
  get(id){ try { return +localStorage.getItem('nf-best-' + id) || 0; } catch (e) { return 0; } },
  set(id, v){ try { localStorage.setItem('nf-best-' + id, v); } catch (e) {} }
};

/* ---------- interfaz del reproductor ---------- */
const wrap = document.createElement('div');
wrap.className = 'gm'; wrap.hidden = true;
wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-labelledby', 'gm-title');
wrap.innerHTML = `
  <div class="gm-top">
    <div class="gm-id"><span class="gm-tag" id="gm-tag"></span><b id="gm-title"></b></div>
    <div class="gm-stats"><span>puntos <b id="gm-score">0</b></span><span class="gm-best">récord <b id="gm-best">0</b></span><span id="gm-stat" class="gm-stat"></span></div>
    <div class="gm-btns">
      <button type="button" id="gm-pause" aria-label="Pausar">❚❚</button>
      <button type="button" id="gm-mute" aria-label="Silenciar"></button>
      <button type="button" id="gm-restart" aria-label="Reiniciar">↻</button>
      <button type="button" id="gm-close" aria-label="Cerrar juego">×</button>
    </div>
  </div>
  <div class="gm-stage">
    <canvas id="gm-cv"></canvas>
    <div class="gm-panel" id="gm-panel" hidden></div>
    <div class="gm-flash" id="gm-flash"></div>
    <div class="gm-toasts" id="gm-toasts" aria-live="polite"></div>
    <div class="gm-screen" id="gm-screen"></div>
  </div>
  <div class="gm-tools" id="gm-tools" hidden></div>
  <div class="gm-pad" id="gm-pad" hidden></div>`;
document.body.appendChild(wrap);
const $ = s => wrap.querySelector(s);
const cv = $('#gm-cv'), ctx = cv.getContext('2d'), screen = $('#gm-screen'), pad = $('#gm-pad'), tools = $('#gm-tools');
const muteBtn = $('#gm-mute'), gpanel = $('#gm-panel');
let panelFn = null;
gpanel.addEventListener('click', e => { if (state === 'play' || state === 'pause') panelFn?.(e); });
const stage = $('.gm-stage'), flashEl = $('#gm-flash'), toastsEl = $('#gm-toasts');
const setMute = () => { muteBtn.textContent = muted ? '♪̸' : '♪'; muteBtn.setAttribute('aria-pressed', muted); muteBtn.title = muted ? 'Activar sonido' : 'Silenciar'; };
setMute();

let W = 0, H = 0, U = 20, gid = null, game = null, state = 'idle', last = 0, raf = 0, score = 0, lastFocus = null;
const keys = {l:false, r:false, u:false, d:false, a:false};
let shakeA = 0, shakeT = 0, stopT = 0, runAch = [], runT = 0;
/* ---------- logros ---------- */
const achStore = {
  all(){ try { return JSON.parse(localStorage.getItem('nf-ach') || '{}'); } catch (e) { return {}; } },
  has(g, id){ return (this.all()[g] || []).includes(id); },
  add(g, id){ const a = this.all(); (a[g] = a[g] || []).push(id); try { localStorage.setItem('nf-ach', JSON.stringify(a)); } catch (e) {} }
};
function unlock(id){
  if (!gid) return; const A = (INFO[gid].ach || []).find(a => a.id === id); if (!A || achStore.has(gid, id)) return;
  achStore.add(gid, id); runAch.push(A);
  toast('🏆 ' + A.n, A.d, 'ach'); [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => snd(f, .14, 'triangle', .045), i * 85));
}
function toast(t, sub, cls = ''){
  const el = document.createElement('div'); el.className = 'gm-toast ' + cls; el.innerHTML = `<b>${esc(t)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`;
  toastsEl.appendChild(el); setTimeout(() => el.classList.add('out'), 3200); setTimeout(() => el.remove(), 3700);
}
function rankOf(id, sc){ const r = INFO[id].rank; if (!r) return null; return sc >= r[0] ? 'S' : sc >= r[1] ? 'A' : sc >= r[2] ? 'B' : 'C'; }
function resize(){
  const dpr = Math.min(2, devicePixelRatio || 1);
  W = cv.clientWidth; H = cv.clientHeight; U = Math.min(W, H) / 20;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  game?.resize?.();
}
const ro = new ResizeObserver(resize); ro.observe(cv);

const api = {
  get W(){ return W; }, get H(){ return H; }, get U(){ return U; }, keys, snd,
  score(v){ score = Math.max(0, Math.round(v)); $('#gm-score').textContent = score.toLocaleString('es-ES'); },
  stat(t){ $('#gm-stat').textContent = t; },
  tools(html, onClick){ tools.innerHTML = html; tools.hidden = !html; tools.onclick = onClick || null; },
  get toolsEl(){ return tools; }, get panelEl(){ return gpanel; },
  panel(html){ if (html == null){ gpanel.hidden = true; gpanel.innerHTML = ''; } else { const sc = gpanel.scrollTop; gpanel.innerHTML = html; gpanel.hidden = false; gpanel.scrollTop = sc; } },
  panelClick(fn){ panelFn = fn; },
  panelTop(px){ gpanel.style.top = px == null ? '' : px + 'px'; },
  over(title, msg, win){ end(title, msg, win); },
  noise, ach: unlock, toast,
  shake(a = 6, t = .25){ shakeA = Math.max(shakeA, a); shakeT = Math.max(shakeT, t); },
  flash(color = '#ffffff', a = .35){ flashEl.style.transition = 'none'; flashEl.style.background = color; flashEl.style.opacity = a; requestAnimationFrame(() => { flashEl.style.transition = 'opacity .35s ease-out'; flashEl.style.opacity = 0; }); },
  hitstop(t = .06){ stopT = Math.max(stopT, t); },
  music(v){ if (mus) mus.intensity = v; }
};

/* ---------- catálogo ---------- */
const INFO = {
  nyx:{how:'Infíltrate en la megaciudad lluviosa: roba los 3 nodos de datos y llega a la salida. Los drones sospechan antes de dar la alarma: sal de su haz a tiempo, escóndete quieto en los callejones oscuros, usa el impulso para cruzar y el PEM para aturdirlos. Desde el nivel 2 hay cámaras que giran y desde el 4 barreras láser intermitentes: si te pillan, saltan las alarmas. Termina sin alertas para el bonus Fantasma.', keys:'Flechas o WASD moverse · Espacio impulso · E pulso electromagnético', touch:'Cruceta para moverte · ✦ impulso · PEM en la barra inferior', pad:'dpad+a', rank:[18000, 9000, 3500], ach:[{id:'node', n:'Primer nodo', d:'Roba tu primer nodo de datos'}, {id:'lv3', n:'Infiltrado', d:'Llega al nivel 3'}, {id:'ghost', n:'Fantasma', d:'Completa un nivel sin ser detectado'}, {id:'emp', n:'Apagón', d:'Aturde a 3 drones con un solo PEM'}, {id:'lv6', n:'Leyenda de NYX', d:'Llega al nivel 6'}]},
  abisal:{how:'Mejora tu batiscafo en el taller con las perlas de cada inmersión y desciende por la fosa a través de cinco zonas. A 2.500 y 5.500 m te espera el Leviatán: esquiva sus embestidas y aturdelo con el pulso. Tu foco gasta batería: recoge células, perlas y cofres. Las criaturas persiguen la luz; el sonar revela lo oculto y el pulso las aturde.', keys:'Flechas o WASD nadar · Espacio bengala · Q sonar · E pulso', touch:'Cruceta para nadar · ✦ bengala · sonar y pulso en los botones inferiores', pad:'dpad+a', rank:[6000, 3000, 1200], ach:[{id:'z1', n:'Crepúsculo', d:'Alcanza la zona crepuscular'}, {id:'z2', n:'Medianoche', d:'Alcanza la zona de medianoche'}, {id:'z3', n:'Abismo', d:'Alcanza la zona abisal'}, {id:'z4', n:'Hadal', d:'Llega a la fosa hadal'}, {id:'loot', n:'Cazatesoros', d:'Recupera 3 tesoros en una inmersión'}, {id:'levi', n:'Domador del abismo', d:'Ahuyenta al Leviatán con el pulso'}]},
  ferrum:{how:'Defensa de torres en 3D: protege la fortaleza en 4 mapas y 3 dificultades (o en modo infinito). Siete torres (arqueros, cañón, mortero, mago, balista, mina de oro y lanzallamas) con niveles, árbol de habilidades y modo de apuntado; trece tipos de enemigo con voladores, topos que se entierran, hechiceros que escudan, arietes que embisten y jefes, incluido el Dragón de forja de la oleada 20; y tres poderes: meteoro, escarcha y fortificar. Puedes reparar la muralla y girar la cámara.', keys:'Clic para construir o seleccionar · 1-7 torres · Q/E/R poderes · H reparar · Espacio oleada · U entrenar · X vender · T objetivo · flechas, rueda y clic derecho para la cámara', touch:'Toca una casilla dos veces para construir · toca una torre para mejorarla · dos dedos para girar y hacer zoom', pad:'', rank:[30000, 15000, 6000], ach:[{id:'w5', n:'Muralla firme', d:'Sobrevive a 5 oleadas'}, {id:'boss', n:'Matagigantes', d:'Derrota a un jefe'}, {id:'win', n:'Fortaleza en pie', d:'Gana una partida en cualquier mapa'}, {id:'hard', n:'Asedio imposible', d:'Gana en dificultad difícil'}, {id:'max', n:'Obra maestra', d:'Sube una torre a nivel 10'}, {id:'dragon', n:'Matadragones', d:'Derrota al Dragón de forja (oleada 20)'}]},
  drift:{how:'Cada sector tiene su clima (lluvia con menos agarre, arena, tormenta eléctrica) y tras los controles aparece el Vértice dorado: adelántalo para ganar tiempo y turbo. Carrera arcade por la autopista de neón: curvas, subidas y tráfico. Llega a cada control antes de que se acabe el tiempo, derrapa en las curvas, roza coches para encadenar combos y usa el turbo. Tienes 3 escudos.', keys:'← → girar · ↑ acelerar · ↓ frenar · Espacio turbo', touch:'Mantén pulsado un lado de la pantalla o los botones ◀ ▶ · ⚡ turbo', pad:'lra', rank:[60000, 30000, 12000], ach:[{id:'cp1', n:'En marcha', d:'Pasa tu primer control'}, {id:'cp4', n:'Gran recorrido', d:'Pasa 4 controles en una carrera'}, {id:'combo', n:'Rozando el límite', d:'Alcanza un combo ×5'}, {id:'drift', n:'Rey del derrape', d:'Consigue 3.000 puntos en un derrape'}, {id:'km', n:'Kilómetro 10', d:'Recorre 10 km en una carrera'}, {id:'rival', n:'Vértice vencido', d:'Adelanta al rival dorado'}]},
  terralia:{how:'Aventura de bloques en un mundo generado al azar con seis biomas, cuevas y mar. Tala, pica, fabrica en la mesa de trabajo, funde en el horno, come para no pasar hambre y defiéndete de las sombras nocturnas y los rocones de las cuevas, caza jabalíes (cuidado: embisten si les atacas) y busca cofres antiguos con botín en las cuevas. Sigue las misiones hasta encender el Farol de ámbar. La partida se guarda sola.', keys:'WASD moverse · ratón mirar · mantén clic picar · clic derecho construir · 1–9 o rueda bloque · Espacio saltar/nadar · E fabricar · R comer · M mapa · Q picar/construir', touch:'Cruceta para moverte · arrastra para mirar · mantén pulsado para picar · toca en modo Construir para colocar · ⤒ saltar', pad:'dpad+aj', rank:[3500, 2200, 900], ach:[{id:'tool', n:'Primeras herramientas', d:'Fabrica tu primer pico'}, {id:'furnace', n:'Fuego de fragua', d:'Coloca un horno'}, {id:'iron', n:'Edad del hierro', d:'Fabrica un pico de hierro'}, {id:'night', n:'Superviviente', d:'Sobrevive a tu primera noche'}, {id:'rocon', n:'Rompepiedras', d:'Derrota a un rocón'}, {id:'lamp', n:'Farol de ámbar', d:'Completa la aventura'}, {id:'chest', n:'Buscatesoros', d:'Abre un cofre antiguo en las cuevas'}, {id:'boar', n:'Cazador', d:'Caza un jabalí'}]},
  forja:{how:'Sandbox del motor de partículas de Forja Engine: chispas, fuego, agua, explosiones, vórtices, imanes, fuentes, muros con colisión, rayos y nieve, y cuatro escenas (Galaxia, Cascada, Ventisca y Fragua). Lanza el ⏱ Benchmark para medir cuántas partículas mueve tu equipo a 50 fps o más.', keys:'Clic y arrastra · teclas 1–9 y 0 herramientas · G gravedad · V viento · B bloom · X escena · Espacio explosión', touch:'Toca y arrastra · herramientas en la barra inferior', pad:'', rank:[24000, 16000, 8000], ach:[{id:'p5', n:'Calentando', d:'Mueve 5.000 partículas a 45 fps'}, {id:'p15', n:'Horno a tope', d:'Mueve 15.000 partículas a 45 fps'}, {id:'bench', n:'Banco de pruebas', d:'Completa un benchmark'}, {id:'scenes', n:'Director', d:'Prueba las cuatro escenas'}, {id:'tools', n:'Maestro forjador', d:'Usa las diez herramientas'}]}
};

function play(id){
  const P = D.proyectos.find(p => p.id === id); if (!P || !GAMES[id]) return;
  lastFocus = document.activeElement;
  gid = id; wrap.hidden = false; document.body.style.overflow = 'hidden';
  wrap.dataset.game = id;
  $('#gm-stat').textContent = '';
  $('#gm-title').textContent = P.t;
  const st = D.estados[P.st]; $('#gm-tag').textContent = P.st === 'tool' ? 'demo' : st[0].toLowerCase();
  $('#gm-best').textContent = best.get(id).toLocaleString('es-ES');
  setPad(INFO[id].pad);
  resize();
  api.tools(''); api.panel(null); panelFn = null; api.panelTop(null);
  game?.destroy?.(); game = GAMES[id](api); api.score(0); game.draw(ctx);
  showStart();
  cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
}
const volRow = () => `<div class="gm-vol"><label><span>♫ Música</span><input type="range" min="0" max="1" step=".05" value="${VOL.m}" data-vol="m"></label><label><span>♪ Efectos</span><input type="range" min="0" max="1" step=".05" value="${VOL.s}" data-vol="s"></label></div>`;
const achList = (id, fresh = []) => { const A = INFO[id].ach || [], got = A.filter(a => achStore.has(id, a.id)).length;
  return `<div class="gm-ach"><p class="gm-ach-h">Logros <b>${got}/${A.length}</b></p><div>${A.map(a => { const on = achStore.has(id, a.id), nw = fresh.includes(a); return `<span class="${on ? 'on' : ''}${nw ? ' new' : ''}" title="${esc(a.d)}"><i>${on ? '🏆' : '🔒'}</i><b>${esc(a.n)}</b><small>${esc(a.d)}</small></span>`; }).join('')}</div></div>`; };
function showStart(){
  const P = D.proyectos.find(p => p.id === gid), I = INFO[gid];
  state = 'start';
  screen.hidden = false;
  const b = best.get(gid), rk = b ? rankOf(gid, b) : null;
  screen.innerHTML = `<div class="gm-card gm-start"><div class="gm-art">${window.NFCover ? window.NFCover(P) : ''}<div class="gm-art-t"><p class="gm-kicker">${esc(P.g)} · ${P.st === 'tool' ? 'demo interactiva' : 'minijuego jugable'}</p><h2>${esc(P.t)}</h2></div></div>
    <div class="gm-body"><p>${esc(I.how)}</p>
    <div class="gm-meta"><span>récord <b>${b.toLocaleString('es-ES')}</b></span>${rk ? `<span>mejor rango <b class="rk rk-${rk}">${rk}</b></span>` : ''}</div>
    <ul>${matchMedia('(pointer:coarse)').matches ? `<li><span>controles</span>${esc(I.touch)}</li>` : `<li><span>teclado</span>${esc(I.keys)}</li>`}</ul>
    ${achList(gid)}
    ${volRow()}
    <div class="gm-act"><button class="btn main" type="button" data-gm="start">▶ ${P.st === 'tool' ? 'Probar demo' : 'Jugar'}</button><a class="btn" href="proyectos.html#${P.id}" data-gm="info">Ver ficha</a></div></div></div>`;
  $('[data-gm=start]').focus({preventScroll: true});
}
function begin(){
  screen.hidden = true; state = 'play'; last = performance.now(); runAch = []; runT = 0;
  snd(523, .09, 'triangle', .05); setTimeout(() => snd(784, .12, 'triangle', .05), 90);
  musicStart(gid);
  cv.focus?.();
}
function restart(){ if (!gid) return; api.panel(null); panelFn = null; game?.destroy?.(); game = GAMES[gid](api); api.score(0); begin(); }
function pause(on){
  if (state === 'play' && on !== false){
    state = 'pause'; screen.hidden = false; if (AC) audio();
    const I = INFO[gid];
    screen.innerHTML = `<div class="gm-card sm gm-pause"><p class="gm-kicker">partida en pausa</p><h2>Pausa</h2><p class="gm-sub">${esc(I.keys)}</p>${volRow()}<div class="gm-act"><button class="btn main" type="button" data-gm="resume">▶ Continuar</button><button class="btn" type="button" data-gm="restart">↻ Reiniciar</button><button class="btn" type="button" data-gm="close">Salir</button></div></div>`;
    $('[data-gm=resume]').focus({preventScroll: true});
  } else if (state === 'pause'){ screen.hidden = true; state = 'play'; last = performance.now(); if (AC) audio(); }
}
function end(title, msg, win){
  if (state !== 'play') return;
  state = 'over'; if (AC) audio();
  const b = best.get(gid), rec = score > b;
  if (rec){ best.set(gid, score); $('#gm-best').textContent = score.toLocaleString('es-ES'); }
  api.shake(win ? 4 : 10, .4); api.flash(win ? '#41f59b' : '#ff3020', .3);
  win ? [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => snd(f, .18, 'triangle', .05), i * 120)) : (snd(200, .5, 'sawtooth', .05, -150), noise(.6, .08, 300, .6, -200));
  const rk = rankOf(gid, score), fresh = runAch.slice();
  setTimeout(() => {
    screen.hidden = false;
    screen.innerHTML = `<div class="gm-card sm gm-end"><p class="gm-kicker">${win ? 'misión cumplida' : 'fin de la partida'}</p><h2>${esc(title)}</h2><p>${esc(msg)}</p>
      <div class="gm-result">${rk ? `<div class="rk-big rk-${rk}"><small>rango</small>${rk}</div>` : ''}<div><p class="gm-big">${score.toLocaleString('es-ES')} <small>puntos</small></p>${rec && score > 0 ? '<p class="gm-rec">★ ¡Nuevo récord!</p>' : `<p class="gm-sub">Récord: ${Math.max(b, score).toLocaleString('es-ES')}</p>`}<p class="gm-sub">Tiempo ${Math.floor(runT / 60)}:${String(Math.floor(runT % 60)).padStart(2, '0')}</p></div></div>
      ${fresh.length ? `<p class="gm-newach">🏆 ${fresh.length === 1 ? 'Logro desbloqueado' : fresh.length + ' logros desbloqueados'}: ${fresh.map(a => esc(a.n)).join(', ')}</p>` : ''}
      ${achList(gid, fresh)}
      <div class="gm-act"><button class="btn main" type="button" data-gm="restart">↻ Otra partida</button><button class="btn" type="button" data-gm="close">Salir</button></div></div>`;
    $('[data-gm=restart]').focus({preventScroll: true});
  }, 650);
}
function close(){
  if (gid && score > best.get(gid)) best.set(gid, score);
  musicStop();
  api.panel(null); panelFn = null;
  game?.destroy?.(); wrap.hidden = true; document.body.style.overflow = ''; state = 'idle'; game = null; gid = null;
  cancelAnimationFrame(raf); stage.style.transform = '';
  for (const k in keys) keys[k] = false;
  if (location.hash.startsWith('#jugar-')) history.replaceState(null, '', location.pathname + location.search);
  window.dispatchEvent(new Event('nf-games-closed'));
  lastFocus?.focus?.();
}
function loop(now){
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (game){
    if (state === 'play'){
      runT += dt;
      if (stopT > 0) stopT -= dt; else game.update(dt);
      const A = INFO[gid].ach; if (A && INFO[gid].scoreAch) for (const [id, v] of INFO[gid].scoreAch) if (score >= v) unlock(id);
    }
    game.draw(ctx);
  }
  if (shakeT > 0){ shakeT -= dt; const a = shakeA * Math.min(1, shakeT * 5); stage.style.transform = `translate(${(Math.random() * 2 - 1) * a}px,${(Math.random() * 2 - 1) * a}px)`; if (shakeT <= 0){ shakeA = 0; stage.style.transform = ''; } }
  raf = requestAnimationFrame(loop);
}

/* ---------- controles ---------- */
function setPad(kind){
  const show = !!kind && coarse;
  pad.hidden = !show; pad.className = 'gm-pad ' + kind;
  if (!show){ pad.innerHTML = ''; return; }
  const b = (k, t, l) => `<button type="button" data-k="${k}" aria-label="${l}">${t}</button>`;
  pad.innerHTML = kind === 'lr' ? b('l', '◀', 'Izquierda') + b('r', '▶', 'Derecha')
    : kind === 'lra' ? b('l', '◀', 'Izquierda') + b('a', '⚡', 'Turbo') + b('r', '▶', 'Derecha')
    : `<div class="dpad">${b('u', '▲', 'Arriba')}${b('l', '◀', 'Izquierda')}${b('d', '▼', 'Abajo')}${b('r', '▶', 'Derecha')}</div>${kind.includes('+aj') ? b('a', '⤒', 'Saltar') : kind.includes('+a') ? b('a', '✦', 'Bengala') : ''}`;
}
pad.addEventListener('pointerdown', e => { const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return; e.preventDefault(); keys[k] = true; if (state === 'play') game?.key?.(k); e.target.closest('button').setPointerCapture?.(e.pointerId); });
const padUp = e => { const k = e.target.closest?.('[data-k]')?.dataset.k; if (k) keys[k] = false; };
pad.addEventListener('pointerup', padUp); pad.addEventListener('pointercancel', padUp); pad.addEventListener('lostpointercapture', padUp);
pad.addEventListener('contextmenu', e => e.preventDefault());

const KMAP = {ArrowLeft:'l', a:'l', A:'l', ArrowRight:'r', d:'r', D:'r', ArrowUp:'u', w:'u', W:'u', ArrowDown:'d', s:'d', S:'d', ' ':'a', Enter:'a'};
document.addEventListener('keydown', e => {
  if (wrap.hidden) return;
  if (e.key === 'Escape'){ e.preventDefault(); state === 'play' ? pause(true) : close(); return; }
  if ((e.key === 'p' || e.key === 'P') && (state === 'play' || state === 'pause')){ pause(); return; }
  const k = KMAP[e.key];
  if (state !== 'play'){ return; }
  if (k){ e.preventDefault(); if (!keys[k]) game?.key?.(k, e.key); keys[k] = true; }
  else game?.key?.(e.key, e.key);
}, true);
document.addEventListener('keyup', e => { const k = KMAP[e.key]; if (k) keys[k] = false; }, true);

let down = false;
const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
let swipe = null;
cv.addEventListener('pointerdown', e => { if (state !== 'play') return; down = true; try { cv.setPointerCapture(e.pointerId); } catch(err){} const [x, y] = pos(e); swipe = {x, y}; game?.tap?.(x, y); game?.drag?.(x, y, true); });
cv.addEventListener('pointermove', e => {
  if (state !== 'play') return; const [x, y] = pos(e); game?.hover?.(x, y); if (!down) return; game?.drag?.(x, y, true);
  if (swipe && Math.abs(x - swipe.x) > 40 && game?.swipe){ game.swipe(x > swipe.x ? 'r' : 'l'); swipe = {x, y}; }
});
const pUp = () => { down = false; swipe = null; game?.drag?.(0, 0, false); };
cv.addEventListener('pointerup', pUp); cv.addEventListener('pointercancel', pUp);

wrap.addEventListener('click', e => {
  const a = e.target.closest('[data-gm]'); if (!a) return;
  const act = a.dataset.gm;
  if (act === 'start') begin();
  if (act === 'resume') pause(false);
  if (act === 'restart') restart();
  if (act === 'close') close();
  if (act === 'info' && document.body.dataset.page === 'proyectos'){ e.preventDefault(); const id = gid; close(); window.NFOpenFicha?.(id); }
});
$('#gm-close').addEventListener('click', close);
$('#gm-restart').addEventListener('click', () => { if (state === 'start') begin(); else restart(); });
$('#gm-pause').addEventListener('click', () => pause());
muteBtn.addEventListener('click', () => { muted = !muted; try { localStorage.setItem('nf-mute', muted ? '1' : '0'); } catch (e) {} setMute(); if (AC) audio(); });
wrap.addEventListener('input', e => { const v = e.target.dataset?.vol; if (!v) return; VOL[v] = +e.target.value; saveVol(); if (v === 's') snd(660, .05, 'triangle', .04); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') pause(true); });

/* ---------- utilidades de dibujo ---------- */
function glow(c, b){ ctx.shadowColor = c; ctx.shadowBlur = b; }
function noGlow(){ ctx.shadowBlur = 0; }
function txt(t, x, y, size, color, align = 'center', font = 'JetBrains Mono, monospace', weight = 500){
  ctx.font = `${weight} ${size}px ${font}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y);
}
function rrect(x, y, w, h, r){ ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

/* =================================================================
   1. NYX PROTOCOL · sigilo por casillas
   ================================================================= */
function nyx(api){
  const C = api.W < api.H ? 11 : 15, R = api.W < api.H ? 15 : 11, DIRS = [[1,0],[-1,0],[0,1],[0,-1]];
  let level = 1, lives = 3, pts = 0, grid, shade, lamps, nodes, guards, exit, start, p, inv = 0, lvlT = 0, msg = 2, emp = 1, dashCd = 0;
  let hold = 0, det = 0, clear = null, alerted = false, fx = [], rings = [], trail = [], seed = 1, cams = [], lasers = [], camSus = 0, lasHit = 0, siren = 0;
  const rain = Array.from({length: 90}, () => ({x: Math.random(), y: Math.random(), v: .6 + Math.random() * .6}));
  const free = (c, r) => c >= 0 && r >= 0 && c < C && r < R && !grid[r][c];
  const hsh = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453; return n - Math.floor(n); };
  function gen(){
    seed = Math.random() * 100;
    for (let tries = 0; tries < 300; tries++){
      grid = Array.from({length:R}, (_, r) => Array.from({length:C}, (_, c) => (r % 2 === 1 && c % 2 === 1) || (r > 0 && c > 0 && Math.random() < .1)));
      start = [0, R - 1]; exit = [C - 1, 0];
      [[0,R-1],[1,R-1],[0,R-2],[C-1,0],[C-2,0],[C-1,1]].forEach(([c, r]) => grid[r][c] = false);
      const dist = Array.from({length:R}, () => Array(C).fill(-1)), q = [start]; dist[start[1]][start[0]] = 0;
      while (q.length){ const [c, r] = q.shift(); for (const [dx, dy] of DIRS){ const nc = c + dx, nr = r + dy; if (free(nc, nr) && dist[nr][nc] < 0){ dist[nr][nc] = dist[r][c] + 1; q.push([nc, nr]); } } }
      if (dist[exit[1]][exit[0]] < 0) continue;
      const cells = []; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (dist[r][c] > 4) cells.push([c, r, dist[r][c]]);
      if (cells.length < 20) continue;
      cells.sort(() => Math.random() - .5);
      nodes = cells.filter(c => !(c[0] === exit[0] && c[1] === exit[1])).slice(0, 3).map(c => ({c:c[0], r:c[1], got:false}));
      guards = cells.filter(c => c[2] > 6 && !nodes.some(n => n.c === c[0] && n.r === c[1])).slice(0, Math.min(8, 1 + level)).map(c => { const d = DIRS[(Math.random() * 4) | 0]; return {c:c[0], r:c[1], x:c[0], y:c[1], d, t:Math.random() * .5, c0:c[0], r0:c[1], d0:d, sus:0, alert:0, stun:0, last:null, rot:Math.random() * 6}; });
      shade = Array.from({length:R}, (_, r) => Array.from({length:C}, (_, c) => free(c, r) && dist[r][c] > 2 && hsh(c, r) < .13 && !nodes.some(n => n.c === c && n.r === r)));
      lamps = []; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (free(c, r) && !shade[r][c] && hsh(c + 9, r) < .1) lamps.push([c, r]);
      p = {c:start[0], r:start[1], x:start[0], y:start[1], cd:0, d:[1,0], still:0};
      cams = []; lasers = []; camSus = 0; lasHit = 0; siren = 0;
      if (level >= 2){ const cand = []; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (grid[r][c]){ const ds = DIRS.filter(([dx, dy]) => free(c + dx, r + dy)); if (ds.length && Math.abs(c - start[0]) + Math.abs(r - start[1]) > 4) cand.push({c, r, dirs:ds, di:0, t:rand(0, 2), off:0}); }
        cand.sort(() => Math.random() - .5); cams = cand.slice(0, Math.min(4, level - 1)); }
      if (level >= 4){ const cand = []; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++){ if (!free(c, r) || dist[r][c] < 4 || (c === exit[0] && r === exit[1]) || nodes.some(n => n.c === c && n.r === r)) continue; const h = !free(c - 1, r) && !free(c + 1, r), v = !free(c, r - 1) && !free(c, r + 1); if (h || v) cand.push({c, r, h, ph:rand(0, 3)}); }
        cand.sort(() => Math.random() - .5); lasers = cand.slice(0, Math.min(4, level - 2)); }
      lvlT = 0; msg = 2; alerted = false; emp = Math.min(3, emp + (level > 1 ? 1 : 0)); return;
    }
  }
  gen();
  const hidden = () => shade[p.r][p.c] && p.still > .35;
  const camCells = cm => { if (cm.off > 0) return []; const [dx, dy] = cm.dirs[cm.di], out = []; let c = cm.c, r = cm.r; for (let i = 1; i <= 4; i++){ c += dx; r += dy; if (!free(c, r)) break; out.push([c, r, i]); } return out; };
  const lasOn = l => ((lvlT + l.ph) % 3) < 1.6;
  function alarm(why){
    alerted = true; siren = 2.5; for (const g of guards) if (g.stun <= 0){ g.alert = 4; g.last = [p.c, p.r]; g.sus = Math.max(g.sus, .5); }
    api.snd(620, .5, 'square', .035, 380); setTimeout(() => api.snd(620, .5, 'square', .035, 380), 520); api.flash('#ff2a14', .22); api.shake(6, .25);
    api.toast(why, 'Los drones van hacia tu posición');
  }
  function burst(x, y, col, n = 14, sp = 3){ for (let i = 0; i < n; i++){ const a = Math.random() * TAU, v = rand(.3, 1) * sp; fx.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: rand(.35, .8), col}); } }
  function step(dx, dy){
    const nc = p.c + dx, nr = p.r + dy; p.d = [dx, dy];
    if (free(nc, nr)){ p.c = nc; p.r = nr; p.still = 0; api.snd(shade[nr][nc] ? 240 : 320, .025, 'square', .012); return true; }
    return false;
  }
  function dash(){
    if (dashCd > 0 || hold > 0 || clear) return;
    let n = 0; trail.push({x: p.x, y: p.y, l: .4});
    while (n < 2 && step(p.d[0], p.d[1])){ n++; trail.push({x: p.c, y: p.r, l: .4}); }
    if (!n) return; dashCd = 2.2; p.x = p.c; p.y = p.r; api.noise(.18, .06, 2400, 1, -1800); api.snd(500, .1, 'sine', .03, 400);
    burst(p.c + .5, p.r + .5, '#41f59b', 10, 2);
  }
  function pulse(){
    if (emp <= 0 || hold > 0 || clear) return;
    emp--; let n = 0;
    for (const g of guards) if (Math.abs(g.c - p.c) + Math.abs(g.r - p.r) <= 3){ g.stun = 3.2; g.sus = 0; g.alert = 0; n++; burst(g.x + .5, g.y + .5, '#36e2ff', 12, 2.5); }
    for (const cm of cams) if (Math.abs(cm.c - p.c) + Math.abs(cm.r - p.r) <= 3){ cm.off = 5; burst(cm.c + .5, cm.r + .5, '#36e2ff', 8, 2); }
    rings.push({x: p.x + .5, y: p.y + .5, r: 0, l: .6});
    api.snd(120, .4, 'sawtooth', .05, 900); api.noise(.4, .07, 900, .7, 2000); api.shake(5, .2); api.flash('#36e2ff', .18);
    if (n >= 3) api.ach('emp');
    renderTools();
  }
  function renderTools(){
    api.tools(`<button type="button" class="chip" data-x="dash">» Impulso <em>${coarse ? '✦' : 'Espacio'}</em></button><button type="button" class="chip${emp ? '' : ' poor'}" data-x="emp">⚡ PEM <em>${emp} · E</em></button>`,
      e => { const b = e.target.closest('[data-x]'); if (!b) return; b.dataset.x === 'dash' ? dash() : pulse(); });
  }
  renderTools();
  if (/fe-debug/.test(location.search)) window.__nyx = {lvl(n){ level = n; gen(); renderTools(); }, get cams(){ return cams; }, get lasers(){ return lasers; }, get camSus(){ return camSus; }, put(c, r){ p.c = p.x = c; p.r = p.y = r; p.still = 0; }};
  function respawn(){
    trail.push({x:p.x, y:p.y, l:.5});
    p.c = p.x = start[0]; p.r = p.y = start[1]; p.cd = .35; p.still = 0;
    for (const g of guards){ g.c = g.x = g.c0; g.r = g.y = g.r0; g.d = g.d0; g.t = .5; g.sus = 0; g.alert = 0; g.stun = 0; }
    hold = 1.3; det = 1.4; camSus = 0; siren = 0;
  }
  function vision(g){
    if (g.stun > 0) return [];
    const out = []; let c = g.c, r = g.r; const [dx, dy] = g.d, px = -dy, py = dx;
    for (let i = 1; i <= 4; i++){
      c += dx; r += dy; if (!free(c, r)) break; out.push([c, r, i]);
      if (i >= 2) for (const s of [1, -1]){ const sc = c + px * s, sr = r + py * s; if (free(sc, sr) && free(c - dx + px * s, r - dy + py * s)) out.push([sc, sr, i + .5]); }
    }
    return out;
  }
  function chaseStep(g, tc, tr){
    const prev = new Map(), q = [[g.c, g.r]], key = (c, r) => c + r * C; prev.set(key(g.c, g.r), null);
    while (q.length){ const [c, r] = q.shift(); if (c === tc && r === tr) break; for (const [dx, dy] of DIRS){ const nc = c + dx, nr = r + dy; if (free(nc, nr) && !prev.has(key(nc, nr))){ prev.set(key(nc, nr), [c, r]); q.push([nc, nr]); } } }
    let cur = [tc, tr]; if (!prev.has(key(tc, tr))) return;
    while (prev.get(key(cur[0], cur[1])) && !(prev.get(key(cur[0], cur[1]))[0] === g.c && prev.get(key(cur[0], cur[1]))[1] === g.r)) cur = prev.get(key(cur[0], cur[1]));
    g.d = [Math.sign(cur[0] - g.c), Math.sign(cur[1] - g.r)]; if (free(cur[0], cur[1])){ g.c = cur[0]; g.r = cur[1]; }
  }
  const hud = () => { api.score(pts); api.stat(`nivel ${level} · ${'♥'.repeat(lives)}${'♡'.repeat(Math.max(0, 3 - lives))} · nodos ${nodes.filter(n => n.got).length}/3 · PEM ${emp}`); };
  hud();
  return {
    key(k, raw){
      if (k === 'a') return dash();
      const r = (raw || '').toLowerCase(); if (r === 'e' || r === 'q') return pulse();
      const m = {l:[-1,0], r:[1,0], u:[0,-1], d:[0,1]}[k]; if (m && hold <= 0 && !clear){ step(...m); p.cd = .2; }
    },
    update(dt){
      lvlT += dt; msg -= dt; inv -= dt; det -= dt; dashCd -= dt; p.still += dt;
      trail.forEach(g => g.l -= dt); trail = trail.filter(g => g.l > 0);
      fx.forEach(f => { f.l -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= .9; f.vy *= .9; }); fx = fx.filter(f => f.l > 0);
      rings.forEach(r => { r.l -= dt; r.r += dt * 9; }); rings = rings.filter(r => r.l > 0);
      if (clear){ clear.t -= dt; if (clear.t <= 0){ clear = null; level++; gen(); renderTools(); if (level === 3) api.ach('lv3'); if (level === 6) api.ach('lv6'); } hud(); return; }
      if (hold > 0){ hold -= dt; hud(); return; }
      p.cd -= dt;
      if (p.cd <= 0){ const k = api.keys; const m = k.l ? [-1,0] : k.r ? [1,0] : k.u ? [0,-1] : k.d ? [0,1] : null; if (m){ step(...m); p.cd = .13; } }
      p.x += (p.c - p.x) * Math.min(1, dt * 18); p.y += (p.r - p.y) * Math.min(1, dt * 18);
      let maxSus = 0, camSeen = false; lasHit -= dt; siren -= dt;
      for (const cm of cams){ if (cm.off > 0){ cm.off -= dt; continue; } cm.t -= dt; if (cm.t <= 0){ cm.t = 2.2; cm.di = (cm.di + 1) % cm.dirs.length; } if (inv <= 0 && !hidden() && camCells(cm).some(([c, r]) => c === p.c && r === p.r)) camSeen = true; }
      camSus = camSeen ? camSus + dt * 1.3 : Math.max(0, camSus - dt * .5);
      if (camSus >= 1){ camSus = 0; alarm('¡Te ha visto una cámara!'); }
      for (const l of lasers) if (lasOn(l) && l.c === p.c && l.r === p.r && inv <= 0 && lasHit <= 0){ lasHit = 1.5; alarm('¡Has cruzado un láser!'); burst(p.x + .5, p.y + .5, '#ff2a2a', 14, 3); }
      maxSus = camSus;
      for (const g of guards){
        g.rot += dt * 14; g.stun -= dt;
        if (g.stun > 0){ g.x += (g.c - g.x) * Math.min(1, dt * 10); g.y += (g.r - g.y) * Math.min(1, dt * 10); continue; }
        const adj = Math.abs(g.c - p.c) + Math.abs(g.r - p.r) <= 1;
        const seen = inv <= 0 && (adj || (!hidden() && vision(g).some(([c, r]) => c === p.c && r === p.r)));
        if (seen){ g.sus += dt * (1.5 + level * .12) * (adj ? 3 : 1); g.last = [p.c, p.r]; if (g.sus > .45 && g.alert <= 0){ api.snd(880, .12, 'square', .03, 200); } if (g.sus > .45) g.alert = 3.5; }
        else { g.sus = Math.max(0, g.sus - dt * .45); g.alert -= dt; }
        if (g.alert > 0) alerted = true;
        maxSus = Math.max(maxSus, g.sus);
        g.t -= dt;
        if (g.t <= 0){
          if (g.alert > 0 && g.last){ g.t = .26; chaseStep(g, g.last[0], g.last[1]); if (g.c === g.last[0] && g.r === g.last[1] && !seen) g.last = null; }
          else {
            g.t = Math.max(.3, .62 - level * .035);
            if (!free(g.c + g.d[0], g.r + g.d[1]) || Math.random() < .22){
              const opts = DIRS.filter(d => free(g.c + d[0], g.r + d[1]) && !(d[0] === -g.d[0] && d[1] === -g.d[1]));
              g.d = opts.length ? opts[(Math.random() * opts.length) | 0] : [-g.d[0], -g.d[1]];
            }
            if (free(g.c + g.d[0], g.r + g.d[1])){ g.c += g.d[0]; g.r += g.d[1]; }
          }
        }
        g.x += (g.c - g.x) * Math.min(1, dt * 10); g.y += (g.r - g.y) * Math.min(1, dt * 10);
        if (g.sus >= 1){
          lives--; inv = 1.6; api.snd(140, .35, 'sawtooth', .05, -60); api.noise(.5, .08, 600, .5, -400); api.shake(12, .35); api.flash('#ff2a14', .35); api.hitstop(.12);
          burst(p.x + .5, p.y + .5, '#ff5a1f', 22, 4);
          if (lives <= 0){ hud(); return api.over('Te han detectado', `Llegaste al nivel ${level} de la infiltración con ${pts.toLocaleString('es-ES')} puntos.`); }
          respawn(); break;
        }
      }
      api.music(maxSus > .2 || guards.some(g => g.alert > 0) ? 1 : .2);
      for (const n of nodes) if (!n.got && n.c === p.c && n.r === p.r){
        n.got = true; pts += 50 * level; api.snd(880, .1, 'triangle', .04, 400); setTimeout(() => api.snd(1320, .12, 'triangle', .035), 80);
        burst(n.c + .5, n.r + .5, '#36e2ff', 18, 3); rings.push({x: n.c + .5, y: n.r + .5, r: 0, l: .4}); api.ach('node');
        if (nodes.every(q => q.got)){ api.toast('Salida desbloqueada', 'Llega a la esquina superior'); api.snd(660, .3, 'triangle', .04, 300); }
      }
      if (nodes.every(n => n.got) && p.c === exit[0] && p.r === exit[1]){
        const base = 100 * level, time = Math.max(0, Math.round(70 - lvlT) * 4), ghost = alerted ? 0 : 250 * level;
        pts += base + time + ghost; if (!alerted) api.ach('ghost');
        clear = {t: 2.4, base, time, ghost, rank: ghost ? (time > 120 ? 'S' : 'A') : time > 100 ? 'B' : 'C'};
        [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => api.snd(f, .16, 'triangle', .05), i * 90)); api.flash('#41f59b', .2);
      }
      hud();
    },
    draw(c){
      const W = api.W, H = api.H, s = Math.floor(Math.min(W / C, (H - 6) / R) * .97), ox = (W - s * C) / 2, oy = (H - s * R) / 2 + 2, t = performance.now() / 1000;
      const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#060912'); bg.addColorStop(1, '#0b0716'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
      // calles
      c.fillStyle = '#0a0f18'; c.fillRect(ox, oy, s * C, s * R);
      c.strokeStyle = 'rgba(54,226,255,.05)'; c.lineWidth = 1; c.beginPath();
      for (let i = 0; i <= C; i++){ c.moveTo(ox + i * s + .5, oy); c.lineTo(ox + i * s + .5, oy + R * s); }
      for (let i = 0; i <= R; i++){ c.moveTo(ox, oy + i * s + .5); c.lineTo(ox + C * s, oy + i * s + .5); }
      c.stroke();
      for (let r = 0; r < R; r++) for (let q = 0; q < C; q++){ if (grid[r][q]) continue; const x = ox + q * s, y = oy + r * s;
        if (hsh(q, r + 3) < .18){ c.fillStyle = 'rgba(255,255,255,.05)'; for (let k = 0; k < 3; k++) c.fillRect(x + s * (.2 + k * .25), y + s * .45, s * .12, s * .06); }
        if (shade[r][q]){ c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(x, y, s, s); c.strokeStyle = 'rgba(120,90,255,.18)'; c.beginPath(); for (let k = -s; k < s; k += 6){ c.moveTo(x + k, y + s); c.lineTo(x + k + s, y); } c.save(); c.beginPath(); c.rect(x, y, s, s); c.clip(); c.stroke(); c.restore(); } }
      for (const [q, r] of lamps){ const x = ox + (q + .5) * s, y = oy + (r + .5) * s, g = c.createRadialGradient(x, y, 0, x, y, s * 1.3); g.addColorStop(0, 'rgba(255,190,110,.22)'); g.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = g; c.fillRect(x - s * 1.3, y - s * 1.3, s * 2.6, s * 2.6); c.fillStyle = '#ffd9a0'; c.beginPath(); c.arc(x, y, Math.max(1.5, s * .05), 0, TAU); c.fill(); }
      // conos de visión
      for (const g of guards){
        const cells = vision(g), col = g.alert > 0 ? '255,50,40' : g.sus > .05 ? '255,190,40' : '255,140,60';
        for (const [q, r, d] of cells){ c.fillStyle = `rgba(${col},${.26 - d * .045})`; c.fillRect(ox + q * s + 1, oy + r * s + 1, s - 2, s - 2); }
      }
      for (const cm of cams) for (const [q, r, d] of camCells(cm)){ c.fillStyle = `rgba(190,90,255,${.24 - d * .04 + camSus * .12})`; c.fillRect(ox + q * s + 1, oy + r * s + 1, s - 2, s - 2); }
      // edificios con volumen
      for (let r = 0; r < R; r++) for (let q = 0; q < C; q++) if (grid[r][q]){
        const x = ox + q * s, y = oy + r * s, h = s * (.22 + hsh(q, r) * .2);
        c.fillStyle = '#0c121c'; c.fillRect(x + 1, y + s - h, s - 2, h);
        for (let wx = 0; wx < 4; wx++) if (hsh(q * 4 + wx, r) < .55){ const on = (Math.sin(t * .7 + q * 3 + wx) > -.7); c.fillStyle = on ? (hsh(wx, q + r) < .5 ? 'rgba(255,90,200,.7)' : 'rgba(54,226,255,.7)') : 'rgba(255,255,255,.08)'; c.fillRect(x + s * (.12 + wx * .2), y + s - h * .62, s * .1, h * .3); }
        const rg = c.createLinearGradient(x, y - h * .1, x, y + s - h); rg.addColorStop(0, '#24324a'); rg.addColorStop(1, '#16202f');
        c.fillStyle = rg; c.fillRect(x + 1, y + 1 - h * .1, s - 2, s - h + h * .1 - 1);
        c.strokeStyle = 'rgba(120,160,220,.22)'; c.strokeRect(x + 1.5, y + 1.5 - h * .1, s - 3, s - h + h * .1 - 2);
        const k = hsh(q + 5, r + 7);
        if (k < .35){ c.fillStyle = '#2c3a52'; c.fillRect(x + s * .2, y + s * .15, s * .3, s * .22); c.fillStyle = '#1a2436'; c.beginPath(); c.arc(x + s * .35, y + s * .26, s * .07, 0, TAU); c.fill(); }
        else if (k < .55){ c.strokeStyle = '#4a5a72'; c.beginPath(); c.moveTo(x + s * .7, y + s * .5); c.lineTo(x + s * .7, y + s * .05); c.stroke(); if (Math.sin(t * 3 + q + r) > .3){ glow('#ff3030', 8); c.fillStyle = '#ff4040'; c.beginPath(); c.arc(x + s * .7, y + s * .05, 2, 0, TAU); c.fill(); noGlow(); } }
        else if (k > .9){ const fl = Math.sin(t * 9 + q) > -.8; c.fillStyle = fl ? (q % 2 ? '#ff3dc8' : '#36e2ff') : '#222'; glow(c.fillStyle, fl ? 10 : 0); c.fillRect(x + s * .15, y + s * .55, s * .7, s * .08); noGlow(); }
      }
      // salida
      const open = nodes.every(n => n.got), ex = ox + (exit[0] + .5) * s, ey = oy + (exit[1] + .5) * s;
      if (open){ for (let k = 0; k < 3; k++){ c.strokeStyle = `rgba(65,245,155,${.8 - k * .22})`; c.lineWidth = 2; glow('#41f59b', 12); c.beginPath(); c.arc(ex, ey, s * (.18 + k * .1 + Math.sin(t * 4 + k) * .03), t * (2 + k) , t * (2 + k) + 4.2); c.stroke(); } noGlow(); txt('SALIDA', ex, ey + s * .42, Math.max(8, s * .15), '#41f59b'); }
      else { c.strokeStyle = '#ff5a1f'; c.lineWidth = 2; c.strokeRect(ex - s * .3, ey - s * .3, s * .6, s * .6); c.beginPath(); c.moveTo(ex - s * .15, ey - s * .15); c.lineTo(ex + s * .15, ey + s * .15); c.moveTo(ex + s * .15, ey - s * .15); c.lineTo(ex - s * .15, ey + s * .15); c.stroke(); }
      // nodos
      for (const n of nodes) if (!n.got){
        const x = ox + (n.c + .5) * s, y = oy + (n.r + .5) * s + Math.sin(t * 3 + n.c) * s * .05, k = s * .2;
        c.strokeStyle = `rgba(54,226,255,${.4 + Math.sin(t * 4) * .2})`; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, s * (.3 + (t * .6 % 1) * .15), 0, TAU); c.stroke();
        c.save(); c.translate(x, y); c.rotate(t * 1.5); glow('#36e2ff', 16); c.fillStyle = '#36e2ff'; c.beginPath(); c.moveTo(0, -k); c.lineTo(k, 0); c.lineTo(0, k); c.lineTo(-k, 0); c.closePath(); c.fill(); c.fillStyle = '#e8fbff'; c.fillRect(-k * .2, -k * .2, k * .4, k * .4); noGlow(); c.restore();
      }
      // láseres
      for (const l of lasers){ const x = ox + l.c * s, y = oy + l.r * s, on = lasOn(l);
        c.fillStyle = '#3a1a20'; if (l.h){ c.fillRect(x, y + s * .38, s * .08, s * .24); c.fillRect(x + s * .92, y + s * .38, s * .08, s * .24); } else { c.fillRect(x + s * .38, y, s * .24, s * .08); c.fillRect(x + s * .38, y + s * .92, s * .24, s * .08); }
        const warn = !on && ((lvlT + l.ph) % 3) > 2.6;
        if (on || warn){ c.strokeStyle = on ? '#ff2a3a' : 'rgba(255,60,60,.35)'; c.lineWidth = on ? 2.5 : 1; glow('#ff2a3a', on ? 14 : 0); c.beginPath(); for (const o of [.35, .5, .65]){ if (l.h){ c.moveTo(x + s * .08, y + s * o); c.lineTo(x + s * .92, y + s * o); } else { c.moveTo(x + s * o, y + s * .08); c.lineTo(x + s * o, y + s * .92); } } c.stroke(); noGlow(); } }
      // cámaras
      for (const cm of cams){ const [dx, dy] = cm.dirs[cm.di], x = ox + (cm.c + .5 + dx * .42) * s, y = oy + (cm.r + .5 + dy * .42) * s, off = cm.off > 0;
        c.save(); c.translate(x, y); c.rotate(Math.atan2(dy, dx)); c.fillStyle = off ? '#2a3040' : '#c9b8ff'; c.fillRect(-s * .14, -s * .09, s * .24, s * .18); c.fillStyle = '#10131c'; c.fillRect(s * .1, -s * .05, s * .06, s * .1);
        if (!off && Math.sin(t * 6) > 0){ glow('#ff3030', 8); c.fillStyle = '#ff4040'; c.beginPath(); c.arc(-s * .06, -s * .02, 1.8, 0, TAU); c.fill(); noGlow(); } c.restore();
        if (off) txt('z', x + s * .2, y - s * .2, Math.max(8, s * .16), '#8fd8ff'); }
      // estela
      for (const g of trail){ c.globalAlpha = g.l * 1.5; c.fillStyle = '#41f59b'; c.beginPath(); c.arc(ox + (g.x + .5) * s, oy + (g.y + .5) * s, s * .22, 0, TAU); c.fill(); } c.globalAlpha = 1;
      // drones
      for (const g of guards){
        const x = ox + (g.x + .5) * s, y = oy + (g.y + .5) * s, st = g.stun > 0;
        c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y + s * .3, s * .26, s * .08, 0, 0, TAU); c.fill();
        const col = st ? '#5a7a9a' : g.alert > 0 ? '#ff3a2a' : '#ff7a2a';
        c.strokeStyle = 'rgba(200,220,240,.5)'; c.lineWidth = 1.2;
        for (const [a, b] of [[-1,-1],[1,-1],[-1,1],[1,1]]){ const rx = x + a * s * .22, ry = y + b * s * .22; c.beginPath(); c.arc(rx, ry, s * .1, g.rot + a, g.rot + a + (st ? .5 : 2.4)); c.stroke(); }
        glow(col, st ? 0 : 12); c.fillStyle = col; c.beginPath(); c.arc(x, y, s * .2, 0, TAU); c.fill(); noGlow();
        c.fillStyle = st ? '#223' : '#fff2c0'; c.beginPath(); c.arc(x + g.d[0] * s * .09, y + g.d[1] * s * .09, s * .07, 0, TAU); c.fill();
        if (st){ for (let k = 0; k < 3; k++){ const a = t * 6 + k * 2.1; c.fillStyle = '#36e2ff'; c.fillRect(x + Math.cos(a) * s * .3, y - s * .1 + Math.sin(a) * s * .15, 2, 2); } txt('z', x + s * .25, y - s * .35 - Math.sin(t * 3) * 3, Math.max(9, s * .2), '#8fd8ff'); }
        else if (g.sus > .02){
          const al = g.alert > 0; c.fillStyle = 'rgba(5,7,12,.8)'; c.beginPath(); c.arc(x, y - s * .48, s * .17, 0, TAU); c.fill();
          c.strokeStyle = al ? '#ff3a2a' : '#ffc23a'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y - s * .48, s * .17, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, g.sus)); c.stroke();
          txt(al ? '!' : '?', x, y - s * .47, Math.max(10, s * .22), al ? '#ff3a2a' : '#ffc23a', 'center', 'Chakra Petch, sans-serif', 700);
        }
      }
      // jugador
      if (!(inv > 0 && Math.floor(t * 12) % 2)){
        const x = ox + (p.x + .5) * s, y = oy + (p.y + .5) * s, k = s * .28, hid = hidden();
        c.globalAlpha = hid ? .45 : 1;
        c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y + s * .3, s * .22, s * .07, 0, 0, TAU); c.fill();
        glow('#41f59b', hid ? 4 : 16); c.fillStyle = '#41f59b'; c.beginPath();
        for (let i = 0; i < 6; i++){ const a = i / 6 * TAU + Math.PI / 6; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
        c.closePath(); c.fill(); noGlow(); c.fillStyle = '#05070c'; c.fillRect(x - k * .4 + p.d[0] * k * .2, y - k * .12 + p.d[1] * k * .2, k * .8, k * .24);
        c.globalAlpha = 1;
        if (hid) txt('oculto', x, y - s * .45, Math.max(8, s * .15), '#b9a6ff');
        if (dashCd > 0){ c.strokeStyle = 'rgba(65,245,155,.6)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, s * .4, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - dashCd / 2.2)); c.stroke(); }
      }
      for (const r of rings){ c.strokeStyle = `rgba(54,226,255,${r.l * 1.4})`; c.lineWidth = 3; c.beginPath(); c.arc(ox + r.x * s, oy + r.y * s, r.r * s * .5, 0, TAU); c.stroke(); }
      for (const f of fx){ c.globalAlpha = Math.min(1, f.l * 2); c.fillStyle = f.col; c.fillRect(ox + f.x * s - 2, oy + f.y * s - 2, 4, 4); } c.globalAlpha = 1;
      // lluvia
      c.strokeStyle = 'rgba(150,190,255,.16)'; c.lineWidth = 1; c.beginPath();
      for (const d of rain){ d.y += .012 * d.v; d.x -= .003 * d.v; if (d.y > 1){ d.y = 0; d.x = Math.random() * 1.1; } const X = d.x * W, Y = d.y * H; c.moveTo(X, Y); c.lineTo(X - 3, Y + 12 * d.v); }
      c.stroke();
      // HUD
      const hy = Math.max(14, oy - 12);
      for (let i = 0; i < 3; i++){ c.fillStyle = i < lives ? '#41f59b' : 'rgba(255,255,255,.15)'; c.beginPath(); for (let k = 0; k < 6; k++){ const a = k / 6 * TAU + Math.PI / 6; c.lineTo(ox + 10 + i * 20 + Math.cos(a) * 7, hy + Math.sin(a) * 7); } c.fill(); }
      txt(`PEM ${'■'.repeat(emp)}${'□'.repeat(Math.max(0, 3 - emp))}`, ox + s * C, hy, 12, '#36e2ff', 'right', 'JetBrains Mono, monospace', 700);
      if (siren > 0){ c.fillStyle = `rgba(255,30,20,${.1 * Math.max(0, Math.sin(t * 10)) * Math.min(1, siren)})`; c.fillRect(0, 0, W, H); }
      if (camSus > .02){ const bw = Math.min(120, W * .28), bx = W / 2 - bw / 2; c.fillStyle = 'rgba(5,7,12,.8)'; rrect(bx - 8, hy - 10, bw + 16, 20, 6); c.fill(); c.fillStyle = '#2a1840'; c.fillRect(bx, hy - 3, bw, 6); c.fillStyle = '#c07aff'; c.fillRect(bx, hy - 3, bw * Math.min(1, camSus), 6); txt('CÁMARA', W / 2, hy - 1, 9, '#f3e6ff', 'center', 'JetBrains Mono, monospace', 700); }
      if (det > 0){ c.globalAlpha = Math.min(1, det * 2); c.fillStyle = 'rgba(5,7,12,.85)'; rrect(W / 2 - 160, H / 2 - 36, 320, 72, 10); c.fill(); c.strokeStyle = '#ff3a2a'; c.stroke(); txt('¡DETECTADO!', W / 2, H / 2 - 10, 24, '#ff3a2a', 'center', 'Chakra Petch, sans-serif', 700); txt('Todos vuelven a su posición inicial', W / 2, H / 2 + 17, 12, '#c4d0db'); c.globalAlpha = 1; }
      if (msg > 0 && !clear){ c.globalAlpha = Math.min(1, msg); c.fillStyle = 'rgba(5,7,12,.7)'; rrect(W / 2 - 130, H / 2 - 32, 260, 64, 10); c.fill(); txt(`NIVEL ${level}`, W / 2, H / 2 - 8, 24, '#e4ecf3', 'center', 'Chakra Petch, sans-serif', 700); txt(`${guards.length} drones${cams.length ? ` · ${cams.length} cámaras` : ''}${lasers.length ? ` · ${lasers.length} láseres` : ''}`, W / 2, H / 2 + 16, 11, '#8d9cab'); c.globalAlpha = 1; }
      if (clear){
        const a = Math.min(1, (2.4 - clear.t) * 4); c.globalAlpha = a; c.fillStyle = 'rgba(5,7,12,.88)'; rrect(W / 2 - 170, H / 2 - 82, 340, 164, 14); c.fill(); c.strokeStyle = '#41f59b'; c.stroke();
        txt('NIVEL COMPLETADO', W / 2, H / 2 - 58, 20, '#41f59b', 'center', 'Chakra Petch, sans-serif', 700);
        const rows = [['Infiltración', clear.base], ['Bonus de tiempo', clear.time], ['Fantasma (sin alertas)', clear.ghost]];
        rows.forEach(([k, v], i) => { const show = (2.4 - clear.t) > .3 + i * .25; if (!show) return; txt(k, W / 2 - 140, H / 2 - 24 + i * 22, 13, '#c4d0db', 'left'); txt('+' + v, W / 2 + 60, H / 2 - 24 + i * 22, 13, v ? '#e4ecf3' : '#5d6b78', 'right', 'JetBrains Mono, monospace', 700); });
        if ((2.4 - clear.t) > 1.1){ const col = {S: '#ffb43a', A: '#41f59b', B: '#36e2ff', C: '#8d9cab'}[clear.rank]; c.fillStyle = col; rrect(W / 2 + 84, H / 2 - 36, 64, 64, 12); c.fill(); txt(clear.rank, W / 2 + 116, H / 2 - 2, 40, '#05070c', 'center', 'Chakra Petch, sans-serif', 800); }
        c.globalAlpha = 1;
      }
      c.fillStyle = 'rgba(0,0,0,.08)'; for (let y = 0; y < H; y += 3) c.fillRect(0, y, W, 1);
    }
  };
}

/* =================================================================
   2. ABISAL · descenso con luz limitada
   ================================================================= */
function abisal(api){ return window.NF_ABISAL(api, {clamp, rand, glow, noGlow, txt, rrect, TAU}); }

/* =================================================================
   3. FERRUM · vive en js/ferrum.js (se carga antes que este archivo)
   ================================================================= */
function ferrum(api){ return window.NF_FERRUM(api, {clamp, rand, glow, noGlow, txt, rrect, TAU}); }

/* =================================================================
   4. NEON DRIFT 2088 · vive en js/drift.js (se carga antes que este archivo)
   ================================================================= */
function drift(api){ return window.NF_DRIFT(api, {clamp, rand, glow, noGlow, txt, rrect, TAU}); }

/* =================================================================
   5. TERRALIA · vive en js/terralia.js (se carga antes que este archivo)
   ================================================================= */
function terralia(api){ return window.NF_TERRALIA(api, {clamp, rand, glow, noGlow, txt, rrect, TAU}); }

/* =================================================================
   6. FORJA ENGINE · demo de partículas
   ================================================================= */
function forja(api){ return window.NF_FORJA(api, {clamp, rand, glow, noGlow, txt, rrect, TAU}); }

const GAMES = {nyx, abisal, ferrum, drift, terralia, forja};
window.NFGames = {play, close, has: id => !!GAMES[id], ach: id => { const A = (INFO[id] && INFO[id].ach) || []; return [A.filter(a => achStore.has(id, a.id)).length, A.length]; }};
if (/fe-debug/.test(location.search)) window.__nfg = {api, end: (t, m, w) => end(t, m, w)};
const fromHash = () => { const m = location.hash.match(/^#jugar-([a-z]+)$/); if (m && GAMES[m[1]]) play(m[1]); };
fromHash(); addEventListener('hashchange', fromHash);
}
