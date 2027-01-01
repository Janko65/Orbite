// ===== « Élite » en ligne : un salon, l'hôte et jusqu'à dix joueurs, chacun sur son téléphone =====
// La mise en relation passe par PeerJS (serveur public et gratuit) ; ensuite, chaque téléphone parle directement à celui de l'hôte. Celui qui
// crée le salon (l'hôte) calcule tout : astres, adversaires, tirs, points. Les autres (les invités) envoient leurs commandes, reçoivent
// l'arène environ vingt fois par seconde et la dessinent ; leur propre croiseur répond tout de suite, l'hôte corrige. Le salon reste ouvert
// d'une arène à l'autre : on peut y entrer à tout moment, on joue à l'arène suivante. Si un joueur part, un adversaire de l'ordinateur prend
// son croiseur ; si l'hôte part, chacun finit seul. Hors-ligne, rien de ce fichier ne travaille

let netBye = ''; // (parti pendant le lancement : on le dit à l'arrivée)
let net = null;                 // la liaison en cours. Hôte : { host, code, P: [les invités] } ; invité : { conn, nom (de l'hôte), room (l'état du salon) }
const netOn = () => !!net, netHost = () => !!net && net.host, netGuest = () => !!net && !net.host && !!elA && !!net.g;
const NET_LIB = ['https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js'];
const NET_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ', NET_ID = 'orbite-elite-', NET_CUT = 6000, NET_DEAD = 10000, NET_MAX = 10; // code du salon (4 lettres) ; taille d'un envoi ; silence au bout duquel l'autre est parti (ms) ; invités au plus
let elNom = ''; try { elNom = (localStorage.getItem('orbite-elite-pseudo') || '').slice(0, 12); } catch (e) {}

// ----- la liaison -----
function netScript(L0, ok) { // une bibliothèque, chargée seulement quand on en a besoin (deux adresses, au cas où)
  const one = k => new Promise((y, no) => { const s = document.createElement('script'); s.src = L0[k]; s.onload = () => ok() ? y() : no(); s.onerror = () => { s.remove(); no(); }; document.head.append(s); });
  return one(0).catch(() => one(1));
}
const netLib = () => window.Peer ? Promise.resolve() : netScript(NET_LIB, () => window.Peer);
function netPut(o, p = net) { // à p : un invité (chez l'hôte), ou l'hôte. Les longs messages partent en plusieurs morceaux, dans l'ordre
  const c = p && p.conn; if (!c || !c.open) return; const s = JSON.stringify(o);
  try { for (let k = 0; k < s.length; k += NET_CUT) c.send([k + NET_CUT >= s.length ? 1 : 0, s.slice(k, k + NET_CUT)]); } catch (e) { console.error(e); }
}
const netAll = (o, no = null) => { for (const p of net.P) if (p.ok && p !== no) netPut(o, p); }; // l'hôte, à tous
function netWire(N, conn, p) { // N : la liaison (gardée ici : un message en retard d'une ancienne liaison est ignoré) ; p : l'invité, ou N lui-même
  p.conn = conn; p.last = performance.now(); let rx = ''; const old = () => net !== N || p.conn !== conn;
  conn.on('data', d => { if (old() || !Array.isArray(d)) return; p.last = performance.now(); rx += d[1]; if (!d[0]) return; let o = null; try { o = JSON.parse(rx); } catch (e) {} rx = ''; if (o) try { netGot(o, p); } catch (e) { console.error(e); } });
  conn.on('close', () => { if (old()) return; if (N.host) netDrop(p); else netLost(); });
  conn.on('error', () => {});
}
const netShut = c => { try { if (c) c.close(); } catch (e) {} };
function netKill(N) { if (!N) return; clearInterval(N.iv); setTimeout(() => { for (const p of N.P || [N]) netShut(p.conn); try { if (N.peer) N.peer.destroy(); } catch (e) {} }, 400); }
function netLeave() { if (!net) return; const N = net; if (N.host) netAll({ t: 'bye' }); else netPut({ t: 'bye' }); net = null; netKill(N); }
document.addEventListener('visibilitychange', () => { if (net && document.visibilityState === 'visible') { const t = performance.now(); net.last = net.lastS = t; for (const p of net.P || []) p.last = t; } });
function netBeat() { // chaque seconde
  const N = net, now = performance.now(); if (!N) return;
  if (N.host) { for (const p of [...N.P]) { if (p.ok) netPut({ t: 'p' }, p); if (now - p.last > NET_DEAD) netDrop(p); } netRoom();
    try { if (N.code && N.peer && N.peer.disconnected && !N.peer.destroyed) N.peer.reconnect(); } catch (e) {} return; } // (le salon reste ouvert : si le serveur de mise en relation nous a oubliés, on se représente)
  if (!N.ok) return; netPut({ t: 'p' }); netPk(); if (now - N.last > NET_DEAD) netLost();
}
const netBot = s => { s.net = s.hu = false; s.np = null; s.lv = 2; s.nt = 0; s.gv = null; s.tgt = null; s.rv = 0; s.J = null; }; // un adversaire de l'ordinateur prend la suite
const netNote = txt => { if (elA && eliteMode) elA.note = { txt, t: performance.now() }; };
function netDrop(p) { // l'hôte : un invité est parti
  const N = net; if (!N || !N.P.includes(p)) return; N.P = N.P.filter(q => q !== p); const c = p.conn; p.conn = null; setTimeout(() => netShut(c), 300); if (!p.ok) return;
  netNote(`${p.nom} a quitté la partie`); const s = elA && elA.ships[p.k]; if (s && s.np === p) { netBot(s); netAll({ t: 'lv', k: p.k, n: p.nom }); } netRoom();
}
function netLost() { // l'invité : l'hôte est parti, on finit seul
  const N = net; if (!N) return; const txt = `${N.nom || 'L’hôte'} a fermé le salon`, g = !!N.g; if (N.conn && N.conn.open) netPut({ t: 'bye' }); net = null; netKill(N);
  if (!elA || !eliteMode) { if (N.ui) N.ui.bad(`${txt}.`); else netBye = txt; return; } if (N.ui) N.ui.close();
  netNote(txt); for (const s of elA.ships) if (s.net) netBot(s); if (g) netSolo();
}
function netSolo() { // l'invité reprend le calcul de l'arène, d'après ce qu'il en a reçu
  const D = L._dyn; for (const k in D.h) { if (D.gone[k] || L.planets[k].star) continue; const p = L.planets[k]; D.hv = D.hv || {}; if (!D.hv[k]) D.hv[k] = new Array(PROF_N).fill(0); if (!(D.rc[k] >= 0)) D.rc[k] = 1; if (!(D.rmax[k] >= 0)) D.rmax[k] = p.r; if (!(D.m[k] >= 0)) D.m[k] = bodyMass(p); }
  elA.pr = []; for (const s of elA.ships) { s.ptb = Math.round(elScore(s) / armMul(s.arm)); s.ex = s.ey = s.ea = 0; s.sv = null; s.md = s.arm.find(w => w !== 4); if (!s.me) { s.gmOn = s.gmU = false; s.aim = false; s.ch = null; s.cd = Math.max(s.cd, wt + 2); } }
  infLasers = []; infSaws = []; B = snapshot(L, wt);
}
function netGot(m, p) {
  const N = net; if (m.t === 'p') return;
  if (N.host) { // ===== chez l'hôte : p, l'invité qui parle
    if (m.t === 'bye') { netDrop(p); return; } if (m.t === 'hi') { if (!p.ok) netMeet(p, m); return; } if (!p.ok) return;
    if (m.t === 'pk') { p.pick = netPick(m.pick); netRoom(); return; } if (m.t === 're') { p.rdy = !!m.r; netRoom(); return; }
    if (m.t === 'i') { p.j = m.j; p.jT = performance.now(); if (m.v) p.v = m.v; const s = elA && elA.ships[p.k]; if (s && s.np === p) s.rot = !!m.r; return; }
    const s = elA && elA.ships[p.k]; if (!s || s.np !== p || !p.h || wt < elA.go) return; if (m.t === 'f' || m.t === 'b') elPress(s, s.arm[m.t === 'b' ? 1 : 0]); else if (m.t === 'g') elGammaPress(s); return; }
  // ===== chez l'invité
  if (m.t === 'bye') { netLost(); return; }
  if (m.t === 'no') { const u = N.ui; net = null; netKill(N); if (u) u.no(m); return; }
  if (m.t === 'hi') { N.nom = String(m.nom || 'L’hôte').slice(0, 12); N.ok = true; if (N.ui) N.ui.salon(); return; }
  if (m.t === 'room') { N.room = m; if (N.ui) N.ui.draw(); return; }
  if (m.t === 'lv') { const s = elA && N.g && elA.ships[m.k]; if (s && s.net) netBot(s); netNote(`${String(m.n).slice(0, 14)} a quitté la partie`); return; }
  if (m.t === 'go') { if (!elA && screen === 'home' && !homeTr) { if (N.ui) N.ui.close(); homeP = homePage = 2; elLaunch(); } return; }
  if (m.t === 'start') { N.start = m; N.rdy = false; if (N.ui) N.ui.close(); document.querySelectorAll('.modal').forEach(e => e.remove()); homeTr = null; homeUiA = 1; elPx = []; elStart(m); return; }
  if (m.t === 's' && N.g && elA) netApply(m);
}
function netMeet(p, m) { // l'hôte accueille un nouveau
  const N = net, no = (w, x) => { netPut({ t: 'no', w, ...x }, p); const c = p.conn; N.P = N.P.filter(q => q !== p); p.conn = null; setTimeout(() => netShut(c), 600); };
  if (m.v !== APP_VERSION) return no('v', { v: APP_VERSION }); if (N.P.filter(q => q.ok).length >= NET_MAX) return no('plein');
  const b = String(m.nom || 'Joueur').trim().slice(0, 12) || 'Joueur', on = [elNom, ...N.P.filter(q => q.ok).map(q => q.nom)]; let n = b; for (let k = 2; on.includes(n); k++) n = `${b.slice(0, 10)} ${k}`; // (deux fois le même pseudo : un numéro)
  p.nom = n; p.pick = netPick(m.pick); p.ok = true; p.rdy = true; netPut({ t: 'hi', nom: elNom }, p); netNote(`${n} a rejoint le salon`); netRoom();
}
const netHold = () => !!net && !net.host && !net.start; // l'invité attend l'arène de l'hôte, dans le noir
const netReplayTxt = () => net ? 'Salon' : '';
const netMine = () => ({ ...elMine(), w: armMine() });
function netPick(o) { const q = o || {}, n = (v, l) => Number.isInteger(v) && v >= 0 && v < l.length ? v : 0; return { m: n(q.m, CRU_MODELS), pal: n(q.pal, EL_PAL), sk: n(q.sk, EL_SKIN), las: n(q.las, EL_LASER), w: armPair(q.w) }; }
function netPk() { const N = net; if (!N || N.host || !N.ok) return; const q = netPick(netMine()), k = JSON.stringify(q); if (k !== N.pk) { N.pk = k; netPut({ t: 'pk', pick: q }); } } // il a changé de croiseur
// ----- le salon -----
const netHum = () => net && net.host ? 1 + net.P.filter(p => p.ok).length : 1; // combien de joueurs, hôte compris
const netCan = () => !elA || !!elA.fin || !elA.ships.some(s => s.hu && !s.c.dead); // l'arène suivante peut partir : plus aucun joueur ne se bat
function netRoom() { // l'hôte : l'état du salon, à chacun, quand il change (0 : prêt ; 1 : en plein combat ; 2 : encore sur l'écran de fin)
  const N = net; if (!N || !N.host) return; const st = (s, r) => elA && s && s.hu && !s.c.dead && !elA.fin ? 1 : r ? 0 : 2;
  const l = [[elNom, netPick(netMine()), st(elA && elA.me, !elA || !!N.ui)], ...N.P.filter(p => p.ok).map(p => [p.nom, p.pick, st(elA && p.h && elA.ships[p.k], p.rdy)])];
  N.room = { t: 'room', l, a: elSet.a, d: elSet.d, n: elSet.n, go: netCan() }; const j = JSON.stringify(N.room); for (const p of N.P) if (p.ok && p.rm !== j) { p.rm = j; netPut(N.room, p); } if (N.ui) N.ui.draw();
}
function netLaunch() { // l'hôte lance : la première fois avec le décollage, ensuite tout de suite
  const N = net; if (!N || !N.host || homeTr || !netCan() || !N.P.some(p => p.ok)) return; if (N.ui) N.ui.close();
  if (elA && eliteMode && screen === 'game') elStart(); else { netAll({ t: 'go' }); homeP = homePage = 2; elLaunch(); }
}
function netQuit() { // « Accueil » : pour l'hôte, c'est fermer le salon à tout le monde
  if (netHost() && net.P.some(p => p.ok)) confirmBox('Tu es l’hôte : retourner à l’accueil ferme le salon pour tous les joueurs.', elQuit, 'Fermer le salon'); else elQuit();
}
function netPress(k) { if (netGuest()) netPut({ t: k }); else if (k === 'f' || k === 'b') elPress(elA.me, elA.me.arm[k === 'b' ? 1 : 0]); else elGammaPress(elA.me); }
const netJets = s => s.np && s.np.j && performance.now() - s.np.jT < 1500 ? s.np.j.map(([x, y, p]) => ({ x, y, p })) : [];
const netPop = (s, n, txt) => { if (netHost() && s.np && s.np.h) s.np.h.pops.push([n, txt]); };
function netHud(txt, now, hy) { // qui arrive, qui part, qui attend
  const A = elA; let t = '', al = 1; if (A.note && now - A.note.t < 5000) { t = A.note.txt; al = Math.min(1, (5000 - (now - A.note.t)) / 600); }
  else if (netGuest() && now - net.lastS > 1500 && !A.fin) t = 'Connexion en attente…'; else if (net && A.end && !net.ui) t = net.host ? (netCan() ? 'Salon : lance l’arène suivante' : 'Des joueurs se battent encore') : netCan() ? `${net.nom} va lancer l’arène suivante` : '';
  if (!t) return; ctx.globalAlpha = al; txt(t, W / 2, hy + (A.end ? 24 : 46 + 18 * A.pops.length), `700 13px ${FONT}`, '#9fdcff'); ctx.globalAlpha = 1;
}
// le lien du QR code : la page du jeu, suivie du code du salon. L'appli installée d'abord : Android peut l'ouvrir directement ; s'il ouvre quand
// même le navigateur, la page renvoie vers l'appli (netToApp). Sans appli, on joue dans le navigateur. Sur iPhone, aucun lien ne peut ouvrir une
// appli de l'écran d'accueil (Apple ne le permet pas) : la page l'explique, et l'appli a son propre lecteur de QR code
const netUrl = code => `${location.origin}${location.pathname.replace(/index\.html$/, '')}?salon=${code}`, netCode = t => { const m = String(t || '').trim().match(/(?:[?#&]salon=|^)([A-Za-z]{4})(?:&|$)/); return m ? m[1].toUpperCase() : null; };
const netIsApp = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true, netAndroid = () => /Android/i.test(navigator.userAgent), netIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
async function netHasApp() { try { return netAndroid() && !!navigator.getInstalledRelatedApps && (await navigator.getInstalledRelatedApps()).length > 0; } catch (e) { return false; } } // Orbite est-elle installée sur ce téléphone ? (Android)
function netToApp(code) { const u = netUrl(code); location.href = `intent://${u.replace(/^https?:\/\//, '')}#Intent;scheme=${location.protocol.slice(0, -1)};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url=${encodeURIComponent(u + '&nav=1')};end`; } // l'appli, ou à défaut le salon dans le navigateur
function netLink() { // le jeu vient d'être ouvert par ce lien
  const q = location.search + location.hash; if (!/[?#&]salon=[A-Za-z]{4}(&|$)/.test(q)) return; const code = netCode(q), nav = /[?&]nav=1/.test(q); if (screen !== 'home') { location.reload(); return; } // (en pleine partie : on repart de l'accueil)
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  if (homeTr) return; document.querySelectorAll('.modal').forEach(e => e.remove()); homeP = homePage = 2; setLastMode('elite'); elPlay(nav ? 'nav' : 'lien', code);
}
setTimeout(netLink, 600); window.addEventListener('hashchange', netLink);

// ----- « Jouer » : le pseudo, puis hors-ligne ou en ligne (créer un salon, ou en rejoindre un), et le salon lui-même -----
function elPlay(page = '', code0 = '') {
  if (page !== 'salon') netLeave(); const mc = modeColors(), a = mc.lv.rgb, b = mc.inf.rgb, st = 'width:100%;min-height:50px;font-size:16px;font-weight:800;border-radius:16px;', pri = st + `border:0;color:#000;background:linear-gradient(100deg,rgb(${a}),rgb(${b}))`, sec = st + 'background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18);color:#fff', fld = 'width:100%;box-sizing:border-box;min-height:48px;padding:0 14px;font-size:17px;font-weight:700;color:#fff;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.22);border-radius:14px;outline:none;font-family:inherit';
  modal((box, close) => {
    box.style.cssText += `;width:min(100%,340px);padding:18px 16px 16px;gap:12px;background:linear-gradient(150deg,rgba(${a},.24),rgba(12,14,22,.97) 45%,rgba(12,14,22,.97) 60%,rgba(${b},.24));border:1px solid rgba(${b},.45)`;
    let draw = null, inS = false, scan = 0; const show = (...k) => { draw = null; inS = false; scan++; box.innerHTML = ''; box.append(...k.filter(Boolean)); box.scrollTop = 0; }, head = t => el('div', { style: 'font-size:17px;font-weight:800' }, t), note = (t, c = 'rgba(255,255,255,.65)') => el('div', { style: `font-size:13px;line-height:1.4;color:${c}` }, t);
    const nom = el('input', { type: 'text', maxlength: 12, placeholder: 'Ton pseudo', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', value: elNom, style: fld });
    const keep = () => { elNom = nom.value.trim().slice(0, 12); try { localStorage.setItem('orbite-elite-pseudo', elNom); } catch (e) {} return elNom; };
    const ask = () => { if (keep()) return true; nom.style.borderColor = '#ff6a5a'; nom.focus(); return false; };
    const save = () => { try { localStorage.setItem('orbite-elite-reglages', JSON.stringify(elSet)); } catch (x) {} if (inS) netRoom(); };
    const css = el('style', {}, '.elr{display:block;width:100%;height:34px;margin:0;padding:0;background:none;border:0;outline:none;-webkit-appearance:none;appearance:none;touch-action:none}.elr::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:rgba(255,255,255,.22)}.elr::-moz-range-track{height:6px;border-radius:3px;background:rgba(255,255,255,.22)}.elr::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;margin-top:-10px;border-radius:13px;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.6)}.elr::-moz-range-thumb{width:26px;height:26px;border-radius:13px;background:#fff;border:0}');
    const slide = (t, k, min, max, f) => { const v = el('span', { style: 'color:#fff;font-weight:800' }, f(elSet[k])), r = el('input', { type: 'range', class: 'elr', style: 'width:100%;height:34px;min-height:0;margin:0;padding:0;border:0;background:none;box-sizing:border-box', min, max, step: 1, value: elSet[k], 'aria-label': t, oninput: e => { elSet[k] = +e.target.value; v.textContent = f(elSet[k]); save(); } });
      return el('div', {}, el('div', { style: 'display:flex;justify-content:space-between;font-size:13px;color:rgba(255,255,255,.65)' }, el('span', {}, t), v), r); }; // un réglage à curseur, gardé en mémoire
    const pic = {}, map = k => pic[k] || (pic[k] = elArMini(k, 58, 58)), ply = q => q.n ? `${q.n} joueurs, imposé` : 'Nombre de joueurs libre';
    const card = (k, on, f, more, no) => { const q = EL_AR[k]; return el('button', { style: `width:100%;display:flex;align-items:center;gap:12px;text-align:left;padding:8px 12px 8px 8px;border-radius:16px;color:#fff;background:${on ? 'rgba(135,206,250,.18)' : 'rgba(255,255,255,.06)'};border:1px solid ${on ? '#87cefa' : 'rgba(255,255,255,.18)'}${no ? ';opacity:.4' : ''}`, onclick: no ? () => {} : f }, map(k),
      el('div', { style: 'flex:1;min-width:0' }, el('div', { style: 'font-size:15px;font-weight:800' }, q ? q.nom : 'Aléatoire'), el('div', { style: 'font-size:12px;line-height:1.3;font-weight:500;color:rgba(255,255,255,.65);margin-top:2px' }, no ? `Vous êtes trop nombreux : ${q.n} joueurs au plus` : q ? q.txt : 'Une autre arène à chaque bataille'), q ? el('div', { style: `font-size:11.5px;font-weight:700;margin-top:3px;color:${q.n ? '#ffd60a' : '#9fdcff'}` }, ply(q)) : null), more ? el('div', { style: 'font-size:22px;color:rgba(255,255,255,.5)' }, '›') : null); };
    const arenes = f => { const hum = netHum(); show(head('Choisir l’arène'), ...[-1, ...EL_AR.keys()].map(k => card(k, elSet.a === k, () => { elSet.a = k; f(); save(); }, false, k >= 0 && EL_AR[k].n && EL_AR[k].n < hum)), el('button', { style: sec, onclick: f }, '‹  Retour')); };
    const nbj = () => { const q = EL_AR[elSet.a]; if (q && q.n) return el('div', { style: 'display:flex;justify-content:space-between;font-size:13px;color:rgba(255,255,255,.65);padding:4px 0' }, el('span', {}, 'Nombre de joueurs'), el('span', { style: 'color:#ffd60a;font-weight:800' }, `${q.n}, imposé`)); return slide('Nombre de joueurs', 'n', 1, EL_FOES[1] + 1, x => x > 1 ? String(x) : 'Aléatoire'); };
    const home = () => show(css, head('Élite'), note('Pseudo (affiché dans le classement)'), nom, slide('Difficulté', 'd', 0, 2, x => EL_DIF[x]), nbj(), note('Arène'), card(elSet.a, false, () => arenes(home), true), el('button', { style: sec, onclick: () => { keep(); clearInterval(watch); close(); elTrn = true; elLaunch(); } }, 'Entraînement'), el('button', { style: pri, onclick: () => { if (ask()) line(); } }, 'En ligne'), el('button', { style: sec, onclick: () => { if (ask()) { clearInterval(watch); close(); elTrn = false; elLaunch(); } } }, 'Hors-ligne'));
    const back = (f, t = '‹  Retour') => el('button', { style: sec, onclick: () => { netLeave(); f(); } }, t);
    const bad = t => { netLeave(); show(head('En ligne'), note(t, '#ffb4a8'), back(line)); };
    // ce que la liaison peut demander à cette fenêtre
    const ui = { bad, draw: () => { if (draw) draw(); }, close: () => { clearInterval(watch); scan++; if (net && net.ui === ui) net.ui = null; close(); }, salon: () => salon(),
      no: m => { if (m.w === 'plein') { bad(`Le salon est complet (${NET_MAX + 1} joueurs).`); return; } const old = m.v > APP_VERSION; let once = false; try { once = sessionStorage.getItem('orbite-maj') === String(m.v); if (old && !once) sessionStorage.setItem('orbite-maj', m.v); } catch (e) { once = true; }
        if (old && !once && cur) { show(head('En ligne'), note('Mise à jour du jeu, puis retour au salon…')); (async () => { try { const r = await navigator.serviceWorker.getRegistration(); if (r) await r.update(); } catch (e) {} setTimeout(() => location.replace(netUrl(cur) + (netIsApp() ? '' : '&nav=1')), 3500); })(); return; } // (il a une version plus ancienne que l'hôte : elle se met à jour, une seule fois)
        bad(old ? `Ton jeu n’est pas à jour (version ${APP_VERSION}, l’hôte a la ${m.v}). Ferme-le puis rouvre-le.` : `Le jeu de l’hôte n’est pas à jour (version ${m.v}, tu as la ${APP_VERSION}). Il doit le fermer puis le rouvrir.`); } };
    let cur = code0; const line = () => { const code = el('input', { type: 'text', maxlength: 4, placeholder: 'CODE', autocomplete: 'off', autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false', style: fld + ';text-align:center;letter-spacing:8px;text-transform:uppercase' });
      const ok = () => { const c = netCode(code.value); if (c) join(c); else { code.style.borderColor = '#ff6a5a'; code.focus(); } }; code.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
      show(head('En ligne'), note(`Crée un salon : jusqu’à ${NET_MAX} joueurs te rejoignent en scannant son QR code.`), el('button', { style: pri, onclick: create }, 'Créer un salon'), note('Ou rejoins celui d’un ami :'), el('button', { style: sec, onclick: lire }, 'Scanner son QR code'), code, el('button', { style: sec, onclick: ok }, 'Rejoindre avec le code'), back(home)); };
    const wait = t => show(head('En ligne'), note(t), back(line));
    const lire = () => { const v = el('video', { playsinline: '', muted: '', autoplay: '', style: 'width:100%;aspect-ratio:1;object-fit:cover;border-radius:16px;background:#000' }), t = note('Vise le QR code affiché sur le téléphone de l’hôte.'); v.muted = true; show(head('Scanner'), v, t, back(line)); const id = scan, on = () => scan === id && box.isConnected;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { t.textContent = 'L’appareil photo n’est pas disponible ici. Entre le code à 4 lettres.'; return; }
      qrScan(v, x => { const c = /[?#&]salon=/.test(x) && netCode(x); if (!c) { t.textContent = 'Ce QR code n’est pas celui d’un salon Orbite.'; return false; } join(c); return true; }, on).catch(e => { if (on()) t.textContent = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'Autorise l’appareil photo pour scanner, ou entre le code à 4 lettres.' : 'Impossible d’utiliser l’appareil photo. Entre le code à 4 lettres.'; }); };
    const mk = host => (net = { host, conn: null, peer: null, nom: '', code: '', P: host ? [] : null, room: null, last: performance.now(), lastS: 0, g: null, start: null, rdy: false, ok: host, ui, iv: setInterval(netBeat, 1000) }), fail = 'Connexion impossible. Vérifie que tu as internet, puis réessaie.';
    const create = async () => { const N = mk(true); wait('Ouverture du salon…'); try { await netLib(); } catch (e) { if (net === N) bad(fail); return; } if (net !== N) return;
      const open = n => { const code = Array.from({ length: 4 }, () => NET_ABC[elInt(NET_ABC.length)]).join(''), P = N.peer = new Peer(NET_ID + code);
        P.on('open', () => { if (net !== N || N.code) return; N.code = code; salon(); });
        P.on('connection', c => { if (net !== N) { netShut(c); return; } const p = { conn: null, nom: '', pick: null, ok: false, rdy: false, k: -1, j: null, jT: 0, v: null, h: null, last: 0 }; N.P.push(p); netWire(N, c, p); });
        P.on('error', e => { if (net !== N || N.code) return; if (e && e.type === 'unavailable-id' && n < 5) { try { P.destroy(); } catch (x) {} open(n + 1); } else bad(fail); }); }; open(0); };
    const join = async code => { cur = code; const N = mk(false); wait(`Recherche du salon ${code}…`); try { await netLib(); } catch (e) { if (net === N) bad(fail); return; } if (net !== N) return;
      const P = N.peer = new Peer(); setTimeout(() => { if (net === N && !N.ok) bad('Pas de réponse. Vérifie le code, et la connexion des deux téléphones, puis réessaie.'); }, 20000);
      P.on('open', () => { if (net !== N || N.conn) return; const c = P.connect(NET_ID + code, { reliable: true, serialization: 'json' }); netWire(N, c, N); c.on('open', () => netPut({ t: 'hi', v: APP_VERSION, nom: elNom, pick: netMine() })); });
      P.on('error', e => { if (net !== N || N.ok) return; bad(e && e.type === 'peer-unavailable' ? `Le salon ${code} n’existe pas, ou il est fermé.` : fail); }); };
    const lien = () => show(head('Rejoindre le salon'), elNom ? null : note('Choisis ton pseudo : il s’affiche dans le salon et le classement.'), elNom ? null : nom, el('button', { style: pri, onclick: () => { if (elNom || ask()) join(code0); } }, `Rejoindre le salon ${code0}`), back(home));
    const appli = () => { show(head('Rejoindre le salon'), note('Orbite est installée sur ce téléphone.'), el('button', { style: pri, onclick: () => netToApp(code0) }, 'Ouvrir l’appli Orbite'), el('button', { style: sec, onclick: () => { if (elNom) join(code0); else lien(); } }, 'Continuer dans le navigateur'), note('Pour que les QR codes ouvrent toujours l’appli : Paramètres du téléphone › Applis › Orbite › Ouvrir par défaut › Ouvrir les liens compatibles.')); netToApp(code0); }; // (elle s'ouvre toute seule si le navigateur le permet, sinon d'un appui)
    const iphone = () => { lien(); box.append(el('div', { style: 'padding:11px 13px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);font-size:12.5px;line-height:1.45;color:rgba(255,255,255,.75)' }, el('b', { style: 'color:#fff' }, 'Orbite est sur ton écran d’accueil ? '), 'Sur iPhone, l’appareil photo ne peut pas l’ouvrir. Ouvre-la, puis Élite › Jouer › En ligne › Scanner son QR code, ou entre le code ', el('b', { style: 'color:#fff' }, code0), '.')); };
    const lienPage = async () => { const app = netIsApp(); if (!app && page === 'lien') { if (netIos()) { iphone(); return; } wait(`Ouverture du salon ${code0}…`); const k = scan, has = await netHasApp(); if (scan !== k || !box.isConnected) return; if (has) { appli(); return; } } if (elNom) join(code0); else lien(); };
    const salon = () => { // ===== le salon : le QR code (chez l'hôte), les joueurs, l'arène à venir, le départ
      const N = net; if (!N) return; N.ui = ui; if (!N.host) { N.rdy = true; netPut({ t: 're', r: 1 }); netPk(); } const inA = !!elA && eliteMode && screen === 'game';
      const list = el('div', { style: 'display:flex;flex-direction:column;gap:5px' }), cnt = el('span', { style: 'font-size:12.5px;font-weight:800;color:#9fdcff' }), info = note(''), hum = note('', '#ffd60a'), go = N.host ? el('button', { style: pri, onclick: netLaunch }) : el('div', { style: `font-size:14px;font-weight:800;text-align:center;padding:12px 6px;border-radius:16px;background:rgba(${b},.16);border:1px solid rgba(${b},.35)` }); let k0 = '';
      const top = N.host ? el('div', { style: 'display:flex;flex-direction:column;align-items:center;gap:8px' }, qrCanvas(netUrl(N.code), 196), el('div', { style: 'font-size:12.5px;line-height:1.4;text-align:center;color:rgba(255,255,255,.7)' }, 'Fais scanner ce QR code, ou donne ce code :'), el('div', { style: 'font-size:30px;font-weight:800;letter-spacing:8px;padding-left:8px;line-height:1;user-select:text;-webkit-user-select:text' }, N.code)) : null;
      show(css, el('div', { style: 'display:flex;justify-content:space-between;align-items:baseline' }, head(N.host ? 'Ton salon' : `Salon de ${N.nom}`), cnt), top, list, N.host ? card(elSet.a, false, () => arenes(salon), true) : null, N.host ? hum : null, N.host ? slide('Difficulté', 'd', 0, 2, x => EL_DIF[x]) : null, N.host ? nbj() : null, info, el('button', { style: sec + ';min-height:44px;font-size:14px', onclick: elPicker }, 'Choisir son croiseur'),
        inA ? el('button', { style: sec, onclick: () => ui.close() }, '‹  Retour à l’arène') : back(N.host ? home : line, N.host ? 'Fermer le salon' : 'Quitter le salon'),
        el('div', { style: 'position:sticky;bottom:-16px;z-index:2;margin:0 -16px -16px;padding:10px 16px 16px;background:rgba(12,14,22,.96)' }, go)); // (le départ reste sous le pouce, même quand la liste est longue)
      inS = true; draw = () => { const R = N.room; if (net !== N || !R) return; const k = JSON.stringify(R) + netCan(); if (k === k0) return; k0 = k; const n = R.l.length, q = EL_AR[R.a];
        cnt.textContent = `${n} / ${NET_MAX + 1}`; list.replaceChildren(...R.l.map(([x, p, s], i) => el('div', { style: 'display:flex;align-items:center;gap:10px;padding:5px 10px 5px 6px;border-radius:12px;background:rgba(255,255,255,.06)' }, elShipPic(0, 50, 24, p), el('b', { style: `flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;color:rgb(${EL_LASER[p.las]})` }, x), i ? null : el('span', { style: 'font-size:11px;font-weight:800;color:#ffd60a' }, 'Hôte'), el('span', { style: `font-size:11.5px;font-weight:700;color:${s === 1 ? '#ffb45a' : s ? 'rgba(255,255,255,.5)' : '#30d158'}` }, s === 1 ? 'En combat' : s ? 'Dans l’arène' : 'Prêt'))));
        const tot = q && q.n ? q.n : Math.max(R.n, n), bots = tot - n; info.textContent = `${N.host ? '' : `Arène : ${q ? q.nom : 'aléatoire'} · difficulté : ${EL_DIF[R.d].toLowerCase()}. `}${R.n > 1 || (q && q.n) ? bots > 0 ? `${bots} place${bots > 1 ? 's' : ''} libre${bots > 1 ? 's' : ''} : ${bots > 1 ? 'des adversaires' : 'un adversaire'} de l’ordinateur.` : 'Que des joueurs, aucun adversaire de l’ordinateur.' : 'Les places libres sont pour l’ordinateur, en nombre aléatoire.'}`;
        if (N.host) { hum.textContent = q && q.n && q.n < n ? `Vous êtes ${n}, cette arène est limitée à ${q.n} : une autre sera tirée au sort.` : ''; hum.style.display = hum.textContent ? '' : 'none'; const ok = n > 1 && netCan(); go.disabled = !ok; go.style.opacity = ok ? 1 : 0.45; go.textContent = n < 2 ? 'En attente de joueurs…' : !netCan() ? 'Des joueurs se battent encore…' : inA ? 'Lancer l’arène suivante' : 'Lancer la partie'; }
        else go.textContent = R.go ? `${N.nom} va lancer la partie…` : 'Une bataille est en cours : tu joues à la suivante'; };
      if (N.host) netRoom(); draw(); };
    const watch = setInterval(() => { if (inS && net) netPk(); if (box.isConnected) return; clearInterval(watch); scan++; const N = net; if (!N || N.ui !== ui) return; N.ui = null; if (screen !== 'home' || homeTr) return; if (N.host ? N.code : N.ok) elPlay('salon'); else netLeave(); }, 300); // fenêtre refermée : avant d'être dans un salon, on annule ; dans un salon, il reste ouvert (on le quitte avec son bouton)
    if (page === 'salon') salon(); else if (page) lienPage(); else home();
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
  net.start = null; net.rdy = false;
  if (!net.host) { net.g = { w: new Map(), gas: new Map() }; net.lastS = performance.now(); net.n = 0; A.score = 0; return; }
  net.memo = null; const S0 = A.ships.map(s => ({ p: s.pk, x: s.c.x, y: s.c.y, a: s.c.a, t: s.c.t0, lv: s.lv, h: s.me ? elNom : s.net ? s.nom : 0 }));
  for (const p of net.P) { p.h = null; p.rdy = false; p.v = null; p.j = null; const me = A.ships.find(s => s.np === p); if (!me) { p.k = -1; continue; } p.k = me.k;
    p.h = { n: p.k % 3, w: new Map(), id: 0, D: {}, A: {}, st: {}, rot: {}, np: L.planets.length, pops: [], evs: [], belt: {}, ring: {}, gas: new Map(), dead: new Set(), c: A.ships.map(s => s.c.cells), blob: 0, mg: '', F: netFx() };
    netPut({ t: 'start', ar: A.ar, k: p.k, planets: P0, belts, s: S0 }, p); }
  netRoom();
}
const netFx = () => ({ f: [], o: [], cr: [], y: [], sp: [], p: [] }); // les effets nés depuis le dernier envoi
function netRuns(cells, base) { // des cases de croiseur : triées, par suites ; à part, celles dont la couleur n'est pas celle d'origine
  const L0 = cells.map(([i, j, c]) => [netKey(i, j), c]).sort((a, b) => a[0] - b[0]), r = [], x = {}; let p = 0;
  L0.forEach(([k, c], n) => { if (n && k === L0[n - 1][0] + 1) r[r.length - 1]++; else { r.push(k - p, 1); } p = k; if (base.get(k) !== c) (x[c] = x[c] || []).push(n); }); return [r, x];
}
function netCells([r, x], base) { const o = []; let p = 0; for (let n = 0; n < r.length; n += 2) { p += r[n]; for (let q = 0; q < r[n + 1]; q++) { const k = p + q; o.push([Math.floor(k / 1000), k % 1000, base.get(k) || '120,124,132']); } p += r[n + 1] - 1; } for (const c in x) for (const n of x[c]) if (o[n]) o[n][2] = c; return o; }

// ----- l'hôte : après chaque pas de jeu, ce qui a changé -----
function netFresh(a, f) { for (let k = a.length - 1; k >= 0 && !a[k]._n; k--) { a[k]._n = 1; f(a[k]); } } // les derniers arrivés d'une liste
const NET_PK = ['rgb', 'c', 'grav', 'slide', 'tide', 'tb', 'chunk', 'rk', 'mdust', 'seam', 'cru', 'rs', 'free', 'dust', 'nq', 'wait', 'magma', 'bo'];
function netSend() { // les effets nés à ce pas : ramassés une seule fois, pour tous ; puis chacun reçoit à son tour (un tiers des invités à chaque pas)
  const P = net.P.filter(p => p.ok && p.h); if (!P.length) return; const F = netFx();
  netFresh(flashes, q => F.f.push(q)); netFresh(shocks, q => F.o.push(q)); netFresh(infPCr, q => F.cr.push(JSON.parse(netN(q)))); netFresh(flyRocks, q => F.y.push(q)); netFresh(particles, q => { if (!(q.loc || q.ae || q.ring || q.g4 || q.life <= 0)) F.p.push(q); }); F.sp = net.sk || []; net.sk = [];
  net.memo = { D: {}, h: {}, a: {} }; for (const p of P) { for (const k in F) if (F[k].length) { const l = p.h.F[k]; for (const q of F[k]) l.push(q); if (l.length > 6000) p.h.F[k] = l.slice(-4000); } netSendTo(p, p.h); } net.memo = null;
}
function netSendTo(p, H) {
  const A = elA, D = L._dyn, now = performance.now(), n = ++H.n, K = p.k, me = A.ships[K], V = p.v || [me.c.x, me.c.y, 420, 820], M = net.memo;
  const near = (x, y, m = 0) => Math.abs(x - V[0]) < V[2] + m && Math.abs(y - V[1]) < V[3] + m;
  if (n % 3) return; const dc = p.conn && p.conn.dataChannel; if (dc && dc.bufferedAmount > 200000) return; // (liaison encombrée : on attend qu'elle se vide)
  const m = { t: 's', T: netR(wt, 3) }, add = (k, v) => { (m[k] = m[k] || []).push(v); };
  // croiseurs
  m.s = A.ships.map((s, k) => { const c = s.c; if (c.dead) { if (!H.dead.has(k) && s.deadT !== undefined) { H.dead.add(k); add('x', [k, netR(s.deadT, 2)]); } return 0; } if (k !== K && n % 12 && !near(c.x, c.y, 500)) return 0;
    const q = [netR(c.x), netR(c.y), netR(c.a, 3), netR(c.dvx, 2), netR(c.dvy, 2), netR(c.w, 3), (s.aim ? 1 : 0) | (s.hit !== null ? 2 : 0) | (s.gmOn ? 4 : 0) | (s.gmU ? 8 : 0) | (c.suck ? 16 : 0) | (s.sv ? 32 : 0) | s.z << 6 | s.md << 10, netR(s.fk, 2), netR(s.fb, 2), s.gv ? netR(s.gv.x, 2) : 0, s.gv ? netR(s.gv.y, 2) : 0, s.gv ? netR(s.gv.p, 2) : 0, s.ch === null ? 0 : netR(s.ch, 2), netR(s.aimT, 2)]; while (q.length > 7 && !q[q.length - 1]) q.pop(); return q; });
  m.me = [me.g4, netR(me.gm, 3), netR(me.rl[me.arm[0]], 2), Math.round(me.pts), me.bo === undefined ? -9 : netR(me.bo, 2), netR(me.rl[me.arm[1]], 2)]; if (A.pr.length) m.pr = armNet();
  if (n % 60 === 0) { m.k = A.ships.map(s => [Math.round(s.me ? A.score : s.pts), s.g4, netR(s.gm, 2)]); m.b = netR(beltClk, 2); }
  if (H.evs.length) { m.ev = H.evs; H.evs = []; }
  if (H.z) { m.z = H.z; H.z = null; } // ce que l'invité a fait (statistiques)
  if (H.pops.length) { m.po = H.pops; H.pops = []; }
  if (A.sd && !H.sd) { H.sd = true; m.sd = netR(A.sdT, 2); }
  if (A.fin && !H.fin) { H.fin = true; m.fin = 1 + A.ships.indexOf(A.win); m.k = A.ships.map(s => [Math.round(s.me ? A.score : s.pts), s.g4, netR(s.gm, 2)]); }
  A.ships.forEach((s, k) => { if (s.sh && s.sh !== s.shN) { s.shN = s.sh; add('sh', [k, Math.round(s.sh.lx), Math.round(s.sh.ly), s.sh.up ? 1 : 0]); }
    if (!s.c.dead && s.c.cells !== H.c[k] && ((H.zo = H.zo || {})[k] !== s.z || n % 24 === 0 || (n % 12 === 0 && near(s.c.x, s.c.y, 200)))) { H.c[k] = s.c.cells; H.zo[k] = s.z; add('c', [k, ...netRuns(s.c.cells, s.base)]); } });
  A.ships.forEach((s, k) => { const o = H.ht || (H.ht = {}); if (!s.c.dead && s.heatN && o[k] !== s.heatN) { o[k] = s.heatN; add('ht', [k, s.heat.map(h => [netR(h.lx), netR(h.ly), h.R, h.sd, netR(h.t0, 2)])]); } }); // (la coque en fusion autour d'un trou)
  for (const l of infLasers) if (l.el && l.P) add('l', [l.el.k, netR(l.t0, 3), l.P.flat().map(v => Math.round(v))]);
  for (const q of infSaws) add('q', [q.k, netR(q.t0, 3), netR(q.x), netR(q.y), netR(q.hx, 3), netR(q.hy, 3), Math.round(q.v), netR(q.r), q.end ? netR(q.end, 2) : 0, q.orb || 0]);
  // astres : nouveaux morceaux, trajectoires (seulement quand elles s'écartent de ce que l'invité prolonge), rotations, état, profils
  if (L.planets.length > H.np) { m.pl = L.planets.slice(H.np); H.np = L.planets.length; }
  const slow = n % 90 === 0, mid = n % 9 === 0, here = L.planets.map((_, i) => { const b = B[i]; return !!b && !b.gone && near(b.x, b.y, b.r * 2 + 350); });
  if (mid) {
    for (const k in D.st) { if (D.gone[k]) continue; const s = D.st[k], o = H.st[k], t = wt - s.t, x = s.x + s.vx * t, y = s.y + s.vy * t, e = here[k] ? 0.5 : slow ? 4 : 40; if (o && hyp(o[0] + o[2] * (wt - o[4]) - x, o[1] + o[3] * (wt - o[4]) - y) < e) continue; add('st', [+k, ...(H.st[k] = [netR(x), netR(y), netR(s.vx, 2), netR(s.vy, 2), netR(wt, 3)])]); }
    if (D.rot) for (const k in D.rot) { if (D.gone[k]) continue; const v = D.rot[k], o = H.rot[k], w = (visP(+k).spin || 0) + (D.w && D.w[k] || 0); if (!o && !(D.w && D.w[k]) && !D.h[k]) continue; if (o && Math.abs(o[0] + o[2] * (wt - o[1]) - v) < (here[k] ? 0.02 : 0.3)) { if (o[2] === w) continue; } H.rot[k] = [v, wt, w]; add('r', [+k, netR(v, 3), netR(wt, 3)]); }
  }
  if (mid) for (const f of NET_F) { const o = D[f], q = H.D[f] = H.D[f] || new Map(); if (!o && !q.size) continue; const O = o || {}; for (const k in O) { if (O[k] === undefined) continue; const had = q.has(k); if (had && !here[k] && !slow && f !== 'gone') continue; if (f !== 'gone' && f !== 'alias' && D.gone[k]) continue; const mk = f + k, v = M.D[mk] || (M.D[mk] = netN(O[k])); if (q.get(k) !== v) { q.set(k, v); add('d', [f, +k, JSON.parse(v)]); } } for (const k of q.keys()) if (O[k] === undefined) { q.delete(k); add('d', [f, +k]); } }
  if (mid) { const q = H.D.heat = H.D.heat || new Map(), O = D.heat || {}; for (const k in O) { if (D.gone[k] || (q.has(k) && !here[k] && !slow)) continue; const v = M.h[k] || (M.h[k] = netN(netHeat(O[k], -netRot(D, k)), 1)), z = v.replace(/-?\d+\.\d+/g, x => (+x).toFixed(1)); if (q.get(k) !== z) { q.set(k, z); add('he', [+k, JSON.parse(v)]); } } }
  if (mid) for (const f in NET_A) { const O = D[f]; if (!O) continue; const q = H.A[f] = H.A[f] || {}, dg = f === 'cs' ? 2 : 1; for (const k in O) { if (!O[k] || D.gone[k]) continue; const o = q[k]; if (o && !here[k] && !slow) continue; const mk = f + k, v = M.a[mk] || (M.a[mk] = netShift(O[k], netSec(D, k))), e = here[k] ? NET_A[f] : NET_A[f] * 6; if (o && !v.some((x, i) => Math.abs(x - o[i]) > e)) continue; q[k] = v; add('a', [f, +k, v.map(x => netR(x, dg))]); } }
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
  const F = H.F; H.F = netFx();
  F.f.forEach(q => { if (near(q.x, q.y, q.r)) add('f', [Math.round(q.x), Math.round(q.y), Math.round(q.r), Math.round(now - q.t0), q.rgb, q.dur, q.ring ? 1 : 0]); });
  F.o.forEach(q => { if (here[q.i]) add('o', [q.i, netR(q.lx), netR(q.ly), Math.round(now - q.t0), netR(q.v), netR(q.str, 2)]); });
  F.cr.forEach(q => add('cr', q));
  F.y.forEach(q => { if (near(q.x, q.y, 200)) add('y', JSON.parse(netN({ x: q.x, y: q.y, vx: q.vx, vy: q.vy, r: q.r, s: q.s, c: q.c, k: q.k, a: q.a, w: q.w }))); });
  if (n % 12 === 0) { const l = bigBlobs.filter(q => near(q.x, q.y, 200)).slice(0, 30); if (l.length || H.blob) m.bl = l.map(q => [netR(q.x), netR(q.y), netR(q.vx), netR(q.vy), netR(q.r), netR(q.heat, 2), netR(q.ph)]); H.blob = l.length; }
  if (F.sp.length) { m.sp = F.sp.filter(q => near(q.x, q.y, 60)).slice(0, 80).map(q => [Math.round(q.x), Math.round(q.y), Math.round(q.vx), Math.round(q.vy), netR(q.life, 2), netR(q.sz)]); if (!m.sp.length) delete m.sp; }
  { let l = F.p.filter(q => q.life > 0 && near(q.x, q.y, 120)); const st = Math.max(1, Math.ceil(l.length / 420)); if (st > 1) l = l.filter((_, k) => k % st === 0);
    if (l.length) { const G = new Map(); for (const q of l) { const o = {}; for (const k of NET_PK) if (q[k] !== undefined && q[k] !== false) o[k] = k === 'magma' || k === 'mdust' ? netR(q[k]) : k === 'wait' ? netR(q[k], 2) : q[k]; const j = JSON.stringify(o); let a = G.get(j); if (!a) G.set(j, a = [o, []]); a[1].push(Math.round(q.x), Math.round(q.y), Math.round(q.vx), Math.round(q.vy), q.life === Infinity ? -1 : netR(q.life, 2), netR(q.max, 2), netR(q.sz || 0)); } m.p = [...G.values()]; } }
  netPut(m, p);
}
function netSparks(on) { // les étincelles nées pendant le calcul (celles de l'affichage, chacun a les siennes)
  if (netHost()) netFresh(sparks, q => { if (on) (net.sk = net.sk || []).push(q); });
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
    const u = s.me && wt >= A.go ? 0.3 : 1; c.dvx += (vx - c.dvx) * u; c.dvy += (vy - c.dvy) * u; c.w += (w - c.w) * u; s.aim = !!(bt & 1); s.hit = bt & 2 ? s.hit ?? at : null; s.aimT = at; s.ch = ch || null; s.gmOn = !!(bt & 4); s.sv = bt & 32 ? 1 : null; s.md = bt >> 10; s.z = bt >> 6 & 15; if (bt & 16) c.suck = c.suck || { s: -1 };
    if (!s.me) { s.gmU = !!(bt & 8); s.fkT = fk; s.fbT = rv; s.gv = gp ? { x: gx, y: gy, p: gp } : null; } else if (!s.gmOn) s.gmU = false; });
  { const s = A.me, [g, u, cd, p, bo, cb] = m.me; s.g4 = g; if (Math.abs(s.gm - u) > 0.08) s.gm = u; s.gm += (u - s.gm) * 0.3; s.rl[s.arm[0]] = cd; s.rl[s.arm[1]] = cb; if (bo > 0) s.bo = bo; if (!A.end) A.score = p; }
  for (const [n, t] of m.po || []) { A.pops.push({ n, txt: t, t: now }); if (A.pops.length > 4) A.pops.shift(); }
  for (const [k, e] of m.ev || []) elSay(k, e);
  if (m.z) for (const k in m.z) if (typeof m.z[k] === 'number' || (k === '=mo' && Object.values(EL_ZM).includes(m.z[k]))) elZ(A.me, k, m.z[k]);
  if (m.sd !== undefined) { A.sd = true; A.sdT = m.sd; }
  for (const [k, lx, ly, up] of m.sh || []) A.ships[k].sh = { lx, ly, t: now, up: !!up };
  for (const [k, r, x] of m.c || []) { const s = A.ships[k], c = s.c; if (c.dead) continue; c.cells = netCells([r, x], s.base); c.sil = null; for (const k in c.flds || {}) c.flds[k].K = 0; cruRender(c); s.zs = null; }
  for (const [k, l] of m.ht || []) A.ships[k].heat = l.map(([lx, ly, R, sd, t0]) => ({ lx, ly, R, sd, t0 }));
  for (const [k, t] of m.x || []) { const s = A.ships[k]; if (s.c.dead) continue; if (infSaws.length && s.c.cv && s.c.cv.width) s.cvS = { cv: cruCopy(s.c.cv), i0: 0, j0: 0, cvW: s.c.gw }; s.c.dead = true; s.gas4 = true; elDied(s); s.deadT = t; }
  if ((m.x || []).length) { infCru = infCru.filter(c => !c.dead); cruFree(); }
  { const L1 = m.l || []; for (const l of infLasers) if (!L1.some(q => l.el.k === q[0] && Math.abs(l.t0 - q[1]) < 0.01)) l.off = true; infLasers = infLasers.filter(l => !l.off);
    for (const [k, t0, f] of L1) { let l = infLasers.find(q => q.el.k === k); const s = A.ships[k], P = []; for (let i = 0; i < f.length; i += 2) P.push([f[i], f[i + 1]]); if (!l) infLasers.push(l = { el: s, t0, rgb: s.c.las, cid: s.c.id, key: s.c.id + ':' + t0 }); l.P = P; [l.x0, l.y0] = P[0]; [l.x1, l.y1] = P[P.length - 1]; } }
  { const Q = m.q || []; infSaws = Q.map(([k, t0, x, y, hx, hy, v, r, end, orb]) => { const o = infSaws.find(q => q.k === k && Math.abs(q.t0 - t0) < 0.01), d = v * (wt - m.T), s = A.ships[k], n = { k, el: s, cid: s.c.id, rgb: s.c.las, gp: o && o.gp, orb, t0, hx, hy, v, r, end, x: x + hx * d, y: y + hy * d }; if (o && !end) { n.x = o.x + (n.x - o.x) * 0.35; n.y = o.y + (n.y - o.y) * 0.35; } return n; }); }
  armGet(m.pr || [], m.T);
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
    if (s.me && wt >= A.go) elPilot(s); else { const f = s.fkT || 0; s.fk = f > s.fk ? Math.min(f, s.fk + DT / INF_FLAME_T) : Math.max(f, s.fk - DT / 0.3); s.gk += Math.max(-DT * 5, Math.min(DT * 7, (s.gmU && s.gv ? s.gv.p : 0) - s.gk)); s.go += Math.max(-DT * 3, Math.min(DT * 5, (s.gmOn ? 1 : 0) - s.go)); elFb(s, s.gmU ? 0 : s.fbT || 0); if (s.gmU && s.gv) { s.ga = Math.atan2(-s.gv.y, -s.gv.x); elGmFx(s); } }
    c.x += c.dvx * DT; c.y += c.dvy * DT; c.a += c.w * DT; if (s.ex || s.ey || s.ea) { const k = s.me ? 0.08 : 0.14; c.x += s.ex * k; c.y += s.ey * k; c.a += s.ea * k; s.ex *= 1 - k; s.ey *= 1 - k; s.ea *= 1 - k; }
    if (s.aim) { s.aimT += DT; elRay(s); } else s.on = null; }
  armNetTick(); infLasers = infLasers.filter(l => wt - l.t0 < 0.8); for (const l of infLasers) { const c = l.el.c; if (!c.dead) l.P[0] = elNose(c); }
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
