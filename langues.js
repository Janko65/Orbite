// Orbite — langues : anglais, espagnol, allemand
// Le jeu est écrit en français et n'en sait rien : en français, ce fichier ne fait rien du tout. Dans une autre langue, les textes sont
// traduits au moment où ils s'affichent (canvas et pages), sans toucher ni aux règles, ni aux niveaux, ni aux sauvegardes.
// Dictionnaire : une ligne par texte, « français§anglais§espagnol§allemand ». {} : un morceau variable, {#} : un nombre ; repris par {1}, {2}…
// ({1:d} datif et {1:a} accusatif allemands, {1:n} un nom précédé de « de » en français).
const LANGS = [['fr', 'Français'], ['en', 'English'], ['es', 'Español'], ['de', 'Deutsch']], LANG_K = 'orbite-langue';
let lang = 'fr', langD = null, langMiss = null, langRaw = false; // langRaw : on mesure des lignes déjà traduites ; langMiss : en test, les textes sans traduction
const LANG_MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const langNorm = s => s.replace(/[\u00a0\u202f]/g, ' ');
function langLoad(k) { // le dictionnaire d'une langue : textes exacts, puis phrases à trous (les plus précises d'abord)
  const c = LANGS.findIndex(l => l[0] === k), M = new Map(), U = new Map(), W = new Map(), P = [], esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const l of LANG_TXT.split('\n')) { const q = l.split('§'); if (q.length < 4) continue; const a = langNorm(q[0]).replace(/\\n/g, '\n'), b = q[c].replace(/\\n/g, '\n');
    if (/\{#?\}/.test(a)) P.push({ h: a.startsWith('{') ? '' : a.slice(0, 2), n: a.replace(/\{#?\}/g, '').length, b, r: new RegExp('^' + a.split(/(\{#?\})/).map(x => x === '{}' ? '([\\s\\S]+?)' : x === '{#}' ? '(\\d[\\d .,]*)' : esc(x)).join('') + '$') });
    else { const key = a.trim(); if (!M.has(key)) M.set(key, b.trim()); } }
  for (const [a, b] of M) { const u = a.toUpperCase(), w = a.toLowerCase(); if (!U.has(u)) U.set(u, b.toUpperCase()); if (!W.has(w)) W.set(w, b.toLowerCase()); }
  P.sort((a, b) => b.n - a.n); return { k, M, U, W, P, C: new Map(), out: new Set() };
}
// nombres : virgule ou point, séparateur des milliers
function langNum(s) { if (!/\d/.test(s)) return s; if (langD.k === 'en') return s.replace(/(\d),(?=\d)/g, '$1.').replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '$1,'); if (langD.k === 'de') return s.replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '$1.'); return s; }
// allemand : « der Mond » → « dem Mond » (datif), « den Mond » (accusatif)
const DE_N = /\b(Schütze|Zeuge|Satellit|Hierarch|Planet|Riese|Funke|Aufgerissene|Erste|Zweite|Letzte|Gefangene|Feurige|Getreue|Unerschrockene|Schlafende)$/;
function langCas(s, dat) { const m = /^(der|die|das|ein|eine) (.+)$/.exec(s); if (!m) return s; const acc = !dat; if (acc && m[1] !== 'der') return s;
  const a = dat ? { der: 'dem', das: 'dem', die: 'der', ein: 'einem', eine: 'einer' }[m[1]] : 'den', w = m[2].split(' '); let n = w.findIndex(x => /^(des|der|im)$/.test(x)); if (n < 0) n = w.length;
  for (let i = 0; i < n - 1; i++) if (/e$/.test(w[i])) w[i] += 'n'; else if (/er$/.test(w[i])) w[i] = w[i].slice(0, -1) + 'n';
  if (m[1] !== 'die' || /e$/.test(w[n - 1]) && /^(Aufg|Erst|Zwei|Letz|Getr|Uner)/.test(w[n - 1])) w[n - 1] = w[n - 1].replace(DE_N, x => x + (/e$/.test(x) ? 'n' : 'en')); return a + ' ' + w.join(' '); }
function langFill(b, m) { // les trous de la traduction
  let s = b.replace(/\{(\d)(?::(\w+))?\}/g, (_, i, o = '') => { let x = m[+i]; if (x === undefined) return ''; if (o.includes('n')) x = x.replace(/^du /, 'le ').replace(/^des /, 'les ').replace(/^d’/, '').replace(/^de /, ''); x = langTr(x, 1); return langD.k === 'de' && /[da]/.test(o) ? langCas(x, o.includes('d')) : x; });
  if (langD.k === 'es') s = s.replace(/\b(de|a) el (?=\S)/g, (_, p) => p === 'de' ? 'del ' : 'al '); else if (langD.k === 'de') s = s.replace(/\b(von|an|in) dem /gi, (_, p) => ({ von: 'vom ', an: 'am ', in: 'im ' }[p.toLowerCase()])); return s;
}
function langTr(s, deep = 0) { // la traduction d'un texte ; sans traduction : le texte tel quel
  if (!/\p{L}/u.test(s)) return langNum(s); if (s.includes('\u200a')) return langTr(s.split('\u200a').join(''), deep).split('').join('\u200a'); // (titres aux lettres espacées)
  const q = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), t = langNorm(q[2]), r = langOne(t, deep); if (r === null) { if (!deep && langMiss) langMiss.add(t); return langNum(s); } return (/^[:;!?,]/.test(r) ? '' : q[1]) + r + q[3]; // (pas d'espace avant « : » hors du français)
}
const LANG_SEN = /[.!?] (?=[\p{Lu}])/u; // plusieurs phrases à la suite : traduites une par une, si chacune est connue
function langSen(t, deep) { const P = t.split(/(?<=[.!?]) (?=\p{Lu})/u); if (P.length < 2) return null; const o = P.map(x => langOne(x, deep)); return o.includes(null) ? null : o.join(' '); }
function langOne(t, deep) {
  const D = langD; let r = D.M.get(t), m; if (r !== undefined) return r;
  const h = t.slice(0, 2); for (const p of D.P) if ((!p.h || p.h === h) && (m = p.r.exec(t))) { const q = m.slice(1).some(x => LANG_SEN.test(x)) ? langSen(t, deep) : null; return q !== null ? q : langFill(p.b, m); }
  if (t.length > 1 && t === t.toUpperCase() && (r = D.U.get(t)) !== undefined) return r; if (t === t.toLowerCase() && (r = D.W.get(t)) !== undefined) return r;
  if (t.length > 3 && t === t.toUpperCase() && /\p{Lu}{2}/u.test(t)) for (const p of D.P) if ((m = (p.i || (p.i = new RegExp(p.r.source, 'i'))).exec(t))) return langFill(p.b, m).toUpperCase(); // (phrase à trous écrite en capitales)
  if ((m = /^(\d+)(er|e)$/.exec(t))) { const n = +m[1]; return D.k === 'de' ? n + '.' : D.k === 'es' ? n + '.º' : n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
  if ((m = /^(\d{1,2})(?:er)? (\p{L}+) (\d{4})$/u.exec(t)) && LANG_MONTHS.includes(m[2])) return new Date(+m[3], LANG_MONTHS.indexOf(m[2]), +m[1]).toLocaleDateString(D.k === 'en' ? 'en-GB' : D.k, { day: 'numeric', month: 'long', year: 'numeric' });
  if (deep > 5) return null; const go = x => { const y = langTr(x, deep + 1); return y; };
  if (t.includes(' · ')) return t.split(' · ').map(go).join(' · '); if ((m = /^(.+?) (\([^()]*\))$/.exec(t)) && (r = langOne(m[1], deep + 1)) !== null) return r + ' ' + langNum(m[2]);
  if ((m = /^(\d+\. |[^\p{L}\p{N}«»„“(¿¡’']+)(.+)$/su.exec(t)) && (r = langOne(m[2].trimStart(), deep + 1)) !== null) return m[1] + r; if ((m = /^(.+?)( ?[^\p{L}\p{N}«»?!.)…’']+)$/su.exec(t)) && (r = langOne(m[1].trimEnd(), deep + 1)) !== null) return r + m[2];
  if (/^[+−-]?\d[\d .,]* ?(m|km|s|m\/s|%|min|pts|tr\/min)?$/.test(t)) return langNum(t).replace(/ pts$/, D.k === 'de' ? ' Pkt.' : ' pts'); return null;
}
function T(s) { // (gardé en mémoire : le même texte est redessiné à chaque image)
  if (!langD || typeof s !== 'string' || !s || s.length > 1500) return s; const C = langD.C; let r = C.get(s); if (r !== undefined) return r; if (langD.out.has(s)) return s; r = langTr(s); if (r !== s) r = r.replace(/(\d) (?=(?:s|m|%|km|min|h|pts|Pkt\.|m\/s)(?![\p{L}\d]))/gu, '$1\u00a0'); if (C.size > 3000) C.clear(); C.set(s, r); return r;
}
// ----- les textes dessinés (canvas) et ceux des pages -----
let langOff = null; const langSeen = new WeakMap(), langImg = { 'tuto-n5.jpg': 'tuto-n5b.jpg', 'tuto-n6.jpg': 'tuto-n6b.jpg' }; // (les deux images du tutoriel où un mot est écrit)
function langNode(n) {
  if (n.nodeType === 3) { const v = n.data, p = n.parentNode; if (langSeen.get(n) === v || (p && /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName))) return; const r = T(v); langSeen.set(n, r); if (r !== v) n.data = r; return; }
  if (n.nodeType !== 1 || n.nodeName === 'SCRIPT' || n.nodeName === 'STYLE') return; langAttr(n);
  if (n.nodeName === 'TEXTAREA') { if (n.readOnly && n.value) { const r = langTr(n.value); if (r !== n.value) n.value = r; } return; }
  for (const c of [...n.childNodes]) langNode(c);
}
function langAttr(n) { for (const a of ['placeholder', 'title', 'aria-label']) { const v = n.getAttribute(a); if (!v) continue; let S = langSeen.get(n); if (!S || typeof S !== 'object') langSeen.set(n, S = {}); if (S[a] === v) continue; S[a] = T(v); if (S[a] !== v) n.setAttribute(a, S[a]); }
  if (n.nodeName === 'IMG') { const f = (n.getAttribute('src') || '').split('/').pop(); if (langImg[f]) n.src = langImg[f]; } }
function langOn() { // branché seulement hors du français
  const P = CanvasRenderingContext2D.prototype, K = ['fillText', 'strokeText', 'measureText'].map(k => [k, P[k]]), w0 = wrapText, sh = navigator.share, cb = navigator.clipboard, wr = cb && cb.writeText;
  for (const [k, f] of K) P[k] = function (t, ...a) { return f.call(this, langRaw ? t : T(String(t)), ...a); };
  wrapText = (t, w) => { const t2 = T(t); langRaw = true; let l; try { l = w0(t2, w); } finally { langRaw = false; } if (langD) { if (langD.out.size > 2000) langD.out.clear(); for (const x of l) langD.out.add(x); } return l; };
  const O = new MutationObserver(l => { for (const m of l) { if (m.type === 'childList') m.addedNodes.forEach(langNode); else if (m.type === 'characterData') langNode(m.target); else langAttr(m.target); } }); O.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
  const tx = s => typeof s === 'string' ? langTr(s) : s; try { if (sh) navigator.share = o => sh.call(navigator, o && o.text ? { ...o, text: tx(o.text) } : o); if (wr) cb.writeText = s => wr.call(cb, tx(s)); } catch (e) {} // (le message accompagnant un niveau ou un défi ; le code ne change pas)
  langOff = () => { for (const [k, f] of K) P[k] = f; wrapText = w0; O.disconnect(); try { if (sh) delete navigator.share; if (wr) delete cb.writeText; } catch (e) {} langOff = null; };
}
function setLang(k, keep = true) {
  if (!LANGS.some(l => l[0] === k)) k = 'fr'; if (langOff) langOff(); lang = k; langD = k === 'fr' ? null : langLoad(k); if (langD) langOn(); document.documentElement.lang = k; if (keep) try { localStorage.setItem(LANG_K, k); } catch (e) {}
}
// ----- première ouverture : on choisit sa langue (une seule fois ; ensuite, dans les paramètres) -----
const LANG_FLAG = {
  fr: '<path fill="#fff" d="M0 0h60v40H0z"/><path fill="#1f3fa0" d="M0 0h20v40H0z"/><path fill="#e1283c" d="M40 0h20v40H40z"/>',
  en: '<path fill="#1b2f6e" d="M0 0h60v40H0z"/><path stroke="#fff" stroke-width="8" d="M0 0l60 40M60 0L0 40"/><path stroke="#cf1f33" stroke-width="2.8" d="M0 0l60 40M60 0L0 40"/><path stroke="#fff" stroke-width="13" d="M30 0v40M0 20h60"/><path stroke="#cf1f33" stroke-width="7.6" d="M30 0v40M0 20h60"/>',
  es: '<path fill="#c8202c" d="M0 0h60v40H0z"/><path fill="#fbc417" d="M0 10h60v20H0z"/>',
  de: '<path fill="#111" d="M0 0h60v14H0z"/><path fill="#d8121c" d="M0 13.3h60v13.4H0z"/><path fill="#fc0" d="M0 26.7h60V40H0z"/>' };
function langFirst() {
  const m = el('div', { class: 'modal lg', style: 'z-index:9999' }), box = el('div', { class: 'box', style: 'width:min(100%,340px);padding:14px' }), g = el('div', { style: 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px' });
  for (const [k, t] of LANGS) { const f = el('span', { style: 'display:block;width:66px;height:44px;border-radius:7px;overflow:hidden;box-shadow:0 0 0 1px rgba(255,255,255,.18)' }); f.innerHTML = `<svg viewBox="0 0 60 40" width="66" height="44" style="display:block" aria-hidden="true">${LANG_FLAG[k]}</svg>`;
    g.append(el('button', { lang: k, style: 'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:112px;padding:10px;border-radius:14px', onclick: () => { setLang(k); m.remove(); if (langD) langNode(document.body); } }, f, t)); }
  box.append(g); m.append(box); document.body.append(m);
}
const LANG_TXT = String.raw`
Le grand chamboule-tout§The Great Knockdown§El gran tiro al blanco§Das große Büchsenwerfen
Naissance d’un trou noir§Birth of a Black Hole§Nacimiento de un agujero negro§Geburt eines Schwarzen Lochs
Trois notes dans la nuit§Three Notes in the Night§Tres notas en la noche§Drei Töne in der Nacht
Le cimetière des géants§The Graveyard of Giants§El cementerio de los gigantes§Der Friedhof der Giganten
Le convoi des soleils volés§The Convoy of Stolen Suns§El convoy de los soles robados§Der Konvoi der gestohlenen Sonnen
La bataille des Deux Soleils§The Battle of the Two Suns§La batalla de los Dos Soles§Die Schlacht der Zwei Sonnen
Le dernier ordre d’Ysra§Ysra’s Last Order§La última orden de Ysra§Ysras letzter Befehl
Acte I · Les Moissonneurs§Act I · The Harvesters§Acto I · Los Cosechadores§Akt I · Die Ernter
Le trou noir que tu as vu naître a réveillé quelque chose.\nDepuis, les étoiles s’éteignent, une à une.\nEt cette nuit, une balise oubliée s’est mise à chanter : trois notes, toujours les mêmes.§The black hole you saw being born has woken something up.\nSince then, the stars have been going out, one by one.\nAnd tonight, a forgotten beacon has begun to sing: three notes, always the same.§El agujero negro que viste nacer ha despertado algo.\nDesde entonces, las estrellas se apagan, una a una.\nY esta noche, una baliza olvidada se ha puesto a cantar: tres notas, siempre las mismas.§Das Schwarze Loch, dessen Geburt du gesehen hast, hat etwas geweckt.\nSeitdem erlöschen die Sterne, einer nach dem anderen.\nUnd heute Nacht hat ein vergessenes Funkfeuer zu singen begonnen: drei Töne, immer dieselben.
Je capte la balise droit devant. Reste dans son faisceau, je la déchiffre.§I’m picking up the beacon dead ahead. Stay in its beam while I decode it.§Capto la baliza justo delante. Quédate en su haz, la estoy descifrando.§Ich empfange das Funkfeuer direkt voraus. Bleib in seinem Strahl, ich entschlüssele es.
Ce n’est pas un chant. C’est une alarme. Contact énorme en approche !§It isn’t a song. It’s an alarm. Huge contact approaching!§No es un canto. Es una alarma. ¡Contacto enorme acercándose!§Das ist kein Gesang. Das ist ein Alarm. Riesiger Kontakt nähert sich!
Cache-toi sur la lune : ses rochers brouilleront leurs détecteurs. Vite.§Hide on the moon: its rocks will scramble their detectors. Quick.§Escóndete en la luna: sus rocas confundirán sus detectores. Rápido.§Versteck dich auf dem Mond: Seine Felsen stören ihre Detektoren. Schnell.
Il y en a un deuxième. File vers la sortie !§There’s a second one. Head for the exit!§Hay un segundo. ¡Corre hacia la salida!§Da ist ein zweiter. Ab zum Ausgang!
Ils ne cherchaient pas la balise. Ils comptaient les soleils.§They weren’t looking for the beacon. They were counting the suns.§No buscaban la baliza. Contaban los soles.§Sie haben nicht das Funkfeuer gesucht. Sie haben die Sonnen gezählt.
Verdance : deux milliards d’habitants, une seule étoile.\nLes Moissonneurs l’ont encerclée. Plus rien n’entre, plus rien ne sort.\nSauf un vaisseau trop petit pour qu’on le remarque.§Verdance: two billion people, a single star.\nThe Harvesters have surrounded it. Nothing gets in, nothing gets out.\nExcept a ship too small to be noticed.§Verdance: dos mil millones de habitantes, una sola estrella.\nLos Cosechadores la han rodeado. Ya nada entra, ya nada sale.\nSalvo una nave demasiado pequeña para que alguien la vea.§Verdance: zwei Milliarden Einwohner, ein einziger Stern.\nDie Ernter haben es umzingelt. Nichts kommt mehr hinein, nichts mehr heraus.\nAußer einem Schiff, das zu klein ist, um aufzufallen.
Trois croiseurs en patrouille. Leurs rondes ne changent jamais : apprends-les.§Three cruisers on patrol. Their rounds never change: learn them.§Tres cruceros de patrulla. Sus rondas nunca cambian: apréndetelas.§Drei Kreuzer auf Patrouille. Ihre Runden ändern sich nie: Präg sie dir ein.
Petit vaisseau, ici l’amirale Ysra. Si tu nous entends… Verdance t’attend.§Little ship, this is Admiral Ysra. If you can hear us… Verdance is waiting for you.§Pequeña nave, aquí la almirante Ysra. Si nos oyes… Verdance te espera.§Kleines Schiff, hier spricht Admiralin Ysra. Wenn du uns hörst… Verdance wartet auf dich.
Tu as franchi un blocus avec une coquille de noix. J’ai du travail pour toi.§You ran a blockade in a nutshell. I have work for you.§Has cruzado un bloqueo en una cáscara de nuez. Tengo trabajo para ti.§Du hast mit einer Nussschale eine Blockade durchbrochen. Ich habe Arbeit für dich.
Les Moissonneurs ne négocient pas.\nIls alignent leurs canons et découpent le ciel, ligne après ligne.\nSur une lune, quarante familles attendent encore.§The Harvesters do not negotiate.\nThey line up their cannons and slice the sky, line after line.\nOn one moon, forty families are still waiting.§Los Cosechadores no negocian.\nAlinean sus cañones y cortan el cielo, línea tras línea.\nEn una luna, cuarenta familias siguen esperando.§Die Ernter verhandeln nicht.\nSie richten ihre Kanonen aus und zerschneiden den Himmel, Linie um Linie.\nAuf einem Mond warten noch vierzig Familien.
Les visées rouges annoncent le tir. Une seconde pour passer, pas davantage.§The red sights announce the shot. One second to get through, no more.§Las miras rojas anuncian el disparo. Un segundo para pasar, ni uno más.§Die roten Ziellinien kündigen den Schuss an. Eine Sekunde zum Durchkommen, nicht mehr.
Quarante familles à bord. Les canons ont touché la Colonie : elle décroche ! Décolle, doucement !§Forty families aboard. The cannons have hit the Colony: it’s breaking away! Take off, gently!§Cuarenta familias a bordo. Los cañones han alcanzado la Colonia: ¡se descuelga! ¡Despega, con suavidad!§Vierzig Familien an Bord. Die Kanonen haben die Kolonie getroffen: Sie stürzt ab! Heb ab, ganz sanft!
Le Refuge est en vue. Encore une ligne de feu et vous êtes sauvés.§The Refuge is in sight. One more line of fire and you’re safe.§El Refugio está a la vista. Una línea de fuego más y estaréis a salvo.§Die Zuflucht ist in Sicht. Noch eine Feuerlinie und ihr seid gerettet.
Un des enfants a dessiné ton vaisseau. Il l’a fait beaucoup trop grand.§One of the children drew your ship. Made it far too big.§Uno de los niños ha dibujado tu nave. La ha hecho demasiado grande.§Eines der Kinder hat dein Schiff gemalt. Viel zu groß.
Une arche attend, moteurs chauds.\nHalia et Doria doivent être vidées avant la nuit.\nAprès, il n’y aura plus ni Halia, ni Doria.§An ark is waiting, engines hot.\nHalia and Doria must be evacuated before nightfall.\nAfter that, there will be no more Halia, and no more Doria.§Un arca espera, con los motores calientes.\nHay que evacuar Halia y Doria antes de la noche.\nDespués, ya no habrá ni Halia ni Doria.§Eine Arche wartet mit warmen Triebwerken.\nHalia und Doria müssen vor Einbruch der Nacht geräumt sein.\nDanach wird es weder Halia noch Doria geben.
Commence par Halia. Les senseurs nous donnent une minute, pas plus.§Start with Halia. The sensors give us a minute, no more.§Empieza por Halia. Los sensores nos dan un minuto, no más.§Fang mit Halia an. Die Sensoren geben uns eine Minute, mehr nicht.
Décolle ! Un croiseur se place juste au-dessus de Halia !§Take off! A cruiser is moving right above Halia!§¡Despega! ¡Un crucero se está colocando justo encima de Halia!§Heb ab! Ein Kreuzer schiebt sich direkt über Halia!
Ne te retourne pas. Doria. Maintenant.§Don’t look back. Doria. Now.§No mires atrás. Doria. Ahora.§Schau nicht zurück. Doria. Jetzt.
Tout le monde est là. Rejoins l’Arche : on saute dès que tu es à couvert.§Everyone’s here. Get to the Ark: we jump as soon as you’re under cover.§Están todos. Ve al Arca: saltamos en cuanto estés a cubierto.§Alle sind da. Flieg zur Arche: Wir springen, sobald du in Deckung bist.
Doria décroche à son tour. Ne traîne pas.§Doria is breaking away too. Don’t linger.§Doria también se descuelga. No te entretengas.§Jetzt stürzt auch Doria ab. Trödel nicht.
Arche en vitesse lumière. Onze mille vies. Onze mille.§Ark at light speed. Eleven thousand lives. Eleven thousand.§El Arca va a la velocidad de la luz. Once mil vidas. Once mil.§Arche auf Lichtgeschwindigkeit. Elftausend Leben. Elftausend.
Ici dort la première flotte à avoir dit non.\nIl y a mille ans, elle a tenu une nuit entière.\nYsra veut savoir comment.§Here sleeps the first fleet that ever said no.\nA thousand years ago, it held out for a whole night.\nYsra wants to know how.§Aquí duerme la primera flota que dijo no.\nHace mil años, resistió una noche entera.\nYsra quiere saber cómo.§Hier ruht die erste Flotte, die Nein gesagt hat.\nVor tausend Jahren hielt sie eine ganze Nacht stand.\nYsra will wissen, wie.
Aucun signe de vie. Ne touche à rien : ces coques coupent encore.§No sign of life. Don’t touch anything: these hulls still cut.§Ninguna señal de vida. No toques nada: estos cascos todavía cortan.§Kein Lebenszeichen. Berühr nichts: Diese Rümpfe schneiden noch immer.
Boîte noire récupérée. Il en manque une moitié, plus haut.§Black box recovered. Half of it is missing, higher up.§Caja negra recuperada. Falta la mitad, más arriba.§Flugschreiber geborgen. Eine Hälfte fehlt, weiter oben.
…ne tirez pas… POUSSEZ… les lunes… poussez…§…don’t shoot… PUSH… the moons… push…§…no disparéis… EMPUJAD… las lunas… empujad…§…nicht schießen… SCHIEBT… die Monde… schiebt…
Les lunes ? Pose-toi sur la Tombe, je dois réécouter ça.§The moons? Land on the Tomb, I need to hear that again.§¿Las lunas? Pósate en la Tumba, tengo que volver a escucharlo.§Die Monde? Lande auf dem Grab, das muss ich noch mal hören.
J’ai compris. Ils ne tiraient pas sur les croiseurs. Ils leur jetaient des lunes.§I get it. They weren’t shooting at the cruisers. They were throwing moons at them.§Ya lo entiendo. No disparaban a los cruceros. Les lanzaban lunas.§Ich hab’s verstanden. Sie haben nicht auf die Kreuzer geschossen. Sie haben Monde nach ihnen geworfen.
Quatre cent quarante mètres d’acier noir.\nAucune arme connue ne raye sa coque.\nToi, tu as une lune, une étoile, et une idée vieille de mille ans.§Four hundred and forty metres of black steel.\nNo known weapon can scratch its hull.\nYou have a moon, a star, and a thousand-year-old idea.§Cuatrocientos cuarenta metros de acero negro.\nNinguna arma conocida raya su casco.\nTú tienes una luna, una estrella y una idea de hace mil años.§Vierhundertvierzig Meter schwarzer Stahl.\nKeine bekannte Waffe kratzt seinen Rumpf an.\nDu hast einen Mond, einen Stern und eine tausend Jahre alte Idee.
Charge Gamma près de l’étoile. Pas trop près.§Charge Gamma near the star. Not too near.§Carga Gamma cerca de la estrella. No demasiado cerca.§Lade Gamma in der Nähe des Sterns. Nicht zu nah.
Jauge pleine. Pose-toi sur la Fronde et arrime-toi.§Gauge full. Land on the Sling and dock.§Indicador lleno. Pósate en la Honda y ánclate.§Anzeige voll. Lande auf der Schleuder und dock an.
Toute la flotte te regarde. Vise bien… et pense à t’éjecter !§The whole fleet is watching you. Aim well… and remember to eject!§Toda la flota te mira. Apunta bien… ¡y acuérdate de eyectarte!§Die ganze Flotte sieht dir zu. Ziel gut… und vergiss nicht, auszusteigen!
Rejoins le Belvédère, petit. Tu viens de changer la guerre.§Head for the Belvedere, little one. You’ve just changed the war.§Ve al Mirador, pequeño. Acabas de cambiar la guerra.§Flieg zum Belvedere, Kleiner. Du hast gerade den Krieg verändert.
On peut les battre. Répétez-le sur toutes les fréquences : on peut les battre.§They can be beaten. Repeat it on every frequency: they can be beaten.§Podemos vencerlos. Repetidlo en todas las frecuencias: podemos vencerlos.§Man kann sie schlagen. Wiederholt es auf allen Frequenzen: Man kann sie schlagen.
Chaque tanker transporte un soleil liquide.\nUn monde entier plongé dans le noir, par citerne.\nCe convoi-là n’arrivera pas.§Each tanker carries a liquid sun.\nA whole world plunged into darkness, per tank.\nThis convoy will not arrive.§Cada tanquero transporta un sol líquido.\nUn mundo entero sumido en la oscuridad, por cisterna.\nEse convoy no llegará.§Jeder Tanker transportiert eine flüssige Sonne.\nPro Tank eine ganze Welt in Finsternis.\nDieser Konvoi wird nicht ankommen.
L’étoile est presque vide, mais il lui reste de quoi remplir Gamma.§The star is almost empty, but there’s enough left to fill Gamma.§La estrella está casi vacía, pero aún le queda para llenar Gamma.§Der Stern ist fast leer, aber für Gamma reicht es noch.
Convoi attendu d’un instant à l’autre. Prends position sur le Pavé.§Convoy expected any moment. Take position on the Cobblestone.§El convoy llegará en cualquier momento. Toma posición en el Adoquín.§Konvoi jeden Moment erwartet. Geh auf dem Pflasterstein in Stellung.
Les voilà ! N’importe lequel fera l’affaire.§Here they come! Any one of them will do.§¡Ahí están! Cualquiera de ellos servirá.§Da sind sie! Irgendeiner reicht.
Le convoi ! Trouvez-moi ce moucheron !§The convoy! Find me that gnat!§¡El convoy! ¡Encontradme a ese mosquito!§Der Konvoi! Findet mir diese Mücke!
Regarde derrière toi : la lumière s’échappe. Un matin de plus, quelque part.§Look behind you: the light is escaping. One more morning, somewhere.§Mira detrás de ti: la luz se escapa. Una mañana más, en algún lugar.§Schau hinter dich: Das Licht entweicht. Ein Morgen mehr, irgendwo.
Un message codé, venu de l’autre camp.\n« Je m’appelle Kael. J’ai éteint neuf étoiles.\nJe ne veux pas éteindre la dixième. »§A coded message from the other side.\n“My name is Kael. I have put out nine stars.\nI do not want to put out the tenth.”§Un mensaje cifrado, llegado del otro bando.\n«Me llamo Kael. He apagado nueve estrellas.\nNo quiero apagar la décima.»§Eine verschlüsselte Nachricht von der anderen Seite.\n„Ich heiße Kael. Ich habe neun Sterne gelöscht.\nDen zehnten will ich nicht löschen.“
C’est peut-être un piège. Ses hommes sont retenus sur la Geôle : vérifie.§It could be a trap. His men are held on the Jail: check it out.§Puede que sea una trampa. Sus hombres están presos en la Mazmorra: compruébalo.§Vielleicht ist es eine Falle. Seine Leute sitzen im Kerker: Überprüf das.
Prisonniers à bord. Transmets le signal convenu depuis le point de rendez-vous.§Prisoners aboard. Send the agreed signal from the rendezvous point.§Prisioneros a bordo. Transmite la señal acordada desde el punto de encuentro.§Gefangene an Bord. Sende das vereinbarte Signal vom Treffpunkt.
Signal reçu. Écarte-toi de ma ligne de tir, pilote.§Signal received. Get out of my line of fire, pilot.§Señal recibida. Apártate de mi línea de tiro, piloto.§Signal empfangen. Geh aus meiner Schusslinie, Pilot.
Voilà. Maintenant, moi aussi, je suis un traître.§There. Now I’m a traitor too.§Ya está. Ahora yo también soy un traidor.§So. Jetzt bin auch ich ein Verräter.
Bienvenue, capitaine Kael. Posez ce sabre, on a du café.§Welcome, Captain Kael. Put that sabre down, we have coffee.§Bienvenido, capitán Kael. Suelte ese sable, tenemos café.§Willkommen, Kapitän Kael. Legen Sie den Säbel weg, wir haben Kaffee.
Séraphine tient depuis quarante jours.\nSes anneaux sont faits de la glace de ses propres océans.\nCe soir, elle tombe. Ou elle chante.§Séraphine has held out for forty days.\nIts rings are made of ice from its own oceans.\nTonight it falls. Or it sings.§Séraphine resiste desde hace cuarenta días.\nSus anillos están hechos del hielo de sus propios océanos.\nEsta noche, cae. O canta.§Séraphine hält seit vierzig Tagen stand.\nSeine Ringe bestehen aus dem Eis der eigenen Ozeane.\nHeute Abend fällt es. Oder es singt.
Fais le tour de Séraphine. Qu’ils te voient. Qu’ils sachent qu’on est venus.§Circle Séraphine. Let them see you. Let them know we came.§Da la vuelta a Séraphine. Que te vean. Que sepan que hemos venido.§Flieg um Séraphine herum. Sie sollen dich sehen. Sie sollen wissen, dass wir gekommen sind.
Ils t’ont vu. Cap sur la Vigie, charge Gamma.§They’ve seen you. Head for the Watchtower, charge Gamma.§Te han visto. Rumbo a la Atalaya, carga Gamma.§Sie haben dich gesehen. Kurs auf den Wachturm, lade Gamma.
Je couvre ton flanc gauche. Prends le Rempart.§I’m covering your left flank. Take the Rampart.§Cubro tu flanco izquierdo. Toma el Baluarte.§Ich decke deine linke Flanke. Nimm das Bollwerk.
Le Bélier noir se met en batterie. Brise-le avant qu’il tire !§The Black Ram is taking aim. Break it before it fires!§El Ariete Negro se pone en posición. ¡Rómpelo antes de que dispare!§Der Schwarze Rammbock geht in Stellung. Zerbrich ihn, bevor er feuert!
Coque ennemie rompue ! Frôle Orage, sa gravité nous cachera.§Enemy hull breached! Skim Orage, its gravity will hide us.§¡Casco enemigo roto! Roza Orage, su gravedad nos ocultará.§Feindlicher Rumpf zerbrochen! Streif Orage, seine Schwerkraft wird uns verbergen.
La Citadelle ouvre ses portes. Fonce !§The Citadel is opening its gates. Go!§La Ciudadela abre sus puertas. ¡A toda máquina!§Die Zitadelle öffnet ihre Tore. Los!
SÉRAPHINE CHANTE. Je répète : Séraphine chante !§SÉRAPHINE SINGS. I repeat: Séraphine sings!§SÉRAPHINE CANTA. Repito: ¡Séraphine canta!§SÉRAPHINE SINGT. Ich wiederhole: Séraphine singt!
Deux soleils. Deux flottes. Une seule aube.\nL’amiral Vorn, l’homme qui éteint les mondes, a amené son plus grand vaisseau : le Faucheur.\nC’est ici que tout se joue.§Two suns. Two fleets. A single dawn.\nAdmiral Vorn, the man who puts out worlds, has brought his greatest ship: the Reaper.\nThis is where it is all decided.§Dos soles. Dos flotas. Un solo amanecer.\nEl almirante Vorn, el hombre que apaga los mundos, ha traído su nave más grande: el Segador.\nAquí se decide todo.§Zwei Sonnen. Zwei Flotten. Ein einziger Morgen.\nAdmiral Vorn, der Mann, der Welten auslöscht, hat sein größtes Schiff gebracht: den Schnitter.\nHier entscheidet sich alles.
Voici donc le moucheron. Approche. Je veux voir ce que tu protèges.§So this is the gnat. Come closer. I want to see what you’re protecting.§Así que este es el mosquito. Acércate. Quiero ver qué proteges.§Das ist also die Mücke. Komm näher. Ich will sehen, was du beschützt.
Toutes les escadres, en ligne derrière lui !§All squadrons, form up behind him!§¡Todos los escuadrones, en línea detrás de él!§Alle Geschwader, in Formation hinter ihm!
Le Héraut barre la route. Offre-lui la Première.§The Herald bars the way. Give it the First.§El Heraldo cierra el paso. Regálale la Primera.§Der Herold versperrt den Weg. Schenk ihm die Erste.
Assez ! Le Faucheur entre en scène.§Enough! The Reaper takes the stage.§¡Basta! El Segador entra en escena.§Genug! Der Schnitter betritt die Bühne.
Je connais ce vaisseau : sa coque ne craint rien… sauf une lune lancée à pleine vitesse.§I know that ship: its hull fears nothing… except a moon thrown at full speed.§Conozco esa nave: su casco no teme nada… salvo una luna lanzada a toda velocidad.§Ich kenne dieses Schiff: Sein Rumpf fürchtet nichts… außer einen Mond in voller Fahrt.
Pour Halia. Pour Doria. Maintenant !§For Halia. For Doria. Now!§Por Halia. Por Doria. ¡Ahora!§Für Halia. Für Doria. Jetzt!
Impossible… Vous ne savez pas… ce qui vient… derrière moi…§Impossible… You don’t know… what is coming… behind me…§Imposible… No sabéis… lo que viene… detrás de mí…§Unmöglich… Ihr wisst nicht… was kommt… hinter mir…
La bataille est gagnée. Mais tu as entendu Vorn. Quelque chose vient.§The battle is won. But you heard Vorn. Something is coming.§La batalla está ganada. Pero ya oíste a Vorn. Algo viene.§Die Schlacht ist gewonnen. Aber du hast Vorn gehört. Etwas kommt.
Acte II · De l’autre côté§Act II · The Other Side§Acto II · Al otro lado§Akt II · Auf der anderen Seite
Les Moissonneurs ne venaient pas d’une autre étoile.\nIls venaient de l’autre côté.\nPour les arrêter, il faut passer par la blessure qu’ils ont ouverte dans le ciel.§The Harvesters did not come from another star.\nThey came from the other side.\nTo stop them, we must go through the wound they opened in the sky.§Los Cosechadores no venían de otra estrella.\nVenían del otro lado.\nPara detenerlos, hay que pasar por la herida que abrieron en el cielo.§Die Ernter kamen nicht von einem anderen Stern.\nSie kamen von der anderen Seite.\nUm sie aufzuhalten, müssen wir durch die Wunde, die sie in den Himmel gerissen haben.
Il faut beaucoup d’élan pour franchir la Faille. Frôle les géantes, vole-leur leur vitesse.§It takes a lot of momentum to cross the Rift. Skim the giants, steal their speed.§Hace falta mucho impulso para cruzar la Falla. Roza las gigantes, róbales su velocidad.§Man braucht viel Schwung, um den Riss zu durchqueren. Streif die Riesen, stiehl ihnen ihr Tempo.
Ils te suivent ! Encore une.§They’re following you! One more.§¡Te siguen! Una más.§Sie folgen dir! Noch einer.
Pleins gaz, pilote. On ne traverse pas une plaie à moitié.§Full throttle, pilot. You don’t cross a wound halfway.§A todo gas, piloto. Una herida no se cruza a medias.§Vollgas, Pilot. Eine Wunde durchquert man nicht halb.
On est passés. Je ne reconnais… aucune étoile.§We’re through. I don’t recognise… a single star.§Hemos pasado. No reconozco… ninguna estrella.§Wir sind durch. Ich erkenne… keinen einzigen Stern.
De ce côté-ci, l’espace respire.\nUne station abandonnée tourne sans bruit au milieu de formes immenses, endormies.\nOrion a baissé la voix sans qu’on le lui demande.§On this side, space breathes.\nAn abandoned station turns silently among immense, sleeping shapes.\nOrion lowered his voice without being asked.§De este lado, el espacio respira.\nUna estación abandonada gira en silencio entre formas inmensas, dormidas.\nOrion ha bajado la voz sin que se lo pidieran.§Auf dieser Seite atmet der Raum.\nEine verlassene Station dreht sich lautlos zwischen riesigen, schlafenden Gestalten.\nOrion hat ungefragt die Stimme gesenkt.
Cette station… elle émet les trois mêmes notes.§This station… it’s broadcasting the same three notes.§Esta estación… emite las mismas tres notas.§Diese Station… sie sendet dieselben drei Töne.
Ce n’est pas une station. C’est un berceau. Glisse-toi entre les rochers de Murmure, sans bruit.§It’s not a station. It’s a cradle. Slip between Murmure’s rocks, without a sound.§No es una estación. Es una cuna. Deslízate entre las rocas de Murmure, sin ruido.§Das ist keine Station. Das ist eine Wiege. Schlüpf zwischen Murmures Felsen hindurch, lautlos.
Les formes bougent. Elles se réveillent ! Reste en vol, laisse-les passer.§The shapes are moving. They’re waking up! Stay in flight, let them pass.§Las formas se mueven. ¡Se despiertan! Sigue en vuelo, déjalas pasar.§Die Gestalten bewegen sich. Sie wachen auf! Bleib in der Luft, lass sie vorbei.
…tu n’es pas… un Moissonneur…§…you are not… a Harvester…§…tú no eres… un Cosechador…§…du bist kein… Ernter…
Elles s’écartent. Je crois qu’elles nous laissent passer.§They’re moving aside. I think they’re letting us through.§Se apartan. Creo que nos dejan pasar.§Sie weichen zurück. Ich glaube, sie lassen uns durch.
ILS ONT VOLÉ NOTRE SOLEIL. AIDE-NOUS.§THEY STOLE OUR SUN. HELP US.§ROBARON NUESTRO SOL. AYÚDANOS.§SIE HABEN UNSERE SONNE GESTOHLEN. HILF UNS.
Au centre du rouage, un monde-machine calcule quel soleil mourra demain.\nAutour de lui, quatre gardiens tournent depuis neuf siècles.\nIls n’ont jamais eu une seconde de retard.§At the centre of the clockwork, a machine world calculates which sun will die tomorrow.\nAround it, four guardians have been turning for nine centuries.\nThey have never been one second late.§En el centro del engranaje, un mundo máquina calcula qué sol morirá mañana.\nA su alrededor, cuatro guardianes giran desde hace nueve siglos.\nNunca se han retrasado ni un segundo.§Im Zentrum des Uhrwerks berechnet eine Maschinenwelt, welche Sonne morgen stirbt.\nVier Wächter umkreisen sie seit neun Jahrhunderten.\nSie waren nie auch nur eine Sekunde zu spät.
J’ai servi sur l’un d’eux. La ronde est parfaite : c’est sa faiblesse. Compte, puis passe.§I served on one of them. The round is perfect: that’s its weakness. Count, then go.§Serví en uno de ellos. La ronda es perfecta: esa es su debilidad. Cuenta y pasa.§Ich habe auf einem davon gedient. Die Runde ist perfekt: Das ist ihre Schwäche. Zähl, dann flieg durch.
J’ai la liste. Le prochain soleil… c’est le nôtre. Sors d’ici !§I have the list. The next sun… is ours. Get out of here!§Tengo la lista. El próximo sol… es el nuestro. ¡Sal de ahí!§Ich habe die Liste. Die nächste Sonne… ist unsere. Raus hier!
J’ai décalé leur horloge d’une seconde. Ils vont mettre un siècle à comprendre.§I set their clock off by one second. It’ll take them a century to understand.§He desfasado su reloj un segundo. Tardarán un siglo en entenderlo.§Ich habe ihre Uhr um eine Sekunde verstellt. Sie werden ein Jahrhundert brauchen, um es zu merken.
Ils ont bâti une cage autour d’une étoile et la boivent, gorgée après gorgée.\nOn ne peut pas forcer la cage de l’extérieur.\nMais on peut réveiller le prisonnier.§They built a cage around a star and are drinking it, sip by sip.\nThe cage can’t be forced from outside.\nBut the prisoner can be woken.§Han construido una jaula alrededor de una estrella y se la beben, sorbo a sorbo.\nNo se puede forzar la jaula desde fuera.\nPero se puede despertar al prisionero.§Sie haben einen Käfig um einen Stern gebaut und trinken ihn, Schluck für Schluck.\nVon außen lässt sich der Käfig nicht aufbrechen.\nAber man kann den Gefangenen wecken.
Les collecteurs sont collés à elle. Elle est si faible qu’ils ne la craignent plus.§The collectors are stuck to it. It’s so weak they no longer fear it.§Los colectores están pegados a ella. Está tan débil que ya no la temen.§Die Kollektoren kleben an ihm. Er ist so schwach, dass sie ihn nicht mehr fürchten.
Gamma chargé. L’Étincelle fera un excellent petit-déjeuner.§Gamma charged. The Spark will make an excellent breakfast.§Gamma cargado. La Chispa será un desayuno excelente.§Gamma geladen. Der Funke wird ein hervorragendes Frühstück.
Nourris-la. Et après… ne reste pas là.§Feed it. And then… don’t stay there.§Aliméntala. Y después… no te quedes ahí.§Füttere ihn. Und danach… bleib nicht dort.
Elle se réveille. Éloigne-toi. ÉLOIGNE-TOI !§It’s waking up. Move away. MOVE AWAY!§Se despierta. Aléjate. ¡ALÉJATE!§Er wacht auf. Geh weg. GEH WEG!
Le Captif brille de nouveau. Et il a très, très faim.§The Captive is shining again. And it is very, very hungry.§El Cautivo brilla de nuevo. Y tiene mucha, mucha hambre.§Der Gefangene strahlt wieder. Und er hat sehr, sehr großen Hunger.
Tous ne dorment pas.\nLe plus ancien a senti notre chaleur. Il est aveugle, il est immense, et il est derrière toi.\nN’arrête pas.§Not all of them sleep.\nThe oldest one has felt our heat. It is blind, it is immense, and it is behind you.\nDo not stop.§No todos duermen.\nEl más antiguo ha sentido nuestro calor. Es ciego, es inmenso y está detrás de ti.\nNo te detengas.§Nicht alle schlafen.\nDer Älteste hat unsere Wärme gespürt. Er ist blind, er ist riesig, und er ist hinter dir.\nHalt nicht an.
Ne. Regarde. Pas. Derrière.§Do. Not. Look. Back.§No. Mires. Hacia. Atrás.§Schau. Nicht. Nach. Hinten.
Il accélère. Les petits aussi.§It’s speeding up. So are the little ones.§Acelera. Los pequeños también.§Er wird schneller. Die Kleinen auch.
J’ai vu cette bête avaler une frégate. D’une bouchée.§I saw that beast swallow a frigate. In one bite.§Vi a esa bestia tragarse una fragata. De un bocado.§Ich habe gesehen, wie diese Bestie eine Fregatte verschlang. Mit einem Bissen.
La Nacre ! Sa coquille l’aveugle. Pose-toi, coupe tout.§The Pearl Shell! It blinds the beast. Land, shut everything down.§¡El Nácar! Su concha lo ciega. Pósate, apágalo todo.§Das Perlmutt! Seine Schale macht ihn blind. Lande, schalt alles ab.
IL NE TE CHASSAIT PAS. IL TE SUIVAIT.§IT WAS NOT HUNTING YOU. IT WAS FOLLOWING YOU.§NO TE CAZABA. TE SEGUÍA.§ER HAT DICH NICHT GEJAGT. ER IST DIR GEFOLGT.
L’Impératrice brouille toutes les transmissions.\nLe plan de l’attaque finale tient sur un cristal gros comme un ongle.\nEt le cristal est dans ta poche.§The Empress is jamming all transmissions.\nThe plan for the final attack fits on a crystal the size of a fingernail.\nAnd the crystal is in your pocket.§La Emperatriz interfiere todas las transmisiones.\nEl plan del ataque final cabe en un cristal del tamaño de una uña.\nY el cristal está en tu bolsillo.§Die Kaiserin stört alle Übertragungen.\nDer Plan für den letzten Angriff passt auf einen fingernagelgroßen Kristall.\nUnd der Kristall steckt in deiner Tasche.
La flotte attend le plan. Chaque minute, une étoile. Vole.§The fleet is waiting for the plan. Every minute, a star. Fly.§La flota espera el plan. Cada minuto, una estrella. Vuela.§Die Flotte wartet auf den Plan. Jede Minute ein Stern. Flieg.
Belle pointe. Passe au ras de la géante.§Nice sprint. Skim right past the giant.§Buena velocidad. Pasa rozando la gigante.§Schöner Sprint. Flieg dicht an der Riesin vorbei.
Intercepteur ! Enroule-toi autour des anneaux, ils ne tireront pas dedans.§Interceptor! Wrap around the rings, they won’t shoot into them.§¡Interceptor! Enróscate alrededor de los anillos, no dispararán ahí dentro.§Abfangjäger! Schmieg dich um die Ringe, da schießen sie nicht hinein.
Ils verrouillent le passage. Contourne la ceinture.§They’re locking down the passage. Go around the belt.§Bloquean el paso. Rodea el cinturón.§Sie riegeln die Passage ab. Flieg um den Gürtel herum.
On te voit ! Nous sommes cachés derrière les rochers. Pose-toi par le haut !§We see you! We’re hidden behind the rocks. Land from above!§¡Te vemos! Estamos escondidos tras las rocas. ¡Pósate por arriba!§Wir sehen dich! Wir sind hinter den Felsen versteckt. Lande von oben!
Plan reçu. À toutes les escadres : c’est pour cette nuit.§Plan received. To all squadrons: it’s tonight.§Plan recibido. A todos los escuadrones: es esta noche.§Plan erhalten. An alle Geschwader: Heute Nacht ist es so weit.
Elle voit tout. Chaque flotte, chaque saut, chaque pensée émise trop fort.\nSon Œil est un monde creux, bourré d’antennes.\nCette nuit, elle va cligner.§She sees everything. Every fleet, every jump, every thought sent out too loud.\nHer Eye is a hollow world, crammed with antennas.\nTonight, it will blink.§Lo ve todo. Cada flota, cada salto, cada pensamiento emitido demasiado fuerte.\nSu Ojo es un mundo hueco, repleto de antenas.\nEsta noche, va a parpadear.§Sie sieht alles. Jede Flotte, jeden Sprung, jeden zu laut gesendeten Gedanken.\nIhr Auge ist eine hohle Welt voller Antennen.\nHeute Nacht wird es blinzeln.
Je te vois, petite lumière. Je t’ai toujours vue.§I see you, little light. I have always seen you.§Te veo, pequeña luz. Siempre te he visto.§Ich sehe dich, kleines Licht. Ich habe dich immer gesehen.
Deux gardiens tournent autour de l’Œil. Choisis ton moment.§Two guardians circle the Eye. Choose your moment.§Dos guardianes giran alrededor del Ojo. Elige tu momento.§Zwei Wächter umkreisen das Auge. Wähl den richtigen Moment.
Entre deux passages. Lance !§Between two passes. Launch!§Entre dos pasadas. ¡Lanza!§Zwischen zwei Durchgängen. Wirf!
Que… où êtes-vous ?! OÙ ÊTES-VOUS ?!§What… where are you?! WHERE ARE YOU?!§¿Qué… dónde estáis?! ¿¡DÓNDE ESTÁIS!?§Was… wo seid ihr?! WO SEID IHR?!
Elle est aveugle. Pour la première fois en mille ans, personne ne nous regarde.§She’s blind. For the first time in a thousand years, no one is watching us.§Está ciega. Por primera vez en mil años, nadie nos mira.§Sie ist blind. Zum ersten Mal seit tausend Jahren beobachtet uns niemand.
Le Bourreau garde la dernière porte.\nIl n’y a plus de lune à jeter. Plus d’étoile pour charger Gamma.\nIl reste un vaisseau couleur d’ivoire, et une femme qui a déjà choisi.§The Executioner guards the last gate.\nThere are no more moons to throw. No star left to charge Gamma.\nThere is one ivory-coloured ship, and a woman who has already chosen.§El Verdugo guarda la última puerta.\nYa no quedan lunas que lanzar. Ni estrella para cargar Gamma.\nQueda una nave color marfil y una mujer que ya ha elegido.§Der Henker bewacht das letzte Tor.\nEs gibt keinen Mond mehr zu werfen. Keinen Stern, um Gamma zu laden.\nEs bleibt ein elfenbeinfarbenes Schiff und eine Frau, die schon gewählt hat.
Pilote, ouvre-moi ce Verrou. Je m’occupe du reste.§Pilot, open that Lock for me. I’ll take care of the rest.§Piloto, ábreme ese Cerrojo. Yo me ocupo del resto.§Pilot, öffne mir diesen Riegel. Um den Rest kümmere ich mich.
Verrou ouvert. Amirale… pourquoi évacuez-vous votre équipage ?§Lock open. Admiral… why are you evacuating your crew?§Cerrojo abierto. Almirante… ¿por qué evacúa a su tripulación?§Riegel offen. Admiralin… warum evakuieren Sie Ihre Besatzung?
Écarte-toi, petit. Et garde les yeux ouverts pour moi.§Move aside, little one. And keep your eyes open for me.§Apártate, pequeño. Y mantén los ojos abiertos por mí.§Geh zur Seite, Kleiner. Und halt für mich die Augen offen.
La porte est ouverte. Elle a… elle a réussi.§The gate is open. She… she did it.§La puerta está abierta. Ella… lo ha conseguido.§Das Tor ist offen. Sie… sie hat es geschafft.
Pose-toi sur Espoir. C’est elle qui l’avait baptisée.§Land on Hope. She’s the one who named it.§Pósate en Esperanza. Fue ella quien le puso el nombre.§Lande auf Hoffnung. Sie hat ihr diesen Namen gegeben.
Elle disait qu’une aube se paie d’avance. On va lui offrir la plus belle.§She used to say a dawn is paid for in advance. We’ll give her the most beautiful one.§Decía que un amanecer se paga por adelantado. Vamos a regalarle el más hermoso.§Sie sagte immer, ein Morgen wird im Voraus bezahlt. Wir schenken ihr den schönsten.
Elle n’est pas dans son vaisseau.\nElle EST son vaisseau.\nMille ans de soleils volés brûlent dans son cœur, et elle a encore faim.§She is not in her ship.\nShe IS her ship.\nA thousand years of stolen suns burn in her heart, and she is still hungry.§No está en su nave.\nELLA ES su nave.\nMil años de soles robados arden en su corazón, y aún tiene hambre.§Sie ist nicht in ihrem Schiff.\nSie IST ihr Schiff.\nTausend Jahre gestohlener Sonnen brennen in ihrem Herzen, und sie hat noch immer Hunger.
Viens, petite lumière. Je te garderai une place entre deux étoiles.§Come, little light. I’ll keep a place for you between two stars.§Ven, pequeña luz. Te guardaré un sitio entre dos estrellas.§Komm, kleines Licht. Ich halte dir einen Platz zwischen zwei Sternen frei.
Flotte d’Ivoire, avec moi ! On lui ouvre la route !§Ivory Fleet, with me! We’ll clear the way!§¡Flota de Marfil, conmigo! ¡Le abrimos camino!§Elfenbeinflotte, zu mir! Wir machen ihm den Weg frei!
Le Chambellan s’interpose. Courage porte bien son nom.§The Chamberlain steps in. Courage is well named.§El Chambelán se interpone. Coraje hace honor a su nombre.§Der Kämmerer stellt sich dazwischen. Mut trägt seinen Namen zu Recht.
Je suis la nuit. On ne blesse pas la nuit.§I am the night. You cannot wound the night.§Yo soy la noche. A la noche no se la hiere.§Ich bin die Nacht. Die Nacht kann man nicht verwunden.
J’ai renommé cette lune. J’espère que ça ne te dérange pas.§I renamed this moon. I hope you don’t mind.§He rebautizado esta luna. Espero que no te moleste.§Ich habe diesen Mond umbenannt. Ich hoffe, das stört dich nicht.
Celle-ci est pour l’amirale.§This one is for the admiral.§Esta va por la almirante.§Der hier ist für die Admiralin.
Son cœur s’effondre ! Le Seuil, vite !§Her heart is collapsing! The Threshold, quick!§¡Su corazón se derrumba! ¡El Umbral, rápido!§Ihr Herz bricht zusammen! Die Schwelle, schnell!
Les soleils volés s’échappent. Des milliers. Regarde… regarde !§The stolen suns are escaping. Thousands of them. Look… look!§Los soles robados se escapan. Miles. Mira… ¡mira!§Die gestohlenen Sonnen entkommen. Tausende. Schau… schau!
La guerre est finie. Il reste une dernière chose à faire.\nLà-bas, notre Soleil s’est éteint. La Terre attend dans le noir, toutes fenêtres ouvertes.\nRamène-lui le matin.§The war is over. There is one last thing to do.\nFar away, our Sun has gone out. Earth waits in the dark, every window open.\nBring back its morning.§La guerra ha terminado. Queda una última cosa por hacer.\nAllá lejos, nuestro Sol se ha apagado. La Tierra espera a oscuras, con todas las ventanas abiertas.\nDevuélvele la mañana.§Der Krieg ist vorbei. Eines bleibt noch zu tun.\nDort hinten ist unsere Sonne erloschen. Die Erde wartet im Dunkeln, alle Fenster offen.\nBring ihr den Morgen zurück.
Le Carillon de Saturne sonne pour nous. Un tour d’honneur ?§Saturn’s Carillon rings for us. A lap of honour?§El Carillón de Saturno suena por nosotros. ¿Una vuelta de honor?§Saturns Carillon läutet für uns. Eine Ehrenrunde?
Un Moissonneur perdu. Laisse-le, il n’a plus de maître. Va réveiller le Soleil.§A lost Harvester. Leave it, it has no master any more. Go and wake the Sun.§Un Cosechador perdido. Déjalo, ya no tiene amo. Ve a despertar al Sol.§Ein verirrter Ernter. Lass ihn, er hat keinen Herrn mehr. Geh und weck die Sonne.
L’Allumette. Franchement, Orion, tes noms…§The Match. Honestly, Orion, your names…§La Cerilla. De verdad, Orion, qué nombres…§Das Streichholz. Ehrlich, Orion, deine Namen…
C’est le plus beau jour de ma vie de machine. Vas-y.§This is the best day of my life as a machine. Go on.§Es el día más bonito de mi vida de máquina. Adelante.§Das ist der schönste Tag meines Maschinenlebens. Los.
Le Soleil se lève ! LE SOLEIL SE LÈVE !§The Sun is rising! THE SUN IS RISING!§¡Sale el Sol! ¡SALE EL SOL!§Die Sonne geht auf! DIE SONNE GEHT AUF!
Rentre à la maison, pilote.§Come home, pilot.§Vuelve a casa, piloto.§Komm nach Hause, Pilot.
Trois notes dans la nuit. Cette fois, ce sont les cloches. Bienvenue chez toi.§Three notes in the night. This time, it’s the bells. Welcome home.§Tres notas en la noche. Esta vez son las campanas. Bienvenido a casa.§Drei Töne in der Nacht. Diesmal sind es die Glocken. Willkommen zu Hause.
Halvenne, aux confins de la galaxie. Tu as remis en état un vieux courrier oublié au fond d’un hangar. Son ordinateur de bord vient de se rallumer. Il s’appelle Orion, et il garde une carte que personne n’a jamais su lire.§Halvenne, at the edge of the galaxy. You have restored an old courier ship forgotten at the back of a hangar. Its on-board computer has just come back to life. His name is Orion, and he keeps a map no one has ever been able to read.§Halvenne, en los confines de la galaxia. Has reparado un viejo correo olvidado al fondo de un hangar. Su ordenador de a bordo acaba de encenderse. Se llama Orion y guarda un mapa que nadie ha sabido leer jamás.§Halvenne, am Rand der Galaxie. Du hast ein altes Kurierschiff wieder flottgemacht, das hinten in einem Hangar vergessen war. Sein Bordcomputer ist gerade wieder angesprungen. Er heißt Orion und hütet eine Karte, die noch nie jemand lesen konnte.
Bonjour, pilote. En vol, le cercle se devine à peine : vise l’endroit où tu l’as vu, et restes-y cinq secondes.§Hello, pilot. In flight, the circle is barely visible: aim for where you saw it, and stay there for five seconds.§Hola, piloto. En vuelo, el círculo apenas se distingue: apunta al lugar donde lo viste y quédate ahí cinco segundos.§Hallo, Pilot. Im Flug ist der Kreis kaum zu sehen: Ziel auf die Stelle, wo du ihn gesehen hast, und bleib fünf Sekunden dort.
Premier saut réussi. Ma carte mène au cœur de la galaxie. Tu m’y emmènes ?§First jump a success. My map leads to the heart of the galaxy. Will you take me there?§Primer salto logrado. Mi mapa lleva al corazón de la galaxia. ¿Me llevas?§Erster Sprung geglückt. Meine Karte führt ins Herz der Galaxie. Bringst du mich hin?
Mirrhen, notre première escale. Pour te poser : arrive lentement, le nez vers le ciel.§Mirrhen, our first stop. To land: come in slowly, nose to the sky.§Mirrhen, nuestra primera escala. Para posarte: llega despacio, con el morro hacia el cielo.§Mirrhen, unser erster Halt. Zum Landen: langsam ankommen, Nase zum Himmel.
Contact. Doux comme une plume… ou presque.§Contact. Soft as a feather… or nearly.§Contacto. Suave como una pluma… o casi.§Kontakt. Sanft wie eine Feder… oder fast.
Un tour complet de Quillon, sans le toucher. Laisse la gravité faire le virage à ta place.§One full lap around Quillon, without touching it. Let gravity take the turn for you.§Una vuelta completa a Quillon, sin tocarlo. Deja que la gravedad haga el giro por ti.§Eine volle Runde um Quillon, ohne es zu berühren. Lass die Schwerkraft die Kurve für dich fliegen.
Ta première orbite. Les vieux pilotes disent : on ne lutte pas contre une planète, on danse avec.§Your first orbit. Old pilots say: you don’t fight a planet, you dance with it.§Tu primera órbita. Los viejos pilotos dicen: no se lucha contra un planeta, se baila con él.§Dein erster Orbit. Alte Piloten sagen: Gegen einen Planeten kämpft man nicht, man tanzt mit ihm.
Va jusqu’à la zone, près de Dorvane.§Go to the zone, near Dorvane.§Ve hasta la zona, cerca de Dorvane.§Flieg zur Zone in der Nähe von Dorvane.
Ramène-nous sur Séveris, maintenant. Le retour, c’est la moitié du voyage.§Take us back to Séveris now. The way back is half the journey.§Llévanos de vuelta a Séveris. El regreso es la mitad del viaje.§Bring uns jetzt zurück nach Séveris. Der Rückweg ist die halbe Reise.
On sait partir et revenir. Il est temps de partir pour de bon.§We know how to leave and come back. Time to leave for good.§Sabemos irnos y volver. Es hora de irnos de verdad.§Aufbrechen und zurückkehren können wir. Zeit, richtig aufzubrechen.
Le gaz coûte cher. Varsa est lourde : frôle-la, elle te relancera gratuitement.§Gas is expensive. Varsa is heavy: skim it, and it will fling you onwards for free.§El gas es caro. Varsa es pesado: rózalo y te relanzará gratis.§Gas ist teuer. Varsa ist schwer: Streif es, und es schleudert dich gratis weiter.
Une fronde gravitationnelle. Le plus vieux tour de l’espace, et toujours le meilleur.§A gravity slingshot. The oldest trick in space, and still the best.§Una honda gravitatoria. El truco más viejo del espacio, y sigue siendo el mejor.§Ein Schwerkraft-Schleudermanöver. Der älteste Trick im All und immer noch der beste.
Brennoch file autour de Pellas. Ne vise pas où elle est : vise où elle sera.§Brennoch races around Pellas. Don’t aim where it is: aim where it will be.§Brennoch corre alrededor de Pellas. No apuntes adonde está: apunta adonde estará.§Brennoch saust um Pellas. Ziel nicht dorthin, wo es ist: Ziel dorthin, wo es sein wird.
Posé sur une cible qui bouge. Je retire ce que j’ai dit sur la plume.§Landed on a moving target. I take back what I said about the feather.§Posado en un blanco que se mueve. Retiro lo que dije de la pluma.§Auf einem beweglichen Ziel gelandet. Das mit der Feder nehme ich zurück.
Un tour complet de Neyra, la planète aux anneaux.§One full lap around Neyra, the ringed planet.§Una vuelta completa a Neyra, el planeta de los anillos.§Eine volle Runde um Neyra, den Planeten mit den Ringen.
Maintenant, la zone. Garde de la marge.§Now the zone. Leave yourself some margin.§Ahora, la zona. Deja margen.§Jetzt die Zone. Lass etwas Abstand.
J’ai photographié les anneaux pendant que tu pilotais. Tu ne regardais pas, hein ?§I photographed the rings while you were flying. You weren’t looking, were you?§He fotografiado los anillos mientras pilotabas. No estabas mirando, ¿eh?§Ich habe die Ringe fotografiert, während du geflogen bist. Du hast nicht hingesehen, was?
Hespéra, notre première étoile. Retiens deux choses : à l’ombre d’une planète, tes moteurs se coupent ; trop près d’elle, elle t’aspire.§Hespéra, our first star. Remember two things: in a planet’s shadow, your engines cut out; too close to the star, it pulls you in.§Hespéra, nuestra primera estrella. Recuerda dos cosas: a la sombra de un planeta, tus motores se apagan; demasiado cerca de ella, te aspira.§Hespéra, unser erster Stern. Merk dir zwei Dinge: Im Schatten eines Planeten fallen deine Triebwerke aus; zu nah am Stern saugt er dich an.
La lumière, c’est la poussée. L’ombre, c’est la chute libre.§Light is thrust. Shadow is free fall.§La luz es el empuje. La sombra, la caída libre.§Licht ist Schub. Schatten ist freier Fall.
Gaudre se cache dans l’ombre de Sélènis. Prends ton élan en pleine lumière : là-bas, tu glisseras moteurs coupés.§Gaudre hides in the shadow of Sélènis. Gather speed in full light: over there, you’ll glide with engines off.§Gaudre se esconde en la sombra de Sélènis. Toma impulso a plena luz: allí te deslizarás con los motores apagados.§Gaudre versteckt sich im Schatten von Sélènis. Hol im vollen Licht Schwung: Dort gleitest du ohne Triebwerke.
Un atterrissage presque à l’aveugle. Bravo.§An almost blind landing. Well done.§Un aterrizaje casi a ciegas. Bravo.§Eine fast blinde Landung. Bravo.
Une ceinture de rochers entoure Wendar. Un seul caillou et c’est fini : trouve un passage, ou passe au large.§A belt of rocks surrounds Wendar. A single pebble and it’s over: find a gap, or go wide.§Un cinturón de rocas rodea Wendar. Una sola piedra y se acabó: encuentra un paso, o pasa de lejos.§Ein Felsgürtel umgibt Wendar. Ein einziger Stein und es ist vorbei: Finde eine Lücke oder flieg weit außen herum.
La Périphérie est derrière nous. Prochaine étape : la Mer d’Ambre.§The Periphery is behind us. Next stop: the Amber Sea.§La Periferia queda atrás. Próxima etapa: el Mar de Ámbar.§Die Peripherie liegt hinter uns. Nächste Etappe: das Bernsteinmeer.
La Mer d’Ambre. Des mondes de sable sous des ciels dorés, et des caravanes qui traversent sans moteur, de fronde en fronde. Orion veut apprendre leur art.§The Amber Sea. Worlds of sand under golden skies, and caravans that cross it without engines, from slingshot to slingshot. Orion wants to learn their art.§El Mar de Ámbar. Mundos de arena bajo cielos dorados, y caravanas que lo cruzan sin motor, de honda en honda. Orion quiere aprender su arte.§Das Bernsteinmeer. Sandwelten unter goldenen Himmeln und Karawanen, die es ohne Triebwerk durchqueren, von Schleuder zu Schleuder. Orion will ihre Kunst lernen.
Deux géantes, deux frondes. Une caravanière m’a dit : « La première te lance, la seconde te vise. »§Two giants, two slingshots. A caravan woman told me: “The first one throws you, the second one aims you.”§Dos gigantes, dos hondas. Una caravanera me dijo: «La primera te lanza, la segunda te apunta.»§Zwei Riesen, zwei Schleudern. Eine Karawanenführerin sagte mir: „Der erste wirft dich, der zweite zielt dich.“
Les caravaniers seraient fiers de toi.§The caravaners would be proud of you.§Los caravaneros estarían orgullosos de ti.§Die Karawanenleute wären stolz auf dich.
La Naine est petite, mais terriblement lourde. Près d’elle, tout va plus vite : fais-en le tour sans descendre trop bas.§The Dwarf is small, but terribly heavy. Everything goes faster near it: circle it without dropping too low.§La Enana es pequeña, pero terriblemente pesada. Cerca de ella, todo va más rápido: dale la vuelta sin bajar demasiado.§Der Zwerg ist klein, aber furchtbar schwer. In seiner Nähe geht alles schneller: Umrunde ihn, ohne zu tief zu kommen.
Arrache-toi à elle et file vers la zone. Il te faudra de l’élan.§Tear yourself away from it and head for the zone. You’ll need momentum.§Arráncate de ella y ve hacia la zona. Te hará falta impulso.§Reiß dich von ihm los und flieg zur Zone. Du wirst Schwung brauchen.
Petite et lourde. Je connais des gens comme ça.§Small and heavy. I know people like that.§Pequeña y pesada. Conozco a gente así.§Klein und schwer. Solche Leute kenne ich.
Deux lunes tournent autour de Sayyad. Pose-toi sur Djerran sans te faire faucher par l’autre.§Two moons circle Sayyad. Land on Djerran without being mown down by the other.§Dos lunas giran alrededor de Sayyad. Pósate en Djerran sin que la otra te siegue.§Zwei Monde kreisen um Sayyad. Lande auf Djerran, ohne vom anderen umgemäht zu werden.
La zone, maintenant. Attention au manège en sortant.§Now the zone. Mind the merry-go-round on your way out.§Ahora, la zona. Cuidado con el tiovivo al salir.§Jetzt die Zone. Achte beim Rausfliegen auf das Karussell.
Le manège tourne encore. Nous, on descend.§The merry-go-round is still turning. We’re getting off.§El tiovivo sigue girando. Nosotros nos bajamos.§Das Karussell dreht sich noch. Wir steigen aus.
Un tour de Ruqan. Derrière elle, son ombre te coupera les moteurs : entres-y avec assez de vitesse.§One lap around Ruqan. Behind it, its shadow will cut your engines: enter with enough speed.§Una vuelta a Ruqan. Detrás, su sombra te apagará los motores: entra con velocidad suficiente.§Eine Runde um Ruqan. Dahinter schaltet sein Schatten deine Triebwerke ab: Flieg schnell genug hinein.
Voler à contre-jour… Peu de pilotes savent faire ça.§Flying against the light… Few pilots can do that.§Volar a contraluz… Pocos pilotos saben hacerlo.§Fliegen im Gegenlicht… Das können nur wenige Piloten.
Trois mondes qu’aucune carte ne nomme. On va sur la plus froide : Glacia.§Three worlds no map names. We’re going to the coldest: Glacia.§Tres mundos que ningún mapa nombra. Vamos al más frío: Glacia.§Drei Welten, die keine Karte nennt. Wir fliegen zur kältesten: Glacia.
Glacia n’était sur aucune carte. Elle est sur la mienne, maintenant.§Glacia wasn’t on any map. It’s on mine now.§Glacia no estaba en ningún mapa. Ahora está en el mío.§Glacia war auf keiner Karte. Jetzt ist es auf meiner.
Trois zones, dans l’ordre. Une zone ratée coûte plus cher qu’une seconde perdue.§Three zones, in order. A missed zone costs more than a lost second.§Tres zonas, en orden. Una zona fallada cuesta más que un segundo perdido.§Drei Zonen, der Reihe nach. Eine verpasste Zone kostet mehr als eine verlorene Sekunde.
Deux ! Dernière ligne droite.§Two! Final stretch.§¡Dos! Última recta.§Zwei! Zielgerade.
Les caravaniers appellent ça « la course des trois puits ». Tu viens d’y battre un record : le tien.§The caravaners call this “the race of the three wells”. You’ve just beaten a record: your own.§Los caravaneros lo llaman «la carrera de los tres pozos». Acabas de batir un récord: el tuyo.§Die Karawanenleute nennen das „das Rennen der drei Brunnen“. Du hast gerade einen Rekord gebrochen: deinen.
Deux tours de Sîrrah. Sa lune Dahna te tirera dessus à chaque passage : corrige, ne lutte pas.§Two laps around Sîrrah. Its moon Dahna will pull on you at every pass: correct, don’t fight.§Dos vueltas a Sîrrah. Su luna Dahna tirará de ti en cada pasada: corrige, no luches.§Zwei Runden um Sîrrah. Sein Mond Dahna zieht bei jedem Durchgang an dir: Korrigiere, kämpf nicht.
Deux tours. Presque parfaits. Je ne dirai rien.§Two laps. Almost perfect. I won’t say a word.§Dos vueltas. Casi perfectas. No diré nada.§Zwei Runden. Fast perfekt. Ich sage nichts.
Ici, les murs du labyrinthe sont des ombres. Le chemin direct vers Jâmal est dans le noir, moteurs coupés : cherche les couloirs de lumière.§Here, the walls of the maze are shadows. The direct way to Jâmal is in the dark, engines off: look for the corridors of light.§Aquí, los muros del laberinto son sombras. El camino directo a Jâmal está a oscuras, con los motores apagados: busca los pasillos de luz.§Hier sind die Mauern des Labyrinths Schatten. Der direkte Weg nach Jâmal liegt im Dunkeln, ohne Triebwerke: Such die Korridore aus Licht.
Sortis du labyrinthe d’ombres. Les caravanes mettent trois jours.§Out of the maze of shadows. It takes the caravans three days.§Salimos del laberinto de sombras. Las caravanas tardan tres días.§Raus aus dem Schattenlabyrinth. Karawanen brauchen drei Tage.
Le grand tour : Qasbah d’abord.§The grand tour: Qasbah first.§El gran recorrido: primero Qasbah.§Die große Tour: zuerst Qasbah.
Et retour sur Rhâmis, tranquillement.§And back to Rhâmis, nice and easy.§Y de vuelta a Rhâmis, tranquilamente.§Und zurück nach Rhâmis, ganz gemütlich.
Les caravaniers parlent d’un empire, au-delà du sable, qui a perdu ses étoiles une à une. On passera par là.§The caravaners speak of an empire, beyond the sand, that lost its stars one by one. We’ll be going that way.§Los caravaneros hablan de un imperio, más allá de la arena, que perdió sus estrellas una a una. Pasaremos por allí.§Die Karawanenleute erzählen von einem Reich jenseits des Sandes, das seine Sterne einen nach dem anderen verlor. Da kommen wir vorbei.
Une odyssée en trois actes. D’abord, la zone…§An odyssey in three acts. First, the zone…§Una odisea en tres actos. Primero, la zona…§Eine Odyssee in drei Akten. Zuerst die Zone…
…et Barkhan pour finir. Elle tourne, ne l’oublie pas.§…and Barkhan to finish. It’s moving, don’t forget.§…y Barkhan para terminar. Gira, no lo olvides.§…und zum Schluss Barkhan. Es kreist, vergiss das nicht.
La Mer d’Ambre est traversée. Devant nous : les ruines de l’Ancien Empire.§The Amber Sea is crossed. Ahead of us: the ruins of the Ancient Empire.§Hemos cruzado el Mar de Ámbar. Ante nosotros: las ruinas del Antiguo Imperio.§Das Bernsteinmeer ist durchquert. Vor uns: die Ruinen des Alten Reiches.
L’Ancien Empire. Des cités grandes comme des mondes, éteintes depuis mille ans. Personne ne sait pourquoi ses habitants sont partis. Ses archives, elles, parlent encore.§The Ancient Empire. Cities as big as worlds, dark for a thousand years. No one knows why its people left. Its archives still speak.§El Antiguo Imperio. Ciudades grandes como mundos, apagadas desde hace mil años. Nadie sabe por qué se fueron sus habitantes. Sus archivos, en cambio, aún hablan.§Das Alte Reich. Städte, groß wie Welten, seit tausend Jahren erloschen. Niemand weiß, warum die Bewohner gingen. Ihre Archive aber sprechen noch.
…ici Imperis. Bételgeuse pâlit chaque jour. Nous partons vers le cœur de la galaxie…§…Imperis here. Betelgeuse grows paler every day. We are leaving for the heart of the galaxy…§…aquí Imperis. Betelgeuse palidece cada día. Partimos hacia el corazón de la galaxia…§…hier Imperis. Beteigeuze verblasst jeden Tag mehr. Wir brechen ins Herz der Galaxie auf…
Une archive de mille ans. Pose-toi sur Aurelon, je veux comprendre.§A thousand-year-old archive. Land on Aurelon, I want to understand.§Un archivo de hace mil años. Pósate en Aurelon, quiero entenderlo.§Ein tausend Jahre altes Archiv. Lande auf Aurelon, ich will es verstehen.
L’Empire n’est pas tombé. Il s’est enfui. Mais devant quoi ?§The Empire didn’t fall. It fled. But from what?§El Imperio no cayó. Huyó. Pero ¿de qué?§Das Reich ist nicht gefallen. Es ist geflohen. Aber wovor?
Deux soleils impériaux, deux zones d’aspiration. Ne t’approche d’aucun des deux.§Two imperial suns, two pull zones. Don’t go near either of them.§Dos soles imperiales, dos zonas de aspiración. No te acerques a ninguno.§Zwei kaiserliche Sonnen, zwei Sogzonen. Komm keiner von beiden nahe.
…Sol Regis faiblit. Couronne aussi. Ce n’est pas un hasard…§…Sol Regis is fading. So is Couronne. This is no accident…§…Sol Regis se debilita. Couronne también. No es casualidad…§…Sol Regis wird schwächer. Couronne auch. Das ist kein Zufall…
Sénéchal tourne, et son ombre tourne avec elle. Choisis ton moment.§Sénéchal turns, and its shadow turns with it. Choose your moment.§Sénéchal gira, y su sombra gira con él. Elige tu momento.§Sénéchal kreist, und sein Schatten mit ihm. Wähl den richtigen Moment.
Les ombres bougent, et tu bouges avec elles. Bien.§The shadows move, and you move with them. Good.§Las sombras se mueven, y tú te mueves con ellas. Bien.§Die Schatten wandern, und du wanderst mit ihnen. Gut.
Le Phare est une étoile qui tourne autour de Lucrèce. Sa lumière balaie le système : vole quand elle t’éclaire.§The Lighthouse is a star orbiting Lucrèce. Its light sweeps the system: fly when it shines on you.§El Faro es una estrella que gira alrededor de Lucrèce. Su luz barre el sistema: vuela cuando te ilumine.§Der Leuchtturm ist ein Stern, der um Lucrèce kreist. Sein Licht streicht durchs System: Flieg, wenn es dich trifft.
…le Phare guidait nos flottes. Nous le laissons allumé, pour ceux qui reviendront…§…the Lighthouse guided our fleets. We leave it lit, for those who will return…§…el Faro guiaba nuestras flotas. Lo dejamos encendido, para los que volverán…§…der Leuchtturm wies unseren Flotten den Weg. Wir lassen ihn brennen, für die, die zurückkehren…
Opaline et ses anneaux de cristal. Un tour, tout en douceur : il nous reste très peu de gaz.§Opaline and its crystal rings. One lap, very gently: we have very little gas left.§Opaline y sus anillos de cristal. Una vuelta, con mucha suavidad: nos queda muy poco gas.§Opaline und seine Kristallringe. Eine Runde, ganz sanft: Wir haben kaum noch Gas.
Je crois que c’est le plus bel endroit qu’on ait vu.§I think it’s the most beautiful place we’ve seen.§Creo que es el lugar más hermoso que hemos visto.§Ich glaube, das ist der schönste Ort, den wir je gesehen haben.
Une naine blanche : une étoile morte, minuscule et monstrueusement lourde. Fais-en le tour sans tomber.§A white dwarf: a dead star, tiny and monstrously heavy. Circle it without falling.§Una enana blanca: una estrella muerta, minúscula y monstruosamente pesada. Dale la vuelta sin caer.§Ein Weißer Zwerg: ein toter Stern, winzig und ungeheuer schwer. Umrunde ihn, ohne zu stürzen.
Maintenant, arrache-toi à elle.§Now tear yourself away from it.§Ahora, arráncate de ella.§Jetzt reiß dich von ihm los.
…les naines blanches, nous les appelions les tombes : des étoiles qui ont tout donné…§…white dwarfs, we called them the tombs: stars that gave everything…§…a las enanas blancas las llamábamos las tumbas: estrellas que lo dieron todo…§…die Weißen Zwerge nannten wir die Gräber: Sterne, die alles gegeben haben…
Cime est tout là-haut. Prends de l’élan avec un tour de Tribunal.§Cime is right at the top. Gather speed with a lap around Tribunal.§Cime está arriba del todo. Toma impulso con una vuelta a Tribunal.§Cime liegt ganz oben. Hol mit einer Runde um Tribunal Schwung.
Maintenant, monte. Économise le gaz.§Now climb. Save your gas.§Ahora, sube. Ahorra gas.§Jetzt steig auf. Spar Gas.
D’ici, on voit tout l’Empire. Toutes ses étoiles sont faibles. Toutes.§From here you can see the whole Empire. All its stars are weak. All of them.§Desde aquí se ve todo el Imperio. Todas sus estrellas son débiles. Todas.§Von hier sieht man das ganze Reich. Alle seine Sterne sind schwach. Alle.
Ces débris, c’est ce qui reste d’une flotte impériale. Ne touche à rien.§This debris is what remains of an imperial fleet. Don’t touch anything.§Estos restos son lo que queda de una flota imperial. No toques nada.§Diese Trümmer sind der Rest einer kaiserlichen Flotte. Berühr nichts.
Mécène. Pose-toi en douceur.§Mécène. Land gently.§Mécène. Pósate con suavidad.§Mécène. Lande sanft.
…ils prennent la lumière. Ils boivent les étoiles. Nous les appelons… [fin de l’enregistrement]§…they take the light. They drink the stars. We call them… [end of recording]§…se llevan la luz. Se beben las estrellas. Los llamamos… [fin de la grabación]§…sie nehmen das Licht. Sie trinken die Sterne. Wir nennen sie… [Ende der Aufzeichnung]
Castor et Pollux dansent l’une autour de l’autre. Entre deux étoiles, la gravité change sans arrêt.§Castor and Pollux dance around each other. Between two stars, gravity never stops changing.§Cástor y Pólux bailan uno alrededor del otro. Entre dos estrellas, la gravedad cambia sin parar.§Castor und Pollux tanzen umeinander. Zwischen zwei Sternen ändert sich die Schwerkraft ständig.
« Ils boivent les étoiles. » Je n’arrête pas d’y penser. Qui sont « ils » ?§“They drink the stars.” I can’t stop thinking about it. Who are “they”?§«Se beben las estrellas.» No dejo de pensar en ello. ¿Quiénes son «ellos»?§„Sie trinken die Sterne.“ Das geht mir nicht aus dem Kopf. Wer sind „sie“?
Poussière tourne autour de Vestale, qui tourne autour de Licteur. Une lune de lune : vise juste.§Poussière orbits Vestale, which orbits Licteur. A moon’s moon: aim true.§Poussière gira alrededor de Vestale, que gira alrededor de Licteur. Una luna de luna: apunta bien.§Poussière kreist um Vestale, das um Licteur kreist. Der Mond eines Mondes: Ziel genau.
L’Empire est derrière nous. Devant : la Nébuleuse de Cendre.§The Empire is behind us. Ahead: the Ash Nebula.§El Imperio queda atrás. Delante: la Nebulosa de Ceniza.§Das Reich liegt hinter uns. Vor uns: der Aschenebel.
La Nébuleuse de Cendre. Des étoiles colériques, des mondes brûlés et des nuits qui durent des années. Les pilotes prudents en font le tour. Orion dit que sa carte passe au milieu.§The Ash Nebula. Angry stars, burnt worlds and nights that last for years. Careful pilots go around it. Orion says his map goes straight through the middle.§La Nebulosa de Ceniza. Estrellas coléricas, mundos quemados y noches que duran años. Los pilotos prudentes la rodean. Orion dice que su mapa pasa por el medio.§Der Aschenebel. Zornige Sterne, verbrannte Welten und Nächte, die Jahre dauern. Vorsichtige Piloten umfliegen ihn. Orion sagt, seine Karte führt mittendurch.
Hiver est plongée dans la nuit polaire. Tu y arriveras moteurs coupés : prépare ta trajectoire tant qu’il fait jour.§Hiver is deep in the polar night. You’ll arrive with engines off: plan your course while there’s light.§Hiver está sumido en la noche polar. Llegarás con los motores apagados: prepara tu trayectoria mientras haya luz.§Hiver liegt in der Polarnacht. Du kommst ohne Triebwerke an: Plane deine Bahn, solange es hell ist.
Un atterrissage dans le noir complet. Tu progresses, pilote.§A landing in total darkness. You’re getting better, pilot.§Un aterrizaje en la oscuridad total. Progresas, piloto.§Eine Landung in völliger Dunkelheit. Du wirst besser, Pilot.
Ronde tourne autour d’une étoile. Pose-toi dessus sans te laisser aspirer.§Ronde orbits a star. Land on it without getting sucked in.§Ronde gira alrededor de una estrella. Pósate en ella sin dejarte aspirar.§Ronde kreist um einen Stern. Lande darauf, ohne dich ansaugen zu lassen.
Le carrousel tourne toujours. Et nous, toujours entiers.§The carousel is still turning. And we’re still in one piece.§El carrusel sigue girando. Y nosotros, enteros.§Das Karussell dreht sich immer noch. Und wir sind immer noch heil.
Une longue chute à travers la nébuleuse. D’abord, la zone.§A long fall through the nebula. First, the zone.§Una larga caída a través de la nebulosa. Primero, la zona.§Ein langer Fall durch den Nebel. Zuerst die Zone.
Moloch, tout en bas. Freine tôt, pas en arrivant.§Moloch, all the way down. Brake early, not on arrival.§Moloch, abajo del todo. Frena pronto, no al llegar.§Moloch, ganz unten. Brems früh, nicht erst bei der Ankunft.
Quatre mille mètres de chute, et pas une égratignure.§A four-thousand-metre fall, and not a scratch.§Cuatro mil metros de caída, y ni un rasguño.§Viertausend Meter gefallen und kein Kratzer.
Trois étoiles, trois couleurs. Chacune aspire : passe entre elles, jamais trop près.§Three stars, three colours. Each one pulls: go between them, never too close.§Tres estrellas, tres colores. Cada una aspira: pasa entre ellas, nunca demasiado cerca.§Drei Sterne, drei Farben. Jeder zieht dich an: Flieg zwischen ihnen durch, nie zu nah.
Rouge, or et bleu. Je garde l’image.§Red, gold and blue. I’m keeping that picture.§Rojo, oro y azul. Me quedo con la imagen.§Rot, Gold und Blau. Dieses Bild behalte ich.
Deux tours de Pourpre. Ses lunes croiseront ta route à chaque passage.§Two laps around Purple. Its moons will cross your path at every pass.§Dos vueltas a Púrpura. Sus lunas se cruzarán contigo en cada pasada.§Zwei Runden um Purpur. Seine Monde kreuzen bei jedem Durchgang deinen Weg.
Ambre, maintenant : elle tourne aussi.§Now Amber: it’s moving too.§Ahora Ámbar: también gira.§Jetzt Bernstein: Es kreist auch.
Je capte un signal, très loin, vers le cœur. Il est ancien. Et il me ressemble.§I’m picking up a signal, very far away, towards the core. It’s ancient. And it’s like me.§Capto una señal, muy lejos, hacia el corazón. Es antigua. Y se parece a mí.§Ich empfange ein Signal, sehr weit weg, Richtung Kern. Es ist uralt. Und es ähnelt mir.
Un slalom entre trois ceintures. Trois zones, dans l’ordre.§A slalom between three belts. Three zones, in order.§Un eslalon entre tres cinturones. Tres zonas, en orden.§Ein Slalom zwischen drei Gürteln. Drei Zonen, der Reihe nach.
Deux. La dernière est la plus serrée.§Two. The last one is the tightest.§Dos. La última es la más estrecha.§Zwei. Die letzte ist die engste.
Les rochers ne t’ont même pas vu passer.§The rocks didn’t even see you go by.§Las rocas ni te han visto pasar.§Die Felsen haben dich nicht mal bemerkt.
La Lune lointaine, tout là-haut.§The Far Moon, right up there.§La Luna Lejana, allá arriba.§Der Ferne Mond, ganz da oben.
Maintenant, redescends jusqu’à Braséa. C’est loin : garde du gaz.§Now go back down to Braséa. It’s far: save some gas.§Ahora, vuelve a bajar hasta Braséa. Está lejos: guarda gas.§Jetzt wieder runter nach Braséa. Es ist weit: Spar Gas auf.
Retour à la maison… Pilote, je crois que je sais où est la mienne : au cœur de la galaxie.§Back home… Pilot, I think I know where mine is: at the heart of the galaxy.§De vuelta a casa… Piloto, creo que sé dónde está la mía: en el corazón de la galaxia.§Zurück nach Hause… Pilot, ich glaube, ich weiß, wo meins ist: im Herzen der Galaxie.
Calderon tourne autour du Cœur, au milieu d’une ceinture. Fais-en le tour.§Calderon orbits the Heart, in the middle of a belt. Circle it.§Calderon gira alrededor del Corazón, en medio de un cinturón. Dale la vuelta.§Calderon kreist um das Herz, mitten in einem Gürtel. Umrunde es.
La Lune bleue. Doucement.§The Blue Moon. Gently.§La Luna Azul. Despacio.§Der Blaue Mond. Sachte.
Le signal se précise : ce sont des coordonnées. Les mêmes que sur ma carte.§The signal is clearer: coordinates. The same ones as on my map.§La señal se aclara: son coordenadas. Las mismas que en mi mapa.§Das Signal wird klarer: Es sind Koordinaten. Dieselben wie auf meiner Karte.
Trois lunes tournent ici. Pose-toi sur la première…§Three moons are circling here. Land on the first…§Aquí giran tres lunas. Pósate en la primera…§Drei Monde kreisen hier. Lande auf dem ersten…
Trois lunes, trois atterrissages. Tu voles comme une caravanière.§Three moons, three landings. You fly like a caravan pilot.§Tres lunas, tres aterrizajes. Vuelas como una caravanera.§Drei Monde, drei Landungen. Du fliegst wie eine Karawanenführerin.
Dernière traversée de la nébuleuse. Un tour de Rougeoie…§Last crossing of the nebula. One lap around Rougeoie…§Última travesía de la nebulosa. Una vuelta a Rougeoie…§Letzte Durchquerung des Nebels. Eine Runde um Rougeoie…
…et Terminus. Au-delà commencent les Marches de Givre.§…and Terminus. Beyond it, the Frost Marches begin.§…y Terminus. Más allá empiezan las Marcas de Escarcha.§…und Terminus. Dahinter beginnen die Frostmarken.
Sous la glace, là-bas, je détecte une machine. Très vieille. Elle m’appelle.§Under the ice, over there, I’m detecting a machine. Very old. It’s calling me.§Bajo el hielo, allí, detecto una máquina. Muy vieja. Me llama.§Unter dem Eis dort entdecke ich eine Maschine. Sehr alt. Sie ruft mich.
La machine sous la glace était un moteur Gamma. Il ne pousse pas le vaisseau : il pousse le monde sur lequel tu es posé.§The machine under the ice was a Gamma engine. It doesn’t push the ship: it pushes the world you’ve landed on.§La máquina bajo el hielo era un motor Gamma. No empuja la nave: empuja el mundo en el que estás posado.§Die Maschine unter dem Eis war ein Gamma-Triebwerk. Es schiebt nicht das Schiff: Es schiebt die Welt, auf der du gelandet bist.
Pose-toi sur le Bélier. Gamma prêt ?§Land on the Ram. Gamma ready?§Pósate en el Ariete. ¿Gamma listo?§Lande auf dem Rammbock. Gamma bereit?
Lance le Bélier sur la Cible. Et éjecte-toi avant l’impact !§Throw the Ram at the Target. And eject before impact!§Lanza el Ariete contra el Blanco. ¡Y eyéctate antes del impacto!§Wirf den Rammbock auf das Ziel. Und steig vor dem Aufprall aus!
Tu viens de déplacer une lune. La galaxie va devoir s’habituer à nous.§You’ve just moved a moon. The galaxy will have to get used to us.§Acabas de mover una luna. La galaxia tendrá que acostumbrarse a nosotros.§Du hast gerade einen Mond bewegt. Die Galaxie wird sich an uns gewöhnen müssen.
Le Gamma se charge au bord d’une étoile : quelques secondes dans son halo, pas plus près.§Gamma charges at the edge of a star: a few seconds in its halo, no closer.§Gamma se carga al borde de una estrella: unos segundos en su halo, no más cerca.§Gamma lädt sich am Rand eines Sterns auf: ein paar Sekunden in seinem Halo, nicht näher.
Pose-toi sur l’Offrande.§Land on the Offering.§Pósate en la Ofrenda.§Lande auf der Opfergabe.
Pousse-la dans le Brasier. Une étoile qu’on nourrit grandit.§Push it into the Blaze. A star that is fed grows.§Empújala a la Hoguera. Una estrella alimentada crece.§Schieb sie in den Glutofen. Ein Stern, den man füttert, wächst.
Norrvik, pour souffler.§Norrvik, to catch our breath.§Norrvik, para tomar aliento.§Norrvik, zum Durchatmen.
Le Brasier brille plus fort. On peut rendre de la lumière, pas seulement en prendre.§The Blaze burns brighter. You can give light back, not just take it.§La Hoguera brilla más. Se puede devolver la luz, no solo tomarla.§Der Glutofen leuchtet heller. Man kann Licht auch zurückgeben, nicht nur nehmen.
La Toupie tourne sur elle-même. Pose-toi et laisse-toi porter.§The Spinner turns on itself. Land and let it carry you.§La Peonza gira sobre sí misma. Pósate y déjate llevar.§Der Kreisel dreht sich um sich selbst. Lande und lass dich tragen.
Lance-le sur la Toupie !§Throw it at the Spinner!§¡Lánzalo contra la Peonza!§Wirf ihn auf den Kreisel!
Une toupie et un bélier. Le jeu de quilles des géants.§A spinning top and a ram. Skittles for giants.§Una peonza y un ariete. Los bolos de los gigantes.§Ein Kreisel und ein Rammbock. Kegeln für Riesen.
Du billard, avec des lunes. Charge d’abord.§Billiards, with moons. Charge first.§Billar, con lunas. Primero carga.§Billard mit Monden. Erst aufladen.
Et rentre dans la Poche.§And into the Pocket.§Y a la Tronera.§Und ab in die Tasche.
Pousse Io dans Vigile. Cette étoile a faim depuis longtemps.§Push Io into Vigile. That star has been hungry for a long time.§Empuja Ío a Vigile. Esa estrella tiene hambre desde hace mucho.§Schieb Io in Vigile. Dieser Stern hat seit Langem Hunger.
Vigile s’éclaire. Quelque part, quelqu’un aura un peu plus chaud cet hiver.§Vigile lights up. Somewhere, someone will be a little warmer this winter.§Vigile se ilumina. En algún lugar, alguien pasará un poco menos de frío este invierno.§Vigile leuchtet auf. Irgendwo wird es jemand diesen Winter etwas wärmer haben.
L’Écho se cache derrière le Massif : contourne-le, ou fais ricocher.§The Echo hides behind the Massif: go around it, or bounce your shot.§El Eco se esconde tras el Macizo: rodéalo, o haz carambola.§Das Echo versteckt sich hinter dem Massiv: Flieg herum oder spiel über Bande.
Un ricochet sur une planète. Je n’aurais pas parié dessus.§A ricochet off a planet. I wouldn’t have bet on it.§Un rebote en un planeta. No habría apostado por ello.§Ein Abpraller an einem Planeten. Darauf hätte ich nicht gewettet.
Deux étoiles jumelles qui ont faim. Charge le Gamma.§Two hungry twin stars. Charge Gamma.§Dos estrellas gemelas con hambre. Carga Gamma.§Zwei hungrige Zwillingssterne. Lade Gamma.
Nourris Pollux : des jumeaux doivent rester égaux.§Feed Pollux: twins must stay equal.§Alimenta a Pólux: los gemelos deben seguir iguales.§Füttere Pollux: Zwillinge müssen gleich bleiben.
Deux étoiles nourries. Tu deviens jardinier d’étoiles.§Two stars fed. You’re becoming a star gardener.§Dos estrellas alimentadas. Te estás volviendo jardinero de estrellas.§Zwei Sterne gefüttert. Du wirst noch Sternengärtner.
Pousse-le sur le Domino…§Push it onto the Domino…§Empújalo contra el Dominó…§Schieb ihn auf den Dominostein…
…et le Domino ira nourrir la Fournaise.§…and the Domino will feed the Furnace.§…y el Dominó alimentará el Horno.§…und der Dominostein füttert den Schmelzofen.
Un seul geste, et trois mondes qui bougent.§A single move, and three worlds in motion.§Un solo gesto, y tres mundos que se mueven.§Eine einzige Bewegung, und drei Welten rollen.
Les lunes de Kristvik. Pose-toi sur Callisto.§The moons of Kristvik. Land on Callisto.§Las lunas de Kristvik. Pósate en Calisto.§Die Monde von Kristvik. Lande auf Kallisto.
Kristvik a une lune de moins. Je doute qu’elle s’en plaigne.§Kristvik has one moon less. I doubt it will complain.§Kristvik tiene una luna menos. Dudo que se queje.§Kristvik hat einen Mond weniger. Ich glaube kaum, dass es sich beschwert.
Le grand examen. Un tour de Rimfrost.§The big exam. One lap around Rimfrost.§El gran examen. Una vuelta a Rimfrost.§Die große Prüfung. Eine Runde um Rimfrost.
Tu maîtrises le Gamma. Devant nous : le Cœur de la Galaxie.§You’ve mastered Gamma. Ahead of us: the Heart of the Galaxy.§Dominas Gamma. Ante nosotros: el Corazón de la Galaxia.§Du beherrschst Gamma. Vor uns: das Herz der Galaxie.
Le Cœur de la Galaxie. Ici naissent les étoiles, et ici, peut-être, sont nés ceux qui ont construit Orion. Sa carte s’arrête là. Sa mémoire, elle, commence à revenir.§The Heart of the Galaxy. Here stars are born, and here, perhaps, so were those who built Orion. His map ends there. His memory is beginning to return.§El Corazón de la Galaxia. Aquí nacen las estrellas, y aquí, quizá, nacieron quienes construyeron a Orion. Su mapa termina ahí. Su memoria, en cambio, empieza a volver.§Das Herz der Galaxie. Hier werden Sterne geboren, und hier vielleicht auch jene, die Orion gebaut haben. Seine Karte endet hier. Seine Erinnerung aber kehrt langsam zurück.
Une géante rouge en fin de vie. Charge à sa lumière.§A red giant near its end. Charge in its light.§Una gigante roja al final de su vida. Carga con su luz.§Ein Roter Riese am Ende seines Lebens. Lade dich in seinem Licht auf.
Ça me revient : j’ai été construit ici. Pour rallumer les étoiles.§It’s coming back to me: I was built here. To relight the stars.§Ya lo recuerdo: me construyeron aquí. Para volver a encender las estrellas.§Jetzt fällt es mir ein: Ich wurde hier gebaut. Um die Sterne wieder anzuzünden.
Vise le But. Il est loin : Nexara courbera ton tir.§Aim for the Goal. It’s far: Nexara will bend your shot.§Apunta a la Portería. Está lejos: Nexara curvará tu tiro.§Ziel auf das Tor. Es ist weit: Nexara wird deinen Schuss krümmen.
Pose-toi dessus, elle tourne encore.§Land on it, it’s still spinning.§Pósate encima, todavía gira.§Lande darauf, er dreht sich noch.
Mes constructeurs adoraient ce genre de jeu. Moi aussi, apparemment.§My builders loved this kind of game. So do I, apparently.§A mis constructores les encantaban estos juegos. A mí también, por lo visto.§Meine Erbauer liebten solche Spiele. Ich offenbar auch.
L’Éclipse cache l’Aube à Primordia depuis des siècles. Charge le Gamma.§The Eclipse has hidden the Dawn from Primordia for centuries. Charge Gamma.§El Eclipse oculta el Alba a Primordia desde hace siglos. Carga Gamma.§Die Finsternis verbirgt Primordia seit Jahrhunderten die Morgenröte. Lade Gamma.
Pousse l’Éclipse hors du chemin.§Push the Eclipse out of the way.§Empuja el Eclipse fuera del camino.§Schieb die Finsternis aus dem Weg.
Primordia voit le jour pour la première fois depuis des siècles. C’était ça, mon travail.§Primordia sees daylight for the first time in centuries. That was it, my job.§Primordia ve la luz del día por primera vez en siglos. Ese era mi trabajo.§Primordia sieht zum ersten Mal seit Jahrhunderten Tageslicht. Das war meine Aufgabe.
Comme celui de l’Empire, ce phare attend ceux qui reviennent.§Like the Empire’s, this lighthouse waits for those who return.§Como el del Imperio, este faro espera a los que vuelven.§Wie der des Reiches wartet dieser Leuchtturm auf die, die zurückkehren.
Trois soleils à soigner. Charge le Gamma.§Three suns to heal. Charge Gamma.§Tres soles que curar. Carga Gamma.§Drei Sonnen zu heilen. Lade Gamma.
Trois soleils ravivés. Je ne me suis jamais senti aussi utile.§Three suns revived. I’ve never felt so useful.§Tres soles reavivados. Nunca me he sentido tan útil.§Drei Sonnen wiederbelebt. Ich habe mich nie so nützlich gefühlt.
Cælum. Oui : toute une planète.§Cælum. Yes: a whole planet.§Cælum. Sí: todo un planeta.§Cælum. Ja: ein ganzer Planet.
Amalthée. Si elle est encore là.§Amalthea. If it’s still there.§Amaltea. Si aún sigue ahí.§Amalthea. Falls sie noch da ist.
J’ai lancé une planète. Mes constructeurs seraient fiers… ou horrifiés.§I threw a planet. My builders would be proud… or horrified.§He lanzado un planeta. Mis constructores estarían orgullosos… u horrorizados.§Ich habe einen Planeten geworfen. Meine Erbauer wären stolz… oder entsetzt.
Le Sommet. On y est presque.§The Summit. We’re almost there.§La Cima. Ya casi estamos.§Der Gipfel. Wir sind fast da.
D’ici, je vois le centre exact de ma carte : deux étoiles, Alpha et Bêta.§From here, I can see the exact centre of my map: two stars, Alpha and Beta.§Desde aquí veo el centro exacto de mi mapa: dos estrellas, Alfa y Beta.§Von hier sehe ich die genaue Mitte meiner Karte: zwei Sterne, Alpha und Beta.
Le Maelström dévore tout ce qui l’approche. Charge, prudemment.§The Maelstrom devours anything that comes near. Charge, carefully.§El Maelstrom devora todo lo que se acerca. Carga, con prudencia.§Der Mahlstrom verschlingt alles, was ihm nahe kommt. Lade vorsichtig auf.
Seraphis. Sortons d’ici.§Seraphis. Let’s get out of here.§Seraphis. Salgamos de aquí.§Seraphis. Nichts wie weg hier.
Entre Charybde et Scylla… et on est passés.§Between Scylla and Charybdis… and we’re through.§Entre Escila y Caribdis… y hemos pasado.§Zwischen Skylla und Charybdis… und wir sind durch.
Au centre de la carte : deux étoiles bien trop lourdes, Alpha et Bêta, et une arche. Les constructeurs d’Orion lui ont laissé un dernier ordre : « Quand elles seront prêtes, allume la porte. »§At the centre of the map: two stars that are far too heavy, Alpha and Beta, and an ark. Orion’s builders left him one last order: “When they are ready, light the gate.”§En el centro del mapa: dos estrellas demasiado pesadas, Alfa y Beta, y un arca. Los constructores de Orion le dejaron una última orden: «Cuando estén listas, enciende la puerta.»§In der Mitte der Karte: zwei viel zu schwere Sterne, Alpha und Beta, und eine Arche. Orions Erbauer hinterließen ihm einen letzten Befehl: „Wenn sie bereit sind, entzünde das Tor.“
Nourris Alpha. Elle va s’effondrer… Je crois que c’est ça, la porte.§Feed Alpha. It will collapse… I think that’s it, the gate.§Alimenta a Alfa. Va a derrumbarse… Creo que eso es la puerta.§Füttere Alpha. Er wird zusammenstürzen… Ich glaube, das ist es, das Tor.
Un trou noir vient de naître. Tout ce qui écoute dans la galaxie l’a entendu. Pilote… je ne suis plus sûr que c’était une bonne idée.§A black hole has just been born. Everything that listens in the galaxy heard it. Pilot… I’m no longer sure that was a good idea.§Acaba de nacer un agujero negro. Todo lo que escucha en la galaxia lo ha oído. Piloto… ya no estoy seguro de que fuera buena idea.§Ein Schwarzes Loch ist gerade entstanden. Alles, was in der Galaxie lauscht, hat es gehört. Pilot… ich bin nicht mehr sicher, ob das eine gute Idee war.
un Moissonneur en fuite§a fleeing Harvester§un Cosechador en fuga§ein flüchtender Ernter
Trois jours que la Terre a retrouvé son Soleil.\nCette nuit, Orion a refait ses calculs cent fois : au cœur de la galaxie, autour de la porte qu’il a allumée, des étoiles manquent.\nEt quelque chose, là-bas, vient de se tourner vers nous.§Three days since Earth got its Sun back.\nTonight, Orion redid his calculations a hundred times: at the heart of the galaxy, around the gate he lit, stars are missing.\nAnd something, over there, has just turned towards us.§Hace tres días que la Tierra recuperó su Sol.\nEsta noche, Orion ha repetido sus cálculos cien veces: en el corazón de la galaxia, alrededor de la puerta que encendió, faltan estrellas.\nY algo, allí, acaba de volverse hacia nosotros.§Seit drei Tagen hat die Erde ihre Sonne wieder.\nHeute Nacht hat Orion hundertmal nachgerechnet: Im Herzen der Galaxie, rund um das Tor, das er entzündet hat, fehlen Sterne.\nUnd etwas hat sich dort gerade uns zugewandt.
Pose-toi sur la Lune. Je veux mesurer quelque chose, loin de la lumière des villes.§Land on the Moon. I want to measure something, far from the city lights.§Pósate en la Luna. Quiero medir algo, lejos de la luz de las ciudades.§Lande auf dem Mond. Ich will etwas messen, fern vom Licht der Städte.
Ces deux étoiles… elles tombent l’une vers l’autre. Passe dans la zone, vite, avant qu’elles se touchent !§Those two stars… they’re falling towards each other. Go through the zone, quick, before they touch!§Esas dos estrellas… caen una hacia la otra. ¡Pasa por la zona, rápido, antes de que se toquen!§Diese zwei Sterne… sie stürzen aufeinander zu. Flieg durch die Zone, schnell, bevor sie sich berühren!
Orion. Dis-moi que ce n’est pas ce que je crois.§Orion. Tell me that isn’t what I think it is.§Orion. Dime que no es lo que creo.§Orion. Sag mir, dass das nicht ist, was ich denke.
Un trou noir, né sous nos yeux. Fonce vers Mars, et garde tes distances !§A black hole, born before our eyes. Race to Mars, and keep your distance!§Un agujero negro, nacido ante nuestros ojos. ¡Corre hacia Marte y mantén las distancias!§Ein Schwarzes Loch, vor unseren Augen geboren. Ab zum Mars, und halt Abstand!
Un vaisseau au-dessus de Vesta. Ce n’est pas un Moissonneur… Il tire ! Passe entre ses tirs et frôle Jupiter.§A ship above Vesta. It’s not a Harvester… It’s firing! Slip between its shots and skim Jupiter.§Una nave sobre Vesta. No es un Cosechador… ¡Dispara! Pasa entre sus tiros y roza Júpiter.§Ein Schiff über Vesta. Das ist kein Ernter… Es schießt! Flieg zwischen den Schüssen durch und streif Jupiter.
PREMIER FEU. NOUS AVONS VU TA LUMIÈRE OUVRIR LA BOUCHE.§FIRST FIRE. WE SAW YOUR LIGHT OPEN THE MOUTH.§PRIMER FUEGO. VIMOS TU LUZ ABRIR LA BOCA.§ERSTES FEUER. WIR SAHEN DEIN LICHT DEN SCHLUND ÖFFNEN.
Un second fonce sur Jupiter ! File vers Neptune, ne regarde pas derrière toi.§A second one is rushing at Jupiter! Head for Neptune, don’t look behind you.§¡Un segundo se lanza sobre Júpiter! Ve hacia Neptuno, no mires atrás.§Ein zweites rast auf Jupiter zu! Flieg zum Neptun, schau nicht zurück.
« Premier Feu ». Ils savent que c’est moi qui ai ouvert la porte. Et ils viennent m’en remercier.§“First Fire”. They know it was me who opened the gate. And they’ve come to thank me.§«Primer Fuego». Saben que fui yo quien abrió la puerta. Y vienen a darme las gracias.§„Erstes Feuer“. Sie wissen, dass ich das Tor geöffnet habe. Und sie kommen, um mir zu danken.
Ils sont sortis du cœur de la galaxie par centaines.\nOrion les appelle les Kéthari : un peuple qui vivait autour du noyau, et qui prie le trou noir comme on prie un dieu.\nCe soir, leur avant-garde atteint Port-Aurore. Ses lunes sont habitées.§They came out of the heart of the galaxy in their hundreds.\nOrion calls them the Kéthari: a people who lived around the core, and who pray to the black hole as one prays to a god.\nTonight, their vanguard reaches Port-Aurore. Its moons are inhabited.§Salieron del corazón de la galaxia a centenares.\nOrion los llama los Kéthari: un pueblo que vivía alrededor del núcleo y que reza al agujero negro como se reza a un dios.\nEsta noche, su vanguardia alcanza Port-Aurore. Sus lunas están habitadas.§Zu Hunderten kamen sie aus dem Herzen der Galaxie.\nOrion nennt sie die Kéthari: ein Volk, das um den Kern lebte und zum Schwarzen Loch betet wie zu einem Gott.\nHeute Abend erreicht ihre Vorhut Port-Aurore. Seine Monde sind bewohnt.
Leurs coques sont pâles comme des os. Passe dans la zone : j’ai besoin de voir leurs armes.§Their hulls are pale as bone. Go through the zone: I need to see their weapons.§Sus cascos son pálidos como huesos. Pasa por la zona: necesito ver sus armas.§Ihre Rümpfe sind bleich wie Knochen. Flieg durch die Zone: Ich muss ihre Waffen sehen.
Écume ! Ils ont coupé Écume en deux… Il y avait trois mille personnes dessus.§Écume! They cut Écume in two… There were three thousand people on it.§¡Écume! Han partido Écume en dos… Había tres mil personas allí.§Écume! Sie haben Écume in zwei Teile geschnitten… Da waren dreitausend Menschen drauf.
Les réfugiés se regroupent sur Refuge-Vert. Pose-toi, montre-leur qu’on est là.§The refugees are gathering on Refuge-Vert. Land, show them we’re here.§Los refugiados se reúnen en Refuge-Vert. Pósate, que vean que estamos aquí.§Die Flüchtlinge sammeln sich auf Refuge-Vert. Lande, zeig ihnen, dass wir da sind.
Un Moissonneur passe à pleine vitesse. Même eux fuient. Refuge-Haut, vite !§A Harvester is passing at full speed. Even they are fleeing. Refuge-Haut, quick!§Un Cosechador pasa a toda velocidad. Hasta ellos huyen. ¡Refuge-Haut, rápido!§Ein Ernter rast vorbei. Selbst sie fliehen. Refuge-Haut, schnell!
Rendez-vous de la flotte dans cette zone. Tiens-la, malgré la Lame.§Fleet rendezvous in this zone. Hold it, despite the Blade.§La flota se reúne en esta zona. Mantenla, a pesar de la Hoja.§Die Flotte sammelt sich in dieser Zone. Halte sie, trotz der Klinge.
LA BOUCHE A FAIM. NOUS LA NOURRISSONS. PREMIER FEU, VIENS À NOUS.§THE MOUTH IS HUNGRY. WE FEED IT. FIRST FIRE, COME TO US.§LA BOCA TIENE HAMBRE. NOSOTROS LA ALIMENTAMOS. PRIMER FUEGO, VEN A NOSOTROS.§DER SCHLUND HAT HUNGER. WIR FÜTTERN IHN. ERSTES FEUER, KOMM ZU UNS.
La Sentinelle. Pose-toi, on tient conseil.§The Sentinel. Land, we’re holding council.§El Centinela. Pósate, celebramos consejo.§Die Schildwache. Lande, wir halten Rat.
Ils ne veulent ni nos planètes ni nos étoiles : ils veulent les donner à manger au trou. Et toi, Orion, c’est toi qu’ils veulent.§They want neither our planets nor our stars: they want to feed them to the hole. And you, Orion, it’s you they want.§No quieren nuestros planetas ni nuestras estrellas: quieren dárselos de comer al agujero. Y a ti, Orion, es a ti a quien quieren.§Sie wollen weder unsere Planeten noch unsere Sterne: Sie wollen sie dem Loch verfüttern. Und dich, Orion, dich wollen sie.
Ici, les Kéthari ne détruisent pas les mondes. Ils les offrent.\nIls arrachent les planètes à leur orbite et les jettent dans les étoiles mourantes, une à une, comme on jette du bois dans un feu.\nLe bûcher doit brûler assez fort pour que la Bouche l’entende.§Here, the Kéthari do not destroy worlds. They offer them.\nThey tear planets from their orbits and throw them into dying stars, one by one, like wood on a fire.\nThe pyre must burn brightly enough for the Mouth to hear it.§Aquí, los Kéthari no destruyen los mundos. Los ofrecen.\nArrancan los planetas de su órbita y los arrojan a las estrellas moribundas, uno a uno, como leña al fuego.\nLa pira debe arder lo bastante fuerte para que la Boca la oiga.§Hier zerstören die Kéthari die Welten nicht. Sie opfern sie.\nSie reißen Planeten aus ihrer Bahn und werfen sie in sterbende Sterne, einen nach dem anderen, wie Holz ins Feuer.\nDer Scheiterhaufen muss hell genug brennen, damit der Schlund ihn hört.
Cendre-Mère brille à peine, mais elle pèse toujours aussi lourd. Frôle-la : elle te lancera.§Cendre-Mère barely shines, but it is as heavy as ever. Skim it: it will fling you.§Cendre-Mère apenas brilla, pero sigue pesando lo mismo. Rózala: te lanzará.§Cendre-Mère leuchtet kaum noch, ist aber so schwer wie eh und je. Streif sie: Sie wird dich schleudern.
Un tour de Givre-Noir. Sans lumière, ses ombres sont immenses : garde ta vitesse.§One lap around Givre-Noir. Without light, its shadows are immense: keep your speed.§Una vuelta a Givre-Noir. Sin luz, sus sombras son inmensas: mantén la velocidad.§Eine Runde um Givre-Noir. Ohne Licht sind seine Schatten riesig: Halt dein Tempo.
Le Bûcheron arrache Offrande à son orbite… Elle tombe sur la Veuve !§The Woodcutter is tearing Offrande from its orbit… It’s falling onto the Widow!§El Leñador arranca Offrande de su órbita… ¡Cae sobre la Viuda!§Der Holzfäller reißt Offrande aus der Bahn… Es stürzt auf die Witwe!
Pose-toi sur l’Orpheline, et ne reste pas sur la trajectoire d’Offrande.§Land on the Orphan, and stay out of Offrande’s path.§Pósate en la Huérfana, y no te quedes en la trayectoria de Offrande.§Lande auf der Waise, und bleib nicht in Offrandes Bahn.
La Veuve a tout avalé. Frôle-la quand même : on n’a pas d’autre chemin.§The Widow has swallowed everything. Skim her anyway: we have no other way.§La Viuda se lo ha tragado todo. Rózala de todos modos: no hay otro camino.§Die Witwe hat alles verschluckt. Streif sie trotzdem: Wir haben keinen anderen Weg.
CE QUI BRÛLE NE MEURT PAS. CE QUI BRÛLE NOURRIT.§WHAT BURNS DOES NOT DIE. WHAT BURNS FEEDS.§LO QUE ARDE NO MUERE. LO QUE ARDE ALIMENTA.§WAS BRENNT, STIRBT NICHT. WAS BRENNT, NÄHRT.
Anneau-Mort part vers la Dernière ! File vers l’Abri !§Anneau-Mort is heading for the Last! Run to the Shelter!§¡Anneau-Mort va hacia la Última! ¡Corre al Abrigo!§Anneau-Mort fliegt auf die Letzte zu! Ab zum Unterstand!
Ils appellent ça une prière. Moi, j’appelle ça un incendie.§They call it a prayer. I call it arson.§Ellos lo llaman oración. Yo lo llamo incendio.§Sie nennen es ein Gebet. Ich nenne es Brandstiftung.
Les onze mille rescapés d’Halia et de Doria vivent sur deux petites planètes, autour de Lys, l’étoile que l’amirale Ysra leur avait choisie avant de mourir.\nDeux béliers kéthari foncent sur elles, lentement, sans tirer. Ils n’ont pas besoin de tirer.\nNos armes ne percent pas leurs coques. Une lune lancée au Gamma, si.§The eleven thousand survivors of Halia and Doria live on two small planets around Lys, the star Admiral Ysra chose for them before she died.\nTwo Kéthari rams are bearing down on them, slowly, without firing. They don’t need to fire.\nOur weapons can’t pierce their hulls. A moon launched with Gamma can.§Los once mil supervivientes de Halia y Doria viven en dos pequeños planetas, alrededor de Lys, la estrella que la almirante Ysra eligió para ellos antes de morir.\nDos arietes kéthari avanzan hacia ellos, despacio, sin disparar. No necesitan disparar.\nNuestras armas no atraviesan sus cascos. Una luna lanzada con Gamma, sí.§Die elftausend Überlebenden von Halia und Doria leben auf zwei kleinen Planeten um Lys, den Stern, den Admiralin Ysra vor ihrem Tod für sie ausgesucht hat.\nZwei Rammböcke der Kéthari halten auf sie zu, langsam, ohne zu schießen. Sie müssen nicht schießen.\nUnsere Waffen durchdringen ihre Rümpfe nicht. Ein mit Gamma geworfener Mond schon.
Charge le Gamma au bord d’Aldéa.§Charge Gamma at the edge of Aldéa.§Carga Gamma al borde de Aldéa.§Lade Gamma am Rand von Aldéa.
Pierre-une. Pose-toi, puis lance-la sur le Bélier.§Pierre-une. Land, then throw it at the Ram.§Pierre-une. Pósate y lánzala contra el Ariete.§Pierre-une. Lande, dann wirf es auf den Rammbock.
Vise juste, pilote. Derrière lui, il y a Nouvelle-Halia.§Aim true, pilot. Behind it is Nouvelle-Halia.§Apunta bien, piloto. Detrás está Nouvelle-Halia.§Ziel genau, Pilot. Dahinter liegt Nouvelle-Halia.
Il a éclaté ! Mais un second arrive, de l’autre côté !§It shattered! But a second one is coming, from the other side!§¡Ha estallado! ¡Pero llega un segundo, por el otro lado!§Er ist zerborsten! Aber ein zweiter kommt, von der anderen Seite!
Recharge au bord de Lys.§Recharge at the edge of Lys.§Recarga al borde de Lys.§Lade am Rand von Lys nach.
La Masse. Elle vise Doria-Sud. Une seule chance.§The Mace. It’s aiming at Doria-Sud. One chance only.§La Maza. Apunta a Doria-Sud. Una sola oportunidad.§Der Streitkolben. Er zielt auf Doria-Sud. Nur eine Chance.
Belvédère. Pose-toi, et regarde-les : ils sont tous dehors.§Belvédère. Land, and look at them: they’re all outside.§Belvédère. Pósate y míralos: están todos fuera.§Belvédère. Lande und sieh sie dir an: Sie sind alle draußen.
Onze mille vies. L’amirale leur avait promis une étoile. Ce soir, c’est toi qui as tenu sa promesse.§Eleven thousand lives. The admiral had promised them a star. Tonight, you’re the one who kept her promise.§Once mil vidas. La almirante les había prometido una estrella. Esta noche, eres tú quien ha cumplido su promesa.§Elftausend Leben. Die Admiralin hatte ihnen einen Stern versprochen. Heute Abend hast du ihr Versprechen gehalten.
Les Kéthari ont poussé Aube-de-feu et Crépuscule l’une contre l’autre. Leur escadre attend tout près, moteurs coupés, pour assister à la naissance.\nOrion veut voir de ses propres capteurs comment naît un trou noir.\nEt comment il traite ceux qui l’ont appelé.§The Kéthari have pushed Aube-de-feu and Crépuscule against each other. Their squadron waits close by, engines off, to witness the birth.\nOrion wants to see with his own sensors how a black hole is born.\nAnd how it treats those who called it.§Los Kéthari han empujado Aube-de-feu y Crépuscule una contra otra. Su escuadrón espera muy cerca, con los motores apagados, para asistir al nacimiento.\nOrion quiere ver con sus propios sensores cómo nace un agujero negro.\nY cómo trata a quienes lo llamaron.§Die Kéthari haben Aube-de-feu und Crépuscule gegeneinander geschoben. Ihr Geschwader wartet ganz nah, Triebwerke aus, um der Geburt beizuwohnen.\nOrion will mit eigenen Sensoren sehen, wie ein Schwarzes Loch entsteht.\nUnd wie es jene behandelt, die es gerufen haben.
Un tour d’Hélice, pendant qu’elles dansent.§One lap around Hélice, while they dance.§Una vuelta a Hélice, mientras bailan.§Eine Runde um Hélice, während sie tanzen.
Reste en vol dix secondes. Ne te pose nulle part. Regarde.§Stay in flight for ten seconds. Don’t land anywhere. Watch.§Sigue en vuelo diez segundos. No te poses en ningún sitio. Mira.§Bleib zehn Sekunden in der Luft. Lande nirgends. Schau hin.
BOUCHE, NOUS SOMMES À TOI.§MOUTH, WE ARE YOURS.§BOCA, SOMOS TUYOS.§SCHLUND, WIR SIND DEIN.
Il les avale ! Toute l’escadre ! Ils n’ont même pas essayé de fuir…§It’s swallowing them! The whole squadron! They didn’t even try to run…§¡Se los traga! ¡Todo el escuadrón! Ni siquiera han intentado huir…§Es verschlingt sie! Das ganze Geschwader! Sie haben nicht mal versucht zu fliehen…
Un dernier croiseur a tout vu. Il tire sur tout ce qui bouge. Frôle Tourmente, vite.§One last cruiser saw it all. It’s firing at anything that moves. Skim Tourmente, quick.§Un último crucero lo ha visto todo. Dispara a todo lo que se mueve. Roza Tourmente, rápido.§Ein letzter Kreuzer hat alles gesehen. Er schießt auf alles, was sich bewegt. Streif Tourmente, schnell.
Hors-d’atteinte. Pose-toi, et ne me demande pas ce que j’en pense.§Hors-d’atteinte. Land, and don’t ask me what I think about it.§Hors-d’atteinte. Pósate, y no me preguntes qué pienso de esto.§Hors-d’atteinte. Lande, und frag mich nicht, was ich davon halte.
Ils se sont laissé avaler. Ils l’ont voulu. On ne raisonne pas avec quelqu’un qui veut mourir pour son dieu, Kael.§They let themselves be swallowed. They wanted it. You can’t reason with someone who wants to die for his god, Kael.§Se dejaron tragar. Lo quisieron. No se razona con alguien que quiere morir por su dios, Kael.§Sie haben sich verschlingen lassen. Sie wollten es. Mit jemandem, der für seinen Gott sterben will, kann man nicht reden, Kael.
Lys faiblit. Le trou lui boit la lumière un peu plus chaque nuit, et les Kéthari ont trouvé où vivent les rescapés.\nKael a une idée folle : faire briller Lys plus fort que la soif du trou.\nIl faut lui offrir une lune.§Lys is fading. The hole drinks a little more of its light each night, and the Kéthari have found where the survivors live.\nKael has a crazy idea: make Lys shine brighter than the hole’s thirst.\nIt must be given a moon.§Lys se debilita. El agujero se bebe su luz un poco más cada noche, y los Kéthari han encontrado dónde viven los supervivientes.\nKael tiene una idea loca: hacer brillar Lys más que la sed del agujero.\nHay que regalarle una luna.§Lys wird schwächer. Das Loch trinkt jede Nacht etwas mehr von seinem Licht, und die Kéthari haben herausgefunden, wo die Überlebenden leben.\nKael hat eine verrückte Idee: Lys heller leuchten lassen, als das Loch durstig ist.\nMan muss ihm einen Mond schenken.
Charge le Gamma au bord d’Ardente.§Charge Gamma at the edge of Ardente.§Carga Gamma al borde de Ardente.§Lade Gamma am Rand von Ardente.
L’Offrande. Pose-toi, puis lance-la dans Lys.§The Offering. Land, then throw it into Lys.§La Ofrenda. Pósate y lánzala a Lys.§Die Opfergabe. Lande, dann wirf sie in Lys.
Deux faucilles kéthari ! Elles coupent Graine et Pétale… Lys, vite !§Two Kéthari sickles! They’re cutting Graine and Pétale… Lys, quick!§¡Dos hoces kéthari! Cortan Graine y Pétale… ¡Lys, rápido!§Zwei Sicheln der Kéthari! Sie zerschneiden Graine und Pétale… Lys, schnell!
Lys se ranime. Un tour de Témoin, pour voir si elle tient.§Lys is reviving. One lap around Témoin, to see if it holds.§Lys se reaviva. Una vuelta a Témoin, para ver si aguanta.§Lys lebt wieder auf. Eine Runde um Témoin, um zu sehen, ob er hält.
Un tireur vise Belvédère ! Pose-toi avant qu’il la coupe !§A shooter is aiming at Belvédère! Land before he cuts it!§¡Un tirador apunta a Belvédère! ¡Pósate antes de que lo corte!§Ein Schütze zielt auf Belvédère! Lande, bevor er es zerschneidet!
Halia. Rentre à la maison, pilote.§Halia. Come home, pilot.§Halia. Vuelve a casa, piloto.§Halia. Komm nach Hause, Pilot.
L’amirale leur avait promis une étoile qui ne s’éteindrait pas. Ce soir, la promesse tient. Merci, pilote.§The admiral had promised them a star that would not go out. Tonight, the promise holds. Thank you, pilot.§La almirante les había prometido una estrella que no se apagaría. Esta noche, la promesa se cumple. Gracias, piloto.§Die Admiralin hatte ihnen einen Stern versprochen, der nicht erlischt. Heute Abend hält das Versprechen. Danke, Pilot.
Pour atteindre le cœur, il faut traverser la Harpe : trois ceintures de glace tendues dans le vide.\nLes Moissonneurs l’appelaient « la dernière chanson ».\nLes Kéthari, eux, la brisent corde après corde pour ouvrir le chemin à leur flotte.§To reach the heart, you must cross the Harp: three belts of ice stretched across the void.\nThe Harvesters called it “the last song”.\nThe Kéthari are breaking it, string after string, to open the way for their fleet.§Para llegar al corazón, hay que cruzar el Arpa: tres cinturones de hielo tendidos en el vacío.\nLos Cosechadores la llamaban «la última canción».\nLos Kéthari la rompen, cuerda tras cuerda, para abrir paso a su flota.§Um das Herz zu erreichen, musst du die Harfe durchqueren: drei Eisgürtel, in die Leere gespannt.\nDie Ernter nannten sie „das letzte Lied“.\nDie Kéthari zerreißen sie, Saite für Saite, um ihrer Flotte den Weg zu öffnen.
Première zone, au bord de Grave.§First zone, at the edge of Grave.§Primera zona, al borde de Grave.§Erste Zone, am Rand von Grave.
Un Kéthari traverse la corde grave derrière toi ! La glace vole partout !§A Kéthari is crossing the low string behind you! Ice is flying everywhere!§¡Un kéthari atraviesa la cuerda grave detrás de ti! ¡El hielo vuela por todas partes!§Ein Kéthari durchbricht hinter dir die tiefe Saite! Überall fliegt Eis!
Médium à peine passée, ils la brisent aussi. Ils te suivent, note après note.§Barely past Médium and they’re breaking that one too. They follow you, note after note.§Apenas pasas Médium, también la rompen. Te siguen, nota tras nota.§Kaum ist Médium vorbei, zerreißen sie auch diese. Sie folgen dir, Ton für Ton.
LA CHANSON SE TAIT. LA BOUCHE PARLE.§THE SONG FALLS SILENT. THE MOUTH SPEAKS.§LA CANCIÓN CALLA. LA BOCA HABLA.§DAS LIED VERSTUMMT. DER SCHLUND SPRICHT.
Coda. Pose-toi sur la dernière note.§Coda. Land on the last note.§Coda. Pósate en la última nota.§Coda. Lande auf dem letzten Ton.
La Harpe ne chantera plus jamais. Mais on est passés, et elle a chanté pour nous une dernière fois.§The Harp will never sing again. But we got through, and it sang for us one last time.§El Arpa no volverá a cantar. Pero hemos pasado, y cantó para nosotros una última vez.§Die Harfe wird nie wieder singen. Aber wir sind durch, und sie hat ein letztes Mal für uns gesungen.
Toute une flotte de Moissonneurs dérive ici, coques ouvertes, moteurs froids, tournées dans tous les sens.\nLes Kéthari les ont rattrapés pendant qu’ils fuyaient.\nLeurs carcasses sont plus mortelles qu’un vaisseau armé : la moindre éraflure, et c’est fini.§A whole fleet of Harvesters drifts here, hulls open, engines cold, facing every which way.\nThe Kéthari caught up with them as they fled.\nTheir carcasses are deadlier than an armed ship: the slightest scratch, and it’s over.§Toda una flota de Cosechadores va aquí a la deriva, cascos abiertos, motores fríos, vueltos en todas direcciones.\nLos Kéthari los alcanzaron mientras huían.\nSus restos son más mortales que una nave armada: el menor rasguño, y se acabó.§Eine ganze Flotte von Erntern treibt hier, Rümpfe offen, Triebwerke kalt, in alle Richtungen gedreht.\nDie Kéthari haben sie auf der Flucht eingeholt.\nIhre Wracks sind tödlicher als ein bewaffnetes Schiff: der kleinste Kratzer, und es ist vorbei.
Frôle l’épave du Veilleur, sans la toucher : je dois lire son nom sur la coque.§Skim the wreck of the Watcher, without touching it: I need to read its name on the hull.§Roza el pecio del Vigilante, sin tocarlo: tengo que leer su nombre en el casco.§Streif das Wrack des Wächters, ohne es zu berühren: Ich muss den Namen am Rumpf lesen.
La Balise. Pose-toi, que je trace la suite.§Balise. Land, so I can plot the rest.§Balise. Pósate, para que trace lo que sigue.§Balise. Lande, damit ich den weiteren Kurs zeichnen kann.
L’épave du Glas. Rase-la : sa boîte noire émet encore.§The wreck of the Knell. Skim it close: its black box is still transmitting.§El pecio del Tañido. Pásalo rozando: su caja negra aún emite.§Das Wrack der Totenglocke. Flieg dicht heran: Der Flugschreiber sendet noch.
Entre ces deux épaves, il y a un couloir. J’en suis presque sûr.§Between those two wrecks there’s a corridor. I’m almost sure of it.§Entre esos dos pecios hay un pasillo. Estoy casi seguro.§Zwischen diesen zwei Wracks gibt es einen Korridor. Da bin ich fast sicher.
Le Linceul, le dernier à être tombé. Frôle-le, pour eux.§The Shroud, the last to fall. Skim it, for them.§El Sudario, el último en caer. Rózalo, por ellos.§Das Leichentuch, das letzte, das fiel. Streif es, für sie.
L’Autre-Rive. On a traversé le cimetière.§The Far Shore. We’ve crossed the graveyard.§La Otra Orilla. Hemos cruzado el cementerio.§Das Andere Ufer. Wir haben den Friedhof durchquert.
Ils fuyaient, eux aussi. Personne ne mérite de finir comme ça. Même pas eux.§They were fleeing too. No one deserves to end like this. Not even them.§Ellos también huían. Nadie merece acabar así. Ni siquiera ellos.§Auch sie waren auf der Flucht. Niemand verdient so ein Ende. Nicht mal sie.
Le Phare de l’Ancien Empire tourne toujours autour de Lanterne. Il attendait « ceux qui reviendront ».\nOrion pense que ses constructeurs y ont caché un message, dans la lumière même.\nLes Kéthari aussi. Leur Faucheur est déjà là, et il n’éclaire pas : il tranche.§The Lighthouse of the Ancient Empire still turns around Lanterne. It was waiting for “those who will return”.\nOrion thinks his builders hid a message in it, in the light itself.\nSo do the Kéthari. Their Reaper is already there, and it does not light the way: it cuts.§El Faro del Antiguo Imperio sigue girando alrededor de Lanterne. Esperaba a «los que volverán».\nOrion cree que sus constructores escondieron allí un mensaje, en la propia luz.\nLos Kéthari también. Su Segador ya está allí, y no ilumina: corta.§Der Leuchtturm des Alten Reiches kreist noch immer um Lanterne. Er wartete auf „die, die zurückkehren“.\nOrion glaubt, dass seine Erbauer darin eine Botschaft versteckt haben, im Licht selbst.\nDie Kéthari auch. Ihr Schnitter ist schon dort, und er leuchtet nicht: Er schneidet.
Écueil. Pose-toi, je cale mes capteurs sur la lumière du Phare.§Écueil. Land, I’m tuning my sensors to the Lighthouse’s light.§Écueil. Pósate, ajusto mis sensores a la luz del Faro.§Écueil. Lande, ich stelle meine Sensoren auf das Licht des Leuchtturms ein.
Le Faucheur ! Il tourne sur lui-même en tirant, comme un phare de mort !§The Reaper! It spins as it fires, like a lighthouse of death!§¡El Segador! ¡Gira sobre sí mismo disparando, como un faro de muerte!§Der Schnitter! Er dreht sich beim Schießen, wie ein Leuchtturm des Todes!
Frôle le Phare. Compte les tirs, passe entre deux éclairs.§Skim the Lighthouse. Count the shots, go between two flashes.§Roza el Faro. Cuenta los disparos, pasa entre dos destellos.§Streif den Leuchtturm. Zähl die Schüsse, flieg zwischen zwei Blitzen durch.
Récif. Je lis… je lis le message.§Récif. I’m reading… I’m reading the message.§Récif. Leo… leo el mensaje.§Récif. Ich lese… ich lese die Botschaft.
Port-Lumière. J’ai tout.§Port-Lumière. I have it all.§Port-Lumière. Lo tengo todo.§Port-Lumière. Ich habe alles.
Le message disait : « La porte n’était pas prête. » Alpha n’était pas prête, et je l’ai forcée. Tout ça, c’est ma faute.§The message said: “The gate was not ready.” Alpha wasn’t ready, and I forced it. All this is my fault.§El mensaje decía: «La puerta no estaba lista.» Alfa no estaba lista, y yo la forcé. Todo esto es culpa mía.§Die Botschaft lautete: „Das Tor war nicht bereit.“ Alpha war nicht bereit, und ich habe ihn gezwungen. Das alles ist meine Schuld.
Titan-Bleu et Titan-Rouge, les deux plus grosses étoiles du secteur, tombent l’une vers l’autre. L’armada kéthari les pousse depuis des semaines.\nQuand elles se toucheront, le trou qui naîtra pourra avaler des systèmes entiers.\nL’Archive des constructeurs est tout en haut, de l’autre côté.§Titan-Bleu and Titan-Rouge, the two biggest stars in the sector, are falling towards each other. The Kéthari armada has been pushing them for weeks.\nWhen they touch, the hole that is born could swallow entire systems.\nThe builders’ Archive is right at the top, on the other side.§Titan-Bleu y Titan-Rouge, las dos estrellas más grandes del sector, caen una hacia la otra. La armada kéthari las empuja desde hace semanas.\nCuando se toquen, el agujero que nazca podrá tragarse sistemas enteros.\nEl Archivo de los constructores está arriba del todo, al otro lado.§Titan-Bleu und Titan-Rouge, die zwei größten Sterne des Sektors, stürzen aufeinander zu. Die Armada der Kéthari schiebt sie seit Wochen.\nWenn sie sich berühren, kann das entstehende Loch ganze Systeme verschlingen.\nDas Archiv der Erbauer liegt ganz oben, auf der anderen Seite.
Frôle Tremplin, prends son élan !§Skim Tremplin, take its momentum!§¡Roza Tremplin, toma su impulso!§Streif Tremplin, nimm seinen Schwung mit!
Elles se touchent ! L’armada est aspirée… Pleins gaz, pilote, PLEINS GAZ !§They’re touching! The armada is being sucked in… Full throttle, pilot, FULL THROTTLE!§¡Se tocan! La armada es aspirada… ¡A todo gas, piloto, A TODO GAS!§Sie berühren sich! Die Armada wird eingesaugt… Vollgas, Pilot, VOLLGAS!
Rebond. Rase-la, ne freine surtout pas.§Rebond. Skim it close, and whatever you do, don’t brake.§Rebond. Pásalo rozando, y sobre todo no frenes.§Rebond. Flieg dicht vorbei und brems auf keinen Fall.
PREMIER FEU, TU FUIS LA BOUCHE ? LA BOUCHE NE FUIT PAS.§FIRST FIRE, YOU FLEE THE MOUTH? THE MOUTH DOES NOT FLEE.§PRIMER FUEGO, ¿HUYES DE LA BOCA? LA BOCA NO HUYE.§ERSTES FEUER, DU FLIEHST VOR DEM SCHLUND? DER SCHLUND FLIEHT NICHT.
La Couronne nous coupe la route. Frôle Contre-Vent et passe derrière elle.§The Crown is cutting us off. Skim Contre-Vent and go behind it.§La Corona nos corta el paso. Roza Contre-Vent y pasa por detrás.§Die Krone schneidet uns den Weg ab. Streif Contre-Vent und flieg dahinter vorbei.
Orion. Si tu entends ceci, la porte s’est ouverte trop tôt. Elle ne se refermera qu’en avalant une lumière née d’elle. La tienne.§Orion. If you can hear this, the gate opened too soon. It will only close by swallowing a light born of it. Yours.§Orion. Si oyes esto, la puerta se abrió demasiado pronto. Solo se cerrará tragándose una luz nacida de ella. La tuya.§Orion. Wenn du das hörst, hat sich das Tor zu früh geöffnet. Es schließt sich nur, wenn es ein Licht verschlingt, das aus ihm geboren wurde. Deines.
Acte IV · La Dernière Lumière§Act IV · The Last Light§Acto IV · La última luz§Akt IV · Das letzte Licht
Le berceau des constructeurs d’Orion : trois lunes-cités tournent autour de la Ruche-Mère. Ses plans ont été dessinés ici.\nOrion n’y est jamais venu. Les cités, elles, le reconnaissent.\nLes Kéthari ont suivi sa trace jusqu’ici, et ils veulent brûler ce qu’elles savent.§The cradle of Orion’s builders: three city-moons orbit the Mother Hive. His blueprints were drawn here.\nOrion has never been here. The cities recognise him.\nThe Kéthari followed his trail, and they want to burn what the cities know.§La cuna de los constructores de Orion: tres lunas ciudad giran alrededor de la Colmena Madre. Sus planos se dibujaron aquí.\nOrion nunca había venido. Las ciudades, en cambio, lo reconocen.\nLos Kéthari han seguido su rastro hasta aquí y quieren quemar lo que ellas saben.§Die Wiege von Orions Erbauern: Drei Stadtmonde kreisen um den Mutterstock. Hier wurden seine Pläne gezeichnet.\nOrion war nie hier. Die Städte aber erkennen ihn.\nDie Kéthari sind seiner Spur gefolgt und wollen verbrennen, was sie wissen.
Atelier. Les cités m’ouvrent leurs mémoires, une par une.§Atelier. The cities are opening their memories to me, one by one.§Atelier. Las ciudades me abren sus memorias, una a una.§Atelier. Die Städte öffnen mir ihre Speicher, einen nach dem anderen.
L’Incendiaire ! Il tire sur la Ruche-Mère, les cités vont y passer ! Mémoire, vite !§The Arsonist! It’s firing at the Mother Hive, the cities are next! Memory, quick!§¡El Incendiario! ¡Dispara a la Colmena Madre, las ciudades caerán! ¡Memoria, rápido!§Der Brandstifter! Er schießt auf den Mutterstock, die Städte sind dran! Erinnerung, schnell!
Clé. C’est la dernière.§Clé. It’s the last one.§Clé. Es la última.§Clé. Das ist die letzte.
Veilleuse. J’ai les plans. Ils disent : « Rallumer, puis refermer. »§Veilleuse. I have the plans. They say: “Relight, then close.”§Veilleuse. Tengo los planos. Dicen: «Volver a encender, luego cerrar.»§Veilleuse. Ich habe die Pläne. Darin steht: „Wieder entzünden, dann schließen.“
LA MÉMOIRE BRÛLE. LA BOUCHE SE SOUVIENT POUR TOUS.§MEMORY BURNS. THE MOUTH REMEMBERS FOR ALL.§LA MEMORIA ARDE. LA BOCA RECUERDA POR TODOS.§DIE ERINNERUNG BRENNT. DER SCHLUND ERINNERT SICH FÜR ALLE.
La Cité-Lumière. Pose-toi avant la Grande Ombre !§The City of Light. Land before the Great Shadow!§La Ciudad Luz. ¡Pósate antes que la Gran Sombra!§Die Lichtstadt. Lande vor dem Großen Schatten!
« Rallumer, puis refermer. » J’ai fait la moitié de mon travail. Il reste l’autre.§“Relight, then close.” I’ve done half my job. The other half remains.§«Volver a encender, luego cerrar.» He hecho la mitad de mi trabajo. Queda la otra.§„Wieder entzünden, dann schließen.“ Die Hälfte meiner Arbeit ist getan. Die andere fehlt noch.
Pour rejoindre l’Étoile-Sœur, il faut traverser la galaxie à l’envers, en suivant la carte d’Orion à rebours.\nAucun moteur n’est assez puissant pour ça. Il faudra voler l’élan des géantes.\nEt les Kéthari jettent leurs vaisseaux sur chaque géante dès que tu l’as frôlée.§To reach the Sister Star, you must cross the galaxy in reverse, following Orion’s map backwards.\nNo engine is powerful enough for that. You’ll have to steal the giants’ momentum.\nAnd the Kéthari throw their ships at each giant as soon as you have skimmed it.§Para llegar a la Estrella Hermana, hay que cruzar la galaxia al revés, siguiendo el mapa de Orion hacia atrás.\nNingún motor es lo bastante potente. Habrá que robar el impulso de las gigantes.\nY los Kéthari lanzan sus naves contra cada gigante en cuanto la has rozado.§Um den Schwesterstern zu erreichen, musst du die Galaxie rückwärts durchqueren, Orions Karte in umgekehrter Richtung.\nDafür ist kein Triebwerk stark genug. Du musst den Riesen ihren Schwung stehlen.\nUnd die Kéthari werfen ihre Schiffe auf jeden Riesen, sobald du ihn gestreift hast.
Frôle Fronde-une. Prends tout son élan.§Skim Fronde-une. Take all its momentum.§Roza Fronde-une. Toma todo su impulso.§Streif Fronde-une. Nimm seinen ganzen Schwung.
Un bélier kéthari vient de percuter Fronde-une derrière toi ! Fronde-deux, maintenant !§A Kéthari ram has just hit Fronde-une behind you! Fronde-deux, now!§¡Un ariete kéthari acaba de chocar con Fronde-une detrás de ti! ¡Fronde-deux, ahora!§Ein Rammbock der Kéthari ist hinter dir in Fronde-une eingeschlagen! Fronde-deux, jetzt!
Plus vite. Encore plus vite. Je sais que tu peux.§Faster. Even faster. I know you can.§Más rápido. Aún más rápido. Sé que puedes.§Schneller. Noch schneller. Ich weiß, dass du es kannst.
Halte. Pose-toi, si tu arrives encore à freiner.§Halte. Land, if you can still brake.§Halte. Pósate, si aún consigues frenar.§Halte. Lande, falls du noch bremsen kannst.
Bout-du-Monde. On y est.§Bout-du-Monde. We’re here.§Bout-du-Monde. Hemos llegado.§Bout-du-Monde. Wir sind da.
On a traversé la galaxie en quelques minutes. Personne ne me croira jamais.§We crossed the galaxy in a few minutes. No one will ever believe me.§Hemos cruzado la galaxia en unos minutos. Nadie me creerá jamás.§Wir haben die Galaxie in ein paar Minuten durchquert. Das wird mir nie jemand glauben.
Une lumière née de la porte : c’est la seule chose qui puisse la refermer.\nOrion n’en a qu’une, la sienne, et il refuse qu’on en parle. Kael propose d’en forger une autre, dans la Forge des constructeurs.\nLes Kéthari ont envoyé l’Étouffoir pour l’éteindre.§A light born of the gate: it’s the only thing that can close it.\nOrion has only one, his own, and he refuses to discuss it. Kael suggests forging another, in the builders’ Forge.\nThe Kéthari have sent the Smotherer to put it out.§Una luz nacida de la puerta: es lo único que puede cerrarla.\nOrion solo tiene una, la suya, y se niega a hablar de ello. Kael propone forjar otra, en la Forja de los constructores.\nLos Kéthari han enviado al Sofocador para apagarla.§Ein Licht, das aus dem Tor geboren wurde: Nur das kann es schließen.\nOrion hat nur eines, sein eigenes, und will nicht darüber reden. Kael schlägt vor, ein neues zu schmieden, in der Schmiede der Erbauer.\nDie Kéthari haben den Ersticker geschickt, um sie zu löschen.
Charge au bord de la Forge.§Charge at the edge of the Forge.§Carga al borde de la Forja.§Lade am Rand der Schmiede auf.
L’Enclume. Pose-toi dessus.§The Anvil. Land on it.§El Yunque. Pósate encima.§Der Amboss. Lande darauf.
Lance-la sur le Marteau !§Throw it at the Hammer!§¡Lánzalo contra el Martillo!§Wirf ihn auf den Hammer!
L’Étouffoir fonce sur la Forge ! Tison, vite, il faut la nourrir avant qu’il l’éteigne !§The Smotherer is rushing at the Forge! Tison, quick, feed it before it’s put out!§¡El Sofocador se lanza sobre la Forja! ¡Tison, rápido, hay que alimentarla antes de que la apague!§Der Ersticker rast auf die Schmiede zu! Tison, schnell, füttere sie, bevor er sie löscht!
Lance Tison dans la Forge !§Throw Tison into the Forge!§¡Lanza Tison a la Forja!§Wirf Tison in die Schmiede!
Ils tranchent Soufflet ! Fonderie, pilote, et vite.§They’re slicing Soufflet! Fonderie, pilot, and fast.§¡Cortan Soufflet! Fonderie, piloto, y rápido.§Sie zerschneiden Soufflet! Fonderie, Pilot, und zwar schnell.
Une forge ne crée pas la lumière. Elle la prend ailleurs. Il n’y a pas d’autre lumière, Kael. Il n’y a que la mienne.§A forge doesn’t create light. It takes it from elsewhere. There is no other light, Kael. There’s only mine.§Una forja no crea la luz. La toma de otra parte. No hay otra luz, Kael. Solo está la mía.§Eine Schmiede erschafft kein Licht. Sie nimmt es woanders her. Es gibt kein anderes Licht, Kael. Es gibt nur meines.
Le Hiérarque : le vaisseau-monde des Kéthari, celui qui parle pour tous.\nIl tire sur tout ce qui s’approche de la porte, même sur ceux qui veulent la fermer.\nKael a pris sa décision sans en parler à personne.§The Hierarch: the Kéthari world-ship, the one who speaks for all.\nIt fires on anything that approaches the gate, even those who want to close it.\nKael has made his decision without telling anyone.§El Jerarca: la nave mundo de los Kéthari, el que habla por todos.\nDispara a todo lo que se acerca a la puerta, incluso a los que quieren cerrarla.\nKael ha tomado su decisión sin decírselo a nadie.§Der Hierarch: das Weltenschiff der Kéthari, der für alle spricht.\nEr schießt auf alles, was sich dem Tor nähert, selbst auf die, die es schließen wollen.\nKael hat sich entschieden, ohne jemandem davon zu erzählen.
Charge au bord de Lueur.§Charge at the edge of Lueur.§Carga al borde de Lueur.§Lade am Rand von Lueur auf.
Pose-toi sur le Projectile, pilote. Moi, je m’occupe de ses tirs.§Land on the Projectile, pilot. I’ll deal with its shots.§Pósate en el Proyectil, piloto. Yo me ocupo de sus disparos.§Lande auf dem Geschoss, Pilot. Ich kümmere mich um seine Schüsse.
Kael ? Kael, qu’est-ce que tu fais ?§Kael? Kael, what are you doing?§¿Kael? Kael, ¿qué haces?§Kael? Kael, was machst du da?
Il me vise ! Lance ta lune, MAINTENANT !§It’s aiming at me! Throw your moon, NOW!§¡Me apunta a mí! ¡Lanza tu luna, AHORA!§Er zielt auf mich! Wirf deinen Mond, JETZT!
Le Hiérarque est en morceaux. Le signal de Kael… Fais le tour de Bouclier, je le cherche.§The Hierarch is in pieces. Kael’s signal… Circle Bouclier, I’m looking for him.§El Jerarca está hecho pedazos. La señal de Kael… Da la vuelta a Bouclier, lo estoy buscando.§Der Hierarch liegt in Stücken. Kaels Signal… Flieg um Bouclier herum, ich suche ihn.
Répit. Pose-toi avant leur tir.§Répit. Land before they fire.§Répit. Pósate antes de que disparen.§Répit. Lande, bevor sie schießen.
Son signal s’est éteint. Il dérive vers le bord, là où les étoiles sont encore allumées. Quelqu’un le retrouvera. Il le faut.§His signal has gone silent. He’s drifting towards the edge, where the stars are still lit. Someone will find him. They must.§Su señal se ha apagado. Va a la deriva hacia el borde, donde las estrellas siguen encendidas. Alguien lo encontrará. Tiene que ser así.§Sein Signal ist erloschen. Er treibt zum Rand, dorthin, wo die Sterne noch leuchten. Jemand wird ihn finden. Es muss so sein.
Il faut plus d’élan encore. Beaucoup plus.\nOrion a une idée qui ne lui ressemble pas : se servir d’un trou noir à peine né comme d’une fronde.\nPersonne n’a jamais frôlé un trou noir et vécu pour le raconter. Les Kéthari, eux, s’y jettent en chantant.§We need even more momentum. Much more.\nOrion has an idea that isn’t like him: using a newborn black hole as a slingshot.\nNo one has ever skimmed a black hole and lived to tell the tale. The Kéthari throw themselves into it, singing.§Hace falta aún más impulso. Mucho más.\nOrion tiene una idea impropia de él: usar un agujero negro recién nacido como honda.\nNadie ha rozado jamás un agujero negro y ha vivido para contarlo. Los Kéthari se arrojan a él cantando.§Wir brauchen noch mehr Schwung. Viel mehr.\nOrion hat eine Idee, die nicht zu ihm passt: ein gerade geborenes Schwarzes Loch als Schleuder benutzen.\nNoch nie hat jemand ein Schwarzes Loch gestreift und überlebt, um davon zu erzählen. Die Kéthari stürzen sich singend hinein.
Passe dans la zone pendant que les Gémeaux s’effondrent.§Go through the zone while the Gémeaux collapse.§Pasa por la zona mientras los Gémeaux se derrumban.§Flieg durch die Zone, während die Gémeaux zusammenstürzen.
Frôle le trou. Pas trop près. Juste assez.§Skim the hole. Not too close. Just enough.§Roza el agujero. No demasiado cerca. Lo justo.§Streif das Loch. Nicht zu nah. Gerade genug.
LA BOUCHE NOUS APPELLE. NOUS VENONS.§THE MOUTH IS CALLING US. WE ARE COMING.§LA BOCA NOS LLAMA. ALLÁ VAMOS.§DER SCHLUND RUFT UNS. WIR KOMMEN.
Leur escadre plonge dedans derrière toi ! Pleins gaz !§Their squadron is diving in behind you! Full throttle!§¡Su escuadrón se zambulle detrás de ti! ¡A todo gas!§Ihr Geschwader stürzt sich hinter dir hinein! Vollgas!
Une dernière zone, et la ligne d’arrivée.§One last zone, and the finish line.§Una última zona, y la línea de meta.§Eine letzte Zone und die Ziellinie.
Tu as frôlé l’horizon d’un trou noir. Mes constructeurs eux-mêmes n’auraient pas osé.§You skimmed the horizon of a black hole. Even my builders wouldn’t have dared.§Has rozado el horizonte de un agujero negro. Ni mis constructores se habrían atrevido.§Du hast den Horizont eines Schwarzen Lochs gestreift. Das hätten nicht mal meine Erbauer gewagt.
Près d’un trou noir, le temps ralentit.\nOrion veut s’en servir : quinze secondes au bord de l’horizon, et il aura le temps de calculer la fermeture de la porte.\nQuinze secondes, sans jamais toucher le sol, au milieu des épaves kéthari qui tombent.§Near a black hole, time slows down.\nOrion wants to use it: fifteen seconds at the edge of the horizon, and he will have time to calculate how to close the gate.\nFifteen seconds, without ever touching the ground, amid falling Kéthari wrecks.§Cerca de un agujero negro, el tiempo se ralentiza.\nOrion quiere aprovecharlo: quince segundos al borde del horizonte, y tendrá tiempo de calcular el cierre de la puerta.\nQuince segundos, sin tocar nunca el suelo, entre los pecios kéthari que caen.§In der Nähe eines Schwarzen Lochs vergeht die Zeit langsamer.\nOrion will das nutzen: fünfzehn Sekunden am Rand des Horizonts, und er hat Zeit, die Schließung des Tors zu berechnen.\nFünfzehn Sekunden, ohne je den Boden zu berühren, zwischen stürzenden Wracks der Kéthari.
Passe dans la zone, au bord de l’horizon.§Go through the zone, at the edge of the horizon.§Pasa por la zona, al borde del horizonte.§Flieg durch die Zone am Rand des Horizonts.
Reste en vol. Quinze secondes. Ne touche rien.§Stay in flight. Fifteen seconds. Touch nothing.§Sigue en vuelo. Quince segundos. No toques nada.§Bleib in der Luft. Fünfzehn Sekunden. Berühr nichts.
La réponse est simple, pilote. Elle ne te plaira pas. Elle ne me plaît pas non plus.§The answer is simple, pilot. You won’t like it. I don’t like it either.§La respuesta es sencilla, piloto. No te gustará. A mí tampoco me gusta.§Die Antwort ist einfach, Pilot. Sie wird dir nicht gefallen. Mir gefällt sie auch nicht.
Ceux qui dorment, les géants de l’autre côté, ont retrouvé Kael à la dérive au bord de la galaxie. Ils l’ont ramené à la flotte, sans un mot.\nKael a rassemblé tout ce qui vole sous les couleurs d’ivoire de l’amirale : sa flotte, des cargos, des Moissonneurs repentis.\nEn face, toute la ligne kéthari.§The Sleepers, the giants from the other side, found Kael drifting at the edge of the galaxy. They brought him back to the fleet without a word.\nKael has gathered everything that flies under the admiral’s ivory colours: her fleet, freighters, repentant Harvesters.\nFacing them, the entire Kéthari line.§Los que duermen, los gigantes del otro lado, encontraron a Kael a la deriva al borde de la galaxia. Lo trajeron de vuelta a la flota, sin una palabra.\nKael ha reunido todo lo que vuela bajo los colores marfil de la almirante: su flota, cargueros, Cosechadores arrepentidos.\nEnfrente, toda la línea kéthari.§Die Schlafenden, die Giganten der anderen Seite, haben Kael treibend am Rand der Galaxie gefunden. Wortlos brachten sie ihn zur Flotte zurück.\nKael hat alles versammelt, was unter den elfenbeinernen Farben der Admiralin fliegt: ihre Flotte, Frachter, reuige Ernter.\nIhnen gegenüber: die ganze Linie der Kéthari.
Je suis vivant, pilote. On reparlera de ça plus tard. Charge au bord d’Ardente-II.§I’m alive, pilot. We’ll talk about it later. Charge at the edge of Ardente-II.§Estoy vivo, piloto. Hablaremos de eso más tarde. Carga al borde de Ardente-II.§Ich lebe, Pilot. Darüber reden wir später. Lade am Rand von Ardente-II auf.
Nourris Ardente-II ! La Flotte d’Ivoire entre dans la bataille !§Feed Ardente-II! The Ivory Fleet is joining the battle!§¡Alimenta Ardente-II! ¡La Flota de Marfil entra en la batalla!§Füttere Ardente-II! Die Elfenbeinflotte greift in die Schlacht ein!
L’Intrépide et le Fidèle ouvrent le feu ! Recharge !§The Intrepid and the Faithful open fire! Recharge!§¡El Intrépido y el Fiel abren fuego! ¡Recarga!§Die Unerschrockene und die Getreue eröffnen das Feuer! Lade nach!
Le Bourreau. À toi, pilote.§The Executioner. Your turn, pilot.§El Verdugo. Te toca, piloto.§Der Henker. Du bist dran, Pilot.
Flotte d’Ivoire, derrière le pilote !§Ivory Fleet, behind the pilot!§¡Flota de Marfil, tras el piloto!§Elfenbeinflotte, hinter den Piloten!
Flotte d’Ivoire, derrière Orion. L’amirale aurait aimé voir ça : cette fois, on ne vole pas les étoiles. On les sauve.§Ivory Fleet, behind Orion. The admiral would have loved to see this: this time, we’re not stealing stars. We’re saving them.§Flota de Marfil, tras Orion. A la almirante le habría gustado verlo: esta vez no robamos las estrellas. Las salvamos.§Elfenbeinflotte, hinter Orion. Das hätte die Admiralin gern gesehen: Diesmal stehlen wir keine Sterne. Wir retten sie.
Bêta n’a pas survécu à la nuit où la porte s’est ouverte : Alpha l’a avalée en s’effondrant.\nMais les constructeurs avaient caché une troisième sœur au bord de la galaxie, pour le jour où il faudrait refermer : l’Étoile-Sœur.\nLes Kéthari l’assiègent. Elle reconnaît Orion, et elle se met en colère.§Beta did not survive the night the gate opened: Alpha swallowed it as it collapsed.\nBut the builders had hidden a third sister at the edge of the galaxy, for the day the gate must be closed: the Sister Star.\nThe Kéthari are besieging it. It recognises Orion, and it is getting angry.§Beta no sobrevivió a la noche en que se abrió la puerta: Alfa se la tragó al derrumbarse.\nPero los constructores habían escondido una tercera hermana al borde de la galaxia, para el día en que hubiera que cerrarla: la Estrella Hermana.\nLos Kéthari la asedian. Ella reconoce a Orion, y se enfurece.§Beta hat die Nacht, in der sich das Tor öffnete, nicht überlebt: Alpha verschlang ihn beim Zusammensturz.\nAber die Erbauer hatten am Rand der Galaxie eine dritte Schwester versteckt, für den Tag der Schließung: den Schwesterstern.\nDie Kéthari belagern ihn. Er erkennt Orion, und er wird zornig.
Deux tours de l’Étoile-Sœur. Elle doit m’entendre.§Two laps around the Sister Star. It must hear me.§Dos vueltas a la Estrella Hermana. Tiene que oírme.§Zwei Runden um den Schwesterstern. Er muss mich hören.
La Gardienne. Pose-toi.§The Guardian. Land.§La Guardiana. Pósate.§Die Wächterin. Lande.
Elle grossit ! Elle s’embrase ! Les Kéthari brûlent… Sors de là !§It’s growing! It’s flaring up! The Kéthari are burning… Get out of there!§¡Crece! ¡Se inflama! Los Kéthari arden… ¡Sal de ahí!§Er wächst! Er lodert auf! Die Kéthari verbrennen… Raus da!
Elle ne m’a rien donné, pilote. Elle m’a juste confirmé ce que je savais déjà. Demain, je te dirai au revoir. Ou pas tout à fait.§It gave me nothing, pilot. It only confirmed what I already knew. Tomorrow, I’ll say goodbye to you. Or not quite.§No me ha dado nada, piloto. Solo me ha confirmado lo que ya sabía. Mañana te diré adiós. O no del todo.§Er hat mir nichts gegeben, Pilot. Er hat nur bestätigt, was ich schon wusste. Morgen sage ich dir Lebewohl. Oder nicht ganz.
La porte est droit devant, au bout de la dernière route. Toute la ligne kéthari s’est refermée derrière nous.\nTout ce que tu as appris tient dans ce passage : les zones, les posés, le Gamma, les frondes.\nOrion parle beaucoup, ce soir. Il recopie ses souvenirs, un par un, dans sa mémoire de secours.§The gate is straight ahead, at the end of the last road. The whole Kéthari line has closed in behind us.\nEverything you have learned comes down to this passage: zones, landings, Gamma, slingshots.\nOrion is talking a lot tonight. He is copying his memories, one by one, into his backup.§La puerta está justo delante, al final del último camino. Toda la línea kéthari se ha cerrado detrás de nosotros.\nTodo lo que has aprendido cabe en este paso: las zonas, los aterrizajes, Gamma, las hondas.\nOrion habla mucho esta noche. Copia sus recuerdos, uno a uno, en su memoria de reserva.§Das Tor liegt direkt vor uns, am Ende des letzten Weges. Die ganze Linie der Kéthari hat sich hinter uns geschlossen.\nAlles, was du gelernt hast, steckt in dieser Passage: Zonen, Landungen, Gamma, Schleudern.\nOrion redet viel heute Abend. Er kopiert seine Erinnerungen, eine nach der anderen, in seinen Reservespeicher.
Charge au bord de Mémoire. Tu te souviens de la première fois ?§Charge at the edge of Memory. Do you remember the first time?§Carga al borde de Memoria. ¿Recuerdas la primera vez?§Lade am Rand von Erinnerung auf. Weißt du noch, das erste Mal?
Lance-la sur Regret. On n’a plus le temps des regrets.§Throw it at Regret. We have no time left for regrets.§Lánzalo contra Remordimiento. Ya no hay tiempo para remordimientos.§Wirf ihn auf Reue. Für Reue ist keine Zeit mehr.
Ils arrivent par la droite ! Frôle Courage et ne te retourne pas !§They’re coming from the right! Skim Courage and don’t look back!§¡Llegan por la derecha! ¡Roza Coraje y no mires atrás!§Sie kommen von rechts! Streif Mut und schau nicht zurück!
PREMIER FEU. LA CITADELLE T’ATTEND.§FIRST FIRE. THE CITADEL AWAITS YOU.§PRIMER FUEGO. LA CIUDADELA TE ESPERA.§ERSTES FEUER. DIE ZITADELLE ERWARTET DICH.
Frôle Serment, la Citadelle arrive.§Skim Oath, the Citadel is coming.§Roza Juramento, llega la Ciudadela.§Streif Schwur, die Zitadelle kommt.
Merci pour tout ça, pilote. Vraiment. Pour tout.§Thank you for all this, pilot. Truly. For everything.§Gracias por todo esto, piloto. De verdad. Por todo.§Danke für all das, Pilot. Wirklich. Für alles.
La porte est venue jusqu’à nous. Elle attire deux dernières étoiles, la Porte et l’Ombre : quand elles s’effondreront, leur trou noir sera sa bouche.\nLe Hiérarque-Mère est là pour lui offrir Orion. Orion, lui, a choisi de s’offrir lui-même.\nIl a retiré son noyau, la lumière que ses constructeurs ont mise en lui, et l’a déposé sur une petite lune.§The gate has come to us. It is drawing in two last stars, the Gate and the Shadow: when they collapse, their black hole will be its mouth.\nThe Mother Hierarch is there to offer it Orion. Orion has chosen to offer himself.\nHe has removed his core, the light his builders placed in him, and laid it on a small moon.§La puerta ha venido hasta nosotros. Atrae dos últimas estrellas, la Puerta y la Sombra: cuando se derrumben, su agujero negro será su boca.\nLa Jerarca Madre está allí para ofrecerle a Orion. Orion ha elegido ofrecerse él mismo.\nHa retirado su núcleo, la luz que sus constructores pusieron en él, y lo ha dejado en una pequeña luna.§Das Tor ist zu uns gekommen. Es zieht zwei letzte Sterne an, das Tor und den Schatten: Wenn sie zusammenstürzen, wird ihr Schwarzes Loch sein Schlund.\nDie Hierarchenmutter ist da, um ihm Orion zu opfern. Orion aber hat beschlossen, sich selbst zu geben.\nEr hat seinen Kern entfernt, das Licht, das seine Erbauer in ihn gelegt haben, und ihn auf einen kleinen Mond gebracht.
Charge le Gamma au bord de la Sœur. Elle te prête sa lumière une dernière fois.§Charge Gamma at the edge of the Sister. It lends you its light one last time.§Carga Gamma al borde de la Hermana. Te presta su luz una última vez.§Lade Gamma am Rand der Schwester. Sie leiht dir ein letztes Mal ihr Licht.
Pose-toi sur mon cœur, pilote.§Land on my heart, pilot.§Pósate en mi corazón, piloto.§Lande auf meinem Herzen, Pilot.
PREMIER FEU. DONNE-TOI À LA BOUCHE.§FIRST FIRE. GIVE YOURSELF TO THE MOUTH.§PRIMER FUEGO. ENTRÉGATE A LA BOCA.§ERSTES FEUER. GIB DICH DEM SCHLUND HIN.
Lance-le dans la Porte. Lance-le !§Throw it into the Gate. Throw it!§Lánzalo a la Puerta. ¡Lánzalo!§Wirf es in das Tor. Wirf es!
Flotte d’Ivoire, feu sur le Hiérarque-Mère ! Couvrez le pilote !§Ivory Fleet, fire on the Mother Hierarch! Cover the pilot!§¡Flota de Marfil, fuego contra la Jerarca Madre! ¡Cubrid al piloto!§Elfenbeinflotte, Feuer auf die Hierarchenmutter! Deckt den Piloten!
Elle se referme… Fais le tour de Dernier-Rempart, ne t’approche pas.§It’s closing… Circle Dernier-Rempart, don’t go near it.§Se cierra… Da la vuelta a Dernier-Rempart, no te acerques.§Es schließt sich… Flieg um Dernier-Rempart herum, komm ihm nicht nahe.
Nouvelle-Aube. Pose-toi. Je ne vois plus très bien.§New Dawn. Land. I can’t see very well any more.§Nueva Alba. Pósate. Ya no veo muy bien.§Neumorgen. Lande. Ich sehe nicht mehr besonders gut.
La porte s’est refermée sur ma lumière. Sans mon noyau, il ne reste de moi que ma mémoire de secours, dans ton ordinateur de bord. Rien qu’une voix. On rentre à la maison ?§The gate has closed on my light. Without my core, all that’s left of me is my backup memory, in your on-board computer. Just a voice. Shall we go home?§La puerta se ha cerrado sobre mi luz. Sin mi núcleo, de mí solo queda mi memoria de reserva, en tu ordenador de a bordo. Nada más que una voz. ¿Volvemos a casa?§Das Tor hat sich über meinem Licht geschlossen. Ohne meinen Kern bleibt von mir nur mein Reservespeicher in deinem Bordcomputer. Nur eine Stimme. Fliegen wir nach Hause?
Premier saut§First Jump§Primer salto§Erster Sprung
Escale lunaire§Lunar Stopover§Escala lunar§Zwischenstopp Mond
Le tour de Mars§Around Mars§La vuelta a Marte§Rund um den Mars
Aller-retour§Round Trip§Ida y vuelta§Hin und zurück
La fronde§The Slingshot§La honda§Die Schleuder
Lune filante§Racing Moon§Luna fugaz§Flüchtiger Mond
Les anneaux§The Rings§Los anillos§Die Ringe
Lumière§Light§Luz§Licht
L’éclipse§The Eclipse§El eclipse§Die Finsternis
La ceinture§The Belt§El cinturón§Der Gürtel
Double fronde§Double Slingshot§Doble honda§Doppelschleuder
La naine dense§The Dense Dwarf§La enana densa§Der dichte Zwerg
la Naine§the Dwarf§la Enana§der Zwerg
Le manège§The Merry-Go-Round§El tiovivo§Das Ringelspiel
Contre-jour§Against the Light§Contraluz§Gegenlicht
Planète inconnue§Unknown Planet§Planeta desconocido§Unbekannter Planet
Course aux zones§Zone Race§Carrera de zonas§Zonenrennen
Orbite perturbée§Disturbed Orbit§Órbita perturbada§Gestörter Orbit
Le labyrinthe§The Maze§El laberinto§Das Labyrinth
Grand tour§Grand Tour§Gran recorrido§Große Tour
Odyssée§Odyssey§Odisea§Odyssee
Aube rouge§Red Dawn§Amanecer rojo§Rotes Morgengrauen
Bételgeuse§Betelgeuse§Betelgeuse§Beteigeuze
Deux soleils§Two Suns§Dos soles§Zwei Sonnen
Éclipse tournante§Turning Eclipse§Eclipse giratorio§Kreisende Finsternis
Le phare§The Lighthouse§El faro§Der Leuchtturm
Le Phare§The Lighthouse§El Faro§Der Leuchtturm
le Phare§the Lighthouse§el Faro§der Leuchtturm
Anneaux de cristal§Crystal Rings§Anillos de cristal§Kristallringe
La naine blanche§The White Dwarf§La enana blanca§Der Weiße Zwerg
la naine blanche§the white dwarf§la enana blanca§der Weiße Zwerg
L’ascension§The Ascent§El ascenso§Der Aufstieg
Le champ de débris§The Debris Field§El campo de restos§Das Trümmerfeld
Système binaire§Binary System§Sistema binario§Doppelsternsystem
Castor§Castor§Cástor§Castor
Pollux§Pollux§Pólux§Pollux
Castor-II§Castor-II§Cástor-II§Castor-II
Pollux-II§Pollux-II§Pólux-II§Pollux-II
La lune de la lune§The Moon’s Moon§La luna de la luna§Der Mond des Mondes
Nuit polaire§Polar Night§Noche polar§Polarnacht
Le carrousel§The Carousel§El carrusel§Das Karussell
La chute§The Fall§La caída§Der Sturz
Arc-en-ciel§Rainbow§Arcoíris§Regenbogen
Le géant pourpre§The Purple Giant§El gigante púrpura§Der Purpurriese
Slalom§Slalom§Eslalon§Slalom
Retour à la maison§Back Home§De vuelta a casa§Zurück nach Hause
la Lune lointaine§the Far Moon§la Luna Lejana§der Ferne Mond
Le cœur stellaire§The Stellar Heart§El corazón estelar§Das Sternenherz
le Cœur§the Heart§el Corazón§das Herz
la Lune bleue§the Blue Moon§la Luna Azul§der Blaue Mond
Les trois lunes§The Three Moons§Las tres lunas§Die drei Monde
Odyssée stellaire§Stellar Odyssey§Odisea estelar§Sternenodyssee
Antarès§Antares§Antares§Antares
la Naine bleue§the Blue Dwarf§la Enana Azul§der Blaue Zwerg
L’éveil Gamma§Gamma Awakening§El despertar Gamma§Das Erwachen von Gamma
le Bélier§the Ram§el Ariete§der Rammbock
la Cible§the Target§el Blanco§das Ziel
L’offrande§The Offering§La ofrenda§Die Opfergabe
le Brasier§the Blaze§la Hoguera§der Glutofen
l’Offrande§the Offering§la Ofrenda§die Opfergabe
La toupie§The Spinner§La peonza§Der Kreisel
la Toupie§the Spinner§la Peonza§der Kreisel
Billard cosmique§Cosmic Billiards§Billar cósmico§Kosmisches Billard
l’Ardent§the Ardent§el Ardiente§der Feurige
la Bille blanche§the Cue Ball§la Bola Blanca§die Weiße Kugel
la Bille rouge§the Red Ball§la Bola Roja§die Rote Kugel
la Poche§the Pocket§la Tronera§die Tasche
La lune affamée§The Hungry Moon§La luna hambrienta§Der hungrige Mond
Io§Io§Ío§Io
Ricochet§Ricochet§Carambola§Abpraller
le Projectile§the Projectile§el Proyectil§das Geschoss
le Massif§the Massif§el Macizo§das Massiv
l’Écho§the Echo§el Eco§das Echo
Les jumeaux§The Twins§Los gemelos§Die Zwillinge
Réaction en chaîne§Chain Reaction§Reacción en cadena§Kettenreaktion
la Fournaise§the Furnace§el Horno§der Schmelzofen
le Déclencheur§the Trigger§el Detonante§der Auslöser
le Domino§the Domino§el Dominó§der Dominostein
Callisto§Callisto§Calisto§Kallisto
Ganymède§Ganymede§Ganímedes§Ganymed
Europe§Europa§Europa§Europa
L’odyssée Gamma§The Gamma Odyssey§La odisea Gamma§Die Gamma-Odyssee
Sirius§Sirius§Sirio§Sirius
Déimos§Deimos§Deimos§Deimos
La forge rouge§The Red Forge§La forja roja§Die rote Schmiede
l’Enclume§the Anvil§el Yunque§der Amboss
la Géante rouge§the Red Giant§la Gigante Roja§der Rote Riese
la géante rouge§the red giant§la gigante roja§der Rote Riese
Tir au but§Shoot-Out§Tiro a puerta§Torschuss
le Tireur§the Shooter§el Tirador§der Schütze
le But§the Goal§la Portería§das Tor
La toupie percutée§The Struck Spinner§La peonza golpeada§Der getroffene Kreisel
le Marteau§the Hammer§el Martillo§der Hammer
Nuit éternelle§Eternal Night§Noche eterna§Ewige Nacht
l’Aube§the Dawn§el Alba§die Morgenröte
le Crépuscule§the Dusk§el Crepúsculo§die Abendröte
l’Éclipse§the Eclipse§el Eclipse§die Finsternis
la Luciole§the Firefly§la Luciérnaga§das Glühwürmchen
la Braise§the Ember§la Brasa§die Glut
le Pivot§the Pivot§el Pivote§der Drehpunkt
le Papillon§the Butterfly§la Mariposa§der Schmetterling
la Veilleuse§the Night-Light§la Lamparilla§das Nachtlicht
Les trois soleils§The Three Suns§Los tres soles§Die drei Sonnen
la Sentinelle§the Sentinel§el Centinela§die Schildwache
Phébé§Phoebe§Febe§Phoebe
Aldébaran§Aldebaran§Aldebarán§Aldebaran
Hypérion§Hyperion§Hiperión§Hyperion
Amalthée§Amalthea§Amaltea§Amalthea
L’ascension finale§The Final Ascent§El ascenso final§Der letzte Aufstieg
Altaïr§Altair§Altair§Altair
Icare§Icarus§Ícaro§Ikarus
Thébé§Thebe§Tebe§Thebe
Dédale§Daedalus§Dédalo§Dädalus
le Sommet§the Summit§la Cima§der Gipfel
Le maelström§The Maelstrom§El maelstrom§Der Mahlstrom
le Maelström§the Maelstrom§el Maelstrom§der Mahlstrom
Charybde§Charybdis§Caribdis§Charybdis
Scylla§Scylla§Escila§Skylla
Alpha§Alpha§Alfa§Alpha
Bêta§Beta§Beta§Beta
l’Étincelle§the Spark§la Chispa§der Funke
l’Arche§the Ark§el Arca§die Arche
la Cachette§the Hideout§el Escondite§das Versteck
un satellite§a satellite§un satélite§ein Satellit
l’Éclaireur§the Scout§el Explorador§der Späher
Le blocus de Verdance§The Verdance Blockade§El bloqueo de Verdance§Die Blockade von Verdance
la Vieille Lune§the Old Moon§la Luna Vieja§der Alte Mond
Pluie de feu§Rain of Fire§Lluvia de fuego§Feuerregen
la Colonie§the Colony§la Colonia§die Kolonie
le Refuge§the Refuge§el Refugio§die Zuflucht
L’exode§The Exodus§El éxodo§Der Exodus
un glaçon errant§a stray ice block§un témpano errante§ein verirrter Eisblock
l’Arche d’ivoire§the Ivory Ark§el Arca de Marfil§die Elfenbeinarche
le Boucher§the Butcher§el Carnicero§der Schlächter
la Tombe§the Tomb§la Tumba§das Grab
une épave en orbite§an orbiting wreck§un pecio en órbita§ein Wrack im Orbit
David et Goliath§David and Goliath§David y Goliat§David und Goliath
Goliath§Goliath§Goliat§Goliath
la Forge§the Forge§la Forja§die Schmiede
la Fronde§the Sling§la Honda§die Schleuder
le Belvédère§the Belvedere§el Mirador§das Belvedere
l’Éventrée§the Gutted One§la Destripada§die Aufgerissene
le Pavé§the Cobblestone§el Adoquín§der Pflasterstein
le Guet§the Lookout§el Vigía§der Ausguck
un rocher§a rock§una roca§ein Felsen
le Tanker§the Tanker§el Tanquero§der Tanker
Le déserteur§The Deserter§El desertor§Der Deserteur
la Geôle§the Jail§la Mazmorra§der Kerker
le Rendez-vous§the Rendezvous§el Encuentro§der Treffpunkt
le Témoin§the Witness§el Testigo§der Zeuge
le Geôlier§the Jailer§el Carcelero§der Kerkermeister
la Parjure§the Perjurer§la Perjura§die Eidbrecherin
Le siège de Séraphine§The Siege of Séraphine§El asedio de Séraphine§Die Belagerung von Séraphine
la Vigie§the Watchtower§la Atalaya§der Wachturm
le Rempart§the Rampart§el Baluarte§das Bollwerk
la Citadelle§the Citadel§la Ciudadela§die Zitadelle
le Bélier noir§the Black Ram§el Ariete Negro§der Schwarze Rammbock
la Première§the First§la Primera§die Erste
la Seconde§the Second§la Segunda§die Zweite
le Second§the Second§el Segundo§der Zweite
le Héraut§the Herald§el Heraldo§der Herold
le Faucheur§the Reaper§el Segador§der Schnitter
un éclat§a shard§una esquirla§ein Splitter
Ceux qui dorment§The Sleepers§Los que duermen§Die Schlafenden
la Rive§the Shore§la Orilla§das Ufer
L’horloge§The Clock§El reloj§Die Uhr
la Sortie§the Exit§la Salida§der Ausgang
un rouage§a cogwheel§un engranaje§ein Zahnrad
Le soleil captif§The Captive Sun§El sol cautivo§Die gefangene Sonne
le Captif§the Captive§el Cautivo§der Gefangene
le Balcon§the Balcony§el Balcón§der Balkon
Le Léviathan§The Leviathan§El Leviatán§Der Leviathan
le Léviathan§the Leviathan§el Leviatán§der Leviathan
la Grève§the Strand§la Playa§der Strand
la Nacre§the Pearl Shell§el Nácar§das Perlmutt
Le messager§The Messenger§El mensajero§Der Bote
la Flotte cachée§the Hidden Fleet§la Flota Oculta§die Verborgene Flotte
L’œil de l’Impératrice§The Empress’s Eye§El ojo de la Emperatriz§Das Auge der Kaiserin
le Poing§the Fist§el Puño§die Faust
l’Œil§the Eye§el Ojo§das Auge
l’Angle mort§the Blind Spot§el Ángulo Muerto§der Tote Winkel
le Verrou§the Lock§el Cerrojo§der Riegel
Espoir§Hope§Esperanza§Hoffnung
le Bourreau§the Executioner§el Verdugo§der Henker
l’Ivoire§the Ivory§el Marfil§die Elfenbein
L’Impératrice§The Empress§La Emperatriz§Die Kaiserin
l’Impératrice§the Empress§la Emperatriz§die Kaiserin
la Première Flamme§the First Flame§la Primera Llama§die Erste Flamme
la Dernière Flamme§the Last Flame§la Última Llama§die Letzte Flamme
Courage§Courage§Coraje§Mut
le Seuil§the Threshold§el Umbral§die Schwelle
le Seuil gris§the Grey Threshold§el Umbral Gris§die Graue Schwelle
le Chambellan§the Chamberlain§el Chambelán§der Kämmerer
L’aube§The Dawn§El amanecer§Der Morgen
Carillon§Carillon§Carillón§Carillon
le Soleil éteint§the Dead Sun§el Sol Apagado§die Erloschene Sonne
l’Allumette§the Match§la Cerilla§das Streichholz
le Dernier Moissonneur§the Last Harvester§el Último Cosechador§der Letzte Ernter
La Périphérie§The Periphery§La Periferia§Die Peripherie
La Mer d'Ambre§The Amber Sea§El Mar de Ámbar§Das Bernsteinmeer
L'Ancien Empire§The Ancient Empire§El Antiguo Imperio§Das Alte Reich
La Nébuleuse de Cendre§The Ash Nebula§La Nebulosa de Ceniza§Der Aschenebel
Les Marches de Givre§The Frost Marches§Las Marcas de Escarcha§Die Frostmarken
Le Cœur de la Galaxie§The Heart of the Galaxy§El Corazón de la Galaxia§Das Herz der Galaxie
SIGNAL INCONNU§UNKNOWN SIGNAL§SEÑAL DESCONOCIDA§UNBEKANNTES SIGNAL
INCONNU§UNKNOWN§DESCONOCIDO§UNBEKANNT
…MOISSON… COMMENCE…§…HARVEST… BEGINS…§…COSECHA… COMIENZA…§…ERNTE… BEGINNT…
Qui… qui a fait ça ?!§Who… who did that?!§¿Quién… quién ha hecho eso?§Wer… wer war das?!
TOUS§ALL§TODOS§ALLE
L’IMPÉRATRICE§THE EMPRESS§LA EMPERATRIZ§DIE KAISERIN
Amirale, NON !§Admiral, NO!§¡Almirante, NO!§Admiralin, NEIN!
J’avais… si froid…§I was… so cold…§Tenía… tanto frío…§Mir war… so kalt…
Kessadûn, maintenant.§Now Kessadûn.§Ahora, Kessadûn.§Jetzt Kessadûn.
Une ! Suivante.§One! Next.§¡Una! La siguiente.§Eine! Die nächste.
Puis Sirocco.§Then Sirocco.§Luego Sirocco.§Dann Sirocco.
…un tour de Tafilal…§…one lap around Tafilal…§…una vuelta a Tafilal…§…eine Runde um Tafilal…
ARCHIVE§ARCHIVE§ARCHIVO§ARCHIV
Palatine, maintenant.§Now Palatine.§Ahora, Palatine.§Jetzt Palatine.
Dynastia, à présent.§Dynastia now.§Ahora, Dynastia.§Nun Dynastia.
La zone, maintenant.§Now the zone.§Ahora, la zona.§Jetzt die Zone.
Tétrarque, maintenant.§Now Tétrarque.§Ahora, Tétrarque.§Jetzt Tétrarque.
Une de faite.§One down.§Una hecha.§Eine geschafft.
Tephra, pour finir.§Tephra to finish.§Tephra, para terminar.§Zum Schluss Tephra.
Une.§One.§Una.§Eine.
…puis sur Corail…§…then on Coral…§…luego en Coral…§…dann auf Koralle…
…et file vers la zone.§…and head for the zone.§…y corre hacia la zona.§…und ab zur Zone.
…la zone…§…the zone…§…la zona…§…die Zone…
Charge le Gamma.§Charge Gamma.§Carga Gamma.§Lade Gamma.
Le Bélier.§The Ram.§El Ariete.§Der Rammbock.
La bille blanche.§The cue ball.§La bola blanca.§Die weiße Kugel.
Vise la rouge.§Aim for the red.§Apunta a la roja.§Ziel auf die rote.
Bille en tête. Pardon.§Straight to the point. Sorry.§Directo al grano. Perdón.§Volle Kugel voraus. Verzeihung.
Un tour de Grésil.§One lap around Grésil.§Una vuelta a Grésil.§Eine Runde um Grésil.
Pose-toi sur Io.§Land on Io.§Pósate en Ío.§Lande auf Io.
Le Projectile.§The Projectile.§El Proyectil.§Das Geschoss.
Pose-toi sur Sjöhalm.§Land on Sjöhalm.§Pósate en Sjöhalm.§Lande auf Sjöhalm.
Nourris Castor.§Feed Castor.§Alimenta a Cástor.§Füttere Castor.
Recharge.§Recharge.§Recarga.§Lade nach.
La Lune bleue.§The Blue Moon.§La Luna Azul.§Der Blaue Mond.
Talvane, pour finir.§Talvane to finish.§Talvane, para terminar.§Zum Schluss Talvane.
Le Déclencheur.§The Trigger.§El Detonante.§Der Auslöser.
Ganymède.§Ganymede.§Ganímedes.§Ganymed.
Lance-la sur Europe.§Throw it at Europa.§Lánzala contra Europa.§Wirf ihn auf Europa.
Charge, près de Véga.§Charge, near Vega.§Carga, cerca de Vega.§Lade auf, nahe Wega.
Phobos.§Phobos.§Fobos.§Phobos.
Phobos§Phobos§Fobos§Phobos
Sur Pôlaire !§At Pôlaire!§¡Contra Pôlaire!§Auf Pôlaire!
La Toupie.§The Spinner.§La Peonza.§Der Kreisel.
Deimos.§Deimos.§Deimos.§Deimos.
Nourris Sirius.§Feed Sirius.§Alimenta a Sirio.§Füttere Sirius.
Pyros.§Pyros.§Pyros.§Pyros.
Offre-la à la géante.§Offer it to the giant.§Ofrécesela a la gigante.§Schenk ihn dem Riesen.
Cendre. Pose-toi.§Ash. Land.§Ceniza. Pósate.§Asche. Lande.
Le Tireur.§The Shooter.§El Tirador.§Der Schütze.
La Lune lointaine.§The Far Moon.§La Luna Lejana.§Der Ferne Mond.
But !§Goal!§¡Gol!§Tor!
Le Marteau.§The Hammer.§El Martillo.§Der Hammer.
Frappe la Toupie.§Hit the Spinner.§Golpea la Peonza.§Triff den Kreisel.
La Braise.§The Ember.§La Brasa.§Die Glut.
La Luciole.§The Firefly.§La Luciérnaga.§Das Glühwürmchen.
Et nourris l’Aube.§And feed the Dawn.§Y alimenta el Alba.§Und füttere die Morgenröte.
Un tour du Pivot.§One lap around the Pivot.§Una vuelta al Pivote.§Eine Runde um den Drehpunkt.
Le Papillon.§The Butterfly.§La Mariposa.§Der Schmetterling.
Nourris le Phare.§Feed the Lighthouse.§Alimenta el Faro.§Füttere den Leuchtturm.
La Veilleuse.§The Night-Light.§La Lamparilla.§Das Nachtlicht.
Nourris Rigel.§Feed Rigel.§Alimenta a Rigel.§Füttere Rigel.
Un tour de Verdance.§One lap around Verdance.§Una vuelta a Verdance.§Eine Runde um Verdance.
Phébé.§Phoebe.§Febe.§Phoebe.
Sur la Sentinelle !§At the Sentinel!§¡Contra el Centinela!§Auf die Schildwache!
Hypérion.§Hyperion.§Hiperión.§Hyperion.
Et Aldébaran.§And Aldebaran.§Y Aldebarán.§Und Aldebaran.
Lance-la sur Oriel !§Throw it at Oriel!§¡Lánzala contra Oriel!§Wirf ihn auf Oriel!
Icare.§Icarus.§Ícaro.§Ikarus.
Sur Zénith !§At Zénith!§¡Contra Zénith!§Auf Zénith!
Un tour de Zénith.§One lap around Zénith.§Una vuelta a Zénith.§Eine Runde um Zénith.
Dédale.§Daedalus.§Dédalo.§Dädalus.
Nourris Antarès.§Feed Antares.§Alimenta a Antares.§Füttere Antares.
Charybde.§Charybdis.§Caribdis.§Charybdis.
Nourris-le.§Feed it.§Aliméntalo.§Füttere ihn.
Scylla.§Scylla.§Escila.§Skylla.
Encore.§Again.§Otra vez.§Noch mal.
L’Étincelle.§The Spark.§La Chispa.§Der Funke.
Recharge, vite !§Recharge, quick!§¡Recarga, rápido!§Lade nach, schnell!
L’Arche ! Pose-toi !§The Ark! Land!§¡El Arca! ¡Pósate!§Die Arche! Lande!
Le réveil§The Awakening§El despertar§Das Erwachen
Les Pâles§The Pale Ones§Los Pálidos§Die Bleichen
la Faux§the Scythe§la Guadaña§die Sense
la Lame§the Blade§la Hoja§die Klinge
Le bûcher des soleils§The Pyre of Suns§La pira de los soles§Der Scheiterhaufen der Sonnen
le Bûcheron§the Woodcutter§el Leñador§der Holzfäller
Le bouclier de Lys§The Shield of Lys§El escudo de Lys§Der Schild von Lys
la Masse§the Mace§la Maza§der Streitkolben
L’œil de la tempête§The Eye of the Storm§El ojo de la tormenta§Das Auge des Sturms
La promesse d’Ysra§Ysra’s Promise§La promesa de Ysra§Ysras Versprechen
la Faucille§the Sickle§la Hoz§die Sichel
La harpe brisée§The Broken Harp§El arpa rota§Die zerbrochene Harfe
La flotte fantôme§The Ghost Fleet§La flota fantasma§Die Geisterflotte
l’Autre-Rive§the Far Shore§la Otra Orilla§das Andere Ufer
l’épave du Veilleur§the wreck of the Watcher§el pecio del Vigilante§das Wrack des Wächters
l’épave du Glas§the wreck of the Knell§el pecio del Tañido§das Wrack der Totenglocke
l’épave du Linceul§the wreck of the Shroud§el pecio del Sudario§das Wrack des Leichentuchs
L’Horizon§The Horizon§El Horizonte§Der Horizont
la Couronne§the Crown§la Corona§die Krone
Les Constructeurs§The Builders§Los Constructores§Die Erbauer
LES CONSTRUCTEURS§THE BUILDERS§LOS CONSTRUCTORES§DIE ERBAUER
l’Incendiaire§the Arsonist§el Incendiario§der Brandstifter
la Grande Ombre§the Great Shadow§la Gran Sombra§der Große Schatten
La route à l’envers§The Road Backwards§El camino al revés§Der Weg zurück
La forge§The Forge§La forja§Die Schmiede
l’Étouffoir§the Smotherer§el Sofocador§der Ersticker
le Hiérarque§the Hierarch§el Jerarca§der Hierarch
la frégate de Kael§Kael’s frigate§la fragata de Kael§Kaels Fregatte
La fronde ultime§The Ultimate Slingshot§La honda definitiva§Die letzte Schleuder
La lentille§The Lens§La lente§Die Linse
La Flotte d’Ivoire§The Ivory Fleet§La Flota de Marfil§Die Elfenbeinflotte
la Flotte d’Ivoire§the Ivory Fleet§la Flota de Marfil§die Elfenbeinflotte
la Flotte§the Fleet§la Flota§die Flotte
la Tenaille§the Pincer§la Tenaza§die Zange
l’Intrépide§the Intrepid§el Intrépido§die Unerschrockene
le Fidèle§the Faithful§el Fiel§die Getreue
La Sœur§The Sister§La Hermana§Die Schwester
la Sœur§the Sister§la Hermana§die Schwester
l’Assiégeur§the Besieger§el Asediador§der Belagerer
Le dernier passage§The Last Passage§El último paso§Die letzte Passage
La dernière lumière§The Last Light§La última luz§Das letzte Licht
le Hiérarque-Mère§the Mother Hierarch§la Jerarca Madre§die Hierarchenmutter
Acte III · L’Horizon§Act III · The Horizon§Acto III · El Horizonte§Akt III · Der Horizont
la Veuve§the Widow§la Viuda§die Witwe
l’Orpheline§the Orphan§la Huérfana§die Waise
la Dernière§the Last§la Última§die Letzte
l’Ancre§the Anchor§el Ancla§der Anker
l’Abri§the Shelter§el Abrigo§der Unterstand
Pierre-deux.§Pierre-deux.§Pierre-deux.§Pierre-deux.
le Quai§the Quay§el Muelle§der Kai
Le Fanal. Respire.§Fanal. Breathe.§Fanal. Respira.§Fanal. Atme durch.
Vigie. Encore un peu.§Vigie. A little more.§Vigie. Un poco más.§Vigie. Noch ein Stück.
l’Archive§the Archive§el Archivo§das Archiv
L’Archive. Pose-toi.§The Archive. Land.§El Archivo. Pósate.§Das Archiv. Lande.
la Ruche-Mère§the Mother Hive§la Colmena Madre§der Mutterstock
la Cité-Lumière§the City of Light§la Ciudad Luz§die Lichtstadt
Mémoire§Memory§Memoria§Erinnerung
Après-Kael. Pose-toi.§Après-Kael. Land.§Après-Kael. Pósate.§Après-Kael. Lande.
Virage. Rase-le.§Virage. Skim it close.§Virage. Pásalo rozando.§Virage. Flieg dicht vorbei.
Pose-toi.§Land.§Pósate.§Lande.
Mire. J’ai fini.§Mire. I’m done.§Mire. He terminado.§Mire. Ich bin fertig.
Don. Pose-toi.§Don. Land.§Don. Pósate.§Don. Lande.
Fronde. Pose-toi.§Fronde. Land.§Fronde. Pósate.§Fronde. Lande.
l’Étoile-Sœur§the Sister Star§la Estrella Hermana§der Schwesterstern
la Gardienne§the Guardian§la Guardiana§die Wächterin
le Berceau§the Cradle§la Cuna§die Wiege
Veille. Pose-toi.§Veille. Land.§Veille. Pósate.§Veille. Lande.
Regret§Regret§Remordimiento§Reue
Promesse§Promise§Promesa§Versprechen
Serment§Oath§Juramento§Schwur
Souvenir§Keepsake§Recuerdo§Andenken
Souvenir. Pose-toi.§Keepsake. Land.§Recuerdo. Pósate.§Andenken. Lande.
Promesse. Pose-toi.§Promise. Land.§Promesa. Pósate.§Versprechen. Lande.
Le Seuil.§The Threshold.§El Umbral.§Die Schwelle.
la Porte§the Gate§la Puerta§das Tor
l’Ombre§the Shadow§la Sombra§der Schatten
le Cœur d’Orion§Orion’s Heart§el Corazón de Orion§Orions Herz
Nouvelle-Aube§New Dawn§Nueva Alba§Neumorgen
…..Jusqu’à la mort !!!§…..To the death!!!§…..¡¡¡Hasta la muerte!!!§…..Bis in den Tod!!!
le Soleil§the Sun§el Sol§die Sonne
Mercure§Mercury§Mercurio§Merkur
Vénus§Venus§Venus§Venus
la Terre§Earth§la Tierra§die Erde
la Lune§the Moon§la Luna§der Mond
Mars§Mars§Marte§Mars
Jupiter§Jupiter§Júpiter§Jupiter
Saturne§Saturn§Saturno§Saturn
Uranus§Uranus§Urano§Uranus
Neptune§Neptune§Neptuno§Neptun
Véga§Vega§Vega§Wega
la planète§the planet§el planeta§der Planet
l’étoile orange§the orange star§la estrella naranja§der orange Stern
l’étoile jaune§the yellow star§la estrella amarilla§der gelbe Stern
l’étoile blanche§the white star§la estrella blanca§der weiße Stern
l’étoile§the star§la estrella§der Stern
Niveau perso§Custom level§Nivel propio§Eigenes Level
Niveau {}/{}§Level {1}/{2}§Nivel {1}/{2}§Level {1}/{2}
Niveau {}§Level {1}§Nivel {1}§Level {1}
Géante rouge§Red giant§Gigante roja§Roter Riese
Orange§Orange§Naranja§Orange
Jaune§Yellow§Amarilla§Gelb
Blanche§White§Blanca§Weiß
Naine blanche§White dwarf§Enana blanca§Weißer Zwerg
Voie lactée§Milky Way§Vía Láctea§Milchstraße
Mer d'ambre§Amber Sea§Mar de Ámbar§Bernsteinmeer
Ancien Empire§Ancient Empire§Antiguo Imperio§Altes Reich
Nébuleuse de cendre§Ash Nebula§Nebulosa de Ceniza§Aschenebel
Aurore§Aurora§Aurora§Polarlicht
Cœur galactique§Galactic Core§Corazón galáctico§Galaktisches Herz
Après la bataille§After the battle§Tras la batalla§Nach der Schlacht
Cimetière d'épaves§Wreck graveyard§Cementerio de pecios§Wrackfriedhof
Supernova§Supernova§Supernova§Supernova
La Ruche§The Hive§La Colmena§Der Bienenstock
La Faille§The Rift§La Falla§Der Riss
Les Abysses§The Abyss§Los Abismos§Die Tiefe
Courants de feu§Fire Currents§Corrientes de fuego§Feuerströme
Aube nouvelle§New Dawn§Nuevo amanecer§Neuer Morgen
Dunes§Dunes§Dunas§Dünen
Désert rouge§Red desert§Desierto rojo§Rote Wüste
Cité-monde§City world§Ciudad mundo§Weltstadt
Volcanique§Volcanic§Volcánico§Vulkanisch
Jungle§Jungle§Jungla§Dschungel
Cristal§Crystal§Cristal§Kristall
Géante gazeuse§Gas giant§Gigante gaseoso§Gasriese
Roche nue§Bare rock§Roca desnuda§Nackter Fels
Classique§Classic§Clásico§Klassisch
Fin§Thin§Fino§Dünn
Large§Wide§Ancho§Breit
Double§Double§Doble§Doppelt
Penché§Tilted§Inclinado§Geneigt
Multiples§Multiple§Múltiples§Mehrfach
Halo§Halo§Halo§Halo
Serré§Tight§Ceñido§Eng
Lointain§Distant§Lejano§Entfernt
Par la tranche§Edge-on§De canto§Von der Kante
Fusée rétro§Retro Rocket§Cohete retro§Retro-Rakete
Module lunaire§Lunar Module§Módulo lunar§Mondlandefähre
Capsule§Capsule§Cápsula§Kapsel
Navette§Shuttle§Transbordador§Shuttle
Soucoupe§Saucer§Platillo§Untertasse
Cargo des confins§Frontier Freighter§Carguero fronterizo§Grenzfrachter
Intercepteur§Interceptor§Interceptor§Abfangjäger
Aile des sables§Sand Wing§Ala de las arenas§Sandflügel
Nef impériale§Imperial Ship§Nave imperial§Kaiserliches Schiff
Éclaireur à anneau§Ring Scout§Explorador de anillo§Ring-Späher
Chasseur croissant§Crescent Fighter§Caza creciente§Sicheljäger
Dague rouge§Red Dagger§Daga roja§Roter Dolch
Aile delta§Delta Wing§Ala delta§Deltaflügel
Marteau de guerre§War Hammer§Martillo de guerra§Kriegshammer
Pèlerin des sables§Sand Pilgrim§Peregrino de las arenas§Sandpilger
Harpon§Harpoon§Arpón§Harpune
Braise§Ember§Brasa§Glut
Croiseur cathédrale§Cathedral Cruiser§Crucero catedral§Kathedralenkreuzer
Scarabée§Scarab§Escarabajo§Skarabäus
Étoile filante§Shooting Star§Estrella fugaz§Sternschnuppe
Lanterne§Lantern§Farol§Laterne
Colibri§Hummingbird§Colibrí§Kolibri
Manta§Manta§Manta§Manta
Flèche d’argent§Silver Arrow§Flecha de plata§Silberpfeil
Goéland§Seagull§Gaviota§Möwe
Comète§Comet§Cometa§Komet
Sillage§Wake§Estela§Kielwasser
Perle§Pearl§Perla§Perle
Zéphyr§Zephyr§Céfiro§Zephyr
Drakkar§Longship§Drakkar§Drachenboot
Lance d’Arès§Spear of Ares§Lanza de Ares§Speer des Ares
Hoplite§Hoplite§Hoplita§Hoplit
Corbeau§Raven§Cuervo§Rabe
Valkyrie§Valkyrie§Valquiria§Walküre
Obsidienne§Obsidian§Obsidiana§Obsidian
Tartare§Tartarus§Tártaro§Tartaros
Olympe§Olympus§Olimpo§Olymp
Givre§Frost§Escarcha§Reif
Barque de Rê§Barque of Ra§Barca de Ra§Barke des Re
Obélisque§Obelisk§Obelisco§Obelisk
Styx§Styx§Estigia§Styx
Piégé par le trou noir !§Trapped by the black hole!§¡Atrapado por el agujero negro!§Vom Schwarzen Loch gefangen!
RADIO§RADIO§RADIO§FUNK
Toucher pour commencer§Tap to start§Toca para empezar§Tippen zum Starten
Écrasé !§Crashed!§¡Estrellado!§Zerschellt!
Trop vite à l’arrivée§Too fast on arrival§Demasiado rápido al llegar§Zu schnell bei der Ankunft
Atterrissage raté§Failed landing§Aterrizaje fallido§Landung misslungen
On se pose sur l’arrière§Land tail first§Hay que posarse por la parte trasera§Gelandet wird mit dem Heck
Brûlé par le soleil !§Burnt by the sun!§¡Quemado por el sol!§Von der Sonne verbrannt!
Pulvérisé par les astéroïdes§Shattered by asteroids§Pulverizado por los asteroides§Von Asteroiden zermalmt
Perdu dans l’espace§Lost in space§Perdido en el espacio§Im All verloren
Réservoir vide§Empty tank§Depósito vacío§Tank leer
Coincé dans l’ombre§Stuck in the shadow§Atascado en la sombra§Im Schatten gefangen
Aspiré par l’étoile !§Pulled in by the star!§¡Aspirado por la estrella!§Vom Stern angesaugt!
Sa zone d’aspiration ne pardonne pas§Its pull zone is merciless§Su zona de aspiración no perdona§Seine Sogzone verzeiht nichts
Écrasé sur un croiseur !§Crashed into a cruiser!§¡Estrellado contra un crucero!§An einem Kreuzer zerschellt!
Écrasé sur une épave de croiseur !§Crashed into a cruiser wreck!§¡Estrellado contra un pecio de crucero!§An einem Kreuzerwrack zerschellt!
Désintégré par un laser !§Disintegrated by a laser!§¡Desintegrado por un láser!§Von einem Laser pulverisiert!
Écrasé sur {} !§Crashed into {1}!§¡Estrellado contra {1}!§Zerschellt an {1:d}!
Atterrissage raté sur {}§Failed landing on {1}§Aterrizaje fallido en {1}§Landung misslungen auf {1:d}
Brûlé par {} !§Burnt by {1}!§¡Quemado por {1}!§Verbrannt von {1:d}!
Englouti par le trou noir !§Swallowed by the black hole!§¡Engullido por el agujero negro!§Vom Schwarzen Loch verschlungen!
Aspiré par {} !§Pulled in by {1}!§¡Aspirado por {1}!§Angesaugt von {1:d}!
Pulvérisé par la ceinture {}§Shattered by the belt of {1:n}§Pulverizado por el cinturón de {1:n}§Zermalmt vom Gürtel von {1:nd}
Coincé dans l’ombre {}§Stuck in the shadow of {1:n}§Atascado en la sombra de {1:n}§Gefangen im Schatten von {1:nd}
C’est un message de sauvegarde : récupère-le avec la disquette de l’accueil.§This is a save message: load it with the floppy disk on the home screen.§Es un mensaje de guardado: recupéralo con el disquete de la pantalla de inicio.§Das ist ein Speichercode: Lade ihn über die Diskette auf dem Startbildschirm.
C’est un niveau : colle-le dans Créer / partager → Décoder un message.§This is a level: paste it in Create / share → Decode a message.§Es un nivel: pégalo en Crear / compartir → Descifrar un mensaje.§Das ist ein Level: Füge es unter Erstellen / teilen → Nachricht entschlüsseln ein.
C’est une solution de niveau : colle-la dans Créer / partager → Décoder un message.§This is a level solution: paste it in Create / share → Decode a message.§Es una solución de nivel: pégala en Crear / compartir → Descifrar un mensaje.§Das ist eine Level-Lösung: Füge sie unter Erstellen / teilen → Nachricht entschlüsseln ein.
C’est un défi « Vers l’infini » : colle-le dans Vers l’infini → Défis.§This is a “To Infinity” challenge: paste it in To Infinity → Challenges.§Es un desafío «Hacia el infinito»: pégalo en Hacia el infinito → Desafíos.§Das ist eine „Zur Unendlichkeit“-Herausforderung: Füge sie unter Zur Unendlichkeit → Herausforderungen ein.
Colle ici le message extraterrestre…§Paste the alien message here…§Pega aquí el mensaje extraterrestre…§Außerirdische Nachricht hier einfügen…
📡 Signal brouillé… Ce message n’est pas d’origine extraterrestre (ou il a été retouché).§📡 Scrambled signal… This message is not of alien origin (or it has been altered).§📡 Señal confusa… Este mensaje no es de origen extraterrestre (o ha sido retocado).§📡 Signal gestört… Diese Nachricht ist nicht außerirdisch (oder wurde verändert).
Remplacer ta progression par celle du message ?§Replace your progress with the one in the message?§¿Sustituir tu progreso por el del mensaje?§Deinen Fortschritt durch den aus der Nachricht ersetzen?
🛸 Transmission reçue : {#} étoiles récupérées.§🛸 Transmission received: {1} stars recovered.§🛸 Transmisión recibida: {1} estrellas recuperadas.§🛸 Übertragung empfangen: {1} Sterne wiederhergestellt.
🛸 Transmission reçue : {#} étoiles récupérées · record Infinite {} m.§🛸 Transmission received: {1} stars recovered · Infinite record {2} m.§🛸 Transmisión recibida: {1} estrellas recuperadas · récord Infinite {2} m.§🛸 Übertragung empfangen: {1} Sterne wiederhergestellt · Infinite-Rekord {2} m.
Décoder le message§Decode the message§Descifrar el mensaje§Nachricht entschlüsseln
Transmission 👽§Transmission 👽§Transmisión 👽§Übertragung 👽
Message copié : garde-le précieusement (ou envoie-le à ton autre appareil).§Message copied: keep it safe (or send it to your other device).§Mensaje copiado: guárdalo bien (o envíalo a tu otro dispositivo).§Nachricht kopiert: Bewahre sie gut auf (oder schick sie an dein anderes Gerät).
Sélectionne le message pour le copier.§Select the message to copy it.§Selecciona el mensaje para copiarlo.§Markiere die Nachricht, um sie zu kopieren.
Sauvegarder§Save§Guardar§Speichern
Récupérer§Load§Recuperar§Laden
Fermer§Close§Cerrar§Schließen
Copier§Copy§Copiar§Kopieren
Coller§Paste§Pegar§Einfügen
Effacer ta progression « Vers l’infini » (records, statistiques et trophées) ? Les niveaux et Élite ne changent pas.§Erase your “To Infinity” progress (records, statistics and trophies)? Levels and Élite are not affected.§¿Borrar tu progreso de «Hacia el infinito» (récords, estadísticas y trofeos)? Los niveles y Élite no cambian.§Deinen Fortschritt in „Zur Unendlichkeit“ löschen (Rekorde, Statistiken und Trophäen)? Level und Élite bleiben unverändert.
Effacer§Erase§Borrar§Löschen
Effacer ta progression « Élite » (score max, dernières batailles, statistiques et trophées) ? Les niveaux et « Vers l’infini » ne changent pas.§Erase your “Élite” progress (best score, latest battles, statistics and trophies)? Levels and “To Infinity” are not affected.§¿Borrar tu progreso de «Élite» (puntuación máxima, últimas batallas, estadísticas y trofeos)? Los niveles y «Hacia el infinito» no cambian.§Deinen Fortschritt in „Élite“ löschen (Bestwert, letzte Schlachten, Statistiken und Trophäen)? Level und „Zur Unendlichkeit“ bleiben unverändert.
Effacer ta progression des niveaux (étoiles et niveau atteint) ? « Vers l’infini » et Élite ne changent pas.§Erase your level progress (stars and level reached)? “To Infinity” and Élite are not affected.§¿Borrar tu progreso de los niveles (estrellas y nivel alcanzado)? «Hacia el infinito» y Élite no cambian.§Deinen Level-Fortschritt löschen (Sterne und erreichtes Level)? „Zur Unendlichkeit“ und Élite bleiben unverändert.
Indisponible ici (appli non installée)§Not available here (app not installed)§No disponible aquí (app no instalada)§Hier nicht verfügbar (App nicht installiert)
Recherche…§Searching…§Buscando…§Suche…
Indisponible§Unavailable§No disponible§Nicht verfügbar
Tu as la dernière version§You have the latest version§Tienes la última versión§Du hast die neueste Version
Installation de la mise à jour…§Installing the update…§Instalando la actualización…§Update wird installiert…
Échec de l’installation, réessaie plus tard§Installation failed, try again later§Instalación fallida, inténtalo más tarde§Installation fehlgeschlagen, versuch es später erneut
Vérification impossible (hors ligne ?)§Could not check (offline?)§Imposible comprobar (¿sin conexión?)§Prüfung nicht möglich (offline?)
‹  Éditeur§‹  Editor§‹  Editor§‹  Editor
‹  Mes niveaux§‹  My levels§‹  Mis niveles§‹  Meine Level
☰  Niveaux§☰  Levels§☰  Niveles§☰  Level
PAUSE§PAUSE§PAUSA§PAUSE
Pause§Pause§Pausa§Pause
▶  Reprendre§▶  Resume§▶  Reanudar§▶  Weiter
↻  Recommencer§↻  Restart§↻  Reiniciar§↻  Neustart
⌂  Accueil§⌂  Home§⌂  Inicio§⌂  Start
Trajectoire prévue§Predicted path§Trayectoria prevista§Flugbahn-Vorschau
Ta route si tu ne touches à rien.§Your route if you touch nothing.§Tu ruta si no tocas nada.§Dein Weg, wenn du nichts tust.
Pilote auto§Autopilot§Piloto automático§Autopilot
Il suit la route que tu as validée.§It follows the route you confirmed.§Sigue la ruta que has validado.§Er folgt der Route, die du bestätigt hast.
Vérifier§Check§Comprobar§Prüfen
Effacé§Erased§Borrado§Gelöscht
Paramètres§Settings§Ajustes§Einstellungen
Graphismes§Graphics§Gráficos§Grafik
À réduire si le jeu saccade. Aucun effet sur les règles ni les sauvegardes.§Lower these if the game stutters. No effect on rules or saves.§Redúcelos si el juego va a tirones. No afecta a las reglas ni a las partidas guardadas.§Reduzieren, falls das Spiel ruckelt. Keine Auswirkung auf Regeln oder Spielstände.
Ombres§Shadows§Sombras§Schatten
Haute§High§Alta§Hoch
Moy.§Med.§Media§Mittel
Basse§Low§Baja§Tief
Particules§Particles§Partículas§Partikel
Astres abîmés§Damaged bodies§Astros dañados§Schäden
Détaillés§Detailed§Detallados§Detailliert
Simples§Simple§Simples§Einfach
Aide et mise à jour§Help and update§Ayuda y actualización§Hilfe und Update
Tutoriels§Tutorials§Tutoriales§Tutorials
Niveaux§Levels§Niveles§Level
Version {}§Version {1}§Versión {1}§Version {1}
Effacer ma progression§Erase my progress§Borrar mi progreso§Meinen Fortschritt löschen
Langue§Language§Idioma§Sprache
Aléatoire§Random§Aleatorio§Zufällig
Vaisseau§Ship§Nave§Schiff
Centre de gravité§Centre of gravity§Centro de gravedad§Schwerpunkt
Nez : pivote vers la poussée. Centre : ne pivote pas. Arrière : pivote à l’inverse.§Nose: turns towards the thrust. Centre: does not turn. Tail: turns the other way.§Morro: gira hacia el empuje. Centro: no gira. Cola: gira al revés.§Nase: dreht zum Schub hin. Mitte: dreht nicht. Heck: dreht entgegengesetzt.
Reset§Reset§Restablecer§Zurücksetzen
⚠️ Le redressement auto §⚠️ Auto-righting §⚠️ El enderezado automático §⚠️ Automatisches Aufrichten 
consomme du gaz§uses gas§consume gas§verbraucht Gas
Arrêt§Off§Apagado§Aus
Redressement auto§Auto-righting§Enderezado auto§Auto-Aufrichten
Si la trajectoire touche un astre, le vaisseau s’oriente pour s’y poser.§If the path hits a body, the ship turns to land on it.§Si la trayectoria toca un astro, la nave se orienta para posarse en él.§Trifft die Bahn einen Himmelskörper, richtet sich das Schiff zum Landen aus.
Réglages des vaisseaux§Ship settings§Ajustes de las naves§Schiffseinstellungen
Les mêmes pour tous les vaisseaux.§The same for all ships.§Los mismos para todas las naves.§Gleich für alle Schiffe.
VERS L’INFINI§TO INFINITY§HACIA EL INFINITO§ZUR UNENDLICHKEIT
Vers l’infini§To Infinity§Hacia el infinito§Zur Unendlichkeit
Tutoriel§Tutorial§Tutorial§Tutorial
Créer / partager§Create / share§Crear / compartir§Erstellen / teilen
Défis · partager / relever§Challenges · share / accept§Desafíos · compartir / aceptar§Duelle · teilen / annehmen
Voir les stats§View stats§Ver estadísticas§Statistiken
Jouer§Play§Jugar§Spielen
Accueil§Home§Inicio§Start
Pas de tracé ici : à toi de trouver§No route here: it’s up to you§Aquí no hay ruta: encuéntrala tú§Hier keine Route: Finde sie selbst
Aucune route jusque-là§No route to there§Ninguna ruta hasta ahí§Keine Route dorthin
Recherche d’une solution… {}§Looking for a solution… {1}§Buscando una solución… {1}§Lösung wird gesucht… {1}
Solution non partagée : demande-la à ton ami§Solution not shared: ask your friend for it§Solución no compartida: pídesela a tu amigo§Lösung nicht geteilt: Frag deinen Freund danach
Pas de tracé ici : à toi de trouver le chemin§No route here: it’s up to you to find the way§Aquí no hay ruta: te toca encontrar el camino§Hier keine Route: Finde den Weg selbst
Aucune solution trouvée§No solution found§Ninguna solución encontrada§Keine Lösung gefunden
Éjection§Ejection§Eyección§Ausstieg
Dans l’ombre : gaz coupés, Gamma possible§In the shadow: gas off, Gamma available§En la sombra: gas cortado, Gamma disponible§Im Schatten: Gas aus, Gamma möglich
Dans l’ombre : commandes coupées§In the shadow: controls off§En la sombra: mandos cortados§Im Schatten: Steuerung aus
Stabilisation effectuée§Stabilised§Estabilización completada§Stabilisiert
Retrait de l’ancre§Raising the anchor§Retirando el ancla§Anker wird gelöst
Arrimage…§Docking…§Anclaje…§Andocken…
Commandes Gamma§Gamma controls§Mandos Gamma§Gamma-Steuerung
Poussée Gamma active§Gamma thrust active§Empuje Gamma activo§Gamma-Schub aktiv
Gamma épuisé · Éjection§Gamma depleted · Ejection§Gamma agotado · Eyección§Gamma erschöpft · Ausstieg
Gamma prêt§Gamma ready§Gamma listo§Gamma bereit
Décollage dans {} s§Take-off in {1} s§Despegue en {1} s§Start in {1} s
Fixe§Fixed§Fija§Fest
Boussole§Compass§Brújula§Kompass
Réglages§Settings§Ajustes§Optionen
Gravité§Gravity§Gravedad§Schwerkraft
Valider§Confirm§Validar§Bestätigen
la trajectoire§the path§la trayectoria§die Bahn
Gaz§Gas§Gas§Gas
Recommencer§Restart§Reiniciar§Neustart
Solution après {} tentatives (encore {})§Solution after {1} attempts ({2} to go)§Solución tras {1} intentos (faltan {2})§Lösung nach {1} Versuchen (noch {2})
{} Gaz ≥ 50 %   {} Chrono ≤ {} s§{1} Gas ≥ 50%   {2} Time ≤ {3} s§{1} Gas ≥ 50 %   {2} Tiempo ≤ {3} s§{1} Gas ≥ 50 %   {2} Zeit ≤ {3} s
 ({} au total)§ ({1} in total)§ ({1} en total)§ ({1} insgesamt)
{} ({} au total)§{1} ({2} in total)§{1} ({2} en total)§{1} ({2} insgesamt)
Terminer§Finish§Terminar§Beenden
Repérage§Scouting§Exploración§Erkunden
Un doigt : déplacer · deux doigts : zoomer§One finger: move · two fingers: zoom§Un dedo: mover · dos dedos: zoom§Ein Finger: bewegen · zwei Finger: zoomen
Mission accomplie !§Mission accomplished!§¡Misión cumplida!§Mission erfüllt!
Gaz restant {} % · {} s (objectif {} s)§Gas left {1}% · {2} s (target {3} s)§Gas restante {1} % · {2} s (objetivo {3} s)§Restgas {1} % · {2} s (Ziel {3} s)
Éditeur§Editor§Editor§Editor
Mes niveaux§My levels§Mis niveles§Meine Level
Suivant§Next§Siguiente§Weiter
Rejouer§Play again§Repetir§Nochmal
Défier§Challenge§Desafiar§Fordern
Analyser§Analyse§Analizar§Analyse
{} niveaux§{1} levels§{1} niveles§{1} Level
{} croise la trajectoire de {}§{1} crosses the path of {2}§{1} cruza la trayectoria de {2}§{1} kreuzt die Bahn von {2:d}
{} touche {}§{1} touches {2}§{1} toca {2}§{1} berührt {2:a}
{} entre dans la zone d’aspiration de {}§{1} enters the pull zone of {2}§{1} entra en la zona de aspiración de {2}§{1} gerät in die Sogzone von {2:d}
{} entre dans la zone de décomposition de {}§{1} enters the decay zone of {2}§{1} entra en la zona de descomposición de {2}§{1} gerät in die Zerfallszone von {2:d}
les zones d'aspiration de {} et {} se rencontrent§the pull zones of {1} and {2} meet§las zonas de aspiración de {1} y {2} se encuentran§die Sogzonen von {1:d} und {2:d} treffen aufeinander
la ceinture de {}§the belt of {1}§el cinturón de {1}§der Gürtel von {1:d}
Rester {} s dans la zone§Stay {1} s in the zone§Permanecer {1} s en la zona§{1} s in der Zone bleiben
Détruire le croiseur {#}§Destroy cruiser {1}§Destruir el crucero {1}§Kreuzer {1} zerstören
Détruire un croiseur§Destroy a cruiser§Destruir un crucero§Einen Kreuzer zerstören
Détruire les {#} croiseurs§Destroy the {1} cruisers§Destruir los {1} cruceros§Die {1} Kreuzer zerstören
Détruire {#} croiseurs§Destroy {1} cruisers§Destruir {1} cruceros§{1} Kreuzer zerstören
Détruire {}§Destroy {1}§Destruir {1}§Zerstöre {1:a}
Rester en vol {} s§Stay in flight {1} s§Permanecer en vuelo {1} s§{1} s in der Luft bleiben
le croiseur {#}§cruiser {1}§el crucero {1}§Kreuzer {1}
Atteindre {} m/s§Reach {1} m/s§Alcanzar {1} m/s§{1} m/s erreichen
Frôler {} à moins de {} m§Skim {1} within {2} m§Rozar {1} a menos de {2} m§Streife {1:a} unter {2} m
Revenir se poser sur {}§Go back and land on {1}§Volver a posarse en {1}§Zurück und landen auf {1:d}
Se poser sur {}§Land on {1}§Posarse en {1}§Landen auf {1:d}
Percuter {}§Hit {1}§Chocar contra {1}§Ramme {1:a}
Nourrir {}§Feed {1}§Alimentar {1}§Füttere {1:a}
Percuter {} avec {}§Hit {1} with {2}§Chocar contra {1} con {2}§Ramme {1:a} mit {2:d}
Nourrir {} avec {}§Feed {1} with {2}§Alimentar {1} con {2}§Füttere {1:a} mit {2:d}
Faire {#} tour de {}§Do {1} lap around {2:n}§Dar {1} vuelta a {2:n}§{1} Runde um {2:na}
Faire {#} tours de {}§Do {1} laps around {2:n}§Dar {1} vueltas a {2:n}§{1} Runden um {2:na}
Le départ est dans l’ombre§The start is in the shadow§La salida está en la sombra§Der Start liegt im Schatten
Aucun objectif§No objective§Ningún objetivo§Kein Ziel
Pas de solution conseillée assez robuste§No recommended solution is robust enough§Ninguna solución recomendada lo bastante sólida§Keine ausreichend robuste Lösung
Zone {}§Zone {1}§Zona {1}§Zone {1}
zone {}§zone {1}§zona {1}§Zone {1}
Débit de gaz§Gas flow§Caudal de gas§Gasdurchfluss
Plus de débit : le vaisseau est plus vif dans les virages, mais consomme plus de gaz.§Higher flow: the ship turns more sharply but uses more gas.§Más caudal: la nave es más ágil en los giros, pero consume más gas.§Mehr Durchfluss: Das Schiff ist wendiger, verbraucht aber mehr Gas.
Inverser gauche / droite§Invert left / right§Invertir izquierda / derecha§Links / rechts umkehren
Doigt à droite du cercle : le vaisseau part à droite.§Finger on the right of the circle: the ship goes right.§Dedo a la derecha del círculo: la nave va a la derecha.§Finger rechts im Kreis: Das Schiff fliegt nach rechts.
Droitier§Right-handed§Diestro§Rechtshänder
Gaucher§Left-handed§Zurdo§Linkshänder
Main§Hand§Mano§Hand
Gaucher : Gamma passe à droite, Réglages et Boussole à gauche, la barre du défi à droite.§Left-handed: Gamma moves to the right, Settings and Compass to the left, the challenge bar to the right.§Zurdo: Gamma pasa a la derecha, Ajustes y Brújula a la izquierda, la barra del desafío a la derecha.§Linkshänder: Gamma nach rechts, Optionen und Kompass nach links, Herausforderungsleiste nach rechts.
Réglages du vaisseau§Ship settings§Ajustes de la nave§Schiffseinstellungen
Défi : ce sont les réglages de son auteur, pour une course à armes égales.§Challenge: these are its author’s settings, for a fair race.§Desafío: son los ajustes de su autor, para una carrera en igualdad.§Herausforderung: Das sind die Einstellungen des Autors, für ein faires Rennen.
Frôlement extrême§Extreme skim§Roce extremo§Extremer Streifflug
Frôlement d’étoile§Star skim§Roce de estrella§Stern gestreift
Frôlement de ceinture§Belt skim§Roce de cinturón§Gürtel gestreift
Frôlement§Skim§Roce§Streifflug
+{} pts§+{1} pts§+{1} pts§+{1} Pkt.
{#} pts§{1} pts§{1} pts§{1} Pkt.
Zone passée · plein de gaz§Zone cleared · full gas§Zona superada · depósito lleno§Zone geschafft · Tank voll
Surpuissance§Overpower§Superpotencia§Überpower
Gamma rouge§Red Gamma§Gamma rojo§Rotes Gamma
Propulsion Gamma§Gamma propulsion§Propulsión Gamma§Gamma-Antrieb
Revenir sur la carte dans : {} s§Return to the map in: {1} s§Vuelve al mapa en: {1} s§Zurück auf die Karte in: {1} s
Jauge de gaz vide§Gas gauge empty§Indicador de gas vacío§Gasanzeige leer
Bouclier ×{}§Shield ×{1}§Escudo ×{1}§Schild ×{1}
Bouclier formé§Shield formed§Escudo formado§Schild gebildet
Bouclier§Shield§Escudo§Schild
Toi§You§Tú§Du
Fantôme§Ghost§Fantasma§Geist
Fantôme {}§Ghost {1}§Fantasma {1}§Geist {1}
Record§Record§Récord§Rekord
record§record§récord§Rekord
Défi gagné · +{} m§Challenge won · +{1} m§Desafío ganado · +{1} m§Herausforderung gewonnen · +{1} m
Défi perdu · −{} m§Challenge lost · −{1} m§Desafío perdido · −{1} m§Herausforderung verloren · −{1} m
Nouveau record !§New record!§¡Nuevo récord!§Neuer Rekord!
ZONE§ZONE§ZONA§ZONE
DISTANCE§DISTANCE§DISTANCIA§DISTANZ
SCORE§SCORE§PUNTOS§PUNKTE
Multiplicateur ×{}§Multiplier ×{1}§Multiplicador ×{1}§Multiplikator ×{1}
Le défi se prépare…§Preparing the challenge…§Preparando el desafío…§Herausforderung wird vorbereitet…
Message du défi§Challenge message§Mensaje del desafío§Herausforderungsnachricht
Message extraterrestre copié§Alien message copied§Mensaje extraterrestre copiado§Außerirdische Nachricht kopiert
Ma dernière partie§My last game§Mi última partida§Mein letztes Spiel
Défier un ami§Challenge a friend§Desafiar a un amigo§Einen Freund herausfordern
Ce défi est illisible§This challenge is unreadable§Este desafío es ilegible§Diese Herausforderung ist unlesbar
Se défier soi-même§Challenge yourself§Desafiarte a ti mismo§Sich selbst herausfordern
Joue une partie de « Vers l’infini » : tu pourras ensuite la partager en défi.§Play a game of “To Infinity”: you can then share it as a challenge.§Juega una partida de «Hacia el infinito»: luego podrás compartirla como desafío.§Spiel eine Partie „Zur Unendlichkeit“: Danach kannst du sie als Herausforderung teilen.
Colle ici le message extraterrestre du défi…§Paste the alien challenge message here…§Pega aquí el mensaje extraterrestre del desafío…§Außerirdische Herausforderungsnachricht hier einfügen…
Défi : {}§Challenge: {1}§Desafío: {1}§Herausforderung: {1}
📡 Signal brouillé : ce n’est pas un défi (ou il a été retouché)§📡 Scrambled signal: this is not a challenge (or it has been altered)§📡 Señal confusa: no es un desafío (o ha sido retocado)§📡 Signal gestört: Das ist keine Herausforderung (oder sie wurde verändert)
Relever le défi§Accept the challenge§Aceptar el desafío§Herausforderung annehmen
Copie impossible : sélectionne le texte§Could not copy: select the text§No se pudo copiar: selecciona el texto§Kopieren nicht möglich: Text markieren
Défis§Challenges§Desafíos§Herausforderungen
Relever un défi§Accept a challenge§Aceptar un desafío§Eine Herausforderung annehmen
Ce lien de défi est illisible§This challenge link is unreadable§Este enlace de desafío es ilegible§Dieser Herausforderungslink ist unlesbar
Défi reçu !§Challenge received!§¡Desafío recibido!§Herausforderung erhalten!
Vers l'infini : {}.§To Infinity: {1}.§Hacia el infinito: {1}.§Zur Unendlichkeit: {1}.
Même parcours, et son fantôme pour faire la course.§Same course, with their ghost to race against.§Mismo recorrido, y su fantasma para competir.§Gleiche Strecke, mit dem Geist als Gegner.
Plus tard§Later§Más tarde§Später
message retouché§altered message§mensaje retocado§veränderte Nachricht
pas un défi§not a challenge§no es un desafío§keine Herausforderung
aucun défi§no challenge§ningún desafío§keine Herausforderung
défi illisible§unreadable challenge§desafío ilegible§unlesbare Herausforderung
Monte !§Climb!§¡Sube!§Steig auf!
Monte le plus haut possible.§Climb as high as you can.§Sube lo más alto posible.§Steig so hoch wie möglich.
Chaque zone passée remplit ton gaz.§Each zone cleared refills your gas.§Cada zona superada rellena tu gas.§Jede geschaffte Zone füllt dein Gas auf.
Ne touche rien§Touch nothing§No toques nada§Berühr nichts
Toucher un astre, c’est perdu.§Touch a body and you lose.§Si tocas un astro, pierdes.§Berührst du einen Himmelskörper, ist es vorbei.
Le frôler rapporte des points.§Skimming it earns points.§Rozarlo da puntos.§Ihn zu streifen bringt Punkte.
Le bouton§The§El botón§Der Knopf
Gamma§Gamma§Gamma§Gamma
te propulse, sans gaz.§button boosts you, without gas.§te impulsa, sin gas.§treibt dich an, ohne Gas.
Boucliers§Shields§Escudos§Schilde
Jauge Gamma pleine : un§Gamma gauge full: one§Indicador Gamma lleno: un§Gamma-Anzeige voll: ein
bouclier§shield§escudo§Schild
, trois au plus.§, three at most.§, tres como máximo.§, höchstens drei.
Il te sauve d’un choc.§It saves you from one crash.§Te salva de un choque.§Er rettet dich vor einem Aufprall.
Retour 5 s en arrière§Rewind 5 s§Retroceder 5 s§5 s zurück
Le but§The goal§El objetivo§Das Ziel
Rejoins l’objectif écrit en haut de l’écran.§Reach the objective written at the top of the screen.§Llega al objetivo escrito en la parte superior de la pantalla.§Erreiche das Ziel, das oben auf dem Bildschirm steht.
Ici : entrer dans le cercle pointillé.§Here: enter the dotted circle.§Aquí: entrar en el círculo de puntos.§Hier: in den gepunkteten Kreis fliegen.
Piloter§Flying§Pilotar§Steuern
Pose le doigt dans le cercle du bas : le vaisseau part dans l’autre sens.§Put your finger in the bottom circle: the ship goes the other way.§Pon el dedo en el círculo de abajo: la nave va en sentido contrario.§Leg den Finger in den unteren Kreis: Das Schiff fliegt in die Gegenrichtung.
Loin du centre, ça pousse plus fort.§Further from the centre, the thrust is stronger.§Lejos del centro, empuja más fuerte.§Je weiter von der Mitte, desto stärker der Schub.
Les astres t’attirent.§Bodies attract you.§Los astros te atraen.§Himmelskörper ziehen dich an.
Arrive doucement, l’arrière d’abord : la croix passe au vert.§Come in gently, tail first: the cross turns green.§Llega despacio, con la cola por delante: la cruz se pone verde.§Komm sanft an, Heck voran: Das Kreuz wird grün.
Trois étoiles§Three stars§Tres estrellas§Drei Sterne
Une étoile pour réussir, une pour garder la moitié du gaz, une pour battre le chrono.§One star for succeeding, one for keeping half your gas, one for beating the clock.§Una estrella por lograrlo, una por conservar la mitad del gas, una por batir el crono.§Ein Stern fürs Schaffen, einer für das halbe Restgas, einer für die Zeit.
Bloqué ? Le§Stuck? The§¿Atascado? El§Festgefahren? Das
montre une solution.§shows a solution.§muestra una solución.§zeigt eine Lösung.
Se stabiliser§Hovering§Estabilizarse§Stabilisieren
Au-dessus d’un astre qui tourne, reste immobile 3 s, l’arrière vers lui : tu tournes avec lui.§Above a spinning body, stay still for 3 s, tail towards it: you turn with it.§Sobre un astro que gira, quédate inmóvil 3 s, con la cola hacia él: giras con él.§Über einem rotierenden Himmelskörper 3 s stillhalten, Heck zu ihm: Du drehst dich mit.
L’énergie Gamma§Gamma energy§La energía Gamma§Die Gamma-Energie
Près d’une étoile, la jauge§Near a star, the§Cerca de una estrella, el indicador§In Sternnähe füllt sich die Anzeige
se remplit.§gauge fills up.§se llena.§.
Posé, le bouton§Once landed, the§Posado, el botón§Gelandet schiebt der Knopf
pousse l’astre entier.§button pushes the whole body.§empuja el astro entero.§den ganzen Himmelskörper.
Percuter, nourrir§Hit, feed§Chocar, alimentar§Rammen, füttern
Percuter§Hit§Chocar§Rammen
: lance un astre sur celui indiqué.§: throw a body at the one shown.§: lanza un astro contra el indicado.§: Wirf einen Himmelskörper auf den angezeigten.
Nourrir§Feed§Alimentar§Füttern
: offre-le à une étoile.§: offer it to a star.§: ofréceselo a una estrella.§: Gib ihn einem Stern.
Réussir§Succeed§Lograrlo§Schaffen
½ gaz§½ gas§½ gas§½ Gas
Chrono§Time§Crono§Zeit
C’est parti !§Let’s go!§¡Vamos!§Los geht’s!
Nouveautés§What’s new§Novedades§Neuheiten
‹ Jouer§‹ Play§‹ Jugar§‹ Spielen
‹ Accueil§‹ Home§‹ Inicio§‹ Start
un§a§un§ein
et§and§y§und
vaisseau-mère§mothership§nave nodriza§Mutterschiff
station à anneau§ring station§estación anular§Ringstation
cuirassé§battleship§acorazado§Schlachtschiff
léviathan§leviathan§leviatán§Leviathan
égide§aegis§égida§Ägide
dédale§daedalus§dédalo§Dädalus
destroyer§destroyer§destructor§Zerstörer
croiseur§cruiser§crucero§Kreuzer
marteau§hammer§martillo§Hammer
croissant§crescent§media luna§Halbmond
cargo§freighter§carguero§Frachter
trident§trident§tridente§Dreizack
forteresse§fortress§fortaleza§Festung
javelot§javelin§jabalina§Wurfspeer
ziggourat§ziggurat§zigurat§Zikkurat
lance§lance§lanza§Lanze
Destroyer§Destroyer§Destructor§Zerstörer
Croiseur§Cruiser§Crucero§Kreuzer
Lance§Lance§Lanza§Lanze
Vaisseau-mère§Mothership§Nave nodriza§Mutterschiff
Station à anneau§Ring Station§Estación anular§Ringstation
Marteau§Hammer§Martillo§Hammer
Croissant§Crescent§Media luna§Halbmond
Cargo§Freighter§Carguero§Frachter
Catamaran§Catamaran§Catamarán§Katamaran
Trident§Trident§Tridente§Dreizack
Cuirassé§Battleship§Acorazado§Schlachtschiff
Léviathan§Leviathan§Leviatán§Leviathan
Égide§Aegis§Égida§Ägide
Forteresse§Fortress§Fortaleza§Festung
Javelot§Javelin§Jabalina§Wurfspeer
Ziggourat§Ziggurat§Zigurat§Zikkurat
Aton§Aten§Atón§Aton
Amon§Amun§Amón§Amun
Nout§Nut§Nut§Nut
Tôles§Plating§Chapas§Bleche
Bandes§Stripes§Bandas§Streifen
Chevrons§Chevrons§Galones§Winkel
Plaques§Panels§Placas§Platten
Lignes lumineuses§Light lines§Líneas luminosas§Lichtlinien
Nervures§Ribs§Nervaduras§Rippen
Acier§Steel§Acero§Stahl
Sable§Sand§Arena§Sand
Carmin§Crimson§Carmín§Karmin
Ivoire§Ivory§Marfil§Elfenbein
Jade§Jade§Jade§Jade
Cobalt§Cobalt§Cobalto§Kobalt
Cuivre§Copper§Cobre§Kupfer
Améthyste§Amethyst§Amatista§Amethyst
Arctique§Arctic§Ártico§Arktis
Très simple§Very easy§Muy fácil§Sehr leicht
Simple§Easy§Fácil§Leicht
Normal§Normal§Normal§Normal
Difficile§Hard§Difícil§Schwer
Complexe§Complex§Complejo§Komplex
Très complexe§Very hard§Muy difícil§Sehr schwer
Sparte§Sparta§Esparta§Sparta
Sang§Blood§Sangre§Blut
Or§Gold§Oro§Gold
Marbre§Marble§Mármol§Marmor
Hadès§Hades§Hades§Hades
Fureur§Fury§Furia§Zorn
Fjord§Fjord§Fiordo§Fjord
Égée§Aegean§Egeo§Ägäis
Olivier§Olive§Olivo§Olive
Terre cuite§Terracotta§Terracota§Terrakotta
Amphore§Amphora§Ánfora§Amphore
Forêt§Forest§Bosque§Wald
Phalange§Phalanx§Falange§Phalanx
Lapis§Lapis§Lapislázuli§Lapislazuli
Onyx§Onyx§Ónix§Onyx
Vert-de-gris§Verdigris§Verdín§Grünspan
Sang noir§Black blood§Sangre negra§Schwarzes Blut
Boréal§Boreal§Boreal§Boreal
Furtif§Stealth§Furtivo§Tarnung
Titane§Titanium§Titanio§Titan
Peinture de guerre§War paint§Pintura de guerra§Kriegsbemalung
Lambda§Lambda§Lambda§Lambda
Méandre§Meander§Greca§Mäander
Griffures§Claw marks§Zarpazos§Krallenspuren
Crinière§Mane§Crin§Mähne
Laurier§Laurel§Laurel§Lorbeer
Runes§Runes§Runas§Runen
Éclairs§Lightning§Rayos§Blitze
Œil de trière§Trireme eye§Ojo de trirreme§Trierenauge
Entrelacs§Knotwork§Entrelazado§Flechtwerk
Vagues§Waves§Olas§Wellen
Tigre§Tiger§Tigre§Tiger
Écailles§Scales§Escamas§Schuppen
Soleil§Sun§Sol§Sonne
Lances§Spears§Lanzas§Speere
Éclaboussures§Splatter§Salpicaduras§Spritzer
Crocs§Fangs§Colmillos§Fangzähne
Cercle de runes§Rune circle§Círculo de runas§Runenkreis
Triskèle§Triskele§Trisquel§Triskele
Hiéroglyphes§Hieroglyphs§Jeroglíficos§Hieroglyphen
Boussole runique§Runic compass§Brújula rúnica§Runenkompass
Lave§Lava§Lava§Lava
Plumes§Feathers§Plumas§Federn
Tridents§Tridents§Tridentes§Dreizacke
Chaînes§Chains§Cadenas§Ketten
Cicatrices§Scars§Cicatrices§Narben
Œil d’Horus§Eye of Horus§Ojo de Horus§Horusauge
Palmettes§Palmettes§Palmetas§Palmetten
Mailles§Chainmail§Mallas§Kettenhemd
Cuirasse§Breastplate§Coraza§Harnisch
Ailes§Wings§Alas§Flügel
Éclipse§Eclipse§Eclipse§Finsternis
Nœuds nordiques§Norse knots§Nudos nórdicos§Nordische Knoten
Cloisonné§Cloisonné§Cloisonné§Cloisonné
Disque ailé§Winged disc§Disco alado§Flügelsonne
Monolithe§Monolith§Monolito§Monolith
Plasma§Plasma§Plasma§Plasma
Némès§Nemes§Nemes§Nemes
Arbre-monde§World tree§Árbol del mundo§Weltenbaum
Brûlé§Burnt§Quemado§Verbrannt
Flotte§Fleet§Flota§Flotte
Azur§Azure§Azur§Azur
Violet§Violet§Violeta§Violett
Rose§Pink§Rosa§Rosa
Blanc§White§Blanco§Weiß
Rouge§Red§Rojo§Rot
Vert§Green§Verde§Grün
Bleu§Blue§Azul§Blau
REJOINDRE UNE ARÈNE§JOIN AN ARENA§UNIRSE A UNA ARENA§EINER ARENA BEITRETEN
Choisir son croiseur§Choose your cruiser§Elegir tu crucero§Kreuzer wählen
Avant et tirs§Front and weapons§Proa y disparos§Bug und Waffen
Croiseur précédent§Previous cruiser§Crucero anterior§Vorheriger Kreuzer
Croiseur suivant§Next cruiser§Crucero siguiente§Nächster Kreuzer
Couleur§Colour§Color§Farbe
Motif§Pattern§Diseño§Muster
Laser§Laser§Láser§Laser
Armes§Weapons§Armas§Waffen
× : points gagnés par celui qui le touche§×: points earned by whoever hits it§×: puntos que gana quien le acierte§×: Punkte für den, der ihn trifft
Aléatoire : un autre à chaque mort§Random: a different one after each death§Aleatorio: otro tras cada muerte§Zufällig: nach jedem Tod ein anderer
{#} sur {#} · ×{}§{1} of {2} · ×{3}§{1} de {2} · ×{3}§{1} von {2} · ×{3}
{#} sur {#} · {}§{1} of {2} · {3}§{1} de {2} · {3}§{1} von {2} · {3}
{#} sur {#}§{1} of {2}§{1} de {2}§{1} von {2}
Zones§Zones§Zonas§Zonen
Masquer§Hide§Ocultar§Ausblenden
La grande arène : un système différent à chaque bataille§The great arena: a different system every battle§La gran arena: un sistema distinto en cada batalla§Die große Arena: jede Schlacht ein anderes System
Œil d’Apophis§Eye of Apophis§Ojo de Apofis§Auge des Apophis
Arène fermée autour d’un trou noir géant : presque pas de place§Closed arena around a giant black hole: hardly any room§Arena cerrada alrededor de un agujero negro gigante: casi sin espacio§Geschlossene Arena um ein riesiges Schwarzes Loch: kaum Platz
Duel à deux, entre quatre piliers§One-on-one duel between four pillars§Duelo a dos, entre cuatro pilares§Duell zu zweit zwischen vier Säulen
Cœur de Râ§Heart of Ra§Corazón de Ra§Herz des Ra
Un soleil immense, des planètes en mouvement, Gamma à volonté§An immense sun, moving planets, Gamma galore§Un sol inmenso, planetas en movimiento, Gamma a voluntad§Eine riesige Sonne, bewegte Planeten, Gamma ohne Ende
Labyrinthe d’Anubis§Labyrinth of Anubis§Laberinto de Anubis§Labyrinth des Anubis
Des couloirs entre les planètes : l’ennemi est au prochain tournant§Corridors between the planets: the enemy is around the next corner§Pasillos entre los planetas: el enemigo está a la vuelta de la esquina§Gänge zwischen den Planeten: Der Feind lauert hinter der nächsten Ecke
L’arène se referme peu à peu : personne ne peut fuir§The arena slowly closes in: no one can escape§La arena se cierra poco a poco: nadie puede huir§Die Arena schließt sich langsam: Niemand kann fliehen
Une géante indestructible, enlacée par le serpent d’astéroïdes§An indestructible giant, entwined by the asteroid serpent§Un gigante indestructible, enlazado por la serpiente de asteroides§Ein unzerstörbarer Riese, umschlungen von der Asteroidenschlange
Un long couloir arc-en-ciel : ça passe ou ça casse§A long rainbow corridor: make or break§Un largo pasillo arcoíris: o pasas o revientas§Ein langer Regenbogenkorridor: alles oder nichts
Sköll et Hati§Sköll and Hati§Sköll y Hati§Skalli und Hati
Deux trous noirs encerclent un soleil§Two black holes encircle a sun§Dos agujeros negros rodean un sol§Zwei Schwarze Löcher umkreisen eine Sonne
Forge de Thor§Thor’s Forge§Forja de Thor§Thors Schmiede
Aucun abri, et les armes se rechargent trois fois plus vite§No cover, and weapons reload three times faster§Ningún refugio, y las armas se recargan tres veces más rápido§Keine Deckung, und die Waffen laden dreimal so schnell nach
Tir esquivé§Shot dodged§Disparo esquivado§Schuss ausgewichen
Dégâts {} % au bouclier§Shield damage {1}%§Daño {1} % al escudo§Schildschaden {1} %
Dégâts {} % · {}§Damage {1}% · {2}§Daño {1} % · {2}§Schaden {1} % · {2}
Dégâts {} %{}§Damage {1}%{2}§Daño {1} %{2}§Schaden {1} %{2}
Dégâts {} %§Damage {1}%§Daño {1} %§Schaden {1} %
Premier sang§First blood§Primera sangre§Erstes Blut
Doublé§Double kill§Doblete§Doppelschlag
Rampage§Rampage§Masacre§Amoklauf
Domination§Domination§Dominación§Dominanz
{} abattu§{1} shot down§{1} abatido§{1} abgeschossen
{} abattue§{1} shot down§{1} abatida§{1} abgeschossen
{} abattu au bouclier§{1} rammed with the shield§{1} abatido con el escudo§{1} mit dem Schild gerammt
{} abattue au bouclier§{1} rammed with the shield§{1} abatida con el escudo§{1} mit dem Schild gerammt
{} abattu par un débris§{1} killed by debris§{1} abatido por un resto§{1} von Trümmern zerstört
{} abattue par un débris§{1} killed by debris§{1} abatida por un resto§{1} von Trümmern zerstört
{} abattu au harpon§{1} harpooned§{1} abatido con el arpón§{1} harpuniert
{} abattue au harpon§{1} harpooned§{1} abatida con el arpón§{1} harpuniert
{} abattu {}§{1} shot down {2}§{1} abatido {2}§{1} abgeschossen {2}
{} abattue {}§{1} shot down {2}§{1} abatida {2}§{1} abgeschossen {2}
Touché par un débris§Hit by debris§Alcanzado por un resto§Von Trümmern getroffen
Lune détruite§Moon destroyed§Luna destruida§Mond zerstört
Planète détruite§Planet destroyed§Planeta destruido§Planet zerstört
trou noir§black hole§agujero negro§Schwarzes Loch
étoile§star§estrella§Stern
planète§planet§planeta§Planet
Trou noir frôlé§Black hole skimmed§Agujero negro rozado§Schwarzes Loch gestreift
Étoile frôlée§Star skimmed§Estrella rozada§Stern gestreift
Planète frôlée§Planet skimmed§Planeta rozado§Planet gestreift
Lune frôlée§Moon skimmed§Luna rozada§Mond gestreift
Arène remportée§Arena won§Arena ganada§Arena gewonnen
Zone vitale§Vital zone§Zona vital§Vitalzone
Avant§Front§Proa§Bug
Arrière§Rear§Popa§Heck
Flanc gauche§Left flank§Flanco izquierdo§Linke Flanke
Flanc droit§Right flank§Flanco derecho§Rechte Flanke
{} détruit ×{}§{1} destroyed ×{2}§{1}: destruido ×{2}§{1} zerstört ×{2}
{} détruite ×{}§{1} destroyed ×{2}§{1}: destruida ×{2}§{1} zerstört ×{2}
{} détruit§{1} destroyed§{1}: destruido§{1} zerstört
{} détruite§{1} destroyed§{1}: destruida§{1} zerstört
Gamma à gauche§Gamma on the left§Gamma a la izquierda§Gamma links
Gamma à droite§Gamma on the right§Gamma a la derecha§Gamma rechts
Carte fixe§Fixed map§Mapa fijo§Feste Karte
Le vaisseau tourne§The ship turns§La nave gira§Das Schiff dreht sich
Vaisseau vers le haut§Ship facing up§Nave hacia arriba§Schiff nach oben
La carte tourne§The map turns§El mapa gira§Die Karte dreht sich
Entraînement§Training§Entrenamiento§Training
{#} adversaire§{1} opponent§{1} rival§{1} Gegner
{#} adversaires§{1} opponents§{1} rivales§{1} Gegner
Câble aspiré : Gamma le rompt§Cable caught: Gamma breaks it§Cable atrapado: Gamma lo rompe§Kabel angesaugt: Gamma kappt es
Paralysé : {} s§Paralysed: {1} s§Paralizado: {1} s§Gelähmt: {1} s
Duel au sommet§Showdown§Duelo final§Gipfelduell
Engagement§Engage§Combate§Feindkontakt
Arène remportée !§Arena won!§¡Arena ganada!§Arena gewonnen!
Croiseur détruit§Cruiser destroyed§Crucero destruido§Kreuzer zerstört
Entraînement : rien n’est compté§Training: nothing counts§Entrenamiento: nada cuenta§Training: Nichts wird gezählt
Nouveau score max !§New best score!§¡Nueva puntuación máxima!§Neuer Bestwert!
Score max {}§Best score {1}§Puntuación máxima {1}§Bestwert {1}
Score max§Best score§Puntuación máxima§Bestwert
Classement§Ranking§Clasificación§Rangliste
Classement provisoire · bataille en cours§Provisional ranking · battle in progress§Clasificación provisional · batalla en curso§Vorläufige Rangliste · Schlacht läuft
en jeu§in play§en juego§im Spiel
{#} dernières batailles§Last {1} battles§Últimas {1} batallas§Letzte {1} Schlachten
Dernière bataille§Last battle§Última batalla§Letzte Schlacht
Instantané et précis. Fatal sur la zone vitale.§Instant and accurate. Fatal on the vital zone.§Instantáneo y preciso. Letal en la zona vital.§Sofort und präzise. Tödlich an der Vitalzone.
Boule§Orb§Bola§Kugel
Lente, elle coupe très large et traverse les planètes.§Slow, it cuts very wide and goes through planets.§Lenta, corta muy ancho y atraviesa los planetas.§Langsam, schneidet sehr breit und durchdringt Planeten.
Salve§Salvo§Ráfaga§Salve
Trois tirs rapides, à courte portée. Ouvre la coque, puis achève.§Three quick short-range shots. Opens the hull, then finishes off.§Tres disparos rápidos, de corto alcance. Abre el casco y luego remata.§Drei schnelle Schüsse, kurze Reichweite. Öffnet den Rumpf, dann den Rest.
Torpille§Torpedo§Torpedo§Torpedo
Suit sa cible pendant 10 s, en tournant large.§Tracks its target for 10 s, turning wide.§Sigue a su objetivo durante 10 s, con giros amplios.§Verfolgt das Ziel 10 s lang, in weiten Kurven.
Mines§Mines§Minas§Minen
Lâchées derrière toi, 3 au plus, invisibles pour les autres. Une coque approche : la mine apparaît, dérive vers elle et saute. Les tiennes peuvent te blesser.§Dropped behind you, 3 at most, invisible to others. When a hull comes near, the mine appears, drifts towards it and explodes. Your own can hurt you.§Se sueltan detrás de ti, 3 como máximo, invisibles para los demás. Si se acerca un casco, la mina aparece, deriva hacia él y estalla. Las tuyas pueden herirte.§Hinter dir abgeworfen, höchstens 3, für andere unsichtbar. Nähert sich ein Rumpf, erscheint die Mine, treibt auf ihn zu und explodiert. Deine eigenen können dich verletzen.
Son câble électrocute la cible et la paralyse 10 s, sauf s’il est coupé.§Its cable electrocutes the target and paralyses it for 10 s, unless it is cut.§Su cable electrocuta al objetivo y lo paraliza 10 s, salvo si lo cortan.§Sein Kabel setzt das Ziel unter Strom und lähmt es 10 s, außer es wird gekappt.
Pilotage§Piloting§Pilotaje§Flugkunst
Recharge {} s§Reload {1} s§Recarga {1} s§Nachladen {1} s
Deux armes tirées au sort à chaque bataille§Two random weapons each battle§Dos armas al azar en cada batalla§Zwei zufällige Waffen pro Schlacht
Touche un bouton pour y placer Gamma§Tap a button to put Gamma there§Toca un botón para poner ahí Gamma§Tippe auf einen Knopf, um Gamma dorthin zu legen
{} a quitté la partie§{1} left the game§{1} ha dejado la partida§{1} hat das Spiel verlassen
L’hôte§The host§El anfitrión§Der Host
{} a fermé le salon§{1} closed the room§{1} ha cerrado la sala§{1} hat den Raum geschlossen
Joueur§Player§Jugador§Spieler
Joueur {}§Player {1}§Jugador {1}§Spieler {1}
{} a rejoint le salon§{1} joined the room§{1} se ha unido a la sala§{1} ist dem Raum beigetreten
Salon§Room§Sala§Raum
Tu es l’hôte : retourner à l’accueil ferme le salon pour tous les joueurs.§You are the host: going home closes the room for everyone.§Eres el anfitrión: volver al inicio cierra la sala para todos los jugadores.§Du bist der Host: Zurück zum Start schließt den Raum für alle.
Fermer le salon§Close the room§Cerrar la sala§Raum schließen
Connexion en attente…§Waiting for connection…§Conexión en espera…§Warte auf Verbindung…
Salon : lance l’arène suivante§Room: start the next arena§Sala: lanza la siguiente arena§Raum: Starte die nächste Arena
Des joueurs se battent encore§Players are still fighting§Aún hay jugadores combatiendo§Es kämpfen noch Spieler
Des joueurs se battent encore…§Players are still fighting…§Aún hay jugadores combatiendo…§Es kämpfen noch Spieler…
{} va lancer l’arène suivante§{1} will start the next arena§{1} va a lanzar la siguiente arena§{1} startet gleich die nächste Arena
Ton pseudo§Your nickname§Tu apodo§Dein Spitzname
{#} joueurs, imposé§{1} players, fixed§{1} jugadores, fijo§{1} Spieler, fest
Nombre de joueurs libre§Any number of players§Número de jugadores libre§Beliebig viele Spieler
Vous êtes trop nombreux : {} joueurs au plus§Too many of you: {1} players at most§Sois demasiados: {1} jugadores como máximo§Ihr seid zu viele: höchstens {1} Spieler
Une autre arène à chaque bataille§A different arena every battle§Una arena distinta en cada batalla§Jede Schlacht eine andere Arena
Choisir l’arène§Choose the arena§Elegir la arena§Arena wählen
‹  Retour§‹  Back§‹  Volver§‹  Zurück
Nombre de joueurs§Number of players§Número de jugadores§Anzahl der Spieler
{#}, imposé§{1}, fixed§{1}, fijo§{1}, fest
Pseudo (affiché dans le classement)§Nickname (shown in the ranking)§Apodo (se muestra en la clasificación)§Spitzname (in der Rangliste sichtbar)
Difficulté§Difficulty§Dificultad§Schwierigkeit
Arène§Arena§Arena§Arena
En ligne§Online§En línea§Online
Hors-ligne§Offline§Sin conexión§Offline
Le salon est complet ({} joueurs).§The room is full ({1} players).§La sala está completa ({1} jugadores).§Der Raum ist voll ({1} Spieler).
Mise à jour du jeu, puis retour au salon…§Updating the game, then back to the room…§Actualizando el juego, luego de vuelta a la sala…§Spiel wird aktualisiert, dann zurück in den Raum…
Ton jeu n’est pas à jour (version {}, l’hôte a la {}). Ferme-le puis rouvre-le.§Your game is not up to date (version {1}, the host has {2}). Close it and reopen it.§Tu juego no está actualizado (versión {1}, el anfitrión tiene la {2}). Ciérralo y vuelve a abrirlo.§Dein Spiel ist nicht aktuell (Version {1}, der Host hat {2}). Schließ es und öffne es wieder.
Le jeu de l’hôte n’est pas à jour (version {}, tu as la {}). Il doit le fermer puis le rouvrir.§The host’s game is not up to date (version {1}, you have {2}). They must close it and reopen it.§El juego del anfitrión no está actualizado (versión {1}, tú tienes la {2}). Debe cerrarlo y volver a abrirlo.§Das Spiel des Hosts ist nicht aktuell (Version {1}, du hast {2}). Er muss es schließen und wieder öffnen.
CODE§CODE§CÓDIGO§CODE
Crée un salon : jusqu’à {} joueurs te rejoignent en scannant son QR code.§Create a room: up to {1} players can join by scanning its QR code.§Crea una sala: hasta {1} jugadores se unen escaneando su código QR.§Erstelle einen Raum: Bis zu {1} Spieler treten per QR-Code bei.
Créer un salon§Create a room§Crear una sala§Raum erstellen
Ou rejoins celui d’un ami :§Or join a friend’s:§O únete a la de un amigo:§Oder tritt dem eines Freundes bei:
Scanner son QR code§Scan their QR code§Escanear su código QR§QR-Code scannen
Rejoindre avec le code§Join with the code§Unirse con el código§Mit Code beitreten
Vise le QR code affiché sur le téléphone de l’hôte.§Point at the QR code on the host’s phone.§Apunta al código QR del teléfono del anfitrión.§Richte die Kamera auf den QR-Code auf dem Handy des Hosts.
Scanner§Scan§Escanear§Scannen
L’appareil photo n’est pas disponible ici. Entre le code à 4 lettres.§The camera is not available here. Enter the 4-letter code.§La cámara no está disponible aquí. Introduce el código de 4 letras.§Die Kamera ist hier nicht verfügbar. Gib den vierstelligen Buchstabencode ein.
Ce QR code n’est pas celui d’un salon Orbite.§This QR code is not for an Orbite room.§Este código QR no es de una sala de Orbite.§Dieser QR-Code gehört zu keinem Orbite-Raum.
Autorise l’appareil photo pour scanner, ou entre le code à 4 lettres.§Allow the camera to scan, or enter the 4-letter code.§Autoriza la cámara para escanear, o introduce el código de 4 letras.§Erlaube die Kamera zum Scannen oder gib den vierstelligen Buchstabencode ein.
Impossible d’utiliser l’appareil photo. Entre le code à 4 lettres.§The camera cannot be used. Enter the 4-letter code.§No se puede usar la cámara. Introduce el código de 4 letras.§Kamera nicht nutzbar. Gib den vierstelligen Buchstabencode ein.
Connexion impossible. Vérifie que tu as internet, puis réessaie.§Could not connect. Check your internet connection and try again.§Conexión imposible. Comprueba que tienes internet e inténtalo de nuevo.§Verbindung nicht möglich. Prüf dein Internet und versuch es erneut.
Ouverture du salon…§Opening the room…§Abriendo la sala…§Raum wird geöffnet…
Recherche du salon {}…§Looking for room {1}…§Buscando la sala {1}…§Raum {1} wird gesucht…
Pas de réponse. Vérifie le code, et la connexion des deux téléphones, puis réessaie.§No answer. Check the code and both phones’ connections, then try again.§Sin respuesta. Comprueba el código y la conexión de los dos teléfonos, e inténtalo de nuevo.§Keine Antwort. Prüf den Code und die Verbindung beider Handys und versuch es erneut.
Le salon {} n’existe pas, ou il est fermé.§Room {1} does not exist, or it is closed.§La sala {1} no existe o está cerrada.§Raum {1} existiert nicht oder ist geschlossen.
Rejoindre le salon§Join the room§Unirse a la sala§Raum beitreten
Rejoindre le salon {}§Join room {1}§Unirse a la sala {1}§Raum {1} beitreten
Choisis ton pseudo : il s’affiche dans le salon et le classement.§Choose your nickname: it appears in the room and the ranking.§Elige tu apodo: aparece en la sala y en la clasificación.§Wähl deinen Spitznamen: Er erscheint im Raum und in der Rangliste.
Orbite est installée sur ce téléphone.§Orbite is installed on this phone.§Orbite está instalada en este teléfono.§Orbite ist auf diesem Handy installiert.
Ouvrir l’appli Orbite§Open the Orbite app§Abrir la app Orbite§Orbite-App öffnen
Continuer dans le navigateur§Continue in the browser§Continuar en el navegador§Im Browser fortfahren
Pour que les QR codes ouvrent toujours l’appli : Paramètres du téléphone › Applis › Orbite › Ouvrir par défaut › Ouvrir les liens compatibles.§To have QR codes always open the app: Phone settings › Apps › Orbite › Open by default › Open supported links.§Para que los códigos QR abran siempre la app: Ajustes del teléfono › Aplicaciones › Orbite › Abrir por defecto › Abrir enlaces compatibles.§Damit QR-Codes immer die App öffnen: Telefoneinstellungen › Apps › Orbite › Standardmäßig öffnen › Unterstützte Links öffnen.
Orbite est sur ton écran d’accueil ? §Is Orbite on your home screen? §¿Orbite está en tu pantalla de inicio? §Ist Orbite auf deinem Startbildschirm? 
Sur iPhone, l’appareil photo ne peut pas l’ouvrir. Ouvre-la, puis Élite › Jouer › En ligne › Scanner son QR code, ou entre le code §On iPhone, the camera cannot open it. Open it, then Élite › Play › Online › Scan their QR code, or enter the code §En iPhone, la cámara no puede abrirla. Ábrela y ve a Élite › Jugar › En línea › Escanear su código QR, o introduce el código §Auf dem iPhone kann die Kamera sie nicht öffnen. Öffne sie, dann Élite › Spielen › Online › QR-Code scannen, oder gib den Code ein: 
Ouverture du salon {}…§Opening room {1}…§Abriendo la sala {1}…§Raum {1} wird geöffnet…
Fais scanner ce QR code, ou donne ce code :§Have this QR code scanned, or share this code:§Haz que escaneen este código QR, o da este código:§Lass diesen QR-Code scannen oder gib diesen Code weiter:
Ton salon§Your room§Tu sala§Dein Raum
Salon de {}§{1}’s room§Sala de {1}§Raum von {1}
‹  Retour à l’arène§‹  Back to the arena§‹  Volver a la arena§‹  Zurück zur Arena
Quitter le salon§Leave the room§Salir de la sala§Raum verlassen
Hôte§Host§Anfitrión§Host
En combat§In battle§En combate§Im Kampf
Dans l’arène§In the arena§En la arena§In der Arena
Prêt§Ready§Listo§Bereit
aléatoire§random§aleatoria§zufällig
Arène : {} · difficulté : {}.§Arena: {1} · difficulty: {2}.§Arena: {1} · dificultad: {2}.§Arena: {1} · Schwierigkeit: {2}.
{#} place libre : un adversaire de l’ordinateur.§{1} free slot: a computer opponent.§{1} plaza libre: un rival del ordenador.§{1} freier Platz: ein Computergegner.
{#} places libres : des adversaires de l’ordinateur.§{1} free slots: computer opponents.§{1} plazas libres: rivales del ordenador.§{1} freie Plätze: Computergegner.
Que des joueurs, aucun adversaire de l’ordinateur.§Players only, no computer opponents.§Solo jugadores, ningún rival del ordenador.§Nur Spieler, keine Computergegner.
Les places libres sont pour l’ordinateur, en nombre aléatoire.§Free slots go to the computer, in random numbers.§Las plazas libres son para el ordenador, en número aleatorio.§Freie Plätze füllt der Computer, in zufälliger Zahl.
Vous êtes {}, cette arène est limitée à {} : une autre sera tirée au sort.§There are {1} of you, this arena is limited to {2}: another will be picked at random.§Sois {1}, esta arena está limitada a {2}: se sorteará otra.§Ihr seid {1}, diese Arena ist auf {2} begrenzt: Eine andere wird ausgelost.
En attente de joueurs…§Waiting for players…§Esperando jugadores…§Warte auf Spieler…
Lancer l’arène suivante§Start the next arena§Lanzar la siguiente arena§Nächste Arena starten
Lancer la partie§Start the game§Empezar la partida§Spiel starten
{} va lancer la partie…§{1} will start the game…§{1} va a empezar la partida…§{1} startet gleich das Spiel…
Une bataille est en cours : tu joues à la suivante§A battle is in progress: you play in the next one§Hay una batalla en curso: juegas en la siguiente§Eine Schlacht läuft: Du spielst bei der nächsten mit
débris§debris§restos§Trümmer
Bronze§Bronze§Bronce§Bronze
Argent§Silver§Plata§Silber
Légende§Legend§Leyenda§Legende
Attaque§Attack§Ataque§Angriff
Arsenal§Arsenal§Arsenal§Arsenal
Défense§Defence§Defensa§Verteidigung
Victoires§Victories§Victorias§Siege
Arènes§Arenas§Arenas§Arenen
Flotte et carrière§Fleet and career§Flota y carrera§Flotte und Karriere
Baptême du feu§Baptism of fire§Bautismo de fuego§Feuertaufe
Détruire un premier croiseur§Destroy a first cruiser§Destruir un primer crucero§Den ersten Kreuzer zerstören
Moisson d’Arès§Harvest of Ares§Cosecha de Ares§Ernte des Ares
Crépuscule des dieux§Twilight of the gods§Crepúsculo de los dioses§Götterdämmerung
Castor et Pollux§Castor and Pollux§Cástor y Pólux§Castor und Pollux
Réussir un « Doublé »§Score a “Double kill”§Lograr un «Doblete»§Einen „Doppelschlag“ schaffen
Fureur du berserker§Berserker’s fury§Furia del berserker§Wut des Berserkers
Réussir un « Rampage »§Score a “Rampage”§Lograr una «Masacre»§Einen „Amoklauf“ schaffen
Seigneur de guerre§Warlord§Señor de la guerra§Kriegsherr
Réussir une « Domination »§Score a “Domination”§Lograr una «Dominación»§Eine „Dominanz“ schaffen
Main du Destin§Hand of Fate§Mano del Destino§Hand des Schicksals
Détruire {#} croiseurs dans une seule bataille§Destroy {1} cruisers in a single battle§Destruir {1} cruceros en una sola batalla§{1} Kreuzer in einer einzigen Schlacht zerstören
Rayon de Râ§Ray of Ra§Rayo de Ra§Strahl des Ra
Détruire {#} croiseurs au laser§Destroy {1} cruisers with the laser§Destruir {1} cruceros con el láser§{1} Kreuzer mit dem Laser zerstören
Char du Soleil§Chariot of the Sun§Carro del Sol§Sonnenwagen
Détruire {#} croiseurs à la boule§Destroy {1} cruisers with the orb§Destruir {1} cruceros con la bola§{1} Kreuzer mit der Kugel zerstören
La lance d’Odin§Odin’s spear§La lanza de Odín§Odins Speer
Transpercer deux croiseurs d’un seul laser§Pierce two cruisers with a single laser§Atravesar dos cruceros con un solo láser§Zwei Kreuzer mit einem Laser durchbohren
La faux de Cronos§Scythe of Cronus§La guadaña de Crono§Die Sense des Kronos
Trancher deux croiseurs avec la même boule§Slice two cruisers with the same orb§Cortar dos cruceros con la misma bola§Zwei Kreuzer mit derselben Kugel zerteilen
L’arc d’Artémis§Bow of Artemis§El arco de Artemisa§Der Bogen der Artemis
Toucher avec {#} lasers d’affilée dans une bataille§Hit with {1} lasers in a row in one battle§Acertar con {1} láseres seguidos en una batalla§In einer Schlacht {1} Laser in Folge treffen
L’œil d’Horus§Eye of Horus§El ojo de Horus§Das Auge des Horus
Détruire un croiseur au laser à plus de {} m§Destroy a cruiser with the laser from over {1} m§Destruir un crucero con el láser a más de {1} m§Einen Kreuzer aus über {1} m mit dem Laser zerstören
Bélier de Troie§Trojan ram§Ariete de Troya§Trojanischer Rammbock
Détruire un croiseur en le percutant bouclier levé§Destroy a cruiser by ramming it with your shield up§Destruir un crucero embistiéndolo con el escudo levantado§Einen Kreuzer mit erhobenem Schild rammen und zerstören
Lanceur de montagnes§Mountain thrower§Lanzador de montañas§Bergewerfer
Détruire un croiseur avec un morceau de planète§Destroy a cruiser with a chunk of planet§Destruir un crucero con un trozo de planeta§Einen Kreuzer mit einem Planetenstück zerstören
Insaisissable§Elusive§Escurridizo§Nicht zu fassen
Esquiver {} tirs§Dodge {1} shots§Esquivar {1} disparos§{1} Schüssen ausweichen
Les ailes d’Hermès§Wings of Hermes§Las alas de Hermes§Die Flügel des Hermes
L’égide d’Athéna§Aegis of Athena§La égida de Atenea§Die Ägide der Athene
Arrêter un tir avec le bouclier 4D§Stop a shot with the 4D shield§Detener un disparo con el escudo 4D§Einen Schuss mit dem 4D-Schild stoppen
Rempart d’Asgard§Rampart of Asgard§Muralla de Asgard§Bollwerk von Asgard
Arrêter {} tirs avec le bouclier 4D§Stop {1} shots with the 4D shield§Detener {1} disparos con el escudo 4D§{1} Schüsse mit dem 4D-Schild stoppen
Sans armure§No armour§Sin armadura§Ohne Rüstung
Gagner sans que le bouclier ait servi§Win without the shield being used§Ganar sin que el escudo haya servido§Gewinnen, ohne den Schild zu brauchen
Revenu des Enfers§Back from the Underworld§De vuelta del Inframundo§Zurück aus der Unterwelt
Gagner avec une coque entamée§Win with a damaged hull§Ganar con el casco dañado§Mit beschädigtem Rumpf gewinnen
Au ras des mondes§Grazing worlds§A ras de los mundos§Dicht an den Welten
Frôler {} planètes ou lunes§Skim {1} planets or moons§Rozar {1} planetas o lunas§{1} Planeten oder Monde streifen
Frôler {} étoiles§Skim {1} stars§Rozar {1} estrellas§{1} Sterne streifen
Horizon des événements§Event horizon§Horizonte de sucesos§Ereignishorizont
Frôler un trou noir et en revenir§Skim a black hole and come back§Rozar un agujero negro y volver§Ein Schwarzes Loch streifen und zurückkehren
Feu de Prométhée§Fire of Prometheus§Fuego de Prometeo§Feuer des Prometheus
Voler {} minutes sous poussée Gamma§Fly {1} minutes under Gamma thrust§Volar {1} minutos con empuje Gamma§{1} Minuten unter Gamma-Schub fliegen
L’Odyssée§The Odyssey§La Odisea§Die Odyssee
Parcourir {} km dans les arènes§Travel {1} km in the arenas§Recorrer {1} km en las arenas§{1} km in den Arenen zurücklegen
Briseur de mondes§World breaker§Rompemundos§Weltenbrecher
Détruire {} planètes ou lunes§Destroy {1} planets or moons§Destruir {1} planetas o lunas§{1} Planeten oder Monde zerstören
Premiers lauriers§First laurels§Primeros laureles§Erste Lorbeeren
Remporter une arène§Win an arena§Ganar una arena§Eine Arena gewinnen
Gladiateur§Gladiator§Gladiador§Gladiator
Remporter {} arènes§Win {1} arenas§Ganar {1} arenas§{1} Arenen gewinnen
Conquérant§Conqueror§Conquistador§Eroberer
Légende vivante§Living legend§Leyenda viva§Lebende Legende
Souffle de Zeus§Breath of Zeus§Aliento de Zeus§Atem des Zeus
Gagner {} batailles d’affilée§Win {1} battles in a row§Ganar {1} batallas seguidas§{1} Schlachten in Folge gewinnen
Demi-dieu§Demigod§Semidiós§Halbgott
Seul contre tous§One against all§Solo contra todos§Einer gegen alle
Gagner une bataille à {} joueurs§Win a battle with {1} players§Ganar una batalla de {1} jugadores§Eine Schlacht mit {1} Spielern gewinnen
Dompteur de titans§Titan tamer§Domador de titanes§Titanenbändiger
Gagner en difficulté « Très complexe »§Win on “Very hard” difficulty§Ganar en dificultad «Muy difícil»§Auf Schwierigkeit „Sehr schwer“ gewinnen
Guerre éclair§Blitz§Guerra relámpago§Blitzsieg
Gagner en moins d’une minute§Win in under a minute§Ganar en menos de un minuto§In unter einer Minute gewinnen
La paix d’Osiris§Peace of Osiris§La paz de Osiris§Der Friede des Osiris
Gagner sans avoir tiré une seule fois§Win without firing once§Ganar sin haber disparado ni una vez§Gewinnen, ohne einmal zu schießen
Duel d’honneur§Duel of honour§Duelo de honor§Ehrenduell
Remporter une arène en ligne§Win an online arena§Ganar una arena en línea§Eine Online-Arena gewinnen
Roi de Midgard§King of Midgard§Rey de Midgard§König von Midgard
Œil pour œil§Eye for an eye§Ojo por ojo§Auge um Auge
Élu du Valhalla§Chosen of Valhalla§Elegido del Valhalla§Auserwählter Walhallas
Prêtre de Râ§Priest of Ra§Sacerdote de Ra§Priester des Ra
Le fil d’Ariane§Ariadne’s thread§El hilo de Ariadna§Der Faden der Ariadne
Survivant du Ragnarök§Survivor of Ragnarök§Superviviente del Ragnarök§Überlebender von Ragnarök
Charmeur de serpent§Snake charmer§Encantador de serpientes§Schlangenbeschwörer
Gardien du Bifröst§Guardian of Bifröst§Guardián del Bifröst§Wächter des Bifröst
Entre les loups§Among wolves§Entre lobos§Zwischen den Wölfen
Le marteau de Thor§Thor’s hammer§El martillo de Thor§Thors Hammer
Gagner dans l’arène {}§Win in the arena {1}§Ganar en la arena {1}§In der Arena {1} gewinnen
Panthéon§Pantheon§Panteón§Pantheon
Gagner au moins une fois dans chacune des dix arènes§Win at least once in each of the ten arenas§Ganar al menos una vez en cada una de las diez arenas§In jeder der zehn Arenen mindestens einmal gewinnen
Capitaine curieux§Curious captain§Capitán curioso§Neugieriger Kapitän
Combattre avec {} croiseurs différents§Fight with {1} different cruisers§Combatir con {1} cruceros distintos§Mit {1} verschiedenen Kreuzern kämpfen
Amiral de la flotte§Fleet admiral§Almirante de la flota§Flottenadmiral
Gagner avec {} croiseurs différents§Win with {1} different cruisers§Ganar con {1} cruceros distintos§Mit {1} verschiedenen Kreuzern gewinnen
Le choix des Moires§Choice of the Fates§La elección de las Moiras§Die Wahl der Moiren
Gagner avec un croiseur « Aléatoire »§Win with a “Random” cruiser§Ganar con un crucero «Aleatorio»§Mit einem „zufälligen“ Kreuzer gewinnen
Offrande aux dieux§Offering to the gods§Ofrenda a los dioses§Opfergabe an die Götter
Marquer {} points en une bataille§Score {1} points in one battle§Marcar {1} puntos en una batalla§{1} Punkte in einer Schlacht erzielen
Vétéran§Veteran§Veterano§Veteran
Livrer {} batailles§Fight {1} battles§Librar {1} batallas§{1} Schlachten schlagen
Olympien§Olympian§Olímpico§Olympier
Débloquer tous les autres trophées§Unlock all other trophies§Desbloquear todos los demás trofeos§Alle anderen Trophäen freischalten
Le talon d’Achille§Achilles’ heel§El talón de Aquiles§Die Achillesferse
Détruire une première zone d’un adversaire§Destroy a first zone on an opponent§Destruir una primera zona de un rival§Die erste Zone eines Gegners zerstören
Morsure de Fenrir§Fenrir’s bite§Mordisco de Fenrir§Fenrirs Biss
Détruire {} zones§Destroy {1} zones§Destruir {1} zonas§{1} Zonen zerstören
Colère de Sekhmet§Wrath of Sekhmet§Ira de Sejmet§Zorn der Sachmet
Le silence de Mars§Silence of Mars§El silencio de Marte§Das Schweigen des Mars
Couper les tirs de {} adversaires en détruisant leur avant§Disarm {1} opponents by destroying their front§Anular los disparos de {1} rivales destruyendo su proa§{1} Gegner durch Zerstören des Bugs entwaffnen
La hache de Skadi§Skadi’s axe§El hacha de Skadi§Skadis Axt
Détruire deux zones d’un seul tir§Destroy two zones with one shot§Destruir dos zonas de un solo disparo§Zwei Zonen mit einem Schuss zerstören
Le supplice d’Osiris§Torment of Osiris§El suplicio de Osiris§Die Qual des Osiris
Détruire toi-même les quatre zones d’un même croiseur§Destroy all four zones of one cruiser yourself§Destruir tú mismo las cuatro zonas de un mismo crucero§Alle vier Zonen eines Kreuzers selbst zerstören
La barque de Charon§Charon’s boat§La barca de Caronte§Charons Nachen
Dériver {} secondes sans plus aucune commande§Drift for {1} seconds with no controls left§Ir a la deriva {1} segundos sin ningún mando§{1} Sekunden ganz ohne Steuerung treiben
Le sacrifice de Týr§Týr’s sacrifice§El sacrificio de Týr§Týrs Opfer
Gagner avec une zone détruite§Win with one zone destroyed§Ganar con una zona destruida§Mit einer zerstörten Zone gewinnen
Le Phénix§The Phoenix§El Fénix§Der Phönix
Gagner avec trois zones détruites§Win with three zones destroyed§Ganar con tres zonas destruidas§Mit drei zerstörten Zonen gewinnen
À mains nues§Bare hands§Con las manos desnudas§Mit bloßen Händen
Gagner sans plus pouvoir tirer§Win while no longer able to fire§Ganar sin poder disparar ya§Gewinnen, ohne noch schießen zu können
Pluie du Sagittaire§Rain of Sagittarius§Lluvia de Sagitario§Regen des Schützen
Détruire {#} croiseurs à la salve§Destroy {1} cruisers with salvos§Destruir {1} cruceros con ráfagas§{1} Kreuzer mit Salven zerstören
Flèche d’Apollon§Arrow of Apollo§Flecha de Apolo§Pfeil des Apollon
Détruire {#} croiseurs à la torpille§Destroy {1} cruisers with torpedoes§Destruir {1} cruceros con torpedos§{1} Kreuzer mit Torpedos zerstören
La boîte de Pandore§Pandora’s box§La caja de Pandora§Die Büchse der Pandora
Détruire {#} croiseurs avec des mines§Destroy {1} cruisers with mines§Destruir {1} cruceros con minas§{1} Kreuzer mit Minen zerstören
La pêche de Thor§Thor’s fishing trip§La pesca de Thor§Thors Fischzug
Paralyser {} croiseurs avec ton harpon§Paralyse {1} cruisers with your harpoon§Paralizar {1} cruceros con tu arpón§{1} Kreuzer mit deiner Harpune lähmen
Le trident de Poséidon§Poseidon’s trident§El tridente de Poseidón§Poseidons Dreizack
Toucher avec les trois tirs d’une même salve§Hit with all three shots of one salvo§Acertar con los tres disparos de una misma ráfaga§Mit allen drei Schüssen einer Salve treffen
Ragnarök de poche§Pocket Ragnarök§Ragnarök de bolsillo§Ragnarök im Taschenformat
Détruire deux croiseurs avec la même mine§Destroy two cruisers with the same mine§Destruir dos cruceros con la misma mina§Zwei Kreuzer mit derselben Mine zerstören
Le lien Gleipnir§The Gleipnir bond§La atadura Gleipnir§Die Fessel Gleipnir
Achever {} croiseurs paralysés par ton harpon§Finish off {1} cruisers paralysed by your harpoon§Rematar {1} cruceros paralizados por tu arpón§{1} von deiner Harpune gelähmte Kreuzer erledigen
Le tueur de Python§Slayer of Python§El asesino de Pitón§Pythontöter
Abattre une torpille adverse en plein vol§Shoot down an enemy torpedo in flight§Derribar un torpedo rival en pleno vuelo§Einen gegnerischen Torpedo im Flug abschießen
Les pas d’Anubis§Steps of Anubis§Los pasos de Anubis§Die Schritte des Anubis
Réveiller {} mines et s’en tirer sans une égratignure§Trigger {1} mines and get away without a scratch§Despertar {1} minas y salir sin un rasguño§{1} Minen wecken und ohne Kratzer davonkommen
Échappé de Charybde§Escape from Charybdis§Huida de Caribdis§Der Charybdis entkommen
Harponner un trou noir, puis rompre le câble à temps§Harpoon a black hole, then break the cable in time§Arponear un agujero negro y romper el cable a tiempo§Ein Schwarzes Loch harpunieren und das Kabel rechtzeitig kappen
La forge d’Héphaïstos§Forge of Hephaestus§La forja de Hefesto§Die Schmiede des Hephaistos
Gagner avec chacune des six armes§Win with each of the six weapons§Ganar con cada una de las seis armas§Mit jeder der sechs Waffen gewinnen
Le pari de Loki§Loki’s wager§La apuesta de Loki§Lokis Wette
Gagner avec Mines et Harpon pour seules armes§Win with only Mines and Harpoon§Ganar solo con Minas y Arpón§Nur mit Minen und Harpune gewinnen
TROPHÉE · {}§TROPHY · {1}§TROFEO · {1}§TROPHÄE · {1}
{} · et {#} autre§{1} · and {2} more§{1} · y {2} más§{1} · und {2} weitere
{} · et {#} autres§{1} · and {2} more§{1} · y {2} más§{1} · und {2} weitere
Recrue§Recruit§Recluta§Rekrut
Pilote§Pilot§Piloto§Pilot
Lieutenant§Lieutenant§Teniente§Leutnant
Capitaine§Captain§Capitán§Kapitän
Commandeur§Commander§Comandante§Kommandeur
Amiral§Admiral§Almirante§Admiral
Titan§Titan§Titán§Titan
{} · le {}§{1} · {2}§{1} · {2}§{1} · {2}
{} dans {} pts§{1} in {2} pts§{1} en {2} pts§{1} in {2} Pkt.
{} pts au total§{1} pts in total§{1} pts en total§{1} Pkt. insgesamt
Statistiques§Statistics§Estadísticas§Statistiken
Trophées {}§Trophies {1}§Trofeos {1}§Trophäen {1}
Précision§Accuracy§Precisión§Präzision
Esquive§Dodging§Esquiva§Ausweichen
Survie§Survival§Supervivencia§Überleben
Ta légende reste à écrire§Your legend is yet to be written§Tu leyenda está por escribir§Deine Legende muss noch geschrieben werden
Livre ta première bataille : tout ce que tu fais dans les arènes sera compté ici.§Fight your first battle: everything you do in the arenas will be counted here.§Libra tu primera batalla: todo lo que hagas en las arenas se contará aquí.§Schlag deine erste Schlacht: Alles, was du in den Arenen tust, wird hier gezählt.
Livre ta première bataille : tout ce que tu fais dans les arènes sera compté ici. Ton score max de {} pts est toujours là.§Fight your first battle: everything you do in the arenas will be counted here. Your best score of {1} pts is still there.§Libra tu primera batalla: todo lo que hagas en las arenas se contará aquí. Tu puntuación máxima de {1} pts sigue ahí.§Schlag deine erste Schlacht: Alles, was du in den Arenen tust, wird hier gezählt. Dein Bestwert von {1} Pkt. ist noch da.
victoire§victory§victoria§Sieg
victoires§victories§victorias§Siege
{#} victoire§{1} victory§{1} victoria§{1} Sieg
{#} victoires§{1} victories§{1} victorias§{1} Siege
bataille§battle§batalla§Schlacht
batailles§battles§batallas§Schlachten
{#} bataille§{1} battle§{1} batalla§{1} Schlacht
{#} batailles§{1} battles§{1} batallas§{1} Schlachten
partie§game§partida§Spiel
parties§games§partidas§Spiele
{#} partie§{1} game§{1} partida§{1} Spiel
{#} parties§{1} games§{1} partidas§{1} Spiele
de réussite§win rate§de éxito§Siegquote
détruits par défaite§kills per defeat§destruidos por derrota§Abschüsse pro Niederlage
Profil de combat§Combat profile§Perfil de combate§Kampfprofil
sur 100§out of 100§sobre 100§von 100
Records§Records§Récords§Rekorde
Croiseurs détruits en une bataille§Cruisers destroyed in one battle§Cruceros destruidos en una batalla§Zerstörte Kreuzer in einer Schlacht
Plus longue série de victoires§Longest winning streak§Racha de victorias más larga§Längste Siegesserie
Victoire la plus rapide§Fastest victory§Victoria más rápida§Schnellster Sieg
Plus longue survie§Longest survival§Supervivencia más larga§Längstes Überleben
Laser le plus lointain§Longest laser shot§Láser más lejano§Weitester Laserschuss
Vitesse de pointe§Top speed§Velocidad punta§Höchstgeschwindigkeit
Séries§Streaks§Rachas§Serien
{#} victoire en cours§{1} victory running§{1} victoria en curso§{1} Sieg laufend
{#} victoires en cours§{1} victories running§{1} victorias en curso§{1} Siege laufend
aucune en cours§none running§ninguna en curso§keine laufend
Ta place dans les {} dernières batailles, la plus récente à la fin§Your place in the last {1} battles, most recent last§Tu puesto en las últimas {1} batallas, la más reciente al final§Dein Platz in den letzten {1} Schlachten, die neueste am Ende
Ta place dans ta dernière bataille§Your place in your last battle§Tu puesto en tu última batalla§Dein Platz in deiner letzten Schlacht
Podiums (batailles de plus de 3 joueurs)§Podiums (battles with more than 3 players)§Podios (batallas de más de 3 jugadores)§Podestplätze (Schlachten mit mehr als 3 Spielern)
Batailles abandonnées§Battles abandoned§Batallas abandonadas§Abgebrochene Schlachten
{#} détruit§{1} destroyed§{1} destruido§{1} zerstört
{#} détruits§{1} destroyed§{1} destruidos§{1} zerstört
détruit§destroyed§destruido§zerstört
détruits§destroyed§destruidos§zerstört
Débris§Debris§Restos§Trümmer
Détruits par bataille§Kills per battle§Destruidos por batalla§Abschüsse pro Schlacht
Zones détruites§Zones destroyed§Zonas destruidas§Zerstörte Zonen
Tirs réussis§Shots on target§Disparos acertados§Treffer
Planètes et lunes détruites§Planets and moons destroyed§Planetas y lunas destruidos§Zerstörte Planeten und Monde
Jamais utilisée§Never used§Nunca usada§Nie benutzt
Plus belle salve§Best salvo§Mejor ráfaga§Beste Salve
Achevés sous ton harpon§Finished off on your harpoon§Rematados con tu arpón§An deiner Harpune erledigt
Torpilles abattues en vol§Torpedoes shot down§Torpedos derribados§Abgeschossene Torpedos
Mines évitées de justesse§Mines narrowly avoided§Minas evitadas por poco§Knapp entgangene Minen
{} au combat§{1} in battle§{1} en combate§{1} im Kampf
Survie moyenne§Average survival§Supervivencia media§Durchschnittliches Überleben
Tirs esquivés§Shots dodged§Disparos esquivados§Ausgewichene Schüsse
{} par bataille§{1} per battle§{1} por batalla§{1} pro Schlacht
Tirs arrêtés par le bouclier§Shots stopped by the shield§Disparos detenidos por el escudo§Vom Schild gestoppte Schüsse
Chocs encaissés par le bouclier§Collisions absorbed by the shield§Choques absorbidos por el escudo§Vom Schild abgefangene Stöße
Nuages 4D absorbés§4D clouds absorbed§Nubes 4D absorbidas§Aufgenommene 4D-Wolken
Zones perdues§Zones lost§Zonas perdidas§Verlorene Zonen
Ce qui t’a détruit§What destroyed you§Lo que te destruyó§Was dich zerstört hat
Distance parcourue§Distance travelled§Distancia recorrida§Zurückgelegte Strecke
Planètes et lunes frôlées§Planets and moons skimmed§Planetas y lunas rozados§Gestreifte Planeten und Monde
Étoiles frôlées§Stars skimmed§Estrellas rozadas§Gestreifte Sterne
Trous noirs frôlés§Black holes skimmed§Agujeros negros rozados§Gestreifte Schwarze Löcher
Temps sous poussée Gamma§Time under Gamma thrust§Tiempo con empuje Gamma§Zeit unter Gamma-Schub
Voir les {} croiseurs§View the {1} cruisers§Ver los {1} cruceros§Alle {1} Kreuzer ansehen
{#} sur {#} essayés§{1} of {2} tried§{1} de {2} probados§{1} von {2} getestet
Proie favorite§Favourite prey§Presa favorita§Lieblingsbeute
Pire ennemi§Worst enemy§Peor enemigo§Schlimmster Feind
t’a détruit {} fois§destroyed you {1} times§te destruyó {1} veces§hat dich {1}-mal zerstört
Meilleur score {} pts§Best score {1} pts§Mejor puntuación {1} pts§Bestwert {1} Pkt.
Jamais visitée§Never visited§Nunca visitada§Nie besucht
Victoires par difficulté§Victories by difficulty§Victorias por dificultad§Siege nach Schwierigkeit
Compté depuis le {}§Counted since {1}§Contado desde el {1}§Gezählt seit {1}
Pilote inconnu§Unknown pilot§Piloto desconocido§Unbekannter Pilot
épave§wreck§pecio§Wrack
laser§laser§láser§Laser
boule§orb§bola§Kugel
choc§collision§choque§Aufprall
salve§salvo§ráfaga§Salve
torpille§torpedo§torpedo§Torpedo
mine§mine§mina§Mine
harpon§harpoon§arpón§Harpune
collision§collision§colisión§Kollision
ceinture§belt§cinturón§Gürtel
espace§space§espacio§Weltraum
Ascension§Ascent§Ascenso§Aufstieg
Frôlements§Skims§Roces§Streifflüge
Gamma et boucliers§Gamma and shields§Gamma y escudos§Gamma und Schilde
Destruction§Destruction§Destrucción§Zerstörung
Trous noirs et 4D§Black holes and 4D§Agujeros negros y 4D§Schwarze Löcher und 4D
Carrière§Career§Carrera§Karriere
Quitter le berceau§Leaving the cradle§Dejar la cuna§Die Wiege verlassen
Atteindre la zone {}§Reach zone {1}§Alcanzar la zona {1}§Zone {1} erreichen
Par-delà la Lune§Beyond the Moon§Más allá de la Luna§Jenseits des Mondes
Le Baudrier d’Orion§Orion’s Belt§El Cinturón de Orión§Der Gürtel des Orion
Aux portes du vide§At the gates of the void§A las puertas del vacío§An den Toren der Leere
Au-delà des cartes§Off the map§Más allá de los mapas§Jenseits der Karten
Là où finit la lumière§Where light ends§Donde acaba la luz§Wo das Licht endet
Sonde lointaine§Distant probe§Sonda lejana§Ferne Sonde
Monter à {} km en une partie§Climb to {1} km in one game§Subir a {1} km en una partida§In einem Spiel auf {1} km steigen
Aller sans retour§One-way trip§Viaje sin retorno§Reise ohne Rückkehr
Première lumière§First light§Primera luz§Erstes Licht
Marquer {} points en une partie§Score {1} points in one game§Marcar {1} puntos en una partida§{1} Punkte in einem Spiel erzielen
Marquer {} de points en une partie§Score {1} points in one game§Marcar {1} de puntos en una partida§{1} Punkte in einem Spiel erzielen
Étoile montante§Rising star§Estrella en ascenso§Aufgehender Stern
Queue de comète§Comet’s tail§Cola de cometa§Kometenschweif
Vitesse de libération§Escape velocity§Velocidad de escape§Fluchtgeschwindigkeit
Atteindre {} m/s, et le multiplicateur ×10§Reach {1} m/s and the ×10 multiplier§Alcanzar {1} m/s y el multiplicador ×10§{1} m/s und den Multiplikator ×10 erreichen
À la poursuite de la lumière§Chasing the light§Persiguiendo la luz§Dem Licht hinterher
L’ivresse de la vitesse§The thrill of speed§La embriaguez de la velocidad§Geschwindigkeitsrausch
Passer une minute en tout à ×10§Spend a total of one minute at ×10§Pasar un minuto en total a ×10§Insgesamt eine Minute bei ×10 verbringen
Première fronde§First slingshot§Primera honda§Erste Schleuder
Se faire lancer par la gravité d’un astre§Be flung by a body’s gravity§Dejarse lanzar por la gravedad de un astro§Sich von der Schwerkraft eines Himmelskörpers schleudern lassen
Réussir {} frondes§Pull off {1} slingshots§Lograr {1} hondas§{1} Schleudermanöver schaffen
Sueurs froides§Cold sweat§Sudores fríos§Kalter Schweiß
Réussir {} frôlements§Pull off {1} skims§Lograr {1} roces§{1} Streifflüge schaffen
Funambule§Tightrope walker§Funambulista§Seiltänzer
Sur le fil du rasoir§On a razor’s edge§En el filo de la navaja§Auf Messers Schneide
À un cheveu§By a hair§Por un pelo§Um Haaresbreite
Réussir un frôlement extrême§Pull off an extreme skim§Lograr un roce extremo§Einen extremen Streifflug schaffen
Nerfs d’acier§Nerves of steel§Nervios de acero§Nerven aus Stahl
Réussir {} frôlements extrêmes§Pull off {1} extreme skims§Lograr {1} roces extremos§{1} extreme Streifflüge schaffen
Coup de soleil§Sunburn§Quemadura solar§Sonnenbrand
Slalom de cailloux§Pebble slalom§Eslalon de piedras§Steinslalom
Frôler {} ceintures d’astéroïdes§Skim {1} asteroid belts§Rozar {1} cinturones de asteroides§{1} Asteroidengürtel streifen
Danse avec les astres§Dancing with the stars§Danza con los astros§Tanz mit den Gestirnen
Réussir {} frôlements dans une seule partie§Pull off {1} skims in a single game§Lograr {1} roces en una sola partida§{1} Streifflüge in einem einzigen Spiel schaffen
Flamme bleue§Blue flame§Llama azul§Blaue Flamme
Lancer une propulsion Gamma§Trigger a Gamma propulsion§Activar una propulsión Gamma§Einen Gamma-Antrieb zünden
Moteur stellaire§Stellar engine§Motor estelar§Sternenmotor
Voler {} minutes sous propulsion Gamma§Fly {1} minutes under Gamma propulsion§Volar {1} minutos con propulsión Gamma§{1} Minuten mit Gamma-Antrieb fliegen
Carapace§Shell§Caparazón§Panzer
Former un bouclier§Form a shield§Formar un escudo§Einen Schild bilden
Triple rempart§Triple rampart§Triple muralla§Dreifaches Bollwerk
Porter trois boucliers à la fois§Carry three shields at once§Llevar tres escudos a la vez§Drei Schilde gleichzeitig tragen
Colère rouge§Red rage§Ira roja§Roter Zorn
Déclencher la surpuissance§Trigger overpower§Activar la superpotencia§Überpower auslösen
Furie écarlate§Scarlet fury§Furia escarlata§Scharlachrote Wut
Déclencher {} surpuissances§Trigger overpower {1} times§Activar {1} superpotencias§{1}-mal Überpower auslösen
Rien ne se perd§Nothing is wasted§Nada se pierde§Nichts geht verloren
Refaire {} fois le plein par recyclage§Refill {1} times by recycling§Rellenar {1} veces por reciclaje§{1}-mal durch Recycling volltanken
Casse-planète§Planet cracker§Rompeplanetas§Planetenknacker
Couper un astre en deux§Cut a body in two§Partir un astro en dos§Einen Himmelskörper zerteilen
Ouvreur de mondes§World opener§Abridor de mundos§Weltenöffner
Détruire {} astres§Destroy {1} bodies§Destruir {1} astros§{1} Himmelskörper zerstören
Faucheur de mondes§World reaper§Segador de mundos§Weltenschnitter
Briseur d’étoile§Star breaker§Rompeestrellas§Sternenbrecher
Faire éclater une étoile§Blow up a star§Hacer estallar una estrella§Einen Stern zerplatzen lassen
Tueur de soleils§Sun slayer§Asesino de soles§Sonnentöter
Faire éclater {} étoiles§Blow up {1} stars§Hacer estallar {1} estrellas§{1} Sterne zerplatzen lassen
À l’abordage§All aboard§¡Al abordaje!§Klar zum Entern
Traverser un croiseur de part en part§Go right through a cruiser§Atravesar un crucero de lado a lado§Einen Kreuzer komplett durchfliegen
Fléau de la flotte§Scourge of the fleet§Azote de la flota§Geißel der Flotte
Traverser {} croiseurs§Go through {1} cruisers§Atravesar {1} cruceros§{1} Kreuzer durchfliegen
À travers le feu§Through the fire§A través del fuego§Durchs Feuer
Traverser la zone d’aspiration d’une étoile à plus de {} m/s§Cross a star’s pull zone at over {1} m/s§Cruzar la zona de aspiración de una estrella a más de {1} m/s§Die Sogzone eines Sterns mit über {1} m/s durchqueren
Évadé des ténèbres§Escaped from darkness§Fugado de las tinieblas§Der Finsternis entkommen
S’arracher à un trou noir§Break free from a black hole§Escapar de un agujero negro§Sich von einem Schwarzen Loch losreißen
L’appel du gouffre§Call of the abyss§La llamada del abismo§Der Ruf des Abgrunds
S’arracher à {} trous noirs§Break free from {1} black holes§Escapar de {1} agujeros negros§Sich von {1} Schwarzen Löchern losreißen
Quatrième dimension§Fourth dimension§Cuarta dimensión§Vierte Dimension
Remplir la jauge 4D§Fill the 4D gauge§Llenar el indicador 4D§Die 4D-Anzeige füllen
Revenant§Revenant§Resucitado§Wiedergänger
Mourir, et remonter le temps§Die, and go back in time§Morir y retroceder en el tiempo§Sterben und die Zeit zurückdrehen
Maître du temps§Master of time§Amo del tiempo§Herr der Zeit
Remonter le temps {} fois§Go back in time {1} times§Retroceder en el tiempo {1} veces§Die Zeit {1}-mal zurückdrehen
Toujours plus haut§Ever higher§Siempre más alto§Immer höher
Jouer {} parties§Play {1} games§Jugar {1} partidas§{1} Spiele spielen
Infatigable§Tireless§Incansable§Unermüdlich
Au long cours§Long haul§De largo recorrido§Auf großer Fahrt
Parcourir {} km en tout§Travel {1} km in total§Recorrer {1} km en total§Insgesamt {1} km zurücklegen
Hangar bien rempli§Well-stocked hangar§Hangar bien surtido§Voller Hangar
Voler avec {} vaisseaux différents§Fly {1} different ships§Volar con {1} naves distintas§Mit {1} verschiedenen Schiffen fliegen
Gant relevé§Gauntlet picked up§Guante recogido§Fehdehandschuh aufgehoben
Gagner un défi§Win a challenge§Ganar un desafío§Eine Herausforderung gewinnen
Chasseur de fantômes§Ghost hunter§Cazafantasmas§Geisterjäger
Gagner {} défis§Win {1} challenges§Ganar {1} desafíos§{1} Herausforderungen gewinnen
Infini§Infinity§Infinito§Unendlich
Rêveur d’étoiles§Star dreamer§Soñador de estrellas§Sternenträumer
Cosmonaute§Cosmonaut§Cosmonauta§Kosmonaut
Éclaireur§Scout§Explorador§Späher
Explorateur§Explorer§Aventurero§Entdecker
Navigateur stellaire§Star navigator§Navegante estelar§Sternennavigator
Commandant§Commander§Comandante§Kommandant
Voyageur des confins§Voyager of the frontier§Viajero de los confines§Reisender der Grenzen
Maître de l’infini§Master of infinity§Amo del infinito§Herr der Unendlichkeit
Le ciel t’attend§The sky awaits you§El cielo te espera§Der Himmel wartet auf dich
Lance ta première partie : tout ce que tu fais là-haut sera compté ici.§Start your first game: everything you do up there will be counted here.§Empieza tu primera partida: todo lo que hagas allá arriba se contará aquí.§Starte dein erstes Spiel: Alles, was du da oben tust, wird hier gezählt.
Lance ta première partie : tout ce que tu fais là-haut sera compté ici. Ton record de {} m est toujours là.§Start your first game: everything you do up there will be counted here. Your record of {1} m is still there.§Empieza tu primera partida: todo lo que hagas allá arriba se contará aquí. Tu récord de {1} m sigue ahí.§Starte dein erstes Spiel: Alles, was du da oben tust, wird hier gezählt. Dein Rekord von {1} m ist noch da.
zone la plus haute§highest zone§zona más alta§höchste Zone
en moyenne§on average§de media§im Schnitt
de vol§of flight§de vuelo§Flugzeit
Profil de vol§Flight profile§Perfil de vuelo§Flugprofil
Sang-froid§Composure§Sangre fría§Kaltblütigkeit
Vitesse§Speed§Velocidad§Tempo
Score§Score§Puntuación§Punkte
Plus long vol§Longest flight§Vuelo más largo§Längster Flug
Plus gros bonus de frôlement§Biggest skim bonus§Mayor bono de roce§Größter Streifbonus
Frôlements en une partie§Skims in one game§Roces en una partida§Streifflüge in einem Spiel
Astres détruits en une partie§Bodies destroyed in one game§Astros destruidos en una partida§Zerstörte Himmelskörper in einem Spiel
Dernières parties§Latest games§Últimas partidas§Letzte Spiele
les {} dernières§last {1}§las {1} últimas§die letzten {1}
Hauteur atteinte ; dessous, la zone. La plus récente à la fin§Height reached; below, the zone. Most recent last§Altura alcanzada; debajo, la zona. La más reciente al final§Erreichte Höhe; darunter die Zone. Die neueste am Ende
Parties quittées en vol§Games quit in flight§Partidas abandonadas en vuelo§Im Flug abgebrochene Spiele
Zone {} et +§Zone {1}+§Zona {1} y +§Zone {1}+
Où s’arrêtent tes vols§Where your flights end§Dónde acaban tus vuelos§Wo deine Flüge enden
{#} zone franchie§{1} zone cleared§{1} zona superada§{1} Zone geschafft
{#} zones franchies§{1} zones cleared§{1} zonas superadas§{1} Zonen geschafft
Ce qui t’a arrêté§What stopped you§Lo que te detuvo§Was dich gestoppt hat
{} par partie§{1} per game§{1} por partida§{1} pro Spiel
Frôlements extrêmes§Extreme skims§Roces extremos§Extreme Streifflüge
Ceintures frôlées§Belts skimmed§Cinturones rozados§Gestreifte Gürtel
Points gagnés en frôlant§Points earned by skimming§Puntos ganados rozando§Punkte durch Streifflüge
Frondes§Slingshots§Hondas§Schleudern
Vitesse moyenne§Average speed§Velocidad media§Durchschnittstempo
Temps passé à ×10§Time spent at ×10§Tiempo a ×10§Zeit bei ×10
Propulsions Gamma§Gamma propulsions§Propulsiones Gamma§Gamma-Antriebe
Temps sous propulsion§Time under propulsion§Tiempo con propulsión§Zeit mit Antrieb
Boucliers formés§Shields formed§Escudos formados§Gebildete Schilde
Surpuissances§Overpowers§Superpotencias§Überpower
Pleins par recyclage§Refills by recycling§Llenados por reciclaje§Füllungen durch Recycling
{} en tout§{1} in total§{1} en total§{1} insgesamt
Planètes§Planets§Planetas§Planeten
Étoiles§Stars§Estrellas§Sterne
Croiseurs§Cruisers§Cruceros§Kreuzer
Ceintures ouvertes au bouclier§Belts opened with the shield§Cinturones abiertos con el escudo§Mit Schild geöffnete Gürtel
Étoiles traversées à toute vitesse§Stars crossed at full speed§Estrellas cruzadas a toda velocidad§In vollem Tempo durchquerte Sterne
Trous noirs dont tu t’es arraché§Black holes you broke free from§Agujeros negros de los que escapaste§Schwarze Löcher, von denen du dich losgerissen hast
Jauges 4D remplies§4D gauges filled§Indicadores 4D llenados§Gefüllte 4D-Anzeigen
Retours dans le temps§Trips back in time§Retrocesos en el tiempo§Zeitreisen zurück
Record {} · {} en moyenne§Record {1} · {2} on average§Récord {1} · {2} de media§Rekord {1} · {2} im Schnitt
Voir les {} vaisseaux§View the {1} ships§Ver las {1} naves§Alle {1} Schiffe ansehen
Hangar§Hangar§Hangar§Hangar
Défis gagnés§Challenges won§Desafíos ganados§Gewonnene Herausforderungen
zone max§max zone§zona máx.§max. Zone
trophées§trophies§trofeos§Trophäen
trophée§trophy§trofeo§Trophäe
Ta première bataille t’attend§Your first battle awaits§Tu primera batalla te espera§Deine erste Schlacht wartet
Ton premier vol t’attend§Your first flight awaits§Tu primer vuelo te espera§Dein erster Flug wartet
Terre§Earth§Tierra§Erde
Lune§Moon§Luna§Mond
Perso§Custom§Propio§Eigener
Personnalisée§Custom§Personalizado§Eigener
Étoile§Star§Estrella§Stern
Rocheuse§Rocky§Rocoso§Gesteinsplanet
Gazeuse§Gaseous§Gaseoso§Gasplanet
Océan§Ocean§Océano§Ozean
Glace§Ice§Hielo§Eis
Annuler§Cancel§Cancelar§Abbrechen
Sans nom§Unnamed§Sin nombre§Ohne Namen
{#} objectifs au plus par niveau§{1} objectives at most per level§{1} objetivos como máximo por nivel§höchstens {1} Ziele pro Level
{#} astres au plus par niveau§{1} bodies at most per level§{1} astros como máximo por nivel§höchstens {1} Himmelskörper pro Level
{#} ceintures au plus par niveau§{1} belts at most per level§{1} cinturones como máximo por nivel§höchstens {1} Gürtel pro Level
{#} {} au plus par niveau§{1} {2} at most per level§{1} {2} como máximo por nivel§höchstens {1} {2} pro Level
Mémoire pleine : le niveau n’est plus enregistré. Supprime d’anciennes créations.§Storage full: the level is no longer saved. Delete some old creations.§Memoria llena: el nivel ya no se guarda. Borra creaciones antiguas.§Speicher voll: Das Level wird nicht mehr gespeichert. Lösche alte Kreationen.
Annulé§Undone§Deshecho§Rückgängig gemacht
Rétabli§Redone§Rehecho§Wiederhergestellt
{#} objectifs retirés : ils n’avaient plus de cible§{1} objectives removed: they had no target left§{1} objetivos retirados: ya no tenían blanco§{1} Ziele entfernt: Sie hatten kein Zielobjekt mehr
Objectif retiré : il n’avait plus de cible§Objective removed: it had no target left§Objetivo retirado: ya no tenía blanco§Ziel entfernt: Es hatte kein Zielobjekt mehr
✓ Stable§✓ Stable§✓ Estable§✓ Stabil
⚠ Instable§⚠ Unstable§⚠ Inestable§⚠ Instabil
Stable : sans le vaisseau, rien ne se défait tout seul.§Stable: without the ship, nothing falls apart on its own.§Estable: sin la nave, nada se deshace solo.§Stabil: Ohne das Schiff fällt nichts von selbst auseinander.
Instable : {} (vers {} s).§Unstable: {1} (around {2} s).§Inestable: {1} (hacia {2} s).§Instabil: {1} (bei etwa {2} s).
Rétablir§Redo§Rehacer§Wiederholen
▶ Tester§▶ Test§▶ Probar§▶ Testen
Cadrer§Fit§Encuadrar§Einpassen
Ajouter§Add§Añadir§Hinzufügen
Astre§Body§Astro§Körper
Ceinture§Belt§Cinturón§Gürtel
Astres§Bodies§Astros§Körper
Objectifs§Goals§Objetivos§Ziele
Objectif§Goal§Objetivo§Ziel
Niveau§Level§Nivel§Level
Moins§Less§Menos§Weniger
Plus§More§Más§Mehr
Aspect§Look§Aspecto§Aussehen
Détails§Details§Detalles§Details
Taille§Size§Tamaño§Größe
Mouvement§Motion§Movimiento§Bewegung
Anneaux§Rings§Anillos§Ringe
Ceintures§Belts§Cinturones§Gürtel
Matière§Matter§Materia§Materie
Arrivée§Arrival§Llegada§Ankunft
Général§General§General§Allgemein
Histoire§Story§Historia§Geschichte
Ciel§Sky§Cielo§Himmel
Événements§Events§Eventos§Ereignisse
Gaz, chrono§Gas, time§Gas, crono§Gas, Zeit
Radio§Radio§Radio§Funk
Départ§Start§Salida§Start
départ§start§salida§Start
Tous les astres§All bodies§Todos los astros§Alle Körper
Précédent§Previous§Anterior§Zurück
La fusée de départ : fais-la glisser autour de sa planète, ou sur une autre planète fixe.§The starting rocket: drag it around its planet, or onto another fixed planet.§El cohete de salida: arrástralo alrededor de su planeta, o a otro planeta fijo.§Die Startrakete: Zieh sie um ihren Planeten oder auf einen anderen festen Planeten.
Planète§Planet§Planeta§Planet
Toucher : choisir · Glisser : déplacer · Appui long : menu (ou « ajouter ici » dans le vide) · Deux doigts : zoom · Double appui : tout voir.§Tap: select · Drag: move · Long press: menu (or “add here” in empty space) · Two fingers: zoom · Double tap: see all.§Tocar: elegir · Arrastrar: mover · Pulsación larga: menú (o «añadir aquí» en el vacío) · Dos dedos: zoom · Doble toque: ver todo.§Tippen: auswählen · Ziehen: bewegen · Lang drücken: Menü (oder „hier hinzufügen“ im Leeren) · Zwei Finger: Zoom · Doppeltippen: alles zeigen.
en orbite de {}§orbiting {1}§en órbita de {1}§im Orbit von {1:d}
Il faut garder au moins une planète fixe pour le départ.§At least one fixed planet is needed for the start.§Hay que conservar al menos un planeta fijo para la salida.§Für den Start muss mindestens ein fester Planet bleiben.
Nom§Name§Nombre§Name
Type§Type§Tipo§Typ
Intensité§Intensity§Intensidad§Intensität
De la géante rouge à la naine blanche. Plus une étoile est grosse et intense, plus ses ombres sont marquées.§From red giant to white dwarf. The bigger and brighter a star, the stronger its shadows.§De la gigante roja a la enana blanca. Cuanto más grande e intensa es una estrella, más marcadas son sus sombras.§Vom Roten Riesen bis zum Weißen Zwerg. Je größer und heller ein Stern, desto stärker seine Schatten.
Teinte§Tint§Tono§Farbton
couleurs d’origine§original colours§colores originales§Originalfarben
Nuance§Shade§Matiz§Nuance
Axe§Axis§Eje§Achse
Apparence§Appearance§Apariencia§Erscheinung
Taille et gravité§Size and gravity§Tamaño y gravedad§Größe und Schwerkraft
Astuce : la poignée ↔ sur la carte change aussi la taille.§Tip: the ↔ handle on the map also changes the size.§Truco: el tirador ↔ del mapa también cambia el tamaño.§Tipp: Der Griff ↔ auf der Karte ändert auch die Größe.
En orbite§Orbiting§En órbita§Im Orbit
tourne autour d’un autre astre§orbits another body§gira alrededor de otro astro§kreist um einen anderen Körper
Planète de départ : elle reste fixe.§Starting planet: it stays fixed.§Planeta de salida: se queda fijo.§Startplanet: Er bleibt fest.
Autour de§Around§Alrededor de§Um
Distance§Distance§Distancia§Abstand
Sens§Direction§Sentido§Richtung
↻ Horaire§↻ Clockwise§↻ Horario§↻ Im Uhrzeigersinn
↺ Inverse§↺ Reverse§↺ Inverso§↺ Dagegen
Un tour en {} s. Fais glisser l’astre pour changer sa place sur l’orbite.§One lap in {1} s. Drag the body to change its place on the orbit.§Una vuelta en {1} s. Arrastra el astro para cambiar su lugar en la órbita.§Eine Runde in {1} s. Zieh den Körper, um seinen Platz im Orbit zu ändern.
Rotation§Rotation§Rotación§Rotation
Sur son axe§On its axis§Sobre su eje§Um die Achse
En roue§Like a wheel§Como una rueda§Wie ein Rad
aucune§none§ninguna§keine
aucun§none§ninguno§keiner
Aucune§None§Ninguna§Keine
Aucun§None§Ninguno§Keiner
orbite {} m§orbit {1} m§órbita {1} m§Orbit {1} m
{#} × rayon§{1} × radius§{1} × radio§{1} × Radius
{} tr/min {}§{1} rpm {2}§{1} rpm {2}§{1} U/min {2}
Zones de l’étoile§Star zones§Zonas de la estrella§Zonen des Sterns
Décompose§Decays§Descompone§Zersetzt
Aspire§Pulls in§Aspira§Saugt an
Décor§Decor§Decorado§Dekor
Décompose : la surface des astres s’effrite. Aspire : plus près, ils s’y défont. Décor : des grains arrachés, sans effet.§Decays: the surface of bodies crumbles. Pulls in: closer, they fall apart. Decor: torn-off grains, no effect.§Descompone: la superficie de los astros se desmorona. Aspira: más cerca, se deshacen. Decorado: granos arrancados, sin efecto.§Zersetzt: Die Oberfläche der Körper bröckelt. Saugt an: Näher dran zerfallen sie. Dekor: abgerissene Körner, ohne Wirkung.
le vaisseau les traverse et les brise§the ship goes through them and breaks them§la nave los atraviesa y los rompe§das Schiff fliegt hindurch und zerbricht sie
Forme§Shape§Forma§Form
Inclinaison§Tilt§Inclinación§Neigung
Aplatissement§Flattening§Achatamiento§Abflachung
Ceintures d’astéroïdes§Asteroid belts§Cinturones de asteroides§Asteroidengürtel
Ceinture {}§Belt {1}§Cinturón {1}§Gürtel {1}
{} m · {} m d’épaisseur ›§{1} m · {2} m thick ›§{1} m · {2} m de grosor ›§{1} m · {2} m dick ›
+ Ajouter une ceinture§+ Add a belt§+ Añadir un cinturón§+ Gürtel hinzufügen
Infranchissables : le vaisseau s’y écrase. Elles suivent leur astre, même en orbite.§Impassable: the ship crashes into them. They follow their body, even in orbit.§Infranqueables: la nave se estrella contra ellos. Siguen a su astro, incluso en órbita.§Unpassierbar: Das Schiff zerschellt daran. Sie folgen ihrem Körper, auch im Orbit.
Matière et impacts§Matter and impacts§Materia e impactos§Materie und Einschläge
Détachable§Detachable§Desprendible§Lösbar
détachable§detachable§desprendible§lösbar
les chocs le poussent et l’arrachent en éclats§impacts push it and tear off shards§los choques lo empujan y lo hacen añicos§Stöße schieben ihn und reißen Splitter ab
Structure§Structure§Estructura§Struktur
Selon le type§By type§Según el tipo§Nach Typ
selon le type§by type§según el tipo§nach Typ
Rocheuse (sans magma)§Rocky (no magma)§Rocosa (sin magma)§Felsig (ohne Magma)
Magmatique§Magmatic§Magmática§Magmatisch
Noyau§Core§Núcleo§Kern
Croûte§Crust§Corteza§Kruste
Magma§Magma§Magma§Magma
fluidité × {}§fluidity × {1}§fluidez × {1}§Fluidität × {1}
⧉ Dupliquer§⧉ Duplicate§⧉ Duplicar§⧉ Duplizieren
Supprimer§Delete§Eliminar§Löschen
Banquise§Ice pack§Banquisa§Packeis
Balafre§Gash§Tajo§Schramme
Braises§Embers§Brasas§Gluten
Calottes polaires§Polar caps§Casquetes polares§Polkappen
Cicatrice§Scar§Cicatriz§Narbe
Cratères§Craters§Cráteres§Krater
Cratère§Crater§Cráter§Krater
Cyclone§Cyclone§Ciclón§Zyklon
Lumières de villes§City lights§Luces de ciudades§Stadtlichter
Mers§Seas§Mares§Meere
Nuages§Clouds§Nubes§Wolken
Grande tache§Great spot§Gran mancha§Großer Fleck
Taches§Spots§Manchas§Flecken
Habillage§Skin§Cubierta§Hülle
Autres couleurs§Other colours§Otros colores§Andere Farben
Palette§Palette§Paleta§Palette
Atmosphère§Atmosphere§Atmósfera§Atmosphäre
couleur choisie§chosen colour§color elegido§gewählte Farbe
＋ Marque (cratères, nuages, lumières…)§＋ Mark (craters, clouds, lights…)§＋ Marca (cráteres, nubes, luces…)§＋ Merkmal (Krater, Wolken, Lichter…)
Les mondes de l’histoire : un habillage (dunes, cité-monde, cristal…) peint avec 4 couleurs, une atmosphère et jusqu’à 6 marques.§The worlds of the story: a skin (dunes, city world, crystal…) painted in 4 colours, an atmosphere and up to 6 marks.§Los mundos de la historia: una cubierta (dunas, ciudad mundo, cristal…) pintada con 4 colores, una atmósfera y hasta 6 marcas.§Die Welten der Geschichte: eine Hülle (Dünen, Weltstadt, Kristall…) in 4 Farben, eine Atmosphäre und bis zu 6 Merkmale.
Habillage et détails§Skin and details§Cubierta y detalles§Hülle und Details
une étoile brûle au contact§a star burns on contact§una estrella quema al contacto§ein Stern verbrennt bei Berührung
Gravité de surface : {} m/s²§Surface gravity: {1} m/s²§Gravedad en superficie: {1} m/s²§Oberflächenschwerkraft: {1} m/s²
Gravité de surface : {} m/s² · une étoile brûle au contact§Surface gravity: {1} m/s² · a star burns on contact§Gravedad en superficie: {1} m/s² · una estrella quema al contacto§Oberflächenschwerkraft: {1} m/s² · ein Stern verbrennt bei Berührung
Ceinture d’astéroïdes§Asteroid belt§Cinturón de asteroides§Asteroidengürtel
autour de {}§around {1}§alrededor de {1}§um {1:a}
Rayon§Radius§Radio§Radius
Épaisseur§Thickness§Grosor§Dicke
Ovale§Oval§Óvalo§Oval
Couleurs§Colours§Colores§Farben
roche grise§grey rock§roca gris§grauer Fels
rond§round§redondo§rund
unies§plain§lisos§einfarbig
Densité§Density§Densidad§Dichte
Rochers§Rocks§Rocas§Felsen
Sur la carte : poignée ↔ pour le rayon, poignée ↕ pour l’épaisseur.§On the map: ↔ handle for the radius, ↕ handle for the thickness.§En el mapa: tirador ↔ para el radio, tirador ↕ para el grosor.§Auf der Karte: Griff ↔ für den Radius, Griff ↕ für die Dicke.
arrive après l’objectif {}§arrives after objective {1}§llega tras el objetivo {1}§kommt nach Ziel {1}
arrive à {} s§arrives at {1} s§llega a los {1} s§kommt bei {1} s
déjà là§already there§ya está ahí§schon da
{#} croiseurs au plus par niveau§{1} cruisers at most per level§{1} cruceros como máximo por nivel§höchstens {1} Kreuzer pro Level
Croiseur ajouté§Cruiser added§Crucero añadido§Kreuzer hinzugefügt
Croiseur supprimé, avec son objectif§Cruiser deleted, with its objective§Crucero eliminado, con su objetivo§Kreuzer samt Ziel gelöscht
Croiseur supprimé§Cruiser deleted§Crucero eliminado§Kreuzer gelöscht
↶ pour annuler§↶ to undo§↶ para deshacer§↶ zum Rückgängigmachen
Régler§Adjust§Ajustar§Einstellen
Couper le laser§Turn the laser off§Apagar el láser§Laser ausschalten
Armer le laser§Arm the laser§Armar el láser§Laser scharf machen
Objectif : le détruire§Objective: destroy it§Objetivo: destruirlo§Ziel: zerstören
Objectif ajouté§Objective added§Objetivo añadido§Ziel hinzugefügt
Dupliquer§Duplicate§Duplicar§Duplizieren
croiseur {#}§cruiser {1}§crucero {1}§Kreuzer {1}
Croiseur {#}§Cruiser {1}§Crucero {1}§Kreuzer {1}
croiseur {#} ({})§cruiser {1} ({2})§crucero {1} ({2})§Kreuzer {1} ({2})
Croiseur {#} ({})§Cruiser {1} ({2})§Crucero {1} ({2})§Kreuzer {1} ({2})
ex. : le Veilleur§e.g. the Watcher§p. ej.: el Vigilante§z. B. der Wächter
Modèle§Model§Modelo§Modell
Longueur§Length§Longitud§Länge
Orientation§Heading§Orientación§Ausrichtung
immobile§still§inmóvil§unbewegt
Sans gravité§No gravity§Sin gravedad§Ohne Schwerkraft
ni lui ni ses morceaux ne sont attirés par les astres, les étoiles et les trous noirs§neither it nor its pieces are attracted by bodies, stars or black holes§ni él ni sus trozos son atraídos por los astros, las estrellas y los agujeros negros§weder er noch seine Teile werden von Körpern, Sternen oder Schwarzen Löchern angezogen
Sur la carte : glisse-le pour le déplacer, poignée ⟳ pour l’orienter. Le solveur ne voit pas les croiseurs : essaie le niveau toi-même.§On the map: drag it to move it, ⟳ handle to turn it. The solver does not see cruisers: try the level yourself.§En el mapa: arrástralo para moverlo, tirador ⟳ para orientarlo. El solucionador no ve los cruceros: prueba el nivel tú mismo.§Auf der Karte: Ziehen zum Bewegen, Griff ⟳ zum Drehen. Der Löser sieht keine Kreuzer: Teste das Level selbst.
Tir laser§Laser fire§Disparo láser§Laserfeuer
toutes les {} s§every {1} s§cada {1} s§alle {1} s
jamais§never§nunca§nie
Visée§Aiming§Puntería§Ziellinie
ligne en pointillé juste avant chaque tir§dotted line just before each shot§línea de puntos justo antes de cada disparo§gepunktete Linie kurz vor jedem Schuss
Premier tir§First shot§Primer disparo§Erster Schuss
Cadence§Rate§Cadencia§Takt
Après l’objectif {}§After objective {1}§Tras el objetivo {1}§Nach Ziel {1}
Vitesse lumière§Light speed§Velocidad luz§Lichtgeschwindigkeit
Arrive§Arrives§Llega§Kommt
Selon le temps§By time§Según el tiempo§Nach Zeit
Délai§Delay§Retardo§Verzögerung
{} s après§{1} s later§{1} s después§{1} s später
aussitôt§at once§al instante§sofort
Repart§Leaves§Se va§Geht
Au bout de§After§Al cabo de§Nach
{} s après son arrivée§{1} s after arriving§{1} s tras su llegada§{1} s nach Ankunft
Revient§Returns§Vuelve§Kommt zurück
{} s plus tard§{1} s later§{1} s más tarde§{1} s später
Préavis d’arrivée§Arrival warning§Aviso de llegada§Ankunftswarnung
son emplacement d’arrivée clignote 3,5 s avant§its arrival spot flashes 3.5 s before§su lugar de llegada parpadea 3,5 s antes§die Ankunftsstelle blinkt 3,5 s vorher
Il arrive quand l’objectif choisi est atteint (et le délai écoulé). Il revient toujours à sa place de départ, dans l’état où il était.§It arrives when the chosen objective is reached (and the delay is over). It always returns to its starting place, in the state it was in.§Llega cuando se alcanza el objetivo elegido (y pasa el retardo). Siempre vuelve a su lugar de salida, en el estado en que estaba.§Er kommt, wenn das gewählte Ziel erreicht ist (und die Verzögerung um ist). Er kehrt immer an seinen Startplatz zurück, im selben Zustand.
Temps comptés à partir du décollage. Il revient toujours à sa place de départ, dans l’état où il était.§Times counted from take-off. It always returns to its starting place, in the state it was in.§Tiempos contados desde el despegue. Siempre vuelve a su lugar de salida, en el estado en que estaba.§Zeiten ab dem Start gezählt. Er kehrt immer an seinen Startplatz zurück, im selben Zustand.
⇢ obj. {}§⇢ obj. {1}§⇢ obj. {1}§⇢ Ziel {1}
⇠ obj. {}§⇠ obj. {1}§⇠ obj. {1}§⇠ Ziel {1}
Étoile ajoutée§Star added§Estrella añadida§Stern hinzugefügt
Planète ajoutée§Planet added§Planeta añadido§Planet hinzugefügt
Lune ajoutée§Moon added§Luna añadida§Mond hinzugefügt
Astre dupliqué§Body duplicated§Astro duplicado§Körper dupliziert
Astre supprimé§Body deleted§Astro eliminado§Körper gelöscht
Astre supprimé, avec {}§Body deleted, with {1}§Astro eliminado, con {1}§Körper gelöscht, mit {1}
{#} astre en orbite§{1} orbiting body§{1} astro en órbita§{1} Körper im Orbit
{#} astres en orbite§{1} orbiting bodies§{1} astros en órbita§{1} Körper im Orbit
{} et {#} objectif§{1} and {2} objective§{1} y {2} objetivo§{1} und {2} Ziel
{} et {#} objectifs§{1} and {2} objectives§{1} y {2} objetivos§{1} und {2} Ziele
{#} objectif§{1} objective§{1} objetivo§{1} Ziel
{#} objectifs§{1} objectives§{1} objetivos§{1} Ziele
Ajouter une lune§Add a moon§Añadir una luna§Mond hinzufügen
Ajouter une ceinture§Add a belt§Añadir un cinturón§Gürtel hinzufügen
Retirer les anneaux§Remove the rings§Quitar los anillos§Ringe entfernen
Ajouter des anneaux§Add rings§Añadir anillos§Ringe hinzufügen
Rendre fixe§Make fixed§Hacer fijo§Fest machen
Rendre détachable§Make detachable§Hacer desprendible§Lösbar machen
Partir d’ici§Start from here§Salir de aquí§Hier starten
Objectif : s’y poser§Objective: land on it§Objetivo: posarse en él§Ziel: darauf landen
Objectif : en faire le tour§Objective: circle it§Objetivo: darle la vuelta§Ziel: umrunden
Objectif : le percuter§Objective: hit it§Objetivo: chocar con él§Ziel: rammen
Objectif : la nourrir§Objective: feed it§Objetivo: alimentarla§Ziel: füttern
Objectif : le frôler§Objective: skim it§Objetivo: rozarlo§Ziel: streifen
Ajouter ici§Add here§Añadir aquí§Hier hinzufügen
Lune autour de {}§Moon around {1}§Luna alrededor de {1}§Mond um {1:a}
Zone d’objectif§Objective zone§Zona objetivo§Zielzone
Se poser sur§Land on§Posarse en§Landen auf
Tour de§Lap around§Vuelta a§Runde um
Détruire§Destroy§Destruir§Zerstören
Rester en vol§Stay in flight§Permanecer en vuelo§In der Luft bleiben
Atteindre§Reach§Alcanzar§Erreichen
Frôler§Skim§Rozar§Streifen
Zone§Zone§Zona§Zone
Se poser§Land§Posarse§Landen
Tour§Lap§Vuelta§Runde
En vol§In flight§En vuelo§Im Flug
À réussir dans l’ordre.§To be completed in order.§Hay que lograrlos en orden.§Der Reihe nach zu schaffen.
Touche une icône ci-dessus pour ajouter un objectif (ou appui long sur un astre de la carte).§Tap an icon above to add an objective (or long-press a body on the map).§Toca un icono de arriba para añadir un objetivo (o mantén pulsado un astro del mapa).§Tippe oben auf ein Symbol, um ein Ziel hinzuzufügen (oder drück lange auf einen Körper der Karte).
les {#} croiseurs§the {1} cruisers§los {1} cruceros§die {1} Kreuzer
{#} croiseurs§{1} cruisers§{1} cruceros§{1} Kreuzer
un croiseur§a cruiser§un crucero§einen Kreuzer
Aucun objectif : ajoutes-en au moins un.§No objective: add at least one.§Ningún objetivo: añade al menos uno.§Kein Ziel: Füge mindestens eins hinzu.
Pour l’objectif « Croiseur », pose d’abord un croiseur (onglet Astres).§For the “Cruiser” objective, first place a cruiser (Bodies tab).§Para el objetivo «Crucero», coloca primero un crucero (pestaña Astros).§Für das Ziel „Kreuzer“ platziere zuerst einen Kreuzer (Reiter Körper).
📻 Sous chaque objectif, dans l’ordre : les messages radio « pendant » (dès qu’il commence), puis ceux « une fois réussi » (après le dernier : à la victoire) et les croiseurs qui arrivent ou repartent. Un message vide n’est pas diffusé.§📻 Under each objective, in order: the “during” radio messages (as soon as it starts), then the “once completed” ones (after the last one: on victory) and the cruisers that arrive or leave. An empty message is not broadcast.§📻 Bajo cada objetivo, en orden: los mensajes de radio «durante» (en cuanto empieza), luego los de «una vez logrado» (tras el último: en la victoria) y los cruceros que llegan o se van. Un mensaje vacío no se emite.§📻 Unter jedem Ziel, der Reihe nach: die Funksprüche „währenddessen“ (sobald es beginnt), dann die „nach Erfolg“ (nach dem letzten: beim Sieg) und die Kreuzer, die kommen oder gehen. Eine leere Nachricht wird nicht gesendet.
(vide : pas diffusé)§(empty: not broadcast)§(vacío: no se emite)§(leer: wird nicht gesendet)
Pendant l’objectif {}§During objective {1}§Durante el objetivo {1}§Während Ziel {1}
Objectif {} réussi§Objective {1} completed§Objetivo {1} logrado§Ziel {1} geschafft
Objectif {} réussi (victoire)§Objective {1} completed (victory)§Objetivo {1} logrado (victoria)§Ziel {1} geschafft (Sieg)
Message§Message§Mensaje§Nachricht
Qui parle§Who speaks§Quién habla§Wer spricht
✓ Réussi : victoire§✓ Completed: victory§✓ Logrado: victoria§✓ Geschafft: Sieg
✓ Objectif {} réussi§✓ Objective {1} completed§✓ Objetivo {1} logrado§✓ Ziel {1} geschafft
＋ 📻 Message radio§＋ 📻 Radio message§＋ 📻 Mensaje de radio§＋ 📻 Funkspruch
Espace noir§Black space§Espacio negro§Schwarzer Raum
Au hasard§Random§Al azar§Zufällig
Glisse la fusée sur la carte pour choisir l’endroit exact du départ.§Drag the rocket on the map to choose the exact starting point.§Arrastra el cohete en el mapa para elegir el lugar exacto de salida.§Zieh die Rakete auf der Karte, um den genauen Startpunkt zu wählen.
Carte§Map§Mapa§Karte
Grand voyage × {} ({} m de haut)§Long journey × {1} ({2} m high)§Gran viaje × {1} ({2} m de alto)§Große Reise × {1} ({2} m hoch)
Normale ({} m de haut)§Normal ({1} m high)§Normal ({1} m de alto)§Normal ({1} m hoch)
carte d’ouverture§opening card§tarjeta de apertura§Eröffnungskarte
Secteur§Sector§Sector§Sektor
ex. Acte V · La Ruche§e.g. Act V · The Hive§p. ej. Acto V · La Colmena§z. B. Akt V · Der Bienenstock
Texte d’ouverture (affiché à l’entrée du niveau, avant le décollage)§Opening text (shown on entering the level, before take-off)§Texto de apertura (se muestra al entrar en el nivel, antes del despegue)§Eröffnungstext (wird beim Betreten des Levels vor dem Start gezeigt)
Le secteur et le nom du niveau s’affichent au-dessus du texte. Messages radio et message de victoire : onglet Objectifs.§The sector and level name appear above the text. Radio messages and victory message: Goals tab.§El sector y el nombre del nivel aparecen encima del texto. Mensajes de radio y de victoria: pestaña Objetivos.§Sektor und Levelname stehen über dem Text. Funksprüche und Siegesnachricht: Reiter Ziele.
Changement de ciel§Sky change§Cambio de cielo§Himmelswechsel
{} · objectif {}§{1} · objective {2}§{1} · objetivo {2}§{1} · Ziel {2}
Nouveau ciel§New sky§Nuevo cielo§Neuer Himmel
Quand§When§Cuándo§Wann
Au décollage§At take-off§Al despegar§Beim Start
Fondu§Fade§Fundido§Übergang
vitesse × {}§speed × {1}§velocidad × {1}§Tempo × {1}
Règles classiques§Classic rules§Reglas clásicas§Klassische Regeln
comme les niveaux 1 à 40 : sans jauge Gamma, astres en orbite sans collision§like levels 1 to 40: no Gamma gauge, orbiting bodies without collisions§como los niveles 1 a 40: sin indicador Gamma, astros en órbita sin colisión§wie Level 1 bis 40: ohne Gamma-Anzeige, kreisende Körper ohne Kollision
Tout rendre fixe§Make everything fixed§Hacer todo fijo§Alles fest machen
Tout rendre détachable§Make everything detachable§Hacer todo desprendible§Alles lösbar machen
Gaz et chrono§Gas and time§Gas y crono§Gas und Zeit
Marge gaz§Gas margin§Margen de gas§Gasreserve
Marge chrono§Time margin§Margen de crono§Zeitreserve
Calculés par « Vérifier » : gaz = gaz minimum × marge ; chrono = meilleur temps avec la moitié du gaz × marge.§Calculated by “Check”: gas = minimum gas × margin; time = best time with half the gas × margin.§Calculados por «Comprobar»: gas = gas mínimo × margen; crono = mejor tiempo con la mitad del gas × margen.§Berechnet durch „Prüfen“: Gas = Mindestgas × Reserve; Zeit = Bestzeit mit halbem Gas × Reserve.
Gaz à la main§Gas by hand§Gas a mano§Gas von Hand
Chrono (s)§Time (s)§Crono (s)§Zeit (s)
Gaz (s)§Gas (s)§Gas (s)§Gas (s)
Pour un niveau que le solveur ne sait pas résoudre : ces valeurs s’appliquent telles quelles (partage possible, sans solution).§For a level the solver cannot solve: these values apply as they are (sharing possible, without a solution).§Para un nivel que el solucionador no sabe resolver: estos valores se aplican tal cual (se puede compartir, sin solución).§Für ein Level, das der Löser nicht lösen kann: Diese Werte gelten unverändert (Teilen möglich, ohne Lösung).
🎲 Tirer au hasard§🎲 Randomise§🎲 Sortear§🎲 Auswürfeln
Plus…§More…§Más…§Mehr…
Le niveau§The level§El nivel§Das Level
🕳️ Trou noir§🕳️ Black hole§🕳️ Agujero negro§🕳️ Schwarzes Loch
☀️ Éveil§☀️ Awakening§☀️ Despertar§☀️ Erwachen
☄️ Décrochage§☄️ Breakaway§☄️ Desprendimiento§☄️ Ausbruch
Étoile 1§Star 1§Estrella 1§Stern 1
Étoile 2§Star 2§Estrella 2§Stern 2
Jusque-là, elles restent sagement côte à côte. Ensuite, si elles se touchent (ou leurs zones d’aspiration), elles dansent, fusionnent et s’effondrent en trou noir.§Until then, they stay quietly side by side. Then, if they touch (or their pull zones do), they dance, merge and collapse into a black hole.§Hasta entonces, permanecen tranquilas una junto a otra. Después, si se tocan (o sus zonas de aspiración), bailan, se fusionan y se derrumban en un agujero negro.§Bis dahin bleiben sie brav nebeneinander. Danach, wenn sie sich (oder ihre Sogzonen) berühren, tanzen sie, verschmelzen und stürzen zu einem Schwarzen Loch zusammen.
Grossit§Grows§Crece§Wächst
Fonce vers§Rushes towards§Se lanza hacia§Rast auf … zu
Élan§Momentum§Impulso§Schwung
{#} événements au plus§{1} events at most§{1} eventos como máximo§höchstens {1} Ereignisse
{#} astres au plus§{1} bodies at most§{1} astros como máximo§höchstens {1} Körper
Deux étoiles ajoutées : elles deviendront un trou noir§Two stars added: they will become a black hole§Dos estrellas añadidas: se convertirán en un agujero negro§Zwei Sterne hinzugefügt: Sie werden ein Schwarzes Loch
＋ ☄️ Décrochage§＋ ☄️ Breakaway§＋ ☄️ Desprendimiento§＋ ☄️ Ausbruch
＋ ☀️ Éveil§＋ ☀️ Awakening§＋ ☀️ Despertar§＋ ☀️ Erwachen
＋ 🕳️ Trou noir (deux étoiles qui s’effondrent)§＋ 🕳️ Black hole (two collapsing stars)§＋ 🕳️ Agujero negro (dos estrellas que se derrumban)§＋ 🕳️ Schwarzes Loch (zwei zusammenstürzende Sterne)
Décrochage : l’astre quitte son orbite et fonce vers un autre (collisions comprises). Éveil : l’étoile grossit d’un coup. Trou noir : deux étoiles collées attendent l’objectif choisi pour fusionner.§Breakaway: the body leaves its orbit and rushes at another (collisions included). Awakening: the star suddenly grows. Black hole: two stars side by side wait for the chosen objective to merge.§Desprendimiento: el astro deja su órbita y se lanza hacia otro (con colisiones). Despertar: la estrella crece de golpe. Agujero negro: dos estrellas pegadas esperan el objetivo elegido para fusionarse.§Ausbruch: Der Körper verlässt seinen Orbit und rast auf einen anderen zu (mit Kollisionen). Erwachen: Der Stern wächst schlagartig. Schwarzes Loch: Zwei Sterne nebeneinander warten auf das gewählte Ziel, um zu verschmelzen.
Recherche de solutions…§Searching for solutions…§Buscando soluciones…§Lösungen werden gesucht…
Arrêter§Stop§Detener§Stoppen
✓ Niveau faisable§✓ Level can be done§✓ Nivel posible§✓ Level schaffbar
✕ Pas de solution trouvée§✕ No solution found§✕ No se encontró solución§✕ Keine Lösung gefunden
✓ Réglé d’après ton vol§✓ Set from your flight§✓ Ajustado según tu vuelo§✓ Nach deinem Flug eingestellt
Réglé à la main (sans solution)§Set by hand (no solution)§Ajustado a mano (sin solución)§Von Hand eingestellt (ohne Lösung)
À vérifier§To be checked§Por comprobar§Zu prüfen
Gaz {} · chrono {} s · prêt à partager.§Gas {1} · time {2} s · ready to share.§Gas {1} · crono {2} s · listo para compartir.§Gas {1} · Zeit {2} s · bereit zum Teilen.
{}. Modifie le niveau, ou pilote-le toi-même : ton vol servira de solution.§{1}. Change the level, or fly it yourself: your flight will be the solution.§{1}. Modifica el nivel, o pilótalo tú mismo: tu vuelo servirá de solución.§{1}. Ändere das Level oder flieg es selbst: Dein Flug dient als Lösung.
Le solveur ne sait pas jouer « {} ». Pilote toi-même : ton vol réussi fixera le gaz et le chrono.§The solver cannot play “{1}”. Fly it yourself: your successful flight will set the gas and time.§El solucionador no sabe jugar «{1}». Pilota tú mismo: tu vuelo logrado fijará el gas y el crono.§Der Löser kann „{1}“ nicht spielen. Flieg selbst: Dein erfolgreicher Flug legt Gas und Zeit fest.
Le solveur cherche une solution, puis calcule le gaz, le chrono et la trajectoire conseillée (aide « ? »).§The solver looks for a solution, then calculates the gas, the time and the recommended path (“?” help).§El solucionador busca una solución y luego calcula el gas, el crono y la trayectoria recomendada (ayuda «?»).§Der Löser sucht eine Lösung und berechnet dann Gas, Zeit und empfohlene Bahn (Hilfe „?“).
La solution conseillée est ton vol.§The recommended solution is your flight.§La solución recomendada es tu vuelo.§Die empfohlene Lösung ist dein Flug.
Gaz minimum {} · meilleur temps (moitié du gaz) {} s§Minimum gas {1} · best time (half the gas) {2} s§Gas mínimo {1} · mejor tiempo (mitad del gas) {2} s§Mindestgas {1} · Bestzeit (halbes Gas) {2} s
Relancer le solveur§Run the solver again§Volver a lanzar el solucionador§Löser erneut starten
Lancer le solveur§Run the solver§Lanzar el solucionador§Löser starten
🕹 Piloter moi-même (gaz illimité)§🕹 Fly it myself (unlimited gas)§🕹 Pilotar yo mismo (gas ilimitado)§🕹 Selbst fliegen (unbegrenztes Gas)
Réussis le niveau une fois : il devient prêt à partager.§Complete the level once: it becomes ready to share.§Logra el nivel una vez: queda listo para compartir.§Schaff das Level einmal: Dann ist es bereit zum Teilen.
Réussis le niveau : ton vol guide le solveur, et sert de solution s’il n’en trouve pas.§Complete the level: your flight guides the solver, and serves as the solution if it finds none.§Logra el nivel: tu vuelo guía al solucionador y sirve de solución si no encuentra ninguna.§Schaff das Level: Dein Flug leitet den Löser und dient als Lösung, falls er keine findet.
Solution§Solution§Solución§Lösung
voir la trajectoire sur la carte§see the path on the map§ver la trayectoria en el mapa§Bahn auf der Karte zeigen
Pas de solution trouvée§No solution found§No se encontró solución§Keine Lösung gefunden
Ajoute au moins un objectif avant d’essayer§Add at least one objective before trying§Añade al menos un objetivo antes de probar§Füge vor dem Testen mindestens ein Ziel hinzu
Ce vol ne se rejoue pas à l’identique. Réessaie avec un vol un peu plus franc.§This flight cannot be replayed identically. Try again with a slightly cleaner flight.§Este vuelo no se repite igual. Inténtalo con un vuelo un poco más claro.§Dieser Flug lässt sich nicht identisch wiederholen. Versuch es mit einem klareren Flug.
✓ Gaz et chrono réglés d’après ton vol§✓ Gas and time set from your flight§✓ Gas y crono ajustados según tu vuelo§✓ Gas und Zeit nach deinem Flug eingestellt
Renommer§Rename§Renombrar§Umbenennen
Partager…§Share…§Compartir…§Teilen…
Dupliquer ce niveau§Duplicate this level§Duplicar este nivel§Dieses Level duplizieren
{} (copie)§{1} (copy)§{1} (copia)§{1} (Kopie)
Copie créée§Copy created§Copia creada§Kopie erstellt
Nouveau niveau§New level§Nivel nuevo§Neues Level
Ouvrir « {} »§Open “{1}”§Abrir «{1}»§„{1}“ öffnen
Supprimer ce niveau§Delete this level§Eliminar este nivel§Dieses Level löschen
Supprimer « {} » ?§Delete “{1}”?§¿Eliminar «{1}»?§„{1}“ löschen?
Nom du niveau§Level name§Nombre del nivel§Name des Levels
Remplacer ce niveau par un tirage au hasard ? (↶ pour revenir)§Replace this level with a random one? (↶ to go back)§¿Sustituir este nivel por uno al azar? (↶ para volver)§Dieses Level durch ein zufälliges ersetzen? (↶ zum Zurück)
Remplacer§Replace§Sustituir§Ersetzen
{} (perso)§{1} (custom)§{1} (propio)§{1} (eigenes)
Mon niveau§My level§Mi nivel§Mein Level
Mon niveau {#}§My level {1}§Mi nivel {1}§Mein Level {1}
Par où commencer ?§Where to start?§¿Por dónde empezar?§Womit anfangen?
Vierge§Blank§En blanco§Leer
Deux planètes et un objectif, à toi de jouer§Two planets and an objective, over to you§Dos planetas y un objetivo, te toca§Zwei Planeten und ein Ziel, du bist dran
Un niveau tiré au sort, à retoucher§A random level, to tweak§Un nivel al azar, para retocar§Ein zufälliges Level zum Anpassen
Depuis un niveau officiel§From an official level§Desde un nivel oficial§Aus einem offiziellen Level
Une copie à modifier librement§A copy to edit freely§Una copia para modificar libremente§Eine Kopie zum freien Bearbeiten
Choisir un modèle§Choose a template§Elegir un modelo§Vorlage wählen
Ta copie se modifie librement ; l’original ne change pas.§Your copy can be edited freely; the original does not change.§Tu copia se modifica libremente; el original no cambia.§Deine Kopie ist frei bearbeitbar; das Original bleibt unverändert.
grand voyage§long journey§gran viaje§große Reise
Modifier§Edit§Modificar§Bearbeiten
Partager§Share§Compartir§Teilen
Le niveau, puis sa solution si tu veux§The level, then its solution if you like§El nivel, y luego su solución si quieres§Das Level, dann die Lösung, wenn du willst
Solution reçue : l’aide « ? » montre la trajectoire.§Solution received: the “?” help shows the path.§Solución recibida: la ayuda «?» muestra la trayectoria.§Lösung erhalten: Die Hilfe „?“ zeigt die Bahn.
Sans solution pour l’instant.§No solution for now.§Sin solución por ahora.§Noch keine Lösung.
Copier dans mes créations§Copy to my creations§Copiar en mis creaciones§In meine Kreationen kopieren
Pour le modifier à ta façon§To edit it your way§Para modificarlo a tu gusto§Um es nach deinen Wünschen zu ändern
＋ Créer un niveau§＋ Create a level§＋ Crear un nivel§＋ Level erstellen
Créer un niveau§Create a level§Crear un nivel§Level erstellen
👽 Décoder§👽 Decode§👽 Descifrar§👽 Entschlüsseln
Mes créations§My creations§Mis creaciones§Meine Kreationen
à vérifier avant de partager§to check before sharing§por comprobar antes de compartir§vor dem Teilen prüfen
prêt à partager§ready to share§listo para compartir§bereit zum Teilen
▶ Jouer§▶ Play§▶ Jugar§▶ Spielen
Aucune création pour l’instant : touche « Créer un niveau ».§No creations yet: tap “Create a level”.§Aún no hay creaciones: toca «Crear un nivel».§Noch keine Kreationen: Tippe auf „Level erstellen“.
Reçus d’amis§From friends§Recibidos de amigos§Von Freunden
solution reçue§solution received§solución recibida§Lösung erhalten
Quand un ami t’envoie un niveau, colle son message avec « Décoder un message ».§When a friend sends you a level, paste their message with “Decode a message”.§Cuando un amigo te envíe un nivel, pega su mensaje con «Descifrar un mensaje».§Schickt dir ein Freund ein Level, füge seine Nachricht mit „Nachricht entschlüsseln“ ein.
Pas encore prêt§Not ready yet§Aún no está listo§Noch nicht bereit
Avant de partager, vérifie que le niveau est faisable : le solveur calcule le gaz et le chrono (onglet « Vérifier » de l’éditeur). Tu peux aussi les régler à la main (onglet « Niveau »).§Before sharing, check that the level can be done: the solver calculates the gas and time (“Check” tab of the editor). You can also set them by hand (“Level” tab).§Antes de compartir, comprueba que el nivel es posible: el solucionador calcula el gas y el crono (pestaña «Comprobar» del editor). También puedes ajustarlos a mano (pestaña «Nivel»).§Prüfe vor dem Teilen, ob das Level schaffbar ist: Der Löser berechnet Gas und Zeit (Reiter „Prüfen“ im Editor). Du kannst sie auch von Hand einstellen (Reiter „Level“).
Vérifier maintenant§Check now§Comprobar ahora§Jetzt prüfen
Partager « {} »§Share “{1}”§Compartir «{1}»§„{1}“ teilen
Tes amis le collent dans Créer / partager → Décoder un message.§Your friends paste it in Create / share → Decode a message.§Tus amigos lo pegan en Crear / compartir → Descifrar un mensaje.§Deine Freunde fügen es unter Erstellen / teilen → Nachricht entschlüsseln ein.
Sans la solution : à eux de trouver !§Without the solution: it’s up to them!§Sin la solución: ¡que la encuentren ellos!§Ohne Lösung: Das müssen sie selbst finden!
Sa solution§Its solution§Su solución§Die Lösung
À envoyer après, s’ils sont bloqués§To send later, if they get stuck§Para enviar después, si se atascan§Später schicken, falls sie feststecken
Pas de solution calculée§No solution calculated§Ninguna solución calculada§Keine Lösung berechnet
📤 Envoyer à un ami§📤 Send to a friend§📤 Enviar a un amigo§📤 An einen Freund senden
✓ Copié : colle-le dans un message.§✓ Copied: paste it into a message.§✓ Copiado: pégalo en un mensaje.§✓ Kopiert: Füge es in eine Nachricht ein.
Sélectionne le texte ci-dessous et copie-le.§Select the text below and copy it.§Selecciona el texto de abajo y cópialo.§Markiere den Text unten und kopiere ihn.
📋 Copier le message§📋 Copy the message§📋 Copiar el mensaje§📋 Nachricht kopieren
Partager le niveau 👽§Share the level 👽§Compartir el nivel 👽§Level teilen 👽
Défi Orbite : « {} »\nCopie tout ce message, puis dans Orbite : Créer / partager → Décoder un message.\n{}§Orbite challenge: “{1}”\nCopy this whole message, then in Orbite: Create / share → Decode a message.\n{2}§Desafío Orbite: «{1}»\nCopia todo este mensaje y luego en Orbite: Crear / compartir → Descifrar un mensaje.\n{2}§Orbite-Herausforderung: „{1}“\nKopiere diese ganze Nachricht, dann in Orbite: Erstellen / teilen → Nachricht entschlüsseln.\n{2}
Il part sans sa solution. Tu pourras l’envoyer plus tard.§It is sent without its solution. You can send that later.§Se envía sin su solución. Podrás enviarla más tarde.§Es wird ohne Lösung verschickt. Die kannst du später senden.
Pas encore de solution : lance d’abord le solveur (onglet « Vérifier » de l’éditeur).§No solution yet: run the solver first (“Check” tab of the editor).§Aún no hay solución: lanza primero el solucionador (pestaña «Comprobar» del editor).§Noch keine Lösung: Starte zuerst den Löser (Reiter „Prüfen“ im Editor).
Partager la solution 👽§Share the solution 👽§Compartir la solución 👽§Lösung teilen 👽
Solution Orbite pour « {} »\nCopie tout ce message, puis dans Orbite : Créer / partager → Décoder un message.\n{}§Orbite solution for “{1}”\nCopy this whole message, then in Orbite: Create / share → Decode a message.\n{2}§Solución Orbite para «{1}»\nCopia todo este mensaje y luego en Orbite: Crear / compartir → Descifrar un mensaje.\n{2}§Orbite-Lösung für „{1}“\nKopiere diese ganze Nachricht, dann in Orbite: Erstellen / teilen → Nachricht entschlüsseln.\n{2}
Ton ami verra la trajectoire conseillée avec l’aide « ? ».§Your friend will see the recommended path with the “?” help.§Tu amigo verá la trayectoria recomendada con la ayuda «?».§Dein Freund sieht die empfohlene Bahn mit der Hilfe „?“.
Niveau reçu§Level received§Nivel recibido§Level erhalten
Code abîmé : vérifie que tout le message a été copié.§Damaged code: check that the whole message was copied.§Código dañado: comprueba que se ha copiado todo el mensaje.§Code beschädigt: Prüf, ob die ganze Nachricht kopiert wurde.
📡 Signal brouillé… le message est incomplet ou a été retouché.§📡 Scrambled signal… the message is incomplete or has been altered.§📡 Señal confusa… el mensaje está incompleto o ha sido retocado.§📡 Signal gestört… Die Nachricht ist unvollständig oder wurde verändert.
Aucun message Orbite trouvé dans ce texte.§No Orbite message found in this text.§No se encontró ningún mensaje de Orbite en este texto.§Keine Orbite-Nachricht in diesem Text gefunden.
Message inconnu.§Unknown message.§Mensaje desconocido.§Unbekannte Nachricht.
Ce niveau n’est pas valide.§This level is not valid.§Este nivel no es válido.§Dieses Level ist ungültig.
« {} » est déjà dans tes niveaux reçus.§“{1}” is already in your received levels.§«{1}» ya está en tus niveles recibidos.§„{1}“ ist schon bei deinen erhaltenen Leveln.
« {} » mis à jour dans tes niveaux reçus.§“{1}” updated in your received levels.§«{1}» actualizado en tus niveles recibidos.§„{1}“ in deinen erhaltenen Leveln aktualisiert.
Niveau « {} » ajouté. Bonne chance !§Level “{1}” added. Good luck!§Nivel «{1}» añadido. ¡Buena suerte!§Level „{1}“ hinzugefügt. Viel Glück!
Cette solution ne correspond à aucun de tes niveaux reçus : colle d’abord le niveau.§This solution does not match any of your received levels: paste the level first.§Esta solución no corresponde a ninguno de tus niveles recibidos: pega primero el nivel.§Diese Lösung passt zu keinem deiner erhaltenen Level: Füge zuerst das Level ein.
Solution abîmée.§Damaged solution.§Solución dañada.§Lösung beschädigt.
Solution reçue pour « {} » : l’aide « ? » montre maintenant la trajectoire conseillée.§Solution received for “{1}”: the “?” help now shows the recommended path.§Solución recibida para «{1}»: la ayuda «?» muestra ahora la trayectoria recomendada.§Lösung für „{1}“ erhalten: Die Hilfe „?“ zeigt jetzt die empfohlene Bahn.
Colle ici le message reçu (niveau ou solution)…§Paste the received message here (level or solution)…§Pega aquí el mensaje recibido (nivel o solución)…§Erhaltene Nachricht hier einfügen (Level oder Lösung)…
Un ami t’a envoyé un niveau ou une solution ? Colle tout son message.§Did a friend send you a level or a solution? Paste their whole message.§¿Un amigo te ha enviado un nivel o una solución? Pega todo su mensaje.§Hat dir ein Freund ein Level oder eine Lösung geschickt? Füge die ganze Nachricht ein.
Décoder un message 👽§Decode a message 👽§Descifrar un mensaje 👽§Nachricht entschlüsseln 👽
Décoder un message§Decode a message§Descifrar un mensaje§Nachricht entschlüsseln
Colle le texte à la main dans la case.§Paste the text into the box by hand.§Pega el texto a mano en la casilla.§Füge den Text von Hand in das Feld ein.
📋 Coller§📋 Paste§📋 Pegar§📋 Einfügen
Décoder§Decode§Descifrar§Entschlüsseln
Confirmer§Confirm§Confirmar§Bestätigen
Par§By§Por§Von
Avec§With§Con§Mit
avec§with§con§mit
Croiseur détruit par {}§Cruiser destroyed by {1}§Crucero destruido por {1}§Kreuzer zerstört durch {1:a}
Dérive§Drift§Deriva§Drift
Cap§Heading§Rumbo§Kurs
Passage§Passage§Paso§Passage
Remous§Eddy§Remolino§Strudel
Traversée§Crossing§Travesía§Überfahrt
Écho§Echo§Eco§Echo
Faille§Rift§Falla§Riss
Orée§Edge§Linde§Saum
Abîme§Abyss§Abismo§Abgrund
Cendre§Ash§Ceniza§Asche
Pourpre§Purple§Púrpura§Purpur
Corail§Coral§Coral§Koralle
Ambre§Amber§Ámbar§Bernstein
Le tour de {}§Around {1}§La vuelta a {1}§Rund um {1:a}
+{#}  {}§+{1}  {2}§+{1}  {2}§+{1}  {2}
pts§pts§pts§Pkt.
· {} pts§· {1} pts§· {1} pts§· {1} Pkt.
Acte I§Act I§Acto I§Akt I
Acte II§Act II§Acto II§Akt II
Acte III§Act III§Acto III§Akt III
Acte IV§Act IV§Acto IV§Akt IV
Les Moissonneurs§The Harvesters§Los Cosechadores§Die Ernter
{} · {#}§{1} · {2}§{1} · {2}§{1} · {2}
Collision§Collision§Colisión§Zusammenstoß
Sois le dernier croiseur de l’arène.§Be the last cruiser in the arena.§Sé el último crucero de la arena.§Sei der letzte Kreuzer in der Arena.
Toucher, détruire et frôler rapportent des points.§Hitting, destroying and grazing earn points.§Acertar, destruir y rozar dan puntos.§Treffen, Zerstören und Streifen bringen Punkte.
Doigt à l’arrière : tu avances. À l’avant : tu freines.§Finger at the rear: you move forward. At the front: you brake.§Dedo en la parte trasera: avanzas. Delante: frenas.§Finger am Heck: Du fliegst vorwärts. Am Bug: Du bremst.
Sur un côté : le nez part de l’autre.§On one side: the nose turns to the other.§En un lado: el morro gira hacia el otro.§Auf einer Seite: Der Bug dreht zur anderen.
Tirer§Fire§Disparar§Schießen
Un appui sur une arme : tu vises. Un second : le tir se charge, puis part.§Tap a weapon: you aim. Tap again: the shot charges, then fires.§Un toque en un arma: apuntas. Otro: el disparo se carga y sale.§Waffe antippen: Du zielst. Noch einmal: Der Schuss lädt und geht los.
touchée, c’est détruit.§is fatal.§alcanzada: destruido.§getroffen: zerstört.
Gamma et 4D§Gamma and 4D§Gamma y 4D§Gamma und 4D
te pousse dans tous les sens. Sa jauge se remplit près des étoiles.§button pushes you in any direction. Its gauge fills near stars.§te impulsa en cualquier dirección. Su indicador se llena cerca de las estrellas.§schiebt dich in jede Richtung. Ihre Anzeige füllt sich nahe bei Sternen.
Le nuage violet d’une épave remplit la jauge§A wreck’s purple cloud fills§La nube violeta de un pecio llena el indicador§Die violette Wolke eines Wracks füllt die Anzeige
La§A hit on the§La§Die
: un bouclier.§: a shield.§: un escudo.§: ein Schild.
zone vitale§vital zone§zona vital§Vitalzone
Un croiseur sort droit sur le Berceau ! Décolle, file vers Veille !§A cruiser is jumping in right on top of the Cradle! Take off, head for Veille!§¡Un crucero sale justo sobre la Cuna! ¡Despega, rumbo a Veille!§Ein Kreuzer springt direkt auf die Wiege! Heb ab, Kurs auf Veille!
Le barrage tire à tour de rôle. Passe entre deux feux, puis rase la Citadelle.§The blockade fires in turns. Slip between two shots, then skim the Citadel.§El bloqueo dispara por turnos. Pasa entre dos disparos y luego roza la Ciudadela.§Die Sperre feuert abwechselnd. Schlüpf zwischen zwei Schüssen durch, dann streif die Zitadelle.
inchangé§unchanged§sin cambios§unverändert
Décrochage : l’astre quitte son orbite et fonce vers un autre (collisions comprises). Éveil : l’étoile grossit, change de couleur et étend ses zones. Trou noir : deux étoiles collées attendent l’objectif choisi pour fusionner.§Breakaway: the body leaves its orbit and rushes at another (collisions included). Awakening: the star grows, changes colour and extends its zones. Black hole: two stars side by side wait for the chosen objective to merge.§Desprendimiento: el astro deja su órbita y se lanza hacia otro (con colisiones). Despertar: la estrella crece, cambia de color y extiende sus zonas. Agujero negro: dos estrellas pegadas esperan el objetivo elegido para fusionarse.§Ausbruch: Der Körper verlässt seinen Orbit und rast auf einen anderen zu (mit Kollisionen). Erwachen: Der Stern wächst, ändert die Farbe und dehnt seine Zonen aus. Schwarzes Loch: Zwei Sterne nebeneinander warten auf das gewählte Ziel, um zu verschmelzen.
La porte est droit devant, au bout de la dernière route. Toute la ligne kéthari s’est refermée sur nous.\nAu milieu du chemin brûle Mémoire, la dernière étoile avant le Seuil. Orion peut la réveiller, une seule fois, le temps de nous ouvrir le passage.\nOrion parle beaucoup, ce soir. Il recopie ses souvenirs, un par un, dans sa mémoire de secours.§The gate is straight ahead, at the end of the last road. The whole Kéthari line has closed in on us.\nHalfway there burns Memory, the last star before the Threshold. Orion can awaken her, just once, long enough to open the way for us.\nOrion is talking a lot tonight. He is copying his memories, one by one, into his backup.§La puerta está justo delante, al final del último camino. Toda la línea kéthari se ha cerrado sobre nosotros.\nA mitad del camino arde Memoria, la última estrella antes del Umbral. Orion puede despertarla, una sola vez, el tiempo de abrirnos paso.\nOrion habla mucho esta noche. Copia sus recuerdos, uno a uno, en su memoria de reserva.§Das Tor liegt direkt vor uns, am Ende des letzten Weges. Die ganze Kéthari-Linie hat sich um uns geschlossen.\nAuf halbem Weg brennt Erinnerung, der letzte Stern vor der Schwelle. Orion kann sie wecken, ein einziges Mal, lange genug, um uns den Weg zu öffnen.\nOrion redet viel heute Abend. Er kopiert seine Erinnerungen, eine nach der anderen, in seinen Notspeicher.
Ils nous ont vus partir. Rase Courage, et ne te retourne pas.§They saw us leave. Skim Courage, and don’t look back.§Nos han visto salir. Roza Coraje y no mires atrás.§Sie haben uns losfliegen sehen. Streif Mut und schau nicht zurück.
Promesse. Pose-toi. J’en avais fait une, autrefois.§Promise. Land. I made one, long ago.§Promesa. Pósate. Hice una, hace mucho.§Versprechen. Lande. Ich habe einmal eins gegeben.
Il vise Promesse ! Repars !§He’s aiming at Promise! Take off!§¡Apunta a Promesa! ¡Despega!§Er zielt auf Versprechen! Heb ab!
L’Intrépide s’occupe de la Citadelle. Rejoins Serment, sur son orbite.§The Intrepid will handle the Citadel. Reach Oath, in its orbit.§El Intrépido se ocupa de la Ciudadela. Ve a Juramento, en su órbita.§Die Unerschrockene kümmert sich um die Zitadelle. Flieg zu Schwur, auf seinem Orbit.
Je réveille Mémoire. Plus rien ne tiendra autour d’elle. Pars, et vite !§I’m awakening Memory. Nothing will hold around her. Go, quickly!§Despierto a Memoria. Nada resistirá a su alrededor. ¡Vete, rápido!§Ich wecke Erinnerung. Nichts wird um sie herum mehr halten. Flieg los, schnell!
Elle les emporte tous ! Le Seuil, pilote !§She’s taking them all! The Threshold, pilot!§¡Se los lleva a todos! ¡Al Umbral, piloto!§Sie reißt sie alle mit! Zur Schwelle, Pilot!
`;
try { const k = localStorage.getItem(LANG_K); if (!k) langFirst(); else if (k !== 'fr') setLang(k, false); } catch (e) {}
