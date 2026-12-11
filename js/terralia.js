/* =================================================================
   TERRALIA · aventura de bloques en 3D (Three.js r128)
   Mundo generado con biomas, agua, cuevas y minerales; luz por
   vóxel (cielo + antorchas), ciclo día/noche, inventario,
   fabricación, picos por niveles, misiones y criaturas propias.
   Lo registra window.NF_TERRALIA y lo llama juegos.js.
   ================================================================= */
(function(){
'use strict';

function loadThree(){
  if (window.THREE) return Promise.resolve();
  if (!window.__nfThree) window.__nfThree = new Promise((res, rej) => {
    const urls = ['js/three.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];
    const next = () => { const u = urls.shift(); if (!u) return rej(); const sc = document.createElement('script'); sc.src = u; sc.onload = () => window.THREE ? res() : next(); sc.onerror = () => { sc.remove(); next(); }; document.head.appendChild(sc); };
    next();
  });
  return window.__nfThree;
}

/* ---------------- bloques y objetos ---------------- */
const AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, COBBLE = 4, SAND = 5, SANDST = 6, LOG = 7, LEAVES = 8, PLANKS = 9,
  COAL = 10, IRON = 11, GOLD = 12, AMBER = 13, SNOW = 14, WATER = 15, GLASS = 16, TORCH = 17, CACTUS = 18, BEDROCK = 19,
  BIRCH = 20, FLOWER = 21, TALL = 22, BRICK = 23, LAMP = 24, BLEAVES = 25, MESA = 26, HORNO = 27, CHEST = 28;
const COALI = 100, IRONI = 101, GOLDI = 102, AMBERI = 103, STICK = 104, INGI = 105, INGG = 106, MEAT = 107, ROAST = 108, APPLE = 109;
// kind: c = cubo, x = cruz (planta/antorcha), w = agua
const B = [];
const def = (id, n, t, o) => { B[id] = Object.assign({n, t, kind: 'c', solid: true, opq: true, loss: 15, hard: 1, tier: 0, drop: id, light: 0, pick: false}, o); };
def(GRASS,  'Hierba',     [0, 1, 2],    {hard: .6, drop: DIRT});
def(DIRT,   'Tierra',     [2, 2, 2],    {hard: .5});
def(STONE,  'Piedra',     [3, 3, 3],    {hard: 1.6, tier: 1, drop: COBBLE, pick: true});
def(COBBLE, 'Adoquín',    [4, 4, 4],    {hard: 1.8, tier: 1, pick: true});
def(SAND,   'Arena',      [5, 5, 5],    {hard: .5});
def(SANDST, 'Arenisca',   [29, 6, 29],  {hard: 1.3, tier: 1, pick: true});
def(LOG,    'Tronco',     [8, 7, 8],    {hard: 1.4});
def(LEAVES, 'Hojas',      [9, 9, 9],    {hard: .25, opq: false, loss: 2, drop: -1});
def(PLANKS, 'Tablones',   [10, 10, 10], {hard: 1});
def(COAL,   'Carbón',     [11, 11, 11], {hard: 1.8, tier: 1, drop: COALI, pick: true});
def(IRON,   'Mena de hierro', [12, 12, 12], {hard: 2.4, tier: 2, drop: IRONI, pick: true});
def(GOLD,   'Mena de oro',    [13, 13, 13], {hard: 2.6, tier: 3, drop: GOLDI, pick: true});
def(AMBER,  'Mena de ámbar',  [14, 14, 14], {hard: 2.8, tier: 3, drop: AMBERI, pick: true, light: 4});
def(SNOW,   'Hierba nevada',  [15, 16, 2],  {hard: .6, drop: DIRT});
def(WATER,  'Agua',       [17, 17, 17], {kind: 'w', solid: false, opq: false, loss: 2, drop: -1});
def(GLASS,  'Cristal',    [18, 18, 18], {hard: .3, opq: false, loss: 1, drop: -1});
def(TORCH,  'Antorcha',   [19, 19, 19], {kind: 'x', solid: false, opq: false, loss: 1, hard: .05, light: 14});
def(CACTUS, 'Cactus',     [21, 20, 21], {hard: .5});
def(BEDROCK,'Roca madre', [22, 22, 22], {hard: Infinity});
def(BIRCH,  'Abedul',     [8, 23, 8],   {hard: 1.4});
def(FLOWER, 'Flor',       [24, 24, 24], {kind: 'x', solid: false, opq: false, loss: 1, hard: .05});
def(TALL,   'Hierba alta',[25, 25, 25], {kind: 'x', solid: false, opq: false, loss: 1, hard: .05, drop: -1});
def(BRICK,  'Ladrillos',  [26, 26, 26], {hard: 1.8, tier: 1, pick: true});
def(LAMP,   'Farol de ámbar', [27, 27, 27], {hard: .8, light: 15});
def(BLEAVES,'Hojas de abedul', [28, 28, 28], {hard: .25, opq: false, loss: 2, drop: -1});
def(MESA,   'Mesa de trabajo', [30, 31, 10], {hard: 1.2});
def(HORNO,  'Horno',      [4, 32, 4],   {hard: 1.8, tier: 1, pick: true, light: 7});
def(CHEST,  'Cofre antiguo', [35, 34, 35], {hard: .9, light: 6, drop: -1});
const ITEM = {[COALI]: 'Carbón', [IRONI]: 'Hierro bruto', [GOLDI]: 'Oro bruto', [AMBERI]: 'Ámbar', [STICK]: 'Palo', [INGI]: 'Lingote de hierro', [INGG]: 'Lingote de oro', [MEAT]: 'Carne cruda', [ROAST]: 'Asado', [APPLE]: 'Manzana'};
const FOOD = {[ROAST]: 7, [APPLE]: 3, [MEAT]: 2};
const nameOf = id => B[id] ? B[id].n : ITEM[id];
const PLACE_ORDER = [DIRT, COBBLE, PLANKS, LOG, BIRCH, STONE, SAND, SANDST, GLASS, BRICK, TORCH, MESA, HORNO, LEAVES, BLEAVES, CACTUS, FLOWER, LAMP, GRASS, SNOW];
const PICKS = ['Mano', 'Pico de madera', 'Pico de piedra', 'Pico de hierro'], SWORDS = ['Puños', 'Espada de madera', 'Espada de piedra', 'Espada de hierro'];

/* ---------------- texturas pixel-art procedurales ---------------- */
function makeArt(){
  const T = 16, COLS = 8, ROWS = 5;
  const atlas = document.createElement('canvas'); atlas.width = T * COLS; atlas.height = T * ROWS;
  const a = atlas.getContext('2d');
  let s = 20261210; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  const pickC = pal => pal[Math.floor(r() * pal.length)];
  const tile = (i, fn) => { const x0 = (i % COLS) * T, y0 = Math.floor(i / COLS) * T; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++){ const c = fn(x, y); if (c){ a.fillStyle = c; a.fillRect(x0 + x, y0 + y, 1, 1); } } };
  const G = ['#5b9b35', '#67a83c', '#4e8b2d', '#73b445', '#5f9f38'], D = ['#7a5534', '#6b4a2c', '#86603d', '#5f4127'], S = ['#7f7f7f', '#8b8b8b', '#727272', '#969696'], SA = ['#dccd95', '#e4d7a4', '#d2c287', '#e9dfb2'];
  const W = ['#2e6ed5', '#3a7ce0', '#2961c2', '#3474d9'], SN = ['#f3f7fa', '#e4ecf3', '#ffffff', '#d9e4ee'];
  const ore = (i, cols) => { const spots = []; for (let k = 0; k < 5; k++) spots.push([2 + r() * 12, 2 + r() * 12]); tile(i, (x, y) => { for (const [sx, sy] of spots){ const d = Math.hypot(x - sx, y - sy); if (d < 1.4) return d < .7 ? cols[1] : cols[0]; } return pickC(S); }); };
  tile(0, () => pickC(G));
  { const edge = []; for (let x = 0; x < T; x++) edge.push(3 + Math.floor(r() * 3)); tile(1, (x, y) => y < edge[x] ? pickC(G) : pickC(D)); }
  tile(2, () => pickC(D));
  tile(3, (x, y) => (r() < .05 ? '#5f5f5f' : pickC(S)));
  { const pts = []; for (let k = 0; k < 9; k++) pts.push([r() * T, r() * T]);
    tile(4, (x, y) => { let d1 = 99, d2 = 99, idx = 0; for (let k = 0; k < pts.length; k++) for (const ox of [-T, 0, T]) for (const oy of [-T, 0, T]){ const d = Math.hypot(x - pts[k][0] - ox, y - pts[k][1] - oy); if (d < d1){ d2 = d1; d1 = d; idx = k; } else if (d < d2) d2 = d; } return d2 - d1 < 1.1 ? '#4c4c4c' : ['#8d8d8d', '#7a7a7a', '#9a9a9a', '#848484'][idx % 4]; }); }
  tile(5, () => pickC(SA));
  tile(6, (x, y) => (y % 5 === 4 ? '#bfa66c' : pickC(['#d8c38a', '#d0b97d', '#dcc890'])));
  tile(7, (x) => (x % 4 === 0 ? '#4e381f' : pickC(['#6b4f2e', '#5f4528', '#77593a'])));
  tile(8, (x, y) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); return d > 6.6 ? '#5f4528' : Math.floor(d) % 2 ? '#b08654' : '#c79c64'; });
  tile(9, () => (r() < .12 ? '#1f4716' : pickC(['#3d7a28', '#356f22', '#47862f', '#2d6020'])));
  tile(10, (x, y) => { if (y % 4 === 3) return '#7a5530'; const row = Math.floor(y / 4); if ((x + row * 5) % 8 === 0) return '#8a6238'; return pickC(['#b88a52', '#ad7f48', '#c2945c']); });
  ore(11, ['#262626', '#3a3a3a']); ore(12, ['#c99a72', '#e8c4a2']); ore(13, ['#e8c22e', '#fff07a']); ore(14, ['#ff8a12', '#ffd37a']);
  tile(15, () => pickC(SN));
  { const edge = []; for (let x = 0; x < T; x++) edge.push(3 + Math.floor(r() * 3)); tile(16, (x, y) => y < edge[x] ? pickC(SN) : pickC(D)); }
  tile(17, (x, y) => ((x + y * 3) % 11 === 0 ? '#5e9cf0' : pickC(W)));
  tile(18, (x, y) => (x === 0 || y === 0 || x === 15 || y === 15) ? '#d7eef7' : (x === y + 3 && x > 4 && x < 9) || (x === y + 6 && x > 8 && x < 12) ? '#ffffff' : null);
  tile(19, (x, y) => { if (x >= 7 && x <= 8 && y >= 7) return y > 13 ? '#4e381f' : '#7a5a35'; if (x >= 6 && x <= 9 && y >= 3 && y <= 6) return (y === 3 || x === 6 || x === 9) ? '#ff9a1a' : '#ffe27a'; return null; });
  tile(20, (x, y) => (x === 0 || x === 15) ? '#2a5e27' : (x % 4 === 2 && y % 5 === 1) ? '#e8f0c8' : pickC(['#3f8a3a', '#4a9844', '#367a32']));
  tile(21, (x, y) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); return d > 6.6 ? '#2a5e27' : d < 2 ? '#7cc06a' : pickC(['#3f8a3a', '#4a9844']); });
  tile(22, () => pickC(['#3a3a3a', '#555555', '#262626', '#474747']));
  tile(23, (x, y) => ((y % 6 === 2 && x > 2 && x < 8) || (y % 7 === 5 && x > 9 && x < 14)) ? '#2b2b2b' : pickC(['#e9e5d8', '#dcd7c8', '#f2efe5']));
  tile(24, (x, y) => { if (x === 7 && y >= 8) return '#3b7a2a'; if ((x === 6 && y === 11) || (x === 8 && y === 12)) return '#4c9636'; const d = Math.hypot(x - 7, y - 5); if (d < 1.2) return '#ffd640'; if (d < 3.1) return (x + y) % 2 ? '#e0393a' : '#c62a30'; return null; });
  tile(25, (x, y) => { const blades = [2, 4, 7, 9, 12, 14]; for (const b of blades){ const top = 4 + (b * 7) % 7; if (Math.abs(x - b - (15 - y) * .12 * (b % 3 - 1)) < .6 && y >= top) return y < top + 3 ? '#7cc24f' : '#4f9a32'; } return null; });
  tile(26, (x, y) => { if (y % 4 === 3) return '#c9bfb0'; const off = Math.floor(y / 4) % 2 ? 4 : 0; if ((x + off) % 8 === 7) return '#c9bfb0'; return pickC(['#a5462f', '#9a3f2a', '#b24f36']); });
  tile(27, (x, y) => (x <= 1 || y <= 1 || x >= 14 || y >= 14) ? '#b8902c' : (x === 7 || x === 8 || y === 7 || y === 8) ? '#d9b444' : pickC(['#ffb43a', '#ffc85a', '#ffa21f']));
  tile(28, () => (r() < .12 ? '#3e6f1c' : pickC(['#7cab3c', '#6f9f34', '#88b846', '#5f9030'])));
  tile(29, (x, y) => (x === 0 || y === 0 || x === 15 || y === 15) ? '#bfa66c' : pickC(['#ddc991', '#d6c085', '#e2cf98']));
  tile(30, (x, y) => (x === 0 || y === 0 || x === 15 || y === 15 || x === 7 || y === 7) ? '#6e4c2a' : pickC(['#b88a52', '#ad7f48', '#c2945c']));
  tile(31, (x, y) => { if (y < 3) return y === 2 ? '#6e4c2a' : pickC(['#b88a52', '#c2945c']); if ((x === 3 && y > 4 && y < 12) || (y === 5 && x > 1 && x < 6)) return '#9a9a9a'; if (x === 11 && y > 4 && y < 13) return '#7a5a35'; if (y === 5 && x > 9 && x < 14) return '#8a8a8a'; return x % 5 === 0 ? '#7a5530' : pickC(['#9c7243', '#a77b46']); });
  tile(32, (x, y) => { if (x > 3 && x < 12 && y > 7 && y < 14){ if (y > 10) return pickC(['#ff8a1a', '#ffb43a', '#ff6a10']); return '#1c1c1c'; } if (y === 7 && x > 2 && x < 13) return '#555555'; return pickC(['#8d8d8d', '#7a7a7a', '#9a9a9a']); });
  tile(34, (x, y) => { if (y === 0 || y === 15 || x === 0 || x === 15) return '#3a2814'; if (y === 6 || y === 7) return (x > 5 && x < 10) ? (y === 6 ? '#ffd23a' : '#b8901c') : '#8a6a3a'; if (x === 3 || x === 12) return '#6a4a24'; return y < 6 ? pickC(['#9a6a34', '#a8763c', '#8f622f']) : pickC(['#86592b', '#7d5228', '#916133']); });
  tile(35, (x, y) => (x === 0 || x === 15 || y === 0 || y === 15) ? '#3a2814' : (x === 3 || x === 12) ? '#8a6a3a' : pickC(['#9a6a34', '#a8763c', '#8f622f']));
  // grietas (4 fases) en lienzo aparte
  const cracks = [0, 1, 2, 3].map(k => { const c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('2d'); let ss = 99 + k; const rr = () => (ss = ss * 16807 % 2147483647) / 2147483647; g.fillStyle = 'rgba(0,0,0,.75)';
    for (let n = 0; n < 3 + k * 3; n++){ let x = 8, y = 8; for (let m = 0; m < 3 + k * 2; m++){ g.fillRect(Math.floor(x), Math.floor(y), 1, 1); x += Math.round(rr() * 2 - 1); y += Math.round(rr() * 2 - 1); x = Math.max(0, Math.min(15, x)); y = Math.max(0, Math.min(15, y)); } } return c; });
  // iconos
  const icon = (fn) => { const c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('2d'); fn(g); return c; };
  const tileIcon = t => icon(g => g.drawImage(atlas, (t % COLS) * T, Math.floor(t / COLS) * T, T, T, 0, 0, T, T));
  const pix = (g, rows, pal) => rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.'){ g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }));
  const gem = (c1, c2) => icon(g => pix(g, ['................', '................', '................', '......aaaa......', '.....abbbba.....', '....abbbbbba....', '....abbbbbba....', '....aabbbbaa....', '.....aabbaa.....', '......aaaa......', '.......aa.......', '................'], {a: c1, b: c2}));
  const icons = {};
  for (const id of PLACE_ORDER){ const t = B[id].t[1]; icons[id] = tileIcon(B[id].kind === 'x' ? B[id].t[0] : t); }
  icons[COALI] = gem('#1b1b1b', '#3c3c3c'); icons[IRONI] = gem('#9d7a5c', '#e2c3a2'); icons[GOLDI] = gem('#b8901c', '#ffe46a'); icons[AMBERI] = gem('#c45f00', '#ffc04a');
  icons[STICK] = icon(g => { g.fillStyle = '#7a5a35'; for (let k = 0; k < 10; k++) g.fillRect(4 + k, 12 - k, 2, 2); });
  const pickIcon = head => icon(g => { g.fillStyle = '#6b4f2e'; for (let k = 0; k < 10; k++) g.fillRect(3 + k, 13 - k, 2, 2); g.fillStyle = head; for (const [x, y] of [[4,3],[5,2],[6,2],[7,2],[8,2],[9,3],[10,3],[11,4],[12,5],[12,6],[13,7],[13,8],[5,3],[11,5]]) g.fillRect(x, y, 1, 1); g.fillRect(6, 3, 6, 2); g.fillRect(11, 4, 2, 6); });
  icons.pick1 = pickIcon('#b88a52'); icons.pick2 = pickIcon('#8a8a8a'); icons.pick3 = pickIcon('#e2e2e2');
  const swordIcon = blade => icon(g => { g.fillStyle = blade; for (let k = 0; k < 9; k++) g.fillRect(5 + k, 9 - k, 2, 2); g.fillStyle = '#ffffff55'; for (let k = 0; k < 8; k++) g.fillRect(6 + k, 9 - k, 1, 1); g.fillStyle = '#6b4f2e'; g.fillRect(2, 12, 3, 3); g.fillRect(4, 11, 2, 2); g.fillStyle = '#3a2a18'; g.fillRect(3, 9, 2, 2); g.fillRect(6, 12, 2, 2); });
  icons.sword1 = swordIcon('#b88a52'); icons.sword2 = swordIcon('#8a8a8a'); icons.sword3 = swordIcon('#e2e2e2');
  const ingot = (c1, c2) => icon(g => pix(g, ['................', '................', '................', '................', '................', '.....aaaaaaa....', '....abbbbbbba...', '...abbbbbbbbba..', '..aaaaaaaaaaaa..', '..acccccccccca..', '..aaaaaaaaaaaa..'], {a: c1, b: c2, c: c1}));
  icons[INGI] = ingot('#8c8c8c', '#e6e6e6'); icons[INGG] = ingot('#b8901c', '#ffe46a');
  icons[MEAT] = icon(g => pix(g, ['................', '................', '.....aaaa.......', '....abbbba......', '...abbcbbba.....', '...abbbbbba.....', '...abcbbbba.....', '....abbbba......', '.....aabba......', '.......add......', '........dd......', '.........dd.....'], {a: '#8a2a2a', b: '#e06a6a', c: '#f0a0a0', d: '#f2efe5'}));
  icons[ROAST] = icon(g => pix(g, ['................', '................', '.....aaaa.......', '....abbbba......', '...abbcbbba.....', '...abbbbbba.....', '...abcbbbba.....', '....abbbba......', '.....aabba......', '.......add......', '........dd......', '.........dd.....'], {a: '#5a2e10', b: '#a65a24', c: '#d08a44', d: '#f2efe5'}));
  icons[APPLE] = icon(g => pix(g, ['................', '.......c........', '.......cdd......', '....aaacaaa.....', '...abbbbbbba....', '...abebbbbba....', '...abbbbbbba....', '...abbbbbbba....', '....abbbbba.....', '.....aaaaa......'], {a: '#8a1a1a', b: '#d83a2a', c: '#5a3a1a', d: '#4c9636', e: '#ff9a8a'}));
  // color medio de cada tile (partículas)
  const avg = []; const data = a.getImageData(0, 0, atlas.width, atlas.height).data;
  for (let t = 0; t < COLS * ROWS; t++){ let R = 0, Gc = 0, Bc = 0, n = 0; const x0 = (t % COLS) * T, y0 = Math.floor(t / COLS) * T; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++){ const o = ((y0 + y) * atlas.width + x0 + x) * 4; if (data[o + 3] > 100){ R += data[o]; Gc += data[o + 1]; Bc += data[o + 2]; n++; } } avg[t] = n ? [R / n / 255, Gc / n / 255, Bc / n / 255] : [1, 1, 1]; }
  return {atlas, T, COLS, ROWS, cracks, icons, avg, url: {}};
}

/* ---------------- ruido ---------------- */
function noiseKit(seed){
  const h = (x, y, z) => { let n = (x * 374761393 + y * 668265263 + z * 1442695041 + seed * 974634521) | 0; n = (n ^ (n >>> 13)) * 1274126177 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const sm = t => t * t * (3 - 2 * t), L = (a, b, t) => a + (b - a) * t;
  const n2 = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), xf = sm(x - xi), zf = sm(z - zi); return L(L(h(xi, 0, zi), h(xi + 1, 0, zi), xf), L(h(xi, 0, zi + 1), h(xi + 1, 0, zi + 1), xf), zf); };
  const n3 = (x, y, z) => { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi);
    const a = L(L(h(xi, yi, zi), h(xi + 1, yi, zi), xf), L(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), xf), zf);
    const b = L(L(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), xf), L(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), xf), zf);
    return L(a, b, yf); };
  const fbm = (x, z) => n2(x, z) * .5 + n2(x * 2.03, z * 2.03) * .27 + n2(x * 4.1, z * 4.1) * .15 + n2(x * 8.3, z * 8.3) * .08;
  return {h, n2, n3, fbm};
}

window.NF_TERRALIA = function(api, K){
  const {clamp, rand, txt, rrect, TAU} = K;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const S = coarse ? 80 : 128, SY = 48, CH = 16, NC = S / CH, SEA = 16;
  const SAVE_KEY = 'nf-terralia-save';
  let save = null; try { save = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (save && (save.v !== 2 || save.S !== S)) save = null; } catch(e){ save = null; }
  const N3 = S * S * SY;
  const vox = new Uint8Array(N3), sky = new Uint8Array(N3), blk = new Uint8Array(N3);
  const I = (x, y, z) => x + z * S + y * S * S;
  const inb = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < S && y < SY && z < S;
  const get = (x, y, z) => inb(x, y, z) ? vox[I(x, y, z)] : AIR;
  const isSolid = (x, y, z) => { if (x < 0 || z < 0 || x >= S || z >= S) return y < SEA - 3; const b = get(x, y, z); return b !== AIR && B[b].solid; };
  const opaque = (x, y, z) => { const b = get(x, y, z); return b !== AIR && B[b].opq; };
  const seed = save ? save.seed : (Math.random() * 1e6) | 0, Nz = noiseKit(seed);
  let gs = seed % 2147483646 + 1; const grand = () => (gs = gs * 16807 % 2147483647) / 2147483647;
  const edits = new Map();
  const setB = (x, y, z, b) => { const i = I(x, y, z); vox[i] = b; edits.set(i, b); };
  const biomeMap = new Uint8Array(S * S); // 0 llanura 1 bosque 2 desierto 3 nevado 4 playa/océano 5 montaña
  const BIOMES = ['Pradera', 'Bosque', 'Desierto', 'Tundra', 'Costa', 'Montaña'];
  let spawn = {x: S / 2 + .5, y: 30, z: S / 2 + .5};

  /* ---------------- generación ---------------- */
  (function gen(){
    const H = new Int16Array(S * S);
    for (let x = 0; x < S; x++) for (let z = 0; z < S; z++){
      const ex = Math.min(x, S - 1 - x), ez = Math.min(z, S - 1 - z), edge = clamp(Math.min(ex, ez) / 12, 0, 1);
      const cont = Nz.fbm(x / 48, z / 48), mount = clamp((Nz.n2(x / 34 + 300, z / 34) - .55) * 3, 0, 1), ridge = 1 - Math.abs(Nz.n2(x / 15 + 77, z / 15) - .5) * 2;
      let h = SEA + 1 + (cont - .42) * 26 + mount * (6 + ridge * 12);
      h = h * edge + (SEA - 5) * (1 - edge);
      h = clamp(Math.round(h), 4, SY - 6); H[x + z * S] = h;
      const temp = Nz.n2(x / 60 + 500, z / 60), moist = Nz.n2(x / 50 + 900, z / 50 + 900);
      let bio = 0;
      if (h <= SEA + 1) bio = 4; else if (h > 30) bio = 5; else if (temp > .58 && moist < .5) bio = 2; else if (temp < .36) bio = 3; else if (moist > .52) bio = 1;
      biomeMap[x + z * S] = bio;
      for (let y = 0; y <= h; y++){
        let b = STONE;
        if (y === 0) b = BEDROCK;
        else if (y === h){ b = bio === 4 ? (h >= SEA - 1 ? SAND : (Nz.h(x, 1, z) < .5 ? SAND : DIRT)) : bio === 2 ? SAND : bio === 3 ? SNOW : bio === 5 ? (h > 34 ? SNOW : STONE) : GRASS; }
        else if (y > h - 4){ b = bio === 2 ? (y > h - 3 ? SAND : SANDST) : bio === 4 ? SAND : bio === 5 ? STONE : DIRT; }
        else if (y < 4 && Nz.h(x, y, z) < .5) b = BEDROCK;
        vox[I(x, y, z)] = b;
      }
      for (let y = h + 1; y <= SEA; y++) vox[I(x, y, z)] = WATER;
    }
    // cuevas
    for (let x = 1; x < S - 1; x++) for (let z = 1; z < S - 1; z++){
      const h = H[x + z * S], wet = h <= SEA + 2;
      for (let y = 3; y < h - (wet ? 4 : 0); y++){
        const v = Math.abs(Nz.n3(x / 11, y / 8, z / 11) - .5) + Math.abs(Nz.n3(x / 11 + 50, y / 8, z / 11 + 50) - .5);
        const big = Nz.n3(x / 18 + 9, y / 10, z / 18) > .74 && y < 20;
        if ((v < .075 || big) && vox[I(x, y, z)] !== BEDROCK){ vox[I(x, y, z)] = AIR; }
      }
    }
    // la superficie que quedó al aire con tierra debajo vuelve a ser hierba
    // minerales
    const vein = (b, n, ymax, size) => { let placed = 0, tries = 0; while (placed < n && tries++ < n * 60){ let x = 1 + Math.floor(grand() * (S - 2)), y = 2 + Math.floor(grand() * (ymax - 2)), z = 1 + Math.floor(grand() * (S - 2));
        if (get(x, y, z) !== STONE) continue; for (let k = 0; k < size; k++){ if (get(x, y, z) === STONE){ vox[I(x, y, z)] = b; placed++; } x += Math.floor(grand() * 3) - 1; y += Math.floor(grand() * 3) - 1; z += Math.floor(grand() * 3) - 1; } } };
    const area = S * S / (96 * 96);
    vein(COAL, Math.round(520 * area), 40, 6);
    { let placed = 0, tries = 0; const want = Math.max(6, Math.round(16 * area)); while (placed < want && tries++ < 6000){ const x = 2 + Math.floor(grand() * (S - 4)), z = 2 + Math.floor(grand() * (S - 4)), y = 4 + Math.floor(grand() * 22);
      if (y < H[x + z * S] - 5 && get(x, y, z) === AIR && get(x, y + 1, z) === AIR && get(x, y - 1, z) === STONE){ vox[I(x, y, z)] = CHEST; placed++; } } } vein(IRON, Math.round(260 * area), 30, 4); vein(GOLD, Math.round(70 * area), 16, 3); vein(AMBER, Math.round(40 * area), 11, 2);
    // árboles, cactus y plantas
    const tree = (x, y, z, birch) => {
      const hgt = birch ? 5 + Math.floor(grand() * 2) : 4 + Math.floor(grand() * 2);
      for (let k = 1; k <= hgt; k++) if (y + k < SY) vox[I(x, y + k, z)] = birch ? BIRCH : LOG;
      const L = birch ? BLEAVES : LEAVES, top = y + hgt;
      for (let dy = -2; dy <= 1; dy++){ const rad = dy >= 0 ? 1 : 2; for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++){
        if (Math.abs(dx) === rad && Math.abs(dz) === rad && (dy === 1 || grand() < .5)) continue;
        if (inb(x + dx, top + dy, z + dz) && get(x + dx, top + dy, z + dz) === AIR) vox[I(x + dx, top + dy, z + dz)] = L; } }
      if (inb(x, top + 1, z)) vox[I(x, top + 1, z)] = L;
    };
    for (let x = 3; x < S - 3; x++) for (let z = 3; z < S - 3; z++){
      const h = H[x + z * S], top = get(x, h, z), bio = biomeMap[x + z * S], rr = Nz.h(x, 7, z);
      if (get(x, h + 1, z) !== AIR) continue;
      if (top === GRASS || top === SNOW){
        const dens = bio === 1 ? .045 : bio === 3 ? .012 : .006;
        if (rr < dens && h + 8 < SY){ tree(x, h, z, bio === 1 ? Nz.h(x, 9, z) < .35 : bio === 3); continue; }
        if (top === GRASS && rr > .86) vox[I(x, h + 1, z)] = rr > .965 ? FLOWER : TALL;
      } else if (top === SAND && bio === 2 && rr < .008){ const hh = 1 + Math.floor(grand() * 3); for (let k = 1; k <= hh; k++) vox[I(x, h + k, z)] = CACTUS; }
    }
    // punto de inicio: tierra firme cerca del centro
    let best = null;
    for (let rad = 0; rad < S / 2 && !best; rad += 2) for (let k = 0; k < 24 && !best; k++){
      const x = Math.round(S / 2 + Math.cos(k / 24 * TAU) * rad), z = Math.round(S / 2 + Math.sin(k / 24 * TAU) * rad);
      if (x < 2 || z < 2 || x >= S - 2 || z >= S - 2) continue;
      const h = H[x + z * S]; if (h > SEA + 1 && get(x, h, z) !== WATER && get(x, h + 1, z) === AIR && get(x, h + 2, z) === AIR) best = {x: x + .5, y: h + 1.01, z: z + .5};
    }
    if (best) spawn = best;
  })();
  if (save && save.edits){ const e = save.edits; for (let k = 0; k < e.length; k += 2){ vox[e[k]] = e[k + 1]; edits.set(e[k], e[k + 1]); } }

  /* ---------------- luz por vóxel (BFS) ---------------- */
  const QM = (1 << 21) - 1, Q = new Int32Array(QM + 1);
  function relight(x0, x1, z0, z1){
    x0 = Math.max(0, x0); z0 = Math.max(0, z0); x1 = Math.min(S - 1, x1); z1 = Math.min(S - 1, z1);
    const changed = new Set();
    const inBox = (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
    for (const [arr, isSky] of [[sky, true], [blk, false]]){
      let qh = 0, qt = 0;
      const bw = x1 - x0 + 1, bd = z1 - z0 + 1, old = new Uint8Array(bw * bd * SY);
      for (let y = 0; y < SY; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++){
        const i = I(x, y, z); old[(x - x0) + (z - z0) * bw + y * bw * bd] = arr[i]; arr[i] = 0;
        const b = vox[i];
        if (isSky){ if (y === SY - 1 && !(b && B[b].opq)){ arr[i] = 15; Q[qt++ & QM] = i; } }
        else if (b && B[b].light){ arr[i] = B[b].light; Q[qt++ & QM] = i; }
      }
      // luz que entra desde fuera de la caja
      for (let y = 0; y < SY; y++) for (let z = z0 - 1; z <= z1 + 1; z++) for (let x = x0 - 1; x <= x1 + 1; x++){
        if (inBox(x, z) || x < 0 || z < 0 || x >= S || z >= S) continue;
        const i = I(x, y, z); if (arr[i] > 1) Q[qt++ & QM] = i;
      }
      while (qh < qt){
        const i = Q[qh++ & QM], v = arr[i]; if (v <= 1) continue;
        const x = i % S, z = Math.floor(i / S) % S, y = Math.floor(i / (S * S));
        for (let d = 0; d < 6; d++){
          const nx = x + (d === 0) - (d === 1), ny = y + (d === 2) - (d === 3), nz = z + (d === 4) - (d === 5);
          if (ny < 0 || ny >= SY || !inBox(nx, nz)) continue;
          const j = I(nx, ny, nz), b = vox[j], loss = b ? B[b].loss : 1;
          if (loss >= 15) continue;
          const nv = (isSky && d === 3 && v === 15 && loss === 1) ? 15 : v - loss;
          if (nv > arr[j]){ arr[j] = nv; Q[qt++ & QM] = j; }
        }
      }
      for (let y = 0; y < SY; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++){ const i = I(x, y, z); if (old[(x - x0) + (z - z0) * bw + y * bw * bd] !== arr[i]) changed.add(Math.floor(x / CH) + Math.floor(z / CH) * NC); }
    }
    return changed;
  }
  relight(0, S - 1, 0, S - 1);

  /* ---------------- estado de juego ---------------- */
  const P = {x: spawn.x, y: spawn.y, z: spawn.z, vx: 0, vy: 0, vz: 0, ground: false};
  const HW = .3, PH = 1.75, EYE = 1.6;
  let yaw = Math.PI * .75, pitch = -.15, fly = false, creative = false, mode = 'mine', crafting = false, showMap = !coarse;
  const inv = {}; let sel = 0, pick = 0, sword = 0, hp = 10, food = 10, foodT = 0, starveT = 0, hurtT = 0, regenT = 0, kills = 0, mined = 0, placed = 0, deaths = 0;
  const got = {wood: 0}; let madeTorch = false, lampPlaced = false, mesaPlaced = false, hornoPlaced = false, won = false, quest = 0, smelted = 0;
  let chests = 0, achT = 0, clock = 40, day = 1, banner = {t: 'TERRALIA', s: save ? 'Partida recuperada · se guarda sola cada pocos segundos' : 'Tala árboles, fabrica herramientas y baja a las cuevas', l: 3.5};
  let hoverPt = null, look = null, holding = false, locked = false, lockFailed = coarse, lastBtn = 0, lastUpdate = 0, shiftDown = false;
  let mineT = null, attackCd = 0, status = 'loading', R = null, gone = false, art = null, inWater = false, headWater = false, stepT = 0, saveT = 0, newConfirm = 0, near = {mesa: false, horno: false}, nearT = 0;
  const mobs = []; let wipe = false;
  if (save){
    Object.assign(inv, save.inv || {}); Object.assign(got, save.got || {});
    ({pick = 0, sword = 0, hp = 10, food = 10, kills = 0, mined = 0, placed = 0, quest = 0, clock = 40, day = 1, madeTorch = false, lampPlaced = false, mesaPlaced = false, hornoPlaced = false, won = false, smelted = 0, creative = false} = save);
    if (save.P){ P.x = save.P[0]; P.y = save.P[1]; P.z = save.P[2]; yaw = save.P[3]; pitch = save.P[4]; }
  }
  function saveGame(){
    if (status !== 'on') return;
    const e = []; for (const [i, b] of edits) e.push(i, b);
    const data = {v: 2, S, seed, edits: e, inv, got, pick, sword, hp, food, kills, mined, placed, quest, clock, day, madeTorch, lampPlaced, mesaPlaced, hornoPlaced, won, smelted, creative, P: [+P.x.toFixed(2), +P.y.toFixed(2), +P.z.toFixed(2), +yaw.toFixed(3), +pitch.toFixed(3)]};
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch(err){}
  }
  const add = (id, n) => { inv[id] = (inv[id] || 0) + n; };
  const has = id => creative || (inv[id] || 0) > 0;
  const hotbar = () => (creative ? PLACE_ORDER : PLACE_ORDER.filter(id => inv[id] > 0)).slice(0, 9);
  const QUESTS = [
    ['Tala 4 troncos', () => got.wood >= 4, () => `${Math.min(4, got.wood)}/4`],
    ['Fabrica una mesa de trabajo y colócala', () => mesaPlaced, () => '⚒ Fabricar · 4 tablones'],
    ['Fabrica un pico de madera junto a la mesa', () => pick >= 1, () => '⚒ Fabricar'],
    ['Consigue 8 adoquines', () => (got[COBBLE] || 0) >= 8, () => `${Math.min(8, got[COBBLE] || 0)}/8`],
    ['Haz un pico de piedra y coloca un horno', () => pick >= 2 && hornoPlaced, () => `pico ${pick >= 2 ? '✓' : '·'} · horno ${hornoPlaced ? '✓' : '·'}`],
    ['Funde 3 lingotes de hierro en el horno', () => smelted >= 3, () => `${Math.min(3, smelted)}/3 · hierro bruto ${inv[IRONI] || 0} · carbón ${inv[COALI] || 0}`],
    ['Fabrica un pico de hierro', () => pick >= 3, () => '⚒ Fabricar'],
    ['Consigue 2 de oro y 3 de ámbar', () => (got[GOLDI] || 0) >= 2 && (got[AMBERI] || 0) >= 3, () => `oro ${Math.min(2, got[GOLDI] || 0)}/2 · ámbar ${Math.min(3, got[AMBERI] || 0)}/3`],
    ['Fabrica y coloca el Farol de ámbar', () => lampPlaced, () => 'el gran final'],
  ];
  // st: estación necesaria (m = mesa de trabajo, h = horno)
  const RECIPES = [
    {n: 'Tablones ×4', out: [PLANKS, 4], need: {wood: 1}},
    {n: 'Palos ×4', out: [STICK, 4], need: {[PLANKS]: 2}},
    {n: 'Mesa de trabajo', out: [MESA, 1], need: {[PLANKS]: 4}},
    {n: 'Antorchas ×4', out: [TORCH, 4], need: {[COALI]: 1, [STICK]: 1}},
    {n: 'Pico de madera', tool: 1, need: {[PLANKS]: 3, [STICK]: 2}, st: 'm'},
    {n: 'Espada de madera', sword: 1, need: {[PLANKS]: 2, [STICK]: 1}, st: 'm'},
    {n: 'Pico de piedra', tool: 2, need: {[COBBLE]: 3, [STICK]: 2}, st: 'm'},
    {n: 'Espada de piedra', sword: 2, need: {[COBBLE]: 2, [STICK]: 1}, st: 'm'},
    {n: 'Horno', out: [HORNO, 1], need: {[COBBLE]: 8}, st: 'm'},
    {n: 'Lingote de hierro', out: [INGI, 1], need: {[IRONI]: 1, [COALI]: 1}, st: 'h'},
    {n: 'Lingote de oro', out: [INGG, 1], need: {[GOLDI]: 1, [COALI]: 1}, st: 'h'},
    {n: 'Asado', out: [ROAST, 1], need: {[MEAT]: 1, [COALI]: 1}, st: 'h'},
    {n: 'Cristal ×2', out: [GLASS, 2], need: {[SAND]: 2, [COALI]: 1}, st: 'h'},
    {n: 'Ladrillos ×4', out: [BRICK, 4], need: {[COBBLE]: 2, [COALI]: 1}, st: 'h'},
    {n: 'Pico de hierro', tool: 3, need: {[INGI]: 3, [STICK]: 2}, st: 'm'},
    {n: 'Espada de hierro', sword: 3, need: {[INGI]: 2, [STICK]: 1}, st: 'm'},
    {n: 'Farol de ámbar', out: [LAMP, 1], need: {[AMBERI]: 3, [INGG]: 2, [GLASS]: 2}, st: 'm'},
  ];
  const cnt = k => k === 'wood' ? (inv[LOG] || 0) + (inv[BIRCH] || 0) : (inv[k] || 0);
  const stOK = r => creative || !r.st || (r.st === 'm' ? near.mesa : near.horno);
  const can = r => creative || (stOK(r) && Object.entries(r.need).every(([k, n]) => cnt(k) >= n));
  const done = r => (r.tool && pick >= r.tool) || (r.sword && sword >= r.sword);
  function scanNear(){
    const was = near.mesa + ',' + near.horno; near = {mesa: false, horno: false};
    const x0 = Math.floor(P.x), y0 = Math.floor(P.y), z0 = Math.floor(P.z);
    for (let y = y0 - 3; y <= y0 + 4; y++) for (let z = z0 - 4; z <= z0 + 4; z++) for (let x = x0 - 4; x <= x0 + 4; x++){ const b = get(x, y, z); if (b === MESA) near.mesa = true; else if (b === HORNO) near.horno = true; }
    return was !== near.mesa + ',' + near.horno;
  }
  function craft(i){
    const r = RECIPES[i]; if (!r || done(r)) return;
    if (!can(r)){ if (!stOK(r)) banner = {t: r.st === 'm' ? 'Necesitas una mesa de trabajo cerca' : 'Necesitas un horno cerca', s: 'Colócalo a pocos bloques de ti', l: 1.8}; else banner = {t: 'Te faltan materiales', s: r.n, l: 1.4}; api.snd(110, .08, 'square', .03); return; }
    if (!creative) for (const [k, n] of Object.entries(r.need)){
      if (k === 'wood'){ let m = n; const a = Math.min(m, inv[LOG] || 0); inv[LOG] = (inv[LOG] || 0) - a; m -= a; inv[BIRCH] = (inv[BIRCH] || 0) - m; }
      else inv[k] -= n;
    }
    if (r.tool){ pick = r.tool; banner = {t: PICKS[pick], s: 'Pica más rápido y extrae minerales más duros', l: 2}; }
    else if (r.sword){ sword = r.sword; banner = {t: SWORDS[sword], s: `Daño ×${[1, 2, 3, 4.5][sword]}`, l: 2}; }
    else { add(r.out[0], r.out[1]); if (r.out[0] === TORCH) madeTorch = true; if (r.out[0] === INGI) smelted++; const hb = hotbar(); const k = hb.indexOf(r.out[0]); if (k >= 0 && B[r.out[0]]) sel = k; }
    if (r.st === 'h'){ api.snd(90, .25, 'sawtooth', .03, 60); setTimeout(() => api.snd(660, .08, 'triangle', .04), 180); }
    else { api.snd(520, .06, 'triangle', .04, 200); setTimeout(() => api.snd(780, .06, 'triangle', .04), 70); }
    renderTools();
  }
  function bestFood(){ return [ROAST, APPLE, MEAT].find(id => inv[id] > 0); }
  function eat(){
    const f = bestFood(); if (!f || food >= 10) return;
    inv[f]--; food = Math.min(10, food + FOOD[f]); banner = {t: `Comes: ${ITEM[f].toLowerCase()}`, s: `Hambre ${food}/10`, l: 1.2};
    [300, 260, 330].forEach((q, i) => setTimeout(() => api.snd(q, .05, 'square', .025), i * 110)); renderTools();
  }

  /* ---------------- UI ---------------- */
  const iconURL = id => { if (!art) return ''; if (!art.url[id]) art.url[id] = (art.icons[id] || art.icons[DIRT]).toDataURL(); return art.url[id]; };
  function renderTools(){
    const ch = (attr, on, label, cls = '') => `<button type="button" class="chip ${cls}" ${attr} aria-pressed="${on}">${label}</button>`;
    const needTxt = r => Object.entries(r.need).map(([k, n]) => `${n} ${k === 'wood' ? 'tronco' : nameOf(+k).toLowerCase()}`).join(' + ') + (r.st ? (r.st === 'm' ? ' · mesa' : ' · horno') : '');
    let h = ch('data-m="mine"', mode === 'mine' && !crafting, '⛏ Picar') + ch('data-m="build"', mode === 'build' && !crafting, '▦ Construir') + ch('data-o="craft"', crafting, `⚒ Fabricar${near.mesa ? ' <em>mesa</em>' : ''}${near.horno ? ' <em>horno</em>' : ''}`);
    if (crafting) h += (!creative && (!near.mesa || !near.horno) ? ch('data-o="hint"', false, `<em>${!near.mesa ? 'Acércate a una mesa de trabajo' : 'Acércate a un horno'} para ver más recetas</em>`, 'poor') : '') + RECIPES.map((r, i) => done(r) || !stOK(r) ? '' : ch(`data-r="${i}" title="${needTxt(r)}"`, false, `${r.n} <em>${needTxt(r)}</em>`, can(r) ? '' : 'poor')).join('');
    else {
      const f = bestFood(); if (f && !creative) h += ch('data-o="eat"', false, `<i class="sw" style="background-image:url(${iconURL(f)})"></i>Comer <em>${inv[f]}</em>`, food >= 10 ? 'poor' : '');
      h += ch('data-o="map"', showMap, `Mapa <em>${showMap ? 'sí' : 'no'}</em>`) + ch('data-o="creative"', creative, `Creativo <em>${creative ? 'sí' : 'no'}</em>`);
      if (creative) h += ch('data-o="fly"', fly, `✈ Vuelo <em>${fly ? 'sí' : 'no'}</em>`);
      h += ch('data-o="new"', newConfirm > 0, newConfirm > 0 ? '¿Seguro? Pulsa otra vez' : '↺ Mundo nuevo');
    }
    api.tools(h, e => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.m){ mode = b.dataset.m; crafting = false; }
      else if (b.dataset.s){ sel = +b.dataset.s; mode = 'build'; }
      else if (b.dataset.r){ craft(+b.dataset.r); return; }
      else if (b.dataset.o === 'craft'){ scanNear(); crafting = !crafting; }
      else if (b.dataset.o === 'eat'){ eat(); return; }
      else if (b.dataset.o === 'map') showMap = !showMap;
      else if (b.dataset.o === 'creative'){ creative = !creative; if (!creative) fly = false; banner = {t: creative ? 'Modo creativo' : 'Modo aventura', s: creative ? 'Bloques infinitos, picar al instante y vuelo · no suma puntos' : 'Recoge, fabrica y sobrevive a la noche', l: 2.2}; }
      else if (b.dataset.o === 'fly'){ fly = !fly; P.vy = 0; }
      else if (b.dataset.o === 'new'){ if (newConfirm > 0){ try { localStorage.removeItem(SAVE_KEY); } catch(err){} wipe = true; document.getElementById('gm-restart')?.click(); return; } newConfirm = 3; }
      api.snd(640, .04, 'triangle', .03); renderTools(); });
  }
  renderTools();

  /* ---------------- entrada propia ---------------- */
  const stage = document.querySelector('.gm-stage'), cv2 = document.getElementById('gm-cv');
  const onDownCap = e => { lastBtn = e.button; };
  const onCtx = e => e.preventDefault();
  const onMove = e => { if (!locked) return; yaw -= e.movementX * .0024; pitch = clamp(pitch - e.movementY * .0024, -1.55, 1.55); };
  const onLock = () => { locked = document.pointerLockElement === cv2; if (!locked) holding = false; };
  const onLockErr = () => { lockFailed = true; };
  const onKD = e => { if (e.key === 'Shift') shiftDown = true; };
  const onKU = e => { if (e.key === 'Shift') shiftDown = false; };
  const onWheel = e => { const n = hotbar().length; if (!n) return; e.preventDefault(); sel = (sel + (e.deltaY > 0 ? 1 : -1) + n) % n; mode = 'build'; renderTools(); };
  stage && stage.addEventListener('pointerdown', onDownCap, true);
  if (cv2){ cv2.addEventListener('contextmenu', onCtx); cv2.addEventListener('wheel', onWheel, {passive: false}); }
  document.addEventListener('mousemove', onMove); document.addEventListener('pointerlockchange', onLock); document.addEventListener('pointerlockerror', onLockErr);
  document.addEventListener('keydown', onKD, true); document.addEventListener('keyup', onKU, true);
  function tryLock(){
    if (lockFailed || !cv2 || !cv2.requestPointerLock){ lockFailed = true; return; }
    try { const pr = cv2.requestPointerLock(); if (pr && pr.catch) pr.catch(() => { lockFailed = true; }); } catch(e){ lockFailed = true; }
  }

  /* ---------------- motor 3D ---------------- */
  loadThree().then(() => { if (gone) return; try { R = build3D(window.THREE); status = R ? 'on' : 'off'; if (R){ renderTools(); spawnPassive(); } } catch(e){ console.warn(e); status = 'off'; } }, () => { status = 'off'; });

  function build3D(THREE){
    if (!stage) return null;
    let canvas = stage.querySelector('canvas.tr3d');
    if (!canvas){ canvas = document.createElement('canvas'); canvas.className = 'fe3d tr3d'; canvas.setAttribute('aria-hidden', 'true'); stage.insertBefore(canvas, stage.firstChild); }
    canvas.style.display = '';
    let renderer = canvas.__r;
    if (!renderer){ try { renderer = new THREE.WebGLRenderer({canvas, antialias: false, powerPreference: 'high-performance'}); } catch(e){ return null; } if (!renderer.getContext()) return null; canvas.__r = renderer; }
    renderer.setPixelRatio(Math.min(coarse ? 1.25 : 1.6, devicePixelRatio || 1));
    art = makeArt();
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, .05, 400);
    camera.rotation.order = 'YXZ';
    const hemi = new THREE.HemisphereLight('#ffffff', '#6b5a40', .7), sunL = new THREE.DirectionalLight('#fff4dc', .6);
    scene.add(hemi, sunL, sunL.target);
    scene.fog = new THREE.Fog('#9cc8ff', 40, 90);

    const tex = new THREE.CanvasTexture(art.atlas); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    const LV = []; for (let l = 0; l <= 15; l++) LV[l] = Math.pow(.82, 15 - l);
    const uni = {map: {value: tex}, uTime: {value: 0}, uWave: {value: 0}, uDay: {value: 1}, uSkyTint: {value: new THREE.Color('#ffffff')}, uFog: {value: new THREE.Color('#9cc8ff')}, uNear: {value: 40}, uFar: {value: 90}, uAlpha: {value: 1}};
    const VS = `attribute vec2 aL; attribute float aS; varying vec2 vUv; varying vec2 vL; varying float vS; varying float vD;
      uniform float uTime; uniform float uWave;
      void main(){ vUv = uv; vL = aL; vS = aS; vec3 p = position; if (uWave > .5) p.y += sin(p.x * 1.7 + uTime * 1.6) * .045 + cos(p.z * 1.3 + uTime * 1.2) * .045 - .06; vec4 mv = modelViewMatrix * vec4(p, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`;
    const FS = `uniform sampler2D map; uniform float uDay; uniform vec3 uSkyTint; uniform vec3 uFog; uniform float uNear; uniform float uFar; uniform float uAlpha;
      varying vec2 vUv; varying vec2 vL; varying float vS; varying float vD;
      void main(){ vec4 t = texture2D(map, vUv); if (t.a < .5) discard;
        vec3 li = uSkyTint * (vL.x * uDay) + vec3(1.0, .82, .58) * vL.y; li = max(li, vec3(.07));
        vec3 c = t.rgb * min(li, vec3(1.15)) * vS;
        float f = smoothstep(uNear, uFar, vD); gl_FragColor = vec4(mix(c, uFog, f), uAlpha); }`;
    const mat = new THREE.ShaderMaterial({uniforms: uni, vertexShader: VS, fragmentShader: FS});
    const wuni = Object.assign({}, uni, {uAlpha: {value: .72}, uWave: {value: 1}});
    const wmat = new THREE.ShaderMaterial({uniforms: wuni, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide});

    // cielo: sol y luna cuadrados, nubes de bloques
    const sun = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), new THREE.MeshBasicMaterial({color: '#fff2a8', fog: false}));
    const moon = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({color: '#e8eef8', fog: false}));
    scene.add(sun, moon);
    const starG = new THREE.BufferGeometry(), sp = [];
    for (let i = 0; i < 600; i++){ const u = Math.random() * TAU, v = Math.acos(Math.random() * 1.7 - .7), r = 300; sp.push(Math.sin(v) * Math.cos(u) * r, Math.cos(v) * r, Math.sin(v) * Math.sin(u) * r); }
    starG.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    const stars = new THREE.Points(starG, new THREE.PointsMaterial({color: '#ffffff', size: 1.5, sizeAttenuation: false, transparent: true, fog: false}));
    scene.add(stars);
    const cloudG = (() => { const g = new THREE.BoxGeometry(1, 1, 1), parts = [], cs = 6, span = S * 3; const pos = [], idx = []; let v = 0;
      for (let cx = 0; cx < span / cs; cx++) for (let cz = 0; cz < span / cs; cz++){ if (Nz.n2(cx / 3.5 + 40, cz / 3.5) < .62) continue; const p = g.attributes.position.array, ix = g.index.array;
        for (let k = 0; k < p.length; k += 3) pos.push(p[k] * cs + cx * cs - S, p[k + 1] * 2, p[k + 2] * cs + cz * cs - S); for (const k of ix) idx.push(k + v); v += p.length / 3; }
      const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setIndex(idx); out.computeVertexNormals(); return out; })();
    const clouds = new THREE.Mesh(cloudG, new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: .82, depthWrite: false}));
    clouds.position.y = SY + 14; scene.add(clouds);

    // selección, grietas, partículas
    const selBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), new THREE.LineBasicMaterial({color: '#111111', transparent: true, opacity: .7}));
    selBox.visible = false; scene.add(selBox);
    const crackTex = art.cracks.map(c => { const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; });
    const crack = new THREE.Mesh(new THREE.BoxGeometry(1.01, 1.01, 1.01), new THREE.MeshBasicMaterial({map: crackTex[0], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1}));
    crack.visible = false; scene.add(crack);
    const PN = 300, pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 3), pVel = new Float32Array(PN * 3), pLife = new Float32Array(PN);
    const pG = new THREE.BufferGeometry(); pG.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pG.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    const pts = new THREE.Points(pG, new THREE.PointsMaterial({size: .11, vertexColors: true})); pts.frustumCulled = false; scene.add(pts);
    // luciérnagas nocturnas
    const FN = 60, fPos = new Float32Array(FN * 3), fPh = new Float32Array(FN);
    for (let i = 0; i < FN; i++){ fPos[i * 3] = P.x + rand(-16, 16); fPos[i * 3 + 1] = P.y + rand(0, 4); fPos[i * 3 + 2] = P.z + rand(-16, 16); fPh[i] = Math.random() * TAU; }
    const fG = new THREE.BufferGeometry(); fG.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    const flies = new THREE.Points(fG, new THREE.PointsMaterial({color: '#d8ff6a', size: 3, sizeAttenuation: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false}));
    flies.frustumCulled = false; scene.add(flies);
    // minimapa (un píxel por columna)
    const mapCv = document.createElement('canvas'); mapCv.width = mapCv.height = S; const mctx = mapCv.getContext('2d'), mimg = mctx.createImageData(S, S);
    function mapCol(x, z){
      let y = SY - 1, b = 0; for (; y > 0; y--){ b = vox[I(x, y, z)]; if (b && B[b].kind !== 'x') break; }
      let c = b === WATER ? [.18, .38, .78] : art.avg[B[b] ? B[b].t[0] : 2]; const sh = b === WATER ? .85 + (y - SEA) * .02 : clamp(.7 + (y - SEA) * .025, .5, 1.25);
      const o = (z * S + x) * 4; mimg.data[o] = c[0] * 255 * sh; mimg.data[o + 1] = c[1] * 255 * sh; mimg.data[o + 2] = c[2] * 255 * sh; mimg.data[o + 3] = 255;
    }
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) mapCol(x, z);
    mctx.putImageData(mimg, 0, 0); let mapDirty = false;
    let pi = 0;
    const burst = (x, y, z, rgb, k = 14, s = 2.4) => { for (let i = 0; i < k; i++){ const j = pi++ % PN; pPos[j * 3] = x + rand(.15, .85); pPos[j * 3 + 1] = y + rand(.15, .85); pPos[j * 3 + 2] = z + rand(.15, .85); pVel[j * 3] = rand(-1, 1) * s; pVel[j * 3 + 1] = rand(.4, 1.4) * s; pVel[j * 3 + 2] = rand(-1, 1) * s; pLife[j] = rand(.4, .9); const sh = rand(.75, 1.1); pCol[j * 3] = rgb[0] * sh; pCol[j * 3 + 1] = rgb[1] * sh; pCol[j * 3 + 2] = rgb[2] * sh; } };

    // trozos de malla
    const chunks = [], wchunks = [];
    const FACES = [
      {n: [1, 0, 0], c: [[1,0,1],[1,0,0],[1,1,0],[1,1,1]], t: 1, s: .8},
      {n: [-1, 0, 0], c: [[0,0,0],[0,0,1],[0,1,1],[0,1,0]], t: 1, s: .8},
      {n: [0, 1, 0], c: [[0,1,1],[1,1,1],[1,1,0],[0,1,0]], t: 0, s: 1},
      {n: [0, -1, 0], c: [[0,0,0],[1,0,0],[1,0,1],[0,0,1]], t: 2, s: .55},
      {n: [0, 0, 1], c: [[0,0,1],[1,0,1],[1,1,1],[0,1,1]], t: 1, s: .66},
      {n: [0, 0, -1], c: [[1,0,0],[0,0,0],[0,1,0],[1,1,0]], t: 1, s: .66}
    ];
    const UVQ = [[0, 0], [1, 0], [1, 1], [0, 1]], AOL = [.5, .68, .84, 1];
    const TW = art.T * art.COLS, TH = art.T * art.ROWS;
    const uvOf = tile => { const tc = tile % art.COLS, tr = Math.floor(tile / art.COLS); return [(tc * art.T + .02) / TW, ((tc + 1) * art.T - .02) / TW, 1 - (tr * art.T + .02) / TH, 1 - ((tr + 1) * art.T - .02) / TH]; };
    const lightAt = (x, y, z) => { if (y >= SY) return [15, 0]; if (!inb(x, y, z)) return [y >= SEA ? 15 : 8, 0]; const i = I(x, y, z); return [sky[i], blk[i]]; };
    function mesh(cx, cz, water){
      const pos = [], uv = [], aL = [], aS = [], idx = []; let v = 0;
      const quad = (pts, uvs, l, sh, flip) => { const pv = Array.isArray(l[0]); for (let k = 0; k < 4; k++){ pos.push(pts[k][0], pts[k][1], pts[k][2]); uv.push(uvs[k][0], uvs[k][1]); if (pv) aL.push(l[k][0], l[k][1]); else aL.push(LV[l[0]], LV[l[1]]); aS.push(sh[k]); } if (flip) idx.push(v + 1, v + 2, v + 3, v + 1, v + 3, v); else idx.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4; };
      for (let y = 0; y < SY; y++) for (let z = cz * CH; z < cz * CH + CH; z++) for (let x = cx * CH; x < cx * CH + CH; x++){
        const b = vox[I(x, y, z)]; if (!b) continue;
        const D = B[b];
        if (water !== (D.kind === 'w')) continue;
        if (D.kind === 'x'){
          const [u0, u1, vT, vB] = uvOf(D.t[0]), l = lightAt(x, y, z), sh = [1, 1, 1, 1], uvs = [[u0, vB], [u1, vB], [u1, vT], [u0, vT]], o = .15, e = .85;
          const A1 = [[x + o, y, z + o], [x + e, y, z + e], [x + e, y + 1, z + e], [x + o, y + 1, z + o]], A2 = [[x + e, y, z + o], [x + o, y, z + e], [x + o, y + 1, z + e], [x + e, y + 1, z + o]];
          for (const A of [A1, A2]){ quad(A, uvs, l, sh); quad([A[1], A[0], A[3], A[2]], [uvs[0], uvs[1], uvs[2], uvs[3]], l, sh); }
          continue;
        }
        for (const F of FACES){
          const nx = x + F.n[0], ny = y + F.n[1], nz = z + F.n[2], nb = get(nx, ny, nz);
          if (D.kind === 'w'){ if (nb === WATER || (nb && B[nb].opq)) continue; }
          else { if (nb && (B[nb].opq || nb === b)) continue; if ((nx < 0 || nz < 0 || nx >= S || nz >= S) && ny < SEA - 3) continue; }
          const tile = F.t === 0 ? D.t[0] : F.t === 1 ? D.t[1] : D.t[2];
          const [u0, u1, vT, vB] = uvOf(tile);
          const l = D.kind === 'w' ? lightAt(x, y + 1, z) : lightAt(nx, ny, nz);
          const ax = F.n[0] ? 0 : F.n[1] ? 1 : 2, ua = ax === 0 ? 1 : 0, va = ax === 2 ? 1 : 2;
          const ao = [], pts = [], uvs = [], lv = [];
          const top = D.kind === 'w' && get(x, y + 1, z) !== WATER ? .88 : 1;
          for (let k = 0; k < 4; k++){
            const c = F.c[k], o = [nx, ny, nz];
            if (D.kind === 'w') ao.push(3);
            else { const du = c[ua] ? 1 : -1, dv = c[va] ? 1 : -1, a1 = o.slice(), a2 = o.slice(), a3 = o.slice(); a1[ua] += du; a2[va] += dv; a3[ua] += du; a3[va] += dv;
              const s1 = opaque(a1[0], a1[1], a1[2]) ? 1 : 0, s2 = opaque(a2[0], a2[1], a2[2]) ? 1 : 0, s3 = opaque(a3[0], a3[1], a3[2]) ? 1 : 0; ao.push(s1 && s2 ? 0 : 3 - (s1 + s2 + s3));
              // luz suavizada: media de las celdas visibles alrededor del vértice
              let ls = LV[l[0]], lb = LV[l[1]], ln = 1;
              if (!s1){ const q = lightAt(a1[0], a1[1], a1[2]); ls += LV[q[0]]; lb += LV[q[1]]; ln++; }
              if (!s2){ const q = lightAt(a2[0], a2[1], a2[2]); ls += LV[q[0]]; lb += LV[q[1]]; ln++; }
              if (!s3 && !(s1 && s2)){ const q = lightAt(a3[0], a3[1], a3[2]); ls += LV[q[0]]; lb += LV[q[1]]; ln++; }
              lv.push([ls / ln, lb / ln]); }
            pts.push([x + c[0], y + (c[1] ? top : 0), z + c[2]]); uvs.push([UVQ[k][0] ? u1 : u0, UVQ[k][1] ? vT : vB]);
          }
          quad(pts, uvs, D.kind === 'w' ? l : lv, ao.map(q => AOL[q] * F.s), ao[0] + ao[2] < ao[1] + ao[3]);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('aL', new THREE.Float32BufferAttribute(aL, 2));
      g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1));
      g.setIndex(v > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
      g.computeBoundingSphere();
      return g;
    }
    function remesh(k){
      const cx = k % NC, cz = Math.floor(k / NC); if (cx < 0 || cz < 0 || cx >= NC || cz >= NC) return;
      for (const [list, water, m] of [[chunks, false, mat], [wchunks, true, wmat]]){
        const g = mesh(cx, cz, water);
        if (!list[k]){ list[k] = new THREE.Mesh(g, m); if (water) list[k].renderOrder = 2; scene.add(list[k]); } else { list[k].geometry.dispose(); list[k].geometry = g; }
      }
    }
    for (let k = 0; k < NC * NC; k++) remesh(k);
    function edit(x, y, z){
      const ch = relight(x - 15, x + 15, z - 15, z + 15);
      const cx = Math.floor(x / CH), cz = Math.floor(z / CH);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++){ const lx = x - cx * CH, lz = z - cz * CH; if ((dx === -1 && lx > 0) || (dx === 1 && lx < CH - 1) || (dz === -1 && lz > 0) || (dz === 1 && lz < CH - 1)) continue; const kx = cx + dx, kz = cz + dz; if (kx >= 0 && kz >= 0 && kx < NC && kz < NC) ch.add(kx + kz * NC); }
      for (const k of ch) remesh(k);
    }

    // criaturas
    const lam = (c) => new THREE.MeshLambertMaterial({color: c});
    const woolTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++){ g.fillStyle = ['#f1e9d6', '#e6dcc4', '#faf4e6', '#ddd2b8'][Math.floor(Math.random() * 4)]; g.fillRect(x, y, 1, 1); } const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; })();
    const stoneTex = (() => { const t = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 16; c.getContext('2d').drawImage(art.atlas, 4 * 16 % 128, 0, 16, 16, 0, 0, 16, 16); return c; })()); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; })();
    function makeMob(type){
      const g = new THREE.Group();
      const box = (w, h, d, m, x, y, z) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); g.add(me); return me; };
      if (type === 'lanudo'){
        const wool = new THREE.MeshLambertMaterial({map: woolTex}), face = lam('#7a5638'), leg = lam('#4a3626'), eye = new THREE.MeshBasicMaterial({color: '#1a1a1a'});
        box(.8, .62, 1, wool, 0, .62, 0); const head = box(.46, .42, .36, face, 0, .78, -.62); box(.5, .14, .4, wool, 0, 1.02, -.6);
        box(.08, .08, .02, eye, -.12, .82, -.81); box(.08, .08, .02, eye, .12, .82, -.81);
        box(.14, .2, .14, lam('#e9a0a0'), 0, .66, -.82).scale.set(1, .5, .5);
        g.userData.legs = [box(.18, .34, .18, leg, -.25, .17, -.3), box(.18, .34, .18, leg, .25, .17, -.3), box(.18, .34, .18, leg, -.25, .17, .3), box(.18, .34, .18, leg, .25, .17, .3)];
        g.userData.head = head;
      } else if (type === 'jabali'){
        const fur = lam('#6a4a30'), dark = lam('#3e2a1a'), snout = lam('#c98a6a'), tusk = lam('#f2efe5'), eye = new THREE.MeshBasicMaterial({color: '#1a0f08'});
        box(.66, .56, 1.05, fur, 0, .62, 0); box(.2, .2, .9, dark, 0, .96, .05); const head = box(.46, .42, .42, fur, 0, .66, -.66); box(.3, .22, .14, snout, 0, .58, -.92);
        box(.06, .16, .06, tusk, -.14, .66, -.9); box(.06, .16, .06, tusk, .14, .66, -.9); box(.08, .08, .02, eye, -.14, .8, -.88); box(.08, .08, .02, eye, .14, .8, -.88);
        box(.1, .14, .1, dark, -.16, .92, -.62); box(.1, .14, .1, dark, .16, .92, -.62);
        g.userData.legs = [box(.16, .34, .16, dark, -.2, .17, -.32), box(.16, .34, .16, dark, .2, .17, -.32), box(.16, .34, .16, dark, -.2, .17, .32), box(.16, .34, .16, dark, .2, .17, .32)];
        g.userData.head = head;
      } else if (type === 'rocon'){
        const st = new THREE.MeshLambertMaterial({map: stoneTex}), moss = lam('#4c7a2c'), eye = new THREE.MeshBasicMaterial({color: '#ff8a1a'});
        box(1, .9, .8, st, 0, .85, 0); box(.7, .5, .6, st, 0, 1.4, -.05); box(1.04, .16, .84, moss, 0, 1.33, 0);
        box(.14, .1, .02, eye, -.16, 1.44, -.36); box(.14, .1, .02, eye, .16, 1.44, -.36);
        g.userData.legs = [box(.32, .45, .36, st, -.26, .22, 0), box(.32, .45, .36, st, .26, .22, 0)];
        g.userData.arms = [box(.28, .8, .3, st, -.66, .85, 0), box(.28, .8, .3, st, .66, .85, 0)];
      } else {
        const body = lam('#2a2438'), dark = lam('#1a1626'), eye = new THREE.MeshBasicMaterial({color: '#ffd23a'});
        box(.62, .9, .42, body, 0, 1.0, 0); box(.56, .5, .5, dark, 0, 1.7, 0);
        box(.12, .08, .02, eye, -.13, 1.74, -.26); box(.12, .08, .02, eye, .13, 1.74, -.26);
        g.userData.legs = [box(.22, .55, .24, dark, -.16, .28, 0), box(.22, .55, .24, dark, .16, .28, 0)];
        g.userData.arms = [box(.16, .6, .16, dark, -.4, 1.1, -.1), box(.16, .6, .16, dark, .4, 1.1, -.1)];
      }
      scene.add(g); return g;
    }

    const skyDay = new THREE.Color('#8ec7ff'), skySet = new THREE.Color('#f2a36b'), skyNight = new THREE.Color('#0a1024'), skyC = new THREE.Color(), water = new THREE.Color('#1c4e8f');
    const tintDay = new THREE.Color('#ffffff'), tintSet = new THREE.Color('#ffc69a'), tintNight = new THREE.Color('#8fa8ff');
    const v3 = new THREE.Vector3();
    let W0 = 0, H0 = 0;
    return {
      edit, burst, makeMob, avg: art.avg, mapCv,
      mapCol(x, z){ mapCol(x, z); mapDirty = true; },
      mapFlush(){ if (mapDirty){ mctx.putImageData(mimg, 0, 0); mapDirty = false; } },
      removeMob(m){ scene.remove(m); m.traverse(o => { if (o.geometry) o.geometry.dispose(); }); },
      dir(sx, sy){ v3.set(sx / api.W * 2 - 1, -(sy / api.H) * 2 + 1, .5).unproject(camera).sub(camera.position).normalize(); return [v3.x, v3.y, v3.z]; },
      sel(h){ if (!h){ selBox.visible = false; return; } selBox.visible = true; selBox.position.set(h[0] + .5, h[1] + .5, h[2] + .5); },
      crack(t){ if (!t){ crack.visible = false; return; } crack.visible = true; crack.position.set(t.x + .5, t.y + .5, t.z + .5); crack.material.map = crackTex[Math.min(3, Math.floor(t.p * 4))]; },
      dayF(){ const ph = (clock / 360) % 1; return Math.sin(ph * TAU); },
      render(dt){
        const W = api.W, H = api.H;
        if (W !== W0 || H !== H0){ W0 = W; H0 = H; renderer.setSize(W, H, false); camera.aspect = W / Math.max(1, H); camera.updateProjectionMatrix(); }
        camera.position.set(P.x, P.y + EYE, P.z); camera.rotation.set(pitch, yaw, 0);
        const ph = (clock / 360) % 1, sa = ph * TAU, s = Math.sin(sa), dayV = clamp(s * 2.2 + .25, 0, 1), set = clamp(1 - Math.abs(s) * 4, 0, 1);
        skyC.copy(skyNight).lerp(skyDay, dayV).lerp(skySet, set * .6);
        uni.uSkyTint.value.copy(tintNight).lerp(tintDay, dayV).lerp(tintSet, set * .5);
        uni.uDay.value = .24 + dayV * .76; uni.uTime.value = clock;
        if (headWater){ uni.uFog.value.copy(water); uni.uNear.value = 1; uni.uFar.value = 16; scene.background = water; }
        else { uni.uFog.value.copy(skyC); uni.uNear.value = coarse ? 26 : 46; uni.uFar.value = coarse ? 62 : 112; scene.background = skyC; }
        scene.fog.color.copy(uni.uFog.value); scene.fog.near = uni.uNear.value; scene.fog.far = uni.uFar.value * 1.6;
        hemi.intensity = .25 + dayV * .55; sunL.intensity = .1 + dayV * .55; sunL.position.set(Math.cos(sa) * 50 + P.x, Math.max(10, s * 50), P.z + 20); sunL.target.position.set(P.x, 0, P.z);
        sun.position.set(P.x + Math.cos(sa) * 200, P.y + s * 200, P.z + 30); sun.lookAt(camera.position);
        moon.position.set(P.x - Math.cos(sa) * 200, P.y - s * 200, P.z - 30); moon.lookAt(camera.position);
        stars.material.opacity = clamp(1 - dayV * 1.8, 0, 1); stars.position.set(P.x, P.y, P.z);
        clouds.position.x = ((clock * .8) % (S * 2)) - S * .5; clouds.material.color.copy(skyC).lerp(new THREE.Color('#ffffff'), .75 * dayV + .1);
        for (let j = 0; j < PN; j++){ if (pLife[j] <= 0) continue; pLife[j] -= dt; pVel[j * 3 + 1] -= 14 * dt; pPos[j * 3] += pVel[j * 3] * dt; pPos[j * 3 + 1] += pVel[j * 3 + 1] * dt; pPos[j * 3 + 2] += pVel[j * 3 + 2] * dt; if (pLife[j] <= 0) pPos[j * 3 + 1] = -999; }
        pG.attributes.position.needsUpdate = true; pG.attributes.color.needsUpdate = true;
        flies.material.opacity = clamp((.35 - dayV) * 2.5, 0, 1) * (headWater ? 0 : 1);
        if (flies.material.opacity > 0){ for (let i = 0; i < FN; i++){ fPh[i] += dt; let x = fPos[i * 3] + Math.sin(fPh[i] * .7 + i) * dt * .8, y = fPos[i * 3 + 1] + Math.sin(fPh[i] * 1.3) * dt * .4, z = fPos[i * 3 + 2] + Math.cos(fPh[i] * .6 + i) * dt * .8;
          if (Math.abs(x - P.x) > 18 || Math.abs(z - P.z) > 18){ x = P.x + rand(-16, 16); z = P.z + rand(-16, 16); const sy = surfaceY(Math.floor(clamp(x, 0, S - 1)), Math.floor(clamp(z, 0, S - 1))); y = (sy > 0 ? sy : P.y) + rand(.5, 3); }
          fPos[i * 3] = x; fPos[i * 3 + 1] = y; fPos[i * 3 + 2] = z; } fG.attributes.position.needsUpdate = true; }
        for (const m of mobs){ m.g.position.set(m.x, m.y, m.z); m.g.rotation.y = m.yaw; const sw = Math.sin(m.walk * 9) * .6 * Math.min(1, m.sp); const L = m.g.userData.legs; if (L){ L.forEach((l, i) => l.rotation.x = (i % 2 ? sw : -sw)); } if (m.g.userData.arms) m.g.userData.arms.forEach((a, i) => a.rotation.x = m.type === 'rocon' ? (i ? sw : -sw) * .5 : -1.2 + (i ? sw : -sw) * .3); m.g.visible = !m.dead; if (m.hurt > 0) m.g.position.y += .05; }
        renderer.render(scene, camera);
      },
      hide(){ canvas.style.display = 'none'; renderer.clear(); for (const m of chunks.concat(wchunks)) if (m) m.geometry.dispose(); tex.dispose(); }
    };
  }

  /* ---------------- raycast ---------------- */
  function ray(ox, oy, oz, dx, dy, dz, max = 6){
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz), tdx = Math.abs(1 / dx), tdy = Math.abs(1 / dy), tdz = Math.abs(1 / dz);
    let tx = dx ? ((sx > 0 ? x + 1 - ox : ox - x) * tdx) : Infinity, ty = dy ? ((sy > 0 ? y + 1 - oy : oy - y) * tdy) : Infinity, tz = dz ? ((sz > 0 ? z + 1 - oz : oz - z) * tdz) : Infinity;
    let px = x, py = y, pz = z, t = 0;
    while (t <= max){
      const b = get(x, y, z); if (b && b !== WATER) return {hit: [x, y, z], prev: [px, py, pz], t};
      px = x; py = y; pz = z;
      if (tx < ty && tx < tz){ x += sx; t = tx; tx += tdx; } else if (ty < tz){ y += sy; t = ty; ty += tdy; } else { z += sz; t = tz; tz += tdz; }
    }
    return null;
  }
  function viewDir(sx, sy){ return (sx == null || !R) ? [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)] : R.dir(sx, sy); }
  function target(sx, sy){ const d = viewDir(sx, sy); return ray(P.x, P.y + EYE, P.z, d[0], d[1], d[2]); }
  function pickMob(sx, sy, maxT){
    const d = viewDir(sx, sy), o = [P.x, P.y + EYE, P.z]; let best = null, bt = maxT;
    for (const m of mobs){ if (m.dead) continue; const hw = m.type === 'lanudo' || m.type === 'jabali' ? .5 : m.type === 'rocon' ? .55 : .4, hh = m.type === 'lanudo' || m.type === 'jabali' ? 1.1 : m.type === 'rocon' ? 1.6 : 2.0;
      const mn = [m.x - hw, m.y, m.z - hw], mx = [m.x + hw, m.y + hh, m.z + hw]; let t0 = 0, t1 = bt;
      for (let a = 0; a < 3; a++){ if (Math.abs(d[a]) < 1e-6){ if (o[a] < mn[a] || o[a] > mx[a]){ t0 = 1e9; break; } continue; } let ta = (mn[a] - o[a]) / d[a], tb = (mx[a] - o[a]) / d[a]; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) break; }
      if (t0 <= t1 && t0 < bt){ bt = t0; best = m; } }
    return best;
  }

  /* ---------------- acciones ---------------- */
  function place(sx, sy){
    const h = target(sx, sy); if (!h) return;
    const hb = hotbar(), id = hb[sel]; if (id == null || !has(id)) { banner = {t: 'No tienes bloques', s: 'Pica o fabrica algunos primero', l: 1.4}; return; }
    let [x, y, z] = h.prev; const tb = get(h.hit[0], h.hit[1], h.hit[2]);
    if (B[tb].kind === 'x' && tb !== TORCH){ [x, y, z] = h.hit; }
    if (!inb(x, y, z)) return;
    const cur = get(x, y, z); if (cur && cur !== WATER && B[cur].kind !== 'x') return;
    if (B[id].solid && x + 1 > P.x - HW && x < P.x + HW && z + 1 > P.z - HW && z < P.z + HW && y + 1 > P.y && y < P.y + PH) return;
    if ((id === TORCH || id === FLOWER) && !isSolid(x, y - 1, z)) return;
    setB(x, y, z, id); if (!creative) inv[id]--; placed++; R.mapCol(x, z);
    R.edit(x, y, z); api.snd(240 + sel * 25, .05, 'square', .025);
    if (id === LAMP) lampPlaced = true; if (id === MESA) mesaPlaced = true; if (id === HORNO) hornoPlaced = true; if (id === MESA || id === HORNO) scanNear();
    if (!creative && inv[id] <= 0){ const nb = hotbar(); sel = Math.min(sel, Math.max(0, nb.length - 1)); }
    renderTools();
  }
  function breakBlock(x, y, z){
    const b = get(x, y, z), D = B[b];
    setB(x, y, z, AIR);
    // el agua vecina rellena el hueco
    if ([[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0]].some(([a, c, d]) => get(x + a, y + c, z + d) === WATER) && y <= SEA) setB(x, y, z, WATER);
    // plantas y antorchas sin soporte caen
    const up = get(x, y + 1, z); if (up && B[up].kind === 'x'){ setB(x, y + 1, z, AIR); if (!creative && B[up].drop > 0) add(B[up].drop, 1); }
    R.edit(x, y, z); R.mapCol(x, z); R.burst(x, y, z, R.avg[D.t[1]], b === TORCH ? 6 : 16); if (b === MESA || b === HORNO) scanNear();
    mined++;
    if (!creative){
      let drop = D.drop;
      if (b === LEAVES || b === BLEAVES){ const r = Math.random(); drop = r < .1 ? APPLE : r < .3 ? STICK : -1; }
      if (drop > 0){ add(drop, 1); got[drop] = (got[drop] || 0) + 1; if (drop === LOG || drop === BIRCH) got.wood++; }
      if (b === CHEST) openChest();
    }
    api.snd(b === STONE || D.pick ? 180 : 120, .07, 'square', .03, -40);
    if ([COALI, IRONI, GOLDI, AMBERI].includes(D.drop)) [700, 940].forEach((f, i) => setTimeout(() => api.snd(f, .08, 'triangle', .035), i * 60));
    renderTools();
  }
  function openChest(){
    const pool = [[IRONI, 2, 4], [GOLDI, 1, 3], [COALI, 3, 6], [AMBERI, 1, 2], [ROAST, 2, 3], [APPLE, 2, 4], [TORCH, 4, 8], [INGI, 1, 3]], got2 = [];
    const n = 2 + Math.floor(Math.random() * 2); for (let k = 0; k < n; k++){ const [id, a, b2] = pool[Math.floor(Math.random() * pool.length)], q = a + Math.floor(Math.random() * (b2 - a + 1)); add(id, q); got[id] = (got[id] || 0) + q; got2.push(`${q} ${nameOf(id).toLowerCase()}`); }
    chests++; banner = {t: '¡Cofre antiguo!', s: got2.join(' · '), l: 2.6}; api.flash && api.flash('#ffd23a', .2); [659, 784, 988, 1318].forEach((f, i) => setTimeout(() => api.snd(f, .12, 'triangle', .045), i * 80));
    if (api.ach) api.ach('chest');
  }
  function attack(m){
    if (attackCd > 0) return; attackCd = .35;
    const dmg = [1, 2, 3, 4.5][sword]; m.hp -= dmg; m.hurt = .3; api.hitstop && api.hitstop(.04); const dx = m.x - P.x, dz = m.z - P.z, d = Math.hypot(dx, dz) || 1; m.vx = dx / d * 6; m.vz = dz / d * 6; m.vy = 4;
    api.snd(m.type === 'lanudo' ? 520 : m.type === 'jabali' ? 260 : m.type === 'rocon' ? 90 : 150, .08, 'square', .04, m.type === 'lanudo' ? 200 : -60);
    if (m.type === 'lanudo'){ m.flee = 4; }
    if (m.type === 'jabali'){ m.angry = 10; }
    if (m.hp <= 0){ m.dead = true; R.burst(m.x - .5, m.y + .3, m.z - .5, m.type === 'lanudo' ? [.95, .92, .85] : m.type === 'jabali' ? [.42, .3, .2] : m.type === 'rocon' ? [.5, .5, .5] : [.25, .2, .35], 24); R.removeMob(m.g);
      if (m.type === 'sombra'){ kills++; add(COALI, 1); banner = {t: 'Sombra disipada', s: '+1 carbón', l: 1.2}; }
      else if (m.type === 'rocon'){ kills++; if (!creative && api.ach) api.ach('rocon'); const it = Math.random() < .5 ? IRONI : COALI; add(it, 2); got[it] = (got[it] || 0) + 2; banner = {t: 'Rocón derribado', s: `+2 ${ITEM[it].toLowerCase()}`, l: 1.4}; }
      else if (m.type === 'jabali' && !creative){ kills++; add(MEAT, 3); banner = {t: 'Jabalí cazado', s: '+3 carne cruda', l: 1.4}; if (api.ach) api.ach('boar'); }
      else if (!creative){ add(MEAT, 1 + (Math.random() < .4 ? 1 : 0)); banner = {t: '+ carne cruda', s: 'Ásala en el horno para que alimente más', l: 1.4}; }
      renderTools(); }
  }

  /* ---------------- física ---------------- */
  function hitsBox(x, y, z, hw, h){
    for (let cx = Math.floor(x - hw); cx <= Math.floor(x + hw); cx++) for (let cy = Math.floor(y); cy <= Math.floor(y + h - .001); cy++) for (let cz = Math.floor(z - hw); cz <= Math.floor(z + hw); cz++) if (isSolid(cx, cy, cz)) return true;
    return false;
  }
  function moveEnt(E, hw, h, dt, step){
    E.ground = false;
    const n = Math.ceil(Math.max(Math.abs(E.vx), Math.abs(E.vy), Math.abs(E.vz)) * dt / .3) || 1, landV = E.vy;
    for (let s = 0; s < n; s++) for (const ax of ['x', 'z', 'y']){
      const d = E['v' + ax] * dt / n; if (!d) continue;
      const ox = E.x, oy = E.y, oz = E.z; E[ax] += d;
      if (!hitsBox(E.x, E.y, E.z, hw, h)) continue;
      if (ax === 'y'){ if (d < 0){ E.y = Math.floor(E.y) + 1; E.ground = true; if (hitsBox(E.x, E.y, E.z, hw, h)) E.y = oy; } else E.y = oy; E.vy = 0; continue; }
      if (step && E.groundPrev && !hitsBox(E.x, E.y + 1.01, E.z, hw, h) && !hitsBox(ox, oy + 1.01, oz, hw, h)){ E.y += 1.01; continue; }
      E.x = ox; E.z = oz; E['v' + ax] = 0; E.blocked = true;
    }
    E.groundPrev = E.ground;
    return landV;
  }
  function hurt(n, msg){
    if (creative || hurtT > 0) return; hp -= n; hurtT = .6; regenT = 0; api.snd(110, .2, 'sawtooth', .05, -40); api.shake && (api.shake(7, .25), api.flash('#ff2a2a', .28));
    if (hp <= 0){ deaths++; hp = 10; P.x = spawn.x; P.y = spawn.y; P.z = spawn.z; P.vx = P.vy = P.vz = 0; banner = {t: 'Te has desmayado', s: msg + ' · despiertas en el punto de inicio', l: 2.6}; }
  }

  /* ---------------- criaturas ---------------- */
  function surfaceY(x, z){ for (let y = SY - 1; y > 0; y--){ const b = get(x, y, z); if (b && B[b].solid) return b === WATER ? -1 : y + 1; if (b === WATER) return -1; } return -1; }
  function spawnMob(type, x, z, yy){
    const y = yy != null ? yy : surfaceY(Math.floor(x), Math.floor(z)); if (y < 0) return null;
    const m = {type, x: Math.floor(x) + .5, y: yy != null ? yy : y, z: Math.floor(z) + .5, vx: 0, vy: 0, vz: 0, yaw: Math.random() * TAU, hp: type === 'lanudo' ? 3 : type === 'jabali' ? 7 : type === 'rocon' ? 9 : 4, angry: 0, t: 0, walk: 0, sp: 0, hurt: 0, flee: 0, hitCd: 0, g: R.makeMob(type)};
    mobs.push(m); return m;
  }
  function spawnPassive(){
    let n = 0, tries = 0;
    while (n < (coarse ? 5 : 8) && tries++ < 200){
      const x = 2 + Math.random() * (S - 4), z = 2 + Math.random() * (S - 4), y = surfaceY(Math.floor(x), Math.floor(z));
      if (y > 0 && get(Math.floor(x), y - 1, Math.floor(z)) === GRASS && spawnMob('lanudo', x, z)) n++;
    }
  }
  function updateMobs(dt, night){
    for (const m of mobs){
      if (m.dead) continue;
      m.t -= dt; m.hurt -= dt; m.hitCd -= dt; m.flee -= dt;
      const dx = P.x - m.x, dz = P.z - m.z, dist = Math.hypot(dx, dz);
      let tx = 0, tz = 0, speed = 0;
      if (m.type === 'jabali'){
        m.angry -= dt;
        if (m.angry > 0 && !creative && dist < 30){ tx = dx / (dist || 1); tz = dz / (dist || 1); speed = 4.2;
          if (dist < 1.1 && Math.abs(P.y - m.y) < 1.6 && m.hitCd <= 0){ m.hitCd = 1.2; hurt(2, 'Un jabalí te embistió'); P.vx += tx * 9; P.vz += tz * 9; P.vy = 5; api.snd(200, .15, 'square', .05, -80); } }
        else { if (m.t <= 0){ m.t = rand(2, 5); m.wander = Math.random() < .6 ? Math.random() * TAU : null; } if (m.wander != null){ tx = Math.sin(m.wander); tz = Math.cos(m.wander); speed = 1.3; } }
      } else if (m.type === 'lanudo'){
        if (m.flee > 0){ tx = -dx / (dist || 1); tz = -dz / (dist || 1); speed = 3.4; }
        else { if (m.t <= 0){ m.t = rand(2, 5); m.wander = Math.random() < .55 ? Math.random() * TAU : null; } if (m.wander != null){ tx = Math.sin(m.wander); tz = Math.cos(m.wander); speed = 1.1; } }
      } else {
        const rock = m.type === 'rocon';
        if (!rock && !night){ m.hp -= dt * 1.5; if (m.hp <= 0){ m.dead = true; R.burst(m.x - .5, m.y + .5, m.z - .5, [.25, .2, .35], 18); R.removeMob(m.g); continue; } }
        if (dist > 70){ m.dead = true; R.removeMob(m.g); continue; }
        if ((rock ? dist < 16 && Math.abs(P.y - m.y) < 6 : dist < 26) && !creative){ tx = dx / (dist || 1); tz = dz / (dist || 1); speed = rock ? 1.8 : 2.7; }
        else if (rock){ if (m.t <= 0){ m.t = rand(2, 4); m.wander = Math.random() < .5 ? Math.random() * TAU : null; } if (m.wander != null){ tx = Math.sin(m.wander); tz = Math.cos(m.wander); speed = .8; } }
        if (dist < (rock ? 1.15 : .95) && Math.abs(P.y - m.y) < 1.6 && m.hitCd <= 0 && !creative){ m.hitCd = rock ? 1.5 : 1.1; hurt(rock ? 3 : 2, rock ? 'Un rocón te aplastó' : 'Una sombra te alcanzó'); P.vx += tx * 7; P.vz += tz * 7; P.vy = 4.5; if (rock) api.snd(70, .2, 'square', .05, -20); }
      }
      if (m.hurt <= 0){ m.vx += (tx * speed - m.vx) * Math.min(1, dt * 6); m.vz += (tz * speed - m.vz) * Math.min(1, dt * 6); }
      if (speed) m.yaw = Math.atan2(-tx, -tz);
      const inW = get(Math.floor(m.x), Math.floor(m.y + .3), Math.floor(m.z)) === WATER;
      m.vy = inW ? Math.min(m.vy + 10 * dt, 2) : Math.max(-25, m.vy - 22 * dt);
      m.blocked = false;
      moveEnt(m, m.type === 'lanudo' || m.type === 'jabali' ? .4 : m.type === 'rocon' ? .45 : .3, m.type === 'lanudo' ? 1.05 : m.type === 'jabali' ? .95 : m.type === 'rocon' ? 1.5 : 1.95, dt, false);
      if (m.blocked && m.ground) m.vy = 7.2;
      m.x = clamp(m.x, .5, S - .5); m.z = clamp(m.z, .5, S - .5);
      m.sp = Math.hypot(m.vx, m.vz); m.walk += dt * m.sp * .5;
      if (m.y < -20){ m.dead = true; R.removeMob(m.g); }
    }
    for (let i = mobs.length - 1; i >= 0; i--) if (mobs[i].dead) mobs.splice(i, 1);
    // aparición de sombras de noche, lejos de la luz
    if (night && !creative && mobs.filter(m => m.type === 'sombra').length < (coarse ? 3 : 5) && Math.random() < dt * .35){
      const a = Math.random() * TAU, d = rand(14, 24), x = Math.floor(P.x + Math.cos(a) * d), z = Math.floor(P.z + Math.sin(a) * d);
      if (x > 1 && z > 1 && x < S - 2 && z < S - 2){ const y = surfaceY(x, z); if (y > 0 && blk[I(x, y, z)] < 6) spawnMob('sombra', x, z); }
    }
    if (mobs.filter(m => m.type === 'lanudo').length < 3 && Math.random() < dt * .05) spawnPassive();
    if (mobs.filter(m => m.type === 'jabali').length < 2 && Math.random() < dt * .04){ for (let k = 0; k < 30; k++){ const x = 2 + Math.random() * (S - 4), z = 2 + Math.random() * (S - 4), bi = biomeMap[Math.floor(x) + Math.floor(z) * S]; if (bi !== 1 && bi !== 3) continue; const y = surfaceY(Math.floor(x), Math.floor(z)); if (y > 0 && Math.hypot(x - P.x, z - P.z) > 12){ spawnMob('jabali', x, z); break; } } }
    // rocones: viven en la oscuridad de las cuevas
    if (!creative && mobs.filter(m => m.type === 'rocon').length < 3 && Math.random() < dt * .3){
      const a = Math.random() * TAU, d = rand(8, 18), x = Math.floor(P.x + Math.cos(a) * d), z = Math.floor(P.z + Math.sin(a) * d), y = Math.floor(P.y) + Math.floor(rand(-5, 5));
      if (inb(x, y, z) && y > 1 && get(x, y, z) === AIR && get(x, y + 1, z) === AIR && isSolid(x, y - 1, z)){ const i = I(x, y, z); if (sky[i] < 4 && blk[i] < 6) spawnMob('rocon', x, z, y); }
    }
  }

  if (/fe-debug/.test(location.search)) window.__tr = {P, inv, get dbg(){ return {holding, mineT, mode, locked, lastBtn}; }, get mobs(){ return mobs; }, get status(){ return status; }, set view(v){ yaw = v[0]; pitch = v[1]; }, set clock(v){ clock = v; }, get quest(){ return quest; }, give(id, n){ add(id, n); renderTools(); }, setPick(t){ pick = t; }, craft, findOre(b){ let best = null, bd = 1e9; for (let i = 0; i < N3; i++) if (vox[i] === b){ const x = i % S, z = Math.floor(i / S) % S, y = Math.floor(i / (S * S)); const air = get(x, y, z + 1) === AIR && get(x, y, z + 2) === AIR && get(x, y + 1, z + 2) === AIR; const d = Math.hypot(x - S / 2, z - S / 2) - (air ? 100 : 0); if (d < bd){ bd = d; best = [x, y, z]; } } return best; }, spawnMob(t){ const m = spawnMob(t, P.x + 2, P.z - 4); return !!m; }, mineAt(x, y, z){ breakBlock(x, y, z); }, hot(){ return hotbar(); }, placeId(id){ const k = hotbar().indexOf(id); if (k >= 0){ sel = k; mode = 'build'; place(null, null); } }, craftByName(n){ scanNear(); craft(RECIPES.findIndex(r => r.n === n)); }};

  return {
    resize(){},
    key(k, raw){
      const d = +raw; if (d >= 1 && d <= 9){ if (d - 1 < hotbar().length){ sel = d - 1; mode = 'build'; crafting = false; renderTools(); } return; }
      const r = (raw || '').toLowerCase();
      if (r === 'e' || r === 'c'){ crafting = !crafting; renderTools(); }
      else if (r === 'q'){ mode = mode === 'mine' ? 'build' : 'mine'; renderTools(); }
      else if (r === 'f' && creative){ fly = !fly; P.vy = 0; renderTools(); }
      else if (r === 'g'){ creative = !creative; if (!creative) fly = false; renderTools(); }
      else if (r === 'r') eat();
      else if (r === 'm'){ showMap = !showMap; renderTools(); }
    },
    tap(x, y){
      if (status !== 'on') return;
      // barra de objetos dibujada en el lienzo
      const hb = hotbarRect(); if (hb && y > hb.y && y < hb.y + hb.s && x > hb.x && x < hb.x + hb.w){ const i = Math.floor((x - hb.x) / (hb.s + 4)); if (i < hotbar().length){ sel = i; mode = 'build'; crafting = false; renderTools(); } return; }
      if (!coarse && !lockFailed && !locked){ tryLock(); return; }
      if (locked){
        if (lastBtn === 2 || mode === 'build'){ place(null, null); return; }
        const h = target(null, null), m = pickMob(null, null, h ? h.t : 6); if (m) attack(m); else holding = true;
        return;
      }
      look = {x, y, sx: x, sy: y, t: performance.now(), moved: false, btn: lastBtn};
      if (lastBtn === 2){ place(x, y); look.done = true; }
    },
    hover(x, y){ hoverPt = {x, y}; },
    drag(x, y, down){
      if (!down){
        holding = false; mineT = null;
        if (look && !look.moved && !look.done && performance.now() - look.t < 260){
          if (mode === 'build') place(look.sx, look.sy);
          else { const h = target(look.sx, look.sy), m = pickMob(look.sx, look.sy, h ? h.t : 6); if (m) attack(m); else if (creative && h) { const b = get(...h.hit); if (b !== BEDROCK) breakBlock(...h.hit); } }
        }
        look = null; return;
      }
      if (!look || locked) return;
      if (!look.moved && Math.hypot(x - look.sx, y - look.sy) > 9){ look.moved = true; holding = false; mineT = null; }
      if (look.moved){ const s = coarse ? .0068 : .0048; yaw -= (x - look.x) * s; pitch = clamp(pitch - (y - look.y) * s, -1.55, 1.55); }
      else if (mode === 'mine' && !look.done && performance.now() - look.t > 160) holding = true;
      look.x = x; look.y = y;
    },
    update(dt){
      lastUpdate = performance.now();
      if (status !== 'on') return;
      clock += dt; const nd = Math.floor((clock + 90) / 360) + 1; if (nd !== day){ day = nd; banner = {t: `Día ${day}`, s: 'Amanece en Terralia', l: 2}; }
      const df = R.dayF(), night = df < -.25;
      if (look && !look.moved && !look.done && mode === 'mine' && performance.now() - look.t > 160) holding = true;
      // minar manteniendo pulsado
      if (holding && mode === 'mine'){
        const sx = locked ? null : look ? look.x : null, sy = locked ? null : look ? look.y : null;
        const h = target(sx, sy);
        if (h){
          const [x, y, z] = h.hit, b = get(x, y, z), D = B[b];
          if (!mineT || mineT.x !== x || mineT.y !== y || mineT.z !== z) mineT = {x, y, z, p: 0};
          if (D.hard === Infinity){ mineT = null; }
          else if (!creative && D.tier > pick){ if (!mineT.warned){ mineT.warned = true; banner = {t: `Necesitas un ${PICKS[D.tier].toLowerCase()}`, s: D.n, l: 1.5}; api.snd(90, .1, 'square', .03); } }
          else { const spd = creative ? 40 : D.pick ? [1, 2, 3.2, 5][pick] : 1 + pick * .25; mineT.p += dt * spd / Math.max(.05, D.hard); if (Math.random() < dt * 8) api.snd(150 + Math.random() * 80, .03, 'square', .012);
            if (mineT.p >= 1){ breakBlock(x, y, z); mineT = null; } }
        } else mineT = null;
      }
      R.crack(mineT && mineT.p > 0 ? mineT : null);
      attackCd -= dt; hurtT -= dt;
      // movimiento
      const kz = (api.keys.u ? 1 : 0) - (api.keys.d ? 1 : 0), kx = (api.keys.r ? 1 : 0) - (api.keys.l ? 1 : 0);
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      inWater = get(Math.floor(P.x), Math.floor(P.y + .4), Math.floor(P.z)) === WATER;
      headWater = get(Math.floor(P.x), Math.floor(P.y + EYE), Math.floor(P.z)) === WATER;
      if (fly){
        const sp = 11, cp = Math.cos(pitch);
        const vx = (fx * cp * kz + rx * kx) * sp, vz = (fz * cp * kz + rz * kx) * sp; let vy = Math.sin(pitch) * kz * sp;
        if (api.keys.a) vy += sp * .7; if (shiftDown) vy -= sp * .7;
        P.vx += (vx - P.vx) * Math.min(1, dt * 10); P.vz += (vz - P.vz) * Math.min(1, dt * 10); P.vy += (vy - P.vy) * Math.min(1, dt * 10);
      } else {
        const sp = (inWater ? 2.6 : 4.4) * (shiftDown ? .45 : 1), len = Math.hypot(kx, kz) || 1;
        const vx = (fx * kz + rx * kx) / len * sp, vz = (fz * kz + rz * kx) / len * sp, acc = P.ground ? 14 : inWater ? 6 : 4;
        P.vx += (vx - P.vx) * Math.min(1, dt * acc); P.vz += (vz - P.vz) * Math.min(1, dt * acc);
        if (inWater){ P.vy += (api.keys.a ? 14 : -6) * dt; P.vy = clamp(P.vy, -3, 4); }
        else { P.vy = Math.max(-40, P.vy - 25 * dt); if (api.keys.a && P.ground){ P.vy = 8.4; P.ground = false; } }
      }
      const landV = moveEnt(P, HW, PH, dt, !fly);
      if (P.ground && landV < -15 && !inWater && !fly) hurt(Math.floor((-landV - 13) / 2.4), 'Caída demasiado alta');
      P.x = clamp(P.x, .35, S - .35); P.z = clamp(P.z, .35, S - .35);
      if (fly && P.y > SY + 30) P.y = SY + 30;
      if (P.y < -10){ P.x = spawn.x; P.y = spawn.y; P.z = spawn.z; P.vx = P.vy = P.vz = 0; }
      // vida
      if (!creative){
        foodT += dt * (inWater ? 1.4 : 1) * (Math.hypot(P.vx, P.vz) > 1 ? 1.3 : 1); if (foodT > 38){ foodT = 0; food = Math.max(0, food - 1); if (food === 3) banner = {t: 'Tienes hambre', s: 'Come algo: manzanas de las hojas o carne de lanudo', l: 2}; renderTools(); }
        regenT += dt; if (hp < 10 && food >= 6 && regenT > 4){ hp++; regenT = 0; }
        if (food === 0){ starveT += dt; if (starveT > 6){ starveT = 0; if (hp > 1) hurt(1, 'Hambre'); } }
      } else { food = 10; hp = 10; }
      // pasos y chapoteo
      const spd2 = Math.hypot(P.vx, P.vz);
      if (P.ground && spd2 > 1.2 && !fly){ stepT -= dt * spd2; if (stepT <= 0){ stepT = 1.9; const under = get(Math.floor(P.x), Math.floor(P.y - .5), Math.floor(P.z)); const st = under && B[under].pick; api.snd(st ? 210 + Math.random() * 40 : 110 + Math.random() * 30, .035, st ? 'square' : 'triangle', .012); } }
      const wasW = P.inW; P.inW = inWater; if (inWater && !wasW && P.vy < -4){ api.snd(400, .15, 'sine', .03, -300); R.burst(P.x - .5, P.y, P.z - .5, [.6, .8, 1], 16, 2); }
      // guardado, estaciones y confirmaciones
      saveT += dt; if (saveT > 12){ saveT = 0; saveGame(); }
      nearT -= dt; if (nearT <= 0){ nearT = 1; if (scanNear() && crafting) renderTools(); }
      if (newConfirm > 0){ newConfirm -= dt; if (newConfirm <= 0) renderTools(); }
      R.mapFlush();
      updateMobs(dt, night);
      // misiones
      if (!creative){
        while (quest < QUESTS.length && QUESTS[quest][1]()){ quest++; [523, 659, 784].forEach((f, i) => setTimeout(() => api.snd(f, .12, 'triangle', .045), i * 90));
          api.flash && api.flash('#ffd23a', .16);
          if (quest === QUESTS.length){ won = true; api.flash && api.flash('#ffc54a', .45); banner = {t: '¡El Farol de ámbar brilla!', s: 'Has completado la aventura · sigue explorando y construyendo', l: 5}; }
          else banner = {t: 'Misión cumplida', s: `Siguiente: ${QUESTS[quest][0]}`, l: 2.4}; }
      }
      if (banner.l > 0) banner.l -= dt;
      if (!creative && api.ach && (achT -= dt) <= 0){ achT = .5; if (pick >= 1) api.ach('tool'); if (hornoPlaced) api.ach('furnace'); if (pick >= 3) api.ach('iron'); if (day >= 2) api.ach('night'); if (won || lampPlaced) api.ach('lamp'); api.music(night ? .8 : .35); }
      api.score(creative ? 0 : quest * 300 + mined + placed + kills * 40 + (won ? 3000 : 0));
      api.stat(`${creative ? 'creativo' : 'misión ' + Math.min(quest + 1, QUESTS.length) + '/' + QUESTS.length} · ${PICKS[pick].toLowerCase()} · ${BIOMES[biomeMap[clamp(Math.floor(P.x), 0, S - 1) + clamp(Math.floor(P.z), 0, S - 1) * S]].toLowerCase()}`);
    },
    draw(c){
      const W = api.W, H = api.H;
      c.clearRect(0, 0, W, H);
      if (status === 'loading'){ c.fillStyle = '#0b1220'; c.fillRect(0, 0, W, H); txt('Generando el mundo…', W / 2, H / 2, 16, '#9cc8ff'); return; }
      if (status === 'off'){ c.fillStyle = '#0b1220'; c.fillRect(0, 0, W, H); txt('TERRALIA necesita WebGL', W / 2, H / 2 - 12, 18, '#ff5a1f', 'center', 'Chakra Petch, sans-serif', 700); txt('Tu navegador o dispositivo no lo tiene disponible.', W / 2, H / 2 + 14, 13, '#8d9cab'); return; }
      const now = performance.now(), paused = now - lastUpdate > 250;
      if (paused && locked) try { document.exitPointerLock(); } catch(e){}
      const sx = locked ? null : (look && !look.moved) ? look.x : (!coarse && hoverPt) ? hoverPt.x : null, sy = locked ? null : (look && !look.moved) ? look.y : (!coarse && hoverPt) ? hoverPt.y : null;
      const h = target(sx, sy);
      R.sel(h ? (mode === 'build' ? h.prev : h.hit) : null);
      R.render(paused ? 0 : 1 / 60);
      if (headWater){ c.fillStyle = 'rgba(30,80,160,.25)'; c.fillRect(0, 0, W, H); }
      if (hurtT > .3){ c.fillStyle = `rgba(200,30,30,${(hurtT - .3) * .8})`; c.fillRect(0, 0, W, H); }
      if (locked || coarse){ c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(W / 2 - 8, H / 2); c.lineTo(W / 2 + 8, H / 2); c.moveTo(W / 2, H / 2 - 8); c.lineTo(W / 2, H / 2 + 8); c.stroke(); }
      // misión
      const pw = Math.min(300, W - 24);
      c.fillStyle = 'rgba(10,14,20,.66)'; rrect(12, 12, pw, 54, 8); c.fill();
      if (creative) txt('Modo creativo · construye sin límites', 22, 30, 12, '#ffd77a', 'left', 'Chakra Petch, sans-serif', 700);
      else if (quest < QUESTS.length){ txt(`Misión ${quest + 1}/${QUESTS.length} · ${QUESTS[quest][0]}`, 22, 30, 12, '#ffd77a', 'left', 'Chakra Petch, sans-serif', 700); txt(QUESTS[quest][2](), 22, 50, 11, '#c9d4de', 'left'); }
      else txt('Aventura completada ★', 22, 30, 12, '#ffd77a', 'left', 'Chakra Petch, sans-serif', 700);
      const ph = (clock / 360) % 1, hr = Math.floor((ph * 24 + 6) % 24);
      if (creative || quest >= QUESTS.length) txt(`Día ${day} · ${String(hr).padStart(2, '0')}:00`, 22, 50, 11, '#c9d4de', 'left');
      else txt(`Día ${day} · ${String(hr).padStart(2, '0')}:00`, 12 + pw - 10, 50, 11, '#8d9cab', 'right');
      // corazones
      if (!creative){
        const hx = coarse ? 12 : W / 2 - 5 * 18, hy = coarse ? 76 : H - 92;
        for (let i = 0; i < 5; i++){ const v = hp - i * 2; heart(c, hx + i * 18, hy, v >= 2 ? 1 : v === 1 ? .5 : 0); }
        const fx0 = coarse ? hx + 100 : W / 2 + 4;
        for (let i = 0; i < 5; i++){ const v = food - i * 2; drum(c, fx0 + i * 18, hy, v >= 2 ? 1 : v === 1 ? .5 : 0); }
      }
      // barra de objetos
      const hb = hotbarRect(), list = hotbar();
      if (hb){
        list.forEach((id, i) => {
          const x = hb.x + i * (hb.s + 4), on = sel === i && mode === 'build';
          c.fillStyle = on ? 'rgba(255,215,122,.3)' : 'rgba(10,14,20,.66)'; c.fillRect(x, hb.y, hb.s, hb.s);
          c.strokeStyle = on ? '#ffd77a' : 'rgba(255,255,255,.25)'; c.lineWidth = on ? 3 : 1; c.strokeRect(x + .5, hb.y + .5, hb.s - 1, hb.s - 1);
          if (art){ c.imageSmoothingEnabled = false; c.drawImage(art.icons[id], x + 7, hb.y + 7, hb.s - 14, hb.s - 14); c.imageSmoothingEnabled = true; }
          if (!creative) txt(String(inv[id]), x + hb.s - 4, hb.y + hb.s - 7, 11, '#ffffff', 'right', 'JetBrains Mono, monospace', 700);
        });
        if (!list.length) txt('Pica bloques para llenar tu inventario', W / 2, hb.y + hb.s / 2, 12, '#e8eef4');
        const label = mode === 'build' && list[sel] != null ? `▦ ${nameOf(list[sel])}` : `⛏ ${PICKS[pick]}`;
        txt(label, W / 2, hb.y - 12, 12, '#ffffff', 'center', 'JetBrains Mono, monospace', 700);
      }
      // objetos sueltos (minerales, palos, picos)
      if (!creative && art){
        const items = [STICK, COALI, IRONI, GOLDI, AMBERI].filter(id => inv[id] > 0);
        if (sword) items.unshift('sword' + sword); if (pick) items.unshift('pick' + pick);
        for (const id of [INGI, INGG, MEAT, ROAST, APPLE]) if (inv[id] > 0) items.push(id);
        const s = 26, y0 = coarse ? 100 : 76;
        items.forEach((id, i) => { const x = 12 + i * (s + 6); c.fillStyle = 'rgba(10,14,20,.6)'; c.fillRect(x, y0, s, s); c.imageSmoothingEnabled = false; c.drawImage(art.icons[id], x + 3, y0 + 3, s - 6, s - 6); c.imageSmoothingEnabled = true; if (typeof id === 'number') txt(String(inv[id]), x + s - 2, y0 + s - 5, 10, '#fff', 'right', 'JetBrains Mono, monospace', 700); });
      }
      if (showMap && R.mapCv){
        const m = coarse ? 84 : 128, mx = W - m - 12, my = coarse ? 132 : 12;
        c.fillStyle = 'rgba(10,14,20,.66)'; c.fillRect(mx - 3, my - 3, m + 6, m + 6);
        c.imageSmoothingEnabled = false; c.drawImage(R.mapCv, mx, my, m, m); c.imageSmoothingEnabled = true;
        const px = mx + P.x / S * m, pz = my + P.z / S * m, a = -yaw;
        c.save(); c.translate(px, pz); c.rotate(a); c.fillStyle = '#ffffff'; c.strokeStyle = '#000'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -6); c.lineTo(4, 4); c.lineTo(0, 2); c.lineTo(-4, 4); c.closePath(); c.fill(); c.stroke(); c.restore();
        for (const mo of mobs) if (mo.type !== 'lanudo' && !mo.dead){ c.fillStyle = mo.type === 'rocon' ? '#ff8a1a' : mo.type === 'jabali' ? '#c98a5a' : '#b070ff'; c.fillRect(mx + mo.x / S * m - 1.5, my + mo.z / S * m - 1.5, 3, 3); }
        txt('N', mx + m / 2, my + 8, 9, '#ffffff', 'center', 'JetBrains Mono, monospace', 700);
      }
      if (mineT && mineT.p > 0){ c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(W / 2 - 30, H / 2 + 16, 60, 5); c.fillStyle = '#ffd77a'; c.fillRect(W / 2 - 30, H / 2 + 16, 60 * Math.min(1, mineT.p), 5); }
      if (!coarse && !locked && !lockFailed && !paused){ c.fillStyle = 'rgba(10,14,20,.75)'; rrect(W / 2 - 160, H / 2 + 34, 320, 30, 15); c.fill(); txt('Haz clic para mirar con el ratón (Esc lo suelta)', W / 2, H / 2 + 49, 12, '#ffffff'); }
      if (banner.l > 0){
        const a = Math.min(1, banner.l * 1.5), y = H * .28;
        c.globalAlpha = a; c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, y - 26, W, banner.s ? 64 : 42);
        txt(banner.t, W / 2, y, Math.max(18, Math.min(30, W / 22)), '#ffffff', 'center', 'Chakra Petch, sans-serif', 700);
        if (banner.s){ c.font = '500 12px JetBrains Mono, monospace'; const mw = c.measureText(banner.s).width; txt(banner.s, W / 2, y + 26, mw > W - 24 ? Math.max(8, 12 * (W - 24) / mw) : 12, '#e8eef4'); }
        c.globalAlpha = 1;
      }
    },
    destroy(){
      gone = true;
      stage && stage.removeEventListener('pointerdown', onDownCap, true);
      if (cv2){ cv2.removeEventListener('contextmenu', onCtx); cv2.removeEventListener('wheel', onWheel); }
      document.removeEventListener('mousemove', onMove); document.removeEventListener('pointerlockchange', onLock); document.removeEventListener('pointerlockerror', onLockErr);
      document.removeEventListener('keydown', onKD, true); document.removeEventListener('keyup', onKU, true);
      if (!wipe) saveGame();
      if (document.pointerLockElement) try { document.exitPointerLock(); } catch(e){}
      R && R.hide();
    }
  };

  function hotbarRect(){
    const n = Math.max(1, hotbar().length), W = api.W, H = api.H;
    const s = coarse ? Math.min(40, (W - 24) / 9 - 4) : 46, w = n * (s + 4) - 4;
    return {x: W / 2 - w / 2, y: H - s - 12, s, w};
  }
  function drum(c, x, y, f){
    const shape = () => { c.beginPath(); c.arc(x + 9, y + 5, 5, 0, TAU); c.moveTo(x + 6, y + 8); c.lineTo(x + 2, y + 12); c.lineTo(x + 4, y + 14); c.lineTo(x + 8, y + 10); c.closePath(); };
    shape(); c.fillStyle = 'rgba(0,0,0,.55)'; c.fill();
    if (f > 0){ c.save(); c.beginPath(); c.rect(x, y, 14 * f, 15); c.clip(); shape(); c.fillStyle = '#c47a3a'; c.fill(); c.fillStyle = '#f2efe5'; c.fillRect(x + 2, y + 11, 3, 3); c.restore(); }
    shape(); c.strokeStyle = '#2a1408'; c.lineWidth = 1.3; c.stroke();
  }
  function heart(c, x, y, f){
    const shape = () => { c.beginPath(); c.moveTo(x + 7, y + 13); c.lineTo(x, y + 6); c.lineTo(x, y + 3); c.lineTo(x + 3, y); c.lineTo(x + 5, y); c.lineTo(x + 7, y + 2); c.lineTo(x + 9, y); c.lineTo(x + 11, y); c.lineTo(x + 14, y + 3); c.lineTo(x + 14, y + 6); c.closePath(); };
    shape(); c.fillStyle = 'rgba(0,0,0,.55)'; c.fill();
    if (f > 0){ c.save(); c.beginPath(); c.rect(x, y, 14 * f, 14); c.clip(); shape(); c.fillStyle = '#e8343a'; c.fill(); c.restore(); }
    shape(); c.strokeStyle = '#1a0a0a'; c.lineWidth = 1.5; c.stroke();
  }
};
})();
