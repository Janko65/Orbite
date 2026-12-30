// ===== « Élite » en ligne : deux joueurs (et des adversaires), d'un téléphone à l'autre =====
// La mise en relation passe par PeerJS (serveur public et gratuit) ; ensuite, les deux téléphones se parlent directement. Celui qui crée la
// partie (l'hôte) calcule tout : astres, adversaires, tirs, points. L'autre (l'invité) envoie ses commandes, reçoit l'arène environ vingt fois
// par seconde et la dessine ; son propre croiseur répond tout de suite, l'hôte corrige. Si l'un des deux part, l'autre continue seul : un
// adversaire de l'ordinateur prend le croiseur laissé. Hors-ligne, rien de ce fichier ne travaille

let netBye = ''; // (parti pendant le lancement : on le dit à l'arrivée)
let net = null;                 // { host, conn, nom, pick, … } : la liaison en cours
const netOn = () => !!net, netHost = () => !!net && net.host, netGuest = () => !!net && !net.host && !!elA && !!net.g;
const NET_LIB = ['https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js'];
const NET_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ', NET_ID = 'orbite-elite-', NET_CUT = 6000, NET_DEAD = 10000; // code de partie (4 lettres) ; taille d'un envoi ; silence au bout duquel l'autre est parti (ms)
let elNom = ''; try { elNom = (localStorage.getItem('orbite-elite-pseudo') || '').slice(0, 12); } catch (e) {}

// ----- la liaison -----
function netLib() { // la bibliothèque n'est chargée qu'au moment de jouer en ligne
  if (window.Peer) return Promise.resolve();
  const one = k => new Promise((ok, no) => { const s = document.createElement('script'); s.src = NET_LIB[k]; s.onload = () => window.Peer ? ok() : no(); s.onerror = () => { s.remove(); no(); }; document.head.append(s); });
  return one(0).catch(() => one(1));
}
function netPut(o) { // les longs messages partent en plusieurs morceaux, dans l'ordre
  const c = net && net.conn; if (!c || !c.open) return; const s = JSON.stringify(o);
  try { for (let k = 0; k < s.length; k += NET_CUT) c.send([k + NET_CUT >= s.length ? 1 : 0, s.slice(k, k + NET_CUT)]); } catch (e) { console.error(e); }
}
function netWire(N, conn) { // N : la liaison (gardée ici : un message en retard d'une ancienne liaison est ignoré)
  N.conn = conn; N.last = performance.now(); let rx = '';
  conn.on('data', d => { if (net !== N || N.conn !== conn || !Array.isArray(d)) return; N.last = performance.now(); rx += d[1]; if (!d[0]) return; let o = null; try { o = JSON.parse(rx); } catch (e) {} rx = ''; if (o) try { netGot(o); } catch (e) { console.error(e); } });
  conn.on('close', () => { if (net !== N || N.conn !== conn) return; if (N.host && !N.ok) N.conn = null; else netLost(); }); // (liaison ratée avant le départ : l'hôte attend toujours)
  conn.on('error', () => {});
}
function netKill(N) { if (!N) return; clearInterval(N.iv); try { if (N.conn) N.conn.close(); } catch (e) {} const p = N.peer; setTimeout(() => { try { if (p) p.destroy(); } catch (e) {} }, 400); }
function netLeave() { if (!net) return; const N = net; netPut({ t: 'bye' }); net = null; netKill(N); }
document.addEventListener('visibilitychange', () => { if (net && document.visibilityState === 'visible') net.last = net.lastS = performance.now(); });
function netBeat() { const N = net; if (!N || !N.ok) return; netPut({ t: 'p' }); if (performance.now() - N.last > NET_DEAD) netLost(); }
function netLost() { // l'autre est parti : on continue seul
  const N = net; if (!N) return; const nom = N.nom || 'L’autre joueur', g = !N.host && !!N.g; if (N.ok && N.conn && N.conn.open) netPut({ t: 'bye' }); net = null; netKill(N);
  if (N.ui) { N.ui(`${nom} a quitté la partie.`); return; } if (!elA || !eliteMode) { netBye = `${nom} a quitté la partie`; return; }
  elA.note = { txt: `${nom} a quitté la partie`, t: performance.now() };
  for (const s of elA.ships) if (s.net) { s.net = s.hu = false; s.lv = 2; s.nt = 0; s.gv = null; s.tgt = null; s.rv = 0; s.J = null; }
  if (g) netSolo();
}
function netSolo() { // l'invité reprend le calcul de l'arène, d'après ce qu'il en a reçu
  const D = L._dyn; for (const k in D.h) { if (D.gone[k] || L.planets[k].star) continue; const p = L.planets[k]; D.hv = D.hv || {}; if (!D.hv[k]) D.hv[k] = new Array(PROF_N).fill(0); if (!(D.rc[k] >= 0)) D.rc[k] = 1; if (!(D.rmax[k] >= 0)) D.rmax[k] = p.r; if (!(D.m[k] >= 0)) D.m[k] = bodyMass(p); }
  for (const s of elA.ships) { s.ex = s.ey = s.ea = 0; if (!s.me) { s.gmOn = s.gmU = false; s.aim = false; s.ch = null; s.cd = Math.max(s.cd, wt + 2); } }
  infLasers = []; infSaws = []; B = snapshot(L, wt);
}
function netGot(m) {
  const N = net;
  if (m.t === 'p') return;
  if (m.t === 'bye') { netLost(); return; }
  if (m.t === 'hi') { if (N.hi) N.hi(m); return; }
  if (m.t === 'go') { if (N.go) N.go(); return; }
  if (m.t === 're') { if (m.pick) N.pick = netPick(m.pick); /* (mode aléatoire : il a changé de croiseur) */ N.oRdy = true; netTry(); return; }
  if (N.host) { if (m.t === 'i') { N.j = m.j; N.jT = performance.now(); if (m.v) N.v = m.v; if (elA && elA.ships[1]) elA.ships[1].rot = !!m.r; } else if (elA && N.h && wt >= elA.go) { const s = elA.ships[1]; if (m.t === 'f' || m.t === 'b') elPress(s, m.t === 'b'); else if (m.t === 'g') elGammaPress(s); } return; }
  if (m.t === 'start') { N.start = m; N.rdy = N.oRdy = false; if (elA && eliteMode && screen === 'game') elStart(m); return; }
  if (m.t === 's' && N.g && elA) netApply(m);
}
const netHold = () => !!net && !net.host && !net.start; // l'invité attend l'arène de l'hôte, dans le noir
const netReplayTxt = () => net && net.rdy ? 'En attente…' : '';
function netPick(o) { const q = o || {}, n = (v, l) => Number.isInteger(v) && v >= 0 && v < l.length ? v : 0; return { m: n(q.m, CRU_MODELS), pal: n(q.pal, EL_PAL), sk: n(q.sk, EL_SKIN), las: n(q.las, EL_LASER) }; }
function netReady() { if (!net || net.rdy) return; net.rdy = true; netPut({ t: 're', pick: elMine() }); netTry(); }
function netTry() { if (net && net.host && net.rdy && net.oRdy && elA) { net.rdy = net.oRdy = false; elStart(); } }
function netPress(k) { if (netGuest()) netPut({ t: k }); else if (k === 'f' || k === 'b') elPress(elA.me, k === 'b'); else elGammaPress(elA.me); }
const netJets = () => net && net.j && performance.now() - net.jT < 1500 ? net.j.map(([x, y, p]) => ({ x, y, p })) : [];
const netPop = (n, txt) => { if (netHost() && net.h) net.h.pops.push([n, txt]); };
function netHud(txt, now, hy) { // qui est parti, qui attend
  const A = elA; let t = '', al = 1; if (A.note && now - A.note.t < 5000) { t = A.note.txt; al = Math.min(1, (5000 - (now - A.note.t)) / 600); }
  else if (netGuest() && now - net.lastS > 1500) t = 'Connexion en attente…'; else if (net && A.end) { if (net.rdy) { const o = A.ships.find(s => s.net); t = o && !o.c.dead && !A.fin ? `${net.nom} joue encore` : `En attente de ${net.nom}`; } else if (net.oRdy) t = `${net.nom} veut rejouer`; }
  if (!t) return; ctx.globalAlpha = al; txt(t, W / 2, hy + (A.end ? 24 : 46 + 18 * A.pops.length), `700 13px ${FONT}`, '#9fdcff'); ctx.globalAlpha = 1;
}

// ----- « Jouer » : le pseudo, puis hors-ligne ou en ligne (créer une partie, ou la rejoindre avec son code) -----
function elPlay() {
  netLeave(); const mc = modeColors(), a = mc.lv.rgb, b = mc.inf.rgb, st = 'width:100%;min-height:50px;font-size:16px;font-weight:800;border-radius:16px;', pri = st + `border:0;color:#000;background:linear-gradient(100deg,rgb(${a}),rgb(${b}))`, sec = st + 'background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18);color:#fff', fld = 'width:100%;box-sizing:border-box;min-height:48px;padding:0 14px;font-size:17px;font-weight:700;color:#fff;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.22);border-radius:14px;outline:none;font-family:inherit';
  modal((box, close) => {
    box.style.cssText += `;width:min(100%,340px);padding:18px 16px 16px;gap:12px;background:linear-gradient(150deg,rgba(${a},.24),rgba(12,14,22,.97) 45%,rgba(12,14,22,.97) 60%,rgba(${b},.24));border:1px solid rgba(${b},.45)`;
    const show = (...k) => { box.innerHTML = ''; box.append(...k.filter(Boolean)); }, head = t => el('div', { style: 'font-size:17px;font-weight:800' }, t), note = (t, c = 'rgba(255,255,255,.65)') => el('div', { style: `font-size:13px;line-height:1.4;color:${c}` }, t);
    const nom = el('input', { type: 'text', maxlength: 12, placeholder: 'Ton pseudo', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', value: elNom, style: fld });
    const keep = () => { elNom = nom.value.trim().slice(0, 12); try { localStorage.setItem('orbite-elite-pseudo', elNom); } catch (e) {} return elNom; };
    const ask = () => { if (keep()) return true; nom.style.borderColor = '#ff6a5a'; nom.focus(); return false; };
    const go = () => { if (net) net.ui = null; clearInterval(watch); close(); elLaunch(); };
    const css = el('style', {}, '.elr{display:block;width:100%;height:34px;margin:0;padding:0;background:none;border:0;outline:none;-webkit-appearance:none;appearance:none;touch-action:none}.elr::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:rgba(255,255,255,.22)}.elr::-moz-range-track{height:6px;border-radius:3px;background:rgba(255,255,255,.22)}.elr::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;margin-top:-10px;border-radius:13px;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.6)}.elr::-moz-range-thumb{width:26px;height:26px;border-radius:13px;background:#fff;border:0}');
    const slide = (t, k, min, max, f) => { const v = el('span', { style: 'color:#fff;font-weight:800' }, f(elSet[k])), r = el('input', { type: 'range', class: 'elr', style: 'width:100%;height:34px;min-height:0;margin:0;padding:0;border:0;background:none;box-sizing:border-box', min, max, step: 1, value: elSet[k], 'aria-label': t, oninput: e => { elSet[k] = +e.target.value; v.textContent = f(elSet[k]); try { localStorage.setItem('orbite-elite-reglages', JSON.stringify(elSet)); } catch (x) {} } });
      return el('div', {}, el('div', { style: 'display:flex;justify-content:space-between;font-size:13px;color:rgba(255,255,255,.65)' }, el('span', {}, t), v), r); }; // un réglage à curseur, gardé en mémoire
    const pic = {}, map = k => pic[k] || (pic[k] = elArMini(k, 58, 58)), ply = q => q.n ? `${q.n} joueurs, imposé` : 'Nombre de joueurs libre';
    const card = (k, on, f, more) => { const q = EL_AR[k]; return el('button', { style: `width:100%;display:flex;align-items:center;gap:12px;text-align:left;padding:8px 12px 8px 8px;border-radius:16px;color:#fff;background:${on ? 'rgba(135,206,250,.18)' : 'rgba(255,255,255,.06)'};border:1px solid ${on ? '#87cefa' : 'rgba(255,255,255,.18)'}`, onclick: f }, map(k),
      el('div', { style: 'flex:1;min-width:0' }, el('div', { style: 'font-size:15px;font-weight:800' }, q ? q.nom : 'Aléatoire'), el('div', { style: 'font-size:12px;line-height:1.3;font-weight:500;color:rgba(255,255,255,.65);margin-top:2px' }, q ? q.txt : 'Une autre arène à chaque bataille'), q ? el('div', { style: `font-size:11.5px;font-weight:700;margin-top:3px;color:${q.n ? '#ffd60a' : '#9fdcff'}` }, ply(q)) : null), more ? el('div', { style: 'font-size:22px;color:rgba(255,255,255,.5)' }, '›') : null); };
    const arenes = () => { show(head('Choisir l’arène'), ...[-1, ...EL_AR.keys()].map(k => card(k, elSet.a === k, () => { elSet.a = k; try { localStorage.setItem('orbite-elite-reglages', JSON.stringify(elSet)); } catch (x) {} home(); box.scrollTop = 0; }))); box.scrollTop = 0; };
    const nbj = () => { const q = EL_AR[elSet.a]; if (q && q.n) return el('div', { style: 'display:flex;justify-content:space-between;font-size:13px;color:rgba(255,255,255,.65);padding:4px 0' }, el('span', {}, 'Nombre de joueurs'), el('span', { style: 'color:#ffd60a;font-weight:800' }, `${q.n}, imposé`)); return slide('Nombre de joueurs', 'n', 1, EL_FOES[1] + 1, x => x > 1 ? String(x) : 'Aléatoire'); };
    const home = () => show(css, head('Élite'), note('Pseudo (affiché dans le classement)'), nom, slide('Difficulté', 'd', 0, 2, x => EL_DIF[x]), nbj(), note('Arène'), card(elSet.a, false, arenes, true), el('button', { style: pri, onclick: () => { if (ask()) line(); } }, 'En ligne'), el('button', { style: sec, onclick: () => { if (ask()) go(); } }, 'Hors-ligne'));
    const back = f => el('button', { style: sec, onclick: () => { netLeave(); f(); } }, '‹  Retour');
    const bad = t => { netLeave(); show(head('En ligne'), note(t, '#ffb4a8'), back(line)); };
    const line = () => { const code = el('input', { type: 'text', maxlength: 4, placeholder: 'CODE', autocomplete: 'off', autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false', style: fld + ';text-align:center;letter-spacing:8px;text-transform:uppercase' });
      const ok = () => { const c = code.value.trim().toUpperCase(); if (c.length === 4) join(c); else { code.style.borderColor = '#ff6a5a'; code.focus(); } }; code.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
      show(head('En ligne'), note('L’arène, la difficulté et le nombre de joueurs sont ceux de la personne qui crée la partie.'), el('button', { style: pri, onclick: create }, 'Créer une partie'), note('Ou entre le code de ton ami :'), code, el('button', { style: sec, onclick: ok }, 'Rejoindre'), back(home)); };
    const wait = t => show(head('En ligne'), note(t), back(line));
    const mk = host => { const N = net = { host, conn: null, peer: null, nom: '', pick: null, last: performance.now(), lastS: 0, j: null, jT: 0, v: null, h: null, g: null, start: null, rdy: false, oRdy: false, ok: false, ui: bad, iv: setInterval(netBeat, 1000) }; return N; };
    const meet = (N, m) => { if (m.v !== APP_VERSION) { bad(`Vos deux jeux n’ont pas la même version (${APP_VERSION} et ${m.v}). Fermez puis rouvrez le jeu pour le mettre à jour.`); return false; } N.nom = String(m.nom || 'Joueur').slice(0, 12); N.pick = netPick(m.pick); N.ok = true;
      show(head('En ligne'), el('div', { style: 'font-size:22px;font-weight:800;text-align:center;padding:14px 0' }, `${elNom}  ⚔  ${N.nom}`), note('La partie va commencer…')); return true; };
    const hello = () => netPut({ t: 'hi', v: APP_VERSION, nom: elNom, pick: elMine() }), fail = 'Connexion impossible. Vérifie que tu as internet, puis réessaie.';
    const create = async () => { const N = mk(true); wait('Connexion…'); try { await netLib(); } catch (e) { if (net === N) bad(fail); return; } if (net !== N) return;
      const open = n => { const code = Array.from({ length: 4 }, () => NET_ABC[elInt(NET_ABC.length)]).join(''), P = N.peer = new Peer(NET_ID + code);
        P.on('open', () => { if (net !== N) return; show(head('En ligne'), note('Donne ce code à ton ami :'), el('div', { style: 'font-size:44px;font-weight:800;letter-spacing:10px;text-align:center;padding:6px 0 6px 10px;user-select:text;-webkit-user-select:text' }, code), note('La partie commence dès qu’il l’a entré. Garde cet écran ouvert.'), back(line)); });
        P.on('connection', c => { if (net !== N || N.ok) { c.on('open', () => { try { c.send([1, '{"t":"bye"}']); } catch (e) {} setTimeout(() => c.close(), 300); }); return; }
          N.hi = m => { hello(); if (meet(N, m)) setTimeout(() => { if (net !== N) return; netPut({ t: 'go' }); go(); }, 1300); }; netWire(N, c); });
        P.on('error', e => { if (net !== N || N.ok) return; if (e && e.type === 'unavailable-id' && n < 5) { try { P.destroy(); } catch (x) {} open(n + 1); } else bad(fail); }); }; open(0); };
    const join = async code => { const N = mk(false); wait(`Recherche de la partie ${code}…`); try { await netLib(); } catch (e) { if (net === N) bad(fail); return; } if (net !== N) return;
      const P = N.peer = new Peer(), late = setTimeout(() => { if (net === N && !N.ok) bad('Pas de réponse. Vérifiez le code et la connexion des deux téléphones, puis réessayez.'); }, 20000);
      P.on('open', () => { if (net !== N || N.conn) return; const c = P.connect(NET_ID + code, { reliable: true, serialization: 'json' }); netWire(N, c); c.on('open', hello); });
      N.hi = m => { clearTimeout(late); meet(N, m); }; N.go = go;
      P.on('error', e => { if (net !== N || N.ok) return; bad(e && e.type === 'peer-unavailable' ? `Aucune partie avec le code ${code}.` : fail); }); };
    const watch = setInterval(() => { if (!box.isConnected) { clearInterval(watch); if (net && net.ui) netLeave(); } }, 300); // fenêtre refermée avant le départ : on annule
    home();
  });
}

// ===== L'arène d'un téléphone à l'autre =====
const NET_F = ['rc', 'rmax', 'm', 'gone', 'bh', 'lava', 'gr', 'sk', 'w', 'eat', 'saw', 'zk', 'zl', 'np', 'ng', 'nudge', 'dens', 'madd', 'born', 'asp', 'dim', 'cond', 'alias', 'ringFree']; // l'état des astres, par astre
const NET_A = { h: 0.35, cs: 0.03, hin: 0.35, fillT: 0.3 }; // les profils (72 secteurs, dans le repère de l'astre) et l'écart à partir duquel on les renvoie
const netR = (v, n = 1) => { const k = 10 ** n; return Math.round(v * k) / k; }, netN = v => JSON.stringify(v, (k, x) => typeof x === 'number' && !Number.isInteger(x) ? +x.toPrecision(5) : x);
const netRot = (D, i) => D.rot && D.rot[i] || 0, netSec = (D, i) => D.rotN && D.rotN[i] || 0, netTurn = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
const netShift = (a, n) => a.map((_, k) => a[((k + n) % PROF_N + PROF_N) % PROF_N]);
function netHeat(h, a) { const o = { ...h }; [o.lx, o.ly] = netTurn(h.lx || 0, h.ly || 0, a); if (h.cut) o.cut = netTurn(h.cut[0], h.cut[1], a); return o; } // la lueur d'un choc, tournée de a
const netKey = (i, j) => i * 1000 + j;

function netBattle(G0, P0, belts) { // une bataille commence
  const A = elA; for (const s of A.ships) s.base = new Map(s.c.cells.map(([i, j, c]) => [netKey(i, j), c]));
  net.start = null; net.rdy = net.oRdy = false;
  if (!net.host) { net.g = { w: new Map(), gas: new Map() }; net.lastS = performance.now(); net.n = 0; A.score = 0; return; }
  net.h = { n: 0, w: new Map(), id: 0, D: {}, A: {}, st: {}, rot: {}, np: L.planets.length, pops: [], evs: [], sk: [], belt: {}, ring: {}, gas: new Map(), dead: new Set(), c: A.ships.map(s => s.c.cells), blob: 0, mg: '' };
  net.v = null; net.j = null;
  netPut({ t: 'start', ar: A.ar, k: 1, planets: P0, belts, s: A.ships.map(s => ({ p: s.pk, x: s.c.x, y: s.c.y, a: s.c.a, t: s.c.t0, lv: s.lv })) });
}
function netRuns(cells, base) { // des cases de croiseur : triées, par suites ; à part, celles dont la couleur n'est pas celle d'origine
  const L0 = cells.map(([i, j, c]) => [netKey(i, j), c]).sort((a, b) => a[0] - b[0]), r = [], x = {}; let p = 0;
  L0.forEach(([k, c], n) => { if (n && k === L0[n - 1][0] + 1) r[r.length - 1]++; else { r.push(k - p, 1); } p = k; if (base.get(k) !== c) (x[c] = x[c] || []).push(n); }); return [r, x];
}
function netCells([r, x], base) { const o = []; let p = 0; for (let n = 0; n < r.length; n += 2) { p += r[n]; for (let q = 0; q < r[n + 1]; q++) { const k = p + q; o.push([Math.floor(k / 1000), k % 1000, base.get(k) || '120,124,132']); } p += r[n + 1] - 1; } for (const c in x) for (const n of x[c]) if (o[n]) o[n][2] = c; return o; }

// ----- l'hôte : après chaque pas de jeu, ce qui a changé -----
function netFresh(a, f) { for (let k = a.length - 1; k >= 0 && !a[k]._n; k--) { a[k]._n = 1; f(a[k]); } } // les derniers arrivés d'une liste
const NET_PK = ['rgb', 'c', 'grav', 'slide', 'tide', 'tb', 'chunk', 'mdust', 'seam', 'cru', 'rs', 'free', 'dust', 'nq', 'wait', 'magma'];
function netSend() {
  const H = net.h, A = elA, D = L._dyn, now = performance.now(); if (!H) return; const n = ++H.n, me = A.ships[1], V = net.v || [me.c.x, me.c.y, 420, 820];
  const near = (x, y, m = 0) => Math.abs(x - V[0]) < V[2] + m && Math.abs(y - V[1]) < V[3] + m;
  if (n % 3) return; const dc = net.conn && net.conn.dataChannel; if (dc && dc.bufferedAmount > 200000) return; // (liaison encombrée : on attend qu'elle se vide)
  const m = { t: 's', T: netR(wt, 3) }, add = (k, v) => { (m[k] = m[k] || []).push(v); };
  // croiseurs
  m.s = A.ships.map((s, k) => { const c = s.c; if (c.dead) { if (!H.dead.has(k) && s.deadT !== undefined) { H.dead.add(k); add('x', [k, netR(s.deadT, 2)]); } return 0; } if (k !== 1 && n % 12 && !near(c.x, c.y, 500)) return 0;
    const q = [netR(c.x), netR(c.y), netR(c.a, 3), netR(c.dvx, 2), netR(c.dvy, 2), netR(c.w, 3), (s.aim ? 1 : 0) | (s.hit !== null ? 2 : 0) | (s.gmOn ? 4 : 0) | (s.gmU ? 8 : 0) | (c.suck ? 16 : 0) | (s.md ? 32 : 0), netR(s.fk, 2), netR(s.rv, 2), s.gv ? netR(s.gv.x, 2) : 0, s.gv ? netR(s.gv.y, 2) : 0, s.gv ? netR(s.gv.p, 2) : 0, s.ch === null ? 0 : netR(s.ch, 2), netR(s.aimT, 2)]; while (q.length > 7 && !q[q.length - 1]) q.pop(); return q; });
  m.me = [me.g4, netR(me.gm, 3), netR(me.rl[0], 2), Math.round(me.pts), me.bo === undefined ? -9 : netR(me.bo, 2), netR(me.rl[1], 2)];
  if (n % 60 === 0) { m.k = A.ships.map(s => [Math.round(s.me ? A.score : s.pts), s.g4, netR(s.gm, 2)]); m.b = netR(beltClk, 2); }
  if (H.evs.length) { m.ev = H.evs; H.evs = []; }
  if (H.z) { m.z = H.z; H.z = null; } // ce que l'invité a fait (statistiques)
  if (H.pops.length) { m.po = H.pops; H.pops = []; }
  if (A.sd && !H.sd) { H.sd = true; m.sd = netR(A.sdT, 2); }
  if (A.fin && !H.fin) { H.fin = true; m.fin = 1 + A.ships.indexOf(A.win); m.k = A.ships.map(s => [Math.round(s.me ? A.score : s.pts), s.g4, netR(s.gm, 2)]); }
  A.ships.forEach((s, k) => { if (s.sh && s.sh !== s.shN) { s.shN = s.sh; add('sh', [k, Math.round(s.sh.lx), Math.round(s.sh.ly), s.sh.up ? 1 : 0]); }
    if (!s.c.dead && s.c.cells !== H.c[k] && (n % 24 === 0 || (n % 12 === 0 && near(s.c.x, s.c.y, 200)))) { H.c[k] = s.c.cells; add('c', [k, ...netRuns(s.c.cells, s.base)]); } });
  for (const l of infLasers) if (l.el && l.P) add('l', [l.el.k, netR(l.t0, 3), l.P.flat().map(v => Math.round(v))]);
  for (const q of infSaws) add('q', [q.k, netR(q.t0, 3), netR(q.x), netR(q.y), netR(q.hx, 3), netR(q.hy, 3), Math.round(q.v), netR(q.r), q.end ? netR(q.end, 2) : 0, q.orb || 0]);
  // astres : nouveaux morceaux, trajectoires (seulement quand elles s'écartent de ce que l'invité prolonge), rotations, état, profils
  if (L.planets.length > H.np) { m.pl = L.planets.slice(H.np); H.np = L.planets.length; }
  const slow = n % 90 === 0, mid = n % 9 === 0, here = L.planets.map((_, i) => { const b = B[i]; return !!b && !b.gone && near(b.x, b.y, b.r * 2 + 350); });
  if (mid) {
    for (const k in D.st) { if (D.gone[k]) continue; const s = D.st[k], o = H.st[k], t = wt - s.t, x = s.x + s.vx * t, y = s.y + s.vy * t, e = here[k] ? 0.5 : slow ? 4 : 40; if (o && hyp(o[0] + o[2] * (wt - o[4]) - x, o[1] + o[3] * (wt - o[4]) - y) < e) continue; add('st', [+k, ...(H.st[k] = [netR(x), netR(y), netR(s.vx, 2), netR(s.vy, 2), netR(wt, 3)])]); }
    if (D.rot) for (const k in D.rot) { if (D.gone[k]) continue; const v = D.rot[k], o = H.rot[k], w = (visP(+k).spin || 0) + (D.w && D.w[k] || 0); if (!o && !(D.w && D.w[k]) && !D.h[k]) continue; if (o && Math.abs(o[0] + o[2] * (wt - o[1]) - v) < (here[k] ? 0.02 : 0.3)) { if (o[2] === w) continue; } H.rot[k] = [v, wt, w]; add('r', [+k, netR(v, 3), netR(wt, 3)]); }
  }
  if (mid) for (const f of NET_F) { const o = D[f], q = H.D[f] = H.D[f] || new Map(); if (!o && !q.size) continue; const O = o || {}; for (const k in O) { if (O[k] === undefined) continue; const had = q.has(k); if (had && !here[k] && !slow && f !== 'gone') continue; if (f !== 'gone' && f !== 'alias' && D.gone[k]) continue; const v = netN(O[k]); if (q.get(k) !== v) { q.set(k, v); add('d', [f, +k, JSON.parse(v)]); } } for (const k of q.keys()) if (O[k] === undefined) { q.delete(k); add('d', [f, +k]); } }
  if (mid) { const q = H.D.heat = H.D.heat || new Map(), O = D.heat || {}; for (const k in O) { if (D.gone[k] || (q.has(k) && !here[k] && !slow)) continue; const v = netN(netHeat(O[k], -netRot(D, k)), 1), z = v.replace(/-?\d+\.\d+/g, x => (+x).toFixed(1)); if (q.get(k) !== z) { q.set(k, z); add('he', [+k, JSON.parse(v)]); } } }
  if (mid) for (const f in NET_A) { const O = D[f]; if (!O) continue; const q = H.A[f] = H.A[f] || {}, dg = f === 'cs' ? 2 : 1; for (const k in O) { if (!O[k] || D.gone[k]) continue; const o = q[k]; if (o && !here[k] && !slow) continue; const v = netShift(O[k], netSec(D, k)), e = here[k] ? NET_A[f] : NET_A[f] * 6; if (o && !v.some((x, i) => Math.abs(x - o[i]) > e)) continue; q[k] = v; add('a', [f, +k, v.map(x => netR(x, dg))]); } }
  if (mid) { const v = netN([D.merges || 0, D.merge || 0, D.bin || 0].map(q => Array.isArray(q) ? q.map(o => ({ ...o, h0: undefined, grow: undefined })) : q)); if (v !== H.mg) { if (H.mg || v !== '[0,0,0]') m.mg = JSON.parse(v); H.mg = v; } }
  for (const [src, dst, k0] of [[beltGone, H.belt, 'be'], [ringHoles, H.ring, 'ri']]) for (const k in src) { const z = src[k].size, a = dst[k] || 0; if (z > a) { add(k0, [+k, ...[...src[k]].slice(a)]); dst[k] = z; } }
  // coupes au laser (leur bord se dessine droit), puis épaves, dès qu'elles sont près de l'invité
  H.ct = H.ct || {}; for (const s of A.ships) { const l = CRU_CUT.get(s.c.id); if (!l) continue; for (let k = H.ct[s.k] || 0; k < l.length; k++) { const q = l[k]; add('ct', [s.k, netR(q.a, 5), netR(q.b, 5), netR(q.c, 3), q.e, q.k]); } H.ct[s.k] = l.length; }
  for (const w of wrecks) { if (w.dead || !w.g || !w.pix.length) continue; let o = H.w.get(w); const nr = near(w.x, w.y, w.rc + 450); if (!o && !nr) continue;
    if (!o || (o.g !== w.g && (n % 15 === 0 && nr || slow))) { const s = A.ships.find(q => q.c.id === w.cru); if (!s) continue; const L0 = w.g.map(([i, j], k) => [i, j, w.pix[k][2], k]), rank = new Map([...L0].sort((a, b) => netKey(a[0], a[1]) - netKey(b[0], b[1])).map((q, r) => [q[3], r])), mt = [];
      for (const e of infMelt) if (e.w === w) { mt.push([netR(e.t0, 2), netR(e.dur, 1), e.edge.map(q => rank.get(q[0]) ?? -1), e.edge.map(q => Math.round(q[1] * 20))]); for (const q of e.edge) if (L0[q[0]]) L0[q[0]][2] = q[2]; } // (bords encore en fusion : l'invité les refroidit lui-même)
      for (const q of L0) if (MOLT_SET.has(q[2])) q[2] = s.base.get(netKey(q[0], q[1])) || q[2];
      o = { id: o ? o.id : ++H.id, g: w.g }; H.w.set(w, o); add('w', [o.id, s.k, ...netRuns(L0, s.base), netR(w.cs, 4), netR(w.csy, 4), netR(w.ox, 2), netR(w.oy, 2), netR(w.x), netR(w.y), netR(w.vx, 2), netR(w.vy, 2), netR(w.ang, 3), netR(w.w, 3), mt]); Object.assign(o, { x: w.x, y: w.y, vx: w.vx, vy: w.vy, a: w.ang, w: w.w, t: wt }); continue; }
    if (n % 6) continue; const t = wt - o.t, e = nr ? 0.6 : 15; if (hyp(o.x + o.vx * t - w.x, o.y + o.vy * t - w.y) < e && Math.abs(o.a + o.w * t - w.ang) < e * 0.03) continue; Object.assign(o, { x: w.x, y: w.y, vx: w.vx, vy: w.vy, a: w.ang, w: w.w, t: wt }); add('wp', [o.id, netR(w.x), netR(w.y), netR(w.vx, 2), netR(w.vy, 2), netR(w.ang, 3), netR(w.w, 3)]); }
  { const live = new Set(wrecks); for (const [w, o] of H.w) if (w.dead || !live.has(w)) { H.w.delete(w); add('wx', o.id); } }
  for (const l of A.gas) { if (!H.gas.has(l)) { const id = H.gas.size, pal = [...new Set(l.q.map(q => q.rgb))]; H.gas.set(l, id); add('g', [id, netR(l.x), netR(l.y), netR(l.vx), netR(l.vy), netR(l.t0, 2), pal, l.q.flatMap(q => [Math.round(q.x), Math.round(q.y), Math.round(q.vx), Math.round(q.vy), pal.indexOf(q.rgb), netR(q.sz)])]); } else if (l.end && !l.ne) { l.ne = 1; add('ge', [H.gas.get(l), netR(l.end, 2)]); } }
  // effets, près de l'invité seulement : éclairs, ondes, fissures, cailloux, boules de magma, étincelles, grains
  netFresh(flashes, q => { if (near(q.x, q.y, q.r)) add('f', [Math.round(q.x), Math.round(q.y), Math.round(q.r), Math.round(now - q.t0), q.rgb, q.dur, q.ring ? 1 : 0]); });
  netFresh(shocks, q => { if (here[q.i]) add('o', [q.i, netR(q.lx), netR(q.ly), Math.round(now - q.t0), netR(q.v), netR(q.str, 2)]); });
  netFresh(infPCr, q => { add('cr', JSON.parse(netN(q))); });
  netFresh(flyRocks, q => { if (near(q.x, q.y, 200)) add('y', JSON.parse(netN({ x: q.x, y: q.y, vx: q.vx, vy: q.vy, r: q.r, s: q.s, c: q.c, k: q.k, a: q.a, w: q.w }))); });
  if (n % 12 === 0) { const l = bigBlobs.filter(q => near(q.x, q.y, 200)).slice(0, 30); if (l.length || H.blob) m.bl = l.map(q => [netR(q.x), netR(q.y), netR(q.vx), netR(q.vy), netR(q.r), netR(q.heat, 2), netR(q.ph)]); H.blob = l.length; }
  if (H.sk.length) { m.sp = H.sk.filter(q => near(q.x, q.y, 60)).slice(0, 80).map(q => [Math.round(q.x), Math.round(q.y), Math.round(q.vx), Math.round(q.vy), netR(q.life, 2), netR(q.sz)]); H.sk = []; if (!m.sp.length) delete m.sp; }
  { let l = []; netFresh(particles, q => { if (q.loc || q.ae || q.ring || q.g4 || q.life <= 0 || !near(q.x, q.y, 120)) return; l.push(q); }); const st = Math.max(1, Math.ceil(l.length / 420)); if (st > 1) l = l.filter((_, k) => k % st === 0);
    if (l.length) { const G = new Map(); for (const q of l) { const o = {}; for (const k of NET_PK) if (q[k] !== undefined && q[k] !== false) o[k] = k === 'magma' || k === 'mdust' ? netR(q[k]) : k === 'wait' ? netR(q[k], 2) : q[k]; const j = JSON.stringify(o); let a = G.get(j); if (!a) G.set(j, a = [o, []]); a[1].push(Math.round(q.x), Math.round(q.y), Math.round(q.vx), Math.round(q.vy), q.life === Infinity ? -1 : netR(q.life, 2), netR(q.max, 2), netR(q.sz || 0)); } m.p = [...G.values()]; } }
  netPut(m);
}
function netSparks(on) { // les étincelles nées pendant le calcul (celles de l'affichage, chacun a les siennes)
  if (netHost() && net.h) netFresh(sparks, q => { if (on) net.h.sk.push(q); });
}

// ----- l'invité : ce qu'il reçoit -----
function netApply(m) {
  const A = elA, G = net.g, D = L._dyn, now = performance.now(), PI2 = Math.PI * 2; net.lastS = now;
  const e = m.T - wt; if (Math.abs(e) > 0.35 || !G.sync) { wt = m.T; G.sync = true; } else G.adj = e; // l'heure de l'hôte, suivie en douceur
  if (m.pl) for (const p of m.pl) L.planets.push(p);
  for (const [f, k, v] of m.d || []) { if (f === 'ringFree') { if (v && !(D.ringFree && D.ringFree[k]) && B[k]) elRingGo(k, visP(k), B[k], 15); continue; } const o = D[f] = D[f] || {}; if (v === undefined) delete o[k]; else o[k] = v; }
  if (m.mg) { const q = m.mg; D.merges = q[0] || undefined; D.merge = q[1] || undefined; D.bin = q[2] || undefined; if (!D.merges) delete D.merges; if (!D.merge) delete D.merge; if (!D.bin) delete D.bin; }
  for (const [k, v, t] of m.r || []) { D.rot = D.rot || {}; D.rotN = D.rotN || {}; const w = (visP(k).spin || 0) + (D.w && D.w[k] || 0), a = v + w * (wt - t); if (D.rot[k] === undefined) { D.rot[k] = a; D.rotN[k] = Math.round(a / (PI2 / PROF_N)); } else { if (D.heat && D.heat[k]) D.heat[k] = netHeat(D.heat[k], a - D.rot[k]); D.rot[k] = a; } }
  for (const [k, v] of m.he || []) (D.heat = D.heat || {})[k] = netHeat(v, netRot(D, k));
  for (const [f, k, v] of m.a || []) (D[f] = D[f] || {})[k] = netShift(v, -netSec(D, k));
  for (const [k, x, y, vx, vy, t] of m.st || []) D.st[k] = { x, y, vx, vy, t };
  for (const [k, ...l] of m.be || []) { const s = beltGone[k] || (beltGone[k] = new Set()); for (const i of l) s.add(i); }
  for (const [k, ...l] of m.ri || []) { const s = ringHoles[k] || (ringHoles[k] = new Set()); for (const i of l) s.add(i); }
  if (m.b !== undefined && Math.abs(m.b - beltClk) > 0.15) beltClk = m.b;
  // croiseurs
  if (m.k) m.k.forEach(([p, g, u], k) => { const s = A.ships[k]; if (s.me) return; s.pts = p; s.g4 = g; s.gm = u; });
  m.s.forEach((q, k) => { if (!q) return; const s = A.ships[k], c = s.c; if (c.dead) return; const [x, y, a, vx, vy, w, bt, fk = 0, rv = 0, gx = 0, gy = 0, gp = 0, ch = 0, at = 0] = q, d = wt - m.T;
    s.ex = x + vx * d - c.x; s.ey = y + vy * d - c.y; s.ea = elWrap(a + w * d - c.a); if (!s.seen || hyp(s.ex, s.ey) > 90) { c.x += s.ex; c.y += s.ey; c.a += s.ea; s.ex = s.ey = s.ea = 0; s.seen = true; }
    const u = s.me && wt >= A.go ? 0.3 : 1; c.dvx += (vx - c.dvx) * u; c.dvy += (vy - c.dvy) * u; c.w += (w - c.w) * u; s.aim = !!(bt & 1); s.hit = bt & 2 ? s.hit ?? at : null; s.aimT = at; s.ch = ch || null; s.gmOn = !!(bt & 4); s.md = !!(bt & 32); if (bt & 16) c.suck = c.suck || { s: -1 };
    if (!s.me) { s.gmU = !!(bt & 8); s.fkT = fk; s.rv = rv; s.gv = gp ? { x: gx, y: gy, p: gp } : null; } else if (!s.gmOn) s.gmU = false; });
  { const s = A.me, [g, u, cd, p, bo, cb] = m.me; s.g4 = g; if (Math.abs(s.gm - u) > 0.08) s.gm = u; s.gm += (u - s.gm) * 0.3; s.rl = [cd, cb]; if (bo > 0) s.bo = bo; if (!A.end) A.score = p; }
  for (const [n, t] of m.po || []) { A.pops.push({ n, txt: t, t: now }); if (A.pops.length > 4) A.pops.shift(); }
  for (const [k, e] of m.ev || []) elSay(k, e);
  if (m.z) for (const k in m.z) if (typeof m.z[k] === 'number' || (k === '=mo' && Object.values(EL_ZM).includes(m.z[k]))) elZ(A.me, k, m.z[k]);
  if (m.sd !== undefined) { A.sd = true; A.sdT = m.sd; }
  for (const [k, lx, ly, up] of m.sh || []) A.ships[k].sh = { lx, ly, t: now, up: !!up };
  for (const [k, r, x] of m.c || []) { const s = A.ships[k], c = s.c; if (c.dead) continue; c.cells = netCells([r, x], s.base); c.sil = null; cruRender(c); }
  for (const [k, t] of m.x || []) { const s = A.ships[k]; if (s.c.dead) continue; if (infSaws.length && s.c.cv && s.c.cv.width) s.cvS = { cv: cruCopy(s.c.cv), i0: 0, j0: 0, cvW: s.c.gw }; s.c.dead = true; s.gas4 = true; elDied(s); s.deadT = t; }
  if ((m.x || []).length) { infCru = infCru.filter(c => !c.dead); cruFree(); }
  { const L1 = m.l || []; for (const l of infLasers) if (!L1.some(q => l.el.k === q[0] && Math.abs(l.t0 - q[1]) < 0.01)) l.off = true; infLasers = infLasers.filter(l => !l.off);
    for (const [k, t0, f] of L1) { let l = infLasers.find(q => q.el.k === k); const s = A.ships[k], P = []; for (let i = 0; i < f.length; i += 2) P.push([f[i], f[i + 1]]); if (!l) infLasers.push(l = { el: s, t0, rgb: s.c.las, cid: s.c.id, key: s.c.id + ':' + t0 }); l.P = P; [l.x0, l.y0] = P[0]; [l.x1, l.y1] = P[P.length - 1]; } }
  { const Q = m.q || []; infSaws = Q.map(([k, t0, x, y, hx, hy, v, r, end, orb]) => { const o = infSaws.find(q => q.k === k && Math.abs(q.t0 - t0) < 0.01), d = v * (wt - m.T), s = A.ships[k], n = { k, el: s, cid: s.c.id, rgb: s.c.las, gp: o && o.gp, orb, t0, hx, hy, v, r, end, x: x + hx * d, y: y + hy * d }; if (o && !end) { n.x = o.x + (n.x - o.x) * 0.35; n.y = o.y + (n.y - o.y) * 0.35; } return n; }); }
  // épaves
  for (const [k, a, b, c, e, l] of m.ct || []) cruCutPut(A.ships[k].c.id, { a, b, c, e, k: l });
  for (const [id, k, r, x, cs, csy, ox, oy, X, Y, vx, vy, ang, w, mt] of m.w || []) { const s = A.ships[k], g = netCells([r, x], s.base), pix = g.map(([i, j, c]) => [(i + 0.5) * cs - ox, (j + 0.5) * csy - oy, c]), o = G.w.get(id) || {}, st = Math.max(1, Math.round(pix.length / 50)), nw = !G.w.has(id);
    infMelt = infMelt.filter(q => q.w !== o); Object.assign(o, { x: X, y: Y, vx, vy, ang, w, pix, g: g.map(q => [q[0], q[1]]), cs, csy, ox, oy, rc: Math.max(...pix.map(p => hyp(p[0], p[1]))) + Math.max(cs, csy), sz: Math.max(0.6, cs * scale * 0.5), body: true, cru: s.c.id, hits: o.hits || 0, cvDirty: true, cp: pix.filter((_, q) => q % st === 0), ckS: null });
    if (nw) { if (infSaws.length) { const p = [...G.w.values()].filter(q => q !== o && q.cru === o.cru && !q.dead && q.swT && q.cv && q.cv.width).find(q => { const S = new Set(q.g.map(([i, j]) => i * 1000 + j)); return o.g.every(([i, j], n) => n % 9 || S.has(i * 1000 + j)); }) || s.cvS; /* celui dont il vient : il contient ses cases */ if (p) { if (p.swQ) sawPunch(p); sawAdopt(o, p.cv, p.i0, p.j0, p.cvW, 0, p.lumP); if (p === s.cvS) { freeCv(p.cv); s.cvS = null; } if (p.lum) o.lum = { ...p.lum }; } } G.w.set(id, o); wrecks.push(o); } for (const [t0, dur, I, F] of mt) { const edge = I.map((n, q) => [n, F[q] / 20, pix[n] && pix[n][2]]).filter(q => q[2]); infMelt.push({ w: o, edge, t0, dur }); for (const [n, f, c] of edge) { const q = Math.min(5, Math.floor((f + (wt - t0) / dur * 1.6) * 4)); pix[n][2] = q >= 5 ? c : MOLT[Math.max(0, q)]; } } }
  for (const [id, x, y, vx, vy, a, w] of m.wp || []) { const o = G.w.get(id); if (o) { o.ex = x - o.x; o.ey = y - o.y; if (hyp(o.ex, o.ey) > 40) { o.x = x; o.y = y; o.ex = o.ey = 0; } o.vx = vx; o.vy = vy; o.ang = a; o.w = w; } }
  for (const id of m.wx || []) { const o = G.w.get(id); if (!o) continue; G.w.delete(id); o.dead = true; if (o.cv) { freeCv(o.cv); o.cv = null; } }
  if (m.wx) wrecks = wrecks.filter(w => !w.dead);
  for (const [id, x, y, vx, vy, t0, pal, f] of m.g || []) { const q = []; for (let i = 0; i < f.length; i += 6) q.push({ x: f[i], y: f[i + 1], vx: f[i + 2], vy: f[i + 3], rgb: pal[f[i + 4]], sz: f[i + 5], f: Math.random() * 6.3 }); const l = { x, y, vx, vy, t0, q, end: 0 }; G.gas.set(id, l); A.gas.push(l); }
  for (const [id, t] of m.ge || []) { const l = G.gas.get(id); if (l) l.end = t; const c = A.me.c; if (l && !c.dead) elFieldCv(c); }
  // effets
  for (const [x, y, r, age, rgb, dur, ring] of m.f || []) flashes.push({ x, y, r, t0: now - age, rgb, ...(dur ? { dur } : {}), ...(ring ? { ring: true } : {}) });
  for (const [i, lx, ly, age, v, str] of m.o || []) shocks.push({ i, lx, ly, t0: now - age, v, str });
  for (const q of m.cr || []) { delete q._n; infPCr.push(q); }
  for (const q of m.y || []) flyRocks.push(q);
  if (m.bl) bigBlobs = m.bl.map(([x, y, vx, vy, r, heat, ph]) => ({ x, y, vx, vy, r, m: r * r * r * 3, heat, ph }));
  for (const [x, y, vx, vy, life, sz] of m.sp || []) if (sparks.length < 1400) sparks.push({ x, y, vx, vy, age: 0, life, sz });
  for (const [o, f] of m.p || []) for (let i = 0; i < f.length; i += 7) particles.push({ x: f[i], y: f[i + 1], vx: f[i + 2], vy: f[i + 3], life: f[i + 4] < 0 ? Infinity : f[i + 4], max: f[i + 5], ...(f[i + 6] ? { sz: f[i + 6] } : {}), ...o });
  // la fin, une fois tout le reste à jour
  if (m.fin && !A.fin) { A.fin = now; A.win = A.ships[m.fin - 1]; if (!A.end) elEnd(A.win === A.me, elOrder().indexOf(A.me)); }
}
function netTick() { // un pas de jeu chez l'invité : tout glisse sur sa lancée entre deux nouvelles de l'hôte
  const A = elA, G = net.g, now = performance.now(); if (!G.sync || now - net.lastS > 1500) { netInput(); return; }
  wt += DT; if (G.adj) { const k = G.adj * 0.06; wt += k; G.adj -= k; }
  dynTurn(DT); B = snapshot(L, wt);
  for (const s of A.ships) { const c = s.c; if (c.dead) continue; if (!c.in && wt - c.t0 >= CRU_JUMP) c.in = true; if (!c.in) continue;
    if (s.me && wt >= A.go) elPilot(s); else { const f = s.fkT || 0; s.fk = f > s.fk ? Math.min(f, s.fk + DT / INF_FLAME_T) : Math.max(f, s.fk - DT / 0.3); s.gk += Math.max(-DT * 5, Math.min(DT * 7, (s.gmU && s.gv ? s.gv.p : 0) - s.gk)); s.go += Math.max(-DT * 3, Math.min(DT * 5, (s.gmOn ? 1 : 0) - s.go)); if (s.rv > 0 && !s.gmU) elRvFx(s); if (s.gmU && s.gv) { s.ga = Math.atan2(-s.gv.y, -s.gv.x); elGmFx(s); } }
    c.x += c.dvx * DT; c.y += c.dvy * DT; c.a += c.w * DT; if (s.ex || s.ey || s.ea) { const k = s.me ? 0.08 : 0.14; c.x += s.ex * k; c.y += s.ey * k; c.a += s.ea * k; s.ex *= 1 - k; s.ey *= 1 - k; s.ea *= 1 - k; }
    if (s.aim) { s.aimT += DT; elRay(s); } else s.on = null; }
  infLasers = infLasers.filter(l => wt - l.t0 < 0.8); for (const l of infLasers) { const c = l.el.c; if (!c.dead) l.P[0] = elNose(c); }
  for (const q of infSaws) if (!q.end) { q.x += q.hx * q.v * DT; q.y += q.hy * q.v * DT; for (const w of wrecks) if (w.cru && !w.dead && w.g && !(q.orb && w.cru === q.cid) && hyp(w.x - q.x, w.y - q.y) < w.rc + q.r) { const ca = Math.cos(w.ang), sa = Math.sin(w.ang); sawMark(q, w, (q.x - w.x) * ca + (q.y - w.y) * sa, -(q.x - w.x) * sa + (q.y - w.y) * ca); } } // (l'entaille se dessine chez lui aussi, sans attendre l'hôte)
  cruMeltTick(); elGasTick(); { const s = A.me; if (!s.c.dead) { A.g4d += Math.max(-DT * 3, Math.min(DT * 1.6, s.g4 - A.g4d)); ship.x = s.c.x; ship.y = s.c.y; elZTick(); } }
  if (!A.end && A.me.c.dead) { const n = A.ships.filter(s => !s.c.dead).length; if (n > 1) elEnd(false, n); } // (moins de deux debout : l'hôte dit qui l'emporte)
  netInput(); elCull();
}
function netInput() { // ses commandes, et ce qu'il regarde
  if (++net.n % 3) return; const A = elA, J = A.end || wt < A.go ? [] : elJets(), z = scale || baseScale, V = elVb();
  netPut({ t: 'i', j: J.map(v => [netR(v.x, 3), netR(v.y, 3), netR(v.p, 2)]), r: elRot ? 1 : 0, v: [Math.round((V[0] + V[2]) / 2), Math.round((V[1] + V[3]) / 2), Math.round((V[2] - V[0]) / 2), Math.round((V[3] - V[1]) / 2)] });
}
function netMove(fdt) { // épaves, boules de magma et cailloux : en ligne droite ; c'est l'hôte qui décide de ce qu'ils touchent
  if (!B || !inWorld()) return; if (performance.now() - net.lastS > 1500) return;
  for (const w of wrecks) { w.x += w.vx * fdt; w.y += w.vy * fdt; w.ang += w.w * fdt; if (w.ex || w.ey) { const k = Math.min(1, fdt * 8); w.x += w.ex * k; w.y += w.ey * k; w.ex *= 1 - k; w.ey *= 1 - k; } }
  for (const q of bigBlobs) { q.x += q.vx * fdt; q.y += q.vy * fdt; q.ph += fdt; q.heat = Math.max(0, q.heat - fdt / 25); }
  for (const q of flyRocks) { fall(q, ...gravity(B, q.x, q.y), fdt); q.x += q.vx * fdt; q.y += q.vy * fdt; q.a += q.w * fdt; q.hot = 0; if (B.some(b => !b.gone && hyp(b.x - q.x, b.y - q.y) < (b.h ? surfR(b, q.x - b.x, q.y - b.y) : b.r))) q.dead = true; }
  for (const s of elA.ships) if (!s.c.dead && s.c.in) elRocks(s.c);
  for (const l of infLasers) if (l.P) for (const q of flyRocks) if (lasPt(l, q.x, q.y) < q.r + 2) q.dead = true; for (const l of infSaws) if (!l.end) sawDust(l); // (pulvérisés ; l'éclat vient de l'hôte)
  if (flyRocks.some(q => q.dead)) flyRocks = flyRocks.filter(q => !q.dead);
}
