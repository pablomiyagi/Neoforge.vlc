/* NEOFORGE · ABISAL, descenso a la fosa con luz limitada
   Cinco zonas de profundidad, cuatro criaturas, sonar, pulso eléctrico,
   bengalas, tesoros y una oscuridad real que solo abre tu foco.
   Se registra en window.NF_ABISAL y lo arranca js/juegos.js. */
window.NF_ABISAL = function(api, K){
  const {clamp, rand, glow, noGlow, txt, rrect, TAU} = K;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const ZONES = [
    {m:0, n:'Zona iluminada', top:[195, 70, 26], bot:[205, 75, 14], amb:.38, rock:'#0d2430', edge:'rgba(120,220,255,.35)'},
    {m:200, n:'Zona crepuscular', top:[205, 70, 14], bot:[215, 78, 8], amb:.72, rock:'#0a1824', edge:'rgba(54,226,255,.3)'},
    {m:1000, n:'Zona de medianoche', top:[220, 70, 7], bot:[230, 80, 4], amb:.9, rock:'#08111b', edge:'rgba(150,120,255,.28)'},
    {m:4000, n:'Zona abisal', top:[250, 60, 5], bot:[260, 70, 2], amb:.95, rock:'#0a0a16', edge:'rgba(255,90,200,.28)'},
    {m:6000, n:'Fosa hadal', top:[280, 50, 4], bot:[290, 60, 1.5], amb:.97, rock:'#100812', edge:'rgba(255,90,31,.3)'}
  ];
  const UPK = 'nf-abisal-up', UPS = [
    {k:'casco', n:'Casco reforzado', d:'+1 de casco máximo', max:2, ic:'◆'},
    {k:'bat', n:'Batería de litio', d:'La batería dura un 15 % más', max:3, ic:'▮'},
    {k:'foco', n:'Foco de xenón', d:'Tu luz llega un 12 % más lejos', max:3, ic:'◐'},
    {k:'beng', n:'Bengalas extra', d:'+1 bengala al empezar', max:3, ic:'✦'},
    {k:'son', n:'Sonar rápido', d:'El sonar recarga 1,5 s antes', max:2, ic:'◉'}], COST = [6, 14, 28];
  let store = {perlas:0, lv:{}}; try { store = Object.assign(store, JSON.parse(localStorage.getItem(UPK) || '{}')); store.lv = store.lv || {}; } catch (e) {}
  const LV = k => store.lv[k] || 0, saveStore = () => { try { localStorage.setItem(UPK, JSON.stringify(store)); } catch (e) {} };
  let phase = 'dock', maxHull = 3, runPearls = 0, boss = null, bossIx = 0, trail = [];
  const BOSS_AT = [2500, 5500];
  const a0 = rand(0, 9), b0 = rand(0, 9);
  let depth = 0, speed = 60, hull = 3, battery = 1, flares = 2, flare = 0, inv = 0, bonus = 0, treasures = 0, zone = 0, banner = {t:ZONES[0].n, s:'Desciende todo lo que puedas', l:2.6};
  let foes = [], items = [], snow = [], bubbles = [], sparks = [], pops = [], spawnT = .5, sonarCd = 0, pulseCd = 0, sonar = null, pulse = null, shake = 0, dirx = 0, diry = 1, stunAll = 0;
  const p = {x:api.W / 2, y:api.H * .3, vx:0, vy:0, ang:0};
  for (let i = 0; i < 90; i++) snow.push({x:Math.random(), y:Math.random(), s:rand(.4, 1.8), l:Math.random() < .5 ? .25 : .6});
  const meters = () => depth / 2;
  const zoneAt = m => { let z = 0; ZONES.forEach((Z, i) => { if (m >= Z.m) z = i; }); return z; };
  const walls = yw => { const W = api.W, gap = clamp(W * .88 - yw * .000035 * W + Math.sin(yw * .0017 + b0) * W * .12, W * .4, W * .92), ctr = W / 2 + Math.sin(yw * .0028 + a0) * (W - gap) * .45 + Math.sin(yw * .011 + b0) * W * .035; return [ctr - gap / 2, ctr + gap / 2]; };
  const pop = (x, y, t, c) => pops.push({x, y, t, c, l:1.1});
  const light = () => api.U * (2 + 4.4 * battery) * (zone ? 1 : 1.15) * (1 + LV('foco') * .12);
  const dark = document.createElement('canvas'), dctx = dark.getContext('2d');

  function hit(src){
    if (inv > 0 || src && src.stun > 0) return;
    hull--; inv = 1.4; shake = .8; api.shake && (api.shake(9, .35), api.flash('#ff3030', .3), api.hitstop(.07)); api.snd(110, .3, 'sawtooth', .06, -40); api.snd(60, .4, 'sine', .05);
    for (let i = 0; i < 14; i++) sparks.push({x:p.x, y:p.y, vx:rand(-160, 160), vy:rand(-160, 160), l:rand(.3, .6), c:'#ffd23a'});
    if (hull <= 0){ const earn = runPearls + Math.floor(meters() / 400); store.perlas += earn; saveStore();
      api.over('Casco destruido', `Alcanzaste ${Math.floor(meters()).toLocaleString('es-ES')} m de profundidad (${ZONES[zone].n.toLowerCase()}) y recuperaste ${treasures} tesoros. Ganas ${earn} perlas para mejorar el batiscafo (tienes ${store.perlas}).`); }
  }
  function useSonar(){ if (phase !== 'dive') return; if (sonarCd > 0){ api.snd(150, .06, 'square', .02); return; } sonarCd = 6 - LV('son') * 1.5; sonar = {r:0}; api.snd(1200, .5, 'sine', .04, -700); setTimeout(() => api.snd(1200, .4, 'sine', .015, -700), 350); }
  function usePulse(){ if (phase !== 'dive') return; if (pulseCd > 0 || battery < .12){ api.snd(150, .06, 'square', .02); return; } pulseCd = 3.5; battery -= .12; pulse = {r:0}; api.snd(90, .35, 'sawtooth', .05, 400); const R = api.U * 4.5;
    for (const f of foes) if (Math.hypot(f.x - p.x, f.y - depth - p.y) < R){ f.stun = 2.6; f.vx = f.vy = 0; }
    if (boss && boss.st !== 'flee' && boss.stun <= 0 && Math.hypot(boss.x - p.x, boss.y - p.y) < R + api.U){ boss.hp--; boss.stun = 1.6; boss.st = 'circle'; boss.t = 0; api.shake(12, .4); api.flash('#9fe6ff', .3); api.hitstop(.1); api.snd(70, .6, 'sawtooth', .07, -30);
      for (let i = 0; i < 26; i++) sparks.push({x:boss.x, y:boss.y, vx:rand(-240, 240), vy:rand(-240, 240), l:rand(.3, .8), c:'#9fe6ff'});
      if (boss.hp <= 0) bossEnd(true); else banner = {t:`¡IMPACTO! ${boss.hp} más`, s:'Aguanta y vuelve a soltarle el pulso', l:1.4}; } }
  function bossEnd(won){
    boss.st = 'flee'; boss.t = 0;
    if (won){ bonus += 1500; runPearls += 8; banner = {t:'LEVIATÁN AHUYENTADO', s:'+1.500 puntos · +8 perlas', l:3}; api.ach && api.ach('levi'); [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => api.snd(f, .16, 'triangle', .05), i * 110)); }
    else { bonus += 500; banner = {t:'EL LEVIATÁN SE RETIRA', s:'Has sobrevivido · +500 puntos', l:2.6}; }
    api.music && api.music(Math.min(1, .3 + zone * .2)); }
  function startBoss(){ const W = api.W, H = api.H; boss = {x:W / 2, y:H + api.U * 6, hp:3 + bossIx, t:0, st:'enter', life:32, stun:0, ang:-Math.PI / 2, ox:0, oy:0, dx:0, dy:0, orb:0}; trail = []; bossIx++;
    banner = {t:'¡LEVIATÁN!', s:'Esquiva sus embestidas y suéltale el pulso (E) cuando esté cerca', l:3.2}; api.music && api.music(1); api.shake(8, .6); api.snd(45, 1.6, 'sawtooth', .08, -10); api.noise && api.noise(1.2, .08, 200, .7, -100); }
  function dock(){
    if (phase !== 'dock') return;
    const row = (u) => { const l = LV(u.k), c = COST[l]; return `<div class="ab-up"><b>${u.ic} ${u.n} <em>${'●'.repeat(l)}${'○'.repeat(u.max - l)}</em></b><span>${u.d}</span>${l >= u.max ? '<button type="button" class="btn sm" disabled>Máximo</button>' : `<button type="button" class="btn sm ${store.perlas >= c ? 'main' : ''}" data-up="${u.k}" ${store.perlas >= c ? '' : 'disabled'}>Mejorar · ${c} ◯</button>`}</div>`; };
    api.panel(`<div class="tp ab-dock"><h3>Taller del batiscafo</h3><p class="tp-sub">Tienes <b>${store.perlas}</b> perlas. Las ganas con perlas, cofres, profundidad y jefes.</p><button type="button" class="btn main ab-go" data-go>⬇ Sumergirse</button><p class="tp-d">${coarse ? 'O pulsa ✦' : 'Teclado: Intro o Espacio'} para sumergirte.</p>${UPS.map(row).join('')}</div>`);
  }
  function dive(){ if (phase !== 'dock') return; phase = 'dive'; api.panel(null); maxHull = 3 + LV('casco'); hull = maxHull; flares = 2 + LV('beng'); tools(); banner = {t:ZONES[0].n, s:'Desciende todo lo que puedas', l:2.6}; api.snd(300, .5, 'sine', .05, -200); }
  api.panelClick && api.panelClick(e => { const b = e.target.closest('[data-up],[data-go]'); if (!b) return; if (b.dataset.go !== undefined) return dive(); const u = UPS.find(x => x.k === b.dataset.up), l = LV(u.k); if (l < u.max && store.perlas >= COST[l]){ store.perlas -= COST[l]; store.lv[u.k] = l + 1; saveStore(); api.snd(880, .15, 'triangle', .05, 300); dock(); } });
  function useFlare(){ if (phase !== 'dive') return; if (flares > 0 && flare < .2){ flares--; flare = 1; api.snd(900, .5, 'sine', .04, -600); } }
  const tools = () => api.tools(`<button type="button" class="chip" data-ab="sonar">◉ Sonar <em data-cd="sonar">listo</em></button><button type="button" class="chip" data-ab="pulse">⚡ Pulso <em data-cd="pulse">listo</em></button><button type="button" class="chip" data-ab="flare">✦ Bengala <em data-cd="flare">${flares}</em></button>`,
    e => { const b = e.target.closest('[data-ab]'); if (!b) return; ({sonar:useSonar, pulse:usePulse, flare:useFlare})[b.dataset.ab](); });
  tools(); dock();
  if (/fe-debug/.test(location.search)) window.__ab = {set depth(v){ depth = v; }, get boss(){ return boss; }, pulse:() => { pulseCd = 0; battery = 1; usePulse(); }, get hull(){ return hull; }};
  let uiT = 0;

  function spawn(){
    const W = api.W, H = api.H, U = api.U, yw = depth + H + 40, [l, r] = walls(yw), x = rand(l + U, r - U), m = meters(), roll = Math.random();
    if (roll < .34) foes.push({k:'pez', x, y:yw, vx:0, vy:0, ph:rand(0, 9), sz:rand(.8, 1.35)});
    else if (roll < .52) foes.push({k:'med', x, y:yw, vx:0, vy:-rand(10, 30), ph:rand(0, 9), sz:rand(.8, 1.4), hue:Math.random() < .5 ? 190 : 310});
    else if (roll < .62 && m > 150) foes.push({k:'cal', x, y:yw, vx:0, vy:0, ph:rand(0, 9), sz:rand(.9, 1.2), cd:0});
    else if (roll < .7 && m > 600){ const side = Math.random() < .5 ? -1 : 1; foes.push({k:'ang', x:side < 0 ? l - U : r + U, y:yw - H * rand(.1, .5), vx:-side * U * rand(5, 8), vy:0, ph:rand(0, 9), sz:1}); }
    else if (roll < .86) items.push({t:'bat', x, y:yw});
    else if (roll < .92) items.push({t:'flare', x, y:yw});
    else if (roll < .975) items.push({t:m > 1000 && Math.random() < .3 ? 'cofre' : 'perla', x, y:yw});
    else items.push({t:hull < maxHull ? 'kit' : 'perla', x, y:yw});
  }

  return {
    resize(){ p.x = clamp(p.x, 0, api.W); },
    key(k0, raw){ const k = String(raw || k0).toLowerCase(); if (phase === 'dock'){ if (k0 === 'a' || k === 'enter') dive(); return; } if (k0 === 'a') useFlare(); if (k === 'q') useSonar(); if (k === 'e') usePulse(); },
    update(dt){
      const U = api.U, W = api.W, H = api.H, k = api.keys, acc = U * 42;
      if (phase === 'dock'){ if (Math.random() < dt * 8) bubbles.push({x:p.x + rand(-U, U), y:depth + p.y + U, r:rand(1, 3), vy:-rand(30, 70)}); for (const b of bubbles) b.y += b.vy * dt; bubbles = bubbles.filter(b => b.y - depth > -10); api.stat(`taller · ${store.perlas} perlas`); return; }
      depth += speed * dt; speed = Math.min(190, 60 + depth * .008);
      const ix = (k.r ? 1 : 0) - (k.l ? 1 : 0), iy = (k.d ? 1 : 0) - (k.u ? 1 : 0);
      p.vx += ix * acc * dt; p.vy += iy * acc * dt; p.vx *= Math.pow(.05, dt); p.vy *= Math.pow(.05, dt);
      p.x += p.vx * dt; p.y = clamp(p.y + p.vy * dt, H * .12, H * .78);
      const tx = ix || (Math.abs(p.vx) > 20 ? Math.sign(p.vx) * .5 : 0), ty = iy || 1, tm = Math.hypot(tx, ty) || 1;
      dirx += (tx / tm - dirx) * Math.min(1, dt * 5); diry += (ty / tm - diry) * Math.min(1, dt * 5); p.ang += (clamp(p.vx / (U * 10), -.4, .4) - p.ang) * Math.min(1, dt * 6);
      battery = Math.max(0, battery - dt * (.026 + zone * .003) * (1 - LV('bat') * .15)); flare = Math.max(0, flare - dt * .3); inv -= dt; shake = Math.max(0, shake - dt * 2);
      sonarCd = Math.max(0, sonarCd - dt); pulseCd = Math.max(0, pulseCd - dt);
      if (sonar){ sonar.r += U * 22 * dt; if (sonar.r > Math.max(W, H) * 1.1) sonar = null; else for (const f of [...foes, ...items]) if (!f.seen && Math.abs(Math.hypot(f.x - p.x, f.y - depth - p.y) - sonar.r) < U) f.seen = 2.2; }
      if (pulse){ pulse.r += U * 20 * dt; if (pulse.r > U * 4.5) pulse = null; }
      if (banner){ banner.l -= dt; if (banner.l <= 0) banner = null; }
      const z = zoneAt(meters()); if (z !== zone){ zone = z; banner = {t:ZONES[z].n.toUpperCase(), s:`${ZONES[z].m.toLocaleString('es-ES')} m · más oscuro y más peligroso`, l:2.6}; bonus += 200 * z; api.snd(220, .6, 'sine', .05, -80); if (api.ach){ for (let k = 1; k <= z; k++) api.ach('z' + k); api.music(Math.min(1, .3 + z * .2)); } }
      if (!boss && bossIx < BOSS_AT.length && meters() >= BOSS_AT[bossIx]) startBoss();
      if (boss) updBoss(dt);
      const [L, R] = walls(depth + p.y), r = U * .7;
      if (p.x - r < L){ p.x = L + r; p.vx = Math.abs(p.vx) * .5; hit(); }
      if (p.x + r > R){ p.x = R - r; p.vx = -Math.abs(p.vx) * .5; hit(); }
      spawnT -= dt; if (spawnT <= 0){ spawnT = rand(.45, 1) * Math.max(.4, 1 - meters() / 7000) * (boss && boss.st !== 'flee' ? 2.5 : 1); spawn(); }
      if (Math.random() < dt * 14) bubbles.push({x:p.x - Math.sin(p.ang) * U * .2 + rand(-4, 4), y:depth + p.y - U * .9, r:rand(1, 3.5), vy:-rand(30, 70)});
      const lr = light(), sp = U * (2.3 + meters() / 2200);
      for (const f of foes){
        const sx = f.x - p.x, sy = (f.y - depth) - p.y, d = Math.hypot(sx, sy) || 1;
        f.seen = Math.max(0, (f.seen || 0) - dt);
        if (f.stun > 0){ f.stun -= dt; f.y += speed * dt * .0; continue; }
        if (flare > 0 && d < U * 7 * flare + U * 2){ f.vx += sx / d * U * 30 * dt; f.vy += sy / d * U * 30 * dt; }
        if (f.k === 'pez'){ if (d < lr * 1.35){ f.vx += -sx / d * sp * 3 * dt; f.vy += -sy / d * sp * 3 * dt; } else f.vx += Math.sin(performance.now() / 700 + f.ph) * U * dt; const m = Math.hypot(f.vx, f.vy); if (m > sp){ f.vx *= sp / m; f.vy *= sp / m; } }
        if (f.k === 'med'){ f.vx = Math.sin(performance.now() / 900 + f.ph) * U * .8; }
        if (f.k === 'cal'){ f.cd -= dt; if (f.cd <= 0 && d < U * 5 && d < lr * 1.1){ f.cd = 2.2; f.vx = -sx / d * U * 14; f.vy = -sy / d * U * 14; api.snd(400, .12, 'triangle', .02, -200); } f.vx *= Math.pow(.25, dt); f.vy *= Math.pow(.25, dt); }
        f.x += f.vx * dt; f.y += f.vy * dt;
        const hr = U * (f.k === 'ang' ? .6 : f.k === 'med' ? .6 * f.sz : .7 * f.sz) + U * .45;
        if (f.k === 'ang'){ if (Math.abs(sx) < U * 2.2 && Math.abs(sy) < U * .7) { hit(f); } }
        else if (d < hr){ hit(f); if (f.k !== 'med') f.dead = true; }
      }
      for (const it of items){
        it.seen = Math.max(0, (it.seen || 0) - dt);
        if (Math.hypot(it.x - p.x, it.y - depth - p.y) < U * 1.15){ it.dead = true; const sy = it.y - depth;
          if (it.t === 'bat'){ battery = Math.min(1, battery + .4); bonus += 20; pop(it.x, sy, 'batería +40 %', '#ffd23a'); api.snd(700, .12, 'triangle', .04, 300); }
          if (it.t === 'flare'){ flares = Math.min(5, flares + 1); pop(it.x, sy, 'bengala +1', '#ff5a1f'); api.snd(1000, .12, 'triangle', .04, 200); }
          if (it.t === 'perla'){ bonus += 60; treasures++; runPearls++; pop(it.x, sy, 'perla +60', '#e8f6ff'); api.snd(1400, .15, 'sine', .03, 300); }
          if (it.t === 'cofre'){ bonus += 300; treasures++; runPearls += 4; pop(it.x, sy, '¡cofre! +300', '#ffd23a'); api.flash && api.flash('#ffd23a', .18); [784, 988, 1318].forEach((f, i) => setTimeout(() => api.snd(f, .12, 'triangle', .04), i * 80)); }
          if (it.t === 'kit'){ hull = Math.min(maxHull, hull + 1); pop(it.x, sy, 'casco +1', '#41f59b'); api.snd(520, .25, 'triangle', .04, 400); } }
      }
      for (const b of bubbles){ b.y += b.vy * dt; b.x += Math.sin(b.y * .05) * 10 * dt; } bubbles = bubbles.filter(b => b.y - depth > -10 && bubbles.length < 200);
      for (const s of sparks){ s.l -= dt; s.x += s.vx * dt; s.y += s.vy * dt; } sparks = sparks.filter(s => s.l > 0);
      for (const q of pops){ q.l -= dt; q.y -= 30 * dt; } pops = pops.filter(q => q.l > 0);
      foes = foes.filter(f => !f.dead && f.y - depth > -120 && f.y - depth < H + 300 && f.x > -W && f.x < W * 2);
      items = items.filter(i => !i.dead && i.y - depth > -80);
      uiT -= dt; if (uiT <= 0){ uiT = .2; const T = api.toolsEl; const s = T.querySelector('[data-cd=sonar]'), q = T.querySelector('[data-cd=pulse]'), fl = T.querySelector('[data-cd=flare]');
        if (s){ s.textContent = sonarCd > 0 ? Math.ceil(sonarCd) + ' s' : 'listo'; s.parentElement.classList.toggle('poor', sonarCd > 0); q.textContent = pulseCd > 0 ? Math.ceil(pulseCd) + ' s' : 'listo'; q.parentElement.classList.toggle('poor', pulseCd > 0 || battery < .12); fl.textContent = flares; fl.parentElement.classList.toggle('poor', !flares); } }
      api.score(Math.floor(meters()) + bonus); if (treasures >= 3 && api.ach) api.ach('loot');
      api.stat(`${Math.floor(meters()).toLocaleString('es-ES')} m · casco ${'■'.repeat(Math.max(0, hull))}${'□'.repeat(Math.max(0, maxHull - hull))} · batería ${Math.round(battery * 100)} %`);
    },
    draw(c){
      const W = api.W, H = api.H, U = api.U, t = performance.now() / 1000, Z = ZONES[zone], Zn = ZONES[Math.min(ZONES.length - 1, zone + 1)];
      const kz = zone < ZONES.length - 1 ? clamp((meters() - Z.m) / (Zn.m - Z.m), 0, 1) : 0, mix = (a, b) => a.map((v, i) => v + (b[i] - v) * kz);
      const top = mix(Z.top, Zn.top), bot = mix(Z.bot, Zn.bot), amb = Z.amb + (Zn.amb - Z.amb) * kz;
      c.save(); if (shake > 0) c.translate(rand(-6, 6) * shake, rand(-6, 6) * shake);
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `hsl(${top[0]} ${top[1]}% ${top[2]}%)`); g.addColorStop(1, `hsl(${bot[0]} ${bot[1]}% ${bot[2]}%)`);
      c.fillStyle = g; c.fillRect(-10, -10, W + 20, H + 20);
      if (zone === 0){ c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++){ const x = (i / 6 + Math.sin(t * .2 + i) * .03) * W; const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, `rgba(150,220,255,${.09 * (1 - kz)})`); gr.addColorStop(1, 'rgba(150,220,255,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(x, -10); c.lineTo(x + W * .06, -10); c.lineTo(x + W * .16, H); c.lineTo(x + W * .02, H); c.fill(); } c.globalCompositeOperation = 'source-over'; }
      for (const s of snow){ const y = ((s.y * H - depth * s.l * s.s) % H + H) % H; c.fillStyle = `rgba(190,225,255,${.2 + s.l * .4})`; c.fillRect(s.x * W, y, s.s * 1.4, s.s * 1.4); }
      /* paredes con roca, algas y luces */
      for (const side of [0, 1]){
        c.fillStyle = Z.rock; c.strokeStyle = Z.edge; c.lineWidth = 1.5; c.beginPath(); c.moveTo(side ? W + 10 : -10, -10);
        for (let y = -10; y <= H + 12; y += 10){ const w = walls(depth + y), n = Math.sin((depth + y) * .05) * 4 + Math.sin((depth + y) * .17) * 2; c.lineTo(w[side] + (side ? 1 : -1) * n, y); }
        c.lineTo(side ? W + 10 : -10, H + 12); c.closePath(); c.fill(); c.stroke();
      }
      const step = 46, off = depth % step;
      for (let y = -off; y < H + step; y += step){ const yw = depth + y, id = Math.floor(yw / step), w = walls(yw);
        for (const side of [0, 1]){ const r = Math.abs(Math.sin(id * 12.9898 + side * 78.233)) % 1, x = w[side];
          if (zone === 0 && r < .55){ c.strokeStyle = `rgba(80,180,120,${.5 - kz * .3})`; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); for (let k = 1; k <= 6; k++) c.lineTo(x + (side ? -1 : 1) * (k * 7) + Math.sin(t * 2 + id + k) * 4, y - k * 7); c.stroke(); }
          else if (zone > 0 && r < .35){ c.fillStyle = r < .12 ? '#ff5ad0' : '#36e2ff'; c.globalAlpha = .55 + .45 * Math.sin(t * 2 + id); c.beginPath(); c.arc(x + (side ? -6 : 6), y, 2.5, 0, TAU); c.fill(); c.globalAlpha = 1; } } }
      /* objetos y criaturas */
      for (const it of items) drawItem(c, it, it.x, it.y - depth, U, t);
      for (const f of foes) drawFoe(c, f, f.x, f.y - depth, U, t);
      c.fillStyle = 'rgba(200,240,255,.5)'; for (const b of bubbles){ c.beginPath(); c.arc(b.x, b.y - depth, b.r, 0, TAU); c.fill(); }
      drawBoss(c, U, t, false);
      drawSub(c, U, t);
      /* oscuridad: el foco, la bengala y la bioluminiscencia abren huecos */
      const lr = light();
      if (dark.width !== Math.ceil(W) || dark.height !== Math.ceil(H)){ dark.width = Math.ceil(W); dark.height = Math.ceil(H); }
      const d = dctx; d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, W, H); d.fillStyle = `rgba(1,4,10,${amb})`; d.fillRect(0, 0, W, H);
      d.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r, a = 1) => { const gr = d.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(.55, `rgba(0,0,0,${a * .6})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = gr; d.beginPath(); d.arc(x, y, r, 0, TAU); d.fill(); };
      hole(p.x, p.y, lr * .55);
      const an = Math.atan2(diry, dirx), cone = lr * 1.9, gr = d.createRadialGradient(p.x, p.y, U * .5, p.x, p.y, cone); gr.addColorStop(0, 'rgba(0,0,0,.95)'); gr.addColorStop(.6, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = gr; d.beginPath(); d.moveTo(p.x, p.y); d.arc(p.x, p.y, cone, an - .5, an + .5); d.closePath(); d.fill();
      if (flare > 0) hole(p.x, p.y + U, U * 9 * flare + U * 2, .95);
      for (const f of foes){ if (f.k === 'med') hole(f.x, f.y - depth, U * 1.6 * f.sz, .5); if (f.k === 'pez') hole(f.x, f.y - depth - U * .8, U * 1.1, .4); }
      for (const it of items) hole(it.x, it.y - depth, U * .9, .35);
      if (boss && boss.st === 'tele') hole(boss.x, boss.y, U * 4, .5);
      c.drawImage(dark, 0, 0, W, H);
      /* luces encima de la oscuridad */
      c.globalCompositeOperation = 'lighter';
      const cg = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, cone); cg.addColorStop(0, 'rgba(255,240,190,.12)'); cg.addColorStop(1, 'rgba(255,240,190,0)'); c.fillStyle = cg; c.beginPath(); c.moveTo(p.x, p.y); c.arc(p.x, p.y, cone, an - .5, an + .5); c.closePath(); c.fill();
      for (const f of foes){ const y = f.y - depth, dir = f.vx < 0 ? -1 : 1, z = U * .7 * f.sz;
        if (f.k === 'pez'){ glow('#7dffef', 14); c.fillStyle = '#b8fff5'; c.beginPath(); c.arc(f.x + dir * z * 1.6, y - z * 1.2, U * .14 + Math.sin(t * 6 + f.ph) * U * .04, 0, TAU); c.fill(); noGlow(); }
        if (f.k === 'med'){ const a = .45 + .35 * Math.sin(t * 3 + f.ph); c.fillStyle = `hsla(${f.hue} 100% 65% / ${a * .5})`; c.beginPath(); c.ellipse(f.x, y, z * 1.1, z * .8, 0, Math.PI, 0); c.fill(); }
        if (f.k === 'ang'){ c.strokeStyle = 'rgba(120,255,200,.5)'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 10; i++){ const xx = f.x - Math.sign(f.vx) * i * U * .25; c.lineTo(xx, y + Math.sin(t * 8 + i * .7) * U * .2); } c.stroke(); }
        if (f.stun > 0){ c.strokeStyle = `rgba(150,220,255,${.5 + .5 * Math.sin(t * 20)})`; c.lineWidth = 1.5; c.beginPath(); c.arc(f.x, y, z * 1.5, 0, TAU); c.stroke(); } }
      for (const it of items){ const y = it.y - depth, col = {bat:'#ffd23a', flare:'#ff5a1f', perla:'#e8f6ff', cofre:'#ffae2b', kit:'#41f59b'}[it.t]; c.globalAlpha = .7 + .3 * Math.sin(t * 4 + it.x); glow(col, 12); c.fillStyle = col; c.beginPath(); c.arc(it.x, y - U * .7, U * .1, 0, TAU); c.fill(); noGlow(); c.globalAlpha = 1; }
      drawBoss(c, U, t, true);
      for (const s of sparks){ c.fillStyle = s.c; c.globalAlpha = s.l * 2; c.fillRect(s.x, s.y, 2.5, 2.5); } c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      /* sonar y pulso */
      if (sonar){ c.strokeStyle = `rgba(54,226,255,${Math.max(0, .7 - sonar.r / Math.max(W, H) * .6)})`; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, sonar.r, 0, TAU); c.stroke(); }
      for (const f of [...foes, ...items]) if (f.seen > 0){ const y = f.y - depth; c.globalAlpha = Math.min(1, f.seen); c.strokeStyle = f.t ? '#41f59b' : '#ff5a1f'; c.lineWidth = 1.5; c.setLineDash([4, 3]); c.beginPath(); c.arc(f.x, y, U * (f.t ? .6 : .9 * (f.sz || 1)), 0, TAU); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
      if (pulse){ c.strokeStyle = `rgba(150,220,255,${1 - pulse.r / (U * 4.5)})`; c.lineWidth = 3; glow('#7fd8ff', 16); c.beginPath(); c.arc(p.x, p.y, pulse.r, 0, TAU); c.stroke(); noGlow(); }
      if (flare > 0){ glow('#ff5a1f', 30); c.fillStyle = '#ffd38a'; c.beginPath(); c.arc(p.x, p.y + U, U * .25, 0, TAU); c.fill(); noGlow(); }
      for (const q of pops){ c.globalAlpha = Math.min(1, q.l * 2); txt(q.t, q.x, q.y, 13, q.c, 'center', 'JetBrains Mono, monospace', 700); } c.globalAlpha = 1;
      c.restore();
      /* interfaz */
      const m = Math.floor(meters());
      c.fillStyle = 'rgba(2,6,12,.7)'; rrect(10, 10, 190, 76, 10); c.fill();
      txt(`${m.toLocaleString('es-ES')} m`, 22, 34, 24, '#e8f6ff', 'left', 'Chakra Petch, sans-serif', 700);
      txt(ZONES[zone].n, 22, 56, 11, '#36e2ff', 'left', 'JetBrains Mono, monospace', 700);
      c.fillStyle = '#10202c'; c.fillRect(22, 68, 120, 7); c.fillStyle = battery < .2 && Math.floor(t * 4) % 2 ? '#ff5a1f' : '#ffd23a'; c.fillRect(22, 68, 120 * battery, 7);
      txt('◆'.repeat(Math.max(0, hull)) + '◇'.repeat(Math.max(0, maxHull - hull)), 150, 72, 11, '#41f59b', 'left', 'JetBrains Mono, monospace', 700);
      const gx = W - 18, gy = 20, gh = Math.min(H - 60, 260), lg = v => Math.log(1 + v / 100) / Math.log(1 + 8000 / 100);
      c.fillStyle = 'rgba(2,6,12,.7)'; rrect(gx - 10, gy - 8, 20, gh + 16, 8); c.fill();
      ZONES.forEach((Zz, i) => { const y = gy + lg(Zz.m) * gh; c.fillStyle = i <= zone ? '#36e2ff' : '#2a3a48'; c.fillRect(gx - 6, y, 12, 1.5); });
      const my = gy + Math.min(1, lg(m)) * gh; glow('#ffd23a', 8); c.fillStyle = '#ffd23a'; c.beginPath(); c.moveTo(gx - 9, my - 5); c.lineTo(gx - 2, my); c.lineTo(gx - 9, my + 5); c.fill(); noGlow();
      if (banner){ const a = Math.max(0, Math.min(1, banner.l * 2, (2.6 - banner.l) * 4)); c.globalAlpha = a; const bw = Math.min(W - 24, 440); c.fillStyle = 'rgba(2,6,12,.75)'; rrect(W / 2 - bw / 2, H * .42 - 34, bw, 68, 12); c.fill(); txt(banner.t, W / 2, H * .42 - 9, Math.min(24, bw / 16), '#36e2ff', 'center', 'Chakra Petch, sans-serif', 700); txt(banner.s, W / 2, H * .42 + 17, 12, '#c4d0db'); c.globalAlpha = 1; }
      drawBossBar(c, W);
      if (phase === 'dock' && !coarse) txt('Mejora tu batiscafo en el taller y pulsa «Sumergirse»', W / 2, H - 22, 13, '#9fe6ff', 'center', 'JetBrains Mono, monospace', 700);
      if (battery <= 0){ txt('¡Sin batería! Busca células amarillas', W / 2, H - 22, 13, '#ff5a1f', 'center', 'JetBrains Mono, monospace', 700); }
    }
  };

  function updBoss(dt){
    const U = api.U, W = api.W, H = api.H, b = boss; b.t += dt; b.life -= dt; b.stun = Math.max(0, b.stun - dt);
    const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1;
    if (b.st !== 'flee' && b.life <= 0) bossEnd(false);
    let tx = b.x, ty = b.y, spd = U * 9;
    if (b.st === 'enter'){ tx = W / 2; ty = H * .75; if (b.t > 1.6){ b.st = 'circle'; b.t = 0; } }
    else if (b.st === 'circle'){ b.orb += dt * (b.stun > 0 ? .4 : 1.2); const R = U * 6.5; tx = p.x + Math.cos(b.orb) * R; ty = p.y + Math.sin(b.orb) * R * .8; spd = b.stun > 0 ? U * 3 : U * 11; if (b.t > 2.4 && b.stun <= 0){ b.st = 'tele'; b.t = 0; b.dx = dx / d; b.dy = dy / d; api.snd(160, .5, 'sawtooth', .04, 220); } }
    else if (b.st === 'tele'){ tx = b.x - b.dx * U * .5; ty = b.y - b.dy * U * .5; spd = U * 2; if (b.t > .85){ b.st = 'lunge'; b.t = 0; api.snd(70, .5, 'square', .05, -30); api.noise && api.noise(.4, .06, 500, .8, -300); } }
    else if (b.st === 'lunge'){ const v = U * 30; b.x += b.dx * v * dt; b.y += b.dy * v * dt; tx = b.x; ty = b.y; if (b.t > .6){ b.st = 'circle'; b.t = 0; b.orb = Math.atan2(b.y - p.y, b.x - p.x); } }
    else if (b.st === 'flee'){ tx = b.x; ty = -H; spd = U * 16; if (b.y < -U * 10){ boss = null; return; } }
    if (b.st !== 'lunge'){ const ex = tx - b.x, ey = ty - b.y, e = Math.hypot(ex, ey) || 1, m = Math.min(e, spd * dt); b.x += ex / e * m; b.y += ey / e * m; }
    const na = b.st === 'tele' || b.st === 'lunge' ? Math.atan2(b.dy, b.dx) : Math.atan2(ty - b.y, tx - b.x); let da = na - b.ang; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU; b.ang += da * Math.min(1, dt * 6);
    trail.unshift({x:b.x, y:b.y}); if (trail.length > 70) trail.pop();
    if (b.st !== 'flee' && b.stun <= 0 && Math.hypot(p.x - b.x, p.y - b.y) < U * 1.5){ hit(); }
    for (let i = 12; i < trail.length; i += 6){ const s = trail[i]; if (b.st === 'lunge' && Math.hypot(p.x - s.x, p.y - s.y) < U * .9) hit(); }
  }
  function drawBoss(c, U, t, over){
    const b = boss; if (!b) return; const n = trail.length;
    if (!over){
      if (b.st === 'tele'){ c.strokeStyle = `rgba(255,60,60,${.4 + .4 * Math.sin(t * 30)})`; c.lineWidth = U * .5; c.setLineDash([U * .6, U * .4]); c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x + b.dx * U * 18, b.y + b.dy * U * 18); c.stroke(); c.setLineDash([]); }
      for (let i = n - 1; i >= 0; i -= 3){ const s = trail[i], k = 1 - i / 70, r = U * (.35 + 1.1 * Math.sin(Math.min(1, k * 1.4) * Math.PI * .5)); c.fillStyle = i % 2 ? '#1b2b3a' : '#223647'; c.beginPath(); c.arc(s.x, s.y, r, 0, TAU); c.fill(); if (i % 9 === 0){ c.fillStyle = '#2f4c62'; c.beginPath(); c.arc(s.x, s.y - r * .6, r * .35, 0, TAU); c.fill(); } }
      c.save(); c.translate(b.x, b.y); c.rotate(b.ang); c.fillStyle = '#243a4c'; c.beginPath(); c.ellipse(U * .4, 0, U * 2, U * 1.3, 0, 0, TAU); c.fill();
      const open = b.st === 'lunge' || b.st === 'tele' ? .5 : .15 + .08 * Math.sin(t * 4); c.fillStyle = '#0a0f15'; c.beginPath(); c.moveTo(U * 2.3, 0); c.lineTo(U * 1, -U * open * 2); c.lineTo(U * 1, U * open * 2); c.fill();
      c.fillStyle = '#e8f6ff'; for (let i = 0; i < 5; i++){ const x = U * (1.2 + i * .22); c.beginPath(); c.moveTo(x, -U * open * 1.6); c.lineTo(x + U * .08, -U * open * .8); c.lineTo(x + U * .16, -U * open * 1.6); c.fill(); c.beginPath(); c.moveTo(x, U * open * 1.6); c.lineTo(x + U * .08, U * open * .8); c.lineTo(x + U * .16, U * open * 1.6); c.fill(); }
      c.restore();
    } else {
      const ex = b.x + Math.cos(b.ang) * U * .9 - Math.sin(b.ang) * U * .6, ey = b.y + Math.sin(b.ang) * U * .9 + Math.cos(b.ang) * U * .6;
      glow('#ff3030', 22); c.fillStyle = b.stun > 0 ? '#9fe6ff' : '#ff4a3a'; c.beginPath(); c.arc(ex, ey, U * .22, 0, TAU); c.fill(); noGlow();
      for (let i = 6; i < n; i += 8){ const s = trail[i]; c.fillStyle = `rgba(80,220,255,${.35 + .3 * Math.sin(t * 4 + i)})`; c.beginPath(); c.arc(s.x, s.y + U * .5, U * .1, 0, TAU); c.fill(); }
      if (b.stun > 0){ c.strokeStyle = `rgba(150,220,255,${.5 + .5 * Math.sin(t * 20)})`; c.lineWidth = 2; c.beginPath(); c.arc(b.x, b.y, U * 2.2, 0, TAU); c.stroke(); }
    }
  }
  function drawBossBar(c, W){
    const b = boss; if (!b || b.st === 'flee' || b.st === 'enter') return; const bw = Math.min(W - 60, 360), x = W / 2 - bw / 2, y = 100;
    c.fillStyle = 'rgba(2,6,12,.8)'; rrect(x - 10, y - 18, bw + 20, 40, 8); c.fill(); txt(`LEVIATÁN · ${Math.ceil(Math.max(0, b.life))} s`, W / 2, y - 6, 11, '#ff6a5a', 'center', 'JetBrains Mono, monospace', 700);
    const tot = 3 + bossIx - 1; for (let i = 0; i < tot; i++){ c.fillStyle = i < b.hp ? '#ff4a3a' : '#3a1414'; c.fillRect(x + i * (bw / tot) + 2, y + 6, bw / tot - 4, 7); }
  }
  function drawSub(c, U, t){
    if (inv > 0 && Math.floor(t * 12) % 2) return;
    c.save(); c.translate(p.x, p.y); c.rotate(p.ang);
    c.fillStyle = '#ffcf3d'; c.beginPath(); c.ellipse(0, 0, U * .95, U * .6, 0, 0, TAU); c.fill();
    c.strokeStyle = '#8a6400'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-U * .9, U * .1); c.lineTo(U * .9, U * .1); c.stroke();
    c.fillStyle = '#d99a00'; c.fillRect(-U * .3, -U * .9, U * .6, U * .35); c.fillRect(-U * .05, -U * 1.15, U * .1, U * .28);
    c.fillStyle = '#0b2533'; c.beginPath(); c.arc(U * .25, 0, U * .28, 0, TAU); c.fill(); c.strokeStyle = '#fff3c4'; c.lineWidth = 2; c.stroke();
    c.fillStyle = 'rgba(160,230,255,.35)'; c.beginPath(); c.arc(U * .18, -U * .08, U * .1, 0, TAU); c.fill();
    c.fillStyle = '#aa7a00'; c.fillRect(-U * 1.25, -U * .15, U * .35, U * .3);
    const pr = Math.sin(t * 30) * U * .28; c.fillStyle = '#6b5000'; c.fillRect(-U * 1.32, -Math.abs(pr), U * .08, Math.abs(pr) * 2 + 1);
    c.fillStyle = '#fff3c4'; glow('#fff3c4', 10); c.beginPath(); c.arc(U * .2 + diry * 0, U * .55, U * .09, 0, TAU); c.fill(); noGlow();
    c.restore();
  }
  function drawFoe(c, f, x, y, U, t){
    const z = U * .7 * f.sz, dir = f.vx < 0 ? -1 : 1;
    if (f.k === 'pez'){
      c.fillStyle = '#132a33'; c.beginPath(); c.ellipse(x, y, z * 1.3, z, 0, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(x - dir * z * 1.1, y); c.lineTo(x - dir * z * 2, y - z * .7 + Math.sin(t * 8 + f.ph) * z * .2); c.lineTo(x - dir * z * 2, y + z * .7 + Math.sin(t * 8 + f.ph) * z * .2); c.fill();
      c.fillStyle = '#e8f6ff'; for (let i = -2; i <= 2; i++){ c.beginPath(); c.moveTo(x + dir * z * 1.1, y + i * z * .15); c.lineTo(x + dir * z * .8, y + i * z * .15 + z * .12); c.lineTo(x + dir * z * .8, y + i * z * .15 - z * .12); c.fill(); }
      c.strokeStyle = '#2c5260'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + dir * z * .4, y - z * .9); c.quadraticCurveTo(x + dir * z * 1.4, y - z * 2, x + dir * z * 1.6, y - z * 1.2); c.stroke();
      c.fillStyle = '#ff5a1f'; c.beginPath(); c.arc(x + dir * z * .5, y - z * .25, z * .12, 0, TAU); c.fill();
    }
    if (f.k === 'med'){
      c.fillStyle = `hsla(${f.hue} 80% 55% / .35)`; c.beginPath(); c.ellipse(x, y, z * 1.1, z * .8 * (1 + Math.sin(t * 3 + f.ph) * .1), 0, Math.PI, 0); c.fill();
      c.strokeStyle = `hsla(${f.hue} 90% 70% / .5)`; c.lineWidth = 1.2; for (let i = -3; i <= 3; i++){ c.beginPath(); c.moveTo(x + i * z * .28, y); for (let k = 1; k <= 6; k++) c.lineTo(x + i * z * .28 + Math.sin(t * 3 + k * .8 + i) * z * .15, y + k * z * .32); c.stroke(); }
    }
    if (f.k === 'cal'){
      c.save(); c.translate(x, y); c.rotate(Math.atan2(f.vy, f.vx || .001) + Math.PI / 2);
      c.fillStyle = '#7a1f2a'; c.beginPath(); c.moveTo(0, -z * 1.5); c.quadraticCurveTo(z * .8, -z * .2, z * .45, z * .6); c.lineTo(-z * .45, z * .6); c.quadraticCurveTo(-z * .8, -z * .2, 0, -z * 1.5); c.fill();
      c.strokeStyle = '#a3313f'; c.lineWidth = 2; for (let i = -2; i <= 2; i++){ c.beginPath(); c.moveTo(i * z * .18, z * .6); c.quadraticCurveTo(i * z * .3 + Math.sin(t * 6 + i) * z * .2, z * 1.2, i * z * .22, z * 1.7); c.stroke(); }
      c.fillStyle = '#ffd23a'; c.beginPath(); c.arc(-z * .2, z * .3, z * .1, 0, TAU); c.arc(z * .2, z * .3, z * .1, 0, TAU); c.fill();
      c.restore();
    }
    if (f.k === 'ang'){
      c.strokeStyle = '#1d3a33'; c.lineWidth = U * .35; c.lineCap = 'round'; c.beginPath();
      for (let i = 0; i < 10; i++){ const xx = x - Math.sign(f.vx) * i * U * .25; c.lineTo(xx, y + Math.sin(t * 8 + i * .7) * U * .2); } c.stroke(); c.lineCap = 'butt';
      c.fillStyle = '#ffd23a'; c.beginPath(); c.arc(x + Math.sign(f.vx) * U * .1, y - U * .05, U * .07, 0, TAU); c.fill();
    }
  }
  function drawItem(c, it, x, y, U, t){
    const b = Math.sin(t * 3 + x) * U * .1;
    if (it.t === 'bat'){ c.fillStyle = '#ffd23a'; rrect(x - U * .3, y - U * .45 + b, U * .6, U * .9, 3); c.fill(); c.fillStyle = '#5a4300'; c.fillRect(x - U * .15, y - U * .55 + b, U * .3, U * .12); c.fillRect(x - U * .05, y - U * .2 + b, U * .1, U * .4); }
    if (it.t === 'flare'){ c.fillStyle = '#ff5a1f'; rrect(x - U * .14, y - U * .45 + b, U * .28, U * .9, 4); c.fill(); c.fillStyle = '#ffd38a'; c.fillRect(x - U * .14, y - U * .45 + b, U * .28, U * .15); }
    if (it.t === 'perla'){ c.fillStyle = '#3a4a58'; c.beginPath(); c.ellipse(x, y + b, U * .5, U * .3, 0, 0, Math.PI); c.fill(); c.fillStyle = '#f0f8ff'; c.beginPath(); c.arc(x, y + b - U * .05, U * .2, 0, TAU); c.fill(); }
    if (it.t === 'cofre'){ c.fillStyle = '#6b4220'; c.fillRect(x - U * .55, y - U * .3 + b, U * 1.1, U * .6); c.fillStyle = '#8a5a2a'; c.beginPath(); c.ellipse(x, y - U * .3 + b, U * .55, U * .25, 0, Math.PI, 0); c.fill(); c.fillStyle = '#ffd23a'; c.fillRect(x - U * .08, y - U * .25 + b, U * .16, U * .22); }
    if (it.t === 'kit'){ c.fillStyle = '#e8f6ff'; rrect(x - U * .4, y - U * .3 + b, U * .8, U * .6, 4); c.fill(); c.fillStyle = '#41f59b'; c.fillRect(x - U * .06, y - U * .2 + b, U * .12, U * .4); c.fillRect(x - U * .2, y - U * .06 + b, U * .4, U * .12); }
  }
};
