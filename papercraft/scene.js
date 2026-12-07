// North Wales, Oct 2026, as a pop-up book. One page per day (?day=1..5): a paper car drives a printed road and every
// place folds up out of the page as it comes near. Built with the papercraft kit (MIT, github.com/xikhar/papercraft):
// lib/ and harness.js are the kit as published; everything in this file is this trip's own world.
//
// PAPER SPEC  late October in Snowdonia: slate, whitewash, bracken rust, gorse yellow, heather, Welsh red as the accent.
// LIGHT low warm key from the left, shadows plum-umber. LENS 26 deg, ~42 down, the road in the sharp band.
// LAYOUT the road bends left to right; landmarks on its far side, slate peaks behind, low gorse in front.
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, boxFold, prismFold, crossCard } from 'papercraft/lib/paperkit-3d.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { createHarness, MOODS } from './harness.js';
import { DAYS } from './trip.js';

const Q = new URLSearchParams(location.search), DAY = Math.min(5, Math.max(1, +Q.get('day') || 1)), day = DAYS[DAY - 1];
const PHONE = matchMedia('(pointer:coarse)').matches;
const { shade, mix, rgba } = P2, D = P2.draw2, PI = Math.PI;

// ---- palette: one set of materials, a ground and foliage per day -----------------------------------------------------
const C = { slate: '#6d7688', slateD: '#4c5468', white: '#f1e7d3', red: '#bf3f34', gorse: '#e3b23c', rust: '#b9602f', heather: '#9a6d8e', stone: '#a39c93', ink: '#34262a',
  wood: '#8d5f3f', sea: '#5f9fa6', seaD: '#3d7a88', foam: '#f4ecd8', road: '#a9a39c', glass: '#f7cf7a', navy: '#35527d', teal: '#3f8580', pink: '#dd8f92', cream: '#f5ead0', copper: '#c4703c' };
const W = { // ground, washes, broadleaf, conifer, scrub, peaks
  meadow: { g: '#cfcda4', w: ['#b4bb88', '#dccf9f', '#bfc593'], leaf: ['#d18a35', '#b5562f', '#8b9a4b'], pine: '#587a55', bush: ['#7d9350', '#a5683a', '#5f8a70'], peak: '#8793a0', trees: 0.5, pines: 0.2 },
  coast: { g: '#d9d2ae', w: ['#c3c799', '#e4d7ae', '#cdd0a6'], leaf: ['#93a052', '#c99a42', '#6f8f5c'], pine: '#52796a', bush: ['#8a9c55', '#c4a043', '#63907d'], peak: '#8fa0ac', trees: 0.35, pines: 0.15 },
  mountain: { g: '#c5bf9c', w: ['#a9ab82', '#c9a981', '#b79c9c'], leaf: ['#c87b34', '#a44e2e', '#97934a'], pine: '#4b6a56', bush: ['#9a6d8e', '#a8623a', '#7a8a52'], peak: '#727c90', trees: 0.35, pines: 0.4 },
  forest: { g: '#bfc3a0', w: ['#9dac83', '#ccbc8b', '#a9b591'], leaf: ['#d2802f', '#c0482e', '#d9a53c'], pine: '#3f6755', bush: ['#6f8a50', '#a8623a', '#527e6b'], peak: '#7a8e8f', trees: 0.55, pines: 0.5 },
  golden: { g: '#d6c79b', w: ['#bdb783', '#e2c88f', '#c6ba88'], leaf: ['#d98d33', '#bd5730', '#a89a45'], pine: '#64794b', bush: ['#93914c', '#b8743a', '#70895a'], peak: '#9a96a2', trees: 0.5, pines: 0.15 },
}[day.world];

// ---- the road ---------------------------------------------------------------------------------------------------------
const GAP = 27, N = day.stops.length, X1 = (N - 1) * GAP;
const roadZ = (x) => Math.sin(x * 0.115 + DAY) * 2.3 + Math.sin(x * 0.21 + DAY * 2) * 1.1;
const stopX = (i) => i * GAP;
const H = createHarness({ ground: W.g, autoOpen: false, roam: true, crossTurn: 32, mood: day.world === 'golden' ? 'late' : null,
  moods: { ...MOODS, late: { key: '#ffcb94', ki: 3.4, dir: [-0.85, 0.6, 0.5], fill: '#c8c0d4', fi: 0.85, sky: '#ffe6c8', skyG: '#8a7a70', si: 0.45, leak: '#8c4c3c', post: { exposure: 0.88, tint: [1.02, 0.99, 0.98], haze: '#e2bd92' } } },
  view: { pitch: 42, dist: 54, target: [0, 2, -3], closer: 1.12 }, bounds: { x0: -44, x1: X1 + 48, z0: -62, z1: 26 },
  light: { key: '#ffe9cf', fill: '#e9e2e0', sky: '#f2f2f4', ground: '#a9a08c', leak: '#8a5f5c', shadowExtent: 44, mapSize: PHONE ? 2048 : 4096, skyIntensity: 0.55 },
  lens: { haze: mix(W.peak, '#e9dcc0', 0.55), hazeStart: 30, hazeEnd: 80, hazeAmount: 0.38, focusBand: 0.36, ramp: 0.34, maxBlur: 13, greenDesat: 0.1, exposure: 0.9, tint: [1.0, 1.0, 1.01], saturation: 1.0, contrast: 1.12, shadowTint: '#33222c', aoTint: '#553a3c' } });
const { THREE } = H;
const scene = H.scene;

// ---- fill bookkeeping ---------------------------------------------------------------------------------------------------
const keep = [], mark = (x, z, rx, rz = rx) => keep.push([x, z, rx, rz]);
const waters = []; // polygons, [pts, options]: printed, and kept clear of plants
const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const free = (x, z, m = 0) => Math.abs(z - roadZ(x)) > 2.5 + m && keep.every(([a, b, rx, rz]) => ((x - a) / (rx + m)) ** 2 + ((z - b) / (rz + m)) ** 2 > 1) && !waters.some(([p]) => inPoly(x, z, p) || inPoly(x, z + 1 + m, p) || inPoly(x, z - 1 - m, p) || inPoly(x + 1 + m, z, p) || inPoly(x - 1 - m, z, p));
let rnd = P2.rng(100 + DAY);
const R = (a, b) => a + rnd() * (b - a), pick = (a) => a[Math.floor(rnd() * a.length)];
const blob = (x, z, rx, rz, w = 0.08, n = 44) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI, k = 1 + w * Math.sin(a * 3 + x) + w * 0.6 * Math.sin(a * 5 + z); return [x + Math.cos(a) * rx * k, z + Math.sin(a) * rz * k]; });
const SEA = { colors: [C.sea, C.seaD], rim: '#ecdcb4', markColor: rgba(C.foam, 0.8) };
const groundArt = []; // functions (tools) printed on the page after the washes

// ---- printing helpers ---------------------------------------------------------------------------------------------------
const text = (g, s, x, y, size, col, { font = '"Avenir Next","Trebuchet MS",sans-serif', weight = 800, max = null } = {}) => {
  g.save(); g.translate(x, y); g.scale(size / 100, -size / 100); g.font = `${weight} 100px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col;
  if (max) { const w = g.measureText(s).width * size / 100; if (w > max) g.scale(max / w, max / w); }
  g.fillText(s, 0, 4); g.restore();
};
const base = (P, c) => { P.gradient(shade(c, 0.1), shade(c, -0.1), 0.5); P.felt(0.8); };
const tex = (P, c, kind) => {
  if (kind === 'brick') P.marks('brick', { color: shade(c, -0.4), alpha: 0.45, size: 0.34, units: true });
  if (kind === 'stone') { P.layer((g) => { for (let y = P.box.y0 + 0.1, k = 0; y < P.box.y1; y += 0.62, k++) for (let x = P.box.x0 - (k % 2) * 0.6; x < P.box.x1; x += 1.15 + P.r() * 0.35) { if (P.r() < 0.45) continue; g.fillStyle = shade(c, -0.22 + P.r() * 0.36); D.rect(g, x, y, 0.75 + P.r() * 0.3, 0.46, 0.1); } }, c, { lip: 0.5, depth: 0.5 }); }
  if (kind === 'plank') P.draw((g) => { g.strokeStyle = rgba(shade(c, -0.5), 0.4); g.lineWidth = 0.05; for (let y = P.box.y0 + 0.42; y < P.box.y1; y += 0.42) { g.beginPath(); g.moveTo(P.box.x0, y); g.lineTo(P.box.x1, y); g.stroke(); } });
};
const panes = (P, wins, frame = C.white, glass = C.glass) => {
  if (!wins.length) return;
  P.layer((g) => { for (const [x, y, w, h] of wins) D.rect(g, x - w / 2 - 0.13, y - 0.13, w + 0.26, h + 0.26, 0.05); }, frame, { depth: 0.8 });
  P.draw((g) => { for (const [x, y, w, h] of wins) { const gr = g.createLinearGradient(x, y, x + w / 2, y + h); gr.addColorStop(0, shade(glass, -0.12)); gr.addColorStop(1, shade(glass, 0.25)); g.fillStyle = gr; g.fillRect(x - w / 2, y, w, h); g.fillStyle = frame; g.fillRect(x - 0.045, y, 0.09, h); g.fillRect(x - w / 2, y + h * 0.5 - 0.045, w, 0.09); } });
};
/** a facade: wall texture, windows [[cx, y, w, h]], door [cx, w, h, colour], sign, awning */
const front = ({ wall, t = null, wins = [], frame, glass, door = null, sign = null, awn = null, plinth = null, extra = null }) => (P) => {
  const { box } = P; base(P, wall); tex(P, wall, t);
  if (plinth) P.layer((g) => g.fillRect(box.x0 - 1, box.y0 - 1, box.w + 2, 1.45), plinth, { depth: 0.6 });
  panes(P, wins, frame, glass);
  if (door) { const [x, w, h, c] = door; P.layer((g) => D.rect(g, x - w / 2 - 0.15, -1, w + 0.3, h + 1.15, 0.1), frame || C.white); P.layer((g) => D.rect(g, x - w / 2, -1, w, h + 1, 0.06), c); P.draw((g) => { g.fillStyle = C.glass; g.fillRect(x - w * 0.28, h * 0.58, w * 0.56, h * 0.28); g.beginPath(); g.arc(x + w * 0.3, h * 0.42, 0.08, 0, 7); g.fill(); }); }
  if (sign) { P.layer((g) => D.rect(g, (sign.x || 0) - sign.w / 2, sign.y, sign.w, sign.h, 0.1), sign.bg); P.draw((g) => text(g, sign.s, sign.x || 0, sign.y + sign.h / 2, sign.h * 0.66, sign.fg, { max: sign.w * 0.88, ...(sign.o || {}) })); }
  if (awn) { const n = Math.round(awn.w / 0.7), sw = awn.w / n; P.layer((g) => { for (let i = 0; i < n; i++) { g.fillStyle = awn.c[i % 2]; const x = (awn.x || 0) - awn.w / 2 + i * sw; g.beginPath(); g.moveTo(x, awn.y + awn.h); g.lineTo(x + sw, awn.y + awn.h); g.lineTo(x + sw, awn.y); g.arc(x + sw / 2, awn.y, sw / 2, 0, PI, true); g.closePath(); g.fill(); } }, awn.c[0], { depth: 1.3 }); }
  extra?.(P); P.innerShade(shade(wall, -0.6), { alpha: 0.22, blurPx: 9 });
};
const side = (wall, t, wy = 1.2, frame) => (P) => { base(P, wall); tex(P, wall, t); const cx = (P.box.x0 + P.box.x1) / 2; panes(P, [[cx, wy, 0.85, 1.1]], frame); };
const roof = (c, rows = 6) => (P) => { const { box, r } = P, rh = box.h / rows; P.fill(shade(c, -0.2));
  for (let k = 0; k < rows; k++) P.layer((g) => { const n = Math.round(box.w / 0.85), tw = box.w / n; for (let i = -1; i <= n; i++) { g.fillStyle = shade(c, -0.12 + r() * 0.26); D.rect(g, box.x0 + (i + (k % 2) * 0.5) * tw + 0.02, box.y0 + k * rh, tw - 0.04, rh * 1.5, 0.08); } }, c, { lip: 0.6, depth: 0.7 });
  P.innerShade(shade(c, -0.6), { alpha: 0.25, blurPx: 9 }); };
const plain = (c, t) => (P) => { base(P, c); tex(P, c, t); P.innerShade(shade(c, -0.6), { alpha: 0.2, blurPx: 8 }); };

// ---- placing: everything a stop owns is remembered, so a tap can fold it --------------------------------------------------
let owner = -1;
const all = [];
const put = (h) => { h.stop = owner; h.up = false; all.push(h); h.group.traverse((o) => { o.userData.h = h; }); return h; };
const yawR = P2.rng(77 + DAY), turnFor = (cross) => (cross ? (yawR() < 0.5 ? -1 : 1) * (0.5 + yawR() * 0.16) : (yawR() - 0.5) * 0.4);
const card = (pts, paint, x, z, o = {}) => put(H.popup(pts, paint, { x, z, yaw: turnFor(o.cross), ...o }));
const draw = (fn, w, h, x, z, o = {}) => card(...P2.drawnPiece(fn, { w, h, res: 60, name: o.name || '' }), x, z, o);
const nodeAt = (n, height, x, z, o = {}) => put(H.popup(null, null, { node: n, height, x, z, level: true, ...o }));
let sd = 500;
const house = (x, z, { w = 5, d = 4, h = 3.4, r = 2, f, wall = C.white, t = null, rc = C.slate, yaw = 0, over = 0.25, chim = null, gable = null, o = {} }) => {
  const n = boxFold({ w, d, wallH: h, roofH: r, overhang: over, paper: H.paper, seed: sd += 17, print: H.cardOpts(x, z), paints: { front: front({ wall, t, ...f }), gable: gable || side(wall, t, h * 0.4), roof: roof(rc, Math.max(4, Math.round(r * 2.2))) } });
  for (const cx of chim || []) { const c = makeCard(P2.shape.rect(0.8, 1.5), { paper: H.paper, pxPerUnit: 40, seed: sd++, paint: (P) => { base(P, '#a5573f'); tex(P, '#a5573f', 'brick'); P.layer((g) => g.fillRect(-1, 1.2, 2, 1), C.stone); } }); c.position.set(cx, -0.5, 0); n.userData.ridge.add(c); smoke.push({ object: c, offset: [0, 1.6, 0] }); }
  return nodeAt(n, h + r, x, z, { yaw, ...o });
};
const smoke = [];
const round = (n, r) => Array.from({ length: n }, (_, i) => { const a = -PI / 2 + PI / n + i * 2 * PI / n; return [Math.cos(a) * r, Math.sin(a) * r]; });
const tower = (x, z, { n = 8, r = 1.6, h = 5, roofT = 'pyramid', rh = 2, wall = C.stone, t = 'stone', rc = C.slate, win = true, o = {} }) =>
  nodeAt(prismFold(round(n, r), { h, roof: roofT, roofH: rh, paper: H.paper, seed: sd += 23, center: true, print: H.cardOpts(x, z), paints: { wall: [(P) => { base(P, wall); tex(P, wall, t); if (win) panes(P, [[(P.box.x0 + P.box.x1) / 2, h * 0.62, 0.35, 0.9]], shade(wall, 0.3), C.ink); }, plain(wall, t)], roof: plain(rc) } }), h + rh, x, z, o);
/** a folded body with its front at z = 0 and its depth behind (folded, it sinks under the page): vehicles, walls, huts.
 *  prof: the silhouette, rear foot first, over the top, front foot last. */
function solid(prof, depth, { face, top = C.white, topAt = null, centred = false, back = true, holes = null }) {
  const g = new THREE.Group(), o = { paper: H.paper, pxPerUnit: 42, edgeWidth: 0.06, thickness: 0.07 };
  const f = makeCard(prof.slice().reverse(), { ...o, seed: sd++, paint: face, folds: [], holes }); g.add(f);
  if (back) { const b = makeCard(prof.map(([x, y]) => [-x, y]), { ...o, seed: sd++, paint: (P) => { P.g.save(); P.g.restore(); face(P, true); }, folds: [] }); b.rotation.y = PI; b.position.z = -depth; g.add(b); }
  for (let i = 0; i < prof.length - 1; i++) {
    const [ax, ay] = prof[i], [bx, by] = prof[i + 1], L = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / L, dy = (by - ay) / L, c = topAt ? topAt(i) : top;
    const m = makeCard(P2.shape.rect(depth, L), { ...o, seed: sd++, paint: typeof c === 'function' ? c : plain(c), folds: ['bottom', 'top', 'left', 'right'], back: false, contact: { amount: 0, height: 0.1 } });
    m.matrixAutoUpdate = false; m.matrix.makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(dx, dy, 0), new THREE.Vector3(-dy, dx, 0)).setPosition(ax, ay, -depth / 2); g.add(m);
  }
  if (centred) for (const c of g.children) { if (c.matrixAutoUpdate) c.position.z += depth / 2; else c.matrix.elements[14] += depth / 2; }
  return g;
}
const disc = (r, c, hub) => makeCard(P2.shape.ngon(18, r), { paper: H.paper, pxPerUnit: 48, seed: sd++, folds: [], back: 'mirror', contact: { amount: 0, height: 0.1 }, paint: (P) => { P.fill(c); P.layer((g) => D.ell(g, 0, 0, r * 0.62, r * 0.62), hub); P.draw((g) => { g.strokeStyle = c; g.lineWidth = r * 0.12; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(Math.cos(k * PI / 3) * r * 0.6, Math.sin(k * PI / 3) * r * 0.6); g.lineTo(-Math.cos(k * PI / 3) * r * 0.6, -Math.sin(k * PI / 3) * r * 0.6); g.stroke(); } }); } });

// ---- plants, rocks, peaks, sheep: printed once each, stamped many times ----------------------------------------------------
const roughen = (p) => P2.roughen(p, rnd);
const treePts = (h) => { const w = h * R(0.7, 0.84); return roughen(P2.shape.radial(rnd, { cx: 0, cy: h * 0.63, rx: w / 2, ry: h * 0.37, lobes: 8 + Math.floor(rnd() * 3), depth: 0.13, wobble: 0.05, stalk: { w: w * 0.17, base: 0 } })); };
const treePaint = (c, ac) => (P) => { const { box, r } = P, cx = 0, cy = box.h * 0.6; base(P, c);
  P.layer((g) => { P2.fillLimb(g, 0, -0.2, 0.1, box.h * 0.2, 0, box.h * 0.5, box.w * 0.15, box.w * 0.07); for (let i = 0; i < 6; i++) { const a = (i / 5 - 0.5) * 2.3; P2.fillLimb(g, 0, box.h * 0.36, Math.sin(a) * box.w * 0.12, box.h * 0.5, Math.sin(a) * box.w * 0.36, box.h * (0.45 + 0.4 * Math.cos(a)), box.w * 0.055, box.w * 0.018); } }, '#6b4534');
  const L = []; for (let k = 0; k < 300 && L.length < 24; k++) { const a = r() * 2 * PI, q = Math.sqrt(r()) * 0.86, x = cx + Math.cos(a) * box.w / 2 * q, y = cy + Math.sin(a) * box.h * 0.36 * q; if (L.every((l) => Math.hypot(l[0] - x, l[1] - y) > box.w * 0.145)) L.push([x, y, a + (r() - 0.5)]); }
  P.layer((g) => L.forEach(([x, y, a], i) => { g.fillStyle = ac[i % ac.length]; P2.fillLeaf(g, x - Math.cos(a) * box.w * 0.07, y - Math.sin(a) * box.w * 0.07, box.w * 0.155, a, 0.34); }), ac[0], { depth: 0.8 }); P.innerShade(shade(c, -0.6), { alpha: 0.28, blurPx: 10 }); };
const pinePts = (h) => { const w = h * R(0.5, 0.58), p = [[w * 0.07, 0], [w * 0.07, h * 0.1]], T = 4; for (let i = 0; i < T; i++) { const y = h * (0.1 + 0.2 * i), q = w / 2 * (1 - i * 0.2); p.push([q, y], [q * 0.94, y + h * 0.03], [q * 0.46, y + h * 0.2]); } p.push([0.06, h], [-0.06, h]); for (let i = p.length - 3; i >= 0; i--) p.push([-p[i][0], p[i][1]]); return p; };
const pinePaint = (c) => (P) => { const { box, r } = P; P.fill(shade(c, -0.2)); P.layer((g) => g.fillRect(-box.w * 0.08, -1, box.w * 0.16, 1 + box.h * 0.13), '#6b4534');
  for (let i = 0; i < 4; i++) { const y = box.h * (0.1 + 0.2 * i), q = box.w / 2 * (1 - i * 0.2) * 1.05, n = 6 - i, s = q * 2 / n; P.layer((g) => { g.beginPath(); g.moveTo(-q, y + 0.15); for (let k = 0; k < n; k++) g.quadraticCurveTo(-q + (k + 0.5) * s, y - 0.18, -q + (k + 1) * s, y + 0.15); g.lineTo(0, y + box.h * 0.34); g.closePath(); g.fill(); }, i % 2 ? c : mix(c, '#c9c27a', 0.14), { rim: 0.9 });
    P.draw((g) => { for (let k = 0; k < 9 - i; k++) { g.fillStyle = k % 3 ? mix(c, '#f0eaa8', 0.5) : shade(c, -0.35); P2.fillLeaf(g, (r() - 0.5) * q * 1.2, y + 0.3 + r() * box.h * 0.1, box.h * 0.055, -PI / 2 + (r() - 0.5) * 0.7, 0.2); } }); }
  P.innerShade(shade(c, -0.6), { alpha: 0.3, blurPx: 9 }); };
const moundPts = (w, h, l = 7, d = 0.16) => roughen(P2.shape.mound(rnd, { w, h, lobes: l, depth: d }));
const bushPaint = (c, dots) => (P) => { const { box, r } = P; base(P, c); P.layer(P2.shape.mound(r, { w: box.w * 0.74, h: box.h * 0.7, lobes: 5, depth: 0.12 }), mix(c, '#efdcae', 0.36), { rim: 0.7 });
  P.layer((g) => { for (let i = 0; i < 5; i++) { const t = i / 4 - 0.5; P2.fillLeaf(g, t * box.w * 0.5, 0, box.h * 0.46, PI / 2 - t * 1.4, 0.2); } }, shade(c, -0.25), { depth: 0.7 });
  P.layer((g) => { const n = Math.round(box.w * 3.4); for (let i = 0; i < n; i++) { const x = (r() - 0.5) * box.w * 0.84, y = box.h * (0.25 + r() * 0.6 * (1 - Math.abs(x / box.w))); D.ell(g, x, y, 0.15, 0.15); } }, dots, { depth: 0.6 }); P.innerShade(shade(c, -0.6), { alpha: 0.3, blurPx: 9 }); };
const tuftPts = (w, h) => P2.shape.mound(rnd, { w, h, lobes: 8, depth: 0.42 });
const tuftPaint = (c) => (P) => { const { box, r } = P; base(P, c); P.layer((g) => { for (let i = 0; i < 9; i++) { const t = i / 8 - 0.5; g.fillStyle = shade(c, i % 2 ? 0.2 : -0.22); P2.fillLeaf(g, t * box.w * 0.6, -0.1, box.h * (0.6 + r() * 0.3), PI / 2 - t * 1.1, 0.14); } }, c, { depth: 0.6 }); };
const rockPaint = (c) => (P) => { const { box, r } = P; base(P, c); P.layer([[box.w * 0.02, box.h + 1], [box.w * 0.12, box.h * 0.5], [box.w * 0.3, -1], [box.w, -1], [box.w, box.h + 1]], shade(c, -0.2)); P.layer((g) => { for (let i = 0; i < 5; i++) D.ell(g, (r() - 0.5) * box.w * 0.7, r() * box.h * 0.55, 0.28, 0.13); }, mix(c, '#b7b46a', 0.6), { depth: 0.5 }); };
// a slate peak: a ridge of facets lit from the left, a bracken skirt, a heather band
const peakPts = (w, h) => { const k = 13, a = R(-0.12, 0.12), p = [[-w / 2, 0], [w / 2, 0]]; for (let i = k - 1; i >= 1; i--) { const t = i / k * 2 - 1, u = Math.max(0, 1 - Math.abs(t - a) / (1 + Math.abs(a))); p.push([t * w / 2, h * (Math.pow(u, 1.15) * 0.97 + 0.03) * (0.9 + rnd() * 0.16)]); } return p; };
const peakPaint = (c) => (P) => { const { box, r, pts } = P; P.gradient(shade(c, 0.2), shade(c, -0.05), 0.8); P.felt(1); let tp = pts[0]; for (const p of pts) if (p[1] > tp[1]) tp = p;
  P.layer((g) => { const steps = 7; g.beginPath(); g.moveTo(tp[0], tp[1] + 1); for (let i = 1; i <= steps; i++) g.lineTo(tp[0] + (i % 2 ? 0.06 : -0.035) * box.w + i * 0.012 * box.w, tp[1] * (1 - i / steps)); g.lineTo(box.x1 + 1, -1); g.lineTo(box.x1 + 1, tp[1] + 1); g.closePath(); g.fill(); }, shade(c, -0.17));
  P.layer((g) => { for (let i = 0; i < 9; i++) { const x = tp[0] + (r() - 0.6) * box.w * 0.6, y = tp[1] * (0.2 + r() * 0.5), q = 0.5 + r() * 0.9; g.fillStyle = shade(c, x < tp[0] ? 0.3 : -0.3); D.poly(g, [[x, y], [x + q, y + q * 0.5], [x + q * 1.3, y - q * 0.9], [x + q * 0.3, y - q * 1.2]]); } }, c, { depth: 0.7 });
  for (const [f, col] of [[0.3, C.heather], [0.19, C.rust], [0.1, W.bush[2]]]) P.layer((g) => { const n = 9, s = box.w / n; g.beginPath(); g.moveTo(box.x0 - 1, -1); g.lineTo(box.x0 - 1, box.h * f); for (let i = 0; i < n; i++) g.quadraticCurveTo(box.x0 + (i + 0.5) * s, box.h * f * (1.15 + r() * 0.5), box.x0 + (i + 1) * s, box.h * f); g.lineTo(box.x1 + 1, -1); g.closePath(); g.fill(); }, mix(col, c, 0.35), { rim: 0.6 });
  P.innerShade(shade(c, -0.6), { alpha: 0.2, blurPx: 12 }); };
const sheepDraw = (black) => (g, ink) => { g.fillStyle = ink(C.ink); for (const x of [-0.55, -0.25, 0.25, 0.5]) D.rect(g, x, 0, 0.16, 0.7, 0.05); g.fillStyle = ink(black ? '#5b4a48' : C.cream); for (const [x, y, q] of [[-0.6, 0.95, 0.42], [-0.15, 1.2, 0.46], [0.35, 1.15, 0.44], [0.62, 0.9, 0.36], [0, 0.8, 0.5], [-0.35, 0.75, 0.4], [0.35, 0.75, 0.4]]) D.ell(g, x, y, q, q); g.fillStyle = ink(C.ink); D.ell(g, 0.98, 1.2, 0.3, 0.24, -0.4); D.ell(g, 0.76, 1.36, 0.16, 0.09, 0.5); g.fillStyle = ink('#fff6e2', 'print'); D.ell(g, 1.02, 1.26, 0.05, 0.05); };
const wallPts = (w) => { const p = [[-w / 2, 0], [w / 2, 0]]; for (let x = w / 2; x > -w / 2; x -= 0.55) p.push([x, R(1, 1.2)], [x - 0.5, R(1, 1.2)]); return p; };
const st = (n, f, o) => Array.from({ length: n }, (_, i) => { const [pts, paint] = f(i); return { pts, mats: H.printed(pts, paint, o) }; });
const accents = (c) => [mix(c, C.red, 0.5), mix(c, C.gorse, 0.7), shade(c, -0.28)];
const K = {
  tree: st(6, (i) => { const c = W.leaf[i % 3]; return [treePts(R(7, 8.6)), treePaint(c, accents(c))]; }, { cross: true, res: 0.8 }),
  pine: st(4, (i) => [pinePts(R(7.5, 10)), pinePaint(shade(W.pine, (i - 1.5) * 0.07))], { cross: true, res: 0.8 }),
  bush: st(6, (i) => { const w = R(3.4, 5); return [moundPts(w, w * 0.5), bushPaint(W.bush[i % 3], [C.gorse, C.cream, C.red][i % 3])]; }),
  gorse: st(3, () => { const w = R(3, 4); return [moundPts(w, w * 0.55, 8, 0.2), bushPaint('#7b8a45', C.gorse)]; }),
  bracken: st(3, (i) => [tuftPts(R(2.8, 3.6), R(1.8, 2.4)), tuftPaint(i ? '#b9713a' : '#c99549')]),
  tuft: st(3, (i) => [tuftPts(R(2.2, 3), R(1.2, 1.7)), tuftPaint(['#8f9c5c', '#a3a565', '#76905c'][i])]),
  rock: st(4, () => { const w = R(2.4, 3.8); return [moundPts(w, w * 0.55, 4, 0.1), rockPaint(pick([C.stone, '#8b8a94', '#9b8f86']))]; }),
  sheep: st(3, (i) => P2.drawnPiece(sheepDraw(i === 2), { w: 2.8, h: 1.9 })),
  wall: st(2, () => [wallPts(6), (P) => { base(P, '#8f8a8a'); tex(P, '#8f8a8a', 'stone'); }]),
  peak: st(5, (i) => [peakPts(R(17, 24), R(11, 16)), peakPaint(shade(W.peak, (i - 2) * 0.05))], { res: 0.55 }),
  foot: st(4, (i) => [moundPts(R(11, 15), R(3.6, 5.2), 4, 0.1), (P) => { const c = [W.bush[0], mix(W.g, W.bush[0], 0.5), mix(C.rust, W.g, 0.35), mix(C.heather, W.g, 0.4)][i]; base(P, c); P.layer(P2.shape.mound(P.r, { w: P.box.w * 0.94, h: P.box.h * 0.62, lobes: 4, depth: 0.1 }), shade(c, 0.14), { rim: 0.8 }); P.marks('tick', { color: shade(c, -0.35), alpha: 0.5, size: 0.35, units: true }); }], { res: 0.6 }),
};
const SW = { tree: 0.7, pine: 0.4, bush: 0.4, gorse: 0.4, bracken: 0.8, tuft: 0.8 };
const creatures = [];
const stamp = (k, x, z, o = {}) => { const s = pick(K[k]), h = card(s.pts, null, x, z, { materials: s.mats, cross: k === 'tree' || k === 'pine', sway: SW[k] || 0, scale: R(0.88, 1.14), ...(k === 'wall' || k === 'peak' ? { yaw: R(-0.14, 0.14) } : {}), ...o }); if (k === 'sheep') creatures.push(h); return h; };

// ---- people: the family of four ------------------------------------------------------------------------------------------
const face = (g, ink, y, r, skin = '#f0c79f') => { g.fillStyle = ink(skin); D.ell(g, 0, y, r, r * 1.05); };
const feat = (g, ink, y, r) => { g.fillStyle = ink(C.ink, 'print'); D.ell(g, -r * 0.36, y, r * 0.1, r * 0.14); D.ell(g, r * 0.36, y, r * 0.1, r * 0.14); g.fillStyle = ink('#e08a78', 'print'); D.ell(g, -r * 0.58, y - r * 0.28, r * 0.17, r * 0.12); D.ell(g, r * 0.58, y - r * 0.28, r * 0.17, r * 0.12); g.strokeStyle = ink('#8c3d33', 'print'); g.lineWidth = r * 0.1; g.lineCap = 'round'; g.beginPath(); g.arc(0, y - r * 0.2, r * 0.32, PI * 1.15, PI * 1.85); g.stroke(); };
const PEOPLE = [
  (g, ink) => { g.fillStyle = ink('#3e4660'); D.rect(g, -0.42, 0, 0.36, 1.3, 0.08); D.rect(g, 0.06, 0, 0.36, 1.3, 0.08); g.fillStyle = ink('#f0c79f'); D.ell(g, -0.78, 1.35, 0.15, 0.17); D.ell(g, 0.92, 2.95, 0.16, 0.17); g.fillStyle = ink('#3f78b5'); D.poly(g, [[-0.5, 2.3], [-0.95, 1.4], [-0.64, 1.28], [-0.3, 1.9]]); D.poly(g, [[0.35, 2.3], [0.8, 2.95], [1.05, 2.8], [0.55, 1.75]]); D.rect(g, -0.56, 1.05, 1.12, 1.42, 0.25); g.fillStyle = ink(C.cream); D.rect(g, -0.56, 1.55, 1.12, 0.2); face(g, ink, 2.95, 0.55); feat(g, ink, 2.92, 0.55); g.fillStyle = ink(C.navy); g.beginPath(); g.arc(0, 3.12, 0.58, 0, PI); g.fill(); D.rect(g, -0.15, 3.06, 0.95, 0.16, 0.08); },
  (g, ink) => { g.fillStyle = ink('#5a3428'); D.ell(g, 0, 2.5, 0.68, 0.95); g.fillStyle = ink('#6b4534'); D.rect(g, -0.32, 0, 0.26, 0.7, 0.06); D.rect(g, 0.06, 0, 0.26, 0.7, 0.06); g.fillStyle = ink('#f0c79f'); D.ell(g, -0.85, 1.4, 0.14, 0.16); D.ell(g, 0.85, 1.4, 0.14, 0.16); g.fillStyle = ink(C.red); D.poly(g, [[-0.4, 2.15], [-1, 1.5], [-0.75, 1.3], [-0.2, 1.7]]); D.poly(g, [[0.4, 2.15], [1, 1.5], [0.75, 1.3], [0.2, 1.7]]); D.poly(g, [[-0.4, 2.25], [0.4, 2.25], [0.8, 0.5], [-0.8, 0.5]]); g.fillStyle = ink(C.cream); for (const [x, y] of [[-0.35, 0.8], [0.3, 0.75], [0, 1.15], [-0.15, 1.6], [0.25, 1.5]]) D.ell(g, x, y, 0.1, 0.1); face(g, ink, 2.78, 0.5); feat(g, ink, 2.75, 0.5); g.fillStyle = ink(C.gorse); D.ell(g, 0, 3.1, 0.98, 0.2); g.beginPath(); g.ellipse(0, 3.12, 0.55, 0.5, 0, 0, PI); g.fill(); g.fillStyle = ink(C.red); D.rect(g, -0.54, 3.14, 1.08, 0.14); },
  (g, ink) => { g.fillStyle = ink('#4a2e26'); D.ell(g, -0.66, 1.75, 0.24, 0.4, 0.3); D.ell(g, 0.66, 1.75, 0.24, 0.4, -0.3); D.ell(g, 0, 2.1, 0.58, 0.55); g.fillStyle = ink('#35527d'); D.rect(g, -0.28, 0, 0.23, 0.6, 0.05); D.rect(g, 0.05, 0, 0.23, 0.6, 0.05); g.fillStyle = ink('#eebb3e'); D.poly(g, [[-0.32, 1.55], [0.32, 1.55], [0.66, 0.42], [-0.66, 0.42]]); D.poly(g, [[-0.28, 1.5], [-0.75, 1.0], [-0.55, 0.85], [-0.1, 1.2]]); D.poly(g, [[0.28, 1.5], [0.75, 1.0], [0.55, 0.85], [0.1, 1.2]]); g.fillStyle = ink(C.white); D.ell(g, 0, 1.38, 0.28, 0.11); face(g, ink, 1.98, 0.46); feat(g, ink, 1.94, 0.46); g.fillStyle = ink('#4a2e26'); g.beginPath(); g.ellipse(0, 2.12, 0.48, 0.38, 0, 0, PI); g.fill(); g.fillStyle = ink(C.red); D.ell(g, -0.52, 2.1, 0.12, 0.12); D.ell(g, 0.52, 2.1, 0.12, 0.12); },
  (g, ink) => { g.fillStyle = ink('#6a4030'); D.ell(g, 0.58, 1.8, 0.2, 0.46, 0.5); D.ell(g, 0, 1.85, 0.53, 0.52); g.fillStyle = ink('#7b5a8c'); D.rect(g, -0.25, 0, 0.21, 0.55, 0.05); D.rect(g, 0.04, 0, 0.21, 0.55, 0.05); g.fillStyle = ink('#e88fa0'); D.poly(g, [[-0.3, 1.35], [0.3, 1.35], [0.6, 0.38], [-0.6, 0.38]]); D.poly(g, [[-0.25, 1.3], [-0.72, 1.55], [-0.6, 1.75], [-0.1, 1.3]]); D.poly(g, [[0.25, 1.3], [0.65, 0.85], [0.48, 0.72], [0.1, 1.05]]); g.fillStyle = ink(C.cream); D.ell(g, 0, 0.8, 0.14, 0.14); face(g, ink, 1.72, 0.43); feat(g, ink, 1.68, 0.43); g.fillStyle = ink('#6a4030'); g.beginPath(); g.ellipse(0, 1.85, 0.45, 0.36, 0, 0, PI); g.fill(); g.fillStyle = ink(C.teal); D.ell(g, 0.36, 2.14, 0.15, 0.11, 0.5); },
];

// ---- small things the landmarks share --------------------------------------------------------------------------------------
const sign = (s, x, z) => { const w = Math.max(4, s.length * 0.46 + 1.1); draw((g, ink) => { g.fillStyle = ink(C.wood); D.rect(g, -w * 0.32, 0, 0.26, 2.4); D.rect(g, w * 0.32 - 0.26, 0, 0.26, 2.4); g.fillStyle = ink(C.red); D.rect(g, -w / 2, 1.35, w, 1.45, 0.2); g.fillStyle = ink(C.cream); D.rect(g, -w / 2 + 0.14, 1.49, w - 0.28, 1.17, 0.14); text(g, s, 0, 2.09, 0.76, ink(C.ink, 'print'), { max: w - 0.6 }); }, w + 0.2, 3, x, z, { yaw: 0.04, name: 'sign' }); mark(x, z, w / 2, 1); };
const boat = (hull, sail, x, z, sc = 1, yaw = 0.2) => draw((g, ink) => { g.fillStyle = ink(C.wood); D.rect(g, -0.08, 0.6, 0.18, 4.4); g.fillStyle = ink(sail); D.poly(g, [[0.12, 1.2], [0.12, 4.8], [2, 1.2]]); g.fillStyle = ink(shade(C.cream, -0.06)); D.poly(g, [[-0.1, 1.2], [-0.1, 4.2], [-1.35, 1.2]]); g.fillStyle = ink(C.red); D.poly(g, [[0.1, 4.95], [0.95, 4.72], [0.1, 4.5]]); g.fillStyle = ink(hull); D.poly(g, [[-1.9, 1], [2.1, 1], [1.5, 0], [-1.4, 0]]); g.fillStyle = ink(C.cream); D.rect(g, -1.7, 0.66, 3.5, 0.15); }, 4.6, 5.2, x, z, { scale: sc, yaw, sway: 0.5, name: 'boat' });
const lampPost = (x, z) => draw((g, ink) => { g.fillStyle = ink(C.ink); D.rect(g, -0.1, 0, 0.2, 3.5); D.rect(g, -0.3, 0, 0.6, 0.3, 0.08); D.poly(g, [[-0.42, 4.2], [0, 4.6], [0.42, 4.2]]); g.fillStyle = ink(C.glass); D.rect(g, -0.28, 3.4, 0.56, 0.84, 0.08); }, 1, 4.7, x, z, { name: 'lamp' });
const flag = (x, z, y0 = 0, parent) => draw((g, ink) => { g.fillStyle = ink(C.wood); D.rect(g, -0.08, 0, 0.18, 4.6); g.fillStyle = ink(C.white); D.rect(g, 0.05, 3.45, 2.5, 0.85); g.fillStyle = ink('#4f8f58'); D.rect(g, 0.05, 2.65, 2.5, 0.85); g.fillStyle = ink(C.red, 'print'); D.poly(g, [[0.5, 3.1], [0.75, 3.45], [0.5, 3.75], [0.85, 3.65], [1.1, 3.95], [1.3, 3.6], [1.75, 4.05], [1.7, 3.6], [2.15, 3.7], [1.95, 3.4], [2.15, 3.05], [1.8, 3.2], [1.65, 2.95], [1.5, 3.25], [1.05, 3.25], [0.9, 2.95], [0.8, 3.25]]); }, 5.4, 4.8, x, z, { name: 'flag', sway: 0.5, yaw: 0.08, scale: 0.85 });
const person = (c, x, z, sc = 0.62) => draw((g, ink) => { g.fillStyle = ink('#4a4a5c'); D.rect(g, -0.36, 0, 0.3, 1.2, 0.06); D.rect(g, 0.06, 0, 0.3, 1.2, 0.06); g.fillStyle = ink(c); D.poly(g, [[-0.4, 2.4], [0.4, 2.4], [0.72, 1], [-0.72, 1]]); face(g, ink, 2.85, 0.5); feat(g, ink, 2.83, 0.5); g.fillStyle = ink('#5a3a30'); g.beginPath(); g.ellipse(0, 3, 0.52, 0.42, 0, 0, PI); g.fill(); }, 1.8, 3.6, x, z, { scale: sc, name: 'person' });
const pave = (x, z, rx, rz, c = '#cbbfa6') => groundArt.push((t) => { t.torn(blob(x, z, rx, rz, 0.05), c); t.g.strokeStyle = rgba(shade(c, -0.3), 0.35); t.g.lineWidth = 0.06 * t.ppu; for (let i = 0; i < rx * rz * 1.1; i++) { const a = t.rnd() * 6.28, q = Math.sqrt(t.rnd()) * 0.88; t.g.strokeRect(t.X(x + Math.cos(a) * rx * q), t.Z(z + Math.sin(a) * rz * q), t.ppu * 0.9, t.ppu * 0.5); } });
const carpark = (x, z) => { groundArt.push(({ g, X, Z, ppu, torn }) => { torn([[x - 3.4, z - 2], [x + 3.4, z - 2], [x + 3.4, z + 1.6], [x - 3.4, z + 1.6]], C.road); g.fillStyle = C.cream; for (let i = -3; i <= 3; i += 2) g.fillRect(X(x + i) - 0.06 * ppu, Z(z - 1.8), 0.12 * ppu, 2.4 * ppu); }); mark(x, z, 4, 2.6); };

// ---- the landmarks: (x, z) is the middle of the plot, ~9 units behind the road -----------------------------------------------
const L = {
  home(x, z) {
    house(x, z - 1, { w: 7, d: 4.6, h: 4.4, r: 2.6, wall: '#b4604a', t: 'brick', rc: C.slateD, chim: [-2.2, 2.4], f: { wins: [[-2.2, 0.9, 1.3, 1.3], [2.2, 0.9, 1.3, 1.3], [-2.2, 2.85, 1.2, 1.1], [0, 2.85, 0.9, 1.1], [2.2, 2.85, 1.2, 1.1]], door: [0, 1.1, 2, C.navy] } });
    house(x + 7, z - 2, { w: 4.6, d: 4, h: 3.6, r: 2.2, wall: '#c98a63', t: 'brick', rc: '#8d5548', chim: [1.2], f: { wins: [[-1.2, 2, 1, 1], [1.2, 2, 1, 1], [-1.2, 0.6, 1, 1]], door: [1.1, 0.9, 1.7, C.teal] } });
    house(x - 7.2, z - 2.4, { w: 4.8, d: 4, h: 3.8, r: 2.1, wall: '#d6bf97', rc: C.slate, chim: [-1.2], f: { wins: [[-1.2, 2.2, 1, 1], [1.2, 2.2, 1, 1], [1.2, 0.6, 1, 1]], door: [-1.1, 0.9, 1.7, C.red] } });
    pave(x, z + 3.6, 3, 2.2); draw((g, ink) => { g.fillStyle = ink('#b5623c'); D.rect(g, -0.8, 0, 1.6, 1.3, 0.12); g.fillStyle = ink(C.gorse); D.rect(g, -0.8, 0.5, 1.6, 0.18); g.fillStyle = ink(C.ink); D.rect(g, -0.3, 1.25, 0.6, 0.22, 0.08); g.fillStyle = ink(C.teal); D.rect(g, 0.7, 0, 1.1, 0.95, 0.12); }, 3.8, 1.6, x + 2.8, z + 2.6, { name: 'cases' });
    mark(x, z - 1, 11, 5.5);
  },
  timber(x, z) {
    const beams = (w, h, tp) => (P) => P.layer((g) => { const b = 0.2; for (const y of [0, h * 0.48, h - b]) g.fillRect(-w / 2, y, w, b); const n = Math.round(w / 0.9); for (let i = 0; i <= n; i++) g.fillRect(-w / 2 + i * (w - b) / n, h * (tp ? 0.48 : 0), b, h); for (const q of [-1, 1]) D.poly(g, [[q * w * 0.5, h * 0.5], [q * w * 0.5 - q * b * 1.2, h * 0.5], [q * w * 0.36, h * 0.74], [q * w * 0.36 + q * b * 1.2, h * 0.74]]); for (const q of [-0.5, 0.5]) D.poly(g, [[q * 1.5 - b, 0], [q * 1.5 + b * 0.2, 0], [q * 1.5 + 0.7, h * 0.48], [q * 1.5 + 0.7 - b, h * 0.48]]); }, '#3d2c2b', { depth: 0.7 });
    const gab = (w, h, r) => (P) => { base(P, C.white); P.layer((g) => { const { box } = P; for (let y = 0; y < box.h; y += 1.15) g.fillRect(box.x0 - 1, y, box.w + 2, 0.18); for (let q = box.x0; q < box.x1; q += 1) g.fillRect(q, 0, 0.18, box.h); }, '#3d2c2b', { depth: 0.6 }); };
    const T = (dx, dz, w, h, r, rc, door, shop) => house(x + dx, z + dz, { w, d: 4.4, h, r, rc, wall: C.white, gable: gab(w, h, r), chim: [w * 0.25], f: { extra: (P) => { beams(w, h, true)(P); panes(P, [[-w * 0.26, h * 0.6, 0.9, 1], [w * 0.26, h * 0.6, 0.9, 1], [-w * 0.24, 0.55, 1.1, 1.2]], '#3d2c2b'); P.layer((g) => D.rect(g, w * 0.1, -1, 1, 2.9, 0.1), door); if (shop) { P.layer((g) => D.rect(g, -w * 0.4, h * 0.4, w * 0.8, 0.62, 0.08), door); P.draw((g) => text(g, shop, 0, h * 0.4 + 0.31, 0.42, C.cream, { max: w * 0.7 })); } } } });
    T(-5.6, -0.6, 4.6, 5, 2.4, '#9b5a3c', C.teal, 'WYLE COP'); T(-0.6, -1.2, 5, 6, 2.6, '#7d4a3a', C.red, 'GROPE LN'); T(4.6, -0.5, 4.8, 4.8, 2.5, '#a3664a', C.navy, 'HIGH ST');
    tower(x + 10, z - 5, { n: 4, r: 2, h: 7, rh: 6.5, wall: '#b08a72', rc: C.slate }); // St Alkmund's
    house(x + 10.2, z - 1.6, { w: 4, d: 4, h: 3, r: 2, wall: '#b08a72', t: 'stone', f: { wins: [[-1.1, 1, 0.7, 1.3], [1.1, 1, 0.7, 1.3]], door: [0, 0.8, 1.6, C.wood] } });
    pave(x, z + 3.4, 9, 2.4); lampPost(x - 8.6, z + 2.4); person(C.teal, x + 3, z + 3); person(C.heather, x + 4.2, z + 3.4, 0.58); mark(x + 1.5, z - 1, 12.5, 6);
  },
  caravan(x, z) {
    const van = (dx, dz, c, big, num) => { const w = big ? 9 : 6.4, h = big ? 3.1 : 2.6; house(x + dx, z + dz, { w, d: big ? 4.2 : 3.4, h, r: big ? 1.1 : 0.9, wall: C.cream, t: 'plank', rc: c, over: 0.3, f: { plinth: shade(c, 0.1), wins: big ? [[-3.2, 1.25, 1.7, 1.3], [-0.9, 1.25, 1.3, 1.3], [3.2, 1.35, 1.2, 1.1]] : [[-1.8, 1.1, 1.4, 1], [1.8, 1.1, 1.1, 1]], door: [big ? 1.3 : 0.2, 0.95, big ? 2.3 : 1.9, c] } }); };
    van(0, 0, C.teal, true); van(-10, -3.4, C.rust, false); van(9.8, -3.6, C.navy, false); van(1, -8, C.heather, false);
    draw((g, ink) => { g.fillStyle = ink(C.wood); D.rect(g, -0.14, 0, 0.28, 2.2); g.fillStyle = ink(C.gorse); D.rect(g, -1.1, 1.5, 2.2, 1.5, 0.3); text(g, '150', 0, 2.25, 1.15, ink(C.ink, 'print')); }, 2.6, 3.2, x - 5.6, z + 1.8, { name: '150' });
    // the deck: rails and steps
    draw((g, ink) => { g.fillStyle = ink(C.wood); D.rect(g, -3, 0, 6, 0.6); D.rect(g, -3, 1.2, 6, 0.2); for (let i = 0; i <= 10; i++) D.rect(g, -3 + i * 0.58, 0, 0.2, 1.4); }, 6.4, 1.6, x - 1.6, z + 1.8, { name: 'deck' });
    draw((g, ink) => { g.fillStyle = ink(C.wood); D.rect(g, -0.07, 0, 0.16, 2.6); g.fillStyle = ink(C.red); g.beginPath(); g.ellipse(0, 2.3, 1.7, 1.1, 0, 0, PI); g.fill(); g.fillStyle = ink(C.cream); g.beginPath(); g.ellipse(0, 2.3, 0.6, 1.1, 0, 0, PI); g.fill(); }, 3.6, 3.6, x + 6.2, z + 2, { cross: true, name: 'parasol' });
    mark(x, z - 2.6, 14, 6.8);
  },
  shop(x, z) {
    const w = 13; house(x, z - 1, { w, d: 5, h: 4.2, r: 1.4, wall: '#f0ead9', rc: '#8f9aa6', f: { frame: C.slateD, glass: '#f5d68e', wins: [[-4.6, 0.3, 2.2, 1.7], [-1.9, 0.3, 2.2, 1.7], [4.4, 0.3, 2.4, 1.7]], door: [1.4, 1.9, 2, C.slateD], sign: { s: 'TESCO', w: 7.5, h: 1.35, y: 2.55, bg: C.white, fg: C.red, o: { font: 'Georgia,serif', weight: 900 } }, extra: (P) => P.layer((g) => { for (let i = 0; i < 12; i++) D.poly(g, [[-3.5 + i * 0.6, 2.42], [-3.1 + i * 0.6, 2.42], [-3.2 + i * 0.6, 2.2], [-3.6 + i * 0.6, 2.2]]); }, C.navy, { depth: 0.4 }) } });
    carpark(x + 3, z + 3.6);
    draw((g, ink) => { g.fillStyle = ink(C.slateD); D.poly(g, [[-0.9, 1.6], [0.9, 1.5], [0.65, 0.6], [-0.65, 0.6]]); D.rect(g, -1.25, 1.55, 0.5, 0.15); D.rect(g, -0.6, 0.25, 1.2, 0.14); D.poly(g, [[-0.6, 0.6], [-0.4, 0.6], [-0.4, 0.25], [-0.6, 0.25]]); D.ell(g, -0.5, 0.18, 0.18, 0.18); D.ell(g, 0.5, 0.18, 0.18, 0.18); g.fillStyle = ink('#7fa255'); D.ell(g, -0.35, 1.8, 0.3, 0.45); g.fillStyle = ink('#e0a04a'); D.rect(g, 0, 1.45, 0.34, 1.0, 0.12); g.fillStyle = ink(C.red); D.ell(g, 0.5, 1.75, 0.28, 0.28); }, 2.8, 2.6, x - 5, z + 2.6, { name: 'trolley' });
    person(C.red, x - 6.8, z + 2.6); lampPost(x - 8.2, z + 1); mark(x, z - 1, 9.5, 5);
  },
  train(x, z) {
    const tz = z + 1.4; groundArt.push(({ g, X, Z, ppu }) => { g.fillStyle = '#b7a78e'; g.fillRect(X(x - 24), Z(tz - 1.5), 46 * ppu, 2.1 * ppu); g.fillStyle = '#7b5642'; for (let i = -24; i < 22; i += 0.95) g.fillRect(X(x + i), Z(tz - 1.4), 0.36 * ppu, 1.9 * ppu); g.fillStyle = C.slateD; for (const o of [-1.1, 0.05]) g.fillRect(X(x - 24), Z(tz + o), 46 * ppu, 0.15 * ppu); });
    house(x + 2, z - 3.6, { w: 8.4, d: 3.6, h: 3.6, r: 2, wall: '#d9b48a', t: 'plank', rc: C.slate, chim: [-2.6], f: { frame: C.red, wins: [[-3, 1, 1.1, 1.4], [3, 1, 1.1, 1.4], [-1.1, 1, 1, 1.4]], door: [0.9, 1.1, 2, C.red], awn: { w: 8.2, y: 2.95, h: 0.5, c: [C.red, C.cream] } } });
    // the engine and two coaches, driven up and down the platform
    const G = new THREE.Group(), eng = '#3f7a56';
    const body = solid([[-2.5, 0.7], [-2.5, 3.3], [-0.7, 3.3], [-0.7, 2.45], [2.5, 2.45], [2.7, 2.2], [2.7, 0.7]], 1.7, { centred: true, topAt: (i) => [eng, C.ink, eng, eng, C.red, C.ink][i], face: (P) => { base(P, eng); P.layer((g) => { for (const q of [-0.3, 0.9, 2.1]) D.rect(g, q, 1.1, 0.2, 1.5); }, C.gorse, { depth: 0.6 }); panes(P, [[-1.6, 2.1, 0.95, 0.8]], C.cream); P.layer((g) => D.rect(g, -2.6, 0.5, 5.6, 0.55), C.red); } });
    G.add(body); const chim = crossCard([[-0.28, 0], [0.28, 0], [0.28, 0.85], [0.46, 1.15], [-0.46, 1.15], [-0.28, 0.85]], { paper: H.paper, pxPerUnit: 40, paint: plain(C.ink), seed: sd++ }); chim.position.set(1.95, 2.42, 0); chim.rotation.y = 0.5; G.add(chim); smoke.push({ object: chim, offset: [0, 1.3, 0] });
    const domeC = crossCard(P2.shape.mound(rnd, { w: 0.8, h: 0.6, lobes: 1, depth: 0 }), { paper: H.paper, pxPerUnit: 40, paint: plain(C.gorse), seed: sd++ }); domeC.position.set(0.6, 2.44, 0); domeC.rotation.y = 0.5; G.add(domeC);
    const wheels = []; const wh = (wx, r) => { for (const s of [0.93, -0.93]) { const q = disc(r, C.ink, C.red); q.position.set(wx, r, s); G.add(q); wheels.push([q, r]); } }; wh(-1.8, 0.62); wh(-0.3, 0.62); wh(1.2, 0.62); wh(2.25, 0.4);
    [[-6.1, C.red], [-11, C.navy]].forEach(([o, c]) => { const b = solid([[-2.1, 0.6], [-2.1, 2.7], [-1.8, 3], [1.8, 3], [2.1, 2.7], [2.1, 0.6]], 1.7, { centred: true, topAt: (i) => (i > 0 && i < 4 ? C.cream : c), face: (P) => { base(P, c); P.layer((g) => g.fillRect(-3, 1.35, 6, 0.16), C.gorse, { depth: 0.5 }); panes(P, [[-1.35, 1.7, 0.8, 0.75], [0, 1.7, 0.8, 0.75], [1.35, 1.7, 0.8, 0.75]], C.cream); } }); b.position.x = o; G.add(b); wh(o - 1.3, 0.45); wh(o + 1.3, 0.45); });
    const h = nodeAt(G, 3.4, x + 4, tz - 0.5, { yaw: 0 }); let px = 0; H.onStep((t) => { const n = Math.sin(t * 0.28) * 4.2 * Math.min(1, h.p); G.position.x = n; for (const [q, r] of wheels) q.rotation.z -= (n - px) / r; px = n; });
    person(C.navy, x + 7.6, z - 0.8); flag(x - 4.6, z - 1.8); mark(x, z - 1.8, 20, 3); mark(x + 2, z - 4, 7, 4);
  },
  pool(x, z) {
    const px = x - 2.2, pz = z + 1; groundArt.push((t) => { t.torn(blob(px, pz, 8.6, 4.2, 0.03), '#e7d8b6'); t.water(blob(px, pz, 7, 3, 0.05), { colors: ['#7cc3c9', '#4fa3b4'], rim: C.white, edge: 'cut', markColor: rgba('#ffffff', 0.85) });
      for (const [dx, dz, c] of [[-3.8, 0.6, C.red], [1.4, 1.2, C.gorse], [3.6, -0.4, C.pink]]) { t.g.lineWidth = 0.34 * t.ppu; t.g.strokeStyle = c; t.g.beginPath(); t.g.arc(t.X(px + dx), t.Z(pz + dz), 0.55 * t.ppu, 0, 7); t.g.stroke(); t.g.lineWidth = 0.34 * t.ppu; t.g.strokeStyle = C.white; for (let k = 0; k < 4; k++) { t.g.beginPath(); t.g.arc(t.X(px + dx), t.Z(pz + dz), 0.55 * t.ppu, k * 1.57, k * 1.57 + 0.5); t.g.stroke(); } } });
    house(x + 0.6, z - 5.4, { w: 13, d: 4, h: 4, r: 2.2, wall: '#6ea9b4', rc: '#d8e0da', f: { frame: C.white, glass: '#d5ece4', wins: [[-5, 0.5, 1.9, 1.9], [-2.5, 0.5, 1.9, 1.9], [2.5, 0.5, 1.9, 1.9], [5, 0.5, 1.9, 1.9]], door: [0, 1.4, 2.1, C.navy], sign: { s: 'SPLASHAWAY BAY', w: 8.4, h: 0.95, y: 2.85, bg: C.gorse, fg: C.ink } } });
    // the slide: a tower, a wavy chute
    draw((g, ink) => { g.fillStyle = ink(C.wood); for (const q of [2.2, 3.9]) D.rect(g, q, 0, 0.28, 5); for (let y = 0.6; y < 4.6; y += 0.62) D.rect(g, 2.2, y, 1.9, 0.16); g.fillStyle = ink(C.navy); D.poly(g, [[1.8, 5], [4.5, 5], [3.15, 6.5]]); g.lineCap = 'round'; g.lineJoin = 'round'; g.fillStyle = ink(C.red); const pt = []; for (let i = 0; i <= 26; i++) { const t = i / 26; pt.push([2.6 - t * 6.4, 4.4 * (1 - t) + 0.25 + Math.sin(t * 9.4) * 0.38 * (1 - t * 0.5)]); } D.poly(g, [...pt.map(([a, b]) => [a, b + 0.5]), ...pt.slice().reverse().map(([a, b]) => [a, b - 0.42])]); g.fillStyle = ink('#f08a6a'); D.poly(g, [...pt.map(([a, b]) => [a, b + 0.28]), ...pt.slice().reverse().map(([a, b]) => [a, b - 0.1])]); for (const q of [-1.2, 0.6]) { g.fillStyle = ink(C.wood); D.rect(g, q, 0, 0.26, 2 + q * 0.6); } }, 9.4, 6.7, x + 6.4, z - 0.4, { name: 'slide', yaw: 0.06 });
    for (const [dx, dz, a] of [[-10, -0.6, C.gorse], [-7, -3, C.red]]) draw((g, ink) => { g.fillStyle = ink(C.wood); D.rect(g, -0.08, 0, 0.18, 3); g.fillStyle = ink(a); g.beginPath(); g.ellipse(0, 2.5, 1.8, 1.15, 0, 0, PI); g.fill(); g.fillStyle = ink(C.white); g.beginPath(); g.ellipse(0, 2.5, 0.65, 1.15, 0, 0, PI); g.fill(); }, 3.8, 3.8, x + dx, z + dz, { cross: true, name: 'parasol' });
    mark(x, z - 1, 13, 7);
  },
  castle(x, z) { // Criccieth: the twin-drum gatehouse on its headland, Dylan's below
    for (let i = 0; i < 4; i++) { const w = 17 - i * 1.4, h = 5.4 - i * 1.15; card(moundPts(w, h, 5, 0.08), (P) => { const c = mix('#7c9055', '#b9b47a', i * 0.26); base(P, c); P.layer(P2.shape.mound(P.r, { w: w * 0.9, h: h * 0.6, lobes: 4, depth: 0.1 }), shade(c, 0.12), { rim: 0.7 }); P.marks('tick', { color: shade(c, -0.35), alpha: 0.5, size: 0.3, units: true }); }, x + 4 + i * 0.4, z - 5.6 + i * 0.95, { yaw: 0 }); }
    const cz = z - 6.6, cren = (w, h) => { const p = [[-w / 2, 0], [w / 2, 0]]; const n = Math.round(w / 0.7); for (let i = 0; i < n; i++) { const a = w / 2 - i * w / n, b = a - w / n; const y = i % 2 ? h : h - 0.5; p.push([a, y], [b, y]); } return p; };
    for (const s of [-1, 1]) { tower(x + 4 + s * 2.2, cz, { n: 10, r: 1.75, h: 8.6, roofT: 'flat', rh: 0.1, wall: '#a8998c', rc: '#8d8178' }); }
    card(cren(3, 8.1), (P) => { base(P, '#b3a597'); tex(P, '#b3a597', 'stone'); P.layer((g) => D.rect(g, -0.8, 4.4, 1.6, 2, 0.75), C.ink); }, x + 4, cz + 0.5, { yaw: 0 }); for (const [dx, w] of [[-3.6, 5], [11.6, 5]]) card(cren(w, 6), (P) => { base(P, '#a8998c'); tex(P, '#a8998c', 'stone'); }, x + dx, cz + 0.2, { yaw: 0 });
    flag(x + 4, cz + 1.2).group.position.y = 7.6;
    house(x - 5, z + 0.4, { w: 8, d: 4.2, h: 3.6, r: 1.3, wall: C.white, rc: C.teal, f: { frame: C.teal, wins: [[-2.8, 0.7, 1.6, 1.5], [-0.8, 0.7, 1.4, 1.5], [2.9, 0.7, 1.4, 1.5]], door: [1.2, 1.1, 2, C.teal], sign: { s: 'DYLAN’S', w: 4.6, h: 0.95, y: 2.5, bg: C.teal, fg: C.cream } } });
    for (const dx of [-8, -5.4, -2.6]) draw((g, ink) => { g.fillStyle = ink(C.wood); D.rect(g, -0.08, 0, 0.16, 2.4); D.rect(g, -0.8, 0.8, 1.6, 0.16); g.fillStyle = ink(dx < -6 ? C.gorse : dx < -4 ? C.red : C.teal); g.beginPath(); g.ellipse(0, 2, 1.2, 0.8, 0, 0, PI); g.fill(); }, 2.6, 2.9, x + dx, z + 3, { scale: 0.9, name: 'table' });
    mark(x + 1, z - 2.6, 13, 7.4);
  },
  icecream(x, z) {
    house(x - 3.4, z - 0.8, { w: 7.4, d: 4.2, h: 4, r: 1.9, wall: '#f3c9c4', rc: '#8fb9ae', f: { frame: C.white, wins: [[-2.3, 0.6, 1.8, 1.5], [0, 0.6, 1.8, 1.5]], door: [2.4, 1.1, 2.1, C.teal], awn: { w: 5.4, x: -1.15, y: 2.15, h: 0.75, c: [C.red, C.cream] }, sign: { s: 'CADWALADERS', w: 6, h: 0.8, y: 3.05, bg: C.cream, fg: C.red } } });
    draw((g, ink) => { g.fillStyle = ink('#d99c55'); D.poly(g, [[-0.7, 0], [0.7, 0], [1.75, 4.2], [-1.75, 4.2]]); g.strokeStyle = ink('#a8693a', 'print'); g.lineWidth = 0.11; for (let i = -6; i < 8; i++) { g.beginPath(); g.moveTo(-2 + i * 0.7, 0); g.lineTo(i * 0.7 + 0.1, 4.1); g.moveTo(2 - i * 0.7, 0); g.lineTo(-i * 0.7 - 0.1, 4.1); g.stroke(); } g.fillStyle = ink('#e88fa0'); D.ell(g, -0.9, 4.9, 1.25, 1.15); g.fillStyle = ink('#b9d3a0'); D.ell(g, 0.95, 4.95, 1.25, 1.15); g.fillStyle = ink(C.cream); D.ell(g, 0, 6.2, 1.3, 1.2); g.fillStyle = ink('#7a4634'); D.poly(g, [[0.3, 6.9], [0.85, 6.7], [1.7, 8.6], [1.25, 8.8]]); g.fillStyle = ink(C.red); D.ell(g, -0.35, 7.45, 0.42, 0.42); for (let i = 0; i < 12; i++) { g.fillStyle = ink([C.red, C.teal, C.gorse][i % 3], 'print'); D.rect(g, -1.6 + (i * 0.73) % 3.2, 4.4 + (i * 0.57) % 2.3, 0.3, 0.11, 0.05); } }, 4.8, 9, x + 4.2, z + 0.2, { name: 'cone', yaw: 0.05 });
    pave(x - 1, z + 3, 7, 1.8, '#dccbb0'); person(C.gorse, x - 1.8, z + 2.6, 0.5); person(C.navy, x - 3, z + 2.8, 0.62);
    house(x + 10, z - 2.6, { w: 4.8, d: 4, h: 4.2, r: 2, wall: '#a9c3c9', chim: [1], f: { wins: [[-1.2, 2.5, 1, 1.1], [1.2, 2.5, 1, 1.1], [-1.2, 0.7, 1, 1.1]], door: [1.1, 0.9, 1.8, C.navy] } }); house(x - 10.4, z - 2.4, { w: 5, d: 4, h: 3.8, r: 2, wall: '#e6cf8f', chim: [-1], f: { wins: [[-1.2, 2.2, 1, 1.1], [1.2, 2.2, 1, 1.1], [1.2, 0.6, 1, 1.1]], door: [-1.1, 0.9, 1.7, C.red] } });
    mark(x, z - 1, 13.5, 5.2);
  },
  museum(x, z) {
    house(x, z - 1, { w: 9.5, d: 4.8, h: 4, r: 2.5, wall: '#a59a90', t: 'stone', chim: [-3.4, 3.4], f: { wins: [[-3.4, 1, 1.2, 1.5], [-1.6, 1, 1.1, 1.5], [3.4, 1, 1.2, 1.5]], door: [1.2, 1.3, 2.3, C.red], sign: { s: 'AMGUEDDFA · MUSEUM', w: 7.4, h: 0.75, y: 3.05, bg: C.ink, fg: C.cream } } });
    draw((g, ink) => { g.fillStyle = ink(C.stone); D.rect(g, -1.1, 0, 2.2, 1.6); D.rect(g, -1.3, 0, 2.6, 0.4); D.rect(g, -1.25, 1.5, 2.5, 0.25); g.fillStyle = ink('#5b6b5f'); D.rect(g, -0.5, 1.7, 0.4, 1.3); D.rect(g, 0.1, 1.7, 0.4, 1.3); D.poly(g, [[-0.6, 4.2], [0.6, 4.2], [0.85, 2.6], [-0.85, 2.6]]); D.poly(g, [[0.4, 4.1], [1.35, 5], [1.55, 4.75], [0.6, 3.5]]); D.ell(g, 0, 4.75, 0.5, 0.58); D.ell(g, 0, 5.05, 0.58, 0.35); }, 3.6, 5.6, x + 7.4, z + 1.4, { name: 'statue' });
    flag(x - 6.8, z + 1.6); pave(x + 1, z + 3.2, 4, 2.2); mark(x, z - 1, 10.5, 5.4);
  },
  books(x, z) {
    [[-9, '#e0b7a8', C.navy, 'SIOP'], [-4.5, '#a8c2a4', C.red, 'CAFFI'], [0, '#5f86a0', C.gorse, 'BROWSERS BOOKSHOP'], [4.5, '#e6cf8f', C.teal, 'BARA'], [9, '#c9a3b4', C.slateD, 'POST']].forEach(([dx, w, c, s], i) => house(x + dx, z - 1.6 - (i % 2) * 0.3, { w: 4.4, d: 4.2, h: i === 2 ? 5.4 : 4.6 + (i % 2) * 0.5, r: 1.9, wall: w, over: 0.1, chim: [1.2], f: { wins: [[-1.1, 3.1, 0.95, 1.1], [1.1, 3.1, 0.95, 1.1], [-0.75, 0.5, 2, 1.35]], door: [1.35, 0.9, 1.85, c], sign: { s, w: 4, h: 0.66, y: 2.2, bg: c, fg: i === 2 ? C.ink : C.cream } } }));
    // a giant open book and a stack
    draw((g, ink) => { g.fillStyle = ink(C.red); D.poly(g, [[-3, 0.2], [0, 0], [3, 0.2], [3.1, 3.2], [0, 2.9], [-3.1, 3.2]]); g.fillStyle = ink(C.cream); D.poly(g, [[-2.75, 0.45], [-0.06, 0.25], [-0.06, 3], [-1.5, 3.4], [-2.85, 3.3]]); g.fillStyle = ink('#faf1dc'); D.poly(g, [[2.75, 0.45], [0.06, 0.25], [0.06, 3], [1.5, 3.4], [2.85, 3.3]]); g.fillStyle = ink(rgba(C.ink, 0.55), 'print'); for (let i = 0; i < 6; i++) { g.fillRect(-2.45, 0.85 + i * 0.36, 2, 0.1); if (i < 3) g.fillRect(0.45, 0.85 + i * 0.36, 2, 0.1); } g.fillStyle = ink(C.slate, 'print'); D.poly(g, [[0.5, 2], [1.2, 2.95], [1.65, 2.35], [2, 2.7], [2.5, 2]]); }, 6.6, 3.6, x + 3.4, z + 2.4, { name: 'book', yaw: 0.1 });
    draw((g, ink) => { [[C.teal, 2.6], [C.gorse, 2.2], [C.heather, 2.4], [C.navy, 1.8]].forEach(([c, w], i) => { g.fillStyle = ink(c); D.rect(g, -w / 2 + (i % 2) * 0.15, i * 0.52, w, 0.56, 0.08); g.fillStyle = ink(C.cream, 'print'); g.fillRect(-w / 2 + 0.35, i * 0.52 + 0.1, 0.14, 0.36); }); }, 3, 2.2, x - 3.4, z + 2.4, { name: 'stack' });
    pave(x, z + 2.6, 11, 2); lampPost(x + 8, z + 2.2); lampPost(x - 8, z + 2.2); mark(x, z - 1, 13.5, 5.4);
  },
  harbour(x, z) {
    const p = blob(x + 2, z - 1.4, 13, 4.8, 0.05); waters.push([p, SEA]);
    [[-9, 8.6, C.white, C.navy], [-3.6, 9, '#d8a98f', C.teal], [2, 8.8, C.stone, C.red], [7.6, 9, '#b9c7b4', C.navy]].forEach(([dx, dz, w, c], i) => house(x + dx, z - dz, { w: 5, d: 4, h: 4.2 + (i % 2) * 0.8, r: 2, wall: w, t: i === 2 ? 'stone' : null, chim: [1.2], f: { wins: [[-1.4, 2.6, 1, 1.1], [1.4, 2.6, 1, 1.1], [-1.4, 0.7, 1, 1.2]], door: [1.2, 1, 1.9, c], ...(i === 2 ? { sign: { s: 'MARITIME', w: 4.2, h: 0.6, y: 1.98, bg: C.navy, fg: C.cream } } : {}) } }));
    boat(C.red, C.cream, x - 5.4, z - 1.6, 1.15, 0.2); boat(C.navy, '#e9c17a', x + 1.4, z - 2.8, 1.3, -0.1); boat(C.teal, C.cream, x + 7.4, z - 1.2, 1.1, 0.25); boat(C.white, '#d98a78', x + 11.4, z - 3, 0.85, 0.1);
    draw((g, ink) => { g.fillStyle = ink(C.stone); D.ell(g, 0, 0.5, 0.5, 0.18); g.fillStyle = ink(C.ink); D.rect(g, -1.5, 0.75, 0.3, 0.7); D.rect(g, -0.16, 0, 0.32, 3); D.rect(g, -1, 2.2, 2, 0.28, 0.1); g.beginPath(); g.arc(0, 0.95, 1.45, PI, 2 * PI); g.arc(0, 1.2, 1.1, 2 * PI, PI, true); g.fill(); D.ell(g, 0, 3.2, 0.36, 0.36); }, 3.4, 3.7, x - 9.6, z + 2.8, { name: 'anchor', yaw: 0.1 });
    for (const dx of [-5, 0, 5, 10]) draw((g, ink) => { g.fillStyle = ink(C.wood); D.rect(g, -0.22, 0, 0.44, 1.2, 0.1); g.fillStyle = ink(C.cream); D.rect(g, -0.22, 0.85, 0.44, 0.18); }, 0.6, 1.3, x + dx, z + 3.7, { name: 'bollard' });
    mark(x + 1, z - 4, 15, 8.2);
  },
  mine(x, z) {
    const layer = (w, h, dx, dz, c, hole) => { const pts = peakPts(w, h); card(pts, (P) => { peakPaint(c)(P); if (hole) { P.layer((g) => { D.rect(g, -2.1, -1, 4.2, 4.6, 0.3); }, C.wood, { depth: 1.2 }); P.layer((g) => D.rect(g, -1.5, -1, 3, 4, 0.5), '#2b1d1f', { lip: 0 }); P.draw((g) => { g.fillStyle = rgba(C.glass, 0.85); D.ell(g, 0, 2.1, 0.28, 0.36); const gr = g.createRadialGradient(0, 2, 0.1, 0, 2, 2); gr.addColorStop(0, rgba(C.glass, 0.55)); gr.addColorStop(1, rgba(C.glass, 0)); g.fillStyle = gr; g.fillRect(-1.5, 0, 3, 3); }); P.layer((g) => { for (let i = 0; i < 9; i++) { const q = (i % 2 ? 1 : -1) * (2.9 + (i * 0.7) % 2.6), y = 0.8 + (i * 1.1) % 3.4; D.poly(g, [[q, y], [q + 0.45, y + 0.5], [q + 0.9, y + 0.05], [q + 0.45, y - 0.45]]); } }, C.copper, { depth: 0.8 }); } }, x + dx, z + dz, { yaw: 0 }); };
    layer(22, 16, 1.5, -6.5, shade(W.peak, -0.12)); layer(17, 11.5, -4.5, -5, W.peak); layer(17, 11, 5.5, -3.6, shade(W.peak, -0.05)); layer(13.5, 8.6, 0, -1.6, shade(W.peak, 0.08), true);
    groundArt.push(({ g, X, Z, ppu }) => { const line = (o) => { g.beginPath(); for (let i = 0; i <= 12; i++) { const t = i / 12; g.lineTo(X(x + o + t * t * 5.5), Z(z - 1.5 + t * 4.6)); } g.stroke(); }; g.strokeStyle = '#7b5642'; g.lineWidth = 0.28 * ppu; for (let i = 0; i <= 10; i++) { const t = i / 10, cx = x + t * t * 5.5, cz = z - 1.5 + t * 4.6; g.beginPath(); g.moveTo(X(cx - 1), Z(cz + t * 0.5)); g.lineTo(X(cx + 1), Z(cz - t * 0.5)); g.stroke(); } g.strokeStyle = C.slateD; g.lineWidth = 0.14 * ppu; line(-0.6); line(0.6); });
    draw((g, ink) => { g.fillStyle = ink(C.copper); for (const [a, b, q] of [[-0.9, 1.9, 0.5], [-0.2, 2.15, 0.6], [0.6, 1.95, 0.55], [1, 1.8, 0.4]]) D.poly(g, [[a - q, b - 0.2], [a - q * 0.3, b + q * 0.8], [a + q * 0.6, b + q * 0.5], [a + q, b - 0.3]]); g.fillStyle = ink('#59606e'); D.poly(g, [[-1.6, 1.9], [1.6, 1.9], [1.2, 0.5], [-1.2, 0.5]]); g.fillStyle = ink(C.red); D.rect(g, -1.65, 1.65, 3.3, 0.25); g.fillStyle = ink(C.ink); D.ell(g, -0.8, 0.4, 0.42, 0.4); D.ell(g, 0.8, 0.4, 0.42, 0.4); }, 3.6, 2.9, x + 4.4, z + 1.7, { name: 'cart', yaw: 0.2 });
    draw((g, ink) => { g.fillStyle = ink('#c98f5f'); D.poly(g, [[-1, 0], [-1.3, 1.4], [-0.5, 2.6], [0, 1]]); g.fillStyle = ink('#8fb9a0'); D.poly(g, [[-0.3, 0], [-0.4, 2.2], [0.4, 3.5], [0.9, 2], [0.7, 0]]); g.fillStyle = ink(C.copper); D.poly(g, [[0.5, 0], [0.8, 1.6], [1.5, 2], [1.7, 0.7], [1.3, 0]]); }, 3.8, 3.7, x - 5, z + 1.6, { name: 'crystals' });
    mark(x, z - 3, 13.5, 6.4);
  },
  bridge(x, z) {
    const rx = (q) => x + 1 + Math.sin((q - z) * 0.2) * 1.4; const Lf = [], Rt = []; for (let q = -62; q <= 26; q += 1) { const w = 3.1 + Math.sin(q * 0.5) * 0.3; Lf.push([rx(q) - w, q]); Rt.push([rx(q) + w, q]); } const riv = [...Lf, ...Rt.reverse()]; waters.push([riv, { ...SEA, colors: ['#6fa5a0', '#4b8387'], rim: null, flow: PI / 2 }]);
    // the stone bridge: two leaning arches of wall with the deck between them
    const arch = () => { const w = 13, p = [[-w / 2, 0], [-4.4, 0]]; const a = (cx, r, hh) => { for (let i = 0; i <= 12; i++) { const t = PI - i / 12 * PI; p.push([cx + Math.cos(t) * r, Math.sin(t) * hh]); } }; a(-2.35, 1.95, 2.5); a(2.35, 1.95, 2.5); p.push([w / 2, 0]); for (let i = 0; i <= 20; i++) { const q = w / 2 - i / 20 * w; p.push([q, 2.6 + 1.7 * Math.cos(q / w * PI)]); } return p; };
    const B = new THREE.Group(); for (const [bz, k] of [[0, 0.02], [-2.6, -0.1]]) { const m = makeCard(arch(), { paper: H.paper, pxPerUnit: 40, seed: sd++, paint: (P) => { const c = shade('#9b948c', k); base(P, c); tex(P, c, 'stone'); P.layer((g) => { for (const cx of [-2.35, 2.35]) for (let i = 0; i <= 10; i++) { const t = PI * i / 10; g.save(); g.translate(cx + Math.cos(t) * 2.2, Math.sin(t) * 2.75); g.rotate(t); g.fillRect(-0.22, -0.26, 0.5, 0.5); g.restore(); } }, shade(c, 0.22), { depth: 0.6 }); } }); m.position.z = bz; B.add(m); }
    for (let i = 0; i < 8; i++) { const a = -6.5 + i * 1.625, b = a + 1.625, y = (q) => 1.7 + 1.7 * Math.cos(q / 13 * PI), Ld = Math.hypot(b - a, y(b) - y(a)), dx = (b - a) / Ld, dy = (y(b) - y(a)) / Ld, m = makeCard(P2.shape.rect(2.6, Ld), { paper: H.paper, pxPerUnit: 30, seed: sd++, paint: plain('#c5b79f'), folds: ['top', 'bottom', 'left', 'right'] }); m.matrixAutoUpdate = false; m.matrix.makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(dx, dy, 0), new THREE.Vector3(-dy, dx, 0)).setPosition(a, y(a), -1.3); B.add(m); }
    nodeAt(B, 4.4, x + 1, z + 0.6);
    const hs = (dx, dz, w, c, o = {}) => house(x + dx, z + dz, { w, d: 4, h: 3.5, r: 2.1, wall: '#8d8a90', t: 'stone', chim: [-w * 0.3, w * 0.3], f: { wins: [[-w * 0.3, 2, 0.9, 1], [w * 0.3, 2, 0.9, 1], [-w * 0.3, 0.5, 0.9, 1]], door: [w * 0.18, 0.95, 1.7, c] }, ...o });
    hs(-9, -1.4, 5, C.red); hs(-6.6, -7.4, 5.2, C.gorse); hs(10.4, -1.8, 5, C.teal, { wall: C.white, t: null }); hs(8, -8, 5.4, C.navy);
    for (const s of [-1, 1]) { const q = rx(roadZ(x + 1)) + s * 0; card(wallPts(7.4), (P) => { base(P, '#9b948c'); tex(P, '#9b948c', 'stone'); }, q, roadZ(x + 1) + s * 2.1, { yaw: 0, scale: 0.95 }); }
    mark(x - 8, z - 3.6, 5, 7); mark(x + 9.4, z - 4, 5.4, 7.4); mark(x + 1, z, 7.4, 3);
  },
  prom(x, z) {
    const p = blob(x + 1, z - 3.2, 14, 5, 0.06); waters.push([p, SEA]); groundArt.push(({ torn }) => torn(blob(x, z + 1.8, 13, 2, 0.05), '#ecdcb4'));
    [C.red, C.gorse, C.teal, C.pink, C.navy].forEach((c, i) => house(x - 9.4 + i * 2.75, z + 1.6, { w: 2.3, d: 2.2, h: 2.1, r: 1.1, wall: mix(c, C.cream, 0.25), t: 'plank', rc: C.cream, over: 0.16, f: { door: [0, 1.1, 1.6, C.white] } }));
    boat(C.navy, C.cream, x - 6.5, z - 3.6, 1.25, 0.1); boat(C.red, '#e9c17a', x + 0.6, z - 4.4, 1.35, -0.1); boat(C.white, C.cream, x + 6, z - 2.6, 1.2, 0.2); boat(C.teal, '#d98a78', x + 10.6, z - 4.2, 1, 0);
    draw((g, ink) => { g.fillStyle = ink(C.slateD); D.rect(g, -0.1, 0, 0.2, 1); D.rect(g, 1.9, 0, 0.2, 1); g.fillStyle = ink(C.wood); D.rect(g, -0.4, 0.75, 2.9, 0.24); D.rect(g, -0.4, 1.2, 2.9, 0.3); D.rect(g, -0.2, 0.8, 0.16, 0.7); D.rect(g, 2.1, 0.8, 0.16, 0.7); }, 5.2, 1.7, x + 6, z + 3, { name: 'bench' }); lampPost(x + 4.6, z + 2.8); lampPost(x + 10, z + 2.6);
    mark(x, z - 1.4, 15, 6.6);
  },
  mound(x, z) {
    for (let i = 0; i < 6; i++) { const k = 1 - i * 0.075, w = 13 * k, h = 8 * (1 - i * 0.14); const pts = []; for (let s = 0; s <= 22; s++) { const a = PI * s / 22; pts.push([Math.cos(a) * w / 2, Math.sin(a) ** 1.15 * h]); } card(roughen(pts), (P) => { const c = mix('#6f8a4c', '#c3bb78', i * 0.15); base(P, c); P.layer((g) => { for (let q = 0; q < 26; q++) { const a = (P.r() - 0.5) * w * 0.85, y = P.r() * h * 0.85; P2.fillLeaf(g, a, y, 0.5, PI / 2 + (P.r() - 0.5), 0.2); } }, shade(c, -0.18), { depth: 0.5 }); P.layer((g) => { g.beginPath(); for (let q = 0; q <= 20; q++) { const t = q / 20; g.lineTo((t - 0.5) * w * 0.9, h * (0.3 + 0.28 * t) + 0.3 * Math.sin(t * 6)); } for (let q = 20; q >= 0; q--) { const t = q / 20; g.lineTo((t - 0.5) * w * 0.9, h * (0.3 + 0.28 * t) - 0.5 + 0.3 * Math.sin(t * 6)); } g.fill(); }, '#e9dab4', { depth: 0.6 }); }, x - 0.6 + i * 0.15, z - 4.6 + i * 1.05, { yaw: 0 }); }
    const s = K.tree[1]; card(s.pts, null, x - 0.6, z - 4.9, { materials: s.mats, cross: true, scale: 0.5 }).group.position.y = 7.2; flag(x + 1.5, z - 4.4).group.position.y = 6.5;
    house(x - 10, z - 2, { w: 5, d: 4, h: 3.6, r: 2, wall: '#8d8a90', t: 'stone', chim: [1.4], f: { wins: [[-1.4, 2, 0.9, 1], [1.4, 2, 0.9, 1], [-1.4, 0.5, 0.9, 1]], door: [0.9, 0.9, 1.7, C.red] } }); house(x + 10, z - 2.4, { w: 5.4, d: 4, h: 3.6, r: 2, wall: '#e6d3ae', chim: [-1.4], f: { wins: [[-1.5, 2, 0.9, 1], [1.5, 2, 0.9, 1], [1.5, 0.5, 0.9, 1]], door: [-0.9, 0.9, 1.7, C.teal] } });
    draw((g, ink) => { g.fillStyle = ink(C.wood); for (let i = 0; i < 5; i++) D.rect(g, -0.9, i * 0.5, 1.8, 0.3); D.rect(g, -1.1, 0, 0.22, 3); D.rect(g, 0.88, 0, 0.22, 3); }, 2.4, 3.1, x + 2.2, z + 2, { name: 'steps' }); mark(x, z - 2, 13.5, 6);
  },
  waterfall(x, z) {
    const cl = (w, h, dx, dz, c, f) => { const p = [[-w / 2, 0], [w / 2, 0]]; for (let i = 0; i <= 12; i++) { const q = w / 2 - i / 12 * w; p.push([q, h * (0.8 + 0.2 * Math.cos(q / w * 5)) * (0.94 + rnd() * 0.1) * (i === 0 || i === 12 ? 0.6 : 1)]); } card(p, (P) => { base(P, c); P.layer((g) => { for (let i = 0; i < 26; i++) { const a = P.box.x0 + P.r() * P.box.w, y = P.r() * h, q = 0.6 + P.r(); g.fillStyle = shade(c, -0.25 + P.r() * 0.5); D.poly(g, [[a, y], [a + q * 0.5, y + q * 1.3], [a + q, y + q], [a + q * 0.8, y - q * 0.4]]); } }, c, { depth: 0.8 }); P.layer((g) => { for (let a = P.box.x0; a < P.box.x1; a += 0.9) D.ell(g, a, h * 0.97, 0.8, 0.55); }, '#7d9150'); if (f) { P.layer((g) => { g.beginPath(); for (let i = 0; i <= 14; i++) g.lineTo(-f * (0.6 + i * 0.03) + Math.sin(i * 1.7) * 0.16, h * 1.1 * (1 - i / 14)); for (let i = 14; i >= 0; i--) g.lineTo(f * (0.6 + i * 0.03) + Math.sin(i * 2.1) * 0.16, h * 1.1 * (1 - i / 14)); g.fill(); }, '#bfdcdb', { rim: 1 }); P.draw((g) => { g.lineCap = 'round'; for (let i = 0; i < 22; i++) { g.strokeStyle = i % 3 ? '#fbf6e8' : '#7fb3b8'; g.lineWidth = 0.1 + P.r() * 0.12; const a = (P.r() - 0.5) * f * 1.4, y = P.r() * h * 0.9; g.beginPath(); g.moveTo(a, y); g.lineTo(a + 0.06, y + 0.8 + P.r() * 1.6); g.stroke(); } }); } }, x + dx, z + dz, { yaw: 0 }); };
    const G = '#77807f'; cl(20, 13.5, 0, -7, shade(G, -0.12), 1.5); cl(9, 10, -6.6, -5.4, G, 0); cl(9, 9, 7, -5.2, shade(G, 0.04), 0); cl(11, 7, 0.6, -3.6, shade(G, 0.1), 2); cl(6, 4.6, -6.4, -2.2, shade(G, 0.14), 0); cl(6, 4, 6.8, -2, shade(G, 0.12), 0);
    waters.push([blob(x + 0.4, z + 0.2, 5, 2.5, 0.08), { ...SEA, colors: ['#8cc0bf', '#5c9aa0'], rim: '#cfc7b2' }]);
    card(moundPts(6, 1.3, 7, 0.3), (P) => { P.fill('#f4f1e4'); P.layer((g) => { for (let i = 0; i < 7; i++) D.ell(g, -2.4 + i * 0.8, 0.3, 0.4, 0.35); }, '#cfe4e0', { depth: 0.6 }); }, x + 0.6, z - 2.9, { yaw: 0 }); splash = [x + 0.6, z - 2.4];
    for (const [dx, dz] of [[-11, -1.6], [-13, -5], [11.4, -1.8], [13.4, -5.4], [-9, 1.4], [9.6, 1.6]]) stamp('pine', x + dx, z + dz, { scale: 1.05 }); for (const [dx, dz] of [[-5, 2], [5.6, 2.2], [-3.4, 2.9]]) stamp('rock', x + dx, z + dz); mark(x, z - 2.6, 14, 6.4);
  },
  dam(x, z) {
    waters.push([blob(x + 1, z - 15, 24, 11.6, 0.03, 70), { ...SEA, colors: ['#6f9fa6', '#4a7b88'], rim: '#b9b394' }]);
    const w = 27, h = 7.6, c = '#a39b90', n = 9, aw = w / n, pts = P2.shape.rect(w, h);
    const D1 = new THREE.Group(), f = makeCard(pts, { paper: H.paper, pxPerUnit: 34, seed: sd++, paint: (P) => { base(P, c); tex(P, c, 'stone'); P.layer((g) => { for (let i = 0; i < n; i++) { const q = -w / 2 + (i + 0.5) * aw; g.beginPath(); g.moveTo(q - aw * 0.36, 2.6); g.lineTo(q - aw * 0.36, 4.5); g.arc(q, 4.5, aw * 0.36, PI, 0, true); g.lineTo(q + aw * 0.36, 2.6); g.closePath(); g.fill(); } }, '#5d6470'); P.layer((g) => { for (let i = 0; i < n; i++) { const q = -w / 2 + (i + 0.5) * aw; D.poly(g, [[q - aw * 0.3, 2.6], [q + aw * 0.3, 2.6], [q + aw * 0.42, -1], [q - aw * 0.42, -1]]); } }, '#d7e6e0', { rim: 0.5 }); P.draw((g) => { g.strokeStyle = '#fffaf0'; g.lineWidth = 0.11; for (let i = 0; i < 90; i++) { const q = -w / 2 + (Math.floor(P.r() * n) + 0.5) * aw + (P.r() - 0.5) * aw * 0.5, y = P.r() * 1.9; g.beginPath(); g.moveTo(q, y); g.lineTo(q, y + 0.6); g.stroke(); } }); P.layer((g) => { g.fillRect(-w / 2, h - 1.15, w, 0.35); for (let i = 0; i < 44; i++) g.fillRect(-w / 2 + i * w / 44, h - 0.75, w / 88, 0.8); }, shade(c, 0.2)); } }); D1.add(f);
    const tp = makeCard(P2.shape.rect(w, 2.2), { paper: H.paper, pxPerUnit: 30, seed: sd++, folds: ['bottom', 'left', 'right'], paint: (P) => { base(P, C.road); P.draw((g) => { g.fillStyle = C.cream; for (let i = -13; i < 13; i += 1.5) g.fillRect(i, 1.04, 0.8, 0.12); }); } }); tp.rotation.x = -PI / 2; tp.position.y = h - 0.5; D1.add(tp);
    const bk = makeCard(P2.shape.rect(w, h), { paper: H.paper, pxPerUnit: 20, seed: sd++, paint: plain(shade(c, 0.05), 'stone') }); bk.position.z = -2.2; D1.add(bk); nodeAt(D1, h, x, z - 1.2);
    for (const s of [-1, 1]) tower(x + s * 7.4, z - 1.2 - 0.6, { n: 4, r: 1.5, h: 10, rh: 1.8, wall: shade(c, 0.06), rc: C.slate });
    // the straining tower: the little Gothic castle out in the lake
    tower(x + 5, z - 11, { n: 8, r: 2, h: 9.5, rh: 5.6, wall: '#b5a892', rc: '#6f9c8a' }); tower(x + 7.6, z - 10.4, { n: 6, r: 0.95, h: 8.4, rh: 3, wall: '#b5a892', rc: '#6f9c8a' });
    card(wallPts(9), (P) => { base(P, '#b5a892'); tex(P, '#b5a892', 'stone'); }, x + 11.6, z - 10.6, { scale: 0.9, yaw: 0 });
    groundArt.push((t) => t.water(blob(x, z + 1.4, 12.6, 1.7, 0.05), { ...SEA, colors: ['#8cb9b6', '#5c959c'], rim: '#cfc7b2' })); mark(x, z - 1, 15.5, 5);
  },
  town(x, z) {
    const S = '#77757f'; [[-9.4, -1.2, 5, 4.4, C.red], [-4, -1.8, 5.2, 5.2, C.gorse], [9.4, -1.4, 5.2, 4.6, C.teal], [4.2, -6.4, 5, 5, C.navy]].forEach(([dx, dz, w, h, c], i) => house(x + dx, z + dz, { w, d: 4.2, h, r: 2.1, wall: shade(S, (i - 1) * 0.06), t: 'stone', chim: [-w * 0.3, w * 0.3], f: { wins: [[-w * 0.3, h * 0.6, 0.95, 1.1], [w * 0.3, h * 0.6, 0.95, 1.1], [0, h * 0.6, 0.8, 1.1], [-w * 0.26, 0.55, 1.3, 1.2]], door: [w * 0.22, 1, 1.8, c], sign: { s: ['CAFFI', 'Y SOSPAN', 'SIOP', 'GWESTY'][i], w: w * 0.8, h: 0.55, y: 2.05, bg: c, fg: i === 1 ? C.ink : C.cream } } }));
    const cw = (P) => { base(P, '#948f95'); tex(P, '#948f95', 'stone'); const cx = (P.box.x0 + P.box.x1) / 2; P.layer((g) => D.ell(g, cx, 6.6, 0.98, 0.98), C.gorse); P.layer((g) => D.ell(g, cx, 6.6, 0.8, 0.8), C.cream); P.draw((g) => { g.strokeStyle = C.ink; g.lineWidth = 0.13; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, 7.15); g.lineTo(cx, 6.6); g.lineTo(cx + 0.36, 6.4); g.stroke(); }); panes(P, [[cx, 3.2, 0.7, 1.4]], C.cream, C.ink); };
    nodeAt(prismFold(round(4, 1.75), { h: 8.2, roof: 'pyramid', roofH: 3.4, paper: H.paper, seed: sd += 9, center: true, print: H.cardOpts(x, z), paints: { wall: cw, roof: roof(C.slate, 5) } }), 11, x + 2.4, z - 0.8);
    pave(x + 1, z + 2.6, 10, 2.2, '#b9b2a8'); lampPost(x - 6.8, z + 2); lampPost(x + 6, z + 1.8); person(C.red, x - 3, z + 2.4); person(C.teal, x - 1.9, z + 2.7, 0.56); mark(x, z - 2, 13, 6.4);
  },
  outlet(x, z) {
    [['#e8c9b0', C.red, 'SHOES'], ['#bcd0cb', C.teal, 'FASHION'], ['#efe2c0', C.navy, 'OUTLET'], ['#d9b9c6', C.heather, 'BAGS'], ['#c9d0a8', C.rust, 'TOYS']].forEach(([w, c, s], i) => house(x - 11 + i * 5.5, z - 1.6 + Math.abs(i - 2) * 0.5, { w: 5.3, d: 4, h: 4.1 + (i === 2 ? 1 : 0), r: 1.7, wall: w, rc: i % 2 ? '#a5644a' : C.slate, over: 0.12, f: { wins: [[-1.2, 0.35, 2, 1.45], [-1.2, 3 + (i === 2 ? 0.6 : 0), 0.9, 0.8], [1.3, 3 + (i === 2 ? 0.6 : 0), 0.9, 0.8]], door: [1.3, 1.3, 1.8, c], awn: { w: 4.8, y: 1.95, h: 0.45, c: [c, C.cream] }, sign: { s, w: 3.8, h: 0.62, y: 2.42, bg: c, fg: C.cream } } }));
    const bag = (c, dx, sc, m) => draw((g, ink) => { g.fillStyle = ink(shade(c, -0.3)); g.beginPath(); g.ellipse(0, 3, 0.85, 1.05, 0, 0, PI); g.ellipse(0, 3, 0.6, 0.8, 0, PI, 0, true); g.fill(); g.fillStyle = ink(c); D.poly(g, [[-1.45, 0], [1.45, 0], [1.55, 3.1], [-1.55, 3.1]]); g.fillStyle = ink(C.cream); if (m) for (const q of [-0.9, 0, 0.9]) D.rect(g, q - 0.16, 0, 0.32, 3); else D.rect(g, -1.5, 1.1, 3, 0.7); }, 3.4, 4.2, x + dx, z + 2.2, { scale: sc, name: 'bag' });
    bag(C.red, -6, 1, true); bag(C.teal, -3.5, 0.75, false); bag(C.gorse, 6.4, 0.9, false); pave(x, z + 2.4, 12, 2.2, '#d9ccb4'); person(C.pink, x + 3.6, z + 2.2); person(C.navy, x + 9.6, z + 2); mark(x, z - 1, 15, 5.2);
  },
};
let splash = null;

// ---- build: landmarks, then the printed page, then the planting --------------------------------------------------------------
day.stops.forEach((s, i) => { owner = i; const x = stopX(i) + 1.5, z = roadZ(stopX(i)) - 9.6; L[s.kind](x, z); { const fx = stopX(i) + (s.kind === 'bridge' ? 9.2 : 6.5); mark(fx, roadZ(fx) - 3.4, 4.4, 1.7); } sign(s.sign, stopX(i) - (s.sign.length > 13 ? 7 : 6.2), roadZ(stopX(i) - 6.5) - 3.6); });
owner = -1;
if (day.world === 'coast') waters.push([[...Array.from({ length: 90 }, (_, i) => { const x = -46 + i * (X1 + 98) / 89; return [x, roadZ(x) + 5.6 + Math.sin(x * 0.3) * 0.6]; }), [X1 + 60, 40], [-60, 40]], { ...SEA, rim: null, deepPts: [[-60, 12], [X1 + 60, 13], [X1 + 60, 40], [-60, 40]] }]);

const road = []; for (let x = H.bounds.x0; x <= H.bounds.x1; x += 0.5) road.push([x, roadZ(x)]);
{
  const area = (H.bounds.x1 - H.bounds.x0) * (H.bounds.z1 - H.bounds.z0), budget = PHONE ? 8e6 : 1.5e7;   // phones cap a canvas at ~16 Mpx
  const ppu = Math.min(22, Math.sqrt(budget / area) / H.frame.printScale);
  H.printGround((t) => {
    const { g, X, Z, rnd: r, torn, bandOf, line, drifts, washes, water } = t, u = t.ppu;
    const s = u / 22; washes([...W.w, ...W.w, mix(C.heather, W.g, 0.55)], { scales: [[60, 180 * s, 460 * s, 0.3], [200, 50 * s, 150 * s, 0.2], [700, 10 * s, 34 * s, 0.12]] });
    for (let i = 0; i < X1 / 9 + 8; i++) { // patchwork fields, furrowed
      const fx = -40 + i * 10 + r() * 5, fz = -22 - r() * 26, w = 8 + r() * 6, d = 5 + r() * 4, a = (r() - 0.5) * 0.5, c = [mix(W.g, '#8ea05c', 0.6), mix(W.g, C.gorse, 0.4), mix(W.g, '#b98a58', 0.45)][i % 3];
      if (!free(fx, fz, 4)) continue; const co = ([p, q]) => [fx + p * Math.cos(a) - q * Math.sin(a), fz + p * Math.sin(a) + q * Math.cos(a)];
      torn([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(co), c); g.strokeStyle = rgba(shade(c, -0.3), 0.4); g.lineWidth = 0.2 * u; for (let q = -d / 2 + 0.7; q < d / 2 - 0.3; q += 0.95) { const [a0, b0] = co([-w / 2 + 0.5, q]), [a1, b1] = co([w / 2 - 0.5, q]); g.beginPath(); g.moveTo(X(a0), Z(b0)); g.lineTo(X(a1), Z(b1)); g.stroke(); }
    }
    if (day.world === 'coast') torn([...road.map(([x, z]) => [x, z + 3.6 + Math.sin(x * 0.4) * 0.4]), [H.bounds.x1, 40], [H.bounds.x0, 40]], '#ecdcb4');
    for (const [p, o] of waters) { if (!o.rim) torn(p, '#e9ddbd'); water(p, o); }
    groundArt.forEach((f) => f(t));
    torn(bandOf(road, 2.35), '#e7dcc0'); torn(bandOf(road, 1.95), C.road); line(road, 3.1, rgba('#b8b2aa', 0.5));
    g.setLineDash([1.1 * u, 0.9 * u]); g.lineCap = 'butt'; g.strokeStyle = C.cream; g.lineWidth = 0.17 * u; g.beginPath(); road.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.stroke(); g.setLineDash([]);
    for (let i = 0; i < road.length * 7; i++) { const [x, z] = road[Math.floor(r() * road.length)]; g.fillStyle = r() < 0.5 ? rgba('#6f6a68', 0.4) : rgba('#f4ecdc', 0.5); g.beginPath(); g.arc(X(x + r()), Z(z + (r() - 0.5) * 3.5), (0.04 + r() * 0.05) * u, 0, 7); g.fill(); }
    const wet = (px, py) => { const x = px / u + H.bounds.x0, z = py / u + H.bounds.z0; return Math.abs(z - roadZ(x)) < 2.6 || waters.some(([p]) => inPoly(x, z, p)); };
    drifts((x, y) => { if (wet(x, y)) return; if (r() < 0.7) { g.strokeStyle = rgba(r() < 0.5 ? '#6c7c4a' : '#a5703f', 0.7); g.lineWidth = 0.07 * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 0.15 * u, y - (0.22 + r() * 0.24) * u); g.stroke(); } else { g.fillStyle = pick([C.cream, C.gorse, C.heather]); for (let q = 0; q < 5; q++) { const a = q / 5 * 6.283; g.beginPath(); g.arc(x + Math.cos(a) * 0.1 * u, y + Math.sin(a) * 0.1 * u, 0.075 * u, 0, 7); g.fill(); } } });
  }, { ppu, seed: 20 + DAY });
}

// far to near: slate peaks, foothills, woods, the verge, low gorse along the near edge
rnd = P2.rng(900 + DAY);
const XA = -34, XB = X1 + 36, big = day.world === 'mountain' || day.world === 'forest' ? 1.12 : day.world === 'golden' ? 0.72 : 0.92;
for (let x = XA, i = 0; x < XB; x += 8, i++) { const z = -24.5 - (i % 3) * 3.6 + R(-0.8, 0.8); if (free(x, z, 1.5)) { stamp('peak', x, z, { scale: big * R(0.85, 1.15) }); } }
for (let x = XA + 4; x < XB; x += 9) { const z = -21 + R(-1, 1); if (free(x, z, 3)) { stamp('foot', x, z, {}); mark(x, z, 6, 1.4); } }
const lush = (x, z) => 0.5 + 0.28 * Math.sin(x * 0.16 + DAY) * Math.sin(z * 0.2 + 1) + 0.2 * Math.sin(x * 0.29 + z * 0.17);
const tall = [];
for (let z = -50; z <= -5; z += 3) for (let x = XA; x <= XB; x += 3) {
  const px = x + R(-1.4, 1.4), pz = z + roadZ(x) * 0.6 + R(-1.4, 1.4), l = lush(px, pz), far = pz < -24; if (far && rnd() < 0.6) continue;
  const si = Math.max(0, Math.min(N - 1, Math.round(px / GAP))), behind = pz < roadZ(px) - 15 || (pz < roadZ(px) - 6 && Math.abs(px - stopX(si) - 1.5) > 12.4);   // nothing tall in front of a place
  if (l > 1 - W.trees - (far ? 0.2 : 0) - 0.12 && behind && free(px, pz, 1.6) && tall.every(([a, b]) => Math.hypot(a - px, b - pz) > 4.6)) { tall.push([px, pz]); stamp(rnd() < W.pines ? 'pine' : 'tree', px, pz); }
  else if (free(px, pz, 0.8) && rnd() < 0.78) { const k = pick(['bush', 'bush', 'gorse', 'bracken', 'rock', 'tuft', 'sheep', 'bracken']); stamp(k, px, pz, { scale: R(0.85, 1.1) }); if (rnd() < 0.5 && free(px + 2, pz + 0.9, 0.3)) stamp(pick(['tuft', 'bracken', 'rock']), px + 1.9, pz + 0.9, { scale: R(0.55, 0.75) }); }
}
for (let x = XA; x < XB; x += 2.6) { const z = roadZ(x) - 3.6 + R(-0.5, 0.3); if (free(x, z, 0.3)) stamp(pick(['tuft', 'bush', 'bracken', 'rock', 'gorse']), x, z, { scale: R(0.5, 0.75) }); }
const beach = day.world === 'coast';
for (let x = XA; x < XB; x += 2.9) { const z = roadZ(x) + R(3.4, 4.4); if (free(x, z, 0.2) && rnd() < 0.8) stamp(pick(['tuft', 'bracken', 'tuft', 'rock']), x, z, { scale: R(0.45, 0.65) }); }
if (!beach) { for (let x = XA; x < XB; x += 6.3) { const z = roadZ(x) + 5.7; if (free(x, z, 0.6) && rnd() < 0.75) { stamp('wall', x, z); } }
  for (const [a, b] of [[8, 0.85], [11.2, 1.1], [15, 1.4], [19, 1.6]]) for (let x = XA + a; x < XB; x += 4.6) { const px = x + R(-1, 1), pz = roadZ(x) + a + R(-0.8, 0.8); if (free(px, pz, 0.6) && rnd() < 0.82) stamp(a < 10 && rnd() < 0.25 ? 'sheep' : pick(['bush', 'gorse', 'bracken', 'bush', 'rock']), px, pz, { scale: b * R(0.85, 1.1) }); } }
else for (let i = 0, x = XA + 6; x < XB; x += 9, i++) boat([C.red, C.navy, C.teal, C.white][i % 4], [C.cream, '#e9c17a', C.cream, '#d98a78'][i % 4], x, roadZ(x) + 10 + R(-0.6, 3), R(0.62, 0.8), R(-0.2, 0.2));

// ---- the car: a folded paper hatchback, luggage on the roof, four faces at the windows ------------------------------------------
const car = new THREE.Group(), carIn = new THREE.Group(), wheels = [];
{
  const c = C.red, prof = [[-2.5, 0.55], [-2.6, 1.6], [-2.2, 2.95], [0.75, 2.95], [1.65, 1.75], [2.75, 1.55], [2.85, 0.55]];
  const kids = [[-1.55, '#4a2e26', '#eebb3e'], [-0.85, '#6a4030', '#e88fa0'], [0.35, C.navy, '#3f78b5']], kids2 = [[-1.55, '#6a4030', '#e88fa0'], [-0.85, '#4a2e26', '#eebb3e'], [0.35, C.gorse, C.red]];
  const faceP = (P, rear) => { const m = rear ? -1 : 1; base(P, c); P.layer((g) => { g.fillRect(-4, -1, 8, 1.85); }, shade(c, -0.22));
    P.layer((g) => { D.poly(g, [[-2.12 * m, 1.72], [-1.88 * m, 2.72], [-0.36 * m, 2.72], [-0.36 * m, 1.72]]); D.poly(g, [[-0.14 * m, 1.72], [-0.14 * m, 2.72], [0.64 * m, 2.72], [1.32 * m, 1.72]]); }, '#cfe3df');
    P.draw((g) => { g.save(); g.beginPath(); g.rect(-2.2, 1.72, 4.4, 1); g.clip(); for (const [x, hair, top] of rear ? kids2 : kids) { g.fillStyle = top; D.ell(g, x * m, 1.62, 0.36, 0.3); g.fillStyle = hair; D.ell(g, x * m, 2.22, 0.35, 0.36); g.fillStyle = '#f0c79f'; D.ell(g, x * m, 2.14, 0.29, 0.3); g.fillStyle = C.ink; D.ell(g, x * m - 0.1, 2.16, 0.035, 0.05); D.ell(g, x * m + 0.1, 2.16, 0.035, 0.05); g.strokeStyle = '#8c3d33'; g.lineWidth = 0.04; g.beginPath(); g.arc(x * m, 2.08, 0.1, PI * 1.1, PI * 1.9); g.stroke(); } g.restore(); g.strokeStyle = rgba(C.ink, 0.45); g.lineWidth = 0.05; g.beginPath(); g.moveTo(-0.25 * m, 2.72); g.lineTo(-0.25 * m, 0.75); g.stroke(); g.fillStyle = C.cream; g.fillRect(-0.75 * m - 0.17, 1.36, 0.34, 0.1); g.fillRect(0.3 * m - 0.17, 1.36, 0.34, 0.1); });
    P.layer((g) => D.ell(g, 2.6 * m, 1.2, 0.24, 0.2), C.glass); P.layer((g) => D.rect(g, -2.55 * m - 0.14, 1.05, 0.28, 0.42), '#8e2420'); P.layer((g) => { for (const x of [-1.6, 1.75]) D.ell(g, x * m, 0.55, 0.72, 0.72); }, '#3b2a2c', { lip: 0.3 }); };
  const glassP = (P) => { base(P, c); P.layer((g) => D.rect(g, -0.85, 0.14, 1.7, P.box.h - 0.28, 0.1), '#cfe3df'); };
  carIn.add(solid(prof, 2.2, { centred: true, face: faceP, topAt: (i) => [c, glassP, c, glassP, c, c][i] }));
  for (const x of [-1.6, 1.75]) for (const s of [1.17, -1.17]) { const w = disc(0.56, '#34282b', C.cream); w.position.set(x, 0.56, s); carIn.add(w); wheels.push(w); }
  for (const [x, w, h, col, st2] of [[-1.35, 1.35, 0.75, '#b5743c', C.gorse], [-0.05, 1.05, 0.55, C.teal, C.cream]]) { const b = solid([[-w / 2, 0], [-w / 2, h], [w / 2, h], [w / 2, 0]], 1.4, { centred: true, top: col, face: (P) => { base(P, col); P.layer((g) => { g.fillRect(-w * 0.3, -1, 0.14, 3); g.fillRect(w * 0.3 - 0.14, -1, 0.14, 3); }, st2, { depth: 0.6 }); } }); b.position.set(x, 3.0, 0); carIn.add(b); }
  car.add(carIn); scene.add(car); carIn.scale.setScalar(0.98);
}
const family = PEOPLE.map((fn, i) => { owner = -2; const h = draw(fn, 2.8, 4, i * 1.7, 0, { name: 'person' + i, yaw: 0, scale: i < 2 ? 0.86 : 0.92, sway: 0.25 }); h.family = true; return h; });

// ---- life: leaves, gulls or kites, smoke, sheep that graze ------------------------------------------------------------------------
const life = createLife({ scene, camera: H.camera, heroHeight: 3.2, seed: 7 + DAY });
if (day.world !== 'coast') life.fallers({ count: PHONE ? 22 : 38, cut: 'leaf', colors: W.leaf.concat(C.gorse) });
life.flock({ size: beach ? 6 : 4, every: 16, cross: 13, height: 3.4, colors: beach || DAY === 3 ? ['#f6f1e6', '#dcd9d2'] : ['#8c4a34', '#6b4534'] });
life.cloudShadows({ count: 3, alpha: 0.1 });
if (smoke.length) life.puffs({ at: smoke.slice(0, 16), perEmitter: 3 });
if (splash) life.puffs({ at: [[splash[0] - 1, 0.6, splash[1]], [splash[0] + 1.2, 0.6, splash[1]]], perEmitter: 4, colors: ['#f6f6ee', '#dcebe8'], rise: 0.3 });
const pops = life.bursts({ colors: [C.red, C.gorse, C.teal, C.cream, C.pink] });
creatures.slice(0, 40).forEach((h) => life.critter(h.group, { behaviour: 'graze', roam: 0.9 }));

// ---- the drive ---------------------------------------------------------------------------------------------------------------------
const S = { x: -9, v: 0, to: 0, at: -1, playing: true, dwell: 0, heading: 1, yawU: 0, pitU: 0, zoom: 1, wait: parent !== window, t0: 0 };
const tell = (m) => { try { if (parent !== window) parent.postMessage({ ...m, day: +new URLSearchParams(location.search).get('day') || 1 }, location.origin); } catch { /* standalone */ } };
const famX = (i) => stopX(i) + (day.stops[i].kind === 'bridge' ? 6.6 : 3.9);
const slope = (x) => (roadZ(x + 0.2) - roadZ(x - 0.2)) / 0.4;
const raise = (h, o, d) => { h.up = o; H.fold(h, o, d); };
function arrive(i) {
  S.at = i; S.dwell = 0; tell({ t: 'stop', i });
  const bx = famX(i); family.forEach((h, k) => { const x = bx + k * 1.75, z = roadZ(x) - 3.2 - (k % 2) * 0.25; h.group.position.x = x; h.group.position.z = z; h.x = x; h.z = z; raise(h, true, 0.15 + k * 0.13); });
}
function leave() { if (S.at < 0) return; family.forEach((h, k) => raise(h, false, k * 0.05)); tell({ t: 'leave', i: S.at }); S.at = -1; }
function go(i) { i = Math.max(0, Math.min(N - 1, i)); if (i === S.at) return; leave(); S.to = i; }
H.onStep((t, dt) => {
  if (!dt) return; if (S.wait) { S.t0 = t; car.position.set(S.x, 0.05, roadZ(S.x)); car.rotation.y = -Math.atan(slope(S.x)); return; } t -= S.t0;
  const goal = stopX(S.to), d = goal - S.x, dir = Math.sign(d) || 1;
  if (S.at < 0 && t > 0.9) {
    const far = Math.abs(d) > GAP * 1.4 ? 26 : 9.5, want = Math.min(far, Math.sqrt(2 * 7 * Math.abs(d)) + 0.12) * dir;
    S.v += Math.max(-9 * dt, Math.min(9 * dt, want - S.v)); if (Math.abs(want) < Math.abs(S.v) && Math.sign(want) === Math.sign(S.v)) S.v = want;
    const nx = S.x + S.v * dt; if (Math.abs(d) < 0.06 || (goal - nx) * d < 0 && Math.abs(S.v) < 4) { S.x = goal; S.v = 0; arrive(S.to); } else S.x = nx;
    for (const w of wheels) w.rotation.z -= S.v * dt / 0.56;
  } else if (S.at >= 0 && S.playing) { S.dwell += dt; if (S.dwell > 6.5) { if (S.at < N - 1) go(S.at + 1); else if (!S.ended) { S.ended = true; tell({ t: 'end' }); } } }
  const hd = S.v < -0.4 ? -1 : S.v > 0.4 ? 1 : S.at >= 0 ? 1 : Math.sign(S.heading) || 1; S.heading += (hd - S.heading) * (1 - Math.exp(-dt * 5));
  car.position.set(S.x, 0.05, roadZ(S.x)); car.rotation.y = -Math.atan(slope(S.x)) + (1 - S.heading) * PI / 2;
  const k = Math.min(1, Math.abs(S.v) / 8); carIn.position.y = Math.abs(Math.sin(S.x * 1.9)) * 0.07 * k; carIn.rotation.z = Math.sin(S.x * 1.3) * 0.012 * k;
  // the page opens ahead of the car; what lies far along the road is not drawn at all
  const half = 21 * Math.max(0.62, H.frame.wide) + 1, edge = S.x + (t < 0.4 ? -60 : half * 0.82), cx = S.x;
  for (const h of all) {
    if (h.family) continue; const gx = h.stop >= 0 ? stopX(h.stop) - 5 + (h.x - stopX(h.stop)) * 0.35 : h.x;
    if (!h.up && !h.tapped && gx < edge && h.x > cx - half * 2.6) raise(h, true, 0.05 + Math.min(1, Math.max(0, (h.z + 34) / 50)) * 0.1 + (h.id % 7) * 0.045 + (h.stop >= 0 ? 0.25 : 0) + (t < 2 ? Math.abs(h.x - cx) * 0.03 : 0));
    const vis = Math.abs(h.x - cx) < half * 2.3 + (h.z < -20 ? 12 : 0); if (h.group.visible !== vis) h.group.visible = vis;
  }
  life.update(dt, H.target);
});

// ---- the camera: beside the car, easing in on each place; drag to look round, pinch or wheel to come closer ---------------------------
const WIDE = { castle: [10, -3.4, 1.6], waterfall: [10, -3, 1.6], dam: [15, -5.4, 1.8], mine: [12, -3.4, 1.8], mound: [5, -1.5, 1], bridge: [5, -1.2, 0.6, 2], timber: [5, -1.2, 0.8], harbour: [4, -1.4, 0.4], prom: [2, -0.6, 0], town: [5, -1.2, 0.8] };   // dist, z, y, and x on a phone: taller places get a wider shot
const look = new THREE.Vector3(-9 + 3, 2, -4), cam = { yaw: -9, pit: 50, dist: 70 }, shadowAt = new THREE.Vector3(1e3, 0, 0);
H.setCameraController((t, dt, ctx) => {
  const tallF = H.frame.aspect < 1, at = S.at >= 0, wd = (at && WIDE[day.stops[S.at].kind]) || [0, 0, 0], e = 1 - Math.exp(-dt * (at ? 1.5 : 2.6));
  const tx = S.x + (at ? 1.2 + (tallF && wd[3] || 0) : tallF ? 2 : 4.5), tz = roadZ(S.x) + (at ? -5.6 : -3.8) - (tallF ? 1.5 : 0) + wd[1];
  look.x += (tx - look.x) * e; look.z += (tz - look.z) * e; look.y += ((at ? 2.6 : 1.8) + wd[2] - look.y) * e;
  const drift = Math.sin(t * 0.17) * 3.2;
  cam.yaw += ((at ? drift + 3 : -5) + S.yawU - cam.yaw) * (1 - Math.exp(-dt * 2.4)); cam.pit += ((tallF ? 45 : at ? 37 : 41) + S.pitU - cam.pit) * (1 - Math.exp(-dt * 1.8)); cam.dist += ((at ? 48 + wd[0] : 54) * S.zoom * (tallF ? 1.08 : 1) - cam.dist) * (1 - Math.exp(-dt * 1.5));
  if (!dragging) { S.yawU *= Math.exp(-dt * 0.25); S.pitU *= Math.exp(-dt * 0.25); }
  const y = cam.yaw * PI / 180, p = cam.pit * PI / 180; ctx.target.copy(look);
  ctx.camera.position.set(look.x + Math.sin(y) * Math.cos(p) * cam.dist, look.y + Math.sin(p) * cam.dist, look.z + Math.cos(y) * Math.cos(p) * cam.dist); ctx.camera.lookAt(look);
  ctx.setFocus(look.x, 2.2, look.z + 1 - wd[1] * 0.5);
  if (shadowAt.distanceTo(look) > 1.5) { shadowAt.copy(look); ctx.fitShadow(ctx.lights, shadowAt); }
});
let dragging = false;
{
  const el = H.renderer.domElement, P = new Map(); let moved = 0, pinch = 0; const ray = new THREE.Raycaster();
  el.addEventListener('pointerdown', (e) => { P.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture?.(e.pointerId); dragging = true; moved = P.size > 1 ? 99 : 0; pinch = 0; });
  el.addEventListener('pointermove', (e) => { const a = P.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1]; P.set(e.pointerId, [e.clientX, e.clientY]);
    if (P.size === 2) { const [p, q] = [...P.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch) S.zoom = Math.max(0.62, Math.min(1.25, S.zoom * pinch / d)); pinch = d; return; }
    moved += Math.abs(dx) + Math.abs(dy); S.yawU = Math.max(-30, Math.min(30, S.yawU - dx * 0.14)); S.pitU = Math.max(-11, Math.min(16, S.pitU + dy * 0.1)); });
  const up = (e) => { if (!P.delete(e.pointerId)) return; dragging = P.size > 0; pinch = 0; if (moved > 7 || e.type === 'pointercancel') return;
    const r = el.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }, H.camera);
    const hit = ray.intersectObjects(all.filter((h) => h.group.visible && h.up).map((h) => h.group), true)[0], h = hit?.object.userData.h; if (!h || h.tapped) return;   // tap: it folds flat and springs back up
    h.tapped = true; raise(h, false, 0); const b = hit.point; pops.spawn(b, { count: 14 }); setTimeout(() => { raise(h, true, 0); h.tapped = false; }, 950); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', (e) => { e.preventDefault(); S.zoom = Math.max(0.62, Math.min(1.25, S.zoom * Math.exp(e.deltaY * 0.0012))); }, { passive: false });
  addEventListener('keydown', (e) => { if (e.code === 'ArrowRight') tell({ t: 'key', k: 1 }); if (e.code === 'ArrowLeft') tell({ t: 'key', k: -1 }); });
}
H.start();
window.__world = { go, S, begin: (i = 0) => { if (i) { S.x = stopX(i) - 9; S.to = i; look.x = S.x + 3; } S.wait = false; }, setPlaying: (p) => { S.playing = p; S.dwell = 0; }, unlock: () => dispatchEvent(new Event('keydown')), n: N };
requestAnimationFrame(() => requestAnimationFrame(() => tell({ t: 'ready', n: N })));
