/* =================================================================
   FORJA ENGINE v5 · sandbox de partículas + benchmark
   Render por búfer de píxeles (ImageData) con mezcla aditiva,
   estelas y bloom barato por reducción de resolución.
   Lo registra window.NF_FORJA y lo llama juegos.js.
   ================================================================= */
(function(){
'use strict';
window.NF_FORJA = function(api, K){
  const {clamp, rand, txt, rrect, TAU} = K;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const MAX = coarse ? 16000 : 28000;
  const px = new Float32Array(MAX), py = new Float32Array(MAX), vx = new Float32Array(MAX), vy = new Float32Array(MAX);
  const life = new Float32Array(MAX), il = new Float32Array(MAX), pal = new Uint8Array(MAX), dragK = new Float32Array(MAX);
  let n = 0;

  /* ---- paletas (LUT 256 por paleta, de frío a caliente) ---- */
  const PALS = [
    [[0,0,0],[90,8,0],[255,60,0],[255,170,40],[255,250,220]],      // 0 fuego / chispas
    [[0,0,0],[0,20,70],[0,110,220],[60,220,255],[230,255,255]],      // 1 agua
    [[0,0,0],[40,0,80],[150,30,255],[255,80,220],[255,230,255]],     // 2 plasma (vórtice)
    [[0,0,0],[0,50,20],[0,200,90],[120,255,160],[240,255,240]],      // 3 neón (fuente)
    [[0,0,0],[60,40,0],[255,150,0],[255,230,90],[255,255,255]],      // 4 explosión
    [[0,0,0],[20,40,70],[120,170,230],[210,235,255],[255,255,255]]   // 5 hielo / nieve
  ];
  const LUT = PALS.map(stops => { const t = new Uint8Array(256 * 3); for (let i = 0; i < 256; i++){ const f = i / 255 * (stops.length - 1), a = Math.floor(f), b = Math.min(stops.length - 1, a + 1), u = f - a; for (let c = 0; c < 3; c++) t[i * 3 + c] = stops[a][c] + (stops[b][c] - stops[a][c]) * u; } return t; });

  /* ---- estado ---- */
  const TOOLS = [
    ['chispas','✦','Chispas'],['fuego','🔥','Fuego'],['agua','💧','Agua'],['explosion','✸','Explosión'],
    ['vortice','◎','Vórtice'],['iman','⊕','Imán'],['fuente','⛲','Fuente'],['muro','▬','Muro'],
    ['rayo','⚡','Rayo'],['nieve','❄','Nieve']
  ];
  let tool = 'chispas', grav = true, wind = false, bloom = true, trails = true, pointer = null, prev = null;
  let attractors = [], fountains = [], walls = [], wallDraft = null, rings = [], flash = 0, t = 0;
  let anvil = false, lastDraw = 0, bolts = [], boltT = 0, storm = 0;
  let fps = 60, fAcc = 0, fN = 0, ms = 0, peak = 0, record = 0, windT = 0, forge = 0;
  const hist = new Float32Array(120); let hi = 0;
  let bench = null, benchBest = 0, benchMsg = 0;
  const best = (() => { try { return +localStorage.getItem('nf-forja-best') || 0; } catch(e){ return 0; } })();

  /* ---- búferes de render ---- */
  let bw = 0, bh = 0, sc = 1, buf = null, img = null, data = null, cvB = null, cB = null, cvS = null, cS = null;
  function alloc(){
    const W = api.W, H = api.H; if (!W || !H) return;
    const budget = coarse ? 150000 : 300000;
    sc = Math.min(1, Math.sqrt(budget / (W * H)));
    bw = Math.max(40, Math.round(W * sc)); bh = Math.max(30, Math.round(H * sc));
    cvB = document.createElement('canvas'); cvB.width = bw; cvB.height = bh; cB = cvB.getContext('2d');
    img = cB.createImageData(bw, bh); data = img.data;
    for (let i = 3; i < data.length; i += 4) data[i] = 255;
    cvS = document.createElement('canvas'); cvS.width = Math.max(8, bw >> 3); cvS.height = Math.max(6, bh >> 3); cS = cvS.getContext('2d');
  }
  alloc();

  /* ---- emisión ---- */
  function emit(x, y, k, o){
    for (let i = 0; i < k && n < MAX; i++){
      const a = (o.dir ?? -Math.PI / 2) + rand(-1, 1) * (o.spread ?? Math.PI), v = rand(o.vmin ?? .3, 1) * o.sp;
      px[n] = x + rand(-1, 1) * (o.jit || 0); py[n] = y + rand(-1, 1) * (o.jit || 0);
      vx[n] = Math.cos(a) * v + (o.ivx || 0); vy[n] = Math.sin(a) * v + (o.ivy || 0);
      const L = rand(o.l0, o.l1); life[n] = L; il[n] = 1 / L; pal[n] = o.pal; dragK[n] = o.drag ?? .985;
      n++;
    }
  }
  const O = {
    chispas: U => ({sp: U * 14, l0: .6, l1: 1.8, pal: 0, vmin: .2}),
    fuego:   U => ({sp: U * 3, l0: .5, l1: 1.2, pal: 0, dir: -Math.PI / 2, spread: .6, jit: U * .6, drag: .96}),
    agua:    U => ({sp: U * 10, l0: 2.5, l1: 4, pal: 1, spread: .25, drag: .995}),
    fuente:  U => ({sp: U * 20, l0: 2.2, l1: 3.2, pal: 3, dir: -Math.PI / 2, spread: .16, vmin: .8, drag: .997}),
    boom:    U => ({sp: U * 30, l0: .8, l1: 2.4, pal: 4, vmin: .05, drag: .965})
  };
  function explode(x, y, big){
    const U = api.U, k = big ? 2600 : 1400;
    emit(x, y, k, O.boom(U)); if (api.shake){ api.shake(big ? 10 : 5, big ? .35 : .2); if (big) api.flash('#ffb347', .22); }
    emit(x, y, k >> 2, {sp: U * 8, l0: 1.2, l1: 2.6, pal: 0, drag: .95});
    rings.push({x, y, r: 4, a: 1});
    flash = Math.min(.5, flash + .28);
    // onda expansiva sobre partículas cercanas
    const R = U * 9, R2 = R * R;
    for (let i = 0; i < n; i++){ const dx = px[i] - x, dy = py[i] - y, d2 = dx * dx + dy * dy; if (d2 < R2 && d2 > 1){ const d = Math.sqrt(d2), f = (1 - d / R) * U * 40; vx[i] += dx / d * f; vy[i] += dy / d * f; } }
    for (const f of [70, 52]) api.snd(f, .35, 'sawtooth', .05, -35);
  }

  function bolt(x, y){
    const U = api.U, pts = [[x + rand(-U * 4, U * 4), -4]]; let cx = pts[0][0], cy = -4; const steps = 12;
    for (let i = 1; i <= steps; i++){ const k = i / steps; cx += (x - cx) / (steps - i + 1) + rand(-1, 1) * U * 1.4 * (1 - k * .6); cy = -4 + (y + 4) * k; pts.push([cx, cy]); }
    pts[pts.length - 1] = [x, y];
    const br = []; for (let b = 0; b < 2; b++){ const i0 = 3 + Math.floor(rand(0, 6)), [bx, by] = pts[i0], q = [[bx, by]]; let qx = bx, qy = by; for (let i = 0; i < 4; i++){ qx += rand(-1.6, 1.6) * U; qy += rand(.6, 1.4) * U; q.push([qx, qy]); } br.push(q); }
    bolts.push({pts, br, a: 1});
    for (const [qx, qy] of pts) emit(qx, qy, 18, {sp: U * 6, l0: .3, l1: .9, pal: 2, vmin: .2, drag: .94});
    emit(x, y, 420, {sp: U * 20, l0: .4, l1: 1.4, pal: 2, vmin: .1, drag: .955});
    const R = U * 6, R2 = R * R; for (let i = 0; i < n; i++){ const dx = px[i] - x, dy = py[i] - y, d2 = dx * dx + dy * dy; if (d2 < R2 && d2 > 1){ const d = Math.sqrt(d2), f = (1 - d / R) * U * 26; vx[i] += dx / d * f; vy[i] += dy / d * f; pal[i] = 2; } }
    flash = Math.min(.6, flash + .35); if (api.shake){ api.shake(6, .2); api.flash('#c9b0ff', .18); }
    api.noise && api.noise(.5, .07, 2400, .8, -2000); api.snd(90, .4, 'sawtooth', .05, -40);
  }

  /* ---- herramientas (UI) ---- */
  function renderTools(){
    const ch = (attr, on, label) => `<button type="button" class="chip" ${attr} aria-pressed="${on}">${label}</button>`;
    api.tools(
      TOOLS.map(([k, ic, l], i) => ch(`data-t="${k}" title="Tecla ${(i + 1) % 10}"`, tool === k, `${ic} ${l}`)).join('') +
      ch('data-o="grav"', grav, `Gravedad <em>${grav ? 'sí' : 'no'}</em>`) +
      ch('data-o="wind"', wind, `Viento <em>${wind ? 'sí' : 'no'}</em>`) +
      ch('data-o="bloom"', bloom, `Bloom <em>${bloom ? 'sí' : 'no'}</em>`) +
      ch('data-o="trails"', trails, `Estelas <em>${trails ? 'sí' : 'no'}</em>`) +
      ch('data-o="demo"', false, '★ Escena') +
      ch('data-o="clear"', false, 'Limpiar') +
      ch('data-o="bench"', !!bench, bench ? '■ Parar test' : '⏱ Benchmark'),
      e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.t) setTool(b.dataset.t); else opt(b.dataset.o); });
  }
  function setTool(k){ tool = k; wallDraft = null; api.snd(640, .04, 'triangle', .03); renderTools(); }
  function opt(o){
    if (o === 'grav') grav = !grav;
    else if (o === 'wind') wind = !wind;
    else if (o === 'bloom') bloom = !bloom;
    else if (o === 'trails') trails = !trails;
    else if (o === 'clear'){ n = 0; bolts = []; storm = 0; anvil = false; forge = 0; attractors = []; fountains = []; walls = []; rings = []; if (data) for (let i = 0; i < data.length; i += 4){ data[i] = data[i + 1] = data[i + 2] = 0; } }
    else if (o === 'demo') demo();
    else if (o === 'bench') bench ? stopBench(true) : startBench();
    api.snd(520, .04, 'triangle', .03); renderTools();
  }
  let demoI = 0; const used = new Set(), seen = new Set();
  function demo(){
    const W = api.W, H = api.H, U = api.U;
    n = 0; attractors = []; fountains = []; walls = []; rings = []; anvil = false; forge = 0;
    storm = 0; const s = demoI++ % 4; seen.add(s); if (seen.size >= 4 && api.ach) api.ach('scenes');
    if (s === 0){ // Galaxia: 3 imanes en órbita y plasma
      grav = false; wind = false;
      attractors.push({x: W * .5, y: H * .5, s: 1.4});
      for (let i = 0; i < 4000; i++){ const a = rand(0, TAU), r = rand(U * 2, Math.min(W, H) * .45); if (n < MAX){ px[n] = W / 2 + Math.cos(a) * r; py[n] = H / 2 + Math.sin(a) * r; const v = U * 16 / Math.sqrt(r / U); vx[n] = -Math.sin(a) * v; vy[n] = Math.cos(a) * v; life[n] = rand(5, 9); il[n] = 1 / life[n]; pal[n] = 2; dragK[n] = .999; n++; } }
      banner = {t: 'Escena · Galaxia', a: 2.2};
    } else if (s === 1){ // Cascada: fuentes y muros inclinados
      grav = true; wind = false;
      fountains.push({x: W * .2, y: H - 8, k: 'fuente'}, {x: W * .8, y: H - 8, k: 'fuente'});
      walls.push({x1: W * .1, y1: H * .3, x2: W * .45, y2: H * .42}, {x1: W * .9, y1: H * .45, x2: W * .55, y2: H * .58}, {x1: W * .15, y1: H * .66, x2: W * .5, y2: H * .76});
      fountains.push({x: W * .12, y: H * .12, k: 'agua'});
      banner = {t: 'Escena · Cascada', a: 2.2};
    } else if (s === 3){ // Ventisca: nieve con viento y rayos
      grav = true; wind = true; storm = 1;
      for (let k = 0; k < 5; k++) fountains.push({x: W * (.1 + k * .2), y: 6, k: 'nieve'});
      walls.push({x1: W * .2, y1: H * .7, x2: W * .45, y2: H * .62}, {x1: W * .55, y1: H * .62, x2: W * .8, y2: H * .7});
      banner = {t: 'Escena · Ventisca', a: 2.2};
    } else { // Fragua: yunque con chispas y fuego
      grav = true;
      fountains.push({x: W * .35, y: H - 10, k: 'fuego'}, {x: W * .65, y: H - 10, k: 'fuego'});
      walls.push({x1: W * .38, y1: H * .62, x2: W * .62, y2: H * .62});
      forge = 1; anvil = true;
      banner = {t: 'Escena · Fragua', a: 2.2};
    }
    renderTools();
  }
  let banner = {t: 'FORJA ENGINE v5', a: 2};

  /* ---- benchmark ---- */
  function startBench(){
    n = 0; attractors = []; walls = []; fountains = []; rings = []; anvil = false; forge = 0; grav = true; wind = false;
    bench = {t: 0, rate: 400, low: 0, ok: 0, done: false};
    banner = {t: 'Benchmark en curso…', a: 1.6};
  }
  function stopBench(user){
    if (!bench) return;
    const r = benchBest;
    bench = null; if (!user && api.ach) api.ach('bench');
    if (!user || r){ banner = {t: r >= MAX - 50 ? `¡Tope del motor! ${MAX.toLocaleString('es-ES')} partículas a ≥ 50 fps` : `Resultado: ${r.toLocaleString('es-ES')} partículas a ≥ 50 fps`, a: 4}; benchMsg = 4; }
    record = Math.max(record, r); api.score(Math.max(peak, record));
    try { if (r > best) localStorage.setItem('nf-forja-best', r); } catch(e){}
    renderTools();
  }

  /* ---- colisión con muros ---- */
  function collide(i, ox, oy){
    for (let w = 0; w < walls.length; w++){
      const s = walls[w], ex = s.x2 - s.x1, ey = s.y2 - s.y1;
      const s0 = (ox - s.x1) * ey - (oy - s.y1) * ex, s1 = (px[i] - s.x1) * ey - (py[i] - s.y1) * ex;
      if ((s0 > 0) === (s1 > 0)) continue;
      const L2 = ex * ex + ey * ey, u = ((px[i] - s.x1) * ex + (py[i] - s.y1) * ey) / L2;
      if (u < 0 || u > 1) continue;
      const L = Math.sqrt(L2), nx = -ey / L, ny = ex / L, dv = vx[i] * nx + vy[i] * ny;
      vx[i] = (vx[i] - 2 * dv * nx) * .82; vy[i] = (vy[i] - 2 * dv * ny) * .45;
      px[i] = ox; py[i] = oy;
      return;
    }
  }

  renderTools();

  return {
    resize(){ alloc(); },
    key(k, raw){
      const d = raw === '0' ? 10 : +raw; if (d >= 1 && d <= 10) return setTool(TOOLS[d - 1][0]);
      const r = (raw || '').toLowerCase();
      if (r === 'g') opt('grav'); else if (r === 'v') opt('wind'); else if (r === 'b') opt('bloom'); else if (r === 't') opt('trails');
      else if (r === 'c' || r === 'backspace') opt('clear'); else if (r === 'x') opt('demo'); else if (k === 'a') explode(api.W / 2, api.H / 2, true);
    },
    tap(x, y){
      used.add(tool); if (used.size >= TOOLS.length && api.ach) api.ach('tools');
      if (tool === 'explosion') explode(x, y, false);
      else if (tool === 'rayo'){ bolt(x, y); boltT = .18; }
      else if (tool === 'iman'){
        const hit = attractors.findIndex(a => Math.hypot(a.x - x, a.y - y) < api.U * 1.4);
        if (hit >= 0) attractors.splice(hit, 1); else { if (attractors.length >= 6) attractors.shift(); attractors.push({x, y, s: 1}); }
        api.snd(hit >= 0 ? 300 : 820, .08, 'sine', .04);
      } else if (tool === 'fuente'){
        const hit = fountains.findIndex(f => Math.hypot(f.x - x, f.y - y) < api.U * 1.4);
        if (hit >= 0) fountains.splice(hit, 1); else { if (fountains.length >= 6) fountains.shift(); fountains.push({x, y, k: 'fuente'}); }
        api.snd(hit >= 0 ? 300 : 700, .08, 'triangle', .04);
      } else if (tool === 'muro') wallDraft = {x1: x, y1: y, x2: x, y2: y};
    },
    drag(x, y, d){ if (!used.has(tool)){ used.add(tool); if (used.size >= TOOLS.length && api.ach) api.ach("tools"); }
      if (!d){
        if (wallDraft && Math.hypot(wallDraft.x2 - wallDraft.x1, wallDraft.y2 - wallDraft.y1) > 8){ if (walls.length >= 24) walls.shift(); walls.push(wallDraft); api.snd(240, .06, 'square', .03); }
        wallDraft = null; pointer = null; prev = null; return;
      }
      prev = pointer || {x, y}; pointer = {x, y};
      if (wallDraft){ wallDraft.x2 = x; wallDraft.y2 = y; }
    },
    update(dt){
      const t0 = performance.now();
      const W = api.W, H = api.H, U = api.U; t += dt;
      const g = grav ? U * 18 : 0;
      windT += dt; const wx = wind ? Math.sin(windT * .7) * U * 9 + U * 4 : 0;

      // emisores
      if (pointer){
        const pvx = prev ? (pointer.x - prev.x) / Math.max(dt, .008) * .35 : 0, pvy = prev ? (pointer.y - prev.y) / Math.max(dt, .008) * .35 : 0;
        if (tool === 'chispas') emit(pointer.x, pointer.y, 40, {...O.chispas(U), ivx: pvx, ivy: pvy});
        else if (tool === 'fuego') emit(pointer.x, pointer.y, 70, O.fuego(U));
        else if (tool === 'nieve') emit(pointer.x, pointer.y, 22, {sp: U * 2.5, l0: 3, l1: 6, pal: 5, jit: U * 1.2, drag: .985, ivx: pvx * .2, ivy: pvy * .2});
        else if (tool === 'rayo'){ boltT -= dt; if (boltT <= 0){ boltT = .22; bolt(pointer.x, pointer.y); } }
        else if (tool === 'agua') emit(pointer.x, pointer.y, 45, {...O.agua(U), dir: Math.atan2(pvy || 1, pvx || 0.0001), spread: pvx || pvy ? .3 : Math.PI, ivx: pvx * .5, ivy: pvy * .5});
        prev = pointer;
      }
      for (const f of fountains){
        if (f.k === 'fuego') emit(f.x, f.y, Math.round(260 * dt * 60 / 4), O.fuego(U));
        else if (f.k === 'nieve') emit(f.x, f.y, Math.round(18 * dt * 60 / 4), {sp: U * 2, l0: 5, l1: 8, pal: 5, dir: Math.PI / 2, spread: 1.2, jit: U * 2, drag: .985});
        else if (f.k === 'agua') emit(f.x, f.y, Math.round(140 * dt * 60 / 4), {...O.agua(U), dir: 0, spread: .15, vmin: .7});
        else emit(f.x, f.y, Math.round(200 * dt * 60 / 4), O.fuente(U));
      }
      if (storm){ storm -= dt; if (storm <= 0){ storm = rand(1.2, 3); bolt(rand(W * .1, W * .9), rand(H * .5, H * .95)); } }
      for (const b of bolts) b.a -= dt * 3.2; bolts = bolts.filter(b => b.a > 0);
      if (forge > 0){ forge -= dt; if (forge <= 0){ forge = rand(.4, 1); emit(W / 2, H * .62 - 2, 260, {sp: U * 22, l0: .5, l1: 1.6, pal: 0, dir: -Math.PI / 2, spread: 1.3, vmin: .3}); api.snd(rand(1400, 1900), .05, 'square', .02); } }
      if (!pointer && !fountains.length && !bench && n < 300 && forge <= 0){ // la fragua siempre late un poco
        emit(W / 2, H - 6, 6, {sp: U * 24, l0: 1, l1: 2, pal: 0, dir: -Math.PI / 2, spread: .12, vmin: .6});
      }

      // benchmark: sube la carga mientras aguante ≥ 50 fps
      if (bench){
        bench.t += dt;
        const k = Math.round(bench.rate * dt);
        for (let j = 0; j < 4; j++) emit(W * (.2 + j * .2), H - 6, k >> 2, {sp: U * 24, l0: 3, l1: 4.5, pal: j % 2 ? 3 : 1, dir: -Math.PI / 2, spread: .35, vmin: .6, drag: .998});
        if (fps >= 50){ bench.rate *= 1 + dt * .9; bench.low = 0; if (bench.t > 1.5) benchBest = Math.max(benchBest, n); }
        else { bench.low += dt; }
        if (bench.low > 2.2 || bench.t > 30 || n >= MAX - 50){ if (n >= MAX - 50 && fps >= 50) benchBest = Math.max(benchBest, n); stopBench(false); }
      }

      // física
      const vort = pointer && tool === 'vortice', mag = attractors.length;
      const R2v = (U * 12) ** 2;
      let j = 0;
      for (let i = 0; i < n; i++){
        let L = life[i] - dt; if (L <= 0) continue;
        const p = pal[i];
        let ax = wx * (p === 1 ? .4 : p === 5 ? 1.6 : 1), ay = p === 0 && dragK[i] < .97 ? -U * 6 : g * (p === 1 || p === 3 ? 1.2 : p === 2 ? 0 : p === 5 ? .1 : .8);
        if (p === 5) ax += Math.sin(t * 2 + i * .37) * U * 3;
        if (vort){ const dx = pointer.x - px[i], dy = pointer.y - py[i], d2 = dx * dx + dy * dy; if (d2 < R2v * 4){ const d = Math.sqrt(d2) + 1, f = U * 70 / (d / U + .6) / d; ax += (dx * .5 - dy) * f; ay += (dy * .5 + dx) * f; if (p !== 2 && d2 < R2v * .25){ pal[i] = 2; } } }
        for (let a = 0; a < mag; a++){ const m = attractors[a], dx = m.x - px[i], dy = m.y - py[i], d2 = dx * dx + dy * dy + U * U * .8, f = m.s * U * U * U * 220 / (d2 * Math.sqrt(d2)); ax += dx * f; ay += dy * f; }
        const ox = px[i], oy = py[i], dk = dragK[i];
        vx[i] = (vx[i] + ax * dt) * dk; vy[i] = (vy[i] + ay * dt) * dk;
        px[i] += vx[i] * dt; py[i] += vy[i] * dt;
        if (walls.length) collide(i, ox, oy);
        if (py[i] > H - 2){ py[i] = H - 2; vy[i] *= p === 1 ? -.25 : -.4; vx[i] *= .85; if (p === 1) L -= dt * 2; }
        else if (py[i] < -H){ continue; }
        if (px[i] < 0 || px[i] > W){ vx[i] *= -.5; px[i] = clamp(px[i], 0, W); }
        if (j !== i){ px[j] = px[i]; py[j] = py[i]; vx[j] = vx[i]; vy[j] = vy[i]; il[j] = il[i]; pal[j] = p; dragK[j] = dk; }
        life[j] = L; j++;
      }
      n = j;

      for (const r of rings){ r.r += U * 40 * dt; r.a -= dt * 1.6; }
      rings = rings.filter(r => r.a > 0);
      flash = Math.max(0, flash - dt * 1.5);
      if (banner.a > 0) banner.a -= dt;

      // métricas
      fAcc += dt; fN++; if (fAcc > .5){ fps = Math.round(fN / fAcc); fAcc = 0; fN = 0; }
      if (fps >= 45){ peak = Math.max(peak, n); if (api.ach){ if (n >= 5000) api.ach('p5'); if (n >= 15000) api.ach('p15'); } }
      api.score(Math.max(peak, record));
      ms = ms * .9 + (performance.now() - t0) * .1;
      api.stat(`${n.toLocaleString('es-ES')} partículas · ${fps} fps · ${TOOLS.find(x => x[0] === tool)[2].toLowerCase()}${bench ? ' · benchmark' : ''}`);
    },
    draw(c){
      const W = api.W, H = api.H;
      if (!data || cvB.width !== Math.max(40, Math.round(W * sc))) alloc();
      if (!data) return;

      // 1. desvanecer el búfer (estelas) o limpiarlo
      const len = data.length;
      if (trails){ for (let i = 0; i < len; i += 4){ data[i] = data[i] * 205 >> 8; data[i + 1] = data[i + 1] * 200 >> 8; data[i + 2] = data[i + 2] * 210 >> 8; } }
      else { for (let i = 0; i < len; i += 4){ data[i] = data[i + 1] = data[i + 2] = 0; } }

      // 2. acumular partículas (aditivo; Uint8Clamped satura solo)
      for (let i = 0; i < n; i++){
        const x = (px[i] * sc) | 0, y = (py[i] * sc) | 0;
        if (x < 0 || y < 0 || x >= bw || y >= bh) continue;
        const k = Math.min(255, life[i] * il[i] * 300) | 0, lut = LUT[pal[i]], o = (y * bw + x) << 2, q = k * 3;
        data[o] += lut[q] >> 1; data[o + 1] += lut[q + 1] >> 1; data[o + 2] += lut[q + 2] >> 1;
      }
      cB.putImageData(img, 0, 0);

      // 3. fondo + rejilla
      c.fillStyle = '#04060a'; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(54,226,255,.05)'; c.lineWidth = 1; c.beginPath();
      for (let x = 0; x < W; x += 32){ c.moveTo(x + .5, 0); c.lineTo(x + .5, H); }
      for (let y = 0; y < H; y += 32){ c.moveTo(0, y + .5); c.lineTo(W, y + .5); }
      c.stroke();

      // 4. componer búfer + bloom
      c.save(); c.globalCompositeOperation = 'lighter'; c.imageSmoothingEnabled = sc < 1;
      c.drawImage(cvB, 0, 0, W, H);
      if (bloom){
        cS.globalCompositeOperation = 'copy'; cS.drawImage(cvB, 0, 0, cvS.width, cvS.height);
        c.imageSmoothingEnabled = true; c.globalAlpha = .7; c.drawImage(cvS, 0, 0, W, H);
        c.globalAlpha = .35; c.drawImage(cvS, -W * .03, -H * .03, W * 1.06, H * 1.06);
      }
      c.restore();

      // 5. objetos vectoriales
      for (const r of rings){ c.strokeStyle = `rgba(255,200,120,${r.a * .7})`; c.lineWidth = 3; c.beginPath(); c.arc(r.x, r.y, r.r, 0, TAU); c.stroke(); }
      c.lineCap = 'round';
      for (const w of walls.concat(wallDraft ? [wallDraft] : [])){
        c.strokeStyle = w === wallDraft ? 'rgba(54,226,255,.5)' : '#36e2ff'; c.lineWidth = 4;
        c.shadowColor = '#36e2ff'; c.shadowBlur = 10;
        c.beginPath(); c.moveTo(w.x1, w.y1); c.lineTo(w.x2, w.y2); c.stroke();
      }
      c.shadowBlur = 0;
      const pulse = 1 + Math.sin(t * 6) * .15;
      for (const a of attractors){
        c.strokeStyle = 'rgba(200,120,255,.85)'; c.lineWidth = 2;
        c.beginPath(); c.arc(a.x, a.y, api.U * .7 * pulse, 0, TAU); c.stroke();
        c.beginPath(); c.arc(a.x, a.y, api.U * 1.3 * pulse, t * 2, t * 2 + 1.6); c.stroke();
        c.fillStyle = '#e9d6ff'; c.beginPath(); c.arc(a.x, a.y, 3, 0, TAU); c.fill();
      }
      for (const f of fountains){
        c.fillStyle = f.k === 'fuego' ? '#ff5a1f' : f.k === 'agua' ? '#36e2ff' : f.k === 'nieve' ? '#d8ecff' : '#3dff9a';
        c.beginPath(); c.moveTo(f.x - 7, f.y + 6); c.lineTo(f.x + 7, f.y + 6); c.lineTo(f.x + 3, f.y - 4); c.lineTo(f.x - 3, f.y - 4); c.closePath(); c.fill();
      }
      if (anvil){ /* yunque de la escena Fragua */
        const ax = W / 2, ay = H * .62;
        c.fillStyle = '#1a2230'; c.strokeStyle = '#ff5a1f'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(ax - 60, ay); c.lineTo(ax + 70, ay); c.lineTo(ax + 40, ay + 16); c.lineTo(ax + 18, ay + 16); c.lineTo(ax + 26, ay + 48); c.lineTo(ax - 26, ay + 48); c.lineTo(ax - 18, ay + 16); c.lineTo(ax - 40, ay + 16); c.closePath(); c.fill(); c.stroke();
      }
      if (pointer && tool === 'vortice'){
        c.strokeStyle = 'rgba(255,80,220,.7)'; c.lineWidth = 2;
        for (let k = 0; k < 3; k++){ c.beginPath(); c.arc(pointer.x, pointer.y, api.U * (1 + k * .9), -t * 4 + k, -t * 4 + k + 2.2); c.stroke(); }
      }
      if (bolts.length){ c.save(); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round';
        for (const b of bolts){ for (const [w, col] of [[7, `rgba(150,90,255,${b.a * .35})`], [2.5, `rgba(235,220,255,${b.a})`]]){ c.strokeStyle = col; c.lineWidth = w; c.beginPath(); b.pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.lineWidth = w * .5; for (const q of b.br){ c.beginPath(); q.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); } } }
        c.restore(); }
      if (flash > 0){ c.fillStyle = `rgba(255,220,180,${flash * .5})`; c.fillRect(0, 0, W, H); }

      // 6. HUD perfilador
      const pw = Math.min(232, W - 24), ph = 104, x0 = 12, y0 = 12;
      c.fillStyle = 'rgba(5,8,12,.78)'; rrect(x0, y0, pw, ph, 8); c.fill();
      c.strokeStyle = 'rgba(54,226,255,.25)'; c.lineWidth = 1; c.stroke();
      txt('FORJA ENGINE v5 · PERFILADOR', x0 + 10, y0 + 15, 10, '#8d9cab', 'left');
      const fc = fps >= 55 ? '#3dff9a' : fps >= 40 ? '#ffc94a' : '#ff4a4a';
      txt(`${fps}`, x0 + 10, y0 + 38, 22, fc, 'left', 'Chakra Petch, sans-serif', 700);
      txt('fps', x0 + 46, y0 + 38, 10, '#8d9cab', 'left');
      txt(`${ms.toFixed(1)} ms física`, x0 + pw - 10, y0 + 38, 11, '#c9d4de', 'right');
      txt(`${n.toLocaleString('es-ES')} / ${MAX.toLocaleString('es-ES')}`, x0 + 10, y0 + 56, 11, '#36e2ff', 'left');
      txt(`⊕${attractors.length} ⛲${fountains.length} ▬${walls.length}`, x0 + pw - 10, y0 + 56, 11, '#c9d4de', 'right');
      // gráfica de tiempos de frame (16,7 ms = línea guía)
      const gx = x0 + 10, gy = y0 + 64, gw = pw - 20, gh = 32;
      c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(gx, gy, gw, gh);
      c.strokeStyle = 'rgba(61,255,154,.35)'; c.beginPath(); c.moveTo(gx, gy + gh - 16.7 / 40 * gh); c.lineTo(gx + gw, gy + gh - 16.7 / 40 * gh); c.stroke();
      c.strokeStyle = fc; c.lineWidth = 1.5; c.beginPath();
      for (let k = 0; k < 120; k++){ const v = hist[(hi + k) % 120], X = gx + k / 119 * gw, Y = gy + gh - Math.min(1, v / 40) * gh; k ? c.lineTo(X, Y) : c.moveTo(X, Y); }
      c.stroke();

      if (bench){
        const bwid = Math.min(320, W - 40);
        c.fillStyle = 'rgba(5,8,12,.8)'; rrect(W / 2 - bwid / 2, H - 64, bwid, 46, 8); c.fill();
        txt(`BENCHMARK · ${bench.t.toFixed(1)} s`, W / 2, H - 47, 11, '#ff5a1f', 'center', 'JetBrains Mono, monospace', 700);
        txt(`mejor a ≥50 fps: ${benchBest.toLocaleString('es-ES')}`, W / 2, H - 29, 12, '#e8eef4');
      }
      if (banner.a > 0){
        const a = Math.min(1, banner.a);
        const by = Math.max(H * .2, 150); c.globalAlpha = a; txt(banner.t, W / 2, by, Math.max(16, api.U * 1.1), '#e8eef4', 'center', 'Chakra Petch, sans-serif', 700);
        if (benchMsg > 0 && best) txt(`Récord anterior en este dispositivo: ${best.toLocaleString('es-ES')}`, W / 2, by + api.U * 1.3, 12, '#8d9cab');
        c.globalAlpha = 1;
      }
      if (n === 0 && !bench && banner.a <= 0) txt('Arrastra sobre el lienzo · teclas 1–9 y 0 cambian de herramienta', W / 2, H / 2, 13, '#5d6b78');

      const now = performance.now(); if (lastDraw) { hist[hi] = now - lastDraw; hi = (hi + 1) % 120; } lastDraw = now;
    },
    destroy(){ bench = null; }
  };
};
})();
