/* NEOFORGE · FERRUM, defensa de torres en 3D
   4 mapas · 3 dificultades + modo infinito · 7 torres con árbol de habilidades
   10 tipos de enemigo · 3 poderes · modos de apuntado · reparar muralla.
   La escena 3D (Three.js) está en js/ferrum3d.js; si WebGL no está disponible
   el juego se dibuja en 2D con este mismo archivo.
   Se registra en window.NF_FERRUM y lo arranca js/juegos.js. */
window.NF_FERRUM = function(api, K){
  const {clamp, rand, glow, noGlow, txt, rrect, TAU} = K;
  const N = 20, MAXL = 10, CAPL = 6, WAVES = 20;
  const coarse = matchMedia('(pointer: coarse)').matches;

  /* ================= datos ================= */
  const MAPS = [
    {n:'Paso del Herrero', d:'Un camino largo y sinuoso. Ideal para empezar.', paths:[[[-1,2],[6,2],[6,8],[2,8],[2,14],[9,14],[9,4],[14,4],[14,11],[16,11],[16,17],[18,17]]], castle:{x:18, y:15, w:2, h:5}, ground:['#1a1209','#1e150b'], tint:'rgba(120,150,70,.35)'},
    {n:'Desfiladero doble', d:'Dos entradas que se unen antes del castillo.', paths:[[[3,-1],[3,7],[9,7],[9,12],[15,12],[15,4],[18,4]], [[-1,16],[6,16],[6,12],[15,12],[15,4],[18,4]]], castle:{x:18, y:2, w:2, h:5}, ground:['#14120f','#191611'], tint:'rgba(150,140,120,.3)'},
    {n:'Espiral de hierro', d:'El castillo en el centro y poco sitio para construir.', paths:[[[-1,1],[18,1],[18,18],[1,18],[1,4],[15,4],[15,15],[4,15],[4,7],[12,7],[12,12],[8,12],[8,10],[9,10]]], castle:{x:9, y:9, w:2, h:2}, ground:['#0f1414','#121919'], tint:'rgba(90,160,150,.3)'},
    {n:'Cruce del río', d:'Dos caminos que se cruzan en el centro: una torre bien puesta cubre ambos.', paths:[[[-1,3],[10,3],[10,16],[15,16],[15,9],[17,9]], [[3,20],[3,12],[13,12],[13,6],[15,6],[15,9],[17,9]]], castle:{x:17, y:8, w:3, h:4}, ground:['#10161c','#131a21'], tint:'rgba(90,140,200,.3)'}
  ];
  const DIFF = [
    {n:'Fácil', hp:.8, gold:300, lives:30, mult:.8},
    {n:'Normal', hp:1, gold:220, lives:20, mult:1},
    {n:'Difícil', hp:1.3, gold:180, lives:10, mult:1.5}
  ];
  const TT = {
    arq:{n:'Torre de arqueros', s:'Arqueros', cost:50, col:'#8be06f', rng:3.6, rate:1.7, dmg:6, air:1, desc:'Rápida y precisa. Alcanza a voladores.'},
    can:{n:'Cañón', s:'Cañón', cost:80, col:'#aab6c2', rng:3.2, rate:.6, dmg:18, splash:.9, air:0, desc:'Daño en área pequeña. No alcanza voladores.'},
    mor:{n:'Mortero', s:'Mortero', cost:110, col:'#ffb84a', rng:6.5, min:1.6, rate:.32, dmg:30, splash:1.5, air:0, desc:'Largo alcance y gran explosión. No dispara de cerca.'},
    mag:{n:'Torre del mago', s:'Mago', cost:100, col:'#c08bff', rng:3.6, rate:1, dmg:9, slow:.35, slowT:1.5, air:1, desc:'Ignora la armadura y ralentiza.'},
    bal:{n:'Balista', s:'Balista', cost:120, col:'#5fd4ff', rng:4.8, rate:.55, dmg:26, pierce:2, air:1, desc:'Virotes que atraviesan. +50 % contra armadura.'},
    min:{n:'Mina de oro', s:'Mina', cost:90, col:'#ffd23a', rng:2.5, rate:0, dmg:0, air:0, eco:1, desc:'Da oro en cada oleada y mejora torres cercanas.'},
    lla:{n:'Lanzallamas', s:'Llamas', cost:95, col:'#ff7a2a', rng:2.2, rate:5, dmg:2.2, air:0, desc:'Cono de fuego que quema a todos los que toca. Corto alcance.'}
  };
  const TREES = {
    arq:[{n:'Puntería', s:[['Flechas templadas','+25 % de daño'],['Ojo de halcón','20 % de crítico (x2)'],['Doble disparo','Dispara a 2 objetivos'],['Tirador maestro','Crítico 35 % (x2,5) y 3 objetivos']]},
         {n:'Cadencia', s:[['Cuerdas tensas','+30 % de cadencia'],['Atalaya','+1,2 de alcance'],['Lluvia de flechas','Cada 5 s, flechas en área'],['Tormenta de flechas','Lluvia cada 3 s con doble daño']]},
         {n:'Cetrería', s:[['Flechas de brea','Los impactos queman 2 s'],['Plumas de plomo','Ralentizan un 25 % 1 s'],['Vista de águila','+40 % de daño a voladores'],['Halcón de caza','Cada 4 s, golpe x5 al más fuerte']]}],
    can:[{n:'Calibre', s:[['Pólvora negra','+30 % de daño'],['Carga expansiva','+50 % de radio'],['Metralla','Aturde 0,6 s'],['Bala de asedio','+60 % de daño a acorazados']]},
         {n:'Ingeniería', s:[['Recarga rápida','+30 % de cadencia'],['Cañón largo','+1 de alcance'],['Doble cañón','Dos proyectiles por disparo'],['Triple cañón','Tres proyectiles por disparo']]},
         {n:'Pólvora', s:[['Mecha corta','+15 % de daño y de cadencia'],['Onda expansiva','Empuja a los enemigos hacia atrás'],['Pólvora incendiaria','La explosión deja fuego 3 s'],['Andanada','Cada 6 s, gran explosión x4 en el más fuerte']]}],
    mor:[{n:'Carga pesada', s:[['Proyectil denso','+35 % de daño'],['Onda de choque','+40 % de radio'],['Incendiario','Deja fuego durante 3 s'],['Fragmentación','+50 % de daño y aturde 0,5 s']]},
         {n:'Artillería', s:[['Tubo reforzado','+2 de alcance'],['Servidores veteranos','+35 % de cadencia'],['Bombardeo','3 proyectiles dispersos'],['Bombardeo pesado','5 proyectiles dispersos']]},
         {n:'Observadores', s:[['Ojeador','Sin alcance mínimo'],['Antiaéreo','Alcanza a voladores'],['Marcar zona','Los impactados reciben +25 % de daño 3 s'],['Lluvia de fuego','Cada 8 s, impacto x6 en un área grande']]}],
    mag:[{n:'Escarcha', s:[['Frío intenso','Ralentiza un 55 %'],['Invierno largo','+1 s de ralentización'],['Congelación','20 % de congelar 1,5 s'],['Cero absoluto','35 % de congelar 2,5 s']]},
         {n:'Arcano', s:[['Foco arcano','+35 % de daño'],['Cadena','Salta a 2 enemigos más'],['Tormenta','Salta a 4 y +1 de alcance'],['Arcano supremo','+50 % de daño y salta a 6']]},
         {n:'Runas', s:[['Runa de debilidad','Los impactados reciben +25 % de daño 3 s'],['Maná fluido','+25 % de cadencia'],['Sabiduría','+1 de alcance y +30 % de experiencia'],['Meteorito arcano','Cada 7 s, golpe x6 en área']]}],
    bal:[{n:'Perforación', s:[['Virote largo','Atraviesa 2 enemigos más'],['Punta de acero','+40 % de daño'],['Virote explosivo','Explota al final del recorrido'],['Virote de asedio','Atraviesa a todos y +50 % de daño']]},
         {n:'Mecanismo', s:[['Torno rápido','+30 % de cadencia'],['Mira telescópica','+1,5 de alcance'],['Marcar presa','Los impactados reciben +25 % de daño 3 s'],['Repetidora','Dispara 2 virotes a la vez']]},
         {n:'Cazador', s:[['Puntas dentadas','Los impactos sangran 2 s'],['Arpón','Ralentiza un 40 % 1,5 s'],['Cazagigantes','+60 % de daño a jefes y gólems'],['Ejecutar','Remata a enemigos con menos del 15 % de vida']]}],
    min:[{n:'Vetas', s:[['Veta rica','+15 de oro por oleada'],['Filón madre','+20 de oro por oleada'],['Banca enana','5 % de interés del oro guardado (máx. 60)'],['Tesoro enano','+40 de oro e interés del 8 % (máx. 100)']]},
         {n:'Herreros', s:[['Afilado','Torres en radio: +10 % de daño'],['Templado','+10 % de daño adicional'],['Forja rúnica','Torres en radio: +15 % de cadencia'],['Maestro forjador','Radio 3,5 y +10 % de alcance']]},
         {n:'Gremio', s:[['Instructores','Torres en radio: +30 % de experiencia'],['Botín','+2 de oro por enemigo abatido en el radio'],['Contratos','Torres nuevas un 10 % más baratas'],['Veta de mithril','Sube un nivel gratis cada 3 oleadas']]}],
    lla:[{n:'Combustión', s:[['Combustible','+30 % de daño'],['Napalm','La quemadura dura +2 s y hace +50 %'],['Fundir armadura','Los quemados pierden la mitad de su armadura'],['Fuego griego','Al morir, los quemados prenden a los cercanos']]},
         {n:'Presión', s:[['Boquilla ancha','+0,8 de alcance'],['Compresor','+30 % de cadencia'],['Llamarada','Cada 6 s, anillo de fuego a su alrededor'],['Infierno','Llamarada cada 3 s y radio 3,2']]},
         {n:'Caldera', s:[['Abanico','Cono de fuego mucho más ancho'],['Llama azul','+40 % de daño'],['Aire caliente','Alcanza a voladores'],['Aliento de dragón','Cada 5 s, chorro x8 al más fuerte']]}]
  };
  for (const k in TREES) TT[k].tree = TREES[k];
  const ORDER = ['arq','can','mor','mag','bal','min','lla'];
  const ICON = {arq:'➶', can:'●', mor:'◓', mag:'✧', bal:'⇶', min:'⛏', lla:'♨'};
  const ET = {
    sol:{n:'Soldado', hp:1, sp:1, col:'#c9ced6', r:.3, gold:6, arm:0},
    cor:{n:'Corredor', hp:.55, sp:1.8, col:'#ffd23a', r:.24, gold:5, arm:0},
    esc:{n:'Escudero', hp:1.3, sp:.9, col:'#8fa9c9', r:.32, gold:9, arm:0, shield:.6},
    vol:{n:'Murciélago de hierro', hp:.7, sp:1.35, col:'#d36bff', r:.26, gold:8, arm:0, fly:1},
    san:{n:'Sanador', hp:1.1, sp:.9, col:'#41f59b', r:.3, gold:12, arm:0, heal:1},
    gol:{n:'Gólem', hp:3.2, sp:.6, col:'#6f7885', r:.4, gold:14, arm:.35},
    div:{n:'Escisor', hp:1.6, sp:.95, col:'#a36bff', r:.33, gold:8, arm:0, split:1},
    mini:{n:'Fragmento', hp:.4, sp:1.5, col:'#c9a3ff', r:.2, gold:2, arm:0},
    top:{n:'Topo excavador', hp:1.25, sp:1.05, col:'#b08a5a', r:.3, gold:11, arm:.1, dig:1},
    bru:{n:'Hechicero', hp:1, sp:.85, col:'#5fd4ff', r:.3, gold:13, arm:0, ward:1},
    ari:{n:'Ariete', hp:2.6, sp:.55, col:'#9a6a42', r:.38, gold:16, arm:.45, rage:1},
    jef:{n:'Señor de hierro', hp:18, sp:.5, col:'#ff5a1f', r:.52, gold:80, arm:.25, boss:1},
    dra:{n:'Dragón de forja', hp:26, sp:.42, col:'#c8321f', r:.55, gold:150, arm:.2, boss:1, fly:1, drake:1}
  };
  const MODES = [['first','Primero'],['last','Último'],['strong','Más fuerte'],['close','Más cercano']];

  /* ================= estado ================= */
  let cfg = {map:0, diff:1, inf:false}, phase = 'setup';
  let PATHS, block, deco, bg = null, bgKey = '', castleC;
  let gold, lives, maxLives, wave, kills, active, queue, qT, next, speed, build, sel, hov, pend, aiming;
  let towers, foes, shots, fx, zones, floats, banner, uiT, shake, tint, abil, earned, leaked, rage, repairs, aim = null;
  let R3 = null, gone = false, load3d = 'idle';
  const sndT = {};
  const S = (key, ...a) => { const n = performance.now(); if (n - (sndT[key] || 0) < 70) return; sndT[key] = n; api.snd(...a); };

  function buildMap(){
    const M = MAPS[cfg.map];
    PATHS = M.paths.map(wp => { const pts = wp.map(([x, y]) => [x + .5, y + .5]), seg = []; let L = 0; for (let i = 0; i < pts.length - 1; i++){ const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], l = Math.hypot(x2 - x1, y2 - y1); seg.push({x1, y1, x2, y2, l, s:L}); L += l; } return {pts, seg, len:L}; });
    block = Array.from({length:N}, () => Array(N).fill(0));
    PATHS.forEach(P => P.seg.forEach(g => { const st = Math.ceil(g.l * 2); for (let i = 0; i <= st; i++){ const x = Math.floor(g.x1 + (g.x2 - g.x1) * i / st), y = Math.floor(g.y1 + (g.y2 - g.y1) * i / st); if (x >= 0 && y >= 0 && x < N && y < N) block[y][x] = 1; } }));
    const C = M.castle; for (let y = C.y; y < C.y + C.h; y++) for (let x = C.x; x < C.x + C.w; x++) block[y][x] = 2;
    castleC = [C.x + C.w / 2, C.y + C.h / 2];
    const r = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(77 + cfg.map * 13);
    deco = []; for (let i = 0; i < 110; i++){ const x = (r() * N) | 0, y = (r() * N) | 0; if (!block[y][x]) deco.push([x + r(), y + r(), r(), r() < .12 ? 'stone' : r() < .1 ? 'flower' : 'tuft']); }
    bgKey = '';
  }
  const posAt = (P, d) => { d = clamp(d, 0, P.len); const g = P.seg.find(g => d <= g.s + g.l) || P.seg[P.seg.length - 1], k = (d - g.s) / g.l; return [g.x1 + (g.x2 - g.x1) * k, g.y1 + (g.y2 - g.y1) * k]; };

  function reset(){
    const Df = DIFF[cfg.diff];
    buildMap();
    gold = Df.gold; lives = maxLives = Df.lives; wave = 0; kills = 0; active = false; queue = []; qT = 0; next = 30; speed = 1; build = 'arq'; sel = null; hov = null; pend = null; aiming = false;
    towers = []; foes = []; shots = []; fx = []; zones = []; floats = []; banner = null; uiT = 0; shake = 0; tint = null; abil = {met:0, fro:0, for:0}; earned = 0; leaked = 0; rage = 0; repairs = 0;
  }
  reset();

  const need = l => Math.round(70 * Math.pow(l, 1.6));
  const pts = t => (t.lvl - 1) - t.sk[0] - t.sk[1] - (t.sk[2] || 0);
  const has = (t, b, i) => t.sk[b] > i;
  const trainCost = t => Math.round(TT[t.k].cost * .5 * t.lvl);
  const fmt = v => (Math.round(v * 10) / 10).toLocaleString('es-ES');
  const fmtI = v => Math.round(v).toLocaleString('es-ES');

  const mineR = m => has(m,1,3) ? 3.5 : 2.5;
  function aura(t){
    let dm = 1, rt = 1, rg = 1, xp = 1;
    for (const m of towers) if (m.k === 'min' && m !== t && Math.hypot(m.x - t.x, m.y - t.y) <= mineR(m)){ if (has(m,1,0)) dm += .1; if (has(m,1,1)) dm += .1; if (has(m,1,2)) rt += .15; if (has(m,1,3)) rg += .1; if (has(m,2,0)) xp += .3; }
    return [dm, rt, rg, xp];
  }
  function st(t){
    const b = TT[t.k], [am, ar, ag] = aura(t), h = (bi, i) => has(t, bi, i);
    const o = {dmg:b.dmg * (1 + .1 * (t.lvl - 1)) * am, rate:b.rate * (1 + .035 * (t.lvl - 1)) * ar, rng:b.rng * ag, min:b.min || 0, splash:b.splash || 0, air:b.air, crit:0, critX:2, multi:1, stun:0, fire:0, barrage:1,
      slow:b.slow || 0, slowT:b.slowT || 0, freeze:0, freezeT:1.5, chain:0, rain:0, rainCd:5, rainX:1, dbl:0, pierce:b.pierce || 0, boom:0, mark:0, inc:0, interest:0, intCap:60, aura:am - 1,
      hBurn:0, hBurnT:2, hSlow:0, hSlowT:1, airX:1, giant:1, armX:1, knock:0, exec:0, strike:null, nova:0, novaCd:6, novaR:2.5, cone:.6, spread:0, volley:1, burn:0, burnT:0, melt:0};
    if (t.k === 'arq'){ if (h(0,0)) o.dmg *= 1.25; if (h(0,1)) o.crit = .2; if (h(0,2)) o.multi = 2; if (h(0,3)){ o.crit = .35; o.critX = 2.5; o.multi = 3; }
      if (h(1,0)) o.rate *= 1.3; if (h(1,1)) o.rng += 1.2; if (h(1,2)) o.rain = 1; if (h(1,3)){ o.rainCd = 3; o.rainX = 2; }
      if (h(2,0)) o.hBurn = o.dmg * .6; if (h(2,1)){ o.hSlow = .25; o.hSlowT = 1; } if (h(2,2)) o.airX = 1.4; if (h(2,3)) o.strike = {cd:4, mul:5, r:0, c:'#8be06f'}; }
    if (t.k === 'can'){ if (h(2,0)){ o.dmg *= 1.15; o.rate *= 1.15; } if (h(0,0)) o.dmg *= 1.3; if (h(0,1)) o.splash *= 1.5; if (h(0,2)) o.stun = .6; if (h(0,3)) o.armX = 1.6;
      if (h(1,0)) o.rate *= 1.3; if (h(1,1)) o.rng += 1; if (h(1,2)) o.dbl = 1; if (h(1,3)) o.dbl = 2;
      if (h(2,1)) o.knock = .35; if (h(2,2)) o.fire = 1; if (h(2,3)) o.strike = {cd:6, mul:4, r:1.6, c:'#ffae2b'}; }
    if (t.k === 'mor'){ if (h(0,0)) o.dmg *= 1.35; if (h(0,1)) o.splash *= 1.4; if (h(0,2)) o.fire = 1; if (h(0,3)){ o.dmg *= 1.5; o.stun = .5; }
      if (h(1,0)) o.rng += 2; if (h(1,1)) o.rate *= 1.35; if (h(1,2)) o.barrage = 3; if (h(1,3)) o.barrage = 5;
      if (h(2,0)) o.min = 0; if (h(2,1)) o.air = 1; if (h(2,2)) o.mark = 1; if (h(2,3)) o.strike = {cd:8, mul:6, r:2.4, c:'#ff5a1f'}; }
    if (t.k === 'mag'){ if (h(0,0)) o.slow = .55; if (h(0,1)) o.slowT += 1; if (h(0,2)) o.freeze = .2; if (h(0,3)){ o.freeze = .35; o.freezeT = 2.5; }
      if (h(1,0)) o.dmg *= 1.35; if (h(1,1)) o.chain = 2; if (h(1,2)){ o.chain = 4; o.rng += 1; } if (h(1,3)){ o.dmg *= 1.5; o.chain = 6; }
      if (h(2,0)) o.mark = 1; if (h(2,1)) o.rate *= 1.25; if (h(2,2)) o.rng += 1; if (h(2,3)) o.strike = {cd:7, mul:6, r:1.4, c:'#c08bff', magic:1}; }
    if (t.k === 'bal'){ if (h(0,0)) o.pierce += 2; if (h(0,1)) o.dmg *= 1.4; if (h(0,2)) o.boom = 1; if (h(0,3)){ o.pierce = 99; o.dmg *= 1.5; }
      if (h(1,0)) o.rate *= 1.3; if (h(1,1)) o.rng += 1.5; if (h(1,2)) o.mark = 1; if (h(1,3)) o.volley = 2;
      if (h(2,0)) o.hBurn = o.dmg * .35; if (h(2,1)){ o.hSlow = .4; o.hSlowT = 1.5; } if (h(2,2)) o.giant = 1.6; if (h(2,3)) o.exec = .15; }
    if (t.k === 'lla'){ if (h(0,0)) o.dmg *= 1.3; if (h(2,1)) o.dmg *= 1.4; o.burn = o.dmg * 1.4; o.burnT = 2; if (h(0,1)){ o.burnT += 2; o.burn *= 1.5; } if (h(0,2)) o.melt = 1; if (h(0,3)) o.spread = 1;
      if (h(1,0)) o.rng += .8; if (h(1,1)) o.rate *= 1.3; if (h(1,2)) o.nova = 1; if (h(1,3)){ o.novaCd = 3; o.novaR = 3.2; }
      if (h(2,0)) o.cone = 1.05; if (h(2,2)) o.air = 1; if (h(2,3)) o.strike = {cd:5, mul:8, r:1, c:'#ff7a2a', burn:1}; }
    if (rage > 0 && t.k !== 'min') o.rate *= 1.6;
    if (t.k === 'min'){ o.rng = mineR(t); o.inc = 20 + 5 * (t.lvl - 1) + (h(0,0) ? 15 : 0) + (h(0,1) ? 20 : 0) + (h(0,3) ? 40 : 0); if (h(0,2)) o.interest = .05; if (h(0,3)){ o.interest = .08; o.intCap = 100; } }
    return o;
  }
  const costOf = k => Math.round(TT[k].cost * (towers.some(m => m.k === 'min' && has(m,2,2)) ? .9 : 1));
  const rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
  function applyOn(e, s, t){
    if (s.hBurn){ e.burnT = Math.max(e.burnT, s.hBurnT); e.burn = Math.max(e.burn, s.hBurn); e.burnSrc = t; }
    if (s.hSlow){ e.slow = Math.max(e.slow, s.hSlow); e.slowT = Math.max(e.slowT, s.hSlowT); }
    if (s.mark) e.mark = 3;
  }

  /* ================= oleadas ================= */
  function comp(w){
    const o = [['sol', Math.round(6 + w * 1.5)]];
    if (w >= 3) o.push(['cor', w]);
    if (w >= 4) o.push(['esc', Math.floor(w * .6)]);
    if (w >= 6 && w % 2 === 0) o.push(['vol', Math.floor(w * .7)]);
    if (w >= 7) o.push(['san', Math.floor(w / 4)]);
    if (w >= 8) o.push(['gol', Math.floor((w - 5) * .7)]);
    if (w >= 9 && w % 2 === 1) o.push(['top', Math.floor(w / 3)]);
    if (w >= 10) o.push(['div', Math.floor(w / 3)]);
    if (w >= 11) o.push(['bru', Math.floor(w / 5)]);
    if (w >= 12 && w % 2 === 0) o.push(['ari', Math.floor((w - 8) / 2)]);
    if (w % 5 === 0) o.push(['jef', w / 5]);
    return o;
  }
  const hpScale = w => 24 * Math.pow(1.15, w - 1) * DIFF[cfg.diff].hp;
  function startWave(early){
    if (phase !== 'play' || active || (!cfg.inf && wave >= WAVES)) return;
    if (early && next > 0 && wave > 0){ const b = Math.round(next * 3); gold += b; earned += b; floats.push({x:10, y:2, t:`+${b} oro por adelantar`, c:'#ffae2b', l:1.6}); }
    wave++; active = true; next = 0; api.music && api.music(wave % 5 === 0 ? 1 : .7);
    queue = []; comp(wave).forEach(([k, n]) => { for (let i = 0; i < n; i++) if (k !== 'jef') queue.push(k); });
    queue.sort(() => Math.random() - .5);
    const drake = wave >= 20 && wave % 10 === 0;
    if (wave % 5 === 0) for (let i = 0; i < wave / 5 - (drake ? 1 : 0); i++) queue.push('jef');
    if (drake) queue.push('dra');
    qT = .5;
    const boss = wave % 5 === 0, fly = comp(wave).some(([k]) => k === 'vol');
    banner = {t:`OLEADA ${wave}`, s:drake ? '¡El Dragón de forja surca el cielo!' : boss ? '¡Llega el Señor de hierro!' : fly ? 'Enemigos voladores: usa arqueros, mago o balista' : `${queue.length} enemigos en camino`, l:2.6, c:boss ? '#ff5a1f' : '#ffae2b'};
    api.snd(196, .35, 'sawtooth', .04, 0); setTimeout(() => api.snd(294, .5, 'sawtooth', .04, 0), 250);
    if (boss) setTimeout(() => api.snd(70, .9, 'sawtooth', .07, -30), 600);
    bar(); if (!sel) panel();
  }
  function spawn(k, pi, d){
    const E = ET[k], hp = hpScale(wave) * E.hp * (k === 'jef' && wave >= 20 ? 1.6 : 1);
    const P = PATHS[pi], s = P.pts[0];
    const e = {k, p:pi, d:d || 0, x:s[0], y:s[1], hp, max:hp, sh:E.shield ? hp * E.shield : 0, shMax:E.shield ? hp * E.shield : 0, spd:1.3, slow:0, slowT:0, stun:0, hit:0, mark:0, ht:2, ab:5, prog:0, fx:1, fy:0, ph:Math.random() * 9, burn:0, burnT:0, melt:0, under:false, bur:rand(1.5, 3)};
    if (E.fly){ e.sx = clamp(s[0], .5, N - .5); e.sy = clamp(s[1], .5, N - .5); e.len = Math.hypot(castleC[0] - e.sx, castleC[1] - e.sy); }
    foes.push(e); return e;
  }

  /* ================= combate ================= */
  function levelUp(t){ if (t.lvl >= MAXL) return; t.lvl++; if (t.lvl >= MAXL && api.ach) api.ach('max'); [523, 659, 880].forEach((f, i) => setTimeout(() => api.snd(f, .12, 'triangle', .035), i * 70)); floats.push({x:t.x + .5, y:t.y, t:`Nivel ${t.lvl}`, c:'#ffd23a', l:1.2}); fx.push({x:t.x + .5, y:t.y + .5, ring:.9, l:.4, c:'255,210,58'}); if (sel === t) panel(); }
  function gainXp(t, v){ if (!t || t.k === 'min' || t.lvl >= MAXL) return; t.xp += v * aura(t)[3] * (t.k === 'mag' && has(t,2,2) ? 1.3 : 1); while (t.lvl < MAXL && t.xp >= need(t.lvl)){ t.xp -= need(t.lvl); levelUp(t); } }
  function hurt(e, d, t, o = {}){
    if (e.dead || (e.under && !o.force)) return;
    const E = ET[e.k];
    let a = d * (e.mark > 0 ? 1.25 : 1);
    if (!o.magic) a *= 1 - E.arm * (e.melt > 0 ? .5 : 1);
    if (o.anti && E.arm) a *= 1.5;
    const sx = o.s; if (sx){ if (E.fly) a *= sx.airX; if (E.boss || e.k === 'gol') a *= sx.giant; if (E.arm) a *= sx.armX; }
    let dealt = 0;
    if (e.sh > 0){ const ab = Math.min(e.sh, a); e.sh -= ab; a -= ab; dealt += ab; if (e.sh <= 0) fx.push({x:e.x, y:e.y, ring:.5, l:.3, c:'143,169,201'}); }
    dealt += Math.min(e.hp, a); e.hp -= a; e.hit = .1;
    if (t){ t.dealt += dealt; gainXp(t, dealt); }
    if (o.show && dealt >= 1 && floats.length < 50) floats.push({x:e.x + rand(-.2, .2), y:e.y - .4, t:fmtI(dealt), c:o.crit ? '#ffd23a' : '#ffffff', l:.6, sm:1});
    if (sx && e.hp > 0){ if (sx.exec && !E.boss && e.hp < e.max * sx.exec){ e.hp = 0; if (floats.length < 50) floats.push({x:e.x, y:e.y - .4, t:'¡ejecutado!', c:'#5fd4ff', l:.8, sm:1}); } else applyOn(e, sx, t); }
    if (e.hp <= 0) kill(e, t);
  }
  function kill(e, t){
    if (e.dead) return;
    e.dead = true; kills++; const E = ET[e.k]; gold += E.gold; earned += E.gold;
    if (t){ t.kills++; gainXp(t, E.gold * 3); }
    for (let i = 0; i < (E.boss ? 40 : 9); i++) fx.push({x:e.x, y:e.y, vx:rand(-2.5, 2.5), vy:rand(-3, .5), l:rand(.4, .8), c:E.col});
    if (floats.length < 50) floats.push({x:e.x, y:e.y - .2, t:'+' + E.gold, c:'#ffd23a', l:.7, sm:1});
    if (e.burnT > 0 && e.spread){ fx.push({x:e.x, y:e.y, ring:1.3, l:.35, c:'255,122,42'}); for (const f of foes) if (!f.dead && !f.under && Math.hypot(f.x - e.x, f.y - e.y) < 1.3){ f.burnT = Math.max(f.burnT, 2.5); f.burn = Math.max(f.burn, e.burn); f.burnSrc = e.burnSrc; f.spread = 1; } }
    for (const m of towers) if (m.k === 'min' && has(m,2,1) && Math.hypot(m.x + .5 - e.x, m.y + .5 - e.y) <= mineR(m)){ gold += 2; earned += 2; m.mined += 2; }
    if (E.split){ for (const dd of [-.25, .25]){ const m = spawn('mini', e.p, Math.max(0, e.d + dd)); if (e.fly) m.d = e.d; } }
    if (E.boss){ shake = 1; api.ach && (api.ach('boss'), e.k === 'dra' && api.ach('dragon'), api.shake(14, .6), api.flash('#ffd23a', .35), api.hitstop(.15)); api.snd(60, 1, 'sawtooth', .07, -20); banner = {t:'¡JEFE DERROTADO!', s:`+${E.gold} de oro`, l:2.2, c:'#41f59b'}; }
    else S('kill', 260, .08, 'triangle', .03, -120);
  }
  function inRange(t, s){
    const cx = t.x + .5, cy = t.y + .5, L = [];
    for (const e of foes){ if (e.dead || e.under || (ET[e.k].fly && !s.air)) continue; const d = Math.hypot(e.x - cx, e.y - cy); if (d <= s.rng && d >= s.min){ e._d = d; L.push(e); } }
    const m = t.mode;
    L.sort(m === 'last' ? (a, b) => a.prog - b.prog : m === 'strong' ? (a, b) => b.hp + b.sh - a.hp - a.sh : m === 'close' ? (a, b) => a._d - b._d : (a, b) => b.prog - a.prog);
    return L;
  }
  function splash(x, y, r, d, t, o = {}){
    fx.push({x, y, ring:r, l:.35, c:o.c || '255,174,43'});
    for (let i = 0; i < 6; i++) fx.push({x, y, vx:rand(-2, 2), vy:rand(-3, -.5), l:.4, c:'#ffb84a'});
    for (const e of foes) if (!e.dead && !e.under && !(ET[e.k].fly && !o.air) && Math.hypot(e.x - x, e.y - y) <= r + ET[e.k].r * .5){ hurt(e, d, t, o); if (o.stun) e.stun = Math.max(e.stun, o.stun); if (o.knock && !e.dead && !ET[e.k].boss && !ET[e.k].fly) e.d = Math.max(0, e.d - o.knock); }
    if (o.fire) zones.push({x, y, r:r * .8, t:3, dps:d * .35, src:t});
  }
  function fire(t, s, ts){
    const cx = t.x + .5, cy = t.y + .5, e = ts[0], E = ET[e.k];
    t.ang = Math.atan2(e.y - cy, e.x - cx); t.flash = .08;
    const lead = k => { if (E.fly) return [e.x + e.fx * E.sp * e.spd * k, e.y + e.fy * E.sp * e.spd * k]; return posAt(PATHS[e.p], e.d + E.sp * e.spd * (1 - e.slow) * k); };
    if (t.k === 'arq'){ ts.slice(0, s.multi).forEach(e => { const c = Math.random() < s.crit; shots.push({k:'arrow', x:cx, y:cy - .2, e, d:s.dmg * (c ? s.critX : 1), t, sp:15, crit:c, s}); }); S('arq', 1100, .03, 'square', .01); }
    if (t.k === 'can'){ for (let i = 0; i <= s.dbl; i++){ const [px, py] = lead(.35 + i * .15); shots.push({k:'ball', x:cx, y:cy, tx:px, ty:py, d:s.dmg, t, sp:9, r:s.splash, stun:s.stun, s}); } S('can', 140, .1, 'square', .04, -60); }
    if (t.k === 'mor'){ for (let i = 0; i < s.barrage; i++){ const [px, py] = lead(1.2 + (i ? rand(-.6, .6) : 0)); shots.push({k:'shell', sx:cx, sy:cy, tx:px + (i ? rand(-.6, .6) : 0), ty:py + (i ? rand(-.6, .6) : 0), T:1.2, u:0, d:s.dmg, t, r:s.splash, fire:s.fire, s}); } S('mor', 90, .18, 'sine', .06, -30); }
    if (t.k === 'mag'){
      const hl = [e]; let cur = e;
      for (let i = 0; i < s.chain; i++){ let best = null, bd = 2.2; for (const f of foes){ if (f.dead || f.under || hl.includes(f)) continue; const d = Math.hypot(f.x - cur.x, f.y - cur.y); if (d < bd){ bd = d; best = f; } } if (!best) break; hl.push(best); cur = best; }
      fx.push({bolt:[[cx, cy - .3], ...hl.map(f => [f.x, f.y])], l:.18});
      hl.forEach((f, i) => { hurt(f, s.dmg * (i ? .7 : 1), t, {magic:1, s}); f.slow = Math.max(f.slow, s.slow); f.slowT = Math.max(f.slowT, s.slowT); if (s.freeze && Math.random() < s.freeze) f.stun = Math.max(f.stun, s.freezeT); });
      S('mag', 1500, .06, 'sawtooth', .015, -900);
    }
    if (t.k === 'lla'){
      const a = t.ang;
      for (const f of foes){ if (f.dead || f.under || (ET[f.k].fly && !s.air)) continue; const dx = f.x - cx, dy = f.y - cy, d = Math.hypot(dx, dy); if (d > s.rng + ET[f.k].r) continue; let da = Math.abs(Math.atan2(dy, dx) - a); if (da > Math.PI) da = TAU - da; if (da > s.cone && d > .7) continue;
        hurt(f, s.dmg, t); if (f.dead) continue; f.burnT = Math.max(f.burnT, s.burnT); f.burn = Math.max(f.burn, s.burn); f.burnSrc = t; if (s.melt) f.melt = s.burnT; if (s.spread) f.spread = 1; }
      for (let i = 0; i < 3; i++){ const aa = a + rand(-s.cone * .6, s.cone * .6), v = rand(3.2, 4.6) * s.rng / 2.2; fx.push({x:cx + Math.cos(a) * .4, y:cy + Math.sin(a) * .4, vx:Math.cos(aa) * v, vy:Math.sin(aa) * v, l:rand(.3, .45), c:Math.random() < .5 ? '#ff7a2a' : '#ffd23a', fl:1}); }
      S('lla', 110, .08, 'sawtooth', .012, 40);
    }
    if (t.k === 'bal'){ for (let i = 0; i < s.volley; i++){ const a = t.ang + (s.volley > 1 ? (i - .5) * .14 : 0); shots.push({k:'bal', x:cx, y:cy, vx:Math.cos(a), vy:Math.sin(a), left:s.rng + 1.5, sp:13, hits:[], pierce:s.pierce, d:s.dmg, t, boom:s.boom, mark:s.mark, s}); } S('bal', 520, .09, 'triangle', .04, -300); }
  }

  /* ================= habilidades del jugador ================= */
  const AB = {met:{n:'Meteoro', cd:40, ic:'☄', key:'Q'}, fro:{n:'Escarcha', cd:55, ic:'❄', key:'E'}, for:{n:'Fortificar', cd:60, ic:'⚒', key:'R'}};
  const repCost = () => 40 + repairs * 25;
  function repair(){
    if (phase !== 'play') return;
    const c = repCost();
    if (lives >= maxLives || gold < c){ S('no', 150, .1, 'square', .03); return; }
    gold -= c; repairs++; const add = Math.min(3, maxLives - lives); lives += add;
    floats.push({x:castleC[0], y:castleC[1] - 1, t:'+' + add + ' vidas', c:'#41f59b', l:1.3}); fx.push({x:castleC[0], y:castleC[1], ring:1.6, l:.5, c:'65,245,155'});
    [392, 523, 659].forEach((f, i) => setTimeout(() => api.snd(f, .12, 'triangle', .04), i * 80)); bar();
  }
  function useAbility(k){
    if (phase !== 'play' || abil[k] > 0) { if (abil[k] > 0) S('no', 150, .1, 'square', .03); return; }
    if (k === 'met'){ aiming = !aiming; sel = null; pend = null; panel(); bar(); return; }
    if (k === 'for'){ abil.for = AB.for.cd; rage = 8; tint = {c:'255,122,42', l:.6}; banner = {t:'¡FORTIFICAR!', s:'Todas las torres disparan un 60 % más rápido durante 8 s', l:1.8, c:'#ff7a2a'}; [262, 330, 392, 523].forEach((f, i) => setTimeout(() => api.snd(f, .14, 'square', .03), i * 70)); for (const t of towers) fx.push({x:t.x + .5, y:t.y + .5, ring:.8, l:.4, c:'255,122,42'}); bar(); }
    if (k === 'fro'){ abil.fro = AB.fro.cd; tint = {c:'120,200,255', l:.8}; for (const e of foes){ e.slow = Math.max(e.slow, .5); e.slowT = Math.max(e.slowT, 5); } api.snd(1800, .6, 'sine', .04, -1200); banner = {t:'ESCARCHA', s:'Todos los enemigos ralentizados 5 s', l:1.6, c:'#7fd8ff'}; bar(); }
  }
  function meteor(x, y){
    aiming = false; abil.met = AB.met.cd; bar();
    fx.push({met:[x, y], l:.6, L:.6}); api.snd(900, .6, 'sawtooth', .03, -800);
    setTimeout(() => { if (phase !== 'play') return; splash(x, y, 2.2, 80 + wave * 22, null, {stun:.6, air:1, c:'255,90,31'}); shake = .8; api.shake && (api.shake(10, .4), api.flash('#ff7a3d', .25)); api.snd(55, .7, 'sawtooth', .08, -20); for (let i = 0; i < 24; i++) fx.push({x, y, vx:rand(-4, 4), vy:rand(-5, -1), l:rand(.5, 1), c:'#ff7a3d'}); }, 600 / speed);
  }

  /* ================= interfaz ================= */
  function bar(){
    if (phase === 'setup'){ api.tools(''); return; }
    api.tools(ORDER.map((k, i) => `<button type="button" class="chip tw" data-b="${k}" aria-pressed="${build === k && !aiming}" title="${TT[k].desc} (tecla ${i + 1})"><span style="color:${TT[k].col}">${ICON[k]}</span> ${TT[k].s} <em>${costOf(k)}</em></button>`).join('') +
      `<span class="tsep"></span>` +
      Object.entries(AB).map(([k, a]) => `<button type="button" class="chip ab" data-ab="${k}" aria-pressed="${k === 'met' && aiming}" title="${a.n} (tecla ${a.key})">${a.ic} ${a.n} <em data-cd="${k}">${abil[k] > 0 ? Math.ceil(abil[k]) + ' s' : 'listo'}</em></button>`).join('') +
      `<button type="button" class="chip ab" data-rep title="Reparar muralla: +3 vidas (tecla H)" ${lives >= maxLives ? 'disabled' : ''}>♥ Reparar <em>${repCost()}</em></button>` +
      `<span class="tsep"></span><button type="button" class="chip" data-wave ${active ? 'disabled' : ''}>${active ? `oleada ${wave} en curso` : `▶ Oleada ${wave + 1}`}</button><button type="button" class="chip" data-speed aria-pressed="${speed > 1}">x${speed}</button>`,
      e => { const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.b){ build = b.dataset.b; sel = null; aiming = false; pend = null; panel(); bar(); api.snd(600, .04, 'triangle', .03); }
        if (b.dataset.ab) useAbility(b.dataset.ab);
        if ('rep' in b.dataset) repair();
        if ('wave' in b.dataset) startWave(true);
        if ('speed' in b.dataset){ speed = speed === 3 ? 1 : speed + 1; bar(); } });
  }
  function tick(){
    const T = api.toolsEl;
    T.querySelectorAll('[data-b]').forEach(b => { const c = costOf(b.dataset.b); b.classList.toggle('poor', gold < c); const em = b.querySelector('em'); if (em && em.textContent != c) em.textContent = c; });
    const rp = T.querySelector('[data-rep]'); if (rp){ rp.disabled = lives >= maxLives; rp.classList.toggle('poor', gold < repCost()); rp.querySelector('em').textContent = repCost(); }
    T.querySelectorAll('[data-cd]').forEach(m => { const k = m.dataset.cd; m.textContent = abil[k] > 0 ? Math.ceil(abil[k]) + ' s' : 'listo'; m.parentElement.classList.toggle('poor', abil[k] > 0); });
  }
  const STK = 'nf-ferrum-stars';
  const getStars = () => { try { return JSON.parse(localStorage.getItem(STK)) || {}; } catch (e) { return {}; } };
  const starTxt = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  const mapSvg = (M, on) => `<svg viewBox="-1.5 -1.5 23 23" aria-hidden="true"><rect x="-1" y="-1" width="22" height="22" rx="1.5" fill="${M.ground[0]}"/>${M.paths.map(p => `<polyline points="${p.map(([x, y]) => `${x + .5},${y + .5}`).join(' ')}" fill="none" stroke="${on ? '#ffae2b' : '#6b5638'}" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}<rect x="${M.castle.x}" y="${M.castle.y}" width="${M.castle.w}" height="${M.castle.h}" fill="#3d2b1d" stroke="#ff5a1f" stroke-width=".35"/></svg>`;
  const nextList = w => comp(w).map(([k, n]) => `<span class="en"><i style="background:${ET[k].col}"></i>${n} × ${ET[k].n}</span>`).join('');
  function panel(){
    const wide = api.W >= 900;
    if (phase === 'setup'){
      api.panelTop(wide ? null : R3 ? Math.round(api.H * .4) : 6);
      const stars = getStars();
      api.panel(`<div class="tp"><h3>Nueva defensa</h3><p class="tp-sub">Elige mapa y dificultad</p>
        <h4>Mapa</h4><div class="maps">${MAPS.map((M, i) => `<button type="button" class="mapb ${i === cfg.map ? 'on' : ''}" data-map="${i}">${mapSvg(M, i === cfg.map)}<b>${M.n} <em class="mst" title="Mejor resultado en ${DIFF[cfg.diff].n.toLowerCase()}">${starTxt(stars[i + '-' + cfg.diff] || 0)}</em></b><span>${M.d}</span></button>`).join('')}</div>
        <h4>Dificultad</h4><div class="seg2">${DIFF.map((d, i) => `<button type="button" class="chip" data-diff="${i}" aria-pressed="${i === cfg.diff}">${d.n}</button>`).join('')}</div>
        <p class="tp-d">${DIFF[cfg.diff].lives} vidas · ${DIFF[cfg.diff].gold} de oro inicial · puntos x${String(DIFF[cfg.diff].mult).replace('.', ',')}</p>
        <label class="chk" style="margin-top:10px"><input type="checkbox" id="fe-inf" ${cfg.inf ? 'checked' : ''}> Modo infinito (oleadas sin límite)</label>
        <button type="button" class="btn main" data-go style="width:100%;margin-top:14px">⚔ Empezar defensa</button></div>`);
      return;
    }
    placePanel();
    if (!sel){
      if (!wide){ api.panel(null); return; }
      api.panel(`<div class="tp"><h3>${MAPS[cfg.map].n}</h3><p class="tp-sub">${DIFF[cfg.diff].n}${cfg.inf ? ' · infinito' : ''} · oleada ${wave}${cfg.inf ? '' : '/' + WAVES} · vidas ${lives}/${maxLives}</p>
        <h4>${active ? `Oleada ${wave} en curso` : `Próxima oleada · ${wave + 1}`}</h4><div class="ens">${nextList(active ? wave : wave + 1)}</div>
        <h4>Torres</h4>${ORDER.map((k, i) => `<div class="tp-row"><b style="color:${TT[k].col}">${ICON[k]} ${TT[k].s}</b><span>${costOf(k)} oro · tecla ${i + 1}</span></div><p class="tp-d">${TT[k].desc}</p>`).join('')}
        <h4>Poderes</h4><p class="tp-d">☄ Meteoro (Q): elige un punto del mapa. ❄ Escarcha (E): ralentiza a todos 5 s. ⚒ Fortificar (R): las torres disparan un 60 % más rápido 8 s. ♥ Reparar (H): +3 vidas, cada vez más caro.</p>
        <h4>Atajos</h4><p class="tp-d">Espacio lanza la oleada · U entrena la torre elegida · X la vende · T cambia su objetivo · P pausa</p>
        ${R3 ? '<h4>Cámara 3D</h4><p class="tp-d">Flechas o WASD giran y acercan · rueda para el zoom · clic derecho y arrastrar para girar · mayúsculas + clic derecho para desplazar · botones arriba a la izquierda.</p>' : ''}</div>`);
      return;
    }
    const t = sel, b = TT[t.k], s = st(t), p = pts(t), tc = trainCost(t), sell = Math.round(t.spent * .7);
    const node = (bi, i) => { const owned = t.sk[bi] > i, capOk = i < 3 || t.lvl >= CAPL, avail = !owned && t.sk[bi] === i && p > 0 && capOk, [nm, ds] = b.tree[bi].s[i];
      return `<button type="button" class="sk ${owned ? 'own' : avail ? 'av' : 'lock'}${i === 3 ? ' ult' : ''}" data-sk="${bi}" ${avail ? '' : 'disabled'}><b>${nm}</b><span>${ds}</span>${i === 3 && !owned && !capOk ? `<i class="cap">requiere nivel ${CAPL}</i>` : ''}</button>`; };
    const used = t.sk[0] + t.sk[1] + t.sk[2];
    const stats = t.k === 'min'
      ? `<span>oro/oleada<b>${s.inc}</b></span><span>interés<b>${s.interest ? '5 %' : '—'}</b></span><span>radio<b>${fmt(s.rng)}</b></span><span>aura<b>${has(t,1,0) ? '+' + ((has(t,1,0) ? 10 : 0) + (has(t,1,1) ? 10 : 0)) + ' %' : '—'}</b></span>`
      : `<span>daño<b>${fmt(s.dmg)}</b></span><span>disparos/s<b>${fmt(s.rate)}</b></span><span>alcance<b>${fmt(s.rng)}</b></span><span>${s.air ? 'aire y tierra' : 'solo tierra'}<b>${s.aura > 0 ? '+' + Math.round(s.aura * 100) + ' % mina' : t.k === 'can' || t.k === 'mor' ? 'radio ' + fmt(s.splash) : t.k === 'bal' ? 'atraviesa ' + s.pierce : t.k === 'lla' ? 'quema ' + fmt(s.burn) + '/s' : t.k === 'mag' ? 'frena ' + Math.round(s.slow * 100) + ' %' : s.crit ? 'crítico 20 %' : '1 objetivo'}</b></span>`;
    api.panel(`<div class="tp"><div class="tp-h"><h3 style="color:${b.col}">${ICON[t.k]} ${b.n}</h3><button type="button" class="tp-x" data-desel aria-label="Cerrar">×</button></div>
      <p class="tp-sub">Nivel <b>${t.lvl}</b>${t.lvl >= MAXL ? ' (máximo)' : ''}${t.k === 'min' ? ` · ${fmtI(t.mined)} de oro generado` : ` · ${t.kills} bajas · ${fmtI(t.dealt)} de daño`}</p>
      ${t.k === 'min' ? '<p class="tp-d">La mina sube de nivel entrenándola con oro.</p>' : `<div class="tp-xp"><i id="tp-xpb" style="width:${t.lvl >= MAXL ? 100 : Math.min(100, t.xp / need(t.lvl) * 100)}%"></i></div>
      <p class="tp-d" id="tp-xpt">${t.lvl >= MAXL ? 'Experiencia al máximo' : `Experiencia ${Math.floor(t.xp)} / ${need(t.lvl)}`}</p>`}
      <div class="tp-st">${stats}</div>
      ${t.k === 'min' ? '' : `<h4>Objetivo</h4><div class="seg2">${MODES.map(([k, l]) => `<button type="button" class="chip" data-mode="${k}" aria-pressed="${t.mode === k}">${l}</button>`).join('')}</div>`}
      <h4>Árbol de habilidades <em class="${p ? 'tp-p' : ''}">${p} ${p === 1 ? 'punto' : 'puntos'}</em></h4>
      <p class="tp-d">Un punto por nivel (máximo ${MAXL}). La última habilidad de cada rama pide nivel ${CAPL}: no da para todo, elige.</p>
      <div class="tree t3">${[0, 1, 2].map(bi => `<div class="br"><p>${b.tree[bi].n}</p>${[0, 1, 2, 3].map(i => node(bi, i)).join('<i class="ln"></i>')}</div>`).join('')}</div>
      <div class="tp-act"><button type="button" class="btn sm main" data-train ${t.lvl >= MAXL || gold < tc ? 'disabled' : ''}>Entrenar · ${tc}</button><button type="button" class="btn sm" data-sell>Vender · +${sell}</button><button type="button" class="btn sm" data-respec ${used && gold >= 50 ? '' : 'disabled'} title="Devuelve todos los puntos del árbol">Reiniciar árbol · 50</button></div></div>`);
  }
  function onPanel(e){
    const b = e.target.closest('button, input'); if (!b) return;
    if (phase === 'setup'){
      if (b.dataset.map){ cfg.map = +b.dataset.map; buildMap(); panel(); api.snd(600, .04, 'triangle', .03); }
      if (b.dataset.diff){ cfg.diff = +b.dataset.diff; panel(); api.snd(600, .04, 'triangle', .03); }
      if (b.id === 'fe-inf') cfg.inf = b.checked;
      if ('go' in b.dataset){ reset(); phase = 'play'; bar(); panel(); banner = {t:MAPS[cfg.map].n.toUpperCase(), s:'Construye tus torres. La primera oleada llega en 30 s', l:3, c:'#ffae2b'}; api.snd(330, .3, 'triangle', .05, 330); }
      return;
    }
    if (!sel) return;
    if ('desel' in b.dataset){ sel = null; panel(); return; }
    if (b.dataset.mode){ sel.mode = b.dataset.mode; panel(); }
    if ('sk' in b.dataset) buySkill(+b.dataset.sk);
    if ('train' in b.dataset) train();
    if ('sell' in b.dataset) sellSel();
    if ('respec' in b.dataset && gold >= 50){ gold -= 50; sel.sk = [0, 0, 0]; sel.stk = sel.nova = undefined; api.snd(500, .15, 'triangle', .04, -200); fx.push({x:sel.x + .5, y:sel.y + .5, ring:.9, l:.4, c:'54,226,255'}); panel(); }
  }
  api.panelClick(onPanel);
  function buySkill(bi){ if (sel && pts(sel) > 0 && sel.sk[bi] < 4 && (sel.sk[bi] < 3 || sel.lvl >= CAPL)){ sel.sk[bi]++; api.snd(980, .15, 'triangle', .04, 300); floats.push({x:sel.x + .5, y:sel.y, t:'¡Habilidad!', c:'#41f59b', l:1}); fx.push({x:sel.x + .5, y:sel.y + .5, ring:.9, l:.4, c:'65,245,155'}); panel(); } }
  function train(){ if (!sel) return; const c = trainCost(sel); if (gold >= c && sel.lvl < MAXL){ gold -= c; sel.spent += c; levelUp(sel); sel.xp = 0; panel(); } else api.snd(150, .1, 'square', .03); }
  function sellSel(){ if (!sel) return; const v = Math.round(sel.spent * .7); gold += v; towers = towers.filter(t => t !== sel); floats.push({x:sel.x + .5, y:sel.y, t:'+' + v, c:'#ffd23a', l:1}); fx.push({x:sel.x + .5, y:sel.y + .5, ring:.7, l:.3}); api.snd(300, .12, 'triangle', .03, -100); sel = null; panel(); }

  /* ================= geometría ================= */
  const lay = () => { const W = api.W, H = api.H, side = W >= 900 ? 340 : 0, s = Math.max(10, Math.floor(Math.min((W - side - 20) / N, (H - 20) / N))); return {s, side, ox:Math.floor((W - side - s * N) / 2), oy:W < H ? 8 : Math.floor((H - s * N) / 2)}; };
  const cellAt = (x, y) => { if (R3){ const w = R3.pick(x, y); return w && w[0] >= 0 && w[1] >= 0 && w[0] < N && w[1] < N ? [Math.floor(w[0]), Math.floor(w[1])] : null; } const {s, ox, oy} = lay(), c = Math.floor((x - ox) / s), r = Math.floor((y - oy) / s); return c >= 0 && r >= 0 && c < N && r < N ? [c, r] : null; };
  const worldAt = (x, y) => { if (R3) return R3.pick(x, y) || [-99, -99]; const {s, ox, oy} = lay(); return [(x - ox) / s, (y - oy) / s]; };
  function placePanel(){ if (phase === 'setup') return; const {s, oy} = lay(); api.panelTop(api.W >= 900 ? null : R3 ? Math.round(api.H * .5) : Math.min(oy + s * N + 6, api.H * .42)); }
  function viewRect(){
    const W = api.W, H = api.H, pe = api.panelEl;
    if (pe.hidden) return {x:0, y:0, w:W, h:H};
    return W >= 900 ? {x:0, y:0, w:W - 340, h:H} : {x:0, y:0, w:W, h:Math.max(140, pe.offsetTop)};
  }

  function renderBg(){
    const {s, ox, oy} = lay(), key = [api.W, api.H, s, cfg.map].join();
    if (key === bgKey && bg) return;
    bgKey = key; const dpr = Math.min(2, devicePixelRatio || 1);
    bg = bg || document.createElement('canvas'); bg.width = Math.round(api.W * dpr); bg.height = Math.round(api.H * dpr);
    const c = bg.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const M = MAPS[cfg.map], P = (x, y) => [ox + x * s, oy + y * s];
    const g = c.createRadialGradient(api.W / 2, api.H / 2, 0, api.W / 2, api.H / 2, Math.max(api.W, api.H) * .7); g.addColorStop(0, '#120c07'); g.addColorStop(1, '#060403');
    c.fillStyle = g; c.fillRect(0, 0, api.W, api.H);
    c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(ox - 4, oy - 4, s * N + 8, s * N + 8);
    c.fillStyle = M.ground[0]; c.fillRect(ox, oy, s * N, s * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!block[y][x] && (x + y) % 2){ c.fillStyle = M.ground[1]; c.fillRect(ox + x * s, oy + y * s, s, s); }
    for (const [x, y, k, t] of deco){ const [px, py] = P(x, y);
      if (t === 'stone'){ c.fillStyle = '#3a342c'; c.beginPath(); c.ellipse(px, py, s * (.12 + k * .1), s * (.08 + k * .06), 0, 0, TAU); c.fill(); c.fillStyle = '#4d463b'; c.beginPath(); c.ellipse(px - s * .03, py - s * .03, s * (.06 + k * .05), s * (.04 + k * .03), 0, 0, TAU); c.fill(); }
      else if (t === 'flower'){ c.fillStyle = k > .5 ? '#d36b8a' : '#d9c35a'; c.beginPath(); c.arc(px, py, Math.max(1.2, s * .06), 0, TAU); c.fill(); }
      else { c.fillStyle = M.tint; c.fillRect(px, py, Math.max(1, s * .07), Math.max(2, s * (.15 + k * .15))); c.fillRect(px + s * .1, py + s * .05, Math.max(1, s * .06), Math.max(2, s * (.1 + k * .1))); } }
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [w, col] of [[1.02, '#2c1f13'], [.9, '#3e2d1c'], [.6, '#4b3722']]){
      c.strokeStyle = col; c.lineWidth = s * w;
      for (const Pt of PATHS){ c.beginPath(); Pt.pts.forEach(([x, y], i) => { const [px, py] = P(x, y); i ? c.lineTo(px, py) : c.moveTo(px, py); }); c.stroke(); }
    }
    const rr = (s2 => () => (s2 = s2 * 16807 % 2147483647) / 2147483647)(5);
    c.fillStyle = 'rgba(30,20,10,.55)';
    for (const Pt of PATHS) for (const g of Pt.seg){ const n = Math.ceil(g.l * 3); for (let i = 0; i < n; i++){ const k = i / n, [px, py] = P(g.x1 + (g.x2 - g.x1) * k + rand(-.25, .25) * (rr() > .5 ? 1 : -1) * .5, g.y1 + (g.y2 - g.y1) * k + (rr() - .5) * .5); c.beginPath(); c.arc(px, py, Math.max(1, s * .05), 0, TAU); c.fill(); } }
    c.strokeStyle = 'rgba(255,255,255,.03)'; c.lineWidth = 1;
    for (let i = 0; i <= N; i++){ c.beginPath(); c.moveTo(ox + i * s, oy); c.lineTo(ox + i * s, oy + N * s); c.stroke(); c.beginPath(); c.moveTo(ox, oy + i * s); c.lineTo(ox + N * s, oy + i * s); c.stroke(); }
    const C = M.castle, [kx, ky] = P(C.x, C.y);
    c.fillStyle = '#3d2b1d'; c.fillRect(kx, ky, s * C.w, s * C.h);
    c.fillStyle = '#4e3a29'; for (let yy = 0; yy < C.h * 3; yy++) for (let xx = 0; xx < C.w * 2; xx++) if ((xx + yy) % 2) c.fillRect(kx + xx * s / 2 + 1, ky + yy * s / 3 + 1, s / 2 - 2, s / 3 - 2);
    c.fillStyle = '#5a4330'; for (let i = 0; i < C.w * 2; i++) c.fillRect(kx + i * s * .5 + s * .08, ky - s * .3, s * .3, s * .32);
    c.strokeStyle = '#ff5a1f'; c.lineWidth = 2; c.strokeRect(kx, ky, s * C.w, s * C.h);
    c.strokeStyle = 'rgba(255,174,43,.25)'; c.lineWidth = 1; c.strokeRect(ox - .5, oy - .5, s * N + 1, s * N + 1);
  }

  /* ================= vista 3D ================= */
  const G = {
    N, TT, ET, MAXL, coarse, st, pts, posAt, costOf, keys:api.keys, view:viewRect,
    get phase(){ return phase; }, get mapId(){ return cfg.map; }, get map(){ return MAPS[cfg.map]; },
    get towers(){ return towers; }, get foes(){ return foes; }, get shots(){ return shots; }, get fx(){ return fx; }, get zones(){ return zones; },
    get sel(){ return sel; }, get hov(){ return hov; }, get pend(){ return pend; }, get build(){ return build; }, get aiming(){ return aiming; }, get aim(){ return aim; },
    get paths(){ return PATHS; }, get block(){ return block; }, get deco(){ return deco; }, get castleC(){ return castleC; },
    get shake(){ return shake; }, get rage(){ return rage; }, get gold(){ return gold; }, get lives(){ return lives; }
  };
  function start3d(){
    if (load3d !== 'idle') return; load3d = 'loading';
    const go = () => { if (gone) return; const r = window.NF_F3D && window.NF_F3D.get(window.THREE); if (!r){ load3d = 'off'; return; } R3 = r; R3.attach(G); load3d = 'on'; placePanel(); panel(); };
    if (window.THREE) return go();
    if (!window.__nfThree) window.__nfThree = new Promise((res, rej) => {
      const urls = ['js/three.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];
      const next = () => { const u = urls.shift(); if (!u) return rej(); const sc = document.createElement('script'); sc.src = u; sc.onload = () => window.THREE ? res() : next(); sc.onerror = () => { sc.remove(); next(); }; document.head.appendChild(sc); };
      next();
    });
    window.__nfThree.then(go, () => { load3d = 'off'; });
  }
  function hud3d(c){
    const W = api.W, H = api.H, vr = viewRect(), cx = vr.x + vr.w / 2, P = R3.proj;
    if (phase === 'play'){ const p = P(castleC[0], 4.7, castleC[1]); if (p){ c.fillStyle = 'rgba(6,8,11,.78)'; rrect(p[0] - 30, p[1] - 13, 60, 26, 13); c.fill(); txt('♥ ' + lives, p[0], p[1] + 1, 13, lives > maxLives * .3 ? '#ffae2b' : '#ff5a1f', 'center', 'Chakra Petch, sans-serif', 700); } }
    for (const e of foes){
      if (e.dead || e.under || ET[e.k].boss || (e.hp >= e.max && e.sh >= e.shMax)) continue;
      const p = P(e.x, (e._h || 0) + ET[e.k].r * 3.2 + .1, e.y); if (!p) continue;
      const bw = 26, bh = 4, x = p[0] - bw / 2, y = p[1];
      c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(x - 1, y - 1, bw + 2, bh + 2); c.fillStyle = e.burnT > 0 ? '#ffae2b' : '#41f59b'; c.fillRect(x, y, bw * Math.max(0, e.hp / e.max), bh);
      if (e.shMax){ c.fillStyle = '#9fc0e8'; c.fillRect(x, y - bh - 1, bw * Math.max(0, e.sh / e.shMax), bh); }
    }
    for (const f of floats){ if (f._y0 === undefined) f._y0 = f.y; const p = P(f.x, 1.2 + (f._y0 - f.y) * 1.5, f._y0); if (!p) continue; c.globalAlpha = Math.max(0, Math.min(1, f.l * 1.5)); txt(f.t, p[0], p[1], f.sm ? 12 : 14, f.c, 'center', 'JetBrains Mono, monospace', 700); c.globalAlpha = 1; }
    const boss = foes.find(e => ET[e.k].boss && !e.dead);
    if (boss){ const bw = Math.min(420, vr.w - 120), bx = cx - bw / 2, by = vr.y + 12; c.fillStyle = 'rgba(6,8,11,.85)'; rrect(bx - 10, by, bw + 20, 40, 8); c.fill(); txt(ET[boss.k].n.toUpperCase(), cx, by + 12, 12, '#ff5a1f', 'center', 'Chakra Petch, sans-serif', 700); c.fillStyle = '#300'; c.fillRect(bx, by + 23, bw, 8); c.fillStyle = '#ff5a1f'; c.fillRect(bx, by + 23, bw * Math.max(0, boss.hp / boss.max), 8); }
    let by2 = vr.y + vr.h - 26;
    if (phase === 'play' && !active && (cfg.inf || wave < WAVES)){ const tw = Math.min(vr.w - 24, 400); c.fillStyle = 'rgba(6,8,11,.84)'; rrect(cx - tw / 2, by2 - 15, tw, 30, 15); c.fill(); txt(`Oleada ${wave + 1} en ${Math.ceil(next)} s · ${coarse ? 'toca ▶ para adelantar' : 'Espacio para adelantar'}`, cx, by2, 12, '#ffae2b', 'center', 'JetBrains Mono, monospace', 700); by2 -= 36; }
    if (phase === 'play' && api.W < 900 && !sel){ const nx = comp(active ? wave : wave + 1), tw = Math.min(vr.w - 24, 70 + nx.length * 44); let x = cx - tw / 2 + 10; c.fillStyle = 'rgba(6,8,11,.7)'; rrect(cx - tw / 2, by2 - 13, tw, 26, 13); c.fill(); txt(active ? 'en curso' : 'próxima', x, by2, 11, '#8d9cab', 'left'); x += 60; for (const [k, n] of nx){ c.fillStyle = ET[k].col; c.beginPath(); c.arc(x, by2, 5, 0, TAU); c.fill(); txt('×' + n, x + 8, by2, 11, '#c4d0db', 'left'); x += 44; } }
    if (aiming){ const y = vr.y + (boss ? 66 : 22), tw = Math.min(vr.w - 24, 320); c.fillStyle = 'rgba(6,8,11,.85)'; rrect(cx - tw / 2, y - 14, tw, 28, 14); c.fill(); txt(coarse ? '☄ Toca el mapa para lanzar el meteoro' : '☄ Haz clic en el mapa para lanzar el meteoro', cx, y, 12, '#ff5a1f'); }
    else if (rage > 0){ const y = vr.y + (boss ? 66 : 22); c.fillStyle = 'rgba(6,8,11,.85)'; rrect(cx - 95, y - 14, 190, 28, 14); c.fill(); txt(`⚒ Fortificar · ${Math.ceil(rage)} s`, cx, y, 12, '#ff7a2a', 'center', 'JetBrains Mono, monospace', 700); }
    if (tint){ c.fillStyle = `rgba(${tint.c},${tint.l * .3})`; c.fillRect(0, 0, W, H); }
    if (banner){ const a = Math.max(0, Math.min(1, banner.l * 2, (2.6 - banner.l) * 4 + .2)), bw = Math.min(vr.w - 24, 480), y = vr.y + vr.h * .3; c.globalAlpha = a; c.fillStyle = 'rgba(6,8,11,.8)'; rrect(cx - bw / 2, y - 36, bw, 72, 12); c.fill(); txt(banner.t, cx, y - 10, Math.min(28, bw / 14), banner.c, 'center', 'Chakra Petch, sans-serif', 700); txt(banner.s, cx, y + 18, 12, '#c4d0db'); c.globalAlpha = 1; }
    if (phase === 'setup'){ const y = vr.y + (api.W < 900 ? 88 : Math.min(70, vr.h * .18)); txt('FERRUM', cx, y, Math.min(46, vr.w / 9), '#ffae2b', 'center', 'Chakra Petch, sans-serif', 700); txt(api.W >= 900 ? 'Configura la partida en el panel →' : 'Configura la partida abajo ↓', cx, y + 34, 13, '#c4d0db'); }
  }

  /* ================= bucle del juego ================= */
  bar(); panel(); start3d();
  if (/fe-debug/.test(location.search)) window.__fe = {gold:v => { gold = v; }, wave:v => { wave = v; }, spawn:k => spawn(k, 0), get foes(){ return foes; }};
  return {
    resize(){ bgKey = ''; placePanel(); panel(); },
    destroy(){ gone = true; if (R3){ R3.detach(); R3 = null; } },
    hover(x, y){ hov = cellAt(x, y); this._mx = x; this._my = y; if (R3) aim = R3.pick(x, y); },
    tap(x, y){
      if (phase !== 'play' || (R3 && R3.blockTap)) return;
      if (aiming){ const [wx, wy] = worldAt(x, y); if (wx >= 0 && wy >= 0 && wx <= N && wy <= N) meteor(wx, wy); return; }
      const g = cellAt(x, y); if (!g){ if (sel){ sel = null; panel(); } return; }
      const [c, r] = g, t = towers.find(t => t.x === c && t.y === r);
      if (t){ sel = t; pend = null; panel(); api.snd(700, .04, 'triangle', .02); return; }
      if (sel){ sel = null; panel(); return; }
      if (block[r][c]){ api.snd(160, .08, 'square', .02); return; }
      const cost = costOf(build);
      if (gold < cost){ floats.push({x:c + .5, y:r, t:'Falta oro', c:'#ff5a1f', l:1}); api.snd(150, .12, 'square', .03); return; }
      if (coarse && !(pend && pend[0] === c && pend[1] === r)){ pend = [c, r]; floats.push({x:c + .5, y:r - .2, t:'toca otra vez', c:'#36e2ff', l:.9, sm:1}); return; }
      pend = null;
      gold -= cost;
      towers.push({k:build, x:c, y:r, lvl:1, xp:0, sk:[0, 0, 0], cd:0, ang:-Math.PI / 2, kills:0, dealt:0, mined:0, spent:cost, rain:5, mode:build === 'mor' ? 'strong' : 'first', born:0, flash:0, stun:0});
      api.snd(420, .12, 'triangle', .05, 200); fx.push({x:c + .5, y:r + .5, ring:.8, l:.3});
      for (let i = 0; i < 8; i++) fx.push({x:c + .5, y:r + .9, vx:rand(-1.5, 1.5), vy:rand(-1.5, -.3), l:.5, c:'#7a6450'});
    },
    key(k0, raw){
      if (phase !== 'play') return;
      const k = String(raw || k0).toLowerCase();
      const i = '1234567'.indexOf(k); if (k.length === 1 && i >= 0){ build = ORDER[i]; sel = null; aiming = false; pend = null; bar(); panel(); }
      if (k === ' ' || k === 'enter' || (!raw && k0 === 'a')) startWave(true);
      if (k === 'q') useAbility('met');
      if (k === 'e') useAbility('fro');
      if (k === 'r') useAbility('for');
      if (k === 'h') repair();
      if (k === 'u' && sel) train();
      if (k === 'x' && sel) sellSel();
      if (k === 't' && sel && sel.k !== 'min'){ const m = MODES.findIndex(([a]) => a === sel.mode); sel.mode = MODES[(m + 1) % MODES.length][0]; panel(); }
    },
    update(dt0){
      if (phase !== 'play') return;
      const dt = dt0 * speed;
      for (const k in abil) abil[k] = Math.max(0, abil[k] - dt);
      rage = Math.max(0, rage - dt);
      shake = Math.max(0, shake - dt0 * 2);
      if (tint){ tint.l -= dt0; if (tint.l <= 0) tint = null; }
      if (banner){ banner.l -= dt0; if (banner.l <= 0) banner = null; }
      if (!active && (cfg.inf || wave < WAVES)){ next -= dt; if (next <= 0) startWave(false); }
      if (active && queue.length){ qT -= dt; if (qT <= 0){ const k = queue.shift(); spawn(k, (kills + queue.length) % PATHS.length); qT = k === 'cor' ? .35 : k === 'jef' || k === 'dra' ? 1.8 : k === 'vol' ? .5 : .7; } }
      for (const e of foes){
        if (e.dead) continue;
        const E = ET[e.k];
        e.hit -= dt; e.mark -= dt; e.slowT -= dt; if (e.slowT <= 0) e.slow = 0;
        if (E.dig){ e.bur -= dt; if (e.bur <= 0){ e.under = !e.under; e.bur = e.under ? 1.6 : rand(2.4, 3.4); for (let i = 0; i < 6; i++) fx.push({x:e.x, y:e.y, vx:rand(-1.5, 1.5), vy:rand(-2, -.5), l:.45, c:'#8a6a48'}); } }
        if (e.melt > 0) e.melt -= dt;
        if (e.burnT > 0){ e.burnT -= dt; hurt(e, e.burn * dt, e.burnSrc); if (e.dead) continue; if (Math.random() < dt * 5) fx.push({x:e.x + rand(-.15, .15), y:e.y, vx:0, vy:-1.2, l:.4, c:'#ff7a2a', up:1}); }
        const v = e.stun > 0 ? 0 : E.sp * e.spd * (1 - e.slow) * (e.under ? 1.35 : 1);
        if (e.stun > 0) e.stun -= dt;
        e.d += v * dt;
        const ox = e.x, oy = e.y;
        if (E.fly){ const k = Math.min(1, e.d / e.len); e.x = e.sx + (castleC[0] - e.sx) * k; e.y = e.sy + (castleC[1] - e.sy) * k; e.prog = k; if (k >= 1) e.d = 1e9; }
        else { [e.x, e.y] = posAt(PATHS[e.p], e.d); e.prog = e.d / PATHS[e.p].len; }
        const dx = e.x - ox, dy = e.y - oy, m = Math.hypot(dx, dy); if (m > 1e-4){ e.fx = dx / m; e.fy = dy / m; }
        if (E.heal){ e.ht -= dt; if (e.ht <= 0){ e.ht = 2; fx.push({x:e.x, y:e.y, ring:1.6, l:.4, c:'65,245,155'}); for (const f of foes) if (!f.dead && f !== e && Math.hypot(f.x - e.x, f.y - e.y) < 1.6) f.hp = Math.min(f.max, f.hp + f.max * .08); } }
        if (E.ward){ e.ht -= dt; if (e.ht <= 0){ e.ht = 3.5; fx.push({x:e.x, y:e.y, ring:1.8, l:.45, c:'95,212,255'}); for (const f of foes) if (!f.dead && f !== e && !ET[f.k].boss && Math.hypot(f.x - e.x, f.y - e.y) < 1.8){ f.shMax = Math.max(f.shMax, f.max * .3); f.sh = Math.min(f.shMax, f.sh + f.max * .3); } } }
        if (E.rage && !e.raged && e.hp < e.max * .5){ e.raged = 1; e.spd *= 2.1; floats.push({x:e.x, y:e.y - .4, t:'¡embiste!', c:'#ff7a2a', l:.9, sm:1}); for (let i = 0; i < 10; i++) fx.push({x:e.x, y:e.y, vx:rand(-2, 2), vy:rand(-3, -1), l:.5, c:'#ff7a2a'}); S('ram', 110, .3, 'sawtooth', .05, 80); }
        if (E.drake){ e.ab -= dt; if (e.ab <= 0){ e.ab = 5.5; const tg = towers.filter(t => t.k !== 'min' && Math.hypot(t.x + .5 - e.x, t.y + .5 - e.y) < 3.5).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
          if (tg){ tg.stun = 3; fx.push({bolt:[[e.x, e.y], [tg.x + .5, tg.y + .5]], l:.4, bc:'#ff5a1f'}); fx.push({x:tg.x + .5, y:tg.y + .5, ring:1.2, l:.5, c:'255,90,31'}); for (let i = 0; i < 16; i++) fx.push({x:tg.x + .5, y:tg.y + .5, vx:rand(-2.5, 2.5), vy:rand(-3.5, -.5), l:rand(.4, .8), c:i % 2 ? '#ff7a2a' : '#ffd23a'}); floats.push({x:tg.x + .5, y:tg.y, t:'¡en llamas!', c:'#ff5a1f', l:1, sm:1}); shake = Math.max(shake, .5); S('drake', 70, .6, 'sawtooth', .07, 40); } } }
        else if (E.boss){ e.ab -= dt; if (e.ab <= 0){ e.ab = 7; shake = .6; fx.push({x:e.x, y:e.y, ring:2.2, l:.5, c:'255,90,31'}); api.snd(80, .5, 'sawtooth', .06, -40);
          for (let i = 0; i < 2; i++) spawn('sol', e.p, Math.max(0, e.d - .4 - i * .4));
          for (const t of towers) if (Math.hypot(t.x + .5 - e.x, t.y + .5 - e.y) < 2.4){ t.stun = 1.6; floats.push({x:t.x + .5, y:t.y, t:'aturdida', c:'#ff5a1f', l:.9, sm:1}); } } }
        const end = E.fly ? e.prog >= 1 : e.d >= PATHS[e.p].len;
        if (end){ e.dead = true; const lost = E.boss ? 5 : 1; lives -= lost; leaked += lost; shake = Math.max(shake, .4); api.shake && api.shake(6, .25); tint = {c:'255,40,20', l:.4}; api.snd(80, .4, 'sawtooth', .06, -30); floats.push({x:castleC[0], y:castleC[1] - 1, t:'-' + lost, c:'#ff5a1f', l:1});
          if (lives <= 0){ lives = 0; return finish(false); } }
      }
      for (const t of towers){
        t.born = Math.min(1, t.born + dt0 * 3); t.flash -= dt; if (t.stun > 0){ t.stun -= dt; continue; }
        if (t.k === 'min') continue;
        const s = st(t); t.cd -= dt;
        if (t.cd <= 0){ const ts = inRange(t, s); if (ts.length){ fire(t, s, ts); t.cd = 1 / s.rate; } }
        if (s.rain){ t.rain -= dt; if (t.rain <= 0){ const ts = inRange(t, s); if (ts.length){ t.rain = s.rainCd; const e = ts[0], ex = e.x, ey = e.y; for (let i = 0; i < 16; i++) fx.push({x:ex + rand(-1, 1), y:ey - 2.5 + rand(-1, 0), vx:0, vy:10, l:.25, c:'#8be06f', streak:1}); setTimeout(() => { if (phase === 'play') splash(ex, ey, 1.2, s.dmg * 2.5 * s.rainX, t, {air:1, c:'139,224,111'}); }, 250 / speed); } } }
        if (s.nova){ t.nova = (t.nova === undefined ? 6 : t.nova) - dt; if (t.nova <= 0){ const ts = inRange(t, s); if (ts.length){ t.nova = s.novaCd; const cx = t.x + .5, cy = t.y + .5; fx.push({x:cx, y:cy, ring:s.novaR, l:.45, c:'255,122,42'});
          for (let i = 0; i < 18; i++){ const a = i / 18 * TAU; fx.push({x:cx, y:cy, vx:Math.cos(a) * s.novaR * 2, vy:Math.sin(a) * s.novaR * 2, l:.45, c:i % 2 ? '#ff7a2a' : '#ffd23a', fl:1}); }
          for (const e of foes) if (!e.dead && !e.under && !ET[e.k].fly && Math.hypot(e.x - cx, e.y - cy) < s.novaR){ hurt(e, s.dmg * 6, t, {show:1}); if (!e.dead){ e.burnT = Math.max(e.burnT, s.burnT); e.burn = Math.max(e.burn, s.burn); e.burnSrc = t; } }
          S('nova', 90, .35, 'sawtooth', .05, 60); } } }
        if (s.strike){ const K = s.strike; t.stk = (t.stk === undefined ? K.cd : t.stk) - dt; if (t.stk <= 0){ const ts = inRange(t, s); if (ts.length){ t.stk = K.cd;
          const e = ts.reduce((a, b) => b.hp + b.sh > a.hp + a.sh ? b : a), cx = t.x + .5, cy = t.y + .5, dm = s.dmg * K.mul;
          fx.push({bolt:[[cx, cy], [e.x, e.y]], l:.3, bc:K.c}); fx.push({x:e.x, y:e.y, ring:Math.max(.9, K.r), l:.45, c:rgbOf(K.c)});
          for (let i = 0; i < 10; i++) fx.push({x:e.x, y:e.y, vx:rand(-3, 3), vy:rand(-4, -1), l:rand(.4, .7), c:K.c});
          if (K.r) splash(e.x, e.y, K.r, dm, t, {air:1, show:1, magic:K.magic, s, c:rgbOf(K.c)}); else hurt(e, dm, t, {show:1, crit:1, s});
          if (K.burn) for (const f of foes) if (!f.dead && !f.under && Math.hypot(f.x - e.x, f.y - e.y) < 1.3){ f.burnT = Math.max(f.burnT, 3); f.burn = Math.max(f.burn, s.burn); f.burnSrc = t; if (s.spread) f.spread = 1; }
          shake = Math.max(shake, .2); S('strike', 240, .22, 'sawtooth', .045, -150); } } }
      }
      for (const p of shots){
        if (p.k === 'arrow'){ if (p.e.dead){ p.dead = true; continue; } const dx = p.e.x - p.x, dy = p.e.y - p.y, d = Math.hypot(dx, dy); if (d < .25){ hurt(p.e, p.d, p.t, {crit:p.crit, show:p.crit, s:p.s}); p.dead = true; } else { p.x += dx / d * p.sp * dt; p.y += dy / d * p.sp * dt; p.a = Math.atan2(dy, dx); } }
        if (p.k === 'ball'){ const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy); if (d < .2){ splash(p.tx, p.ty, p.r, p.d, p.t, {stun:p.stun, fire:p.s.fire, knock:p.s.knock, s:p.s}); p.dead = true; S('boom', 110, .12, 'square', .03, -40); } else { p.x += dx / d * p.sp * dt; p.y += dy / d * p.sp * dt; } }
        if (p.k === 'shell'){ p.u += dt / p.T; if (p.u >= 1){ splash(p.tx, p.ty, p.r, p.d, p.t, {fire:p.fire, show:1, stun:p.s.stun, air:p.s.air, s:p.s}); p.dead = true; shake = Math.max(shake, .25); S('mboom', 70, .3, 'sawtooth', .05, -20); } }
        if (p.k === 'bal'){ const st2 = p.sp * dt; p.x += p.vx * st2; p.y += p.vy * st2; p.left -= st2;
          for (const e of foes){ if (e.dead || e.under || p.hits.includes(e) || Math.hypot(e.x - p.x, e.y - p.y) > ET[e.k].r + .2) continue; p.hits.push(e); hurt(e, p.d, p.t, {anti:1, show:1, s:p.s}); if (p.mark) e.mark = 3; if (p.hits.length > p.pierce){ p.left = 0; break; } }
          if (p.left <= 0 || p.x < -1 || p.y < -1 || p.x > N + 1 || p.y > N + 1){ p.dead = true; if (p.boom) splash(p.x, p.y, 1.1, p.d * .8, p.t, {air:1, c:'95,212,255'}); } }
      }
      for (const z of zones){ z.t -= dt; for (const e of foes) if (!e.dead && !e.under && !ET[e.k].fly && Math.hypot(e.x - z.x, e.y - z.y) < z.r) hurt(e, z.dps * dt, z.src); }
      fx.forEach(f => { f.l -= dt0; if (f.vx !== undefined){ f.x += f.vx * dt0; f.y += f.vy * dt0; if (!f.streak && !f.fl && !f.up) f.vy += 6 * dt0; } });
      floats.forEach(f => { f.l -= dt0; f.y -= dt0 * .8; });
      foes = foes.filter(e => !e.dead); shots = shots.filter(p => !p.dead); fx = fx.filter(f => f.l > 0); zones = zones.filter(z => z.t > 0); floats = floats.filter(f => f.l > 0);
      if (active && !queue.length && !foes.length){
        active = false;
        let inc = 20 + wave * 6;
        for (const t of towers) if (t.k === 'min'){ const s = st(t); t.mined += s.inc; inc += s.inc; if (has(t,2,3)){ t.mw = (t.mw || 0) + 1; if (t.mw % 3 === 0) levelUp(t); } if (s.interest){ const it = Math.min(s.intCap, Math.round(gold * s.interest)); inc += it; t.mined += it; } floats.push({x:t.x + .5, y:t.y, t:'+' + s.inc, c:'#ffd23a', l:1.4}); }
        gold += inc; earned += inc;
        banner = {t:`OLEADA ${wave} SUPERADA`, s:`+${inc} de oro`, l:2, c:'#41f59b'}; if (wave >= 5 && api.ach) api.ach('w5'); api.music && api.music(.35); api.snd(660, .2, 'triangle', .04, 200);
        if (!cfg.inf && wave >= WAVES) return finish(true);
        next = 20; bar(); if (!sel) panel();
      }
      uiT -= dt0;
      if (uiT <= 0){ uiT = .25; tick();
        if (sel && sel.k !== 'min'){ const xb = api.panelEl.querySelector('#tp-xpb'), xt = api.panelEl.querySelector('#tp-xpt'); if (xb && sel.lvl < MAXL){ xb.style.width = Math.min(100, sel.xp / need(sel.lvl) * 100) + '%'; xt.textContent = `Experiencia ${Math.floor(sel.xp)} / ${need(sel.lvl)}`; } }
        const tr = api.panelEl.querySelector('[data-train]'); if (tr && sel) tr.disabled = sel.lvl >= MAXL || gold < trainCost(sel); }
      api.score(score(false));
      api.stat(`oro ${fmtI(gold)} · vidas ${lives} · oleada ${wave}${cfg.inf ? '' : '/' + WAVES}${!active && (cfg.inf || wave < WAVES) ? ` · próxima ${Math.ceil(next)} s` : ''}`);
    },
    draw(c){
      if (R3){ c.clearRect(0, 0, api.W, api.H); R3.render(); hud3d(c); return; }
      renderBg();
      const W = api.W, H = api.H, {s, ox, oy} = lay(), T = performance.now() / 1000, P = (x, y) => [ox + x * s, oy + y * s];
      c.save();
      if (shake > 0) c.translate(rand(-5, 5) * shake, rand(-5, 5) * shake);
      c.drawImage(bg, 0, 0, W, H);
      const C = MAPS[cfg.map].castle, [kx, ky] = P(C.x + C.w / 2, C.y);
      c.fillStyle = '#ff5a1f'; c.fillRect(kx, ky - s * 1.3, 2, s); c.beginPath(); c.moveTo(kx + 2, ky - s * 1.3); c.lineTo(kx + s * .7, ky - s * 1.05 + Math.sin(T * 4) * 2); c.lineTo(kx + 2, ky - s * .8); c.fill();
      if (phase === 'play') txt(String(lives), kx, ky + s * C.h / 2, Math.max(10, s * .7), lives > maxLives * .3 ? '#ffae2b' : '#ff5a1f', 'center', 'Chakra Petch, sans-serif', 700);
      for (const Pt of PATHS){ const [px, py] = P(...Pt.pts[0]); const a = Math.sin(T * 3) * .5 + .5; c.fillStyle = `rgba(255,90,31,${.15 + a * .2})`; c.beginPath(); c.arc(clamp(px, ox + 4, ox + s * N - 4), clamp(py, oy + 4, oy + s * N - 4), s * .5, 0, TAU); c.fill(); }
      for (const z of zones){ const [px, py] = P(z.x, z.y); c.fillStyle = `rgba(255,90,31,${.15 + .1 * Math.sin(T * 12)})`; c.beginPath(); c.arc(px, py, z.r * s, 0, TAU); c.fill(); }
      if (sel){ const ss = st(sel), [px, py] = P(sel.x + .5, sel.y + .5); c.fillStyle = sel.k === 'min' ? 'rgba(255,210,58,.07)' : 'rgba(54,226,255,.07)'; c.strokeStyle = sel.k === 'min' ? 'rgba(255,210,58,.6)' : 'rgba(54,226,255,.6)'; c.lineWidth = 1.5; c.setLineDash([6, 4]); c.beginPath(); c.arc(px, py, ss.rng * s, 0, TAU); c.fill(); c.stroke(); if (ss.min){ c.beginPath(); c.arc(px, py, ss.min * s, 0, TAU); c.stroke(); } c.setLineDash([]); }
      else if (phase === 'play' && !aiming){
        const g = pend || (!coarse && hov);
        if (g && !block[g[1]][g[0]] && !towers.some(t => t.x === g[0] && t.y === g[1])){
          const [px, py] = P(g[0] + .5, g[1] + .5), ok = gold >= costOf(build);
          c.fillStyle = ok ? 'rgba(65,245,155,.06)' : 'rgba(255,90,31,.06)'; c.strokeStyle = ok ? 'rgba(65,245,155,.55)' : 'rgba(255,90,31,.55)'; c.lineWidth = 1.2;
          c.beginPath(); c.arc(px, py, TT[build].rng * s, 0, TAU); c.fill(); c.stroke();
          c.globalAlpha = .55; drawTower(c, {k:build, x:g[0], y:g[1], lvl:1, ang:-Math.PI / 2, born:1, sk:[0, 0, 0], flash:0, stun:0}, s, ox, oy, T, true); c.globalAlpha = 1;
        }
      }
      for (const t of towers) drawTower(c, t, s, ox, oy, T);
      const order = foes.slice().sort((a, b) => (ET[a.k].fly ? 1 : 0) - (ET[b.k].fly ? 1 : 0));
      for (const e of order) drawFoe(c, e, s, ox, oy, T);
      for (const p of shots){
        if (p.k === 'arrow'){ const [x, y] = P(p.x, p.y); c.save(); c.translate(x, y); c.rotate(p.a || 0); c.strokeStyle = p.crit ? '#ffd23a' : '#e8d5b0'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-s * .28, 0); c.lineTo(s * .1, 0); c.stroke(); c.fillStyle = '#c9ced6'; c.beginPath(); c.moveTo(s * .14, 0); c.lineTo(s * .04, -s * .05); c.lineTo(s * .04, s * .05); c.fill(); c.restore(); }
        if (p.k === 'ball'){ const [x, y] = P(p.x, p.y); c.fillStyle = '#15191e'; c.beginPath(); c.arc(x, y, Math.max(2.5, s * .13), 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(x - s * .04, y - s * .04, Math.max(1, s * .04), 0, TAU); c.fill(); }
        if (p.k === 'shell'){ const u = p.u, gx = p.sx + (p.tx - p.sx) * u, gy = p.sy + (p.ty - p.sy) * u, h = Math.sin(u * Math.PI) * 3, [x, y] = P(gx, gy - h), [sx2, sy2] = P(gx, gy), [tx, ty] = P(p.tx, p.ty);
          c.strokeStyle = `rgba(255,90,31,${.25 + u * .4})`; c.lineWidth = 1; c.beginPath(); c.arc(tx, ty, p.r * s * (1 - u * .5), 0, TAU); c.stroke();
          c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.arc(sx2, sy2, s * .12, 0, TAU); c.fill(); glow('#ff8a3d', 10); c.fillStyle = '#ffb84a'; c.beginPath(); c.arc(x, y, Math.max(2.5, s * .17), 0, TAU); c.fill(); noGlow(); }
        if (p.k === 'bal'){ const [x, y] = P(p.x, p.y); c.save(); c.translate(x, y); c.rotate(Math.atan2(p.vy, p.vx)); glow('#5fd4ff', 8); c.strokeStyle = '#bdefff'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-s * .45, 0); c.lineTo(s * .2, 0); c.stroke(); noGlow(); c.restore(); }
      }
      for (const f of fx){
        if (f.ring){ const [x, y] = P(f.x, f.y); c.strokeStyle = `rgba(${f.c || '255,174,43'},${Math.min(1, f.l * 2.5)})`; c.lineWidth = 2; c.beginPath(); c.arc(x, y, Math.max(1, f.ring * s * (1.2 - f.l * 1.5)), 0, TAU); c.stroke(); c.fillStyle = `rgba(${f.c || '255,120,40'},${f.l * .5})`; c.fill(); }
        else if (f.bolt){ c.strokeStyle = f.bc || `rgba(210,170,255,${Math.min(1, f.l * 5)})`; c.lineWidth = 2; glow('#c08bff', 12); c.beginPath(); f.bolt.forEach(([bx, by], i) => { const [x, y] = P(bx + (i ? rand(-.08, .08) : 0), by + (i ? rand(-.08, .08) : 0)); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); noGlow(); }
        else if (f.met){ const k = 1 - f.l / f.L, [tx, ty] = P(f.met[0], f.met[1]), x = tx + (1 - k) * s * 6, y = ty - (1 - k) * s * 10; c.strokeStyle = 'rgba(255,90,31,.6)'; c.lineWidth = 1.5; c.beginPath(); c.arc(tx, ty, 2.2 * s, 0, TAU); c.stroke(); glow('#ff5a1f', 24); c.fillStyle = '#ffd38a'; c.beginPath(); c.arc(x, y, s * .45, 0, TAU); c.fill(); noGlow(); c.strokeStyle = 'rgba(255,174,43,.7)'; c.lineWidth = s * .3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + s * 2, y - s * 3.3); c.stroke(); }
        else { const [x, y] = P(f.x, f.y); c.fillStyle = f.c || '#ffae2b'; c.globalAlpha = Math.min(1, f.l * 2); c.fillRect(x, y, Math.max(2, s * .1), Math.max(2, s * (f.streak ? .4 : .1))); c.globalAlpha = 1; }
      }
      for (const f of floats){ const [x, y] = P(f.x, f.y); c.globalAlpha = Math.min(1, f.l * 1.5); txt(f.t, x, y, Math.max(f.sm ? 10 : 11, s * (f.sm ? .38 : .55)), f.c, 'center', 'JetBrains Mono, monospace', 700); c.globalAlpha = 1; }
      const boss = foes.find(e => ET[e.k].boss);
      if (boss){ const bw = Math.min(s * 12, W - 40), bx = ox + (s * N - bw) / 2, by = oy + s * .4; c.fillStyle = 'rgba(6,8,11,.85)'; rrect(bx - 8, by - 6, bw + 16, s * .9 + 18, 6); c.fill(); txt(ET[boss.k].n.toUpperCase(), bx + bw / 2, by + 4, Math.max(10, s * .38), '#ff5a1f', 'center', 'Chakra Petch, sans-serif', 700); c.fillStyle = '#300'; c.fillRect(bx, by + s * .4 + 2, bw, Math.max(5, s * .28)); c.fillStyle = '#ff5a1f'; c.fillRect(bx, by + s * .4 + 2, bw * Math.max(0, boss.hp / boss.max), Math.max(5, s * .28)); }
      if (phase === 'play' && !active && (cfg.inf || wave < WAVES) && !boss){ const [x, y] = P(N / 2, N - .8); c.fillStyle = 'rgba(6,8,11,.82)'; rrect(x - s * 4.5, y - s * .5, s * 9, s * 1, 6); c.fill(); txt(`Oleada ${wave + 1} en ${Math.ceil(next)} s  ·  Espacio para adelantar`, x, y, Math.max(10, s * .36), '#ffae2b', 'center', 'JetBrains Mono, monospace', 700); }
      if (!coarse && api.W < 900 && phase === 'play' && !sel){ /* vista previa compacta */ }
      if (phase === 'play' && api.W < 900 && !sel){ const nx = comp(active ? wave : wave + 1); let x = ox + 6; const y = oy + s * N + 14; if (y < H - 8){ txt(active ? 'en curso:' : 'próxima:', x, y, 11, '#8d9cab', 'left'); x += 64; for (const [k, n] of nx){ c.fillStyle = ET[k].col; c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); txt('×' + n, x + 8, y, 11, '#c4d0db', 'left'); x += 42; } } }
      if (aiming && this._mx !== undefined){ c.strokeStyle = 'rgba(255,90,31,.8)'; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.arc(this._mx, this._my, 2.2 * s, 0, TAU); c.stroke(); c.setLineDash([]); }
      if (aiming){ c.fillStyle = 'rgba(6,8,11,.85)'; rrect(W / 2 - 150, oy + 6, 300, 30, 6); c.fill(); txt('☄ Toca el mapa para lanzar el meteoro', W / 2, oy + 21, 12, '#ff5a1f'); }
      c.restore();
      if (tint){ c.fillStyle = `rgba(${tint.c},${tint.l * .35})`; c.fillRect(0, 0, W, H); }
      if (banner){ const a = Math.min(1, banner.l * 2, (2.6 - banner.l) * 4 + .2), [cx, cy] = P(N / 2, N * .42); c.globalAlpha = Math.max(0, Math.min(1, a)); c.fillStyle = 'rgba(6,8,11,.78)'; const bw = Math.min(W - 24, s * 16); rrect(cx - bw / 2, cy - s * 1.4, bw, s * 2.6, 10); c.fill(); txt(banner.t, cx, cy - s * .4, Math.max(18, s * .95), banner.c, 'center', 'Chakra Petch, sans-serif', 700); txt(banner.s, cx, cy + s * .6, Math.max(11, s * .38), '#c4d0db'); c.globalAlpha = 1; }
      if (load3d === 'loading'){ txt('cargando vista 3D…', 12, 14, 11, '#8d9cab', 'left'); }
      if (phase === 'setup'){ c.fillStyle = 'rgba(6,8,11,.55)'; c.fillRect(0, 0, W, H); if (api.W >= 900){ const [cx, cy] = P(N / 2, N / 2); txt('FERRUM', cx, cy - s, Math.max(28, s * 2), '#ffae2b', 'center', 'Chakra Petch, sans-serif', 700); txt('Configura la partida en el panel →', cx, cy + s * .6, 14, '#c4d0db'); } }
    }
  };

  function drawTower(c, t, s, ox, oy, T, ghost){
    const x = ox + t.x * s, y = oy + t.y * s, b = TT[t.k], m = s * .08, cx = x + s / 2, cy = y + s / 2, k = ghost ? 1 : 1 - Math.pow(1 - t.born, 3);
    c.save(); c.translate(cx, cy + (1 - k) * s * .3); c.scale(k, k); c.translate(-cx, -cy);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + m + 2, y + m + 3, s - m * 2, s - m * 2);
    c.fillStyle = t.k === 'min' ? '#4a3a24' : '#4b3d33'; c.fillRect(x + m, y + m, s - m * 2, s - m * 2);
    c.fillStyle = t.k === 'min' ? '#5e4a2e' : '#5e4e42'; c.fillRect(x + m, y + m, s - m * 2, s * .18);
    c.save(); c.translate(cx, cy);
    if (t.k === 'arq'){ c.fillStyle = b.col; c.beginPath(); c.moveTo(0, -s * .4); c.lineTo(s * .33, -s * .05); c.lineTo(-s * .33, -s * .05); c.fill(); c.rotate(t.ang); c.strokeStyle = '#e8d5b0'; c.lineWidth = Math.max(1, s * .06); c.beginPath(); c.arc(0, s * .08, s * .2, -1.2, 1.2); c.stroke(); }
    if (t.k === 'can'){ c.rotate(t.ang); c.fillStyle = '#2b3138'; c.fillRect(0, -s * .1, s * (t.flash > 0 ? .36 : .44), s * .2); c.fillStyle = b.col; c.beginPath(); c.arc(0, 0, s * .22, 0, TAU); c.fill(); if (t.flash > 0){ glow('#ffae2b', 10); c.fillStyle = '#ffd38a'; c.beginPath(); c.arc(s * .5, 0, s * .12, 0, TAU); c.fill(); noGlow(); } }
    if (t.k === 'mor'){ c.fillStyle = '#2b2218'; c.beginPath(); c.arc(0, s * .05, s * .31, 0, TAU); c.fill(); c.fillStyle = b.col; c.beginPath(); c.ellipse(0, 0, s * .2, s * .14, 0, 0, TAU); c.fill(); c.fillStyle = '#140c05'; c.beginPath(); c.ellipse(0, -s * .02, s * .1, s * .07, 0, 0, TAU); c.fill(); if (t.flash > 0){ c.fillStyle = 'rgba(200,200,200,.5)'; c.beginPath(); c.arc(0, -s * .2, s * .15, 0, TAU); c.fill(); } }
    if (t.k === 'mag'){ c.fillStyle = '#3b2a55'; c.beginPath(); c.moveTo(0, -s * .44); c.lineTo(s * .22, s * .1); c.lineTo(-s * .22, s * .1); c.fill(); glow(b.col, 12); c.fillStyle = b.col; c.beginPath(); c.arc(0, -s * .12 + Math.sin(T * 3 + t.x) * s * .04, s * .11, 0, TAU); c.fill(); noGlow(); }
    if (t.k === 'bal'){ c.rotate(t.ang); c.strokeStyle = '#8a6a48'; c.lineWidth = Math.max(1.5, s * .08); c.beginPath(); c.moveTo(-s * .25, 0); c.lineTo(s * .35, 0); c.stroke(); c.strokeStyle = b.col; c.lineWidth = Math.max(1, s * .05); c.beginPath(); c.arc(s * .05, 0, s * .28, -1.3, 1.3); c.stroke(); c.strokeStyle = '#e8d5b0'; c.lineWidth = 1; c.beginPath(); c.moveTo(s * .13, -s * .27); c.lineTo(t.flash > 0 ? s * .1 : -s * .12, 0); c.lineTo(s * .13, s * .27); c.stroke(); }
    if (t.k === 'lla'){ c.fillStyle = '#3a3f46'; c.beginPath(); c.arc(0, 0, s * .26, 0, TAU); c.fill(); c.rotate(t.ang); c.fillStyle = '#2b2f35'; c.fillRect(0, -s * .06, s * .42, s * .12); glow(b.col, 8); c.fillStyle = b.col; c.beginPath(); c.arc(s * .44, 0, s * .07, 0, TAU); c.fill(); noGlow(); }
    if (t.k === 'min'){ c.fillStyle = '#1a120a'; c.beginPath(); c.moveTo(-s * .24, s * .2); c.lineTo(-s * .24, -s * .05); c.arc(0, -s * .05, s * .24, Math.PI, 0); c.lineTo(s * .24, s * .2); c.fill(); c.strokeStyle = '#8a6a48'; c.lineWidth = Math.max(1, s * .06); c.stroke(); glow('#ffd23a', 8); c.fillStyle = '#ffd23a'; for (let i = 0; i < 3; i++){ const a = T * 2 + i * 2.1; c.fillRect(Math.cos(a) * s * .12 - 1, -s * .02 + Math.sin(a * 1.3) * s * .06, Math.max(2, s * .07), Math.max(2, s * .07)); } noGlow(); }
    c.restore();
    if (!ghost){
      for (let i = 0; i < t.lvl - 1; i++){ c.fillStyle = '#ffd23a'; c.fillRect(x + m + i * s * .13, y + s - m - s * .1, s * .09, s * .09); }
      if (pts(t) > 0){ c.fillStyle = '#41f59b'; glow('#41f59b', 6); c.beginPath(); c.arc(x + s - m * 1.5, y + m * 1.5, Math.max(2.5, s * .1), 0, TAU); c.fill(); noGlow(); }
      if (t === sel){ c.strokeStyle = '#36e2ff'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, s - 2, s - 2); }
      if (t.stun > 0){ c.fillStyle = 'rgba(40,40,50,.55)'; c.fillRect(x + m, y + m, s - m * 2, s - m * 2); c.strokeStyle = '#ffae2b'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 3; i++){ const a = T * 6 + i * 2.1; c.moveTo(cx + Math.cos(a) * s * .3, cy - s * .35 + Math.sin(a) * s * .08); c.lineTo(cx + Math.cos(a) * s * .3 + 2, cy - s * .35 + Math.sin(a) * s * .08 + 2); } c.stroke(); }
    }
    c.restore();
  }
  function drawFoe(c, e, s, ox, oy, T){
    const E = ET[e.k], x = ox + e.x * s, y0 = oy + e.y * s, r = E.r * s, fly = E.fly, bob = Math.sin(T * 10 + e.ph) * s * .04, y = y0 + bob - (fly ? s * .45 : 0);
    if (e.under){ c.fillStyle = '#4a3826'; c.beginPath(); c.ellipse(x, y0 + r * .3, r * 1.2, r * .55, 0, 0, TAU); c.fill(); c.fillStyle = '#6a5038'; c.beginPath(); c.ellipse(x, y0 + r * .2, r * .7, r * .3, 0, 0, TAU); c.fill(); return; }
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y0 + r * .7, r * (fly ? .7 : 1), r * .3, 0, 0, TAU); c.fill();
    if (E.boss){ glow('#ff5a1f', 18); }
    if (fly){ const w = Math.sin(T * 18 + e.ph) * r * .8; c.fillStyle = '#7a3a99'; c.beginPath(); c.moveTo(x - r * .3, y); c.lineTo(x - r * 1.8, y - w); c.lineTo(x - r * 1.1, y + r * .3); c.closePath(); c.moveTo(x + r * .3, y); c.lineTo(x + r * 1.8, y - w); c.lineTo(x + r * 1.1, y + r * .3); c.closePath(); c.fill(); }
    if (e.k === 'gol'){ c.fillStyle = e.hit > 0 ? '#fff' : E.col; rrect(x - r, y - r, r * 2, r * 2, r * .35); c.fill(); c.fillStyle = '#4a515c'; for (const [a, b2] of [[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]]){ c.beginPath(); c.arc(x + a * r, y + b2 * r, Math.max(1, r * .1), 0, TAU); c.fill(); } }
    else { c.fillStyle = e.hit > 0 ? '#ffffff' : e.stun > 0 ? '#9fdcff' : E.col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    noGlow();
    if (E.arm){ c.strokeStyle = '#2a2f36'; c.lineWidth = Math.max(1, s * .07); c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); }
    if (E.boss){ c.fillStyle = '#ffd23a'; c.beginPath(); for (let i = 0; i < 5; i++){ const a = -Math.PI / 2 + (i - 2) * .35; c.lineTo(x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35); c.lineTo(x + Math.cos(a + .17) * r * .95, y + Math.sin(a + .17) * r * .95); } c.fill(); }
    if (E.heal){ c.fillStyle = '#ffffff'; c.fillRect(x - r * .12, y - r * .5, r * .24, r); c.fillRect(x - r * .5, y - r * .12, r, r * .24); }
    if (E.dig){ c.fillStyle = '#9aa3ad'; c.beginPath(); c.moveTo(x + e.fx * r * 1.6, y + e.fy * r * 1.6); c.lineTo(x + e.fx * r * .7 - e.fy * r * .35, y + e.fy * r * .7 + e.fx * r * .35); c.lineTo(x + e.fx * r * .7 + e.fy * r * .35, y + e.fy * r * .7 - e.fx * r * .35); c.fill(); }
    if (e.burnT > 0){ c.fillStyle = 'rgba(255,122,42,.35)'; c.beginPath(); c.arc(x, y, r * 1.1, 0, TAU); c.fill(); }
    if (E.split){ c.strokeStyle = '#3b2266'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - r * .2, y - r); c.lineTo(x + r * .1, y - r * .1); c.lineTo(x - r * .1, y + r * .3); c.lineTo(x + r * .2, y + r); c.stroke(); }
    if (e.sh > 0){ c.strokeStyle = `rgba(150,190,240,${.4 + .6 * e.sh / e.shMax})`; c.lineWidth = Math.max(2, s * .1); c.beginPath(); const a = Math.atan2(e.fy, e.fx); c.arc(x, y, r * 1.25, a - 1.1, a + 1.1); c.stroke(); }
    if (!E.heal){ c.fillStyle = E.boss ? '#ffd23a' : '#ff5a1f'; const ex = e.fx * r * .25, ey = e.fy * r * .25; c.fillRect(x + ex - r * .45, y + ey - r * .2, r * .3, r * .22); c.fillRect(x + ex + r * .15, y + ey - r * .2, r * .3, r * .22); }
    if (e.slow){ c.strokeStyle = '#7fd8ff'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, r + 2.5, 0, TAU); c.stroke(); }
    if (e.mark > 0){ c.strokeStyle = '#5fd4ff'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - r - 3, y); c.lineTo(x + r + 3, y); c.moveTo(x, y - r - 3); c.lineTo(x, y + r + 3); c.stroke(); }
    if (e.k === 'cor' && !e.stun){ c.strokeStyle = 'rgba(255,210,58,.35)'; c.lineWidth = 1; for (let i = 1; i <= 2; i++){ c.beginPath(); c.moveTo(x - e.fx * r * (1 + i * .6) - e.fy * r * .4, y - e.fy * r * (1 + i * .6) + e.fx * r * .4); c.lineTo(x - e.fx * r * (1.6 + i * .6) - e.fy * r * .4, y - e.fy * r * (1.6 + i * .6) + e.fx * r * .4); c.stroke(); } }
    if (!E.boss && (e.hp < e.max || e.sh < e.shMax)){ const bw = s * .8, bh = Math.max(2, s * .09), by = y - r - s * .22; c.fillStyle = '#300'; c.fillRect(x - bw / 2, by, bw, bh); c.fillStyle = '#41f59b'; c.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.max), bh); if (e.shMax){ c.fillStyle = '#9fc0e8'; c.fillRect(x - bw / 2, by - bh - 1, bw * Math.max(0, e.sh / e.shMax), bh); } }
  }

  function score(win){ return Math.round((kills * 10 + Math.max(0, active ? wave - 1 : wave) * 100 + (win ? lives * 50 : 0)) * DIFF[cfg.diff].mult); }
  function finish(win){
    const sc = score(win); api.score(sc); if (win && api.ach){ api.ach('win'); if (cfg.diff === 2) api.ach('hard'); }
    const mvp = towers.filter(t => t.k !== 'min').sort((a, b) => b.dealt - a.dealt)[0];
    const stars = win ? (lives >= maxLives * .9 ? 3 : lives >= maxLives * .5 ? 2 : 1) : 0;
    if (win){ const all = getStars(), k = cfg.map + '-' + cfg.diff; if ((all[k] || 0) < stars){ all[k] = stars; try { localStorage.setItem(STK, JSON.stringify(all)); } catch (e) {} } }
    const msg = `${win ? '★'.repeat(stars) + '☆'.repeat(3 - stars) + ' · ' : ''}${MAPS[cfg.map].n}, ${DIFF[cfg.diff].n.toLowerCase()}. Oleadas superadas: ${active ? wave - 1 : wave}. Enemigos derrotados: ${kills}. Torres: ${towers.length}. Oro ganado: ${fmtI(earned)}.${mvp ? ` MVP: ${TT[mvp.k].s} de nivel ${mvp.lvl} con ${fmtI(mvp.dealt)} de daño.` : ''}`;
    phase = 'over'; api.tools(''); api.panel(null);
    api.over(win ? '¡Ferrum resiste!' : 'Ferrum ha caído', msg, win);
  }
};
