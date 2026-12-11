/* NEOFORGE · NEON DRIFT 2088, carrera arcade en pseudo-3D
   Carretera por segmentos con curvas y colinas, tráfico, derrapes, roces,
   turbo, controles con tiempo y cuatro sectores con su propia paleta.
   Se registra en window.NF_DRIFT y lo arranca js/juegos.js. */
window.NF_DRIFT = function(api, K){
  const {clamp, rand, glow, noGlow, txt, rrect, TAU} = K;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const SEG = 200, ROAD = 2000, LANES = 3, DRAW = coarse ? 150 : 210, CAMH = 1000, DEPTH = 1 / Math.tan(50 * Math.PI / 180), PZ = CAMH * DEPTH;
  const MAXS = SEG * 60, CP = 1400, KMS = 675, LANE_X = [-2 / 3, 0, 2 / 3];
  const SECT = [
    {n:'Bahía Neón', sky:['#06021a', '#2a0838', '#5a0f52'], sun:['#ffd23a', '#ff2f9a'], gr:['#0b0318', '#0e041e'], road:['#1a0c2e', '#1d0f33'], rum:['#ff2f9a', '#2a0b3d'], edge:'#36e2ff', grid:'rgba(255,47,154,.5)', city:'#14062a', win:['#ff2f9a', '#36e2ff'], fog:'#2a0838', w:'clear', wn:'despejado'},
    {n:'Distrito Cian', sky:['#010812', '#05253a', '#0a4a63'], sun:['#d8fbff', '#36e2ff'], gr:['#020b12', '#030f19'], road:['#0b1822', '#0d1c28'], rum:['#36e2ff', '#0b2a3a'], edge:'#41f59b', grid:'rgba(54,226,255,.45)', city:'#03141f', win:['#36e2ff', '#ffffff'], fog:'#05253a', w:'rain', wn:'lluvia: menos agarre'},
    {n:'Desierto Magenta', sky:['#14030c', '#4a0c2c', '#a52a3a'], sun:['#ffe8a0', '#ff5a1f'], gr:['#1a0610', '#200814'], road:['#26101c', '#2b1220'], rum:['#ffae2b', '#3a1424'], edge:'#ffae2b', grid:'rgba(255,174,43,.4)', city:'#260a18', win:['#ffae2b', '#ff2f4a'], fog:'#4a0c2c', w:'sand', wn:'tormenta de arena: poca visibilidad'},
    {n:'Tormenta Verde', sky:['#010805', '#06301c', '#0f5a34'], sun:['#e2ffee', '#41f59b'], gr:['#020c06', '#031109'], road:['#0b1812', '#0d1d15'], rum:['#41f59b', '#0e2a1c'], edge:'#c08bff', grid:'rgba(65,245,155,.4)', city:'#04190d', win:['#41f59b', '#c08bff'], fog:'#06301c', w:'storm', wn:'tormenta eléctrica'}
  ];
  const ADS = ['NEOFORGE', 'FORJA ENGINE', 'NYX PROTOCOL', 'ABISAL', '2088', 'TERRALIA', 'FERRUM'];

  /* ---------- pista ---------- */
  const segs = [];
  const lastY = () => segs.length ? segs[segs.length - 1].p2.y : 0;
  const ease = (a, b, p) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + .5);
  function addSeg(curve, y){ const n = segs.length; segs.push({i:n, p1:{y:lastY(), z:n * SEG}, p2:{y, z:(n + 1) * SEG}, curve, spr:[], cp:n > 0 && n % CP === 0, start:n === 14}); }
  function addRoad(a, h, l, curve, hill){
    const y0 = lastY(), y1 = y0 + hill * SEG, tot = a + h + l;
    for (let i = 0; i < a; i++) addSeg(ease(0, curve, i / a), ease(y0, y1, i / tot));
    for (let i = 0; i < h; i++) addSeg(curve, ease(y0, y1, (a + i) / tot));
    for (let i = 0; i < l; i++) addSeg(ease(curve, 0, i / l), ease(y0, y1, (a + h + i) / tot));
  }
  function chunk(){
    const r = Math.random(), L = () => 20 + (Math.random() * 30 | 0), hill = () => (Math.random() < .5 ? -1 : 1) * (Math.random() < .5 ? 0 : rand(10, 40));
    const cv = () => (Math.random() < .5 ? -1 : 1) * rand(2, 6);
    if (r < .2) addRoad(10, L(), 10, 0, hill());
    else if (r < .55) addRoad(15, L(), 15, cv(), hill());
    else if (r < .75){ const c = cv(); addRoad(12, 18, 12, c, hill()); addRoad(12, 18, 12, -c, hill()); }
    else if (r < .9) addRoad(25, 25, 25, cv() * .6, (Math.random() < .5 ? -1 : 1) * rand(30, 60));
    else { addRoad(10, 10, 10, 0, 40); addRoad(10, 10, 10, 0, -40); }
  }
  function decorate(from){
    for (let i = from; i < segs.length; i++){
      const s = segs[i];
      if (i % 7 === 0){ s.spr.push({t:'lamp', o:-1.32}, {t:'lamp', o:1.32}); }
      if (i % 47 === 23) s.spr.push({t:'ad', o:(i % 94 < 47 ? -1 : 1) * 2.1, txt:ADS[(i / 47 | 0) % ADS.length]});
      if (Math.random() < .14) s.spr.push({t:'palm', o:(Math.random() < .5 ? -1 : 1) * rand(1.9, 4.5)});
      if (Math.random() < .05) s.spr.push({t:'tower', o:(Math.random() < .5 ? -1 : 1) * rand(3.5, 7)});
    }
  }
  addRoad(0, 60, 0, 0, 0);
  function ensure(n){ const f = segs.length; while (segs.length < n + DRAW + 20) chunk(); if (segs.length > f) decorate(f); }
  decorate(0); ensure(0);
  const segAt = z => segs[Math.max(0, Math.floor(z / SEG))];

  /* ---------- estado ---------- */
  let pos = 0, px = 0, speed = 0, nitro = .5, shields = 3, time = 35, inv = 0, shake = 0, sector = 0, nextCP = CP, cps = 0, bonus = 0;
  let combo = 1, comboT = 0, near = 0, driftT = 0, driftPts = 0, steer = 0, lean = 0, touch = 0, sky = 0, flash = null, banner = null;
  let rival = null, rivals = 0, boltT = 5, wx = [], cars = [], items = [], parts = [], pops = [], startT = 3.2, lastBeep = 4, braking = false, usingN = false, offroad = false, done = false, hint = 6, bounce = 0;
  const pop = (t, c = '#ffd23a', big) => pops.push({t, c, l:1.3, big});
  const ui = () => { const kmh = Math.round(speed / MAXS * 320); api.score(Math.floor(pos / SEG * 2) + bonus); if (pos / SEG / KMS >= 10 && api.ach) api.ach('km'); api.stat(`${kmh} km/h · tiempo ${Math.max(0, Math.ceil(time))} s · escudos ${'◆'.repeat(shields)}${'◇'.repeat(3 - shields)}`); };

  function spawnCar(far){
    const z = pos + (far ? rand(.75, 1) : rand(.25, 1)) * DRAW * SEG, l = (Math.random() * 3) | 0;
    cars.push({z, l, off:LANE_X[l], v:MAXS * rand(.22, .5), hue:[300, 190, 40, 140, 0, 260][(Math.random() * 6) | 0], tl:l, lt:rand(2, 6), passed:false, hit:false, kind:Math.random() < .2 ? 'truck' : 'car'});
  }
  function spawnItems(){
    const z = pos + DRAW * SEG * rand(.8, 1), l = (Math.random() * 3) | 0, r = Math.random();
    if (r < .55) for (let i = 0; i < 5; i++) items.push({z:z + i * SEG * 2.5, off:LANE_X[l], t:'coin'});
    else if (r < .9) items.push({z, off:LANE_X[l], t:'nitro'});
    else if (shields < 3) items.push({z, off:LANE_X[l], t:'shield'});
  }
  for (let i = 0; i < 5; i++) spawnCar(false);
  if (/fe-debug/.test(location.search)) window.__dr = {sec(n){ sector = n; }, spawn(){ spawnRival(); }, get rival(){ return rival; }, get st(){ return {pos, speed, sector}; }};
  for (let i = 0; i < 120; i++) wx.push({x:Math.random(), y:Math.random(), v:rand(.6, 1.4)});
  function spawnRival(){ rival = {z:pos + PZ + SEG * 30, l:1, tl:1, off:0, v:MAXS * Math.min(.9, .74 + cps * .025), hue:48, lt:2, passed:false, hit:false, kind:'rival', t:0};
    cars.push(rival); banner = {t:'¡RIVAL A LA VISTA!', s:'Adelanta al Vértice dorado antes de que escape', l:2.6}; api.snd(220, .4, 'sawtooth', .04, 200); api.music && api.music(1); }
  let itemT = 1.5;

  function crash(cr){
    if (inv > 0) return;
    shields--; inv = 1.6; shake = 1; flash = {c:'255,40,40', l:.35}; speed = Math.min(speed, cr ? cr.v * .9 : speed * .4); combo = 1; comboT = 0; api.shake && (api.shake(12, .4), api.hitstop(.08));
    api.snd(90, .4, 'sawtooth', .07, -40); api.snd(300, .15, 'square', .04, -200);
    for (let i = 0; i < 26; i++) parts.push({x:api.W / 2 + rand(-40, 40), y:api.H * .86, vx:rand(-260, 260), vy:rand(-320, -60), l:rand(.4, .9), c:i % 2 ? '#ffae2b' : '#ffffff', g:700, s:rand(2, 4)});
    if (shields <= 0){ done = true; ui(); api.over('Fuera de la pista', `Recorriste ${(pos / SEG / KMS).toFixed(1).replace('.', ',')} km, pasaste ${cps} controles y rozaste ${near} coches.`); }
  }

  return {
    key(k){ if (k === 'a' && nitro <= 0) api.snd(150, .08, 'square', .02); },
    drag(x, y, down){ touch = down ? (x < api.W / 2 ? -1 : 1) : 0; },
    update(dt){
      if (done) return;
      ensure(Math.floor((pos + PZ) / SEG));
      if (startT > 0){
        startT -= dt; const n = Math.ceil(startT - .2);
        if (n < lastBeep){ lastBeep = n; n > 0 ? api.snd(440, .15, 'square', .04) : api.snd(880, .35, 'square', .05); }
        ui(); return;
      }
      const k = api.keys, s = segAt(pos + PZ), sp = speed / MAXS;
      hint -= dt; inv -= dt; shake = Math.max(0, shake - dt * 2.2); comboT -= dt; if (comboT <= 0) combo = 1;
      if (flash){ flash.l -= dt; if (flash.l <= 0) flash = null; }
      if (banner){ banner.l -= dt; if (banner.l <= 0) banner = null; }
      usingN = k.a && nitro > 0;
      const top = MAXS * (usingN ? 1.35 : 1) * (offroad ? .45 : 1);
      braking = k.d;
      if (braking) speed -= MAXS * 1.2 * dt;
      else if (speed < top) speed += MAXS * (usingN ? .6 : k.u ? .34 : .26) * dt * (1 - .45 * Math.min(1, sp));
      if (speed > top) speed -= MAXS * (offroad ? 1.1 : .5) * dt;
      speed = Math.max(0, speed);
      if (usingN) nitro = Math.max(0, nitro - dt * .3);
      steer = (k.l || touch < 0 ? -1 : 0) + (k.r || touch > 0 ? 1 : 0);
      lean += (steer - lean) * Math.min(1, dt * 8);
      const wet = SECT[sector].w === 'rain' || SECT[sector].w === 'storm';
      px += steer * dt * 2.3 * Math.min(1, sp + .15) * (wet ? .86 : 1);
      px -= dt * 2.2 * sp * sp * s.curve * .3 * (wet ? 1.18 : 1);
      if (SECT[sector].w === 'storm'){ boltT -= dt; if (boltT <= 0){ boltT = rand(4, 9); flash = {c:'220,240,255', l:.4}; setTimeout(() => api.noise && api.noise(1.4, .09, 160, .6, -60), rand(200, 700)); } }
      px = clamp(px, -2.4, 2.4);
      offroad = Math.abs(px) > 1.08;
      if (offroad && sp > .1){ shake = Math.max(shake, .2); bounce = Math.sin(pos * .01) * 3; if (Math.random() < dt * 40) parts.push({x:api.W / 2 + rand(-60, 60), y:api.H * .93, vx:rand(-90, 90), vy:rand(-160, -40), l:.5, c:SECT[sector].gr[1] === '#0e041e' ? '#5a2a6a' : '#6a5038', g:500, s:rand(2, 5)}); } else bounce = 0;
      pos += speed * dt;
      sky += s.curve * sp * dt * .015;
      /* derrape */
      const drifting = steer !== 0 && Math.sign(steer) === Math.sign(s.curve) && Math.abs(s.curve) >= 2 && sp > .55 && !offroad;
      if (drifting){ driftT += dt; driftPts += dt * 160 * sp * combo; nitro = Math.min(1, nitro + dt * .1); if (Math.random() < dt * 50) for (const sx of [-1, 1]) parts.push({x:api.W / 2 + sx * Math.min(api.W * .07, 60), y:api.H * .93, vx:-steer * rand(60, 200), vy:rand(-120, -20), l:rand(.2, .45), c:Math.random() < .5 ? '#ffae2b' : '#ffd23a', g:300, s:2}); }
      else if (driftT > 0){ if (driftT > .6){ const v = Math.round(driftPts); bonus += v; if (v >= 3000 && api.ach) api.ach('drift'); pop(`DERRAPE +${v}`, '#ffae2b'); api.snd(660, .12, 'triangle', .03, 200); } driftT = 0; driftPts = 0; }
      /* tiempo y controles */
      time -= dt;
      if (time <= 0){ time = 0; done = true; ui(); api.over('Se acabó el tiempo', `Recorriste ${(pos / SEG / KMS).toFixed(1).replace('.', ',')} km, pasaste ${cps} controles y rozaste ${near} coches.`); return; }
      if (time < 10 && Math.floor(time) !== Math.floor(time + dt)) api.snd(300, .06, 'square', .02);
      if ((pos + PZ) / SEG >= nextCP){ nextCP += CP; cps++; if (api.ach){ api.ach('cp1'); if (cps >= 4) api.ach('cp4'); api.flash('#36e2ff', .15); api.music(Math.min(1, .4 + cps * .12)); } const add = Math.max(16, 26 - cps); time += add; sector = (sector + 1) % SECT.length; bonus += 500 * cps;
        banner = {t:'¡CONTROL SUPERADO!', s:`+${add} s · ${SECT[sector].n} · ${SECT[sector].wn}`, l:2.4}; flash = {c:'255,255,255', l:.25}; if (!rival && cps % 2 === 1) setTimeout(() => { if (!done && !rival) spawnRival(); }, 3000);
        [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => api.snd(f, .12, 'triangle', .04), i * 80)); }
      /* tráfico */
      const want = Math.min(20, 6 + cps * 2);
      while (cars.length < want) spawnCar(true);
      const me = pos + PZ;
      for (const c of cars){
        if (c.kind === 'rival'){ c.t += dt; const gap = c.z - (pos + PZ); c.lt -= dt; if (c.lt <= 0){ c.lt = gap < SEG * 8 ? .9 : rand(1.5, 3); const near = LANE_X.reduce((b, v, i) => Math.abs(v - px) < Math.abs(LANE_X[b] - px) ? i : b, 0); c.tl = gap < SEG * 8 && Math.random() < .6 ? near : clamp(c.l + (Math.random() < .5 ? -1 : 1), 0, 2); c.l = c.tl; } c.v = MAXS * Math.min(.92, .74 + cps * .025) * (gap > SEG * 60 ? .8 : 1); }
        else { c.lt -= dt; if (c.lt <= 0){ c.lt = rand(3, 7); if (Math.random() < .5) c.tl = clamp(c.l + (Math.random() < .5 ? -1 : 1), 0, 2); c.l = c.tl; } }
        c.off += (LANE_X[c.tl] - c.off) * Math.min(1, dt * 1.5);
        c.z += c.v * dt;
        const dz = c.z - me, w = c.kind === 'truck' ? .42 : .36;
        if (!c.hit && dz > -SEG * .4 && dz < SEG * .7 && Math.abs(px - c.off) < w){ c.hit = true; crash(c); c.z += SEG * 3; }
        if (c.kind === 'rival' && !c.passed && dz < -SEG * .5){ c.passed = true; rival = null; rivals++; bonus += 1500; time += 6; nitro = 1; banner = {t:'¡RIVAL SUPERADO!', s:'+1.500 puntos · +6 s · turbo lleno', l:2.6}; api.ach && api.ach('rival'); api.flash && api.flash('#ffd23a', .25); [659, 784, 988, 1318].forEach((f, i) => setTimeout(() => api.snd(f, .14, 'triangle', .045), i * 90)); continue; }
        if (!c.passed && dz < -SEG * .5){ c.passed = true; if (!c.hit && Math.abs(px - c.off) < .62 && sp > .5){ near++; combo = Math.min(5, combo + 1); comboT = 3; if (combo >= 5 && api.ach) api.ach('combo'); const v = 100 * combo; bonus += v; nitro = Math.min(1, nitro + .12); pop(`¡ROCE! +${v}`, '#36e2ff'); api.snd(990, .08, 'triangle', .03, 300); } }
      }
      if (rival && rival.z > pos + (DRAW + 30) * SEG){ rival.gone = true; rival = null; banner = {t:'EL RIVAL SE ESCAPA', s:'Volverá en el próximo control', l:2.2}; }
      cars = cars.filter(c => !c.gone && c.z > pos - SEG * 2 && c.z < pos + (DRAW + 40) * SEG);
      itemT -= dt; if (itemT <= 0){ itemT = rand(1.2, 2.6); spawnItems(); }
      for (const it of items){ const dz = it.z - me; if (!it.got && dz > -SEG * .4 && dz < SEG * .7 && Math.abs(px - it.off) < .3){ it.got = true;
        if (it.t === 'coin'){ bonus += 50 * combo; api.snd(1320, .06, 'triangle', .03, 200); }
        if (it.t === 'nitro'){ nitro = Math.min(1, nitro + .4); pop('TURBO +40 %', '#36e2ff'); api.snd(700, .2, 'sine', .04, 600); }
        if (it.t === 'shield'){ shields = Math.min(3, shields + 1); pop('ESCUDO +1', '#41f59b'); api.snd(520, .25, 'triangle', .04, 400); } } }
      items = items.filter(it => !it.got && it.z > pos);
      for (const p of parts){ p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; }
      parts = parts.filter(p => p.l > 0);
      for (const p of pops) p.l -= dt; pops = pops.filter(p => p.l > 0);
      ui();
    },
    draw(c){
      const W = api.W, H = api.H, P = SECT[sector], T = performance.now() / 1000, HZ = H * .46;
      c.save();
      if (shake > 0) c.translate(rand(-7, 7) * shake, rand(-4, 4) * shake);
      /* cielo, sol y ciudad con paralaje */
      const g = c.createLinearGradient(0, 0, 0, H * .62); g.addColorStop(0, P.sky[0]); g.addColorStop(.6, P.sky[1]); g.addColorStop(1, P.sky[2]);
      c.fillStyle = g; c.fillRect(-10, -10, W + 20, H + 20);
      for (let i = 0; i < 40; i++){ const x = ((i * 137.5 + sky * W * .1) % (W + 20) + W + 20) % (W + 20) - 10, y = (i * 53) % (HZ * .7); c.fillStyle = `rgba(255,255,255,${.25 + .25 * Math.sin(T * 2 + i)})`; c.fillRect(x, y, 1.5, 1.5); }
      const sr = Math.min(W, H) * .2, sx = W / 2 - sky * W * .05 % W, sg = c.createLinearGradient(0, HZ - sr, 0, HZ); sg.addColorStop(0, P.sun[0]); sg.addColorStop(1, P.sun[1]);
      glow(P.sun[1], 40); c.fillStyle = sg; c.beginPath(); c.arc(sx, HZ, sr, Math.PI, 0); c.fill(); noGlow();
      c.fillStyle = P.sky[2]; for (let i = 0; i < 7; i++) c.fillRect(sx - sr, HZ - sr * .6 + i * sr * .09, sr * 2, 1.5 + i * 1.1);
      const layer = (k, hMax, col, wins) => { const off = ((sky * W * k) % 120 + 120) % 120; c.fillStyle = col; for (let x = -120 - off; x < W + 120; x += 24){ const id = Math.floor((x + off + sky * W * k) / 24), h = (((id * 9301 + 49297) % 233280) / 233280) * hMax + hMax * .25; c.fillRect(x, HZ - h, 22, h + 2);
        if (wins) for (let wy = HZ - h + 6; wy < HZ - 4; wy += 7) for (let wx = 3; wx < 20; wx += 6) if (((id * 7 + wy * 3 + wx) % 11) < 3){ c.fillStyle = P.win[(id + wx) % 2]; c.globalAlpha = .55; c.fillRect(x + wx, wy, 2.5, 2.5); c.globalAlpha = 1; c.fillStyle = col; } } };
      layer(.25, H * .1, P.city + 'aa', false); layer(.6, H * .16, P.city, true);
      /* carretera */
      const base = segAt(pos), bp = (pos % SEG) / SEG, ps = segAt(pos + PZ), pp = ((pos + PZ) % SEG) / SEG, py = ps.p1.y + (ps.p2.y - ps.p1.y) * pp, camY = py + CAMH;
      let maxy = H, x = 0, dx = -(base.curve * bp);
      const proj = (p, cx, cz) => { const cz2 = p.z - cz; p.cz = cz2; p.sc = DEPTH / cz2; p.sx = W / 2 + p.sc * -cx * W / 2; p.sy = HZ + H * .04 - p.sc * (p.y - camY) * H / 2; p.sw = p.sc * ROAD * W / 2; };
      const poly = (x1, y1, x2, y2, x3, y3, x4, y4, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.lineTo(x4, y4); c.closePath(); c.fill(); };
      const vis = [];
      for (let n = 0; n < DRAW; n++){
        const s = segs[base.i + n]; if (!s) break;
        proj(s.p1, px * ROAD - x, pos - (n === 0 ? 0 : 0)); proj(s.p2, px * ROAD - x - dx, pos);
        s.clip = maxy; x += dx; dx += s.curve;
        if (s.p1.cz <= DEPTH || s.p2.sy >= s.p1.sy || s.p2.sy >= maxy) continue;
        vis.push(s);
        const a = Math.floor(s.i / 3) % 2, x1 = s.p1.sx, y1 = s.p1.sy, w1 = s.p1.sw, x2 = s.p2.sx, y2 = s.p2.sy, w2 = s.p2.sw, r1 = w1 / 6, r2 = w2 / 6;
        c.fillStyle = P.gr[a]; c.fillRect(0, y2, W, y1 - y2 + 1);
        if (n < 90) for (const o of [1.7, 2.5, 3.6, 5]) for (const sd of [-1, 1]){ const gx1 = x1 + sd * w1 * o, gx2 = x2 + sd * w2 * o, gw1 = Math.max(.6, w1 * .012), gw2 = Math.max(.6, w2 * .012); poly(gx1 - gw1, y1, gx1 + gw1, y1, gx2 + gw2, y2, gx2 - gw2, y2, P.grid); }
        if (a && n < 120) c.fillStyle = P.grid, c.globalAlpha = .35, c.fillRect(0, y2, W, Math.max(1, (y1 - y2) * .12)), c.globalAlpha = 1;
        poly(x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, P.rum[a]);
        poly(x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, P.rum[a]);
        poly(x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, P.road[a]);
        const e1 = w1 * .025, e2 = w2 * .025;
        poly(x1 - w1, y1, x1 - w1 + e1, y1, x2 - w2 + e2, y2, x2 - w2, y2, P.edge); poly(x1 + w1 - e1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 - e2, y2, P.edge);
        if (a){ const l1 = w1 / 40, l2 = w2 / 40; for (let ln = 1; ln < LANES; ln++){ const lx1 = x1 - w1 + w1 * 2 / LANES * ln, lx2 = x2 - w2 + w2 * 2 / LANES * ln; poly(lx1 - l1, y1, lx1 + l1, y1, lx2 + l2, y2, lx2 - l2, y2, 'rgba(255,255,255,.7)'); } }
        const fog = Math.pow(n / DRAW, 1.6); if (fog > .02){ c.globalAlpha = fog; c.fillStyle = P.fog; c.fillRect(0, y2, W, y1 - y2 + 1); c.globalAlpha = 1; }
        maxy = y1;
      }
      /* objetos de atrás hacia delante */
      const byS = new Map(); const put = (o, z) => { const i = Math.floor(z / SEG); if (!byS.has(i)) byS.set(i, []); byS.get(i).push(o); };
      for (const cr of cars) put(cr, cr.z); for (const it of items) put(it, it.z);
      for (let n = vis.length - 1; n >= 0; n--){
        const s = vis[n], k1 = s.p1.sc * W / 2, fogA = 1 - Math.pow(Math.max(0, (s.i - base.i) / DRAW), 2) * .8;
        c.save(); c.beginPath(); c.rect(-20, -20, W + 40, s.clip + 20); c.clip(); c.globalAlpha = fogA;
        for (const sp of s.spr) drawSpr(c, sp, s.p1.sx + k1 * sp.o * ROAD, s.p1.sy, k1, P, T);
        if (s.cp || s.start) drawGate(c, s.p1.sx, s.p1.sy, k1, s.start ? 'SALIDA' : 'CONTROL', P);
        for (const o of byS.get(s.i) || []){ const f = (o.z % SEG) / SEG, sc = s.p1.sc + (s.p2.sc - s.p1.sc) * f, kk = sc * W / 2, ox = s.p1.sx + (s.p2.sx - s.p1.sx) * f + kk * o.off * ROAD, oy = s.p1.sy + (s.p2.sy - s.p1.sy) * f;
          if (o.t) drawItem(c, o, ox, oy, kk, T); else { drawCar(c, ox, oy, kk * (o.kind === 'truck' ? 820 : o.kind === 'rival' ? 760 : 700), o.hue, {kind:o.kind, small:kk * 700 < 40, rival:o.kind === 'rival', T}); if (o.kind === 'rival' && kk * 700 > 14) txt('RIVAL', ox, oy - kk * 760 * .62 - 12, Math.max(9, kk * 700 * .12), '#ffd23a', 'center', 'Chakra Petch, sans-serif', 700); } }
        c.restore();
      }
      /* clima */
      const WX = P.w;
      if (WX === 'rain' || WX === 'storm'){ c.strokeStyle = WX === 'storm' ? 'rgba(200,255,225,.28)' : 'rgba(170,230,255,.28)'; c.lineWidth = 1.2; c.beginPath(); const sl = .25 + steer * .1; for (const d of wx){ d.y += .028 * d.v * (1 + speed / MAXS); d.x -= sl * .01 * d.v; if (d.y > 1){ d.y = 0; d.x = Math.random() * 1.2 - .1; } if (d.x < -.1) d.x += 1.2; const X = d.x * W, Y = d.y * H; c.moveTo(X, Y); c.lineTo(X + sl * 18, Y + 18 * d.v); } c.stroke(); }
      if (WX === 'sand'){ const hz = c.createLinearGradient(0, HZ - H * .1, 0, H); hz.addColorStop(0, 'rgba(200,110,60,.42)'); hz.addColorStop(.5, 'rgba(160,80,50,.18)'); hz.addColorStop(1, 'rgba(160,80,50,.05)'); c.fillStyle = hz; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,200,150,.45)'; for (const d of wx){ d.x -= .008 * d.v * (1 + speed / MAXS); d.y += Math.sin(T * 2 + d.v * 9) * .0015; if (d.x < 0){ d.x = 1; d.y = Math.random(); } c.fillRect(d.x * W, d.y * H, 2 * d.v, 1.2); } }
      /* coche del jugador */
      if (!(inv > 0 && Math.floor(T * 14) % 2)){
        const cw = Math.min(W * .2, H * .36, 300), cy = H * .955 + bounce;
        drawCar(c, W / 2, cy, cw, 315, {player:1, lean, brake:braking, nitro:usingN, T});
      }
      for (const p of parts){ c.globalAlpha = Math.min(1, p.l * 2.5); c.fillStyle = p.c; c.fillRect(p.x, p.y, p.s, p.s); } c.globalAlpha = 1;
      if (usingN){ c.strokeStyle = 'rgba(200,240,255,.35)'; c.lineWidth = 1.5; for (let i = 0; i < 18; i++){ const a = rand(0, TAU), r1 = rand(.35, .55) * W, r2 = r1 + rand(40, 120); c.beginPath(); c.moveTo(W / 2 + Math.cos(a) * r1, HZ + Math.sin(a) * r1 * .6); c.lineTo(W / 2 + Math.cos(a) * r2, HZ + Math.sin(a) * r2 * .6); c.stroke(); } }
      c.restore();
      if (flash){ c.fillStyle = `rgba(${flash.c},${flash.l * .9})`; c.fillRect(0, 0, W, H); }
      /* interfaz */
      const kmh = Math.round(speed / MAXS * 320), m = Math.min(1, W / 700);
      c.fillStyle = 'rgba(5,4,14,.72)'; rrect(10, 10, 150 * m + 40, 74 * m + 22, 10); c.fill();
      txt('TIEMPO', 22, 24, 11, '#c4d0db', 'left', 'JetBrains Mono, monospace', 700);
      txt(String(Math.ceil(time)), 22, 24 + 26 * m + 4, Math.round(38 * m + 6), time < 10 && Math.floor(T * 4) % 2 ? '#ff2f4a' : '#ffd23a', 'left', 'Chakra Petch, sans-serif', 700);
      txt(P.n + ' · ' + '◆'.repeat(shields) + '◇'.repeat(3 - shields), 22, 24 + 60 * m + 8, 11, '#36e2ff', 'left', 'JetBrains Mono, monospace', 700);
      const bx = W - 10 - (150 * m + 40);
      c.fillStyle = 'rgba(5,4,14,.72)'; rrect(bx, 10, 150 * m + 40, 74 * m + 22, 10); c.fill();
      txt(String(kmh), W - 70 * m - 10, 24 + 26 * m + 4, Math.round(38 * m + 6), usingN ? '#36e2ff' : '#ffffff', 'right', 'Chakra Petch, sans-serif', 700);
      txt('KM/H', W - 22, 24 + 26 * m + 8, 11, '#c4d0db', 'right', 'JetBrains Mono, monospace', 700);
      const nw = 150 * m + 16, ny = 24 + 60 * m + 4; c.fillStyle = '#1a1030'; c.fillRect(bx + 12, ny, nw, 7); c.fillStyle = usingN ? '#ffffff' : '#36e2ff'; c.fillRect(bx + 12, ny, nw * nitro, 7);
      txt('TURBO', bx + 12, ny - 9, 10, '#36e2ff', 'left', 'JetBrains Mono, monospace', 700);
      const left = Math.max(0, (nextCP - (pos + PZ) / SEG) / KMS);
      txt(`control en ${left.toFixed(1).replace('.', ',')} km`, W / 2, 22, 12, '#e4ecf3', 'center', 'JetBrains Mono, monospace', 700);
      if (rival){ const gm = Math.max(0, Math.round((rival.z - pos - PZ) / SEG * 5)); txt(`RIVAL a ${gm} m`, W / 2, combo > 1 ? 66 : 44, 13, '#ffd23a', 'center', 'JetBrains Mono, monospace', 700); }
      if (combo > 1){ txt(`COMBO x${combo}`, W / 2, 44, 16, '#36e2ff', 'center', 'Chakra Petch, sans-serif', 700); }
      if (driftT > .3) txt(`DERRAPE ${Math.round(driftPts)}`, W / 2, H * .62, 18, '#ffae2b', 'center', 'Chakra Petch, sans-serif', 700);
      pops.forEach((p, i) => { c.globalAlpha = Math.min(1, p.l * 2); txt(p.t, W / 2, H * .56 - (1.3 - p.l) * 50 - i * 22, 18, p.c, 'center', 'Chakra Petch, sans-serif', 700); }); c.globalAlpha = 1;
      if (banner){ const a = Math.min(1, banner.l * 2, (2.4 - banner.l) * 5); c.globalAlpha = Math.max(0, a); const bw = Math.min(W - 24, 460); c.fillStyle = 'rgba(5,4,14,.8)'; rrect(W / 2 - bw / 2, H * .25 - 34, bw, 68, 12); c.fill(); txt(banner.t, W / 2, H * .25 - 9, Math.min(26, bw / 15), '#41f59b', 'center', 'Chakra Petch, sans-serif', 700); txt(banner.s, W / 2, H * .25 + 17, 12, '#e4ecf3'); c.globalAlpha = 1; }
      if (startT > 0){ const n = Math.ceil(startT - .2); txt(n > 0 ? String(n) : '¡YA!', W / 2, H * .36, Math.min(110, H * .18), n > 0 ? '#ffd23a' : '#41f59b', 'center', 'Chakra Petch, sans-serif', 700); }
      if (hint > 0 && startT <= 0){ c.globalAlpha = Math.min(1, hint); txt(coarse ? 'Mantén pulsado un lado para girar · ⚡ turbo' : '← → girar · ↑ acelerar · ↓ frenar · Espacio turbo', W / 2, H * .7, 13, '#e4ecf3'); c.globalAlpha = 1; }
    }
  };

  /* ---------- dibujo de sprites ---------- */
  function drawCar(c, x, y, w, hue, o){
    if (w < 3) return;
    const h = w * .46, lean = (o.lean || 0) * .05, body = `hsl(${hue} 55% 13%)`, neon = `hsl(${hue} 95% 62%)`;
    c.save(); c.translate(x, y); c.rotate(lean);
    c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(0, 0, w * .55, h * .12, 0, 0, TAU); c.fill();
    c.fillStyle = '#05030a'; c.fillRect(-w * .48, -h * .2, w * .17, h * .2); c.fillRect(w * .31, -h * .2, w * .17, h * .2);
    if (o.kind === 'truck'){
      c.fillStyle = body; c.fillRect(-w * .5, -h * 1.5, w, h * 1.35);
      c.strokeStyle = neon; c.lineWidth = Math.max(1, w * .015); c.strokeRect(-w * .5, -h * 1.5, w, h * 1.35);
      c.fillStyle = neon; c.globalAlpha = .4; c.fillRect(-w * .44, -h * 1.38, w * .88, h * .08); c.globalAlpha = 1;
      c.fillStyle = '#ff2f4a'; c.fillRect(-w * .46, -h * .36, w * .14, h * .1); c.fillRect(w * .32, -h * .36, w * .14, h * .1);
      c.restore(); return;
    }
    c.fillStyle = body; c.beginPath(); c.moveTo(-w * .5, -h * .14); c.lineTo(-w * .5, -h * .5); c.lineTo(-w * .36, -h * .62); c.lineTo(w * .36, -h * .62); c.lineTo(w * .5, -h * .5); c.lineTo(w * .5, -h * .14); c.closePath(); c.fill();
    if (!o.small){ glow(neon, o.player ? 16 : 8); } c.strokeStyle = neon; c.lineWidth = Math.max(1, w * (o.player ? .012 : .015)); c.stroke(); noGlow();
    c.fillStyle = o.player ? '#0a1830' : `hsl(${hue} 40% 8%)`; c.beginPath(); c.moveTo(-w * .32, -h * .62); c.lineTo(-w * .22, -h); c.lineTo(w * .22, -h); c.lineTo(w * .32, -h * .62); c.closePath(); c.fill();
    if (!o.small){ c.fillStyle = 'rgba(54,226,255,.35)'; c.beginPath(); c.moveTo(-w * .27, -h * .66); c.lineTo(-w * .2, -h * .94); c.lineTo(w * .2, -h * .94); c.lineTo(w * .27, -h * .66); c.closePath(); c.fill(); }
    const tl = o.brake ? '#ffffff' : '#ff2f4a';
    if (!o.small) glow('#ff2f4a', o.brake ? 26 : 12);
    c.fillStyle = tl; c.fillRect(-w * .46, -h * .44, w * .3, h * .09); c.fillRect(w * .16, -h * .44, w * .3, h * .09);
    c.fillStyle = '#ff2f4a'; c.globalAlpha = .6; c.fillRect(-w * .16, -h * .42, w * .32, h * .04); c.globalAlpha = 1; noGlow();
    if (o.rival && !o.small){ c.fillStyle = '#ffd23a'; c.fillRect(-w * .54, -h * .7, w * 1.08, h * .07); c.fillRect(-w * .5, -h * .66, w * .05, h * .1); c.fillRect(w * .45, -h * .66, w * .05, h * .1); }
    if (o.player){
      c.fillStyle = '#e4ecf3'; c.fillRect(-w * .08, -h * .3, w * .16, h * .08); c.fillStyle = '#0a0612'; txt('2088', 0, -h * .26, Math.max(6, w * .035), '#0a0612', 'center', 'JetBrains Mono, monospace', 700);
      c.fillStyle = '#ff2f9a'; c.fillRect(-w * .52, -h * .66, w * 1.04, h * .05);
      if (o.nitro){ for (const sx of [-.22, .22]){ const fl = h * (.35 + Math.random() * .3); const gr = c.createLinearGradient(0, -h * .12, 0, -h * .12 + fl); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.3, '#36e2ff'); gr.addColorStop(1, 'rgba(54,226,255,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(w * sx - w * .05, -h * .14); c.lineTo(w * sx + w * .05, -h * .14); c.lineTo(w * sx, -h * .14 + fl); c.fill(); } }
    }
    c.restore();
  }
  function drawSpr(c, sp, x, y, k, P, T){
    if (sp.t === 'lamp'){ const h = 1700 * k, w = Math.max(1, 40 * k); if (h < 2) return; c.fillStyle = '#1c1830'; c.fillRect(x - w / 2, y - h, w, h); const ax = sp.o < 0 ? 1 : -1;
      c.fillRect(Math.min(x, x + ax * 300 * k), y - h, 300 * k, w); c.fillStyle = P.edge; c.globalAlpha *= 1; const lx = x + ax * 300 * k; c.fillRect(lx - 70 * k, y - h, 140 * k, Math.max(1, 30 * k));
      if (h > 30){ c.save(); c.globalAlpha *= .09; c.fillStyle = P.edge; c.beginPath(); c.moveTo(lx - 60 * k, y - h); c.lineTo(lx + 60 * k, y - h); c.lineTo(lx + 400 * k, y); c.lineTo(lx - 400 * k, y); c.fill(); c.restore(); } return; }
    if (sp.t === 'ad'){ const w = 2600 * k, h = 1100 * k, top = y - 2600 * k; if (w < 4) return; c.fillStyle = '#1c1830'; c.fillRect(x - w * .35, top + h, Math.max(1, 60 * k), 1500 * k); c.fillRect(x + w * .33, top + h, Math.max(1, 60 * k), 1500 * k);
      c.fillStyle = '#0a0616'; c.fillRect(x - w / 2, top, w, h); c.strokeStyle = P.rum[0]; c.lineWidth = Math.max(1, 40 * k); c.strokeRect(x - w / 2, top, w, h);
      if (w > 60) txt(sp.txt, x, top + h / 2, Math.max(7, h * .38), Math.floor(T * 2 + x) % 7 ? P.edge : P.rum[0], 'center', 'Chakra Petch, sans-serif', 700); return; }
    if (sp.t === 'palm'){ const h = 2200 * k; if (h < 3) return; c.strokeStyle = '#120a1c'; c.lineWidth = Math.max(1, 90 * k); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 300 * k, y - h * .5, x + 150 * k, y - h); c.stroke();
      c.strokeStyle = P.edge; c.globalAlpha *= .55; c.lineWidth = Math.max(1, 60 * k); for (let i = 0; i < 6; i++){ const a = -Math.PI / 2 + (i - 2.5) * .55; c.beginPath(); c.moveTo(x + 150 * k, y - h); c.quadraticCurveTo(x + 150 * k + Math.cos(a) * 600 * k, y - h + Math.sin(a) * 500 * k, x + 150 * k + Math.cos(a) * 1000 * k, y - h + 500 * k); c.stroke(); } return; }
    if (sp.t === 'tower'){ const w = 1600 * k, h = 9000 * k; if (w < 3) return; c.fillStyle = P.city; c.fillRect(x - w / 2, y - h, w, h); c.fillStyle = P.win[0]; c.globalAlpha *= .6; for (let wy = y - h + 300 * k; wy < y - 200 * k; wy += 500 * k) for (let wx = -2; wx <= 2; wx++) if ((Math.floor(wy) + wx * 3) % 3) c.fillRect(x + wx * 280 * k - 60 * k, wy, 120 * k, 160 * k); }
  }
  function drawGate(c, x, y, k, label, P){
    const w = 2 * ROAD * k * 1.25, h = 2600 * k; if (w < 6) return;
    c.fillStyle = '#1c1830'; c.fillRect(x - w / 2 - 120 * k, y - h, 240 * k, h); c.fillRect(x + w / 2 - 120 * k, y - h, 240 * k, h);
    c.fillStyle = '#0a0616'; c.fillRect(x - w / 2, y - h, w, 500 * k); c.strokeStyle = P.edge; c.lineWidth = Math.max(1, 50 * k); c.strokeRect(x - w / 2, y - h, w, 500 * k);
    if (w > 80) txt(label, x, y - h + 250 * k, Math.max(8, 300 * k), '#ffd23a', 'center', 'Chakra Petch, sans-serif', 700);
  }
  function drawItem(c, it, x, y, k, T){
    const s = 260 * k, cy = y - 420 * k + Math.sin(T * 5 + it.z) * 60 * k; if (s < 1.5) return;
    if (it.t === 'coin'){ const sw = Math.abs(Math.cos(T * 4 + it.z * .01)); glow('#ffd23a', 10); c.fillStyle = '#ffd23a'; c.beginPath(); c.moveTo(x, cy - s); c.lineTo(x + s * .7 * sw + 1, cy); c.lineTo(x, cy + s); c.lineTo(x - s * .7 * sw - 1, cy); c.fill(); noGlow(); return; }
    if (it.t === 'nitro'){ glow('#36e2ff', 16); c.fillStyle = '#36e2ff'; c.beginPath(); c.arc(x, cy, s, 0, TAU); c.fill(); noGlow(); if (s > 6) txt('⚡', x, cy + 1, s * 1.2, '#06021a', 'center'); return; }
    if (it.t === 'shield'){ glow('#41f59b', 16); c.fillStyle = '#41f59b'; c.beginPath(); for (let i = 0; i < 6; i++){ const a = i / 6 * TAU + Math.PI / 6; c.lineTo(x + Math.cos(a) * s, cy + Math.sin(a) * s); } c.fill(); noGlow(); }
  }
};
