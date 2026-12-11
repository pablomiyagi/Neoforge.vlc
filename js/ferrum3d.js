/* NEOFORGE · FERRUM 3D
   Vista Three.js de la defensa de torres. La lógica vive en js/ferrum.js;
   este archivo solo construye la escena y la anima a partir de su estado.
   Un único renderizador por página: se engancha (attach) a cada partida. */
window.NF_F3D = (() => {
  let R;
  return { get(THREE){ if (R === undefined){ try { R = make(THREE); } catch (e) { R = null; } } return R; } };

  function make(THREE){
    const stage = document.querySelector('.gm-stage'), cv2 = document.getElementById('gm-cv');
    if (!stage || !cv2) return null;
    const canvas = document.createElement('canvas');
    canvas.className = 'fe3d'; canvas.setAttribute('aria-hidden', 'true');
    let renderer;
    try { renderer = new THREE.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance'}); } catch (e) { return null; }
    if (!renderer.getContext()) return null;
    stage.insertBefore(canvas, stage.firstChild);
    const coarse = matchMedia('(pointer: coarse)').matches;
    renderer.setPixelRatio(Math.min(coarse ? 1.5 : 2, devicePixelRatio || 1));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, .1, 220);
    scene.background = new THREE.Color('#07090c'); scene.fog = new THREE.Fog('#07090c', 36, 95);

    /* ---------- luces ---------- */
    const hemi = new THREE.HemisphereLight('#c4d4ff', '#3a2614', .7); scene.add(hemi);
    const sun = new THREE.DirectionalLight('#ffe2b8', 1.05);
    sun.position.set(-11, 26, 13); sun.castShadow = true;
    sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
    Object.assign(sun.shadow.camera, {left:-17, right:17, top:17, bottom:-17, near:1, far:80});
    sun.shadow.bias = -.0008; sun.shadow.normalBias = .02;
    scene.add(sun, sun.target);
    const torch = new THREE.PointLight('#ff7a2a', 1.4, 10, 2); scene.add(torch);

    /* ---------- utilidades ---------- */
    const MC = {}, GC = {}, SC = {}, CC = {};
    const M = (col, o) => { const k = col + (o ? JSON.stringify(o) : ''); return MC[k] || (MC[k] = new THREE.MeshStandardMaterial(Object.assign({color:col, roughness:.82, metalness:.06, flatShading:true}, o || {}))); };
    const E = (col, i = 1, base = '#111111') => M(base, {emissive:col, emissiveIntensity:i});
    const geo = (k, f) => { if (!GC[k]){ GC[k] = f(); GC[k]._keep = 1; } return GC[k]; };
    const col = c => CC[c] || (CC[c] = new THREE.Color(c));
    const mesh = (g, m, x = 0, y = 0, z = 0, sh = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = sh; o.receiveShadow = true; return o; };
    const rot = (o, a, v) => { o.rotation[a] = v; return o; };
    const box = (w, h, d) => geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
    const cyl = (a, b, h, s = 8) => geo(`c${a},${b},${h},${s}`, () => new THREE.CylinderGeometry(a, b, h, s));
    const cone = (r, h, s = 8) => geo(`k${r},${h},${s}`, () => new THREE.ConeGeometry(r, h, s));
    const sph = (r, a = 10, b = 8) => geo(`s${r},${a},${b}`, () => new THREE.SphereGeometry(r, a, b));
    const oct = r => geo('o' + r, () => new THREE.OctahedronGeometry(r));
    const ico = r => geo('i' + r, () => new THREE.IcosahedronGeometry(r, 0));
    const tor = (r, t, a = TAU, s = 16) => geo(`t${r},${t},${a},${s}`, () => new THREE.TorusGeometry(r, t, 5, s, a));
    const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.22, 'rgba(255,255,255,.65)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    const glow = (c, s, op = 1) => { const k = c + op; const m = SC[k] || (SC[k] = new THREE.SpriteMaterial({map:glowTex, color:c, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:op})); const sp = new THREE.Sprite(m); sp.scale.set(s, s, 1); return sp; };
    const additive = (c, op = .5) => new THREE.MeshBasicMaterial({color:c, transparent:true, opacity:op, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide});

    const world = new THREE.Group(), dyn = new THREE.Group(), fxg = new THREE.Group();
    scene.add(world, dyn, fxg);

    /* ---------- paletas 3D por mapa ---------- */
    const PAL = [
      {g:['#3b4a24', '#41522a'], p:['#2e2216', '#6b5236', '#7d6242'], tuft:'#6a8a3a', side:'#4a3b2c', out:'#18200f', tree:'#2f5a2a', fog:'#0a0d08'},
      {g:['#4d4536', '#544b3c'], p:['#2a2118', '#6e5a40', '#88724f'], tuft:'#7a7650', side:'#4b4237', out:'#1f1c16', tree:'#3d5a33', fog:'#0c0b09'},
      {g:['#2c4441', '#314b47'], p:['#1d2826', '#566c5f', '#6c8475'], tuft:'#4a8a78', side:'#36423f', out:'#0f1716', tree:'#29504a', fog:'#070b0b'},
      {g:['#35502c', '#3b5731'], p:['#2a2016', '#6a5238', '#806648'], tuft:'#5f9a48', side:'#3f4a3a', out:'#0f1a14', tree:'#2a5a3a', fog:'#080c0c'}
    ];

    let G = null, on = false, built = -1, N = 20, castle = null, flag = null, portals = [], flow = null, lastLives = null, castleHit = 0, groundT = null;
    const cam = {th:Math.PI / 2 - .3, ph:.82, z:1, px:0, pz:0, Th:Math.PI / 2 - .3, Ph:.82, Z:1, Px:0, Pz:0};
    const H0 = {th:Math.PI / 2 - .3, ph:.82, z:1};
    const W2 = (x, y) => [x - N / 2, y - N / 2];

    function clearGroup(g){
      for (let i = g.children.length - 1; i >= 0; i--){ const c = g.children[i]; g.remove(c); c.traverse(o => { if (o.geometry && !o.geometry._keep) o.geometry.dispose(); if (o.userData && o.userData.mats) o.userData.mats.forEach(m => m.dispose()); }); }
    }
    function seeded(s){ return () => (s = s * 16807 % 2147483647) / 2147483647; }

    function groundTexture(){
      const s = 48, P = PAL[G.mapId], cv = document.createElement('canvas'); cv.width = cv.height = N * s;
      const c = cv.getContext('2d');
      c.fillStyle = P.g[0]; c.fillRect(0, 0, N * s, N * s);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!G.block[y][x] && (x + y) % 2){ c.fillStyle = P.g[1]; c.fillRect(x * s, y * s, s, s); }
      const r = seeded(31 + G.mapId * 7);
      for (let i = 0; i < 1600; i++){ const x = r() * N * s, y = r() * N * s; c.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,255,255'},${.03 + r() * .05})`; c.fillRect(x, y, 2 + r() * 6, 2 + r() * 6); }
      for (const [x, y, k, t] of G.deco){
        if (t === 'flower'){ c.fillStyle = k > .5 ? '#e07a9a' : '#e6d06a'; c.beginPath(); c.arc(x * s, y * s, 3.5, 0, TAU); c.fill(); }
        else if (t === 'tuft'){ c.strokeStyle = P.tuft; c.lineWidth = 2; for (let j = 0; j < 4; j++){ c.beginPath(); c.moveTo(x * s + j * 3, y * s); c.lineTo(x * s + j * 3 + (j - 1.5) * 2, y * s - 6 - k * 8); c.stroke(); } }
      }
      c.lineCap = 'round'; c.lineJoin = 'round';
      [[1.06, P.p[0]], [.92, P.p[1]], [.58, P.p[2]]].forEach(([w, cl]) => { c.strokeStyle = cl; c.lineWidth = s * w; for (const Pt of G.paths){ c.beginPath(); Pt.pts.forEach(([x, y], i) => i ? c.lineTo(x * s, y * s) : c.moveTo(x * s, y * s)); c.stroke(); } });
      for (const Pt of G.paths) for (const g of Pt.seg){ const n = Math.ceil(g.l * 7); for (let i = 0; i < n; i++){ const k = i / n; c.fillStyle = `rgba(20,12,6,${.25 + r() * .3})`; c.beginPath(); c.arc((g.x1 + (g.x2 - g.x1) * k + (r() - .5) * .7) * s, (g.y1 + (g.y2 - g.y1) * k + (r() - .5) * .7) * s, 1.5 + r() * 3, 0, TAU); c.fill(); } }
      c.strokeStyle = 'rgba(255,255,255,.045)'; c.lineWidth = 1;
      for (let i = 0; i <= N; i++){ c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s, N * s); c.stroke(); c.beginPath(); c.moveTo(0, i * s); c.lineTo(N * s, i * s); c.stroke(); }
      const t = new THREE.CanvasTexture(cv); t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t;
    }

    function mkCastle(C){
      const g = new THREE.Group(), w = C.w, h = C.h, st = M('#7a6450'), dk = M('#4e3d2e'), rf = M('#b8461c');
      g.add(mesh(box(w - .3, 1.25, h - .3), st, 0, .62, 0));
      g.add(mesh(box(w - .1, .14, h - .1), dk, 0, 1.28, 0));
      const cr = box(.16, .2, .16), bx = (w - .2) / 2, bz = (h - .2) / 2;
      for (let x = -bx; x <= bx + .01; x += .34){ g.add(mesh(cr, st, x, 1.45, -bz)); g.add(mesh(cr, st, x, 1.45, bz)); }
      for (let z = -bz + .34; z < bz - .1; z += .34){ g.add(mesh(cr, st, -bx, 1.45, z)); g.add(mesh(cr, st, bx, 1.45, z)); }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]){ const x = sx * (w / 2 - .18), z = sz * (h / 2 - .18); g.add(mesh(cyl(.28, .32, 2, 8), st, x, 1, z)); g.add(mesh(cone(.38, .6, 8), rf, x, 2.3, z)); g.add(mesh(box(.08, .14, .02), E('#ffae2b', 1.2), x + .0, 1.5, z + sz * .29, false)); }
      const kw = Math.min(w, h) * .55, kd = Math.max(w, h) > 3 ? kw * 1.4 : kw;
      g.add(mesh(box(kw, 1.1, kd), st, 0, 1.9, 0));
      g.add(rot(mesh(cone(kw * .85, .9, 4), rf, 0, 2.9, 0), 'y', Math.PI / 4));
      for (const sz of [-1, 1]) g.add(mesh(box(.12, .22, .03), E('#ffae2b', 1.3), 0, 2, sz * (kd / 2 + .01), false));
      g.add(mesh(cyl(.025, .025, 1.3, 5), M('#2a2a2a'), 0, 3.6, 0));
      flag = new THREE.Mesh(geo('flag', () => new THREE.PlaneGeometry(.7, .4, 6, 1).translate(.35, 0, 0)), M('#ff5a1f', {side:THREE.DoubleSide, emissive:'#ff5a1f', emissiveIntensity:.35}));
      flag.position.set(0, 4.05, 0); flag.castShadow = true; g.add(flag);
      return g;
    }
    function mkPortal(){
      const g = new THREE.Group();
      g.add(mesh(tor(.62, .1, TAU, 24), M('#2a1a10', {emissive:'#ff5a1f', emissiveIntensity:.9}), 0, .7, 0));
      const d = new THREE.Mesh(geo('pd', () => new THREE.CircleGeometry(.54, 24)), additive('#ff5a1f', .35)); d.position.y = .7; g.add(d);
      for (const s of [-1, 1]) g.add(mesh(box(.2, .5, .2), M('#3a3028'), s * .62, .25, 0));
      const gl = glow('#ff6a2a', 2.6, .8); gl.position.y = .7; g.add(gl);
      g.userData.spin = d; return g;
    }

    function buildWorld(){
      clearGroup(world); clearGroup(dyn); portals = []; if (groundT){ groundT.dispose(); groundT = null; }
      N = G.N; built = G.mapId; const P = PAL[G.mapId], Mp = G.map;
      scene.fog.color.set(P.fog); scene.background.set(P.fog);
      groundT = groundTexture();
      const top = new THREE.MeshStandardMaterial({map:groundT, roughness:.95, metalness:0});
      const side = M(P.side), plat = new THREE.Mesh(box(N, 1.4, N), [side, side, top, side, side, side]);
      plat.position.y = -.7; plat.receiveShadow = true; world.add(plat);
      world.add(mesh(box(N + 1.4, 1, N + 1.4), M('#2b241d'), 0, -1.3, 0, false));
      const out = mesh(geo('out', () => new THREE.PlaneGeometry(220, 220)), M(P.out), 0, -1.6, 0, false); out.rotation.x = -Math.PI / 2; world.add(out);
      const r = seeded(101 + G.mapId * 17), starts = G.paths.map(p => p.pts[0]);
      const tr = [], rk = [];
      for (let i = 0; i < 900 && tr.length < 190; i++){
        const a = r() * TAU, d = N * .72 + r() * 16, x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (Math.abs(x) < N / 2 + 1.2 && Math.abs(z) < N / 2 + 1.2) continue;
        if (starts.some(([sx, sy]) => { const [wx, wz] = W2(sx, sy); return Math.hypot(wx - x, wz - z) < 3.2; })) continue;
        (r() < .8 ? tr : rk).push([x, z, .7 + r() * .8, r() * TAU]);
      }
      const dm = new THREE.Object3D();
      const inst = (g, m, list, f) => { const im = new THREE.InstancedMesh(g, m, list.length); list.forEach((p, i) => { f(dm, p); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); }); im.castShadow = true; im.receiveShadow = true; world.add(im); };
      inst(cyl(.1, .14, .7, 5), M('#4a3423'), tr, (o, [x, z, s]) => { o.position.set(x, -1.6 + .35 * s, z); o.scale.setScalar(s); o.rotation.set(0, 0, 0); });
      inst(cone(.7, 1.5, 6), M(P.tree), tr, (o, [x, z, s, a]) => { o.position.set(x, -1.6 + 1.3 * s, z); o.scale.setScalar(s); o.rotation.set(0, a, 0); });
      inst(cone(.5, 1.1, 6), M(P.tree), tr, (o, [x, z, s, a]) => { o.position.set(x, -1.6 + 2 * s, z); o.scale.setScalar(s); o.rotation.set(0, a, 0); });
      inst(geo('dd', () => new THREE.DodecahedronGeometry(.5, 0)), M('#4b4540'), rk, (o, [x, z, s, a]) => { o.position.set(x, -1.6 + .15 * s, z); o.scale.set(s * 1.2, s * .7, s); o.rotation.set(a, a * 2, 0); });
      const mts = []; for (let i = 0; i < 14; i++){ const a = i / 14 * TAU + r() * .3, d = 62 + r() * 18; mts.push([Math.cos(a) * d, Math.sin(a) * d, 10 + r() * 14, a]); }
      inst(cone(1, 1, 5), M('#1a1d22'), mts, (o, [x, z, h, a]) => { o.position.set(x, -1.6 + h / 2, z); o.scale.set(h * .9, h, h * .9); o.rotation.set(0, a, 0); });
      const st = G.deco.filter(d => d[3] === 'stone');
      if (st.length) inst(geo('ds', () => new THREE.DodecahedronGeometry(.12, 0)), M('#6a625a'), st, (o, [x, y, k]) => { const [wx, wz] = W2(x, y); o.position.set(wx, .03, wz); o.scale.set(1 + k, .6, 1 + k * .6); o.rotation.set(0, k * 6, 0); });
      for (const Pt of G.paths){
        const [x0, y0] = Pt.pts[0], [x1, y1] = Pt.pts[1], L = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / L, dy = (y1 - y0) / L;
        const [wx, wz] = W2(x0 - dx * .6, y0 - dy * .6), br = mesh(box(Math.abs(dx) > .5 ? 2.4 : 1.1, .3, Math.abs(dx) > .5 ? 1.1 : 2.4), M('#5a4630'), wx, -.15, wz);
        world.add(br);
        const p = mkPortal(), [px, pz] = W2(x0, y0); p.position.set(px, 0, pz); p.rotation.y = Math.atan2(dx, dy); world.add(p); portals.push(p);
      }
      castle = mkCastle(Mp.castle); const [cx, cz] = W2(G.castleC[0], G.castleC[1]); castle.position.set(cx, 0, cz); world.add(castle);
      torch.position.set(cx, 3.2, cz);
      const fl = new THREE.BufferGeometry(), n = G.paths.length * 40; fl.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      flow = new THREE.Points(fl, new THREE.PointsMaterial({color:'#ff8a3d', size:.16, map:glowTex, transparent:true, opacity:.55, depthWrite:false, blending:THREE.AdditiveBlending}));
      world.add(flow);
      lastLives = null;
    }

    /* ---------- torres ---------- */
    const ghostOk = new THREE.MeshStandardMaterial({color:'#41f59b', emissive:'#41f59b', emissiveIntensity:.4, transparent:true, opacity:.42, depthWrite:false});
    const ghostNo = new THREE.MeshStandardMaterial({color:'#ff5a1f', emissive:'#ff5a1f', emissiveIntensity:.4, transparent:true, opacity:.42, depthWrite:false});
    function mkTower(k, gm){
      const P = (c, o) => gm || M(c, o), Em = (c, i) => gm || E(c, i);
      const g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), U = {body, head, top:1, k};
      g.add(mesh(box(.88, .2, .88), P('#4b3d33'), 0, .1, 0)); g.add(mesh(box(.8, .05, .8), P('#665446'), 0, .22, 0));
      g.add(body, head);
      if (k === 'arq'){
        body.add(mesh(cyl(.26, .33, 1, 6), P('#7a5a3c'), 0, .74, 0)); body.add(mesh(box(.68, .08, .68), P('#5e4636'), 0, 1.27, 0));
        for (const [x, z] of [[-.29, -.29], [.29, -.29], [-.29, .29], [.29, .29]]) body.add(mesh(box(.05, .5, .05), P('#5e4636'), x, 1.53, z));
        body.add(rot(mesh(cone(.55, .45, 4), P('#5f9a46'), 0, 2, 0), 'y', Math.PI / 4));
        U.top = 1.31; head.add(mesh(cyl(.07, .09, .22, 6), P('#3f5a2b'), 0, .11, 0)); head.add(mesh(sph(.07, 6, 5), P('#e0b98a'), 0, .27, 0));
        head.add(mesh(geo('bow', () => new THREE.TorusGeometry(.17, .014, 4, 10, 2.4).rotateZ(-1.2)), P('#e8d5b0'), -.05, .16, 0));
      }
      if (k === 'can'){
        body.add(mesh(cyl(.36, .42, .5, 8), P('#6d655c'), 0, .47, 0)); body.add(mesh(cyl(.4, .4, .06, 8), P('#55504a'), 0, .7, 0));
        U.top = .72; head.add(mesh(geo('dome', () => new THREE.SphereGeometry(.27, 10, 6, 0, TAU, 0, Math.PI / 2)), P('#aab6c2', {metalness:.5, roughness:.45}), 0, 0, 0));
        const br = new THREE.Group(); br.position.set(0, .12, 0); br.add(mesh(geo('barrel', () => new THREE.CylinderGeometry(.075, .095, .62, 8).rotateZ(-Math.PI / 2).translate(.3, 0, 0)), P('#2b3138', {metalness:.6, roughness:.4})));
        br.add(mesh(geo('muz', () => new THREE.TorusGeometry(.085, .025, 5, 10).rotateY(Math.PI / 2).translate(.6, 0, 0)), P('#1a1e22')));
        head.add(br); U.recoil = br;
        if (!gm){ const fl = glow('#ffb84a', 1, 1); fl.position.set(.75, .12, 0); fl.visible = false; head.add(fl); U.flash = fl; }
      }
      if (k === 'mor'){
        body.add(mesh(cyl(.42, .46, .32, 10), P('#4b4038'), 0, .38, 0)); body.add(rot(mesh(tor(.42, .04, TAU, 12), P('#6e6152'), 0, .54, 0), 'x', Math.PI / 2));
        U.top = .54; const tb = mesh(cyl(.16, .21, .52, 10), P('#c9914a', {metalness:.45, roughness:.5}), 0, 0, 0); tb.geometry = geo('mtube', () => new THREE.CylinderGeometry(.16, .21, .52, 10).translate(0, .26, 0)); tb.rotation.z = -.55; head.add(tb); U.recoil = tb;
        head.add(mesh(box(.5, .12, .14), P('#3b3028'), 0, .06, 0));
      }
      if (k === 'mag'){
        body.add(mesh(cyl(.17, .3, 1.35, 6), P('#3b2a55'), 0, .9, 0)); body.add(mesh(cyl(.22, .22, .06, 6), P('#5a4280'), 0, 1.58, 0));
        for (let i = 0; i < 3; i++){ const a = i / 3 * TAU; body.add(mesh(cone(.05, .3, 4), P('#5a4280'), Math.cos(a) * .18, 1.74, Math.sin(a) * .18)); }
        U.top = 1.62; const orb = mesh(oct(.15), Em('#c08bff', 1.3), 0, .4, 0); head.add(orb); U.orb = orb;
        const ring = mesh(tor(.27, .018, TAU, 20), Em('#d8b8ff', 1), 0, .4, 0, false); ring.rotation.x = Math.PI / 2; head.add(ring); U.ring = ring;
        if (!gm){ const gl = glow('#b07bff', 1.3, .85); gl.position.y = .4; head.add(gl); U.gl = gl; }
      }
      if (k === 'bal'){
        body.add(mesh(box(.62, .38, .62), P('#6b5340'), 0, .41, 0)); body.add(mesh(box(.66, .05, .66), P('#4e3a2a'), 0, .62, 0));
        U.top = .64; head.add(mesh(cyl(.08, .1, .14, 6), P('#3b2c20'), 0, .07, 0));
        head.add(mesh(box(.82, .08, .13), P('#8a6a48'), .05, .18, 0));
        const arm = mesh(geo('barm', () => new THREE.TorusGeometry(.34, .03, 4, 12, 2.2).rotateZ(-1.1).rotateX(Math.PI / 2)), P('#5fd4ff', {metalness:.4}), .08, .2, 0); head.add(arm);
        const bolt = mesh(geo('bbolt', () => new THREE.CylinderGeometry(.022, .022, .62, 5).rotateZ(-Math.PI / 2).translate(.15, 0, 0)), Em('#5fd4ff', 1.1), 0, .25, 0, false); head.add(bolt); U.bolt = bolt;
      }
      if (k === 'min'){
        body.add(mesh(box(.72, .42, .72), P('#5a4a3a'), 0, .43, 0)); body.add(rot(mesh(cone(.62, .42, 4), P('#7a5230'), 0, .85, 0), 'y', Math.PI / 4));
        body.add(mesh(box(.3, .28, .05), P('#140c05'), 0, .37, .36)); body.add(mesh(box(.38, .05, .07), P('#8a6a48'), 0, .53, .37));
        U.top = .95; for (let i = 0; i < 3; i++){ const n = mesh(oct(.075), Em('#ffd23a', 1.2), Math.cos(i / 3 * TAU) * .2, .2, Math.sin(i / 3 * TAU) * .2, false); head.add(n); }
        U.spin = 1;
      }
      if (k === 'lla'){
        body.add(mesh(cyl(.3, .37, .55, 8), P('#3a3f46', {metalness:.5, roughness:.5}), 0, .5, 0));
        body.add(rot(mesh(tor(.33, .035, TAU, 14), Em('#ff7a2a', 1.1), 0, .56, 0, false), 'x', Math.PI / 2));
        U.top = .78; head.add(mesh(sph(.2, 10, 7), P('#59616b', {metalness:.55, roughness:.4}), 0, .12, 0));
        head.add(mesh(geo('noz', () => new THREE.CylinderGeometry(.05, .08, .46, 8).rotateZ(-Math.PI / 2).translate(.3, 0, 0)), P('#2b2f35', {metalness:.6}), 0, .14, 0));
        for (const z of [-.13, .13]) head.add(rot(mesh(cyl(.06, .06, .3, 6), P('#b8461c'), -.12, .14, z), 'x', 0));
        if (!gm){ const fl = glow('#ff8a3d', .5, 1); fl.position.set(.58, .14, 0); head.add(fl); U.flash = fl; }
      }
      if (!gm){
        const sel = new THREE.Group(); U.pips = sel; g.add(sel);
        const sp = mesh(oct(.09), E('#41f59b', 1.5), 0, 0, 0, false); sp.visible = false; g.add(sp); U.sp = sp;
        const stars = new THREE.Group(); for (let i = 0; i < 3; i++){ const s = mesh(geo('tet', () => new THREE.TetrahedronGeometry(.06)), E('#ffd23a', 1.5), Math.cos(i / 3 * TAU) * .25, 0, Math.sin(i / 3 * TAU) * .25, false); stars.add(s); } stars.visible = false; g.add(stars); U.stars = stars;
        const rg = new THREE.Mesh(geo('rrg', () => new THREE.RingGeometry(.5, .6, 28).rotateX(-Math.PI / 2)), additive('#ff7a2a', .6)); rg.position.y = .03; rg.visible = false; g.add(rg); U.rage = rg;
      }
      g.userData = U; return g;
    }
    function setPips(m, t){
      const U = m.userData; if (U.lv === t.lvl) return; U.lv = t.lvl;
      clearGroup(U.pips);
      const n = t.lvl - 1;
      for (let i = 0; i < n; i++){ const a = i / Math.max(1, n) * TAU + Math.PI / 4; U.pips.add(mesh(box(.07, .07, .07), E('#ffd23a', 1), Math.cos(a) * .38, .27, Math.sin(a) * .38, false)); }
      if (t.lvl >= G.MAXL){ const c = mesh(tor(.3, .035, TAU, 18), E('#ffd23a', 1.4), 0, 0, 0, false); c.rotation.x = Math.PI / 2; c.userData.crown = 1; U.pips.add(c); U.crown = c; } else U.crown = null;
    }

    /* ---------- enemigos ---------- */
    function mkFoe(e){
      const Et = G.ET[e.k], g = new THREE.Group(), inner = new THREE.Group(), mats = [], U = {inner, mats, legs:[]};
      const own = (c, o) => { const m = M(c, o).clone(); mats.push(m); return m; };
      const skin = own(Et.col), dark = own('#2a2f36'), eye = E(Et.boss ? '#ffd23a' : '#ff5a1f', 1.6);
      g.add(inner);
      const human = () => {
        inner.add(mesh(cyl(.17, .22, .38, 8), skin, 0, .36, 0)); inner.add(mesh(sph(.15, 10, 8), skin, 0, .64, 0));
        for (const z of [-.055, .055]) inner.add(mesh(box(.05, .035, .035), eye, .13, .66, z, false));
        for (const z of [-.09, .09]){ const L = new THREE.Group(); L.position.set(0, .2, z); L.add(mesh(box(.09, .2, .09), dark, 0, -.1, 0)); inner.add(L); U.legs.push(L); }
      };
      switch (e.k){
        case 'sol': human(); inner.add(mesh(cyl(.02, .02, .5, 4), M('#9a9a9a'), .05, .5, .2)); break;
        case 'cor': human(); inner.rotation.z = -.22; inner.add(mesh(box(.04, .06, .3), M('#ff5a1f'), -.08, .52, 0)); break;
        case 'esc': human(); inner.add(mesh(geo('helm', () => new THREE.SphereGeometry(.165, 10, 6, 0, TAU, 0, Math.PI / 2)), M('#6b7d96', {metalness:.5}), 0, .66, 0));
          { const sh = mesh(box(.05, .38, .32), own('#9fb6d6', {metalness:.6, roughness:.35, transparent:true}), .25, .38, 0); inner.add(sh); U.shield = sh; } break;
        case 'san': inner.add(mesh(cyl(.08, .26, .5, 8), skin, 0, .3, 0)); inner.add(mesh(sph(.14, 10, 8), skin, 0, .62, 0));
          inner.add(mesh(box(.03, .2, .06), E('#ffffff', 1), .2, .32, 0, false)); inner.add(mesh(box(.03, .06, .2), E('#ffffff', 1), .2, .36, 0, false));
          { const h = mesh(tor(.13, .015, TAU, 14), E('#41f59b', 1.5), 0, .86, 0, false); h.rotation.x = Math.PI / 2; inner.add(h); } break;
        case 'vol': inner.add(mesh(sph(.14, 8, 6), own('#5a2a72'), 0, 0, 0));
          for (const z of [-.05, .05]) inner.add(mesh(box(.04, .03, .03), eye, .12, .03, z, false));
          for (const s of [-1, 1]){ const w = new THREE.Group(); w.position.z = s * .08; const wg = geo('wing' + s, () => { const sh = new THREE.Shape(); sh.moveTo(-.1, 0); sh.lineTo(.12, 0); sh.lineTo(-.02, .5); sh.lineTo(-.18, .35); const g2 = new THREE.ShapeGeometry(sh); g2.rotateX(s * Math.PI / 2); return g2; });
            w.add(mesh(wg, own('#8a44aa', {side:THREE.DoubleSide}), 0, 0, 0)); inner.add(w); U.legs.push(w); U.wings = 1; }
          break;
        case 'gol': inner.add(mesh(box(.5, .46, .44), skin, 0, .44, 0)); inner.add(mesh(box(.22, .18, .2), skin, .1, .76, 0));
          for (const z of [-.05, .05]) inner.add(mesh(box(.04, .04, .04), eye, .22, .78, z, false));
          for (const [y, z] of [[.55, -.12], [.55, .12], [.33, -.12], [.33, .12]]) inner.add(mesh(box(.04, .06, .06), dark, .26, y, z));
          for (const z of [-.31, .31]) inner.add(mesh(box(.14, .42, .14), skin, .02, .4, z));
          for (const z of [-.12, .12]){ const L = new THREE.Group(); L.position.set(0, .22, z); L.add(mesh(box(.16, .22, .16), dark, 0, -.11, 0)); inner.add(L); U.legs.push(L); }
          break;
        case 'div': case 'mini': { const b = mesh(ico(.28), skin, 0, .34, 0); inner.add(b); U.rot = b; const c = mesh(ico(.14), E('#e0c4ff', 1.2), 0, .34, 0, false); inner.add(c);
          for (const z of [-.06, .06]) inner.add(mesh(box(.04, .04, .04), eye, .26, .38, z, false)); break; }
        case 'top': inner.add(mesh(geo('mole', () => new THREE.SphereGeometry(.26, 10, 8).scale(1.25, .8, 1)), skin, 0, .22, 0));
          { const d = mesh(geo('drill', () => new THREE.ConeGeometry(.11, .32, 8).rotateZ(-Math.PI / 2)), M('#9aa3ad', {metalness:.7, roughness:.3}), .45, .22, 0); inner.add(d); U.drill = d; }
          for (const z of [-.07, .07]) inner.add(mesh(box(.03, .03, .03), eye, .28, .3, z, false));
          { const mound = mesh(geo('mound', () => new THREE.SphereGeometry(.32, 10, 5, 0, TAU, 0, Math.PI / 2).scale(1.2, .5, 1)), M('#4a3826'), 0, 0, 0); mound.visible = false; g.add(mound); U.mound = mound; }
          break;
        case 'bru': inner.add(mesh(cone(.24, .55, 8), skin, 0, .3, 0)); inner.add(mesh(sph(.13, 10, 8), own('#d8c8a8'), 0, .62, 0)); inner.add(mesh(cone(.16, .32, 8), own('#284a7a'), 0, .84, 0));
          for (const z of [-.05, .05]) inner.add(mesh(box(.04, .03, .03), E('#5fd4ff', 1.8), .12, .64, z, false));
          inner.add(mesh(cyl(.015, .015, .7, 4), M('#5a3a22'), .18, .4, .18)); { const orb = mesh(sph(.07, 8, 6), E('#5fd4ff', 2), .18, .78, .18, false); inner.add(orb); U.rot = orb; } break;
        case 'ari': inner.add(mesh(box(.7, .3, .42), skin, 0, .3, 0)); inner.add(mesh(box(.26, .26, .3), M('#4a4f58', {metalness:.6, roughness:.4}), .44, .34, 0));
          inner.add(mesh(geo('arih', () => new THREE.ConeGeometry(.12, .2, 6).rotateZ(-Math.PI / 2)), M('#9aa3ad', {metalness:.7}), .62, .34, 0)); inner.add(mesh(box(.5, .08, .46), own('#5a3a22'), 0, .5, 0));
          for (const z of [-.06, .06]) inner.add(mesh(box(.03, .03, .03), eye, .58, .42, z, false));
          for (const [x, z] of [[-.22, -.22], [.22, -.22], [-.22, .22], [.22, .22]]){ const L = new THREE.Group(); L.position.set(x, .16, z); L.add(mesh(geo('ariw', () => new THREE.CylinderGeometry(.09, .09, .06, 10).rotateX(Math.PI / 2)), dark, 0, 0, 0)); inner.add(L); } break;
        case 'dra': { inner.add(mesh(geo('drb', () => new THREE.SphereGeometry(.3, 12, 8).scale(1.5, .8, .9)), skin, 0, 0, 0)); inner.add(mesh(geo('drh', () => new THREE.SphereGeometry(.17, 10, 8).scale(1.4, .9, .9)), skin, .55, .12, 0));
          inner.add(mesh(geo('drsn', () => new THREE.ConeGeometry(.08, .3, 6).rotateZ(-Math.PI / 2)), own('#7a1a12'), .82, .08, 0));
          for (const z of [-.07, .07]){ inner.add(mesh(box(.05, .04, .04), E('#ffd23a', 2), .66, .2, z, false)); inner.add(mesh(geo('drhn', () => new THREE.ConeGeometry(.03, .16, 4).rotateZ(.9)), M('#e8d5b0'), .48, .3, z)); }
          inner.add(mesh(geo('drt', () => new THREE.ConeGeometry(.12, .7, 6).rotateZ(Math.PI / 2)), skin, -.7, 0, 0));
          for (let i = 0; i < 4; i++) inner.add(mesh(cone(.04, .12, 4), E('#ff7a2a', 1.2), .3 - i * .2, .24, 0, false));
          for (const sd of [-1, 1]){ const w = new THREE.Group(); w.position.z = sd * .18; const wg = geo('dwing' + sd, () => { const sh = new THREE.Shape(); sh.moveTo(-.3, 0); sh.lineTo(.25, 0); sh.lineTo(.05, .9); sh.lineTo(-.2, .7); sh.lineTo(-.5, .75); const g2 = new THREE.ShapeGeometry(sh); g2.rotateX(sd * Math.PI / 2); return g2; });
            w.add(mesh(wg, own('#8a2a1a', {side:THREE.DoubleSide}), 0, 0, 0)); inner.add(w); U.legs.push(w); U.wings = 1; }
          { const gl = glow('#ff5a1f', 2.8, .8); g.add(gl); } break; }
        case 'jef': human(); for (let i = 0; i < 5; i++){ const a = i / 5 * TAU; inner.add(mesh(cone(.035, .14, 4), E('#ffd23a', 1.2), Math.cos(a) * .1, .82, Math.sin(a) * .1, false)); }
          for (const z of [-.2, .2]) inner.add(mesh(sph(.08, 6, 5), dark, 0, .52, z));
          inner.add(mesh(box(.04, .7, .04), M('#2a2f36'), .1, .5, .26));
          { const gl = glow('#ff5a1f', 2.4, .7); gl.position.y = .3; g.add(gl); } break;
        default: human();
      }
      const s = Et.r / .3; inner.scale.setScalar(s); U.s = s; U.fly = !!Et.fly;
      g.userData = U; return g;
    }

    /* ---------- proyectiles ---------- */
    function mkShot(p){
      const g = new THREE.Group();
      if (p.k === 'arrow'){ g.add(mesh(geo('ash', () => new THREE.CylinderGeometry(.012, .012, .42, 4).rotateX(Math.PI / 2)), M(p.crit ? '#ffd23a' : '#e8d5b0'), 0, 0, 0, false)); g.add(mesh(geo('atip', () => new THREE.ConeGeometry(.03, .08, 4).rotateX(Math.PI / 2).translate(0, 0, .23)), M('#c9ced6'), 0, 0, 0, false)); if (p.crit) g.add(glow('#ffd23a', .5)); }
      if (p.k === 'ball') g.add(mesh(sph(.12, 8, 6), M('#15191e', {metalness:.6, roughness:.4})));
      if (p.k === 'shell'){ g.add(mesh(sph(.14, 8, 6), E('#ffb84a', 1.3))); g.add(glow('#ff8a3d', 1.1, .9)); }
      if (p.k === 'bal'){ g.add(mesh(geo('bsh', () => new THREE.CylinderGeometry(.03, .03, .75, 5).rotateX(Math.PI / 2)), E('#bdefff', 1.4), 0, 0, 0, false)); g.add(glow('#5fd4ff', .8)); }
      return g;
    }

    /* ---------- partículas ---------- */
    const MAXP = 2600;
    function mkPoints(size){
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3));
      const p = new THREE.Points(g, new THREE.PointsMaterial({size, map:glowTex, vertexColors:true, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}));
      p.frustumCulled = false; fxg.add(p); return p;
    }
    const PS = mkPoints(.2), PB = mkPoints(.55);
    const loc = [];
    const spark = (x, y, z, vx, vy, vz, l, c, big, gr = -6) => { if (loc.length < 900) loc.push({x, y, z, vx, vy, vz, l, L:l, c:col(c), big, gr}); };

    /* pools */
    const pool = (make) => { const a = []; return {get(i){ if (!a[i]){ a[i] = make(); fxg.add(a[i]); } a[i].visible = true; return a[i]; }, hide(n){ for (let i = n; i < a.length; i++) a[i].visible = false; }}; };
    const ringGeo = new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2); ringGeo._keep = 1;
    const discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2); discGeo._keep = 1;
    const rings = pool(() => new THREE.Mesh(ringGeo, additive('#ffae2b', .8)));
    const discs = pool(() => new THREE.Mesh(discGeo, additive('#ff5a1f', .3)));
    const bolts = pool(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3)); const l = new THREE.Line(g, new THREE.LineBasicMaterial({color:'#e2c8ff', transparent:true, blending:THREE.AdditiveBlending, depthWrite:false})); l.frustumCulled = false; return l; });
    const mets = pool(() => { const g = new THREE.Group(); g.add(mesh(ico(.45), E('#ffb060', 1.5), 0, 0, 0, false)); g.add(glow('#ff6a2a', 3.4, .95)); return g; });
    const lineRing = (c, op) => new THREE.Mesh(geo('lr', () => new THREE.RingGeometry(.975, 1, 96).rotateX(-Math.PI / 2)), additive(c, op));
    const rngR = lineRing('#36e2ff', .8), rngR2 = lineRing('#36e2ff', .5), rngD = new THREE.Mesh(discGeo, additive('#36e2ff', .06)), aimR = lineRing('#ff5a1f', .9), aimD = new THREE.Mesh(discGeo, additive('#ff5a1f', .12));
    const selR = new THREE.Mesh(geo('selr', () => new THREE.RingGeometry(.56, .66, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2)), additive('#36e2ff', .9));
    const cell = new THREE.Mesh(geo('cell', () => new THREE.PlaneGeometry(.94, .94).rotateX(-Math.PI / 2)), additive('#41f59b', .18));
    [rngR, rngR2, rngD, aimR, aimD, selR, cell].forEach(m => { m.visible = false; fxg.add(m); });
    const ghosts = {};
    let ghost = null;

    /* ---------- cámara: controles ---------- */
    const ui = document.createElement('div'); ui.className = 'fe-cam'; ui.hidden = true;
    ui.innerHTML = [['l', '⟲', 'Girar a la izquierda'], ['r', '⟳', 'Girar a la derecha'], ['in', '+', 'Acercar'], ['out', '−', 'Alejar'], ['top', '⊤', 'Vista cenital'], ['home', '⌂', 'Vista inicial']].map(([k, t, l]) => `<button type="button" data-cam="${k}" aria-label="${l}" title="${l}">${t}</button>`).join('');
    stage.appendChild(ui);
    ui.addEventListener('click', e => { const b = e.target.closest('[data-cam]'); if (!b) return; const k = b.dataset.cam;
      if (k === 'l') cam.Th -= Math.PI / 4; if (k === 'r') cam.Th += Math.PI / 4;
      if (k === 'in') cam.Z = clamp(cam.Z * .8, .38, 1.35); if (k === 'out') cam.Z = clamp(cam.Z * 1.25, .38, 1.35);
      if (k === 'top') cam.Ph = cam.Ph > .3 ? .08 : H0.ph;
      if (k === 'home'){ cam.Th = H0.th; cam.Ph = H0.ph; cam.Z = H0.z; cam.Px = cam.Pz = 0; } });
    const ptr = new Map(); let orbit = null, pinch = null, blockTap = false;
    const pan = (dx, dy) => { const s = .03 * cam.z, c = Math.cos(cam.th), sn = Math.sin(cam.th); cam.Px = clamp(cam.Px - sn * dx * s - c * dy * s, -N / 2, N / 2); cam.Pz = clamp(cam.Pz + c * dx * s - sn * dy * s, -N / 2, N / 2); };
    stage.addEventListener('pointerdown', e => {
      if (!on || e.target !== cv2) return;
      ptr.set(e.pointerId, [e.clientX, e.clientY]);
      blockTap = false;
      if (e.pointerType === 'mouse' && e.button !== 0){ orbit = {x:e.clientX, y:e.clientY, pan:e.button === 1 || e.shiftKey}; blockTap = true; }
      if (ptr.size === 2){ const [a, b] = [...ptr.values()]; pinch = {d:Math.hypot(a[0] - b[0], a[1] - b[1]), a:Math.atan2(b[1] - a[1], b[0] - a[0]), m:[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]}; blockTap = true; }
    }, true);
    stage.addEventListener('pointermove', e => {
      if (!on || !ptr.has(e.pointerId)) return;
      const prev = ptr.get(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]);
      if (orbit){ const dx = e.clientX - orbit.x, dy = e.clientY - orbit.y; orbit.x = e.clientX; orbit.y = e.clientY; if (orbit.pan) pan(dx, dy); else { cam.Th += dx * .008; cam.Ph = clamp(cam.Ph - dy * .005, .08, 1.25); } }
      if (pinch && ptr.size >= 2){ const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), an = Math.atan2(b[1] - a[1], b[0] - a[0]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        cam.Z = clamp(cam.Z * pinch.d / Math.max(20, d), .38, 1.35); let da = an - pinch.a; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU; cam.Th += da; pan(m[0] - pinch.m[0], m[1] - pinch.m[1]); pinch = {d, a:an, m}; }
      void prev;
    }, true);
    const up = e => { ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null; if (!ptr.size) orbit = null; };
    stage.addEventListener('pointerup', up, true); stage.addEventListener('pointercancel', up, true);
    cv2.addEventListener('contextmenu', e => { if (on) e.preventDefault(); });
    cv2.addEventListener('wheel', e => { if (!on) return; e.preventDefault(); cam.Z = clamp(cam.Z * (e.deltaY > 0 ? 1.1 : .9), .38, 1.35); }, {passive:false});

    /* ---------- proyección y selección ---------- */
    const ray = new THREE.Raycaster(), v3 = new THREE.Vector3();
    let SW = 1, SH = 1;
    function proj(x, h, y){ v3.set(x - N / 2, h, y - N / 2).project(camera); if (v3.z > 1) return null; return [(v3.x + 1) / 2 * SW, (1 - v3.y) / 2 * SH]; }
    function pick(x, y){
      ray.setFromCamera({x:x / SW * 2 - 1, y:-(y / SH) * 2 + 1}, camera);
      const hits = ray.intersectObjects(G.towers.map(t => t._m).filter(Boolean), true);
      if (hits.length){ let o = hits[0].object; while (o && !o.userData.t) o = o.parent; if (o) return [o.userData.t.x + .5, o.userData.t.y + .5]; }
      const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -1e-4) return null;
      const t = -o.y / d.y; return [o.x + d.x * t + N / 2, o.z + d.z * t + N / 2];
    }

    /* ---------- bucle de render ---------- */
    let lastPhase = '', frame = 0, lastT = performance.now();
    function placeCam(dt){
      const vr = G.view(); SW = canvas.clientWidth || 1; SH = canvas.clientHeight || 1;
      const dpr = renderer.getPixelRatio(), cw = Math.round(SW * dpr), ch = Math.round(SH * dpr);
      if (canvas.width !== cw || canvas.height !== ch) renderer.setSize(SW, SH, false);
      const k = 1 - Math.pow(.0015, dt);
      if (G.phase !== 'play') cam.Th += dt * .07;
      if (G.phase === 'play' && lastPhase !== 'play'){ const d = Math.atan2(Math.sin(H0.th - cam.th), Math.cos(H0.th - cam.th)); cam.Th = cam.th + d; cam.Ph = H0.ph; }
      lastPhase = G.phase;
      const keys = G.keys; if (keys && G.phase === 'play'){ if (keys.l) cam.Th -= dt * 1.6; if (keys.r) cam.Th += dt * 1.6; if (keys.u) cam.Z = clamp(cam.Z - dt * .8, .38, 1.35); if (keys.d) cam.Z = clamp(cam.Z + dt * .8, .38, 1.35); }
      cam.th += (cam.Th - cam.th) * k; cam.ph += (cam.Ph - cam.ph) * k; cam.z += (cam.Z - cam.z) * k; cam.px += (cam.Px - cam.px) * k; cam.pz += (cam.Pz - cam.pz) * k;
      camera.aspect = SW / SH;
      camera.setViewOffset(SW, SH, SW / 2 - (vr.x + vr.w / 2), SH / 2 - (vr.y + vr.h / 2), SW, SH);
      const tf = Math.tan(camera.fov * Math.PI / 360), tv = tf * vr.h / SH, th = tf * vr.w / SH;
      const dist = N * (vr.w < vr.h * 1.05 ? .66 : .53) / Math.min(tv, th) * cam.z + 2;
      scene.fog.near = dist * .85 + 4; scene.fog.far = dist + 70;
      const sh = G.shake * .35, s = Math.sin(cam.ph);
      camera.position.set(cam.px + Math.cos(cam.th) * s * dist + rand(-sh, sh), Math.cos(cam.ph) * dist, cam.pz + Math.sin(cam.th) * s * dist + rand(-sh, sh));
      camera.lookAt(cam.px, 0, cam.pz);
      camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    }

    function render(){
      if (!on || !G) return;
      const now = performance.now(), dt = Math.min(.05, (now - lastT) / 1000), T = now / 1000; lastT = now; frame++;
      if (built !== G.mapId) buildWorld();
      placeCam(dt);
      /* ciclo de luz suave */
      const day = .5 + .5 * Math.sin(T * .045);
      sun.intensity = .55 + .6 * day; sun.color.setRGB(1, .78 + .12 * day, .55 + .25 * day);
      hemi.intensity = .5 + .3 * day;
      torch.intensity = (1.1 + (1 - day) * 1.2) * (.85 + Math.sin(T * 13) * .08 + Math.sin(T * 7.3) * .07);
      if (flag){ flag.rotation.y = Math.sin(T * 2.2) * .35; flag.scale.y = 1 + Math.sin(T * 5) * .06; }
      for (const p of portals){ p.children[0].rotation.z = T * 1.2; p.userData.spin.material.opacity = .25 + .15 * Math.sin(T * 4); if (Math.random() < dt * 8){ const a = rand(0, TAU), wp = p.position; spark(wp.x + Math.cos(a) * .3 * Math.cos(p.rotation.y), .7 + Math.sin(a) * .5, wp.z - Math.cos(a) * .3 * Math.sin(p.rotation.y), rand(-.2, .2), rand(.2, .8), rand(-.2, .2), rand(.5, 1), '#ff7a3d', false, 0); } }
      if (flow){ const a = flow.geometry.attributes.position.array; let i = 0; for (const P of G.paths){ for (let j = 0; j < 40; j++){ const d = ((T * 1.1 + j / 40 * P.len) % P.len), [x, y] = G.posAt(P, d); a[i++] = x - N / 2; a[i++] = .06; a[i++] = y - N / 2; } } flow.geometry.attributes.position.needsUpdate = true; flow.material.opacity = G.phase === 'play' ? .45 : .7; }
      if (castle){ if (lastLives !== null && G.lives < lastLives) castleHit = .5; lastLives = G.lives; castleHit = Math.max(0, castleHit - dt); castle.position.y = castleHit > 0 ? Math.sin(T * 60) * .04 : 0; }
      if (Math.random() < dt * 3 && castle) spark(castle.position.x + rand(-.4, .4), 3.3, castle.position.z + rand(-.4, .4), rand(-.1, .1), rand(.3, .7), rand(-.1, .1), rand(1, 2), '#ff8a3d', false, .2);

      /* torres */
      const sel = G.sel;
      for (const t of G.towers){
        let m = t._m; if (!m){ m = t._m = mkTower(t.k); m.userData.t = t; const [x, z] = W2(t.x + .5, t.y + .5); m.position.set(x, 0, z); dyn.add(m); for (let i = 0; i < 10; i++) spark(x + rand(-.4, .4), .1, z + rand(-.4, .4), rand(-1, 1), rand(1, 2.5), rand(-1, 1), rand(.4, .7), '#a08a70', false); }
        m.userData.seen = frame; const U = m.userData, b = 1 - Math.pow(1 - t.born, 3), lk = 1 + (t.lvl - 1) * .05;
        m.scale.set(.6 + .4 * b, b, .6 + .4 * b);
        U.body.scale.y = lk; U.head.position.y = U.top * lk;
        if (U.spin) U.head.rotation.y = T * 1.5; else U.head.rotation.y = -t.ang;
        setPips(m, t); if (U.crown){ U.crown.position.y = U.top * lk + .02; U.crown.rotation.z = T; }
        const fl = t.flash > 0;
        if (U.recoil){ if (t.k === 'can') U.recoil.position.x = fl ? -.08 : 0; else U.recoil.scale.y = fl ? .85 : 1; }
        if (U.flash){ if (t.k === 'can') U.flash.visible = fl; else U.flash.material.opacity = .6 + .4 * Math.sin(T * 20); }
        if (t.k === 'mor' && fl && !t._puff){ t._puff = 1; const p = U.head.position; for (let i = 0; i < 6; i++) spark(m.position.x + Math.cos(-t.ang) * .2, p.y + .5, m.position.z + Math.sin(-t.ang) * -.2, rand(-.3, .3), rand(.6, 1.4), rand(-.3, .3), rand(.6, 1), '#9a9a9a', true, .5); }
        if (!fl) t._puff = 0;
        if (t.k === 'can' && fl && !t._puff2){ t._puff2 = 1; const a = t.ang; for (let i = 0; i < 4; i++) spark(m.position.x + Math.cos(a) * .7, U.head.position.y + .12, m.position.z + Math.sin(a) * .7, Math.cos(a) * 1.2 + rand(-.3, .3), rand(.2, .6), Math.sin(a) * 1.2 + rand(-.3, .3), .4, '#c8c8c8', true, .3); }
        if (!fl) t._puff2 = 0;
        if (U.orb){ U.orb.position.y = .4 + Math.sin(T * 3 + t.x) * .06; U.orb.rotation.y = T * 2; U.ring.rotation.z = T * 1.5; U.ring.rotation.x = Math.PI / 2 + Math.sin(T) * .3; if (U.gl) U.gl.scale.setScalar(fl ? 1.9 : 1.3); }
        if (U.bolt) U.bolt.visible = !fl && t.cd < .6;
        U.sp.visible = G.pts(t) > 0; if (U.sp.visible){ U.sp.position.y = U.top * lk + .75 + Math.sin(T * 3) * .08; U.sp.rotation.y = T * 2; }
        U.stars.visible = t.stun > 0; if (U.stars.visible){ U.stars.position.y = U.top * lk + .55; U.stars.rotation.y = T * 5; }
        U.rage.visible = G.rage > 0 && t.k !== 'min'; if (U.rage.visible){ U.rage.scale.setScalar(1 + .15 * Math.sin(T * 8)); }
      }
      /* enemigos */
      for (const e of G.foes){
        let m = e._m; if (!m){ m = e._m = mkFoe(e); dyn.add(m); e._h = G.ET[e.k].fly ? 1.25 : 0; }
        m.userData.seen = frame; const U = m.userData, Et = G.ET[e.k];
        const [x, z] = W2(e.x, e.y);
        const th = U.fly ? 1.25 + Math.sin(T * 3 + e.ph) * .08 : 0;
        e._h = th; m.position.set(x, th, z);
        const ang = -Math.atan2(e.fy, e.fx); let da = ang - m.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); m.rotation.y += da * Math.min(1, dt * 12);
        const mv = e.stun > 0 ? 0 : 1, wk = T * (Et.sp * 9) + e.ph;
        if (U.wings) U.legs.forEach((w, i) => { w.rotation.x = (i ? -1 : 1) * Math.sin(T * 16 + e.ph) * .7; });
        else U.legs.forEach((L, i) => { L.rotation.z = mv * Math.sin(wk + i * Math.PI) * .6; });
        if (!U.fly && !U.legs.length && !U.mound) U.inner.position.y = Math.abs(Math.sin(wk)) * .05 * mv;
        if (U.rot){ U.rot.rotation.x = T * 1.3 + e.ph; U.rot.rotation.y = T; }
        if (U.drill) U.drill.rotation.x = T * 20;
        if (U.mound){ const tgt = e.under ? -.75 : 0; U.inner.position.y += (tgt - U.inner.position.y) * Math.min(1, dt * 10); U.mound.visible = e.under || U.inner.position.y < -.1; if (U.mound.visible && Math.random() < dt * 10) spark(x + rand(-.2, .2), .1, z + rand(-.2, .2), rand(-.6, .6), rand(.8, 1.6), rand(-.6, .6), .5, '#6a5038', false); }
        if (U.shield){ U.shield.visible = e.sh > 0; U.shield.material.opacity = .45 + .55 * e.sh / Math.max(1, e.shMax); }
        const hit = e.hit > 0, fz = e.stun > 0, sl = e.slow > 0, bu = e.burnT > 0;
        for (const mt of U.mats){ if (hit){ mt.emissive.set('#ffffff'); mt.emissiveIntensity = .9; } else if (fz){ mt.emissive.set('#3a8fff'); mt.emissiveIntensity = .55; } else if (bu){ mt.emissive.set('#ff5a1f'); mt.emissiveIntensity = .35 + .2 * Math.sin(T * 20); } else if (sl){ mt.emissive.set('#2a7ab0'); mt.emissiveIntensity = .4; } else if (e.mark > 0){ mt.emissive.set('#1a6a90'); mt.emissiveIntensity = .3; } else mt.emissiveIntensity = 0; }
        if (Et.boss && Math.random() < dt * 14) spark(x + rand(-.3, .3), .2, z + rand(-.3, .3), rand(-.3, .3), rand(.5, 1.2), rand(-.3, .3), .6, '#ff5a1f', true, .5);
        if (e.k === 'cor' && mv && Math.random() < dt * 12) spark(x, .08, z, rand(-.2, .2), rand(.2, .5), rand(-.2, .2), .35, '#8a7050', false);
      }
      /* proyectiles */
      for (const p of G.shots){
        let m = p._m; if (!m){ m = p._m = mkShot(p); dyn.add(m); }
        m.userData.seen = frame;
        if (p.k === 'arrow'){ const tx = p.e.x, ty = p.e.y, d = Math.hypot(tx - p.x, ty - p.y); if (p._d0 === undefined) p._d0 = Math.max(.3, d); const eh = (p.e._h || 0) + .45, h = eh + (1.5 - eh) * clamp(d / p._d0, 0, 1);
          const [x, z] = W2(p.x, p.y); m.position.set(x, h, z); const [ex, ez] = W2(tx, ty); m.lookAt(ex, eh, ez); }
        if (p.k === 'ball'){ if (p._D === undefined){ p._D = Math.max(.2, Math.hypot(p.tx - p.x, p.ty - p.y)); } const u = 1 - clamp(Math.hypot(p.tx - p.x, p.ty - p.y) / p._D, 0, 1), [x, z] = W2(p.x, p.y); m.position.set(x, .95 * (1 - u) + .15 * u + Math.sin(u * Math.PI) * (.5 + p._D * .12), z); }
        if (p.k === 'shell'){ const at = u => { const gx = p.sx + (p.tx - p.sx) * u, gy = p.sy + (p.ty - p.sy) * u, D = Math.hypot(p.tx - p.sx, p.ty - p.sy), [x, z] = W2(gx, gy); return [x, .8 * (1 - u) + Math.sin(u * Math.PI) * (2.4 + D * .35), z]; };
          const [x, y, z] = at(p.u); m.position.set(x, y, z); if (Math.random() < .6) spark(x, y, z, rand(-.1, .1), rand(0, .3), rand(-.1, .1), .45, '#9a8a7a', true, .2);
          if (!p._mk){ p._mk = 1; } }
        if (p.k === 'bal'){ const [x, z] = W2(p.x, p.y); m.position.set(x, .62, z); m.lookAt(x + p.vx, .62, z + p.vy); }
      }
      /* barrido de objetos que ya no existen */
      for (let i = dyn.children.length - 1; i >= 0; i--){ const c = dyn.children[i]; if (c.userData.seen !== frame){ dyn.remove(c); if (c.userData.mats) c.userData.mats.forEach(m => m.dispose()); } }

      /* efectos */
      let ri = 0, bi = 0, mi = 0, np = 0, nb = 0;
      const pa = PS.geometry.attributes.position.array, pc = PS.geometry.attributes.color.array, ba = PB.geometry.attributes.position.array, bc = PB.geometry.attributes.color.array;
      const put = (big, x, y, z, c, k) => { if (big){ if (nb >= MAXP) return; const j = nb++ * 3; ba[j] = x; ba[j + 1] = y; ba[j + 2] = z; bc[j] = c.r * k; bc[j + 1] = c.g * k; bc[j + 2] = c.b * k; } else { if (np >= MAXP) return; const j = np++ * 3; pa[j] = x; pa[j + 1] = y; pa[j + 2] = z; pc[j] = c.r * k; pc[j + 1] = c.g * k; pc[j + 2] = c.b * k; } };
      for (const f of G.fx){
        if (f.ring){ const r = rings.get(ri++), [x, z] = W2(f.x, f.y); r.position.set(x, .05, z); r.scale.setScalar(Math.max(.05, f.ring * (1.2 - f.l * 1.5))); r.material.color.setStyle(`rgb(${f.c || '255,174,43'})`); r.material.opacity = Math.min(1, f.l * 2.5); continue; }
        if (f.bolt){ const l = bolts.get(bi++), a = l.geometry.attributes.position.array; let n = 0;
          for (let i = 0; i < f.bolt.length - 1 && n < 22; i++){ const [x1, y1] = f.bolt[i], [x2, y2] = f.bolt[i + 1], h1 = i ? .5 : 2.05, h2 = .5; for (let s = 0; s < (i ? 2 : 3) && n < 23; s++){ const k = s / (i ? 2 : 3), jx = s ? rand(-.12, .12) : 0; a[n * 3] = x1 + (x2 - x1) * k - N / 2 + jx; a[n * 3 + 1] = h1 + (h2 - h1) * k + (s ? rand(-.1, .1) : 0); a[n * 3 + 2] = y1 + (y2 - y1) * k - N / 2 + jx; n++; } }
          const [lx, ly] = f.bolt[f.bolt.length - 1]; a[n * 3] = lx - N / 2; a[n * 3 + 1] = .5; a[n * 3 + 2] = ly - N / 2; n++;
          l.geometry.setDrawRange(0, n); l.geometry.attributes.position.needsUpdate = true; l.material.color.set(f.bc || '#e2c8ff'); l.material.opacity = Math.min(1, f.l * 6);
          for (const [x, y] of f.bolt.slice(1)) put(true, x - N / 2, .5, y - N / 2, col('#c08bff'), Math.min(1, f.l * 5)); continue; }
        if (f.met){ const k = 1 - f.l / f.L, m = mets.get(mi++), [tx, tz] = W2(f.met[0], f.met[1]); m.position.set(tx + (1 - k) * 7, .3 + (1 - k) * 16, tz - (1 - k) * 5); m.rotation.x = T * 5;
          for (let i = 0; i < 3; i++) spark(m.position.x + rand(-.2, .2), m.position.y, m.position.z + rand(-.2, .2), rand(-.3, .3), rand(0, .5), rand(-.3, .3), rand(.3, .6), i ? '#ff7a2a' : '#ffd38a', true, 0);
          aimD.visible = aimR.visible = true; aimR.position.set(tx, .06, tz); aimD.position.set(tx, .05, tz); aimR.scale.setScalar(2.2); aimD.scale.setScalar(2.2); continue; }
        if (f._a === undefined){ f._a = f.l; const sp = Math.hypot(f.vx || 0, f.vy || 0);
          if (f.streak){ f._p = [f.x, 3.2, f.y]; f._v = [0, -11, 0]; f._g = 0; }
          else if (f.fl){ f._p = [f.x, .85, f.y]; f._v = [f.vx, rand(.1, .6), f.vy]; f._g = 1.2; }
          else if (f.up){ f._p = [f.x, .4, f.y]; f._v = [rand(-.2, .2), 1.6, rand(-.2, .2)]; f._g = 0; }
          else { f._p = [f.x, .45, f.y]; const a = rand(0, TAU); f._v = [Math.cos(a) * sp * .55, Math.max(.5, -(f.vy || 0)) * .9 + .6, Math.sin(a) * sp * .55]; f._g = -8; } }
        const age = f._a - f.l, k = Math.min(1, f.l * 2.2), c = col(f.c || '#ffae2b');
        put(!!(f.fl || f.up), f._p[0] + f._v[0] * age - N / 2, Math.max(.03, f._p[1] + f._v[1] * age + .5 * f._g * age * age), f._p[2] + f._v[2] * age - N / 2, c, k);
      }
      for (let i = loc.length - 1; i >= 0; i--){ const p = loc[i]; p.l -= dt; if (p.l <= 0){ loc.splice(i, 1); continue; } p.vy += p.gr * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .02 && p.gr < 0){ p.y = .02; p.vy = 0; p.vx *= .8; p.vz *= .8; } put(p.big, p.x, p.y, p.z, p.c, Math.min(1, p.l / p.L * 1.6)); }
      let zi = 0;
      for (const zn of G.zones){ const d = discs.get(zi++), [x, z] = W2(zn.x, zn.y); d.position.set(x, .04, z); d.scale.setScalar(zn.r); d.material.opacity = .22 + .1 * Math.sin(T * 14 + x); if (Math.random() < dt * 25) spark(x + rand(-zn.r, zn.r) * .7, .1, z + rand(-zn.r, zn.r) * .7, 0, rand(.6, 1.4), 0, rand(.3, .6), Math.random() < .5 ? '#ff7a2a' : '#ffd23a', true, .6); }
      discs.hide(zi); rings.hide(ri); bolts.hide(bi); mets.hide(mi);
      PS.geometry.setDrawRange(0, np); PB.geometry.setDrawRange(0, nb);
      PS.geometry.attributes.position.needsUpdate = PS.geometry.attributes.color.needsUpdate = true;
      PB.geometry.attributes.position.needsUpdate = PB.geometry.attributes.color.needsUpdate = true;

      /* indicadores: alcance, casilla, fantasma, apuntado */
      rngR.visible = rngR2.visible = rngD.visible = selR.visible = cell.visible = false; if (!mi){ aimR.visible = aimD.visible = false; }
      if (ghost) ghost.visible = false;
      if (sel && sel._m){ const s = G.st(sel), [x, z] = W2(sel.x + .5, sel.y + .5), c = sel.k === 'min' ? '#ffd23a' : '#36e2ff';
        rngR.visible = rngD.visible = selR.visible = true; rngR.material.color.set(c); rngD.material.color.set(c); selR.material.color.set(c);
        rngR.position.set(x, .07, z); rngR.scale.setScalar(s.rng); rngD.position.set(x, .06, z); rngD.scale.setScalar(s.rng); selR.position.set(x, .08, z); selR.rotation.y = T;
        if (s.min){ rngR2.visible = true; rngR2.position.set(x, .07, z); rngR2.scale.setScalar(s.min); } }
      else if (G.phase === 'play' && !G.aiming){
        const g = G.pend || (!G.coarse && G.hov);
        if (g && !G.block[g[1]][g[0]] && !G.towers.some(t => t.x === g[0] && t.y === g[1])){
          const ok = G.gold >= G.costOf(G.build), [x, z] = W2(g[0] + .5, g[1] + .5), c = ok ? '#41f59b' : '#ff5a1f';
          cell.visible = rngR.visible = rngD.visible = true; cell.material.color.set(c); rngR.material.color.set(c); rngD.material.color.set(c);
          cell.position.set(x, .06, z); rngR.position.set(x, .07, z); rngR.scale.setScalar(G.TT[G.build].rng); rngD.position.set(x, .06, z); rngD.scale.setScalar(G.TT[G.build].rng);
          const gk = G.build + ok; ghost = ghosts[gk] || (ghosts[gk] = (() => { const m = mkTower(G.build, ok ? ghostOk : ghostNo); m.traverse(o => { o.castShadow = false; }); fxg.add(m); return m; })());
          for (const k in ghosts) ghosts[k].visible = false; ghost.visible = true; ghost.position.set(x, 0, z); ghost.userData.head.position.y = ghost.userData.top; ghost.userData.head.rotation.y = T * .6;
        }
      }
      if (G.aiming && G.aim){ const [x, z] = W2(G.aim[0], G.aim[1]); aimR.visible = aimD.visible = true; aimR.position.set(x, .07, z); aimD.position.set(x, .06, z); aimR.scale.setScalar(2.2 + Math.sin(T * 6) * .08); aimD.scale.setScalar(2.2); }
      if (!(G.phase === 'play' && !G.aiming && !sel)) for (const k in ghosts) ghosts[k].visible = false;

      renderer.render(scene, camera);
    }

    return {
      attach(g){ G = g; on = true; built = -1; portals = []; canvas.style.display = ''; ui.hidden = false; lastT = performance.now(); cam.Th = cam.th = H0.th; cam.Ph = cam.ph = H0.ph; cam.Z = cam.z = H0.z; cam.Px = cam.px = cam.Pz = cam.pz = 0; },
      detach(){ on = false; G = null; canvas.style.display = 'none'; ui.hidden = true; clearGroup(dyn); clearGroup(world); portals = []; castle = null; flag = null; flow = null; loc.length = 0; for (const k in ghosts){ fxg.remove(ghosts[k]); delete ghosts[k]; } ghost = null; renderer.clear(); },
      render, pick, proj,
      get blockTap(){ return blockTap || ptr.size > 1; },
      rebuild(){ built = -1; portals = []; }
    };
  }
})();
