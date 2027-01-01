// ===== « Élite » : statistiques et trophées du joueur =====
// Pendant la bataille, chaque fait de jeu du joueur est compté dans elA.z (elZ). À la fin de sa partie (elZEnd), ce décompte rejoint ses
// statistiques, gardées sur l'appareil, et les trophées gagnés sont annoncés. En ligne, l'hôte compte pour l'invité et lui envoie le décompte.
// Une clé qui commence par ^ garde le plus grand, par = la dernière valeur ; les autres s'additionnent
const EL_SK = 'orbite-elite-stats';
const elSNew = () => ({ v: 1, d0: 0, n: 0, w: 0, p3: 0, q: 0, s: 0, bs: 0, sec: 0, bt: 0, fw: 0, pts: 0, top: 0, sv: 0, t: {}, b: {}, sh: {}, ar: {}, wp: {}, df: {}, on: [0, 0], mo: {}, by: {}, fo: [], tr: {} });
function elSNorm(o) { // remet d'aplomb ce qui est lu (appareil ou message de sauvegarde) : rien que des nombres
  const S = elSNew(); if (!o || typeof o !== 'object') return S; const n = v => { v = +v; return Number.isFinite(v) && v > 0 ? Math.min(v, 1e13) : 0; };
  const map = (a, f) => { const r = {}; if (a && typeof a === 'object') for (const k of Object.keys(a).slice(0, 200)) if (/^[\^\wéè ]{1,14}$/.test(k) && k !== '__proto__') r[k] = f(a[k]); return r; }, arr = l => v => Array.from({ length: l }, (_, i) => n(Array.isArray(v) ? v[i] : 0));
  for (const k in S) { const d = S[k]; if (k === 'v') continue; if (typeof d === 'number') S[k] = n(o[k]); }
  for (const k of ['t', 'b', 'mo', 'by', 'tr']) S[k] = map(o[k], n); for (const k of ['sh', 'ar', 'wp']) S[k] = map(o[k], arr(4)); S.df = map(o.df, arr(2)); for (const k in S.tr) if (S.tr[k] < 1e6) S.tr[k] *= 864e5; /* (message : dates au jour près) */ S.on = arr(2)(o.on); S.fo = (Array.isArray(o.fo) ? o.fo : []).slice(0, 20).map(arr(2)).filter(q => q[0] > 0); return S;
}
let elS = elSNorm(elJ(EL_SK));
const elSSave = () => elJ(EL_SK, elS);
const elSPack = () => { const r = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v)])); return { ...elS, sec: Math.round(elS.sec), bt: Math.round(elS.bt), fw: Math.round(elS.fw), sv: +elS.sv.toFixed(1), t: r(elS.t), b: elS.b.k ? { k: elS.b.k } : {}, tr: Object.fromEntries(Object.entries(elS.tr).map(([k, v]) => [k, Math.round(v / 864e5)])) }; }; // en plus court, pour le message de sauvegarde
function elSMerge(o) { const q = elSNorm(o); if (!q.n) return; const a = elS, r = q.n > a.n ? q : a; r.tr = { ...q.tr, ...a.tr }; elS = r; elSSave(); } // message de sauvegarde : la carrière la plus longue, et les trophées des deux
function elSClear() { // efface la progression « Élite » (le croiseur, le pseudo et les réglages restent)
  elS = elSNew(); elBest = 0; elLast = []; elTop = null; for (const k of [EL_SK, 'orbite-elite-score', 'orbite-elite-parties', 'orbite-elite-meilleure']) try { localStorage.removeItem(k); } catch (e) {}
}

// ----- le décompte -----
const elZIn = (o, k, n) => { if (k[0] === '=') o[k] = n; else o[k] = k[0] === '^' ? Math.max(o[k] || 0, n) : (o[k] || 0) + n; };
function elZ(s, k, n = 1) { const A = elA; if (!A || !s || !k) return; if (s.me) { if (!A.end) elZIn(A.z || (A.z = {}), k, n); } else if (s.np && s.np.h) elZIn(s.np.h.z || (s.np.h.z = {}), k, n); }
const EL_ZT = { 'Tir esquivé': 'es', 'Frôlement': 'fA', 'Étoile frôlée': 'fE', 'Trou noir frôlé': 'fT', 'Lune détruite': 'cL', 'Planète détruite': 'cP', 'Touché par un débris': 'dT' };
const EL_ZA = { laser: 'kL', boule: 'kB', ' au bouclier': 'kS', ' par un débris': 'kD', salve: 'kV', torpille: 'kT', mine: 'kM', harpon: 'kA' }, EL_ZM = { laser: 'laser', boule: 'boule', salve: 'salve', torpille: 'torpille', mine: 'mine', harpon: 'harpon', ' au bouclier': 'bouclier', ' par un débris': 'débris', choc: 'collision', 'trou noir': 'trou noir', 'étoile': 'étoile', astre: 'planète' };
function elZKill(by, s, how) { elZ(by, 'k'); elZ(by, EL_ZA[how]); elZ(by, s.hu ? 'kH' : 'n' + s.lv); elZ(by, 'm' + s.c.m); if (s.hkB && s.hkB.el === by && how !== 'harpon') elZ(by, 'kP'); }
function elZHit(l, k = 'hL', o = null, w = false) { // un tir (laser ou boule) touche : un croiseur (o), ou le bouclier de l'un d'eux
  const s = l.el; if (!s) return; if (!l.zh && !l.orb) { l.zh = 1; elZ(s, k); if (k === 'hL') { s.zq = (s.zq || 0) + 1; elZ(s, '^sq', s.zq); } }
  if (o) { (l.zo = l.zo || new Set()).add(o); elZ(s, k === 'hL' ? '^oL' : '^oB', l.zo.size); if (k === 'hL' && !w) /* (w : seulement blessé) */ elZ(s, '^far', hyp(o.x - l.x0, o.y - l.y0)); }
}
function elZDead(s) { if (!EL_ZM[s.mort]) return; elZ(s, '=mo', EL_ZM[s.mort]); if (s.by) elZ(s, '=by', s.by.c.m + 1); }
function elZTick() { // à chaque pas : la route parcourue, la vitesse, Gamma
  const A = elA, s = A && A.me; if (!s || A.end || s.c.dead || wt < A.go) return; const v = hyp(s.c.dvx, s.c.dvy); elZ(s, 'd', v * DT); elZ(s, '^v', v); if (s.gmU) elZ(s, 'gm', DT); if (s.z === 15) elZ(s, 'zd', DT);
}
function elZQuit() { // il part (ou recommence) en pleine bataille : un abandon, la série s'arrête là
  const A = elA; if (!A || A.tr || A.end || A.zq || wt < A.go) return; A.zq = true; elS.q++; elS.s = 0; elSSave();
}
function elZEnd(won, rank) {
  const A = elA, me = A.me, c = me.c, z = A.z || {}, S = elS, N = A.ships.length, dur = Math.max(0, (c.dead && me.deadT !== undefined ? me.deadT : wt) - A.go), sc = Math.round(A.score), m = c.m;
  if (!S.d0) S.d0 = Date.now(); S.n++; S.w += +won; S.p3 += +(rank <= 3 && N > 3); S.s = won ? S.s + 1 : 0; S.bs = Math.max(S.bs, S.s); S.sec += dur; S.bt = Math.max(S.bt, dur); if (won) S.fw = S.fw ? Math.min(S.fw, dur) : dur; S.pts += sc; S.top = Math.max(S.top, sc); S.sv += N > 1 ? (N - rank) / (N - 1) : 0;
  for (const k in z) { if (k[0] === '=') continue; const v = Math.round(z[k] * 100) / 100; elZIn(S.t, k, v); if (k[0] !== '^' && k[0] !== 'm') S.b[k] = Math.max(S.b[k] || 0, v); S.t[k] = Math.round(S.t[k] * 100) / 100; }
  for (const [o, k] of [[S.sh, m], [S.ar, A.ar]]) { const q = o[k] || (o[k] = [0, 0, 0, 0]); q[0]++; q[1] += +won; q[2] += z.k || 0; q[3] = Math.max(q[3], sc); }
  for (const w of me.arm) { const q = S.wp[w] || (S.wp[w] = [0, 0, 0, 0]); q[0]++; q[1] += +won; } // par arme : batailles, victoires
  if (A.on) { S.on[0]++; S.on[1] += +won; } if (A.df !== undefined) { const q = S.df[A.df] || (S.df[A.df] = [0, 0]); q[0]++; q[1] += +won; }
  if (!won) { const mo = z['=mo'] || EL_ZM[me.mort]; if (mo) S.mo[mo] = (S.mo[mo] || 0) + 1; const by = z['=by']; if (by) S.by[by - 1] = (S.by[by - 1] || 0) + 1; }
  S.fo = [[rank, N], ...S.fo].slice(0, 20);
  const i = { won, rank, N, z, sc, dur, hull: c.cells.length / (c.n0 || 1), zp: [1, 2, 4, 8].filter(b => me.z & b).length, zf: !!(me.z & 1), al: !!A.al, arm: me.arm, on: !!A.on, df: A.df }, neu = []; for (let k = 0; k < 2; k++) for (const t of EL_TR) { if (S.tr[t.id]) continue; if (t.z ? t.z(i) : t.v(S) >= t.m) { S.tr[t.id] = Date.now(); neu.push(t); } } // (deux passages : le dernier trophée attend tous les autres)
  elSSave(); if (neu.length) elTrSay(neu);
}

// ----- les trophées : v, m : ce qui est compté et combien il en faut ; z : à réussir dans une seule bataille ; r : bronze, argent, or, légende -----
const EL_RG = [['Bronze', '#e0a070', '#8a4b22'], ['Argent', '#eef3fa', '#7d8898'], ['Or', '#ffe08a', '#b07a10'], ['Légende', '#c9b2ff', '#ff5f6d']], EL_CAT = ['Attaque', 'Arsenal', 'Défense', 'Pilotage', 'Victoires', 'Arènes', 'Flotte et carrière'];
const elTot = (...k) => S => k.reduce((a, q) => a + (S.t[q] || 0), 0), elWon = k => S => S.ar[k] ? S.ar[k][1] : 0;
const EL_TR = [
  // Attaque
  { id: 'k1', c: 0, r: 0, g: 'epee', n: 'Baptême du feu', d: 'Détruire un premier croiseur', v: elTot('k'), m: 1 },
  { id: 'k100', c: 0, r: 1, g: 'epee', n: 'Moisson d’Arès', d: 'Détruire 100 croiseurs', v: elTot('k'), m: 100 },
  { id: 'k500', c: 0, r: 2, g: 'epee', n: 'Crépuscule des dieux', d: 'Détruire 500 croiseurs', v: elTot('k'), m: 500 },
  { id: 'e1', c: 0, r: 0, g: 'double', n: 'Castor et Pollux', d: 'Réussir un « Doublé »', v: elTot('e1'), m: 1 },
  { id: 'e2', c: 0, r: 1, g: 'flamme', n: 'Fureur du berserker', d: 'Réussir un « Rampage »', v: elTot('e2'), m: 1 },
  { id: 'e3', c: 0, r: 2, g: 'couronne', n: 'Seigneur de guerre', d: 'Réussir une « Domination »', v: elTot('e3'), m: 1 },
  { id: 'k8', c: 0, r: 3, g: 'crane', n: 'Main du Destin', d: 'Détruire 8 croiseurs dans une seule bataille', z: i => i.z.k >= 8 },
  // Arsenal
  { id: 'l50', c: 1, r: 1, g: 'laser', n: 'Rayon de Râ', d: 'Détruire 30 croiseurs au laser', v: elTot('kL'), m: 30 },
  { id: 'b50', c: 1, r: 1, g: 'boule', n: 'Char du Soleil', d: 'Détruire 30 croiseurs à la boule', v: elTot('kB'), m: 30 },
  { id: 'oL', c: 1, r: 2, g: 'laser', n: 'La lance d’Odin', d: 'Transpercer deux croiseurs d’un seul laser', v: elTot('^oL'), m: 2 },
  { id: 'oB', c: 1, r: 2, g: 'boule', n: 'La faux de Cronos', d: 'Trancher deux croiseurs avec la même boule', v: elTot('^oB'), m: 2 },
  { id: 'sq', c: 1, r: 2, g: 'cible', n: 'L’arc d’Artémis', d: 'Toucher avec 4 lasers d’affilée dans une bataille', v: elTot('^sq'), m: 4 },
  { id: 'far', c: 1, r: 1, g: 'oeil', n: 'L’œil d’Horus', d: 'Détruire un croiseur au laser à plus de 1 200 m', v: elTot('^far'), m: 1200 },
  { id: 's1', c: 1, r: 0, g: 'belier', n: 'Bélier de Troie', d: 'Détruire un croiseur en le percutant bouclier levé', v: elTot('kS'), m: 1 },
  { id: 'd1', c: 1, r: 1, g: 'roc', n: 'Lanceur de montagnes', d: 'Détruire un croiseur avec un morceau de planète', v: elTot('kD'), m: 1 },
  // Défense
  { id: 'es25', c: 2, r: 0, g: 'aile', n: 'Insaisissable', d: 'Esquiver 25 tirs', v: elTot('es'), m: 25 },
  { id: 'es200', c: 2, r: 2, g: 'aile', n: 'Les ailes d’Hermès', d: 'Esquiver 200 tirs', v: elTot('es'), m: 200 },
  { id: 'st1', c: 2, r: 0, g: 'bouclier', n: 'L’égide d’Athéna', d: 'Arrêter un tir avec le bouclier 4D', v: elTot('sT'), m: 1 },
  { id: 'st25', c: 2, r: 2, g: 'bouclier', n: 'Rempart d’Asgard', d: 'Arrêter 25 tirs avec le bouclier 4D', v: elTot('sT'), m: 25 },
  { id: 'nob', c: 2, r: 1, g: 'coque', n: 'Sans armure', d: 'Gagner sans que le bouclier ait servi', z: i => i.won && !i.z.sT && !i.z.sA && !i.z.sC && !i.z.kS },
  { id: 'mir', c: 2, r: 2, g: 'eclat', n: 'Revenu des Enfers', d: 'Gagner avec une coque entamée', z: i => i.won && i.hull < 1 },
  // Pilotage
  { id: 'fA', c: 3, r: 0, g: 'planete', n: 'Au ras des mondes', d: 'Frôler 50 planètes ou lunes', v: elTot('fA'), m: 50 },
  { id: 'fE', c: 3, r: 1, g: 'soleil', n: 'Icare', d: 'Frôler 15 étoiles', v: elTot('fE'), m: 15 },
  { id: 'fT1', c: 3, r: 1, g: 'trou', n: 'Horizon des événements', d: 'Frôler un trou noir et en revenir', v: elTot('fT'), m: 1 },
  { id: 'gm', c: 3, r: 1, g: 'flamme', n: 'Feu de Prométhée', d: 'Voler 3 minutes sous poussée Gamma', v: elTot('gm'), m: 180, f: v => elDur(v) },
  { id: 'od', c: 3, r: 2, g: 'route', n: 'L’Odyssée', d: 'Parcourir 300 km dans les arènes', v: S => (S.t.d || 0) / 1000, m: 300, f: v => `${Math.floor(v)} km` },
  { id: 'cp', c: 3, r: 1, g: 'fendue', n: 'Briseur de mondes', d: 'Détruire 50 planètes ou lunes', v: elTot('cP', 'cL'), m: 50 },
  // Victoires
  { id: 'w1', c: 4, r: 0, g: 'laurier', n: 'Premiers lauriers', d: 'Remporter une arène', v: S => S.w, m: 1 },
  { id: 'w10', c: 4, r: 1, g: 'laurier', n: 'Gladiateur', d: 'Remporter 10 arènes', v: S => S.w, m: 10 },
  { id: 'w50', c: 4, r: 2, g: 'laurier', n: 'Conquérant', d: 'Remporter 50 arènes', v: S => S.w, m: 50 },
  { id: 'w200', c: 4, r: 3, g: 'laurier', n: 'Légende vivante', d: 'Remporter 200 arènes', v: S => S.w, m: 200 },
  { id: 'r3', c: 4, r: 1, g: 'eclair', n: 'Souffle de Zeus', d: 'Gagner 3 batailles d’affilée', v: S => S.bs, m: 3 },
  { id: 'r7', c: 4, r: 3, g: 'eclair', n: 'Demi-dieu', d: 'Gagner 7 batailles d’affilée', v: S => S.bs, m: 7 },
  { id: 'all', c: 4, r: 2, g: 'couronne', n: 'Seul contre tous', d: 'Gagner une bataille à 11 joueurs', z: i => i.won && i.N >= 11 },
  { id: 'dif', c: 4, r: 2, g: 'crane', n: 'Dompteur de titans', d: 'Gagner en difficulté « Très complexe »', z: i => i.won && i.df === 2 },
  { id: 'fast', c: 4, r: 1, g: 'sablier', n: 'Guerre éclair', d: 'Gagner en moins d’une minute', z: i => i.won && i.dur < 60 },
  { id: 'pax', c: 4, r: 2, g: 'aile', n: 'La paix d’Osiris', d: 'Gagner sans avoir tiré une seule fois', z: i => i.won && !ARM_S.some(k => i.z[k]) },
  { id: 'net', c: 4, r: 1, g: 'double', n: 'Duel d’honneur', d: 'Remporter une arène en ligne', v: S => S.on[1], m: 1 },
  // Arènes
  ...['Roi de Midgard', 'Œil pour œil', 'Élu du Valhalla', 'Prêtre de Râ', 'Le fil d’Ariane', 'Survivant du Ragnarök', 'Charmeur de serpent', 'Gardien du Bifröst', 'Entre les loups', 'Le marteau de Thor'].map((n, k) => ({ id: 'a' + k, c: 5, r: [2, 4, 6].includes(k) ? 0 : 1, ar: k, n, d: `Gagner dans l’arène ${EL_AR[k].nom}`, v: elWon(k), m: 1 })),
  { id: 'pan', c: 5, r: 3, g: 'temple', n: 'Panthéon', d: 'Gagner au moins une fois dans chacune des dix arènes', v: S => EL_AR.filter((_, k) => elWon(k)(S)).length, m: EL_AR.length },
  // Flotte et carrière
  { id: 'v10', c: 6, r: 0, g: 'croiseur', n: 'Capitaine curieux', d: 'Combattre avec 10 croiseurs différents', v: S => Object.keys(S.sh).length, m: 10 },
  { id: 'vw', c: 6, r: 2, g: 'croiseur', n: 'Amiral de la flotte', d: 'Gagner avec 10 croiseurs différents', v: S => Object.values(S.sh).filter(q => q[1]).length, m: 10 },
  { id: 'al', c: 6, r: 1, g: 'de', n: 'Le choix des Moires', d: 'Gagner avec un croiseur « Aléatoire »', z: i => i.won && i.al },
  { id: 'p10', c: 6, r: 1, g: 'etoile', n: 'Offrande aux dieux', d: 'Marquer 10 000 points en une bataille', v: S => S.top, m: 10000 },
  { id: 'n100', c: 6, r: 2, g: 'sablier', n: 'Vétéran', d: 'Livrer 100 batailles', v: S => S.n, m: 100 },
];
EL_TR.push({ id: 'oly', c: 6, r: 3, g: 'temple', n: 'Olympien', d: 'Débloquer tous les autres trophées', v: S => EL_TR.filter(t => t.id !== 'oly' && S.tr[t.id]).length, m: EL_TR.length });
EL_TR.push(...[ // dégâts par zones
  { id: 'zA1', c: 0, r: 0, g: 'eclat', n: 'Le talon d’Achille', d: 'Détruire une première zone d’un adversaire', v: elTot('zA'), m: 1 },
  { id: 'zA50', c: 0, r: 1, g: 'eclat', n: 'Morsure de Fenrir', d: 'Détruire 50 zones', v: elTot('zA'), m: 50 },
  { id: 'zA300', c: 0, r: 2, g: 'eclat', n: 'Colère de Sekhmet', d: 'Détruire 300 zones', v: elTot('zA'), m: 300 },
  { id: 'zF20', c: 1, r: 1, g: 'fendue', n: 'Le silence de Mars', d: 'Couper les tirs de 20 adversaires en détruisant leur avant', v: elTot('zF'), m: 20 },
  { id: 'zs2', c: 1, r: 1, g: 'double', n: 'La hache de Skadi', d: 'Détruire deux zones d’un seul tir', v: elTot('^zs'), m: 2 },
  { id: 'zQ1', c: 1, r: 3, g: 'crane', n: 'Le supplice d’Osiris', d: 'Détruire toi-même les quatre zones d’un même croiseur', v: elTot('zQ'), m: 1 },
  { id: 'zd', c: 2, r: 1, g: 'route', n: 'La barque de Charon', d: 'Dériver 20 secondes sans plus aucune commande', v: S => S.b.zd || 0, m: 20, f: v => elDur(v) },
  { id: 'zw1', c: 4, r: 0, g: 'coque', n: 'Le sacrifice de Týr', d: 'Gagner avec une zone détruite', z: i => i.won && i.zp >= 1 },
  { id: 'zw3', c: 4, r: 3, g: 'flamme', n: 'Le Phénix', d: 'Gagner avec trois zones détruites', z: i => i.won && i.zp >= 3 },
  { id: 'zwf', c: 4, r: 2, g: 'belier', n: 'À mains nues', d: 'Gagner sans plus pouvoir tirer', z: i => i.won && i.zf },
]);
EL_TR.push(...[ // les autres armes, et ce qu'en fait l'environnement
  { id: 'v15', c: 1, r: 1, g: 'salve', n: 'Pluie du Sagittaire', d: 'Détruire 15 croiseurs à la salve', v: elTot('kV'), m: 15 },
  { id: 't15', c: 1, r: 1, g: 'torpille', n: 'Flèche d’Apollon', d: 'Détruire 15 croiseurs à la torpille', v: elTot('kT'), m: 15 },
  { id: 'm10', c: 1, r: 1, g: 'mine', n: 'La boîte de Pandore', d: 'Détruire 10 croiseurs avec des mines', v: elTot('kM'), m: 10 },
  { id: 'a20', c: 1, r: 1, g: 'harpon', n: 'La pêche de Thor', d: 'Paralyser 20 croiseurs avec ton harpon', v: elTot('hA'), m: 20 },
  { id: 'vs3', c: 1, r: 0, g: 'salve', n: 'Le trident de Poséidon', d: 'Toucher avec les trois tirs d’une même salve', v: elTot('^vs'), m: 3 },
  { id: 'mk2', c: 1, r: 3, g: 'mine', n: 'Ragnarök de poche', d: 'Détruire deux croiseurs avec la même mine', v: elTot('^mk'), m: 2 },
  { id: 'kP', c: 1, r: 2, g: 'harpon', n: 'Le lien Gleipnir', d: 'Achever 5 croiseurs paralysés par ton harpon', v: elTot('kP'), m: 5 },
  { id: 'iT', c: 2, r: 1, g: 'torpille', n: 'Le tueur de Python', d: 'Abattre une torpille adverse en plein vol', v: elTot('iT'), m: 1 },
  { id: 'eM', c: 2, r: 2, g: 'mine', n: 'Les pas d’Anubis', d: 'Réveiller 5 mines et s’en tirer sans une égratignure', v: elTot('eM'), m: 5 },
  { id: 'xB', c: 3, r: 2, g: 'trou', n: 'Échappé de Charybde', d: 'Harponner un trou noir, puis rompre le câble à temps', v: elTot('xB'), m: 1 },
  { id: 'wpa', c: 4, r: 2, g: 'enclume', n: 'La forge d’Héphaïstos', d: 'Gagner avec chacune des six armes', v: S => ARM.filter((_, w) => S.wp[w] && S.wp[w][1]).length, m: ARM.length },
  { id: 'wpl', c: 4, r: 3, g: 'harpon', n: 'Le pari de Loki', d: 'Gagner avec Mines et Harpon pour seules armes', z: i => i.won && i.arm.includes(4) && i.arm.includes(5) },
]);
EL_TR.find(t => t.id === 'oly').m = EL_TR.length - 1; // « Olympien » : tous les autres
const elTrN = () => stGot(EL_TR, elS);

// ----- les emblèmes (24 × 24) -----
const EL_GL = {
  salve: 'M3 6h8M4 12h12M3 18h8M10 3.500L13.500 6 10 8.500M15 9.500l4.500 2.500-4.500 2.500M10 15.500l3.500 2.500-3.500 2.500', torpille: 'M6 9.500h8c4 0 7 2.500 7 2.500s-3 2.500-7 2.500H6zM6 9.500L3 7v10l3-2.500M14 9.500v5M9 9.500L7.500 6.500h3l1 3M9 14.500l-1.500 3h3l1-3',
  mine: 'M12 7a5 5 0 1 0 .01 0M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3.500 3.500M15.500 15.500L19 19M19 5l-3.500 3.500M8.500 15.500L5 19', harpon: 'M2 21c4 0 2-4 6-5M8 16L20 4M20 4l-6.500 1.500M20 4l-1.500 6.500M14.500 9.500l-4-.5M14.500 9.500l.5 4', enclume: 'M3 8h18c0 3-3 4-6 4.500V16l3 3H7l3-3v-3.500C6 12 4 11 3 8zM8 4l5-1',
  epee: 'M19 3l-1 5-9 9-2-2 9-9zM5 14l5 5M7 17l-3.5 3.5', goutte: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9.5 15a2.6 2.6 0 0 0 2.5 2.6', double: 'M4 20L16 4M16 4l1 4M8 20L20 4M4 4l12 16M16 20l1-4', flamme: 'M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-6 1-10z',
  couronne: 'M4 18h16M4.5 15L3 7l5 4 4-6 4 6 5-4-1.500 8z', crane: 'M6 15a7 7 0 1 1 12 0v2h-3v3H9v-3H6zM9.200 11.500h.1M14.700 11.500h.1M12 14v1', laser: 'M3 21L21 3M9 21l3-3M3 15l3-3M15 9l5 1M15 9l-1-5', boule: 'M12 7.500a4.500 4.500 0 1 0 .01 0M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600l1.400 1.400M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400',
  cible: 'M12 4a8 8 0 1 0 .01 0M12 8.500a3.500 3.500 0 1 0 .01 0M12 2v4M12 18v4M2 12h4M18 12h4', oeil: 'M2.500 11c4-6 15-6 19 0-4 6-15 6-19 0zM12 8.500a2.600 2.600 0 1 0 .01 0M9 16l-2 5M14 16c0 3 3 5 5 3', belier: 'M5 4c5 1 9 4 9 8s-4 7-9 8c2-5 2-11 0-16zM17 7l4-2M18 12h4M17 17l4 2', roc: 'M4 15l3-7 6-3 5 4 2 6-5 5H8zM7 8l5 4 6-3M12 12l-1 8',
  aile: 'M3 6c7 0 11 2 18 1-2 5-6 7-10 7M6 10c3 1.500 6 1.700 9 1.500M9 14c-1 2-1 4 1 6M8 13.500c2 .5 4 .6 6 .2', bouclier: 'M12 3l8 3c0 7-2 12-8 15-6-3-8-8-8-15zM12 7v9M8.500 11h7', rebond: 'M3 21a10 10 0 0 1 9-7M4 4l7 7M11 11l9-6M20 5l-4.500.2M20 5l-1.600 4.200', nuage: 'M7 17a4 4 0 0 1 0-8 5 5 0 0 1 9.500-1A4.500 4.500 0 1 1 17 17zM9 20h.1M13 20.500h.1M16 20h.1',
  coque: 'M3 12c5-5 12-5 18 0-6 5-13 5-18 0zM8 9v6M13 8.500v7M3 12h18', eclat: 'M3 12c5-5 12-5 18 0-6 5-13 5-18 0zM12 8l-2 3 3 2-2 3', planete: 'M12 7a5 5 0 1 0 .01 0M7.500 14.500C4 17 2.500 18.500 3 19c1 1 6-1.500 11-6.500S21.500 5 21 4.500c-.6-.5-2.500.5-5 2.300', soleil: 'M12 8a4 4 0 1 0 .01 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  trou: 'M12 8.500a3.500 3.500 0 1 0 .01 0M3 13c3 4 15 4 18-1M21 11C18 7 6 7 3 12M7 18c3 2 7 2 10 0M7 6c3-2 7-2 10 0', route: 'M4 20c0-6 8-3 8-8s-6-4-6-8M18 4l2 5-2-1.200L16 9zM18 8v3c0 6-3 9-8 9', fendue: 'M13 4a8 8 0 0 0-2 16l1.500-4-2.500-3 3-3zM16 5a8 8 0 0 1-1 14.500l1-4-2-3 2.500-3z',
  laurier: 'M8 4C3 8 4 16 11 20M16 4c5 4 4 12-3 16M5 9l3 1M4.800 13l3.200 0M6.500 17l2.800-1.500M19 9l-3 1M19.200 13L16 13M17.500 17l-2.800-1.500', eclair: 'M13 2L5 14h6l-1 8 9-13h-6z', sablier: 'M6 3h12M6 21h12M7.500 3c0 5 3 6 4.500 9-1.500 3-4.500 4-4.500 9M16.500 3c0 5-3 6-4.500 9 1.500 3 4.500 4 4.500 9', temple: 'M3 9l9-6 9 6zM5 9v9M9.500 9v9M14.500 9v9M19 9v9M3 21h18M4 18h16',
  croiseur: 'M12 2l2.500 7 4 6-3 1 .5 5h-8l.5-5-3-1 4-6zM12 9v6', de: 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10M8 13.500h.1M16 13.500h.1', etoile: 'M12 3l2.600 6 6.400.500-5 4.200 1.600 6.300-5.600-3.500L6.400 20 8 13.700 3 9.500l6.400-.500z',
};
let elMedId = 0; const elArC = {};
function elMed(t, on, px = 48) { // la médaille d'un trophée : un écu de métal à la couleur de son rang ; éteint tant qu'il n'est pas gagné
  const [, a, b] = EL_RG[t.r], id = 'elm' + ++elMedId, hex = 'M24 2l18 9.500v25L24 46 6 36.500v-25z', o = el('div', { style: `position:relative;flex:none;width:${px}px;height:${px}px;${on ? `filter:drop-shadow(0 0 ${t.r > 1 ? 7 : 3}px ${a}${t.r > 1 ? '88' : '44'})` : 'opacity:.42'}` });
  if (t.ar !== undefined) { const m = elArC[t.ar] || (elArC[t.ar] = elArMini(t.ar, 40, 40)), c = el('canvas', { width: m.width, height: m.height, style: `position:absolute;left:21%;top:21%;width:58%;height:58%;inset:auto;margin:0;${on ? '' : 'filter:grayscale(1)'}` }); c.style.left = c.style.top = '21%'; c.getContext('2d').drawImage(m, 0, 0); o.append(c); }
  o.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 48 48" width="${px}" height="${px}" style="display:block;overflow:visible"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${on ? a : '#9aa0aa'}"/><stop offset=".5" stop-color="${on ? b : '#4a4e57'}"/><stop offset="1" stop-color="${on ? a : '#9aa0aa'}"/></linearGradient></defs><path d="${hex}" fill="#0b0e15" stroke="url(#${id})" stroke-width="3" stroke-linejoin="round"/><path d="${hex}" fill="url(#${id})" opacity="${on ? 0.2 : 0.08}"/>${t.g ? `<g transform="translate(12 12)" fill="none" stroke="${on ? a : '#b4b9c2'}" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"><path d="${EL_GL[t.g]}"/></g>` : ''}</svg>`);
  return o;
}
let elTrT = 0; function elTrSay(l, ok = () => eliteMode && elA && elA.end) { // en fin de bataille : les trophées gagnés, l'un après l'autre, en haut de l'écran (à la place du score, que l'écran de fin reprend)
  clearTimeout(elTrT); document.querySelectorAll('.elts').forEach(e => e.remove()); const Q = [...l].sort((a, b) => b.r - a.r), n = Q.length;
  const next = () => { document.querySelectorAll('.elts').forEach(e => e.remove()); if (!Q.length || !ok()) return; const t = Q.shift(), more = n - Q.length === 3 && Q.length ? Q.length : 0, a = EL_RG[t.r][1]; if (more) Q.length = 0;
    const e = el('div', { class: 'elts', style: `position:fixed;z-index:40;left:50%;top:${safeTop + 6}px;width:min(330px,calc(100vw - 24px));box-sizing:border-box;pointer-events:none;transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:9px 14px 9px 10px;border-radius:18px;background:rgba(10,13,20,.94);border:1px solid ${a}88;box-shadow:0 6px 26px rgba(0,0,0,.6),0 0 22px ${a}33;color:#fff;font-family:${FONT}` },
      elMed(t, true, 46), el('div', { style: 'min-width:0' }, el('div', { style: `font-size:10.5px;font-weight:800;letter-spacing:1.5px;color:${a}` }, `TROPHÉE · ${EL_RG[t.r][0].toUpperCase()}`), el('div', { style: 'font-size:16px;font-weight:800;margin-top:1px' }, t.n), el('div', { style: 'font-size:12px;line-height:1.3;color:rgba(255,255,255,.7)' }, more ? `${t.d} · et ${more} autre${more > 1 ? 's' : ''}` : t.d)));
    document.body.append(e); if (e.animate) { e.animate([{ opacity: 0, transform: 'translate(-50%,-30px) scale(.94)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1)' }], { duration: 380, easing: 'cubic-bezier(.2,.9,.3,1.2)' }); }
    elTrT = setTimeout(next, 2800); };
  elTrT = setTimeout(next, 700);
}

// ----- la fenêtre : statistiques, trophées -----
const EL_GRD = [[0, 'Recrue'], [10000, 'Pilote'], [40000, 'Lieutenant'], [100000, 'Capitaine'], [250000, 'Commandeur'], [500000, 'Amiral'], [1000000, 'Titan'], [2500000, 'Olympien']]; // le grade : d'après tous les points marqués
const elDur = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return h ? `${h} h ${String(m).padStart(2, '0')}` : m ? `${m} min ${String(x).padStart(2, '0')}` : `${x} s`; };
const elDec = (v, n = 1) => (Math.round(v * 10 ** n) / 10 ** n).toLocaleString('fr-FR'), elPct = (a, b) => b ? `${Math.round(a / b * 100)} %` : '—';
function elShipPic(m, w, h, q = null) { const c = el('canvas', { width: w * dpr, height: h * dpr, style: `position:static;display:block;flex:none;width:${w}px;height:${h}px` }), keep = ctx, g = c.getContext('2d'); g.scale(dpr, dpr); ctx = g; try { elMini(q || { m, pal: elPick.pal, sk: elPick.sk }, w / 2, h / 2, w, h); } finally { ctx = keep; } return c; }
// ce que partagent les fenêtres d'Élite et de « Vers l'infini » (A, Z : leurs deux couleurs)
function stKit(A, Z) {
  const gr = `linear-gradient(100deg,rgb(${A}),rgb(${Z}))`, dim = 'rgba(255,255,255,.6)', fm = v => infFmt(Math.round(v));
  const card = (...k) => el('div', { style: 'background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09);border-radius:16px;padding:13px 14px' }, ...k);
  const ttl = (x, r) => el('div', { style: 'display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:10px' }, el('div', { style: 'font-size:12px;font-weight:800;letter-spacing:1.6px' }, x.toUpperCase()), r ? el('div', { style: `font-size:12px;color:${dim}` }, r) : null);
  const line = (x, v, c = '#fff') => el('div', { style: 'display:flex;justify-content:space-between;gap:12px;font-size:13.5px;padding:5px 0;border-top:1px solid rgba(255,255,255,.06)' }, el('span', { style: `color:${dim}` }, x), el('b', { style: `color:${c};text-align:right` }, v));
  const big = (v, x, c = '#fff') => el('div', { style: 'flex:1;min-width:0;text-align:center' }, el('div', { style: `font-size:23px;font-weight:800;line-height:1.15;white-space:nowrap;color:${c}` }, v), el('div', { style: `font-size:11px;line-height:1.25;color:${dim};margin-top:2px` }, x));
  const bars = (l, col) => { const m = Math.max(1, ...l.map(q => q[1])), sum = l.reduce((a, q) => a + q[1], 0) || 1; return el('div', { style: 'display:flex;flex-direction:column;gap:7px;margin:4px 0 8px' }, l.map(([x, v]) => el('div', { style: 'display:grid;grid-template-columns:82px 1fr 68px;align-items:center;gap:8px;font-size:12.5px' }, el('span', { style: `color:${dim}` }, x), el('div', { style: 'height:8px;border-radius:4px;background:rgba(255,255,255,.08);overflow:hidden' }, el('div', { style: `height:100%;width:${v / m * 100}%;border-radius:4px;background:${col}` })), el('b', { style: 'text-align:right;white-space:nowrap' }, `${fm(v)} · ${Math.round(v / sum * 100)} %`)))); };
  const bar = (k, c = gr, h = 6) => el('div', { style: `height:${h}px;border-radius:${h}px;background:rgba(255,255,255,.12);overflow:hidden` }, el('div', { style: `height:100%;width:${Math.min(1, k) * 100}%;background:${c};border-radius:${h}px` }));
  return { A, Z, gr, dim, fm, card, ttl, line, big, bars, bar };
}
function stRadar({ A, Z, dim }, V0) { // le profil : six qualités, de 0 à 100
  const V = V0.map(([x, v]) => [x, Math.max(0, Math.min(1, v || 0))]);
  const w = 290, h = 228, cx = w / 2, cy = 106, R = 72, c = el('canvas', { width: w * dpr, height: h * dpr, style: `position:static;display:block;width:${w}px;height:auto;max-width:100%;margin:0 auto` }), g = c.getContext('2d'); g.scale(dpr, dpr); const at = (i, r) => { const a = -Math.PI / 2 + i * Math.PI / 3; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }, poly = f => { g.beginPath(); V.forEach((_, i) => g.lineTo(...at(i, f(i)))); g.closePath(); };
  for (const k of [0.25, 0.5, 0.75, 1]) { poly(() => R * k); g.strokeStyle = `rgba(255,255,255,${k === 1 ? 0.28 : 0.1})`; g.lineWidth = 1; g.stroke(); } V.forEach((_, i) => { g.beginPath(); g.moveTo(cx, cy); g.lineTo(...at(i, R)); g.strokeStyle = 'rgba(255,255,255,.1)'; g.stroke(); });
  const f = (a, k = 1) => { const q = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R); q.addColorStop(0, `rgba(${A},${a})`); q.addColorStop(1, `rgba(${Z},${a * k})`); return q; }; poly(i => R * Math.max(0.04, V[i][1])); g.fillStyle = f(0.4); g.fill(); g.strokeStyle = f(1); g.lineWidth = 2; g.lineJoin = 'round'; g.stroke(); V.forEach(([, v], i) => { g.beginPath(); g.arc(...at(i, R * Math.max(0.04, v)), 3, 0, 7); g.fillStyle = '#fff'; g.fill(); });
  V.forEach(([x, v], i) => { const [X, Y] = at(i, R + 16); g.textAlign = i % 3 === 0 ? 'center' : i < 3 ? 'left' : 'right'; g.textBaseline = 'middle'; const y = i === 0 ? Y - 3 : i === 3 ? Y + 3 : Y; g.font = `800 14px ${FONT}`; g.fillStyle = '#fff'; g.fillText(Math.round(v * 100), X, i === 3 ? y : y - 7 + (i ? 0 : 0)); g.font = `600 11px ${FONT}`; g.fillStyle = dim; g.fillText(x, X, i === 3 ? y + 14 : y + 7); }); return c;
}
const stGot = (TR, S) => TR.filter(t => S.tr[t.id]).length;
function stTroph({ gr, dim, fm, card, ttl, big, bar }, TR, CAT, S) {
  const o = [], got = stGot(TR, S); o.push(card(el('div', { style: 'display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px' }, el('b', { style: 'font-size:22px' }, `${got} / ${TR.length}`), el('span', { style: `font-size:12.5px;color:${dim}` }, elPct(got, TR.length))), bar(got / TR.length, gr, 8),
        el('div', { style: 'display:flex;gap:6px;margin-top:12px' }, EL_RG.map(([x, c], r) => big(`${TR.filter(q => q.r === r && S.tr[q.id]).length}/${TR.filter(q => q.r === r).length}`, x, c)))));
      CAT.forEach((c, k) => { const l = TR.filter(q => q.c === k); o.push(card(ttl(c, `${l.filter(q => S.tr[q.id]).length} / ${l.length}`), ...l.map(q => { const on = !!S.tr[q.id], v = q.v ? Math.min(q.m, q.v(S)) : 0, f = q.f || fm; return el('div', { class: 'eltr', style: 'display:flex;align-items:center;gap:12px;padding:8px 0;border-top:1px solid rgba(255,255,255,.06)' }, elMed(q, on), el('div', { style: 'flex:1;min-width:0' },
        el('div', { style: `font-size:14.5px;font-weight:800;color:${on ? EL_RG[q.r][1] : 'rgba(255,255,255,.8)'}` }, q.n), el('div', { style: `font-size:12.5px;line-height:1.35;color:${dim}` }, q.d),
        on ? el('div', { style: `font-size:11px;color:${dim};margin-top:3px` }, `${EL_RG[q.r][0]} · le ${new Date(S.tr[q.id]).toLocaleDateString('fr-FR')}`) : q.v && q.m > 1 ? el('div', { style: 'display:flex;align-items:center;gap:8px;margin-top:6px' }, el('div', { style: 'flex:1' }, bar(v / q.m, EL_RG[q.r][1], 5)), el('span', { style: `font-size:11px;color:${dim};white-space:nowrap` }, `${f(v)} / ${f(q.m)}`)) : null)); }))); }); return o;
}
function stWin(K, { pic, nom, G, p, TR, CAT, S, stats, tab = 0 }) { // pic : l'image en tête ; G : les grades ; p : les points qui y mènent ; stats : ce que montre le premier onglet
  const { A, Z, gr, dim, fm, bar } = K;
  modal((box, close) => {
    box.style.cssText += `;gap:12px;background:${A === Z ? `linear-gradient(rgba(${A},.1),rgba(${A},.1))` : `linear-gradient(165deg,rgba(${A},.20),rgba(10,12,19,.98) 30%,rgba(10,12,19,.98) 72%,rgba(${Z},.18))`},#0a0c13;border:1px solid rgba(${Z},.4)`;
    const gi = G.filter(g => p >= g[0]).length - 1, nx = G[gi + 1];
    const head = el('div', { style: 'display:flex;align-items:center;gap:14px' }, el('div', { style: 'flex:none;width:112px;height:74px;display:flex;align-items:center;justify-content:center;border-radius:14px;background:radial-gradient(circle at 60% 40%,rgba(255,255,255,.10),rgba(0,0,0,.35))' }, pic),
      el('div', { style: 'flex:1;min-width:0' }, el('div', { style: 'font-size:20px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, nom), el('div', { style: `font-size:13px;font-weight:800;letter-spacing:.5px;background:${gr};-webkit-background-clip:text;background-clip:text;color:transparent;margin:1px 0 7px` }, G[gi][1]), bar(nx ? (p - G[gi][0]) / (nx[0] - G[gi][0]) : 1),
        el('div', { style: `font-size:11px;color:${dim};margin-top:4px` }, nx ? `${nx[1]} dans ${fm(nx[0] - p)} pts` : `${fm(p)} pts au total`)));
    const body = el('div', { style: 'display:flex;flex-direction:column;gap:12px' }), tabs = el('div', { style: `position:sticky;top:-18px;z-index:2;display:flex;gap:6px;margin:0 -18px;padding:10px 18px;background:${A === Z ? `linear-gradient(rgba(${A},.1),rgba(${A},.1)),#0a0c13` : '#0b0d14'}` });
    body.style.position = 'relative'; const panes = [], pane = k => panes[k] || (panes[k] = el('div', { style: 'display:flex;flex-direction:column;gap:12px;width:100%' }, ...(k ? stTroph(K, TR, CAT, S) : stats()))), top0 = () => head.offsetHeight + 30; // (hauteur où les onglets se collent en haut)
    const paint = k => [...tabs.children].forEach((b, i) => { b.style.background = i === k ? gr : 'rgba(255,255,255,.07)'; b.style.color = i === k ? '#000' : '#fff'; });
    const rest = q => { q.style.cssText = 'display:flex;flex-direction:column;gap:12px;width:100%'; }, set = k => { const y = top0(), up = box.scrollTop > y; tab = k; paint(k); rest(pane(k)); body.style.overflow = ''; body.replaceChildren(pane(k)); if (up) box.scrollTop = y; };
    // d'un onglet à l'autre : l'autre page arrive de son côté, à la hauteur visible ; elle suit le doigt, ou glisse seule après un appui
    let sw = null; const GAP = 24, side = k => k > tab ? 1 : -1, put = x => { pane(tab).style.transform = `translateX(${x}px)`; if (sw && sw.o !== null) pane(sw.o).style.transform = `translateX(${x + side(sw.o) * (body.clientWidth + GAP)}px)`; };
    const beg = k => { const q = pane(k); sw = { o: k }; rest(q); q.style.position = 'absolute'; q.style.left = '0'; q.style.top = `${Math.max(0, box.scrollTop - top0())}px`; body.style.overflow = 'hidden'; body.append(q); body.style.margin = '0 -18px'; body.style.padding = '0 18px'; q.style.left = '18px'; q.style.width = 'calc(100% - 36px)'; };
    const fin = ok => { const w = sw, k = w.o, ms = 240; w.busy = true; for (const q of [pane(tab), pane(k)]) q.style.transition = `transform ${ms}ms cubic-bezier(.22,.8,.3,1)`; if (ok) paint(k); put(ok ? -side(k) * (body.clientWidth + GAP) : 0); setTimeout(() => { sw = null; body.style.margin = body.style.padding = ''; set(ok ? k : tab); }, ms + 10); };
    const go = k => { if (k === tab || sw) return; beg(k); put(0); body.offsetWidth; fin(true); };
    { let id = null, x0 = 0, y0 = 0, dx = 0, t0 = 0; box.addEventListener('touchstart', e => { id = e.touches.length === 1 && !sw ? e.touches[0].identifier : null; if (id === null) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; t0 = e.timeStamp; }, { passive: true });
      box.addEventListener('touchmove', e => { if (id === null) return; const t = e.touches[0], u = t.clientX - x0, v = t.clientY - y0; if (!sw) { if (Math.abs(v) > 10 && Math.abs(v) >= Math.abs(u)) { id = null; return; } if (Math.abs(u) < 10 || Math.abs(u) < Math.abs(v) * 1.2) return; beg(1 - tab); x0 = t.clientX; t0 = e.timeStamp; }
        e.preventDefault(); dx = t.clientX - x0; put(dx * side(sw.o) < 0 ? dx : dx * 0.25); }, { passive: false });
      const end = e => { if (id === null) return; id = null; if (!sw || sw.busy) return; const d = -dx * side(sw.o); fin(e.type === 'touchend' && (d > body.clientWidth * 0.3 || (d > 24 && d / Math.max(1, e.timeStamp - t0) > 0.35))); }; box.addEventListener('touchend', end); box.addEventListener('touchcancel', end); }
    for (const [i, x] of ['Statistiques', `Trophées ${stGot(TR, S)}/${TR.length}`].entries()) tabs.append(el('button', { style: 'flex:1;min-height:42px;font-size:14px;font-weight:800;border:0;border-radius:13px', onclick: () => go(i) }, x));
    box.append(head, tabs, body, el('button', { style: 'min-height:46px', onclick: close }, 'Fermer')); set(tab);
  });
}
// accueil, pages « Élite » et « Vers l'infini » : un glissé vertical fait venir les stats ; le panneau suit le doigt (d'en bas s'il monte, d'en haut s'il descend)
function stPull(sg) { // sg : -1, le doigt monte ; 1, il descend
  (homePage === 2 ? elStats : infStats)(); const m = [...document.querySelectorAll('.modal')].pop(), box = m && m.querySelector('.box'); if (!box) return null;
  const far = innerHeight, need = innerHeight * 0.42; let k = 0, y1 = 0, t1 = 0, v = 0; const put = () => { box.style.transform = `translateY(${-sg * far * (1 - k)}px)`; m.style.background = `rgba(0,0,0,${0.75 * k})`; }; m.style.pointerEvents = 'none'; put();
  return { move(dy, t) { if (t1 && t > t1) v = v * 0.4 + (dy - y1) * sg / (t - t1) * 0.6; y1 = dy; t1 = t; k = Math.max(0, Math.min(1, dy * sg / need)); put(); },
    end(cancel) { const ok = !cancel && (v > 0.35 || (k > 0.3 && v > -0.2)); box.style.transition = `transform .28s cubic-bezier(.2,.85,.3,1)`; m.style.transition = 'background .28s'; k = ok ? 1 : 0; put(); setTimeout(() => { if (!ok) { m.remove(); return; } box.style.transition = m.style.transition = box.style.transform = m.style.background = m.style.pointerEvents = ''; homeBg = false; }, 290); } };
}
function elStats(tab = 0) {
  const S = elS, T = S.t, mc = modeColors(), K = stKit(mc.el.rgb, mc.el.rgb), { A, Z, gr, dim, fm, card, ttl, line, big, bars, bar } = K, t = k => T[k] || 0;
  const fleet = Object.entries(S.sh).map(([m, q]) => [+m, ...q]).filter(q => CRU_MODELS[q[0]]).sort((a, b) => b[1] - a[1] || b[2] - a[2]), fav = fleet.length ? fleet[0][0] : elMine().m;
  const radar = () => { const n = Math.max(1, S.n), sh = armSum(t, ARM_S); return stRadar(K, [['Attaque', t('k') / n / 3], ['Précision', sh ? armSum(t, ARM_H) / sh : 0], ['Esquive', t('es') / n / 3], ['Survie', S.sv / n], ['Bouclier', (t('sT') + t('sA') + t('sC') + t('kS')) / n], ['Pilotage', (t('fA') + 2 * t('fE') + 4 * t('fT')) / n / 5]]); };
  const stats = () => {
    if (!S.n) return [card(el('div', { style: 'font-size:15px;font-weight:800;margin-bottom:6px' }, 'Ta légende reste à écrire'), el('div', { style: `font-size:13.5px;line-height:1.45;color:${dim}` }, `Livre ta première bataille : tout ce que tu fais dans les arènes sera compté ici.${elBest ? ` Ton score max de ${fm(elBest)} pts est toujours là.` : ''}`))];
    const sh = armSum(t, ARM_S), hit = armSum(t, ARM_H), dead = S.n - S.w, o = [];
    o.push(card(el('div', { style: 'display:flex;gap:6px' }, big(fm(S.w), 'victoires', '#ffd60a'), big(elPct(S.w, S.n), 'de réussite'), big(elDec(t('k') / Math.max(1, dead)), 'détruits par défaite'), big(fm(S.n), S.n > 1 ? 'batailles' : 'bataille'))));
    o.push(card(ttl('Profil de combat', 'sur 100'), radar()));
    o.push(card(ttl('Records'), line('Score max', `${fm(Math.max(elBest, S.top))} pts`, '#ffd60a'), line('Croiseurs détruits en une bataille', fm(S.b.k || 0)), line('Plus longue série de victoires', fm(S.bs)), S.fw ? line('Victoire la plus rapide', elDur(S.fw)) : null, line('Plus longue survie', elDur(S.bt)), t('^far') ? line('Laser le plus lointain', `${fm(t('^far'))} m`) : null, line('Vitesse de pointe', `${fm(t('^v'))} m/s`)));
    o.push(card(ttl('Séries', S.s ? `${S.s} victoire${S.s > 1 ? 's' : ''} en cours` : 'aucune en cours'), el('div', { style: 'display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px' }, [...S.fo].reverse().map(([r, n]) => el('div', { style: `flex:none;width:26px;height:26px;border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;${r === 1 ? `background:${gr};color:#000` : `background:rgba(255,255,255,${0.05 + 0.17 * (n > 1 ? (n - r) / (n - 1) : 0)});color:rgba(255,255,255,.85)`}` }, String(r)))),
      el('div', { style: `font-size:11.5px;color:${dim};margin-bottom:6px` }, S.fo.length > 1 ? `Ta place dans les ${S.fo.length} dernières batailles, la plus récente à la fin` : 'Ta place dans ta dernière bataille'), line('Podiums (batailles de plus de 3 joueurs)', fm(S.p3)), S.q ? line('Batailles abandonnées', fm(S.q)) : null));
    o.push(card(ttl('Attaque', `${fm(t('k'))} détruit${t('k') > 1 ? 's' : ''}`), bars([...ARM.map((a, w) => [a.n, t(ARM_KT[w])]), ['Bouclier', t('kS')], ['Débris', t('kD')]], `rgb(${A})`),
      line('Détruits par bataille', elDec(t('k') / S.n)), line('Zones détruites', fm(t('zA'))), line('Tirs réussis', `${fm(hit)} sur ${fm(sh)} · ${elPct(hit, sh)}`), line('Planètes et lunes détruites', fm(t('cP') + t('cL'))),
      el('div', { style: 'display:flex;gap:4px;margin-top:12px' }, big(fm(t('e0')), 'Premier sang'), big(fm(t('e1')), 'Doublé'), big(fm(t('e2')), 'Rampage'), big(fm(t('e3')), 'Domination'))));
    { const las = EL_LASER[elMine().las], n1 = (v, a, b = a + 's') => `${fm(v)} ${v > 1 ? b : a}`; o.push(card(ttl('Arsenal'), ...ARM.map((a, w) => { const sh = t(ARM_S[w]), h = t(ARM_H[w]), k = t(ARM_KT[w]), q = S.wp[w] || [0, 0]; return el('div', { style: `display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid rgba(255,255,255,.06);${sh || q[0] ? '' : 'opacity:.45'}` }, armPic(w, 19, las),
      el('div', { style: 'flex:1;min-width:0' }, el('div', { style: 'display:flex;justify-content:space-between;gap:8px;font-size:13.5px;margin-bottom:5px' }, el('b', {}, a.n), el('span', { style: 'font-weight:700' }, sh ? elPct(h, sh) : '–')), bar(sh ? h / sh : 0, `rgb(${A})`, 5), el('div', { style: `font-size:11.5px;color:${dim};margin-top:4px` }, !sh && !q[0] ? 'Jamais utilisée' : [`${fm(h)} sur ${fm(sh)}`, n1(k, 'détruit'), n1(q[1], 'victoire')].join(' · ')))); }),
      t('^vs') ? line('Plus belle salve', `${t('^vs')} sur 3`) : null, t('kP') ? line('Achevés sous ton harpon', fm(t('kP'))) : null, t('iT') ? line('Torpilles abattues en vol', fm(t('iT'))) : null, t('eM') ? line('Mines évitées de justesse', fm(t('eM'))) : null)); }
    o.push(card(ttl('Défense', `${elDur(S.sec)} au combat`), line('Survie moyenne', elDur(S.sec / S.n)), line('Tirs esquivés', `${fm(t('es'))} · ${elDec(t('es') / S.n)} par bataille`), line('Tirs arrêtés par le bouclier', fm(t('sT'))), line('Chocs encaissés par le bouclier', fm(t('sA') + t('sC'))), line('Nuages 4D absorbés', fm(t('gz'))), line('Zones perdues', fm(t('zP'))),
      Object.keys(S.mo).length ? el('div', { style: 'margin-top:12px' }, el('div', { style: `font-size:12px;font-weight:700;color:${dim};margin-bottom:6px` }, 'Ce qui t’a détruit'), bars(Object.entries(S.mo).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k[0].toUpperCase() + k.slice(1), v]), `rgb(${Z})`)) : null));
    o.push(card(ttl('Pilotage'), line('Distance parcourue', `${elDec((t('d')) / 1000)} km`), line('Planètes et lunes frôlées', fm(t('fA'))), line('Étoiles frôlées', fm(t('fE'))), line('Trous noirs frôlés', fm(t('fT'))), line('Temps sous poussée Gamma', elDur(t('gm')))));
    { const list = el('div'), show = all => { list.replaceChildren(...fleet.slice(0, all ? 99 : 5).map(([m, n, w, k], i) => el('div', { style: 'display:flex;align-items:center;gap:10px;padding:7px 0;border-top:1px solid rgba(255,255,255,.06)' }, elShipPic(m, 58, 32), el('div', { style: 'flex:1;min-width:0' }, el('div', { style: 'display:flex;justify-content:space-between;gap:8px;font-size:13.5px;margin-bottom:5px' }, el('b', {}, CRU_LABEL[m]), el('span', { style: `color:${dim};white-space:nowrap` }, `${n} bataille${n > 1 ? 's' : ''}`)), bar(n / fleet[0][1], i ? 'rgba(255,255,255,.45)' : gr, 5), el('div', { style: `font-size:11.5px;color:${dim};margin-top:4px` }, `${w} victoire${w > 1 ? 's' : ''} · ${k} détruit${k > 1 ? 's' : ''}`)))), ...(fleet.length > 5 && !all ? [el('button', { style: 'width:100%;margin-top:8px;min-height:40px;font-size:13px', onclick: () => show(true) }, `Voir les ${fleet.length} croiseurs`)] : [])); }; show(false);
      const pr = Object.entries(T).filter(([k]) => /^m\d+$/.test(k) && CRU_LABEL[k.slice(1)]).sort((a, b) => b[1] - a[1])[0], nm = Object.entries(S.by).filter(([k]) => CRU_LABEL[k]).sort((a, b) => b[1] - a[1])[0], foe = (x, m, v) => el('div', { style: 'flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 6px;border-radius:12px;background:rgba(0,0,0,.28);text-align:center' }, el('div', { style: `font-size:11px;color:${dim}` }, x), elShipPic(m, 76, 38, { m, pal: 0, sk: 0 }), el('b', { style: 'font-size:13px' }, CRU_LABEL[m]), el('div', { style: `font-size:11.5px;color:${dim}` }, v));
      o.push(card(ttl('Flotte', `${fleet.length} sur ${CRU_MODELS.length} essayés`), list, pr || nm ? el('div', { style: 'display:flex;gap:8px;margin-top:12px' }, pr ? foe('Proie favorite', +pr[0].slice(1), `${pr[1]} détruit${pr[1] > 1 ? 's' : ''}`) : null, nm ? foe('Pire ennemi', +nm[0], `t’a détruit ${nm[1]} fois`) : null) : null)); }
    o.push(card(ttl('Arènes'), ...EL_AR.map((a, k) => { const q = S.ar[k] || [0, 0, 0, 0]; return el('div', { style: `display:flex;align-items:center;gap:10px;padding:6px 0;border-top:1px solid rgba(255,255,255,.06);${q[0] ? '' : 'opacity:.45'}` }, elArMini(k, 34, 34), el('div', { style: 'flex:1;min-width:0' }, el('b', { style: 'font-size:13.5px' }, a.nom), el('div', { style: `font-size:11.5px;color:${dim}` }, q[0] ? `Meilleur score ${fm(q[3])} pts` : 'Jamais visitée')), q[0] ? el('div', { style: 'text-align:right;font-size:13.5px' }, el('b', { style: q[1] ? 'color:#ffd60a' : '' }, `${q[1]} / ${q[0]}`), el('div', { style: `font-size:11px;color:${dim}` }, q[1] > 1 ? 'victoires' : 'victoire')) : null); })));
    { const l = EL_DIF.map((x, k) => [x, S.df[k]]).filter(q => q[1] && q[1][0]); if (S.on[0]) l.push(['En ligne', S.on]); if (l.length) o.push(card(ttl('Victoires par difficulté'), ...l.map(([x, q]) => line(x, `${q[1]} sur ${q[0]} · ${elPct(q[1], q[0])}`)))); }
    if (S.d0) o.push(el('div', { style: `font-size:11.5px;text-align:center;color:${dim}` }, `Compté depuis le ${new Date(S.d0).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`)); return o; };
  stWin(K, { pic: elShipPic(fav, 100, 58), nom: elNom || 'Pilote inconnu', G: EL_GRD, p: S.pts, TR: EL_TR, CAT: EL_CAT, S, stats, tab });
}

// ===== « Vers l'infini » : statistiques et trophées =====
// Même principe : ce que fait le joueur est compté dans infZc pendant la partie (iZ). Quand le temps remonte (4D), le décompte remonte avec lui
const INF_SK = 'orbite-infini-stats';
const iSNew = () => ({ v: 1, d0: 0, n: 0, q: 0, m: 0, bm: 0, pts: 0, top: 0, zm: 0, zs: 0, sec: 0, bt: 0, t: {}, b: {}, sh: {}, zn: {}, df: [0, 0], mo: {}, fo: [], tr: {} });
function iSNorm(o) {
  const S = iSNew(); if (!o || typeof o !== 'object') return S; const n = v => { v = +v; return Number.isFinite(v) && v > 0 ? Math.min(v, 1e13) : 0; }, map = (a, f) => { const r = {}; if (a && typeof a === 'object') for (const k of Object.keys(a).slice(0, 200)) if (/^[\^\wéè ]{1,24}$/.test(k) && k !== '__proto__') r[k] = f(a[k]); return r; }, arr = l => v => Array.from({ length: l }, (_, i) => n(Array.isArray(v) ? v[i] : 0));
  for (const k in S) if (k !== 'v' && typeof S[k] === 'number') S[k] = n(o[k]); for (const k of ['t', 'b', 'zn', 'mo', 'tr']) S[k] = map(o[k], n); for (const k in S.tr) if (S.tr[k] < 1e6) S.tr[k] *= 864e5;
  S.sh = map(o.sh, arr(3)); S.df = arr(2)(o.df); S.fo = (Array.isArray(o.fo) ? o.fo : []).slice(0, 20).map(arr(2)).filter(q => q[0] > 0); return S;
}
let iS = iSNorm(elJ(INF_SK)), infZc = {};
const iSSave = () => elJ(INF_SK, iS);
const iSPack = () => { const r = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v)])); return { ...iS, sec: Math.round(iS.sec), bt: Math.round(iS.bt), t: r(iS.t), b: r(iS.b), tr: Object.fromEntries(Object.entries(iS.tr).map(([k, v]) => [k, Math.round(v / 864e5)])) }; };
function iSMerge(o) { const q = iSNorm(o); if (!q.n) return; const a = iS, r = q.n > a.n ? q : a; r.tr = { ...q.tr, ...a.tr }; iS = r; iSSave(); }
function iSClear() { iS = iSNew(); infBest = { m: 0, s: 0, z: 0 }; for (const k of [INF_SK, 'orbite-infini-record', 'orbite-defi-derniere']) try { localStorage.removeItem(k); } catch (e) {} }
const iZ = (k, n = 1) => { if (infMode && state === 'play') elZIn(infZc, k, n); };
function iZTick() { // à chaque pas de vol
  if (!departed || infRewind) return; const v = hyp(ship.vx, ship.vy), m = infMult(); iZ('s', DT); iZ('^v', v); if (m >= 10) iZ('x', DT); if (infBoosting()) iZ('gm', DT); if (infShield) iZ('^s', infShield);
}
function iZQuit() { if (infMode && !infEnd && state === 'play' && departed && !infRewind) { iS.q++; iSSave(); } infZc = {}; } // partie quittée ou recommencée en plein vol
function iZEnd(why, pi) {
  const S = iS, z = infZc, d = infDist(), sc = Math.round(infScore), sec = z.s || 0; if (!S.d0) S.d0 = Date.now(); S.n++; S.m += d; S.bm = Math.max(S.bm, d); S.pts += sc; S.top = Math.max(S.top, sc); S.zm = Math.max(S.zm, infZone); S.zs += infZone - 1; S.sec += sec; S.bt = Math.max(S.bt, sec);
  for (const k in z) { if (k === 's') continue; const v = Math.round(z[k] * 100) / 100; elZIn(S.t, k, v); S.t[k] = Math.round(S.t[k] * 100) / 100; if (k[0] !== '^') S.b[k] = Math.max(S.b[k] || 0, v); }
  const q = S.sh[shipKind] || (S.sh[shipKind] = [0, 0, 0]); q[0]++; q[1] = Math.max(q[1], d); q[2] += d; S.zn[infZone] = (S.zn[infZone] || 0) + 1; if (infDefi) { S.df[0]++; S.df[1] += +(d > infDefi.d); }
  const bh = L._dyn && L._dyn.bh && L._dyn.bh[pi], mo = { speed: 'planète', angle: 'planète', star: 'étoile', aspire: bh ? 'trou noir' : 'étoile', belt: 'ceinture', out: 'espace', croiseur: 'croiseur', epave: 'épave', laser: 'laser' }[why]; if (mo) S.mo[mo] = (S.mo[mo] || 0) + 1;
  S.fo = [[infZone, d], ...S.fo].slice(0, 20); const i = { z, d, sc, zone: infZone, sec }, neu = [];
  for (let k = 0; k < 2; k++) for (const t of INF_TR) { if (S.tr[t.id]) continue; if (t.z ? t.z(i) : t.v(S) >= t.m) { S.tr[t.id] = Date.now(); neu.push(t); } }
  iSSave(); infZc = {}; if (neu.length) elTrSay(neu, () => infMode && state === 'lost');
}

const INF_CAT = ['Ascension', 'Vitesse', 'Frôlements', 'Gamma et boucliers', 'Destruction', 'Trous noirs et 4D', 'Carrière'], iTot = (...k) => S => k.reduce((a, q) => a + (S.t[q] || 0), 0);
const iKm = v => `${Math.floor(v / 1000)} km`;
const INF_TR = [
  // Ascension
  { id: 'z2', c: 0, r: 0, g: 'fusee', n: 'Quitter le berceau', d: 'Atteindre la zone 2', v: S => S.zm, m: 2 },
  { id: 'z3', c: 0, r: 0, g: 'planete', n: 'Par-delà la Lune', d: 'Atteindre la zone 3', v: S => S.zm, m: 3 },
  { id: 'z5', c: 0, r: 1, g: 'planete', n: 'Le Baudrier d’Orion', d: 'Atteindre la zone 5', v: S => S.zm, m: 5 },
  { id: 'z8', c: 0, r: 2, g: 'etoile', n: 'Aux portes du vide', d: 'Atteindre la zone 8', v: S => S.zm, m: 8 },
  { id: 'z12', c: 0, r: 2, g: 'etoile', n: 'Au-delà des cartes', d: 'Atteindre la zone 12', v: S => S.zm, m: 12 },
  { id: 'z20', c: 0, r: 3, g: 'couronne', n: 'Là où finit la lumière', d: 'Atteindre la zone 20', v: S => S.zm, m: 20 },
  { id: 'd50', c: 0, r: 1, g: 'route', n: 'Sonde lointaine', d: 'Monter à 50 km en une partie', v: S => S.bm, m: 50000, f: iKm },
  { id: 'd200', c: 0, r: 3, g: 'route', n: 'Aller sans retour', d: 'Monter à 200 km en une partie', v: S => S.bm, m: 200000, f: iKm },
  { id: 'p50', c: 0, r: 0, g: 'etoile', n: 'Première lumière', d: 'Marquer 50 000 points en une partie', v: S => S.top, m: 50000 },
  { id: 'p300', c: 0, r: 1, g: 'soleil', n: 'Étoile montante', d: 'Marquer 300 000 points en une partie', v: S => S.top, m: 300000 },
  { id: 'p1M', c: 0, r: 2, g: 'soleil', n: 'Supernova', d: 'Marquer 1 000 000 de points en une partie', v: S => S.top, m: 1000000 },
  // Vitesse
  { id: 'v300', c: 1, r: 0, g: 'comete', n: 'Queue de comète', d: 'Atteindre 300 m/s', v: iTot('^v'), m: 300 },
  { id: 'v600', c: 1, r: 1, g: 'comete', n: 'Vitesse de libération', d: 'Atteindre 600 m/s', v: iTot('^v'), m: 600 },
  { id: 'v900', c: 1, r: 2, g: 'comete', n: 'Flèche d’Apollon', d: 'Atteindre 900 m/s, et le multiplicateur ×10', v: iTot('^v'), m: 900 },
  { id: 'v1300', c: 1, r: 3, g: 'eclair', n: 'À la poursuite de la lumière', d: 'Atteindre 1 300 m/s', v: iTot('^v'), m: 1300 },
  { id: 'x60', c: 1, r: 2, g: 'sablier', n: 'L’ivresse de la vitesse', d: 'Passer une minute en tout à ×10', v: iTot('x'), m: 60, f: v => elDur(v) },
  { id: 'fr1', c: 1, r: 0, g: 'fronde', n: 'Première fronde', d: 'Se faire lancer par la gravité d’un astre', v: iTot('fr'), m: 1 },
  { id: 'fr50', c: 1, r: 2, g: 'fronde', n: 'Billard cosmique', d: 'Réussir 50 frondes', v: iTot('fr'), m: 50 },
  // Frôlements
  { id: 'f10', c: 2, r: 0, g: 'planete', n: 'Sueurs froides', d: 'Réussir 10 frôlements', v: iTot('f'), m: 10 },
  { id: 'f100', c: 2, r: 1, g: 'planete', n: 'Funambule', d: 'Réussir 100 frôlements', v: iTot('f'), m: 100 },
  { id: 'f500', c: 2, r: 2, g: 'planete', n: 'Sur le fil du rasoir', d: 'Réussir 500 frôlements', v: iTot('f'), m: 500 },
  { id: 'fx1', c: 2, r: 0, g: 'cible', n: 'À un cheveu', d: 'Réussir un frôlement extrême', v: iTot('fX'), m: 1 },
  { id: 'fx50', c: 2, r: 2, g: 'cible', n: 'Nerfs d’acier', d: 'Réussir 50 frôlements extrêmes', v: iTot('fX'), m: 50 },
  { id: 'fE', c: 2, r: 1, g: 'soleil', n: 'Coup de soleil', d: 'Frôler 25 étoiles', v: iTot('fE'), m: 25 },
  { id: 'fC', c: 2, r: 1, g: 'roc', n: 'Slalom de cailloux', d: 'Frôler 10 ceintures d’astéroïdes', v: iTot('fC'), m: 10 },
  { id: 'fr10', c: 2, r: 2, g: 'aile', n: 'Danse avec les astres', d: 'Réussir 10 frôlements dans une seule partie', z: i => i.z.f >= 10 },
  // Gamma et boucliers
  { id: 'g1', c: 3, r: 0, g: 'flamme', n: 'Flamme bleue', d: 'Lancer une propulsion Gamma', v: iTot('gb'), m: 1 },
  { id: 'gm5', c: 3, r: 1, g: 'flamme', n: 'Moteur stellaire', d: 'Voler 5 minutes sous propulsion Gamma', v: iTot('gm'), m: 300, f: v => elDur(v) },
  { id: 's1', c: 3, r: 0, g: 'bouclier', n: 'Carapace', d: 'Former un bouclier', v: iTot('sb'), m: 1 },
  { id: 's3', c: 3, r: 1, g: 'chevrons', n: 'Triple rempart', d: 'Porter trois boucliers à la fois', v: iTot('^s'), m: 3 },
  { id: 'rg1', c: 3, r: 2, g: 'flamme', n: 'Colère rouge', d: 'Déclencher la surpuissance', v: iTot('rg'), m: 1 },
  { id: 'rg10', c: 3, r: 3, g: 'crane', n: 'Furie écarlate', d: 'Déclencher 10 surpuissances', v: iTot('rg'), m: 10 },
  { id: 'rc', c: 3, r: 1, g: 'recycle', n: 'Rien ne se perd', d: 'Refaire 5 fois le plein par recyclage', v: iTot('rc'), m: 5 },
  // Destruction
  { id: 'c1', c: 4, r: 0, g: 'fendue', n: 'Casse-planète', d: 'Couper un astre en deux', v: iTot('cP'), m: 1 },
  { id: 'c50', c: 4, r: 1, g: 'fendue', n: 'Ouvreur de mondes', d: 'Détruire 50 astres', v: iTot('cP'), m: 50 },
  { id: 'c300', c: 4, r: 2, g: 'fendue', n: 'Faucheur de mondes', d: 'Détruire 300 astres', v: iTot('cP'), m: 300 },
  { id: 'e1', c: 4, r: 1, g: 'soleil', n: 'Briseur d’étoile', d: 'Faire éclater une étoile', v: iTot('cE'), m: 1 },
  { id: 'e15', c: 4, r: 3, g: 'soleil', n: 'Tueur de soleils', d: 'Faire éclater 15 étoiles', v: iTot('cE'), m: 15 },
  { id: 'cr1', c: 4, r: 1, g: 'croiseur', n: 'À l’abordage', d: 'Traverser un croiseur de part en part', v: iTot('cr'), m: 1 },
  { id: 'cr15', c: 4, r: 2, g: 'croiseur', n: 'Fléau de la flotte', d: 'Traverser 15 croiseurs', v: iTot('cr'), m: 15 },
  { id: 'as', c: 4, r: 2, g: 'comete', n: 'À travers le feu', d: 'Traverser la zone d’aspiration d’une étoile à plus de 900 m/s', v: iTot('as'), m: 1 },
  // Trous noirs et 4D
  { id: 'bh1', c: 5, r: 1, g: 'trou', n: 'Évadé des ténèbres', d: 'S’arracher à un trou noir', v: iTot('bh'), m: 1 },
  { id: 'bh10', c: 5, r: 2, g: 'trou', n: 'L’appel du gouffre', d: 'S’arracher à 10 trous noirs', v: iTot('bh'), m: 10 },
  { id: 'g4', c: 5, r: 1, g: 'de', n: 'Quatrième dimension', d: 'Remplir la jauge 4D', v: iTot('g4'), m: 1 },
  { id: 'rw1', c: 5, r: 1, g: 'sablier', n: 'Revenant', d: 'Mourir, et remonter le temps', v: iTot('rw'), m: 1 },
  { id: 'rw15', c: 5, r: 2, g: 'sablier', n: 'Maître du temps', d: 'Remonter le temps 15 fois', v: iTot('rw'), m: 15 },
  // Carrière
  { id: 'n25', c: 6, r: 0, g: 'fusee', n: 'Toujours plus haut', d: 'Jouer 25 parties', v: S => S.n, m: 25 },
  { id: 'n200', c: 6, r: 2, g: 'fusee', n: 'Infatigable', d: 'Jouer 200 parties', v: S => S.n, m: 200 },
  { id: 'km', c: 6, r: 2, g: 'route', n: 'Au long cours', d: 'Parcourir 1 000 km en tout', v: S => S.m, m: 1e6, f: iKm },
  { id: 'sh', c: 6, r: 1, g: 'fusee', n: 'Hangar bien rempli', d: 'Voler avec 10 vaisseaux différents', v: S => Object.keys(S.sh).length, m: 10 },
  { id: 'df1', c: 6, r: 1, g: 'double', n: 'Gant relevé', d: 'Gagner un défi', v: S => S.df[1], m: 1 },
  { id: 'df10', c: 6, r: 2, g: 'double', n: 'Chasseur de fantômes', d: 'Gagner 10 défis', v: S => S.df[1], m: 10 },
];
INF_TR.push({ id: 'inf', c: 6, r: 3, g: 'infini', n: 'Infini', d: 'Débloquer tous les autres trophées', v: S => INF_TR.filter(t => t.id !== 'inf' && S.tr[t.id]).length, m: INF_TR.length });
Object.assign(EL_GL, {
  fusee: 'M12 2c4 4 4 9 3 14H9C8 11 8 6 12 2zM9 12l-4 4v3l4-2M15 12l4 4v3l-4-2M12 8.500v.1M10.500 19l1.500 3 1.500-3', comete: 'M16 5.500a4 4 0 1 0 .01 0M12.500 7L3 14M13 12.500L5 20M16.500 14L12 19', fronde: 'M12 9a3 3 0 1 0 .01 0M3 20C5 10 8 5 13 5s8 5 5 10c-1 2-3 3-5 4M15.500 15.500L13 19l4 1.500',
  chevrons: 'M5 9l7-6 7 6M5 15l7-6 7 6M5 21l7-6 7 6', recycle: 'M4.500 12a7.500 7.500 0 0 1 13-5M19.500 12a7.500 7.500 0 0 1-13 5M18 3v4.500h-4.500M6 21v-4.500h4.500', infini: 'M12 12c-2-3-4-4-6-4a4 4 0 0 0 0 8c2 0 4-1 6-4s4-4 6-4a4 4 0 0 1 0 8c-2 0-4-1-6-4z',
});
const INF_GRD = [[0, 'Rêveur d’étoiles'], [100000, 'Cosmonaute'], [500000, 'Éclaireur'], [2000000, 'Explorateur'], [6000000, 'Navigateur stellaire'], [15000000, 'Commandant'], [40000000, 'Voyageur des confins'], [100000000, 'Maître de l’infini']];
function shipPic(id, w, h) { const c = el('canvas', { width: w * dpr, height: h * dpr, style: `position:static;display:block;flex:none;width:${w}px;height:${h}px` }), g = c.getContext('2d'), main = ctx, k = measureShip(id), u = Math.min((w - 4) / (k.r - k.l), (h - 4) / (k.b - k.t)); ctx = g; try { g.setTransform(dpr, 0, 0, dpr, 0, 0); drawShip(id, w / 2 - (k.l + k.r) / 2 * u, h / 2 - (k.t + k.b) / 2 * u, -Math.PI / 2, u, false, false); } finally { ctx = main; } return c; }
function infStats(tab = 0) {
  const S = iS, T = S.t, mc = modeColors(), cl = mc.inf.rgb, K = stKit(cl, cl.split(',').map(v => Math.round(+v + (255 - v) * 0.45)).join(',')), { A, Z, gr, dim, fm, card, ttl, line, big, bars, bar } = K, t = k => T[k] || 0, km = v => v < 10000 ? `${fm(v)} m` : `${elDec(v / 1000)} km`;
  const fleet = Object.entries(S.sh).filter(([k]) => SHIPS.some(s => s.id === k)).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]), name = k => SHIPS.find(s => s.id === k).name;
  const stats = () => {
    if (!S.n) return [card(el('div', { style: 'font-size:15px;font-weight:800;margin-bottom:6px' }, 'Le ciel t’attend'), el('div', { style: `font-size:13.5px;line-height:1.45;color:${dim}` }, `Lance ta première partie : tout ce que tu fais là-haut sera compté ici.${infBest.m ? ` Ton record de ${fm(infBest.m)} m est toujours là.` : ''}`))];
    const n = S.n, o = [], top = Math.max(infBest.m || 0, S.bm), des = t('cP') + t('cE') + t('cr');
    o.push(card(el('div', { style: 'display:flex;gap:6px' }, big(km(top), 'record', '#ffd60a'), big(String(Math.max(infBest.z || 0, S.zm)), 'zone la plus haute'), big(fm(n), n > 1 ? 'parties' : 'partie')), el('div', { style: 'display:flex;gap:6px;margin-top:12px' }, big(km(S.m / n), 'en moyenne'), big(elDur(S.sec), 'de vol'))));
    o.push(card(ttl('Profil de vol', 'sur 100'), stRadar(K, [['Distance', S.m / n / 60000], ['Vitesse', S.sec ? S.m / S.sec / 700 : 0], ['Frôlements', t('f') / n / 6], ['Gamma', t('gm') / n / 30], ['Destruction', des / n / 6], ['Sang-froid', t('f') ? t('fX') / t('f') * 2 : 0]])));
    o.push(card(ttl('Records'), line('Distance', `${fm(top)} m`, '#ffd60a'), line('Score', `${fm(Math.max(infBest.s || 0, S.top))} pts`, '#ffd60a'), line('Vitesse de pointe', `${fm(t('^v'))} m/s`), line('Plus long vol', elDur(S.bt)), t('^pg') ? line('Plus gros bonus de frôlement', `${fm(t('^pg'))} pts`) : null, line('Frôlements en une partie', fm(S.b.f || 0)), line('Astres détruits en une partie', fm(S.b.cP || 0))));
    { const m = Math.max(...S.fo.map(q => q[1]), 1); o.push(card(ttl('Dernières parties', S.fo.length > 1 ? `les ${S.fo.length} dernières` : ''), el('div', { style: 'display:flex;align-items:flex-end;gap:3px;height:92px' }, [...S.fo].reverse().map(([z, d]) => el('div', { style: 'flex:1;max-width:34px;display:flex;flex-direction:column;align-items:center;gap:3px' }, el('div', { style: `width:100%;height:${Math.max(3, d / m * 72)}px;border-radius:4px 4px 2px 2px;background:${d === m ? gr : 'rgba(255,255,255,.28)'}` }), el('div', { style: `font-size:10px;font-weight:700;color:${dim}` }, String(z))))), el('div', { style: `font-size:11.5px;color:${dim};margin-top:6px` }, 'Hauteur atteinte ; dessous, la zone. La plus récente à la fin'), S.q ? line('Parties quittées en vol', fm(S.q)) : null)); }
    { const E = Object.entries(S.zn).map(([z, v]) => [+z, v]).sort((a, b) => a[0] - b[0]), l = E.filter(q => q[0] < 8).map(([z, v]) => [`Zone ${z}`, v]), p = E.filter(q => q[0] >= 8).reduce((a, q) => a + q[1], 0); if (p) l.push(['Zone 8 et +', p]); o.push(card(ttl('Où s’arrêtent tes vols', `${fm(S.zs)} zone${S.zs > 1 ? 's' : ''} franchie${S.zs > 1 ? 's' : ''}`), bars(l, `rgb(${A})`), Object.keys(S.mo).length ? el('div', { style: 'margin-top:10px' }, el('div', { style: `font-size:12px;font-weight:700;color:${dim};margin-bottom:6px` }, 'Ce qui t’a arrêté'), bars(Object.entries(S.mo).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k[0].toUpperCase() + k.slice(1), v]), `rgb(${Z})`)) : null)); }
    o.push(card(ttl('Pilotage'), line('Frôlements', `${fm(t('f'))} · ${elDec(t('f') / n)} par partie`), line('Frôlements extrêmes', fm(t('fX'))), line('Étoiles frôlées', fm(t('fE'))), line('Ceintures frôlées', fm(t('fC'))), line('Points gagnés en frôlant', fm(t('pg'))), line('Frondes', fm(t('fr'))), line('Vitesse moyenne', S.sec ? `${fm(S.m / S.sec)} m/s` : '—'), line('Temps passé à ×10', elDur(t('x')))));
    o.push(card(ttl('Gamma et boucliers'), line('Propulsions Gamma', fm(t('gb'))), line('Temps sous propulsion', elDur(t('gm'))), line('Boucliers formés', fm(t('sb'))), line('Surpuissances', fm(t('rg'))), line('Pleins par recyclage', fm(t('rc')))));
    o.push(card(ttl('Destruction', `${fm(des)} en tout`), bars([['Astres', t('cP')], ['Étoiles', t('cE')], ['Croiseurs', t('cr')]], `rgb(${A})`), line('Ceintures ouvertes au bouclier', fm(t('ce'))), line('Étoiles traversées à toute vitesse', fm(t('as')))));
    o.push(card(ttl('Trous noirs et 4D'), line('Trous noirs dont tu t’es arraché', fm(t('bh'))), line('Jauges 4D remplies', fm(t('g4'))), line('Retours dans le temps', fm(t('rw')))));
    { const list = el('div'), show = all => { list.replaceChildren(...fleet.slice(0, all ? 99 : 5).map(([k, [m, best, tot]], i) => el('div', { style: 'display:flex;align-items:center;gap:12px;padding:7px 0;border-top:1px solid rgba(255,255,255,.06)' }, shipPic(k, 40, 46), el('div', { style: 'flex:1;min-width:0' }, el('div', { style: 'display:flex;justify-content:space-between;gap:8px;font-size:13.5px;margin-bottom:5px' }, el('b', {}, name(k)), el('span', { style: `color:${dim};white-space:nowrap` }, `${m} partie${m > 1 ? 's' : ''}`)), bar(m / fleet[0][1][0], i ? 'rgba(255,255,255,.45)' : gr, 5), el('div', { style: `font-size:11.5px;color:${dim};margin-top:4px` }, `Record ${km(best)} · ${km(tot / m)} en moyenne`)))), ...(fleet.length > 5 && !all ? [el('button', { style: 'width:100%;margin-top:8px;min-height:40px;font-size:13px', onclick: () => show(true) }, `Voir les ${fleet.length} vaisseaux`)] : [])); }; show(false); o.push(card(ttl('Hangar', `${fleet.length} sur ${SHIPS.length} essayés`), list)); }
    if (S.df[0]) o.push(card(ttl('Défis'), line('Défis gagnés', `${S.df[1]} sur ${S.df[0]} · ${elPct(S.df[1], S.df[0])}`)));
    if (S.d0) o.push(el('div', { style: `font-size:11.5px;text-align:center;color:${dim}` }, `Compté depuis le ${new Date(S.d0).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`)); return o; };
  stWin(K, { pic: shipPic(fleet.length ? fleet[0][0] : shipKind, 100, 66), nom: elNom || 'Pilote inconnu', G: INF_GRD, p: S.pts, TR: INF_TR, CAT: INF_CAT, S, stats, tab });
}

// ===== accueil : le rappel des stats, entre le titre de la carte et ses boutons =====
// Un anneau (l'avancée vers le grade suivant) autour du vaisseau favori, trois chiffres, le grade et les dernières parties en
// petites barres. Tout se remplit pendant que la page arrive sous le doigt
const homePics = {}; // vaisseau favori de chaque mode (image gardée)
function homeRecap(c, pg, mc) {
  const E = pg === 2, S = E ? elS : iS, G = E ? EL_GRD : INF_GRD, TR = E ? EL_TR : INF_TR, f0 = Math.max(0, 1 - Math.abs(homeP - pg)), f = f0 * f0 * (3 - 2 * f0), A = E ? mc.el.rgb : mc.inf.rgb, Z = E ? mc.el.rgb : mc.inf.rgb.split(',').map(v => Math.round(+v + (255 - v) * 0.45)).join(','), GO = '#ffd60a';
  const gi = G.filter(g => S.pts >= g[0]).length - 1, nx = G[gi + 1], k = nx ? (S.pts - G[gi][0]) / (nx[0] - G[gi][0]) : 1, R = 27, x = c.x + 14 + R, y = c.y + 74, gr = (a, b, u) => { const g = ctx.createLinearGradient(a, 0, b, 0); g.addColorStop(0, `rgba(${A},${u})`); g.addColorStop(1, `rgba(${Z},${u})`); return g; };
  let fav = E ? elMine().m : shipKind, m = 0; for (const q in S.sh) if (S.sh[q][0] > m && (E ? CRU_MODELS[q] : SHIPS.some(s => s.id === q))) { m = S.sh[q][0]; fav = q; }
  const key = [fav, E ? elPick.pal + '|' + elPick.sk : '', dpr].join('|'); let P = homePics[pg]; if (!P || P.key !== key) { P = homePics[pg] = E ? elShipPic(+fav, 40, 26) : shipPic(fav, 34, 38); P.key = key; }
  ctx.save(); ctx.textBaseline = 'middle'; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y, R - 2, 0, 7); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
  if (k * f > 0.004) { const a = -Math.PI / 2 + Math.PI * 2 * Math.min(1, k) * f; ctx.strokeStyle = gr(x - R, x + R, 1); ctx.beginPath(); ctx.arc(x, y, R, -Math.PI / 2, a); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * R, y + Math.sin(a) * R, 2.4, 0, 7); ctx.fill(); }
  { const w = P.width / dpr, h = P.height / dpr; ctx.drawImage(P, x - w / 2, y - h / 2, w, h); }
  const L = x + R + 12, w = c.x + c.w - 12 - L, got = stGot(TR, S), fm = v => infFmt(Math.round(v)), top = E ? 0 : Math.max(infBest.m || 0, S.bm), km = top < 10000 ? [fm(top * f), ' m'] : [elDec(top * f / 1000), ' km'];
  const N = E ? [[fm(S.w * f), '', S.w > 1 ? 'victoires' : 'victoire', GO], [fm((S.t.k || 0) * f), '', (S.t.k || 0) > 1 ? 'détruits' : 'détruit', '#fff']] : [[...km, 'record', GO], [fm(Math.max(infBest.z || 0, S.zm) * f), '', 'zone max', '#fff']]; N.push([fm(got * f), `/${TR.length}`, 'trophées', '#fff']);
  const W0 = E ? [1, 1, 1] : [1.35, 0.85, 1], sum = W0.reduce((a, b) => a + b); let u = L;
  N.forEach(([v, un, t, col], i) => { const cw = w * W0[i] / sum, X = u + cw / 2; u += cw; ctx.textAlign = 'left'; const f1 = `800 19px ${FONT}`, f2 = `700 11px ${FONT}`; ctx.font = f1; const a = ctx.measureText(v).width; ctx.font = f2; const b = un ? ctx.measureText(un).width : 0, z = Math.min(1, (cw - 5) / (a + b)); ctx.save(); ctx.translate(X - (a + b) * z / 2, c.y + 53); ctx.scale(z, z); ctx.font = f1; ctx.fillStyle = col; ctx.fillText(v, 0, 0); if (un) { ctx.font = f2; ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillText(un, a, 2.5); } ctx.restore();
    ctx.textAlign = 'center'; ctx.font = `500 11px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.62)'; ctx.fillText(t, X, c.y + 70, cw - 4); });
  const fo = S.fo.slice(0, w < 185 ? 7 : 10).reverse(), by = c.y + 102, bw = 5, gp = 3, fw = fo.length * (bw + gp) - gp; ctx.textAlign = 'left'; ctx.font = `700 12px ${FONT}`; ctx.fillStyle = gr(L, L + w * 0.6, 1); ctx.fillText(S.n ? G[gi][1] : E ? 'Ta première bataille t’attend' : 'Ton premier vol t’attend', L + 4, c.y + 94, w - 8 - (S.n && fo.length ? fw + 10 : 0));
  if (S.n) { const mx = E ? 1 : Math.max(1, ...fo.map(q => q[1])); fo.forEach((q, i) => { const e = E ? (q[1] > 1 ? (q[1] - q[0]) / (q[1] - 1) : 1) : q[1] / mx, h = Math.max(3, 16 * e * f), win = E ? q[0] === 1 : q[1] === mx; ctx.beginPath(); ctx.roundRect(L + w - 4 - fw + i * (bw + gp), by - h, bw, h, 1.8); ctx.fillStyle = win ? GO : `rgba(255,255,255,${0.25 + 0.3 * e})`; ctx.fill(); }); } // (en or : une victoire, ou le plus long des vols)
  ctx.restore();
}
