// Orbite — mode « Vers l’infini » : un niveau sans fin, joué avec le moteur, les commandes et les effets des niveaux
// (trajectoire prévue, chocs entre astres, explosions, Gamma…). Le monde est très haut (INF_H m) : on part d'une planète tout
// en bas et on monte aussi loin que possible. Les astres sont tirés au hasard (comme le fond de l'accueil, tailles de l'éditeur)
// par zones de INF_ZONE m, générées à mesure qu'on avance, avec une large bande dégagée entre deux zones.
// Règles propres à ce mode :
// - on ne se pose jamais : toucher un astre, c'est s'écraser (sauf avec le bouclier) ; le nez reste vers l'avant, incliné selon
//   la trajectoire, jamais tête en bas ;
// - le gaz est remis à plein à chaque zone passée ; pas d'ombre (les gaz ne sont jamais coupés) ;
// - Gamma (jauge remplie près des étoiles) est une propulsion, à lancer quand on veut avec son bouton ; jauge vide, le bouton
//   consomme un bouclier (s'il y en a) comme une jauge pleine ;
// - jauge Gamma pleine, si on continue de la remplir, un bouclier en V se forme devant le vaisseau (jusqu'à 3) : au choc contre un
//   astre (pas une étoile), l'astre est coupé en deux et le vaisseau passe ; il ouvre aussi une ceinture (et reste actif pour la
//   planète qui la porte) ; il disparaît après usage ; chaque impact encaissé freine de 100 m/s ; avec trois boucliers, une étoile
//   éclate en deux (les trois partent d'un coup, freinage de 200 m/s) ;
// - score : chaque mètre gagné en hauteur compte, multiplié par la vitesse (×1 sous 100 m/s, ×2 de 100 à 200 m/s… jusqu'à ×10).
// Les records (distance et score) sont gardés à part : ils ne touchent pas aux étoiles des niveaux.
const INF_H = 2e6;        // hauteur du monde (m)
const INF_ZONE = 8000;    // longueur d'une zone (m), soit quatre écrans
const INF_GAP = 700;      // bande dégagée de chaque côté d'une limite de zone (m)
const INF_FUEL = 6;       // réservoir (s de pleine poussée)
const INF_BOOST = 70;     // accélération de la propulsion Gamma (m/s²)
const INF_SHIELD_RGB = [['90,200,255', '135,206,250', '235,250,255'], ['60,220,110', '120,240,160', '230,255,235'], ['255,60,50', '255,120,100', '255,235,230']]; // couleur du V : 1 bouclier bleu, 2 vert, 3 rouge
const INF_SHIELD_MAX = 3; // boucliers cumulables (un V de plus devant les autres : la pointe s'affine)
const INF_TILT = 1.4;     // inclinaison maximale du vaisseau (rad, ~80°)
const INF_R = [20, 240];  // tailles des astres : celles de l'éditeur
let infTopY = 0, infZone = 1, infGenZ = 0, infSys = [], infFuelT = -1e9, infN = 0, infStartY = 0;
let infShieldBelt = null, infScore = 0, infShield = 0, infShieldC = 0, infShieldT = -1e9, infGraceT = -1e9, infStarGraceT = -1e9, infRecD = false, infRecS = false;
let infBest = { m: 0, s: 0 }, infDust = [], infDustAng = {}, infSkyPrev = null, infSkyT = -1e9, infSkyK = 0;
const INF_SKY_FADE = 4000; // fondu d'un fond à l'autre (ms)
try { const o = JSON.parse(localStorage.getItem('orbite-infini-record') || '{}'); infBest = { m: +o.m || 0, s: +o.s || 0 }; } catch (e) {}

function infStart() {
  homeBg = false; touches.clear(); keys.clear(); cancelJobs();
  let Lx;
  for (let tries = 0; tries < 30; tries++) { // la planète de départ doit voir une étoile (lumière du décor)
    Lx = { name: 'Vers l’infini', h: INF_H, simH: 4000, planets: [{ type: 'terre', x: WORLD_W / 2, y: INF_H - 300, r: 100, axis: Math.round(rndR(-40, 40)) }],
      start: { p: 0, a: -Math.PI / 2 }, steps: [], fuel: INF_FUEL, time: 1e6, belts: [], sky: 'hasard' };
    infSys = [{ x: WORLD_W / 2, y: INF_H - 300, ext: 140 }]; infGenZ = 0;
    infGen(Lx, infGenZ++); infGen(Lx, infGenZ++);
    const s0 = startState(Lx), lit = !inShadow(snapshot(Lx, 0), s0.x, s0.y); invalidate(Lx);
    if (lit) break;
  }
  loadLevel(lvl, Lx); // (loadLevel remet infMode à faux)
  infMode = true; sweepT = -1e9; camY = camTarget(); nameT = performance.now();
  infDrift();
  infStartY = infTopY = ship.y; infZone = 1; infFuelT = -1e9; infN = 0;
  for (const k in infStarSeen) delete infStarSeen[k];
  infDust = []; infDustAng = {}; infSkyPrev = null; infSkyT = -1e9; infSkyK = skyLight ? skyLight.k : 0;
  infScore = 0; infShieldBelt = null; infShield = 0; infShieldC = 0; infShieldT = -1e9; infGraceT = -1e9; infStarGraceT = -1e9; infStarFrags = new Set(); infRecD = infRecS = false;
  screen = 'game';
}
function infQuit() { touches.clear(); keys.clear(); cancelJobs(); infMode = false; screen = 'home'; }
const infDist = () => Math.max(0, Math.round(infStartY - infTopY));
const infFmt = n => Math.round(n).toLocaleString('fr-FR');
const infMult = () => Math.min(10, 1 + Math.floor(hyp(ship.vx, ship.vy) / 100));
const infTitle = () => `Zone ${infZone}`;

// noms des astres : tirés au hasard parmi ceux des niveaux 1 à 60 (noms d'étoiles pour les étoiles, de planètes pour les autres)
let infNamePool = null;
function infNamePick(star) {
  if (!infNamePool) {
    const s = new Set(), p = new Set();
    (typeof LEVELS !== 'undefined' ? LEVELS : []).slice(0, 60).forEach((lv, i) => lv.planets.forEach((q, j) => {
      const lk = typeof LOOKS !== 'undefined' && LOOKS[i] && LOOKS[i].p && LOOKS[i].p[j], n = (lk && lk.name) || q.name;
      if (n) (q.star ? s : p).add(n);
    }));
    infNamePool = { s: [...s], p: [...p] };
  }
  const a = star && infNamePool.s.length ? infNamePool.s : infNamePool.p;
  return a.length ? a[Math.floor(Math.random() * a.length)] : undefined;
}

// réglage du débit de gaz (bouton « Réglages ») : plus de débit, vaisseau plus vif, mais plus de gaz consommé
let infDebit = 1;
try { infDebit = Math.max(0.5, Math.min(2, +localStorage.getItem('orbite-infini-debit') || 1)); } catch (e) {}
function infOpenCfg() {
  const save = () => { try { localStorage.setItem('orbite-infini-debit', String(infDebit)); } catch (e) {} };
  const TH = 190, fill = el('div', { style: 'position:absolute;left:0;right:0;bottom:0;border-radius:7px;background:linear-gradient(#ff9f0a,#30d158)' });
  const knob = el('div', { style: 'position:absolute;left:50%;width:30px;height:30px;margin-left:-15px;border-radius:15px;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.5)' });
  const track = el('div', { style: `position:relative;width:14px;height:${TH}px;border-radius:7px;background:rgba(255,255,255,.12)` }, fill, knob);
  const val = el('div', { style: 'font-size:15px;font-weight:700;min-height:18px' });
  const show = () => { const v = (infDebit - 0.5) / 1.5; fill.style.height = v * 100 + '%'; knob.style.bottom = `calc(${v * 100}% - 15px)`; val.textContent = Math.round(infDebit * 100) + ' %'; };
  const set = y => { const r = track.getBoundingClientRect(), v = Math.max(0, Math.min(1, 1 - (y - r.top) / r.height)); infDebit = Math.round((0.5 + v * 1.5) * 20) / 20; save(); show(); };
  const zone = el('div', { style: 'padding:15px 20px;touch-action:none;cursor:pointer;display:flex;justify-content:center' }, track);
  zone.addEventListener('pointerdown', e => { e.preventDefault(); zone.setPointerCapture(e.pointerId); set(e.clientY); });
  zone.addEventListener('pointermove', e => { if (zone.hasPointerCapture(e.pointerId)) set(e.clientY); });
  const card = el('div', { style: 'background:#1c1c20;border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:12px 10px;display:flex;flex-direction:column;align-items:center;gap:10px' },
    el('div', { style: 'font-size:13px;font-weight:700;text-align:center' }, 'Débit de gaz'), val, zone,
    el('div', { style: 'font-size:11px;line-height:1.35;color:rgba(255,255,255,.55);text-align:center' }, 'Plus de débit : le vaisseau est plus vif dans les virages, mais consomme plus de gaz.'),
    el('button', { style: 'min-height:36px;padding:0 8px;font-size:13px;width:100%', onclick: () => { infDebit = 1; save(); show(); } }, 'Reset'));
  modal((box, close) => {
    box.style.width = 'min(100%,300px)';
    box.append(el('h3', {}, 'Réglages du vaisseau'), card, el('button', { class: 'pri', onclick: close }, 'OK'));
    show();
  });
}

// ===== Génération d'une zone =====
// des « systèmes » (un astre, ses lunes, sa ceinture ; ou une étoile, ses planètes et parfois une étoile compagne en orbite),
// posés sans se chevaucher, avec toujours un passage entre deux (les astres qui dérivent finiront, eux, par percuter quelque chose)
function infGen(Lx, z) {
  const P = Lx.planets, d = Math.min(1, z / 10);
  const yBot = INF_H - z * INF_ZONE - (z ? INF_GAP : 900), yTop = INF_H - (z + 1) * INF_ZONE + INF_GAP;
  const nSys = Math.min(16, 7 + Math.round(z * 0.8)), nStar = 1 + (rndChance(0.25 + 0.5 * d) ? 1 : 0), gap = 140 - 50 * d;
  infSys = infSys.filter(s => s.y - s.ext < yBot + 2000);
  for (let k = 0; k < nSys; k++) {
    const sys = k < nStar ? infStarSys(z, d) : infPlanetSys(z, d), e = sys.ext, sr = sys.star ? sys.bodies[0].r : 0;
    if (yBot - yTop < 2 * e) continue;
    for (let tries = 0; tries < 60; tries++) {
      const x = sys.star ? rndR(-0.5 * sr - 40, WORLD_W + 0.5 * sr + 40) // une étoile : n'importe où, même un peu hors de l'écran
        : sys.be ? (rndChance(0.5) ? rndR(sys.be * 0.4, WORLD_W - 200 - sys.be) : rndR(200 + sys.be, WORLD_W - sys.be * 0.4)) // ceinture : 200 m libres d'un côté au moins
        : rndR(Math.min(WORLD_W / 2, e * 0.4), Math.max(WORLD_W / 2, WORLD_W - e * 0.4)), y = rndR(yTop + e, yBot - e);
      if (infSys.some(s => hyp(s.x - x, s.y - y) < s.ext + e + gap + (s.drift || sys.drift ? 120 : 0))) continue;
      const base = P.length;
      sys.bodies.forEach(p => { p.x = x; p.y = y; p.name = infNamePick(p.star); if (p.orbit) p.orbit.p = base + p.orbit.p; P.push(p); });
      for (const bl of sys.belts) Lx.belts.push({ ...bl, p: base + bl.p });
      infSys.push({ x, y, ext: e, drift: !!sys.drift });
      break;
    }
  }
}
const infSize = () => Math.round(rndR(INF_R[0], INF_R[1]));
function infRings(p) { // anneaux : forme, couleur, orientation et ovale au hasard
  if (!hasRings(p)) return;
  if (p.ring === true || !p.ring) p.ring = rndPick(RING_COLORS);
  if (!p.ringForm) p.ringForm = rndPick(Object.keys(RING_FORMS));
  p.ringTilt = Math.round(rndR(-90, 90)); p.ringFlat = +rndR(0.12, 0.85).toFixed(2);
}
function infNoRings(p) { delete p.ring; delete p.ringForm; delete p.ringTilt; delete p.ringFlat; if (p.type === 'saturne') p.ring = false; }
const INF_BELT_MAX = 380; // rayon extérieur maximal d'une ceinture : il reste toujours au moins 200 m de passage sur un côté
function infBelt(ext, p, d) { // ceinture : épaisseur, ovale, inclinaison, couleurs et rochers au hasard (réglages de l'éditeur)
  const inner = ext + rndR(30, 0.6 * p.r + 80); if (inner > INF_BELT_MAX - 6) return null; // astre (anneaux, lunes) trop grand : pas de ceinture
  const w = Math.round(Math.min(rndR(6, 60 + 240 * d), 2 * (INF_BELT_MAX - inner))), bl = { p: 0, r: Math.round(inner + w / 2), w };
  bl.e = +rndR(0.3, 1).toFixed(2); if (bl.e >= 0.99) delete bl.e;
  bl.tilt = Math.round(rndR(-90, 90));
  if (rndChance(0.6)) bl.vc = +rndR(0.2, 1).toFixed(2);
  if (rndChance(0.6)) bl.rs = +rndR(0.6, 2.2).toFixed(2);
  return bl;
}
function infMoon(q, dMin) { // une lune autour de l'astre q, au-delà de dMin
  const m = randBody();
  m.r = Math.max(INF_R[0], Math.round(q.r * rndR(0.12, 0.35)));
  infNoRings(m);
  m.orbit = { p: 0, d: Math.round(dMin + m.r + rndR(10, 0.8 * q.r + 30)), a0: +rndR(0, 6.28).toFixed(2), dir: rndChance(0.5) ? 1 : -1 };
  return m;
}
function infPlanetSys(z, d) {
  const p = randBody(), bodies = [p], belts = [];
  p.r = infSize(); if (!z) p.r = Math.min(p.r, 130);
  if (d) p.g = +Math.min(3, (p.g || 1) * (1 + 0.4 * d)).toFixed(2);
  infRings(p);
  let ext = p.r * (hasRings(p) ? 2.4 : 1);
  if (rndChance(0.3 + 0.25 * d)) { // une ou deux lunes
    let dMin = p.r * (hasRings(p) ? 3.1 : 1.6);
    for (let n = rndChance(0.3) ? 2 : 1; n > 0; n--) { const m = infMoon(p, dMin); bodies.push(m); dMin = m.orbit.d + m.r + 30; ext = Math.max(ext, m.orbit.d + m.r); }
  }
  let be = 0;
  if (rndChance(0.15 + 0.25 * d)) { const bl = infBelt(ext, p, d); if (bl) { belts.push(bl); ext = bl.r + bl.w / 2; be = ext + HULL_R; } }
  let drift = null;
  if (z && rndChance(0.12 + 0.35 * d)) { // il dérive : il traverse la zone et percute ce qu'il croise
    const a = (rndChance(0.5) ? 0 : Math.PI) + rndR(-0.8, 0.8), v = rndR(6, 14 + 30 * d);
    drift = p.drift = { vx: Math.cos(a) * v, vy: Math.sin(a) * v };
  }
  return { bodies, belts, ext: ext + 20, drift, be };
}
function infStarZones(S) { // zones de l'étoile bornées pour garder un passage dans 1 000 m de large
  S.dz = Math.min(S.dz, 650 / S.r); S.az = Math.min(S.az, S.dz - 0.3, 320 / S.r);
  if (S.az < 1.05) delete S.az; else S.az = +S.az.toFixed(1);
  if (S.dz < 1.05) delete S.dz; else S.dz = +S.dz.toFixed(1);
}
function infStarSys(z, d) {
  const S = randStar(), bodies = [S];
  S.r = infSize(); infStarZones(S);
  if (d) S.g = +Math.min(3, S.g * (1 + d)).toFixed(2);
  let ext = S.r * Math.max(1, S.dz || 1), dMin = ext + 40;
  for (let n = Math.floor(rndR(0, 1.99 + 2 * d)); n > 0; n--) { // planètes en orbite autour de l'étoile
    const o = randBody(); o.r = Math.round(rndR(INF_R[0], 140)); infRings(o);
    const oe = o.r * (hasRings(o) ? 2.4 : 1);
    o.orbit = { p: 0, d: Math.round(dMin + oe + rndR(0, 140)), a0: +rndR(0, 6.28).toFixed(2), dir: rndChance(0.5) ? 1 : -1 };
    bodies.push(o); dMin = o.orbit.d + oe + 40; ext = Math.max(ext, o.orbit.d + oe);
  }
  if (rndChance(0.2 + 0.3 * d)) { // une étoile compagne, plus petite, en orbite (tout à l'extérieur)
    const C = randStar(); C.r = Math.round(rndR(INF_R[0], Math.max(INF_R[0] + 2, 0.6 * S.r))); infStarZones(C);
    const ce = C.r * Math.max(1, C.dz || 1);
    C.orbit = { p: 0, d: Math.round(dMin + ce + rndR(40, 140)), a0: +rndR(0, 6.28).toFixed(2), dir: rndChance(0.5) ? 1 : -1 };
    bodies.push(C); ext = Math.max(ext, C.orbit.d + ce);
  }
  let drift = null;
  if (z && rndChance(0.1 * d + 0.05)) { const a = rndR(0, Math.PI * 2), v = rndR(3, 8 + 6 * d); drift = S.drift = { vx: Math.cos(a) * v, vy: Math.sin(a) * v }; } // une étoile qui dérive lentement
  return { bodies, belts: [], ext: ext + 30, drift, star: true };
}
// mise en mouvement des astres qui dérivent (une fois le niveau chargé : leur état vit dans L._dyn)
function infDrift() {
  L.planets.forEach((p, i) => { if (!p.drift) return; const st = freeBody(i); st.vx = p.drift.vx; st.vy = p.drift.vy; delete p.drift; });
}

// ===== Gamma, bouclier, chocs =====
function infBoostStart() { if (gamma <= 0.02 && infShield > 0) { infShield--; gamma = 1; } gammaUsed = true; } // jauge vide : un bouclier vaut une jauge pleine
const infBoosting = () => infMode && state === 'play' && gammaUsed && gamma > 0 && !ship.dead;
// choc (crash rendu par la physique) : true = le vaisseau continue (bouclier, ou juste après l'avoir utilisé)
function infCrash(r) {
  const now = performance.now();
  if (r.crash === 'star' || r.crash === 'aspire') { // trois boucliers : l'étoile éclate en deux, les trois boucliers partent d'un coup
    if (now < infStarGraceT || infStarFrags.has(r.p)) return true;
    if (infShield < INF_SHIELD_MAX) return false;
    if (r.crash === 'aspire') { const S = snapshot(L, wt)[r.p]; if (!S || hyp(ship.x - S.x, ship.y - S.y) > S.r + HULL_R) return true; } // il traverse la zone d'aspiration jusqu'à l'étoile
    infSplitStar(r.p); infShield = 0; infShieldBelt = null; infStarGraceT = now + 1200; infGraceT = now + 700; infBrake(200);
    return true;
  }
  if (r.crash === 'belt') { // ceinture : le bouclier l'ouvre (les cailloux sont projetés) et reste là pour la planète qui la porte
    if (!infShieldBelt) { if (!infShield) return false; infShieldBelt = { p: r.p ?? -1, t: now }; infBrake(100); flashes.push({ x: ship.x, y: ship.y, r: 70, t0: now, rgb: '135,206,250', dur: 500 }); }
    knockBelt(ship.x, ship.y, ship.vx, ship.vy);
    return true;
  }
  if (now < infGraceT) return true; // il finit de traverser l'astre qu'il vient de couper
  if (infStarFrags.has(r.p)) return true; // il finit de traverser les bulles de l'étoile
  const i = r.p ?? -1;
  if (!infShield || i < 0 || !L.planets[i] || L.planets[i].star) return false;
  infShield--; infShieldBelt = null; infGraceT = now + 700; infBrake(100);
  const D = dynBody(i), A = snapshot(L, wt)[i], n0 = L.planets.length, p0 = particles.length, rocky = rockGlow(i);
  // coupé en deux le long de la course : les deux morceaux sont inégaux selon l'endroit traversé (un bout trop petit : il est rasé)
  const cut = !!(D.h[i] && splitPlanet(i, -1, A, { x: ship.x, y: ship.y, vx: ship.vx, vy: ship.vy, r: 26 }));
  if (cut) infSplitReact(i, n0, p0, rocky);
  if (!cut && !infShave(i, A)) { // tout petit astre : il éclate entièrement, en éclats et morceaux à sa taille (comme un impact)
    const h = D.h[i], all = h.map((old, k) => [k, 0, old]);
    freeChildren(i); debris(i, all, ship.vx, ship.vy, hyp(ship.vx - A.vx, ship.vy - A.vy) + 30);
    D.gone[i] = true; delete D.st[i];
  }
  flashes.push({ x: ship.x, y: ship.y, r: 90, t0: now, rgb: '135,206,250', dur: 600 });
  invalidate(L);
  return true;
}

// l'étoile i est percutée avec trois boucliers : exactement comme un astre magmatique percuté par une lune (fusion complète,
// coupé en deux bulles de lave qui se déforment, ondulent puis se reforment, avec les mêmes éclats et gerbes), mais plus lumineux :
// les deux bulles gardent l'éclat de l'étoile (halo de sa couleur, glowC)
let infStarFrags = new Set(); // bulles que le vaisseau finit de traverser (pas de collision tant qu'il n'en est pas sorti)
function infSplitStar(i) {
  const D = dynBody(i), S = snapshot(L, wt)[i], p = L.planets[i]; if (!S || S.gone) return;
  const n0 = L.planets.length, c = liveRGB(i, p).join(',');
  (D.heat = D.heat || {})[i] = { lx: 0, ly: 0, t0: wt - 100, full: true }; // l'étoile est toute en fusion : ses deux moitiés aussi
  if (!splitPlanet(i, -1, S, { x: ship.x, y: ship.y, vx: ship.vx, vy: ship.vy, r: 26 })) { infSplitStarSimple(i); return; }
  const tp = Math.max(0, Math.min(1, p.temp ?? 0.5)), tint = tp < 0.35 ? ['235,60,40', +(0.42 * (0.35 - tp) / 0.35 + 0.08).toFixed(2)] : tp > 0.6 ? ['252,252,255', +(0.7 * (tp - 0.6) / 0.4).toFixed(2)] : null; // géante rouge : un peu rouge ; naine blanche : blanche
  for (let n = n0; n < L.planets.length; n++) { L.planets[n].glowC = c; L.planets[n].core = 'magma'; if (tint) L.planets[n].glowTint = tint; infStarFrags.add(n); }
  flashes.push({ x: S.x, y: S.y, r: S.r * 3.2, t0: performance.now(), rgb: c, dur: 1500, ring: true });
  invalidate(L); B = snapshot(L, wt);
}
// réaction des deux morceaux selon la structure de l'astre : magmatique, ils partent en fusion complète (deux bulles de lave qui
// ondulent puis se reforment) ; rocheux, ce sont deux blocs de roche (tranche nette, pas de lave, éclats et poussière de roche)
function infSplitReact(i, n0, p0, rocky) {
  const D = L._dyn;
  for (let n = n0; n < L.planets.length; n++) {
    if (rocky) { L.planets[n].core = 'roc'; if (D.lava) D.lava[n] = 0; if (D.hv && D.hv[n]) D.hv[n].fill(0); if (D.heat) delete D.heat[n]; }
    else { L.planets[n].core = 'magma'; (D.heat = D.heat || {})[n] = { lx: 0, ly: 0, t0: wt - 100, full: true }; (D.lava = D.lava || {})[n] = 1; }
  }
  if (rocky) { // le cœur d'un astre rocheux ne crache pas de magma : poussière et éclats de sa roche
    const c = bodyColor(i).split(',').map(Number), rock = k => c.map(v => Math.max(0, Math.min(255, Math.round(v * k)))).join(',');
    for (let k = p0; k < particles.length; k++) { const q = particles[k]; if (q.magma !== undefined || q.rgb === '140,50,22' || q.rgb === '255,150,60') { delete q.magma; q.rgb = rock(0.55 + Math.random() * 0.6); } }
  }
}

// choc rasant avec le bouclier : le bout de l'astre (du côté de la course du vaisseau) est rasé net, en éclats comme un impact ;
// le reste de l'astre ne bouge pas. Faux si le vaisseau passe trop près du centre (c'est alors une vraie coupe) ou si rien n'est enlevé
function infShave(i, A) {
  const D = L._dyn, h = D && D.h[i]; if (!h) return false;
  let tx = ship.vx - A.vx, ty = ship.vy - A.vy; const vl = hyp(tx, ty) || 1; tx /= vl; ty /= vl;
  const nx = -ty, ny = tx, w = 26 * 0.8 + 2, sd = (A.x - ship.x) * nx + (A.y - ship.y) * ny, sg = sd >= 0 ? 1 : -1;
  if (Math.abs(sd) <= w + 2) return false;
  const poly = h.map((r, k) => { const a = k / PROF_N * Math.PI * 2; return [A.x + Math.cos(a) * r, A.y + Math.sin(a) * r]; });
  const keep = clipHalf(poly, ship.x, ship.y, nx * sg, ny * sg, w); if (keep.length < 3) return false;
  const nh = radialProfile(keep, A.x, A.y), rc = D.rc[i] || 1, cut = [];
  for (let k = 0; k < PROF_N; k++) { const v = Math.max(rc, Math.min(h[k], nh[k])); if (v < h[k] - 0.5) { cut.push([k, v, h[k]]); h[k] = v; } }
  if (!cut.length) return false;
  debris(i, cut, ship.vx, ship.vy, vl + 30);
  D.rmax[i] = Math.max(...h); massOf(i);
  return true;
}

// impact encaissé par le bouclier : le vaisseau perd dv m/s (sans s'arrêter tout à fait)
function infBrake(dv) {
  const sp = hyp(ship.vx, ship.vy); if (sp < 1) return;
  const ns = Math.max(Math.min(sp, 25), sp - dv); ship.vx *= ns / sp; ship.vy *= ns / sp;
}
// l'étoile i éclate en deux : deux étoiles moitié moins lourdes, ultra lumineuses comme deux bulles de magma, qui s'écartent
// de part et d'autre de la course du vaisseau (sans zone d'aspiration : il passe entre les deux)
function infSplitStarSimple(i) { // (secours, si la coupe en deux n'a pas pu se faire)
  const D = dynBody(i), S = snapshot(L, wt)[i], p = L.planets[i]; if (!S || S.gone) return;
  let tx = ship.vx - S.vx, ty = ship.vy - S.vy, tl = hyp(tx, ty); if (tl < 1) { tx = S.x - ship.x; ty = S.y - ship.y; tl = hyp(tx, ty) || 1; }
  tx /= tl; ty /= tl; const nx = -ty, ny = tx, r2 = Math.max(INF_R[0] * 0.6, S.r * 0.79), sep = r2 + 35, v = 35 + S.r * 0.25;
  freeChildren(i);
  for (const sg of [1, -1]) {
    const np = { type: 'soleil', star: true, x: S.x + nx * sep * sg, y: S.y + ny * sep * sg, r: Math.round(r2), g: p.g, temp: +rndR(0.28, 0.45).toFixed(2), lum: 2, spin: p.spin || 0.15, frag: true };
    if (p.dz) np.dz = p.dz;
    const n = L.planets.push(np) - 1; D.st[n] = { x: np.x, y: np.y, vx: S.vx + nx * v * sg, vy: S.vy + ny * v * sg, t: wt };
    textures[n] = paintBody(np, np.r * scale * dpr, lvl * 97 + n * 13 + 7);
  }
  D.gone[i] = true; delete D.st[i]; textures[i] = null;
  const now = performance.now(), cols = ['255,250,220', '255,220,140', '255,170,70', '255,120,40'];
  for (let k = 0; k < 420; k++) { // gerbe de magma incandescent
    const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * S.r, sp = 40 + Math.random() * 220;
    particles.push({ x: S.x + Math.cos(a) * rr, y: S.y + Math.sin(a) * rr, vx: S.vx + Math.cos(a) * sp, vy: S.vy + Math.sin(a) * sp, life: 0.8 + Math.random() * 1.8, max: 2.6, rgb: cols[k % cols.length], sz: 1 + Math.random() * 1.5 });
  }
  flashes.push({ x: S.x, y: S.y, r: S.r * 3.5, t0: now, rgb: '255,235,180', dur: 1600, ring: true });
  flashes.push({ x: S.x, y: S.y, r: S.r * 1.6, t0: now, rgb: '255,255,255', dur: 600 });
  invalidate(L); B = snapshot(L, wt);
}

// ===== À chaque pas du jeu =====
const infNear = i => { const b = B && B[i], p = L.planets[i], y = b ? b.y : p.y; return !(b && b.gone) && Math.abs(y - (ship ? ship.y : p.y)) < 4500; };
function infPaint(i) {
  const p0 = L.planets[i], p = p0.star ? liveStarP(i) : visP(i), sk = !p.star && skinOf(p);
  textures[i] = paintBody(p, p.r * scale * dpr, lvl * 97 + i * 13 + 7);
  nightTex[i] = sk === 'cite' || sk === 'cendre' ? paintBody(p, p.r * scale * dpr, lvl * 97 + i * 13 + 7, false, true) : null;
}
function infAfterTick() {
  if (ship.dead) return;
  // nez vers l'avant, incliné selon la trajectoire (jamais tête en bas)
  if (departed) {
    const sp = hyp(ship.vx, ship.vy), tilt = sp > 8 ? Math.max(-INF_TILT, Math.min(INF_TILT, Math.atan2(ship.vx, Math.max(0, -ship.vy) + 1e-3))) : 0;
    let dA = (-Math.PI / 2 + tilt) - ship.ang; dA = Math.atan2(Math.sin(dA), Math.cos(dA));
    ship.ang += Math.max(-4 * DT, Math.min(4 * DT, dA));
  }
  // propulsion Gamma : poussée dans l'axe du vaisseau, sans gaz
  if (infBoosting()) {
    const nx = Math.cos(ship.ang), ny = Math.sin(ship.ang);
    ship.vx += nx * INF_BOOST * DT; ship.vy += ny * INF_BOOST * DT;
    for (let k = 0; k < 3; k++) { const o = jetOrigin(-nx, -ny), sp = (Math.random() - 0.5) * 0.5, v = 150 + Math.random() * 150, ex = -nx * Math.cos(sp) + ny * Math.sin(sp), ey = -ny * Math.cos(sp) - nx * Math.sin(sp);
      particles.push({ x: o.x, y: o.y, vx: ship.vx + ex * v, vy: ship.vy + ey * v, life: 0.3 + Math.random() * 0.3, max: 0.6, rgb: Math.random() < 0.5 ? '90,200,255' : '210,240,255' }); }
  }
  // jauge Gamma pleine et qu'on continue de la remplir (dans la zone de décomposition d'une étoile) : le trop-plein forme un bouclier,
  // autant de temps qu'il en faut pour remplir la jauge ; jusqu'à INF_SHIELD_MAX boucliers l'un sur l'autre
  if (launched && !gammaUsed && gamma >= 0.999 && infShield < INF_SHIELD_MAX) {
    const dk = decayK();
    if (dk) { infShieldC += DT / 3 * dk; if (infShieldC >= 1) { infShield++; infShieldC = 0; infShieldT = performance.now(); } }
  }
  // moitiés d'étoile traversées : la collision revient une fois sorti de chacune
  for (const n of infStarFrags) { const b = B[n]; if (!b || b.gone || hyp(ship.x - b.x, ship.y - b.y) > b.r + HULL_R + 20) infStarFrags.delete(n); }
  // bouclier engagé dans une ceinture : il disparaît une fois sorti du système sans avoir touché la planète
  if (infShieldBelt) {
    const sb = infShieldBelt, host = B[sb.p], bl = (B.belts || []).filter(b => b.p === sb.p);
    const inside = host && !host.gone && bl.some(b => { const [u, v] = beltLocal(b, ship.x, ship.y); return hyp(u, v) < b.r + b.w / 2 + HULL_R + 10; });
    if (!inside && performance.now() - sb.t > 300) { infShield = Math.max(0, infShield - 1); infShieldBelt = null; }
  }
  if (infShield >= INF_SHIELD_MAX && Math.random() < 0.5) { // trois boucliers : une traînée de pixels très légère au bord des V
    const k = measureShip(shipKind), u = Math.max(1, 1.15 / scale), nose = shipPoint(0, k.t), nx = Math.cos(ship.ang), ny = Math.sin(ship.ang), sg = Math.random() < 0.5 ? 1 : -1, e = Math.random();
    const back = 22 * u * e, side = 6.5 * u * e, tx = nose.x + nx * 6 * u, ty = nose.y + ny * 6 * u, x = tx - nx * back - ny * side * sg, y = ty - ny * back + nx * side * sg;
    particles.push({ x, y, vx: ship.vx * 0.9 + (Math.random() - 0.5) * 6, vy: ship.vy * 0.9 + (Math.random() - 0.5) * 6, life: 0.2 + Math.random() * 0.25, max: 0.9, rgb: Math.random() < 0.5 ? '255,120,100' : '255,210,200', sz: 0.5 });
  }
  // score : la hauteur gagnée, multipliée par la vitesse
  if (ship.y < infTopY) { infScore += (infTopY - ship.y) * infMult(); infTopY = ship.y; }
  const z = Math.floor((INF_H - infTopY) / INF_ZONE) + 1;
  if (z > infZone) { infZone = z; L.name = `Zone ${z}`; nameT = performance.now(); fuel = L.fuel; infFuelT = performance.now(); infNewSky(); } // zone passée : le plein de gaz, et un autre fond
  // la suite du monde, prête bien avant d'arriver
  let added = false;
  while (INF_H - infGenZ * INF_ZONE > infTopY - 5000) { infGen(L, infGenZ++); added = true; }
  if (added) { invalidate(L); infDrift(); B = snapshot(L, wt); }
  if (++infN % 6) return;
  // textures des astres qui approchent ; ceux laissés loin derrière (ou partis sur les côtés) disparaissent
  const D = launched ? (L._dyn || (L._dyn = newDyn())) : null;
  // tout ce qui est sorti de l'écran par le bas n'existe plus (astres, particules)
  const yGone = ship.y + (H - (bandTop - 25)) / baseScale + 80;
  for (const q of particles) if (q.y > yGone) { q.life = 0; q.dead = true; }
  for (let k = 0, n = particles.length - 2500; k < n; k++) { particles[k].life = 0; particles[k].dead = true; } // plafond : les plus anciennes partent
  B.forEach((b, i) => {
    if (b.gone) return;
    if (D && (b.y - infExt(b) > yGone || b.x < -3000 || b.x > WORLD_W + 3000)) { D.gone[i] = true; delete D.st[i]; textures[i] = null; nightTex[i] = null; globeMaps[i] = null; return; }
    if (!textures[i] && infNear(i)) infPaint(i);
  });
}
function infLost() {
  const dist = infDist(), sc = Math.round(infScore);
  infRecD = dist > infBest.m; infRecS = sc > infBest.s;
  if (infRecD) infBest.m = dist;
  if (infRecS) infBest.s = sc;
  if (infRecD || infRecS) try { localStorage.setItem('orbite-infini-record', JSON.stringify(infBest)); } catch (e) {}
}

// quelques grains fins arrachés autour de chaque étoile, à deux endroits opposés (qui tournent lentement) : ils glissent en spirale dans la
// zone de décomposition (celle qui recharge Gamma), puis rougeoient et plongent dans la zone d'aspiration (mortelle)
function infDustTick() {
  for (const S of B) {
    if (!S.star || S.gone || S.bh || Math.abs(S.y - ship.y) > 2600) continue;
    const dz = zoneOf(L, S.i, 'dz') * S.r; if (dz <= S.r) continue;
    const az = Math.max(S.r * 1.05, zoneOf(L, S.i, 'az') * S.r), sg = starSpin(visP(S.i), S.i) < 0 ? -1 : 1;
    const a0 = infDustAng[S.i] = (infDustAng[S.i] ?? Math.random() * Math.PI * 2) + sg * 0.06 * DT;
    if (Math.random() < 18 * DT) infDust.push({ s: S.i, a: a0 + (Math.random() < 0.5 ? 0 : Math.PI) + rndR(-0.3, 0.3), rho: rndR(az + (dz - az) * 0.35, dz), v: (dz - az) / rndR(2.5, 6), life: rndR(3, 5), sz: rndR(0.45, 0.8) });
  }
  for (const q of infDust) {
    const S = B[q.s]; if (!S || S.gone) { q.life = 0; continue; }
    const az = Math.max(S.r * 1.05, zoneOf(L, S.i, 'az') * S.r), sg = starSpin(visP(S.i), S.i) < 0 ? -1 : 1;
    q.hot = q.rho < az; q.a += sg * 0.9 * Math.pow(S.r / q.rho, 1.5) * DT; q.rho -= (q.hot ? Math.max(45, q.v * 3) : q.v) * DT; q.life -= DT;
    if (q.rho < S.r) q.life = 0;
  }
  infDust = infDust.filter(q => q.life > 0);
}

// fond : un des fonds du jeu au hasard (orientation au hasard elle aussi), qui change à chaque zone en fondu enchaîné
function infNewSky() {
  infSkyPrev = skyCv; const old = skyRand;
  for (let k = 0; k < 8 && skyRand === old; k++) newSky(); // un autre fond que le précédent
  infSkyK = skyLight ? skyLight.k : 0; infSkyT = performance.now();
}
function infDrawSky() {
  const a = Math.min(1, (performance.now() - infSkyT) / INF_SKY_FADE), e = a * a * (3 - 2 * a);
  if (infSkyPrev && e < 1) { ctx.drawImage(infSkyPrev, 0, 0, W, H); ctx.globalAlpha = e; }
  else infSkyPrev = null;
  if (skyCv) ctx.drawImage(skyCv, 0, 0, W, H);
  ctx.globalAlpha = 1;
  if (skyLight) skyLight.k = infSkyK * e; // le liseré coloré des astres suit le fondu
}

// ===== Fluidité =====
// étendue d'un astre (anneaux, ceinture) : il n'est oublié qu'une fois entièrement sorti de l'écran
function infExt(b) {
  let e = b.r * (hasRings(L.planets[b.i]) ? 2.4 : 1);
  for (const bl of (B.belts || [])) if (bl.p === b.i) e = Math.max(e, bl.r + bl.w / 2);
  return e + 20;
}
// part des particules gardées : 35 % de base, jusqu'à 9 % à grande vitesse (on n'a pas le temps de les voir)
function infPaK() {
  const sp = ship ? hyp(ship.vx, ship.vy) : 0;
  return 0.35 * Math.max(0.25, Math.min(1, 1 - (sp - 150) / 400));
}
// messages : un seul à la fois (le plus récent), chacun visible ~2 s puis masqué, même si sa raison dure encore
const infBanSeen = new Map();
function infBanners(list) {
  const now = performance.now();
  let best = null, bestAge = Infinity;
  for (const b of list) {
    let s = infBanSeen.get(b.text);
    if (!s || now - s.last > 700) { s = { t0: now }; infBanSeen.set(b.text, s); }
    s.last = now;
    const age = now - s.t0;
    if (age < 2200 && age < bestAge) { bestAge = age; best = { ...b, alpha: b.alpha * Math.min(1, age / 150) * (age > 1800 ? (2200 - age) / 400 : 1) }; }
  }
  for (const [k, s] of infBanSeen) if (now - s.last > 5000) infBanSeen.delete(k);
  return best ? [best] : [];
}
// image lissée : la physique avance par pas fixes de 1/60 s, l'écran à son propre rythme ; le vaisseau (et la caméra calée sur lui)
// est dessiné entre sa position d'avant le dernier pas et l'actuelle, au prorata du temps écoulé : plus de saccades ni de vibrations
let infPrevX = 0, infPrevY = 0;
function infDrawInterp() {
  const live = state === 'play' && !ship.dead && Math.abs(ship.y - infPrevY) < 200 && Math.abs(ship.x - infPrevX) < 200;
  if (!live) { draw(); return; }
  const a = Math.max(0, Math.min(1, acc / DT)), sx = ship.x, sy = ship.y;
  ship.x = sx + (infPrevX - sx) * (1 - a); ship.y = sy + (infPrevY - sy) * (1 - a);
  try { draw(); } finally { ship.x = sx; ship.y = sy; }
}
// trajectoire prévue, allégée : seuls les astres proches comptent, pas de 1/60 s (même tracé à l'œil, bien moins de calcul)
function infPredict(Lx, o) {
  const t0 = o.tw || 0, B0 = snapshot(Lx, t0), D = Lx._dyn;
  const near = B0.filter(b => !b.gone && Math.abs(b.y - o.y) < 5000).map(b => ({ i: b.i, r: b.r, m: b.m, star: b.star, w: b.w || 0, x: b.x, y: b.y, vx: 0, vy: 0 }));
  const belts = (B0.belts || []).filter(bl => near.some(b => b.i === bl.p)).map(bl => ({ ...bl }));
  let x = o.x, y = o.y, vx = o.vx, vy = o.vy;
  const h = 1 / 60, path = [[x, y]];
  for (let k = 1; k <= 600; k++) {
    const t = t0 + k * h;
    for (const b of near) { const q = bodyPos(Lx, b.i, t); b.x = q[0]; b.y = q[1]; b.vx = q[2]; b.vy = q[3]; }
    const [ax, ay] = gravity(near, x, y);
    vx += ax * h; vy += ay * h; x += vx * h; y += vy * h;
    if (k % 3 === 0) path.push([x, y]);
    for (const bl of belts) { const b = near.find(q => q.i === bl.p); bl.x = b.x; bl.y = b.y; }
    if (inBelt({ belts }, x, y)) { path.push([x, y]); return { path, hit: { x, y, t: k * h, crash: true } }; }
    for (const p of near) {
      const d = hyp(x - p.x, y - p.y);
      if (d < p.r + HULL_R) { path.push([x, y]); return { path, hit: { x, y, t: k * h, p: p.i, v: hyp(vx - p.vx, vy - p.vy), da: 0, star: p.star, crash: true } }; }
    }
    if (x < -OUT_MARGIN || x > WORLD_W + OUT_MARGIN) break;
  }
  return { path, hit: null };
}

// ===== Dessin =====
function infDrawDust() { // grains autour des étoiles
  for (const q of infDust) {
    const S = B[q.s]; if (!S || S.gone) continue;
    const al = Math.min(1, q.life / 0.8) * (q.hot ? 0.95 : 0.7), c = q.hot ? '255,55,35' : liveRGB(S.i).map(v => Math.round(v + (255 - v) * 0.55)).join(','), r = (q.hot ? 1.25 : 1) * q.sz / scale;
    ctx.fillStyle = `rgba(${c},${al})`; ctx.fillRect(S.x + Math.cos(q.a) * q.rho - r, S.y + Math.sin(q.a) * q.rho - r, r * 2, r * 2);
  }
}
function infDrawWorld(u) { // flamme de la propulsion Gamma et bouclier en V, dans le repère du monde
  const nx = Math.cos(ship.ang), ny = Math.sin(ship.ang), now = performance.now();
  if (infBoosting()) {
    const ex = -nx, ey = -ny, o = jetOrigin(ex, ey), len = u * HULL_R * 7 * (0.88 + 0.2 * Math.random()), wd = u * HULL_R * 1.1;
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(Math.atan2(ey, ex)); ctx.globalCompositeOperation = 'lighter';
    for (const [k, c, al] of [[1, '47,125,255', 0.55], [0.72, '90,200,255', 0.75], [0.42, '230,247,255', 0.95]]) {
      const g = ctx.createLinearGradient(0, 0, len * k, 0); g.addColorStop(0, `rgba(${c},${al})`); g.addColorStop(0.3, `rgba(${c},${al * 0.85})`); g.addColorStop(1, `rgba(${c},0)`);
      const rb = wd * k, L2 = len * k;
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(L2, 0); ctx.bezierCurveTo(L2 * 0.6, -rb * 0.15, rb * 1.9, -rb, rb, -rb); ctx.arc(rb, 0, rb, -Math.PI / 2, Math.PI / 2, true); ctx.bezierCurveTo(rb * 1.9, rb, L2 * 0.6, rb * 0.15, L2, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  if (infShield > 0) { // boucliers : des V de lumière très aigus devant le nez, comme le mur du son ; chaque bouclier de plus
    // ajoute un V identique juste devant les autres, empilés comme des chevrons (parallèles, sans se croiser)
    const k = measureShip(shipKind), nose = shipPoint(0, k.t), pulse = 0.75 + 0.25 * Math.sin(now / 120), rx = -ny, ry = nx;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let n = 0; n < infShield; n++) {
      const grow = n === infShield - 1 ? Math.min(1, (now - infShieldT) / 400) : 1, f = 1;
      const tip = { x: nose.x + nx * (6 + n * 6) * u, y: nose.y + ny * (6 + n * 6) * u }, back = 22 * u * f * grow, side = 6.5 * u * f * grow;
      const L1 = { x: tip.x - nx * back + rx * side, y: tip.y - ny * back + ry * side }, R1 = { x: tip.x - nx * back - rx * side, y: tip.y - ny * back - ry * side };
      const sc = INF_SHIELD_RGB[infShield - 1];
      for (const [w, c] of [[3.4 * u * f, `rgba(${sc[0]},${0.16 * pulse})`], [1.9 * u * f, `rgba(${sc[1]},${0.5 * pulse})`], [1 * u, `rgba(${sc[2]},${0.95 * pulse})`]]) {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(L1.x, L1.y); ctx.lineTo(tip.x, tip.y); ctx.lineTo(R1.x, R1.y); ctx.stroke();
      }
    }
    ctx.restore();
  }
}
function infHud() {
  const now = performance.now(), t = now - infFuelT;
  // distance, score et multiplicateur, sous le titre
  ctx.save(); ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = `600 13px ${FONT}`;
  const m = infMult();
  ctx.fillText(`${infFmt(infDist())} m · ${infFmt(infScore)} pts`, 14, safeTop + 54, W - 140);
  const w0 = Math.min(W - 140, ctx.measureText(`${infFmt(infDist())} m · ${infFmt(infScore)} pts`).width);
  ctx.fillStyle = m > 1 ? '#ffd60a' : 'rgba(255,255,255,0.5)'; ctx.fillText(` ×${m}`, 14 + w0, safeTop + 54);
  ctx.restore();
  if (state !== 'play') return;
  if (t < 1800) banner('Zone passée · plein de gaz', 'ok', t < 1300 ? 1 : 1 - (t - 1300) / 500);
  if (infBoosting()) banner('Propulsion Gamma', 'gamma');
  const ts = now - infShieldT;
  if (infShield && ts < 1800) banner(infShield > 1 ? `Bouclier ×${infShield}` : 'Bouclier formé', 'gamma', ts < 1300 ? 1 : 1 - (ts - 1300) / 500);
}
function infEndLines(ty) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (sub) { ctx.font = `400 13px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText(sub, W / 2, ty + 8, W - 30); }
  ctx.font = `600 15px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(`Zone ${infZone} · ${infFmt(infDist())} m · ${infFmt(infScore)} pts`, W / 2, ty + 34, W - 30);
  ctx.font = `600 13px ${FONT}`; ctx.fillStyle = '#ffd60a';
  const rd = infRecD ? 'Nouveau record de distance' : `Record ${infFmt(infBest.m)} m`, rs = infRecS ? 'nouveau record de score !' : `${infFmt(infBest.s)} pts`;
  ctx.fillText(`${rd} · ${rs}`, W / 2, ty + 58, W - 30);
}
