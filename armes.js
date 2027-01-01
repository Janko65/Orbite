// ===== « Élite » : l'armement =====
// Six armes, deux par croiseur (différentes). Le laser et la boule sont dans elite.js ; ici, les quatre autres : la salve, la torpille, les
// mines et le harpon. Projectiles : elA.pr (chez l'hôte en ligne ; les invités les reçoivent, voir enligne.js). Puis le choix des armes et la
// place des trois boutons (modale du croiseur), leur dessin, et ce qu'en font les adversaires.

// ch : charge (s) ; rl : recharge (s) ; rg : portée (m)
const ARM = [
  { n: 'Laser', d: 'Instantané et précis. Fatal sur la zone vitale.', ch: 2, rl: 12, rg: 2600 },
  { n: 'Boule', d: 'Lente, elle coupe très large et traverse les planètes.', ch: 2, rl: 20, rg: 2600 },
  { n: 'Salve', d: 'Trois tirs rapides, à courte portée. Ouvre la coque, puis achève.', ch: 1, rl: 9, rg: 800 },
  { n: 'Torpille', d: 'Suit sa cible pendant 10 s, en tournant large.', ch: 1.5, rl: 12, rg: 950 },
  { n: 'Mines', d: 'Lâchées derrière toi, 3 au plus, invisibles pour les autres. Une coque approche : la mine apparaît, dérive vers elle et saute. Les tiennes peuvent te blesser.', ch: 0, rl: 9, rg: 0 },
  { n: 'Harpon', d: 'Son câble électrocute la cible et la paralyse 10 s, sauf s’il est coupé.', ch: 1.2, rl: 30, rg: 520 }];
const ARM_S = ['tL', 'tB', 'tV', 'tT', 'tM', 'tA'], ARM_H = ['hL', 'hB', 'hV', 'hT', 'hM', 'hA']; // (statistiques : tirs, tirs réussis)
const ARM_KT = ['kL', 'kB', 'kV', 'kT', 'kM', 'kA']; // (et croiseurs détruits)
const ARM_V = 560, ARM_TV = 95, ARM_TW = 0.6, ARM_TL = 10, ARM_ML = 60, ARM_HV = 520, ARM_HL = 10, ARM_HD = 850; // salve : vitesse ; torpille : vitesse, virage (rad/s), durée ; mine : durée ; harpon : vitesse, durée de la paralysie, longueur du câble
const ARM_M = { d: 210, a: 36, f: 4.5, c: 40, k: 62, z: 150 }; // mine : invisible pour les autres, elle se réveille quand une coque passe à moins de d mètres ; elle apparaît, dérive vers elle (accélération a) et saute à c mètres, ou au bout de f secondes ; une coque à moins de k mètres est détruite, à moins de z elle perd des zones
const elCh = s => ARM[+s.md].ch;
const armSum = (t, K) => K.reduce((a, k) => a + t(k), 0);

// ----- les trois boutons [de côté, en biais, au-dessus] : Gamma à la place choisie par le joueur, et deux armes tirées au sort à chaque bataille, pour tout le monde -----
// le multiplicateur de score d'un duo : plus ses armes sont difficiles à manier, plus tout ce qu'on marque avec rapporte. (Il ne compte jamais pour désigner un vainqueur à égalité, voir elRaw)
const ARM_C = [0, 1, 2, 0, 4, 3], armMul = w => { const [a, b] = w; return ARM_C[a] + ARM_C[b] === 7 ? 2.5 /* mines et harpon : rien pour attaquer directement */ : (10 + ARM_C[a] + ARM_C[b]) / 10; };
let armG = 0; { const o = elJ('orbite-elite-armes'), p = Array.isArray(o) ? o.indexOf('g') : -1; if (p >= 0 && p < 3) armG = p; } // place de Gamma
const armSlots = () => [2, 1, 0].filter(p => p !== armG); // places des deux armes : la première est la plus haute
let armR = null; // le prochain duo
const armMine = () => armR || (armR = armRnd());
function armNext(w) { do armR = armRnd(); while (w.includes(armR[0]) && w.includes(armR[1])); } // (jamais deux fois de suite le même duo)
const armPair = w => Array.isArray(w) && w.length === 2 && w[0] !== w[1] && w.every(q => Number.isInteger(q) && q >= 0 && q < ARM.length) ? [w[0], w[1]] : [0, 1];
const armRnd = () => { const a = elInt(ARM.length); let b = elInt(ARM.length - 1); if (b >= a) b++; return [a, b]; };
const armAt = p => { const sg = elLeft ? 1 : -1, x = ctrl.x, y = ctrl.y, r = ctrl.r; return p === 2 ? { x, y: y - r - 44, r: 22 } : p === 1 ? { x: x + sg * (r + 50) * 0.72, y: y - (r + 50) * 0.69, r: 22 } : { x: x + sg * (r + 52), y, r: 22 }; }; // au-dessus du cercle des commandes, sous le pouce entre les deux, à côté

// ----- tirer -----
const armPr = (o, t) => (elA.pr || []).filter(q => q.el === o && q.t === t && !q.end);
const armHeld = s => (elA.pr || []).some(q => q.t === 5 && !q.end && q.el === s && !q.h && q.bh === undefined); // son harpon est parti, pas encore accroché : aucun autre tir
const armPar = s => !!elA && !!elA.pr && elA.pr.some(q => q.t === 5 && !q.end && q.h === s); // électrocuté par le câble d'un harpon : plus aucune commande
function armAdd(t, s, x, y, vx, vy, o = {}) { const A = elA; A.pr = A.pr || []; A.prN = (A.prN || 0) + 1; const q = { id: A.prN, t, el: s, k: s.k, cid: s.c.id, x, y, px: x, py: y, vx, vy, a: Math.atan2(vy, vx), t0: wt, end: 0, ...o }; A.pr.push(q); return q; }
function armDrop(s) { // une mine, lâchée derrière
  const c = s.c; if (c.dead || c.suck || s.z & 2 || wt < s.rl[4] || s.ch !== null || armHeld(s) || armPar(s)) return; const l = armPr(s, 4); if (l.length >= 3) armEnd(l[0]);
  s.rl[4] = wt + elRld(4); const hx = Math.cos(c.a), hy = Math.sin(c.a), d = c.len / 2 + 20; elZ(s, 'tM'); armAdd(4, s, c.x - hx * d, c.y - hy * d, c.dvx * 0.55 - hx * 26, c.dvy * 0.55 - hy * 26, { a: Math.random() * 6.28, w: elRnd(-0.5, 0.5) });
}
function armFire(s) { // (elFire a déjà lancé la recharge)
  const c = s.c, [x, y] = elNose(c), hx = Math.cos(c.a), hy = Math.sin(c.a);
  if (s.md === 2) { s.sv = { n: 3, t: wt, wo: new Map(), el: s }; return; }
  if (s.md === 3) { let tg = s.on || null; if (!tg) { let m = 0.7; for (const o of elA.ships) { if (o === s || o.c.dead || !o.c.in || !elView(c, o.c)) continue; const e = Math.abs(elWrap(Math.atan2(o.c.y - y, o.c.x - x) - c.a)); if (e < m) { m = e; tg = o; } } } armAdd(3, s, x + hx * 24, y + hy * 24, c.dvx + hx * 45, c.dvy + hy * 45, { a: c.a, v: Math.max(45, c.dvx * hx + c.dvy * hy + 40), tg }); armSmoke(x, y, c.dvx, c.dvy, hx, hy, 12); return; }
  if (s.md === 5) armAdd(5, s, x, y, hx * ARM_HV, hy * ARM_HV, { a: c.a, h: null });
}
function armSmoke(x, y, vx, vy, hx, hy, n) { for (; n > 0; n--) { const a = Math.random() * 6.28, v = elRnd(4, 26), f = elRnd(0.5, 1.3), g = 90 + elInt(70); particles.push({ x, y, vx: vx * 0.6 + Math.cos(a) * v + hx * 14, vy: vy * 0.6 + Math.sin(a) * v + hy * 14, life: f, max: 1.3, rgb: `${g},${g},${g + 6}`, sz: elRnd(0.9, 1.9) }); } }
function armEnd(q, boom = false) { if (q.end) return; q.end = wt; if (boom) { const o = q.t === 4 ? q.tg && q.tg.c : null, dx = o ? o.x - q.x : q.vx, dy = o ? o.y - q.y : q.vy, l = hyp(dx, dy) || 1; armBoom(q.x, q.y, q.t === 4 ? 84 : 38, 0, 0, dx / l, dy / l, q.el.c.las, q.t === 4 ? o ? 0.35 : 0 : 0.7); if (q.t === 4) armBlast(q); else armQuake(q, 60, 34); } else if (q.t === 3 || q.fu) armBoom(q.x, q.y, 14, 0, 0, 0, 0, q.el.c.las, 0); }
const armMix = (c, k) => c.split(',').map(v => Math.round(+v + (255 - v) * k)).join(','); // une couleur éclaircie
function armBoom(x, y, R, vx, vy, hx = 0, hy = 0, las = '255,164,72', dir = 0) { // une explosion : l'éclair, la boule de feu, l'onde, puis les éclats. hx, hy : le sens de l'impact ; dir : la part des éclats qui partent dans ce sens. Les éclats rebondissent (armSparks)
  const t0 = performance.now(), a0 = Math.atan2(hy, hx), x0 = x - hx * 9 * (dir > 0.5), y0 = y - hy * 9 * (dir > 0.5), L2 = armMix(las, 0.5); flashes.push({ x, y, r: R * 1.5, t0, rgb: '255,255,255', dur: 170 }, { x, y, r: R * 2.6, t0, rgb: '255,164,72', dur: 460 }); if (R > 20) flashes.push({ x, y, r: R * 3, t0, rgb: L2, dur: 520, ring: true });
  for (let k = Math.round(14 + R * 1.5); k > 0; k--) { // les éclats : des pixels de métal, comme quand un croiseur se brise. Brûlants d'abord, ils refroidissent, dérivent et restent
    const d = Math.random() < dir, a = d ? a0 + (Math.random() + Math.random() + Math.random() - 1.5) * 0.85 : Math.random() * 6.283, v = elRnd(0.12, 1) ** 2 * (50 + Math.min(230, R * 3)) * (d ? 1.35 : 0.9) + 7, hot = k % 5 < 3, g = 62 + elInt(70), p = { x: x0, y: y0, vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, life: Infinity, max: 1, rgb: hot ? MOLT[elInt(4)] : `${g},${g + 4},${g + 9}`, sz: elRnd(0.6, 1.5), grav: true, slide: true, cru: true, nq: 1, bo: 4 }; if (hot) p.magma = Math.random() * 0.3; particles.push(p); }
  for (let k = Math.round(6 + R * 0.5); k > 0; k--) { const a = dir ? a0 + elRnd(-1.1, 1.1) : Math.random() * 6.283, v = elRnd(40, 120 + R * 2), f = elRnd(0.3, 1); particles.push({ x: x0, y: y0, vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, life: f, max: 1, rgb: k % 2 ? las : L2, sz: elRnd(0.7, 1.3), bo: 3 }); } // (le plasma, lui, s'éteint)
}
function armSparks() { // les éclats des explosions rebondissent sur les astres et sur les coques (bo : rebonds restants)
  let n = 0; for (const p of particles) if (p.bo > 0 && p.life > 0) n++; if (!n) return; const S = elA.ships.filter(s => !s.c.dead && s.c.in), V = B.filter(b => b && !b.gone);
  for (const p of particles) { if (!(p.bo > 0) || p.life <= 0) continue; let nx = 0, ny = 0, ox = 0, oy = 0;
    for (const b of V) { const dx = p.x - b.x, dy = p.y - b.y, d2 = dx * dx + dy * dy; if (d2 > b.r * b.r) continue; if (b.star || b.bh) { p.life = 0; break; } const d = Math.sqrt(d2) || 1, r = surfR(b, dx, dy); if (d >= r) continue; nx = dx / d; ny = dy / d; ox = b.vx || 0; oy = b.vy || 0; p.x = b.x + nx * (r + 0.5); p.y = b.y + ny * (r + 0.5); break; }
    if (!nx && !ny && p.life > 0) for (const s of S) { const c = s.c; if (!cruInside(c, p.x, p.y, 0)) continue; for (let k = 0; k < 8; k++) { const X = Math.cos(k * 0.785), Y = Math.sin(k * 0.785); if (!cruInside(c, p.x + X * 12, p.y + Y * 12, 0)) { nx += X; ny += Y; } } const l = hyp(nx, ny); if (l < 0.3) { nx = ny = 0; break; } nx /= l; ny /= l; ox = c.dvx; oy = c.dvy; break; } // (né au cœur de la coque : il en sort librement)
    if (!nx && !ny) continue; const u = p.vx - ox, v = p.vy - oy, k = u * nx + v * ny; if (k >= 0) continue; p.bo--; const e = elRnd(0.45, 0.75), j = elRnd(-0.25, 0.25) * k; p.vx = ox + (u - k * nx) * 0.9 - k * nx * e - ny * j; p.vy = oy + (v - k * ny) * 0.9 - k * ny * e + nx * j; }
}
function armDig(b, x, y, R) { // un cratère dans une planète ou une lune
  const i = b.i; if (b.star || b.bh || !movable(i)) return; const D = dynBody(i), h = D.h[i]; if (!h) return; const X = x - b.x, Y = y - b.y, d = hyp(X, Y); if (d <= R * 0.5) return;
  const rc = D.rc[i] || 1, a0 = Math.atan2(Y, X), w = Math.asin(Math.min(1, R / d)), dk = Math.PI * 2 / PROF_N, cut = []; for (let k = Math.ceil((a0 - w) / dk); k <= (a0 + w) / dk; k++) { const e = k * dk - a0, o = d * Math.sin(e), v = Math.max(rc, d * Math.cos(e) - Math.sqrt(Math.max(0, R * R - o * o))), m = ((k % PROF_N) + PROF_N) % PROF_N; if (v < h[m] - 0.8) { cut.push([m, v, h[m]]); h[m] = v; } }
  if (!cut.length) return; debris(i, cut, b.vx || 0, b.vy || 0, 30); D.rmax[i] = Math.max(...h); massOf(i); invalidate(L); B = snapshot(L, wt);
}

// ----- toucher un croiseur -----
const ARM_K = { 2: ['', 'salve'], 3: ['', 'torpille'], 4: ['', 'mine'] };
function armStat(q, c) { const s = q.el, o = q.sv || q; if (!o.zh) { o.zh = 1; elZ(s, ARM_H[q.t]); } }
function armShield(q, c, m = EL_SHD) { // le bouclier 4D l'arrête ; pour une salve, il arrête toute la salve
  const s = c.el, on = q.sv && q.sv.sh === c; if (!(on || s.g4 >= 1) || !cruInside(c, q.x, q.y, m)) return false; const v = hyp(q.vx, q.vy) || 1; if (!on) { s.g4 = 0; elZ(s, 'sT'); armStat(q, c); if (q.sv) q.sv.sh = c; } elSpark(s, q.x, q.y, -q.vx / v, -q.vy / v, on ? 16 : 70); return true;
}
const armDist = (c, x, y) => { if (cruInside(c, x, y, 2)) return 0; const [a, b] = cruLocal(c, x, y); let d = 1e9; for (const p of c.pts) d = Math.min(d, hyp(p[0] - a, p[1] - b)); return d; }; // d'un point à la coque
function armBlast(q) { // le souffle d'une mine : fatal tout près ; plus loin, il arrache les zones exposées
  let hurt = false, nk = 0; const wk = q.wk;
  for (const s of elA.ships) { const c = s.c; if (c.dead || !c.in || c.suck || (s === q.el && wt - q.t0 < 4) || hyp(c.x - q.x, c.y - q.y) > c.len + ARM_M.z) continue; const d = armDist(c, q.x, q.y); if (d > ARM_M.z) continue; if (s === wk) hurt = true;
    if (s.g4 >= 1) { const l = hyp(q.x - c.x, q.y - c.y) || 1, nx = (q.x - c.x) / l, ny = (q.y - c.y) / l, [ax, ay] = elAxis(c, q.x, q.y); s.g4 = 0; elZ(s, 'sT'); if (q.el !== s) armStat(q, c); elSpark(s, (q.x + ax) / 2, (q.y + ay) / 2, nx, ny, 90); continue; }
    armHit(q, c, 74, true, d <= ARM_M.k && s !== q.el ? 1 : -1); if (c.dead && s !== q.el) elZ(q.el, '^mk', ++nk); } // (celui qui l'a posée y perd des zones, jamais la vie)
  if (wk && !hurt && !wk.c.dead) elZ(wk, 'eM'); armQuake(q); for (const o of elA.pr) if (o.t === 4 && !o.end && hyp(o.x - q.x, o.y - q.y) < 70) armEnd(o, true); // (les mines voisines sautent avec)
}
function armQuake(q, W = 95, R = W) { // W : portée du souffle ; R : taille du cratère
  // et sur tout ce qui l'entoure : les planètes se creusent et l'onde de choc les parcourt, les petites lunes se brisent, anneaux, ceintures, rochers et épaves sont soufflés
  const D = L._dyn, now = performance.now(), x = q.x, y = q.y, push = (o, v) => { const dx = o.x - x, dy = o.y - y, d = hyp(dx, dy) || 1, k = v * Math.max(0, 1 - d / 260); o.vx += dx / d * k; o.vy += dy / d * k; };
  for (const [bi, b] of (B.belts || []).entries()) { const h = B[b.p]; if (!h || h.gone || beltDist(b, x, y) > b.w / 2 + W / Math.min(1, b.e || 1) + 14) continue; const gone = beltGone[bi] || (beltGone[bi] = new Set()), rot = beltClk * 0.02; let hit = false;
    beltRocks(b).forEach((r, ri) => { if (gone.has(ri)) return; const [cx, cy] = beltPt(b, r.a + rot, b.r + r.dr), d = hyp(cx - x, cy - y); if (d > W + r.s) return; gone.add(ri); hit = true; const v = elRnd(40, 110) * (1.15 - d / (W + r.s)) + 12, e = d || 1; flyRocks.push({ x: cx, y: cy, vx: (h.vx || 0) + (cx - x) / e * v, vy: (h.vy || 0) + (cy - y) / e * v, r: r.s * 0.85, s: r.s, c: r.c, k: r.k, a: r.a, w: elRnd(-4, 4) }); });
    if (hit) { D.beltRel = D.beltRel || {}; if (!D.beltRel[bi]) D.beltRel[bi] = { fx: x - h.x, fy: y - h.y, t0: wt, kick: 45 }; } }
  for (const b of B) { if (!b || b.gone) continue; const p = visP(b.i); if (hasRings(p) && !(D.ringFree && D.ringFree[b.i]) && hyp(b.x - x, b.y - y) < Math.max(...ringForm(p).bands.map(r => r[3])) * p.r + W) breakRings(p, b.i, b.x, b.y, { x, y, vx: 0, vy: 0, r: W }); }
  for (const r of flyRocks) if (!r.dead) push(r, 60); for (const p of particles) if (p.ring && !p.dead && hyp(p.x - x, p.y - y) < 200) push(p, 90);
  for (const w of wrecks.slice()) { if (w.dead || !w.g || hyp(w.x - x, w.y - y) > w.rc + 60) continue; push(w, 45 * Math.min(1, 60 / w.rc)); w.w = Math.max(-0.8, Math.min(0.8, (w.w || 0) + elRnd(-0.25, 0.25))); if (w.cru) sawWreck({ x, y, hx: 1, hy: 0, r: 46, gp: new Map() }, w); } if (wrecks.some(w => w.dead)) wrecks = wrecks.filter(w => !w.dead);
  for (const b of B.slice()) { const i = b.i; if (!b || b.gone || b.star || b.bh || !movable(i)) continue; const dx = b.x - x, dy = b.y - y, d = hyp(dx, dy) || 1, g = d - surfR(b, -dx, -dy); if (g > W * 2) continue;
    for (let w = 0; w < 3; w++) shocks.push({ i, lx: x + dx / d * g - b.x, ly: y + dy / d * g - b.y, t0: now + w * 140, v: b.r * 1.5, str: (1 - Math.max(0, g) / (W * 2.1)) * (1 - w * 0.25) }); // l'onde de choc
    if (g > R) continue; dynBody(i); armWarm(b, x + dx / d * g, y + dy / d * g); if (q.el) (D.own = D.own || {})[i] = q.el;
    if (W > 90 && b.r < 72 && g < 50) { if (q.el) elCut(q, i); cruLaserCut(i, b.x, b.y, dx / d, dy / d, 9); invalidate(L); B = snapshot(L, wt); } else armDig(b, x, y, R); }
}
// ----- les armes et leur environnement -----
function armWarm(b, x, y) { const D = dynBody(b.i), i = b.i, h = D.heat && D.heat[i]; if (!rockGlow(i) || !movable(i) || (h && (h.full || wt - h.t0 < 6))) return; (D.heat = D.heat || {})[i] = { lx: x - b.x, ly: y - b.y, t0: wt, full: false }; } // la roche touchée rougeoit
function armPull(q) { // trous noirs et étoiles. Vrai : avalé, accroché ou fondu
  for (const b of B) { if (!b || b.gone || !b.star) continue; const dx = b.x - q.x, dy = b.y - q.y, d = hyp(dx, dy) || 1, ux = dx / d, uy = dy / d;
    if (b.bh) { const RL = b.r * INF_LENS; if (d > RL * 2.4) continue; // le trou noir courbe tout ce qui passe, puis l'avale
      if (d > RL) { const k = ((RL * 2.4 - d) / (RL * 1.4)) ** 2; if (q.t === 3) q.a += Math.sign(Math.cos(q.a) * uy - Math.sin(q.a) * ux) * 1.1 * k * DT; else { const g = (q.t === 4 ? 16 : 620) * k * DT; q.vx += ux * g; q.vy += uy * g; } continue; }
      if (q.t === 5) { q.bh = b.i; q.tL = wt; q.vx = q.vy = 0; elZ(q.el, 'hN'); return true; } // le harpon s'y ancre : le trou noir tire sur le câble
      q.sw = { i: b.i, t0: wt, d: d, a: Math.atan2(-dy, -dx), g: starSpin(visP(b.i), b.i) < 0 ? -1 : 1, T: q.t === 2 ? 0.45 : q.t === 3 ? 1.8 : 2.6 }; return true; }
    const g = d - b.r; if (q.t === 4 && d < b.r * 5) { const a = 11 * (b.r * 1.5 / Math.max(d, b.r * 1.5)) ** 2 * DT; q.vx += ux * a; q.vy += uy * a; } // l'étoile attire les mines
    if (g > b.r * 0.2 + 45) continue;
    if (q.t === 2 || q.t === 5) { if (g > 4) continue; q.end = wt; flashes.push({ x: q.x, y: q.y, r: 26, t0: performance.now(), rgb: '255,236,190', dur: 260 }); cruEmbers(() => ({ x: q.x, y: q.y }), (b.vx || 0) - ux * 20, (b.vy || 0) - uy * 20, q.t === 5 ? 26 : 8, 46, 1, -ux, -uy); return true; } // vaporisé, ou fondu avec le bout du câble
    q.hot = (q.hot || 0) + DT * (g < 14 ? 9 : 1); if (Math.random() < 0.35) particles.push({ x: q.x, y: q.y, vx: q.vx * 0.4 + elRnd(-16, 16), vy: q.vy * 0.4 + elRnd(-16, 16), life: elRnd(0.3, 0.9), max: 0.9, rgb: MOLT[elInt(4)], sz: elRnd(0.7, 1.3) }); // torpilles et mines surchauffent, puis sautent
    if (q.hot > 1) { armEnd(q, true); return true; } }
  return false;
}
function armPath(x, y, a, md) { // la ligne de visée d'une salve ou d'un harpon, courbée comme le sera le tir près d'un trou noir
  const R = ARM[md].rg, H = B.filter(b => b && b.bh && !b.gone && hyp(b.x - x, b.y - y) < R + b.r * INF_LENS * 2.4); let vx = Math.cos(a), vy = Math.sin(a); if (!H.length) return lasPath(x, y, vx, vy, R);
  const V = md === 2 ? ARM_V : ARM_HV, P = [[x, y]]; vx *= V; vy *= V; for (let n = Math.ceil(R / V / DT), i = 1; i <= n; i++) {
    for (const b of H) { const dx = b.x - x, dy = b.y - y, d = hyp(dx, dy) || 1, RL = b.r * INF_LENS; if (d < RL) { P.push([x, y]); return { P, stop: 'hole' }; } if (d < RL * 2.4) { const g = 620 * ((RL * 2.4 - d) / (RL * 1.4)) ** 2 * DT / d; vx += dx * g; vy += dy * g; } }
    x += vx * DT; y += vy * DT; for (const b of B) if (b && !b.gone && !b.bh && hyp(b.x - x, b.y - y) < b.r && (b.star || hyp(b.x - x, b.y - y) < surfR(b, x - b.x, y - b.y))) { P.push([x, y]); return { P, stop: b.star ? 'star' : 'astre' }; }
    if (i % 3 === 0 || i === n) P.push([x, y]); } return { P, stop: null };
}
const armNear = (x0, y0, x1, y1) => { const ux = x1 - x0, uy = y1 - y0, l = ux * ux + uy * uy || 1; return B.some(b => { if (!b || b.gone || !b.star) return false; const t = Math.max(0, Math.min(1, ((b.x - x0) * ux + (b.y - y0) * uy) / l)); return hyp(b.x - x0 - ux * t, b.y - y0 - uy * t) < (b.bh ? b.r * INF_LENS * 1.7 : b.r * 1.3 + 40); }); }; // un trou noir ou une étoile trop près de la ligne de tir ?
const armTied = s => (elA.pr || []).find(q => q.t === 5 && !q.end && q.el === s && q.bh !== undefined); // son harpon est pris dans un trou noir
function armFall(q) { // avalé par un trou noir : il s'étire, tourne autour et disparaît
  const w = q.sw, b = B[w.i], u = (wt - w.t0) / w.T; if (!b || b.gone || u >= 1) { q.end = wt; if (b) flashes.push({ x: q.x, y: q.y, r: 14, t0: performance.now(), rgb: armMix(q.el.c.las, 0.4), dur: 240 }); return; }
  const r = b.r * 0.8 + (w.d - b.r * 0.8) * (1 - u * u), a = w.a + w.g * (1.3 * u + 5.5 * u * u * u), x = b.x + Math.cos(a) * r, y = b.y + Math.sin(a) * r; q.vx = (x - q.x) / DT; q.vy = (y - q.y) / DT; q.x = x; q.y = y; q.a = Math.atan2(q.vy, q.vx);
}
function armTow(q) { // la traction du trou noir sur celui qui l'a harponné, de plus en plus forte
  const c = q.el.c, b = B[q.bh]; if (!b) return; const [x0, y0] = elNose(c), dx = b.x - x0, dy = b.y - y0, d = hyp(dx, dy) || 1, ux = dx / d, uy = dy / d, t = wt - q.tL, hd = hyp(b.x - q.x, b.y - q.y), k = Math.min(1, 5 * DT); q.a = Math.atan2(uy, ux); if (hd > b.r) { q.x += (b.x - ux * b.r * 0.9 - q.x) * k; q.y += (b.y - uy * b.r * 0.9 - q.y) * k; }
  if (c.inLens || c.suck) return; const g = Math.min(80, 12 + 11 * t) * DT, v = hyp(c.dvx, c.dvy), nx = c.dvx + ux * g, ny = c.dvy + uy * g, n = hyp(nx, ny), f = n > Math.max(EL_VAX, v) ? Math.max(EL_VAX, v) / n : 1; c.dvx = nx * f; c.dvy = ny * f; c.w = Math.max(-0.7, Math.min(0.7, c.w + Math.sin(q.a - c.a) * 0.5 * DT));
}
function armHole(q) { // harpon ancré dans un trou noir : Gamma arrache le câble
  const s = q.el, c = s.c, b = B[q.bh]; if (c.dead || !b || b.gone || s.z & 1 || wt - q.tL > 14) { armFree(q); return; } if (s.gmU && wt - q.tL > 0.2) { s.hxT = wt; armFree(q); return; }
  const [x0, y0] = elNose(c); if (armSliced(q, x0, y0, q.x, q.y)) { armFree(q); return; } armTow(q);
}
function armRocks(q) { // ceintures et rochers à la dérive : ils arrêtent les tirs
  const pop = (x, y, r, c, vx, vy) => { flashes.push({ x, y, r: 6 + r * 2, t0: performance.now(), rgb: '255,214,160', dur: 220 }); for (let n = 5 + Math.round(r * 1.5); n > 0; n--) { const a = Math.random() * 6.283, v = elRnd(6, 50); particles.push({ x, y, vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, life: elRnd(0.8, 2.4), max: 1.6, rgb: rockRGB(c), sz: elRnd(0.6, 1.4) }); } };
  const ux = q.x - q.px, uy = q.y - q.py, l2 = ux * ux + uy * uy || 1, far = (x, y) => { const t = Math.max(0, Math.min(1, ((x - q.px) * ux + (y - q.py) * uy) / l2)); return hyp(x - q.px - ux * t, y - q.py - uy * t); }, e = q.t === 2 ? 2 : 5; let hit = false;
  if (q.t !== 4) for (const [bi, b] of (B.belts || []).entries()) { const h = B[b.p]; if (hit || !h || h.gone || beltDist(b, q.x, q.y) > b.w / 2 + 24) continue; const gone = beltGone[bi] || (beltGone[bi] = new Set()), rot = beltClk * 0.02; beltRocks(b).forEach((r, ri) => { if (hit || gone.has(ri)) return; const [x, y] = beltPt(b, r.a + rot, b.r + r.dr); if (far(x, y) > r.s + e) return; hit = true; gone.add(ri); pop(x, y, r.s, r.c, h.vx || 0, h.vy || 0); }); }
  if (!hit) for (const r of flyRocks) { if (r.dead || Math.abs(r.x - q.x) > 40 || Math.abs(r.y - q.y) > 40 || (q.t === 4 && hyp(r.vx - q.vx, r.vy - q.vy) < 20)) continue; if (far(r.x, r.y) > r.r + (q.t === 4 ? 13 : e)) continue; hit = true; r.dead = true; pop(r.x, r.y, r.s, r.c, r.vx, r.vy); break; }
  if (!hit) return false; if (q.t === 3 || q.t === 4) armEnd(q, true); else { q.end = wt; if (q.t === 2) armBoom(q.x, q.y, 8, 0, 0, q.vx / ARM_V, q.vy / ARM_V, q.el.c.las, 0.6); } return true;
}
function armHit(q, c, R, all = false, die = 0) { // die : 1, il est détruit quoi qu'il arrive ; -1, il ne peut pas l'être // explosion au point (q.x, q.y) : la zone touchée est perdue et sa tôle arrachée (all : toutes les zones prises dans le souffle) ; la zone vitale : il meurt
  const s = c.el, by = q.el === s ? null : q.el, F = cruSrc(c).F, ca = Math.cos(c.a), sa = Math.sin(c.a), x = q.x, y = q.y, D = []; let z = -1, nd = 1e9, bx = x, bz = y;
  for (const p of c.cells) { const lx = (p[0] + 0.5) * F.cs - F.ox, ly = (p[1] + 0.5) * F.csy - F.oy, X = c.x + lx * ca - ly * sa, Y = c.y + lx * sa + ly * ca, d = hyp(X - x, Y - y), k = elCellZ(c, p[0], p[1]); D.push([p, d, k, X, Y]); if (d < nd && (k || die >= 0)) { nd = d; z = k; bx = X; bz = Y; } }
  if (z < 0) return; if (die > 0) z = 0; if (z && q.t === 3) { const T = 16; if (D.some(p => !p[2] && p[1] < nd + T)) z = 0; } /* (assez près de la zone vitale : le souffle l'atteint) */ if (by) { elHurt(by, s); armStat(q, c); } let hx = c.x - x, hy = c.y - y; { const l = hyp(hx, hy) || 1; hx /= l; hy /= l; }
  if (!z) { if (q.sv && q.sv.wo.get(c) === 1) { cruEmbers(() => ({ x: bx, y: bz }), c.dvx, c.dvy, 14, 40, Math.max(0.6, F.cs * scale * 0.5)); return; } // (une même salve : deux tirs ouvrent la coque, seul le troisième peut atteindre la zone vitale)
    const n = c.cells.length; if (by) elKill(by, c, n, ...ARM_K[q.t]); else elMort(s, ARM_K[q.t][1]); cruBreak(c, bx, bz, 78, hx, hy, null); return; }
  if (q.sv) q.sv.wo.set(c, (q.sv.wo.get(c) || 0) + 1); const out = [], n = [0, 0, 0, 0, 0], sd = elInt(1000), [clx, cly] = cruLocal(c, bx, bz), lc = p => [(p[0] + 0.5) * F.cs - F.ox - clx, (p[1] + 0.5) * F.csy - F.oy - cly]; // (bord déchiqueté : armRag)
  const dead = new Set(); for (const [p, , k] of D) { if (!k) continue; const [u, v] = lc(p); if (hyp(u, v) < armRag(R, sd, u, v)) { out.push(p); dead.add(p); n[k]++; } }
  c.cells = c.cells.filter(p => !dead.has(p)); armShards(c, out, F, hx, hy, R); elTear(c, elLoose(c), F, { sd: p => { const [u, v] = lc(p); return Math.max(0, hyp(u, v) - armRag(R, sd, u, v)) * 0.6; } });
  elLose(s, z, by); if (all) for (const k of [1, 2, 3, 4]) if (n[k] > 8) elLose(s, k, by); elZoneChk(c, by);
  c.cells = c.cells.map(p => { const [u, v] = lc(p), d = hyp(u, v) / R; return d > 1.45 || Math.random() > 1.35 - d * 0.75 ? p : [p[0], p[1], ['40,35,36', '52,46,46', '66,58,56'][elInt(3)]]; }); // (la suie, sous la tôle en fusion)
  (s.heat = (s.heat || []).filter(h => wt - h.t0 < ARM_HT)).push({ lx: clx, ly: cly, R, sd, t0: wt }); s.heatN = (s.heatN || 0) + 1; elHull2(c); c.dvx += hx * R * 0.12; c.dvy += hy * R * 0.12;
}
const armRag = (R, sd, u, v) => { const a = (Math.atan2(v, u) / 6.2832 + 1) * 11, i = Math.floor(a), f = a - i, h = k => cruHash(sd, k % 11, 5); return R * (0.72 + 0.5 * (h(i) * (1 - f) + h(i + 1) * f)); }; // le rayon du trou, selon la direction
function armShards(c, out, F, hx, hy, R) { // la tôle arrachée : des morceaux aux bords en fusion, et des pixels de coque qui restent
  if (!out.length) return; const m = Math.max(1, Math.min(8, Math.round(out.length / 110))), S = Array.from({ length: m + 2 }, () => out[elInt(out.length)]), G = S.map(() => []), dm = new Map(), px = [], k0 = F.csy / F.cs;
  for (const p of out) { let a = 1e9, b = 1e9, n = 0; S.forEach((q, k) => { const d = hyp(p[0] - q[0], (p[1] - q[1]) * k0); if (d < a) { b = a; a = d; n = k; } else if (d < b) b = d; }); if (n < m && b - a > 1.6) { G[n].push(p); dm.set(p, (b - a) / 2 * F.cs); } else px.push(p); }
  const big = []; for (const g of G) for (const l of cruComps(g, 1)) if (l.length >= 14) big.push(l); else px.push(...l);
  for (const w of elTear(c, big, F, { sd: p => dm.get(p) ?? 0 })) { const a = Math.random() * 6.283, v = elRnd(4, 16); w.vx += Math.cos(a) * v; w.vy += Math.sin(a) * v; w.w = elRnd(-0.5, 0.5); }
  const st = Math.max(1, Math.ceil(px.length / (60 + R * 1.5))), sz = Math.max(0.6, F.cs * scale * 0.5), a0 = Math.atan2(hy, hx);
  px.forEach((p, n) => { if (n % st) return; const [x, y] = cruWorld(c, (p[0] + 0.5) * F.cs - F.ox, (p[1] + 0.5) * F.csy - F.oy), fw = Math.random() < 0.55, a = fw ? a0 + (Math.random() + Math.random() - 1) * 1.1 : a0 + Math.PI + (Math.random() + Math.random() - 1) * 1.7, v = elRnd(8, 30) + elRnd(0, 1) ** 2 * R * 1.6, q = { x, y, vx: c.dvx + Math.cos(a) * v, vy: c.dvy + Math.sin(a) * v, life: Infinity, max: 1, rgb: p[2], sz, grav: true, slide: true, cru: true, nq: 1, bo: 3 }; if (Math.random() < 0.35) { q.magma = Math.random() * 0.3; q.rgb = MOLT[elInt(4)]; } particles.push(q); });
}
// la coque autour du trou : en fusion, puis elle refroidit, comme les bords des morceaux (mêmes couleurs, même durée ; infMelt). Calculée d'après le trou (heat) : l'invité fait de même
const ARM_HT = 9;
function armHeat(now) {
  for (const s of elA.ships) { const H = s.heat, c = s.c; if (!H || !H.length) continue; if (c.dead) { s.heat = null; continue; } s.heat = H.filter(h => wt - h.t0 < ARM_HT); if (!c.in || !elOn(c.x, c.y, c.len)) continue;
    for (const h of s.heat) { const e = (wt - h.t0) / ARM_HT, K = 6, cs = c.len / c.gw, csy = c.wd / c.gh, W0 = Math.max(cs * 5, h.R * 0.42);
      if (h.of !== c.cells) { h.of = c.cells; h.st = -1; h.C = []; let i0 = 1e9, j0 = 1e9, i1 = -1, j1 = -1; for (const [i, j] of c.cells) { const u = (i + 0.5) * cs - c.len / 2 - h.lx, v = (j + 0.5) * csy - c.wd / 2 - h.ly, d = hyp(u, v); if (d > h.R * 1.3 + W0) continue; const f = Math.max(0, d - armRag(h.R, h.sd, u, v)) / W0; if (f > 1) continue; h.C.push([i, j, f * 0.95 + cruHash(h.sd, i, j) * 0.25]); i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); } h.b = [i0 - 1, j0 - 1, i1 - i0 + 3, j1 - j0 + 3]; const hot = h.C.filter(q => q[2] < 0.3), n = Math.max(1, Math.ceil(hot.length / 14)); h.gl = hot.filter((_, k) => k % n === 0); }
      if (!h.C.length) continue; const [i0, j0, w, hh] = h.b, st = Math.floor(e * 36); if (h.st !== st) { h.st = st; if (!h.cv) h.cv = document.createElement('canvas'); h.cv.width = w * K; h.cv.height = hh * K; const g = h.cv.getContext('2d'); for (const [i, j, f] of h.C) { const k = Math.floor((f + e * 1.6) * 4); if (k > 4) continue; g.fillStyle = `rgba(${MOLT[k]},.92)`; g.beginPath(); g.arc((i - i0 + 0.5) * K, (j - j0 + 0.5) * K, K * 0.78, 0, 7); g.fill(); } }
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.imageSmoothingEnabled = true; ctx.drawImage(h.cv, i0 * cs - c.len / 2, j0 * csy - c.wd / 2, w * cs, hh * csy);
      const spr = glowSprite(), a = (1 - e) ** 1.5 * 0.55, rr = Math.max(cs * 3.5, 4 / scale); if (spr && a > 0.02) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; for (const [i, j] of h.gl) ctx.drawImage(spr, (i + 0.5) * cs - c.len / 2 - rr, (j + 0.5) * csy - c.wd / 2 - rr, rr * 2, rr * 2); } ctx.restore(); } }
}

// ----- à chaque pas (hôte, ou seul) -----
function armTick(live) {
  const A = elA, P = A.pr; armSparks(); for (const s of A.ships) if (s.hkF && s.c.suck && !s.hkS && wt - s.hkF[1] <= 4) s.hkS = 1; // (aspiré par une étoile, paralysé par un harpon)
  for (const s of A.ships) if (s.hxT && wt - s.hxT > 3) { if (!s.c.dead) elZ(s, 'xB'); s.hxT = 0; } // (il a échappé au trou noir)
  if (!P.length && !A.ships.some(s => s.sv)) return;
  for (const s of A.ships) { const v = s.sv; if (!v || wt < v.t) continue; if (s.c.dead || s.c.suck || s.z & 1) { s.sv = null; continue; } const c = s.c, [x, y] = elNose(c), n = 3 - v.n, a = c.a + (n - 1) * 0.006, hx = Math.cos(a), hy = Math.sin(a), e = (n - 1) * 7; // (trois canons, côte à côte)
    armAdd(2, s, x - hy * e, y + hx * e, c.dvx + hx * ARM_V, c.dvy + hy * ARM_V, { sv: v }); c.dvx -= hx * 1.6; c.dvy -= hy * 1.6; flashes.push({ x: x - hy * e, y: y + hx * e, r: 26, t0: performance.now(), rgb: c.las, dur: 130 }); armSmoke(x - hy * e, y + hx * e, c.dvx, c.dvy, hx, hy, 4); v.t = wt + 0.2; if (--v.n <= 0) s.sv = null; }
  for (const q of P) { if (q.end) continue; const s = q.el, c0 = s.c, age = wt - q.t0; q.px = q.x; q.py = q.y;
    if (q.t === 5 && q.h) { armShock(q); continue; } if (q.t === 5 && q.bh !== undefined) { armHole(q); continue; } if (q.sw) { armFall(q); continue; }
    if (q.gr) { const b = B[q.gr[0]]; if (!b || b.gone || c0.dead || wt - q.tL > 0.9) { q.end = wt; continue; } q.x = b.x + q.gr[1]; q.y = b.y + q.gr[2]; q.a = Math.atan2(q.y - elNose(c0)[1], q.x - elNose(c0)[0]); continue; } // (planté dans un astre : le courant court sur le sol, puis il lâche)
    if (q.t === 3) { const o = q.tg && !q.tg.c.dead ? q.tg.c : null; q.v = Math.min(Math.max(ARM_TV, q.v - 30 * DT), q.v + 45 * DT); if (o) { const d = hyp(o.x - q.x, o.y - q.y), k = Math.min(3, d / q.v) * 0.8, e = elWrap(Math.atan2(o.y + o.dvy * k - q.y, o.x + o.dvx * k - q.x) - q.a); q.a += Math.max(-ARM_TW * DT, Math.min(ARM_TW * DT, e)); } q.vx = Math.cos(q.a) * q.v; q.vy = Math.sin(q.a) * q.v; armTrail(q); if (age > ARM_TL) { armEnd(q); continue; } }
    if (q.t === 4) { const k = Math.exp(-0.9 * DT); q.vx *= k; q.vy *= k; q.a += (q.w || 0) * DT * (q.fu ? 5 : 1); if (age > ARM_ML && !q.fu) { armEnd(q); continue; }
      if (age > 1) { let t = !!q.fu && wt - q.fu > ARM_M.f, m = ARM_M.d, tg = null; for (const o of A.ships) { const c = o.c; if (t) break; if (c.dead || !c.in || c.suck || (o === s && age < 4) || hyp(c.x - q.x, c.y - q.y) > c.len + ARM_M.d) continue; const d = armDist(c, q.x, q.y); if (d < ARM_M.c) t = true; else if (o !== s && d < m) { m = d; tg = o; } }
        if (t) { if (!q.tg) q.tg = tg; armEnd(q, true); continue; } if (tg && !q.fu) { q.fu = wt; q.wk = tg; flashes.push({ x: q.x, y: q.y, r: 46, t0: performance.now(), rgb: armMix(c0.las, 0.3), dur: 420, ring: true }); } if (q.fu) { q.tg = tg || q.tg; const c = q.tg && q.tg.c; if (c && !c.dead) { const dx = c.x - q.x, dy = c.y - q.y, d = hyp(dx, dy) || 1; q.vx += dx / d * ARM_M.a * DT; q.vy += dy / d * ARM_M.a * DT; } } } } // (réveillée : elle dérive vers la coque la plus proche)
    if (armPull(q)) continue; if (q.t === 5) q.a = Math.atan2(q.vy, q.vx);
    q.x += q.vx * DT; q.y += q.vy * DT; if ((q.t === 2 && age * ARM_V > ARM[2].rg) || elEdge(q.x, q.y) < -40) { q.end = wt; continue; } if (q.t === 5 && hyp(q.x - elNose(c0)[0], q.y - elNose(c0)[1]) > ARM[5].rg) { q.end = wt; continue; } if (armRocks(q)) continue;
    const r = q.t === 4 ? 14 : 5; let hit = false;
    for (const b of B) { if (!b || b.gone || b.star) continue; const X = q.x - b.x, Y = q.y - b.y, d = hyp(X, Y); if (d > b.r + r || d > surfR(b, X, Y) + r) continue; hit = true; if (q.t === 5) { q.gr = [b.i, X, Y]; q.tL = wt; q.vx = q.vy = 0; armWarm(b, q.x, q.y); armDig(b, q.x, q.y, 8); cruEmbers(() => ({ x: q.x, y: q.y }), b.vx || 0, b.vy || 0, 10, 50, 1); break; } if (q.t === 2) { q.end = wt; armBoom(q.x, q.y, 11, b.vx || 0, b.vy || 0, q.vx / ARM_V, q.vy / ARM_V, c0.las, 0.7); armDig(b, q.x, q.y, 9); armWarm(b, q.x, q.y); shocks.push({ i: b.i, lx: X, ly: Y, t0: performance.now(), v: b.r * 1.5, str: 0.3 }); } else armEnd(q, true); break; } if (hit) continue;
    if (q.t !== 4) for (const o of A.ships) { const c = o.c; if (c.dead || !c.in || c.suck || Math.abs(c.x - q.x) > c.len || Math.abs(c.y - q.y) > c.len || o === s) continue;
      if (armShield(q, c)) { if (q.t === 3) armEnd(q, true); else q.end = wt; hit = true; break; }
      if (!cruInside(c, q.x, q.y, 3)) continue; hit = true;
      if (q.t === 5) { armHook(q, o); break; }
      if (q.t === 2) { q.sv.nh = (q.sv.nh || 0) + 1; elZ(s, '^vs', q.sv.nh); q.end = wt; armBoom(q.x, q.y, 13, c.dvx, c.dvy, q.vx / ARM_V, q.vy / ARM_V, c0.las, 0.7); armHit(q, c, 26); break; }
      armEnd(q, true); armHit(q, c, 48); break; }
    if (hit || q.end) continue;
    if (q.t !== 4 || (P.indexOf(q) + Math.round(wt / DT)) % 3 === 0) for (const w of wrecks) { if (w.dead || !w.cru || !w.g || (q.t === 5) || hyp(w.x - q.x, w.y - q.y) > w.rc + r) continue; const cw = Math.cos(w.ang), sw = Math.sin(w.ang), lx = (q.x - w.x) * cw + (q.y - w.y) * sw, ly = -(q.x - w.x) * sw + (q.y - w.y) * cw, m = (r + w.cs) ** 2; if (!w.pix.some(p => (p[0] - lx) ** 2 + (p[1] - ly) ** 2 < m)) continue;
      if (q.t === 2) { q.end = wt; armBoom(q.x, q.y, 11, w.vx, w.vy, q.vx / ARM_V, q.vy / ARM_V, c0.las, 0.7); } else armEnd(q, true); const v = hyp(q.vx, q.vy) || 1; sawWreck({ x: q.x, y: q.y, hx: q.vx / v, hy: q.vy / v, r: q.t === 2 ? 13 : 26, gp: new Map() }, w); if (wrecks.some(w => w.dead)) wrecks = wrecks.filter(w => !w.dead); break; }
    if (q.end || q.t === 2 || q.t === 5) continue; // torpilles et mines : un tir les fait sauter
    for (const l of infLasers) { if (!l.P || q.end) continue; for (let k = 1; k < l.P.length; k++) { const [ax, ay] = l.P[k - 1], ux = l.P[k][0] - ax, uy = l.P[k][1] - ay, l2 = ux * ux + uy * uy || 1, t = Math.max(0, Math.min(1, ((q.x - ax) * ux + (q.y - ay) * uy) / l2)); if (hyp(q.x - ax - ux * t, q.y - ay - uy * t) < r + 7) { if (q.t === 3 && l.el && l.el !== s) elZ(l.el, 'iT'); armEnd(q, true); break; } } }
    for (const o of infSaws) if (!q.end && !o.end && hyp(o.x - q.x, o.y - q.y) < o.r + r) { if (q.t === 3 && o.el && o.el !== s) elZ(o.el, 'iT'); armEnd(q, true); }
    for (const o of P) if (!q.end && o !== q && !o.end && !o.sw && o.t !== 5 && !(o.t === 4 && q.t === 4) && hyp(o.x - q.x, o.y - q.y) < r + (o.t === 2 ? 10 : 14)) { if (q.t === 3 && o.el !== s) elZ(o.el, 'iT'); if (o.t === 3 && o.el !== s) elZ(s, 'iT'); armEnd(q, true); armEnd(o, o.t !== 2); } }
  A.pr = P.filter(q => !q.end || (q.t === 5 && wt - q.end < 0.45));
}
function armHook(q, o) { // accroché : le courant passe, plus aucune commande chez lui
  const c = o.c, s = q.el; [q.lx, q.ly] = cruLocal(c, q.x, q.y); q.h = o; q.tL = wt; armStat(q, c); elHurt(s, o); o.hkB = q; if (o.ch === null || o.md > 1) { o.aim = false; o.on = o.hit = null; o.aimT = 0; o.ch = null; } /* (laser ou boule en charge : elle reste au bout du nez, figée) */ o.sv = null; o.gmU = o.gmOn = false; o.gv = null; o.rv = 0; o.gmE = wt; if (!s.hu) { s.mt = 0; s.cd = Math.min(s.cd, wt + 0.3); }
  cruEmbers(() => ({ x: q.x, y: q.y }), c.dvx, c.dvy, 16, 60, 1); flashes.push({ x: q.x, y: q.y, r: 46, t0: performance.now(), rgb: armMix(s.c.las, 0.3), dur: 260 });
}
function armFree(q) { if (q.end) return; q.end = wt; if (q.h) { q.h.hkF = [q.el, wt]; q.h.hkB = null; q.h = null; } if (q.t === 5) { flashes.push({ x: q.x, y: q.y, r: 30, t0: performance.now(), rgb: armMix(q.el.c.las, 0.3), dur: 200 }); } }
function armSliced(q, x0, y0, x1, y1) { // le tir d'un autre traverse-t-il le câble ?
  const s = q.el, ux = x1 - x0, uy = y1 - y0, d = hyp(ux, uy) || 1;
  for (const l of infLasers) { if (!l.P || l.el === s) continue; for (let k = 1; k < l.P.length; k++) { const [px, py] = l.P[k - 1], vx = l.P[k][0] - px, vy = l.P[k][1] - py, D = ux * vy - uy * vx; if (Math.abs(D) < 1e-6) continue; const t = ((px - x0) * vy - (py - y0) * vx) / D, u = ((px - x0) * uy - (py - y0) * ux) / D; if (t > 0.03 && t < 0.97 && u > 0 && u < 1) { return true; } } }
  for (const w of [...infSaws, ...elA.pr]) { if (w.end || w === q || w.el === s || w.t === 5) continue; const t = ((w.x - x0) * ux + (w.y - y0) * uy) / d / d; if (t > 0.03 && t < 0.97 && Math.abs((w.x - x0) * uy - (w.y - y0) * ux) / d < (w.r || 9)) { return true; } }
  return false;
}
function armShock(q) { // tant que le câble tient, il est paralysé et dérive. Le câble lâche au bout de dix secondes, ou s'il est coupé : un astre passe entre eux, il est trop tendu, le tir d'un autre le traverse, l'avant du tireur ou le morceau accroché est arraché
  const s = q.el, o = q.h, a = s.c, b = o.c; if (b.inLens && !b.dead && !a.dead) { let H = null, m = 1e9; for (const g of B) if (g && g.bh && !g.gone) { const e = hyp(g.x - b.x, g.y - b.y); if (e < m) { m = e; H = g; } } if (H) { o.hkF = [s, wt]; o.hkS = 1; o.hkB = null; q.h = null; q.bh = H.i; q.tL = wt; return; } } // la cible tombe dans un trou noir : le câble entraîne aussi le tireur
  if (a.dead || b.dead || a.suck || b.suck || s.z & 1 || wt - q.tL > ARM_HL) { armFree(q); return; } const [x0, y0] = elNose(a), [x1, y1] = cruWorld(b, q.lx, q.ly), ux = x1 - x0, uy = y1 - y0, d = hyp(ux, uy) || 1; q.x = x1; q.y = y1; q.a = Math.atan2(uy, ux); q.vx = b.dvx; q.vy = b.dvy; elHurt(s, o);
  if (o.ch !== null) o.ch += DT; if (d > ARM_HD || !elClear(x0, y0, x1, y1) || !cruInside(b, x1, y1, 14)) { armFree(q); return; }
  if (armSliced(q, x0, y0, x1, y1)) armFree(q);
}
function armLate(s) { // paralysé par un harpon, il finit contre un astre : l'autre l'a détruit
  const f = s.hkB ? [s.hkB.el, wt] : s.hkF; if (!f || s.by || s.mort === 'choc' || (wt - f[1] > 4 && !s.hkS) || f[0] === s) return; if (s.mortT === wt && !['astre', 'étoile', 'trou noir'].includes(s.mort)) return; elKill(f[0], s.c, Math.max(1, s.c.cells.length), ' au harpon', 'harpon');
}

// ----- adversaires -----
function armPick(s, foe, live) { // quelle arme pour cette cible ?
  const c = s.c, q = foe.c, d = hyp(q.x - c.x, q.y - c.y) - c.len / 2, hid = !elClear(c.x, c.y, q.x, q.y), W = s.arm.map(w => { let k = 0; if (w === 0) k = hid ? 0.02 : d > 460 ? 1 : 0.6; if (w === 1) k = (hid ? [0.3, 0.4, 0.8, 0.9][s.lv] : d < 460 ? 0.6 : 0.25) * (elClear(c.x, c.y, q.x, q.y, true) ? 1 : 0.02);
    if (w === 2) k = hid ? 0.02 : d < 680 ? 1 : 0.25; if (w === 3) k = hid ? 0.03 : d < 800 ? 0.9 : 0.2; if (w === 5) k = hid || foe.g4 >= 1 || armPar(foe) ? 0.02 : (s.arm.some(w => w !== 5 && w !== 4 && s.rl[w] < wt + 3) ? 1.3 : 0.15) * (d < 460 ? 1 : 0.4); if (w === 4) k = 0; if (w > 1 && s.lv > 0 && armNear(c.x, c.y, q.x, q.y)) k *= w === 2 ? 0.4 : 0.05; /* (un trou noir ou une étoile l'avalerait) */ return wt < s.rl[w] ? k * 0.04 : k; });
  const T = W[0] + W[1]; if (T <= 0) return s.arm.find(w => w !== 4); let r = Math.random() * T; const w = r < W[0] ? s.arm[0] : s.arm[1]; return w === 4 ? s.arm.find(q => q !== 4) : w;
}
function armBot(s, live) { // les mines : lâchées devant un poursuivant, ou en passant près de quelqu'un
  if (!s.arm.includes(4) || wt < s.rl[4] || s.z & 2 || s.ch !== null || s.f < 8 || B.some(b => b.star && !b.gone && hyp(b.x - s.c.x, b.y - s.c.y) < (b.bh ? b.r * INF_LENS * 2 : b.r * 1.5 + 120) + s.c.len / 2)) return; const c = s.c; for (const o of live) { if (o === s || o.c.dead || !elView(c, o.c)) continue; const dx = o.c.x - c.x, dy = o.c.y - c.y, d = hyp(dx, dy), e = Math.abs(elWrap(Math.atan2(dy, dx) - c.a)), ap = -((o.c.dvx - c.dvx) * dx + (o.c.dvy - c.dvy) * dy) / (d || 1); if ((e > 1.9 && d < 620 && ap > -12) || (d < 420 && e > 1.2) || (s.lv >= 1 && d < 560 && Math.random() < 0.12)) { armDrop(s); return; } }
  if (Math.random() < [0.004, 0.012, 0.02, 0.03][s.lv]) armDrop(s); // (de temps en temps, il en sème une sur son chemin)
}
function armSee(c, far) { // une torpille d'un autre lui arrive-t-elle dessus ? [direction de fuite, distance, laquelle]
  for (const q of elA.pr || []) { if (q.t !== 3 || q.end || q.cid === c.id) continue; const dx = c.x - q.x, dy = c.y - q.y, d = hyp(dx, dy); if (d > far || !elView(c, { x: q.x, y: q.y, len: 20 }) || Math.abs(elWrap(Math.atan2(dy, dx) - q.a)) > 0.7) continue; const hx = Math.cos(q.a), hy = Math.sin(q.a), k = dx * -hy + dy * hx >= 0 ? 1 : -1; return [-hy * k, hx * k, d, q]; } return null;
}

function armSeeM(c, far) { // une mine réveillée dérive-t-elle vers lui ?
  for (const q of elA.pr) { if (q.t !== 4 || q.end || !q.fu || q.cid === c.id) continue; const dx = c.x - q.x, dy = c.y - q.y, d = hyp(dx, dy) || 1; if (d < far && elView(c, { x: q.x, y: q.y, len: 26 })) return [dx / d, dy / d, d, q]; } return null;
}

// ----- en ligne : ce que l'invité prolonge entre deux nouvelles de l'hôte -----
const armNet = () => (elA.pr || []).map(q => [q.id, q.t, q.k, netR(q.x), netR(q.y), netR(q.vx, 2), netR(q.vy, 2), netR(q.a, 3), netR(q.t0, 2), q.end ? netR(q.end, 2) : 0, ...(q.h ? [q.h.k, netR(q.lx), netR(q.ly), netR(q.tL, 2)] : q.bh !== undefined ? ['b', q.bh, 0, netR(q.tL, 2)] : q.gr ? ['g', q.gr[0], 0, netR(q.tL, 2)] : q.fu ? ['f', netR(q.fu, 2)] : [])]);
function armGet(l, T) { const A = elA, old = A.pr || []; A.pr = l.map(([id, t, k, x, y, vx, vy, a, t0, end, h, lx, ly, tL]) => { const o = old.find(q => q.id === id), s = A.ships[k], d = end ? 0 : wt - T, n = { id, t, k, el: s, cid: s.c.id, x: x + vx * d, y: y + vy * d, vx, vy, a, t0, end, fu: h === 'f' ? lx : 0, h: typeof h === 'number' ? A.ships[h] : null, bh: h === 'b' ? lx : undefined, gr: h === 'g' ? [lx] : null, lx, ly, tL }; if (o && !end) { n.x = o.x + (n.x - o.x) * 0.4; n.y = o.y + (n.y - o.y) * 0.4; } return n; }); }
function armNetTick() { armSparks(); if (performance.now() - net.lastS > 200) return; for (const q of elA.pr || []) { if (q.end) continue; if (q.h) { if (!q.h.c.dead) [q.x, q.y] = cruWorld(q.h.c, q.lx, q.ly); continue; } if (q.bh !== undefined) { if (q.el.me) armTow(q); continue; } if (q.gr) continue; q.x += q.vx * DT; q.y += q.vy * DT; if (q.t === 3) armTrail(q); } }

// ----- dessin -----
function armTrail(q) { // le sillage de la torpille : gaz brûlants, puis fumée (loc : chacun fait les siens)
  if (!elOn(q.x, q.y, 80)) return; const hx = Math.cos(q.a), hy = Math.sin(q.a), x = q.x - hx * 23, y = q.y - hy * 23; for (let k = 0; k < 2; k++) { const s = Math.random() < 0.5, g = 96 + elInt(60), f = s ? elRnd(0.9, 2.2) : elRnd(0.15, 0.4); particles.push({ x, y, vx: q.vx * 0.12 - hx * elRnd(10, 34) + elRnd(-6, 6), vy: q.vy * 0.12 - hy * elRnd(10, 34) + elRnd(-6, 6), life: f, max: s ? 2.2 : 0.4, rgb: s ? `${g},${g},${g + 5}` : Math.random() < 0.5 ? q.el.c.las : armMix(q.el.c.las, 0.6), sz: s ? elRnd(1, 1.8) : 1.3, loc: 1 }); }
}
const armCv = {};
function armSprite(n, w, h, K, f) { let o = armCv[n]; if (!o) { o = document.createElement('canvas'); o.width = Math.ceil(w * K); o.height = Math.ceil(h * K); const g = o.getContext('2d'); g.setTransform(K, 0, 0, K, w / 2 * K, h / 2 * K); g.lineJoin = 'round'; f(g); armCv[n] = o; } return o; }
const armSteel = (g, y, l) => { const m = g.createLinearGradient(0, -y, 0, y); l.forEach(([k, c]) => m.addColorStop(k, c)); return m; };
const ARM_G = [[0, '#c9d0d8'], [0.22, '#8d959f'], [0.5, '#5a626c'], [0.78, '#353b43'], [1, '#1a1e24']]; // acier éclairé d'un côté
const armGlow = (g, x, y, r, col, a = 1) => { const m = g.createRadialGradient(x, y, 0, x, y, r); m.addColorStop(0, `rgba(255,255,255,${a})`); m.addColorStop(0.3, `rgba(${armMix(col, 0.35)},${a * 0.85})`); m.addColorStop(1, `rgba(${col},0)`); g.fillStyle = m; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const armLine = (g, P, col, w) => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineCap = 'round'; for (const [q, c] of [[w * 3.4, `rgba(${col},.28)`], [w * 1.5, `rgb(${col})`], [w * 0.6, armMix(col, 0.75).replace(/^(.*)$/, 'rgb($1)')]]) { g.strokeStyle = c; g.lineWidth = q; g.stroke(); } }; // un filet de lumière
const armPoly = (g, f, P) => { g.fillStyle = f; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
const armTorp = col => armSprite('t' + col, 58, 28, 8, g => { // la torpille, nez à droite (m) : une aiguille d'alliage à facettes, deux nacelles, et la lumière des lasers du croiseur
  for (const s of [-1, 1]) { const up = s < 0; armPoly(g, armSteel(g, 12, up ? [[0, '#7d8896'], [1, '#2a313b']] : [[0, '#2a313b'], [1, '#0e1116']]), [[-4, s * 3], [-13, s * 11.4], [-25, s * 12.4], [-20, s * 7], [-22, s * 3]]); armLine(g, [[-6.2, s * 5], [-13.6, s * 11], [-23, s * 11.8]], col, 0.5); // ailes en flèche
    armPoly(g, up ? '#5b6573' : '#171b22', [[14, s * 2.2], [7, s * 6.2], [3, s * 6.4], [5.4, s * 2.6]]);
    armPoly(g, up ? '#8a95a3' : '#232932', [[-9, s * 5.4], [-12, s * 7.4], [-22, s * 7.4], [-24, s * 6], [-22, s * 4.6], [-11, s * 4.6]]); armLine(g, [[-20, s * 6], [-13, s * 6]], col, 0.45); }
  armPoly(g, armSteel(g, 5, [[0, '#a9b4c1'], [1, '#4a5461']]), [[27, 0], [13, -3.3], [-3, -4.7], [-20, -3.9], [-24, -2], [-24, 0]]); armPoly(g, armSteel(g, 5, [[0, '#39424e'], [1, '#0d1015']]), [[27, 0], [13, 3.3], [-3, 4.7], [-20, 3.9], [-24, 2], [-24, 0]]); // coque : facette claire, facette sombre
  armPoly(g, '#1a1f27', [[11, -3.4], [8.6, -3.7], [8.6, 3.7], [11, 3.4]]); g.fillStyle = 'rgba(6,8,11,.7)'; for (const x of [-16, -9.5, 1.5]) g.fillRect(x, -4.5, 0.5, 9); g.fillStyle = 'rgba(255,255,255,.35)'; armPoly(g, 'rgba(255,255,255,.3)', [[25, -0.5], [13, -3], [-3, -4.4], [-3, -4], [13, -2.5]]);
  armLine(g, [[9.8, -3], [9.8, 3]], col, 0.55); armLine(g, [[-18, 0], [5.5, 0]], col, 0.7); armGlow(g, 15, 0, 4.6, col, 0.9); armPoly(g, '#0a0c10', [[-24, -2.6], [-26.4, -3.2], [-26.4, 3.2], [-24, 2.6]]); armGlow(g, -26, 0, 3, col, 0.9); });
const armMineCv = col => armSprite('m' + col, 44, 44, 8, g => { // une mine : trois plaques de blindage autour d'un noyau de plasma, et trois détecteurs
  armGlow(g, 0, 0, 15, col, 0.5); g.strokeStyle = '#12161c'; g.lineWidth = 2.4; g.beginPath(); g.arc(0, 0, 8.6, 0, 7); g.stroke(); g.strokeStyle = '#4d5764'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 8.3, 0, 7); g.stroke();
  for (let k = 0; k < 3; k++) { g.save(); g.rotate(k * 2.0944); const lit = Math.cos(k * 2.0944 - Math.PI * 0.75) * 0.5 + 0.5, h = v => `rgb(${[0.92, 1, 1.13].map(q => Math.round(v * q * (0.55 + 0.75 * lit))).join()})`, arc = (r0, r1, a) => { g.beginPath(); g.arc(0, 0, r1, -a, a); g.lineTo(Math.cos(a + 0.1) * r0, Math.sin(a + 0.1) * r0); g.arc(0, 0, r0, a + 0.1, -a - 0.1, true); g.closePath(); };
    arc(9.4, 15.6, 0.74); g.fillStyle = h(62); g.fill(); arc(10.6, 14.6, 0.66); const m = g.createRadialGradient(0, 0, 10, 0, 0, 15); m.addColorStop(0, h(74)); m.addColorStop(1, h(138)); g.fillStyle = m; g.fill(); g.strokeStyle = 'rgba(5,7,10,.7)'; g.lineWidth = 0.5; for (const a of [-0.28, 0.28]) { g.beginPath(); g.moveTo(Math.cos(a) * 10.6, Math.sin(a) * 10.6); g.lineTo(Math.cos(a) * 14.6, Math.sin(a) * 14.6); g.stroke(); }
    armLine(g, Array.from({ length: 9 }, (_, i) => [Math.cos(-0.5 + i / 8) * 12.5, Math.sin(-0.5 + i / 8) * 12.5]), col, 0.5); g.rotate(1.0472); armPoly(g, h(88), [[7.5, -1.7], [15, -1.3], [19.4, 0], [15, 1.3], [7.5, 1.7]]); armGlow(g, 18.6, 0, 2.4, col, 0.95); g.restore(); }
  g.fillStyle = '#07090c'; g.beginPath(); g.arc(0, 0, 6.6, 0, 7); g.fill(); armGlow(g, 0, 0, 6.8, col); });
const armHead = col => armSprite('h' + col, 48, 30, 8, g => { // la tête du harpon, pointe à droite : un fût d'alliage sombre, trois bobines, un noyau sous tension entre deux griffes
  const M = [[0, '#8f9aa8'], [0.2, '#566070'], [0.5, '#2c333e'], [0.8, '#171b22'], [1, '#0b0d11']], glow = (x, y, r, a) => { const m = g.createRadialGradient(x, y, 0, x, y, r); m.addColorStop(0, `rgba(255,255,255,${a})`); m.addColorStop(0.3, `rgba(${armMix(col, 0.35)},${a * 0.85})`); m.addColorStop(1, `rgba(${col},0)`); g.fillStyle = m; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  for (const s of [-1, 1]) { g.fillStyle = armSteel(g, 12, s < 0 ? [[0, '#a4afbc'], [1, '#3d4653']] : [[0, '#39414d'], [1, '#13161b']]); g.beginPath(); g.moveTo(-3, s * 2.4); g.lineTo(-7.5, s * 7.6); g.lineTo(-3.5, s * 10.6); g.lineTo(7, s * 9.4); g.lineTo(21.5, s * 2.2); g.lineTo(8, s * 6.2); g.lineTo(0.5, s * 6.6); g.lineTo(2.6, s * 2.4); g.closePath(); g.fill(); // une griffe, repliée vers l'avant
    g.strokeStyle = `rgba(${armMix(col, 0.25)},.95)`; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-3.6, s * 8.7); g.lineTo(6.6, s * 7.9); g.lineTo(17.6, s * 3.7); g.stroke(); }
  g.fillStyle = armSteel(g, 3.4, M); g.beginPath(); g.moveTo(-20, -2); g.lineTo(-17, -3.3); g.lineTo(3, -3.3); g.lineTo(6, -2); g.lineTo(6, 2); g.lineTo(3, 3.3); g.lineTo(-17, 3.3); g.lineTo(-20, 2); g.closePath(); g.fill();
  for (const x of [-15, -11, -7]) { g.fillStyle = armSteel(g, 4.4, [[0, '#d2a06a'], [0.5, '#8a4f24'], [1, '#331a0c']]); g.fillRect(x, -4.1, 2, 8.2); g.fillStyle = `rgba(${armMix(col, 0.3)},.9)`; g.fillRect(x + 2.4, -3.2, 0.6, 6.4); }
  g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(-19, -2.5, 21, 0.45); glow(9.5, 0, 7.5, 1); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(5.5, -1.3); g.lineTo(15, 0); g.lineTo(5.5, 1.3); g.closePath(); g.fill(); });
const armPut = (cv, K, x, y, a, z = 1) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(cv, -cv.width / K / 2 * z, -cv.height / K / 2 * z, cv.width / K * z, cv.height / K * z); ctx.restore(); };
function armBolt(ax, ay, bx, by, sd, n, amp, al, las, fork = false) { // un arc électrique, comme sur les coques arrachées, à la couleur des lasers du tireur
  const J = q => cruHash(sd, n, q) - 0.5, dx = bx - ax, dy = by - ay, P = [[ax, ay]]; for (let i = 1; i < 7; i++) P.push([ax + dx * i / 7 - dy * J(i) * amp, ay + dy * i / 7 + dx * J(i) * amp]); P.push([bx, by]);
  const px = 1 / scale; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); if (fork) { const b = P[3]; ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] + dy * J(11) * amp * 1.4 + dx * 0.14, b[1] - dx * J(11) * amp * 1.4 + dy * 0.14); }
  for (const [w, col, k] of [[2.6, las, 0.26], [1.1, armMix(las, 0.3), 0.55], [0.5, armMix(las, 0.85), 0.9]]) { ctx.globalAlpha = al * k; ctx.strokeStyle = `rgb(${col})`; ctx.lineWidth = w * px; ctx.stroke(); } ctx.restore();
}
function armCable(x0, y0, x1, y1, sl, now, id, pw, las) { // le câble : une gaine sombre, son cœur lumineux, et (pw : sous tension) des impulsions qui filent vers la cible et des arcs qui courent autour
  const d = hyp(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / d, ny = (x1 - x0) / d, N = 24, P = [], px = 1 / scale; for (let i = 0; i <= N; i++) { const t = i / N, e = Math.sin(Math.PI * t), o = sl > 0.03 ? e * sl * (Math.sin(t * 13 - now / 70) * 9 + Math.sin(t * 5 + now / 130) * 6) : e * Math.sin(now / 16) * 1.1; P.push([x0 + (x1 - x0) * t + nx * o, y0 + (y1 - y0) * t + ny * o]); }
  const at = t => { const u = Math.max(0, Math.min(0.9999, t)) * N, i = Math.floor(u), f = u - i; return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]; }, fl = pw ? 0.75 + 0.25 * Math.sin(now / 23) : 0.45;
  ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); if (pw) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(${las},${0.14 * fl})`; ctx.lineWidth = Math.max(9, 5 * px); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
  for (const [w, m, col] of [[4.6, 3.2, '#0c0f14'], [3, 2.1, '#39424f'], [1.4, 1, `rgba(${armMix(las, 0.35)},${fl})`]]) { ctx.strokeStyle = col; ctx.lineWidth = Math.max(w, m * px); ctx.stroke(); } ctx.restore(); if (!pw) return;
  for (let k = 0; k < 3; k++) { const [x, y] = at((now / 520 + k / 3) % 1); armLamp(x, y, 6, las, 0.6); }
  const f = Math.floor(now / 55); for (let k = 0; k < 4; k++) { if (cruHash(id + 9, f, k) > 0.5) continue; const t = cruHash(id, f, k + 20), l = Math.min(0.5, (16 + 26 * cruHash(id, f, k + 40)) / d), a = at(t * (1 - l)), b = at(t * (1 - l) + l); armBolt(a[0], a[1], b[0], b[1], id * 5 + k, f, 0.45, 0.35 + 0.4 * cruHash(id, f, k + 60), las); }
}
function armZap(q, now) { // la coque électrocutée : des arcs partent du harpon et courent sur la tôle
  const c = q.h.c, S = c.pts, las = q.el.c.las; if (!S || S.length < 6 || !elOn(c.x, c.y, c.len)) return; const f = Math.floor(now / 65), H = (k, n = 0) => cruHash(q.id + 31, f + n, k), W = p => cruWorld(c, p[0], p[1]), near = (p, D) => { let b = S[0], m = 1e9; for (const o of S) { const e = Math.abs(hyp(o[0] - p[0], o[1] - p[1]) - D); if (e < m) { m = e; b = o; } } return b; };
  armLamp(q.x, q.y, 13 + 5 * H(99), las, 0.6);
  for (let k = 0; k < 6; k++) { if (H(k) > 0.5) continue; const p = k < 2 ? [q.lx, q.ly] : S[Math.floor(H(k + 10) * S.length)], o = near(p, c.len * (0.04 + 0.07 * H(k + 20))), a = W(p), b = W(o); armBolt(a[0], a[1], b[0], b[1], q.id * 7 + k, f, 0.45, 0.35 + 0.4 * H(k + 30), las); }
  if (Math.random() < 0.15) { const p = W(S[elInt(S.length)]), a = Math.random() * 6.28, v = elRnd(20, 90); particles.push({ x: p[0], y: p[1], vx: c.dvx + Math.cos(a) * v, vy: c.dvy + Math.sin(a) * v, life: elRnd(0.2, 0.6), max: 0.6, rgb: Math.random() < 0.5 ? las : armMix(las, 0.7), sz: 1.2, loc: 1 }); }
}
function armDraw(now) {
  armHeat(now);
  for (const q of elA.pr || []) { const s = q.el, c = s.c;
    if (q.t === 5) { if (c.dead && q.end) continue; const [x0, y0] = elNose(c), e = q.end ? Math.max(0, 1 - (wt - q.end) / 0.4) : 1, x1 = q.end ? x0 + (q.x - x0) * e : q.x, y1 = q.end ? y0 + (q.y - y0) * e : q.y; if (e <= 0) continue; { const hk = (q.h || q.bh !== undefined || q.gr) && !q.end; armCable(x0, y0, x1 - Math.cos(q.a) * 19, y1 - Math.sin(q.a) * 19, hk ? 0 : q.end ? 1 : 0.5, now, q.id, hk, c.las); const ho = q.bh === undefined ? 1 : Math.max(0, 1 - (wt - q.tL) * 1.6); if (ho > 0) { ctx.save(); ctx.globalAlpha = ho; armPut(armHead(c.las), 8, x1 + (hk ? Math.cos(q.a) * 5 : 0), y1 + (hk ? Math.sin(q.a) * 5 : 0), q.a); ctx.restore(); } if (hk && q.h) armZap(q, now); else if (hk && q.gr) armGround(q, now); } continue; } // (raté ou lâché : le câble se rembobine)
    if (q.end || !elOn(q.x, q.y, 90)) continue; const Z = armLens(q); ctx.save(); if (Z) { ctx.globalAlpha = Z[1]; ctx.translate(q.x, q.y); const m = Math.atan2(q.vy, q.vx); ctx.rotate(m); ctx.scale(Z[0], 1 / Z[0]); ctx.rotate(-m); ctx.translate(-q.x, -q.y); } armOne(q, now, Z ? Z[1] : 1); ctx.restore(); } // (étiré près d'un trou noir)
  armLoad(now);
}
function armLens(q) { for (const b of B) if (b && b.bh && !b.gone) { const d = hyp(b.x - q.x, b.y - q.y), RL = b.r * INF_LENS; if (d < RL) { const e = Math.max(0, Math.min(1, (RL - d) / (RL - b.r))); return [1 + 1.5 * e, 1 - e ** 3]; } } return null; }
function armGround(q, now) { // le courant court sur le sol, autour du harpon planté
  const b = B[q.gr[0]]; if (!b) return; const a0 = Math.atan2(q.y - b.y, q.x - b.x), f = Math.floor(now / 65), P = a => { const r = surfR(b, Math.cos(a), Math.sin(a)) + 1; return [b.x + Math.cos(a) * r, b.y + Math.sin(a) * r]; }; for (let k = 0; k < 6; k++) { if (cruHash(q.id, f, k) > 0.6) continue; const g = k % 2 ? 1 : -1, s = cruHash(q.id, f, k + 9) * 34 / b.r, A = P(a0 + g * s), Z = P(a0 + g * (s + (8 + 16 * cruHash(q.id, f, k + 20)) / b.r)); armBolt(A[0], A[1], Z[0], Z[1], q.id + k, f, 0.5, 0.7, q.el.c.las); }
}
function armOne(q, now, al0) { const s = q.el, c = s.c;
    if (q.t === 2) { const a = Math.atan2(q.vy, q.vx), hx = Math.cos(a), hy = Math.sin(a), l = Math.min(46, (wt - q.t0) * ARM_V); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; for (const [w, k, col, al] of [[17, 1, c.las, 0.14], [9, 1, c.las, 0.4], [4.6, 0.8, c.las, 0.9], [2.4, 0.62, '255,255,255', 1]]) { const g = ctx.createLinearGradient(q.x - hx * l * k, q.y - hy * l * k, q.x, q.y); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.75, `rgba(${col},${al})`); g.addColorStop(1, `rgba(${col},${al})`); ctx.strokeStyle = g; ctx.lineWidth = Math.max(w, w * 0.3 / scale); ctx.beginPath(); ctx.moveTo(q.x - hx * l * k, q.y - hy * l * k); ctx.lineTo(q.x, q.y); ctx.stroke(); } ctx.restore(); return; } // une traînante de plasma
    if (q.t === 3) { const hx = Math.cos(q.a), hy = Math.sin(q.a), k = Math.min(1, (wt - q.t0) / 0.35); infFlameDraw({ x: q.x - hx * 23, y: q.y - hy * 23 }, q.a + Math.PI, 46 * k * (0.85 + 0.3 * Math.random()), 3.4, [[1, c.las, 0.7], [0.65, armMix(c.las, 0.5), 0.85], [0.36, '255,255,255', 1]]); armPut(armTorp(c.las), 8, q.x, q.y, q.a); if (Math.floor(now / 160) % 3 === 0) armLamp(q.x + hx * 15, q.y + hy * 15, 8, c.las); return; }
    if (q.t === 4) { if (!q.fu && !s.me) return; /* (invisible pour les autres tant qu'elle dort) */ const u = q.fu ? Math.min(1, (wt - q.fu) / ARM_M.f) : 0, al = q.fu ? s.me ? 1 : Math.min(1, (wt - q.fu) / 0.45) : Math.max(0.6, 1 - (wt - q.t0) / 2), p = q.fu ? 0.5 + 0.5 * Math.sin((wt - q.fu) * (8 + 26 * u * u)) : (now + q.id * 370) % 1300 < 130 ? 0.5 : 0;
      if (q.fu) armLamp(q.x, q.y, (24 + 26 * u) * (0.7 + 0.3 * p), c.las, al * (0.25 + 0.35 * p)); ctx.save(); ctx.globalAlpha = al * al0; armPut(armMineCv(c.las), 8, q.x, q.y, q.a); ctx.restore(); if (p) armLamp(q.x, q.y, 9 + 6 * p, armMix(c.las, 0.2), al * p * al0); }
}
function armLoad(now) {
  for (const s of elA.ships) { const c = s.c; if (c.dead || !c.in || s.ch === null || s.md < 2 || !elOn(c.x, c.y, 300)) continue; const k = Math.min(1, (wt - s.ch) / elCh(s)), hx = Math.cos(c.a), hy = Math.sin(c.a), [x, y] = elNose(c); // la charge, au bout du nez
    if (s.md === 2) { for (const n of [-1, 0, 1]) { const X = x - hy * n * 7 + hx * 3, Y = y + hx * n * 7 + hy * 3, e = Math.max(0, Math.min(1, k * 3 - n - 1)); if (e > 0) armLamp(X, Y, 5 + 11 * e * (0.85 + 0.15 * Math.sin(now / 30 + n)), c.las, 0.5 + 0.5 * e); } } // trois canons chauffent l'un après l'autre
    else if (s.md === 3) { const o = -20 + 44 * k * k * (3 - 2 * k); ctx.save(); ctx.translate(x, y); ctx.rotate(c.a); ctx.beginPath(); ctx.rect(-3, -40, 90, 80); ctx.clip(); armPut(armTorp(c.las), 8, o, 0, 0); ctx.restore(); if (k > 0.5 && Math.floor(now / 110) % 2) armLamp(x + hx * (o + 15), y + hy * (o + 15), 8, c.las); } // la torpille sort de son tube
    else if (s.md === 5) { const o = -26 + 44 * k * k * (3 - 2 * k); ctx.save(); ctx.translate(x, y); ctx.rotate(c.a); ctx.beginPath(); ctx.rect(-3, -40, 90, 80); ctx.clip(); armPut(armHead(c.las), 8, o, 0, 0); ctx.restore(); const f = Math.floor(now / 60); if (k > 0.3) for (const g of [-1, 1]) if (cruHash(s.k, f, g + 4) < 0.7) armBolt(x + hx * (o + 21), y + hy * (o + 21), x + hx * o - hy * 9 * g, y + hy * o + hx * 9 * g, s.k + g + 3, f, 0.5, k, c.las); } }
}
function armLamp(x, y, r, col, al = 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.22, `rgba(${col},.95)`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.restore(); }
function armIcon(w, x, y, r, col) { // le dessin d'une arme sur son bouton (r : rayon du bouton)
  const k = r / 22, ln = (P, l) => { ctx.beginPath(); P.forEach(([a, b], i) => i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); for (const [q, c] of l) { ctx.lineWidth = q; ctx.strokeStyle = c; ctx.stroke(); } };
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.lineCap = ctx.lineJoin = 'round';
  if (w === 'g') gammaFlame(0, 11, 13.2, ['#2f7dff', '#5ac8ff', '#e6f7ff'], 1);
  else if (w === 0) ln([[-11, 11], [11, -11]], [[8, `rgba(${col},0.45)`], [4.4, `rgb(${col})`], [1.8, '#fff']]);
  else if (w === 1) { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 9); g.addColorStop(0, '#fff'); g.addColorStop(0.5, '#fff'); g.addColorStop(0.8, `rgb(${col})`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = `rgb(${col})`; ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.5; for (const [d, o] of [[9.5, 0], [12, 0.24], [13, -0.06], [16.5, 0.16]]) { const X = Math.cos(a + o) * d, Y = Math.sin(a + o) * d; d === 9.5 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y); } } ctx.stroke(); }
  else if (w === 2) for (const [a, b] of [[-7.5, -4], [0.5, 1], [8, 6.5]]) ln([[a - 4.5, b + 4.5], [a + 4.5, b - 4.5]], [[5.4, `rgba(${col},0.4)`], [3.2, `rgb(${col})`], [1.4, '#fff']]);
  else { { const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 19); g.addColorStop(0, 'rgba(196,214,236,.42)'); g.addColorStop(1, 'rgba(196,214,236,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 19, 0, 7); ctx.fill(); } /* (un peu de lumière derrière l'acier) */ const [cv, z, a] = w === 3 ? [armTorp(col), 0.64, -Math.PI / 4] : w === 4 ? [armMineCv(col), 0.82, -0.52] : [armHead(col), 0.72, -Math.PI / 4]; if (w === 5) { ctx.beginPath(); ctx.moveTo(-7, 7); ctx.bezierCurveTo(-14, 13, -17, 4, -11, 0); for (const [q, o] of [[3, '#10141a'], [1.8, '#4a5564'], [0.8, `rgb(${armMix(col, 0.4)})`]]) { ctx.strokeStyle = o; ctx.lineWidth = q; ctx.stroke(); } }
    armPut(cv, 8, w === 5 ? 2 : 0, w === 5 ? -2 : 0, a, z); if (w === 3) { const g = ctx.createLinearGradient(-11, 11, -17, 17); g.addColorStop(0, `rgb(${armMix(col, 0.5)})`); g.addColorStop(1, `rgba(${col},0)`); ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-11.4, 11.4); ctx.lineTo(-15.5, 15.5); ctx.stroke(); } }
  ctx.restore();
}

// ----- modale du croiseur : la place de Gamma, et ce que font les six armes (deux sont tirées au sort à chaque bataille) -----
function armPic(w, r, col) { const c = el('canvas', { width: r * 2 * dpr, height: r * 2 * dpr, style: `position:static;display:block;width:${r * 2}px;height:${r * 2}px;flex:none` }), keep = ctx; ctx = c.getContext('2d'); ctx.scale(dpr, dpr); try { armIcon(w, r, r, r, col); } finally { ctx = keep; } return c; }
const armMini = (l, x, y, r, col) => l.forEach((w, k) => armIcon(w, x + k * r * 1.9, y, r, col)); // les deux armes de quelqu'un, dans un classement
function armPicker() {
  let cur = 0; const T = 'color:rgba(255,255,255,.6)', map = el('div', { style: 'position:relative;height:190px;border-radius:14px;background:#05070d;overflow:hidden' }), list = el('div', { style: 'display:grid;grid-template-columns:repeat(3,1fr);gap:8px' }), txt = el('div', { style: `font-size:12px;line-height:1.35;min-height:49px;text-align:center;${T}` });
  const pic = (w, r) => armPic(w, r, EL_LASER[elMine().las]);
  const fill = () => { // les trois boutons sur un même arc de cercle, à égale distance du cercle de pilotage
    const sg = elLeft ? 1 : -1, R = 90, cy = 132, at = (x, y, d) => `position:absolute;box-sizing:border-box;border-radius:50%;display:flex;align-items:center;justify-content:center;width:${d}px;height:${d}px;left:calc(50% + ${x - sg * 38 - d / 2}px);top:${y - d / 2}px;`;
    map.replaceChildren(el('div', { style: at(0, cy, 88) + 'border:1.5px dashed rgba(255,255,255,.3);font-size:11px;color:rgba(255,255,255,.45)' }, 'Pilotage'), ...[0, 1, 2].map(p => { const a = p * Math.PI / 4, g = p === armG; return el('div', { role: 'button', style: at(sg * R * Math.cos(a), cy - R * Math.sin(a), 52) + `cursor:pointer;background:rgba(0,0,0,.5);border:2px solid ${g ? '#87cefa' : 'rgba(255,255,255,.45)'}`, onclick: () => { armG = p; try { localStorage.setItem('orbite-elite-armes', JSON.stringify([0, 1, 2].map(k => k === p ? 'g' : 0))); } catch (e) {} fill(); } }, g ? pic('g', 22) : el('div', { style: 'font-size:22px;font-weight:800;color:rgba(255,255,255,.75)' }, '?')); }));
    txt.replaceChildren(el('b', { style: 'color:#fff' }, ARM[cur].n), ` : ${ARM[cur].d}`);
    list.replaceChildren(...ARM.map((A, w) => el('div', { role: 'button', style: `border-radius:12px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:9px 4px 8px;box-sizing:border-box;border:2px solid ${w === cur ? '#fff' : 'rgba(255,255,255,.1)'};background:${w === cur ? 'rgba(255,255,255,.14)' : '#1c1c20'}`, onclick: () => { cur = w; fill(); } }, pic(w, 20), el('div', { style: 'font-size:13px;font-weight:800' }, A.n), el('div', { style: `font-size:11px;white-space:nowrap;${T}` }, `Recharge ${A.rl} s`)))); };
  fill(); const o = el('div', { style: 'display:flex;flex-direction:column;gap:10px' }, el('div', { style: `font-size:11.5px;text-align:center;${T}` }, 'Deux armes tirées au sort à chaque bataille'), map, el('div', { style: `font-size:11.5px;text-align:center;${T}` }, 'Touche un bouton pour y placer Gamma'), list, txt); o.fill = fill; return o;
}
