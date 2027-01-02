// Orbite — mode « Vers l’infini » : un niveau sans fin, joué avec le moteur, les commandes et les effets des niveaux
// (trajectoire prévue, chocs entre astres, explosions, Gamma…). Le monde est très haut (INF_H m) : on part d'une planète tout
// en bas et on monte aussi loin que possible. Les astres sont tirés au hasard (comme le fond de l'accueil, tailles de l'éditeur)
// par zones générées à mesure qu'on avance (longueur : vitesse d'entrée × 45 s, au moins 8 000 m), avec une large bande dégagée entre deux zones.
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
const INF_ZONE = 8000;    // longueur minimale d'une zone (m), soit quatre écrans (et celle des deux premières)
const INF_ZONE_T = 45;    // durée visée pour traverser une zone (s) : sa longueur suit la vitesse d'entrée (vitesse × 45 s)
const INF_ZONE_MAX = 40000;
const INF_GAP = 700;      // bande dégagée de chaque côté d'une limite de zone (m)
const INF_FUEL = 12;      // réservoir (s de pleine poussée)
const INF_BOOST = 70;     // accélération de la propulsion Gamma (m/s²)
const INF_SHIELD_RGB = [['90,200,255', '135,206,250', '235,250,255'], ['60,220,110', '120,240,160', '230,255,235'], ['255,60,50', '255,120,100', '255,235,230']]; // couleur du V : 1 bouclier bleu, 2 vert, 3 rouge
const INF_SHIELD_MAX = 3; // boucliers cumulables (un V de plus devant les autres : la pointe s'affine)
const INF_TILT = 1.4;     // inclinaison maximale du vaisseau (rad, ~80°)
const INF_R = [20, 240];  // tailles des astres : celles de l'éditeur
const INF_STAR_RHO = 2;   // étoiles : pour le vaisseau, aussi denses qu'une planète de gravité 2 (les planètes : de 0,3 à 1,2 env.)
const INF_GRAV = 5;
// densité ressentie par le vaisseau, propre à chaque astre (sa physique avec les autres astres ne change pas) : en général
// de 0,6 à 1,6 ; mais un astre sur huit est « dense » (×3 à ×6), plus encore s'il est petit : il peut alors tirer bien plus
// fort qu'un astre beaucoup plus gros
const INF_DENSE = 0.12;
function infShipG(p) {
  if (!rndChance(INF_DENSE)) return +rndR(0.6, 1.6).toFixed(2);
  return +(rndR(3, 6) * (p.r < 80 ? 1.6 : 1)).toFixed(2);
}       // gravité ressentie par le vaisseau, multipliée (trajectoires plus courbées) ; les astres entre eux : normale
let infZoneB = [INF_H], infTopY = 0, infZone = 1, infGenZ = 0, infSys = [], infFuelT = -1e9, infN = 0, infStartY = 0;
let infShieldBelt = null, infScore = 0, infShield = 0, infShieldC = 0, infShieldT = -1e9, infGraceT = -1e9, infStarGraceT = -1e9, infRecD = false, infRecS = false;
let infBest = { m: 0, s: 0 }, infDust = [], infDustAng = {}, infSkyPrev = null, infSkyT = -1e9, infSkyK = 0;
const INF_SKY_FADE = 4000; // fondu d'un fond à l'autre (ms)
try { const o = JSON.parse(localStorage.getItem('orbite-infini-record') || '{}'); infBest = { m: +o.m || 0, s: +o.s || 0, z: +o.z || 0 }; } catch (e) {}

// planète de départ : celle du bas de l'accueil (type, aspect, couleurs, dessin), à la taille du départ et axe droit
// (le vaisseau posé sur son pôle, comme sur l'accueil) ; sa masse ne dépend que de sa taille (gravité 1, comme avant)
function infHomePlanet() {
  const hb = infDefi && infDefi.sp ? infDefi.sp : HOME_BODY, p = { type: hb.type, x: WORLD_W / 2, y: INF_H - 300, r: 100, axis: 0, seed: hb.seed, ring: false };
  if (hb.skin) { p.skin = hb.skin; p.pal = hb.pal; }
  // (sa rotation est seulement dessinée, par le globe : sans « roll » physique, le vaisseau posé ne bouge pas tant qu'on ne pousse pas)
  return p;
}
function infStart(defi = null) {
  iZQuit(); // (statistiques : voir stats.js)
  homeBg = false; touches.clear(); keys.clear(); cancelJobs();
  if (infEnd) { infEnd = false; if (renderK !== infEndRK) { renderK = infEndRK; resize(); } } // la partie reprend avec sa définition d'avant
  infDefi = defi; infShareCode = null; infLens = {};
  if (defi && defi.cfg) { if (!infOwnCfg) infOwnCfg = { db: infDebit, inv: infInvert }; infDebit = defi.cfg.db; infInvert = !!defi.cfg.inv; } // défi : réglages de son auteur
  else infCfgRestore();
  const seed0 = defi ? defi.seed : 1 + Math.floor(Math.random() * 2e9); infSeedBase = seed0;
  let Lx;
  for (let tries = 0; tries < 30; tries++) { // la planète de départ doit voir une étoile (lumière du décor)
    infSeed = (seed0 + tries * 7919) | 0; infLens = {}; infCross = []; infBhLast = -1;
    Lx = { name: 'Vers l’infini', h: INF_H, simH: 4000, planets: [infHomePlanet()],
      start: { p: 0, a: -Math.PI / 2 }, steps: [], fuel: INF_FUEL, time: 1e6, belts: [], sky: 'hasard' };
    infSys = [{ x: WORLD_W / 2, y: INF_H - 300, ext: 140 }]; infGenZ = 0; infZoneB = [INF_H];
    infGen(Lx, infGenZ++); infGen(Lx, infGenZ++);
    const s0 = startState(Lx), lit = !inShadow(snapshot(Lx, 0), s0.x, s0.y); invalidate(Lx);
    if (lit) break;
  }
  loadLevel(lvl, Lx); // (loadLevel remet infMode à faux)
  setLastMode('infini');
  infMode = true; if (SKY[skyRand] && SKY[skyRand].nv) newSky(); // (loadLevel a tiré le fond avant le passage en « Vers l'infini » : jamais la Ruche ni la Faille ici)
  SHIP_GK = INF_GRAV; SHIP_GK_SKIP = 0; SHIP_GK_STAR = INF_STAR_RHO; SHIP_GK_BODY = L.planets; sweepT = -1e9; camY = camTarget(); nameT = performance.now();
  infDrift();
  infStartY = infTopY = ship.y; infZone = 1; infFuelT = -1e9; infN = 0;
  for (const k in infStarSeen) delete infStarSeen[k];
  infDust = []; infDustAng = {}; infSkyPrev = null; infSkyT = -1e9; infSkyK = skyLight ? skyLight.k : 0;
  infSide = { l: { t0: null, cd: -1e9 }, r: { t0: null, cd: -1e9 } }; infRecAnim = null; infRockAcc = {}; infScore = 0; infShieldBelt = null; infOver = false; infRage = null; infShield = 0; infShieldC = 0; infShieldT = -1e9; infGraceT = -1e9; infStarGraceT = -1e9; infStarFrags = new Set(); infRecD = infRecS = false;
  infGhost = { t0: null, s: [], e: [], k: shipKind, vl: 0 }; infGhostOwnT0 = null;
  infTrap = null; infTime4D = false; infHist = []; infHistT = 0; infRewind = null; infBadgeT = -1e9; infPortal = null;
  infCru = []; infCruZ = {}; infLasers = []; infSaws = []; infBurn = new Map(); infG4 = 0; infCruLog = new Map(); infCruPost = undefined; infCruGot = new Set(); infMelt = []; infCruFx = []; infWreckAdd = []; infPCr = []; cruFree();
  infGraze = new Map(); infNoGraze = new Set(); infGrazeT = -1e9; infTrail = []; infAspire = -1; infChargeDone = false; infWarp = null; infFlameK = 0; infThNow = null;
  screen = 'game';
}
function infQuit() { iZQuit(); infDefi = null; infShareCode = null; infCfgRestore(); if (renderK !== 1) { renderK = 1; infMode = false; resize(); } SHIP_GK = 1; SHIP_GK_SKIP = -1; SHIP_GK_STAR = 0; SHIP_GK_BODY = null; touches.clear(); keys.clear(); cancelJobs(); infMode = infEnd = false; screen = 'home'; }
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
  return a.length ? a[Math.floor(rndSrc() * a.length)] : undefined;
}

// réglage du débit de gaz (bouton « Réglages ») : plus de débit, vaisseau plus vif, mais plus de gaz consommé
let infDebit = 1;
try { infDebit = Math.max(0.5, Math.min(2, +localStorage.getItem('orbite-infini-debit') || 1)); } catch (e) {}
// réglage « Inverser gauche / droite » : doigt à droite du cercle → le vaisseau part à droite (et non plus à gauche) ; le haut et le bas ne changent pas
let infInvert = false, infLeft = false; // infLeft : gaucher (réglage de confort, propre à chacun : il ne part pas avec les défis)
try { infLeft = localStorage.getItem('orbite-infini-gaucher') === '1'; } catch (e) {}
try { infInvert = localStorage.getItem('orbite-infini-inverse') === '1'; } catch (e) {}
// poussée : le débit réglé (poussée et consommation). Virage : plus on insiste du même côté (gauche ou droite de l'écran), plus la
// trajectoire s'oriente vite vers la direction voulue — la vitesse tourne, sans poussée ni gaz en plus (jusqu’à ~45°/s au bout d’1 s)
let infTurnT = 0, infTurnS = 0, infTurnA = 0;
const INF_TURN_T = 1, INF_TURN_W = 0.8;
let infThNow = null, infFlameK = 0; // commande de poussée du pas en cours ; flamme de poussée (0 → 1, elle se forme petit à petit)
function infThrust(th) {
  infThNow = th && th.p ? th : null;
  if (!th || !th.p) { infTurnS = 0; infTurnT = 0; return th; }
  const s = Math.abs(th.x) > 0.5 ? Math.sign(th.x) : 0;
  if (s && s === infTurnS) infTurnT += DT; else { infTurnS = s; infTurnT = 0; }
  infTurnA = Math.atan2(th.y, th.x);
  return { ...th, p: th.p * infDebit, fuel: (th.fuel ?? th.p) * infDebit };
}
function infTurnStep() {
  if (!infTurnS || infTurnT <= 0 || fuel <= 0) return;
  const sp = hyp(ship.vx, ship.vy); if (sp < 5) return;
  const va = Math.atan2(ship.vy, ship.vx); let d = infTurnA - va; d = Math.atan2(Math.sin(d), Math.cos(d));
  const w = INF_TURN_W * Math.min(1, infTurnT / INF_TURN_T) * DT, na = va + Math.max(-w, Math.min(w, d));
  ship.vx = Math.cos(na) * sp; ship.vy = Math.sin(na) * sp;
}
function infOpenCfg() {
  const save = () => { try { localStorage.setItem('orbite-infini-debit', String(infDebit)); } catch (e) {} };
  const TH = 190, fill = el('div', { style: 'position:absolute;left:0;right:0;bottom:0;border-radius:7px;background:linear-gradient(#ff9f0a,#30d158)' });
  const knob = el('div', { style: 'position:absolute;left:50%;width:30px;height:30px;margin-left:-15px;border-radius:15px;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.5)' });
  const track = el('div', { style: `position:relative;width:14px;height:${TH}px;border-radius:7px;background:rgba(255,255,255,.12)` }, fill, knob);
  const val = el('div', { style: 'font-size:15px;font-weight:700;min-height:18px' });
  const show = () => { const v = (infDebit - 0.5) / 1.5; fill.style.height = v * 100 + '%'; knob.style.bottom = `calc(${v * 100}% - 15px)`; val.textContent = Math.round(infDebit * 100) + ' %'; };
  const lock = !!infDefi; // défi : les réglages sont ceux de l'auteur du défi (affichés, non modifiables)
  const set = y => { if (lock) return; const r = track.getBoundingClientRect(), v = Math.max(0, Math.min(1, 1 - (y - r.top) / r.height)); infDebit = Math.round((0.5 + v * 1.5) * 20) / 20; save(); show(); };
  const zone = el('div', { style: 'padding:15px 20px;touch-action:none;cursor:pointer;display:flex;justify-content:center' }, track);
  zone.addEventListener('pointerdown', e => { e.preventDefault(); zone.setPointerCapture(e.pointerId); set(e.clientY); });
  zone.addEventListener('pointermove', e => { if (zone.hasPointerCapture(e.pointerId)) set(e.clientY); });
  const card = el('div', { style: 'background:#1c1c20;border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:12px 10px;display:flex;flex-direction:column;align-items:center;gap:10px' },
    el('div', { style: 'font-size:13px;font-weight:700;text-align:center' }, 'Débit de gaz'), val, zone,
    el('div', { style: 'font-size:11px;line-height:1.35;color:rgba(255,255,255,.55);text-align:center' }, 'Plus de débit : le vaisseau est plus vif dans les virages, mais consomme plus de gaz.'),
    el('button', { style: 'min-height:36px;padding:0 8px;font-size:13px;width:100%', onclick: () => { if (lock) return; infDebit = 1; save(); show(); } }, 'Reset'));
  // inversion gauche / droite des poussées (interrupteur)
  const knobI = el('span', { style: 'position:absolute;top:3px;width:24px;height:24px;border-radius:12px;background:#fff;transition:left .15s' });
  const sw = el('span', { style: 'position:relative;flex:none;width:52px;height:30px;border-radius:15px;transition:background .15s' }, knobI);
  const showI = () => { sw.style.background = infInvert ? '#30d158' : 'rgba(255,255,255,.2)'; knobI.style.left = infInvert ? '25px' : '3px'; };
  const inv = el('div', { role: 'switch', style: 'background:#1c1c20;border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:12px;display:flex;align-items:center;gap:12px;cursor:pointer',
    onclick: () => { if (lock) return; infInvert = !infInvert; try { localStorage.setItem('orbite-infini-inverse', infInvert ? '1' : '0'); } catch (e) {} showI(); } },
    el('div', { style: 'flex:1;display:flex;flex-direction:column;gap:3px' }, el('div', { style: 'font-size:13px;font-weight:700' }, 'Inverser gauche / droite'),
      el('div', { style: 'font-size:11px;line-height:1.35;color:rgba(255,255,255,.55)' }, 'Doigt à droite du cercle : le vaisseau part à droite.')), sw);
  // droitier / gaucher : place des boutons (et de la barre du défi) — réglage de confort, jamais imposé par un défi
  const hand = el('div', { style: 'display:flex;gap:6px' });
  const showH = () => { hand.innerHTML = ''; for (const [v, t] of [[false, 'Droitier'], [true, 'Gaucher']]) hand.append(el('button', { style: `flex:1;min-height:40px;font-size:14px;${infLeft === v ? 'background:#fff;color:#000;border-color:#fff;font-weight:700' : ''}`, onclick: () => { infLeft = v; try { localStorage.setItem('orbite-infini-gaucher', v ? '1' : '0'); } catch (e) {} showH(); } }, t)); };
  const handCard = el('div', { style: 'background:#1c1c20;border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:8px' },
    el('div', { style: 'font-size:13px;font-weight:700' }, 'Main'), hand,
    el('div', { style: 'font-size:11px;line-height:1.35;color:rgba(255,255,255,.55)' }, 'Gaucher : Gamma passe à droite, Réglages et Boussole à gauche, la barre du défi à droite.'));
  showH();
  modal((box, close) => {
    box.style.width = 'min(100%,300px)';
    box.append(el('h3', {}, 'Réglages du vaisseau'), ...(lock ? [el('div', { style: 'font-size:12px;line-height:1.4;color:#87cefa;text-align:center' }, 'Défi : ce sont les réglages de son auteur, pour une course à armes égales.')] : []), card, inv, handCard, el('button', { class: 'pri', onclick: close }, 'OK'));
    if (lock) { card.style.opacity = inv.style.opacity = '0.6'; }
    showI();
    show();
  });
}

// ===== Génération d'une zone =====
// des « systèmes » (un astre, ses lunes, sa ceinture ; ou une étoile, ses planètes et parfois une étoile compagne en orbite),
// posés sans se chevaucher, avec toujours un passage entre deux (les astres qui dérivent finiront, eux, par percuter quelque chose)
// longueur d'une zone : vitesse du vaisseau à l'approche de la zone × INF_ZONE_T (même temps de traversée, à peu près), bornée ;
// la zone est tirée environ 5 000 m avant qu'on y entre, donc avec la vitesse qu'on aura en y entrant
function infZoneLen(z) {
  if (infDefi && infDefi.z && infDefi.z[z]) return infDefi.z[z]; // défi : les zones ont la longueur qu'elles avaient pour celui qui l'a lancé
  if (z < 2 || typeof ship === 'undefined' || !ship || !infMode) return INF_ZONE;
  return Math.round(Math.max(INF_ZONE, Math.min(INF_ZONE_MAX, hyp(ship.vx, ship.vy) * INF_ZONE_T)));
}
function infGen(Lx, z) { // chaque zone est tirée avec sa propre graine (graine de la partie + numéro de zone)
  const keep = rndSrc; rndSrc = mulberry32((infSeed * 1000003 + z * 7919 + 13) | 0);
  try { infGenZone(Lx, z); } finally { rndSrc = keep; }
}
const INF_FEW = 3, INF_MANY = 11, INF_FULL_Z = 7; // astres (étoiles, planètes et lunes) par tranche de 8 000 m : zone 1, puis zone 8 et au-delà (là, le tirage habituel : 11 en moyenne)
function infGenZone(Lx, z) {
  const P = Lx.planets, d = Math.min(1, z / 10), len = infZoneLen(z), y0 = infZoneB[z];
  infZoneB[z + 1] = y0 - len; infLens[z] = len; // haut de cette zone = bas de la suivante
  const yBot = y0 - (z ? INF_GAP : 900), yTop = y0 - len + INF_GAP;
  const nSys = Math.round(Math.min(16, 7 + Math.round(z * 0.8)) * len / INF_ZONE), nStar = Math.max(1, Math.round((1 + (rndChance(0.25 + 0.5 * d) ? 1 : 0)) * len / INF_ZONE)), gap = 140 - 50 * d; // même densité (astres et étoiles), quelle que soit la longueur
  infSys = infSys.filter(s => s.y - s.ext < yBot + 2000);
  const p0 = P.length, room = z < INF_FULL_Z && (!infDefi || infDefi.dn) ? (INF_FEW + (INF_MANY - INF_FEW) * z / INF_FULL_Z) * len / INF_ZONE : 1e9; // de plus en plus d'astres, de la zone 1 à la zone 8 (un ancien défi garde son monde)
  for (let k = 0; k < nSys; k++) {
    const sys = k < nStar ? infStarSys(z, d) : infPlanetSys(z, d), e = sys.ext, sr = sys.star ? sys.bodies[0].r : 0;
    if (P.length > p0 && P.length - p0 + sys.bodies.length > room + 0.5) continue;
    if (yBot - yTop < 2 * e) continue;
    for (let tries = 0; tries < 60; tries++) {
      const x = sys.star ? rndR(-0.5 * sr - 40, WORLD_W + 0.5 * sr + 40) // une étoile : n'importe où, même un peu hors de l'écran
        : sys.be ? (rndChance(0.5) ? rndR(sys.be * 0.4, WORLD_W - 200 - sys.be) : rndR(200 + sys.be, WORLD_W - sys.be * 0.4)) // ceinture : 200 m libres d'un côté au moins
        : rndR(Math.min(WORLD_W / 2, e * 0.4), Math.max(WORLD_W / 2, WORLD_W - e * 0.4)), y = rndR(yTop + e, yBot - e);
      if (infSys.some(s => hyp(s.x - x, s.y - y) < s.ext + e + gap + (s.drift || sys.drift ? 120 : 0))) continue;
      const base = P.length;
      sys.bodies.forEach(p => { p.x = x; p.y = y; p.name = infNamePick(p.star); p.sg = infShipG(p); if (p.orbit) p.orbit.p = base + p.orbit.p; P.push(p); });
      for (const bl of sys.belts) Lx.belts.push({ ...bl, p: base + bl.p });
      infSys.push({ x, y, ext: e, drift: !!sys.drift });
      break;
    }
  }
  infStarMotion(Lx, z, p0);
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
  L.planets.forEach((p, i) => { if (!p.bhPre) return; delete p.bhPre; const D = dynBody(i); (D.sk = D.sk || {})[i] = 0.38; D.rmax[i] = p.r * 0.38; invalidate(L); collapseBH(i, snapshot(L, wt)[i], 1); invalidate(L); }); // trou noir déjà formé
}

// ===== Gamma, bouclier, chocs =====
function infBoostStart() {
  if (infOver) { infRageStart(); return; } // Gamma rouge : la surpuissance
  if (gamma <= 0.02 && infShield > 0) { infShield--; gamma = 1; } gammaUsed = true; iZ('gb'); // jauge vide : un bouclier vaut une jauge pleine
}
// Gamma rouge (au-delà du troisième bouclier, si l'on continue de remplir la jauge) : un appui vide tout, le vaisseau gagne
// 500 m/s en moins d'un quart de seconde et détruit tout sur son chemin, le temps de parcourir la longueur de la zone en cours
// (fixée à son entrée) ; ensuite il perd 200 m/s, sa jauge Gamma est vidée et il ne garde qu'un bouclier
let infOver = false, infOverT = -1e9, infRage = null;
const INF_RAGE_DV = 500, INF_RAGE_T = 0.225;
const infRed = () => infMode && (infOver || !!infRage);
function infRageStart() {
  iZ('rg');
  infOver = false; gamma = 0; gammaUsed = false; infShieldC = 0;
  const zl = (infZoneB[infZone - 1] ?? INF_H) - (infZoneB[infZone] ?? 0);
  infRage = { t: 0, hit: new Set(), t0: performance.now(), d: 0, len: zl > 0 && zl < 1e6 ? zl : INF_ZONE }; infMood('👹');
  flashes.push({ x: ship.x, y: ship.y, r: 140, t0: performance.now(), rgb: '255,70,50', dur: 700, ring: true });
}
// ===== Recyclage : réservoir de gaz vide → le bouton Gamma devient une flamme bleue entourée du logo recyclage (clignotant) ;
// un appui vide la jauge Gamma pleine (sinon retire un bouclier) et refait le plein de gaz. Grisé sans jauge pleine ni bouclier.
const infRecycleOn = () => infMode && state === 'play' && departed && !ship.dead && fuel <= 0 && !infRage && !infRecAnim;
const infRecycleOk = () => !gammaUsed && (gamma >= 0.999 || infShield > 0);
// animation (0,9 s) : la jauge Gamma descend pendant que celle du gaz se remplit (ou seulement le gaz, si c'est un bouclier qui est recyclé)
let infRecAnim = null;
const INF_REC_DUR = 0.9;
function infRecycle() {
  if (!infRecycleOk()) return; iZ('rc');
  const gam = gamma >= 0.999;
  if (gam) infOver = false; else { infShield--; if (!infShield) infShieldBelt = null; }
  infRecAnim = { t: 0, g0: gamma, f0: fuel, gam }; infMood('🤓');
  flashes.push({ x: ship.x, y: ship.y, r: 70, t0: performance.now(), rgb: '135,206,250', dur: 500 });
}
function infRecTick() { // à chaque pas, après la recharge Gamma : impose les valeurs de l'animation
  const a = infRecAnim; if (!a) return;
  a.t += DT; const k = Math.min(1, a.t / INF_REC_DUR), e = k * k * (3 - 2 * k);
  fuel = a.f0 + (L.fuel - a.f0) * e;
  if (a.gam) gamma = a.g0 * (1 - e);
  if (k >= 1) { fuel = L.fuel; if (a.gam) gamma = 0; infRecAnim = null; }
}
// ===== Pluie de cailloux : chaque impact sur un astre ajoute 1 (qui retombe de moitié toutes les 3 s) ; à INF_ROCK_HEAT, l'astre chauffe
// depuis le dernier point d'impact, selon sa nature : roche (lueur discrète, 3 fois moindre) ou magmatique (fusion locale, sous la croûte)
const INF_ROCK_HEAT = 6, INF_ROCK_HALF = 3;
let infRockAcc = {};
function infRockHeat(i, x, y) {
  const D = L._dyn, b = B && B[i], p = L.planets[i]; if (!D || !b || !p || p.star || D.gone[i]) return;
  const a = infRockAcc[i] || (infRockAcc[i] = { v: 0, t: wt });
  a.v = a.v * Math.pow(0.5, (wt - a.t) / INF_ROCK_HALF) + 1; a.t = wt;
  if (a.v < INF_ROCK_HEAT) return;
  D.heat = D.heat || {}; if (!D.heat[i]) D.heat[i] = { lx: x - b.x, ly: y - b.y, t0: wt, full: false };
}
// ===== Bords gauche et droit : hors de l'écran, 4 s au plus avant d'être perdu dans l'espace ; une fois par côté, puis 10 s
// d'attente (comptées depuis le retour) avant de pouvoir recommencer de ce côté — pendant ces 10 s, sortir = perdu tout de suite
const INF_SIDE_T = 4, INF_SIDE_CD = 10;
let infSide = { l: { t0: null, cd: -1e9 }, r: { t0: null, cd: -1e9 } };
function infSideLost() { // appelé à chaque pas : true = perdu dans l'espace
  const side = ship.x < -OUT_MARGIN ? 'l' : ship.x > WORLD_W + OUT_MARGIN ? 'r' : null;
  for (const k of ['l', 'r']) { const sd = infSide[k]; if (k !== side && sd.t0 !== null) { sd.t0 = null; sd.cd = wt + INF_SIDE_CD; } } // revenu : l'attente commence
  if (!side) return false;
  const sd = infSide[side];
  if (sd.t0 === null) { if (wt < sd.cd) return true; sd.t0 = wt; }
  return wt - sd.t0 > INF_SIDE_T;
}
function infRageEnd() { infRage = null; infBrake(200); gamma = 0; gammaUsed = false; infShield = 1; infShieldT = performance.now(); infShieldBelt = null; infShieldC = 0; } // fin : jauge Gamma vidée, un seul bouclier gardé
// tout ce que touche le vaisseau en surpuissance est détruit : étoile éclatée, astre coupé (ou rasé, ou pulvérisé), ceinture ouverte
function infRageCrash(r) {
  if (r.crash === 'aspire') { // dans la zone d'aspiration, la physique ne signale plus le contact avec l'étoile : on le vérifie ici
    const S = snapshot(L, wt)[r.p]; if (!S || S.gone || hyp(ship.x - S.x, ship.y - S.y) > S.r + HULL_R) return true; // pas encore à la surface : il continue
    r = { crash: 'star', p: r.p }; // il touche l'étoile : elle éclate
  }
  if (r.crash === 'belt') { knockBelt(ship.x, ship.y, ship.vx, ship.vy); return true; }
  const i = r.p ?? -1; if (i < 0 || !L.planets[i] || infRage.hit.has(i) || infStarFrags.has(i)) return true;
  infRage.hit.add(i); infWarpHit(i, L.planets[i].star ? 1.3 : 0); const n0 = L.planets.length;
  infMood(L.planets[i].star ? '🤯' : '😳'); if (L.planets[i].star) infSplitStar(i); else infDestroy(i, false);
  for (let n = n0; n < L.planets.length; n++) infRage.hit.add(n); // ses morceaux : il les traverse
  return true;
}
const infBoosting = () => infMode && state === 'play' && gammaUsed && gamma > 0 && !ship.dead;
// choc (crash rendu par la physique) : true = le vaisseau continue (bouclier, ou juste après l'avoir utilisé)
function infCrash(r) {
  const now = performance.now();
  if (r.crash === 'aspire' && L._dyn && L._dyn.bh && L._dyn.bh[r.p]) { // trou noir : dans sa lentille, c'est la glu qui décide (infBhTick) ; seul son cœur tue d'un coup
    const S = snapshot(L, wt)[r.p]; return !!S && hyp(ship.x - S.x, ship.y - S.y) > S.r + HULL_R;
  }
  if (infRage) return infRageCrash(r);
  if (r.crash === 'star' || r.crash === 'aspire') { // trois boucliers : l'étoile éclate en deux, les trois boucliers partent d'un coup
    if (now < infStarGraceT || infStarFrags.has(r.p)) return true;
    if (r.crash === 'aspire' && infAspire === r.p && infShield < INF_SHIELD_MAX) { // entré assez vite : il traverse la zone d'aspiration…
      const S = snapshot(L, wt)[r.p];
      if (!S || hyp(ship.x - S.x, ship.y - S.y) > S.r + HULL_R) return true;
      r.crash = 'star'; infWarpHit(r.p, 0, true); return false; // …mais toucher l'étoile sans les trois boucliers tue
    }
    if (infShield < INF_SHIELD_MAX) {
      if (r.crash !== 'aspire' || hyp(ship.vx, ship.vy) < INF_ASPIRE_V) {
        if (r.crash === 'star') infWarpHit(r.p, 0, true);
        if (r.crash === 'aspire') infSpinTo(r.p); // happé : l'étoile tourne dans le sens où il arrive, comme le tourbillon annoncé par la trajectoire
        return false;
      }
      infAspire = r.p; iZ('as'); // lancé très très vite (900 m/s et plus) : il traverse la zone d'aspiration sans être freiné
      return true;
    }
    if (r.crash === 'aspire') { const S = snapshot(L, wt)[r.p]; if (!S || hyp(ship.x - S.x, ship.y - S.y) > S.r + HULL_R) return true; } // il traverse la zone d'aspiration jusqu'à l'étoile
    infMood('🤯'); infWarpHit(r.p, 1.3); infSplitStar(r.p); infShield = 0; infShieldBelt = null; infStarGraceT = now + 1200; infGraceT = now + 700; if (hyp(ship.vx, ship.vy) < INF_ASPIRE_V) infBrake(200); // (au-delà de 900 m/s, une étoile ne freine plus)
    return true;
  }
  if (r.crash === 'belt') { // ceinture : le bouclier l'ouvre (les cailloux sont projetés) et reste là pour la planète qui la porte
    if (!infShieldBelt) { if (!infShield) return false; infShieldBelt = { p: r.p ?? -1, t: now }; iZ('ce'); infBrake(100); flashes.push({ x: ship.x, y: ship.y, r: 70, t0: now, rgb: '135,206,250', dur: 500 }); }
    knockBelt(ship.x, ship.y, ship.vx, ship.vy);
    return true;
  }
  if (now < infGraceT) return true; // il finit de traverser l'astre qu'il vient de couper
  if (infStarFrags.has(r.p)) return true; // il finit de traverser les bulles de l'étoile
  const i = r.p ?? -1;
  if (!infShield || i < 0 || !L.planets[i] || L.planets[i].star) { if (i >= 0 && L.planets[i]) infWarpHit(i, 0, true); return false; }
  infMood('🤕'); infWarpHit(i); infShield--; infShieldBelt = null; infGraceT = now + 700; infBrake(100);
  infDestroy(i, true);
  return true;
}
// sens de rotation de l'étoile S calé sur l'arrivée du vaisseau (même calcul que la trajectoire prévue) : le tourbillon réel part
// dans le même sens que celui qu'elle annonçait, quel que soit le sens de rotation qu'avait l'étoile
function infSpinTo(si) {
  const S = B && B[si]; if (!S) return;
  const cr = (ship.x - S.x) * (ship.vy - S.vy) - (ship.y - S.y) * (ship.vx - S.vx), p = L.planets[si], w = starSpin(p, si);
  if (cr && Math.sign(w) !== (cr < 0 ? -1 : 1)) { p.spin = -w; if (typeof visCache !== 'undefined') delete visCache[si]; }
}
// zone d'aspiration traversée à très grande vitesse
const INF_ASPIRE_V = 900; // vitesse à partir de laquelle on s'en sort (m/s), sans être freiné
let infAspire = -1;
// l'astre i est coupé en deux le long de la course (ou rasé, ou pulvérisé s'il est tout petit)
function infDestroy(i, blue) {
  iZ('cP');
  const now = performance.now(), D = dynBody(i), A = snapshot(L, wt)[i], n0 = L.planets.length, p0 = particles.length, rocky = rockGlow(i);
  // coupé en deux le long de la course : les deux morceaux sont inégaux selon l'endroit traversé (un bout trop petit : il est rasé)
  const cut = !!(D.h[i] && splitPlanet(i, -1, A, { x: ship.x, y: ship.y, vx: ship.vx, vy: ship.vy, r: 26 }));
  if (cut) infSplitReact(i, n0, p0, rocky);
  infNoGraze.add(i); for (let n = n0; n < L.planets.length; n++) infNoGraze.add(n); // touché : pas de bonus frôlement
  if (!cut && !infShave(i, A)) { // tout petit astre : il éclate entièrement, en éclats et morceaux à sa taille (comme un impact)
    const h = D.h[i], all = h.map((old, k) => [k, 0, old]);
    freeChildren(i); debris(i, all, ship.vx, ship.vy, hyp(ship.vx - A.vx, ship.vy - A.vy) + 30);
    D.gone[i] = true; delete D.st[i];
  }
  flashes.push({ x: ship.x, y: ship.y, r: 90, t0: now, rgb: blue ? '135,206,250' : '255,80,60', dur: 600 });
  invalidate(L);
}

// l'étoile i est percutée avec trois boucliers : exactement comme un astre magmatique percuté par une lune (fusion complète,
// coupé en deux bulles de lave qui se déforment, ondulent puis se reforment, avec les mêmes éclats et gerbes), mais plus lumineux :
// les deux bulles gardent l'éclat de l'étoile (halo de sa couleur, glowC)
let infStarFrags = new Set(); // bulles que le vaisseau finit de traverser (pas de collision tant qu'il n'en est pas sorti)
function infSplitStar(i) {
  iZ('cE');
  const D = dynBody(i), S = snapshot(L, wt)[i], p = L.planets[i]; if (!S || S.gone) return;
  const n0 = L.planets.length, c = liveRGB(i, p).join(',');
  (D.heat = D.heat || {})[i] = { lx: 0, ly: 0, t0: wt - 100, full: true }; // l'étoile est toute en fusion : ses deux moitiés aussi
  if (!splitPlanet(i, -1, S, { x: ship.x, y: ship.y, vx: ship.vx, vy: ship.vy, r: 26 })) { infSplitStarSimple(i); return; }
  const tp = Math.max(0, Math.min(1, p.temp ?? 0.5)), tint = tp < 0.35 ? ['235,60,40', +(0.42 * (0.35 - tp) / 0.35 + 0.08).toFixed(2)] : tp > 0.6 ? ['252,252,255', +(0.7 * (tp - 0.6) / 0.4).toFixed(2)] : null; // géante rouge : un peu rouge ; naine blanche : blanche
  for (let n = n0; n < L.planets.length; n++) { L.planets[n].glowC = c; L.planets[n].core = 'magma'; if (tint) L.planets[n].glowTint = tint; infStarFrags.add(n); infNoGraze.add(n); }
  infNoGraze.add(i);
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
// ===== Recharge Gamma : plus on traverse vite la zone de décomposition, plus elle est rapide ; et bien plus encore si l'étoile est
// petite (zone étroite, plus dure à attraper) : à grande vitesse sur une petite étoile, la jauge se remplit d'un coup
const INF_CHARGE_V = 250, INF_CHARGE_R = 100, INF_CHARGE_REF = 300; // courbe de vitesse (m/s), rayon d'étoile de référence (m) ;
// étalonnage : étoile de 100 m de rayon ou plus traversée à 300 m/s → 3 s pour remplir (au bord de la zone)
// un seul gain par passage dans une zone de recharge : soit la jauge se remplit, soit un bouclier (ou la surpuissance) se forme ;
// la suite attend le passage suivant (on doit d'abord ressortir de la zone)
let infChargeDone = false;
function infChargeK() {
  const sp = hyp(ship.vx, ship.vy), fv = (1 + (sp / INF_CHARGE_V) ** 2) / (1 + (INF_CHARGE_REF / INF_CHARGE_V) ** 2); let k = 0;
  for (const S of B) {
    if (!S.star || S.gone) continue;
    const dz = zoneOf(L, S.i, 'dz') * S.r; if (!dz || hyp(ship.x - S.x, ship.y - S.y) >= dz) continue;
    k = Math.max(k, fv * Math.max(1, Math.min(12, (INF_CHARGE_R / S.r) ** 2))); // petite étoile : bien plus rapide
  }
  return k || fv;
}

// ===== Frôlements : passer tout près d'un astre sans le toucher rapporte un bonus (plus on passe près, plus il est gros) =====
const INF_GRAZE = 25; // distance à la surface (m) en dessous de laquelle c'est un frôlement (étoile : au bord de sa zone d'aspiration)
let infGraze = new Map(), infNoGraze = new Set(), infGrazeT = -1e9, infGrazeTxt = '';
function infGrazeTick() {
  if (!departed || infDist() < 300) return;
  for (const b of B) {
    if (!b || b.gone || Math.abs(b.y - ship.y) > b.r + 400) { if (b) infGraze.delete(b.i); continue; }
    if (infNoGraze.has(b.i) || infStarFrags.has(b.i) || (infRage && infRage.hit.has(b.i)) || b.i === infAspire) { infGraze.delete(b.i); continue; }
    const edge = b.star ? Math.max(b.r, b.za || 0) : b.r, gap = hyp(ship.x - b.x, ship.y - b.y) - edge - HULL_R, g = infGraze.get(b.i);
    if (gap < INF_GRAZE) infGraze.set(b.i, Math.min(g ?? 1e9, gap));
    else if (g !== undefined && gap > INF_GRAZE * 2.5) { // passé, et toujours en vie
      infGraze.delete(b.i);
      const k = 1 - Math.max(0, g) / INF_GRAZE, pts = Math.round((500 + 1500 * k) * (b.star ? 2 : 1) / 50) * 50 * infMult();
      iZ('f'); iZ('pg', pts); iZ('^pg', pts); if (b.star) iZ('fE'); if (k > 0.7) iZ('fX'); infScore += pts; infGrazeT = performance.now();
      infGrazeTxt = `${k > 0.7 ? 'Frôlement extrême' : b.star ? 'Frôlement d’étoile' : 'Frôlement'} · +${infFmt(pts)} pts`; infMood(k > 0.7 ? '😱' : b.star ? '🥵' : '😬');
    }
  }
  for (const bl of B.belts || []) { // les ceintures d'astéroïdes : passer tout près de l'anneau sans y entrer compte aussi
    const key = 'c' + bl.p; if (Math.abs(bl.y - ship.y) > bl.r + bl.w + 400) { infGraze.delete(key); continue; }
    const gap = beltDist(bl, ship.x, ship.y) - bl.w / 2 - HULL_R, g = infGraze.get(key);
    if (gap < INF_GRAZE) infGraze.set(key, Math.min(g ?? 1e9, gap));
    else if (g !== undefined && gap > INF_GRAZE * 2.5) {
      infGraze.delete(key);
      const k = 1 - Math.max(0, g) / INF_GRAZE, pts = Math.round((500 + 1500 * k) / 50) * 50 * infMult();
      iZ('f'); iZ('fC'); iZ('pg', pts); iZ('^pg', pts); if (k > 0.7) iZ('fX'); infScore += pts; infGrazeT = performance.now();
      infGrazeTxt = `${k > 0.7 ? 'Frôlement extrême' : 'Frôlement de ceinture'} · +${infFmt(pts)} pts`; infMood(k > 0.7 ? '😱' : '🫣');
    }
  }
}

// ===== Onde de choc : quand le vaisseau percute une planète ou une étoile (bouclier ou choc mortel), l'image se déforme en une onde
// qui part du vaisseau, très localisée ; plus l'impact est fort (vitesse du choc, taille de l'astre), plus elle est grande et marquée.
// Aucun dessin ajouté : seuls les pixels déjà à l'écran sont déplacés.
let infWarp = null;
const infWarpCv = document.createElement('canvas'), infWarpCtx = infWarpCv.getContext('2d');
function infWarpHit(i, force, dead) {
  const b = B && B[i]; if (!b) return;
  let k = force;
  if (!k) { const v = hyp(ship.vx - (b.vx || 0), ship.vy - (b.vy || 0)); k = Math.max(0.25, Math.min(1, v / 700)) * (0.7 + 0.3 * Math.min(1, b.r / 240)); }
  if (dead) k = Math.min(1.3, k + 0.2);
  infWarp = { t0: performance.now(), k, x: ship.x, y: ship.y, follow: !dead, R: 50 + 110 * k, A: 5 + 9 * k, dur: 380 + 250 * k };
}
function infWarpDraw() {
  const w = infWarp; if (!w) return;
  const e = (performance.now() - w.t0) / w.dur; if (e >= 1) { infWarp = null; return; }
  const fx = w.follow && !ship.dead ? ship.x : w.x, fy = w.follow && !ship.dead ? ship.y : w.y;
  const R = w.R * dpr, half = Math.ceil(R + 2), size = half * 2;
  // centre : le point d'impact, même près d'un bord de l'écran (seule la partie visible de l'image est reprise)
  const cx = Math.round((ox + fx * scale) * dpr), cy = Math.round((oy + fy * scale) * dpr);
  if (cx < -half || cy < -half || cx > cv.width + half || cy > cv.height + half) return; // impact hors de l'écran
  if (infWarpCv.width !== size) { infWarpCv.width = size; infWarpCv.height = size; }
  infWarpCtx.clearRect(0, 0, size, size);
  const sx0 = Math.max(0, cx - half), sy0 = Math.max(0, cy - half), sx1 = Math.min(cv.width, cx + half), sy1 = Math.min(cv.height, cy + half);
  if (sx1 > sx0 && sy1 > sy0) infWarpCtx.drawImage(cv, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0 - (cx - half), sy0 - (cy - half), sx1 - sx0, sy1 - sy0);
  const Rw = R * (1 - (1 - e) * (1 - e) * (1 - e)), wd = Math.max(4, R * 0.16), A = w.A * dpr * Math.pow(1 - e, 1.5);
  const r0 = Math.max(2, Rw - 2.5 * wd), r1 = Math.min(R, Rw + 2.5 * wd), n = 22, st = (r1 - r0) / n;
  if (st <= 0) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let j = 0; j < n; j++) {
    const a = r0 + j * st, b = a + st, rm = (a + b) / 2, z = (rm - Rw) / wd, d = A * 2.33 * z * Math.exp(-z * z) * -1; // l'onde pousse les pixels vers l'extérieur
    if (Math.abs(d) < 0.3 || rm - d < 1) continue;
    const f = rm / (rm - d);
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, b, 0, Math.PI * 2); ctx.arc(cx, cy, a, 0, Math.PI * 2, true); ctx.clip();
    ctx.drawImage(infWarpCv, cx - half * f, cy - half * f, size * f, size * f); ctx.restore();
  }
  ctx.restore();
}

// ===== Silhouette du vaisseau (pour les boucliers et les traînées) : mesurée une fois par vaisseau sur un canevas hors écran =====
// enveloppe convexe du dessin (unités de dessin, nez vers y négatif) ; ext : bouts gauche et droit (les plus à l'arrière s'il y a égalité) ;
// front : contour de la partie avant (du flanc gauche au flanc droit en passant par le nez), rééchantillonné, avec sa normale vers l'extérieur
const infShapeMemo = {};
function infShipShape(kind = shipKind) {
  if (infShapeMemo[kind]) return infShapeMemo[kind];
  const S = 9, CW = 220, CH = 280, c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const keep = ctx; ctx = c.getContext('2d');
  try { drawShip(kind, CW / 2, CH / 2, -Math.PI / 2, S, false, false); } finally { ctx = keep; }
  const d = c.getContext('2d').getImageData(0, 0, CW, CH).data, pts = [];
  for (let y = 0; y < CH; y++) { let x0 = -1, x1 = -1; for (let x = 0; x < CW; x++) if (d[(y * CW + x) * 4 + 3] > 20) { if (x0 < 0) x0 = x; x1 = x; } if (x0 >= 0) pts.push([(x0 - CW / 2) / S, (y - CH / 2) / S], [(x1 + 1 - CW / 2) / S, (y - CH / 2) / S]); }
  if (pts.length < 3) { const k = measureShip(kind); pts.push([k.l, k.b], [0, k.t], [k.r, k.b]); }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const q of pts) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = pts.length - 1; i >= 0; i--) { const q = pts[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  const hull = lo.slice(0, -1).concat(up.slice(0, -1)); // sens : de gauche à droite par le bas (y > 0), puis retour par le haut (le nez)
  const top = Math.min(...hull.map(q => q[1])), bot = Math.max(...hull.map(q => q[1])), cx = hull.reduce((a, q) => a + q[0], 0) / hull.length, cy = (top + bot) / 2;
  const ext = side => hull.reduce((m, q) => (q[0] * side > m[0] * side + 1e-6 || (Math.abs(q[0] - m[0]) < 1e-6 && q[1] > m[1])) ? q : m, hull[0]);
  // partie avant : l'enveloppe au-dessus de la ligne yc (55 % de la hauteur depuis le nez), du flanc gauche au flanc droit
  const yc = top + 0.55 * (bot - top), iTop = hull.reduce((m, q, i) => q[1] < hull[m][1] ? i : m, 0), n = hull.length, at = i => hull[(i % n + n) % n];
  const walk = dir => { const out = []; for (let k = 0; k < n; k++) { const a = at(iTop + dir * k), b = at(iTop + dir * (k + 1)); out.push(a); if (b[1] >= yc) { const t = (yc - a[1]) / ((b[1] - a[1]) || 1); out.push([a[0] + (b[0] - a[0]) * t, yc]); break; } } return out; };
  let arc = walk(-1).reverse().concat(walk(1).slice(1));
  if (arc[0][0] > arc[arc.length - 1][0]) arc.reverse(); // de gauche à droite
  const len = [0]; for (let i = 1; i < arc.length; i++) len.push(len[i - 1] + hyp(arc[i][0] - arc[i - 1][0], arc[i][1] - arc[i - 1][1]));
  const N = 32, tot = len[len.length - 1] || 1, front = [];
  for (let k = 0, j = 0; k <= N; k++) { const L0 = tot * k / N; while (j < arc.length - 2 && len[j + 1] < L0) j++; const t = (L0 - len[j]) / ((len[j + 1] - len[j]) || 1); front.push([arc[j][0] + (arc[j + 1][0] - arc[j][0]) * t, arc[j][1] + (arc[j + 1][1] - arc[j][1]) * t]); }
  for (let k = 0; k <= N; k++) { // normale vers l'extérieur (perpendiculaire au contour, orientée loin du centre)
    const a = front[Math.max(0, k - 1)], b = front[Math.min(N, k + 1)]; let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = hyp(nx, ny) || 1; nx /= l; ny /= l;
    if (nx * (front[k][0] - cx) + ny * (front[k][1] - cy) < 0) { nx = -nx; ny = -ny; } front[k].push(nx, ny);
  }
  return (infShapeMemo[kind] = { l: ext(-1), r: ext(1), front });
}
// k-ième point d'un bouclier qui épouse l'avant du vaisseau, à off unités de dessin du contour → monde
const infShieldPt = (q, off) => shipPoint(q[0] + q[2] * off, q[1] + q[3] * off);
const INF_SHIELD_OFF = [2.6, 5.4, 8.2]; // écart au contour de chaque bouclier (unités de dessin)

// ===== Traînées lumineuses : deux fils de lumière derrière le vaisseau, partant de ses bouts gauche et droit (Gamma bleu, surpuissance rouge, ou effet de fronde) =====
// effet de fronde : un astre tout proche courbe nettement la trajectoire (quelle que soit la vitesse) — sa gravité, perpendiculaire
// à la course (vitesse par rapport à l'astre), fait tourner la trajectoire d'au moins INF_SLING_W rad/s
const INF_SLING_W = 0.25, INF_SLING_V = 80, INF_SLING_HOLD = 150; // seuil de virage (rad/s) ; vitesse minimale par rapport à l'astre (m/s) ; maintien (ms) contre le clignotement
let infTrail = [], infSlingT = -1e9;
function infSling(now) {
  if (!departed || infDist() < 300) return false;
  for (const b of B) {
    if (!b || b.gone || !b.m) continue;
    const edge = b.star ? Math.max(b.r, b.za || 0) : b.r, d = hyp(ship.x - b.x, ship.y - b.y);
    if (d - edge > b.r * 2) continue; // trop loin pour une fronde
    const rvx = ship.vx - (b.vx || 0), rvy = ship.vy - (b.vy || 0), v = hyp(rvx, rvy); if (v < INF_SLING_V) continue;
    const [gx, gy] = shipGravity([b], ship.x, ship.y), aP = Math.abs(gx * rvy - gy * rvx) / v; // gravité perpendiculaire à la course
    if (aP / v >= INF_SLING_W) { if (now - infSlingT > INF_SLING_HOLD + 1000) iZ('fr'); infSlingT = now; break; }
  }
  return now - infSlingT < INF_SLING_HOLD;
}
function infTrailDraw() {
  const now = performance.now(), live = state === 'play' && !ship.dead;
  const c = !live ? null : infRage ? '255,80,60' : infBoosting() ? '120,210,255' : infSling(now) ? '235,240,255' : null;
  const sh = infShipShape(), wl = shipPoint(sh.l[0], sh.l[1]), wr = shipPoint(sh.r[0], sh.r[1]); // les deux bouts du vaisseau (gauche et droit)
  const last = infTrail[infTrail.length - 1];
  if (c && (!last || now - last.t > 16)) infTrail.push({ t: now, l: wl, r: wr, c, on: true });
  infTrail = infTrail.filter(q => now - q.t < INF_TRAIL_T);
  if (infTrail.length < 2 && !(c && infTrail.length)) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  const head = c ? { t: now, l: wl, r: wr, c } : null, pts = head ? [...infTrail, head] : infTrail;
  for (let n = 1; n < pts.length; n++) {
    const a = pts[n - 1], b = pts[n]; if (b.t - a.t > 120) continue; // deux passages distincts : pas de trait entre eux
    const al = 0.45 * (1 - (now - a.t) / INF_TRAIL_T); if (al <= 0) continue;
    for (const s of ['l', 'r']) {
      ctx.strokeStyle = `rgba(${b.c},${al * 0.35})`; ctx.lineWidth = 3.2 / scale; ctx.beginPath(); ctx.moveTo(a[s].x, a[s].y); ctx.lineTo(b[s].x, b[s].y); ctx.stroke();
      ctx.strokeStyle = `rgba(${b.c},${al})`; ctx.lineWidth = 1.1 / scale; ctx.beginPath(); ctx.moveTo(a[s].x, a[s].y); ctx.lineTo(b[s].x, b[s].y); ctx.stroke();
    }
  }
  ctx.restore();
}
const INF_TRAIL_T = 450, INF_FLAME_T = 1.2; // durée de vie d'une traînée (ms) ; temps pour que la flamme de poussée se forme (s)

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
  D.gone[i] = true; delete D.st[i]; freeCv(textures[i]); textures[i] = null;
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
  textures[i] = paintBody(p, p.r * scale * dpr, texSeed(i));
  nightTex[i] = sk === 'cite' || sk === 'cendre' ? paintBody(p, p.r * scale * dpr, texSeed(i), false, true) : null;
}
// fin de partie (« Vers l'infini ») : le monde continue de vivre derrière le tableau, mais on garde la main sur ce qu'il coûte —
// particules hors de la vue effacées, plafond (infCap), rochers projetés partis loin supprimés (sans ça, une explosion pouvait
// laisser des dizaines de milliers de grains à calculer et faire tomber l'image)
let infEndN = 0;
// plafonds des particules : 1500 pour la matière (débris), 8500 à part pour la poussière d'anneaux
const infRingCap = () => infEnd ? 16000 : INF_RING_CAP0;
const INF_RING_CAP0 = 8500, INF_DEBRIS_CAP0 = 1500; // poussière d'anneau en infini (2 grains par case : un grand anneau entier en donne environ 7 000) ; débris
function infCap() {
  const INF_RING_CAP = infRingCap(), INF_DEBRIS_CAP = infEnd ? Math.round(8000 * infEndK) : INF_DEBRIS_CAP0; // (après la mort : bien plus de matière)
  let n = 0, r = 0; for (const q of particles) if (!q.dead) { if (q.ring) r++; else n++; }
  for (let k = 0; k < particles.length && n > INF_DEBRIS_CAP; k++) { const q = particles[k]; if (q.dead || q.ring) continue; q.life = 0; q.dead = true; n--; }
  if (r <= INF_RING_CAP) return;
  // trop de poussière d'anneau : on retire d'abord celle hors de la vue, puis celle déjà posée, et seulement en dernier la plus ancienne
  // (avant, la plus ancienne partait d'abord : une partie de l'anneau qui se défaisait sous nos yeux s'effaçait d'un coup)
  const m = 60; let xl = -ox / scale - m, xr = (W - ox) / scale + m, yt = -oy / scale - m, yb = (H - oy) / scale + m; if (eliteMode && elVA) { const V = elVb(); [xl, yt, xr, yb] = [V[0] - m, V[1] - m, V[2] + m, V[3] + m]; }
  const pass = f => { for (let k = 0; k < particles.length && r > INF_RING_CAP; k++) { const q = particles[k]; if (q.dead || !q.ring || !f(q)) continue; q.life = 0; q.dead = true; r--; } };
  pass(q => q.x < xl || q.x > xr || q.y < yt || q.y > yb);
  pass(q => q.sl !== undefined || q.life < Infinity);
  if (r > INF_RING_CAP) { const p = 1 - INF_RING_CAP / r; pass(() => Math.random() < p); } // en dernier : un peu partout, jamais toute une partie de l'anneau
}
function infEndTick() {
  infCruTick(); // les croiseurs vivent encore après la fin (astres qui les entament, épaves, nouvelles arrivées)
  if (++infEndN % 3) return;
  // la zone gardée (infEndBox), et rien d'autre : ce qui en sort est supprimé (particules, épaves, croiseurs, astres…)
  if (!infEndBox) return;
  const Z = infEndBox, m = 0, by = baseOy - camY * baseScale, xl = (Z.x - baseOx) / baseScale - m, xr = (Z.x + Z.w - baseOx) / baseScale + m, yt = (Z.y - by) / baseScale - m, yb = (Z.y + Z.h - by) / baseScale + m;
  for (const q of particles) if (q.x < xl || q.x > xr || q.y < yt || q.y > yb) { q.life = 0; q.dead = true; }
  infCap();
  flyRocks = flyRocks.filter(q => q.x > xl - 60 && q.x < xr + 60 && q.y > yt - 60 && q.y < yb + 60);
  infCull(xl, xr, yt, yb, 0, true);
}
// supprime pour de bon ce qui est sorti du cadre donné (monde), avec une marge m : astres (tout un système à la fois : un astre reste
// tant qu'un des siens, en orbite autour de lui, est encore là), croiseurs, épaves, bulles. end : partie finie
function infGone(i) { const D = L._dyn; D.gone[i] = true; delete D.st[i]; freeCv(textures[i]); freeCv(nightTex[i]); if (globeMaps[i]) freeCv(globeMaps[i].c); textures[i] = null; nightTex[i] = null; globeMaps[i] = null; }
function infCull(xl, xr, yt, yb, m, end) {
  if (!launched || infRewind) return; const D = L._dyn || (L._dyn = newDyn()), out = new Set();
  B.forEach((b, i) => { if (b.gone) return; const e = infExt(b) + (b.star ? b.r * 4 : 0) + m; if (b.y - e > yb || b.x + e < xl || b.x - e > xr || b.y + e < yt) out.add(i); });
  for (let ch = true; ch;) { ch = false; L.planets.forEach((p, j) => { if (p.orbit && B[j] && !B[j].gone && !D.st[j] && !out.has(j) && out.has(p.orbit.p)) { out.delete(p.orbit.p); ch = true; } }); }
  for (const i of out) infGone(i);
  if (out.size) { invalidate(L); B = snapshot(L, wt); }
  for (const c of infCru) { const r = c.len * 0.55 + m + (end ? 40 : 0); if (c.in && !c.dead && (c.y - r > yb || c.x + r < xl || c.x - r > xr || c.y + r < yt)) { c.dead = true; c.gone = true; } }
  wrecks = wrecks.filter(w => { const r = (w.rc || 20) + m; return w.y - r < yb && w.x + r > xl && w.x - r < xr && w.y + r > yt; });
  bigBlobs = bigBlobs.filter(q => q.y - q.r - m < yb && q.x + q.r + m > xl && q.x - q.r - m < xr && q.y + q.r + m > yt);
}
function infAfterTick() {
  infCruTick(); // les croiseurs (même après la mort du joueur : le monde continue)
  if (ship.dead) return;
  // nez vers l'avant, incliné selon la trajectoire (jamais tête en bas)
  if (departed) {
    const sp = hyp(ship.vx, ship.vy), tilt = sp > 8 ? Math.max(-INF_TILT, Math.min(INF_TILT, Math.atan2(ship.vx, Math.max(0, -ship.vy) + 1e-3))) : 0;
    let dA = (-Math.PI / 2 + tilt) - ship.ang; dA = Math.atan2(Math.sin(dA), Math.cos(dA));
    ship.ang += Math.max(-4 * DT, Math.min(4 * DT, dA));
  }
  infTurnStep(); // virage qui s'accentue quand on insiste
  { // flamme de poussée : elle grandit tant qu'on pousse vers l'avant, et retombe vite quand on lâche
    const nx = Math.cos(ship.ang), ny = Math.sin(ship.ang), th = infThNow;
    const f = th && fuel > 0 ? Math.min(1, th.p) * Math.sqrt(Math.max(0, th.x * nx + th.y * ny)) : 0;
    infFlameK = f > infFlameK ? Math.min(f, infFlameK + DT / INF_FLAME_T) : Math.max(f, infFlameK - DT / 0.3);
  }
  // propulsion Gamma : poussée dans l'axe du vaisseau, sans gaz
  if (infBoosting()) {
    const nx = Math.cos(ship.ang), ny = Math.sin(ship.ang);
    ship.vx += nx * INF_BOOST * DT; ship.vy += ny * INF_BOOST * DT;
    for (let k = 0; k < 3; k++) { const o = jetOrigin(-nx, -ny), sp = (Math.random() - 0.5) * 0.5, v = 150 + Math.random() * 150, ex = -nx * Math.cos(sp) + ny * Math.sin(sp), ey = -ny * Math.cos(sp) - nx * Math.sin(sp);
      particles.push({ x: o.x, y: o.y, vx: ship.vx + ex * v, vy: ship.vy + ey * v, life: 0.3 + Math.random() * 0.3, max: 0.6, rgb: Math.random() < 0.5 ? '90,200,255' : '210,240,255' }); }
  }
  if (infRage) { // surpuissance : +500 m/s en moins d'une demi-seconde, gerbe rouge
    const nx = Math.cos(ship.ang), ny = Math.sin(ship.ang);
    if (infRage.t < INF_RAGE_T) { const dv = INF_RAGE_DV / INF_RAGE_T * DT; ship.vx += nx * dv; ship.vy += ny * dv; infRage.t += DT; }
    infRage.d += hyp(ship.vx, ship.vy) * DT;
    for (let k = 0; k < 3; k++) { const o = jetOrigin(-nx, -ny), sp = (Math.random() - 0.5) * 0.6, v = 160 + Math.random() * 160, ex = -nx * Math.cos(sp) + ny * Math.sin(sp), ey = -ny * Math.cos(sp) - nx * Math.sin(sp);
      particles.push({ x: o.x, y: o.y, vx: ship.vx + ex * v, vy: ship.vy + ey * v, life: 0.3 + Math.random() * 0.3, max: 0.6, rgb: Math.random() < 0.5 ? '255,60,40' : '255,190,170' }); }
  }
  // jauge Gamma pleine et qu'on continue de la remplir (dans la zone de décomposition d'une étoile) : le trop-plein forme un bouclier,
  // autant de temps qu'il en faut pour remplir la jauge ; jusqu'à INF_SHIELD_MAX boucliers l'un sur l'autre
  if (launched && !gammaUsed && !infRage && gamma >= 0.999 && (infShield < INF_SHIELD_MAX || !infOver)) {
    const dk = decayK();
    if (dk && !infChargeDone) { infShieldC += DT / 3 * dk * infChargeK(); if (infShieldC >= 1) { infShieldC = 0; infChargeDone = true; if (infShield < INF_SHIELD_MAX) { infShield++; iZ('sb'); infShieldT = performance.now(); infMood('🥹'); } else { infOver = true; infOverT = performance.now(); } } } // au-delà du troisième : Gamma rouge
  }
  // moitiés d'étoile traversées : la collision revient une fois sorti de chacune
  for (const n of infStarFrags) { const b = B[n]; if (!b || b.gone || hyp(ship.x - b.x, ship.y - b.y) > b.r + HULL_R + 20) infStarFrags.delete(n); }
  // bouclier engagé dans une ceinture : il disparaît une fois sorti du système sans avoir touché la planète
  if (infShieldBelt) {
    const sb = infShieldBelt, host = B[sb.p], bl = (B.belts || []).filter(b => b.p === sb.p);
    const inside = host && !host.gone && bl.some(b => { const [u, v] = beltLocal(b, ship.x, ship.y); return hyp(u, v) < b.r + b.w / 2 + HULL_R + 10; });
    if (!inside && performance.now() - sb.t > 300) { infShield = Math.max(0, infShield - 1); infShieldBelt = null; }
  }
  if (infShield >= INF_SHIELD_MAX && Math.random() < 0.5) { // trois boucliers : une traînée de pixels très légère au bord du bouclier extérieur
    const fr = infShipShape().front, q = fr[Math.floor(Math.random() * fr.length)], p = infShieldPt(q, INF_SHIELD_OFF[INF_SHIELD_MAX - 1] * Math.random());
    particles.push({ x: p.x, y: p.y, vx: ship.vx * 0.9 + (Math.random() - 0.5) * 6, vy: ship.vy * 0.9 + (Math.random() - 0.5) * 6, life: 0.2 + Math.random() * 0.25, max: 0.9, rgb: Math.random() < 0.5 ? '255,120,100' : '255,210,200', sz: 0.5 });
  }
  if (infChargeDone && !decayK()) infChargeDone = false; // sorti de la zone : prochain passage, prochain gain
  if (infAspire >= 0) { const b = B[infAspire]; if (!b || b.gone || hyp(ship.x - b.x, ship.y - b.y) > Math.max(b.r, b.za || 0) + HULL_R + 30) infAspire = -1; }
  infGrazeTick();
  infBhTick(); iZTick();
  // score : la hauteur gagnée, multipliée par la vitesse
  if (ship.y < infTopY) { infScore += (infTopY - ship.y) * infMult(); infTopY = ship.y; }
  const z = infZoneB[infZone] !== undefined && infTopY < infZoneB[infZone] ? infZone + 1 : infZone; // passé le haut de la zone en cours
  if (infRage && infRage.d >= infRage.len) infRageEnd(); // surpuissance : finie au bout de la longueur de la zone où elle a commencé
  if (z > infZone) { infMood('😏'); infZone = z; L.name = `Zone ${z}`; nameT = performance.now(); fuel = L.fuel; infFuelT = performance.now(); infNewSky(); } // zone passée : le plein de gaz, et un autre fond
  // la suite du monde, prête bien avant d'arriver
  let added = false;
  while (infZoneB[infGenZ] > infTopY - 5000) { infGen(L, infGenZ++); added = true; }
  if (added) { invalidate(L); infDrift(); B = snapshot(L, wt); }
  if (++infN % 6) return;
  // textures des astres qui approchent ; ceux laissés loin derrière (ou partis sur les côtés) disparaissent
  const D = launched ? (L._dyn || (L._dyn = newDyn())) : null;
  // tout ce qui est sorti de l'écran par le bas n'existe plus (astres, particules)
  // bas de la vue réelle (zoom et déplacement compris) : on n'efface que ce qui est nettement en dessous, jamais un astre encore visible
  const yVis = (H - oy) / scale, yGone = Math.max(yVis, ship.y + (H - (bandTop - 25)) / baseScale) + 120; // (juste sous l'écran)
  { // hors de la vue (avec une marge), les particules sont effacées : moins de calculs, surtout à grande vitesse
    const m = 300, xl = -ox / scale - m, xr = (W - ox) / scale + m, yt = -oy / scale - 1500, yb = yVis + 60;
    for (const q of particles) if (q.x < xl || q.x > xr || q.y < yt || q.y > yb) { q.life = 0; q.dead = true; }
    flyRocks = flyRocks.filter(q => q.x > xl - 600 && q.x < xr + 600 && q.y > yt && q.y < yb + 60); // rochers projetés partis loin de la vue
  }
  infCap(); // plafond : les plus anciennes partent
  if (D) infCull(-2600, WORLD_W + 2600, -1e9, yGone, 0, false); // tout ce qui est passé sous l'écran (ou parti sur les côtés)
  B.forEach((b, i) => {
    if (b.gone) return;
    if (D && (b.y - infExt(b) - (b.star ? b.r * 4 : 0) > yGone + 900 || b.x < -3000 || b.x > WORLD_W + 3000)) { D.gone[i] = true; /* (une étoile : son halo compte) */ delete D.st[i]; freeCv(textures[i]); freeCv(nightTex[i]); if (globeMaps[i]) freeCv(globeMaps[i].c); textures[i] = null; nightTex[i] = null; globeMaps[i] = null; return; }
    if (!textures[i] && infNear(i)) infPaint(i);
  });
}
function infLost(why, pi) {
  const dist = infDist(), sc = Math.round(infScore);
  infRecD = dist > infBest.m; infRecS = sc > infBest.s;
  if (infRecD) { infBest.m = dist; infBest.z = infZone; } // (zone du record de distance)
  if (infRecS) infBest.s = sc;
  if (infRecD || infRecS) try { localStorage.setItem('orbite-infini-record', JSON.stringify(infBest)); } catch (e) {}
  infShareCode = null; const dd = infDist(), ss = Math.round(infScore), zz = infZone;
  infDefiPack().then(c => { infShareCode = c; try { localStorage.setItem('orbite-defi-derniere', JSON.stringify({ c, d: dd, sc: ss, zn: zz })); } catch (e) {} }).catch(() => {}); // (gardé : « Défis » sur l'accueil) // le lien du défi est prêt avant qu'on touche « Défier »
  iZEnd(why, pi);
}

// quelques grains fins arrachés autour de chaque étoile, à deux endroits opposés (qui tournent lentement) : ils glissent en spirale dans la
// zone de décomposition (celle qui recharge Gamma), puis rougeoient et plongent dans la zone d'aspiration (mortelle)
function infDustTick() {
  for (const S of B) {
    if (!S.star || S.gone || S.bh || Math.abs(S.y - ship.y) > 2600) continue;
    const dz = zoneOf(L, S.i, 'dz') * S.r; if (dz <= S.r) continue;
    const az = Math.max(S.r * 1.05, S.za || 0), sg = starSpin(visP(S.i), S.i) < 0 ? -1 : 1;
    const a0 = infDustAng[S.i] = (infDustAng[S.i] ?? Math.random() * Math.PI * 2) + sg * 0.06 * DT;
    if (Math.random() < 18 * DT) infDust.push({ s: S.i, a: a0 + (Math.random() < 0.5 ? 0 : Math.PI) + rndR(-0.3, 0.3), rho: rndR(az + (dz - az) * 0.35, dz), v: (dz - az) / rndR(2.5, 6), life: rndR(3, 5), sz: rndR(0.45, 0.8) });
  }
  for (const q of infDust) {
    const S = B[q.s]; if (!S || S.gone) { q.life = 0; continue; }
    const az = Math.max(S.r * 1.05, S.za || 0), sg = starSpin(visP(S.i), S.i) < 0 ? -1 : 1;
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
    if (b.top) return [{ ...b }]; // décompte des bords : toujours affiché, par-dessus tout
    if (b.sticky) continue; // message permanent : affiché seulement quand aucun message temporaire n'est en cours
    if (age < 2200 && age < bestAge) { bestAge = age; best = { ...b, alpha: b.alpha * Math.min(1, age / 150) * (age > 1800 ? (2200 - age) / 400 : 1) }; }
  }
  if (!best) { const b = list.find(b => b.sticky); if (b) best = { ...b, alpha: b.alpha * Math.min(1, (now - infBanSeen.get(b.text).t0) / 150) }; }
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
  const near = B0.filter(b => !b.gone && Math.abs(b.y - o.y) < 5000).map(b => ({ i: b.i, r: b.r, m: b.m, star: b.star, za: b.za || 0, w: b.w || 0, x: b.x, y: b.y, vx: 0, vy: 0 }));
  const belts = (B0.belts || []).filter(bl => near.some(b => b.i === bl.p)).map(bl => ({ ...bl }));
  let x = o.x, y = o.y, vx = o.vx, vy = o.vy;
  const h = 1 / 60, path = [[x, y]];
  let outS = null, outK = 0; const back = new Set(); // sorties par les bords (répit de 4 s)
  for (let k = 1; k <= 600; k++) {
    const t = t0 + k * h;
    for (const b of near) { const q = bodyPos(Lx, b.i, t); b.x = q[0]; b.y = q[1]; b.vx = q[2]; b.vy = q[3]; }
    const [ax, ay] = shipGravity(near, x, y);
    vx += ax * h; vy += ay * h; x += vx * h; y += vy * h;
    if (k % 3 === 0) path.push([x, y]);
    for (const bl of belts) { const b = near.find(q => q.i === bl.p); bl.x = b.x; bl.y = b.y; }
    if (inBelt({ belts }, x, y)) { path.push([x, y]); return { path, hit: { x, y, t: k * h, crash: true } }; }
    for (const p of near) {
      const d = hyp(x - p.x, y - p.y);
      if (p.star && p.za && d < p.za && d >= p.r + HULL_R && hyp(vx - p.vx, vy - p.vy) < INF_ASPIRE_V && !infStarFrags.has(p.i)) {
        // entrée dans la zone d'aspiration : la trajectoire s'arrête là (croix rouge à l'entrée)
        path.push([x, y]);
        return { path, hit: { x, y, t: k * h, p: p.i, star: true, crash: true, aspire: true } };
      }
      if (d < p.r + HULL_R) { path.push([x, y]); return { path, hit: { x, y, t: k * h, p: p.i, v: hyp(vx - p.vx, vy - p.vy), da: 0, star: p.star, crash: true } }; }
    }
    const side = x < -OUT_MARGIN ? 'l' : x > WORLD_W + OUT_MARGIN ? 'r' : null; // hors des bords : la courbe continue tant que le répit le permet
    if (side) {
      if (outS !== side) { outS = side; outK = k; }
      const sd = infSide[side], allowed = back.has(side) ? 0 : sd.t0 !== null ? INF_SIDE_T - (wt - sd.t0) : wt + k * h >= sd.cd ? INF_SIDE_T : 0;
      if ((k - outK) * h > allowed) break;
    } else if (outS) { back.add(outS); outS = null; } // revenu : ressortir du même côté serait fatal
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
function infFlameDraw(o, rot, len, wd, pal) { // une flamme (origine o, vers l'angle rot) : couches de couleurs pal [[taille, rgb, opacité]]
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(rot); ctx.globalCompositeOperation = 'lighter';
    for (const [k, c, al] of pal) {
      const g = ctx.createLinearGradient(0, 0, len * k, 0); g.addColorStop(0, `rgba(${c},${al})`); g.addColorStop(0.3, `rgba(${c},${al * 0.85})`); g.addColorStop(1, `rgba(${c},0)`);
      const rb = wd * k, L2 = len * k;
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(L2, 0); ctx.bezierCurveTo(L2 * 0.6, -rb * 0.15, rb * 1.9, -rb, rb, -rb); ctx.arc(rb, 0, rb, -Math.PI / 2, Math.PI / 2, true); ctx.bezierCurveTo(rb * 1.9, rb, L2 * 0.6, rb * 0.15, L2, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
}
const INF_FLAME_PAL = [[1, '255,160,30', 0.55], [0.72, '255,215,110', 0.75], [0.42, '255,252,238', 0.95]], INF_RAGE_PAL = [[1, '255,40,30', 0.6], [0.72, '255,110,80', 0.8], [0.42, '255,235,225', 0.95]], INF_BOOST_PAL = [[1, '47,125,255', 0.55], [0.72, '90,200,255', 0.75], [0.42, '230,247,255', 0.95]];
function infDrawWorld(u) { // flamme de la propulsion Gamma et bouclier en V, dans le repère du monde
  const nx = Math.cos(ship.ang), ny = Math.sin(ship.ang), now = performance.now();
  infTrailDraw();
  const flame = (len, wd, pal) => infFlameDraw(jetOrigin(-nx, -ny), Math.atan2(-ny, -nx), len, wd, pal);
  // flamme de poussée : jaune et blanche, elle se forme petit à petit jusqu'à la taille de celle de Gamma
  if (infFlameK > 0.01 && state === 'play' && !ship.dead) {
    const e = infFlameK * infFlameK * (3 - 2 * infFlameK);
    flame(u * HULL_R * 7 * e * (0.88 + 0.2 * Math.random()), u * HULL_R * 1.1 * (0.35 + 0.65 * e), [[1, '255,160,30', 0.55 * (0.5 + 0.5 * e)], [0.72, '255,215,110', 0.75], [0.42, '255,252,238', 0.95]]);
  }
  if (infRage) flame(u * HULL_R * 15 * (0.88 + 0.2 * Math.random()), u * HULL_R * 2, [[1, '255,40,30', 0.6], [0.72, '255,110,80', 0.8], [0.42, '255,235,225', 0.95]]);
  else if (infBoosting()) flame(u * HULL_R * 7 * (0.88 + 0.2 * Math.random()), u * HULL_R * 1.1, [[1, '47,125,255', 0.55], [0.72, '90,200,255', 0.75], [0.42, '230,247,255', 0.95]]);
  if (infShield > 0) { // boucliers : des coques de lumière qui épousent l'avant du vaisseau (quel qu'il soit) ; chaque bouclier de plus
    // ajoute une coque juste devant les autres, parallèle, sans la croiser, et plus courte (pointe) ; le dernier formé s'étend depuis le nez vers les flancs
    const fr = infShipShape().front, N = fr.length - 1, mid = fr.reduce((m, q, i) => q[1] < fr[m][1] ? i : m, 0), pulse = 0.75 + 0.25 * Math.sin(now / 120);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let n = 0; n < infShield; n++) {
      const grow = n === infShield - 1 ? Math.min(1, (now - infShieldT) / 400) : 1, f = 1 - n * 0.26;
      const span = grow * (1 - n * 0.32); // chaque bouclier de plus, devant les autres, est plus court : ensemble ils forment une pointe
      const i0 = Math.round(mid - mid * span), i1 = Math.round(mid + (N - mid) * span), P = [];
      for (let i = i0; i <= i1; i++) P.push(infShieldPt(fr[i], INF_SHIELD_OFF[n]));
      if (P.length < 2) continue;
      const sc = INF_SHIELD_RGB[infShield - 1];
      for (const [w, c] of [[3.4 * u * f, `rgba(${sc[0]},${0.16 * pulse})`], [1.9 * u * f, `rgba(${sc[1]},${0.5 * pulse})`], [1 * u, `rgba(${sc[2]},${0.95 * pulse})`]]) {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(P[0].x, P[0].y); for (let i = 1; i < P.length; i++) ctx.lineTo(P[i].x, P[i].y); ctx.stroke();
      }
    }
    ctx.restore();
  }
}
// compteurs qui ne tremblent pas : chiffres de largeur égale, place réservée (le mot suivant ne bouge pas), 8 mises à jour par seconde
let infHudT = -1e9, infHudV = null; const infNumMemo = {};
function infHudVal(now, f) { if (!infHudV || now - infHudT > 125 || state !== 'play') { infHudT = now; infHudV = f(); } return infHudV; }
function infNumPitch() { const k = ctx.font; return infNumMemo[k] || (infNumMemo[k] = { d: Math.max(...'0123456789'.split('').map(c => ctx.measureText(c).width)), s: ctx.measureText(' ').width * 0.8 }); }
function infNumW(t) { const p = infNumPitch(); if (typeof t === 'number') return t * p.d + Math.floor((t - 1) / 3) * p.s; let w = 0; for (const c of t) w += c >= '0' && c <= '9' ? p.d : p.s; return w; } // (nombre : largeur de t chiffres)
function infFixNum(t, x, y, unit = '') { const p = infNumPitch(); for (const c of t) { if (c >= '0' && c <= '9') { ctx.fillText(c, x + (p.d - ctx.measureText(c).width) / 2, y); x += p.d; } else x += p.s; } if (unit) ctx.fillText(unit, x, y); }
function infHud() {
  infBhHud(); infRewindDraw();
  const now = performance.now(), t = now - infFuelT;
  // distance, score et multiplicateur, sous le titre
  // une seule ligne, en haut à gauche : zone · distance · score ×multiplicateur (en défi : zone · où en est le fantôme)
  ctx.save(); ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = `600 14px ${FONT}`;
  const m = infMult(), hy = safeTop + 28, maxW = W - 28;
  if (!infDefi) {
    const h = infHudVal(now, () => [infDist(), infScore]); let x = 14; const word = t => { ctx.fillText(t, x, hy); x += ctx.measureText(t).width; };
    word('Zone '); const xz = x; infFixNum(infFmt(infZone), x, hy); x = xz + infNumW(2) + 6;
    word('· '); infFixNum(infFmt(h[0]), x, hy, ' m'); x += Math.max(infNumW(5), infNumW(infFmt(h[0]))) + ctx.measureText(' m ').width;
    word('· '); infFixNum(infFmt(h[1]), x, hy, ' pts'); x += Math.max(infNumW(6), infNumW(infFmt(h[1]))) + ctx.measureText(' pts ').width;
    ctx.fillStyle = m > 1 ? '#ffd60a' : 'rgba(255,255,255,0.5)'; ctx.fillText(`×${m}`, x, hy);
  } else { // défi : où en est le fantôme (au-dessus ↑ ou en dessous ↓ ; 💀 quand il s'est écrasé)
    const gd = infGhostDist(), dd = infDist() - gd, fin = infGhostDone(), q = infGhostAt(), up = q && q.y < ship.y;
    const t0 = `Zone ${infZone} · `; ctx.fillText(t0, 14, hy); const h = infHudVal(now, () => [gd, dd]), w0 = ctx.measureText(t0).width, wf = ctx.measureText('Fantôme 💀 ').width;
    ctx.fillStyle = 'rgba(190,225,255,0.95)';
    ctx.fillText(`Fantôme ${fin ? '💀' : up ? '↑' : '↓'}`, 14 + w0, hy); const x1 = 14 + w0 + wf, x2 = x1 + Math.max(infNumW(5), infNumW(infFmt(h[0]))) + ctx.measureText(' m ').width, ws = ctx.measureText('· ').width;
    infFixNum(infFmt(h[0]), x1, hy, ' m'); ctx.fillText('· ', x2, hy); ctx.fillText(h[1] >= 0 ? '+' : '−', x2 + ws, hy); infFixNum(infFmt(Math.abs(h[1])), x2 + ws + infNumW(1) * 1.1, hy, ' m');
  }
  ctx.restore();
  if (infDefi) infGhostHud();
  if (state !== 'play') return;
  if (t < 1800) banner('Zone passée · plein de gaz', 'ok', t < 1300 ? 1 : 1 - (t - 1300) / 500);
  if (infRage) banner('Surpuissance', 'stab');
  else if (infOver && now - infOverT < 1800) banner('Gamma rouge', 'stab');
  if (infBoosting()) banner('Propulsion Gamma', 'gamma');
  const tg = now - infGrazeT; if (tg < 1600) banner(infGrazeTxt, 'ok', tg < 1100 ? 1 : 1 - (tg - 1100) / 500);
  { const sd = infSide.l.t0 !== null ? infSide.l : infSide.r.t0 !== null ? infSide.r : null; // hors de la carte par un côté : décompte
    if (sd) banners.push({ text: `Revenir sur la carte dans : ${Math.max(1, Math.ceil(INF_SIDE_T - (wt - sd.t0)))} s`, kind: 'stab', alpha: 1, top: true }); }
  if (infRecycleOn()) banners.push({ text: 'Jauge de gaz vide', kind: 'warn', alpha: 1, sticky: true });
  const ts = now - infShieldT;
  if (infShield && ts < 1800) banner(infShield > 1 ? `Bouclier ×${infShield}` : 'Bouclier formé', 'gamma', ts < 1300 ? 1 : 1 - (ts - 1300) / 500);
}
// fin de partie (« Vers l'infini » et défi) : un tableau de score — toi, le fantôme (en défi), ton record — en zone · distance · score,
// le résultat en titre, et le détail de l'accident en bas
function infEndPanel(by) {
  const rows = [{ n: 'Toi', z: infZone, d: infDist(), s: Math.round(infScore), c: '#fff', rd: infRecD, rs: infRecS }];
  if (infDefi) rows.push({ n: 'Fantôme', z: infDefi.zn || 0, d: infDefi.d, s: infDefi.sc, c: '#87cefa', skull: true });
  if (infBest.m || infBest.s) rows.push({ n: 'Record', z: infBest.z || 0, d: infBest.m, s: infBest.s, c: '#ffd60a' });
  const pw = Math.min(W - 24, 360), rh = 30, hh = 24, th = 44, fh = sub || infDefi || infRecD || infRecS ? 34 : 10, ph = th + hh + rows.length * rh + fh + 8;
  const px = W / 2 - pw / 2, py = by - 14 - ph; infEndTop = py;
  ctx.save();
  ctx.fillStyle = 'rgba(14,16,24,0.92)'; ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 16); ctx.fill(); ctx.stroke();
  // titre : le résultat
  let title = msg, tc = '#fff';
  if (infDefi) { const dd = infDist() - infDefi.d; title = dd > 0 ? `Défi gagné · +${infFmt(dd)} m` : `Défi perdu · −${infFmt(Math.abs(dd))} m`; tc = dd > 0 ? '#30d158' : '#ff6b5a'; }
  else if (infRecD || infRecS) { title = 'Nouveau record !'; tc = '#ffd60a'; }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 19px ${FONT}`; ctx.fillStyle = tc; ctx.fillText(title, W / 2, py + th / 2 + 2, pw - 24);
  // colonnes
  const cx = [px + 14, px + pw * 0.43, px + pw * 0.66, px + pw - 14], hy = py + th + hh / 2;
  ctx.font = `600 11px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.textAlign = 'center'; ctx.fillText('ZONE', cx[1], hy); ctx.fillText('DISTANCE', cx[2], hy); ctx.textAlign = 'right'; ctx.fillText('SCORE', cx[3], hy);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(px + 10, py + th + hh - 1, pw - 20, 1);
  rows.forEach((r, k) => {
    const y = py + th + hh + rh * k + rh / 2;
    if (k === 0) { ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.roundRect(px + 6, y - rh / 2 + 2, pw - 12, rh - 4, 8); ctx.fill(); }
    ctx.fillStyle = r.c; ctx.textAlign = 'left'; ctx.font = `700 14px ${FONT}`; ctx.fillText(r.n + (r.skull ? ' 💀' : ''), cx[0], y);
    ctx.font = `600 14px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(r.z ? String(r.z) : '—', cx[1], y);
    ctx.fillText(`${infFmt(r.d)} m${r.rd ? ' ★' : ''}`, cx[2], y);
    ctx.textAlign = 'right'; ctx.fillText(`${infFmt(r.s)}${r.rs ? ' ★' : ''}`, cx[3], y);
  });
  // le détail de l'accident
  const foot = title === msg ? sub : sub ? `${msg} — ${sub}` : msg; // (sans répéter le titre)
  if (foot) { ctx.textAlign = 'center'; ctx.font = `400 12.5px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.fillText(foot, W / 2, py + ph - fh / 2 - 2, pw - 24); }
  ctx.restore();
}

// ===== Pause (« Vers l'infini ») : un seul bouton, en bas du côté de la main libre (droitier : à gauche ; gaucher : à droite) ;
// la fenêtre met le jeu en pause : en-tête « Infinite », trois cases (zone, distance, score ×multiplicateur), le fantôme en défi,
// puis Reprendre (grand) et Recommencer / Accueil
const infPauseBtns = () => [{ x: infLeft ? W - 30 : 30, y: ctrl.y - 72, r: 18 }];
const infPauseHit = e => infMode && state === 'play' && infPauseBtns().some(b => hyp(e.clientX - b.x, e.clientY - b.y) <= b.r + 8);
function infPauseDraw() {
  if (!infMode || state !== 'play') return;
  ctx.save(); ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = 1.5;
  for (const b of infPauseBtns()) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke(); ctx.fillRect(b.x - 5.5, b.y - 7, 4, 14); ctx.fillRect(b.x + 1.5, b.y - 7, 4, 14); }
  ctx.restore();
}
function infPause() {
  touches.clear(); keys.clear();
  const mc = modeColors().inf, rgb = mc.rgb, col = mc.col;
  modal((box, close) => {
    box.style.cssText += `;width:min(100%,330px);padding:18px 16px 16px;gap:14px;background:linear-gradient(160deg,rgba(${rgb},0.22),rgba(12,14,22,0.97) 55%);border:1px solid rgba(${rgb},0.45);box-shadow:0 18px 60px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.04) inset`;
    const head = el('div', { style: 'display:flex;align-items:center;justify-content:space-between' },
      el('div', { style: `font:italic 700 15px Georgia,'Times New Roman',serif;color:${col};letter-spacing:.5px` }, 'Infinite'),
      el('div', { style: 'font-size:11px;font-weight:800;letter-spacing:3px;color:rgba(255,255,255,.55)' }, 'PAUSE'));
    const tile = (lab, val, extra = '') => el('div', { style: `flex:1;min-width:0;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09);border-radius:14px;padding:10px 6px;display:flex;flex-direction:column;align-items:center;gap:4px;${extra}` },
      el('div', { style: 'font-size:10px;font-weight:700;letter-spacing:1.5px;color:rgba(255,255,255,.5)' }, lab),
      el('div', { style: 'font-size:18px;font-weight:800;white-space:nowrap' }, val));
    const m = infMult();
    const tiles = el('div', { style: 'display:flex;gap:8px' }, tile('ZONE', String(infZone)), tile('DISTANCE', `${infFmt(infDist())} m`), tile('SCORE', `${infFmt(Math.round(infScore))}`));
    const parts = [head, tiles];
    if (m > 1) parts.push(el('div', { style: 'text-align:center;font-size:12px;font-weight:700;color:#ffd60a;margin-top:-6px' }, `Multiplicateur ×${m}`));
    if (infDefi) { const gd = infGhostDist(), dd = infDist() - gd, ok = dd >= 0;
      parts.push(el('div', { style: `display:flex;align-items:center;justify-content:space-between;gap:8px;background:rgba(135,206,250,.08);border:1px solid rgba(135,206,250,.3);border-radius:12px;padding:9px 12px;font-size:13px` },
        el('span', { style: 'color:#87cefa;font-weight:700' }, `Fantôme ${infGhostDone() ? '💀' : ''}`), el('span', { style: 'color:rgba(255,255,255,.8)' }, `${infFmt(gd)} m`),
        el('span', { style: `font-weight:800;color:${ok ? '#30d158' : '#ff6b5a'}` }, `${ok ? '+' : '−'}${infFmt(Math.abs(dd))} m`))); }
    const resume = el('button', { class: 'pri', style: `min-height:52px;font-size:17px;font-weight:800;background:${col};border-color:${col};color:#000;border-radius:16px`, onclick: close }, '▶  Reprendre');
    const sub = st => `flex:1;min-height:44px;font-size:14px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18)${st || ''}`;
    parts.push(resume, el('div', { style: 'display:flex;gap:8px' },
      el('button', { style: sub(), onclick: () => { close(); infStart(infDefi); } }, '↻  Recommencer'),
      el('button', { style: sub(), onclick: () => { close(); cancelJobs(); infQuit(); } }, '⌂  Accueil')));
    box.append(...parts);
  });
}

// ===== Défi : partager sa partie (même parcours) et son fantôme =====
// Chaque partie a une graine ; chaque zone est tirée avec (graine, numéro de zone) et garde sa longueur : avec la graine, la planète
// de départ et les longueurs des zones, celui qui reçoit le défi retrouve exactement le même parcours. Le fantôme : la position du vaisseau
// toutes les 0,15 s depuis son décollage. On partage un code (données compressées, en texte) à coller dans « Défis » sur l'accueil.
const GH_DT = 0.15, GH_MAX = 8000;
let infOwnCfg = null; // (nos propres réglages, mis de côté pendant un défi)
const infCfgRestore = () => { if (infOwnCfg) { infDebit = infOwnCfg.db; infInvert = infOwnCfg.inv; infOwnCfg = null; } };
let infSeed = 1, infSeedBase = 1, infLens = {}, infDefi = null, infShareCode = null, infGhost = null, infGhostOwnT0 = null;
function infGhostTick() {
  if (!departed) return;
  if (infGhostOwnT0 === null) infGhostOwnT0 = wt;
  const g = infGhost; if (!g || ship.dead || state !== 'play') return;
  if (g.t0 === null) g.t0 = wt;
  const n = Math.floor((wt - g.t0) / GH_DT + 1e-6);
  const fc = infRage ? 20 : infBoosting() ? 10 : Math.round(Math.min(1, infFlameK) * 9); // flamme : 0-9 poussée, 10 Gamma, 20 surpuissance
  while (g.s.length <= n && g.s.length < GH_MAX) g.s.push([Math.round(ship.x), Math.round(ship.y), Math.round(ship.ang * 100) / 100, fc]);
  const v = Math.hypot(ship.vx, ship.vy), lv = v >= 1200 ? 2 : v >= 900 ? 1 : 0; // vitesse : 🥴 puis 😈 (de nouveau seulement après avoir ralenti)
  if (lv > (g.vl || 0)) infMood(lv === 2 ? '😈' : '🥴');
  g.vl = v < 800 ? 0 : v < 1100 ? Math.min(Math.max(lv, g.vl || 0), 1) : Math.max(lv, g.vl || 0);
}
// humeurs du pilote : chaque émotion de la partie (frôlement, vitesse, surpuissance, choc…) est notée au moment où elle arrive ;
// le fantôme du défi les revit au même moment, en émoticône à côté de son vaisseau (ou de sa flèche quand il est hors de la vue)
const GH_FLAME_PAL = [[1, '80,150,255', 0.55], [0.72, '135,206,250', 0.75], [0.42, '225,245,255', 0.95]]; // flamme du fantôme : bleutée
const GH_MOODS = ['😬', '😱', '🥵', '🫣', '🥴', '😈', '👹', '🤯', '🤕', '🫨', '😏', '🤓', '🥹', '😳']; // (ordre figé : les codes de défi gardent ces numéros)
function infMood(m) {
  const g = infGhost; if (!infMode || !g || g.t0 === null || ship.dead || state !== 'play') return;
  const c = GH_MOODS.indexOf(m), i = g.s.length; if (c < 0) return;
  const last = g.e[g.e.length - 1]; if (last && last[1] === c && i - last[0] < 8) return; // (la même, juste avant : une seule)
  g.e.push([i, c]);
}
function infGhostMood(q) { // émotion du fantôme en ce moment (depuis moins de 1,8 s)
  const E = infDefi && infDefi.e; if (!E || !E.length || !q || q.end >= 0) return null;
  const f = q.t / GH_DT; let m = null;
  for (const e of E) { if (e[0] > f) break; m = e; }
  if (!m) return null; const age = (f - m[0]) * GH_DT; return age < 1.8 ? { em: GH_MOODS[m[1]], age } : null;
}
function infGhostAt() { // position du fantôme au même temps de vol que nous (il attend au départ tant qu'on n'a pas décollé)
  const S = infDefi && infDefi.g; if (!S || !S.length) return null;
  const t = infGhostOwnT0 === null ? 0 : wt - infGhostOwnT0, f = t / GH_DT, i = Math.floor(f);
  if (i >= S.length - 1) { const q = S[S.length - 1]; return { x: q[0], y: q[1], a: q[2], f: 0, t, end: t - (S.length - 1) * GH_DT }; }
  const a = S[i], b = S[i + 1], k = f - i, da = Math.atan2(Math.sin(b[2] - a[2]), Math.cos(b[2] - a[2]));
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, a: a[2] + da * k, f: (k < 0.5 ? a : b)[3] || 0, t, end: -1 };
}
const infGhostDone = () => { const q = infGhostAt(); return !!q && q.end >= 0; };
function infGhostDist() { // hauteur atteinte par le fantôme à ce moment de son vol
  const S = infDefi && infDefi.g; if (!S || !S.length) return 0;
  const t = infGhostOwnT0 === null ? 0 : wt - infGhostOwnT0, n = Math.min(S.length - 1, Math.floor(t / GH_DT));
  let top = S[0][1]; for (let i = 0; i <= n; i++) if (S[i][1] < top) top = S[i][1];
  return Math.max(0, Math.round(S[0][1] - top));
}
// défi, à l'écran : une barre de course collée au bord gauche (en bas : le départ ; en haut : la plus grande hauteur des deux) ; juste à sa
// droite, la moitié droite de chaque vaisseau (le nôtre, et celui du fantôme en bleuté), posée sur la barre. Fantôme hors de la vue : une
// flèche (et 💀 s'il vient de s'écraser) au bord haut ou bas de l'écran ; à l'écran : 💀 à sa place quand il vient de s'écraser
let infGhostTopOn = false, infEndTop = 0; // (haut du tableau de fin : après notre mort, les repères du bas se posent au-dessus)
function infGhostHud() {
  const q = infGhostAt(); infGhostTopOn = false; if (!q || (state !== 'play' && state !== 'lost')) return; // (après notre mort, il continue)
  const now = performance.now(), dead = q.end >= 0, L2 = infLeft, x0 = L2 ? W - 5 : 5, cx = x0, side = L2 ? -1 : 1, y0 = safeTop + 56, y1 = bandTop - 186; if (y1 - y0 < 80) return; // (gaucher : barre à droite, moitiés gauches)
  const me = Math.max(0, infStartY - ship.y), gh = Math.max(0, infStartY - q.y), top = Math.max(infDefi.d || 0, infDist(), gh, 500) * 1.05;
  const yOf = h => y1 - (y1 - y0) * Math.min(1, h / top);
  ctx.save();
  ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); ctx.stroke();
  const half = (kind, y, side, alpha) => { // une moitié de vaisseau (side -1 : moitié gauche, +1 : moitié droite), sa ligne médiane en cx
    ctx.save(); ctx.beginPath(); ctx.rect(side < 0 ? cx - 30 : cx, y - 30, 30, 60); ctx.clip(); ctx.globalAlpha = alpha;
    drawShip(kind, cx, y, -Math.PI / 2, 1.5, 0, false); ctx.restore();
  };
  if (dead) { ctx.font = `14px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('💀', cx + side * 8, yOf(gh)); }
  else half(infDefi.k || shipKind, yOf(gh), side, 0.55);
  if (!ship.dead) half(shipKind, yOf(me), side, 1); // (les deux : moitié droite, sur la barre)
  // repère du fantôme : hors de la vue, au bord haut (sous la ligne du score) ou en bas, juste au-dessus des commandes — une flèche,
  // ou 💀 à sa place s'il vient de s'écraser, avec la distance ; à l'écran : 💀 à sa place, là où il s'est écrasé (5 s)
  const endB = state === 'lost' && infEndTop > 0, sx = ox + q.x * scale, sy = oy + q.y * scale, topE = safeTop + 58, bLim = endB ? infEndTop - 16 : Math.min(bandTop - 8, ctrl.y - 104), shY = oy + ship.y * scale, botE = endB ? bLim : Math.max(Math.min(shY + 34, bLim), Math.min(bLim, Math.max(shY + 24, (shY + bLim) / 2))); /* en bas : entre le vaisseau et les commandes (au-dessus du bouton pause) */
  const out = sy < topE || sy > (endB ? infEndTop - 6 : bandTop - 14), upA = sy < topE; // (sous le haut des commandes : on ne le voit plus, il compte comme hors de la vue)
  const ex = Math.max(36, Math.min(W - 36, sx)), ey = upA ? topE : botE, pul = 0.7 + 0.3 * Math.sin(now / 150);
  infGhostTopOn = out && upA && (!dead || q.end < 5); // (les messages du haut se décalent pour ne pas le cacher)
  if (out && (!dead || q.end < 5)) {
    ctx.fillStyle = `rgba(135,206,250,${pul})`;
    if (dead) { ctx.font = `20px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('💀', ex, ey); }
    else { ctx.beginPath(); if (upA) { ctx.moveTo(ex, ey - 9); ctx.lineTo(ex - 8, ey + 3); ctx.lineTo(ex + 8, ey + 3); } else { ctx.moveTo(ex, ey + 9); ctx.lineTo(ex - 8, ey - 3); ctx.lineTo(ex + 8, ey - 3); } ctx.closePath(); ctx.fill(); }
    ctx.font = `600 11px ${FONT}`; const dTxt = `${infFmt(Math.round(Math.abs(q.y - ship.y)))} m`;
    if (upA) { ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(dTxt, ex, ey + (dead ? 12 : 6)); }
    else { const right = ex < W - 80; ctx.textAlign = right ? 'left' : 'right'; ctx.textBaseline = 'middle'; ctx.fillText(dTxt, ex + (right ? 1 : -1) * (dead ? 14 : 12), ey); } // en bas : la distance à côté
  } else if (!out && dead && q.end < 5) {
    ctx.globalAlpha = Math.min(1, 5 - q.end); ctx.font = `${Math.round(20 + 8 * Math.min(1, q.end * 3))}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('💀', sx, sy); ctx.globalAlpha = 1;
  }
  const md = out ? infGhostMood(q) : null; // son émotion du moment : seulement à côté de sa flèche, en haut ou en bas de l'écran (hors de la vue)
  if (md) {
    const pop = md.age < 0.18 ? 0.6 + 0.4 * md.age / 0.18 + 0.25 * Math.sin(md.age / 0.18 * Math.PI) : 1, fade = md.age > 1.4 ? Math.max(0, 1 - (md.age - 1.4) / 0.4) : 1;
    let mx, my;
    if (upA) { mx = ex + 22; my = ey; }
    else { const right = ex < W - 80; mx = ex + (right ? -22 : 22); my = ey; } // (en bas, la distance est de l'autre côté)
    mx = Math.max(14, Math.min(W - 14, mx));
    ctx.globalAlpha = fade; ctx.font = `${Math.round(20 * pop)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(md.em, mx, my); ctx.globalAlpha = 1;
  }
  ctx.restore();
}
function infGhostDraw(u) { // le fantôme : son vaisseau, translucide, dans un halo bleuté
  const q = infGhostAt(); if (!q) return;
  const al = q.end < 0 ? 1 : Math.max(0, 1 - q.end / 1.2); if (al <= 0) return; // à la fin de son vol, il s'efface
  ctx.save(); ctx.globalAlpha = 0.5 * al; ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, 28 * u); g.addColorStop(0, 'rgba(120,190,255,0.5)'); g.addColorStop(1, 'rgba(120,190,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y, 28 * u, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  if (q.end < 0 && q.f > 0) { // sa flamme, comme la nôtre (poussée, propulsion Gamma ou surpuissance), un peu translucide
    const kd = infDefi.k || shipKind, o = jetOrigin(-Math.cos(q.a), -Math.sin(q.a), kd, q.x, q.y, q.a), rot = q.a + Math.PI, j = 0.88 + 0.2 * Math.random();
    ctx.save(); ctx.globalAlpha = 0.75; // (toujours bleutée, comme lui)
    if (q.f >= 20) infFlameDraw(o, rot, u * HULL_R * 15 * j, u * HULL_R * 2, GH_FLAME_PAL);
    else if (q.f >= 10) infFlameDraw(o, rot, u * HULL_R * 7 * j, u * HULL_R * 1.1, GH_FLAME_PAL);
    else { const f = q.f / 9, e = f * f * (3 - 2 * f); infFlameDraw(o, rot, u * HULL_R * 7 * e * j, u * HULL_R * 1.1 * (0.35 + 0.65 * e), GH_FLAME_PAL.map(([k, c, a], n) => [k, c, n ? a : a * (0.5 + 0.5 * e)])); }
    ctx.restore();
  }
  drawShip(infDefi.k || shipKind, q.x, q.y, q.a, u, 2 * (1 - 0.45 * al)); // (drawShip : transparence 1 - dim / 2)
}
const b64u = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = str => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
async function streamBytes(bytes, T) { const st = new Blob([bytes]).stream().pipeThrough(T); return new Uint8Array(await new Response(st).arrayBuffer()); }
async function infDefiPack() {
  const S = infGhost.s, sp = L.planets[0], g = [];
  let px = 0, py = 0, pa = 0; for (const [x, y, a, f] of S) { const ai = Math.round(a * 100); g.push(x - px, y - py, ai - pa, f || 0); px = x; py = y; pa = ai; } // écarts successifs (petits nombres) ; flamme
  const e = []; let pe = 0; for (const [i, c] of infGhost.e || []) { e.push(i - pe, c); pe = i; } // humeurs : écart d'échantillons, émotion
  const z = {}; for (let k = 2; k < infGenZ; k++) if (infLens[k]) z[k] = infLens[k];
  // graine de départ (celui qui reçoit refait les mêmes essais de planète éclairée), planète de départ, vaisseau, résultat, zones, fantôme
  const data = { v: 2, e, bh: 2, dn: !infDefi || infDefi.dn ? 1 : 0, cr: 2, crs: infCruPack(), seed: infSeedBase, sp: { type: sp.type, skin: sp.skin, pal: sp.pal, seed: sp.seed }, k: infGhost.k, d: infDist(), sc: Math.round(infScore), zn: infZone, cfg: { db: infDebit, inv: infInvert ? 1 : 0 }, z, g };
  const raw = new TextEncoder().encode(JSON.stringify(data));
  let pay = null; // Z + données compressées (ou J + données brutes), en base64, puis en glyphes extraterrestres signés comme la sauvegarde
  if (typeof CompressionStream === 'function') { try { pay = 'Z' + b64s(await streamBytes(raw, new CompressionStream('deflate-raw'))); } catch (e) {} }
  if (!pay) pay = 'J' + b64s(raw);
  return alienGlyphs(pay, '🏁');
}
const b64s = bytes => b64u(bytes).replace(/-/g, '+').replace(/_/g, '/');
function alienGlyphs(b, head) { // même habit que la sauvegarde : glyphes par groupes de 5, signature à la fin, 🛸 pour finir
  const h = fnv(b), chk = Array.from({ length: 6 }, (_, k) => B64[(h >>> (k * 5)) & 63]).join('');
  return head + ' ' + [...(b + chk)].map(c => alienOf[c]).join('').match(/.{1,5}/gu).join(' ') + ' 🛸';
}
async function infDefiDecode(txt) { // un message extraterrestre de défi (ou, pour les anciens, un code / un lien)
  const raw = [...String(txt || '')].filter(g => b64Of[g] !== undefined).map(g => b64Of[g]).join('');
  if (raw.length >= 10) {
    const b = raw.slice(0, -6), chk = raw.slice(-6), h = fnv(b);
    if (Array.from({ length: 6 }, (_, k) => B64[(h >>> (k * 5)) & 63]).join('') !== chk) throw new Error('message retouché');
    if (b[0] !== 'Z' && b[0] !== 'J') throw new Error('pas un défi');
    return infDefiUnpack((b[0] === 'Z' ? 'z' : 'j') + b.slice(1).replace(/\+/g, '-').replace(/\//g, '_'));
  }
  const c = infDefiFind(txt); if (!c) throw new Error('aucun défi');
  return infDefiUnpack(c);
}

async function infDefiUnpack(code) {
  let raw = unb64u(code.slice(1));
  if (code[0] === 'z') raw = await streamBytes(raw, new DecompressionStream('deflate-raw'));
  const d = JSON.parse(new TextDecoder().decode(raw)); if (!d || (d.v !== 1 && d.v !== 2) || !Array.isArray(d.g)) throw new Error('défi illisible');
  const n = d.v === 2 ? 4 : 3, S = []; let x = 0, y = 0, a = 0; for (let i = 0; i + n - 1 < d.g.length; i += n) { x += d.g[i]; y += d.g[i + 1]; a += d.g[i + 2]; S.push([x, y, a / 100, n === 4 ? d.g[i + 3] : 0]); } // (v1 : sans flamme ni humeurs)
  const E = []; let ei = 0; if (Array.isArray(d.e)) for (let i = 0; i + 1 < d.e.length; i += 2) { ei += d.e[i]; E.push([ei, d.e[i + 1]]); }
  d.g = S; d.e = E; return d;
}
function infToast(text, ms = 2200) {
  const t = document.createElement('div'); t.textContent = text;
  t.style.cssText = 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 120px);transform:translateX(-50%);background:rgba(20,22,30,.95);color:#fff;padding:10px 16px;border-radius:12px;font:600 14px ' + FONT + ';z-index:60;border:1px solid rgba(255,255,255,.15);pointer-events:none';
  document.body.append(t); setTimeout(() => t.remove(), ms);
}
function infShare() { // le défi se partage sous forme de code (une simple chaîne de texte), à coller dans « Défis » sur l'accueil
  if (!infShareCode) { infToast('Le défi se prépare…'); infDefiPack().then(c => { infShareCode = c; }); return; }
  infShareText(infShareCode);
}
function infShareText(code) {
  const manual = () => modal((box, close) => { // si la copie est refusée : le code, à copier à la main
    box.style.width = 'min(100%,340px)';
    const ta = el('textarea', { style: 'width:100%;height:90px;font-size:16px;touch-action:manipulation;background:#111;color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:10px;padding:8px' }); ta.value = code; ta.readOnly = true;
    box.append(el('h3', {}, 'Message du défi'), ta, el('button', { class: 'pri', onclick: close }, 'OK')); setTimeout(() => { ta.focus(); ta.select(); }, 50);
  });
  if (navigator.share) { navigator.share({ text: code }).catch(err => { if (err && err.name !== 'AbortError') copyCode(); }); return; }
  copyCode();
  function copyCode() { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(() => infToast('Message extraterrestre copié'), manual); else manual(); }
}
const infDefiFind = txt => // (un lien ou un message contenant le code marchent aussi)
  { const m = String(txt || '').match(/defi=([zj][A-Za-z0-9_-]{8,})/) || String(txt || '').match(/(?:^|[^A-Za-z0-9_-])([zj][A-Za-z0-9_-]{30,})(?![A-Za-z0-9_-])/); return m ? m[1] : null; }; // le code, dans un lien ou un message collé
// accueil › « Vers l'infini » › Défis : partager sa dernière partie (copier le message, ou le partage du téléphone) ; relever un défi collé
function infDefiModal() {
  let last = null; try { last = JSON.parse(localStorage.getItem('orbite-defi-derniere') || 'null'); } catch (e) {}
  modal((box, close) => {
    box.style.width = 'min(100%,340px)';
    const card = (...k) => el('div', { style: 'background:#1c1c20;border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:8px' }, ...k);
    const t = (x, st = '') => el('div', { style: 'font-size:13px;line-height:1.4;' + st }, x);
    const share = last ? card(t('Ma dernière partie', 'font-weight:700'), t(`${last.zn ? `Zone ${last.zn} · ` : ''}${infFmt(last.d)} m · ${infFmt(last.sc)} pts`, 'color:rgba(255,255,255,.7)'),
      el('div', { style: 'display:flex;flex-direction:column;gap:8px' }, /* (l'un sous l'autre : les intitulés tiennent sur une ligne) */
        el('button', { class: 'pri', onclick: () => { if (navigator.share) navigator.share({ text: last.c }).catch(() => {}); else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(last.c).then(() => infToast('Message extraterrestre copié'), () => showCode(last.c)); else showCode(last.c); } }, 'Défier un ami'),
        el('button', { onclick: async () => { try { const d = await infDefiDecode(last.c); close(); infStart(d); } catch (e) { infToast('Ce défi est illisible'); } } }, 'Se défier soi-même')))
      : card(t('Ma dernière partie', 'font-weight:700'), t('Joue une partie de « Vers l’infini » : tu pourras ensuite la partager en défi.', 'color:rgba(255,255,255,.6)'));
    const ta = el('textarea', { placeholder: 'Colle ici le message extraterrestre du défi…', style: 'width:100%;height:76px;font-size:16px;touch-action:manipulation;background:#111;color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:10px;padding:8px;resize:none' });
    const go = el('button', { class: 'pri', onclick: async () => {
      try { const d = await infDefiDecode(ta.value); close(); infToast(`Défi : ${d.zn ? `zone ${d.zn} · ` : ''}${infFmt(d.d)} m · ${infFmt(d.sc)} pts`); infStart(d); } catch (e) { const kd = codeKind(ta.value); infToast(kd && kd !== 'defi' ? CODE_WHERE[kd] : '📡 Signal brouillé : ce n’est pas un défi (ou il a été retouché)', kd && kd !== 'defi' ? 4000 : 2200); }
    } }, 'Relever le défi');
    const showCode = msg => { ta.value = msg; ta.focus(); ta.select(); infToast('Copie impossible : sélectionne le texte'); };
    box.append(el('h3', {}, 'Défis'), share, card(t('Relever un défi', 'font-weight:700'), ta, go), el('button', { onclick: close }, 'Fermer'));
  });
}
async function infDefiOpen() { // ouverture d'un lien de défi
  const m = location.hash.match(/^#defi=([zj][A-Za-z0-9_-]+)$/); if (!m) return;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  let d; try { d = await infDefiUnpack(m[1]); } catch (e) { infToast('Ce lien de défi est illisible'); return; }
  modal((box, close) => {
    box.style.width = 'min(100%,320px)';
    box.append(el('h3', {}, 'Défi reçu !'),
      el('p', { style: 'margin:0;font-size:15px;line-height:1.45' }, `Vers l'infini : ${d.zn ? `zone ${d.zn} · ` : ''}${infFmt(d.d)} m · ${infFmt(d.sc)} pts.`),
      el('p', { style: 'margin:0;font-size:13px;line-height:1.45;color:rgba(255,255,255,.65)' }, 'Même parcours, et son fantôme pour faire la course.'),
      el('div', { class: 'row' }, el('button', { onclick: close }, 'Plus tard'), el('button', { class: 'pri', onclick: () => { close(); infStart(d); } }, 'Relever le défi')));
  });
}
setTimeout(infDefiOpen, 600);
window.addEventListener('hashchange', infDefiOpen); // (lien ouvert alors que l'appli est déjà lancée)

// ===== Tutoriel du mode « Vers l'infini » (bouton Tutoriel de sa carte, sur l'accueil) =====
// 4 pages, pour un joueur qui découvre : une image simple du jeu (tuto-f*.jpg) et deux phrases courtes
const INF_TUTO = [
  { t: 'Monte !', img: 1, p: ['Monte le plus haut possible.', 'Chaque zone passée remplit ton gaz.'] },
  { t: 'Ne touche rien', img: 2, p: ['Toucher un astre, c’est perdu.', 'Le frôler rapporte des points.'] },
  { t: 'Gamma', img: 3, p: ['Près d’une étoile, la jauge <b>Gamma</b> se remplit.', 'Le bouton <b>Gamma</b> te propulse, sans gaz.'] },
  { t: 'Boucliers', img: 4, p: ['Jauge Gamma pleine : un <b>bouclier</b>, trois au plus.', 'Il te sauve d’un choc.'] },
];
function infTutorial(page = 0) {
  const mc = modeColors().inf;
  tutoDeck({ pages: INF_TUTO, start: page, img: T => `tuto-f${T.img}.jpg`, col: mc.col, border: `rgba(${mc.rgb},.45)`, head: 'Vers l’infini',
    back: '‹ Accueil', onClose: () => { screen = 'home'; }, onLast: () => tutoMark('orbite-tutoinf-lu'), onEnd: () => infStart() }); // lu jusqu'au bout
}

// ===== Trous noirs =====
// À partir de la zone 2 (tirage à part, sans toucher au hasard du reste du monde ; en défi, seulement si le défi a été lancé avec
// cette version) : les étoiles générées (avec leurs zones, leur recharge du Gamma…) peuvent se déplacer en ligne droite ; deux qui se
// croisent tournent l'une autour de l'autre, fusionnent et s'effondrent en trou noir (mécanique déjà présente). Parfois, deux étoiles
// de la zone sont lancées l'une vers l'autre quand le vaisseau approche, pour se croiser devant lui ou tout près ; parfois le trou noir
// est déjà formé. Sa lentille (là où le fond se déforme) est un piège : on y est englué et tiré vers lui, de plus en plus fort, en se
// désagrégeant, jusqu'à y tomber si on ne s'en extirpe pas (le gaz à fond, et souvent Gamma). S'en sortir donne la 4ᵉ dimension :
// à la prochaine mort, le temps remonte de 5 s, une seule fois.
let infCross = [], infBhLast = -1, infTrap = null, infTime4D = false, infHist = [], infHistT = 0, infRewind = null, infBadgeT = -1e9;
const INF_LENS = 6.5, INF_REWIND = 5;
const INF_STAR_MOVE = 0.4, INF_CROSS = 0.35, INF_BH_PRE = 0.1, INF_BH_EVERY = 3; // …et au moins un trou noir (ou croisement) toutes les 3 zones // par étoile : se déplace ; par zone : croisement devant le pilote ; trou noir déjà formé
function infStarMotion(Lx, z, p0) { // (z = 1 : la zone 2 affichée, la première après celle du départ)
  if (z < 1 || (infDefi && infDefi.bh !== 2)) return;
  const rnd = mulberry32((infSeed * 53 + z * 15485863 + 4421) | 0), P = Lx.planets;
  const free = []; for (let i = p0; i < P.length; i++) if (P[i].star && !P[i].orbit) free.push(i);
  if (!free.length) return;
  const force = z - infBhLast >= INF_BH_EVERY, rPre = rnd(), rPick = rnd(), rCross = rnd(); // 4 zones sans rien : la 5ᵉ en aura un
  // trou noir déjà formé
  let pre = -1;
  const mid = free.filter(i => P[i].x > 200 && P[i].x < WORLD_W - 200), pool = mid.length ? mid : free; // (plutôt vers le milieu : sur le chemin)
  const doPre = () => { pre = pool[Math.floor(rPick * pool.length)]; P[pre].bhPre = true; delete P[pre].drift; };
  if (rPre < INF_BH_PRE) doPre();
  // croisement devant le pilote : les deux étoiles libres les plus proches l'une de l'autre (pas trop loin)
  let pair = null;
  if (rCross < INF_CROSS || (force && pre < 0)) {
    let best = 4000; // avec une étoile de cette zone, ou de la précédente
    const used = new Set(infCross.flatMap(c => [c.a, c.b]));
    for (const i of free) for (let j = 0; j < P.length; j++) if (j !== i && i !== pre && j !== pre && P[j].star && !P[j].orbit && !P[j].bhPre && !used.has(j) && !used.has(i)) {
      const d = hyp(P[i].x - P[j].x, P[i].y - P[j].y); if (d < best) { best = d; pair = [i, j]; } }
    if (pair) { for (const k of pair) delete P[k].drift; infCross.push({ a: pair[0], b: pair[1], f: 0.45 + 0.55 * rnd(), on: false }); }
  }
  if (force && pre < 0 && !pair) doPre(); // pas de paire possible : le trou noir est déjà là
  if (pre >= 0 || pair) infBhLast = z;
  // les autres : un déplacement en ligne droite, au hasard
  for (const i of free) {
    if (i === pre || (pair && pair.includes(i))) continue;
    if (P[i].drift || rnd() >= INF_STAR_MOVE) continue;
    const a = rnd() * Math.PI * 2, v = 6 + 16 * rnd();
    P[i].drift = { vx: Math.cos(a) * v, vy: Math.sin(a) * v };
    const sy = infSys.find(q => hyp(q.x - P[i].x, q.y - P[i].y) < 1); if (sy) sy.drift = true;
  }
}
function infBhTick() {
  const D = L._dyn;
  // croisement : quand le vaisseau approche, les deux étoiles sont lancées l'une vers l'autre pour se rencontrer devant lui (ou tout près)
  for (const c of infCross) {
    if (c.on || !launched || !B || !B[c.a] || !B[c.b] || B[c.a].gone || B[c.b].gone || B[c.a].bh || B[c.b].bh) continue;
    const A = B[c.a], Bb = B[c.b], my = (A.y + Bb.y) / 2, ahead = ship.y - my;
    if (ahead > 12000 || ahead < 300) continue;
    const dx = Bb.x - A.x, dy = Bb.y - A.y, d = hyp(dx, dy) || 1, gap = Math.max(0, d - (A.r + Bb.r) * 1.5), ux = dx / d, uy = dy / d;
    const t = ahead / Math.max(150, -ship.vy) * c.f; // le temps que le vaisseau arrive (un peu avant, ou pile)
    if (gap / 2 / t < 90 && ahead > 1500) continue; // pas encore : elles partent quand leur vitesse suffit (90 m/s au plus) pour se croiser à temps
    c.on = true;
    const v = Math.min(220, Math.max(10, gap / 2 / Math.max(1, t)));
    const sa = freeBody(c.a), sb = freeBody(c.b); sa.vx = ux * v; sa.vy = uy * v; sb.vx = -ux * v; sb.vy = -uy * v;
  }
  // mémoire des dernières secondes (seulement quand on a la 4ᵉ dimension) : de quoi remonter le temps
  if ((infTime4D || infG4 >= 0.5) && (infHistT += DT) >= 0.1 - 1e-6) { // (on garde les 5 dernières secondes dès que la jauge 4D approche du plein) // une image toutes les 0,1 s (le monde entier toutes les 0,2 s)
    infHistT = 0;
    const lastH = infHist[infHist.length - 1], full = !lastH || !lastH.full;
    let dyn = lastH ? lastH.dyn : null, rh = lastH ? lastH.rh : null, bg = lastH ? lastH.bg : null;
    if (full) { try { dyn = D ? structuredClone(D) : null; rh = structuredClone(ringHoles); bg = structuredClone(beltGone); } catch (e) {} }
    infHist.push({ bc: beltClk, g: infRwGame(), full, np: L.planets.length, sc: infRwSnap(), rh, bg, wt, ship: { x: ship.x, y: ship.y, vx: ship.vx, vy: ship.vy, ang: ship.ang }, fuel, gamma, gammaUsed, sh: infShield, shc: infShieldC, over: infOver, el: elapsed, dyn, cross: infCross.map(c => c.on), gs: infGhost ? infGhost.s.length : 0, ge: infGhost ? infGhost.e.length : 0 });
    while (infHist.length > INF_REWIND / 0.1 + 1) infHist.shift();
  }
  // lentille d'un trou noir : la glu
  if (!D || !D.bh || !B || infRage) { infTrap = null; return; } // (en surpuissance, rien ne le retient)
  let H = null, best = 1e9;
  for (const b of B) if (b && b.bh && !b.gone) { const d = hyp(ship.x - b.x, ship.y - b.y); if (d < b.r * INF_LENS && d < best) { best = d; H = b; } }
  if (!H) {
    if (infTrap) { // sorti de la lentille !
      const esc = infTrap.t > 0.15; infTrap = null;
      if (esc) iZ('bh'); if (esc && !infTime4D) { iZ('g4'); infTime4D = true; if (infG4 < 0.5) { infHist = []; infHistT = 0; } infG4 = 1; infBadgeT = performance.now(); infMood('🤯');
        flashes.push({ x: ship.x, y: ship.y, r: 160, t0: performance.now(), rgb: '205,225,255', dur: 900, ring: true }); }
    }
    return;
  }
  if (!infTrap || infTrap.i !== H.i) infTrap = { i: H.i, t: 0 };
  const T = infTrap; T.t += DT;
  const dx = H.x - ship.x, dy = H.y - ship.y, d = Math.max(1, hyp(dx, dy)), ux = dx / d, uy = dy / d;
  // sa vraie gravité est remplacée par la glu : une traction qui grandit, et un freinage qui retient tout mouvement
  const [gx, gy] = shipGravity([H], ship.x, ship.y);
  const pull = 7 + 15 * T.t, c = 1.8;
  ship.vx += (-gx + ux * pull) * DT; ship.vy += (-gy + uy * pull) * DT;
  const k = Math.max(0, 1 - c * DT), rvx = ship.vx - H.vx, rvy = ship.vy - H.vy;
  ship.vx = H.vx + rvx * k; ship.vy = H.vy + rvy * k;
  // il se désagrège tout doucement : des éclats du vaisseau filent vers le trou noir
  const e = Math.min(1, T.t / 6), n = Math.floor((6 + 60 * e) * DT + Math.random());
  for (let q = 0; q < n; q++) { const a = Math.random() * Math.PI * 2, r = HULL_R * Math.random();
    particles.push({ x: ship.x + Math.cos(a) * r, y: ship.y + Math.sin(a) * r, vx: ship.vx + ux * (30 + 60 * Math.random()) - uy * (20 + 40 * Math.random()), vy: ship.vy + uy * (30 + 60 * Math.random()) + ux * (20 + 40 * Math.random()), life: 0.8 + Math.random() * 0.8, max: 1.6, rgb: Math.random() < 0.5 ? '200,215,255' : '150,190,255', sz: 0.7 }); }
  banner('Piégé par le trou noir !', 'stab');
}
// mort avec la 4ᵉ dimension (une fois) : la mort a bien lieu (1 s, le monde continue), puis le temps remonte, lentement, plus vite,
// puis de nouveau lentement : les débris se rassemblent, l'épave redevient vaisseau, et on recule jusqu'à 5 s avant la mort.
const INF_RW_WAIT = 1.8, INF_RW_DUR = 9; // (mort au ralenti, puis le retour, encore plus lent)
const infRwSlow = () => Math.max(0.03, Math.pow(Math.max(0, 1 - infRewind.t / INF_RW_WAIT), 1.6)); // le temps ralentit jusqu'à presque s'arrêter
function infRewindArm() { // appelé par lose() : vrai si le temps va remonter (pas de fin de partie)
  if (!infTime4D || infRewind || infHist.length < 4 || state !== 'play') return false;
  infTime4D = false; infG4 = 0; infTrap = null; iZ('rw');
  infRewind = { ph: 'death', t: 0, frames: [], dynT: -1, dyn: null };
  return true;
}
function infRwGrab(R) { // une image de la mort : de quoi la rejouer à l'envers
  if (R.dynT < 0 || R.t - R.dynT >= 0.1) { R.dynT = R.t; try { R.dyn = L._dyn ? structuredClone(L._dyn) : null; } catch (e) {} }
  let suck = null; try { suck = ship.suck ? structuredClone(ship.suck) : null; } catch (e) {}
  let rh = null, bg = null; try { rh = structuredClone(ringHoles); bg = structuredClone(beltGone); } catch (e) {}
  if (R.t - (R.grabT ?? -1) < 1 / 40) return; R.grabT = R.t; // (40 images par seconde au plus)
  R.frames.push({ bc: beltClk, np: L.planets.length, rh, bg, wt, dyn: R.dyn, sc: infRwSnap(), ship: { x: ship.x, y: ship.y, ang: ship.ang, dead: ship.dead }, suck });
}
// toute la scène autour : particules (gaz, poussières, matière arrachée par un trou noir ou une étoile…), épaves, gerbes,
// cailloux arrachés, gouttes de magma, grains autour des étoiles — chacun sa place, sa vitesse et sa vie, pour tout rejouer à l'envers
const INF_RW_F = { p: ['x', 'y', 'vx', 'vy', 'life', 'sl', 'wait', 'age'], w: ['x', 'y', 'vx', 'vy', 'ang'], s: ['x', 'y', 'vx', 'vy', 'life', 'age'], fr: ['x', 'y', 'vx', 'vy', 'a'], bb: ['x', 'y', 'vx', 'vy', 'heat'], d: ['a', 'rho', 'life'] };
const infRwArr = () => ({ p: particles, w: wrecks, s: sparks, fr: flyRocks, bb: bigBlobs, d: infDust });
function infRwSnap() {
  const A = infRwArr(), o = { tc: tideCount };
  for (const k in INF_RW_F) { const F = INF_RW_F[k], arr = A[k], n = arr.length, buf = new Float64Array(n * F.length);
    for (let i = 0; i < n; i++) { const q = arr[i]; for (let j = 0; j < F.length; j++) { const v = q[F[j]]; buf[i * F.length + j] = v === undefined ? NaN : v; } }
    o[k] = { r: arr.slice(), b: buf }; }
  return o;
}
function infRwApply(o, dt, keepV) { // remet la scène telle qu'elle était (dt : prolongée de dt secondes ; keepV : elle repart)
  const out = {};
  for (const k in INF_RW_F) { const F = INF_RW_F[k], S = o[k]; if (!S) continue;
    for (let i = 0; i < S.r.length; i++) { const q = S.r[i];
      for (let j = 0; j < F.length; j++) { const v = S.b[i * F.length + j]; if (Number.isNaN(v)) delete q[F[j]]; else q[F[j]] = v; }
      if (dt && q.vx !== undefined) { q.x += q.vx * dt; q.y += q.vy * dt; }
      if (!keepV && q.vx !== undefined) { q.vx = 0; q.vy = 0; }
      q.dead = false;
    }
    out[k] = S.r.slice(); }
  particles = out.p; wrecks = out.w; sparks = out.s; flyRocks = out.fr; bigBlobs = out.bb; infDust = out.d; tideCount = o.tc;
}
// le monde d'un instant passé : les morceaux nés après (astre fendu, étoile coupée en deux) n'existaient pas encore
function infRwDyn(dyn, np) {
  L._dyn = dyn;
  if (np !== undefined) for (let i = np; i < L.planets.length; i++) if (L.planets[i].frag) dyn.gone[i] = true;
  bodyRGB = [];
}
function infRwGame() { // l'état de la partie à cet instant (score, distance, zone, frôlements, bulles traversées…)
  return { cr: infCru.map(c => ({ ...c })), cz: JSON.stringify(Object.fromEntries(Object.entries(infCruZ).map(([z, a]) => [z, a.map(e => e.done)]))), las: infLasers.map(l => ({ ...l, cutB: (l.cutB || []).slice() })), burn: [...infBurn].map(([i, b]) => [i, { ...b }]), sky: { cv: skyCv, l: skyLight, r: skyRand, sd: skySeed, k: infSkyK }, sc: infScore, iz: { ...infZc }, top: infTopY, z: infZone, n: infN, frags: new Set(infStarFrags), graze: new Map(infGraze), nog: new Set(infNoGraze), ch: infChargeDone, sb: infShieldBelt, rock: { ...infRockAcc } };
}
function infRwGameSet(g, full) {
  if (!g) return;
  if (g.iz) infZc = { ...g.iz, rw: infZc.rw }; infScore = g.sc; infTopY = g.top; infZone = g.z;
  if (g.cr) { infCru = g.cr.map(c => ({ ...c })); infLasers = g.las.map(l => ({ ...l, cutB: (l.cutB || []).slice() })); infCruSetBurn(g.burn); // croiseurs, lasers, planètes consumées : comme à cet instant
    if (full) { const cz = JSON.parse(g.cz); for (const z in infCruZ) infCruZ[z].forEach((e, k) => { e.done = cz[z] ? !!cz[z][k] : false; e.wait = 0; });
      for (const key of [...infCruLog.keys()]) { const [z, k] = key.split(':').map(Number); if (!(infCruZ[z] && infCruZ[z][k] && infCruZ[z][k].done)) infCruLog.delete(key); } } } // (le défi ne garde que les croiseurs vraiment apparus)
  if (g.sky && skyCv !== g.sky.cv) { infSkyPrev = skyCv; infSkyK = g.sky.k; skyCv = g.sky.cv; skyLight = g.sky.l; skyRand = g.sky.r; skySeed = g.sky.sd; infSkyT = performance.now(); } // le fond de cette zone-là, en fondu
  if (!full) return;
  infN = g.n; infStarFrags = new Set(g.frags); infGraze = new Map(g.graze); infNoGraze = new Set(g.nog); infChargeDone = g.ch; infShieldBelt = g.sb; infRockAcc = { ...g.rock };
  infTrail = []; infWarp = null; infAspire = -1; infSide = { l: { t0: null, cd: -1e9 }, r: { t0: null, cd: -1e9 } };
}
function infRwPaint() { // les astres que l'on retrouve en reculant : leur dessin (effacé quand ils étaient sortis de l'écran par le bas)
  B.forEach((b, i) => { if (b && !b.gone && !textures[i] && infNear(i)) infPaint(i); });
}
function infRwFx() { // lueurs et éclairs du moment : ils n'ont plus de sens après un saut dans le temps
  flashes = []; shocks = []; contactGlow = {}; touchT = {}; impactPush = []; infCruFx = []; cruMeltReset(); infWreckAdd = []; infPCr = [];
}
function infRewindStep(fdt) {
  const R = infRewind; if (!R) return;
  R.t += fdt; stateT = 0; touches.clear(); // (pas d'écran de fin pendant ce temps)
  if (R.ph === 'death') { // la mort, et ses conséquences, pendant 1 s
    infRwGrab(R);
    if (R.t < INF_RW_WAIT) return;
    R.ph = 'back'; R.t = 0; infRwFx();
    const H = infHist.slice().reverse();
    const w1 = wt; // chaque image à sa place dans le temps (à l'envers) : 1 s de mort, puis les 5 s d'avant
    const w0 = R.frames.length ? R.frames[0].wt : w1, K = 2.5; // (la mort, étirée : on voit les dégâts se résorber)
    R.seq = R.frames.slice().reverse().map(f => ({ d: f, tau: (w1 - f.wt) * K })).concat(H.map(h => ({ h, tau: (w1 - w0) * K + (w0 - h.wt) })));
    for (let q = 1; q < R.seq.length; q++) R.seq[q].tau = Math.max(R.seq[q].tau, R.seq[q - 1].tau + 1e-6);
    return;
  }
  // le temps remonte : lent, rapide, lent
  const e = Math.min(1, R.t / INF_RW_DUR), u = 0.5 - 0.5 * Math.cos(Math.PI * e), n = R.seq.length, tau = u * R.seq[n - 1].tau;
  let i = 0; while (i < n - 2 && R.seq[i + 1].tau <= tau) i++;
  const A = R.seq[i], Bq = R.seq[Math.min(n - 1, i + 1)], k = Math.max(0, Math.min(1, (tau - A.tau) / Math.max(1e-6, Bq.tau - A.tau)));
  if (A.d) {
    const F = A.d;
    infRwApply(F.sc, 0, false);
    wt = F.wt; beltClk = F.bc; if (F.dyn) infRwDyn(F.dyn, F.np); if (F.rh) ringHoles = F.rh; if (F.bg) beltGone = F.bg;
    Object.assign(ship, F.ship); ship.suck = F.suck; ship.vx = ship.vy = 0;
  } else {
    if (!R.clean) { R.clean = true; ship.dead = false; ship.suck = null; ship.landed = null; }
    const a = A.h, b = Bq.h || a; // (a : la plus récente des deux images, b : la plus ancienne)
    wt = a.wt + (b.wt - a.wt) * k;
    const T = a.wt - b.wt, u = T > 0 ? (wt - b.wt) / T : 0, u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2; // trajet lissé (vitesses comprises)
    ship.x = h00 * b.ship.x + h10 * T * b.ship.vx + h01 * a.ship.x + h11 * T * a.ship.vx; ship.y = h00 * b.ship.y + h10 * T * b.ship.vy + h01 * a.ship.y + h11 * T * a.ship.vy;
    ship.ang = b.ship.ang + Math.atan2(Math.sin(a.ship.ang - b.ship.ang), Math.cos(a.ship.ang - b.ship.ang)) * u; ship.vx = ship.vy = 0;
    infRwGameSet(b.g, false); // le score et la distance redescendent aussi
    beltClk = a.bc + (b.bc - a.bc) * k; // les ceintures tournent à l'envers
    if (b.dyn) infRwDyn(b.dyn, b.np); if (b.rh) ringHoles = b.rh; if (b.bg) beltGone = b.bg; // le monde de l'image la plus ancienne, prolongé jusqu'à cet instant (mouvement continu)
    if (b.sc) infRwApply(b.sc, wt - b.wt, false); // toute la scène, prolongée jusqu'à cet instant
    fuel = a.fuel; gamma = a.gamma;
    if (Math.random() < 0.6) particles.push({ x: ship.x + (Math.random() - 0.5) * 20, y: ship.y + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, life: 0.6, max: 0.6, rgb: '205,225,255', sz: 0.8 });
  }
  invalidate(L); B = snapshot(L, wt); infRwPaint();
  if (e > 0.8 && !infPortal) { const h0 = infHist[0]; infPortal = { x: h0.ship.x, y: h0.ship.y, t0: performance.now() }; } // le portail de sortie s'ouvre
  if (e < 1) return;
  // on y est : tout reprend 5 s plus tôt
  const h = infHist[0]; infRewind = null;
  wt = h.wt; beltClk = h.bc; Object.assign(ship, h.ship); ship.landed = null; ship.dead = false; ship.suck = null;
  fuel = h.fuel; gamma = h.gamma; gammaUsed = h.gammaUsed; infShield = h.sh; infShieldC = h.shc; infOver = h.over; elapsed = h.el; infRage = null;
  try { if (h.dyn) infRwDyn(structuredClone(h.dyn), h.np); if (h.rh) ringHoles = structuredClone(h.rh); if (h.bg) beltGone = structuredClone(h.bg); } catch (err) { if (h.dyn) infRwDyn(h.dyn, h.np); }
  infRwFx(); infRwGameSet(h.g, true);
  if (h.cross) infCross.forEach((c, q) => { if (q < h.cross.length) c.on = h.cross[q]; });
  if (infGhost) { infGhost.s.length = Math.min(infGhost.s.length, h.gs); infGhost.e.length = Math.min(infGhost.e.length, h.ge); }
  invalidate(L); B = snapshot(L, wt); infRwPaint();
  if (h.sc) infRwApply(h.sc, 0, true); infHist = []; infTrap = null; // la scène repart telle qu'elle était
  state = 'play'; stateT = 0; msg = ''; touches.clear();
  infCamY = null; view = { z: 1, px: 0, py: 0 }; pinch = null; gamePtrs.clear(); endPan = null; endTap = null; // la vue est calée sur le vaisseau
  if (!infPortal) infPortal = { x: ship.x, y: ship.y, t0: performance.now() - 700 };
  infPortal.x = ship.x; infPortal.y = ship.y; infPortal.tr = performance.now(); infPortal.tc = performance.now() + 500; // il en sort, puis le portail se referme
  banner('Retour 5 s en arrière', 'gamma');
}
function infRewindDraw() {} // (pas de titre à l'écran pendant que le temps remonte : la pastille 4D suffit)
// à la fin du retour, un mini portail trou noir s'ouvre là où le vaisseau va reprendre (vortex) ; il en ressort, puis le portail
// se referme (sa petite lentille n'agit sur rien)
let infPortal = null;
const INF_PORTAL_R = 20;
function infPortalK() {
  if (!infPortal) return 0;
  const now = performance.now(), o = Math.min(1, (now - infPortal.t0) / 700), c = infPortal.tc == null ? 1 : 1 - (now - infPortal.tc) / 1300;
  if (c <= 0) { infPortal = null; return 0; }
  const e = o * c; return e * e * (3 - 2 * e);
}
function infPortalLens() { const k = infPortalK(); if (!k) return []; return [{ x: ox + infPortal.x * scale, y: oy + infPortal.y * scale, rs: INF_PORTAL_R * k * scale * 1.15, re: INF_PORTAL_R * k * scale * 6.5 }]; }
function infPortalDraw() { // (coordonnées du monde) : un trou noir comme les autres, en petit, et des ondes de choc
  const k = infPortalK(); if (!k) return;
  const x = infPortal.x, y = infPortal.y, r = INF_PORTAL_R * k, now = performance.now();
  const waves = [infPortal.t0, infPortal.t0 + 380, infPortal.t0 + 760].concat(infPortal.tr ? [infPortal.tr, infPortal.tr + 300] : []);
  ctx.save();
  for (const w0 of waves) { // onde de choc : un anneau doux qui s'élargit et s'efface
    const e = (now - w0) / 1000; if (e < 0 || e > 1.1) continue;
    const u = e / 1.1, R = INF_PORTAL_R * (1.3 + 9 * (1 - (1 - u) * (1 - u))), th = INF_PORTAL_R * (0.5 + 1.4 * u), al = 0.32 * (1 - u) * (1 - u);
    const g = ctx.createRadialGradient(x, y, Math.max(0, R - th), x, y, R + th);
    g.addColorStop(0, 'rgba(220,232,255,0)'); g.addColorStop(0.5, `rgba(220,232,255,${al})`); g.addColorStop(1, 'rgba(220,232,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R + th, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = Math.min(1, k * 1.5);
  drawBlackHole({ x, y, r: Math.max(0.5, r) });
  ctx.restore();
}
// le badge, sous le mot « Gravité » ; et le voile de la glu quand on est piégé
function infBhHud() { infG4Hud(); infBadgeDraw(); }
function infBadgeDraw() { // la pastille 4D, sous « Gravité » : elle apparaît quand la 4D est prête et brille pendant que le temps remonte
  const now = performance.now(), rw = infRewind && !infTime4D; if (!infTime4D && !rw) return;
  const x = W - 20, y = bandTop + 8, pop = Math.min(1, (now - infBadgeT) / 400), r = 14 * (pop < 1 ? 0.6 + 0.6 * Math.sin(pop * Math.PI / 2) : 1) * (rw ? 1.15 + 0.15 * Math.sin(now / 120) : 1);
  const gl = ctx.createRadialGradient(x, y, 2, x, y, r * 1.9); gl.addColorStop(0, 'rgba(190,150,255,.55)'); gl.addColorStop(1, 'rgba(190,150,255,0)');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a1650'; ctx.strokeStyle = '#c9a8ff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(220,200,255,.8)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, r + 3, -now / (rw ? 90 : -500), -now / (rw ? 90 : -500) + 4); ctx.stroke(); // anneau qui tourne (à l'envers quand le temps remonte)
  ctx.fillStyle = '#f0e6ff'; ctx.font = `800 ${Math.round(11 * r / 14)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('4D', x, y + 0.5);
}

// ===== Croiseurs (« Vers l'infini ») =====
// Au moins une fois par zone, dès la zone 2, 1 ou 2 vaisseaux colossaux sortent de la vitesse lumière, n'importe où sur la carte (position et
// orientation au hasard). Ils sont en pixels, comme le vaisseau du joueur, sans boucliers : un choc protégé (bouclier du joueur)
// les détruit (il coûte ce bouclier) ; la surpuissance les traverse et les détruit. Sans protection, s'y écraser tue. L'environnement les détruit aussi
// (astre, étoile, trou noir, ceinture : sortie de vitesse lumière ratée = vaisseau coupé). Détruits, ils éclatent comme le vaisseau
// du joueur (des morceaux restent) et libèrent un gaz violet foncé : le traverser remplit un peu la jauge 4D (selon leur taille).
// Alignés sur une planète ou une lune, ils peuvent la frapper d'un bref laser : elle se consume lentement jusqu'à une texture morte
// (le laser peut toucher le joueur). Tirage à part : le reste du monde ne change pas ; en défi, seulement si le défi le prévoit.
const CRU_JUMP = 0.55, CRU_LEAVE = 1.1, CRU_GW = 112; // durées de l'arrivée (sortie de vitesse lumière) et du départ (s) ; cases du dessin dans la longueur
const CRU_MODELS = [ // u : 0 (arrière) → 1 (nez) ; v : -1 → 1 (flancs) ; wr : largeur / longueur
  { n: 'destroyer', wr: 0.42, in: (u, v) => Math.abs(v) <= 1 - u * 0.97 && !(u < 0.05 && Math.abs(v) > 0.8), tower: [0.08, 0.26, 0.2], eng: 3 },
  { n: 'croiseur', wr: 0.2, in: (u, v) => { const a = Math.abs(v); return a <= (u > 0.8 ? 0.55 * (1 - (u - 0.8) / 0.2 * 0.85) : 0.55) || (a >= 0.68 && u > 0.04 && u < 0.46) || (a < 0.2 && u > 0.2 && u < 0.6); }, tower: [0.3, 0.44, 0.16], eng: 4 },
  { n: 'lance', wr: 0.42, in: (u, v) => { const a = Math.abs(v); // un bloc rectangulaire à l'arrière, épaulé en biseau, d'où jaillit une longue proue en triangle ; ailerons à l'arrière
      return (u < 0.4 && a <= 0.78) || (u >= 0.4 && u < 0.5 && a <= 0.78 - (u - 0.4) * 2.8) || (u >= 0.4 && a <= 0.42 * (1 - (u - 0.4) / 0.6)) || (u < 0.24 && a > 0.78 && a <= 1 - u * 0.9); }, tower: [0.14, 0.3, 0.16], eng: 3 },
  // (ajoutés à la suite : les défis déjà partagés gardent leurs modèles)
  { n: 'vaisseau-mère', wr: 0.62, gw: 84, in: (u, v) => { const x = (u - 0.5) / 0.5, d = x * x + v * v; return d <= 1 && !(u > 0.86 && Math.abs(v) < 0.1) && !(u < 0.1 && Math.abs(v) < 0.14); }, tower: [0.38, 0.62, 0.26], eng: 4 }, // disque géant
  { n: 'station à anneau', wr: 0.56, in: (u, v) => { const a = Math.abs(v), d = Math.hypot((u - 0.5) / 0.28, v); return (a < 0.09 && u > 0.02) || (d <= 1 && d >= 0.8) || (Math.abs(u - 0.5) < 0.016 && a < 0.9) || (u < 0.17 && a < 0.34) || (u > 0.84 && a < 0.2 * (1 - (u - 0.84) * 4)) || (u > 0.44 && u < 0.56 && a < 0.2); }, tower: [0.46, 0.54, 0.16], eng: 3 }, // épine dorsale et roue habitée
  { n: 'marteau', wr: 0.5, in: (u, v) => { const a = Math.abs(v); return (u < 0.3 && a < 0.36 + u * 0.5) || (u >= 0.28 && u < 0.76 && a < 0.2) || (u >= 0.72 && a <= 1 - Math.abs(u - 0.84) * 3.4) || (u > 0.4 && u < 0.5 && a < 0.42); }, tower: [0.8, 0.9, 0.2], eng: 4 }, // proue en tête de marteau
  { n: 'croissant', wr: 0.95, gw: 74, in: (u, v) => Math.hypot((u - 0.47) / 0.47, v) <= 1 && Math.hypot((u - 0.92) / 0.56, v / 0.78) > 1, tower: [0.1, 0.26, 0.14], eng: 5 }, // deux cornes tournées vers l'avant
  { n: 'cargo', wr: 0.36, in: (u, v) => { const a = Math.abs(v); return (a < 0.15 && u < 0.92) || (u > 0.15 && u < 0.77 && a <= 0.95 && (u * 13) % 1 > 0.13) || (u > 0.79 && a <= 0.5 - Math.max(0, u - 0.88) * 3) || (u < 0.12 && a < 0.7); }, tower: [0.84, 0.93, 0.18], eng: 3, sk: 3 }, // conteneurs accrochés à une poutre
  { n: 'catamaran', wr: 0.48, in: (u, v) => { const a = Math.abs(v); return (a >= 0.56 && a <= 1 - Math.max(0, u - 0.7) * 1.3) || (u > 0.18 && u < 0.3 && a < 0.6) || (u > 0.46 && u < 0.6 && a < 0.6) || (u > 0.4 && u < 0.8 && a < 0.24 - Math.max(0, u - 0.68) * 1.5); }, tower: [0.5, 0.64, 0.14], eng: 4 }, // deux coques reliées
  { n: 'trident', wr: 0.52, in: (u, v) => { const a = Math.abs(v); return a <= 0.15 * (1 - Math.max(0, u - 0.6) * 2) || (u > 0.06 && u < 0.32 && a <= 0.5 + u) || (a >= 0.62 && a <= 0.86 - Math.max(0, u - 0.6) * 0.8 && u > 0.1 && u < 0.88); }, tower: [0.16, 0.28, 0.2], eng: 5 }, // trois pointes
  { n: 'cuirassé', wr: 0.27, in: (u, v) => { const a = Math.abs(v); return a <= (u < 0.08 ? 0.5 : u < 0.3 ? 0.95 : u < 0.72 ? (Math.floor(u * 24) % 2 ? 0.8 : 0.6) : 0.66 * (1 - (u - 0.72) / 0.28 * 0.7)); }, tower: [0.34, 0.5, 0.26], eng: 5, sk: 1 }, // coque crénelée de tourelles
  { n: 'léviathan', wr: 0.4, in: (u, v) => { const a = Math.abs(v), w = 0.5 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.12)) + 0.1, fin = u > 0.16 && u < 0.62 ? 0.42 * (((u - 0.16) * 6.5) % 1) : 0; return a <= w + fin; }, tower: [0.66, 0.8, 0.2], eng: 2, sk: 5 }, // silhouette vivante, nageoires
  { n: 'égide', wr: 0.74, gw: 88, in: (u, v) => { const a = Math.abs(v), w = u < 0.2 ? 0.34 + u * 1.2 : u < 0.62 ? 0.58 + (u - 0.2) * 1 : 1 - ((u - 0.62) / 0.38) ** 2 * 0.86; return a <= w && !(u > 0.32 && u < 0.7 && Math.abs(a - w * 0.72) < 0.045) && !(u < 0.06 && a < 0.12); }, tower: [0.44, 0.64, 0.24], eng: 5, sk: 3 }, // un grand bouclier, fendu de chaque côté
  { n: 'valhalla', wr: 0.42, in: (u, v) => { const a = Math.abs(v), nef = u < 0.7 ? 0.34 : 0.34 * (1 - (u - 0.7) / 0.3 * 0.55), arc = (u * 8.5) % 1; return (a <= nef && !(u > 0.9 && a < 0.07)) || (u > 0.06 && u < 0.74 && a <= 0.94 - u * 0.42 && a >= 0.94 - u * 0.42 - 0.15) || (u > 0.06 && u < 0.74 && arc < 0.3 && a <= 0.9 - u * 0.42) || (u < 0.1 && a < 0.6); }, tower: [0.4, 0.62, 0.16], eng: 5 }, // nef de cathédrale et arcs-boutants
  { n: 'surt', wr: 0.46, in: (u, v) => { const a = Math.abs(v), g = u > 0.34 ? 0.05 + (u - 0.34) * 0.16 : 0; return a >= g && a <= (u < 0.3 ? 0.42 + u * 1.8 : 0.96 - (u - 0.3) * 1.05) && !(u > 0.94 && a < 0.2) && !(u > 0.14 && u < 0.3 && a > 0.5 && a < 0.6) || (u > 0.44 && u < 0.5 && a < 0.2) || (u > 0.62 && u < 0.67 && a < 0.2); }, tower: [0.14, 0.3, 0.2], eng: 6 }, // proue fendue sur toute sa longueur
  { n: 'heimdall', wr: 0.6, gw: 92, in: (u, v) => { const a = Math.abs(v), h = Math.max(a, a * 0.5 + Math.abs(u - 0.56) * 1.95); return (h <= 0.98 && h >= 0.7 && !(u > 0.9 && a < 0.1)) || a <= (u > 0.84 ? 0.13 * (1 - (u - 0.84) / 0.16 * 0.6) : 0.13) || (Math.abs(u - 0.56) < 0.035 && a < 0.8) || (u < 0.2 && a <= 0.36 + u) || (u > 0.44 && u < 0.68 && a < 0.26); }, tower: [0.48, 0.64, 0.16], eng: 5 }, // une porte hexagonale traversée par l'échine
  { n: 'karnak', wr: 0.58, gw: 96, in: (u, v) => { const a = Math.abs(v); return (u >= 0.7 && u <= 0.97 - Math.max(0, a - 0.86) * 1.2 && a >= 0.13 && a <= 0.98 - (u - 0.7) * 0.75) || (u >= 0.66 && u < 0.76 && a < 0.2) || (u >= 0.12 && u < 0.72 && a <= 0.62 && !(a > 0.16 && a < 0.54 && (u * 11) % 1 > 0.62 && (a * 8) % 1 > 0.3 && u > 0.2 && u < 0.66)) || (u < 0.16 && a <= 0.8); }, tower: [0.28, 0.44, 0.14], eng: 6, sk: 3 }, // deux pylônes à la proue, la salle aux colonnes derrière
  { n: 'amon', wr: 0.86, gw: 80, in: (u, v) => { const a = Math.abs(v), o = Math.hypot((u - 0.62) / 0.62, a), i = Math.hypot((u - 0.86) / 0.66, a / 0.8), d = Math.hypot((u - 0.56) / 0.17, v / 0.198); return (o <= 1 && i > 1 && u < 0.98) || (d <= 1 && !(d > 0.52 && d < 0.68 && a > 0.05)) || (a < 0.07 && u > 0.16 && u < 0.56) || (u > 0.24 && u < 0.36 && Math.abs(a - (0.62 - u) * 1.1) < 0.05); }, tower: [0.51, 0.61, 0.08], eng: 5 }, // la nef du soleil : croissant et disque
  { n: 'dédale', wr: 0.44, in: (u, v) => (Math.abs(v + 0.16) <= (u > 0.86 ? 0.2 : 0.3) && u < 0.96) || (v > 0.1 && v < 0.96 && u > 0.1 && u < 0.4 && !(v > 0.42 && v < 0.5 && u > 0.16)) || (v > 0.1 && v < 0.62 && u > 0.5 && u < 0.62) || (v > 0.44 && v < 0.62 && u > 0.5 && u < 1) || (v < -0.4 && v > -0.98 && u > 0.56 && u < 0.72) || (v < -0.74 && v > -0.98 && u > 0.36 && u < 0.86) || (u < 0.07 && Math.abs(v) < 0.8) || (u < 0.12 && Math.abs(v) > 0.3 && Math.abs(v) < 0.42), tower: [0.58, 0.68, 0.14], eng: 5, sk: 3 }, // industriel et asymétrique : modules greffés de part et d'autre d'une poutre
  { n: 'forteresse', wr: 0.72, gw: 84, in: (u, v) => { const a = Math.abs(v), k = Math.abs(u - 0.5) * 2, cr = (Math.floor(u * 17) % 2) * 0.09; return a <= Math.min(0.99 - cr, (1 - k) * 2.1 + 0.16) && !(k < 0.42 && a > 0.36 && a < 0.54) && !(k > 0.62 && k < 0.78 && a < 0.2); }, tower: [0.4, 0.6, 0.26], eng: 5, sk: 3 }, // murailles crénelées, cours intérieures
  { n: 'javelot', wr: 0.14, in: (u, v) => { const a = Math.abs(v); return a <= (u < 0.14 ? 0.95 - u * 3 : u < 0.7 ? 0.42 : u < 0.76 ? 0.42 + (u - 0.7) * 9 : 0.96 * (1 - (u - 0.76) / 0.24)) || (u > 0.4 && u < 0.52 && a < 0.62); }, tower: [0.42, 0.5, 0.4], eng: 2 }, // très fin : dur à toucher
  { n: 'nout', wr: 0.94, gw: 76, in: (u, v) => { const a = Math.abs(v), f = 0.94 - a * a * 0.62, b = f - 0.4 + a * 0.2; return (u <= f && u >= b && a < 0.98 && !(a > 0.2 && a < 0.84 && u > f - 0.17 && u < f - 0.11)) || (a < 0.11 && u < 0.98) || (u > 0.02 && u < 0.24 && a < 0.3 - u * 0.5) || (u >= 0.2 && u < b + 0.02 && a > 0.42 && a < 0.5); }, tower: [0.68, 0.84, 0.12], eng: 5 }, // la voûte du ciel : une aile immense
  { n: 'ziggourat', wr: 0.56, in: (u, v) => { const a = Math.abs(v), k = Math.min(5, Math.floor(u * 6.2)); return a <= [0.98, 0.8, 0.62, 0.45, 0.29, 0.13][k] || (u < 0.44 && a > 0.9 && a < 0.98) || (u < 0.6 && u > 0.1 && a > 0.6 && a < 0.68); }, tower: [0.5, 0.62, 0.2], eng: 5, sk: 3 }, // terrasses et flèches
  { n: 'aton', wr: 0.9, gw: 78, in: (u, v) => { const a = Math.abs(v), r = Math.hypot((u - 0.36) / 0.36, a / 0.8), t = Math.atan2(a * 0.45, u - 0.36); return (r <= 1 && r >= 0.66) || r <= 0.3 || (r < 0.7 && (a < 0.05 || Math.abs(u - 0.36) < 0.025)) || (u > 0.5 && u <= 1 - t * 0.3 && t < 1.25 && Math.abs(((t * 4.2 + 0.5) % 1) - 0.5) < 0.2 - (u - 0.5) * 0.14); }, tower: [0.3, 0.42, 0.14], eng: 4 }, // un disque dont les rayons partent vers l'avant
  { n: 'ymir', wr: 0.54, in: (u, v) => { const a = Math.abs(v), st = Math.floor(u * 7); return a <= [0.7, 0.98, 0.9, 0.98, 0.74, 0.6, 0.42][Math.min(6, st)] && !(u > 0.2 && u < 0.52 && a > 0.3 && a < 0.37) && !(a < 0.06 && u > 0.6) && !(u > 0.24 && u < 0.28 && a > 0.62) && !(u > 0.44 && u < 0.48 && a > 0.62); }, tower: [0.3, 0.5, 0.2], eng: 7, sk: 3 }, // un bloc taillé, tranchées et gradins
  { n: 'abydos', wr: 0.5, in: (u, v) => { const a = Math.abs(v), k = Math.floor(u * 5.5) / 5.5, w = 1 - k * 0.95; return (a <= w * (1 - (u - k) * 0.7) && !(u > 0.05 && a > w * 0.52 && a < w * 0.62 && u - k > 0.04 && u - k < 0.14)) || (u >= 0.9 && a < 0.12); }, tower: [0.2, 0.34, 0.2], eng: 5 }, // pointes emboîtées
  { n: 'tiamat', wr: 0.48, in: (u, v) => { const a = Math.abs(v), w = (0.13 + 0.17 * Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.06)) ** 1.3) * (0.86 + 0.14 * Math.sin(u * 40)) * (u > 0.86 ? Math.sqrt(Math.max(0, (1 - u) / 0.14)) : 1), k = (u - 0.04) / 0.92, m = 0.26 + 0.6 * Math.sin(Math.PI * Math.min(1, Math.max(0, k)) ** 0.8) ** 0.8, e = 0.13 * (1 - k * 0.62); if (a <= w) return true; if (k >= 0 && k <= 1 && Math.abs(a - m) <= e) return true; return u > 0.1 && u < 0.7 && a < m && ((u - a * 0.2 + 0.1) * 8.2) % 1 < 0.36 - a * 0.12; }, tower: [0.66, 0.82, 0.16], eng: 5, sk: 5 }, // biomécanique : une échine annelée dans sa cage de côtes
];
const CRU_LABEL = ['Destroyer', 'Croiseur', 'Lance', 'Vaisseau-mère', 'Station à anneau', 'Marteau', 'Croissant', 'Cargo', 'Catamaran', 'Trident', 'Cuirassé', 'Léviathan', 'Égide', 'Valhalla', 'Surt', 'Heimdall', 'Karnak', 'Amon', 'Dédale', 'Forteresse', 'Javelot', 'Nout', 'Ziggourat', 'Aton', 'Ymir', 'Abydos', 'Tiamat'];
const CRU_SKIN = ['Tôles', 'Bandes', 'Chevrons', 'Plaques', 'Lignes lumineuses', 'Nervures'];
const CRU_PAL_LABEL = ['Acier', 'Sable', 'Carmin', 'Ivoire', 'Jade', 'Obsidienne', 'Cobalt', 'Cuivre', 'Améthyste', 'Arctique'];
const CRU_PAL = [ // coque claire, coque, sombre, lumières
  ['178,186,198', '136,144,158', '78,84,96', '255,230,150'], ['196,182,150', '150,136,108', '92,80,62', '255,180,90'],
  ['150,70,66', '110,52,52', '62,30,34', '255,120,90'], ['214,218,224', '168,174,184', '96,102,114', '140,220,255'], ['70,90,84', '52,68,64', '30,40,38', '120,255,170'],
  ['64,66,74', '42,44,52', '22,23,30', '255,70,60'], ['92,120,168', '62,86,130', '34,48,80', '150,220,255'], ['186,124,82', '140,88,58', '82,50,36', '255,210,120'], ['126,104,160', '90,72,122', '52,42,76', '255,150,240'], ['226,236,240', '186,202,210', '112,130,142', '90,200,255'],
];
const CRU_ACC = ['206,60,48', '190,84,40', '230,190,90', '40,110,190', '220,200,90', '190,40,40', '235,235,240', '60,150,140', '230,200,255', '235,110,40']; // couleur des marquages
const CRU_LASER = ['255,70,60', '90,255,120', '255,160,40', '80,200,255'];
let infCruGot = new Set(), infCruPost, infCru = [], infCruZ = {}, infCruAll = [], infLasers = [], infSaws = [], infBurn = new Map(), infG4 = 0, infCruId = 0, infCruLog = new Map();
const cruOn = () => !infMode || !(infDefi && infDefi.cr !== 2); // (défis : seulement ceux qui enregistrent les croiseurs)
// dessin d'un croiseur : une grille de cases (1 pixel = 1 case), et ses points de contact
function cruBuild(c) {
  const M = CRU_MODELS[c.m], rnd = mulberry32(c.seed), gw = M.gw || CRU_GW, sk = c.sk ?? M.sk ?? (c.seed >>> 7) % 6, acc = CRU_ACC[c.pal] || (EL_PALX[c.pal - CRU_PAL.length] || CRU_ACC)[4] || CRU_ACC[0], gh = Math.max(9, Math.round(gw * M.wr)), P = CRU_PAL[c.pal] || EL_PALX[c.pal - CRU_PAL.length]; // (EL_… : couleurs et motifs du mode « Élite » seulement)
  const cells = [], grid = new Map();
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const u = (i + 0.5) / gw, v = ((j + 0.5) / gh) * 2 - 1; if (!M.in(u, v)) continue;
    const a = Math.abs(v), tw = M.tower; let col;
    if (u > tw[0] && u < tw[1] && a < tw[2]) col = rnd() < 0.15 ? P[3] : P[0]; // passerelle
    else { const k = rnd(); col = (j / gh < 0.5 ? k < 0.55 : k < 0.3) ? P[0] : k < 0.85 ? P[1] : P[2]; // éclairage par le haut, tôles au hasard
      if (i % 9 === 0 || (c.v & 1 && j % 6 === 0)) col = P[2]; // lignes de tôles (variantes)
      // habillage
      if (sk === 1) { if ((u > 0.62 && u < 0.67) || (u > 0.69 && u < 0.705) || (a > 0.3 && a < 0.4 && u < 0.6)) col = acc; } // bandes peintes
      else if (sk === 2) { if (u > 0.34 && u < 0.8 && ((u * 9 + a * 2.2) % 1) < 0.24) col = acc; } // chevrons
      else if (sk === 3) { const h = Math.sin(Math.floor(i / 7) * 12.9 + Math.floor(j / 5) * 78.2 + c.seed % 97) * 43758.5, t = h - Math.floor(h); col = i % 7 === 0 || j % 5 === 0 ? P[2] : t < 0.4 ? P[0] : t < 0.75 ? P[1] : t < 0.88 ? acc : P[2]; } // grandes plaques
      else if (sk === 4) { if ((Math.abs(a - 0.45) < 0.9 / gh * 1.1 || Math.abs(a - 0.12) < 0.9 / gh) && i % 14 < 10) col = P[3]; } // lignes lumineuses
      else if (sk === 5) { const q = (i + Math.round(a * a * 9)) % 6; col = q === 0 ? P[2] : q === 1 ? P[0] : k < 0.5 ? P[1] : P[0]; } // nervures
      if (rnd() < 0.012) col = P[3]; } // hublots
    grid.set(i * 1000 + j, cells.length); cells.push([i, j, col]);
  }
  // bord sombre (silhouette nette) et réacteurs à l'arrière
  for (const q of cells) { const [i, j] = q; if (!grid.has((i + 1) * 1000 + j) || !grid.has((i - 1) * 1000 + j) || !grid.has(i * 1000 + j + 1) || !grid.has(i * 1000 + j - 1)) q[2] = P[2]; }
  const eng = []; const ne = M.eng + (c.v % 2);
  { const at = j => { for (let i = 0; i < gw * 0.3; i++) if (grid.has(i * 1000 + j)) return i; return -1; }, used = new Set(); // toujours par paires, de part et d'autre de l'axe : la même rangée des deux côtés
    for (let e = 0; e < Math.ceil(ne / 2); e++) { const j0 = Math.min((gh - 1) >> 1, Math.round((e + 1) / (ne + 1) * gh)); let j = -1;
      for (let k = 0; k < gh && j < 0; k++) for (const q of [j0 + k, j0 - k]) if (q >= 0 && q <= (gh - 1) >> 1 && !used.has(q) && at(q) >= 0 && at(gh - 1 - q) >= 0) { j = q; break; }
      if (j < 0) continue; used.add(j); for (const q of new Set([j, gh - 1 - j])) { const i = at(q); eng.push([(i + 0.5) / gw, ((q + 0.5) / gh) * 2 - 1]); cells[grid.get(i * 1000 + q)][2] = '170,220,255'; } } }
  { const cls = new Map(); for (const [i, j, col] of cells) { const edge = !grid.has((i + 1) * 1000 + j) || !grid.has((i - 1) * 1000 + j) || !grid.has(i * 1000 + j + 1) || !grid.has(i * 1000 + j - 1);
      const isD = (a, b) => { const k = grid.get(a * 1000 + b); return k !== undefined && cells[k][2] === P[2]; };
      const line = isD(i - 1, j) && isD(i + 1, j) || isD(i, j - 1) && isD(i, j + 1) || i % 9 === 0 || (c.v & 1 && j % 6 === 0);
      cls.set(i * 1000 + j, col === '170,220,255' ? 5 : col === P[3] ? 3 : col === acc ? 4 : col === P[2] && !edge ? (line ? 2 : 6) : col === P[1] ? 1 : 0); } c.cls = cls; } // 6 : tôle sombre isolée // nature de chaque case, pour la texture fine
  if (c.mort) { eng.length = 0; for (const q of cells) { const [r, g, b] = q[2].split(',').map(Number), m = (r + g + b) / 3; q[2] = [r, g, b].map(v => Math.round((m * 0.75 + v * 0.25) * 0.55)).join(','); } } // épave : moteurs éteints, couleurs passées
  if (sk >= CRU_SKIN.length) elPaintCells(c, cells, gw, gh, sk, P, acc); // motif peint par-dessus la coque
  c.gw = gw; c.gh = gh; c.cells = cells; c.eng = eng; c.wd = c.len * M.wr; c.n0 = cells.length;
  cruTexture(c, P, acc, M);
  cruRender(c);
}
// image haute définition d'un croiseur ou d'un morceau : la grille de cases (1 pixel par case) est agrandie en douceur, la
// silhouette retrouve un bord net mais lissé, et la tôle reçoit son grain (métal brossé), ses joints de plaques et un éclairage par
// le haut. Faite une fois (et refaite seulement quand la coque change) : rien de plus à dessiner à chaque image
const CRU_HD_MAX = 520;
const CRU_NZ = (() => { const r = mulberry32(4242), a = new Float32Array(4096); for (let k = 0; k < 4096; k++) a[k] = r() - 0.5; return a; })(); // grain du métal (tuile 64 × 64)
const CRU_SHADE = (() => { const a = new Float32Array(257); for (let k = 0; k <= 256; k++) { const t = k / 256; a[k] = 0.66 + 0.42 * Math.pow(Math.sin(Math.PI * t), 0.55) + 0.14 * (1 - t) + 0.16 * Math.exp(-(((t - 0.28) / 0.09) ** 2)); } return a; })(); // coque bombée, reflet en haut
function cruHD(base, W, H, i0 = 0, seed = 0, out = null) {
  const K = Math.max(3, Math.min(8, Math.floor(CRU_HD_MAX / Math.max(W, H)))), HW = W * K, HH = H * K;
  const cv = out && out.width === HW && out.height === HH ? out : document.createElement('canvas'); if (cv !== out) { cv.width = HW; cv.height = HH; }
  const g = cv.getContext('2d', { willReadFrequently: true }); if (!g) return cv;
  const src = base.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, N = W * H; // une case = un pixel
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, HW, HH); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(base, 0, 0, HW, HH); // (bord lissé, couleurs fondues)
  const im = g.getImageData(0, 0, HW, HH), d = im.data, so = ((seed % 997) * 37) & 4095;
  // par case : allumée ? vide ? lumière, et joints sombres ramenés à une rainure fine (case prise chez la voisine claire)
  const lum = new Int32Array(N), op = new Uint8Array(N), lit = new Uint8Array(N);
  for (let k = 0; k < N; k++) { op[k] = src[k * 4 + 3] ? 1 : 0; lum[k] = src[k * 4] + src[k * 4 + 1] + src[k * 4 + 2]; lit[k] = op[k] && lum[k] > 600 ? 1 : 0; }
  const nb = (i, j) => (i < 0 || j < 0 || i >= W || j >= H) ? -1 : j * W + i;
  const isLight = (q, L) => q >= 0 && op[q] && !lit[q] && lum[q] > L * 1.35, isEmpty = q => q < 0 || !op[q];
  const tkH = new Int32Array(N).fill(-1), tkV = new Int32Array(N).fill(-1), modeH = new Uint8Array(N), modeV = new Uint8Array(N), bev = new Uint8Array(N), lamp = new Int32Array(N).fill(-1);
  const same = (a, b) => b >= 0 && op[b] && Math.abs(src[a * 4] - src[b * 4]) + Math.abs(src[a * 4 + 1] - src[b * 4 + 1]) + Math.abs(src[a * 4 + 2] - src[b * 4 + 2]) < 24;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i; if (!op[k]) continue;
    const L = nb(i - 1, j), R = nb(i + 1, j), U = nb(i, j - 1), D = nb(i, j + 1);
    if (lit[k]) { for (const q of [L, R, U, D]) if (q >= 0 && op[q] && !lit[q]) { lamp[k] = q; break; } continue; }
    const l = lum[k];
    if (isLight(L, l) && isLight(R, l)) { modeH[k] = 1; tkH[k] = L; tkV[k] = R; } // (tkV sert ici de second côté)
    else if (isLight(L, l) && isEmpty(R)) { modeH[k] = 2; tkH[k] = L; } else if (isLight(R, l) && isEmpty(L)) { modeH[k] = 3; tkH[k] = R; }
    else if (isLight(U, l) && isLight(D, l)) { modeV[k] = 1; tkH[k] = U; tkV[k] = D; }
    else if (isLight(U, l) && isEmpty(D)) { modeV[k] = 2; tkH[k] = U; } else if (isLight(D, l) && isEmpty(U)) { modeV[k] = 3; tkH[k] = D; }
    bev[k] = (same(k, U) ? 0 : 1) | (same(k, D) ? 0 : 2) | (same(k, L) ? 0 : 4) | (same(k, R) ? 0 : 8);
  }
  const top = new Int32Array(HW).fill(-1), bot = new Int32Array(HW).fill(-1); // épaisseur de la coque à chaque abscisse : son volume
  for (let x = 0; x < HW; x++) for (let y = 0, o = x * 4 + 3; y < HH; y++, o += HW * 4) if (d[o] > 127) { if (top[x] < 0) top[x] = y; bot[x] = y; }
  const g05 = 0.5 * K, gr = 0.2 * K, ge = 0.55 * K, gs = 0.45 * K;
  for (let y = 0; y < HH; y++) {
    const cj = (y / K) | 0, v = y - cj * K, lt = 1.02 - 0.06 * (y + 0.5) / HH, row = 0.96 + 0.02 * (Math.sin(y * 1.7 + so) + Math.sin(y * 0.31 + so * 2)), nzr = ((y + so) & 63) * 64;
    for (let x = 0, o = y * HW * 4; x < HW; x++, o += 4) {
      const a = d[o + 3]; if (!a) continue;
      const al = a < 90 ? 0 : a > 165 ? 255 : ((a - 90) * 3.4) | 0; // silhouette : nette, sans marches
      if (!al) { d[o + 3] = 0; continue; }
      const ci = (x / K) | 0, u = x - ci * K, k = cj * W + ci;
      let r = d[o], gg = d[o + 1], b = d[o + 2], f = 1;
      if (ci < W && op[k]) {
        let q = k;
        if (lit[k]) { // hublot ou réacteur : une lumière ronde
          const dx = (u + 0.5) / K - 0.5, dy = (v + 0.5) / K - 0.5, rr = Math.sqrt(dx * dx + dy * dy) * 2;
          r = src[k * 4]; gg = src[k * 4 + 1]; b = src[k * 4 + 2];
          if (rr > 0.8 && lamp[k] >= 0) { const m = Math.min(1, (rr - 0.8) * 2.5), p = lamp[k] * 4; r += (src[p] - r) * m; gg += (src[p + 1] - gg) * m; b += (src[p + 2] - b) * m; }
          d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = al; continue;
        }
        const mh = modeH[k], mv = modeV[k], uc = u + 0.5, vc = v + 0.5;
        if (mh === 1) { if (Math.abs(uc - g05) > gr) q = uc < g05 ? tkH[k] : tkV[k]; }
        else if (mh === 2) { if (uc < ge) q = tkH[k]; } else if (mh === 3) { if (uc > gs) q = tkH[k]; }
        else if (mv === 1) { if (Math.abs(vc - g05) > gr) q = vc < g05 ? tkH[k] : tkV[k]; }
        else if (mv === 2) { if (vc < ge) q = tkH[k]; } else if (mv === 3) { if (vc > gs) q = tkH[k]; }
        const p = q * 4; r = src[p]; gg = src[p + 1]; b = src[p + 2];
        if (a > 200) { r = r * 0.6 + d[o] * 0.4; gg = gg * 0.6 + d[o + 1] * 0.4; b = b * 0.6 + d[o + 2] * 0.4; } // une tôle, pas une mosaïque
        const bv = bev[q] ; if (q === k) { if (v === 0 && bv & 1) f = 1.18; else if (v === K - 1 && bv & 2) f = 0.7; if (u === 0 && bv & 4) f *= 1.07; else if (u === K - 1 && bv & 8) f *= 0.82; } // arêtes des plaques
      }
      const tp = top[x], bt = bot[x]; if (tp >= 0 && bt > tp) { let t = (y - tp) / (bt - tp); t = t < 0 ? 0 : t > 1 ? 1 : t; f *= CRU_SHADE[(t * 256) | 0]; }
      f *= lt * (row + CRU_NZ[nzr + ((x + so) & 63)] * 0.06);
      d[o] = r * f; d[o + 1] = gg * f; d[o + 2] = b * f; d[o + 3] = al; // (Uint8Clamped : borné à 255)
    }
  }
  g.putImageData(im, 0, 0); return cv;
}
// contour lissé (apparence seulement) : la grille des cases (1 = coque) est adoucie (moitié telle quelle, moitié floutée sur
// ~2 cases), puis coupée à mi-hauteur avec un bord antialiasé d'environ 1,5 pixel : des courbes et des biais nets, plus de marches
const CRU_GK = (() => { const r = 3, sg = 1.3, a = []; let t = 0; for (let k = -r; k <= r; k++) { const v = Math.exp(-k * k / (2 * sg * sg)); a.push(v); t += v; } return a.map(v => v / t); })(), CRU_GR = 3;
function cruField(W, H, m) { // m : Float32Array W×H (0/1) → { m, g } (g : flou ~1,3 case)
  const t = new Float32Array(W * H), g = new Float32Array(W * H), R = CRU_GR;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let a = 0; for (let k = -R; k <= R; k++) { const x = i + k; if (x >= 0 && x < W) a += m[j * W + x] * CRU_GK[k + R]; } t[j * W + i] = a; }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let a = 0; for (let k = -R; k <= R; k++) { const y = j + k; if (y >= 0 && y < H) a += t[y * W + i] * CRU_GK[k + R]; } g[j * W + i] = a; }
  return { m, g };
}
function cruFieldAt(W, H, K, F, x, y) { // alpha (0–255) au pixel (x, y) d'une image à K pixels par case
  const sx = (x + 0.5) / K - 0.5, sy = (y + 0.5) / K - 0.5, i = Math.floor(sx), j = Math.floor(sy), fx = sx - i, fy = sy - j;
  const bl = A => { const v = (a, b) => (a < 0 || b < 0 || a >= W || b >= H) ? 0 : A[b * W + a]; return (v(i, j) * (1 - fx) + v(i + 1, j) * fx) * (1 - fy) + (v(i, j + 1) * (1 - fx) + v(i + 1, j + 1) * fx) * fy; };
  const m = bl(F.m), f = 0.3 * m + 0.7 * bl(F.g), w = K / 1.2;
  const a1 = (f - 0.5) * w + 0.5, a2 = (m - 0.85) * w * 0.5 + 0.5, a = Math.max(a1, a2); // a2 : le cœur des cases, toujours visible (les parties fines ne disparaissent pas)
  return a <= 0 ? 0 : a >= 1 ? 255 : a * 255;
}
// masque (blanc, alpha lissé) d'un ensemble de cases, à K pixels par case, dans le cadre i0, j0, W0 × H0
function cruMask(cells, i0, j0, W0, H0, K, out) {
  const HW = W0 * K, HH = H0 * K, cv = out && out.width === HW && out.height === HH ? out : document.createElement('canvas'); if (cv !== out) { cv.width = HW; cv.height = HH; }
  const g = cv.getContext('2d'); if (!g) return cv;
  const m = new Float32Array(W0 * H0); for (const [i, j] of cells) m[(j - j0) * W0 + (i - i0)] = 1; const fld = cruField(W0, H0, m);
  const im = g.createImageData(HW, HH), d = im.data;
  for (let y = 0; y < HH; y++) { const cj = (y / K) | 0; for (let x = 0, o = y * HW * 4; x < HW; x++, o += 4) { const ci = (x / K) | 0;
    let near = false; for (let b = cj - 1; b <= cj + 1 && !near; b++) for (let a = ci - 1; a <= ci + 1; a++) if (a >= 0 && b >= 0 && a < W0 && b < H0 && m[b * W0 + a]) { near = true; break; }
    if (!near) continue; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = cruFieldAt(W0, H0, K, fld, x, y); } }
  g.putImageData(im, 0, 0); return cv;
}
// enveloppe convexe (chaîne monotone) : la silhouette d'un croiseur pour son ombre
function cruConvex(P) {
  if (P.length < 3) return P.slice(); P.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let k = P.length - 1; k >= 0; k--) { const p = P[k]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  lo.pop(); up.pop(); return lo.concat(up);
}
const cruCasts = c => !c.dead && c.in && !c.out && !c.suck && c.hull && c.hull.length >= 3 && wt - c.t0 >= CRU_JUMP; // un croiseur bien là fait de l'ombre
function wreckHull(w) { // silhouette d'un morceau de croiseur (refaite seulement s'il perd des cases)
  if (w.hullN === w.pix.length && w.hull) return w.hull;
  const hx = (w.cs || 2) / 2, hy = (w.csy || 2) / 2, P = []; for (const p of cruConvex(w.pix.map(p => [p[0], p[1]]))) P.push([p[0] - hx, p[1] - hy], [p[0] + hx, p[1] - hy], [p[0] - hx, p[1] + hy], [p[0] + hx, p[1] + hy]);
  w.hull = cruConvex(P); w.hullN = w.pix.length; return w.hull;
}
// tout ce qui fait de l'ombre en plus des astres : croiseurs et morceaux de croiseurs ({ o, x, y, a, hull, R }), une fois par pas de jeu
let casterK = null, casterL = [];
function cruCasters() {
  const k = wt + '|' + infCru.length + '|' + wrecks.length; if (k === casterK) return casterL; casterK = k; casterL = [];
  for (const c of infCru) if (cruCasts(c)) for (const h of c.hulls || [c.hull]) casterL.push({ o: c, x: c.x, y: c.y, a: c.a, hull: h, R: c.len * 0.6 });
  for (const w of wrecks) { if (w.cru == null || w.dead || !w.pix || w.pix.length < 4) continue; const H = wreckHull(w); if (H.length >= 3) casterL.push({ o: w, x: w.x, y: w.y, a: w.ang, hull: H, R: w.rc || 20 }); } // (les morceaux aussi : leur ombre coupe les gaz)
  return casterL;
}
const CRU_CAST = false; // croiseurs et morceaux : pas d'ombre portée (ni dessinée, ni sur les gaz) — seulement l'ombre sur leur coque, selon les étoiles
function cruShadowPolys() {
  if (!CRU_CAST) return []; // pour le dessin des ombres : la silhouette de chacun, en coordonnées du monde
  const out = []; for (const q of cruCasters()) { const ca = Math.cos(q.a), sa = Math.sin(q.a), pts = q.hull.map(([lx, ly]) => [q.x + lx * ca - ly * sa, q.y + lx * sa + ly * ca]);
    out.push({ pts, cx: q.x, cy: q.y, own: q.o, key: q.x.toFixed(1) + ',' + q.y.toFixed(1) + ',' + q.a.toFixed(3) + ',' + q.hull.length }); }
  return out;
}
function cruBlocks(x, y, sx, sy, self = null, look = false) {
  if (!CRU_CAST) return false; // le segment (x, y) → (sx, sy) (vers une étoile) passe-t-il par un croiseur (ou un morceau, pour l'apparence : look) autre que self ?
  for (const c of cruCasters()) {
    if (c.o === self || (c.deco && !look)) continue;
    const dx = sx - x, dy = sy - y, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((c.x - x) * dx + (c.y - y) * dy) / l2)), px = x + dx * t - c.x, py = y + dy * t - c.y;
    if (px * px + py * py > c.R * c.R) continue;
    const ca = Math.cos(c.a), sa = Math.sin(c.a), loc = (X, Y) => { const ex = X - c.x, ey = Y - c.y; return [ex * ca + ey * sa, -ex * sa + ey * ca]; };
    const [ax, ay] = loc(x, y), [bx, by] = loc(sx, sy), H = c.hull, n = H.length;
    const inside = (qx, qy) => { for (let k = 0; k < n; k++) { const p = H[k], q = H[(k + 1) % n]; if ((q[0] - p[0]) * (qy - p[1]) - (q[1] - p[1]) * (qx - p[0]) < 0) return false; } return true; };
    if (inside(ax, ay) || inside(bx, by)) return true;
    for (let k = 0; k < n; k++) { const p = H[k], q = H[(k + 1) % n], d1 = (bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax), d2 = (bx - ax) * (q[1] - ay) - (by - ay) * (q[0] - ax), d3 = (q[0] - p[0]) * (ay - p[1]) - (q[1] - p[1]) * (ax - p[0]), d4 = (q[0] - p[0]) * (by - p[1]) - (q[1] - p[1]) * (bx - p[0]);
      if (d1 * d2 < 0 && d3 * d4 < 0) return true; }
  }
  return false;
}
// image ombrée d'un croiseur ou d'un morceau (mode Niveaux) : la moitié tournée vers l'étoile éclairée, l'autre dans la pénombre,
// avec un passage adouci (le « terminateur »). g : contexte déjà placé au centre de l'objet, tourné de son angle (ang)
let cvdF = 0, cvdN = 0;
let cruPrepC = null; function cruPrepG() { if (!cruPrepC) { cruPrepC = document.createElement('canvas'); cruPrepC.width = cruPrepC.height = 1; } return cruPrepC.getContext('2d'); } // (préparation sans rien afficher)
function cruShadedDraw(g, o, cv, x0, y0, w, h, ox, oy, ang, dk = 0, pw = w) { // pw : largeur servant au choix de la finesse (étiré pendant l'arrivée : celle d'arrêt) // dk : obscurité d'une ombre portée qui le couvre tout entier
  if (eliteMode && B) { elShade(g, o, cv, x0, y0, w, h, ox, oy, ang, pw); return; }
  const stars = infMode || !B ? [] : litStars(B), m = g.getTransform(), px = Math.hypot(pw * m.a, pw * m.b);
  const dark = () => { if (!o.cvD || o.cvDs !== cv) { const d = o.cvD && o.cvD.width === cv.width && o.cvD.height === cv.height ? o.cvD : document.createElement('canvas'); if (d !== o.cvD) { d.width = cv.width; d.height = cv.height; }
    const k = d.getContext('2d'); k.globalCompositeOperation = 'source-over'; k.clearRect(0, 0, d.width, d.height); k.drawImage(cv, 0, 0); k.globalCompositeOperation = 'source-atop'; k.fillStyle = 'rgba(4,6,10,0.68)'; k.fillRect(0, 0, d.width, d.height); k.globalCompositeOperation = 'source-over'; o.cvD = d; o.cvDs = cv; } return o.cvD; };
  const shade = () => { if (dk > 0.01) { const a0 = g.globalAlpha; g.globalAlpha = a0 * Math.min(1, dk / 0.68); g.drawImage(dark(), x0, y0, w, h); g.globalAlpha = a0; } }; // ombre portée qui le couvre tout entier
  if (!infMode && homeBg && screen === 'home' && B) { elShade(g, o, cv, x0, y0, w, h, ox, oy, ang, pw, true); shade(); return; } // accueil : la même lumière douce qu'en « Élite », selon les étoiles de la scène
  if (!stars.length || px < 10) { g.drawImage(cv, x0, y0, w, h); if (dk > 0.01 && o.cvD && o.cvDs === cv) shade(); return; }
  // l'image éclairée (moitié vers l'étoile, l'autre dans la pénombre) est gardée tant que l'étoile ne tourne pas autour de l'objet
  // (1/96 de tour) ; plus petite quand l'objet est petit à l'écran (zoom arrière) : un seul dessin par image
  const ca = Math.cos(-ang), sa = Math.sin(-ang), dirs = stars.map(S => { const dx = S.x - ox, dy = S.y - oy, dl = Math.hypot(dx, dy) || 1; return [(dx * ca - dy * sa) / dl, (dx * sa + dy * ca) / dl]; });
  const sc = px >= cv.width * 0.6 || cv.width < 96 ? 1 : px >= cv.width * 0.3 ? 0.5 : 0.25, key = sc + '|' + dirs.map(([ux, uy]) => Math.round(Math.atan2(uy, ux) / (Math.PI / 48))).join(',');
  if (o.shK !== key || o.shS !== cv) {
    const t = performance.now(); if (t - cvdF > 8) { cvdF = t; cvdN = 0; } if (!o.shC && ++cvdN > 3) { g.drawImage(cv, x0, y0, w, h); return; } // (au plus 3 préparées par image : pas d'à-coup quand un croiseur éclate)
    const W2 = Math.max(1, Math.round(cv.width * sc)), H2 = Math.max(1, Math.round(cv.height * sc)), c2 = o.shC && o.shC.width === W2 && o.shC.height === H2 ? o.shC : document.createElement('canvas'); if (c2 !== o.shC) { c2.width = W2; c2.height = H2; }
    const k = c2.getContext('2d'); k.setTransform(1, 0, 0, 1, 0, 0); k.globalAlpha = 1; k.globalCompositeOperation = 'copy'; k.imageSmoothingEnabled = true; k.imageSmoothingQuality = 'high'; k.drawImage(dark(), 0, 0, W2, H2); k.globalCompositeOperation = 'source-over'; // la pénombre partout…
    const R = Math.hypot(W2, H2), bw = Math.max(W2, H2) * 0.07, ex = w / W2, ey = h / H2; // (repère de l'image : l'objet est centré en (-x0/ex, -y0/ey))
    for (const [ux0, uy0] of dirs) { // … puis la face éclairée par chaque étoile
      let ux = ux0 / ex, uy = uy0 / ey; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul; const ox2 = -x0 / ex, oy2 = -y0 / ey;
      for (const [off, al] of [[bw, 0.35], [0, 0.55], [-bw, 1]]) {
        k.save(); k.beginPath(); const cx = ox2 - ux * off, cy = oy2 - uy * off; // demi-plan du côté de l'étoile
        k.moveTo(cx - uy * R, cy + ux * R); k.lineTo(cx - uy * R + ux * R, cy + ux * R + uy * R); k.lineTo(cx + uy * R + ux * R, cy - ux * R + uy * R); k.lineTo(cx + uy * R, cy - ux * R); k.closePath(); k.clip();
        k.globalAlpha = al; k.drawImage(cv, 0, 0, W2, H2); k.restore();
      }
    }
    o.shC = c2; o.shK = key; o.shS = cv;
  }
  g.drawImage(o.shC, x0, y0, w, h);
  shade();
}
// ===== texture réaliste d'un croiseur =====
// Une image fine (K pixels par case), faite une fois : tôles de tailles variées et leurs joints, superstructures en relief (avec
// leurs ombres), rainures, hublots minuscules en rangées, peinture usée, tuyères, volume de la coque et occlusion près des bords.
// Les cases ne servent plus qu'à dire où il y a de la coque (chocs, cassures) : le croiseur entamé et ses morceaux sont découpés
// dans cette même image, avec par-dessus ce qui a changé (métal en fusion, fissures).
const CRU_TEX = new Map(); // id du croiseur → { tex, K, col (couleur d'origine de chaque case) }
const CRU_TEX_MAX = 420;
let cruTexGen = 0; // change à chaque chargement de niveau : les textures en attente d'un niveau quitté sont abandonnées
function cruTexture(c, P, acc, M) { // (lancée entre deux images : rien n'est alloué tant qu'elle n'a pas commencé)
  if (c.thumb) return; // (vignette : l'image simple suffit)
  const gen = cruTexGen, cells0 = c.cells.slice();
  setTimeout(() => { if (c.id != null && gen !== cruTexGen) return; cruTextureNow(c, P, acc, M, cells0, gen); }, 0);
}
function cruTextureNow(c, P, acc, M, cells0, gen) {
  const gw = c.gw, gh = c.gh, K = Math.max(4, Math.min(9, Math.floor(CRU_TEX_MAX / Math.max(gw, gh)))), HW = gw * K, HH = gh * K, rnd = mulberry32((c.seed ^ 0x5bd1e995) | 0);
  const cv = document.createElement('canvas'); cv.width = HW; cv.height = HH; const g = cv.getContext('2d', { willReadFrequently: true }); if (!g) return;
  const N = gw * gh, cl = new Int8Array(N).fill(-1); for (const [i, j] of cells0) cl[j * gw + i] = c.cls.get(i * 1000 + j) ?? 0;
  // silhouette lissée
  const im = g.createImageData(HW, HH), d = im.data; // (calculée ici : aucune lecture de la carte graphique)
  const fld = cruField(gw, gh, Float32Array.from(cl, v => v >= 0 ? 1 : 0)), alphaAt = (x, y) => cruFieldAt(gw, gh, K, fld, x, y);
  // distance au bord (en cases) : occlusion et liseré de lumière
  const dist = new Float32Array(N).fill(99), qq = []; for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const k = j * gw + i; if (cl[k] < 0) continue;
    if (i === 0 || j === 0 || i === gw - 1 || j === gh - 1 || cl[k - 1] < 0 || cl[k + 1] < 0 || cl[k - gw] < 0 || cl[k + gw] < 0) { dist[k] = 0.5; qq.push(k); } }
  for (let h = 0; h < qq.length; h++) { const k = qq[h], i = k % gw, j = (k / gw) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= gw || b >= gh) continue; const n = b * gw + a; if (cl[n] >= 0 && dist[n] > dist[k] + 1) { dist[n] = dist[k] + 1; qq.push(n); } } }
  const rgb = s => s.split(',').map(Number), C0 = rgb(P[0]), C1 = rgb(P[1]), C2 = rgb(P[2]), C3 = rgb(P[3]), CA = rgb(acc);
  // tôles : bandes en longueur de tailles variées, chacune coupée en plaques ; un ton par plaque
  const segX = new Int16Array(HW), bx = new Uint8Array(HW); { let x = 0, s = 0; while (x < HW) { const w = Math.round(K * (1.4 + rnd() * 2.8)); for (let k = 0; k < w && x < HW; k++, x++) { segX[x] = s; bx[x] = k === 0 ? 1 : k === w - 1 ? 2 : 0; } s++; } }
  const nS = segX[HW - 1] + 1, rowY = [], by = []; for (let s2 = 0; s2 < nS; s2++) { const r = new Int16Array(HH), b = new Uint8Array(HH); let y = 0, n = 0; while (y < HH) { const h = Math.round(K * (0.8 + rnd() * 1.6)); for (let k = 0; k < h && y < HH; k++, y++) { r[y] = n; b[y] = k === 0 ? 1 : k === h - 1 ? 2 : 0; } n++; } rowY.push(r); by.push(b); }
  const toneT = rowY.map((r, s2) => { const n = r[HH - 1] + 1, a = new Float32Array(n); for (let q = 0; q < n; q++) { const h = Math.sin(s2 * 127.1 + q * 311.7 + c.seed % 1000) * 43758.5453; a[q] = h - Math.floor(h); } return a; }), tone = (s2, r) => toneT[s2][r];
  // superstructures en relief : multiplicateur d'éclairage par pixel (1 = rien)
  let F, win; const prep = () => { F = new Float32Array(HW * HH).fill(1); win = new Uint8Array(HW * HH);
  const nG = Math.round(N * 0.22); for (let k = 0; k < nG; k++) {
    const w = Math.max(2, Math.round(K * (0.35 + rnd() * 1.6))), h = Math.max(2, Math.round(K * (0.3 + rnd() * 1.1))), x0 = Math.floor(rnd() * (HW - w)), y0 = Math.floor(rnd() * (HH - h));
    const ck = ((y0 / K) | 0) * gw + ((x0 / K) | 0), ck2 = (((y0 + h) / K) | 0) * gw + (((x0 + w) / K) | 0); if (!(cl[ck] === 0 || cl[ck] === 1 || cl[ck] === 6) || !(cl[ck2] === 0 || cl[ck2] === 1 || cl[ck2] === 6)) continue;
    const t = 0.86 + rnd() * 0.24;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const o = y * HW + x; F[o] = t * (y === y0 ? 1.22 : x === x0 ? 1.1 : y === y0 + h - 1 ? 0.62 : x === x0 + w - 1 ? 0.74 : 1); }
    for (let x = x0 + 1; x <= x0 + w && x < HW; x++) { const y = y0 + h; if (y < HH) F[y * HW + x] *= 0.72; } // ombre portée (lumière en haut à gauche)
    for (let y = y0 + 1; y <= y0 + h && y < HH; y++) { const x = x0 + w; if (x < HW) F[y * HW + x] *= 0.8; }
  }
  // rangées de hublots minuscules le long de la coque
  for (let k = 0; k < Math.round(N * 0.025); k++) { const y = Math.floor(rnd() * HH), x0 = Math.floor(rnd() * HW), n = 3 + Math.floor(rnd() * 10), st = 2 + Math.floor(rnd() * 2);
    for (let q = 0; q < n; q++) { const x = x0 + q * st; if (x >= HW) break; const ck = ((y / K) | 0) * gw + ((x / K) | 0); if (cl[ck] === 0 || cl[ck] === 1) win[y * HW + x] = rnd() < 0.85 ? 1 : 0; } } };
  const engs = (c.eng || []).map(([u, v]) => [u * HW, (v + 1) / 2 * HH]), er = K * 1.1; const engX = engs.length ? Math.max(...engs.map(e => e[0])) + er * 1.4 : -1;
  const so = (c.seed % 997) * 0.37;
  const pt = c.sk >= CRU_SKIN.length ? elPaintPx(c, HW, HH, P, acc) : null; // motif peint (« Élite »)
  const rows = (ya, yb) => { for (let y = ya; y < yb; y++) {
    const cj = (y / K) | 0, fy = (y + 0.5) / K - cj, streak = 0.97 + 0.03 * Math.sin(y * 0.9 + so) + 0.025 * Math.sin(y * 0.23 + so * 3);
    for (let x = 0, o = y * HW * 4, p = y * HW; x < HW; x++, o += 4, p++) {
      const a = alphaAt(x, y); if (!a) continue;
      const al = a; 
      const ci = (x / K) | 0, fx = (x + 0.5) / K - ci; let k = cj * gw + ci; if (cl[k] < 0) { k = -1; for (const [di, dj] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) { const a2 = ci + di, b2 = cj + dj; if (a2 >= 0 && b2 >= 0 && a2 < gw && b2 < gh && cl[b2 * gw + a2] >= 0) { k = b2 * gw + a2; break; } } if (k < 0) { d[o + 3] = 0; continue; } }
      const kind = cl[k]; let r, gg, b, f = 1;
      if (kind === 2) { // rainure / structure sombre : un creux, éclairé sur son bord bas
        r = C2[0]; gg = C2[1]; b = C2[2]; f = 0.75 + 0.35 * fy;
      } else if (kind === 4) { // peinture (usée)
        const h = Math.sin(x * 3.1 + y * 1.7 + so) * 43758.5, n = h - Math.floor(h); const wear = n < 0.12 ? 0.55 : 0;
        r = CA[0] + (C1[0] - CA[0]) * wear; gg = CA[1] + (C1[1] - CA[1]) * wear; b = CA[2] + (C1[2] - CA[2]) * wear; f = 0.92 + 0.08 * n;
      } else if (kind === 3 || kind === 5) { // hublot / lumière
        const dx = fx - 0.5, dy = fy - 0.5, rr = Math.sqrt(dx * dx + dy * dy) * 2, L = kind === 5 ? [170, 220, 255] : C3;
        if (rr < 0.55) { r = L[0]; gg = L[1]; b = L[2]; } else { r = C1[0]; gg = C1[1]; b = C1[2]; f = rr < 0.75 ? 0.6 : 1; }
      } else { // tôle
        const s2 = segX[x], rw = rowY[s2][y], t = tone(s2, rw), m = 0.35 + 0.5 * t + (kind === 1 ? -0.15 : kind === 6 ? -0.45 : 0.1);
        r = C1[0] + (C0[0] - C1[0]) * m; gg = C1[1] + (C0[1] - C1[1]) * m; b = C1[2] + (C0[2] - C1[2]) * m;
        if (t > 0.93) { r = r * 0.6 + C2[0] * 0.4; gg = gg * 0.6 + C2[1] * 0.4; b = b * 0.6 + C2[2] * 0.4; } // plaque de rechange, plus sombre
        if (bx[x] === 1 || by[s2][y] === 1) f *= 0.72; else if (bx[x] === 2 || by[s2][y] === 2) f *= 1.07; // joints
        f *= F[p];
        if (win[p]) { r = C3[0]; gg = C3[1]; b = C3[2]; f = 1; }
      }
      if (pt && kind !== 3 && kind !== 5 && pt[o + 3]) { // peinture au pinceau, écaillée par endroits : la tôle reste visible dessous
        const h = Math.sin(x * 3.1 + y * 1.7 + so) * 43758.5, n = h - Math.floor(h), ch = Math.sin(x * 0.19 + so * 5) + Math.sin(y * 0.31 + x * 0.07 + so * 3) + Math.sin((x - y) * 0.43 + so), q = pt[o + 3] / 255 * (ch > 2.25 ? 0.25 : n < 0.08 ? 0.55 : 0.94);
        r += (pt[o] - r) * q; gg += (pt[o + 1] - gg) * q; b += (pt[o + 2] - b) * q; if (kind !== 2) f = f * 0.7 + 0.3; }
      // tuyères
      if (x < engX) for (const [ex, ey] of engs) { const dd = Math.hypot(x - ex, y - ey); if (dd < er * 1.35) { if (dd < er * 0.6) { const q = 1 - dd / (er * 0.6); r = 150 + 105 * q; gg = 205 + 50 * q; b = 255; f = 1; } else if (dd < er) { r = C2[0] * 0.7; gg = C2[1] * 0.7; b = C2[2] * 0.7; f = 1; } else f *= 0.8; } }
      // volume, occlusion au bord, liseré de lumière en haut
      const dk = dist[k] + Math.min(fx, 1 - fx, fy, 1 - fy) - 0.5, ao = dk < 1.6 ? 0.78 + 0.22 * Math.max(0, dk) / 1.6 : 1;
      const up = cj > 0 && cl[k - gw] < 0 && fy < 0.3 ? 1.25 : 1;
      if (kind !== 3 && kind !== 5 || f !== 1) f *= ao * up * streak;
      d[o] = r * f; d[o + 1] = gg * f; d[o + 2] = b * f; d[o + 3] = al;
    }
  }
  };
  const col = new Map(cells0.map(([i, j, cc]) => [i * 1000 + j, cc])); // couleurs d'origine (avant toute casse)
  const fin = () => {
  // volume : coque bombée (ombrée par colonne)
  const top = new Int32Array(HW).fill(-1), bot = new Int32Array(HW).fill(-1);
  for (let x = 0; x < HW; x++) for (let y = 0, o = x * 4 + 3; y < HH; y++, o += HW * 4) if (d[o] > 127) { if (top[x] < 0) top[x] = y; bot[x] = y; }
  for (let x = 0; x < HW; x++) { const tp = top[x], bt = bot[x]; if (tp < 0 || bt <= tp) continue; for (let y = tp, o = (tp * HW + x) * 4; y <= bt; y++, o += HW * 4) { if (!d[o + 3]) continue; const sh = CRU_SHADE[(((y - tp) / (bt - tp)) * 256) | 0]; const br = d[o] + d[o + 1] + d[o + 2] > 640; if (br) continue; d[o] *= sh; d[o + 1] *= sh; d[o + 2] *= sh; } }
  if (c.mort) for (let o = 0; o < d.length; o += 4) { const m = (d[o] + d[o + 1] + d[o + 2]) / 3; d[o] = (m * 0.75 + d[o] * 0.25) * 0.55; d[o + 1] = (m * 0.75 + d[o + 1] * 0.25) * 0.55; d[o + 2] = (m * 0.75 + d[o + 2] * 0.25) * 0.55; }
  g.putImageData(im, 0, 0);
  c.tex = { tex: cv, K, col, m: c.m, gw: c.gw, gh: c.gh }; if (c.id != null) { CRU_TEX.set(c.id, c.tex); if (CRU_TEX.size > 60) CRU_TEX.delete(CRU_TEX.keys().next().value); }
  if (c.cv) { if (infCru.includes(c)) cruRender(c); else c.cv = cruCopy(cv); } // (aperçus de l'éditeur : hors de la réserve d'images)
  };
  // faite par tranches de quelques millisecondes, entre les images : aucun à-coup quand un croiseur apparaît
  let y = -1; const step = () => { if (c.id != null && gen !== cruTexGen) return; const t0 = performance.now(); if (y < 0) { prep(); y = 0; } do { const y1 = Math.min(HH, y + 6); rows(y, y1); y = y1; } while (y < HH && performance.now() - t0 < 3); if (y < HH) setTimeout(step, 0); else fin(); };
  step();
}
// l'image d'un croiseur entamé ou d'un morceau : la texture d'origine, découpée selon les cases qui restent, et par-dessus ce qui a
// changé de couleur (fusion, fissures) ; cells : [[i, j, couleur]] ; i0, j0, W0, H0 : le cadre en cases
let cruMaskC = null;
const cruCopy = t => { const cv = document.createElement('canvas'); cv.width = t.width; cv.height = t.height; const g = cv.getContext('2d'); if (g) g.drawImage(t, 0, 0); return cv; }; // (la texture reste à part : les morceaux y seront découpés)
function cruCompose(T, cells, i0, j0, W0, H0, out, mask = null) { // mask : masque lissé déjà fait pour ces cases (sinon calculé)
  const K = T.K, HW = W0 * K, HH = H0 * K, cv = out && out.width === HW && out.height === HH ? out : document.createElement('canvas'); if (cv !== out) { cv.width = HW; cv.height = HH; }
  const g = cv.getContext('2d'); if (!g) return cv; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, HW, HH);
  g.imageSmoothingEnabled = false; g.drawImage(T.tex, i0 * K, j0 * K, HW, HH, 0, 0, HW, HH);
  const mk = mask && mask.width === HW && mask.height === HH ? mask : cruMask(cells, i0, j0, W0, H0, K, null);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(mk, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  for (const [i, j, cc] of cells) { const o = T.col.get(i * 1000 + j); if (o === undefined || o === cc) continue; // fusion, fissure… : une tache ronde de cette couleur
    g.fillStyle = `rgba(${cc},0.92)`; g.beginPath(); g.arc((i - i0 + 0.5) * K, (j - j0 + 0.5) * K, K * 0.78, 0, Math.PI * 2); g.fill(); }
  g.globalCompositeOperation = 'source-over'; return cv;
}
function cruRender(c) { // l'image, la grille et les points de contact, d'après les cases qui restent (le croiseur peut être entamé)
  const gw = c.gw, gh = c.gh, cv0 = document.createElement('canvas'); cv0.width = gw; cv0.height = gh; const g = cv0.getContext('2d');
  if (g) { const im = g.createImageData(gw, gh); for (const [i, j, col] of c.cells) { const [r, gg, b] = col.split(',').map(Number), k = (j * gw + i) * 4; im.data[k] = r; im.data[k + 1] = gg; im.data[k + 2] = b; im.data[k + 3] = 255; } g.putImageData(im, 0, 0); }
  const hd = c.tex ? (c.cells.length === c.n0 && !c.cells.some(([i, j, cc]) => c.tex.col.get(i * 1000 + j) !== cc) ? cruCopy(c.tex.tex) : cruCompose(c.tex, c.cells, 0, 0, gw, gh, null)) : c.thumb && c.sk >= CRU_SKIN.length ? elPaintThumb(c, cv0) : cv0; infCruAll.push(hd); c.cv = hd; // (texture pas encore prête : l'image simple, quelques instants)
  c.grid = new Set(c.cells.map(([i, j]) => i * 1000 + j));
  { const P = []; for (const [i, j] of c.cells) { if (c.grid.has((i + 1) * 1000 + j) && c.grid.has((i - 1) * 1000 + j) && c.grid.has(i * 1000 + j + 1) && c.grid.has(i * 1000 + j - 1)) continue;
      for (const [a, b] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) P.push([(a / gw - 0.5) * c.len, (b / gh - 0.5) * c.wd]); }
    c.hull = cruConvex(P);
    const SL = 7, sl = new Map(); for (const [i, j] of c.cells) { const k = Math.floor(i / SL); let a = sl.get(k); if (!a) sl.set(k, a = []); a.push([(i / gw - 0.5) * c.len, (j / gh - 0.5) * c.wd], [((i + 1) / gw - 0.5) * c.len, ((j + 1) / gh - 0.5) * c.wd], [(i / gw - 0.5) * c.len, ((j + 1) / gh - 0.5) * c.wd], [((i + 1) / gw - 0.5) * c.len, (j / gh - 0.5) * c.wd]); }
    c.hulls = [...sl.values()].map(cruConvex).filter(h => h.length >= 3); } // silhouette (enveloppe convexe), et par tranches de 7 colonnes : son ombre suit ses creux
  c.colHW = new Array(gw).fill(0); for (const [i, j] of c.cells) c.colHW[i] = Math.max(c.colHW[i], Math.abs((j + 0.5) / gh - 0.5) * c.wd); // demi-largeur de chaque tranche (la lentille d'arrivée a sa forme)
  c.eng = c.eng.filter(([u, v]) => c.grid.has(Math.floor(u * gw) * 1000 + Math.floor((v + 1) / 2 * gh)));
  const step = Math.max(1, Math.round(c.cells.length / 120));
  c.pts = c.cells.filter((q, k) => k % step === 0).map(([i, j]) => [((i + 0.5) / gw - 0.5) * c.len, (((j + 0.5) / gh) - 0.5) * c.wd]); // points de contact (coque)
}
const cruV = c => [Math.cos(c.a) * c.sp + (c.dvx || 0), Math.sin(c.a) * c.sp + (c.dvy || 0)]; // sa vitesse (avance + dérive après un choc)
const cruLocal = (c, x, y) => { const dx = x - c.x, dy = y - c.y, ca = Math.cos(c.a), sa = Math.sin(c.a); return [dx * ca + dy * sa, -dx * sa + dy * ca]; };
function cruGapAt(k, x, y) { // distance (m) entre un point et la coque du croiseur k du niveau (0 dedans ; Infinity s'il n'est pas là)
  const c = infCru.find(q => q.k === k); if (!c || c.dead || !c.in || c.out || !c.hull || c.hull.length < 3) return Infinity;
  const [px, py] = cruLocal(c, x, y), H = c.hull, n = H.length; let best = Infinity, pos = 0, neg = 0;
  for (let i = 0; i < n; i++) { const [ax, ay] = H[i], [bx, by] = H[(i + 1) % n], ex = bx - ax, ey = by - ay, cr = ex * (py - ay) - ey * (px - ax); if (cr > 0) pos++; else if (cr < 0) neg++;
    const t = Math.max(0, Math.min(1, ((px - ax) * ex + (py - ay) * ey) / (ex * ex + ey * ey || 1))); best = Math.min(best, Math.hypot(px - ax - t * ex, py - ay - t * ey)); }
  return pos && neg ? best : 0;
}
function cruPredCut(pr, dt) { // la trajectoire prévue touche-t-elle un croiseur (ou une épave) ? elle s'arrête là, croix rouge
  if (!pr || !pr.path || pr.path.length < 2) return pr;
  const cs = infCru.filter(c => !c.dead && c.in && !c.out && c.grid && wt - c.t0 >= CRU_JUMP); if (!cs.length) return pr;
  const tMax = pr.hit ? pr.hit.t : Infinity;
  for (let j = 1; j < pr.path.length; j++) { const t = j * dt; if (t > tMax) break; const [x, y] = pr.path[j];
    for (const c of cs) { const [vx, vy] = cruV(c); if (cruInside(c, x - vx * t, y - vy * t, HULL_R)) return { path: pr.path.slice(0, j + 1), hit: { x, y, t, crash: true, cru: true } }; } }
  return pr;
}
const cruWorld = (c, lx, ly) => { const ca = Math.cos(c.a), sa = Math.sin(c.a); return [c.x + lx * ca - ly * sa, c.y + lx * sa + ly * ca]; };
function cruOnBody(c, b, op) { // où la coque c touche-t-elle l'astre b, tel qu'il est (coupé, creusé) ? g : l'écart, moins op (négatif : contact) ; hx, hy : le point de la coque ; r : le rayon de l'astre à cet endroit ; nx, ny : la pente de sa surface
  let g = 1e9, hx = 0, hy = 0, r = b.r, lx = 0, ly = 0; for (const p of c.pts) { const [x, y] = cruWorld(c, p[0], p[1]), s = surfR(b, x - b.x, y - b.y), e = hyp(x - b.x, y - b.y) - s - op; if (e < g) { g = e; hx = x; hy = y; r = s; lx = p[0]; ly = p[1]; } }
  if (g >= 0 && b.h) for (let k = 0; k < PROF_N; k++) { const a = k / PROF_N * Math.PI * 2, x = b.x + Math.cos(a) * b.h[k], y = b.y + Math.sin(a) * b.h[k]; if (!cruInside(c, x, y, 0)) continue; g = -0.01; hx = x; hy = y; r = b.h[k]; [lx, ly] = cruLocal(c, x, y); break; } // (un angle vif de l'astre, entre deux points de la coque)
  let nx = hx - b.x, ny = hy - b.y; const d = hyp(nx, ny) || 1; nx /= d; ny /= d;
  if (b.h && g < 0) { const a = Math.atan2(ny, nx), e = Math.PI * 2 / PROF_N, P = q => { const u = Math.cos(q), v = Math.sin(q), s = surfR(b, u, v); return [u * s, v * s]; }, [x0, y0] = P(a - e), [x1, y1] = P(a + e), l = hyp(x1 - x0, y1 - y0) || 1, mx = (y1 - y0) / l, my = -(x1 - x0) / l; if (mx * nx + my * ny > 0.2) { nx = mx; ny = my; } }
  return { g, hx, hy, r, nx, ny, lx, ly };
}
function bodyRay(b, x, y, hx, hy) { // distance à laquelle un rayon entre dans la planète b, telle qu'elle est (coupée, creusée) ; -1 : il passe à côté
  const dx = b.x - x, dy = b.y - y, al = dx * hx + dy * hy, off = Math.abs(dx * hy - dy * hx); if (off >= b.r) return -1; const m = Math.sqrt(b.r * b.r - off * off); if (!b.h) return al - m;
  const st = Math.max(1.5, b.r / 45), inn = t => { const u = x + hx * t - b.x, v = y + hy * t - b.y; return hyp(u, v) < surfR(b, u, v); }; for (let t = Math.max(0, al - m); t <= al + m; t += st) if (inn(t)) { let a = t - st, z = t; for (let k = 0; k < 5; k++) { const q = (a + z) / 2; if (inn(q)) z = q; else a = q; } return z; } return -1;
}
function cruInside(c, x, y, m) { // le point (x, y), élargi de m, touche-t-il la coque ?
  if (Math.abs(x - c.x) > c.len * 0.55 + m || Math.abs(y - c.y) > c.len * 0.55 + m) return false;
  const [lx, ly] = cruLocal(c, x, y), cw = c.len / c.gw, ch = c.wd / c.gh, ci = (lx / c.len + 0.5) * c.gw, cj = (ly / c.wd + 0.5) * c.gh, mi = Math.ceil(m / cw), mj = Math.ceil(m / ch);
  if (ci < -mi - 1 || ci > c.gw + mi + 1 || cj < -mj - 1 || cj > c.gh + mj + 1) return false;
  for (let i = Math.floor(ci) - mi; i <= Math.floor(ci) + mi; i++) for (let j = Math.floor(cj) - mj; j <= Math.floor(cj) + mj; j++) { // les cases qui restent (un croiseur entamé a des trous)
    if (!c.grid.has(i * 1000 + j)) continue; const dx = (i + 0.5 - ci) * cw, dy = (j + 0.5 - cj) * ch; if (dx * dx + dy * dy <= (m + cw) * (m + cw)) return true; }
  return false;
}
// apparition : au moins une fois par zone, quand le vaisseau y avance
function infCruPlan(z) { // quatre croiseurs au plus par zone : une ou deux apparitions, deux croiseurs au plus à chacune (mx)
  const rnd = mulberry32((infSeed * 977 + z * 2654435761 + 31) | 0), n = 1 + (rnd() < 0.6 ? 1 : 0), ev = [];
  const y0 = infZoneB[z], y1 = infZoneB[z + 1], h = y0 - y1;
  for (let k = 0; k < n; k++) ev.push({ z, k, mx: 2, y: y0 - h * (0.12 + 0.7 * (k + rnd()) / n), seed: (rnd() * 2 ** 31) | 0, done: false });
  return ev;
}
// le trajet du vaisseau dans les 4 prochaines secondes (sa vitesse et la gravité) : une apparition ne doit pas le couper de près
function cruPath() { let x = ship.x, y = ship.y, vx = ship.vx, vy = ship.vy; const out = [];
  for (let k = 1; k <= 80; k++) { const [gx, gy] = shipGravity(B, x, y); vx += gx * 0.05; vy += gy * 0.05; x += vx * 0.05; y += vy * 0.05; out.push([x, y, k * 0.05]); } return out; }
function cruSafe(c, path) { // pas de bouclier : le croiseur ne doit couper le trajet que loin devant (2 s et 600 m au moins, de quoi l'éviter)
  if (infShield > 0) return true;
  if (cruInside(c, ship.x, ship.y, HULL_R + 120)) return false;
  for (const [x, y, t] of path) if (cruInside(c, x, y, HULL_R + 40) && (t < 2 || hyp(x - ship.x, y - ship.y) < 600)) return false;
  return true;
}
const cruSkin = seed => ({ seed, sk: (Math.imul(seed ^ (seed >>> 13), 0x9E3779B1) >>> 8) % EL_SKIN.length }); // mode infini : tous les motifs du mode « Élite » (tirés de la graine : le reste du hasard ne change pas)
const cruNew = (o, t0) => { const c = { id: ++infCruId, sh: 0, hitT: -1e9, dead: false, t0, lasT: t0 + 2 + (o.seed % 1000) / 200, ...o }; cruBuild(c); return c; };
function infCruSpawn(e) { // vrai : l'apparition a eu lieu (sinon, on réessaie un peu plus tard)
  const path = cruPath(), keyOf = (k) => e.z + ':' + e.k + ':' + k;
  const rec = infDefi && infDefi.crs ? infDefi.crs.filter(r => r[0] === e.z && r[1] === e.k) : null;
  if (rec) { // défi : exactement les croiseurs de celui qui l'a lancé (au même endroit) ; ils attendent que le trajet soit dégagé
    const list = rec.map(r => cruNew({ x: r[3], y: r[4], a: r[5] / 1000, len: r[6], m: r[7], pal: r[8], ...(r[13] >= 0 ? { sk: r[13] } : {}) /* (anciens défis : habillage d'origine) */, v: r[9], seed: r[10], sp: r[11] / 10, las: CRU_LASER[r[12]] }, wt));
    if (!list.every(c => cruSafe(c, path)) && (e.wait = (e.wait || 0) + 1) < 600) { for (const c of list) infCruAll.splice(infCruAll.indexOf(c.cv), 1), freeCv(c.cv); return false; }
    list.forEach((c, k) => { c.t0 = wt + k * 0.35; c.lasT = c.t0 + 3; infCru.push(c); infCruLog.set(keyOf(k), c); });
    return true;
  }
  const rnd = mulberry32(e.seed), cnt = Math.min(e.mx || 2, rnd() < 0.45 ? 1 : 2), vis = (H - (bandTop - 25)) / baseScale;
  for (let k = 0; k < cnt; k++) {
    const big = rnd(), len = big < 0.6 ? 200 + rnd() * 110 : big < 0.9 ? 310 + rnd() * 90 : 400 + rnd() * 70, miss = rnd() < 0.25; // une sortie sur quatre est ratée : là où il tombe, tant pis
    const c = cruNew({ x: 0, y: 0, a: 0, len, m: Math.floor(rnd() * CRU_MODELS.length), pal: Math.floor(rnd() * EL_PAL.length), v: Math.floor(rnd() * 4), ...cruSkin((rnd() * 2 ** 31) | 0), sp: 4 + rnd() * 10, las: CRU_LASER[Math.floor(rnd() * CRU_LASER.length)] }, wt + k * 0.35);
    const hits = () => B.some(o => o && !o.gone && hyp(o.x - c.x, o.y - c.y) < o.r + c.len * 0.6 && c.pts.some(([lx, ly]) => { const [x, y] = cruWorld(c, lx, ly); return hyp(x - o.x, y - o.y) < o.r + 40; }));
    const near = () => infCru.some(o => !o.dead && hyp(o.x - c.x, o.y - c.y) < (o.len + c.len) * 0.55);
    // où : 10 % derrière le vaisseau (à l'écran), 50 % à l'écran devant lui (au-dessus des commandes), 40 % hors de l'écran, sur le chemin à venir
    const yTop = -oy / scale, yBot = (H - oy) / scale, zr = rnd(), zone = zr < 0.1 && yBot - ship.y > 60 ? 0 : zr < 0.6 ? 1 : 2; // (derrière : jusqu'au bas de l'écran)
    const place = () => zone === 0 ? [ship.y + 40 + rnd() * (yBot - ship.y - 40), -60, WORLD_W + 60] : zone === 1 ? [yTop + (rnd() < 0.75 ? rnd() * 0.4 : rnd()) * (ship.y - yTop), -60, WORLD_W + 60] /* plutôt en haut de l'écran : le temps de réagir */ : [yTop - 200 - rnd() * 2400, -100, WORLD_W + 100];
    let ok = false;
    for (let t = 0; t < 24 && !ok; t++) {
      const [py, x0, x1] = place(); c.x = x0 + rnd() * (x1 - x0); c.y = py; c.a = rnd() * Math.PI * 2;
      ok = cruSafe(c, path) && !near() && (miss || t > 16 || !hits());
    }
    if (!ok) { infCruAll.splice(infCruAll.indexOf(c.cv), 1); freeCv(c.cv); continue; }
    infCru.push(c); infCruLog.set(keyOf(k), c);
  }
  return true;
}
function infCruPack() { // pour le défi : chaque croiseur apparu (zone, apparition, rang, position, orientation, modèle…)
  const out = []; for (const [key, c] of infCruLog) { const [z, k, j] = key.split(':').map(Number);
    out.push([z, k, j, Math.round(c.x), Math.round(c.y), Math.round(c.a * 1000), Math.round(c.len), c.m, c.pal, c.v, c.seed, Math.round(c.sp * 10), Math.max(0, CRU_LASER.indexOf(c.las)), c.sk ?? -1]); }
  return out;
}
function cruFree() { // dessins des croiseurs disparus (sauf ceux que la 4ᵉ dimension garde)
  const live = new Set(infCru.map(c => c.cv)); for (const h of infHist) if (h.g && h.g.cr) for (const c of h.g.cr) live.add(c.cv);
  infCruAll = infCruAll.filter(c => { if (live.has(c)) return true; freeCv(c); return false; });
}
function infCruTick() {
  if (!cruOn() || !launched || !B) return;
  cruFxTick(); cruWreckTick(); cruBeltTick(); cruRockTick(); cruWreckRings(); cruMeltTick(); cruRunTick(); cruCkTick(); cruWreckLife(); cruPairsTick();
  // partie finie : une fois sur cinq, d'autres croiseurs continuent d'arriver, pas loin de l'endroit de la mort
  if (infMode && state === 'lost' && !infRewind) {
    if (infCruPost === undefined) infCruPost = Math.random() < 0.2 ? { n: 2 + Math.floor(Math.random() * 3), next: wt + 1.5 + Math.random() * 2, x: ship.x, y: ship.y } : null;
    if (infCruPost && infCruPost.n > 0 && wt >= infCruPost.next) {
      const P = infCruPost, cnt = Math.random() < 0.6 ? 1 : 2; P.n--; P.next = wt + 2.5 + Math.random() * 3;
      for (let k = 0; k < cnt; k++) { const r = 250 + Math.random() * 650, an = Math.random() * Math.PI * 2, big = Math.random(), Z = infEndBox, by = baseOy - camY * baseScale, kx = v => Z ? Math.max((Z.x - baseOx) / baseScale + 60, Math.min((Z.x + Z.w - baseOx) / baseScale - 60, v)) : v, ky = v => Z ? Math.max((Z.y - by) / baseScale + 60, Math.min((Z.y + Z.h - by) / baseScale - 60, v)) : v; // (dans la zone qu'on voit)
        infCru.push(cruNew({ x: kx(P.x + Math.cos(an) * r), y: ky(P.y + Math.sin(an) * r * 0.8), a: Math.random() * Math.PI * 2, len: big < 0.6 ? 200 + Math.random() * 110 : big < 0.9 ? 310 + Math.random() * 90 : 400 + Math.random() * 70,
          m: Math.floor(Math.random() * CRU_MODELS.length), pal: Math.floor(Math.random() * EL_PAL.length), v: Math.floor(Math.random() * 4), ...cruSkin((Math.random() * 2 ** 31) | 0), sp: 4 + Math.random() * 10, las: CRU_LASER[Math.floor(Math.random() * CRU_LASER.length)] }, wt + k * 0.4)); }
    }
  } else if (state === 'play') infCruPost = undefined;
  // zones : le plan des apparitions, puis chaque apparition quand le vaisseau arrive à sa hauteur
  if (infMode) for (let z = 1; z <= infZone + 1 && infZoneB[z + 1] !== undefined; z++) if (!infCruZ[z]) infCruZ[z] = infCruPlan(z); // (à partir de la zone 2 affichée)
  if (infMode && !ship.dead && state === 'play') for (const z in infCruZ) for (const e of infCruZ[z]) if (!e.done && ship.y < e.y && wt > 3) e.done = infCruSpawn(e);
  const D = L._dyn, yGone = !infMode ? worldH(L) + 4000 : (state === 'lost' ? Math.min(ship.y, infTopY) : ship.y) + (H - (bandTop - 25)) / baseScale + 1500;
  if (L.cru) cruStage();
  if (L.cru && L.ev) cruBurnTick();
  for (const c of infCru) {
    if (c.dead) continue;
    const age = wt - c.t0; if (age < 0) continue;
    if (c.lv2 && cruHyper(c)) continue; // niveau de l'éditeur : départ en vitesse lumière, retour
    if (age >= CRU_JUMP && !c.in) c.in = true;
    if (!c.in) continue;
    c.inLens = false;
    if (c.suck) { cruSuckStep(c); continue; } // aspiré par une étoile : il suit son canal en spirale et s'y désagrège
    { const [vx, vy] = cruV(c); c.x += vx * DT; c.y += vy * DT; if (c.w) c.a += c.w * DT;
      if (c.ck && !c.el) { const k = Math.exp(-0.45 * DT); c.dvx = (c.dvx || 0) * k; c.dvy = (c.dvy || 0) * k; c.w = (c.w || 0) * k; } } // (après un choc doux, ses moteurs le ramènent peu à peu : il revient cogner au même endroit) // il glisse lentement vers l'avant (et dérive, s'il a été percuté)
    if (c.y > yGone) { c.dead = true; c.gone = true; c.away = true; continue; }
    // une étoile (ou un trou noir) : comme le vaisseau et les astres. Dans sa zone de décomposition, il est attiré, chauffe et
    // s'effrite peu à peu du côté de l'étoile (ses pixels filent dans le canal en spirale) ; dans sa zone d'aspiration (ou à son
    // contact), il est happé : il suit le canal en spirale, part en vrille et s'y désagrège entièrement
    for (const S of B) {
      if (!S || S.gone || !S.star) continue;
      const za = Math.max(S.za || 0, S.r * 1.02), dz = Math.max(za, zoneOf(L, S.i, 'dz') * S.r), d = hyp(S.x - c.x, S.y - c.y); if (d - c.len * 0.55 > dz) continue;
      const ux = (S.x - c.x) / (d || 1), uy = (S.y - c.y) / (d || 1), u = Math.max(0, Math.min(1, 1 - (d - c.len * 0.5 - za) / Math.max(1, dz - za)));
      if (!S.bh && !c.el && d - c.len * 0.55 < za && c.pts.some(([lx, ly]) => { const [x, y] = cruWorld(c, lx, ly); return hyp(x - S.x, y - S.y) < za; })) { // happé : comme un astre, il s'enfonce lentement dans l'étoile et n'y perd que ce qui y entre
        cruStarPull(c, S); if ((c.id + Math.round(wt / DT)) % 4 === 0) cruStarEat(c, S, 4 * DT); break; }
      if (cruNoG.has(c.id)) { // « Sans gravité » (éditeur) : rien ne l'attire ni ne l'use à distance ; il reste en place, et seul ce qui est dans la lentille (ou dans l'étoile) est désagrégé
        const R = S.bh ? S.r * INF_LENS : S.r * 1.15;
        if ((c.id + Math.round(wt / DT)) % 4 === 0 && c.cells.some(([i, j]) => { const [x, y] = cruWorld(c, ((i + 0.5) / c.gw - 0.5) * c.len, ((j + 0.5) / c.gh - 0.5) * c.wd); return hyp(x - S.x, y - S.y) < R; })) (S.bh ? cruLensEat : cruStarEat)(c, S, 4 * DT);
        if (c.dead) break; continue; }
      if (S.bh) { // trou noir : la lentille l'attire, le ronge de façon irrégulière et le casse en morceaux (cruLensEat)
        const RL = S.r * INF_LENS; c.inLens = d - c.len * 0.55 < RL && c.pts.some(([lx, ly]) => { const [x, y] = cruWorld(c, lx, ly); return hyp(x - S.x, y - S.y) < RL; });
        if (c.inLens) { c.lensed = true; cruLensPull(c, S); } else { const acc = 4 + 30 * u * u; c.dvx = (c.dvx || 0) + ux * acc * DT; c.dvy = (c.dvy || 0) + uy * acc * DT; }
        if ((c.id + Math.round(wt / DT)) % 4 === 0) cruLensEat(c, S, 4 * DT);
        break; }
      const acc = 4 + 30 * u * u; c.dvx = (c.dvx || 0) + ux * acc * DT; c.dvy = (c.dvy || 0) + uy * acc * DT;
      if (d - c.len * 0.55 < za && c.pts.some(([lx, ly]) => { const [x, y] = cruWorld(c, lx, ly); return hyp(x - S.x, y - S.y) < za; })) { cruSuck(c, S); break; }
      if ((c.id + Math.round(wt / DT)) % 4 === 0) cruErode(c, S, c.cells.length * 0.004 * (0.2 + u * u) * 4 * DT * 60 / 60 + (Math.random() < 0.3 + u ? 1 : 0), 4 * DT); // décomposition : il s'effrite côté étoile
      break;
    }
    if (c.dead || c.suck || c.inLens) continue; // (dans la lentille d'un trou noir : il ne tire plus)
    // l'environnement : un astre, une étoile, un trou noir ou une ceinture qui touche la coque le détruit
    for (let b of B) {
      if (!b || b.gone || b.star || hyp(b.x - c.x, b.y - c.y) > b.r + c.len * 0.55) continue; // (les étoiles : voir plus haut)
      if (c.el && !b.bh && !c.out && elSafe(c.el)) continue; // (bouclier 4D : voir elBounce)
      let hx = 0, hy = 0;
      if (b.h && (c.el || infMode)) { const T = cruOnBody(c, b, c.len / c.gw); if (T.g >= 0) continue; b = { ...b, r: T.r, T }; hx = T.hx; hy = T.hy; } // astre creusé ou coupé : sa vraie surface, à l'endroit du contact (et non le cercle qui l'entoure)
      if (b.T || c.pts.some(([lx, ly]) => { const [x, y] = cruWorld(c, lx, ly); hx = x; hy = y; return hyp(x - b.x, y - b.y) < b.r + c.len / c.gw; })) { // l'astre entame la coque, au fur et à mesure qu'il avance
        const nc = c.cells.length, sf = c.el && !b.bh ? elBump(c, b) : cruSoft(c, b, hx, hy); if (sf && c.el) elRock(c, b, nc); if (sf === 1) break; if (sf === 2) continue; // choc doux : la coque se fissure seulement (voir cruSoft)
        cruImpact(c, b, hx, hy);
        const d = hyp(hx - b.x, hy - b.y) || 1, nx = (hx - b.x) / d, ny = (hy - b.y) / d;
        cruBreak(c, b.x + nx * b.r, b.y + ny * b.r, hyp(cruV(c)[0] - (b.vx || 0), cruV(c)[1] - (b.vy || 0)) + CRU_HIT, nx, ny, b); if (c.el) elRock(c, b, nc); break; }
    }
    if (c.dead) continue;
    if (c.el) elRocks(c); // « Élite » : les rochers d'une ceinture ricochent sur la coque, sans l'abîmer (ceux encore en place sont arrachés, voir cruBeltTick)
    else if ((c.id + Math.round(wt / DT)) % 6 === 0 && L.belts && L.belts.length) for (let k = 0; k < c.pts.length; k += 3) { const [x, y] = cruWorld(c, c.pts[k][0], c.pts[k][1]); if (inBelt(B, x, y)) { knockBelt(x, y, cruV(c)[0], cruV(c)[1]); c.belt = true; cruBreak(c, x, y, 70, 0, 0, null); break; } }
    if (c.dead) continue;
    if ((c.id + Math.round(wt / DT)) % 3 === 0) cruRings(c.pts, c.x, c.y, c.len, cruV(c)[0], cruV(c)[1], c.len / c.gw, (lx, ly) => cruWorld(c, lx, ly));
    if (!c.el) for (const r of flyRocks) { // un caillou projeté (ceinture percutée) qui frappe la coque
      if (r.dead || Math.abs(r.x - c.x) > c.len * 0.6 || Math.abs(r.y - c.y) > c.len * 0.6 || !cruInside(c, r.x, r.y, r.r)) continue;
      r.dead = true; c.belt = true; cruBreak(c, r.x, r.y, hyp(r.vx - cruV(c)[0], r.vy - cruV(c)[1]) + 30, 0, 0, null); break; }
    if (c.dead) continue;
    // le joueur
    if (!ship.dead && state === 'play' && hyp(ship.x - c.x, ship.y - c.y) < c.len * 0.6 + 20 && cruInside(c, ship.x, ship.y, HULL_R)) {
      const now = performance.now();
      if (infRage) { iZ('cr'); cruBreak(c, ship.x, ship.y, Math.max(200, hyp(ship.vx, ship.vy)), 0, 0, null); infMood('😈'); }
      else if (now < c.hitT + 700) { /* il finit de rebondir */ }
      else if (infShield > 0) { // bouclier contre bouclier
        c.hitT = now; infShield--; infShieldBelt = null; infGraceT = now + 700; infMood('🤕'); if (!infCruGot.has(c.id)) { infCruGot.add(c.id); iZ('cr'); infG4Add(1 / 3); } // traversé avec un bouclier : un tiers de la jauge 4D (une fois par croiseur, morceaux compris)
        cruSlice(c); // traversé avec un bouclier : coupé net en deux
      } else { // la coque, au point de choc : le vaisseau s'y écrase et ses éclats rebondissent dessus
        const [cvx, cvy] = cruV(c), rvx = ship.vx - cvx, rvy = ship.vy - cvy, rl = hyp(rvx, rvy) || 1, R = 4000, hn = [-rvx / rl, -rvy / rl], hc = c.cells[Math.floor(c.cells.length / 2)];
        infCruHitBd = { x: ship.x - hn[0] * (R - HULL_R * 0.6), y: ship.y - hn[1] * (R - HULL_R * 0.6), r: R, vx: cvx, vy: cvy, rgb: hc ? hc[2] : '150,150,160' };
        cruDent(c); lose('croiseur'); infCruHitBd = null; } // percuté sans bouclier : la coque est marquée par l'impact, il dérive (à très grande vitesse, cassé en deux)
    }
    if (c.dead) continue;
    // deux croiseurs ne se traversent pas : au contact (ou apparus l'un sur l'autre), tous deux se brisent
    for (const o of infCru) { if (o === c || o.dead || !o.in || Math.abs(o.x - c.x) > (o.len + c.len) * 0.55 || Math.abs(o.y - c.y) > (o.len + c.len) * 0.55 || (c.el && o.el && (elSafe(c.el) || elSafe(o.el)))) continue; // (« Élite » : contact avec un bouclier 4D, voir elShips)
      let px = 0, py = 0, hit = c.pts.some(([lx, ly]) => { [px, py] = cruWorld(c, lx, ly); return cruCellHit(o, px, py); }) || o.pts.some(([lx, ly]) => { [px, py] = cruWorld(o, lx, ly); return cruCellHit(c, px, py); });
      if (!hit) continue; if (c.el && o.el && elSide(c.el, o.el)) { if (c.dead) break; continue; } // (« Élite » : flancs à basse vitesse)
      if (cruPair(c, o, px, py)) { if (c.el && o.el) elClash(c.el, o.el); break; } // choc doux : comme contre un astre, les deux coques se fissurent peu à peu
      if (c.el && o.el) elClash(c.el, o.el); const [ax, ay] = cruV(c), [bx, by] = cruV(o), rv = hyp(ax - bx, ay - by) + CRU_HIT;
      if (rv - CRU_HIT >= CRU_FAST) { const [dc, dO] = cruRam(cruMass(c), [ax, ay], cruMass(o), [bx, by]), l = rv - CRU_HIT, hx = (ax - bx) / l, hy = (ay - by) / l; cruBreak(c, px, py, rv, -hx, -hy, null, false, dc); cruBreak(o, px, py, rv, hx, hy, null, false, dO); break; } // lancés l'un contre l'autre : ils s'enfoncent l'un dans l'autre, sans rebondir
      cruBreak(c, px, py, rv, 0, 0, null); cruBreak(o, px, py, rv, 0, 0, null); break; }
    if (c.dead) continue;
    // laser : au hasard, droit devant ; s'il rencontre une planète ou une lune, il la coupe net
    if (wt > c.lasT && !(c.lv2 && !c.lv2.las)) {
      c.lasT = wt + (c.lv2 ? c.lv2.li : 5 + Math.random() * 9);
      if (c.lv2 || Math.random() < 0.5) {
        const hx = Math.cos(c.a), hy = Math.sin(c.a), l = { x0: c.x + hx * c.len / 2, y0: c.y + hy * c.len / 2, hx, hy, x1: 0, y1: 0, t0: wt, rgb: c.las, cid: c.id, len: 2600, nB: L.planets.length, cutB: [], key: c.id + ':' + wt };
        infLasers.push(l); lasRay(l);
      }
    }
  }
  // lasers : brefs ; ils tuent le joueur qui passe dedans
  infLasers = infLasers.filter(l => wt - l.t0 < 0.8); if (infSaws.length) sawTick();
  for (const l of infLasers.slice()) {
    const c = infCru.find(o => o.id === l.cid); if (l.el) elLas(l, c); else if (c && !c.dead) { l.hx = Math.cos(c.a); l.hy = Math.sin(c.a); l.x0 = c.x + l.hx * c.len / 2; l.y0 = c.y + l.hy * c.len / 2; }
    if (l.hx === undefined) { const d = hyp(l.x1 - l.x0, l.y1 - l.y0) || 1; l.hx = (l.x1 - l.x0) / d; l.hy = (l.y1 - l.y0) / d; l.nB = 0; l.cutB = []; l.key = l.cid + ':' + l.t0; } // (laser d'avant : 4D)
    lasRay(l);
    if (!ship.dead && state === 'play' && !infRage) {
      if (!l.hit && lasPt(l, ship.x, ship.y) < HULL_R + 3) {
        if (infShield > 0) { l.hit = true; infShield--; infShieldBelt = null; infMood('🤕'); flashes.push({ x: ship.x, y: ship.y, r: 70, t0: performance.now(), rgb: l.rgb, dur: 450 }); } // le bouclier encaisse le rayon, et il est détruit
        else lose('laser'); } }
    if ((l.stop === 'star' || l.stop === 'astre') && Math.random() < 0.7) particles.push({ x: l.x1, y: l.y1, vx: (Math.random() - 0.5) * 80, vy: (Math.random() - 0.5) * 80, life: 0.5, max: 0.5, rgb: l.rgb, sz: 1.2 });
  }
  // planètes touchées : elles se consument lentement, jusqu'à une texture morte
  for (const [i, s] of infBurn) {
    if (s.done || wt < s.t0) continue;
    const b = B[i]; if (!b || b.gone) continue;
    if (Math.random() < 0.25) { const a = Math.random() * Math.PI * 2; particles.push({ x: b.x + Math.cos(a) * b.r, y: b.y + Math.sin(a) * b.r, vx: Math.cos(a) * 12, vy: Math.sin(a) * 12, life: 1.2, max: 1.2, rgb: s.rgb, sz: 1 }); }
    if (wt - s.t0 >= 7) { s.done = true; cruKill(i, s.rgb); }
  }
  // le gaz violet : le traverser remplit la jauge 4D
  if (infMode && infG4 < 1 && !ship.dead) for (const q of particles) if (q.g4 && q.life > 0 && Math.abs(q.x - ship.x) < 26 && Math.abs(q.y - ship.y) < 26) {
    infG4Add(q.g4); q.life = 0; q.g4 = 0;
  }
  if (L.cru) for (const c of infCru) if (c.dead && c.lv2 && !c.away) (L._cruK = L._cruK || {})[c.k] = true; // objectif « Détruire un croiseur »
  if (infCru.some(c => c.dead)) { infCru = infCru.filter(c => !c.dead); cruFree(); }
  else if (infCruAll.length > infCru.length * 3 + 20) cruFree(); // (images des croiseurs entamés)
}
function cruKill(i, rgb) { // la planète consumée : roche morte, fissures de la couleur du laser
  const p = L.planets[i], h = (rgb.split(',').map(Number)), acc = '#' + h.map(v => Math.round(v * 0.8).toString(16).padStart(2, '0')).join('');
  if (!infMode && !p._sk0) Object.defineProperty(p, '_sk0', { value: { ...(p.skin ? { skin: p.skin } : {}), ...(p.pal ? { pal: p.pal } : {}) }, configurable: true, enumerable: false });
  p.skin = 'cendre'; p.pal = ['#2b2826', '#3a3633', '#161413', acc];
  freeCv(textures[i]); freeCv(nightTex[i]); if (globeMaps[i]) freeCv(globeMaps[i].c); textures[i] = null; nightTex[i] = null; globeMaps[i] = null; bodyRGB[i] = undefined; if (infNear(i)) infPaint(i);
}
// dessin (coordonnées du monde, sous le vaisseau)
function infCruDraw() { // mode Niveaux : chaque coque passe par le calque des objets, où elle prend l'obscurité des ombres (lueurs et feux par-dessus)
  if (L.cru) cruWarnDraw();
  if (!infCru.length && !infLasers.length && !infSaws.length && !infBurn.size) return;
  const now = performance.now();
  for (const [i, s] of infBurn) { // la planète se consume : une lueur de la couleur du laser qui gagne puis s'éteint sur la roche morte
    const b = B[i]; if (!b || b.gone || wt < s.t0) continue;
    const k = Math.min(1, (wt - s.t0) / 7), al = s.done ? Math.max(0, 1 - (wt - s.t0 - 7) / 2) : 0.15 + 0.55 * k; if (al <= 0) continue;
    const g = ctx.createRadialGradient(b.x, b.y, b.r * (1 - k * 0.9), b.x, b.y, b.r * 1.05); g.addColorStop(0, `rgba(${s.rgb},0)`); g.addColorStop(0.7, `rgba(${s.rgb},${al * 0.6})`); g.addColorStop(1, `rgba(${s.rgb},0)`);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 1.05, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  for (const c of infCru) {
    if (c.dead) continue;
    const age = wt - c.t0; if (age < 0) continue;
    if (eliteMode && !elOn(c.x, c.y, c.len * (c.out || age < CRU_JUMP ? 9 : 0.75))) continue; // (hors de la vue : rien à dessiner)
    const sh = !infMode && !eliteMode && age >= CRU_JUMP * 0.55 && c.hull ? objShade(B, [[c.x, c.y], ...c.hull.map(([lx, ly]) => cruWorld(c, lx, ly))], c) : { d: 0 }; c.shD = sh.d || 0; // tout entier à l'ombre (ou à la lumière) : assombri directement ; à cheval sur une ombre : par le calque
    const rb = c.len * (c.out ? 11 : age < CRU_JUMP ? 4.6 : 0.62), ol = sh.mix ? objLayerBegin([c.x - rb, c.y - rb, c.x + rb, c.y + rb], false) : null, lay = ol && ol.g;
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
    if (c.out) { // départ en vitesse lumière : il s'étire et file droit devant, en accélérant
      const f = Math.min(1, (wt - c.tOut) / (c.vif ? CRU_JUMP * 0.45 : CRU_LEAVE * 0.75)), g = f ** 3, st = 1 + (c.vif ? 2.2 : 2.4) * g, fw = c.len * (c.vif ? 3.2 : 7) * g; /* (vif : accueil « Élite », il repart exactement comme il est arrivé) */ if (f >= 1) { if (ol) objLayerEnd(ol); ctx.restore(); continue; }
      { const gg = lay || ctx; if (lay) lay.setTransform(ctx.getTransform()); gg.globalAlpha = Math.min(1, (1 - f) * 2.2); gg.imageSmoothingEnabled = true; // (il part éclairé et assombri comme il l'était à l'arrêt)
        cruShadedDraw(gg, c, c.cv, -c.len / 2 + fw, -c.wd / 2, c.len * st, c.wd, c.x, c.y, c.a, lay ? 0 : c.shD, c.len); gg.globalAlpha = 1; if (lay) objLayerEnd(ol); }
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3 * g * (1 - f); ctx.drawImage(c.cv, -c.len / 2 + fw * 0.4, -c.wd / 2, c.len * st * 1.5, c.wd); ctx.restore(); continue;
    }
    if (age < CRU_JUMP) { // sortie de vitesse lumière : d'abord l'espace qui se déforme (lentille), puis le vaisseau qui se matérialise, à peine étiré
      const e = age / CRU_JUMP; if (e < 0.55) { // invisible : sa face éclairée est déjà préparée, là où il va s'arrêter
        if (!infMode) { const pg = cruPrepG(); pg.setTransform(ctx.getTransform()); cruShadedDraw(pg, c, c.cv, -c.len / 2, -c.wd / 2, c.len, c.wd, c.x, c.y, c.a); }
        ctx.restore(); continue; }
      const f = (e - 0.55) / 0.45, g = (1 - f) ** 3, back = c.len * 3.2 * g, st = 1 + 2.2 * g; // il arrive très vite de l'arrière et freine net à sa place
      { const gg = lay || ctx; if (lay) lay.setTransform(ctx.getTransform()); gg.globalAlpha = Math.min(1, f * 2.2); gg.imageSmoothingEnabled = true; // (il se matérialise déjà éclairé et assombri comme à l'arrêt)
        cruShadedDraw(gg, c, c.cv, c.len / 2 - back - c.len * st, -c.wd / 2, c.len * st, c.wd, c.x, c.y, c.a, lay ? 0 : c.shD, c.len); gg.globalAlpha = 1; if (lay) objLayerEnd(ol); }
      ctx.globalAlpha = Math.min(1, f * 2.2);
      if (g > 0.02) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.25 * g; ctx.drawImage(c.cv, c.len / 2 - back * 1.6 - c.len * st * 1.4, -c.wd / 2, c.len * st * 1.4, c.wd); } // traînée de mouvement
      ctx.restore(); continue;
    }
    if (lay) { lay.save(); lay.setTransform(ctx.getTransform()); cruStarClip(lay, c.x, c.y, c.a, c.len * 0.6); lay.globalAlpha = 1; lay.imageSmoothingEnabled = true; cruShadedDraw(lay, c, c.cv, -c.len / 2, -c.wd / 2, c.len, c.wd, c.x, c.y, c.a); lay.restore(); objLayerEnd(ol); cruGlow(c, now); ctx.restore(); continue; }
    cruStarClip(ctx, c.x, c.y, c.a, c.len * 0.6); ctx.imageSmoothingEnabled = true; cruShadedDraw(ctx, c, c.cv, -c.len / 2, -c.wd / 2, c.len, c.wd, c.x, c.y, c.a, c.shD);
    cruGlow(c, now);
    ctx.restore();
  }
  if (infSaws.length) sawDraw(now); if (homeBg && elVis.q) elVisDraw(now);
  for (const l of infLasers) { // laser : bref, intense
    const e = (wt - l.t0) / 0.8, al = Math.sin(Math.PI * Math.min(1, e)), w = 3 + 4 * al;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = `rgba(${l.rgb},${0.35 * al})`; ctx.lineWidth = w * 3; ctx.beginPath(); lasTrace(l.P || [[l.x0, l.y0], [l.x1, l.y1]]); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.85 * al})`; ctx.lineWidth = w * 0.6; ctx.stroke(); ctx.restore();
  }
}
const lasTrace = P => P.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
function cruGlow(c, now) { // réacteurs et feu de position (ils brillent : pas assombris par les ombres)
    ctx.globalCompositeOperation = 'lighter';
    for (const [u, v] of c.eng) { const x = (u - 0.5) * c.len - c.len * 0.015, y = v * c.wd / 2, r = c.len * 0.045 * (0.85 + 0.15 * Math.sin(now / 90 + u * 40)); // réacteurs
      const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(190,230,255,.9)'); g.addColorStop(1, 'rgba(90,150,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    if (!c.mort && Math.sin(now / 400 + c.id) > 0.6) { ctx.fillStyle = 'rgba(255,80,70,.9)'; const s = Math.max(1.5, c.len / 120); ctx.beginPath(); ctx.arc(c.len * 0.42, 0, s * 0.6, 0, Math.PI * 2); ctx.fill(); } // feu de position
    ctx.globalCompositeOperation = 'source-over';
}
// jauge 4D : comme Gamma, côté droit, collée à la jauge de gravité
function infG4Hud() {
  const now = performance.now(), rw = infRewind && infRewind.ph === 'back', gb = { x: W - 26 - 14, y: bandTop - 150, w: 12, h: 120 }, ih = gb.h - 4;
  const k = rw ? Math.max(0, 1 - infRewind.t / INF_RW_DUR) : infTime4D ? 1 : infG4, fh = ih * k, full = infTime4D || rw;
  if (full) { const al = 0.35 + 0.25 * Math.sin(now / (rw ? 90 : 300)); ctx.save(); ctx.shadowColor = '#b48cff'; ctx.shadowBlur = 12; ctx.strokeStyle = `rgba(190,150,255,${al})`; ctx.lineWidth = 2; ctx.strokeRect(gb.x - 1, gb.y - 1, gb.w + 2, gb.h + 2); ctx.restore(); }
  ctx.fillStyle = full ? `rgba(205,175,255,${0.85 + 0.15 * Math.sin(now / 150)})` : 'rgba(188,155,250,.95)'; ctx.fillRect(gb.x + 2, gb.y + 2 + ih - fh, gb.w - 4, fh);
  ctx.strokeStyle = '#c9a8ff'; ctx.lineWidth = 1.5; ctx.strokeRect(gb.x, gb.y, gb.w, gb.h);
  if (!full) { ctx.fillStyle = '#e6d8ff'; ctx.font = `600 11px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText('4D', W - 12, gb.y + gb.h + 20); } // (quand la pastille est là, elle remplace l'étiquette)
}
function infCruSetBurn(list) { // retour dans le temps : une planète consumée après cet instant redevient elle-même
  const want = new Map(list.map(([i, b]) => [i, b]));
  for (const [i, b] of infBurn) { const w = want.get(i); if (b.done && !(w && w.done)) { const p = L.planets[i]; p.skin = b.orig.skin; p.pal = b.orig.pal; if (p.skin === undefined) delete p.skin; if (p.pal === undefined) delete p.pal; freeCv(textures[i]); freeCv(nightTex[i]); if (globeMaps[i]) freeCv(globeMaps[i].c); textures[i] = null; nightTex[i] = null; globeMaps[i] = null; bodyRGB[i] = undefined; } }
  infBurn = new Map(list.map(([i, b]) => [i, { ...b }]));
}
function infCruLens() { // la lentille d'une sortie de vitesse lumière : à la forme du croiseur (une chaîne de petites lentilles le long
  const out = [];                // de sa coque, chacune de la largeur de la tranche), sans bord visible
  for (const c of infCru) { if (c.dead) continue; const J = c.out && !c.vif ? CRU_LEAVE : CRU_JUMP, tl = J * 0.364, age = c.out ? J * 1.1 - (wt - c.tOut) : wt - c.t0; if (age < 0 || age > J + tl) continue;
    const e = age / J, k = e < 0.55 ? Math.sin(e / 0.55 * Math.PI / 2) : Math.max(0, 1 - (age - 0.55 * J) / (0.45 * J + tl)); if (k < 0.01) continue;
    const n = 7, ca = Math.cos(c.a), sa = Math.sin(c.a);
    for (let q = 0; q < n; q++) { const i = Math.min(c.gw - 1, Math.floor((q + 0.5) / n * c.gw)), hw = c.colHW[i]; if (hw <= 0) continue;
      const lx = ((i + 0.5) / c.gw - 0.5) * c.len, x = c.x + lx * ca, y = c.y + lx * sa;
      out.push({ x: ox + x * scale, y: oy + y * scale, rs: 0, re: Math.min(hw, c.len / n * 0.7) * 0.55 * k * scale, soft: true }); }
  }
  return out;
}
// le croiseur percute un astre : comme le vaisseau du joueur (en bien plus gros) — l'astre se décroche, est poussé, peut tourner,
// se creuse d'un cratère, rougeoie au point d'impact, crache son magma s'il est en fusion
function cruImpact(c, b, hx, hy, k = 1) { // k : choc doux, l'astre est moins marqué
  const i = b.i; if (i === undefined || !movable(i)) return;
  const d = hyp(hx - b.x, hy - b.y) || 1, nx = (hx - b.x) / d, ny = (hy - b.y) / d, ix = b.x + nx * b.r, iy = b.y + ny * b.r;
  const cvx = cruV(c)[0], cvy = cruV(c)[1], spd = (hyp(cvx - (b.vx || 0), cvy - (b.vy || 0)) + 40 + c.len * 0.15) * k; // sa masse colossale compte autant que sa vitesse
  const mS = SHIP_IMPACT_M * c.len / 6 * k;
  goNbody();
  const Dw = dynBody(i), M = Dw.m[i] ?? bodyMass(L.planets[i]), R0 = L.planets[i].r;
  const Lz = ((ix - b.x) * (cvy - (b.vy || 0)) - (iy - b.y) * (cvx - (b.vx || 0))) * mS; (Dw.w = Dw.w || {})[i] = (Dw.w[i] || 0) + Lz / (0.5 * M * R0 * R0);
  pushBody(i, ix, iy, cvx, cvy, mS);
  if (heatOf(i) >= 0.5) spawnBigBlobs(i, ix, iy, nx, ny, spd);
  dig(i, Math.atan2(ny, nx), Math.min(R0 * 0.35, 2 + c.len * 0.03) * k, Math.min(R0 * 0.7, 8 + c.len * 0.07) * Math.sqrt(k), cvx, cvy, spd);
  if (rockGlow(i)) { const Dh = dynBody(i); Dh.heat = Dh.heat || {}; if (!Dh.heat[i]) Dh.heat[i] = { lx: ix - b.x, ly: iy - b.y, t0: wt, full: false }; }
}
function cruGas(c, pts) { // le gaz violet foncé, d'autant plus riche que le croiseur est grand
  const vx0 = cruV(c)[0], vy0 = cruV(c)[1], n = Math.round(50 + c.len * 0.12), tot = c.len < 320 ? 0.12 : c.len < 440 ? 0.2 : 0.3;
  for (let k = 0; k < n; k++) { const q = pts[Math.floor(Math.random() * pts.length)], a = Math.random() * Math.PI * 2, v = 3 + Math.random() * 16;
    particles.push({ x: q.x, y: q.y, vx: vx0 * 0.5 + Math.cos(a) * v, vy: vy0 * 0.5 + Math.sin(a) * v, life: 10 + Math.random() * 6, max: 34, rgb: Math.random() < 0.5 ? '92,44,140' : '118,64,170', sz: 2.4 + Math.random() * 2, g4: tot / n }); }
}
// destruction d'un croiseur : comme un vase qui craque à partir du point d'impact. Près du choc, des pixels se perdent (davantage si
// le choc est violent) ; le reste se fend en gros morceaux qui dérivent, avec des débris et de petites explosions quand ils se
// détachent. Choc lent contre un astre : il se brise en deux et rebondit ; choc rapide : il s'écrase et éclate ; entre les deux, un mélange.
function cruFxTick() { // les petites explosions programmées : elles suivent le morceau qui se détache
  if (!infCruFx.length) return;
  const now = performance.now();
  infCruFx = infCruFx.filter(f => {
    if (wt < f.t) return true;
    const w = f.w, c = Math.cos(w.ang), s = Math.sin(w.ang), x = w.x + f.lx * c - f.ly * s, y = w.y + f.lx * s + f.ly * c;
    flashes.push({ x, y, r: f.r, t0: now, rgb: '255,190,120', dur: 380 });
    for (let k = 0; k < 14; k++) { const a = Math.random() * Math.PI * 2, v = 20 + Math.random() * 70; particles.push({ x, y, vx: w.vx + Math.cos(a) * v, vy: w.vy + Math.sin(a) * v, life: 0.4 + Math.random() * 0.6, max: 1, rgb: Math.random() < 0.5 ? '255,200,120' : '255,140,60', sz: 1.2 }); }
    return false;
  });
}
function infG4Add(v) { // la jauge 4D se remplit ; pleine, la 4ᵉ dimension est prête
  if (infTime4D || !infMode) return; infG4 = Math.min(1, infG4 + v);
  if (infG4 >= 1) { iZ('g4'); infTime4D = true; infBadgeT = performance.now(); infMood('🤯'); }
}
function cruWreckRings() { // les morceaux de croiseurs qui dérivent cassent aussi les anneaux
  if ((Math.round(wt / DT)) % 3) return;
  for (const w of wrecks) { if (!w.cru) continue; const c = Math.cos(w.ang), s = Math.sin(w.ang), sub = w.cp || w.pix;
    cruRings(sub, w.x, w.y, w.rc * 2, w.vx, w.vy, (w.sz / scale) * 2, (lx, ly) => [w.x + lx * c - ly * s, w.y + lx * s + ly * c]); }
}
// un croiseur, ou un morceau de croiseur, qui traverse une ceinture d'astéroïdes : il arrache les cailloux qu'il percute (ils
// partent avec son élan, en éclats), comme un astre qui croise une ceinture
function cruOcc(w) { // la tôle d'un morceau, case par case : (x, y, repère du morceau) → vrai s'il y a de la coque là (les points de contact allégés laissaient passer les rochers)
  if (w.oc && w.oc.p === w.pix) return w.oc.f; let i0 = 1e9, i1 = -1e9, j0 = 1e9, j1 = -1e9; for (const [i, j] of w.g) { if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; }
  const n = i1 - i0 + 1, m = j1 - j0 + 1, E = new Uint8Array(n * m); for (const [i, j] of w.g) E[(j - j0) * n + i - i0] = 1;
  const f = (x, y) => { const i = Math.floor((x + w.ox) / w.cs) - i0, j = Math.floor((y + w.oy) / w.csy) - j0; return i >= 0 && j >= 0 && i < n && j < m && E[j * n + i] === 1; }; w.oc = { p: w.pix, f }; return f;
}
const OCC_D = Array.from({ length: 8 }, (_, k) => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)]);
function cruBeltTick() {
  if (!B || !B.belts || !B.belts.length) return;
  const rot = beltClk * 0.02, objs = [];
  for (const c of infCru) if (c.in && !c.dead) { const [vx, vy] = cruV(c); objs.push({ x: c.x, y: c.y, R: c.len * 0.56, vx, vy, hit: (x, y, m) => cruCellHit(c, x, y) || (m > 2 && cruCellHit(c, x + (c.x - x) / (hyp(c.x - x, c.y - y) || 1) * m, y + (c.y - y) / (hyp(c.x - x, c.y - y) || 1) * m)) }); }
  for (const w of wrecks) if (w.cru && !w.dead && w.pix && w.pix.length) {
    const ca = Math.cos(w.ang), sa = Math.sin(w.ang), pts = w.cp || w.pix, cs = Math.max(w.cs || 2, w.csy || 2) * 0.6;
    if ((homeBg || eliteMode) && w.g) { const f = cruOcc(w); objs.push({ x: w.x, y: w.y, R: w.rc, vx: w.vx || 0, vy: w.vy || 0, hit: (x, y, m) => { const lx = (x - w.x) * ca + (y - w.y) * sa, ly = -(x - w.x) * sa + (y - w.y) * ca; return f(lx, ly) || OCC_D.some(([a, b]) => f(lx + a * m, ly + b * m)); } }); continue; }
    objs.push({ x: w.x, y: w.y, R: w.rc, vx: w.vx || 0, vy: w.vy || 0, hit: (x, y, m) => { const lx = (x - w.x) * ca + (y - w.y) * sa, ly = -(x - w.x) * sa + (y - w.y) * ca, q = cs + m; return pts.some(([px, py]) => Math.abs(px - lx) < q && Math.abs(py - ly) < q && hyp(px - lx, py - ly) < q); } });
  }
  if (!objs.length) return;
  for (const [bi, b] of B.belts.entries()) {
    const host = B[b.p]; if (!host || host.gone) continue;
    const near = objs.filter(o => beltDist(b, o.x, o.y) <= b.w / 2 + o.R / Math.min(1, b.e || 1) + 10); if (!near.length) continue;
    const rocks = beltRocks(b), gone = beltGone[bi] || (beltGone[bi] = new Set());
    rocks.forEach((r, ri) => {
      if (gone.has(ri)) return;
      const [cx, cy] = beltPt(b, r.a + rot, b.r + r.dr);
      for (const o of near) {
        const dx = cx - o.x, dy = cy - o.y, d = hyp(dx, dy) || 1; if (d > o.R + r.s || !o.hit(cx, cy, r.s * 0.85)) continue;
        gone.add(ri);
        const rv = hyp(o.vx - host.vx, o.vy - host.vy), out = 10 + rv * (0.3 + Math.random() * 0.4);
        flyRocks.push({ x: cx, y: cy, vx: host.vx * 0.4 + o.vx * 0.6 + dx / d * out, vy: host.vy * 0.4 + o.vy * 0.6 + dy / d * out, r: r.s * 0.85, s: r.s, c: r.c, k: r.k, a: r.a, w: (Math.random() - 0.5) * 4 });
        const sz = Math.max(0.6, r.s * scale * 0.18);
        for (let k = 0; k < 4; k++) { const a = Math.random() * Math.PI * 2, v = 10 + Math.random() * 30; particles.push({ x: cx, y: cy, vx: o.vx + Math.cos(a) * v, vy: o.vy + Math.sin(a) * v, life: 0.5 + Math.random() * 0.6, max: 1.1, rgb: rgbOf(r.c), sz }); } // éclats
        break;
      }
    });
  }
}
// accueil et « Élite » : les rochers déjà détachés d'une ceinture cognent aussi les morceaux de coque ; ils rebondissent dessus et les poussent un peu
function cruRockTick() {
  if ((!homeBg && !eliteMode) || !flyRocks.length || Math.round(wt / DT) % 2) return;
  for (const w of wrecks) { if (!w.cru || w.dead || !w.g || !w.pix.length) continue; let ca, sa, f = null;
    for (const q of flyRocks) { if (q.dead) continue; const X = q.x - w.x, Y = q.y - w.y, R = w.rc + q.r; if (X > R || X < -R || Y > R || Y < -R || X * X + Y * Y > R * R) continue;
      if (!f) { f = cruOcc(w); ca = Math.cos(w.ang); sa = Math.sin(w.ang); }
      const lx = X * ca + Y * sa, ly = -X * sa + Y * ca; let sx = 0, sy = 0, n = f(lx, ly) ? 1 : 0; for (const [a, b] of OCC_D) if (f(lx + a * q.r, ly + b * q.r)) { sx -= a; sy -= b; n++; } if (!n) continue; if (n > 6) for (const [a, b] of OCC_D) for (const k of [2, 4, 8]) if (f(lx + a * q.r * k, ly + b * q.r * k)) { sx -= a; sy -= b; } // (entré dans la tôle : il ressort par le plus court)
      let nx = sx * ca - sy * sa, ny = sx * sa + sy * ca, l = hyp(nx, ny); if (l < 0.01) { nx = X; ny = Y; l = hyp(X, Y) || 1; } nx /= l; ny /= l; // (de la tôle vers le rocher)
      const vx = w.vx - w.w * Y, vy = w.vy + w.w * X, vn = (q.vx - vx) * nx + (q.vy - vy) * ny; q.x += nx * (n > 6 ? 3 : 1); q.y += ny * (n > 6 ? 3 : 1); if (vn >= 5) continue;
      const mr = 1.8 * q.s * q.s, mw = w.pix.length * (w.cs || 2) * (w.csy || 2), j = (Math.max(6, -0.6 * vn) - vn) / (1 / mr + 1 / mw), I = mw * w.rc * w.rc * 0.4 || 1; q.vx += nx * j / mr; q.vy += ny * j / mr; q.w = (Math.random() - 0.5) * 6;
      w.vx -= nx * j / mw; w.vy -= ny * j / mw; w.w = Math.max(-0.6, Math.min(0.6, w.w - (X * ny - Y * nx) * j / I));
      if (vn < -10) for (let k = 0; k < 3; k++) { const a = Math.atan2(ny, nx) + (Math.random() - 0.5) * 2.4, v = 8 + Math.random() * 24, f = 0.3 + Math.random() * 0.5; particles.push({ x: q.x - nx * q.r, y: q.y - ny * q.r, vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, life: f, max: 0.8, rgb: rockRGB(q.c), sz: 0.4 + Math.random() * 0.4 }); } } }
}
let infWreckBd = null; // point d'impact sur une épave (pour l'éclatement du vaisseau)
function cruWreckTick() { // un morceau de croiseur touché : avec un bouclier, il éclate (et un tiers de la jauge 4D) ; sans bouclier, il est mortel
  if (ship.dead || state !== 'play' || !wrecks.length) return;
  const shield = infMode && infShield > 0;
  for (const w of wrecks) {
    if (!w.cru || w.dead || (infCruGot.has(w.cru) && (shield || performance.now() < infGraceT + 900)) || Math.abs(w.x - ship.x) > w.rc + 20 || Math.abs(w.y - ship.y) > w.rc + 20) continue; // (les morceaux du croiseur qu'il vient de traverser au bouclier : il en sort, même si ce bouclier était le dernier)
    const c = Math.cos(w.ang), s = Math.sin(w.ang), m = (w.sz / scale) * 2 + HULL_R;
    const hit = (w.cp || w.pix).find(([lx, ly]) => hyp(w.x + lx * c - ly * s - ship.x, w.y + lx * s + ly * c - ship.y) < m);
    if (!hit) continue;
    if (!shield) { infWreckBd = { x: w.x + hit[0] * c - hit[1] * s, y: w.y + hit[0] * s + hit[1] * c, r: 0, vx: w.vx || 0, vy: w.vy || 0, rgb: w.rgb || '120,128,138' }; lose('epave'); infWreckBd = null; return; } // sans bouclier : une épave de croiseur est aussi mortelle que le croiseur lui-même
    w.dead = true; if (w.cv) { freeCv(w.cv); w.cv = null; }
    const pts = w.pix.map(([lx, ly, col]) => ({ x: w.x + lx * c - ly * s, y: w.y + lx * s + ly * c, vx: w.vx, vy: w.vy, col }));
    for (const q of pts) { const a = Math.random() * Math.PI * 2, v = 30 + Math.random() * 80; particles.push({ x: q.x, y: q.y, vx: q.vx + Math.cos(a) * v + ship.vx * 0.3, vy: q.vy + Math.sin(a) * v + ship.vy * 0.3, life: 0.8 + Math.random() * 1.6, max: 2.4, rgb: q.col, sz: w.sz }); }
    flashes.push({ x: ship.x, y: ship.y, r: 60 + w.rc * 0.5, t0: performance.now(), rgb: '135,206,250', dur: 450 });
    infCruGot.add(w.cru); infG4Add(1 / 3);
  }
  if (wrecks.some(w => w.dead)) wrecks = wrecks.filter(w => !w.dead);
}
// les anneaux décoratifs : la coque (ou un morceau d'épave) qui les traverse les casse, comme le vaisseau du joueur
function cruRings(pts, x0, y0, len, vx, vy, cr, toW) {
  for (const b of B) {
    if (!b || b.gone) continue; const p = visP(b.i); if (!hasRings(p) || (L._dyn && L._dyn.ringFree && L._dyn.ringFree[b.i])) continue;
    const out = Math.max(...ringForm(p).bands.map(r => r[3])) * p.r; if (hyp(b.x - x0, b.y - y0) > out + len * 0.6) continue;
    for (let k = 0; k < pts.length; k += 2) { const [x, y] = toW(pts[k][0], pts[k][1]); if (inRings(p, b.x, b.y, x, y)) breakRings(p, b.i, b.x, b.y, { x, y, vx, vy, r: cr * 1.6 }); }
  }
}
// traversé avec un bouclier : le croiseur est coupé net en deux le long du passage du vaisseau. Un tout petit éclair blanc, et
// les bords de la coupe en fusion (blanc, jaune, orange, rouge) qui refroidissent ; les deux carcasses s'écartent lentement

// ===== Croiseurs : casse =====
// Un croiseur (puis chacun de ses morceaux) casse comme un vase : à partir du point d'impact, des fissures courent dans la coque et
// la séparent en morceaux ; près du choc, des pixels se perdent. Les bords qui viennent de casser rougeoient (magma, 3 à 4 s) et de
// petites explosions éclatent quand les morceaux se détachent. Un morceau recasse à chaque choc ; au 3ᵉ, il s'éparpille en pixels.
// Choc doux contre un astre : cassé en deux, qui rebondit ; violent : il s'écrase ; entre les deux, un mélange.
let infCruFx = [], infMelt = [], infWreckAdd = [];
const MOLT = ['255,255,235', '255,235,140', '255,170,60', '235,90,30', '170,40,20'];
// un morceau : ses cases (grille du croiseur), sa position et son orientation ; image en cache (dessin rapide)
// un morceau qui naît d'un morceau encore chaud : ses cases encore en fusion reprennent la couleur de la coque (celle de la texture,
// sinon d'une voisine) — sans ça, le magma devenait sa couleur d'origine et ne refroidissait plus jamais ; ses nouveaux bords chauffent ensuite normalement
const MOLT_SET = new Set(MOLT);
function cruBaseCols(cells, cid) {
  if (!cells.some(q => MOLT_SET.has(q.col))) return;
  const T = cid != null && CRU_TEX.get(cid), ok = new Map(); for (const q of cells) if (!MOLT_SET.has(q.col)) ok.set(q.i * 1000 + q.j, q.col);
  const any = ok.size ? ok.values().next().value : null;
  for (const q of cells) { if (!MOLT_SET.has(q.col)) continue; let c = T && T.col ? T.col.get(q.i * 1000 + q.j) : null;
    if (!c || MOLT_SET.has(c)) { c = null; for (let r = 1; r <= 3 && !c; r++) for (let di = -r; di <= r && !c; di++) for (let dj = -r; dj <= r && !c; dj++) c = ok.get((q.i + di) * 1000 + q.j + dj) || null; }
    q.col = c || any || q.col; }
}
let cruNoG = new Set(); // croiseurs de l'éditeur dont les morceaux, une fois détachés, ignorent la gravité des astres (q.ng)
function cruPiece(cells, F, cid, hits) { // F : { x, y, ang, cs, csy, ox, oy } (cellule (i, j) au point local ((i + .5)·cs − ox, (j + .5)·csy − oy))
  cruBaseCols(cells, cid);
  let mx = 0, my = 0; for (const q of cells) { mx += (q.i + 0.5) * F.cs - F.ox; my += (q.j + 0.5) * F.csy - F.oy; } mx /= cells.length; my /= cells.length;
  const ca = Math.cos(F.ang), sa = Math.sin(F.ang), ox = F.ox + mx, oy = F.oy + my;
  const pix = cells.map(q => [(q.i + 0.5) * F.cs - ox, (q.j + 0.5) * F.csy - oy, q.col]), rc = Math.max(...pix.map(p => hyp(p[0], p[1]))) + Math.max(F.cs, F.csy);
  const w = { x: F.x + mx * ca - my * sa, y: F.y + mx * sa + my * ca, vx: 0, vy: 0, ang: F.ang, w: 0, pix, g: cells.map(q => [q.i, q.j]), rc, cs: F.cs, csy: F.csy, ox, oy,
    sz: Math.max(0.6, F.cs * scale * 0.5), body: true, cru: cid, hits, cvDirty: true }; if (cruNoG.has(cid) && !eliteMode) w.ng = true; // (« Élite » : le croiseur ignore la gravité, pas ses morceaux)
  const step = Math.max(1, Math.round(pix.length / 50)); w.cp = pix.filter((_, k) => k % step === 0); // points de contact (allégés)
  return w;
}
// coupe au laser : la coque est faite de cases, mais le bord coupé se dessine droit. On garde la droite de chaque coupe (dans la grille du
// croiseur : f(i, j) = a·i + b·j + c, à e près de chaque côté) et les cases emportées. À l'image seulement, ces cases comblent les marches
// du bord, puis tout est tranché le long de la droite ; les cases du morceau (chocs, masse, points…) ne changent pas
const CRU_CUT = new Map(); // id du croiseur → [{ a, b, c, e, k: [cases emportées] }]
function cruCutPut(cid, q) { if (cid == null) return; let l = CRU_CUT.get(cid); if (!l) { CRU_CUT.set(cid, l = []); if (CRU_CUT.size > 80) CRU_CUT.delete(CRU_CUT.keys().next().value); } l.push(q); }
function cruCutAdd(cid, F, px, py, ux, uy, e, cells) {
  const ca = Math.cos(F.ang), sa = Math.sin(F.ang), x0 = F.x - F.ox * ca + F.oy * sa, y0 = F.y - F.ox * sa - F.oy * ca;
  cruCutPut(cid, { a: F.cs * (ca * uy - sa * ux), b: -F.csy * (sa * uy + ca * ux), c: (x0 - px) * uy - (y0 - py) * ux, e, k: cells.map(q => q.i * 1000 + q.j) });
}
function cruCutOf(w) { // les coupes qui bordent ce morceau (il est tout entier d'un côté), et les cases qui comblent ses marches : [i, j, rang de la case voisine]
  if (w.ctG === w.g) return w.ct; w.ctG = w.g; w.ct = null; const l = CRU_CUT.get(w.cru); if (!l) return null;
  const L1 = []; for (const q of l) { let mn = Infinity, mx = -Infinity; for (const [i, j] of w.g) { const f = q.a * (i + 0.5) + q.b * (j + 0.5) + q.c; if (f < mn) mn = f; if (f > mx) mx = f; }
    const s = mn >= q.e * 0.97 ? 1 : mx <= -q.e * 0.97 ? -1 : 0; if (s && (s > 0 ? mn : -mx) < q.e * 5) L1.push([q.a * s, q.b * s, q.c * s - q.e, q.k]); }
  if (!L1.length) return null;
  const at = new Map(w.g.map(([i, j], n) => [i * 1000 + j, n])), F1 = new Map();
  for (const q of L1) for (const k of q[3]) { if (at.has(k) || F1.has(k)) continue; const i = Math.floor(k / 1000), j = k % 1000; let bd = 9, bn = -1;
    for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) { const d = di * di + dj * dj; if (d >= bd) continue; const n = at.get((i + di) * 1000 + j + dj); if (n !== undefined) { bd = d; bn = n; } }
    if (bn >= 0) F1.set(k, [i, j, bn]); }
  return w.ct = { L: L1, F: [...F1.values()] };
}
function cruCutClip(cv, L1, i0, j0, KX, KY) { // efface ce qui dépasse des droites de coupe
  const g = cv.getContext('2d'); if (!g) return; const R = (cv.width + cv.height) * 2; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
  for (const [a, b, c] of L1) { const A = a / KX, B1 = b / KY, C = c + a * i0 + b * j0, n = Math.hypot(A, B1) || 1, nx = A / n, ny = B1 / n, x = -C / n * nx, y = -C / n * ny;
    g.beginPath(); g.moveTo(x - ny * R, y + nx * R); g.lineTo(x + ny * R, y - nx * R); g.lineTo(x + ny * R - nx * R, y - nx * R - ny * R); g.lineTo(x - ny * R - nx * R, y + nx * R - ny * R); g.closePath(); g.fill(); }
  g.restore();
}
// un bout d'une image de coque : le cadre i0, j0, W0 × H0, et seulement autour des cases données (une case de marge)
function cruCropCv(cv, a0, b0, cells, i0, j0, W0, H0, K) {
  const o = document.createElement('canvas'); o.width = W0 * K; o.height = H0 * K; const g = o.getContext('2d'); if (!g) return o; g.drawImage(cv, (a0 - i0) * K, (b0 - j0) * K);
  const M = document.createElement('canvas'); M.width = W0; M.height = H0; const m = M.getContext('2d'), im = m.createImageData(W0, H0); for (const [i, j] of cells) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const x = i - i0 + a, y = j - j0 + b; if (x >= 0 && y >= 0 && x < W0 && y < H0) im.data[(y * W0 + x) * 4 + 3] = 255; } m.putImageData(im, 0, 0);
  g.globalCompositeOperation = 'destination-in'; g.imageSmoothingEnabled = false; g.drawImage(M, 0, 0, W0 * K, H0 * K); g.globalCompositeOperation = 'source-over'; return o;
}
function cruStarClip(g, x, y, a, rad) { // ce qui est entré dans une étoile ne se voit plus : le bord est exact à chaque image, même entre deux passages de cruStarEat (g : déjà dans le repère de la coque)
  if (!B) return; let on = false; for (const S of B) { if (!S || S.gone || !S.star || S.bh) continue; const dx = S.x - x, dy = S.y - y; if (hyp(dx, dy) > S.r + rad) continue; const c = Math.cos(a), s = Math.sin(a), X = dx * c + dy * s, Y = -dx * s + dy * c;
    g.beginPath(); g.rect(-rad, -rad, 2 * rad, 2 * rad); g.moveTo(X + S.r * 0.99, Y); g.arc(X, Y, S.r * 0.99, 0, Math.PI * 2); g.clip('evenodd'); on = true; }
  return on;
}
function infWreckDraw(w) { // morceau de croiseur : son image haute définition (refaite si ses couleurs ont changé ; pendant la fonte, pas plus de ~10 fois par seconde)
  const now = performance.now(); if (w.swQ) sawPunch(w);
  if (!w.cv || (w.cvDirty && !(w.hdT && now - w.hdT < 100) && !(w.swT && now - w.swT < 250))) { // (pendant que la boule le scie : l'image est entaillée directement, à chaque image du jeu)
    let i0 = 1e9, j0 = 1e9, i1 = -1e9, j1 = -1e9; const ct = cruCutOf(w); for (const [i, j] of ct ? [...w.g, ...ct.F] : w.g) { i0 = Math.min(i0, i); j0 = Math.min(j0, j); i1 = Math.max(i1, i); j1 = Math.max(j1, j); }
    const W0 = i1 - i0 + 1, H0 = j1 - j0 + 1, base = cruBaseCv(W0, H0), g = base.getContext('2d'); if (!g) return;
    const im = g.createImageData(W0, H0); w.g.forEach(([i, j], k) => { const [r, gg, b] = w.pix[k][2].split(',').map(Number), o = ((j - j0) * W0 + (i - i0)) * 4; im.data[o] = r; im.data[o + 1] = gg; im.data[o + 2] = b; im.data[o + 3] = 255; });
    if (ct) for (const [i, j, n] of ct.F) { const [r, gg, b] = w.pix[n][2].split(',').map(Number), o = ((j - j0) * W0 + (i - i0)) * 4; im.data[o] = r; im.data[o + 1] = gg; im.data[o + 2] = b; im.data[o + 3] = 255; }
    const T = w.cru != null && CRU_TEX.get(w.cru), reuse = w.cv && w.cvW === W0 && w.cvH === H0 ? w.cv : null, prev = w.cv;
    if (T && T.tex) { const cl2 = w.g.map(([i, j], k) => [i, j, w.pix[k][2]]); if (ct) for (const [i, j, n] of ct.F) { const cc = w.pix[n][2], own = T.col.get(i * 1000 + j); if (own !== undefined) cl2.push([i, j, cc === T.col.get(w.g[n][0] * 1000 + w.g[n][1]) ? own : cc]); } // (même rougeoiement que la case voisine)
      if (w.swM && w.cv && w.cv.width === w.cvW * T.K) { w.mk = cruCropCv(w.cv, w.i0, w.j0, cl2, i0, j0, W0, H0, T.K); w.mkN = w.g.length; w.mkW = W0; w.mkH = H0; } w.swM = false; // (la forme laissée par la boule, telle quelle)
      if (!w.mk || w.mkN !== w.g.length || w.mkW !== W0 || w.mkH !== H0) { w.mk = cruMask(cl2, i0, j0, W0, H0, T.K, w.mk || null); if (ct) cruCutClip(w.mk, ct.L, i0, j0, T.K, T.K); w.mkN = w.g.length; w.mkW = W0; w.mkH = H0; } // (refait seulement si le morceau a perdu des cases)
      w.cv = cruCompose(T, cl2, i0, j0, W0, H0, reuse, w.mk); } // découpé dans la texture du croiseur
    else { g.putImageData(im, 0, 0); w.cv = cruHD(base, W0, H0, i0, w.cru || 0, reuse); if (ct) cruCutClip(w.cv, ct.L, i0, j0, w.cv.width / W0, w.cv.height / H0); }
    if (prev && prev !== w.cv) freeCv(prev);
    w.i0 = i0; w.j0 = j0; w.cvW = W0; w.cvH = H0; w.cvDirty = false; w.hdT = now; w.shK = null; w.cvDs = null; if (w.lumP) for (const p of w.lumP) p.s = null; w.lumNs = null; // (image repeinte sur place : l'éclairage et l'assombrissement gardés sont à refaire)
  }
  ctx.save(); ctx.translate(w.x, w.y); ctx.rotate(w.ang); cruStarClip(ctx, w.x, w.y, w.ang, w.rc + 8); ctx.imageSmoothingEnabled = true;
  cruShadedDraw(ctx, w, w.cv, w.i0 * w.cs - w.ox, w.j0 * w.csy - w.oy, w.cvW * w.cs, w.cvH * w.csy, w.x, w.y, w.ang, objLayerOn ? 0 : (w.shD || 0));
  if (w.fd) { const f = w.fd, a = 1 - (now - f.t) / 900; if (a <= 0 || !f.cv.width) w.fd = null; else { const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * a * a * (3 - 2 * a); ctx.drawImage(f.cv, f.i0 * w.cs - w.ox, f.j0 * w.csy - w.oy, f.W * w.cs, f.H * w.csy); ctx.globalAlpha = a0; } } // (vient de se détacher : sa lumière d'avant s'efface en douceur)
  ctx.restore();
}
let cruBaseC = null; // toile de travail (1 pixel par case), réutilisée
function cruBaseCv(W, H) { if (!cruBaseC) cruBaseC = document.createElement('canvas'); if (cruBaseC.width !== W || cruBaseC.height !== H) { cruBaseC.width = W; cruBaseC.height = H; } else cruBaseC.getContext('2d').clearRect(0, 0, W, H); return cruBaseC; }
// ----- Par où une coque se fend : ses points faibles -----
// Chaque case a une solidité : les bords tiennent, les jointures de tôles, le pied de la passerelle et les veines de la tôle cèdent mieux, une
// fissure déjà ouverte n'offre presque plus de résistance (deux chocs à deux endroits : les fissures se rejoignent). Une fissure suit le chemin
// le plus facile depuis le point d'impact, et coupe là où la coque est étroite : chaque modèle casse donc selon sa forme
function cruCkField(cells, id, ck) { // cells : [[i, j], …]
  let i0 = 1e9, i1 = -1, j0 = 1e9, j1 = -1; for (const [i, j] of cells) { if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; }
  i0--; j0--; const w = i1 - i0 + 2, h = j1 - j0 + 2, E = new Uint8Array(w * h), C = new Float32Array(w * h), T = id != null && CRU_TEX.get(id), M = T && CRU_MODELS[T.m], tw = M && M.tower, gw = T ? T.gw : 0, gh = T ? T.gh : 0;
  for (const [i, j] of cells) E[(j - j0) * w + i - i0] = 9;
  { const seen = new Uint8Array(w * h); for (let q0 = 0; q0 < w * h; q0++) { if (E[q0] || seen[q0]) continue; const l = [q0]; seen[q0] = 1; for (let k = 0; k < l.length; k++) { const q = l[k], x = q % w; for (const n of [x ? q - 1 : -1, x < w - 1 ? q + 1 : -1, q - w, q + w]) if (n >= 0 && n < w * h && !E[n] && !seen[n]) { seen[n] = 1; l.push(n); } } if (l.length <= 60 && q0 > w) for (const q of l) { E[q] = 9; C[q] = 0.2; } } } // (petits trous dans la coque : une fissure les enjambe)
  for (let r = 1; r < 5; r++) for (let q = w; q < w * h - w; q++) if (E[q] === 9 && (E[q - 1] === r - 1 || E[q + 1] === r - 1 || E[q - w] === r - 1 || E[q + w] === r - 1)) E[q] = r; // (distance au bord, jusqu'à 4)
  const sd = (id || 0) % 97, nw = (w >> 2) + 3, nh = (h >> 2) + 3, N0 = Float32Array.from({ length: nw * nh }, Math.random), nz = (x, y) => { const a = x | 0, b = y | 0, u = x - a, v = y - b, k = b * nw + a; return (N0[k] * (1 - u) + N0[k + 1] * u) * (1 - v) + (N0[k + nw] * (1 - u) + N0[k + nw + 1] * u) * v; }, V = T ? T.vein || (T.vein = new Map()) : null, vein = (i, j) => { if (!V) return cruVein(i, j, sd); const k = i * 1000 + j; let v = V.get(k); if (v === undefined) V.set(k, v = cruVein(i, j, sd)); return v; }; let n = 0; // (nz : deux chocs ne donnent jamais le même tracé)
  for (const [i, j] of cells) { const q = (j - j0) * w + i - i0; let c = (0.35 + 0.9 * vein(i, j)) * (0.35 + 2.4 * nz((i - i0) / 4.5, (j - j0) / 4.5) ** 1.6) + 0.3 * Math.random(); if (i % 9 === 0 || j % 6 === 0) c *= 0.82;
    if (tw) { const u = (i + 0.5) / gw, v = Math.abs((j + 0.5) / gh * 2 - 1), a = u > tw[0] - 0.012 && u < tw[1] + 0.012 && v < tw[2] + 0.04; if (a && (Math.abs(u - tw[0]) < 0.012 || Math.abs(u - tw[1]) < 0.012 || Math.abs(v - tw[2]) < 0.04)) c *= 0.55; else if (a) c *= 1.5; } // (elle contourne la passerelle plutôt que de la traverser)
    if (E[q] === 1) c += 1.7; else if (E[q] === 2) c += 0.5; C[q] = c; n++; }
  if (ck) for (const z of ck) for (const l of z.lines) for (let k = 0; k < l.t.length; k++) { const q = (l.p[k] % 1000 - j0) * w + Math.floor(l.p[k] / 1000) - i0; if (C[q]) C[q] = 0.1; }
  return { i0, j0, w, h, E, C, n, at: (x, y) => { const i = Math.floor(x) - i0, j = Math.floor(y) - j0; return i < 0 || j < 0 || i >= w || j >= h ? 0 : C[j * w + i]; }, key: q => (q % w + i0) * 1000 + Math.floor(q / w) + j0 };
}
function cruCkFlow(G, x, y) { // depuis la case la plus proche de (x, y) : le plus facile chemin vers toutes les autres
  const { w, h, C, i0, j0 } = G; let s = -1, sd = 1e9; for (let q = 0; q < w * h; q++) if (C[q]) { const a = q % w + i0 + 0.5 - x, b = Math.floor(q / w) + j0 + 0.5 - y, d = a * a + b * b; if (d < sd) { sd = d; s = q; } }
  const D = new Int32Array(w * h).fill(1e9), P = new Int32Array(w * h).fill(-1), B0 = Array.from({ length: 64 }, () => []), O = [[1, 6], [-1, 6], [w, 6], [-w, 6], [w + 1, 8.5], [w - 1, 8.5], [1 - w, 8.5], [-1 - w, 8.5]]; if (s < 0) return null; D[s] = 0; B0[0].push(s); let left = 1, far = s;
  for (let d = 0; left > 0; d++) { const b = B0[d & 63]; while (b.length) { const q = b.pop(); left--; if (D[q] !== d) continue; far = q; for (const [o, k] of O) { const n = q + o; if (!C[n]) continue; const e = d + Math.max(1, Math.min(60, Math.round(C[n] * k))); if (e < D[n]) { D[n] = e; P[n] = q; B0[e & 63].push(n); left++; } } } }
  const S = D.filter(d => d < 1e9).sort();
  return { s, D, P, far, x: s % w, y: Math.floor(s / w), share: d => { let a = 0, b = S.length; while (a < b) { const m = (a + b) >> 1; if (S[m] < d) a = m + 1; else b = m; } return a / S.length; } }; // (share : part de la coque plus proche que d)
}
const cruCkTrace = (F, q) => { const o = []; for (; q >= 0; q = F.P[q]) o.push(q); return o.reverse(); };
function cruCkGo(G, a, b) { // de la case a à la case b, presque droit, en préférant la tôle fragile
  const w = G.w, tx = b % w, ty = Math.floor(b / w), o = []; let i = a % w, j = Math.floor(a / w), th = Math.atan2(ty - j, tx - i);
  for (let k = 0; k < 260 && (i !== tx || j !== ty); k++) { const t = Math.atan2(ty - j, tx - i), d = Math.hypot(tx - i, ty - j); let best = 1e9, bi = i, bj = j;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { if (!di && !dj) continue; const c = G.C[(j + dj) * w + i + di]; if (!c && d > 1.5) continue; const e = Math.atan2(dj, di), v = (c || 0) * 1.7 + 1.1 * Math.abs(Math.sin((e - t) / 2)) * (d < 4 ? 6 : 1.7) + 0.7 * Math.abs(Math.sin((e - th) / 2)); if (v < best) { best = v; bi = i + di; bj = j + dj; } }
    if (best === 1e9) break; th = Math.atan2(bj - j, bi - i); i = bi; j = bj; o.push(j * w + i); }
  return o;
}
function cruCkNecks(G, F, end) { // le long de la coque, de l'impact jusqu'au bout « end » : sa largeur, place par place
  const w = G.w, T = cruCkTrace(F, end), out = [];
  for (let k = 3; k < T.length - 3; k += 2) { const q = T[k], a = T[Math.max(0, k - 5)], b = T[Math.min(T.length - 1, k + 5)], th = Math.atan2(Math.floor(b / w) - Math.floor(a / w), b % w - a % w) + Math.PI / 2; let bw = 1e9, e1 = q, e2 = q;
    for (const f of [0, 0.3, -0.3, 0.6, -0.6]) { const x = q % w + 0.5, y = Math.floor(q / w) + 0.5, c = Math.cos(th + f) * 0.7, s = Math.sin(th + f) * 0.7, L2 = [0, 0], X = [q, q];
      for (const m of [0, 1]) { const g = m ? -1 : 1; for (let t = 1; t < 200; t++) { const n = Math.floor(y + s * t * g) * w + Math.floor(x + c * t * g); if (!G.C[n]) break; X[m] = n; L2[m] = t * 0.7; } }
      const l = L2[0] + L2[1] + 1; if (l < bw) { bw = l; [e1, e2] = X; } }
    out.push({ q, k, wd: bw, e1, e2, f: F.share(F.D[q]), u: k / T.length }); }
  return out;
}
function cruCkCut(G, F, inside) { // la fissure maîtresse : [cases, dans l'ordre où elle s'ouvre]. Elle va au plus facile, sans se contenter d'écorner la coque
  const { w, h, E, C } = G, rnd = Math.random, ed = [], sm = []; let n = 0; for (let q = 0; q < w * h; q++) if (F.D[q] < 1e9) { if (E[q] === 1) ed.push(q); if (n++ % 23 === 0) sm.push(q); }
  const lo = Math.max(5, Math.min(w, h) * 0.3), st = Math.max(1, Math.ceil(ed.length / 90)); let best = 1e9, pick = null; const L1 = [];
  for (let k = Math.floor(rnd() * st); k < ed.length; k += st) { const q = ed[k], x = q % w - F.x, y = Math.floor(q / w) - F.y, d = Math.hypot(x, y); if (d < lo) continue; let a = 0; for (const m of sm) if ((m % w - F.x) * y - (Math.floor(m / w) - F.y) * x > 0) a++; a /= sm.length; const v = F.D[q] / 6 / (0.1 + Math.min(a, 1 - a)) * (0.88 + 0.24 * rnd()); L1.push([q, x / d, y / d, v]); if (v < best) { best = v; pick = [q, x / d, y / d]; } }
  if (inside && pick) { let b2 = 1e9, q2 = -1; for (const [q, x, y, v] of L1) if (x * pick[1] + y * pick[2] < -0.3 && v < b2) { b2 = v; q2 = q; } if (q2 >= 0) return cruCkTrace(F, pick[0]).concat(cruCkTrace(F, q2)); }
  let nk = null; for (const o of cruCkNecks(G, F, F.far)) { if (o.f < 0.03) continue; const v = (o.wd + 0.8 * o.k) / (0.1 + Math.min(o.f, 1 - o.f)) * (0.88 + 0.24 * rnd()); if (v < best) { best = v; nk = o; } }
  return nk ? cruCkTrace(F, nk.q).concat(cruCkGo(G, nk.q, nk.e1), cruCkGo(G, nk.q, nk.e2)) : pick ? cruCkTrace(F, pick[0]) : [];
}
const cruCkLean = (G, x, y, th) => { let a = 0, b = 0; for (const d of [1.6, 3]) { a += G.at(x + Math.cos(th - 0.5) * d, y + Math.sin(th - 0.5) * d) || 1.2; b += G.at(x + Math.cos(th + 0.5) * d, y + Math.sin(th + 0.5) * d) || 1.2; } return Math.max(-0.2, Math.min(0.2, (a - b) * 0.13)); }; // elle penche du côté où la tôle est la plus fragile
// la casse elle-même (croiseur ou morceau) : S = { cells [{i, j, col}], F, vx, vy, w (rotation), cid, hits, len (taille), sp }
function cruFrac(S, ix, iy, spd, nx, ny, b) {
  const F = S.F, ca = Math.cos(F.ang), sa = Math.sin(F.ang), cs = F.cs, csy = F.csy, rnd = Math.random;
  const hard = Math.max(0, Math.min(1, (spd - 40) / 110)), L0 = S.len;
  const pts = S.cells.map(q => { const lx = (q.i + 0.5) * cs - F.ox, ly = (q.j + 0.5) * csy - F.oy; return { ...q, lx, ly, x: F.x + lx * ca - ly * sa, y: F.y + lx * sa + ly * ca }; });
  const at = new Map(pts.map(q => [q.i * 10000 + q.j, q]));
  const dxi = ix - F.x, dyi = iy - F.y, ilx = dxi * ca + dyi * sa, ily = -dxi * sa + dyi * ca, ii = (ilx + F.ox) / cs, ij = (ily + F.oy) / csy;
  const sz = Math.max(0.6, cs * scale * 0.5), gone = new Set(), crushed = [], crack = [];
  // 1) écrasé autour du point d'impact
  const crushR = cs * (1.5 + hard * 3) + hard * L0 * 0.03; // (petit : ce sont les fissures qui cassent)
  if (S.pre) { for (const q of pts) if (S.pre.has(q.i * 1000 + q.j)) { gone.add(q); crack.push(q); } } // fissuré par des chocs répétés : il cède exactement le long de ses fissures
  else for (const q of pts) if (hyp(q.x - ix, q.y - iy) < crushR * (0.75 + 0.5 * rnd())) { gone.add(q); crushed.push(q); }
  // 2) fissures, comme de la glace sous l'étrave d'un brise-glace : elles partent du point d'impact. Une fissure maîtresse traverse
  // la coque (au plus court, en travers), poussée dans le sens du choc ; plus le choc est fort, plus des fissures rayonnent en éventail
  // depuis l'impact, et très fort, une fissure en arc les relie autour du point d'impact (éclats en coins). Chacune avance droit
  // (un peu d'hésitation), suit un moment les jointures des tôles qu'elle rencontre (marches d'escalier), et s'arrête au bord de la
  // coque ou contre une autre fissure (une fissure n'en traverse pas une autre)
  let i0 = 1e9, i1 = -1e9, j0 = 1e9, j1 = -1e9; for (const q of pts) { i0 = Math.min(i0, q.i); i1 = Math.max(i1, q.i); j0 = Math.min(j0, q.j); j1 = Math.max(j1, q.j); }
  const span = Math.max(i1 - i0, (j1 - j0) * csy / cs) + 2; const sy = cs / csy;
  let fx = nx || ny ? nx : F.x - ix, fy = nx || ny ? ny : F.y - iy; { const l = hyp(fx, fy); if (l < 1e-6) { const a = rnd() * Math.PI * 2; fx = Math.cos(a); fy = Math.sin(a); } else { fx /= l; fy /= l; } }
  const lfx = fx * ca + fy * sa, lfy = -fx * sa + fy * ca, thF = Math.atan2(lfy, lfx), acr = (lfy >= 0 ? 1 : -1) * Math.PI / 2, inside = !(nx || ny);
  const dA = (t, a) => { let d = t - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  const own = new Map(); let nId = 0; const GF = S.pre ? null : cruCkField(pts.map(q => [q.i, q.j]), S.cid, S.ck), run = (l, wide) => { const id = ++nId; for (const n of l) { const k = GF.key(n), i = Math.floor(k / 1000), j = k % 1000; for (const [a, b] of wide ? [[i, j], [i + 1, j]] : [[i, j]]) { const q = at.get(a * 10000 + b); if (q && !gone.has(q)) { gone.add(q); crack.push(q); own.set(a * 10000 + b, id); } } } };
  if (GF && S.ck) for (const z of S.ck) if (!z.run) for (const l of z.lines) for (let k = 0; k < (l === z.lines[0] ? l.p.length : l.t.length); k++) { const a = Math.floor(l.p[k] / 1000) * 10000 + l.p[k] % 1000, q = at.get(a); if (q && !gone.has(q)) { gone.add(q); crack.push(q); own.set(a, -1); } } // déjà fendu ailleurs par un choc plus doux : ça casse aussi depuis là
  const mark = (x, y, id, wide, th) => { // les cases sous la fissure ; true si elle bute sur une autre fissure
    let hull = false, stop = false; const gi = Math.floor(x), gj = Math.floor(y), side = Math.abs(Math.sin(th)) > 0.7;
    for (const [a0, b0] of wide ? [[gi, gj], [gi + (side ? 1 : 0), gj + (side ? 0 : 1)]] : [[gi, gj]]) {
      const key = a0 * 10000 + b0, q = at.get(key); if (!q) continue; hull = true;
      const o = own.get(key); if (o !== undefined && o !== id) stop = true;
      if (!gone.has(q)) { gone.add(q); crack.push(q); own.set(key, id); } }
    return [hull, stop];
  };
  const walk = (x, y, th, tgt, len, depth) => {
    const id = ++nId; let entered = false, miss = 0;
    for (let k = 0; k < len * 2; k++) { // (demi-pas : pas de trou dans la fissure)
      {
        th += dA(tgt, th) * 0.06 + (rnd() - 0.5) * 0.16 + cruCkLean(GF, x, y, th);
      }
      x += Math.cos(th) * 0.5; y += Math.sin(th) * sy * 0.5;
      const [hull, stop] = mark(x, y, id, depth === 0, th);
      if (stop && k > 6) return; // contre une autre fissure : elle s'arrête
      if (hull) { entered = true; miss = 0; } else if (entered && ++miss >= 4) return; // sortie de la coque
      if (x < i0 - 3 || x > i1 + 3 || y < j0 - 3 || y > j1 + 3) return;
      if (!S.one && depth < 2 && k > 10 && rnd() < 0.008 + hard * 0.015) { const sg = rnd() < 0.5 ? 1 : -1; walk(x, y, th + sg * (0.5 + rnd() * 0.4), th + sg * 0.8, Math.round((len - k / 2) * 0.4), depth + 1); }
    } };
  // la fissure maîtresse : en travers de la coque, dans le sens du choc (et des deux côtés si le choc est à l'intérieur de la coque)
  const th0 = Math.abs(dA(acr, thF)) < Math.PI / 2 ? thF + dA(acr, thF) * 0.55 : acr;
  const smash = S.one || S.pre || spd < 50 ? 0 : Math.max(0.15, Math.min(1, (spd - 50) / 110)), big = smash > 0 && pts.length > 150; // (big : voir plus bas)
  if (!S.pre && !big) { const Fl = cruCkFlow(GF, ii, ij); if (Fl) run(cruCkCut(GF, Fl, inside), true); }
  if (!S.one && !S.pre && !big) {
    if (hard < 0.25) { if (rnd() < 0.35) { const sg = rnd() < 0.5 ? 1 : -1; walk(ii, ij, thF + sg * (0.5 + rnd() * 0.4), thF + sg * 0.6, Math.round(span * 0.35), 1); } }
    else { // l'éventail : des fissures qui rayonnent depuis l'impact (tout autour si le choc est à l'intérieur)
      const nW = 2 + Math.round(hard * 3), spread = inside ? Math.PI : 0.5 + hard * 0.8;
      for (let k = 0; k < nW; k++) { const u = nW === 1 ? 0 : k / (nW - 1) * 2 - 1, th = (inside ? thF + (k / nW) * 2 * Math.PI : thF + u * spread) + (rnd() - 0.5) * 0.25;
        if (!inside && Math.abs(dA(th, th0)) < 0.25) continue; walk(ii, ij, th, th, Math.round(span * (0.3 + hard * 0.6) * (0.75 + rnd() * 0.5)), 0); }
      if (hard > 0.55) { // l'arc : il relie les fissures autour de l'impact (des éclats en coins)
        const rr = 3 + hard * 7, a0 = inside ? 0 : thF - 1.3, a1 = inside ? 2 * Math.PI : thF + 1.3, id = ++nId;
        for (let a = a0; a < a1; a += 0.5 / rr) { const r = rr * (0.9 + rnd() * 0.2); mark(ii + Math.cos(a) * r, ij + Math.sin(a) * r * sy, id, false, a + Math.PI / 2); }
      }
    }
  }
  // choc rapide : tout part du point d'impact. Autour de lui, la coque éclate tout de suite (des rayons et des cassures en arc, sur
  // une zone d'autant plus large que le choc est fort) ; puis des fissures courent depuis cette zone dans le reste de la coque et la
  // brisent de proche en proche (cruRunStart, cruRunTick)
  if (big) {
    const R1 = 3 + span * (0.06 + 0.1 * smash), nR = (inside ? 6 : 4) + Math.round(3 * smash), id = ++nId, T = []; // éclat de verre : des rayons inégaux, plus longs dans le sens du choc et là où la tôle est fragile ; des cassures droites les relient, à des distances inégales
    for (let k = 0; k < nR; k++) { let th = thF + (inside ? k / nR * 2 * Math.PI : ((k + 0.5) / nR * 2 - 1) * 1.35) + (rnd() - 0.5) * 0.35, x = ii, y = ij; const t0 = th, l = [[x, y]], n = R1 * (0.75 + 0.55 * Math.abs(Math.cos((th - thF) / 2)) + 0.45 * rnd()) * 2;
      for (let q = 0; q < n; q++) { th += dA(t0, th) * 0.05 + (rnd() - 0.5) * 0.2 + cruCkLean(GF, x, y, th); x += Math.cos(th) * 0.5; y += Math.sin(th) * sy * 0.5; mark(x, y, id, false, th); l.push([x, y]); } T.push(l); }
    const link = ([x, y], [u, v]) => { const n = Math.ceil(hyp(u - x, v - y) * 2) || 1, b = (rnd() - 0.5) * 0.3; for (let q = 0; q <= n; q++) { const f = q / n, k = b * Math.sin(Math.PI * f); mark(x + (u - x) * f - (v - y) * k, y + (v - y) * f + (u - x) * k, id, false, 0); } };
    for (const [f0, f1] of smash > 0.35 ? [[0.35, 0.5], [0.8, 1]] : [[0.75, 1]]) { const Q = T.map(l => l[Math.floor((l.length - 1) * (f0 + (f1 - f0) * rnd()))]); for (let k = 0; k < Q.length - (inside ? 0 : 1); k++) link(Q[k], Q[(k + 1) % Q.length]); }
    if (!inside) for (const [l, g] of [[T[0], -1], [T[nR - 1], 1]]) { let [x, y] = l[Math.floor((l.length - 1) * 0.85)]; const th = thF + g * 2.1; for (let q = 0; q < R1 * 3 && GF.at(x, y); q++) { x += Math.cos(th) * 0.5; y += Math.sin(th) * sy * 0.5; mark(x, y, id, false, th); } } // (refermé jusqu'au bord de la coque, de chaque côté)
  }
  const vel = q => [S.vx - S.w * (q.y - F.y), S.vy + S.w * (q.x - F.x)];
  // éclats : l'écrasé (contre l'astre, il y reste ; au plus 140) et le long des fissures
  const step = Math.max(1, Math.ceil(crushed.length / (infEnd ? 420 : 140))), sp = [];
  crushed.forEach((q, k) => { if (!(k % step)) { const [vx, vy] = vel(q); sp.push({ x: q.x, y: q.y, vx, vy, col: q.col }); } });
  const pn0 = particles.length;
  if (sp.length) { if (b && !b.gone && b.i !== undefined) shatter(sp, { x: b.x, y: b.y, r: b.r, vx: b.vx || 0, vy: b.vy || 0 }, !!b.star, bodyColor(b.i), sz, ix, iy, nx, ny, 0);
    else for (const q of sp) { const dx = q.x - ix, dy = q.y - iy, d = hyp(dx, dy) || 1, v = 30 + rnd() * 90 * (0.5 + hard); particles.push({ x: q.x, y: q.y, vx: q.vx + dx / d * v, vy: q.vy + dy / d * v, life: 1.2 + rnd() * 2, max: 3.2, rgb: rnd() < 0.3 ? '255,190,110' : q.col, sz }); } }
  for (let k = pn0; k < particles.length; k++) particles[k].cru = true; // pixels de croiseur : effacés s'ils ne bougent plus
  const cst = Math.max(1, Math.ceil(crack.length / (infEnd ? 360 : 120))); crack.forEach((q, k) => { if (k % cst) return; const a = rnd() * Math.PI * 2, v = 10 + rnd() * 40; particles.push({ x: q.x, y: q.y, vx: S.vx + Math.cos(a) * v, vy: S.vy + Math.sin(a) * v, life: 0.6 + rnd() * 1.4, max: 2, rgb: rnd() < 0.4 ? '255,200,130' : q.col, sz }); });
  // 3) morceaux d'un seul tenant, avec leur physique (impulsion décroissante avec la distance, partagée selon la masse ; rotation si
  // elle est excentrée ; rebond contre l'astre)
  const rest = pts.filter(q => !gone.has(q)), seen = new Set(), J = (20 + spd * 0.8) * (0.6 + hard), made = [];
  for (const q0 of rest) {
    if (seen.has(q0)) continue; const comp = [q0], st = [q0]; seen.add(q0);
    while (st.length) { const p = st.pop(); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = at.get((p.i + di) * 10000 + p.j + dj); if (n && !gone.has(n) && !seen.has(n)) { seen.add(n); comp.push(n); st.push(n); } } }
    if (comp.length < 16) { for (const q of comp) { const [vx, vy] = vel(q); particles.push({ x: q.x, y: q.y, vx: vx + (rnd() - 0.5) * 40, vy: vy + (rnd() - 0.5) * 40, life: 1 + rnd() * 2, max: 3, rgb: q.col, sz }); } continue; }
    const w = cruPiece(comp, F, S.cid, S.hits + (S.pre ? 0 : 1)), m = comp.length, dx = w.x - ix, dy = w.y - iy, d = hyp(dx, dy) || 1, fall = 1 / (1 + (d / (L0 * 0.35)) ** 2);
    let ux = dx / d, uy = dy / d; if (b && (nx || ny)) { ux = ux * 0.4 + nx * 0.6; uy = uy * 0.4 + ny * 0.6; const ul = hyp(ux, uy) || 1; ux /= ul; uy /= ul; }
    const dv = Math.min(60 + hard * 90, J * fall * 30 / Math.sqrt(m + 30)), [bx0, by0] = vel(w);
    const kb = S.drag ? 0.12 : 1; let wx = bx0 + ux * dv * kb, wy = by0 + uy * dv * kb; // (percuté par un corps lourd et rapide : presque pas de souffle, c'est l'élan du choc qui emporte les morceaux, voir S.drag)
    if (S.run) { const a = Math.atan2(dy, dx) + (rnd() - 0.5) * 1.4, v = 3 + rnd() * 7; wx += Math.cos(a) * v; wy += Math.sin(a) * v; } // (détaché par une fissure qui courait)
    if (smash) { const ex = w.x - F.x, ey = w.y - F.y, el = hyp(ex, ey) || 1, v = (5 + 16 * smash) * (0.6 + 0.8 * rnd()) * (S.drag ? 0.45 : 1), a = Math.atan2(ey / el * 0.6 + uy * 0.4, ex / el * 0.6 + ux * 0.4) + (rnd() - 0.5) * 1.2; wx += Math.cos(a) * v; wy += Math.sin(a) * v; } // (les morceaux s'écartent les uns des autres)
    if (b && (nx || ny)) { const bvx = b.vx || 0, bvy = b.vy || 0, vn = (wx - bvx) * nx + (wy - bvy) * ny; 
      if (b.star || b.i === undefined) { if (vn < 0) { const e = 0.45 * (1 - hard); wx -= (1 + e) * vn * nx; wy -= (1 + e) * vn * ny; } }
      else { // planète ou lune : le sol ne renvoie pas la coque. Ce qui touche s'arrête net, ce qui est plus loin continue de tomber et s'écrase à son tour
        const cr = Math.cos(w.ang), sr = Math.sin(w.ang); let gap = 1e9; for (const [lx, ly] of w.cp) { const px = w.x + lx * cr - ly * sr - b.x, py = w.y + lx * sr + ly * cr - b.y; gap = Math.min(gap, hyp(px, py) - surfR(b, px, py)); }
        const v0 = (bx0 - bvx) * nx + (by0 - bvy) * ny, to = Math.max(Math.min(v0, 0) * 0.9, -Math.max(0, gap) / 0.4), up = Math.min(Math.max(0, vn - v0) * 0.05, 3); // (up : à peine soulevé par le choc)
        const k = to + up - vn; wx += k * nx; wy += k * ny; } }
    let wl = 1.6; if (eliteMode && (!S.drag || S.run)) { // « Élite » : un choc contre un astre ou un anneau fait perdre de la vitesse, jamais en gagner ; une fissure qui court écarte à peine les morceaux
      if (S.run) { const ax = wx - bx0, ay = wy - by0, q = hyp(ax, ay); if (q > 7) { wx = bx0 + ax * 7 / q; wy = by0 + ay * 7 / q; } }
      else if (S.belt || (b && b.i !== undefined && !b.star)) { const fx0 = b ? b.vx || 0 : 0, fy0 = b ? b.vy || 0 : 0, lim = Math.max(3, hyp(bx0 - fx0, by0 - fy0) * (0.55 + 0.35 * rnd())), q = hyp(wx - fx0, wy - fy0); wl = Math.max(0.1, lim / w.rc); /* (la pointe du morceau non plus ne va pas plus vite) */ if (q > lim) { wx = fx0 + (wx - fx0) * lim / q; wy = fy0 + (wy - fy0) * lim / q; } } }
    const I = m * w.rc * w.rc * 0.25 + 1, torque = S.drag ? (dx * S.drag[1] - dy * S.drag[0]) * m * 0.5 * fall : (dx * uy - dy * ux) * dv * m * 0.6;
    w.vx = wx; w.vy = wy; w.w = Math.max(-wl, Math.min(wl, S.w * 0.7 + torque / I + (rnd() - 0.5) * (0.08 + 0.5 * smash))); w.imm = wt + 0.35; w.bt = wt; if (S.ck) cruCkGive(w, S.ck);
    if (b && (nx || ny)) { w.x += nx * cs * 1.5; w.y += ny * cs * 1.5; } // (dégagé de l'astre, le temps de rebondir)
    made.push(w);
    // les bords qui viennent de casser rougeoient (magma, 3 à 4 s)
    const edge = []; comp.forEach((q, k) => { let dmin = 9; for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) { const dd = Math.abs(di) + Math.abs(dj); if (!dd || dd > 2 || dd >= dmin) continue; const n = at.get((q.i + di) * 10000 + q.j + dj); if (n && gone.has(n)) dmin = dd; } if (dmin <= 2) edge.push([k, (dmin === 1 ? 0.08 : 0.4) + rnd() * 0.25, q.col]); }); // les jointures qui viennent de céder : deux cases de magma
    if (edge.length) { for (const [k, f] of edge) w.pix[k][2] = MOLT[Math.min(4, Math.floor(f * 4))]; infMelt.push({ w, edge, t0: wt, dur: 8 + rnd() }); }
    // petites explosions sur le bord qui vient de se détacher
    const nb = (m > 30 ? 1 : 0) + (m > 200 ? 1 : 0) + (rnd() < 0.5 ? 1 : 0);
    for (let k = 0; k < nb; k++) { const p = edge.length ? w.pix[edge[Math.floor(rnd() * edge.length)][0]] : w.pix[0]; infCruFx.push({ t: wt + 0.05 + rnd() * (0.4 + 0.7 * (1 - hard)), w, lx: p[0], ly: p[1], r: 8 + L0 * 0.035 * (0.6 + rnd()) }); }
  }
  if (eliteMode && !S.drag && (S.belt || (b && b.i !== undefined && !b.star))) { const fx0 = b ? b.vx || 0 : 0, fy0 = b ? b.vy || 0 : 0, lim = Math.max(6, hyp(S.vx - fx0, S.vy - fy0)); // (les éclats de tôle non plus)
    for (let k = pn0; k < particles.length; k++) { const q = particles[k], v = hyp(q.vx - fx0, q.vy - fy0); if (v > lim) { q.vx = fx0 + (q.vx - fx0) * lim / v; q.vy = fy0 + (q.vy - fy0) * lim / v; } } }
  { const src = crack.length ? crack : crushed; if (src.length) cruEmbers(() => src[Math.floor(rnd() * src.length)], S.vx, S.vy, 30 + 34 * (S.lv || 0), 30 + spd * 0.5, sz); } // pixels incandescents : de plus en plus nombreux à chaque nouvelle casse
  for (const w of made) w.lv = (S.lv || 0) + 1;
  if (big) for (const w of made.slice().sort((a, b) => b.pix.length - a.pix.length).slice(0, 3)) cruRunStart(w, ix, iy, smash);
  if (S.drag && made.length) { // l'élan échangé (S.drag : changement de vitesse de l'ensemble), surtout pris par les morceaux proches du choc : total conservé
    const fw = made.map(w => 0.35 + 1 / (1 + (hyp(w.x - ix, w.y - iy) / (L0 * 0.3)) ** 2)), M = made.reduce((a, w) => a + w.pix.length, 0), k = M / made.reduce((a, w, n) => a + w.pix.length * fw[n], 0);
    made.forEach((w, n) => { const f = Math.min(1.6, fw[n] * k); w.vx += S.drag[0] * f; w.vy += S.drag[1] * f; }); // (au plus : freiné jusqu'à suivre l'autre masse, jamais renvoyé en arrière)
    const ex = S.vx + S.drag[0] - made.reduce((q, w) => q + w.vx * w.pix.length, 0) / M, ey = S.vy + S.drag[1] - made.reduce((q, w) => q + w.vy * w.pix.length, 0) / M; for (const w of made) { w.vx += ex; w.vy += ey; } // (les petits écarts donnés aux morceaux ne changent pas l'élan de l'ensemble)
  }
  flashes.push({ x: ix, y: iy, r: 16 + L0 * (0.06 + hard * 0.1), t0: performance.now(), rgb: '255,215,160', dur: 450 + hard * 350 });
  return made;
}
function cruSrc(c) { return { cells: c.cells.map(([i, j, col]) => ({ i, j, col })), F: { x: c.x, y: c.y, ang: c.a, cs: c.len / c.gw, csy: c.wd / c.gh, ox: c.len / 2, oy: c.wd / 2 }, vx: cruV(c)[0], vy: cruV(c)[1], w: 0, cid: c.id, hits: 0, len: c.len, ck: c.ck, lv: c.lv || 0 }; }
function cruBreak(c, ix, iy, spd, nx, ny, b, one, drag) { // le croiseur casse (1ᵉʳ choc) ; one : une seule fissure (cassé en deux)
  c.dead = true;
  const S = cruSrc(c); S.one = one; S.drag = drag; S.belt = c.belt; for (const w of cruFrac(S, ix, iy, spd, nx, ny, b)) wrecks.push(w);
  if (!c.gas) cruGas(c, S.cells.map(q => ({ x: c.x + ((q.i + 0.5) * S.F.cs - S.F.ox) * Math.cos(c.a) - ((q.j + 0.5) * S.F.csy - S.F.oy) * Math.sin(c.a), y: c.y + ((q.i + 0.5) * S.F.cs - S.F.ox) * Math.sin(c.a) + ((q.j + 0.5) * S.F.csy - S.F.oy) * Math.cos(c.a) })));
  if (!ship.dead && hyp(c.x - ship.x, c.y - ship.y) < 2500) infMood('😏');
}
// un morceau de croiseur percute un astre : il recasse (vase qui continue de se briser) ; au 3ᵉ choc, il s'éparpille en pixels
function infWreckSkip(w) { return w.imm !== undefined && wt < w.imm; }
function infWreckHit(w, hb, hx, hy, nx, ny) {
  if (hb.star) return true; // une étoile (ou un trou noir) : elle le dévore peu à peu (cruWreckLife)
  { const sf = cruWreckSoft(w, hb, hx, hy, nx, ny); if (sf) return true; } // choc doux : il se fissure, sans casser tout de suite
  if ((w.hits || 0) >= 4 || w.pix.length < 25) return false; // (au 4ᵉ choc rapide, ou trop petit : éparpillé en pixels, par le cas général)
  const rv = hyp(w.vx - (hb.vx || 0), w.vy - (hb.vy || 0));
  const S = { cells: w.g.map(([i, j], k) => ({ i, j, col: w.pix[k][2] })), F: { x: w.x, y: w.y, ang: w.ang, cs: w.cs, csy: w.csy, ox: w.ox, oy: w.oy }, vx: w.vx, vy: w.vy, w: w.w, cid: w.cru, hits: w.hits || 0, len: w.rc * 2, lv: w.lv || 0, ck: w.ck };
  w.dead = true; if (w.cv) { freeCv(w.cv); w.cv = null; }
  infWreckAdd.push(...cruFrac(S, hx, hy, rv + 30, nx, ny, hb.i !== undefined ? hb : null));
  return true;
}
// ===== Croiseurs : chocs doux =====
// Un croiseur (ou un morceau) qui cogne doucement un astre ne casse pas d'un coup : une fissure s'ouvre au point de contact. Chaque
// nouveau choc au même endroit la prolonge en travers de la coque et lui ajoute des ramifications (en fusion, puis noires) ; quand
// elle a traversé, la partie fissurée se détache, exactement le long de la fissure.
// Une zone fissurée (o.ck) : { i, j (point de choc, en cases), n (chocs), last, lines } ; une ligne : { p (cases du tracé), b (leurs
// couleurs d'origine), t (instant où chacune s'est ouverte : il y en a autant que de cases ouvertes ; la 4D peut donc remonter le temps) }
// Au-dessus d'une certaine vitesse de choc (CRU_FAST pour une coque entière, CRU_FAST_W pour un morceau), pas de fissure progressive :
// il se brise d'un coup, et d'autant plus que le choc est rapide (CRU_HIT s'ajoute à la vitesse : masses colossales)
const CRU_FAST = 20, CRU_FAST_W = 30, CRU_HIT = 45;
const CRU_SOFT = 45, CRU_SOFT_MIN = 6, CK_DARK = '16,12,14'; // CRU_SOFT : échelle de la force d'un choc doux ; sous 6 m/s : il repose, rien ne s'aggrave
function cruCkWalk(at, x, y, thIn, inl, th1, len, sy) { // tracé d'une fissure : d'abord vers l'intérieur (inl cases), puis dans la direction th1, jusqu'au bord
  const out = [], seen = new Set(), rnd = Math.random; let th = thIn, miss = 0;
  for (let k = 0; k < len * 2 && miss < 8; k++) {
    let d = (k < inl * 2 ? thIn : th1) - th; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    th += d * 0.1 + (rnd() - 0.5) * (k < inl * 2 ? 0.25 : 0.5); x += Math.cos(th) * 0.5; y += Math.sin(th) * sy * 0.5;
    const i = Math.floor(x), j = Math.floor(y), key = i * 1000 + j, col = at.get(key);
    if (col === undefined) { if (out.length && k >= inl * 2) miss++; continue; } miss = 0;
    if (!seen.has(key)) { seen.add(key); out.push([key, col]); }
  }
  return { p: out.map(q => q[0]), b: out.map(q => q[1]), t: [], th: th1 };
}
function cruCkHit(o, at, F, ix, iy, rv, nx, ny) { // un choc doux : la fissure de cet endroit avance ; renvoie les cases ouvertes si elle a traversé la coque
  const ca = Math.cos(F.ang), sa = Math.sin(F.ang), dx = ix - F.x, dy = iy - F.y, ii = (dx * ca + dy * sa + F.ox) / F.cs, ij = (-dx * sa + dy * ca + F.oy) / F.csy, sy = F.cs / F.csy, rnd = Math.random;
  let i0 = 1e9, i1 = -1e9, j0 = 1e9, j1 = -1e9; for (const key of at.keys()) { const i = Math.floor(key / 1000), j = key % 1000; i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); }
  const span = Math.max(i1 - i0, (j1 - j0) / sy) + 2, zs = (o.ck || []).slice();
  let z = null, zd = Math.max(8, span * 0.14); for (const q of zs) { if (q.run) continue; const d = hyp(q.i - ii, (q.j - ij) / sy); if (d < zd) { zd = d; z = q; } }
  if (!z) {
    const G = cruCkField([...at.keys()].map(k => [Math.floor(k / 1000), k % 1000]), o.g ? o.cru : o.id, zs), Fl = cruCkFlow(G, ii, ij); if (!Fl) return null; // au plus facile, selon la forme de la coque et ce qui est déjà fendu
    const ks = [...new Set(cruCkCut(G, Fl, false).map(G.key))].filter(k => at.has(k)); if (!ks.length) return null; const e = ks[Math.floor((ks.length - 1) * 0.4)], thF = Math.atan2((e % 1000 + 0.5 - ij) / sy, Math.floor(e / 1000) + 0.5 - ii);
    const main = { p: ks, b: ks.map(k => at.get(k)), t: [], th: thF }, star = [-1, 1].map(g => cruCkWalk(at, ii, ij, thF + g * (0.6 + rnd() * 0.5), 0, thF + g * (0.7 + rnd() * 0.5), span * (0.07 + rnd() * 0.08), sy)).filter(l => l.p.length > 2); // (et deux courtes fissures en étoile, depuis l'impact)
    z = { i: ii, j: ij, n: 0, last: -1e9, lines: [main, ...star] }; zs.push(z); if (zs.length > 6) zs.shift();
  }
  o.ck = zs; if (wt - z.last < 0.45 && wt >= z.last) return null; // (un même choc ne compte qu'une fois)
  const pow = Math.min(1, rv / CRU_SOFT); z.last = wt; z.n++;
  const main = z.lines[0], open = (l, n) => { l.t = l.t.filter(t => t <= wt); for (let k = 0; k < n && l.t.length < l.p.length; k++) l.t.push(wt); };
  for (const l of z.lines) open(l, Math.ceil(l.p.length * (l === main ? 0.18 + 0.22 * pow : 0.4 + 0.3 * pow)));
  if (z.n >= 2 && z.lines.length < 7) { // de plus en plus fissuré : des ramifications partent de la fissure principale
    const m = 1 + (pow > 0.5 ? 1 : 0); for (let k = 0; k < m; k++) { const key = main.p[Math.floor(main.t.length * (0.15 + rnd() * 0.75))]; if (key === undefined) continue;
      const a = main.th + (rnd() < 0.5 ? 1 : -1) * (0.6 + rnd() * 0.7), l = cruCkWalk(at, Math.floor(key / 1000) + 0.5, key % 1000 + 0.5, a, 0, a, span * (0.1 + rnd() * 0.14), sy); open(l, Math.ceil(l.p.length * 0.6)); z.lines.push(l); } }
  if (z.n < 3 && main.t.length >= main.p.length) main.t.length = main.p.length - 1; // (jamais avant le 3ᵉ choc)
  if (main.t.length < main.p.length) return null;
  const cut = new Set(); for (const l of z.lines) for (let k = 0; k < l.t.length; k++) cut.add(l.p[k]);
  o.ck = zs.filter(q => q !== z); return cut;
}
function cruCkGive(w, ck) { // un morceau garde les fissures qu'il porte déjà
  const has = new Set(w.g.map(([i, j]) => i * 1000 + j)), runs = [];
  for (const z of ck) if (z.run) { // fissure qui court encore : elle continue dans le morceau qui porte la suite de son tracé
    let n = 0, m = 0; for (const q of z.lines) for (let k = q.t.length; k < q.p.length; k++) { n++; if (has.has(q.p[k])) m++; } if (!n || m < n * 0.6) continue;
    const cut = q => { const keep = q.p.map(p => has.has(p)); return { p: q.p.filter((_, k) => keep[k]), b: q.b.filter((_, k) => keep[k]), t: q.t.filter((_, k) => keep[k]), th: q.th, from: 0, hold: q.from ? Math.max(0, q.from - z.lines[0].t.length) : 0 }; };
    const lines = z.lines.map(cut); lines.forEach((q, k) => { if (k && q.hold) q.from = lines[0].t.length + q.hold; }); runs.push({ ...z, lines });
  }
  if (runs.length) w.ck = runs;
  const l = ck.filter(z => !z.run && z.lines[0].p.filter(k => has.has(k)).length > z.lines[0].p.length * 0.6);
  if (l.length) w.ck = runs.concat(l.map(z => ({ ...z, lines: z.lines.map(q => ({ ...q, t: q.t.slice() })) })));
}
// Fissures qui courent : après un choc rapide, elles partent de la cassure, au plus près du point d'impact, filent dans la coque, puis
// la coupent en travers ; chaque fois que l'une d'elles l'a traversée, le morceau se détache. Les plus proches cèdent donc d'abord
function cruRunStart(w, ix, iy, smash) {
  if (w.pix.length < 170 || w.ck && w.ck.some(z => z.run)) return; const rnd = Math.random, sy = w.cs / w.csy, c = Math.cos(w.ang), s = Math.sin(w.ang), at = new Map(); let i0 = 1e9, i1 = -1e9, j0 = 1e9, j1 = -1e9, st = null, bd = 1e9;
  w.g.forEach(([i, j], n) => { const p = w.pix[n]; at.set(i * 1000 + j, p[2]); i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); const d = hyp(w.x + p[0] * c - p[1] * s - ix, w.y + p[0] * s + p[1] * c - iy); if (d < bd) { bd = d; st = [i, j]; } });
  const span = Math.max(i1 - i0, (j1 - j0) / sy) + 1, zs = [], G = cruCkField(w.g, w.cru, w.ck), F = cruCkFlow(G, st[0] + 0.5, st[1] + 0.5); if (!F) return; const W2 = G.w, cand = [], xy = q => [q % W2 - F.x, Math.floor(q / W2) - F.y];
  // elles cherchent les endroits étroits, du plus proche au plus loin, vers chaque bout de la coque
  const [fx, fy] = xy(F.far); let oth = -1; for (let q = 0; q < W2 * G.h; q++) if (F.D[q] < 1e9 && (oth < 0 || F.D[q] > F.D[oth])) { const [x, y] = xy(q); if (x * fx + y * fy < -0.25 * hyp(x, y) * hyp(fx, fy)) oth = q; }
  if (oth >= 0 && hyp(...xy(oth)) < span * 0.2) oth = -1;
  if (oth >= 0) cand.push({ k: 0 }); // (choc sur le flanc : la première coupe la coque en face)
  for (const end of oth >= 0 ? [F.far, oth] : [F.far]) { const N = cruCkNecks(G, F, end); for (const [a, b] of [[0.1, 0.37], [0.37, 0.64], [0.64, 0.9]]) { let m = null, v0 = 1e9; for (const o of N) if (o.u >= a && o.u < b) { const v = o.wd * (0.85 + 0.3 * rnd()) + 2; if (v < v0) { v0 = v; m = o; } } if (m) cand.push(m); } }
  cand.sort((a, b) => a.k - b.k); const n = Math.min(cand.length, 1 + Math.round(2.4 * smash * Math.min(1, span / 60)));
  const col = q => at.get(G.key(q)), line = (l, seen, from) => { const o = { p: [], b: [], t: [], th: 0 }; for (const q of l) { const k = G.key(q); if (seen.has(k) || !at.has(k)) continue; seen.add(k); o.p.push(k); o.b.push(col(q)); } if (from) o.from = from; return o; };
  for (const c of cand.slice(0, n)) { const seen = new Set(), stem = c.k ? cruCkTrace(F, c.q) : cruCkCut(G, F, false); if (!stem.length) continue;
    const main = line(c.k ? stem.concat(cruCkGo(G, c.q, c.e1)) : stem, seen), opp = c.k ? line(cruCkGo(G, c.q, c.e2), seen, Math.min(stem.length, main.p.length)) : { p: [] }; if (!main.p.length) continue;
    zs.push({ i: st[0], j: st[1], n: 9, last: wt, run: span * (1.1 + 1.1 * smash), lines: opp.p.length ? [main, opp] : [main] });
  }
  if (zs.length) w.ck = (w.ck || []).concat(zs);
}
function cruRunTick() { // elles avancent ; celle qui arrive au bout détache son morceau
  let dead = false; const born = [];
  for (const w of wrecks) {
    if (w.dead || !w.ck || !w.ck.some(z => z.run)) continue; let done = null;
    for (const z of w.ck) { if (!z.run) continue; z.last = wt; z.acc = (z.acc || 0) + z.run * DT; const n = Math.floor(z.acc); z.acc -= n; const m = z.lines[0]; let all = true;
      for (const q of z.lines) { if (q !== m && m.t.length < Math.min(q.from || 0, m.p.length)) { all = false; continue; } for (let k = 0; k < n && q.t.length < q.p.length; k++) q.t.push(wt); if (q.t.length < q.p.length) all = false; }
      if (all && !done) done = z; }
    if (!done) { if (Math.round(wt / DT) % 3 === 0) cruCkShow(w); continue; }
    const S = { cells: w.g.map(([i, j], k) => ({ i, j, col: w.pix[k][2] })), F: { x: w.x, y: w.y, ang: w.ang, cs: w.cs, csy: w.csy, ox: w.ox, oy: w.oy }, vx: w.vx, vy: w.vy, w: w.w, cid: w.cru, hits: w.hits || 0, len: w.rc * 2, lv: w.lv || 0, drag: [0, 0], run: true, ck: w.ck.filter(z => z !== done), pre: new Set(done.lines.flatMap(q => q.p)) };
    const a = Math.cos(w.ang), b = Math.sin(w.ang), lx = (done.i + 0.5) * w.cs - w.ox, ly = (done.j + 0.5) * w.csy - w.oy, imm = w.imm;
    w.dead = true; dead = true; if (w.cv) { freeCv(w.cv); w.cv = null; }
    for (const p of cruFrac(S, w.x + lx * a - ly * b, w.y + lx * b + ly * a, 20, 0, 0, null)) { p.imm = imm; born.push(p); }
  }
  if (dead) wrecks = wrecks.filter(w => !w.dead).concat(born);
}
function cruCkPaint(o, cells, set) { // couleurs des fissures : en fusion à l'ouverture, elles refroidissent jusqu'au noir (cells : Map case → rang)
  let ch = false; const idx = new Set();
  for (const z of o.ck) for (const l of z.lines) { l.t = l.t.filter(t => t <= wt);
    l.p.forEach((key, k) => { const n = cells.get(key); if (n === undefined) return; const on = k < l.t.length; if (on) idx.add(n); else if (idx.has(n) || !(l.m > k)) return;
      const a = on ? Math.floor((wt - l.t[k]) / 1.1) : 0; if (set(n, !on ? l.b[k] : a >= 5 ? CK_DARK : MOLT[a])) ch = true; });
    l.m = Math.max(l.t.length, 0); }
  o.ckS = idx; return ch;
}
function cruCkHot(o) { let m = -1e9; for (const z of o.ck) { m = Math.max(m, z.last); } return wt - m < 7; } // (refroidi : plus rien à repeindre)
function cruCkShow(o) { // repeint le croiseur ou le morceau
  if (o.g) { if (cruCkPaint(o, new Map(o.g.map(([i, j], n) => [i * 1000 + j, n])), (n, v) => { const p = o.pix[n]; if (p[2] === v) return false; p[2] = v; p[3] = 0; return true; })) o.cvDirty = true; return; }
  const cells = o.cells.slice(); if (cruCkPaint(o, new Map(cells.map((q, n) => [q[0] * 1000 + q[1], n])), (n, v) => { const q = cells[n]; if (q[2] === v) return false; cells[n] = [q[0], q[1], v]; return true; })) { o.cells = cells; cruRender(o); }
}
function cruCkTick() {
  if (Math.round(wt / DT) % 12) return;
  for (const c of infCru) if (c.ck && c.ck.length && !c.dead && cruCkHot(c)) cruCkShow(c);
  for (const w of wrecks) if (w.ck && w.ck.length && !w.dead && cruCkHot(w)) cruCkShow(w);
}
function cruSoftFx(ix, iy, nx, ny, vx, vy, rv, col, sz) { // étincelles et limaille au point de contact
  const n = Math.round((8 + rv * 0.6) * (infEnd ? 2.5 : 1)), rnd = Math.random;
  for (let k = 0; k < n; k++) { const a = Math.atan2(ny, nx) + (rnd() - 0.5) * 2.8, v = 10 + rnd() * (20 + rv * 1.5), lf = 0.4 + rnd() * 1.1; particles.push({ x: ix, y: iy, vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, life: lf, max: lf, rgb: rnd() < 0.45 ? '255,200,120' : col, sz: sz * (0.5 + rnd() * 0.5) }); }
  flashes.push({ x: ix, y: iy, r: 8 + rv * 0.4, t0: performance.now(), rgb: '255,205,140', dur: 260 });
}
// le croiseur entier contre un astre : 0 = choc fort (il casse, comme avant), 1 = choc doux traité, 2 = il se dégage (rien à faire)
function cruSoft(c, b, hx, hy) {
  const d = hyp(hx - b.x, hy - b.y) || 1, nx = (hx - b.x) / d, ny = (hy - b.y) / d, [cvx, cvy] = cruV(c), rvx = cvx - (b.vx || 0), rvy = cvy - (b.vy || 0), rv = hyp(rvx, rvy), vn = rvx * nx + rvy * ny;
  if (rv >= CRU_FAST || c.cells.length < 60 || (wt - c.t0 < CRU_JUMP + 0.4 && !c.ck)) return 0; // rapide, trop entamé, ou sorti de vitesse lumière dans l'astre
  let deep = 0; for (const [lx, ly] of c.pts) { const [x, y] = cruWorld(c, lx, ly); deep = Math.max(deep, b.r - hyp(x - b.x, y - b.y)); }
  if (deep > 14 + c.len * 0.07) return 0; // l'astre est déjà loin dans la coque
  if (vn >= 0) return 2;
  const ix = b.x + nx * b.r, iy = b.y + ny * b.r, at = new Map(c.cells.map(q => [q[0] * 1000 + q[1], q[2]])), S = cruSrc(c);
  const fresh = !(wt - (c.sfT ?? -1e9) < 0.45); let cut = null;
  if (fresh) { c.sfT = wt; cut = cruCkHit(c, at, S.F, hx, hy, Math.max(rv, 12), nx, ny); // (colossal : même très lent, il s'abîme)
    c.ckN = (c.ckN || 0) + 1; cruEmbers(() => ({ x: ix, y: iy }), cvx, cvy, 6 + 9 * c.ckN, 20 + rv, Math.max(0.6, c.len / c.gw * scale * 0.5), nx, ny);
    cruImpact(c, b, hx, hy, 0.3); cruSoftFx(ix, iy, nx, ny, cvx, cvy, rv + 8, c.cells[Math.floor(c.cells.length / 2)][2], Math.max(0.6, c.len / c.gw * scale * 0.5)); }
  if (cut) { S.pre = cut; S.ck = c.ck; cruBreakPre(c, S, ix, iy, rv, nx, ny, b); return 1; }
  // il rebondit mollement, en tournant un peu ; ses moteurs le ramèneront
  const dv = -1.05 * vn + (b.i === undefined ? 1.5 : 0.4), rx = ix - c.x, ry = iy - c.y; c.dvx = (c.dvx || 0) + nx * dv; c.dvy = (c.dvy || 0) + ny * dv;
  c.w = Math.max(-0.08, Math.min(0.08, (c.w || 0) + (rx * ny - ry * nx) * dv / (c.len * c.len * 0.5)));
  if (c.ck && fresh) cruCkShow(c); return 1;
}
// croiseurs placés dans un niveau de l'éditeur (L.cru) : { x, y, a (°), len, m, pal, sk, sp, t0 (arrivée, s ; 0 : déjà là), out (repart
// après n s de présence ; 0 : jamais), back (revient n s plus tard ; 0 : jamais), las (laser), lc (couleur), lt (1ᵉʳ tir, s), li (cadence, s) }
const cruFromDef = (q, k) => ({ x: q.x, y: q.y, a: (q.a || 0) * Math.PI / 180, len: q.len, m: CRU_MODELS[q.m] ? q.m : 0, pal: CRU_PAL[q.pal] ? q.pal : 0, v: 1, sk: q.sk, seed: 1009 * ((q.sd ?? k) + 1) + (q.m || 0) * 17, sp: q.sp || 0, ...(q.mort ? { mort: true } : {}), las: CRU_LASER[q.lc || 0] || CRU_LASER[0] });
function cruLevelInit() { // au chargement d'un niveau (et à chaque nouvel essai)
  if (infCru.length || infLasers.length) { infCru = []; infLasers = []; } infSaws = []; infCruFx = []; infWreckAdd = []; infCruHitBd = null;
  if (L) { delete L._cruK; for (const p of L.planets) if (p._sk0) { const o = p._sk0; delete p._sk0; delete p.skin; delete p.pal; Object.assign(p, o); } } // (astre brûlé par un laser à l'essai d'avant : il retrouve son aspect)
  cruNoG = new Set();
  if (!L || !L.cru || !L.cru.length) { cruFree(); return; }
  infShield = 0; infRage = null; infRewind = null; infTime4D = false; infG4 = 0; infDefi = null; infBurn = new Map(); infCruGot = new Set(); infHist = [];
  infCru = L.cru.map((q, k) => { const t0 = q.ts > 0 ? Infinity : q.t0 > 0 ? q.t0 : -CRU_JUMP - 1, c = cruNew(cruFromDef(q, k), t0); if (!(q.t0 > 0) && !(q.ts > 0)) c.in = true; c.k = k; if (q.w) c.w = q.w; if (q.ng) cruNoG.add(c.id);
    c.lv2 = { las: !!q.las, li: Math.max(1, q.li || 6), lt: q.lt ?? 3, out: q.out || 0, back: q.back || 0, x: c.x, y: c.y, a: c.a, w: q.w || 0, ts: q.ts || 0, te: q.te || 0, dl: q.t0 || 0, warn: !!q.warn, aim: q.aim ?? !!q.warn }; if (q.ts > 0) { c.lasT = c.tOut = Infinity; return c; } c.lasT = (q.t0 || 0) + (q.t0 > 0 ? CRU_JUMP : 0) + c.lv2.lt; c.tOut = q.out > 0 ? (q.t0 > 0 ? q.t0 + CRU_JUMP : 0) + q.out : Infinity; return c; });
  cruFree();
}
// campagne : un croiseur peut entrer en scène quand un objectif commence (ts : son rang, à partir de 1 ; t0 : délai en plus), et
// repartir quand un autre commence (te)
// étoile qui s'éveille (L.ev, « bz ») : sa chaleur consume à distance les croiseurs présents dans ce rayon. Le côté tourné vers elle
// fond le premier, la fusion traverse la coque en CRU_BURN secondes et tout part en grains vers l'étoile ; le croiseur, lui, reste en place
const CRU_BURN = 9;
function cruBurnTick() {
  for (let k = 0; k < L.ev.length; k++) { const e = L.ev[k], S = e.bz && levEv[k] === true ? B[e.i] : null; if (!S || S.gone || S.bh) continue;
    for (const c of infCru) { if (c.dead || !c.in || c.out || c.suck) continue;
      if (!c.burn) { const d = hyp(S.x - c.x, S.y - c.y); if (d > e.bz) continue; c.burn = { t0: wt + 1 + 1.5 * d / e.bz, n0: c.cells.length }; c.lasT = Infinity; } // (le plus proche d'abord)
      const t = (wt - c.burn.t0) / CRU_BURN; if (t < 0 || (c.id + Math.round(wt / DT)) % 4) continue;
      cruErode(c, S, c.burn.n0 * (0.35 + 1.3 * Math.min(1, t)) * 4 * DT / CRU_BURN + Math.random(), 4 * DT, true); } } // (de plus en plus vite)
}
function cruStage() {
  for (const c of infCru) { const v = c.lv2; if (!v || c.dead) continue;
    if (v.ts && c.t0 === Infinity && mission.step >= v.ts) { c.t0 = wt + v.dl + (v.warn ? CRU_WARN : 0); c.lasT = c.t0 + CRU_JUMP + v.lt; if (v.out > 0) c.tOut = c.t0 + CRU_JUMP + v.out; }
    if (v.te && !c.out && c.in && mission.step >= v.te && c.tOut > wt) c.tOut = wt; }
}
const CRU_WARN = 3.5, CRU_SIGHT = 1.3; // campagne : l’arrivée d’un croiseur s’annonce (crochets) 3,5 s avant, le temps de lire l’alerte radio ; son tir, 1,3 s avant
function cruWarnDraw() { // dessin : l'emplacement d'une arrivée, la visée d'un laser
  for (const c of infCru) { if (c.dead || !c.lv2) continue; const d = c.t0 - wt;
    if (c.lv2.warn && d > 0 && d < CRU_WARN) { const k = 1 - d / CRU_WARN, s = 1.25 - 0.25 * k, hl = c.len / 2 * s, hw = Math.max(26, c.wd / 2) * s, q = Math.min(hl, hw) * 0.5; ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
      ctx.globalAlpha = (0.35 + 0.4 * Math.abs(Math.sin(wt * 9))) * Math.min(1, k * 4); ctx.strokeStyle = '#bfe4ff'; ctx.lineWidth = 2 / scale; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.beginPath(); ctx.moveTo(a * hl, b * (hw - q)); ctx.lineTo(a * hl, b * hw); ctx.lineTo(a * (hl - q), b * hw); ctx.stroke(); }
      ctx.restore(); }
    const s = c.lasT - wt; if (c.lv2.aim && c.in && !c.out && c.lv2.las && s > 0 && s < CRU_SIGHT) { const hx = Math.cos(c.a), hy = Math.sin(c.a), x0 = c.x + hx * c.len / 2, y0 = c.y + hy * c.len / 2; // (la visée suit la même ligne que le tir)
      ctx.save(); ctx.globalAlpha = (0.2 + 0.5 * (1 - s / CRU_SIGHT)) * (0.6 + 0.4 * Math.sin(wt * 40)); ctx.strokeStyle = `rgb(${c.las})`; ctx.lineWidth = 1.4 / scale; ctx.setLineDash([10 / scale, 7 / scale]); ctx.beginPath(); lasTrace(lasPath(x0, y0, hx, hy).P); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha *= 0.8; ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.arc(x0, y0, (3 + 5 * (1 - s / CRU_SIGHT)) / scale, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } }
}
function cruHyper(c) { // vrai : il est en train de partir (ou parti) en vitesse lumière
  if (!c.out) { if (wt < c.tOut || !c.in || c.suck || c.lensed) return false; c.out = true; c.in = false; return true; }
  if (wt - c.tOut < CRU_LEAVE) return true;
  if (!(c.lv2.back > 0)) { c.dead = true; c.gone = true; c.away = true; return true; } // (parti, pas détruit)
  c.out = false; c.x = c.lv2.x; c.y = c.lv2.y; c.a = c.lv2.a; c.dvx = c.dvy = 0; c.w = c.lv2.w || 0; c.t0 = c.tOut + CRU_LEAVE + c.lv2.back; c.tOut = c.t0 + CRU_JUMP + c.lv2.out; c.lasT = c.t0 + CRU_JUMP + c.lv2.lt; return true; // il reviendra, dans l'état où il est parti
}
// deux croiseurs qui se cognent : vrai si le choc est traité ici (doux). Chacun se fissure au point de contact, ils rebondissent selon
// leurs masses, et leurs moteurs les ramènent : au fil des chocs, les fissures traversent les coques et les parties touchées se détachent
function cruPair(c, o, px, py) {
  const [ax, ay] = cruV(c), [bx, by] = cruV(o), rvx = ax - bx, rvy = ay - by, rv = hyp(rvx, rvy);
  if (rv >= CRU_FAST || c.cells.length < 60 || o.cells.length < 60) return false; // rapide, ou trop entamés : ils se brisent
  if ((wt - c.t0 < CRU_JUMP + 0.4 && !c.ck) || (wt - o.t0 < CRU_JUMP + 0.4 && !o.ck)) return false; // sortis de vitesse lumière l'un sur l'autre
  let deep = 0; for (const [lx, ly] of c.pts) { const [x, y] = cruWorld(c, lx, ly); if (cruCellHit(o, x, y)) deep++; }
  if (deep > c.pts.length * 0.16) return false; // déjà encastrés
  const cl = hyp(c.x - o.x, c.y - o.y) || 1, ux = (c.x - o.x) / cl, uy = (c.y - o.y) / cl; let n = cruNormal(o, px, py);
  if (!n) { const m = cruNormal(c, px, py); n = m ? [-m[0], -m[1]] : [ux, uy]; } if (n[0] * ux + n[1] * uy < -0.3) n = [ux, uy];
  const [nx, ny] = n, vn = rvx * nx + rvy * ny; // (n : de o vers c)
  if (vn >= 0) { if (deep) { c.x += nx * 0.12; c.y += ny * 0.12; o.x -= nx * 0.12; o.y -= ny * 0.12; } return true; } // ils se dégagent
  const mc = c.cells.length * c.len * c.len, mo = o.cells.length * o.len * o.len, J = -1.35 * vn + 2.5, kc = mo / (mc + mo), ko = 1 - kc;
  if (!(wt - (c.sfT ?? -1e9) < 0.45 && c.sfO === o.id)) {
    c.sfT = o.sfT = wt; c.sfO = o.id; o.sfO = c.id; const p = Math.max(rv, 14), cut = [];
    for (const [q, sx, sy] of [[c, nx, ny], [o, -nx, -ny]]) { const S = cruSrc(q), sz = Math.max(0.6, q.len / q.gw * scale * 0.5), [vx, vy] = cruV(q); q.ckN = (q.ckN || 0) + 1;
      const k = cruCkHit(q, new Map(q.cells.map(e => [e[0] * 1000 + e[1], e[2]])), S.F, px, py, p, sx, sy); if (k) { S.pre = k; S.ck = q.ck; cut.push([q, S, sx, sy]); } else if (q.ck) cruCkShow(q);
      cruEmbers(() => ({ x: px, y: py }), vx, vy, 8 + 9 * q.ckN, 22 + rv, sz); cruSoftFx(px, py, sx, sy, vx, vy, rv + 10, q.cells[Math.floor(q.cells.length / 2)][2], sz); }
    for (const [q, S, sx, sy] of cut) cruBreakPre(q, S, px, py, rv + 6, sx, sy, null);
  }
  for (const [q, sg, k] of [[c, 1, kc], [o, -1, ko]]) { if (q.dead) continue; const dv = J * k * sg, rx = px - q.x, ry = py - q.y; q.dvx = (q.dvx || 0) + nx * dv; q.dvy = (q.dvy || 0) + ny * dv;
    q.w = Math.max(-0.08, Math.min(0.08, (q.w || 0) + (rx * ny - ry * nx) * dv / (q.len * q.len * 0.5))); }
  return true;
}
const cruMass = o => o.g ? o.pix.length * o.cs * o.csy : o.cells.length * (o.len / o.gw) * (o.wd / o.gh); // surface de coque
// deux masses lancées l'une contre l'autre se traversent en se brisant : choc mou, l'élan total est conservé, chacune garde une part de
// sa vitesse propre (elle s'enfonce dans l'autre). Renvoie les changements de vitesse [de a, de b]
function cruRam(ma, va, mb, vb) {
  const keep = 0.5, gx = (ma * va[0] + mb * vb[0]) / (ma + mb), gy = (ma * va[1] + mb * vb[1]) / (ma + mb), f = (v, g) => (g - v) * (1 - keep);
  return [[f(va[0], gx), f(va[1], gy)], [f(vb[0], gx), f(vb[1], gy)]];
}
// un morceau lourd et rapide : la coque se brise d'un coup, et il continue sa route au travers (aucun rebond) en se brisant aussi
function cruDebrisRam(w, c, x, y, nx, ny, v) {
  const mw = cruMass(w), mc = cruMass(c); if (v < CRU_FAST || w.pix.length < 12 || v * mw / mc < 2.5) return false;
  const [dw, dc] = cruRam(mw, [w.vx, w.vy], mc, cruV(c)); w.sfT = wt;
  cruBreak(c, x, y, v + CRU_HIT, -nx, -ny, null, false, dc);
  if (w.pix.length < 60) { w.vx += dw[0]; w.vy += dw[1]; w.imm = wt + 0.2; return true; } // (petit : il passe tel quel)
  const S = { cells: w.g.map(([i, j], n) => ({ i, j, col: w.pix[n][2] })), F: { x: w.x, y: w.y, ang: w.ang, cs: w.cs, csy: w.csy, ox: w.ox, oy: w.oy }, vx: w.vx, vy: w.vy, w: w.w, cid: w.cru, hits: Math.max(0, (w.hits || 0) - 1), len: w.rc * 2, ck: w.ck, lv: w.lv || 0, drag: dw };
  w.dead = true; if (w.cv) { freeCv(w.cv); w.cv = null; } infWreckAdd.push(...cruFrac(S, x, y, v + 30, nx, ny, null)); return true;
}
// un morceau de croiseur cogne la coque d'un autre : il la fissure, et se fissure
function cruDebrisHit(w, c, x, y, nx, ny, v) { // (n : de la coque vers le morceau)
  const fast = v >= CRU_FAST_W; if ((!fast && wt - (w.sfT ?? -1e9) < 0.45) || w.pix.length < 12) return; w.sfT = wt;
  if (fast) { // rapide mais trop léger pour briser la coque : c'est lui qui éclate
    if (w.pix.length >= 25 && (w.hits || 0) < 4) { const S = { cells: w.g.map(([i, j], n) => ({ i, j, col: w.pix[n][2] })), F: { x: w.x, y: w.y, ang: w.ang, cs: w.cs, csy: w.csy, ox: w.ox, oy: w.oy }, vx: w.vx, vy: w.vy, w: w.w, cid: w.cru, hits: w.hits || 0, len: w.rc * 2, ck: w.ck, lv: w.lv || 0, drag: [0, 0] };
      w.dead = true; if (w.cv) { freeCv(w.cv); w.cv = null; } infWreckAdd.push(...cruFrac(S, x, y, v + 30, nx, ny, null)); }
    return; }
   w.ckN = (w.ckN || 0) + 1; const p = Math.min(CRU_SOFT, v + 4), sz = w.sz;
  cruEmbers(() => ({ x, y }), w.vx, w.vy, 4 + 5 * w.ckN + 4 * (w.lv || 0), 15 + v, sz, nx, ny);
  if (c.cells.length >= 60 && w.pix.length > 60) { const S = cruSrc(c), k = cruCkHit(c, new Map(c.cells.map(e => [e[0] * 1000 + e[1], e[2]])), S.F, x, y, p * 0.7, -nx, -ny); // (une miette ne fissure pas la coque)
    if (k) { S.pre = k; S.ck = c.ck; cruBreakPre(c, S, x, y, v, -nx, -ny, null); } else if (c.ck) cruCkShow(c); }
  if (w.pix.length < 25) return;
  const F = { x: w.x, y: w.y, ang: w.ang, cs: w.cs, csy: w.csy, ox: w.ox, oy: w.oy }, k = cruCkHit(w, new Map(w.g.map(([i, j], n) => [i * 1000 + j, w.pix[n][2]])), F, x, y, p, nx, ny);
  if (k) { const S = { cells: w.g.map(([i, j], n) => ({ i, j, col: w.pix[n][2] })), F, vx: w.vx, vy: w.vy, w: w.w, cid: w.cru, hits: w.hits || 0, len: w.rc * 2, pre: k, ck: w.ck, lv: w.lv || 0 };
    w.dead = true; if (w.cv) { freeCv(w.cv); w.cv = null; } infWreckAdd.push(...cruFrac(S, x, y, v, nx, ny, null)); } else if (w.ck) cruCkShow(w);
}
function cruBreakPre(c, S, ix, iy, spd, nx, ny, b) { // la fissure a traversé la coque : il cède
  c.dead = true; for (const w of cruFrac(S, ix, iy, spd, nx, ny, b)) wrecks.push(w);
  if (!c.gas) cruGas(c, S.cells.filter((_, k) => k % 4 === 0).map(q => { const [x, y] = cruWorld(c, (q.i + 0.5) * S.F.cs - S.F.ox, (q.j + 0.5) * S.F.csy - S.F.oy); return { x, y }; }));
}
function cruWreckSoft(w, hb, hx, hy, nx, ny) { // un morceau de croiseur : vrai si le choc doux est traité ici
  if (hb.star || hb.i === undefined || w.pix.length < 4) return false;
  const rvx = w.vx - (hb.vx || 0), rvy = w.vy - (hb.vy || 0), rv = hyp(rvx, rvy), vn = rvx * nx + rvy * ny; if (rv >= CRU_FAST_W) return false;
  w.tT = wt; w.tb = hb.i; // au contact : s'il reste là, presque immobile, il se désagrège lentement (cruCrumble)
  const F = { x: w.x, y: w.y, ang: w.ang, cs: w.cs, csy: w.csy, ox: w.ox, oy: w.oy };
  if (rv >= CRU_SOFT_MIN && vn < 0 && w.pix.length >= 25 && !(wt - (w.sfT ?? -1e9) < 0.45)) { w.sfT = wt;
    const at = new Map(w.g.map(([i, j], k) => [i * 1000 + j, w.pix[k][2]])), cut = cruCkHit(w, at, F, hx, hy, rv, nx, ny);
    w.ckN = (w.ckN || 0) + 1; cruEmbers(() => ({ x: hx, y: hy }), w.vx, w.vy, 4 + 6 * w.ckN + 5 * (w.lv || 0), 15 + rv, w.sz, nx, ny);
    cruSoftFx(hx, hy, nx, ny, w.vx, w.vy, rv, w.pix[0][2], w.sz);
    if (cut) { const S = { cells: w.g.map(([i, j], k) => ({ i, j, col: w.pix[k][2] })), F, vx: w.vx, vy: w.vy, w: w.w, cid: w.cru, hits: w.hits || 0, len: w.rc * 2, pre: cut, ck: w.ck, lv: w.lv || 0 };
      w.dead = true; if (w.cv) { freeCv(w.cv); w.cv = null; } infWreckAdd.push(...cruFrac(S, hx, hy, rv, nx, ny, hb)); return true; }
    if (w.ck) cruCkShow(w); }
  // il rebondit un peu, bascule, et ne s'enfonce pas
  if (vn < 0) { const rx = hx - w.x, ry = hy - w.y, j = -(rv < 14 ? 1 : 1.04) * vn, fr = rv < 20 ? 0.14 : 0.1, /* (presque aucun rebond : l'énergie part dans les fissures et le frottement) */ tx = rvx - vn * nx, ty = rvy - vn * ny; w.vx += nx * j - tx * fr; w.vy += ny * j - ty * fr;
    w.w = Math.max(-1.2, Math.min(1.2, w.w * 0.8 + (rx * ny - ry * nx) * j * 0.7 / (w.rc * w.rc * 0.8 + 1))); }
  let deep = 0; { const c = Math.cos(w.ang), s = Math.sin(w.ang); for (const [lx, ly] of w.cp) { const x = w.x + lx * c - ly * s - hb.x, y = w.y + lx * s + ly * c - hb.y; if (Math.abs(x) < hb.r * 1.2 && Math.abs(y) < hb.r * 1.2) deep = Math.max(deep, surfR(hb, x, y) - hyp(x, y)); } }
  const up = Math.min(deep, 1.5); w.x += nx * up; w.y += ny * up;
  return true;
}
function infWreckFlush() { if (infWreckAdd.length) { wrecks.push(...infWreckAdd); infWreckAdd = []; } }
// traversé avec un bouclier : coupé net en deux le long du passage du vaisseau. Un tout petit éclair blanc ; les bords de la coupe en
// fusion (blanc, jaune, orange, rouge) qui refroidissent ; les deux carcasses s'écartent lentement
// laser : le rayon, refait à chaque image. Il traverse tout et coupe net ce qu'il croise (planète, croiseur, épave) ; seule une étoile
// l'arrête. Un trou noir le dévie dès sa lentille, comme de la lumière : il se courbe du côté où il passe et tombe dedans en spirale ovale
const LAS_R = 2600;
function lasPath(x, y, hx, hy, cap = 0, thru = false) { // (thru : la boule, qui traverse les planètes)
  // la ligne suivie : { P : points, stop : 'star' | 'hole' | null }
  const P = [[x, y]]; let end = cap || LAS_R, H = null, stop = null;
  for (const b of B) { if (!b || b.gone || !b.star) continue;
    const dx = b.x - x, dy = b.y - y, along = dx * hx + dy * hy, rr = b.bh ? b.r * INF_LENS : b.r, d = hyp(dx, dy), off = Math.abs(dx * hy - dy * hx);
    let t; if (d < rr) t = 0; else { if (along <= 0 || off >= rr) continue; t = along - Math.sqrt(rr * rr - off * off); }
    if (t < end) { end = t; H = b.bh ? b : null; stop = b.bh ? 'hole' : 'star'; } }
  if (eliteMode) for (const b of B) { if (!b || b.gone || b.star || b.bh) continue; const inv = !!L.planets[b.i].inv; if (thru && !inv) continue; // « Élite » : une planète ou une lune arrête le rayon (elle est détruite, mais protège ce qui est derrière)
    const dx = b.x - x, dy = b.y - y, along = dx * hx + dy * hy, off = Math.abs(dx * hy - dy * hx); if (along <= 0 || off >= b.r) continue;
    const t0 = bodyRay(b, x, y, hx, hy); if (t0 < 0) continue; const t = t0 + 0.5; if (t > 0 && t < end) { end = t; H = null; stop = inv ? 'star' : 'astre'; } } // (indestructible : le tir s'y arrête, comme sur une étoile)
  x += hx * end; y += hy * end; if (end > 0) P.push([x, y]); if (!H) return { P, stop };
  // dans la lentille : de la lumière lancée dans le trou noir. Elle garde son élan et se courbe vers lui, toujours du côté où elle passe
  // (jamais dans l'autre sens, quelle que soit la rotation du trou), de plus en plus serré, puis tombe dans la même spirale ovale que les
  // particules (repère étiré : grand axe vers le point d'entrée, comme leur canal). Visé en plein centre, elle y tombe tout droit
  const KE = 0.62, ph = Math.atan2(y - H.y, x - H.x), ce = Math.cos(ph), se = Math.sin(ph), PM = Math.atan(1 / 0.2); // (PM : pente de la spirale des particules)
  let u = (x - H.x) * ce + (y - H.y) * se, v = (-(x - H.x) * se + (y - H.y) * ce) / KE, a = Math.atan2((-hx * se + hy * ce) / KE, hx * ce + hy * se);
  const sd = u * Math.sin(a) - v * Math.cos(a) < 0 ? -1 : 1; // de quel côté du trou il passe
  for (let n = 0; n < 420; n++) {
    const d = hyp(u, v) || 1, ds = Math.max(1.2, d * 0.045), psi = Math.abs(Math.atan2(Math.sin(a - Math.atan2(-v, -u)), Math.cos(a - Math.atan2(-v, -u))));
    a += sd * Math.sin(psi) / d * ds * (0.25 + 0.75 * (psi / PM) ** 3); u += Math.cos(a) * ds; v += Math.sin(a) * ds;
    x = H.x + u * ce - v * KE * se; y = H.y + u * se + v * KE * ce;
    if (hyp(x - H.x, y - H.y) <= H.r) break;
    const S = B.find(b => b && b.star && !b.gone && !b.bh && hyp(b.x - x, b.y - y) < b.r); if (S) { P.push([x, y]); return { P, stop: 'star' }; }
    if (n % 2) P.push([x, y]);
  }
  P.push([x, y]); return { P, stop };
}
function lasPt(l, x, y) { // distance du point (x, y) au rayon
  const P = l.P || [[l.x0, l.y0], [l.x1, l.y1]]; let m = Infinity;
  for (let k = 1; k < P.length; k++) { const [ax, ay] = P[k - 1], sx = P[k][0] - ax, sy = P[k][1] - ay, s2 = sx * sx + sy * sy || 1, t = Math.max(0, Math.min(1, ((x - ax) * sx + (y - ay) * sy) / s2)); m = Math.min(m, hyp(x - ax - sx * t, y - ay - sy * t)); }
  return m;
}
function lasRay(l) {
  if (l.el) elBlock(l); // (« Élite » : le bouclier 4D arrête le rayon)
  const T = lasPath(l.x0, l.y0, l.hx, l.hy, l.max), P = T.P; l.P = P; l.stop = T.stop; if (l.el && T.stop === 'astre' && !l.max) l.max = hyp(P[1][0] - l.x0, P[1][1] - l.y0); // (l'astre détruit ne laisse pas passer la fin du tir)
  [l.x1, l.y1] = P[P.length - 1];
  const cutP = [], cutC = [], cutW = [], sC = new Set(), sW = new Set(), sP = new Set();
  for (let k = 1; k < P.length; k++) { // tronçon par tronçon (un seul tant qu'aucun trou noir ne le dévie)
    const [x0, y0] = P[k - 1], end = hyp(P[k][0] - x0, P[k][1] - y0); if (end < 1e-6) continue; const hx = (P[k][0] - x0) / end, hy = (P[k][1] - y0) / end;
    for (const b of B) { // les planètes et lunes traversées : chacune coupée une fois par tir
      if (!b || b.gone || b.star || b.bh || (b.i === 0 && infMode) || b.i >= l.nB || L.planets[b.i].inv || l.cutB.includes(b.i) || sP.has(b.i)) continue;
      const dx = b.x - x0, dy = b.y - y0, along = dx * hx + dy * hy, off = Math.abs(dx * hy - dy * hx); if (off >= b.r) continue;
      const t = eliteMode ? bodyRay(b, x0, y0, hx, hy) : along - Math.sqrt(b.r * b.r - off * off); if (t > 0 && t < end) { sP.add(b.i); cutP.push([b.i, x0 + hx * t, y0 + hy * t, hx, hy]); } }
    for (const o of infCru) { if (o.id === l.cid || o.dead || !o.in || sC.has(o) || (l.shd && o.el === l.shd) || (l.wo && l.wo.has(o))) continue; // les croiseurs traversés (« Élite » : un tir ne blesse un croiseur qu'une fois)
      const dx = o.x - x0, dy = o.y - y0, along = dx * hx + dy * hy, off = Math.abs(dx * hy - dy * hx), rr = o.len * 0.55; if (along + rr <= 0 || off >= rr) continue;
      if (l.el) { const t = elHull(o, x0, y0, hx, hy, end); if (t >= 0) { sC.add(o); cutC.push([o, x0 + hx * t, y0 + hy * t, hx, hy]); } continue; }
      const st = o.len / o.gw; for (let t = Math.max(0, along - rr); t < Math.min(end, along + rr); t += st) if (cruCellHit(o, x0 + hx * t, y0 + hy * t)) { sC.add(o); cutC.push([o, x0 + hx * t, y0 + hy * t, hx, hy]); break; } }
    for (const w of wrecks) { if (!w.cru || w.dead || !w.pix || !w.pix.length || w.lasK === l.key || sW.has(w)) continue; // les épaves traversées
      const dx = w.x - x0, dy = w.y - y0, along = dx * hx + dy * hy; if (along + w.rc <= 0 || along - w.rc >= end || Math.abs(dx * hy - dy * hx) >= w.rc) continue;
      const c = Math.cos(w.ang), s = Math.sin(w.ang), m = Math.max(w.cs, w.csy) * 0.6; let tw = Infinity;
      for (const p of w.pix) { const px = w.x + p[0] * c - p[1] * s - x0, py = w.y + p[0] * s + p[1] * c - y0, t = px * hx + py * hy; if (t > 0 && t < end && t < tw && Math.abs(px * hy - py * hx) < m) tw = t; }
      if (tw < Infinity) { sW.add(w); cutW.push([w, x0 + hx * tw, y0 + hy * tw, hx, hy]); } }
  }
  for (const [w, x, y, hx, hy] of cutW) wreckSlice(w, x, y, hx, hy, l.key);
  if (l.el) { for (const q of cutC) { const o = q[0]; if (o.el && !o.suck && elWound(o, q[1], q[2], q[3], q[4], o.len / o.gw * 0.75, l.el, l.key)) { q[5] = 1; (l.wo = l.wo || new Set()).add(o); elZHit(l, 'hL', o, true); } else elHit(l, o); } /* (zones : voir elWound) */ for (const q of cutP) elCut(l, q[0]); }
  for (const [o, x, y, hx, hy, w] of cutC) { if (w) continue; const n0 = wrecks.length; cruSlice(o, x, y, hx, hy, true); for (let k = n0; k < wrecks.length; k++) wrecks[k].lasK = l.key; }
  for (const [i, x, y, hx, hy] of cutP) { l.cutB.push(i); if (l.el) { const D = dynBody(i); (D.own = D.own || {})[i] = l.el; } /* « Élite » : les morceaux sont à celui qui a tiré */ cruLaserCut(i, x, y, hx, hy); }
  if (l.el) elBeltCut(l);
}
function wreckSlice(w, px, py, ux, uy, key) { // une épave de croiseur coupée net par un laser, le long du rayon
  w.dead = true;
  const ca = Math.cos(w.ang), sa = Math.sin(w.ang), cs = Math.max(w.cs, w.csy), F = { x: w.x, y: w.y, ang: w.ang, cs: w.cs, csy: w.csy, ox: w.ox, oy: w.oy }, vw = w.w || 0;
  const pts = w.pix.map((p, k) => { const x = w.x + p[0] * ca - p[1] * sa, y = w.y + p[0] * sa + p[1] * ca; return { i: w.g[k][0], j: w.g[k][1], col: p[2], x, y, sd: (x - px) * uy - (y - py) * ux }; });
  const sz = Math.max(0.6, cs * scale * 0.5); cruCutAdd(w.cru, F, px, py, ux, uy, cs * 0.75, pts.filter(q => Math.abs(q.sd) < cs * 0.75));
  for (const q of pts) if (Math.abs(q.sd) < cs * 0.75) { const a = Math.random() * Math.PI * 2, v = 8 + Math.random() * 40; // la coupe : des gouttes en fusion
    particles.push({ x: q.x, y: q.y, vx: w.vx + Math.cos(a) * v + ux * 25, vy: w.vy + Math.sin(a) * v + uy * 25, life: 0.6 + Math.random() * 1.4, max: 2, rgb: MOLT[Math.floor(Math.random() * 4)], sz }); }
  [1, -1].forEach(sg => {
    const half = pts.filter(q => q.sd * sg >= cs * 0.75);
    if (half.length < 8) { for (const q of half) particles.push({ x: q.x, y: q.y, vx: w.vx + (Math.random() - 0.5) * 30, vy: w.vy + (Math.random() - 0.5) * 30, life: 1 + Math.random(), max: 2, rgb: MOLT[Math.floor(Math.random() * 4)], sz }); return; }
    const p = cruPiece(half, F, w.cru, w.hits || 0), nx = uy * sg, ny = -ux * sg, away = 4 + 8 * 300 / (half.length + 300);
    p.vx = w.vx - vw * (p.y - w.y) + nx * away; p.vy = w.vy + vw * (p.x - w.x) + ny * away; p.w = vw + sg * (0.03 + Math.random() * 0.06); p.lv = w.lv; p.lasK = key;
    wrecks.push(p);
    const edge = []; half.forEach((q, k) => { const d = Math.abs(q.sd); if (d < cs * 3.5) edge.push([k, d / (cs * 3.5), q.col]); });
    for (const [k, f] of edge) p.pix[k][2] = MOLT[Math.min(4, Math.floor(f * 4))];
    infMelt.push({ w: p, edge, t0: wt, dur: 9 });
  });
  flashes.push({ x: px, y: py, r: 18, t0: performance.now(), rgb: '255,255,255', dur: 200 });
}
function cruSlice(c, px = ship.x, py = ship.y, dx = ship.vx, dy = ship.vy, las = false) { // coupé le long de la droite passant par (px, py), de direction (dx, dy)
  c.dead = true;
  const S = cruSrc(c), F = S.F, ca = Math.cos(F.ang), sa = Math.sin(F.ang), sv = hyp(dx, dy) || 1, ux = dx / sv, uy = dy / sv, cs = F.cs;
  const pts = S.cells.map(q => { const lx = (q.i + 0.5) * cs - F.ox, ly = (q.j + 0.5) * F.csy - F.oy, x = c.x + lx * ca - ly * sa, y = c.y + lx * sa + ly * ca; return { ...q, x, y, sd: (x - px) * uy - (y - py) * ux }; });
  const sz = Math.max(0.6, cs * scale * 0.5); if (las) cruCutAdd(c.id, F, px, py, ux, uy, cs * 0.75, pts.filter(q => Math.abs(q.sd) < cs * 0.75)); // (au laser : bord droit)
  for (const q of pts) if (Math.abs(q.sd) < cs * 0.75) { const a = Math.random() * Math.PI * 2, v = 8 + Math.random() * 40; // la coupe : des gouttes en fusion
    particles.push({ x: q.x, y: q.y, vx: S.vx + Math.cos(a) * v + ux * 25, vy: S.vy + Math.sin(a) * v + uy * 25, life: 0.6 + Math.random() * 1.4, max: 2, rgb: MOLT[Math.floor(Math.random() * 4)], sz }); }
  [1, -1].forEach(sg => {
    const half = pts.filter(q => q.sd * sg >= cs * 0.75); if (half.length < 10) return;
    const w = cruPiece(half, F, c.id, 1), nx = uy * sg, ny = -ux * sg, away = 6 + 10 * 300 / (half.length + 300);
    w.vx = S.vx + nx * away + ux * 4; w.vy = S.vy + ny * away + uy * 4; w.w = sg * (0.04 + Math.random() * 0.08) * ((w.x - px) * ux + (w.y - py) * uy > 0 ? 1 : -1);
    wrecks.push(w);
    const edge = []; half.forEach((q, k) => { const d = Math.abs(q.sd); if (d < cs * 3.5) edge.push([k, d / (cs * 3.5), q.col]); });
    for (const [k, f] of edge) w.pix[k][2] = MOLT[Math.min(4, Math.floor(f * 4))];
    infMelt.push({ w, edge, t0: wt, dur: 9 });
  });
  flashes.push({ x: px, y: py, r: 22, t0: performance.now(), rgb: '255,255,255', dur: 220 }); // un tout petit éclair blanc
  if (!c.gas) cruGas(c, pts);
}
function cruMeltTick() { // les bords en fusion refroidissent : du blanc au rouge sombre, puis la couleur de la coque
  if (!infMelt.length || Math.round(wt / DT) % 4) return;
  infMelt = infMelt.filter(m => {
    const e = (wt - m.t0) / m.dur, done = m.w.dead || e >= 1;
    let ch = false;
    for (const [n, f, col] of m.edge) { const p = m.w.pix[n]; if (!p || (m.w.ckS && m.w.ckS.has(n))) continue; const k = Math.min(5, Math.floor((f + e * 1.6) * 4)), v = done || k >= 5 ? col : MOLT[k]; if (p[2] !== v) { p[2] = v; p[3] = 0; ch = true; } }
    if (ch) m.w.cvDirty = true; return !done;
  });
}
function cruMeltReset() { for (const m of infMelt) { for (const [n, , col] of m.edge) { const p = m.w.pix[n]; if (p) { p[2] = col; p[3] = 0; } } m.w.cvDirty = true; } infMelt = []; }
// le laser coupe net la planète ou la lune qu'il touche, le long du rayon : deux morceaux, les bords de la coupe en fusion
// (blanc, jaune, orange, rouge, comme un croiseur traversé). Trop au bord pour couper en deux : le bout est tranché
function cruLaserCut(i, px, py, tx, ty, rw = 5) { // rw : largeur du trait (la boule : bien plus large)
  const D = dynBody(i), A = snapshot(L, wt)[i]; if (!A || A.gone || !D.h[i]) return;
  const n0 = L.planets.length, now = performance.now(), nx = -ty, ny = tx;
  let ok = splitPlanet(i, -1, A, { x: px, y: py, vx: A.vx + tx * 60, vy: A.vy + ty * 60, r: rw });
  if (!ok) { // trop au bord : le bout est tranché (comme un choc rasant)
    const h = D.h[i], w = 6, sd = (A.x - px) * nx + (A.y - py) * ny, sg = sd >= 0 ? 1 : -1;
    const poly = h.map((r, k) => { const a = k / PROF_N * Math.PI * 2; return [A.x + Math.cos(a) * r, A.y + Math.sin(a) * r]; });
    const keep = clipHalf(poly, px, py, nx * sg, ny * sg, w);
    if (keep.length >= 3) { const nh = radialProfile(keep, A.x, A.y), rc = D.rc[i] || 1, cut = [];
      for (let k = 0; k < PROF_N; k++) { const v = Math.max(rc, Math.min(h[k], nh[k])); if (v < h[k] - 0.5) { cut.push([k, v, h[k]]); h[k] = v; } }
      if (cut.length) { debris(i, cut, A.vx + tx * 60, A.vy + ty * 60, 90); D.rmax[i] = Math.max(...h); massOf(i); ok = true; } }
  }
  if (!ok) return;
  for (let n = n0; n < L.planets.length; n++) infNoGraze.add(n);
  // la coupe : des gouttes en fusion le long du rayon, à travers l'astre
  const r = A.r, off = (px - A.x) * nx + (py - A.y) * ny, half = Math.sqrt(Math.max(0, r * r - off * off)), cx = A.x + nx * off, cy = A.y + ny * off;
  const n = Math.min(160, Math.round(half * 1.2));
  for (let k = 0; k < n; k++) { const u = (Math.random() * 2 - 1) * half, a = Math.random() * Math.PI * 2, v = 6 + Math.random() * 30;
    particles.push({ x: cx + tx * u + nx * (Math.random() - 0.5) * 4, y: cy + ty * u + ny * (Math.random() - 0.5) * 4, vx: A.vx + Math.cos(a) * v, vy: A.vy + Math.sin(a) * v, life: 1 + Math.random() * 2.5, max: 3.5, rgb: MOLT[Math.floor(Math.random() * 4)], sz: 1 + Math.random() }); }
  flashes.push({ x: px, y: py, r: 22, t0: now, rgb: '255,255,255', dur: 220 });
  invalidate(L); B = snapshot(L, wt);
}
// ===== Croiseurs : braises, désagrégation, étoiles =====
// pixels incandescents projetés (blanc, jaune, orange, rouge ; un sur quatre est une goutte en fusion, avec son halo)
function cruEmbers(at, vx, vy, n, v0, sz, nx = 0, ny = 0) {
  const rnd = Math.random; n = Math.min(infEnd ? 360 : 200, Math.round(n * (infEnd ? 1.6 : 1)));
  for (let k = 0; k < n; k++) { const q = at(), a = nx || ny ? Math.atan2(ny, nx) + (rnd() - 0.5) * 2.7 : rnd() * Math.PI * 2, v = v0 * (0.25 + rnd() * 1.6), lf = 0.8 + rnd() * 2.6;
    const p = { x: q.x, y: q.y, vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, life: lf, max: lf, rgb: MOLT[Math.floor(rnd() * 4)], sz: sz * (0.45 + rnd() * 0.6), grav: true, slide: true, nq: 1 }; // (nq : toujours affichés)
    if (rnd() < 0.25) { p.magma = rnd() * 0.25; p.sz *= 1.3; } particles.push(p); }
}
// retire des cases à un morceau (keep : rang → gardée ?) ; ses fissures et ses bords en fusion suivent. Le morceau intact est gardé
// de côté (w.full), pour le retour 4D
const cruWhole = w => ({ t: wt, pix: w.pix.map(p => p.slice(0, 3)), g: w.g, ox: w.ox, oy: w.oy, rc: w.rc });
function cruTrim(w, keep) {
  if (!w.full) w.full = cruWhole(w);
  const map = new Int32Array(w.pix.length).fill(-1), pix = [], g = []; w.pix.forEach((p, n) => { if (keep(n)) { map[n] = pix.length; pix.push(p); g.push(w.g[n]); } });
  for (const m of infMelt) if (m.w === w) { m.edge = m.edge.filter(e => map[e[0]] >= 0).map(e => [map[e[0]], e[1], e[2]]); m.gl = null; }
  if (pix.length) { // son centre suit ce qu'il en reste
    let mx = 0, my = 0; for (const p of pix) { mx += p[0]; my += p[1]; } mx /= pix.length; my /= pix.length; const c = Math.cos(w.ang), s = Math.sin(w.ang);
    for (const p of pix) { p[0] -= mx; p[1] -= my; } w.x += mx * c - my * s; w.y += mx * s + my * c; w.ox += mx; w.oy += my;
    w.rc = Math.max(...pix.map(p => hyp(p[0], p[1]))) + Math.max(w.cs, w.csy); }
  cruSetPix(w, pix, g);
}
function cruSetPix(w, pix, g) { w.pix = pix; w.g = g; const st = Math.max(1, Math.round(pix.length / 50)); w.cp = pix.filter((_, k) => k % st === 0); w.ckS = null; w.cvDirty = true; if (w.ck && pix.length) cruCkShow(w); }
function cruWreckEnd(w, b, star) { // les dernières cases partent en braises
  const c = Math.cos(w.ang), s = Math.sin(w.ang), l = w.pix; w.dead = true; if (w.cv) { freeCv(w.cv); w.cv = null; }
  if (l.length) cruEmbers(() => { const p = l[Math.floor(Math.random() * l.length)]; return { x: w.x + p[0] * c - p[1] * s, y: w.y + p[0] * s + p[1] * c }; }, b.vx || 0, b.vy || 0, l.length * 1.5, star ? 25 : 10, w.sz);
}
// la vie des morceaux : posés contre un astre, presque immobiles, ils se désagrègent lentement (une quinzaine de secondes) ; contre
// une étoile, seul ce qui y entre est dévoré
function cruWreckLife() {
  const st = Math.round(wt / DT), stars = B.filter(b => b && b.star && !b.gone); let dead = false; // (un trou noir aussi : il les dévore peu à peu, sans en effacer un bloc d'un coup)
  for (const w of wrecks) {
    if (!w.cru || w.dead || !w.g) continue;
    if (w.full && wt < w.full.t) { const f = w.full; w.full = null; w.still = 0; w.n0 = 0; w.dead = false; w.ox = f.ox; w.oy = f.oy; w.rc = f.rc; cruSetPix(w, f.pix, f.g); } // (la 4D a remonté le temps : il est de nouveau entier)
    let S = null; for (const q of stars) if (hyp(q.x - w.x, q.y - w.y) < Math.max(q.za || 0, q.r * (q.bh && w.born !== undefined ? 18 : 1.15)) + w.rc) { S = q; break; } // (un éclat projeté hors de la lentille y retombe)
    if (S && w.rel && wt < w.rel) S = null; // (un morceau de l'anneau rompu : il s'éloigne d'abord)
    if (S && S.bh) { cruLensPull(w, S); if ((st + w.cru) % 4 === 0 && w.born !== wt) { cruLensEat(w, S, 4 * DT); dead = dead || w.dead; } continue; }
    if (S) { cruStarPull(w, S); if ((st + w.cru) % 4 === 0 && w.born !== wt) { cruStarEat(w, S, 4 * DT); dead = dead || w.dead; } continue; }
    const b = w.tb !== undefined && wt >= w.tT && wt - w.tT < 0.6 ? B[w.tb] : null, calm = b && !b.gone && hyp(w.vx - (b.vx || 0), w.vy - (b.vy || 0)) < 12;
    w.still = calm ? (w.still || 0) + DT : Math.max(0, (w.still || 0) - DT * 0.5);
    if (w.still > 1.2 && b && !b.gone && (st + w.cru) % 6 === 0) { cruCrumble(w, b); dead = dead || w.dead; }
  }
  if (dead) wrecks = wrecks.filter(w => !w.dead);
}
function cruCrumble(w, b) { // quelques cases du bord s'en vont, d'abord du côté de l'astre ; celles qui vont partir rougeoient
  const rnd = Math.random, N = w.pix.length; if (!w.n0) w.n0 = N; if (N < 5) { cruWreckEnd(w, b); return; }
  const has = new Set(w.g.map(([i, j]) => i * 1000 + j)), c = Math.cos(w.ang), s = Math.sin(w.ang), L2 = [];
  w.g.forEach(([i, j], n) => { let o = 0; for (const [a, e] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!has.has((i + a) * 1000 + j + e)) o++; if (!o) return;
    const p = w.pix[n], x = w.x + p[0] * c - p[1] * s, y = w.y + p[0] * s + p[1] * c; L2.push([o + rnd() * 2.5 - (hyp(x - b.x, y - b.y) - b.r) / (w.rc * 0.8 + 1), n, x, y]); });
  L2.sort((p, q) => q[0] - p[0]); const k = Math.floor(w.n0 * 0.0075 + rnd()), go = L2.slice(0, k), out = new Set(go.map(q => q[1]));
  for (const [, n, x, y] of go) { const a = rnd() * Math.PI * 2, v = 2 + rnd() * 11, ux = (x - b.x) / b.r, uy = (y - b.y) / b.r, hot = rnd() < 0.5, lf = 2 + rnd() * 4;
    const q = { x, y, vx: (b.vx || 0) + Math.cos(a) * v + ux * 7, vy: (b.vy || 0) + Math.sin(a) * v + uy * 7, life: lf, max: lf, rgb: hot ? MOLT[1 + Math.floor(rnd() * 3)] : w.pix[n][2], sz: w.sz * (0.6 + rnd() * 0.4), grav: true, slide: true, nq: 1 }; if (hot && rnd() < 0.4) q.magma = rnd() * 0.3; particles.push(q); }
  if (!k) return; const warm = L2.slice(k, k * 4).map(q => q[1]); if (!w.full) w.full = cruWhole(w);
  for (const n of warm) if (rnd() < 0.5) { w.pix[n][2] = MOLT[2 + Math.floor(rnd() * 3)]; w.pix[n][3] = 0; }
  cruTrim(w, n => !out.has(n));
}
// dans la zone d'une étoile, sa chute est bridée : il s'enfonce lentement, en tournant avec elle (o : croiseur ou morceau)
function cruStarPull(o, S) {
  const w = !!o.g, [vx, vy] = w ? [o.vx, o.vy] : cruV(o), [cx, cy] = !w && o.cen ? cruWorld(o, o.cen[0], o.cen[1]) : [o.x, o.y], dx = cx - S.x, dy = cy - S.y, // (cx, cy : centre de ce qui reste)
     d = hyp(dx, dy) || 1, ux = dx / d, uy = dy / d, sg = starSpin(visP(S.i), S.i) < 0 ? -1 : 1;
  const rvx = vx - (S.vx || 0), rvy = vy - (S.vy || 0), k = 1 - Math.exp(-2.5 * DT), size = w ? o.rc : o.len * 0.5, vr0 = rvx * ux + rvy * uy, vt0 = -rvx * uy + rvy * ux;
  const vr = vr0 + (-(o.tv || 14 + size * 0.08) - vr0) * k, /* (tv : un morceau garde l'allure du croiseur dont il vient) */ vt = vt0 + (sg * 9 - vt0) * k, ax = (S.vx || 0) + ux * vr - uy * vt - vx, ay = (S.vy || 0) + uy * vr + ux * vt - vy;
  if (w) { o.nf = wt; const [gx, gy] = o.ng || eliteMode ? [0, 0] : gravity(B, o.x, o.y); o.vx += ax - gx * DT; o.vy += ay - gy * DT; o.w += (sg * 0.12 - o.w) * k; } // (sa pesanteur est compensée : la chute reste lente)
  else { o.dvx = (o.dvx || 0) + ax; o.dvy = (o.dvy || 0) + ay; o.w = (o.w || 0) + (sg * 0.1 - (o.w || 0)) * k; }
}
// ce qui est entré dans l'étoile est arraché à la coque : la matière ressort au bord, là où elle y entre, et tourne dans le sens de
// l'étoile avant d'y retomber ; la tôle toute proche fond (blanc, jaune, orange, rouge) ; le reste de la coque est intact
function cruStarEat(o, S, dt) {
  const w = !!o.g, rnd = Math.random, ang = w ? o.ang : o.a, c = Math.cos(ang), s = Math.sin(ang), cs = w ? o.cs : o.len / o.gw, N = w ? o.pix.length : o.cells.length, sg = starSpin(visP(S.i), S.i) < 0 ? -1 : 1, band = cs * 9;
  const X = new Float64Array(N), Y = new Float64Array(N), Dd = new Float64Array(N), out = new Set(), near = [], col = n => w ? o.pix[n][2] : o.cells[n][2];
  for (let n = 0; n < N; n++) { let lx, ly; if (w) { lx = o.pix[n][0]; ly = o.pix[n][1]; } else { lx = ((o.cells[n][0] + 0.5) / o.gw - 0.5) * o.len; ly = ((o.cells[n][1] + 0.5) / o.gh - 0.5) * o.wd; }
    X[n] = o.x + lx * c - ly * s; Y[n] = o.y + lx * s + ly * c; Dd[n] = hyp(X[n] - S.x, Y[n] - S.y) - S.r; if (Dd[n] < -cs * 0.4) out.add(n); else if (Dd[n] < band) near.push(n); }
  if (!out.size && !near.length) return;
  for (const n of near) if (rnd() < 2.2 * dt * (1 - Math.max(0, Dd[n]) / band) ** 2) out.add(n); // le bord s'effiloche un peu avant d'entrer
  { const cap = cruDustCap(); if (out.size > cap) { const keep = [...out].sort((a, b) => Dd[a] - Dd[b]).slice(0, cap); out.clear(); for (const n of keep) out.add(n); } } // (le plus enfoncé d'abord ; le reste au pas suivant)
  const room = Math.max(0, (infLite() ? 1300 : TIDE_MAX) - tideCount), share = Math.min(1, room / Math.max(1, out.size * 3), 120 / Math.max(1, out.size));
  const mul = infEnd ? 3 : 2; for (const n of out) for (let m = 0; m < mul; m++) { if (m && rnd() > share) continue; // (au moins un grain par case avalée)
    const pl = hyp(X[n] - S.x, Y[n] - S.y) || 1, sp = (rnd() - 0.5) * 0.3, ux0 = (X[n] - S.x) / pl, uy0 = (Y[n] - S.y) / pl, ux = ux0 * Math.cos(sp) - uy0 * Math.sin(sp), uy = ux0 * Math.sin(sp) + uy0 * Math.cos(sp), R = S.r * (1.02 + 0.75 * rnd() ** 1.6), vc = Math.sqrt(S.m / R) * (0.75 + rnd() * 0.32), vo = 2 + rnd() * 12;
    tideCount++; particles.push({ x: S.x + ux * R, y: S.y + uy * R, vx: (S.vx || 0) - uy * sg * vc + ux * vo, vy: (S.vy || 0) + ux * sg * vc + uy * vo, life: Infinity, max: 1, sz: 0.6 + rnd() * 0.8, grav: true, slide: true, tide: S.i, tb: 6, c: quantRGB(col(n)), nq: 1, fw: 0.1 }); } // (fw : un croiseur ne fait presque pas grossir l'étoile)
  const molt = n => Dd[n] < band ? MOLT[Math.min(4, Math.max(0, Math.floor(Math.max(0, Dd[n]) / band * 5 + (w ? cruHash(o.g[n][0], o.g[n][1], 3) : cruHash(o.cells[n][0], o.cells[n][1], 3)) * 1.2 - 0.3)))] : null;
  if (w) {
    if (!o.full) o.full = cruWhole(o);
    for (const n of near) if (!out.has(n)) { o.pix[n][2] = molt(n); o.pix[n][3] = 0; } o.cvDirty = true;
    if (out.size) { const x0 = o.x, y0 = o.y; cruTrim(o, n => !out.has(n)); o.vx -= (o.w || 0) * (o.y - y0); o.vy += (o.w || 0) * (o.x - x0); } /* (son centre se déplace : la vitesse suit, sans à-coup) */ if (o.pix.length < 8) { cruWreckEnd(o, S, true); return; }
    if (out.size) { // un morceau traversé à son tour : ses parties ne tiennent plus ensemble
      const l = cruComps(o.g.map(([i, j], n) => [i, j, o.pix[n][2]]), 1), nm = Math.max(8, Math.min(30, o.pix.length * 0.1)) /* (un petit bout qui se détache part en grains : le gros morceau reste le même) */, big = l.filter(q => q.length >= nm), F = { x: o.x, y: o.y, ang: o.ang, cs: o.cs, csy: o.csy, ox: o.ox, oy: o.oy }, ring = cruRingParts(l.flat(), F, S, 3);
      if (!ring && l.length > 1 && big.length === 1) { // de simples miettes : elles partent en grains, le morceau reste le même
        const lost = new Set(l.filter(q => q.length < nm).flat().map(q => q[0] * 1000 + q[1])), c2 = Math.cos(o.ang), s2 = Math.sin(o.ang); o.g.forEach(([i, j], n) => { if (!lost.has(i * 1000 + j)) return; const [lx, ly, cc] = o.pix[n], a = rnd() * Math.PI * 2, v = 4 + rnd() * 12; tideCount++;
          particles.push({ x: o.x + lx * c2 - ly * s2, y: o.y + lx * s2 + ly * c2, vx: o.vx + Math.cos(a) * v, vy: o.vy + Math.sin(a) * v, life: Infinity, max: 1, sz: Math.max(0.5, cs * 0.35), grav: true, slide: true, tide: S.i, tb: 0, fw: 0.1, c: cc }); });
        cruTrim(o, n => !lost.has(o.g[n][0] * 1000 + o.g[n][1])); }
      else if (ring || l.length > 1) { if (!ring && !big.length) cruWreckEnd(o, S, true); else cruStarPieces(o, ring || big, F, o.cru, S, o.vx, o.vy, o.w || 0, o.hits || 1, o.lv || 1); } }
    return;
  }
  const hot = new Set(near); o.cells = o.cells.map((q, n) => hot.has(n) ? [q[0], q[1], molt(n)] : q).filter((_, n) => !out.has(n));
  if (o.cells.length < 12) { cruDust(o, o.cells, S); o.dead = true; o.gone = true; flashes.push({ x: o.x, y: o.y, r: 24 + o.len * 0.06, t0: performance.now(), rgb: '255,220,170', dur: 450 }); return; }
  { let mx = 0, my = 0; for (const q of o.cells) { mx += q[0] + 0.5; my += q[1] + 0.5; } o.cen = [(mx / o.cells.length / o.gw - 0.5) * o.len, (my / o.cells.length / o.gh - 0.5) * o.wd]; }
  // l'étoile l'a traversé de part en part : les parties séparées deviennent des morceaux indépendants, dévorés à leur tour
  if (o.el) { elBurn(o, S); return; } // (« Élite » : dégâts par zones)
  if (cruRingCut(o, S)) return; // (l'étoile au milieu de la coque : l'anneau qui reste se rompt)
  if (cruSplit(o, S)) return;
  cruRender(o);
}
// l'étoile est entrée dans la coque par son milieu : ce qui reste l'entoure comme un anneau d'un seul tenant, qui tournerait avec elle
// d'un bloc. Il se rompt en 3 ou 4 morceaux, qui continuent de tomber vers elle chacun de son côté
function cruRingParts(cells, F, S, nS) { // null si la matière n'entoure pas l'étoile ; sinon, ses parties une fois l'anneau rompu
  if (cells.length < 24) return null; const ca = Math.cos(F.ang), sa = Math.sin(F.ang), dx = S.x - F.x, dy = S.y - F.y, sx = dx * ca + dy * sa, sy = -dx * sa + dy * ca, ang = q => Math.atan2((q[1] + 0.5) * F.csy - F.oy - sy, (q[0] + 0.5) * F.cs - F.ox - sx);
  if (new Set(cells.map(q => Math.floor((ang(q) + Math.PI) / (Math.PI / 4)) & 7)).size < 6) return null; const a0 = Math.random() * Math.PI * 2, sec = Array.from({ length: nS }, () => []);
  for (const q of cells) { const a = (((ang(q) - a0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); sec[Math.min(nS - 1, Math.floor(a / (Math.PI * 2 / nS)))].push(q); }
  const l = sec.flatMap(q => cruComps(q, 8)); return l.length > 1 ? l : null;
}
function cruStarPieces(o, parts, F, cid, S, vx, vy, vw, hits, lv) {
  // coupé pendant qu'il brûle : chaque partie poursuit sa chute sans à-coup, comme si rien ne l'avait séparée ; elles s'écartent à peine, de côté
  const n0 = wrecks.length, tv = o.tv || 14 + (o.g ? o.rc : o.len * 0.5) * 0.08, w0 = [o.x, o.y]; cruLensPieces(o, parts, F, cid, S, vx, vy, vw, hits, lv); const l = wrecks.slice(n0); if (!l.length) return;
  const mx = l.reduce((a, p) => a + p.x, 0) / l.length - S.x, my = l.reduce((a, p) => a + p.y, 0) / l.length - S.y;
  for (const p of l) { const dx = p.x - w0[0], dy = p.y - w0[1], ex = p.x - S.x, ey = p.y - S.y, d = hyp(ex, ey) || 1, sd = l.length > 1 ? Math.sign(mx * ey - my * ex) * 5 : 0; p.vx = vx - vw * dy - ey / d * sd; p.vy = vy + vw * dx + ex / d * sd; p.w = vw; p.tv = tv; }
}
function cruComps(cells, min) { // parties d'un seul tenant (cases voisines)
  const at = new Map(cells.map(q => [q[0] * 1000 + q[1], q])), seen = new Set(), out = [];
  for (const k0 of at.keys()) { if (seen.has(k0)) continue; const l = [], q = [k0]; seen.add(k0); while (q.length) { const k = q.pop(); l.push(at.get(k)); for (const e of [1000, -1000, 1, -1]) if (at.has(k + e) && !seen.has(k + e)) { seen.add(k + e); q.push(k + e); } } if (l.length >= min) out.push(l); }
  return out;
}
// ===== Trou noir : la lentille désagrège un croiseur (ou un de ses morceaux) =====
// il est attiré de plus en plus vite et entraîné dans la rotation ; sa coque est rongée case par case, plus vite près du trou, le long
// de veines plus fragiles (bords déchiquetés, trous) ; et des fissures en zigzag la cassent en morceaux qui s'écartent
function cruLensPull(o, S) {
  const w = !!o.g, [vx, vy] = w ? [o.vx, o.vy] : cruV(o), [cx, cy] = !w && o.cen ? cruWorld(o, o.cen[0], o.cen[1]) : [o.x, o.y], dx = cx - S.x, dy = cy - S.y, d = hyp(dx, dy) || 1, ux = dx / d, uy = dy / d;
  const sg = starSpin(visP(S.i), S.i) < 0 ? -1 : 1, RL = S.r * INF_LENS, e = Math.max(0, Math.min(1, (RL - d) / (RL - S.r))), k = 1 - Math.exp(-(0.9 + 1.6 * e) * DT);
  const rvx = vx - (S.vx || 0), rvy = vy - (S.vy || 0), vr0 = rvx * ux + rvy * uy, vt0 = -rvx * uy + rvy * ux;
  const V = Math.max(RL, 280), vr = vr0 + (-V * (0.1 + 0.22 * e) - vr0) * k, vt = vt0 + (sg * V * (0.06 + 0.26 * e) - vt0) * k, ax = (S.vx || 0) + ux * vr - uy * vt - vx, ay = (S.vy || 0) + uy * vr + ux * vt - vy;
  if (w) { o.nf = wt; const [gx, gy] = o.ng || eliteMode ? [0, 0] : gravity(B, o.x, o.y); o.vx += ax - gx * DT; o.vy += ay - gy * DT; o.w = (o.w || 0) + (sg * (0.25 + 0.9 * e) - (o.w || 0)) * k; } // (sa pesanteur est compensée)
  else { o.dvx = (o.dvx || 0) + ax; o.dvy = (o.dvy || 0) + ay; o.w = (o.w || 0) + (sg * (0.12 + 0.3 * e) - (o.w || 0)) * k; }
}
const cruHash = (a, b, s) => { const h = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); };
function cruVein(i, j, s) { // solidité de la tôle (0 fragile, 1 solide) : taches et veines irrégulières, fixes pour chaque croiseur
  const f = (x, y, q) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, U = u * u * (3 - 2 * u), V = v * v * (3 - 2 * v); return (cruHash(a, b, q) * (1 - U) + cruHash(a + 1, b, q) * U) * (1 - V) + (cruHash(a, b + 1, q) * (1 - U) + cruHash(a + 1, b + 1, q) * U) * V; };
  return Math.min(1, Math.abs(f(i / 7, j / 7, s) - 0.5) * 2.6) * 0.65 + f(i / 2.6, j / 2.6, s + 9) * 0.35;
}
function cruLensEat(o, S, dt) {
  const w = !!o.g, rnd = Math.random, id = w ? o.cru : o.id, N = w ? o.pix.length : o.cells.length, ang = w ? o.ang : o.a, c = Math.cos(ang), s = Math.sin(ang), cs = w ? o.cs : o.len / o.gw, csy = w ? o.csy : o.wd / o.gh, RL = S.r * INF_LENS;
  if (!N) return; const I = new Int32Array(N), J = new Int32Array(N), X = new Float64Array(N), Y = new Float64Array(N), D0 = new Float64Array(N), at = new Set(), col = n => w ? o.pix[n][2] : o.cells[n][2]; let dm = 1e9;
  for (let n = 0; n < N; n++) { let lx, ly; if (w) { [I[n], J[n]] = o.g[n]; lx = o.pix[n][0]; ly = o.pix[n][1]; } else { I[n] = o.cells[n][0]; J[n] = o.cells[n][1]; lx = ((I[n] + 0.5) / o.gw - 0.5) * o.len; ly = ((J[n] + 0.5) / o.gh - 0.5) * o.wd; }
    X[n] = o.x + lx * c - ly * s; Y[n] = o.y + lx * s + ly * c; D0[n] = hyp(X[n] - S.x, Y[n] - S.y); if (D0[n] < dm) dm = D0[n]; at.add(I[n] * 1000 + J[n]); }
  const edge = n => { const k = I[n] * 1000 + J[n]; return !at.has(k + 1000) || !at.has(k - 1000) || !at.has(k + 1) || !at.has(k - 1); }, out = new Set(), hot = [];
  for (let n = 0; n < N; n++) {
    const e = (RL - D0[n]) / (RL - S.r); if (e >= 1) { out.add(n); continue; } // avalé
    const ed = edge(n), v = cruVein(I[n], J[n], id); let r;
    if (e > 0) { r = (0.05 + 0.3 * e + 2.2 * e * e * e) * (ed ? 1.5 : 0.05) * (0.1 + 3.2 * (1 - v) ** 3); if (ed && e > 0.2 && rnd() < 0.3) hot.push([n, e]); }
    else { if (!ed || cruNoG.has(id)) continue; const f = 1 - (D0[n] - dm) / (cs * 26); if (f <= 0) continue; r = 0.3 * f * Math.max(0.15, 1 - (dm - RL) / (RL * 1.6)) * (0.05 + 3 * (1 - v) ** 3); } // hors de la lentille : la coque ne fait que s'effilocher
    if (rnd() < r * dt) out.add(n);
  }
  // une fissure en zigzag, en travers, là où la lentille l'étire : la coque casse en morceaux
  const inL = []; for (let n = 0; n < N; n += 3) if (D0[n] < RL * 0.92) inL.push(n);
  if (inL.length > 8 && N >= 140 && wt >= (o.lcT || 0)) { const first = !o.lcT; o.lcT = wt + 0.55 + rnd() * 0.9;
    if (!first && wrecks.reduce((a, q) => a + (q.cru === id && !q.dead ? 1 : 0), 0) < (infLite() ? 6 : 10)) {
      let mx = 0, my = 0; for (let n = 0; n < N; n++) { mx += I[n] * cs; my += J[n] * csy; } mx /= N; my /= N; let xx = 0, yy = 0, xy = 0; for (let n = 0; n < N; n++) { const a = I[n] * cs - mx, b = J[n] * csy - my; xx += a * a; yy += b * b; xy += a * b; }
      const ax = 0.5 * Math.atan2(2 * xy, xx - yy) + (rnd() - 0.5) * 0.9, ca = Math.cos(ax), sa = Math.sin(ax), p = inL[Math.floor(rnd() * inL.length)], u0 = I[p] * cs * ca + J[p] * csy * sa, sd = rnd() * 1000; // (en travers de sa longueur)
      for (let n = 0; n < N; n++) { const u = I[n] * cs * ca + J[n] * csy * sa, v = (-I[n] * cs * sa + J[n] * csy * ca) / cs, b = Math.floor(v / 5), fr = v / 5 - b, z = ((cruHash(b, 0, sd) * (1 - fr) + cruHash(b + 1, 0, sd) * fr) - 0.5) * 11 + (cruHash(Math.floor(v), 1, sd) - 0.5) * 1.6; if (Math.abs(u - u0 - z * cs) < cs * 1.05) out.add(n); else if (Math.abs(u - u0 - z * cs) < cs * 2.4) hot.push([n, 0.55]); }
      flashes.push({ x: X[p], y: Y[p], r: 14 + Math.sqrt(N) * 0.6, t0: performance.now(), rgb: '255,215,160', dur: 320 }); } }
  { const cap = cruDustCap() + 60; if (out.size > cap) { const keep = [...out].sort((a, b) => D0[a] - D0[b]).slice(0, cap); out.clear(); for (const n of keep) out.add(n); } } // (jamais plus de cases que de grains)
  if (!out.size && !hot.length) return;
  // la matière arrachée : un grain de la couleur de la tôle par case, d'autres en fusion, et de brèves étincelles
  const sg = starSpin(visP(S.i), S.i) < 0 ? -1 : 1, [cvx, cvy] = w ? [o.vx, o.vy] : cruV(o), room = Math.max(0, (infLite() ? 1300 : TIDE_MAX) - tideCount), more = Math.min(1.6, room / Math.max(1, out.size * 2));
  for (const n of out) { const dl = D0[n] || 1, ux = (X[n] - S.x) / dl, uy = (Y[n] - S.y) / dl, e = Math.max(0, Math.min(1, (RL - dl) / (RL - S.r)));
    for (let m = 0; m < 1 + Math.floor(more + rnd()); m++) { const kt = (10 + 34 * rnd()) * (0.5 + e), ki = 3 + rnd() * 14; tideCount++;
      particles.push({ x: X[n] + (rnd() - 0.5) * cs, y: Y[n] + (rnd() - 0.5) * cs, vx: cvx - uy * sg * kt - ux * ki + (rnd() - 0.5) * 16, vy: cvy + ux * sg * kt - uy * ki + (rnd() - 0.5) * 16, life: Infinity, max: 1, sz: Math.max(0.5, cs * (m ? 0.14 + rnd() * 0.14 : 0.24 + rnd() * 0.18)), grav: true, slide: true, tide: S.i, tb: 0, nq: 1, fw: 0.1, c: !m || rnd() < 0.35 ? quantRGB(col(n)) : MOLT[1 + Math.floor(rnd() * 3)] }); }
    if (rnd() < (infLite() ? 0.25 : 0.6)) { const a = rnd() * Math.PI * 2, v = 12 + rnd() * 55, lf = 0.35 + rnd() * 1.1; particles.push({ x: X[n], y: Y[n], vx: cvx + Math.cos(a) * v, vy: cvy + Math.sin(a) * v, life: lf, max: lf, rgb: rnd() < 0.3 ? '190,215,255' : MOLT[Math.floor(rnd() * 4)], sz: Math.max(0.4, cs * (0.1 + rnd() * 0.14)), nq: 1 }); } }
  const glow = new Map(); for (const [n, e] of hot) if (!out.has(n)) glow.set(n, MOLT[Math.max(0, Math.min(4, Math.floor((1 - e) * 5 + rnd() - 0.5)))]); // les bords rongés rougeoient
  if (w) {
    if (!o.full) o.full = cruWhole(o);
    for (const [n, q] of glow) { o.pix[n][2] = q; o.pix[n][3] = 0; } o.cvDirty = true;
    if (out.size) cruTrim(o, n => !out.has(n)); if (o.pix.length < 8) { cruWreckEnd(o, S, true); return; }
    if (out.size) { const l = cruComps(o.g.map(([i, j], n) => [i, j, o.pix[n][2]]), 8); // cassé : chaque partie devient un morceau
      if (l.length > 1) cruLensPieces(o, l, { x: o.x, y: o.y, ang: o.ang, cs: o.cs, csy: o.csy, ox: o.ox, oy: o.oy }, o.cru, S, o.vx, o.vy, o.w || 0, o.hits || 1, o.lv || 1); }
    return;
  }
  o.cells = o.cells.map((q, n) => glow.has(n) ? [q[0], q[1], glow.get(n)] : q).filter((_, n) => !out.has(n));
  if (o.cells.length < 12) { cruDust(o, o.cells, S); o.dead = true; o.gone = true; flashes.push({ x: o.x, y: o.y, r: 24 + o.len * 0.06, t0: performance.now(), rgb: '255,220,170', dur: 450 }); return; }
  { let mx = 0, my = 0; for (const q of o.cells) { mx += q[0] + 0.5; my += q[1] + 0.5; } o.cen = [(mx / o.cells.length / o.gw - 0.5) * o.len, (my / o.cells.length / o.gh - 0.5) * o.wd]; }
  if (out.size) { const l = cruComps(o.cells, 8); if (cruIsCut(o, l, 8)) { cruLensPieces(o, l, cruSrc(o).F, o.id, S, cvx, cvy, o.w || 0, 1, 1); return; } }
  if (o.el) elZoneChk(o, null, 0.7);
  cruRender(o);
}
function cruLensPieces(o, parts, F, cid, S, vx, vy, vw, hits, lv) { // les parties séparées s'écartent les unes des autres ; les miettes partent en grains
  const kept = new Set(); o.dead = true; if (o.g && o.cv) { freeCv(o.cv); o.cv = null; }
  for (const l of parts) { for (const q of l) kept.add(q[0] * 1000 + q[1]);
    const p = cruPiece(l.map(([i, j, cc]) => ({ i, j, col: cc })), F, cid, hits), dx = p.x - o.x, dy = p.y - o.y, d = hyp(dx, dy) || 1, k = 16 + Math.random() * 16;
    p.vx = vx - vw * dy + dx / d * k; p.vy = vy + vw * dx + dy / d * k; p.w = vw + (Math.random() - 0.5) * 0.9; p.lv = lv; p.born = wt; p.lcT = wt + 0.5 + Math.random() * 1.2; wrecks.push(p); }
  const ca = Math.cos(F.ang), sa = Math.sin(F.ang), sg = starSpin(visP(S.i), S.i) < 0 ? -1 : 1, src = o.g ? o.g.map(([i, j], n) => [i, j, o.pix[n][2]]) : o.cells;
  for (const [i, j, cc] of src) { if (kept.has(i * 1000 + j)) continue; const lx = (i + 0.5) * F.cs - F.ox, ly = (j + 0.5) * F.csy - F.oy, x = F.x + lx * ca - ly * sa, y = F.y + lx * sa + ly * ca, a = Math.atan2(S.y - y, S.x - x) - sg * Math.PI / 2, kt = 14 + Math.random() * 22;
    tideCount++; particles.push({ x, y, vx: vx + Math.cos(a) * kt, vy: vy + Math.sin(a) * kt, life: Infinity, max: 1, sz: Math.max(0.5, F.cs * 0.35), grav: true, slide: true, tide: S.i, tb: 0, fw: 0.1, c: cc }); }
}
function cruRingCut(o, S) {
  if (o.dead || !o.hull || o.hull.length < 3 || o.cells.length < 24) return false;
  const [sx, sy] = cruLocal(o, S.x, S.y), H = o.hull; let pos = 0, neg = 0;
  for (let i = 0; i < H.length; i++) { const [ax, ay] = H[i], [bx, by] = H[(i + 1) % H.length], cr = (bx - ax) * (sy - ay) - (by - ay) * (sx - ax); if (cr > 0) pos++; else if (cr < 0) neg++; }
  if (pos && neg) return false; // l'étoile n'est pas au milieu de la coque
  const ang = q => Math.atan2(((q[1] + 0.5) / o.gh - 0.5) * o.wd - sy, ((q[0] + 0.5) / o.gw - 0.5) * o.len - sx);
  if (new Set(o.cells.map(q => Math.floor((ang(q) + Math.PI) / (Math.PI / 4)) & 7)).size < 6) return false; // il n'en fait pas le tour
  const nS = o.len > 350 ? 4 : 3, a0 = Math.random() * Math.PI * 2, sec = Array.from({ length: nS }, () => []);
  for (const q of o.cells) { const a = (((ang(q) - a0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); sec[Math.min(nS - 1, Math.floor(a / (Math.PI * 2 / nS)))].push(q); }
  const F = cruSrc(o).F, [vx, vy] = cruV(o); let n = 0; const kept = new Set();
  for (const part of sec) for (const l of cruComps(part, 12)) { for (const q of l) kept.add(q);
    const p = cruPiece(l.map(([i, j, cc]) => ({ i, j, col: cc })), F, o.id, 1), dx = p.x - S.x, dy = p.y - S.y, d = hyp(dx, dy) || 1, tv = 14 + o.len * 0.04;
    p.vx = (S.vx || 0) - dx / d * tv - dy / d * (o.w || 0) * d; p.vy = (S.vy || 0) - dy / d * tv + dx / d * (o.w || 0) * d; p.w = o.w || 0; p.tv = tv; p.lv = 1; wrecks.push(p); n++; } // (chacun continue de tomber vers l'étoile, sans à-coup)
  if (!n) return false;
  cruDust(o, o.cells.filter(q => !kept.has(q)), S); // (les miettes partent en grains)
  o.dead = true; flashes.push({ x: S.x, y: S.y, r: S.r * 1.6, t0: performance.now(), rgb: '255,210,150', dur: 600 });
  return true;
}
// coupé en plusieurs parties (une étoile l'a traversé, ou l'a rongé en son milieu) : chaque partie devient un morceau indépendant
// un croiseur dévoré : nombre de cases qu'il peut perdre d'un coup (une par grain émis) ; et les miettes qui partent en grains
const cruDustCap = () => Math.max(24, Math.min(220, TIDE_MAX + 1600 - tideCount));
function cruDust(c, cells, S) {
  if (!S || !cells.length) return; const sg = starSpin(visP(S.i), S.i) < 0 ? -1 : 1, [cvx, cvy] = cruV(c), sz = Math.max(0.5, c.len / c.gw * 0.4);
  for (const q of cells) {
    const [x, y] = cruWorld(c, ((q[0] + 0.5) / c.gw - 0.5) * c.len, ((q[1] + 0.5) / c.gh - 0.5) * c.wd), dx = S.x - x, dy = S.y - y, dl = hyp(dx, dy) || 1, ta = Math.atan2(dy, dx) - sg * Math.PI / 2, kt = 14 + Math.random() * 22;
    tideCount++; particles.push({ x, y, vx: cvx + Math.cos(ta) * kt + dx / dl * 5, vy: cvy + Math.sin(ta) * kt + dy / dl * 5, life: Infinity, max: 1, sz, grav: true, slide: true, tide: S.i, tb: 0, c: q[2] || MOLT[2] });
  }
}
function cruSplit(o, S) {
  // une partie d'origine (certains modèles ont des flancs séparés de naissance) coupée en deux : tout se sépare
  const nm = S ? Math.max(12, Math.min(40, o.cells.length * 0.1)) : 12, l = cruComps(o.cells, 1), by = cruByPart(o, l), comps = l.filter(q => q.length >= nm), cut = cruIsCut(o, l, nm), F = cruSrc(o).F, [vx, vy] = cruV(o);
  if (!cut) { const lost = new Set(); for (const a of by.values()) if (a.length > 1) for (const q of a) if (q.length < nm) q.forEach(p => lost.add(p)); if (S && lost.size && lost.size < o.cells.length) { cruDust(o, [...lost], S); o.cells = o.cells.filter(q => !lost.has(q)); } return false; } // (de simples miettes détachées partent en grains)
  if (S) { cruStarPieces(o, comps, F, o.id, S, vx, vy, o.w || 0, 1, 1); return true; }
  o.dead = true; for (const q of comps) { const p = cruPiece(q.map(([i, j, cc]) => ({ i, j, col: cc })), F, o.id, 1); p.vx = vx - (o.w || 0) * (p.y - o.y); p.vy = vy + (o.w || 0) * (p.x - o.x); p.w = o.w || 0; p.lv = 1; wrecks.push(p); }
  return true;
}
function cruByPart(o, l) { const L0 = o.lab && o.lab.m === o.m ? o.lab : (o.lab = cruLabels(o)), by = new Map(); for (const q of l) { const k = L0.at.get(q[0][0] * 1000 + q[0][1]) || 0; if (!by.has(k)) by.set(k, []); by.get(k).push(q); } return by; }
const cruIsCut = (o, l, min) => [...cruByPart(o, l).values()].some(a => a.filter(q => q.length >= min).length > 1);
function cruLabels(o) { // à quelle partie d'origine appartient chaque case
  const M = CRU_MODELS[o.m], c = [], at = new Map(); for (let j = 0; j < o.gh; j++) for (let i = 0; i < o.gw; i++) if (M.in((i + 0.5) / o.gw, (j + 0.5) / o.gh * 2 - 1)) c.push([i, j]);
  cruComps(c, 1).forEach((l, k) => { for (const q of l) at.set(q[0] * 1000 + q[1], k + 1); }); return { m: o.m, at };
}
// percuté sans bouclier : un croiseur est bien plus résistant que le vaisseau. Sa coque est marquée par l'impact (un cratère aux
// bords brûlés, des éclats de tôle), et le choc le fait dériver et tourner un peu. À très grande vitesse, il casse en deux
const CRU_DENT_SPLIT = 250; // vitesse de choc (m/s) à partir de laquelle il casse en deux
function cruDent(c) {
  const [cvx, cvy] = cruV(c), rvx = ship.vx - cvx, rvy = ship.vy - cvy, spd = hyp(rvx, rvy) || 1, ux = rvx / spd, uy = rvy / spd;
  const cs = c.len / c.gw, csy = c.wd / c.gh, ca = Math.cos(c.a), sa = Math.sin(c.a), rnd = Math.random;
  // point d'impact : la case de coque la plus proche du vaisseau
  let best = null, bd = 1e9;
  for (const q of c.cells) { const lx = ((q[0] + 0.5) / c.gw - 0.5) * c.len, ly = ((q[1] + 0.5) / c.gh - 0.5) * c.wd, x = c.x + lx * ca - ly * sa, y = c.y + lx * sa + ly * ca, d = hyp(x - ship.x, y - ship.y); if (d < bd) { bd = d; best = [x, y]; } }
  if (!best) return;
  const [ix, iy] = best, R = cs * (2.2 + Math.min(4, spd / 110)), sz = Math.max(0.6, cs * scale * 0.5);
  const keep = [], burnt = [];
  for (const q of c.cells) {
    const lx = ((q[0] + 0.5) / c.gw - 0.5) * c.len, ly = ((q[1] + 0.5) / c.gh - 0.5) * c.wd, x = c.x + lx * ca - ly * sa, y = c.y + lx * sa + ly * ca, d = hyp(x - ix, y - iy);
    if (d < R * (0.7 + 0.45 * rnd())) { // arraché : des éclats de tôle qui rebondissent sur la coque
      if (rnd() < 0.6) { const a = Math.atan2(-uy, -ux) + (rnd() - 0.5) * 2.2, v = 20 + rnd() * (40 + spd * 0.25); particles.push({ x, y, vx: cvx + Math.cos(a) * v, vy: cvy + Math.sin(a) * v, life: 0.8 + rnd() * 1.8, max: 2.6, rgb: rnd() < 0.3 ? '255,190,110' : q[2], sz }); }
      continue; }
    if (d < R * 1.9) burnt.push(keep.length); // tout autour : la tôle noircie, quelques points encore rougeoyants
    keep.push(q);
  }
  for (const k of burnt) { const q = keep[k], r = rnd(); keep[k] = [q[0], q[1], r < 0.12 ? '200,80,30' : r < 0.6 ? '38,34,36' : '62,56,58']; }
  c.cells = keep; c.cv = null; cruRender(c);
  // le choc : une gerbe d'étincelles, un éclair, et le croiseur dérive (sa masse colossale encaisse : quelques m/s) en tournant un peu
  for (let k = 0; k < 40; k++) { const a = Math.atan2(-uy, -ux) + (rnd() - 0.5) * 2.6, v = 40 + rnd() * 120; particles.push({ x: ix, y: iy, vx: cvx + Math.cos(a) * v, vy: cvy + Math.sin(a) * v, life: 0.3 + rnd() * 0.6, max: 0.9, rgb: rnd() < 0.5 ? '255,230,170' : '255,160,70', sz: 1 }); }
  flashes.push({ x: ix, y: iy, r: 30 + R * 1.5, t0: performance.now(), rgb: '255,210,150', dur: 500 });
  const dv = Math.min(25, spd * 0.06 * 300 / c.len), rx = ix - c.x, ry = iy - c.y;
  c.dvx = (c.dvx || 0) + ux * dv; c.dvy = (c.dvy || 0) + uy * dv;
  c.w = Math.max(-0.35, Math.min(0.35, (c.w || 0) + (rx * uy - ry * ux) * dv / (c.len * c.len * 0.12)));
  if (spd >= CRU_DENT_SPLIT && c.cells.length > 40) cruBreak(c, ix, iy, 50, 0, 0, null, true); // très grande vitesse : cassé en deux
}
// les croiseurs arrêtent tout ce qui les percute : particules (éclats du vaisseau, poussières, gaz, gouttes…) et morceaux du
// vaisseau rebondissent et glissent sur la coque, comme sur un astre
function infCruBoxes() {
  if (!infCru.length) return null; const out = [];
  for (const c of infCru) { if (c.dead || !c.in) continue; const r = c.len * 0.55, [vx, vy] = cruV(c); out.push({ c, x0: c.x - r, x1: c.x + r, y0: c.y - r, y1: c.y + r, vx, vy }); }
  return out.length ? out : null;
}
function cruCellHit(c, x, y) { const [lx, ly] = cruLocal(c, x, y); return c.grid.has(Math.floor((lx / c.len + 0.5) * c.gw) * 1000 + Math.floor((ly / c.wd + 0.5) * c.gh)); }
function cruNormal(c, x, y) { // normale de la coque près de (x, y) : vers le côté où il n'y a plus de tôle
  const [lx, ly] = cruLocal(c, x, y), ci = Math.floor((lx / c.len + 0.5) * c.gw), cj = Math.floor((ly / c.wd + 0.5) * c.gh), cs = c.len / c.gw, csy = c.wd / c.gh;
  let sx = 0, sy = 0; for (let di = -3; di <= 3; di++) for (let dj = -3; dj <= 3; dj++) if (c.grid.has((ci + di) * 1000 + cj + dj)) { sx -= di * cs; sy -= dj * csy; }
  const l = hyp(sx, sy); if (l < 1e-6) return null; sx /= l; sy /= l;
  const ca = Math.cos(c.a), sa = Math.sin(c.a); return [sx * ca - sy * sa, sx * sa + sy * ca];
}
function infCruParticle(q, fdt, list) {
  const x = q.x + q.vx * fdt, y = q.y + q.vy * fdt;
  for (const o of list) {
    if (x < o.x0 || x > o.x1 || y < o.y0 || y > o.y1) continue;
    const c = o.c; if (!cruCellHit(c, x, y)) continue;
    let rvx = q.vx - o.vx, rvy = q.vy - o.vy; const rl = hyp(rvx, rvy) || 1;
    let n = cruNormal(c, x, y); if (!n) n = [-rvx / rl, -rvy / rl];
    const [nx, ny] = n, vn = rvx * nx + rvy * ny;
    if (vn < 0) { const tx = rvx - vn * nx, ty = rvy - vn * ny, e = q.slide ? 0.2 : 0.4, f = q.slide ? 0.8 : 0.92; q.vx = o.vx + tx * f - vn * nx * e; q.vy = o.vy + ty * f - vn * ny * e; }
    if (cruCellHit(c, q.x, q.y)) { const cs = c.len / c.gw; q.x += nx * cs; q.y += ny * cs; if (vn >= 0) { q.vx = o.vx + nx * 6; q.vy = o.vy + ny * 6; } } // déjà dans la coque (le croiseur avance sur lui) : il est poussé dehors
    return;
  }
}
// ===== Les morceaux de croiseurs se touchent entre eux =====
// Au contact : choc mou (presque sans rebond), l'élan se partage selon les masses et les fait tourner. Assez vite, une fissure s'ouvre
// au point de choc ; très vite, ils se brisent depuis ce point. Les morceaux d'une même casse se touchent aussi (ils se poussent, mais
// ne se recassent qu'après une demi-seconde). Aucun calcul tant que leurs cercles ne se croisent pas
let cruPairN = 0;
function cruHull(w) { // cases du morceau (recherche rapide) et points de son bord
  if (w.hg === w.g && w.hp === w.pix) return; w.hg = w.g; w.hp = w.pix; w.has = new Set(); for (const [i, j] of w.g) w.has.add(i * 1000 + j);
  const e = []; w.g.forEach(([i, j], n) => { if (!w.has.has((i + 1) * 1000 + j) || !w.has.has((i - 1) * 1000 + j) || !w.has.has(i * 1000 + j + 1) || !w.has.has(i * 1000 + j - 1)) e.push(w.pix[n]); });
  const st = Math.max(1, e.length / 56); w.bp = []; for (let k = 0; k < e.length; k += st) w.bp.push(e[Math.floor(k)]);
}
function cruTouch(a, b, sg, C) { // points du bord de a entrés dans b ; C : somme des points et des directions (de b vers a si sg = 1)
  const ca = Math.cos(a.ang), sa = Math.sin(a.ang), cb = Math.cos(b.ang), sb = Math.sin(b.ang), R2 = (b.rc + b.cs) ** 2;
  for (const p of a.bp) {
    const x = a.x + p[0] * ca - p[1] * sa, y = a.y + p[0] * sa + p[1] * ca, dx = x - b.x, dy = y - b.y; if (dx * dx + dy * dy > R2) continue;
    const i = Math.floor((dx * cb + dy * sb + b.ox) / b.cs), j = Math.floor((-dx * sb + dy * cb + b.oy) / b.csy); if (!b.has.has(i * 1000 + j)) continue;
    let gx = 0, gy = 0; for (let u = -3; u <= 3; u++) for (let v = -3; v <= 3; v++) if ((u || v) && !b.has.has((i + u) * 1000 + j + v)) { const q = 1 / (u * u + v * v); gx += u * b.cs * q; gy += v * b.csy * q; }
    const l = hyp(gx, gy); C.n++; C.x += x; C.y += y; if (l > 1e-6) { C.nx += sg * (gx * cb - gy * sb) / l; C.ny += sg * (gx * sb + gy * cb) / l; }
  }
}
function cruPairsTick() {
  const l = wrecks.filter(w => w.cru && w.g && !w.dead && w.pix.length >= 6); if (l.length < 2) return;
  cruPairN++; const half = l.length > 36; let dead = false; const born = [];
  l.sort((a, b) => (a.x - a.rc) - (b.x - b.rc)); // (balayage : on s'arrête dès que le suivant est trop loin)
  for (let p = 0; p < l.length; p++) { const a = l[p], xm = a.x + a.rc;
    for (let q = p + 1; q < l.length; q++) { const b = l[q]; if (b.x - b.rc > xm) break; if (a.dead) break; if (b.dead || (half && (p + q + cruPairN) % 2)) continue;
      const R = a.rc + b.rc; if (Math.abs(a.y - b.y) > R || (a.x - b.x) ** 2 + (a.y - b.y) ** 2 > R * R) continue;
      cruHull(a); cruHull(b); const C = { n: 0, x: 0, y: 0, nx: 0, ny: 0 }; cruTouch(a, b, 1, C); cruTouch(b, a, -1, C); if (!C.n) continue;
      const x = C.x / C.n, y = C.y / C.n; let nx = C.nx, ny = C.ny, nl = hyp(nx, ny); if (nl < C.n * 0.15) { nx = a.x - b.x; ny = a.y - b.y; nl = hyp(nx, ny) || 1; } nx /= nl; ny /= nl; // (n : de b vers a)
      const ma = cruMass(a), mb = cruMass(b), rax = x - a.x, ray = y - a.y, rbx = x - b.x, rby = y - b.y, vx = a.vx - a.w * ray - b.vx + b.w * rby, vy = a.vy + a.w * rax - b.vy - b.w * rbx, vn = vx * nx + vy * ny, v = hyp(vx, vy);
      const sep = 0.07 / (ma + mb); a.x += nx * sep * mb; a.y += ny * sep * mb; b.x -= nx * sep * ma; b.y -= ny * sep * ma; // emboîtés : ils se dégagent doucement
      if (vn >= 0) continue;
      const old = wt - (a.bt ?? -9) > 0.5 && wt - (b.bt ?? -9) > 0.5;
      if (old && v >= CRU_FAST_W && vn < -CRU_FAST_W * 0.4 && wrecks.length + born.length < 90) { // rapide : le choc les brise, et l'élan continue
        const [da, db] = cruRam(ma, [a.vx, a.vy], mb, [b.vx, b.vy]); let cut = false;
        for (const [w, o, d, s] of [[a, mb, da, 1], [b, ma, db, -1]]) { if (w.pix.length < 60 || (w.hits || 0) >= 4 || v * o / cruMass(w) < 2.5) { w.vx += d[0]; w.vy += d[1]; continue; } cut = true;
          const S = { cells: w.g.map(([i, j], n) => ({ i, j, col: w.pix[n][2] })), F: { x: w.x, y: w.y, ang: w.ang, cs: w.cs, csy: w.csy, ox: w.ox, oy: w.oy }, vx: w.vx, vy: w.vy, w: w.w, cid: w.cru, hits: w.hits || 0, len: w.rc * 2, ck: w.ck, lv: w.lv || 0, drag: d };
          w.dead = dead = true; if (w.cv) { freeCv(w.cv); w.cv = null; } born.push(...cruFrac(S, x, y, v + 30, nx * s, ny * s, null)); }
        if (!cut) cruEmbers(() => ({ x, y }), (a.vx + b.vx) / 2, (a.vy + b.vy) / 2, 14, 10 + v * 0.5, Math.max(a.sz, b.sz)); if (a.dead) break; continue;
      }
      const Ia = ma * a.rc * a.rc * 0.35 + 1, Ib = mb * b.rc * b.rc * 0.35 + 1, ca = rax * ny - ray * nx, cb = rbx * ny - rby * nx, j = -1.08 * vn / (1 / ma + 1 / mb + ca * ca / Ia + cb * cb / Ib);
      const tx = -ny, ty = nx, vt = vx * tx + vy * ty, f = Math.max(-0.2 * j, Math.min(0.2 * j, -vt * 0.3 / (1 / ma + 1 / mb))), jx = nx * j + tx * f, jy = ny * j + ty * f, lim = u => Math.max(-1.6, Math.min(1.6, u)); // (frottement en plus)
      const vM = eliteMode ? Math.max(hyp(a.vx, a.vy), hyp(b.vx, b.vy), 4) : 0; // (« Élite » : ils échangent leur vitesse, sans jamais dépasser celle du plus rapide)
      a.vx += jx / ma; a.vy += jy / ma; a.w = lim(a.w + (rax * jy - ray * jx) / Ia); b.vx -= jx / mb; b.vy -= jy / mb; b.w = lim(b.w - (rbx * jy - rby * jx) / Ib);
      if (vM) for (const w of [a, b]) { const q = hyp(w.vx, w.vy), wm = Math.max(0.1, vM / w.rc); if (q > vM) { w.vx *= vM / q; w.vy *= vM / q; } w.w = Math.max(-wm, Math.min(wm, w.w)); }
      if (!old || -vn < CRU_SOFT_MIN) continue; // (frôlement, ou morceaux qui viennent de se séparer)
      if (wt - (a.ptT ?? -9) > 0.4 && wt - (b.ptT ?? -9) > 0.4) { cruEmbers(() => ({ x, y }), (a.vx + b.vx) / 2, (a.vy + b.vy) / 2, 5 + 3 * Math.max(a.lv || 0, b.lv || 0), 10 - vn * 0.6, Math.max(a.sz, b.sz)); a.ptT = b.ptT = wt; }
      for (const [w, o, s] of [[a, mb, 1], [b, ma, -1]]) { // choc moyen : le point touché se fissure, jusqu'à céder
        if (w.pix.length < 60 || o / cruMass(w) < 0.08 || wt - (w.sfT ?? -1e9) < 0.45 || wrecks.length + born.length > 90) continue; w.sfT = wt;
        const F = { x: w.x, y: w.y, ang: w.ang, cs: w.cs, csy: w.csy, ox: w.ox, oy: w.oy }, k = cruCkHit(w, new Map(w.g.map(([i, j], n) => [i * 1000 + j, w.pix[n][2]])), F, x, y, -vn, nx * s, ny * s);
        if (!k) { if (w.ck) cruCkShow(w); continue; }
        const S = { cells: w.g.map(([i, j], n) => ({ i, j, col: w.pix[n][2] })), F, vx: w.vx, vy: w.vy, w: w.w, cid: w.cru, hits: w.hits || 0, len: w.rc * 2, ck: w.ck, lv: w.lv || 0, pre: k, run: true, drag: [0, 0] };
        w.dead = dead = true; if (w.cv) { freeCv(w.cv); w.cv = null; } born.push(...cruFrac(S, x, y, 20, 0, 0, null)); }
      if (a.dead) break;
    } }
  if (dead) wrecks = wrecks.filter(w => !w.dead).concat(born);
}
function infCruWreck(w, list) { // un morceau du vaisseau : il rebondit sur la coque
  const c0 = Math.cos(w.ang), s0 = Math.sin(w.ang);
  for (const o of list) {
    if (w.x + w.rc < o.x0 || w.x - w.rc > o.x1 || w.y + w.rc < o.y0 || w.y - w.rc > o.y1) continue;
    const c = o.c;
    for (const [lx, ly] of w.cp || w.pix) { const x = w.x + lx * c0 - ly * s0, y = w.y + lx * s0 + ly * c0; if (!cruCellHit(c, x, y)) continue;
      let rvx = w.vx - o.vx, rvy = w.vy - o.vy; const rl = hyp(rvx, rvy) || 1; const n = cruNormal(c, x, y) || [-rvx / rl, -rvy / rl], [nx, ny] = n, vn = rvx * nx + rvy * ny;
      if (c.el && w.cru && w.g) { elWreckHit(w, o, x, y, nx, ny, vn, hyp(rvx, rvy)); return; } // « Élite » : une épave se casse sur un croiseur vivant, sans rien lui faire
      if (w.cru && w.g && vn < 0) { // un morceau de croiseur : sa masse compte
        if (cruDebrisRam(w, c, x, y, nx, ny, hyp(rvx, rvy))) return; // assez lourd et rapide : il enfonce la coque et continue sur son élan
        const mw = cruMass(w), mc = cruMass(c), j = -1.12 * vn / (1 / mw + 1 / mc), f = 0.12; // lent : choc mou, presque sans rebond, l'élan se partage
        w.vx += nx * j / mw - (rvx - vn * nx) * f; w.vy += ny * j / mw - (rvy - vn * ny) * f; c.dvx = (c.dvx || 0) - nx * j / mc; c.dvy = (c.dvy || 0) - ny * j / mc; w.w = w.w * 0.85 + (lx * ny - ly * nx) * vn * 0.0008;
      }
      else if (vn < 0) { const tx = rvx - vn * nx, ty = rvy - vn * ny; w.vx = o.vx + tx * 0.8 - vn * nx * 0.3; w.vy = o.vy + ty * 0.8 - vn * ny * 0.3; w.w = w.w * -0.5 + (lx * ny - ly * nx) * vn * 0.002; }
      const cs = c.len / c.gw; w.x += nx * cs * 0.8; w.y += ny * cs * 0.8;
      if (w.cru && w.g && vn < -6) cruDebrisHit(w, c, x, y, nx, ny, -vn);
      return; }
  }
}
// le vaisseau s'écrase sur un croiseur : la coque, vue de près, est une grande surface (un « astre » plat de la couleur de la coque)
let infCruHitBd = null;
function infCruBd() { const o = infCruHitBd; infCruHitBd = null; return o; }
// lueurs : les jointures qui viennent de céder (morceaux de croiseurs) éclairent autour d'elles, le temps que le magma refroidisse ;
// et les fissures d'un astre percuté par le vaisseau (voir infPlanetCrack)
let infGlowSpr = null, infPCr = [];
function crackReset() { infPCr = []; infMelt = []; } // nouvel essai d'un niveau : plus aucune fissure
function glowSprite() {
  if (infGlowSpr) return infGlowSpr; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); if (!g) return null;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,210,120,1)'); gr.addColorStop(0.35, 'rgba(255,140,50,.45)'); gr.addColorStop(1, 'rgba(255,90,20,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return (infGlowSpr = c);
}
function infCrackDraw() {
  if (!infMelt.length && !infPCr.length) return;
  const spr = glowSprite(); ctx.save(); ctx.globalCompositeOperation = 'lighter';
  if (spr) for (const m of infMelt) {
    const w = m.w; if (w.dead) continue; const e = (wt - m.t0) / m.dur; if (e >= 1) continue;
    if (!m.gl) { const hot = m.edge.filter(q => q[1] < 0.3), st = Math.max(1, Math.ceil(hot.length / 14)); m.gl = hot.filter((_, k) => k % st === 0).map(q => q[0]); }
    const a = (1 - e) ** 1.5 * 0.55, rr = Math.max(w.cs * 3.5, 4 / scale); if (a < 0.02) continue;
    const c0 = Math.cos(w.ang), s0 = Math.sin(w.ang); ctx.globalAlpha = a;
    for (const k of m.gl) { const p = w.pix[k]; if (!p) continue; const x = w.x + p[0] * c0 - p[1] * s0, y = w.y + p[0] * s0 + p[1] * c0; ctx.drawImage(spr, x - rr, y - rr, rr * 2, rr * 2); }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  infPCr = infPCr.filter(o => { // fissures d'un astre : en fusion (elles éclairent), puis des cicatrices sombres qui s'estompent
    const b = B[o.i], e = wt - o.t0; if (!b || b.gone || e > o.life || (L._dyn && L._dyn.gone[o.i])) return false;
    if (o.melt === undefined && infMolten(o.i)) o.melt = wt; // l'astre entre en fusion : les fissures disparaissent (en 1 s)
    if (o.melt !== undefined && wt - o.melt > 1) return false;
    const fade = o.melt !== undefined ? 1 - (wt - o.melt) : 1;
    ctx.save(); const hp = L._dyn && L._dyn.h && L._dyn.h[o.i]; if (hp) profPath(b.x, b.y, hp, -0.3); else { ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.995, 0, Math.PI * 2); } ctx.clip(); // (dans la roche : pas dans le cratère) ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const wk = Math.max(0.45, Math.min(1, b.r * scale / 90)); // (petit à l'écran : des traits plus fins)
    const hot = Math.max(0, 1 - e / o.glow), scar = Math.min(1, e / o.glow) * Math.max(0, 1 - (e - o.glow) / (o.life - o.glow));
    const da = infBodyAng(o.i) - o.a0, cr = Math.cos(da), sr = Math.sin(da); // elles tournent avec l'astre
    const path = ln => { ctx.beginPath(); ln.pts.forEach(([x, y], k) => { const px = b.x + x * cr - y * sr, py = b.y + x * sr + y * cr; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); };
    if (scar > 0.02) { ctx.strokeStyle = `rgba(18,10,8,${0.75 * scar * fade})`; for (const ln of o.lines) { ctx.lineWidth = wk * (0.6 + ln.w * 0.5) * (1 + 0.8 * hot) / scale; path(ln); ctx.stroke(); } } // refroidies : plus fines
    if (hot > 0.02) { ctx.globalCompositeOperation = 'lighter'; const hk = Math.min(1, 16 / o.lines.length); // (beaucoup de fissures : chacune un peu moins vive)
      for (const ln of o.lines) { path(ln); ctx.strokeStyle = `rgba(255,110,30,${0.35 * hot * fade * hk})`; ctx.lineWidth = wk * (4 + ln.w * 4) / scale; ctx.stroke(); ctx.strokeStyle = `rgba(255,${Math.round(170 + 70 * hot)},${Math.round(80 + 100 * hot)},${0.9 * hot * fade * (0.5 + 0.5 * hk)})`; ctx.lineWidth = wk * (1 + ln.w) / scale; ctx.stroke(); } }
    ctx.restore(); return true;
  });
  ctx.restore();
}
// le vaisseau s'écrase sur une planète ou une lune : en plus du cratère, la roche se fendille depuis l'impact, comme de la glace
// (fissures en fusion qui rayonnent vers l'intérieur et se ramifient ; plus le choc est violent, plus elles sont longues et nombreuses,
// un arc autour du cratère si c'est très violent). Peu de fissures, pour rester lisible. Niveaux et « Vers l'infini ». Avec un peu de chance (plus le choc est fort, plus c'est probable), une fissure
// ressort à la surface un peu plus loin : le petit morceau qu'elle a découpé, avec sa forme de fissure, se détache lentement
const infMolten = i => { const D = L._dyn, hd = D && D.heat && D.heat[i]; return !!((hd && hd.full) || (D && D.lava && D.lava[i] > 0.2) || heatOf(i) >= 0.5); }; // astre en fusion
function infPlanetCrack(i, ix, iy, nx, ny, spd) {
  const p = L.planets[i], b = B[i]; if (!p || p.star || !b || b.gone || spd < 45 || b.r < 8 || infMolten(i)) return; // (en fusion : la roche liquide ne se fend pas)
  const R = b.r, rnd = Math.random, lines = [], lx0 = ix - b.x, ly0 = iy - b.y, th0 = Math.atan2(-ny, -nx), st = Math.max(1.2, R * 0.025);
  const Dh = L._dyn && L._dyn.h && L._dyn.h[i], surf = (x, y) => { if (!Dh) return R; const u = ((Math.atan2(y, x) / (Math.PI * 2)) % 1 + 1) % 1 * PROF_N, k = Math.floor(u) % PROF_N, f = u - Math.floor(u); return Dh[k] * (1 - f) + Dh[(k + 1) % PROF_N] * f; };
  const pOut = Math.min(0.75, Math.max(0, (spd - 80) / 350)); // la force du choc : plus elle est grande, plus de fissures ressortent à la surface (et découpent un morceau)
  const crH = Math.min(1.2, (6 + spd * 0.08) * 1.4 / R + 0.04); // demi-largeur (en angle) du cratère
  const walk = (x, y, th, len, depth) => {
    const pts = [[x, y]]; let l = 0, tg = th, deep = depth > 0, tx = null, ty = null, turn = !depth && rnd() < pOut ? len * (0.45 + rnd() * 0.35) : Infinity;
    while (l < len) {
      if (l >= turn) { turn = Infinity; // elle bifurque vers la surface, au-delà du cratère (de quoi découper un morceau)
        const ai = Math.atan2(ly0, lx0), side = Math.sin(Math.atan2(y, x) - ai) >= 0 ? 1 : -1, ae = ai + side * (crH + 0.3 + rnd() * 0.5), rs = surf(Math.cos(ae), Math.sin(ae));
        tx = Math.cos(ae) * rs; ty = Math.sin(ae) * rs; len = l + hyp(tx - x, ty - y) * 1.6 + st * 6; deep = true; }
      if (tx !== null) { const ao = Math.atan2(ty - y, tx - x); let df = ao - th; while (df > Math.PI) df -= 2 * Math.PI; while (df < -Math.PI) df += 2 * Math.PI; tg = th + df; } // (vise son point de sortie)
      th += (tg - th) * (tx !== null ? 0.35 : 0.2) + (rnd() - 0.5) * (tx !== null ? 0.45 : 0.7); x += Math.cos(th) * st; y += Math.sin(th) * st; l += st;
      const dd = surf(x, y) - hyp(x, y); if (dd > st * 3) deep = true;
      if (dd < st * 0.5) { if (deep) { pts.push([x, y]); break; } const ci = Math.atan2(-y, -x); let df = ci - th; while (df > Math.PI) df -= 2 * Math.PI; while (df < -Math.PI) df += 2 * Math.PI; th += df * 0.5; tg = th; } // elle ressort à la surface : point de sortie (au départ, elle plonge d'abord dans la roche)
      pts.push([x, y]);
      if (depth < 2 && l > st * 3 && rnd() < (depth ? 0.02 : 0.06)) walk(x, y, th + (rnd() < 0.5 ? 1 : -1) * (0.5 + rnd() * 0.5), (len - l) * 0.55, depth + 1); }
    if (pts.length > 1) lines.push({ pts, w: depth ? 0 : 1 });
  };
  const n = Math.min(5, 2 + Math.floor(spd / 90)), spread = Math.min(1.4, 0.6 + spd / 320), Lm = R * Math.min(0.95, 0.22 + spd / 350);
  for (let k = 0; k < n; k++) walk(lx0, ly0, th0 + (n === 1 ? 0 : (k / (n - 1) - 0.5) * 2 * spread) + (rnd() - 0.5) * 0.3, Lm * (0.45 + rnd() * 0.55), 0);
  if (spd >= 300) { // l'arc autour du cratère
    const rr = Math.min(R * 0.45, R * 0.1 + spd * 0.045), pts = []; for (let a = th0 - 1.3; a <= th0 + 1.3; a += 0.12) { const r = rr * (0.88 + rnd() * 0.24); pts.push([lx0 + Math.cos(a) * r, ly0 + Math.sin(a) * r]); }
    lines.push({ pts, w: 1 });
  }
  infCrackSplit(i, b, lines, spd);
  infPCr.push({ i, lines, t0: wt, glow: 93.5, life: 106, a0: infBodyAng(i) });
}
// bris de glace d'un astre : comme pour un croiseur, ce sont les fissures qui séparent les morceaux. L'astre est découpé en cases ;
// les fissures (celles qui sortent à la surface, ou se rejoignent) isolent des régions : chacune se détache d'elle-même, à la forme
// exacte de ses fissures, et s'éloigne tout doucement. La plus grande région reste l'astre ; une région trop grande (plus du cinquième
// de l'astre) reste attachée (un astre ne se coupe pas en deux), une toute petite aussi
function infCrackSplit(i, b, lines, spd) {
  const D = L._dyn, p = L.planets[i]; if (!D || !D.h || !D.h[i] || !D.st) return;
  const h = D.h[i], rc = D.rc[i] || 1, R = b.r, g = Math.max(0.8, R / 45), N = Math.ceil(R * 1.15 / g), W = 2 * N + 1;
  const hAt = a => { const u = ((a / (Math.PI * 2)) % 1 + 1) % 1 * PROF_N, k = Math.floor(u) % PROF_N, f = u - Math.floor(u); return h[k] * (1 - f) + h[(k + 1) % PROF_N] * f; };
  const inside = new Uint8Array(W * W), cut = new Uint8Array(W * W), comp = new Int32Array(W * W).fill(-1);
  let nIn = 0; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const px = (x - N) * g, py = (y - N) * g; if (hyp(px, py) < hAt(Math.atan2(py, px))) { inside[y * W + x] = 1; nIn++; } }
  const mark = (px, py) => { const x = Math.round(px / g) + N, y = Math.round(py / g) + N; for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < W) cut[yy * W + xx] = 1; } };
  for (const ln of lines) { if (ln.arc) continue; for (let k = 1; k < ln.pts.length; k++) { const [x0, y0] = ln.pts[k - 1], [x1, y1] = ln.pts[k], n = Math.max(1, Math.ceil(hyp(x1 - x0, y1 - y0) / (g * 0.4))); for (let t = 0; t <= n; t++) mark(x0 + (x1 - x0) * t / n, y0 + (y1 - y0) * t / n); } }
  // les régions : d'un seul tenant, entre les fissures et la surface
  const regs = []; for (let s0 = 0; s0 < W * W; s0++) { if (!inside[s0] || cut[s0] || comp[s0] >= 0) continue;
    const id = regs.length, cells = [s0], st = [s0]; comp[s0] = id;
    while (st.length) { const c = st.pop(), x = c % W, y = (c - x) / W; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= W) continue; const n = yy * W + xx; if (inside[n] && !cut[n] && comp[n] < 0) { comp[n] = id; cells.push(n); st.push(n); } } }
    regs.push(cells); }
  regs.sort((a, c) => c.length - a.length);
  if (regs.length < 2) return;
  const pieces = regs.slice(1).filter(c => c.length >= 10 && c.length <= nIn * 0.2); if (!pieces.length) return;
  const m0 = D.m[i] ?? bodyMass(p), st0 = freeBody(i), rnd = Math.random, gone = new Set();
  for (const cells of pieces.slice(0, spd < 200 ? 1 : spd < 350 ? 2 : spd < 500 ? 3 : 5)) { // (selon la force du choc : 1 à 5 morceaux au plus)
    let cx = 0, cy = 0; for (const c of cells) { cx += (c % W - N) * g; cy += (Math.floor(c / W) - N) * g; } cx /= cells.length; cy /= cells.length;
    const hh = new Array(PROF_N).fill(0); for (const c of cells) { const x = (c % W - N) * g - cx, y = (Math.floor(c / W) - N) * g - cy, a = Math.atan2(y, x), r = hyp(x, y) + g * 0.75;
      for (const da of [-0.5, 0, 0.5]) { const k = ((Math.round((a / (Math.PI * 2)) * PROF_N + da) % PROF_N) + PROF_N) % PROF_N; hh[k] = Math.max(hh[k], r); } }
    for (let pass = 0; pass < 3; pass++) for (let k = 0; k < PROF_N; k++) if (!hh[k]) hh[k] = Math.max(hh[(k + PROF_N - 1) % PROF_N], hh[(k + 1) % PROF_N]) * 0.9;
    for (let k = 0; k < PROF_N; k++) hh[k] = Math.max(g, hh[k] || g);
    const rmax = Math.max(...hh), wx = b.x + cx, wy = b.y + cy, dl = hyp(cx, cy) || 1, ux = cx / dl, uy = cy / dl, v = 4 + rnd() * 4 + spd * 0.004;
    const np = { type: p.type, x: Math.round(wx), y: Math.round(wy), r: Math.max(2, Math.round(rmax)), frag: true, loose: true, ring: false, core: 'roc' };
    { const pv = visP(i) || p; for (const k of ['g', 'skin', 'pal', 'color', 'style', 'tint', 'shade', 'axis', 'name', 'coreR', 'crust']) if (pv[k] !== undefined) np[k] = pv[k]; } // (l'aspect tel qu'il est affiché : celui des niveaux officiels vient de leur habillage)
    const n = L.planets.push(np) - 1; if (D.own && D.own[i]) D.own[n] = D.own[i];
    D.h[n] = hh; D.rc[n] = 1; D.rmax[n] = rmax; D.m[n] = Math.max(1, m0 * cells.length / nIn); (D.dens = D.dens || {})[n] = D.dens[i] ?? bodyMass(p) / (Math.PI * p.r * p.r);
    D.st[n] = { x: wx, y: wy, vx: st0.vx + ux * v, vy: st0.vy + uy * v, t: wt }; (D.w = D.w || {})[n] = (rnd() - 0.5) * 0.25; // il s'écarte de lui-même, tout doucement
    if (rmax > 12) { D.heat = D.heat || {}; D.heat[n] = { lx: -ux * rmax, ly: -uy * rmax, t0: wt - 100, full: false, cut: [-ux, -uy] }; D.heat[n].l0 = crustLoss(n); } // ses bords de cassure : en fusion (un tout petit morceau : de la roche, simplement)
    (D.lava = D.lava || {})[n] = 0; (D.hv = D.hv || {})[n] = new Array(PROF_N).fill(0); (D.born = D.born || {})[n] = wt; (D.np = D.np || {})[n] = i;
    textures[n] = paintBody(np, np.r * scale * dpr, lvl * 97 + n * 13 + 7); bodyRGB[n] = bodyColor(i); infNoGraze.add(n);
    for (const c of cells) gone.add(c);
  }
  // l'astre garde les creux : dans chaque direction, sa surface s'arrête à sa dernière case restante
  const keep = new Array(PROF_N).fill(0), lost = new Array(PROF_N).fill(false);
  for (let c = 0; c < W * W; c++) { if (!inside[c]) continue; const x = (c % W - N) * g, y = (Math.floor(c / W) - N) * g, k = ((Math.round((Math.atan2(y, x) / (Math.PI * 2)) * PROF_N) % PROF_N) + PROF_N) % PROF_N, r = hyp(x, y);
    if (gone.has(c)) { if (r > h[k] - g * 2.5) lost[k] = true; } else keep[k] = Math.max(keep[k], r + g * 0.5); }
  for (let k = 0; k < PROF_N; k++) if (lost[k]) h[k] = Math.max(rc, Math.min(h[k], keep[k] || rc));
  D.rmax[i] = Math.max(...h); massOf(i);
  invalidate(L); B = snapshot(L, wt);
}
// angle de rotation d'un astre (celui de sa texture)
function infBodyAng(i) { const p = L.planets[i], D = L._dyn; return D && D.rot && D.rot[i] !== undefined ? D.rot[i] : (visP(i).spin || 0) * wt; }
// un croiseur et une étoile : il s'effrite (n cases arrachées, côté étoile) et chauffe (la tôle qui fait face rougit, puis blanchit)
function cruErode(c, S, n, dt, far) { // far : brûlé à distance par une étoile qui s'éveille (voir cruBurnTick)
  n = Math.floor(n); const ca = Math.cos(c.a), sa = Math.sin(c.a), dx = S.x - c.x, dy = S.y - c.y, dl = hyp(dx, dy) || 1, fx = (dx / dl) * ca + (dy / dl) * sa, fy = -(dx / dl) * sa + (dy / dl) * ca;
  const cs = c.len / c.gw, csy = c.wd / c.gh, proj = q => ((q[0] + 0.5) / c.gw - 0.5) * c.len * fx + ((q[1] + 0.5) / c.gh - 0.5) * c.wd * fy + (far ? (cruHash(q[0], q[1], c.id) * 9 + cruHash(q[0] >> 2, q[1] >> 2, c.id) * 16) * cs : 0); // (à distance, le front de fusion est irrégulier)
  const sorted = c.cells.map(q => [proj(q), q]).sort((a, b) => b[0] - a[0]); if (!sorted.length) { c.dead = true; c.gone = true; return; }
  const inS = q => { const [x, y] = cruWorld(c, ((q[0] + 0.5) / c.gw - 0.5) * c.len, ((q[1] + 0.5) / c.gh - 0.5) * c.wd); return hyp(x - S.x, y - S.y) < S.r * 0.98; }; // (ce qui est déjà dans l'étoile y fond)
  let nIn = 0; for (const [, q] of sorted) { if (nIn >= sorted.length || !inS(q)) break; nIn++; }
  let take = sorted.slice(0, Math.min(sorted.length, Math.max(n, nIn))); for (const e of sorted.slice(take.length)) if (inS(e[1])) take.push(e); // (étoile au milieu du croiseur : ce qui est dedans fond aussi)
  take = take.slice(0, cruDustCap()); // (pas plus de cases que de grains : le reste attend le pas suivant, la coque fond peu à peu, jamais d'un bloc)
  const sg = starSpin(visP(S.i), S.i) < 0 ? -1 : 1, [cvx, cvy] = cruV(c), sz = Math.max(0.6, cs * scale * 0.5);
  let pushed = 0; const ux = -dx / dl, uy = -dy / dl;
  for (const [, q] of take) { // la tôle arrachée file dans le canal de l'étoile, dans le sens de sa rotation
    tideCount++; pushed++;
    const [x, y] = cruWorld(c, ((q[0] + 0.5) / c.gw - 0.5) * c.len, ((q[1] + 0.5) / c.gh - 0.5) * c.wd), ta = Math.atan2(-uy, -ux) - sg * Math.PI / 2, kt = 14 + Math.random() * 22, kin = 3 + Math.random() * 7;
    particles.push({ x, y, vx: cvx + Math.cos(ta) * kt - ux * kin + (Math.random() - 0.5) * 6, vy: cvy + Math.sin(ta) * kt - uy * kin + (Math.random() - 0.5) * 6, life: Infinity, max: 1, sz: Math.max(0.5, sz / scale * 0.8), grav: true, slide: true, tide: S.i, tb: 0, c: Math.random() < 0.5 ? q[2] : MOLT[1 + Math.floor(Math.random() * 3)], ...(far ? { fw: 0.02 } : {}) });
  }
  const gone = new Set(take.map(t => t[1])), front = sorted.length > take.length ? sorted[take.length][0] : 0, band = Math.max(cs, csy) * (far ? 16 : 5);
  // la face tournée vers l'étoile chauffe : rouge, orange, jaune, blanc au plus près
  c.cells = c.cells.filter(q => !gone.has(q)).map(q => { const pr = proj(q); if (pr < front - band) return q; const f = (front - pr) / band; return [q[0], q[1], MOLT[Math.min(4, Math.max(1, Math.floor(1 + f * 4)))]]; });
  if (c.cells.length < 8) { cruDust(c, c.cells, S); c.dead = true; c.gone = true; return; }
  if (!far && cruSplit(c, S)) return; // rongé en son milieu : ses parties se détachent
  c.cv = null; cruRender(c);
}
function cruSuck(c, S) {
  const dx = c.x - S.x, dy = c.y - S.y, d = hyp(dx, dy) || 1, sg = starSpin(visP(S.i), S.i) < 0 ? -1 : 1, sp = spiralOf(S, 'cru' + c.id, c.x, c.y);
  const ce = Math.cos(sp.phi), se = Math.sin(sp.phi), U = dx * ce + dy * se, V = (-dx * se + dy * ce) / sp.k;
  c.suck = { s: S.i, rho0: d, rho: d, dir: sg, ea: sp.phi, ek: sp.k, er: hyp(U, V), et: Math.atan2(V, U), n0: c.cells.length };
  c.las0 = c.las; // (il ne tire plus)
}
function cruSuckStep(c) { // le même canal que le vaisseau aspiré : ovale propre à l'étoile, parcouru dans le sens de sa rotation, de plus en plus vite
  const q0 = c.suck, S = B[q0.s]; if (!S || S.gone) { c.dead = true; c.gone = true; return; }
  const q = { ...q0 }, dt = DT; // (nouvel objet à chaque pas : le retour 4D garde les anciens)
  const d = q.rho, span = Math.max(1, q.rho0 - S.r), u = Math.max(0, Math.min(1, (d - S.r) / span));
  const om = Math.max(0.35, 1.8 * Math.pow(S.r / Math.max(d, S.r), 1.5)), ce = Math.cos(q.ea), se = Math.sin(q.ea);
  q.et += q.dir * om * dt; q.er = Math.max(S.r * 0.85, q.er - Math.max(5, span * (0.04 + 0.22 * (1 - u))) * dt * q.er / Math.max(1, d)); // (au contact, il tourne à la surface le temps de s'y désagréger) // un croiseur est lourd : sa spirale est un peu plus longue
  const th = q.et, r2 = q.er, u2 = r2 * Math.cos(th), v2 = r2 * Math.sin(th) * q.ek, nx = S.x + u2 * ce - v2 * se, ny = S.y + u2 * se + v2 * ce;
  c.dvx = (nx - c.x) / dt - Math.cos(c.a) * c.sp; c.dvy = (ny - c.y) / dt - Math.sin(c.a) * c.sp; c.x = nx; c.y = ny; q.rho = hyp(nx - S.x, ny - S.y);
  c.a += dt * q.dir * (0.25 + 1.2 * (1 - u)); // il part en vrille
  c.suck = q;
  if (Math.round(wt / DT) % 3 === 0) cruErode(c, S, q.n0 * (0.008 + 0.03 * (1 - u)) + 2, 3 * dt); // il se désagrège, d'abord du côté de l'étoile
  if (!c.dead && c.cells.length < 12) { c.dead = true; c.gone = true; flashes.push({ x: c.x, y: c.y, r: 30 + c.len * 0.1, t0: performance.now(), rgb: '255,220,170', dur: 500 }); } // avalé
}

// ===== Astres avalés par un trou noir : la casse (pur décor, dans les deux modes) =====
// Rien ici ne touche au jeu : ni profil, ni masse, ni position, ni durée. L'astre réel est dévoré exactement comme avant ;
// seule son image change, selon sa nature :
//  · rocheux : la croûte se fend en plaques, les fissures s'ouvrent et rougeoient, les plaques basculent, se recassent et s'enroulent ;
//  · magmatique : la croûte craque en radeaux minces sur la lave, qui s'étire en langues et en gouttes vers le trou ;
//  · étoile : son plasma se dévide en un long bras lumineux, avec des éruptions sur la face tournée vers le trou.
let gulpS = { D: null, t: 0, m: new Map(), fly: [], dust: [] };
const gulpMk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const gulpSense = S => starSpin(visP(S.i), S.i) < 0 ? -1 : 1;
const gulpLow = () => infLite() || GFX.de === 'simple', gulpLite = () => infLite(); // gulpLite : « Vers l'infini », la fluidité d'abord
function gulpWipe() { for (const g of gulpS.m.values()) if (g.snap) freeCv(g.snap.c); for (const c of gulpS.fly) { freeCv(c.im); freeCv(c.hot); } gulpS = { D: L && L._dyn, t: wt, m: new Map(), fly: [], dust: [] }; }
// découpe de l'astre : des cellules aux bords déchiquetés (le même bord des deux côtés d'une fissure)
function gulpCells(R, n, sd) {
  const pt = [], out = []; for (let k = 0; k < n; k++) { const a = k * 2.39996 + cruHash(k, sd, 1) * 0.9, r = R * Math.sqrt((k + 0.35) / n) * (0.9 + 0.22 * cruHash(k, sd, 2)); pt.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const E = R * 1.005, N0 = 60;
  const rough = (a, b) => { // milieu décalé, trois fois : une cassure en dents irrégulières
    const flip = a[0] > b[0] + 1e-6 || (Math.abs(a[0] - b[0]) <= 1e-6 && a[1] > b[1]); let p = flip ? [b, a] : [a, b];
    for (let q = 0; q < 3; q++) { const o = [p[0]]; for (let k = 1; k < p.length; k++) { const A = p[k - 1], B2 = p[k], dx = B2[0] - A[0], dy = B2[1] - A[1], h = (cruHash(Math.round((A[0] + B2[0]) * 3), Math.round((A[1] + B2[1]) * 3), sd + q) - 0.5) * 0.42; o.push([(A[0] + B2[0]) / 2 - dy * h, (A[1] + B2[1]) / 2 + dx * h], B2); } p = o; }
    return flip ? p.reverse() : p; };
  for (let i = 0; i < n; i++) {
    let P = []; for (let k = 0; k < N0; k++) { const a = k / N0 * Math.PI * 2; P.push([Math.cos(a) * E, Math.sin(a) * E, -1]); } // (−1 : bord extérieur)
    for (let j = 0; j < n && P.length; j++) { if (j === i) continue;
      const nx = pt[j][0] - pt[i][0], ny = pt[j][1] - pt[i][1], c = (pt[j][0] ** 2 + pt[j][1] ** 2 - pt[i][0] ** 2 - pt[i][1] ** 2) / 2, f = q => q[0] * nx + q[1] * ny - c, Q = [];
      for (let k = 0; k < P.length; k++) { const A = P[k], B2 = P[(k + 1) % P.length], fa = f(A), fb = f(B2); // A[2] : nature du bord qui part de A
        if (fa <= 0) Q.push(A); if ((fa <= 0) !== (fb <= 0)) { const u = fa / (fa - fb); Q.push([A[0] + (B2[0] - A[0]) * u, A[1] + (B2[1] - A[1]) * u, fa <= 0 ? j : A[2]]); } }
      P = Q; }
    if (P.length < 3) continue;
    const poly = [], cr = [], ed = []; P.forEach((A, k) => { const B2 = P[(k + 1) % P.length]; if (A[2] < 0) { poly.push([A[0], A[1]]); return; } const e = rough(A, B2); if (A[2] > i) cr.push(e); ed.push([A[2], e]); for (let q = 0; q < e.length - 1; q++) poly.push([e[q][0], e[q][1]]); });
    let cx = 0, cy = 0; for (const q of poly) { cx += q[0]; cy += q[1]; } cx /= poly.length; cy /= poly.length;
    out.push({ x: cx, y: cy, sz: Math.max(...poly.map(q => hyp(q[0] - cx, q[1] - cy))), poly: poly.map(q => [q[0] - cx, q[1] - cy]), cr, ed: ed.map(([j, e]) => { const o = e.map(q => [q[0] - cx, q[1] - cy]); o.j = j; return o; }), id: i, w: (cruHash(i, sd, 5) - 0.5) * 2, j: cruHash(i, sd, 6), off: 0, rot: 0 });
  }
  return out;
}
const gulpPath = (g, poly, k = 1) => { g.beginPath(); poly.forEach((q, n) => n ? g.lineTo(q[0] * k, q[1] * k) : g.moveTo(q[0] * k, q[1] * k)); g.closePath(); };
function gulpBake(c, src, sx, sy, res, soft) { // une plaque : sa peau (prise sur l'astre), une tranche sombre ; et sa version chauffée
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of c.poly) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  c.bx = x0 - 1; c.by = y0 - 1; c.bw = x1 - x0 + 2; c.bh = y1 - y0 + 2; const W0 = c.bw * res, H0 = c.bh * res;
  c.im = gulpMk(W0, H0); let g = c.im.getContext('2d'); g.setTransform(res, 0, 0, res, -c.bx * res, -c.by * res);
  g.save(); gulpPath(g, c.poly); g.clip(); g.drawImage(src, sx, sy, src.width / res, src.height / res);
  g.globalCompositeOperation = 'source-atop'; g.lineJoin = 'round'; gulpPath(g, c.poly);
  g.strokeStyle = 'rgba(12,8,6,0.55)'; g.lineWidth = Math.min(5, c.sz * 0.22); g.stroke();
  g.translate(-0.9, -0.9); gulpPath(g, c.poly); g.strokeStyle = 'rgba(255,235,210,0.22)'; g.lineWidth = 1.1; g.stroke(); g.restore();
  c.hot = gulpMk(W0, H0); g = c.hot.getContext('2d'); g.drawImage(c.im, 0, 0); g.globalCompositeOperation = 'source-atop'; g.setTransform(res, 0, 0, res, -c.bx * res, -c.by * res);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, c.sz); gr.addColorStop(0, soft ? 'rgba(255,150,45,0.9)' : 'rgba(210,60,14,0.72)'); gr.addColorStop(0.55, 'rgba(255,125,35,0.88)'); gr.addColorStop(1, 'rgba(255,225,140,1)');
  g.fillStyle = gr; g.fillRect(c.bx, c.by, c.bw, c.bh);
  if (soft) for (const k of ['im', 'hot']) { g = c[k].getContext('2d'); g.setTransform(res, 0, 0, res, -c.bx * res, -c.by * res); g.globalCompositeOperation = 'source-atop'; g.lineJoin = 'round'; gulpPath(g, c.poly); for (const [w, cl] of [[0.36, 'rgba(255,96,22,0.5)'], [0.2, 'rgba(255,150,45,0.75)'], [0.09, 'rgba(255,232,150,1)']]) { g.strokeStyle = cl; g.lineWidth = Math.max(1.2 / res, c.sz * w); g.stroke(); } } // plaque d'un astre magmatique : son contour en fusion, qu'elle garde en s'éloignant
}
function gulpSnap(Bs, b, R, raw, ra = 0) { // l'image de l'astre juste avant que le trou ne l'entame
  const res = Math.min(gulpLite() ? 1.5 : 4, Math.max(0.6, scale * dpr)), H0 = R * 1.12 + 2, c = gulpMk(H0 * 2 * res, H0 * 2 * res), keep = ctx;
  ctx = c.getContext('2d'); ctx.setTransform(res, 0, 0, res, H0 * res, H0 * res); ctx.rotate(-ra); ctx.translate(-b.x, -b.y); gulpRaw = raw; // (redressée : dans le repère de l'astre)
  try { drawBody0(Bs, b); } finally { ctx = keep; gulpRaw = false; }
  return { c, H0, res };
}
let gulpRaw = false; // vrai : image prise sans la rougeur que donne le contact : l'astre garde ses couleurs)
// le trou noir qui tient cet astre dans sa lentille, et à quel point (k : 0 au bord, 1 au contact)
function gulpHole(b) {
  const D = L._dyn, e = D && D.eat && D.eat[b.i]; if (!D || !D.bh) return null;
  if (e) { const S = B[aliasOf(L, e.s)]; return S && S.bh && !S.gone ? { S, k: 1, eat: e } : null; }
  let o = null; for (const S of B) { if (!S || !S.bh || S.gone || S.i === b.i) continue; const g = hyp(S.x - b.x, S.y - b.y) - surfR(b, S.x - b.x, S.y - b.y) - S.r, k = 1 - g / (S.r * (BH_LENS - 1)); if (k > 0 && (!o || k > o.k)) o = { S, k: Math.min(1, k), eat: null }; }
  return o;
}
const gulpScar = i => { const g = gulpS.m.get(L.planets[i]); return g && !g.cells ? Math.max(0, 1 - 4 * g.k) * Math.max(0, 1 - 3.3 * (g.liq || 0)) : 1; }; // un morceau : la lueur de ses vieilles blessures s'éteint en douceur dans la lentille
const gulpOwn = i => { const g = gulpS.m.get(L.planets[i]); return !!g && (g.on > 0 || g.liq > 0.3); };
const gulpMelted = i => { const g = L.planets[i] && gulpS.m.get(L.planets[i]); return !!g && g.liq > 0.3; };
const gulpKind = i => L.planets[i].star ? 'etoile' : magmaK(i) ? 'magma' : 'roc';
const gulpWhole = b => { const p = L.planets[b.i], h = L._dyn.h && L._dyn.h[b.i]; if (p.frag) return false; if (!h) return true; let a = 0; for (const q of h) a += q * q; return a / h.length > 0.6 * p.r * p.r; }; // un astre entier (ou presque), pas un éclat ni ce qui reste d'un astre brisé
function gulpGet(b) {
  const p = L.planets[b.i]; let g = gulpS.m.get(p);
  if (!g) { const kind = gulpKind(b.i), sd = (b.i * 17 + Math.round(p.r * 3)) % 97; g = { p, i: b.i, kind, sd, R: Math.max(p.r, L._dyn.rmax && L._dyn.rmax[b.i] || 0), k: 0, open: 0, rel: 0, chip: 0, a0: null, col: quantRGB(bodyColor(b.i)) };
    if (kind !== 'etoile' && !gulpWhole(b)) { const h = L._dyn.h && L._dyn.h[b.i]; g.R = Math.min(g.R, h ? Math.max(...h) : g.R); } // un simple morceau : ni craquelures ni plaques, il garde son dessin et s'effrite en pixels
    else if (kind !== 'etoile') g.cells = gulpCells(g.R, gulpLite() ? 10 : Math.max(9, Math.min(gulpLow() ? 14 : 24, Math.round(9 + g.R * 0.15))), sd);
    gulpS.m.set(p, g); }
  g.i = b.i; return g;
}
const gulpRot = b => { const D = L._dyn, p = L.planets[b.i]; return D && D.rot && D.rot[b.i] !== undefined ? D.rot[b.i] : (p.spin || 0) * wt; };
// appelé à la place du dessin ordinaire d'un astre rocheux ou magmatique : vrai si la casse l'a dessiné
function gulpBody(Bs, b) {
  const D = L._dyn, p = L.planets[b.i]; if (homeBg && screen !== 'game' || p.star || D.gone[b.i] || !D.bh) return false;
  const o = gulpHole(b); if (!o) return false;
  const g = gulpGet(b), mag = g.kind === 'magma', S = o.S, rot = gulpRot(b); g.hole = L.planets[S.i]; g.last = wt;
  g.k += (o.k - g.k) * 0.06; if (g.a0 === null) g.a0 = rot; const lite = gulpLite();
  { // la croûte fond peu à peu (3 à 4 s) : g.liq va de 0 (bloc solide) à 1 (boule de lave) ; seule une bulle déjà en fusion en arrivant est liquide d'emblée
    const hd = D.heat && D.heat[b.i], hv = heatOf(b.i), melt = !rockGlow(b.i) && (o.eat ? true : !!hd && hd.full && hv >= 0.25), dl = Math.min(0.05, Math.max(0, wt - (g.lt ?? wt))); g.lt = wt;
    g.liq = g.liq === undefined ? +(melt && hv >= 0.9 && !(o.eat && hd && Math.abs(hd.t0 - (o.eat.t0 - 5)) < 0.02)) : Math.max(0, Math.min(1, g.liq + (melt ? dl / (g.cells ? o.eat ? 2.2 : 7.5 - 3.5 * g.k : 3.4) : -dl / 3.4))); if (g.cells && g.liq > 0 && !g.hm && D.h[b.i]) g.hm = D.h[b.i].slice(); // hm : sa forme quand la fonte commence (la boule garde sa taille tant qu'il lui reste de la croûte)
     if (g.liq >= 1) return gulpLiquid(Bs, b, S, g, o, wt); }
  if (!g.cells) return g.liq > 0 ? gulpLiquid(Bs, b, S, g, o, wt) : false;
  const ra = rot - g.a0, ca = Math.cos(ra), sa = Math.sin(ra), dS = hyp(S.x - b.x, S.y - b.y) || 1, ux = (S.x - b.x) / dS, uy = (S.y - b.y) / dS;
  // Un bloc plein : jamais de plaques qui flottent autour. Ce qui casse part aussitôt vivre sa vie (gulpFree) ; ici, il ne manque
  // que les morceaux déjà partis, et la cassure à vif rougeoie. Seul le prochain à lâcher montre ses fissures, un instant.
  g.on = g.on || wt; g.h0 = g.h0 || (D.h[b.i] ? D.h[b.i].slice() : null);
  if (!g.snap) { const z = gulpSnap(Bs, b, g.R, true, ra); g.snap = z; profOff = 0; }
  const fz = g.liq > 0 ? g.liq : 0; if (fz) gulpLiquid(Bs, b, S, g, o, wt); // dessous : la lave, qui a encore la forme du bloc et s'arrondit peu à peu
  const at = [], gone = new Set(); for (const c of g.cells) { c.lx = c.x * ca - c.y * sa; c.ly = c.x * sa + c.y * ca; c.wx = b.x + c.lx; c.wy = b.y + c.ly; c.wa = ra; if (c.free) gone.add(c.id); else at.push(c); }
  const trace = (e, close) => { e.forEach((z, n) => { const x = e.wx + z[0] * ca - z[1] * sa, y = e.wy + z[0] * sa + z[1] * ca; n ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); if (close) ctx.closePath(); };
  if (fz) { // dessus : la croûte restante. La lave gagne par les joints, et chaque plaque lâche à son tour, d'abord du côté du trou : elle part vivre sa vie de morceau
    if (!g.ord) { g.ord = true; const Q = at.map(c => [c, 0.5 - 0.5 * (c.lx * ux + c.ly * uy) / g.R + 0.22 * c.j]).sort((A, Z) => A[1] - Z[1]); Q.forEach(([c], n) => { c.tq = 0.16 + 0.76 * (n + 0.5) / Q.length; }); } // l'ordre et l'instant où chaque plaque lâche : une par une, bien réparties
    for (const c of at) { c.hs = Math.max(0, Math.min(1, fz / Math.min(0.42, c.tq ?? 0.5))); if (fz >= (c.tq ?? 0.5)) gulpFree(g, c, S); }
    const L2 = at.filter(c => !c.free); if (L2.length) { ctx.save(); ctx.beginPath(); for (const c of L2) { const u = c.poly; u.wx = c.wx; u.wy = c.wy; trace(u, true); } ctx.clip(); gulpSnapAt(g, b, ra); ctx.restore(); }
    ctx.save(); ctx.lineJoin = ctx.lineCap = 'round'; ctx.globalCompositeOperation = 'lighter'; for (const [w, c0, k0] of lite ? [[0.03, '255,205,110', 0.75]] : [[0.09, '255,110,30', 0.45], [0.028, '255,205,110', 0.75]]) for (let z = 1; z <= 4; z++) { ctx.beginPath(); for (const c of L2) if (Math.ceil(c.hs * 4) === z) for (const e of c.ed) { e.wx = c.wx; e.wy = c.wy; trace(e); } ctx.strokeStyle = `rgba(${c0},${k0 * z / 4})`; ctx.lineWidth = g.R * w; ctx.stroke(); }
    ctx.restore(); return true; }
  ctx.save(); if (gone.size) { ctx.beginPath(); for (const c of at) { const u = c.poly; u.wx = c.wx; u.wy = c.wy; trace(u, true); } ctx.clip(); } // (la forme exacte des morceaux encore en place)
  gulpHp = g.h0; try { if (gone.size) gulpSnapAt(g, b, ra); else drawBody0(Bs, b); } finally { gulpHp = null; profOff = 0; }
  if (gone.size) { // la cassure : lave épaisse d'une planète magmatique, braise d'une roche
    ctx.beginPath(); for (const c of at) for (const e of c.ed) if (gone.has(e.j)) { e.wx = c.wx; e.wy = c.wy; trace(e); }
    ctx.lineJoin = ctx.lineCap = 'round'; const fl = 0.85 + 0.15 * Math.sin(wt * 4 + g.sd), w = g.R * (mag ? 0.3 : 0.12), L2 = mag ? [[1, `rgba(190,46,12,${0.55 * fl})`], [0.62, `rgba(244,104,26,${0.7 * fl})`], [0.32, `rgba(255,176,66,${0.85 * fl})`], [0.12, 'rgba(255,238,170,0.95)']] : [[1, `rgba(150,40,14,${0.4 * fl})`], [0.45, `rgba(235,95,30,${0.55 * fl})`], [0.16, `rgba(255,190,100,${0.8 * fl})`]];
    for (const [z, c] of lite ? L2.slice(1) : L2) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(0.8, w * z); ctx.stroke(); } }
  for (const c of at) { const v = 1 - (surfR(b, c.lx, c.ly) - hyp(c.lx, c.ly)) / (c.sz * 0.75); if (v <= 0.25 || lite) continue; ctx.beginPath(); for (const e of c.ed) if (!gone.has(e.j)) { e.wx = c.wx; e.wy = c.wy; trace(e); }
    ctx.strokeStyle = `rgba(16,8,5,${Math.min(0.85, v)})`; ctx.lineWidth = 0.8 + 1.6 * v; ctx.stroke(); ctx.strokeStyle = `rgba(255,150,60,${Math.min(0.8, v * 0.7)})`; ctx.lineWidth = 0.4 + 0.6 * v; ctx.stroke(); }
  ctx.restore(); return true;
}
const gulpSnapAt = (g, b, ra) => { ctx.translate(b.x, b.y); ctx.rotate(ra); const H = g.snap.H0; const c = g.snap.c; ctx.drawImage(c, -H, -H, 2 * H, 2 * H); ctx.rotate(-ra); ctx.translate(-b.x, -b.y); }; // (sa peau d'avant, tournée avec lui)
function gulpBlit(c, x, y, a, sx, sy, hot, al = 1, ax = null) { // (ax : axe d'étirement)
  ctx.save(); ctx.translate(x, y); if (ax !== null) { ctx.rotate(ax); ctx.scale(sx, sy); ctx.rotate(a - ax); } else { ctx.rotate(a); ctx.scale(sx, sy); }
  ctx.globalAlpha = al; if (hot < 0.98) ctx.drawImage(c.im, c.bx, c.by, c.bw, c.bh); if (hot > 0.03) { ctx.globalAlpha = al * Math.min(1, hot); ctx.drawImage(c.hot, c.bx, c.by, c.bw, c.bh); }
  ctx.restore();
}
// la lave à nu sous les radeaux de croûte : contour liquide, veines qui glissent
function gulpLava(b, S, h, g, tt) {
  const n = 72, r = []; for (let k = 0; k < n; k++) { let s = 0, w = 0; for (let q = -4; q <= 4; q++) { const z = 5 - Math.abs(q); s += h[(k + q + n) % n] * z; w += z; } r.push(s / w + g.R * 0.018 * Math.sin(k * 0.52 + tt * 2.3) + g.R * 0.014 * Math.sin(k * 0.87 - tt * 3.1)); }
  const pt = k => { const a = k / n * Math.PI * 2, q = Math.max(0.5, r[(k + n) % n]); return [b.x + Math.cos(a) * q, b.y + Math.sin(a) * q]; };
  const path = () => { ctx.beginPath(); let A = pt(0), Z = pt(n - 1); ctx.moveTo((A[0] + Z[0]) / 2, (A[1] + Z[1]) / 2); for (let k = 0; k < n; k++) { const P = pt(k), Q = pt(k + 1); ctx.quadraticCurveTo(P[0], P[1], (P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2); } ctx.closePath(); };
  const gA = g.anc, ga = Math.atan2(S.y - b.y, S.x - b.x), gx = gA ? b.x + Math.cos(ga) * g.R * 0.7 : S.x, gy = gA ? b.y + Math.sin(ga) * g.R * 0.7 : S.y, gr = ctx.createRadialGradient(gx, gy, gA ? 0 : S.r * 0.9, gx, gy, (gA ? 0 : S.r) + g.R * 2.1); gr.addColorStop(0, 'rgb(255,250,215)'); gr.addColorStop(0.14, 'rgb(255,214,110)'); gr.addColorStop(0.36, 'rgb(255,140,40)'); gr.addColorStop(0.7, 'rgb(214,66,18)'); gr.addColorStop(1, 'rgb(120,30,14)');
  ctx.globalCompositeOperation = 'lighter'; path(); ctx.strokeStyle = 'rgba(255,90,20,0.16)'; ctx.lineWidth = g.R * 0.24; ctx.stroke(); ctx.strokeStyle = 'rgba(255,130,40,0.22)'; ctx.lineWidth = g.R * 0.1; ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
  path(); ctx.fillStyle = gr; ctx.fill(); ctx.save(); ctx.clip(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  const a = Math.atan2(S.y - b.y, S.x - b.x); // les courants convergent vers le trou
  if (!gulpLite()) for (let q = 0; q < 9; q++) { const v = (q - 4) / 4.5, u = (tt * 0.35 + cruHash(q, g.sd, 9)) % 1; ctx.beginPath(); for (let k = 0; k <= 8; k++) { const s = k / 8 * 1.9 - 0.95, w = v * (0.95 - 0.55 * Math.max(0, s)), x = g.R * s, y = g.R * (w + 0.06 * Math.sin(s * 5 + tt * 2 + q)); const X = b.x + Math.cos(a) * x - Math.sin(a) * y, Y = b.y + Math.sin(a) * x + Math.cos(a) * y; k ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }
    ctx.setLineDash([g.R * 0.8, g.R * 0.5]); ctx.lineDashOffset = -u * g.R * 1.3; ctx.strokeStyle = 'rgba(255,190,80,0.13)'; ctx.lineWidth = g.R * 0.08; ctx.stroke(); }
  ctx.setLineDash([]); ctx.restore(); ctx.lineCap = 'butt';
}
// bulle en fusion : la même boule de lave, avec son dessin d'origine, mais liquide. Le trou l'étire de plus en plus le long de sa
// trajectoire : une boule, puis un long filet courbé qui coule vers lui et s'enroule (plus il est long, plus il est fin). Il ne s'allonge que vers le trou : l'arrière reste rond. Tout est tordu ensemble, son contour comme son image ; elle s'évapore en pixels (ni fissure, ni flamme)
let gulpHp = null, gulpTmp = null;
// la ligne que suit la matière : part du centre de la bulle, vers le trou (s > 0) et vers l'arrière (s < 0). q : [x, y, tx, ty, étirement]
function gulpSpine(b, S, g, m, lam, dt) { // q : [x, y, tx, ty, étirement, largeur]. Côté opposé au trou : elle reste ronde, et se rétracte à mesure que sa matière part devant
  const dx = b.x - S.x, dy = b.y - S.y, d = hyp(dx, dy), sg = gulpSense(S), N = 20, out = new Array(2 * N + 1), cb = Math.pow(lam, -0.32);
  if (g.th === undefined || d > S.r * 0.7) { const a = Math.atan2(dy, dx), e = g.th === undefined ? 0 : Math.atan2(Math.sin(a - g.th), Math.cos(a - g.th)); g.th = g.th === undefined ? a : g.th + e * Math.min(1, dt * 12); } else g.th += sg * 0.9 * dt; // (son cœur passé dans le trou, ce qu'il en reste tourne au bord en se vidant)
  const d0 = Math.max(d, S.r * 1.02 + m * cb * 0.55 * Math.min(1, lam - 1));
  for (const dir of [1, -1]) { let R = d0, th = g.th; for (let q = 0; q <= N; q++) {
    const u = q / N * 1.3, near = Math.max(0, Math.min(1, (S.r * 4.5 - R) / (S.r * 3.2))), psi = Math.max(-1.42, Math.min(1.42, (g.psi || 0) + sg * 0.75 * near)), cr = -Math.cos(psi), ct = Math.sin(psi); // cap : vers le trou, dévié par son élan, puis enroulé tout près
    const L1 = dir > 0 ? cb + (lam - 1) * u * (1.1 + 1.5 * u) : cb, c = Math.cos(th), s = Math.sin(th);
    out[N + dir * q] = [S.x + R * c, S.y + R * s, cr * c - ct * s, cr * s + ct * c, L1, cb * Math.pow(cb / L1, 0.46)];
    const l = dir * L1 * m * 1.3 / N; R = Math.max(S.r * 0.3, R + cr * l); th += ct * l / R; } }
  const z = Math.max(0, Math.min(1, (lam - 1) / 0.9)), w = z * z * (3 - 2 * z); if (w < 1) { const [X, Y, tx, ty] = out[N]; // à peine étirée : encore droite ; elle se courbe en s'allongeant
    let l = 0; for (const dir of [1, -1]) { l = 0; for (let q = 0; q <= N; q++) { const P = out[N + dir * q], x = X + tx * l * dir, y = Y + ty * l * dir; l += P[4] * m * 1.3 / N; P[0] = x + (P[0] - x) * w; P[1] = y + (P[1] - y) * w; const a = tx + (P[2] - tx) * w, c = ty + (P[3] - ty) * w, n = hyp(a, c) || 1; P[2] = a / n; P[3] = c / n; } } }
  return out;
}
function gulpLiquid(Bs, b, S, g, o, tt) {
  const D = L._dyn, h = D.h[b.i], p = L.planets[b.i], n = 72, lite = gulpLite(), k = o.eat ? 1 : g.k, dt = Math.min(0.05, Math.max(0, wt - (g.lw ?? wt))); g.lw = wt;
  const hq = g.hm && g.liq < 1 ? g.hm : h, mean = z => { let t = 0; for (const q of z) t += q * q; return Math.sqrt(t / n); };
  let m = p.r; if (h) { m = mean(h); if (g.hm) { g.mv = g.liq < 0.9 ? mean(g.hm) : (g.mv ?? m) + (m - (g.mv ?? m)) * Math.min(1, dt * 1.6); m = Math.max(m, g.mv); } } // (tant qu'il reste de la croûte, la boule la remplit ; ensuite elle rejoint sa vraie taille, en douceur)
  const q1 = Math.min(1, g.liq ?? 1), sm = q1 * q1 * (3 - 2 * q1), dx = S.x - b.x, dy = S.y - b.y, d = hyp(dx, dy) || 1, ux = dx / d, uy = dy / d;
  { const vx = b.vx - S.vx, vy = b.vy - S.vy, sp = hyp(vx, vy), vr = vx * ux + vy * uy, vt = -vx * uy + vy * ux, sg = gulpSense(S); // son cap, par rapport à la direction du trou ; il tourne toujours dans le sens de la spirale de pixels
    const aim = sg * Math.max(0.5, Math.min(1.25, 0.75 + 0.5 * sg * (sp > 1 ? Math.atan2(-vt, Math.max(vr, sp * 0.25)) : 0))); g.psi = g.psi === undefined ? aim : g.psi + (aim - g.psi) * Math.min(1, dt * 1.6);
    const lt = 1 + (o.eat ? 6.5 : 5.6 * Math.pow(k, 1.15)) * Math.max(0, Math.min(1, g.cells ? (q1 - 0.8) / 0.2 : (q1 - 0.62) / 0.38)) ** 1.5; // (d'abord la croûte finit de fondre, ensuite la lave s'étire)
    g.lam = g.lam === undefined ? 1 : g.lam + (lt - g.lam) * Math.min(1, dt * 1.8); }
  const lam = g.lam, sp = gulpSpine(b, S, g, m, lam, dt), N = 20, at = v => { const z = Math.max(0, Math.min(2 * N - 0.001, N + v / 1.3 * N)), i = z | 0, f = z - i, A = sp[i], Z = sp[i + 1]; return [A[0] + (Z[0] - A[0]) * f, A[1] + (Z[1] - A[1]) * f, A[2] + (Z[2] - A[2]) * f, A[3] + (Z[3] - A[3]) * f, A[4] + (Z[4] - A[4]) * f, A[5] + (Z[5] - A[5]) * f]; };
  const ac = Math.atan2(sp[N][3], sp[N][2]), C = new Array(n), r = new Array(n); let mx = 0;
  for (let q = 0; q < n; q++) { const t = q / n * Math.PI * 2; r[q] = 1 + 0.018 * Math.sin(3 * t + tt * 1.7 + g.sd) + 0.014 * Math.sin(5 * t - tt * 2.3); if (sm < 1) r[q] = r[q] * sm + (hq ? hq[q] : p.r) / m * (1 - sm); mx = Math.max(mx, r[q]); }
  for (let q = 0; q < n; q++) { const f = q / n * Math.PI * 2 - ac, X = r[q] * Math.cos(f), P = at(X), w = r[q] * Math.sin(f) * m * P[5] * (1 + 0.1 * Math.min(1, (lam - 1) / 2) * Math.max(0, Math.min(1, X * 2.5)) * Math.sin(X * 7 - tt * 3.4 + g.sd)); C[q] = [P[0] - P[3] * w, P[1] + P[2] * w]; } // (de lentes ondes parcourent le fuseau)
  // sa peau d'origine, dessinée à part puis posée tranche par tranche le long de la ligne
  const H0 = m * mx * 1.05, res = Math.min(lite ? 0.8 : 4, Math.max(0.5, scale * dpr)), sz = Math.max(4, Math.ceil(H0 * 2 * res)); gulpTmp = gulpTmp || gulpMk(4, 4); if (gulpTmp.width < sz || gulpTmp.width > sz * 3) gulpTmp.width = gulpTmp.height = Math.ceil(sz * 1.2);
  const keep = ctx, T = gulpTmp; ctx = T.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, T.width, T.height); const kf = H0 / p.r; ctx.setTransform(res, 0, 0, res, sz / 2, sz / 2); ctx.rotate(-ac); ctx.scale(kf, kf); ctx.translate(-b.x, -b.y);
  gulpHp = new Array(n).fill(p.r); profOff = 0; try { drawBody0(Bs, b); } finally { ctx = keep; gulpHp = null; profOff = 0; }
  ctx.save(); if (sm > 0.5) { ctx.beginPath(); ctx.rect(S.x - 1e4, S.y - 1e4, 2e4, 2e4); ctx.arc(S.x, S.y, S.r, 0, Math.PI * 2); ctx.clip('evenodd'); } // rien devant le disque noir
  { ctx.globalCompositeOperation = 'lighter'; const G = lite ? 2 : 9; for (let z = 0; z < G; z++) { const v = -0.9 + 1.8 * z / (G - 1), P = at(v), R = m * (0.15 + 1.1 * Math.sqrt(1 - v * v) * P[5]), gr = ctx.createRadialGradient(P[0], P[1], 0, P[0], P[1], R * 1.5), al = (lite ? 0.3 : 0.2) * q1; gr.addColorStop(0, `rgba(255,110,30,${al})`); gr.addColorStop(0.5, `rgba(240,80,20,${al * 0.45})`); gr.addColorStop(1, 'rgba(200,50,10,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(P[0], P[1], R * 1.5, 0, 7); ctx.fill(); } ctx.globalCompositeOperation = 'source-over'; } // sa lueur suit sa forme
  ctx.beginPath(); for (let q = 0; q <= n; q++) { const A = C[q % n], Z = C[(q + 1) % n], X = (A[0] + Z[0]) / 2, Y = (A[1] + Z[1]) / 2; q ? ctx.quadraticCurveTo(A[0], A[1], X, Y) : ctx.moveTo(X, Y); } ctx.clip();
  ctx.fillStyle = '#e8641c'; ctx.fill(); const M = lite ? Math.max(1, Math.min(8, Math.round((lam - 1) * 5))) : Math.max(24, Math.min(72, Math.round(m * lam * scale * dpr / 7))), dv = 2 * mx * 1.05 / M;
  for (let z = 0; z < M; z++) { const v = -mx * 1.05 + (z + 0.5) * dv, P = at(v), w = P[5] * 1.12, len = dv * m * P[4], ov = lite ? len * 0.12 + 1 / scale : len * 0.5 + 1 / scale + m * w * 0.12; if (hyp(P[0] - S.x, P[1] - S.y) < S.r * 0.5) continue;
    ctx.save(); ctx.translate(P[0], P[1]); ctx.rotate(Math.atan2(P[3], P[2])); const sw = sz / M, sx0 = z * sw; ctx.drawImage(T, sx0, 0, Math.min(sw * (1 + 2 * ov / len), sz - sx0), sz, -len / 2, -H0 * w, len * Math.min(1 + 2 * ov / len, (sz - sx0) / sw), 2 * H0 * w); ctx.restore(); }
  ctx.restore();
  let tip = null; const body = []; for (let q = 4; q <= 2 * N - 4; q++) { const A = sp[q], v = (q - N) / N * 1.3; if (Math.abs(v) > 1 || hyp(A[0] - S.x, A[1] - S.y) < S.r * 1.02) continue; const w = m * Math.sqrt(1 - v * v) * A[5]; body.push([A[0], A[1], -A[3] * w, A[2] * w]); tip = A; }
  g.tip = [ac, m]; g.body = body; g.end = tip; return true;
}
function gulpSoft(i, hp, tt) { // étoile entamée : une goutte de gaz étirée vers le trou, jamais des facettes (même surface totale)
  const D = L._dyn, g = D.bh && gulpS.m.get(L.planets[i]), S = g && gulpHoleOf(g.hole); if (!S || !B[i]) return hp;
  const n = hp.length, R = L.planets[i].r, H = [0, 0, 0, 0, 0, 0]; let ar = 0; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, v = hp[k]; ar += v * v; for (let q = 1; q <= 3; q++) { H[q * 2 - 2] += v * Math.cos(q * a) * 2 / n; H[q * 2 - 1] += v * Math.sin(q * a) * 2 / n; } }
  const m = Math.sqrt(ar / n), w = [0.8, 0.22, 0.1], u = Math.min(1, Math.max(0, (R - m) / (R * 0.15), g.k * 0.4)), ah = Math.atan2(S.y - B[i].y, S.x - B[i].x) - gulpSense(S) * 0.35;
  const out = hp.map((v, k) => { const a = k / n * Math.PI * 2; let z = m; for (let q = 1; q <= 3; q++) z += w[q - 1] * (H[q * 2 - 2] * Math.cos(q * a) + H[q * 2 - 1] * Math.sin(q * a)); const c = Math.max(0, Math.cos(a - ah));
    z = v + (z - v) * Math.min(1, 0.25 + u * 1.5); return Math.max(R * 0.05, Math.min(R * 1.02, z * (1 + 0.32 * g.k * c ** 6 * u) + u * m * (1 + 2.2 * (g.eat ? 1 : 0)) * (0.022 * Math.sin(k * 0.349 + tt * (g.eat ? 7 : 3)) + 0.012 * Math.sin(k * 0.611 - tt * 4.3)))); });
  g.vis = out; return out;
}
const gulpR = (g, b, a) => { const D = L._dyn, h = g.vis; if (!h) return surfR(b, Math.cos(a), Math.sin(a)); const n = h.length, k = Math.round(((a / (Math.PI * 2)) % 1 + 1) * n) % n; return h[k] * (D.sk && D.sk[b.i] || 1) * (D.gr && D.gr[b.i] || 1); };
// ----- ce qui vole : plaques, gouttes, poussière, bras de matière -----
function gulpFly(o) { if (gulpS.fly.length < (gulpLite() ? 14 : gulpLow() ? 26 : 90)) gulpS.fly.push(o); else { freeCv(o.im); freeCv(o.hot); } }
function gulpDust(H, x, y, S, c, n, o = {}) {
  const cap = gulpLite() ? o.own ? 220 : 90 : gulpLow() ? o.own ? 800 : 300 : o.own ? 3400 : 1300; for (let k = 0; k < n && gulpS.dust.length < cap; k++) { const px = x + (Math.random() - 0.5) * (o.sp || 4), py = y + (Math.random() - 0.5) * (o.sp || 4);
    gulpS.dust.push({ H, r: hyp(px - S.x, py - S.y), th: Math.atan2(py - S.y, px - S.x), vr: (Math.random() - 0.4) * (o.v || 16), f: o.ft ? 1 + (Math.random() - 0.5) * o.ft * 2 : 0.75 + Math.random() * 0.5, c, sz: (o.sz || 0.8) * (0.6 + Math.random() * 0.8), hot: o.hot || 0, len: o.len || 0, own: o.own || false, vt: o.vt ? (Math.random() - 0.5) * 2 * o.vt : 0, t: 0 }); }
}
// le morceau part pour de vrai : la matière qu'il occupait est retirée du contour de l'astre (ce qu'on voit = ce sur quoi on se pose)
function gulpCarve(b, c) {
  const D = L._dyn, h = D.h && D.h[b.i]; if (!h || D.gone[b.i] || L.planets[b.i].star) return; const ca = Math.cos(c.wa), sa = Math.sin(c.wa), n = h.length;
  const P = c.poly.map(q => [c.lx + q[0] * ca - q[1] * sa, c.ly + q[0] * sa + q[1] * ca]); let hit = false;
  for (let k = 0; k < n; k++) { const t = k / n * Math.PI * 2, ux = Math.cos(t), uy = Math.sin(t); if (ux * c.lx + uy * c.ly <= 0) continue; let m = Infinity;
    for (let q = 0; q < P.length; q++) { const A = P[q], Z = P[(q + 1) % P.length], sA = A[0] * uy - A[1] * ux, sZ = Z[0] * uy - Z[1] * ux; if ((sA > 0) === (sZ > 0)) continue; const f = sA / (sA - sZ), r = (A[0] + (Z[0] - A[0]) * f) * ux + (A[1] + (Z[1] - A[1]) * f) * uy; if (r > 0 && r < m) m = r; }
    if (m < h[k] - 0.05) { h[k] = Math.max(0.5, m); hit = true; } }
  if (hit) { D.rc[b.i] = Math.min(D.rc[b.i], Math.min(...h)); D.rmax[b.i] = Math.max(...h); }
}
function gulpFree(g, c, S, b) { // un morceau casse : dès cet instant il a sa vitesse, sa rotation et sa trajectoire à lui
  c.free = true; const H = g.hole, r = Math.max(S.r * 1.02, hyp(c.wx - S.x, c.wy - S.y)), th = Math.atan2(c.wy - S.y, c.wx - S.x), mag = g.kind === 'magma', s = g.snap; if (!s) return;
  gulpBake(c, s.c, -s.H0 - c.x, -s.H0 - c.y, s.res, mag); gulpDust(H, c.wx, c.wy, S, mag ? '255,170,80' : g.col, gulpLite() ? 2 : gulpLow() ? 5 : 14, { sp: c.sz * 1.4, hot: mag ? 1 : 0.35, v: 30 });
  const ol = hyp(c.lx, c.ly) || 1, k = 16 + 20 * Math.random(), sd = (Math.random() - 0.5) * 24, ex = c.lx / ol * k - c.ly / ol * sd, ey = c.ly / ol * k + c.lx / ol * sd, ux = Math.cos(th), uy = Math.sin(th), A = g.v || [0, 0]; // poussé hors de l'astre, chacun à sa façon
  const cs = Math.max(1, g.R / (gulpLite() ? 20 : gulpLow() ? 30 : 46)), px = s.px || (s.px = s.c.getContext('2d').getImageData(0, 0, s.c.width, s.c.height)), cells = [];
  for (let i = Math.floor(c.bx / cs); i * cs < c.bx + c.bw; i++) for (let j = Math.floor(c.by / cs); j * cs < c.by + c.bh; j++) { const x = (i + 0.5) * cs, y = (j + 0.5) * cs; let inn = false; for (let q = 0, z = c.poly.length - 1; q < c.poly.length; z = q++) { const [xa, ya] = c.poly[q], [xb, yb] = c.poly[z]; if (ya > y !== yb > y && x < (xb - xa) * (y - ya) / (yb - ya) + xa) inn = !inn; } if (!inn) continue;
    const q = ((Math.floor((y + c.y + s.H0) * s.res)) * px.width + Math.floor((x + c.x + s.H0) * s.res)) * 4; if (px.data[q + 3] > 60) cells.push([i, j, quantRGB(px.data[q] + ',' + px.data[q + 1] + ',' + px.data[q + 2])]); }
  gulpFly({ H, k: 'bloc', s: 1, im: c.im, hot: c.hot, bx: c.bx, by: c.by, bw: c.bw, bh: c.bh, sz: c.sz, r, th, a: c.wa, w: (Math.random() - 0.5) * 0.9, vr: ex * ux + ey * uy + A[0] * ux + A[1] * uy, vt: -ex * uy + ey * ux - A[0] * uy + A[1] * ux, t: 0, col: mag ? '255,150,60' : g.col, mag, g: cells, cs, id: g.sd, lcT: 0.3 + Math.random() * 0.8, ph: Math.random() * 4 | 0, res: c.im.width / c.bw });
}
// un morceau d'astre près d'un trou noir : exactement la physique d'un morceau de croiseur (cruLensPull, cruLensEat). Il tombe en
// spirale, s'effrite case par case par les bords, rougeoie, et recasse en travers, encore et encore, jusqu'aux miettes
function gulpPull(o, S, dt) {
  const RL = S.r * BH_LENS, V = Math.max(RL, 280), e = Math.max(0, Math.min(1, (RL - o.r) / (RL - S.r))), k = 1 - Math.exp(-(0.9 + 1.6 * e) * dt), sg = gulpSense(S), R = Math.max(S.r, o.r), a = o.vt * o.vt / R, c = o.vr * o.vt / R;
  o.vr += a * dt + (-V * (0.1 + 0.22 * e) - o.vr) * k; o.vt += -c * dt + (sg * V * (0.06 + 0.26 * e) - o.vt) * k; o.r += o.vr * dt; o.th += o.vt / R * dt; o.w += (sg * (0.25 + 0.9 * e) - o.w) * k;
}
function gulpBloc(o, cells, S) { // une partie qui se détache : son image est découpée dans celle du morceau
  const cs = o.cs; let mx = 0, my = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [i, j] of cells) { mx += i + 0.5; my += j + 0.5; x0 = Math.min(x0, i); y0 = Math.min(y0, j); x1 = Math.max(x1, i + 1); y1 = Math.max(y1, j + 1); }
  const di = Math.round(mx / cells.length), dj = Math.round(my / cells.length), n = { bx: (x0 - di) * cs, by: (y0 - dj) * cs, bw: (x1 - x0) * cs, bh: (y1 - y0) * cs };
  for (const f of ['im', 'hot']) { const c = gulpMk(n.bw * o.res, n.bh * o.res), q = c.getContext('2d'); q.setTransform(o.res, 0, 0, o.res, -x0 * cs * o.res, -y0 * cs * o.res); q.beginPath(); for (const [i, j] of cells) q.rect(i * cs - 0.05, j * cs - 0.05, cs + 0.1, cs + 0.1); q.clip(); q.drawImage(o[f], o.bx, o.by, o.bw, o.bh); n[f] = c; }
  const ca = Math.cos(o.a), sa = Math.sin(o.a), lx = di * cs, ly = dj * cs, ox = lx * ca - ly * sa, oy = lx * sa + ly * ca, X = S.x + Math.cos(o.th) * o.r + ox, Y = S.y + Math.sin(o.th) * o.r + oy, l = hyp(ox, oy) || 1, k = 16 + Math.random() * 16; // elles s'écartent les unes des autres
  const c0 = Math.cos(o.th), s0 = Math.sin(o.th), vx = o.vr * c0 - o.vt * s0 - o.w * oy + ox / l * k, vy = o.vr * s0 + o.vt * c0 + o.w * ox + oy / l * k, r = hyp(X - S.x, Y - S.y), th = Math.atan2(Y - S.y, X - S.x), c1 = Math.cos(th), s1 = Math.sin(th);
  gulpFly({ ...o, ...n, g: cells.map(([i, j, c]) => [i - di, j - dj, c]), sz: Math.max(n.bw, n.bh) * 0.55, r, th, vr: vx * c1 + vy * s1, vt: -vx * s1 + vy * c1, w: o.w + (Math.random() - 0.5) * 0.9, lcT: o.t + 0.5 + Math.random() * 1.2, ph: Math.random() * 4 | 0 });
}
function gulpEat(o, S, dt) { // vrai s'il n'en reste rien (ou s'il s'est divisé)
  const g = o.g, N = g.length, rnd = Math.random, cs = o.cs, RL = S.r * BH_LENS, c = Math.cos(o.a), s = Math.sin(o.a), ox = Math.cos(o.th) * o.r, oy = Math.sin(o.th) * o.r, X = new Float64Array(N), Y = new Float64Array(N), D0 = new Float64Array(N), at = new Set(), out = new Set(), hot = [], inL = [];
  for (let n = 0; n < N; n++) { const lx = (g[n][0] + 0.5) * cs, ly = (g[n][1] + 0.5) * cs; X[n] = ox + lx * c - ly * s; Y[n] = oy + lx * s + ly * c; D0[n] = hyp(X[n], Y[n]); at.add(g[n][0] * 1000 + g[n][1]); if (D0[n] < RL * 0.92) inL.push(n); }
  for (let n = 0; n < N; n++) { const e = (RL - D0[n]) / (RL - S.r); if (e >= 1) { out.add(n); continue; } const k = g[n][0] * 1000 + g[n][1], ed = !at.has(k + 1000) || !at.has(k - 1000) || !at.has(k + 1) || !at.has(k - 1), v = cruVein(g[n][0], g[n][1], o.id), q = Math.max(0, e);
    const r = (0.05 + 0.3 * q + 2.2 * q * q * q) * (ed ? 1.5 : 0.05) * (0.1 + 3.2 * (1 - v) ** 3) * 0.45; if (ed && (e > 0.2 || o.mag) && rnd() < (o.mag ? 0.8 : 0.3)) hot.push([n, Math.max(e, o.mag ? 0.72 : 0)]); // (magmatique : le bord reste incandescent à mesure qu'il s'effrite)
    if (rnd() < r * dt) out.add(n); }
  if (inL.length > 6 && N >= 34 && o.t >= o.lcT) { o.lcT = o.t + 0.55 + rnd() * 0.9; // une fissure en zigzag, en travers de sa longueur
    if (gulpS.fly.length < (gulpLite() ? 14 : gulpLow() ? 26 : 90)) { let mx = 0, my = 0; for (const q of g) { mx += q[0]; my += q[1]; } mx /= N; my /= N; let xx = 0, yy = 0, xy = 0; for (const q of g) { const a = q[0] - mx, b = q[1] - my; xx += a * a; yy += b * b; xy += a * b; }
      const ax = 0.5 * Math.atan2(2 * xy, xx - yy) + (rnd() - 0.5) * 0.9, ca = Math.cos(ax), sa = Math.sin(ax), wd = Math.sqrt(xx / N + yy / N), u0 = mx * ca + my * sa + (rnd() - 0.5) * wd * 0.8, sd = rnd() * 1000;
      for (let n = 0; n < N; n++) { const u = g[n][0] * ca + g[n][1] * sa, v = -g[n][0] * sa + g[n][1] * ca, b = Math.floor(v / 4), fr = v / 4 - b, z = ((cruHash(b, 0, sd) * (1 - fr) + cruHash(b + 1, 0, sd) * fr) - 0.5) * Math.min(7, wd), q = Math.abs(u - u0 - z); if (q < 0.75) out.add(n); else if (q < 1.9) hot.push([n, 0.6]); } } }
  if (!out.size && !hot.length) return false;
  for (const n of out) gulpDust(o.H, S.x + X[n], S.y + Y[n], S, rnd() < 0.4 ? MOLT[1 + Math.floor(rnd() * 3)] : g[n][2], rnd() < 0.5 ? 2 : 1, { sp: cs, hot: o.mag ? 0.7 : 0.25, v: 26, sz: Math.min(1.1, cs * 0.6) });
  for (const f of ['im', 'hot']) { const q = o[f].getContext('2d'); q.setTransform(o.res, 0, 0, o.res, -o.bx * o.res, -o.by * o.res); for (const [n, e] of hot) if (!out.has(n)) { q.globalCompositeOperation = 'source-atop'; q.fillStyle = `rgba(${MOLT[Math.max(0, Math.min(4, Math.floor((1 - e) * 5 + rnd() - 0.5)))]},0.75)`; q.fillRect(g[n][0] * cs, g[n][1] * cs, cs, cs); } for (const n of out) q.clearRect(g[n][0] * cs - 0.1, g[n][1] * cs - 0.1, cs + 0.2, cs + 0.2); }
  if (!out.size) return false; o.g = g.filter((_, n) => !out.has(n)); const m = new Map(o.g.map(q => [q[0] * 1000 + q[1], q])), parts = [];
  for (const k0 of [...m.keys()]) { if (!m.has(k0)) continue; const l = [], q = [k0]; l.push(m.get(k0)); m.delete(k0); while (q.length) { const k = q.pop(); for (const e of [1000, -1000, 1, -1]) if (m.has(k + e)) { l.push(m.get(k + e)); m.delete(k + e); q.push(k + e); } } parts.push(l); }
  const big = parts.filter(l => l.length >= 5), crumb = l => { for (const [i, j, cc] of l) { const x = (i + 0.5) * cs, y = (j + 0.5) * cs; gulpDust(o.H, S.x + ox + x * c - y * s, S.y + oy + x * s + y * c, S, cc, 1, { sp: cs, hot: o.mag ? 0.7 : 0.3, v: 20, sz: Math.min(1.2, cs * 0.7) }); } };
  if (parts.length === 1 && big.length) return false; for (const l of parts) if (l.length < 5) { crumb(l); if (big.length === 1) { const q = o.im.getContext('2d'), q2 = o.hot.getContext('2d'); for (const [i, j] of l) for (const z of [q, q2]) z.clearRect(i * cs - 0.1, j * cs - 0.1, cs + 0.2, cs + 0.2); } }
  if (big.length === 1) { o.g = big[0]; return false; } for (const l of big) gulpBloc(o, l, S); freeCv(o.im); freeCv(o.hot); return true;
}
function gulpSplit(o, S) { // une plaque se recasse en deux
  const a = Math.random() * Math.PI, nx = Math.cos(a), ny = Math.sin(a), x = S.x + Math.cos(o.th) * o.r, y = S.y + Math.sin(o.th) * o.r;
  for (const sg of [1, -1]) { let P = []; o.poly.forEach((A, k) => { const Z = o.poly[(k + 1) % o.poly.length], fa = (A[0] * nx + A[1] * ny) * sg, fb = (Z[0] * nx + Z[1] * ny) * sg; if (fa >= 0) P.push(A); if ((fa >= 0) !== (fb >= 0)) { const u = fa / (fa - fb); P.push([A[0] + (Z[0] - A[0]) * u + (Math.random() - 0.5), A[1] + (Z[1] - A[1]) * u + (Math.random() - 0.5)]); } });
    if (P.length < 3) continue; let cx = 0, cy = 0; for (const q of P) { cx += q[0]; cy += q[1]; } cx /= P.length; cy /= P.length;
    const n = { poly: P.map(q => [q[0] - cx, q[1] - cy]) }; n.sz = Math.max(...n.poly.map(q => hyp(q[0], q[1]))); gulpBake(n, o.im, o.bx - cx, o.by - cy, o.res, o.k === 'radeau');
    const X = x + (cx * Math.cos(o.a) - cy * Math.sin(o.a)) * o.s, Y = y + (cx * Math.sin(o.a) + cy * Math.cos(o.a)) * o.s; gulpFly({ ...o, ...n, r: hyp(X - S.x, Y - S.y), th: Math.atan2(Y - S.y, X - S.x), w: o.w + sg * (0.8 + Math.random()), f: o.f * (1 + sg * 0.12), cut: o.cut + 1 }); }
  gulpDust(o.H, x, y, S, o.col, gulpLow() ? 3 : 8, { sp: o.sz, hot: 0.6, v: 22 }); freeCv(o.im); freeCv(o.hot);
}
const gulpHoleOf = H => { const i = L.planets.indexOf(H), S = i >= 0 && B[i]; return S && S.bh && !S.gone ? S : null; };
function gulpSwirl(o, S, dt, sg, k = 1) { // la chute en spirale : tours de plus en plus serrés et rapides
  const q = Math.max(1, o.r / S.r), om = 2.5 / Math.pow(q, 1.35) * o.f; o.sp = Math.min(1, (o.sp ?? 1) + dt * 1.6); o.th += sg * om * o.sp * dt; o.r -= (o.r * 0.12 * om + S.r * 0.09) * k * (o.dr || 1) * o.sp * dt; if (o.vt) { o.th += o.vt / Math.max(S.r, o.r) * dt; o.vt *= Math.max(0, 1 - 0.8 * dt); } if (o.vk) { o.r += o.vk * dt; o.vk *= Math.max(0, 1 - 0.9 * dt); }
}
function gulpStep() {
  const D = L && L._dyn; if (!D || gulpS.D !== D || wt < gulpS.t - 0.001) { if (gulpS.m.size || gulpS.fly.length || gulpS.dust.length || gulpS.D !== D) gulpWipe(); gulpS.t = wt; if (!D || !D.bh) return; }
  const dt = Math.min(0.05, Math.max(0, wt - gulpS.t)); gulpS.t = wt; if (!D.bh || !dt) return; const low = gulpLow();
  for (const b of B) if (b.star && !b.bh && !b.gone) { const o = gulpHole(b); if (!o && !gulpS.m.has(L.planets[b.i])) continue; if (o) { const g = gulpGet(b); g.hole = L.planets[o.S.i]; g.last = wt; g.eat = !!o.eat; g.k += (o.k - g.k) * Math.min(1, dt * 3); } }
  for (const [p, g] of gulpS.m) {
    const i = L.planets.indexOf(p), b = i >= 0 ? B[i] : null, S = gulpHoleOf(g.hole);
    if (!S || !b) { if (g.snap) freeCv(g.snap.c); gulpS.m.delete(p); continue; }
    if (b.gone && B[aliasOf(L, i)] !== S) { if (g.snap) freeCv(g.snap.c); gulpS.m.delete(p); continue; } // (coupé en deux ou absorbé par un autre astre : le trou n'y est pour rien)
    if (b.gone) { // avalé : ce qui se voyait encore ne disparaît pas d'un coup, il achève sa spirale
      if (g.liq > 0.05 && g.tip) gulpDust(g.hole, g.body && g.body[0] ? g.body[0][0] : S.x, g.body && g.body[0] ? g.body[0][1] : S.y, S, '255,170,80', Math.round((gulpLite() ? 10 : 60) * g.liq), { hot: 1, v: 30, sp: g.tip[1] * 2 });
      if (g.kind === 'etoile') gulpDust(g.hole, S.x, S.y, S, starRGB(p).map(v => Math.round(v + (255 - v) * 0.5)).join(','), gulpLite() ? 40 : gulpLow() ? 120 : 420, { hot: 1, v: 190, sp: S.r * 2.4, sz: 0.85, own: true, vt: 120 }); // le dernier sursaut // la dernière poche s'évapore
      if (g.snap && !(g.liq > 0.85)) for (const c of g.cells) if (!c.free && c.wx !== undefined && hyp(c.wx - S.x, c.wy - S.y) > S.r) gulpFree(g, c, S);
      if (g.snap) freeCv(g.snap.c); gulpS.flash = { H: g.hole, t: wt, R: Math.min(g.R, S.r * 1.2), c: g.kind === 'etoile' ? starRGB(p).join(',') : '255,190,110' }; gulpS.m.delete(p); continue; }
    if (wt - g.last > 0.25) { g.k *= 1 - dt * 2; if (g.k < 0.02 && !(g.cells && g.cells.some(c => c.free))) { if (g.snap) freeCv(g.snap.c); gulpS.m.delete(p); continue; } }
    g.v = [b.vx - S.vx, b.vy - S.vy]; const lite = gulpLite(), liq = g.liq > 0.75, wl = g.kind === 'etoile' ? 0 : Math.min(1, g.liq || 0), sg = gulpSense(S), dx = S.x - b.x, dy = S.y - b.y, d = hyp(dx, dy) || 1, a = Math.atan2(dy, dx), mag = g.kind === 'magma' || wl > 0, star = g.kind === 'etoile', eat = star ? g.eat : !!g.on && !g.anc;
    if (g.cells && !liq && g.snap) { g.rel -= dt; for (const c of g.cells) if (!c.free && c.wx !== undefined && hyp(c.wx - S.x, c.wy - S.y) < S.r) { c.free = true; gulpDust(g.hole, S.x + (c.wx - S.x || 1) / (hyp(c.wx - S.x, c.wy - S.y) || 1) * S.r * 1.1, S.y + (c.wy - S.y) / (hyp(c.wx - S.x, c.wy - S.y) || 1) * S.r * 1.1, S, '255,225,160', lite ? 2 : 10, { hot: 1, v: 40, sp: c.sz }); } // entré dans le trou : avalé, sans morceau
      if (g.rel <= 0 && !(g.liq > 0 && g.kind === 'magma')) { let n = null, m = 1e9; for (const c of g.cells) if (!c.free && c.wx !== undefined) { const v = (surfR(b, c.lx, c.ly) - hyp(c.lx, c.ly)) / c.sz; if (v < 0.12 && v < m) { m = v; n = c; } } // le plus entamé casse et s'en va, un à la fois
        if (n) { g.rel = D.eat && D.eat[i] ? lite ? 0.12 : 0.045 : lite ? 0.25 : 0.1; gulpFree(g, n, S); if (!(g.liq > 0)) gulpCarve(b, n); /* (en fusion : la croûte part, la lave reste) */ } } }
    if (!liq && !lite && g.cells && g.k > 0.02) { g.chip -= dt * g.k; if (g.chip <= 0) { g.chip = 0.25 + Math.random() * 0.4; // (de plus en plus souvent en approchant)
        // au bord : de petits éclats de roche se décollent de la surface
        const aa = a + (Math.random() - 0.5) * 1.3, q = surfR(b, Math.cos(aa), Math.sin(aa)) * 0.98, x = b.x + Math.cos(aa) * q, y = b.y + Math.sin(aa) * q, s0 = Math.min(6, 2 + g.R * 0.05 * Math.random()), n = 7, P = []; for (let k = 0; k < n; k++) { const z = k / n * Math.PI * 2, u = s0 * (0.6 + 0.6 * Math.random()); P.push([Math.cos(z) * u, Math.sin(z) * u]); }
        const c = { poly: P, sz: s0 * 1.2 }, t = gulpMk(4, 4), q2 = t.getContext('2d'); q2.fillStyle = `rgb(${texPixel(b.i, Math.cos(aa) * q * 0.94, Math.sin(aa) * q * 0.94) || g.col})`; q2.fillRect(0, 0, 4, 4); const res = Math.min(4, scale * dpr); { const big = gulpMk(s0 * 3 * res, s0 * 3 * res), bg = big.getContext('2d'); bg.fillStyle = q2.fillStyle; bg.fillRect(0, 0, big.width, big.height); gulpBake(c, big, -s0 * 1.5, -s0 * 1.5, res); freeCv(big); }
        gulpFly({ H: g.hole, k: 'plaque', ...c, r: hyp(x - S.x, y - S.y), th: Math.atan2(y - S.y, x - S.x), a: Math.random() * 6, w: (Math.random() - 0.5) * 4, sp: 0, f: 0.9 + Math.random() * 0.4, t: 0, col: g.col, s: 1, cut: 2, res }); gulpDust(g.hole, x, y, S, g.col, 4, { sp: 5, v: 14 }); } }
    if (wl > 0.05 && g.tip) { // bulle : tout part en pixels, du bout de sa pointe et de toute sa surface
      const m = g.tip[1], Q = g.body || [], E = g.end, u = (D.eat && D.eat[i] ? 1.1 : 0.15 + g.k * 0.7) * wl, pick = () => ['255,210,120', '255,170,80', '255,130,50', '235,95,35'][Math.random() * 4 | 0], cnt = v => Math.floor(v * dt + Math.random());
      if (E) gulpDust(g.hole, E[0], E[1], S, pick(), cnt((lite ? 7 : 55) * u), { hot: 0.9, v: 8, sp: Math.max(2, m * 0.12), sz: 0.9 }); // le filet qui coule de sa pointe
      if (Q.length) for (let q = cnt((lite ? 5 : 80) * u); q > 0; q--) { const n0 = Math.random() * (Q.length - 1), A = Q[n0 | 0], Z = Q[Math.min(Q.length - 1, (n0 | 0) + 1)], f = n0 % 1, P = A.map((v, w) => v + (Z[w] - v) * f), z = Math.random() < 0.5 ? 1 : -1; gulpDust(g.hole, P[0] + P[2] * z, P[1] + P[3] * z, S, pick(), 1, { hot: 0.75, v: 34, sp: 2, sz: 0.65 }); } // l'évaporation, sur toute sa longueur
      g.dr = g.dr || { t: wt, d: 0.8 }; if (wt - g.dr.t >= g.dr.d) { if (m > 4 && wl > 0.6 && E) gulpDust(g.hole, E[0], E[1], S, '255,190,95', lite ? 7 : Math.round(16 + m * 0.5), { hot: 1, v: 0, ft: 0.02, sp: Math.max(3, m * 0.3), sz: 1.15 }); g.dr = { t: wt, d: (0.9 + Math.random() * 1.3) * (lite ? 2 : 1) }; } } // la goutte se détache : une petite boule de pixels, que la spirale étire
    if (star || mag && wl < 0.95) { // plasma d'une étoile, lave d'une planète : un flot de pixels, en plusieurs filets qui s'enroulent
      const c0 = star ? liveRGB(i) : null, w = star ? c0.map(v => Math.round(v + (255 - v) * 0.55)).join(',') : '255,225,140', cs = star ? [c0.join(','), c0.join(','), w, '255,255,255'] : ['255,170,80', '255,130,50', '235,95,35', w], ea = !!(D.eat && D.eat[i]), u = (ea ? 1 : 0.25 + g.k * 0.7) * (1 - wl), cnt = v => Math.floor(v * dt + Math.random()), ns = star ? 7 : 3;
      for (let q = cnt((star ? (lite ? 26 : low ? 120 : 260) * (ea ? 2.4 : 1) : lite ? 6 : low ? 30 : 75) * u); q > 0; q--) { const z = Math.random() * ns | 0, aa = a + sg * 0.3 - sg * (z + 0.5) / ns * (star ? 0.9 : 1.3) + 0.1 * Math.sin(wt * 0.9 + z * 2), R = star ? gulpR(g, b, aa) * 0.97 : surfR(b, Math.cos(aa), Math.sin(aa)) * 0.96;
        gulpDust(g.hole, b.x + Math.cos(aa) * R, b.y + Math.sin(aa) * R, S, cs[Math.random() * 4 | 0], 1, { hot: 1, v: 5, ft: 0.05, sp: 1.5 + b.r * 0.05, sz: star ? 0.8 : 0.95, own: star }); }
      if (star) { // sa surface s'arrache de partout ; aspirée, elle explose en gerbes à répétition
        for (let q = cnt((lite ? 6 : low ? 40 : 90) * (ea ? 3 : 1) * u); q > 0; q--) { const aa = Math.random() * 6.283, R = gulpR(g, b, aa); gulpDust(g.hole, b.x + Math.cos(aa) * R, b.y + Math.sin(aa) * R, S, cs[q & 3], 1, { hot: 0.8, v: ea ? 90 : 40, sp: 3, sz: 0.65, own: true, vt: ea ? 60 : 0 }); }
        if (ea) { const X = S.x - dx / d * S.r * 1.15, Y = S.y - dy / d * S.r * 1.15; for (let q = cnt(lite ? 14 : low ? 70 : 260); q > 0; q--) gulpDust(g.hole, X, Y, S, cs[Math.random() * 4 | 0], 1, { hot: 1, v: 150, sp: S.r * 0.8, sz: 0.75, own: true, vt: 170 }); } // là où elle touche le trou : la matière gicle des deux côtés
        g.flr = (g.flr ?? 0.3) - dt; if (g.flr <= 0 && u > 0.3) { g.flr = ea ? 0.1 + Math.random() * 0.22 : 0.45 + Math.random() * 0.6; if (lite) g.flr *= 2.5; const aa = a + (Math.random() - 0.5) * (ea ? 5 : 2.4), R = gulpR(g, b, aa); gulpDust(g.hole, b.x + Math.cos(aa) * R, b.y + Math.sin(aa) * R, S, w, lite ? 7 : low ? 20 : ea ? 60 : 30, { hot: 1, v: ea ? 130 : 70, sp: b.r * 0.22, sz: 0.8, own: true, vt: ea ? 90 : 0 }); } // éruptions
        if (ea && !g.boom) { g.boom = true; gulpDust(g.hole, S.x - dx / d * S.r * 1.2, S.y - dy / d * S.r * 1.2, S, w, lite ? 30 : low ? 80 : 260, { hot: 1, v: 200, sp: S.r, sz: 0.85, own: true, vt: 220 }); } } // le premier contact
    }
  }
  const fly = gulpS.fly; gulpS.fly = [];
  for (const o of fly) { const S = gulpHoleOf(o.H); if (!S) { freeCv(o.im); freeCv(o.hot); continue; }
    o.t += dt; if (o.t < 0) { o.th += gulpSense(S) * 0.25 * dt; gulpFly(o); continue; } if (o.g) { gulpPull(o, S, dt); o.a += o.w * dt; o.ph = (o.ph + 1) % 4; o.ac = (o.ac || 0) + dt; if (!o.ph) { const z = o.ac; o.ac = 0; if (gulpEat(o, S, z)) continue; } if (o.r < S.r * 0.9) { freeCv(o.im); freeCv(o.hot); continue; } gulpFly(o); continue; }
    gulpSwirl(o, S, dt, gulpSense(S)); o.a += o.w * dt; const q = o.r / S.r;
    if (q < 1.0) { gulpDust(o.H, S.x + Math.cos(o.th) * S.r * 1.12, S.y + Math.sin(o.th) * S.r * 1.12, S, '255,225,160', o.k === 'goutte' ? 1 : low ? 3 : 7, { hot: 1, len: 1, v: 40, sp: o.sz }); freeCv(o.im); freeCv(o.hot); continue; }
    if (o.k !== 'goutte' && Math.random() < dt * 9 * Math.min(1, 2.2 / q)) gulpDust(o.H, S.x + Math.cos(o.th) * o.r, S.y + Math.sin(o.th) * o.r, S, o.k === 'radeau' ? '255,150,60' : o.col, 1, { sp: o.sz * 1.5, hot: o.k === 'radeau' ? 0.8 : 0.2, v: 12 });
    if (!gulpLite() && o.cut < 2 && o.sz > 5 && o.t > 0.25 && Math.random() < dt * (q < 2.4 ? 2.4 : q < 3.4 ? 0.6 : 0.15)) { gulpSplit(o, S); continue; }
    gulpFly(o); }
  gulpS.dust = gulpS.dust.filter(o => { const S = gulpHoleOf(o.H); if (!S) return false; o.t += dt; o.r += o.vr * dt; o.vr *= 1 - 1.5 * dt; gulpSwirl(o, S, dt, gulpSense(S), 1.25); return o.r > S.r && o.t < 14; });
}
function gulpDraw() { // au-dessus des astres ; rien ne se dessine dans le disque noir
  if (!L || !B) return; gulpStep(); const Z = gulpS, tt = wt; if (!Z.m.size && !Z.fly.length && !Z.dust.length && !Z.flash) return;
  ctx.save(); ctx.beginPath(); if (eliteMode && elVA) { const V = elVb(); ctx.rect(V[0] - 50, V[1] - 50, V[2] - V[0] + 100, V[3] - V[1] + 100); } else ctx.rect(-ox / scale - 50, -oy / scale - 50, W / scale + 100, H / scale + 100); /* (l'écran : en mode infini, l'altitude dépasse le million) */ for (const S of B) if (S && S.bh && !S.gone) { ctx.moveTo(S.x + S.r, S.y); ctx.arc(S.x, S.y, S.r, 0, Math.PI * 2); } ctx.clip('evenodd');
  for (const o of Z.fly) gulpPiece(o);
  const cold = new Map(), hot = new Map(); for (const o of Z.dust) { const S = gulpHoleOf(o.H); if (!S) continue; const h = Math.min(1, o.hot * (1 - o.t * 0.12) + Math.max(0, 1.6 - 0.55 * o.r / S.r)), x = S.x + Math.cos(o.th) * o.r, y = S.y + Math.sin(o.th) * o.r, m = h > 0.35 ? hot : cold, c = h > 0.35 ? (o.len || o.own ? o.c : h > 0.85 ? '255,228,150' : h > 0.6 ? '255,160,60' : '225,85,30') : o.c; let q = m.get(c); if (!q) m.set(c, q = []); q.push(x, y, o.sz, o.th, o.len ? 1 : 0, S.r / o.r, gulpSense(S)); }
  const put = (m, al) => m.forEach((q, c) => { ctx.fillStyle = ctx.strokeStyle = `rgba(${c},${al})`; ctx.beginPath(); for (let k = 0; k < q.length; k += 7) { const r = q[k + 2] / Math.min(1, scale * 1.4); if (!q[k + 4]) { if (r * scale < 0.95) ctx.rect(q[k] - r, q[k + 1] - r, r * 2, r * 2); else { ctx.moveTo(q[k] + r, q[k + 1]); ctx.arc(q[k], q[k + 1], r, 0, 7); } } } ctx.fill();
    ctx.beginPath(); for (let k = 0; k < q.length; k += 7) if (q[k + 4]) { const l = 3 + 9 * q[k + 5]; ctx.moveTo(q[k], q[k + 1]); ctx.lineTo(q[k] + Math.sin(q[k + 3]) * l * q[k + 6], q[k + 1] - Math.cos(q[k + 3]) * l * q[k + 6]); } ctx.lineWidth = 1.2 / scale; ctx.stroke(); });
  put(cold, 0.95); ctx.globalCompositeOperation = 'lighter'; put(hot, 0.85);
  ctx.globalCompositeOperation = 'source-over'; { const an = L._dyn.eat || {}, seen = new Set(); for (const k in an) { const b = B[k], S = b && !b.gone && B[aliasOf(L, an[k].s)]; if (S && S.bh && !S.gone && !seen.has(S.i) && hyp(b.x - S.x, b.y - S.y) < S.r + b.r * 1.3) { seen.add(S.i); ctx.restore(); ctx.save(); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(S.x, S.y, S.r, 0, Math.PI * 2); ctx.fill(); // (sans redessiner son halo : il ne s'illumine pas d'un coup)
    ctx.strokeStyle = 'rgba(255,215,160,0.8)'; ctx.lineWidth = S.r * 0.14; ctx.beginPath(); ctx.arc(S.x, S.y, S.r * 1.1, 0, Math.PI * 2); ctx.stroke(); ctx.strokeStyle = 'rgba(255,250,235,0.9)'; ctx.lineWidth = Math.max(S.r * 0.04, 1 / scale); ctx.beginPath(); ctx.arc(S.x, S.y, S.r * 1.04, 0, Math.PI * 2); ctx.stroke(); } } } // un astre à cheval sur le trou : le disque noir passe devant
  ctx.globalCompositeOperation = 'lighter'; const f = Z.flash; if (f) { const u = (tt - f.t) / 0.9, S = gulpHoleOf(f.H); if (u >= 1 || u < 0 || !S) Z.flash = null; else { ctx.strokeStyle = `rgba(${f.c},${0.3 * Math.min(1, u * 8) * (1 - u) ** 2})`; ctx.lineWidth = f.R * 0.12 * (1 - u) + 0.5; ctx.beginPath(); ctx.arc(S.x, S.y, S.r * 1.12 + f.R * 0.6 * u, 0, 7); ctx.stroke(); /* (une fine onde, à la mesure de l'astre avalé) */ } }
  ctx.restore();
}
function gulpPiece(o) {
  const S = gulpHoleOf(o.H); if (!S) return; const x = S.x + Math.cos(o.th) * o.r, y = S.y + Math.sin(o.th) * o.r, q = o.r / S.r, n = Math.max(0, Math.min(1, (2.6 - q) / 1.6)), sg = gulpSense(S), ax = o.th + sg * (Math.PI / 2 + 0.18), st = 1 + 1.5 * n * n, th = 1 - 0.55 * n * n;
  const rad = o.k === 'radeau'; let hot = rad ? Math.min(1, 0.35 + n * 0.9 + o.t * 0.15) : Math.min(1, n * n * 1.1 + Math.max(0.12, 0.55 - o.t * 0.12)), s = o.s * (1 - 0.35 * n) * (rad ? Math.max(0.35, 1 - o.t * 0.12) : 1);
  if (o.melt) { hot = Math.min(1, Math.max(hot, o.melt * 0.8 + o.t * 0.09)); s *= Math.max(0.35, 1 - o.t * 0.05 * (1 + 2 * o.melt)); } // croûte d'une planète magmatique : elle rougit et fond en chemin
  if (hot > 0.15 && !gulpLite()) { ctx.globalCompositeOperation = 'lighter'; const R = o.sz * s * 1.9, g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(255,120,35,${0.3 * hot})`); g.addColorStop(1, 'rgba(255,80,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
  if (o.g) { gulpBlit(o, x, y, o.a, 1, 1, Math.min(0.85, o.mag ? 0.25 + o.t * 0.1 + n * 0.4 : n * 0.5)); return; }
  gulpBlit(o, x, y, o.a, s * st, s * th, hot, 1, ax);
}
