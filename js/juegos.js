/* NEOFORGE · minijuegos jugables de cada proyecto
   Un motor común (pantalla, controles, sonido, récords) y seis juegos. */
{
const D = window.NF;
const coarse = matchMedia('(pointer: coarse)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;

/* ---------- sonido sintetizado ---------- */
let AC = null, muted = false;
try { muted = localStorage.getItem('nf-mute') === '1'; } catch (e) {}
function snd(f = 440, d = .08, type = 'square', v = .04, slide = 0){
  if (muted) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d + .02);
  } catch (e) {}
}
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
const setMute = () => { muteBtn.textContent = muted ? '♪̸' : '♪'; muteBtn.setAttribute('aria-pressed', muted); muteBtn.title = muted ? 'Activar sonido' : 'Silenciar'; };
setMute();

let W = 0, H = 0, U = 20, gid = null, game = null, state = 'idle', last = 0, raf = 0, score = 0, lastFocus = null;
const keys = {l:false, r:false, u:false, d:false, a:false};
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
  over(title, msg, win){ end(title, msg, win); }
};

/* ---------- catálogo ---------- */
const INFO = {
  nyx:{how:'Infíltrate en la megaciudad: recoge los 3 nodos de datos y llega a la salida sin entrar en el haz de los drones. Cada nivel añade más vigilancia.', keys:'Flechas o WASD para moverte', touch:'Cruceta para moverte', pad:'dpad'},
  abisal:{how:'Desciende todo lo que puedas por la fosa. La batería de tu foco se agota: recoge células amarillas. Las criaturas persiguen la luz y las paredes dañan el casco.', keys:'Flechas o WASD para nadar · Espacio para lanzar una bengala', touch:'Cruceta para nadar · botón ✦ para la bengala', pad:'dpad+a'},
  ferrum:{how:'Defiende la fortaleza durante 20 oleadas en un mapa de 20x20. Elige entre arqueros, cañón, mortero y mago, colócalos junto al camino y deja que disparen a todo lo que entre en su alcance. Cada torre sube de nivel con la experiencia y desbloquea habilidades en su propio árbol.', keys:'Clic para construir o seleccionar · teclas 1-4 cambian de torre · Espacio lanza la oleada', touch:'Toca para construir o seleccionar una torre', pad:''},
  drift:{how:'Corre por la autopista suspendida a toda velocidad. Esquiva el tráfico, recoge los orbes de turbo y aguanta todo lo que puedas con tus 3 escudos.', keys:'← → o A D para cambiar de carril', touch:'Botones ◀ ▶ o desliza', pad:'lr'},
  kairo:{how:'Repara el reloj: alinea la marca de cada anillo con las 12. Al girar un anillo, los anillos enlazados también giran. Seis niveles, cada vez más engranajes.', keys:'Clic en un anillo o teclas 1-5', touch:'Toca un anillo para girarlo', pad:''},
  forja:{how:'Demo del sistema de partículas de Forja Engine. Elige una herramienta y toca o arrastra sobre el lienzo. Intenta superar tu récord de entidades simultáneas.', keys:'Ratón: clic y arrastra', touch:'Toca y arrastra', pad:''}
};

function play(id){
  const P = D.proyectos.find(p => p.id === id); if (!P || !GAMES[id]) return;
  lastFocus = document.activeElement;
  gid = id; wrap.hidden = false; document.body.style.overflow = 'hidden';
  wrap.dataset.game = id;
  $('#gm-title').textContent = P.t;
  const st = D.estados[P.st]; $('#gm-tag').textContent = P.st === 'tool' ? 'demo' : st[0].toLowerCase();
  $('#gm-best').textContent = best.get(id).toLocaleString('es-ES');
  setPad(INFO[id].pad);
  resize();
  api.tools(''); api.panel(null); panelFn = null; api.panelTop(null);
  game = GAMES[id](api); api.score(0); game.draw(ctx);
  showStart();
  cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
}
function showStart(){
  const P = D.proyectos.find(p => p.id === gid), I = INFO[gid];
  state = 'start';
  screen.hidden = false;
  screen.innerHTML = `<div class="gm-card"><p class="gm-kicker">${esc(P.g)} · minijuego jugable</p><h2>${esc(P.t)}</h2><p>${esc(I.how)}</p><ul><li><span>teclado</span>${esc(I.keys)}</li><li><span>móvil</span>${esc(I.touch)}</li></ul><div class="gm-act"><button class="btn main" type="button" data-gm="start">▶ ${P.st === 'tool' ? 'Probar demo' : 'Jugar'}</button><a class="btn" href="proyectos.html#${P.id}" data-gm="info">Ver ficha</a></div></div>`;
  $('[data-gm=start]').focus();
}
function begin(){
  screen.hidden = true; state = 'play'; last = performance.now(); snd(660, .08, 'triangle', .05, 300);
  cv.focus?.();
}
function restart(){ if (!gid) return; api.panel(null); panelFn = null; game = GAMES[gid](api); api.score(0); begin(); }
function pause(on){
  if (state === 'play' && on !== false){
    state = 'pause'; screen.hidden = false;
    screen.innerHTML = `<div class="gm-card sm"><h2>Pausa</h2><div class="gm-act"><button class="btn main" type="button" data-gm="resume">▶ Continuar</button><button class="btn" type="button" data-gm="restart">↻ Reiniciar</button></div></div>`;
    $('[data-gm=resume]').focus();
  } else if (state === 'pause'){ screen.hidden = true; state = 'play'; last = performance.now(); }
}
function end(title, msg, win){
  if (state !== 'play') return;
  state = 'over';
  const b = best.get(gid), rec = score > b;
  if (rec){ best.set(gid, score); $('#gm-best').textContent = score.toLocaleString('es-ES'); }
  win ? [523, 659, 784].forEach((f, i) => setTimeout(() => snd(f, .15, 'triangle', .05), i * 120)) : snd(200, .4, 'sawtooth', .05, -150);
  setTimeout(() => {
    screen.hidden = false;
    screen.innerHTML = `<div class="gm-card sm"><p class="gm-kicker">${win ? 'misión cumplida' : 'fin de la partida'}</p><h2>${esc(title)}</h2><p>${esc(msg)}</p><p class="gm-big">${score.toLocaleString('es-ES')} <small>puntos</small></p>${rec && score > 0 ? '<p class="gm-rec">★ ¡Nuevo récord!</p>' : `<p class="gm-sub">Récord: ${Math.max(b, score).toLocaleString('es-ES')}</p>`}<div class="gm-act"><button class="btn main" type="button" data-gm="restart">↻ Otra partida</button><button class="btn" type="button" data-gm="close">Salir</button></div></div>`;
    $('[data-gm=restart]').focus();
  }, 450);
}
function close(){
  api.panel(null); panelFn = null;
  wrap.hidden = true; document.body.style.overflow = ''; state = 'idle'; game = null; gid = null;
  cancelAnimationFrame(raf);
  for (const k in keys) keys[k] = false;
  if (location.hash.startsWith('#jugar-')) history.replaceState(null, '', location.pathname + location.search);
  lastFocus?.focus?.();
}
function loop(now){
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (game){ if (state === 'play') game.update(dt); game.draw(ctx); }
  raf = requestAnimationFrame(loop);
}

/* ---------- controles ---------- */
function setPad(kind){
  const show = !!kind && coarse;
  pad.hidden = !show; pad.className = 'gm-pad ' + kind;
  if (!show){ pad.innerHTML = ''; return; }
  const b = (k, t, l) => `<button type="button" data-k="${k}" aria-label="${l}">${t}</button>`;
  pad.innerHTML = kind === 'lr' ? b('l', '◀', 'Izquierda') + b('r', '▶', 'Derecha')
    : `<div class="dpad">${b('u', '▲', 'Arriba')}${b('l', '◀', 'Izquierda')}${b('d', '▼', 'Abajo')}${b('r', '▶', 'Derecha')}</div>${kind.includes('+a') ? b('a', '✦', 'Bengala') : ''}`;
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
  if (k){ e.preventDefault(); if (!keys[k]) game?.key?.(k); keys[k] = true; }
  else game?.key?.(e.key);
}, true);
document.addEventListener('keyup', e => { const k = KMAP[e.key]; if (k) keys[k] = false; }, true);

let down = false;
const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
let swipe = null;
cv.addEventListener('pointerdown', e => { if (state !== 'play') return; down = true; cv.setPointerCapture(e.pointerId); const [x, y] = pos(e); swipe = {x, y}; game?.tap?.(x, y); game?.drag?.(x, y, true); });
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
muteBtn.addEventListener('click', () => { muted = !muted; try { localStorage.setItem('nf-mute', muted ? '1' : '0'); } catch (e) {} setMute(); });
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
  let level = 1, lives = 3, pts = 0, grid, nodes, guards, exit, start, p, inv = 0, flash = 0, lvlT = 0, msg = 1.6;
  const free = (c, r) => c >= 0 && r >= 0 && c < C && r < R && !grid[r][c];
  function gen(){
    for (let tries = 0; tries < 200; tries++){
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
      guards = cells.filter(c => c[2] > 6 && !nodes.some(n => n.c === c[0] && n.r === c[1])).slice(0, Math.min(7, 1 + level)).map(c => ({c:c[0], r:c[1], x:c[0], y:c[1], d:DIRS[(Math.random() * 4) | 0], t:Math.random() * .5}));
      p = {c:start[0], r:start[1], x:start[0], y:start[1], cd:0};
      lvlT = 0; msg = 1.6; return;
    }
  }
  gen();
  function step(dx, dy){
    const nc = p.c + dx, nr = p.r + dy;
    if (free(nc, nr)){ p.c = nc; p.r = nr; api.snd(320, .03, 'square', .015); }
  }
  const look = g => { const out = []; let c = g.c, r = g.r; for (let i = 0; i < 4; i++){ c += g.d[0]; r += g.d[1]; if (!free(c, r)) break; out.push([c, r]); } return out; };
  const hud = () => { api.score(pts); api.stat(`nivel ${level} · ${'♥'.repeat(lives)}${'♡'.repeat(3 - lives)} · nodos ${nodes.filter(n => n.got).length}/3`); };
  hud();
  return {
    key(k){ const m = {l:[-1,0], r:[1,0], u:[0,-1], d:[0,1]}[k]; if (m){ step(...m); p.cd = .2; } },
    update(dt){
      lvlT += dt; msg -= dt; inv -= dt; flash -= dt;
      p.cd -= dt;
      if (p.cd <= 0){ const k = api.keys; const m = k.l ? [-1,0] : k.r ? [1,0] : k.u ? [0,-1] : k.d ? [0,1] : null; if (m){ step(...m); p.cd = .13; } }
      p.x += (p.c - p.x) * Math.min(1, dt * 18); p.y += (p.r - p.y) * Math.min(1, dt * 18);
      for (const g of guards){
        g.t -= dt;
        if (g.t <= 0){
          g.t = Math.max(.28, .6 - level * .04);
          if (!free(g.c + g.d[0], g.r + g.d[1]) || Math.random() < .22){
            const opts = DIRS.filter(d => free(g.c + d[0], g.r + d[1]) && !(d[0] === -g.d[0] && d[1] === -g.d[1]));
            g.d = opts.length ? opts[(Math.random() * opts.length) | 0] : [-g.d[0], -g.d[1]];
          }
          if (free(g.c + g.d[0], g.r + g.d[1])){ g.c += g.d[0]; g.r += g.d[1]; }
        }
        g.x += (g.c - g.x) * Math.min(1, dt * 10); g.y += (g.r - g.y) * Math.min(1, dt * 10);
        if (inv <= 0 && ((g.c === p.c && g.r === p.r) || look(g).some(([c, r]) => c === p.c && r === p.r))){
          lives--; inv = 1.4; flash = .4; api.snd(140, .35, 'sawtooth', .05, -60);
          if (lives <= 0){ hud(); return api.over('Te han detectado', `Llegaste al nivel ${level} de la infiltración.`); }
          p.c = start[0]; p.r = start[1];
        }
      }
      for (const n of nodes) if (!n.got && n.c === p.c && n.r === p.r){ n.got = true; pts += 50; api.snd(880, .1, 'triangle', .04, 400); }
      if (nodes.every(n => n.got) && p.c === exit[0] && p.r === exit[1]){
        pts += 100 * level + Math.max(0, Math.round(60 - lvlT) * 3); level++; api.snd(520, .25, 'triangle', .05, 500); gen();
      }
      hud();
    },
    draw(c){
      const W = api.W, H = api.H, s = Math.floor(Math.min(W / C, H / R) * .97), ox = (W - s * C) / 2, oy = (H - s * R) / 2, t = performance.now() / 1000;
      c.fillStyle = '#05070c'; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(54,226,255,.07)'; c.lineWidth = 1;
      for (let i = 0; i <= C; i++){ c.beginPath(); c.moveTo(ox + i * s, oy); c.lineTo(ox + i * s, oy + R * s); c.stroke(); }
      for (let i = 0; i <= R; i++){ c.beginPath(); c.moveTo(ox, oy + i * s); c.lineTo(ox + C * s, oy + i * s); c.stroke(); }
      for (let r = 0; r < R; r++) for (let q = 0; q < C; q++) if (grid[r][q]){
        const x = ox + q * s, y = oy + r * s;
        c.fillStyle = '#121a26'; c.fillRect(x + 1, y + 1, s - 2, s - 2);
        c.fillStyle = '#1c2838'; c.fillRect(x + 1, y + 1, s - 2, s * .18);
        for (let wy = 0; wy < 3; wy++) for (let wx = 0; wx < 3; wx++) if (((q * 7 + r * 13 + wx * 3 + wy * 5) % 5) < 2){ c.fillStyle = ((q + wy) % 3) ? 'rgba(255,90,200,.55)' : 'rgba(54,226,255,.6)'; c.fillRect(x + s * (.2 + wx * .24), y + s * (.32 + wy * .2), s * .1, s * .08); }
      }
      const open = nodes.every(n => n.got), ex = ox + exit[0] * s, ey = oy + exit[1] * s;
      c.strokeStyle = open ? '#41f59b' : '#ff5a1f'; c.lineWidth = 2; glow(c.strokeStyle, open ? 16 : 6);
      c.strokeRect(ex + s * .15, ey + s * .15, s * .7, s * .7); noGlow();
      txt(open ? 'SALIDA' : 'BLOQ.', ex + s / 2, ey + s / 2, Math.max(8, s * .17), open ? '#41f59b' : '#ff5a1f');
      for (const g of guards){
        const cells = look(g);
        c.fillStyle = 'rgba(255,90,31,.16)';
        cells.forEach(([q, r], i) => { c.globalAlpha = 1 - i * .18; c.fillRect(ox + q * s + 1, oy + r * s + 1, s - 2, s - 2); });
        c.globalAlpha = 1;
      }
      for (const n of nodes) if (!n.got){
        const x = ox + (n.c + .5) * s, y = oy + (n.r + .5) * s, k = s * .22;
        c.save(); c.translate(x, y); c.rotate(t * 1.5); glow('#36e2ff', 14); c.fillStyle = '#36e2ff'; c.beginPath(); c.moveTo(0, -k); c.lineTo(k, 0); c.lineTo(0, k); c.lineTo(-k, 0); c.closePath(); c.fill(); noGlow(); c.restore();
      }
      for (const g of guards){
        const x = ox + (g.x + .5) * s, y = oy + (g.y + .5) * s;
        glow('#ff5a1f', 12); c.fillStyle = '#ff5a1f'; c.beginPath(); c.arc(x, y, s * .28, 0, TAU); c.fill(); noGlow();
        c.fillStyle = '#1a0800'; c.beginPath(); c.arc(x + g.d[0] * s * .1, y + g.d[1] * s * .1, s * .1, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(255,174,43,.7)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, s * .38, t * 4, t * 4 + 1.6); c.stroke();
      }
      if (!(inv > 0 && Math.floor(t * 12) % 2)){
        const x = ox + (p.x + .5) * s, y = oy + (p.y + .5) * s, k = s * .3;
        glow('#41f59b', 16); c.fillStyle = '#41f59b'; c.beginPath();
        for (let i = 0; i < 6; i++){ const a = i / 6 * TAU + Math.PI / 6; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
        c.closePath(); c.fill(); noGlow(); c.fillStyle = '#05070c'; c.fillRect(x - k * .35, y - k * .12, k * .7, k * .24);
      }
      if (flash > 0){ c.fillStyle = `rgba(255,40,20,${flash * .6})`; c.fillRect(0, 0, W, H); }
      if (msg > 0){ c.globalAlpha = Math.min(1, msg); txt(`NIVEL ${level}`, W / 2, oy - Math.min(oy / 2, 14) + (oy < 30 ? 40 : 0), Math.max(16, s * .6), '#e4ecf3', 'center', 'Chakra Petch, sans-serif', 700); c.globalAlpha = 1; }
    }
  };
}

/* =================================================================
   2. ABISAL · descenso con luz limitada
   ================================================================= */
function abisal(api){
  const a = rand(0, 9), b = rand(0, 9);
  let depth = 0, speed = 55, hull = 3, battery = 1, flares = 2, flare = 0, inv = 0, items = [], fish = [], snow = [], spawn = 0, bonus = 0;
  const p = {x: api.W / 2, y: api.H * .32, vx:0, vy:0};
  for (let i = 0; i < 70; i++) snow.push({x:Math.random(), y:Math.random(), s:rand(.5, 1.6)});
  const walls = yw => { const W = api.W, gap = Math.max(W * .42, Math.min(W * .86, W * .86 - yw * .00009 * W)), ctr = W / 2 + Math.sin(yw * .003 + a) * (W - gap) * .45 + Math.sin(yw * .011 + b) * W * .04; return [ctr - gap / 2, ctr + gap / 2]; };
  const hit = () => { if (inv > 0) return; hull--; inv = 1.3; api.snd(110, .3, 'sawtooth', .06, -40); if (hull <= 0) api.over('Casco destruido', `Alcanzaste ${Math.floor(depth / 10).toLocaleString('es-ES')} metros de profundidad.`); };
  const light = () => api.U * (1.8 + 4.2 * battery) + flare * api.U * 6;
  return {
    resize(){ p.x = clamp(p.x, 0, api.W); },
    key(k){ if (k === 'a' && flares > 0 && flare < .2){ flares--; flare = 1; api.snd(900, .5, 'sine', .04, -600); } },
    update(dt){
      const U = api.U, W = api.W, H = api.H, k = api.keys, acc = U * 40;
      depth += speed * dt; speed = Math.min(170, 55 + depth * .012);
      p.vx += ((k.r ? 1 : 0) - (k.l ? 1 : 0)) * acc * dt; p.vy += ((k.d ? 1 : 0) - (k.u ? 1 : 0)) * acc * dt;
      p.vx *= Math.pow(.04, dt); p.vy *= Math.pow(.04, dt);
      p.x += p.vx * dt; p.y = clamp(p.y + p.vy * dt, H * .12, H * .78);
      battery = Math.max(0, battery - dt * .032); flare = Math.max(0, flare - dt * .3); inv -= dt;
      const [L, R] = walls(depth + p.y), r = U * .7;
      if (p.x - r < L){ p.x = L + r; p.vx = Math.abs(p.vx) * .5; hit(); }
      if (p.x + r > R){ p.x = R - r; p.vx = -Math.abs(p.vx) * .5; hit(); }
      spawn -= dt;
      if (spawn <= 0){
        spawn = rand(.5, 1.1) * Math.max(.45, 1 - depth / 30000);
        const yw = depth + H + 30, [l, rr] = walls(yw), x = rand(l + U, rr - U), roll = Math.random();
        if (roll < .55) fish.push({x, y:yw, vx:0, vy:0, ph:rand(0, 9), sz:rand(.8, 1.3)});
        else if (roll < .88) items.push({x, y:yw, t:'bat'});
        else items.push({x, y:yw, t:'flare'});
      }
      const lr = light(), sp = U * (2.2 + depth / 9000);
      for (const f of fish){
        const sx = f.x - p.x, sy = (f.y - depth) - p.y, d = Math.hypot(sx, sy);
        if (d < lr * 1.35){ f.vx += (-sx / d) * sp * 3 * dt; f.vy += (-sy / d) * sp * 3 * dt; }
        else { f.vx += Math.sin(performance.now() / 700 + f.ph) * U * dt; }
        const m = Math.hypot(f.vx, f.vy); if (m > sp){ f.vx *= sp / m; f.vy *= sp / m; }
        f.x += f.vx * dt; f.y += f.vy * dt;
        if (d < U * (.75 + .3 * f.sz)){ hit(); f.dead = true; }
      }
      for (const it of items){
        if (Math.hypot(it.x - p.x, it.y - depth - p.y) < U * 1.1){ it.dead = true; if (it.t === 'bat'){ battery = Math.min(1, battery + .42); bonus += 20; api.snd(700, .12, 'triangle', .04, 300); } else { flares = Math.min(5, flares + 1); api.snd(1000, .12, 'triangle', .04, 200); } }
      }
      fish = fish.filter(f => !f.dead && f.y - depth > -80); items = items.filter(i => !i.dead && i.y - depth > -80);
      api.score(Math.floor(depth / 10) + bonus);
      api.stat(`${Math.floor(depth / 10).toLocaleString('es-ES')} m · casco ${'■'.repeat(Math.max(0, hull))}${'□'.repeat(3 - Math.max(0, hull))} · bengalas ${flares}`);
    },
    draw(c){
      const W = api.W, H = api.H, U = api.U, t = performance.now() / 1000, dk = clamp(depth / 25000, 0, 1);
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `hsl(195 70% ${16 - dk * 9}%)`); g.addColorStop(1, `hsl(215 80% ${7 - dk * 4}%)`);
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(180,220,255,.35)';
      for (const s of snow){ const y = ((s.y * H - depth * .3 * s.s) % H + H) % H; c.fillRect(s.x * W, y, s.s * 1.5, s.s * 1.5); }
      c.fillStyle = '#081119'; c.strokeStyle = 'rgba(54,226,255,.35)'; c.lineWidth = 1.5;
      for (const side of [0, 1]){
        c.beginPath(); c.moveTo(side ? W : 0, 0);
        for (let y = 0; y <= H + 12; y += 12){ const w = walls(depth + y); c.lineTo(w[side] + (side ? 1 : -1) * Math.sin((depth + y) * .05) * 3, y); }
        c.lineTo(side ? W : 0, H + 12); c.closePath(); c.fill(); c.stroke();
      }
      for (const it of items){
        const y = it.y - depth;
        if (it.t === 'bat'){ c.fillStyle = '#ffd23a'; rrect(it.x - U * .3, y - U * .45, U * .6, U * .9, 3); c.fill(); c.fillStyle = '#5a4300'; c.fillRect(it.x - U * .15, y - U * .55, U * .3, U * .12); }
        else { c.fillStyle = '#ff5a1f'; c.beginPath(); c.arc(it.x, y, U * .35, 0, TAU); c.fill(); }
      }
      for (const f of fish){
        const y = f.y - depth, z = U * .7 * f.sz, dir = f.vx < 0 ? -1 : 1;
        c.fillStyle = '#132a33'; c.beginPath(); c.ellipse(f.x, y, z * 1.3, z, 0, 0, TAU); c.fill();
        c.beginPath(); c.moveTo(f.x - dir * z * 1.1, y); c.lineTo(f.x - dir * z * 2, y - z * .7); c.lineTo(f.x - dir * z * 2, y + z * .7); c.fill();
        c.fillStyle = '#e8f6ff'; for (let i = -2; i <= 2; i++){ c.beginPath(); c.moveTo(f.x + dir * z * 1.1, y + i * z * .15); c.lineTo(f.x + dir * z * .8, y + i * z * .15 + z * .12); c.lineTo(f.x + dir * z * .8, y + i * z * .15 - z * .12); c.fill(); }
        c.strokeStyle = '#2c5260'; c.beginPath(); c.moveTo(f.x + dir * z * .4, y - z * .9); c.quadraticCurveTo(f.x + dir * z * 1.4, y - z * 2, f.x + dir * z * 1.6, y - z * 1.2); c.stroke();
      }
      const lr = light();
      c.save(); c.translate(p.x, p.y);
      c.fillStyle = 'rgba(255,240,180,.08)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-lr * .5, lr); c.lineTo(lr * .5, lr); c.closePath(); c.fill();
      if (!(inv > 0 && Math.floor(t * 12) % 2)){
        c.fillStyle = '#ffcf3d'; c.beginPath(); c.ellipse(0, 0, U * .95, U * .6, 0, 0, TAU); c.fill();
        c.fillStyle = '#d99a00'; c.fillRect(-U * .3, -U * .9, U * .6, U * .35);
        c.fillStyle = '#0b2533'; c.beginPath(); c.arc(U * .25, 0, U * .28, 0, TAU); c.fill();
        c.strokeStyle = '#fff3c4'; c.lineWidth = 2; c.stroke();
        c.fillStyle = '#aa7a00'; c.fillRect(-U * 1.25, -U * .15, U * .35, U * .3);
      }
      c.restore();
      const dg = c.createRadialGradient(p.x, p.y + lr * .3, lr * .25, p.x, p.y + lr * .3, lr * 1.25);
      dg.addColorStop(0, 'rgba(1,4,8,0)'); dg.addColorStop(1, `rgba(1,4,8,${.93 + dk * .05})`);
      c.fillStyle = dg; c.fillRect(0, 0, W, H);
      for (const f of fish){ const y = f.y - depth, z = U * .7 * f.sz, dir = f.vx < 0 ? -1 : 1; glow('#7dffef', 14); c.fillStyle = '#b8fff5'; c.beginPath(); c.arc(f.x + dir * z * 1.6, y - z * 1.2, U * .14 + Math.sin(t * 6 + f.ph) * U * .04, 0, TAU); c.fill(); noGlow(); }
      for (const it of items){ c.globalAlpha = .55; glow(it.t === 'bat' ? '#ffd23a' : '#ff5a1f', 12); c.fillStyle = it.t === 'bat' ? '#ffd23a' : '#ff5a1f'; c.beginPath(); c.arc(it.x, it.y - depth, U * .12, 0, TAU); c.fill(); noGlow(); c.globalAlpha = 1; }
      const bw = Math.min(160, W * .35);
      c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(14, 14, bw, 8);
      c.fillStyle = battery > .25 ? '#ffd23a' : '#ff5a1f'; c.fillRect(14, 14, bw * battery, 8);
      txt('batería del foco', 14, 34, 11, '#8d9cab', 'left');
      txt(`${Math.floor(depth / 10).toLocaleString('es-ES')} m`, W - 14, 20, 15, '#36e2ff', 'right', 'JetBrains Mono, monospace', 700);
    }
  };
}

/* =================================================================
   3. FERRUM · defensa de torres en un mapa de 20x20
   Cuatro torres (arqueros, cañón, mortero, mago) con rango radial,
   niveles por experiencia y un árbol de habilidades de dos ramas.
   ================================================================= */
function ferrum(api){
  const N = 20, MAXL = 7, WAVES = 20;
  const TT = {
    arq:{n:'Torre de arqueros', s:'Arqueros', cost:50, col:'#8be06f', rng:3.6, rate:1.7, dmg:6, kind:'arrow', desc:'Rápida y precisa, un objetivo.',
      tree:[{n:'Puntería', s:[['Flechas templadas','+25 % de daño'],['Ojo de halcón','20 % de crítico (x2)'],['Doble disparo','Dispara a 2 objetivos']]},
            {n:'Cadencia', s:[['Cuerdas tensas','+30 % de cadencia'],['Atalaya','+1,2 de alcance'],['Lluvia de flechas','Cada 5 s, flechas en área']]}]},
    can:{n:'Cañón', s:'Cañón', cost:80, col:'#aab6c2', rng:3.2, rate:.6, dmg:18, splash:.9, kind:'ball', desc:'Daño en área pequeña.',
      tree:[{n:'Calibre', s:[['Pólvora negra','+30 % de daño'],['Carga expansiva','+50 % de radio'],['Metralla','Aturde 0,6 s']]},
            {n:'Ingeniería', s:[['Recarga rápida','+30 % de cadencia'],['Cañón largo','+1 de alcance'],['Doble cañón','Dos proyectiles por disparo']]}]},
    mor:{n:'Mortero', s:'Mortero', cost:110, col:'#ffb84a', rng:6.5, min:1.6, rate:.32, dmg:30, splash:1.5, kind:'shell', desc:'Largo alcance, gran explosión. No dispara de cerca.',
      tree:[{n:'Carga pesada', s:[['Proyectil denso','+35 % de daño'],['Onda de choque','+40 % de radio'],['Incendiario','Deja fuego durante 3 s']]},
            {n:'Artillería', s:[['Tubo reforzado','+2 de alcance'],['Servidores veteranos','+35 % de cadencia'],['Bombardeo','3 proyectiles dispersos']]}]},
    mag:{n:'Torre del mago', s:'Mago', cost:100, col:'#c08bff', rng:3.6, rate:1, dmg:9, slow:.35, slowT:1.5, kind:'bolt', desc:'Ignora armadura y ralentiza.',
      tree:[{n:'Escarcha', s:[['Frío intenso','Ralentiza un 55 %'],['Invierno largo','+1 s de ralentización'],['Congelación','20 % de congelar 1,5 s']]},
            {n:'Arcano', s:[['Foco arcano','+35 % de daño'],['Cadena','Salta a 2 enemigos más'],['Tormenta','Salta a 4 y +1 de alcance']]}]}
  };
  const ORDER = ['arq','can','mor','mag'];
  const ET = {
    sol:{n:'Soldado', hp:1, sp:1, col:'#c9ced6', r:.3, gold:6, arm:0},
    cor:{n:'Corredor', hp:.55, sp:1.8, col:'#ffd23a', r:.24, gold:5, arm:0},
    gol:{n:'Gólem', hp:3.2, sp:.6, col:'#6f7885', r:.4, gold:14, arm:.35},
    jef:{n:'Señor de hierro', hp:16, sp:.5, col:'#ff5a1f', r:.5, gold:70, arm:.25}
  };
  const WP = [[-1,2],[6,2],[6,8],[2,8],[2,14],[9,14],[9,4],[14,4],[14,11],[16,11],[16,17],[18,17]].map(([x, y]) => [x + .5, y + .5]);
  const SEG = []; let LEN = 0;
  for (let i = 0; i < WP.length - 1; i++){ const [x1, y1] = WP[i], [x2, y2] = WP[i + 1], l = Math.hypot(x2 - x1, y2 - y1); SEG.push({x1, y1, x2, y2, l, s:LEN}); LEN += l; }
  const block = Array.from({length:N}, () => Array(N).fill(0));
  SEG.forEach(g => { const steps = Math.ceil(g.l * 2); for (let i = 0; i <= steps; i++){ const x = Math.floor(g.x1 + (g.x2 - g.x1) * i / steps), y = Math.floor(g.y1 + (g.y2 - g.y1) * i / steps); if (x >= 0 && y >= 0 && x < N && y < N) block[y][x] = 1; } });
  for (let y = 15; y < 20; y++) for (let x = 18; x < 20; x++) block[y][x] = 2;
  const posAt = d => { d = clamp(d, 0, LEN); const g = SEG.find(g => d <= g.s + g.l) || SEG[SEG.length - 1], k = (d - g.s) / g.l; return [g.x1 + (g.x2 - g.x1) * k, g.y1 + (g.y2 - g.y1) * k]; };
  const deco = []; { const r = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(77); for (let i = 0; i < 70; i++){ const x = (r() * N) | 0, y = (r() * N) | 0; if (!block[y][x]) deco.push([x + r(), y + r(), r()]); } }

  let gold = 220, lives = 20, wave = 0, kills = 0, active = false, queue = [], qT = 0, next = 14, speed = 1, build = 'arq', sel = null, hov = null;
  let towers = [], foes = [], shots = [], fx = [], zones = [], floats = [], uiT = 0, rainT = 0;
  const need = l => Math.round(70 * Math.pow(l, 1.6));
  const pts = t => (t.lvl - 1) - t.sk[0] - t.sk[1];
  const has = (t, b, i) => t.sk[b] > i;

  function st(t){
    const b = TT[t.k], o = {dmg:b.dmg * (1 + .12 * (t.lvl - 1)), rate:b.rate * (1 + .04 * (t.lvl - 1)), rng:b.rng, min:b.min || 0, splash:b.splash || 0, crit:0, multi:1, stun:0, fire:0, barrage:1, slow:b.slow || 0, slowT:b.slowT || 0, freeze:0, chain:0, rain:0, dbl:0};
    if (t.k === 'arq'){ if (has(t,0,0)) o.dmg *= 1.25; if (has(t,0,1)) o.crit = .2; if (has(t,0,2)) o.multi = 2; if (has(t,1,0)) o.rate *= 1.3; if (has(t,1,1)) o.rng += 1.2; if (has(t,1,2)) o.rain = 1; }
    if (t.k === 'can'){ if (has(t,0,0)) o.dmg *= 1.3; if (has(t,0,1)) o.splash *= 1.5; if (has(t,0,2)) o.stun = .6; if (has(t,1,0)) o.rate *= 1.3; if (has(t,1,1)) o.rng += 1; if (has(t,1,2)) o.dbl = 1; }
    if (t.k === 'mor'){ if (has(t,0,0)) o.dmg *= 1.35; if (has(t,0,1)) o.splash *= 1.4; if (has(t,0,2)) o.fire = 1; if (has(t,1,0)) o.rng += 2; if (has(t,1,1)) o.rate *= 1.35; if (has(t,1,2)) o.barrage = 3; }
    if (t.k === 'mag'){ if (has(t,0,0)) o.slow = .55; if (has(t,0,1)) o.slowT += 1; if (has(t,0,2)) o.freeze = .2; if (has(t,1,0)) o.dmg *= 1.35; if (has(t,1,1)) o.chain = 2; if (has(t,1,2)){ o.chain = 4; o.rng += 1; } }
    return o;
  }

  /* ---------- interfaz: barra de torres y panel ---------- */
  const icon = k => ({arq:'➶', can:'●', mor:'◓', mag:'✧'}[k]);
  function bar(){
    api.tools(ORDER.map((k, i) => `<button type="button" class="chip tw" data-b="${k}" aria-pressed="${build === k}" title="${TT[k].desc}"><span style="color:${TT[k].col}">${icon(k)}</span> ${TT[k].s} <em>${TT[k].cost}</em></button>`).join('') +
      `<button type="button" class="chip" data-wave>${active ? `oleada ${wave} en curso` : `▶ Lanzar oleada ${wave + 1}`}</button><button type="button" class="chip" data-speed aria-pressed="${speed === 2}">velocidad x${speed}</button>`,
      e => { const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.b){ build = b.dataset.b; sel = null; panel(); bar(); api.snd(600, .04, 'triangle', .03); }
        if ('wave' in b.dataset) startWave(true);
        if ('speed' in b.dataset){ speed = speed === 1 ? 2 : 1; bar(); } });
  }
  function afford(){ api.toolsEl.querySelectorAll('[data-b]').forEach(b => b.classList.toggle('poor', gold < TT[b.dataset.b].cost)); }
  const fmt = v => (Math.round(v * 10) / 10).toLocaleString('es-ES');
  function panel(){
    const wide = api.W >= 900;
    if (!sel){
      if (!wide){ api.panel(null); return; }
      const nx = comp(wave + 1);
      api.panel(`<div class="tp"><h3>Defensa de Ferrum</h3><p class="tp-sub">Oleada ${wave}/${WAVES} · vidas ${lives}</p>
        <p>Elige una torre abajo y toca una casilla libre para construirla. Toca una torre para ver su nivel, sus estadísticas y su árbol de habilidades.</p>
        <h4>Torres</h4>${ORDER.map(k => `<div class="tp-row"><b style="color:${TT[k].col}">${icon(k)} ${TT[k].s}</b><span>${TT[k].cost} oro</span></div><p class="tp-d">${TT[k].desc}</p>`).join('')}
        <h4>Próxima oleada</h4><p class="tp-d">${nx.map(([k, n]) => `${n} × ${ET[k].n}`).join(' · ')}</p>
        <p class="tp-d">Los gólems tienen armadura: el mago la ignora. Las torres ganan experiencia con el daño que hacen y cada nivel da 1 punto de habilidad.</p></div>`);
      return;
    }
    const t = sel, b = TT[t.k], s = st(t), p = pts(t), trainCost = Math.round(b.cost * .5 * t.lvl), sell = Math.round(t.spent * .7);
    const node = (bi, i) => { const owned = t.sk[bi] > i, avail = !owned && t.sk[bi] === i && p > 0, [nm, ds] = b.tree[bi].s[i];
      return `<button type="button" class="sk ${owned ? 'own' : avail ? 'av' : 'lock'}" data-sk="${bi}" ${avail ? '' : 'disabled'}><b>${nm}</b><span>${ds}</span></button>`; };
    const extra = t.k === 'arq' ? (s.crit ? `crítico ${s.crit * 100} %` : 'un objetivo') : t.k === 'can' ? `radio ${fmt(s.splash)}` : t.k === 'mor' ? `radio ${fmt(s.splash)} · mín. ${fmt(s.min)}` : `ralentiza ${Math.round(s.slow * 100)} %`;
    api.panel(`<div class="tp"><div class="tp-h"><h3 style="color:${b.col}">${icon(t.k)} ${b.n}</h3><button type="button" class="tp-x" data-desel aria-label="Cerrar">×</button></div>
      <p class="tp-sub">Nivel <b>${t.lvl}</b>${t.lvl >= MAXL ? ' (máximo)' : ''} · ${t.kills} bajas · ${Math.round(t.dealt).toLocaleString('es-ES')} de daño</p>
      <div class="tp-xp"><i id="tp-xpb" style="width:${t.lvl >= MAXL ? 100 : Math.min(100, t.xp / need(t.lvl) * 100)}%"></i></div>
      <p class="tp-d" id="tp-xpt">${t.lvl >= MAXL ? 'Experiencia al máximo' : `Experiencia ${Math.floor(t.xp)} / ${need(t.lvl)}`}</p>
      <div class="tp-st"><span>daño<b>${fmt(s.dmg)}</b></span><span>disparos/s<b>${fmt(s.rate)}</b></span><span>alcance<b>${fmt(s.rng)}</b></span><span>especial<b>${extra}</b></span></div>
      <h4>Árbol de habilidades <em class="${p ? 'tp-p' : ''}">${p} ${p === 1 ? 'punto' : 'puntos'}</em></h4>
      <div class="tree">${[0, 1].map(bi => `<div class="br"><p>${b.tree[bi].n}</p>${[0, 1, 2].map(i => node(bi, i)).join('<i class="ln"></i>')}</div>`).join('')}</div>
      <div class="tp-act"><button type="button" class="btn sm main" data-train ${t.lvl >= MAXL || gold < trainCost ? 'disabled' : ''}>Entrenar +1 nivel · ${trainCost}</button><button type="button" class="btn sm" data-sell>Vender · +${sell}</button></div></div>`);
  }
  function onPanel(e){
    const b = e.target.closest('button'); if (!b || !sel) return;
    if ('desel' in b.dataset){ sel = null; panel(); return; }
    if ('sk' in b.dataset){ const bi = +b.dataset.sk; if (pts(sel) > 0 && sel.sk[bi] < 3){ sel.sk[bi]++; api.snd(980, .15, 'triangle', .04, 300); floats.push({x:sel.x + .5, y:sel.y, t:'¡Habilidad!', c:'#41f59b', l:1}); panel(); } }
    if ('train' in b.dataset){ const c = Math.round(TT[sel.k].cost * .5 * sel.lvl); if (gold >= c && sel.lvl < MAXL){ gold -= c; sel.spent += c; levelUp(sel); sel.xp = 0; panel(); } }
    if ('sell' in b.dataset){ gold += Math.round(sel.spent * .7); towers = towers.filter(t => t !== sel); api.snd(300, .12, 'triangle', .03, -100); sel = null; panel(); }
  }
  api.panelClick(onPanel);

  /* ---------- oleadas ---------- */
  function comp(w){
    const n = 7 + w * 2, out = [['sol', n]];
    if (w >= 3) out.push(['cor', Math.floor(w * 1.2)]);
    if (w >= 5) out.push(['gol', Math.floor((w - 3) * .8)]);
    if (w % 5 === 0) out.push(['jef', w / 5]);
    return out;
  }
  function startWave(early){
    if (active || wave >= WAVES) return;
    if (early && next > 0){ const bonus = Math.round(next * 3); gold += bonus; floats.push({x:2, y:1.5, t:`+${bonus} oro por adelantar`, c:'#ffae2b', l:1.6}); }
    wave++; active = true; next = 0;
    queue = []; comp(wave).forEach(([k, n]) => { for (let i = 0; i < n; i++) queue.push(k); });
    queue.sort(() => Math.random() - .5); if (wave % 5 === 0){ queue = queue.filter(k => k !== 'jef'); for (let i = 0; i < wave / 5; i++) queue.push('jef'); }
    qT = 0; api.snd(220, .5, 'sawtooth', .04, 160); bar(); if (!sel) panel();
  }

  /* ---------- combate ---------- */
  function levelUp(t){ if (t.lvl >= MAXL) return; t.lvl++; api.snd(740, .2, 'triangle', .05, 500); floats.push({x:t.x + .5, y:t.y, t:`Nivel ${t.lvl}`, c:'#ffd23a', l:1.2}); if (sel === t) panel(); }
  function gainXp(t, v){ if (t.lvl >= MAXL) return; t.xp += v; while (t.lvl < MAXL && t.xp >= need(t.lvl)){ t.xp -= need(t.lvl); levelUp(t); } }
  function hurt(e, d, t, magic){
    if (e.dead) return;
    const a = magic ? d : d * (1 - ET[e.k].arm), dealt = Math.min(e.hp, a);
    e.hp -= a; e.hit = .12; if (t){ t.dealt += dealt; gainXp(t, dealt); }
    if (e.hp <= 0){ e.dead = true; kills++; gold += ET[e.k].gold; if (t){ t.kills++; gainXp(t, ET[e.k].gold * 3); }
      for (let i = 0; i < 8; i++) fx.push({x:e.x, y:e.y, vx:rand(-2, 2), vy:rand(-2.5, .5), l:.5, c:ET[e.k].col}); api.snd(260, .08, 'triangle', .03, -120); }
  }
  const inRange = (t, s) => foes.filter(e => !e.dead && Math.hypot(e.x - t.x - .5, e.y - t.y - .5) <= s.rng && Math.hypot(e.x - t.x - .5, e.y - t.y - .5) >= s.min).sort((a, b) => b.d - a.d);
  function splash(x, y, r, d, t, o){
    fx.push({x, y, ring:r, l:.35});
    for (const e of foes) if (!e.dead && Math.hypot(e.x - x, e.y - y) <= r + ET[e.k].r * .5){ hurt(e, d, t); if (o?.stun) e.stun = Math.max(e.stun, o.stun); }
    if (o?.fire) zones.push({x, y, r:r * .8, t:3, dps:d * .35, src:t});
  }
  function fire(t, s, ts){
    const cx = t.x + .5, cy = t.y + .5, e = ts[0];
    t.ang = Math.atan2(e.y - cy, e.x - cx);
    if (t.k === 'arq'){ ts.slice(0, s.multi).forEach(e => { const c = Math.random() < s.crit; shots.push({k:'arrow', x:cx, y:cy, e, d:s.dmg * (c ? 2 : 1), t, sp:15, crit:c}); }); api.snd(1100, .03, 'square', .01); }
    if (t.k === 'can'){ for (let i = 0; i <= s.dbl; i++){ const [px, py] = posAt(e.d + ET[e.k].sp * e.spd * (.35 + i * .15)); shots.push({k:'ball', x:cx, y:cy, tx:px, ty:py, d:s.dmg, t, sp:9, r:s.splash, stun:s.stun}); } api.snd(140, .1, 'square', .04, -60); }
    if (t.k === 'mor'){ for (let i = 0; i < s.barrage; i++){ const [px, py] = posAt(e.d + ET[e.k].sp * e.spd * 1.2 + (i ? rand(-1.2, 1.2) : 0)); shots.push({k:'shell', sx:cx, sy:cy, tx:px + (i ? rand(-.6, .6) : 0), ty:py + (i ? rand(-.6, .6) : 0), T:1.2, u:0, d:s.dmg, t, r:s.splash, fire:s.fire}); } api.snd(90, .18, 'sine', .06, -30); }
    if (t.k === 'mag'){
      const hitList = [e]; let cur = e;
      for (let i = 0; i < s.chain; i++){ const n = foes.filter(f => !f.dead && !hitList.includes(f) && Math.hypot(f.x - cur.x, f.y - cur.y) < 2.2).sort((a, b) => Math.hypot(a.x - cur.x, a.y - cur.y) - Math.hypot(b.x - cur.x, b.y - cur.y))[0]; if (!n) break; hitList.push(n); cur = n; }
      const pts2 = [[cx, cy - .3], ...hitList.map(f => [f.x, f.y])];
      fx.push({bolt:pts2, l:.18});
      hitList.forEach((f, i) => { hurt(f, s.dmg * (i ? .7 : 1), t, true); f.slow = Math.max(f.slow, s.slow); f.slowT = Math.max(f.slowT, s.slowT); if (s.freeze && Math.random() < s.freeze) f.stun = Math.max(f.stun, 1.5); });
      api.snd(1500, .06, 'sawtooth', .015, -900);
    }
  }

  /* ---------- entrada ---------- */
  const lay = () => { const W = api.W, H = api.H, side = W >= 900 ? 340 : 0, s = Math.max(10, Math.floor(Math.min((W - side - 20) / N, (H - 20) / N))); return {s, side, ox:Math.floor((W - side - s * N) / 2), oy:W < H ? 8 : Math.floor((H - s * N) / 2)}; };
  const cellAt = (x, y) => { const {s, ox, oy} = lay(), c = Math.floor((x - ox) / s), r = Math.floor((y - oy) / s); return c >= 0 && r >= 0 && c < N && r < N ? [c, r] : null; };
  const placePanel = () => { const {s, oy} = lay(); api.panelTop(api.W >= 900 ? null : Math.min(oy + s * N + 6, api.H * .42)); };
  bar(); panel(); placePanel();

  return {
    resize(){ placePanel(); panel(); },
    hover(x, y){ hov = cellAt(x, y); },
    tap(x, y){
      const g = cellAt(x, y); if (!g) return;
      const [c, r] = g, t = towers.find(t => t.x === c && t.y === r);
      if (t){ sel = t; panel(); api.snd(700, .04, 'triangle', .02); return; }
      if (sel){ sel = null; panel(); return; }
      if (block[r][c]){ api.snd(160, .08, 'square', .02); return; }
      if (gold < TT[build].cost){ floats.push({x:c + .5, y:r, t:'Falta oro', c:'#ff5a1f', l:1}); api.snd(150, .12, 'square', .03); return; }
      gold -= TT[build].cost;
      towers.push({k:build, x:c, y:r, lvl:1, xp:0, sk:[0, 0], cd:0, ang:-Math.PI / 2, kills:0, dealt:0, spent:TT[build].cost, rain:5});
      api.snd(420, .12, 'triangle', .05, 200); fx.push({x:c + .5, y:r + .5, ring:.8, l:.3});
    },
    key(k){ const i = '1234'.indexOf(k); if (i >= 0){ build = ORDER[i]; sel = null; bar(); panel(); } if (k === 'a') startWave(true); },
    update(dt0){
      const dt = dt0 * speed;
      if (!active && wave < WAVES){ next -= dt; if (next <= 0) startWave(false); }
      if (active && queue.length){ qT -= dt; if (qT <= 0){ const k = queue.shift(), hp = 24 * Math.pow(1.16, wave - 1) * ET[k].hp; foes.push({k, d:0, x:WP[0][0], y:WP[0][1], hp, max:hp, spd:1.3, slow:0, slowT:0, stun:0, hit:0, fire:0}); qT = k === 'cor' ? .35 : k === 'jef' ? 1.6 : .7; } }
      for (const e of foes){
        if (e.dead) continue;
        e.hit -= dt; e.slowT -= dt; if (e.slowT <= 0) e.slow = 0;
        if (e.stun > 0) e.stun -= dt; else e.d += ET[e.k].sp * e.spd * (1 - e.slow) * dt;
        [e.x, e.y] = posAt(e.d);
        if (e.d >= LEN){ e.dead = true; lives -= e.k === 'jef' ? 5 : 1; api.snd(80, .4, 'sawtooth', .06, -30); floats.push({x:18.5, y:16, t:'-' + (e.k === 'jef' ? 5 : 1), c:'#ff5a1f', l:1});
          if (lives <= 0){ lives = 0; api.score(kills * 10 + (wave - 1) * 100); return api.over('Ferrum ha caído', `Resististe ${wave - 1} oleadas completas y derrotaste ${kills} enemigos.`); } }
      }
      for (const t of towers){
        const s = st(t); t.cd -= dt;
        if (t.cd <= 0){ const ts = inRange(t, s); if (ts.length){ fire(t, s, ts); t.cd = 1 / s.rate; } }
        if (s.rain){ t.rain -= dt; if (t.rain <= 0){ const ts = inRange(t, s); if (ts.length){ t.rain = 5; const e = ts[0]; for (let i = 0; i < 14; i++) fx.push({x:e.x + rand(-1, 1), y:e.y - 2 + rand(-1, 0), vx:0, vy:9, l:.25, c:'#8be06f'}); setTimeout(() => splash(e.x, e.y, 1.2, s.dmg * 2.5, t), 220); } } }
      }
      for (const p of shots){
        if (p.k === 'arrow'){ if (p.e.dead){ p.dead = true; continue; } const dx = p.e.x - p.x, dy = p.e.y - p.y, d = Math.hypot(dx, dy); if (d < .25){ hurt(p.e, p.d, p.t); if (p.crit) floats.push({x:p.e.x, y:p.e.y - .3, t:'¡Crítico!', c:'#ffd23a', l:.6}); p.dead = true; } else { p.x += dx / d * p.sp * dt; p.y += dy / d * p.sp * dt; p.a = Math.atan2(dy, dx); } }
        if (p.k === 'ball'){ const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy); if (d < .2){ splash(p.tx, p.ty, p.r, p.d, p.t, {stun:p.stun}); p.dead = true; api.snd(110, .12, 'square', .03, -40); } else { p.x += dx / d * p.sp * dt; p.y += dy / d * p.sp * dt; } }
        if (p.k === 'shell'){ p.u += dt / p.T; if (p.u >= 1){ splash(p.tx, p.ty, p.r, p.d, p.t, {fire:p.fire}); p.dead = true; api.snd(70, .3, 'sawtooth', .05, -20); } }
      }
      for (const z of zones){ z.t -= dt; for (const e of foes) if (!e.dead && Math.hypot(e.x - z.x, e.y - z.y) < z.r) hurt(e, z.dps * dt, z.src); }
      fx.forEach(f => { f.l -= dt; if (f.vx !== undefined){ f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 6 * dt; } });
      floats.forEach(f => { f.l -= dt0; f.y -= dt0 * .8; });
      foes = foes.filter(e => !e.dead); shots = shots.filter(p => !p.dead); fx = fx.filter(f => f.l > 0); zones = zones.filter(z => z.t > 0); floats = floats.filter(f => f.l > 0);
      if (active && !queue.length && !foes.length){
        active = false; const bonus = 20 + wave * 6; gold += bonus; floats.push({x:10, y:9.5, t:`Oleada ${wave} superada · +${bonus} oro`, c:'#41f59b', l:2});
        if (wave >= WAVES){ api.score(kills * 10 + wave * 100 + lives * 50); return api.over('¡Ferrum resiste!', `Superaste las ${WAVES} oleadas con ${lives} vidas y ${towers.length} torres en pie.`, true); }
        next = 14; bar(); if (!sel) panel();
      }
      uiT -= dt0;
      if (uiT <= 0){ uiT = .25; afford();
        if (sel){ const xb = api.panelEl.querySelector('#tp-xpb'), xt = api.panelEl.querySelector('#tp-xpt'); if (xb && sel.lvl < MAXL){ xb.style.width = Math.min(100, sel.xp / need(sel.lvl) * 100) + '%'; xt.textContent = `Experiencia ${Math.floor(sel.xp)} / ${need(sel.lvl)}`; }
          const tr = api.panelEl.querySelector('[data-train]'); if (tr) tr.disabled = sel.lvl >= MAXL || gold < Math.round(TT[sel.k].cost * .5 * sel.lvl); } }
      api.score(kills * 10 + Math.max(0, wave - 1) * 100);
      api.stat(`oro ${Math.floor(gold)} · vidas ${lives} · oleada ${wave}/${WAVES}${!active && wave < WAVES ? ` · próxima ${Math.ceil(next)} s` : ''}`);
    },
    draw(c){
      const W = api.W, H = api.H, {s, ox, oy} = lay(), T = performance.now() / 1000;
      const P = (x, y) => [ox + x * s, oy + y * s];
      c.fillStyle = '#0d0805'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#1a1209'; c.fillRect(ox, oy, s * N, s * N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!block[y][x] && (x + y) % 2){ c.fillStyle = '#1e150b'; c.fillRect(ox + x * s, oy + y * s, s, s); }
      c.fillStyle = 'rgba(120,150,70,.35)'; for (const [x, y, k] of deco){ const [px, py] = P(x, y); c.fillRect(px, py, Math.max(1, s * .08), Math.max(2, s * (.15 + k * .15))); }
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.strokeStyle = '#3a2a1a'; c.lineWidth = s * .98; c.beginPath(); WP.forEach(([x, y], i) => { const [px, py] = P(x, y); i ? c.lineTo(px, py) : c.moveTo(px, py); }); c.stroke();
      c.strokeStyle = '#4a3622'; c.lineWidth = s * .62; c.stroke();
      c.strokeStyle = 'rgba(255,174,43,.12)'; c.lineWidth = 1; c.setLineDash([s * .2, s * .4]); c.lineDashOffset = -T * s; c.stroke(); c.setLineDash([]);
      c.strokeStyle = 'rgba(255,255,255,.035)'; c.lineWidth = 1;
      for (let i = 0; i <= N; i++){ c.beginPath(); c.moveTo(ox + i * s, oy); c.lineTo(ox + i * s, oy + N * s); c.stroke(); c.beginPath(); c.moveTo(ox, oy + i * s); c.lineTo(ox + N * s, oy + i * s); c.stroke(); }
      const [kx, ky] = P(18, 15);
      c.fillStyle = '#3d2b1d'; c.fillRect(kx, ky, s * 2, s * 5);
      c.fillStyle = '#5a4330'; for (let i = 0; i < 4; i++) c.fillRect(kx + i * s * .55, ky - s * .3, s * .35, s * .35);
      c.strokeStyle = '#ff5a1f'; c.lineWidth = 2; c.strokeRect(kx, ky, s * 2, s * 5);
      c.fillStyle = '#ff5a1f'; c.fillRect(kx + s, ky - s * 1.3, 2, s); c.beginPath(); c.moveTo(kx + s + 2, ky - s * 1.3); c.lineTo(kx + s * 1.7, ky - s * 1.05 + Math.sin(T * 4) * 2); c.lineTo(kx + s + 2, ky - s * .8); c.fill();
      txt(String(lives), kx + s, ky + s * 3.4, Math.max(10, s * .7), '#ffae2b', 'center', 'Chakra Petch, sans-serif', 700);
      for (const z of zones){ const [px, py] = P(z.x, z.y); c.fillStyle = `rgba(255,90,31,${.15 + .1 * Math.sin(T * 12)})`; c.beginPath(); c.arc(px, py, z.r * s, 0, TAU); c.fill(); }
      if (sel){ const ss = st(sel), [px, py] = P(sel.x + .5, sel.y + .5); c.fillStyle = 'rgba(54,226,255,.07)'; c.strokeStyle = 'rgba(54,226,255,.6)'; c.lineWidth = 1.5; c.beginPath(); c.arc(px, py, ss.rng * s, 0, TAU); c.fill(); c.stroke(); if (ss.min){ c.beginPath(); c.arc(px, py, ss.min * s, 0, TAU); c.stroke(); } }
      else if (hov && !block[hov[1]][hov[0]] && !towers.some(t => t.x === hov[0] && t.y === hov[1])){
        const [px, py] = P(hov[0] + .5, hov[1] + .5), ok = gold >= TT[build].cost;
        c.fillStyle = ok ? 'rgba(65,245,155,.06)' : 'rgba(255,90,31,.06)'; c.strokeStyle = ok ? 'rgba(65,245,155,.5)' : 'rgba(255,90,31,.5)'; c.lineWidth = 1.2;
        c.beginPath(); c.arc(px, py, TT[build].rng * s, 0, TAU); c.fill(); c.stroke();
        c.strokeRect(ox + hov[0] * s + 1, oy + hov[1] * s + 1, s - 2, s - 2);
      }
      for (const t of towers){
        const [x, y] = P(t.x, t.y), b = TT[t.k], m = s * .08, cx = x + s / 2, cy = y + s / 2;
        c.fillStyle = '#4b3d33'; c.fillRect(x + m, y + m, s - m * 2, s - m * 2);
        c.fillStyle = '#5e4e42'; c.fillRect(x + m, y + m, s - m * 2, s * .18);
        c.save(); c.translate(cx, cy);
        if (t.k === 'arq'){ c.fillStyle = b.col; c.beginPath(); c.moveTo(0, -s * .38); c.lineTo(s * .32, -s * .05); c.lineTo(-s * .32, -s * .05); c.fill(); c.rotate(t.ang); c.strokeStyle = '#e8d5b0'; c.lineWidth = Math.max(1, s * .06); c.beginPath(); c.arc(0, s * .08, s * .18, -1.2, 1.2); c.stroke(); }
        if (t.k === 'can'){ c.rotate(t.ang); c.fillStyle = '#2b3138'; c.fillRect(0, -s * .1, s * .42, s * .2); c.fillStyle = b.col; c.beginPath(); c.arc(0, 0, s * .22, 0, TAU); c.fill(); }
        if (t.k === 'mor'){ c.fillStyle = '#2b2218'; c.beginPath(); c.arc(0, s * .05, s * .3, 0, TAU); c.fill(); c.fillStyle = b.col; c.beginPath(); c.ellipse(0, 0, s * .2, s * .14, 0, 0, TAU); c.fill(); c.fillStyle = '#140c05'; c.beginPath(); c.ellipse(0, -s * .02, s * .1, s * .07, 0, 0, TAU); c.fill(); }
        if (t.k === 'mag'){ c.fillStyle = '#3b2a55'; c.beginPath(); c.moveTo(0, -s * .42); c.lineTo(s * .22, s * .1); c.lineTo(-s * .22, s * .1); c.fill(); glow(b.col, 12); c.fillStyle = b.col; c.beginPath(); c.arc(0, -s * .12 + Math.sin(T * 3 + t.x) * s * .04, s * .11, 0, TAU); c.fill(); noGlow(); }
        c.restore();
        for (let i = 0; i < t.lvl - 1; i++){ c.fillStyle = '#ffd23a'; c.fillRect(x + m + i * s * .13, y + s - m - s * .1, s * .09, s * .09); }
        if (pts(t) > 0){ c.fillStyle = '#41f59b'; c.beginPath(); c.arc(x + s - m * 1.5, y + m * 1.5, Math.max(2.5, s * .1), 0, TAU); c.fill(); }
        if (t === sel){ c.strokeStyle = '#36e2ff'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, s - 2, s - 2); }
      }
      for (const e of foes){
        const [x, y] = P(e.x, e.y), E = ET[e.k], r = E.r * s, bob = Math.sin(T * 10 + e.d * 3) * s * .04;
        c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y + r * .8, r, r * .35, 0, 0, TAU); c.fill();
        c.fillStyle = e.hit > 0 ? '#ffffff' : e.stun > 0 ? '#9fdcff' : E.col; c.beginPath(); c.arc(x, y + bob, r, 0, TAU); c.fill();
        if (E.arm){ c.strokeStyle = '#2a2f36'; c.lineWidth = Math.max(1, s * .07); c.stroke(); }
        if (e.slow){ c.strokeStyle = '#7fd8ff'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y + bob, r + 2, 0, TAU); c.stroke(); }
        c.fillStyle = '#ff5a1f'; c.fillRect(x - r * .45, y + bob - r * .2, r * .3, r * .22); c.fillRect(x + r * .15, y + bob - r * .2, r * .3, r * .22);
        if (e.hp < e.max){ c.fillStyle = '#300'; c.fillRect(x - s * .4, y - r - s * .22, s * .8, Math.max(2, s * .09)); c.fillStyle = '#41f59b'; c.fillRect(x - s * .4, y - r - s * .22, s * .8 * Math.max(0, e.hp / e.max), Math.max(2, s * .09)); }
      }
      for (const p of shots){
        if (p.k === 'arrow'){ const [x, y] = P(p.x, p.y); c.save(); c.translate(x, y); c.rotate(p.a || 0); c.strokeStyle = p.crit ? '#ffd23a' : '#e8d5b0'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-s * .25, 0); c.lineTo(s * .1, 0); c.stroke(); c.restore(); }
        if (p.k === 'ball'){ const [x, y] = P(p.x, p.y); c.fillStyle = '#1b1f24'; c.beginPath(); c.arc(x, y, Math.max(2, s * .12), 0, TAU); c.fill(); }
        if (p.k === 'shell'){ const u = p.u, gx = p.sx + (p.tx - p.sx) * u, gy = p.sy + (p.ty - p.sy) * u, h = Math.sin(u * Math.PI) * 3, [x, y] = P(gx, gy - h), [sx2, sy2] = P(gx, gy); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.arc(sx2, sy2, s * .12, 0, TAU); c.fill(); c.fillStyle = '#ffb84a'; c.beginPath(); c.arc(x, y, Math.max(2.5, s * .16), 0, TAU); c.fill(); }
      }
      for (const f of fx){
        if (f.ring){ const [x, y] = P(f.x, f.y); c.strokeStyle = `rgba(255,174,43,${f.l * 2.5})`; c.lineWidth = 2; c.beginPath(); c.arc(x, y, f.ring * s * (1.2 - f.l * 1.5), 0, TAU); c.stroke(); c.fillStyle = `rgba(255,120,40,${f.l * .8})`; c.fill(); }
        else if (f.bolt){ c.strokeStyle = `rgba(200,150,255,${f.l * 5})`; c.lineWidth = 2; glow('#c08bff', 10); c.beginPath(); f.bolt.forEach(([bx, by], i) => { const [x, y] = P(bx + (i ? rand(-.08, .08) : 0), by + (i ? rand(-.08, .08) : 0)); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); noGlow(); }
        else { const [x, y] = P(f.x, f.y); c.fillStyle = f.c || '#ffae2b'; c.globalAlpha = Math.min(1, f.l * 2); c.fillRect(x, y, Math.max(2, s * .1), Math.max(2, s * (f.vy > 5 ? .35 : .1))); c.globalAlpha = 1; }
      }
      for (const f of floats){ const [x, y] = P(f.x, f.y); c.globalAlpha = Math.min(1, f.l); txt(f.t, x, y, Math.max(11, s * .55), f.c, 'center', 'JetBrains Mono, monospace', 700); c.globalAlpha = 1; }
      if (!active && wave < WAVES){ const [x, y] = P(2, 0.9); c.fillStyle = 'rgba(6,8,11,.8)'; rrect(x - s * 1.8, y - s * .55, s * 7.6, s * 1.1, 6); c.fill(); txt(`Oleada ${wave + 1} en ${Math.ceil(next)} s`, x + s * 2, y, Math.max(11, s * .5), '#ffae2b', 'center', 'JetBrains Mono, monospace', 700); }
    }
  };
}

/* =================================================================
   4. NEON DRIFT 2088 · carreras en perspectiva
   ================================================================= */
function drift(api){
  let lane = 1, lx = 1, dist = 0, speed = 28, boost = 0, shields = 3, objs = [], spawn = 1, inv = 0, bonus = 0, shake = 0, tilt = 0;
  const F = 7;
  const turn = d => { const n = clamp(lane + d, 0, 2); if (n !== lane){ lane = n; tilt = d; api.snd(500 + lane * 80, .05, 'triangle', .03); } };
  return {
    key(k){ if (k === 'l') turn(-1); if (k === 'r') turn(1); },
    swipe(d){ turn(d === 'l' ? -1 : 1); },
    update(dt){
      speed = Math.min(92, 28 + dist * .012) + boost * 35; dist += speed * dt; boost = Math.max(0, boost - dt * .35); inv -= dt; shake = Math.max(0, shake - dt * 2);
      lx += (lane - lx) * Math.min(1, dt * 12); tilt *= Math.pow(.02, dt);
      spawn -= dt * speed / 30;
      if (spawn <= 0){
        spawn = rand(1, 2.2);
        const ls = [0, 1, 2].sort(() => Math.random() - .5), n = Math.random() < .35 + Math.min(.3, dist / 20000) ? 2 : 1;
        for (let i = 0; i < n; i++) objs.push({z:100, l:ls[i], t:'car', hue:[300, 190, 40, 140][(Math.random() * 4) | 0]});
        if (Math.random() < .3) objs.push({z:100, l:ls[2], t:'orb'});
      }
      for (const o of objs){
        o.z -= (o.t === 'car' ? speed * .55 : speed) * dt;
        if (o.z < 3 && o.z > -1.5 && !o.done && Math.abs(lx - o.l) < .5){
          o.done = true;
          if (o.t === 'orb'){ boost = 1; bonus += 150; api.snd(880, .3, 'sine', .04, 600); }
          else if (inv <= 0){ shields--; inv = 1.2; shake = 1; api.snd(100, .35, 'sawtooth', .06, -40); if (shields <= 0) api.over('Fuera de la pista', `Recorriste ${(dist / 100).toFixed(1).replace('.', ',')} km a toda velocidad.`); }
        }
      }
      objs = objs.filter(o => o.z > -6 && !(o.done && o.t === 'orb'));
      api.score(Math.floor(dist / 2) + bonus);
      api.stat(`${Math.round(speed * 4.4)} km/h · escudos ${'◆'.repeat(Math.max(0, shields))}${'◇'.repeat(3 - Math.max(0, shields))}`);
    },
    draw(c){
      const W = api.W, H = api.H, hz = H * .4, cx = W / 2 + (lx - 1) * -W * .04, bw = Math.min(W * .3, H * .5), t = performance.now() / 1000;
      const sx = shake ? rand(-6, 6) * shake : 0;
      c.save(); c.translate(sx, 0);
      const sky = c.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, '#06021a'); sky.addColorStop(1, '#3a0a4a'); c.fillStyle = sky; c.fillRect(-10, 0, W + 20, hz);
      const sr = Math.min(W, H) * .17, sun = c.createLinearGradient(0, hz - sr, 0, hz); sun.addColorStop(0, '#ffd23a'); sun.addColorStop(1, '#ff2f9a');
      c.fillStyle = sun; c.beginPath(); c.arc(W / 2, hz, sr, Math.PI, 0); c.fill();
      c.fillStyle = '#3a0a4a'; for (let i = 0; i < 6; i++) c.fillRect(W / 2 - sr, hz - sr * .55 + i * sr * .1, sr * 2, 1.5 + i * .9);
      c.fillStyle = '#12052a'; c.beginPath(); c.moveTo(-10, hz);
      for (let x = -10; x <= W + 10; x += W / 14){ c.lineTo(x, hz - (Math.sin(x * .02 + 1) * .5 + .7) * H * .05 - ((x * 7) % 13)); }
      c.lineTo(W + 10, hz); c.fill();
      c.fillStyle = '#07020f'; c.fillRect(-10, hz, W + 20, H - hz);
      const proj = z => { const s = F / (z + F); return {s, y:hz + (H - hz) * s}; };
      c.strokeStyle = 'rgba(255,47,154,.35)'; c.lineWidth = 1;
      for (let i = 0; i < 24; i++){ const z = i * 5 - (dist % 5); if (z < -F + .5) continue; const {y} = proj(z); c.beginPath(); c.moveTo(-10, y); c.lineTo(W + 10, y); c.stroke(); }
      for (let i = -10; i <= 10; i++){ c.beginPath(); c.moveTo(cx + i * bw * .15, hz); c.lineTo(cx + i * bw * 2, H); c.stroke(); }
      const top = proj(100), bot = proj(-2);
      c.fillStyle = 'rgba(20,6,40,.92)'; c.beginPath(); c.moveTo(cx - bw * 1.6 * top.s, top.y); c.lineTo(cx + bw * 1.6 * top.s, top.y); c.lineTo(cx + bw * 1.6 * bot.s, bot.y); c.lineTo(cx - bw * 1.6 * bot.s, bot.y); c.fill();
      glow('#36e2ff', 10); c.strokeStyle = '#36e2ff'; c.lineWidth = 2;
      for (const e of [-1.6, 1.6]){ c.beginPath(); c.moveTo(cx + e * bw * top.s, top.y); c.lineTo(cx + e * bw * bot.s, bot.y); c.stroke(); }
      noGlow();
      c.fillStyle = 'rgba(255,255,255,.55)';
      for (let i = 0; i < 30; i++){ const z0 = i * 4 - (dist % 4), z1 = z0 + 1.6; if (z0 < -1) continue; const a = proj(z0), b2 = proj(z1); for (const e of [-.53, .53]){ c.beginPath(); c.moveTo(cx + e * bw * a.s - 1.5 * a.s, a.y); c.lineTo(cx + e * bw * a.s + 1.5 * a.s, a.y); c.lineTo(cx + e * bw * b2.s + 1.5 * b2.s, b2.y); c.lineTo(cx + e * bw * b2.s - 1.5 * b2.s, b2.y); c.fill(); } }
      const list = objs.slice().sort((a, b) => b.z - a.z);
      for (const o of list){
        if (o.z < -F + 1) continue;
        const {s, y} = proj(o.z), x = cx + (o.l - 1) * bw * 1.06 * s, w = bw * .72 * s, h = w * .55;
        if (o.t === 'orb'){ glow('#41f59b', 20 * s); c.fillStyle = '#41f59b'; c.beginPath(); c.arc(x, y - w * .45, w * .26 + Math.sin(t * 8) * w * .03, 0, TAU); c.fill(); noGlow(); continue; }
        c.fillStyle = `hsl(${o.hue} 60% 12%)`; rrect(x - w / 2, y - h, w, h, 4 * s); c.fill();
        c.strokeStyle = `hsl(${o.hue} 95% 60%)`; c.lineWidth = Math.max(1, 2 * s); glow(c.strokeStyle, 10 * s); c.stroke(); noGlow();
        c.fillStyle = '#ff2f4a'; c.fillRect(x - w * .42, y - h * .45, w * .2, h * .16); c.fillRect(x + w * .22, y - h * .45, w * .2, h * .16);
      }
      const py = H - Math.min(H * .1, 70), sp = (py - hz) / (H - hz), pw = bw * .8 * sp, px = cx + (lx - 1) * bw * 1.06 * sp;
      if (!(inv > 0 && Math.floor(t * 14) % 2)){
        c.save(); c.translate(px, py); c.rotate(tilt * .12);
        if (boost > 0){ c.fillStyle = `rgba(54,226,255,${boost * .5})`; c.beginPath(); c.moveTo(-pw * .3, 0); c.lineTo(pw * .3, 0); c.lineTo(0, pw * .9 * boost); c.fill(); }
        c.fillStyle = '#0d0420'; c.beginPath(); c.moveTo(-pw / 2, 0); c.lineTo(-pw * .38, -pw * .32); c.lineTo(pw * .38, -pw * .32); c.lineTo(pw / 2, 0); c.closePath(); c.fill();
        glow('#ff2f9a', 18); c.strokeStyle = '#ff2f9a'; c.lineWidth = 2.5; c.stroke(); noGlow();
        c.fillStyle = '#36e2ff'; c.fillRect(-pw * .26, -pw * .28, pw * .52, pw * .1);
        c.fillStyle = '#ff2f4a'; glow('#ff2f4a', 12); c.fillRect(-pw * .46, -pw * .08, pw * .22, pw * .06); c.fillRect(pw * .24, -pw * .08, pw * .22, pw * .06); noGlow();
        c.restore();
      }
      if (boost > 0){ c.strokeStyle = `rgba(255,255,255,${boost * .4})`; c.lineWidth = 1; for (let i = 0; i < 14; i++){ const a = rand(0, TAU), r1 = rand(.3, .5) * W, r2 = r1 + rand(30, 90); c.beginPath(); c.moveTo(W / 2 + Math.cos(a) * r1, hz + Math.sin(a) * r1 * .6); c.lineTo(W / 2 + Math.cos(a) * r2, hz + Math.sin(a) * r2 * .6); c.stroke(); } }
      c.restore();
      txt(`${Math.round(speed * 4.4)} KM/H`, W - 14, 22, 16, '#36e2ff', 'right', 'JetBrains Mono, monospace', 700);
    }
  };
}

/* =================================================================
   5. KAIRO · puzle de anillos del reloj
   ================================================================= */
function kairo(api){
  const LV = [
    {n:3, k:{0:[1]}}, {n:3, k:{0:[1], 1:[2]}}, {n:4, k:{0:[2], 1:[3], 3:[0]}},
    {n:4, k:{0:[1,3], 2:[3], 1:[2]}}, {n:5, k:{0:[4], 1:[2], 3:[0,2]}}, {n:5, k:{0:[1], 1:[2], 2:[3], 3:[4], 4:[0]}}
  ];
  let lv = 0, rot, ang, moves = 0, total = 0, pts = 0, solvedT = -1, pulse = [];
  function setup(){
    const L = LV[lv]; rot = Array(L.n).fill(0); ang = Array(L.n).fill(0); pulse = Array(L.n).fill(0); moves = 0; solvedT = -1;
    do { for (let i = 0; i < 5 + lv * 3; i++){ const j = (Math.random() * L.n) | 0; rot[j] = (rot[j] + 7) % 8; (L.k[j] || []).forEach(x => rot[x] = (rot[x] + 7) % 8); } } while (rot.every(v => v === 0));
    ang = rot.map(v => v * 45);
    hud();
  }
  const hud = () => { api.score(pts); api.stat(`nivel ${lv + 1}/6 · movimientos ${moves}`); };
  function turn(i){
    const L = LV[lv]; if (i < 0 || i >= L.n || solvedT >= 0) return;
    const all = [i, ...(L.k[i] || [])];
    all.forEach(j => { rot[j] = (rot[j] + 1) % 8; pulse[j] = 1; });
    moves++; total++; api.snd(1200 - i * 120, .05, 'square', .02);
    if (rot.every(v => v === 0)){ solvedT = 0; pts += Math.max(20, 150 - moves * 6); api.snd(660, .3, 'triangle', .05, 400); }
    hud();
  }
  const geo = () => { const W = api.W, H = api.H, R = Math.min(W * .46, H * .4), n = LV[lv].n, r0 = R * .22; return {cx:W / 2, cy:H * .46, R, r0, rw:(R - r0) / n}; };
  setup();
  return {
    tap(x, y){ const g = geo(), d = Math.hypot(x - g.cx, y - g.cy), i = Math.floor((d - g.r0) / g.rw); turn(LV[lv].n - 1 - i); },
    key(k){ const n = parseInt(k, 10); if (n >= 1 && n <= 5) turn(n - 1); },
    update(dt){
      for (let i = 0; i < ang.length; i++){
        let target = rot[i] * 45, diff = ((target - ang[i]) % 360 + 540) % 360 - 180;
        ang[i] += diff * Math.min(1, dt * 12); pulse[i] = Math.max(0, pulse[i] - dt * 3);
      }
      if (solvedT >= 0){ solvedT += dt; if (solvedT > 1.3){ if (lv === LV.length - 1){ api.over('Reloj reparado', `Has resuelto los 6 niveles en ${total} movimientos.`, true); solvedT = -9; } else { lv++; setup(); } } }
    },
    draw(c){
      const W = api.W, H = api.H, g = geo(), L = LV[lv], t = performance.now() / 1000, done = solvedT >= 0;
      const bg = c.createRadialGradient(g.cx, g.cy, 0, g.cx, g.cy, Math.max(W, H) * .7); bg.addColorStop(0, '#1f1a0c'); bg.addColorStop(1, '#070806'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(255,174,43,.1)'; c.lineWidth = 1;
      for (let i = 0; i < 60; i++){ const a = i / 60 * TAU, r1 = g.R * 1.06, r2 = g.R * (i % 5 ? 1.1 : 1.16); c.beginPath(); c.moveTo(g.cx + Math.cos(a) * r1, g.cy + Math.sin(a) * r1); c.lineTo(g.cx + Math.cos(a) * r2, g.cy + Math.sin(a) * r2); c.stroke(); }
      for (let i = 0; i < L.n; i++){
        const ringFromOut = L.n - 1 - i, rIn = g.r0 + ringFromOut * g.rw, rMid = rIn + g.rw / 2, hue = [40, 170, 18, 195, 320][i];
        c.strokeStyle = `hsla(${hue} 80% 55% / ${.22 + pulse[i] * .4})`; c.lineWidth = g.rw * .78;
        c.beginPath(); c.arc(g.cx, g.cy, rMid, 0, TAU); c.stroke();
        c.save(); c.translate(g.cx, g.cy); c.rotate(ang[i] * Math.PI / 180);
        c.strokeStyle = `hsla(${hue} 80% 70% / .35)`; c.lineWidth = 1.2;
        for (let k = 0; k < 8; k++){ const a = k / 8 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * (rIn + g.rw * .15), Math.sin(a) * (rIn + g.rw * .15)); c.lineTo(Math.cos(a) * (rIn + g.rw * .3), Math.sin(a) * (rIn + g.rw * .3)); c.stroke(); }
        const ok = rot[i] === 0;
        glow(ok ? '#41f59b' : `hsl(${hue} 95% 60%)`, 12); c.fillStyle = ok ? '#41f59b' : `hsl(${hue} 95% 62%)`;
        c.beginPath(); c.moveTo(0, -(rIn + g.rw * .88)); c.lineTo(g.rw * .22, -(rIn + g.rw * .4)); c.lineTo(-g.rw * .22, -(rIn + g.rw * .4)); c.closePath(); c.fill(); noGlow();
        c.restore();
        const la = -Math.PI / 2 - .55; txt(String(i + 1), g.cx + Math.cos(la) * rMid, g.cy + Math.sin(la) * rMid, Math.max(11, g.rw * .32), '#e4ecf3', 'center', 'Chakra Petch, sans-serif', 700);
      }
      c.fillStyle = done ? '#41f59b' : '#ffffff'; c.beginPath(); c.moveTo(g.cx, g.cy - g.R - 4); c.lineTo(g.cx - 9, g.cy - g.R - 20); c.lineTo(g.cx + 9, g.cy - g.R - 20); c.fill();
      c.strokeStyle = '#e4ecf3'; c.lineWidth = 3; c.beginPath(); c.moveTo(g.cx, g.cy); c.lineTo(g.cx + Math.cos(t) * g.r0 * .8, g.cy + Math.sin(t) * g.r0 * .8); c.stroke();
      c.strokeStyle = '#ffae2b'; c.beginPath(); c.moveTo(g.cx, g.cy); c.lineTo(g.cx + Math.cos(t / 12) * g.r0 * .55, g.cy + Math.sin(t / 12) * g.r0 * .55); c.stroke();
      c.fillStyle = '#e4ecf3'; c.beginPath(); c.arc(g.cx, g.cy, 4, 0, TAU); c.fill();
      const links = Object.entries(L.k).map(([a, b]) => `${+a + 1} → ${b.map(x => x + 1).join(', ')}`).join('   ·   ');
      const ty = Math.min(H - 18, g.cy + g.R + (H - g.cy - g.R) / 2);
      txt(done ? '¡Engranajes alineados!' : 'Anillos enlazados:  ' + links, W / 2, ty, Math.max(11, Math.min(14, W / 42)), done ? '#41f59b' : '#c4d0db');
    }
  };
}

/* =================================================================
   6. FORJA ENGINE · demo de partículas
   ================================================================= */
function forja(api){
  const MAX = 9000, px = new Float32Array(MAX), py = new Float32Array(MAX), vx = new Float32Array(MAX), vy = new Float32Array(MAX), life = new Float32Array(MAX), hue = new Float32Array(MAX);
  let n = 0, mode = 'chispas', grav = true, pointer = null, fps = 60, acc = 0, frames = 0, peak = 0, auto = 0;
  const emit = (x, y, k, spread, sp, h) => { for (let i = 0; i < k && n < MAX; i++){ const a = rand(-Math.PI, Math.PI) * spread - Math.PI / 2, v = rand(.3, 1) * sp; px[n] = x; py[n] = y; vx[n] = Math.cos(a) * v; vy[n] = Math.sin(a) * v; life[n] = rand(1.2, 2.6); hue[n] = h + rand(-15, 15); n++; } };
  const renderTools = () => api.tools(
    [['chispas','✦ Chispas'],['explosion','✸ Explosión'],['vortice','◎ Vórtice']].map(([k, l]) => `<button type="button" class="chip" data-mode="${k}" aria-pressed="${mode === k}">${l}</button>`).join('') +
    `<button type="button" class="chip" data-grav aria-pressed="${grav}">Gravedad: ${grav ? 'sí' : 'no'}</button><button type="button" class="chip" data-clear>Limpiar</button>`,
    e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.mode) mode = b.dataset.mode; if ('grav' in b.dataset) grav = !grav; if ('clear' in b.dataset) n = 0; api.snd(600, .04, 'triangle', .03); renderTools(); });
  renderTools();
  return {
    tap(x, y){ if (mode === 'explosion'){ emit(x, y, 700, 1, api.U * 22, rand(0, 360)); api.snd(80, .3, 'sawtooth', .05, -40); } },
    drag(x, y, d){ pointer = d ? {x, y} : null; },
    update(dt){
      const W = api.W, H = api.H, U = api.U, g = grav ? U * 18 : 0;
      auto += dt; if (auto > .016){ emit(W / 2, H - 6, 6, .12, U * 26, 24); auto = 0; }
      if (pointer && mode === 'chispas') emit(pointer.x, pointer.y, 22, 1, U * 9, 30);
      let j = 0;
      for (let i = 0; i < n; i++){
        life[i] -= dt; if (life[i] <= 0) continue;
        if (pointer && mode === 'vortice'){ const dx = pointer.x - px[i], dy = pointer.y - py[i], d2 = dx * dx + dy * dy + 400, f = U * 3000 / d2; vx[i] += (dx * f - dy * f * .9) * dt; vy[i] += (dy * f + dx * f * .9) * dt; }
        vy[i] += g * dt; vx[i] *= .995; vy[i] *= .995;
        px[i] += vx[i] * dt; py[i] += vy[i] * dt;
        if (py[i] > H - 2){ py[i] = H - 2; vy[i] *= -.45; vx[i] *= .8; }
        if (px[i] < 0 || px[i] > W){ vx[i] *= -.6; px[i] = clamp(px[i], 0, W); }
        if (j !== i){ px[j] = px[i]; py[j] = py[i]; vx[j] = vx[i]; vy[j] = vy[i]; life[j] = life[i]; hue[j] = hue[i]; }
        j++;
      }
      n = j; peak = Math.max(peak, n);
      acc += dt; frames++; if (acc > .5){ fps = Math.round(frames / acc); acc = 0; frames = 0; }
      api.score(peak); api.stat(`entidades ${n.toLocaleString('es-ES')} · ${fps} fps · herramienta: ${mode}`);
    },
    draw(c){
      const W = api.W, H = api.H;
      c.fillStyle = '#05070b'; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(54,226,255,.06)'; c.lineWidth = 1;
      for (let x = 0; x < W; x += 32){ c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
      for (let y = 0; y < H; y += 32){ c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++){ const l = Math.min(1, life[i]); c.fillStyle = `hsla(${hue[i]} 100% ${45 + l * 25}% / ${l})`; c.fillRect(px[i], py[i], 2, 2); }
      c.globalCompositeOperation = 'source-over';
      if (pointer && mode === 'vortice'){ c.strokeStyle = 'rgba(54,226,255,.6)'; c.beginPath(); c.arc(pointer.x, pointer.y, 18, 0, TAU); c.stroke(); }
      txt('FORJA ENGINE v4.2 · sistema de partículas', 14, 18, 12, '#8d9cab', 'left');
      txt(`${n.toLocaleString('es-ES')} entidades`, W - 14, 18, 13, '#36e2ff', 'right', 'JetBrains Mono, monospace', 700);
    }
  };
}

const GAMES = {nyx, abisal, ferrum, drift, kairo, forja};
window.NFGames = {play, close, has: id => !!GAMES[id]};
const fromHash = () => { const m = location.hash.match(/^#jugar-([a-z]+)$/); if (m && GAMES[m[1]]) play(m[1]); };
fromHash(); addEventListener('hashchange', fromHash);
}
