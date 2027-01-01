// ===== Mode « Élite » : une arène carrée, 6 à 11 croiseurs, chacun pour soi =====
// Accueil : troisième page (titre, carte, choix du croiseur, visites d'un croiseur en vitesse lumière), puis le départ (la fusée rejoint
// le croiseur qui sort de derrière la planète). Arène : mêmes astres, même gravité et mêmes croiseurs que le reste du jeu (index.html,
// infini.js) ; ici, les commandes, la visée, les tirs, les adversaires, le score et l'affichage.

// ----- Réglages -----
let EL_W = 6000, EL_H = 6000, EL_RO = 0;                // l'arène en cours : largeur, hauteur (m) ; rayon si elle est ronde (0 : rectangulaire). Voir EL_AR
const EL_LEN = 360;                                     // longueur d'un croiseur
const EL_VMAX = 38, EL_VAX = 3 * EL_VMAX;               // vitesse de manœuvre, et la plus grande (dans l'axe)
const EL_ACC = [11, 20], EL_BRK = [26, 56];             // réacteurs et freinage (m/s²) : jusqu'à la vitesse de manœuvre, puis au-delà
const EL_WMAX = 0.5, EL_WACC = 0.5, EL_W0 = 0.35;       // rotation : vitesse (rad/s) lancé, mise en route, part qui reste à l'arrêt
const EL_VIR = 1.3;                                     // la course suit le nez (rad/s)
const EL_CHARGE = 2;                                    // charge du laser et de la boule, après l'appui (s)
const elRld = md => ARM[+md].rl * (elAr.rl || 1);       // après un tir, avant de pouvoir viser et tirer à nouveau avec la même arme (s), selon l'arène. Chacune a sa recharge (voir armes.js)
const EL_TEST = 1;                                      // adversaires : temps pour tirer une fois quelque chose trouvé (s)
const EL_FOES = [5, 10];                                // nombre d'adversaires, tiré au hasard à chaque partie (réglage « Aléatoire »)
// réglages choisis avant la partie, gardés en mémoire : d = difficulté (0 : très simple, 1 : normal, 2 : très complexe), n = nombre de joueurs, soi compris (1 : aléatoire)
const EL_DIF = ['Très simple', 'Normal', 'Très complexe'], elSet = { d: 1, n: 1, a: -1 }; // a : l'arène (son rang dans EL_AR), -1 : aléatoire
try { const q = JSON.parse(localStorage.getItem('orbite-elite-reglages') || '{}'); if ([0, 1, 2].includes(q.d)) elSet.d = q.d; if (Number.isInteger(q.n) && q.n >= 1 && q.n <= EL_FOES[1] + 1) elSet.n = q.n; if (Number.isInteger(q.a) && q.a >= -1 && q.a < 10) elSet.a = q.a; } catch (e) {}
const EL_DBL = 2;                                       // joueur : temps pour le second appui, qui tire même si rien n'est en face (s)
const EL_BH = 9;                                        // trou noir : portée de sa décomposition (en rayons)
// ce qui distingue les niveaux : temps de réflexion et de réaction, précision, adresse, vitesse quand rien ne gêne (go), et l'usage de Gamma
// (gam : chances d'esquiver un tir ainsi, gt : combien de temps avant le tir il réagit, gc : chances d'éviter une collision ainsi)
const EL_BOTS = [ // simple, moyen, difficile, complexe
  { n: 'simple', think: 0.9, react: [0.6, 0.95], miss: 9, turn: 0.6, evade: Infinity, side: 0, R: 480, go: 1, gam: 0.15, gt: 1, gc: 0, pts: 500 },
  { n: 'moyenne', think: 0.6, react: [0.4, 0.8], miss: 5, turn: 0.78, evade: 0.9, side: 0.3, R: 520, go: 1.7, gam: 0.45, gt: 1.3, gc: 0.4, pts: 750 },
  { n: 'difficile', think: 0.35, react: [0.2, 0.5], miss: 2, turn: 0.92, evade: 0.5, side: 0.6, R: 560, go: 2.3, gam: 0.8, gt: 1.7, gc: 0.85, pts: 1000 },
  { n: 'complexe', think: 0.2, react: [0.05, 0.25], miss: 0.5, turn: 1, evade: 0.2, side: 0.85, R: 600, go: 2.9, gam: 1, gt: 1.95, gc: 1, pts: 1500 },
];
const EL_LASER = [...CRU_LASER, '190,110,255', '255,110,200', '255,235,110', '235,245,255'];
// couleurs et motifs en plus, propres à ce mode (peintures de guerre, Grèce antique, Nord) : à la suite de ceux des croiseurs des autres modes
const EL_PALX = [ // coque claire, coque, sombre, lumières, peinture
  ['188,138,78', '142,98,52', '66,42,26', '255,190,90', '176,28,26'], ['206,202,194', '166,160,152', '82,78,76', '255,150,90', '158,22,24'], ['176,134,70', '128,92,44', '58,40,22', '255,220,140', '34,62,104'], ['122,28,28', '84,18,20', '34,10,12', '255,120,60', '228,214,190'], ['226,184,84', '186,142,52', '92,64,24', '255,245,190', '110,20,24'],
  ['236,232,224', '204,198,188', '120,112,104', '255,220,140', '204,156,56'], ['58,64,62', '38,43,42', '16,20,19', '110,255,150', '60,214,120'], ['222,232,246', '176,192,216', '88,104,134', '255,235,150', '222,172,58'], ['52,44,44', '34,28,28', '14,11,12', '255,110,30', '236,70,22'], ['150,170,186', '110,130,148', '52,64,78', '160,230,255', '172,34,34'],
  ['64,88,108', '44,64,82', '20,31,43', '150,220,255', '214,226,232'], ['86,52,40', '60,35,28', '27,16,14', '255,160,50', '255,136,32'], ['70,164,172', '46,124,136', '20,60,72', '220,255,250', '244,240,226'], ['88,116,62', '62,86,44', '29,42,22', '255,230,130', '218,178,72'], ['108,44,104', '78,30,78', '36,13,40', '255,200,120', '226,178,72'],
  ['202,112,62', '166,82,42', '78,36,20', '255,220,170', '24,18,18'], ['46,40,38', '30,26,25', '12,10,10', '255,190,130', '208,108,54'], ['214,120,110', '176,86,82', '88,38,42', '255,230,210', '250,240,228'], ['54,92,64', '36,66,46', '16,32,23', '190,255,170', '196,60,40'], ['196,206,214', '96,104,116', '24,27,34', '255,80,70', '14,16,22'],
  ['48,84,176', '26,48,122', '10,20,58', '255,214,120', '222,178,74'], ['44,42,44', '24,23,26', '9,9,11', '255,206,110', '206,160,66'], ['116,168,148', '76,122,108', '32,58,52', '190,255,226', '164,96,52'], ['92,22,26', '56,12,17', '20,5,8', '255,90,60', '188,190,196'], ['34,74,86', '20,48,62', '8,20,30', '110,255,186', '132,92,210'], ['78,44,92', '48,26,64', '19,10,30', '255,176,84', '255,98,60'], ['236,240,244', '170,178,188', '70,78,90', '255,70,60', '36,40,48'], ['224,158,62', '172,104,30', '74,40,12', '255,240,180', '46,26,20'], ['58,62,68', '40,43,49', '20,22,26', '255,60,50', '84,90,98'], ['142,138,164', '96,98,136', '42,44,74', '190,220,255', '216,140,80'],
];
const EL_PAL = [...CRU_PAL, ...EL_PALX], EL_PAL_LABEL = [...CRU_PAL_LABEL, 'Sparte', 'Cendre', 'Hoplite', 'Sang', 'Or', 'Marbre', 'Hadès', 'Olympe', 'Fureur', 'Givre', 'Fjord', 'Braise', 'Égée', 'Olivier', 'Pourpre', 'Terre cuite', 'Amphore', 'Corail', 'Forêt', 'Phalange', 'Lapis', 'Onyx', 'Vert-de-gris', 'Sang noir', 'Boréal', 'Supernova', 'Mercure', 'Ambre', 'Furtif', 'Titane'];
const EL_SKINX = ['Peinture de guerre', 'Lambda', 'Bouclier', 'Méandre', 'Griffures', 'Crinière', 'Laurier', 'Runes', 'Éclairs', 'Œil de trière', 'Entrelacs', 'Vagues', 'Tigre', 'Écailles', 'Soleil', 'Lances', 'Éclaboussures', 'Crocs', 'Cercle de runes', 'Triskèle', 'Hiéroglyphes', 'Boussole runique', 'Lave', 'Plumes', 'Tridents', 'Chaînes', 'Cicatrices', 'Œil d’Horus', 'Palmettes', 'Mailles', 'Cuirasse', 'Ailes', 'Éclipse', 'Nœuds nordiques', 'Cloisonné', 'Disque ailé', 'Monolithe', 'Plasma', 'Némès', 'Arbre-monde', 'Brûlé', 'Flotte'], EL_SKIN = [...CRU_SKIN, ...EL_SKINX];
// un motif, tracé à la taille demandée (nez à droite) ; w, h : longueur et largeur du croiseur
function elMotif(g, w, h, n, P, acc, seed) {
  const R = mulberry32(seed * 7 + n * 131 + 5), rd = (a, b) => a + R() * (b - a), cy = h / 2, A = `rgb(${acc})`, D = `rgb(${P[2]})`, q = Math.min(h, w * 0.45), PI = Math.PI;
  g.lineCap = 'round'; g.lineJoin = 'round'; g.fillStyle = g.strokeStyle = A;
  const line = (p, lw, close) => { g.lineWidth = lw; g.beginPath(); p.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); if (close) g.closePath(); g.stroke(); }, poly = p => { g.beginPath(); p.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
  const brush = (f, lw) => { const N = Math.max(5, Math.round(lw / (w / 170))); for (let k = 0; k < N; k++) { const o = (k / (N - 1) - 0.5) * lw, a = R() * 0.07, b = 1 - R() * 0.13, p = []; for (let t = 0; t <= 20; t++) { const u = a + (b - a) * t / 20, [x, y] = f(u), [x2, y2] = f(u + 0.01), l = Math.hypot(x2 - x, y2 - y) || 1; p.push([x - (y2 - y) / l * o, y + (x2 - x) / l * o]); } line(p, lw / N * rd(1, 1.9)); } }; // un coup de pinceau : des poils côte à côte, aux bouts inégaux
  const two = f => { f(); g.save(); g.translate(0, h); g.scale(1, -1); f(); g.restore(); }; // des deux côtés de l'axe
  if (n === 0) { // un long trait courbe du nez à l'arrière, et deux autres en travers
    brush(u => [w * (0.98 - 0.9 * u), cy - q * 0.2 + q * 0.42 * Math.sin(u * 3.6 - 0.5)], q * 0.2); brush(u => [w * (0.5 - 0.1 * u), h * (0.02 + 0.96 * u)], q * 0.12); brush(u => [w * (0.41 - 0.1 * u), h * (0.05 + 0.9 * u)], q * 0.07); brush(u => [w * (0.8 - 0.05 * u), h * (0.2 + 0.6 * u)], q * 0.08);
  } else if (n === 1) { // le Λ, pointé vers le nez, répété
    for (const [x, s] of [[0.6, 1], [0.24, 0.62], [0.9, 0.42]]) { const X = w * x, S = q * 0.52 * s; g.lineCap = 'butt'; g.lineJoin = 'miter'; line([[X - S * 0.9, cy - S * 0.88], [X + S * 0.55, cy], [X - S * 0.9, cy + S * 0.88]], S * 0.36); }
  } else if (n === 2) { // boucliers ronds
    for (const [x, s] of [[0.5, 1], [0.17, 0.55], [0.8, 0.55]]) { const X = w * x, r = q * 0.44 * s; g.fillStyle = A; g.beginPath(); g.arc(X, cy, r, 0, 7); g.fill(); g.strokeStyle = D; g.lineWidth = r * 0.09; for (const k of [0.84, 0.62]) { g.beginPath(); g.arc(X, cy, r * k, 0, 7); g.stroke(); } g.strokeStyle = `rgb(${P[0]})`; g.lineCap = 'butt'; g.lineJoin = 'miter'; line([[X - r * 0.36, cy - r * 0.36], [X + r * 0.34, cy], [X - r * 0.36, cy + r * 0.36]], r * 0.16); }
  } else if (n === 3) { // frise grecque
    const s = Math.max(q * 0.27, w / 26), lw = s * 0.15; g.lineCap = 'butt'; g.lineJoin = 'miter'; for (const y0 of h > s * 6.5 ? [cy - s * 2.6, cy - s * 0.5, cy + s * 1.6] : h > s * 3.2 ? [cy - s * 1.35, cy + s * 0.35] : [cy - s * 0.5]) { for (let x = -s * 0.3; x < w; x += s * 1.25) line([[x, y0 + s], [x, y0], [x + s, y0], [x + s, y0 + s * 0.72], [x + s * 0.36, y0 + s * 0.72], [x + s * 0.36, y0 + s * 0.38], [x + s * 0.68, y0 + s * 0.38]], lw); line([[0, y0 + s], [w, y0 + s]], lw); line([[0, y0 - s * 0.26], [w, y0 - s * 0.26]], lw * 0.8); }
  } else if (n === 4) { // coups de griffes
    for (const [x, s] of [[0.68, 1], [0.27, 0.8]]) for (let k = 0; k < 4; k++) { const X = w * x + (k - 1.5) * q * 0.2 * s, L = h * 0.44 * s * (1 - Math.abs(k - 1.4) * 0.16), t = q * 0.055 * s, sl = q * 0.2 * s, p = [], b = []; for (let i = 0; i <= 12; i++) { const u = i / 12, e = Math.sin(PI * Math.min(1, u * 0.93 + 0.05)) * t * rd(0.75, 1.25), cx = X + sl * (0.5 - u) + Math.sin(u * 3) * q * 0.05, y = cy - L + 2 * L * u; p.push([cx - e, y]); b.unshift([cx + e, y]); } poly([...p, ...b]); }
  } else if (n === 5) { // la crinière d'un casque : un cimier sur l'axe, et ses crins
    const x0 = w * 0.1, x1 = w * 0.9, N = 46; for (let k = 0; k <= N; k++) { const u = k / N, x = x0 + (x1 - x0) * u, L = q * 0.4 * Math.sin(PI * (0.12 + 0.8 * u)) * rd(0.86, 1.08); two(() => line([[x, cy], [x - L * 0.55, cy - L]], w / N * 0.42)); } g.strokeStyle = D; line([[x0 - q * 0.03, cy], [x1, cy]], q * 0.1); g.strokeStyle = `rgb(${P[3]})`; line([[x0, cy], [x1, cy]], q * 0.025);
  } else if (n === 6) { // branches de laurier
    const leaf = (x, y, a, l) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -l * 0.34, l, 0); g.quadraticCurveTo(l * 0.5, l * 0.34, 0, 0); g.fill(); g.restore(); }, Y = u => cy - q * (0.3 - 0.2 * Math.abs(2 * u - 1) ** 2); two(() => { const p = []; for (let k = 0; k <= 24; k++) p.push([w * (0.06 + 0.88 * k / 24), Y(k / 24)]); line(p, q * 0.022); for (let k = 0; k < 15; k++) { const u = (k + 0.5) / 15, x = w * (0.06 + 0.88 * u), l = q * 0.19; leaf(x, Y(u), -0.75, l); leaf(x + l * 0.2, Y(u), 0.7, l); } });
  } else if (n === 7) { // runes : des signes faits de traits droits, sur une bande sombre
    const S = q * 0.36, st = S * 0.92, G = [[[0, 0, 0, 1], [0, 0, 0.6, 0.3], [0.6, 0.3, 0, 0.55]], [[0, 0, 0, 1], [0, 0.1, 0.6, 0.4], [0, 0.45, 0.6, 0.75]], [[0.3, 0, 0.3, 1], [0, 0.3, 0.3, 0], [0.6, 0.3, 0.3, 0]], [[0, 0, 0.6, 1], [0.6, 0, 0, 1]], [[0, 0, 0, 1], [0.6, 0, 0.6, 1], [0, 0.35, 0.6, 0.65]], [[0.6, 0, 0, 0.5], [0, 0.5, 0.6, 1]], [[0, 0, 0, 1], [0, 0, 0.6, 0.5], [0.6, 0.5, 0, 0.5], [0, 0.5, 0.6, 1]], [[0.3, 0, 0.3, 1], [0, 0.35, 0.6, 0.65]], [[0, 0, 0, 1], [0.6, 0, 0.6, 1], [0, 0, 0.6, 0.5], [0.6, 0, 0, 0.5]]]; g.fillStyle = D; g.fillRect(0, cy - S * 0.78, w, S * 1.56); g.lineCap = 'butt'; g.strokeStyle = A; two(() => line([[0, cy - S * 0.78], [w, cy - S * 0.78]], S * 0.1)); let last = -1; for (let x = w * 0.04; x < w * 0.97; x += st) { let k = Math.floor(R() * G.length); if (k === last) k = (k + 1) % G.length; last = k; g.strokeStyle = `rgb(${P[3]})`; for (const [a, b, c, d] of G[k]) line([[x + a * S, cy - S * 0.5 + b * S], [x + c * S, cy - S * 0.5 + d * S]], S * 0.13); }
  } else if (n === 8) { // éclairs vers l'avant
    two(() => { for (const [x, s] of [[0.32, 1], [0.74, 0.7]]) { const X = w * x, Y = cy - q * 0.24 * s, L = q * 0.62 * s, t = q * 0.09 * s; poly([[X - L, Y - t * 1.5], [X - L * 0.05, Y - t * 0.9], [X - L * 0.2, Y + t * 0.35], [X + L * 0.95, Y + t * 1.6], [X - L * 0.12, Y + t * 1.75], [X + L * 0.08, Y + t * 0.55]]); } }); g.lineJoin = 'miter'; const p = []; for (let k = 0; k <= 14; k++) p.push([w * k / 14, cy + (k % 2 ? 1 : -1) * q * 0.045]); line(p, q * 0.045);
  } else if (n === 9) { // l'œil peint à la proue des navires grecs, et la ligne de flottaison
    two(() => { const X = w * 0.76, Y = cy - Math.min(q * 0.2, h * 0.17), r = q * 0.17; g.fillStyle = `rgb(${P[0]})`; g.beginPath(); g.moveTo(X - r * 2, Y); g.quadraticCurveTo(X, Y - r * 1.8, X + r * 1.7, Y); g.quadraticCurveTo(X, Y + r * 1.4, X - r * 2, Y); g.fill(); g.strokeStyle = D; g.lineWidth = r * 0.24; g.stroke(); g.fillStyle = A; g.beginPath(); g.arc(X, Y - r * 0.05, r * 0.7, 0, 7); g.fill(); g.fillStyle = D; g.beginPath(); g.arc(X, Y - r * 0.05, r * 0.33, 0, 7); g.fill(); g.strokeStyle = A; line([[X - r * 2, Y], [X - r * 3.4, Y - r * 0.7]], r * 0.3); line([[0, cy - q * 0.3], [w * 0.5, cy - q * 0.3]], q * 0.05); line([[0, cy - q * 0.2], [w * 0.44, cy - q * 0.2]], q * 0.025); });
  } else if (n === 10) { // entrelacs : deux tresses
    const am = q * 0.2, T = q * 0.95, f = (s, x) => cy + s * am * Math.sin(x / T * 2 * PI), dr = (s, a, b) => { const p = []; for (let x = a; x <= b; x += w / 160) p.push([x, f(s, x)]); if (p.length > 1) { g.strokeStyle = D; line(p, q * 0.15); g.strokeStyle = A; line(p, q * 0.092); } }; g.lineCap = 'butt'; dr(1, 0, w); dr(-1, 0, w); for (let k = 0; k * T / 2 < w; k += 2) dr(1, Math.max(0, k * T / 2 - T * 0.13), k * T / 2 + T * 0.13); g.strokeStyle = A; two(() => line([[0, cy - q * 0.33], [w, cy - q * 0.33]], q * 0.035));
  } else if (n === 11) { // vagues qui déferlent (frise)
    const s = q * 0.3; two(() => { for (let x = -s * 0.5; x < w; x += s * 1.15) { const p = []; for (let k = 0; k <= 26; k++) { const a = -PI * 0.9 + k / 26 * PI * 2.35, r = s * 0.4 * (1 - k / 26 * 0.78); p.push([x + s * 0.55 + Math.cos(a) * r, cy - s * 0.78 + Math.sin(a) * r]); } line(p, s * 0.14); line([[x - s * 0.02, cy - s * 0.32], [x + s * 0.17, cy - s * 0.9]], s * 0.13); } line([[0, cy - s * 0.26], [w, cy - s * 0.26]], s * 0.13); });
  } else if (n === 12) { // rayures de fauve
    two(() => { for (let k = 0; k < 11; k++) { const x = w * (0.05 + k * 0.087) + rd(-1, 1) * w * 0.012, L = h * rd(0.3, 0.46), t = w * rd(0.012, 0.022), b = q * rd(0.08, 0.2); poly([[x - t, 0], [x + t, 0], [x + t * 0.9 - b * 0.5, L * 0.5], [x - b, L], [x - t * 0.9 - b * 0.4, L * 0.5]]); } });
  } else if (n === 13) { // écailles d'armure
    const s = Math.max(q * 0.17, w / 34); let r = 0; for (let x = -s; x < w + s; x += s * 0.62, r++) for (let y = (r % 2 ? 0 : -s * 0.55); y < h + s; y += s * 1.1) { g.fillStyle = (r + Math.round(y / s)) % 5 === 0 ? `rgb(${P[1]})` : A; g.strokeStyle = D; g.lineWidth = s * 0.11; g.beginPath(); g.arc(x - s * 0.2, y, s * 0.6, PI * 0.5, PI * 1.5); g.lineTo(x + s * 0.4, y - s * 0.6); g.lineTo(x + s * 0.4, y + s * 0.6); g.closePath(); g.fill(); g.stroke(); }
  } else if (n === 14) { // soleil à rayons
    for (const [X, s] of [[0.48, 1], [0.13, 0.42], [0.86, 0.42]]) { const x = w * X, r = q * 0.62 * s; for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * PI, l = k % 2 ? r * 0.74 : r, e = 0.17; poly([[x + Math.cos(a - e) * r * 0.36, cy + Math.sin(a - e) * r * 0.36], [x + Math.cos(a) * l, cy + Math.sin(a) * l], [x + Math.cos(a + e) * r * 0.36, cy + Math.sin(a + e) * r * 0.36]]); } g.beginPath(); g.arc(x, cy, r * 0.27, 0, 7); g.fill(); g.strokeStyle = D; g.lineWidth = r * 0.05; g.beginPath(); g.arc(x, cy, r * 0.17, 0, 7); g.stroke(); g.strokeStyle = A; }
  } else if (n === 15) { // deux lances croisées, et une le long de l'axe
    const sp = (x0, y0, x1, y1, t) => { const a = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0); g.save(); g.translate(x0, y0); g.rotate(a); g.lineCap = 'butt'; line([[0, 0], [l - t * 5, 0]], t); poly([[l - t * 6.5, 0], [l - t * 4.6, -t * 1.7], [l, 0], [l - t * 4.6, t * 1.7]]); g.fillStyle = D; g.fillRect(l * 0.42, -t * 0.8, l * 0.1, t * 1.6); g.fillStyle = A; g.restore(); }, t = q * 0.05, m = Math.min(h * 0.42, q * 0.45); sp(w * 0.05, cy, w * 0.98, cy, t * 1.2); sp(w * 0.12, cy - m, w * 0.82, cy + m, t); sp(w * 0.12, cy + m, w * 0.82, cy - m, t);
  } else if (n === 16) { // éclaboussures
    for (let k = 0; k < 9; k++) { const x = rd(0.05, 0.95) * w, y = cy + rd(-0.42, 0.42) * h, r = q * rd(0.05, 0.14), a0 = rd(0, 7), p = []; for (let i = 0; i < 22; i++) { const a = i / 22 * 2 * PI, l = r * (i % 3 ? rd(0.7, 1) : rd(1, 1.9)); p.push([x + Math.cos(a) * l, y + Math.sin(a) * l]); } poly(p); for (let i = 0; i < 12; i++) { const a = a0 + rd(-0.7, 0.7), d = r * rd(1.4, 4.5), s = r * rd(0.06, 0.24); g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, s * 1.7, s, a, 0, 7); g.fill(); } }
  } else if (n === 17) { // une gueule à la proue
    two(() => { g.fillStyle = A; poly([[w * 0.5, cy - q * 0.02], [w * 0.62, cy - q * 0.4], [w, cy - q * 0.4], [w, cy]]); g.fillStyle = `rgb(${P[0]})`; for (let k = 0; k < 6; k++) { const x = w * (0.62 + k * 0.064), s = q * 0.2 * (1 - k * 0.09); poly([[x - w * 0.032, cy - s * 1.15], [x + w * 0.032, cy - s * 1.15], [x - w * 0.004, cy - s * 0.1]]); } g.fillStyle = A; g.strokeStyle = A; for (let k = 0; k < 4; k++) line([[w * (0.46 - k * 0.09), cy - q * 0.08], [w * (0.4 - k * 0.09), cy - q * 0.4]], q * 0.045); });
  } else if (n === 18) { // cercle de runes
    const X = w * 0.5, r = q * 0.46, dk = (l, c) => { g.fillStyle = c; g.beginPath(); g.arc(X, cy, l, 0, 7); g.fill(); }, S = [[[0, 0, 0, 1], [0, 0.1, 0.55, 0.4], [0, 0.45, 0.55, 0.7]], [[0.28, 0, 0.28, 1], [0, 0.3, 0.28, 0], [0.56, 0.3, 0.28, 0]], [[0, 0, 0, 1], [0.5, 0, 0.5, 1], [0, 0.35, 0.5, 0.65]], [[0, 0, 0, 1], [0, 0.3, 0.5, 0.5], [0.5, 0.5, 0, 0.7]], [[0, 0, 0.5, 1], [0.5, 0, 0, 1]]]; dk(r * 1.08, A); dk(r, D); g.strokeStyle = A; g.lineWidth = r * 0.05; g.beginPath(); g.arc(X, cy, r * 0.6, 0, 7); g.stroke(); for (let k = 0; k < 12; k++) { g.save(); g.translate(X, cy); g.rotate(k / 12 * 2 * PI); g.strokeStyle = `rgb(${P[3]})`; for (const [a, b, c, d] of S[k % 5]) line([[r * (0.93 - b * 0.25), r * (a - 0.27) * 0.3], [r * (0.93 - d * 0.25), r * (c - 0.27) * 0.3]], r * 0.045); g.restore(); } g.strokeStyle = A; for (let k = 0; k < 4; k++) { const a = k * PI / 4; line([[X - Math.cos(a) * r * 0.5, cy - Math.sin(a) * r * 0.5], [X + Math.cos(a) * r * 0.5, cy + Math.sin(a) * r * 0.5]], r * 0.05); } two(() => { line([[0, cy - q * 0.05], [X - r * 1.1, cy - q * 0.05]], q * 0.03); line([[X + r * 1.1, cy - q * 0.05], [w, cy - q * 0.05]], q * 0.03); });
  } else if (n === 19) { // triskèles
    for (const [x0, s] of [[0.5, 1], [0.15, 0.5], [0.83, 0.5]]) { const X = w * x0, r = q * 0.44 * s; g.strokeStyle = A; for (let k = 0; k < 3; k++) { const p = []; for (let i = 0; i <= 44; i++) { const u = i / 44, a = k * 2 * PI / 3 + u * 0.9, c = r * 0.52, e = Math.min(1, u * 4), b = k * 2 * PI / 3 + PI + 0.6 + (u - 0.2) * PI * 3.6, l = r * 0.46 * (1 - Math.max(0, u - 0.2) * 1.15); const cx = X + Math.cos(k * 2 * PI / 3) * c, cz = cy + Math.sin(k * 2 * PI / 3) * c; p.push([X + (cx + Math.cos(b) * l - X) * e, cy + (cz + Math.sin(b) * l - cy) * e]); } line(p, r * 0.1); } g.lineWidth = r * 0.055; g.beginPath(); g.arc(X, cy, r * 1.08, 0, 7); g.stroke(); }
  } else if (n === 20) { // hiéroglyphes : colonnes de signes gravés
    const s = q * 0.15, lum = `rgb(${P[3]})`, sg = (x, y, k) => { const u = s * 0.36; g.lineWidth = s * 0.13; g.beginPath(); if (k === 0) { g.arc(x, y, u, 0, 7); g.moveTo(x + u * 0.3, y); g.arc(x, y, u * 0.3, 0, 7); } else if (k === 1) { g.moveTo(x - u, y - u); g.lineTo(x + u, y - u); g.moveTo(x, y - u); g.lineTo(x, y + u); g.moveTo(x - u * 0.6, y + u); g.lineTo(x + u * 0.6, y + u); } else if (k === 2) { for (const d of [-0.6, 0.1, 0.8]) { g.moveTo(x - u, y + u * d); g.lineTo(x - u * 0.33, y + u * (d - 0.4)); g.lineTo(x + u * 0.33, y + u * d); g.lineTo(x + u, y + u * (d - 0.4)); } } else if (k === 3) { g.moveTo(x - u, y + u); g.lineTo(x - u * 0.2, y - u); g.lineTo(x + u, y + u); g.closePath(); } else if (k === 4) { g.rect(x - u, y - u * 0.7, u * 2, u * 1.4); g.moveTo(x, y - u * 0.7); g.lineTo(x, y + u * 0.7); } else if (k === 5) { g.moveTo(x - u, y + u); g.lineTo(x - u, y - u * 0.4); g.quadraticCurveTo(x - u * 0.2, y - u * 1.3, x + u * 0.4, y - u * 0.3); g.lineTo(x + u, y + u); } else { g.moveTo(x - u, y); g.quadraticCurveTo(x, y - u * 1.1, x + u, y); g.quadraticCurveTo(x, y + u * 1.1, x - u, y); } g.stroke(); };
    g.fillStyle = D; for (const y of [cy - s * 2.1, cy, cy + s * 2.1]) g.fillRect(0, y - s * 0.72, w, s * 1.44); for (const [y, c] of [[cy - s * 2.1, A], [cy, lum], [cy + s * 2.1, A]]) { g.strokeStyle = c; for (let x = s * 0.8; x < w; x += s * 1.12) sg(x, y, Math.floor(R() * 7)); } g.strokeStyle = A; g.lineCap = 'butt'; for (const y of [-2.95, -1.25, 1.25, 2.95]) line([[0, cy + s * y], [w, cy + s * y]], s * 0.08);
  } else if (n === 21) { // boussole runique : huit branches fourchues
    const X = w * 0.5, r = q * 0.47; g.lineCap = 'butt'; for (const [c, k] of [[D, 0.12], [A, 0.05]]) { g.strokeStyle = c; for (let i = 0; i < 8; i++) { const a = i * PI / 4, C = Math.cos(a), S = Math.sin(a), t = (u, v) => [X + (u * C - v * S) * r, cy + (u * S + v * C) * r]; line([t(0.1, 0), t(1, 0)], r * k); if (i % 2) for (const u of [0.42, 0.56, 0.7]) line([t(u, -0.13), t(u, 0.13)], r * k * 0.85); for (const s of [-1, 1]) line(i % 2 ? [t(0.8, 0), t(1, s * 0.17)] : [t(0.98, s * 0.2), t(0.74, s * 0.2), t(0.66, 0)], r * k * 0.9); } g.lineWidth = r * k; g.beginPath(); g.arc(X, cy, r * 0.22, 0, 7); g.stroke(); } two(() => { for (const x of [0.04, 0.09, 0.14]) line([[w * x, cy - q * 0.3], [w * (x + 0.035), cy], [w * x, cy + q * 0.3]], q * 0.035); });
  } else if (n === 22) { // fissures de lave
    const br = (x, y, a, l, z, O) => { const p = [[x, y]]; for (let k = 0; k < 6; k++) { a += rd(-0.55, 0.55); x += Math.cos(a) * l; y += Math.sin(a) * l; p.push([x, y]); if (z && k % 2) br(x, y, a + (R() < 0.5 ? 1 : -1) * rd(0.6, 1.2), l * 0.62, z - 1, O); } O.push([p, z]); }, O = []; for (const [X, Y, a] of [[0.9, 0.5, PI], [0.5, 0.42, 2.8], [0.06, 0.55, -0.1]]) br(w * X, h * Y, a, q * 0.2, 1, O); for (const [c, k, al] of [['12,8,8', 0.13, 0.85], ['255,74,10', 0.075, 0.95], ['255,196,96', 0.03, 1]]) { g.globalAlpha = al; g.strokeStyle = `rgb(${c})`; for (const [p, z] of O) line(p, q * k * (0.4 + z * 0.3)); } g.globalAlpha = 1;
  } else if (n === 23) { // plumes
    const s = Math.max(q * 0.24, w / 22); let i = 0; for (let x = s * 0.2; x < w + s; x += s * 0.62, i++) for (let y = cy - Math.ceil(h / s) * s * 0.5 + (i & 1 ? s * 0.25 : 0); y < h + s; y += s * 0.5) { g.fillStyle = i % 4 === 0 ? `rgb(${P[0]})` : i % 2 ? A : `rgb(${P[1]})`; g.strokeStyle = D; g.lineWidth = s * 0.045; g.beginPath(); g.moveTo(x, y - s * 0.2); g.quadraticCurveTo(x - s * 0.8, y - s * 0.24, x - s * 1.1, y); g.quadraticCurveTo(x - s * 0.8, y + s * 0.24, x, y + s * 0.2); g.closePath(); g.fill(); g.stroke(); line([[x, y], [x - s * 1, y]], s * 0.035); }
  } else if (n === 24) { // tridents
    const tr = (x, y, l, t) => { line([[x, y], [x + l, y]], t); g.lineJoin = 'round'; line([[x + l * 0.92, y - l * 0.17], [x + l * 0.68, y - l * 0.17], [x + l * 0.6, y], [x + l * 0.68, y + l * 0.17], [x + l * 0.92, y + l * 0.17]], t); for (const [a, b] of [[1.06, 0], [0.98, -0.17], [0.98, 0.17]]) poly([[x + l * a + t * 1.6, y + l * b], [x + l * a - t * 1.4, y + l * b - t * 1.5], [x + l * a - t * 1.4, y + l * b + t * 1.5]]); }; g.lineCap = 'butt'; tr(w * 0.06, cy, w * 0.82, q * 0.06); two(() => tr(w * 0.08, cy - q * 0.32, w * 0.42, q * 0.035));
  } else if (n === 25) { // chaînes croisées
    const ch = (x0, y0, x1, y1, s) => { const L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), m = Math.ceil(L / (s * 1.3)); g.save(); g.translate(x0, y0); g.rotate(a); for (const [c, k] of [[D, 0.62], [A, 0.32]]) { g.strokeStyle = c; g.lineWidth = s * k; for (let i = 0; i < m; i++) { g.beginPath(); if (i % 2) { g.moveTo(i * s * 1.3 - s * 0.65, 0); g.lineTo(i * s * 1.3 + s * 0.65, 0); } else g.ellipse(i * s * 1.3, 0, s * 0.95, s * 0.52, 0, 0, 7); g.stroke(); } } g.restore(); }, s = q * 0.105; ch(0, h * 0.04, w * 0.62, h * 0.98, s); ch(0, h * 0.96, w * 0.62, h * 0.02, s); ch(w * 0.5, cy, w, cy, s);
  } else if (n === 26) { // cicatrices : l'acier entaillé, mis à nu
    for (let k = 0; k < 26; k++) { const x = rd(0, 1) * w, y = rd(0.05, 0.95) * h, a = (k % 5 ? -0.75 : 0.7) + rd(-0.25, 0.25), l = q * rd(0.12, k < 5 ? 0.75 : 0.36), t = q * rd(0.007, 0.015) * (k < 5 ? 1.9 : 1), C = Math.cos(a), S = Math.sin(a); for (const [c, o, m] of [[D, t * 0.9, 1.7], [k < 5 ? A : `rgb(${P[0]})`, 0, 1]]) { g.fillStyle = c; poly([[x - C * l / 2 + o, y - S * l / 2 + o], [x - S * t * m + o, y + C * t * m + o], [x + C * l / 2 + o, y + S * l / 2 + o], [x + S * t * m + o, y - C * t * m + o]]); } }
  } else if (n === 27) { // l'œil d'Horus
    const X = w * 0.55, r = Math.min(q * 0.34, h * 0.42); g.lineCap = 'round'; for (const [c, k] of [[D, 0.32], [A, 0.17]]) { g.strokeStyle = c; g.lineWidth = r * k; g.beginPath(); g.moveTo(X + r * 1.35, cy + r * 0.05); g.quadraticCurveTo(X + r * 0.2, cy - r * 0.85, X - r * 1.5, cy + r * 0.02); g.quadraticCurveTo(X + r * 0.1, cy + r * 0.62, X + r * 1.35, cy + r * 0.05); g.moveTo(X + r * 1.45, cy - r * 0.35); g.quadraticCurveTo(X + r * 0.2, cy - r * 1.35, X - r * 1.75, cy - r * 0.42); g.moveTo(X + r * 0.35, cy + r * 0.5); g.lineTo(X + r * 0.42, cy + r * 1.3); g.moveTo(X - r * 0.1, cy + r * 0.48); g.quadraticCurveTo(X - r * 0.7, cy + r * 1.15, X - r * 1.5, cy + r * 1.1); g.quadraticCurveTo(X - r * 1.95, cy + r * 1.02, X - r * 1.75, cy + r * 0.72); g.quadraticCurveTo(X - r * 1.5, cy + r * 0.6, X - r * 1.45, cy + r * 0.82); g.stroke(); } g.fillStyle = `rgb(${P[3]})`; g.beginPath(); g.arc(X + r * 0.05, cy - r * 0.05, r * 0.3, 0, 7); g.fill(); g.fillStyle = D; g.beginPath(); g.arc(X + r * 0.05, cy - r * 0.05, r * 0.13, 0, 7); g.fill(); g.strokeStyle = A; g.lineCap = 'butt'; for (const x of [0.03, 0.055, 0.1]) line([[w * x, 0], [w * x, h]], w * 0.012);
  } else if (n === 28) { // palmettes (frise grecque)
    const s = q * 0.3; g.fillStyle = A; two(() => { for (let x = s * 0.5, i = 0; x < w; x += s * 0.92, i++) { const y = cy - s * 0.12; for (let k = -3; k <= 3; k++) { const a = -PI / 2 + k * 0.4, l = s * (0.98 - Math.abs(k) * 0.13); g.save(); g.translate(x, y - s * 0.12); g.rotate(a); g.beginPath(); g.moveTo(s * 0.1, 0); g.quadraticCurveTo(l * 0.75, -s * 0.13, l, 0); g.quadraticCurveTo(l * 0.75, s * 0.13, s * 0.1, 0); g.fill(); g.restore(); } g.lineWidth = s * 0.06; g.beginPath(); g.arc(x + s * 0.46, y - s * 0.02, s * 0.17, PI, 2.6 * PI); g.stroke(); } line([[0, cy - s * 0.06], [w, cy - s * 0.06]], s * 0.07); });
  } else if (n === 29) { // cotte de mailles
    const s = Math.max(q * 0.1, w / 62); let i = 0; for (let x = 0; x < w + s; x += s * 0.72, i++) for (let y = cy - Math.ceil(h / 2 / s) * s + (i & 1 ? s / 2 : 0); y < h + s; y += s) { g.strokeStyle = D; g.lineWidth = s * 0.34; g.beginPath(); g.arc(x, y, s * 0.5, 0, 7); g.stroke(); g.strokeStyle = i % 7 === 0 ? A : `rgb(${P[0]})`; g.lineWidth = s * 0.17; g.beginPath(); g.arc(x, y, s * 0.5, 0, 7); g.stroke(); }
  } else if (n === 30) { // cuirasse : lames d'armure bordées et rivetées
    const m = Math.max(6, Math.round(w / (q * 0.34))), l = w / m; for (let k = m - 1; k >= 0; k--) { const x = k * l, b = l * 0.5; g.fillStyle = k % 2 ? `rgb(${P[1]})` : `rgb(${P[0]})`; g.beginPath(); g.moveTo(x - l * 0.2, 0); g.lineTo(x + l * 0.75, 0); g.quadraticCurveTo(x + l * 0.75 + b, cy, x + l * 0.75, h); g.lineTo(x - l * 0.2, h); g.closePath(); g.fill(); for (const [c, t] of [[D, 0.2], [A, 0.1]]) { g.strokeStyle = c; g.lineWidth = l * t; g.beginPath(); g.moveTo(x + l * 0.75, 0); g.quadraticCurveTo(x + l * 0.75 + b, cy, x + l * 0.75, h); g.stroke(); } g.fillStyle = A; for (let i = 1; i < 6; i++) { const v = i / 6; g.beginPath(); g.arc(x + l * 0.48 + b * 2 * v * (1 - v), v * h, l * 0.055, 0, 7); g.fill(); } }
  } else if (n === 31) { // ailes gravées
    two(() => { const X = w * 0.78, m = 8; for (let k = 0; k < m; k++) { const t = k / m, a = PI + 0.12 + t * 0.62, L = w * (0.68 - t * 0.4), c = Math.min(1, (h * 0.46) / Math.max(1, Math.sin(a - PI) * L)), e = q * 0.07; const x = X + Math.cos(a) * L, y = cy - Math.abs(Math.sin(a)) * L * c - q * 0.03; for (const [f, z] of [[D, 1.6], [k % 2 ? A : `rgb(${P[0]})`, 1]]) { g.fillStyle = f; g.beginPath(); g.moveTo(X - t * w * 0.08, cy - q * 0.04 - e * z * 0.3); g.quadraticCurveTo((X + x) / 2, (cy + y) / 2 - e * z * 1.7, x, y); g.quadraticCurveTo((X + x) / 2, (cy + y) / 2 + e * z * 0.9, X - t * w * 0.08, cy - q * 0.04 + e * z * 0.3); g.fill(); } } }); g.fillStyle = A; poly([[w * 0.72, cy], [w * 0.82, cy - q * 0.1], [w * 0.97, cy], [w * 0.82, cy + q * 0.1]]);
  } else if (n === 32) { // éclipse : disque noir, couronne de feu
    const X = w * 0.52, r = q * 0.3; for (let k = 0; k < 40; k++) { const a = k / 40 * 2 * PI + rd(-0.05, 0.05), l = r * rd(1.25, k % 4 ? 1.55 : 2.1), e = 0.09; g.fillStyle = k % 3 ? A : `rgb(${P[3]})`; poly([[X + Math.cos(a - e) * r, cy + Math.sin(a - e) * r], [X + Math.cos(a) * l, cy + Math.sin(a) * l], [X + Math.cos(a + e) * r, cy + Math.sin(a + e) * r]]); } g.fillStyle = `rgb(${P[3]})`; g.beginPath(); g.arc(X, cy, r * 1.07, 0, 7); g.fill(); g.fillStyle = 'rgb(10,9,12)'; g.beginPath(); g.arc(X, cy, r, 0, 7); g.fill(); g.strokeStyle = A; two(() => { line([[0, cy - q * 0.16], [X - r * 1.9, cy - q * 0.16]], q * 0.025); line([[0, cy - q * 0.24], [X - r * 2.3, cy - q * 0.24]], q * 0.05); });
  } else if (n === 33) { // nœuds nordiques
    const s = Math.min(q * 0.4, h * 0.46), kn = X => { const f = t => [X + s * (Math.sin(t) + 1.05 * Math.sin(2 * t)) * 0.52, cy + s * (Math.cos(t) - 1.05 * Math.cos(2 * t)) * 0.52], N = 96, z = (a, b, c, t) => { const p = []; for (let i = a; i <= b; i++) p.push(f(i / N * 2 * PI)); g.strokeStyle = c; line(p, t); }; g.lineCap = 'butt'; z(0, N, D, s * 0.36); z(0, N, A, s * 0.2); for (let k = 0; k < 3; k++) { const c = Math.round(N * (k / 3 + 0.115)); z(c - 6, c + 6, D, s * 0.36); z(c - 8, c + 8, A, s * 0.2); } }; for (let X = w * 0.12; X < w * 0.95; X += s * 2.05) kn(X); g.strokeStyle = A; two(() => line([[0, cy - s * 1.12], [w, cy - s * 1.12]], q * 0.028));
  } else if (n === 34) { // cloisonné : cellules d'or, émaux sombres
    const m = 15, l = w / m, C = ['12,26,70', '9,12,24', '12,56,66', '10,18,46']; for (let k = 0; k < m; k++) for (let i = 0; i < 8; i++) { const y0 = h * i / 8, y1 = h * (i + 1) / 8, f = y => { const v = (y / h) * 2 - 1; return k * l + l * 0.9 * (1 - v * v) - l * 0.5; }; g.fillStyle = `rgb(${C[(k + Math.abs(i - 3.5 | 0)) % 4]})`; g.beginPath(); g.moveTo(f(y0), y0); g.lineTo(f(y0) + l, y0); g.lineTo(f(y1) + l, y1); g.lineTo(f(y1), y1); g.closePath(); g.fill(); g.strokeStyle = A; g.lineWidth = q * 0.018; g.stroke(); }
  } else if (n === 35) { // disque ailé
    const X = w * 0.6, r = q * 0.15; two(() => { for (let b = 0; b < 3; b++) for (let k = 0; k < 9; k++) { const u0 = 0.12 + b * 0.29, L = h * 0.46, y = cy - L * (u0 + k * 0.031), x = X - (k * 0.5 + b * 5) * q * 0.02, l = q * (0.42 + b * 0.2) * (1 - k * 0.035); g.fillStyle = (k + b) % 2 ? A : D; poly([[x + q * 0.05, y - L * 0.018], [x - l, y - L * 0.03], [x - l * 1.06, y], [x - l, y + L * 0.02], [x + q * 0.05, y + L * 0.018]]); } }); g.fillStyle = D; g.beginPath(); g.arc(X, cy, r * 1.25, 0, 7); g.fill(); g.fillStyle = `rgb(${P[3]})`; g.beginPath(); g.arc(X, cy, r, 0, 7); g.fill(); g.strokeStyle = A; g.lineWidth = r * 0.2; g.beginPath(); g.arc(X, cy, r * 1.25, 0, 7); g.stroke();
  } else if (n === 36) { // monolithe : noir mat, fentes de lumière
    g.fillStyle = 'rgb(9,10,13)'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgb(20,22,28)'; for (let k = 0; k < 16; k++) g.fillRect(rd(0, w), rd(0, h), q * rd(0.1, 0.5), q * rd(0.03, 0.14)); g.lineCap = 'butt'; for (const [c, t] of [[A, 0.05], [`rgb(${P[3]})`, 0.018]]) { g.strokeStyle = c; two(() => { line([[w * 0.06, cy - q * 0.12], [w * 0.62, cy - q * 0.12], [w * 0.72, cy - q * 0.02], [w * 0.97, cy - q * 0.02]], q * t); line([[w * 0.16, cy - q * 0.34], [w * 0.4, cy - q * 0.34]], q * t); }); }
  } else if (n === 37) { // plasma : conduits à vif sous le blindage
    const c = `rgb(${P[3]})`; two(() => { for (let k = 0; k < 5; k++) { let x = w * (0.02 + rd(0, 0.1)), y = cy - q * (0.05 + k * 0.09); const p = [[x, y]]; while (x < w) { x += w * rd(0.07, 0.16); p.push([x, y]); const d = (R() < 0.5 ? -1 : 1) * q * 0.045; x += Math.abs(d); y += d; p.push([x, y]); } for (const [z, t, al] of [['rgb(6,7,10)', 0.05, 1], [A, 0.026, 1], [c, 0.011, 1]]) { g.globalAlpha = al; g.strokeStyle = z; line(p, q * t); } g.fillStyle = c; for (let i = 2; i < p.length; i += 5) g.fillRect(p[i][0], p[i][1] - q * 0.024, q * 0.09, q * 0.048); } });
  } else if (n === 38) { // némès : bandes d'or et de lapis qui convergent vers la proue
    for (let k = -14; k < 14; k++) { g.fillStyle = k & 1 ? A : 'rgb(16,32,88)'; const a = k / 14, b = (k + 1) / 14; poly([[w * 1.02, cy + h * 0.05 * a], [w * 1.02, cy + h * 0.05 * b], [w * 0.45, cy + h * 0.42 * b], [0, cy + h * 0.52 * b], [0, cy + h * 0.52 * a], [w * 0.45, cy + h * 0.42 * a]]); } g.fillStyle = D; g.fillRect(w * 0.7, 0, w * 0.035, h); g.fillStyle = `rgb(${P[3]})`; g.fillRect(w * 0.713, 0, w * 0.009, h);
  } else if (n === 39) { // l'arbre-monde : racines à la poupe, branches vers la proue
    const br = (x, y, a, l, t, z) => { const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; g.strokeStyle = A; line([[x, y], [(x + x2) / 2 + Math.sin(a) * l * 0.1, (y + y2) / 2 - Math.cos(a) * l * 0.1], [x2, y2]], t); if (z) for (const d of [-0.52, 0.12, 0.6]) br(x2, y2, a + d * (a < 0 ? 1 : -1), l * 0.72, t * 0.62, z - 1); }; two(() => { br(w * 0.54, cy, -0.3, q * 0.36, q * 0.05, 3); br(w * 0.42, cy, PI + 0.42, q * 0.36, q * 0.05, 3); }); g.strokeStyle = A; line([[w * 0.4, cy], [w * 0.56, cy]], q * 0.12); g.strokeStyle = `rgb(${P[3]})`; line([[w * 0.38, cy], [w * 0.6, cy]], q * 0.02);
  } else if (n === 40) { // brûlé : la proue carbonisée par une rentrée dans l'atmosphère
    const s = Math.max(q * 0.045, w / 130); for (let x = 0; x < w; x += s) for (let y = 0; y < h; y += s) { const e = x / w - 0.42 - 0.12 * Math.sin(y / h * 9 + 1) - 0.05 * Math.sin(y / h * 27) + rd(-0.09, 0.09); if (e < 0) { if (e > -0.05 && R() < 0.5) { g.fillStyle = 'rgb(58,44,38)'; g.fillRect(x, y, s, s); } continue; } g.fillStyle = e < 0.035 ? (R() < 0.55 ? 'rgb(255,120,40)' : 'rgb(150,44,16)') : R() < 0.04 ? 'rgb(190,66,24)' : `rgb(${[14, 12, 13].map(v => Math.round(v + rd(0, 16))).join(',')})`; g.fillRect(x, y, s * 1.05, s * 1.05); }
  } else if (n === 41) { // marquages de flotte : bandes d'alerte, chiffres romains, repères
    g.lineCap = 'butt'; g.lineJoin = 'miter'; g.fillStyle = D; g.fillRect(w * 0.2, 0, w * 0.06, h); g.fillStyle = A; for (let y = -h; y < h * 1.4; y += q * 0.14) poly([[w * 0.2, y], [w * 0.26, y - w * 0.06], [w * 0.26, y - w * 0.06 + q * 0.07], [w * 0.2, y + q * 0.07]]); g.strokeStyle = A; const u = q * 0.2, X = w * 0.36; line([[X, cy - u], [X + u * 1.1, cy + u]], q * 0.05); line([[X + u * 1.1, cy - u], [X, cy + u]], q * 0.05); for (const k of [1.6, 2.1, 2.6]) line([[X + u * k, cy - u], [X + u * k, cy + u]], q * 0.05); two(() => { line([[w * 0.03, cy - q * 0.3], [w * 0.17, cy - q * 0.3]], q * 0.025); line([[w * 0.62, cy - q * 0.2], [w * 0.72, cy - q * 0.2], [w * 0.8, cy - q * 0.08], [w * 0.95, cy - q * 0.08]], q * 0.03); g.fillStyle = `rgb(${P[3]})`; g.fillRect(w * 0.64, cy - q * 0.12, q * 0.12, q * 0.04); });
  }
}
function elPaintCv(c, w, h, P, acc) { const o = document.createElement('canvas'); o.width = w; o.height = h; const g = o.getContext('2d', { willReadFrequently: true }); if (g) elMotif(g, w, h, c.sk - CRU_SKIN.length, P, acc, c.m + 1); return [o, g]; }
function elPaintPx(c, w, h, P, acc) { const [, g] = elPaintCv(c, w, h, P, acc); return g ? g.getImageData(0, 0, w, h).data : null; } // pour la texture fine
function elPaintCells(c, cells, gw, gh, sk, P, acc) { // pour les cases (débris, image simple) : la couleur moyenne du motif sur chacune
  const K = 4, d = elPaintPx(c, gw * K, gh * K, P, acc); if (!d) return; c.pcol = [P, acc];
  for (const q of cells) { if (q[2] === '170,220,255' || q[2] === P[3]) continue; let r = 0, g = 0, b = 0, a = 0; for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) { const o = ((q[1] * K + y) * gw * K + q[0] * K + x) * 4, z = d[o + 3]; r += d[o] * z; g += d[o + 1] * z; b += d[o + 2] * z; a += z; }
    if (!a) continue; const u = a / (255 * K * K) * 0.92, C = q[2].split(',').map(Number); q[2] = [r, g, b].map((v, k) => Math.round(C[k] + (v / a - C[k]) * u)).join(','); }
}
function elPaintThumb(c, cv0) { // vignette : la coque simple, agrandie, et le motif net par-dessus
  const K = 4, o = document.createElement('canvas'); o.width = cv0.width * K; o.height = cv0.height * K; const g = o.getContext('2d'); if (!g || !c.pcol) return cv0; g.imageSmoothingEnabled = true; g.drawImage(cv0, 0, 0, o.width, o.height); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.85; g.drawImage(elPaintCv(c, o.width, o.height, ...c.pcol)[0], 0, 0); return o;
}
const EL_LASER_LABEL = ['Rouge', 'Vert', 'Orange', 'Azur', 'Violet', 'Rose', 'Or', 'Blanc'];

// ----- Mémoire : le croiseur choisi, le score max -----
let elPick = { m: 1, pal: 0, sk: 0, las: 3 }, elBest = 0;
try { const o = JSON.parse(localStorage.getItem('orbite-elite-croiseur') || '{}'), n = (v, a, d) => Number.isInteger(v) && v >= 0 && v < a.length ? v : d;
  elPick = { m: n(o.m, CRU_MODELS, 1), pal: n(o.pal, EL_PAL, 0), sk: n(o.sk, EL_SKIN, 0), las: n(o.las, EL_LASER, 3) }; if (o.al === true) { const r = o.r || {}; elPick.al = true; elPick.r = { m: n(r.m, CRU_MODELS, 1), pal: n(r.pal, EL_PAL, 0), sk: n(r.sk, EL_SKIN, 0), las: n(r.las, EL_LASER, 3) }; } } catch (e) {} // al : mode aléatoire ; r : le croiseur tiré au sort en ce moment
const elMine = () => elPick.al ? elPick.r : elPick; // le croiseur du joueur : choisi, ou tiré au sort
try { elBest = Math.max(0, +localStorage.getItem('orbite-elite-score') || 0); } catch (e) {}
// les cinq dernières batailles et la meilleure : rang, score, croiseur
let elLast = [], elTop = null; const elJ = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} return null; };
{ const ok = q => q && q.r > 0 && q.s >= 0 && CRU_MODELS[q.m] && EL_PAL[q.pal] && EL_SKIN[q.sk], l = elJ('orbite-elite-parties'), t = elJ('orbite-elite-meilleure'); if (Array.isArray(l)) elLast = l.filter(ok).slice(0, 5); if (ok(t)) elTop = t; }
const elRank = r => r === 1 ? '1er' : `${r}e`, elMinis = new Map();
function elMini(q, x, y, w, h) { // petite image d'un croiseur, centrée en (x, y)
  const k = [q.m, q.pal, q.sk].join('|'); let t = elMinis.get(k); if (!t) { const c = cruNew({ ...elDef(q), thumb: true }, 0); t = document.createElement('canvas'); t.width = 180; t.height = Math.max(1, Math.round(180 * c.wd / c.len)); const g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c.cv, 0, 0, t.width, t.height); elMinis.set(k, t); }
  const f = Math.min(w / t.width, h / t.height); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(t, x - t.width * f / 2, y - t.height * f / 2, t.width * f, t.height * f);
}
const elSaveBest = () => { try { localStorage.setItem('orbite-elite-score', String(Math.round(elBest))); } catch (e) {} };
const elSavePick = () => { try { localStorage.setItem('orbite-elite-croiseur', JSON.stringify(elPick)); } catch (e) {} };
const elDef = (o, x = 0, y = 0, a = 0, len = EL_LEN) => ({ x, y, a, len, m: o.m, pal: o.pal, sk: o.sk, v: 1, seed: 1009 * (o.m + 3) + o.pal * 31 + o.sk * 7, sp: 0, las: EL_LASER[o.las] });
const elRnd = (a, b) => a + Math.random() * (b - a), elInt = n => Math.floor(Math.random() * n);
const elAny = () => ({ m: elInt(CRU_MODELS.length), pal: elInt(EL_PAL.length), sk: elInt(EL_SKIN.length), las: elInt(EL_LASER.length) });
const elWrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// ===== Accueil =====
// le point du « i » : une petite boule de feu, faite de pixels qui montent, refroidissent et s'éteignent
const EL_FIRE = ['255,250,225', '255,226,130', '255,176,56', '255,112,32', '214,54,24', '120,26,20'];
let elFlame = [], elFireT = 0;
function elFireDraw(x, y, al) {
  const now = performance.now(), dt = Math.min(0.05, Math.max(0, (now - elFireT) / 1000)); elFireT = now;
  for (let n = Math.min(4, Math.floor(dt * 130 + Math.random())); n > 0; n--) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 4.2; // (positions par rapport au point : la flamme suit le titre)
    const lf = 0.3 + Math.random() * 0.5; elFlame.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, vx: (Math.random() - 0.5) * 9, vy: -12 - Math.random() * 26, t: 0, l: lf * (1.15 - Math.abs(Math.cos(a) * r) / 6), s: Math.random() < 0.35 ? 2.6 : 1.8 }); }
  ctx.save(); const a0 = ctx.globalAlpha;
  ctx.fillStyle = `rgb(${EL_FIRE[1]})`; for (let i = -4; i <= 4; i += 2) for (let j = -4; j <= 4; j += 2) if (i * i + j * j < 21) { ctx.fillStyle = `rgb(${EL_FIRE[i * i + j * j < 8 ? 0 : 1 + ((Math.floor(now / 90) + i * 3 + j) & 1)]})`; ctx.fillRect(x + i - 1, y + j - 1, 2.1, 2.1); } // le cœur
  elFlame = elFlame.filter(q => { q.t += dt; if (q.t >= q.l) return false; q.vx += (Math.sin(now / 130 + q.y * 0.4) * 16 - q.x * 5) * dt; q.x += q.vx * dt; q.y += q.vy * dt; const e = q.t / q.l;
    ctx.globalAlpha = a0 * al * (e > 0.7 ? (1 - e) / 0.3 : 1); ctx.fillStyle = `rgb(${EL_FIRE[Math.min(5, Math.floor(e * 6))]})`; ctx.fillRect(Math.round((x + q.x) * 2) / 2 - q.s / 2, Math.round((y + q.y) * 2) / 2 - q.s / 2, q.s, q.s); return true; });
  ctx.restore();
}
function elTitle(ty, al) { // « Élite », le point du i en flammes
  const mc = modeColors(), dx = (1 - al) * 30, word = 'Él\u0131te';
  ctx.save(); ctx.globalAlpha = al; ctx.font = `800 50px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(word).width, x0 = W / 2 - w / 2 + dx, g = ctx.createLinearGradient(x0, ty - 18, x0 + w, ty + 18);
  g.addColorStop(0, mc.lv.col); g.addColorStop(0.42, '#fff'); g.addColorStop(0.58, '#fff'); g.addColorStop(1, mc.inf.col);
  ctx.fillStyle = g; ctx.fillText(word, x0, ty);
  const ix = x0 + ctx.measureText('Él').width + ctx.measureText('\u0131').width / 2;
  elFireDraw(ix, ty - 18, 1); ctx.restore();
}
function elMix(b, m, A, B0, e) { // du dégradé de la page d'avant (couleur m) au mélange des deux couleurs
  const g = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h), f = t => `rgb(${m.map((v, k) => Math.round(v + (t[k] - v) * e)).join(',')})`; g.addColorStop(0.1, f(A)); g.addColorStop(0.9, f(B0)); return g;
}
function elCard(hl, mc) { // la carte : le mélange des couleurs des deux autres modes
  const c = hl.cardE, A = mc.lv.rgb, Z = mc.inf.rgb, gr = (a, b = a) => { const g = ctx.createLinearGradient(c.x, c.y, c.x + c.w, c.y + c.h); g.addColorStop(0, `rgba(${A},${a})`); g.addColorStop(1, `rgba(${Z},${b})`); return g; };
  const li = q => q.split(',').map(v => Math.round(+v + (255 - v) * 0.3)).join(','), tx = ctx.createLinearGradient(c.x + 40, 0, c.x + c.w - 40, 0); tx.addColorStop(0, `rgb(${li(A)})`); tx.addColorStop(0.5, `rgb(${A.split(',').map((v, k) => Math.round((+v + +Z.split(',')[k]) / 2 + 60)).join(',')})`); tx.addColorStop(1, `rgb(${li(Z)})`); // (textes : le même mélange, éclairci)
  ctx.save(); ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, 18); ctx.fillStyle = 'rgba(6,9,16,0.72)'; ctx.fill(); ctx.fillStyle = gr(0.2); ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = gr(0.6); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const x = c.x + c.w / 2;
  ctx.font = `800 17px ${FONT}`; ctx.fillStyle = tx; ctx.fillText('REJOINDRE UNE ARÈNE', x, c.y + 22, c.w - 16); if (typeof homeRecap === 'function') homeRecap(c, 2, mc);
  for (const [b, t] of [[hl.cruPick, 'Choisir son croiseur'], [hl.elStat, 'Voir les stats']]) { ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, b.h / 2); ctx.strokeStyle = gr(0.85); ctx.stroke(); ctx.fillStyle = tx; ctx.font = `700 13px ${FONT}`; ctx.fillText(t, b.x + b.w / 2, b.y + b.h / 2 + 1, b.w - 10); } ctx.restore();
}
// visites : de temps en temps, un croiseur sort de la vitesse lumière quelque part sur la page, tire, et repart. Il joue dans la scène de
// fond (son laser coupe ce qu'il touche). Si l'on change de page, il repart aussitôt et aucun autre ne vient
let elVis = { L: null, on: false, c: null, next: 0 };
// la charge du croiseur de passage : la même boule de lumière qu'en combat, pendant le même temps (vis.q = { c, ch, md, end })
function elVisStop() { const q = elVis.q; if (q && !q.end) q.end = wt; } // interrompue : elle s'éteint
function elVisDraw(now) { const q = elVis.q; if (!q || elVis.L !== L) return; if (!q.end) { elBall(q, now); return; } const f = 1 - (wt - q.end) / 0.3; if (f <= 0 || f > 1) { elVis.q = null; return; } const k = Math.min(1, (q.end - q.ch) / EL_CHARGE), r = 4 + 24 * k * k * (3 - 2 * k), d = q.c.len / 2 + r * 0.7; elBallAt(q.c.x + Math.cos(q.c.a) * d, q.c.y + Math.sin(q.c.a) * d, r * f, q.c.las, k, now, 0, f); }
const elHomeOn = () => elVis.on && elVis.L === L;
function elReplay() { if (net) elPlay('salon'); else elStart(); }
function elVisit() {
  const now = performance.now(); if (elVis.L !== L) elVis = { L, on: false, c: null, next: Math.max(elVis.next, now + 2500) };
  const here = homePage === 2 && !homeTr && !(homeDrag && homeDrag.on), c = elVis.c;
  if (c) {
    if (c.dead) { elVisStop(); elVis.c = null; elVis.next = now + elRnd(6000, 15000); return; }
    if (c.in && !c.out && (c.ck || c.lensed || c.suck || c.cells.length < c.n0)) { // touché (arrivé sur quelque chose, ou percuté) : il ne peut plus repartir ni tirer, il fait partie du décor
      elVisStop(); c.tOut = c.lasT = Infinity; c.mort = true; c.eng = []; elVis.c = null; elVis.next = now + elRnd(12000, 22000); return; }
    if (!here) { elVisStop(); elVis.fire = Infinity; const l = infLasers.find(q => q.cid === c.id), t = Math.max(wt, c.t0 + CRU_JUMP, l ? l.t0 + 0.85 : 0); if (!c.out && c.tOut > t) c.tOut = t; return; } // (un tir commencé se termine avant le départ)
    if (c.in && !c.out && wt >= elVis.fire) { if (!elVis.q) { elVis.q = { c, ch: wt, md: Math.random() < 0.5, end: 0 }; elVis.fire = wt + EL_CHARGE; return; } const md = elVis.q.md; elVis.q = null; elVis.fire = Infinity; if (md) { sawNew(c, null); c.tOut = wt + elRnd(1.4, 2.4); return; } /* une fois sur deux, au hasard : la boule */ const hx = Math.cos(c.a), hy = Math.sin(c.a);
      const l = { x0: c.x + hx * c.len / 2, y0: c.y + hy * c.len / 2, hx, hy, x1: 0, y1: 0, t0: wt, rgb: c.las, cid: c.id, len: LAS_R, nB: L.planets.length, cutB: [], key: c.id + ':' + wt }; infLasers.push(l); lasRay(l); c.tOut = wt + elRnd(1.4, 2.4); }
    return;
  }
  if (!here) { elVis.next = Math.max(elVis.next, now + elRnd(1200, 3500)); return; }
  if (now < elVis.next || !homeBg || homeOut !== null || homeFade < 0.9 || !B || document.querySelector('.modal')) return;
  const hl = homeLayout(), y1 = Math.min(1300, (hl.ship.y - baseOy) / baseScale - 110), len = elRnd(200, 330), y0 = (hl.cardE.y + hl.cardE.h - baseOy) / baseScale + 60; let x = 0, y = 0, a = 0;
  for (let k = 0; k < 40; k++) { x = elRnd(170, WORLD_W - 170); y = elRnd(y0, Math.max(y0 + 60, y1)); a = Math.random() * Math.PI * 2; if (!B.some(b => !b.gone && hyp(b.x - x, b.y - y) < b.r * (b.star ? 2 : 1) + len * 0.7)) break; }
  const q = cruNew({ ...elDef(elAny(), x, y, a, len), sp: elRnd(5, 13) }, wt + 0.05); q.lv2 = { las: false, back: 0 }; q.vif = true; q.lasT = q.tOut = Infinity;
  infCru.push(q); elVis.c = q; elVis.on = true; elVis.fire = q.t0 + CRU_JUMP + elRnd(0.9, 2.2);
}

// ----- choisir son croiseur : modèle, couleur, motifs, laser (gardés en mémoire) -----
let elPickTab = 0; // l'onglet laissé ouvert
function elPicker() {
  const P = { ...elPick }; delete P.al; delete P.r; const S = 'border-radius:12px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;';
  const seen = new Map(); // vignettes déjà faites
  let todo = []; const work = () => { const t = performance.now(); while (todo.length && performance.now() - t < 10) todo.shift()(); if (todo.length) requestAnimationFrame(work); }, later = f => { if (!todo.length) requestAnimationFrame(work); todo.push(f); }; // (dessinées peu à peu : la fenêtre s'ouvre tout de suite)
  const thumb = (o, w, h, g0 = 'm') => { const key = [g0, o.m, o.pal, o.sk].join(), old = seen.get(key); if (old) return old; const cvT = el('canvas', { width: w * dpr, height: h * dpr, style: `position:static;display:block;width:${w}px;max-width:100%;height:auto` }); seen.set(key, cvT);
    later(() => { if (!cvT.isConnected) { seen.delete(key); return; } const c = cruNew({ ...elDef(o), thumb: true }, 0), g = cvT.getContext('2d'), kf = Math.min(w * 0.94 / c.len, h * 0.94 / c.wd), k = kf * dpr; // (toujours en entier)
    g.imageSmoothingEnabled = true; g.drawImage(c.cv, w * dpr / 2 - c.len * k / 2, h * dpr / 2 - c.wd * k / 2, c.len * k, c.wd * k); infCruAll.splice(infCruAll.indexOf(c.cv), 1); }); return cvT; };
  modal((box, close) => { // en haut, le croiseur tel qu'il sera (flèches ou glissé du doigt pour en changer) ; dessous, un onglet par choix
    Object.assign(box.style, { gap: '10px', width: 'min(100%,400px)', height: 'min(100%,760px)', overflow: 'hidden', padding: '12px 12px 12px' }); box.parentElement && Object.assign(box.parentElement.style, { paddingLeft: '10px', paddingRight: '10px' });
    const D = 'color:rgba(255,255,255,.6)', pw = 340, ph = 184, pv = el('canvas', { width: pw * dpr, height: ph * dpr, style: 'position:static;display:block;width:100%;touch-action:pan-y' }), stars = Array.from({ length: 70 }, () => [Math.random() * pw, Math.random() * ph, 0.2 + Math.random() * 0.6]);
    let zon = false, zcv = null, big = null, slide = 0, sT = 0, tab = elPickTab, arms = null, inn = null;
    const zones = () => { if (zcv && zcv.of === big) return zcv; zcv = el('canvas', { width: big.gw * 3, height: big.gh * 3 }); zcv.of = big; const g = zcv.getContext('2d'); for (const [i, j] of big.cells) { g.fillStyle = `rgb(${EL_ZC[elCellZ(big, i, j)]})`; g.fillRect(i * 3, j * 3, 3, 3); } return zcv; };
    const build = d => { if (big && infCruAll.includes(big.cv)) infCruAll.splice(infCruAll.indexOf(big.cv), 1); big = cruNew(elDef(elPick.al ? elPick.r : P), 0); slide = d || 0; sT = performance.now(); }; build();
    let shown = false; const t0 = performance.now(), draw = () => { if (pv.isConnected) shown = true; else if (shown) return; const g = pv.getContext('2d'), now = performance.now(), k = Math.min(226 / big.len, 96 / big.wd), t = (now - t0) / 1000 % 3.2, e = Math.min(1, (now - sT) / 260), X = 158 + slide * 240 * (1 - e) ** 3, Y = 80, keep = ctx;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, pw, ph); for (const [x, y, a] of stars) { g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(x, y, 1, 1); }
      const nx = X + big.len * k / 2; if (t < 0.8) { const al = Math.sin(Math.PI * t / 0.8); g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; for (const [c, a, w] of [[big.las, 0.35, 11], [big.las, 0.6, 5], ['255,255,255', 0.9, 2]]) { g.strokeStyle = `rgba(${c},${a * al})`; g.lineWidth = w; g.beginPath(); g.moveTo(nx, Y); g.lineTo(pw + 20, Y); g.stroke(); } g.restore(); }
      g.save(); g.globalAlpha = Math.min(1, 0.2 + e); g.translate(X, Y); g.scale(k, k); g.imageSmoothingEnabled = true; if (big.cv && big.cv.width) g.drawImage(big.cv, -big.len / 2, -big.wd / 2, big.len, big.wd); if (zon) { g.globalAlpha = 0.72; g.drawImage(zones(), -big.len / 2, -big.wd / 2, big.len, big.wd); g.globalAlpha = 1; } ctx = g; try { cruGlow(big, now); } finally { ctx = keep; } g.restore(); requestAnimationFrame(draw); };
    const cell = (on, kids, f, st = '') => el('div', { role: 'button', style: `${S}padding:8px 4px;min-height:48px;box-sizing:border-box;font-size:12px;text-align:center;background:${on ? 'rgba(255,255,255,.14)' : '#1c1c20'};border:2px solid ${on ? '#fff' : 'rgba(255,255,255,.08)'};${st}`, onclick: f }, ...kids);
    const set = (k, v, d = 0) => { P[k] = v; elPick = { ...P }; elSavePick(); build(d); fill(); }, go = d => set('m', (P.m + d + CRU_MODELS.length) % CRU_MODELS.length, d);
    const nom = el('div', { style: 'font-size:17px;font-weight:800;line-height:1.2' }), sub = el('div', { style: `font-size:12px;${D}` }), leg = el('div', { style: 'position:absolute;left:10px;right:84px;top:7px;display:none;flex-wrap:wrap;gap:2px 10px;font-size:11px;white-space:nowrap;pointer-events:none;color:rgba(255,255,255,.85)' }, ...EL_ZN.map((n, k) => el('span', { style: 'display:flex;align-items:center;gap:4px' }, el('span', { style: `width:9px;height:9px;border-radius:3px;background:rgb(${EL_ZC[k]})` }), k === 1 ? 'Avant et tirs' : n)));
    const arrow = (d, side) => el('button', { ariaLabel: d < 0 ? 'Croiseur précédent' : 'Croiseur suivant', style: `position:absolute;${side}:6px;bottom:6px;width:46px;min-height:46px;padding:0;border-radius:23px;background:rgba(255,255,255,.1);border:0;display:flex;align-items:center;justify-content:center`, onclick: () => go(d) }, el('span', { style: `width:10px;height:10px;border:solid #fff;border-width:0 0 2.5px 2.5px;border-radius:1px;transform:translateX(${d < 0 ? 2 : -2}px) rotate(${d < 0 ? 45 : 225}deg)` }));
    const top = el('div', { style: 'position:relative;border-radius:14px;background:#05070d;overflow:hidden' }, pv, leg, el('div', { style: 'position:absolute;left:56px;right:56px;bottom:10px;text-align:center;pointer-events:none;text-shadow:0 1px 6px #000' }, nom, sub), arrow(-1, 'left'), arrow(1, 'right'));
    { let x0 = null; pv.addEventListener('pointerdown', e => { x0 = e.clientX; }); pv.addEventListener('pointerup', e => { if (x0 !== null && Math.abs(e.clientX - x0) > 32) go(e.clientX < x0 ? 1 : -1); x0 = null; }); pv.addEventListener('pointercancel', () => { x0 = null; }); } // glissé du doigt : le croiseur suivant ou précédent
    const T = ['Croiseur', 'Couleur', 'Motif', 'Laser', 'Armes'], tabs = el('div', { style: 'display:grid;grid-template-columns:repeat(5,1fr);gap:3px;padding:3px;border-radius:12px;background:rgba(255,255,255,.07)' }), pan = el('div', { style: 'flex:1 1 0;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;margin:0 -4px;padding:0 4px' }), foot = el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:8px' });
    pan.addEventListener('touchstart', e => { if (pan.scrollTop > 0) e.stopPropagation(); }, { passive: true }); // (tirer vers le bas ne ferme la fenêtre que si la liste est tout en haut)
    const grid = (n, l) => el('div', { style: `display:grid;grid-template-columns:repeat(${n},minmax(0,1fr));gap:8px;opacity:${elPick.al ? 0.45 : 1}` }, ...l), lab = t => el('div', { style: 'line-height:1.15' }, t), on = (k, v) => !elPick.al && P[k] === v;
    const body = () => tab === 0 ? grid(3, CRU_MODELS.map((_, m) => cell(on('m', m), [thumb({ ...P, m }, 96, 42), lab(CRU_LABEL[m]), el('div', { style: 'font-size:11.5px;font-weight:800;color:#ffd60a' }, `×${String(elCoefM(m)).replace('.', ',')}`)], () => set('m', m))))
      : tab === 1 ? grid(3, EL_PAL.map((_, k) => cell(on('pal', k), [thumb({ ...P, pal: k }, 96, 42), lab(EL_PAL_LABEL[k])], () => set('pal', k))))
      : tab === 2 ? grid(2, EL_SKIN.map((n, k) => cell(on('sk', k), [thumb({ ...P, sk: k }, 156, 56, 's'), lab(n)], () => set('sk', k))))
      : tab === 3 ? grid(2, EL_LASER.map((c, k) => cell(on('las', k), [el('div', { style: `width:78%;height:5px;border-radius:3px;background:linear-gradient(rgb(${c}),#fff 45%,#fff 55%,rgb(${c}));box-shadow:0 0 12px 2px rgba(${c},.8)` })], () => set('las', k), 'min-height:62px;')))
      : (arms = armPicker());
    const paint = keep => { const y = keep ? pan.scrollTop : 0, h = tab === 0 ? el('div', { style: `font-size:11.5px;text-align:center;margin-bottom:8px;${D}` }, '× : points gagnés par celui qui le touche') : null; inn = el('div', {}, ...[h, body()].filter(Boolean)); pan.replaceChildren(inn); pan.scrollTop = y; };
    const turn = k => { if (k === tab) return; const d = k > tab ? 1 : -1; tab = elPickTab = k; fill.k = 0; fill(); inn.style.transform = `translateX(${d * 60}%)`; inn.style.opacity = 0; inn.offsetWidth; inn.style.transition = 'transform .22s ease-out,opacity .22s'; inn.style.transform = ''; inn.style.opacity = 1; }; // l'onglet arrive du côté où il est rangé
    { let x0 = null, y0 = 0, t0 = 0, on = false, dx = 0; const end = ok => { if (x0 === null) return; x0 = null; if (!on) return; const k = tab + (dx < 0 ? 1 : -1); if (ok && (Math.abs(dx) > 60 || (Math.abs(dx) > 24 && performance.now() - t0 < 250)) && k >= 0 && k < T.length) turn(k); else { inn.style.transition = 'transform .18s ease-out'; inn.style.transform = ''; } }; // glissé du doigt d'un onglet à l'autre
      pan.addEventListener('pointerdown', e => { if (!e.isPrimary) return; x0 = e.clientX; y0 = e.clientY; t0 = performance.now(); on = false; dx = 0; }); pan.addEventListener('pointermove', e => { if (x0 === null || !e.isPrimary) return; dx = e.clientX - x0; if (!on && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(e.clientY - y0) * 1.2) { on = true; inn.style.transition = 'none'; } if (on) inn.style.transform = `translateX(${(dx < 0 ? tab === T.length - 1 : !tab) ? dx * 0.25 : dx}px)`; });
      pan.addEventListener('pointerup', () => end(true)); pan.addEventListener('pointercancel', () => end(false)); pan.addEventListener('click', e => { if (on) { e.stopPropagation(); e.preventDefault(); on = false; } }, true); }
    const fill = () => { const al = elPick.al, m = al ? elPick.r.m : P.m; nom.textContent = CRU_LABEL[m]; sub.textContent = al ? 'Aléatoire : un autre à chaque mort' : `${m + 1} sur ${CRU_MODELS.length} · ×${String(elCoefM(m)).replace('.', ',')}`;
      tabs.replaceChildren(...T.map((t, k) => el('div', { role: 'button', style: `display:flex;align-items:center;justify-content:center;min-height:40px;border-radius:9px;cursor:pointer;font-size:12.5px;font-weight:700;${k === tab ? 'background:#fff;color:#000' : 'color:rgba(255,255,255,.75)'}`, onclick: () => turn(k) }, t)));
      foot.replaceChildren(el('button', { style: `font-size:14px;${al ? 'background:rgba(255,255,255,.16);border:2px solid #fff' : ''}`, onclick: () => { elPick = al ? { ...P } : { ...P, al: true, r: elAny() }; elSavePick(); build(); fill(); } }, 'Aléatoire'), el('button', { class: 'pri', onclick: close }, 'OK')); paint(fill.k); fill.k = 1; };
    const zb = el('button', { style: 'position:absolute;right:6px;top:6px;min-height:32px;padding:0 10px;border-radius:16px;font-size:11.5px;background:rgba(255,255,255,.1);border:0', onclick: () => { zon = !zon; zb.textContent = zon ? 'Masquer' : 'Zones'; leg.style.display = zon ? 'flex' : 'none'; } }, 'Zones'); top.append(zb);
    fill(); draw(); box.append(top, tabs, pan, foot);
    { const c = [...(inn.lastChild.children || [])].find(c => c.style.borderColor === 'rgb(255, 255, 255)'); setTimeout(() => { if (tab < 3 && c && c.isConnected) pan.scrollTop = Math.max(0, c.offsetTop - pan.offsetTop - 90); }, 0); } // (ouverte sur le choix en cours)
  });
}

// ----- départ : le croiseur sort de derrière la planète, la fusée décolle et y entre, il part en vitesse lumière -----
const EL_L = { ui: 0.5, r0: 0.4, r1: 3, s0: 1.9, s1: 3.9, j0: 4.3, j1: 4.3 + CRU_JUMP * 0.45 /* aussi vif qu'une arrivée */, f0: 4.6, end: 5.3 }; // boutons effacés ; montée du croiseur ; vol de la fusée ; vitesse lumière ; fondu au noir
let elPx = [], elPxT = 0;
function elLaunch() { elPx = []; homeTr = { ph: 'elite', t0: performance.now(), c: cruNew(elDef(elMine()), 0) }; }
const elLT = () => (performance.now() - homeTr.t0) / 1000, elEase = (t, a, b) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
function elLaunchStep() { const t = elLT(); homeUiA = 1 - elEase(t, 0, EL_L.ui); if (t < EL_L.end || netHold()) return; homeTr = null; homeUiA = 1; elPx = []; elStart(net && net.start); }
const elLP = hl => { const top = hl.ship.py - hl.ship.R, c = homeTr.c, len = Math.min(top * 0.5, W * 0.62 / Math.max(0.42, c.wd / c.len)), y1 = Math.max(safeTop + len * 0.55 + 10, top * 0.4), t = elLT(), k = elEase(t, EL_L.r0, EL_L.r1); return { t, len, y: top + len * 0.62 + (y1 - top - len * 0.62) * k, y1, top, k }; };
function elPixels(x, y, n, vx, vy, sp, s) { for (; n > 0; n--) if (n >= 1 || Math.random() < n) elPx.push({ x: x + (Math.random() - 0.5) * sp, y, vx: vx + (Math.random() - 0.5) * 34, vy: vy * (0.6 + Math.random() * 0.6), t: 0, l: 0.25 + Math.random() * 0.45, s: s * (0.7 + Math.random() * 0.6) }); }
function elLaunchBack(hl) { // derrière la planète
  const P = elLP(hl), c = homeTr.c, s = P.len / c.len, f = Math.max(0, Math.min(1, (P.t - EL_L.j0) / (EL_L.j1 - EL_L.j0))), g = f ** 3; if (f >= 1) return;
  ctx.save(); ctx.translate(W / 2, P.y); ctx.rotate(-Math.PI / 2); ctx.scale(s, s); ctx.imageSmoothingEnabled = true;
  const hull = (x, k) => { ctx.save(); ctx.translate(x + c.len * (k - 1) / 2, 0); ctx.scale(k, 1); if (homeBg && B && c.cv && c.cv.width) elShade(ctx, c, c.cv, -c.len / 2, -c.wd / 2, c.len, c.wd, (W / 2 - ox) / scale, (P.y - oy) / scale, -Math.PI / 2, c.len, true); else if (c.cv && c.cv.width) ctx.drawImage(c.cv, -c.len / 2, -c.wd / 2, c.len, c.wd); ctx.restore(); }; // (éclairé par les étoiles de la scène de fond)
  if (f > 0) { ctx.globalAlpha = Math.min(1, (1 - f) * 2.2); hull(c.len * 3.2 * g, 1 + 2.2 * g); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3 * (1 - f); hull(c.len * 1.3 * g, 1 + 3 * g); }
  else { hull(0, 1); cruGlow(c, performance.now()); }
  ctx.restore();
}
function elLaunchShip(hl, lt) { // la fusée, ses gaz (en pixels), le fondu
  const P = elLP(hl), now = performance.now(), dt = Math.min(0.05, Math.max(0, (now - elPxT) / 1000)); elPxT = now;
  const u = Math.max(0, Math.min(1, (P.t - EL_L.s0) / (EL_L.s1 - EL_L.s0))), e = u * u * (2 - u), y2 = P.y + P.len * 0.12, S = hl.ship, k = measureShip(shipKind);
  elPx = elPx.filter(q => { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.y > P.top && Math.abs(q.vy) > 30 && q.vy > 0) { q.vy = -q.vy * 0.08; q.vx = (Math.random() < 0.5 ? -1 : 1) * (60 + Math.random() * 120); } const v = q.t / q.l; if (v >= 1) return false; ctx.globalAlpha = v > 0.6 ? (1 - v) / 0.4 : 1; ctx.fillStyle = `rgb(${EL_FIRE[Math.min(5, Math.floor(v * 6))]})`; ctx.fillRect(q.x - q.s / 2, q.y - q.s / 2, q.s, q.s); return true; }); ctx.globalAlpha = 1;
  if (u < 1) { const sc = 1 - 0.8 * elEase(u, 0.1, 1), cy = S.cy + (y2 - S.cy) * e, us = S.u * sc, al = Math.min(1, (1 - u) / 0.1);
    if (P.t > EL_L.s0 - 0.5) elPixels(S.cx, cy + k.b * us, (u > 0 ? 6 : 2) * dt * 60, 0, (150 + 200 * u) * (0.5 + 0.5 * sc), us * 3, Math.max(1.2, us * 0.8));
    ctx.save(); ctx.globalAlpha = al; if (sc > 0.999) drawHomeShip(hl, lt); else if (homeShipCv) { const w = homeShipCv.width / dpr, h = homeShipCv.height / dpr, ax = (-k.l + 4) * S.u, ay = (-k.t + 4) * S.u; ctx.drawImage(homeShipCv, S.cx - ax * sc, cy - ay * sc, w * sc, h * sc); } ctx.restore(); }
  const a = elEase(P.t, EL_L.f0, EL_L.end - 0.05); if (a > 0) { ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.fillRect(0, 0, W, H); }
}

// ===== Arène =====
let elA = null;            // la partie : { ships, me, score, … }
const elFree = (P, x, y, m) => P.every(s => hyp(s.x - x, s.y - y) > s.ext + m);
// ===== Les arènes =====
// n : nombre de joueurs imposé (sinon, celui du curseur) ; dim(n) : [largeur, hauteur, rayon si elle est ronde] ; sp(n) : places de départ [x, y, cap] (sinon au hasard, loin les
// unes des autres) ; gen(spots) : les astres ; rl : durée des recharges (×) ; min, t : l'arène ronde se referme jusqu'à ce rayon, en t secondes
const elCirc = (n, d, a = () => undefined) => { const r = Math.random() * Math.PI * 2; return Array.from({ length: n }, (_, i) => { const t = r + i * Math.PI * 2 / n; return [EL_W / 2 + Math.cos(t) * d, EL_H / 2 + Math.sin(t) * d, a(t)]; }); }; // en cercle, à égale distance du centre
const elNez = t => t + Math.PI; // le nez vers le centre
function elMk() { // de quoi composer une arène à la main
  const planets = [], belts = [], add = (p, x, y) => { p.x = Math.round(x); p.y = Math.round(y); delete p.drift; p.name = infNamePick(p.star); return planets.push(p) - 1; };
  return { planets, belts, C: EL_W / 2,
    pl(x, y, r, o = {}, nude = true) { const p = randBody(); p.r = Math.round(r); if (nude) infNoRings(p); else infRings(p); return add(Object.assign(p, o), x, y); },
    st(x, y, r, dz) { const S = randStar(); S.r = Math.round(r); S.dz = dz; S.az = Math.min(S.az, dz - 0.3); infStarZones(S); return add(S, x, y); },
    bh(x, y, r) { const S = randStar(); S.r = Math.round(r); S.az = S.dz = undefined; S.trou = true; return add(S, x, y); } };
}
const EL_AR = [
  { nom: 'Midgard', txt: 'La grande arène : un système différent à chaque bataille', dim: () => [6000, 6000, 0], gen: s => elGen(s) },
  { nom: 'Œil d’Apophis', txt: 'Arène fermée autour d’un trou noir géant : presque pas de place', n: 4, dim: () => [2500, 2500, 1250], sp: n => elCirc(n, 890, t => t + Math.PI / 2), // tous dans le même sens, comme un manège
    gen: () => { const M = elMk(), k = M.bh(M.C, M.C, 125); M.belts.push({ p: k, r: 1160, w: 70, vc: 0.5, rs: 1.4 }); return M; } },
  { nom: 'Valhalla', txt: 'Duel à deux, entre quatre piliers', n: 2, dim: () => [3200, 3200, 1600], sp: n => elCirc(n, 1330, elNez),
    gen: s => { const M = elMk(), a0 = Math.atan2(s[0][1] - M.C, s[0][0] - M.C) + Math.PI / 4; M.pl(M.C, M.C, 140, {}, false); for (let i = 0; i < 4; i++) { const a = a0 + i * Math.PI / 2, x = M.C + Math.cos(a) * 860, y = M.C + Math.sin(a) * 860; if (i % 2) M.st(x, y, 75, 2.6); else M.pl(x, y, 120); } return M; } },
  { nom: 'Cœur de Râ', txt: 'Un soleil immense, des planètes en mouvement, Gamma à volonté', dim: () => [4800, 4800, 2400], sp: n => elCirc(n, 2080, elNez),
    gen: () => { const M = elMk(), k = M.st(M.C, M.C, 240, 1.9); M.planets[k].g = 0.1; for (const [d, n, r0, r1] of [[790, 1, 55, 75], [1180, 2, 75, 105], [1600, 3, 90, 125]]) { const a = Math.random() * 6.28, dir = Math.random() < 0.5 ? 1 : -1; for (let i = 0; i < n; i++) M.pl(M.C, M.C, elRnd(r0, r1), { orbit: { p: k, d, a0: +((a + i * Math.PI * 2 / n) % 6.283).toFixed(2), dir } }); } return M; } },
  { nom: 'Labyrinthe d’Anubis', txt: 'Des couloirs entre les planètes : l’ennemi est au prochain tournant', dim: n => { const w = 1000 * Math.max(3, Math.ceil(Math.sqrt(n * 1.7)) + 1); return [w, w, 0]; },
    sp: n => { const k = EL_W / 1000, L0 = []; for (let i = 1; i < k; i++) for (let j = 1; j < k; j++) L0.push([i * 1000, j * 1000, elInt(4) * Math.PI / 2 + Math.PI / 4]); const o = [L0.splice(elInt(L0.length), 1)[0]]; while (o.length < n) { let b = 0, bd = -1; L0.forEach((q, i) => { const d = Math.min(...o.map(p => hyp(p[0] - q[0], p[1] - q[1]))) + Math.random(); if (d > bd) { bd = d; b = i; } }); o.push(L0.splice(b, 1)[0]); } return o; },
    gen: () => { const M = elMk(), k = EL_W / 1000; for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { const x = i * 1000 + 500 + elRnd(-40, 40), y = j * 1000 + 500 + elRnd(-40, 40); if ((i * 2 + j) % 5 === 2) M.st(x, y, elRnd(60, 85), 2.4); else M.pl(x, y, elRnd(110, 185)); } return M; } },
  { nom: 'Ragnarök', txt: 'L’arène se referme peu à peu : personne ne peut fuir', dim: () => [5600, 5600, 2800], min: 850, t: 110, sp: n => elCirc(n, 2300, elNez), gen: s => elGen(s, { bh: 0, st: 4, sys: 13, iso: 12, keep: [[2800, 2800, 480]] }) },
  { nom: 'Jörmungand', txt: 'Une géante indestructible, enlacée par le serpent d’astéroïdes', dim: () => [5000, 5000, 2500], sp: n => elCirc(n, 2150, elNez),
    gen: s => { const R = [[760, 110], [1250, 170], [1780, 130]], G = elGen(s, { bh: 0, st: 2, sys: 0, iso: 13, keep: [[2500, 2500, 420]], ok: (x, y, e) => { const d = hyp(x - 2500, y - 2500); return R.every(([r, w]) => Math.abs(d - r) > e + w / 2 + 10); } }), M = elMk(), k = M.pl(2500, 2500, 340, { inv: true }, false); M.belts.push(...R.map(([r, w]) => ({ p: k + G.planets.length, r, w, vc: 0.7, rs: 1.8 }))); return { planets: G.planets.concat(M.planets), belts: G.belts.concat(M.belts) }; } },
  { nom: 'Bifröst', txt: 'Un long couloir arc-en-ciel : ça passe ou ça casse', n: 4, dim: () => [1800, 7600, 0], sp: n => { const o = Array.from({ length: n }, (_, i) => [900, 600 + i * 6400 / (n - 1), i ? i === n - 1 ? -Math.PI / 2 : elInt(2) * Math.PI - Math.PI / 2 : Math.PI / 2]); return Math.random() < 0.5 ? o : o.reverse(); },
    gen: s => { const M = elMk(), sd = elInt(2); M.st(900, 3800, 65, 2.8); let k = 0; for (let y = 1250; y < 6500; y += 640, k++) { if (Math.abs(y - 3800) < 450 || s.some(q => Math.abs(q[1] - y) < 330)) continue; const [r, g, b] = [0, 8, 4].map(n => { const h = (y - 1250) / 5250 * 290, q = (n + h / 30) % 12; return Math.round(255 * (0.55 - 0.4 * Math.max(-1, Math.min(q - 3, 9 - q, 1)))); }); M.pl((k + sd) % 2 ? 1330 : 470, y, elRnd(75, 115), { type: 'perso', style: rndPick(['cristal', 'glace', 'gaz', 'geante']), color: '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join(''), skin: undefined, pal: undefined, tint: undefined, shade: undefined }); } return M; } },
  { nom: 'Sköll et Hati', txt: 'Deux trous noirs encerclent un soleil', dim: () => [5600, 5600, 2800], sp: n => elCirc(n, 2350, elNez),
    gen: s => { const a = Math.random() * Math.PI * 2, x = Math.cos(a) * 1050, y = Math.sin(a) * 1050, C = 2800, G = elGen(s, { bh: 0, st: 1, sys: 9, iso: 10, keep: [[C, C, 330], [C + x, C + y, 450], [C - x, C - y, 450]] }), M = elMk(); M.st(C, C, 110, 2.6); M.bh(C + x, C + y, 115); M.bh(C - x, C - y, 115); return { planets: G.planets.concat(M.planets), belts: G.belts }; } },
  { nom: 'Forge de Thor', txt: 'Aucun abri, et les armes se rechargent trois fois plus vite', n: 6, rl: 1 / 3, dim: () => [4000, 4000, 2000], sp: n => elCirc(n, 1600, elNez),
    gen: s => { const M = elMk(), a0 = Math.atan2(s[0][1] - M.C, s[0][0] - M.C) + Math.PI / 6; M.st(M.C, M.C, 85, 3); for (let i = 0; i < 6; i++) { const a = a0 + i * Math.PI / 3; M.pl(M.C + Math.cos(a) * 950, M.C + Math.sin(a) * 950, elRnd(38, 55)); } return M; } }
];
let elTrn = false; // la prochaine bataille est un entraînement : une bataille comme les autres, dont rien n'est gardé (ni stats, ni trophées, ni score)
let elAr = EL_AR[0], elArL = -1; // l'arène en cours ; la dernière tirée au hasard
const elArSet = (k, n) => { elAr = EL_AR[k] || EL_AR[0]; [EL_W, EL_H, EL_RO] = elAr.dim(n); return elAr; };
const elArRnd = (hum = 1) => { let k; do k = elInt(EL_AR.length); while (k === elArL || (EL_AR[k].n && EL_AR[k].n < hum)); /* (assez de places pour tous les joueurs) */ return (elArL = k); };
const elRo = () => { if (!elAr.min || !elA) return EL_RO; const k = Math.max(0, Math.min(1, (wt - elA.go - 10) / elAr.t)); return EL_RO + (elAr.min - EL_RO) * k; }; // rayon, en ce moment
const elEdge = (x, y) => EL_RO ? elRo() - hyp(x - EL_W / 2, y - EL_H / 2) : Math.min(x, EL_W - x, y, EL_H - y); // distance au bord (négative : dehors)
const elInto = (x, y, m) => { if (!EL_RO) return [Math.max(m, Math.min(EL_W - m, x)), Math.max(m, Math.min(EL_H - m, y))]; const X = x - EL_W / 2, Y = y - EL_H / 2, d = hyp(X, Y) || 1, k = Math.min(1, Math.max(0, elRo() - m) / d); return [EL_W / 2 + X * k, EL_H / 2 + Y * k]; };
const elAny2 = m => { for (let k = 0; k < 60; k++) { const x = elRnd(0, EL_W), y = elRnd(0, EL_H); if (elEdge(x, y) >= m) return [x, y]; } return [EL_W / 2, EL_H / 2]; }; // un point au hasard, à m du bord
function elArMini(k, w, h) { // sa carte en petit, pour la choisir
  const keep = [elAr, EL_W, EL_H, EL_RO], cvT = el('canvas', { width: w * dpr, height: h * dpr, style: `position:static;display:block;flex:none;width:${w}px;height:${h}px` }), g = cvT.getContext('2d'); g.scale(dpr, dpr); const mc = modeColors();
  if (k < 0) { g.fillStyle = '#fff'; g.font = `800 26px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', w / 2, h / 2); return cvT; }
  try { const n = EL_AR[k].n || 7; elArSet(k, n); const sp = elAr.sp ? elAr.sp(n) : [], G = elAr.gen(sp), z = Math.min((w - 4) / EL_W, (h - 4) / EL_H); g.translate(w / 2 - EL_W * z / 2, h / 2 - EL_H * z / 2); g.scale(z, z); const P = G.planets.map(p => { if (!p.orbit) return p; const q = G.planets[p.orbit.p]; return { ...p, x: q.x + Math.cos(p.orbit.a0) * p.orbit.d, y: q.y + Math.sin(p.orbit.a0) * p.orbit.d }; });
    const disc = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, Math.max(r, 1.1 / z), 0, 7); g.fill(); }, ring = (x, y, r, c, l) => { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
    for (const b of G.belts) ring(P[b.p].x, P[b.p].y, b.r, 'rgba(170,150,125,.55)', b.w); P.forEach((p, i) => { if (p.trou) { disc(p.x, p.y, p.r * 0.38 * INF_LENS, 'rgba(255,150,60,.35)'); ring(p.x, p.y, p.r * 0.9, '#ffb45a', 1.2 / z); disc(p.x, p.y, p.r * 0.75, '#000'); } else if (p.star) disc(p.x, p.y, p.r * 1.3, '#ffd873'); else disc(p.x, p.y, p.r * 1.15, p.color || ['#7f9bc4', '#b98d6d', '#8fb59a', '#a6a3ad'][i % 4]); });
    const q = g.createLinearGradient(0, 0, EL_W, EL_H); q.addColorStop(0, mc.lv.col); q.addColorStop(1, mc.inf.col); g.strokeStyle = q; g.lineWidth = 1.4 / z; g.beginPath(); if (EL_RO) g.arc(EL_W / 2, EL_H / 2, EL_RO, 0, 7); else g.rect(0, 0, EL_W, EL_H); g.stroke(); if (elAr.min) { g.setLineDash([3 / z, 3 / z]); g.beginPath(); g.arc(EL_W / 2, EL_H / 2, elAr.min, 0, 7); g.stroke(); }
  } finally { [elAr, EL_W, EL_H, EL_RO] = keep; } return cvT;
}
function elGen(spots, o = {}) { // o : combien de trous noirs, d'étoiles, de systèmes, de petits astres ; keep : ce qui reste dégagé [x, y, rayon] ; ok : où l'on peut poser. Les astres : surtout des planètes et des lunes, un peu moins d'étoiles, très peu de trous noirs ; tout au hasard
  const planets = [], belts = [], sys = spots.map(([x, y]) => ({ x, y, ext: EL_LEN * 0.6 + 90 })).concat((o.keep || []).map(([x, y, ext]) => ({ x, y, ext }))), /* (les places de départ restent dégagées) */ cap = (p, m) => { p.r = Math.max(20, Math.min(m, p.r)); };
  const put = (s, gap) => { for (let k = 0; k < 80; k++) { const m = 250 + s.ext * 0.4, x = elRnd(m, EL_W - m), y = elRnd(m, EL_H - m); if (elEdge(x, y) < m || (o.ok && !o.ok(x, y, s.ext)) || !elFree(sys, x, y, s.ext + gap)) continue;
    const base = planets.length; s.bodies.forEach(p => { p.x = x; p.y = y; delete p.drift; p.name = infNamePick(p.star); if (p.orbit) p.orbit.p += base; planets.push(p); }); for (const bl of s.belts || []) belts.push({ ...bl, p: base + bl.p }); sys.push({ x, y, ext: s.ext }); return true; } return false; };
  const d0 = 0; // (gravité : celle des niveaux)
  for (let n = o.bh ?? elInt(3); n > 0; n--) { const S = randStar(); S.r = Math.round(elRnd(70, 110)); S.az = undefined; S.dz = undefined; S.trou = true; put({ bodies: [S], ext: S.r * 0.38 * EL_BH + 40 }, 170); } // trous noirs : 0 à 2
  for (let n = o.st ?? 5 + elInt(3); n > 0; n--) { const s = infStarSys(1, d0); cap(s.bodies[0], 110); infStarZones(s.bodies[0]); put(s, 130); }
  for (let n = 0; n < (o.sys ?? 30); n++) { const s = infPlanetSys(1, d0), q = s.bodies[0]; if (q.r < 70 && s.bodies.length < 2 && !s.belts.length) { q.r = Math.round(elRnd(70, 240)); s.ext = q.r * (hasRings(q) ? 2.4 : 1) + 20; }
    if (!s.belts.length) { let g = 0; for (const m of s.bodies.slice(1)) { const a = Math.round(m.r * 0.5); m.r += a; g += a; m.orbit.d += g; g += a; } s.ext += g; } // lunes plus grosses, orbites écartées d'autant
    put(s, 110); }
  for (let n = 0; n < (o.iso ?? 32); n++) { const p = randBody(); p.r = Math.round(elRnd(35, 125)); infRings(p); put({ bodies: [p], ext: p.r * (hasRings(p) ? 2.4 : 1) + 15 }, 90); } // petits astres isolés
  return { planets, belts };
}
// définition : dans l'arène, celle de l'écran (jusqu'à 3 pixels par point, 2 ailleurs)
function elDpr(on) { const w = Math.max(1, Math.min(window.devicePixelRatio || 1, on ? 3 : 2) * renderK); eliteMode = on; if (Math.abs(dpr - w) < 0.01) return; const l = L; L = null; try { resize(); } finally { L = l; } }
// les astres sont peints à la définition exacte de l'écran, et seulement ceux qu'on voit (ou qui vont entrer dans la vue) : les autres ne coûtent rien
function elPaint(i) { const p = L.planets[i].star ? liveStarP(i) : visP(i), sk = !p.star && skinOf(p), g = globeMaps[i]; freeCv(textures[i]); freeCv(nightTex[i]); if (g) freeCv(g.c); globeMaps[i] = null;
  bodyRGB[i] = undefined; textures[i] = paintBody(p, p.r * scale * dpr, texSeed(i)); nightTex[i] = sk === 'cite' || sk === 'cendre' || (!p.star && mkNight(p)) ? paintBody(p, p.r * scale * dpr, texSeed(i), false, true) : null;
  if ((p.roll || p.spin) && !p.star) { const c = wrapMap(p, texR(p), texSeed(i)); globeMaps[i] = { c, S: c.height, r: p.r }; } }
function elTex(ms = 5) {
  if (!B) return; const mx = 420 / Math.max(0.3, scale / baseScale), todo = []; let miss = false;
  for (const b of B) { const i = b.i, t = textures[i]; if (b.gone || b.bh) continue; const m = b.r * 3 + mx; if (!elOn(b.x, b.y, m)) { if (t && t.width && !elOn(b.x, b.y, m + 1500)) { freeCv(t); freeCv(nightTex[i]); if (globeMaps[i]) freeCv(globeMaps[i].c); textures[i] = nightTex[i] = globeMaps[i] = null; } continue; }
    const none = !t || !t.width, want = Math.max(8, Math.min(1500, L.planets[i].r * scale * dpr * 2)); if (!none && (elV.size || t.width > want * 0.8)) continue; const see = elOn(b.x, b.y, b.r); if (none && see) miss = true; todo.push([none ? see ? 0 : 1 : 2, hyp(b.x - elA.cam.x, b.y - elA.cam.y), i]); }
  todo.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const t1 = elClock(); for (const [, , i] of todo) { elPaint(i); if (elClock() - t1 > (miss ? Math.max(ms, 14) : ms)) break; }
}
const elClock = () => Date.now();
const elZn = c => { const n = c.el.zn = [0, 0, 0, 0, 0]; for (const [i, j] of c.cells) n[elCellZ(c, i, j)]++; }; // ses cases au départ, par zone
function elStart(G0 = null) { // G0 : en ligne, l'arène envoyée par l'hôte (voir enligne.js)
  elZQuit();
  const host = netHost(), HP = host ? net.P.filter(p => p.ok).slice(0, EL_FOES[1]) : [], nbh = 1 + HP.length; // joueurs (HP : les invités de l'hôte)
  homeBg = false; touches.clear(); keys.clear(); elV.clear(); cancelJobs();
  const tr = elTrn && !G0 && !net, ark = G0 ? G0.ar : elSet.a < 0 || (EL_AR[elSet.a].n && EL_AR[elSet.a].n < nbh) ? elArRnd(nbh) : elSet.a, nb = G0 ? G0.s.length - 1 : EL_AR[ark].n ? EL_AR[ark].n - 1 : Math.max(nbh, elSet.n > 1 ? elSet.n : 1 + EL_FOES[0] + elInt(EL_FOES[1] - EL_FOES[0] + 1)) - 1, ar = elArSet(ark, nb + 1), spots = G0 ? G0.s.map(q => [q.x, q.y]) : ar.sp ? ar.sp(nb + 1) : []; elA = null; for (let need = 2300; spots.length < nb + 1; need *= 0.997) { const x = elRnd(500, EL_W - 500), y = elRnd(500, EL_W - 500); if (spots.every(q => hyp(q[0] - x, q[1] - y) > need)) spots.push([x, y]); } // places de départ : loin les unes des autres
  const G = G0 || ar.gen(spots), Lx = { name: 'Élite', h: EL_H, w: EL_W, planets: G.planets, belts: G.belts, start: { p: 0, a: -Math.PI / 2 }, steps: [], fuel: 1, time: 1e6, sky: 'hasard' };
  if (HP.length) for (let i = spots.length - 1; i > 0; i--) { const j = elInt(i + 1); [spots[i], spots[j]] = [spots[j], spots[i]]; } // (à plusieurs : les places de départ sont tirées au sort)
  elDpr(true); view.z = 1; scale = baseScale; loadLevel(lvl, Lx); setLastMode('elite');
  eliteMode = true; newSky(); launched = departed = true; ship.dead = true; nameT = -1e9; screen = 'game'; state = 'play';
  L._dyn = L._dyn || newDyn(); const D = L._dyn;
  L.planets.forEach((p, i) => { if (!p.trou) return; const m = bodyMass(p) * 2; (D.bh = D.bh || {})[i] = true; (D.sk = D.sk || {})[i] = 0.38; D.rmax[i] = p.r * 0.38; D.m[i] = m; (D.zk = D.zk || {})[i] = { az: 6.5, dz: EL_BH }; (D.bhg = D.bhg || {})[i] = { m0: m, t0: 0 }; }); const P0 = host && L.planets.map(q => ({ ...q })); // déjà formé, immobile : il ne défait que ce qui entre dans sa zone
  invalidate(L); B = snapshot(L, 0);
  // l'intelligence des adversaires : autant de « simple » que de « complexe » (1 à 3 de chaque selon le nombre), les autres entre les deux ; l'ordre est tiré au hasard. (Difficulté « Très simple » ou « Très complexe » : tous du même niveau)
  const nbot = nb + 1 - nbh, ex = Math.round(nbot * 2 / 7), m0 = elInt(2), lv = Array.from({ length: nbot }, (_, i) => elSet.d !== 1 ? (elSet.d ? 3 : 0) : i < ex ? 0 : i < 2 * ex ? 3 : 1 + (i + m0) % 2); for (let i = lv.length - 1; i > 0; i--) { const j = elInt(i + 1); [lv[i], lv[j]] = [lv[j], lv[i]]; }
  elA = { tr, ar: ark, rot: 0, go: 5.6, me: null, ships: [], score: 0, pops: [], fin: 0, end: null, sd: false, cam: null, t0: performance.now(), rec: false, dmg: 0, kills: 0, g4d: 0, gas: [], rings: [], pr: [], on: !!G0 || HP.length > 0, df: G0 || HP.length ? undefined : elSet.d, al: !!elPick.al }; // (on, df, al : pour les statistiques, voir stats.js)
  spots.forEach(([x, y, a0], k) => { const q = G0 && G0.s[k], me = G0 ? k === G0.k : !k, np = !G0 && k ? HP[k - 1] : null, fr = !me && (G0 ? !!q.h : !!np), pk = q ? q.p : me ? { ...elMine(), w: armMine() } : fr ? np.pick : { ...elAny(), w: armRnd() }; // fr : un autre joueur (np : sa liaison, chez l'hôte)
    const c = cruNew(elDef(pk, x, y, q ? q.a : a0 ?? Math.random() * Math.PI * 2), q ? q.t : me ? 0.7 : fr ? 0.85 + k * 0.1 : 1.2 + k * 0.32);
    cruNoG.add(c.id); c.lasT = c.tOut = Infinity; c.dvx = c.dvy = c.w = 0; elCoef(c); c.el = { c, k, rot: elRot, pk, me, hu: me || fr, net: fr, np: fr ? np : null, nom: fr ? String(q ? q.h : np.nom).slice(0, 14) : '', lv: me || fr ? -1 : q ? q.lv : lv[k - nbh], f: 0, gz: 0, br: 0, fk: 0, fb: 0, ta: c.a, pts: 0, ptb: 0, g4: 0, gm: 1, gmOn: false, gmU: false, gv: null, gk: 0, go: 0, ga: 0, bk: false, rv: 0, gmT: elA.go, gmE: -9, sh: null, aim: false, aimT: 0, on: null, hit: null, ch: null, md: 0, arm: armPair(pk.w), sv: null, cd: 0, rl: [0, 0, 0, 0, 0, 0], z: 0, zn: null, c0: c.cells, tgt: null, nt: 0, side: Math.random() < 0.5 ? -1 : 1, wp: null, sd: null };
    c.el.md = c.el.arm.find(w => w !== 4); c.el.sp0 = [x, y]; elZn(c); infCru.push(c); elA.ships.push(c.el); }); elA.me = elA.ships[G0 ? G0.k : 0]; armNext(elA.me.arm); // (un autre duo d'armes pour la prochaine bataille)
  if (net) netBattle(G0, P0, G.belts); else if (netBye) elA.note = { txt: netBye, t: performance.now() }; netBye = '';
  elCam(); elTex(2000);
}
function elQuit() { elZQuit(); netLeave(); elA = null; elVA = 0; elDpr(false); touches.clear(); keys.clear(); elV.clear(); cancelJobs(); screen = 'home'; homeP = homePage = 2; }

// ----- un pas de jeu -----
function elTick() {
  const A = elA; if (!A) return; if (netGuest()) { netTick(); return; }
  if (net) netSparks(false);
  if (L._dyn) stepDyn(DT); wt += DT; B = snapshot(L, wt);
  const live = A.ships.filter(s => !s.c.dead);
  if (wt >= A.go) { if (!A.sd && live.length === 2) { A.sd = true; A.sdT = wt; }
    for (const s of live) { if (!s.hu && !armPar(s)) elBrain(s, live); elSight(s, live); if (s.me) elPilot(s); else if (s.net) elPilot(s, netJets(s)); else if (elLock(s)) { s.gv = null; s.rv = 0; elGamma(s); elFly(s, 0, 0, null); } else { elBotGamma(s, live); if (s.z) { if (s.gv && elOff(s, s.gv.x, s.gv.y)) s.gv = null; if (s.z & 1) s.rv = 0; } elGamma(s); if (s.gmOn) { s.rv = 0; elFly(s, 0, 0, null); } else elFly(s, s.z & 2 ? 0 : s.gz, s.z & 1 ? 0 : s.br, elTurnTo(s, s.ta), EL_BOTS[s.lv].turn); } } }
  elHot(live); armTick(live); for (const s of live) elBounce(s); elShips(live);
  infCruTick();
  for (const s of A.ships) if (s.c.dead && s.deadT === undefined) elDied(s);
  elGasTick(); for (const s of live) if (!s.c.dead) elGas(s);
  if (!A.me.c.dead) { ship.x = A.me.c.x; ship.y = A.me.c.y; elGraze(A.me); elZTick(); }
  for (const s of live) if (!s.me && !s.c.dead) elGraze(s);
  if (!A.fin && wt >= A.go) { const l = A.ships.filter(s => !s.c.dead); if (l.length > 1 && l.every(s => (s.z & 1 || (s.z & 12) === 12) && (s.g4 < 1 || s.z & 2))) { if (A.dz === undefined) A.dz = wt; else if (wt - A.dz > (l.some(s => s.arm.includes(4) && !(s.z & 2)) ? 2 : 1) * EL_DZ /* (il lui reste des mines : plus longtemps) */) elWin([...l].sort((p, q) => elRaw(q) - elRaw(p) || (q.nk || 0) - (p.nk || 0))[0]); } else A.dz = undefined; } // plus personne ne peut viser (ni foncer, bouclier levé) : au bout d'un moment, le meilleur score l'emporte
  if (A.sd && elAr.n !== 2) for (const s of A.ships) if (!s.sd || wt - s.sd.t > 2.5) s.sd = { x: s.c.x + elRnd(-320, 320), y: s.c.y + elRnd(-320, 320), t: wt }; // duel au sommet : la position approximative de chacun (sauf dans une arène de duel : là, chacun cherche l'autre)
  if (!A.fin) { const l = A.ships.filter(s => !s.c.dead); if (l.length > 1) { if (A.me.c.dead && !A.end) elEnd(false, l.length); }
    else { if (A.tie === undefined) A.tie = wt; if (!l.length || wt - A.tie >= EL_TIE) elWin(l[0] || elTie()); } } // la bataille est finie, avec ou sans le joueur : le classement final s'affiche 3 s plus tard (elEndA)
  if (net) { netSparks(true); if (netHost()) netSend(); }
  elCull();
}
function elCull() {
  if (Math.round(wt / DT) % 8 === 0) { const m = 500, V = elVb(), x0 = V[0] - m, x1 = V[2] + m, y0 = V[1] - m, y1 = V[3] + m; // la matière partie loin de la vue : effacée
    for (const q of particles) if (q.x < x0 || q.x > x1 || q.y < y0 || q.y > y1) { q.life = 0; q.dead = true; }
    const o = netHost() ? elA.ships.filter(s => s.net).map(s => s.c) : []; flyRocks = flyRocks.filter(q => (q.x > x0 - 600 && q.x < x1 + 600 && q.y > y0 - 600 && q.y < y1 + 600) || o.some(c => Math.abs(q.x - c.x) < 900 && Math.abs(q.y - c.y) < 1300)); { let n = particles.length - 12000; if (n > 0) for (const q of particles) { if (n-- <= 0) break; if (q.life > 1) { q.life = 0.4 + Math.random() * 0.6; q.max = 1; } } } } // (trop de matière : la plus ancienne s'efface en douceur, jamais d'un coup)
}
// dès que la charge du laser est lancée et jusqu'à ce que le rayon s'éteigne, les commandes sont coupées (joueurs et adversaires), comme si l'on levait le doigt : la rotation s'arrête, le croiseur glisse sur son élan
const EL_DZ = 45, EL_BEAM = 0.8, elLock = s => s.ch !== null || armPar(s) /* (électrocuté par un harpon) */ || !!s.sv /* (la salve est en train de partir) */ || infLasers.some(l => l.el === s && wt - l.t0 < EL_BEAM);
const elTurnEnd = (w, t) => { const b = EL_WACC / 2, q = Math.min(t, Math.abs(w) / b); return w * q - Math.sign(w) * b * q * q / 2; }; // ce qu'il tourne encore avant de s'arrêter
// vol : aucun effet de la gravité. Les réacteurs (à l'arrière) font avancer, le nez se tourne d'autant plus vite qu'on avance, et la course suit le nez
function elFly(s, gas, brake, ta, turn = 1) { // gas, brake : 0 → 1 ; ta : cap voulu (null : tout droit)
  const c = s.c; if (c.suck || c.out) return; const hx = Math.cos(c.a), hy = Math.sin(c.a); let v = hyp(c.dvx, c.dvy); const f = c.dvx * hx + c.dvy * hy;
  const fl = (s.bo !== undefined && wt - s.bo < 1) || (s.bu !== undefined && wt - s.bu < 0.7); if (fl) { gas = brake = 0; s.rv = 0; } if (f > 1) s.bk = false; // il vient de rebondir : une seconde à dériver en pivotant, avant de reprendre la main
  if (s.gmU) { // Gamma : il file dans la direction voulue sans tourner ; ce qui reste d'élan continue tout droit
    if (s.gv) { const g = EL_GMA * s.gv.p * DT, nx = c.dvx + s.gv.x * g, ny = c.dvy + s.gv.y * g, n = hyp(nx, ny), mx = Math.max(EL_VAX, v), k = n > mx ? mx / n : 1; c.dvx = nx * k; c.dvy = ny * k; }
  } else if (wt - s.gmE < 4 && !fl && Math.abs(c.dvy * hx - c.dvx * hy) > 6) { // juste après : la dérive de côté s'amortit, sans se changer en vitesse vers l'avant
    const l = c.dvy * hx - c.dvx * hy, k = l - l * Math.exp(-1.6 * DT); c.dvx += hy * k; c.dvy -= hx * k; if (f < 0) { c.dvx -= hx * f * 0.9 * DT; c.dvy -= hy * f * 0.9 * DT; }
  } else if (v > 0.01 && !fl) { // la course rejoint le nez, sans perdre de vitesse (en marche arrière, après un choc, elle s'amortit)
    if (f > 0) { const va = Math.atan2(c.dvy, c.dvx), d = elWrap(c.a - va), a = va + Math.max(-EL_VIR * DT, Math.min(EL_VIR * DT, d)); c.dvx = Math.cos(a) * v; c.dvy = Math.sin(a) * v; } else if (s.bk) { const va = Math.atan2(c.dvy, c.dvx), d = elWrap(c.a + Math.PI - va), a = va + Math.max(-EL_VIR * DT, Math.min(EL_VIR * DT, d)); c.dvx = Math.cos(a) * v; c.dvy = Math.sin(a) * v; } /* marche arrière : la course suit la poupe */ else { const k = Math.exp(-0.9 * DT); c.dvx *= k; c.dvy *= k; }
  }
  if (brake > 0 && !s.gmU) { v = hyp(c.dvx, c.dvy); if (v > 0) { const k = Math.max(0, v - EL_BRK[v > EL_VMAX ? 1 : 0] * (1 + Math.min(1, s.fb / brake)) /* comme à l'arrière : flammes formées, poussée doublée */ * brake * DT) / v; c.dvx *= k; c.dvy *= k; v *= k; } }
  if (s.rv > 0 && !s.gmU) { const g = EL_ACC[0] * (1 + Math.min(1, s.fb / s.rv)) * s.rv * DT, nx = c.dvx - hx * g, ny = c.dvy - hy * g, n = hyp(nx, ny), mx = Math.max(EL_VMAX, v), k = n > mx ? mx / n : 1; c.dvx = nx * k; c.dvy = ny * k; } // marche arrière
  if (gas > 0) { const g = (f < -1 ? EL_BRK[0] : EL_ACC[v > EL_VMAX ? 1 : 0]) * (1 + Math.min(1, s.fk / gas)) /* flammes formées : poussée doublée */ * gas * DT, nx = c.dvx + hx * g, ny = c.dvy + hy * g, n = hyp(nx, ny), mx = Math.max(EL_VAX, v), k = n > mx ? mx / n : 1; c.dvx = nx * k; c.dvy = ny * k; }
  s.f = c.dvx * hx + c.dvy * hy;
  // bord de l'arène : une barrière qui repousse
  const e = 200; if (EL_RO) { const X = EL_W / 2 - c.x, Y = EL_H / 2 - c.y, d = hyp(X, Y) || 1, k = elRo() - d; if (k < e) { const p = (e - k) * 0.8 * DT, vi = (c.dvx * X + c.dvy * Y) / d, mn = elAr.min ? 24 : 6 /* (elle se referme : il faut aller plus vite qu'elle) */, g = k < 60 ? Math.max(p, mn - vi) : p; c.dvx += X / d * g; c.dvy += Y / d * g; } }
  else for (const [p, q, w] of [['x', 'dvx', EL_W], ['y', 'dvy', EL_H]]) { if (c[p] < e) { c[q] += (e - c[p]) * 0.8 * DT; if (c[p] < 60) c[q] = Math.max(6, c[q]); } else if (c[p] > w - e) { c[q] -= (c[p] - w + e) * 0.8 * DT; if (c[p] > w - 60) c[q] = Math.min(-6, c[q]); } }
  const d = ta === null ? 0 : elWrap(ta - c.a), wm = EL_WMAX * turn * (EL_W0 + (1 - EL_W0) * Math.min(1, v / EL_VMAX)), wf = EL_WACC * (s.me || s.net || elLock(s) ? 0.5 : 1) /* joueur, et tous pendant la charge et le tir : freiner une rotation prend deux fois plus de temps que la lancer */, w = Math.sign(d) * Math.min(wm, Math.sqrt(2 * wf * 0.8 * Math.abs(d))), wa = w * c.w >= 0 && Math.abs(w) < Math.abs(c.w) ? wf : EL_WACC;
  if (!fl) c.w += Math.max(-wa * DT, Math.min(wa * DT, w - c.w)); if (Math.abs(d) < 0.002 && Math.abs(c.w) < 0.01) c.w = 0;
  s.fk = gas > s.fk ? Math.min(gas, s.fk + DT / INF_FLAME_T) : Math.max(gas, s.fk - DT / 0.3); // la flamme se forme petit à petit
  elFb(s, s.gmU ? 0 : Math.max(brake, s.rv || 0)); // et celle de l'avant, quand il freine ou recule
}
const elFb = (s, f) => { s.fb = f > s.fb ? Math.min(f, s.fb + DT / INF_FLAME_T) : Math.max(f, s.fb - DT / 0.3); };
function elFront(c) { // d'où sortent les flammes de freinage : le nez ; s'il est creux, les deux pointes de l'avant
  const F = c.frt; if (F && F.n === c.cells.length && F.of === c.cells) return F.P; const at = (i, j) => [((i + 1) / c.gw - 0.5) * c.len, ((j + 0.5) / c.gh - 0.5) * c.wd]; let M = -1, m = -1, T = [[-1, 0, 0], [-1, 0, 0]];
  for (const [i, j] of c.cells) { if (i > M) M = i; if (Math.abs(j + 0.5 - c.gh / 2) <= 1 && i > m) m = i; const t = T[j + 0.5 < c.gh / 2 ? 0 : 1]; if (i > t[0]) { t[0] = i; t[1] = j; t[2] = 1; } else if (i === t[0]) { t[1] += j; t[2]++; } }
  const P = m >= M - c.gw * 0.12 ? [at(m, c.gh / 2 - 0.5)] : T.filter(t => t[0] >= M - c.gw * 0.12).map(t => at(t[0], t[1] / t[2])); c.frt = { n: c.cells.length, of: c.cells, P }; return P;
}
// joueur : comme en Infinite. Doigt à l'arrière du vaisseau : les réacteurs poussent ; à l'avant : il freine, puis recule ; ailleurs : c'est le guide, le nez part à l'opposé du doigt
const elJets = () => { ship.ang = elA.me.c.a; let J = ctrlJets(); if (!touches.size && keys.size) { const k = keyThrust(); J = k ? [k] : []; } if (ctrlUp()) J = J.map(v => toShip(v, 1)); else if (elVA) J = J.map(v => elTurn(v, -elVA)); return J; };
function elPilot(s, J = elJets()) {
  const c = s.c; if (elLock(s)) J = [];
  if (s.z && s.gmOn) J = J.filter(v => !elOff(s, v.x, v.y));
  let gas = 0, brake = 0, gx = 0, gy = 0; for (const v of J) { const e = elWrap(Math.atan2(v.y, v.x) - c.a), d = Math.abs(e); if (d < EL_REAR) { if (!(s.z & 2)) gas = Math.max(gas, v.p); } else if (d > Math.PI - 0.6) { if (!(s.z & 1)) brake = Math.max(brake, v.p); continue; } if (d > 0.02 && s.z & (e > 0 ? 4 : 8)) continue; /* (zones perdues : ces commandes ne répondent plus) */ gx += v.x * v.p * (d < EL_REAR ? 0.35 : 1); gy += v.y * v.p * (d < EL_REAR ? 0.35 : 1); }
  s.J = J; if (s.gmOn) { gas = brake = gx = gy = 0; let x = 0, y = 0; for (const v of J) { x += v.x * v.p; y += v.y * v.p; } const p = Math.min(1, hyp(x, y)); s.gv = p > 0.02 ? { x: x / hyp(x, y), y: y / hyp(x, y), p } : null; if (s.gv) s.gmU = true; }
  s.rv = 0; if (brake > 0 && !gas) { const f = c.dvx * Math.cos(c.a) + c.dvy * Math.sin(c.a); if (f < 1 && (s.bk || Math.abs(c.dvy * Math.cos(c.a) - c.dvx * Math.sin(c.a)) < 6)) /* (s'il dérive de côté, il freine d'abord) */ { s.rv = brake; brake = 0; s.bk = true; } } // arrêté, si l'on continue de pousser à l'avant : marche arrière
  elGamma(s); elFly(s, gas, brake, gx || gy ? Math.atan2(gy, gx) : null);
}
// ----- Gamma (joueur et adversaires) : la jauge se remplit près des étoiles, dans leur zone de décomposition, comme dans les niveaux. Son bouton passe les commandes en
// bleu : le croiseur est poussé dans n'importe quelle direction, à l'opposé du doigt, sans tourner. Une fois entamée, elle se vide en GAMMA_TIME
const EL_GMA = 70; // poussée (m/s²)
// réglage gaucher (menu pause) : tout passe de l'autre côté (bouton et jauge Gamma à droite ; jauge 4D à gauche)
let elLeft = false; try { elLeft = localStorage.getItem('orbite-elite-gaucher') === '1'; } catch (e) {}
const elGammaBtn = () => armAt(armG); // (les trois boutons : à la place choisie par le joueur, voir armes.js)
function elGammaPress(s) { if (s.c.dead || s.c.suck || s.gmU || elLock(s)) return; if (s.gmOn) s.gmOn = false; else if (s.gm > 0.02) { s.gmOn = true; elFieldCv(s.c, 'gm'); } } // (pas encore servi : un second appui rend les commandes normales)
function elGammaO(s) { const c = s.c, hx = Math.cos(s.ga), hy = Math.sin(s.ga), t = elHull(c, c.x + hx * c.len, c.y + hy * c.len, -hx, -hy, c.len), d = (t < 0 ? 0 : c.len - t) + EL_GOF; return { x: c.x + hx * d, y: c.y + hy * d }; } // d'où sort la flamme : sur le contour bleu
function elGmFx(s) { const c = s.c; if (s.me || elOn(c.x, c.y, c.len)) { const o = elGammaO(s); for (let k = 0; k < 3; k++) { const a = s.ga + (Math.random() - 0.5) * 0.5, v = 120 + Math.random() * 120; // les mêmes étincelles bleues que dans les niveaux
    particles.push({ x: o.x, y: o.y, vx: c.dvx + Math.cos(a) * v, vy: c.dvy + Math.sin(a) * v, life: 0.25 + Math.random() * 0.35, max: 0.6, rgb: Math.random() < 0.5 ? '120,200,255' : '200,235,255', sz: 1.4, loc: 1 }); } } }
function elGamma(s) {
  const c = s.c; s.gk += Math.max(-DT * 5, Math.min(DT * 7, (s.gmU && s.gv ? s.gv.p : 0) - s.gk));
  s.go += Math.max(-DT * 3, Math.min(DT * 5, (s.gmOn ? 1 : 0) - s.go));
  if (s.gmU && s.gv) { s.ga = Math.atan2(-s.gv.y, -s.gv.x); elGmFx(s); }
  if (s.gmU) { s.gm = Math.max(0, s.gm - DT / GAMMA_TIME); if (s.gm <= 0) { s.gmU = s.gmOn = false; s.gv = null; s.gmE = wt; } return; }
  let k = 0; for (const S of B) { if (!S.star || S.bh || S.gone) continue; const dz = zoneOf(L, S.i, 'dz') * S.r; if (!dz || hyp(S.x - c.x, S.y - c.y) > dz + c.len * 0.6) continue; let d = 1e9; for (const [lx, ly] of c.pts) { const [x, y] = cruWorld(c, lx, ly); d = Math.min(d, hyp(x - S.x, y - S.y)); }
    if (d < dz) k = Math.max(k, 1 + 3 * Math.max(0, Math.min(1, (dz - d) / Math.max(1, dz - S.r)))); } // (le point de la coque le plus proche compte : plus vite tout près de l'étoile)
  if (k && s.gm <= 0.02) s.gmT = wt + 0.1; if (k) s.gm = Math.min(1, s.gm + DT / 3 * k);
}
const EL_REAR = 0.75; // demi-angle, à l'arrière, où le doigt allume les réacteurs
// vue « vaisseau vers le haut » (choix dans la pause) : la carte tourne autour du croiseur, de elVA. elScr : un point de l'arène, à l'écran
let elFix = true; try { elFix = localStorage.getItem('orbite-elite-commande') !== 'boussole'; } catch (e) {} // fixe : vaisseau vers le haut (la carte tourne) et quatre boutons ; boussole : carte fixe et cercle. Le bouton et la pause changent les deux ensemble
let elRot = elFix; const elVue = v => { elFix = elRot = v; touches.clear(); try { localStorage.setItem('orbite-elite-commande', v ? 'fixe' : 'boussole'); } catch (e) {} for (const s of elA ? elA.ships : []) if (!s.net) s.rot = v; };
let elVA = 0, elVCo = 1, elVSi = 0; const elCy = () => { const m = (safeTop + 60 + bandTop) / 2; return m + (bandTop - m) * 0.26; }; // hauteur du croiseur à l'écran : un peu sous le milieu
const elScr = (x, y) => { const X = ox + x * scale, Y = oy + y * scale; if (!elVA) return [X, Y]; const a = X - W / 2, b = Y - elCy(); return [W / 2 + a * elVCo - b * elVSi, elCy() + a * elVSi + b * elVCo]; };
const elUns = (X, Y) => { if (!elVA) return [X, Y]; const a = X - W / 2, b = Y - elCy(); return [W / 2 + a * elVCo + b * elVSi, elCy() - a * elVSi + b * elVCo]; }; // un point de l'écran, avant rotation
const elVb = () => { const P = [[0, 0], [W, 0], [0, H], [W, H]].map(p => elUns(...p)), X = P.map(p => (p[0] - ox) / scale), Y = P.map(p => (p[1] - oy) / scale); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; }; // ce que l'écran montre de l'arène (rectangle qui l'englobe)
const elTurn = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return { ...v, x: v.x * c - v.y * s, y: v.x * s + v.y * c }; };
function elSky(cvS) { // le ciel tourne avec la carte : ses copies en miroir le prolongent sans couture
  const D = hyp(W / 2, Math.max(elCy(), H - elCy())), cy = elCy(); for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const dx = Math.max(0, i * W - W / 2, W / 2 - (i + 1) * W), dy = Math.max(0, j * H - cy, cy - (j + 1) * H); if (hyp(dx, dy) > D) continue; ctx.save(); ctx.translate(i * W, j * H); if (i) { ctx.translate(W, 0); ctx.scale(-1, 1); } if (j) { ctx.translate(0, H); ctx.scale(1, -1); } ctx.drawImage(cvS, 0, 0, W + 0.5, H + 0.5); ctx.restore(); }
}
const elStars = () => { const D = hyp(W / 2, Math.max(elCy(), H - elCy())) + 60, o = []; for (const s of bgStars) for (const i of [-W, 0, W]) for (const j of [-H, 0, H]) if (hyp(s.x + i - W / 2, s.y + j - elCy()) < D) o.push({ x: s.x + i, y: s.y + j, a: s.a, s: s.s }); return o; };
const elOn = (x, y, m = 0) => { const [X, Y] = elScr(x, y), q = m * scale; return X > -q && X < W + q && Y > -q && Y < H + q; };
// chacun ne voit (et ne vise) que ce que montrerait son écran, le même pour tous
// (tout l'écran, y compris derrière les commandes ; il suffit d'en voir un bout)
const elView = (c, q) => { const m = q.len * 0.4, cy = elCy(); let dx = q.x - c.x, dy = q.y - c.y; if (c.el && c.el.rot) { const k = Math.cos(c.a + Math.PI / 2), s = Math.sin(c.a + Math.PI / 2); [dx, dy] = [dx * k + dy * s, dy * k - dx * s]; } /* (vue qui tourne avec le croiseur ; les adversaires ont la même que le joueur) */ return Math.abs(dx) < W / 2 / baseScale + m && dy > -cy / baseScale - m && dy < (H - cy) / baseScale + m; };
// où la ligne partant de (x0, y0) entre dans la silhouette (l'enveloppe) du croiseur c : distance, ou -1. Les creux de la coque comptent : dans le viseur, c'est touché
function elHull(c, x0, y0, hx, hy, end) {
  const P = c.hull; if (!P || P.length < 3) return -1; const [px, py] = cruLocal(c, x0, y0), ca = Math.cos(c.a), sa = Math.sin(c.a), ux = hx * ca + hy * sa, uy = -hx * sa + hy * ca; let t0 = 0, t1 = end, ar = 0;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; ar += a[0] * b[1] - a[1] * b[0]; } const sg = ar > 0 ? 1 : -1;
  for (let i = 0; i < P.length; i++) { const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length], nx = (by - ay) * sg, ny = -(bx - ax) * sg, d = (px - ax) * nx + (py - ay) * ny, v = ux * nx + uy * ny; if (Math.abs(v) < 1e-9) { if (d > 0) return -1; continue; } const t = -d / v; if (v < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); if (t0 > t1) return -1; }
  return t0;
}
const elSeen = b => elOn(b.x, b.y, b.r * (b.star ? 4.2 : 3) + 40);
const elClear = (x0, y0, x1, y1, thru = false) => { const dx = x1 - x0, dy = y1 - y0, l = hyp(dx, dy) || 1, hx = dx / l, hy = dy / l; for (const b of B) { if (b.gone || (thru && !b.star && !L.planets[b.i].inv)) continue; const X = b.x - x0, Y = b.y - y0, t = X * hx + Y * hy; if (t > 0 && t < l && Math.abs(X * hy - Y * hx) < b.r) return false; } return true; };
const elNose = c => [c.x + Math.cos(c.a) * c.len / 2, c.y + Math.sin(c.a) * c.len / 2];
function elRay(s) { // la ligne en pointillé (le trajet qu'aurait le tir) : s.on = l'ennemi visible qu'elle croise
  const c = s.c, [x0, y0] = elNose(c), T0 = s.md === 2 || s.md === 5 ? armPath(x0, y0, c.a, s.md) : lasPath(x0, y0, Math.cos(c.a), Math.sin(c.a), s.md > 1 ? ARM[s.md].rg : 0) /* (jusqu'à sa portée) */, T = s.md === 1 && T0.stop === 'astre' ? lasPath(x0, y0, Math.cos(c.a), Math.sin(c.a), 0, true) : T0, P = T.P; s.path = P; s.stop = T0.stop; s.tip = T0.P[T0.P.length - 1]; s.on = null; // (la boule traverse les planètes)
  for (let k = 1; k < P.length && !s.on; k++) { const [ax, ay] = P[k - 1], end = hyp(P[k][0] - ax, P[k][1] - ay); if (end < 1e-6) continue; const hx = (P[k][0] - ax) / end, hy = (P[k][1] - ay) / end; let bt = Infinity;
    for (const o of elA.ships) { const q = o.c; if (o === s || q.dead || !q.in || !elView(c, q)) continue; const dx = q.x - ax, dy = q.y - ay, al = dx * hx + dy * hy, rr = q.len * 0.55; if (al + rr <= 0 || al - rr >= end || Math.abs(dx * hy - dy * hx) >= rr) continue;
      const t = elHull(q, ax, ay, hx, hy, end); if (t >= 0 && t < bt) { bt = t; s.on = o; } } }
}
function elSight(s, live) {
  if (s.hu) { s.tgt = null; let m = 0.3; if (s.aim || s.ch !== null) for (const o of live) if (o !== s && !o.c.dead && elView(s.c, o.c)) { const a = Math.abs(elWrap(Math.atan2(o.c.y - s.c.y, o.c.x - s.c.x) - s.c.a)); if (a < m) { m = a; s.tgt = o; } } }
  if (s.ch !== null) { s.aimT += DT; if (s.c.suck) s.ch = null; else if (wt - s.ch >= elCh(s)) elFire(s); return; } // le tir se charge, puis part tout seul
  if (!s.aim) { s.on = s.hit = null; s.aimT = 0; return; } s.aimT += DT; elRay(s);
  if (s.hit === null && (s.on || (s.hu && elAstre(s)))) s.hit = s.aimT; // trouvé : à partir de là, une seconde pour tirer
  if (s.aimT > (s.hu ? EL_DBL : (s.hit === null ? 0 : s.hit) + EL_TEST)) { s.aim = false; s.on = s.hit = null; s.aimT = 0; if (!s.hu) s.cd = wt + elRnd(0.8, 1.8); }
}
// bouton : un appui lance le radar (le pointillé, une seconde, ou plus s'il trouve quelque chose). Un second appui dans les deux secondes charge le tir, même sans rien en face ; il part deux secondes après
const elAstre = s => { if (s.stop !== 'astre' || !s.tip) return false; const [x, y] = s.tip; return s.me ? elOn(x, y) : elView(s.c, { x, y, len: 0 }); };
function elPress(s, md) { // md : l'arme (viser avec l'une puis appuyer sur l'autre : la visée passe à l'autre)
  if (md === 4) { armDrop(s); return; } if (armHeld(s) || armPar(s) || s.sv) return;
  if (s.c.dead || s.c.suck || s.z & 1 || wt < s.cd || wt < s.rl[+md] || s.ch !== null || infLasers.some(l => l.el === s)) return; if (!s.aim || s.md !== md) { s.md = md; s.aim = true; s.aimT = 0; s.hit = null; elRay(s); if (s.on || elAstre(s)) s.hit = 0; } else elCharge(s); }
function elCharge(s) { s.ch = wt; s.aim = false; }
function elFire(s) { // le laser part du nez, droit devant
  const c = s.c, [x0, y0] = elNose(c); const a = c.a;
  s.aim = false; s.ch = null; s.on = s.hit = null; s.aimT = 0; s.rl[+s.md] = wt + elRld(s.md); if (!s.hu) s.cd = wt + elRnd(1, 2.5); elZ(s, ARM_S[s.md]); if (s.md === 1) { sawNew(c, s); return; } if (s.md > 1) { armFire(s); return; } if (s.zl && !s.zl.zh) s.zq = 0;
  const l = { el: s, x0, y0, hx: Math.cos(a), hy: Math.sin(a), x1: 0, y1: 0, t0: wt, rgb: c.las, cid: c.id, len: LAS_R, nB: L.planets.length, cutB: [], key: c.id + ':' + wt }; infLasers.push(l); s.zl = l; lasRay(l); // (zl : le laser d'avant, zh : il a touché)
  if (!s.me && !l.shd && !elA.me.c.dead && lasPt(l, elA.me.c.x, elA.me.c.y) < 260) elPts(100, 'Tir esquivé');
  if (!l.shd) for (const o of elA.ships) if (o !== s && !o.me && !o.c.dead && lasPt(l, o.c.x, o.c.y) < 260) elPts(100, 'Tir esquivé', o);
}
// ----- 4D et bouclier : le gaz violet d'un croiseur détruit (par n'importe qui) remplit la jauge d'un coup ; pleine, elle protège d'un tir (une fois) -----
function elGas(s) {
  const A = elA, c = s.c; if (s.me) A.g4d += Math.max(-DT * 3, Math.min(DT * 1.6, s.g4 - A.g4d));
  if (s.g4 >= 1) return; for (const l of A.gas) { if (l.end || wt < l.t0 + 0.6) continue; const [x, y] = elGasAt(l), d = hyp(x - c.x, y - c.y); if (d > c.len * 0.6 + 190) continue;
    if (d > c.len * 0.5 + 60 && !l.q.some(q => { const [a, b] = elGrain(l, q, x, y); return Math.abs(a - c.x) < c.len * 0.7 && Math.abs(b - c.y) < c.len * 0.7 && cruInside(c, a, b, 26); })) continue;
    s.g4 = 1; l.end = wt; elZ(s, 'gz'); if (elOn(c.x, c.y, 400)) elFieldCv(c); return; } // (un nuage : une seule charge, pour le premier qui le traverse)
}
// le nuage 4D d'un croiseur détruit reste là où il est mort, au milieu de l'épave, jusqu'à ce que quelqu'un le prenne. Position et grains se
// déduisent de l'heure : rien à calculer tant qu'on ne le voit pas
const elGlide = (t, k) => (1 - Math.exp(-k * t)) / k;
function elGasNew(c) {
  const q = []; for (const p of particles) if (p.g4 && p.life > 0 && hyp(p.x - c.x, p.y - c.y) < c.len) { q.push({ x: p.x - c.x, y: p.y - c.y, vx: p.vx - c.dvx * 0.5, vy: p.vy - c.dvy * 0.5, rgb: p.rgb, sz: p.sz, f: Math.random() * 6.3 }); p.g4 = 0; p.life = 0; p.dead = true; }
  if (q.length > 9) elA.gas.push({ x: c.x, y: c.y, vx: c.dvx * 0.5, vy: c.dvy * 0.5, t0: wt, q, end: 0 });
}
const elGasAt = l => { const e = elGlide(wt - l.t0, 0.25); return elInto(l.x + l.vx * e, l.y + l.vy * e, 120); }; // (il dérive un peu avec l'épave, puis s'arrête)
const elGrain = (l, q, x, y) => { const t = wt - l.t0, e = elGlide(t, 0.16); return [x + q.x + q.vx * e + Math.sin(t * 0.5 + q.f) * 7, y + q.y + q.vy * e + Math.cos(t * 0.43 + q.f * 1.7) * 7]; };
// anneaux décoratifs qui se défont : l'anneau se dissipe en fondu (il s'élargit un peu en s'effaçant) pendant que un bon millier de grains, au lieu
// de milliers, prennent le relais, tournent un moment autour de l'astre puis s'éteignent un par un
const EL_RGT = 2.6, EL_RGN = 1200, EL_RGMAX = 3000; // grains par anneau ; et en tout : au-delà, les plus anciens s'éteignent pour laisser la place
function elRingGo(i, p, b, kick = 0, fx, fy) {
  const D = L._dyn; if (D.ringFree && D.ringFree[i]) return; (D.ringFree = D.ringFree || {})[i] = true; const f = ringForm(p), rows = ringCells(p), holes = ringHoles[i], out = Math.max(...rows.map(q => q.b)) * p.r; if (!elOn(b.x, b.y, out + 500)) return;
  { let ex = EL_RGN - EL_RGMAX; for (const q of particles) if (q.ring && q.life > 0.8) ex++; if (ex > 0) for (const q of particles) if (q.ring && q.life > 0.8) { q.max = 0.8; q.life = 0.2 + Math.random() * 0.6; q.nq = 1; if (--ex <= 0) break; } }
  elA.rings.push({ i, p, x: b.x, y: b.y, vx: b.vx || 0, vy: b.vy || 0, t0: wt }); const m = bodyMass(p) * EL_GK, c = Math.cos(f.tilt), sn = Math.sin(f.tilt), base = ringColor(p), tot = rows.reduce((a, q) => a + q.a + q.b, 0);
  const cols = rows.map(q => { const dim = 0.4 + 0.5 * (q.al ?? 1); return shade(base, q.k).slice(4, -1).split(',').map(v => Math.round(+v * dim)).join(','); });
  rows.forEach((q, ri) => { for (let n = EL_RGN * (q.a + q.b) / tot; n > 0; n--) { if (n < 1 && Math.random() > n) break; const a = Math.random() * Math.PI * 2; if (holes && holes.has(ri * RING_SEG + Math.floor(a / (Math.PI * 2) * RING_SEG))) continue;
    const rr = (q.a + (q.b - q.a) * Math.random()) * p.r, v = Math.sqrt(m / rr), lx = rr * Math.cos(a), ly = rr * Math.sin(a) * f.flat, vlx = -Math.sin(a) * v, vly = Math.cos(a) * v * f.flat, wx = lx * c - ly * sn, wy = lx * sn + ly * c, dx = fx === undefined ? wx : b.x + wx - fx, dy = fy === undefined ? wy : b.y + wy - fy, d = hyp(dx, dy) || 1, k = kick * Math.random() * (fx === undefined ? 0.6 : Math.max(0, 1 - d / (out * 1.2)));
    particles.push({ x: b.x + wx, y: b.y + wy, vx: (b.vx || 0) + vlx * c - vly * sn + dx / d * k, vy: (b.vy || 0) + vlx * sn + vly * c + dy / d * k, life: Infinity, max: 1, rgb: cols[ri], sz: 0.9, grav: true, slide: true, ring: true }); } });
}
function elRingDraw(front) { // (derrière l'astre avant lui, puis sa moitié avant par-dessus)
  if (!elA) return; if (!front) elA.rings = elA.rings.filter(q => wt - q.t0 < EL_RGT);
  for (const q of elA.rings) { const D = L._dyn, on = !D.gone[q.i] && B[q.i] && !B[q.i].gone, u = (wt - q.t0) / EL_RGT; if (on) { q.x = B[q.i].x; q.y = B[q.i].y; q.t1 = wt; } const e = on ? 0 : wt - (q.t1 ?? q.t0); if (!elOn(q.x + q.vx * e, q.y + q.vy * e, q.p.r * 4)) continue;
    ringGA = (1 - u) * (1 - u) * (1 + 2 * u); ringGK = 1 + 0.12 * u; try { drawRings(q.p, q.x + q.vx * e, q.y + q.vy * e, front, q.i); } finally { ringGA = ringGK = 1; } }
}
function elGasTick() {
  for (const s of elA.ships) if (s.c.dead && !s.gas4) { s.gas4 = true; elGasNew(s.c); }
  elA.gas = elA.gas.filter(l => { if (l.end) return wt - l.end < 0.8; const [x, y] = elGasAt(l); return !B.some(b => b.star && !b.gone && hyp(b.x - x, b.y - y) < b.r * (b.bh ? INF_LENS : 1.15)); }); // (une étoile ou un trou noir l'avale)
}
function elGasDraw(now) {
  for (const l of elA.gas) { const [x, y] = elGasAt(l); if (!elOn(x, y, 420)) continue; const a = l.end ? 1 - (wt - l.end) / 0.8 : 1; ctx.save();
    for (const q of l.q) { const [px, py] = elGrain(l, q, x, y), z = q.sz / scale * 0.42; ctx.globalAlpha = a * (0.62 + 0.25 * Math.sin(now / 700 + q.f * 3)); ctx.fillStyle = `rgb(${q.rgb})`; ctx.beginPath(); ctx.arc(px, py, z, 0, 7); ctx.fill(); } ctx.restore(); }
}
function elBlock(l) { // le rayon l rencontre-t-il un croiseur protégé ? il s'arrête un peu avant, sur le champ de force
  const A = elA; if (!A) return; if (l.max0 === undefined) l.max0 = l.max || 0; let best = null; const L0 = l.shd ? [l.shd] : A.ships.filter(s => s !== l.el && s.g4 >= 1 && !s.c.dead && s.c.in); if (!L0.length) return;
  const P = lasPath(l.x0, l.y0, l.hx, l.hy, l.max0).P;
  for (let k = 1; k < P.length && !best; k++) { const [ax, ay] = P[k - 1], end = hyp(P[k][0] - ax, P[k][1] - ay); if (end < 1e-6) continue; const hx = (P[k][0] - ax) / end, hy = (P[k][1] - ay) / end;
    for (const s of L0) { if (s.c.dead) continue; const t = elHull(s.c, ax, ay, hx, hy, end); if (t >= 0 && (!best || t < best.t)) best = { s, t, k, ax, ay, hx, hy }; } }
  if (!best) return; const { s, t, k, ax, ay, hx, hy } = best, c = s.c; let d = t; while (d > 0 && cruInside(c, ax + hx * d, ay + hy * d, EL_SHD)) d -= 4; d = Math.max(0, d); const x = ax + hx * d, y = ay + hy * d;
  if (k === 1) l.max = Math.max(1, d); if (l.shd) return; l.shd = s; s.g4 = 0; elZ(s, 'sT'); elZHit(l); // (le rayon reste arrêté jusqu'au bout)
  elSpark(s, x, y, -hx, -hy, 90);
}
function elSpark(s, x, y, nx, ny, n, F = null) { // le champ de force apparaît là où il est touché. F : la coque a touché quelque chose, il se gonfle vers ce point
  const c = s.c, [lx, ly] = F ? cruLocal(c, F[0], F[1]) : cruLocal(c, x, y); s.sh = { lx, ly, t: performance.now(), up: !!F }; flashes.push({ x, y, r: 60, t0: performance.now(), rgb: '205,175,255', dur: 420 });
  for (; n > 0; n--) { const a = Math.atan2(ny, nx) + elRnd(-1.5, 1.5), v = elRnd(30, 170); particles.push({ x, y, vx: c.dvx + Math.cos(a) * v, vy: c.dvy + Math.sin(a) * v, life: elRnd(0.4, 1.2), max: 1.2, rgb: Math.random() < 0.5 ? '205,175,255' : '240,228,255', sz: elRnd(0.8, 1.8) }); }
}
// un croiseur protégé ne s'écrase pas sur une planète ou une lune. Tant que la coque ne touche rien, le bouclier dort : on peut frôler au plus près.
// Au contact de la coque, le champ de force se gonfle d'un coup jusqu'à EL_SHD et repousse le croiseur d'autant (elOpen), qui rebondit,
// dévié selon l'endroit touché. La charge est dépensée ; elle tient le temps de s'écarter. Étoiles et trous noirs : toujours fatals
// deux croiseurs au contact, l'un au moins protégé (jauge 4D pleine, ou champ encore actif après un rebond). Un seul bouclier : il détruit l'autre
// croiseur et se vide. Un bouclier de chaque côté : ils rebondissent l'un sur l'autre et les deux se vident. Sans bouclier, rien ne change (infCruTick)
const elOpen = s => { const t = s.bo === undefined ? 9 : wt - s.bo; return t < 0.25 ? EL_SHD * (1 - (1 - t / 0.25) ** 2) : t < 1.1 ? EL_SHD : Math.max(0, EL_SHD * (1 - (t - 1.1) / 0.4)); }; // écart coque-champ : gonflé pendant qu'on le voit, puis il se referme
const elGlow = s => s.bo !== undefined && wt - s.bo < 2, elSafe = s => s.g4 >= 1 || elGlow(s);
function elAxis(c, x, y) { const h = Math.max(0, c.len - c.wd) / 2, ux = Math.cos(c.a), uy = Math.sin(c.a), t = Math.max(-h, Math.min(h, (x - c.x) * ux + (y - c.y) * uy)); return [c.x + ux * t, c.y + uy * t]; } // le point du grand axe le plus proche
function elShips(live) {
  const ok = s => !s.c.dead && s.c.in && !s.c.suck && !s.c.out;
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const s = live[i], o = live[j]; if (!ok(s) || !ok(o) || !(elSafe(s) || elSafe(o))) continue;
    const a = s.c, b = o.c, R = (a.len + b.len) * 0.6 + EL_SHD; if (Math.abs(a.x - b.x) > R || Math.abs(a.y - b.y) > R) continue;
    let n = 0, x = 0, y = 0; const op = Math.max(1, elOpen(s), elOpen(o)); for (const [p, q] of [[a, b], [b, a]]) for (const [lx, ly] of p.pts) { const [px, py] = cruWorld(p, lx, ly); if (cruInside(q, px, py, op)) { n++; x += px; y += py; } } if (!n) continue; x /= n; y /= n; // (point de contact)
    let [nx, ny] = elAxis(a, x, y); { const [bx, by] = elAxis(b, x, y); nx -= bx; ny -= by; } let l = hyp(nx, ny); if (l < 2) { nx = a.x - b.x; ny = a.y - b.y; l = hyp(nx, ny) || 1; } nx /= l; ny /= l; // (de b vers a)
    const ma = cruMass(a), mb = cruMass(b), rax = x - a.x, ray = y - a.y, rbx = x - b.x, rby = y - b.y, vx = a.dvx - a.w * ray - b.dvx + b.w * rby, vy = a.dvy + a.w * rax - b.dvy - b.w * rbx, vn = vx * nx + vy * ny;
    if (!elSafe(s) || !elSafe(o)) { const [w, z, sg] = elSafe(s) ? [s, o, 1] : [o, s, -1]; // w : protégé ; z : sans bouclier
      if (w.g4 >= 1) { const c = z.c, k = c.cells.length, d = Math.max(0, -vn), lim = Math.max(6, hyp(a.dvx, a.dvy), hyp(b.dvx, b.dvy)), n0 = wrecks.length; w.g4 = 0; elSpark(w, x, y, -nx * sg, -ny * sg, 90, [x - nx * sg * EL_SHD, y - ny * sg * EL_SHD]);
        const mw = cruMass(w.c), mz = cruMass(c), J = d * mw * mz / (mw + mz); w.c.dvx += nx * sg * J / mw * 0.5; w.c.dvy += ny * sg * J / mw * 0.5; // (l'élan passe en partie dans l'épave)
        cruBreak(c, x, y, Math.max(90, hyp(vx, vy) + 40), -nx * sg, -ny * sg, null, false, [-nx * sg * J / mz, -ny * sg * J / mz]); elKill(w, c, k, ' au bouclier');
        for (let q = n0; q < wrecks.length; q++) { const e = wrecks[q], v = hyp(e.vx, e.vy), m = Math.max(0.1, lim / e.rc); if (v > lim) { e.vx *= lim / v; e.vy *= lim / v; } e.w = Math.max(-m, Math.min(m, e.w)); } continue; // (aucun morceau ne part plus vite que le plus rapide des deux)
      } }
    a.x += nx * 1.5; a.y += ny * 1.5; b.x -= nx * 1.5; b.y -= ny * 1.5; if (vn < 0) { const Ia = ma * a.len * a.len / 12, Ib = mb * b.len * b.len / 12, ca = rax * ny - ray * nx, cb = rbx * ny - rby * nx, jj = Math.max(-1.75 * vn, 26 - vn) / (1 / ma + 1 / mb + ca * ca / Ia + cb * cb / Ib), lim = v => Math.max(-0.85, Math.min(0.85, v));
      a.dvx += nx * jj / ma; a.dvy += ny * jj / ma; a.w = lim(a.w + ca * jj / Ia); b.dvx -= nx * jj / mb; b.dvy -= ny * jj / mb; b.w = lim(b.w - cb * jj / Ib); }
    for (const [q, sg] of [[s, 1], [o, -1]]) { if (!elSafe(q)) continue; if (q.g4 >= 1) { q.g4 = 0; q.bo = wt; elZ(q, 'sC'); elSpark(q, x, y, -nx * sg, -ny * sg, 70, [x - nx * sg * EL_SHD, y - ny * sg * EL_SHD]); } else if (!q.sh || performance.now() - q.sh.t > 500) elSpark(q, x, y, -nx * sg, -ny * sg, 40); } }
}
// deux croiseurs sans bouclier se touchent. Avec la pointe avant de l'un des deux : comme avant, le choc les fissure puis les brise. Sinon (flancs, arrières), tout
// dépend de la vitesse : très lent, ils se repoussent sans dégât ; lent, chacun perd la zone touchée ; au-delà de EL_BUMP, ils se brisent. Vrai : ils survivent
const EL_TIP = 0.3, EL_RUB = 12; // pointe : au-delà de cette part de la longueur, depuis le centre ; en dessous de EL_RUB (m/s), aucun dégât
function elSide(s, o) {
  const a = s.c, b = o.c; let n = 0, x = 0, y = 0, ta = false, tb = false; for (const [p, q] of [[a, b], [b, a]]) for (const [lx, ly] of p.pts) { const [px, py] = cruWorld(p, lx, ly); if (!cruInside(q, px, py, 3)) continue; n++; x += px; y += py; if ((p === a ? lx : cruLocal(a, px, py)[0]) > a.len * EL_TIP) ta = true; if ((p === b ? lx : cruLocal(b, px, py)[0]) > b.len * EL_TIP) tb = true; } if (!n) return false; x /= n; y /= n;
  let [nx, ny] = elAxis(a, x, y); { const [bx, by] = elAxis(b, x, y); nx -= bx; ny -= by; } let l = hyp(nx, ny); if (l < 0.12 * (a.wd + b.wd)) { nx = b.dvx - a.dvx; ny = b.dvy - a.dvy; l = hyp(nx, ny); if (l < 1) { nx = a.x - b.x; ny = a.y - b.y; l = hyp(nx, ny) || 1; } } /* (au milieu des deux coques : dans le sens du choc) */ nx /= l; ny /= l; // (de b vers a)
  const dr = hyp(a.dvx - b.dvx, a.dvy - b.dvy) || 1, X = Math.abs(Math.sin(a.a - b.a)) > 0.5, nose = (c, sg) => { const hx = Math.cos(c.a) * sg, hy = Math.sin(c.a) * sg; return hx * nx + hy * ny < -0.5 || (X && hx * (a.dvx - b.dvx) + hy * (a.dvy - b.dvy) > 0.8 * dr); }, tip = (ta && nose(a, 1)) || (tb && nose(b, -1)); // la pointe touche, et elle est tournée vers l'autre (ou elle le percute de travers)
  const ux = a.dvx - b.dvx, uy = a.dvy - b.dvy, v = hyp(Math.min(0, ux * nx + uy * ny), (ux * ny - uy * nx) * 0.35), on = s.sdO === o.k && wt - s.sdT < 1; if (!on && (tip || v >= EL_BUMP || a.cells.length < 60 || b.cells.length < 60)) return false; // (frôler compte trois fois moins)
  const ma = cruMass(a), mb = cruMass(b), rax = x - a.x, ray = y - a.y, rbx = x - b.x, rby = y - b.y, vn = (ux - a.w * ray + b.w * rby) * nx + (uy + a.w * rax - b.w * rbx) * ny; a.x += nx * 1.5; a.y += ny * 1.5; b.x -= nx * 1.5; b.y -= ny * 1.5;
  if (vn < 8) { const Ia = ma * a.len * a.len / 12, Ib = mb * b.len * b.len / 12, ca = rax * ny - ray * nx, cb = rbx * ny - rby * nx, j = Math.max(-1.35 * vn, 12 - vn) / (1 / ma + 1 / mb + ca * ca / Ia + cb * cb / Ib), lim = w => Math.max(-0.35, Math.min(0.35, w));
    a.dvx += nx * j / ma; a.dvy += ny * j / ma; a.w = lim(a.w + ca * j / Ia); b.dvx -= nx * j / mb; b.dvy -= ny * j / mb; b.w = lim(b.w - cb * j / Ib); }
  if (on) return true; s.sdO = o.k; o.sdO = s.k; s.sdT = o.sdT = wt; const sz = Math.max(0.6, a.len / a.gw * scale * 0.5), hard = v >= EL_RUB;
  cruSoftFx(x, y, nx, ny, a.dvx, a.dvy, v, a.cells[a.cells.length >> 1][2], sz); if (!hard) return true; elHurt(s, o); elHurt(o, s);
  for (const [q, sg] of [[s, 1], [o, -1]]) { const c = q.c, [lx, ly] = cruLocal(c, x, y); elCrush(c, elZoneAt(c.m, lx / c.len + 0.5, ly / c.wd * 2), x, y, null); cruCkHit(c, new Map(c.cells.map(p => [p[0] * 1000 + p[1], p[2]])), cruSrc(c).F, x, y, 20, nx * sg, ny * sg); const k = c.ck && c.ck[c.ck.length - 1]; if (k) { const l0 = k.lines[0]; while (l0.t.length < l0.p.length * 0.6) l0.t.push(wt); cruCkShow(c); }
    cruEmbers(() => ({ x, y }), c.dvx, c.dvy, 20, 22, sz, nx * sg, ny * sg); } return true;
}
// un rocher de ceinture contre un croiseur : dévié, il repart sur le côté ; la coque n'a rien
function elRocks(c) {
  for (const q of flyRocks) { if (q.dead || Math.abs(q.x - c.x) > c.len * 0.6 || Math.abs(q.y - c.y) > c.len * 0.6 || !cruInside(c, q.x, q.y, q.r)) continue;
    let [ax, ay] = elAxis(c, q.x, q.y), nx = q.x - ax, ny = q.y - ay, l = hyp(nx, ny); if (l < 0.5) { nx = -Math.sin(c.a); ny = Math.cos(c.a); l = 1; } nx /= l; ny /= l; // (du grand axe vers le rocher)
    const cx = c.dvx - c.w * (q.y - c.y), cy = c.dvy + c.w * (q.x - c.x), vn = (q.vx - cx) * nx + (q.vy - cy) * ny; q.x += nx * 1.5; q.y += ny * 1.5; if (vn >= 12) continue;
    const k = Math.max(12, -0.7 * vn) - vn; q.vx += nx * k; q.vy += ny * k; q.w = elRnd(-4, 4);
    if (vn < -12 && elOn(q.x, q.y, 20)) for (let n = 0; n < 3; n++) { const a = Math.atan2(ny, nx) + elRnd(-1.2, 1.2), v = elRnd(8, 30); particles.push({ x: q.x - nx * q.r, y: q.y - ny * q.r, vx: cx + Math.cos(a) * v, vy: cy + Math.sin(a) * v, life: elRnd(0.3, 0.8), max: 0.8, rgb: rockRGB(q.c), sz: elRnd(0.4, 0.8), loc: 1 }); } }
}
// un laser dans une ceinture d'astéroïdes : les rochers sur le rayon sont pulvérisés, et toute la ceinture se disloque à partir de là
function elBeltCut(l) {
  const P = l.P, D = L._dyn; if (!P || !D) return;
  const boom = (x, y, r, c, vx, vy) => { flashes.push({ x, y, r: 8 + r * 3, t0: performance.now(), rgb: l.rgb, dur: 260 }); for (let n = 6 + Math.round(r * 2); n > 0; n--) { const a = Math.random() * Math.PI * 2, v = elRnd(8, 60), f = elRnd(0.6, 1.8); particles.push({ x, y, vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, life: f, max: f, rgb: Math.random() < 0.4 ? MOLT[elInt(4)] : rockRGB(c), sz: elRnd(0.5, 1.2) }); } };
  for (const [bi, b] of (B.belts || []).entries()) { const h = B[b.p]; if (!h || h.gone) continue; const rocks = beltRocks(b), gone = beltGone[bi] || (beltGone[bi] = new Set()); if (gone.size >= rocks.length) continue;
    let near = false; for (let k = 1; k < P.length && !near; k++) { const [ax, ay] = P[k - 1], sx = P[k][0] - ax, sy = P[k][1] - ay, t = Math.max(0, Math.min(1, ((b.x - ax) * sx + (b.y - ay) * sy) / (sx * sx + sy * sy || 1))); near = hyp(b.x - ax - sx * t, b.y - ay - sy * t) < b.r * (1 + (b.e || 0)) + b.w + 20; } if (!near) continue;
    let hit = null, hd = 1e9; const rot = beltClk * 0.02; rocks.forEach((r, ri) => { if (gone.has(ri)) return; const [x, y] = beltPt(b, r.a + rot, b.r + r.dr); if (lasPt(l, x, y) > r.s + 3) return; gone.add(ri); boom(x, y, r.s, r.c, h.vx || 0, h.vy || 0); const d = hyp(x - l.x0, y - l.y0); if (d < hd) { hd = d; hit = [x, y]; } });
    if (hit) { D.beltRel = D.beltRel || {}; if (!D.beltRel[bi]) D.beltRel[bi] = { fx: hit[0] - h.x, fy: hit[1] - h.y, t0: wt, kick: 45 }; } }
  for (const q of flyRocks) if (!q.dead && lasPt(l, q.x, q.y) < q.r + 2) { q.dead = true; boom(q.x, q.y, q.s, q.c, q.vx, q.vy); }
}
// ----- La boule : l'autre tir. Après la charge, la boule de lumière se décroche du nez et avance lentement, tout droit, comme une scie circulaire : elle
// ouvre tout ce qu'elle rencontre (croiseurs, épaves, planètes, lunes, ceintures) sans ralentir. Même portée que le laser, et arrêtée comme lui par une
// étoile, un trou noir (qui la courbe et l'avale) ou un bouclier 4D. Elle ne fait rien à celui qui l'a lancée -----
const SAW_R = 28, SAW_V = 150, SAW_A = 55; // rayon (m), vitesse de croisière (m/s), accélération
function sawNew(c, s) { // s : le joueur ou l'adversaire (accueil : personne)
  const hx = Math.cos(c.a), hy = Math.sin(c.a), v = Math.max(0, c.el || s ? c.dvx * hx + c.dvy * hy : 0) + 14, x = c.x + hx * (c.len / 2 + SAW_R * 0.7), y = c.y + hy * (c.len / 2 + SAW_R * 0.7);
  const q = { el: s || null, k: s ? s.k : -1, cid: c.id, x, y, px: x, py: y, hx, hy, v, d: 0, t0: wt, rgb: c.las, n: 0, nB: L.planets.length, cut: new Set(), P: null, end: 0, r: SAW_R, near: new Map() }; infSaws.push(q); return q;
}
function sawEnd(q, hit) { if (q.end) return; q.end = wt; const n = hit ? 60 : 34; flashes.push({ x: q.x, y: q.y, r: hit ? 90 : 60, t0: performance.now(), rgb: q.rgb, dur: 420 }); for (let k = 0; k < n; k++) { const a = Math.random() * Math.PI * 2, v = elRnd(15, 130), f = elRnd(0.3, 1.1); particles.push({ x: q.x, y: q.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: f, max: f, rgb: Math.random() < 0.4 ? '255,255,255' : q.rgb, sz: elRnd(0.8, 1.8) }); } }
function sawMove(q) { // un pas ; vrai si elle continue
  if (q.orb && !q.P) return elOrbMove(q);
  q.px = q.x; q.py = q.y; q.v = Math.min(Math.max(SAW_V, q.v - 40 * DT), q.v + SAW_A * DT); let ds = q.v * DT; q.d += ds;
  if (q.P) { while (ds > 0 && q.i < q.P.length) { const [x, y] = q.P[q.i], X = x + q.H.x - q.ox, Y = y + q.H.y - q.oy, d = hyp(X - q.x, Y - q.y); if (d > ds) { q.hx = (X - q.x) / d; q.hy = (Y - q.y) / d; q.x += q.hx * ds; q.y += q.hy * ds; break; } q.x = X; q.y = Y; ds -= d; q.i++; } // dans la lentille : le même chemin que le laser
    const e = hyp(q.x - q.H.x, q.y - q.H.y) / (q.H.r * INF_LENS); q.r = (q.r0 || SAW_R) * Math.max(0.12, Math.min(1, e)); if (q.i >= q.P.length) return false; }
  else { q.x += q.hx * ds; q.y += q.hy * ds; }
  return true;
}
function sawTick() {
  for (const q of infSaws) { if (q.end) continue; if (!sawMove(q)) { sawEnd(q); continue; } q.n++;
    if (q.d >= LAS_R) { sawEnd(q); continue; }
    for (const b of B) { if (!b || b.gone || !(b.star || L.planets[b.i].inv)) continue; const d = hyp(b.x - q.x, b.y - q.y); if (b.bh) { if (!q.P && d < b.r * INF_LENS) { const T = lasPath(q.x, q.y, q.hx, q.hy, 0, true); q.P = T.P; q.i = 1; q.H = b; q.ox = b.x; q.oy = b.y; } if (q.P && q.H.i === b.i) q.H = b; } else if (d < b.r + q.r * 0.3) { sawEnd(q, true); break; } } if (q.end) continue;
    if (sawShips(q)) continue; for (const w of wrecks.slice()) if (!q.orb || w.cru !== q.cid) sawWreck(q, w); // (pas l'épave qui la porte)
    if (q.n % 2) sawBelts(q); if (q.n % 3 === 0) sawBodies(q); }
  if (wrecks.some(w => w.dead)) wrecks = wrecks.filter(w => !w.dead); infSaws = infSaws.filter(q => !q.end || wt - q.end < 0.4);
}
// anneaux décoratifs et ceintures : effacés au contact, sans débris ni rocher projeté ; le reste de la ceinture ne bouge pas
function sawDust(q) { for (const r of flyRocks) if (!r.dead && hyp(r.x - q.x, r.y - q.y) < q.r + r.r) r.dead = true; for (const p of particles) if (p.ring && !p.dead) { const a = p.x - q.x, b = p.y - q.y; if (a * a + b * b < q.r * q.r) { p.dead = true; p.life = 0; } } }
function sawBelts(q) {
  const rot = beltClk * 0.02; for (const [bi, b] of (B.belts || []).entries()) { const h = B[b.p]; if (!h || h.gone || beltDist(b, q.x, q.y) > b.w / 2 + q.r / Math.min(1, b.e || 1) + 14) continue; const gone = beltGone[bi] || (beltGone[bi] = new Set()); beltRocks(b).forEach((r, ri) => { if (gone.has(ri)) return; const [x, y] = beltPt(b, r.a + rot, b.r + r.dr); if (hyp(x - q.x, y - q.y) < q.r + r.s) gone.add(ri); }); }
  const D = L._dyn || {}; for (const b of B) { if (!b || b.gone) continue; const p = visP(b.i); if (!hasRings(p) || (D.ringFree && D.ringFree[b.i])) continue; if (hyp(b.x - q.x, b.y - q.y) < Math.max(...ringForm(p).bands.map(r => r[3])) * p.r + q.r) breakRings(p, b.i, b.x, b.y, { x: q.x, y: q.y, vx: 0, vy: 0, r: q.r, mute: true }); }
  sawDust(q);
}
function sawShips(q) { // vrai si un bouclier l'arrête
  for (const c of infCru) { if (c.dead || !c.in || c.id === q.cid || Math.abs(c.x - q.x) > c.len || Math.abs(c.y - q.y) > c.len) continue; const s = c.el;
    if (s && s.g4 >= 1) { if (!cruInside(c, q.x, q.y, EL_SHD + q.r * 0.6)) continue; s.g4 = 0; elZ(s, 'sT'); elZHit(q, 'hB'); elSpark(s, q.x + q.hx * q.r * 0.6, q.y + q.hy * q.r * 0.6, -q.hx, -q.hy, 90); sawEnd(q, true); return true; }
    if (!cruInside(c, q.x, q.y, q.r * 0.8)) continue;
    if (s && !s.c.out && elWoundSaw(c, q)) { if (q.el) elZHit(q, 'hB', c); continue; }
    if (s && q.el) { elZHit(q, 'hB', c); elKill(q.el, c, c.cells.length, '', 'boule'); } const S = cruSrc(c); c.dead = true; if (!c.gas) cruGas(c, S.cells.map(p => { const [x, y] = cruWorld(c, (p.i + 0.5) * S.F.cs - S.F.ox, (p.j + 0.5) * S.F.csy - S.F.oy); return { x, y }; }));
    const o = cruPiece(S.cells, S.F, c.id, 1); o.vx = S.vx; o.vy = S.vy; o.w = c.w || 0; o.lv = 1; o.lum = c.lum; if (c.cv && c.cv.width) sawAdopt(o, c.cv, 0, 0, c.gw, 0, c.lumP); wrecks.push(o); flashes.push({ x: q.x, y: q.y, r: 50, t0: performance.now(), rgb: '255,255,255', dur: 220 }); sawWreck(q, o); } // la coque, encore d'un bloc : la boule la découpe peu à peu
  if (q.el && !q.orb) for (const o of elA.ships) { if (o === q.el || o.c.dead) continue; const d = hyp(o.c.x - q.x, o.c.y - q.y), m = q.near.get(o); if (d < 260) q.near.set(o, 1); else if (d > 330 && m === 1) { q.near.set(o, 2); elPts(100, 'Tir esquivé', o); } }
  return false;
}
// l'entaille se voit tout de suite, au plus près de la boule : on l'efface dans l'image déjà prête du morceau (et dans ses copies éclairées), bord
// arrondi et incandescent compris, au lieu de refaire toute l'image. Un morceau qui se détache reprend de même son bout d'image
function elHot(live) { // la boule qui se charge au bout du nez détruit ce qu'elle touche, comme une boule lancée, d'autant plus large qu'elle est chargée ; il faut au moins la moitié de la charge, sinon il suffirait d'appuyer juste avant le choc (avant le choc des coques : si elle tue, on ne rencontre plus qu'une épave)
  const l = live.filter(s => s.ch !== null && s.md < 2 && wt - s.ch >= EL_CHARGE / 2 && !s.c.dead && s.c.in && !s.c.suck).map(s => { // (tous ensemble : deux croiseurs nez à nez se détruisent l'un l'autre, quel que soit l'ordre)
    const c = s.c, k = Math.min(1, (wt - s.ch) / EL_CHARGE), r = 4 + 24 * k * k * (3 - 2 * k), d = c.len / 2 + r * 0.7, rx = Math.cos(c.a) * d, ry = Math.sin(c.a) * d, vx = c.dvx - c.w * ry, vy = c.dvy + c.w * rx, v = hyp(vx, vy); let q = s.oq;
    if (!q || q.t0 !== s.ch) q = s.oq = { el: s, k: s.k, cid: c.id, t0: s.ch, rgb: c.las, orb: 3, n: 0, d: 0, nB: L.planets.length, cut: new Set(), P: null, end: 0, near: new Map() };
    q.px = q.x ?? c.x + rx; q.py = q.y ?? c.y + ry; q.x = c.x + rx; q.y = c.y + ry; q.r = q.r0 = r; q.v = v; q.hx = v > 0.01 ? vx / v : Math.cos(c.a); q.hy = v > 0.01 ? vy / v : Math.sin(c.a); q.n++; return q; });
  for (const q of l) { const s = q.el; if (sawShips(q)) { if (s.ch !== null) { s.ch = null; s.rl[+s.md] = wt + elRld(s.md); if (!s.hu) s.cd = wt + elRnd(1, 2.5); } continue; } // (un bouclier 4D l'arrête : la charge est perdue)
    for (const w of wrecks.slice()) if (w.cru !== q.cid) sawWreck(q, w); if (q.n % 3 === 0) sawBodies(q); }
  if (l.length && wrecks.some(w => w.dead)) wrecks = wrecks.filter(w => !w.dead);
}
function sawMark(q, w, lx, ly) { // le chemin de la boule dans le repère de la coque
  const G = q.gp || (q.gp = new Map()), x = lx + w.ox, y = ly + w.oy, o = G.get(w) || [x, y]; G.set(w, [x, y]); if (w.cv) (w.swQ = w.swQ || []).push([o[0], o[1], x, y, q.r]); w.swT = performance.now(); w.swM = true;
}
function sawPunch(w) {
  const Q = w.swQ; w.swQ = null; if (!w.cv || !w.cv.width || !w.cvW) return; const cs = Math.max(w.cs, w.csy), L1 = [w.cv]; for (const p of w.lumP || []) if (p.s === w.cv) L1.push(p.cv); if (w.lumN && w.lumNs === w.cv) L1.push(w.lumN);
  const me = { i0: w.i0, j0: w.j0, W: w.cvW, H: w.cvH }; if (w.fd) L1.push(w.fd.cv);
  for (const cv of L1) { const fr = w.fd && cv === w.fd.cv ? w.fd : me, g = cv.getContext('2d'), kx = cv.width / fr.W / w.cs, ky = cv.height / fr.H / w.csy; g.save(); g.globalAlpha = 1; g.setTransform(kx, 0, 0, ky, -fr.i0 * w.cs * kx, -fr.j0 * w.csy * ky); g.lineCap = g.lineJoin = 'round';
    const go = (d, col) => { g.strokeStyle = col; for (const [a, b, x, y, r] of Q) { g.lineWidth = 2 * (r + d); g.beginPath(); g.moveTo(a, b); g.lineTo(x + 0.01, y); g.stroke(); } };
    if (cv !== w.lumN) { g.globalCompositeOperation = 'source-atop'; [[2.9, 3], [2.2, 2], [1.4, 1], [0.6, 0]].forEach(([d, k]) => go(d * cs, `rgb(${MOLT[k]})`)); }
    g.globalCompositeOperation = 'destination-out'; go(0, '#000'); g.restore(); }
}
function sawAdopt(o, cv, a0, b0, cw, dl, P) { // o : nouveau morceau ; cv : l'image dont il vient (cadre a0, b0, large de cw cases)
  let i0 = 1e9, j0 = 1e9, i1 = -1e9, j1 = -1e9; for (const [i, j] of o.g) { if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; } const W0 = i1 - i0 + 1, H0 = j1 - j0 + 1, K = cv.width / cw; if (!(K >= 1)) return;
  o.cv = cruCropCv(cv, a0, b0, o.g, i0, j0, W0, H0, K); o.i0 = i0; o.j0 = j0; o.cvW = W0; o.cvH = H0; o.cvDirty = true; o.swM = true; o.hdT = performance.now() + 150 + dl; const s = P && P.find(p => p.s === cv && p.cv.width); if (s) o.fd = { cv: cruCropCv(s.cv, a0, b0, o.g, i0, j0, W0, H0, s.cv.width / cw), i0, j0, W: W0, H: H0, t: performance.now() }; // (son image complète : un peu plus tard, un morceau à la fois)
}
function sawWreck(q, w) { // la boule ronge la carcasse sur sa largeur ; ce qui n'y tient plus se détache
  if (!w.cru || w.dead || !w.g || !w.pix.length || hyp(w.x - q.x, w.y - q.y) > w.rc + q.r * 1.3) return;
  const ca = Math.cos(w.ang), sa = Math.sin(w.ang), lx = (q.x - w.x) * ca + (q.y - w.y) * sa, ly = -(q.x - w.x) * sa + (q.y - w.y) * ca, cs = Math.max(w.cs, w.csy), out = new Set(), r2 = Math.max(1, q.r - cs * 0.7) ** 2, sz = Math.max(0.6, cs * scale * 0.5); sawMark(q, w, lx, ly);
  w.pix.forEach((p, n) => { const a = p[0] - lx, b = p[1] - ly; if (a * a + b * b < r2) out.add(n); }); if (!out.size) return;
  const st = Math.max(1, Math.ceil(out.size / 13)); let k = 0; for (const n of out) { if (k++ % st) continue; const p = w.pix[n], X = w.x + p[0] * ca - p[1] * sa, Y = w.y + p[0] * sa + p[1] * ca, a = Math.atan2(Y - q.y, X - q.x) + Math.PI / 2 + elRnd(-0.5, 0.5), v = elRnd(30, 150), f = elRnd(0.4, 1.7); particles.push({ x: X, y: Y, vx: w.vx + Math.cos(a) * v - q.hx * 12, vy: w.vy + Math.sin(a) * v - q.hy * 12, life: f, max: 1.7, rgb: Math.random() < 0.65 ? MOLT[elInt(4)] : p[2], sz: sz * elRnd(0.5, 1) }); } // la gerbe part de côté, comme sous une scie
  const vx = w.vx, vy = w.vy; cruTrim(w, n => !out.has(n)); if (w.pix.length < 14) { cruWreckEnd(w, { vx, vy }, false); return; }
  { const c1 = Math.cos(w.ang), s1 = Math.sin(w.ang), l1 = (q.x - w.x) * c1 + (q.y - w.y) * s1, l2 = -(q.x - w.x) * s1 + (q.y - w.y) * c1, edge = [], R = q.r + cs * 3; w.pix.forEach((p, n) => { if (MOLT_SET.has(p[2])) return; const d = Math.hypot(p[0] - l1, p[1] - l2); if (d < R) { const f = Math.max(0, (d - q.r) / (cs * 3)); edge.push([n, f, p[2]]); p[2] = MOLT[Math.max(0, Math.min(4, Math.floor(f * 4)))]; p[3] = 0; } }); if (edge.length) { infMelt.push({ w, edge, t0: wt, dur: 9 }); w.cvDirty = true; } }
  const parts = cruComps(w.g.map(([i, j], n) => [i, j, w.pix[n][2], n]), 1); if (parts.length < 2) return;
  const F = { x: w.x, y: w.y, ang: w.ang, cs: w.cs, csy: w.csy, ox: w.ox, oy: w.oy }, c1 = Math.cos(w.ang), s1 = Math.sin(w.ang), M = infMelt.filter(m => m.w === w), base = new Map(); for (const m of M) for (const e of m.edge) base.set(e[0], e[2]);
  if (w.swQ) sawPunch(w); const cv0 = w.cv; w.dead = true; w.cv = null; let nk = 0;
  for (const l of parts) { if (l.length < 14) { for (const [, , , n] of l) { const p = w.pix[n], a = Math.random() * 6.3, v = elRnd(5, 40), f = elRnd(0.8, 2.4); particles.push({ x: w.x + p[0] * c1 - p[1] * s1, y: w.y + p[0] * s1 + p[1] * c1, vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, life: f, max: 2.4, rgb: p[2], sz }); } continue; }
    const o = cruPiece(l.map(([i, j, c, n]) => ({ i, j, col: base.get(n) || c })), F, w.cru, w.hits || 1), dx = o.x - w.x, dy = o.y - w.y, sg = (o.x - q.x) * q.hy - (o.y - q.y) * q.hx > 0 ? 1 : -1, v = 5 + 9 * 300 / (l.length + 300); o.vx = vx - w.w * dy + q.hy * sg * v; o.vy = vy + w.w * dx - q.hx * sg * v; o.w = w.w + sg * elRnd(0.02, 0.07); o.lv = w.lv || 1; o.sfT = wt; if (w.lum) o.lum = { ...w.lum }; if (cv0 && cv0.width) sawAdopt(o, cv0, w.i0, w.j0, w.cvW, 70 * nk++, w.lumP); q.gp.set(o, q.gp.get(w));
    const rk = new Map(l.map((p, n) => [p[3], n])); for (const m of M) { const edge = m.edge.filter(e => rk.has(e[0])).map(e => [rk.get(e[0]), e[1], e[2]]); if (edge.length) { infMelt.push({ w: o, edge, t0: m.t0, dur: m.dur }); for (const [n, f, c] of edge) { const h = Math.floor((f + (wt - m.t0) / m.dur * 1.6) * 4); o.pix[n][2] = h >= 5 ? c : MOLT[Math.max(0, h)]; } } } wrecks.push(o); }
  if (cv0) freeCv(cv0);
}
function sawBodies(q) { // planètes et lunes : creusées sur sa largeur à mesure qu'elle entre, puis ouvertes en deux quand elle atteint le milieu
  let ch = false; const n00 = L.planets.length; for (const b of B) { const i = b.i; if (b.gone || b.star || b.bh || (i === 0 && infMode) || i >= n00 || !movable(i)) continue; const X = q.x - b.x, Y = q.y - b.y, d = hyp(X, Y); if (d > b.r + q.r) continue; let hx = q.hx, hy = q.hy; if (q.orb) { const u = q.hx * q.v - (b.vx || 0), v = q.hy * q.v - (b.vy || 0), l = hyp(u, v); if (l > 0.5) { hx = u / l; hy = v / l; } else if (d > 1) { hx = -X / d; hy = -Y / d; } } /* (lente : c'est souvent l'astre qui vient à elle) */ const D = dynBody(i); if (!D.h[i]) continue;
    if (q.el && !q.cut.has(i) && i < q.nB && !(q.hs = q.hs || new Set()).has(i)) { q.hs.add(i); elCut(q, i); }
    if (!q.cut.has(i) && (-X * hx - Y * hy <= 0 || d < q.r * 0.7)) { q.cut.add(i); if (q.el) (D.own = D.own || {})[i] = q.el; const n0 = L.planets.length; cruLaserCut(i, q.x, q.y, hx, hy, q.r); for (let n = n0; n < L.planets.length; n++) q.cut.add(n); ch = false; if (L.planets.length > n0) return; continue; }
    if (d < q.r) continue; const h = D.h[i], rc = D.rc[i] || 1, a0 = Math.atan2(Y, X), w = Math.asin(Math.min(1, q.r / d)), cut = [], dk = Math.PI * 2 / PROF_N; for (let k = Math.ceil((a0 - w) / dk); k <= (a0 + w) / dk; k++) { const e = k * dk - a0, o = d * Math.sin(e), v = Math.max(rc, d * Math.cos(e) - Math.sqrt(Math.max(0, q.r * q.r - o * o))), m = ((k % PROF_N) + PROF_N) % PROF_N; if (v < h[m] - 0.8) { cut.push([m, v, h[m]]); h[m] = v; } }
    if (cut.length) { debris(i, cut, (b.vx || 0) - q.hx * 30, (b.vy || 0) - q.hy * 30, 40); D.rmax[i] = Math.max(...h); massOf(i); ch = true; } }
  if (ch) { invalidate(L); B = snapshot(L, wt); }
}
function sawDraw(now) { for (const q of infSaws) { if (!eliteMode && !homeBg) continue; const e = q.end ? 1 - (wt - q.end) / 0.4 : 1; const k = q.orb ? Math.max(0.15, Math.min(1, (q.r - 4) / 24)) : 1; if (e > 0) elBallAt(q.x, q.y, q.r * (q.end ? 0.4 + 0.6 * e : 0.96 + 0.04 * Math.sin(now / 38)), q.rgb, k, now, q.orb ? (q.orb > 1 ? k : 0) : 1, e); } }
function elBounce(s) {
  const c = s.c, on = s.bo !== undefined && wt - s.bo < 2; if (c.dead || !c.in || c.suck || c.out || !(on || s.g4 >= 1)) return;
  for (const b of B) { if (!b || b.gone || b.star || b.bh || hyp(b.x - c.x, b.y - c.y) > b.r + EL_SHD + c.len * 0.6) continue;
    const op = Math.max(c.len / c.gw, on ? elOpen(s) : 0), { g: gap, hx, hy, nx, ny } = cruOnBody(c, b, op); if (gap > 0) continue; const rx = hx - nx * op - c.x, ry = hy - ny * op - c.y; // (point de contact : la coque, puis le bord du champ gonflé)
    const vn = (c.dvx - c.w * ry - (b.vx || 0)) * nx + (c.dvy + c.w * rx - (b.vy || 0)) * ny, I = c.len * c.len / 12, rn = rx * ny - ry * nx; c.x -= nx * gap; c.y -= ny * gap; if (vn >= 0) continue;
    const j = Math.max(-1.75 * vn, 26 - vn) / (1 + rn * rn / I); c.dvx += nx * j; c.dvy += ny * j; { const w = c.w + rn * j / I, sg = Math.abs(w) > 0.05 ? Math.sign(w) : s.side; c.w = sg * Math.max(0.45, Math.min(0.85, Math.abs(w))); } // (de plein fouet : il pivote quand même, pour ne pas repartir droit dedans)
    elRock(c, b); if (!on) { s.g4 = 0; s.bo = wt; elZ(s, 'sA'); } if (!on || !s.sh || performance.now() - s.sh.t > 500) elSpark(s, hx - nx * op, hy - ny * op, nx, ny, 70, on ? null : [hx - nx * EL_SHD, hy - ny * EL_SHD]); return; }
}
// un choc vraiment très doux contre une planète ou une lune : la coque se fend et le croiseur repart en arrière. La zone touchée
// est perdue (voir elCrush) ; un choc lent ne tue jamais, même sur la zone vitale (la plus proche des autres est alors perdue). Au-delà de EL_BUMP, il se brise tout de suite
const EL_BUMP = EL_VAX / 3 + 2; // vitesse d'approche (m/s) : un tiers de la plus grande vitesse, soit toute la vitesse de manœuvre
const elBumpV = (c, b, nx, ny) => { const x = c.dvx - (b.vx || 0), y = c.dvy - (b.vy || 0); return hyp(x * nx + y * ny, (x * ny - y * nx) * 0.5); }; // (sa rotation ne compte pas, et frôler compte moitié moins)
function elBump(c, b) { // 0 : il casse ; 1 : il encaisse ; 2 : il se dégage
  const s = c.el, on = s.bu !== undefined && wt - s.bu < 1, { g: gap, hx, hy, nx, ny, lx, ly } = b.T || cruOnBody(c, b, c.len / c.gw), zo = elZoneAt(c.m, lx / c.len + 0.5, ly / c.wd * 2);
  const rx = hx - c.x, ry = hy - c.y, ux = c.dvx - c.w * ry - (b.vx || 0), uy = c.dvy + c.w * rx - (b.vy || 0), vn = ux * nx + uy * ny, vt = Math.abs(uy * nx - ux * ny);
  if (!on && (vn < -0.3 || gap < -8) && (elBumpV(c, b, nx, ny) >= EL_BUMP || c.cells.length < 60 || gap < -40)) return 0;
  c.x -= nx * gap; c.y -= ny * gap; if (vn >= 0) return 2;
  const I = c.len * c.len / 12, rn = rx * ny - ry * nx, j = Math.max(-1.35 * vn, 9 - vn) / (1 + rn * rn / I); c.dvx += nx * j; c.dvy += ny * j; c.w = Math.max(-0.35, Math.min(0.35, c.w + rn * j / I)); if (on || vn > -0.3) return 2;
  s.bu = wt; const ix = hx, iy = hy, cs = Math.max(0.6, c.len / c.gw * scale * 0.5), own = L._dyn && L._dyn.own && L._dyn.own[b.i]; elCrush(c, zo, hx, hy, own && own !== s && !own.c.dead ? own : null); cruCkHit(c, new Map(c.cells.map(q => [q[0] * 1000 + q[1], q[2]])), cruSrc(c).F, hx, hy, 20, nx, ny);
  const z = c.ck && c.ck[c.ck.length - 1]; if (z) { const l = z.lines[0]; while (l.t.length < l.p.length * 0.6) l.t.push(wt); cruCkShow(c); } // (la fissure se voit)
  cruImpact(c, b, hx, hy, 0.3); cruSoftFx(ix, iy, nx, ny, c.dvx, c.dvy, 14 - vn, c.cells[c.cells.length >> 1][2], cs); cruEmbers(() => ({ x: ix, y: iy }), c.dvx, c.dvy, 26, 24, cs, nx, ny); return 1;
}
const EL_SHD = 34; // écart entre la coque et le champ de force (m)
const elFT = document.createElement('canvas');
// le même contour décalé, bleu clair et plus près de la coque, pour les commandes Gamma
const EL_GOF = 20, EL_FLD = { sh: [EL_SHD, '170,130,255', '175,138,255', '190,155,255', '246,238,255'], gm: [EL_GOF, '47,125,255', '70,170,255', '110,200,255', '225,245,255'] };
function elFieldCv(c, kind = 'sh') { // le champ de force : la silhouette du croiseur, agrandie tout autour (faite une fois)
  const [OF, C1, C2, C3, C4] = EL_FLD[kind], F0 = (c.flds = c.flds || {})[kind];
  const K = Math.min(2.5, Math.max(1, scale * dpr)); if (F0 && F0.K === K) return F0; const M = OF + 26, W2 = Math.ceil((c.len + 2 * M) * K), H2 = Math.ceil((c.wd + 2 * M) * K), im = elSilhouette(c), mk = () => { const o = document.createElement('canvas'); o.width = W2; o.height = H2; return o; };
  const grow = d => { const o = mk(), g = o.getContext('2d'), n = Math.max(24, Math.ceil(d * 1.4)); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; g.drawImage(im, (M + Math.cos(a) * d) * K, (M + Math.sin(a) * d) * K, c.len * K, c.wd * K); } g.drawImage(im, M * K, M * K, c.len * K, c.wd * K); return o; };
  const out = mk(), og = out.getContext('2d'), inner = grow(OF * 0.35); // (la partie intérieure du champ s'éteint vers la coque)
  for (const [d0, d1, col, al] of [[OF * 0.35, OF, C1, 0.16], [OF * 0.62, OF, C2, 0.2], [OF * 0.82, OF + 3, C3, 0.42], [OF - 2, OF + 1.6, C4, 0.95], [OF, OF + 12, C1, 0.16], [OF, OF + 6, C3, 0.25]]) {
    const a = grow(d1), g = a.getContext('2d'), b = d0 === OF * 0.35 ? inner : grow(d0); g.globalCompositeOperation = 'destination-out'; g.drawImage(b, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = `rgb(${col})`; g.fillRect(0, 0, W2, H2); og.globalAlpha = al; og.drawImage(a, 0, 0); freeCv(a); if (b !== inner) freeCv(b); }
  freeCv(inner); if (F0) freeCv(F0.cv); return (c.flds[kind] = { K, M, cv: out });
}
// un morceau de croiseur mort touche un croiseur vivant : il éclate et rebondit, la coque ne sent rien
function elWreckHit(w, o, x, y, nx, ny, vn, v) {
  if (vn < 0) { w.vx = o.vx + (w.vx - o.vx - vn * nx) * 0.8 - vn * nx * 0.35; w.vy = o.vy + (w.vy - o.vy - vn * ny) * 0.8 - vn * ny * 0.35; } const cs = o.c.len / o.c.gw; w.x += nx * cs * 1.5; w.y += ny * cs * 1.5;
  if (v < 4 || wt - (w.sfT ?? -1e9) < 0.35) return; w.sfT = wt;
  if (w.pix.length < 14 || (w.hits || 0) >= 4) { const c0 = Math.cos(w.ang), s0 = Math.sin(w.ang); for (const [lx, ly, col] of w.pix) particles.push({ x: w.x + lx * c0 - ly * s0, y: w.y + lx * s0 + ly * c0, vx: w.vx + elRnd(-22, 22), vy: w.vy + elRnd(-22, 22), life: elRnd(0.6, 1.8), max: 1.8, rgb: col, sz: Math.max(0.6, w.cs * scale * 0.5) }); w.dead = true; if (w.cv) { freeCv(w.cv); w.cv = null; } return; }
  const S = { cells: w.g.map(([i, j], n) => ({ i, j, col: w.pix[n][2] })), F: { x: w.x, y: w.y, ang: w.ang, cs: w.cs, csy: w.csy, ox: w.ox, oy: w.oy }, vx: w.vx, vy: w.vy, w: w.w, cid: w.cru, hits: (w.hits || 0) + 1, len: w.rc * 2, ck: w.ck, lv: w.lv || 0, drag: [0, 0] };
  w.dead = true; if (w.cv) { freeCv(w.cv); w.cv = null; } const N = cruFrac(S, x, y, v + 30, nx, ny, null); for (const q of N) q.sfT = wt; infWreckAdd.push(...N);
}
function elLas(l, c) { if (c && !c.dead) { [l.x0, l.y0] = elNose(c); l.hx = Math.cos(c.a); l.hy = Math.sin(c.a); } } // (le rayon reste dans l'axe du vaisseau, même s'il tourne)
// plus un croiseur est fin, plus il est dur à toucher : ses points sont multipliés (d'après la surface de sa silhouette)
const elCoef = c => { if (c.kf) return c.kf; const H = cruConvex(c.cells.map(([i, j]) => [(i + 0.5) / c.gw, (j + 0.5) / c.gh * c.wd / c.len])); let a = 0; H.forEach((p, k) => { const q = H[(k + 1) % H.length]; a += p[0] * q[1] - p[1] * q[0]; }); return (c.kf = Math.max(0.6, Math.min(1.5, Math.round(Math.sqrt(0.26 / (Math.abs(a) / 2)) * 10) / 10))); };
const elCoefs = [], elCoefM = m => elCoefs[m] || (elCoefs[m] = elCoef(cruNew({ ...elDef({ ...elPick, m }), thumb: true }, 0)));
function elHit(l, o) { elZHit(l, 'hL', o); elKill(l.el, o, o.cells.length, '', 'laser'); }
function elKill(by, o, n, how = '', arme = '') { // by a détruit le croiseur o, dont il restait n cases
  const s = o.el; if (!s || s === by) return; s.by = by; elHurt(by, s); elMort(s, arme || how); elZKill(by, s, arme || how); const k = Math.round(n / o.n0 * 100), q = elCoef(o), t = q === 1 ? '' : ` ×${String(q).replace('.', ',')}`; elFeat(by); s.ko = Math.round(5 * k * q) + Math.round((s.hu ? 1000 : EL_BOTS[s.lv].pts) * q); // (ce que sa perte a rapporté)
  elPts(Math.round(5 * k * q), `Dégâts ${k} %${t}`, by); elPts(Math.round((s.hu ? 1000 : EL_BOTS[s.lv].pts) * q), `${CRU_LABEL[o.m]} abattu${[2, 4, 12, 19, 21, 22, 26].includes(o.m) ? 'e' : ''}${how}${t}`, by); if (by.me) elA.kills++;
}
// les exploits : premier sang, doublé (2 en moins de 10 s), rampage (3), domination (5). Annoncés en haut de l'écran, quand on est tranquille
const EL_EV = ['Premier sang', 'Doublé', 'Rampage', 'Domination'], EL_EVT = 2800; // (du moins au plus important ; durée affichée, ms)
function elFeat(by) {
  const A = elA; if (!A || by.c.dead) return; const n = by.nk = (by.nk || 0) + 1, dbl = wt - (by.tk ?? -99) < 10; by.tk = wt; let e = n === 5 ? 3 : n === 3 ? 2 : dbl ? 1 : -1; if (!A.blood) { A.blood = true; if (e < 0) e = 0; }
  if (e >= 0) elSay(by.k, e);
}
function elSay(k, e) { if (!elA) return; if (elA.ships[k].me) elZ(elA.me, 'e' + e); (elA.evs = elA.evs || []).push([k, e]); if (netHost()) for (const p of net.P) if (p.h) p.h.evs.push([k, e]); }
function elSayDraw(txt, now, hy) {
  const A = elA, Q = A.evs || (A.evs = []); let n = 0; for (const s of A.ships) if (!s.c.dead && s.c.in && elOn(s.c.x, s.c.y, s.c.len * 0.45)) n++; const calm = n < 2 && !A.fin, y1 = hy + 70 + 18 * Math.max(0, A.pops.length + (A.note && now - A.note.t < 5000 ? 1 : 0) - 1); // (sous les points gagnés, et sous les flèches)
  let y = y1; 
  const room = !A.end || A.hide || !A.pty || A.pty > y + 34; if (!calm) A.qt = now; let v = A.ev;
  if (v) { if (!calm || !room) { if (!v.out) { v.out = now; if (now - v.t < 1200) Q.push([v.k, v.e]); } } if (now - v.t > EL_EVT || (v.out && now - v.out > 250)) v = A.ev = null; } // un autre croiseur arrive : le message s'efface aussitôt (et revient plus tard si l'on n'a pas eu le temps de le lire)
  if (!v && Q.length && calm && room && now - (A.qt || 0) > 700) { const b = Q.reduce((a, q) => q[1] >= a[1] ? q : a); A.evs = []; v = A.ev = { k: b[0], e: b[1], t: now }; } // le plus important de ceux qui attendaient
  if (!v) return; y = v.y = v.y === undefined ? y1 : v.y + (y1 - v.y) * 0.15; const s = A.ships[v.k], c = s.c, al = Math.min(1, (now - v.t) / 300, (EL_EVT - now + v.t) / 500) * (v.out ? Math.max(0, 1 - (now - v.out) / 250) : 1), who = s.me ? elNom : s.nom || '', f = `italic 800 15px "Avenir Next Condensed","AvenirNextCondensed-Heavy","sans-serif-condensed","Roboto Condensed","Arial Narrow",${FONT}`, t = EL_EV[v.e].toUpperCase();
  ctx.save(); ctx.globalAlpha = Math.max(0, al) * 0.92; if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px'; ctx.font = f; const w = ctx.measureText(t).width, iw = 44; let w2 = 0; const f2 = `600 11.5px ${FONT}`; if (who) { if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.font = f2; w2 = ctx.measureText(who).width + 9; } const x = W / 2 - (iw + 9 + w + w2) / 2; elMini({ m: c.m, pal: c.pal, sk: c.sk }, x + iw / 2, y, iw, 20);
  ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 5; if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px'; txt(t, x + iw + 9, y + 0.5, f, '#fff', 'left'); if (who && 'letterSpacing' in ctx) ctx.letterSpacing = '0px'; if (who) txt(who, x + iw + 9 + w + 9, y + 1, f2, `rgb(${c.las})`, 'left'); ctx.restore();
}
function elRock(c, b, n) { // un astre touche le croiseur c : si c'est un morceau de planète coupée par quelqu'un, les points sont pour lui
  const by = L._dyn && L._dyn.own && L._dyn.own[b.i], s = c.el; if (!by || by === s || (by.c.dead && (elA.tie === undefined || elA.fin))) return;
  if (c.dead) { if (!s.by) elKill(by, c, n, ' par un débris'); return; }
  const h = s.rk || (s.rk = new Set()); if (h.has(b.i)) return; h.add(b.i); elHurt(by, s); elPts(100, 'Touché par un débris', by); // (abîmé ou arrêté par son bouclier : une fois par morceau)
}
function elCut(l, i) { elPts(100, isMoonOrbit(i) ? 'Lune détruite' : 'Planète détruite', l.el); }
function elPts(n, txt, s = elA && elA.me) { if (!elA) return; if (EL_ZT[txt]) elZ(s, EL_ZT[txt]); const r = n; n = Math.round(n * armMul(s.arm)); /* (selon ses deux armes) */ if (s.net) { if (!s.c.dead || (elA.tie !== undefined && !elA.fin)) { s.ptb += r; s.pts += n; netPop(s, n, txt); } return; } if (!s.me) { s.ptb += r; s.pts += n; return; } if (elA.end) return; // (les adversaires marquent des points selon les mêmes règles, même une fois le joueur éliminé)
  s.ptb += r; elA.score += n; elA.pops.push({ n, txt, t: performance.now() }); if (elA.pops.length > 4) elA.pops.shift(); }
function elDied(s) { if (s.me && elPick.al) { elPick.r = elAny(); elSavePick(); } /* mode aléatoire : un autre croiseur pour la prochaine partie */ s.deadT = wt;
  if (s.mortT !== wt) { let d0 = 1e9; for (const b of B) { if (b.gone) continue; const d = hyp(b.x - s.c.x, b.y - s.c.y) - b.r; if (d < d0) { d0 = d; s.mort = b.bh ? 'trou noir' : b.star ? 'étoile' : 'astre'; } } } // ni tir ni choc : l'astre le plus proche
  if (!netGuest()) { armLate(s); elZDead(s); }
  if (s.ch !== null) elOrbNew(s);
  for (const o of elA.ships) if (o.tgt === s) o.tgt = null; }
function elGraze(s) { // frôler un astre : des points, une fois par passage
  const c = s.c; if (Math.round(wt / DT) % 6 || wt < elA.go) return; for (const b of B) { if (b.gone) { continue; } const d = hyp(b.x - c.x, b.y - c.y), R = b.bh ? b.r * INF_LENS : b.star ? b.r * 1.15 : b.r, g = d - R - c.len * 0.35, G = s.gr || (s.gr = new Map());
    if (g < 60 && !G.has(b.i)) G.set(b.i, false); else if (g > 110 && G.has(b.i)) { if (!G.get(b.i)) elPts(b.bh ? 200 : b.star ? 100 : 50, b.bh ? 'Trou noir frôlé' : b.star ? 'Étoile frôlée' : 'Frôlement', s); G.delete(b.i); } }
}
// ----- la fin de la bataille -----
// Le dernier debout gagne. Si les derniers meurent presque en même temps (à EL_TIE près) :
//  - ils se sont abattus l'un l'autre : le plus rapide gagne, celui qui a abattu l'autre en premier (au même instant : le score de la partie) ;
//  - un seul a abattu l'autre : il gagne ; - morts de la même manière : le score ;
//  - sinon : celui qui a touché l'autre en dernier, si c'était il y a moins de EL_TOUCH ; à défaut, le score. Mêmes règles pour les joueurs et les adversaires
const EL_TOUCH = 10;
const EL_TIE = 0.5;
function elHurt(by, o) { if (by && o && by !== o) (by.dl || (by.dl = new Map())).set(o, wt); } // dernière fois que l'un a touché l'autre
function elMort(s, k) { if (s) { s.mort = k; s.mortT = wt; } } // de quoi il meurt, à ce pas de jeu
function elClash(a, b) { if (a && b) { elHurt(a, b); elHurt(b, a); elMort(a, 'choc'); elMort(b, 'choc'); } } // deux croiseurs se percutent
const elScore = s => s.me ? elA.score : s.pts, elRaw = s => netGuest() ? Math.round(elScore(s) / armMul(s.arm)) : s.ptb; // elRaw : sans le multiplicateur des armes, pour départager à égalité
function elTie() {
  const l = elA.ships.filter(s => s.deadT >= elA.tie - 1e-6), pts = (p, q) => elRaw(q) - elRaw(p) || (q.nk || 0) - (p.nk || 0);
  if (l.length === 2) { const [p, q] = l, kp = q.by === p, kq = p.by === q, t = (a, b) => { const v = a.dl && a.dl.get(b); return v !== undefined && b.deadT - v < EL_TOUCH ? v : -1; }, d = kp && kq ? p.deadT - q.deadT : kp !== kq ? (kp ? 1 : -1) : p.mort === q.mort ? 0 : t(p, q) - t(q, p);
    if (Math.abs(d) > 1e-6) return d > 0 ? p : q;
    if (kp && kq) { const a = elRaw(p) - q.ko, b = elRaw(q) - p.ko; if (a !== b) return a > b ? p : q; } } // abattus au même instant : le score d'avant cet échange (abattre un joueur rapporte plus qu'abattre un petit adversaire)
  return l.sort(pts)[0];
}
const elOrder = () => { const A = elA, t = s => s.c.dead ? s.deadT : 1e9; return [...A.ships].sort((p, q) => (q === A.win) - (p === A.win) || t(q) - t(p) || elRaw(q) - elRaw(p)); }; // le classement
function elWin(w) {
  const A = elA; A.fin = performance.now(); A.win = w; if (w && !w.me) { const n = Math.round(1000 * armMul(w.arm)); w.ptb += 1000; w.pts += n; if (w.net) netPop(w, n, 'Arène remportée'); }
  if (!A.end) elEnd(w === A.me, elOrder().indexOf(A.me));
}
// l'écran de fin : 3 s après la victoire de quelqu'un (nous ou un autre), il arrive en fondu. Éliminé pendant que la bataille continue, le
// classement provisoire vient comme avant ; s'il est encore affiché quand quelqu'un gagne, il reste, et le classement final le remplace 3 s après
const EL_WINT = 3000, EL_FADE = 700;
function elEndA(now) { // son opacité
  const A = elA; if (A.tShow === undefined) { const b = A.end.t + EL_ENDT * 1000, w = !!A.fin && A.fin < b, t = w ? A.fin + EL_WINT : b; if (now < t) return 0; A.tShow = t; if (w) A.finS = true; }
  if (A.fin && !A.finS && now >= A.fin + EL_WINT) { A.finS = true; if (A.hide) { A.hide = false; A.tShow = now; } else A.finT = now; }
  return A.hide ? 0 : Math.max(0, Math.min(1, (now - A.tShow) / EL_FADE));
}
function elEnd(won, foes) {
  if (!won && shipRandom) shipReroll = true; // vaisseau « Aléatoire » : un autre après chaque mort, comme dans les autres modes
  const A = elA; if (won && !netGuest()) elPts(1000, 'Arène remportée'); A.end = { won, t: performance.now(), rank: foes + 1 }; touches.clear(); keys.clear(); if (A.tr) return; // (entraînement : rien n'est gardé)
  const q = { r: foes + 1, s: Math.round(A.score), m: A.me.c.m, pal: A.me.c.pal, sk: A.me.c.sk, l: A.me.c.las, a: [...A.me.arm] }; elLast = [q, ...elLast].slice(0, 5); elJ('orbite-elite-parties', elLast);
  if (A.score > elBest) { elTop = q; elJ('orbite-elite-meilleure', q); elBest = A.score; A.rec = true; elSaveBest(); }
  elZEnd(won, foes + 1);
}

// ----- adversaires -----
const elWide = c => Math.max(0, hyp(c.len, c.wd) / 2 - c.len * 0.54) * 1.5; // les croiseurs larges gardent un peu plus leurs distances
function elLead(s, o) { // [cap à avoir au moment du tir, distance, position prévue de la cible] : les moins bons anticipent peu
  const c = s.c, q = o.c, g = [0.15, 0.55, 0.9, 1][s.lv], k = elCh(s) * g, f = [0, 135, ARM_V, 0, 0, ARM_HV][s.md] ? Math.min(4, Math.max(0, hyp(q.x - c.x, q.y - c.y) - c.len / 2) / [0, 135, ARM_V, 0, 0, ARM_HV][s.md]) * g : 0 /* certains tirs mettent du temps à arriver */, x = q.x + (q.dvx - c.dvx) * k + q.dvx * f, y = q.y + (q.dvy - c.dvy) * k + q.dvy * f; return [Math.atan2(y - c.y, x - c.x), hyp(x - c.x, y - c.y) || 1, q.x + q.dvx * elCh(s), q.y + q.dvy * elCh(s)];
}
function elCalm(s, live) { // peut-il se permettre de ne plus rien commander pendant la charge et le tir ? (rien sur sa route ; pour les meilleurs, personne en train de le viser)
  const c = s.c, T = elCh(s) + EL_BEAM; if (!s.lv || s.g4 >= 1) return true; if (s.lv >= 2 && (elSawTo(c, 700) || armSee(c, 350))) return false;
  for (const b of B) { if (b.gone) continue; const dx = b.x - c.x, dy = b.y - c.y, rx = c.dvx - (b.vx || 0), ry = c.dvy - (b.vy || 0), vv = rx * rx + ry * ry, t = vv < 1 ? 0 : Math.max(0, Math.min(T, (dx * rx + dy * ry) / vv)); if (hyp(dx - rx * t, dy - ry * t) < (b.bh ? b.r * INF_LENS : b.star ? b.r * 1.2 : b.r) + c.len * 0.5) return false; }
  if (s.lv >= 2) for (const o of live) { if (o === s || o.ch === null || o.c.dead) continue; const a = o.c.a + elTurnEnd(o.c.w, elCh(o) - wt + o.ch), dx = c.x - o.c.x, dy = c.y - o.c.y, hx = Math.cos(a), hy = Math.sin(a); if (dx * hx + dy * hy > 0 && Math.abs(dx * hy - dy * hx) < c.len * 0.6 && elView(c, o.c)) return false; }
  return true;
}
function elSawTo(c, far) { // une boule (celle d'un autre) va-t-elle passer sur le croiseur c ? [direction de fuite, distance] ou null
  for (const q of infSaws) { if (q.cid === c.id || q.end) continue; const dx = c.x - q.x, dy = c.y - q.y, vx = q.hx * q.v - c.dvx, vy = q.hy * q.v - c.dvy, vv = vx * vx + vy * vy || 1, t = (dx * vx + dy * vy) / vv, d = hyp(dx, dy); if (t < 0 || d > far || q.d + d > LAS_R + 200 || !elView(c, { x: q.x, y: q.y, len: q.r })) continue;
    if (hyp(dx - vx * t, dy - vy * t) > c.len * 0.6 + q.r + 30) continue; const l = Math.sqrt(vv), hx = q.orb ? vx / l : q.hx, hy = q.orb ? vy / l : q.hy, p = dx * -hy + dy * hx, k = p >= 0 ? 1 : -1; return [-hy * k, hx * k, d, q]; } return null;
}
function elBrain(s, live) {
  // une fois la charge lancée, il ne peut plus corriger : il attend que son cap, au moment du tir, tombe là où sera la cible (plus ou moins bien selon son niveau)
  if (s.aim && s.ch === null && s.tgt && !s.tgt.c.dead && s.aimT > s.rt && (s.on || s.lv >= 2)) { const [a, d, px, py] = elLead(s, s.tgt), q = s.tgt.c; if (Math.abs(elWrap(a + s.err - s.c.a - elTurnEnd(s.c.w, elCh(s)))) < (s.md === 3 ? 0.3 : Math.max(0.03, q.len * 0.22 / d)) && (s.md < 2 || d - s.c.len / 2 < ARM[s.md].rg * 0.95) && elClear(s.c.x, s.c.y, q.x, q.y, s.md === 1) && elClear(s.c.x + s.c.dvx * elCh(s), s.c.y + s.c.dvy * elCh(s), px, py, s.md === 1) && elCalm(s, live)) elCharge(s); }
  if (wt < s.nt) return; const Q = EL_BOTS[s.lv], c = s.c, QR = Math.min(Q.R, { 2: 470, 3: 600, 5: 400 }[s.md] || 1e9); s.nt = wt + Q.think * elRnd(0.8, 1.2); armBot(s, live); // QR : la distance où il aime se battre, selon l'arme
  // qui viser : le plus proche parmi ceux qu'il voit ; les meilleurs préfèrent celui qui est déjà presque dans l'axe, ou qui les vise
  let foe = null, bs = 1e9; for (const o of live) { if (o === s || o.c.dead || !o.c.in) continue; const d = hyp(o.c.x - c.x, o.c.y - c.y); if (!elView(c, o.c)) continue;
    let k = d; if (s.lv >= 2) k += Math.abs(elWrap(Math.atan2(o.c.y - c.y, o.c.x - c.x) - c.a)) * 260; if (s.lv === 3 && o.tgt === s) k -= 250; if (!elClear(c.x, c.y, o.c.x, o.c.y)) k += 500; if (o === s.tgt) k -= 150; if (armPar(o)) k -= 400; /* (paralysé : une proie facile) */ if (k < bs) { bs = k; foe = o; } }
  let vx = 0, vy = 0, av = 0, fd = 0, ram = false;
  // laquelle de ses deux armes (armPick)
  if (foe && s.ch === null && !s.aim && !(wt < (s.mt || 0) && s.mf === foe)) { s.mt = wt + elRnd(3, 6); s.mf = foe; s.md = armPick(s, foe, live); }
  if (foe && s.ch === null && !s.aim && wt < s.rl[s.md]) { const o = s.arm.find(w => w !== s.md && w !== 4); if (o !== undefined && wt >= s.rl[o]) s.md = o; } // l'une se recharge : il prend l'autre
  if (foe) { const q = foe.c, dx = q.x - c.x, dy = q.y - c.y, d = fd = hyp(dx, dy) || 1, ux = dx / d, uy = dy / d, ap = Math.max(-1, Math.min(1, (d - QR) / 220)), hid = !elClear(c.x, c.y, q.x, q.y, s.md === 1 && s.lv >= 2);
    if (Math.random() < 0.05) s.side = -s.side; const sd = hid ? 1 : Q.side; vx = ux * ap - uy * s.side * sd; vy = uy * ap + ux * s.side * sd;
    s.ta = elLead(s, foe)[0] + (s.err || 0); s.wp = null;
    if (s.z & 1) { vx = -ux - uy * s.side * 0.5; vy = -uy + ux * s.side * 0.5; } // plus d'armes : il s'éloigne
    if ((s.lv >= 2 || s.z & 1) && s.g4 >= 1 && !(s.z & 2) && !elSafe(foe) && d < 650 && !hid) { ram = true; vx = vy = 0; } // bouclier plein, tout près de quelqu'un qui n'en a pas : il lui fonce dessus
  } else { // personne en vue : il cherche
    if (!s.wp || hyp(s.wp[0] - c.x, s.wp[1] - c.y) < 350 || wt > s.wp[2]) { s.wp = [...(s.lv && s.lp || elAny2(Math.min(500, EL_W / 7))), wt + 45]; s.lp = null; } // aucune indication, comme le joueur : il va là où il a vu quelqu'un en dernier (le plus simple l'oublie), puis il cherche au hasard
    let [wx, wy] = s.wp; const lo = s.lv && s.g4 < 1 && elA.gas.filter(l => !l.end && !(s.nog && s.nog.has(l))).map(l => [l, ...elGasAt(l)]).filter(([, x, y]) => elView(c, { x, y, len: 300 })).sort((a, b) => hyp(a[1] - c.x, a[2] - c.y) - hyp(b[1] - c.x, b[2] - c.y))[0];
    if (lo) { wx = lo[1]; wy = lo[2]; if (s.gl !== lo[0]) { s.gl = lo[0]; s.gt = wt; } else if (wt - s.gt > 15) (s.nog = s.nog || new Set()).add(lo[0]); } /* il va chercher un nuage 4D qu'il voit (et y renonce s'il n'y arrive pas) */ else if (elA.sd && elAr.n !== 2) { const o = live.find(q => q !== s); if (o && o.sd) { wx = o.sd.x; wy = o.sd.y; } }
    else if (s.lv >= 2 && s.gm < 0.5) { let bd = 1900; for (const b of B) { if (!b.star || b.bh || b.gone) continue; const dx = c.x - b.x, dy = c.y - b.y, d = hyp(dx, dy) || 1; if (d < bd) { bd = d; const a = Math.atan2(dy, dx) + 0.7 * s.side, R = b.r * 1.2 + 230; wx = b.x + Math.cos(a) * R; wy = b.y + Math.sin(a) * R; } } } // Gamma presque vide : il longe l'étoile la plus proche pour la recharger
    const dx = wx - c.x, dy = wy - c.y, d = hyp(dx, dy) || 1; vx = dx / d; vy = dy / d; s.ta = Math.atan2(dy, dx); }
  // on le vise : il se dérobe de côté, ou derrière l'astre le plus proche
  let th = null; for (const o of live) if (o !== s && !o.c.dead && o.tgt === s && elView(c, o.c) /* (il ne se dérobe qu'à ce qu'il voit) */ && (o.aim || o.ch !== null) && o.aimT > Q.evade && !(s.lv === 3 && foe === o && s.hit !== null && (o.hit === null || s.aimT - s.hit > o.aimT - o.hit))) th = o;
  if (th && Q.evade < 9) { const dx = c.x - th.c.x, dy = c.y - th.c.y, d = hyp(dx, dy) || 1, ux = dx / d, uy = dy / d; let hx = -uy * s.side, hy = ux * s.side;
    if (s.lv >= 2) { let bd = 800; for (const b of B) { if (b.gone || b.star || b.r < 45) continue; const tx = b.x - th.c.x, ty = b.y - th.c.y, td = hyp(tx, ty) || 1, px = b.x + tx / td * (b.r + 270), py = b.y + ty / td * (b.r + 270), e = hyp(px - c.x, py - c.y); if (e < bd) { bd = e; hx = (px - c.x) / (e || 1); hy = (py - c.y) / (e || 1); } } }
    vx = hx * 1.5 + vx * 0.2; vy = hy * 1.5 + vy * 0.2; }
  const bl = Q.evade < 9 ? elSawTo(c, s.lv === 1 ? 420 : 800) || armSeeM(c, 420) || armSee(c, s.lv === 1 ? 350 : 650) : null; if (bl) { vx = bl[0] * 1.6; vy = bl[1] * 1.6; av = Math.max(av, 0.01); } // une boule (ou une torpille) arrive : il s'écarte de sa trajectoire
  // la route : parmi 24 directions, la plus dégagée qui va à peu près où il veut (obstacles : astres, trous noirs, autres coques, bord ; les ceintures sont sans danger)
  const sp = s.f / EL_VMAX, far = 520 + Math.abs(s.f) * 4, O = [], xl = elWide(c); let nx = 0, ny = 0;
  for (const b of B) if (!b.gone && Math.abs(b.x - c.x) < far + 500 && Math.abs(b.y - c.y) < far + 500) O.push([b.x + (b.vx || 0) * 2, b.y + (b.vy || 0) * 2, (b.bh ? b.r * INF_LENS : b.star ? b.r * 1.2 : b.r) + 150 + xl]);
  if (Q.evade < 9) for (const q of infSaws) if (q.orb && !q.end && elView(c, { x: q.x, y: q.y, len: q.r })) O.push([q.x + q.hx * q.v * 2, q.y + q.hy * q.v * 2, q.r + 170 + xl]); // les boules restées au bout d'une épave, ou à la dérive : à contourner
  for (const q of elA.pr) if (q.t === 4 && !q.end && (q.el === s ? wt - q.t0 > 1.5 : q.fu && Q.evade < 9) && elView(c, { x: q.x, y: q.y, len: 26 })) O.push([q.x, q.y, (q.el === s ? 300 : 400) + xl]); // les siennes, et celles des autres une fois réveillées (avant, il ne les voit pas)
  for (const o of live) if (o !== s && !o.c.dead && !(ram && o === foe)) O.push([o.c.x + o.c.dvx, o.c.y + o.c.dvy, 260 + xl]);
  for (const [x, y, R] of O) { const dx = c.x + c.dvx * 1.2 - x, dy = c.y + c.dvy * 1.2 - y, d = hyp(dx, dy) || 1, k = (R + 70 - d) / 70; if (k > 0) { av = Math.max(av, k); nx += dx / d * Math.min(2, k); ny += dy / d * Math.min(2, k); } } // trop près : il s'écarte
  const clr = a => { const hx = Math.cos(a), hy = Math.sin(a); let t = far; for (const [x, y, R] of O) { const dx = x - c.x, dy = y - c.y, al = dx * hx + dy * hy; if (al <= 0) continue; const o = Math.abs(dx * hy - dy * hx); if (o < R) t = Math.min(t, Math.max(0, al - Math.sqrt(R * R - o * o))); }
    const m = 230; if (EL_RO) { const X = c.x - EL_W / 2, Y = c.y - EL_H / 2, R = elRo() - m, b = X * hx + Y * hy, q = b * b - X * X - Y * Y + R * R; return X * X + Y * Y > R * R ? (b < 0 ? t : 0) : Math.min(t, Math.sqrt(q) - b); } if (hx > 0.01) t = Math.min(t, Math.max(0, (EL_W - m - c.x) / hx)); if (hx < -0.01) t = Math.min(t, Math.max(0, (m - c.x) / hx)); if (hy > 0.01) t = Math.min(t, Math.max(0, (EL_H - m - c.y) / hy)); if (hy < -0.01) t = Math.min(t, Math.max(0, (m - c.y) / hy)); return t; };
  const aim = foe && (!(s.z & 1) || ram) && !(th && Q.evade < 9) && av < 0.9 && !(fd > (s.md < 2 ? Q.R * 1.4 : ARM[s.md].rg * 0.9 + 160)) && !bl && elClear(c.x, c.y, foe.c.x, foe.c.y, s.md === 1 && s.lv >= 2); let go;
  if (aim) go = ram ? 1 : fd > QR ? 0.6 : fd > QR * 0.6 ? 0.22 : -0.3; else { const goal = Math.atan2(vy, vx); let best = -1e9, cl = 0; for (let i = 0; i < 24; i++) { const a = goal + i * Math.PI / 12, t = clr(a), q = 1.7 * Math.min(1, t / 520) + Math.cos(a - goal) + 0.45 * Math.cos(a - c.a) + (s.rte !== undefined ? 0.35 * Math.cos(a - s.rte) : 0) - (t < 120 ? 1.5 : 0); if (q > best) { best = q; s.ta = a; cl = t; } }
    s.rte = s.ta = elWrap(s.ta); const al = Math.cos(elWrap(s.ta - c.a)), ah = clr(c.a); go = Math.min(1, cl / 300) * (al > 0.8 ? 1 : al > 0.3 ? 0.45 : 0.1); if (ah < 60 + s.f * 1.6) go = Math.min(go, 0.1); if (cl < 520 || th || al < 0.95) av = Math.max(av, 0.01); }
  vx = nx + (aim || th || bl ? vx : 0); vy = ny + (aim || th || bl ? vy : 0); // ce qui reste pour les poussées de côté
  if (!aim && !foe && av === 0) go *= Q.go; // rien à craindre : il file
  if (foe) { s.vu = wt; s.lp = [foe.c.x, foe.c.y]; } else if (elA.sd && wt - Math.max(s.vu || 0, elA.sdT) > 12 && (live.find(o => o.z & 2) || live.find(o => o.z & 1) || live[0]) === s && live.every(o => !o.hu)) go = Math.min(go, 0.04); // deux adversaires se cherchent depuis un moment, sans joueur en vie : l'un s'arrête et attend l'autre (sinon ils peuvent tourner sans fin autour d'un astre)
  // marche arrière : trop près de sa cible, ou nez contre un obstacle avec la voie libre derrière
  s.rv = 0; if (s.lv && !aim && Math.abs(s.f) < 14 && clr(c.a) < 130 && Math.abs(elWrap(s.ta - c.a)) > 0.9 && clr(c.a + Math.PI) > 260) go = -0.6;
  s.gz = sp < go - 0.04 ? Math.min(1, 0.45 + (go - sp) * 2) : 0; s.br = sp > go + 0.12 ? 0.9 : 0;
  if (s.lv && go < -0.05 && s.f < 1.5) { s.br = 0; if (sp > go + 0.05) { s.rv = 0.85; s.bk = true; } }
  // il allume son pointillé quand sa cible est presque dans l'axe, et l'éteint s'il la perd
  s.tgt = foe; const off = foe ? Math.min(Math.abs(elWrap(Math.atan2(foe.c.y - c.y, foe.c.x - c.x) - c.a)), Math.abs(elWrap(elLead(s, foe)[0] - c.a))) : 9; if (!s.aim && !(s.z & 1) && s.ch === null && !s.sv && off < 0.3 && wt > s.cd && wt > s.rl[s.md] && !armHeld(s)) { s.aim = true; s.aimT = 0; s.hit = null; s.rt = elRnd(Q.react[0], Q.react[1]); s.err = (Math.random() + Math.random() - 1) * Q.miss * Math.PI / 180; } else if (s.aim && off > 0.7) s.aim = false;
}

// Gamma, pour un adversaire : une esquive de côté juste avant un tir qui le vise, ou un écart d'urgence avant une collision
function elBotGamma(s, live) {
  const Q = EL_BOTS[s.lv], c = s.c, v = hyp(c.dvx, c.dvy);
  const fire = (x, y, t) => { if (s.z && elOff(s, x, y)) return; const n = hyp(x, y) || 1; s.gw = { x: x / n, y: y / n, t: wt + t }; s.gmOn = s.gmU = true; s.gv = { ...s.gw, p: 1 }; };
  if (s.gmU) { s.gv = wt < s.gw.t ? { x: s.gw.x, y: s.gw.y, p: 1 } : s.lv >= 2 && v > 45 ? { x: -c.dvx / v, y: -c.dvy / v, p: 0.8 } : null; return; } // (danger passé : les meilleurs s'en servent pour casser leur dérive)
  { const K = armTied(s), b = K && B[K.bh]; if (b && !c.suck && s.gm > 0.05 && wt - K.tL > [2.4, 1.5, 0.9, 0.5][s.lv]) for (const e of [0, 0.8, -0.8, 1.6, -1.6]) { const a = Math.atan2(c.y - b.y, c.x - b.x) + e; fire(Math.cos(a), Math.sin(a), 1.8); if (s.gmU) return; } } // son câble l'entraîne dans un trou noir : Gamma le rompt
  if (s.gm < 0.35 || c.suck || !c.in) return;
  const free = (x, y) => { let t = 1e9; for (const b of B) { if (b.gone) continue; const dx = b.x - c.x, dy = b.y - c.y, al = dx * x + dy * y; if (al <= 0) continue; const R = (b.bh ? b.r * INF_LENS : b.star ? b.r * 1.2 : b.r) + c.len * 0.45, o = Math.abs(dx * y - dy * x); if (o < R) t = Math.min(t, al - Math.sqrt(R * R - o * o)); } return t; };
  for (const o of live) { if (o === s || o.ch === null || o.c.dead || s.gs === o.ch || o.md === 3) continue; const tr = elCh(o) - (wt - o.ch); if (tr > Q.gt || tr < 0.25) continue; const hx = Math.cos(o.c.a), hy = Math.sin(o.c.a), dx = c.x - o.c.x, dy = c.y - o.c.y; if (dx * hx + dy * hy < 0 || !elView(c, o.c)) continue;
    const p = dx * hy - dy * hx, da = c.a - o.c.a, half = Math.abs(Math.sin(da)) * c.len / 2 + Math.abs(Math.cos(da)) * c.wd / 2; if (Math.abs(p) > half + 60) continue;
    s.gs = o.ch; if (Math.random() > Q.gam || (s.lv === 3 && s.g4 >= 1) || !elClear(o.c.x, o.c.y, c.x, c.y)) continue; // (une seule décision par tir ; le meilleur garde Gamma s'il a déjà un bouclier)
    let k = p >= 0 ? 1 : -1; if (s.lv >= 2 && free(hy * k, -hx * k) < 220) { if (free(-hy * k, hx * k) < 220 || Math.abs(p) > half * 0.6) continue; k = -k; } fire(hy * k, -hx * k, tr + 0.2); return; }
  { const w = elSawTo(c, 150 * Q.gt + 180); if (w && s.gq !== w[3]) { s.gq = w[3]; if (Math.random() < Q.gam && !(s.lv === 3 && s.g4 >= 1)) { const k = s.lv >= 2 && free(w[0], w[1]) < 220 ? -1 : 1; fire(w[0] * k, w[1] * k, 1.6); return; } } } // une boule lui arrive dessus
  { const w = armSee(c, 180 + 45 * Q.gt + c.len * 0.2); if (w && s.gq !== w[3]) { s.gq = w[3]; if (Math.random() < Q.gam && !(s.lv === 3 && s.g4 >= 1)) { const k = s.lv >= 2 && free(w[0], w[1]) < 220 ? -1 : 1; fire(w[0] * k, w[1] * k, 1.6); return; } } } // une torpille
  { const w = armSeeM(c, 420); if (w && wt - w[3].fu > [1.2, 0.8, 0.5, 0.35][s.lv] && s.gq !== w[3]) { s.gq = w[3]; if (Math.random() < Q.gam && free(w[0], w[1]) > 200) { fire(w[0], w[1], 1.4); return; } } } // une mine réveillée
  if (v < 15 || !Q.gc) return;
  for (const b of B) { if (b.gone || (s.g4 >= 1 && !b.star)) continue; const dx = b.x - c.x, dy = b.y - c.y, R = (b.bh ? b.r * INF_LENS : b.star ? b.r * 1.2 : b.r) + c.len * 0.4 + elWide(c); if (Math.abs(dx) > R + 400 || Math.abs(dy) > R + 400) continue; const rx = c.dvx - (b.vx || 0), ry = c.dvy - (b.vy || 0), vv = rx * rx + ry * ry; if (vv < 200) continue;
    const t = (dx * rx + dy * ry) / vv; if (t <= 0 || (hyp(dx, dy) - R) / Math.sqrt(vv) > 1.3) continue; const mx = rx * t - dx, my = ry * t - dy, m = hyp(mx, my); if (m > R) continue;
    if (s.gb && s.gb.i === b.i && wt - s.gb.t < 4) continue; s.gb = { i: b.i, t: wt }; if (Math.random() > Q.gc) continue; const q = Math.sqrt(vv), k = m > 1 ? 1 / m : 0; fire(mx * k * 0.8 - rx / q, my * k * 0.8 - ry / q, 1.6); return; }
}

// ----- dégâts par zones : la zone vitale, et quatre autres (avant et tirs, arrière, gauche, droite) dont la perte coupe les commandes -----
// par modèle : [centre de la zone vitale (0 : arrière, 1 : nez), demi-longueur, demi-largeur, place donnée aux flancs]
const EL_ZV = [[.40,.22,.36,1.5],[.46,.22,.5,1.6],[.40,.22,.36,1.5],[.46,.24,.5,1],[.5,.19,.36,1],[.44,.2,.5,2.2],[.34,.2,.32,.58],[.46,.23,.45,1.1],[.5,.17,.45,1.2],[.3,.2,.4,1.1],[.46,.23,.5,1.2],[.46,.23,.5,1.1],[.5,.24,.5,1.1],[.46,.23,.4,1.2],[.44,.22,.5,1.1],[.55,.2,.36,1],[.46,.21,.45,1.4],[.5,.28,.3,.36],[.46,.2,.42,1.1],[.5,.24,.42,1.1],[.46,.17,.4,1.6],[.55,.2,.32,1.1],[.46,.22,.42,1.3],[.36,.17,.28,1],[.44,.22,.46,1.1],[.44,.22,.4,1.4],[.46,.22,.36,1.1]];
const EL_ZN = ['Zone vitale', 'Avant', 'Arrière', 'Flanc gauche', 'Flanc droit'], EL_ZC = ['255,59,48', '255,204,0', '10,132,255', '48,209,88', '191,90,242'], EL_ZPT = 250; // couleurs (choix du croiseur) ; points par zone détruite
function elZoneAt(m, u, v) { const [uc, a, b, k] = EL_ZV[m], x = (u - uc) / a, y = v / b; if (x * x + y * y <= 1) return 0; return Math.abs(x) >= Math.abs(y) * k ? (x > 0 ? 1 : 2) : (v < 0 ? 3 : 4); } // 0 : vitale, 1 : avant, 2 : arrière, 3 : gauche, 4 : droite
const elCellZ = (c, i, j) => elZoneAt(c.m, (i + 0.5) / c.gw, (j + 0.5) / c.gh * 2 - 1);
const elSect = d => Math.abs(d) < EL_REAR ? 2 : Math.abs(d) > Math.PI - 0.6 ? 1 : d > 0 ? 4 : 8; // la commande qui pousse dans cette direction (par rapport au cap) : 1 avant, 2 arrière, 4 gauche, 8 droite, comme s.z (zones perdues)
const elOff = (s, x, y, a = s.c.a) => !!(s.z & elSect(elWrap(Math.atan2(y, x) - a))); // cette poussée vient-elle d'une zone perdue ?
function elTurnTo(s, ta) { // un adversaire à qui il manque un flanc ne tourne plus que d'un côté : au besoin, il fait le tour
  if (ta === null || !(s.z & 12)) return ta; const d = elWrap(ta - s.c.a); if (!(s.z & (d > 0 ? 4 : 8))) return ta; if ((s.z & 12) === 12 || Math.abs(d) < 0.12) return null; return s.c.a - Math.sign(d) * Math.min(2.5, Math.PI * 2 - Math.abs(d));
}
function elLose(s, z, by) { // la zone z est perdue, jusqu'à la fin de la bataille
  const b = 1 << (z - 1); if (!z || s.z & b) return false; s.z |= b; const c = s.c; if (z === 1) { s.aim = false; s.on = s.hit = null; s.aimT = 0; if (s.ch !== null) elOrbNew(s); } // (la charge en cours reste au bout du morceau arraché)
  elZ(s, 'zP'); if (by && by !== s) { const q = elCoef(c); s.zb = s.zb || []; s.zb[z] = by; elHurt(by, s); elZ(by, 'zA'); if (z === 1) elZ(by, 'zF'); if ([1, 2, 3, 4].every(k => s.zb[k] === by)) elZ(by, 'zQ'); elPts(Math.round(EL_ZPT * q), `${EL_ZN[z]} détruit${q === 1 ? '' : ` ×${String(q).replace('.', ',')}`}`, by); }
  return true;
}
function elZoneChk(c, by, k = 0.5) { // une zone dont il reste moins de la moitié (brûlée : moins de 70 %) est perdue ; renvoie ce qu'il reste de la zone vitale (0 → 1)
  const s = c.el, n0 = s.zn, n = [0, 0, 0, 0, 0]; for (const [i, j] of c.cells) n[elCellZ(c, i, j)]++; for (let z = 1; z < 5; z++) if (n[z] < n0[z] * k) elLose(s, z, by); return n[0] / n0[0];
}
function elLoose(c) { // ce qui ne tient plus au reste : la partie qui porte la zone vitale reste, les autres se détachent (certains modèles ont des flancs séparés de naissance)
  const L0 = c.lab && c.lab.m === c.m ? c.lab : (c.lab = cruLabels(c)), l = cruComps(c.cells, 1), by = new Map(), out = []; if (l.length < 2) return out;
  for (const q of l) { const k = L0.at.get(q[0][0] * 1000 + q[0][1]) || 0, v = q.reduce((a, p) => a + (elCellZ(c, p[0], p[1]) ? 0 : 1), 0); if (!by.has(k)) by.set(k, []); by.get(k).push([v, q]); }
  for (const a of by.values()) { a.sort((p, q) => q[0] - p[0] || q[1].length - p[1].length); for (const [, q] of a.slice(1)) out.push(q); } if (!out.length) return out;
  const lost = new Set(); for (const q of out) for (const p of q) lost.add(p); c.cells = c.cells.filter(q => !lost.has(q)); return out;
}
function elTear(c, parts, F, o = {}) { // des morceaux arrachés à un croiseur qui continue ; o : direction de la coupe, bord en fusion…
  const [vx, vy] = cruV(c), sz = Math.max(0.6, F.cs * scale * 0.5), out = [];
  for (const l of parts) { if (l.length < 10) { for (const [i, j, col] of l) { const [x, y] = cruWorld(c, (i + 0.5) * F.cs - F.ox, (j + 0.5) * F.csy - F.oy), a = Math.random() * 6.3, v = elRnd(5, 40), f = elRnd(0.8, 2.4); particles.push({ x, y, vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, life: f, max: 2.4, rgb: col, sz }); } continue; }
    const w = cruPiece(l.map(([i, j, col]) => ({ i, j, col })), F, c.id, 1), dx = w.x - c.x, dy = w.y - c.y, d = hyp(dx, dy) || 1, v = o.still ? 0 : 8 + 9 * 300 / (l.length + 300); w.vx = vx - (c.w || 0) * dy + dx / d * v; w.vy = vy + (c.w || 0) * dx + dy / d * v; w.w = (c.w || 0) + (o.still ? 0 : (Math.random() < 0.5 ? -1 : 1) * elRnd(0.03, 0.1)); w.lv = 1; w.sfT = wt; w.born = wt; if (o.key) w.lasK = o.key;
    if (o.sd) { const edge = []; l.forEach((q, k) => { const e = Math.abs(o.sd(q)); if (e < F.cs * 3.5) edge.push([k, e / (F.cs * 3.5), q[2]]); }); for (const [k, f] of edge) w.pix[k][2] = MOLT[Math.min(4, Math.floor(f * 4))]; if (edge.length) infMelt.push({ w, edge, t0: wt, dur: 9 }); }
    wrecks.push(w); out.push(w); }
  return out;
}
function elHull2(c, burn) { if (!burn) { c.sil = null; for (const k in c.flds || {}) c.flds[k].K = 0; } c.cv = null; cruRender(c); } // sa coque a changé : son image, sa silhouette et la forme de son champ de force
// un tir touche le croiseur c : ligne passant par (px, py), de direction (hx, hy), large de 2·hw. Faux : la zone vitale est touchée, il meurt. Vrai : seules les zones traversées sont perdues, et ce qui est du mauvais côté est arraché
function elWound(c, px, py, hx, hy, hw, by, key) {
  const s = c.el, F = cruSrc(c).F, ca = Math.cos(c.a), sa = Math.sin(c.a), D = [], n = [0, 0, 0, 0, 0]; let sg = 0, near = null, nd = 1e9;
  for (const q of c.cells) { const lx = (q[0] + 0.5) * F.cs - F.ox, ly = (q[1] + 0.5) * F.csy - F.oy, d = (c.x + lx * ca - ly * sa - px) * hy - (c.y + lx * sa + ly * ca - py) * hx, z = elCellZ(c, q[0], q[1]), e = Math.abs(d); D.push([q, d, z]); if (e < hw) n[z]++; if (!z) sg += Math.sign(d); if (e < nd) { nd = e; near = z; } }
  if (n[0] || (nd >= hw && !near)) return false; sg = sg < 0 ? -1 : 1; const z0 = s.z; let k = 0; const hit = n.reduce((a, b) => a + b, 0);
  if (!hit) elLose(s, near, by); // (entre deux parties séparées : la plus proche)
  else { const out = new Set(), saw = !key, sdOf = new Map(); for (const [q, d, z] of D) { if (Math.abs(d) < hw) { out.add(q); if (!saw) { sdOf.set(q, 1); const [x, y] = cruWorld(c, (q[0] + 0.5) * F.cs - F.ox, (q[1] + 0.5) * F.csy - F.oy), a = Math.random() * 6.3, v = elRnd(8, 48); particles.push({ x, y, vx: c.dvx + Math.cos(a) * v + hx * 25, vy: c.dvy + Math.sin(a) * v + hy * 25, life: elRnd(0.6, 2), max: 2, rgb: MOLT[elInt(4)], sz: Math.max(0.6, F.cs * scale * 0.5) }); } } else if (d * sg < 0) out.add(q); }
    const dOf = new Map(D.map(([q, d]) => [q, d])), cut = [...out].filter(q => !sdOf.has(q)), cv0 = c.cv; if (!saw) cruCutAdd(c.id, F, px, py, hx, hy, hw, [...sdOf.keys()].map(([i, j, col]) => ({ i, j, col })));
    c.cells = c.cells.filter(q => !out.has(q)); const more = elLoose(c), parts = cruComps(cut, 1), W0 = elTear(c, parts, F, { key, still: saw, sd: saw ? null : q => dOf.get(q) }); if (more.length) W0.push(...elTear(c, more, F, { key, still: saw }));
    if (saw && cv0 && cv0.width) for (const w of W0) { w.lum = c.lum; sawAdopt(w, cv0, 0, 0, c.gw, 0, c.lumP); }
    for (const z of [1, 2, 3, 4]) if (n[z] > 2 || (n[z] && n[z] === hit)) elLose(s, z, by); elZoneChk(c, by);
    c.cells = c.cells.map(q => Math.abs(dOf.get(q) ?? 1e9) < hw + F.cs * 1.6 && Math.random() < 0.75 ? [q[0], q[1], Math.random() < 0.15 ? '200,80,30' : '46,40,42'] : q); elHull2(c); k = 1; } // (bord noirci)
  for (let b = 1, m = 0; b < 16; b <<= 1) { if (s.z & b && !(z0 & b)) m++; if (b === 8 && m && by) elZ(by, '^zs', m); }
  if (k) flashes.push({ x: px, y: py, r: 22, t0: performance.now(), rgb: '255,255,255', dur: 220 }); return true;
}
function elWoundSaw(c, q) { // la boule arrive sur la coque : si sa route traverse la zone vitale, il meurt ; sinon elle arrache ce qu'elle rencontre
  let hx = q.hx * q.v - c.dvx, hy = q.hy * q.v - c.dvy, l = hyp(hx, hy); const r = q.r * 0.8; if (q.wo && q.wo.has(c)) { // déjà arraché un morceau : seul compte ce qu'elle touche vraiment
    const F = cruSrc(c).F, out = [], keep = [], n = [0, 0, 0, 0, 0]; for (const p of c.cells) { const [x, y] = cruWorld(c, (p[0] + 0.5) * F.cs - F.ox, (p[1] + 0.5) * F.csy - F.oy); if (hyp(x - q.x, y - q.y) < r) { out.push(p); n[elCellZ(c, p[0], p[1])]++; } else keep.push(p); }
    if (n[0]) return false; if (!out.length) return true; c.cells = keep; elTear(c, out.map(p => [p]), F); elTear(c, elLoose(c), F); for (const z of [1, 2, 3, 4]) if (n[z] > 2) elLose(c.el, z, q.el); elZoneChk(c, q.el); elHull2(c); return true; }
  if (l < 8) { hx = -(q.y - c.y); hy = q.x - c.x; l = hyp(hx, hy) || 1; } if (!elWound(c, q.x, q.y, hx / l, hy / l, r, q.el, null)) return false; (q.wo = q.wo || new Set()).add(c); return true;
}
function elBurn(c, S) { // rongé par une étoile : les zones exposées d'abord, puis la zone vitale : il meurt, et l'étoile finit de dévorer sa carcasse
  const F = cruSrc(c).F, l = elLoose(c); if (l.length) elTear(c, l, F); const z0 = c.el.z, v = elZoneChk(c, null, 0.7);
  if (v < 0.9) { const [vx, vy] = cruV(c); elMort(c.el, 'étoile'); cruStarPieces(c, cruComps(c.cells, 8), F, c.id, S, vx, vy, c.w || 0, 1, 1); } else elHull2(c, z0 === c.el.z);
}
function elCrush(c, z, hx, hy, by) { // choc léger contre un astre : la tôle s'écrase au point de contact, la zone est perdue
  const F = cruSrc(c).F, R = c.len * 0.085, out = []; if (!z) { let m = 1e9; for (const p of c.cells) { const k = elCellZ(c, p[0], p[1]); if (!k) continue; const [x, y] = cruWorld(c, (p[0] + 0.5) * F.cs - F.ox, (p[1] + 0.5) * F.csy - F.oy), d = hyp(x - hx, y - hy); if (d < m) { m = d; z = k; } } } c.cells = c.cells.filter(p => { if (!elCellZ(c, p[0], p[1])) return true; const [x, y] = cruWorld(c, (p[0] + 0.5) * F.cs - F.ox, (p[1] + 0.5) * F.csy - F.oy); if (hyp(x - hx, y - hy) >= R) return true; out.push([p]); return false; });
  elTear(c, out, F); elTear(c, elLoose(c), F); elLose(c.el, z, by); elZoneChk(c, by); elHull2(c);
}
function elArcs(now) { // de temps en temps, un petit arc électrique court sur la coque arrachée d'un croiseur blessé : son pilote est toujours en vie
  for (const s of elA.ships) { const c = s.c; if (!s.z || c.dead || c.suck || !c.in || !elOn(c.x, c.y, c.len)) continue;
    const u = now / 1300 + s.k * 0.37, n = Math.floor(u), H = q => cruHash(s.k + 50, n, q); if (H(1) > 0.6) continue; const t = (u - n - H(2) * 0.7) * 1300, T = 130 + 130 * H(3); if (t < 0 || t > T) continue;
    if (!s.ze || s.ze.k !== c.cells.length >> 5) { const F = cruSrc(c).F, on = new Set(c.cells.map(q => q[0] * 1000 + q[1])), was = new Set(s.c0.map(q => q[0] * 1000 + q[1])), l = []; // le bord des parties arrachées
      for (const [i, j] of c.cells) { const k = i * 1000 + j; if ([k - 1000, k + 1000, k - 1, k + 1].some(q => was.has(q) && !on.has(q))) l.push([(i + 0.5) * F.cs - F.ox, (j + 0.5) * F.csy - F.oy]); } s.ze = { k: c.cells.length >> 5, l }; }
    const l = s.ze.l; if (l.length < 3) continue; const A = l[Math.floor(H(4) * l.length)], D = c.len * (0.07 + 0.08 * H(5)); let Z = null, m = 1e9; for (const q of l) { const e = Math.abs(hyp(q[0] - A[0], q[1] - A[1]) - D); if (e < m) { m = e; Z = q; } }
    const f = Math.floor(t / 45), J = q => cruHash(s.k * 7 + f, n, q) - 0.5, dx = Z[0] - A[0], dy = Z[1] - A[1], P = [A]; for (let i = 1; i < 6; i++) P.push([A[0] + dx * i / 6 - dy * J(i) * 0.7, A[1] + dy * i / 6 + dx * J(i) * 0.7]); P.push(Z);
    const a = (1 - t / T * 0.6) * (0.5 + 0.7 * Math.abs(J(9))), px = 1 / scale; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    const b = P[3]; ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] + dy * J(11) * 0.9 + dx * 0.12, b[1] - dx * J(11) * 0.9 + dy * 0.12); // (une petite fourche)
    for (const [w, col, k] of [[4, '70,140,255', 0.25], [1.7, '130,195,255', 0.55], [0.75, '240,248,255', 1]]) { ctx.globalAlpha = a * k; ctx.strokeStyle = `rgb(${col})`; ctx.lineWidth = w * px; ctx.stroke(); } ctx.restore(); }
}
function elZoneSil(c) { // la silhouette des commandes : en blanc, et en rouge sombre les zones perdues
  const s = c.el; if (!s || !s.z) return elSilhouette(c); if (s.zs && s.zs.z === s.z && s.zs.k === c.cells.length >> 6) return s.zs.cv; const o = document.createElement('canvas'); o.width = c.gw * 2; o.height = c.gh * 2; const g = o.getContext('2d');
  g.fillStyle = '#fff'; for (const [i, j] of c.cells) if (!(s.z & (1 << (elCellZ(c, i, j) - 1)) && elCellZ(c, i, j))) g.fillRect(i * 2, j * 2, 2, 2); g.fillStyle = '#a3161a'; for (const [i, j] of s.c0) { const z = elCellZ(c, i, j); if (z && s.z & (1 << (z - 1))) g.fillRect(i * 2, j * 2, 2, 2); } s.zs = { z: s.z, k: c.cells.length >> 6, cv: o }; return o;
}

// ----- commandes : celles des autres modes (doigts : touches ; clavier : keys), plus le bouton de tir et la pause -----
const EL_KO = ['rgba(96,6,10,0.82)', 'rgba(214,46,40,0.75)']; // commande perdue : rouge sombre
const elModeBtn = () => ({ x: elLeft ? 30 : W - 30, y: ctrl.y, r: 18 }); // boussole / fixe, comme dans les niveaux
const elPauseBtn = () => ({ x: elLeft ? W - 30 : 30, y: ctrl.y - 72, r: 18 });
const elIn = (e, b, m = 8) => hyp(e.clientX - b.x, e.clientY - b.y) <= b.r + m;
// partie finie : un doigt déplace la carte, deux doigts zooment (jamais moins que la vue de jeu : trop d'astres à dessiner) (la bataille continue) ; un appui court sert aux boutons, ou les masque
const elV = new Map(); let elVR = null;
const elVMid = () => { const P = [...elV.values()].slice(0, 2).map(q => { const [x, y] = elUns(q.x, q.y); return { x, y }; }), n = P.length; return { x: P.reduce((a, q) => a + q.x, 0) / n, y: P.reduce((a, q) => a + q.y, 0) / n, d: n > 1 ? hyp(P[0].x - P[1].x, P[0].y - P[1].y) || 1 : 0 }; };
function elVRef() { if (!elV.size) { elVR = null; return; } const A = elA, m = elVMid(); A.v = A.v || { x: A.cam.x, y: A.cam.y, z: 1 }; elCam(); elVR = { d: m.d, z: A.v.z, wx: (m.x - ox) / scale, wy: (m.y - oy) / scale }; }
function elVMove() { const v = elA.v, m = elVMid(), R = elVR; if (!R || ![...elV.values()].some(q => q.on)) return; if (R.d && m.d) v.z = Math.max(1, Math.min(3, R.z * m.d / R.d)); // le point pris sous les doigts y reste
  const k = baseScale * v.z; v.x = Math.max(0, Math.min(EL_W, R.wx - (m.x - W / 2) / k)); v.y = Math.max(0, Math.min(EL_H, R.wy - (m.y - elCy()) / k)); }
function elDown(e) {
  const A = elA; if (!A) return; try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  if (A.end) { elV.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), on: elV.size > 0 }); if (elV.size > 1) for (const q of elV.values()) q.on = true; elVRef(); return; }
  if (elIn(e, elPauseBtn())) { elPause(); return; }
  if (elIn(e, elModeBtn(), 6)) { elVue(!elFix); return; }
  { const S = armSlots(); for (const p of [0, 1, 2]) if (elIn(e, armAt(p), p === armG ? 8 : 10)) { if (wt >= A.go) netPress(p === armG ? 'g' : p === S[0] ? 'f' : 'b'); return; } }
  if (e.clientY >= bandTop) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
}
function elMove(e) { const q = elV.get(e.pointerId); if (q) { q.x = e.clientX; q.y = e.clientY; if (!q.on && hyp(q.x - q.x0, q.y - q.y0) > 10) { q.on = true; elVRef(); } if (elA && elA.end) elVMove(); return; } const t = touches.get(e.pointerId); if (t) { t.x = e.clientX; t.y = e.clientY; } }
function elUp(e) {
  touches.delete(e.pointerId); const q = elV.get(e.pointerId), A = elA; if (!q) return; elV.delete(e.pointerId); if (!A || !A.end) return; elVRef();
  if (e.type !== 'pointerup' || q.on || performance.now() - q.t > 500 || A.tShow === undefined || performance.now() < A.tShow + 300) return;
  const k = A.hide ? -1 : endBtns().findIndex(b => inBox(e, b)); if (k === 0) elReplay(); else if (k === 1) netQuit(); else A.hide = !A.hide;
}
function elKey(e, k) { // clavier : flèches (poussée), espace (laser), B (boule), G (Gamma)
  if (k === 'escape') { netQuit(); return; } if (elA && elA.end) { if (k === 'r' || k === 'enter') elReplay(); return; } if (k === ' ' || k === 'enter') { e.preventDefault(); if (elA && wt >= elA.go && !e.repeat) netPress('f'); return; } if (k === 'g') { if (elA && wt >= elA.go && !e.repeat) netPress('g'); return; } if (k === 'b') { if (elA && wt >= elA.go && !e.repeat) netPress('b'); return; } if (KEY_DIR[k]) { e.preventDefault(); keys.add(k); }
}
function elPause() {
  touches.clear(); keys.clear(); const mc = modeColors(), a = mc.lv.rgb, b = mc.inf.rgb;
  modal((box, close) => {
    box.style.cssText += `;width:min(100%,330px);padding:18px 16px 16px;gap:14px;background:linear-gradient(150deg,rgba(${a},.24),rgba(12,14,22,.97) 45%,rgba(12,14,22,.97) 60%,rgba(${b},.24));border:1px solid rgba(${b},.45)`;
    const st = 'flex:1;min-height:44px;font-size:14px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18)';
    const hand = el('div', { style: 'display:flex;gap:8px' }), paint = () => { [...hand.children].forEach((b, i) => { const on = elLeft === !!i; b.style.borderColor = on ? '#87cefa' : 'rgba(255,255,255,.18)'; b.style.background = on ? 'rgba(135,206,250,.18)' : 'rgba(255,255,255,.06)'; }); };
    for (const [t, q, v] of [['Droitier', 'Gamma à gauche', false], ['Gaucher', 'Gamma à droite', true]]) hand.append(el('button', { style: st + ';line-height:1.25;padding:8px 6px', onclick: () => { elLeft = v; try { localStorage.setItem('orbite-elite-gaucher', v ? '1' : '0'); } catch (e) {} paint(); } }, el('div', { style: 'font-weight:800' }, t), el('div', { style: 'font-size:11.5px;opacity:.65' }, q))); paint();
    const vue = el('div', { style: 'display:flex;gap:8px' }), pvue = () => [...vue.children].forEach((b, i) => { const on = elRot === !!i; b.style.borderColor = on ? '#87cefa' : 'rgba(255,255,255,.18)'; b.style.background = on ? 'rgba(135,206,250,.18)' : 'rgba(255,255,255,.06)'; });
    for (const [t, q, v] of [['Carte fixe', 'Le vaisseau tourne', false], ['Vaisseau vers le haut', 'La carte tourne', true]]) vue.append(el('button', { style: st + ';line-height:1.25;padding:8px 6px', onclick: () => { elVue(v); pvue(); } }, el('div', { style: 'font-weight:800' }, t), el('div', { style: 'font-size:11.5px;opacity:.65' }, q))); pvue();
    box.append(el('div', { style: 'display:flex;align-items:center;justify-content:space-between' }, el('div', { style: 'font-size:16px;font-weight:800' }, 'Élite'), el('div', { style: 'font-size:11px;font-weight:800;letter-spacing:3px;color:rgba(255,255,255,.55)' }, 'PAUSE')),
      el('button', { class: 'pri', style: `min-height:52px;font-size:17px;font-weight:800;border:0;color:#000;border-radius:16px;background:linear-gradient(100deg,rgb(${a}),rgb(${b}))`, onclick: close }, '▶  Reprendre'), hand, vue,
      el('div', { style: 'display:flex;gap:8px' }, net ? null : el('button', { style: st, onclick: () => { close(); elStart(); } }, '↻  Recommencer'), el('button', { style: st, onclick: () => { close(); netQuit(); } }, '⌂  Accueil')));
  });
}

function gammaFlame(fx, fy, fr, C, fl) { // la flamme à trois langues du bouton Gamma (même dessin que dans les autres modes)
  [1, 0.7, 0.4].forEach((k, i) => { const h = fr * 1.55 * k * fl, w = fr * 0.8 * k; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.bezierCurveTo(fx - w * 1.1, fy - h * 0.05, fx - w * 1.05, fy - h * 0.55, fx - w * 0.45, fy - h * 0.72); ctx.quadraticCurveTo(fx - w * 0.35, fy - h * 0.45, fx - w * 0.1, fy - h * 0.5); ctx.quadraticCurveTo(fx - w * 0.2, fy - h * 0.85, fx, fy - h);
    ctx.quadraticCurveTo(fx + w * 0.3, fy - h * 0.7, fx + w * 0.2, fy - h * 0.5); ctx.quadraticCurveTo(fx + w * 0.45, fy - h * 0.55, fx + w * 0.55, fy - h * 0.78); ctx.bezierCurveTo(fx + w * 1.1, fy - h * 0.5, fx + w * 1.05, fy - h * 0.05, fx, fy); ctx.fillStyle = C[i]; ctx.fill(); });
}

// ----- vue et affichage -----
function elCam() { // la vue suit le croiseur, au milieu de l'écran de jeu ; le fond glisse à peine (profondeur)
  const V = elA && elA.end && elA.v; // (vue libre, une fois la partie finie)
  scale = baseScale * (V ? V.z : 1); if (!elA || !elA.me) return; const c = elA.me.c, x = V ? V.x : Math.max(0, Math.min(EL_W, c.x)), y = V ? V.y : Math.max(0, Math.min(EL_H, c.y)); if (!elRot) elA.rot = 0; else if (!V && !c.dead) elA.rot = elWrap(-c.a - Math.PI / 2); elVA = elA.rot; elVCo = Math.cos(elVA); elVSi = Math.sin(elVA);
  if (elA.cam && (V || !c.dead)) { const dx = (x - elA.cam.x) * scale * 0.12, dy = (y - elA.cam.y) * scale * 0.12; if (dx || dy) for (const s of bgStars) { s.x = ((s.x - dx) % W + W) % W; s.y = ((s.y - dy) % H + H) % H; } }
  if (!elA.cam || V || !c.dead) elA.cam = { x, y }; ox = W / 2 - elA.cam.x * scale; oy = elCy() - elA.cam.y * scale;
}
function elBall(s, now) { // charge du tir : une boule de lumière, à la couleur du laser, grossit pendant deux secondes là d'où il va partir ; au tir, elle disparaît (ou se décroche)
  const c = s.c, k = Math.min(1, (wt - s.ch) / EL_CHARGE), r = (4 + 24 * k * k * (3 - 2 * k)) * (0.94 + 0.06 * Math.sin(now / 38)), hx = Math.cos(c.a), hy = Math.sin(c.a), x = c.x + hx * (c.len / 2 + r * 0.7), y = c.y + hy * (c.len / 2 + r * 0.7);
  elBallAt(x, y, r, c.las, k, now, s.md ? k : 0); if (!elOn(x, y, 120)) return; ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgb(${c.las})`; for (let i = 0; i < 14; i++) { const t = (now / 520 + i * 0.6180) % 1, a = i * 2.4 + Math.floor(now / 520 + i * 0.6180) * 1.7, d = r + (1 - t) * (26 + 44 * k), z = 1.6 / scale; ctx.globalAlpha = t * 0.9; ctx.fillRect(x + Math.cos(a) * d - z / 2, y + Math.sin(a) * d - z / 2, z, z); } // des grains de lumière qu'elle aspire
  ctx.restore();
}
// il est détruit pendant la charge : la boule cesse de grossir et reste au bout de l'épave, qu'elle suit même si elle se casse encore. S'il n'en
// reste rien à cet endroit, elle s'en va, seule, sur son élan. C'est une boule comme les autres (infSaws, q.orb) : elle ouvre tout ce qu'elle
// touche, sur sa largeur, et ce qui arrête une boule lancée l'arrête aussi ; seuls sa taille, sa course et l'épave qui la porte changent
function elOrbNew(s) {
  if (s.md > 1) { s.rl[s.md] = wt + elRld(s.md); s.ch = null; return; } // (les autres armes : la charge est perdue)
  const c = s.c, k = Math.min(1, (wt - s.ch) / EL_CHARGE), r = 4 + 24 * k * k * (3 - 2 * k), d = c.len / 2 + r * 0.7; s.ch = null; if (!elA || netGuest()) return; // (en ligne, l'hôte s'en occupe)
  const cs = c.len / c.gw, csy = c.wd / c.gh; let m = 1e9; for (const [i, j] of c.cells || []) m = Math.min(m, hyp((i + 0.5 - c.gw) * cs, (j + 0.5 - c.gh / 2) * csy)); // (où finit la coque devant : certains croiseurs ont le nez creux)
  const q = sawNew(c, s); Object.assign(q, { orb: s.md === 1 ? 2 : 1, r, r0: r, x: c.x + Math.cos(c.a) * d, y: c.y + Math.sin(c.a) * d, vx: c.dvx, vy: c.dvy, v: hyp(c.dvx, c.dvy), gx: c.gw, gy: c.gh / 2, cs, csy, m: (m < 1e9 ? m : 0) + c.len * 0.1, w: null, had: false }); q.px = q.x; q.py = q.y;
}
const elOrbAt = (q, w) => { const lx = q.gx * w.cs + q.r * 0.7 - w.ox, ly = q.gy * w.csy - w.oy, a = Math.cos(w.ang), b = Math.sin(w.ang); return [w.x + lx * a - ly * b, w.y + lx * b + ly * a]; };
function elOrbFind(q) { // le morceau qui porte le nez
  let best = null, bd = q.m; for (const w of wrecks) { if (w.dead || w.cru !== q.cid || !w.g) continue; let d = 1e9; for (const [i, j] of w.g) { const u = (i + 0.5 - q.gx) * q.cs, v = (j + 0.5 - q.gy) * q.csy, e = u * u + v * v; if (e < d) d = e; } d = Math.sqrt(d); if (d >= bd) continue; if (q.had) { const [x, y] = elOrbAt(q, w); if (hyp(x - q.x, y - q.y) > 40) continue; } bd = d; best = w; }
  return best;
}
function elOrbMove(q) { // un pas ; vrai si elle continue
  q.px = q.x; q.py = q.y; if (q.w && (q.w.dead || (q.n % 30 === 0 && !wrecks.includes(q.w)))) q.w = null; if (!q.w && (q.n < 40 || q.n % 6 === 0 || q.on)) q.w = elOrbFind(q);
  if (q.w) { const [x, y] = elOrbAt(q, q.w); if (q.on) { q.vx = (x - q.x) / DT; q.vy = (y - q.y) / DT; const v = hyp(q.vx, q.vy); if (v > 120) { q.vx *= 120 / v; q.vy *= 120 / v; } } q.x = x; q.y = y; q.had = true; } else { q.x += q.vx * DT; q.y += q.vy * DT; q.d += q.v * DT; } q.on = !!q.w;
  q.v = hyp(q.vx, q.vy); if (q.v > 1) { q.hx = q.vx / q.v; q.hy = q.vy / q.v; } return elEdge(q.x, q.y) > -200;
}
function elBallAt(x, y, r, col, k, now, zap = 0, al = 1) { // zap : de légers éclairs courent autour (tir en boule)
  if (!elOn(x, y, 120)) return; ctx.save(); ctx.globalAlpha = al; ctx.globalCompositeOperation = 'lighter'; const h = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 3.2); h.addColorStop(0, `rgba(${col},${0.35 + 0.3 * k})`); h.addColorStop(0.45, `rgba(${col},${0.12 + 0.1 * k})`); h.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = h; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.95)'); g.addColorStop(0.75, `rgba(${col},.85)`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  if (zap > 0.05) { ctx.lineCap = ctx.lineJoin = 'round'; for (let i = 0; i < 6; i++) { const u = now / 110 + i * 0.37, n = Math.floor(u), f = u - n, H = q => cruHash(i, n, q); if (H(1) > 0.72) continue; // chacun vit un dixième de seconde
      let a = H(2) * Math.PI * 2, d = r * 0.8; const go = (H(3) - 0.5) * 1.5, out = r * (0.5 + 0.75 * H(4)) * zap; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); for (let j = 1; j <= 5; j++) { a += go / 5 + (H(4 + j) - 0.5) * 0.36; d = r * 0.8 + out * j / 5; ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
      ctx.globalAlpha = al * (1 - f) * 0.35; ctx.strokeStyle = `rgb(${col})`; ctx.lineWidth = 3.4 / scale; ctx.stroke(); ctx.globalAlpha = al * (1 - f) * 0.85; ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.9 / scale; ctx.stroke(); } }
  ctx.restore();
}
function elFrame() { elCam(); elTex(); }
function elDrawWorld() { // le bord de l'arène, les visées (le viseur lui-même ne se voit pas)
  const A = elA; if (!A) return; const now = performance.now(), px = 1 / scale;
  { ctx.save(); const mc = modeColors(), g = ctx.createLinearGradient(0, 0, EL_W, EL_H), R = elRo(), box = e => { ctx.beginPath(); if (EL_RO) ctx.arc(EL_W / 2, EL_H / 2, R + e, 0, Math.PI * 2); else ctx.rect(-e, -e, EL_W + 2 * e, EL_H + 2 * e); ctx.stroke(); }; g.addColorStop(0, mc.lv.col); g.addColorStop(1, mc.inf.col); ctx.strokeStyle = g; ctx.lineWidth = 2 * px; ctx.globalAlpha = 0.75; ctx.setLineDash([12 * px, 9 * px]); ctx.lineDashOffset = -now / 60 * px; box(0); ctx.setLineDash([]); ctx.globalAlpha = 0.08; ctx.lineWidth = 80; box(40); ctx.restore(); }
  for (const s of A.ships) { const c = s.c; if (c.dead || !c.in || c.out || s.fk < 0.01 || !elOn(c.x, c.y, 300)) continue; // la flamme d'Infinite, à chaque réacteur
    const e = s.fk * s.fk * (3 - 2 * s.fk), n = c.eng.length || 1, wd = Math.min(c.len * 0.06, c.wd * 0.75 / n) * (0.35 + 0.65 * e);
    for (const [u, q] of c.eng) infFlameDraw((([x, y]) => ({ x, y }))(cruWorld(c, (u - 0.5) * c.len, q * c.wd / 2)), c.a + Math.PI, Math.max(wd * 6.4, c.len * 0.36) * e * (0.88 + 0.2 * Math.random()), wd, [[1, '255,160,30', 0.55 * (0.5 + 0.5 * e)], [0.72, '255,215,110', 0.75], [0.42, '255,252,238', 0.95]]); }
  for (const s of A.ships) { const c = s.c; if (c.dead || !c.in || c.out || s.fb < 0.01 || s.z & 1 || !elOn(c.x, c.y, 300)) continue; // le freinage : une petite flamme rouge à l'avant
    const e = s.fb * s.fb * (3 - 2 * s.fb), P = elFront(c), wd = Math.min(c.len * 0.036, c.wd * 0.3) * (0.35 + 0.65 * e) / Math.sqrt(P.length), L = Math.max(wd * 6, c.len * 0.2 / Math.sqrt(P.length)) * e;
    for (const [x, y] of P) infFlameDraw((([x, y]) => ({ x, y }))(cruWorld(c, x - wd * 0.5, y)), c.a, L * (0.88 + 0.2 * Math.random()), wd, [[1, '255,38,18', 0.65], [0.72, '255,84,48', 0.8], [0.42, '255,206,184', 0.95]]); }
  elGasDraw(now);
  for (const s of A.ships) { const c = s.c; if (!c.dead && s.go > 0.01 && elOn(c.x, c.y, c.len)) { // Gamma : un contour bleu clair décalé autour de la coque ; la grosse flamme bleue en part, à l'opposé de la poussée
    const F = elFieldCv(c, 'gm'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = s.go * (0.5 + 0.35 * s.gk + 0.06 * Math.sin(now / 90)); ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.drawImage(F.cv, -c.len / 2 - F.M, -c.wd / 2 - F.M, F.cv.width / F.K, F.cv.height / F.K); ctx.restore();
    if (s.gk > 0.02) { const e = s.gk * s.gk * (3 - 2 * s.gk), o = elGammaO(s); infFlameDraw(o, s.ga, c.len * (0.45 + 0.3 * (s.gv ? s.gv.p : 1)) * e * (0.88 + 0.2 * Math.random()), c.len * 0.11 * (0.4 + 0.6 * e), [[1, '47,125,255', 0.55], [0.72, '90,200,255', 0.75], [0.42, '230,247,255', 0.95]]); } } }
  for (const s of A.ships) { const c = s.c; if (c.dead || !c.in) continue; if (s.ch !== null) { if (s.md < 2) elBall(s, now); continue; } if (!s.aim || !s.path) continue; /* (visible tant que le radar est actif) */ const hot = s.hit !== null; // les visées : le laser en pointillé, à sa couleur, plus vif quand il a trouvé quelque chose
    ctx.save(); ctx.globalAlpha = hot ? 0.95 : 0.5; ctx.strokeStyle = `rgb(${c.las})`; ctx.lineWidth = px; ctx.setLineDash([7 * px, 6 * px]); ctx.beginPath(); lasTrace(s.path); ctx.stroke(); ctx.restore(); }
  armDraw(now); elArcs(now);
  elShieldDraw(now);
}
function elShieldDraw(now) { // seulement quand un tir est arrêté : autour de l'impact, le champ de force épouse la coque, puis s'éteint
  for (const s of elA.ships) if (s.sh) elShieldOne(s, now);
}
function elShieldOne(s, now) {
  const c = s.c, h = s.sh, e = (now - h.t) / 1150; if (e >= 1 || c.dead) { s.sh = null; return; } if (!elOn(c.x, c.y, c.len)) return;
  const F = elFieldCv(c), w = F.cv.width, hh = F.cv.height, x = (h.lx + c.len / 2 + F.M) * F.K, y = (h.ly + c.wd / 2 + F.M) * F.K, R = (55 + 85 * Math.min(1, e * 5)) * F.K, al = Math.min(1, e * 14) * (e > 0.6 ? (1 - e) / 0.4 : 1);
  if (elFT.width !== w || elFT.height !== hh) { elFT.width = w; elFT.height = hh; } const g = elFT.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(F.cv, 0, 0); g.globalCompositeOperation = 'destination-in'; const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(0.45, 'rgba(0,0,0,.85)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, hh);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al * (0.88 + 0.12 * Math.sin(now / 45)); ctx.translate(c.x, c.y); ctx.rotate(c.a);
  if (h.up && now - h.t < 250) { const E = EL_SHD * (1 - (1 - (now - h.t) / 250) ** 2); ctx.scale((c.len + 2 * E) / (c.len + 2 * EL_SHD), (c.wd + 2 * E) / (c.wd + 2 * EL_SHD)); } // (il se gonfle depuis la coque)
  ctx.drawImage(elFT, -c.len / 2 - F.M, -c.wd / 2 - F.M, w / F.K, hh / F.K); ctx.restore();
}
function elSilhouette(c) { // le croiseur, tout en blanc (cercle des commandes, forme du champ de force)
  if (c.sil) return c.sil; const o = document.createElement('canvas'); o.width = c.gw * 2; o.height = c.gh * 2; const g = o.getContext('2d'); g.fillStyle = '#fff'; for (const [i, j] of c.cells) g.fillRect(i * 2, j * 2, 2, 2); return (c.sil = o);
}
// ombrage de la coque selon les étoiles, sans à-coup : la lumière est la somme de toutes les étoiles (chacune selon sa distance), elle change en
// douceur, et l'image dessinée est toujours un mélange des deux angles préparés les plus proches (1/96 de tour)
const EL_LA = 2 * Math.PI / 96; let elShT = 0, elShN = 0;
function elShade(g, o, cv, x0, y0, w, h, ox, oy, ang, pw, home = false) { // home : scène de l'accueil (vue de loin : une étoile hors de l'écran éclaire encore ; sans étoile, faible lueur)
  const now = performance.now(), m = g.getTransform(), px = Math.hypot(pw * m.a, pw * m.b); if (px < 10 || !cv.width) { g.drawImage(cv, x0, y0, w, h); return; }
  const am = home ? 3 : INF_AMB; let X = -0.6 * am, Y = -0.8 * am, T = am, lit = 0; for (const S of B) { if (!shines(S)) continue; const dx = S.x - ox, dy = S.y - oy, d = hyp(dx, dy) || 1, q = home ? S.r * Math.sqrt(liveLum(S.i)) / (1 + (d / 2200) ** 2) : infLightW(S, ox, oy); X += dx / d * q; Y += dy / d * q; T += q; lit += q; } X /= T; Y /= T;
  let l = o.lum; if (!l || now - l.t > 600) l = o.lum = { x: X, y: Y, t: now }; else { const k = 1 - Math.exp(-(now - l.t) / 700); l.x += (X - l.x) * k; l.y += (Y - l.y) * k; l.t = now; }
  const sc = px >= cv.width * 0.6 || cv.width < 96 ? 1 : px >= cv.width * 0.3 ? 0.5 : 0.25, u = ((Math.atan2(l.y, l.x) - ang) / EL_LA % 96 + 96) % 96, i0 = Math.floor(u) % 96, f = u - Math.floor(u), k = Math.min(1, hyp(l.x, l.y) / 0.45), a0 = g.globalAlpha;
  if (now !== elShT) { elShT = now; elShN = 0; } const P = o.lumP || (o.lumP = []); if (!P.length && ++elShN > 16) { g.drawImage(cv, x0, y0, w, h); return; }
  const get = i => { let q = P.find(p => p.i === i && p.s === cv && p.sc === sc); if (q) return q; q = P.length < 2 ? (P.push({ cv: document.createElement('canvas') }), P[P.length - 1]) : P.find(p => p.s !== cv || p.sc !== sc || (p.i !== i0 && p.i !== (i0 + 1) % 96)) || P[0]; q.i = i; q.s = cv; q.sc = sc; elShadeCv(q.cv, cv, sc, i * EL_LA, x0, y0, w, h); return q; };
  const A = get(i0); g.drawImage(A.cv, x0, y0, w, h); if (f > 0.02) { const Z = get((i0 + 1) % 96); g.globalAlpha = a0 * f; g.drawImage(Z.cv, x0, y0, w, h); }
  if (k < 0.98) { g.globalAlpha = a0 * (1 - k) * 0.7; g.drawImage(cv, x0, y0, w, h); } g.globalAlpha = a0; // (entre deux étoiles opposées : éclairé des deux côtés)
  if (home) { const n = Math.max(0, 1 - lit / 25); l.n = l.n === undefined ? n : l.n + (n - l.n) * 0.03; if (l.n > 0.02) { let q = o.lumN; if (!q || o.lumNs !== cv) { q = o.lumN = q || document.createElement('canvas'); o.lumNs = cv; q.width = cv.width; q.height = cv.height; const z = q.getContext('2d'); z.drawImage(cv, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = 'rgb(4,6,10)'; z.fillRect(0, 0, q.width, q.height); } g.globalAlpha = a0 * l.n * 0.45; g.drawImage(q, x0, y0, w, h); g.globalAlpha = a0; } }
}
function elShadeCv(d, cv, sc, a, x0, y0, w, h) { // la coque éclairée du côté a, l'autre moitié dans la pénombre
  const W2 = Math.max(1, Math.round(cv.width * sc)), H2 = Math.max(1, Math.round(cv.height * sc)); if (d.width !== W2 || d.height !== H2) { d.width = W2; d.height = H2; } const k = d.getContext('2d'), ex = w / W2, ey = h / H2;
  k.globalCompositeOperation = 'copy'; k.imageSmoothingQuality = 'high'; k.drawImage(cv, 0, 0, W2, H2); k.globalCompositeOperation = 'source-atop';
  const bw = Math.max(w, h) * 0.07 * 1.3, ux = Math.cos(a), uy = Math.sin(a); k.setTransform(1 / ex, 0, 0, 1 / ey, -x0 / ex, -y0 / ey); const q = k.createLinearGradient(ux * bw, uy * bw, -ux * bw, -uy * bw); q.addColorStop(0, 'rgba(4,6,10,0)'); q.addColorStop(0.5, 'rgba(4,6,10,0.36)'); q.addColorStop(1, 'rgba(4,6,10,0.68)'); k.fillStyle = q; k.fillRect(x0, y0, w, h); k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = 'source-over';
}
const EL_ENDT = 2.6;
function elHud() {
  const A = elA; if (!A) return; const now = performance.now(), s = A.me, c = s.c, mc = modeColors(), hy = safeTop + 28;
  const txt = (t, x, y, f, col = '#fff', al = 'center') => { ctx.font = f; ctx.textAlign = al; ctx.textBaseline = 'middle'; ctx.fillStyle = col; ctx.fillText(t, x, y); };
  ctx.save();
  const hud = A.end ? Math.max(0, 1 - (now - A.end.t) / 600) : Math.min(1, Math.max(0, (wt - 1.4) / 0.5));
  // score, et adversaires restants
  ctx.globalAlpha = A.end ? 1 : hud; txt(infFmt(A.score), W / 2, hy, `800 26px ${FONT}`); const foes = A.ships.filter(o => !o.me && !o.c.dead).length;
  if (!A.end) txt(`${A.tr ? 'Entraînement · ' : ''}${foes} adversaire${foes > 1 ? 's' : ''}`, W / 2, hy + 22, `600 12px ${FONT}`, 'rgba(255,255,255,.65)');
  A.pops = A.pops.filter(p => now - p.t < 1900); A.pops.forEach((p, i) => { const e = (now - p.t) / 1900; ctx.globalAlpha = Math.min(1, (1 - e) * 3); txt(`+${infFmt(p.n)}  ${p.txt}`, W / 2, hy + 46 + i * 18, `700 13px ${FONT}`, '#ffd60a'); });
  netHud(txt, now, hy); elSayDraw(txt, now, hy);
  if (hud > 0) {
    ctx.globalAlpha = hud;
    { // cercle de commande : le croiseur vu de dessus, en blanc, tourné comme lui
      const lk = !A.end && !c.dead && elLock(s); if (lk) ctx.globalAlpha = hud * 0.35; // (commandes bloquées pendant la charge et le tir : cercle grisé, plus de jets ni de doigt)
      const J = lk || c.dead || wt < A.go ? [] : touches.size ? ctrlJets() : keys.size ? (s.J || []).map(v => ctrlUp() ? toShip(v, -1) : elVA ? elTurn(v, elVA) : v) : [], up = ctrlUp(), R = ctrl.r, ha = up ? -Math.PI / 2 : c.a + elVA, Z = c.dead ? 0 : s.z; if (Z) for (let i = J.length - 1; i >= 0; i--) if (elOff(s, J[i].x, J[i].y, ha)) J.splice(i, 1); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([2, 6]); if (s.gmOn) { ctx.strokeStyle = '#87cefa'; ctx.lineWidth = 2.5; ctx.setLineDash([]); } // commandes Gamma : contour bleu ciel
      if (ctrlFix()) { const aw = R * 0.5, a0 = R * 0.3; for (const [ux, uy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { ctx.beginPath(); ctx.roundRect(ux ? ctrl.x + ux * (ux > 0 ? a0 : R) : ctrl.x - aw / 2, uy ? ctrl.y + uy * (uy > 0 ? a0 : R) : ctrl.y - aw / 2, ux ? R - a0 : aw, uy ? R - a0 : aw, 10); ctx.fillStyle = J.some(v => Math.round(-v.x) === ux && Math.round(-v.y) === uy) ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.35)'; const ko = Z && elOff(s, -ux, -uy, ha); if (ko) { ctx.save(); ctx.fillStyle = EL_KO[0]; ctx.strokeStyle = EL_KO[1]; } ctx.fill(); ctx.stroke(); if (ko) ctx.restore(); } }
      else { if (Z) for (const [b, a0, a1] of [[1, -0.6, 0.6], [2, Math.PI - EL_REAR, Math.PI + EL_REAR], [4, EL_REAR - Math.PI, -0.6], [8, 0.6, Math.PI - EL_REAR]]) if (Z & b) { ctx.save(); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(ctrl.x, ctrl.y, R, ha + a0 + 0.03, ha + a1 - 0.03); ctx.arc(ctrl.x, ctrl.y, R * 0.55, ha + a1 - 0.05, ha + a0 + 0.05, true); ctx.closePath(); ctx.fillStyle = EL_KO[0]; ctx.strokeStyle = EL_KO[1]; ctx.fill(); ctx.stroke(); ctx.restore(); } /* les zones perdues suivent le vaisseau */ ctx.beginPath(); ctx.arc(ctrl.x, ctrl.y, R, 0, Math.PI * 2); ctx.stroke(); } ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; for (const v of J) for (let i = -1; i <= 1; i++) { const a = Math.atan2(-v.y, -v.x) + i * 0.14, d0 = R * 0.5, l = R * 0.22 * (0.6 + v.p * 1.6) * (0.8 + Math.random() * 0.3); ctx.beginPath(); ctx.moveTo(ctrl.x + Math.cos(a) * d0, ctrl.y + Math.sin(a) * d0); ctx.lineTo(ctrl.x + Math.cos(a) * (d0 + l), ctrl.y + Math.sin(a) * (d0 + l)); ctx.stroke(); } // les jets, du côté du doigt
      if (!c.dead) { const im = elZoneSil(c), kS = ctrlFix() ? 0.56 : 0.95 /* (entre les quatre boutons) */, w = ctrl.r * kS, h = w * c.wd / c.len, f = Math.min(1, ctrl.r * kS / h); ctx.save(); ctx.translate(ctrl.x, ctrl.y); ctx.rotate(up ? -Math.PI / 2 : c.a + elVA); ctx.imageSmoothingEnabled = true; ctx.drawImage(im, -w * f / 2, -h * f / 2, w * f, h * f); ctx.restore(); }
      if (!lk) for (const p of touches.values()) { ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(p.x, p.y, 18, 0, Math.PI * 2); ctx.stroke(); } ctx.globalAlpha = hud; }
    { // jauge 4D (comme en Infinite) : pleine, elle protège d'un tir
      const f = A.g4d, full = s.g4 >= 1 && f > 0.99, gb = { x: elLeft ? 14 : W - 26, y: bandTop - 150, w: 12, h: 120 }, ih = gb.h - 4;
      if (full) { ctx.save(); ctx.shadowColor = '#b48cff'; ctx.shadowBlur = 12; ctx.strokeStyle = `rgba(190,150,255,${0.35 + 0.25 * Math.sin(now / 300)})`; ctx.lineWidth = 2; ctx.strokeRect(gb.x - 1, gb.y - 1, gb.w + 2, gb.h + 2); ctx.restore(); }
      ctx.fillStyle = full ? `rgba(205,175,255,${0.85 + 0.15 * Math.sin(now / 150)})` : 'rgba(188,155,250,.95)'; ctx.fillRect(gb.x + 2, gb.y + 2 + ih * (1 - f), gb.w - 4, ih * f); ctx.strokeStyle = '#c9a8ff'; ctx.lineWidth = 1.5; ctx.strokeRect(gb.x, gb.y, gb.w, gb.h);
      ctx.textBaseline = 'top'; ctx.font = `600 11px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#e6d8ff'; ctx.fillText('4D', gb.x + gb.w / 2, gb.y + gb.h + 6); }
    { // jauge Gamma, du côté de son bouton ; elle se remplit près des étoiles
      const gg = { x: elLeft ? W - 26 : 14, y: bandTop - 150, w: 12, h: 120 }, ih = gg.h - 4; ctx.fillStyle = `rgba(135,206,250,${s.gmU ? 0.75 + 0.25 * Math.sin(now / 90) : 1})`; ctx.fillRect(gg.x + 2, gg.y + 2 + ih * (1 - s.gm), gg.w - 4, ih * s.gm); ctx.strokeStyle = '#9fdcff'; ctx.lineWidth = 1.5; ctx.strokeRect(gg.x, gg.y, gg.w, gg.h);
      ctx.textBaseline = 'top'; ctx.font = `600 11px ${FONT}`; ctx.textAlign = elLeft ? 'right' : 'left'; ctx.fillStyle = '#d6f0ff'; ctx.fillText('Gamma', elLeft ? W - 10 : 10, gg.y + gg.h + 6); }
    { // bouton Gamma : grisé tant que la jauge est vide
      const b = elGammaBtn(), ok = s.gm > 0.02 && (A.end || c.dead || !elLock(s)); ctx.save(); if (!ok) ctx.globalAlpha = hud * 0.35; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fillStyle = s.gmOn ? 'rgba(135,206,250,0.35)' : 'rgba(0,0,0,0.5)'; ctx.fill(); ctx.strokeStyle = ok ? '#87cefa' : '#fff'; ctx.lineWidth = 2; ctx.stroke(); gammaFlame(b.x, b.y + b.r * 0.5, b.r * 0.6, ok ? ['#2f7dff', '#5ac8ff', '#e6f7ff'] : ['#8a8f98', '#b9bec6', '#eef0f3'], ok ? 1 + 0.07 * Math.sin(now / 70) : 1); ctx.restore(); }
    if (!A.end && !c.dead) { const pq = A.pr.find(q => q.t === 5 && !q.end && q.h === s), m = armTied(s) ? 'Câble aspiré : Gamma le rompt' : pq ? `Paralysé : ${Math.max(1, Math.ceil(ARM_HL - wt + pq.tL))} s` : s.gmU ? 'Poussée Gamma active' : s.gmOn ? 'Commandes Gamma' : wt - s.gmT < 2.2 && wt > s.gmT && s.gm > 0.02 ? 'Gamma prêt' : ''; if (m) { banner(m, 'gamma', hud); drawBanners(bandTop - 62); } } // les mêmes messages que dans les niveaux
    { // bascule boussole / fixe (même dessin que dans les niveaux)
      const { x, y, r } = elModeBtn(), a = c.a + elVA, u = Math.cos(a), v = Math.sin(a); ctx.strokeStyle = ctx.fillStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
      if (elFix) { shipPath(ctx, x, y + 3, -Math.PI / 2, 8); ctx.fill(); txt('N', x, y - 10, `700 9px ${FONT}`); }
      else for (const k of [1, -1]) { ctx.save(); if (k < 0) ctx.globalAlpha *= 0.4; ctx.beginPath(); ctx.moveTo(x + k * u * 12, y + k * v * 12); ctx.lineTo(x - v * 4, y + u * 4); ctx.lineTo(x + v * 4, y - u * 4); ctx.closePath(); ctx.fill(); ctx.restore(); }
      txt(elFix ? 'Fixe' : 'Boussole', x + (elLeft ? 23 : -23), y, `600 10px ${FONT}`, '#fff', elLeft ? 'left' : 'right'); }
    { const b = elPauseBtn(); ctx.strokeStyle = ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke(); ctx.fillRect(b.x - 5.5, b.y - 7, 4, 14); ctx.fillRect(b.x + 1.5, b.y - 7, 4, 14); }
    // (zone avant perdue : elles s'éteignent ; les mines, elles, avec l'arrière)
    // un bouton par arme. Un appui : la visée (un balayage tourne derrière le dessin) ; un second : la charge (un cercle tourne autour). Après le tir, chacun se recharge de son côté
    for (const md of s.arm) { const b = armAt(armSlots()[s.arm.indexOf(md)]), col = c.las, mine = s.md === md, ch = mine && s.ch !== null, aim = mine && s.aim, on = ch || (aim && s.hit !== null), ko = !c.dead && s.z & (md === 4 ? 2 : 1), cd = ko ? 0 : s.rl[md] - wt, off = !A.end && !c.dead && !ch && (elLock(s) || armHeld(s)) && !ko; ctx.save(); if (cd > 0 || off) ctx.globalAlpha = hud * 0.35;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fillStyle = on ? `rgba(${col},${0.3 + 0.12 * Math.sin(now / 90)})` : 'rgba(0,0,0,0.5)'; ctx.fill(); ctx.strokeStyle = ch ? `rgba(${col},0.3)` : aim ? `rgb(${col})` : 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.stroke(); ctx.lineCap = ctx.lineJoin = 'round';
      if (aim) { const a = now / 160; ctx.fillStyle = `rgba(${col},0.35)`; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.arc(b.x, b.y, b.r - 2, a - 0.9, a); ctx.closePath(); ctx.fill(); ctx.strokeStyle = `rgb(${col})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + Math.cos(a) * (b.r - 2), b.y + Math.sin(a) * (b.r - 2)); ctx.stroke(); }
      armIcon(md, b.x, b.y, b.r, col);
      if (ko) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 1, 0, Math.PI * 2); ctx.fillStyle = EL_KO[0]; ctx.fill(); ctx.strokeStyle = EL_KO[1]; ctx.lineWidth = 2; ctx.stroke(); }
      if (cd > 0) { ctx.globalAlpha = hud; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, cd / elRld(md))); ctx.stroke(); } // après un tir : grisé, et le cercle se vide jusqu'au prochain
      if (ch) { const k = Math.min(1, (wt - s.ch) / elCh(s)), a0 = -Math.PI / 2 + k * Math.PI * 4; ctx.strokeStyle = `rgb(${col})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 1, a0, a0 + Math.PI * 2 * Math.max(0.06, k)); ctx.stroke(); }
      ctx.restore(); }
    if (A.sd && !A.end) {
      const e = wt - A.sdT; if (e < 2.6) { ctx.globalAlpha = Math.min(1, e * 4, (2.6 - e) * 2); txt('Duel au sommet', W / 2, H * 0.3, `800 34px ${FONT}`, '#ff5a4a'); } }
  }
  // duel au sommet : une petite flèche au bord de l'écran vers l'adversaire hors de la vue, à la couleur de son laser (jamais dans une arène de duel : il faut le trouver)
  if (A.sd && elAr.n !== 2) for (const o of A.ships) { if (o.me || o.c.dead || elOn(o.c.x, o.c.y, 60)) continue; const nr = 1; const cx = W / 2, yb = bandTop - 44, cy = elCy(), [sX, sY] = elScr(o.c.x, o.c.y), dx = sX - cx, dy = sY - cy, f = Math.min((W / 2 - 16) / (Math.abs(dx) || 1), (dy > 0 ? yb - cy - 12 : cy - safeTop - 72) / (Math.abs(dy) || 1), 1);
    ctx.save(); ctx.globalAlpha = (A.end ? 0.85 : hud * 0.85) * nr; ctx.translate(cx + dx * f, cy + dy * f); ctx.rotate(Math.atan2(dy, dx)); ctx.fillStyle = `rgb(${o.c.las})`; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -6); ctx.lineTo(-2, 0); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill(); ctx.restore();
    if (o.net && o.nom) { ctx.save(); ctx.globalAlpha = (A.end ? 0.85 : hud * 0.85) * nr; ctx.font = `700 11px ${FONT}`; const m = ctx.measureText(o.nom).width / 2 + 5; txt(o.nom, Math.max(m, Math.min(W - m, cx + dx * f)), cy + dy * f + 16, `700 11px ${FONT}`, `rgb(${o.c.las})`); ctx.restore(); } } // en ligne : le pseudo de l'autre joueur sous sa flèche
  if (!A.end && wt < A.go + 1.2) { ctx.globalAlpha = Math.min(1, Math.max(0, (wt - 1.4) / 0.5), (A.go + 1.2 - wt) * 2); txt(elAr.nom, W / 2, hy + 150, `800 22px ${FONT}`); ctx.font = `600 12.5px ${FONT}`; const Z = [], w = W - 70; for (const q of elAr.txt.split(' ')) { const l = Z.length ? Z[Z.length - 1] + ' ' + q : q; if (Z.length && ctx.measureText(l).width <= w) Z[Z.length - 1] = l; else Z.push(q); } Z.forEach((l, i) => txt(l, W / 2, hy + 173 + i * 17, `600 12.5px ${FONT}`, 'rgba(255,255,255,.75)')); } // le nom de l'arène
  if (!A.end) { const T = [[A.go - 2.4, '3'], [A.go - 1.6, '2'], [A.go - 0.8, '1'], [A.go, 'Engagement']]; for (let i = 0; i < 4; i++) { const e = (wt - T[i][0]) / (i < 3 ? 0.8 : 1.3); if (e < 0 || e >= 1) continue; ctx.globalAlpha = Math.min(1, (1 - e) * 2.2); const z = 1.35 - 0.35 * Math.min(1, e * 5); ctx.save(); ctx.translate(W / 2, hy + 86); ctx.scale(z, z); txt(T[i][1], 0, 0, `800 ${i < 3 ? 84 : 44}px ${FONT}`); ctx.restore(); } }
  else { const a = elEndA(now); if (a > 0) { const last = A.tr ? [] : elLast; ctx.globalAlpha = a; const [b1, b2] = endBtns(), rh = 25, ly = b1.y - 22 - rh * last.length, rows = elOrder(), won = A.end.won, fh = Math.max(14, Math.min(21, (ly - 40 - safeTop - (won && !A.tr ? 130 : 152)) / rows.length)), fy = ly - 34 - fh * rows.length, ty = fy - (won && !A.tr ? 78 : 100), top = ty - 90, g = ctx.createLinearGradient(0, top, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.25, 'rgba(0,0,0,0.62)'); g.addColorStop(1, 'rgba(0,0,0,0.88)'); ctx.fillStyle = g; ctx.fillRect(0, top, W, H);
      A.pty = ty; txt(A.end.won ? 'Arène remportée !' : 'Croiseur détruit', W / 2, ty, `800 24px ${FONT}`); txt(`${infFmt(A.score)} pts`, W / 2, ty + 32, `800 22px ${FONT}`, '#ffd60a'); if (!won || A.tr) txt(A.tr ? 'Entraînement : rien n’est compté' : A.rec ? 'Nouveau score max !' : `Score max ${infFmt(elBest)}`, W / 2, ty + 57, `600 13px ${FONT}`, A.rec ? '#30d158' : 'rgba(255,255,255,.7)');
      { if (A.finT) ctx.globalAlpha = a * Math.min(1, (now - A.finT) / EL_FADE); txt(A.finS ? 'Classement' : 'Classement provisoire · bataille en cours', W / 2, fy - 13, `700 11.5px ${FONT}`, 'rgba(255,255,255,.5)'); const w = Math.min(332, W - 30), x0 = W / 2 - w / 2, ar = Math.min(10.5, fh * 0.56); // tous les croiseurs, du dernier debout au premier abattu
        rows.forEach((o, i) => { const y = fy + fh * (i + 0.5), c = o.c, on = !c.dead && !A.finS; if (o.me) { ctx.fillStyle = 'rgba(255,255,255,.13)'; ctx.beginPath(); ctx.roundRect(x0 - 8, y - fh / 2 + 0.5, w + 16, fh - 1, 7); ctx.fill(); }
          txt(on ? '–' : elRank(i + 1), x0 + 4, y, `800 13px ${FONT}`, !i && A.finS ? '#ffd60a' : 'rgba(255,255,255,.85)', 'left'); elMini({ m: c.m, pal: c.pal, sk: c.sk }, x0 + 58, y, 42, fh - 4); txt(o.me ? elNom || 'Toi' : o.nom || CRU_LABEL[c.m], x0 + 88, y, `700 12.5px ${FONT}`, `rgb(${c.las})`, 'left'); armMini(o.arm, x0 + w - 84 - ar * 2.9, y, ar, c.las); txt(on ? 'en jeu' : `${infFmt(o.me ? A.score : o.pts)} pts`, x0 + w - 4, y, `700 12.5px ${FONT}`, on ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.85)', 'right'); }); ctx.globalAlpha = a; }
      if (last.length) txt(last.length > 1 ? `${last.length} dernières batailles` : 'Dernière bataille', W / 2, ly - 16, `700 11.5px ${FONT}`, 'rgba(255,255,255,.5)'); const w = Math.min(290, W - 50), x0 = W / 2 - w / 2; // la plus récente en haut
      last.forEach((q, i) => { const y = ly + rh * (i + 0.5); if (!i) { ctx.fillStyle = 'rgba(255,255,255,.13)'; ctx.beginPath(); ctx.roundRect(x0 - 8, y - rh / 2 + 1, w + 16, rh - 2, 8); ctx.fill(); } const col = i ? 'rgba(255,255,255,.72)' : '#fff'; txt(elRank(q.r), x0 + 4, y, `800 14px ${FONT}`, q.r === 1 ? '#ffd60a' : col, 'left'); elMini(q, x0 + 82, y, 46, 19); if (Array.isArray(q.a)) armMini(armPair(q.a), W / 2 + 4, y, 11, typeof q.l === 'string' && /^[\d,]+$/.test(q.l) ? q.l : '255,255,255'); txt(`${infFmt(q.s)} pts`, x0 + w - 4, y, `700 13.5px ${FONT}`, col, 'right'); });
      button(b1, netReplayTxt() || 'Rejouer', true, elMix(b1, [255, 255, 255], mc.lv.rgb.split(',').map(Number), mc.inf.rgb.split(',').map(Number), 1)); button(b2, 'Accueil', false); } }
  ctx.restore(); ctx.globalAlpha = 1;
  const f = 1 - Math.min(1, (now - A.t0) / 700); if (f > 0) { ctx.fillStyle = `rgba(0,0,0,${f})`; ctx.fillRect(0, 0, W, H); } // la bataille apparaît en fondu
}
